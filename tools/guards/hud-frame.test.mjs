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
 *   8. v2.3.6934 (card OG part 14; the owner: "Connect them all to the right
 *      of it and give them more room by lengthening them and making font
 *      larger"): the bars out by default (`?barsout=0` back in the frame);
 *      the face's frame is the picture's own top mirrored (no slots), its
 *      window as tall; the bars sit right of the face, inside the room up to
 *      the minimap's air, longer than the slots were, their numbers bigger;
 *      the plate tucks under the face's frame; your plate a third lower.
 *   9. v2.3.6946 (card OG part 26; the owner: "Shorten HUD resource bar and
 *      container areas by 50% lengthwise. Make character portrait not get cut
 *      off by container"): the bars half of v2.3.6934's on three phones and
 *      sideways, the plate ending with them, the face's size kept; a number
 *      that no longer fits shows the current value, never a font under 11 px;
 *      the portrait drawn whole over the frame (its top above the window's,
 *      its bottom on the window's, clear of the bars), `?hudshort=0` today's.
 *  10. v2.3.6957 (card OG part 36; the owner, 2026-12-02: "Shrink the
 *      portrait of character in HUD by about 15%"): the face's frame and the
 *      head 0.85 of today's side on three phones and sideways, from the
 *      group's top left; the bars, their numbers, the plate's height and the
 *      scale today's; the bars snug against the smaller frame (the same
 *      lead), the group narrower by the face's freed width; the plate's bare
 *      end rounded; `?headsize=0` today's exactly; the wiring in HudFrame.jsx;
 *      and the dodges, planted into a copy of topBar.js, each red.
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
  /if \(hudFrameLive\(ui2FrameOn\(\)\)\) urls\.push\(barsOutLive\(\) \? HUD_FACE_URL : HUD_FRAME_URL\);\s*else urls\.push\(\.\.\.HUD_ART_URLS\);/.test(pre));   /* v2.3.6934: face.png with the bars out */
check('6b the URL names the file', M.HUD_FRAME_URL.split('?')[0] === '/ui/hud/frame.png');

/* ── 7. the bar's stand-in ── */
const zh = read('src/ui/mobile/ZoneHeader.jsx');
check('7a the bar draws its stand-in when it is off', /if \(!topBarLive\(ui2FrameOn\(\)\)\) \{\s*return \(\s*<NoTopBar/.test(zh));
check('7b the minimap and the death strip measure the top edge with no bar',
  read('src/rendering/systems/minimapRenderer.js').includes("querySelector('.bt-zone-header, [data-top-edge]')")
  && read('src/ui/mobile/deathStripPlace.js').includes("querySelector('.bt-zone-header, [data-top-edge]')"));
check('7c the HUD is the Test panel\'s door', /data-dev-door="1"/.test(hf) && /hold\.held\(\)/.test(hf));

/* ── 8. the bars out to the right (v2.3.6934) ── */
{
  const { HUD_FACE_ART: FA } = await import(path.join(ROOT, 'src', 'data', 'hudFaceArt.js'));
  const FX = await import(path.join(ROOT, 'src', 'rendering', 'ownPlateFx.js')).catch(() => null);
  check('8a the bars out by default; ?barsout=0 puts them back', M.barsOutLive('') === true && M.barsOutLive('?barsout=0') === false);
  check('8b the face\'s frame: the frame\'s width, its window as tall and wide, no slots', FA.w === ART.w && FA.css.w === ART.css.w && FA.css.h < ART.css.h
    && FA.window.w === ART.window.w && Math.abs(FA.window.h - ART.window.h) < 0.5 && FA.window.y === ART.window.y && FA.css.h === FA.h / 2, FA);
  const png = fs.readFileSync(path.join(ROOT, 'public', 'ui', 'hud', 'face.png'));
  check('8c face.png is the data\'s size, a palette PNG', png.readUInt32BE(16) === FA.w && png.readUInt32BE(20) === FA.h && png[25] === 3 && png.length === FA.bytes, { w: png.readUInt32BE(16), h: png.readUInt32BE(20), t: png[25] });
  for (const [who, vw] of [['iPhone 390', 390], ['iPhone 430', 430], ['small 360', 360]]) {
    const avail = vw - 132 - 16;
    const k = M.frameScale({ worldW: vw, short: false, worldH: 700, on: true, h: M.HUD_FACE.H }, (await import(path.join(ROOT, 'src', 'game', 'bigHud.js'))).hudScale).k;
    const g = M.barsGroup({ k, avail });
    const old = ART.slots[0].w * k;
    check(`8d ${who}: the group inside the room to the minimap (${g.w} <= ${avail}), the bars longer than the slots were (${g.bars[0].w} > ${old.toFixed(1)})`,
      g.w <= avail + 0.01 && g.bars[0].w > old && g.bars.every((b) => b.x >= g.faceW), { g: { w: g.w, k: g.k, bars: g.bars } });
    const oldFs = Math.max(8, ART.slots[0].h * k * 1.3);
    check(`8e ${who}: the numbers bigger (${g.fs} > ${oldFs.toFixed(1)} px) and inside their bars`, g.fs > oldFs && g.fs <= g.bars[0].h, { fs: g.fs, h: g.bars[0].h });
  }
  const g = M.barsGroup({ k: 1, avail: Infinity });
  check('8f with room to spare the run is RUN_MAX; three bars inside the window\'s height, top to bottom',
    g.w === M.HUD_FACE.W + M.HUD_BARS.RUN_MAX && g.bars[2].y + g.bars[2].h <= M.HUD_FACE.WINDOW.y + M.HUD_FACE.WINDOW.h && g.bars[0].y >= M.HUD_FACE.WINDOW.y && g.bars[0].y < g.bars[1].y, g);
  check('8g the plate starts under the face\'s frame (past its corner) and ends at the group\'s right', g.plate.x < g.faceW - 12.5 && g.plate.x + g.plate.w === g.w, g.plate);
  check('8h a fill is a share of its bar, whole half-pixels', M.barFillPx(g.bars[0], 0.5) === Math.round(g.bars[0].w * 0.5 * 2) / 2 && M.barFillPx(g.bars[0], 2) === g.bars[0].w && M.barFillPx(g.bars[0], -1) === 0);
  check('8i sideways the chips stand beside the whole group', M.groupBesideLeft(g) === Math.round(16 + g.w) && M.groupStack(g) === Math.round(g.h + 4));
  const hf8 = read('src/ui/hud/HudFrame.jsx');
  check('8j the HUD draws the plate first (under the face) and face.png over it', hf8.indexOf('<Bars g={g}') < hf8.indexOf('bt-hudframe__window" data-hudframe-face') && /src=\{HUD_FACE_URL\}/.test(hf8));
  /* v2.3.6942 (card OG part 22): the plate hangs from the standing boots' row, clear of the walk's lowest
     pixel and the plate's rim (12 units at least), more on the board; the renderer passes the boots */
  const er8 = [...(await import('./lib/filesOf.mjs')).readSystem('render').values()].join('\n');   /* read by system (tests-by-system) */
  check('8k your plate clear under the boots (v2.3.6942: from the boots\' row, more on the board)',
    (FX ? FX.ownPlateFeetY(42, false) >= 54 && FX.ownPlateFeetY(42, true) >= FX.ownPlateFeetY(42, false) + 10 && FX.ownPlateFeetY(50, false) > FX.ownPlateFeetY(42, false)
      : /OWN_PLATE_CLEAR = 1[2-9]/.test(read('src/rendering/ownPlateFx.js')))
    && /ownPlateFeetY\(_feetOffsetUnits\(_STAND_SOUTH\) \/ \(Math\.abs\(display\._uiLayer\.scale\.y\) \|\| 1\), !!\(S\._ride && S\._ride\.on\)\)/.test(er8),
    FX ? { stand: FX.ownPlateFeetY(42, false), board: FX.ownPlateFeetY(42, true) } : 'source');
}

/* ── 9. half as long; the face on top (v2.3.6946) ── */
{
  const BH = await import(path.join(ROOT, 'src', 'game', 'bigHud.js'));
  check('9a short by default; ?hudshort=0 the long bars', M.hudShortLive('') === true && M.hudShortLive('?hudshort=0') === false);
  const cases = [['iPhone 390', 390, false], ['iPhone 430', 430, false], ['small 360', 360, false], ['sideways 844', 844, true]];
  for (const [who, vw, side] of cases) {
    const k = side ? 0.92 : M.frameScale({ worldW: vw, short: false, worldH: 700, on: true, h: M.HUD_FACE.H }, BH.hudScale).k;
    const avail = side ? Infinity : vw - 132 - 16;
    const L = M.barsGroup({ k, avail }), S = M.barsGroup({ k, avail, short: true });
    check(`9b ${who}: the bars half as long (${L.bars[0].w} -> ${S.bars[0].w}), the face, the bars' height and the numbers' size kept`,
      Math.abs(S.bars[0].w - L.bars[0].w / 2) <= 0.5 && S.k === L.k && S.faceW === L.faceW && S.bars[0].h === L.bars[0].h && S.fs === L.fs && S.fs >= 11, { L: L.bars[0], S: S.bars[0], fs: S.fs });
    const tail = (M.HUD_BARS.IN_X + M.HUD_BARS.TAIL) * S.k;
    check(`9c ${who}: the plate ends with the bars (its run ${(L.w - L.faceW).toFixed(1)} -> ${(S.w - S.faceW).toFixed(1)}), from under the face`,
      Math.abs(S.w - (S.bars[0].x + S.bars[0].w + tail)) <= 0.5 && S.plate.x === L.plate.x && S.plate.x + S.plate.w === S.w && S.w < L.w, { w: S.w, plate: S.plate });
  }
  check('9d a number that fits stays "current/max"; past the bar the current value alone',
    M.barNumText(102, 102, 62, 14.4) === '102/102' && M.barNumText(50, 50, 62, 14.4) === '50/50' && M.barNumText(1200, 1250, 62, 14.4) === '1200' && M.barNumText(1200, 1250, 91, 13.2) === '1200/1250');
  for (const k of [0.88, 1, 1.17]) {
    const W = M.HUD_FACE.WINDOW, h = M.headBox(k), g = M.barsGroup({ k, short: true });
    check(`9e k ${k}: the portrait whole over the frame: its top above the window's (by ${h.over} px), inside the HUD, its clip ending on the window's bottom, clear of the bars`,
      h.y < W.y * k && h.y >= 0 && h.over > 0 && Math.abs(h.y + h.bottom - (W.y + W.h) * k) < 0.02 && h.x >= 0 && h.x + h.w <= g.bars[0].x && h.x < W.x * k && /^polygon\(/.test(h.clip), h);
  }
  const hf9 = read('src/ui/hud/HudFrame.jsx');
  check('9f the face drawn last (over face.png), its clip a polygon (no Sprite mask: a DOM picture)',
    hf9.lastIndexOf('data-hudframe-head="1"') > hf9.indexOf('className="bt-hudframe__pic" src={HUD_FACE_URL}') && /clipPath: head\.clip/.test(hf9));
}

/* ── 10. v2.3.6957: the portrait about 15% smaller ── */
{
  const os = await import('node:os');
  const { pathToFileURL } = await import('node:url');
  const BH = await import(path.join(ROOT, 'src', 'game', 'bigHud.js'));
  const cases = [['iPhone 430', 430, false], ['iPhone 390', 390, false], ['small 360', 360, false], ['sideways 844', 844, true]];
  const behave = (T) => {
    const bad = [];
    try {
      if (T.HEAD_SIZE.K !== 0.85) bad.push('K is not 0.85 (' + T.HEAD_SIZE.K + ')');
      /* v2.3.6959: the 0.85 is `?headsize=1` now; the size before v2.3.6957 the default (card OG part 38) */
      if (T.headSizeLive('') !== false || T.headSizeLive('?headsize=1') !== true || T.headSizeLive('?headsize=0') !== false) bad.push('the switch: not off by default, or ?headsize=1 not the 0.85');
      if (T.headShare(true) !== 0.85 || T.headShare(false) !== 1) bad.push('headShare not K on, 1 off');
      for (const [who, vw, side] of cases) {
        const k = side ? 0.92 : T.frameScale({ worldW: vw, short: false, worldH: 700, on: true, h: T.HUD_FACE.H }, BH.hudScale).k;
        const avail = side ? Infinity : vw - 132 - 16;
        for (const short of [true, false]) {
          const A = T.barsGroup({ k, avail, short }), Z = T.barsGroup({ k, avail, short, head: T.headShare(true) });
          const tag = who + (short ? '' : ' long');
          if (Math.abs(Z.faceW - A.faceW * 0.85) > 0.02 || Math.abs(Z.faceH - A.faceH * 0.85) > 0.02) bad.push(tag + ': the face ' + A.faceW + 'x' + A.faceH + ' -> ' + Z.faceW + 'x' + Z.faceH + ', not 0.85');
          if (Math.abs(Z.fk - A.k * 0.85) > 0.01) bad.push(tag + ': the face\'s scale ' + Z.fk + ' not 0.85 of ' + A.k);
          if (Z.k !== A.k || Z.h !== A.h || Z.plate.h !== A.plate.h || Z.fs !== A.fs || Z.plate.edge !== A.plate.edge) bad.push(tag + ': the scale, the height, the plate or the numbers moved');
          Z.bars.forEach((b, i) => {
            const a = A.bars[i];
            if (b.w !== a.w || b.h !== a.h || b.y !== a.y) bad.push(tag + ': bar ' + i + ' not today\'s size or row');
            if (Math.abs((b.x - Z.faceW) - (a.x - A.faceW)) > 0.02) bad.push(tag + ': bar ' + i + ' not as near the frame as before (' + (a.x - A.faceW) + ' -> ' + (b.x - Z.faceW) + ')');
          });
          if (Math.abs((A.w - Z.w) - (A.faceW - Z.faceW)) > 0.51) bad.push(tag + ': the group not narrower by the face\'s freed width (' + A.w + ' -> ' + Z.w + ')');
          if (!(Z.plate.x < Z.faceW && Z.plate.x + Z.plate.w === Z.w)) bad.push(tag + ': the plate not from under the face to the group\'s right');
          if (!(Z.plate.round > 0) || A.plate.round !== 0 || A.plate.clip !== null || Z.plate.clip !== 'inset(0px 0px 0px 0px round ' + Z.plate.round + 'px 0px 0px ' + Z.plate.round + 'px)') bad.push(tag + ': the bare end not rounded (or rounded at today\'s size)');
          const h = T.headBox(Z.fk), h0 = T.headBox(A.k);
          if (Math.abs(h.w - h0.w * 0.85) > 0.02 || h.y < 0 || h.x < 0 || h.x + h.w > Z.bars[0].x) bad.push(tag + ': the head not 0.85, or off the corner, or over the bars');
        }
        const O = T.barsGroup({ k, avail, short: true, head: T.headShare(false) }), A = T.barsGroup({ k, avail, short: true });
        if (JSON.stringify(O) !== JSON.stringify(A)) bad.push(who + ': ?headsize=0 not today\'s exactly');
      }
    } catch (e) { bad.push('threw ' + e.message); }
    return bad;
  };
  const b0 = behave(M);
  check('10a-f the portrait 0.85, the bars kept and snug, the plate\'s end rounded, ?headsize=0 today\'s (430, 390, 360, sideways; short and long)', b0.length === 0, b0.join('\n     '));
  const hf = read('src/ui/hud/HudFrame.jsx');
  const wired = (x) => /barsGroup\(\{ k: sc\.k, avail: sc\.avail, short: shortOn, head: headShare\(headSizeLive\(\)\) \}\)/.test(x)
    && /const head = shortOn \? headBox\(fk, W\) : null;/.test(x) && /left: px\(W\.x, fk\), top: px\(W\.y, fk\), width: px\(W\.w, fk\), height: px\(W\.h, fk\)/.test(x)
    && /clipPath: P\.clip, WebkitClipPath: P\.clip/.test(x) && !/getBoundingClientRect|clientWidth|offsetWidth/.test(x);
  check('10g HudFrame.jsx: the group asked with the head\'s share and the switch, the head and the window at the face\'s scale, the plate\'s end clipped, nothing measured', wired(hf));
  /* the plants: each dodge into a copy of topBar.js (its imports made absolute), seen red */
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'headsize-'));
  let n = 0;
  const src0 = read('src/game/topBar.js');
  const plant = async (name, pairs) => {
    let src = src0;
    for (const [a, b] of pairs) { if (src.indexOf(a) < 0) { check('10 plant "' + name + '" finds its text', false, a); return; } src = src.split(a).join(b); }
    src = src.replace(/from '(\.\.?\/[^']+)'/g, (m0, rel) => `from '${pathToFileURL(path.join(ROOT, 'src/game', rel)).href}'`);
    const f = path.join(TMP, 'p' + (n++) + '.mjs');
    fs.writeFileSync(f, src);
    check('10 plant red: ' + name, behave(await import(pathToFileURL(f).href)).length > 0);
  };
  await plant('the bars shrink with the face', [['  let s = k > 0 ? k : 1;\n  if (Number.isFinite(avail)', '  let s = (k > 0 ? k : 1) * (head > 0 && head < 1 ? head : 1);\n  if (Number.isFinite(avail)']]);
  await plant('a gap: the bars left where they were', [['  const x0 = r2(faceW + B.LEAD * s);', '  const x0 = x0full;']]);
  await plant('the plate as short as the face', [['    k: s, w, h: plateH, faceW, faceH, fk: s * hk,\n    plate: { x: plateX, w: r2(w - plateX), h: plateH,', '    k: s, w, h: faceH, faceW, faceH, fk: s * hk,\n    plate: { x: plateX, w: r2(w - plateX), h: faceH,']]);
  await plant('the run reckoned from the smaller face (longer bars)', [['  const room = Number.isFinite(avail) && avail > 0 ? avail - fullW : Infinity;', '  const room = Number.isFinite(avail) && avail > 0 ? avail - faceW : Infinity;'], ['  let w = Math.floor((fullW + run) * 2) / 2;', '  let w = Math.floor((faceW + run) * 2) / 2;'], ['  const len0 = Math.floor((w - (B.IN_X + B.TAIL) * s - x0full) * 2) / 2;', '  const len0 = Math.floor((w - (B.IN_X + B.TAIL) * s - x0) * 2) / 2;']]);
  await plant('?headsize=0 ignored', [['export function headShare(live) { return live === false ? 1 : HEAD_SIZE.K; }', 'export function headShare(live) { return HEAD_SIZE.K; }']]);
  await plant('the bare end square', [['      clip: hk < 1 ? plateClip(r2(HEAD_SIZE.CORNER * s * hk)) : null },', '      clip: null },']]);
  await plant('a fifth smaller, not about 15%', [['  K: 0.85,', '  K: 0.8,']]);
  const plantHf = (name, a, b) => { if (hf.indexOf(a) < 0) { check('10 plant "' + name + '" finds its text', false, a); return; } check('10 plant red: ' + name, !wired(hf.split(a).join(b))); };
  plantHf('HudFrame: the head at the group\'s scale', 'const head = shortOn ? headBox(fk, W) : null;', 'const head = shortOn ? headBox(k, W) : null;');
  plantHf('HudFrame: the switch not asked', 'head: headShare(headSizeLive())', 'head: headShare(true)');
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* the system's */ }
}

/* v2.3.7240: the default ring reuses the compact envelope. */
{
  check('11a round by default, all explicit older layouts still available', M.hudRingLive('') &&
    ['?hudring=0', '?headsize=1', '?hudshort=0', '?barsout=0'].every((q) => !M.hudRingLive(q)));
  for (const [k, avail] of [[1, 197], [1.2, 242], [1.3, 274], [1.6, 480], [0.92, 600]]) {
    const base = M.barsGroup({ k, avail, short: true });
    const g = M.ringGroup(base);
    check('11b ' + avail + 'px: one smaller housing, no overlap with the ring, icons or minimap',
      g.w === base.w && g.w < avail && g.h < base.h && g.faceH === g.faceW &&
      g.bars.every((b, i) => b.w > base.bars[i].w && b.x - 19 * g.k >= g.ring.x + g.ring.size - 0.01 &&
        b.x + b.w < g.w && b.y > 0 && b.y + b.h < g.h && (!i || b.y > g.bars[i - 1].y + b.h)), g);
    const b = g.bars[0];
    const full = M.ringNumber(1164, 1164, b.w, g.fs);
    const low = M.ringNumber(0, 1164, b.w, g.fs);
    check('11c ' + avail + 'px: same label size from full to empty, partial fill is half width',
      full.text === '1164/1164' && low.text === '0/1164' && full.size === low.size &&
      Math.abs(M.barFillPx(b, 0.5) - b.w / 2) <= 0.25, { full, low });
  }
}

/* v2.3.7244: the phone gauges end at the full-size map, above the location. */
for (const w of [300, 320, 360, 375, 390, 430, 540]) {
  const g = M.phoneRingGroup(w - 132, 101);
  check('12 ' + w + 'px: one bar, room for four-digit pairs, the location and a round portrait',
    g.w + 132 === w && g.h === 101 && g.ring.y + g.ring.size < 73 &&
    g.bars.every((b, i) => b.x - 19 > g.ring.x + g.ring.size && b.x + b.w < g.w &&
      b.y > 0 && b.y + b.h < 73 && (!i || b.y > g.bars[i - 1].y + b.h) &&
      M.ringNumber(1234, 4321, b.w, g.fs).text === '1234/4321'), g);
}
/* v2.3.7320 (card HUDC PR 1, the audit's finding 5): the REAL ring group (barsGroup then ringGroup, as HudFrame.jsx
   lays it out) at the cap's scale is within the review's box: hud-cap.test's 2a/2b hold numbers copied from here */
{
  const CAP = await import(path.join(ROOT, 'src', 'game', 'hudCap.js'));
  for (const [kind, q, avail] of [['side', { phone: true, short: true }, 604], ['tablet', { phone: false }, 1032]]) {
    const c = CAP.hudCapK(q);
    const box = kind === 'side' ? CAP.HUD_CAP.SIDE : CAP.HUD_CAP.TABLET;
    const g = M.ringGroup(M.barsGroup({ k: c.k, avail, short: true, head: M.headShare(false) }));
    check('13 ' + kind + ': the real group at the cap\'s k ' + c.k + ' is ' + g.w + ' x ' + g.h + ', within ' + box.w + ' x ' + box.h,
      c.kind === kind && g.w <= box.w && g.h <= box.h && g.w >= box.w - 12 && g.h >= box.h - 6, { k: c.k, w: g.w, h: g.h });
  }
}
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
