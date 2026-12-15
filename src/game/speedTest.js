/* ═══ v2.3.3339: THE SPEED TEST ═══
 *
 * The owner, 2026-10-18: "Not so sure about the performance. The framerate is
 * definitely not totally smooth. It appears to be around 30fps to 40ish fps".
 *
 * On a phone what makes a frame slow is mostly the graphics chip -- the screen
 * drawn at three canvas pixels a CSS pixel, the shadow layer's pass, a pass
 * for each piece of shining metal, the moving water -- and no machine here has
 * one: the QA box draws in software, a few frames a second.  So the measuring
 * is done on the phone itself.  The test panel's Speed test (DevPanel) closes
 * the panel and, while you stand still, times the frames for a few seconds:
 *   - with everything on, as you play;
 *   - with the shadows (and the shine) off, then the metal shine alone, then
 *     the water still, then at a lower resolution if available;
 *   - v2.3.3453: and the metal shine drawn the old way, a pass of its own for
 *     each piece (lightfx/sheenBatch.js), which says what drawing it in the
 *     frame saves on that phone (a note, never "the biggest gain");
 *   - v2.3.3447: and the sprites drawn the old way, by three programs instead
 *     of one (paletteTex.js), which says what the one saves on that phone --
 *     or that it costs (a note, never "the biggest gain");
 *   - v2.3.3458: and the shadows drawn the old way, in a pass in the middle of
 *     the frame (lightfx/shadows.js), which says what drawing them before the
 *     frame saves on that phone (a note, never "the biggest gain");
 *   - then all of those off at once;
 * and puts everything back -- for this page only, nothing is saved, so a page
 * that dies mid-test comes back as it was.  A card shows the frames a second
 * for each (and how long the slowest frames took, the game's own work a frame,
 * and how many times a frame the graphics chip had to stop and switch to
 * another picture -- each one costs a phone), so a screenshot of it says what
 * costs the most on that phone.
 *
 * The usual rows can ride the next smoothness report.  `window.__btSpeedTest` is the last result (QA:
 * mp-speedtest); `?speedms=<ms>` shortens each step for a slow test machine.
 *
 * v2.3.5125: THE CARD IS SENT (the grand plan's step 1.2).  Each step's
 * frames a second, middle and slowest frame and the game's own work ride
 * the next smoothness report (debug/report.js queueSpeedCard), which goes
 * soon after, into the day's book's `speed` part: the owner reads every
 * phone's runs from the Test panel's "Copy table", not a screenshot.  The
 * card asks which device this is, from a list (debug/report.js
 * SPEED_MODELS: a page cannot read its model), kept on the device; only its
 * place in the list is sent.  Nothing is sent with the reports switched off
 * (About), or to a worker that does not take the card (v2.3.5127: its
 * `caps.report` 2; the card says which).
 */
import { COL } from '@/ui/mobile/dash/common.js';
import { lightFxOn, setLightFx } from '@/rendering/lightfx/lightFx.js';
import { sheenOn, setSheen } from '@/rendering/lightfx/glint.js';
import { sheenBatchOn, setSheenPass } from '@/rendering/lightfx/sheenBatch.js';   /* v2.3.3453 */
import { oneBatchOn, setOneBatchLive } from '@/rendering/paletteTex.js';   /* v2.3.3447 */
import { shadowPrepassOn, setShadowPrepass } from '@/rendering/lightfx/shadows.js';   /* v2.3.3458 */
import { renderDpr, setRenderResLive } from './renderRes.js';
import { deviceProfile } from './deviceProfile.js';   /* v2.3.4804: the device profile */
import { drawLane } from './drawLanes.js';   /* v2.3.5221: card O's lanes: the card names this page's */
import { pageAddress } from './switches.js';   /* v2.3.5740: the page's one reader (card T2) */
import { holdLadder } from './framePacer.js';   /* v2.3.5222: the ladder held still while it measures */
import { queueSpeedCard, SPEED_MODELS, speedModel, setSpeedModel, reportOn } from '@/debug/report.js';   /* v2.3.5125: the card is sent */

const SETTLE_MS = 1500;
const MEASURE_MS = 4000;
/* v2.3.7195 (PERF): a phone already draws at 2x. Offer a real comparison
   with 1.5x, only in the test. A smaller canvas keeps its present setting. */
function lowerRatio(current) {
  return current > 2.01 ? 2 : current > 1.51 ? 1.5 : 0;
}

function stepMs() {
  try {
    const m = /[?&]speedms=([0-9]+)\b/.exec(pageAddress() || '');   /* v2.3.5740: the address from the page's one reader (card T2) */
    if (m) return Math.max(300, Math.min(20000, +m[1]));
  } catch (e) { /* default */ }
  return MEASURE_MS;
}

function waves() {
  return (typeof window !== 'undefined' && window.__btWaves) || null;
}

/* Offer only the steps available at this resolution. */
function steps() {
  const current = renderDpr(), low = lowerRatio(current);
  const w = waves();
  const list = [
    { k: 'all', label: 'Everything on (as you play)', off: {} },
    { k: 'noshadow', label: 'No shadows (and no shine)', off: { light: true } },
    { k: 'noshine', label: 'No metal shine', off: { shine: true } },
  ];
  /* v2.3.3453: the shine drawn the old way, a pass of its own for each piece
     of metal (lightfx/sheenBatch.js), so the card says what drawing it in
     the frame saves on this phone */
  if (sheenBatchOn()) list.push({ k: 'shinepass', label: 'Metal shine the old way (a pass each)', off: { shinePass: true }, old: true });
  /* v2.3.3447: the sprites drawn the old way, by three programs instead of
     one (paletteTex.js ONE_BATCHER), so the card says what the one saves on
     this phone */
  if (oneBatchOn()) list.push({ k: 'threeprog', label: 'Three drawing programs (the old way)', off: { threeProg: true }, old: true });
  /* v2.3.3458: the shadows drawn the old way, in a pass in the middle of the
     frame (lightfx/shadows.js), so the card says what drawing them before the
     frame saves on this phone */
  if (shadowPrepassOn()) list.push({ k: 'shadowpass', label: 'Shadows the old way (a pass mid-frame)', off: { shadowPass: true }, old: true });
  if (w && w.off && w.on) list.push({ k: 'still', label: 'Still water', off: { water: true } });
  if (low === 2) list.push({ k: 'res2', label: 'Resolution 2x', off: { res: low } });
  /* Local comparison only. The report protocol has a 2x slot but none for 1.5x. */
  if (low === 1.5) list.push({ label: 'Resolution 1.5x', k: 'res15', off: { res: low } });
  /* Preserve the reported combination's historical 2x cap. */
  list.push({ k: 'bare', label: low === 2 ? 'Effects off at 2x' : 'Effects off', off: { light: true, shine: true, water: !!(w && w.off), res: low === 2 ? 2 : 0 } });
  return list;
}

/* what the page had, to put back (the water's live switch as it was: a QA
   page may have it off) */
function snapshot() {
  const w = waves();
  let water = true;
  try { water = !(w && w.probe) || !!w.probe().on; } catch (e) { water = true; }
  return { light: lightFxOn(), shine: sheenOn(), water, one: oneBatchOn(), pre: shadowPrepassOn() };
}

function setWater(w, on) {
  if (!w || !w.on || !w.off) return;
  if (on) w.on(); else w.off();
}

function apply(off, was) {
  setLightFx(off.light ? false : was.light, false);
  setSheen(off.shine ? false : was.shine, false);
  setWater(waves(), off.water ? false : was.water);
  setRenderResLive(off.res || 0);
  setSheenPass(!!off.shinePass);
  if (was.one) setOneBatchLive(!off.threeProg);
  if (was.pre) setShadowPrepass(!off.shadowPass);
}

function restore(was) {
  setLightFx(was.light, false);
  setSheen(was.shine, false);
  setWater(waves(), was.water);
  setRenderResLive(0);
  setSheenPass(false);
  if (was.one) setOneBatchLive(true);
  if (was.pre) setShadowPrepass(true);
}

/* count what the graphics chip is asked to do, a frame */
function glCounter(onFrame) {
  const app = window._pixiRenderer && window._pixiRenderer.app;
  const R = app && app.renderer;
  const gl = R && R.gl;
  /* v2.3.3458: + `resumes`, the frame set aside and picked up again -- a bind
     of the screen after a bind of another picture, while the frame is drawn
     (a render to the screen starts afresh, so its own start is not one; Pixi
     binding the screen again when it is already bound costs a chip nothing):
     what a phone's chip pays for, the whole frame out to memory and back */
  const c = { binds: 0, draws: 0, resumes: 0 };
  if (!gl) return { c, stop() {} };
  const fb = gl.bindFramebuffer, de = gl.drawElements, da = gl.drawArrays, rr = R.render;
  let last;
  R.render = function (o, ...rest) {
    const game = o && !o.target && o.container === app.stage;
    if (!(o && o.target)) last = undefined;
    const result = rr.call(this, o, ...rest);
    if (game) onFrame(c);
    return result;
  };
  gl.bindFramebuffer = function (t, f) { c.binds++; if (f == null && last != null) c.resumes++; last = f; return fb.call(this, t, f); };
  gl.drawElements = function () { c.draws++; return de.apply(this, arguments); };
  gl.drawArrays = function () { c.draws++; return da.apply(this, arguments); };
  return {
    c,
    stop() { gl.bindFramebuffer = fb; gl.drawElements = de; gl.drawArrays = da; R.render = rr; },
  };
}

/* The governor can change cadence without changing the drawing settings. */
function paceKey() {
  const p = window.__btPace?.();
  return p?.every ? p.every + '/' + p.changes : '';
}

/* v2.3.7195: the pacer can accept one callback in two. Count only
   successful game renders. The browser clock bounds the sample even when
   no draw succeeds. Like the GL counters this runs only during a test. */
function measure(ms) {
  return new Promise((resolve) => {
    const t = [], per = [];
    const pace = paceKey();
    const counter = glCounter(counted);
    let lastB = 0, lastR = 0, lastD = 0, callbacks = 0;
    const t0 = performance.now();
    function counted(c) {
      if (t.length) per.push({ binds: c.binds - lastB, resumes: c.resumes - lastR, draws: c.draws - lastD });
      lastB = c.binds; lastR = c.resumes; lastD = c.draws;
      t.push(performance.now());
    }
    function end() {
      callbacks++;
      const now = performance.now();
      if (now - t0 < ms || (t.length < 3 && now - t0 < ms + 1500)) {
        requestAnimationFrame(end);
        return;
      }
      counter.stop();
      let work = null;
      try {
        const s = (window.perfTracker && window.perfTracker.getSamples && window.perfTracker.getSamples()) || [];
        const inWin = s.filter((x) => x && x.t >= t0 && x.t <= now && typeof x.workMs === 'number');
        if (inWin.length) work = inWin.reduce((a, x) => a + x.workMs, 0) / inWin.length;
      } catch (e) { /* none */ }
      const canvas = typeof document !== 'undefined' && document.querySelector('.brotown-canvas');
      resolve({
        ...drawStats(t), callbacks, callbackFps: callbacks * 1000 / (now - t0), work,
        pace, paceChanged: paceKey() !== pace,
        passes: middle(per, 'binds') / 2,
        resumes: middle(per, 'resumes'),
        draws: middle(per, 'draws'),
        res: renderDpr(),
        cw: canvas?.width || 0, ch: canvas?.height || 0,
      });
    }
    requestAnimationFrame(end);
  });
}

function drawStats(t) {
  const d = [];
  for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
  d.sort((a, b) => a - b);
  const at = (q) => d[Math.min(d.length - 1, Math.floor(d.length * q))] || 0;
  const span = t[t.length - 1] - t[0];
  return { fps: span > 0 ? d.length * 1000 / span : 0, frames: t.length,
    p50: at(0.5), p95: at(0.95), p99: at(0.99), maxMs: at(1), over50: d.filter((ms) => ms > 50).length };
}

/* v2.3.3458: the middle frame's count (two middles averaged) */
function middle(per, k) {
  if (!per.length) return 0;
  const v = per.map((x) => x[k]).sort((a, b) => a - b);
  const h = v.length >> 1;
  return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── the card ── */
let _card = null;
function card() {
  if (_card && _card.isConnected) return _card;
  const el = document.createElement('div');
  el.setAttribute('data-speed-test', '');
  el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top, 0px) + 64px);transform:translateX(-50%);'
    + 'z-index:70;width:min(352px, calc(100vw - 24px));box-sizing:border-box;padding:12px 13px;border-radius:12px;'
    + 'background:' + COL.bg + ';border:1px solid ' + COL.edgeWarm + ';color:' + COL.text + ';'
    + 'font:12.5px/1.35 system-ui,-apple-system,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.45);pointer-events:auto';
  document.body.appendChild(el);
  _card = el;
  return el;
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function showProgress(i, n, label) {
  const el = card();
  el.innerHTML = '<div style="font-weight:700;color:' + COL.accent + ';margin-bottom:4px">Speed test ' + (i + 1) + ' of ' + n + '</div>'
    + '<div>' + esc(label) + '</div>'
    + '<div style="color:' + COL.muted + ';margin-top:4px">Stand still and leave the screen alone.</div>';
}

function showResult(r) {
  const el = card();
  const rows = r.rows.map((x) => '<tr data-speed-row="' + x.k + '">'
    + '<td style="padding:3px 6px 3px 0">' + esc(x.label) + '</td>'
    + '<td style="padding:3px 6px;text-align:right;font-weight:700;color:' + COL.text + '">' + x.fps.toFixed(0) + '</td>'
    + '<td style="padding:3px 0 3px 6px;text-align:right;color:' + COL.text2 + '">' + x.p95.toFixed(0) + '</td>'
    + '<td style="padding:3px 0 3px 6px;text-align:right;color:' + COL.text2 + '">' + x.p99.toFixed(0) + '</td>'
    + '</tr>').join('');
  el.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'
    + '<b style="color:' + COL.accent + '">Speed test</b>'
    + '<button type="button" data-speed-close style="min-width:44px;min-height:36px;border-radius:8px;border:1px solid ' + COL.border
    + ';background:' + COL.raised + ';color:' + COL.text + ';font-weight:700">Close</button></div>'
    + '<table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums">'
    + '<tr style="color:' + COL.muted + ';font-size:11px"><td>Setting</td><td style="text-align:right">Game FPS</td><td style="text-align:right">p95 ms</td><td style="text-align:right">p99 ms</td></tr>'
    + rows + '</table>'
    + '<div style="color:' + COL.text2 + ';margin-top:7px">' + r.notes.map(esc).join('<br>') + '</div>'
    + '<div style="color:' + COL.muted + ';margin-top:6px;font-size:11px">' + esc(r.device) + '</div>'
    /* v2.3.5125: which device this is, from a list (a page cannot read its model) */
    + '<label style="display:block;margin-top:8px;color:' + COL.text2 + '">This is: '
    + '<select data-speed-model style="touch-action:manipulation;max-width:100%;min-height:32px;border-radius:8px;border:1px solid ' + COL.border
    + ';background:' + COL.raised + ';color:' + COL.text + '">'
    + SPEED_MODELS.map((m, i) => '<option value="' + i + '"' + (i === speedModel() ? ' selected' : '') + '>' + esc(m) + '</option>').join('')
    + '</select></label>'
    + '<div data-speed-sent style="color:' + COL.muted + ';margin-top:4px;font-size:11px">'
    + (r.queued ? 'This card goes to the game with the next smoothness report (no name on it, kept 60 days).'
      : r.unsent === 'server' ? 'Not sent: the game\'s server does not take Speed cards right now.'   /* v2.3.5127: caps.report 2 */
        : 'Not sent: smoothness reports are off (About).') + '</div>';
  const b = el.querySelector('[data-speed-close]');
  if (b) b.addEventListener('click', () => { try { el.remove(); } catch (e) { /* gone */ } _card = null; });
  const sel = el.querySelector('[data-speed-model]');
  if (sel) sel.addEventListener('change', () => { setSpeedModel(Number(sel.value)); });
}

let _running = false;

/* v2.3.7195: gaps between draws can include pacing, a busy browser or
   graphics work. They do not by themselves identify the slowest part. */
export function frameNote(base) {
  if (!base || !base.frames) return 'No game frames were drawn during the sample.';
  if (base.callbacks > 1.3 * base.frames) return 'The game drew fewer frames than the browser offered. Check the frame rate setting.';
  if (base.work != null && base.p50 > 0 && base.work >= 0.5 * base.p50) return 'Game code took more than half of a typical frame.';
  return null;
}

/** Run it: about a minute.  Resolves with the result (also window.__btSpeedTest). */
export async function runSpeedTest() {
  if (_running) return null;
  _running = true;
  /* v2.3.5222: the governor (framePacer.js) holds the ladder still while the
     test turns the same knobs off and on: two controllers would fight, and a
     step mid-test would be measured as the test's own */
  holdLadder(true);
  const was = snapshot();
  const list = steps();
  const ms = stepMs();
  const rows = [];
  let repeat;
  try {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      showProgress(i, list.length + 1, s.label);
      apply(s.off, was);
      await wait(Math.min(SETTLE_MS, ms));
      const m = await measure(ms);
      /* A pixel budget may have clamped both ratios to the same canvas. */
      if (s.k.startsWith('res') && (m.res >= rows[0].res || (m.cw && m.cw === rows[0].cw && m.ch === rows[0].ch))) continue;
      rows.push({ k: s.k, label: s.label, ...m });
    }
    /* One repeat catches a changing baseline without doubling the test. */
    showProgress(list.length, list.length + 1, 'Checking original settings');
    apply({}, was);
    await wait(Math.min(SETTLE_MS, ms));
    repeat = await measure(ms);
  } finally {
    restore(was);
    holdLadder(false);
    _running = false;
  }
  const base = rows[0];
  const notes = [];
  /* v2.3.3453, v2.3.3458, v2.3.3447: a step that puts back an old way (the
     shine's pass each, the shadows' pass mid-frame, the three programs) is not a setting to switch off, so it is
     never "the biggest gain"; it says what the new way saves */
  const isOld = (x) => !!(list.find((st) => st.k === x.k) || {}).old;
  const stable = base && base.fps > 0 && repeat && repeat.cw === base.cw && repeat.ch === base.ch && repeat.fps > 0
    && [...rows, repeat].every((r) => r.pace === base.pace && !r.paceChanged)
    && Math.abs(repeat.fps - base.fps) <= base.fps * 0.1;
  if (!stable) notes.push('The frame rate or pacing changed during this test. Setting comparisons are inconclusive.');
  const comparisons = stable ? rows.filter((x) => x.frames > 1 && x.fps > 0) : [];
  const best = comparisons.slice(1).filter((x) => !isOld(x)).reduce((a, x) => (!a || x.fps > a.fps ? x : a), null);
  const oldShine = comparisons.find((x) => x.k === 'shinepass');
  const oldProg = comparisons.find((x) => x.k === 'threeprog');
  const oldShadows = comparisons.find((x) => x.k === 'shadowpass');
  if (base && best && best.fps - base.fps >= 4) notes.push('The biggest gain: ' + best.label.toLowerCase() + ' (+' + (best.fps - base.fps).toFixed(0) + ' frames a second).');
  if (base && oldShine && base.fps - oldShine.fps >= 2) {
    notes.push('The metal shine drawn the new way saves ' + (base.fps - oldShine.fps).toFixed(0) + ' frames a second here (the old way: '
      + oldShine.passes.toFixed(1) + ' picture switches a frame, now ' + base.passes.toFixed(1) + ').');
  }
  if (base && oldShadows && base.fps - oldShadows.fps >= 2) {
    notes.push('Drawing the shadows before the frame saves ' + (base.fps - oldShadows.fps).toFixed(0) + ' frames a second here (the old way set the screen aside '
      + oldShadows.resumes.toFixed(1) + ' times a frame, now ' + base.resumes.toFixed(1) + ').');
  }
  if (base && oldProg && base.fps - oldProg.fps >= 2) {
    notes.push('Drawing with one program instead of three saves ' + (base.fps - oldProg.fps).toFixed(0) + ' frames a second here ('
      + base.draws.toFixed(0) + ' draws a frame, the old way ' + oldProg.draws.toFixed(0) + ').');
  } else if (base && oldProg && oldProg.fps - base.fps >= 2) {
    notes.push('The old way (three programs) was ' + (oldProg.fps - base.fps).toFixed(0) + ' frames a second faster here: please send this card.');
  }
  if (base) {
    notes.push('Browser callbacks per second ' + base.callbackFps.toFixed(0) + '. Longest gap ' + base.maxMs.toFixed(0) + ' ms. Gaps over 50 ms ' + base.over50 + '.');
    notes.push('The game\'s own work: ' + (base.work != null ? base.work.toFixed(1) + ' ms a frame' : 'not measured')
      + '; the graphics chip switched pictures ' + base.passes.toFixed(1) + ' times a frame (set the screen aside ' + base.resumes.toFixed(1) + '), with ' + base.draws.toFixed(0) + ' draws.');
    const held = frameNote(base);
    if (held) notes.push(held);
  }
  const dev = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const cv = document.querySelector('.brotown-canvas');
  const device = 'Screen ' + window.innerWidth + ' x ' + window.innerHeight + ' at ' + dev + 'x'
    + (cv ? ', drawn ' + cv.width + ' x ' + cv.height + ' px' : '')
    + (renderDpr() < dev ? ' (lowered to ' + renderDpr() + 'x)' : '')
    /* v2.3.4804: the device profile's lanes, so one screenshot says which this machine is in */
    + (() => { try { const d = deviceProfile(); return ', ' + d.input + (d.computerFrame ? ', computer window' : '') + (d.ios ? ', iOS' : '') + ', looks palette ' + d.palette; } catch (e) { return ''; } })()
    /* v2.3.5221: and the lane it draws in (game/drawLanes.js) */
    + (() => { try { return ', lane ' + drawLane(); } catch (e) { return ''; } })();
  const result = { rows, notes, device, repeat, stable, at: Date.now() };
  /* v2.3.5125: the card rides the next smoothness report (debug/report.js) */
  result.queued = reportOn() && queueSpeedCard(result);
  result.unsent = result.queued ? null : (reportOn() ? 'server' : 'off');   /* v2.3.5127: why not, in the card's words */
  try { window.__btSpeedTest = result; } catch (e) { /* QA only */ }
  showResult(result);
  return result;
}

export function speedTestRunning() { return _running; }
