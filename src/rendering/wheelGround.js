/* ═══ v2.3.2943: THE WHEEL'S GROUND — laid on the phone, a piece at a time ═══
 *
 * The `?trial=wheel` twin of chunkGround.js.  The world trial streams pieces
 * a bake already made; here nothing was made ahead: every piece is laid from
 * the owner's swatches, on this device, by the ground worker
 * (src/game/wheelTrial.js asks, public/tools/world/core/ground-worker.js
 * lays), exactly as the Ground Studio's preview lays them.  The same rule
 * for what is kept:
 *
 *   NEEDED   every piece the view touches, plus MARGIN game px beyond it --
 *            asked for nearest-first, at most MAX_IN_FLIGHT at a time (the
 *            worker lays one at a time; two keeps it busy)
 *   KEPT     anything within KEEP_PX more game px of that (half a piece:
 *            a step back across a line does not lay the piece again)
 *   FREED    everything else: sprite and texture destroyed (the ZONE-ASSET
 *            rule in CLAUDE.md: drop the reference, don't hide it)
 *
 * A piece is 192 game px square at the swatches' own sharpness -- 2 px a
 * game px, 384 px, ~0.6 MB of colours, and as much again on the GPU -- so a
 * portrait phone (about 585 x 1270 game px of view) holds 28 of them standing
 * and up to ~48 on the move (mp-wheeltrial): 16-30 MB of colours.  That is
 * the price of the sharpness, and the readout shows it;
 * the way to a quarter of it is pieces kept as palette numbers and coloured
 * on the GPU (docs/WORLD-MAP-PIPELINE.md, the Wheel trial) -- done since
 * v2.3.3190 (_source below, rendering/paletteTex.js).  (v2.3.3076: the
 * colours are on the GPU only -- the page's copy goes once a piece is
 * uploaded, _toGpu below.)  Under them lies
 * the whole Wheel, small, in the plan's colours, so a piece still being laid
 * shows as its colour, not a hole.
 *
 * SMOOTH (linear) scaling, NOT the nearest sampling every painted zone uses:
 * 2 ground px a game px against a phone's ~2.5 device px is a small,
 * uneven blow-up, and nearest would draw some ground pixels one device pixel
 * wide and some two -- the "soft and gritty" look's other half.  The owner
 * judged the swatches in the Ground Studio drawn smooth ("looks good",
 * v2.3.2942), and this draws them the same way.  Each piece is laid one art
 * px (3 ground px) past its edges and shows half a game px of that, so the
 * smoothing at a join reads the true neighbour and pieces overlap by a hair
 * instead of leaving one.  (v2.3.3019: three art px, for the water's swell,
 * which reads the picture up to 4 game px away; still half a game px shown.)
 */
import { Container, Sprite, Texture, Rectangle, BufferImageSource, CanvasSource, ImageSource, MeshSimple } from 'pixi.js';
import { grassRoots, grassGeometry, bendGrass } from './grassWind.js';
import { wheelInfo, wheelStart, wheelChunk, wheelIsWarm, wheelDropWarm, wheelWarmGen, wheelOverview, watchOverviewCanvas, wheelStats, wheelOnGot } from '../game/wheelTrial.js';   /* v2.3.3823: + wheelWarmGen; v2.3.7199: + watchOverviewCanvas */
import { worldTrialLeft } from '../game/worldTrial.js';
import { WheelWater } from './wheelWater.js';   /* v2.3.3019: the water moves */
import { paletteOn, makePaletteSource, paletteStats } from './paletteTex.js';   /* v2.3.3190: pieces as colour numbers */
import { noteGround, litOn } from './litShape.js';   /* v2.3.6963: the ground lit by its colours (card LIT, PR 4); v2.3.6964 + litOn */
import { ZONES, wheelLandAt } from '../data/zones.js';   /* v2.3.6964: the Flame Fields' ground holds fire */
import { isRiding, RIDE_MULT } from '../game/ride.js';   /* v2.3.3843: further ahead of the board */
import { sw } from '../game/switches.js';   /* v2.3.6382: `?groundsend=0` */
import { queueGpuUpload } from './uploadQueue.js';   /* v2.3.7186 (card PERF): pace off-screen ground GPU uploads */
const LAVA_GLOW = !sw('litfx');   /* v2.3.7108: the Flame Fields' lava glows only with the lit effects (_sprite) */

/* v2.3.6964 (card LIT, PR 5): a point of the Flame Fields, past BroTown's
   safe ring (zones.js wheelLandAt: the nearest land by its bearing) */
function emberPiece(x, y) {
  const z = ZONES.wheel;
  if (!z || !z.safeR) return false;
  const c = (z.w * 32) / 2;
  /* v2.3.6970 (card LIT, PR 11): safeR is world px already (trapping.js, questWays.js read it so); x 32 put the
     whole Wheel inside the safe ring, so no piece was ever the Flame Fields': part 5's hot ground never lit */
  if (Math.hypot(x - c, y - c) < z.safeR) return false;
  return wheelLandAt('wheel', x, y) === 'ember';
}
/* ═══ v2.3.6970: THE FLAME FIELDS' OWN GLOW AT NIGHT (card LIT, PR 11) ═══
   Part 5 made the lava's and the embers' colours glow (the hot rows), but the
   night's light map multiplies over the ground: by night the Flame Fields went
   as dark as a meadow.  So the light map (worldFx.js _renderLightMap) puts a
   warm light over each ember piece in view: fn(centreX, centreY, size) in world
   px, the pieces' own grid (wheelInfo's chunk), at most `max`.  Asked only by
   night; each piece's answer kept by its key (a bearing and a distance, the
   same for the page's life), so the land is worked out once a piece. */
const _emberKnown = new Map();   /* key "i,j" -> whether the piece is the Flame Fields' (capped: EMBER_KEEP) */
const EMBER_KEEP = 4096;
export function forEachEmberPiece(x0, y0, x1, y1, max, fn) {
  const info = wheelInfo();
  if (!info || !info.chunk || !(info.chunk.gamePx > 0)) return;
  const cs = info.chunk.gamePx, C = info.chunk.cols, R = info.chunk.rows;
  const i0 = Math.max(0, Math.floor(x0 / cs)), i1 = Math.min(C - 1, Math.floor(x1 / cs));
  const j0 = Math.max(0, Math.floor(y0 / cs)), j1 = Math.min(R - 1, Math.floor(y1 / cs));
  let n = 0;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const key = i + ',' + j;
      let e = _emberKnown.get(key);
      if (e === undefined) {
        e = emberPiece((i + 0.5) * cs, (j + 0.5) * cs);
        if (_emberKnown.size >= EMBER_KEEP) _emberKnown.clear();
        _emberKnown.set(key, e);
      }
      if (!e) continue;
      fn((i + 0.5) * cs, (j + 0.5) * cs, cs);
      if (++n >= max) return;
    }
  }
}
function setGroundDraw(rec, draw, water, key) {
  rec.draw = draw;
  if (rec.sprite) rec.sprite.renderable = draw;
  const wet = water && water.meshes.get(key);
  if (wet) wet.mesh.renderable = draw;
}

const MAX_IN_FLIGHT = 3;
const MARGIN = 96;
const KEEP_PX = 96;
/* v2.3.3339: how far past the view the pieces must all be laid before the
   overview under them is put away (a shake, a rounding of the camera) */
const UNDER_PAD = 48;
/* v2.3.3339: QA -- the ground drawing now, and whether the pieces alone look
   exactly as the pieces over the overview do (mp-speedtest): the pieces root
   drawn twice, the overview hidden and shown, over the view's rectangle */
let _liveGround = null;

/* v2.3.7177: one draw for the grass in view, behind ground details and
   every standing thing. Only a piece whose own paint is grass sprouts it. */
export function updateWheelGrass(texture, cam, t, wind, still, probe) {
  const g = _liveGround;
  if (!g || !texture || !cam) return;
  if (still) { if (g.grass) g.grass.alpha = 0; return; }
  if (!g.grass) {
    for (const rec of g.pieces.values()) {
      if (!rec.draw || !rec.grass) continue;
      const { vertices, uvs, indices } = grassGeometry();
      g.grass = new MeshSimple({ texture, vertices, uvs, indices });
      g.grass.label = 'wheelGrass';
      g.grass._btNoSnap = true;
      g.root.addChild(g.grass);
      break;
    }
  }
  if (g.grass) bendGrass(g.grass, g.pieces, cam, t, wind, probe);
}
if (typeof window !== 'undefined') {
  window.__btUnderSame = (x, y, w, h, res = 0.5) => {
    const G = _liveGround;
    const R = G && G._app && G._app.renderer;
    if (!G || G.dead || !G.under || !R) return null;
    const was = G.under.visible;
    /* v2.3.3452: every piece drawn for this, the ones under open sea too
       (wheelWater.js hides them while its quads cover them) */
    const W = G.water, covering = !!(W && W._covering);
    if (covering) W.cover(false);
    try {
      const frame = new Rectangle(x, y, w, h);
      G.under.visible = false;
      const a = R.extract.pixels({ target: G.pieceRoot, frame, resolution: res });
      G.under.visible = true;
      const b = R.extract.pixels({ target: G.pieceRoot, frame, resolution: res });
      let diff = 0, alphaBelow = 0;
      for (let i = 0; i < a.pixels.length; i += 4) {
        if (Math.abs(a.pixels[i] - b.pixels[i]) > 2 || Math.abs(a.pixels[i + 1] - b.pixels[i + 1]) > 2 || Math.abs(a.pixels[i + 2] - b.pixels[i + 2]) > 2) diff++;
        if (a.pixels[i + 3] < 250) alphaBelow++;
      }
      return { px: a.pixels.length / 4, diff, alphaBelow, shownNow: was };
    } catch (e) {
      return { error: String((e && e.message) || e) };
    } finally {
      G.under.visible = was;
      if (covering) W.cover(true);
    }
  };
}
/* v2.3.4400: QA -- how much of the view is laid NOW, a piece at a time
   (mp-desksmooth: a computer's wide view against a phone's).  `inView` the
   pieces the view touches, `laid` those drawn from their own picture, `far`
   the missing ones that touch the view's outer ring (a piece's width in from
   each edge), `asked` those being laid now, `short` those laid without one of
   their pictures (flat colour where it goes, until it comes).  Read by a test, never by the
   game: it walks the pieces only when called. */
if (typeof window !== 'undefined') {
  window.__btGroundCover = () => {
    const G = _liveGround, info = wheelInfo();
    if (!G || G.dead || !info || G._qw == null) return null;
    const cs = info.chunk.gamePx, C = info.chunk.cols, R = info.chunk.rows;
    const cl = (v, n) => Math.max(0, Math.min(n - 1, v));
    const i0 = cl(Math.floor(G._qx / cs), C), i1 = cl(Math.floor((G._qx + G._qw) / cs), C);
    const j0 = cl(Math.floor(G._qy / cs), R), j1 = cl(Math.floor((G._qy + G._qh) / cs), R);
    let inView = 0, laid = 0, far = 0, asked = 0, short = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      inView++;
      const rec = G.pieces.get(i + ',' + j);
      if (rec && rec.ready && rec.sprite && !rec.sprite.destroyed) { laid++; if (rec.lacking) short++; continue; }
      if (rec) asked++;
      if (i === i0 || i === i1 || j === j0 || j === j1) far++;
    }
    return { inView, laid, missing: inView - laid, far, asked, short, cols: i1 - i0 + 1, rows: j1 - j0 + 1,
      view: [Math.round(G._qw), Math.round(G._qh)], inFlight: G.inFlight, held: G.pieces.size, under: !!(G.under && G.under.visible),
      dropped: G._dropped || 0 };   /* v2.3.6382: pieces asked for and let go before they came */
  };
}
/* Ahead of a moving camera: lay the ground where it will be AHEAD_MS from
   now (never more than AHEAD_MAX game px on), as well as round where it is.
   A fast run crosses a 192 px piece in half a second; a margin the same all
   round would have to be a whole screen wide to keep up, and cost that much
   memory on every side instead of one. */
const AHEAD_MS = 700;
const AHEAD_MAX = 480;
/* ═══ v2.3.3843: FURTHER AHEAD ON THE SKATEBOARD ═══
   The owner, on a computer: "the world still looks unbuilt on the edges when
   I'm on the skateboard. I think you haven't compensated for the speed of the
   skateboard yet in what to load from the world around you on the edges."
   The board rolls at twice a walk (game/ride.js RIDE_MULT, 300 game px a
   second against 150), and 700 ms ahead of it is 210 px: one piece.  A
   computer's wide view lays ~8 pieces a column at ~45-55 ms each, ~400 ms a
   column, and the board brings a new column every ~640 ms -- no lead to
   speak of (mp-ridelay: the overview showed under 3.7% of a ride's frames).
   So on the board the look ahead, and its cap, grow by the board's own
   factor (RIDE_MULT, at most AHEAD_GROW): 420 px ahead riding, two pieces.
   By the board, not by the camera's speed: the memory check's trip glides
   at three times a walk, and grown by its speed it held 3.7 MB more on the
   graphics chip (mp-membudget) -- a walk, a sprint and a fight lay exactly
   what they did.  Behind you nothing changes (KEEP_PX: freed where you
   leave, the memory law). */
const AHEAD_GROW = 2;
/* ═══ v2.3.6382: THE GROUND KEPT AHEAD OF THE BOARD (card SB) ═══
   The owner, 2026-11-18, on the board: "I notice 'grainy' feeling ... where
   sometimes it freezes just for tiny fractions of a second while it loads."
   mp-heldsweep's `ride` (docs/plan/census/SB-ride.md) found the board
   outrunning the ground: on its ring round the safe ground, 36% of the
   pieces came on screen before they were laid (this box plain, warm; 79% on
   budget-android), the overview's plan colours shown there until they came
   -- while the ground's worker sat idle a third of the ring (mp-rideheld:
   65 ms a piece, busy 67%).  It was not too slow; it was not asked: at most
   MAX_IN_FLIGHT pieces are asked at a time, and asked only in a frame, so a
   slow frame (a hitch, this box's few a second) left the worker with
   nothing to do while the board went on.
   On the board, RIDE_IN_FLIGHT may be asked at a time.  What is asked is
   what the board's look ahead (above) already wants -- nothing laid that
   would not be, nothing kept that would not be (the memory: KEEP_PX and the
   view decide what stays); only sooner -- and, so the ground holds no more
   than it did, the side the board rolls away from is let go sooner (update:
   no margin and no KEEP_PX behind).  On foot, as before.
   `?groundsend=0`: MAX_IN_FLIGHT riding too, and the margin all round. */
const RIDE_IN_FLIGHT = 6;
/* v2.3.6382: and with the worker kept busy, the look ahead on the board is
   1.5 times a walk's, not AHEAD_GROW's 2.  At 2 a fast lap (the worker 58 to
   62 ms a piece) filled the whole of the board's reach: 81 to 83 pieces held
   on mp-rideheld's ring and the graphics chip at 84.5 to 89.1 MB, over what
   the ride held before (82 pieces, 81.5 MB, the same lap with
   `?groundsend=0`) and the planning session's line (the chip at or under the
   on-foot tour's ~82 MB, 2026-11-18).  At 1.5: 78 pieces, 83.1 MB, the view
   0.6% unlaid (5.4% as it was); at 1: 75, 82.6 MB, 2.7% unlaid.  The chip's
   total moves 2 to 4 MB run to run; the pieces are the ground's own count. */
const AHEAD_GROW_SEND = 1.5;
function groundSendOn(S) {
  /* v2.3.6382: read at each ask, as switches.js's one reader is (a test may change the page's address; the gatekeeper's
     sitting 52 on #2253) -- its parse is kept per address, so this costs a look-up */
  return !sw('groundsend') && isRiding(S);
}
/* ═══ v2.3.6382: THE SIDE BEHIND, WITH NO SEE-SAW (the gatekeeper's sitting 52 on #2253) ═══
   A side is the one left behind when the board rolls away from it clearly
   (TRAIL_IN of the look ahead's reach), and stays so until it all but stops
   rolling that way (TRAIL_OUT): a stick wobbling round the threshold, a
   stop-and-go ride or a correction from the worker no longer flips it frame
   to frame: a column behind is let go once as the side is left, and asked
   for again only when the board has truly turned.  (Kept to MARGIN behind as
   well, so even a flip would never re-ask, it held 86 pieces on the ring,
   over mp-rideheld's line of 80 -- the memory first: not done.) */
const TRAIL_IN = 1 / 4, TRAIL_OUT = 1 / 8;
function inFlightMax(S) {
  return groundSendOn(S) ? RIDE_IN_FLIGHT : MAX_IN_FLIGHT;
}
/* Pieces the zone gate laid round the arrival and this view never took (a
   wide desktop view is shaped differently from the phone's) are let go this
   long after arriving, rather than held until the worker stops. */
const WARM_KEEP_MS = 3000;

/* v2.3.3076: a piece's colours, let go of.  Both of a source's holds: its
   `resource`, and the constructor's `options`, which Pixi keeps whole
   (TextureSource: this.options = options; nothing reads it back for a buffer)
   -- with the first gone the second still held every piece's colours, and a
   destroyed source something still points at kept them too (main: 84 pieces'
   colours alive after a walk with 50 standing; both 0 with this, mp-groundcopy). */
function letGoOfColours(src) {
  if (!src) return;
  src.resource = null;
  if (src.options) src.options.resource = null;
}

/* v2.3.3190: a piece's colour numbers back to its colours (wheelGround
   _source: only where the game cannot draw numbers after all) */
function pieceColours(m) {
  const { w, h, stride, idx, pal } = m;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const r = y * stride;
    for (let x = 0; x < w; x++) {
      const k = idx[r + x] * 4, o = (y * w + x) * 4;
      out[o] = pal[k]; out[o + 1] = pal[k + 1]; out[o + 2] = pal[k + 2]; out[o + 3] = pal[k + 3];
    }
  }
  return out;
}

export class WheelGround {
  /* v2.3.3076: `app`, the Pixi application (tileRenderer's), to put each
     piece on the GPU as it is placed (_toGpu) */
  constructor(parent, app) {
    _liveGround = this;   /* v2.3.3339: QA (__btUnderSame) */
    this._app = app || null;
    this.root = new Container();
    this.root.label = 'wheelGround';
    parent.addChild(this.root);
    /* v2.3.3019: the pieces in a container of their own, so the water's
       motion over them (wheelWater.js) stays above every piece laid later */
    this.pieceRoot = new Container();
    this.pieceRoot.label = 'wheelGroundPieces';
    this.root.addChild(this.pieceRoot);
    this.water = WheelWater.on() ? new WheelWater(this.root) : null;
    this.under = null;
    /* v2.3.3452: every piece the view touches laid and the view inside the
       world -- the tile layer's black under the ground is not drawn (update) */
    this.coversView = false;
    this.pieces = new Map();   /* "i,j" -> { i, j, sprite, ready, popped, ahead } */
    this._byInt = new Map();   /* v2.3.7180 (card PERF PR 1): integer (i<<16)|j mirror for zero-string per-frame lookups */
    this._want = [];           /* v2.3.7180: reused per-frame missing-piece list */
    this._hasDue = false;      /* v2.3.7180: skip relay scan when zero pieces are due; v2.3.7191: zero HELD pieces, said by update's own walk of them */
    this.inFlight = 0;
    /* v2.3.2959: pieces laid short of a picture (ground-worker.js,
       DOWNLOADS THAT CANNOT STOP THE GROUND) show what they have, plan
       colour for the rest, and are laid again -- one at a time, after any
       new piece -- when the worker says the picture has come: never on a
       timer, so one that never comes costs nothing */
    this.relays = 0;
    this._offGot = wheelOnGot((k) => {
      for (const rec of this.pieces.values()) {
        if (rec.lacking && rec.lacking.indexOf(k) >= 0) { rec.due = true; this._hasDue = true; }
      }
    });
    this.dead = false;
    this._vx = 0; this._vy = 0;   /* the camera's speed, game px a ms, smoothed */
    this._lastT = null;
    this._born = performance.now();
    this._warmAt = this._born;   /* v2.3.3823: when the latest laid-ahead pieces came */
    this._warmDropped = false;
    this._warmGen = -1;   /* v2.3.3823: the fill of laid-ahead pieces last seen (wheelWarmGen) */
  }

  _placeUnder(info) {
    if (this.under) return;
    const c = wheelOverview();
    if (!c || !c.width) return;
    /* a fresh source, never Texture.from(canvas): that one is cached by the
       canvas, and a second WheelGround (a same-zone rebuild) would be handed
       the texture this one destroyed */
    /* size and resolution given, or CanvasSource divides the canvas's width
       by an undefined resolution and resizes the canvas to NaN -- blank */
    const isImg = typeof HTMLImageElement !== 'undefined' && c instanceof HTMLImageElement;
    const src = isImg
      ? new ImageSource({ resource: c, resolution: 1, scaleMode: 'linear' })
      : new CanvasSource({ resource: c, width: c.width, height: c.height, resolution: 1, scaleMode: 'linear' });
    if (!isImg) watchOverviewCanvas(c, (img) => { if (!src.destroyed && src.resource === c) src.resource = img; });
    const tex = new Texture({ source: src });
    const s = new Sprite(tex);
    s.x = 0; s.y = 0; s.width = info.worldW; s.height = info.worldH;
    this.pieceRoot.addChildAt(s, 0);
    this.under = s;
  }

  update(cx, cy, viewW, viewH, S) {
    this.coversView = false;   /* v2.3.3452: until this frame's test says so (below) */
    if (this.dead) return;
    const info = wheelInfo();
    if (!info) { wheelStart().catch(() => {}); return; }
    /* a camera that jumped more than a screen is still settling: ask for
       nothing until it lands (chunkGround.js) */
    const now = performance.now();
    /* v2.3.3823: WARM_KEEP_MS after the LATEST fill, not once in this
       ground's life: a later way in lays pieces ahead again */
    const _wg = wheelWarmGen();
    if (_wg !== this._warmGen) { this._warmGen = _wg; this._warmAt = now; this._warmDropped = false; }
    if (!this._warmDropped && now - this._warmAt > WARM_KEEP_MS) { wheelDropWarm(); this._warmDropped = true; }
    const jumped = this._lastCx != null && Math.abs(cx - this._lastCx) + Math.abs(cy - this._lastCy) > 400;
    if (this._lastT != null && !jumped) {
      const dt = Math.max(1, now - this._lastT), k = Math.min(1, dt / 250);
      this._vx += ((cx - this._lastCx) / dt - this._vx) * k;
      this._vy += ((cy - this._lastCy) / dt - this._vy) * k;
    }
    this._lastCx = cx; this._lastCy = cy; this._lastT = now;
    this._qx = cx; this._qy = cy; this._qw = viewW; this._qh = viewH;   /* v2.3.4400: QA, the view this frame (__btGroundCover) */
    this._placeUnder(info);
    if (this.water) this.water.tick(now);
    const cs = info.chunk.gamePx, C = info.chunk.cols, R = info.chunk.rows;
    const maxI = C - 1, maxJ = R - 1;
    const grow = isRiding(S) ? Math.max(1, Math.min(groundSendOn(S) ? AHEAD_GROW_SEND : AHEAD_GROW, RIDE_MULT)) : 1;   /* v2.3.3843; v2.3.6382: AHEAD_GROW_SEND */
    const aMax = AHEAD_MAX * grow, aMs = AHEAD_MS * grow;
    const ax = Math.max(-aMax, Math.min(aMax, this._vx * aMs));
    const ay = Math.max(-aMax, Math.min(aMax, this._vy * aMs));
    /* the view and its margin, stretched the way the camera is going */
    /* v2.3.6382: on the board (groundSend), the side it rolls away from keeps
       only UNDER_PAD past the view -- no margin, no KEEP_PX -- so the pieces
       laid sooner ahead are paid for by those let go sooner behind, and the
       ground holds no more than it did (the memory first, CLAUDE.md §7).  A
       side is the one left only while the board rolls clearly away from it
       (v2.3.6382: TRAIL_IN and TRAIL_OUT, above). */
    const T = this._trail || (this._trail = { L: false, R: false, T: false, B: false });
    if (groundSendOn(S)) {
      const on = aMax * TRAIL_IN, off = aMax * TRAIL_OUT;   /* v2.3.6382: in at a quarter, out under an eighth */
      T.L = T.L ? ax > off : ax > on; T.R = T.R ? -ax > off : -ax > on;
      T.T = T.T ? ay > off : ay > on; T.B = T.B ? -ay > off : -ay > on;
    } else { T.L = T.R = T.T = T.B = false; }
    const mL = T.L ? UNDER_PAD : MARGIN, mR = T.R ? UNDER_PAD : MARGIN;
    const mT = T.T ? UNDER_PAD : MARGIN, mB = T.B ? UNDER_PAD : MARGIN;
    const nx0 = cx - mL + Math.min(0, ax), nx1 = cx + viewW + mR + Math.max(0, ax);
    const ny0 = cy - mT + Math.min(0, ay), ny1 = cy + viewH + mB + Math.max(0, ay);
    const i0 = Math.max(0, Math.min(maxI, Math.floor(nx0 / cs))), i1 = Math.max(0, Math.min(maxI, Math.floor(nx1 / cs)));
    const j0 = Math.max(0, Math.min(maxJ, Math.floor(ny0 / cs))), j1 = Math.max(0, Math.min(maxJ, Math.floor(ny1 / cs)));
    const vi0 = Math.max(0, Math.min(maxI, Math.floor(cx / cs))), vi1 = Math.max(0, Math.min(maxI, Math.floor((cx + viewW) / cs)));
    const vj0 = Math.max(0, Math.min(maxJ, Math.floor(cy / cs))), vj1 = Math.max(0, Math.min(maxJ, Math.floor((cy + viewH) / cs)));
    /* ═══ v2.3.3339: THE OVERVIEW UNDER THE PIECES ONLY WHILE ONE IS MISSING ═══
       Found by the frame-rate hunt after the owner's "around 30fps to 40ish
       fps": the whole Wheel's overview was drawn under the ground every frame,
       one full screen of blended pixels that the pieces, laid edge to edge and
       opaque, covered completely -- on a 3x iPhone some 2-3 million pixels a
       frame for nothing.  It is the stand-in for a piece not laid yet, so it
       is shown exactly then: while any piece the view (and UNDER_PAD past it)
       touches is missing or still being laid -- the frame that piece is
       wanted, as a piece is only ever asked for here, before the draw. */
    /* v2.3.3452: worked out whether or not the overview is placed yet, as the
       tile layer's black under everything asks it too (coversView, below) */
    const byInt = this._byInt;
    let covered = true;
    const ui0 = Math.max(0, Math.min(maxI, Math.floor((cx - UNDER_PAD) / cs))), ui1 = Math.max(0, Math.min(maxI, Math.floor((cx + viewW + UNDER_PAD) / cs)));
    const uj0 = Math.max(0, Math.min(maxJ, Math.floor((cy - UNDER_PAD) / cs))), uj1 = Math.max(0, Math.min(maxJ, Math.floor((cy + viewH + UNDER_PAD) / cs)));
    for (let j = uj0; j <= uj1 && covered; j++) for (let i = ui0; i <= ui1; i++) {
      const rec = byInt.get((i << 16) | j);
      if (!rec || !rec.ready || !rec.sprite || rec.sprite.destroyed) { covered = false; break; }
    }
    /* QA (mp-frameprofile): window.__btUnderShow keeps it shown, as it was,
       to compare the two pictures */
    if (covered && typeof window !== 'undefined' && window.__btUnderShow) covered = false;
    if (this.under) {
      if (this.under.visible === covered) this.under.visible = !covered;
      wheelStats.under = !covered;
    }
    /* ═══ v2.3.3452: AND THE BLACK UNDER IT ALL ═══
       The tile layer draws a black rectangle under every ground (tileRenderer
       bgGfx: the world and a screen's width round it), one full screen of
       pixels painted a frame in the Wheel, every one of them covered by the
       pieces exactly as the overview is.  It is the colour past the world's
       edge, so it is only covered while the view, with the same pad, lies
       inside the pieces' grid: the clamped walk above cannot see past it. */
    const gw = Math.min(info.worldW, C * cs), gh = Math.min(info.worldH, R * cs);
    this.coversView = covered && cx - UNDER_PAD >= 0 && cy - UNDER_PAD >= 0
      && cx + viewW + UNDER_PAD <= gw && cy + viewH + UNDER_PAD <= gh;
    const mx = cx + viewW / 2 + ax / 2, my = cy + viewH / 2 + ay / 2;

    const want = this._want;
    want.length = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const rec = byInt.get((i << 16) | j);
      const onScreen = i >= vi0 && i <= vi1 && j >= vj0 && j <= vj1;
      if (!rec) {
        const dx = (i + 0.5) * cs - mx, dy = (j + 0.5) * cs - my;
        want.push({ i, j, on: onScreen ? 0 : 1, d: dx * dx + dy * dy });
      } else if (!jumped && !rec.ready && !rec.popped && !rec.ahead && onScreen) {
        /* v2.3.4094: not `ahead`: one taken from the zone gate's fill while
           still being laid is under the overlay, which waits on that fill
           (wheelTrial.js wheelWarm, THE GROUND THAT CAME EARLY) */
        rec.popped = true;
        wheelStats.popIns++;
      }
    }
    /* what is on screen first, then nearest where the camera is heading */
    if (want.length > 1) want.sort((a, b) => a.on - b.on || a.d - b.d);
    if (jumped) want.length = 0;
    const most = inFlightMax(S);   /* v2.3.6382: more on the board */
    for (let wi = 0; wi < want.length; wi++) {
      const w = want[wi];
      /* a piece laid ahead by the zone gate costs nothing to take */
      if (this.inFlight >= most && !wheelIsWarm(w.i, w.j)) continue;
      this._load(w.i, w.j, info, w.on === 0);
    }
    /* v2.3.2959: then, with room to spare, a short piece whose picture has
       come -- on screen first */
    /* ═══ v2.3.7191 (card PERF PR 12): THE FLAG IS ABOUT EVERY HELD PIECE ═══
       v2.3.7180 gave this scan a flag, so a frame with nothing due scans
       nothing, and put the flag down when the scan found nothing due.  But
       the scan walks the WINDOW, and a late picture marks every HELD piece
       due (wheelOnGot, the constructor): pieces are held KEEP_PX past the
       window, so a short piece waiting just outside it had the flag put down
       over it, and when you walked back it came on screen in the plan's flat
       colour and stayed so until another late picture put the flag up again,
       or you walked on far enough to let it go, and back: the plain ground
       that v2.3.4400 ended for the pieces laid ahead (_load, below).  So the
       scan never puts the flag down: the walk of the held pieces at the foot
       of update, which every frame makes anyway, says whether one of them is
       still due.  A frame with no held piece due still scans nothing.
       Suite: ground-due. */
    if (this._hasDue && !this.relays && this.inFlight < most) {
      let best = null, bestOn = false;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const rec = byInt.get((i << 16) | j);
        if (!rec || !rec.ready || !rec.due) continue;
        const on = i >= vi0 && i <= vi1 && j >= vj0 && j <= vj1;
        if (!best || (on && !bestOn)) { best = rec; bestOn = on; }
      }
      if (best) this._relay(best.i + ',' + best.j, best, info);
    }

    const kL = T.L ? 0 : KEEP_PX, kR = T.R ? 0 : KEEP_PX;   /* v2.3.6382: none behind the board */
    const kT = T.T ? 0 : KEEP_PX, kB = T.B ? 0 : KEEP_PX;
    const k0 = Math.floor((nx0 - kL) / cs), k1 = Math.floor((nx1 + kR) / cs);
    const l0 = Math.floor((ny0 - kT) / cs), l1 = Math.floor((ny1 + kB) / cs);
    let resident = 0, short = 0, heldDue = false;
    for (const [key, rec] of this.pieces) {
      if (rec.i < k0 || rec.i > k1 || rec.j < l0 || rec.j > l1) this._free(key, rec);
      else if (rec.ready) {
        // Keep the original warm margin and uploads. Only submit the view
        // plus the same camera shake pad used to decide full coverage.
        // Do not touch visible: open sea owns that flag. New or relaid
        // pieces take this path before their first camera draw.
        const draw = rec.i >= ui0 && rec.i <= ui1 && rec.j >= uj0 && rec.j <= uj1;
        if (rec.draw !== draw) setGroundDraw(rec, draw, this.water, key);
        resident++; if (rec.lacking) short++; if (rec.due) heldDue = true;
      }
    }
    this._hasDue = heldDue;   /* v2.3.7191: a HELD piece is due, in the window or past it (the scan above) */
    wheelStats.resident = resident;
    wheelStats.short = short;
    wheelStats.loading = this.inFlight;
  }

  _load(i, j, info, onScreen) {
    const key = i + ',' + j;
    const ik = (i << 16) | j;
    const warm = wheelIsWarm(i, j);
    const rec = { i, j, sprite: null, ready: false, popped: false, ahead: warm };   /* v2.3.4094: + ahead */
    if (onScreen && !warm) { rec.popped = true; wheelStats.popIns++; }
    this.pieces.set(key, rec);
    this._byInt.set(ik, rec);
    if (!warm) this.inFlight++;
    wheelChunk(i, j).then((m) => {
      if (!warm) this.inFlight--;
      /* freed, or the whole ground torn down, while it was being laid --
         v2.3.3076: or its renderer gone (_orphaned) */
      if (this.dead || this._orphaned() || this.pieces.get(key) !== rec) return;
      rec.sprite = this._sprite(m, info, i, j, onScreen);
      rec.ready = true;
      if (this.water) this.water.set(key, i, j, m.wf, info, rec.sprite.texture, rec.sprite);
      this._short(rec, m);
      /* ═══ v2.3.4400: LAID SHORT BEHIND THE LOADING SCREEN, LAID AGAIN ONCE ═══
         A piece the zone gate laid ahead (`warm`) was laid before this ground
         existed, so any picture it went without that came while the loading
         screen was still up said so ('got') to nobody: its ground stayed
         plain until you walked away and back (mp-desksmooth, the page slowed
         and the line thin together: 8 of the view's 50 pieces still plain a
         minute after the lift).  So such a piece is due once, now: laid
         again with whatever has come since, and from here on this ground
         hears of the rest (wheelOnGot, the constructor). */
      if (warm && rec.lacking) rec.due = true;
      if (rec.due) this._hasDue = true;
    }).catch(() => {
      if (!warm) this.inFlight--;
      if (this.pieces.get(key) === rec) { this.pieces.delete(key); this._byInt.delete(ik); }
    });
  }

  /* the sprite of a piece the worker laid: one ground px of the apron shown
     each side, half a game px */
  _sprite(m, info, i, j, onScreen = true) {
    const a = info.chunk.apronPx - 1, cs = info.chunk.gamePx, half = cs / info.chunk.px;
    /* v2.3.6964 (card LIT, PR 5): a piece in the Flame Fields holds fire --
       its lava's and embers' colours glow (litShape.js litLight).
       v2.3.7108 (card OG; sitting 81's note): and only with the lit effects
       (`?litfx=0` flat, as its row says of the Flame Fields' night glow) */
    const src = this._source(m, litOn() && LAVA_GLOW && emberPiece((i + 0.5) * cs, (j + 0.5) * cs));
    const tex = new Texture({ source: src, frame: new Rectangle(a, a, m.w - 2 * a, m.h - 2 * a) });
    const s = new Sprite(tex);
    s.x = i * cs - half; s.y = j * cs - half;
    s.width = cs + 2 * half; s.height = cs + 2 * half;
    this.pieceRoot.addChild(s);
    this._toGpu(src, onScreen);
    return s;
  }

  /* ═══ v2.3.3190: A PIECE AS ITS COLOUR NUMBERS ═══
     The worker sends a piece as one byte a pixel and its colours where the
     game draws pictures so (rendering/paletteTex.js): an R8 texture, a
     quarter of the 0.62 MB of colours on the graphics chip, drawn by the
     palette batcher, smooth as before.  The frame is the same (the rows are
     only padded on the right, past the apron).  Where it cannot after all --
     the programs did not build on a rebuilt renderer, or the colours' atlas
     is full -- the numbers are turned back into colours here, and the piece
     is what it always was. */
  _source(m, hot = false) {
    const st = paletteStats();
    if (m.idx) {
      if (paletteOn()) {
        /* v2.3.6963 (card LIT, PR 4): lit by its own colours (litShape.js
           litColGrad: no shape stored, nothing more on the chip); flat while
           the flat programs draw (`?lit=0`, paletteTex.js litAdd) */
        const ps = makePaletteSource({ idx: m.idx, w: m.w, h: m.h, stride: m.stride, rgba: m.pal,
          alphaMode: 'no-premultiply-alpha', label: 'wheel-ground', litColours: true, hot });
        if (ps) {
          noteGround();
          st.pieces++;
          st.pieceColours = m.colours || 0;
          st.pieceColoursMax = Math.max(st.pieceColoursMax, m.colours || 0);
          return ps;
        }
      }
      m.data = pieceColours(m);
      st.expanded++;
    } else if (m.overPalette) st.piecesRgba++;
    return new BufferImageSource({
      resource: m.data, width: m.w, height: m.h,
      format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha',
    });
  }

  /* v2.3.3076: the renderer this ground was made for is gone (Pixi's
     Application.destroy nulls `renderer`): a black screen's rebuild made a new
     one, with a ground of its own.  A piece the worker brings this one now is
     drawn by nothing and could not be uploaded (_toGpu), so it is not placed
     -- otherwise its colours stayed with this ground for as long as anything
     held it (mp-groundcopy: two a rebuild, the pieces in flight). */
  _orphaned() { return !!this._app && !this._app.renderer; }

  /* ═══ v2.3.3076: THE PIECE'S COLOURS LIVE ON THE GPU ONLY ═══
     A piece was kept twice: on the GPU, where it is drawn from, and in the
     page as its texture's source (m.data, 402 x 402 colours, 0.62 MB) -- 54
     pieces standing, 34 MB, and more on the move (docs/MEMORY-PLAN.md).  Pixi
     reads the source again only to upload the piece a second time: when its
     size changes (never: a piece is laid once and replaced whole, _relay) or
     after a lost context.  And the game never draws on a context that came
     back: every loss is rebuilt, renderer and ground alike, 2.5 s later,
     restored or not (crashTrap watchContextLoss, v2.3.773 -- render textures
     do not survive it), and the new WheelGround asks the worker for every
     piece again.  Pixi's texture GC never unloads a buffer source either
     (autoGarbageCollect is false but for pictures from a file).  So upload it
     now, as it is placed (the frame that shows it would anyway), and let go
     of the colours.  Byte for byte the same on the GPU: mp-groundcopy reads
     the pieces back and compares them with the worker's own.
     Kept when there is no renderer to upload with, or its context is lost
     (an upload there would not count), or the upload throws -- the piece is
     then uploaded the usual way, from its source, when first drawn. */
  _toGpu(src, onScreen = true) {
    const r = this._app && this._app.renderer;
    if (!r || !r.texture || typeof r.texture.initSource !== 'function') return;
    /* v2.3.7186 (card PERF): ahead (off-screen) ground chunks pace through
       uploadQueue so 6 in-flight chunks never stack synchronous texImage2D
       calls on one skateboard frame; onDone frees the CPU bytes right after
       upload.  On-screen chunks upload immediately. */
    if (!onScreen) {
      if (queueGpuUpload(src, { priority: 0, onDone: () => letGoOfColours(src) })) return;
      if (src._gpuData && src._gpuData[r.uid]) return;
    }
    try {
      const gl = r.gl;
      if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) return;
      r.texture.initSource(src);
    } catch (e) { return; }
    letGoOfColours(src);
  }

  /* v2.3.2959: which pictures the piece went without, if any */
  _short(rec, m) {
    rec.grass = grassRoots(m, wheelInfo(), rec.i, rec.j);
    rec.lacking = m.partial && m.lacking && m.lacking.length ? m.lacking : null;
    rec.due = false;
  }

  /* v2.3.2959: lay a short piece again; the new one replaces it once laid,
     so the ground never blinks.  Not counted in `loading`: nothing is
     missing from the screen while it is laid. */
  _relay(key, rec, info) {
    this.relays++;
    rec.due = false;
    wheelChunk(rec.i, rec.j, true).then((m) => {
      this.relays--;
      if (this.dead || this._orphaned() || this.pieces.get(key) !== rec) return;
      const old = rec.sprite;
      rec.sprite = this._sprite(m, info, rec.i, rec.j);
      rec.draw = null;
      /* (the water moves the new picture before the old one goes) */
      if (this.water) this.water.set(key, rec.i, rec.j, m.wf, info, rec.sprite.texture, rec.sprite);
      if (old) {
        const was = old.texture && old.texture.source;
        try { old.destroy({ texture: true, textureSource: true }); } catch (e) { /* gone */ }
        letGoOfColours(was);   /* v2.3.3076 */
      }
      wheelStats.relaid++;
      if (!m.partial) wheelStats.mended++;
      /* a 'got' that came while it was being laid again still counts */
      const due = rec.due;
      this._short(rec, m);
      rec.due = due && !!rec.lacking;
      if (rec.due) this._hasDue = true;
    }).catch(() => {
      this.relays--;
      if (this.pieces.get(key) === rec) { rec.due = true; this._hasDue = true; }
    });
  }

  _free(key, rec) {
    this.pieces.delete(key);
    this._byInt.delete((rec.i << 16) | rec.j);
    if (!rec.ready) this._dropped = (this._dropped || 0) + 1;   /* v2.3.6382: QA, asked and let go before it came (__btGroundCover) */
    if (this.water) this.water.drop(key);
    if (rec.sprite) {
      /* the texture is this piece's alone: destroy it with its source, which
         lets go of the GPU copy and the colours */
      const src = rec.sprite.texture && rec.sprite.texture.source;
      try { rec.sprite.destroy({ texture: true, textureSource: true }); } catch (e) { /* already gone */ }
      letGoOfColours(src);   /* v2.3.3076: a piece that kept its own (_toGpu) */
      rec.sprite = null;
    }
  }

  /* v2.3.3074: `keepTrial` -- the RENDERER is going (a black screen's
     rebuild), not the player: the trial stays entered (worldTrialLeft would
     make the zone gate treat the Wheel as unloaded and raise its overlay). */
  destroy(opts) {
    if (this.dead) return;
    this.dead = true;
    if (_liveGround === this) _liveGround = null;
    if (this._offGot) { this._offGot(); this._offGot = null; }
    for (const [key, rec] of [...this.pieces]) this._free(key, rec);
    if (this.water) { this.water.destroy(); this.water = null; }
    if (this.grass) {
      const geometry = this.grass.geometry;
      this.grass.destroy();
      geometry.destroy(true);  /* this mesh owns its vertex and UV buffers */
      this.grass = null;
    }
    if (this.under) { try { this.under.destroy({ texture: true, textureSource: true }); } catch (e) { /* ignore */ } this.under = null; }
    try { this.root.destroy(); } catch (e) { /* ignore */ }
    wheelStats.resident = 0;
    wheelStats.loading = 0;
    wheelStats.short = 0;
    if (!(opts && opts.keepTrial)) worldTrialLeft();
  }
}
