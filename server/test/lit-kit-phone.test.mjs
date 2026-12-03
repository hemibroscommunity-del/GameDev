/* ═══ v2.3.7121: LIT 2D, WHAT HE CARRIES (card LIT, PR 20) ═══
 *
 * The page's rules for part 20 of lit 2D: the weapon carried at rest and the
 * shield on a phone (LIT-15's "Left flat" items 1 and 3, found flat by
 * reading and photographed: mp-litlook held-off), and the weapon carried at
 * rest on a computer.  It imports nothing from server/src, deploys nothing:
 * the game's pure modules and the files on disk, read.
 *
 *   §1 every picture weaponSprites.js and shieldSprites.js load is a carried
 *      piece p256.js reads from its twin (`lit-kit`): none left out;
 *   §2 each has its 256-colour twin (a palette PNG, a width a multiple of
 *      four) and its shape on file (litLayout.js shapeFileFor);
 *   §3 the blades' twins are cut from the softened blade, as the page
 *      softens it: the same numbers as weaponSprites.js's SHEETS, and the
 *      twin's edge soft;
 *   §4 a padded twin is framed at its picture's own width (a grip's anchor is
 *      the same pixel);
 *   §5 the twins only where the look program draws, and lit: a computer
 *      keeps the pictures (and its own light, the set 'held'), `?litfx=0` and
 *      `?bladesoft=` the pictures;
 *   §6 a computer: every carried picture told its sheet in 'held', the set
 *      read by the lit form behind `?litdeskkit=0`, its sheets and shapes on
 *      file; a twin never softened on a canvas.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-15.md part 20):
 *   D1 a picture left out (the staff, its `%20`): §1a;
 *   D2 a padded twin framed at the padded width: §4b;
 *   D3 a blade's twin cut from the sharp picture (`soft` dropped): §3c;
 *   D4 the twins read on a computer too (the look program's gate dropped): §5a;
 *   D5 the light on the wrong side: mp-litlook held / desk-held (lighter on
 *      the sword's left).
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { P256_FILES } from '../../src/data/p256Files.js';
import { shapeFileFor, kitShapeName } from '../../src/rendering/litLayout.js';
import { BLADE_TWIN_SOFT, bladeSoftK, softenRgba, BLADE_DETAIL } from '../../src/game/bladeSoft.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { inflateSync } from 'node:zlib';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const ROOT = new URL('../../', import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const pathOf = (u) => u.replace(/[?#].*$/, '').replace(/\$\{[^}]*\}/g, '');
const pngHead = (file) => { const b = readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colourType: b[25] }; };

const P256 = read('src/rendering/p256.js');
const WS = read('src/rendering/weaponSprites.js');
const SS = read('src/rendering/shieldSprites.js');
const LIT_KIT = new RegExp(/const LIT_KIT = \/(.*)\/;/.exec(P256)[1]);

/* the SHEETS tables, read from the files (each row's url and numbers) */
const rows = (text) => [...text.matchAll(/^\s*'?([a-z0-9:-]+)'?:\s*\{\s*url:\s*`([^`]+)`([^}]*)\}/gm)].map((m) => {
  const num = (k) => { const r = new RegExp(k + ':\\s*([A-Z_0-9.]+)').exec(m[3]); return r ? (r[1] === 'GREATSWORD_LEN_MUL' ? Number(/GREATSWORD_LEN_MUL = ([0-9.]+)/.exec(WS)[1]) : Number(r[1])) : undefined; };
  return { key: m[1], path: pathOf(m[2]), carryH: num('carryH'), fitH: num('fitH'), lenMul: num('lenMul') };
});
const WEAPONS = rows(WS), SHIELDS = rows(SS);
const KIT = [...new Set([...WEAPONS, ...SHIELDS].map((r) => r.path))];

console.log('§1 every carried picture is a lit piece');
check('§1a the weapons\' table read (15 rows, 14 pictures) and the shield\'s (3)', WEAPONS.length === 15 && SHIELDS.length === 3 && KIT.length === 17, { w: WEAPONS.length, s: SHIELDS.length, kit: KIT.length });
const left = KIT.filter((p) => !LIT_KIT.test(p));
check('§1b p256.js reads every one from its twin (LIT_KIT)', left.length === 0, left);
check('§1c ...and the carried kit is in wantedPath beside the lit pieces', /LIT_PIECES_ON && \(LIT_PIECES\.test\(path\) \|\| LIT_KIT\.test\(path\)\)/.test(P256));

console.log('§2 the twins and their shapes');
for (const p of KIT) {
  const e = P256_FILES[p];
  const twinFile = e ? join(ROOT, 'public', decodeURI(e.twin)) : null;
  const head = twinFile && existsSync(twinFile) ? pngHead(twinFile) : null;
  const shape = shapeFileFor(e ? e.twin : p);
  check('§2 ' + p + ': a palette twin, a width a multiple of four, its shape on file',
    !!(e && head && head.colourType === 3 && head.w === e.w && !(e.w % 4) && shape && existsSync(join(ROOT, 'public', shape)) && shapeFileFor(p) === shape), { e, head, shape });
}
check('§2b a shape\'s name: lower case, a space a dash', kitShapeName('Wizard%20Staff2') === 'wizard-staff2' && kitShapeName('Sword1-256') === 'sword1-256');
{
  const SB = read('tools/art/shape-bake.mjs');
  const miss = KIT.filter((p) => !SB.includes("'" + p.replace(/^.*\//, '').replace(/\.(png|webp)$/, '').replace('%20', ' ').replace(/^wood-shield-/, '') + "'") && !SB.includes(p.replace(/^\//, '').replace(/\.(png|webp)$/, '').replace('%20', ' ')));
  check('§2c the shape bake names every one (shape-bake.mjs KIT_TWINS)', miss.length === 0, miss);
}

console.log('§3 the blades\' twins, softened as the page softens them');
const blades = KIT.filter((p) => /\/swords\//.test(p));
check('§3a every blade has its softness (BLADE_TWIN_SOFT)', blades.length === 7 && blades.every((p) => BLADE_TWIN_SOFT[p.slice(1)]), blades.filter((p) => !BLADE_TWIN_SOFT[p.slice(1)]));
for (const [file, t] of Object.entries(BLADE_TWIN_SOFT)) {
  const r = WEAPONS.find((x) => x.key === t.key);
  check('§3b ' + t.key + ': the same numbers as weaponSprites.js SHEETS', !!(r && r.path === '/' + file && r.carryH === t.carryH && r.fitH === t.fitH && r.lenMul === t.lenMul), { r, t });
}
check('§3c the reducer softens the blades\' folder (`soft`) through game/bladeSoft.js', /dir: 'sprites\/weapons\/swords'[^\n]*soft: true/.test(read('tools/art/reduce256.mjs')) && /softenRgba\(src\.w, src\.h, src\.d, bladeSoftK\(soft/.test(read('tools/art/reduce256.mjs')));
{
  /* the twin's edge is soft: many more part-see-through pixels than the sharp picture's.  The pictures are WebPs,
     which node reads only through ffprobe (not on GitHub's runner): their counts measured once and written here
     (v2.3.7121, tools/assets/finish.mjs readRgba: alpha 9..246); the twins read by the game's own decoder */
  const SHARP = { 'Sword1-256': 639, 'Bamboo-256': 701, 'greatsword-south': 767 };
  for (const [n, a] of Object.entries(SHARP)) {
    const t = await decodePng8(readFileSync(join(ROOT, 'public/sprites/weapons/swords', n + '.p256.png')), async (z) => inflateSync(z));
    let b = 0;
    if (t) for (let i = 0; i < t.idx.length; i++) { const al = t.alpha[t.idx[i]]; if (al > 8 && al < 247) b++; }
    check('§3d ' + n + '\'s twin has a soft edge (part see-through pixels: the sharp picture ' + a + ', the twin ' + b + ')', b > a * 2, { a, b });
  }
}
check('§3e weaponSprites.js softens by the same function (bladeSoftK)', /bladeSoftK\(e, e\.tex\.height, mul\)/.test(WS));
{
  const d = new Uint8Array(16 * 16 * 4); for (let i = 0; i < 256; i++) { const x = i % 16; d[i * 4] = 200; d[i * 4 + 3] = x < 8 ? 255 : 0; }
  const o = softenRgba(16, 16, d, 0.5);
  check('§3f softenRgba: the size kept, an edge made soft, k 1 untouched', o.length === d.length && o[(8 * 16 + 7) * 4 + 3] < 255 && o[(8 * 16 + 7) * 4 + 3] > 0 && softenRgba(16, 16, d, 1) === d && bladeSoftK({ carryH: 26 }, 256, BLADE_DETAIL) < 1);
}

console.log('§4 a padded twin framed at its picture\'s width');
const padded = KIT.filter((p) => P256_FILES[p] && P256_FILES[p].pad);
check('§4a the padded ones (greatsword east and north, bow south and southwest)', padded.length === 4, padded);
check('§4b textureOf gets the picture\'s own width for a kit piece (kitFrameW: w - pad)', /textureOf\(src, loader, String\(url\), kitFrameW\(pathOf\(url\), w\), h\)/.test(P256) && /return e && e\.pad > 0 && e\.pad < w \? w - e\.pad : w;/.test(P256));
{
  const held = read('src/rendering/lookSets/held.js');
  const bad = padded.filter((p) => { const e = P256_FILES[p]; const m = new RegExp("'public/" + p.slice(1).replace('%20', ' ').replace(/[.]/g, '\\.') + "', (\\d+), (\\d+)").exec(held); return !m || Number(m[1]) !== e.w - e.pad || Number(m[2]) !== e.h; });
  check('§4c each padded twin\'s width less its pad is its picture\'s (lookSets/held.js, the file\'s own size)', bad.length === 0, bad);
}

console.log('§5 where the twins are read');
const gate = /function kitTwinHere\(path\) \{([\s\S]*?)\n\}/.exec(P256);
check('§5a only where the look program draws, and lit (lookPaletteChoice, litOn)', !!(gate && /lookPaletteChoice\(\)\.on/.test(gate[1]) && /look && litOn\(\)/.test(gate[1])));
check('§5b asked at the load, before the twin is read (a picture otherwise)', /if \(LIT_KIT\.test\(pathOf\(url\)\) && !ALL_TWINS && !kitTwinHere\(pathOf\(url\)\)\) \{ _stats\.litKitFlat\+\+; return loadTextures\.load\(url, asset, loader\); \}/.test(P256));
check('§5c `?bladesoft=` keeps a blade the picture (the owner\'s knob)', !!(gate && /BLADE_SOFT_ASKED && LIT_KIT_BLADE\.test\(path\)\) return false/.test(gate[1])));
check('§5d `?litfx=0` holds them flat (its shape asked through LIT_FX)', /LIT_PIECES\.test\(path\) \|\| LIT_KIT\.test\(path\)\) \? LIT_FX/.test(P256));

console.log('§6 a computer: the set \'held\'');
const LD = read('src/rendering/litDesk.js');
check('§6a the set read by the lit form, behind `?litdeskkit=0`', /\{ id: 'held', manifest: '\/sprites\/look\/held\/roles\.json', sw: 'litdeskkit' \}/.test(LD));
const sheets = new Set([.../const HELD_SHEETS = Object\.freeze\(new Set\(\[([\s\S]*?)\]\)\)/.exec(LD)[1].matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]));
const heldOf = (u) => { const m = /\/([^/?#]+)\.(?:png|webp)$/.exec(u); return m[1].replace(/%20| /g, '-').toLowerCase(); };
const weaponSheets = [...new Set(WEAPONS.map((r) => heldOf(r.path)))];
check('§6b every weapon picture has its sheet (14)', weaponSheets.length === 14 && weaponSheets.every((n) => sheets.has(n)) && sheets.size === 14, weaponSheets.filter((n) => !sheets.has(n)));
const man = JSON.parse(read('public/sprites/look/held/roles.json'));
check('§6c the set baked: every sheet on file, one frame each, its shape baked', weaponSheets.every((n) => man.sheets[n] && man.sheets[n].frames === 1 && existsSync(join(ROOT, 'public/sprites/look/held', n + '.png'))) && existsSync(join(ROOT, 'public/world/shapes/look/held.png')));
check('§6d the pictures drawn told their sheet once made (after the soften: tagHeld)', /softenBlades\(\);   \/\* v2\.3\.2927 \*\/\n\s*tagHeld\(\);/.test(WS) && /litDeskTagHeld\(e\.tex, heldSheetOf\(e\.url\)\)/.test(WS));
check('§6e a twin (colour numbers) is never softened on a canvas', /if \(isPaletteSource\(e\.tex\.source\)\) continue;/.test(WS));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
