/* ═══ v2.3.2943: THE GROUND WORKER — the Wheel's ground, laid on the phone ═══
 *
 * Owner, 2026-09-29, after the swatches came out sharp: "I want to continue
 * on."  The next step was walking on them in the game.  With `?trial=wheel`
 * the World View becomes the whole Wheel at full size -- 43,008 game px
 * square -- and its ground is never downloaded as pictures.  This worker
 * builds the plan (the same blueprint and swatch map the World Builder and
 * the Ground Studio build) and lays the swatches on it one piece at a time,
 * as the game asks (src/game/wheelTrial.js), on another core so walking
 * never waits for it.
 *
 * WHERE THE SWATCHES COME FROM, the newest winning:
 *   1. the Ground Studio's own storage on this site (IndexedDB) -- the
 *      pictures the owner made, exactly as the studio keeps them, put on its
 *      palette here the way the studio does (style/process.js, mapPixels).
 *      No upload, no waiting for a build: make a swatch, open the game.
 *   2. the game's copy, /world/ground/ (the studio's "Download all" zip,
 *      unpacked into the repo) -- what every other player will see.
 * A swatch in neither is drawn in its plan colour, chequered, as the studio
 * shows it.  v2.3.2951: the same two places give the BLENDS -- a pair of
 * alike grounds' third picture, laid through the middle of the zone where
 * they mix (ground.js, BLEND PICTURES): the studio's 'prep' key
 * '<pair key>|M', the game's manifest `blends` and <pair key>-M.png.  Each
 * is kept here like a swatch, under its pair's key, version M.
 *
 * MEMORY.  A swatch is 1024 x 1024; unpacked as colours that is 4 MB, so the
 * worker keeps them as one palette index a pixel (1 MB) and only the last
 * DECODED_KEEP.  v2.3.3298: no blueprint or swatch map of the whole Wheel
 * any more (13 MB and 3 MB, and 25 times that five times bigger): the blocks
 * round you (worldblocks.js, ~50 KB each, the 48 nearest kept).  Each piece
 * goes to the game as its colours and is not kept here.
 *
 * MESSAGES (all answered in order, one at a time):
 *   { type: 'init', search }     -> { type: 'ready', ... } (see init below;
 *                                   v2.3.2975: `objects`, where every object stands --
 *                                   core/placing.js -- and `objects.mayor`, Mayor Bro's spot;
 *                                   v2.3.3032: `objects.doors`, each standing building's door;
 *                                   v2.3.2947: `edges`, the grounds with edge pieces;
 *                                   v2.3.2951: `blends`, the pairs with a blend;
 *                                   v2.3.2948: `search`, the page's address query:
 *                                   edge pieces are put away and loaded only when
 *                                   it says `edgepieces` -- ground.js, EDGE_PIECES;
 *                                   v2.3.2955: and blends only when it says
 *                                   `blends` -- ground.js, BLENDS)
 *   { type: 'chunk', id, i, j }  -> { type: 'chunk', id, i, j, w, h, data, ms, under, wf }
 *                                   (v2.3.3190: with `palette` on init, a piece on
 *                                   256 colours or fewer comes as `idx`, one colour
 *                                   number a pixel in rows of `stride` bytes, and
 *                                   `pal`, its colours, 4 bytes each -- no `data`;
 *                                   the game draws it so, rendering/paletteTex.js)
 *                                   (v2.3.2967: `under`, the swatch DRAWN at every
 *                                   UNDER art px of the piece, for the footsteps;
 *                                   v2.3.3019: `wf`, the piece's WATER FIELD -- how
 *                                   far from the shore, which water, which way a
 *                                   river runs -- for the water's motion, or null:
 *                                   ground.js WATER THAT MOVES)
 *   { type: 'where', id, x, y }  -> { type: 'where', id, q, reg, tier, words }
 *                                   (answered at once; v2.3.2966: the region
 *                                   and tier there, and in words for the map)
 *   { type: 'blocks', id, x0, y0, x1, y1 } -> a 'block' for each block under that
 *                                   rectangle (game px), then { type: 'blocks', id, n }
 *                                   (v2.3.3298)
 *   (unasked)                    -> { type: 'block', I, J, x, y, w, h, walk, swim }
 *                                   (v2.3.3298: a block of the Wheel built --
 *                                   for a piece, or for 'where' -- and its walls:
 *                                   one bit a cell of it, row by row, where you
 *                                   cannot walk and where you may swim; `x`, `y`
 *                                   its corner in cells, `w`, `h` its size)
 *   (unasked)                    -> { type: 'rest', unpacked, diet }
 *                                   (v2.3.5005: unpacked pictures no piece used for
 *                                   3 s squeezed, and the counts now: THE GROUND AT REST)
 *   anything that fails          -> { type: 'error', id, message }
 */
import { PLAN as BASE_PLAN, planFor } from '../plan.js';
import { buildBlueprint, planFeatures, latticeKeep } from './layout.js';
import { gridInfo } from './grid.js';
/* v2.3.3298: the Wheel a block at a time (worldblocks.js), and what is baked */
import { wheelBlocks, BLOCK, PIECE_MARGIN, overviewCells, planFingerprint } from './worldblocks.js';
import { decodePlaced } from './placedfile.js';
import { startFetch } from './startFetch.js';   /* v2.3.4370: the start lists, a time limit and a retry */
import { objectCatalog } from '../../objects/catalog.js';   /* v2.3.3315: emptyObjects */
import { PLACED_SETS } from './placed.js';
import { materialMap, composeGround, swatchesUnder, overviewPixels, overviewLands, EDGE_CLEAR, edgePiecesOn, blendsOn, blendPair, blendsUnder, waterRivers, wavesOn, calmWater, WATER_SWATCHES, groundArtProfile, gradeGroundPixels } from './ground.js';
import { PIXEL } from '../../style/bible.js';
import { piecePalette } from './piecePalette.js';   /* v2.3.3190: a piece as colour numbers */
import { mapPixels, nearestIn, ownPalette, coloursOf, secondVersionIndexed } from '../../style/process.js';
import { wheelMap, whereWords } from './wheelmap.js';
import { stepOf, cleanSteps } from './footsteps.js';
import { placeObjects, mayorSpot, doorSpots, objectFootprints, placingOpts } from './placing.js';
import { riseMessage, risePaint } from './rises.js';   /* v2.3.3994: the rises (`?climb=1`) */

const TILE = PIXEL.groundTile;                                    /* 1024 px a swatch */
/* v2.3.2982: the plan this worker lays -- the plan itself, or the big-town
   preview's (`?trial=wheel&bigtown`, plan.js bigTownPlan), chosen on init */
import { marketPlan, dressMarket } from './marketOverlay.js';
import { joinCommonsFences, fitFenceFeet } from './commonsFences.js';
import { encloseTown, fitTownRails } from './townPerimeter.js';
import { porchRows } from './placing.js';
let PLAN = BASE_PLAN;
let worldCutoff = false;
// Only the lower half carries the converted relief. Never request a legacy B.
const FLAME = Object.freeze({
  'ember-1': 'e0095e16618ad1e495a1d4471eb037c764a2db50cdd81e7ed3ffebd80443210e',
  'ember-2': 'fb1ab85ab67da895e49c5caec01e0212f331112ff3b99609fda5ba00706b099a',
  'ember-3': '47b5a500bc8f52a68bc7ee1556e80cfbbdf0437179e6d9101544f20aa1c24518',
  'ember-4': 'f7f5d9ab54a8f9a9bc6093e6aef9e9bb570fe5c67adcbd7fedf2b4ac85552914',
});
let liveArt = false;  /* v2.3.7064: the live painted market, not the Ground Studio */
const K = Math.round(PLAN.worldPxPerArtPx / PIXEL.gamePxPerArtPx); /* 3 ground px a plan art px: 2 a game px */
const WPA = PLAN.worldPxPerArtPx;                                 /* 1.5 game px a plan art px */
const CHUNK = 128;          /* plan art px a piece: 192 game px, 384 ground px */
const APRON = 3;            /* art px laid past each edge, so smooth scaling reads the true neighbour at a join.
                               v2.3.3019: 3, was 1 -- the water's swell (rendering/wheelWater.js) draws
                               each water px from up to 4 game px away, and at a piece's edge that is
                               the apron: with 1 (1.5 game px) it would read past the picture's edge.
                               6% more ground laid and kept a piece. */
const UNDER = 2;            /* v2.3.2967: art px (3 game px) a byte of a piece's `under` -- 4 KB a piece */
let DECODED_KEEP = 16;      /* swatch pictures kept unpacked, 1 MB each (v2.3.2947: edge pieces too; v2.3.2951: and blends -- the town's busiest piece needs about 13).
                               v2.3.3717: `let`, as `?groundlean` sets it (LEAN below) */
const GAME_BASE = '/world/ground/';
const PLACED_BASE = '/world/';            /* v2.3.3298: tools/world/bake-wheel-world.mjs (v2.3.3315: + each set's dir) */
const OBJECTS_BASE = '/world/objects/';   /* v2.3.2975: the Object Studio's "Download for the game", repacked */
const STUDIO_DB = 'brotown-ground-studio';

let W = null;               /* once ready: v2.3.3298: `blocks`, the Wheel a block at a time (worldblocks.js:
                               each block's swatch map, region and tier, built as the pieces round you
                               are asked for), `F` the plan's features, `mm` the swatch catalog
                               (ids, water...), the map (v2.3.2966) and the pieces' options */
let swatches = Object.create(null);   /* id -> { from: 'studio'|'game', vers: { A?, B?, E? }, pal, mapped }; v2.3.2951: a pair's key -> { ..., vers: { M } } */
let stepChoices = Object.create(null); /* v2.3.2968: id -> the footstep sound the owner chose (the studio's, else the game copy's) */
const decoded = new Map();            /* 'id|ver' -> tile ({w, h, idx, pal} or {w, h, data}) */
const failed = new Set();             /* 'id|ver' that could not be unpacked: drawn in plan colour */

/* ═══ v2.3.2959: DOWNLOADS THAT CANNOT STOP THE GROUND ═══
   The owner, 2026-10-01, walking the Wheel on a phone with their own 96
   tiles in the game: "the ground wasn't loading fast enough to keep up with
   me walking across it to the next area sometimes".  Their readout: 177 ms
   a piece on average, the worst 6.5 s, pop-ins 52 and then 118 -- and then
   no ground at all, 3 pieces waiting and one swatch "unreadable".  A picture
   was fetched only when a piece first needed it, one at a time, with no time
   limit, and the pieces are laid one after another: one download that hung
   on a slow connection stopped every piece behind it for good, and one that
   failed was never tried again.  Now:
   - DOWNLOADS run apart from the laying, DL_PARALLEL at a time, each given
     a time limit (v2.3.4400: DL_STALL_MS without a byte, no longer 15 s in
     all: A SLOW LINE, below); one that fails or runs out of time is tried
     again after a wait that grows from DL_RETRY_MS to DL_RETRY_MAX_MS;
   - a piece waits for its pictures at most PIECE_WAIT_MS -- counted from
     when a piece FIRST waited for that download, so one stuck download holds
     up one piece, not each piece after it in turn; a picture that has not
     come is laid in the plan's colour and the piece goes back marked
     `partial`, with the pictures it went without (`lacking`);
   - those pictures are tried again until they come, piece or no piece, and
     when one does the worker says so ('got'): the game lays again, without
     waiting, just the pieces that went without it (wheelGround.js) -- never
     on a timer, so a picture that never comes costs nothing but its tries;
   - every piece asked for starts the downloads for the swatches PREFETCH
     pieces round it, so a walk finds them already here -- in all but one of
     the DL_PARALLEL lines, the last kept for a piece being laid now;
   - the game's pictures are asked for at ?v=<their manifest's date>, which
     public/_headers lets the phone keep: a second visit reads them from the
     phone, with no trip to the server at all. */
/* ═══ v2.3.4400: A SLOW LINE, AND A VISITOR WHO HAS NEVER BEEN ═══
   The owner, at the expo of 2026-11-05, where the judges played on computers
   while live-streaming: "patches of texture like a checker pattern showed all
   round the outer ring of the view, away from my character", and of the same
   day "on a computer the map loads in pieces (many squares not drawn); phones
   are fine".  Not the computer's size or its graphics chip: a computer that
   had never opened the game, on the venue's one line.  A returning phone
   reads every ground picture from its own cache (the ?v= address above); a
   first visit downloads each one, 0.35 MB on average, the moment a piece
   first needs it.  Reproduced on the test box with its page server made slow
   for /world/ground/ (BT_QA_SLOW, mp-desksmooth): at 150 KB a second all 70
   pieces of the arrival were laid short and the screen lifted on a chequered
   town, whole 12 s later; at 60 KB a second 85 s later, 14 downloads cut off
   and started again from nothing on the way.  Four causes, each fixed here:
   - THE CHEQUER was the Ground Studio's mark for a swatch NOT MADE YET
     (ground.js composeGround), drawn for a picture merely not HERE yet.  A
     picture that is made and has not come is now laid in its plan colour,
     plain (`late`, below): the land's shapes are right and only its texture
     is still to come.  A swatch nobody has made keeps the chequer.
   - A DOWNLOAD WAS GIVEN 15 s FROM START TO LAST BYTE, four at a time: on a
     thin line none could finish, and each was cut and begun again from its
     first byte.  It is now cut only when NO BYTE has come for DL_STALL_MS
     (or DL_MAX_MS in all): a slow download that is still arriving is kept.
   - THE PICTURES ROUND YOU WERE ASKED FOR TWO PIECES OUT (PREFETCH: 384 game
     px past the piece being laid, 2.5 s of walking).  While nothing is asked
     of the worker it now also asks, quietly, for every picture within
     FAR_REACH of where you stand (farPrefetch): about 16 s of walking, 8 on
     the board.  Quiet downloads never start beside one a piece is waiting
     for, DL_QUIET at a time, so the line is the waiting piece's.
   - THE WAY IN waited PIECE_WAIT_MS for each new picture in turn, piece after
     piece -- the loading screen lifted on short pieces, or (the gate's own
     15 s over) on none.  The gate's pieces now share ONE wait (THE WAY IN
     WAITS, below); past it they are laid with what has come.
   Nothing is kept that was not: the pictures fetched ahead are held as the
   others are (FILES_KEEP) and otherwise by the browser's own cache.

   ═══ THE WAY IN WAITS FOR ITS PICTURES WHILE THEY ARE STILL COMING ═══
   The owner, 2026-11-09, asked whether the loading screen should wait longer
   on a slow first visit so the town arrives drawn, at the price of a longer
   loading screen: "Go recommended".  (PRELOADING IS LAW: the loading screen
   is where a wait belongs.)  The gate's pieces first shared 7 s, and on a
   150 KB a second line the first screen's 2.4 MB takes 16: the screen lifted
   on a town in plain colours.  Now a gate piece waits for its pictures for
   as long as bytes of ANY ground picture are still arriving -- until
   GATE_WAIT_MS in all, from the first of the fill's pieces that waited --
   and stops as soon as the line has gone GATE_STALL_MS without a byte: a
   dead line lays the town plain in 3 s (it was 7), a slow one waits and
   lays it drawn.  The game is told the downloads are alive every DL_SAY_MS
   ('dl', the bytes so far), which is what lets the zone gate tell this wait
   from a hung load (src/game/zoneGate.js gateCap, worldTrial.js
   wheelEntryProgress): GATE_STALL_MS is well under its quiet. */
const DL_PARALLEL = 4;
const DL_QUIET = 2;         /* v2.3.4400: quiet downloads (fetched ahead) at a time, and none beside a waiting piece's */
const DL_STALL_MS = 15000;  /* v2.3.4400: this long with no byte and a download is cut (it was 15 s in all, however fast the bytes came) */
const DL_MAX_MS = 180000;   /* v2.3.4400: ...and this long in all, whatever is still trickling in */
const DL_RETRY_MS = 3000;
const DL_RETRY_MAX_MS = 30000;
const PIECE_WAIT_MS = 4000;
const GATE_WAIT_MS = 30000; /* v2.3.4400: the way in's pieces wait at most this long, between them, for their pictures (THE WAY IN WAITS, below) */
const GATE_STALL_MS = 3000; /* v2.3.4400: ...and stop waiting once no byte of any picture has come for this long */
const GATE_GRACE_MS = 500;  /* v2.3.4400: ...and past either, this long for a picture only now wanted (tileOf) */
const DL_SAY_MS = 400;      /* v2.3.4400: how often the game is told the downloads are still arriving ('dl') */
const PREFETCH = 2;
const FAR_REACH = 1536;     /* v2.3.4400: game px round you whose pictures are asked for while the worker is idle (8 pieces) */
const FAR_STEP = 384;       /* ...again once you have moved this far (2 pieces) */
/* downloaded pictures kept as their files (about 0.25 MB each) -- the phone's
   own cache holds the rest, and this many cover a walk's next few screens */
let FILES_KEEP = 32;        /* v2.3.3717: `let`, as `?groundlean` sets it (LEAN below) */
const files = new Map();              /* 'id|ver' -> Blob, the picture as downloaded */
const dlJobs = new Map();             /* 'id|ver' -> { k, p, resolve, urgentAt } waiting or downloading */
const dlLine = [];                    /* the waiting ones, most wanted first */
const dlRetry = new Map();            /* 'id|ver' -> { at, wait } after a failed try */
let dlActive = 0, dlFails = 0;
const dlNow = new Set();              /* v2.3.4400: the jobs downloading now (pump: is one of them a waiting piece's?) */
const lacking = new Set();            /* pictures the piece being laid went without */
const owed = new Set();               /* every picture some piece went without: tried until it comes, then 'got' */
const chasing = new Set();            /* owed pictures with a try already set for when their wait is over */

/* The picture's file: at once if it is here; else a promise of it -- or of
   null, when it cannot be had (yet).  `urgent`: a piece is waiting for it. */
function want(k, urgent) {
  const f = files.get(k);
  if (f) { files.delete(k); files.set(k, f); return Promise.resolve(f); }
  const job = dlJobs.get(k);
  if (job) {
    if (urgent) {
      if (job.urgentAt == null) job.urgentAt = performance.now();
      const n = dlLine.indexOf(job);
      if (n > 0) { dlLine.splice(n, 1); dlLine.unshift(job); }
      /* v2.3.4370: and started now if a line is free -- moved to the front
         and not pumped, it waited for a prefetch to finish (sweep V11 T1-9:
         asked at 0 ms, started at 1502 ms with a line free).  v2.3.4400
         found the same from the expo's slow line: a quiet one a piece now
         waits for may start at once (pump holds back only quiet ones) */
      pump();
    }
    return job.p;
  }
  const r = dlRetry.get(k);
  if (r && performance.now() < r.at) return Promise.resolve(null);
  let resolve;
  const p = new Promise((res) => { resolve = res; });
  const fresh = { k, p, resolve, urgentAt: urgent ? performance.now() : null };
  dlJobs.set(k, fresh);
  if (urgent) dlLine.unshift(fresh); else dlLine.push(fresh);
  pump();
  return p;
}
function pump() {
  while (dlActive < DL_PARALLEL && dlLine.length) {
    /* the wanted-now ones are at the front.  v2.3.4400: a quiet one (fetched
       ahead) starts only DL_QUIET at a time and never beside one a piece is
       waiting for -- on a thin line three quiet downloads took three quarters
       of it from the picture the screen was short of */
    if (dlLine[0].urgentAt == null) {
      if (dlActive >= DL_QUIET) break;
      let waited = false;
      for (const j of dlNow) if (j.urgentAt != null) { waited = true; break; }
      if (waited) break;
    }
    const job = dlLine.shift();
    dlActive++;
    dlNow.add(job);
    fetchFile(job.k).then((blob) => {
      dlActive--;
      dlNow.delete(job);
      dlJobs.delete(job.k);
      if (blob) {
        dlRetry.delete(job.k);
        if (everFetched.has(job.k)) diet.refetches++; else everFetched.add(job.k);
        files.set(job.k, blob);
        while (files.size > FILES_KEEP) files.delete(files.keys().next().value);
        if (owed.delete(job.k)) post({ type: 'got', k: job.k });
      } else {
        dlFails++;
        const prev = dlRetry.get(job.k), wait = prev ? Math.min(DL_RETRY_MAX_MS, prev.wait * 2) : DL_RETRY_MS;
        dlRetry.set(job.k, { at: performance.now() + wait, wait });
        chase(job.k);
      }
      job.resolve(blob);
      pump();
    });
  }
}
/* A picture some piece went without: on its way, or tried again when its
   wait is over -- asked for or not -- until it comes and 'got' is said. */
function chase(k) {
  if (!owed.has(k) || dlJobs.has(k) || chasing.has(k)) return;
  if (files.has(k)) { owed.delete(k); post({ type: 'got', k }); return; }
  const r = dlRetry.get(k), left = r ? r.at - performance.now() : 0;
  if (left > 0) { chasing.add(k); setTimeout(() => { chasing.delete(k); chase(k); }, left + 20); return; }
  /* v2.3.4400: as a waiting piece's (it was `false`, a quiet one): a piece on
     screen is short of this picture, and since quiet downloads stand aside
     for waited ones (pump) its next try would have queued behind every
     picture fetched ahead, and behind any slow download still arriving */
  want(k, true);
}
/* one download; null on any failure (a phone's connection drops, a server's
   error, a hang).  v2.3.4400: cut when no byte has come for DL_STALL_MS (and
   at DL_MAX_MS in all), never for being slow: it was given 15 s from start
   to last byte, and on a thin line every picture was cut near its end and
   begun again from its first byte (A SLOW LINE, above).  Read a part at a
   time so each part that comes pushes the cut back; a browser whose answer
   has no stream to read is given the old whole-file read, DL_MAX_MS for it. */
async function fetchFile(k) {
  const cut = k.lastIndexOf('|'), s = swatches[k.slice(0, cut)], src = s && s.vers[k.slice(cut + 1)];
  if (!src) return null;
  if (src.blob) return src.blob;      /* the Ground Studio's: already on the phone */
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  let stall = null, giveUp = null;
  const late = new Promise((res) => { giveUp = () => { if (ac) { try { ac.abort(); } catch (e) { /* gone */ } } dlStats.cuts++; res(null); }; });
  const alive = () => { clearTimeout(stall); stall = setTimeout(giveUp, DL_STALL_MS); };
  const hard = setTimeout(giveUp, DL_MAX_MS);
  alive();
  const get = (async () => {
    const r = await fetch(src.url, ac ? { signal: ac.signal } : undefined);
    if (!r.ok) return null;
    const rd = r.body && typeof r.body.getReader === 'function' ? r.body.getReader() : null;
    if (!rd) { clearTimeout(stall); const whole = await r.blob(); sayArriving(whole ? whole.size : 0); return whole; }
    const parts = [];
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      parts.push(value);
      alive();
      sayArriving(value ? value.length : 0);
    }
    return new Blob(parts, { type: r.headers.get('content-type') || 'image/png' });
  })().catch(() => null);
  try { return await Promise.race([get, late]); } finally { clearTimeout(stall); clearTimeout(hard); }
}
/* v2.3.4400: the downloads' own numbers, sent with every piece (`dl`,
   wheelStats.dl: mp-desksmooth reads them) -- downloads cut for stalling,
   pictures asked for ahead of any piece (farPrefetch), and how long the way
   in's pieces waited for theirs */
const dlStats = { cuts: 0, far: 0, farRuns: 0, gateWaitMs: 0, bytes: 0 };
let gateFill = 0, gateUntil = 0;      /* v2.3.4400: the way in's fill being laid, and until when its pieces wait for pictures (tileOf) */
let gateSince = 0;                    /* ...when the first of them began to wait */
let dlByteAt = 0, dlSaidAt = 0;       /* when the last byte of any picture came, and when the game was last told */
/* a part of a download has come: the line is alive (tileOf's gate wait reads
   dlByteAt), and the game is told so, DL_SAY_MS apart at most */
function sayArriving(n) {
  const now = performance.now();
  dlStats.bytes += n;
  dlByteAt = now;
  if (now - dlSaidAt < DL_SAY_MS) return;
  dlSaidAt = now;
  post({ type: 'dl', bytes: dlStats.bytes });
}
/* A gate piece's wait for one picture (THE WAY IN WAITS, above): the file, or
   null when the fill's wait is over (GATE_WAIT_MS in all), the line has gone
   quiet (GATE_STALL_MS without a byte), and this picture has had its
   GATE_GRACE_MS.  Once it is over it is over for the fill's later pieces. */
async function gateWait(p, job) {
  let done = false, got = null;
  p.then((b) => { done = true; got = b; });
  for (;;) {
    if (done) return got;
    const now = performance.now();
    if (!gateSince) { gateSince = now; gateUntil = now + GATE_WAIT_MS; }
    const quiet = now - Math.max(dlByteAt, gateSince) >= GATE_STALL_MS;
    if (quiet && gateUntil > now) gateUntil = now;          /* the line stopped: no later piece waits on it either */
    const until = Math.max(gateUntil, job.urgentAt + GATE_GRACE_MS);
    if (now >= until) return done ? got : null;
    await Promise.race([p, new Promise((res) => setTimeout(res, Math.min(150, until - now)))]);
  }
}
/* the pictures under the pieces round (i, j), downloading quietly */
function prefetchRound(i, j) {
  const rect = { x: W.F.x0 + (i - PREFETCH) * CHUNK, y: W.F.y0 + (j - PREFETCH) * CHUNK, w: (2 * PREFETCH + 1) * CHUNK, h: (2 * PREFETCH + 1) * CHUNK };
  const { bp, mm } = windowFor(rect, 6);
  for (const id of swatchesUnder(bp, mm, rect)) {
    const s = swatches[id];
    if (!s) continue;
    /* v2.3.4370: not one this browser could not unpack (`failed`), as the
       pieces' own asks skip -- each copy pushed a useful file out (V11 T1-9) */
    for (const v of s.vers.B?.fromA ? ['A', 'E'] : ['A', 'B', 'E']) if (s.vers[v] && !decoded.has(`${id}|${v}`) && !failed.has(`${id}|${v}`) && !isCold(`${id}|${v}`)) want(`${id}|${v}`, false);
  }
}

/* ═══ v2.3.4400: THE PICTURES FURTHER OUT, WHILE NOTHING IS ASKED ═══
   Every picture of the ground within FAR_REACH game px of where you stand
   (the last 'where'), asked for quietly -- from idleBlock, once the blocks
   round you are built, so it is never in a piece's way and builds no block
   of its own (FAR_REACH is half a block: all of it lies in the 3 x 3 the
   idle builder has just built) -- and again when you have moved FAR_STEP.
   At the town square that is 10 pictures against the first screen's 8; on
   the road out of town the commons' and the first land's are on their way
   about 2,400 game px before their ground is laid (A SLOW LINE, above).
   false when there was nothing to do. */
let hereAt = null;                    /* where you stand, game px (whereIs) */
let farAt = null;                     /* where the last far prefetch was made */
function farPrefetch() {
  if (!hereAt || (farAt && Math.abs(hereAt.x - farAt.x) < FAR_STEP && Math.abs(hereAt.y - farAt.y) < FAR_STEP)) return false;
  farAt = { x: hereAt.x, y: hereAt.y };
  const R = FAR_REACH / WPA;          /* art px */
  const rect = { x: W.F.x0 + hereAt.x / WPA - R, y: W.F.y0 + hereAt.y / WPA - R, w: 2 * R, h: 2 * R };
  const { bp, mm } = windowFor(rect, 6);
  dlStats.farRuns++;
  for (const id of swatchesUnder(bp, mm, rect)) {
    const s = swatches[id];
    if (!s) continue;
    for (const v of s.vers.B?.fromA ? ['A', 'E'] : ['A', 'B', 'E']) {
      const k = `${id}|${v}`;
      if (!s.vers[v] || decoded.has(k) || isCold(k) || failed.has(k) || files.has(k) || dlJobs.has(k) || everFetched.has(k)) continue;
      dlStats.far++;
      want(k, false);
    }
  }
  return true;
}

const post = (msg, transfer) => self.postMessage(msg, transfer || []);

/* ═══ v2.3.3717: THE LEAN GROUND (`?groundlean`) ═══
   The owner, 2026-10-28: "The game needs to be extremely memory efficient."
   This worker held ~29 MB at the memory check's fight (its `workers` line):
   DECODED_KEEP's 16 swatch pictures unpacked at 1 MB each, the calmed water
   pictures, the blocks and the plan.  DIET counts what a walk really asks of
   it -- every piece's pictures (`keepMax`, the most one piece needed), each
   picture unpacked (`decodes`), unpacked AGAIN after it was let go
   (`redecodes`), what unpacking cost (`decodeMs`), and each file fetched
   again after FILES_KEEP let it go (`refetches`) -- sent with every piece
   (`diet`, wheelStats.diet: tools/qa/mp's wheelmem and membudget read it).
   Measured on the memory check's trip (three times BroTown -> the Flame
   Fields' fight -> home): only 12 pictures are ever unpacked, none twice,
   at most 10 for one piece (in town) and 2 at the fight -- so the cap of 16
   never bites, and the worker holds every picture the trip has seen, 12 MB.
   And unpacking is SLOW: ~800 ms a picture on the test box (the picture
   read back and put on its colours), so a smaller cap alone would unpack
   them again on every trip, and the ground would come late.
   So with `?groundlean` in the page's address:
     - only LEAN.decodedKeep pictures stay unpacked (and always every one the
       piece being laid needs);
     - one let go is SQUEEZED -- its colour numbers deflated by the browser's
       own CompressionStream, ~1 MB to a few hundred KB -- and kept COLD
       (LEAN.coldKeep at most); asked for again it THAWS in a few ms, never
       unpacked again from its file (`thaws`, `thawMs`, `coldMB`);
     - the downloaded files kept, LEAN.filesKeep (the phone's own cache has
       them at their keepable ?v= address), and the blocks, LEAN.blocksKeep
       (the 3 x 3 round you that are built while the worker is idle, and
       room);
     - the plan's lattice values remembered, LEAN.latticeKeep a field
       (layout.js latticeKeep: they had no cap, ~3.3 MB in BroTown);
     - the calmed water pictures are not kept apart (`calmed`): a calm one
       let go is squeezed as it is, calm.
   Measured with mp-groundlean (the trip out and back twice, `?groundsum`):
   every piece the same byte for byte; with 6 kept unpacked town's pieces
   (up to 10 pictures each) thawed 58 times and came 5 ms slower each, with
   8 they thawed 16 times (5 ms each) and came as fast as today -- 58.4 ms a
   piece against 58.6, the worker 21.4 MB against 26.5.
   A browser without CompressionStream lets a picture go as before.
   v2.3.3736: ON for everyone -- the owner, 2026-10-28: "I think including
   the new memory change work by default would be better. I can always
   revert the change if I don't like it or it doesn't work well."
   `?groundlean=0` turns it off for one phone, as before.
   docs/specs/worker-code-diet.md. */
const LEAN = { decodedKeep: 8, coldKeep: 24, filesKeep: 8, blocksKeep: 16, latticeKeep: 8192 };
let lean = false;
/* `?groundsum` (QA): every piece sent with a checksum of what it shows -- its
   colour numbers and colours, or its colours -- so a test can prove the lean
   ground lays every piece exactly as the standard one (mp-groundlean) */
let sums = false;
function sumOf(...arrs) {
  let h = 0x811c9dc5;
  for (const a of arrs) {
    if (!a) continue;
    const b = a instanceof Uint8Array || a instanceof Uint8ClampedArray ? a : new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619);
  }
  return h >>> 0;
}
/* v2.3.5005: + `rests`, the times every unpacked picture was squeezed at rest,
   and `restSqueezed`, how many pictures that was in all (THE GROUND AT REST) */
const diet = { decodes: 0, redecodes: 0, decodeMs: 0, keepMax: 0, keepLast: 0, refetches: 0, thaws: 0, thawMs: 0, squeezed: 0, rests: 0, restSqueezed: 0 };
const SQUEEZE = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
/* Each piece reads A before B, so a mirrored B can be rebuilt from A on
   return. Mark only tiles actually made that way. A fallback B loaded from
   its own file and water processed before calming still need their copies. */
const derivedB = new WeakSet();
const cold = new Map();               /* 'id|ver' -> { w, h, pal, z } a picture let go, its numbers deflated (lean only) */
const squeezing = new Map();          /* 'id|ver' -> the tile, let go and waiting to be squeezed, or being squeezed */
const squeezingNow = new Set();       /* ...the one being squeezed now */
let coldBytes = 0;
/* bytes through the browser's own deflate (CompressionStream) or inflate */
async function flate(bytes, Stream) {
  const cs = new Stream('deflate'), w = cs.writable.getWriter();
  w.write(bytes).catch(() => {});
  w.close().catch(() => {});
  const r = cs.readable.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { value, done } = await r.read();
    if (done) break;
    parts.push(value);
    n += value.length;
  }
  const out = new Uint8Array(n);
  for (let i = 0, o = 0; i < parts.length; o += parts[i].length, i++) out.set(parts[i], o);
  return out;
}
/* a picture let go (lean): squeezed and kept cold, the oldest cold ones let
   go.  Squeezing a picture is ~20-50 ms of the worker's own time, so it waits
   until nothing is asked of the worker (idleBlock), never in a piece's way:
   squeezed in a piece's time, the pieces came ~7 ms slower each. */
function toCold(k, tile) {
  if (!SQUEEZE || !tile || !tile.idx || squeezing.has(k)) return;
  squeezing.set(k, tile);
  idleSoon();
}
/* one picture squeezed, when the worker is idle (idleBlock); false when none waits */
function squeezeNext() {
  let k = null;
  for (const k2 of squeezing.keys()) if (!squeezingNow.has(k2)) { k = k2; break; }
  if (k == null) return false;
  const tile = squeezing.get(k);
  squeezingNow.add(k);
  flate(tile.idx, CompressionStream).then((z) => {
    squeezingNow.delete(k);
    if (squeezing.get(k) !== tile) return;      /* thawed back by tileOf meanwhile */
    squeezing.delete(k);
    if (decoded.has(k)) return;
    const was = cold.get(k);
    if (was) coldBytes -= was.z.length;
    cold.set(k, { w: tile.w, h: tile.h, pal: tile.pal, z });
    coldBytes += z.length;
    diet.squeezed++;
    coldTrim();
  }, () => { squeezingNow.delete(k); squeezing.delete(k); }).then(idleSoon);
  return true;
}
/* the oldest cold pictures let go past the cold store's cap.  v2.3.5005: with
   the ground at rest (below) the cap is LEAN.coldKeep AND the room the
   unpacked ones leave (LEAN.decodedKeep less those unpacked now), so the
   pictures the worker holds, unpacked or squeezed, are the very ones it held
   before: the eight squeezed at rest push no cold one out, and none is ever
   unpacked again from its file for it (`redecodes`, mp-groundlean).  Run as
   each picture is squeezed and after every piece (trim), so the store shrinks
   back as a walk unpacks pictures again.  Without it, LEAN.coldKeep alone. */
function coldTrim() {
  const cap = LEAN.coldKeep + (groundIdle ? Math.max(0, DECODED_KEEP - decoded.size) : 0);
  while (cold.size > cap) {
    const k0 = cold.keys().next().value;
    coldBytes -= cold.get(k0).z.length;
    cold.delete(k0);
  }
}
/* kept cold (lean): no download wanted for it */
const isCold = (k) => cold.has(k) || squeezing.has(k);
/* the picture back from cold (lean), or null */
async function thaw(k) {
  const sq = squeezing.get(k);
  if (sq) { squeezing.delete(k); return sq; }
  const c = cold.get(k);
  if (!c) return null;
  cold.delete(k);
  coldBytes -= c.z.length;
  const t0 = performance.now();
  try {
    const idx = await flate(c.z, DecompressionStream);
    if (idx.length !== c.w * c.h) return null;
    diet.thaws++;
    diet.thawMs += performance.now() - t0;
    return { w: c.w, h: c.h, idx, pal: c.pal };
  } catch (e) { return null; }
}

/* ═══ v2.3.5005: THE GROUND AT REST (`?groundidle=0` turns it off) ═══
   The owner said yes to the memory list of 2026-11-12, whose first worker item
   this is.  The memory check (mp-membudget, its `workers` line) reads this
   worker after a player has stood still for 8 to 14 s, and found 8.0 MB of its
   14.6 MB of buffers were the LEAN.decodedKeep pictures kept UNPACKED, 1 MB
   each, for pieces nobody was asking for: the cold ones beside them are
   ~0.31 MB each.  So a picture no piece has used for REST_MS is squeezed as
   one let go is (toCold, idleBlock, a picture at a time), and a standing
   player holds ~2.5 MB where it held 8.
   A SWATCH AT A TIME, not the worker at rest.  The first cut waited for
   REST_MS with nothing asked of the worker at all, and on the memory check's
   two highest stops (trip 2 home, trip 3's fight) that never came: the pieces
   kept trickling in -- a fight steps the camera to and fro, and each step
   past a piece's edge asks for one, which needs only that land's two
   pictures -- so the town's six others stayed unpacked beside them.  Now each
   picture has its own clock (`usedAt`: when a piece last used it), looked at
   right after every job (restSoon) and on a timer set for the next one due
   (restNow): a trickle keeps only the pictures it uses.
   The next piece thaws what it needs, as a cold picture already thaws today:
   ~4.8 ms each on the test box (143 ms for 30 thaws), at most ~10 for a town
   piece, all of it the worker's time -- nothing on the page's thread.  The
   thawed numbers are the squeezed ones to the byte, so every piece is laid
   the same (`?groundsum`, mp-groundlean).  The cold store's cap makes room for
   them (coldTrim), so nothing is unpacked again from its file for it.
   A picture with no colour numbers (a studio picture past 255 colours, kept
   as colours) stays unpacked: squeezing is for numbers.  Only with the lean
   ground (`?groundlean=0` turns both off) and a browser that can squeeze.
   `rests` (looks that squeezed any) and `restSqueezed` (pictures) count it
   (DIET), and when the squeezing is done the worker says so ('rest': the
   pictures unpacked and squeezed now), so the readout (wheelStats.unpacked,
   .cold) is true while you stand, not only as of the last piece.
   docs/specs/worker-code-diet.md §1b. */
const REST_MS = 3000;
let groundIdle = false;               /* on: init (lean, CompressionStream, not `groundidle=0`) */
let restTimer = 0;                    /* the look at the next picture due (restNow) */
let restSay = false;                  /* squeezed at rest: say so once the squeezing is done (idleBlock) */
const usedAt = new Map();             /* 'id|ver' -> when a piece last used its unpacked picture (tileOf, chunk) */
/* the switch, from the page's address (house style: climbOn, `groundlean`) */
function idleOn(search) {
  return !/(^|[?&])groundidle=(0|off|false)(&|$)/.test(search || '');
}
/* a job has just ended: look now (restNow sets the timer for the next due) */
function restSoon() {
  if (!groundIdle) return;
  if (restTimer) { clearTimeout(restTimer); restTimer = 0; }
  restNow();
}
/* every unpacked picture no piece has used for REST_MS squeezed; the timer set
   for the next to come due.  Never while a job runs: it may be using one, and
   squeezing waits for the worker to be idle anyway (idleBlock) -- the job's
   end looks again (restSoon) */
function restNow() {
  restTimer = 0;
  if (!groundIdle || !W || busy) return;
  const now = performance.now();
  let n = 0, next = Infinity;
  for (const [k, t] of [...decoded]) {
    if (!t || !t.idx) continue;
    const idle = now - (usedAt.get(k) || 0);
    if (idle < REST_MS) { next = Math.min(next, REST_MS - idle); continue; }
    if (derivedB.has(t)) {
      restSay = true;
      idleSoon();   /* report the drop even when no compression job follows */
    } else {
      toCold(k, t);
      if (squeezing.get(k) !== t) continue;
      n++;
    }
    decoded.delete(k);
    usedAt.delete(k);
  }
  if (next < Infinity) restTimer = setTimeout(restNow, Math.max(50, next + 5));
  if (!n) return;
  diet.rests++;
  diet.restSqueezed += n;
  restSay = true;
}
/* what the walk has asked of the worker (DIET), as sent with every piece --
   and v2.3.5005 with 'rest' */
function dietNow() {
  return { ...diet, decodeMs: Math.round(diet.decodeMs), thawMs: Math.round(diet.thawMs), lean, idle: groundIdle, files: files.size, calmed: calmed.size,
    blocks: W ? W.blocks.size() : 0, cold: cold.size, coldMB: +(coldBytes / 1048576).toFixed(2) };
}
const everDecoded = new Set();        /* 'id|ver' unpacked at least once (a short key a picture: a few hundred bytes) */
const everFetched = new Set();        /* 'id|ver' downloaded at least once */
/* v2.3.3021: the water pictures calmed so far, and the time it took; and
   the calm pictures themselves, kept apart from `decoded` (which lets
   pictures go as you walk), so none is worked out twice: four at most, the
   water's A and B versions, 1 MB each */
const calmStats = { n: 0, ms: 0 };
const calmed = new Map();
let queue = Promise.resolve();
/* v2.3.3298: messages asked for and not yet answered; when none is, the
   blocks round you not built yet are built, one at a time (idleBlock) */
let busy = 0, idleTimer = 0;
self.onmessage = (ev) => {
  const m = ev.data || {};
  /* where you stand is answered at once, not behind the pieces being laid */
  if (m.type === 'where') { post({ type: 'where', id: m.id, ...whereIs(m.x, m.y) }); idleSoon(); return; }
  busy++;
  queue = queue.then(() => handle(m)).catch((e) => post({ type: 'error', id: m.id, message: String((e && e.message) || e) }))
    .then(() => { busy--; if (!busy) { idleSoon(); restSoon(); } });   /* v2.3.5005: + THE GROUND AT REST */
};
/* v2.3.3298: the blocks next to yours built while nothing is asked of the
   worker, nearest first, so the ground beyond the next edge is laid from
   blocks already there -- a block is ~30-60 ms on a phone, which a piece
   asked for at a block's edge would otherwise wait for */
const IDLE_MS = 40;
function idleSoon() {
  if (idleTimer || !W) return;
  idleTimer = setTimeout(idleBlock, IDLE_MS);
}
function idleBlock() {
  idleTimer = 0;
  if (busy || !W) return;
  /* v2.3.3717: a picture let go squeezed first (lean: toCold) -- it calls
     idleSoon again when it is done */
  if (squeezingNow.size) return;
  if (lean && squeezeNext()) return;
  /* v2.3.5005: the pictures squeezed at rest: the readout told (THE GROUND AT REST) */
  if (restSay) { restSay = false; post({ type: 'rest', unpacked: decoded.size, diet: dietNow() }); }
  const next = W.blocks.missingNear(1);
  /* v2.3.4400: the blocks round you all built: the pictures further out */
  if (!next) { farPrefetch(); return; }
  W.blocks.ground(next[0], next[1]);
  idleSoon();
}

async function handle(m) {
  if (m.type === 'worldCutoff' && !W) { worldCutoff = true; return null; }
  if (m.type === 'objects') { objectsAt = keptManifest(m.manifest); return null; }   /* v2.3.6744: before init */
  if (m.type === 'init') return init(m);
  if (m.type === 'chunk') return chunk(m);
  if (m.type === 'blocks') return blocksIn(m);
  return null;
}

/* v2.3.3298: the blocks under a rectangle of game px built, and each one's
   walls sent ('block') -- again for one built before, which the game may
   have let go -- for whoever needs the walls far from any piece laid (a
   test's search, an arrival far from where you were) */
function blocksIn(m) {
  if (!W) throw new Error('not ready');
  const cell = W.F.S * WPA, B = BLOCK;
  const I0 = Math.max(0, Math.floor(m.x0 / cell / B)), I1 = Math.min(W.blocks.cols - 1, Math.floor(m.x1 / cell / B));
  const J0 = Math.max(0, Math.floor(m.y0 / cell / B)), J1 = Math.min(W.blocks.rows - 1, Math.floor(m.y1 / cell / B));
  let n = 0;
  for (let J = J0; J <= J1; J++) for (let I = I0; I <= I1; I++) {
    const had = W.blocks.has(I, J);
    const b = W.blocks.ground(I, J);
    if (had) postBlock(b);
    n++;
  }
  post({ type: 'blocks', id: m.id, n });
}

/* ── init: the plan, the objects, the overview, the swatches ──
   v2.3.3298: no longer the whole Wheel.  The owner chose to make the map 5x
   bigger ("Rebuild for 5x"), and this built the blueprint, the swatch map,
   the walls and the objects for the whole of it on the way in -- ~2 s and
   ~50 MB at its peak today, ~23 s and ~600 MB five times bigger.  Now:
     - the ground and the walls are built a BLOCK at a time, the blocks round
       the pieces asked for (worldblocks.js), each block's walls sent to the
       game as it is built ('block');
     - the objects and the overview are BAKED from the standard plan
       (tools/world/bake-wheel-world.mjs, public/world/placed/) and read here,
       when the plan is the one they were baked from (planFingerprint);
     - the map, the doors, Mayor Bro's spot and the rivers come from the
       plan's features (layout.js planFeatures), as cheap as they always were.
   The previews (`?bigtown=`, `?plaintown`, `?placing=2`) and a plan changed
   without a re-bake still build the whole Wheel for their objects and
   overview, as before -- and lay their ground from blocks like the rest. */

/* v2.3.3994: `climb=1` in the address -- the rises (core/rises.js).
   v2.3.4453: FOR EVERYONE NOW (the owner, asked where the first public obstacle
   area goes: "Go recommended" -- the Lagoon Islet).  The rises are laid unless
   the address says `climb=0` (or off, false): one phone's way back, as a
   memory saver's is.  They cost a piece nothing it loads (the faces are
   painted in code) and exist only on the long Wheel (riseLayout is null on
   the short one). */
function climbOn(search) {
  return !/(^|[?&])climb=(0|off|false)(&|$)/.test(search || '');
}

async function init(m) {
  const t0 = performance.now();
  const search = (m && m.search) || '';
  /* v2.3.3022: the standard plan, or the one `?bigtown` asks for (plan.js planFor)
     -- v2.3.3315: of the size the room plays (caps.wheelsize, worldTrial.js) */
  const base = planFor(search, (m && m.size) | 0 || 1);
  PLAN = marketPlan(base, search, m && m.painted);
  liveArt = !!(m && m.painted);
  /* v2.3.3717: `?groundlean`, the smaller caches (LEAN) -- v2.3.3736: ON
     unless the address says `groundlean=0` (the owner, 2026-10-28) */
  lean = !/(^|[?&])groundlean=(0|off|false)(&|$)/.test(search);
  sums = /(^|[?&])groundsum(=|&|$)/.test(search);
  if (lean) { DECODED_KEEP = LEAN.decodedKeep; FILES_KEEP = LEAN.filesKeep; latticeKeep(LEAN.latticeKeep); }
  /* v2.3.5005: and every unpacked picture squeezed once the worker is at rest
     (THE GROUND AT REST) -- on with the lean ground, unless `groundidle=0` */
  groundIdle = lean && SQUEEZE && idleOn(search);
  const g = gridInfo(PLAN);
  const F = planFeatures(PLAN);
  const blocks = wheelBlocks(PLAN, { onBuilt: postBlock, keep: lean ? LEAN.blocksKeep : 0 });
  const mm = blocks.catalog();
  /* the whole blueprint's outline, without its cells: what the map, the
     doors, Mayor Bro and the rivers read */
  const view = { w: F.bw, h: F.bh, scale: F.S, x0: F.x0, y0: F.y0, wheel: F.W, regionIds: F.regionIds,
    pois: F.pois, routes: F.routes, lots: F.lots, decks: F.decks };
  /* v2.3.2966: the map the minimap and the world map draw (wheelmap.js) */
  const map = wheelMap(PLAN, view);
  const planMs = Math.round(performance.now() - t0);
  /* v2.3.2975: where every object stands (placing.js), and the overview --
     baked for the standard plan (v2.3.3298), else worked out here from the
     whole blueprint, once, as before */
  const tp0 = performance.now();
  const placing = placingOpts(search);
  let objects = null, ov = null, ovLands = null, baked = null;
  /* v2.3.3315: the baked set whose plan this is (placed.js: one a Wheel) */
  const fp = planFingerprint(base), set = placing.v ? null : PLACED_SETS.find((p) => p.plan === fp) || null;
  if (set) {
    try {
      const got = await readPlaced(set);
      objects = got.objects; ov = got.ov; ovLands = got.ovLands;
      baked = { v: set.v, dir: set.dir, ms: Math.round(performance.now() - tp0) };
    } catch (e) { baked = { error: String((e && e.message) || e) }; }
  }
  if (!objects && PLAN.wheel.tierZones > 1) {
    /* v2.3.3315: never the whole long Wheel on a phone (~600 MB): with no bake
       for its plan (a plan changed without running bake-wheel-world.mjs, which
       test-world-core catches) the land is laid without its objects, the
       overview blank, and the readout says why */
    objects = emptyObjects(F.bw * F.S * WPA, F.bh * F.S * WPA);
    const k = overviewCells(PLAN), w = Math.ceil(F.bw / k), h = Math.ceil(F.bh / k);
    ov = { w, h, data: new Uint8ClampedArray(w * h * 4) };
    ovLands = { w, h, data: new Uint8Array(w * h).fill(255) };
    baked = { error: (baked && baked.error) || `no bake for plan ${fp}: run node tools/world/bake-wheel-world.mjs` };
  }
  if (!objects) {
    const full = buildBlueprint(PLAN);
    const fm = materialMap(PLAN, full);
    const k = overviewCells(PLAN);
    ov = overviewPixels(full, fm, k);
    /* v2.3.3024: and the land under each of its pixels, for the flat colours */
    ovLands = overviewLands(full, fm, full.reg, k);
    /* v2.3.2999: `?placing=2`, placing v2 (placing.js PLACING v2) */
    objects = placeObjects(PLAN, full, placing);
  }
  if (PLAN !== base && objects.n) dressMarket(objects, mayorSpot(PLAN, view), porchRows(objects));
  const fenceRuns = joinCommonsFences(objects, F.decks, F.S * WPA);   /* v2.3.7177: one post at each joint, before footprints */
  encloseTown(objects, fenceRuns);
  objects.placeMs = Math.round(performance.now() - tp0);
  objects.baked = baked;
  objects.mayor = mayorSpot(PLAN, view);
  W = { blocks, F, mm, regionIds: F.regionIds, map,
    /* v2.3.3019: the rivers' lines, for the way each piece's water runs, and
       whether to lay the water's fields at all (`?nowaves` keeps it still) */
    rivers: waterRivers(PLAN, view), waves: wavesOn(search),
    /* v2.3.3021: and whether to take the light's frozen web out of the water
       pictures (ground.js CALM WATER) -- only where the game says it draws
       the water moving (WebGL2, not `?nowaves`), whose web of light moves */
    calm: wavesOn(search) && !!(m && m.moving),
    /* v2.3.3190: and whether to send each piece as colour numbers (the game
       draws pictures so where it can: rendering/paletteTex.js) */
    palette: !!(m && m.palette),
    /* v2.3.3994: the rises -- faces, rims, vines and the chest -- laid and
       sent only with `climb=1` in the address while they are new (core/
       rises.js; docs/ELEVATION-PLAN.md).  Without it the islet is sand. */
    climb: climbOn(search) };
  const t1 = performance.now();
  const objMan = objectsManifest();
  await findSwatches(mm, edgePiecesOn(search), blendsOn(search));
  const swatchMs = Math.round(performance.now() - t1);
  /* v2.3.2975: each object's footprint from its picture's size, and which
     have pictures (an object with none is not drawn and stops nobody) */
  objects.manifest = await objMan;
  const foot = objectFootprints(objects, objects.manifest);
  fitFenceFeet(objects, foot);
  fitTownRails(objects, foot);
  objects.present = foot.present; objects.boxOf = foot.boxOf; objects.boxes = foot.boxes;
  /* v2.3.3032: and the doors of the buildings that have a picture
     (placing.js doorSpots) -- what the game opens at each is its table's
     (src/data/wheelBuildingDoors.js) */
  objects.doors = doorSpots(PLAN, view, objects);
  /* you arrive in the town square, as the Ground Studio's first spot */
  const ax = g.cx, ay = g.cy + 0.25 * g.P;
  const made = Object.create(null), edges = [], blends = [];
  for (const id of Object.keys(swatches)) {
    const v = swatches[id].vers;
    if (v.A || v.B) made[id] = swatches[id].from;
    /* v2.3.2947: which grounds have their edge pieces */
    if (v.E) edges.push(id);
    /* v2.3.2951: which pairs have a blend */
    if (v.M) blends.push(id);
  }
  post({
    type: 'ready',
    fenceRuns,
    bridges: F.decks.filter(d => d.kind === 'bridge'),   /* v2.3.7177: actual plank edges, in cells */
    /* v2.3.3190: pieces come as colour numbers (piecePalette) */
    palette: !!W.palette,
    worldW: F.bw * F.S * WPA, worldH: F.bh * F.S * WPA,
    /* v2.3.3298: the walls come a block at a time ('block'), BLOCK cells a
       side, as the worker builds the blocks round the pieces asked for */
    walk: { cols: F.bw, rows: F.bh, block: BLOCK },
    overview: ov,
    /* v2.3.3024: the land under each overview pixel (index into `regionIds`,
       255 water), for the minimap's and world map's flat land colours */
    overviewLands: { w: ovLands.w, h: ovLands.h, data: ovLands.data, ids: F.regionIds.slice() },
    /* v2.3.3319: the long Wheel's lands up close, in tiles the world map
       loads as it shows them (worldblocks.js DETAIL_TILE, src/ui/
       worldMapDetail.js): where they are, their address, how many game px a
       tile's pixel covers, and each one-colour tile's colour -- only beside
       the baked set read here (a plan without one has no tiles) */
    detail: baked && !baked.error && set && set.detail ? {
      at: `${PLACED_BASE}${set.dir}/${set.detail.dir}/`, v: set.v,
      px: set.detail.cells * F.S * WPA, tile: set.detail.tile,
      cols: set.detail.cols, rows: set.detail.rows, w: set.detail.w, h: set.detail.h, fill: set.detail.fill.slice(),
    } : null,
    /* v2.3.3994: the rises' cells and boxes (core/rises.js riseMessage; null
       without `?climb=1`, or on a Wheel with none) -- what the walk grid shuts
       and src/game/climb.js climbs and jumps */
    rises: W.climb ? riseMessage(PLAN) : null,
    chunk: { artPx: CHUNK, gamePx: CHUNK * WPA, px: CHUNK * K, apronPx: APRON * K, cols: Math.ceil(F.bw * F.S / CHUNK), rows: Math.ceil(F.bh * F.S / CHUNK),
      under: CHUNK / UNDER },
    arrival: { x: Math.round((ax - F.x0) * WPA), y: Math.round((ay - F.y0) * WPA) },
    /* v2.3.2967: and what each sounds like underfoot (footsteps.js) */
    catalog: mm.ids.map((id, q) => ({ id, name: q === mm.water ? 'Water' : mm.catalog[q].name, step: q === mm.water ? null : stepChoices[id] || stepOf(id),
      /* v2.3.3000: its colour, for the dust a foot kicks up off it (rendering/
         worldFx.js), and whether it is water, which kicks up none */
      color: q === mm.water ? null : (mm.catalog[q].color || null), water: q === mm.water })),
    water: mm.water,
    made, edges, blends: blends.sort(),
    map,
    planMs, swatchMs,
    /* v2.3.2975: the objects, as placing.js gives them (typed arrays, moved
       not copied) */
    objects,
    /* v2.3.2982: the big-town preview's building size (1 without it) --
       v2.3.3022: the size the town is LAID for, and its pictures' own
       (plan.js bigTownPlan: 1.5 and 1.15 as standard) */
    bigTown: PLAN.bigTown || 1,
    buildings: (PLAN.town && PLAN.town.buildingScale) || 1,
  }, [ov.data.buffer, ovLands.data.buffer, objects.kind.buffer, objects.piece.buffer, objects.flip.buffer, objects.x.buffer, objects.y.buffer,
    objects.boxOf.buffer, objects.boxes.buffer]);
}

/* v2.3.3315: no objects at all, in placeObjects' shape (the long Wheel with no
   bake for its plan: init) */
function emptyObjects(worldW, worldH) {
  const cat = objectCatalog();
  return { version: 0, kinds: cat.map((e) => e.id), kindScale: new Float32Array(cat.length).fill(1), n: 0, worldW, worldH,
    buildings: 0, buildingsOf: cat.filter((e) => e.kind === 'building').length,
    kind: new Uint8Array(0), piece: new Uint8Array(0), flip: new Uint8Array(0), x: new Float32Array(0), y: new Float32Array(0),
    town: null, fences: 0, counts: {}, ms: 0 };
}

/* v2.3.3298: the baked objects and overview (tools/world/bake-wheel-world.mjs),
   at their fingerprint's address -- a new bake is a new address, which
   public/_headers lets the phone keep */
/* v2.3.4370: each through startFetch -- a time limit and a retry: one blip
   as the world opened lost every building and door for the visit (V11 T1-12) */
async function readPlaced(PLACED) {
  const at = (f) => `${PLACED_BASE}${PLACED.dir}/${f}?v=${encodeURIComponent(PLACED.v)}`;
  const bytes = async (f) => startFetch(at(f), async (r) => {
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  const pixels = async (f) => {
    const blob = await startFetch(at(f), async (r) => {
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r.blob();
    });
    const bm = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = new OffscreenCanvas(bm.width, bm.height);
    const g2 = c.getContext('2d', { willReadFrequently: true });
    g2.drawImage(bm, 0, 0);
    const d = g2.getImageData(0, 0, bm.width, bm.height).data;
    const out = { w: bm.width, h: bm.height, data: d };
    if (bm.close) bm.close();
    c.width = c.height = 1;
    return out;
  };
  const [bin, ov, lands] = await Promise.all([bytes(PLACED.objects), pixels(PLACED.overview), pixels(PLACED.lands)]);
  const objects = decodePlaced(bin);
  if (!objects || objects.n !== PLACED.n) throw new Error('objects.bin: not the baked file');
  if (ov.w !== PLACED.w || ov.h !== PLACED.h || lands.w !== PLACED.w || lands.h !== PLACED.h) throw new Error('overview: not the baked size');
  /* the land's index is the red of each lands pixel (255 on water) */
  const ld = new Uint8Array(lands.w * lands.h);
  for (let i = 0; i < ld.length; i++) ld[i] = lands.data[i * 4];
  return { objects, ov, ovLands: { w: lands.w, h: lands.h, data: ld } };
}

/* v2.3.3298: a block's walls -- where you cannot walk and where you may swim
   -- to the game, as the block is built (a copy: the block keeps its own) */
function postBlock(b) {
  const walk = b.walls.walk.slice(), swim = b.walls.swim.slice();
  /* v2.3.3315: and the block's lands at the minimap's own detail, a pixel
     every LANDS_CELLS cells (each land's index, 255 water: ground.js
     overviewLands' rule) -- the long Wheel's whole-map picture is four times
     coarser (worldblocks.js overviewCells), and the minimap draws the blocks
     round you over it (wheelMinimap.js) */
  const lands = blockLands(b);
  post({ type: 'block', I: b.I, J: b.J, x: b.x, y: b.y, w: b.w, h: b.h, walk, swim, lands }, [walk.buffer, swim.buffer, lands.data.buffer]);
}
const LANDS_CELLS = 4;
function blockLands(b) {
  const k = LANDS_CELLS, w = Math.ceil(b.w / k), h = Math.ceil(b.h / k), data = new Uint8Array(w * h);
  const water = W ? W.mm.water : -1;
  for (let ty = 0; ty < h; ty++) {
    const cy = Math.min(b.h - 1, ty * k + (k >> 1));
    for (let tx = 0; tx < w; tx++) {
      const c = cy * b.w + Math.min(b.w - 1, tx * k + (k >> 1));
      data[ty * w + tx] = b.mat[c] === water ? 255 : Math.min(254, b.reg[c]);
    }
  }
  return { w, h, k, data };
}

/* v2.3.3298: the swatch map of a rectangle (art px) and `margin` cells round
   it, stitched from the blocks under it (worldblocks.js window) */
function windowFor(rect, margin) {
  const S = W.F.S, X0 = W.F.x0, Y0 = W.F.y0;
  const cx = Math.floor((rect.x - X0) / S), cy = Math.floor((rect.y - Y0) / S);
  const cw = Math.ceil((rect.x + rect.w - X0) / S) - cx, ch = Math.ceil((rect.y + rect.h - Y0) / S) - cy;
  return W.blocks.window({ x: cx - margin, y: cy - margin, w: cw + 2 * margin, h: ch + 2 * margin });
}

/* The swatch under a game position, by its index in `catalog` -- and
   v2.3.2966: the region and tier there, and where that is in words.
   v2.3.3298: read from the block there (built if it is not), which is also
   where you are -- the blocks furthest from it are the first let go. */
function whereIs(x, y) {
  if (!W) return { q: null };
  const S = W.F.S;
  const bx = Math.floor(x / WPA / S), by = Math.floor(y / WPA / S);
  if (!(bx >= 0 && by >= 0 && bx < W.F.bw && by < W.F.bh)) return { q: null };
  const I = Math.floor(bx / BLOCK), J = Math.floor(by / BLOCK);
  W.blocks.near(I, J);
  hereAt = { x, y };   /* v2.3.4400: farPrefetch */
  const b = W.blocks.ground(I, J);
  const c = (by - b.y) * b.w + (bx - b.x), region = W.regionIds[b.reg[c]] || null, tier = b.tier[c];
  return { q: b.mat[c], reg: region, tier, words: whereWords(W.map, region, tier) };
}

/* v2.3.4370: a list's JSON, or null: not there, or a site's "page not found"
   HTML (a SyntaxError: no copy yet, not tried again); a body cut by the
   network throws, and startFetch tries again */
const jsonOrNull = (r) => (r.ok ? r.json().catch((e) => { if (e instanceof SyntaxError) return null; throw e; }) : null);

/* v2.3.6744: the objects' manifest at its file's version, handed by the
   page ({ type: 'objects' }, src/game/wheelTrial.js; card KEEP PR 3c), so
   /world/objects/ can be kept a year: a changed manifest is a new address,
   and the browser may keep this one.  Only that exact form: anything else
   (none, `npm run dev`'s bare address, a studio) asks at a fresh address. */
let objectsAt = null;
const KEPT_MANIFEST = /^\/world\/objects\/manifest\.json\?v=[0-9a-f]{10}$/;
function keptManifest(u) { return typeof u === 'string' && KEPT_MANIFEST.test(u) ? u : null; }

/* v2.3.2975: the game's objects manifest -- which pictures there are, and
   on which sprite sheet; null when there is none (nothing is drawn) */
async function objectsManifest() {
  try {
    /* v2.3.4370: a time limit and a retry (startFetch), a fresh address each try.
       v2.3.6744: at its version where the page gave it (the same address each try) */
    const man = objectsAt ? await startFetch(objectsAt, jsonOrNull)
      : await startFetch(() => OBJECTS_BASE + 'manifest.json?t=' + Date.now(), jsonOrNull, { init: { cache: 'no-cache' } });
    return man && Array.isArray(man.objects) && Array.isArray(man.atlases) ? man : null;
  } catch (e) { return null; }
}

/* ── the swatches ── */

/* v2.3.2948: `pieces` false (the default) leaves every edge-pieces picture
   (version E) where it is, unread, so no piece is laid and no margin is
   widened for one.  v2.3.2955: `withBlends` false (the default) does the
   same for every blend (version M): each pair mixes as if it had none. */
async function findSwatches(mm, pieces, withBlends) {
  const known = new Set(mm.ids);
  const out = Object.create(null);
  /* v2.3.2968: the footstep sounds the owner changed in the Ground Studio --
     the game copy's (the manifest's `steps`), then this site's studio's over
     them, the newest winning as for the pictures (world/core/footsteps.js) */
  const isSwatch = (id) => known.has(id) && id !== 'water';
  let gameSteps = null, studioSteps = null;
  /* the game's copy */
  try {
    /* v2.3.2959: at a fresh address every time -- public/_headers lets the
       phone keep everything under /world/ground/, which must never include
       an old list of what is there */
    /* v2.3.4370: a time limit and a retry (startFetch), a fresh address each try */
    const man = await startFetch(() => GAME_BASE + 'manifest.json?t=' + Date.now(),
      jsonOrNull, { init: { cache: 'no-cache' } });   /* null on a site's "page not found" HTML: no copy yet */
    if (man) {
      const pal = man.palette || null;
      gameSteps = cleanSteps(man.steps, isSwatch);
      /* v2.3.2959: each picture at ?v=<the manifest's date>: a new upload is a
         new address, so the phone may keep the old one for good */
      const ver = man.made ? '?v=' + encodeURIComponent(man.made) : '';
      for (const s of man.swatches || []) {
        if (!known.has(s.id)) continue;
        const vers = Object.create(null);
        /* v2.3.2947: E, the swatch's edge pieces (see-through round them) */
        for (const v of s.versions || []) if (v === 'A' || v === 'B' || (v === 'E' && pieces)) {
          const profile = liveArt && v !== 'E' ? groundArtProfile(s.id) : null;
          const source = profile && (man.swatches || []).some((entry) => entry.id === profile.source && entry.versions?.includes(v)) ? profile.source : s.id;
          vers[v] = { url: `${GAME_BASE}${source}-${v}.png${ver}` };
        }
        // Only the Studio marks a mirrored A. Keep B's own address for
        // failed downloads and unindexed pictures. Untagged and local images
        // are independent artwork, even if their file names match.
        if (man.tool === 'brotown-ground-studio' && man.version === 1 &&
            man.tile === TILE && vers.A && vers.B && Array.isArray(s.fromA) && s.fromA.includes('B')) {
          vers.B.fromA = true;
        }
        if (vers.A || vers.B || vers.E) out[s.id] = { from: 'game', vers, pal, mapped: true };
      }
      /* v2.3.2951: and the blends, each under its pair's key */
      for (const b of withBlends ? man.blends || [] : []) {
        const pr = b && typeof b.key === 'string' ? blendPair(b.key) : null;
        if (!pr || !known.has(pr[0]) || !known.has(pr[1])) continue;
        out[b.key] = { from: 'game', vers: { M: { url: `${GAME_BASE}${b.key}-M.png${ver}` } }, pal, mapped: true };
      }
    }
  } catch (e) { /* no copy in the game yet */ }
  /* the Ground Studio's, on this site */
  const db = await openIfThere(STUDIO_DB);
  if (db) {
    try {
      const keys = await ask(db, 'prep', (s) => s.getAllKeys());
      const palRec = await ask(db, 'misc', (s) => s.get('palette'));
      studioSteps = cleanSteps(await ask(db, 'misc', (s) => s.get('steps')), isSwatch);
      const pal = (palRec && palRec.colours) || null;
      const mine = Object.create(null);
      for (const k of keys || []) {
        const mk = /^(.+)\|([ABEM])$/.exec(String(k));
        if (!mk || (mk[2] === 'E' && !pieces) || (mk[2] === 'M' && !withBlends)) continue;
        /* a swatch's A, B or E -- or (v2.3.2951) a pair's blend, M */
        const pr = mk[2] === 'M' ? blendPair(mk[1]) : null;
        if (mk[2] === 'M' ? !pr || !known.has(pr[0]) || !known.has(pr[1]) : !known.has(mk[1])) continue;
        const blob = await ask(db, 'prep', (s) => s.get(k));
        if (!blob || !blob.size) continue;
        (mine[mk[1]] = mine[mk[1]] || Object.create(null))[mk[2]] = { blob };
      }
      for (const id of Object.keys(mine)) out[id] = { from: 'studio', vers: mine[id], pal, mapped: false };
    } finally { db.close(); }
  }
  // Keep step metadata and the real plan. Do not schedule any picture
  // requests or partial retries for surfaces represented by plan colours.
  swatches = worldCutoff ? Object.create(null) : out;
  if (worldCutoff && liveArt && K === 3 && TILE === 1024) {
    for (const [id, sha] of Object.entries(FLAME)) {
      const source = out[id];
      if (source?.from !== 'game' || !source.vers.A || !source.vers.B?.fromA) continue;
      const url = '/world/ground/flame35/ground/' + id + '-A.png?v=' + sha.slice(0, 16);
      swatches[id] = { from: 'game', mapped: true, vers: { A: { url, sha } } };
    }
  }
  stepChoices = Object.assign(Object.create(null), gameSteps, studioSteps);
}

/* Open a database only if the Ground Studio made it: opening one that is not
   there would create it empty, and the studio -- which makes its stores only
   when it creates the database -- would then find none. */
function openIfThere(name) {
  return new Promise((resolve) => {
    let r;
    try { r = indexedDB.open(name); } catch (e) { resolve(null); return; }
    r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { /* ignore */ } };
    r.onsuccess = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('prep') || !db.objectStoreNames.contains('misc')) { db.close(); resolve(null); return; }
      resolve(db);
    };
    r.onerror = () => resolve(null);
    r.onblocked = () => resolve(null);
  });
}
function ask(db, store, fn) {
  return new Promise((resolve, reject) => {
    const q = fn(db.transaction(store, 'readonly').objectStore(store));
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}

/* A swatch picture, unpacked (least recently used ones let go).
   v2.3.2959: its file from want(), waited for -- when `wait` -- until
   PIECE_WAIT_MS after a piece first waited for that download; one not here
   by then is drawn in plan colour this time (`lacking`), and the piece goes
   back marked partial. */
async function tileOf(id, ver, wait) {
  const k = `${id}|${ver}`;
  const hit = decoded.get(k);
  if (hit) { decoded.delete(k); decoded.set(k, hit); usedAt.set(k, performance.now()); return hit; }   /* v2.3.5005: + usedAt (THE GROUND AT REST) */
  if (failed.has(k)) return null;
  const s = swatches[id], src = s && s.vers[ver];
  if (!src) return null;
  /* v2.3.3717: let go and squeezed (lean): back in a few ms, not unpacked again */
  if (lean) {
    const t = await thaw(k);
    if (t) { decoded.set(k, t); usedAt.set(k, performance.now()); return t; }
  }
  // A and B are always requested in order. A pending A already requests
  // a repaint when its bytes arrive. A failed A may still fall back to B.
  if (src.fromA) {
    const ak = id + '|A', a = decoded.get(ak);
    if (!a && !failed.has(ak) && !dlRetry.has(ak)) return null;
    if (a && !(W.calm && WATER_SWATCHES.includes(id))) {
      const t = secondVersionIndexed(a);
      if (t) {
        if (!WATER_SWATCHES.includes(id)) derivedB.add(t);
        decoded.set(k, t);
        usedAt.set(k, performance.now());
        return t;
      }
    }
  }
  let blob = files.get(k) || src.blob || null;     /* the studio's are on the phone already */
  if (!blob) {
    const p = want(k, true), job = dlJobs.get(k);
    /* v2.3.4400: `wait` 'gate' -- a piece of the way in: every such piece
       shares ONE wait (gateWait: THE WAY IN WAITS, above); any other piece
       waits PIECE_WAIT_MS from when a piece first waited for this picture,
       as before */
    const left = wait === 'piece' && job ? job.urgentAt + PIECE_WAIT_MS - performance.now() : 0;
    if (wait === 'gate' && job) {
      /* while its pictures are still coming, and never NO wait for a picture
         only now wanted: past the fill's wait (a slowed computer's fill runs
         longer than it) a picture first met in an outer piece, or one read
         back from the browser's own cache, is a few ms away, and laying its
         piece short for that put a plain square on the screen for nothing
         (GATE_GRACE_MS from when a piece first waited for it) */
      const tw = performance.now();
      blob = await gateWait(p, job);
      dlStats.gateWaitMs += Math.round(performance.now() - tw);
    } else if (left > 0) {
      let timer = null;
      blob = await Promise.race([p, new Promise((res) => { timer = setTimeout(() => res(null), left); })]);
      clearTimeout(timer);
    } else if (!job) {
      blob = await p;          /* here after all, or in its wait to be tried again (null) */
    }
    blob = blob || files.get(k) || null;
  }
  if (!blob) {
    /* still downloading, or waiting to be tried again: 'got' when it comes */
    lacking.add(k);
    owed.add(k);
    chase(k);
    return null;
  }
  /* v2.3.3021: a water picture calmed before (and let go from `decoded`
     since, as you walked inland): the same file, so the same calm picture --
     never worked out twice */
  const wasCalmed = calmed.get(k);
  if (wasCalmed && wasCalmed.blob === blob) { decoded.set(k, wasCalmed.tile); return wasCalmed.tile; }
  let tile = null;
  const td = performance.now();
  try {
    if (src.sha) {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
      if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== src.sha) throw Error('Flame version');
    }
    const bm = await createImageBitmap(blob);
    if (src.sha && (bm.width !== TILE || bm.height !== TILE)) { bm.close(); throw Error('Flame dimensions'); }
    const c = new OffscreenCanvas(TILE, TILE);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    const profile = liveArt && s.from === 'game' && (ver === 'A' || ver === 'B') ? groundArtProfile(id) : null;
    if (src.sha) g.drawImage(bm, 0, -TILE / 2);
    else if (profile && (profile.x > 1 || profile.y > 1)) {
      // Repeat the seamless painting at a shorter vertical scale. Nearest
      // sampling preserves its indexed palette; Pixi filters the finished
      // ground smoothly. Never mirror: that makes a kaleidoscope in rock.
      g.imageSmoothingEnabled = false;
      for (let row = 0; row < profile.y; row++) for (let col = 0; col < profile.x; col++) {
        const l = Math.round(col * TILE / profile.x), r = Math.round((col + 1) * TILE / profile.x);
        const t = Math.round(row * TILE / profile.y), b = Math.round((row + 1) * TILE / profile.y);
        g.drawImage(bm, l, t, r - l, b - t);
      }
    } else g.drawImage(bm, 0, 0, TILE, TILE);        /* the same size: a straight copy */
    if (bm.close) bm.close();
    const d = g.getImageData(0, 0, TILE, src.sha ? TILE / 2 : TILE).data;
    if (!src.sha) gradeGroundPixels(d, profile);
    c.width = c.height = 1;
    /* the studio's finalize, verbatim -- v2.3.2961: onto the picture's own
       colours (PIXEL.ownColours), not the palette all the ground shared */
    if (!s.mapped) mapPixels(d, TILE, TILE, PIXEL.ownColours ? ownPalette(d, TILE, TILE, PIXEL.ownColours) : s.pal);
    /* v2.3.2961: kept as numbers into the colours it has (EDGE_CLEAR, 255,
       is a see-through pixel's, so 255 at most); a game picture made on the
       old shared palette has fewer, and comes out the same */
    tile = indexed(d, TILE, coloursOf(d, 255) || s.pal);
    if (src.sha && (!tile.idx || tile.idx.includes(EDGE_CLEAR))) throw Error('Flame palette');
    /* v2.3.3021: a water picture without its frozen web of light, where the
       game draws its own, moving (ground.js CALM WATER) */
    if (W && W.calm && WATER_SWATCHES.includes(id) && tile.idx) {
      const tc = performance.now();
      // Derive water before calming. Its 2x2 lighting filter cannot be
      // shifted by the odd row offset without changing the result.
      const bk = id + '|B';
      if (ver === 'A' && s.vers.B?.fromA && !decoded.has(bk) && !isCold(bk)) {
        const b = secondVersionIndexed(tile);
        if (b) {
          decoded.set(bk, calmWater(b));
          usedAt.set(bk, performance.now());
          calmStats.n++;
        }
      }
      tile = calmWater(tile);
      calmStats.n++;
      calmStats.ms += Math.round(performance.now() - tc);
      if (!lean) calmed.set(k, { blob, tile });   /* v2.3.3717: lean, a calm one let go is squeezed calm */
    }
  } catch (e) {
    failed.add(k);               /* this browser cannot unpack it: plan colour, and the readout says so */
    return null;
  }
  decoded.set(k, tile);
  usedAt.set(k, performance.now());   /* v2.3.5005 */
  diet.decodes++;
  diet.decodeMs += performance.now() - td;
  if (everDecoded.has(k)) diet.redecodes++; else everDecoded.add(k);
  return tile;
}
function trim(keep) {
  for (const k of decoded.keys()) {
    if (decoded.size <= DECODED_KEEP) break;
    if (keep.has(k)) continue;
    /* v2.3.3717: lean, kept cold, squeezed (LEAN) */
    const tile = decoded.get(k);
    if (lean && !derivedB.has(tile)) toCold(k, tile);
    decoded.delete(k);
    usedAt.delete(k);   /* v2.3.5005 */
  }
  /* v2.3.5005: the cold store back to its cap as the walk unpacks again (coldTrim) */
  if (groundIdle) coldTrim();
}

/* RGBA already on `pal` -> one index a pixel.  A colour not on it (a picture
   made before its palette froze) takes the nearest.  v2.3.2947: a see-through
   pixel (the space round edge pieces) is EDGE_CLEAR. */
function indexed(d, T, pal) {
  if (!pal || !pal.length || pal.length > 256) return { w: T, h: T, data: d };
  const P = new Uint8Array(pal.length * 3);
  const at = new Map();
  pal.forEach((c, i) => {
    P[i * 3] = c[0]; P[i * 3 + 1] = c[1]; P[i * 3 + 2] = c[2];
    const key = (c[0] << 16) | (c[1] << 8) | c[2];
    if (!at.has(key)) at.set(key, i);
  });
  const near = nearestIn(pal);
  const idx = new Uint8Array(d.length / 4);
  let lastKey = -1, last = 0;
  for (let i = 0, p = 0; p < idx.length; i += 4, p++) {
    if (d[i + 3] < 128) { idx[p] = EDGE_CLEAR; continue; }
    const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    if (key !== lastKey) {
      let v = at.get(key);
      if (v === undefined) {
        const c = near(d[i], d[i + 1], d[i + 2]);
        v = at.get((c[0] << 16) | (c[1] << 8) | c[2]);
        at.set(key, v);
      }
      lastKey = key; last = v;
    }
    idx[p] = last;
  }
  return { w: T, h: idx.length / T, idx, pal: P };
}

/* ── one piece ── */

async function chunk(m) {
  if (!W) throw new Error('not ready');
  const t0 = performance.now();
  const rect = { x: W.F.x0 + m.i * CHUNK - APRON, y: W.F.y0 + m.j * CHUNK - APRON, w: CHUNK + 2 * APRON, h: CHUNK + 2 * APRON };
  /* v2.3.3298: the swatch map round the piece, from the blocks there --
     built now if they are not (each block's walls go to the game as it is) */
  const { bp, mm } = windowFor(rect, PIECE_MARGIN);
  const tiles = Object.create(null), keep = new Set(), ids = swatchesUnder(bp, mm, rect);
  /* v2.3.2959: every picture this piece needs asked for at once (they come
     DL_PARALLEL at a time), then those for the pieces round it */
  for (const id of ids) {
    const s = swatches[id];
    if (s) for (const v of s.vers.B?.fromA ? ['A', 'E'] : ['A', 'B', 'E']) if (s.vers[v] && !decoded.has(`${id}|${v}`) && !failed.has(`${id}|${v}`) && !isCold(`${id}|${v}`)) want(`${id}|${v}`, true);
  }
  prefetchRound(m.i, m.j);
  /* a piece laid again (`relay`, it went back partial) waits for nothing:
     it takes what has come since, and the rest is still on its way.
     v2.3.4400: a piece of the way in (`gate`, which fill it is: wheelTrial.js
     wheelWarm) shares its fill's one wait (tileOf) */
  if (m.gate && m.gate !== gateFill) { gateFill = m.gate; gateUntil = 0; gateSince = 0; }
  const wait = m.relay ? false : m.gate ? 'gate' : 'piece';
  lacking.clear();
  for (const id of ids) {
    const s = swatches[id];
    if (!s) continue;
    const A = s.vers.A ? await tileOf(id, 'A', wait) : null;
    const B = s.vers.B ? await tileOf(id, 'B', wait) : null;
    const E = s.vers.E ? await tileOf(id, 'E', wait) : null;
    keep.add(`${id}|A`); keep.add(`${id}|B`); keep.add(`${id}|E`);
    if (A || B || E) tiles[id] = { A: A || B, B: A && B ? B : null, E };
  }
  /* v2.3.2951: the blends between them -- every one blendsUnder names, so
     each piece over a place is given the same ones and they meet with no seam */
  const blends = Object.create(null);
  for (const k of blendsUnder(ids, (k) => !!(swatches[k] && swatches[k].vers.M))) {
    keep.add(`${k}|M`);
    const t = await tileOf(k, 'M', wait);
    if (t) blends[k] = t;
  }
  /* v2.3.4400: the swatches whose picture is MADE and has not come (still
     downloading, or one this browser could not unpack): laid in their plan
     colour, plain -- the chequer is the Ground Studio's mark for a swatch
     nobody has made, and stays for those (A SLOW LINE, above) */
  let late = worldCutoff ? Object.fromEntries(Array.from(ids, id => [id, true])) : null;
  for (const id of ids) if (swatches[id] && !tiles[id]) (late || (late = Object.create(null)))[id] = true;
  /* v2.3.3019: and the piece's water field, for the water's motion */
  const out = composeGround(PLAN, bp, mm, rect, tiles, { scale: K, blends, late, flame: worldCutoff, waterField: W.waves ? { rivers: W.rivers, shelf: true } : null });
  /* v2.3.3994: the rises painted over it (`?climb=1`: core/rises.js) */
  if (W.climb) risePaint(PLAN, out.data, out.w, out.h, Math.round(rect.x), Math.round(rect.y), K);
  const under = underOf(out.mat, out.w);
  if (worldCutoff && (m.i & 1) === 0 && (m.j & 1) === 0) labelPlan(out, mm, tiles);
  /* v2.3.3717: how many pictures this piece kept (DIET) */
  let kept = 0;
  /* v2.3.5005: and each of them used as of now (a piece that waited for a
     download took its first pictures seconds ago: THE GROUND AT REST) */
  const usedNow = performance.now();
  for (const k of keep) if (decoded.has(k)) { kept++; usedAt.set(k, usedNow); }
  diet.keepLast = kept;
  if (kept > diet.keepMax) diet.keepMax = kept;
  trim(keep);
  const wf = out.waterField || null;
  /* v2.3.3190: as colour numbers, where the game draws them so and the piece
     has 256 colours or fewer (every one measured has far fewer) */
  const np = W.palette ? piecePalette(out.data, out.w, out.h) : null;
  const sum = sums ? (np ? sumOf(np.idx, np.pal, under) : sumOf(out.data, under)) : null;   /* v2.3.3717: `?groundsum` */
  const moved = np ? [np.idx.buffer, np.pal.buffer, under.buffer] : [out.data.buffer, under.buffer];
  if (wf && wf.data) moved.push(wf.data.buffer);
  post({ type: 'chunk', id: m.id, i: m.i, j: m.j, w: out.w, h: out.h, under, wf,
    ...(np ? { idx: np.idx, pal: np.pal, stride: np.stride, colours: np.n } : { data: out.data, overPalette: !!W.palette }),
    ms: Math.round(performance.now() - t0), unpacked: decoded.size, unreadable: failed.size,
    /* v2.3.2959: laid without some of its pictures (lay it again later), and
       how the downloads stand */
    partial: lacking.size > 0, lacking: [...lacking], downloading: dlJobs.size, dlFails,
    dl: { ...dlStats },   /* v2.3.4400 */
    /* v2.3.3021: the water pictures calmed (ground.js CALM WATER) */
    calm: W.calm ? { n: calmStats.n, ms: calmStats.ms } : null,
    /* v2.3.3717: what the walk has asked of the worker (DIET; v2.3.5005: dietNow, + `idle`) */
    sum,
    diet: dietNow() }, moved);
}

/* v2.3.2967: the swatch DRAWN under the piece's own square (not its apron),
   one byte every UNDER art px, read at the middle of each: what the bro's
   feet are on, for the footstep sound.  The plan's cell (whereIs) is only
   the ground meant there; where two grounds meet or mix, the pictures
   decide, patch by patch, and this is what they decided -- so the sound
   changes where the ground you see does. */
function underOf(mat, ow) {
  const n = CHUNK / UNDER, out = new Uint8Array(n * n);
  const a = APRON * K, h = (UNDER * K) >> 1;
  for (let v = 0; v < n; v++) {
    const row = (a + v * UNDER * K + h) * ow + a + h;
    for (let u = 0; u < n; u++) out[v * n + u] = mat[row + u * UNDER * K];
  }
  return out;
}

// A small stamp in the existing chunk, never another world layer or texture.
let stamp;
function labelPlan(out, mm, tiles) {
  if (typeof OffscreenCanvas === 'undefined') return;
  stamp ||= new OffscreenCanvas(212, 44);
  const g = stamp.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  const x = (out.w - stamp.width) >> 1, y = (out.h - stamp.height) >> 1;
  if (x < 0 || y < 0) return;
  const id = mm.ids[out.mat[(out.h >> 1) * out.w + (out.w >> 1)]];
  if (tiles[id]?.A) return;
  g.fillStyle = '#203839';
  g.fillRect(0, 0, stamp.width, stamp.height);
  g.font = 'bold 32px sans-serif';
  g.fillStyle = '#dfedd9';
  g.textAlign = 'center';
  g.fillText(id || 'Ground', 106, 34, 204);
  const pixels = g.getImageData(0, 0, stamp.width, stamp.height).data;
  // Keep the stamp to two palette entries, including anti-aliased edges.
  for (let i = 0; i < pixels.length; i += 4) {
    const light = pixels[i] > 128;
    pixels[i] = light ? 223 : 32;
    pixels[i + 1] = light ? 237 : 56;
    pixels[i + 2] = light ? 217 : 57;
  }
  for (let i = 0; i < stamp.height; i++) {
    const start = i * stamp.width * 4;
    out.data.set(pixels.subarray(start, start + stamp.width * 4), ((y + i) * out.w + x) * 4);
  }
}
