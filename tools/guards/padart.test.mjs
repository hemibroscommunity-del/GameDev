/* ═══ v2.3.6941: THE OWNER'S CONTROLLER ART OF 2026-12-02 (card OG part 21; `?padart=0` the steel) ═══
 *
 * The owner, about 02:20 UTC 2026-12-02: "Also replace the controller housing
 * and buttons with these."  tools/art/cut-padart.mjs cuts the plate and the
 * button sheet into the steel set's names and sizes (src/data/padArt2.js,
 * public/ui/padart/); the game swaps the set by one switch.  Held here:
 *   1  THE MAPPING: every piece the steel set draws has its row (MAP) and is
 *      cut, at the steel's own size, so nothing that lays the controller out
 *      moves; each control by what it IS (the table below, the census's);
 *   2  PRESSED: every face a thumb presses has its `-down` twin, the same size;
 *   3  THE ART LAW: each file a palette PNG (colour type 3, 256 colours at
 *      most), the owner's originals not shipped;
 *   4  THE WELLS: every well inside the new plate's measured inside, at every
 *      screen the steel's test plays (the plate's shape forced no move);
 *   5  ONE SET WARMED: padPictures names the set in use and never both;
 *   6  THE SWITCH: `?padart` in the switch table, needing `?padskin`;
 *   7  v2.3.6948, THE TRAY (card OG part 28; tools/art/padtray.mjs): the
 *      plate cut from the owner's tray of 2026-12-02 (its originals kept,
 *      never shipped), every painted well but the stick's lifted out (each
 *      clear of the rim), the tray's own `well` drawn under each rail and
 *      right-lobe button at `k` its face (its ring round the face inside
 *      the plate at every screen), and the old empty well never drawn with
 *      it (no well twice).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP, PRESSED } from '../art/cut-padart.mjs';
import { TRAY_DIR, TRAY_NORMAL, TRAY_TALL, TRAY_WELLS, TRAY_X, TRAY_Y_LEFT, WELL_K, WELL_RING } from '../art/padtray.mjs';
import { PIECES as STEEL } from '../art/cut-pad.mjs';
import { PAD_ART } from '../../src/data/padArt.js';
import { PAD_ART2, PAD_ART2_BYTES } from '../../src/data/padArt2.js';
import { WELLS, padLayout, insideShell, padPictures, padArtSet } from '../../src/game/padSkin.js';
import { SWITCHES } from './lib/switches.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600))); }
}

/* 1. the mapping, by what each control is (docs/plan/census/OG-padart.md) */
const WANT = {
  'socket': ['blank', true], 'stick-base': ['base', false], 'stick-thumb': ['knob', false],
  'slot': ['blank', false], 'slot-on': ['gold', false],
  'icon-sword': ['sword', 'glyph'], 'icon-bow': ['bow', 'glyph'], 'icon-staff': ['staff', 'glyph'],
  'skate': ['skate', false], 'charge': ['dash', false], 'special': ['star', false],
  'shield': ['shield', false], 'jump': ['green', false],
  'attack-sword': ['sword', false], 'attack-bow': ['bow', false], 'attack-staff': ['staff', false], 'attack-off': ['sword', 'dim'],
};
{
  const bad = [];
  for (const n of Object.keys(STEEL)) {
    if (n === 'housing') continue;   /* v2.3.6948: the tray (7) */
    const m = MAP[n], w = WANT[n];
    if (!m || !w || m[0] !== w[0] || m[1] !== w[1]) bad.push([n, m, w]);
  }
  check('1a. every steel piece has its row, mapped by what the control is', bad.length === 0, bad);
  const size = Object.keys(PAD_ART).filter((n) => !PAD_ART2[n] || PAD_ART2[n].w !== PAD_ART[n].w || PAD_ART2[n].h !== PAD_ART[n].h);
  check('1b. every steel piece cut at the steel\'s own size (the layout unmoved)', size.length === 0, size);
}

/* 2. pressed twins */
{
  const bad = PRESSED.filter((n) => !PAD_ART2[n + '-down'] || PAD_ART2[n + '-down'].w !== PAD_ART2[n].w);
  check('2a. every pressed face has its -down twin at its size', bad.length === 0, bad);
  const faces = ['stick-base', 'stick-thumb', 'slot', 'slot-on', 'skate', 'charge', 'special', 'shield', 'jump', 'attack-sword', 'attack-bow', 'attack-staff'];
  check('2b. the faces a thumb presses are the pressed list', faces.every((n) => PRESSED.includes(n)) && PRESSED.length === faces.length, PRESSED);
}

/* 3. the art law */
{
  const bad = [];
  let bytes = 0;
  for (const n of Object.keys(PAD_ART2)) {
    const f = path.join(REPO, 'public/ui/padart', n + '.png');
    if (!fs.existsSync(f)) { bad.push([n, 'missing']); continue; }
    const b = fs.readFileSync(f);
    bytes += b.length;
    if (b.readUInt32BE(16) !== PAD_ART2[n].w || b.readUInt32BE(20) !== PAD_ART2[n].h || b[25] !== 3) bad.push([n, 'not a palette PNG of its size']);
  }
  const extra = fs.readdirSync(path.join(REPO, 'public/ui/padart')).filter((f) => !PAD_ART2[f.replace(/\.png$/, '')]);
  check('3a. each piece a palette PNG of its measured size (256 colours at most), nothing else in the folder', bad.length === 0 && extra.length === 0, [bad, extra]);
  check('3b. the bytes the table says', bytes === PAD_ART2_BYTES, [bytes, PAD_ART2_BYTES]);
  check('3c. the owner\'s originals kept under docs/design, never shipped',
    fs.existsSync(path.join(REPO, 'docs/design/owner-2026-12-02-controller/housing.png')) && !fs.existsSync(path.join(REPO, 'public/ui/padart/buttons.png')));
}

/* 4. the wells inside the new plate */
{
  const SCREENS = [[false, 430], [false, 414], [false, 390], [false, 375], [false, 360], [false, 320], [true, 667], [true, 752], [true, 844]];
  const bad = [];
  for (const [land, vw] of SCREENS) {
    const L = padLayout(land, vw);
    for (const n of WELLS) {
      const w = L.wells[n];
      if (!insideShell(L, w.x, w.y, w.d / 2, 0, PAD_ART2)) bad.push([land, vw, n]);
    }
  }
  check('4a. every well inside the owner\'s plate, upright and sideways', bad.length === 0, bad);
}

/* 5. one set warmed */
{
  const a = padPictures(true), s = padPictures(false);
  check('5a. the new set warms its own pieces and their twins', a.length === Object.keys(PAD_ART2).length && a.includes('jump-down'));
  check('5b. the steel set unchanged under ?padart=0', s.length === Object.keys(PAD_ART).length && !s.includes('jump-down'));
  check('5c. the set in use is one table', padArtSet(true) === PAD_ART2 && padArtSet(false) === PAD_ART);
}

/* 6. the switch */
{
  const row = SWITCHES.find((r) => r.name === '?padart');
  check('6a. ?padart in the switch table, =0 the steel, needing ?padskin', !!row && row.thrown === '=0' && row.needs.includes('?padskin'), row);
}

/* 7. v2.3.6948: the tray */
{
  const orig = [TRAY_NORMAL, TRAY_TALL].map((f) => path.join(REPO, TRAY_DIR, f));
  check('7a. the owner\'s two trays kept under docs/design, never shipped',
    orig.every((f) => fs.existsSync(f)) && [TRAY_NORMAL, TRAY_TALL].every((f) => !fs.existsSync(path.join(REPO, 'public/ui/padart', f))));
  const W = PAD_ART2.well;
  check('7b. the tray\'s well cut (k a face, its ring round the face, under k)',
    !!W && W.k === WELL_K && W.ring === WELL_RING && W.ring > 1 && W.k >= W.ring, W);
  /* the stick's painted well, carried by the bend, lands on the stick (REF_SLOTS 118, 159): its centre's knots */
  const [sx, sy] = TRAY_WELLS[0];
  check('7c. the stick\'s painted well bent onto the stick\'s place',
    TRAY_X.some((k) => k[0] === 118 && k[1] === sx) && TRAY_Y_LEFT.some((k) => k[0] === 159 && k[1] === sy));
  const SCREENS = [[false, 430], [false, 414], [false, 390], [false, 375], [false, 360], [false, 320], [true, 667], [true, 752], [true, 844]];
  const bad = [];
  for (const [land, vw] of SCREENS) {
    const L = padLayout(land, vw);
    for (const n of WELLS) {
      if (n === 'stick') continue;
      const w = L.wells[n];
      if (!insideShell(L, w.x, w.y, w.d * W.ring / 2, 0, PAD_ART2)) bad.push([land, vw, n]);
    }
  }
  check('7d. every drawn well\'s ring inside the tray, upright and sideways', bad.length === 0, bad);
  const src = fs.readFileSync(path.join(REPO, 'src/ui/panels/PadHousings.jsx'), 'utf8');
  const body = src.slice(src.indexOf('function wells('));
  check('7e. with the tray the well is drawn under the rail and the right lobe, the old empty well only without it',
    /if \(!well\) return RIGHT_WELLS\.map\(function \(n\) \{ return pic\('socket'/.test(body) && /RAIL_WELLS\.concat\(RIGHT_WELLS\)/.test(body) && /pic\('well'/.test(body)
    && /wells\(pic, W, art2 \? WELL : null\)/.test(src) && !/pic\('socket', W\./.test(src));
}

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
