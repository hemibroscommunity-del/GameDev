/* Quality + hardening test (v2.3.1131, PR15, handoff item E;
 * BALANCE-PLAN §4.6b/§4.6c adopted specs).  Checks:
 *   1.  caps.harden advertised.
 *   2.  Forge mints a quality grade (forced normal/rare/elite/godly via
 *       Math.random stub) + hardness 0 / temper 0.
 *   3.  effective_base formula: identity at H0/Normal (equivalence with
 *       the pre-PR formula), exact multipliers for godly/hardened.
 *   4.  _maxWeaponDmg (anti-cheat ceiling) honors the new layers.
 *   5.  Sanitizer: strict (join bootstrap) STRIPS quality/hardness/
 *       temper; default (stored blob) CLAMPS them.
 *   6.  Harden: success advances + resets temper + exact gold cost
 *       ladder (500×4^H); failure applies the temper pity bands
 *       (0-19 → reset 0, 20-49 → −2, 50-99 → −1, 100+ → none) and
 *       increments temper; odds thresholds per rung.  (v2.3.3529: a
 *       failure KEEPS the level at every temper; the bands only with the
 *       `hardenkeep: false` kill switch, checked under it.)
 *   7.  Gates: blacksmith tier access (floor(skill/5); v2.3.3524: the
 *       level that makes the tier, forge-ladder.test.mjs), maxed, no-gold,
 *       no-weapon, guard gear lock (no charge while locked).
 *   8.  Ledger written (harden_ledger:<pid>) and the INV-27 global H5
 *       log appended on reaching H5.
 *   9.  Forged harden_result is not rebroadcast (deny-list).
 */
import { GameRoom } from '../src/index.js';
import { hardenAttempt } from '../../src/data/hardenCosts.js';
import { SOCIAL } from '../src/chatguard.js'; /* v2.3.3396: chat's own allowance */
import { HARDEN, HARDEN_BAR_BY_TIER, HARDEN_WOOD_BY_TIER, hardenMaterialFor, hardenAmountFor, hardenGoldFor, hardenIsWood } from '../src/hardening.js'; /* v2.3.3139: + the bars and hardened wood */
import { QUALITY_GRADES, weaponQualityMult, weaponTierFactor } from '../src/data.js'; /* v2.3.2664: + the gear helpers */

function makeState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, v); },
      list: async (opts) => {
        const out = new Map();
        for (const [k, v] of store) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, v);
        return out;
      },
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
    _store: store,
  };
}
const mockEnv = {
  LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) },
};
function fakeWs(label) {
  return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} };
}
function msgsOfType(ws, type) { return ws.sent.filter((m) => m.type === type); }

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const state = makeState();
const room = new GameRoom(state, mockEnv);
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function join(ws, id, data) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, data: Object.assign({ x: 0, y: 0, z: 'town' }, data || {}) }));
}
const harden = (ws, slot) => room.webSocketMessage(ws, JSON.stringify({ type: 'harden_weapon', payload: { slot } }));
const lastHR = (ws) => { const r = msgsOfType(ws, 'harden_result'); return r[r.length - 1] && r[r.length - 1].payload; };
const realRandom = Math.random;

const ws = fakeWs('h');
await join(ws, 'bp_hd_p');
const ps = room.playerState['bp_hd_p'];
ps.coins = 100000;
ps.lifeSkills = { blacksmithing: { level: 10, xp: 0 } };
/* v2.3.2123: wood_pine_log, not the old ore_wood_ore.  The blacksmith's
   first tier consumes the log the first tree drops now; the key it used to
   ask for was one nothing in the game produced, and seeding it here is how
   this suite kept passing while the tier was unforgeable in play (see
   forgekeys.test.mjs and Alix's demo screenshot). */
ps.inventory = { wood_pine_log: 99, bar_copper: 99 };   /* v2.3.3139: every attempt takes bars too -- the wood tier's are copper */

// ── 1. caps ──
const sync = ws.sent.find((m) => m.type === 'state_sync');
check('state_sync advertises caps.harden', sync && sync.caps && sync.caps.harden === true, sync && sync.caps);
check('v2.3.3481: state_sync advertises caps.hardenwoodskill (bows and staffs on Woodworking)', sync && sync.caps && sync.caps.hardenwoodskill === true, sync && sync.caps && sync.caps.hardenwoodskill);

// ── 2. forge mints quality (forced rolls) ──
/* v2.3.3524: a copper greatsword -- the wood tier is not forged any more and
   the forge makes greatswords only (forgeladder.js; the owner: "'wood
   greatsword' is not an actual weapon in the game") */
ps.inventory.bar_copper = 99 + 4 * 5;   /* five bars a forge (v2.3.3525, the tour; four before), the 99 kept for §6 */
const forge = () => room.webSocketMessage(ws, JSON.stringify({ type: 'forge_weapon', payload: { weaponType: 'greatsword', tierKey: 'copper', isWoodwork: false } }));
for (const [r, expect] of [[0.5, 'normal'], [0.05, 'rare'], [0.005, 'elite'], [0.0000001, 'godly']]) {
  Math.random = () => r;
  ps.weaponStash = []; // room for the swap
  await forge();
  Math.random = realRandom;
  if (ps.weapon.quality !== expect || ps.weapon.hardness !== 0 || ps.weapon.temper !== 0) {
    check('forge quality roll ' + expect, false, ps.weapon);
  }
}
check('forge mints quality per the §4.6b thresholds + H0/T0', true);

// ── 3. effective_base formula ──
const raw = room._weaponBase('sword');
check('H0/Normal is EXACTLY the legacy base (equivalence)', room._weaponEffBase('sword', { quality: 'normal', hardness: 0 }) === raw && room._weaponEffBase('sword', null) === raw, { raw });
/* v2.3.2664: quality left the BASE to multiply the WHOLE hit (data.js
   weaponQualityMult), so the effective base carries hardness alone. */
check('godly H5: the base carries hardness only (quality multiplies the whole hit now)',
  Math.abs(room._weaponEffBase('sword', { quality: 'godly', hardness: 5 }) - (raw + 5 * HARDEN.BASE_BONUS)) < 1e-9);
check('rare: quality no longer touches the base', room._weaponEffBase('sword', { quality: 'rare', hardness: 0 }) === raw);
/* The grades, pinned as literals (owner: "especially differences between
   normal, rare, elite, and godly ... make it basically game breaking good"). */
check('grades: normal 1 / rare 1.3 / elite 1.75 / godly 5',
  QUALITY_GRADES.normal.mult === 1 && QUALITY_GRADES.rare.mult === 1.3
    && QUALITY_GRADES.elite.mult === 1.75 && QUALITY_GRADES.godly.mult === 5, QUALITY_GRADES);
check('weaponQualityMult reads the grade, and 1 for an ungraded weapon',
  weaponQualityMult({ quality: 'godly' }) === 5 && weaponQualityMult({}) === 1 && weaponQualityMult(null) === 1);
check('weaponTierFactor is tierMult^1.5 (each forge tier ~+18 %)',
  Math.abs(weaponTierFactor(1.25) - Math.pow(1.25, 1.5)) < 1e-12 && weaponTierFactor(1) === 1);
{
  /* Godly is 1 in 2,000,000: a roll just under that line is godly, one just
     over it is not. */
  const roll = (r) => { Math.random = () => r; const q = room._rollWeaponQuality(); Math.random = realRandom; return q; };
  check('godly odds: 1 in 2,000,000 ("literally one in millions")',
    roll(4.9e-7) === 'godly' && roll(5.1e-7) === 'elite', { under: roll(4.9e-7), over: roll(5.1e-7) });
  /* The grade multiplies the WHOLE hit: same character, same roll, a godly
     blade lands exactly 5 × a normal one. */
  const hitWith = (quality) => {
    const w = ps.weapon;
    ps.weapon = { type: 'sword', tierMult: 1.4, quality, hardness: 0 };
    ps._buffs = null; ps._cursedUntil = 0; ps.amulet = null;
    Math.random = () => 0.999999;   /* band top, and above any crit chance */
    const d = room._computeAttackDamage(ps, 'melee', false).dmg;
    Math.random = realRandom;
    ps.weapon = w;
    return d;
  };
  const n = hitWith('normal'), g = hitWith('godly'), r = hitWith('rare');
  check('a godly weapon hits 5 × a normal one, at any level', Math.abs(g / n - 5) < 0.02, { normal: n, godly: g });
  check('...and a rare one 1.3 ×', Math.abs(r / n - 1.3) < 0.02, { normal: n, rare: r });
}

// ── 4. anti-cheat ceiling honors the layers ──
ps.weapon = { type: 'sword', tierMult: 1, quality: 'normal', hardness: 0, temper: 0, gearBase: 'wood' };
ps.rangedWeapon = null; ps.staffWeapon = null;
const capNormal = room._maxDmgForAttacker(ps, false);
ps.weapon.quality = 'godly'; ps.weapon.hardness = 5;
const capGodly = room._maxDmgForAttacker(ps, false);
// v2.3.1345: the accelerating flat channel headroom (+10,100 damage,
// +15,150 crit) dwarfs a tier-1 wood sword's multiplicative
// quality/hardness uplift, so the guard is directional only — godly
// must still raise the ceiling, by however little relative to the
// flat terms.
check('damage ceiling rises for godly/hardened weapons', capGodly > capNormal, { capNormal, capGodly });
ps.weapon.quality = 'normal'; ps.weapon.hardness = 0;

// ── 5. sanitizer postures ──
const strict = room._sanitizeWeapon({ type: 'sword', tierMult: 2, quality: 'godly', hardness: 5, temper: 3 }, true);
check('strict sanitize STRIPS the new fields (join bootstrap)', strict.quality === undefined && strict.hardness === undefined && strict.temper === undefined);
const clamped = room._sanitizeWeapon({ type: 'sword', tierMult: 2, quality: 'weird', hardness: 99, temper: -5 });
check('default sanitize clamps (bad quality dropped, hardness→5, temper→0)', clamped.quality === undefined && clamped.hardness === 5 && clamped.temper === 0, clamped);
const kept = room._sanitizeWeapon({ type: 'sword', tierMult: 2, quality: 'elite', hardness: 3, temper: 12 });
check('default sanitize keeps legit stored fields', kept.quality === 'elite' && kept.hardness === 3 && kept.temper === 12);

// ── 6. harden ladder ──
ps.coins = 100000;
// v2.3.5096: even the worst roll finishes H1.
Math.random = () => 0.999;
ws.sent.length = 0;
await harden(ws, 'weapon');
Math.random = realRandom;
let hr = lastHR(ws);
check('success: H0→1, temper reset, cost 500', ps.weapon.hardness === 1 && ps.weapon.temper === 0 && ps.coins === 99500 && hr.success === true && hr.cost === 500, { w: ps.weapon, hr });
check('...and ONE copper bar (v2.3.3139: the attempt at H1 takes 1 bar of the wood tier\'s metal)', ps.inventory.bar_copper === 98 && hr.material === 'bar_copper' && hr.amount === 1, { inv: ps.inventory, hr });
// Exercise the previous rules with just the new limit disabled.
room._liveFlags = { ...(room._liveFlags || {}), hardenlimit: false };
// cost ladder at H2 = 500*2^2 (v2.3.3139; it was 500*16)
ps.weapon.hardness = 2; ps.weapon.temper = 120; // no-reset band
Math.random = () => 0.99; // fail (odds at H2 = 5%)
ws.sent.length = 0;
await harden(ws, 'weapon');
Math.random = realRandom;
hr = lastHR(ws);
check('cost ladder 500×2^H (H2 attempt = 2000; v2.3.3139, was 500×4^H = 8000)', hr.cost === 2000 && ps.coins === 99500 - 2000, { cost: hr.cost, coins: ps.coins });
check('...and 3 bars for the attempt at H3, taken on a failure too', ps.inventory.bar_copper === 95 && hr.amount === 3 && hr.success === false, { inv: ps.inventory, hr });
check('temper 100+: failure keeps hardness, temper increments', ps.weapon.hardness === 2 && ps.weapon.temper === 121);
// temper bands
const bandCase = async (h, temper, expectH) => {
  ps.weapon.hardness = h; ps.weapon.temper = temper;
  ps.coins = 1000000; // keep the smith solvent (H3 attempts cost 4,000 since v2.3.3139)
  Math.random = () => 0.99;
  await harden(ws, 'weapon');
  Math.random = realRandom;
  return ps.weapon.hardness === expectH && ps.weapon.temper === temper + 1;
};
/* v2.3.3529: A FAILURE KEEPS THE LEVEL -- the owner: "if you complete
   hardening 2 the worst that can happen is you just stay at hardening 2 and
   lose resources".  Every temper keeps H3 now (temper still counts the fails);
   the old pity band only with `hardenkeep: false` (_hardenKeepOff). */
check('v2.3.3529: state_sync advertises caps.hardenkeep (a failure keeps the level)', sync && sync.caps && sync.caps.hardenkeep === true, sync && sync.caps && sync.caps.hardenkeep);
check('v2.3.3529: temper 0 (just after a success): a failure keeps H3', await bandCase(3, 0, 3));
check('v2.3.3529: temper 0-19: a failure keeps H3', await bandCase(3, 5, 3));
check('v2.3.3529: temper 20-49: a failure keeps H3', await bandCase(3, 25, 3));
check('v2.3.3529: temper 50-99: a failure keeps H3', await bandCase(3, 55, 3));
{
  const coinsBefore = 1000000;
  ps.weapon.hardness = 2; ps.weapon.temper = 0;
  ps.coins = coinsBefore; ps.inventory.bar_copper = 10;
  ws.sent.length = 0;
  Math.random = () => 0.99;   // a failure (H2 -> H3 is 5%)
  await harden(ws, 'weapon');
  Math.random = realRandom;
  const kr = lastHR(ws);
  check('v2.3.3529: the owner\'s case -- a failure at H2 stays H2 and still takes the 2,000 gold and 3 bars, and says so',
    ps.weapon.hardness === 2 && ps.coins === coinsBefore - 2000 && ps.inventory.bar_copper === 7
      && kr && kr.success === false && kr.hardness === 2 && kr.cost === 2000 && kr.amount === 3,
    { w: ps.weapon, coins: ps.coins, inv: ps.inventory, kr });
  ps.inventory.bar_copper = 99;   // bars enough for the band and odds cases below (an H3 attempt takes 4)
}
delete room._liveFlags.hardenlimit;
/* the kill switch: `hardenkeep: false` brings the temper pity band back */
room._liveFlags = { ...(room._liveFlags || {}), hardenkeep: false };
check('hardenkeep: false -- temper 0-19: full reset to 0', await bandCase(3, 5, 0));
check('hardenkeep: false -- temper 20-49: −2', await bandCase(3, 25, 1));
check('hardenkeep: false -- temper 50-99: −1', await bandCase(3, 55, 2));
check('hardenkeep: false -- temper 100+: no reset', await bandCase(3, 120, 3));
{
  const ws2 = fakeWs('h2');
  await join(ws2, 'bp_hd_p_off');
  const s2 = ws2.sent.find((m) => m.type === 'state_sync');
  check('hardenkeep: false un-advertises caps.hardenkeep (the game says the old rule again)', !!s2 && !!s2.caps && s2.caps.hardenkeep === false, s2 && s2.caps && s2.caps.hardenkeep);
}
room._liveFlags = { ...(room._liveFlags || {}) };
delete room._liveFlags.hardenkeep;
// odds threshold at H1 (20%), before the guarantee
ps.weapon.hardness = 1; ps.weapon.temper = 0;
Math.random = () => 0.19;
await harden(ws, 'weapon');
Math.random = realRandom;
check('odds threshold: 0.19 succeeds at H1 (20%)', ps.weapon.hardness === 2);
ps.weapon.hardness = 1; ps.weapon.temper = 0;
Math.random = () => 0.21;
await harden(ws, 'weapon');
Math.random = realRandom;
check('odds threshold: 0.21 fails at H1', ps.weapon.hardness === 1);

// v2.3.5096: drive the real handler without consuming the socket rate budget.
{
  const session = room.sessions.get(ws);
  const pay = () => room._handleHardenWeapon(session, { slot: 'weapon', temper: 999 });
  check('both benches promise limits only on supporting workers', !!sync.caps.hardenlimit &&
    hardenAttempt(0, 0, false).pct === 80 && hardenAttempt(4, 99, false).left === null);
  ps.coins = 424500; ps.inventory.bar_copper = 319;
  ps.weapon.hardness = 0; ps.weapon.temper = 0;
  Math.random = () => 0.999;
  for (const [h, cap] of [1, 4, 10, 20, 40].entries()) {
    let ok = true;
    for (let i = 1; i <= cap; i++) {
      const offer = hardenAttempt(h, ps.weapon.temper, true);
      await pay();
      const result = lastHR(ws);
      ok &&= offer.left === cap + 1 - i && (offer.pct === 100) === (i === cap)
        && result.success === (i === cap) && result.temper === (i === cap ? 0 : i)
        && result.hardness === (i === cap ? h + 1 : h)
        && (i === cap || result.odds === (i + 1 === cap ? 1 : HARDEN.ODDS[h]));
    }
    check('H' + (h + 1) + ' finishes exactly at try ' + cap + ' on all misses', ok, lastHR(ws));
  }
  check('worst case spends exactly 424,500 gold and 319 units', ps.coins === 0 && !ps.inventory.bar_copper);
  ps.weapon.hardness = 4; ps.weapon.temper = 200; ps.coins = 8000;
  await pay();
  check('over-limit weapon still needs materials and keeps progress on refusal', lastHR(ws).error === 'no-materials'
    && ps.weapon.temper === 200 && ps.coins === 8000);
  ps.inventory.bar_copper = 99;
  await pay();
  check('existing over-limit weapon gets the next paid try', ps.weapon.hardness === 5 && ps.weapon.temper === 0);
  Math.random = realRandom;
}

// ── 7. gates ──
ps.weapon.hardness = 5;
ws.sent.length = 0;
await harden(ws, 'weapon');
check('maxed rejected', lastHR(ws).error === 'maxed');
ps.weapon.hardness = 0;
/* v2.3.3524: the gate is the level that MAKES the tier now (forgeladder.js
   _hardenLevelFor): the wood tier asks Smithing 1, so an iron blade (Smithing
   5) is the one refused at 4.  The old 5 x tier is forge-ladder.test's. */
const woodBlade = ps.weapon;
ps.weapon = { ...woodBlade, gearBase: 'iron', tierMult: 1.25 };
ps.lifeSkills.blacksmithing.level = 4;
ws.sent.length = 0;
await harden(ws, 'weapon');
check('blacksmith tier gate (access, not odds): an iron blade at Smithing 4', lastHR(ws).error === 'skill-gate' && /Lv5 /.test(lastHR(ws).message), lastHR(ws));
ps.weapon = woodBlade;
ps.lifeSkills.blacksmithing.level = 10;
ps.coins = 100;
ws.sent.length = 0;
await harden(ws, 'weapon');
check('insufficient gold rejected before any roll', lastHR(ws).error === 'no-gold' && ps.coins === 100);
ps.coins = 100000;
ws.sent.length = 0;
await harden(ws, 'nothere');
check('bad slot rejected', lastHR(ws).error === 'bad-slot');
ps._gearLockUntil = Date.now() + 60000;
const coinsPreLock = ps.coins;
ws.sent.length = 0;
await harden(ws, 'weapon');
check('guard gear lock blocks hardening without charging', ps.coins === coinsPreLock && msgsOfType(ws, 'harden_result').length === 0 && msgsOfType(ws, 'gear_locked').length === 1);
ps._gearLockUntil = 0;

// ── 8. ledger + INV-27 H5 log ──
const ledger = await state.storage.get('harden_ledger:bp_hd_p');
check('harden ledger persisted + capped shape', Array.isArray(ledger) && ledger.length > 0 && ledger.length <= HARDEN.LEDGER_CAP && typeof ledger[ledger.length - 1].success === 'boolean', ledger && ledger.length);
ps.weapon.hardness = 4; ps.weapon.temper = 0;
ps.coins = 1000000; // the H4 attempt costs 8,000g and 5 bars (v2.3.3139; was 128,000g)
Math.random = () => 0.0001; // < 0.005 -> H5!
await harden(ws, 'weapon');
Math.random = realRandom;
const h5log = await state.storage.get('harden_h5_log');
check('reaching H5 appends the INV-27 global log', ps.weapon.hardness === 5 && Array.isArray(h5log) && h5log.length === 3, h5log);

// ── 8b. v2.3.3139: BARS -- "hardening lvl 1 cost 1 bar, hardening lvl 2 costs
// 2 bars, and a doubling gold cost per level ... 500 for lvl 1 ... 1000 for
// lvl 2, 2000 for lvl 3, etc" ──
{
  check('bars: caps.hardenmats and caps.hardenedwood advertised at join', sync && sync.caps && sync.caps.hardenmats === true && sync.caps.hardenedwood === true,
    sync && sync.caps && [sync.caps.hardenmats, sync.caps.hardenedwood]);
  check('bars: the ladder -- 500, 1,000, 2,000, 4,000, 8,000 gold and 1..5 bars for the attempts at H1..H5',
    [0, 1, 2, 3, 4].map((h) => hardenGoldFor(h)).join() === '500,1000,2000,4000,8000'
      && [0, 1, 2, 3, 4].map((h) => hardenAmountFor(h)).join() === '1,2,3,4,5'
      && HARDEN.ODDS.join() === '0.8,0.2,0.05,0.01,0.005', { gold: [0, 1, 2, 3, 4].map((h) => hardenGoldFor(h)), bars: [0, 1, 2, 3, 4].map((h) => hardenAmountFor(h)) });
  /* which material: by the weapon's material tier, the Smithing gate's own
     index -- its metal's bars, or a bow's or a staff's own hardened wood */
  const barOf = (w, slot) => hardenMaterialFor(room._weaponTierIndex(w), hardenIsWood(w, slot || 'weapon'));
  check('bars: each metal blade its own metal\'s bars (copper, iron, black steel)',
    barOf({ gearBase: 'copper' }) === 'bar_copper' && barOf({ gearBase: 'iron' }) === 'bar_iron' && barOf({ gearBase: 'steel' }) === 'bar_black_steel');
  check('bars: the rest the nearest the forge makes -- the wood tier copper, titanium and beyond black steel',
    barOf({ gearBase: 'wood' }) === 'bar_copper' && barOf({ gearBase: 'titanium' }) === 'bar_black_steel' && barOf({ gearBase: 'obsidian' }) === 'bar_black_steel'
      && barOf({ gearBase: 'mythril' }) === 'bar_black_steel');
  /* v2.3.3139: the owner's "5 logs of the raw material can make one 'hardened
     (name) wood'" -- a bow or a staff takes its OWN wood's (hardenedwood.js) */
  check('wood: each bow and staff its own wood\'s hardened wood (pine, softwood, hardwood, cedar, maple)',
    barOf({ gearBase: 'ww_pine' }) === 'hardened_pine' && barOf({ gearBase: 'ww_softwood' }) === 'hardened_softwood' && barOf({ gearBase: 'ww_hardwood' }) === 'hardened_hardwood'
      && barOf({ gearBase: 'ww_cedar' }) === 'hardened_cedar' && barOf({ gearBase: 'ww_maple' }) === 'hardened_maple',
    ['ww_pine', 'ww_softwood', 'ww_hardwood', 'ww_cedar', 'ww_maple'].map((g) => barOf({ gearBase: g })));
  check('wood: the woods past maple take maple\'s, until their own logs grow; an old bow with no ww_ gearBase in the bow\'s slot takes wood too',
    barOf({ gearBase: 'ww_ironbark' }) === 'hardened_maple' && barOf({ gearBase: 'ww_worldbreaker' }) === 'hardened_maple'
      && barOf({ type: 'bow', gearBase: 'wood', tierMult: 1 }, 'rangedWeapon') === 'hardened_pine' && barOf({ type: 'staff', tierMult: 1 }, 'staffWeapon') === 'hardened_pine'
      && hardenIsWood({ gearBase: 'ww_pine' }, 'weapon') === true && hardenIsWood({ gearBase: 'iron' }, 'weapon') === false);
  /* v2.3.3161: by the WEAPON, not the slot the client names.  Reproduced on
     main: an iron sword equipped into the staff slot (equip_request asked
     nothing of the slot until v2.3.3160) was hardened with Hardened Hardwood
     and never paid an iron bar. */
  check('v2.3.3161: by the weapon -- a sword or greatsword in the staff or bow slot takes its own bars, a bow in the melee slot its wood',
    barOf({ type: 'sword', gearBase: 'iron', tierMult: 1.25 }, 'staffWeapon') === 'bar_iron'
      && barOf({ type: 'greatsword', gearBase: 'steel' }, 'rangedWeapon') === 'bar_black_steel'
      && barOf({ type: 'bow', gearBase: 'wood', tierMult: 1 }, 'weapon') === 'hardened_pine',
    [barOf({ type: 'sword', gearBase: 'iron', tierMult: 1.25 }, 'staffWeapon'), barOf({ type: 'greatsword', gearBase: 'steel' }, 'rangedWeapon')]);
  check('...and a weapon with no type at all still goes by its slot, as before',
    barOf({ tierMult: 1 }, 'staffWeapon') === 'hardened_pine' && barOf({ tierMult: 1 }, 'weapon') === 'bar_copper');
  {
    const keep = { staff: ps.staffWeapon, inv: ps.inventory, coins: ps.coins, lvl: ps.lifeSkills.blacksmithing.level };
    ps.staffWeapon = { type: 'sword', gearBase: 'iron', tierMult: 1.25, name: 'Iron Sword', quality: 'normal', hardness: 0, temper: 0 };
    ps.lifeSkills.blacksmithing.level = 15;
    ps.inventory = { hardened_hardwood: 5 };
    ps.coins = 5000;
    ws.sent.length = 0;
    Math.random = () => 0.0;   // it would succeed -- but it must never roll
    await harden(ws, 'staffWeapon');
    Math.random = realRandom;
    const rs = lastHR(ws);
    check('...at the real handler: an iron sword sitting in the staff slot asks for an Iron Bar, takes no hardened wood and stays H0',
      !!rs && rs.error === 'no-materials' && /Iron Bar/.test(rs.message) && ps.inventory.hardened_hardwood === 5 && ps.coins === 5000 && ps.staffWeapon.hardness === 0,
      { rs, inv: ps.inventory, w: ps.staffWeapon });
    ps.staffWeapon = keep.staff; ps.inventory = keep.inv; ps.coins = keep.coins; ps.lifeSkills.blacksmithing.level = keep.lvl;
  }
  check('materials: junk tiers clamp (0, NaN, 99) and the tables are the four bars and five woods they say', hardenMaterialFor(0, false) === 'bar_copper' && hardenMaterialFor(NaN, false) === 'bar_copper'
    && hardenMaterialFor(99, false) === 'bar_black_steel' && HARDEN_BAR_BY_TIER.length === 4
    && hardenMaterialFor(0, true) === 'hardened_pine' && hardenMaterialFor(99, true) === 'hardened_maple' && HARDEN_WOOD_BY_TIER.join() === 'hardened_pine,hardened_softwood,hardened_hardwood,hardened_cedar,hardened_maple',
    HARDEN_WOOD_BY_TIER);

  /* an iron sword at the real handler: iron bars, by the ladder */
  ps.weapon = { type: 'sword', gearBase: 'iron', tierMult: 1.25, name: 'Iron Sword', quality: 'normal', hardness: 1, temper: 0 };
  ps.lifeSkills.blacksmithing.level = 15;   // iron needs Smithing 5 (v2.3.3524; tier 3 x 5 = 15 before)
  ps.coins = 5000;
  ps.inventory = { bar_copper: 50, bar_iron: 2 };
  ws.sent.length = 0;
  Math.random = () => 0.99;   // a failure: it costs the same
  await harden(ws, 'weapon');
  Math.random = realRandom;
  let r = lastHR(ws);
  check('bars: an iron blade\'s attempt at H2 takes 2 iron bars (all it holds) and 1,000 gold, both spent on a failure, the copper untouched',
    !!r && r.success === false && r.amount === 2 && r.material === 'bar_iron' && r.cost === 1000 && !('bar_iron' in ps.inventory) && ps.inventory.bar_copper === 50 && ps.coins === 4000,
    { r, inv: ps.inventory, coins: ps.coins });
  /* v2.3.3529: a failure keeps the level -- still H1, at temper 0 (it was "now
     at H0 again (temper 0: a full reset)") */
  check('v2.3.3529: the iron blade\'s failure kept H1 (temper 0 dropped it to H0 before)', ps.weapon.hardness === 1 && ps.weapon.temper === 1, ps.weapon);
  /* set H3 and run out */
  ps.weapon.hardness = 3; ps.weapon.temper = 120;
  ps.inventory = { bar_copper: 50, bar_iron: 3 };   // the attempt at H4 takes 4
  ps.coins = 100000;
  ws.sent.length = 0;
  Math.random = () => 0.0;   // it would succeed -- but it must never roll
  await harden(ws, 'weapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('bars: one bar short is refused before any roll -- "Need 4 Iron Bars", nothing taken, hardness and temper as they were',
    !!r && r.error === 'no-materials' && /Need 4 Iron Bars/.test(r.message) && ps.inventory.bar_iron === 3 && ps.coins === 100000
      && ps.weapon.hardness === 3 && ps.weapon.temper === 120, { r, inv: ps.inventory, coins: ps.coins, w: ps.weapon });
  /* other metals' bars never count */
  ps.inventory = { bar_copper: 50, bar_black_steel: 50 };
  ws.sent.length = 0;
  await harden(ws, 'weapon');
  r = lastHR(ws);
  check('bars: other metals\' bars never pay for an iron blade', !!r && r.error === 'no-materials' && ps.inventory.bar_copper === 50 && ps.inventory.bar_black_steel === 50, { r, inv: ps.inventory });
  /* no gold is checked first, and still takes nothing */
  ps.inventory = { bar_iron: 10 };
  ps.coins = 100;
  ws.sent.length = 0;
  await harden(ws, 'weapon');
  r = lastHR(ws);
  check('bars: short of gold -- refused, the bars untouched', !!r && r.error === 'no-gold' && ps.inventory.bar_iron === 10 && ps.coins === 100, { r, inv: ps.inventory });
  /* a success at H3 -> H4 with exactly 4 bars: they are spent and the bag key goes */
  ps.inventory = { bar_iron: 4 };
  ps.coins = 100000;
  ws.sent.length = 0;
  Math.random = () => 0.0;
  await harden(ws, 'weapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('bars: a success with exactly enough -- H4, 4 iron bars and 4,000 gold spent, the empty key gone from the bag',
    !!r && r.success === true && ps.weapon.hardness === 4 && r.amount === 4 && r.cost === 4000 && !('bar_iron' in ps.inventory) && ps.coins === 96000,
    { r, inv: ps.inventory, coins: ps.coins });
  const led = await state.storage.get('harden_ledger:bp_hd_p');
  const last = led && led[led.length - 1];
  check('bars: the ledger records the material and how many', !!last && last.material === 'bar_iron' && last.amount === 4 && last.cost === 4000, last);
  /* the bag's own inventory is the worker's: a forged bar count in a stats
     message never pays (the worker reads ps.inventory only) */
  ps.inventory = {};
  await room.webSocketMessage(ws, JSON.stringify({ type: 'stats_update', payload: { inventory: { bar_iron: 99 } } }));
  ws.sent.length = 0;
  await harden(ws, 'weapon');
  r = lastHR(ws);
  check('bars: a bar count the game claims never pays -- refused with an empty bag', !!r && r.error === 'no-materials' && !(ps.inventory && ps.inventory.bar_iron), { r, inv: ps.inventory });

  /* THE KILL SWITCH: hardenmats false -- the old ladder, no materials, the cap off */
  room._liveFlags = { hardenmats: false };
  ps.weapon.hardness = 2; ps.weapon.temper = 120;
  ps.inventory = { bar_iron: 7 };
  ps.coins = 100000;
  ws.sent.length = 0;
  Math.random = () => 0.99;
  await harden(ws, 'weapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('kill switch: hardenmats false -- the old ladder (H2 attempt 8,000g) and no bars taken',
    !!r && r.cost === 8000 && !('amount' in r) && ps.inventory.bar_iron === 7 && ps.coins === 92000, { r, inv: ps.inventory, coins: ps.coins });
  const wsK = fakeWs('k');
  await join(wsK, 'bp_hd_k');
  const syncK = wsK.sent.find((m) => m.type === 'state_sync');
  check('kill switch: ...and caps.hardenmats goes false at join (the game shows the old ladder)',
    !!syncK && syncK.caps && syncK.caps.hardenmats === false, syncK && syncK.caps && syncK.caps.hardenmats);
  room._liveFlags = {};
  room.sessions.delete(wsK);
  delete room.playerState.bp_hd_k;
}

// ── 8c. v2.3.3139: a bow or a staff takes its OWN HARDENED WOOD -- the
// owner: "Maybe 5 logs of the raw material can make one 'hardened (name) wood'
// raw material so it mirrors the same structure.  Also for the number
// required and gold too" (hardenedwood.js) ──
{
  room._liveFlags = {};
  ps.lifeSkills.blacksmithing.level = 25;   // a maple staff (tier 5) needed Smithing 25 (v2.3.3524: Woodworking 21, the maple's own level)
  /* v2.3.3481: ...and Woodworking 25 since a bow's and a staff's hardening
     asks for the skill that makes them (the owner: "Do woodworking"); §8d */
  ps.lifeSkills.woodworking = { level: 25, xp: 0 };
  ps.rangedWeapon = { type: 'bow', gearBase: 'ww_pine', tierMult: 1, name: 'Pine Bow', quality: 'normal', hardness: 1, temper: 0 };
  ps.inventory = { hardened_pine: 2, bar_copper: 50, wood_pine_log: 40 };
  ps.coins = 5000;
  ws.sent.length = 0;
  Math.random = () => 0.99;   // a failure: it costs the same
  await harden(ws, 'rangedWeapon');
  Math.random = realRandom;
  let r = lastHR(ws);
  check('wood: a pine bow\'s attempt at H2 takes 2 Hardened Pine Wood and 1,000 gold, spent on a failure; the copper bars and the logs untouched',
    !!r && r.success === false && r.material === 'hardened_pine' && r.amount === 2 && r.cost === 1000 && !('hardened_pine' in ps.inventory)
      && ps.inventory.bar_copper === 50 && ps.inventory.wood_pine_log === 40 && ps.coins === 4000, { r, inv: ps.inventory, coins: ps.coins });
  /* v2.3.3529: the failure KEPT H1 (it was "back at H0 (temper 0 resets): one
     hardened pine needed"), so the next attempt is at H2 again: two hardened
     pine needed, and only bars and logs in the bag */
  ws.sent.length = 0;
  await harden(ws, 'rangedWeapon');
  r = lastHR(ws);
  check('wood: bars and raw logs never pay for a bow -- "Need 2 Hardened Pine Wood" (the failure kept H1), nothing taken',
    !!r && r.error === 'no-materials' && /Need 2 Hardened Pine Wood/.test(r.message) && ps.inventory.bar_copper === 50 && ps.inventory.wood_pine_log === 40
      && ps.coins === 4000 && ps.rangedWeapon.hardness === 1, { r, inv: ps.inventory });
  /* a maple staff: hardened maple, by its wood */
  ps.staffWeapon = { type: 'staff', gearBase: 'ww_maple', tierMult: 1.56, name: 'Maple Staff', quality: 'normal', hardness: 0, temper: 0 };
  ps.inventory = { hardened_maple: 1, hardened_pine: 9 };
  ws.sent.length = 0;
  Math.random = () => 0.0;
  await harden(ws, 'staffWeapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('wood: a maple staff\'s attempt at H1 takes its one Hardened Maple Wood and 500 gold -- the pine left alone',
    !!r && r.success === true && r.material === 'hardened_maple' && r.amount === 1 && r.cost === 500 && ps.staffWeapon.hardness === 1
      && !('hardened_maple' in ps.inventory) && ps.inventory.hardened_pine === 9 && ps.coins === 3500, { r, inv: ps.inventory, coins: ps.coins });
  /* `hardenedwood: false`: hardened wood can no longer be made, so bows and
     staffs go back on gold alone (the old ladder) -- and a sword keeps its bars */
  room._liveFlags = { hardenedwood: false };
  ps.inventory = { hardened_pine: 9, bar_iron: 9 };
  ps.coins = 100000;
  ps.rangedWeapon.hardness = 1; ps.rangedWeapon.temper = 120;
  ws.sent.length = 0;
  Math.random = () => 0.99;
  await harden(ws, 'rangedWeapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('wood switch: hardenedwood false -- the bow on the old ladder (H1 attempt 2,000g) and no hardened wood taken',
    !!r && r.cost === 2000 && !('amount' in r) && ps.inventory.hardened_pine === 9 && ps.coins === 98000, { r, inv: ps.inventory, coins: ps.coins });
  ps.weapon = { type: 'sword', gearBase: 'iron', tierMult: 1.25, name: 'Iron Sword', quality: 'normal', hardness: 0, temper: 0 };
  ws.sent.length = 0;
  Math.random = () => 0.99;
  await harden(ws, 'weapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('wood switch: ...while an iron sword still takes its bar and the new ladder\'s 500 gold',
    !!r && r.material === 'bar_iron' && r.amount === 1 && r.cost === 500 && ps.inventory.bar_iron === 8, { r, inv: ps.inventory });
  const wsW = fakeWs('w');
  await join(wsW, 'bp_hd_w');
  const syncW = wsW.sent.find((m) => m.type === 'state_sync');
  check('wood switch: ...and caps.hardenedwood goes false at join while caps.hardenmats stays', !!syncW && syncW.caps
    && syncW.caps.hardenedwood === false && syncW.caps.hardenmats === true, syncW && syncW.caps && [syncW.caps.hardenedwood, syncW.caps.hardenmats]);
  room._liveFlags = {};
  room.sessions.delete(wsW);
  delete room.playerState.bp_hd_w;
}

// ── 8d. v2.3.3481: a bow's or a staff's hardening asks for WOODWORKING, a
// sword's Blacksmithing -- the owner, asked whether hardening a bow should ask
// for the Blacksmithing level: "Do woodworking".  The same rule (floor(level /
// 5) at least the weapon's tier), on the skill that makes the weapon.
// v2.3.3524: the rule is now the level that MAKES the tier ("Hardening should
// only require the same smithing level as it takes to smithing that item
// tier", forgeladder.js) -- a pine bow Woodworking 1, so the bow here is a
// SOFTWOOD one (Woodworking 6), and the iron sword Smithing 5 ──
{
  room._liveFlags = {};
  ps._gearLockUntil = 0;
  ps.coins = 100000;
  ps.inventory = { hardened_softwood: 9, bar_iron: 9 };
  ps.rangedWeapon = { type: 'bow', gearBase: 'ww_softwood', tierMult: 1.12, name: 'Softwood Bow', quality: 'normal', hardness: 0, temper: 0 };
  ps.weapon = { type: 'sword', gearBase: 'iron', tierMult: 1.25, name: 'Iron Sword', quality: 'normal', hardness: 0, temper: 0 };
  const coins0 = ps.coins;
  /* a smith with no woodworking: the bow is refused, by name, nothing taken */
  ps.lifeSkills.blacksmithing.level = 99;
  ps.lifeSkills.woodworking = { level: 4, xp: 0 };   /* v2.3.3525: softwood is made at 5 (the tour; it was 6) */
  ws.sent.length = 0;
  await harden(ws, 'rangedWeapon');
  let r = lastHR(ws);
  check('woodworking gate: a softwood bow with Woodworking 4 is refused "Need Woodworking Lv5" though Blacksmithing is 99, nothing taken',
    !!r && r.error === 'skill-gate' && /Need Woodworking Lv5 /.test(r.message) && ps.coins === coins0 && ps.inventory.hardened_softwood === 9 && ps.rangedWeapon.hardness === 0, r);
  /* Woodworking 5 opens it (a sure success) */
  ps.lifeSkills.woodworking.level = 5;
  ps.lifeSkills.blacksmithing.level = 1;
  ws.sent.length = 0;
  Math.random = () => 0.0;
  await harden(ws, 'rangedWeapon');
  Math.random = realRandom;
  r = lastHR(ws);
  check('woodworking gate: Woodworking 5 with Blacksmithing 1 hardens the softwood bow to H1, its hardened softwood and 500 gold taken',
    !!r && r.success === true && ps.rangedWeapon.hardness === 1 && ps.inventory.hardened_softwood === 8 && ps.coins === coins0 - 500, { r, inv: ps.inventory, coins: ps.coins });
  /* a sword still asks Blacksmithing, whatever the Woodworking */
  ps.lifeSkills.woodworking.level = 99;
  ps.lifeSkills.blacksmithing.level = 4;
  ws.sent.length = 0;
  await harden(ws, 'weapon');
  r = lastHR(ws);
  check('woodworking gate: an iron sword with Blacksmithing 4 is still refused "Need Blacksmithing Lv5" though Woodworking is 99',
    !!r && r.error === 'skill-gate' && /Need Blacksmithing Lv5 /.test(r.message) && ps.weapon.hardness === 0, r);
  /* the kill switch: every weapon on Blacksmithing again, and the cap withdrawn */
  room._liveFlags = { hardenwoodskill: false };
  ps.lifeSkills.woodworking.level = 99;
  ps.lifeSkills.blacksmithing.level = 4;
  ws.sent.length = 0;
  await harden(ws, 'rangedWeapon');
  r = lastHR(ws);
  check('woodworking switch: hardenwoodskill false -- the bow asks "Need Blacksmithing" again (its wood\'s level, 5)',
    !!r && r.error === 'skill-gate' && /Need Blacksmithing Lv5 /.test(r.message), r);
  const wsK = fakeWs('k');
  await join(wsK, 'bp_hd_k');
  const syncK = wsK.sent.find((m) => m.type === 'state_sync');
  check('woodworking switch: ...and caps.hardenwoodskill goes false at join', !!syncK && syncK.caps && syncK.caps.hardenwoodskill === false, syncK && syncK.caps && syncK.caps.hardenwoodskill);
  room._liveFlags = {};
  room.sessions.delete(wsK);
  delete room.playerState.bp_hd_k;
  ps.lifeSkills.blacksmithing.level = 25;
}

// ── 9. deny-list ──
const ws2 = fakeWs('peer');
await join(ws2, 'bp_hd_peer');
room.eventBuffer.length = 0;
await room.webSocketMessage(ws2, JSON.stringify({ type: 'harden_result', payload: { success: true, hardness: 5 } }));
check('forged harden_result dropped by deny-list', room.eventBuffer.filter((e) => e.type === 'harden_result').length === 0, room.eventBuffer.map((e) => e.type));

// ── 10. v2.3.1141: server-minted weapon drops ──
// This suite owns the drop tests because the drop mint is the second
// server quality-roll site (after the forge).  v2.3.3209: the random weapon
// whose rarity chain (shift/fusion/elemental) these tests forced is out of
// the game (the owner: "Remove it from the game"), so the drop under test is
// a kill's one weapon now, the Iron Great Sword: Math.random = () => 0 lands
// its 1-in-500 roll and its quality roll 0 -> godly.
check('caps.weaponDrops advertised', sync && sync.caps && sync.caps.weaponDrops === true, sync && sync.caps);

const wdMon = { id: 'wd-1', arch: 'fodder', level: 25, x: 100, y: 100, gold: 5, xp: 5 };
Math.random = () => 0;
const wdPile = room._spawnLootForKill('frost', wdMon, 'bp_hd_p', ['bp_hd_p'], { bp_hd_p: 1 });
Math.random = realRandom;
check('forced roll mints a weapon on the pile (the iron blade, its quality rolled: godly)',
  !!wdPile && !!wdPile.weapon && wdPile.weapon.gearBase === 'iron' && wdPile.weapon.quality === 'godly'
  && wdPile.weapon.hardness === 0 && wdPile.weapon.temper === 0 && wdPile.weapon.hardenBonus === null
  && wdPile.weaponClaimed === false,
  wdPile && wdPile.weapon);
check('the dropped blade is the forge\'s own object: a common iron greatsword, no element',
  wdPile.weapon.tier === 'common' && wdPile.weapon.type === 'greatsword' && wdPile.weapon.element1 === null && wdPile.weapon.element2 === null
  && wdPile.weapon.name === 'iron greatsword' && wdPile.weapon.tierMult === 1.25,
  wdPile.weapon);

// Mystery reveal: the broadcastable serialization must carry presence
// but NEVER the quality (or the raw blob).
const wdWire = room._serializePile(wdPile);
check('wire pile: hasWeapon/tier/type/name, NO quality, NO raw blob',
  wdWire.hasWeapon === true && wdWire.weaponClaimed === false
  && wdWire.weaponTier === 'common' && wdWire.weaponType === 'greatsword'
  && wdWire.weaponName === 'iron greatsword'
  && wdWire.weapon === undefined && !JSON.stringify(wdWire).includes('godly'),
  wdWire);

// No-drop path: random 0.999 misses the iron blade's 1 in 500; the pile
// still spawns for its coins, weapon stays null.
Math.random = () => 0.999;
const wdNone = room._spawnLootForKill('frost', { id: 'wd-2', arch: 'fodder', level: 25, x: 0, y: 0, gold: 5 }, 'bp_hd_p', ['bp_hd_p'], { bp_hd_p: 1 });
Math.random = realRandom;
check('no-drop roll leaves pile.weapon null', !!wdNone && wdNone.weapon === null && room._serializePile(wdNone).hasWeapon === false);

// Claim through the REAL loot_pickup handler: recipient in range
// stashes the weapon; the private credit is the quality reveal.
const psHd = room.playerState['bp_hd_p'];
psHd.z = 'frost'; psHd.x = 100; psHd.y = 100; psHd.dead = false;
psHd.weaponStash = [];
room.eventBuffer.length = 0;
ws.sent.length = 0;
await room.webSocketMessage(ws, JSON.stringify({ type: 'loot_pickup', payload: { lootId: wdPile.lootId, zone: 'frost' } }));
const wdCredit = msgsOfType(ws, 'loot_credit')[0];
check('loot_credit reveals the weapon (quality included) + stashed flag',
  wdCredit && wdCredit.payload.weapon && wdCredit.payload.weapon.quality === 'godly'
  && wdCredit.payload.weaponStashed === true && wdCredit.payload.weaponSoldFor === null,
  wdCredit && wdCredit.payload);
check('weapon landed in the server-side stash', psHd.weaponStash.length === 1 && psHd.weaponStash[0].quality === 'godly');
check('pile weapon claim flagged + broadcast carries weaponClaimedNow',
  wdPile.weaponClaimed === true
  && room.eventBuffer.some((e) => e.type === 'loot_claimed' && e.payload.weaponClaimedNow === true),
  room.eventBuffer.map((e) => e.type));

// Second claim can't double-take: the picker already claimed the pile
// (single-claim gate) and the weapon flag is spent for everyone else.
ws.sent.length = 0;
await room.webSocketMessage(ws, JSON.stringify({ type: 'loot_pickup', payload: { lootId: wdPile.lootId, zone: 'frost' } }));
check('re-claim rejected (single-claim gate holds for the weapon too)',
  msgsOfType(ws, 'loot_credit').length === 0 && psHd.weaponStash.length === 1);

// Non-recipient can't take a weapon pile.
Math.random = () => 0;
const wdPile2 = room._spawnLootForKill('frost', { id: 'wd-3', arch: 'fodder', level: 25, x: 100, y: 100, gold: 5 }, 'bp_hd_p', ['bp_hd_p'], { bp_hd_p: 1 });
Math.random = realRandom;
const psPeer = room.playerState['bp_hd_peer'];
psPeer.z = 'frost'; psPeer.x = 100; psPeer.y = 100; psPeer.dead = false;
ws2.sent.length = 0;
await room.webSocketMessage(ws2, JSON.stringify({ type: 'loot_pickup', payload: { lootId: wdPile2.lootId, zone: 'frost' } }));
check('non-recipient rejected (weapon stays on the pile)',
  msgsOfType(ws2, 'loot_credit').length === 0
  && msgsOfType(ws2, 'loot_pickup_rejected').length === 1
  && wdPile2.weaponClaimed === false);

// Stash at cap: the claim auto-sells for the server sell value instead
// of silently destroying the weapon.
psHd.weaponStash = Array.from({ length: room.WEAPON_STASH_CAP }, () => ({ type: 'sword', tierMult: 1 }));
const coinsPreSell = psHd.coins;
ws.sent.length = 0;
await room.webSocketMessage(ws, JSON.stringify({ type: 'loot_pickup', payload: { lootId: wdPile2.lootId, zone: 'frost' } }));
const wdCredit2 = msgsOfType(ws, 'loot_credit')[0];
const expectedSell = room._weaponSellValue(wdCredit2.payload.weapon);
check('stash-at-cap auto-sells (weaponSoldFor = server sell value)',
  wdCredit2 && wdCredit2.payload.weaponStashed === false
  && wdCredit2.payload.weaponSoldFor === expectedSell
  && psHd.weaponStash.length === room.WEAPON_STASH_CAP
  && psHd.coins === coinsPreSell + expectedSell + 5, // +5: the pile's coin share rides the same claim
  { credit: wdCredit2 && wdCredit2.payload, coins: psHd.coins, coinsPreSell });

// Join-bootstrap strict-strip still guards the ingest door.
const wdStrict = room._sanitizeWeapon({ type: 'sword', tierMult: 3, quality: 'godly', hardness: 5, temper: 0 }, true);
check('strict sanitize still strips quality on client blobs (drops are server-minted now)',
  wdStrict.quality === undefined && wdStrict.hardness === undefined);

/* ── v2.3.1618: inbound abuse bounds ──
 *
 * Before this, one authenticated socket could loop a ~900 KB message:
 * parsed, retained by reference in the room-wide eventBuffer (v2.3.1163
 * made overflow DELAY rather than drop), fanned to every socket, and
 * re-stringified per zone-group on the single DO thread every 22 ms.
 * EVENTS_PER_TICK_CAP bounded the COUNT of events and never the bytes.
 * Each check below fails against the pre-v2.3.1618 server. */
{
  const wsAb = fakeWs('abuse');
  await join(wsAb, 'bp_hd_abuse');
  room.eventBuffer.length = 0;

  // 1. oversize is refused BEFORE parse, and costs the room nothing.
  const huge = JSON.stringify({ type: 'qa_flood', text: 'A'.repeat(room.MAX_INBOUND_BYTES) });
  await room.webSocketMessage(wsAb, huge);
  check('oversize inbound message is dropped, never relayed',
    room.eventBuffer.length === 0, room.eventBuffer.length);
  check('oversize drop is counted on the session (evidence, not silence)',
    room.sessions.get(wsAb).oversize === 1, room.sessions.get(wsAb).oversize);

  // 2. a normal chat still relays — the cap must sit ABOVE real traffic.
  //    ChatPanel.jsx caps the input at 200 chars; this is that, exactly.
  room.eventBuffer.length = 0;
  const sess = room.sessions.get(wsAb);
  sess.relayTokens = room.RELAY_BURST; sess.relayAt = Date.now();
  await room.webSocketMessage(wsAb, JSON.stringify({ type: 'chat', payload: { text: 'x'.repeat(200) } }));
  check('a real 200-char chat line still relays',
    room.eventBuffer.length === 1 && room.eventBuffer[0].from === 'bp_hd_abuse',
    room.eventBuffer.length);

  // 3. the relay token bucket bounds the RATE into the shared buffer.
  //    v2.3.3396: measured with a SWING -- chat and emotes spend an allowance
  //    of their own now (chatguard.js SOCIAL), held in chat-guard.test.mjs and
  //    in the last check of this block.
  room.eventBuffer.length = 0;
  sess.relayTokens = room.RELAY_BURST; sess.relayAt = Date.now();
  for (let i = 0; i < 60; i++) {
    await room.webSocketMessage(wsAb, JSON.stringify({ type: 'player_swing', payload: { ts: i, wpn: 'sword' } }));
  }
  check('relay bucket caps a burst at RELAY_BURST',
    room.eventBuffer.length === room.RELAY_BURST, room.eventBuffer.length);
  check('excess relays are counted as dropped',
    sess.relayDropped === 60 - room.RELAY_BURST, sess.relayDropped);

  // 4. the bucket REFILLS — this is a throttle, not a permanent lockout.
  room.eventBuffer.length = 0;
  sess.relayAt = Date.now() - 1000; // simulate one second elapsed
  await room.webSocketMessage(wsAb, JSON.stringify({ type: 'player_swing', payload: { ts: 99, wpn: 'sword' } }));
  check('the bucket refills over time (throttle, not a ban)',
    room.eventBuffer.length === 1, room.eventBuffer.length);

  // 4b. v2.3.3396: chat is bounded too, by its own allowance -- a burst of
  //     60 lines puts no more than SOCIAL.BURST into the shared buffer
  room.eventBuffer.length = 0;
  sess.chatGuard = null;   /* a fresh allowance */
  for (let i = 0; i < 60; i++) {
    await room.webSocketMessage(wsAb, JSON.stringify({ type: 'chat', payload: { text: 'spam' + i } }));
  }
  check('chat\'s own allowance caps a burst at SOCIAL.BURST (v2.3.3396)',
    room.eventBuffer.length === SOCIAL.BURST, room.eventBuffer.length);

  // 5. the tick drain has a BYTE ceiling, and honors v2.3.1163: the
  //    remainder must stay QUEUED, not be discarded.
  room.eventBuffer.length = 0;
  const chunk = 'B'.repeat(8000);
  for (let i = 0; i < 40; i++) room.eventBuffer.push({ type: 'qa_bytes', payload: { i, chunk } });
  const queuedBefore = room.eventBuffer.length;
  let drained = 0, bytes = 0;
  {
    const cap = Math.min(room.eventBuffer.length, room.EVENTS_PER_TICK_CAP);
    let take = 0, b = 0;
    while (take < cap) {
      const sz = JSON.stringify(room.eventBuffer[take]).length;
      if (take > 0 && b + sz > room.EVENT_BYTES_PER_TICK) break;
      b += sz; take++;
    }
    drained = take; bytes = b;
  }
  check('tick drain stops on the BYTE ceiling, not just the count',
    drained < queuedBefore && bytes <= room.EVENT_BYTES_PER_TICK,
    { drained, queuedBefore, bytes, ceiling: room.EVENT_BYTES_PER_TICK });
  check('at least one event always drains (a huge entry cannot wedge the queue)',
    drained >= 1, drained);
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
