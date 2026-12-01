/* ═══ v2.3.6930: NO TOP BAR; THE FRAMED HUD; YOUR NAME PLATE BACK (card OG, part 9) ═══
 *
 * The owner, 2026-12-01: "remove the whole top bar and move its controls into
 * More ... Use this for the player HUD and just fill the resource bars. Put
 * the player name and level back as the name plate below your character".
 * The rules are src/game/topBar.js; this suite holds what they DO:
 *   1. the switch: no bar by default under the former look, `?topbar=1` the
 *      bar; the new frame (`?ui2=1`) keeps its bar either way;
 *   2. the frame's layout is the PICTURE's: the cutter's survey of the
 *      owner's sheet, run again here, gives the holes the HUD reads (never
 *      typed by hand), the window above three slots inside the frame, top to
 *      bottom HP, MP, EN; the file is 2 px a CSS px, 256 colours or fewer;
 *   3. the fills: a value's share of its slot, whole half-pixels, 0 to full;
 *      the numbers on them (the owner's later word), no words or pictures;
 *   4. your plate: drawn with the framed HUD, not under `?topbar=1`'s HUD;
 *   5. the spin on More: a tile only while a spin is ready, with no bar;
 *   6. the frame loads behind the loading screen (controlsPreload.js), and
 *      the old ring's pieces do not with it.
 *   node tools/guards/hud-frame.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const M = await import(path.join(ROOT, 'src', 'game', 'topBar.js'));
const PLATE = await import(path.join(ROOT, 'src', 'game', 'ownPlate.js'));
const CUT = await import(path.join(ROOT, 'tools', 'art', 'cut-hudframe.mjs'));
import { inflateSync } from 'node:zlib';
const { HUD_FRAME_ART: ART } = await import(path.join(ROOT, 'src', 'data', 'hudFrameArt.js'));

let failed = 0;
function check(name, ok, got) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (got === undefined ? '' : '  ' + JSON.stringify(got))); }
}
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ── 1. the switch ── */
check('1a no top bar by default under the former look', M.topBarLive(false, '') === false && M.hudFrameLive(false, '') === true);
check('1b ?topbar=1 brings the bar back', M.topBarLive(false, '?topbar=1') === true && M.hudFrameLive(false, '?topbar=1') === false);
check('1c ?topbar=0 is the default', M.topBarLive(false, '?topbar=0') === false);
check('1d the new frame keeps its bar', M.topBarLive(true, '') === true && M.hudFrameLive(true, '') === false);

/* ── 2. the layout is the picture's ── */
/* the sheet read here, not through finish.mjs readRgba (it asks ffprobe, which CI's box has not): an
   8-bit RGBA PNG, not interlaced (the owner's sheet; anything else is said, not guessed) */
function readSheet(file) {
  const b = fs.readFileSync(file);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  if (b[24] !== 8 || b[25] !== 6 || b[28] !== 0) throw new Error(`the sheet: depth ${b[24]}, colour type ${b[25]}, interlace ${b[28]} (8-bit RGBA, not interlaced, wanted)`);
  const parts = [];
  for (let at = 8; at + 8 <= b.length;) { const n = b.readUInt32BE(at), t = b.toString('latin1', at + 4, at + 8); if (t === 'IDAT') parts.push(b.subarray(at + 8, at + 8 + n)); at += 12 + n; }
  const raw = inflateSync(Buffer.concat(parts)), st = w * 4, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], row = y * (st + 1) + 1;
    for (let x = 0; x < st; x++) {
      const a = x >= 4 ? d[y * st + x - 4] : 0, up = y > 0 ? d[(y - 1) * st + x] : 0, c = x >= 4 && y > 0 ? d[(y - 1) * st + x - 4] : 0;
      const v = raw[row + x];
      let o;
      if (f === 0) o = v; else if (f === 1) o = v + a; else if (f === 2) o = v + up; else if (f === 3) o = v + ((a + up) >> 1);
      else { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); o = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
      d[y * st + x] = o & 255;
    }
  }
  return { w, h, d };
}
const s = readSheet(path.join(ROOT, CUT.SRC));
const sv = CUT.survey(s);
const K = CUT.FRAME_CSS_H / sv.p.h;
const css = (v) => Math.round(v * K * 10) / 10;
const same = (a, b) => ['x', 'y', 'w', 'h', 'r'].every((k) => Math.abs(css(a[k]) - b[k]) < 0.11);
check('2a the window is the picture\'s hole', same(sv.win, ART.window), { cut: sv.win, data: ART.window });
check('2b the three slots are the picture\'s holes', sv.slots.length === 3 && sv.slots.every((b, i) => same(b, ART.slots[i])), ART.slots);
const F = M.HUD_FRAME;
check('2c the layout reads the data', F.W === ART.css.w && F.H === ART.css.h && F.SLOTS.length === 3 && F.WINDOW.w === ART.window.w);
const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= F.W + 0.01 && b.y + b.h <= F.H + 0.01;
check('2d the window and the slots inside the frame', inside(F.WINDOW) && F.SLOTS.every(inside));
check('2e the window above the slots; the slots top to bottom, apart', F.SLOTS[0].y >= F.WINDOW.y + F.WINDOW.h
  && F.SLOTS[1].y >= F.SLOTS[0].y + F.SLOTS[0].h && F.SLOTS[2].y >= F.SLOTS[1].y + F.SLOTS[1].h);
check('2f HP, MP, EN top to bottom', M.FRAME_VITALS.join(',') === 'hp,mana,stamina');
check('2g the file 2 px a CSS px', ART.h === Math.round(F.H * 2) && Math.abs(ART.w - F.W * 2) <= 1, ART);
const png = fs.readFileSync(path.join(ROOT, 'public', 'ui', 'hud', 'frame.png'));
/* a palette PNG: colour type 3 in IHDR, its PLTE 3 bytes a colour */
const ctype = png[25];
const plte = png.indexOf(Buffer.from('PLTE'));
const ncol = plte > 0 ? png.readUInt32BE(plte - 4) / 3 : 999;
check('2h the file is a palette of 256 colours or fewer', ctype === 3 && ncol <= 256, { ctype, ncol });
check('2i the file is the data\'s', png.length === ART.bytes, { file: png.length, data: ART.bytes });
check('2j never larger than v2.3.6923\'s face, name and bars (124 x 113)', F.W <= 124 && F.H <= 113);

/* ── 3. the fills ── */
const sl = { w: 80 };
check('3a empty is 0, full is the slot', M.slotFillPx(sl, 0, 1) === 0 && M.slotFillPx(sl, 1, 1) === 80 && M.slotFillPx(sl, 1, 1.5) === 120);
check('3b out of range held, not drawn past', M.slotFillPx(sl, 2, 1) === 80 && M.slotFillPx(sl, -1, 1) === 0 && M.slotFillPx(sl, NaN, 1) === 0);
check('3c half-pixels: a tiny change that moves no pixel draws nothing new', M.slotFillPx(sl, 0.5, 1) === M.slotFillPx(sl, 0.501, 1));
const hf = read('src/ui/hud/HudFrame.jsx');
check('3d the numbers on the bars (the owner: "Keep the numbers on the bars"), no words or pictures', />\{f\.cur\}\/\{f\.max\}</.test(hf) && !/VITAL_LABEL|VITAL_ICONS/.test(hf));
check('3e the fills are a transform', /transform: 'scaleX\(/.test(hf) && !/width: f\.w/.test(hf));
check('3f the frame drawn OVER the face and the fills (last)', hf.lastIndexOf('HUD_FRAME_URL') > hf.lastIndexOf('<Fills') && hf.lastIndexOf('<Fills') > hf.indexOf('data-hudframe-face'));

/* ── 4. your plate ── */
check('4a with the framed HUD your plate is drawn', PLATE.nameDrawn({ self: true, hudOn: true, ownPlate: false, framed: true }) === true);
check('4b with ?topbar=1\'s HUD it is not (as before)', PLATE.nameDrawn({ self: true, hudOn: true, ownPlate: false, framed: false }) === false);
check('4c another player\'s plate unchanged', PLATE.nameDrawn({ self: false, hudOn: true, framed: false }) === true);

/* ── 5. the spin on More ── */
const ready = { known: true, avail: true, open: false };
const caps = { _serverCaps: { loginspin: 1 } };
check('5a a ready spin is a tile, with no bar', M.spinOnMore(caps, false, ready) === 1);
check('5b none once spent', M.spinOnMore(caps, false, { ...ready, avail: false }) === 0);
check('5c none where the worker cannot spin', M.spinOnMore({ _serverCaps: {} }, false, ready) === 0 && M.spinOnMore({}, false, ready) === 0);
check('5d none under the new frame (its bar has the button)', M.spinOnMore(caps, true, ready) === 0);
const more = read('src/ui/mobile/dash/MorePanel.jsx');
check('5e More draws it and opens the wheel', /spinOnMore\(S, ui2FrameOn\(\), loginSpinBus\.get\(\)\) \? \['spin'\]/.test(more) && /if \(id === 'spin'\) \{ loginSpinBus\.open\(\); return; \}/.test(more));
check('5f More\'s badge counts it', /more: notifUnread\(Sb\) \+ spinOnMore\(Sb, ui2FrameOn\(\), loginSpinBus\.get\(\)\)/.test(read('src/ui/mobile/BottomDashboard.jsx')));

/* ── 6. loaded behind the loading screen ── */
const pre = read('src/rendering/controlsPreload.js');
check('6a the frame is warmed with the controls; the ring\'s pieces only without it',
  /if \(hudFrameLive\(ui2FrameOn\(\)\)\) urls\.push\(HUD_FRAME_URL\);\s*else urls\.push\(\.\.\.HUD_ART_URLS\);/.test(pre));
check('6b the URL names the file', M.HUD_FRAME_URL.split('?')[0] === '/ui/hud/frame.png');

/* ── 7. the bar's stand-in ── */
const zh = read('src/ui/mobile/ZoneHeader.jsx');
check('7a the bar draws its stand-in when it is off', /if \(!topBarLive\(ui2FrameOn\(\)\)\) \{\s*return \(\s*<NoTopBar/.test(zh));
check('7b the minimap and the death strip measure the top edge with no bar',
  read('src/rendering/systems/minimapRenderer.js').includes("querySelector('.bt-zone-header, [data-top-edge]')")
  && read('src/ui/mobile/deathStripPlace.js').includes("querySelector('.bt-zone-header, [data-top-edge]')"));
check('7c the HUD is the Test panel\'s door', /data-dev-door="1"/.test(hf) && /hold\.held\(\)/.test(hf));

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
