/* ═══ v2.3.6960: LIT 2D -- THE WORLD'S THINGS SHADED BY LIGHT AS IF THEY HAD DEPTH (card LIT, PR 1) ═══
 *
 * The owner, 2026-12-02: "I want to convert my entire game to higher graphics
 * using "lit 2d" where objects appear 3 dimensional through use of lighting
 * and I don't know if I need to reprocess all of the game art" -- and, told
 * what it costs: "It needs to be done and efficiently. Graphics not good
 * enough to sustain player base".
 *
 * No picture is redrawn.  Each keeps its art and gains a SHAPE: a height for
 * every 4 x 4 of its pixels (tools/art/shape-bake.mjs, made offline), laid
 * under the picture's own rows in its own texture (litLayout.js: no texture
 * slot of its own, no batch broken).  The sprite program reads the four
 * heights round a pixel, works out which way that pixel faces, and how much
 * light falls on it from where the light is -- then darkens or lightens the
 * pixel's own colour in a few STEPS (bands), never a smooth gradient: it
 * stays pixel art.
 *
 * THE LIGHT
 *   by day     the sun, from the upper left: the side the game's drop shadows
 *              already imply (lightfx/zoneLight.js WHEEL_SUN: a shadow falls
 *              down and to the right) and the bible's painted light;
 *   by night   a faint moon from above, and the lamps the night's light map
 *              already knows (worldFx.js _renderLightMap): your lantern and
 *              the nearest painted lamps and flames on screen, LAMPS at most,
 *              handed in as uniforms each frame;
 *   between    the two mixed by the hour's lamp weight (timeOfDay.js lightingAt).
 *
 * THE BANDS.  `d` is how much more (or less) light a pixel takes than flat
 * ground would; its step k = round(d x BAND_K), held to -2..+1, and the colour
 * is multiplied by 1 + k x (LIFT if k > 0, else SINK): four bands, the flat
 * middle of a thing exactly its own colour.  Its alpha is never changed (the
 * shadows read only that: lightfx/shadows.js).
 *
 * WHERE IT IS DRAWN.  The colour-numbers branch of the one program
 * (paletteTex.js ONE_BATCHER, phones and tablets) and the palette's own
 * program (PAL_BATCHER: the three programs, a Windows or Mac computer), each
 * a LIT VARIANT of its program built in place of the flat one.  A sprite is
 * lit when its texture carries a shape (`_btPal.lit`): a flag in the
 * vertex's texture id, so lit and flat sprites share one batch.  Uniforms
 * only, each frame: nothing structural, no mask, nothing measured.
 *
 * THE SWITCH.  On by default (the owner: "It needs to be done"; the only
 * player).  `?lit=0`: never built, no shape fetched: today's picture and
 * memory exactly.  A software renderer stays flat (TRAPS §225: it runs every
 * branch of a program for every pixel), `?lit=1` lights it anyway (the QA
 * box's screenshots).  A lit program that does not link is built flat again
 * (paletteTex.js), and one that fails its self-test goes flat with the
 * fallback the self-test already takes.
 *
 * Probe: window.__btLit().
 */
import { UniformGroup } from 'pixi.js';
import { swValue } from '../game/switches.js';
import { softRenderer } from '../game/deviceProfile.js';
import { assetUrl } from '../game/assetUrl.js';
import { shapeFileFor } from './litLayout.js';

export const LIT = Object.freeze({
  LAMPS: 4,
  BAND_K: 4.2,          /* steps a unit of light */
  LIFT: 0.15,           /* the lit band: 15% brighter */
  SINK: 0.18,           /* each shaded band: 18% darker */
  UNIT: 2,              /* the shape's bytes an art px of height (shape-bake.mjs SHAPE.UNIT) */
  SUN: [-0.55, 0.45, 0.70],    /* towards the sun, screen x right, y UP, z out of the screen */
  MOON: [0.15, 0.35, 0.92],    /* towards the moon: from above, a little right */
  MOON_K: 0.45,         /* the moon's weight against the sun's */
  LAMP_Z: 48,           /* a lamp's height over what it lights, CSS px */
  /* v2.3.6963 (card LIT, PR 4): the ground lit by its own colours -- a
     colour's brightness read as its height, GROUND_RISE px of height from
     black to white, and a step of brightness under GROUND_GATE between
     neighbours no slope at all (the swatches' own fine dither and the
     sand's speckle: without the gate a rise that lit the stones' rims, 5 to
     7, also streaked their faces and speckled the sand; at 3 the town's
     soft-edged stones took no band.  A CPU copy over the swatches,
     docs/plan/census/LIT-4.md); and the water's swell, its slope
     WATER_TILT times the picture's sway (the sway IS the slope of a height:
     wheelWater.js) */
  GROUND_RISE: 5,
  GROUND_GATE: 0.05,
  WATER_TILT: 0.2,
});

/* ── the switch ── */
let _choice = null;
/** Lit or flat for this page, by the address and the chip's name: {on, by}.
 *  Pure for a given `v` (the `?lit=` value) and renderer name. */
export function litChoice(renderer, v = swValue('lit')) {
  /* (`by`: what decided it, for the probe) */
  if (v === '0') return { on: false, by: 'address' };
  if (v === '1') return { on: true, by: 'address' };
  if (softRenderer(renderer || '')) return { on: false, by: 'software' };
  return { on: true, by: 'default' };
}
let _on = false;          /* the lit programs are the ones built */
const _stats = { by: null, linkFallback: false, selfFallback: false, renderer: null, pages: 0, pictures: 0, strips: 0, shapeRows: 0, shapeBytes: 0, grounds: 0 };   /* v2.3.6963: + the ground's pieces lit by their colours */
/** Decided once a renderer is made (paletteTex.js setPaletteRenderer), before
 *  any program is built. */
export function setLitRenderer(name) {
  _choice = litChoice(name);
  _on = _choice.on;
  _stats.by = _choice.by;
  _stats.renderer = name || null;
  if (_knownGive) { _knownGive(_on); _knownGive = null; }   /* v2.3.6962 */
  return _on;
}
/* ═══ v2.3.6962: LIT OR FLAT, WAITED FOR (card LIT, PR 3) ═══
   The characters' sheets are planned (lookPalette.js preloadLookSheets) as
   the loading screen starts, often before the renderer is made: a sheet's
   shape rows are part of its place in the atlas, so the plan waits for this
   answer -- the renderer's own word (setLitRenderer), or litNotHere when
   there is no palette renderer.  No clock of its own (TRAPS §279: slow is
   not hung): the renderer is made behind the same loading screen, which
   holds to its own cap.  `?lit=0` answers at once, false. */
let _knownGive = null;
const _known = new Promise((res) => { _knownGive = res; });
/** No lit program here (no palette renderer: setPaletteRenderer's own
 *  refusals): the plan's wait answered flat at once. */
export function litNotHere() { if (_knownGive) { _knownGive(false); _knownGive = null; } }
export function whenLitKnown() {
  if (swValue('lit') === '0') return Promise.resolve(false);
  if (!_knownGive) return Promise.resolve(_on);
  return _known;
}
/** Are the lit programs the ones drawing? */
export function litOn() { return _on; }
/** A lit program would not link, or the self-test found the program wrong:
 *  flat from now on (paletteTex.js builds the flat programs). */
export function litOff(why) {
  _on = false;
  if (why === 'link') _stats.linkFallback = true;
  if (why === 'self') _stats.selfFallback = true;
}
export function litStats() { return _stats; }

/** The shape's address for a picture's (its version, card KEEP), or null:
 *  none asked for while lit is off (`?lit=0`: nothing fetched). */
export function litShapeUrl(url) {
  if (!_on) return null;
  const f = shapeFileFor(url);
  return f ? assetUrl(f) : null;
}
/** A picture made with its shape under it (the probe's count). */
export function noteShape(kind, stride, rows) {
  if (!rows) return;
  if (kind === 'page') _stats.pages++; else if (kind === 'strip') _stats.strips++; else _stats.pictures++;   /* v2.3.6961: + a monster's strips */
  _stats.shapeRows += rows;
  _stats.shapeBytes += stride * rows;
}

/** v2.3.6963: a piece of the Wheel's ground made to be lit by its own
 *  colours (wheelGround.js; the probe's count: no shape, no byte) */
export function noteGround() { if (_on) _stats.grounds++; }

/* ═══ THE UNIFORMS: one group, every lit program, set once a frame ═══ */
const _lamps = new Float32Array(4 * LIT.LAMPS);
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
export const litUniforms = new UniformGroup({
  uLitSun: { value: new Float32Array([...unit(LIT.SUN), 1]), type: 'vec4<f32>' },
  uLitMoon: { value: new Float32Array([...unit(LIT.MOON), 0]), type: 'vec4<f32>' },
  uLitView: { value: new Float32Array([195, 422]), type: 'vec2<f32>' },
  uLitLamps: { value: _lamps, type: 'vec4<f32>', size: LIT.LAMPS },
}, { isStatic: true });   /* uploaded only when update() says it changed (paletteTex.js binds it each batch) */
/* the values written each frame (the group's own arrays: a test's stand-in group may keep none) */
const _U = (litUniforms.uniforms && litUniforms.uniforms.uLitSun) ? litUniforms.uniforms : {
  uLitSun: new Float32Array(4), uLitMoon: new Float32Array(4), uLitView: new Float32Array(2), uLitLamps: _lamps,
};
const _last = { sun: -1, moon: -1, view: '', lamps: '' };
let _frames = 0;
/**
 * Once a frame (worldFx.js): the hour's weights and the lamps on screen.
 *   sunK, moonK  0..1
 *   cssW, cssH   the screen in CSS px
 *   lamps        [{ x, y, r, a }] in CSS px from the screen's top left (r: the
 *                reach, a: 0..1), the nearest LAMPS used
 */
let _hold = null;   /* QA: a frame held (window.__btLitHold) */
export function setLitFrame(sunK, moonK, cssW, cssH, lamps) {
  if (!_on) return;
  _frames++;
  /* QA only: the world is held at daylight (timeOfDay.js setAlwaysDay, the
     owner's "make it daylight only for now"), so a night is photographed by
     holding the light's own weights and lamps (mp-litlook) */
  if (_hold) {
    sunK = _hold.sunK; moonK = _hold.moonK;
    lamps = (_hold.lamps || []).map((l) => ({ x: l.fx * cssW, y: l.fy * cssH, r: l.r, a: l.a }));
  }
  const U = _U;
  let dirty = false;
  if (Math.abs(sunK - _last.sun) > 0.004) { U.uLitSun[3] = sunK; _last.sun = sunK; dirty = true; }
  if (Math.abs(moonK - _last.moon) > 0.004) { U.uLitMoon[3] = moonK * LIT.MOON_K; _last.moon = moonK; dirty = true; }
  const hw = Math.max(1, cssW / 2), hh = Math.max(1, cssH / 2);
  const vk = hw + 'x' + hh;
  if (vk !== _last.view) { U.uLitView[0] = hw; U.uLitView[1] = hh; _last.view = vk; dirty = true; }
  _lamps.fill(0);
  const n = lamps ? Math.min(LIT.LAMPS, lamps.length) : 0;
  for (let i = 0; i < n; i++) {
    const l = lamps[i];
    /* clip space (y up), as the vertex program hands the fragment its place */
    _lamps[i * 4] = l.x / hw - 1;
    _lamps[i * 4 + 1] = 1 - l.y / hh;
    _lamps[i * 4 + 2] = l.r;
    _lamps[i * 4 + 3] = l.a;
  }
  let key = '';
  for (let i = 0; i < n * 4; i++) key += (Math.round(_lamps[i] * 512)) + ',';
  if (key !== _last.lamps) { _last.lamps = key; dirty = true; }
  if (dirty && typeof litUniforms.update === 'function') litUniforms.update();
}

/** v2.3.6961: QA only (zoneTextures.js __btLitStripAB): the sun at weight
 *  `sunK` alone, no moon and no lamp, at once; the next frame's setLitFrame
 *  puts the hour's light back. */
export function litQaSun(sunK) {
  _U.uLitSun[3] = sunK; _U.uLitMoon[3] = 0; _lamps.fill(0);
  _last.sun = -1; _last.moon = -1; _last.lamps = '?';
  if (typeof litUniforms.update === 'function') litUniforms.update();
}

/* ═══ THE PROGRAM'S LINES ═══
   Each is spliced into a copy of its program's text (paletteTex.js
   litVariant): the flat programs' text is never touched, so `?lit=0` and a
   software chip draw exactly what they drew. */

/* the vertex: where the pixel is on screen (clip space), for the lamps */
export const LIT_VERT_DECL = `out highp vec2 vLitPos;
flat out float vLit;
`;
export const LIT_VERT_POS = `    vLitPos = gl_Position.xy;
`;

/* the fragment: the shape's slope round a point, and the light on it.
   The texture is h + ceil(h / 16) rows (litLayout.js shapeRowsFor); h is
   worked back from that (it is one-to-one) */
export const LIT_FRAG_DECL = `in highp vec2 vLitPos;
flat in float vLit;
uniform highp vec4 uLitSun;
uniform highp vec4 uLitMoon;
uniform highp vec2 uLitView;
uniform highp vec4 uLitLamps[${LIT.LAMPS}];
highp float litQ(highp sampler2D tex, int qw, int h, int qx, int qy)
{
    return texelFetch(tex, ivec2((qy - (qy / 4) * 4) * qw + qx, h + qy / 4), 0).r;
}
/* the height's slope at uv, in art px of height a px across, the texture's
   own way (u right, v down) */
highp vec2 litGrad(highp sampler2D tex, highp vec2 uv)
{
    highp ivec2 sz = textureSize(tex, 0);
    int H = sz.y;
    int h = (H * 16) / 17;
    if (h + (h + 15) / 16 < H) h++;
    if (h + (h + 15) / 16 < H) h++;
    if (h + (h + 15) / 16 > H) h--;
    int qw = sz.x / 4;
    int qh = (h + 3) / 4;
    highp vec2 p = uv * vec2(sz) * 0.25 - 0.5;
    highp vec2 fl = floor(p);
    highp vec2 f = p - fl;
    ivec2 mx = ivec2(qw - 1, qh - 1);
    ivec2 a = clamp(ivec2(fl), ivec2(0), mx);
    ivec2 b = clamp(ivec2(fl) + 1, ivec2(0), mx);
    highp float h00 = litQ(tex, qw, h, a.x, a.y);
    highp float h10 = litQ(tex, qw, h, b.x, a.y);
    highp float h01 = litQ(tex, qw, h, a.x, b.y);
    highp float h11 = litQ(tex, qw, h, b.x, b.y);
    highp vec2 g = vec2(mix(h10 - h00, h11 - h01, f.y), mix(h01 - h00, h11 - h10, f.x));
    return g * (255.0 / ${LIT.UNIT}.0 / 4.0);
}
/* v2.3.6963 (card LIT, PR 4): the slope of a picture lit by its OWN colours
   (the Wheel's ground: no shape stored, the card's "no stored shape if the
   program can work it out"): the four colours the blend already read, their
   brightness as a height, their bilinear slope -- the same form as litGrad's,
   a texel apart where litGrad's are a block of 4 */
highp vec2 litColGrad(highp vec4 c00, highp vec4 c10, highp vec4 c01, highp vec4 c11, highp vec2 f)
{
    const highp vec3 Y = vec3(0.299, 0.587, 0.114);
    highp float l00 = dot(c00.rgb, Y);
    highp float l10 = dot(c10.rgb, Y);
    highp float l01 = dot(c01.rgb, Y);
    highp float l11 = dot(c11.rgb, Y);
    highp vec2 g = vec2(mix(l10 - l00, l11 - l01, f.y), mix(l01 - l00, l11 - l10, f.x));
    /* the gate: a step under GROUND_GATE is the picture's grain, not a shape */
    return g * (${LIT.GROUND_RISE.toFixed(1)} * clamp((length(g) - ${LIT.GROUND_GATE}) / ${LIT.GROUND_GATE}, 0.0, 1.0));
}
/* the step of light at this pixel: 1 for flat ground, a band above or below */
highp float litShade(highp vec2 g, highp vec2 uvDx, highp vec2 uvDy)
{
    /* the slope turned to the screen (x right, y up): a mirrored or upturned
       copy shades as it is drawn */
    highp vec2 gs = vec2(g.x * (uvDx.x < 0.0 ? -1.0 : 1.0), g.y * (uvDy.y > 0.0 ? 1.0 : -1.0));
    highp vec3 n = normalize(vec3(-gs.x, -gs.y, 1.0));
    highp float d = uLitSun.w * (dot(n, uLitSun.xyz) - uLitSun.z)
                  + uLitMoon.w * (dot(n, uLitMoon.xyz) - uLitMoon.z);
    for (int i = 0; i < ${LIT.LAMPS}; i++) {
        highp vec4 L = uLitLamps[i];
        if (L.w <= 0.0) continue;
        highp vec2 v = (L.xy - vLitPos) * uLitView;
        highp float dist = length(v);
        highp float k = L.w * clamp(1.0 - dist / max(L.z, 1.0), 0.0, 1.0);
        if (k <= 0.0) continue;
        highp vec3 l = normalize(vec3(v, ${LIT.LAMP_Z}.0));
        d += k * (dot(n, l) - l.z);
    }
    highp float st = clamp(floor(d * ${LIT.BAND_K} + 0.5), -2.0, 1.0);
    return 1.0 + st * (st > 0.0 ? ${LIT.LIFT} : ${LIT.SINK});
}
`;
/* v2.3.6963 (card LIT, PR 4): the palette programs' blend, for their lit
   variants (paletteTex.js litBlend): the flat blend's own arithmetic, its four
   colours kept, so a picture lit by its colours (vLit 2) takes its slope from
   them with no read more.  Where the four numbers are one the colour is read
   once and the slope stays 0: a flat patch is exactly its own colour */
export function litBlendText() {
  return `    highp vec4 c;
    if (n00 == n10 && n00 == n01 && n00 == n11) c = colourOf(n00, row);
    else {
        highp vec4 c00 = colourOf(n00, row);
        highp vec4 c10 = colourOf(n10, row);
        highp vec4 c01 = colourOf(n01, row);
        highp vec4 c11 = colourOf(n11, row);
        c = mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
        if (vLit > 1.5) litG = litColGrad(c00, c10, c01, c11, f);
    }`;
}
/* after the colour is looked up (premultiplied: rgb held to alpha) */
export const LIT_APPLY = `    if (vLit > 0.5) c.rgb = min(c.rgb * litShade(litG, uvDx, uvDy), vec3(c.a));
`;

/* QA probe, house style */
if (typeof window !== 'undefined') {
  /* QA only: { sunK, moonK, lamps: [{ fx, fy (0..1 of the screen), r (CSS px), a }] }, or null to let go */
  window.__btLitHold = (h) => { _hold = h && typeof h === 'object' ? h : null; _last.sun = -1; return !!_hold; };
  window.__btLit = () => ({ on: _on, ..._stats, frames: _frames,
    shapeMB: +(_stats.shapeBytes / 1048576).toFixed(2),
    sunK: +_U.uLitSun[3].toFixed(3), moonK: +_U.uLitMoon[3].toFixed(3),
    lamps: Array.from(_lamps).map((v) => +v.toFixed(3)) });
}
