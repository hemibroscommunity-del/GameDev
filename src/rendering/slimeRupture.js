/* v2.3.7463. One surface from the first warning to the last droplet.
 * The server stretches the fuse over 1600 ms and sends a separate execute.
 * The two never overlap. Reuse the monster's body, its clock and its zone's
 * strip. Nothing allocates a texture, timer or emitter on a kill.
 */
import { showDeathFrame } from '../game/frameFoot.js';

const SWELL = 7, SPRAY = 9, SPRAY_MS = 400, SIDE = 256;
const BASE = 60 / 218; // the painted idle is about 60 world px before its parent scale
const FOOT = 220, CENTRE = 130;
// The spray's white core carries the warning's blue. This is the base
// colour of the spray art, including on chips copied from that frame.
const SPRAY_TINT = 0x66c4ed;

function show(d, tex, exploding) {
  const body = d._spriteBody;
  if (exploding) showDeathFrame(body, tex);
  else if (body.texture !== tex) body.texture = tex;
  body.tint = body._btBaseTint = exploding ? SPRAY_TINT : 0xffffff;
  body.visible = true;
  if (d._body) d._body.visible = false;
  if (d._emoji) d._emoji.visible = false;
  if (d._hpUi) d._hpUi.visible = false;
  if (d._whirlGlow) d._whirlGlow.visible = false;
  if (d._dynGfx && d._dynKey) { d._dynGfx.clear(); d._dynKey = ''; }
  if (d.filters?.length) d.filters = null;
  d._lastHpPct = 1;
}

// The giant's split has a smaller swell and is still alive afterwards.
// Let its own animation and boss bar handle those three split marks.
export function drawSlimePressure(m, d, now, frame) {
  if ((m._burstScale || 3.5) <= 2 || (d._wildArt && d._wildArt.id !== 'M000')) return false;
  const until = m._burstUntil, start = m._burstFrom ?? now;
  const t = until ? Math.max(0, Math.min(1, (now - start) / Math.max(1, until - start))) : 1;
  const tex = frame('rupture', Math.min(SWELL - 1, Math.floor(t * SWELL)));
  if (!tex || tex.destroyed || tex.source?.destroyed) return false;
  show(d, tex, false);
  // Ease the growing mass up continuously between poses. The last wobble
  // settles at peak and holds there, even if the death tick is late.
  const k = BASE * (1 + ((m._burstScale || 3.5) - 1) * t * t);
  const wobble = .042 * Math.sin(Math.PI * t) * Math.sin(18 * t + 26 * t * t);
  const body = d._spriteBody;
  body.anchor.set(.5, FOOT / SIDE);
  body.y = d._wildArt ? d._size : 0;
  body.scale.set(k * (1 + wobble), k / (1 + wobble));
  return true;
}

// True means this death is completely owned, even on a missing sheet or
// the frame it finishes. Falling through there starts a second death.
export function drawSlimeRupture(m, d, now, active, frame) {
  if (m._paintedFinished) return true;
  const fired = m._burstPeakFrom || (m._burstUntil && (m._burstScale || 3.5) > 2);
  const painted = d?._wildArt?.id === 'M000';
  // No fuse on a painted creature: use its own collapse, including the
  // starter's painted water. The warning and charged blast remain a pair.
  if (!fired && d?._wildPage) return false;
  const blue = (m.archetype || m.type) === 'blueSlime';
  if (!fired && !painted && !blue) return false;
  const key = m._slimeDeathStart ??= now;
  // A fresh snapshot of an already dead monster has no living display.
  // Never create one to play an old kill, including on a dungeon re-push.
  if (m._quietDeath || !d?.visible || !d._spriteBody || now - key >= 1200) return finish(m);
  let clock = m._burstClock;
  if (!clock || clock.key !== key) clock = m._burstClock = { key, t: 0, last: now, win: SPRAY_MS };
  // A hitch cannot skip the opening blast or bring a finished one back.
  clock.t += Math.max(0, Math.min(now - clock.last, 2 * SPRAY_MS / SPRAY));
  clock.last = now;
  const t = clock.t / SPRAY_MS;
  if (t >= 1) return finish(m);
  const tex = frame('rupture', SWELL + Math.floor(t * SPRAY));
  if (!tex || tex.destroyed || tex.source?.destroyed) return finish(m); // the server shockwave still plays
  show(d, tex, true);
  const peak = BASE * (fired ? m._burstScale || 3.5 : 1);
  const body = d._spriteBody;
  // Expand around the swollen centre, not the feet. Gravity pulls the
  // beads back down, while the server's ground wave marks the hurt radius.
  body.anchor.set(.5, CENTRE / SIDE);
  body.y = (painted ? d._size : 0) - (FOOT - CENTRE) * peak + 70 * peak * t * t;
  body.scale.set(peak * (1 + .84 * (1 - (1 - t) ** 3)));
  d.alpha = Math.min(1, (1 - t) * 2.7);
  d.x = m.x;
  d.y = m.y;
  active.add(m.id);
  return true;
}

function finish(m) {
  m._paintedFinished = true;
  return true;
}
