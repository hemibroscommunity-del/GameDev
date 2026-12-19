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
 *      copper with nothing owned);
 *   8. his arms over his plate (the fourth layer, `arms`: newbro-gear.py
 *      --arms; the owner: "Arms look too skinny") without their colour roles
 *      in newBroRoles.js, world's and menus' (a look would draw his own skin
 *      on another's body), or asked for anywhere but placeNewBroArms
 *      (leaves/entity-look.js, out of the renderer: its four lines), itself
 *      called only by _placeGear (read off the chest piece it leaves, so
 *      whatever hides his plate hides his arms), or the arms sprite missing
 *      from the two hide lists that run after it (a peer's hidden body, a
 *      swing's stand-in).  The files are found by what they hold (the
 *      renderer read by its system, as 5).
 *      Break: _placeGear's last placeNewBroArms(display) moved after its
 *      closing brace -> FAIL 8; '_gearArms' taken off the hidden body's list
 *      -> FAIL 8 (both tried 2026-12-12).
 * Break: newBroGear.js FACINGS.chest + 'west' -> FAIL 1 and 2; gearDrawFrame's
 * `if (newBroPose(pose)) return null;` made `return newBroGearFrame(slot, item,
 * pose, dir);` -> FAIL 5; gearCatalog.js's swValue('tryon') made 'tryonx' -> FAIL 7
 * (all tried 2026-12-11).
 */
import { readFileSync, existsSync } from 'node:fs';
import { LAYERS, FACINGS, RUN_FACINGS } from '../../src/rendering/newBroGear.js';
import { SHEET as SWING } from '../../src/rendering/newBroSwing.js';
import { ROLES } from '../../src/rendering/newBroRoles.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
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
check(`1: the layers are the three (and his arms over the plate), each facing one of his five (${LAYERS.join(', ')})`,
  ['shirt,legs,chest', 'shirt,legs,chest,arms'].includes(LAYERS.join()) && !odd.length, { LAYERS, odd });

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

if (LAYERS.includes('arms')) {
  const roles = src('src/rendering/newBroRoles.js');
  const noRoles = (FACINGS.arms || []).flatMap((d) => [`gear/arms/${d}`, `gear/arms/hi/${d}`]).filter((k) => !roles.includes(`'${k}':`));
  const fn = (t, name) => { const i = t.indexOf(`function ${name}(`); if (i < 0) return ''; const j = t.slice(i + 1).search(/\n(export )?function /); return t.slice(i, j < 0 ? undefined : i + 1 + j); };
  /* the renderer, the file whose _placeGear draws the pieces; the arms' placer, by its definition */
  const [gearFile] = callers(/\nfunction _placeGear\(/), [armsFile] = callers(/export function placeNewBroArms\(/);
  const er = client.get(gearFile) || '', placer = fn(client.get(armsFile) || '', 'placeNewBroArms');
  const calls = [...client].reduce((n, [, t]) => n + (t.match(/(?<!function )placeNewBroArms\(display\);/g) || []).length, 0);
  const inGear = (fn(er, '_placeGear').match(/placeNewBroArms\(display\);/g) || []).length;
  const askers = callers(/newBroArmsFrame\(/);
  const asks = (client.get(armsFile) || '').split('newBroArmsFrame(').length - 1;
  /* v2.3.7193: the renderer shares its ordering and hide lists. Test the
     real calls and both stand-ins so an arm cannot linger over a hidden body. */
  const { _findFrontRefIdx, _hideStandInDisplay, _PEER_STANDIN_HIDE_KEYS, _LOCAL_STANDIN_HIDE_KEYS } =
    await import('../../src/rendering/leaves/entity-render.js');
  const hidden = er.includes('_findFrontRefIdx(display, bodyIdx)') &&
    [['PEER', _PEER_STANDIN_HIDE_KEYS], ['LOCAL', _LOCAL_STANDIN_HIDE_KEYS]].every(([who, keys]) => {
      if (!er.includes(`_hideStandInDisplay(display, body, _${who}_STANDIN_HIDE_KEYS,`)) return false;
      const chest = { visible: true }, arms = { visible: true };
      const display = { _gearChest: chest, _gearArms: arms, getChildIndex: s => s === arms ? 8 : 6 };
      if (_findFrontRefIdx(display, 3) !== 8) return false;
      arms.visible = false;
      if (_findFrontRefIdx(display, 3) !== 6) return false;
      arms.visible = true;
      _hideStandInDisplay(display, null, keys, () => {}, who === 'PEER');
      return !chest.visible && !arms.visible && _findFrontRefIdx(display, 3) === 3;
    });
  check(`8: his arms over his plate: their colour roles (${(FACINGS.arms || []).length * 2} pictures), asked only by placeNewBroArms at _placeGear, hidden with his plate`,
    !noRoles.length && !!gearFile && !!armsFile && calls >= 1 && calls === inGear && /newBroArmsFrame\(/.test(placer) && asks === 1
      && askers.join() === ['src/rendering/newBroGearSheets.js', armsFile].sort().join() && hidden,
    { noRoles, gearFile, armsFile, calls, inGear, askers, asks, hidden });
}

/* v2.3.7165: his run wearing them (step 11) -- one strip a layer a facing, on
 * his run's own cells, so a piece is the body's frame at the body's index. */
const RUN = RUN_FACINGS || {};
const runOdd = Object.entries(RUN).flatMap(([l, ds]) => (LAYERS.includes(l) ? ds.filter((d) => !FIVE.includes(d)).map((d) => l + '/' + d) : ['layer ' + l]));
const runFiles = Object.entries(RUN).flatMap(([l, ds]) => ds.map((d) => ({ l, d, path: `public/sprites/newbro/gear/${l}/run-${d}.png`, his: `public/sprites/newbro/run-${d}.png` })));
const runBad = runFiles.flatMap((f) => {
  if (!existsSync(root(f.path))) return [{ path: f.path, gone: true }];
  const a = png(f.path), h = png(f.his);
  return a.type !== 3 || !a.plte || a.plte.length > 256 || a.w !== h.w || a.h !== h.h ? [{ path: f.path, type: a.type, colours: a.plte && a.plte.length, size: [a.w, a.h], his: [h.w, h.h] }] : [];
});
const runTee = runFiles.filter((f) => f.l === 'shirt' && existsSync(root(f.path))).flatMap((f) => {
  const { plte } = png(f.path);
  const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const tinted = (plte || []).filter((c) => lum(c) > 100 && Math.max(...c) - Math.min(...c) > 2);
  return tinted.length || Math.max(...(plte || [[0, 0, 0]]).map(lum)) < 230 ? [{ path: f.path, tinted: tinted.slice(0, 4) }] : [];
});
const runRoles = (RUN.arms || []).map((d) => `gear/arms/run-${d}`).filter((k) => !src('src/rendering/newBroRoles.js').includes(`'${k}':`));
check(`9: his run's pieces (${runFiles.length} strips): each facing one of his five, a palette picture his run strip's size, the tee a tint base, the arms' roles`,
  !runOdd.length && !runBad.length && !runTee.length && !runRoles.length, { runOdd, runBad, runTee, runRoles });

/* v2.3.7169: the swing has its own cell bounds and an independent blade.
   Verify the swing and hit layers after decoding them with the game's PNG8 reader. */
async function checkMotion(motion, cells, layers, frameCount) {
  const bad = [];
  for (const dir of FIVE) {
    const { w, h, n } = cells(dir);
    const key = motion + '-' + dir;
    const body = await decodePng8(readFileSync(root('public/sprites/newbro/' + key + '.png')));
    const roles = ROLES[key].roles;
    for (const slot of layers) {
      const path = 'public/sprites/newbro/gear/' + slot + '/' + key + '.png';
      const art = existsSync(root(path)) && await decodePng8(readFileSync(root(path)));
      if (!art || !body || art.w !== w * n || art.h !== h || n !== frameCount || body.w !== art.w || body.h !== art.h) {
        bad.push(path);
        continue;
      }
      const armRoles = ROLES['gear/arms/' + key]?.roles;
      const skin = Array(n).fill(0);
      const counts = Array(n).fill(0);
      let leaks = 0, badAlpha = 0, wrongColour = 0, brightest = 0;
      for (let p = 0; p < art.idx.length; p++) {
        const k = art.idx[p], a = art.alpha[k];
        if (!a) {
          const bi = body.idx[p];
          if (slot === 'legs' && body.alpha[bi] && [2, 3].includes(+roles[bi])) leaks++;
          continue;
        }
        if (a !== 255) badAlpha++;
        const frame = Math.floor((p % art.w) / w);
        counts[frame]++;
        if (slot === 'arms' && +armRoles?.[k] === 1) skin[frame]++;
        const r = art.rgb[3 * k], g = art.rgb[3 * k + 1], b = art.rgb[3 * k + 2];
        if ((r > g + 45 && b > g + 45) || (slot === 'shirt' && (r !== g || b !== g))) wrongColour++;
        brightest = Math.max(brightest, g);
      }
      if (badAlpha || wrongColour || leaks || (slot === 'shirt' && brightest < 230)
        || counts.some(n => n < (slot === 'arms' ? 40 : 180) || n > w * h / 3)
        || (slot === 'arms' && skin.some(n => n < 25)))
        bad.push({ path, counts, leaks, badAlpha, wrongColour, brightest, skin });
    }
  }
  return bad;
}
const swingBad = await checkMotion('swing', dir => SWING[dir], ['legs', 'chest', 'shirt'], 8);
check('10: all five swing directions have 8 matching frames per layer, hard alpha, a neutral tee, no blade key or exposed trouser and boot colours', !swingBad.length, swingBad);

const hitBad = await checkMotion('hit', () => ({ w: 128, h: 128, n: 6 }), ['legs', 'chest', 'shirt', 'arms'], 6);
check('11: all 30 flinches have matching chest, greaves, tintable shirt and skin-coloured arms with no trouser or boot leaks', !hitBad.length, hitBad);

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
