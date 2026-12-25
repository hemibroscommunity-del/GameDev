/* ═══ v2.3.7386: BATCH C — ONBOARDING, ALL 3 STARTER WEAPONS, GESTURE TUTORIAL & 8-ELEMENT STARTER PET ═══
 *
 * Verifies:
 *   1. Mayor Bro's first quest (tut_1) immediately grants all 3 starter weapon types
 *      (Copper Great Sword, Pine Bow, Pine Staff) + Pine Shield on accept, all
 *      equippable at Lv 1, with no duplicate weapon grant on turn-in.
 *   2. STARTER_PET_KINDS mirrors between server and client with exactly 8 Lv 1 pets
 *      covering all 8 starter elements (flora, flame, water, frost, wind, stone,
 *      storm, venom).
 *   3. pet_starter_claim allows claiming any of the 8 starter pets once per character,
 *      activates it immediately (setting _petWire and journal), refuses invalid kinds
 *      and duplicate claims (even after releasing), respects petbook kill switch, and
 *      allows the Lv 1 starter pet to fetch loot from PETS.FETCH_RANGE immediately.
 *   4. Brief skippable GestureTutorial + StarterPetModal are wired cleanly.
 */
import fs from 'node:fs';
import { GameRoom } from '../src/index.js';
import { QUEST_REWARDS } from '../src/data.js';
import { PET_KINDS as SRV_PET_KINDS, STARTER_PET_KINDS as SRV_STARTERS } from '../src/petbook.js';
import { PETS } from '../src/pets.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { WHEEL_CENTRE } from '../src/wheelspawns.js';
import { QUEST_CHAINS } from '../../src/data/gameSystems.js';
import { PET_KINDS as CLI_PET_KINDS, STARTER_PET_KINDS as CLI_STARTERS, TRAP_WORDS } from '../../src/data/trapping.js';
import { gearFlashWants } from '../../src/ui/mobile/gearFlash.js';
import { SAY as GESTURE_SAY } from '../../src/data/say/gestureTutorial.js';
import { SAY as STARTER_SAY } from '../../src/data/say/starterPet.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS', name); }
  else { failed++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

function makeState() {
  const store = new Map();
  return {
    _store: store,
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
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs(label) {
  return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} };
}

const room = new GameRoom(makeState(), mockEnv);
async function join(id) {
  const ws = fakeWs(id);
  room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 40, lastPing: 0, lastRecv: Date.now() });
  await room.webSocketMessage(ws, JSON.stringify({
    type: 'join', id, name: 'Tester', phrase: 'ph-' + id, protocolVersion: 2,
    data: { x: WHEEL_CENTRE[0], y: WHEEL_CENTRE[1], z: WHEEL_ZONE },
  }));
  return { ws, ps: room.playerState[id] };
}
const send = (ws, type, payload) => room.webSocketMessage(ws, JSON.stringify({ type, payload }));
const lastPets = (ws) => ws.sent.filter((m) => m.type === 'pets_state').pop()?.payload;

// ── 1. All 3 starter weapons + shield granted on accepting tut_1 ──
{
  const { ws, ps } = await join('bp_bc_wpn');
  await send(ws, 'quest_accept', { questId: 'tut_1' });
  const types = (ps.weaponStash || []).map((w) => w.type).sort();
  check('1a accepting tut_1 grants greatsword, bow, and staff immediately',
    types.join(',') === 'bow,greatsword,staff', { stash: ps.weaponStash });
  check('1b accepting tut_1 also grants Pine Shield',
    !!ps.shield && ps.shield.name === 'Pine Shield', ps.shield);
  check('1c all 3 granted weapons are equippable at Lv 1 under prog3',
    (ps.weaponStash || []).every((w) => room._prog3EquipOk(ps, 'weapon', w) === true), ps.weaponStash);

  const countBeforeTurnIn = ps.weaponStash.length;
  ps.inventory['slime-remnants'] = 4;
  await send(ws, 'quest_turn_in', { questId: 'tut_1' });
  check('1d turning in tut_1 completes without duplicating bow or staff',
    ps._quests.tut_1 === 'turnedIn' && ps.weaponStash.length === countBeforeTurnIn,
    { status: ps._quests.tut_1, before: countBeforeTurnIn, after: ps.weaponStash.length });

  const cliGives = QUEST_CHAINS.tut_1.gives || [];
  check('1e client QUEST_CHAINS.tut_1.gives mirrors all 4 items with when:"accept"',
    cliGives.length === 4 && cliGives.every((g) => g.when === 'accept') && !QUEST_REWARDS.tut_1.item, cliGives);

  const flash = gearFlashWants({
    _quests: { tut_1: 'active' },
    weapon: null, rangedWeapon: null, staffWeapon: null, shield: null,
    weaponStash: ps.weaponStash,
    shieldStash: [{ name: 'Pine Shield' }],
  });
  check('1f gearFlashWants lights up sword, bow, staff, and shield immediately while tut_1 is active',
    flash.melee && flash.bow && flash.staff && flash.shield, flash);
}

// ── 2. STARTER_PET_KINDS table integrity (8 starter elements) ──
{
  check('2a server and client STARTER_PET_KINDS match identically',
    SRV_STARTERS.length === 8 && SRV_STARTERS.join(',') === CLI_STARTERS.join(','),
    { srv: SRV_STARTERS, cli: CLI_STARTERS });
  const els = new Set(SRV_STARTERS.map((k) => SRV_PET_KINDS[k]?.el));
  const wantEls = ['flora', 'flame', 'water', 'frost', 'wind', 'stone', 'storm', 'venom'];
  check('2b STARTER_PET_KINDS covers all 8 distinct starter elements',
    els.size === 8 && wantEls.every((e) => els.has(e))
    && SRV_STARTERS.every((k) => CLI_PET_KINDS[k]?.el === SRV_PET_KINDS[k]?.el),
    [...els]);
  check('2c refusal strings for bad-kind and starter-claimed exist in TRAP_WORDS',
    typeof TRAP_WORDS['bad-kind'] === 'string' && typeof TRAP_WORDS['starter-claimed'] === 'string');
}

// ── 3. pet_starter_claim: all 8 kinds, one-time rule, validation, loot fetch ──
{
  for (const kind of SRV_STARTERS) {
    const pid = 'bp_bc_pet_' + kind;
    const { ws, ps } = await join(pid);
    const before = lastPets(ws);
    check(`3a[${kind}] fresh character starts with starterClaimed=false`,
      before && before.starterClaimed === false && before.list.length === 0, before);
    await send(ws, 'pet_starter_claim', { kind });
    const after = lastPets(ws);
    const pet = after && after.list && after.list[0];
    check(`3b[${kind}] claiming mints Lv 1 stage-1 ${kind}, sets active, updates wire & journal`,
      after && after.op === 'starter' && !after.error && after.starterClaimed === true
      && after.list.length === 1 && pet && pet.kind === kind && pet.lv === 1 && pet.stage === 1
      && after.active === pet.id && typeof ps._petWire === 'string' && ps._petWire.startsWith(kind + '.1.0.')
      && after.journal[kind + '.1'] && after.journal[kind + '.1'].n === 1,
      { after, wire: ps._petWire });
  }

  // Validation, duplicate refusal, release-and-reclaim refusal, kill switch
  const { ws, ps } = await join('bp_bc_pet_rules');
  for (const bad of ['', 'lurkling', 'dragon', '__proto__', null, 42]) {
    await send(ws, 'pet_starter_claim', { kind: bad });
    const res = lastPets(ws);
    check(`3c invalid kind ${JSON.stringify(bad)} is refused with bad-kind`,
      res && res.error === 'bad-kind' && res.starterClaimed === false && res.list.length === 0, res);
  }
  room._liveFlags = { petbook: false };
  await send(ws, 'pet_starter_claim', { kind: 'gobling' });
  check('3d petbook:false kill switch refuses starter claim with off',
    lastPets(ws)?.error === 'off' && room._petbookOf('bp_bc_pet_rules').rec.list.length === 0);
  room._liveFlags = null;

  await send(ws, 'pet_starter_claim', { kind: 'gobling' });
  const claimed = lastPets(ws);
  const petId = claimed && claimed.active;
  await send(ws, 'pet_starter_claim', { kind: 'snowling' });
  check('3e second claim attempt is refused with starter-claimed',
    lastPets(ws)?.error === 'starter-claimed' && room._petbookOf('bp_bc_pet_rules').rec.list.length === 1);

  await send(ws, 'pet_release', { id: petId, confirm: true });
  await send(ws, 'pet_starter_claim', { kind: 'snowling' });
  check('3f releasing the starter pet still prevents claiming another starter pet',
    lastPets(ws)?.error === 'starter-claimed' && room._petbookOf('bp_bc_pet_rules').rec.list.length === 0);

  // Loot fetch works immediately for a Lv 1 starter pet at PETS.FETCH_RANGE
  const { ws: wsL, ps: psL } = await join('bp_bc_pet_loot');
  await send(wsL, 'pet_starter_claim', { kind: 'dewdrop' });
  const coins0 = psL.coins || 0;
  const lootId = 'loot_bc_test_1';
  room.loot = room.loot || {};
  room.loot[WHEEL_ZONE] = [{
    lootId,
    zone: WHEEL_ZONE,
    x: psL.x + Math.min(420, PETS.FETCH_RANGE - 40),
    y: psL.y,
    coins: 17,
    skull: null,
    shard: null,
    recipients: ['bp_bc_pet_loot'],
    shares: { bp_bc_pet_loot: 1 },
    killerName: 'Tester',
    ts: Date.now() - 1000,
    inventoryClaimed: false,
    claimedBy: {},
    weapon: null,
    weaponClaimed: false,
  }];
  await send(wsL, 'loot_pickup', { lootId, zone: WHEEL_ZONE, viaPet: true });
  check('3g claimed Lv 1 starter pet fetches monster loot from 420px away viaPet',
    (psL.coins || 0) === coins0 + 17 && room.loot[WHEEL_ZONE].length === 0,
    { coins0, coins: psL.coins, remaining: room.loot[WHEEL_ZONE].length });

  // Character reset clears starterClaimed
  await room._resetCharacterData('bp_bc_pet_rules');
  const { ws: wsR } = await join('bp_bc_pet_rules');
  await send(wsR, 'pet_starter_claim', { kind: 'sparklet' });
  check('3h restarting character allows picking a starter pet again',
    lastPets(wsR)?.op === 'starter' && !lastPets(wsR)?.error && lastPets(wsR)?.list[0]?.kind === 'sparklet');
}

// ── 4. Brief skippable GestureTutorial & StarterPetModal wiring ──
{
  const gtSrc = fs.readFileSync(new URL('../../src/ui/mobile/GestureTutorial.jsx', import.meta.url), 'utf8');
  const spSrc = fs.readFileSync(new URL('../../src/ui/mobile/StarterPetModal.jsx', import.meta.url), 'utf8');
  const qSrc = fs.readFileSync(new URL('../../src/game/quests.js', import.meta.url), 'utf8');
  check('4a GestureTutorial has 4 brief cards and a Skip button',
    (gtSrc.match(/\{ id: '/g) || []).length === 4 && /data-gesture-tut-skip/.test(gtSrc)
    && typeof GESTURE_SAY['gestureTutorial.skip'] === 'string');
  check('4b StarterPetModal renders STARTER_PET_KINDS with PetPortrait and loot fetch copy',
    /STARTER_PET_KINDS\.map/.test(spSrc) && /<PetPortrait/.test(spSrc)
    && /picks up loot/.test(STARTER_SAY['starterPet.subtitle']));
  check('4c quests.js acceptQuest launches GestureTutorial -> StarterPetModal on tut_1 accept',
    /questPanel\.quest\.id === 'tut_1'/.test(qSrc) && /gestureTutorialBus\.open/.test(qSrc) && /starterPetBus\.open/.test(qSrc));
}

console.log(`\nbatch-c-onboarding-pets: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
