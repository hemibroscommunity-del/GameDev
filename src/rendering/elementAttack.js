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

export const ELEMENT_HEX = Object.freeze({
  flame: 0xff7b29,
  frost: 0x7dd3fc,
  water: 0x22b8f5,
  venom: 0x45cc4e,
  stone: 0xc29b6c,
  wind:  0x9ce3d4,
  flora: 0x5ec948,
  storm: 0xb58af0,
  dark:  0x7c4dff,
  light: 0xffe054,
});

export function attackElement(weapon, special) {
  const key = (special && weapon?.element2) || weapon?.element1;
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(WEAPON_MATTER, key) ? key : null;
}

/* A rich ribbon of individually turned elemental pieces along the blade sweep,
 * paired with an inner trail of element sparks/droplets/shards so every sword
 * swing clearly carries its slotted shard/gem element. */
export function blade(fx, m, x, y, aim, elapsed, duration, contact, radius, turn, elem) {
  const u = elapsed / duration;
  const opacity = Math.min(1, 0.4 + u * 6, (1 - u) * 4);
  if (!(opacity > 0)) return;
  const rk = Math.sqrt(radius / 43);
  for (let i = 0; i < 8; i++) {
    const t = (elapsed - i * 13 - contact) / duration;
    if (t < -.62) break;
    const a = aim + turn * Math.sin(t * 3.3) * 1.24;
    const w = (28 - i * 2.1) * rk;
    const jitter = elem === 'storm' ? Math.sin(elapsed * .07 + i * 2.3) * 3 : 0;
    const lift = elem === 'flame' ? -i * 1.4 : 0;
    fx.place(i % 3 === 2 ? m.chips[i % 4] : m.edge,
      x + (radius + jitter) * Math.cos(a),
      y + (radius + jitter) * Math.sin(a) + lift,
      a + turn * Math.PI / 2 - m.aim, w, w, opacity * (1 - i * .11));
  }
  const innerR = radius * .72;
  for (let i = 0; i < 5; i++) {
    const t = (elapsed - i * 18 - contact * .8) / duration;
    if (t < -.55) break;
    const a = aim + turn * Math.sin(t * 3.1) * 1.1;
    const w = (16 - i * 1.7) * rk;
    const drift = (i + 1) * (elem === 'flame' ? -2.2 : elem === 'water' ? 1.4 : 0);
    fx.place(m.chips[i % 4],
      x + innerR * Math.cos(a),
      y + innerR * Math.sin(a) + drift,
      a - m.aim + (i % 2 ? .4 : -.4), w, w, opacity * (.82 - i * .13));
  }
}

/* Bow: blazing/elemental arrowhead coat plus a dense streaming wake along and
 * behind the shaft. Staff: full painted elemental core orb (water ball,
 * fireball, ice orb, etc.) with counter-orbiting wisps and a trailing wake. */
export function flight(fx, m, shot, angle, opacity, now, elem) {
  if (shot._held || shot.planted || shot.planting || shot.stuckIn || shot.ice || !(opacity > 0)) return;
  const x = shot._renderX + (shot._fxResX || 0), y = shot._renderY + (shot._fxResY || 0);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const gk = shot._gk > 0 ? shot._gk : 1;
  const scale = (shot.isSpecial || shot.big ? 1.32 : 1) * gk;
  if (shot.isStaff) {
    const phase = now * .013;
    const pulse = 1 + .09 * Math.sin(now * .022);
    const bodyRot = elem === 'flame' ? angle - m.aim
      : elem === 'water' ? Math.sin(now * .012) * .45
      : elem === 'storm' ? angle + Math.sin(now * .08) * .6
      : now * (elem === 'wind' ? .022 : elem === 'stone' ? .008 : .011);
    /* Core elemental body — turns the staff orb into a true water ball / fireball / etc. */
    const coreW = 29 * scale * pulse;
    fx.place(m.impact, x, y, bodyRot, coreW, coreW, Math.min(1, opacity * 1.05));
    /* Leading elemental crest/shell */
    const crestW = 20 * scale;
    fx.place(m.edge, x + dx * 4 * scale, y + dy * 4 * scale,
      angle - m.aim + Math.sin(phase) * .18, crestW, crestW, opacity * .88);
    /* Two counter-orbiting elemental satellites */
    const f = Math.cos(phase) * 8 * scale;
    const h = Math.sin(phase) * 14 * scale;
    for (let s = -1; s <= 1; s += 2) {
      const w = (16 + 3 * s * Math.cos(phase)) * scale;
      fx.place(s > 0 ? m.edge : m.chips[0], x + s * (dx * f - dy * h), y + s * (dy * f + dx * h),
        angle - m.aim + .35 * s, w, w, opacity * .94);
    }
    /* Trailing elemental wake behind the orb */
    for (let i = 0; i < 3; i++) {
      const back = (11 + i * 9.5) * scale;
      const sway = (i + 1) * 2.4 * Math.sin(now * .02 - i * 1.4);
      const lift = elem === 'flame' ? -(i + 1) * 1.6 : 0;
      const tw = (16 - i * 3.2) * scale;
      fx.place(m.chips[i % 4], x - back * dx - sway * dy, y - back * dy + sway * dx + lift,
        angle - m.aim + (i % 2 ? .3 : -.3), tw, tw, opacity * (.78 - i * .22));
    }
  } else {
    /* Prominent elemental arrowhead coat */
    const tipPulse = 1 + .1 * Math.sin(now * .028);
    const tipW = 24 * scale * tipPulse;
    fx.place(m.edge, x + 23 * dx, y + 23 * dy, angle - m.aim, tipW, tipW, Math.min(1, opacity * 1.02));
    if (elem === 'flame' || elem === 'storm' || elem === 'light' || elem === 'water') {
      const glowW = 15 * scale * tipPulse;
      fx.place(m.impact, x + 20 * dx, y + 20 * dy,
        elem === 'flame' || elem === 'water' ? 0 : angle - m.aim, glowW, glowW, opacity * .86);
    }
    /* Streaming elemental wake along and behind the arrow shaft */
    for (let i = 0; i < 4; i++) {
      const d = 14 - i * 10.5 * scale;
      const h = (i + .6) * 2.1 * Math.sin(now * .025 - i * 1.15);
      const lift = elem === 'flame' ? -(i + 1) * 1.3 : 0;
      const w = (19 - i * 2.9) * scale;
      const cell = i % 2 === 0 ? m.edge : m.chips[i % 4];
      fx.place(cell, x + d * dx - h * dy, y + d * dy + h * dx + lift,
        angle - m.aim, w, w, opacity * (.92 - i * .2));
    }
  }
}

/* The material renderer gives us the real point and floor of an accepted
 * burst. Use that same origin for the three different impulses. The blade
 * fans across the cut, the arrow punches forward and an orb bursts radially.
 * t is seconds. Solve the first ground crossing, then one damped bounce. */
export function scatter(fx, m, b, t, painted = false) {
  const bolt = b.weapon === 'bolt', arrow = b.weapon === 'arrow';
  const power = (b.crit || b.big ? 1.25 : 1) * (bolt ? 1.12 : 1);
  const x = b.ex, y = b.ey - b.ez;
  const flash = t / .19;
  if (!painted && flash < 1) {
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
    let cell = m.chips[i % 4], width = m.size * power * (painted ? .67 : 1) * (1 - .35 * u), height = width;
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
      spin, width, height, Math.min(painted ? .82 : 1, (1 - u) * 3));
  }
}
