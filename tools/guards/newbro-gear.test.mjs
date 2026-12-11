/* ═══ v2.3.7165: THE NEW BRO'S ARMOUR AND TEE (?newbro=1, card ART) ═══
 * tools/art/figure-render/newbro-gear.py cuts the owner's three Gemini edits
 * of his standing (the mannequin page's step 10: leg armour, a plate over it,
 * a plain tee) into pieces laid in his standing's own cells:
 * public/sprites/newbro/gear/<layer>/<dir>.png (the world's 128 frame) and
 * <layer>/hi/<dir>.png (the menus' 256 copy), the facings found in
 * src/rendering/newBroGear.js.  src/rendering/newBroGearSheets.js draws them.
 * This fails:
 *
 *   1. newBroGear.js's layers not the three (shirt, legs, chest), or a facing
 *      not one of his five drawn ones (the others are their mirrors);
 *   2. a piece the table names whose picture is gone, in the world's size or
 *      the menus';
 *   3. a piece not a palette picture of 256 colours at most (the memory law)
 *      or not his standing's own size (it would not sit on him texel for
 *      texel: his standing's sheet, public/sprites/newbro/stand-<dir>.png, and
 *      the menus' copy, portrait/stand-<dir>.png);
 *   4. the tee not a tint base: a light colour in its palette not a grey, or
 *      its lightest grey not near white (the game multiplies the shirt's
 *      colour over it, as today's tee: a tinted or dull base would draw every
 *      colour wrong);
 *   5. his pieces asked for anywhere but where they are drawn: the gear
 *      module's gearPieceFrame (gearWalkFrame.js), whose one caller is the
 *      draw site (entityRenderer.js _placeGear), and the menus
 *      (characterPortrait.js); never inside gearDrawFrame, which the masked
 *      bakes read (they cut the body under a worn piece: his is drawn whole)
 *      (the renderer read by its system, tools/guards/lib/filesOf.mjs);
 *   6. his pieces not loaded behind the loading screen (preloadAnimations.js
 *      names loadNewBroGear: the preload law);
 *   7. `?tryon=<metal>` not honoured first in syncArmorLayers, the drawn
 *      layers' one writer (gearCatalog.js TRYON: the owner's way to see a
 *      set with no Test panel key; a phone run of 2026-12-11 saw him drawn in
 *      copper with nothing owned).
 * Break: newBroGear.js FACINGS.chest + 'west' -> FAIL 1 and 2; gearDrawFrame's
 * `if (newBroPose(pose)) return null;` made `return newBroGearFrame(slot, item,
 * pose, dir);` -> FAIL 5; gearCatalog.js's swValue('tryon') made 'tryonx' -> FAIL 7
 * (all tried 2026-12-11).
 */
import { readFileSync, existsSync } from 'node:fs';
import { LAYERS, FACINGS } from '../../src/rendering/newBroGear.js';
import { readSystem } from './lib/filesOf.mjs';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};
const root = (p) => new URL(`../../${p}`, import.meta.url);
const u32 = (b, p) => ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
/* a PNG's header and palette, read off its chunks (no decoding) */
function png(path) {
  const b = readFileSync(root(path));
  const out = { w: u32(b, 16), h: u32(b, 20), type: b[25], plte: null };
  for (let p = 8; p + 12 <= b.length;) {
    const len = u32(b, p), t = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (t === 'PLTE') { out.plte = []; for (let i = 0; i < len; i += 3) out.plte.push([b[p + 8 + i], b[p + 9 + i], b[p + 10 + i]]); }
    p += 12 + len;
  }
  return out;
}

const FIVE = ['south', 'southwest', 'east', 'northeast', 'north'];
const odd = Object.entries(FACINGS).flatMap(([l, ds]) => (LAYERS.includes(l) ? ds.filter((d) => !FIVE.includes(d)).map((d) => l + '/' + d) : ['layer ' + l]));
check(`1: the layers are the three, each facing one of his five (${LAYERS.join(', ')})`, LAYERS.join() === 'shirt,legs,chest' && !odd.length, { LAYERS, odd });

const files = LAYERS.flatMap((l) => (FACINGS[l] || []).flatMap((d) => [
  { l, d, path: `public/sprites/newbro/gear/${l}/${d}.png`, his: `public/sprites/newbro/stand-${d}.png` },
  { l, d, path: `public/sprites/newbro/gear/${l}/hi/${d}.png`, his: `public/sprites/newbro/portrait/stand-${d}.png` },
]));
const gone = files.filter((f) => !existsSync(root(f.path))).map((f) => f.path);
check(`2: every piece the table names is there, the world's and the menus' (${files.length} pictures)`, files.length >= 2 && !gone.length, gone);

const badForm = [];
for (const f of files) {
  if (!existsSync(root(f.path)) || !existsSync(root(f.his))) continue;
  const a = png(f.path), h = png(f.his);
  if (a.type !== 3 || !a.plte || a.plte.length > 256 || a.w !== h.w || a.h !== h.h) badForm.push({ path: f.path, type: a.type, colours: a.plte && a.plte.length, size: [a.w, a.h], his: [h.w, h.h] });
}
check('3: each a palette picture of 256 colours at most, his standing\'s own size', !badForm.length, badForm);

const tee = [];
for (const f of files.filter((x) => x.l === 'shirt' && existsSync(root(x.path)))) {
  const { plte } = png(f.path);
  const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const tinted = (plte || []).filter((c) => lum(c) > 100 && Math.max(...c) - Math.min(...c) > 2);
  const top = Math.max(...(plte || [[0, 0, 0]]).map(lum));
  if (tinted.length || top < 230) tee.push({ path: f.path, tinted: tinted.slice(0, 4), lightest: Math.round(top) });
}
check('4: the tee a tint base: its light colours grey, its lightest near white', !tee.length, tee);

const src = (p) => readFileSync(root(p), 'utf8');
const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
/* the client's code, every system's, comments out: who asks for his pieces */
const client = new Map();
for (const sys of ['look', 'render']) for (const [f, t] of readSystem(sys, { only: /^src\/.*\.jsx?$/ })) client.set(f, code(t));
const callers = (re) => [...client].filter(([, t]) => re.test(t)).map(([f]) => f).sort();
const gw = code(src('src/rendering/gearWalkFrame.js'));
const body = (t, name) => { const i = t.indexOf(`function ${name}(`); if (i < 0) return ''; const j = t.indexOf('\nexport function', i + 1); return t.slice(i, j < 0 ? undefined : j); };
const pieceCalls = [...client].flatMap(([f, t]) => [...t.matchAll(/gearPieceFrame\(/g)].map((m) => ({ f, at: m.index, t }))).filter((c) => !/function gearPieceFrame\($/.test(c.t.slice(Math.max(0, c.at - 9), c.at + 15)));
const inPlaceGear = pieceCalls.filter((c) => { const i = c.t.lastIndexOf('function ', c.at); return /^function _placeGear\(/.test(c.t.slice(i, i + 22)); });
const frameAskers = callers(/newBroGearFrame\(/);
check('5: his pieces drawn through gearPieceFrame at _placeGear, and in the menus; never inside gearDrawFrame (the masked bakes)',
  /newBroGearFrame\(/.test(body(gw, 'gearPieceFrame')) && !/newBroGear/.test(body(gw, 'gearDrawFrame')) && pieceCalls.length === 1 && inPlaceGear.length === 1
    && frameAskers.join() === 'src/rendering/gearWalkFrame.js,src/rendering/newBroGearSheets.js' && callers(/newBroGear(Has|Url)\(/).includes('src/rendering/characterPortrait.js'),
  { pieceCalls: pieceCalls.map((c) => c.f), inPlaceGear: inPlaceGear.length, frameAskers });
check('6: loaded behind the loading screen (preloadAnimations.js names loadNewBroGear)', /loadNewBroGear\(\)/.test(src('src/rendering/preloadAnimations.js')));
const cat = code(src('src/rendering/gearCatalog.js'));
const sync = body(cat, 'syncArmorLayers');
check('7: ?tryon read (swValue) and asked first in syncArmorLayers, before the worn stat pieces',
  /swValue\('tryon'\)/.test(cat) && /if \(TRYON\)/.test(sync) && sync.indexOf('if (TRYON)') < sync.indexOf('R.armor'), { at: sync.indexOf('if (TRYON)'), armor: sync.indexOf('R.armor') });

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
