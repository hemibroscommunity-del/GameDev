/* ═══ v2.3.6974: LIT 2D, A COMPUTER'S SPECIES PIECE, STAND-INS AND WEAPONS (card LIT, PR 15) ═══
 *
 * The page's rules for part 15 of lit 2D (src/rendering/litDesk.js's
 * litDeskTagSpecies and litDeskTagKit, their use in traits/speciesArt.js and
 * the effects renderer's stand-ins): it imports nothing from server/src, deploys
 * nothing.  Pixi is stood in as lit-desk.test does.
 *
 *   §1 a species' face piece: every facing's copy (a whole 256 picture) and
 *      every overlay frame (its own rectangle of the strip) lands on its own
 *      cell of the set 'species' (the shape the phones read), a texel a px;
 *   §2 the stand-ins and the weapons: every frame the old path cuts (the
 *      game's packer, or the bow's whole file a frame a step) lands on its
 *      cell, at the SHEET's own frame width (320 to 402 px, not the set's 128);
 *   §3 a file's sheet: every stand-in and weapon file the game loads names a
 *      sheet the set holds, a sword's blade the swing's, a bow's the draw's;
 *   §4 the makers that tag, the sets the lit form reads, the shapes on file;
 *   §5 while flat nothing told; the switches' rows.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-15.md):
 *   D1 an overlay frame read at the set's frame width (256 over its own 57
 *   px: the light from the wrong place): §1b;  D2 a stand-in read at the
 *   set's 128 (not its sheet's 320 to 402): §2a;  D3 a sword's blade told
 *   the stand-in set: §3a;  D4 the light on the wrong side: mp-litlook
 *   desk-kit (lighter on his right).
 */
import { register } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}

const SRC = new URL('../../src/', import.meta.url).pathname;
const ROOT = new URL('../../', import.meta.url).pathname;
const pixiNames = new Set();
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(m?js|jsx)$/.test(e.name)) {
      for (const m of readFileSync(p, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]pixi\.js['"]/g)) {
        for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/)[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) pixiNames.add(n); }
      }
    }
  }
})(SRC);
const PIXI_STUB = 'const noop = () => {};\n'
  + 'const made = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (typeof k === "symbol" ? undefined : noop)) });\n'
  + 'const P = new Proxy(function () {}, { get: (t, k) => (k === "prototype" ? t.prototype : (typeof k === "symbol" ? undefined : P)), apply: () => P, construct: () => made() });\n'
  + [...pixiNames].map((n) => `export const ${n} = P;`).join('\n') + '\nexport default P;';
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) {
     if (s === 'pixi.js') return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(PIXI_STUB)}), shortCircuit: true };
     return next(s, c);
   }`));

const D = await import('../../src/rendering/litDesk.js');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const json = (f) => JSON.parse(read(f));
const litSrc = read('src/rendering/litDesk.js');
/* the effects renderer's stand-ins, found by system, never by a big file's path (tests-by-system) */
const renderSrc = [...readSystem('render').values()].join('\n');
/* the sets as litDeskReady lays them: a sheet's info, as it is kept (the same lines) */
const setsRow = litSrc.match(/const DESK_SETS = Object\.freeze\(\[([\s\S]*?)\]\);/)[1];
const native = (id) => new RegExp(`id: '${id}'[^}]*native: true`).test(setsRow);
const infoOf = (m, e, id) => ({ base: 0, qw: Math.ceil(e.w / (e.ds || 1) / 4), qh: Math.ceil(e.h / (e.ds || 1) / 4),
  fw: e.fw || m.fw || 128, cells: e.cells, native: native(id) });
check('§0 the sheet\'s own frame width kept (a stand-in\'s 320 to 402, not its set\'s 128)', /fw: e\.fw \|\| g\.m\.fw \|\| 128/.test(litSrc));

/* §1 a species' face piece */
{
  const m = json('public/sprites/look/species/roles.json');
  let facings = 0, frames = 0;
  const wrong = [];
  for (const [sheet, e] of Object.entries(m.sheets)) {
    const info = infoOf(m, e, 'species');
    e.cells.forEach((c, i) => {
      if (c[6]) return;
      if (e.dirs) {
        /* the copy: the facing's whole picture (_compose: the art's own 256), a texture of its own */
        const g = D.litDeskGeometry(info, i, { x: 0, y: 0, width: e.fw, height: e.fh }, null, { width: e.fw }, e.fw, e.fh);
        facings++;
        const sx = c[2] * g.kd + g.ox, sy = c[3] * g.kd + g.oy;   /* the art's first texel in its frame */
        if (g.kd !== 1 || sx !== c[0] || sy !== c[1]) wrong.push({ sheet, i, g, c });
      } else {
        /* an overlay frame: its own rectangle of the strip's picture (speciesArt.js `per[f]`) */
        const g = D.litDeskGeometry(info, i, { x: c[0], y: c[1], width: c[4], height: c[5] }, null, { width: c[4] }, e.w, e.h);
        frames++;
        if (g.kd !== 1 || c[0] * g.kd + g.ox !== c[0] || c[1] * g.kd + g.oy !== c[1]) wrong.push({ sheet, i, g, c });
      }
    });
  }
  check('§1a every facing of every species lands on its cell (' + facings + ' facings)', facings >= 10 && !wrong.some((w) => m.sheets[w.sheet].dirs), wrong.slice(0, 3));
  check('§1b every overlay frame lands on its cell, a texel a px (' + frames + ' frames)', frames > 100 && !wrong.some((w) => !m.sheets[w.sheet].dirs), wrong.slice(0, 3));
  /* the names the copy is told: a facing by its name, a frame by its number (the sheet's own lists) */
  const sp = read('src/rendering/traits/speciesArt.js');
  check('§1c the copy\'s facings told their name, its frames their number', /litDeskTagSpecies\(_texFrom\(_compose\(art\.base\[d\][^;]*\), id, d\)/.test(sp)
    && /litDeskTagSpecies\(new Texture\(\{ source: st\.source, frame: new Rectangle\(sx, sy, w, h\) \}\), id \+ '@' \+ k, f\)/.test(sp));
  check('§1d the strips\' frame numbers are the meta\'s keys (the sheet lists them)', Object.entries(m.sheets).every(([k, e]) => e.dirs || (Array.isArray(e.frames) && e.frames.length === e.cells.length)));
}

/* §2 the stand-ins and the weapons */
{
  let n = 0;
  const wrong = [];
  for (const set of ['standin', 'weapons']) {
    const m = json(`public/sprites/look/${set}/roles.json`);
    for (const [sheet, e] of Object.entries(m.sheets)) {
      const info = infoOf(m, e, set);
      const fw = e.fw || m.fw, fh = e.fh || m.fh;
      e.cells.forEach((c, i) => {
        if (c[6]) return;
        n++;
        /* cut by the game's packer (_sliceStandIn: the frame at its place in the packed picture, trimmed, its
           orig the sheet's frame), at another place than the sheet's own to be sure */
        if (c[2] >= 0) {
          const g = D.litDeskGeometry(info, i, { x: 700 + c[0], y: 30, width: c[4], height: c[5] }, { x: c[2], y: c[3] }, { width: fw }, 4096, 512);
          if (!g || g.kd !== 1 || (700 + c[0]) * g.kd + g.ox !== c[0] || 30 * g.kd + g.oy !== c[1]) wrong.push({ set, sheet, i, g, c });
        }
        /* or whole, a frame a step (the bow's file, the swing's north) */
        const g2 = D.litDeskGeometry(info, i, { x: i * fw, y: 0, width: fw, height: fh }, null, null, 4096, 512);
        const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
        if (!g2 || g2.kd !== 1 || (i * fw + tx) + g2.ox !== c[0] || ty + g2.oy !== c[1]) wrong.push({ set, sheet, i, g2, c, whole: true });
      });
    }
  }
  check('§2a every stand-in and weapon frame lands on its cell, cut or whole (' + n + ' frames)', n > 150 && wrong.length === 0, wrong.slice(0, 3));
  /* the frame sizes the game cuts at are the sheets' own (lookSets copy effectsRenderer's cfgs) */
  const fx = renderSrc;
  const st = json('public/sprites/look/standin/roles.json');
  const bad = [];
  for (const mm of fx.matchAll(/fw: (\d+), fh: (\d+),[^\n]*?bodyUrl: '\/sprites\/player\/([a-z]+-[a-z]+)-body\.png'/g)) {
    const e = st.sheets[mm[3] + '-body'];
    if (!e || e.fw !== +mm[1] || e.fh !== +mm[2]) bad.push(mm[3]);
  }
  check('§2b the game\'s cut sizes are the sheets\' (the sword\'s and the bow\'s facings)', bad.length === 0, bad);
  /* the jog's legs: square, as tall as the art (128): the set's own frame */
  const legsH = ['east', 'north', 'northeast', 'south', 'southwest'].map((d) => readFileSync(join(ROOT, `public/sprites/player/jog-${d}-legs.png`)).readUInt32BE(20));
  check('§2c the jog\'s legs are as tall as the set\'s frame (square: read off the art)', legsH.every((h) => h === st.fw), legsH);
}

/* §3 a file's sheet */
{
  const fx = renderSrc;
  const urls = new Set([...fx.matchAll(/'(\/sprites\/player\/(?:sword|bow)-[a-z]+-(?:body|torso|weapon)\.png)'/g)].map((x) => x[1]));
  for (const d of ['east', 'north', 'northeast', 'south', 'southwest']) urls.add(`/sprites/player/jog-${d}-legs.png`);
  const sets = { standin: json('public/sprites/look/standin/roles.json'), weapons: json('public/sprites/look/weapons/roles.json') };
  const bad = [];
  for (const u of urls) {
    const k = D.litDeskKitSheet(u + '?v=1');
    const [set, sheet] = k ? k.split('/') : [];
    const want = /-weapon\.png$/.test(u) ? 'weapons' : 'standin';
    if (!k || set !== want || !sets[set].sheets[sheet]) bad.push({ u, k });
  }
  check('§3a every stand-in and weapon file names a sheet its set holds (' + urls.size + ' files; a blade the weapons\')', urls.size >= 26 && bad.length === 0, bad);
  check('§3b a sword\'s blade is the swing\'s, a bow\'s the draw\'s', D.litDeskKitSheet('/sprites/player/sword-north-weapon.png') === 'weapons/swing-north'
    && D.litDeskKitSheet('/sprites/player/bow-northwest-weapon.png') === 'weapons/bowshot-northwest');
  check('§3c a file no set holds (the old whole figure, its armoured copy): none', D.litDeskKitSheet('/sprites/player/sword-south.png') === null
    && D.litDeskKitSheet('/sprites/player/sword-south-armored.png') === null && D.litDeskKitSheet('') === null);
}

/* §4 the makers, the sets, the shapes */
{
  const fx = renderSrc;
  const calls = (fx.match(/(?<!function )litDeskTagKit\(/g) || []).length;
  check('§4a the stand-ins and weapons tagged where they are cut (the sword\'s strip, the bow\'s, your bake, a peer\'s body, a peer\'s sheet, the worker\'s)', calls === 6, calls);
  for (const [id, sw] of [['species', 'litspecies'], ['standin', 'litdeskkit'], ['weapons', 'litdeskkit']]) {
    check(`§4b the set '${id}' read by the lit form, behind \`?${sw}=0\``, new RegExp(`id: '${id}', manifest: '/sprites/look/${id}/roles.json', sw: '${sw}'`).test(setsRow));
    const m = json(`public/sprites/look/${id}/roles.json`);
    let total = 0;
    for (const e of Object.values(m.sheets)) total += Math.ceil(e.w / (e.ds || 1) / 4) * Math.ceil(e.h / (e.ds || 1) / 4);
    const f = join(ROOT, `public/world/shapes/look/${id}.png`);
    const png = existsSync(f) ? readFileSync(f) : null;
    check(`§4c the shapes of '${id}' on file, as many rows as its sheets need`, !!png && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === Math.ceil(total / 1024), png && [png.readUInt32BE(16), png.readUInt32BE(20), total]);
  }
  check('§4d a species is drawn at its art\'s own size (`native`), the others by their frame', native('species') && !native('standin') && !native('weapons') && !native('body'));
  check('§4e the directory\'s entries still inside Pixi\'s 16 bits', 15 + 16 * 2048 <= 65535 && /const DIR_ROWS = 8;/.test(litSrc));
}

/* §5 flat, and the switches */
{
  const fr = [{}, {}];
  D.litDeskTagKit(fr, '/sprites/player/bow-east-body.png');
  const t = {};
  D.litDeskTagSpecies(t, 'monkey', 'south');
  check('§5a while flat, nothing told', !fr[0]._btLitD && !fr[1]._btLitD && !t._btLitD);
  const sws = read('tools/guards/lib/switches.mjs');
  check('§5b `?litdeskkit` in the switch table', /name: '\?litdeskkit', side: 'page', system: 'render', kind: 'switch', born: 6974/.test(sws));
  check('§5c `?litspecies` names the computer\'s half', /name: '\?litspecies'[^\n]*Windows or Mac computer/.test(sws));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
