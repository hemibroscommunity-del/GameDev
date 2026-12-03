#!/usr/bin/env node
/* === v2.3.7088: A RUN FRAMES DOWNLOAD, LAID INTO THE BRO'S SHEETS (card ART, part 6) ===
 *
 * The owner remakes blurry run frames on /tools/run-frames/ and presses
 * "Download for the game": ONE file (brotown-run-frames-*.json, the form in
 * public/tools/run-frames/frames.js checkPack) holding each accepted frame
 * and the signature of the frame it replaces.  The owner never runs this:
 * they attach the file in a chat, and a session runs
 *
 *   node tools/art/runframes-layin.mjs <file.json>            (lays it in)
 *   node tools/art/runframes-layin.mjs <file.json> --dry      (says what it would do)
 *   node tools/art/runframes-layin.mjs <file.json> --sprites <dir> --no-bakes
 *                                                             (a copy: the test's way)
 *
 * WHAT IT CHANGES, and nothing else (tools/guards/runframes.test.mjs pins
 * every other pixel identical):
 *   - public/sprites/player/jog-<dir>.png: each remade frame's 128 x 128 cell;
 *   - the layers cut from that frame, the same cell: jog-<dir>-legs.png, and
 *     jog-<dir>-head.png where it has one frame a body frame (south,
 *     southwest, north), carried over by frames.js carryLayer.  jog-east-head
 *     is re-timed to the armour (25 frames for the body's 28,
 *     tools/rebuild_east_head_track.py): it is left as it is, and said;
 *   - each changed sheet's .webp twin is DELETED: the game reads the twin
 *     first (webpImage.js), so a stale one would keep the old frame on
 *     screen; optimize-assets.yml mints the new one on the push (CLAUDE.md
 *     part 4: never write one by hand).
 * A frame whose sheet changed since the owner looked at it (its signature
 * differs) is REFUSED, not written over.
 *
 * WHAT IT THEN SAYS TO DO (the session does it, in the same PR):
 *   - the bakes made from the sheets: role-bake.mjs --hashes is run and every
 *     set it calls stale is named with its command (role-bake.mjs needs a
 *     browser, about 15 s, and FAILS on a pixel no recolour rule explains:
 *     the page mends those before it lets a frame be used);
 *   - bump VERSION in src/rendering/playerSprites.js (the sheets' cache);
 *   - body-anchors.json, body-tops.json and eyeMask.json are left as they
 *     are: the page passed each frame only with his head and feet within
 *     2 px (of 256) of today's, and his pupils inside the eye boxes;
 *   - the armour is fitted to each frame (gearBake.js): the page showed the
 *     owner each frame in it; no armour sheet changes here.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { decode, encode } from '../png.mjs';
import { CELL, cellOf, putCell, sigBytes, carryLayer, checkPack } from '../../public/tools/run-frames/frames.js';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

export async function sheetsTable() {
  const { SHEETS } = await import('../../public/tools/run-frames/tables.js');
  return SHEETS;
}

const sigOf = (img) => crypto.createHash('sha256').update(sigBytes(img)).digest('hex');

/** lay a download into the sheets under `spritesDir`.  Returns a report;
    writes nothing when `dry`. */
export function layIn(pack, sheets, spritesDir, { dry = false } = {}) {
  const { frames, errors } = checkPack(pack, sheets);
  const report = { laid: [], refused: errors.map((e) => ({ why: e })), layers: [], left: [], written: [], removed: [] };
  const bySheet = new Map();
  for (const f of frames) {
    if (!bySheet.has(f.sheet)) bySheet.set(f.sheet, []);
    bySheet.get(f.sheet).push(f);
  }
  for (const [sheet, list] of bySheet) {
    const meta = sheets.find((s) => s.sheet === sheet);
    const file = path.join(spritesDir, `${sheet}.png`);
    const body = decode(fs.readFileSync(file));
    const bodyImg = { w: body.width, h: body.height, data: body.data };
    if (bodyImg.h !== CELL || bodyImg.w !== meta.frames * CELL) {
      for (const f of list) report.refused.push({ sheet, frame: f.frame, why: `${sheet}.png is ${bodyImg.w} x ${bodyImg.h}, not the ${meta.frames} frames the page showed` });
      continue;
    }
    const layers = (meta.layers || []).map((l) => {
      const lf = path.join(spritesDir, `${sheet}-${l.part}.png`);
      if (!fs.existsSync(lf)) return null;
      const im = decode(fs.readFileSync(lf));
      return { ...l, file: lf, img: { w: im.width, h: im.height, data: im.data }, changed: false };
    }).filter(Boolean);
    let changed = false;
    for (const f of list) {
      const old = cellOf(bodyImg, f.frame);
      if (sigOf(old) !== f.was) {
        report.refused.push({ sheet, frame: f.frame, why: `${sheet} frame ${f.frame} has changed since the page showed it (its signature differs): remake it from the page again` });
        continue;
      }
      let pic;
      try { pic = decode(Buffer.from(f.b64, 'base64')); } catch (e) { report.refused.push({ sheet, frame: f.frame, why: `its picture is not a PNG (${e.message})` }); continue; }
      if (pic.width !== CELL || pic.height !== CELL) { report.refused.push({ sheet, frame: f.frame, why: `its picture is ${pic.width} x ${pic.height}, not ${CELL} x ${CELL}` }); continue; }
      const nu = { w: CELL, h: CELL, data: pic.data };
      for (const L of layers) {
        if (!L.oneToOne) { report.left.push(`${sheet}-${L.part}.png has ${L.frames} frames for the body's ${meta.frames} (re-timed to the armour): its frame for body frame ${f.frame} is left as it was`); continue; }
        const r = carryLayer(old, nu, cellOf(L.img, f.frame), L.part);
        putCell(L.img, f.frame, r.img);
        L.changed = true;
        report.layers.push({ sheet: `${sheet}-${L.part}`, frame: f.frame, carried: r.carried, kept: r.kept, dropped: r.dropped });
      }
      putCell(bodyImg, f.frame, nu);
      changed = true;
      report.laid.push({ sheet, frame: f.frame, mirror: meta.mirror, page: f.report });
    }
    if (!changed || dry) continue;
    const write = (fp, img) => {
      fs.writeFileSync(fp, encode({ width: img.w, height: img.h, data: img.data }));
      report.written.push(path.relative(spritesDir, fp));
      const twin = fp.replace(/\.png$/, '.webp');
      if (fs.existsSync(twin)) { fs.unlinkSync(twin); report.removed.push(path.relative(spritesDir, twin)); }
    };
    write(file, bodyImg);
    for (const L of layers) if (L.changed) write(L.file, L.img);
  }
  return report;
}

/* the bakes made from the sheets: role-bake's --hashes names every stale set */
function bakesToRun() {
  const r = spawnSync(process.execPath, [path.join(REPO, 'tools/art/role-bake.mjs'), '--hashes'], { cwd: REPO, encoding: 'utf8' });
  const lines = (r.stdout || '').split('\n').filter((l) => /^\w[\w-]*: /.test(l) && !/: the numbers are a bake of these sheets and this code/.test(l));
  return { status: r.status, lines };
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--sprites');
  const si = args.indexOf('--sprites');
  const spritesDir = si >= 0 ? path.resolve(args[si + 1]) : path.join(REPO, 'public/sprites/player');
  const dry = args.includes('--dry');
  if (!file) { console.log('usage: node tools/art/runframes-layin.mjs <brotown-run-frames-*.json> [--dry] [--sprites <dir>] [--no-bakes]'); process.exit(2); }
  let pack;
  try { pack = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.log(`runframes-layin: cannot read ${file}: ${e.message}`); process.exit(1); }
  const rep = layIn(pack, await sheetsTable(), spritesDir, { dry });
  const num = (v) => (Number.isFinite(v) ? v : '?');
  for (const l of rep.laid) {
    console.log(`${dry ? 'would lay' : 'laid'} ${l.sheet} frame ${l.frame}${l.mirror ? ` (also drawn, mirrored, for ${l.mirror})` : ''}`);
    const r = l.page;   /* the page's own report: printed, never trusted */
    if (r && r.held) console.log(`  the page held it to today's outline: ${num(r.held.filled)} edge px filled, ${num(r.held.dropped)} dropped, ${num(r.held.farthest)} px at most; colours locked: ${r.locked ? `${num(r.locked.changed)} px moved, ${num(r.locked.colours)} colours` : 'no'}; ${num(r.mended)} px mended${r.lineUp ? '; lined up by the page' : ''}`);
  }
  if (Array.isArray(pack.leftOut) && pack.leftOut.length) console.log(`the page left out (not held or no longer passing): ${pack.leftOut.map(String).join(', ')}`);
  for (const l of rep.layers) console.log(`  ${l.sheet} frame ${l.frame}: ${l.carried} px from the new frame, ${l.kept} of its own kept, ${l.dropped} left out`);
  for (const l of rep.left) console.log(`  LEFT: ${l}`);
  for (const r of rep.refused) console.log(`REFUSED ${r.sheet ? `${r.sheet} frame ${r.frame}: ` : ''}${r.why}`);
  for (const w of rep.written) console.log(`wrote ${w}`);
  for (const w of rep.removed) console.log(`removed ${w} (the stale twin: optimize-assets.yml mints the new one on the push)`);
  if (!rep.laid.length) { console.log('runframes-layin: nothing laid in'); process.exit(1); }
  if (dry || args.includes('--no-bakes')) return;
  console.log('\nTHEN, in the same PR:');
  console.log('  1. bump VERSION in src/rendering/playerSprites.js (the sheets\' cache), with a v2.3.N note naming the frames');
  const b = bakesToRun();
  if (b.lines.length) {
    console.log('  2. re-bake what role-bake.mjs --hashes calls stale (each needs the browser; `node tools/art/role-bake.mjs` re-bakes the sets; head-bake, species-bake and shape-bake have their own --check):');
    for (const l of b.lines) console.log('       ' + l);
  } else console.log('  2. role-bake.mjs --hashes calls nothing stale (unexpected after a sheet change: run node tools/art/role-bake.mjs --check)');
  console.log('  3. node tools/art/runframes-sync.mjs (the page\'s tables hold the sheets\' hashes)');
  console.log('  4. node tools/dev/precheck.mjs; then the phone checks the art law names (mp-ghostaudit for the run, mp-membudget)');
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
