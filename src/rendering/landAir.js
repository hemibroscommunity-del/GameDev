/* v2.3.7466: The air changes at the same boundaries as the music and land
   names. Every accent takes the place of one of the 22 existing motes.
   No effects are tied to ticks, movement, or combat. */
const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export function stillWeather() { return !!motion?.matches; }

/* A land's dust colour and sky. Ground dust is absent on snow and on wet
   stone. The two damp lands keep a little drifting haze after dawn. */
const air = Object.create(null);
air.town      = { dust: 0xd8c7a0, motes: 'pollen', fireflies: true };
air.meadow    = { dust: 0xcdb98a, motes: 'pollen', fireflies: true };
air.commons   = air.meadow;
air.farm_home = { dust: 0xc9a878, motes: 'pollen', fireflies: true };
air.verdant   = { dust: 0xc4b488, motes: 'petals', fireflies: true };
air.mist      = { dust: 0xa6b388, motes: 'spores', fireflies: true, haze: 0xd5c7f8 };
air.ember     = { dust: 0x8c817a, motes: 'embers' };
air.sky       = { dust: 0xe6cf9c, motes: 'sand' };
air.radiant   = { dust: 0xeee3c4, motes: 'glints' };
air.frost     = { dust: null,     motes: 'snow' };
air.thunder   = { dust: 0xaea89e, motes: 'rain' };
air.hollows   = { dust: 0xb6ab9c, motes: 'mica' };
air.tidal     = { dust: null,     motes: 'spray', haze: 0xadeaff };
air.shadow    = { dust: 0x8a8196 };
air.worldview = { dust: 0xcdb98a };
export const airOf = (id) => air[id] || null;

/* The far field is soft. The occasional closer shape has a different
   silhouette, depth and flight. 'rise' is the vertical speed in world px/s,
   positive down, and 'drift' the share of the prevailing wind. */
export const MOTE_STYLE = {
  pollen: { n: 16, tint: 0xfff4c8, size: [2.2, 3.6], alpha: [0.25, 0.6], drift: 0.55, rise: -3, stamp: 'leaf', every: 4 },
  petals: { n: 16, tint: 0xffefb7, size: [2.6, 4], alpha: [0.3, 0.65], drift: 0.65, rise: -3, stamp: 'petal', every: 2 },
  spores: { n: 16, tint: 0xc8f08c, size: [3, 5], alpha: [0.25, 0.55], drift: 0.35, rise: -6, stamp: 'bubble', every: 4 },
  embers: { n: 18, tint: 0xff8a3a, size: [2.0, 3.4], alpha: [0.45, 0.9], drift: 0.45, rise: -22, add: true, stamp: 'cinder', every: 3 },
  sand:   { n: 22, tint: 0xffeac2, size: [1.6, 2.6], alpha: [0.25, 0.5], drift: 2.2, rise: 0, stamp: 'gust', every: 5 },
  glints: { n: 14, tint: 0xffffff, size: [2.0, 3.2], alpha: [0.2, 0.7], drift: 0.3, rise: -4, add: true },
  snow:   { n: 22, tint: 0xffffff, size: [2.2, 4.2], alpha: [0.45, 0.85], drift: 0.6, rise: 16, stamp: 'flake', every: 4 },
  rain:   { n: 22, tint: 0xbbe8ff, size: [2.4, 4.5], alpha: [0.14, 0.45], drift: 2.6, rise: 172, stamp: 'rain', every: 1 },
  mica:   { n: 13, tint: 0xfadaae, size: [2.2, 4], alpha: [0.2, 0.5], drift: 0.5, rise: 6, stamp: 'fleck', every: 3 },
  spray:  { n: 15, tint: 0xcaefff, size: [2.2, 4], alpha: [0.22, 0.55], drift: 1.1, rise: -6, stamp: 'bubble', every: 3 },
  fireflies: { n: 14, tint: 0xe6ff9a, size: [2.6, 3.6], alpha: [0, 1], drift: 0.15, rise: 0, add: true, firefly: true },
};

/* A pooled sprite is dressed once per change of weather. Clear the previous
   angle and flight before using it again as a speck or a firefly. */
export function dressMote(m, style, i) {
  m._stamp = style.stamp && i % style.every === 0 ? style.stamp : null;
  m._px = m._py = m._ang = null;
  m.rotation = 0;
  m.tint = style.tint;
  if (m._stamp === 'leaf') m.tint = i % 8 ? 0x9ab54b : 0xe9af49;
  if (m._stamp === 'petal') m.tint = i % 4 ? 0xffb3cf : 0xffe6d2;
  m.blendMode = style.add ? 'add' : 'normal';
  m._firefly = !!style.firefly;
  return m._stamp || 'mote';
}

export function driftMote(m, style, now, dt, wind, lamp) {
  const ph = m._ph, speed = m._sp, size = m._sz;
  const wave = Math.sin(now / 900 + ph);
  const bob = Math.cos(now / 1100 + ph);
  const tw = 0.5 + 0.5 * Math.sin(now / (style.firefly ? 520 : 1400) * speed + ph);
  let vx = wind.x * style.drift * speed + wave * 6;
  let vy = (wind.y * style.drift + style.rise) * speed + bob * 4;
  let w = size * (style.firefly ? 4.2 : 1.4), h = w;
  let a = style.alpha[0] + (style.alpha[1] - style.alpha[0]) * (style.firefly ? tw * tw : tw);
  if (style.firefly) a *= Math.max(0, Math.min(1, (lamp - 0.4) / 0.3));
  switch (m._stamp) {
    case 'leaf':
    case 'petal':
      /* Each dip turns the leaf edge-on before it catches the breeze again. */
      vx += 12 * wave + wind.x * 0.55;
      vy = 12 * speed + 8 * bob;
      w = size * 4.5; h = w * (0.25 + 0.58 * Math.abs(wave));
      m.rotation = ph + 1.6 * bob;
      a = 0.48 + tw * 0.32;
      break;
    case 'flake':
      vx += 9 * wave; w = h = size * 2.9;
      m.rotation = ph + 0.8 * bob;
      break;
    case 'bubble':
      vx += 4 * bob; vy -= 7;
      w = h = size * (1.7 + 0.9 * tw);
      a = 0.58 * tw;
      break;
    case 'rain':
      w = size * 5; h = size * 1.15;
      m.rotation = Math.atan2(vy, vx);
      break;
    case 'gust':
      vx += wind.x * 2; vy *= 0.45;
      w = size * (22 + 16 * tw); h = size * 5;
      m.rotation = Math.atan2(vy, vx);
      a = 0.38 * tw * tw;
      break;
    case 'cinder':
      vx += 8 * bob; vy -= 14;
      w = size * (2.6 + tw); h = size * 1.4;
      m.rotation = Math.atan2(vy, vx);
      break;
    case 'fleck':
      w = h = size * 2.7;
      m.rotation = 0.23 * wave;
      a = 0.72 * tw * tw * tw;
      break;
  }
  m.x += vx * dt; m.y += vy * dt;
  m.width = w; m.height = h; m.alpha = a;
}
