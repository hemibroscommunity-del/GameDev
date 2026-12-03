/* ═══ v2.3.2937: THE GROUND STUDIO PAGE ═══
 *
 * Owner: "Yes definitely do the swatches."  The loop, per swatch:
 *   1. copy its prompt (prompts.js) into a new ChatGPT chat, with the style
 *      key attached (only the key since v2.3.2939: the bro is simpler pixel
 *      art than the world, so he is the size check here, not the reference);
 *   2. bring the picture back: it is made seamless (v2.3.2953: by a hard
 *      cut where its two ends look alike, so no stone is see-through --
 *      style/process.js; saved tiles made the old way are remade on load,
 *      PREP_MADE), kept as one 1024 px tile
 *      covering 512 game px -- 2 px per game px, about the phone's own
 *      sharpness (style/bible.js, v2.3.2942: it used to be shrunk onto a
 *      1.5 game px grid and stretched back, which the owner saw as "soft and
 *      gritty at the same time") -- and moved onto the one palette the whole
 *      ground shares (style/process.js), the same steps the game's pipeline
 *      takes;
 *   3. look at it laid on the Wheel at game size next to the bro
 *      (world/core/ground.js composes it, exactly as the game will);
 *   4. download everything as one zip for GitHub.
 *
 * Everything stays in this browser: the pictures as uploaded in IndexedDB
 * ('raw', the real asset), the seamless tiles before the palette ('prep', so
 * a reload does not redo them), and the palette ('misc').  The style key is
 * read from the World Builder's own storage on this site.
 *
 * MEMORY, FOR THE PHONE.  A full set is 48 swatches in two versions, and at
 * 1024 px a swatch unpacked is 4 MB: all of them would be 400 MB, far more
 * than iPhone Safari allows a page.  So a finished swatch is kept as its PNG
 * and a 96 px copy for its card; only the few the preview has on screen are
 * unpacked (pixelsOf, the last DECODED_KEEP); the seamless tile before the
 * palette stays a PNG too, decoded only while the colours are redone; a
 * 128 px sample of it is what the palette is made from.
 *
 * v2.3.2951: BLENDS.  Where two alike grounds mix (world/core/ground.js,
 * MIX), a pair may have a third picture, made in ChatGPT from the two -- the
 * owner's idea, laid through the middle of the zone where they mix.  One is
 * kept like a swatch's version, under the pair's key and version M (blendKey:
 * 'plaza__town-yard|M' in 'raw' and 'prep'), made seamless and put on the
 * palette like a swatch -- but never used to make the palette: it is made of
 * two grounds already on it, so adding one never shifts every swatch's
 * colours -- and goes in the zip as ground/<key>-M.png, listed in the
 * manifest's `blends`, where the game's worker finds it.
 *
 * v2.3.2968: FOOTSTEPS.  Owner: "Yes make each grounds sound with play button
 * idea" -- each card says what its ground sounds like underfoot, plays a few
 * steps of it (the clips the game plays, /sfx/footstep/clips.json), and the
 * sound can be changed.  A change is kept in 'misc' under 'steps' (only the
 * grounds changed, { id: sound }), goes into both downloads as the
 * manifest's `steps`, and comes back with a restore; the game's worker
 * plays the choice (world/core/footsteps.js, cleanSteps).
 *
 * window.__ground is the handle tools/qa/ground-studio.mjs drives.
 */
import { PLAN } from '../world/plan.js';
import { buildBlueprint } from '../world/core/layout.js';
import { gridInfo } from '../world/core/grid.js';
import { spokePoint, arcPoint } from '../world/core/wheel.js';
import { groundCatalog, materialMap, composeGround, groundOverview, swatchesUnder, groundContacts, pieceMap, edgePiecesOn, blendsOn, blendKey, blendPair, blendsUnder } from '../world/core/ground.js';
import { openStore } from '../world/store.js';
import { zipStore, unzip } from '../world/core/zip.js';
import { encodePalettePng } from '../world/core/png8.js';
import { PIXEL } from '../style/bible.js';
import { blobToCanvas, seamless, resize, buildPalette, ownPalette, pairPalette, coloursOf, hardenAndMap, mk, keyOut, secondVersionPixels } from '../style/process.js';
import { loadSprites, EFFECT_PALETTE } from '../style/scene.js';
import { promptFor, edgePromptFor, hasEdgePieces, blendPromptFor } from './prompts.js';
import { STEP_SOUNDS, STEP_LABELS, stepOf, cleanSteps } from '../world/core/footsteps.js';
import { MAKE_AGAIN } from './audit-list.js';   /* v2.3.7082: the ground audit's verdicts on the cards */
import { measureGround, measureWords } from '../style/groundMeasure.js';   /* v2.3.7095: does it take the light (card ART part 8) */

const TILE = PIXEL.groundTile, GPA = PIXEL.gamePxPerArtPx;   /* 1024 px a swatch, 0.5 game px a px */
const K = Math.round(PLAN.worldPxPerArtPx / GPA);               /* ground px per plan art px: 3 */
const DB = 'brotown-ground-studio', STORES = ['raw', 'prep', 'misc'];
const VERS = ['A', 'B'];
/* v2.3.2947: a swatch's third picture, its loose EDGE PIECES on magenta */
const EDGE = 'E';
/* v2.3.2948: put away, since the owner saw no difference (world/core/
   ground.js, EDGE_PIECES): none of it shows unless the address says
   ?edgepieces.  Pictures already made stay saved, go in the zip and
   restore; they are just not shown, laid in the preview or counted in the
   colours. */
const PIECES = edgePiecesOn(location.search);
/* v2.3.2951: a pair of alike grounds' BLEND picture, kept under the pair's
   key (blendKey) as this version */
const BLEND = 'M';
/* v2.3.2955: put away too, the owner choosing two pictures a pair (world/
   core/ground.js, BLENDS): the Blends card, its step and the blends' place
   in the preview and the counts show only with ?blends in the address.
   Blends already made stay saved, go in the zip and restore. */
const BLENDS_ON = blendsOn(location.search);
/* v2.3.2953: how the saved seamless tiles ('prep') were made -- saved in
   'misc'; tiles made any other way are made again from the uploads */
const PREP_MADE = 'overlap-cut v2.3.2953';
/* v2.3.2961: each swatch keeps its OWN colours, this many, chosen from its
   own picture (style/bible.js PIXEL.ownColours, the owner's clumpy grass:
   the one palette all 48 grounds shared left it 3 greens).  Nothing to
   remake: the seamless tiles ('prep') are kept before any palette, so the
   colours are simply chosen again from them on the next load.  0 would
   bring back the one shared palette below. */
const OWN = PIXEL.ownColours || 0;
/* ═══ v2.3.7085 (card ART, part 5): A GROUND'S A AND B ON ONE SHARED PALETTE ═══
   The owner, 2026-12-02, remaking about 55 grounds, asked how many colours
   they keep: *"Shared 128"*; shown what that costs the phone (bible.js),
   *"Ok do 96"*.  A version saved here FROM NOW ON is marked
   (its 'raw' record's `cut`, PAIR_MARK) and cut together with its pair to
   ONE palette of PAIR (bible.js PIXEL.groundPairColours; process.js
   pairPalette): each picture may use all of them, and the pair holds no
   more than PAIR (what each size costs the game's pieces: bible.js and
   tools/art/ground-pair-measure.mjs).
   - both versions marked: one cut over both;
   - one marked, the other saved here before: the old one cut as it always
     was (its own OWN), those colours kept exactly, the new one given the
     rest of PAIR;
   - one marked, the other only in the GAME (public/world/ground/, today's
     64-colour file): the same, from that file's own colours (gameColours),
     so a picture the owner did not make again is never touched;
   - that file not readable (offline): the new one on its own OWN, as
     before -- the pair still holds no more than today;
   - nothing marked (every picture saved before): exactly as before, each on
     its own OWN, so its file comes out byte for byte the same.
   Edge pieces and blends are not part of a pair: their own OWN, as before.
   0 would turn the pair cut off. */
const PAIR = PIXEL.groundPairColours || 0;
const PAIR_MARK = 'pair';
const isPairCut = (raw) => !!(raw && raw.cut === PAIR_MARK);
const VIEW_H = 1024;          /* game px of height on the phone, as the game shows (worldViewport.js) */
const FOOT = 0.56;            /* where the bro stands, as a share of the screen's height */
const MARGIN = 48;            /* plan art px composed beyond the view, so a short drag needs no new ground */
const THUMB = 96;             /* the card's copy of a finished swatch, drawn 2 x 2 */
const DECODED_KEEP = 16;      /* finished swatches (and edge pieces) kept unpacked for the preview, 4 MB each */
const KEY_WEIGHT = 8;         /* the style key counts this many times when the colours are made */
const SAMPLE = 128;           /* the size of the copy of each tile the palette is made from */
const KEY_SAMPLE = 256;       /* ... and of the style key */
const POOL_BUDGET = 200000;   /* about the most pixels the colours are made from (a few MB on a phone) */

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const kv = (id, ver) => `${id}|${ver}`;
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

const S = {
  plan: PLAN, g: null, bp: null, mm: null, cat: [], byId: Object.create(null),
  store: null, key: null,
  raw: new Map(), prep: new Map(),
  tiles: Object.create(null), means: Object.create(null), decoded: new Map(),
  /* v2.3.2984: id -> the versions the GAME has (public/world/ground/), which
     a session may have put in from pictures sent in chat, never through
     this page */
  inGame: Object.create(null),
  /* v2.3.7085: the game's manifest date, and the colours of its pictures
     read for a pair cut (gameColours) */
  gameMade: null, gameCols: new Map(),
  /* v2.3.2947: id -> { w, h, png, thumb, pieces } for each swatch's edge pieces;
     every pair of swatches that touch (groundContacts); id -> the grounds it lies over */
  edges: Object.create(null), contacts: [], over: Object.create(null),
  /* v2.3.2951: every pair of alike grounds that meet, the town's first
     ({ key, a, b, n, at, town }), and key -> { w, h, png, thumb } for each
     blend made */
  blendPairs: [], blends: Object.create(null),
  palette: null, frozen: false,
  /* v2.3.2968: the footstep sounds changed here ({ id: sound }), and what
     plays them: the clips' table, their decoded sounds, the last walk played */
  steps: Object.create(null),
  sound: { ctx: null, clips: null, bufs: new Map(), last: null, playing: 0 },
  sprites: null,
  view: { x: 0, y: 0, name: '' }, pv: null, pvDirty: false, drag: null,
  stats: { previewDraws: 0 },
  ready: null,
};

/* ── little helpers ── */
let toastTimer = 0;
function toast(msg, bad) {
  const t = $('toast');
  t.textContent = msg; t.dataset.bad = bad ? '1' : '0'; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 7000 : 3500);
}
async function busy(text, fn) {
  const b = $('busy');
  b.textContent = text; b.hidden = false;
  await nextFrame();
  try { return await fn(); } finally { b.hidden = true; }
}
function canvasToBlob(c, type = 'image/png') { return new Promise((res) => c.toBlob(res, type)); }
async function blobToImg(blob) {
  const c = await blobToCanvas(blob, 4096);
  return c;
}
function extOf(name, type) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  if (m) return m[1].toLowerCase();
  return (type || '').includes('jpeg') ? 'jpg' : (type || '').includes('webp') ? 'webp' : 'png';
}
function mimeOf(ext) { return ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png'; }

/* ── the picture pipeline ── */

/* A ChatGPT picture -> the swatch's seamless tile, before the palette:
   squared, made to repeat, and shrunk to one 512 art px tile. */
async function prepare(blob) {
  const src = await blobToCanvas(blob, 1600);
  const n = Math.min(src.width, src.height);
  const sq = mk(n, n);
  sq.getContext('2d').drawImage(src, (src.width - n) / 2, (src.height - n) / 2, n, n, 0, 0, n, n);
  return resize(seamless(sq), TILE, TILE, true);
}
/* v2.3.2947: an edge-pieces picture -> its tile before the palette: squared,
   the flat magenta background cut away (keyOut, which also takes the
   magenta back out of the pieces' edge pixels), shrunk to one 1024 px tile.
   Never made seamless: the pieces stand apart on nothing, and a piece the
   picture's edge cuts in half is left out by the game (pieceMap). */
async function prepareEdge(blob) {
  const src = await blobToCanvas(blob, 1600);
  const n = Math.min(src.width, src.height);
  const sq = mk(n, n);
  sq.getContext('2d').drawImage(src, (src.width - n) / 2, (src.height - n) / 2, n, n, 0, 0, n, n);
  release(src);
  const k = keyOut(sq);
  /* only a magenta background is cut away: anything else (a swatch put in
     here by mistake) stays whole, so no pieces are found and the card says
     why, rather than a texture being cut into hundreds of crumbs */
  const bg = k.background;
  const magenta = k.keyed && bg && bg[0] > 170 && bg[2] > 170 && bg[1] < 110;
  const out = resize(magenta ? k.canvas : sq, TILE, TILE, true);
  release(sq);
  if (k.canvas !== sq) release(k.canvas);
  return out;
}
const prepareFor = (ver, blob) => (ver === EDGE ? prepareEdge(blob) : prepare(blob));

/* What is kept of a seamless tile: its PNG, and a small copy for the palette.
   The copy takes every fourth pixel as it is (no smoothing): averaging would
   pull the brightest and darkest pixels toward the middle, and the colours
   made from it would lose them. */
async function keepPrep(canvas, blob) {
  const png = blob || await canvasToBlob(canvas);
  const sample = resize(canvas, SAMPLE, SAMPLE, false);
  canvas.width = canvas.height = 0;
  return { png, sample };
}
const release = (c) => { c.width = c.height = 0; };

/* The palette: made from the style key and every swatch so far, unless
   frozen; the game's own effect colours always kept (style/scene.js).
   The swatches go in by name, not in the order they were added, so the
   same pictures always make the same colours (after a reload or a restore
   too); and each picture gives fewer pixels as the set grows, so a full set
   of a hundred pictures still makes its colours from about POOL_BUDGET. */
function rebuildPalette() {
  if (OWN) { S.palette = null; S.frozen = false; return false; }   /* v2.3.2961: none shared */
  if (S.frozen && S.palette) return false;
  const pool = [];
  if (S.key && S.key.sample) for (let k = 0; k < KEY_WEIGHT; k++) pool.push(S.key.sample);
  /* (v2.3.2951: never a blend -- it is made of two grounds already here, and
     adding one must not shift every swatch's colours) */
  for (const k of [...S.prep.keys()].sort()) if ((PIECES || !k.endsWith(`|${EDGE}`)) && !k.endsWith(`|${BLEND}`)) pool.push(S.prep.get(k).sample);
  const before = JSON.stringify(S.palette);
  const per = Math.max(1024, Math.floor(POOL_BUDGET / Math.max(1, pool.length)));
  S.palette = pool.length ? buildPalette(pool, Math.max(2, PIXEL.palette - EFFECT_PALETTE.length), per).concat(EFFECT_PALETTE) : null;
  return JSON.stringify(S.palette) !== before;
}

/* v2.3.2961: the colours a picture is moved onto -- its own (OWN), or the
   one shared palette */
function paletteFor(c) {
  if (!OWN) return S.palette;
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  return ownPalette(d, c.width, c.height, OWN);
}

/* v2.3.7085: the palette each of a swatch's versions is cut to (A SHARED
   PALETTE, above) -- `cs`, the versions saved here, as canvases */
async function pairPalettesFor(id, cs) {
  const out = Object.create(null);
  const fresh = PAIR && OWN ? VERS.filter((v) => cs[v] && isPairCut(S.raw.get(kv(id, v)))) : [];
  for (const v of VERS) if (cs[v] && !fresh.includes(v)) out[v] = paletteFor(cs[v]);
  if (!fresh.length) return out;
  /* the colours of the version not made again, kept exactly */
  let fixed = [];
  for (const v of VERS) {
    if (fresh.includes(v)) continue;
    const old = out[v] || ((S.inGame[id] || []).includes(v) ? await gameColours(id, v) : []);
    if (!old) { fixed = null; break; }
    fixed = fixed.concat(old);
  }
  if (!fixed || fixed.length > PAIR - 2) {
    for (const v of fresh) out[v] = paletteFor(cs[v]);
    return out;
  }
  const pics = fresh.map((v) => {
    const c = cs[v];
    return { d: c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
  });
  const pal = pairPalette(pics, PAIR, fixed.length ? fixed : null);
  for (const v of fresh) out[v] = pal;
  return out;
}
/* v2.3.7085: the colours of the game's own picture of a version (today's
   file, made before: 64 of its own), once a load -- null when it cannot be
   read (A SHARED PALETTE: the new one then keeps its own OWN) */
async function gameColours(id, ver) {
  const k = kv(id, ver);
  if (S.gameCols.has(k)) return S.gameCols.get(k);
  let cols = null;
  try {
    /* at the manifest's date, as the game asks for it (ground-worker.js) */
    const r = await fetch(`/world/ground/${id}-${ver}.png${S.gameMade ? `?v=${encodeURIComponent(S.gameMade)}` : ''}`);
    if (r.ok) {
      const c = await blobToCanvas(await r.blob(), TILE);
      cols = coloursOf(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, 256);
      release(c);
    }
  } catch (e) { cols = null; }
  S.gameCols.set(k, cols);
  return cols;
}

/* The swatch as the game will use it: on the palette, stray pixels gone.
   Kept as its PNG and a small copy for its card (see MEMORY above); the
   preview unpacks the ones it needs with pixelsOf. */
async function finalize(id) {
  const byVer = Object.create(null);
  let mean = null;
  /* v2.3.7085: both versions read first, so a pair can be cut together */
  const cs = Object.create(null);
  for (const ver of VERS) {
    S.decoded.delete(kv(id, ver));
    const p = S.prep.get(kv(id, ver));
    if (p) cs[ver] = await blobToCanvas(p.png, TILE);
  }
  const pals = await pairPalettesFor(id, cs);
  for (const ver of VERS) {
    const c = cs[ver];
    if (!c) continue;
    hardenAndMap(c, pals[ver]);
    const thumb = resize(c, THUMB, THUMB, true);
    if (!mean) mean = meanOf(thumb);
    const png = await canvasToBlob(c);
    release(c);
    byVer[ver] = { w: TILE, h: TILE, png, thumb };
  }
  if (byVer.A || byVer.B) {
    S.tiles[id] = { byVer };
    S.means[id] = mean;
  } else {
    delete S.tiles[id];
    delete S.means[id];
  }
  /* v2.3.2947: the edge pieces, on the palette, keeping only what the game
     lays -- whole pieces, not crumbs and not ones the picture's edge cuts */
  S.decoded.delete(kv(id, EDGE));
  const pe = S.prep.get(kv(id, EDGE));
  if (pe) {
    const c = await blobToCanvas(pe.png, TILE);
    hardenAndMap(c, paletteFor(c));
    const g = c.getContext('2d', { willReadFrequently: true });
    const img = g.getImageData(0, 0, c.width, c.height);
    const pm = pieceMap({ w: c.width, h: c.height, data: img.data });
    for (let k = 0; k < c.width * c.height; k++) if (!pm.id[k]) img.data[k * 4 + 3] = 0;
    g.putImageData(img, 0, 0);
    const thumb = resize(c, THUMB, THUMB, true);
    const png = await canvasToBlob(c);
    release(c);
    S.edges[id] = { w: TILE, h: TILE, png, thumb, pieces: pm.pieces.length };
  } else delete S.edges[id];
}
/* v2.3.2951: a pair's blend, as the game will use it: on the palette, stray
   pixels gone, kept as its PNG and a small copy, like a swatch's version */
async function finalizeBlend(key) {
  S.decoded.delete(kv(key, BLEND));
  const p = S.prep.get(kv(key, BLEND));
  if (!p) { delete S.blends[key]; return; }
  const c = await blobToCanvas(p.png, TILE);
  hardenAndMap(c, paletteFor(c));
  const thumb = resize(c, THUMB, THUMB, true);
  const png = await canvasToBlob(c);
  release(c);
  S.blends[key] = { w: TILE, h: TILE, png, thumb };
}
/* is `id` a pair of alike grounds that meet (a blend's key)? */
const isBlendId = (id) => S.blendPairs.some((p) => p.key === id);
const finalizeOf = (id) => (isBlendId(id) ? finalizeBlend(id) : finalize(id));
async function finalizeAll() {
  for (const e of S.cat) await finalize(e.id);
  for (const p of S.blendPairs) await finalizeBlend(p.key);
}

function meanOf(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
}

/* A finished swatch's pixels, unpacked, for the preview (and the test).
   Only the last DECODED_KEEP stay: a full set unpacked would be 400 MB. */
async function pixelsOf(id, ver) {
  const k = kv(id, ver);
  const hit = S.decoded.get(k);
  if (hit) { S.decoded.delete(k); S.decoded.set(k, hit); return hit; }
  const t = ver === EDGE ? S.edges[id] : ver === BLEND ? S.blends[id] : S.tiles[id] && S.tiles[id].byVer[ver];
  if (!t) return null;
  const c = await blobToCanvas(t.png, TILE);
  const px = { w: c.width, h: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data };
  release(c);
  S.decoded.set(k, px);
  while (S.decoded.size > DECODED_KEEP) S.decoded.delete(S.decoded.keys().next().value);
  return px;
}

/* ── storage ── */

async function savePalette() {
  await S.store.put('misc', 'palette', { colours: S.palette, frozen: S.frozen });
}

async function addPicture(id, ver, blob, name) {
  const kept = await keepPrep(await prepareFor(ver, blob));
  const k = kv(id, ver);
  /* v2.3.2944: the brief it was made from, so a later rewrite of that brief
     can say "make this one again" (renderSwatch) */
  const brief = S.byId[id] ? S.byId[id].brief : isBlendId(id) ? blendBriefOf(id) : '';
  const at = Date.now();   /* v2.3.2946: when, for "Saved on this phone" */
  /* v2.3.7085: a swatch's A or B saved from now on is cut with its pair (A SHARED PALETTE) */
  const cut = PAIR && VERS.includes(ver) ? PAIR_MARK : null;
  S.raw.set(k, { blob, name: name || '', brief, at, cut });
  S.prep.set(k, kept);
  await S.store.put('raw', k, { blob, name: name || '', type: blob.type || '', brief, at, cut });
  await S.store.put('prep', k, kept.png);
  /* v2.3.7093: a B made from A is made again from the new A */
  if (ver === 'A' && isFromA(S.raw.get(kv(id, 'B')))) { await makeSecondVersion(id); return; }
  if (rebuildPalette()) { await finalizeAll(); await savePalette(); } else await finalizeOf(id);
}

/* ═══ v2.3.7093 (card ART, part 9): VERSION B MADE FROM A ═══
   The owner, 2026-12-03: a script may make each ground's second version
   (*"Go recommended"*; docs/ART-REMAKE-PLAN.md 11c job 6).  B is A's
   seamless tile mirrored left to right and shifted (style/process.js
   secondVersionPixels: as seamless as A, none of A's colours added to), then
   cut with A as a pair, as an uploaded B is.  Its record is marked `fromA`:
   made again whenever A is replaced, and from A (never from its own PNG)
   when the Studio makes its tiles again.  He may still paint a real B: Add
   picture replaces it. */
const FROM_A = 'made from A';
const isFromA = (raw) => !!(raw && raw.fromA);
async function makeSecondVersion(id, finalize = true) {
  const a = S.prep.get(kv(id, 'A'));
  if (!a || !a.png) throw new Error('version A is not made yet');
  const c = await blobToCanvas(a.png, TILE);
  const g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, c.width, c.height);
  g.putImageData(new ImageData(secondVersionPixels(img.data, c.width, c.height), c.width, c.height), 0, 0);
  const png = await canvasToBlob(c);
  const kept = await keepPrep(c, png);
  const k = kv(id, 'B');
  const brief = S.byId[id] ? S.byId[id].brief : '';
  const at = Date.now();
  const cut = PAIR ? PAIR_MARK : null;
  S.raw.set(k, { blob: png, name: FROM_A, brief, at, cut, fromA: true });
  S.prep.set(k, kept);
  await S.store.put('raw', k, { blob: png, name: FROM_A, type: 'image/png', brief, at, cut, fromA: true });
  await S.store.put('prep', k, kept.png);
  if (!finalize) return;
  if (rebuildPalette()) { await finalizeAll(); await savePalette(); } else await finalizeOf(id);
}

async function removePicture(id, ver) {
  const k = kv(id, ver);
  S.raw.delete(k); S.prep.delete(k);
  await S.store.del('raw', k); await S.store.del('prep', k);
  if (rebuildPalette()) { await finalizeAll(); await savePalette(); } else await finalizeOf(id);
}

async function loadAll() {
  S.unreadable = [];   /* v2.3.4654: saved pictures that would not read back (below) */
  const keys = await S.store.keys('raw');
  /* v2.3.2953: tiles made seamless the old way (the cross-fade that left
     the stones see-through, style/process.js) are made again, once, from
     the pictures as uploaded; edge pieces were never made seamless */
  const remake = (await S.store.get('misc', 'prepMade')) !== PREP_MADE;
  const redo = remake ? keys.filter((k) => !String(k).endsWith(`|${EDGE}`)).length : 0;
  let done = 0;
  for (const k of keys) {
    const rec = await S.store.get('raw', k);
    if (!rec || !rec.blob) continue;
    S.raw.set(k, { blob: rec.blob, name: rec.name || '', brief: rec.brief || null, at: rec.at || null, cut: rec.cut || null, fromA: !!rec.fromA });   /* v2.3.7085: cut; v2.3.7093: fromA */
    const ver = String(k).split('|')[1];
    let kept = null;
    if (remake && ver !== EDGE && !rec.fromA) {   /* v2.3.7093: a B made from A is made from A, after */
      $('status').textContent = `Making your pictures seamless the new way, once: ${++done} of ${redo}…`;
      /* (an upload that will not decode now keeps the tile it had) */
      try { kept = await keepPrep(await prepareFor(ver, rec.blob)); await S.store.put('prep', k, kept.png); } catch (e) { kept = null; }
    }
    const pb = kept ? null : await S.store.get('prep', k);
    if (pb) {
      try { const c = await blobToImg(pb); if (c.width === TILE) kept = await keepPrep(c, pb); else release(c); } catch (e) { kept = null; }
    }
    if (!kept) {
      /* ═══ v2.3.4654: ONE PICTURE THAT WILL NOT READ DOES NOT STOP THE STUDIO ═══
         This was the one bare decode on the way in, and the buttons are
         wired only after loadAll: a saved picture the browser could no
         longer read stopped the page at "Something went wrong", with
         Download and Restore dead, so nothing else could be backed up
         (state-machine sweep VC-3, T2-6).  It is skipped now: its card
         reads as not made (Add picture), the count above says which, and
         the record stays in the store untouched. */
      try {
        kept = await keepPrep(await prepareFor(ver, rec.blob));
        await S.store.put('prep', k, kept.png);
      } catch (e) { S.unreadable.push(k); continue; }
    }
    S.prep.set(k, kept);
  }
  /* v2.3.7093: a B made from A, made again from A's new tile */
  if (remake) for (const k of keys) { const r = S.raw.get(k); if (isFromA(r) && S.prep.has(kv(String(k).split('|')[0], 'A'))) { try { await makeSecondVersion(String(k).split('|')[0], false); } catch (e) { /* keeps its tile */ } } }
  if (remake) await S.store.put('misc', 'prepMade', PREP_MADE);
  /* v2.3.2968: the footstep sounds changed here */
  S.steps = cleanSteps(await S.store.get('misc', 'steps'), (id) => !!S.byId[id]);
  const pal = await S.store.get('misc', 'palette');
  if (pal && pal.frozen && pal.colours && !OWN) { S.palette = pal.colours; S.frozen = true; } else rebuildPalette();
  await finalizeAll();
}

async function loadStyleKey() {
  try {
    const wb = await openStore('brotown-world-builder');
    const rec = await wb.get('misc', 'styleKey');
    wb.close();
    if (!rec || !rec.blob) return;
    /* only a small copy is kept, for the colours (every fourth pixel as it
       is, like the swatches' copies); the page shows the key from its blob */
    const full = await blobToCanvas(rec.blob, 1024);
    const sample = resize(full, KEY_SAMPLE, KEY_SAMPLE, false);
    release(full);
    S.key = { blob: rec.blob, ext: rec.ext || 'png', url: URL.createObjectURL(rec.blob), sample };
  } catch (e) { S.key = null; }
}

/* ── where each swatch can be seen ── */

function spots() {
  const W = S.bp.wheel, R = S.plan.regions, out = [];
  const add = (group, name, p) => out.push({ group, name, x: S.g.cx + p[0] * S.g.P, y: S.g.cy + p[1] * S.g.P });
  add('Brotown', 'The town square', [0, 0.25]);
  add('Brotown', 'The Mill Bridge, by the west gate', [-2.02, 0]);
  add('Brotown', 'Railhead Junction (the mine railway)', spokePoint(W.byId.hollows, W.tierMid(4) - 0.25, 0.5));
  for (const s of W.spokes) {
    const rd = R[s.id];
    rd.stages.forEach((st, k) => add(rd.name, `Levels ${k * 20 + 1}–${(k + 1) * 20}: ${st.name}`, spokePoint(s, W.tierMid(k * 4 + 2), 0.45)));
    add(rd.name, `The gate: ${rd.gate.name}`, spokePoint(s, W.gateR - 0.3));
  }
  for (const [a, b] of W.pairs) {
    const br = S.plan.borders[[a.id, b.id].sort().join('|')];
    S.plan.wheel.passes.forEach((t, k) => add('The passes', (br && br.passes[k]) || 'a pass', arcPoint(a, b, W.tierMid(t) + 0.2, 0.5)));
  }
  /* v2.3.2947: the longest edges, one a ground on top, nearest the town */
  const tops = new Set();
  for (const c of S.contacts) {
    if (!c.recipe || tops.has(c.recipe.up) || tops.size >= 12) continue;
    tops.add(c.recipe.up);
    const r = c.recipe;
    out.push({ group: 'Where grounds meet', name: r.even ? `${S.byId[r.up].name} and ${S.byId[r.lo].name}` : `${S.byId[r.up].name} over ${S.byId[r.lo].name}`, x: c.at.x, y: c.at.y });
  }
  return out;
}

/* A place where a swatch is used, to preview it there. */
function spotFor(id) {
  const W = S.bp.wheel;
  const at = (p) => ({ x: S.g.cx + p[0] * S.g.P, y: S.g.cy + p[1] * S.g.P });
  const m = /^([a-z]+)-(\d)$/.exec(id);
  if (m && W.byId[m[1]]) return at(spokePoint(W.byId[m[1]], W.tierMid((+m[2] - 1) * 4 + 2), 0.45));
  const b = /^border-([a-z]+)-([a-z]+)$/.exec(id);
  if (b) {
    const pair = W.pairs.find(([p, q]) => [p.id, q.id].sort().join('-') === `${b[1]}-${b[2]}`);
    if (pair) return at(arcPoint(pair[0], pair[1], W.tierMid(4) + 0.2, 0.5));
  }
  if (id === 'road') return at([-1.55, 0]);
  if (id === 'gravel') return at(spokePoint(W.byId.hollows, W.tierMid(4) - 0.25, 0.5));
  if (id === 'lava') return at(spokePoint(W.byId.ember, W.tierMid(10), 0.45));
  if (id === 'commons') return at([1.7, 1.1]);
  return at([0, 0.25]);
}

/* ── the preview ── */

function pvMetrics() {
  const cv = $('pv'), box = $('phone').getBoundingClientRect();
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const W = Math.max(1, Math.round(box.width * dpr)), H = Math.max(1, Math.round(box.height * dpr));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const s = H / VIEW_H;                  /* device px per game px */
  const ap = s * PLAN.worldPxPerArtPx;   /* device px per plan art px (the view's unit) */
  return { cv, W, H, s, ap, wArt: W / ap, hArt: H / ap, dpr };
}

function viewRect(m) {
  return { x: S.view.x - m.wArt / 2, y: S.view.y - m.hArt * FOOT, w: m.wArt, h: m.hArt };
}

/* The swatches whose ground can reach into `rect` (plan art px): what the
   compositor will ask for, so only those are unpacked. */
/* v2.3.2943: the same list the game's ground worker unpacks (ground.js) */
const swatchesIn = (rect) => swatchesUnder(S.bp, S.mm, rect);

/* The ground round the view, at the swatches' own sharpness (K ground px
   per plan art px, 2 per game px). */
async function composeView(m) {
  const v = viewRect(m);
  const rect = { x: Math.floor(v.x - MARGIN), y: Math.floor(v.y - MARGIN), w: Math.ceil(v.w + 2 * MARGIN), h: Math.ceil(v.h + 2 * MARGIN) };
  const tiles = Object.create(null), ids = swatchesIn(rect);
  for (const id of ids) {
    const t = S.tiles[id], ed = PIECES ? S.edges[id] : null;
    if (!t && !ed) continue;
    const A = t && t.byVer.A ? await pixelsOf(id, 'A') : null, B = t && t.byVer.B ? await pixelsOf(id, 'B') : null;
    const E = ed && ed.pieces ? await pixelsOf(id, EDGE) : null;
    if (A || B || E) tiles[id] = { A: A || B, B: A && B ? B : null, E };
  }
  /* v2.3.2951: and the blends between them, the ones the game's worker would
     give it (blendsUnder) */
  const blends = Object.create(null);
  for (const k of blendsUnder(ids, (k) => BLENDS_ON && !!S.blends[k])) { const px = await pixelsOf(k, BLEND); if (px) blends[k] = px; }
  const out = composeGround(S.plan, S.bp, S.mm, rect, tiles, { scale: K, blends });
  const c = mk(out.w, out.h);
  c.getContext('2d').putImageData(new ImageData(out.data, out.w, out.h), 0, 0);
  const old = S.pv;
  S.pv = { rect, canvas: c, mat: out.mat, blendsLaid: out.blendsLaid || [] };
  if (old && old.canvas) release(old.canvas);
}

function needsCompose(m) {
  const v = viewRect(m), P = S.pv;
  return !P || v.x < P.rect.x || v.y < P.rect.y || v.x + v.w > P.rect.x + P.rect.w || v.y + v.h > P.rect.y + P.rect.h;
}

/* Draw the preview; lay new ground first when the view has left what was
   laid, or when asked (a swatch changed).  Laying is async (swatches are
   unpacked on the way), so a drag keeps showing the last ground, moved,
   until the new one is ready. */
let composing = null;
async function drawPreview(recompose) {
  if (!S.bp) return;
  if (recompose) S.pvDirty = true;
  if (S.pvDirty || needsCompose(pvMetrics())) {
    if (!composing) {
      composing = (async () => {
        try {
          do { S.pvDirty = false; await composeView(pvMetrics()); } while (S.pvDirty || needsCompose(pvMetrics()));
        } finally { composing = null; }
      })();
    }
    if (S.pv) paint(pvMetrics());
    await composing;
  }
  paint(pvMetrics());
}

function paint(m) {
  const P = S.pv;
  if (!P) return;
  const v = viewRect(m), R = P.rect;
  const g = m.cv.getContext('2d');
  g.fillStyle = '#0c1216';
  g.fillRect(0, 0, m.W, m.H);
  /* the ground is about the phone's own sharpness (2 px per game px against
     ~2.5 device px): drawn smooth, as the game will, not doubled pixels */
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(P.canvas, Math.round((R.x - v.x) * m.ap), Math.round((R.y - v.y) * m.ap), Math.round(R.w * m.ap), Math.round(R.h * m.ap));
  g.imageSmoothingEnabled = false;
  /* the bro, standing, at the game's own size */
  const sp = S.sprites;
  if (sp) {
    const St = sp.stand.south, k = sp.standScale * m.s;
    const w = Math.round(St.fw * k), h = Math.round(St.c.height * k), fy = Math.round(St.bot * k);
    const x = Math.round(m.W / 2), y = Math.round(m.H * FOOT);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath(); g.ellipse(x, y, 22 * m.s, 7 * m.s, 0, 0, Math.PI * 2); g.fill();
    g.drawImage(St.c, 0, 0, St.fw, St.c.height, x - Math.round(w / 2), y - fy, w, h);
  }
  /* what is on screen (the laid ground has K pixels to the art px) */
  const seen = new Map(), OW = R.w * K, OH = R.h * K;
  const x0 = Math.max(0, Math.floor((v.x - R.x) * K)), y0 = Math.max(0, Math.floor((v.y - R.y) * K));
  const x1 = Math.min(OW, Math.ceil((v.x + v.w - R.x) * K)), y1 = Math.min(OH, Math.ceil((v.y + v.h - R.y) * K));
  for (let y = y0; y < y1; y += 12) for (let x = x0; x < x1; x += 12) {
    const q = P.mat[y * OW + x];
    seen.set(q, (seen.get(q) || 0) + 1);
  }
  const parts = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([q]) => S.mm.ids[q]).filter((id) => id !== 'water');
  const box = $('inview');
  box.textContent = '';
  box.appendChild(el('b', null, S.view.name || 'Here'));
  box.appendChild(document.createTextNode(' · '));
  parts.forEach((id, i) => {
    const e = S.byId[id];
    const span = el('span', S.tiles[id] ? null : 'missing', `${e.name}${S.tiles[id] ? '' : ' (not made yet)'}`);
    box.appendChild(span);
    if (i < parts.length - 1) box.appendChild(document.createTextNode(', '));
  });
  /* v2.3.2951: and the blends laid round here */
  const bl = (P.blendsLaid || []).map((b) => blendName(b.key));
  if (bl.length) { box.appendChild(document.createTextNode(' · ')); box.appendChild(el('span', null, `blend${bl.length > 1 ? 's' : ''}: ${bl.join('; ')}`)); }
  S.stats.previewDraws++;
}

function setSpot(x, y, name) {
  S.view = { x, y, name: name || '' };
  return drawPreview(true);
}

function wirePreview() {
  const phone = $('phone');
  phone.addEventListener('pointerdown', (e) => {
    try { phone.setPointerCapture(e.pointerId); } catch (_e) { /* not capturable */ }
    S.drag = { x: e.clientX, y: e.clientY };
  });
  phone.addEventListener('pointermove', (e) => {
    if (!S.drag) return;
    const m = pvMetrics();
    const dx = (e.clientX - S.drag.x) * m.dpr / m.ap, dy = (e.clientY - S.drag.y) * m.dpr / m.ap;
    S.drag = { x: e.clientX, y: e.clientY };
    S.view.x -= dx; S.view.y -= dy; S.view.name = '';
    drawPreview(false);
  });
  const up = () => { S.drag = null; };
  phone.addEventListener('pointerup', up);
  phone.addEventListener('pointercancel', up);
  $('spot').addEventListener('change', () => {
    const sp = S.spots[Number($('spot').value)];
    if (sp) setSpot(sp.x, sp.y, sp.name);
  });
  window.addEventListener('resize', () => drawPreview(false));
}

/* ── the map ── */

function renderMap() {
  const cv = $('map'), bp = S.bp;
  if (cv.width !== bp.w) { cv.width = bp.w; cv.height = bp.h; }
  const px = groundOverview(S.plan, bp, S.mm, S.means);
  cv.getContext('2d').putImageData(new ImageData(px, bp.w, bp.h), 0, 0);
}

function wireMap() {
  $('map').addEventListener('click', (ev) => {
    const r = $('map').getBoundingClientRect();
    const x = S.bp.x0 + ((ev.clientX - r.left) / r.width) * S.bp.w * S.bp.scale;
    const y = S.bp.y0 + ((ev.clientY - r.top) / r.height) * S.bp.h * S.bp.scale;
    setSpot(x, y, 'The spot you tapped');
    $('preview').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* ── the list of swatches ── */

const GROUPS = () => {
  /* v2.3.2980: the water's pictures, near the top: the owner looked for them
     (and v2.3.2984: each group's short name, for the contents at the top) */
  const out = [['hub', 'Brotown and the commons', 'Brotown'], ['routes', 'Roads and special ground', 'Roads'], ['water', 'Water', 'Water']];
  for (const id of Object.keys(S.plan.regions)) {
    const rd = S.plan.regions[id];
    if (rd.dir) out.push([id, `${rd.name} (${rd.element})`, rd.name]);
  }
  out.push(['borders', 'Where two spokes meet', 'Borders']);
  return out;
};
/* the group a new kind of swatch is in, marked in the contents until the
   next one (v2.3.2984: the water's) */
const NEW_GROUP = 'water';

/* a 2 x 2 repeat of the swatch, so a seam would show (an empty slot stays
   a one-pixel canvas: fifty swatches' thumbnails add up on a phone) */
function drawThumb(cv, entry) {
  const n = entry ? 2 * THUMB : 1;
  cv.width = n; cv.height = n;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#0c1216'; g.fillRect(0, 0, n, n);
  if (!entry) return;
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) g.drawImage(entry.thumb, x * THUMB, y * THUMB, THUMB, THUMB);
}

function renderSwatch(e) {
  const box = S.cards[e.id];
  box.textContent = '';
  const t = S.tiles[e.id];
  const head = el('div', 'sw-head');
  const name = el('span', 'sw-name', e.name);
  const vers = VERS.filter((v) => S.prep.has(kv(e.id, v)));
  const chip = el('span', vers.length ? 'chip ok' : 'chip', vers.length ? vers.join(' + ') : 'not made');
  chip.dataset.chip = e.id;
  name.appendChild(chip);
  /* v2.3.2984: and what the game has, whatever this browser has */
  const game = S.inGame[e.id] || [];
  /* ("not made" beside "in the game" read as a contradiction) */
  if (game.length && !vers.length) chip.hidden = true;
  if (game.length) {
    const g = el('span', 'chip game', `in the game: ${game.join(' + ')}`);
    g.dataset.game = e.id;
    name.appendChild(g);
  }
  head.appendChild(name);
  box.appendChild(head);
  box.appendChild(el('div', 'sw-where', `Used for ${e.where}.`));
  if (game.length && !vers.length) box.appendChild(el('div', 'sw-where', `The game already lays ${game.length > 1 ? 'these pictures' : 'this picture'}. Add one here only to replace ${game.length > 1 ? 'them' : 'it'}, or to make the other version.`));
  box.appendChild(stepRow(e));
  /* v2.3.2949: the boardwalk's boards are laid by the game (world/core/
     ground.js, PLANK DECKS) -- say so, so big boards in the picture are
     not a worry */
  if (e.laid === 'planks') box.appendChild(el('div', 'sw-where', 'The game lays these boards itself: across every boardwalk and bridge, each about 12 game px wide (half a map square), lined up with the ends. Big, clear boards in the picture are best.'));
  /* v2.3.2944: a picture made from an older brief than today's.  A picture
     from before briefs were recorded counts as older when the brief has been
     rewritten since (e.revised) -- the Main Street ruts that tiled sideways.
     v2.3.2949: unless that brief is one the entry still `accepts` -- the
     owner made the boardwalk's planks while its prompt still asked for the
     basket weave. */
  const stale = vers.filter((v) => {
    const r = S.raw.get(kv(e.id, v));
    return r && (r.brief ? r.brief !== e.brief && !(e.accepts || []).includes(r.brief) : !!e.revised);
  });
  if (stale.length) {
    /* v2.3.7082: a brief rewritten so that nothing in it stands up says so
       (7086: the plan's ten, in their own PR as they re-bake the worlds) */
    const why = e.laid === 'planks' ? 'to plain boards that run one way, which the game turns to lie across every boardwalk and bridge'
      : (e.revised === 'v2.3.7082' || e.revised === 'v2.3.7086') ? 'so that nothing in it stands up (rubble, ferns, coral and the like stood beside the real rocks)'
      : 'so that nothing in it runs one way (ruts, long planks, ripples look wrong wherever the road turns)';
    const note = el('div', 'sw-stale', `Made from an older prompt. It was rewritten${e.revised ? ` in ${e.revised}` : ''} ${why}. Make ${stale.length > 1 ? 'these' : 'this one'} again with the prompt below.`);
    note.dataset.stale = e.id;
    box.appendChild(note);
  }
  const audit = auditNote(e);
  if (audit) box.appendChild(audit);
  const det = el('details');
  det.appendChild(el('summary', null, 'The prompt'));
  const ta = el('textarea');
  ta.readOnly = true; ta.value = promptFor(e); ta.dataset.prompt = e.id;
  det.appendChild(ta);
  const copyBtn = el('button', null, 'Copy prompt');
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ta.value); toast('Prompt copied. Attach the style key in the chat.'); }
    catch (err) { ta.select(); toast('Select the prompt and copy it.'); }
  });
  const r0 = el('div', 'row'); r0.appendChild(copyBtn); det.appendChild(r0);
  box.appendChild(det);
  const grid = el('div', 'vers');
  for (const ver of VERS) {
    const v = el('div', 'ver');
    /* v2.3.7093: a B made from A says so */
    const fromA = ver === 'B' && isFromA(S.raw.get(kv(e.id, 'B')));
    v.appendChild(el('div', 'lbl', ver === 'A' ? 'Version A' : fromA ? 'Version B (made from A: mirrored and shifted)' : 'Version B (a fresh chat, same prompt; or made from A)'));
    const cv = el('canvas'); cv.dataset.thumb = kv(e.id, ver);
    drawThumb(cv, t ? t.byVer[ver] : null);
    v.appendChild(cv);
    /* v2.3.7095 (card ART, part 8): a picture made here says whether it takes
       the game's light (style/groundMeasure.js): the owner's first painted
       meadow read "too flat" by these numbers before he saw it so in the game */
    const tv = t && t.byVer[ver];
    if (tv && tv.png && S.prep.has(kv(e.id, ver))) {
      const mdiv = el('div', 'sw-measure', 'Measuring the light…');
      mdiv.dataset.measure = kv(e.id, ver);
      v.appendChild(mdiv);
      measureTile(kv(e.id, ver), tv.png).then((m) => {
        mdiv.textContent = m ? measureWords(m) : '';
        mdiv.classList.toggle('flat', !!(m && m.flat));
        if (m && m.flat) mdiv.textContent += '. The game lights a ground by its own light and dark: ask for crisp, clearly lighter and darker clumps and pebbles. (A line for new painted pictures, not a verdict on the old pixel ones.)';
      });
    }
    const row = el('div', 'row');
    const lab = el('label', 'btn', S.prep.has(kv(e.id, ver)) ? 'Replace…' : 'Add picture');
    const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.dataset.file = kv(e.id, ver);
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0];
      inp.value = '';
      if (!f) return;
      try {
        await busy('Making it seamless and moving it onto the colours…', () => addPicture(e.id, ver, f, f.name));
        refreshAll();
        const sp = spotFor(e.id);
        setSpot(sp.x, sp.y, `${e.name}, on the map`);
        toast(`${e.name} ${ver} is in. The preview shows it on the map.`);
      } catch (err) { toast(`That picture could not be read: ${err.message || err}`, true); }
    });
    lab.appendChild(inp);
    row.appendChild(lab);
    /* v2.3.7093 (card ART, part 9): B made from A, in one tap */
    if (ver === 'B' && !S.prep.has(kv(e.id, 'B')) && S.prep.has(kv(e.id, 'A'))) {
      const mk2 = el('button', null, 'Make B from A');
      mk2.dataset.makeb = e.id;
      mk2.addEventListener('click', async () => {
        try {
          await busy('Making version B from A: mirrored and shifted…', () => makeSecondVersion(e.id));
          refreshAll();
          toast(`${e.name} B is made from A. Add picture replaces it with a painted B.`);
        } catch (err) { toast(`B could not be made: ${err.message || err}`, true); }
      });
      row.appendChild(mk2);
    }
    if (S.prep.has(kv(e.id, ver))) {
      const rm = el('button', 'danger', 'Remove');
      rm.dataset.remove = kv(e.id, ver);
      rm.addEventListener('click', async () => { await busy('Removing…', () => removePicture(e.id, ver)); refreshAll(); });
      row.appendChild(rm);
    }
    v.appendChild(row);
    grid.appendChild(v);
  }
  box.appendChild(grid);
  const see = el('button', null, 'See it on the map');
  see.addEventListener('click', () => { const sp = spotFor(e.id); setSpot(sp.x, sp.y, `${e.name}, on the map`); $('preview').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  const r1 = el('div', 'row'); r1.appendChild(see); box.appendChild(r1);
  if (PIECES && hasEdgePieces(e)) box.appendChild(edgeBlock(e));
}

/* v2.3.7095: each finished tile measured once (its PNG unpacked, read, let
   go): a picture made again is a new PNG, so measured again */
const _measured = new Map();   /* "id|A" -> { png, m } */
async function measureTile(key, png) {
  const had = _measured.get(key);
  if (had && had.png === png) return had.m;
  let m = null;
  try {
    const c = await blobToCanvas(png, TILE);
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    m = measureGround(d, c.width, c.height);
    release(c);
  } catch (e) { m = null; }
  _measured.set(key, { png, m });
  return m;
}

/* ═══ v2.3.7082: THE GROUND AUDIT ON THE CARD (card ART, part 3) ═══
   Part 1 judged every picture the game lays (audit.html, audit-list.js): 55
   to make again, for boulders, slabs with side walls, ferns or crystals
   painted in, a view from straight above, or a copy of another ground.  The
   card of each says which version and why, beside the prompt that makes it
   again -- mended first (style/bible.js GROUND_STYLE; the plan's briefs that
   asked for standing things).  A version this browser has made since the
   audit is the owner's new picture, and the verdict no longer speaks of it. */
const AUDIT_AT = Date.parse('2026-12-02T00:00:00Z');
function auditNote(e) {
  const again = VERS.filter((ver) => {
    if (!MAKE_AGAIN.has(kv(e.id, ver))) return false;
    const r = S.raw.get(kv(e.id, ver));
    return !(r && r.at && r.at > AUDIT_AT);
  });
  if (!again.length) return null;
  const words = again.map((ver) => `version ${ver}: ${MAKE_AGAIN.get(kv(e.id, ver)).w}`).join('; ');
  const note = el('div', 'sw-stale', `The ground audit says make ${again.length > 1 ? 'both versions' : `version ${again[0]}`} again (${words}). The prompt below is the mended one: flat ground in the buildings' view, with nothing standing.`);
  note.dataset.audit = e.id;
  const a = el('a', null, ' See the audit.');
  a.href = './audit.html';
  note.appendChild(a);
  return note;
}

/* ═══ v2.3.2968: WHAT THE GROUND SOUNDS LIKE UNDERFOOT ═══
   The card's footstep row: the sound (a menu of the twelve), a button that
   plays a few steps of it, and -- when it has been changed here -- the sound
   it had, to go back to.  Lava has none: nobody walks on it. */
const WALK_STEPS = 4;       /* steps a play button plays */
const WALK_GAP = 0.42;      /* s between them: about a jog's foot plants */
const WALK_VOL = 0.6;       /* louder than the game's 0.13-0.17 under its music: a preview, alone */

function stepFor(id) { return S.steps[id] || stepOf(id); }

function stepRow(e) {
  const row = el('div', 'row step');
  row.dataset.step = e.id;
  const base = stepOf(e.id);
  if (!base) { row.appendChild(el('span', 'sw-where', 'Footsteps: none (nobody walks on it).')); return row; }
  row.appendChild(el('span', 'lbl', 'Footsteps'));
  const sel = el('select');
  sel.dataset.stepSelect = e.id;
  sel.setAttribute('aria-label', `What ${e.name} sounds like underfoot`);
  for (const s of STEP_SOUNDS) {
    const o = el('option', null, STEP_LABELS[s] + (s === base ? ' (as planned)' : ''));
    o.value = s;
    sel.appendChild(o);
  }
  sel.value = stepFor(e.id);
  sel.addEventListener('change', async () => {
    await setStep(e.id, sel.value);
    renderSwatch(e);
    playStep(e.id).catch(() => {});
  });
  row.appendChild(sel);
  const play = el('button', null, '▶ Hear it');
  play.dataset.stepPlay = e.id;
  play.setAttribute('aria-label', `Play ${e.name}'s footsteps`);
  play.addEventListener('click', () => {
    playStep(e.id).catch((err) => toast(`The footsteps could not play: ${err.message || err}`, true));
  });
  row.appendChild(play);
  if (S.steps[e.id]) {
    const back = el('button', null, `Back to ${STEP_LABELS[base].toLowerCase()}`);
    back.dataset.stepReset = e.id;
    back.addEventListener('click', async () => { await setStep(e.id, base); renderSwatch(e); });
    row.appendChild(back);
  }
  const clip = S.sound.clips && S.sound.clips[stepFor(e.id)];
  if (clip && clip.standIn) row.appendChild(el('span', 'sw-where', `(plays ${STEP_LABELS[clip.standIn].toLowerCase()} until it has a recording of its own)`));
  return row;
}

/* Change a ground's sound (back to the planned one forgets the change). */
async function setStep(id, sound) {
  if (!S.byId[id] || !STEP_SOUNDS.includes(sound)) return;
  if (sound === stepOf(id)) delete S.steps[id]; else S.steps[id] = sound;
  await S.store.put('misc', 'steps', { ...S.steps });
  toast(sound === stepOf(id) ? `${S.byId[id].name} sounds as planned again: ${STEP_LABELS[sound].toLowerCase()}.`
    : `${S.byId[id].name} now sounds like ${STEP_LABELS[sound].toLowerCase()}. Download for the game to give it to everyone.`);
}

/* A few steps of a ground's sound, a jog's pace apart -- one of its clip's
   steps at random each time, never the same twice running, with the same
   small changes of pitch and loudness the game gives every step. */
async function playStep(id) {
  const sound = stepFor(id);
  if (!sound) return null;
  const A = S.sound;
  if (!A.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('this browser cannot play sounds');
    A.ctx = new AC();
  }
  if (A.ctx.state !== 'running') { try { await A.ctx.resume(); } catch (e) { /* plays when it can */ } }
  if (!A.clips) {
    const r = await fetch('/sfx/footstep/clips.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('the footstep sounds are not on this site');
    A.clips = (await r.json()).clips;
  }
  const clip = A.clips[sound];
  if (!clip) throw new Error(`no recording for ${sound}`);
  let buf = A.bufs.get(clip.url);
  if (!buf) {
    const r = await fetch(clip.url);
    if (!r.ok) throw new Error(`${clip.url} is missing`);
    const data = await r.arrayBuffer();
    buf = await new Promise((res, rej) => A.ctx.decodeAudioData(data, res, rej));
    A.bufs.set(clip.url, buf);
  }
  const n = clip.steps.length, picked = [];
  const t0 = A.ctx.currentTime + 0.05;
  for (let i = 0; i < WALK_STEPS; i++) {
    let k = Math.floor(Math.random() * n);
    if (n > 1 && picked.length && k === picked[picked.length - 1]) k = (k + 1) % n;
    picked.push(k);
    const [off, dur] = clip.steps[k];
    const src = A.ctx.createBufferSource(), g = A.ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = 1.06 + (Math.random() - 0.5) * 0.1;
    g.gain.value = WALK_VOL * (0.9 + Math.random() * 0.2);
    src.connect(g); g.connect(A.ctx.destination);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) { /* gone */ } };
    src.start(t0 + i * WALK_GAP, off, dur);
  }
  A.playing++;
  A.last = { id, sound, clip: clip.url, steps: picked, at: Date.now() };
  return A.last;
}

/* v2.3.2947: a swatch's EDGE PIECES -- its third, optional picture: the
   prompt, the picture, and where on the Wheel this ground lies over others */
function edgeBlock(e) {
  const k = kv(e.id, EDGE), ed = S.edges[e.id], over = S.over[e.id] || [];
  const wrap = el('div', 'edge');
  wrap.dataset.edge = e.id;
  wrap.appendChild(el('div', 'lbl', 'Edge pieces (optional)'));
  const names = over.slice(0, 3).map((o) => S.byId[o.lo].name);
  wrap.appendChild(el('div', 'sw-where', over.length
    ? `It lies over ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]}${over.length > 3 ? ` (and ${over.length - 3} more)` : ''}. The game scatters its loose pieces along those edges.`
    : 'The game scatters its loose pieces where it lies over another ground.'));
  const raw = S.raw.get(k);
  if (raw && raw.brief && raw.brief !== e.brief) {
    const note = el('div', 'sw-stale', 'Made for an older version of this ground. Make them again with the prompt below.');
    note.dataset.stale = k;
    wrap.appendChild(note);
  }
  const det = el('details');
  det.appendChild(el('summary', null, 'The edge pieces prompt'));
  const ta = el('textarea');
  ta.readOnly = true; ta.value = edgePromptFor(e); ta.dataset.edgePrompt = e.id;
  det.appendChild(ta);
  const copyBtn = el('button', null, 'Copy prompt');
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ta.value); toast("Copied. Send it in this swatch's own chat, or attach the style key and the swatch."); }
    catch (err) { ta.select(); toast('Select the prompt and copy it.'); }
  });
  const r0 = el('div', 'row'); r0.appendChild(copyBtn); det.appendChild(r0);
  wrap.appendChild(det);
  const row = el('div', 'edge-row');
  const cv = el('canvas'); cv.dataset.thumb = k;
  drawEdgeThumb(cv, ed);
  row.appendChild(cv);
  const right = el('div');
  right.appendChild(el('div', 'sw-where', ed ? `${ed.pieces} piece${ed.pieces === 1 ? '' : 's'} found.` : 'Not made yet.'));
  if (ed && !ed.pieces) right.appendChild(el('div', 'edge-bad', 'No separate pieces found. The background must be one flat magenta, and the pieces must not touch each other or the picture\'s edge.'));
  const btns = el('div', 'row');
  const lab = el('label', 'btn', S.prep.has(k) ? 'Replace…' : 'Add picture');
  const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.dataset.file = k;
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    inp.value = '';
    if (!f) return;
    try {
      await busy('Cutting out the pieces and moving them onto the colours…', () => addPicture(e.id, EDGE, f, f.name));
      refreshAll();
      showEdge(e.id);
      const n = S.edges[e.id] ? S.edges[e.id].pieces : 0;
      toast(n ? `${e.name}: ${n} edge pieces are in. The preview shows an edge.` : `${e.name}: no separate pieces found in that picture.`, !n);
    } catch (err) { toast(`That picture could not be read: ${err.message || err}`, true); }
  });
  lab.appendChild(inp);
  btns.appendChild(lab);
  if (S.prep.has(k)) {
    const rm = el('button', 'danger', 'Remove');
    rm.dataset.remove = k;
    rm.addEventListener('click', async () => { await busy('Removing…', () => removePicture(e.id, EDGE)); refreshAll(); });
    btns.appendChild(rm);
  }
  right.appendChild(btns);
  if (over.length) {
    const see = el('button', null, 'See an edge on the map');
    see.addEventListener('click', () => { showEdge(e.id); $('preview').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    const r2 = el('div', 'row'); r2.appendChild(see); right.appendChild(r2);
  }
  row.appendChild(right);
  wrap.appendChild(row);
  return wrap;
}
/* the pieces on a dark ground, one copy (an empty slot stays one pixel) */
function drawEdgeThumb(cv, ed) {
  const n = ed ? THUMB : 1;
  cv.width = n; cv.height = n;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#0c1216'; g.fillRect(0, 0, n, n);
  if (ed) g.drawImage(ed.thumb, 0, 0, THUMB, THUMB);
}
/* the preview on the longest edge where this ground lies over another */
function showEdge(id) {
  const o = (S.over[id] || [])[0];
  if (!o) { const sp = spotFor(id); return setSpot(sp.x, sp.y, `${S.byId[id].name}, on the map`); }
  return setSpot(o.at.x, o.at.y, `${S.byId[id].name} over ${S.byId[o.lo].name}`);
}

/* ── v2.3.2951: the blends ── */

const blendName = (key) => { const p = blendPair(key); return p && S.byId[p[0]] && S.byId[p[1]] ? `${S.byId[p[0]].name} and ${S.byId[p[1]].name}` : key; };
/* what a blend was made from: its two grounds' briefs, so rewriting either
   marks it to make again, as a swatch's own brief does */
const blendBriefOf = (key) => { const p = blendPair(key); return p && S.byId[p[0]] && S.byId[p[1]] ? `${S.byId[p[0]].brief} + ${S.byId[p[1]].brief}` : ''; };
/* every pair of alike grounds that meet on the Wheel: the town's first (the
   square, Main Street and the yards), then the longest meetings */
function blendPairsOf(contacts) {
  const hub = (id) => !!(S.byId[id] && S.byId[id].group === 'hub');
  return contacts.filter((c) => c.recipe && c.recipe.mix).map((c) => {
    const key = blendKey(c.a, c.b), [a, b] = blendPair(key);
    return { key, a, b, n: c.n, at: c.at, town: hub(a) && hub(b) };
  }).sort((p, q) => (q.town - p.town) || (q.n - p.n) || (p.key < q.key ? -1 : 1));
}
/* the preview where a pair meets (nearest the middle of the Wheel) */
function showBlend(key) {
  const p = S.blendPairs.find((q) => q.key === key);
  return p ? setSpot(p.at.x, p.at.y, `Where ${blendName(key)} meet`) : null;
}
/* The two grounds' pictures, to attach in the blend's chat: on a phone one
   Share (its sheet can save both to Photos), elsewhere both downloaded */
function pairButton(A, B) {
  const files = [A, B].map((e) => {
    const t = S.tiles[e.id], v = t && (t.byVer.A || t.byVer.B);
    return v && typeof File !== 'undefined' ? new File([v.png], `brotown-${e.id}.png`, { type: 'image/png' }) : null;
  });
  if (files.some((f) => !f)) return null;
  const canShare = !!(navigator.canShare && navigator.canShare({ files }));
  const b = el('button', null, canShare ? 'Share the two pictures…' : 'Save the two pictures');
  b.dataset.pair = blendKey(A.id, B.id);
  b.addEventListener('click', () => {
    if (canShare) { navigator.share({ files }).catch(() => {}); return; }
    for (const f of files) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f); a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  });
  return b;
}
function renderBlends() {
  if (!BLENDS_ON) return;
  const list = $('blend-list');
  const wasOpen = !!($('blend-rest') && $('blend-rest').open);
  list.textContent = '';
  const town = S.blendPairs.filter((p) => p.town), rest = S.blendPairs.filter((p) => !p.town);
  list.appendChild(el('h3', null, 'Brotown'));
  for (const p of town) list.appendChild(blendBlock(p));
  const det = el('details');
  det.id = 'blend-rest';
  det.appendChild(el('summary', null, `The other ${rest.length} pairs, the longest meeting first`));
  for (const p of rest) det.appendChild(blendBlock(p));
  /* (open when one of them is made, so it is never out of sight) */
  det.open = wasOpen || rest.some((p) => S.blends[p.key]);
  list.appendChild(det);
  const made = S.blendPairs.filter((p) => S.blends[p.key]).length;
  $('blend-chip').textContent = made ? `${made} of ${S.blendPairs.length} made` : 'optional';
  $('blend-chip').className = made ? 'chip ok' : 'chip';
}
function blendBlock(p) {
  const k = kv(p.key, BLEND), A = S.byId[p.a], B = S.byId[p.b], t = S.blends[p.key];
  const box = el('div', 'sw blend');
  box.id = `bl-${p.key}`;
  box.dataset.blend = p.key;
  const head = el('div', 'sw-head');
  const name = el('span', 'sw-name', `${A.name} and ${B.name}`);
  const chip = el('span', t ? 'chip ok' : 'chip', t ? 'made' : 'not made');
  chip.dataset.blendChip = p.key;
  name.appendChild(chip);
  head.appendChild(name);
  box.appendChild(head);
  box.appendChild(el('div', 'sw-where', `They meet along ${p.n} map square${p.n === 1 ? '' : 's'} of edge.`));
  const missing = [A, B].filter((e) => !S.tiles[e.id]);
  if (missing.length) box.appendChild(el('div', 'sw-where', `Make ${missing.map((e) => e.name).join(' and ')} first: the prompt needs both pictures.`));
  /* made from an older prompt, or before one of its grounds was made again */
  const raw = S.raw.get(k);
  if (raw && t) {
    const rewritten = !!raw.brief && raw.brief !== blendBriefOf(p.key);
    const newer = [A, B].filter((e) => VERS.some((v) => { const r = S.raw.get(kv(e.id, v)); return !!(r && r.at && raw.at && r.at > raw.at); }));
    if (rewritten || newer.length) {
      const note = el('div', 'sw-stale', rewritten
        ? 'Made from an older prompt: one of its grounds was rewritten since. Make it again with the prompt below.'
        : `${newer.map((e) => e.name).join(' and ')} ${newer.length > 1 ? 'were' : 'was'} made again after this blend. Make the blend again from the new picture${newer.length > 1 ? 's' : ''} for the best match.`);
      note.dataset.stale = k;
      box.appendChild(note);
    }
  }
  const det = el('details');
  det.appendChild(el('summary', null, 'The blend prompt'));
  const ta = el('textarea');
  ta.readOnly = true; ta.value = blendPromptFor(A, B); ta.dataset.blendPrompt = p.key;
  det.appendChild(ta);
  const copyBtn = el('button', null, 'Copy prompt');
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ta.value); toast(`Prompt copied. Attach the pictures of ${A.name} and ${B.name}.`); }
    catch (err) { ta.select(); toast('Select the prompt and copy it.'); }
  });
  const r0 = el('div', 'row'); r0.appendChild(copyBtn);
  const pb = pairButton(A, B);
  if (pb) r0.appendChild(pb);
  det.appendChild(r0);
  box.appendChild(det);
  const row = el('div', 'edge-row');
  const cv = el('canvas'); cv.dataset.thumb = k;
  drawThumb(cv, t || null);
  row.appendChild(cv);
  const right = el('div');
  right.appendChild(el('div', 'sw-where', t ? 'Laid through the middle of the strip where they mix.' : 'Not made yet: they mix without one.'));
  const btns = el('div', 'row');
  const lab = el('label', 'btn', S.prep.has(k) ? 'Replace…' : 'Add picture');
  const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.dataset.file = k;
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    inp.value = '';
    if (!f) return;
    try {
      await busy('Making it seamless and moving it onto the colours…', () => addPicture(p.key, BLEND, f, f.name));
      refreshAll();
      await showBlend(p.key);
      toast(`The blend of ${A.name} and ${B.name} is in. The preview shows where they meet.`);
    } catch (err) { toast(`That picture could not be read: ${err.message || err}`, true); }
  });
  lab.appendChild(inp);
  btns.appendChild(lab);
  if (S.prep.has(k)) {
    const rm = el('button', 'danger', 'Remove');
    rm.dataset.remove = k;
    rm.addEventListener('click', async () => { await busy('Removing…', () => removePicture(p.key, BLEND)); refreshAll(); });
    btns.appendChild(rm);
  }
  right.appendChild(btns);
  const see = el('button', null, 'See where they meet');
  see.addEventListener('click', () => { showBlend(p.key); $('preview').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  const r2 = el('div', 'row'); r2.appendChild(see); right.appendChild(r2);
  row.appendChild(right);
  box.appendChild(row);
  return box;
}

function renderList() {
  const list = $('list');
  list.textContent = '';
  S.cards = Object.create(null);
  for (const [gid, title] of GROUPS()) {
    const items = S.cat.filter((e) => e.group === gid);
    if (!items.length) continue;
    const h = el('h3', null, title);
    h.id = `grp-${gid}`;
    list.appendChild(h);
    for (const e of items) {
      const box = el('div', 'sw');
      box.id = `sw-${e.id}`;
      S.cards[e.id] = box;
      list.appendChild(box);
      renderSwatch(e);
    }
  }
}

/* ═══ v2.3.2984: THE CONTENTS, AND A LINK THAT LANDS ON A CARD ═══
   Owner, twice: "I don't see anywhere to add water in the ground studio".
   The Water cards were there, third in the list -- ten screens down on a
   phone, under the page's cards about saving, the style key, the map and
   the preview.  So: every group by name at the top, each with how many of
   its swatches are made, the newest marked; and a link to a group or a
   card (…/tools/ground/#water, #sw-sea) lands on it, which the browser's
   own jump cannot do -- the list is made after the page has loaded. */
function renderJump() {
  const nav = $('jump');
  if (!nav) return;
  nav.textContent = '';
  nav.appendChild(el('span', 'mut', 'Jump to:'));
  for (const [gid, , short] of GROUPS()) {
    const items = S.cat.filter((e) => e.group === gid);
    if (!items.length) continue;
    /* (made: here, or in the game) */
    const made = items.filter((e) => S.tiles[e.id] || S.inGame[e.id]).length;
    const a = el('a', gid === NEW_GROUP ? 'new' : null, `${short} ${made}/${items.length}${gid === NEW_GROUP ? ' · new' : ''}`);
    a.href = `#grp-${gid}`;
    a.dataset.group = gid;
    nav.appendChild(a);
  }
}
function jumpToHash() {
  const h = decodeURIComponent((location.hash || '').slice(1));
  if (!h) return null;
  const t = document.getElementById(h) || document.getElementById(`grp-${h}`) || document.getElementById(`sw-${h}`);
  if (!t || !t.closest('#list')) return null;
  t.scrollIntoView({ block: 'start' });
  return t.id;
}

/* v2.3.2947: the numbers the "Where two grounds meet" card quotes */
function renderEdgeCounts() {
  const land = S.contacts.filter((c) => c.a !== 'water' && c.b !== 'water');
  $('pair-count').textContent = String(land.length);
  $('road-count').textContent = String(land.filter((c) => c.a === 'road' || c.b === 'road').length);
  const can = S.cat.filter(hasEdgePieces), made = can.filter((e) => S.edges[e.id]).length;
  $('edge-count').textContent = `${made} of ${can.length} made.`;
}

/* v2.3.4654: the saved pictures loadAll could not read, named, so the owner
   knows which to add again (empty when all read) */
function unreadableNote() {
  const u = S.unreadable || [];
  if (!u.length) return '';
  const names = u.map((k) => { const [id, v] = String(k).split('|'); return `${(S.byId[id] && S.byId[id].name) || id} (${v})`; });
  return ` ${u.length} saved picture${u.length > 1 ? 's' : ''} could not be read back and ${u.length > 1 ? 'were' : 'was'} skipped: ${names.join(', ')}. Add ${u.length > 1 ? 'them' : 'it'} again.`;
}

function renderCount() {
  renderJump();
  const made = S.cat.filter((e) => S.tiles[e.id]).length;
  const both = S.cat.filter((e) => S.prep.has(kv(e.id, 'A')) && S.prep.has(kv(e.id, 'B'))).length;
  $('count').textContent = `${made} of ${S.cat.length}`;
  $('count').className = made ? 'chip ok' : 'chip';
  const nb = BLENDS_ON ? S.blendPairs.filter((p) => S.blends[p.key]).length : 0;
  $('status').textContent = (made ? `${made} of ${S.cat.length} swatches made${both ? `, ${both} with a second version` : ''}${nb ? `, and ${nb} blend${nb > 1 ? 's' : ''}` : ''}.` : `${S.cat.length} swatches to make. Start with the commons, a road and one spoke's first stage.`) + unreadableNote();   /* v2.3.4654 */
  renderSaved();
}

/* v2.3.2946, owner: "I can't tell if the ground studio has saved what I put
   in earlier."  The answer, at the top of the page: what this browser has,
   by name, and when the last picture went in. */
function renderSaved() {
  const pieces = (id) => PIECES && S.edges[id];
  const names = S.cat.filter((e) => S.tiles[e.id] || pieces(e.id)).map((e) => {
    const vers = VERS.filter((v) => S.prep.has(kv(e.id, v)));
    const parts = [];
    if (vers.length > 1) parts.push('A and B');
    if (pieces(e.id)) parts.push(vers.length ? 'edge pieces' : 'edge pieces only');
    return parts.length ? `${e.name} (${parts.join(', ')})` : e.name;
  }).concat(S.blendPairs.filter((p) => BLENDS_ON && S.blends[p.key]).map((p) => `${blendName(p.key)} (blend)`));
  let last = 0;
  for (const r of S.raw.values()) if (r && r.at > last) last = r.at;
  const chip = $('saved-chip'), line = $('saved-line'), list = $('saved-list'), when = $('saved-when');
  chip.textContent = names.length ? `${names.length} saved` : 'none yet';
  chip.className = names.length ? 'chip ok' : 'chip';
  list.textContent = '';
  list.hidden = !names.length;
  when.hidden = !(names.length && last);
  /* v2.3.2984: and that the game has its own copy, whatever is here */
  const inGame = S.cat.filter((e) => S.inGame[e.id]).length;
  if (!names.length) {
    line.textContent = `Nothing is saved in this browser yet. If you made swatches before, they are in the other browser (see below).${inGame ? ` The game itself already has ${inGame} of the ${S.cat.length} (each card says which).` : ''}`;
    return;
  }
  line.textContent = `${names.length === 1 ? 'This swatch is' : `These ${names.length} swatches are`} saved here:`;
  /* a list, not a sentence: some names have "and" in them */
  for (const n of names) list.appendChild(el('li', null, n));
  if (last) when.textContent = `The last picture went in ${whenText(last)}.`;
}
function whenText(t) {
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `today at ${time}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `yesterday at ${time}`;
  return `on ${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time}`;
}

/* Ask the browser to keep this site's storage rather than clear it when
   space runs low (Safari can clear a site's storage).  Said on the page
   only when it agrees. */
async function keepStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    const kept = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    if (kept) { $('saved-keep').textContent = 'This browser has agreed to keep them, even when the phone is short of space.'; $('saved-keep').hidden = false; }
  } catch (e) { /* not offered here */ }
}

function renderPalette() {
  /* v2.3.2961: each swatch's own colours -- nothing shared to show or freeze */
  $('pal-own').hidden = !OWN; $('pal-shared').hidden = !!OWN;
  if (OWN) {
    $('pal-own-n').textContent = String(OWN);
    /* v2.3.7085: and a ground made again from now on keeps PAIR across its pair */
    $('pal-pair').hidden = !PAIR;
    $('pal-pair-n').textContent = String(PAIR);
    $('pal-chip').textContent = 'its own'; $('pal-chip').className = 'chip ok';
    return;
  }
  const box = $('pal');
  box.textContent = '';
  for (const c of S.palette || []) {
    const sw = el('span');
    sw.style.background = `rgb(${c[0]},${c[1]},${c[2]})`;
    box.appendChild(sw);
  }
  $('pal-n').textContent = String(PIXEL.palette);
  $('pal-chip').textContent = S.frozen ? 'frozen' : 'automatic';
  $('pal-chip').className = S.frozen ? 'chip ok' : 'chip';
  $('freeze').textContent = S.frozen ? 'Unfreeze' : 'Freeze these colours';
  $('freeze').disabled = !S.palette;
}

function renderKey() {
  const has = !!S.key;
  $('key-chip').textContent = has ? 'found' : 'not found';
  $('key-chip').className = has ? 'chip ok' : 'chip';
  $('key-none').hidden = has; $('key-has').hidden = !has;
  $('key-img').hidden = !has; $('key-save').hidden = !has;
  if (has) { $('key-img').src = S.key.url; $('key-save').href = S.key.url; $('key-save').download = `brotown-style-key.${S.key.ext}`; }
  const file = has && typeof File !== 'undefined' ? new File([S.key.blob], `brotown-style-key.${S.key.ext}`, { type: S.key.blob.type || mimeOf(S.key.ext) }) : null;
  $('key-share').hidden = !(file && navigator.canShare && navigator.canShare({ files: [file] }));
  $('key-share').onclick = () => navigator.share({ files: [file] }).catch(() => {});
}

function refreshAll() {
  for (const e of S.cat) renderSwatch(e);
  renderBlends();
  renderCount();
  renderEdgeCounts();
  renderMap();
  renderPalette();
  drawPreview(true);
}

/* ── save and restore ── */

/* What a zip carries: the manifest and every finished picture -- and, for
   the backup, every original as ChatGPT made it (`originals`).  v2.3.2957:
   `tilePng(tile, id, ver)` may give a picture's bytes another way (the game's
   zip saves them as palette numbers). */
async function exportFiles({ originals = true, tilePng = null } = {}) {
  const files = [];
  const enc = new TextEncoder();
  const made = [];
  const bytesOf = async (tile, id, ver) => (tilePng && (await tilePng(tile, id, ver))) || new Uint8Array(await tile.png.arrayBuffer());
  for (const e of S.cat) {
    const t = S.tiles[e.id], ed = S.edges[e.id];
    if (!t && !ed) continue;
    const vers = [];
    /* v2.3.2947: and its edge pieces, as version E */
    for (const ver of [...VERS, EDGE]) {
      const k = kv(e.id, ver);
      const raw = S.raw.get(k);
      if (!raw || !S.prep.has(k)) continue;
      const tile = ver === EDGE ? ed : t && t.byVer[ver];
      if (!tile) continue;
      vers.push(ver);
      files.push({ name: `ground/${e.id}-${ver}.png`, data: await bytesOf(tile, e.id, ver) });
      if (originals) files.push({ name: `originals/${e.id}-${ver}.${extOf(raw.name, raw.blob.type)}`, data: new Uint8Array(await raw.blob.arrayBuffer()) });
    }
    /* v2.3.2944: and the brief the pictures were made from (null when they
       predate the record), so a restore still knows which to make again */
    const from = vers.map((v) => S.raw.get(kv(e.id, v))).find((r) => r && r.brief);
    /* v2.3.7085: and which versions are cut with their pair (A SHARED
       PALETTE), so a restore cuts them the same */
    const pairCut = vers.filter((v) => VERS.includes(v) && isPairCut(S.raw.get(kv(e.id, v))));
    /* v2.3.7093: and a B made from A, so a restore makes it from A again */
    const fromA = vers.filter((v) => v === 'B' && isFromA(S.raw.get(kv(e.id, v))));
    if (vers.length) made.push({ id: e.id, name: e.name, group: e.group, versions: vers, brief: e.brief, madeFrom: from ? from.brief : null, ...(pairCut.length ? { pairCut } : {}), ...(fromA.length ? { fromA } : {}) });
  }
  /* v2.3.2951: and the blends, as ground/<pair key>-M.png */
  const blends = [];
  for (const p of S.blendPairs) {
    const k = kv(p.key, BLEND), raw = S.raw.get(k), t = S.blends[p.key];
    if (!raw || !S.prep.has(k) || !t) continue;
    files.push({ name: `ground/${p.key}-${BLEND}.png`, data: await bytesOf(t, p.key, BLEND) });
    if (originals) files.push({ name: `originals/${p.key}-${BLEND}.${extOf(raw.name, raw.blob.type)}`, data: new Uint8Array(await raw.blob.arrayBuffer()) });
    blends.push({ key: p.key, a: p.a, b: p.b, madeFrom: raw.brief || null });
  }
  const manifest = {
    tool: 'brotown-ground-studio', version: 1, made: new Date().toISOString(),
    plan: { id: S.plan.id, version: S.plan.version },
    tile: TILE, gamePxPerArtPx: GPA, tileGamePx: TILE * GPA, palette: S.palette, frozen: S.frozen,
    /* v2.3.2961: each swatch on this many colours of its own (palette null) */
    ownColours: OWN || null,
    /* v2.3.7085: a ground's A and B made from now on share this many (A SHARED PALETTE) */
    groundPairColours: PAIR || null,
    swatches: made, blends,
    /* v2.3.2968: the footstep sounds changed here, { id: sound } -- the
       game's worker plays them (world/core/footsteps.js) */
    steps: { ...S.steps },
  };
  return { files, manifest, enc };
}

async function exportZip() {
  const { files, manifest, enc } = await exportFiles();
  files.unshift({ name: 'manifest.json', data: enc.encode(JSON.stringify(manifest, null, 1)) });
  return zipStore(files);
}

/* ═══ v2.3.2957: DOWNLOAD FOR THE GAME ═══
   The owner, 2026-10-01, every swatch made: "It's 279mb in the zip file.
   Isn't that way too much for GitHub? And the game in general?"  Nearly all
   of it is the originals as ChatGPT made them (about 3 MB each), which the
   game never reads -- they are the backup, there to make the tiles again --
   and GitHub's website takes files of up to 25 MB.  So this packs only what
   the game's worker reads, the manifest and each finished picture, every one
   saved as palette numbers (world/core/png8.js: about half the bytes, the
   same pixels), in as many zips as keep each under GAME_PART, every zip
   with the whole manifest -- a session unpacks them all into
   public/world/ground/.  Edge pieces keep their see-through PNG. */
const GAME_PART = 24e6;
/* (`limit`: the tests ask for small parts, to see the split) */
async function exportGameZips(limit = GAME_PART) {
  const tilePng = async (tile, id, ver) => {
    if (ver === EDGE) return null;
    const px = await pixelsOf(id, ver);
    return px ? encodePalettePng(px.data, px.w, px.h) : null;
  };
  const { files, manifest, enc } = await exportFiles({ originals: false, tilePng });
  /* the parts: pictures in catalog order, a new zip whenever the next would
     pass GAME_PART (with room for the manifest and the zip's own records) */
  const head = (n, of) => enc.encode(JSON.stringify({ ...manifest, forGame: true, part: n, parts: of }, null, 1));
  const room = limit - head(99, 99).length - 4096;
  const groups = [[]];
  let size = 0;
  for (const f of files) {
    const cost = f.data.length + 2 * f.name.length + 80;
    if (size + cost > room && groups[groups.length - 1].length) { groups.push([]); size = 0; }
    groups[groups.length - 1].push(f);
    size += cost;
  }
  return groups.map((g, i) => ({ part: i + 1, parts: groups.length, bytes: zipStore([{ name: 'manifest.json', data: head(i + 1, groups.length) }, ...g]) }));
}

async function restoreZip(bytes) {
  const entries = await unzip(bytes);
  const byName = new Map(entries.map((f) => [f.name, f]));
  const mf = byName.get('manifest.json');
  const manifest = mf ? JSON.parse(new TextDecoder().decode(mf.data)) : null;
  let n = 0;
  /* v2.3.2944: the brief each swatch was made from, as the zip recorded it */
  const briefOf = Object.create(null);
  for (const sw of (manifest && manifest.swatches) || []) {
    if (!sw || !sw.id) continue;
    /* a zip from before v2.3.2944 has only `brief`: the one current when it
       was downloaded, which is what its pictures were made from */
    const from = 'madeFrom' in sw ? sw.madeFrom : sw.brief;
    if (typeof from === 'string') briefOf[sw.id] = from;
  }
  /* v2.3.2951: and each blend's */
  for (const b of (manifest && manifest.blends) || []) if (b && typeof b.key === 'string' && typeof b.madeFrom === 'string') briefOf[b.key] = b.madeFrom;
  /* v2.3.7085: the versions the zip's Studio cut with their pair (a zip from
     before has none: its pictures come back on their own colours, as made) */
  const pairCutOf = new Set();
  for (const sw of (manifest && manifest.swatches) || []) {
    if (sw && typeof sw.id === 'string' && Array.isArray(sw.pairCut)) for (const v of sw.pairCut) if (VERS.includes(v)) pairCutOf.add(kv(sw.id, v));
  }
  /* v2.3.7093: the Bs the zip's Studio made from A: made from A here too */
  const fromAOf = new Set();
  for (const sw of (manifest && manifest.swatches) || []) if (sw && typeof sw.id === 'string' && Array.isArray(sw.fromA) && sw.fromA.includes('B') && S.byId[sw.id]) fromAOf.add(sw.id);
  for (const f of entries) {
    const m = /^originals\/(.+)-([ABEM])\.([a-z0-9]+)$/i.exec(f.name);
    /* a swatch's A, B or E; a pair of alike grounds' blend (M) */
    if (!m || (m[2].toUpperCase() === BLEND ? !isBlendId(m[1]) : !S.byId[m[1]])) continue;
    if (m[2].toUpperCase() === 'B' && fromAOf.has(m[1])) continue;   /* v2.3.7093: made from A below */
    const blob = new Blob([f.data], { type: mimeOf(m[3].toLowerCase()) });
    const k = kv(m[1], m[2].toUpperCase());
    const kept = await keepPrep(await prepareFor(m[2].toUpperCase(), blob));
    const brief = briefOf[m[1]] || null, at = Date.now();
    const cut = PAIR && pairCutOf.has(k) ? PAIR_MARK : null;   /* v2.3.7085 */
    S.raw.set(k, { blob, name: f.name.split('/').pop(), brief, at, cut });
    S.prep.set(k, kept);
    await S.store.put('raw', k, { blob, name: f.name.split('/').pop(), type: blob.type, brief, at, cut });
    await S.store.put('prep', k, kept.png);
    n++;
  }
  for (const id of fromAOf) if (S.prep.has(kv(id, 'A'))) { await makeSecondVersion(id, false); n++; }   /* v2.3.7093 */
  if (manifest && manifest.frozen && manifest.palette && !OWN) { S.palette = manifest.palette; S.frozen = true; }
  else { S.frozen = false; rebuildPalette(); }
  /* v2.3.2968: and the footstep sounds changed when it was made (a zip from
     before carries none, and changes nothing) */
  if (manifest && manifest.steps) {
    S.steps = cleanSteps(manifest.steps, (id) => !!S.byId[id]);
    await S.store.put('misc', 'steps', { ...S.steps });
  }
  await savePalette();
  await finalizeAll();
  return n;
}

function wireSave() {
  $('export').addEventListener('click', async () => {
    const bytes = await busy('Packing the zip…', exportZip);
    const d = new Date(), p = (x) => String(x).padStart(2, '0');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
    a.download = `brotown-ground-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('Downloaded. Keep it safe as your backup (iCloud or Google Drive).');
  });
  /* v2.3.2957: the small zip(s) for GitHub, each a link of its own -- a phone
     saves one download per tap, so every part is a tap */
  $('export-game').addEventListener('click', async () => {
    const zips = await busy('Packing the game\'s zip…', () => exportGameZips());
    const d = new Date(), p = (x) => String(x).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
    const box = $('game-parts');
    for (const a of box.querySelectorAll('a')) URL.revokeObjectURL(a.href);
    box.textContent = '';
    for (const z of zips) {
      const a = el('a', 'btn brass', `Save part ${z.part} of ${z.parts} (${(z.bytes.length / 1e6).toFixed(1)} MB)`);
      a.href = URL.createObjectURL(new Blob([z.bytes], { type: 'application/zip' }));
      a.download = `brotown-ground-game-${stamp}-part${z.part}of${z.parts}.zip`;
      a.dataset.part = String(z.part);
      box.appendChild(a);
    }
    box.hidden = false;
    toast(zips.length > 1 ? `Ready in ${zips.length} parts: tap each to save it, then upload them all to GitHub.` : 'Ready: tap it to save it, then upload it to GitHub.');
  });
  $('restore').addEventListener('change', async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const n = await busy('Restoring…', async () => restoreZip(new Uint8Array(await f.arrayBuffer())));
      refreshAll();
      toast(`Restored ${n} picture${n === 1 ? '' : 's'}.`);
    } catch (err) { toast(`That zip could not be restored: ${err.message || err}`, true); }
  });
  $('freeze').addEventListener('click', async () => {
    S.frozen = !S.frozen;
    if (!S.frozen && rebuildPalette()) await busy('Redoing the colours…', finalizeAll);
    await savePalette();
    refreshAll();
    toast(S.frozen ? 'Colours frozen: new swatches are moved onto exactly these.' : 'Colours are automatic again.');
  });
}

/* ── start ── */

async function start() {
  /* v2.3.2948: the edge pieces' step and paragraphs, only if they are on */
  for (const n of document.querySelectorAll('[data-pieces]')) n.hidden = !PIECES;
  /* v2.3.2955: and the blends' */
  for (const n of document.querySelectorAll('[data-blends]')) n.hidden = !BLENDS_ON;
  await nextFrame();
  S.g = gridInfo(S.plan);
  S.bp = buildBlueprint(S.plan);
  S.mm = materialMap(S.plan, S.bp);
  S.cat = groundCatalog(S.plan);
  for (const e of S.cat) S.byId[e.id] = e;
  /* v2.3.2947: every pair of grounds that touch, and what each lies over */
  S.contacts = groundContacts(S.plan, S.bp, S.mm);
  for (const c of S.contacts) {
    if (!c.recipe || c.recipe.even) continue;
    (S.over[c.recipe.up] = S.over[c.recipe.up] || []).push({ lo: c.recipe.lo, n: c.n, at: c.at });
  }
  /* v2.3.2951: every pair of alike grounds that meet, for their blends */
  S.blendPairs = blendPairsOf(S.contacts);
  S.store = await openStore(DB, STORES);
  keepStorage();
  await loadStyleKey();
  /* v2.3.2984: which swatches the game itself already has.  The owner's sea
     and shallows went in from chat ("Is this what you need for water?"):
     their cards here would have said "not made" beside a picture the game
     was already laying, and sent them to make it again. */
  /* v2.3.7085: read BEFORE the swatches are cut, so a version made again
     here is cut against the game's other one (A SHARED PALETTE) */
  try {
    const r = await fetch('/world/ground/manifest.json', { cache: 'no-cache' });
    if (r.ok) {
      const man = await r.json();
      S.gameMade = typeof man.made === 'string' ? man.made : null;
      for (const sw of man.swatches || []) {
        const v = sw && S.byId[sw.id] ? (sw.versions || []).filter((q) => VERS.includes(q)) : [];
        if (v.length) S.inGame[sw.id] = v;
      }
    }
  } catch (e) { /* the cards say less */ }
  $('status').textContent = 'Loading your swatches…';
  await loadAll();
  /* v2.3.2968: the footstep clips' table (tiny), so each card can say which
     sounds still play another's recording */
  try { const r = await fetch('/sfx/footstep/clips.json', { cache: 'no-cache' }); if (r.ok) S.sound.clips = (await r.json()).clips; } catch (e) { /* the cards say less */ }
  try { S.sprites = await loadSprites(); } catch (e) { S.sprites = null; }
  S.spots = spots();
  renderEdgeCounts();
  const sel = $('spot');
  let group = null, og = null;
  S.spots.forEach((sp, i) => {
    if (sp.group !== group) { group = sp.group; og = el('optgroup'); og.label = group; sel.appendChild(og); }
    const o = el('option', null, sp.name); o.value = String(i); og.appendChild(o);
  });
  renderKey();
  renderList();
  renderBlends();
  renderCount();
  renderMap();
  renderPalette();
  wirePreview();
  wireMap();
  wireSave();
  /* v2.3.2984: a link to a group or a card lands on it -- now, and again
     once the preview is laid, if nobody has scrolled since (the cards above
     the list can still be settling their height) */
  const jumped = jumpToHash(), atY = window.scrollY;
  window.addEventListener('hashchange', jumpToHash);
  const first = S.spots[1];
  sel.value = '1';
  await setSpot(first.x, first.y, first.name);
  if (jumped && Math.abs(window.scrollY - atY) < 2) jumpToHash();
}

S.ready = start().catch((e) => { $('status').textContent = `Something went wrong: ${e.message || e}`; throw e; });

window.__ground = {
  S, pieces: PIECES, blends: BLENDS_ON,
  api: { addPicture, removePicture, makeSecondVersion, exportZip, exportGameZips, restoreZip, setSpot, spotFor, drawPreview, promptFor, edgePromptFor, pixelsOf, showEdge, blendPromptFor, showBlend, blendKey,
    stepFor, setStep, playStep },
};
