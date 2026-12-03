/* ═══ v2.3.6986: THE BOW'S AND STAFF'S SHORT DEFAULT, PLAYED (card PTS PR 10) ═══
 *
 * The worker (server/src/ptsnumbers.js `shortranged`, PTS PR 5) says
 * caps.shortRanged: an arrow and a bolt reach 300 px before Range, and the
 * page flies them so (gameSystems.js rangedBasePx, game/shortReach.js).  On
 * an upright iPhone by touch in the world (BroTown), a bow and then a staff
 * in hand, a stand-in monster placed straight UP from you (the tall way of an
 * upright screen: the screen's edge is not what stops the shot) at 250 px and
 * at 450 px:
 *
 *   1. cap on (the worker as it ships): the bow's line (S._bowSight) ends at
 *      300 px; the monster at 250 is on it and the thumb's phase is 'reach'
 *      (Block and the specials); at 450 it is off the line and out of reach;
 *      a bow's arrow at 250 flies; the staff's bolt lives 60 ticks (300 px at
 *      5 a tick), not 135;
 *   2. cap off (`shortranged: false`, a second phone joining after the throw:
 *      caps are told at a join): today's page -- the line reaches past 450,
 *      the monster at 450 is on it and in reach, the bolt lives 135 ticks;
 *   3. no page errors.
 *
 * Pictures (deviceScaleFactor 1): tools/qa/out/shortreach-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');
const PHONE = { width: 390, height: 844 };

/* a stand-in monster `up` px straight above you, locked (mp-lockfar's way) */
const place = (P, up, id) => P.page.evaluate(({ up, id }) => {
  const S = window._gameState.current;
  S.monsters = (S.monsters || []).filter((m) => !String(m.id).startsWith('qa-'));
  const m = { id, alive: true, curHp: 5000, maxHp: 5000, hp: 5000, x: S.player.x, y: S.player.y - up,
    renderX: S.player.x, renderY: S.player.y - up, type: 'slime', arch: 'slime', level: 1, zone: S.currentZone, statuses: {} };
  S.monsters.push(m);
  S.lockedTarget = { type: 'monster', id, ref: m, src: 'tap' };
  S._facing = 'up';
  return true;
}, { up, id });
const clear = (P) => P.page.evaluate(() => {
  const S = window._gameState.current;
  S.monsters = (S.monsters || []).filter((m) => !String(m.id).startsWith('qa-'));
  S.lockedTarget = null; S.autoAttack = false;
});
/* what the page says of the one placed: the bow's line, the thumb's phase */
const look = (P) => P.page.evaluate(() => {
  const S = window._gameState.current, b = S._bowSight;
  return { reach: b && typeof b.reach === 'number' ? Math.round(b.reach) : null, on: b ? b.id : null,
    thumb: S._thumbPhase || null, slot: S.rpg && S.rpg.activeSlot };
});
/* the newest shot of yours in flight: its kind, life and the distance flown */
const shots = (P) => P.page.evaluate(() => (window._gameState.current.arrows || []).filter((a) => a && !a._peer && !a.isPeer)
  .map((a) => ({ staff: !!a.isStaff, life: a.life, maxLife: a.maxLife, mult: a._rangeMult || 1, dist: Math.round(a.dist || 0) })));
async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'shortreach-' + name + '.png') }); } catch (e) { /* a picture only */ }
}

async function phone(browser, wsPort, webPort, rec, name, errors) {
  const P = await H.newPlayer(browser, { name, wsPort, webPort, world: 'wheel', viewport: PHONE, touch: true, query: 'manual=5' });   /* the two buttons: the thumb's phase runs (manualCombat.js) */
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  P.page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  try { await H.enterWorld(P); } catch (e) { rec.ok(name + ': enters the world', false, { e: String(e).slice(0, 200), errors: errors.slice(0, 6) }); throw e; }
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(name + ': in the world (BroTown), never the old map', !!w, w);
  const id = await H.readState(P, (S) => S.myId);
  const kit = await H.devOp(wsPort, 'kit', id, { what: 'weapons' }).catch((e) => ({ err: String(e).slice(0, 120) }));
  const armed = await H.armWorker(P, wsPort, id, ['bow', 'staff']).catch((e) => String(e).slice(0, 120));
  const bag = await H.readState(P, (S) => ({ stash: ((S.rpg && S.rpg.weaponStash) || []).map((w) => w && w.type), r: S.rpg && S.rpg.rangedWeapon && S.rpg.rangedWeapon.type, s: S.rpg && S.rpg.staffWeapon && S.rpg.staffWeapon.type }));
  rec.ok(name + ': a bow and a staff in the worker\'s own slots', Array.isArray(armed) && armed.includes('bow') && armed.includes('staff'), { armed, kit: JSON.stringify(kit).slice(0, 300), bag });
  return P;
}

/* one weapon's reading at 250 and at 450 px */
async function weaponLane(P, rec, tag, slot) {
  const eq = slot === 'staff' ? await H.equipWeapon(P, 'staff', 'staffWeapon', 'staff') : await H.equipWeapon(P, 'bow', 'rangedWeapon', 'ranged');
  await P.page.waitForTimeout(900);
  const out = { eq: !!(eq && eq.ok) };
  for (const up of [250, 450]) {
    await place(P, up, 'qa-' + slot + '-' + up);
    await P.page.waitForTimeout(1400);
    out['at' + up] = await look(P);
  }
  /* the shot at 250: the held attack on a lock (the latch's own way) */
  await place(P, 250, 'qa-' + slot + '-fire');
  await P.page.evaluate(() => { const S = window._gameState.current; S.autoAttack = true; });
  let flew = [];
  for (let i = 0; i < 12 && !flew.length; i++) { await P.page.waitForTimeout(250); flew = (await shots(P)).filter((a) => a.staff === (slot === 'staff')); }
  out.shot = flew[0] || null;
  await shot(P, tag + '-' + slot);
  await clear(P);
  await P.page.waitForTimeout(600);
  return out;
}

export async function run({ browser, wsPort, webPort, rec }) {
  const errors = [];
  let A = null, B = null;
  try {
    /* ── 1. the worker as it ships: caps.shortRanged ── */
    A = await phone(browser, wsPort, webPort, rec, 'Shortbow', errors);
    const capA = await H.readState(A, (S) => S._serverCaps && S._serverCaps.shortRanged);
    rec.ok('1 the worker says caps.shortRanged', capA === 1, capA);
    const bowA = await weaponLane(A, rec, 'on', 'ranged');
    rec.ok('1 a bow, cap on: the line ends at 300 px; the monster at 250 is on it and in reach (Block and the specials)',
      bowA.eq && bowA.at250.reach === 300 && bowA.at250.on === 'qa-ranged-250' && bowA.at250.thumb === 'reach', bowA);
    rec.ok('1 ...and the monster at 450 px is off the line and out of reach; an arrow at 250 flies',
      bowA.at450.on !== 'qa-ranged-450' && bowA.at450.thumb !== 'reach' && !!bowA.shot, bowA);
    const stA = await weaponLane(A, rec, 'on', 'staff');
    rec.ok('1 a staff, cap on: in reach at 250, not at 450; its bolt lives 60 ticks (300 px at 5 a tick)',
      stA.eq && stA.at250.thumb === 'reach' && stA.at450.thumb !== 'reach' && !!stA.shot && stA.shot.maxLife === 60, stA);
    await A.page.context().close().catch(() => {});
    A = null;

    /* ── 2. the switch thrown: today's page ── */
    await H.liveFlag(wsPort, 'shortranged', false);
    B = await phone(browser, wsPort, webPort, rec, 'Longbow', errors);
    const capB = await H.readState(B, (S) => S._serverCaps ? (S._serverCaps.shortRanged === undefined ? 'absent' : S._serverCaps.shortRanged) : null);
    rec.ok('2 `shortranged: false`: the worker no longer says the cap', capB === 'absent', capB);
    const bowB = await weaponLane(B, rec, 'off', 'ranged');
    rec.ok('2 a bow, no cap: the line reaches past 450 px, and the monster at 450 is on it and in reach (today\'s 675)',
      bowB.eq && bowB.at450.reach > 450 && bowB.at450.on === 'qa-ranged-450' && bowB.at450.thumb === 'reach' && !!bowB.shot, bowB);
    const stB = await weaponLane(B, rec, 'off', 'staff');
    rec.ok('2 a staff, no cap: in reach at 450; its bolt lives 135 ticks (675 px)',
      stB.eq && stB.at450.thumb === 'reach' && !!stB.shot && stB.shot.maxLife === 135, stB);

    rec.ok('3 no page errors', errors.length === 0, errors.slice(0, 5));
  } finally {
    await H.liveFlag(wsPort, 'shortranged', null).catch(() => null);
    if (A) await A.page.context().close().catch(() => {});
    if (B) await B.page.context().close().catch(() => {});
  }
}
