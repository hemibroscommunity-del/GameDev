/* ═══ v2.3.6742: THE SOUNDS ARE KEPT A YEAR, AND EVERY ADDRESS TO THEM CARRIES ITS FILE'S VERSION (card KEEP, PR 3) ═══
 *
 * The owner, 2026-11-26: "Keeping pictures a long time or indefinitely will
 * be a big boost how do I do that", and, told what it takes: "Yes do it".
 *
 * public/_headers keeps /sfx/* a year, `immutable`.  That is safe only while
 * EVERY request the game makes to /sfx carries its file's version (the first
 * 10 characters of the SHA-256 of its bytes: tools/assets/versions.mjs): a
 * changed sound is then a new address.  A bare request to a kept folder is a
 * sound a phone keeps for a year after it changed.  So this suite fails:
 *
 *   1. src/game/assetUrl.js giving a wrong address (the table's version; a
 *      hand `?v=` replaced; twice is once; another query, a '#', a file the
 *      table does not hold, '//host': as written; a space-named file);
 *   2. the build's table (keepVersions.mjs `load` of src/game/assetTable.js)
 *      not holding exactly the families of versions.mjs PAGE_FAMILIES, each
 *      at its bytes' version; the committed file not the empty table;
 *   3. A BARE /sfx LITERAL: a written-out address under /sfx the build
 *      cannot stamp (a space in it; a file the table does not hold; a query
 *      that is not one `v=`; one compared or derived somewhere, so stamped
 *      nowhere: stamp.mjs 'alike') and not handed to assetUrl;
 *   4. A BUILT /sfx ADDRESS THAT SKIPS assetUrl: '/sfx/..' + x, or a
 *      template `/sfx/${..}`, that is not the argument of assetUrl(...) or
 *      the address of BT_AUDIO.loadSample(key, url) (which calls it);
 *   5. the `_headers` block for /sfx/* PRESENT WHILE A BARE REQUEST EXISTS:
 *      the census (docs/plan/census/KEEP-requests.md, the browser's own list
 *      of a load and a tour: tools/qa/mp/mp-keepcensus.mjs) reads /sfx's hand
 *      + bare 0, and the block is the same text as /world/placed5/*'s.
 *
 * Each with its plant (a fixture that must go red), and the real code green.
 * The tree: @babel/parser (root or server/: what CI's suite has), JSX read
 * directly; a parser missing is a FAIL.  A later family (the card's PR 3
 * order) adds its row to FAMILIES and its prefix to PAGE_FAMILIES.
 *
 * v2.3.6743 (card KEEP PR 3b): the suite takes a FAMILY (FAMILIES: /sfx kept,
 * /icons not yet), and 3-5 run for each: a built address on a folder const
 * (`${POINTS_ART_DIR}x.png`) is built too; a hand `?v=` built onto one is
 * 'hand', two `v=` handed to assetUrl 'twice'; an address passed through
 * `a || b` or `c ? a : b` to the door is the door's.  LEFT lists the built
 * addresses other cards' files hold (it only falls), and 5 holds a family
 * not kept yet to NO block while its census reads hand or bare.
 *
 * v2.3.6744 (card KEEP PR 3c): /world/objects, kept.  A sheet is two files,
 * and Pixi (and png8Worker.js, which copies it) asks for a sheet's page at
 * the SHEET's query: so 6 holds the doors that give the page its own
 * version -- the page's worker asks at the address it is handed; the
 * objects' and the farm's sheet loads are handed their page (`texture`,
 * sheetPage.js), every Assets.load of a sheet in the family's files too; the
 * ground worker asks for the manifest at the version the page posts it
 * ({ type: 'objects' }); and every atlas of the manifest names its page as
 * its sheet does (the address the page builds is the file the sheet cuts).
 *
 * v2.3.6746 (card KEEP part 7): THE GUARD'S THREE HOLES, each planted by the
 * purpose review of #2681 and green:
 *   8. a block is held to the CODE, not only the census: a `_headers` block
 *      keeps only a FAMILIES folder marked kept, and fails while any address
 *      src/ can build into it skips its version (a LEFT row included: the
 *      hats' hair masks at TRAIT_VER, which the census's phone never asks
 *      for), or one built on a folder above a family's ('/sprites/' + kind);
 *      read from the tree (3-4's holes) and the block's text;
 *   9. the REAL src/game/assetUrl.js, beside the table the build writes, is
 *      asked for every file of the page's families, each answer held to
 *      shipped.json's sha256 for that file: runs the code;
 *  10. an address without its leading '/' ('sfx/..', '../sprites/..'): in
 *      src/ a hole of 3-4 like a bare one; in public/tools/ (the studios)
 *      a list by file whose counts only fall (lib/keepToolsKnown.mjs).
 *      Read from the tree.
 */
import { readFileSync, readdirSync, existsSync, mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT, versionTable, pageTable, pageTableModule, pageTableRows, PAGE_FAMILIES, readRows, addressOf, versionOfHash } from '../assets/versions.mjs';
import { stampValue, readAddress, topFolders, unstampable } from '../assets/stamp.mjs';
import { keepVersions } from '../assets/keepVersions.mjs';
import { TOOLS_KNOWN } from './lib/keepToolsKnown.mjs';

/* ═══ v2.3.6743: A FAMILY A ROW (card KEEP PR 3b, the icons) ═══
   The suite takes a family: its folder (a `_headers` block and the census's
   row), its prefix, and whether it is KEPT yet.  A family's PR 3 adds its row
   with its loaders moved to assetUrl; `kept` turns true in the PR that adds
   its block, which may land only when the census reads its hand + bare 0.
   /icons is not kept yet: entityRenderer.js builds the three HUD bars'
   addresses with a hand key (HUD_BAR_VER), and that file is card LOAD
   part 2's (LEFT below): the block waits for it. */
const FAMILIES = [
  { folder: '/sfx', prefix: '/sfx/', kept: true },
  { folder: '/icons', prefix: '/icons/', kept: false },
  /* v2.3.6744 (PR 3c): the world's object sheets, their pages and manifest */
  { folder: '/world/objects', prefix: '/world/objects/', kept: true },
  /* v2.3.6745 (card KEEP part 6): the head pieces, species, capes and the NFT
     set.  A sub-folder is a folder for rule 2 (the orchestrator's reading):
     the block would be /sprites/traits/*, held to the census's row for
     /sprites/traits; it waits for the hats' hair masks (entityRenderer.js
     _loadHairMaskDir, TRAIT_VER: LEFT, a server suite runs it), so each
     other kind is kept on its own (/sprites/traits/<kind>/*), each held to
     its own row, and headwear is not kept yet.
     v2.3.6747 (card KEEP part 8): the hats' hair masks ask through assetUrl
     (traits/traitUrl.js hairMaskUrl), so all eight kinds and headwear read 0:
     ONE row, ONE block (/sprites/traits/*), held to the census's row for
     /sprites/traits (both its phones: with the colour-number twins and
     without, mp-keepcensus's 'notwins' lane, where the masks are asked for
     as they are). */
  { folder: '/sprites/traits', prefix: '/sprites/traits/', kept: true },
];
/* ═══ v2.3.6745: A FOLDER FUNCTION (card KEEP part 6) ═══
   newBro.js traitDir(cat, id) returns a head piece's FOLDER built from parts
   ('/sprites/traits/<cat>/<id>', his beard's own elsewhere): an address built
   on its call (`${traitDir(c, i)}/meta.json`, traitDir(c, i) + '/x.png') is
   built on that family, and must be handed to assetUrl; its own body is a
   folder, not a file (3-4 F checks it holds no file's name).  A call used any
   other way (kept in a variable first) is a 'folder' hole: the address it
   makes is out of this guard's sight.  A function is one only by its row
   here, so a new one is a 'built' hole until it is listed. */
export const FOLDER_FNS = [
  { file: 'newBro.js', name: 'traitDir', folder: '/sprites/traits/' },
];
/* Built addresses another card's file holds, listed so the count can only
   fall: each names its file (by its name: tests-by-system reads suites by
   system), its line's text and who holds it.  A row whose address went
   (moved to assetUrl) FAILS until it is struck from here. */
export const LEFT = [
  { file: 'entityRenderer.js', value: '/icons/ui/bar-hp.webp?v=', holder: 'card LOAD part 2 (HUD_BAR_VER)' },
  { file: 'entityRenderer.js', value: '/icons/ui/bar-mp.webp?v=', holder: 'card LOAD part 2 (HUD_BAR_VER)' },
  { file: 'entityRenderer.js', value: '/icons/ui/bar-stam.webp?v=', holder: 'card LOAD part 2 (HUD_BAR_VER)' },
  /* not a request: weaponDiscIcon reads the file's NAME off it for a key
     (data-ricon w-*), and an address with its version would change the key */
  { file: 'controlSkin.jsx', value: '/icons/items/', holder: 'not a request (a key name)' },
  /* the item icons' hand key ITEMS_V, kept for three lines only: two server
     suites read their TEXT (a server file is not this card's: a change there
     deploys the worker) */
  { file: 'InventoryPanel.jsx', value: '/icons/items/bow.webp', why: 'built', holder: 'server/test/owner-icons.test.mjs 8g reads the line' },
  { file: 'InventoryPanel.jsx', value: '/icons/items/', why: 'built', holder: 'server/test/bag-icons.test.mjs 5c reads the line' },
  { file: 'ItemDetailPopup.jsx', value: '/icons/items/bow.webp', why: 'built', holder: 'server/test/owner-icons.test.mjs 8g reads the line' },
  /* v2.3.6747 (card KEEP part 8): struck -- a hat's hair mask, at TRAIT_VER
     (entityRenderer.js _loadHairMaskDir), asks through traitUrl.js
     hairMaskUrl; server/test/loader-retries.test.mjs 5 runs that beside it. */
];

/* v2.3.6746 (card KEEP part 7): every folder the card keeps or will keep (its
   stop list, and the folders after it): the studios' slash-less addresses are
   counted under all of them, so a folder kept later never raises a count */
export const TOOL_FOLDERS = Object.freeze(['/sprites/', '/ui/', '/sfx/', '/icons/', '/world/objects/', '/world/shapes/', '/audio/', '/intro/', '/maps/']);

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};

/* ---- the parser ------------------------------------------------------------ */
let babel = null;
for (const pkg of ['package.json', 'server/package.json']) {
  if (babel) break;
  try { babel = createRequire(join(ROOT, pkg))('@babel/parser'); } catch { /* not here */ }
}
check('0: @babel/parser loads (root or server/)', !!babel, 'npm install in the root or in server/');
if (!babel) process.exit(1);
const parse = (code) => babel.parse(code, { sourceType: 'module', plugins: ['jsx'], errorRecovery: true });

const table = versionTable();
const folders = topFolders(table);
const versionOf = (a) => table.get(a) || null;

/* ---- 1. assetUrl, with a generated table beside it ------------------------- */
{
  const dir = mkdtempSync(join(tmpdir(), 'keep-sfx-'));
  try {
    copyFileSync(join(ROOT, 'src', 'game', 'assetUrl.js'), join(dir, 'assetUrl.js'));
    writeFileSync(join(dir, 'assetTable.js'), pageTableModule(pageTable(table)));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    const { assetUrl } = await import(pathToFileURL(join(dir, 'assetUrl.js')).href);
    const chime = versionOf('/sfx/ui/chime.mp3');
    const death = versionOf('/sfx/monster/Monster death-bony.mp3');
    const cases = [
      ['/sfx/ui/chime.mp3', `/sfx/ui/chime.mp3?v=${chime}`],
      ['/sfx/ui/chime.mp3?v=2', `/sfx/ui/chime.mp3?v=${chime}`],
      [`/sfx/ui/chime.mp3?v=${chime}`, `/sfx/ui/chime.mp3?v=${chime}`],
      ['/sfx/ui/chime.mp3?v=2?v=3', '/sfx/ui/chime.mp3?v=2?v=3'],
      ['/sfx/ui/chime.mp3?a=1', '/sfx/ui/chime.mp3?a=1'],
      ['/sfx/ui/chime.mp3#t', '/sfx/ui/chime.mp3#t'],
      ['/sfx/ui/not-a-file.mp3', '/sfx/ui/not-a-file.mp3'],
      ['//sfx/ui/chime.mp3', '//sfx/ui/chime.mp3'],
      ['/__proto__', '/__proto__'],
      ['/sfx/monster/Monster%20death-bony.mp3', `/sfx/monster/Monster%20death-bony.mp3?v=${death}`],
      ['/sfx/monster/Monster death-bony.mp3', `/sfx/monster/Monster death-bony.mp3?v=${death}`],
      ['/ui/cursor.png', '/ui/cursor.png'],      /* not a family of the page's table: the build's */
    ];
    const bad = cases.filter(([i, o]) => assetUrl(i) !== o).map(([i, o]) => [i, assetUrl(i), o]);
    check('1: assetUrl gives the table\'s version, replaces a hand v=, is idempotent, leaves the rest as written', !!chime && !!death && bad.length === 0, bad);
    check('1b: assetUrl of a non-string is itself', assetUrl(null) === null && assetUrl(undefined) === undefined);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
{
  /* the committed table is the empty one (node, npm run dev): every address as written */
  const { assetUrl } = await import(pathToFileURL(join(ROOT, 'src', 'game', 'assetUrl.js')).href);
  check('1c: with the committed (empty) table, assetUrl returns every address as written', assetUrl('/sfx/ui/chime.mp3') === '/sfx/ui/chime.mp3');
}

/* ---- 2. the build's table ----------------------------------------------------- */
{
  const plugins = keepVersions({ on: true });
  const tp = plugins.find((p) => p.name === 'keep-versions-table');
  const file = join(ROOT, 'src', 'game', 'assetTable.js');
  const out = tp && tp.load(file);
  const other = tp && tp.load(join(ROOT, 'src', 'game', 'assetUrl.js'));
  const rows = [];
  /* v2.3.6745: one string a folder (versions.mjs pageTableModule), read back to its rows */
  if (out) rows.push(...pageTableRows(out.code));
  const want = [...table.keys()].filter((a) => PAGE_FAMILIES.some((p) => a.startsWith(p)));
  const wrong = rows.filter(([a, v]) => createHash('sha256').update(readFileSync(join(ROOT, 'public', a))).digest('hex').slice(0, 10) !== v);
  check(`2: the build writes the page's table: every file of ${PAGE_FAMILIES.join(', ')} (${want.length}), each at its bytes' version, and nothing else`,
    !!out && other === null && rows.length === want.length && rows.every(([a]) => PAGE_FAMILIES.some((p) => a.startsWith(p))) && wrong.length === 0,
    { rows: rows.length, want: want.length, wrong: wrong.slice(0, 5) });
  check('2b: the page\'s table is small (under 0.3 MB of script: the card\'s line)', !!out && Buffer.byteLength(out.code) < 0.3 * 1024 * 1024, out && Buffer.byteLength(out.code));
  check('2c: PAGE_FAMILIES holds every family this suite keeps (a sub-folder by its folder\'s row: v2.3.6745)', FAMILIES.every((f) => PAGE_FAMILIES.some((p) => f.prefix.startsWith(p))), PAGE_FAMILIES);
  const committed = readFileSync(file, 'utf8');
  check('2d: the committed src/game/assetTable.js is the empty table (the build writes the real one)', /export default Object\.freeze\(Object\.create\(null\)\);\s*$/.test(committed) && !/"\/sfx\//.test(committed));
}

/* ---- 9. the real assetUrl over every row of the built table (v2.3.6746) ------- */
/* ═══ v2.3.6746: EVERY ROW, THROUGH THE CODE THE PAGE RUNS (card KEEP part 7, hole 2) ═══
   1 asks assetUrl for two sounds, and 2 reads the built table back with a copy
   of its lookup (versions.mjs pageTableRows): the purpose review of #2681 took
   the leading '/' off the lookup's key in assetUrl.js and all stayed green.
   Here src/game/assetUrl.js, byte for byte, sits beside the table the build
   writes (keepVersions.mjs's load, not pageTableModule called again), and is
   asked for EVERY file of the page's families as shipped.json lists them: each
   answer is the address with `?v=` and the first 10 characters of that row's
   sha256 (a hand `?v=` replaced the same way; a file with a space asked for
   written and encoded).  And a name the table does not hold, made by taking
   the first letter off a real one ('east.png' from 'southeast.png'), comes
   back as written: a lookup that finds a name inside another's is a wrong
   version, not a bare address, and only every row shows it. */
export async function rowFaults(urlSource, tableCode, rows = readRows()) {
  const dir = mkdtempSync(join(tmpdir(), 'keep-rows-'));
  try {
    writeFileSync(join(dir, 'assetUrl.js'), urlSource);
    writeFileSync(join(dir, 'assetTable.js'), tableCode);
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    const { assetUrl } = await import(pathToFileURL(join(dir, 'assetUrl.js')).href);
    const faults = [];
    const shipped = new Set();
    const want = [];
    for (const r of rows) {
      const a = addressOf(r.path), v = versionOfHash(r.sha256);
      if (!a || !v || !PAGE_FAMILIES.some((p) => a.startsWith(p))) continue;
      shipped.add(a);
      want.push([a, v]);
    }
    for (const [a, v] of want) {
      const asks = [[a, a], [a + '?v=2.3.1', a]];
      const enc = encodeURI(a);
      if (enc !== a) asks.push([enc, enc]);
      for (const [ask, base] of asks) {
        const got = assetUrl(ask);
        if (got !== base + '?v=' + v) faults.push({ ask, got, want: base + '?v=' + v });
      }
      const cut = a.lastIndexOf('/') + 1;
      const shorter = a.slice(0, cut) + a.slice(cut + 1);
      if (a.length - cut > 2 && !shipped.has(shorter) && assetUrl(shorter) !== shorter) faults.push({ ask: shorter, got: assetUrl(shorter), want: shorter });
    }
    return { rows: want.length, faults };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
{
  const tp = keepVersions({ on: true }).find((p) => p.name === 'keep-versions-table');
  const out = tp && tp.load(join(ROOT, 'src', 'game', 'assetTable.js'));
  const urlSrc = readFileSync(join(ROOT, 'src', 'game', 'assetUrl.js'), 'utf8');
  const r = out ? await rowFaults(urlSrc, out.code) : { rows: 0, faults: ['no table'] };
  check(`9: the real assetUrl, beside the table the build writes, gives every file of ${PAGE_FAMILIES.join(', ')} (${r.rows}) shipped.json's version, and a name it does not hold as written`,
    r.rows > 1000 && r.faults.length === 0, { faults: r.faults.length, first: r.faults.slice(0, 4) });
  /* the plants: the review's, and its kin, each in the real file's text */
  const plants = [
    ['the review\'s: the lookup\'s key loses its leading \'/\'', "const key = '/' + address.slice(cut) + '/';", "const key = address.slice(cut) + '/';"],
    ['the folder looked up without its leading \'/\'', 'const files = TABLE[address.slice(0, cut)];', 'const files = TABLE[address.slice(1, cut)];'],
    ['the version read one character late', 'files.substr(i + key.length, 10)', 'files.substr(i + key.length + 1, 10)'],
    ['a hand v= kept, not replaced', "return i >= 0 ? base + '?v='", "return i >= 0 ? path + '?v='"],
  ];
  for (const [name, from, to] of plants) {
    const p = out && urlSrc.includes(from) ? await rowFaults(urlSrc.replace(from, to), out.code) : null;
    check(`9 plant: ${name} -> red`, !!p && p.faults.length > 0, p ? p.faults.length : 'the line is not in assetUrl.js: mend the plant');
  }
  /* and the table's: a folder's key written without its '/', one file's version wrong */
  if (out) {
    const lost = out.code.replace(/^"\/sprites\/traits\/headwear\//m, '"sprites/traits/headwear/');
    const p1 = await rowFaults(urlSrc, lost);
    check('9 plant: the built table writes one folder\'s key without its leading \'/\' -> red', lost !== out.code && p1.faults.length > 0, p1.faults.length);
    const wrong = out.code.replace(/(\/[^/"]+\/)([0-9a-f]{10})/, (m, n, v) => n + (v[0] === '0' ? '1' : '0') + v.slice(1));
    const p2 = await rowFaults(urlSrc, wrong);
    check('9 plant: one file\'s version wrong in the built table -> red', wrong !== out.code && p2.faults.length > 0, p2.faults.length);
  }
}

/* ---- 3 and 4: the source's /sfx strings --------------------------------------- */
const stringOf = (n) => {
  if (!n) return null;
  if (n.type === 'StringLiteral' || (n.type === 'Literal' && typeof n.value === 'string')) return n.value;
  if (n.type === 'TemplateLiteral' && n.expressions.length === 0) return n.quasis.map((q) => q.value.cooked).join('');
  return null;
};
const calleeName = (c) => (c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed && c.property ? c.property.name : null);
/* the address the outermost '+' or template around `node` builds */
function builtTop(path) {
  let i = path.length - 1;
  let top = path[i];
  if (top.type === 'TemplateLiteral' && top.expressions.length) { /* it is built itself */ }
  while (i > 0 && path[i - 1].type === 'BinaryExpression' && path[i - 1].operator === '+') { i--; top = path[i]; }
  return { top, i };
}
/* the doors: assetUrl(address), and BT_AUDIO.loadSample(key, address), which
   calls it.  v2.3.6743: an address handed through `a || b` or `c ? a : b` (or
   parentheses) to a door is the door's too. */
function wrapped(path, i) {
  let node = path[i], k = i - 1;
  while (k >= 0 && (path[k].type === 'LogicalExpression' || path[k].type === 'ParenthesizedExpression'
    || (path[k].type === 'ConditionalExpression' && path[k].test !== node))) { node = path[k]; k--; }
  const parent = path[k];
  if (!parent || parent.type !== 'CallExpression') return false;
  const name = calleeName(parent.callee);
  return (name === 'assetUrl' && parent.arguments[0] === node) || (name === 'loadSample' && parent.arguments[1] === node)
    || (_localDoors.has(name) && parent.callee.type === 'Identifier' && parent.arguments[0] === node);
}
/* ═══ v2.3.6745: A LOCAL DOOR (card KEEP part 6) ═══
   A function of the file whose one parameter goes straight to assetUrl and
   nowhere else (the colour catalogs' `const loadImg = (url) =>
   loadTraitImg(assetUrl(url))`: a server suite runs their builds with its
   own loadImg, so the door is the loader, not each address).  An address
   built as its first argument is the door's.  Read from the tree, per file. */
let _localDoors = new Set();
function localDoorsOf(ast) {
  const out = new Set();
  (function walk(n) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclarator' && n.id && n.id.type === 'Identifier' && n.init
      && (n.init.type === 'ArrowFunctionExpression' || n.init.type === 'FunctionExpression')
      && n.init.params.length === 1 && n.init.params[0].type === 'Identifier') {
      const p = n.init.params[0].name;
      let inDoor = 0, bare = 0;
      (function w2(m, parent) {
        if (!m || typeof m.type !== 'string') return;
        if (m.type === 'Identifier' && m.name === p && m !== n.init.params[0]) {
          if (parent && parent.type === 'CallExpression' && calleeName(parent.callee) === 'assetUrl' && parent.arguments[0] === m) inDoor++;
          else bare++;
        }
        for (const k of Object.keys(m)) { if (k === 'loc') continue; const v = m[k]; if (Array.isArray(v)) v.forEach((c) => w2(c, m)); else if (v && typeof v.type === 'string') w2(v, m); }
      })(n.init.body, null);
      if (inDoor > 0 && bare === 0) out.add(n.id.name);
    }
    for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v); }
  })(ast.program || ast);
  return out;
}
/* v2.3.6743: a const bound to a family's folder ('/icons/ui/points/'), in
   the file or imported from a file of src/: an address built on it is built
   on that folder (`${POINTS_ART_DIR}gold-1.png?v=${POINTS_ART_V}`). */
const constCache = new Map();
function constsOf(file, code, starts) {
  const ast = parse(code);
  const own = new Map(), imported = new Map();
  for (const st of (ast.program || ast).body) {
    const decl = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
    if (decl && decl.type === 'VariableDeclaration' && decl.kind === 'const') {
      for (const d of decl.declarations) {
        const v = d.id && d.id.type === 'Identifier' ? stringOf(d.init) : null;
        if (starts(v)) own.set(d.id.name, v);
      }
    }
    if (st.type === 'ImportDeclaration' && file && typeof st.source.value === 'string') {
      const src = st.source.value;
      const to = src.startsWith('@/') ? join(ROOT, 'src', src.slice(2)) : src.startsWith('.') ? join(file, '..', src) : null;
      if (!to || !existsSync(to)) continue;
      for (const sp of st.specifiers) if (sp.type === 'ImportSpecifier') imported.set(sp.local.name, [to, sp.imported.name || sp.imported.value]);
    }
  }
  /* local consts inside functions too (HeroExpanded's BADGE) */
  (function walkInner(n) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclaration' && n.kind === 'const') for (const d of n.declarations) {
      const v = d.id && d.id.type === 'Identifier' ? stringOf(d.init) : null;
      if (starts(v) && !own.has(d.id.name)) own.set(d.id.name, v);
    }
    for (const k of Object.keys(n)) {
      if (k === 'loc') continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach(walkInner); else if (v && typeof v.type === 'string') walkInner(v);
    }
  })(ast.program || ast);
  for (const [local, [to, name]] of imported) {
    if (!constCache.has(to)) { constCache.set(to, null); constCache.set(to, constsOf(null, readFileSync(to, 'utf8'), starts).own); }
    const v = constCache.get(to) && constCache.get(to).get(name);
    if (v) own.set(local, v);
  }
  return { own };
}
/* ═══ v2.3.6746: AN ADDRESS WITH NO LEADING SLASH, AND ONE BUILT ABOVE A FAMILY (card KEEP part 7) ═══
   The purpose review of #2681 planted 'sprites/traits/..' (no '/') and the
   guard read nothing: its prefixes all begin with '/'.  `slashless` is the
   family address a string asks for once its './' or '../' parts and its
   missing '/' are read as the page's own root, or null. */
export function slashless(s, starts) {
  if (typeof s !== 'string' || s[0] === '/' || !s) return null;
  const abs = '/' + s.replace(/^(?:\.\.?\/)+/, '');
  return starts(abs) ? abs : null;
}
/* a string handed to a text test (url.includes('sfx/'), a.startsWith(..)),
   an import() of a module, or new URL(x, import.meta.url): no request */
const TEXT_TESTS = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'replace', 'replaceAll', 'split', 'match', 'test', 'search']);
function asText(path) {
  for (let k = path.length - 2; k >= 0; k--) {
    const p = path[k];
    if (p.type === 'ImportExpression' || (p.type === 'CallExpression' && p.callee.type === 'Import')) return true;
    if (p.type === 'CallExpression') return TEXT_TESTS.has(calleeName(p.callee));
    if (p.type !== 'BinaryExpression' && p.type !== 'TemplateLiteral' && p.type !== 'ParenthesizedExpression') return false;
  }
  return false;
}
/* the start of a family's folder, a whole folder at least ('/sprites/' or
   '/sprites/tr' over '/sprites/traits/'), never the root alone: an address
   built on it can name a family's file */
export function aboveFamily(s, prefixes) {
  return typeof s === 'string' && /^\/[^/]+\//.test(s) && prefixes.some((p) => p !== s && p.startsWith(s));
}

/** Every /sfx address in `code` that would reach the page without its
 *  version: [{ line, why, value }] */
export function holes(code, alike, prefixes = FAMILIES.map((f) => f.prefix), file = null) {
  const ast = parse(code);
  const found = [];
  const starts = (s) => typeof s === 'string' && prefixes.some((p) => s.startsWith(p));
  const named = constsOf(file, code, starts).own;
  _localDoors = localDoorsOf(ast);   /* v2.3.6745 */
  /* v2.3.6745: the folder functions bound here (imported from their file, or
     declared in it: a plant, file null, declares its own) */
  const base = file ? file.split(/[\\/]/).pop() : null;
  const folderFns = new Map(), ownFolderFns = new Set();
  for (const st of (ast.program || ast).body) {
    if (st.type === 'ImportDeclaration' && typeof st.source.value === 'string') {
      for (const r of FOLDER_FNS) if (st.source.value.endsWith('/' + r.file)) {
        for (const sp of st.specifiers) if (sp.type === 'ImportSpecifier' && (sp.imported.name || sp.imported.value) === r.name && starts(r.folder)) folderFns.set(sp.local.name, r.folder);
      }
    }
    const decl = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
    if (decl && decl.type === 'VariableDeclaration') for (const d of decl.declarations) {
      const r = FOLDER_FNS.find((x) => d.id && d.id.name === x.name && (!base || base === x.file));
      if (r && starts(r.folder)) { folderFns.set(r.name, r.folder); ownFolderFns.add(d); }
    }
  }
  const folderCall = (n) => !!n && n.type === 'CallExpression' && n.callee.type === 'Identifier' && folderFns.has(n.callee.name);
  /* the text of a built address's written parts (its hand key, if any, is in them) */
  const partsOf = (n) => n.type === 'TemplateLiteral' ? n.quasis.map((q) => q.value.cooked).join('\u0000')
    : n.type === 'BinaryExpression' ? partsOf(n.left) + '\u0000' + partsOf(n.right) : (stringOf(n) || '');
  (function walk(node, path) {
    if (!node || typeof node.type !== 'string') return;
    if (ownFolderFns.has(node)) return;   /* v2.3.6745: a folder function's own body: a folder, no file (3-4 F) */
    path.push(node);
    const parent = path[path.length - 2];
    let s = stringOf(node);
    const isTpl = node.type === 'TemplateLiteral' && node.expressions.length > 0;
    if (isTpl) s = node.quasis[0].value.cooked;
    /* `${DIR}x.png` and DIR + 'x.png', DIR a const on the folder */
    if (isTpl && s === '' && node.expressions[0].type === 'Identifier' && named.has(node.expressions[0].name)) s = named.get(node.expressions[0].name);
    const namedRef = node.type === 'Identifier' && named.has(node.name) && parent && parent.type === 'BinaryExpression' && parent.operator === '+' && parent.left === node;
    if (namedRef) s = named.get(node.name);
    /* v2.3.6745: `${traitDir(c, i)}/x.png` and traitDir(c, i) + '/x.png' */
    if (isTpl && s === '' && folderCall(node.expressions[0])) s = folderFns.get(node.expressions[0].callee.name);
    const fnRef = folderCall(node) && parent && parent.type === 'BinaryExpression' && parent.operator === '+' && parent.left === node;
    if (fnRef) s = folderFns.get(node.callee.name);
    if (folderCall(node) && !fnRef && !(parent && parent.type === 'TemplateLiteral' && parent.expressions[0] === node && parent.quasis[0].value.cooked === '')) {
      found.push({ line: node.loc ? node.loc.start.line : 0, why: 'folder', value: folderFns.get(node.callee.name) });
    }
    const skip = parent && ((parent.type === 'ObjectProperty' || parent.type === 'Property') && parent.key === node && !parent.computed
      || parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportAllDeclaration');
    /* v2.3.6746 (card KEEP part 7, hole 3): AN ADDRESS WITHOUT ITS LEADING
       SLASH ('sfx/ui/x.mp3', '../sprites/traits/hair/..'): the page is at '/',
       so it asks for the same file, and neither the build (it stamps only a
       whole '/..' address) nor assetUrl (it returns it as written) gives it
       its version.  A fail wherever it sits, a door's argument included. */
    const rel = slashless(s, starts);
    if (rel && !skip && !asText(path)) found.push({ line: node.loc ? node.loc.start.line : 0, why: 'slashless', value: s });
    /* ...and a family's folder later in a template (`${BASE_URL}sfx/..`,
       `${location.origin}/sfx/..`): the same request, built */
    if (isTpl && !skip && !asText(path)) {
      for (const q of node.quasis.slice(1)) {
        const qs = q.value.cooked;
        if (slashless(qs, starts)) found.push({ line: q.loc ? q.loc.start.line : 0, why: 'slashless', value: qs });
        else if (starts(qs) && !wrapped(path, builtTop(path).i)) found.push({ line: q.loc ? q.loc.start.line : 0, why: 'built', value: qs });
      }
    }
    /* v2.3.6746 (hole 1): an address BUILT on a folder above a family's
       ('/sprites/' + kind + ..., `/sprites/${kind}/..`) can name a file of a
       kept folder: it goes through a door like a family's own */
    if (isTpl || (parent && parent.type === 'BinaryExpression' && parent.operator === '+' && parent.left === node && stringOf(node) != null)) {
      if (!starts(s) && aboveFamily(s, prefixes) && !skip) {
        const { i } = builtTop(path);
        if (!wrapped(path, i)) found.push({ line: node.loc ? node.loc.start.line : 0, why: 'above', value: s });
      }
    }
    if (starts(s) && !skip) {
      const { top, i } = builtTop(path);
      const built = isTpl || top !== node;
      const line = node.loc ? node.loc.start.line : 0;
      /* v2.3.6743: a hand key built in ('x.webp?v=' + K, `x.webp${V}` where V is
         '?v=..', or '?v=1?v=2' handed to the door): two `v=` once the table's
         is added, or a key kept by hand */
      const text = built ? partsOf(top) : s;
      const vs = (text.match(/[?&]v=/g) || []).length;
      if (wrapped(path, built ? i : path.length - 1)) {
        if (vs > 1) found.push({ line, why: 'twice', value: s });
      }
      else if (namedRef && !built) { /* DIR alone, no address */ }
      else if (built) found.push({ line, why: vs ? 'hand' : 'built', value: s });
      else {
        const r = stampValue(s, versionOf, folders, alike);
        if (r && r.left) found.push({ line, why: r.left, value: s });
        else if (!r && !readAddress(s) && /^\/[^/]+\/\S.*\.[A-Za-z0-9]{2,5}(?:\?.*)?$/s.test(s)) found.push({ line, why: 'unreadable', value: s });
      }
    }
    for (const k of Object.keys(node)) {
      if (k === 'loc' || k === 'start' || k === 'end' || k === 'extra' || k === 'leadingComments' || k === 'trailingComments' || k === 'innerComments') continue;
      const v = node[k];
      if (Array.isArray(v)) for (const c of v) walk(c, path);
      else if (v && typeof v.type === 'string') walk(v, path);
    }
    path.pop();
  })(ast.program || ast, []);
  return found;
}
const alikeOf = (code) => unstampable(code, parse(code), versionOf, folders);

{
  const P = (code, extraAlike = '') => holes(code, new Set([...alikeOf(code), ...(extraAlike ? alikeOf(extraAlike) : [])]));
  const plants = [
    ['3a: a bare literal with a space in it (the build cannot read it whole)', "const u = '/sfx/monster/Monster death-bony.mp3';", 'unreadable'],
    ['3b: a literal naming no file of the table', "const u = '/sfx/ui/not-a-file.mp3';", 'no-file'],
    ['3c: a literal whose query is not one v=', "const u = '/sfx/ui/chime.mp3?a=1';", 'query'],
    ['3d: a literal compared somewhere (stamped nowhere)', "const u = '/sfx/ui/chime.mp3'; if (x === '/sfx/ui/chime.mp3') y();", 'alike'],
    ['4a: a built address (+)', "B.play('/sfx/ui/' + n + '.mp3');", 'built'],
    ['4b: a built address (a template)', 'fetch(`/sfx/${g}/${n}.mp3`);', 'built'],
    ['4c: a built address held in a variable first', "const base = '/sfx/voice/' + who; B.loadSample(k, base);", 'built'],
    /* v2.3.6743: the icons' */
    ['3e: a bare /icons literal (a space: the build cannot read it whole)', "const u = '/icons/items/fish trout.webp';", 'unreadable'],
    ['3f: an /icons literal compared somewhere (stamped nowhere)', "const u = '/icons/items/bow.webp'; if (x === '/icons/items/bow.webp') y();", 'alike'],
    ['4d: a built /icons address that skips assetUrl', "img.src = '/icons/items/' + k + '.webp';", 'built'],
    ['4e: a built /icons address on a folder const', "const DIR = '/icons/ui/points/'; const u = `${DIR}gold-${d}.png`;", 'built'],
    ['4f: a hand ?v= built onto an /icons address', "const u = '/icons/items/' + k + '.webp?v=' + ICON_V;", 'hand'],
    ['4g: a hand ?v= in a template on an /icons address', "const u = `/icons/shards/${k}.webp?v=2.3.4222`;", 'hand'],
    ['4h: two v= handed to assetUrl', "const u = assetUrl('/icons/items/' + k + '.webp?v=2?v=' + K);", 'twice'],
    /* v2.3.6744: the objects' */
    ['3g: a /world/objects literal naming no file of the table', "const u = '/world/objects/not-a-sheet.json';", 'no-file'],
    ['4i: a built /world/objects sheet on its folder const, no assetUrl', "const BASE = '/world/objects/'; const u = BASE + a.sheet;", 'built'],
    ['4j: the farm\'s copy built with its own query, no assetUrl', "const u = '/world/objects/' + a + '.json?farm=1';", 'built'],
    ['4k: the manifest at a fresh address built in src/', "fetch('/world/objects/manifest.json?t=' + Date.now());", 'built'],
    /* v2.3.6745: the head pieces' */
    ['4l: a head piece built with its hand key (TRAIT_VER), no assetUrl', "loadImg(`/sprites/traits/headwear/${hatId}/${dir}.png?v=${TRAIT_VER}`);", 'hand'],
    ['4m: a cape still built bare, no assetUrl', "files[k] = `/sprites/traits/cape/${id}/${d}.png`;", 'built'],
    ['4n: a head piece built on traitDir, no assetUrl', "import { traitDir } from '../newBro.js'; fetch(`${traitDir(c, i)}/meta.json`);", 'built'],
    ['4o: traitDir(..) + a file, no assetUrl', "import { traitDir } from './newBro.js'; const u = traitDir(c, i) + '/east.png';", 'built'],
    ['4p: a folder from traitDir kept first (out of sight)', "import { traitDir } from './newBro.js'; const d = traitDir(c, i); fetch(assetUrl(d + '/meta.json'));", 'folder'],
    ['4q: the thumbnails at package.json\'s number (BUILD_INFO.version)', "img.src = '/sprites/traits/' + cat + '/' + id + '/thumb.png?v=' + BUILD_INFO.version;", 'hand'],
    ['4r: the species\' address with its hand key, handed to assetUrl with a second', "const u = assetUrl(`/sprites/traits/species/${id}/${p}?v=${SPECIES_ART_VER}?v=2`);", 'twice'],
    ['4t: a loader that is no door (its argument not handed to assetUrl)', "const loadImg = (url) => loadTraitImg(url); loadImg(`/sprites/traits/hair/${h}/${d}.png`);", 'built'],
    /* v2.3.6746 (card KEEP part 7): hole 3, an address without its leading '/' (the page is at '/': the same file) */
    ['3h: a slash-less /sfx address', "const u = 'sfx/ui/chime.mp3';", 'slashless'],
    ['3i: a slash-less head piece with ../, handed to assetUrl (which returns it as written)', "loadImg(assetUrl(`../sprites/traits/hair/${h}/east.png`));", 'slashless'],
    ['3j: the dev tool\'s folder, written in src/', "const dir = '../../sprites/traits/hair/wavy/'; img.src = dir + 'east.png';", 'slashless'],
    ['3k: ./icons built on', "img.src = './icons/items/' + k + '.webp';", 'slashless'],
    ['3l: the page\'s base joined on (BASE_URL is \'/\')', "a.src = import.meta.env.BASE_URL + 'sfx/ui/chime.mp3';", 'slashless'],
    ['3m: the page\'s base in a template', 'a.src = `${import.meta.env.BASE_URL}sfx/ui/${n}.mp3`;', 'slashless'],
    ['3n: the site\'s origin in a template', 'fetch(`${location.origin}/sprites/traits/hair/${h}/meta.json`);', 'built'],
    /* hole 1's kin: an address built on a folder above a family's */
    ['4v: an address built above a family (\'/sprites/\' + kind)', "img.src = '/sprites/' + kind + '/' + id + '/east.png';", 'above'],
    ['4w: a template above a family (`/world/${f}/..`)', 'fetch(`/world/${f}/manifest.json`);', 'above'],
    ['4x: a template on part of a family\'s folder (`/sprites/tr${x}`)', 'fetch(`/sprites/tr${x}/hair/a/east.png`);', 'above'],
    ['4u: a door that also uses its argument bare', "const loadImg = (url) => (url.length ? loadTraitImg(assetUrl(url)) : fetch(url)); loadImg(`/sprites/traits/hair/${h}/${d}.png`);", 'built'],
  ];
  for (const [name, code, why] of plants) {
    const h = P(code);
    check(`${name} -> red (${why})`, h.some((x) => x.why === why), h);
  }
  {
    /* v2.3.6745: a folder function is one only in its own file: declared again elsewhere, its body is an address built bare */
    const code = 'const traitDir = (c, i) => `/sprites/traits/${c}/${i}`; const u = assetUrl(`${traitDir(c, i)}/x.png`);';
    const h = holes(code, new Set(), undefined, join(ROOT, 'src', 'rendering', 'other.js'));
    check('4s: traitDir declared again outside newBro.js -> red (built)', h.some((x) => x.why === 'built'), h);
  }
  const clean = [
    "const u = '/sfx/ui/chime.mp3';",
    "const u = '/sfx/ui/chime.mp3?v=2';",
    "const u = '/sfx/monster/Monster%20death-bony.mp3';",
    "const u = assetUrl('/sfx/ui/' + n + '.mp3');",
    'const u = assetUrl(`/sfx/${g}/${n}.mp3`);',
    "B.loadSample(k, '/sfx/ui/' + n + '.mp3');",
    "const u = assetUrl('/sfx/monster/Monster death-bony.mp3');",
    "// '/sfx/x y.mp3' + n\nconst t = 'Plays /sfx/ui/chime.mp3 now';",
    "if (url.startsWith('/sfx/')) y();",
    "const M = { '/sfx/ui/chime.mp3': 1 };",
    "const u = assetUrl(cond ? '/icons/items/' + k + '.webp' : null);",
    "const u = assetUrl(SRC[k] || ('/icons/popups/' + k + '.webp'));",
    "const u = assetUrl('/icons/achievements/' + id + '.webp?v=' + K);",
    "const DIR = '/icons/ui/points/'; const u = assetUrl(`${DIR}gold-${d}.png?v=${V}`); const d2 = DIR;",
    "const u = '/icons/items/bow.webp?v=2.3.4222';",
    "const BASE = '/world/objects/'; const s = assetUrl(BASE + a.sheet); const i = assetUrl(BASE + (a.image || a.sheet.replace(/\\.json$/, '.png')));",
    "const OBJ_BASE = '/world/objects/'; const u = farmCopy(assetUrl(OBJ_BASE + a + '.json'));",
    "w.postMessage({ type: 'objects', manifest: assetUrl('/world/objects/manifest.json') });",
    /* v2.3.6745: the head pieces' */
    "loadImg(assetUrl(`/sprites/traits/headwear/${hatId}/${dir}.png`));",
    "import { traitDir } from '../newBro.js'; fetch(withBust(assetUrl(`${traitDir(c, i)}/meta.json`), bust));",
    "import { traitDir } from './newBro.js'; const u = assetUrl(traitDir(c, i) + '/east.png');",
    "function _url(id, p, r) { const u = assetUrl(`/sprites/traits/species/${id}/${p}`); return r ? u + '&g=' + r : u; }",
    "const u = '/sprites/traits/cape/crimson/east.png';",
    "const loadImg = (url) => loadTraitImg(assetUrl(url)); loadImg(`/sprites/traits/hair/${h}/${d}.png`);",
    /* v2.3.6746: a text test, a module, an address above a family through the door, a folder beside one */
    "if (url.includes('sfx/ui/')) y();",
    "const k = name.replace('sprites/traits/', '');",
    "const m = await import('../sfx/x.js');",
    "const u = assetUrl('/sprites/' + kind + '/' + id + '/east.png');",
    "const u = '/sprites/player/' + id + '.png';",
    'const u = `/world/ground/${t}.png`;',
    "const t = 'the sfx folder';",
  ];
  const noisy = clean.map((c) => [c, P(c)]).filter(([, h]) => h.length);
  check('3-4 clean: a stamped literal, assetUrl or loadSample around a built one, a comment, a sentence, a prefix test, a key: none flagged', noisy.length === 0, noisy);
}

/* ---- the real source ----------------------------------------------------------- */
const files = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(?:js|jsx|mjs)$/.test(e.name)) files.push(full);
  }
})(join(ROOT, 'src'));
const texts = new Map();
const allText = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));
/* v2.3.6746 (card KEEP part 7): a file is read when it names a family's
   folder with or without its leading '/' ('sfx/', hole 3), or a folder above
   one ('/sprites/', hole 1) */
const readWhen = [...new Set(FAMILIES.flatMap((x) => [x.prefix.slice(1), ...x.prefix.split('/').slice(1, -2).map((_, k, a) => '/' + a.slice(0, k + 1).join('/') + '/')]))];
for (const [f, t] of allText) if (readWhen.some((w) => t.includes(w))) texts.set(f, t);
/* v2.3.6743: and a file that imports a folder const of one of them
   (xpBarArt.js's POINTS_ART_DIR, from data/pointsHeadArt.js) */
const exportedDirs = new Set();
for (const t of texts.values()) for (const m of t.matchAll(/export const ([A-Za-z_$][\w$]*) = ['`](\/[^'`]*\/)['`]/g)) {
  if (FAMILIES.some((x) => m[2].startsWith(x.prefix))) exportedDirs.add(m[1]);
}
for (const [f, t] of allText) if (!texts.has(f) && [...exportedDirs].some((n) => new RegExp('\\b' + n + '\\b').test(t))) texts.set(f, t);
const alike = new Set();
for (const t of texts.values()) for (const a of alikeOf(t)) alike.add(a);
const real = [];
for (const [f, t] of texts) for (const h of holes(t, alike, undefined, f)) real.push({ file: relative(ROOT, f).split(sep).join('/'), ...h });
const leftIs = (l, h) => (h.file === l.file || h.file.endsWith('/' + l.file)) && l.value === h.value && (!l.why || l.why === h.why);
const isLeft = (h) => LEFT.some((l) => leftIs(l, h));
const open_ = real.filter((h) => !isLeft(h));
if (process.env.KEEP_HOLES) for (const h of open_) console.log('hole', h.file + ':' + h.line, h.why, h.value);   /* the whole list, for the session moving a family */
const stale = LEFT.filter((l) => !real.some((h) => leftIs(l, h)));
check(`3-4 real: every ${FAMILIES.map((x) => x.folder).join(' and ')} address in src/ (${texts.size} files) reaches the page with its version, but the ${LEFT.length} LEFT rows`, open_.length === 0, open_);
check('3-4 LEFT only falls: every row still names a built address in its file (strike a row once its address moved)', stale.length === 0, stale);
{
  /* the break proof on the real code: the space put back in the death cut */
  const gd = join(ROOT, 'src', 'data', 'gameDisplay.js');
  const t = texts.get(gd) || '';
  const back = t.replace("'/sfx/monster/Monster%20death-bony.mp3'", "'/sfx/monster/Monster death-bony.mp3'");
  check('3 break proof: gameDisplay.js with the space put back in Monster death-bony.mp3 -> red', back !== t && holes(back, alike).some((h) => h.why === 'unreadable'));
  const door = /BT_AUDIO\.loadSample = function \(key, url\) \{[\s\S]{0,2000}?var tag = \(url = assetUrl\(url\)\) \+/;
  check('4 door: BT_AUDIO.loadSample gives a built address its version before its tag and its fetch (var tag = (url = assetUrl(url)) + ...)',
    door.test(t) && !door.test(t.replace('(url = assetUrl(url))', 'url')));
}

{
  /* v2.3.6743: the icons' break proofs on the real code: the bag's cape icon
     built again without assetUrl, and the shard icon's hand key put back in
     its own file; and the 256-colour twins' door (p256.js p256Twin) */
  const inv = join(ROOT, 'src', 'ui', 'mobile', 'dash', 'InventoryPanel.jsx');
  const t = allText.get(inv) || '';
  const cape = "return assetUrl(`/icons/items/${k.replace('cape_', 'cape-')}.webp`);";
  const back = t.replace(cape, "return `/icons/items/${k.replace('cape_', 'cape-')}.webp`;");
  check('4 break proof (icons): InventoryPanel.jsx\'s cape icon built without assetUrl -> red', t.includes(cape) && holes(back, alike, undefined, inv).some((h) => h.why === 'built' && h.value === '/icons/items/'));
  const sh = join(ROOT, 'src', 'data', 'shards.js');
  const st = allText.get(sh) || '';
  const shard = 'assetUrl(`/icons/shards/${shardKey}.webp`)';
  check('4 break proof (icons): shards.js\'s icon with its hand key back and no assetUrl -> red (hand)',
    st.includes(shard) && holes(st.replace(shard, '`/icons/shards/${shardKey}.webp?v=2.3.4222`'), alike, undefined, sh).some((h) => h.why === 'hand'));
  const p = readFileSync(join(ROOT, 'src', 'rendering', 'p256.js'), 'utf8');
  /* v2.3.6745: and the head pieces' twins (the hats' hair masks), a retry's bust kept on the twin's own version */
  const door = /if \(e\.twin\.startsWith\('\/icons\/'\) \|\| e\.twin\.startsWith\('\/sprites\/traits\/'\)\) \{\s*const own = assetUrl\(e\.twin\.split\('\?'\)\[0\]\);\s*if \(own\.indexOf\('\?'\) >= 0\) return own \+ bustsOf\(url\);/;
  check('4 door (icons): p256Twin asks for an /icons twin at its own version (assetUrl), not its original\'s query joined on', door.test(p) && !door.test(p.replace("assetUrl(e.twin.split('?')[0])", "e.twin.split('?')[0]")));
  check('7 door (traits): p256Twin asks for a /sprites/traits twin at its own version too (the hats\' hair masks: census traits-hairmasks-twins)',
    door.test(p) && !door.test(p.replace(" || e.twin.startsWith('/sprites/traits/')", '')));
  /* the bust kept: bustsOf, read from the file and run */
  const qo = /function queryOf\(url\) \{[\s\S]*?\n\}/.exec(p), bo = /function bustsOf\(url\) \{[\s\S]*?\n\}/.exec(p);
  let busts = null;
  try { busts = new Function(`${qo[0]}\n${bo[0]}\nreturn bustsOf;`)(); } catch { busts = null; }
  const bc = busts ? [['/x.png?v=0123456789&g=2', '&g=2'], ['/x.png?v=0123456789', ''], ['/x.png', ''], ['/x.png?v=1&r=1&g=3', '&r=1&g=3'], ['/x.png?v=a?v=b', '']].filter(([i, o]) => busts(i) !== o) : ['no bustsOf'];
  check('7 door (traits): bustsOf keeps a later round\'s bust and drops every v= (the twin\'s own is the version)', bc.length === 0, bc);
}

/* ---- 7. the head pieces: the real loaders, each address at its version (v2.3.6745) ---- */
{
  /* a file by its NAME, found among src/'s (tests-by-system: a suite never names a big file by its path) */
  const at = (name) => files.find((f) => f.endsWith(sep + name)) || join(ROOT, 'src', name);
  const rd = (name) => allText.get(at(name)) || '';
  const proofs = [
    /* [file, its door's text, the door undone, the hole it must be] */
    ['hatColorCatalog.js', 'const loadImg = (url) => loadTraitImg(assetUrl(url));', 'const loadImg = (url) => loadTraitImg(url);', 'built'],
    ['eyeStyleColorCatalog.js', "loadImg(`/sprites/traits/eyestyle/${id}/${dir}.png`)", "loadTraitImg(`/sprites/traits/eyestyle/${id}/${dir}.png`)", 'built'],
    ['hairColorCatalog.js', "loadImg(`/sprites/traits/hair/${hairId}/${dir}.png`)", "loadTraitImg(`/sprites/traits/hair/${hairId}/${dir}.png?v=${TRAIT_VER}`)", 'hand'],
    ['entityRenderer.js', "loadCroppedStrip(traitFileUrl(category, id, `${dir}.png`, (attempt > 0 ? `&r=${attempt}` : '') + (round > 0 ? `&g=${round}` : ''))", "loadCroppedStrip(`/sprites/traits/${category}/${id}/${dir}.png?v=${TRAIT_VER}`", 'hand'],
    ['traitUrl.js', "withBust(assetUrl(`${traitDir(category, id)}/${file}`), bust)", "withBust(`${traitDir(category, id)}/${file}`, bust)", 'built'],
    ['entityRenderer.js', "fetch(traitFileUrl(category, id, 'meta.json', (attempt > 0 ? `&r=${attempt}` : '') + (round > 0 ? `&g=${round}` : ''))", "fetch(`/sprites/traits/${category}/${id}/meta.json?v=${TRAIT_VER}`", 'hand'],
    ['characterPortrait.js', "fetch(assetUrl(`${traitDir(cat, id)}/meta.json`))", "fetch(`${traitDir(cat, id)}/meta.json`)", 'built'],
    ['characterPortrait.js', "loadImage(assetUrl(`/sprites/traits/cape/${_capeId}/${DIR}.png`))", "loadImage(`/sprites/traits/cape/${_capeId}/${DIR}.png?v=${CAPE_ART_VER}`)", 'hand'],
    ['capeSprites.js', "assetUrl(`/sprites/traits/cape/${id}/hood/${d}.png`)", "`/sprites/traits/cape/${id}/hood/${d}.png`", 'built'],
    ['speciesArt.js', "assetUrl(`/sprites/traits/species/${id}/${path}`)", "`/sprites/traits/species/${id}/${path}?v=2.3.3603`", 'hand'],
    ['traitThumbs.js', "assetUrl('/sprites/traits/' + cat + '/' + paintedTraitId(cat, opt.id, NEWBRO) + '/thumb-sw.png')", "'/sprites/traits/' + cat + '/' + paintedTraitId(cat, opt.id, NEWBRO) + '/thumb-sw.png?v=' + BUILD_INFO.version", 'hand'],
    /* the creator's tiles (the orchestrator allowed these two functions of BroTown.jsx, card LOAD's file) */
    ['BroTown.jsx', "assetUrl('/sprites/traits/' + cat + '/' + paintedTraitId(cat, id, paintedBroOn) + '/thumb-sw.png')", "'/sprites/traits/' + cat + '/' + paintedTraitId(cat, id, paintedBroOn) + '/thumb-sw.png?v=' + BUILD_INFO.version", 'hand'],
    ['BroTown.jsx', "el.src = assetUrl('/sprites/traits/' + cat + '/' + paintedTraitId(cat, id, paintedBroOn) + '/thumb.png');", "el.src = '/sprites/traits/' + cat + '/' + paintedTraitId(cat, id, paintedBroOn) + '/thumb.png';", 'built'],
  ];
  for (const [r, door, undone, why] of proofs) {
    const code = rd(r);
    const back = code.split(door).join(undone);
    const h = holes(back, alike, undefined, at(r));
    check(`7 break proof: ${r}'s ${door.slice(0, 60)}... undone -> red (${why})`, code.includes(door) && h.some((x) => x.why === why), { has: code.includes(door), h: h.slice(0, 3) });
  }
  /* no hand key the trait loaders kept: each is gone from their code (TRAIT_VER stays in two files for /sprites/player only) */
  const keys = [['speciesArt.js', 'SPECIES_ART_VER'], ['characterPortrait.js', 'CAPE_ART_VER'], ['traitThumbs.js', 'BUILD_INFO']];
  for (const f of ['facialHair', 'eyewear', 'eyeStyle', 'hat', 'shirt', 'hair']) keys.push([`${f}ColorCatalog.js`, 'TRAIT_VER']);
  const codeOnly = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const kept = keys.filter(([r, k]) => new RegExp('\\b' + k + '\\b').test(codeOnly(rd(r))));
  check('7: the trait loaders\' hand keys are gone (TRAIT_VER from the six colour catalogs, SPECIES_ART_VER, CAPE_ART_VER, the thumbnails\' BUILD_INFO)', kept.length === 0, kept);
  /* withBust (assetUrl.js), run */
  const { withBust } = await import(pathToFileURL(join(ROOT, 'src', 'game', 'assetUrl.js')).href);
  const bc = typeof withBust === 'function' ? [[['/a.png?v=0123456789', '&r=1'], '/a.png?v=0123456789&r=1'], [['/a.png', '&g=2'], '/a.png?g=2'], [['/a.png?v=0123456789', ''], '/a.png?v=0123456789'], [['/a.png', '&r=1&g=2'], '/a.png?r=1&g=2']]
    .filter(([a, o]) => withBust(...a) !== o) : ['no withBust'];
  check('7: assetUrl.js withBust joins a retry\'s bust after the version (or first, where there is none)', bc.length === 0, bc);
  /* F: every folder function returns a folder, never a file's name (so its own body is no address) */
  const fnFolder = (code, name) => {
    let out = null;
    (function walk(n) {
      if (!n || typeof n.type !== 'string' || out) return;
      if (n.type === 'VariableDeclarator' && n.id && n.id.name === name) {
        const parts = [];
        (function w2(m) {
          if (!m || typeof m.type !== 'string') return;
          if (m.type === 'TemplateLiteral') parts.push(m.quasis.map((q) => q.value.cooked).join('\u0000'));
          else if (stringOf(m) != null) parts.push(stringOf(m));
          for (const k of Object.keys(m)) { if (k === 'loc') continue; const v = m[k]; if (Array.isArray(v)) v.forEach(w2); else if (v && typeof v.type === 'string') w2(v); }
        })(n.init);
        out = parts;
        return;
      }
      for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v); }
    })(parse(code).program);
    return out;
  };
  const folderOk = (code, r) => {
    const parts = fnFolder(code, r.name);
    return !!parts && parts.some((x) => x.startsWith(r.folder)) && parts.every((x) => !/\.[A-Za-z0-9]{2,5}$/.test(x.split('\u0000').pop()));
  };
  for (const r of FOLDER_FNS) {
    const f = files.find((x) => x.endsWith(sep + r.file));
    const code = f ? allText.get(f) : '';
    check(`3-4 F: ${r.file} ${r.name} returns a ${r.folder} folder, never a file`, !!f && folderOk(code, r));
    check(`3-4 F plant: ${r.name} returning a file -> red`, !folderOk(code.replace('`/sprites/traits/${cat}/${id}`', '`/sprites/traits/${cat}/${id}/east.png`'), r));
  }
}

/* ---- 6. the objects' sheets: each page at its OWN version (v2.3.6744) ---------- */
{
  const rd = (r) => readFileSync(join(ROOT, r), 'utf8');
  const pw = rd('src/rendering/png8Worker.js');
  const pwDoor = 'const image = ownPage ? new URL(ownPage, jr.url).href : imageUrlOf(m.url, data.meta.image);';
  const pwKeep = "if (m.pageOf != null && typeof m.image === 'string') { _pageAt.set(m.pageOf, m.image); return; }";
  check('6a door: png8Worker.js asks for a sheet\'s page at the address it is handed ({ pageOf, image }), not the sheet\'s query copied on',
    pw.includes(pwDoor) && pw.includes(pwKeep) && !pw.replace(pwDoor, 'const image = imageUrlOf(m.url, data.meta.image);').includes(pwDoor));
  const wo = rd('src/rendering/wheelObjects.js');
  const woPost = 'if (image) w.postMessage({ pageOf: id, image });   /* v2.3.6744: first, the page\'s own address (png8Worker.js) */\n      w.postMessage({ id, url, bases: _basesWay() });';
  const woImages = "images: man.atlases.map((a) => assetUrl(BASE + (a.image || a.sheet.replace(/\\.json$/, '.png'))))";
  check('6b door: wheelObjects.js builds each page\'s own address (assetUrl) and hands it to the worker that reads it',
    wo.includes(woPost) && wo.includes(woImages) && wo.includes('loadPalettePage(url, image)'), { post: wo.includes(woPost), images: wo.includes(woImages) });
  /* every Assets.load of a sheet (an object with a cachePrefix) in the family's files is handed its page */
  const sheetLoads = (code) => {
    const bad = [];
    (function walk(n) {
      if (!n || typeof n.type !== 'string') return;
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Assets' && calleeName(n.callee) === 'load'
        && n.arguments[0] && n.arguments[0].type === 'ObjectExpression') {
        const data = n.arguments[0].properties.find((q) => q.key && (q.key.name || q.key.value) === 'data');
        const keys = data && data.value.type === 'ObjectExpression' ? data.value.properties.map((q) => q.key && (q.key.name || q.key.value)) : [];
        if (keys.includes('cachePrefix') && !keys.includes('texture')) bad.push(n.loc ? n.loc.start.line : 0);
      }
      for (const k of Object.keys(n)) {
        if (k === 'loc') continue;
        const v = n[k];
        if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v);
      }
    })(parse(code).program);
    return bad;
  };
  const fw = rd('src/rendering/farmWorld.js');
  /* the break proofs on the real code: a sheet's address, and the farm's, built again without assetUrl */
  const woF = join(ROOT, 'src', 'rendering', 'wheelObjects.js'), fwF = join(ROOT, 'src', 'rendering', 'farmWorld.js');
  check('6 break proof: wheelObjects.js\'s sheet built without assetUrl -> red (built)', wo.includes('assetUrl(BASE + a.sheet)')
    && holes(wo.replace('assetUrl(BASE + a.sheet)', 'BASE + a.sheet'), alike, undefined, woF).some((h) => h.why === 'built' && h.value === '/world/objects/'));
  check('6 break proof: farmWorld.js\'s page built without assetUrl -> red (built)', fw.includes("farmCopy(assetUrl(OBJ_BASE + a + '.png'))")
    && holes(fw.replace("farmCopy(assetUrl(OBJ_BASE + a + '.png'))", "farmCopy(OBJ_BASE + a + '.png')"), alike, undefined, fwF).some((h) => h.why === 'built'));
  const fam = [...texts].filter(([, t]) => t.includes('/world/objects/'));
  const unhanded = fam.map(([f, t]) => [relative(ROOT, f), sheetLoads(t)]).filter(([, b]) => b.length);
  check(`6c: every Assets.load of a sheet in the /world/objects files (${fam.length}) is handed its page (data.texture: sheetPage.js)`, fam.length >= 3 && unhanded.length === 0, unhanded);
  check('6c plant: wheelObjects.js\'s page load without its texture -> red',
    sheetLoads(wo.replace('data: { cachePrefix: CACHE_PREFIX, texture }', 'data: { cachePrefix: CACHE_PREFIX }')).length === 1);
  check('6c plant: farmWorld.js\'s sheet load without its texture -> red',
    sheetLoads(fw.replace('data: { cachePrefix: OBJ_PREFIX, texture }', 'data: { cachePrefix: OBJ_PREFIX }')).length === 1);
  /* v2.3.6744: ...and forgets its address first: Pixi's resolver keeps the first load's data (its page) for an
     address, so a sheet asked for again after it was let go got the first visit's page, destroyed (mp-palette's
     ?nopalette phone after a rebuild: no objects).  The line before each such load is forgetSheet(url). */
  const forgets = (code) => (code.match(/forgetSheet\(url\);[^\n]*\n\s*return Assets\.load\(\{ src: url, data: \{ cachePrefix: [A-Z_]+, texture \} \}\)/g) || []).length;
  check('6c\': wheelObjects.js and farmWorld.js forget the sheet\'s address just before loading it with its page (sheetPage.js forgetSheet)',
    forgets(wo) === 1 && forgets(fw) === 1, { wheelObjects: forgets(wo), farmWorld: forgets(fw) });
  check('6c\' plant: the forget taken out of farmWorld.js -> red', forgets(fw.replace(/forgetSheet\(url\);/, '')) === 0);
  const farmPage = "page = farmCopy(assetUrl(OBJ_BASE + a + '.png'))";
  check('6d door: the farm\'s copy asks for each page at its own version (farmCopy(assetUrl(...)))', fw.includes(farmPage) && fw.includes("const farmCopy = (u) => u + (u.indexOf('?') >= 0 ? '&' : '?') + 'farm=1';"));
  const wt = rd('src/game/wheelTrial.js');
  const post = "w.postMessage({ type: 'objects', manifest: assetUrl('/world/objects/manifest.json') });\n      w.postMessage({ type: 'init',";
  check('6e door: wheelTrial.js posts the objects\' manifest at its version (assetUrl) just before init', wt.includes(post));
  const gw = rd('public/tools/world/core/ground-worker.js');
  const gwDoor = /if \(m\.type === 'objects'\) \{ objectsAt = keptManifest\(m\.manifest\); return null; \}\s*[^\n]*\n\s*if \(m\.type === 'init'\)/;
  const gwAsk = 'const man = objectsAt ? await startFetch(objectsAt, jsonOrNull)';
  check('6f door: the ground worker keeps the manifest\'s address the page posts (before init) and asks for it there',
    gwDoor.test(gw) && gw.includes(gwAsk) && !gwDoor.test(gw.replace("objectsAt = keptManifest(m.manifest)", 'objectsAt = null')));
  /* the form it keeps: one exact address, the version's 10 hex; anything else asks fresh */
  const km = /const KEPT_MANIFEST = (\/.*\/);/.exec(gw);
  const KM = km ? eval(km[1]) : null;
  const mv = versionOf('/world/objects/manifest.json');
  check('6g: the worker keeps only /world/objects/manifest.json?v=<10 hex> (a bare one, another query, another file: a fresh address)',
    !!KM && !!mv && KM.test('/world/objects/manifest.json?v=' + mv) && !KM.test('/world/objects/manifest.json') && !KM.test('/world/objects/manifest.json?v=2')
      && !KM.test('/world/objects/manifest.json?t=1') && !KM.test('/world/ground/manifest.json?v=' + mv) && !KM.test('//x/world/objects/manifest.json?v=' + mv));
  /* every atlas names its page as its sheet does (the page the loader builds is the one the sheet cuts) */
  const pageFaults = (man, sheetOf) => (man.atlases || []).filter((a) => {
    const j = sheetOf(a.sheet);
    return !a.image || a.image !== a.sheet.replace(/\.json$/, '.png') || !j || !j.meta || j.meta.image !== a.image;
  }).map((a) => a.name);
  const objDir = join(ROOT, 'public', 'world', 'objects');
  const man = JSON.parse(readFileSync(join(objDir, 'manifest.json'), 'utf8'));
  const sheetOf = (f) => { try { return JSON.parse(readFileSync(join(objDir, f), 'utf8')); } catch { return null; } };
  const pf = pageFaults(man, sheetOf);
  check(`6h: every atlas of the objects' manifest (${(man.atlases || []).length}) names its page as its sheet does (x.json cuts x.png)`, (man.atlases || []).length > 0 && pf.length === 0, pf);
  check('6h plant: a sheet whose page is another file -> red',
    pageFaults(man, (f) => { const j = sheetOf(f); return f === man.atlases[0].sheet ? { ...j, meta: { ...j.meta, image: 'other.png' } } : j; }).length === 1);
}

/* ---- 5. _headers and the census ---------------------------------------------- */
function blocks(text) {
  const out = new Map();
  let cur = null;
  for (const line of text.split('\n')) {
    if (/^\S/.test(line) && !line.startsWith('#')) { cur = line.trim(); out.set(cur, []); }
    else if (cur && /^\s+\S/.test(line)) out.get(cur).push(line.trim());
    else if (!line.trim()) cur = null;
  }
  return out;
}
function censusRow(text, folder) {
  const m = new RegExp('^\\| `' + folder.replace(/[/]/g, '\\/') + '` \\| (\\d+) \\| (\\d+) \\| (\\d+) \\| (\\d+) \\| (\\d+) \\|', 'm').exec(text);
  return m ? { requests: +m[1], files: +m[2], table: +m[3], hand: +m[4], bare: +m[5] } : null;
}
/** the faults of a `_headers` text against a census text, for one folder */
export function keepFaults(headers, census, folder) {
  const b = blocks(headers);
  const mine = b.get(folder + '/*');
  if (!mine) return [];
  const faults = [];
  const like = b.get('/world/placed5/*');
  if (!like || JSON.stringify(like) !== JSON.stringify(mine)) faults.push(`${folder}/* is not /world/placed5/*'s text`);
  const row = censusRow(census, folder);
  if (!row) faults.push(`the census has no row for ${folder}`);
  else if (row.hand + row.bare !== 0) faults.push(`${folder} is kept a year while the census reads ${row.hand} hand and ${row.bare} bare requests to it`);
  return faults;
}
{
  const headers = readFileSync(join(ROOT, 'public', '_headers'), 'utf8');
  const censusFile = join(ROOT, 'docs', 'plan', 'census', 'KEEP-requests.md');
  const census = existsSync(censusFile) ? readFileSync(censusFile, 'utf8') : '';
  for (const f of FAMILIES) {
    const has = blocks(headers).has(f.folder + '/*');
    const row = censusRow(census, f.folder);
    if (f.kept) check(`5: public/_headers keeps ${f.folder}/* a year`, has);
    /* v2.3.6743: a family not kept yet has no block (rule 2: its census first) */
    else check(`5: ${f.folder}/* is not kept yet (no block) while the census reads ${row ? row.hand + ' hand, ' + row.bare + ' bare' : 'no row'}`,
      !has || (row && row.hand + row.bare === 0), row);
    const faults = keepFaults(headers, census, f.folder);
    check(`5: ${f.folder}/*, where present, is /world/placed5/*'s text, and the census reads 0 hand and 0 bare for it`, faults.length === 0, faults);
    /* the plants run on the sounds' block, the one kept: the same text a family */
    const kept = FAMILIES.find((x) => x.kept);
    const like = headers.replace(kept.folder + '/*', f.folder + '/*');
    const withBlock = has ? headers : like;
    const clean = '| `' + f.folder + '` | 96 | 96 | 95 | 0 | 0 | yes |';
    const plantBare = clean.replace('| 95 | 0 | 0 |', '| 95 | 0 | 1 |');
    const plantHand = clean.replace('| 95 | 0 | 0 |', '| 95 | 1 | 0 |');
    check(`5 plant (${f.folder}): the block present while the census reads 1 bare -> red`, keepFaults(withBlock, plantBare, f.folder).length > 0);
    check(`5 plant (${f.folder}): the block present while the census reads 1 by hand -> red`, keepFaults(withBlock, plantHand, f.folder).length > 0);
    check(`5 plant (${f.folder}): the census reads 1 bare and there is no block -> ok (the block waits)`,
      keepFaults(withBlock.replace(f.folder + '/*', f.folder + '-gone/*'), plantBare, f.folder).length === 0);
    check(`5 plant (${f.folder}): the block without immutable -> red`,
      keepFaults(withBlock.replace(new RegExp(`(${f.folder.replace('/', '\\/')}\\/\\*\\n\\s+Cache-Control: public, max-age=31536000), immutable`), '$1'), clean, f.folder).length > 0);
    check(`5 plant (${f.folder}): the census has no row for ${f.folder} -> red`, keepFaults(withBlock, '', f.folder).length > 0);
  }
  check('5: the `/*` block (the site\'s protection) is still the first block', [...blocks(headers).keys()][0] === '/*');
}

/* ---- 8. a block for a folder the code still builds into (v2.3.6746) ----------- */
/* ═══ v2.3.6746: THE CODE, NOT ONLY THE CENSUS (card KEEP part 7, hole 1) ═══
   The purpose review of #2681 planted a /sprites/traits/headwear/* block while
   entityRenderer.js _loadHairMaskDir still built its masks at TRAIT_VER (a LEFT
   row): green, because 5 reads the census, and the census's phone (one with the
   colour-number twins) never asks for a mask.  So a block is held to the CODE
   too: every address the source can build into its folder (a hole of 3-4, a
   LEFT row INCLUDED: LEFT excuses a hole only while its folder is not kept)
   fails it; a block keeps only a FAMILIES folder marked kept (a folder this
   suite reads no loader for cannot be kept); and only `<folder>/*` is read. */
/* the blocks before this card, kept by their own versions (the ground's and
   the placings' bakes stamp their own addresses: docs/WORLD-MAP-PIPELINE.md) */
export const OLD_BLOCKS = Object.freeze(['/*', '/assets/*', '/world/ground/*', '/world/placed/*', '/world/placed5/*', '/world/interiors/*', '/world/dungeons/*', '/world/farm/*']);
/* an address `value` (a hole's written start) can name a file under `folder` */
export const into = (value, folder) => {
  if (value[0] !== '/') value = '/' + value.replace(/^(?:\.\.?\/)+/, '');   /* a slash-less one asks there too */
  const dir = value.slice(0, value.lastIndexOf('/') + 1);
  return value.startsWith(folder + '/') || (dir.length > 1 && (folder + '/').startsWith(dir))
    || (!value.endsWith('/') && (folder + '/').startsWith(value));
};
export function blockFaults(headers, families, found) {
  const faults = [];
  for (const key of blocks(headers).keys()) {
    if (OLD_BLOCKS.includes(key)) continue;
    if (!/^\/[^*:]+\/\*$/.test(key)) { faults.push(`${key}: a block this guard cannot read (only '<folder>/*')`); continue; }
    const folder = key.slice(0, -2);
    const fam = families.find((f) => f.folder === folder);
    if (!fam) faults.push(`${key}: no FAMILIES row reads its loaders`);
    else if (!fam.kept) faults.push(`${key}: FAMILIES says ${folder} is not kept`);
    for (const h of found) if (into(h.value, folder)) faults.push(`${key} is kept a year while ${h.file || '?'}:${h.line} builds into it without its version (${h.why}: ${h.value})`);
  }
  return faults;
}
{
  const headers = readFileSync(join(ROOT, 'public', '_headers'), 'utf8');
  const bf = blockFaults(headers, FAMILIES, real);
  check(`8: every block of public/_headers keeps a FAMILIES folder marked kept, that no address of src/ (${texts.size} files, LEFT included) builds into without its version`, bf.length === 0, bf);
  /* the plants: the purpose review's, and its kin */
  /* v2.3.6747: a planted block goes at the end (the species' block it went
     after is one of the eight that ONE /sprites/traits/* block replaced) */
  const add = (folder) => headers.replace(/\n*$/, '\n\n' + folder + '/*\n  Cache-Control: public, max-age=31536000, immutable\n');
  const kept = (folder) => FAMILIES.map((f) => (f.folder === folder ? { ...f, kept: true } : f));
  /* the hats' masks' hole while it is there (a LEFT row); once their loader
     moves to assetUrl, the same hole written by hand, so the plants stay */
  const mask = real.filter((h) => h.value === '/sprites/traits/headwear/' && /(?:^|[\\/])entityRenderer\.js$/.test(h.file || ''));   /* v2.3.6747: the masks' own file only */
  const withMask = mask.length ? real : [...real, { file: 'entityRenderer.js', line: 0, why: 'hand', value: '/sprites/traits/headwear/' }];
  const plants = [
    ['the review\'s: a /sprites/traits/headwear/* block while _loadHairMaskDir builds at TRAIT_VER', add('/sprites/traits/headwear'), FAMILIES, withMask, /builds into it/],
    ['the same, its FAMILIES row turned kept too', add('/sprites/traits/headwear'), kept('/sprites/traits/headwear'), withMask, /builds into it/],
    ['ONE /sprites/traits/* block (the hats\' masks under it)', add('/sprites/traits'), kept('/sprites/traits'), withMask, /builds into it/],
    ['a /sprites/* block (no FAMILIES row reads its loaders)', add('/sprites'), FAMILIES, real, /no FAMILIES row/],
    ['a /sprites/traits/headwear/*.png block (not a folder block)', add('/sprites/traits/headwear/*.png').replace('/sprites/traits/headwear/*.png/*', '/sprites/traits/headwear/*.png'), FAMILIES, real, /cannot read/],
    ['a kept folder an address built above it can reach (\'/sprites/\' + kind + ...)', headers, FAMILIES, [{ file: 'x.js', line: 1, why: 'above', value: '/sprites/' }], /builds into it/],
    ['a kept folder a hand-keyed loader builds into', headers, FAMILIES, [{ file: 'x.js', line: 1, why: 'hand', value: '/sprites/traits/hair/' }], /builds into it/],
  ];
  for (const [name, h, fams, found, want] of plants) {
    const f = blockFaults(h, fams, found);
    check(`8 plant: ${name} -> red`, f.some((x) => want.test(x)), f.slice(0, 3));
  }
  /* the review's plant through the real code, while the masks' hole is there:
     entityRenderer.js read as it is, its holes run against the block */
  const er = [...texts].find(([f]) => f.endsWith(sep + 'entityRenderer.js'));
  const erHoles = (text) => (text ? holes(text, alike, undefined, er[0]).map((h) => ({ file: 'entityRenderer.js', ...h })) : []);
  if (mask.length) {
    const found = erHoles(er && er[1]);
    check('8 plant: the headwear block, read against entityRenderer.js as it is (_loadHairMaskDir at TRAIT_VER) -> red', blockFaults(add('/sprites/traits/headwear'), kept('/sprites/traits/headwear'), found).some((x) => /entityRenderer\.js:\d+ builds into it/.test(x)), found.slice(0, 3));
  }
  /* ═══ v2.3.6747: THE MASKS' BREAK PROOF (card KEEP part 8) ═══
     Once the masks ask through hairMaskUrl, the plant above has nothing to
     read; so the loader is put BACK on its hand key, in entityRenderer.js's
     real text, and the ONE /sprites/traits/* block as it stands must go red.
     The line is found by its call (a missed replace is a FAIL, never a quiet
     green). */
  {
    const was = "hairMaskUrl(hatId, dir, round > 0 ? `&g=${round}` : '')";
    const back = "`/sprites/traits/headwear/${hatId}/hairmask/${dir}.png?v=${TRAIT_VER}${round > 0 ? `&g=${round}` : ''}`";
    const text = er ? er[1] : '';
    check('8: entityRenderer.js _loadHairMaskDir asks through traitUrl.js hairMaskUrl (no hand key)', text.split(was).length === 2 && !/hairmask\/\$\{dir\}\.png\?v=\$\{TRAIT_VER\}/.test(text));
    const found = erHoles(text.replace(was, back));
    const f = blockFaults(headers, FAMILIES, found);
    check('8 plant: _loadHairMaskDir put back on TRAIT_VER, with the ONE /sprites/traits/* block in place -> red',
      text.includes(was) && blocks(headers).has('/sprites/traits/*') && f.some((x) => /^\/sprites\/traits\/\* is kept a year while entityRenderer\.js:\d+ builds into it/.test(x)), f.slice(0, 3));
  }
}

/* ---- 10. the studios' addresses without their leading slash (v2.3.6746) -------- */
/* ═══ v2.3.6746: THE STUDIOS, LISTED (card KEEP part 7, hole 3) ═══
   public/tools/ holds the studios (the game's makers' pages, not the game:
   the card leaves them out of scope).  Some ask for the game's files without
   a leading '/' ('../../sprites/traits/hair/wavy/', bro-test/app.js): no
   version, so once a folder is kept a year the studio shows a changed
   picture's old self for a year on a computer that has it.  The owner's
   reading: not a fail here, a LIST, by file, whose counts only fall
   (lib/keepToolsKnown.mjs): over every folder the card keeps or will keep
   (TOOL_FOLDERS), so a folder kept later never raises a count.  Read from the
   tree: each .js and .mjs, and each inline <script> of an .html page. */
const toolFiles = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(?:js|mjs|html)$/.test(e.name)) toolFiles.push(full);
  }
})(join(ROOT, 'public', 'tools'));
const scriptsOf = (f, text) => (f.endsWith('.html')
  ? [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/\bsrc\s*=/.test(m[1])).map((m) => m[2])
  : [text]);
export function toolCounts(entries, prefixes = TOOL_FOLDERS) {
  const out = Object.create(null);
  for (const [file, text] of entries) {
    let n = 0;
    for (const code of scriptsOf(file, text)) n += holes(code, new Set(), prefixes).filter((h) => h.why === 'slashless').length;
    if (n) out[file] = n;
  }
  return out;
}
{
  const entries = toolFiles.map((f) => [relative(ROOT, f).split(sep).join('/'), readFileSync(f, 'utf8')]).filter(([, t]) => TOOL_FOLDERS.some((p) => t.includes(p.slice(1))));
  const counts = toolCounts(entries);
  if (process.env.KEEP_HOLES) for (const [f, n] of Object.entries(counts)) console.log('studio', f, n);
  const over = (c) => Object.keys(c).filter((f) => c[f] > (TOOLS_KNOWN[f] || 0)).map((f) => `${f}: ${c[f]} (its line ${TOOLS_KNOWN[f] || 0})`);
  const fell = Object.keys(TOOLS_KNOWN).filter((f) => (counts[f] || 0) < TOOLS_KNOWN[f]).map((f) => `${f}: ${counts[f] || 0} (its line ${TOOLS_KNOWN[f]}: lower it)`);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const keptNow = Object.values(toolCounts(entries, FAMILIES.filter((f) => f.kept).map((f) => f.prefix))).reduce((a, b) => a + b, 0);
  check(`10: the studios' addresses without a leading '/' under a folder the card keeps or will keep (${total} in ${Object.keys(counts).length} files of public/tools/; ${keptNow} under a folder kept today) are listed in lib/keepToolsKnown.mjs, and no count rose`, over(counts).length === 0, over(counts));
  check('10: a count that fell is lowered in lib/keepToolsKnown.mjs (it only falls)', fell.length === 0, fell);
  const bt = entries.find(([f]) => f === 'public/tools/bro-test/app.js');
  const plant = (f, extra) => over(toolCounts(entries.map(([g, t]) => [g, g === f ? t + extra : t]))).length > 0;
  check('10 plant: one more slash-less address in bro-test/app.js -> red', !!bt && plant(bt[0], "\nconst X = '../../sprites/traits/headwear/cap/east.png';\n"));
  check('10 plant: a studio with none asks for \'sfx/ui/chime.mp3\' -> red', plant('public/tools/ground/app.js', "\nnew Audio('sfx/ui/chime.mp3');\n")
    || plant(entries[0][0], "\nnew Audio('sfx/ui/chime.mp3');\n"));
  const page = '<html><script type="module">\nconst a = \'../icons/items/bow.webp\';\n</script><script src="../../sfx/x.js"></script></html>';
  check('10 plant: an inline <script> of an .html studio (a module\'s src not counted) -> red', toolCounts([['public/tools/x.html', page]])['public/tools/x.html'] === 1);
}

process.exit(failed ? 1 : 0);
