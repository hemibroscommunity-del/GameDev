/* ═══ v2.3.1938: STAMP A DRAWING ONTO THE SHIRT ═══
 *
 * Owner: "allowing people to customize their own t shirts".
 *
 * ── WHY THE DECAL IS PLACED FROM THE SHIRT'S OWN PIXELS ──
 * The obvious approach is a chest anchor per pose/direction/frame, and it is
 * the wrong one: the shirt is drawn from ~20 sheets (stand, jog x 26 frames,
 * hit, bow, sword, ...) x 5 facings, so that is hundreds of numbers to author
 * and re-author whenever the art moves.
 *
 * Instead each FRAME is measured: the decal is placed against that frame's own
 * shirt silhouette, so it follows the torso through every pose, every bob of a
 * jog cycle, and every facing without a single hand-tuned coordinate.
 *
 * Two details make that measurement behave:
 *
 *   1. The box is taken from the TORSO ROWS, not the whole shirt.  A sleeve
 *      swings out during a jog, and using the full bounding box would make the
 *      decal slide left and right with the arms.  The torso is found as the
 *      widest run in the shirt's upper half, which is the chest.
 *
 *   2. The stamp is CLIPPED to the shirt's own alpha (destination-in against
 *      the frame), so a drawing can never spill onto skin, past a sleeve, or
 *      into the gap under an arm.  It is paint on the fabric, not a sticker
 *      floating over the character.
 *
 * The result is composited into a copy of the sheet, so downstream code keeps
 * treating the shirt as one texture and nothing else has to learn about this.
 *
 * ── WHY `mirror` EXISTS ──
 * Owner: "The mirroring logic needs changed.  Your smiley face rotated the
 * opposite direction."  Three of the eight facings are drawn by FLIPPING
 * another one (east->west, northeast->northwest, southwest->southeast), and a
 * decal baked into the sheet flips with it — so a print read backwards on half
 * the compass.  A print on a shirt does not reverse when its wearer turns
 * round, so on those facings the drawing is pre-flipped here and comes out
 * correct after the sprite's own mirror.
 */
import { dressFabric } from './shirtFabric.js';
import { ART_W, ART_H, artColorAt, artHasInk } from './traits/playerArt.js';
import { patternInk } from './traits/patternCatalog.js';   /* v2.3.1941 */

/* The decal covers this much of the chest box.  Under 1 so the drawing sits
   INSIDE the shirt with fabric visible around it, which is what reads as a
   print on a tee rather than a re-textured shirt. */
const FILL_W = 0.72;
/* ═══ v2.3.2461: THE SHIRT GRID RUNS FURTHER DOWN ═══
   Owner: "I think the squares (usable grid space) on the shirt front and back
   should be longer downwards."

   MEASURED on the shipped tee before changing anything (the per-cell probe
   below): the sprite runs rows 88-141 of its frame and the grid covered
   97-128, so a QUARTER of the shirt -- 13 of its 54 rows -- sat under no
   square at all.  Only 8 of the 256 cells had no fabric under them, which
   says the grid was not too big for the garment; it simply stopped early.

   The top edge does not move.  0.58 x 0.46 put it at row 97 and 0.76 x 0.547
   keeps it there (88 + 54 x (0.547 - 0.38) = 97), so a print already on a
   shirt keeps its shoulder line and gains room below it rather than sliding
   up.  The new bottom is row 138, three rows shy of the hem -- the same sliver
   of bare fabric the sides keep, which is what reads as a print on a tee
   rather than a re-textured shirt.
   WHAT IT COSTS, stated rather than found later: an existing drawing keeps its
   cells and each cell is now 1.3x taller, so a print stretches downward.  That
   is unavoidable while the ask is "more room below" -- the cells are the
   drawing's coordinate system. */
const FILL_H = 0.76;
/* Chest centre, as a fraction down the torso box: a print sits on the chest,
   not the belly. */
const CHEST_Y = 0.547;
const SHIRT_PRINT = { width: FILL_W, height: FILL_H, center: CHEST_Y };

/** The chest box of one frame, or null if the frame has no shirt in it. */
export function chestBox(data, W, H, x0, fw) {
  let top = -1, bot = -1;
  const rowRun = new Array(H).fill(null);
  for (let y = 0; y < H; y++) {
    let a = -1, b = -1;
    for (let x = x0; x < x0 + fw && x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 40) { if (a < 0) a = x; b = x; }
    }
    if (a >= 0) { rowRun[y] = [a, b]; if (top < 0) top = y; bot = y; }
  }
  if (top < 0) return null;
  /* Torso = the widest row in the shirt's UPPER HALF.  Sleeves are widest
     overall on some frames, and they move; the chest does not. */
  const mid = top + Math.max(1, Math.round((bot - top) * 0.55));
  let bw = 0, bx = [0, 0];
  for (let y = top; y <= mid; y++) {
    const r = rowRun[y];
    if (r && r[1] - r[0] + 1 > bw) { bw = r[1] - r[0] + 1; bx = r; }
  }
  if (!bw) return null;
  return { x0: bx[0], x1: bx[1], top, bot };
}

/**
 * Composite `art` onto every frame of a shirt sheet.
 * @param {HTMLImageElement|HTMLCanvasElement} sheet  the shirt art
 * @param {string} art  a 256-char drawing (see traits/playerArt.js)
 * @param {number} frameH  frame height in px (frames are square)
 * @param {boolean} [mirror]  pre-flip the drawing, for facings the renderer
 *        draws mirrored — so the print still reads the right way round
 * @param {number} [frameW]  v2.3.3146: frame WIDTH, for a strip whose frames
 *        are not square (the gathering and combat stand-ins' shirt strips:
 *        240x220, 213x220, 384x512 ...); omitted, frames are square as before
 * @returns {HTMLCanvasElement} a NEW canvas; the input is never mutated
 */
export function stampShirtArt(sheet, art, frameH, mirror, clip, report, frameW, anchors) {
  const W = sheet.naturalWidth || sheet.width;
  const H = sheet.naturalHeight || sheet.height;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, 0, 0);
  /* v2.3.2430: `report` keeps the measuring pass alive for a BLANK drawing --
     the same rule the body regions have had since v2.3.1965, and for the same
     reason: keyed on ink alone, a player who has drawn nothing gets no grid, so
     the FIRST mark on a shirt could never be made. */
  if (!artHasInk(art) && !report) return cv;

  const fh = frameH || H;
  const fw = frameW || fh;   /* v2.3.3146: square unless the caller says */
  const frames = Math.max(1, Math.round(W / fw));
  const src = ctx.getImageData(0, 0, W, H).data;

  /* Paint every frame's decal onto ONE overlay, then clip the whole overlay to
     the sheet in a single pass — one composite instead of one per frame. */
  const ov = document.createElement('canvas');
  ov.width = W; ov.height = H;
  const octx = ov.getContext('2d');
  octx.imageSmoothingEnabled = false;

  /* v2.3.2461: the same per-cell coverage the body regions report (see
     stampRegion), for the one grid that is fitted to a BOX rather than to a
     mask.  What gates the paint here is the `destination-in` below, so the
     thing to count is the CLIP's alpha, not the sheet's -- on a shirt with a
     dark outline those differ by exactly the rim v2.3.1942 protects.
     Behind window.__btGridProbe: one getImageData when a QA probe asks and
     none in the game. */
  let clipA = null;
  if (report && typeof window !== 'undefined' && window.__btGridProbe) {
    try {
      const cc = document.createElement('canvas');
      cc.width = W; cc.height = H;
      const cx2 = cc.getContext('2d');
      cx2.imageSmoothingEnabled = false;
      cx2.drawImage(clip || sheet, 0, 0);
      clipA = cx2.getImageData(0, 0, W, H).data;
    } catch (e) { clipA = null; }
  }

  /* v2.3.3696: on a stand-in's strip (torsoAnchors) ONE print size for every
     frame, the median of what each frame's chest box would give */
  let stripW = 0, stripH = 0;
  if (anchors) {
    const ws = [], hs = [];
    for (let f = 0; f < frames; f++) {
      const b = chestBox(src, W, H, f * fw, fw);
      if (!b) continue;
      ws.push(Math.max(ART_W, Math.round((b.x1 - b.x0 + 1) * FILL_W)));
      hs.push(Math.max(ART_H, Math.round((b.bot - b.top + 1) * FILL_H)));
    }
    ws.sort((a, b) => a - b); hs.sort((a, b) => a - b);
    if (ws.length) { stripW = ws[(ws.length - 1) >> 1]; stripH = hs[(hs.length - 1) >> 1]; }
  }
  for (let f = 0; f < frames; f++) {
    const box = chestBox(src, W, H, f * fw, fw);
    if (!box) continue;
    const bw = box.x1 - box.x0 + 1;
    const bh = box.bot - box.top + 1;
    const A = stripW && anchors.frames ? anchors.frames[f] : null;
    const dw = A ? stripW : Math.max(ART_W, Math.round(bw * FILL_W));
    const dh = A ? stripH : Math.max(ART_H, Math.round(bh * FILL_H));
    /* v2.3.3696: the hem and the torso's middle (where the body is), with the
       strip's one height, else the frame's own chest box as before */
    const cx = A ? f * fw + A.cx + 0.5 : (box.x0 + box.x1 + 1) / 2;   /* the sheet's x (chestBox's are too) */
    const cy = A ? A.bot + 1 - anchors.bh * (1 - CHEST_Y) : box.top + bh * CHEST_Y;
    const ox = Math.round(cx - dw / 2);
    const oy = Math.round(cy - dh / 2);
    const cw = dw / ART_W, ch = dh / ART_H;
    /* ═══ v2.3.2430: WHERE THE PRINT LANDED, FOR THE DESIGNER ═══
       Owner: "The shirt canvas should be a preview of the shirt you're drawing
       on (not just the blank drawing canvas)."  The shirt was the last editor
       still working on a bare 16x16 abstraction, and the reason given at
       v2.3.2416 was that "a shirt print is stamped on a different sheet with no
       region report, so there is nothing for a touch to hit-test against".
       That was a description of this function, not a law: it already computes
       the exact box it fits the grid into, and simply never said so.
       Same record shape stampRegion uses (`{ox, oy, cw, ch, lx, rx, ty, by,
       frame}`), so the body-ink surface can hit-test a shirt with the code it
       already has.  The mask box IS the grid box here -- unlike a skin region,
       which is a mask the grid is fitted to, this grid is fitted to the chest
       and the print is whatever falls inside it. */
    if (report) {
      let cellN = null;
      if (clipA) {
        cellN = new Array(ART_W * ART_H).fill(0);
        for (let gy = 0; gy < ART_H; gy++) {
          for (let gx = 0; gx < ART_W; gx++) {
            const cpx = Math.round(ox + gx * cw), cpy = Math.round(oy + gy * ch);
            const cpw = Math.round(ox + (gx + 1) * cw) - cpx;
            const cph = Math.round(oy + (gy + 1) * ch) - cpy;
            let n = 0;
            for (let y = cpy; y < cpy + cph; y++) {
              if (y < 0 || y >= H) continue;
              for (let x = cpx; x < cpx + cpw; x++) {
                if (x < f * fw || x >= Math.min(W, f * fw + fw)) continue;
                if (clipA[(y * W + x) * 4 + 3] > 24) n++;
              }
            }
            cellN[gy * ART_W + (mirror ? (ART_W - 1 - gx) : gx)] = n;
          }
        }
      }
      report.push({ ox, oy, cw, ch,
        lx: ox, rx: ox + ART_W * cw - 1, ty: oy, by: oy + ART_H * ch - 1, frame: f,
        cellN, box: { x0: box.x0, x1: box.x1, top: box.top, bot: box.bot } });
    }
    for (let gy = 0; gy < ART_H; gy++) {
      for (let gx = 0; gx < ART_W; gx++) {
        /* read the drawing flipped; the sprite's own mirror undoes it */
        const col = artColorAt(art, mirror ? (ART_W - 1 - gx) : gx, gy);
        if (!col) continue;
        octx.fillStyle = col;
        /* Round both edges so neighbouring cells share one boundary and the
           grid tiles with no seams at fractional cell sizes. */
        const px = Math.round(ox + gx * cw), py = Math.round(oy + gy * ch);
        const pw = Math.round(ox + (gx + 1) * cw) - px;
        const ph = Math.round(oy + (gy + 1) * ch) - py;
        if (pw > 0 && ph > 0) octx.fillRect(px, py, pw, ph);
      }
    }
  }
  /* Clip the paint to the fabric.
     v2.3.1942 (owner: "keep it contained within the black outlines ... otherwise
     it makes the clothes appear floating or like one dimensional"): `clip`, when
     given, is the LIT fabric rather than the whole sprite, so a print stops at
     the garment's own outline instead of painting over it.  Defaults to the
     sheet, which is the pre-v2.3.1942 behaviour. */
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(clip || sheet, 0, 0);
  ctx.drawImage(ov, 0, 0);
  return cv;
}

/* ═══ v2.3.1940: STAMPING A REGION OF THE BODY SHEET ═══
 *
 * Owner: "allow drawing on pants too.  Also allow drawing in the form of
 * tattoos on the character skin."
 *
 * The shirt is its own sprite, so stampShirtArt above can measure it from the
 * sheet's alpha.  Pants and skin are not: they are CLASSIFIED REGIONS of the
 * body sheet, found by the same colour tests the recolour uses.  So this takes
 * the region as a mask and works on the pixel array in place, which is where
 * recolorBodyToCanvas already is when it calls this — no second decode, no
 * second canvas.
 *
 * Same two properties as the shirt stamp, for the same reasons: the box is
 * measured PER FRAME so the drawing rides the body through every pose, and the
 * paint is confined to the mask so a tattoo can never land on a trouser leg or
 * a leg print on a boot.
 */

/** Stamp `art` into every frame, confined to `mask` (1 byte per pixel).
 *  `box` places it inside each frame's region: fractions of the region's own
 *  width/height, and how far down its centre sits. */
const REGION_KEEP = 0.15;   /* a row/column counts as part of the region at 15% of the peak */
/** The largest 4-connected piece of `mask` within one frame's columns.
 *  Returns the input when there is only one piece, so the common case costs a
 *  scan and no allocation. */
function _largestPiece(mask, w, h, x0, x1) {
  const seen = new Uint8Array(w * h);
  let best = null, bestN = 0, pieces = 0;
  for (let y = 0; y < h; y++) {
    for (let x = x0; x < x1; x++) {
      const p0 = y * w + x;
      if (!mask[p0] || seen[p0]) continue;
      pieces++;
      /* A plain growable array, deliberately: a fixed-size stack would have to
         silently drop cells when it filled, and an under-filled component is a
         wrong answer that looks like a right one. */
      const cells = [p0];
      seen[p0] = 1;
      for (let i = 0; i < cells.length; i++) {
        const q = cells[i];
        const qy = (q / w) | 0, qx = q - qy * w;
        if (qx > x0 && mask[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; cells.push(q - 1); }
        if (qx < x1 - 1 && mask[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; cells.push(q + 1); }
        if (qy > 0 && mask[q - w] && !seen[q - w]) { seen[q - w] = 1; cells.push(q - w); }
        if (qy < h - 1 && mask[q + w] && !seen[q + w]) { seen[q + w] = 1; cells.push(q + w); }
      }
      if (cells.length > bestN) { bestN = cells.length; best = cells; }
    }
  }
  if (pieces <= 1 || !best) return mask;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < best.length; i++) out[best[i]] = 1;
  return out;
}

/**
 * Paint `art` into the region `mask` marks out, one box per frame.
 * @param {object} [opts] `{ eachPiece: true }` stamps EVERY limb-sized piece of
 *        the region rather than only the largest — see framePieces.  Omitted,
 *        the behaviour is exactly what it was: largest piece only, confined to
 *        the whole mask, which keeps the shipped chest/trouser bakes identical.
 *        v2.3.2856: `pieceKeep` overrides how big a share of the largest piece
 *        another must be to be stamped too (framePieces; PIECE_KEEP when absent).
 */
/* ═══ v2.3.1962: WHERE THE 16x16 GRID LANDS, IN ONE PLACE ═══
 *
 * The drawing is a 16x16 grid fitted into a box inside the region's measured
 * bulk rectangle.  That arithmetic used to live inline in stampRegion and
 * nowhere else, which was fine while the only thing that needed it was the
 * stamp itself.  The designer now needs the SAME numbers to run backwards —
 * the owner wants to draw on the character rather than on a detached grid, so
 * a touch on the body has to resolve to a cell — and a second copy of a fit
 * like this is precisely how the hat and its hair-mask drifted apart
 * (v2.3.1959).  One function, used by both directions.
 *
 * `fillW`/`fillH` are the share of the region the grid covers and `cy` is where
 * its centre sits down the region, so the caller's BOX constants keep meaning
 * exactly what they meant.
 */
export function gridFit(lx, rx, ty, by, box) {
  const bw = rx - lx + 1, bh = by - ty + 1;
  const dw = Math.max(ART_W, Math.round(bw * box.fillW));
  const dh = Math.max(ART_H, Math.round(bh * box.fillH));
  const ox = Math.round((lx + rx + 1) / 2 - dw / 2);
  const oy = Math.round(ty + bh * box.cy - dh / 2);
  return { ox, oy, cw: dw / ART_W, ch: dh / ART_H };
}

/** The inverse of gridFit: which grid cell a pixel of the SHEET falls in, or
 *  null when it falls outside the grid entirely.  Deliberately does NOT consult
 *  the region mask — a touch just off the arm should still resolve to the cell
 *  it is nearest, or the last few pixels of every stroke would be swallowed.
 *  What the mask governs is where the ink SHOWS, which the live preview says
 *  better than a rejected touch would. */
export function cellAt(g, x, y) {
  const gx = Math.floor((x - g.ox) / g.cw);
  const gy = Math.floor((y - g.oy) / g.ch);
  if (gx < 0 || gy < 0 || gx >= ART_W || gy >= ART_H) return null;
  return { gx, gy };
}

export function stampRegion(d, w, h, frameW, mask, art, mirror, box, opts) {
  /* v2.3.1965: a blank canvas still has to report its grid.  The body-ink
     surface turns a finger into a cell using the grid this stamp fitted, so
     with this early return in front of the report a character who has never
     drawn anything reported no grids at all — and could therefore never make
     the FIRST mark, on any region, forever.  Nothing is painted either way:
     every cell of a blank drawing gives artColorAt null and is skipped, so the
     only cost of measuring it is measuring it, and only the designer asks. */
  if (!artHasInk(art) && !(opts && opts.report)) return 0;
  const frames = Math.max(1, Math.floor(w / frameW));
  const eachPiece = !!(opts && opts.eachPiece);
  /* ═══ v2.3.2470: ONE BOX FOR THE WHOLE STRIP ═══
     Owner, three reports of one defect: "Shirtless south jog tattoos flicker on
     chest", "northeast jog spills the tattoo to the backswing arm", "East jog
     appears to flicker the tattoo and spill onto backswing arm as well".

     The extent measured below comes from the bare skin the classifier finds,
     and on a SHIRTLESS bro the swinging arms walk in and out of that skin every
     animation frame.  So the box the drawing is fitted into changes shape frame
     to frame, in two directions at once:
       - the arms part the chest from the belly, _largestPiece keeps only the
         upper half, and the drawing COLLAPSES into it;
       - or an arm joins the chest, the box STRETCHES over it, and the drawing
         is painted onto the arm.
     Measured on the shipped jog-south sheet: frames 2,3,4,7,17,19 of 26 fit a
     cell height of 1.50-2.38 while the other twenty sit at 3.50-3.75.  The
     cycle is 823ms, so that is about ten transitions a second, the drawing's
     area changing 2-4.3x.  On east, jogging paints MORE ink than standing (424
     standing, 500-990 jogging) and the surplus is the arm.  On northeast,
     standing paints 0 and jogging paints 4-40 on 23 of 24 frames: ink on a
     facing that has no drawing at all.
     STANDING WAS ALWAYS FINE because a stand sheet is ONE frame.  Nothing to
     cycle between, which is the shape of all three reports.

     THE FIX IS NOT TO ARGUE WITH THE CLASSIFIER about which skin is chest.
     That was tried three ways -- join the split pieces at 0.15, at 0.35, and
     with a column-overlap rule -- and each widened some other pose's box onto
     an arm: mp-standinart's thinnest gain on bow-south fell 72 -> 11 every
     time.  Feeding more skin to a fit that is already too eager is the wrong
     end of the lever, and the east/northeast spill is that same failure seen
     from the front.

     So the fit runs for EVERY frame first and the strip is stamped with ONE
     box, the median of them.  A median is what makes it work: the bad frames
     are a minority in both directions, so neither kind can drag it, and it
     lands on the shape the pose actually holds.  Each frame is still painted
     confined to ITS OWN mask, so ink can never land off the body -- what it can
     no longer do is move between frames. */
  /* ═══ v2.3.2855: A BOX THE CALLER ALREADY KNOWS ═══
     `boxes[f]` = [left, right, top, bottom] of frame f's region, left/right
     counted from the frame's own left edge, top/bottom in sheet rows (the
     shape `_fits` holds).  Everything below measures the box from the region's
     visible skin, which is right for the walking body and wrong for a figure
     whose arms cross IN FRONT of its chest: the lumberjack's arm hides a
     different band of the torso on every frame of the swing, so a measured box
     jumps up and down with it, and so would the drawing.  A caller that has
     fitted the region by eye (standInInk.js) passes where the whole torso IS,
     hidden parts included, and the drawing holds still while the arm passes
     in front of it -- the mask still confines the paint to the skin you can
     see.  Omitted, nothing below changes. */
  const fixedBoxes = (opts && opts.boxes) || null;
  const steady = !!(opts && opts.steadyBox) && !fixedBoxes;
  const underSkin = !!(opts && opts.underSkin);   /* v2.3.1950 */
  /* v2.3.1962: when the caller passes an array, every grid this stamp fits is
     pushed into it.  The designer reads them to turn a touch on the body back
     into a cell; the game passes nothing and the array never exists. */
  const report = (opts && opts.report) || null;
  const profile = !!(opts && opts.profile);   /* v2.3.1992: histograms in the report */
  let painted = 0;
  let scratch = null, seenBuf = null;
  const _fits = steady ? [] : null;
  /* The mask is its own array, so painting colours into `d` can never change
     what counts as region -- every frame is measured and filled against the
     classification the caller made BEFORE any retinting. */
  /* v2.3.2470: pass 0 measures every frame and paints nothing; pass 1 paints
     them all with the median.  Without `steady` there is ONE pass and
     everything below is byte-for-byte what it has always been. */
  for (let pass = steady ? 0 : 1; pass <= 1; pass++) {
  const _med = (pass === 1 && _fits && _fits.length) ? _medianFit(_fits) : null;
  for (let f = 0; f < frames; f++) {
    const x0 = f * frameW, x1 = Math.min(w, x0 + frameW);
    /* ── MEASURE THE REGION BY ITS BULK, NOT BY ITS EXTREMES ──
       A plain bounding box is wrong here, and measurably so.  The classifier
       that produces `mask` is a per-pixel colour test over hand-painted art,
       so it picks up a scatter of stray singles far from the real region: on
       stand-east the trouser test also accepted a handful of dark pixels up in
       the torso, which stretched the pants box from 55 rows to 129 and moved
       the print off the legs and onto the chest, where the mask then rejected
       every pixel of it -- the drawing silently did not appear at all.
       So: count the mask per row and per column, and keep only the rows and
       columns carrying a real share of it.  Strays are ones and twos; the
       region itself is tens.  A fraction of the peak (rather than a fixed
       count) keeps this working for a thin profile view as well as a broad
       front one. */
    /* ── AND MEASURE IT ON ONE PIECE, NOT ON ALL OF THEM (v2.3.1945) ──
       The bulk rule above handles specks; it does not handle the region
       SPLITTING.  A standing figure's trousers are one blob, but a running
       one's are two legs with a gap between them, and a box measured across
       both centres in that gap -- where the mask rejects nearly all of it.
       Measured with a solid 10x10 drawing through a full cycle, the print's
       visible area collapsed from 465px on the standing frame to 4px mid-
       stride on jog-east, and to 2-3px on jog-northeast and hit.  A print you
       drew on your trousers all but vanished whenever you ran.
       So the box is measured on the LARGEST connected piece of the region in
       that frame -- one leg -- which is where a print sits anyway.  On every
       single-piece frame (all five standing facings, and the tattoo's torso)
       the largest piece IS the whole region, so those are unchanged to the
       pixel; only the frames that were broken move. */
    /* v2.3.1949: a figure has two arms, and the single-piece rule above would
       ink only the bigger one.  When each piece is stamped it is also its own
       confinement, so one arm's box can never bleed onto the other. */
    if (eachPiece && !seenBuf) seenBuf = new Uint8Array(w * h);
    const pieceList = eachPiece ? framePieces(mask, w, h, x0, x1, seenBuf, opts && opts.pieceKeep) : [null];   /* v2.3.2856: pieceKeep */
    for (let pi = 0; pi < pieceList.length; pi++) {
    /* One scratch mask for the whole sheet, painted from this piece's cell
       list and wiped again by the same list — O(piece), not O(sheet). */
    if (eachPiece) {
      if (!scratch) scratch = new Uint8Array(w * h);
      const cs = pieceList[pi];
      for (let i = 0; i < cs.length; i++) scratch[cs[i]] = 1;
    }
    /* v2.3.2855: with a fixed box the piece is only asked "is there any region
       in this frame", which the mask answers without _largestPiece's full-sheet
       visited map -- a 633 KB allocation per frame per region on the chop strip. */
    const piece = eachPiece ? scratch : (fixedBoxes ? mask : _largestPiece(mask, w, h, x0, x1));
    const confine = eachPiece ? scratch : mask;
    const release = () => {
      if (!eachPiece) return;
      const cs = pieceList[pi];
      for (let i = 0; i < cs.length; i++) scratch[cs[i]] = 0;
    };
    const rowN = new Int32Array(h), colN = new Int32Array(x1 - x0);
    let peakRow = 0, peakCol = 0;
    for (let y = 0; y < h; y++) {
      for (let x = x0; x < x1; x++) {
        if (!piece[y * w + x]) continue;
        if (++rowN[y] > peakRow) peakRow = rowN[y];
        if (++colN[x - x0] > peakCol) peakCol = colN[x - x0];
      }
    }
    if (!peakRow) { release(); continue; }   /* this piece has nothing here */
    const rowMin = Math.max(2, peakRow * REGION_KEEP), colMin = Math.max(2, peakCol * REGION_KEEP);
    let ty = Infinity, by = -1;
    for (let y = 0; y < h; y++) if (rowN[y] >= rowMin) { if (y < ty) ty = y; if (y > by) by = y; }
    /* ── THE COLUMN EXTENT IS MEASURED IN THE FRAME'S OWN SPACE (v2.3.1992) ──
       Owner: "the face tattoo only showing on idle and disappears during jog
       but then pops up on one frame."
       `colN` is indexed from the LEFT EDGE OF THIS FRAME (`x - x0` above); `lx`
       and `rx` are coordinates on the whole SHEET.  The line that walked the
       histogram compared the two directly — `if (x < lx) lx = x + x0` — so on
       frame 0, where x0 is 0 and the two spaces coincide, it was right, and on
       every later frame `lx` held a sheet coordinate while `x` counted from 0,
       so every kept column looked further left than the one before it and both
       ends walked to the LAST one.  Measured on jog-east: frame 0 fits
       lx 128 -> rx 163, and frame 1, whose kept columns are the same 36-wide
       run, fits lx 419 -> rx 419 — a single column.
       gridFit then clamps that 1px box back up to a 16px grid (Math.max(ART_W,
       ...)), so the paint did not vanish so much as get crushed: rendered and
       looked at, the face band on frame 1 is a narrow sliver jammed against the
       leading edge of the face, half of it off the head and clipped away by the
       mask.  That is also why nothing ever threw — every piece of arithmetic
       downstream was valid, it was just measuring the wrong thing.
       THE ONE FRAME IT WORKED ON IS FRAME 0 OF THE STRIP, which is what the
       owner saw pop up, and it is also why every STANDING facing was fine —
       those sheets are one frame, so x0 is always 0.
       So the histogram is now walked entirely in local space and converted to
       sheet coordinates ONCE, at the end.  The two spaces can no longer meet
       in a comparison.
       REGION_KEEP IS UNCHANGED, deliberately.  With the indices agreeing it
       measured well on all 40 sheet/region pairs — it keeps 74-100% of the
       true column run on the face, 59-100% on the chest and 76-100% on the
       trousers (median 0.95), never collapsing below 4px on any of the three.
       Swapping it for a mass quantile (the other candidate) trims MORE:
       stand-south's face goes 45px -> 38px at 2% tails, which would move every
       already-correct tattoo on every standing frame for no gain here.  The
       stray-rejection v2.3.1945 added it for is exactly what it still does. */
    let cLo = Infinity, cHi = -1;
    for (let x = 0; x < colN.length; x++) if (colN[x] >= colMin) { if (x < cLo) cLo = x; if (x > cHi) cHi = x; }
    if (cHi < 0 || by < 0) { release(); continue; }
    if (fixedBoxes) {   /* v2.3.2855: see `fixedBoxes` above */
      const _fb = fixedBoxes[f];
      if (!_fb) { release(); continue; }
      cLo = _fb[0]; cHi = _fb[1]; ty = _fb[2]; by = _fb[3];
    }
    /* cLo/cHi are already local to the frame and ty/by are sheet rows needing
       no conversion, so the median is of the same shape in every frame. */
    if (pass === 0) { _fits.push([cLo, cHi, ty, by]); release(); continue; }
    let _cLo = cLo, _cHi = cHi, _ty = ty, _by = by;
    /* ── CORRECT THE OUTLIERS, DO NOT OVERWRITE THE STRIP ──
       Replacing EVERY frame's box with the median was tried and is wrong: a
       strip whose frames genuinely differ (a sword swing throws the torso
       around far more than a jog bob) then gets one box that fits none of them,
       and on a frame where it misses the mask entirely NOTHING paints.
       Measured: mp-standinart's thinnest gain fell to 0 on sword-south-torso
       frame 1 and bow-northwest-torso frame 1.
       So a frame keeps its own fit unless that fit is an OUTLIER against the
       strip.  Normal frames come out byte-for-byte as before -- which is what
       leaves the swing and block strips alone -- and only the frames the arms
       wrecked are pulled back onto the shape the pose actually holds.
       The band is generous on purpose: this is here to catch a chest halved by
       a passing arm (measured at 0.42-0.66 of the median on jog-south), not to
       flatten the honest breathing of an animation. */
    if (_med) {
      const _mh = _med[3] - _med[2], _mw = _med[1] - _med[0];
      const _h = by - ty, _w2 = cHi - cLo;
      const _off = (_mh > 0 && (_h < _mh * 0.75 || _h > _mh * 1.33))
        || (_mw > 0 && (_w2 < _mw * 0.75 || _w2 > _mw * 1.33));
      if (_off) { _cLo = _med[0]; _cHi = _med[1]; _ty = _med[2]; _by = _med[3]; }
    }
    const lx = _cLo + x0, rx = _cHi + x0;
    /* v2.3.1950: the region's own mean brightness, so ink can be shaded BY the
       body rather than pasted flat over it — see INK_TUNE. */
    let refLum = 0;
    if (underSkin) {
      let n = 0, sum = 0;
      for (let y = _ty; y <= _by; y++) {
        for (let x = lx; x <= rx; x++) {
          if (!confine[y * w + x]) continue;
          const i = (y * w + x) * 4;
          sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          n++;
        }
      }
      refLum = n ? sum / n : 128;
    }
    const { ox, oy, cw, ch } = gridFit(lx, rx, _ty, _by, box);
    /* v2.3.1992: with `profile` set, the report carries the row/column HISTOGRAMS
       the extent was measured from, not just the extent.  The vanishing face
       tattoo was three wrong readings deep before anyone looked at the shape of
       colN — a profile head's columns are a spike, a standing torso's are a
       plateau — and no amount of staring at lx/rx says which one you have.
       Diagnostic only, gated by the caller (window.__btGridProbe), and it
       allocates two small arrays per frame when asked and none when not. */
    /* ═══ v2.3.2082: THE FRAME'S OWN FIGURE BOX, UNDER THE PROBE ═══
       Owner: "Check tattoo and pattern placements on all animations for
       consistency."  The grid alone cannot answer that.  gridFit CENTRES the
       drawing on the region box (ox = box centre - dw/2, oy = ty + bh*cy -
       dh/2), so the drawing's position RELATIVE TO THAT BOX is constant by
       construction on every frame of every sheet -- measure it and you have
       measured the arithmetic, not the art.  What can drift is where the BOX
       sits on the body, and that only shows against a third thing: the figure
       itself.  So under the probe each frame also reports its own opaque
       extent, and a scenario can ask where the ink landed on the CHARACTER.
       Diagnostic only: one extra pass over the frame, and only when a QA
       probe has asked for histograms. */
    let fx0 = 0, fx1 = -1, fy0 = 0, fy1 = -1, fcx = 0, fcy = 0, fn = 0;
    if (profile) {
      fx0 = Infinity; fy0 = Infinity;
      let sx = 0, sy = 0;
      for (let y = 0; y < h; y++) {
        for (let x = x0; x < x1; x++) {
          if (d[(y * w + x) * 4 + 3] <= 24) continue;
          if (x < fx0) fx0 = x;
          if (x > fx1) fx1 = x;
          if (y < fy0) fy0 = y;
          if (y > fy1) fy1 = y;
          sx += x; sy += y; fn++;
        }
      }
      if (fx1 < 0) { fx0 = 0; fy0 = 0; }
      if (fn) { fcx = sx / fn; fcy = sy / fn; }
    }
    /* v2.3.2083: fx0/fx1/fcx are SHEET coordinates, the same space as ox/lx,
       so a placement subtracts cleanly.  `fw` is carried so a reader that
       wants the FRAME-LOCAL figure -- the pattern question, where the tile is
       phased on the cel -- can take fx0 - frame*fw rather than measuring the
       256px-per-frame stride, which is what the first cut of mp-inkplace did
       and why it reported a figure moving 7162px inside a 256px frame.
       CENTROID AND AREA, not just the box: a swinging sleeve moves the box's
       edge 21px on jog-east while the body under it moves 1.4px, so a box is
       far too noisy to measure ink drift against (tools/dev/pattern-drift.py
       has both numbers).  sqrt(fn) is the scale that goes with the centroid --
       an area is much steadier than a width for the same reason. */
    /* ═══ v2.3.2461: HOW MUCH GARMENT IS UNDER EACH CELL ═══
       Owner: "The pants area on the editor doesn't let you put your design all
       the way to the edge of the squares."  From outside, a cell that paints
       nothing and a cell that was never reached are the same picture -- an
       empty square -- and the difference decides which knob is wrong: the grid
       is too big for the region (cells hang off the garment) or too small (you
       run out of squares before you run out of trousers).  Only the stamp can
       tell them apart, because only the stamp holds `confine`.
       So under the probe each cell reports how many of its pixels pass the
       mask.  Zero means unusable: draw there and nothing appears, ever.
       Indexed in ART space (mirrored back), so a reader compares it against
       the drawing rather than against the screen.
       Diagnostic only, behind the same window.__btGridProbe gate as the
       histograms: one extra pass over the region when asked, none when not. */
    let cellN = null;
    if (profile) {
      cellN = new Array(ART_W * ART_H).fill(0);
      for (let gy = 0; gy < ART_H; gy++) {
        for (let gx = 0; gx < ART_W; gx++) {
          const cpx = Math.round(ox + gx * cw), cpy = Math.round(oy + gy * ch);
          const cpw = Math.round(ox + (gx + 1) * cw) - cpx;
          const cph = Math.round(oy + (gy + 1) * ch) - cpy;
          let n = 0;
          for (let y = cpy; y < cpy + cph; y++) {
            if (y < 0 || y >= h) continue;
            for (let x = cpx; x < cpx + cpw; x++) {
              if (x < x0 || x >= x1) continue;
              if (confine[y * w + x]) n++;
            }
          }
          cellN[gy * ART_W + (mirror ? (ART_W - 1 - gx) : gx)] = n;
        }
      }
    }
    if (report) report.push(profile
      ? { ox, oy, cw, ch, lx, rx, ty: _ty, by: _by, frame: f, fx0, fx1, fy0, fy1,
          fcx, fcy, fn, fw: frameW, cellN,
          rowN: Array.from(rowN), colN: Array.from(colN) }
      : { ox, oy, cw, ch, lx, rx, ty: _ty, by: _by, frame: f });
    for (let gy = 0; gy < ART_H; gy++) {
      for (let gx = 0; gx < ART_W; gx++) {
        const col = artColorAt(art, mirror ? (ART_W - 1 - gx) : gx, gy);
        if (!col) continue;
        const R = parseInt(col.slice(1, 3), 16), G = parseInt(col.slice(3, 5), 16), B = parseInt(col.slice(5, 7), 16);
        const px = Math.round(ox + gx * cw), py = Math.round(oy + gy * ch);
        const pw = Math.round(ox + (gx + 1) * cw) - px, ph = Math.round(oy + (gy + 1) * ch) - py;
        for (let y = py; y < py + ph; y++) {
          if (y < 0 || y >= h) continue;
          for (let x = px; x < px + pw; x++) {
            if (x < x0 || x >= x1) continue;
            if (!confine[y * w + x]) continue;   /* confined to the region */
            const i = (y * w + x) * 4;
            if (underSkin) {
              const sr = d[i], sg = d[i + 1], sb = d[i + 2];
              /* Shade the ink by how light or dark THIS pixel of the body is
                 relative to the region's average, so the mark follows the
                 muscle shading and the contour lines instead of flattening
                 them.  Clamped: a contour line is near-black and would
                 otherwise take the ink to zero. */
              let sh = 1;
              if (INK_TUNE.shade > 0 && refLum > 0) {
                const lum = 0.299 * sr + 0.587 * sg + 0.114 * sb;
                sh = 1 + (lum / refLum - 1) * INK_TUNE.shade;
                if (sh < 0.55) sh = 0.55; else if (sh > 1.45) sh = 1.45;
              }
              /* v2.3.1950: a FIXED alpha cannot work.  Measured on the three
                 skin tones: black ink at 0.6 alpha reads beautifully on pale
                 skin and all but disappears on dark skin, because black on
                 dark brown has almost no contrast to begin with.  So the ink
                 gets more opaque exactly where it would otherwise vanish —
                 which is also how real ink behaves, more of it being what you
                 need to show up.  Full translucency where the ink and the skin
                 are far apart, opaque where they are close. */
              let A = INK_TUNE.alpha;
              if (INK_TUNE.contrast > 0) {
                const lumI = 0.299 * R * sh + 0.587 * G * sh + 0.114 * B * sh;
                const lumS = 0.299 * sr + 0.587 * sg + 0.114 * sb;
                const c = Math.abs(lumI - lumS) / 255 / INK_TUNE.contrast;
                if (c < 1) A = A + (1 - A) * (1 - c);
              }
              d[i] = sr + (R * sh - sr) * A;
              d[i + 1] = sg + (G * sh - sg) * A;
              d[i + 2] = sb + (B * sh - sb) * A;
            } else {
              d[i] = R; d[i + 1] = G; d[i + 2] = B;
            }
            painted++;
          }
        }
      }
    }
    release();
    }
  }
  }
  return painted;
}

/* The component-wise median of every frame's fit.  Median rather than mean
   because the frames this exists to ignore are outliers in BOTH directions -- a
   collapsed chest and an arm-stretched one -- and a mean would let each of them
   drag the box a little of the way toward itself. */
function _medianFit(fits) {
  const pick = (i) => {
    const v = fits.map((a) => a[i]).sort((x, y) => x - y);
    return v[v.length >> 1];
  };
  return [pick(0), pick(1), pick(2), pick(3)];
}

/* Where each drawing sits inside its region.  Fractions, not pixels, so they
   hold at any sheet resolution and through every pose. */
/* Tuned against the shipped art, not guessed: the trouser region on these
   sheets is a short pair of shorts (waist to mid-thigh, 55 rows on stand-south),
   so a small print sat on the waistband where the leg gap ate half of it.  These
   numbers fill the shorts and sit just below the belt line.  The chest box is
   the same idea one region up. */
/* ═══ v2.3.2461: AND THE TROUSERS COVER THEIRS ═══
   Owner: "The pants area on the editor doesn't let you put your design all the
   way to the edge of the squares."

   This is the note two paragraphs down ("PANTS_BOX is deliberately NOT
   changed") coming back.  v2.3.1994 gave the three SKIN grids their whole
   region because an inset rectangle inside a framed region is invisible -- the
   editor draws the region, you draw anywhere in it, and the ink outside the
   rectangle silently does nothing.  Trousers were left out because nobody had
   reported them and the print had been tuned against the leg gap.  Since
   v2.3.2416 the pants editor frames the actual trousers, so the mismatch is
   now on screen: measured on the shipped shorts, the region is 38 x 54 px and
   0.78 x 0.62 made the grid 30 x 33 -- a four-pixel margin of undrawable
   fabric each side and roughly ten above and below.

   So the trousers now match the skin: the grid IS the region the editor
   frames, and what you can see is what you can ink.  The mask still confines
   the paint, so the cells that now sit over the gap between the legs paint
   nothing there -- they simply stop being cells you cannot reach.  Same two
   costs v2.3.1994 named: a cell is coarser, and an existing pants drawing
   keeps its cells and therefore spreads outward. */
export const PANTS_BOX = { fillW: 1, fillH: 1, cy: 0.50 };   /* the whole garment */
/* ═══ v2.3.1994: EVERY SKIN PIXEL IS TATTOOABLE ═══
 *
 * Owner: "Can you just make anywhere where skin is showing be tattooable?
 * It's confusing trying to draw on skin and not being able to (only certain
 * areas allowed)."
 *
 * The three skin boxes below used to be INSET rectangles inside their regions —
 * the chest grid covered 70% x 55% of the torso, the face 78% x 63% of the
 * head, the arm 92% x 40% of the limb.  The designer frames the whole REGION
 * (BodyInk's fitRegion measures lx..rx / ty..by, the region's own bulk box),
 * so what the owner saw was the whole chest with only a rectangle in the
 * middle of it accepting ink, and no line drawn anywhere to say where that
 * rectangle was.  Every touch outside it silently did nothing.  That is
 * exactly the report.
 *
 * So the three skin grids now COVER their region: fill 1.0 x 1.0 centred.
 * `gridFit` then puts the 16x16 exactly on lx..rx / ty..by, which is the box
 * the editor frames — what you can see is what you can ink, and the two can no
 * longer drift apart because they are now the same rectangle.
 *
 * WHAT THIS COSTS, STATED RATHER THAN DISCOVERED LATER (the same two prices
 * v2.3.1965 paid to reach the forehead):
 *   - a cell is COARSER.  The face's 16 rows now spread over the head's full
 *     ~42 sheet rows instead of 26, and the chest's over the whole torso.
 *   - an EXISTING skin drawing keeps its cells and therefore MOVES, outward
 *     from the middle of the region towards its edges.
 * Neither is avoidable while the ask is "all of it": a 16x16 stretched over
 * more body is a coarser 16x16.  The mask still confines the paint, so cells
 * that now sit over the crown, the ears or a shoulder seam paint nothing
 * there — they simply stop being cells you cannot reach.
 *
 * PANTS_BOX was deliberately NOT changed here: trousers are not skin, the
 * print there was tuned against the leg gap (see above), and nobody had
 * reported it.  v2.3.2461: somebody did, and it now covers its region too --
 * see the note on PANTS_BOX itself.
 */
export const TATTOO_BOX = { fillW: 1, fillH: 1, cy: 0.50 };  /* the whole bare torso */
/* v2.3.1949 (owner: "Allow tattoos on the face and arms too").
   A face is small and mostly eyes, so the ink covers less of it and sits low —
   a cheek/jaw mark rather than a mask over the eyes.  An arm is a narrow
   vertical strip, so its box is nearly the full width of the limb. */
/* ═══ v2.3.1950: INK UNDER SKIN ═══
   Owner: "what effect can make these really look like tattoos instead of just
   black lines on the character?  Maybe making them have some semi transparency?"

   Right diagnosis.  A tattoo was REPLACING the skin pixel outright, so it
   ignored every bit of the body's shading and read as a sticker stuck on.  Ink
   is under skin: some skin shows through it, and the body's own light and
   shadow fall across it.

   These three numbers were CHOSEN BY RENDERING, not guessed — every
   combination on the same figure, on alabaster / tan / ebony, with black ink
   and with white, on the chest and then on the face and arms:

     alpha 0.60     how much skin shows through.  0.85 still read as paint;
                    0.50 lost the face mark on dark skin.
     shade 1.0      the ink is modulated by how light or dark the body is at
                    that pixel, relative to the region's average, so a mark
                    follows the arm's curve instead of flattening it.
     contrast 0.35  the window over which alpha ramps back to opaque.

   THE THIRD ONE IS THE INTERESTING ONE.  A fixed alpha cannot work here: black
   ink at 0.60 looks beautiful on pale skin and all but vanishes on dark skin,
   because black on dark brown has almost no contrast to start with — and the
   palette has fifteen colours against every skin tone.  So the ink is allowed
   to go opaque exactly where it would otherwise disappear, and stays
   translucent where ink and skin are far apart.  Which is also how real ink
   behaves: more of it is what you need in order to show up.

   Frozen because these are measured values, and because a mutable global that
   any module could change would silently re-tune every character in the game.
   Applied ONLY where `underSkin` is set — the three skin canvases.  A shirt
   print is ink ON fabric, not under skin, and stays opaque. */
export const INK_TUNE = Object.freeze({ alpha: 0.60, shade: 1.0, contrast: 0.35 });

/* ═══ v2.3.1965: THE FOREHEAD IS PART OF THE FACE ═══
   Owner, play-testing: "allow the user to zoom in on any part of the
   character skin to tattoo it ... whatever zoomed in body part you want
   (including forehead etc)."  The forehead was not reachable at all.
   MEASURED before moving it: the face REGION (head skin) runs rows 36..77 of
   the sheet, and the old box put its 16 rows at 52..71 — brow to upper lip.
   Everything above row 52, which is the whole forehead, had no cell over it,
   so no drawing could put ink there however hard you tried.
   The new numbers were chosen by RENDERING a full-grid tattoo at each
   candidate and looking (bald and under an afro), not by arithmetic:
     0.62/0.46/0.60  eyes to upper lip — the old reach.
     0.78/0.63/0.515 forehead to chin, temple to temple. THIS ONE.
     0.78/0.72/0.475 no further coverage: the skin mask clips the crown
                     anyway, so the extra rows are spent on nothing and every
                     cell gets coarser for it.
   The crown and the ears stay outside on purpose — the crown is under hair
   for all but a bald character, and ink there would read as a mistake.
   TWO CONSEQUENCES, stated rather than discovered later: the 16 rows now
   spread over 26 sheet px instead of 19, so a cell is coarser; and an
   existing face tattoo keeps its cells but covers more face than it did, so
   it moves. Both are the price of reaching the forehead at all. */
/* v2.3.1994: and the crown and the ears come inside after all — see the
   TATTOO_BOX note above.  "Ink there would read as a mistake" was a judgement
   made on the player's behalf, and the owner's answer to it is that being
   unable to draw where the skin plainly is reads as broken, which is worse.  A
   bald character can now ink his own scalp; a haired one paints under hair
   that covers it, which is the same rule a hat already follows. */
export const FACE_BOX = { fillW: 1, fillH: 1, cy: 0.50 };
/* v2.3.1994: the whole limb, shoulder to hand, rather than a band across the
   middle 40% of it.  `eachPiece` still gives each arm its own box, so this is
   the whole of EACH arm and not one box stretched across both. */
export const ARM_BOX = { fillW: 1, fillH: 1, cy: 0.50 };

/* ═══ v2.3.1949: THE OTHER TWO SKIN REGIONS ═══
 *
 * The chest tattoo has always been "bare skin ∩ the torso band" — the band the
 * shirt tracker already computes.  The face and the arms fall out of the SAME
 * two masks by position, so neither needs a new colour test (and a new colour
 * test over hand-painted art is exactly what produced the speck-chasing in
 * v2.3.1944/1945):
 *
 *   face = skin ABOVE the torso band       — the band starts at the neck seed
 *                                            row, so everything skin-coloured
 *                                            above it is head.
 *   arms = skin BESIDE the torso band      — within the band's own rows but not
 *                                            in it.  With a shirt on, the band
 *                                            IS the shirt, so this is the bare
 *                                            forearm; bare-chested, it is the
 *                                            upper arm outside the torso fill.
 *
 * Bounding the arms by the torso's own last row is what keeps them off the
 * SHINS: the art wears shorts, so a bare lower leg is skin too, and an
 * unbounded "skin that is not torso and not head" mask reaches the ankles.
 */
/* ═══ v2.3.2516: THE HEAD'S OWN BOX, WALKED DOWN FROM THE CROWN ═══
 * Owner (backlog triage 2026-09-14, art item 4): on the jog south and east
 * BOW-SHOT frames the face tattoo covers only the top half of the face.
 *
 * The cause is the boundary the splitter used, and it is only wrong on these
 * sheets.  "Face = skin above the torso band's FIRST row" is exact while the
 * topmost torso pixel in the frame is the collar, which it is on every walking
 * sheet: the arms hang at the sides, so nothing torso-coloured reaches higher
 * than the neck.  A bow shot raises BOTH arms to shoulder height and the draw
 * arm above it, so the band's first row lands at jaw height -- and the whole
 * lower half of the head then sits at-or-below it and is classified as arm.
 * The face canvas is fitted to whatever the face region's box is (FACE_BOX
 * fills it), so the drawing was squeezed into the forehead and the jaw went
 * bare.  It was not missing; it was somewhere else.
 *
 * So the boundary comes off the HEAD instead, and the head is found by walking
 * its own silhouette: start at the topmost skin run in the frame (the crown),
 * step down row by row taking the skin run that overlaps the one above, and
 * stop at the NECK -- the row where that run narrows to well under the widest
 * the head reached.  No flood fill, and no horizontal neck cut: v2.3.1986 tried
 * the second of those, found the jaw-and-neck mass was continuous with the
 * torso, and painted a shirt-coloured blob on the character's face (TRAPS).  A
 * run walk cannot leave the silhouette it started in, and the box it returns is
 * a hard column bound on top of the row bound.
 *
 * IT CAN ONLY EVER ADD.  The face keeps every pixel the old rule gave it --
 * `y < top` is untouched below -- and the new clause reaches down only as far
 * as the head box, only inside the head's own columns.  So a sheet where the
 * walk fails, or ends above the collar, renders exactly as it does today; the
 * worst case is the bug that is already shipped, not a new one.  That is
 * deliberate: this function bakes every body sheet in the game and the face is
 * the one region where being wrong is a blob on a character's face. */
const _HEAD_NECK_PINCH = 0.62;   /* narrower than this share of the widest row -> the neck */
const _HEAD_SHOULDER_W = 1.60;   /* wider than this -> the run has merged into the shoulders */

function _headBoxInFrame(skin, w, h, x0, x1) {
  let crown = -1;
  for (let y = 0; y < h && crown < 0; y++) {
    for (let x = x0; x < x1; x++) if (skin[y * w + x]) { crown = y; break; }
  }
  if (crown < 0) return null;
  let l = -1, r = -1;
  for (let x = x0; x < x1; x++) if (skin[crown * w + x]) { if (l < 0) l = x; r = x; }
  if (l < 0) return null;
  let maxW = r - l + 1, bot = crown;
  for (let y = crown + 1; y < h; y++) {
    /* every skin run on this row that OVERLAPS the head's current span, unioned.
       Overlap is what keeps the walk on the head: a raised fist beside the ear
       is its own run and is never joined unless it actually touches. */
    let nl = -1, nr = -1, x = x0;
    while (x < x1) {
      if (!skin[y * w + x]) { x++; continue; }
      let e = x;
      while (e + 1 < x1 && skin[y * w + e + 1]) e++;
      if (e >= l && x <= r) { if (nl < 0 || x < nl) nl = x; if (e > nr) nr = e; }
      x = e + 1;
    }
    if (nl < 0) break;                                  /* silhouette ended */
    const rw = nr - nl + 1;
    if (rw > maxW * _HEAD_SHOULDER_W) break;            /* shoulders */
    if (y > crown + 3 && rw < maxW * _HEAD_NECK_PINCH) break;   /* the neck */
    if (rw > maxW) maxW = rw;
    l = nl; r = nr; bot = y;
  }
  return { l, r, bot };
}

export function splitSkinRegions(skin, torso, w, h, frameW) {
  const frames = Math.max(1, Math.floor(w / frameW));
  const face = new Uint8Array(w * h);
  const arms = new Uint8Array(w * h);
  for (let f = 0; f < frames; f++) {
    const x0 = f * frameW, x1 = Math.min(w, x0 + frameW);
    let top = -1, bot = -1;
    for (let y = 0; y < h; y++) {
      for (let x = x0; x < x1; x++) {
        if (!torso[y * w + x]) continue;
        if (top < 0) top = y;
        bot = y;
        break;
      }
    }
    if (top < 0) continue;            /* no torso in this frame: place nothing */
    const head = _headBoxInFrame(skin, w, h, x0, x1);   /* v2.3.2516 */
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = x0; x < x1; x++) {
        if (!skin[row + x]) continue;
        if (y < top) face[row + x] = 1;
        /* v2.3.2516: the rest of the head, when the band's first row cut it in
           half.  Bounded on BOTH axes by the walked box, so it cannot reach the
           chest (row) or an arm held up beside the ear (column). */
        else if (head && y <= head.bot && x >= head.l && x <= head.r) face[row + x] = 1;
        else if (y <= bot && !torso[row + x]) arms[row + x] = 1;
      }
    }
  }
  return { face, arms };
}

/* ═══ v2.3.2855: FACE / TORSO / ARMS FROM SEEDS PLACED BY HAND ═══
 *
 * splitSkinRegions above is tuned to the WALKING body: a torso band, skin above
 * it is face, skin beside it is arm.  A pre-drawn stand-in that swings its arms
 * across its own chest breaks all three assumptions, measured on the
 * lumberjack (chop-strip): the raised hands count as face, the arm crossing
 * the chest counts as chest, and the split moves from frame to frame
 * (docs/specs/harvest-ink.md has the picture).
 *
 * So the caller says, per frame, roughly where each part is -- a few points or
 * short lines ON the head, the torso and the arms (standInInk.js) -- and every
 * seed starts a flood over the skin mask at once, one ring per step; a pixel
 * belongs to whichever part reaches it first.  The art's own dark outlines are
 * not skin, so they are walls: an arm drawn with an outline along both edges
 * is claimed exactly up to that outline however roughly its seed was placed.
 * Where the painter drew no outline -- a shoulder, a neck -- the floods meet
 * halfway, which is where a person would draw the line too.
 *
 * Skin no seed can reach is ARM.  Measured on the lumberjack, every such island
 * is a finger or the far arm, cut off from the body by its own outline.
 *
 * `seeds[f]` = { head, torso, arms }, each a list of polylines [x0,y0,x1,y1,...]
 * (a lone [x,y] is a point) in the frame's own pixels.  A seed that lands off
 * the skin is skipped, so a point on an outline costs nothing. */
function _seedLine(pts, put) {
  if (!pts || pts.length < 2) return;
  if (pts.length === 2) { put(Math.round(pts[0]), Math.round(pts[1])); return; }
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let k = 0; k <= n; k++) put(Math.round(ax + (bx - ax) * k / n), Math.round(ay + (by - ay) * k / n));
  }
}
export function splitSkinBySeeds(skin, w, h, frameW, seeds) {
  const frames = Math.max(1, Math.floor(w / frameW));
  const lab = new Uint8Array(w * h);        /* 1 face, 2 torso, 3 arms */
  const q = new Int32Array(frameW * h);     /* one frame's worth: each pixel is queued once */
  for (let f = 0; f < frames; f++) {
    const s = seeds && seeds[f];
    if (!s) continue;                        /* an unfitted frame gets no regions, so no ink */
    const x0 = f * frameW, x1 = Math.min(w, x0 + frameW);
    let qh = 0, qt = 0;
    const seedAs = (id) => (x, y) => {
      if (x < 0 || x >= x1 - x0 || y < 0 || y >= h) return;
      const p = y * w + x0 + x;
      if (!skin[p] || lab[p]) return;
      lab[p] = id; q[qt++] = p;
    };
    for (const pl of (s.head || [])) _seedLine(pl, seedAs(1));
    for (const pl of (s.torso || [])) _seedLine(pl, seedAs(2));
    for (const pl of (s.arms || [])) _seedLine(pl, seedAs(3));
    while (qh < qt) {
      const p = q[qh++], id = lab[p], x = p % w;
      if (x > x0 && skin[p - 1] && !lab[p - 1]) { lab[p - 1] = id; q[qt++] = p - 1; }
      if (x < x1 - 1 && skin[p + 1] && !lab[p + 1]) { lab[p + 1] = id; q[qt++] = p + 1; }
      if (p >= w && skin[p - w] && !lab[p - w]) { lab[p - w] = id; q[qt++] = p - w; }
      if (p + w < w * h && skin[p + w] && !lab[p + w]) { lab[p + w] = id; q[qt++] = p + w; }
    }
    for (let y = 0; y < h; y++) {
      for (let x = x0; x < x1; x++) { const p = y * w + x; if (skin[p] && !lab[p]) lab[p] = 3; }
    }
  }
  const face = new Uint8Array(w * h), torso = new Uint8Array(w * h), arms = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const v = lab[p];
    if (v === 1) face[p] = 1; else if (v === 2) torso[p] = 1; else if (v === 3) arms[p] = 1;
  }
  return { face, torso, arms };
}

/* How much of a frame's biggest piece a second piece must reach to count as a
   limb of its own rather than a speck.  Two arms are within a few pixels of
   each other; a stray run of classified skin is a fraction of one. */
const PIECE_KEEP = 0.35;

/** Every connected piece of `mask` in one frame that is a real share of the
 *  largest, each as a LIST OF CELL INDICES.  A figure has TWO arms, and
 *  _largestPiece — right for a print on one trouser leg — would tattoo only the
 *  bigger one.
 *
 *  Cell lists rather than a mask per piece, deliberately: a full-sheet
 *  Uint8Array is 458 KB on a jog strip, and one per piece per frame came to
 *  ~13 MB of garbage for a single bake — measured at +34 ms on jog-east, which
 *  is two dropped frames the moment a tattooed player walks on screen.  The
 *  caller paints one reusable scratch mask from the list and clears just the
 *  cells it set. */
export function framePieces(mask, w, h, x0, x1, seenBuf, keepRatio) {
  /* `seenBuf` is the caller's reusable visited-map.  A fresh Uint8Array per
     FRAME is 458 KB on a jog strip and 6 MB across the sheet, for a buffer whose
     only job is to be zero at the start — so it is wiped by the cells that were
     set, which is O(region) rather than O(sheet). */
  const seen = seenBuf || new Uint8Array(w * h);
  const found = [];
  for (let y = 0; y < h; y++) {
    for (let x = x0; x < x1; x++) {
      const p0 = y * w + x;
      if (!mask[p0] || seen[p0]) continue;
      const cells = [p0];
      seen[p0] = 1;
      for (let i = 0; i < cells.length; i++) {
        const q = cells[i];
        const qy = (q / w) | 0, qx = q - qy * w;
        if (qx > x0 && mask[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; cells.push(q - 1); }
        if (qx < x1 - 1 && mask[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; cells.push(q + 1); }
        if (qy > 0 && mask[q - w] && !seen[q - w]) { seen[q - w] = 1; cells.push(q - w); }
        if (qy < h - 1 && mask[q + w] && !seen[q + w]) { seen[q + w] = 1; cells.push(q + w); }
      }
      found.push(cells);
    }
  }
  /* Wipe only what was marked, so the buffer is reusable next frame. */
  if (seenBuf) for (const c of found) for (let i = 0; i < c.length; i++) seen[c[i]] = 0;
  if (!found.length) return [];
  let best = 0;
  for (const c of found) if (c.length > best) best = c.length;
  /* v2.3.2856: a caller whose figure's limbs differ more than two arms do may
     set its own share -- the cook's far arm is a quarter of his near one (see
     standInInk.js).  Everything else keeps PIECE_KEEP. */
  const keep = Math.max(8, best * (keepRatio != null ? keepRatio : PIECE_KEEP));
  return found.filter((c) => c.length >= keep);
}

/* ═══ v2.3.1941: PATTERNS ═══
 *
 * Owner: "patterns for clothing like shirt and pants."
 *
 * A pattern is a small tile repeated across the WHOLE garment, so unlike the
 * drawing above there is no box to measure and no chest to find — every pixel
 * of the region gets a tile cell.  Two things are worth stating because both
 * were decisions, not defaults:
 *
 * ── THE TILE IS ANCHORED TO THE FRAME, NOT TO THE GARMENT ──
 * Anchoring to the garment's own bounding box would make the pattern move WITH
 * the shirt, which sounds more correct and looks worse: the box shifts a pixel
 * or two between animation frames, so the whole pattern would jump by a cell
 * fraction every frame and stripes would crawl over a jogging player.  Anchored
 * to the frame origin the pattern is rock steady and the garment moves through
 * it by the same pixel or two — invisible at this scale, where one tile cell is
 * two or three pixels to begin with.
 *
 * ── MIRRORING, SAME RULE AS THE DRAWING ──
 * Three facings are drawn flipped.  A vertical stripe does not care, but a
 * diagonal or a chevron reverses, so the tile is read pre-flipped on those
 * facings exactly as the drawing is.
 */

/* ═══ v2.3.1942: PAINT THE FABRIC, NOT THE LINE ART ═══
 *
 * Owner: "For the patterns can you keep it contained within the black outlines
 * of the shirt and pants?  Otherwise it makes the clothes appear floating or
 * like one dimensional."
 *
 * Exactly right, and it is one rule for both garments even though they were
 * failing for two different reasons.  Measured on the shipped art:
 *
 *   SHIRT (its own sprite, masked by plain alpha).  The sheet is sharply
 *   bimodal: 96 of 673 opaque pixels on stand-south are the outline at
 *   luminance 0-31, 563 are white fabric at 224-255, and only ~14 sit anywhere
 *   between.  The pattern was painting the outline flat along with the fabric.
 *
 *   TROUSERS (a classified region of the body sheet).  The true black outline
 *   is already OUTSIDE the region — the green test rejects it — but the
 *   region's own rim is the dark shading just inside that outline, and it is
 *   what gives the legs their roundness: 253 rim pixels averaging luminance 62
 *   against an interior averaging 104.  The pattern was flattening that.
 *
 * So: a pattern or a print only paints the LIT part of a garment, and the line
 * art and shading show through it the way they show through dye.
 *
 * ── WHY THE TEST RUNS ON THE ORIGINAL ART ──
 * Both garments are recoloured — the shirt by a tint, the trousers by a retint
 * — so "is this pixel dark" asked after the colour is applied would answer yes
 * to the whole garment on a black shirt and paint nothing at all.  The source
 * art is fixed, so the threshold is measured against that and holds for every
 * colour a player can pick.
 *
 * ── AND WHY IT FAILS SAFE ──
 * If a future sheet is dark-based, this rule would mask nearly everything out
 * and the pattern would silently vanish.  Both callers fall back to the plain
 * region when the lit mask comes out too small to be a garment.
 */
const LIT_MIN = 4;              /* below this share of the region, distrust the rule */

/** Luminance of the pixel at byte offset `i`. */
function _lum(d, i) { return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }

/** Drop the darkest pixels of `mask` (outline + shading), measured on `base`
 *  — the ORIGINAL, un-recoloured pixels.  Returns the original mask unchanged
 *  if the result would be too small to be a garment. */
export function litFabricMask(base, mask, n, minLum) {
  const lit = new Uint8Array(n);
  let kept = 0, had = 0;
  for (let p = 0; p < n; p++) {
    if (!mask[p]) continue;
    had++;
    if (_lum(base, p * 4) < minLum) continue;
    lit[p] = 1; kept++;
  }
  /* Nothing recognisable left -> the threshold is wrong for this art; paint the
     whole region rather than dropping the feature on the floor. */
  if (!had || kept * LIT_MIN < had) return mask;
  return lit;
}

/* Thresholds, from the measurements in the block above.  The shirt's sits in
   the middle of a nearly empty gap (32-223 holds ~14 of 673 pixels), so it is
   not a tuned number — anything in that band gives the same answer.  The
   trousers' is a real split of a continuous range, chosen between the rim's
   average (62) and the interior's (104). */
export const SHIRT_LIT_MIN = 96;
export const PANTS_LIT_MIN = 80;
/* v2.3.1944: the boots are FLAT gray by construction — the classifier that
   finds them demands a channel spread under 28 and a max of 45-140 — so unlike
   the trousers there is no lit/shaded split to protect, only the near-black
   outline pixels that creep in at the edges.  Low, and doing little. */
export const SHOES_LIT_MIN = 52;

/* ═══ v2.3.1945: A CLASSIFIED REGION HAS SPECKS IN IT, AND A TILE PAINTS THEM ═══
 *
 * The trouser and boot regions are found by a per-pixel colour test over
 * hand-painted art, and both tests accept a scatter of pixels nowhere near the
 * garment.  stampRegion copes, because it measures a BOX from the region's bulk
 * and never reaches a speck outside it.  stampPattern does not: it tiles every
 * masked pixel, so the specks come out wearing the pattern colour.
 *
 * ── WHY THIS IS POSITIONAL, AFTER A ROW-BAND RULE FAILED ──
 * v2.3.1944 kept the contiguous band of rows holding the busiest row.  That
 * works on the STAND sheets, where the specks are a handful of pixels marooned
 * far from the garment, and it fails on the animation sheets, where they are
 * neither few nor marooned: on jog-south the boot test picks up runs of 12-20px
 * at rows 34-51 -- as dense as a boot -- so on five of the 26 frames the band
 * centred on the SPECKS and dropped the boots entirely.  A patterned shoe put
 * its stripes on the character's head and left the feet plain.
 *
 * Density cannot separate them and neither can size: measured per frame, a
 * boot fragments into components of 132/112/88px while a speck run reaches
 * 60px, so any size floor either keeps specks or eats a boot.
 *
 * POSITION separates them completely, because it is the one thing the art
 * guarantees: boots are at the feet and trousers are on the legs.  Measured
 * over 156 frames -- every facing of stand, jog and hit -- as the height a
 * garment reaches UP FROM THE FEET, as a fraction of the figure's own height:
 *
 *     boots      max 0.255   (deepest: jog-southwest frame 19)
 *     trousers   max 0.567   (deepest: hit-south frame 5)
 *
 * The ceilings below sit well clear of both, and the figure's extent is
 * measured per frame from its own alpha, so a pose that stands taller or
 * crouches lower carries the cut with it rather than fighting it.
 */
export const SHOES_MAX_UP = 0.35;    /* measured max 0.255 */
export const PANTS_MAX_UP = 0.68;    /* measured max 0.567 */

/** A copy of `mask` keeping only what lies within `maxUp` of the figure's feet,
 *  measured per frame from the figure's own opaque extent in `d`.
 *  Returns the input unchanged if that would leave nothing. */
export function regionFromFeet(d, mask, w, h, frameW, maxUp) {
  const frames = Math.max(1, Math.floor(w / frameW));
  const out = new Uint8Array(w * h);
  let kept = 0;
  for (let f = 0; f < frames; f++) {
    const x0 = f * frameW, x1 = Math.min(w, x0 + frameW);
    let top = -1, bot = -1;
    for (let y = 0; y < h; y++) {
      let any = false;
      for (let x = x0; x < x1; x++) if (d[(y * w + x) * 4 + 3] > 40) { any = true; break; }
      if (any) { if (top < 0) top = y; bot = y; }
    }
    if (bot < 0) continue;
    const limit = bot - (bot - top + 1) * maxUp;
    for (let y = Math.max(0, Math.ceil(limit)); y <= bot; y++) {
      for (let x = x0; x < x1; x++) if (mask[y * w + x]) { out[y * w + x] = 1; kept++; }
    }
  }
  return kept ? out : mask;
}

/** Tile `pat` (a parsed pattern from patternCatalog) across every pixel of
 *  `mask`, in place on the pixel array.  Returns the number of pixels painted. */
/* ═══ v2.3.2082: THE TILE IS PINNED TO THE GARMENT, NOT TO THE CEL ═══
 *
 * Owner: "Check tattoo and pattern placements on all animations for
 * consistency."
 *
 * A TATTOO was already consistent: stampRegion measures the body region every
 * frame and gridFit centres the drawing in it, so the ink rides the character
 * wherever the animation puts him.  A PATTERN was not fitted at all.  It
 * phased on `x % frameW` and on `y` — the frame's own coordinates — which the
 * old comment defended as "so every frame of a strip tiles identically".  That
 * is true and it is the bug: the TILE is identical frame to frame while the
 * FIGURE inside the frame is not, so the fabric slides underneath a pattern
 * that stands still.
 *
 * MEASURED, over every shipped pose sheet (tools/dev/pattern-drift.py) — how
 * far the figure's own box travels inside its frame across one cycle, in
 * 256-space pixels, against tiles that repeat every 12-16px
 * (traits/patternCatalog.js):
 *
 *     sword-north   107 across,  79 down     ~7 whole tile repeats
 *     dodge-east     41 across, 108 down     ~7
 *     bow-east       39 across                ~3
 *     jog-east       21 across                ~1.5
 *     hit-south      20 across,  20 down      ~1.5
 *
 * At one repeat every stripe stands where its neighbour was.  A player running
 * east in a striped shirt watched the stripes crawl a stripe and a half across
 * the fabric every stride, and a sword swing dragged them seven.
 *
 * ── THE ANCHOR IS THE GARMENT'S CENTROID, AND WHY NOT ITS BOX ──
 * The obvious anchor is the mask's bounding box, and it is wrong on exactly
 * the pose that matters: a sleeve swinging forward moves the shirt's left edge
 * 21px on jog-east while the torso under it barely moves, so a box-anchored
 * pattern would jump with the arm.  The CENTROID of the garment's own pixels
 * moves with the cloth: the same jog-east cycle moves it 1.4px.  It is also
 * cheap, needs no extra classification, and degrades sanely — a garment that
 * genuinely travels (the roll, the lunge) carries its pattern along, which is
 * the whole point.
 *
 * Rounded to a whole pixel so the phase cannot jitter sub-cell between frames;
 * against a 12px repeat a 1px anchor wobble is invisible, and a float phase
 * would quantise differently on adjacent frames for no gain.
 */
/* ═══ v2.3.3696: ON THE MINER (AND A STAND-IN), THE CHEST STAYS WHERE THE BODY IS ═══
 * The owner: "Also the shirt while mining still moves around a lot. It would
 * be better to have it move less."  The miner's sheet (gearSheets.js
 * STABLE_PRINT_POSES) and the gathering and combat stand-ins (the strips whose
 * frames are not square) raise their arms over the head; composeShirt's
 * `frameW` turns this on for them.  Each frame's print was placed from that
 * frame's chest box (its widest upper row, its top and its bottom) and its
 * pattern from the garment's centroid, and the raised sleeves move both: over
 * the tee's 14 mining frames the print's middle moved 4.6 px against the hem
 * (10 px on the frame) and its size by 7 x 7 px, and the pattern's anchor 5 x
 * 7 px, on a 128 px frame, while the body under them moved only with the
 * swing's crouch and sway.
 *
 * So on these strips each frame is anchored where the body is: the HEM (the
 * shirt's lowest row: it drops with the real crouch, 69 -> 75 there) and the
 * middle of the TORSO across (the centre of the garment's pixels in a band a
 * quarter to a half of the shirt's height above the hem, where no sleeve
 * reaches: it follows the body's own 3.5 px sway), with ONE height for the strip
 * (the median of its frames).  The walking sheets keep their own anchors.
 *
 * `isOn(p)` says whether pixel p is the garment.  Returns
 * { frames: [{ bot, cx } | null], bh } in each frame's own space, or null. */
export function torsoAnchors(isOn, W, H, fw) {
  const frames = Math.max(1, Math.round(W / fw));
  const out = new Array(frames).fill(null);
  const hs = [];
  for (let f = 0; f < frames; f++) {
    const x0 = f * fw, x1 = Math.min(W, x0 + fw);
    let top = -1, bot = -1;
    for (let y = 0; y < H; y++) {
      for (let x = x0; x < x1; x++) {
        if (isOn(y * W + x)) { if (top < 0) top = y; bot = y; break; }
      }
    }
    if (top < 0) continue;
    out[f] = { top, bot, cx: (x1 - x0) / 2 };
    hs.push(bot - top + 1);
  }
  if (!hs.length) return null;
  hs.sort((a, b) => a - b);
  const bh = hs[(hs.length - 1) >> 1];
  for (let f = 0; f < frames; f++) {
    const a = out[f];
    if (!a) continue;
    const x0 = f * fw, x1 = Math.min(W, x0 + fw);
    const y0 = Math.max(0, Math.round(a.bot - bh * 0.5));
    const y1 = Math.max(y0, Math.round(a.bot - bh * 0.25));
    let sx = 0, n = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x < x1; x++) if (isOn(y * W + x)) { sx += x - x0; n++; }
    }
    if (n) a.cx = sx / n;
  }
  return { frames: out, bh };
}

/* v2.3.4037: `cellK` scales the tile's cell for a figure drawn at another size
   than the walking body's 256 sheet (a stand-in: standInGarb.js
   STANDIN_GARB_K), rounded to whole pixels so every stripe is as wide as the
   next; omitted, the cell is the tile's own. */
export function stampPattern(d, w, h, frameW, mask, pat, mirror, anchors, cellK) {
  if (!pat) return 0;
  const tile = pat.tile;
  const R = parseInt(pat.color.slice(1, 3), 16);
  const G = parseInt(pat.color.slice(3, 5), 16);
  const B = parseInt(pat.color.slice(5, 7), 16);
  const cell = Math.max(1, cellK > 0 ? Math.round(tile.cell * cellK) : tile.cell);
  const tw = tile.w * cell, th = tile.h * cell;
  const frames = Math.max(1, Math.floor(w / frameW));
  /* The garment's centroid in each frame, in that frame's own space.  A frame
     the mask does not reach keeps a zero anchor, which is exactly the old
     frame-phased behaviour and cannot be worse than it. */
  const ax = new Int32Array(frames), ay = new Int32Array(frames);
  for (let f = 0; f < frames; f++) {
    const x0 = f * frameW, x1 = Math.min(w, x0 + frameW);
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < h; y++) {
      for (let x = x0; x < x1; x++) {
        if (!mask[y * w + x]) continue;
        sx += x - x0; sy += y; n++;
      }
    }
    if (!n) continue;
    ax[f] = Math.round(sx / n);
    ay[f] = Math.round(sy / n);
    /* v2.3.3696: a stand-in's strip, or the miner's sheet: the hem and the
       torso's middle, not the centroid the raised sleeves drag about
       (torsoAnchors) */
    const A = anchors && anchors.frames && anchors.frames[f];
    if (A) { ax[f] = Math.round(A.cx); ay[f] = Math.round(A.bot + 1 - anchors.bh / 2); }
  }
  let painted = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const f = Math.min(frames - 1, Math.floor(x / frameW));
      const fx = x - f * frameW;
      /* Mirrored facings are drawn by flipping the sheet, so the anchor has to
         flip with the pixel or the pattern would ride a centroid measured on
         the other side of the figure. */
      const sx = mirror ? (frameW - 1 - fx) : fx;
      const anchorX = mirror ? (frameW - 1 - ax[f]) : ax[f];
      const tx = Math.floor(((((sx - anchorX) % tw) + tw) % tw) / cell);
      const ty = Math.floor(((((y - ay[f]) % th) + th) % th) / cell);
      if (!patternInk(tile, tx, ty)) continue;
      const i = (y * w + x) * 4;
      d[i] = R; d[i + 1] = G; d[i + 2] = B;
      painted++;
    }
  }
  return painted;
}

/* ═══ v2.3.1941: ONE PLACE THAT DRESSES A SHIRT SHEET ═══
 *
 * Colour, pattern and print in a fixed order, because the order is the whole
 * correctness argument and it was previously spread across two files that
 * disagreed.
 *
 *   1. TINT the white-base fabric.
 *   2. PATTERN over the tinted fabric.
 *   3. PRINT over the pattern.
 *
 * ── WHY THE TINT MOVED IN HERE ──
 * The world renderer coloured the shirt with a multiplicative sprite tint
 * applied to the FINISHED texture, so a print baked into that texture got
 * multiplied by the shirt colour too: a drawing on a black shirt came out
 * black.  The login portrait did it the other way round (tint, then stamp) and
 * looked right, so the two disagreed about what a player's own shirt looks
 * like.  Baking the tint here fixes both at once and is what makes patterns
 * possible at all — a pattern IS colour, and a pattern multiplied by the shirt
 * under it is invisible on any dark shirt.
 *
 * The caller must therefore draw the returned texture with NO tint.  It costs
 * nothing in sheets: a player has one shirt colour, so the tint does not
 * multiply the cache, it just joins the key.
 */
export function composeShirt(sheet, frameH, opts) {
  const o = opts || {};
  const W = sheet.naturalWidth || sheet.width;
  const H = sheet.naturalHeight || sheet.height;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, 0, 0);

  /* v2.3.1942: the lit fabric, read BEFORE the tint (see litFabricMask). */
  const base = ctx.getImageData(0, 0, W, H).data;
  const alpha = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) if (base[p * 4 + 3] > 40) alpha[p] = 1;
  const lit = (o.pattern || (o.art && artHasInk(o.art)))
    ? litFabricMask(base, alpha, W * H, SHIRT_LIT_MIN) : alpha;

  if (o.fabric) {
    const out = ctx.getImageData(0, 0, W, H);
    // v2.3.7427: Stray head and boot pixels stretch the design off the
    // shirt. Keep detached sleeves and both halves of a split swing pose.
    const seen = new Uint8Array(W * H);
    const pieces = (start, end) => framePieces(alpha, W, H, start, end, seen, .025);
    dressFabric(out.data, base, W, H, o.frameW || frameH || H, o, pieces, SHIRT_PRINT);
    ctx.putImageData(out, 0, 0);
  } else if (o.tint) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${o.tint[0]},${o.tint[1]},${o.tint[2]})`;
    ctx.fillRect(0, 0, W, H);
    /* multiply paints the transparent surround too; clip back to the fabric */
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(sheet, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  /* v2.3.3146: `o.frameW` for a strip whose frames are not square (the
     stand-ins' shirt strips); omitted, a frame is frameH wide as before */
  /* v2.3.3696: a stand-in's strip (its own `frameW`) anchors its print and
     pattern on the hem and the torso's middle (torsoAnchors); `o.stable:
     false` is the old per-frame placement */
  const anchors = (o.frameW && o.stable !== false && (o.pattern || (o.art && artHasInk(o.art))))
    ? torsoAnchors((p) => alpha[p] === 1, W, H, o.frameW) : null;

  if (o.pattern) {
    const id = ctx.getImageData(0, 0, W, H);
    stampPattern(id.data, W, H, o.frameW || frameH || H, lit, o.pattern, !!o.mirror, anchors);
    ctx.putImageData(id, 0, 0);
  }

  if ((o.art && artHasInk(o.art)) || o.report) {
    /* The print is clipped to the same lit fabric, so it stops at the outline
       and at the seam lines rather than erasing them.
       v2.3.2430: `o.report` takes the same path with no ink, so the designer
       gets the grid it needs to place a FIRST mark -- see stampShirtArt. */
    return stampShirtArt(cv, o.art, frameH, !!o.mirror, _maskCanvas(lit, W, H), o.report, o.frameW, anchors);
  }
  return cv;
}

/** A canvas that is opaque exactly where `mask` is set — a clip source for the
 *  2D compositor, which cannot take a byte array. */
function _maskCanvas(mask, W, H) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const id = ctx.createImageData(W, H);
  for (let p = 0; p < W * H; p++) if (mask[p]) id.data[p * 4 + 3] = 255;
  ctx.putImageData(id, 0, 0);
  return cv;
}
