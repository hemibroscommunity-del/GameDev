/* ═══ v2.3.7090 (card ART, part 7, job 2): THE WIND OVER THE GRASS, A TRIAL ═══
 *
 * The owner, 2026-12-03, in his session: *"The grounds need to be animated /
 * Or at least Mimic movement maybe you can change using code"*; and on the
 * painted meadow (?paintedground=1), 04:24 UTC: *"It looks better than the
 * other way. Fine but still looks flat ... Any wind would help too"*.
 *
 * Under `?grasswind=1` (off by default) a soft shade rolls across the meadow
 * grass (the commons' ground) as gusts pass: the SAME gust fronts that sway
 * the trees and bushes (worldLife.js gustAt: two trains of fronts rolling
 * downwind at 70 game px a second, 8 and 13 s apart at a spot), on the same
 * clock (lifeClock.js, set by worldLife.js) and the same wind (timeOfDay.js windAt), so
 * a gust darkens the grass as it reaches the trees.  Inside a gust the
 * blades' sheen streaks downwind -- fine light lines along the wind, moving
 * -- and a slow patchiness across the wind keeps it from reading as bands.
 *
 * HOW.  As the water (wheelWater.js): one quad over each piece of ground
 * that holds the grass, made and freed with the piece (wheelGround.js), its
 * GRASS FIELD laid by the ground worker (ground-worker.js GRASS WIND: one
 * texel an art px, red on the grass) read smooth, so the shade fades out at
 * the grass's ragged edge and never falls on a yard or a road.  A piece
 * wholly grass shares one 1 x 1 texture.  The quad draws a premultiplied
 * shade OVER the piece (nothing read back, nothing re-laid): darker green
 * where the gust presses the grass, the sheen added.  Its own program, not
 * the ground's (ONE_BATCHER and the LIT programs untouched).
 *
 * COST.  One quad (one draw) a grass piece in view (the commons round the
 * town: about 20-30 standing); a field is 134 x 134 texels, 70 KB on the chip
 * a piece at the grass's edge (pieces wholly grass share one texel); per
 * frame two uniforms change (the clock, the wind's way), no structural change.
 * WebGL2 only; on anything else, or a program that did not build, the grass
 * stays still, as without the switch.  Built behind the Wheel's loading screen
 * (prewarmWheelWind, the v2.3.2904 rule) only under the switch.
 *
 * Probe: `window.__btWind.probe()`.  `?grasswind=1` alone; the page's one
 * reader (switches.js).
 */
import { Container, Mesh, MeshGeometry, Shader, GlProgram, UniformGroup, Texture, BufferImageSource } from 'pixi.js';
import { sw } from '../game/switches.js';
import { windAt, lightingAt, dayPhase } from '../game/timeOfDay.js';
import { lifeClock } from './lifeClock.js';
import { wheelWaterRenderer } from './wheelWater.js';

const VERT = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
out vec2 vWorld;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main(void)
{
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vUV = aUV;
    vWorld = aPosition;
}
`;

/* highp: vWorld runs past 87,000 game px on the long Wheel.  The gust phases
   come in already wrapped (uPhase), so nothing large is multiplied by time. */
const FRAG = `
in vec2 vUV;
in vec2 vWorld;
out vec4 finalColor;

uniform sampler2D uGrass;
uniform vec2 uWindDir;     /* the wind's way, a unit vector (windAt) */
uniform vec3 uPhase;       /* the two gust trains' phases and the swell's (gustAt), wrapped on the CPU */
uniform float uStream;     /* the sheen's drift, wrapped */
uniform float uStrength;   /* 0 still; 1 as made */
uniform vec3 uLight;       /* the sky's light now (lightingAt mul): the sheen dims at night */

float h12(vec2 p)
{
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float vn(vec2 p)
{
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y);
}
/* worldLife.js front(): 0 until the front, a quick rise, a long ease back */
float front(float p)
{
    float u = fract(p);
    if (u < 0.05) return u / 0.05;
    if (u < 0.34) { float d = (u - 0.05) / 0.29; return (1.0 - d) * (1.0 - d); }
    return 0.0;
}

void main(void)
{
    float grass = texture(uGrass, vUV).r;
    if (grass < 0.004 || uStrength <= 0.0) { finalColor = vec4(0.0); return; }
    /* along the wind (s) and across it (q), game px; reduced before use */
    float s = dot(vWorld, uWindDir);
    float q = dot(vWorld, vec2(-uWindDir.y, uWindDir.x));
    float sr = mod(s, 7280.0);   /* 7280 = 560 x 13 = 910 x 8: both trains repeat on it */
    /* gustAt, the same fronts at the same places and moments */
    float g1 = front(uPhase.x - sr / 560.0);
    float g2 = front(uPhase.y - sr / 910.0);
    float k = 0.6 + 0.4 * sin(uPhase.z + mod(s, 9424.78) / 1500.0);
    float g = min(1.0, (g1 * 0.85 + g2 * 0.65) * k);
    /* the gust's edge broken across the wind: patches, not bands */
    float patchy = 0.55 + 0.9 * vn(vec2(sr / 420.0, mod(q, 4096.0) / 260.0));
    /* PREVIEW 4 (the owner, 06:15 UTC: "a bit too windy"): only a gust's
       strong part shows (the threshold), so fewer and smaller patches roll by */
    float press = smoothstep(0.35, 1.0, clamp(g * patchy, 0.0, 1.0));
    /* the sheen: fine streaks along the wind, drifting downwind, brightest in a gust */
    float st = vn(vec2(sr / 26.0 - uStream, mod(q, 4096.0) / 3.5));
    float sheen = smoothstep(0.62, 0.92, st) * (0.1 + 0.9 * press);   /* PREVIEW 4: a calm sheen between gusts 0.25 -> 0.1 */
    float shade = 0.12 * press * uStrength * grass;   /* PREVIEW 4: 0.24 -> 0.12 */
    float light = 0.07 * sheen * uStrength * grass;   /* PREVIEW 4: 0.15 -> 0.07 */
    /* premultiplied: a darker green laid over, the sheen added on top */
    vec3 dark = vec3(0.04, 0.10, 0.02);
    vec3 lit = vec3(0.85, 0.95, 0.55) * uLight;
    finalColor = vec4(dark * shade + lit * light, shade);
}
`;

let _program = null;
function program() {
  if (!_program) _program = GlProgram.from({ vertex: VERT, fragment: FRAG, name: 'bt-wheel-wind', preferredFragmentPrecision: 'highp' });
  return _program;
}

/* uniform names of our own (never uColor: Pixi's per-mesh name, mesh-uniforms.test) */
const _uni = new UniformGroup({
  uWindDir: { value: new Float32Array([1, 0]), type: 'vec2<f32>' },
  uPhase: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' },
  uStream: { value: 0, type: 'f32' },
  uStrength: { value: 1, type: 'f32' },
  uLight: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
});

let _ok = null;              /* null: not built yet; true: built and linked; false: not on this device */
let _held = null;            /* QA: the clock held, for pictures */
let _live = null;
const _stats = { meshes: 0, fields: 0, uniform: 0, fieldBytes: 0, made: 0, prewarmed: false, why: null };

/** `?grasswind=1`: the trial is asked for (the page's one reader) */
export function grassWindAsked() {
  try { return !!sw('grasswind'); } catch (e) { return false; }
}

function renderer() { return wheelWaterRenderer(); }
function webgl2() {
  const r = renderer();
  return !!(r && r.context && r.context.webGLVersion === 2 && r.gl);
}
function linked() {
  try {
    const r = renderer(), gl = r && r.gl;
    const pd = r && r.shader && typeof r.shader._getProgramData === 'function' ? r.shader._getProgramData(program()) : null;
    if (!gl || !pd || !pd.program) return false;
    return !!gl.getProgramParameter(pd.program, gl.LINK_STATUS);
  } catch (e) { return false; }
}

const _oneTex = new Map();
function grassTexture(gf) {
  if (gf.uniform) {
    let t = _oneTex.get('all');
    if (!t || t.destroyed) {
      t = new Texture({ source: new BufferImageSource({ resource: new Uint8Array([255, 0, 0, 255]), width: 1, height: 1,
        format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha' }) });
      _oneTex.set('all', t);
    }
    return { tex: t, own: false };
  }
  return { tex: new Texture({ source: new BufferImageSource({ resource: gf.data, width: gf.w, height: gf.h,
    format: 'rgba8unorm', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha' }) }), own: true };
}

function quad(x0, y0, x1, y1, u0, v0, u1, v1) {
  return new MeshGeometry({
    positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
    uvs: new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
}
function meshFor(tex, geometry) {
  const shader = new Shader({ glProgram: program(), resources: { uGrass: tex.source, windUniforms: _uni } });
  return new Mesh({ geometry, shader });
}
function unmake(mesh) {
  if (!mesh) return;
  const g = mesh.geometry, sh = mesh.shader;
  try { mesh.destroy(); } catch (e) { /* gone */ }
  try { if (g) g.destroy(true); } catch (e) { /* gone */ }
  try { if (sh) sh.destroy(false); } catch (e) { /* gone */ }
}

/** Build the program behind the Wheel's loading screen (worldTrial.js
 *  preloadWheel), only under the switch: one small quad drawn compiles it. */
export function prewarmWheelWind() {
  if (_ok != null) return _ok;
  if (!grassWindAsked()) return false;
  if (!webgl2()) { _ok = false; _stats.why = 'no WebGL 2'; return false; }
  let mesh = null;
  try {
    mesh = meshFor(grassTexture({ uniform: true }).tex, quad(0, 0, 8, 8, 0, 0, 1, 1));
    mesh.alpha = 0.001;
    renderer().render({ container: mesh });
    _ok = linked();
    if (!_ok) _stats.why = 'the wind program did not build on this device';
  } catch (e) { _ok = false; _stats.why = String((e && e.message) || e).slice(0, 200); }
  unmake(mesh);
  _stats.prewarmed = true;
  return _ok;
}

/** The wind over the Wheel's grass: one quad a piece that holds it. */
export class WheelWind {
  constructor(parent) {
    this.root = new Container();
    this.root.label = 'wheelWind';
    parent.addChild(this.root);
    this.meshes = new Map();   /* "i,j" -> { mesh, tex (its own, or null when shared), bytes } */
    this.dead = false;
    _live = this;
  }

  /** asked for, and drawable here */
  static on() {
    if (!grassWindAsked() || !webgl2()) return false;
    if (_ok == null) prewarmWheelWind();
    return _ok === true;
  }

  /** The piece at (i, j) was laid (or laid again): its quad over the grass, or none. */
  set(key, i, j, gf, info) {
    if (this.dead) return;
    this.drop(key);
    if (!gf || (!gf.data && !gf.uniform) || !WheelWind.on()) return;
    const cs = info.chunk.gamePx, art = info.chunk.artPx;
    const ap = (gf.w - art) / 2;
    const x0 = i * cs, y0 = j * cs;
    const u0 = ap / gf.w, u1 = (ap + art) / gf.w, v0 = ap / gf.h, v1 = (ap + art) / gf.h;
    const { tex, own } = grassTexture(gf);
    const mesh = meshFor(tex, quad(x0, y0, x0 + cs, y0 + cs, gf.uniform ? 0 : u0, gf.uniform ? 0 : v0, gf.uniform ? 1 : u1, gf.uniform ? 1 : v1));
    this.root.addChild(mesh);
    this.meshes.set(key, { mesh, tex: own ? tex : null, bytes: own ? gf.w * gf.h * 4 : 0 });
    _stats.made++;
    this._count();
  }

  drop(key) {
    const e = this.meshes.get(key);
    if (!e) return;
    this.meshes.delete(key);
    unmake(e.mesh);
    if (e.tex) { try { e.tex.destroy(true); } catch (err) { /* gone */ } }
    this._count();
  }

  /** Once a frame: the gusts' clock and the wind's way, as the trees have them. */
  tick(now) {
    if (this.dead || !this.meshes.size) return;
    const lt = lifeClock();
    const t = _held != null ? _held : (lt != null ? lt : now / 1000);
    const w = windAt(now);
    const u = _uni.uniforms;
    u.uWindDir[0] = Math.cos(w.ang); u.uWindDir[1] = Math.sin(w.ang);
    /* gustAt's (t * 70 - s) / 560 and / 910 + 0.37, and its t / 13, wrapped
       here so the chip never multiplies a large clock */
    u.uPhase[0] = ((t * 70) / 560) % 1;
    u.uPhase[1] = ((t * 70) / 910 + 0.37) % 1;
    u.uPhase[2] = (t / 13) % (2 * Math.PI);
    u.uStream = (t * 2.2) % 4096;
    try { const m = lightingAt(dayPhase(now)).mul; u.uLight[0] = m[0]; u.uLight[1] = m[1]; u.uLight[2] = m[2]; } catch (e) { /* the day's */ }
  }

  _count() {
    let fields = 0, uni = 0, bytes = 0;
    for (const e of this.meshes.values()) { if (e.tex) fields++; else uni++; bytes += e.bytes; }
    _stats.meshes = this.meshes.size; _stats.fields = fields; _stats.uniform = uni; _stats.fieldBytes = bytes;
  }

  destroy() {
    if (this.dead) return;
    for (const key of [...this.meshes.keys()]) this.drop(key);
    this.dead = true;
    if (_live === this) _live = null;
    try { this.root.destroy(); } catch (e) { /* gone */ }
    _stats.meshes = 0; _stats.fields = 0; _stats.uniform = 0; _stats.fieldBytes = 0;
  }
}

/* QA (mp-paintedground): what is drawn; the clock held for pictures; the strength */
if (typeof window !== 'undefined') {
  window.__btWind = {
    probe: () => ({ ..._stats, ok: _ok, asked: grassWindAsked(), webgl2: webgl2(), strength: _uni.uniforms.uStrength, live: !!(_live && !_live.dead) }),
    hold: (sec) => { _held = sec == null ? null : +sec; },
    strength: (k) => { _uni.uniforms.uStrength = Math.max(0, Math.min(4, +k || 0)); },
  };
}
