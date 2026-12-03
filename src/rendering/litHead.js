/* ═══ v2.3.7126 (card LIT, PR 24): THE TOWNSFOLK'S HEADS, LIT AS THE PORTRAITS ARE ═══
 *
 * LIT 8 (v2.3.6967) lit every picture of a character the portrait compositor
 * makes (litPortrait.js), and left the townsfolk's heads flat: they are
 * shipped pictures in the talking windows (NpcDialogue.jsx, the shopkeeper's,
 * Ace's, the quest's done card), DOM <img>s of /sprites/npc/<name>-head.webp,
 * never drawn by the compositor.  So beside his lit head the Mayor talked to
 * you flat.
 *
 * WHAT.  The same light, by the same functions (litPortrait.js: the sun from
 * the upper left, its bands, the bake's shape for a character), put on the
 * head's own pixels once its window asks for it, and handed back as a picture
 * of its own (a blob address) the <img> shows instead.
 *
 * THE BACKGROUND.  The heads are cards: the figure on a flat colour (the
 * Hemi Bros portrait's, 192 x 192, opaque), so the silhouette the shape is made
 * from is not the picture's alpha.  The card's colour (its top-left corner),
 * where it is joined to the picture's edge, is read as see-through for the
 * shape and is never lit (`keyBackground`); the storekeeper's head, already
 * see-through, keeps its own alpha.
 *
 * THE GRID.  The shape's cells are the art's own pixels (the compositor's
 * rule): the heads are 32 art pixels drawn 6 to a pixel, the storekeeper's a
 * painting (96 px).  The size of an art pixel is read from the picture (the
 * most common run of one colour along its rows, `artPixelOf`), a painting's
 * being a 32nd of its width.
 *
 * COST.  Nothing at load (the heads are warmed in the HTTP cache behind the
 * loading screen and their decoded copies let go: npcSprites.js, `?npcheads`):
 * a window that opens reads its head (a 192 px canvas, a few ms in one go: the
 * picture is a sixth of LIT 8's 768 figure, whose five steps took 5.3 ms in
 * all), and a few lit heads are kept (HEAD_CAP), their blob addresses let go
 * as they fall out.  Until the lit head is made the window shows nothing in
 * its place for at most HEAD_WAIT_MS (never the flat head and then the lit
 * one), then the flat head.
 *
 * OFF.  `?litportrait=0` (the portraits' own, LIT 8's) and `?lit=0`: the head
 * as before, not a pixel read.
 *
 * Probe: window.__btLitHead().
 */
import { litPortraitOn, lightPortrait } from './litPortrait.js';

/** how many lit heads are kept (a talking window's head and its neighbours) */
export const HEAD_CAP = 6;
/** how long a window waits for its lit head before it shows the flat one */
export const HEAD_WAIT_MS = 400;

/** The art's own pixel, in the picture's pixels: the most common run of one
 *  colour along its rows (every third row), at least 1; a painting (runs of
 *  1) a 32nd of its width.  Pure. */
export function artPixelOf(data, W, H) {
  const runs = new Map();
  for (let y = 0; y < H; y += 3) {
    let r = 1;
    for (let x = 1; x < W; x++) {
      const i = (y * W + x) * 4, j = i - 4;
      if (data[i] === data[j] && data[i + 1] === data[j + 1] && data[i + 2] === data[j + 2] && data[i + 3] === data[j + 3]) r++;
      else { runs.set(r, (runs.get(r) || 0) + 1); r = 1; }
    }
  }
  let best = 1, n = -1;
  for (const [r, c] of runs) if (c > n || (c === n && r < best)) { best = r; n = c; }
  return best > 1 ? best : Math.max(1, Math.round(W / 32));
}

/** The card's background, read as see-through: every opaque pixel of the
 *  top-left corner's colour joined to the picture's edge has its alpha set to
 *  0 (a list of them kept, to put back).  A picture already see-through at
 *  that corner: nothing.  Pure; returns the pixels' indices keyed. */
export function keyBackground(data, W, H) {
  if (!(data[3] === 255)) return new Int32Array(0);
  const r = data[0], g = data[1], b = data[2];
  const seen = new Uint8Array(W * H);
  const stack = [];
  const is = (p) => { const i = p * 4; return data[i + 3] === 255 && data[i] === r && data[i + 1] === g && data[i + 2] === b; };
  for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
  for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
  const keyed = [];
  while (stack.length) {
    const p = stack.pop();
    if (seen[p] || !is(p)) continue;
    seen[p] = 1;
    keyed.push(p);
    const x = p % W, y = (p - x) / W;
    if (x > 0) stack.push(p - 1);
    if (x < W - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - W);
    if (y < H - 1) stack.push(p + W);
  }
  for (const p of keyed) data[p * 4 + 3] = 0;
  return Int32Array.from(keyed);
}

/** A head's pixels lit in place: the background keyed out for the shape and
 *  put back unlit, the figure lit by the portraits' light.  Pure (node runs
 *  it: lit-head.test).  { changed, P, keyed }. */
export function lightHeadPixels(data, W, H, stats) {
  const P = artPixelOf(data, W, H);
  const keyed = keyBackground(data, W, H);
  const changed = lightPortrait(data, W, H, P, stats);
  for (let k = 0; k < keyed.length; k++) data[keyed[k] * 4 + 3] = 255;
  return { changed, P, keyed: keyed.length };
}

/* ── in the page ── */
const _cache = new Map();   /* the head's address -> Promise<the lit picture's blob address | null> */
const _stats = { made: 0, failed: 0, kept: 0, letGo: 0, worstMs: 0, last: null };
function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = url;
  });
}
async function make(url) {
  const im = await loadImage(url);
  const W = im.naturalWidth, H = im.naturalHeight;
  if (!W || !H) return null;
  const t0 = performance.now();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const img = g.getImageData(0, 0, W, H);
  const info = {};
  const r = lightHeadPixels(img.data, W, H, info);
  g.putImageData(img, 0, 0);
  const ms = performance.now() - t0;
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  cv.width = 0; cv.height = 0;   /* the canvas let go: the picture lives as the blob */
  if (!blob) return null;
  _stats.made++;
  if (ms > _stats.worstMs) _stats.worstMs = +ms.toFixed(2);
  _stats.last = { url, W, H, P: r.P, keyed: r.keyed, changed: r.changed, ms: +ms.toFixed(2), R: info.R };
  return URL.createObjectURL(blob);
}
/** The lit picture's address for a townsperson's head (a promise), or null
 *  where the portraits are flat (`?litportrait=0`, `?lit=0`) or the head
 *  cannot be read.  Kept for the next HEAD_CAP - 1 asked. */
export function litHeadUrl(url) {
  if (!url || typeof document === 'undefined' || !litPortraitOn()) return Promise.resolve(null);
  let p = _cache.get(url);
  if (p) { _cache.delete(url); _cache.set(url, p); return p; }   /* the newest, last to go */
  p = make(url).catch(() => { _stats.failed++; return null; });
  _cache.set(url, p);
  while (_cache.size > HEAD_CAP) {
    const [old, op] = _cache.entries().next().value;
    _cache.delete(old);
    _stats.letGo++;
    op.then((u) => { if (u) URL.revokeObjectURL(u); });
  }
  _stats.kept = _cache.size;
  return p;
}
/** Whether a head is lit here at all (a window hides its head while it waits only then). */
export function litHeadsOn() { return litPortraitOn(); }

if (typeof window !== 'undefined') {
  window.__btLitHead = () => ({ on: litPortraitOn(), ..._stats, kept: _cache.size });
}
