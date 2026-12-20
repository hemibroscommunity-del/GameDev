/* v2.3.7176. The four pictures in each of BroTown-Monsters' Matter strips
 * are different objects, not animation frames. A pick for the leading edge,
 * its native angle, an impact, and the smaller pieces that fly out of it.
 * Gravity, drag and rebound follow the supplied matter track (1/3 scale).
 * This is a drawing track only. All distances are in world pixels and every
 * pose is a function of age, even when a frame was missed. */
const NE = -Math.PI / 4;
function motif(edge, aim, impact, chips, gravity, drag, bounce, life, size) {
  return { edge, aim, impact, chips, gravity: gravity * 506, drag, bounce, life, size };
}
export const WEAPON_MATTER = Object.freeze({
  flame: motif(1, NE + Math.PI, 0, [0, 1, 2, 0], -.24, 3.8, 0, .46, 14),
  frost: motif(0, NE, 2, [0, 1, 2, 3], 1, .45, .34, .73, 11),
  water: motif(1, NE, 0, [3, 3, 1, 3], 1, .88, 0, .68, 9),
  venom: motif(0, NE, 3, [3, 1, 0, 3], 1, 2.27, 0, .88, 10),
  stone: motif(0, NE, 3, [2, 1, 0, 2], 1, .15, .22, .85, 10),
  wind:  motif(0, NE, 1, [1, 2, 3, 0], .26, 1.15, .11, .65, 15),
  flora: motif(1, NE, 3, [0, 2, 0, 2], .45, 1.7, .16, .91, 12),
  storm: motif(0, NE, 3, [0, 3, 2, 3], .86, .65, .26, .25, 15),
  dark:  motif(1, NE, 3, [0, 1, 2, 1], .08, .81, 0, .53, 13),
  light: motif(3, NE, 2, [0, 1, 3, 0], .25, .6, .32, .55, 13),
});

export function attackElement(weapon, special) {
  const key = (special && weapon?.element2) || weapon?.element1;
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(WEAPON_MATTER, key) ? key : null;
}

/* A ribbon of individually turned objects. The front crosses the aim at
 * the melee contact beat. The hilt, the slash and the reach stay visible. */
export function blade(fx, m, x, y, aim, elapsed, duration, contact, radius, turn) {
  const u = elapsed / duration;
  const opacity = Math.min(1, u * 8, (1 - u) * 4);
  if (!(opacity > 0)) return;
  for (let i = 0; i < 5; i++) {
    const t = (elapsed - i * 17 - contact) / duration;
    if (t < -.35) break;
    const a = aim + turn * Math.sin(t * 3.3) * 1.18;
    const w = (22 - i * 2.6) * Math.sqrt(radius / 43);
    fx.place(m.edge, x + radius * Math.cos(a), y + radius * Math.sin(a),
      a + turn * Math.PI / 2 - m.aim, w, w, opacity * (1 - i * .18));
  }
}

/* Bow: a narrow, feathering wake behind the moving point. Staff: two
 * counterposed satellites circle the painted orb in its own flight plane. */
export function flight(fx, m, shot, angle, opacity, now) {
  if (shot._held || shot.planted || shot.planting || shot.stuckIn || shot.ice || !(opacity > 0)) return;
  const x = shot._renderX + (shot._fxResX || 0), y = shot._renderY + (shot._fxResY || 0);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const scale = shot.isSpecial ? 1.24 : 1;
  if (shot.isStaff) {
    const phase = now * .012;
    const f = Math.cos(phase) * 7 * scale;
    const h = Math.sin(phase) * 14 * scale;
    for (let s = -1; s <= 1; s += 2) {
      const w = (13 + 3 * s * Math.cos(phase)) * scale;
      fx.place(s > 0 ? m.edge : m.chips[0], x + s * (dx * f - dy * h), y + s * (dy * f + dx * h),
        angle - m.aim + .25 * s, w, w, opacity * .95);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const d = 20 - i * 10 * scale;   // the tip leads its anchor by 28.5 px
      const h = i * 1.9 * Math.sin(now * .024 - i);
      const w = (17 - i * 3.5) * scale;
      fx.place(m.edge, x + d * dx - h * dy, y + d * dy + h * dx,
        angle - m.aim, w, w, opacity * (.95 - i * .31));
    }
  }
}

/* The material renderer gives us the real point and floor of an accepted
 * burst. Use that same origin for the three different impulses. The blade
 * fans across the cut, the arrow punches forward and an orb bursts radially.
 * t is seconds. Solve the first ground crossing, then one damped bounce. */
export function scatter(fx, m, b, t) {
  const bolt = b.weapon === 'bolt', arrow = b.weapon === 'arrow';
  const power = (b.crit || b.big ? 1.25 : 1) * (bolt ? 1.12 : 1);
  const x = b.ex, y = b.ey - b.ez;
  const flash = t / .19;
  if (flash < 1) {
    const w = (20 + Math.sin(Math.sqrt(flash) * Math.PI) * 15) * power;
    fx.place(m.impact, x, y - 5 * flash, b.elem === 'flame' || b.elem === 'water' ? 0 : b.ang - m.aim, w, w, 1 - flash);
  }
  const n = bolt ? 8 : arrow ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const step = (i + .5) / n;
    const a = b.ang + (bolt ? step * Math.PI * 2 : (step - .5) * (arrow ? .94 : 3.7));
    const v = (70 + (i * 47 + b.id * 19) % 66) * power * (arrow ? 1.2 : 1);
    let lift = 28 + (i * 29) % 55;
    if (b.elem === 'flame') lift *= .5;
    let dt = t, duration = m.life * (1 - (i % 3) * .09);
    if (t >= duration) continue;
    const g = m.gravity;
    const land = g > 0 ? (lift + Math.sqrt(lift * lift + 2 * g * b.ez)) / g : Infinity;
    let z = b.ez + lift * t - .5 * g * t * t;
    if (t > land) {
      const after = t - land;
      dt = land + after * m.bounce;
      z = Math.max(0, after * ((g * land - lift) * m.bounce - .5 * g * after));
      if (b.elem === 'water') duration = Math.min(duration, land + .12);
    }
    const u = t / duration;
    if (u >= 1) continue;
    let r = v * (1 - Math.exp(-m.drag * dt)) / m.drag;
    let spin = a + (i % 2 ? -1 : 1) * dt * (5 + i);
    let cell = m.chips[i % 4], width = m.size * power * (1 - .35 * u), height = width;
    if (b.elem === 'dark') r *= 1 - u * u; // curl back into the opening
    if (b.elem === 'storm') spin = a - m.aim + .23 * Math.sin(t * 80);
    if (b.elem === 'flame') spin = Math.cos(a) * .42;
    if (b.elem === 'wind' || b.elem === 'flora') height *= .6 + .4 * Math.cos(spin);
    if (b.elem === 'water') { spin = Math.cos(a) * .6; height *= 1.4; }
    if (t > land && (b.elem === 'water' || b.elem === 'venom')) {
      cell = b.elem === 'water' ? 0 : 2;
      width *= 1.75;
      height *= .47;
      spin = 0;
    }
    fx.place(cell, x + r * Math.cos(a), b.ey + .76 * r * Math.sin(a) - z,
      spin, width, height, Math.min(1, (1 - u) * 3));
  }
}
