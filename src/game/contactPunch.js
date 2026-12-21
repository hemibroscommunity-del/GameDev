/* v2.3.6224: a weapon contact moves the drawn view, never the follow
   camera. A single slot bounds the push even in a crowd. */
const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export function motionReduced() { return !!motion?.matches; }

/* Bow release moves back. A nearby landing can replace that recoil on
   the very next frame. Simultaneous impacts use only the strongest hit
   and keep the original start time, even when a larger hit wins. */
export function contactPunch(S, angle, px, ms, now = Date.now(), release = false) {
  if (!S || !Number.isFinite(angle) || !(px > 0 && ms > 0) || !Number.isFinite(px + ms + now) || motionReduced()) return;
  const prev = S._camPunch;
  if (prev) {
    if (!prev.contactMs) return;  // an incoming hit or ability owns the camera
    if (!prev.release && now - prev.ts < 35) {
      if (release || prev.px >= px) return;
      now = prev.ts;
    }
  }
  S._camPunch = { dx: Math.cos(angle) * px, dy: Math.sin(angle) * px, ts: now,
    px, contactMs: Math.min(120, Math.max(80, ms)), release };
}

/* Sample directly from elapsed time, full on contact and exactly zero
   at the end. The simulation never has to settle back after a punch. */
const end = Math.exp(-4);
export function contactGain(S, now) {
  const p = S._camPunch;
  if (!p?.contactMs) return 0;
  const t = Math.max(0, now - p.ts) / p.contactMs;
  if (t >= 1 || motionReduced()) {
    S._camPunch = null;
    return 0;
  }
  return (Math.exp(-4 * t) - end) / (1 - end);
}

const still = Object.freeze({ shakeX: 0, shakeY: 0 });
export function screenImpulse(S, now, scaleX, scaleY) {
  if (!S._camPunch?.contactMs && !(S.screenShake > 0.1)) return still;
  /* v2.3.6224: moving the view along the blow moves the world back.
     Apply this before the usual device-pixel snap. A stronger unrelated
     shake can still win, but the two offsets never add together. */
  let shakeX = 0, shakeY = 0;
  const gain = contactGain(S, now);
  const punch = S._camPunch;
  if (gain && punch.px * gain * scaleX >= (S.screenShake || 0)) {
    shakeX = -punch.dx * gain * scaleX;
    shakeY = -punch.dy * gain * scaleY;
  } else if (S.screenShake > 0.1) {
    shakeX = (Math.random() - 0.5) * S.screenShake * 2;
    shakeY = (Math.random() - 0.5) * S.screenShake * 2;
  }
  return { shakeX, shakeY };
}
