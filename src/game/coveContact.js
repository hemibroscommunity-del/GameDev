// v2.3.7473. Only the painted poses borrow time. Pose clocks are
// independent of movement, parry windows, attacks and damage.
const unit = n => Math.max(0, Math.min(1, n));
const smooth = n => { const x = unit(n); return x * x * (3 - 2 * x); };
const pulse = (t, peak, end) => smooth(t / peak) * (1 - smooth((t - peak) / (end - peak)));

export function flinchFrame(t, charged, profile) {
  return (charged ? 3 : profile ? 6 : 0) + (t < .22 ? 0 : t < .61 ? 1 : 2);
}

// The first frame takes the blow, the second carries the chin back,
// the last lands over the forward foot before returning to guard.
export function heroFrame(t) {
  return t < .085 ? 0 : t < .2 ? 1 : t < .43 ? 3 : t < .61 ? 4 : t < .72 ? 3 : t < .85 ? 2 : t < .94 ? 1 : 0;
}

export function bracePose(ms, blocked, heavy = false) {
  const t = unit(ms / (blocked ? 205 : 310));
  const give = pulse(t, .23, .71);
  const plant = pulse(t - .29, .28, .67);
  const catchBack = pulse(t - .54, .19, .46);
  const weight = blocked ? .43 : heavy ? 1.26 : 1;
  return {
    slip: weight * (6 * give - 1.65 * catchBack),
    bend: weight * (5.1 * plant - 2.2 * give),
    tilt: weight * (.158 * give - .068 * catchBack),
    weapon: weight * (.45 * pulse(t, .38, .8) - .15 * catchBack),
  };
}
