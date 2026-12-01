/* ═══ v2.3.6926: ANOTHER PLAYER INSIDE THE DASHBOARD, PLAYED (card OG part 5; src/game/dashInspect.js, dash/DashInspect.jsx) ═══
 *
 * The owner, 2026-12-01: "... "inspect" players just changes the dashboard
 * instead of a new overlay menu."  Two phones in BroTown on the game's default
 * (the former look, `ui2=0`):
 *   1. UPRIGHT (390 x 844, touch): a real tap on Peer shows Peer in the band
 *      (no window over the world): Sword, Bow, Staff; Trade, Duel, Add friend
 *      (and Party), "...", Back to Bro; their name and full-body bro; nine
 *      cells; none of your own bag or gold;
 *   2. "..." opens today's player card; its close comes back to the band;
 *   3. Add friend turns to Friend; Back to Bro shows your own Bro again;
 *   4. Friends' road (__broInspectPlayer) shows them too; a tab of the row
 *      leaves it;
 *   5. SIDEWAYS (844 x 390): shown again, the panels in the short band;
 *      Peer leaving the world takes the band back to Bro.
 * Pictures (deviceScaleFactor 1): tools/qa/out/dashinspect-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');

async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'dashinspect-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
const click = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const look = (P) => P.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1; };
  const box = q('[data-dash-inspect]');
  return {
    shown: box ? box.getAttribute('data-dash-inspect') : null,
    onScreen: vis(box),
    card: !!q('.bt-pcard'),
    chips: Array.from(document.querySelectorAll('[data-inspect-chip]')).map((el) => el.getAttribute('data-inspect-chip')),
    acts: Array.from(document.querySelectorAll('[data-inspect-act]')).filter(vis).map((el) => el.getAttribute('data-inspect-act')),
    friend: q('[data-inspect-act="friend"]') ? q('[data-inspect-act="friend"]').getAttribute('aria-pressed') : null,
    name: q('[data-inspect-name]') ? q('[data-inspect-name]').getAttribute('data-inspect-name') : null,
    figure: q('[data-inspect-figure]') ? q('[data-inspect-figure]').getAttribute('data-inspect-figure') : null,
    cells: document.querySelectorAll('[data-inspect-cell]').length,
    known: document.querySelectorAll('[data-inspect-cell][data-known="1"]').length,
    bag: !!q('[data-gear-bag]'), gold: !!q('[data-gear-gold]'),
    bro: !!q('[data-onebro-card]'),
    panes: ['left', 'mid', 'right'].map((p) => { const el = q('[data-inspect-pane="' + p + '"]'); if (!el) return null; const r = el.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); }),
  };
});
const peerOnScreen = (P, id) => P.page.evaluate((pid) => {
  const S = window._gameState.current;
  const o = S.others && S.others[pid];
  const cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
  if (!o || !S.camera || !cv) return null;
  const r = cv.getBoundingClientRect();
  const ox = o.renderX != null ? o.renderX : o.x, oy = o.renderY != null ? o.renderY : o.y;
  return { x: r.left + (ox - S.camera.x) * (S._worldScaleX || 1), y: r.top + (oy - S.camera.y) * (S._worldScaleY || 1) };
}, id);
async function waitLook(P, ok, ms = 8000) {
  let v = await look(P);
  for (let t = 0; t < ms && !ok(v); t += 400) { await P.page.waitForTimeout(400); v = await look(P); }
  return v;
}

export async function run({ browser, wsPort, webPort, rec }) {
  const { A, B } = await H.joinPair(browser, { wsPort, webPort, nameA: 'Looker', nameB: 'Peer', world: 'wheel', touch: true, viewport: { width: 390, height: 844 }, dpr: 1, query: 'ui2=0' });
  const errors = [];
  A.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  try {
    const idA = await H.readState(A, (S) => S.myId);
    const idB = await H.readState(B, (S) => S.myId);
    await H.devOp(wsPort, 'vitals', idA, { heal: true, god: true, godMinutes: 10 }).catch(() => {});
    await A.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]), [data-new-monster] { visibility: hidden !important; }' }).catch(() => {});
    /* Peer beside Looker, as two players stand */
    const me = await H.serverPlayer(wsPort, idA);
    await H.hopTo(B, me.x + 60, me.y, { tries: 30, step: 40 });
    await A.page.waitForTimeout(2500);

    /* ── 1. a real tap on Peer ── */
    const pt = await peerOnScreen(A, idB);
    if (pt) await A.page.touchscreen.tap(pt.x, pt.y - 20);
    let v = await waitLook(A, (x) => !!x.shown && x.figure === 'body');
    await shot(A, '1-upright');
    rec.ok(`1. upright: a tap on Peer shows them in the band (${v.shown === String(idB)}), no window over the world (card ${v.card}), on screen (${v.onScreen}); panes ${v.panes.join(' | ')}`,
      v.shown === String(idB) && !v.card && v.onScreen && v.panes.every(Boolean), v);
    rec.ok(`1. left: ${v.chips.join(', ')}; ${v.acts.join(', ')}`,
      v.chips.join(',') === 'sword,bow,staff' && ['trade', 'duel', 'friend', 'more', 'back'].every((a) => v.acts.includes(a)), v);
    rec.ok(`1. middle: "${v.name}", their bro drawn (${v.figure}); right: ${v.cells} cells, ${v.known} known; your bag ${v.bag}, gold ${v.gold}`,
      v.name === 'Peer' && v.figure === 'body' && v.cells === 9 && !v.bag && !v.gold, v);

    /* ── 2. "..." is today's card; its close comes back to the band ── */
    await click(A, '[data-inspect-act="more"]');
    v = await waitLook(A, (x) => x.card);
    const cardActs = await A.page.evaluate(() => Array.from(document.querySelectorAll('.bt-pcard [data-act]')).map((e) => e.getAttribute('data-act')));
    await shot(A, '2-card');
    rec.ok(`2. "..." opens today's card (${v.card}): ${cardActs.join(', ')}`, v.card && cardActs.includes('mute') && cardActs.includes('block'), { cardActs });
    await click(A, '.bt-pcard .bt-inspect-close');
    v = await waitLook(A, (x) => !x.card && !!x.shown);
    rec.ok(`2. its close comes back to the band (card ${v.card}, shown ${!!v.shown})`, !v.card && v.shown === String(idB), v);

    /* ── 3. Add friend, then Back to Bro ── */
    await click(A, '[data-inspect-act="friend"]');
    v = await waitLook(A, (x) => x.friend === 'true', 4000);
    rec.ok(`3. Add friend turns to Friend (${v.friend}), the band still on Peer`, v.friend === 'true' && v.shown === String(idB), v);
    await click(A, '[data-inspect-act="back"]');
    v = await waitLook(A, (x) => !x.shown && x.bro);
    rec.ok(`3. Back to Bro: your own Bro again (bro ${v.bro}, bag ${v.bag})`, !v.shown && v.bro && v.bag, v);

    /* ── 4. Friends' road; a tab leaves it ── */
    const f = await A.page.evaluate((id) => !!(window.__broInspectPlayer && window.__broInspectPlayer(id)), idB);
    v = await waitLook(A, (x) => !!x.shown);
    rec.ok(`4. inspect from Friends shows them too (${f}, ${!!v.shown})`, f && v.shown === String(idB) && !v.card, v);
    const tab = await A.page.evaluate(() => { const b = document.querySelector('.bt-navrail [data-nav="quests"]'); if (!b) return false; b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return true; });
    v = await waitLook(A, (x) => !x.shown);
    rec.ok(`4. a tab of the row (Quests: ${tab}) leaves it (${!v.shown})`, tab && !v.shown, v);
    await A.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });

    /* ── 5. sideways; Peer leaves ── */
    await A.page.setViewportSize({ width: 844, height: 390 });
    await A.page.waitForTimeout(2500);
    await A.page.evaluate((id) => window.__broInspectPlayer && window.__broInspectPlayer(id), idB);
    v = await waitLook(A, (x) => !!x.shown && x.figure === 'body');
    await shot(A, '5-sideways');
    rec.ok(`5. sideways: shown in the band (${!!v.shown}, on screen ${v.onScreen}), panes ${v.panes.join(' | ')}; ${v.chips.length} chips, ${v.acts.join(', ')}`,
      v.shown === String(idB) && v.onScreen && v.panes.every(Boolean) && v.chips.length === 3 && ['trade', 'duel', 'friend', 'more', 'back'].every((a) => v.acts.includes(a)), v);
    await B.page.close().catch(() => {});
    v = await waitLook(A, (x) => !x.shown, 25000);
    rec.ok(`5. Peer leaves the world: the band goes back to Bro (${!v.shown})`, !v.shown, v);
    rec.ok(`no page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3));
  } finally {
    await A.page.close().catch(() => {});
    await B.page.close().catch(() => {});
  }
}
