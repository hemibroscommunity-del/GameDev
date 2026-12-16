/* v2.3.7320 (card HUDC PR 1): the corner HUD capped on a sideways phone and a
 * tablet (src/game/hudCap.js), run in node: the cap by device, the scale it
 * gives within the review's sizes (row 75: about 240 x 84 and 300 x 104), the
 * minimize button's finger-sized side, and the kept box the cards under the
 * frame read (told on a change only, a copy out, a bad listener never stops
 * the rest).  The drawn group is measured on a real page by mp-hudcap. */
import { readFileSync } from 'node:fs';
import { HUD_CAP, hudCapK, cappedK, hudToggleSide, hudFrameBoxSet, hudFrameBoxClear, hudFrameBox, onHudFrameBox } from '../../src/game/hudCap.js';

let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  if (ok) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail)); }
};

/* 1. the cap by device */
const side = hudCapK({ phone: true, short: true });
const tab = hudCapK({ phone: false, short: false });
const tabSide = hudCapK({ phone: false, short: true });
check('1a: a sideways phone is capped (\'side\')', side.kind === 'side' && side.k > 1 && side.k < 1.84, side);
check('1b: a tablet is capped, upright and sideways (\'tablet\')', tab.kind === 'tablet' && tabSide.kind === 'tablet' && tab.k === tabSide.k && tab.k > side.k && tab.k < 2, { tab, tabSide });
check('1c: an upright phone (the joined HUD) is left alone', hudCapK({ phone: true, short: false }).k === Infinity && hudCapK({ phone: true, short: false }).kind === '');
check('1d: a computer (a mouse) is left alone, whatever its window', [true, false].every((short) => [true, false].every((phone) => hudCapK({ fine: true, phone, short }).k === Infinity)));
check('1e: ?hudcap=0 (on false) leaves every device alone', [[true, true], [false, false], [false, true]].every(([phone, short]) => hudCapK({ on: false, phone, short }).k === Infinity));
check('1f: no argument is a sideways-less phone: nothing capped, no throw', hudCapK().k === Infinity);

/* 2. the group at the cap's scale is within the review's box, and near it (not a token shrink) */
const box = (k) => ({ w: HUD_CAP.RING.w * k, h: HUD_CAP.RING.h * k });
const bs = box(side.k), bt = box(tab.k);
check(`2a: sideways ${bs.w.toFixed(1)} x ${bs.h.toFixed(1)} within ${HUD_CAP.SIDE.w} x ${HUD_CAP.SIDE.h}, and at least 236 x 80`,
  bs.w <= HUD_CAP.SIDE.w && bs.h <= HUD_CAP.SIDE.h && bs.w >= 236 && bs.h >= 80, bs);
check(`2b: tablet ${bt.w.toFixed(1)} x ${bt.h.toFixed(1)} within ${HUD_CAP.TABLET.w} x ${HUD_CAP.TABLET.h}, and at least 296 x 100`,
  bt.w <= HUD_CAP.TABLET.w && bt.h <= HUD_CAP.TABLET.h && bt.w >= 296 && bt.h >= 100, bt);
check('2c: the review\'s sizes are the table\'s (240 x 84 and 300 x 104, a little slack on the width)',
  HUD_CAP.SIDE.h === 84 && HUD_CAP.TABLET.h === 104 && HUD_CAP.SIDE.w - 240 <= 4 && HUD_CAP.TABLET.w - 300 <= 4 && HUD_CAP.RING.h === 72);
check('2d: the scale rounds DOWN, never past the box', [side.k, tab.k].every((k) => Math.abs(k * 100 - Math.round(k * 100)) < 1e-9 && k * HUD_CAP.RING.h <= 104));

/* 3. the capped scale: never larger than today's, never below it when today's is smaller */
check('3a: today\'s 1.84 sideways becomes the cap', cappedK(1.84, side) === side.k);
check('3b: a scale already under the cap stays (a narrow phone\'s 1.0)', cappedK(1, side) === 1 && cappedK(0.92, tab) === 0.92);
check('3c: no cap (Infinity), a missing cap, today\'s', cappedK(1.84, { k: Infinity }) === 1.84 && cappedK(2, null) === 2 && cappedK(2, undefined) === 2);

/* 4. the minimize button (row 75: stays reachable) */
check('4a: under the cap a finger\'s 44, not half the 84 px group', hudToggleSide(83.52, true) === 44 && hudToggleSide(103.68, true) === 44);
check('4b: uncapped, today\'s rule (half the height, 44 at most)', hudToggleSide(132, false) === 44 && hudToggleSide(72, false) === 36 && hudToggleSide(0, false) === 36);

/* 5. the kept box and its listeners */
const got = [];
const stop = onHudFrameBox((b) => got.push(b));
let threw = 0;
const stopBad = onHudFrameBox(() => { threw++; throw new Error('a bad listener'); });
check('5a: told on a change', hudFrameBoxSet({ w: 242, h: 83.52, kind: 'side' }) === true && got.length === 1 && got[0].on && got[0].w === 242 && got[0].h === 83.52 && got[0].kind === 'side', got);
check('5b: the same box again tells nobody', hudFrameBoxSet({ w: 242, h: 83.52, kind: 'side' }) === false && got.length === 1);
check('5c: minimized is a change (the 44 px button), and a bad listener never stops the rest', hudFrameBoxSet({ w: 44, h: 44, minimized: true, kind: 'side' }) === true && got.length === 2 && got[1].minimized && threw === 2);
const copy = hudFrameBox(); copy.h = 999;
check('5d: hudFrameBox gives a copy (a reader cannot move the frame)', hudFrameBox().h === 44);
check('5e: cleared when the frame goes: on false, nothing to keep clear of', hudFrameBoxClear() === true && got.length === 3 && !got[2].on && got[2].h === 0 && hudFrameBoxClear() === false);
stop(); stopBad();
hudFrameBoxSet({ w: 300, h: 103.68, kind: 'tablet' });
check('5f: a listener that stopped hears nothing more', got.length === 3 && hudFrameBox().kind === 'tablet');
check('5g: a non-function listener is refused, its stop harmless', typeof onHudFrameBox(null) === 'function');

/* 6. the module has no imports (node and every suite can load it) */
const src = readFileSync(new URL('../../src/game/hudCap.js', import.meta.url), 'utf8');
check('6a: src/game/hudCap.js imports nothing', !/^\s*import\s/m.test(src) && !/\brequire\(/.test(src));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
