/* ═══ v2.3.3190: PICTURES KEPT AS COLOUR NUMBERS, COLOURED ON THE GPU ═══
 *
 * Owner, 2026-10-12: "Could you recreate byte for byte everything using pure
 * code instead of needing to load assets in memory?"  Not that: a picture
 * made by code costs the graphics chip exactly what a loaded one does (four
 * bytes a pixel, the grid it draws from), and the Wheel's ground is made by
 * code already and still takes ~34 MB there.  What does work, offered and
 * answered "Yes": the Wheel's ground and its objects are drawn on 256
 * colours or fewer each (the art law, docs/WORLD-BIBLE.md §6: each swatch
 * and object on 64 of its own), so each pixel can be kept as ONE byte -- its
 * colour's number -- and a few lines on the graphics chip look the colour up
 * as it draws.  The same picture, a quarter of the memory.
 *
 * WHAT IS KEPT WHERE
 *   a picture   an R8 texture (one byte a pixel), its rows padded to a
 *               multiple of 4 bytes (WebGL's row alignment) with copies of
 *               each row's last pixel -- so its right edge reads what the
 *               picture's own edge reads (clamp to edge)
 *   its colours one row of ONE shared 256 x 256 RGBA texture (the atlas,
 *               256 KB): entry k is colour k.  Premultiplied where the
 *               picture is (the objects, see-through round them), straight
 *               where it is not (the ground, opaque)
 *
 * HOW IT IS DRAWN.  Pixi's sprites and small meshes are drawn by its batcher,
 * a texture lookup each pixel.  This adds a second batcher, PAL_BATCHER, used
 * by exactly the sprites and meshes whose texture is one of these (picked by
 * the texture where Pixi hands each to its batcher, below, so nothing
 * that draws an object's picture -- the object, its shadow column by column,
 * a mirrored copy -- needs telling).  Its shader is Pixi's own batch shader
 * (positions, colours, round-pixels, the formShade corners: packQuadAttributes
 * is DefaultBatcher's) with the lookup replaced:
 *
 *   the four texels round the point, read as numbers (texelFetch), the four
 *   colours looked up, and blended with the weights the chip's own smooth
 *   (linear) sampling uses -- the same arithmetic, done in the shader (and
 *   where the four numbers are one, that colour looked up once: BLEND).
 *
 * The chip's own blend is fixed-function, with its own rounding, so where
 * four DIFFERENT colours meet a pixel can come out one level (of 255) apart
 * from the old way; inside a patch of one colour it is the same colour,
 * exactly.  `mp-palette` measures the difference on a phone screen, frame for
 * frame against `?nopalette` (the old way, still all there).
 *
 * The texture's slot and its colours' row ride in the vertex's texture id
 * (id + 16 x row; Pixi's is 16 bits), and every batch binds the atlas in the
 * slot after the last of its 15 pictures -- so pictures with different
 * colours still share one draw call, as they did.
 *
 * NOT HERE: anything that is not WebGL2, or `?nopalette` in the address --
 * then everything is uploaded at four bytes a pixel, exactly as before (and
 * the ground worker is never asked for numbers).  Pictures read on the CPU at
 * their own size (a hit's chips, a burn mark, a shatter's shards) read the
 * numbers through drawSourceRect (paletteDraw.js), never `source.resource`,
 * which is numbers; a shadow's base, read by SCALING a frame down, is read off
 * the sheet's own <img> as its page loads (wheelObjects.js readPageBottoms --
 * a browser scales an <img> and a canvas of the same pixels differently).
 *
 * MEASURED (mp-palette, a phone at dpr 3 against `?nopalette` at the same
 * spot): BroTown's arrival 104 -> 72 MB of GPU textures and 156 -> 125 MB of
 * asset cache; on screen 0.03% of the pixels one level of 255 apart, none
 * more.  mp-membudget's highest readings: GPU 132.5 -> 95 MB, art 172.4 ->
 * 147.8 MB, the page's buffers +8.7 MB (the sheets' numbers, kept for the CPU
 * readers above and to upload again: a quarter of the picture the asset
 * cache held).
 *
 * COST: eight small reads a pixel where the chip did one smooth one (two
 * where the four numbers are one), and an object's batch ends where it meets
 * a sprite drawn the other way (a few more draw calls a frame).  mp-palette
 * times the whole frame, drawn and finished, on its software chip, the other
 * page held still, three runs: BroTown's arrival 20-27% longer than the
 * old way, the water among the trees 14-21%, and 40 / 32 and 76 / 55 draw
 * calls.  A software chip does every read in code; what a phone's chip
 * spends is not measured here (on a phone, `?nopalette` is the comparison).
 *
 * Probe: window.__btPalette().
 */
import { BatcherPipe, DefaultBatcher, ExtensionType, extensions, BufferImageSource, Texture, Sprite, RenderTexture, MeshSimple, GlProgram, Shader, UniformGroup, SpritePipe, MeshPipe, GlMeshAdaptor, GlBatchAdaptor, Container, Matrix, glUploadBufferImageResource } from 'pixi.js';
import { SHARP_SAMPLE_GLSL, sharpSelfPicture, sharpSelfTest } from './sharpPixels.js';   /* v2.3.3447: the sharp read, for ONE_BATCHER's program; v2.3.5236: its self-test picture */
import { setWheelPalette } from '../game/wheelTrial.js';
import { isPaletteSource } from './paletteDraw.js';
import { deviceProfile, rendererName, devAsk } from '../game/deviceProfile.js';   /* v2.3.5016: a Windows or Mac computer keeps the three programs; v2.3.5227: the chip's name asked there too; v2.3.5228: the fallbacks' questions too */
import { laneKnob, pinOf, askingAs } from '../game/drawLanes.js';   /* v2.3.5228: one program or three is the lanes' `program` knob (card O PR 8) */
import { readerFor, swValue } from '../game/switches.js';   /* v2.3.5232 (card O PR 12): `?onebatch` through the page's one reader */
import { selfDraw, selfDrop, selfQueue, selfSkip, selfPending, selfIdx, selfPalBytes, selfRgba, selfSharpWant, selfTestOn, SELF_SIZE } from './selfTest.js';   /* v2.3.5234: the self-test at the door (card O PR 14a); v2.3.5236 the sharp read's answer (14b) */
import { swHas } from '../game/switches.js';   /* v2.3.5315: the page's one reader (card T) */
import { markLoad } from '../game/loadTimes.js';   /* v2.3.6765: the renderer made, in the Test panel's Loading times */
import { setLitRenderer, litNotHere, litOn, litOff, litUniforms, litHotRow, hotArt, LIT_VERT_DECL, LIT_VERT_POS, LIT_FRAG_DECL, LIT_APPLY, litBlendText } from './litShape.js';   /* v2.3.6960: lit 2D (card LIT) */
export { isPaletteSource, drawSourceRect, paletteRegionRGBA } from './paletteDraw.js';

export const PAL_BATCHER = 'bt-palette';
const SLOTS = 15;                       /* pictures a batch; the atlas is the 16th unit */
const ATLAS_W = 256, ATLAS_ROWS = 256;

/* ── the switch ── */
function wantedByAddress() {
  return !swHas('nopalette');
}
const _wanted = wantedByAddress();
let _renderer = null;
let _ok = null;              /* null: not built; true: built and linked; false: this device cannot */
/* made / freed: palette sources; rowsFull: pictures drawn the old way for
   want of an atlas row; pieces / pages: ground pieces and object pages kept
   as numbers, piecesRgba / pagesRgba the ones that went as colours (over 256
   colours, or a file that did not read), expanded: pieces sent as numbers
   turned back into colours here; pieceColours(Max): the last and most
   colours a piece had */
const _stats = {
  made: 0, freed: 0, rowsFull: 0, prewarmed: false, linkError: null,
  pieces: 0, piecesRgba: 0, pieceColours: 0, pieceColoursMax: 0, expanded: 0, pages: 0, pagesRgba: 0,
};
const _live = new Set();     /* every palette source alive: the probe counts them */

/** `?nopalette` in the address: everything at four bytes a pixel, as before. */
export function paletteWanted() { return _wanted; }
function webgl2(r) { return !!(r && r.gl && r.context && r.context.webGLVersion === 2); }
/** Draw pictures as colour numbers here: wanted, WebGL2, and the program built. */
export function paletteOn() { return _wanted && _ok === true && webgl2(_renderer); }
export function paletteStats() { return _stats; }

/* ── the atlas: every picture's colours, a row each ── */
let _atlas = null;
function atlas() {
  if (_atlas && !_atlas.source.destroyed) return _atlas;
  const data = new Uint8Array(ATLAS_W * ATLAS_ROWS * 4);
  const source = new BufferImageSource({
    resource: data, width: ATLAS_W, height: ATLAS_ROWS,
    format: 'rgba8unorm', scaleMode: 'nearest', alphaMode: 'premultiplied-alpha', label: 'bt-palette-atlas',
  });
  _atlas = { data, source, free: [], next: 0, used: 0, dirtyRow: -1 };
  return _atlas;
}
/* v2.3.7186 (card PERF): when the 256x256 palette atlas is already allocated
   on the GPU, upload only the single 1 KB modified row via gl.texSubImage2D
   instead of re-uploading all 256 KB on every ground chunk, object page, or
   monster strip.  First allocation / rebuild falls through to full upload. */
function _atlasRowUpdate(A, row) {
  A.dirtyRow = row;
  try { A.source.update(); }
  finally { A.dirtyRow = -1; }
}
export function paletteAtlasSource() { return atlas().source; }
function takeRow(rgba) {
  const A = atlas();
  const row = A.free.length ? A.free.pop() : (A.next < ATLAS_ROWS ? A.next++ : -1);
  if (row < 0) { _stats.rowsFull++; return -1; }
  const o = row * ATLAS_W * 4;
  A.data.fill(0, o, o + ATLAS_W * 4);
  A.data.set(rgba.subarray(0, Math.min(rgba.length, ATLAS_W * 4)), o);
  A.used++;
  _atlasRowUpdate(A, row);
  return row;
}
function giveRow(row) {
  if (!_atlas || row < 0) return;
  litHotRow(row, false);   /* v2.3.6964: no longer holds fire (litShape.js) */
  _atlas.free.push(row);
  _atlas.used--;
}

/* v2.3.3716: a row of the atlas for colours that are not one picture's --
   a look's role colours (lookPalette.js, `?lookpalette`): -1 when it is full */
export function takePaletteRow(rgba) { return takeRow(rgba); }
export function givePaletteRow(row) { giveRow(row); }
/* v2.3.3716: the renderer the programs were built for (lookPalette.js builds
   its own behind the same loading screen) */
export function paletteRendererOf() { return _renderer; }

/* the 4-byte row a picture's width needs (WebGL unpacks rows 4-aligned) */
export function paletteStride(w) { return (w + 3) & ~3; }

/**
 * A texture source of colour numbers: `idx` (stride bytes a row, h rows),
 * `w` x `h` the picture, `rgba` its colours (4 bytes each, up to 256).
 * `alphaMode` as the picture would have had ('no-premultiply-alpha' for the
 * opaque ground, 'premultiplied-alpha' for the objects -- their colours
 * already premultiplied), so the blend is the one it always was.  Null when
 * the atlas is full: the caller then draws it the old way.
 */
export function makePaletteSource({ idx, w, h, stride, rgba, alphaMode, label, autoGarbageCollect = false, shapeRows = 0, litColours = false, hot = false }) {
  const st = stride || paletteStride(w);
  const row = takeRow(rgba);
  if (row < 0) return null;
  /* v2.3.6964 (card LIT, PR 5): a picture that holds fire (its file, or
     `hot`: the Flame Fields' ground) marks its row; its fire's colours then
     glow (litShape.js litLight).  Never while the flat programs draw */
  if (litOn() && (hot || hotArt(label))) litHotRow(row, true);
  /* v2.3.6960 (card LIT): `shapeRows`, the picture's shape laid under its
     own rows (litLayout.js): the texture is that much taller, the picture
     (`_btPal.h`, what the CPU readers read) is not */
  const sr = shapeRows > 0 && idx && idx.length >= st * (h + shapeRows) ? shapeRows : 0;
  const src = new BufferImageSource({
    resource: idx, width: st, height: h + sr,
    format: 'r8unorm', scaleMode: 'linear', alphaMode: alphaMode || 'premultiplied-alpha',
    label: label || 'bt-palette', autoGarbageCollect,
  });
  /* v2.3.6963 (card LIT, PR 4): `litColours`, a picture lit by its OWN
     colours (the Wheel's ground: no shape stored; litShape.js LIT_BLEND) */
  src._btPal = { row, w, h, stride: st, rgba, lit: sr > 0, shapeRows: sr, litCol: !!litColours && !sr };
  _live.add(src);
  _stats.made++;
  src.once('destroy', () => {
    _live.delete(src);
    _stats.freed++;
    giveRow(row);
    /* its numbers let go of from both of a source's holds: Pixi keeps the
       constructor's options whole (wheelGround.js letGoOfColours, v2.3.3076),
       and a destroyed source something still points at would keep them */
    if (src.options) src.options.resource = null;
    src._btPal = null;
  });
  return src;
}

/* ═══ THE BATCHER ═══ */

/* v2.3.3864: vUV highp on both sides, in all three of this file's programs
   (this one, ONE_BATCHER's and the meshes'), as in lookPalette.js's (its note
   says why: Pixi's default fragment precision is mediump, 16 bits on an
   iPhone) */
const VERT = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
in vec4 aColor;
in vec2 aTextureIdAndRound;
out vec4 vColor;
out highp vec2 vUV;
flat out float vTextureId;
flat out float vPalRow;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform vec4 uWorldColorAlpha;
uniform vec2 uResolution;
vec2 roundPixels(vec2 position, vec2 targetSize)
{
    return (floor(((position * 0.5 + 0.5) * targetSize) + 0.5) / targetSize) * 2.0 - 1.0;
}
void main(void){
    mat3 worldTransformMatrix = uWorldTransformMatrix;
    mat3 modelMatrix = mat3(
        1.0, 0.0, 0.0,
        0.0, 1.0, 0.0,
        0.0, 0.0, 1.0
      );
    vec2 position = aPosition;
    vec2 uv = aUV;
    vColor = vec4(1.);
    vColor *= vec4(aColor.rgb * aColor.a, aColor.a);
    /* v2.3.3190: the slot and the colours' row, packed as slot + 16 x row */
    float tid = aTextureIdAndRound.y;
    vPalRow = floor(tid / 16.0 + 0.001);
    vTextureId = tid - vPalRow * 16.0;
    vUV = uv;
    mat3 modelViewProjectionMatrix = uProjectionMatrix * worldTransformMatrix * modelMatrix;
    gl_Position = vec4((modelViewProjectionMatrix * vec3(position, 1.0)).xy, 0.0, 1.0);
    vColor *= uWorldColorAlpha;
    if(aTextureIdAndRound.x == 1.)
    {
        gl_Position.xy = roundPixels(gl_Position.xy, uResolution);
    }
}
`;

/* the four numbers round uv in picture `t` (constant index: GLSL ES 3.00
   indexes sampler arrays by constants only) */
function pick(t) {
  return `{
        highp ivec2 sz = textureSize(uTextures[${t}], 0);
        highp vec2 tc = uv * vec2(sz) - 0.5;
        highp vec2 fl = floor(tc);
        f = tc - fl;
        highp ivec2 mx = sz - 1;
        highp ivec2 a = clamp(ivec2(fl), ivec2(0), mx);
        highp ivec2 b = clamp(ivec2(fl) + 1, ivec2(0), mx);
        n00 = texelFetch(uTextures[${t}], a, 0).r;
        n10 = texelFetch(uTextures[${t}], ivec2(b.x, a.y), 0).r;
        n01 = texelFetch(uTextures[${t}], ivec2(a.x, b.y), 0).r;
        n11 = texelFetch(uTextures[${t}], b, 0).r;
    }`;
}
function chain() {
  const out = [];
  for (let t = 0; t < SLOTS; t++) {
    if (t > 0) out.push('else');
    if (t < SLOTS - 1) out.push(`if (vTextureId < ${t}.5)`);
    out.push(pick(t));
  }
  return out.join('\n');
}
/* the four colours blended as the chip's smooth sampling blends them -- or,
   where the four numbers are one (the see-through round every object, a flat
   patch), that colour, read once: the blend of four equal colours IS that
   colour, as the chip's own filtering gives it, so no pixel changes, and three
   of the four lookups are saved where most of an object's quad is clear */
const BLEND = `    highp vec4 c;
    if (n00 == n10 && n00 == n01 && n00 == n11) c = colourOf(n00, row);
    else c = mix(mix(colourOf(n00, row), colourOf(n10, row), f.x),
                 mix(colourOf(n01, row), colourOf(n11, row), f.x), f.y);`;
/* v2.3.6963: the lit programs' blend (litShape.js litBlendText) */
const LIT_BLEND = litBlendText();
/* (vUV keeps the default float precision -- mediump, as Pixi's own batch
   shader reads it -- so the point sampled is the point the old way sampled;
   the arithmetic after it is highp, as the chip's own filtering is exact) */
const FRAG = `#version 300 es
in vec4 vColor;
in highp vec2 vUV;
flat in float vTextureId;
flat in float vPalRow;
out vec4 finalColor;
uniform highp sampler2D uTextures[${SLOTS}];
uniform highp sampler2D uPalAtlas;
highp vec4 colourOf(highp float n, highp int row)
{
    return texelFetch(uPalAtlas, ivec2(int(n * 255.0 + 0.5), row), 0);
}
void main(void) {
    highp vec2 uv = vUV;
    highp vec2 f = vec2(0.0);
    highp float n00 = 0.0, n10 = 0.0, n01 = 0.0, n11 = 0.0;
${chain()}
    highp int row = int(vPalRow + 0.5);
${BLEND}
    vec4 outColor = c;
    finalColor = outColor * vColor;
}
`;

/* ═══ v2.3.6960: THE LIT VARIANTS (card LIT, PR 1; litShape.js) ═══
   A copy of a program's text with the light spliced in: the shape's slope
   read beside the four colour numbers (the same picture, the same slot), and
   the colour stepped by the light after the blend.  Built INSTEAD of the flat
   one where lit is on (litOn: decided as the renderer is made, before any
   program is built); the flat text itself is never changed, so `?lit=0` and a
   software chip draw exactly what they drew.  Every splice is checked to have
   found its line: one that did not is the flat program (litSpliced). */
let _litSpliceMiss = 0;
function splice(text, anchor, add, after = true) {
  const i = text.indexOf(anchor);
  if (i < 0) { _litSpliceMiss++; return text; }
  const at = after ? i + anchor.length : i;
  return text.slice(0, at) + add + text.slice(at);
}
/* the vertex's place on screen, after the round-pixels snap (the last block) */
function litVertEnd(text) {
  const i = text.lastIndexOf('\n}');
  if (i < 0) { _litSpliceMiss++; return text; }
  return text.slice(0, i) + '\n' + LIT_VERT_POS.replace(/\n$/, '') + text.slice(i);
}
/* a slot's four numbers read (the flat chain's own lines) and, where lit,
   the shape's slope beside them, from the same picture in the same slot */
function chainLit() {
  return chain().replace(/(n11 = texelFetch\(uTextures\[(\d+)\], b, 0\)\.r;\n)/g,
    (all, line, t) => line + `        if (vLit > 0.5 && vLit < 1.5) litG = litGrad(uTextures[${t}], uv);\n`);
}
function litPalVert() {
  let v = splice(VERT, 'flat out float vPalRow;\n', LIT_VERT_DECL);
  /* the lit flag rides as 256 rows more (packedId); v2.3.6963: lit by its
     own colours, 512 more (vLit 2) */
  v = splice(v, '    vTextureId = tid - vPalRow * 16.0;\n', '    vLit = vPalRow > 511.5 ? 2.0 : (vPalRow > 255.5 ? 1.0 : 0.0);\n    vPalRow -= 256.0 * vLit;\n');
  return litVertEnd(v);
}
const LIT_FRAG_TOP = `    highp vec2 uvDx = dFdx(vUV);\n    highp vec2 uvDy = dFdy(vUV);\n    highp vec2 litG = vec2(0.0);\n`;
function litPalFrag() {
  let f = splice(FRAG, 'uniform highp sampler2D uPalAtlas;\n', LIT_FRAG_DECL);
  f = f.replace(/void main\(void\) \{\n/, (m) => m + LIT_FRAG_TOP);
  f = f.replace(chain(), () => chainLit());
  f = litBlend(f);
  f = splice(f, LIT_BLEND + '\n', LIT_APPLY);
  return f;
}
function litOneVert() {
  let v = splice(ONE_VERT, 'flat out float vCode;\n', LIT_VERT_DECL);
  /* the lit flag rides as 256 codes more (oneId); v2.3.6963: by its own
     colours, 512 more (vLit 2) */
  v = splice(v, `    vTextureId = tid - vCode * ${ONE_ID_K}.0;\n`, '    vLit = vCode > 513.5 ? 2.0 : (vCode > 257.5 ? 1.0 : 0.0);\n    vCode -= 256.0 * vLit;\n');
  return litVertEnd(v);
}
function litOneFrag() {
  let f = splice(ONE_FRAG, 'uniform highp sampler2D uPalAtlas;\n', LIT_FRAG_DECL);
  f = splice(f, '    highp vec2 uvDy = dFdy(vUV);\n', '    highp vec2 litG = vec2(0.0);\n');
  f = f.replace(chain(), () => chainLit());
  f = litBlend(f);
  f = splice(f, LIT_BLEND + '\n', LIT_APPLY);
  return f;
}
/* v2.3.6963 (card LIT, PR 4): the blend's four colours kept, so a picture
   lit by its own colours (vLit 2: the Wheel's ground) reads its slope from
   them with no read more (litShape.js LIT_BLEND) */
function litBlend(f) {
  if (f.indexOf(BLEND) < 0) { _litSpliceMiss++; return f; }
  return f.replace(BLEND, () => LIT_BLEND);
}
/** v2.3.6963: the programs' texts, flat and lit (server/test/lit-ground.test.mjs) */
export function paletteProgramTexts() {
  return { flat: [VERT, FRAG, ONE_VERT, ONE_FRAG], lit: [litPalVert(), litPalFrag(), litOneVert(), litOneFrag()] };
}
/** v2.3.6960: every lit splice found its line (else the flat programs) */
export function litSpliced() {
  _litSpliceMiss = 0;
  const texts = [litPalVert(), litPalFrag(), litOneVert(), litOneFrag()];
  return _litSpliceMiss === 0 && texts[1].indexOf('litGrad(uTextures[0]') > 0 && texts[3].indexOf('litGrad(uTextures[14]') > 0
    && texts[1].indexOf('litColGrad(') > 0 && texts[3].indexOf('litColGrad(') > 0;   /* v2.3.6963 */
}
let _litOk = null;
const litReady = () => {
  if (_litOk === null) _litOk = litSpliced();
  return _litOk && litOn();
};

/* v2.3.6963: what a picture's id carries for the lit programs -- 256 for a
   shape under it, 512 to be lit by its own colours (the ground), 0 flat, and
   always 0 while the flat programs draw (`?lit=0`: today's ids exactly).
   The one program's codes run to 2 + 255 + 512 = 769: 64 x 769 + 15 =
   49,231, inside Pixi's 16 bits */
export function litAdd(P) {
  if (!P || !(P.lit || P.litCol) || !litReady()) return 0;
  return P.lit ? 256 : 512;
}
const _batchShaders = { flat: null, lit: null };
function batchShader() {
  const lit = litReady();
  const k = lit ? 'lit' : 'flat';
  if (_batchShaders[k]) return _batchShaders[k];
  const units = new Int32Array(SLOTS);
  for (let i = 0; i < SLOTS; i++) units[i] = i;
  const resources = {
    paletteSamplers: new UniformGroup({
      uTextures: { value: units, type: 'i32', size: SLOTS },
      uPalAtlas: { value: SLOTS, type: 'i32' },
    }, { isStatic: true }),
  };
  if (lit) resources.litUniforms = litUniforms;
  _batchShaders[k] = new Shader({
    glProgram: lit ? GlProgram.from({ vertex: litPalVert(), fragment: litPalFrag(), name: 'bt-palette-batch-lit' })
      : GlProgram.from({ vertex: VERT, fragment: FRAG, name: 'bt-palette-batch' }),
    resources,
  });
  _batchShaders[k]._btLit = lit;
  return _batchShaders[k];
}

/* the slot and the colours' row, in the vertex's 16-bit texture id.
   v2.3.6960: and, for the lit program, 256 rows more for a picture with a
   shape (rows are 0..255) */
function packedId(el, slot, litPack) {
  const src = el.texture && el.texture._source;
  const P = src && src._btPal;
  const row = P ? (el.texture._treeRow ?? P.row) + (litPack ? litAdd(P) : 0) : 0;
  return (((slot + 16 * row) << 16) | (el.roundPixels & 65535)) >>> 0;
}

class PaletteBatcher extends DefaultBatcher {
  constructor() {
    super({ maxTextures: SLOTS });
    this.name = PAL_BATCHER;
    this._btLitPack = true;   /* v2.3.6960: the clip, hair-clip and fill batchers below draw flat */
  }
  /* v2.3.6960: the program of the moment, lit or flat (litOn can turn off
     after a batcher was made: a link or a self-test that failed); the
     subclasses' own programs as they set them */
  get shader() { return this._btOwnShader || (this._btLitPack ? batchShader() : null); }
  set shader(v) { if (this._btLitPack === false) this._btOwnShader = v; }
  packQuadAttributes(el, f32, u32, idx, slot) {
    /* DefaultBatcher's -- and so formShade's corners (formShade.js patches it) */
    super.packQuadAttributes(el, f32, u32, idx, slot);
    const v = packedId(el, slot, this._btLitPack);
    u32[idx + 5] = v; u32[idx + 11] = v; u32[idx + 17] = v; u32[idx + 23] = v;
  }
  packAttributes(el, f32, u32, idx, slot) {
    super.packAttributes(el, f32, u32, idx, slot);
    const v = packedId(el, slot, this._btLitPack);
    for (let i = 0, n = el.attributeSize; i < n; i++) u32[idx + i * 6 + 5] = v;
  }
  /* every batch: its pictures in slots 0.., the empty texture in any left,
     the atlas in the slot after (GlBatchAdaptor binds slot i to unit i) */
  _finishBatch(batch, indexStart, indexSize, textureBatch, blendMode, topology, instructionSet, action, elements) {
    const empty = Texture.EMPTY.source;
    for (let k = textureBatch.count; k < SLOTS; k++) textureBatch.textures[k] = empty;
    textureBatch.textures[SLOTS] = atlas().source;
    textureBatch.count = SLOTS + 1;
    super._finishBatch(batch, indexStart, indexSize, textureBatch, blendMode, topology, instructionSet, action, elements);
  }
  /* (one shader for every batcher of this kind: never Pixi's to resize) */
  _updateMaxTextures() {}
  destroy() {
    this.shader = null;
    super.destroy();
  }
}
PaletteBatcher.extension = { type: [ExtensionType.Batcher], name: PAL_BATCHER };
extensions.add(PaletteBatcher);

/* ═══ v2.3.3707: A PICTURE OF COLOUR NUMBERS AS A STENCIL'S SHAPE ═══
   A monster behind one of the Wheel's things is drawn over it as a silhouette,
   clipped to the thing's own shape through the stencil (monsterSilhouette.js):
   the thing's picture drawn into the stencil only, its see-through texels
   thrown away.  Pixi's own program cannot read these pictures (one byte a
   texel, a colour's number: every texel would count), so this is the program
   above with a discard, as hairClip.js's clip program is Pixi's own with one.
   Routed by the sprite itself (hairClip.js, `_btClipAlpha`). */
export const PAL_CLIP_BATCHER = 'bt-palette-clip';
const FRAG_CLIP = FRAG.replace('    finalColor = outColor * vColor;', '    if (outColor.a < 0.5) discard;\n    finalColor = outColor * vColor;');
/* v2.3.5562 (card P's backlog, traits-hairmasks): a hat's hair mask as colour
   numbers (p256.js HAIRMASKS), the hair's stencil shape (hairClip.js
   `_btClipMask`): cut on the very line hairClip.js's own clip program cuts
   the picture's (`a * r` under a half: the silhouettes are white, so the
   alpha squared), not this program's alpha under a half */
export const PAL_HAIR_CLIP_BATCHER = 'bt-palette-hairclip';
const FRAG_HAIR_CLIP = FRAG.replace('    finalColor = outColor * vColor;', '    if (outColor.a * outColor.r < 0.5) discard;\n    finalColor = outColor * vColor;');
const _clipShaders = {};
function clipBatchShader(prog = { fragment: FRAG_CLIP, name: 'bt-palette-clip' }) {
  const name = prog.name;
  if (_clipShaders[name]) return _clipShaders[name];
  const units = new Int32Array(SLOTS);
  for (let i = 0; i < SLOTS; i++) units[i] = i;
  _clipShaders[name] = new Shader({
    glProgram: GlProgram.from({ vertex: VERT, fragment: prog.fragment, name }),
    resources: {
      paletteSamplers: new UniformGroup({
        uTextures: { value: units, type: 'i32', size: SLOTS },
        uPalAtlas: { value: SLOTS, type: 'i32' },
      }, { isStatic: true }),
    },
  });
  return _clipShaders[name];
}
class PaletteClipBatcher extends PaletteBatcher {
  constructor() {
    super();
    this.name = PAL_CLIP_BATCHER;
    this._btLitPack = false;   /* v2.3.6960: flat, its own program */
    this.shader = clipBatchShader();
  }
}
PaletteClipBatcher.extension = { type: [ExtensionType.Batcher], name: PAL_CLIP_BATCHER };
extensions.add(PaletteClipBatcher);
class PaletteHairClipBatcher extends PaletteBatcher {
  constructor() {
    super();
    this.name = PAL_HAIR_CLIP_BATCHER;
    this._btLitPack = false;   /* v2.3.6960: flat, its own program */
    this.shader = clipBatchShader({ fragment: FRAG_HAIR_CLIP, name: 'bt-palette-hairclip' });
  }
}
PaletteHairClipBatcher.extension = { type: [ExtensionType.Batcher], name: PAL_HAIR_CLIP_BATCHER };
extensions.add(PaletteHairClipBatcher);
/** v2.3.3707: the clip program (did it link? the silhouettes' prewarm) */
export function paletteClipProgram() { return clipBatchShader().glProgram; }
/** v2.3.3707: the discard is in it (the line it rides on was found) */
export function paletteClipMade() { return FRAG_CLIP !== FRAG && FRAG_HAIR_CLIP !== FRAG; }   /* v2.3.5562: and the hair masks' */

/* ═══ v2.3.3447: ONE DRAWING PROGRAM FOR EVERY SPRITE ═══
   The owner: "iterate on what best improves framerate without loss of quality
   (or negligible loss) for phone gameplay (iPhone, android)".  Three batchers
   draw the world's sprites, each with its own program on the GPU: Pixi's own
   ('default'), the characters' sharp pixels ('sharp', sharpPixels.js) and the
   Wheel's colour numbers (this file's).  Depth order interleaves them -- a
   tree, a monster, a tree, the player -- and a batch ends wherever the next
   sprite belongs to another batcher, so a fight's frame was ~68 batches with
   the program switched ~51 times (mp-phoneframe's draw-list census), each a
   draw call, a program and its vertex arrays bound again, every texture slot
   bound again: the per-draw work a phone's graphics driver spends the most on.
   So one batcher, ONE_BATCHER, draws all three kinds, and its program does
   each kind's own reading, chosen by a code in the vertex's texture id
   (slot + 64 x code: 0 Pixi's plain read, 1 the sharp read, 2 + row the
   colour numbers with their colours' row) -- each branch the very lines of
   the program it replaces, so a sprite comes out as it did.  The atlas of
   colours stays bound in the last texture unit; a batch binds only its own
   pictures (GlBatchAdaptor's execute, below).  WebGL2 only, as the other two;
   built behind the loading screen (setOneBatchRenderer) and, if it does not
   link there, the three programs as before.  `?onebatch=0` is the three
   programs, to compare (mp-onebatch).
   NOT WHERE THE PICTURE IS DRAWN IN SOFTWARE: a software rasterizer runs
   every branch of a program for every pixel, the ones no pixel takes too --
   measured on the QA box's SwiftShader, a full-screen read inside a branch
   whose other side (15 slots of 5 reads, never taken) cost 3-5x the read on
   its own, as much as the other side alone (TRAPS §225) -- so there the one
   program pays all three reads for every pixel, and the QA phone drew 4.1
   frames a second against 9.2 (mp-phoneframe).  A phone's graphics chip
   skips a branch that every pixel of a quad agrees on, as Pixi's own batch
   program counts on (its chain of 16 picture slots).  So a renderer that
   names itself software keeps the three programs (oneBatchChoice), and
   `?onebatch=1` draws with the one anyway (mp-onebatch).
   v2.3.3894: AND EVERY OTHER CHIP KEEPS THE THREE TOO, unless the address
   asks for the one (`?onebatch=1`).  The owner's iPhone, a bow or a staff
   carried: in the four facings that draw the weapon behind the body (SW, W,
   NW, N) the legs flickered out, and `?onebatch=0` cured it -- "This one
   fixed it ... it was just the weapon switching".  The day before, the same
   four facings lost the whole body on that phone (v2.3.3864).  This box
   cannot see it: here the one program draws the frame the three do, to the
   pixel, and a GL audit of the bow in those facings found every texture
   unit holding what Pixi believes it holds and no GL error, the player's
   body and bow both drawn by this program.  So it is the phone's chip
   running this program, and the three are what drew the game until
   2026-10-18 (a fight's frame ~70 draw calls again, not ~30). */
/* ═══ v2.3.5016: ...AND ON A PHONE OR TABLET IT IS ON AGAIN ═══
   The owner, 2026-11-13, after the measurement (one program against three,
   the same held frame: BroTown 59-69 -> 45-46 batches a frame and 40-48 ->
   22-23 program switches; eight armoured players 76 -> 61-65 and 57 -> 37-41;
   the picture identical, 0 px) and trying `?onebatch=1` on the iPhone:
   "Everything looks fine to me make 1 program the default".  So the one
   program is the default again -- on phones and tablets, the chip it was
   tried on.  A Windows or Mac computer keeps the three unless asked: its
   browsers build programs through ANGLE, whose compilers took minutes over
   the look palette's (lookPaletteChoice.js, the owner's laptop at 75%), this
   one has never been built there, and a computer's chip draws the three's
   ~70 calls with ease.  A software renderer keeps the three (TRAPS §225).
   `?onebatch=0` the three anywhere; `?onebatch=1` the one anywhere. */
export const ONE_BATCHER = 'bt-one';
const ONE_ID_K = 64;   /* the texture id: slot + 64 x code (Pixi's is 16 bits) */
/** v2.3.3447: one program or three, from the address (`onebatch=0|1` wins)
 *  and the renderer's name -- {on, why}.  Pure, so the QA probe asks it
 *  about chips this box is not (mp-onebatch).  v2.3.3894: the three on
 *  every chip unless the address asks for the one (`why` 'default').
 *  v2.3.5016: the one by default, but on a Windows or Mac computer (`os`:
 *  deviceProfile()'s { windows, mac }, why 'computer') and a software
 *  renderer ('software').
 *  v2.3.5228 (card O PR 8): after the address, the lanes' `program` knob:
 *  'one' in every lane, pinned to 'three' by drawLanes.js's OVERRIDES where
 *  the renderer draws in software or the device is a computer -- each asked
 *  of deviceProfile.js (devAsk), the software list (SOFT_GL) kept there
 *  alone.  The same answers and whys (server/test/one-program.test.mjs). */
export function oneBatchChoice(search, renderer, os) {
  /* v2.3.5232 (card O PR 12): the value through the page's one reader (none
     handed in: the page's) */
  const v = typeof search === 'string' ? readerFor(search).swValue('onebatch') : swValue('onebatch');
  if (v === '0' || v === '1') return { on: v === '1', why: 'address' };
  const ask = devAsk({ renderer: renderer || '', windows: !!(os && os.windows), mac: !!(os && os.mac) });
  return askingAs(ask, () => {
    const pin = pinOf('program');
    return { on: laneKnob('program') === 'one', why: pin ? pin.when : 'default' };
  });
}
/* the chip's own name: v2.3.5227, asked of the device profile
   (game/deviceProfile.js rendererName: the one place a device is asked,
   card O PR 7), the same answer as the copy that was here */
let _oneWanted = null;        /* oneBatchChoice's answer for this page's renderer */
let _oneRoute = false;        /* sprites sent to ONE_BATCHER: while it is tried, and once it linked */
let _oneOk = null;            /* null: not tried; true: linked; false: the three programs */
const _oneStats = { linkError: null, prewarmed: false, why: null, renderer: null };
export function oneBatchOn() { return _oneRoute && _oneOk === true; }
let _oneR = null;             /* the renderer it was built for (setOneBatchRenderer) */

/** v2.3.3447: one program (true) or the three (false), live, for this page
 *  only -- the Speed test's "the old way" step (game/speedTest.js).  The
 *  choice is made where a sprite meets its batcher, so every draw list in the
 *  scene is marked to be built again and the next frame is drawn the new
 *  way.  Off is always allowed; on only where the one program linked. */
export function setOneBatchLive(on) {
  _oneRoute = !!on && _oneOk === true;
  const mark = (c) => {
    if (!c || c.destroyed) return;
    if (c.renderGroup) c.renderGroup.structureDidChange = true;
    const k = c.children;
    if (k) for (let i = 0; i < k.length; i++) mark(k[i]);
  };
  try { mark(_oneR && _oneR.lastObjectRendered); } catch (e) { /* next build picks it up */ }
  return _oneRoute;
}

/* v2.3.6960 (card LIT): lit off from now on, and every draw list built again
   so no sprite keeps the lit flag its vertices were packed with (the flat
   programs read it as a row of colours) */
function litFallback(why) {
  litOff(why);
  const mark = (c) => {
    if (!c || c.destroyed) return;
    if (c.renderGroup) c.renderGroup.structureDidChange = true;
    const k = c.children;
    if (k) for (let i = 0; i < k.length; i++) mark(k[i]);
  };
  try { mark((_oneR || _renderer) && (_oneR || _renderer).lastObjectRendered); } catch (e) { /* next build picks it up */ }
}

const ONE_VERT = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
in vec4 aColor;
in vec2 aTextureIdAndRound;
out vec4 vColor;
out highp vec2 vUV;
flat out float vTextureId;
flat out float vCode;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform vec4 uWorldColorAlpha;
uniform vec2 uResolution;
vec2 roundPixels(vec2 position, vec2 targetSize)
{
    return (floor(((position * 0.5 + 0.5) * targetSize) + 0.5) / targetSize) * 2.0 - 1.0;
}
void main(void){
    mat3 worldTransformMatrix = uWorldTransformMatrix;
    mat3 modelMatrix = mat3(
        1.0, 0.0, 0.0,
        0.0, 1.0, 0.0,
        0.0, 0.0, 1.0
      );
    vec2 position = aPosition;
    vec2 uv = aUV;
    vColor = vec4(1.);
    vColor *= vec4(aColor.rgb * aColor.a, aColor.a);
    float tid = aTextureIdAndRound.y;
    vCode = floor(tid / ${ONE_ID_K}.0 + 0.001);
    vTextureId = tid - vCode * ${ONE_ID_K}.0;
    vUV = uv;
    mat3 modelViewProjectionMatrix = uProjectionMatrix * worldTransformMatrix * modelMatrix;
    gl_Position = vec4((modelViewProjectionMatrix * vec3(position, 1.0)).xy, 0.0, 1.0);
    vColor *= uWorldColorAlpha;
    if(aTextureIdAndRound.x == 1.)
    {
        gl_Position.xy = roundPixels(gl_Position.xy, uResolution);
    }
}
`;

/* each slot's read, one chain a kind (GLSL ES 3.00 indexes sampler arrays by
   constants only, as the three programs' own chains do) */
function oneChain(read) {
  const out = [];
  for (let t = 0; t < SLOTS; t++) {
    if (t > 0) out.push('else');
    if (t < SLOTS - 1) out.push(`if (vTextureId < ${t}.5)`);
    out.push(read(t));
  }
  return out.join('\n');
}
const ONE_FRAG = `#version 300 es
in vec4 vColor;
in highp vec2 vUV;
flat in float vTextureId;
flat in float vCode;
out vec4 finalColor;
uniform highp sampler2D uTextures[${SLOTS}];
uniform highp sampler2D uPalAtlas;
highp vec4 colourOf(highp float n, highp int row)
{
    return texelFetch(uPalAtlas, ivec2(int(n * 255.0 + 0.5), row), 0);
}
${SHARP_SAMPLE_GLSL.replace('vec4 sharpSample(sampler2D tex', 'vec4 sharpSample(highp sampler2D tex').replace(/\bvec2 /g, 'highp vec2 ')}
void main(void) {
    /* v2.3.4994: highp, the sharp read's place and slopes as the look
       program's (v2.3.3864: on an iPhone mediump is 16 bits, 1/2048 of a
       texture -- more than a texel on a wide strip -- and the look program
       lost the body in the four facings that lost the legs here) */
    highp vec2 uvDx = dFdx(vUV);
    highp vec2 uvDy = dFdy(vUV);
    vec4 outColor;
    if (vCode < 0.5) {
${oneChain((t) => `{\n    outColor = texture(uTextures[${t}], vUV);\n}`)}
    } else if (vCode < 1.5) {
${oneChain((t) => `{\n    outColor = sharpSample(uTextures[${t}], vUV, uvDx, uvDy);\n}`)}
    } else {
    highp vec2 uv = vUV;
    highp vec2 f = vec2(0.0);
    highp float n00 = 0.0, n10 = 0.0, n01 = 0.0, n11 = 0.0;
${chain()}
    highp int row = int(vCode - 2.0 + 0.5);
${BLEND}
    outColor = c;
    }
    finalColor = outColor * vColor;
}
`;

const _oneShaders = { flat: null, lit: null };
function oneShader() {
  /* v2.3.6960: lit or flat, as batchShader (litShape.js) */
  const lit = litReady();
  const k = lit ? 'lit' : 'flat';
  if (_oneShaders[k]) return _oneShaders[k];
  const units = new Int32Array(SLOTS);
  for (let i = 0; i < SLOTS; i++) units[i] = i;
  const resources = {
    oneSamplers: new UniformGroup({
      uTextures: { value: units, type: 'i32', size: SLOTS },
      uPalAtlas: { value: SLOTS, type: 'i32' },
    }, { isStatic: true }),
  };
  if (lit) resources.litUniforms = litUniforms;
  _oneShaders[k] = new Shader({
    glProgram: lit ? GlProgram.from({ vertex: litOneVert(), fragment: litOneFrag(), name: 'bt-one-batch-lit' })
      : GlProgram.from({ vertex: ONE_VERT, fragment: ONE_FRAG, name: 'bt-one-batch' }),
    resources,
  });
  _oneShaders[k]._btLit = lit;
  return _oneShaders[k];
}

/* the slot and the kind, in the vertex's 16-bit texture id.  v2.3.6960: a
   picture with a shape, for the lit program, 256 codes more (codes 2..257
   are the 256 rows; 64 x 513 + 15 still fits Pixi's 16 bits) */
function oneId(el, slot) {
  const src = el.texture && el.texture._source;
  const P = src && src._btPal;
  const code = (P && !src.destroyed) ? 2 + (el.texture._treeRow ?? P.row) + litAdd(P) : (el._btSharp ? 1 : 0);
  return (((slot + ONE_ID_K * code) << 16) | (el.roundPixels & 65535)) >>> 0;
}

class OneBatcher extends DefaultBatcher {
  constructor() {
    super({ maxTextures: SLOTS });
    this.name = ONE_BATCHER;
  }
  /* v2.3.6960: the program of the moment, lit or flat (litShape.js) */
  get shader() { return oneShader(); }
  set shader(v) { /* always oneShader()'s */ }
  packQuadAttributes(el, f32, u32, idx, slot) {
    /* DefaultBatcher's -- and so formShade's corners (formShade.js patches it) */
    super.packQuadAttributes(el, f32, u32, idx, slot);
    const v = oneId(el, slot);
    u32[idx + 5] = v; u32[idx + 11] = v; u32[idx + 17] = v; u32[idx + 23] = v;
  }
  packAttributes(el, f32, u32, idx, slot) {
    super.packAttributes(el, f32, u32, idx, slot);
    const v = oneId(el, slot);
    for (let i = 0, n = el.attributeSize; i < n; i++) u32[idx + i * 6 + 5] = v;
  }
  /* (one shader for every batcher of this kind: never Pixi's to resize) */
  _updateMaxTextures() {}
  destroy() {
    this.shader = null;
    super.destroy();
  }
}
OneBatcher.extension = { type: [ExtensionType.Batcher], name: ONE_BATCHER };
extensions.add(OneBatcher);

/* a batch of ONE_BATCHER's binds its own pictures, slot i to unit i as Pixi
   does, and the atlas of colours to the unit after the last.  (Until
   v2.3.4994 not the empty picture into every slot it leaves, which bound a
   texture again for every slot a smaller batch left after a bigger one: a
   slot it leaves kept what it had, "nothing this batch draws reads it" --
   true of what is drawn, not of what a chip checks; below.) */
/* v2.3.6960 (card LIT): a batched program's uniforms are synced once, when
   it is first bound (GlBatchAdaptor's _didUploadHash): the light's, which
   change with the hour and the lamps, are sent again at each batch's start
   -- only when litShape.js said they changed (a static group's dirty id) */
{
  const P = GlBatchAdaptor.prototype;
  const start = P.start;
  P.start = function (batchPipe, geometry, shader) {
    start.call(this, batchPipe, geometry, shader);
    if (shader && shader._btLit) batchPipe.renderer.shader.updateUniformGroup(litUniforms);
  };
}
{
  const P = GlBatchAdaptor.prototype;
  const exec = P.execute;
  P.execute = function (batchPipe, batch) {
    if (!batch || !batch.batcher || batch.batcher.name !== ONE_BATCHER) return exec.call(this, batchPipe, batch);
    const renderer = batchPipe.renderer;
    this._tempState.blendMode = batch.blendMode;
    renderer.state.set(this._tempState);
    const textures = batch.textures.textures;
    for (let i = 0; i < batch.textures.count; i++) renderer.texture.bind(textures[i], i);
    /* v2.3.4994: and the empty picture into every slot it leaves, as the
       palette's and the look's batchers do.  Off by default since a phone's
       chip lost a bro's legs with it (TRAPS §260), with the cause never found;
       the first suspect (lane P4, docs/specs/one-batch.md "v2.3.4994") is
       here: the program declares all fifteen samplers, and on a chip that
       checks every one a draw can see (Metal under WebKit), a slot left on a
       picture that is not drawable now -- freed, half sent, or the frame's
       own target -- may cost the whole draw, whichever piece it was.  A slot
       already empty costs nothing (Pixi skips a bind it already has). */
    const empty = Texture.EMPTY.source;
    for (let i = batch.textures.count; i < SLOTS; i++) renderer.texture.bind(empty, i);
    renderer.texture.bind(atlas().source, SLOTS);
    renderer.geometry.draw(batch.topology, batch.size, batch.start);
  };
}

/* ═══ WHICH BATCHER DRAWS A SPRITE OR A MESH: BY ITS TEXTURE ═══
   Decided where every batchable meets the batcher (BatcherPipe.addToBatch),
   which is also where sharpPixels.js sends a figure's quads to its 'sharp'
   batcher: that wraps this (it is installed later, after app.init), so it
   decides first and this has the last word -- a picture kept as numbers can
   be drawn by nothing else.  A texture swapped to or from one of these
   rebuilds the frame's draw list (validateRenderable true), as a swap to a
   texture outside the batch already does; only a swap ACROSS that line does
   (a figure's every frame is a swap, and must not rebuild). */
const palTex = (tex) => !!(tex && tex._source && tex._source._btPal && !tex._source.destroyed);
let _patched = false;
function patchPipes() {
  if (_patched) return;
  _patched = true;
  {
    const P = BatcherPipe.prototype;
    const add = P.addToBatch;
    P.addToBatch = function (obj, instructionSet) {
      if (obj) {
        if (palTex(obj.texture)) obj.batcherName = PAL_BATCHER;
        else if (obj.batcherName === PAL_BATCHER) obj.batcherName = 'default';
        /* v2.3.3447: the three batchers' sprites to the one (sharpPixels.js
           decided 'sharp' or 'default' first, this file the colour numbers);
           a sprite routed there before and not decided again this time (a
           mesh, a shape) keeps it */
        const n = obj.batcherName;
        if (_oneRoute) {
          if (n === 'default' || n === 'sharp' || n === PAL_BATCHER) { obj._btSharp = n === 'sharp'; obj.batcherName = ONE_BATCHER; }
          // v2.3.7090: on iPhone the body can drop out when the weapon
          // draws behind it (SW/W/NW, TRAPS §260). Give the local body
          // its own draw in slot zero, even as the held item changes
          // sides. Keep the same shader, tint, transforms and layer order.
          if (obj.batcherName === ONE_BATCHER && obj.renderable?._btLocalBody) {
            this.break(instructionSet);
            add.call(this, obj, instructionSet);
            this.break(instructionSet);
            return;
          }
        } else if (n === ONE_BATCHER) {
          obj.batcherName = obj._btSharp ? 'sharp' : (palTex(obj.texture) ? PAL_BATCHER : 'default');
        }
      }
      return add.call(this, obj, instructionSet);
    };
  }
  {
    const P = SpritePipe.prototype;
    const valid = P.validateRenderable;
    P.validateRenderable = function (sprite) {
      const b = this._getGpuSprite(sprite);
      /* (one batcher draws both kinds: no line to cross, v2.3.3447) */
      if (b.batcherName !== ONE_BATCHER && (b.batcherName === PAL_BATCHER) !== palTex(sprite._texture)) return true;
      return valid.call(this, sprite);
    };
  }
  {
    const P = MeshPipe.prototype;
    const valid = P.validateRenderable;
    P.validateRenderable = function (mesh) {
      const md = this._getMeshData(mesh);
      if (md.batched && mesh.batched) {
        const b = this._getBatchableMesh(mesh);
        if (b.batcherName !== ONE_BATCHER && (b.batcherName === PAL_BATCHER) !== palTex(mesh._texture)) return true;
      }
      return valid.call(this, mesh);
    };
  }
  /* ═══ UPLOADED AT ITS SIZE IN PIXELS ═══
     Pixi uploads a buffer at the source's width and height in POINTS -- its
     pixels over its resolution -- which is right only at resolution 1.  An
     object page is resolution 2 (its sheet's meta.scale, as the picture it
     was), so it went up as a quarter of itself read with half its rows'
     length: every row sheared (the first phone picture of this, every
     building in diagonal streaks).  One of these is uploaded at its pixels;
     every other buffer exactly as Pixi does it. */
  {
    const U = glUploadBufferImageResource;
    const up = U.upload;
    U.upload = function (source, glTexture, gl, webGLVersion, targetOverride, forceAllocation = false) {
      if (_atlas && source === _atlas.source && !forceAllocation && _atlas.dirtyRow >= 0 && glTexture.width === ATLAS_W && glTexture.height === ATLAS_ROWS) {
        const r = _atlas.dirtyRow;
        const o = r * ATLAS_W * 4;
        gl.texSubImage2D(targetOverride || glTexture.target, 0, 0, r, ATLAS_W, 1, glTexture.format, glTexture.type, _atlas.data.subarray(o, o + ATLAS_W * 4));
        return;
      }
      if (!source || !source._btPal) return up.call(this, source, glTexture, gl, webGLVersion, targetOverride, forceAllocation);
      /* v2.3.5257: a strip kept deflated a frame at a time (framePack.js) is
         whole again before a chip is sent it (a second renderer, Pixi's
         collector having let it go); packed again once the chip has it */
      if (typeof source.__btFPUnpack === 'function') { try { source.__btFPUnpack(source); } catch (e) { /* sent as it is */ } }
      const target = targetOverride || glTexture.target;
      const w = source.pixelWidth, h = source.pixelHeight;
      if (!forceAllocation && glTexture.width === w && glTexture.height === h) {
        gl.texSubImage2D(target, 0, 0, 0, w, h, glTexture.format, glTexture.type, source.resource);
      } else {
        gl.texImage2D(target, 0, glTexture.internalFormat, w, h, 0, glTexture.format, glTexture.type, source.resource);
      }
      glTexture.width = w;
      glTexture.height = h;
    };
  }
  /* a mesh too big to batch (over 100 points) is drawn on its own by
     GlMeshAdaptor's shader: one of these is drawn by its palette twin */
  {
    const P = GlMeshAdaptor.prototype;
    const exec = P.execute;
    P.execute = function (meshPipe, mesh) {
      if (!mesh._shader && mesh.texture && isPaletteSource(mesh.texture.source)) return paletteMeshExecute(meshPipe, mesh);
      return exec.call(this, meshPipe, mesh);
    };
  }
}
patchPipes();

/* ── the unbatched mesh (Pixi's mesh shader, the lookup replaced) ── */
const MESH_VERT = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec4 vColor;
out highp vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform vec4 uWorldColorAlpha;
uniform vec2 uResolution;
uniform mat3 uTransformMatrix;
uniform vec4 uColor;
uniform float uRound;
uniform mat3 uTextureMatrix;
vec2 roundPixels(vec2 position, vec2 targetSize)
{
    return (floor(((position * 0.5 + 0.5) * targetSize) + 0.5) / targetSize) * 2.0 - 1.0;
}
void main(void){
    mat3 worldTransformMatrix = uWorldTransformMatrix;
    mat3 modelMatrix = mat3(
        1.0, 0.0, 0.0,
        0.0, 1.0, 0.0,
        0.0, 0.0, 1.0
      );
    vec2 position = aPosition;
    vec2 uv = aUV;
    vColor = vec4(1.);
    vColor *= uColor;
    modelMatrix = uTransformMatrix;
    uv = (uTextureMatrix * vec3(uv, 1.0)).xy;
    vUV = uv;
    mat3 modelViewProjectionMatrix = uProjectionMatrix * worldTransformMatrix * modelMatrix;
    gl_Position = vec4((modelViewProjectionMatrix * vec3(position, 1.0)).xy, 0.0, 1.0);
    vColor *= uWorldColorAlpha;
    if(uRound == 1.)
    {
        gl_Position.xy = roundPixels(gl_Position.xy, uResolution);
    }
}
`;
const MESH_FRAG = `#version 300 es
in vec4 vColor;
in highp vec2 vUV;
out vec4 finalColor;
uniform highp sampler2D uTexture;
uniform highp sampler2D uPalAtlas;
uniform highp float uPalRow;
highp vec4 colourOf(highp float n, highp int row)
{
    return texelFetch(uPalAtlas, ivec2(int(n * 255.0 + 0.5), row), 0);
}
void main(void) {
    highp vec2 uv = vUV;
    highp vec2 f = vec2(0.0);
    highp float n00 = 0.0, n10 = 0.0, n01 = 0.0, n11 = 0.0;
    {
        highp ivec2 sz = textureSize(uTexture, 0);
        highp vec2 tc = uv * vec2(sz) - 0.5;
        highp vec2 fl = floor(tc);
        f = tc - fl;
        highp ivec2 mx = sz - 1;
        highp ivec2 a = clamp(ivec2(fl), ivec2(0), mx);
        highp ivec2 b = clamp(ivec2(fl) + 1, ivec2(0), mx);
        n00 = texelFetch(uTexture, a, 0).r;
        n10 = texelFetch(uTexture, ivec2(b.x, a.y), 0).r;
        n01 = texelFetch(uTexture, ivec2(a.x, b.y), 0).r;
        n11 = texelFetch(uTexture, b, 0).r;
    }
    highp int row = int(uPalRow + 0.5);
${BLEND}
    vec4 outColor = c;
    finalColor = outColor * vColor;
}
`;
let _meshShader = null;
function meshShader() {
  if (_meshShader) return _meshShader;
  _meshShader = new Shader({
    glProgram: GlProgram.from({ vertex: MESH_VERT, fragment: MESH_FRAG, name: 'bt-palette-mesh' }),
    resources: {
      uTexture: Texture.EMPTY.source,
      uPalAtlas: Texture.EMPTY.source,
      textureUniforms: { uTextureMatrix: { type: 'mat3x3<f32>', value: new Matrix() } },
      paletteUniforms: { uPalRow: { type: 'f32', value: 0 } },
    },
  });
  return _meshShader;
}
function paletteMeshExecute(meshPipe, mesh) {
  const renderer = meshPipe.renderer;
  const shader = meshShader();
  const texture = mesh.texture, source = texture.source;
  shader.resources.uTexture = source;
  shader.resources.uSampler = source.style;
  shader.resources.uPalAtlas = atlas().source;
  shader.resources.textureUniforms.uniforms.uTextureMatrix = texture.textureMatrix.mapCoord;
  shader.resources.paletteUniforms.uniforms.uPalRow = texture._treeRow ?? source._btPal.row;
  shader.groups[100] = renderer.globalUniforms.bindGroup;
  shader.groups[101] = meshPipe.localUniformsBindGroup;
  renderer.encoder.draw({ geometry: mesh._geometry, shader, state: mesh.state });
}

/* ═══ BUILT BEHIND THE LOADING SCREEN ═══
   A program is compiled the first time it is drawn (the v2.3.2904 rule), so
   one tiny palette sprite and one unbatched palette mesh are drawn, nearly
   see-through, as the renderer is made -- behind the loading screen -- and
   whether both linked says whether this device draws pictures as numbers. */
function programLinked(r, program) {
  try {
    const gl = r && r.gl;
    const pd = r && r.shader && typeof r.shader._getProgramData === 'function' ? r.shader._getProgramData(program) : null;
    if (!gl || !pd || !pd.program) return false;
    return !!gl.getProgramParameter(pd.program, gl.LINK_STATUS);
  } catch (e) { return false; }
}

/** The renderer, as it is made (pixiRenderer.js): builds the programs here,
 *  and says whether pictures are drawn as numbers. */
export function setPaletteRenderer(r) {
  markLoad('renderer');   /* v2.3.6765: the renderer made (the first only): the readout's 'what the pictures waited for' */
  _renderer = r || null;
  _ok = null;
  /* v2.3.3447: this prewarm must reach the palette program itself -- a
     rebuilt renderer's included, while the old one's ONE_BATCHER routing is
     still on -- so nothing is sent to the one program until
     setOneBatchRenderer has tried it on this renderer */
  _oneRoute = false;
  _oneOk = null;
  if (!_wanted || !webgl2(_renderer)) { _ok = false; setWheelPalette(false); selfSkip('palette', !_wanted ? 'switched off' : 'no WebGL 2'); litNotHere(); return false; }   /* v2.3.6962: + the looks' plan told at once */
  /* v2.3.6960 (card LIT): lit or flat, decided by the address and the chip's
     name before any program is built (litShape.js) */
  setLitRenderer(rendererName(_renderer));
  /* v2.3.5234: the self-test's picture drawn here, first, before the
     prewarm's full screen (copied behind a fence once the programs are known
     to link, below; taken at the top of a later frame) */
  const tT0 = performance.now();
  const wT0 = tT0;   /* the whole warm-up's ms (the self-test's added time: against ?selftest=0) */
  let testRt = null;
  if (selfTestOn()) {
    let ts = null, sp = null;
    try {
      ts = makePaletteSource({ idx: selfIdx(), w: SELF_SIZE, h: SELF_SIZE, stride: SELF_SIZE, rgba: selfPalBytes(), alphaMode: 'premultiplied-alpha', label: 'bt-palette-selftest' });
      if (ts) { sp = new Sprite(new Texture({ source: ts })); testRt = selfDraw(_renderer, sp, RenderTexture); }
    } catch (e) { testRt = null; }
    try { if (sp) sp.destroy(); } catch (e) { /* gone */ }
    try { if (ts) ts.destroy(); } catch (e) { /* gone */ }
  }
  const tMs = performance.now() - tT0;
  let box = null, src = null, mesh = null;
  try {
    src = makePaletteSource({
      idx: new Uint8Array([1, 1, 1, 1]), w: 1, h: 1, stride: 4,
      rgba: new Uint8Array([0, 0, 0, 0, 255, 255, 255, 255]), alphaMode: 'premultiplied-alpha', label: 'bt-palette-prewarm',
    });
    if (!src) throw new Error('no atlas row');
    const tex = new Texture({ source: src });
    box = new Container();
    const s = new Sprite(tex);
    s.width = 2; s.height = 2;
    box.addChild(s);
    /* 101 points: too many to batch, so drawn by the mesh twin */
    const n = 101;
    const v = new Float32Array(n * 2), uv = new Float32Array(n * 2), ix = new Uint32Array((n - 2) * 3);
    for (let i = 0; i < n; i++) { v[i * 2] = (i % 2) * 2; v[i * 2 + 1] = Math.floor(i / 2) * 0.02; uv[i * 2] = i % 2; uv[i * 2 + 1] = 0.5; }
    for (let i = 0; i < n - 2; i++) ix.set([i, i + 1, i + 2], i * 3);
    mesh = new MeshSimple({ texture: tex, vertices: v, uvs: uv, indices: ix });
    box.addChild(mesh);
    box.alpha = 0.001;
    _renderer.render({ container: box });
    _ok = programLinked(_renderer, batchShader().glProgram) && programLinked(_renderer, meshShader().glProgram);
  } catch (e) {
    _ok = false;
    _stats.linkError = String((e && e.message) || e);
  }
  /* v2.3.6960: the lit program would not link here: the flat one, built and
     tried in its place (the light is lost, never the picture) */
  if (!_ok && box && litReady()) {
    litFallback('link');
    try {
      _renderer.render({ container: box });
      _ok = programLinked(_renderer, batchShader().glProgram) && programLinked(_renderer, meshShader().glProgram);
      if (_ok) _stats.linkError = null;
    } catch (e) { _ok = false; _stats.linkError = String((e && e.message) || e); }
  }
  if (!_ok && !_stats.linkError) _stats.linkError = 'the palette programs did not build on this device';
  /* ═══ v2.3.5234: THE SELF-TEST (card O PR 14a; rendering/selfTest.js) ═══
     Linked is not enough: the palette's program drew a known 16 x 16
     picture of colour numbers (above), copied now behind a fence, taken at
     the top of a later frame and held to the same numbers recoloured on the
     CPU.  Wrong, and the colour numbers fall back alone to whole colours:
     paletteOn false from then on, the Wheel's ground worker told so (the
     verdict comes within a few frames, behind the loading screen, whose
     group waits for it).  Not read back at all: kept as today (selfCheck). */
  if (!selfTestOn()) selfSkip('palette', 'no self-test on this page (?selftest=0)');
  else if (_ok) {
    selfQueue('palette', _renderer, testRt, selfRgba(), () => {
      _ok = false;
      litFallback('self');   /* v2.3.6960: and flat, whatever draws next */
      _stats.linkError = 'the palette program drew the wrong picture (the self-test): whole colours';
      setWheelPalette(false);
    }, tMs);
  } else { selfDrop(testRt); selfSkip('palette', 'not built on this device'); }
  /* the Wheel's ground worker, started later, sends pieces as numbers only
     where they are drawn so (a worker already running keeps what it was told:
     a piece it sends as numbers that this cannot draw is turned back into
     colours, wheelGround.js _source) */
  setWheelPalette(paletteOn());
  const geo = mesh && mesh.geometry;
  try { if (box) box.destroy({ children: true }); } catch (e) { /* gone */ }
  try { if (geo) geo.destroy(true); } catch (e) { /* gone */ }
  try { if (src) src.destroy(); } catch (e) { /* gone */ }
  _stats.prewarmed = true;
  _stats.warmMs = Math.round((performance.now() - wT0) * 10) / 10;   /* v2.3.5234 */
  return _ok;
}

/** v2.3.3447: ONE_BATCHER built behind the loading screen, after
 *  setPaletteRenderer (whose own prewarm must reach the palette program):
 *  one plain sprite (and a colour-numbers one, where those are drawn) sent to
 *  it and drawn nearly see-through; it is used if its program linked, else
 *  the three programs, as before. */
export function setOneBatchRenderer(r) {
  _oneOk = null;
  _oneRoute = false;
  _oneR = r || null;
  const name = rendererName(r);
  /* v2.3.5016: which computer, if one (game/deviceProfile.js: asked there, once) */
  let os = null;
  try { const d = deviceProfile(); os = { windows: !!d.windows, mac: !!d.mac }; } catch (e) { os = null; }
  const choice = oneBatchChoice(undefined, name, os);
  _oneWanted = choice.on;
  _oneStats.why = choice.why;
  _oneStats.renderer = name;
  if (!_oneWanted || !webgl2(r)) {
    _oneOk = false;
    selfSkip('one', !_oneWanted ? 'the three programs chosen (' + choice.why + ')' : 'no WebGL 2');
    /* v2.3.5236 (14b): the three programs draw here, the figures' sharp
       read the sharp batcher's: its own self-test (sharpPixels.js) */
    try { sharpSelfTest(r); } catch (e) { /* not tested: drawn as today */ }
    return false;
  }
  let box = null, src = null;
  _oneRoute = true;
  /* v2.3.5234: the self-test's pictures drawn here, first, before the
     prewarm's full screen (copied behind a fence once the program is known
     to link, below; taken at the top of a later frame) */
  const tT0 = performance.now();
  const wT0 = tT0;   /* v2.3.5234: the whole warm-up's ms */
  const want = selfRgba();
  let plain = null, nums = null, tps = null, sharp = null;
  if (selfTestOn()) {
    let sp = null, sn = null;
    try {
      const bs = new BufferImageSource({ resource: want, width: SELF_SIZE, height: SELF_SIZE, alphaMode: 'premultiplied-alpha' });
      sp = new Sprite(new Texture({ source: bs }));
      plain = selfDraw(r, sp, RenderTexture);
      if (paletteOn()) {
        tps = makePaletteSource({ idx: selfIdx(), w: SELF_SIZE, h: SELF_SIZE, stride: SELF_SIZE, rgba: selfPalBytes(), alphaMode: 'premultiplied-alpha', label: 'bt-one-selftest' });
        if (tps) { sn = new Sprite(new Texture({ source: tps })); nums = selfDraw(r, sn, RenderTexture); }
      }
      /* v2.3.5236 (14b): and a figure's piece drawn twice its size: on this
         route the sharp read is this program's (`_btSharp`), so it is tested
         here (none where the sharp read is switched off) */
      sharp = sharpSelfPicture(r);
    } catch (e) { selfDrop([plain, nums, sharp]); plain = nums = sharp = null; }   /* not drawn: unread, kept as today */
    try { if (sp) sp.destroy({ texture: true, textureSource: true }); } catch (e) { /* gone */ }
    try { if (sn) sn.destroy(); } catch (e) { /* gone */ }
    try { if (tps) tps.destroy(); } catch (e) { /* gone */ }
  }
  const tMs = performance.now() - tT0;
  try {
    box = new Container();
    const s = new Sprite(Texture.WHITE);
    s.width = 2; s.height = 2;
    box.addChild(s);
    if (paletteOn()) {
      src = makePaletteSource({
        idx: new Uint8Array([1, 1, 1, 1]), w: 1, h: 1, stride: 4,
        rgba: new Uint8Array([0, 0, 0, 0, 255, 255, 255, 255]), alphaMode: 'premultiplied-alpha', label: 'bt-one-prewarm',
      });
      if (src) { const p = new Sprite(new Texture({ source: src })); p.width = 2; p.height = 2; p.x = 2; box.addChild(p); }
    }
    box.alpha = 0.001;
    r.render({ container: box });
    _oneOk = programLinked(r, oneShader().glProgram);
    /* v2.3.6960: the lit one program would not link: the flat one tried */
    if (!_oneOk && litReady()) {
      litFallback('link');
      r.render({ container: box });
      _oneOk = programLinked(r, oneShader().glProgram);
    }
  } catch (e) {
    _oneOk = false;
    _oneStats.linkError = String((e && e.message) || e);
  }
  if (!_oneOk && !_oneStats.linkError) _oneStats.linkError = 'the one program did not build on this device';
  /* ═══ v2.3.5234: THE SELF-TEST (card O PR 14a; rendering/selfTest.js) ═══
     The one program drew the known 16 x 16 picture as a plain texture and,
     where pictures are colour numbers, as numbers too (above): both copied
     now behind a fence, taken at the top of a later frame and held to the
     CPU's answer.  Wrong either way, and it falls back alone to the three
     programs (the way of the owner's iPhone in TRAPS §225), at once: every
     draw list is marked to be built again (setOneBatchLive).  Not read back
     at all: kept as today (selfCheck). */
  if (!selfTestOn()) selfSkip('one', 'no self-test on this page (?selftest=0)');
  else if (_oneOk) {
    const rts = [plain], wants = [want];
    if (tps) { rts.push(nums); wants.push(want); }
    if (sharp) { rts.push(sharp); wants.push(selfSharpWant()); }
    selfQueue('one', r, rts, wants, () => {
      _oneOk = false;
      litFallback('self');   /* v2.3.6960: and flat, whatever draws next */
      _oneStats.linkError = 'the one program drew the wrong picture (the self-test): the three programs';
      setOneBatchLive(false);
      /* v2.3.5236 (the gatekeeper's sitting 20, a medium): the three draw
         now, and the figures' sharp read is the sharp batcher's -- the SAME
         read (SHARP_SAMPLE_GLSL) the one program may just have drawn wrong,
         which the shine in the frame reads with too.  Its own test, drawn
         now with the one program's route off: wrong, the plain read, and the
         shine to its pass (sheenBatchOn asks sharpSelfOff) */
      try { sharpSelfTest(r); } catch (e) { /* not tested: drawn as today */ }
    }, tMs);
    if (sharp) selfSkip('sharp', 'the sharp read is the one program\'s here: in its test');
  } else { selfDrop([plain, nums, sharp]); selfSkip('one', 'not built on this device'); }
  _oneRoute = _oneOk === true;
  /* v2.3.5236 (14b): not built, the three programs draw: the sharp batcher's
     own test (drawn now, with the one program's route off) */
  if (!_oneOk) { try { sharpSelfTest(r); } catch (e) { /* not tested: drawn as today */ } }
  try { if (box) box.destroy({ children: true }); } catch (e) { /* gone */ }
  try { if (src) src.destroy(); } catch (e) { /* gone */ }
  _oneStats.prewarmed = true;
  _oneStats.warmMs = Math.round((performance.now() - wT0) * 10) / 10;   /* v2.3.5234 */
  return _oneOk;
}

/* QA probe, house style */
if (typeof window !== 'undefined') {
  window.__btOneBatch = () => ({ wanted: _oneWanted, ok: _oneOk, on: oneBatchOn(), ..._oneStats });
  /* QA only (mp-onebatch): send sprites to the one program or the three, from
     the next rebuild of each draw list -- the same held frame drawn both ways */
  window.__btOneBatchRoute = (on) => { _oneRoute = !!on && _oneOk === true; return _oneRoute; };
  /* QA only (mp-onebatch): the Speed test's own lever, and the choice asked
     about any address and chip */
  window.__btOneBatchLive = (on) => setOneBatchLive(on);
  window.__btOneBatchChoice = (search, renderer, os) => oneBatchChoice(search, renderer, os);
  window.__btPalette = () => {
    let bytes = 0, n = 0, pieces = 0, pages = 0, farm = 0, farmBytes = 0;
    for (const s of _live) {
      if (s.destroyed || !s._btPal) continue;
      n++;
      const b = s._btPal.stride * (s._btPal.h + (s._btPal.shapeRows || 0));   /* v2.3.6960: and a shape's rows */
      bytes += b;
      /* v2.3.3464: the farm's own (paletteLoad.js) -- its ground, its
         pictures and its copies of the sheets' pages (`?farm=1`) */
      if (/[?&]farm=1|\/world\/farm\/|\/maps\/farm_/.test(s.label)) { farm++; farmBytes += b; }
      else if (/^wheel-ground/.test(s.label)) pieces++;
      else if (/world\/objects\//.test(s.label)) pages++;
    }
    return { ..._stats, on: paletteOn(), wanted: _wanted, ok: _ok, webgl2: webgl2(_renderer),
      live: n, livePieces: pieces, livePages: pages, liveMB: +(bytes / 1048576).toFixed(2),
      liveFarm: farm, liveFarmMB: +(farmBytes / 1048576).toFixed(2),
      rowsUsed: _atlas ? _atlas.used : 0, rowsMax: ATLAS_ROWS };
  };
}

/* ═══ v2.3.3715: A ROW OF COLOURS SHARED BY MANY PICTURES ═══
   picsNumbers.js (`?picnumbers`, docs/specs/pictures-once.md): a monster's
   strips -- every pose, every facing -- are drawn on one set of colours, so
   they share one row of the atlas instead of a row each (a row each would
   fill the 256 rows with the fire goblin alone).  A shared row is taken,
   written as its pictures arrive (new colours after the old: a number once
   given never changes), and given back by its owner when the last of them
   goes -- a picture made on one never gives it back itself. */
export function paletteRowTake() {
  const A = atlas();
  const row = A.free.length ? A.free.pop() : (A.next < ATLAS_ROWS ? A.next++ : -1);
  if (row < 0) { _stats.rowsFull++; return -1; }
  A.data.fill(0, row * ATLAS_W * 4, (row + 1) * ATLAS_W * 4);
  A.used++;
  _atlasRowUpdate(A, row);
  return row;
}
/** The row's colours (`rgba`, 4 bytes each, premultiplied) written again. */
export function paletteRowWrite(row, rgba) {
  if (!_atlas || row < 0) return;
  const o = row * ATLAS_W * 4;
  _atlas.data.set(rgba.subarray(0, Math.min(rgba.length, ATLAS_W * 4)), o);
  _atlasRowUpdate(_atlas, row);
}
export function paletteRowGive(row) { giveRow(row); }

/** makePaletteSource's source on a row its caller owns (paletteRowTake):
 *  `rgba` is that row's colours, as the CPU readers read them (paletteDraw). */
export function makePaletteSourceOnRow({ idx, w, h, stride, row, rgba, alphaMode, label, autoGarbageCollect = false, shapeRows = 0 }) {
  if (row < 0) return null;
  if (litOn() && hotArt(label)) litHotRow(row, true);   /* v2.3.6964: as makePaletteSource's (a bundle's row: given back by giveRow) */
  const st = stride || paletteStride(w);
  /* v2.3.6961 (card LIT, PR 2): a monster strip's shape under its rows, as makePaletteSource's (litLayout.js) */
  const sr = shapeRows > 0 && idx && idx.length >= st * (h + shapeRows) ? shapeRows : 0;
  const src = new BufferImageSource({
    resource: idx, width: st, height: h + sr,
    format: 'r8unorm', scaleMode: 'linear', alphaMode: alphaMode || 'premultiplied-alpha',
    label: label || 'bt-palette', autoGarbageCollect,
  });
  src._btPal = { row, w, h, stride: st, rgba, lit: sr > 0, shapeRows: sr };
  _live.add(src);
  _stats.made++;
  src.once('destroy', () => {
    _live.delete(src);
    _stats.freed++;
    if (src.options) src.options.resource = null;
    src._btPal = null;
  });
  return src;
}

/* ═══ v2.3.3715: A PICTURE OF COLOUR NUMBERS IN ONE COLOUR ═══
   fillBatch.js paints a monster in one colour, its light kept (the
   whirlwind's catch), reading its picture's colours; a monster's strip kept
   as colour numbers (picsNumbers.js) is read by this program instead: the
   colour-numbers program with fillBatch's own lines after the lookup. */
export const PAL_FILL_BATCHER = 'bt-palette-fill';
const FILL_LINES = `    {
      float btA = outColor.a;
      vec3 btC = btA > 0.0 ? outColor.rgb / btA : vec3(0.0);
      float btL = clamp(0.5 + 0.8 * dot(btC, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
      outColor = vec4(vec3(btL * btA), btA);
    }
`;
const FRAG_FILL = FRAG.replace('    finalColor = outColor * vColor;', FILL_LINES + '    finalColor = outColor * vColor;');
let _fillBatchShader = null;
function fillBatchShader() {
  if (_fillBatchShader) return _fillBatchShader;
  const units = new Int32Array(SLOTS);
  for (let i = 0; i < SLOTS; i++) units[i] = i;
  _fillBatchShader = new Shader({
    glProgram: GlProgram.from({ vertex: VERT, fragment: FRAG_FILL, name: 'bt-palette-fill' }),
    resources: {
      paletteSamplers: new UniformGroup({
        uTextures: { value: units, type: 'i32', size: SLOTS },
        uPalAtlas: { value: SLOTS, type: 'i32' },
      }, { isStatic: true }),
    },
  });
  return _fillBatchShader;
}
class PaletteFillBatcher extends PaletteBatcher {
  constructor() {
    super();
    this.name = PAL_FILL_BATCHER;
    this._btLitPack = false;   /* v2.3.6960: flat, its own program */
    this.shader = fillBatchShader();
  }
}
PaletteFillBatcher.extension = { type: [ExtensionType.Batcher], name: PAL_FILL_BATCHER };
extensions.add(PaletteFillBatcher);
/** v2.3.3715: the one-colour program for colour numbers (did it link? its
 *  prewarm, picsNumbers.js) */
export function paletteFillProgram() { return fillBatchShader().glProgram; }
export function paletteFillMade() { return FRAG_FILL !== FRAG; }
export function paletteProgramLinked(r, program) { return programLinked(r, program); }

/** v2.3.3728: has the renderer said yet whether pictures are drawn as colour
 *  numbers here (setPaletteRenderer ran)?  p256.js waits on it: the effects
 *  load as their modules are read, before the renderer is made.
 *  v2.3.5234 (the gatekeeper's sitting 20, a medium): and has the palette's
 *  self-test given its verdict?  Linked is `_ok` true before it: an effect's
 *  twin or a tree loaded in that window (p256.js whenPaletteDecided,
 *  paletteLoad.js treesWhenReady) stayed colour numbers for the sitting,
 *  drawn by a program the verdict then found wrong.  They wait for it now (a
 *  few frames, behind the loading screen; whenPaletteDecided's own cap
 *  holds). */
export function paletteDecided() { return _ok !== null && !selfPending('palette'); }
