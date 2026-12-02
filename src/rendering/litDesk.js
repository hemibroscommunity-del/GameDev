/* ═══ v2.3.6965: A COMPUTER'S CHARACTERS LIT (card LIT, PR 6) ═══
 *
 * LIT parts 1 to 5 lit the world: on a phone or tablet every character is
 * drawn by the look program (lookPalette.js), whose lit form reads each
 * sheet's shape from rows under its own colour numbers (LIT-3).  A Windows
 * or Mac computer never builds the look program (lookPaletteChoice.js: ANGLE's
 * compilers took MINUTES over it, the loading screen stuck at 75% for 5 to 10
 * minutes): there every character is drawn from full-colour sheets baked as
 * before the look palette (playerSprites.js, playerSkins.js), by the figure's
 * "sharp" program (sharpPixels.js), which has no light.  The judges play on
 * computers, and their characters stayed flat beside a lit world.
 *
 * WHAT.  A SMALL lit form of the sharp program, built INSTEAD of the flat one
 * where the look program is not drawing (the flat text never touched:
 * `?lit=0` and `?litdesk=0` draw today's picture exactly).  The light's own
 * lines are litShape.js's, run ONCE after the slot chain picked the colour,
 * never inside it -- ANGLE inlines every branch of the chain, so the light's
 * nine reads and its lamps' loop written into each of 14 slots would be the
 * minutes-long program again.  Two units more, both fixed (not in the chain):
 *   the SHAPES   every body sheet's shape, the very bytes the phones' look
 *                program reads (tools/art/shape-bake.mjs; public/world/shapes/
 *                look/<set>.png, one file a set, read on the reader's worker:
 *                stripRead.js readLookShapes), one R8 texture, 1024 a row,
 *                laid exactly as the set's file is;
 *   the DIRECTORY  three float texels a FRAME: the picture's size and the
 *                display px a texel; where its texels land in its look sheet
 *                (the frame's cell in the sheet's manifest -- the old path's
 *                own packed cells, role-bake.mjs -- against this texture's
 *                own frame and trim); where its sheet's shape starts in the
 *                shapes and its grid.
 * A frame's number in the directory rides in the vertex's texture id (slot +
 * 16 x (entry + 1)), as the look program's row rides in its own: no
 * attribute, no batch broken, a frame with none drawn exactly as the flat
 * program draws it.
 *
 * WHICH FRAMES.  The bro's and every other player's body, in every pose its
 * set has (stand, jog, hit, dodge, mine, fish, pickup): the default sheets
 * (playerSprites.js) and every look's recoloured copy (playerSkins.js, the
 * page's bake and the worker's), the tee baked into it.  The townsfolk wear
 * the same sheets.  v2.3.6968 (PR 9): the head pieces too (hair, hats,
 * beards, glasses, eye styles: litDeskTagFacing).  Not yet: the armour (its
 * shine is its own program), the stand-ins and weapons
 * (docs/plan/census/LIT-6.md, LIT-9.md).
 *
 * WHEN.  Decided ONCE as the figure program is installed (sharpPixels.js,
 * after app.init, behind the loading screen): lit (litShape.js litChoice: on
 * by default, `?lit=0` off, a software chip flat unless `?lit=1`) AND the
 * look program not drawing (lookPaletteChoice.js: a computer, or
 * `?lookpalette=0`) AND not `?litdesk=0`.  A phone or tablet (the look
 * program draws its characters) builds exactly what it built.  The shapes
 * load behind the loading screen (preloadAnimations.js `litDesk`); a program
 * that does not link goes flat (sharpPixels.js sharpSelfTest).
 *
 * Probe: window.__btLitDesk().
 */
import { BufferImageSource, Texture, UniformGroup, GlProgram, Shader, compileHighShaderGl, compileHighShaderGpuProgram, vertexGlTemplate, fragmentGlTemplate, globalUniformsBitGl, colorBitGl, colorBit, roundPixelsBitGl, roundPixelsBit, generateTextureBatchBit } from 'pixi.js';
import { LIT, litChoice, litUniforms, LIT_VERT_DECL, LIT_FRAG_DECL } from './litShape.js';
import { lookShapeOffsets, LOOK_SHAPE_FILE_W } from './lookUnpack.js';
import { readLookShapes } from './stripRead.js';
import { assetUrl } from '../game/assetUrl.js';
import { swValue, sw } from '../game/switches.js';
import { lookPaletteChoice } from '../game/lookPaletteChoice.js';
import { timeLimit } from './retryLooks.js';

/** The units the lit form takes from the pictures' slots (the directory and
 *  the shapes). */
export const LIT_DESK_UNITS = 2;
const DIR_PER_ROW = 256;           /* entries a row of the directory */
const DIR_ROWS = 8;                /* 2048 entries; slot + 16 x 2049 inside Pixi's 16 bits */
const DIR_W = DIR_PER_ROW * 3;
const DIR_CAP = DIR_PER_ROW * DIR_ROWS;
/* the sets lit here, by their manifest (the look sets' own) */
/* v2.3.6968 (card LIT, PR 9): + the head pieces ('heads': hair, hats, beards,
   glasses, eye styles; one picture a facing), behind `?litheads=0` */
const DESK_SETS = Object.freeze([{ id: 'body', manifest: '/sprites/look/roles.json' }, { id: 'heads', manifest: '/sprites/look/heads/roles.json', sw: 'litheads' }]);

/* ── the choice ── */
/** Lit here or not, pure for its inputs: { on, by }.  `lit` litChoice's
 *  answer, `look` lookPaletteChoice's, `v` the `?litdesk=` value. */
export function litDeskChoice(lit, look, v) {
  if (v === '0') return { on: false, by: 'address' };
  if (!lit || !lit.on) return { on: false, by: 'lit ' + ((lit && lit.by) || 'off') };
  if (look && look.on) return { on: false, by: 'lookProgram' };
  return { on: true, by: 'default' };
}
let _on = false;
let _decided = false;
const _stats = { by: null, linked: null, warmMs: null, sets: 0, sheets: 0, shapeBytes: 0, shapeMiss: 0, entries: 0, full: 0, tagged: 0, headsTagged: 0, headEntries: 0, lit: 0 };
/** Once, as the figure program is installed (sharpPixels.js). */
export function litDeskDecide(rendererName) {
  if (_decided) return _on;
  _decided = true;
  let look = null;
  try { look = lookPaletteChoice(); } catch (e) { look = { on: true }; }
  const c = litDeskChoice(litChoice(rendererName), look, swValue('litdesk'));
  _on = c.on;
  _stats.by = c.by;
  if (_on) litDeskReady();
  return _on;
}
/** Are the computer's characters drawn by the lit form? */
export function litDeskOn() { return _on; }
/** The lit form did not link: flat from now on (the frames keep their tags,
 *  their entries read as none). */
export function litDeskOff(why) {
  _on = false;
  _stats.by = why || 'off';
}
export function litDeskStats() { return _stats; }

/* ── the frames: a sheet's name on each, its number in the directory when first packed ── */
/* the sheets are often made before the renderer (the loading screen starts
   them), so a frame is told its sheet wherever the lit form MAY draw it: by
   the address and the look program's choice, both known from the start; the
   chip's answer (a software chip stays flat) is the batcher's, when packed.
   Where the look program draws, `?lit=0` or `?litdesk=0`: nothing told */
let _maybe = null;
function litDeskMaybe() {
  if (_decided) return _on;
  if (_maybe === null) {
    let look = null;
    try { look = lookPaletteChoice(); } catch (e) { look = { on: true }; }
    _maybe = swValue('lit') !== '0' && swValue('litdesk') !== '0' && !(look && look.on);
  }
  return _maybe;
}
/** v2.3.6965: the frames of a body sheet (sliceCropped's, or the worker's)
 *  told which look sheet they are; nothing where the lit form never draws. */
export function litDeskTag(frames, set, sheet) {
  if (!litDeskMaybe() || !Array.isArray(frames)) return frames;
  const key = set + '/' + sheet;
  for (let i = 0; i < frames.length; i++) {
    const t = frames[i];
    if (!t) continue;
    t._btLitD = key;
    if (t.__btIx == null) t.__btIx = i;
  }
  _stats.tagged++;
  return frames;
}

/* ═══ v2.3.6968 (card LIT, PR 9): A HEAD PIECE'S FACING ═══
   The head pieces come one picture a facing (entityRenderer.js
   _loadTraitDir: the shipped picture, cropped; the colour catalogs' copies,
   whole), never a strip: a picture is told its piece's sheet in the 'heads'
   set and its FACING's name, and finds its cell by the sheet's own list of
   facings when packed (a piece may lack one: the beard has no north).
   Nothing where the lit form never draws, nor with `?litheads=0`. */
let _headsMaybe = null;
export function litDeskTagFacing(t, cat, id, dir) {
  if (!t || !id || !litDeskMaybe()) return t;
  if (_headsMaybe === null) _headsMaybe = !sw('litheads');
  if (!_headsMaybe) return t;
  t._btLitD = 'heads/' + cat + '-' + id;
  t._btLitDir = dir;
  _stats.headsTagged++;
  return t;
}

/* ── the shapes and the directory ── */
const _sheets = new Map();         /* 'body/jog-east' -> { base, qw, qh, fw, cells } */
let _shapeSrc = null;
let _dirSrc = null;
let _dir = null;
const _entries = new Map();        /* a frame's geometry -> its entry */
let _gen = 0;                      /* bumped when the shapes come: a frame packed before asks again */
let _readyP = null;
/** The shapes fetched and laid once (behind the loading screen: preloadAnimations.js
 *  awaits this; nothing while the lit form is off).  Never rejects. */
export function litDeskReady() {
  if (!_on) return Promise.resolve(false);
  if (_readyP) return _readyP;
  _readyP = (async () => {
    const got = [];
    let total = 0;
    for (const s of DESK_SETS) {
      if (s.sw && sw(s.sw)) continue;   /* v2.3.6968: a set's own off-ramp */
      try {
        /* the look sets' own 60 s limit (lookPalette.js manifestOf), no retry: a set that
           failed is drawn flat (the loading screen waits for this, never for ever) */
        const res = await timeLimit(fetch(assetUrl(s.manifest)), 60000);
        if (!res.ok) { _stats.shapeMiss++; continue; }
        const m = await timeLimit(res.json(), 60000);
        const off = lookShapeOffsets(m);
        const sh = await readLookShapes(assetUrl('/world/shapes/look/' + s.id + '.png'));
        if (!sh || sh.w !== LOOK_SHAPE_FILE_W || sh.h !== Math.max(1, Math.ceil(off.total / LOOK_SHAPE_FILE_W))) { _stats.shapeMiss++; continue; }
        got.push({ s, m, off, sh, base: total });
        total += sh.w * sh.h;
      } catch (e) { _stats.shapeMiss++; }
    }
    if (!got.length || !_on) return false;
    const bytes = new Uint8Array(total);
    for (const g of got) {
      bytes.set(g.sh.idx.subarray(0, g.sh.w * g.sh.h), g.base);
      for (const [sheet, [o]] of g.off.at) {
        const e = g.m.sheets[sheet];
        const ds = e.ds || 1;
        _sheets.set(g.s.id + '/' + sheet, { base: g.base + o, qw: Math.ceil(e.w / ds / 4), qh: Math.ceil(e.h / ds / 4), fw: g.m.fw || 128, cells: e.cells || [], dirs: e.dirs || null });
        _stats.sheets++;
      }
      _stats.sets++;
    }
    _shapeSrc = new BufferImageSource({ resource: bytes, width: LOOK_SHAPE_FILE_W, height: total / LOOK_SHAPE_FILE_W,
      format: 'r8unorm', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha', autoGenerateMipmaps: false, label: 'bt-litdesk-shapes' });
    _dir = new Float32Array(DIR_W * DIR_ROWS * 4);
    _dirSrc = new BufferImageSource({ resource: _dir, width: DIR_W, height: DIR_ROWS,
      format: 'rgba32float', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha', autoGenerateMipmaps: false, label: 'bt-litdesk-dir' });
    _stats.shapeBytes = total;
    _gen++;
    return true;
  })().catch(() => false);
  return _readyP;
}

/** A frame's place in the directory, + 1 (0: drawn flat): its sheet's cell
 *  against this texture's own frame and trim.  Pure arithmetic on numbers it
 *  already has (exported for lit-desk.test). */
export function litDeskGeometry(info, i, frame, trim, orig, srcW, srcH) {
  const c = info && info.cells[i];
  if (!c || c[6]) return null;                 /* a blank frame: nothing to light */
  const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
  const kd = info.fw / ((orig && orig.width) || frame.width || info.fw);
  const ox = ((trim ? trim.x : 0) - frame.x) * kd - tx + c[0];
  const oy = ((trim ? trim.y : 0) - frame.y) * kd - ty + c[1];
  return { srcW, srcH, kd, ox, oy, base: info.base, qw: info.qw, qh: info.qh };
}
function entryOf(t) {
  if (t._btLitDG === _gen) return t._btLitDE;
  t._btLitDG = _gen;
  t._btLitDE = 0;
  const info = _sheets.get(t._btLitD);
  const src = t._source;
  if (!info || !src || !_dir) return 0;
  /* v2.3.6968: a head piece's facing by its name in the sheet's list */
  const ix = t._btLitDir ? (info.dirs ? info.dirs.indexOf(t._btLitDir) : -1) : (t.__btIx | 0);
  if (ix < 0) return 0;
  const g = litDeskGeometry(info, ix, t.frame, t.trim, t.orig, src.width, src.height);
  if (!g) return 0;
  const key = t._btLitD + '|' + g.srcW + 'x' + g.srcH + '|' + g.kd + '|' + g.ox + ',' + g.oy;
  let e = _entries.get(key);
  if (e == null) {
    if (_entries.size >= DIR_CAP) { _stats.full++; return 0; }
    e = _entries.size;
    _entries.set(key, e);
    const at = ((e / DIR_PER_ROW | 0) * DIR_W + (e % DIR_PER_ROW) * 3) * 4;
    _dir.set([g.srcW, g.srcH, g.kd, 0, g.ox, g.oy, 0, 0, g.base, g.qw, g.qh, 0], at);
    _stats.entries = _entries.size;
    if (t._btLitDir) _stats.headEntries++;   /* v2.3.6968 */
    _dirSrc.update();
  }
  t._btLitDE = e + 1;
  return t._btLitDE;
}
/** The vertex's texture id for this element: the slot, and the frame's
 *  entry + 1 sixteen times over (0 for a frame with none, or while flat). */
export function litDeskId(el, slot) {
  const t = el && el.texture;
  const E = (_on && t && t._btLitD) ? entryOf(t) : 0;
  if (E) _stats.lit++;
  return (((slot + 16 * E) << 16) | ((el.roundPixels | 0) & 65535)) >>> 0;
}
/** The two fixed units' pictures (the empty one until the shapes came). */
export function litDeskSources() {
  const empty = Texture.EMPTY.source;
  return [_dirSrc || empty, _shapeSrc || empty];
}

/* ── the program: the sharp read's chain, then the light once ── */
/* v2.3.6965: the slope from the directory and the shapes; the same nine
   heights round the nearest block's middle as litGrad's, the same scale */
const LIT_DESK_FRAG = `
flat in float vLitE;
uniform highp sampler2D uLitDir;
uniform highp sampler2D uLitShapes;
highp float litDeskQ(highp float base, int qw, ivec2 k)
{
    highp float i = base + float(k.y * qw + k.x);
    highp float y = floor(i / ${LOOK_SHAPE_FILE_W}.0);
    return texelFetch(uLitShapes, ivec2(int(i - y * ${LOOK_SHAPE_FILE_W}.0), int(y)), 0).r;
}
highp vec2 litDeskGrad(highp vec2 uv)
{
    int e = int(vLitE + 0.5);
    ivec2 d = ivec2((e - (e / ${DIR_PER_ROW}) * ${DIR_PER_ROW}) * 3, e / ${DIR_PER_ROW});
    highp vec4 d0 = texelFetch(uLitDir, d, 0);
    highp vec4 d1 = texelFetch(uLitDir, d + ivec2(1, 0), 0);
    highp vec4 d2 = texelFetch(uLitDir, d + ivec2(2, 0), 0);
    highp vec2 sp = (floor(uv * d0.xy) + 0.5) * d0.z + d1.xy;
    highp vec2 p = sp * 0.25 - 0.5;
    highp vec2 c = floor(p + 0.5);
    ivec2 ci = ivec2(c);
    int qw = int(d2.y + 0.5);
    ivec2 mx = ivec2(qw - 1, int(d2.z + 0.5) - 1);
    highp float q[9];
    for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
        q[j * 3 + i] = litDeskQ(d2.x, qw, clamp(ci + ivec2(i - 1, j - 1), ivec2(0), mx));
    }
    return litSlope9(q, p - c) * (255.0 / ${LIT.UNIT}.0 / 4.0);
}
`;
/** The texture bit: Pixi's sharp chain (sharpPixels.js), its id decoded, and
 *  the light after it.  `sampleGlsl` and `chainBit` are sharpPixels.js's own. */
export function litDeskTextureBit(n, sharpBit) {
  const b = sharpBit(n);
  return {
    name: 'texture-batch-bit',
    vertex: {
      header: `
                in vec2 aTextureIdAndRound;
                out float vTextureId;
                flat out float vLitE;
${LIT_VERT_DECL}`,
      main: `
                highp float litE = floor((aTextureIdAndRound.y + 0.5) / 16.0);
                vTextureId = aTextureIdAndRound.y - litE * 16.0;
                vLit = litE > 0.5 ? 1.0 : 0.0;
                vLitE = litE - 1.0;
            `,
      end: b.vertex.end + `
                vLitPos = gl_Position.xy;
            `,
    },
    fragment: {
      header: b.fragment.header + LIT_FRAG_DECL + LIT_DESK_FRAG,
      main: b.fragment.main + `
                if (vLit > 0.5) outColor.rgb = min(outColor.rgb * litShade(litDeskGrad(vUV), uvDx, uvDy), vec3(outColor.a));
            `,
    },
  };
}
const _shaders = new Map();
/** The lit form for `n` picture slots (its own program, 'batch-sharp-lit'). */
export function litDeskShader(n, sharpBit) {
  if (_shaders.has(n)) return _shaders.get(n);
  const src = compileHighShaderGl({
    template: { vertex: '#version 300 es\n' + vertexGlTemplate, fragment: '#version 300 es\n' + fragmentGlTemplate },
    bits: [globalUniformsBitGl, colorBitGl, litDeskTextureBit(n, sharpBit), roundPixelsBitGl],
  });
  const glProgram = new GlProgram({ name: 'batch-sharp-lit', ...src });
  const gpuProgram = compileHighShaderGpuProgram({ name: 'batch-sharp-lit', bits: [colorBit, generateTextureBatchBit(n), roundPixelsBit] });
  const units = new Int32Array(n);
  for (let i = 0; i < n; i++) units[i] = i;
  const sh = new Shader({ glProgram, gpuProgram, resources: {
    batchSamplers: new UniformGroup({
      uTextures: { value: units, type: 'i32', size: n },
      uLitDir: { value: n, type: 'i32' },
      uLitShapes: { value: n + 1, type: 'i32' },
    }, { isStatic: true }),
    litUniforms,
  } });
  sh._btLit = true;   /* paletteTex.js: the light's uniforms sent again at each batch's start */
  sh.maxTextures = n;
  _shaders.set(n, sh);
  return sh;
}
/** The lit form's program texts (lit-desk.test reads them: the light once,
 *  after the chain). */
export function litDeskTexts(n, sharpBit) {
  return compileHighShaderGl({
    template: { vertex: '#version 300 es\n' + vertexGlTemplate, fragment: '#version 300 es\n' + fragmentGlTemplate },
    bits: [globalUniformsBitGl, colorBitGl, litDeskTextureBit(n, sharpBit), roundPixelsBitGl],
  });
}
/** Did it link on this renderer?  (Asked behind the loading screen, after
 *  the self-test's picture drew with it: the answer waits for the compile.) */
export function litDeskLinked(r, n) {
  const sh = _shaders.get(n);
  try {
    const gl = r && r.gl;
    const pd = sh && r && r.shader && typeof r.shader._getProgramData === 'function' ? r.shader._getProgramData(sh.glProgram) : null;
    if (!gl || !pd || !pd.program) return false;
    return !!gl.getProgramParameter(pd.program, gl.LINK_STATUS);
  } catch (e) { return false; }
}
export function noteLitDeskWarm(ms, linked) {
  _stats.warmMs = Math.round(ms * 10) / 10;
  _stats.linked = !!linked;
}

if (typeof window !== 'undefined') {
  window.__btLitDesk = () => ({ on: _on, ..._stats, gen: _gen, ready: !!_shapeSrc });
}
