/* ═══ v2.3.6973: THE ARROW AND THE BOX TRAP, LIT -- THE PROBE (card LIT, PR 14) ═══
 *
 * QA only (mp-litlook world, world-off): window.__btLitPieces(opts).  The
 * pine arrow and the box trap as colour numbers with their shape under them
 * (p256.js `lit-pieces`), the white-hot special's frames read from the
 * arrow's numbers (hotArrowFx.js), and:
 *   `{ cut: true }`  a missed trap's break cut once from its picture
 *                    (trapFx.js trapCutQa): how many pieces;
 *   `{ ab: true }`   each drawn twice in the same instant, by the sun and
 *                    with no light, off screen (as zoneTextures.js
 *                    __btLitStripAB): pixels changed, and the lit picture's
 *                    brightness against the flat one on its upper-left half
 *                    and its lower-right (the sun at the upper left);
 *                    `picture`: lit | flat on grey, a PNG's data URL.
 * Nothing is kept; the next frame puts the hour's light back.  Read only
 * when a test asks.  effectsRenderer.js hands over the two textures
 * (setLitPieces), so this stays out of the big file.
 */
import { Sprite } from 'pixi.js';
import { paletteRendererOf } from './paletteTex.js';
import { litQaSun } from './litShape.js';
import { hotArrowReady, hotArrowArt } from './hotArrowFx.js';
import { trapCutQa } from './trapFx.js';

let _arrow = null, _trap = null;
/** the two textures' getters (effectsRenderer.js, as it loads them) */
export function setLitPieces(arrow, trap) { _arrow = arrow; _trap = trap; }

function one(t) {
  const src = t && t.source, pal = src && src._btPal;
  return { in: !!src, numbers: !!pal, shaped: !!(pal && pal.shapeRows) };
}

function ab(R, t, picture) {
  const spr = new Sprite(t);
  let a = null, b = null;
  try { litQaSun(1); a = R.extract.pixels({ target: spr, resolution: 1 }); litQaSun(0); b = R.extract.pixels({ target: spr, resolution: 1 }); } catch (e) { a = b = null; } finally { litQaSun(1); spr.destroy(); }
  if (!a || !b) return null;
  const W = a.width, H = a.height, pa = a.pixels, pb = b.pixels;
  let n = 0, changed = 0, ua = 0, ub = 0, da = 0, db = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (pb[i + 3] < 128) continue;
    n++;
    const va = pa[i] + pa[i + 1] + pa[i + 2], vb = pb[i] + pb[i + 1] + pb[i + 2];
    if (va !== vb) changed++;
    if (x / W + y / H < 1) { ua += va; ub += vb; } else { da += va; db += vb; }
  }
  const r = { w: W, h: H, solid: n, changed, upperLeft: +(ua / Math.max(1, ub)).toFixed(3), lowerRight: +(da / Math.max(1, db)).toFixed(3) };
  if (picture && typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = W * 2 + 8; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#777'; g.fillRect(0, 0, cv.width, H);
    const im = (p) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p), W, H), 0, 0); return c; };
    const ta = im(pa), tb = im(pb);
    g.drawImage(ta, 0, 0); g.drawImage(tb, W + 8, 0);
    r.picture = cv.toDataURL('image/png');
    ta.width = tb.width = cv.width = 0;
  }
  return r;
}

if (typeof window !== 'undefined') {
  window.__btLitPieces = (opts) => {
    const arrow = _arrow ? _arrow() : null, trap = _trap ? _trap() : null;
    const hot = hotArrowArt();
    const out = { arrow: one(arrow), trap: one(trap), hot: { ready: hotArrowReady(), fromNumbers: !!(hot && hot.fromNumbers) } };
    if (opts && opts.cut) { const c = trapCutQa(trap); out.trapCut = c.shards; if (c.error) out.cutError = c.error; }
    const R = opts && opts.ab ? paletteRendererOf() : null;
    if (R) {
      for (const [k, t] of [['arrow', arrow], ['trap', trap]]) {
        if (t && t.source && !t.source.destroyed) out[k + 'AB'] = ab(R, t, !!opts.picture);
      }
    }
    return out;
  };
}
