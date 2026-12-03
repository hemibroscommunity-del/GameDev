#!/usr/bin/env node
/* === v2.3.7088: THE RUN FRAMES PAGE'S TABLES, READ OUT OF THE GAME (card ART, part 6) ===
 *
 * The owner, 2026-12-02: "I still want to redo some of the run frames since
 * some of them are blurry (it came extracted from a grok imagine video)".
 * /tools/run-frames/ shows every frame of the bro's run (the game calls it
 * the jog) and takes a remade one back.  A static tool page cannot read src/
 * (Pages serves the build), so this writes public/tools/run-frames/tables.js
 * with what the page needs from the game:
 *   - the five run sheets (public/sprites/player/jog-<dir>.png), their frame
 *     counts (each frame a 128 x 128 cell, left to right), the facing each is
 *     ALSO drawn for by mirroring (west = east, northwest = northeast,
 *     southeast = southwest: playerSkins.js / entityRenderer.js), and the
 *     loop's length at a walk (playerSprites.js JOG_DURATION_BY_DIR);
 *   - each frame's iris boxes (src/rendering/eyeMask.json), which the game's
 *     recolour is called with (lookSets/body.js run());
 *   - which layers are cut from each frame (jog-<dir>-legs.png, jog-<dir>-head.png)
 *     and which armour sheets are fitted to it frame for frame;
 *   - the hashes of the files read.
 * The recolour itself is the copy the bro test page already holds
 * (public/tools/bro-test/game/, tools/art/bro-test-sync.mjs): not copied twice.
 *
 *   node tools/art/runframes-sync.mjs           (writes tables.js)
 *   node tools/art/runframes-sync.mjs --check   (fails if it is out of date)
 *
 * Not a precheck rule, for the bro test page's reason: a change to the eye
 * masks must not stop other sessions' work for a tool page. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(REPO, 'public/tools/run-frames/tables.js');
const CHECK = process.argv.includes('--check');
const CELL = 128;

/* the order the owner sees them in, and the facing each also serves */
const DIRS = [
  { dir: 'south', mirror: null },
  { dir: 'southwest', mirror: 'southeast' },
  { dir: 'east', mirror: 'west' },
  { dir: 'northeast', mirror: 'northwest' },
  { dir: 'north', mirror: null },
];
/* the armour drawn over the run, bottom to top (gearSheets.js: the greaves,
   the belt over them, the chest plate over both) */
const GEAR = ['legs/steelgreaves', 'belt/chainbelt', 'chest/steelplate'];

const pngSize = (f) => {
  const b = fs.readFileSync(f);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

export function buildTables() {
  const P = (rel) => path.join(REPO, rel);
  const eye = JSON.parse(fs.readFileSync(P('src/rendering/eyeMask.json'), 'utf8'));
  const spr = fs.readFileSync(P('src/rendering/playerSprites.js'), 'utf8');
  const durBlock = /export const JOG_DURATION_BY_DIR = \{([\s\S]*?)\n\};/.exec(spr);
  if (!durBlock) throw new Error('playerSprites.js has no JOG_DURATION_BY_DIR');
  const dur = {};
  for (const m of durBlock[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(\w+):\s*(\d+)/g)) dur[m[1]] = +m[2];
  const read = ['src/rendering/eyeMask.json', 'src/rendering/playerSprites.js'];
  const sheets = DIRS.map(({ dir, mirror }) => {
    const sheet = `jog-${dir}`;
    const file = `public/sprites/player/${sheet}.png`;
    const { w, h } = pngSize(P(file));
    if (h !== CELL || w % CELL) throw new Error(`${file} is ${w} x ${h}: not a row of ${CELL} px frames`);
    const frames = w / CELL;
    read.push(file);
    const layers = [];
    for (const part of ['legs', 'head']) {
      const lf = `public/sprites/player/${sheet}-${part}.png`;
      if (!fs.existsSync(P(lf))) continue;
      const s = pngSize(P(lf));
      layers.push({ part, frames: s.w / CELL, oneToOne: s.w === w });
    }
    const gear = GEAR.filter((g) => {
      const gf = `public/sprites/gear/${g}/${sheet}.png`;
      return fs.existsSync(P(gf)) && pngSize(P(gf)).w === w;
    });
    const eyes = (eye[sheet] || []).slice(0, frames);
    while (eyes.length < frames) eyes.push([]);
    if (!dur[dir]) throw new Error(`no loop length for ${dir}`);
    return { dir, sheet, frames, mirror, cycleMs: dur[dir], layers, gear, eyes };
  });
  const copied = Object.fromEntries(read.map((f) => [f, sha(fs.readFileSync(P(f)))]));
  const J = (v) => JSON.stringify(v);
  return `/* v2.3.7088: MADE by tools/art/runframes-sync.mjs -- do not edit.  The run
   sheets as the game has them, and the files read (their hashes: run the
   tool with --check to see whether this is current). */
export const CELL = ${CELL};
export const COPIED = ${J(copied)};
export const SHEETS = [
${sheets.map((s) => '  ' + J(s)).join(',\n')},
];
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = buildTables();
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (CHECK) {
    if (have !== want) { console.log('runframes-sync: public/tools/run-frames/tables.js is out of date -- run node tools/art/runframes-sync.mjs'); process.exit(1); }
    console.log('runframes-sync: tables.js matches the game');
  } else if (have === want) console.log('runframes-sync: tables.js already current');
  else { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, want); console.log('wrote public/tools/run-frames/tables.js'); }
}
