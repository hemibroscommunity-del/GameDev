/* === v2.3.6943: THE LIGHT TABLE'S STAGE (card OG part 23) ===

   Owner, 2026-12-02: "I want to convert my entire game to higher graphics
   using "lit 2d" where objects appear 3 dimensional through use of lighting
   and I don't know if I need to reprocess all of the game art".

   A corner of the game drawn with WebGL: the game's own pictures, read from
   the files it ships, each with a shape picture shape.js makes at load, and
   a light dragged with a finger.  It draws only when something changes (a
   drag, a control), never on a clock.  Nothing here is imported from src/:
   the game is unchanged.

   SCALE: the stage is 480 x 620 game px, shown across the phone's width, so
   a game px is ~0.81 CSS px on a 390-wide iPhone -- the game's own ~2.47
   device px a game px at 3x.  Each picture keeps its game size (see THINGS);
   the Town Hall stands at its full size, so the stage's top cuts its roof,
   as the game's camera would.  Pictures are sampled NEAREST, and the light
   is worked out once per picture pixel, so it falls in whole pixels. */

import { makeShape } from './shape.js';

const STAGE_W = 480, STAGE_H = 620;

/* The things on the stage: their game files (read, never copied), how many
   game px one picture px is, and where their feet stand. */
const THINGS = [
  { id: 'hall', label: 'Town Hall', url: '/sprites/props/mayor-house-still.png',
    /* the Town Hall's worldH 550 on the old 120-px person, at the bro's 106 */
    gamePx: 486 / 512, x: 300, foot: 300 },
  { id: 'tree', label: 'Pine tree', url: '/sprites/trees/tree-pine.webp',
    /* drawn ~240 game px tall; its 1254-px file is first shrunk to the art
       law's 2 picture px a game px (the game's chip does the same shrink) */
    gamePx: 0.5, fileGamePx: 0.26, x: 62, foot: 440 },
  { id: 'lamp', label: 'Lamp post', url: '/sprites/props/lamp-post.webp',
    gamePx: 220 / 347, x: 420, foot: 450, lamp: true },
  { id: 'bro', label: 'The bro', url: '/sprites/player/stand-south.png',
    /* the body's LOCAL_SCALE (characterPortrait.js), with the steel chest
       plate laid on as the game does: its 128 frame doubled onto the 256 */
    overlay: '/sprites/gear/chest/steelplate/stand-south.png',
    gamePx: 0.421875, x: 250, foot: 520 },
  { id: 'rotcap', label: 'Rotcap', url: '/sprites/monsters/rotcap/walk.png',
    frame: 256, gamePx: 0.5, x: 110, foot: 590 },
  { id: 'ore', label: 'Iron ore', url: '/sprites/ore/ore-iron.png',
    gamePx: 0.33, x: 385, foot: 590 },
];
const GROUNDS = ['/world/ground/commons-A.png', '/world/ground/plaza-A.png'];
const GROUND_GAME_PX = 0.5;     /* a 1024 swatch covers 512 game px */

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const statusEl = $('status');

const state = {
  lit: 1, night: 0, stepped: 1, paving: 0, show: 0,
  round: 0.7, detail: 0.5, lightZ: 60,
  finger: { x: 300, y: 380 },
  solo: null,
};

/* ---------- loading ---------- */

function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('could not load ' + url));
    im.src = url;
  });
}

function pixelsOf(cnv) {
  const ctx = cnv.getContext('2d', { willReadFrequently: true });
  return ctx.getImageData(0, 0, cnv.width, cnv.height).data;
}

async function pictureFor(t) {
  const im = await loadImage(t.url);
  let w = t.frame || im.naturalWidth, h = im.naturalHeight;
  let cnv = document.createElement('canvas');
  cnv.width = w; cnv.height = h;
  let ctx = cnv.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(im, 0, 0, w, h, 0, 0, w, h);      /* a strip: its first frame */
  if (t.overlay) {
    const ov = await loadImage(t.overlay);
    const k = w / ov.naturalWidth;                 /* the 128 gear frame onto the 256 body */
    ctx.drawImage(ov, 0, 0, ov.naturalWidth * k, ov.naturalHeight * k);
  }
  let gamePx = t.gamePx;
  if (t.fileGamePx) {
    /* the file is far finer than the game shows it: shrink it to the art
       law's 2 picture px a game px, smoothly, as the graphics chip would */
    const k = t.fileGamePx / t.gamePx;
    const c2 = document.createElement('canvas');
    c2.width = Math.round(w * k); c2.height = Math.round(h * k);
    const x2 = c2.getContext('2d', { willReadFrequently: true });
    x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = 'high';
    x2.drawImage(cnv, 0, 0, c2.width, c2.height);
    cnv = c2; w = c2.width; h = c2.height;
  }
  return { cnv, w, h, gamePx, rgba: pixelsOf(cnv) };
}

function bboxOf(rgba, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rgba[(y * w + x) * 4 + 3] >= 128) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/* The lamp's glass: the centroid of its bright warm pixels. */
function lampGlass(rgba, w, h) {
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4;
    if (rgba[p + 3] >= 128 && rgba[p] > 200 && rgba[p + 1] > 140 && rgba[p + 2] < 120) { sx += x; sy += y; n++; }
  }
  return n ? { u: sx / n, v: sy / n } : { u: w / 2, v: h * 0.17 };
}

/* ---------- WebGL ---------- */

const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false });

const VS = `
attribute vec2 aPos; attribute vec2 aUV;
varying vec2 vUV;
void main() {
  vUV = aUV;
  gl_Position = vec4(aPos.x / ${STAGE_W}.0 * 2.0 - 1.0, 1.0 - aPos.y / ${STAGE_H}.0 * 2.0, 0.0, 1.0);
}`;

const FS = `
precision highp float;
uniform sampler2D uCol; uniform sampler2D uShape;
uniform vec2 uTexSize;      /* picture px */
uniform vec2 uOrigin;       /* stage position of the picture's corner */
uniform float uScale;       /* stage px per picture px */
uniform float uLit, uNight, uStep, uShow, uRound, uDetail;
uniform vec3 uFinger;       /* the light: ground x, ground y, height */
uniform vec3 uLamp; uniform float uLampOn;
uniform float uReach;       /* the lights' reach, scaled in the one-thing view */
varying vec2 vUV;

float dec(float b) { return tan((b - 0.5) * 3.14159265 * 0.999); }

vec3 point(vec3 N, vec3 W, vec3 L, float reach, vec3 col, float fl) {
  vec3 d = L - W;
  float dist = length(d);
  float att = clamp(1.0 - dist / reach, 0.0, 1.0);
  att *= att;
  float diff = fl > 0.5 ? 1.0 : max(dot(N, d / max(dist, 0.001)), 0.0);
  return col * diff * att;
}

void main() {
  vec2 tp = floor(vUV * uTexSize) + 0.5;            /* one answer per picture pixel */
  vec2 uv = tp / uTexSize;
  vec4 c = texture2D(uCol, uv);
  if (c.a < 0.02) discard;
  vec4 s = texture2D(uShape, uv);
  vec2 g = uRound * vec2(dec(s.r), dec(s.g)) + uDetail * vec2(dec(s.b), dec(s.a));
  vec3 p = normalize(vec3(-g.x, -g.y, 1.0));       /* x right, y down, z toward you */
  if (uShow > 0.5) { gl_FragColor = vec4(p.x * 0.5 + 0.5, -p.y * 0.5 + 0.5, p.z * 0.5 + 0.5, c.a); return; }

  /* THE LIGHT'S MODEL, the usual lit 2D: the picture is a relief facing
     you, a light sits over the stage where the finger is, raised toward you
     by the height slider, and lights what faces it.  (A first try put the
     light's spot on the ground below the finger, which counted a light
     beside the bro's chest as BEHIND him: right on paper, wrong under a
     finger.) */
  vec2 P = uOrigin + tp * uScale;                   /* stage position */
  vec3 N = p;
  vec3 W = vec3(P, 0.0);
  float fl = uLit > 0.5 ? 0.0 : 1.0;     /* Flat: the game's light map, no shape */
  vec3 light;
  if (uNight < 0.5) {
    if (uLit < 0.5) { gl_FragColor = c; return; }   /* the game today, by day */
    vec3 sun = normalize(vec3(-0.55, -0.45, 0.70));  /* from the upper left, over your shoulder */
    /* ambient plus the sun: a flat patch of ground comes out near its own
       colour, so Lit and Flat match on average and only the shape differs */
    light = vec3(0.36, 0.38, 0.44) + vec3(0.95, 0.92, 0.84) * max(dot(N, sun), 0.0)
          + point(N, W, uFinger, uReach * 1.1, vec3(0.95, 0.88, 0.72), fl);
  } else {
    light = vec3(0.13, 0.15, 0.26)
          + point(N, W, uFinger, uReach, vec3(1.0, 0.68, 0.38) * 1.8, fl)
          + uLampOn * point(N, W, uLamp, uReach * 1.1, vec3(1.0, 0.82, 0.52) * 1.6, fl);
  }
  if (uStep > 0.5 && uLit > 0.5) {
    float lum = dot(light, vec3(0.3, 0.59, 0.11));
    float q = max(floor(lum * 4.0 + 0.5) / 4.0, 0.25);
    light *= q / max(lum, 0.001);
  }
  gl_FragColor = vec4(min(c.rgb * light, vec3(1.0)), c.a);
}`;

/* The blob shadows and the light's own marker: a soft ellipse. */
const FS_BLOB = `
precision mediump float;
uniform vec4 uColor; uniform float uAdd;
varying vec2 vUV;
void main() {
  vec2 d = vUV * 2.0 - 1.0;
  float r = dot(d, d);
  if (r > 1.0) discard;
  float a = uColor.a * (1.0 - r) * (1.0 - r);
  gl_FragColor = vec4(uColor.rgb * (uAdd > 0.5 ? a : 1.0), uAdd > 0.5 ? 1.0 : a);
}`;

function program(vs, fs) {
  const mk = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(pr, 0, 'aPos'); gl.bindAttribLocation(pr, 1, 'aUV');
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  const u = {};
  const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i); u[a.name] = gl.getUniformLocation(pr, a.name); }
  return { pr, u };
}

function texture(data, w, h, repeat) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    data instanceof Uint8Array ? data : new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}

const buf = gl && gl.createBuffer();
function quad(x0, y0, x1, y1, u0, v0, u1, v1) {
  const d = new Float32Array([x0, y0, u0, v0, x1, y0, u1, v0, x0, y1, u0, v1, x1, y1, u1, v1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
  gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

let LIT = null, BLOB = null;
const things = [];
const grounds = [];

/* Where a thing is drawn: on the stage, or alone and large. */
function placeOf(t) {
  if (state.solo && state.solo !== t) return null;
  const b = t.bbox;
  if (!state.solo) {
    const s = t.gamePx;
    return { s, ox: t.x - (b.x0 + b.x1) / 2 * s, oy: t.foot - b.y1 * s, foot: t.foot, k: 1 };
  }
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
  const s = Math.min(STAGE_W * 0.86 / bw, STAGE_H * 0.78 / bh);
  const foot = STAGE_H * 0.88;
  return { s, ox: STAGE_W / 2 - (b.x0 + b.x1) / 2 * s, oy: foot - b.y1 * s, foot, k: s / t.gamePx };
}

let queued = false;
function draw() {
  if (queued || !LIT) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; drawNow(); });
}

function drawNow() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const cssW = canvas.clientWidth || STAGE_W;
  const W = Math.round(cssW * dpr), H = Math.round(cssW * STAGE_H / STAGE_W * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);

  const soloT = state.solo;
  const soloK = soloT ? Math.min(placeOf(soloT).k, 3) : 1;
  const reach = 240 * soloK;
  const F = [state.finger.x, state.finger.y, state.lightZ * soloK];
  let lamp = [0, 0, 0], lampOn = 0;
  for (const t of things) {
    if (!t.lamp) continue;
    const pl = placeOf(t);
    if (!pl) continue;
    const gx = pl.ox + t.glass.u * pl.s, gy = pl.oy + t.glass.v * pl.s;
    lamp = [gx, gy, 30 * soloK];          /* at its glass, a little toward you */
    lampOn = 1;
  }

  const L = LIT;
  gl.useProgram(L.pr);
  gl.uniform1i(L.u.uCol, 0); gl.uniform1i(L.u.uShape, 1);
  gl.uniform1f(L.u.uLit, state.lit); gl.uniform1f(L.u.uNight, state.night);
  gl.uniform1f(L.u.uStep, state.stepped); gl.uniform1f(L.u.uShow, state.show);
  gl.uniform1f(L.u.uRound, state.round); gl.uniform1f(L.u.uDetail, state.detail);
  gl.uniform3fv(L.u.uFinger, F); gl.uniform3fv(L.u.uLamp, lamp); gl.uniform1f(L.u.uLampOn, lampOn);
  gl.uniform1f(L.u.uReach, reach);

  /* the ground: one swatch repeated, a picture px half a game px (the ground
     is scaled with the thing in the one-thing view) */
  const gr = grounds[state.paving];
  const gs = GROUND_GAME_PX * soloK;
  gl.blendFunc(gl.ONE, gl.ZERO);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gr.col);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gr.shape);
  gl.uniform2f(L.u.uTexSize, gr.w, gr.h); gl.uniform2f(L.u.uOrigin, 0, 0);
  gl.uniform1f(L.u.uScale, gs);
  quad(0, 0, STAGE_W, STAGE_H, 0, 0, STAGE_W / (gr.w * gs), STAGE_H / (gr.h * gs));

  /* blob shadows */
  gl.useProgram(BLOB.pr);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform4f(BLOB.u.uColor, 0, 0, 0, state.night ? 0.3 : 0.45); gl.uniform1f(BLOB.u.uAdd, 0);
  const order = things.map((t) => [t, placeOf(t)]).filter((e) => e[1]).sort((a, b) => a[1].foot - b[1].foot);
  for (const [t, pl] of order) {
    const cx = pl.ox + (t.bbox.x0 + t.bbox.x1) / 2 * pl.s;
    const hw = (t.bbox.x1 - t.bbox.x0) * pl.s * 0.5 * (t.shadowK || 1);
    quad(cx - hw, pl.foot - hw * 0.28, cx + hw, pl.foot + hw * 0.22, 0, 0, 1, 1);
  }

  /* the things, back to front */
  gl.useProgram(L.pr);
  for (const [t, pl] of order) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.col);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.shape);
    gl.uniform2f(L.u.uTexSize, t.w, t.h); gl.uniform2f(L.u.uOrigin, pl.ox, pl.oy);
    gl.uniform1f(L.u.uScale, pl.s);
    quad(pl.ox, pl.oy, pl.ox + t.w * pl.s, pl.oy + t.h * pl.s, 0, 0, 1, 1);
  }

  /* the light itself, where the finger is */
  if (state.lit || state.night) {
    gl.useProgram(BLOB.pr);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(BLOB.u.uAdd, 1);
    const warm = state.night ? [1.0, 0.7, 0.35] : [1.0, 0.95, 0.8];
    gl.uniform4f(BLOB.u.uColor, warm[0], warm[1], warm[2], 0.9);
    const fx = state.finger.x, fy = state.finger.y;
    quad(fx - 7, fy - 7, fx + 7, fy + 7, 0, 0, 1, 1);
  }
}

/* ---------- touch ---------- */

function stagePoint(e) {
  const r = canvas.getBoundingClientRect();   /* a tool page, not the game: read on a touch, never in a frame */
  return { x: (e.clientX - r.left) / r.width * STAGE_W, y: (e.clientY - r.top) / r.height * STAGE_H };
}

function thingAt(pt) {
  const order = things.map((t) => [t, placeOf(t)]).filter((e) => e[1]).sort((a, b) => b[1].foot - a[1].foot);
  for (const [t, pl] of order) {
    const px = Math.floor((pt.x - pl.ox) / pl.s), py = Math.floor((pt.y - pl.oy) / pl.s);
    if (px < 0 || py < 0 || px >= t.w || py >= t.h) continue;
    if (t.rgba[(py * t.w + px) * 4 + 3] >= 128) return t;
  }
  return null;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const pt = stagePoint(e);
  down = { x: e.clientX, y: e.clientY, at: performance.now(), pt };
  state.finger = pt; draw();
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  state.finger = stagePoint(e); draw();
});
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.at < 350;
  const pt = down.pt;
  down = null;
  if (moved > 10 || !quick) return;
  /* a tap: a thing alone, large; a tap again comes back */
  if (state.solo) { state.solo = null; } else {
    const t = thingAt(pt);
    if (t) { state.solo = t; state.finger = { x: STAGE_W * 0.3, y: STAGE_H * 0.4 }; }
  }
  showStatus(); draw();
});
canvas.addEventListener('pointercancel', () => { down = null; });

/* ---------- controls ---------- */

function syncControls() {
  for (const seg of document.querySelectorAll('.seg')) {
    const v = state[seg.dataset.key];
    for (const b of seg.querySelectorAll('button')) b.classList.toggle('on', Number(b.dataset.v) === v);
  }
  $('show').classList.toggle('on', !!state.show);
  $('roundV').textContent = Math.round(state.round * 100);
  $('detailV').textContent = Math.round(state.detail * 100);
  $('heightV').textContent = state.lightZ;
}
for (const seg of document.querySelectorAll('.seg')) {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state[seg.dataset.key] = Number(b.dataset.v);
    syncControls(); draw();
  });
}
$('show').addEventListener('click', () => { state.show = state.show ? 0 : 1; syncControls(); draw(); });
$('round').addEventListener('input', (e) => { state.round = e.target.value / 100; syncControls(); draw(); });
$('detail').addEventListener('input', (e) => { state.detail = e.target.value / 100; syncControls(); draw(); });
$('height').addEventListener('input', (e) => { state.lightZ = Number(e.target.value); syncControls(); draw(); });
window.addEventListener('resize', draw);

function showStatus() {
  statusEl.textContent = state.solo ? state.solo.label + ' (tap to go back)' : '';
}

/* ---------- start ---------- */

async function start() {
  if (!gl) { statusEl.textContent = 'This browser has no WebGL, so the light table cannot draw.'; return; }
  LIT = program(VS, FS);
  BLOB = program(VS, FS_BLOB);
  syncControls();
  const times = [];
  for (const url of GROUNDS) {
    const pic = await pictureFor({ url, gamePx: GROUND_GAME_PX });
    const t0 = performance.now();
    const shape = makeShape(pic.rgba, pic.w, pic.h, { ground: true });
    times.push('ground ' + Math.round(performance.now() - t0) + ' ms');
    grounds.push({ w: pic.w, h: pic.h, col: texture(pic.rgba, pic.w, pic.h, true), shape: texture(shape, pic.w, pic.h, true) });
  }
  for (const def of THINGS) {
    statusEl.textContent = 'Making the shape of the ' + def.label.toLowerCase() + '...';
    const pic = await pictureFor(def);
    const t0 = performance.now();
    const shape = makeShape(pic.rgba, pic.w, pic.h);
    times.push(def.label + ' ' + pic.w + 'x' + pic.h + ' ' + Math.round(performance.now() - t0) + ' ms');
    const t = Object.assign({}, def, {
      w: pic.w, h: pic.h, gamePx: pic.gamePx, rgba: pic.rgba,
      bbox: bboxOf(pic.rgba, pic.w, pic.h),
      col: texture(pic.rgba, pic.w, pic.h, false), shape: texture(shape, pic.w, pic.h, false),
    });
    if (t.lamp) { t.glass = lampGlass(pic.rgba, pic.w, pic.h); t.shadowK = 0.6; }
    if (t.id === 'hall') t.shadowK = 0.9;
    things.push(t);
    draw();
  }
  $('timing').textContent = 'Shapes made on this phone: ' + times.join(', ') + '.';
  showStatus();
  draw();
  window.__litTable = { state, draw: drawNow, things };   /* for a screenshot script */
}

start().catch((err) => { statusEl.textContent = 'Something went wrong: ' + err.message; console.error(err); });
