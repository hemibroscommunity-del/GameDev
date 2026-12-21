/* v2.3.6224: the shared sword, arrow and staff contact. Inspect what the
   synth actually schedules on the audio clock, including both pitch limits. */
import assert from 'node:assert/strict';
import { feelSynth } from '../../src/data/weaponFeelSound.js';

let buffers = 0, sources, pitches, live;
function node(extra) {
  live++;
  return { connect() {}, disconnect() { live--; }, ...extra };
}
function source(extra) {
  const s = node({ start(at) { this.at = at; }, stop() {}, ...extra });
  sources.push(s);
  return s;
}
const ctx = {
  currentTime: 7, sampleRate: 48000,
  createBuffer() { buffers++; return { copyToChannel() {} }; },
  createGain() { return node({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} } }); },
  createBiquadFilter() { return node({ Q: {}, frequency: { setValueAtTime(hz) { pitches.push(hz); } } }); },
  createBufferSource() { return source({}); },
  createOscillator() { return source({ frequency: {
    setValueAtTime(hz) { pitches.push(hz); },
    exponentialRampToValueAtTime(hz, at) { pitches.push(hz); this.until = at; },
  } }); },
};
function play(weight, sample, count) {
  live = 0;
  sources = [];
  pitches = [];
  const random = Math.random;
  Math.random = () => sample;
  try { assert.equal(feelSynth(ctx, {}, 'contact', weight), true); }
  finally { Math.random = random; }
  assert.equal(sources.length, count);
  assert.equal(sources[0].at, ctx.currentTime);
  if (count > 1) assert.equal(sources[1].at, ctx.currentTime, 'snap and low pulse start together');
  if (count > 2) assert.ok(sources[2].at - ctx.currentTime < 0.005, 'crack belongs to this beat');
  for (const s of sources) s.onended();
  assert.equal(live, 0, 'all sources, filters and gains disconnected');
  return { pitches, until: sources[1]?.frequency.until };
}

play(0.35, 0.5, 1);
const full = play(1, 0.5, 2);
const heavy = play(1.15, 0.5, 3);
assert.ok(heavy.pitches[1] < full.pitches[1] && heavy.until > full.until);
assert.ok(full.pitches[0] > 3000 && full.pitches[1] > full.pitches[2]);
for (const sample of [0, 1]) {
  const varied = play(1.15, sample, 3);
  assert.equal(varied.until, heavy.until);
  heavy.pitches.forEach((hz, i) => assert.ok(Math.abs(varied.pitches[i] / hz - (0.94 + sample * 0.12)) < 1e-8));
}
assert.equal(buffers, 1, 'reuse one noise buffer per context');
console.log('PASS single contact, shared pitch variation, weight, node and noise buffer limits');
