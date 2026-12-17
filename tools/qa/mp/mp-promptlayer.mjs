/* ═══ THE PROMPT LAYER, ON A PHONE AND A COMPUTER (v2.3.7300, card PRM PR 1) ═══
 *
 * The menu review of 2026-12-15 (docs/design/ui-review-2026-12-15/, screens
 * 31, 149, 150, 151, 183, 188, 189): the farm's button in town lay on the
 * controller (the weapon wells, Jump), crossed a computer's third weapon
 * cell, and stayed up over a player's card, your Inspect card and a trade
 * request.  src/game/promptLayer.js places it and hides it now
 * (server/test/prompt-layer.test.mjs holds the rule on the review's five
 * screens' boxes); this plays it in the world (`world: 'wheel'`), the
 * prompt's box and the controls' boxes as the page lays them out.
 *
 * PART 1 -- A PHONE (touch), one page turned between upright (390 x 844) and
 * sideways (844 x 390), standing at an open cell of the town that the page's
 * own probe names (window.__btDigCells, never a written coordinate):
 *   1a  no shovel, upright: "Need a shovel", on no control, inside the screen;
 *   1b  the same sideways;
 *   1c  the shovel in the bag (the worker's grant): Dig, on no control,
 *       sideways and upright;
 *   1d  a player's card (183: a sparring clone of you, shown in the band):
 *       the prompt is gone; Back to Bro brings it back;
 *   1e  your own Inspect card (188): gone; closed: back;
 *   1f  a trade request's drawer (189): gone; closed, a press on Dig the
 *       moment it is back is eaten (no work starts), and it still stands.
 * PART 2 -- A COMPUTER (`wide: true`, 1440 x 900): the shovel and a seed,
 *   2a  Dig over the weapon pill, on none of its three cells;
 *   2b  a click digs; Plant and Fill in in one row, both on none of the
 *       cells (151: Plant crossed the third by 13 x 28 px), Fill in apart.
 * `QA_PL_PART=1` or `=2` runs one part (both by default).
 * Screenshots: tools/qa/mp/out/promptlayer-*.png.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };
const DESK = { width: 1440, height: 900 };
/* the world's door on a busy box (mp-farmanywhere's reason): a wait, not a check */
const ENTER_MS = 240000;
/* what a player presses: the controller's wells and lobes' buttons, the pill's cells */
const CONTROLS = '[data-wpill-slot], .bt-jump-btn, .bt-joystick-base, .bt-rjoy-base, .bt-pad';

export async function run(ctx) {
  const part = process.env.QA_PL_PART || '';
  if (!part || part === '1') await part1(ctx);
  if (!part || part === '2') await part2(ctx);
}

/* the prompt's box against every control's, as laid out (a test's reads, not the game's) */
async function boxes(P) {
  return P.page.evaluate((sel) => {
    const el = document.querySelector('[data-farm-bed-prompt]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const me = { x: r.left, y: r.top, r: r.right, b: r.bottom };
    const hits = [];
    for (const c of document.querySelectorAll(sel)) {
      if (el.contains(c)) continue;
      const q = c.getBoundingClientRect();
      if (q.width < 1 || q.height < 1) continue;
      const cs = getComputedStyle(c);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      const w = Math.min(me.r, q.right) - Math.max(me.x, q.left), h = Math.min(me.b, q.bottom) - Math.max(me.y, q.top);
      if (w > 0 && h > 0) hits.push({ what: c.className || c.getAttribute('data-wpill-slot'), w: Math.round(w), h: Math.round(h) });
    }
    const btns = Array.from(el.querySelectorAll('button[data-farm-step]')).map((b) => { const q = b.getBoundingClientRect(); return { step: b.getAttribute('data-farm-step'), x: q.left, r: q.right, y: q.top, b: q.bottom, text: b.textContent }; });
    return { me, hits, btns, inside: me.x >= 0 && me.r <= innerWidth && me.y >= 0, layer: el.getAttribute('data-prompt-layer'), qa: window.__btPromptLayer ? { ...window.__btPromptLayer } : null };
  }, CONTROLS).catch(() => null);
}

async function setup(P, rec, label) {
  await H.enterWorld(P, ENTER_MS);
  const w = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }),
    (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: label + ' in the world' }).catch(() => null);
  rec.ok(label + ': in the world (guard)', !!w, w);
  if (!w) return null;
  await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});
  const looked = await H.waitFor(P, () => (window.__btTownPlots ? window.__btTownPlots() : null),
    (v) => v && v.on && v.looks >= 1 && !v.stale, { timeout: 30000, label: label + ' looked at the town' }).catch(() => null);
  rec.ok(label + ': looked at the town (guard)', !!looked, looked);
  if (!looked) return null;
  const cells = await P.page.evaluate(() => window.__btDigCells(2400));
  const cell = cells.find((n) => n.under === 0) || cells[0];
  rec.ok(label + ': the page names an open cell (guard)', !!cell, cells.length);
  return cell || null;
}

/* stand at a cell's back so the cell your work is aimed at is it (mp-farmanywhere's) */
async function standAt(P, cell) {
  for (const dy of [-56, -40, -72, -30, -90, 0]) {
    await H.hopTo(P, cell.x, cell.y + dy);
    await P.page.waitForTimeout(400);
    const w = await P.page.evaluate(() => (window.__btTownWork ? window.__btTownWork() : null)).catch(() => null);
    if (w && w.near && w.near.c === cell.c) return true;
  }
  return false;
}

async function promptShown(P, sel, timeout = 6000) {
  return P.page.waitForSelector(sel, { timeout, state: 'visible' }).then(() => true).catch(() => false);
}
async function promptGone(P, timeout = 3000) {
  return P.page.waitForSelector('[data-farm-bed-prompt]', { timeout, state: 'detached' }).then(() => true).catch(() => false);
}

async function part1({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const A = await H.newPlayer(browser, { name: 'Prompter', wsPort, webPort, world: 'wheel', viewport: UPRIGHT, touch: true });
  const errors = [];
  A.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  const stop = H.keepAlive(A, 10000);
  const shot = (name) => A.page.screenshot({ path: join(OUT, `promptlayer-${name}.png`) }).catch(() => {});
  const cell = await setup(A, rec, '1');
  if (!cell) { stop(); return; }
  const id = await H.readState(A, (S) => S.myId);

  /* ── 1a, 1b: no shovel ── */
  const at = await standAt(A, cell);
  const noShovel = '[data-farm-step="dig"][data-town-why="shovel"]';
  for (const [nm, vp] of [['upright', UPRIGHT], ['sideways', SIDEWAYS]]) {
    await A.page.setViewportSize(vp);
    await A.page.waitForTimeout(1500);
    if (nm === 'sideways') await standAt(A, cell);
    const shown = await promptShown(A, noShovel);
    const b = await boxes(A);
    const btn = b && b.btns.find((x) => x.step === 'dig');
    rec.ok('1' + (nm === 'upright' ? 'a' : 'b') + ': no shovel, ' + nm + ': "Need a shovel" on no control, inside the screen',
      at && shown && !!b && b.hits.length === 0 && b.inside && !!btn && /^\s*Need a shovel\s*$/.test(btn.text || '') && b.layer === 'clear', b);
    await shot('noshovel-' + nm);
  }

  /* ── 1c: the shovel ── */
  await H.grant(wsPort, id, 'item', { invKey: 'farming_shovel', count: 1 }).catch(() => {});
  for (const [nm, vp] of [['sideways', SIDEWAYS], ['upright', UPRIGHT]]) {
    await A.page.setViewportSize(vp);
    await A.page.waitForTimeout(1500);
    await standAt(A, cell);
    const shown = await promptShown(A, '[data-farm-step="dig"]:not([data-town-why])', 15000);
    const b = await boxes(A);
    rec.ok('1c: the shovel, ' + nm + ': Dig on no control, inside the screen', shown && !!b && b.hits.length === 0 && b.inside && b.layer === 'clear', b);
    await shot('dig-' + nm);
  }

  /* ── 1d: a player's card (183), shown in the band ── */
  const r = await H.devOp(wsPort, 'spar', id, { add: 'sword', skill: 'dummy' }).catch((e) => ({ ok: false, error: String(e) }));
  let clone = null;
  for (let k = 0; k < 20 && !clone && !(r && r.ok === false); k++) {
    clone = await A.page.evaluate(() => {
      const S = window._gameState.current;
      const ids = S && S._spar && S._spar.ids ? Array.from(S._spar.ids) : [];
      return ids.find((k2) => S.others && S.others[k2]) || null;
    }).catch(() => null);
    if (!clone) await A.page.waitForTimeout(450);
  }
  rec.ok('1d: a sparring clone to show (guard)', !!clone, r);
  if (clone) {
    await A.page.evaluate((cid) => window.__broInspectPlayer && window.__broInspectPlayer(cid), clone);
    const gone = await promptGone(A);
    await shot('card');
    await A.page.evaluate(() => { const b = document.querySelector('[data-dash-inspect] [data-inspect-act="back"]'); if (b) b.click(); else if (window._uiPanels) window._uiPanels.inspect(null); });
    const back = await promptShown(A, '[data-farm-step="dig"]');
    rec.ok('1d: a player\'s card: the prompt gone; Back: it is back', gone && back, { gone, back });
    await H.devOp(wsPort, 'spar', id, { clear: true }).catch(() => {});
  }

  /* ── 1e: your own Inspect card (188) ── */
  await A.page.evaluate(() => window.__broInspectSelf && window.__broInspectSelf());
  const gone2 = await promptGone(A);
  await shot('inspect-self');
  await A.page.evaluate(() => window._uiPanels && window._uiPanels.inspect(null));
  const back2 = await promptShown(A, '[data-farm-step="dig"]');
  rec.ok('1e: your own Inspect card: the prompt gone; closed: it is back', gone2 && back2, { gone2, back2 });

  /* ── 1f: a trade request (189) ── */
  await A.page.evaluate(() => window._uiPanels.trade2({ invite: true, from: 'bp_demo', fromName: 'Rival Bro', ts: Date.now() }));
  const gone3 = await promptGone(A);
  await shot('trade-request');
  /* closed, and a press on Dig the moment it is back: the drawer's own release is never a dig.
     Pressed INSIDE the page, from a MutationObserver (it runs right after the commit that puts
     the button back): a test's tap from outside came 450+ ms late on this box, which draws a few
     frames a second (TRAPS §200), and dug for real (the first run, 2026-12-16) */
  const f = await A.page.evaluate(() => new Promise((done) => {
    const eaten0 = window.__btPromptLayer ? window.__btPromptLayer.swallowed : -1;
    let t0 = 0;
    const press = (b) => {
      const ms = Math.round(performance.now() - t0);
      b.click();
      setTimeout(() => done({ back: true, ms, eaten: (window.__btPromptLayer ? window.__btPromptLayer.swallowed : -1) - eaten0,
        work: !!(window.__btTownWork && window.__btTownWork().work), hold: !!window._gameState.current._farmArtHold }), 60);
    };
    const mo = new MutationObserver(() => {
      const b = document.querySelector('[data-farm-step="dig"]');
      if (b) { mo.disconnect(); press(b); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { mo.disconnect(); done({ back: false }); }, 4000);
    t0 = performance.now();
    window._uiPanels.trade2(null);
  }));
  await A.page.waitForTimeout(800);
  const still = (await A.page.locator('[data-farm-step="dig"]').count()) === 1;
  rec.ok('1f: a trade request: the prompt gone; closed, a press the moment it is back is eaten (no dig), the prompt still there',
    gone3 && f.back && f.eaten === 1 && !f.work && !f.hold && still, { gone3, f, still });

  rec.ok('1: no page errors', errors.length === 0, errors.slice(0, 3));
  stop();
  await A.ctx.close().catch(() => {});
}

async function part2({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const E = await H.newPlayer(browser, { name: 'Clicker', wsPort, webPort, world: 'wheel', viewport: DESK, wide: true });
  const errors = [];
  E.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  const stop = H.keepAlive(E, 10000);
  const shot = (name) => E.page.screenshot({ path: join(OUT, `promptlayer-${name}.png`) }).catch(() => {});
  const cell = await setup(E, rec, '2');
  if (!cell) { stop(); return; }
  const id = await H.readState(E, (S) => S.myId);
  await H.grant(wsPort, id, 'item', { invKey: 'farming_shovel', count: 1 }).catch(() => {});
  await H.grant(wsPort, id, 'item', { invKey: 'seed_carrot', count: 1 }).catch(() => {});
  await E.page.waitForTimeout(1200);
  await standAt(E, cell);

  /* ── 2a: Dig over the pill ── */
  const shown = await promptShown(E, '[data-farm-step="dig"]:not([data-town-why])', 15000);
  const b = await boxes(E);
  rec.ok('2a: a computer: Dig over the weapon pill, on none of its cells', shown && !!b && b.hits.length === 0 && b.inside && b.layer === 'clear', b);
  await shot('desk-dig');

  /* ── 2b: dug, Plant and Fill in in one row (151) ── */
  await E.page.click('[data-farm-step="dig"]').catch(() => {});
  const row = await promptShown(E, '[data-farm-step="fill"]', 45000);
  await E.page.waitForTimeout(600);
  const b2 = await boxes(E);
  const plant = b2 && b2.btns.find((x) => x.step === 'plant');
  const fill = b2 && b2.btns.find((x) => x.step === 'fill');
  const oneRow = !!plant && !!fill && Math.abs(plant.y - fill.y) < 2 && fill.x - plant.r >= 12;
  rec.ok('2b: dug: Plant and Fill in in one row over the pill, on none of its cells, Fill in apart', row && !!b2 && b2.hits.length === 0 && oneRow && b2.layer === 'clear', b2);
  await shot('desk-plant');
  /* the plot given back */
  await E.page.click('[data-farm-step="fill"]').catch(() => {});
  await E.page.waitForTimeout(1500);

  rec.ok('2: no page errors', errors.length === 0, errors.slice(0, 3));
  stop();
  await E.ctx.close().catch(() => {});
}
