#!/usr/bin/env node
/* ═══ v2.3.7084: THE GAME'S OWN RECOLOUR, COPIED FOR THE ONE-POSE TEST PAGE ═══
 *
 * The owner, 2026-12-02, asked whether the bro could be remade as HD pixel art
 * or painted "and it would need to work with recoloring and the trait picker".
 * /tools/bro-test/ answers that for one pose: it runs the GAME'S OWN recolour
 * (src/rendering/bodyRecolor.js recolorBodyToCanvas) on the owner's remake.
 *
 * A static tool page cannot import src/: Cloudflare Pages serves the build
 * (dist/), which holds public/ and the game's bundle, never src/.  So this
 * copies the recolour and every module it imports, BYTE FOR BYTE, into
 * public/tools/bro-test/game/src/ (the same folder layout, so their own
 * relative imports work unchanged), and writes game/tables.js: the skin,
 * trouser and boot catalogs (playerSkins.js imports Pixi, so it cannot be
 * copied: its three tables are read out of it) and the stand-south iris boxes
 * (eyeMask.json).  Nothing in the game reads these copies.
 *
 *   node tools/art/bro-test-sync.mjs           (writes the copies)
 *   node tools/art/bro-test-sync.mjs --check   (fails if a copy differs from
 *                                               the game's file: re-run it)
 *
 * WHY NOT A GUARD: a precheck rule that failed on every change to the bake
 * would stop other sessions' work for a test page.  The page names the date
 * and the files' hashes it was copied from (tables.js COPIED), and this
 * --check says whether it is still current. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(REPO, 'public/tools/bro-test/game');
const ROOT_MODULE = 'src/rendering/bodyRecolor.js';
const CHECK = process.argv.includes('--check');

/* follow the imports from the recolour: every one must be a relative .js
   import (a bare package or a .json would not load on a static page) */
function closure(start) {
  const seen = new Set();
  const todo = [start];
  while (todo.length) {
    const rel = todo.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    const src = fs.readFileSync(path.join(REPO, rel), 'utf8');
    const re = /^\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]/gm;
    let m;
    while ((m = re.exec(src))) {
      const spec = m[1];
      if (!spec.startsWith('.')) throw new Error(`${rel} imports '${spec}': not a relative module, a static page cannot load it`);
      if (!spec.endsWith('.js')) throw new Error(`${rel} imports '${spec}': only .js modules can be copied`);
      todo.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec)));
    }
  }
  return [...seen].sort();
}

/* the catalogs' array literals, read out of playerSkins.js and evaluated */
function catalog(src, name) {
  const at = src.indexOf(`export const ${name} = [`);
  if (at < 0) throw new Error(`playerSkins.js has no ${name}`);
  const open = src.indexOf('[', at);
  let depth = 0, end = -1;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 1; continue; }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
    if (c === '[') depth++;
    else if (c === ']') { depth--; if (depth === 0) { end = i; break; } }
  }
  const rows = new Function(`return ${src.slice(open, end + 1)};`)();
  return rows.filter((r) => r.target).map((r) => ({ id: r.id, name: r.name, target: r.target, species: !!r.species }));
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

function tablesJs(files) {
  const skins = fs.readFileSync(path.join(REPO, 'src/rendering/playerSkins.js'), 'utf8');
  const eye = JSON.parse(fs.readFileSync(path.join(REPO, 'src/rendering/eyeMask.json'), 'utf8'));
  const dflt = /export const DEFAULT_SKIN_TARGET = (\[[^\]]+\])/.exec(skins);
  const copied = Object.fromEntries([...files, 'src/rendering/playerSkins.js', 'src/rendering/eyeMask.json']
    .map((f) => [f, sha(fs.readFileSync(path.join(REPO, f)))]));
  const J = (v) => JSON.stringify(v);
  return `/* v2.3.7084: MADE by tools/art/bro-test-sync.mjs -- do not edit.  The game's
   own tables the one-pose test needs, read out of the game's files (their
   hashes below: run the tool with --check to see whether they are current). */
export const COPIED = ${J(copied)};
export const SKIN_CATALOG = ${J(catalog(skins, 'SKIN_CATALOG'))};
export const PANTS_CATALOG = ${J(catalog(skins, 'PANTS_CATALOG'))};
export const SHOES_CATALOG = ${J(catalog(skins, 'SHOES_CATALOG'))};
export const DEFAULT_SKIN_TARGET = ${dflt[1].replace(/\s+/g, '')};
export const EYE_RECTS_STAND_SOUTH = ${J(eye['stand-south'])};
`;
}

const files = closure(ROOT_MODULE);
const want = new Map(files.map((f) => [path.join(OUT, f), fs.readFileSync(path.join(REPO, f))]));
want.set(path.join(OUT, 'tables.js'), Buffer.from(tablesJs(files)));

let bad = 0;
for (const [to, buf] of want) {
  const have = fs.existsSync(to) ? fs.readFileSync(to) : null;
  if (have && have.equals(buf)) continue;
  if (CHECK) { console.log(`STALE ${path.relative(REPO, to)}`); bad++; continue; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, buf);
  console.log(`wrote ${path.relative(REPO, to)}`);
}
/* a copy whose game file is gone (the closure shrank) */
const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
for (const f of walk(OUT)) {
  if (want.has(f)) continue;
  if (CHECK) { console.log(`EXTRA ${path.relative(REPO, f)}`); bad++; } else { fs.unlinkSync(f); console.log(`removed ${path.relative(REPO, f)}`); }
}
if (CHECK) {
  if (bad) { console.log(`bro-test-sync: ${bad} copies out of date -- run node tools/art/bro-test-sync.mjs`); process.exit(1); }
  console.log(`bro-test-sync: the ${files.length} copied modules and the tables match the game`);
}
