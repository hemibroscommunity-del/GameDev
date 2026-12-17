/* ═══ v2.3.7199: AUDIO MEMORY DIET (`?sfx24k=0`, `?sfxmono=0`) ═══
 *
 * Keeps combat latency at 0 ms while reclaiming ~17 MB of decoded PCM audio:
 *   1. Six already-24 kHz MP3s (coin-pickup, cook-success, ui-equip, daily-spin,
 *      daily-double-win, daily-double-lose) always decode at 24 kHz instead of
 *      upsampling to 48 kHz (zero quality loss: source Nyquist is 12 kHz).
 *   2. Owner-Approved 24 kHz SFX decode (`?sfx24k=0` off-ramp): remaining 48 kHz
 *      SFX and Wheel footsteps decode at 24 kHz via BT_AUDIO._decodeLow (-7.4 MB).
 *   3. Owner-Approved mono SFX fold (`?sfxmono=0` off-ramp; also honors
 *      `?stereosfx`): non-spatial stereo SFX and Wind Dunes wind bed fold to
 *      1-channel mono via copyFromChannel/copyToChannel (-5.6 MB; never calls
 *      getChannelData so Chromium does not double-count samples as `buffers`).
 *   4. Combat-slice pinning: six long non-combat files pinned solely because a
 *      combat/movement cue borrows a short 0.1-2.0 s slice keep only that short
 *      slice pinned in memory; full-length non-combat plays (cooking loop, quest
 *      fanfare, fishing catch) load on demand through the LRU (`@full`).
 *   5. Wind Dunes bed (`zoneamb-sky`, 28.8 s stereo) trims to a 12 s seamless
 *      crossfaded mono loop (-4.2 MB in Wind Dunes).
 *
 * Plain-node importable (server/test/sound-cues.test.mjs & guards). */
import { sw } from '../game/switches.js';
import { foldTurn, FOLD_GENTLE_OFF } from './soundFold.js';

export const SFX_24K_ON = !(typeof location !== 'undefined' && sw('sfx24k'));
export const SFX_MONO_ON = !(typeof location !== 'undefined' && sw('sfxmono'));

/* Six MP3 files already encoded at 24 kHz on disk — never upsample to 48 kHz. */
export const FILE_24K_CHIMES = Object.freeze([
  'coin-pickup', 'cook-success', 'ui-equip',
  'daily-spin', 'daily-double-win', 'daily-double-lose',
]);
const _CHIME_24K = Object.freeze({
  'coin-pickup': true, 'cook-success': true, 'ui-equip': true,
  'daily-spin': true, 'daily-double-win': true, 'daily-double-lose': true,
});

/* Max end time (offset + duration, with small safety pad) used by any pinned
   combat or movement cue in these six multi-second non-combat files. */
export const PINNED_SLICE_SEC = Object.freeze({
  'fish-on-hook': 1.65,
  'tree-fall': 2.05,
  'pan-sizzle': 1.9,
  'quest-complete-v2': 0.9,
  'catch-splash': 0.85,
  'axe-chop': 1.48,
});

export const WIND_DUNES_MAX_SEC = 12.0;

/** Should `key` decode at 24 kHz (beyond LOW_RATE_SFX / zoneamb- / amb-)? */
export function sfxDietLowRate(key) {
  if (!key) return false;
  const base = key.endsWith('@full') ? key.slice(0, -5) : key;
  if (_CHIME_24K[base]) return true;
  return SFX_24K_ON;
}

/** Does a play(key, opts) call need the full un-sliced clip instead of the
 *  pinned combat slice? */
export function needsFullSample(buf, opts) {
  if (!buf || !(buf.__btSliceSec > 0)) return false;
  if (!opts || !(opts.duration > 0)) return true;
  return ((opts.offset || 0) + opts.duration) > buf.__btSliceSec;
}

const CHUNK = 16384;
const _S = { a: null, b: null, m: null, sa: null, sb: null, sm: null, line: Promise.resolve() };
function _scratch() {
  if (!_S.a) { _S.a = new Float32Array(CHUNK); _S.b = new Float32Array(CHUNK); _S.m = new Float32Array(CHUNK); }
}

function _copyOut(buf, ch, dst, start, n) {
  if (typeof buf.copyFromChannel === 'function') {
    buf.copyFromChannel(n === dst.length ? dst : dst.subarray(0, n), ch, start);
  } else {
    dst.set(buf.getChannelData(ch).subarray(start, start + n), 0);
  }
}

function _copyIn(out, ch, src, start, n) {
  if (typeof out.copyToChannel === 'function') {
    out.copyToChannel(n === src.length ? src : src.subarray(0, n), ch, start);
  } else {
    out.getChannelData(ch).set(src.subarray(0, n), start);
  }
}

/** Force-fold any 2-channel buffer to 1-channel mono via copyFromChannel/copyToChannel. */
export function forceFoldToMono(buf, make) {
  if (!buf || buf.numberOfChannels !== 2 || !(buf.length > 0) || typeof make !== 'function') return buf;
  let out = null;
  try { out = make(1, buf.length, buf.sampleRate); } catch (e) { return buf; }
  if (!out || out.numberOfChannels !== 1 || out.length !== buf.length) return buf;
  _scratch();
  for (let s = 0; s < buf.length; s += CHUNK) {
    const n = Math.min(CHUNK, buf.length - s);
    _copyOut(buf, 0, _S.a, s, n);
    _copyOut(buf, 1, _S.b, s, n);
    for (let i = 0; i < n; i++) _S.m[i] = (_S.a[i] + _S.b[i]) * 0.5;
    _copyIn(out, 0, _S.m, s, n);
  }
  return out;
}

const _now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export function forceFoldToMonoSliced(buf, make, turn = foldTurn, sliceMs = 4, now = _now) {
  if (!buf || buf.numberOfChannels !== 2 || !(buf.length > 0) || typeof make !== 'function') return Promise.resolve(buf);
  const job = async () => {
    if (!_S.sa) { _S.sa = new Float32Array(CHUNK); _S.sb = new Float32Array(CHUNK); _S.sm = new Float32Array(CHUNK); }
    let out = null;
    try { out = make(1, buf.length, buf.sampleRate); } catch (e) { return buf; }
    if (!out || out.numberOfChannels !== 1 || out.length !== buf.length) return buf;
    let t0 = now();
    for (let s = 0; s < buf.length; s += CHUNK) {
      const n = Math.min(CHUNK, buf.length - s);
      _copyOut(buf, 0, _S.sa, s, n);
      _copyOut(buf, 1, _S.sb, s, n);
      for (let i = 0; i < n; i++) _S.sm[i] = (_S.sa[i] + _S.sb[i]) * 0.5;
      _copyIn(out, 0, _S.sm, s, n);
      if (typeof turn === 'function' && now() - t0 >= sliceMs) {
        await turn();
        t0 = now();
      }
    }
    return out;
  };
  const p = _S.line.then(job, job);
  _S.line = p.then(() => {}, () => {});
  return p;
}

/** Trim an AudioBuffer to `maxSec` (optionally crossfading loop edges for seamless beds). */
export function trimAudioBuffer(buf, maxSec, make, crossfadeLoop = false) {
  if (!buf || !(buf.length > 0) || !(buf.sampleRate > 0) || typeof make !== 'function') return buf;
  const maxLen = Math.min(buf.length, Math.ceil(maxSec * buf.sampleRate));
  if (maxLen >= buf.length - Math.floor(buf.sampleRate * 0.15)) return buf;
  let out = null;
  try { out = make(buf.numberOfChannels, maxLen, buf.sampleRate); } catch (e) { return buf; }
  if (!out || out.numberOfChannels !== buf.numberOfChannels || out.length !== maxLen) return buf;
  _scratch();
  const xf = crossfadeLoop ? Math.min(Math.floor(0.15 * buf.sampleRate), Math.floor(maxLen / 4)) : 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    for (let s = 0; s < maxLen; s += CHUNK) {
      const n = Math.min(CHUNK, maxLen - s);
      _copyOut(buf, ch, _S.a, s, n);
      _copyIn(out, ch, _S.a, s, n);
    }
    if (xf > 0 && maxLen + xf <= buf.length) {
      const wrap = new Float32Array(xf);
      const head = new Float32Array(xf);
      _copyOut(buf, ch, wrap, maxLen, xf);
      _copyOut(out, ch, head, 0, xf);
      for (let i = 0; i < xf; i++) {
        const t = i / xf;
        head[i] = head[i] * t + wrap[i] * (1 - t);
      }
      _copyIn(out, ch, head, 0, xf);
    }
  }
  return out;
}

/** Apply Option #2 mono fold + combat-slice / wind-dunes trim after soundFold's
 *  foldForGame completes (supporting both Promise and sync return values). */
export function finishSfxDiet(foldedOrP, origBuf, key, make, onFold, pinnedSet, cacheOn, stereoOff) {
  const apply = (cur) => {
    if (!cur || !SFX_MONO_ON) return cur;
    const isAmb = /^(zoneamb|amb)-/.test(key || '');
    const wantMono = !stereoOff && cur.numberOfChannels === 2 && (!isAmb || key === 'zoneamb-sky');
    const afterMono = (mono) => {
      if (mono !== cur && onFold) onFold(mono, cur);
      if (key === 'zoneamb-sky') {
        const trimmed = trimAudioBuffer(mono, WIND_DUNES_MAX_SEC, make, true);
        return trimmed;
      }
      if (cacheOn && pinnedSet && pinnedSet[key] && !key.endsWith('@full') && PINNED_SLICE_SEC[key]) {
        const sec = PINNED_SLICE_SEC[key];
        const sliced = trimAudioBuffer(mono, sec, make, false);
        if (sliced !== mono) sliced.__btSliceSec = sec;
        return sliced;
      }
      return mono;
    };
    if (!wantMono) return afterMono(cur);
    if (FOLD_GENTLE_OFF) return afterMono(forceFoldToMono(cur, make));
    return forceFoldToMonoSliced(cur, make, foldTurn).then(afterMono);
  };
  return (foldedOrP && typeof foldedOrP.then === 'function') ? foldedOrP.then(apply) : apply(foldedOrP);
}
