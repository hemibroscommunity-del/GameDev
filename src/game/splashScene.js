/* v2.3.7500: the menu and the world loader share one camera. All distances
   are in CSS pixels, except the projected landmarks in the original art. */
export const SPLASH_LAYERS = {
  sky:     { z: 0,  overscan: 1.06, parallax: .15, src: '/ui/welcome/splash/layer1-sky.webp' },
  castles: { z: 10, overscan: 1.08, parallax: .35, src: '/ui/welcome/splash/layer2-castles.webp' },
  valley:  { z: 20, overscan: 1.10, parallax: .65, src: '/ui/welcome/splash/layer3-valley.webp' },
  stage:   { z: 30, overscan: 1.12, parallax: 1,   src: '/ui/welcome/splash/layer4-stage.webp' },
  hero:    { z: 35, overscan: 1, parallax: 1 },
  logo:    { z: 40, overscan: 1, parallax: .20, src: '/ui/welcome/splash/layer5-logo.webp?v=2.3.7501' },
};
export const PUSH_MS = 900;
export const TOUCHDOWN_MS = 610;
export const FOOT_V = .85;
const edges = {
  SplashLoading: { ready: 'TapToStart', back: 'MainMenu', world: 'WorldLoading' },
  TapToStart: { enter: 'Transitioning' },
  Transitioning: { finish: 'MainMenu' },
  MainMenu: { play: 'WorldLoading' },
  WorldLoading: {},
};
export function nextSplashPhase(phase, event) {
  const next = edges[phase]?.[event];
  return typeof next === 'string' ? next : phase;
}
const clamp = (t, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, t));
export function easeInOutCubic(t) {
  t = clamp(t);
  return t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
}
export function cameraState(progress, out = {}) {
  const e = easeInOutCubic(progress);
  out.zoom = 1 + .14 * e;
  out.offsetYFrac = -.04 * e;
  return out;
}
export function logoTransform(progress, out = {}) {
  out.header = easeInOutCubic(progress);
  out.scale = 1 - .60 * out.header;
  return out;
}
export function heroDropCurve(ms, out = {}) {
  const t = clamp((ms - 250) / (TOUCHDOWN_MS - 250));
  const settle = clamp((ms - TOUCHDOWN_MS) / 235);
  const squash = Math.sin(settle * Math.PI * 2) * (1 - settle) * .17;
  out.height = 1 - t * t;
  out.opacity = clamp(t * 4);
  out.xScale = 1 + squash;
  out.yScale = 1 - squash;
  out.landed = t === 1;
  return out;
}
export function hudRevealProgress(ms) {
  return 1 - (1 - clamp((ms - 350) / (PUSH_MS - 350))) ** 3;
}

function axis(drift, tilt, mouse) {
  return clamp(
    .26 * drift + .76 * clamp(tilt / 18, -1, 1) + .46 * clamp(mouse, -1, 1), -1, 1);
}
export function computePanVector(sec, gyroX, gyroY, pointerX, pointerY, reduced, out = {}) {
  out.panX = reduced ? 0 : axis(Math.sin(sec * .42), gyroX, pointerX);
  out.panY = reduced ? 0 : axis(Math.cos(sec * .31), gyroY, pointerY);
  return out;
}
export function mostRecentBro(roster) {
  return roster.reduce((last, row) => (Number(row.at) || 0) > (Number(last?.at) || 0) ? row : last, roster[0]);
}

function place(out, w, h, cx, cy, anchor, layer, pan) {
  out.w = w;
  out.h = h;
  out.maxPanPx = Math.min((layer.overscan - 1) * Math.min(w, h) * .45, cy * .038, cx * .067);
  const travel = out.maxPanPx * layer.parallax;
  out.x = cx - w / 2 + pan.panX * travel;
  out.y = cy - h * anchor + pan.panY * travel;
  return out;
}
export function coverFrame(vw, vh, layer, camera, pan, out = {}) {
  const h = Math.max(vh, vw * 9 / 16) * layer.overscan * camera.zoom;
  const w = h * 16 / 9;
  place(out, w, h, vw / 2, vh * (.5 + camera.offsetYFrac), .5, layer, pan);
  out.x = clamp(out.x, vw - w, 0);
  out.y = clamp(out.y, vh - h, 0);
  return out;
}

/* v2.3.7500: only the sky is opaque. Fitting the cutouts independently
   keeps both spires in portrait and the same ledge under the boots. The
   lower edge dissolves into the menu scrim below the ledge. Match the
   zero-pan sizes of the static plates in game.css. */
export function sceneFrames(w, h, hud, progress, pan, out = {}) {
  const { sky, castles, valley, stage } = SPLASH_LAYERS;
  const camera = cameraState(progress, out.camera);
  out.camera = camera;
  out.sky = coverFrame(w, h, sky, camera, pan, out.sky);
  const e = easeInOutCubic(progress);
  const zoom = camera.zoom;
  const lift = Math.max(0, hud + h * .04 - h * .20) * e;
  const platform = h * (.84 + camera.offsetYFrac) - lift;
  const horizon = h * (.515 + camera.offsetYFrac) - lift * .52;
  const towerH = Math.min(h, w * .80) * zoom;
  out.castles = place(out.castles || {}, w * castles.overscan * zoom, Math.min(towerH, horizon * 2.08),
    w / 2, horizon, .5, castles, pan);
  out.valley = place(out.valley || {}, Math.max(w * valley.overscan, h * .84) * zoom,
    Math.min(h * 1.10, Math.max(h * .98, w * .88)) * zoom, w / 2, horizon - .017 * h, .5, valley, pan);
  out.stage = place(out.stage || {}, Math.max(w * stage.overscan, h * .96) * zoom,
    h * stage.overscan * zoom, w / 2, platform, FOOT_V, stage, pan);
  return out;
}
