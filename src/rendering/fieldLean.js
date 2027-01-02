/* ═══ v2.3.5007: PIXI'S SMALL GEOMETRY KEEPS ITS WHOLE NUMBERS UNBOXED ═══
 *
 * Heap snapshots of the memory check's fight (docs/specs/heap-trim-2026-11-13.md)
 * counted ~260,000 boxed numbers on the page's heap, ~2.3 MB: 60,000 of them
 * the four fields of Pixi's ~15,000 Rectangles (a frame's place on its sheet,
 * whole texels almost every one), 23,000 its Matrices', and more its
 * ObservablePoints' and Bounds'.
 *
 * Why boxed: Chrome's engine (V8, with its compressed pointers) keeps a field
 * that has EVER held a fraction, in any object of that class, as a "double"
 * field -- and stores every such field as a separate 12-byte box, a whole
 * number included.  A field that has once held something that is not a
 * number is "tagged" instead: a whole number then sits in the field itself
 * (no box), and only a fraction is boxed.  So each class's number fields are
 * made tagged once, here, as the renderer loads: one throwaway object of the
 * class is given `null` in each field and its number back.  Every later
 * object of the class follows the general shape; the old ones move to it as
 * they are next written.  Nothing the game computes changes (the same
 * numbers, read the same way); Safari (JavaScriptCore) never boxes numbers,
 * so there it does nothing.
 *
 * `?heaptrim=0` leaves the engine's own choice (rendering/heapTrim.js).
 */
import { Rectangle, Matrix, ObservablePoint, Bounds, Texture, TextureSource, ImageSource, BufferImageSource, GlTexture, Container, Sprite, Graphics, Text } from 'pixi.js';
import { heapTrimOn } from './heapTrim.js';

const _stats = { on: false, classes: 0, anchors: 0 };
/* v2.3.7192 (card PERF): V8 hidden-class transition edges are weak. Holding
   one tiny anchor per generalized shape prevents GC on the login/creator
   screen from sweeping the Tagged maps for Matrix, Sprite, Container,
   Graphics, Text, TextureSource, and _visualBounds before the scene builds.
   Attached to window.__btFieldLeanAnchors so Rollup never tree-shakes it. */
const _anchors = [];
try {
  if (typeof window !== 'undefined') {
    window.__btFieldLean = _stats;
    window.__btFieldLeanAnchors = _anchors;
  }
} catch (e) { /* no page */ }

export function fieldLeanAnchors() { return _anchors; }

function generalize(obj, fields) {
  for (const f of fields) {
    const v = obj[f];
    obj[f] = null;   /* not a number: the field is now "tagged" for the class */
    obj[f] = v;
  }
  _anchors.push(obj);
  _stats.classes++;
  _stats.anchors = _anchors.length;
}

const VIEW_NUM_FIELDS = ['_cx', '_sx', '_cy', '_sy', '_rotation', 'localAlpha', 'groupAlpha', 'groupColorAlpha'];
const UV_FIELDS = ['x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'x3', 'y3'];
const TEX_SRC_FIELDS = ['_resolution', 'width', 'height', 'pixelWidth', 'pixelHeight', '_gcLastUsed'];
function generalizeView(v) {
  v.alpha = 0.5; v.rotation = 0.2; v.updateLocalTransform();
  v.groupAlpha = 0.5; v.groupColorAlpha = 0.5;
  if ('_gcLastUsed' in v) {
    v._gcLastUsed = 0.5;
    generalize(v, [...VIEW_NUM_FIELDS, '_gcLastUsed']);
  } else {
    generalize(v, VIEW_NUM_FIELDS);
  }
}
function generalizeTexSource(ts) {
  ts._resolution = 1.5; ts.width = 1.5; ts.height = 1.5;
  ts.pixelWidth = 1.5; ts.pixelHeight = 1.5; ts._gcLastUsed = 0.5;
  generalize(ts, TEX_SRC_FIELDS);
}

let _done = false;
export function installFieldLean() {
  if (_done || !heapTrimOn()) return false;
  _done = true;
  try {
    /* a fraction first, so the field is a "double" one before it is made
       general (the shape every Rectangle would reach anyway) */
    const r = new Rectangle(0.5, 0.5, 1.5, 1.5);
    generalize(r, ['x', 'y', 'width', 'height']);
    const m = new Matrix(1.5, 0.5, 0.5, 1.5, 0.5, 0.5);
    generalize(m, ['a', 'b', 'c', 'd', 'tx', 'ty']);
    const p = new ObservablePoint({ _onUpdate() {} }, 0.5, 0.5);
    generalize(p, ['_x', '_y']);
    const b = new Bounds(0.5, 0.5, 1.5, 1.5);
    generalize(b, ['minX', 'minY', 'maxX', 'maxY']);
    /* v2.3.7185: extend Tagged generalization to Pixi TextureUvs, Container,
       Sprite (+ _visualBounds), and Graphics so whole numbers stay unboxed
       across the scene graph (measured ~63-128 B/obj in V8). */
    const tex = new Texture();
    if (tex.uvs) {
      for (const f of UV_FIELDS) tex.uvs[f] = 0.5;
      generalize(tex.uvs, UV_FIELDS);
    }
    generalizeView(new Container());
    const spr = new Sprite();
    generalizeView(spr);
    if (spr._visualBounds) {
      spr._visualBounds.minX = 0.5; spr._visualBounds.maxX = 1.5;
      spr._visualBounds.minY = 0.5; spr._visualBounds.maxY = 1.5;
      generalize(spr._visualBounds, ['minX', 'maxX', 'minY', 'maxY']);
    }
    generalizeView(new Graphics());
    /* v2.3.7192 (card PERF): Text (Container subclass), TextureSource subclasses,
       and GlTexture also boxed whole-number fields in Stop 5 heap snapshots. */
    try { generalizeView(new Text()); } catch (e) { /* optional */ }
    try { generalizeTexSource(new TextureSource()); } catch (e) { /* optional */ }
    try { generalizeTexSource(new ImageSource()); } catch (e) { /* optional */ }
    try { generalizeTexSource(new BufferImageSource({ resource: new Uint8Array(4), width: 1, height: 1 })); } catch (e) { /* optional */ }
    try {
      const glt = new GlTexture();
      glt.width = 1.5; glt.height = 1.5;
      generalize(glt, ['width', 'height']);
    } catch (e) { /* optional */ }
    _stats.on = true;
  } catch (e) { /* a Pixi without one of them: the engine's own choice */ }
  return _stats.on;
}
