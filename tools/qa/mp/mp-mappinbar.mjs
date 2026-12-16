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
 *   0. (the audit) with no pin up a tap drops one where the finger is, the
 *      map's size unchanged (upright the header keeps its row, the hint in
 *      it: the first drop shrank the map 310 x 251 -> 310 x 201 and the pin
 *      landed 30-35 px off);
 *   5. (the audit) a real double tap on Red, then on Cancel: the second tap
 *      lands on what became "Remove ..." and removes nothing (SETTLE_MS);
 *   6. (the audit) on a computer the ✕'s "Esc" cap has its room: >= 30 px
 *      between the last chip and the ✕ (it covered "Remove re[Esc]").
 * Sideways (844 x 390 and 667 x 375) the frame keeps its old width (the
 * owner's smaller map, v2.3.7101): the buttons take the title's place, short
 * (the colour's word, "Remove" the row's label where it fits), nothing cut.
 * Pictures: tools/qa/mp/out/mappinbar-{upright,sideways,side667,desk}-{pins,replace}.png.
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
    acts: bar ? Array.from(bar.querySelectorAll('button')).map((b) => ({ text: (b.textContent || '').trim(), aria: b.getAttribute('aria-label'), box: box(b), cut: b.scrollWidth > b.clientWidth + 1 })) : [],
    close: box(q('[data-world-map-close]')),
    /* the ✕'s "Esc" cap (game.css: its ::after, to its left, on a mouse): its width, or 0 where it wears none */
    cap: (() => { const c = q('[data-world-map-close]'); if (!c || !c.getAttribute('data-key')) return 0; const st = getComputedStyle(c, '::after'); if (!st.content || st.content === 'none' || st.display === 'none') return 0; const w = parseFloat(st.width); return Number.isFinite(w) && w > 0 ? Math.round(w) : -1; })(),
    /* the row's label in the title's place (sideways): shown whole on its first line, or wrapped out of sight */
    label: (() => { const l = q('[data-world-map-pinlabel]'); if (!l) return null; const sp = l.querySelectorAll('span')[1]; if (!sp) return null; const a = sp.getBoundingClientRect(), b = sp.parentElement.getBoundingClientRect();
      return { text: sp.textContent, shown: a.top - b.top < 1 && a.right <= b.right + 1, w: Math.round(a.width) }; })(),
    title: !!q('[data-world-map-where]'),
    hint: (() => { const h = q('[data-world-map-pinhint]'); return h ? { text: h.textContent, inHead: !!h.closest('[data-world-map-head]'), box: box(h) } : null; })(),
    vp: { w: innerWidth, h: innerHeight },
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
/* nothing cut, nothing over the ✕: every button's words whole, each clear of the ✕ and inside the frame */
const clean = (s) => s.acts.every((a) => !a.cut && overlap(a.box, s.close).w === 0 && a.box.x >= s.frame.x && a.box.x + a.box.w <= s.frame.x + s.frame.w);
const lastRight = (s) => Math.max(...s.acts.map((a) => a.box.x + a.box.w));

/* a double press as a finger makes it: each press 80 ms down, the second 150 ms after the first's lift, those times
   GIVEN to the presses (Chrome's input protocol), so what this slow box makes of the handling in between (a few
   frames a second: the second press handled half a second late) cannot turn it into two deliberate presses; the
   page notes each click's own time (its timeStamp) for the report */
const doublePress = async (P, touch, x, y) => {
  await P.page.evaluate(() => { window.__pinbarClicks = []; if (!window.__pinbarClickEar) { window.__pinbarClickEar = true; document.addEventListener('click', (ev) => { window.__pinbarClicks.push(ev.timeStamp); }, true); } });
  const cdp = await P.page.context().newCDPSession(P.page);
  try {
    const t0 = Date.now() / 1000, at = [0, 0.08, 0.23, 0.31];
    if (touch) {
      for (let i = 0; i < 4; i++) await cdp.send('Input.dispatchTouchEvent', { type: i % 2 ? 'touchEnd' : 'touchStart', touchPoints: i % 2 ? [] : [{ x, y }], timestamp: t0 + at[i] });
    } else {
      for (let i = 0; i < 4; i++) await cdp.send('Input.dispatchMouseEvent', { type: i % 2 ? 'mouseReleased' : 'mousePressed', x, y, button: 'left', buttons: i % 2 ? 0 : 1, clickCount: i < 2 ? 1 : 2, timestamp: t0 + at[i] });
    }
  } finally { await cdp.detach().catch(() => {}); }
  await P.page.waitForTimeout(900);
  const ts = await P.page.evaluate(() => window.__pinbarClicks.slice());
  return ts.length >= 2 ? Math.round(ts[ts.length - 1] - ts[0]) : null;
};

/* 0: the first drop, the map's size before and after (the audit's MUST-FIX on 390 x 844) */
async function firstDrop(P, label, touch, rec) {
  await P.page.evaluate(() => window.__btMapPin.clear());
  await P.page.evaluate(() => window.__btWorldMapOpen(true));
  await P.page.waitForFunction(() => !!(window.__btWorldMap && window.__btWorldMap.open), null, { timeout: 15000 }).catch(() => {});
  await P.page.waitForTimeout(1200);
  const s0 = await look(P);
  const spot = openSpot(s0);
  await tapAt(P, touch, spot.x, spot.y);
  const s1 = await look(P);
  const d = s1.drawn.find((x) => x.color === 'blue');
  const off = d ? Math.round(Math.hypot(s1.cv.x + d.x - spot.x, s1.cv.y + d.y - spot.y)) : null;
  rec.ok(`${label} 0. no pin up (hint "${s0.hint && s0.hint.text}"${s0.hint && s0.hint.inHead ? ' in the header' : ''}), a ${touch ? 'tap' : 'click'} drops blue ${off} px from the finger; the map ${s0.cv.w} x ${s0.cv.h} before, ${s1.cv.w} x ${s1.cv.h} after, zoom ${s0.zoom && s0.zoom.toFixed(2)} -> ${s1.zoom && s1.zoom.toFixed(2)}`,
    !!s1.pins.blue && off != null && off <= 12 && s0.cv.w === s1.cv.w && s0.cv.h === s1.cv.h && s0.head.h === s1.head.h && s0.zoom === s1.zoom, { s0: { cv: s0.cv, head: s0.head, hint: s0.hint }, s1: { cv: s1.cv, head: s1.head, bar: s1.bar }, spot, d });
  await closeMap(P);
  return { before: s0.cv, after: s1.cv, off };
}

async function round(P, label, touch, rec, { wide = false } = {}) {
  const fd = await firstDrop(P, label, touch, rec);
  await twoPins(P);
  let s = await openMap(P);
  await P.page.screenshot({ path: join(OUT, `mappinbar-${label}-pins.png`) }).catch(() => {});
  const texts = s.acts.map((a) => a.text);
  /* sideways the buttons take the title's place, short: the colour's word, "Remove" the row's label */
  const want = wide ? 'Blue|Red' : 'Remove blue|Remove red';
  rec.ok(`${label} 1. the header holds "${texts.join('" and "')}" (${s.bar && s.bar.at}${wide ? `, label "${s.label && s.label.text}" ${s.label && s.label.shown ? 'shown' : 'hidden'}, the title stepped aside` : ''}), 44 px each, above the map, none on the map, none cut; spoken "${s.acts.map((a) => a.aria).join('" / "')}"`,
    s.open && !!s.bar && s.bar.kind === 'remove' && texts.join('|') === want && inHead(s) && s.onMap === 0 && clean(s)
      && s.acts[0].aria !== s.acts[1].aria && /blue/.test(s.acts[0].aria) && /red/.test(s.acts[1].aria)
      && (!wide || (s.bar.at === 'title' && !s.title && !!s.label && s.label.shown && s.label.text === 'Remove')), s);
  const hits1 = clearOfRail(s);
  const share = Math.round(100 * s.frame.w / s.vp.w), area = Math.round(100 * s.frame.w * s.frame.h / (s.vp.w * s.vp.h));
  rec.ok(`${label} 2. every pin action clear of every zoom control (${hits1.length} overlaps) and of the ✕ (${s.bar && s.bar.at === 'row' ? 'a row under it' : `gap ${Math.round(s.close.x - lastRight(s))} px`}); the rail's three 46 px buttons whole in the map at its right edge (map ${s.cv.w} x ${s.cv.h}, frame ${s.frame.w} x ${s.frame.h}: ${share}% of the screen's width, ${area}% of its area)`,
    hits1.length === 0 && railOk(s) && (s.bar.at === 'row' || s.close.x - lastRight(s) >= PIN_BAR.HEAD_GAP - 1)
      && (!wide || s.frame.w <= Math.round(1.35 * s.frame.h) + 2), { hits1, zoom: s.zoomBtns, cv: s.cv, frame: s.frame, bar: s.bar, close: s.close });
  /* 6: the ✕'s Esc cap's room on a computer */
  if (!touch) {
    const gap = Math.round(s.close.x - lastRight(s));
    /* the cap's width where the page resolves it (-1: worn, its width not given back; then CAP_ROOM's ~26 px + 2 stands) */
    rec.ok(`${label} 6. the ✕'s "Esc" cap (${s.cap > 0 ? s.cap + ' px wide' : 'worn'}) has its room: ${gap} px between "${texts[texts.length - 1]}" and the ✕ (>= ${PIN_BAR.CAP_ROOM})`,
      s.cap !== 0 && gap >= PIN_BAR.CAP_ROOM && (s.cap < 0 || gap >= s.cap + 2), { gap, cap: s.cap, close: s.close, acts: s.acts });
  }
  /* 3 */
  const blueAt = s.pins.blue.at, redAt = s.pins.red.at;
  const spot = openSpot(s);
  await tapAt(P, touch, spot.x, spot.y);
  s = await look(P);
  await P.page.screenshot({ path: join(OUT, `mappinbar-${label}-replace.png`) }).catch(() => {});
  const hits3 = clearOfRail(s);
  /* sideways "Replace which pin?" is the row's label where it fits, else not shown at all (never cut) */
  const askOk = wide ? (!!s.label && s.label.text === 'Replace which pin?') : s.ask === 'Replace which pin?';
  rec.ok(`${label} 3a. a ${touch ? 'tap' : 'click'} on open ground: the header asks "${wide ? (s.label && s.label.shown ? s.label.text : '(label hidden: no room)') : s.ask}" with "${s.acts.map((a) => a.text).join('", "')}" (no removal, no card on the map, none cut), clear of the rail (${hits3.length} overlaps)`,
    !!s.bar && s.bar.kind === 'replace' && s.acts.map((a) => a.text).join('|') === 'Blue|Red|Cancel' && askOk && s.onMap === 0 && !s.card && inHead(s) && clean(s) && hits3.length === 0 && railOk(s), s);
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
  /* 5: a real double tap (doublePress: the presses 230 ms apart at one spot) on Red, then on Cancel: the second
     lands on what became "Remove ..." and removes nothing (the audit: upright Red removed the BLUE pin; Cancel red) */
  const dbl = {};
  for (const sel of ['[data-pin-replace-pick="red"]', '[data-pin-replace-cancel]']) {
    const sp = openSpot(await look(P), sel.includes('cancel') ? 3 : 2);
    await tapAt(P, touch, sp.x, sp.y);
    const b = await P.page.$(sel); const bb = b && await b.boundingBox();
    if (!bb) { dbl[sel] = { asked: false }; continue; }
    const apart = await doublePress(P, touch, Math.round(bb.x + bb.width / 2), Math.round(bb.y + bb.height / 2));
    const d5 = await look(P);
    dbl[sel] = { asked: true, apart, blue: !!d5.pins.blue, red: !!d5.pins.red, bar: d5.bar && d5.bar.kind };
    await P.page.screenshot({ path: join(OUT, `mappinbar-${label}-double-${sel.includes('cancel') ? 'cancel' : 'red'}.png`) }).catch(() => {});
  }
  const dr = dbl['[data-pin-replace-pick="red"]'], dc = dbl['[data-pin-replace-cancel]'];
  rec.ok(`${label} 5. a double ${touch ? 'tap' : 'click'} on Red (its clicks ${dr.apart} ms apart), then on Cancel (${dc.apart} ms), removes no pin (after Red: blue ${dr.blue ? 'up' : 'GONE'}, red ${dr.red ? 'up' : 'GONE'}; after Cancel: blue ${dc.blue ? 'up' : 'GONE'}, red ${dc.red ? 'up' : 'GONE'})`,
    dr.asked && dc.asked && dr.blue && dr.red && dc.blue && dc.red && dr.bar === 'remove' && dc.bar === 'remove'
      /* ...and it WAS a double press: both clicks seen, closer than SETTLE_MS (else the step proves nothing) */
      && dr.apart != null && dr.apart < PIN_BAR.SETTLE_MS && dc.apart != null && dc.apart < PIN_BAR.SETTLE_MS, dbl);
  /* ...and a deliberate removal still works once it settled */
  await P.page.waitForTimeout(600);
  await tapSel(P, touch, '[data-world-map-unpin="red"]');
  const g5 = await look(P);
  rec.ok(`${label} 5b. a removal after it settled still removes (red ${g5.pins.red ? 'still up' : 'gone'}, blue ${g5.pins.blue ? 'up' : 'gone'})`, !g5.pins.red && !!g5.pins.blue, { pins: g5.pins });
  await closeMap(P);
  return fd;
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
        await A.page.setViewportSize({ width: 667, height: 375 });
        await A.page.waitForTimeout(2500);
        await round(A, 'side667', true, rec, { wide: true });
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
