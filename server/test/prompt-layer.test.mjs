/* ═══ v2.3.7300: ONE LAYER FOR THE WORLD'S PROMPTS (card PRM PR 1; src/game/promptLayer.js; `?promptlayer=0` the old placing) ═══
 *
 * The menu review of 2026-12-15 (docs/design/ui-review-2026-12-15/), screens
 * 31, 149, 150, 151, 183, 188, 189: the farm's button in town lay on the
 * controller's weapon wells on every touch screen, crossed a computer's last
 * weapon cell by 13 x 28 px, and stayed up over a player's card, your Inspect
 * card and a trade request.  This suite imports only the layer (no worker
 * code: a fast-lane suite) and the guards' finder, and reads page files as
 * text (the big file by its system: filesOf.mjs).
 *
 * The controls' boxes below are the five devices of the review (390 x 844
 * upright, 844 x 390 sideways with the world 752 wide between the band's two
 * bars, an 820 x 1180 tablet, 1440 and 1366 px computers), the controller's
 * wells as game/padSkin.js padLayout gave them on 2026-12-16, rounded to a
 * tenth (a fixture: the live layout is the phone test's, mp-promptlayer).
 *
 *   1. THE BOXES: the controller's nine wells and both thumbs' lobes, the
 *      centre the middle weapon well; with no controller the pill, centred;
 *   2. THE PLACE, on each device, for Dig, "Need a shovel", Plant and Fill in
 *      in one row, and that row under the seed picker: inside the frame, on
 *      no box, never under the centre well's top + 6; the short Dig exactly
 *      6 px over the centre well and centred on it where the rail has room;
 *   3. THE REVIEW'S COLLISIONS GONE: the old place (24 px over the band,
 *      24 px right of the middle) meets a control on every device, at the
 *      review's sizes (Dig 73 x 38, the no-shovel line 157 x 38, Plant beside
 *      Fill in on a computer over the third cell); the layer's meets none;
 *   4. THE CEILING: a prompt never stands higher than half the column; held
 *      there it says it is not clear;
 *   5. THE HIDING: each of a window, a building, the pet house, a player's
 *      card (the band's inspect too), the Inspect card, a trade, a duel hides
 *      it; nothing open shows it; `?promptlayer=0` the old rule;
 *   6. THE MOMENT AFTER: back after a hide it takes no press for REARM_MS;
 *   7. THE WIRING (text): FarmBedPrompt asks the layer and measures nothing
 *      but its own ResizeObserver entry; BroTown hands it what is open;
 *      "Need a shovel" is the words.
 */
import { readFileSync } from 'node:fs';
import { findIn } from '../../tools/guards/lib/filesOf.mjs';
import { PROMPT, wellBox, controlBoxes, placePrompt, promptCeil, promptHidden, promptArmed } from '../../src/game/promptLayer.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* the controller on the review's three touch screens (padSkin.js padLayout, 2026-12-16) */
const W = (x, y, size) => ({ box: { x, y, size } });
const PADS = {
  upright: { vw: 390, vh: 844, pad: { shell: { w: 390, h: 119, cutL: 110.2, cutR: 178 }, wells: {
    stick: W(50, 51.3, 75.5), big: W(270.5, 41.1, 59.3), attack: W(342.9, 41.1, 59.3), mobility: W(268.8, 93.8, 44), mid: W(313.8, 93.8, 44),
    special: W(358.8, 93.8, 44), w1: W(122.9, 29.3, 44), w2: W(167.9, 29.3, 44), w3: W(212.9, 29.3, 44) } } },
  sideways: { vw: 752, vh: 390, pad: { shell: { w: 752, h: 131, cutL: 121.5, cutR: 196.3 }, wells: {
    stick: W(55.2, 56.6, 83.2), big: W(620.2, 45.3, 65.4), attack: W(700.1, 45.3, 65.4), mobility: W(618.3, 101.1, 44), mid: W(665.5, 101.1, 44),
    special: W(712.3, 101.1, 44), w1: W(298.9, 32.3, 44), w2: W(346.1, 32.3, 44), w3: W(391.1, 32.3, 44) } } },
  tablet: { vw: 820, vh: 1180, pad: { shell: { w: 820, h: 131, cutL: 121.5, cutR: 196.3 }, wells: {
    stick: W(55.2, 56.6, 83.2), big: W(688.2, 45.3, 65.4), attack: W(768.1, 45.3, 65.4), mobility: W(686.3, 101.1, 44), mid: W(733.5, 101.1, 44),
    special: W(780.3, 101.1, 44), w1: W(332.9, 32.3, 44), w2: W(380.1, 32.3, 44), w3: W(425.1, 32.3, 44) } } },
};
/* a computer: no controller, the pill of three 40 px cells centred 8 px over the band (ShieldButton.jsx weaponPillAnchor) */
const PILL = { w: 136, h: 48, left: null, bottomPx: 8 };
const DESKS = { desktop: { vw: 1440, vh: 900 }, laptop: { vw: 1366, vh: 768 } };
const SIZES = { dig: { w: 73, h: 38 }, shovel: { w: 125, h: 38 }, row: { w: 215, h: 38 }, rowSeeds: { w: 215, h: 84 } };

const meets = (a, b) => a.x < b.r && b.x < a.r && a.b < b.t && b.b < a.t;
const boxOf = (p, s) => ({ x: p.left, r: p.left + s.w, b: p.bottom, t: p.bottom + s.h });
const devices = () => [
  ...Object.entries(PADS).map(([nm, d]) => ({ nm, vw: d.vw, vh: d.vh, cb: controlBoxes(d.pad, null, d.vw) })),
  ...Object.entries(DESKS).map(([nm, d]) => ({ nm, vw: d.vw, vh: d.vh, cb: controlBoxes(null, PILL, d.vw) })),
];

/* 1 */
{
  const cb = controlBoxes(PADS.upright.pad, null, 390);
  check('1a nine wells and two lobes', cb.boxes.length === 11 && cb.boxes.some((b) => b.name === 'lobeL') && cb.boxes.some((b) => b.name === 'lobeR'), cb.boxes.map((b) => b.name));
  check('1b the centre is the middle weapon well', cb.center && cb.center.name === 'w2' && Math.abs((cb.center.x + cb.center.r) / 2 - 167.9) < 0.01 && Math.abs(cb.center.t - 51.3) < 0.01, cb.center);
  check('1c the lobes are the shell\'s ends, its height', cb.boxes.find((b) => b.name === 'lobeL').r === 110.2 && cb.boxes.find((b) => b.name === 'lobeR').x === 390 - 178 && cb.boxes.find((b) => b.name === 'lobeR').t === 119);
  const d = controlBoxes(null, PILL, 1440);
  check('1d no controller: the pill, centred', d.boxes.length === 1 && d.center.x === (1440 - 136) / 2 && d.center.t === 56, d.center);
  const n = controlBoxes(null, { w: 136, h: 48, left: 20, bottomPx: 8 }, 320);
  check('1e a pill with its own left (a narrow phone) stands there', n.center.x === 20 && n.center.r === 156);
  check('1f nothing on screen: no centre', controlBoxes(null, null, 390).center === null);
  check('1g a well with no box is none', wellBox('x', {}) === null);
}

/* 2 */
for (const dv of devices()) {
  for (const [k, s] of Object.entries(SIZES)) {
    const p = placePrompt({ frameW: dv.vw, ceil: promptCeil(dv.vh), center: dv.cb.center, boxes: dv.cb.boxes, size: s });
    const me = boxOf(p, s);
    const on = dv.cb.boxes.filter((b) => meets(me, b)).map((b) => b.name);
    check('2a ' + dv.nm + ' ' + k + ': on no control or lobe', p.clear && !on.length, { p, on });
    check('2b ' + dv.nm + ' ' + k + ': inside the frame', me.x >= PROMPT.EDGE - 0.5 && me.r <= dv.vw - PROMPT.EDGE + 0.5, me);
    check('2c ' + dv.nm + ' ' + k + ': over the centre well', p.bottom >= Math.round(dv.cb.center.t + PROMPT.GAP), { p, t: dv.cb.center.t });
    check('2d ' + dv.nm + ' ' + k + ': GAP of air to every box', !dv.cb.boxes.some((b) => meets({ x: me.x - PROMPT.GAP + 0.5, r: me.r + PROMPT.GAP - 0.5, b: me.b - PROMPT.GAP + 0.5, t: me.t + PROMPT.GAP - 0.5 }, b)), p);
  }
  /* Dig, the short one: 6 px over the centre well and centred on it, on every device */
  const p = placePrompt({ frameW: dv.vw, ceil: promptCeil(dv.vh), center: dv.cb.center, boxes: dv.cb.boxes, size: SIZES.dig });
  const cx = (dv.cb.center.x + dv.cb.center.r) / 2;
  check('2e ' + dv.nm + ' Dig: 6 px over the centre well, centred on it', p.bottom === Math.round(dv.cb.center.t + PROMPT.GAP) && Math.abs(p.left + SIZES.dig.w / 2 - cx) <= 1 && !p.rose.length, { p, cx });
}
/* wide screens hold the whole row on the rail: no rising (sideways, the tablet, computers) */
for (const dv of devices().filter((d) => d.nm !== 'upright')) {
  const p = placePrompt({ frameW: dv.vw, ceil: promptCeil(dv.vh), center: dv.cb.center, boxes: dv.cb.boxes, size: SIZES.row });
  check('2f ' + dv.nm + ': Plant and Fill in in one row just over the selector', p.bottom === Math.round(dv.cb.center.t + PROMPT.GAP) && !p.rose.length, p);
}
/* upright at 390 the rail between the lobes is ~102 px: a longer prompt rises over the whole controller, never onto a lobe */
{
  const dv = devices().find((d) => d.nm === 'upright');
  const p = placePrompt({ frameW: dv.vw, ceil: promptCeil(dv.vh), center: dv.cb.center, boxes: dv.cb.boxes, size: SIZES.shovel });
  check('2g upright: "Need a shovel" over the controller\'s shell (119) + 6', p.bottom === 125 && p.rose.indexOf('lobeL') >= 0 && p.clear, p);
}

/* 3: the review's measured collisions, the old place against the new */
const OLD = (vw, s) => ({ left: vw / 2 + 24 - s.w / 2, bottom: 24 });
for (const dv of devices()) {
  const s = dv.nm === 'desktop' || dv.nm === 'laptop' ? { w: 213, h: 38 } : { w: 157, h: 38 };   /* 151's row on a computer; 150's line on a touch screen */
  const o = boxOf(OLD(dv.vw, s), s);
  const hit = dv.cb.boxes.filter((b) => meets(o, b)).map((b) => b.name);
  check('3a ' + dv.nm + ': the old place met a control (the review)', hit.length > 0, { o, hit });
  const p = placePrompt({ frameW: dv.vw, ceil: promptCeil(dv.vh), center: dv.cb.center, boxes: dv.cb.boxes, size: s });
  check('3b ' + dv.nm + ': the layer\'s meets none', p.clear && !dv.cb.boxes.some((b) => meets(boxOf(p, s), b)), p);
}
{
  /* 151 on a computer: Plant (about 120) to the right of the middle crossed the third cell (#5) */
  const dv = devices().find((d) => d.nm === 'desktop');
  const plant = { w: 120, h: 38 };
  const o = { x: dv.vw / 2 + 24 - 213 / 2, r: dv.vw / 2 + 24 - 213 / 2 + plant.w, b: 24, t: 62 };
  const pill = dv.cb.center;
  const over = { w: Math.min(o.r, pill.r) - Math.max(o.x, pill.x), h: Math.min(o.t, pill.t) - Math.max(o.b, pill.b) };
  check('3c desktop 151: the old Plant crossed the pill', over.w > 0 && over.h >= 28, over);
}
{
  /* 31, 149: the old Dig upright lay on the third weapon well and Jump's */
  const dv = devices().find((d) => d.nm === 'upright');
  const o = boxOf(OLD(390, SIZES.dig), SIZES.dig);
  const hit = dv.cb.boxes.filter((b) => meets(o, b)).map((b) => b.name);
  check('3d upright 149: the old Dig on w3 and Jump (big)', hit.indexOf('w3') >= 0 && hit.indexOf('big') >= 0, hit);
}

/* 4 */
check('4a ceil: half the column', promptCeil(844) === 422 && promptCeil(0) === Infinity);
{
  const tall = { name: 't', x: 0, r: 390, b: 0, t: 400 };
  const p = placePrompt({ frameW: 390, ceil: 300, center: { name: 'c', x: 150, r: 190, b: 0, t: 40 }, boxes: [tall], size: { w: 80, h: 38 } });
  check('4b held under the ceiling, it says it is not clear', p.bottom === 262 && p.clear === false, p);
  const q = placePrompt({ frameW: 60, ceil: Infinity, center: null, boxes: [], size: { w: 80, h: 38 } });
  check('4c wider than the frame: centred over it; no centre: GAP over the band', q.left === -10 && q.bottom === PROMPT.GAP, q);
}

/* 5 */
check('5a nothing open: shown', promptHidden({}, true) === false && promptHidden(null, true) === false);
for (const k of ['window', 'building', 'petHouse', 'card', 'inspectCard', 'trade', 'duel']) {
  check('5b ' + k + ' hides it', promptHidden({ [k]: true }, true) === true);
}
check('5c ?promptlayer=0: a building or the pet house only', promptHidden({ building: true }, false) && promptHidden({ petHouse: true }, false)
  && !promptHidden({ card: true, trade: true, window: true, duel: true, inspectCard: true }, false));

/* 6 */
check('6a never hidden: armed', promptArmed(0, 5) === true);
check('6b just back: not armed', promptArmed(1000, 1000 + PROMPT.REARM_MS - 1) === false);
check('6c after the moment: armed', promptArmed(1000, 1000 + PROMPT.REARM_MS) === true);

/* 7 */
const fb = src('src/ui/mobile/FarmBedPrompt.jsx');
check('7a the prompt asks the layer', /placePrompt\(/.test(fb) && /promptHidden\(/.test(fb) && /promptArmed\(/.test(fb) && /controlBoxes\(/.test(fb));
check('7b it measures only its ResizeObserver entry', !/getBoundingClientRect|offsetWidth|clientWidth|innerWidth|getComputedStyle/.test(fb) && /new ResizeObserver/.test(fb) && /contentRect/.test(fb));
check('7c the switch, read as promptlayer', /sw\('promptlayer'\)/.test(fb));
/* found by system, never by the big file's path (tools/guards/lib/filesOf.mjs; tests-by-system) */
const mounts = findIn('ui', /createElement\(FarmBedPrompt, \{/);
const mount = mounts.length === 1 ? mounts[0].text : '';
check('7d BroTown hands it what is open (a window, a card, a trade, a duel)', /hide: \{/.test(mount) && /window: _anyPanelOpen/.test(mount) && /card: !!inspectPlayer/.test(mount) && /trade2/.test(mount) && /duel: !!duelRequest/.test(mount), mount);
const words = src('src/data/say/townPlot.js');
check('7e "Need a shovel", short', /'townPlot\.needsShovel': 'Need a shovel'/.test(words));

console.log(`prompt-layer: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
