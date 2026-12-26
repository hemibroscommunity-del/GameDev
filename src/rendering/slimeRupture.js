/* v2.3.7463. The server owns the 1600 ms fuse and sends a separate execute.
 * v2.3.6227. Keep its warning. The kill uses the pose on screen, including
 * at peak pressure, without switching to the old sheet's spray frames. */
const SWELL = 7, SIDE = 256, FOOT = 220;
const BASE = 60 / 218; // the painted idle is about 60 world px before its parent scale

function hideExtras(d) {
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
  const body = d._spriteBody;
  if (body.texture !== tex) body.texture = tex;
  body.tint = body._btBaseTint = 0xffffff;
  body.visible = true;
  hideExtras(d);
  // Ease the growing mass up continuously between poses. The last wobble
  // settles at peak and holds there, even if the death tick is late.
  const k = BASE * (1 + ((m._burstScale || 3.5) - 1) * t * t);
  const wobble = .042 * Math.sin(Math.PI * t) * Math.sin(18 * t + 26 * t * t);
  body.anchor.set(.5, FOOT / SIDE);
  body.y = d._wildArt ? d._size : 0;
  body.scale.set(k * (1 + wobble), k / (1 + wobble));
  return true;
}

const EXIT_MS = 220;

// After ElementFalls.drawBody, take only the looks whose old death
// sheets contain water. Verdant plants also have the blue slime's AI.
export function drawSlimeRupture(m, d, now, active) {
  if (m._paintedFinished) return true; // any completed break, even after a re-push
  const art = d?._wildArt;
  if (art?.id === 'M026') return false; // The fish folds its fins and falls.
  const arch = m.archetype || m.type;
  if (art ? art.id !== 'M000' && art.land !== 'tidal'
          : arch !== 'blueSlime' && arch !== 'fishman' && m.home !== 'tidal') return false;

  const body = d?._spriteBody, tex = body?.texture;
  const key = m._slimeDeathStart ??= now;
  const t = (now - key) / EXIT_MS;
  if (m._quietDeath || t < 0 || t >= 1 || !d?.visible || d.destroyed || !body?.visible ||
      body.destroyed || !tex?.source || tex.destroyed || tex.source.destroyed || !(tex.width > 1) ||
      (art && (!d._wildPage || d._wildFrame == null))) {
    m._paintedFinished = true;
    return true;
  }

  // Budget or reduced motion. Retain only numbers in the carried clock,
  // never a page texture. Repeated frames sample the same absolute pose.
  let pose = m._burstClock;
  if (pose?.key !== key) {
    pose = m._burstClock = { key, sx: body.scale.x, sy: body.scale.y,
      tint: body._btBaseTint ?? body.tint };
    hideExtras(d);
  }
  const k = 1 - t * t, light = 1 - .88 * t;
  body.scale.set(pose.sx * k, pose.sy * k);
  body.tint = (Math.floor((pose.tint >>> 16) * light) << 16) |
    (Math.floor(((pose.tint >>> 8) & 255) * light) << 8) | Math.floor((pose.tint & 255) * light);
  active.add(m.id);
  return true;
}
