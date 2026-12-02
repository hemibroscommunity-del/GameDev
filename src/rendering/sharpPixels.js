/* ═══ v2.3.2770: SHARP PIXELS ON THE CHARACTERS, AT NO MEMORY COST ═══
 *
 * Owner: "The character also looks soft compared to the art he's wearing like
 * sword or shirt.  That's probably a result of lower res textures to save
 * memory, but is there an enhancement you can do for that?"
 *
 * MEASURED (window.__btSelfSprites): the body and clothes are 128px textures
 * (DISPLAY_DS = 2, the v2.3.1408 memory fix for the iPhone OOM kills), drawn
 * at ~2.6 device pixels per texel on a 3x phone.  The GPU's linear filter
 * blends every texel into its neighbours across those 2.6 pixels, so the
 * artist's crisp outlines arrive as a soft ramp.  The sword is a 256px texture
 * at ~1.3x, which is why it reads sharper beside him.
 *
 * Doubling the textures back (DS = 1) is the one fix that costs memory, and it
 * is the exact memory the OOM fix bought back.  This spends none: it changes
 * how the same 128px texture is SAMPLED.  "Sharp bilinear" -- the standard
 * treatment for pixel art at a non-integer zoom -- keeps each texel a flat
 * square and blends only across a band one SCREEN pixel wide at the seam
 * between texels, instead of across the whole texel.  The result is the
 * artist's pixels, crisp, with a 1px anti-aliased edge -- no stair-step
 * shimmer when the figure moves by fractions of a pixel (the v2.3.1121 /
 * v2.3.1237 jog-shimmer reports are why nearest filtering is not the answer).
 *
 * HOW.  Pixi 8 routes each sprite to a named Batcher, and a batcher owns its
 * shader.  This registers a 'sharp' batcher: the default sprite batcher with
 * one change, the texture-sampling bit of its fragment shader (and, since
 * v2.3.2922, its sprites are not snapped to whole pixels: below).  Sprites that
 * belong to a character (the same marks formShade.js reads: a container's
 * `_vShadeKids`, and the stand-ins' `_vShade`, plus `_sharp` for anything
 * else) are sent to it; everything else -- painted maps, props, UI, text --
 * stays on the default and keeps its smooth filtering, which is right for
 * painted art (sharp sampling would make a painting look blocky).
 * Cost: a batch break into and out of each figure, a couple of draw calls.
 *
 * WebGL2 only (textureSize / textureGrad); on anything else it never turns on.
 * Off switches: `?sharp=0` (per load), `window.__btSharpOff = true` (live;
 * since v2.3.3449 a flip rebuilds every draw list, drawLists.js).
 * Probe: `window.__btSharp()`.
 */
import {
  BatcherPipe, DefaultBatcher, ExtensionType, extensions, Shader, GlProgram,
  compileHighShaderGl, compileHighShaderGpuProgram, vertexGlTemplate, fragmentGlTemplate,
  globalUniformsBitGl, colorBitGl, colorBit, roundPixelsBitGl, roundPixelsBit, generateTextureBatchBit,
  getBatchSamplersUniformGroup, getMaxTexturesPerBatch,
  BufferImageSource, Texture, Sprite, RenderTexture,
} from 'pixi.js';
import { liveSwitch, rebuildDrawLists } from './drawLists.js';
import { selfDraw, selfQueue, selfSkip, selfTestOn, selfSharpRgba, selfSharpWant, SHARP_SRC, SELF_SIZE } from './selfTest.js';   /* v2.3.5236: the self-test at the door (card O PR 14b) */
import { sw } from '../game/switches.js';   /* v2.3.5313: the page's one reader (card T) */
import { litDeskDecide, litDeskOn, litDeskOff, litDeskShader, litDeskId, litDeskSources, litDeskLinked, noteLitDeskWarm, LIT_DESK_UNITS } from './litDesk.js';   /* v2.3.6965: a computer's characters lit (card LIT, PR 6) */
import { rendererName } from '../game/deviceProfile.js';   /* v2.3.6965 */

let _enabled = false;
/* v2.3.3449: window.__btSharpOff, read below as a plain field */
const _liveOff = liveSwitch('__btSharpOff');
let _maxTex = 0;
let _routed = 0;
let _urlOff = false;
if (sw('sharp')) _urlOff = true;

/* ═══ v2.3.2922: A FIGURE'S LAYERS ARE NOT SNAPPED ONE BY ONE ═══
 *
 * Owner: "While wearing torso armor though jogging northeast / northwest
 * there's a subtle flicker that occurs near the neckline where it meets the
 * armor."
 *
 * An armoured figure is not one picture.  It is the masked body, the chest
 * plate, the greaves and the head traits: separate sprites stacked on the
 * same origin, on ONE texel grid (same scale, crops in whole texels).
 * pixiApp's roundPixels snaps every VERTEX to a whole screen pixel, sprite by
 * sprite.  At ~2.74 device pixels per texel (a 3x phone), each layer's
 * cropped quad starts on a different fraction of a pixel (the body's crop
 * starts at the crown, the plate's at the collar), so as the camera slides in
 * sub-pixel steps the layers snap at DIFFERENT moments.  Measured frozen
 * mid-jog NE, stepping the camera through one device pixel in tenths: the
 * body's top sat at 1066.56 px and snapped on the first tenth, the plate's at
 * 1110.48 and snapped on the last, so for 1 camera position in 10 the plate
 * sat a whole pixel higher on the neck than for the other 9.  A jog sweeps
 * the camera through those positions constantly, and the collar line toggles
 * a pixel against the skin above it: that is the flicker.  The same
 * toggle happens with the shine off; it is not the shine.  It came with the
 * cropping series (v2.3.2750-2872): while every layer was a whole frame, the
 * quads were identical and snapped together.
 * Why NE/NW: in the other six facings a matched set (plate + greaves) is
 * drawn as ONE knight sprite with no seam to open (fullset jog sheets).
 * NE/NW have no knight art, so they are the stacked path.  A chest plate
 * alone is stacked in every facing and had the same seam wherever the jog
 * moves the camera vertically.
 *
 * So the sprites routed here are not snapped.  Pixi decides per batch
 * element: the vertex shader rounds only where the element's `roundPixels`
 * is 1, and every sprite gets `renderer._roundPixels | sprite._roundPixels`
 * -- always 1 with pixiApp's option on.  The routing hook below sets it to 0
 * for the sprites it sends to this batcher (and puts Pixi's own value back
 * on any it sends to the default one).  This batcher draws a texel grid at
 * ANY sub-pixel offset without stair-step shimmer (sharp bilinear: flat
 * texels, a 1-screen-pixel blend at each seam; the file header), which is the
 * job the per-sprite snap was doing.  Unsnapped, every layer of a figure
 * lands on the same fraction of a pixel and the plate stays exactly where the
 * art puts it on the body.  Everything else (maps, props, text, UI, and every
 * sprite when this batcher is off) keeps roundPixels.
 * The old per-sprite snap comes back with `?figround=1` (per load) or
 * `window.__btFigRound = true` (live, from the next rebuild of the draw
 * list) -- an A/B on one build (mp-figureseam, mp-sharppixels). */
let _figRound = false;
if (sw('figround')) _figRound = true;
const figRoundOn = () => _figRound || (typeof window !== 'undefined' && !!window.__btFigRound);

/* sharp bilinear: flat texels, a one-screen-pixel blend at each seam.  Only
   when the texture is MAGNIFIED -- minified, it is the plain sample (and the
   mip chain) as before.  The ORIGINAL uv derivatives go to textureGrad so mip
   selection is unchanged by the uv remap.  v2.3.3447: one copy, shared with
   paletteTex.js's one program for every sprite (`?onebatch=0` is without it). */
export const SHARP_SAMPLE_GLSL = `
                vec4 sharpSample(sampler2D tex, vec2 uv, vec2 dx, vec2 dy)
                {
                    vec2 ts = vec2(textureSize(tex, 0));
                    vec2 tpp = vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))) * ts;
                    vec2 scale = 1.0 / max(tpp, vec2(1e-4));
                    vec2 px = uv * ts;
                    vec2 base = floor(px - 0.5) + 0.5;
                    vec2 f = clamp((px - base - 0.5) * scale + 0.5, 0.0, 1.0);
                    vec2 uv2 = (base + f) / ts;
                    uv2 = mix(uv, uv2, step(1.0, min(scale.x, scale.y)));
                    return textureGrad(tex, uv2, dx, dy);
                }
`;

/* The texture bit, GL flavour: identical to Pixi's generateTextureBatchBitGl
   except that each texture is read through sharpSample().
   v2.3.3453: exported -- the metal shine's batcher (lightfx/sheenBatch.js)
   reads its pieces exactly as this one does, as they are figure pieces. */
export function sharpTextureBitGl(maxTextures) {
  const src = [];
  for (let i = 0; i < maxTextures; i++) {
    if (i > 0) src.push('else');
    if (i < maxTextures - 1) src.push(`if(vTextureId < ${i}.5)`);
    src.push('{');
    src.push(`  outColor = sharpSample(uTextures[${i}], vUV, uvDx, uvDy);`);
    src.push('}');
  }
  return {
    name: 'texture-batch-bit',
    vertex: {
      header: `
                in vec2 aTextureIdAndRound;
                out float vTextureId;
            `,
      main: `
                vTextureId = aTextureIdAndRound.y;
            `,
      end: `
                if(aTextureIdAndRound.x == 1.)
                {
                    gl_Position.xy = roundPixels(gl_Position.xy, uResolution);
                }
            `,
    },
    fragment: {
      header: `
                in float vTextureId;
                uniform sampler2D uTextures[${maxTextures}];
${SHARP_SAMPLE_GLSL}
            `,
      main: `
                vec2 uvDx = dFdx(vUV);
                vec2 uvDy = dFdy(vUV);
                ${src.join('\n')}
            `,
    },
  };
}

/* v2.3.6965: one a slot count (the lit form's batchers keep two units for
   its directory and shapes; a lit form that would not link draws with the
   flat program at that count) */
const _shaders = new Map();
function sharpShader(maxTextures) {
  if (_shaders.has(maxTextures)) return _shaders.get(maxTextures);
  /* ═══ ES 3.00, EXPLICITLY ═══
     Pixi compiles its batch shader as GLSL ES 1.00 even on WebGL2 (no
     `#version` line, so GlProgram adds the WebGL1 compatibility defines),
     and textureSize / textureGrad do not exist there -- the first build of
     this failed to compile exactly that way.  A `#version 300 es` line in
     the template is Pixi's own switch (GlProgram's isES300): it keeps the
     version, skips the ES1 defines, and the template is already ES3 syntax
     (in/out, texture(), an `out vec4 finalColor`). */
  const src = compileHighShaderGl({
    template: { vertex: '#version 300 es\n' + vertexGlTemplate, fragment: '#version 300 es\n' + fragmentGlTemplate },
    bits: [globalUniformsBitGl, colorBitGl, sharpTextureBitGl(maxTextures), roundPixelsBitGl],
  });
  const glProgram = new GlProgram({ name: 'batch-sharp', ...src });
  /* WebGPU is never selected (pixiApp prefers webgl); the default program
     keeps the class complete if that ever changes */
  const gpuProgram = compileHighShaderGpuProgram({
    name: 'batch-sharp',
    bits: [colorBit, generateTextureBatchBit(maxTextures), roundPixelsBit],
  });
  const sh = new Shader({ glProgram, gpuProgram, resources: { batchSamplers: getBatchSamplersUniformGroup(maxTextures) } });
  sh.maxTextures = maxTextures;
  _shaders.set(maxTextures, sh);
  return sh;
}

/* ═══ v2.3.6965: THE LIT FORM ON A COMPUTER (card LIT, PR 6; litDesk.js) ═══
   Where the look program does not draw the characters (a Windows or Mac
   computer), this batcher is built with the lit form: two units fewer for
   pictures (the directory and the shapes after them), each frame's entry in
   its vertex's texture id, the light after the chain.  Decided once, before
   any of these is made (installSharpPixels); everywhere else, and with
   `?lit=0` or `?litdesk=0`, exactly as before. */
class SharpBatcher extends DefaultBatcher {
  constructor(options) {
    const all = (options && options.maxTextures) || _maxTex || getMaxTexturesPerBatch();
    const lit = litDeskOn();
    const maxTextures = lit ? all - LIT_DESK_UNITS : all;
    super({ ...(options || {}), maxTextures });
    this.name = 'sharp';
    this._btLitDesk = lit;
    this._btN = maxTextures;
    this._btShader = lit ? null : sharpShader(maxTextures);
  }
  /* (lit: the lit form while it stands, the flat program at its count after it fell) */
  get shader() { return this._btShader || (litDeskOn() ? litDeskShader(this._btN, sharpTextureBitGl) : sharpShader(this._btN)); }
  set shader(v) { /* DefaultBatcher's own is never used */ }
  packQuadAttributes(el, f32, u32, idx, slot) {
    super.packQuadAttributes(el, f32, u32, idx, slot);
    if (!this._btLitDesk) return;
    const v = litDeskOn() ? litDeskId(el, slot) : (((slot << 16) | ((el.roundPixels | 0) & 65535)) >>> 0);
    u32[idx + 5] = v; u32[idx + 11] = v; u32[idx + 17] = v; u32[idx + 23] = v;
  }
  packAttributes(el, f32, u32, idx, slot) {
    super.packAttributes(el, f32, u32, idx, slot);
    if (!this._btLitDesk) return;
    const v = litDeskOn() ? litDeskId(el, slot) : (((slot << 16) | ((el.roundPixels | 0) & 65535)) >>> 0);
    for (let i = 0, n = el.attributeSize; i < n; i++) u32[idx + i * 6 + 5] = v;
  }
  /* lit: its pictures, the empty one in any slot left, then the directory
     and the shapes (GlBatchAdaptor binds slot i to unit i) */
  _finishBatch(batch, indexStart, indexSize, textureBatch, blendMode, topology, instructionSet, action, elements) {
    if (this._btLitDesk) {
      const empty = Texture.EMPTY.source;
      for (let k = textureBatch.count; k < this._btN; k++) textureBatch.textures[k] = empty;
      const [dir, shapes] = litDeskSources();
      textureBatch.textures[this._btN] = dir;
      textureBatch.textures[this._btN + 1] = shapes;
      textureBatch.count = this._btN + LIT_DESK_UNITS;
    }
    super._finishBatch(batch, indexStart, indexSize, textureBatch, blendMode, topology, instructionSet, action, elements);
  }
}
SharpBatcher.extension = { type: [ExtensionType.Batcher], name: 'sharp' };

/* Is this sprite a piece of a character? */
function wantsSharp(r) {
  if (!r || r._noSharp) return false;
  if (r._sharp || r._vShade === _figureSpec) return true;
  const p = r.parent;
  if (!p) return false;
  if (p._vShadeKids) return true;
  const g = p.parent;
  return !!(g && g._vShadeKids && p !== g._uiLayer);
}
let _figureSpec = null;

/** v2.3.3453: how many pictures a batch of figure pieces binds (the shine's
 *  batcher matches it); 0 until installed. */
export function sharpMaxTextures() { return _enabled ? _maxTex : 0; }
/** v2.3.3453: would this batcher draw this sprite?  (The metal shine draws a
 *  piece in the frame only where it would: lightfx/sheenBatch.js.) */
export function isSharpPiece(r) { return wantsSharp(r); }

/* ═══ v2.3.3453: A SHINING PIECE GOES TO THE SHINE'S BATCHER ═══
   lightfx/sheenBatch.js draws the ordinary metal shine in the frame with this
   batcher's read and the shine after it.  The choice is made HERE, in this
   batcher's own routing (the outermost hook, installed after app.init), so
   every hook inside it (paletteTex.js's) sees the shine's name and leaves it
   -- whatever order the modules loaded in.  A piece glint.js marked
   (`_btSheen.on`) that this batcher would draw goes to `_sheenName` instead. */
let _sheenName = null;
export function setSheenBatcher(name) { _sheenName = name || null; }

/** Call once, after app.init.  `figureSpec` is formShade's SHADE.figure, so a
 *  stand-in marked as figure-shaded is also sharpened (props are not). */
export function installSharpPixels(app, figureSpec) {
  if (_enabled || _urlOff) return false;
  try {
    const r = app && app.renderer;
    const v = r && r.context && r.context.webGLVersion;
    if (v !== 2) return false;
    _maxTex = (r.limits && r.limits.maxBatchableTextures) || getMaxTexturesPerBatch();
    _figureSpec = figureSpec || null;
    /* v2.3.6965: lit or flat for the computer's characters, decided before
       any batcher of this kind is made (litDesk.js) */
    if (litDeskDecide(rendererName(r))) litDeskShader(_maxTex - LIT_DESK_UNITS, sharpTextureBitGl);
    else sharpShader(_maxTex);   /* compile up front, not on the first figure */
    extensions.add(SharpBatcher);
    const orig = BatcherPipe.prototype.addToBatch;
    BatcherPipe.prototype.addToBatch = function (obj, instructionSet) {
      if (obj && obj.packAsQuad) {
        const on = !_liveOff.on && !_selfOff && wantsSharp(obj.renderable);
        const sh = on && _sheenName && obj.renderable ? obj.renderable._btSheen : null;
        obj.batcherName = on ? (sh && sh.on ? _sheenName : 'sharp') : 'default';
        if (on) _routed++;
        /* v2.3.2922: a figure's pieces are drawn where they are, not snapped
           one by one (above); Pixi's own value for everything else */
        const r = obj.renderable;
        obj.roundPixels = (on && !figRoundOn()) ? 0
          : (((this.renderer && this.renderer._roundPixels) || (r && r._roundPixels)) ? 1 : 0);
      }
      return orig.call(this, obj, instructionSet);
    };
    _enabled = true;
    return true;
  } catch (e) {
    try { console.warn('[sharp] not installed', e && e.message); } catch (_e) { /* ignore */ }
    return false;
  }
}

/* ═══ v2.3.5236: THE SELF-TEST AT THE DOOR (card O PR 14b; selfTest.js) ═══
   The sharp read drawn on a known picture: 8 x 8 texels drawn twice their
   size, where the sharp read gives every pixel a texel's own colour and the
   plain read blends a quarter of the neighbour in (selfTest.js
   selfSharpWant).  Where the one program draws (phones, tablets), the sharp
   read is ITS (paletteTex.js `_btSharp`), and this picture is part of the
   one program's test; where the three programs draw (a computer, a software
   renderer, or the one program not built), it is this batcher's, tested
   here (paletteTex.js setOneBatchRenderer calls this).  Wrong, and the
   figures' pieces are drawn with the plain read, as `?sharp=0` and the live
   switch draw them: every draw list rebuilt at once, and the shine drawn in
   its own pass (sheenBatch.js sheenBatchOn asks sharpSelfOff). */
let _selfOff = false;
/** The self-test found the sharp read wrong here: the plain read (as off). */
export function sharpSelfOff() { return _selfOff; }
/** Pieces are routed to the sharp read now (installed, not switched off). */
export function sharpRoutes() { return _enabled && !_liveOff.on && !_selfOff; }
/** The known picture drawn twice its size as a figure's piece: the texture
 *  (selfTest.js selfDraw), or null.  Whoever routes `_sharp` pieces now
 *  draws it: the one program, or this batcher. */
export function sharpSelfPicture(renderer) {
  if (!sharpRoutes()) return null;
  let sp = null, rt = null;
  try {
    const src = new BufferImageSource({ resource: selfSharpRgba(), width: SHARP_SRC, height: SHARP_SRC, alphaMode: 'premultiplied-alpha', scaleMode: 'linear', label: 'bt-sharp-selftest' });
    sp = new Sprite(new Texture({ source: src }));
    sp.width = SELF_SIZE; sp.height = SELF_SIZE;
    sp._sharp = true;
    rt = selfDraw(renderer, sp, RenderTexture);
  } catch (e) { rt = null; }
  try { if (sp) sp.destroy({ texture: true, textureSource: true }); } catch (e) { /* gone */ }
  return rt;
}
/** The three programs draw here: this batcher's sharp read tested (and its
 *  program built behind the loading screen, as it was not before). */
export function sharpSelfTest(renderer) {
  if (!_enabled) { selfSkip('sharp', _urlOff ? 'switched off (?sharp=0)' : 'not installed (WebGL 2 only)'); return false; }
  if (!selfTestOn()) { selfSkip('sharp', 'no self-test on this page (?selftest=0)'); return false; }
  const t0 = performance.now();
  let rt = sharpSelfPicture(renderer);
  /* v2.3.6965: the lit form (a computer) linked with this picture, or the
     flat program at its count and the picture drawn again (the light is lost,
     never the picture); how long the compile and link held the page, the
     answer waiting for it */
  if (litDeskOn()) {
    const n = _maxTex - LIT_DESK_UNITS;
    const ok = !!rt && litDeskLinked(renderer, n);
    noteLitDeskWarm(performance.now() - t0, ok);
    if (!ok) {
      litDeskOff('link');
      try { if (rt) rt.destroy(true); } catch (e) { /* gone */ }
      rt = sharpSelfPicture(renderer);
      rebuildDrawLists();
    }
  }
  if (!rt) { selfSkip('sharp', 'switched off live'); return false; }
  selfQueue('sharp', renderer, rt, selfSharpWant(), () => {
    _selfOff = true;
    rebuildDrawLists();
  }, performance.now() - t0);
  return true;
}

if (typeof window !== 'undefined') {
  window.__btSharp = () => ({ enabled: _enabled, off: _liveOff.on, urlOff: _urlOff, selfOff: _selfOff /* v2.3.5236 */, routedTotal: _routed, maxTextures: _maxTex, figRound: figRoundOn() });
}
