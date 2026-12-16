/* ═══ v2.3.7400: THE WORLD MAP'S PIN HEADER AND ITS ZOOM RAIL (card PIN; src/game/mapPinBar.js) ═══
 *
 * The 2026-12-15 menu review, screens 176 to 178: on a sideways phone the
 * map's "Remove red" sat on its "Zoom in" (31 x 43 px), and "Replace which
 * pin?" was a card over the map's controls.  Now every pin change is in the
 * map's header and zoom and ◎ have the right edge's rail to themselves.  On
 * a phone upright, the same phone turned sideways, and a computer (wide, a
 * mouse), with both pins up:
 *   1. the header holds "Remove blue" and "Remove red" (a dot and the word
 *      each, each its own spoken label), every one 44 px tall, above the map,
 *      and no pin chip is on the map;
 *   2. every pin action's box is clear of every zoom control's (the review's
 *      measure: the boxes' overlap), and the rail's three 46 px buttons stand
 *      whole inside the map at its right edge;
 *   3. a tap on open ground turns the header into Blue, Red and Cancel ("Replace
 *      which pin?" its second line; no removal left, no card on the map), each
 *      clear of the rail; the rail still zooms while it asks;
 *   4. Cancel (Esc on the computer: the choice had the keyboard's focus, and
 *      gives it back to the map) changes nothing; asked again, Red moves the red
 *      pin there (Enter on the computer presses Blue).
 * Sideways the frame is widened (WIDE_MIN) so the header is one row.
 * Pictures: tools/qa/mp/out/mappinbar-{upright,sideways,desk}-{pins,replace}.png.
 */
import * as H from './harness.mjs';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { overlap, PIN_BAR } from '../../../src/game/mapPinBar.js';
export const lane = 'full';

const OUT = join(H.REPO, 'tools/qa/mp/out');
const look = (P) => P.page.evaluate(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  const q = (s) => document.querySelector(s);
  const bar = q('[data-world-map-pinbar]');
  const wm = window.__btWorldMap || {};
  return {
    open: !!wm.open, zoom: wm.zoom, drawn: (wm.more && wm.more.mapPins) || [],
    pins: window.__btMapPin ? window.__btMapPin.slots() : null,
    frame: box(q('[data-world-map]')), head: box(q('[data-world-map-head]')), cv: box(q('[data-world-map-canvas]')),
    bar: bar ? { kind: bar.getAttribute('data-world-map-pinbar'), at: bar.getAttribute('data-world-map-pinbar-at') } : null,
    acts: bar ? Array.from(bar.querySelectorAll('button')).map((b) => ({ text: (b.textContent || '').trim(), aria: b.getAttribute('aria-label'), box: box(b) })) : [],
    onMap: Array.from(document.querySelectorAll('[data-world-map-unpin]')).filter((b) => !b.closest('[data-world-map-head]')).length,
    card: !!q('[data-pin-replace-x]'),
    ask: (q('[data-world-map-ask]') || {}).textContent || null,
    zoomBtns: ['[data-world-map-zoom-in]', '[data-world-map-zoom-out]', '[data-world-map-me]'].map((s) => box(q(s))),
    focus: document.activeElement ? (document.activeElement.getAttribute('data-pin-replace-pick') ? 'pick:' + document.activeElement.getAttribute('data-pin-replace-pick')
      : document.activeElement.hasAttribute('data-world-map-canvas') ? 'map' : document.activeElement.tagName) : null,
  };
});
const tapAt = async (P, touch, x, y) => { if (touch) await P.page.touchscreen.tap(x, y); else await P.page.mouse.click(x, y); await P.page.waitForTimeout(600); };
const tapSel = async (P, touch, sel) => {
  const b = await P.page.$(sel); const bb = b && await b.boundingBox();
  if (!bb) return false;
  await tapAt(P, touch, bb.x + bb.width / 2, bb.y + bb.height / 2);
  return true;
};
/* opened, then waited for the map's own probe (its first frame publishes it: on this box the first opening
   after the world came up took longer than a fixed 1.8 s) and its header's buttons */
const openMap = async (P) => {
  await P.page.evaluate(() => window.__btWorldMapOpen(true));
  await P.page.waitForFunction(() => !!(window.__btWorldMap && window.__btWorldMap.open) && !!document.querySelector('[data-world-map-pinbar] button'), null, { timeout: 15000 }).catch(() => {});
  await P.page.waitForTimeout(800);
  return look(P);
};
const closeMap = async (P) => { await P.page.evaluate(() => window.__btWorldMapOpen(false)); await P.page.waitForTimeout(1000); };
const twoPins = (P) => P.page.evaluate(() => {
  const S = window._gameState.current;
  window.__btMapPin.clear();
  window.__btMapPin.set(S.player.x - 260, S.player.y - 180, 'blue');
  window.__btMapPin.set(S.player.x + 300, S.player.y + 120, 'red');
});
/* a spot of open ground on the map: left of the rail, clear of both pins' heads and the compass */
const openSpot = (s, k = 0) => {
  const c = s.cv, tries = [[0.36, 0.58], [0.3, 0.7], [0.45, 0.35], [0.25, 0.45], [0.5, 0.75]];
  for (let i = k; i < tries.length + k; i++) {
    const [fx, fy] = tries[i % tries.length];
    const x = c.x + c.w * fx, y = c.y + c.h * fy;
    if (s.drawn.every((d) => Math.hypot(c.x + d.x - x, c.y + d.y - 22 - y) > 46)) return { x: Math.round(x), y: Math.round(y) };
  }
  return { x: Math.round(c.x + c.w * 0.36), y: Math.round(c.y + c.h * 0.58) };
};
const clearOfRail = (s) => {
  const hits = [];
  for (const a of s.acts) for (const z of s.zoomBtns) { const o = overlap(a.box, z); if (o.w > 0) hits.push({ act: a.text, z, o }); }
  return hits;
};
const railOk = (s) => s.zoomBtns.every((z) => z && z.w === PIN_BAR.RAIL_BTN && z.h === PIN_BAR.RAIL_BTN && z.y >= s.cv.y && z.y + z.h <= s.cv.y + s.cv.h && z.x >= s.cv.x && (s.cv.x + s.cv.w) - (z.x + z.w) <= 14);
const inHead = (s) => s.acts.every((a) => a.box.h >= 44 && a.box.y >= s.head.y && a.box.y + a.box.h <= s.cv.y + 1);

async function round(P, label, touch, rec, { wide = false } = {}) {
  await twoPins(P);
  let s = await openMap(P);
  await P.page.screenshot({ path: join(OUT, `mappinbar-${label}-pins.png`) }).catch(() => {});
  const texts = s.acts.map((a) => a.text);
  rec.ok(`${label} 1. the header holds "${texts.join('" and "')}" (${s.bar && s.bar.at}), 44 px each, above the map, none on the map; spoken "${s.acts.map((a) => a.aria).join('" / "')}"`,
    s.open && !!s.bar && s.bar.kind === 'remove' && texts.join('|') === 'Remove blue|Remove red' && inHead(s) && s.onMap === 0
      && s.acts[0].aria !== s.acts[1].aria && /blue/.test(s.acts[0].aria) && /red/.test(s.acts[1].aria), s);
  const hits1 = clearOfRail(s);
  rec.ok(`${label} 2. every pin action clear of every zoom control (${hits1.length} overlaps); the rail's three 46 px buttons whole in the map at its right edge (map ${s.cv.w} x ${s.cv.h}, frame ${s.frame.w} x ${s.frame.h})`,
    hits1.length === 0 && railOk(s) && (!wide || (s.frame.w >= PIN_BAR.WIDE_MIN - 1 && s.bar.at === 'inline')), { hits1, zoom: s.zoomBtns, cv: s.cv, frame: s.frame, bar: s.bar });
  /* 3 */
  const blueAt = s.pins.blue.at, redAt = s.pins.red.at;
  const spot = openSpot(s);
  await tapAt(P, touch, spot.x, spot.y);
  s = await look(P);
  await P.page.screenshot({ path: join(OUT, `mappinbar-${label}-replace.png`) }).catch(() => {});
  const hits3 = clearOfRail(s);
  rec.ok(`${label} 3a. a ${touch ? 'tap' : 'click'} on open ground: the header asks "${s.ask}" with "${s.acts.map((a) => a.text).join('", "')}" (no removal, no card on the map), clear of the rail (${hits3.length} overlaps)`,
    !!s.bar && s.bar.kind === 'replace' && s.acts.map((a) => a.text).join('|') === 'Blue|Red|Cancel' && s.ask === 'Replace which pin?' && s.onMap === 0 && !s.card && inHead(s) && hits3.length === 0 && railOk(s), s);
  if (!touch) rec.ok(`${label} 3b. the choice has the keyboard's focus (${s.focus})`, s.focus === 'pick:blue', { focus: s.focus });
  const z0 = s.zoom;
  await tapSel(P, touch, '[data-world-map-zoom-in]');
  const zs = await look(P);
  rec.ok(`${label} 3c. the rail still zooms while it asks (${z0 && z0.toFixed(2)} -> ${zs.zoom && zs.zoom.toFixed(2)}), the choice still up`, zs.zoom > z0 && zs.bar && zs.bar.kind === 'replace', { z0, z1: zs.zoom, bar: zs.bar });
  /* 4 */
  if (touch) await tapSel(P, touch, '[data-pin-replace-cancel]');
  else { await P.page.keyboard.press('Escape'); await P.page.waitForTimeout(600); }
  const c4 = await look(P);
  rec.ok(`${label} 4a. ${touch ? 'Cancel' : 'Esc'} changes nothing: the map open, the removals back, both pins where they were${touch ? '' : `, the focus back on the map (${c4.focus})`}`,
    c4.open && c4.bar && c4.bar.kind === 'remove' && c4.pins.blue.at.x === blueAt.x && c4.pins.red.at.x === redAt.x && (touch || c4.focus === 'map'), { bar: c4.bar, pins: c4.pins, focus: c4.focus });
  const spot2 = openSpot(c4, 1);
  await tapAt(P, touch, spot2.x, spot2.y);
  const which = touch ? 'red' : 'blue';
  if (touch) await tapSel(P, touch, '[data-pin-replace-pick="red"]');
  else { await P.page.keyboard.press('Enter'); await P.page.waitForTimeout(600); }
  const r4 = await look(P);
  const moved = r4.pins[which] && r4.pins[which].at, kept = r4.pins[which === 'red' ? 'blue' : 'red'];
  rec.ok(`${label} 4b. asked again, ${touch ? 'Red' : 'Enter (Blue)'} moves the ${which} pin there; the other stays; the header back to its removals`,
    r4.bar && r4.bar.kind === 'remove' && !!moved && moved.x !== (which === 'red' ? redAt : blueAt).x && !!kept && kept.at.x === (which === 'red' ? blueAt : redAt).x, { bar: r4.bar, pins: r4.pins });
  await closeMap(P);
}

export async function run({ browser, wsPort, webPort, rec }) {
  mkdirSync(OUT, { recursive: true });
  const A = await H.newPlayer(browser, { name: 'PinBar', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, dpr: 2 });
  try {
    await H.enterWorld(A);
    const inW = await H.waitFor(A, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('phone: in the world (guard)', !!inW, inW);
    if (inW) {
      const stop = H.keepAlive(A);
      try {
        await round(A, 'upright', true, rec);
        await A.page.setViewportSize({ width: 844, height: 390 });
        await A.page.waitForTimeout(2500);
        await round(A, 'sideways', true, rec, { wide: true });
      } finally { stop(); }
    }
  } finally { await A.ctx.close().catch(() => {}); }
  const B = await H.newPlayer(browser, { name: 'DeskPinBar', wsPort, webPort, world: 'wheel', viewport: { width: 1440, height: 900 }, wide: true });
  try {
    await H.enterWorld(B);
    const inW = await H.waitFor(B, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('computer: in the world (guard)', !!inW, inW);
    if (inW) {
      const stop = H.keepAlive(B);
      try { await round(B, 'desk', false, rec); } finally { stop(); }
    }
  } finally { await B.ctx.close().catch(() => {}); }
}
