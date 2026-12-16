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
 */
import { readFileSync, readdirSync, existsSync, mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT, versionTable, pageTable, pageTableModule, pageTableRows, PAGE_FAMILIES } from '../assets/versions.mjs';
import { stampValue, readAddress, topFolders, unstampable } from '../assets/stamp.mjs';
import { keepVersions } from '../assets/keepVersions.mjs';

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
     its own row, and headwear is not kept yet. */
  { folder: '/sprites/traits', prefix: '/sprites/traits/', kept: false },
  ...['cape', 'eyestyle', 'eyewear', 'facialhair', 'hair', 'nft', 'shirt', 'species']
    .map((k) => ({ folder: '/sprites/traits/' + k, prefix: '/sprites/traits/' + k + '/', kept: true })),
  { folder: '/sprites/traits/headwear', prefix: '/sprites/traits/headwear/', kept: false },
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
  /* a hat's hair mask, at TRAIT_VER: server/test/loader-retries.test.mjs 5
     runs _loadHairMaskDir in a sandbox with that key and reads its address
     back (a server file is not this card's).  A phone asks for the mask's
     256-colour twin, at the twin's own version (p256.js p256Twin). */
  { file: 'entityRenderer.js', value: '/sprites/traits/headwear/', why: 'hand', holder: 'server/test/loader-retries.test.mjs 5 runs _loadHairMaskDir with TRAIT_VER' },
];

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
    "import { traitDir } from '../newBro.js'; fetch(_bustOn(assetUrl(`${traitDir(c, i)}/meta.json`), bust));",
    "import { traitDir } from './newBro.js'; const u = assetUrl(traitDir(c, i) + '/east.png');",
    "function _url(id, p, r) { const u = assetUrl(`/sprites/traits/species/${id}/${p}`); return r ? u + '&g=' + r : u; }",
    "const u = '/sprites/traits/cape/crimson/east.png';",
    "const loadImg = (url) => loadTraitImg(assetUrl(url)); loadImg(`/sprites/traits/hair/${h}/${d}.png`);",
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
for (const [f, t] of allText) if (FAMILIES.some((x) => t.includes(x.prefix))) texts.set(f, t);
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
  const at = (r) => join(ROOT, r);
  const rd = (r) => allText.get(at(r)) || readFileSync(at(r), 'utf8');
  const proofs = [
    /* [file, its door's text, the door undone, the hole it must be] */
    ['src/rendering/traits/hatColorCatalog.js', 'const loadImg = (url) => loadTraitImg(assetUrl(url));', 'const loadImg = (url) => loadTraitImg(url);', 'built'],
    ['src/rendering/traits/eyeStyleColorCatalog.js', "loadImg(`/sprites/traits/eyestyle/${id}/${dir}.png`)", "loadTraitImg(`/sprites/traits/eyestyle/${id}/${dir}.png`)", 'built'],
    ['src/rendering/traits/hairColorCatalog.js', "loadImg(`/sprites/traits/hair/${hairId}/${dir}.png`)", "loadTraitImg(`/sprites/traits/hair/${hairId}/${dir}.png?v=${TRAIT_VER}`)", 'hand'],
    ['src/rendering/systems/entityRenderer.js', "loadCroppedStrip(_bustOn(assetUrl(`${traitDir(category, id)}/${dir}.png`), bust)", "loadCroppedStrip(`${traitDir(category, id)}/${dir}.png?v=${TRAIT_VER}${bust}`", 'hand'],
    ['src/rendering/systems/entityRenderer.js', "Assets.load(assetUrl(`/sprites/traits/nft/${TRAIT_NFT_ID}/${dir}.png`))", "Assets.load(`/sprites/traits/nft/${TRAIT_NFT_ID}/${dir}.png?v=${TRAIT_VER}`)", 'hand'],
    ['src/rendering/characterPortrait.js', "fetch(assetUrl(`${traitDir(cat, id)}/meta.json`))", "fetch(`${traitDir(cat, id)}/meta.json`)", 'built'],
    ['src/rendering/characterPortrait.js', "loadImage(assetUrl(`/sprites/traits/cape/${_capeId}/${DIR}.png`))", "loadImage(`/sprites/traits/cape/${_capeId}/${DIR}.png?v=${CAPE_ART_VER}`)", 'hand'],
    ['src/rendering/capeSprites.js', "assetUrl(`/sprites/traits/cape/${id}/hood/${d}.png`)", "`/sprites/traits/cape/${id}/hood/${d}.png`", 'built'],
    ['src/rendering/traits/speciesArt.js', "assetUrl(`/sprites/traits/species/${id}/${path}`)", "`/sprites/traits/species/${id}/${path}?v=2.3.3603`", 'hand'],
    ['src/rendering/traitThumbs.js', "assetUrl('/sprites/traits/' + cat + '/' + opt.id + '/thumb.png')", "'/sprites/traits/' + cat + '/' + opt.id + '/thumb.png?v=' + BUILD_INFO.version", 'hand'],
    /* the creator's tiles (the orchestrator allowed these two functions of BroTown.jsx, card LOAD's file) */
    ['src/ui/BroTown.jsx', "assetUrl('/sprites/traits/' + cat + '/' + id + '/thumb-sw.png')", "'/sprites/traits/' + cat + '/' + id + '/thumb-sw.png?v=' + BUILD_INFO.version", 'hand'],
    ['src/ui/BroTown.jsx', "el.src = assetUrl('/sprites/traits/' + cat + '/' + id + '/thumb.png');", "el.src = '/sprites/traits/' + cat + '/' + id + '/thumb.png';", 'built'],
  ];
  for (const [r, door, undone, why] of proofs) {
    const code = rd(r);
    const back = code.split(door).join(undone);
    const h = holes(back, alike, undefined, at(r));
    check(`7 break proof: ${r.split('/').pop()}'s ${door.slice(0, 60)}... undone -> red (${why})`, code.includes(door) && h.some((x) => x.why === why), { has: code.includes(door), h: h.slice(0, 3) });
  }
  /* no hand key the trait loaders kept: each is gone from their code (TRAIT_VER stays in two files for /sprites/player only) */
  const keys = [['src/rendering/traits/speciesArt.js', 'SPECIES_ART_VER'], ['src/rendering/characterPortrait.js', 'CAPE_ART_VER'], ['src/rendering/traitThumbs.js', 'BUILD_INFO']];
  for (const f of ['facialHair', 'eyewear', 'eyeStyle', 'hat', 'shirt', 'hair']) keys.push([`src/rendering/traits/${f}ColorCatalog.js`, 'TRAIT_VER']);
  const codeOnly = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const kept = keys.filter(([r, k]) => new RegExp('\\b' + k + '\\b').test(codeOnly(rd(r))));
  check('7: the trait loaders\' hand keys are gone (TRAIT_VER from the six colour catalogs, SPECIES_ART_VER, CAPE_ART_VER, the thumbnails\' BUILD_INFO)', kept.length === 0, kept);
  /* _bustOn, read from entityRenderer.js and run */
  const bo = /const _bustOn = \(url, bust\) => [^\n]*;/.exec(rd('src/rendering/systems/entityRenderer.js'));
  let bustOn = null;
  try { bustOn = new Function(`${bo[0]}\nreturn _bustOn;`)(); } catch { bustOn = null; }
  const bc = bustOn ? [[['/a.png?v=0123456789', '&r=1'], '/a.png?v=0123456789&r=1'], [['/a.png', '&g=2'], '/a.png?g=2'], [['/a.png?v=0123456789', ''], '/a.png?v=0123456789'], [['/a.png', '&r=1&g=2'], '/a.png?r=1&g=2']]
    .filter(([a, o]) => bustOn(...a) !== o) : ['no _bustOn'];
  check('7: entityRenderer.js _bustOn joins a retry\'s bust after the version (or first, where there is none)', bc.length === 0, bc);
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

process.exit(failed ? 1 : 0);
