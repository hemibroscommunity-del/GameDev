/* ═══ v2.3.6942: HOW FAR UNDER THE BRO YOUR NAME PLATE HANGS, MEASURED (card OG part 22) ═══
 *
 * The owner, 2026-12-02: "Also move the player name plate down a little it's
 * occluding the character" -- the third ask (v2.3.6930 put the plate under the
 * feet, v2.3.6934 a third of its height lower).  Two nudges by eye were not
 * enough, so this one measures: on an iPhone's screen (390 x 844 at 2x), for
 * each pose, everything but your figure is set not to draw, the lowest pixel
 * the bro draws is found in the screenshot, and the plate's top edge (its
 * bounds) is read beside it.  The gap is the plate's top minus the bro's
 * lowest pixel, in screen (CSS) px; it must stay over zero in every pose.
 *
 * Poses: standing facing down, up, left, right; walking each way; a jump and
 * a swing (the auto attack: a fresh character has no weapon, so it stands);
 * on the board (Z), standing and rolling.  A page label (the Mayor's "1 quest
 * available") inside the box reads as a false low at the box's bottom: look
 * at the picture before believing a sample that is.  Pictures: <out>/plategap-<pose>.png, the bro and
 * his plate as drawn (nothing hidden), for a person to look at.
 *
 * Needs a build (`npm run build`).  Run: node tools/qa/mp/shot-plategap.mjs [outDir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as H from './harness.mjs';

const OUT = process.argv[2] || 'tools/qa/out/plategap';

/* everything but the figure and its ancestors stops drawing (renderable), the
   figure's plate layer too when `ui` is false; `undo` puts it all back */
const isolate = (P, ui) => P.page.evaluate((ui) => {
  const fig = window.__btOwnPlateFig && window.__btOwnPlateFig();
  if (!fig) return false;
  const off = [];
  let n = fig;
  while (n && n.parent) {
    for (const s of n.parent.children) if (s !== n && s.renderable) { s.renderable = false; off.push(s); }
    n = n.parent;
  }
  if (!ui && fig._uiLayer && fig._uiLayer.renderable) { fig._uiLayer.renderable = false; off.push(fig._uiLayer); }
  window.__plateGapUndo = () => { for (const s of off) s.renderable = true; };
  return true;
}, ui);
const undo = (P) => P.page.evaluate(() => { if (window.__plateGapUndo) window.__plateGapUndo(); window.__plateGapUndo = null; });

/* the plate's top and the figure's foot, in CSS px of the page */
const plateTop = (P) => P.page.evaluate(() => {
  const fig = window.__btOwnPlateFig && window.__btOwnPlateFig();
  const pill = fig && fig._namePill;
  const c = document.querySelector('canvas').getBoundingClientRect();
  if (!pill || !pill.visible) return null;
  const b = pill.getBounds();
  const d = window.__btPlayerDrawn ? window.__btPlayerDrawn() : null;
  const S = window._gameState.current;
  const footY = d ? c.top + (d.footY - S.camera.y) * (S._worldScaleY || 1) : null;
  const bootY = S._bodyFootY != null ? c.top + (S._bodyFootY - S.camera.y) * (S._worldScaleY || 1) : null;
  return { top: c.top + b.y, bottom: c.top + b.y + b.height, left: c.left + b.x, width: b.width, footY, bootY, ws: S._worldScaleY || 1, pillY: pill.y,
    k: (S._worldScaleY || 1) * Math.abs(fig.scale.y) * Math.abs(fig._uiLayer ? fig._uiLayer.scale.y : 1), swing: !!S._swordSwinging, ride: !!S._ride };
});

/* the lowest non-background row in a box round the figure (the screen with
   everything but the bro not drawn is the clear colour; anything else is him) */
async function lowestBroPixel(P, box) {
  const img = await H.screenshotPixels(P, box);
  const { width, height, data } = img;
  const ch = data.length / (width * height);
  const bg = [data[0], data[1], data[2]];
  let low = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * ch;
      if (Math.abs(data[o] - bg[0]) + Math.abs(data[o + 1] - bg[1]) + Math.abs(data[o + 2] - bg[2]) > 24) { low = y; break; }
    }
  }
  return low < 0 ? null : box.y + (low + 1) / (width / box.width);   /* the row's bottom edge, CSS px */
}

async function measure(P, label, during) {
  const out = { label, samples: [] };
  for (let i = 0; i < 4; i++) {
    if (during) await during(i);
    const pt = await plateTop(P);
    if (!pt || pt.footY == null) { await P.page.waitForTimeout(250); continue; }
    const box = { x: Math.max(0, Math.round(pt.left + pt.width / 2 - 70)), y: Math.max(0, Math.round(pt.footY - 110)), width: 140, height: Math.round(Math.max(20, pt.top - (pt.footY - 110))) + 60 };   /* past the plate's top: the drawn feet reach below the figure's anchor */
    await isolate(P, false);
    await P.page.waitForTimeout(120);
    const low = await lowestBroPixel(P, box);
    const pt2 = await plateTop(P);
    await undo(P);
    if (low != null && pt2) out.samples.push({ low: +low.toFixed(1), top: +pt2.top.toFixed(1), gap: +(pt2.top - low).toFixed(1), foot: +pt2.footY.toFixed(1), boot: pt2.bootY == null ? null : +pt2.bootY.toFixed(1), pillY: pt2.pillY, ws: pt2.ws, k: +pt2.k.toFixed(4), lowUnits: +((low - pt2.footY) / pt2.k).toFixed(1), swing: pt2.swing, ride: pt2.ride });
    await P.page.waitForTimeout(150);
  }
  const pt = await plateTop(P);
  if (pt) await P.page.screenshot({ path: `${OUT}/plategap-${label}.png`, clip: { x: Math.max(0, Math.round(pt.left + pt.width / 2 - 80)), y: Math.max(0, Math.round(pt.footY - 120)), width: 160, height: 170 } }).catch(() => {});
  out.minGap = out.samples.length ? Math.min(...out.samples.map((s) => s.gap)) : null;
  console.log(label, JSON.stringify(out));
  return out;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const wsPort = await H.freePort(), webPort = await H.freePort();
  const worker = await H.startWorker(wsPort);
  const srv = await H.serveDist(webPort);
  const browser = await H.launch();
  const all = [];
  try {
    const P = await H.newPlayer(browser, { name: 'Gapper', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, dpr: 2, touch: true, lookDefault: true });
    await H.enterWorld(P);
    await P.page.waitForFunction(() => { const o = window.__btOwnPlate && window.__btOwnPlate(); return !!(o && o.pill && o.inLayer); }, null, { timeout: 20000 }).catch(() => {});
    await P.page.waitForTimeout(2500);
    await P.page.screenshot({ path: `${OUT}/plategap-screen.png` });
    for (const [k, f] of [['s', 'down'], ['w', 'up'], ['a', 'left'], ['d', 'right']]) {
      await H.nudge(P, k, 160);
      await P.page.waitForTimeout(700);
      all.push(await measure(P, `stand-${f}`));
    }
    for (const [k, f] of [['s', 'down'], ['w', 'up'], ['a', 'left'], ['d', 'right']]) {
      await P.page.keyboard.down(k);
      await P.page.waitForTimeout(300);
      all.push(await measure(P, `walk-${f}`));
      await P.page.keyboard.up(k);
      await P.page.waitForTimeout(300);
    }
    all.push(await measure(P, 'jump', async () => { await P.page.keyboard.press('Space'); await P.page.waitForTimeout(90 + (Math.random() * 120 | 0)); }));
    /* a swing: the auto attack on (mp-battlemem's way), sampled through it */
    await P.page.evaluate(() => { window._gameState.current.autoAttack = true; });
    all.push(await measure(P, 'swing', async () => { await P.page.waitForTimeout(60 + (Math.random() * 200 | 0)); }));
    await P.page.evaluate(() => { window._gameState.current.autoAttack = false; });
    await P.page.keyboard.press('z');
    await P.page.waitForTimeout(2500);
    const on = await P.page.evaluate(() => { const r = window.__btRideBtn && window.__btRideBtn(); return !!(r && r.on); });
    if (on) {
      all.push(await measure(P, 'board-stand'));
      await P.page.keyboard.down('a');
      await P.page.waitForTimeout(300);
      all.push(await measure(P, 'board-roll'));
      await P.page.keyboard.up('a');
    } else console.log('board: not on the board');
    writeFileSync(`${OUT}/plategap.json`, JSON.stringify(all, null, 1));
    console.log('MIN GAP', Math.min(...all.filter((a) => a.minGap != null).map((a) => a.minGap)));
  } finally {
    await browser.close().catch(() => {});
    try { srv.close(); } catch { /* best effort */ }
    await H.stopWorker(worker).catch(() => {});
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
