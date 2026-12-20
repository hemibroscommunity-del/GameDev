// BroTown • Market vignettes. Times in seconds. Anchors in local world pixels
// measured from the top-left of the painted booth (not the keeper's feet).
// emit(cell, centreX, centreY, signedWidth, height, radians, alpha)
// The host owns the clock, culling, textures, pause and layer order.
export const BOOTHS = Object.freeze({
  post: { w: 132, h: 161, duration: 3.45 },
  cookhouse: { w: 92, h: 159, duration: 3.84 },
  forge: { w: 87, h: 143, duration: 4.32 },
});
export const CELL = 96;
const NEAR = 128,
  FAR = 148,
  REARM = 18;
const { sin, cos, PI, abs, min, max, floor } = Math;
const clamp = (x) => min(1, max(0, x));
const arc = (t) => 4 * t * (1 - t);
const lerp = (a, b, t) => a + (b - a) * t;
// Feet for the four grounded cels and the landing, body axis for the others.
// Last two columns are the tip of the beak. The envelope follows every pose.
// Values are measured in a 362px source cell inside the 3px packing gutter.
const marks = Object.freeze([
  [213, 314, 323, 149],
  [191, 314, 285, 96],
  [157, 312, 276, 304],
  [143, 311, 321, 212],
  [185, 260, 338, 163],
  [186, 257, 328, 157],
  [186, 251, 318, 159],
  [181, 242, 318, 162],
  [174, 238, 330, 149],
  [174, 241, 327, 144],
  [178, 245, 323, 139],
  [217, 291, 318, 153],
]);
const scale = 0.103;
const wing = Object.freeze([4, 5, 6, 7, 8, 9, 10]);
function note(out, x, y, r, a) {
  out(12, x, y, 17.7, 17.7, r, a);
}
function jay(out, t, x, y, i, dir, mail, alpha = 1, bank = 0) {
  const m = marks[i],
    u = cos(bank),
    v = sin(bank);
  const sx = (181 - m[0]) * scale * dir,
    sy = (181 - m[1]) * scale;
  const size = (scale * 362 * 96) / 90;
  out(i, x + sx * u - sy * v, y + sx * v + sy * u, dir * size, size, bank, alpha);
  if (mail) {
    const dx = (m[2] - m[0]) * scale * dir,
      dy = (m[3] - m[1]) * scale;
    note(
      out,
      x + dx * u - dy * v + dir * 2,
      y + dx * v + dy * u + 4.5,
      bank + dir * (0.1 + 0.1 * sin(12 * t)),
      alpha,
    );
  }
}
function flap(t) {
  return wing[floor(t * 29) % 7];
}
function flight(out, t, x0, y0, x1, y1, lift, mail, alpha = 1, land = true) {
  const u = clamp(t),
    p = land ? u * (1.68 - 0.68 * u) : u * (0.73 + 0.27 * u),
    dir = x1 >= x0 ? 1 : -1;
  const x = lerp(x0, x1, p),
    y = lerp(y0, y1, p) - arc(p) * lift + sin(26 * u) * 1.35 * arc(p);
  const rise = clamp((u - 0.87) / 0.13);
  jay(
    out,
    u,
    x,
    y,
    land && u > 0.87 ? 11 : flap(u),
    dir,
    mail,
    alpha,
    dir * arc(u) * (-0.21 + 0.39 * u) * (1 - rise),
  );
}
// The post. A note rests on the mail sack until the jay touches it.
function pickup(out, t, clock) {
  if (t === -2) return;
  if (t < 1.32) note(out, 59, 107, -0.18, 1);
  if (t < 0) {
    const k = clock % 4.75;
    jay(out, clock, 10, 43, k > 3.46 && k < 3.93 ? 1 : 0, 1, false);
  } else if (t < 0.35) jay(out, t, 10, 43, t < 0.23 ? 1 : 3, 1, false);
  else if (t < 1.04) flight(out, (t - 0.35) / 0.69, 10, 43, 45, 103, 21, false);
  else if (t < 1.32) jay(out, t, 45, 103, t < 1.18 ? 0 : 2, 1, false);
  else if (t < 1.79) jay(out, t, 45, 103, t < 1.42 ? 2 : t < 1.65 ? 0 : 3, 1, true);
  else if (t < 3.33) {
    const u = (t - 1.79) / 1.54;
    const x = 45 + 290 * (0.31 * u + 0.69 * u * u);
    const y =
      103 - 70 * (1 - (1 - u) ** 4) + 3 * sin(36 * u) * arc(u) - 65 * clamp((u - 0.76) / 0.24) ** 2;
    jay(out, t, x, y, flap(t), 1, true, clamp((1 - u) * 18), -0.34 * (1 - u));
  }
}
// The cookhouse. A boil interrupts a leisurely stop on the upright.
function kitchen(out, t, clock) {
  const burst = t > 1.24 && t < 2.62 ? sin((PI * (t - 1.24)) / 1.38) : 0;
  for (let i = 0; i < 4; i++) {
    const u = (clock * 0.54 + i * 0.25) % 1,
      r = (7 + 23 * u) * (1 + 0.55 * burst);
    const x = 73 + sin(6 * u + clock * 0.92 + i) * u * 6 + u * u * 9;
    out(
      13,
      x,
      36 - u * (45 + 21 * burst),
      r,
      1.28 * r,
      0.37 * sin(i + u * 6),
      (0.53 + 0.46 * burst) * sin(PI * u),
    );
  }
  for (let i = 0; i < 3; i++) {
    const u = (clock * 1.36 + 0.34 * i) % 1;
    out(15, 67.5 + i * 5, 36 - arc(u) * (3 + burst * 9), 3.9, 3.1, 0.1, sin(PI * u) * 0.94);
  }
  if (t < 0) return;
  if (t < 0.91) flight(out, t / 0.91, -99, -18, 12, 9, 22, true, clamp(t * 5));
  else if (t < 1.72) jay(out, t, 12, 9, t < 1.19 ? 3 : t < 1.52 ? 0 : 1, 1, true);
  else if (t < 2.2) {
    const u = (t - 1.72) / 0.48;
    jay(out, t, 12, 9 - 20 * arc(u), u < 0.1 ? 3 : u > 0.81 ? 11 : flap(t), 1, true);
    const v = clamp((t - 1.72) / 0.48);
    out(13, 73 + 5 * v, 35 - 45 * v, 17 + 29 * v, 16 + 43 * v, -v * 0.2, 0.94 * sin(PI * v));
  } else if (t < 2.63) jay(out, t, 12, 9, t < 2.32 ? 0 : t < 2.52 ? 1 : 3, 1, true);
  else if (t < 3.84)
    flight(out, (t - 2.63) / 1.21, 12, 9, 331, 1, 2, true, clamp((3.84 - t) * 13), false);
}
// The forge. Only the hearth produces sparks. No hit flash or damage cue.
function foundry(out, t, clock) {
  const hot = t > 2.4 && t < 3.3 ? sin((PI * (t - 2.4)) / 0.9) : 0;
  const flicker = sin(clock * 7) * 0.07 + sin(clock * 15) * 0.055;
  out(14, 21.5, 45, 44 + hot * 20, 38 + hot * 19, 0, 0.62 + flicker + 0.22 * hot);
  for (let i = 0; i < 4; i++) {
    const u = (clock * (0.61 + 0.045 * i) + 0.23 * i) % 1;
    out(
      15,
      19 + cos(i * 4.9 + u * 4) * 6 + 4 * u,
      46 - 35 * u,
      3.3,
      2.5 + 2.3 * (1 - u),
      sin(i + u * 5) * 0.8,
      0.87 * sin(PI * u),
    );
  }
  if (t < 0) return;
  if (t < 1.16) flight(out, t / 1.16, 158, -9, 32, 65, 25, true, clamp(t * 4.1));
  else if (t < 1.93) jay(out, t, 32, 65, t < 1.29 ? 3 : t < 1.74 ? 0 : 2, -1, true);
  else {
    note(out, 17.5, 68.5, -0.05, clamp((4.32 - t) * 2.9));
    if (t < 2.46) jay(out, t, 32, 65, t < 2.02 ? 2 : t < 2.29 ? 0 : 1, -1, false);
    else if (t < 3.17) flight(out, (t - 2.46) / 0.71, 32, 65, 78, 8, 24, false);
    else if (t < 3.67) jay(out, t, 78, 8, t < 3.27 ? 3 : t < 3.54 ? 0 : 1, 1, false);
    else if (t < 4.32)
      flight(out, (t - 3.67) / 0.65, 78, 8, 182, -15, 13, false, clamp((4.32 - t) * 9), false);
  }
  if (t >= 2.4 && t < 3.35)
    for (let i = 0; i < 9; i++) {
      const u = (t - 2.4 - i * 0.019) / 0.76;
      if (u < 0 || u > 1) continue;
      const vx = sin(i * 4.13) * 23 + 5,
        vy = 39 + 23 * abs(cos(i * 2.21));
      out(
        15,
        21 + vx * u,
        45 - vy * u + 42 * u * u,
        3.7,
        6.4 - 3 * u,
        Math.atan2(vx, vy - 84 * u),
        0.97 * sin(PI * u) ** 0.5,
      );
    }
}
export function pose(key, age, clock, emit) {
  if (key === 'post') pickup(emit, age, clock);
  else if (key === 'cookhouse') kitchen(emit, age, clock);
  else if (key === 'forge') foundry(emit, age, clock);
}
// One local performance at a time. Call this once for the market, never once
// per passerby. If two counters are close, the nearest one gets the visit.
// "visits" is a stable list of {key,x,y,visible}, with x/y at vendor feet.
export function createDirector() {
  const slots = Object.keys(BOOTHS).map((key) => ({ key, armed: true, ready: 0 }));
  let active = null,
    start = -1,
    last = -1,
    away = false;
  return {
    key: null,
    age: -1,
    ageAt(key) {
      return key === this.key ? this.age : key === 'post' && away ? -2 : -1;
    },
    tick(now, px, py, visits, quiet = false) {
      if (now < last) {
        active = null;
        away = false;
        for (const s of slots) {
          s.ready = 0;
          s.armed = true;
        }
      }
      if (active && (now - start >= BOOTHS[active.key].duration || now - last > 0.6)) active = null;
      last = now;
      let nearest = null,
        best = NEAR * NEAR,
        stillVisible = false;
      for (const slot of slots) {
        let found;
        for (const v of visits)
          if (slot.key === v.key) {
            found = v;
            break;
          }
        if (!found || !found.visible) {
          slot.armed = true;
          if (slot.key === 'post' && !active && now >= slot.ready) away = false;
          continue;
        }
        const dx = px - found.x,
          dy = py - found.y,
          dd = dx * dx + dy * dy;
        if (dd >= FAR * FAR) slot.armed = true;
        if (active === slot) stillVisible = true;
        if (!quiet && slot.armed && dd <= best && now >= slot.ready && !(slot.key === 'post' && away)) {
          nearest = slot;
          best = dd;
        }
        if (dd <= NEAR * NEAR) slot.armed = false;
      }
      if (quiet || !stillVisible) active = null;
      if (!active && nearest && !quiet) {
        active = nearest;
        start = now;
        nearest.ready = now + REARM;
        away = true;
      }
      this.key = active ? active.key : null;
      this.age = active ? now - start : -1;
      return this;
    },
  };
}
