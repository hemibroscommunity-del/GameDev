/* === v2.3.7088: THE RUN FRAMES' LAY-IN TOUCHES ONLY THE FRAMES IT WAS GIVEN (card ART, part 6) ===
 *
 * The owner remakes blurry run frames on /tools/run-frames/ and sends ONE
 * file; a session lays it into public/sprites/player with
 * tools/art/runframes-layin.mjs.  The bro's run is 121 frames under 114 gear
 * sheets fitted to them (gearBake.js), so a lay-in that moved one pixel of a
 * frame nobody remade would be a broken armour fit nobody asked for.  This
 * lays a made-up remake into a COPY of the sheets and fails:
 *   1. the form: a file the page did not make, or a frame naming a sheet that
 *      is not the run's (`__proto__` among them), a frame past the sheet's
 *      end, one twice, one with no signature or no PNG, read as a frame;
 *   2. the lay-in: the remade cell not exactly the picture given; ANY other
 *      pixel of ANY run sheet or layer different; a sheet with no remade
 *      frame rewritten at all; a changed sheet's stale .webp twin kept (the
 *      game reads the twin first) or an unchanged one's removed; jog-east-head
 *      (re-timed to the armour) touched, or left without saying so;
 *   3. the guard: a frame whose sheet changed since the page signed it
 *      written over; `--dry` writing anything;
 *   4. the rules the page and the script share (frames.js): a frame carried
 *      onto itself not giving each layer back exactly (every frame of every
 *      layer cut one for one); a pixel-art picture drawn 8 times bigger not
 *      coming back exactly from blockDown; the signature reading a half
 *      see-through pixel's colour (a browser rounds it);
 *   5. the page's tables: a frame count that is not its sheet's (a re-cut
 *      sheet needs node tools/art/runframes-sync.mjs);
 *   6. the head box's neck: today's frame not measured exactly as before;
 *      a remake's row within a pixel of its neck's width (a tie) taking the
 *      box's bottom from the row nearest today's neck (ART 4 saw it jump 24
 *      px on the owner's painted picture, every other number passing);
 *   7. a remake held to today's outline: a pixel not taking today's alpha,
 *      a pixel outside him kept, or an edge he left not filled;
 *   8. its colours locked to today's: a pixel left with a colour its role
 *      does not already have in the sheet, or today's own frame changed.
 * No browser: the page's own judge is checked by hand (the census). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { decode, encode } = await imp('tools/png.mjs');
const FR = await imp('public/tools/run-frames/frames.js');
const { SHEETS } = await imp('public/tools/run-frames/tables.js');
const { layIn } = await imp('tools/art/runframes-layin.mjs');

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail)));
};
const PLAYER = path.join(ROOT, 'public/sprites/player');
const readImg = (f) => { const d = decode(fs.readFileSync(f)); return { w: d.width, h: d.height, data: d.data }; };
const sig = (img) => crypto.createHash('sha256').update(FR.sigBytes(img)).digest('hex');
const pngUrl = (img) => 'data:image/png;base64,' + encode({ width: img.w, height: img.h, data: img.data }).toString('base64');
const same = (a, b) => a.w === b.w && a.h === b.h && Buffer.from(a.data).equals(Buffer.from(b.data));

/* a remake: today's frame mirrored left to right, solid (a different picture
   in every row, in the frame's own colours) */
function remakeOf(img) {
  const out = FR.blank(img.w, img.h);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const i = (y * img.w + x) * 4, j = (y * img.w + (img.w - 1 - x)) * 4;
    if (img.data[j + 3] < 128) continue;
    out.data.set(img.data.subarray(j, j + 3), i); out.data[i + 3] = 255;
  }
  return out;
}

/* ---- 5. the tables ---- */
for (const s of SHEETS) {
  const im = readImg(path.join(PLAYER, s.sheet + '.png'));
  check(`5. ${s.sheet}: ${s.frames} frames in the page's tables`, im.w === s.frames * FR.CELL && im.h === FR.CELL, { w: im.w, h: im.h });
}
check('5. the run is 121 frames', SHEETS.reduce((n, s) => n + s.frames, 0) === 121, SHEETS.map((s) => s.frames));

/* ---- 1. the form ---- */
{
  const good = { sheet: 'jog-south', frame: 0, was: 'a'.repeat(64), png: 'data:image/png;base64,AAAA' };
  const bad = (frames, extra) => FR.checkPack({ kind: FR.PACK_KIND, v: FR.PACK_V, frames, ...extra }, SHEETS);
  check('1. a good frame reads', bad([good]).frames.length === 1 && !bad([good]).errors.length);
  check('1. another kind of file refused', !FR.checkPack({ kind: 'x', v: 1, frames: [good] }, SHEETS).frames.length);
  check('1. another version refused', !bad([good], { v: 2 }).frames.length);
  for (const [why, f] of [
    ['__proto__ as a sheet', { ...good, sheet: '__proto__' }],
    ['a sheet that is not the run', { ...good, sheet: 'stand-south' }],
    ['a frame past the end', { ...good, frame: 26 }],
    ['a negative frame', { ...good, frame: -1 }],
    ['a frame number that is not whole', { ...good, frame: 1.5 }],
    ['no signature', { ...good, was: 'x' }],
    ['no PNG', { ...good, png: 'data:image/jpeg;base64,AAAA' }],
  ]) check(`1. ${why} refused`, bad([f]).frames.length === 0 && bad([f]).errors.length === 1, bad([f]));
  check('1. a frame twice refused', bad([good, { ...good }]).frames.length === 1 && bad([good, { ...good }]).errors.length === 1);
}

/* ---- 4. the shared rules ---- */
{
  let exact = 0, total = 0, bad = [];
  for (const s of SHEETS) {
    const body = readImg(path.join(PLAYER, s.sheet + '.png'));
    for (const L of s.layers) {
      if (!L.oneToOne) continue;
      const layer = readImg(path.join(PLAYER, `${s.sheet}-${L.part}.png`));
      for (let i = 0; i < s.frames; i++) {
        total++;
        const b = FR.cellOf(body, i);
        const r = FR.carryLayer(b, b, FR.cellOf(layer, i), L.part);
        if (same(r.img, FR.cellOf(layer, i))) exact++; else if (bad.length < 3) bad.push(`${s.sheet}-${L.part} ${i}`);
      }
    }
  }
  check(`4. every layer frame carried onto its own body frame comes back exactly (${exact} of ${total})`, exact === total && total > 100, bad);
  /* blockDown: a pixel-art frame (solid or clear pixels) drawn 8x comes back */
  const f = FR.cellOf(readImg(path.join(PLAYER, 'jog-east.png')), 7);
  for (let p = 0; p < f.w * f.h; p++) { const a = f.data[p * 4 + 3]; if (a < 128) f.data.set([0, 0, 0, 0], p * 4); else f.data[p * 4 + 3] = 255; }
  const big = FR.blank(1024, 1024);
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) big.data.set(f.data.subarray(((y >> 3) * 128 + (x >> 3)) * 4, ((y >> 3) * 128 + (x >> 3)) * 4 + 4), (y * 1024 + x) * 4);
  check('4. a frame drawn 8 times bigger comes back exactly (blockDown)', same(FR.blockDown(big, 128, 128), f));
  const a1 = FR.blank(1, 1), a2 = FR.blank(1, 1);
  a1.data.set([10, 20, 30, 100]); a2.data.set([11, 19, 31, 100]);
  check('4. the signature ignores a half see-through pixel\'s colour', Buffer.from(FR.sigBytes(a1)).equals(Buffer.from(FR.sigBytes(a2))));
  a1.data[3] = 255; a2.data[3] = 255;
  check('4. ...and reads a solid one\'s', !Buffer.from(FR.sigBytes(a1)).equals(Buffer.from(FR.sigBytes(a2))));
}

/* ---- 2 and 3. the lay-in, on a copy ---- */
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runframes-'));
  const files = fs.readdirSync(PLAYER).filter((n) => /^jog-/.test(n));
  for (const n of files) fs.copyFileSync(path.join(PLAYER, n), path.join(dir, n));
  const before = Object.fromEntries(files.map((n) => [n, fs.readFileSync(path.join(dir, n))]));
  const south = readImg(path.join(PLAYER, 'jog-south.png'));
  const east = readImg(path.join(PLAYER, 'jog-east.png'));
  const picks = [['jog-south', south, 5], ['jog-south', south, 25], ['jog-east', east, 0]];
  const made = picks.map(([sheet, img, i]) => ({ sheet, frame: i, old: FR.cellOf(img, i), nu: remakeOf(FR.cellOf(img, i)) }));
  const stale = FR.cellOf(south, 9);
  stale.data[0] ^= 1; stale.data[3] = 255;   /* a frame the page saw differently */
  const pack = { kind: FR.PACK_KIND, v: FR.PACK_V, made: 'test', frames: [
    ...made.map((m) => ({ sheet: m.sheet, frame: m.frame, was: sig(m.old), png: pngUrl(m.nu) })),
    { sheet: 'jog-south', frame: 9, was: sig(stale), png: pngUrl(remakeOf(FR.cellOf(south, 9))) },
  ] };

  const dry = layIn(pack, SHEETS, dir, { dry: true });
  check('3. --dry writes nothing', files.every((n) => fs.readFileSync(path.join(dir, n)).equals(before[n])) && dry.laid.length === 3 && !dry.written.length);

  const rep = layIn(pack, SHEETS, dir);
  check('2. the three frames laid in', rep.laid.length === 3, rep.laid);
  check('3. the frame whose sheet changed since the page signed it is refused', rep.refused.length === 1 && /jog-south frame 9 has changed/.test(rep.refused[0].why), rep.refused);
  check('2. jog-east-head is left, and said', rep.left.length === 1 && /jog-east-head\.png/.test(rep.left[0]), rep.left);
  const changed = new Set(['jog-south.png', 'jog-south-legs.png', 'jog-south-head.png', 'jog-east.png', 'jog-east-legs.png']);
  for (const n of files.filter((x) => x.endsWith('.png'))) {
    const p = path.join(dir, n);
    if (!changed.has(n)) { check(`2. ${n} not rewritten`, fs.readFileSync(p).equals(before[n])); continue; }
    const was = (() => { const d = decode(before[n]); return { w: d.width, h: d.height, data: d.data }; })();
    const now = readImg(p);
    const sheet = n.replace(/(-legs|-head)?\.png$/, '');
    const cells = new Set(made.filter((m) => m.sheet === sheet).map((m) => m.frame));
    let other = 0, cellsDiff = 0;
    for (let i = 0; i < was.w / FR.CELL; i++) {
      const eq = same(FR.cellOf(was, i), FR.cellOf(now, i));
      if (cells.has(i)) { if (!eq) cellsDiff++; } else if (!eq) other++;
    }
    check(`2. ${n}: every frame not remade identical, pixel for pixel`, other === 0 && was.w === now.w && was.h === now.h, { other });
    if (!/-(legs|head)/.test(n)) {
      const exact = made.filter((m) => m.sheet === sheet).every((m) => same(FR.cellOf(now, m.frame), m.nu));
      check(`2. ${n}: each remade cell is exactly the picture given`, exact);
    } else check(`2. ${n}: the remade frames' layer cells were carried over`, cellsDiff === cells.size, { cellsDiff });
    const twin = p.replace(/\.png$/, '.webp');
    check(`2. ${n}: its stale .webp twin removed`, !fs.existsSync(twin));
  }
  const kept = files.filter((n) => n.endsWith('.webp') && !changed.has(n.replace(/\.webp$/, '.png')));
  check('2. the unchanged sheets keep their .webp twins', kept.every((n) => fs.existsSync(path.join(dir, n))) && kept.length > 0, kept.length);
  fs.rmSync(dir, { recursive: true, force: true });
}


/* ---- 6. the neck's tie (the orchestrator, 23:15 UTC: ART 4 saw the bottom jump 24 px) ---- */
{
  const F = 64;
  /* a head 30 wide (rows 0-11, the widest), a neck 8 wide (12-13), a body
     20 wide (14-29), then a waist (30-35) whose width each case sets */
  const shapeHead = (waist) => {
    const m = new Uint8Array(F * F);
    const row = (y, w) => { for (let x = 32 - (w >> 1); x < 32 - (w >> 1) + w; x++) m[y * F + x] = 1; };
    for (let y = 0; y < 12; y++) row(y, 30);
    for (let y = 12; y < 14; y++) row(y, 8);
    for (let y = 14; y < 30; y++) row(y, 20);
    for (let y = 30; y < 36; y++) row(y, waist);
    return m;
  };
  const today = FR.headBoxOf(shapeHead(8), F);
  check('6. today\'s frame keeps the rule exactly: the first row of the least width (the neck)', today && today.bottom === 12, today);
  const old = FR.headBoxOf(shapeHead(7), F);
  check('6. ...and without today\'s neck a lower row one px narrower takes it (the jump ART 4 saw)', old && old.bottom === 30, old);
  const b = FR.headBoxOf(shapeHead(7), F, today.bottom), c = FR.headBoxOf(shapeHead(6), F, today.bottom);
  check('6. a remake whose lower row is ONE px narrower keeps today\'s neck', b && b.bottom === 12, b);
  check('6. ...TWO px narrower (the tie) still keeps it', c && c.bottom === 12, c);
  const d = FR.headBoxOf(shapeHead(5), F, today.bottom);
  check('6. a lower row MORE than the tie narrower is the neck (a real change, still seen)', d && d.bottom === 30, d);
  const lowNeck = FR.headBoxOf(shapeHead(7), F, 30);
  check('6. the tie goes to the row nearest today\'s neck, whichever side', lowNeck && lowNeck.bottom === 30, lowNeck);
}

/* ---- 7. held to today's outline (ART 4's rule) ---- */
{
  const today = FR.cellOf(readImg(path.join(PLAYER, 'jog-southwest.png')), 4);
  /* the remake: today's colours shifted one px right, solid, a stray pixel far off */
  const pic = FR.blank(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 1; x < 128; x++) {
    const j = (y * 128 + x - 1) * 4, i = (y * 128 + x) * 4;
    if (today.data[j + 3] > 128) { pic.data.set(today.data.subarray(j, j + 3), i); pic.data[i + 3] = 255; }
  }
  pic.data.set([255, 0, 0, 255], (2 * 128 + 2) * 4);
  const h = FR.holdToOutline(pic, today);
  let alphaSame = true, inside = 0;
  for (let p = 0; p < 128 * 128; p++) { if (h.img.data[p * 4 + 3] !== today.data[p * 4 + 3]) alphaSame = false; if (today.data[p * 4 + 3]) inside++; }
  check('7. held: every pixel takes today\'s alpha exactly', alphaSame);
  check('7. held: the stray pixel outside him is dropped, the edge he left is filled', h.dropped >= 1 && h.filled > 0 && h.kept + h.filled === inside, { kept: h.kept, filled: h.filled, dropped: h.dropped, inside });
}


/* ---- 8. colours locked to today's (draft #2551 part 9) ---- */
{
  const sheet = readImg(path.join(PLAYER, 'jog-north.png'));
  const roleOf = (img) => (p) => { const i = p * 4; return img.data[i] > img.data[i + 2] + 30 ? 1 : 0; };   /* a made-up two-role split */
  const pal = [new Set(), new Set()];
  for (let k = 0; k < sheet.w / FR.CELL; k++) {
    const f = FR.cellOf(sheet, k), r = roleOf(f);
    for (let p = 0; p < 128 * 128; p++) if (f.data[p * 4 + 3] === 255) pal[r(p)].add((f.data[p * 4] << 16) | (f.data[p * 4 + 1] << 8) | f.data[p * 4 + 2]);
  }
  const palettes = pal.map((x) => [...x]);
  const today = FR.cellOf(sheet, 3);
  const before = Buffer.from(today.data);
  const same0 = FR.lockColours(today, roleOf(FR.cellOf(sheet, 3)), palettes);
  check('8. today\'s frame locked to its own sheet\'s colours is unchanged', Buffer.from(today.data).equals(before) && same0.changed === 0, same0);
  const drift = FR.cellOf(sheet, 3);
  for (let p = 0; p < 128 * 128; p++) if (drift.data[p * 4 + 3]) { drift.data[p * 4] = Math.min(255, drift.data[p * 4] + 7); drift.data[p * 4 + 2] = Math.max(0, drift.data[p * 4 + 2] - 5); }
  const roles = roleOf(FR.cellOf(sheet, 3));
  const r = FR.lockColours(drift, roles, palettes);
  let outside = 0;
  for (let p = 0; p < 128 * 128; p++) {
    if (!drift.data[p * 4 + 3]) continue;
    const c = (drift.data[p * 4] << 16) | (drift.data[p * 4 + 1] << 8) | drift.data[p * 4 + 2];
    if (!pal[roles(p)].has(c)) outside++;
  }
  check('8. a frame a shade off: every pixel takes a colour its role already has', outside === 0 && r.changed > 0, { outside, changed: r.changed });
}

if (failed) { console.log(`runframes: ${failed} failed`); process.exit(1); }
console.log('runframes: all passed');
