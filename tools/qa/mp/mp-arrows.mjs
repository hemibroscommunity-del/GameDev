/* ═══ v2.3.7201: THE BOW NEEDS ARROWS (card ARW PR 2) ═══
 *
 * The owner, 2026-12-08: "Make it so bow now requires arrows. Each wood log
 * can be carved into 100 arrows (all 100 at once) ... Quest from mayor bro
 * awards 100 arrows now too".  The worker: server/src/arrows.js (PR 1); the
 * page: src/game/arrows.js (PR 2).  On an upright phone in the world's
 * BroTown, against a real worker:
 *   1. a new bro hands in Mayor Bro's first quest (tut_1): 100 arrows in the
 *      bag, and the bow's well wears "100";
 *   2. two real shots (the bow held on a monster in front of you, the game's
 *      own fire gate deciding): the well says "98", and the worker's count
 *      comes back 98 (its player_state);
 *   3. a pine log carved from its item page ("Carve arrows": the bag's Gear
 *      summary leads with Light fire, Carve arrows is on its Details page): the crouch
 *      plays (S._carving), "+100" comes, 198 arrows and one log fewer;
 *      ONE picture of the carve, at deviceScaleFactor 2;
 *   4. the page's count put to 0 (the empty bow's prediction): the bow held
 *      on the monster sends no shot, the badge is red "0", and the words
 *      "No arrows: tap a log in your bag, then Details, ..." show once;
 *   5. a computer (`wide: true`): the same words say "click";
 *   6. no page errors.
 *
 * On a session box (2026-12-08) the world is slow to enter: the waits are
 * long, and BT_QA_QUERY=lookpalette=0 halves the run (the look palette's
 * shader is most of SwiftShader's stall).
 *
 *   node tools/qa/mp/run.mjs arrows
 */
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import * as H from './harness.mjs';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const DESK = { width: 1280, height: 800 };

const count = (P) => H.readState(P, (S) => {
  const inv = (S.rpg && S.rpg.inventory) || {};
  return { arrows: inv.arrows || 0, pine: inv.wood_pine_log || 0 };
});
const badge = (P) => P.page.evaluate(() => {
  const b = document.querySelector('[data-arrows]');
  return b ? { text: b.getAttribute('data-arrows'), empty: b.getAttribute('data-arrows-empty') === '1' } : null;
});

/* hand in tut_1: accepted, its four Slime Remains granted (data.js tut_1's
   objective: `slime-remnants`, 4; a first draft granted snowmen, and the
   orchestrator's runs on a session box found it never paid), turned in.
   The worker asks no nearness for either (quests.js). */
async function tut1(P, wsPort, id) {
  await P.page.evaluate(() => { const S = window._gameState.current; if (S && S.channel) S.channel.send({ type: 'quest_accept', payload: { questId: 'tut_1' } }); });
  await H.waitFor(P, (S) => ((S.rpg || {})._quests || {}).tut_1, (v) => v === 'active', { timeout: 60000, label: 'tut_1 taken' }).catch(() => null);
  await H.grant(wsPort, id, 'item', { invKey: 'slime-remnants', count: 4 }).catch(() => {});
  await H.waitFor(P, (S) => ((S.rpg || {}).inventory || {})['slime-remnants'] || 0, (v) => v >= 4, { timeout: 60000, label: 'four Slime Remains' }).catch(() => null);
  await P.page.evaluate(() => { const S = window._gameState.current; if (S && S.channel) S.channel.send({ type: 'quest_turn_in', payload: { questId: 'tut_1', xpCat: 'bow' } }); });
  return H.waitFor(P, (S) => ({ st: ((S.rpg || {})._quests || {}).tut_1, arrows: ((S.rpg || {}).inventory || {}).arrows || 0, bow: ((S.rpg || {}).weaponStash || []).some((w) => w && w.type === 'bow') }),
    (v) => v.st === 'turnedIn' && v.arrows >= 100 && v.bow, { timeout: 60000, label: 'tut_1 paid' }).catch(() => null);
}

/* the bow held on a monster of the page's own, 140 px north of you, until
   `want` shots left the socket or `ms` passed: the shots counted */
const holdOn = (P, want, ms) => P.page.evaluate(({ want, ms }) => new Promise((resolve) => {
  const S = window._gameState.current, F = window._gameFns || {};
  const ch = S.channel;
  window.__qaShots = 0;
  if (ch && !ch.__qaArw) {
    const send = ch.send.bind(ch);
    ch.send = (m) => { try { if (m && (m.event === 'player_projectile' || m.type === 'player_projectile')) window.__qaShots++; } catch (e) { /* counting only */ } return send(m); };
    ch.__qaArw = true;
  }
  const serverWas = S._serverMonsters, keep = S.monsters;
  S._serverMonsters = false;
  const m = F.createMonster('qa-arw', 'fodder', 2, S.player.x, S.player.y - 140, null);
  m.alive = true; m.curHp = m.maxHp = 900000; m.spd = 0; m.vx = 0; m.vy = 0; m.renderX = m.x; m.renderY = m.y;
  S.monsters = [m];
  S.arrows = []; S.swingTimer = 0; S.lockedTarget = null;
  S._aimAngle = -Math.PI / 2; S._aiming = true; S._lastAimAngle = -Math.PI / 2; S.autoAttack = true;
  const t0 = performance.now();
  /* the words over your head while held (a popup lives a second or two:
     sampled each frame, each one once by its stamp) */
  window.__qaSaid = [];
  const seen = new Set();
  const tick = () => {
    for (const p of (S.dmgNumbers || [])) if (p && p.text && /No arrows/.test(p.text) && !seen.has(p)) { seen.add(p); window.__qaSaid.push(p.text); }
    if (window.__qaShots >= want || performance.now() - t0 >= ms) {
      S.autoAttack = false; S._aiming = false; S.monsters = keep || []; S._serverMonsters = serverWas;
      resolve(window.__qaShots);
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}), { want, ms });

/* the "No arrows" words the last hold saw */
const said = (P) => P.page.evaluate(() => window.__qaSaid || []);

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'Fletcher', wsPort, webPort, viewport: PHONE, touch: true, dpr: 2, world: 'wheel' });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String(e && e.message || e).slice(0, 200)));
  try {
    /* a session box draws a few frames a second: a long way in, and the
       caps waited for (the orchestrator's runs, 2026-12-08) */
    await H.enterWorld(P, 400000);
    const id = await H.readState(P, (S) => S.myId);
    const cap = await H.waitFor(P, (S) => !!(S._serverCaps && S._serverCaps.arrows), (v) => v === true, { timeout: 300000, label: 'caps.arrows' }).catch(() => false);
    rec.ok('setup: the worker lists caps.arrows (guard)', cap === true, cap);

    /* 1. tut_1 pays 100 */
    const paid = await tut1(P, wsPort, id);
    rec.ok(`1. tut_1 handed in: 100 arrows and the bow (${JSON.stringify(paid)})`, !!paid && paid.arrows === 100, paid);
    const bowType = await H.readState(P, (S) => ((S.rpg.weaponStash || []).find((w) => w && w.type === 'bow') || {}).type || null);
    await H.equipWeapon(P, bowType || 'bow', 'rangedWeapon', 'ranged');
    await P.page.waitForTimeout(800);
    const b1 = await badge(P);
    rec.ok(`1. ...the bow's well wears "100" (${JSON.stringify(b1)})`, !!b1 && b1.text === '100' && !b1.empty, b1);

    /* 2. two shots */
    const shots = await holdOn(P, 2, 8000);
    await P.page.waitForTimeout(600);
    const b2 = await badge(P);
    rec.ok(`2. two shots (${shots} sent): the well says "98" (${JSON.stringify(b2)})`, shots === 2 && !!b2 && b2.text === '98', { shots, b2 });
    const w2 = await H.waitFor(P, (S) => ((S.rpg || {}).inventory || {}).arrows, (v) => v === 98, { timeout: 60000, label: 'the worker says 98' }).catch(() => null);
    rec.ok('2. ...and the worker\'s count is 98 (its player_state)', w2 === 98, w2);

    /* 3. carve a pine log */
    await H.grant(wsPort, id, 'item', { invKey: 'wood_pine_log', count: 2 }).catch(() => {});
    await H.waitFor(P, (S) => ((S.rpg || {}).inventory || {}).wood_pine_log || 0, (v) => v >= 2, { timeout: 60000, label: 'two logs' }).catch(() => null);
    const c0 = await count(P);
    /* the bag, and the log's tile tapped (mp-meals' way: the panel bus, the tile's pointerup) */
    await P.page.evaluate(() => { try { window.__broDashPanelBus.open('bag'); } catch (e) { /* the band's own */ } });
    await P.page.waitForTimeout(1500);
    const tile = await P.page.$('[data-inv-key="wood_pine_log"]');
    if (tile) { await tile.dispatchEvent('pointerup'); await P.page.waitForTimeout(1200); }
    const carveBtn = P.page.locator('[data-carve-arrows="wood_pine_log"]').first();
    /* the bag's Gear summary (GearPanels.jsx) shows one lead action (Light
       fire, the log's older use) and Details: the item page holds every
       action (itemPageOpen.js: the one list), Carve arrows among them */
    let hasBtn = await carveBtn.waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false);
    let viaMore = false;
    if (!hasBtn) {
      const det = await P.page.$('[data-gear-details]') || await P.page.$('[data-gear-act="more"]');
      if (det) { await det.click({ force: true }).catch(() => {}); viaMore = true; }
      hasBtn = await carveBtn.waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
    }
    const seen3 = hasBtn ? null : await P.page.evaluate(() => ({
      tiles: document.querySelectorAll('[data-inv-key]').length,
      pine: !!document.querySelector('[data-inv-key="wood_pine_log"]'),
      page: !!document.querySelector('[data-item-page]'),
      buttons: [...document.querySelectorAll('button')].map((b) => (b.textContent || '').trim()).filter((t) => t && t.length < 24).slice(0, 30),
      cap: (() => { const S = window._gameState.current; return { arrows: S._serverCaps && S._serverCaps.arrows, carving: !!S._carving, pine: (S.rpg.inventory || {}).wood_pine_log }; })(),
      words: /Carve it into/.test(document.body.innerText), log: /campfire/.test(document.body.innerText),
    }));
    rec.ok(`3. the log's card offers "Carve arrows"${viaMore ? ' (on its Details page)' : ''}`, hasBtn, seen3);
    if (hasBtn) await carveBtn.click({ force: true });
    else await P.page.evaluate(() => { const S = window._gameState.current; S.channel.send({ type: 'carve_arrows', payload: { log: 'wood_pine_log' } }); });
    await P.page.waitForTimeout(500);
    const crouch = await H.readState(P, (S) => !!S._carving);
    await P.page.screenshot({ path: join(OUT, 'arrows-carve.png') }).catch(() => {});
    rec.ok('3. ...the carve\'s crouch plays (one picture: tools/qa/mp/out/arrows-carve.png)', crouch === true, crouch);
    const c1 = await H.waitFor(P, (S) => { const i = (S.rpg || {}).inventory || {}; return { arrows: i.arrows || 0, pine: i.wood_pine_log || 0, wire: S._arrowsWire && S._arrowsWire.t }; },
      (v) => v.arrows === c0.arrows + 100, { timeout: 60000, label: '+100' }).catch(() => null);
    rec.ok(`3. ...198 arrows and one log fewer (${JSON.stringify(c0)} -> ${JSON.stringify(c1)})`, !!c1 && c1.arrows === 198 && c1.pine === c0.pine - 1 && c1.wire === 'arrows_carved', { c0, c1 });

    /* 4. the empty bow */
    await P.page.evaluate(() => { const S = window._gameState.current; delete S.rpg.inventory.arrows; S._arrowsSaid = false; });
    const dry = await holdOn(P, 1, 2500);
    const b4 = await badge(P);
    const s4 = await said(P);
    rec.ok(`4. at 0 the bow sends no shot (${dry}), the badge is red "0" (${JSON.stringify(b4)})`, dry === 0 && !!b4 && b4.text === '0' && b4.empty, { dry, b4 });
    rec.ok(`4. ...and "No arrows" shows once (${JSON.stringify(s4)})`, s4.length === 1 && /tap a log in your bag, then Details, to carve 100/.test(s4[0]), s4);
  } finally {
    await P.ctx.close().catch(() => {});
  }

  /* 5. a computer reads "click" */
  const D = await H.newPlayer(browser, { name: 'DeskArcher', wsPort, webPort, viewport: DESK, world: 'wheel', wide: true });
  D.page.on('pageerror', (e) => errors.push(String(e && e.message || e).slice(0, 200)));
  try {
    await H.enterWorld(D, 400000);
    await H.waitFor(D, (S) => !!(S._serverCaps && S._serverCaps.arrows), (v) => v === true, { timeout: 300000, label: 'caps.arrows' }).catch(() => false);
    const did = await H.readState(D, (S) => S.myId);
    await tut1(D, wsPort, did);
    const bt = await H.readState(D, (S) => ((S.rpg.weaponStash || []).find((w) => w && w.type === 'bow') || {}).type || null);
    await H.equipWeapon(D, bt || 'bow', 'rangedWeapon', 'ranged');
    await D.page.evaluate(() => { const S = window._gameState.current; delete S.rpg.inventory.arrows; S._arrowsSaid = false; });
    await holdOn(D, 1, 2000);
    const w = await said(D);
    rec.ok(`5. on a computer the words say "click" (${JSON.stringify(w)})`, w.length === 1 && /click a log in your bag, then Details, to carve 100/.test(w[0]), w);
  } finally {
    await D.ctx.close().catch(() => {});
  }
  rec.ok('6. no page errors', errors.length === 0, errors.slice(0, 5));
}
