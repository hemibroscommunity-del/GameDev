/* v2.3.7384: Lingering element-appropriate ground effects after a monster dies.
 * Pure data + deterministic pose math (no Pixi/DOM imports) so unit tests run
 * directly in Node while KillAftermathFx draws pooled sprites from the already
 * preloaded /sprites/fx/matter/<element>.png strips. */
import { WEAPON_MATTER } from './elementAttack.js';

export const AFTERMATH_MS = 7500;
export const AFTERMATH_FADE_MS = 2000;
export const AFTERMATH_MAX = 20;

export const KILL_AFTERMATH = Object.freeze({
  flame: Object.freeze({
    baseColor: 0x2b150e, ringColor: 0xff6b1a, innerColor: 0xffc145,
    baseAlpha: 0.48, ringAlpha: 0.56, rx: 32, ry: 18, motion: 'rise', pieces: 6, size: 22,
  }),
  frost: Object.freeze({
    baseColor: 0x9ad8ff, ringColor: 0xe6f7ff, innerColor: 0x52a8e8,
    baseAlpha: 0.44, ringAlpha: 0.62, rx: 34, ry: 19, motion: 'crystal', pieces: 6, size: 21,
  }),
  water: Object.freeze({
    baseColor: 0x1685c7, ringColor: 0x7ce4ff, innerColor: 0x2ec4f5,
    baseAlpha: 0.44, ringAlpha: 0.58, rx: 35, ry: 20, motion: 'ripple', pieces: 6, size: 20,
  }),
  venom: Object.freeze({
    baseColor: 0x1b5e2a, ringColor: 0x7be846, innerColor: 0x3ec248,
    baseAlpha: 0.50, ringAlpha: 0.60, rx: 32, ry: 18, motion: 'bubble', pieces: 6, size: 20,
  }),
  stone: Object.freeze({
    baseColor: 0x574636, ringColor: 0x9c8468, innerColor: 0x7a6550,
    baseAlpha: 0.42, ringAlpha: 0.50, rx: 30, ry: 17, motion: 'settle', pieces: 6, size: 19,
  }),
  wind: Object.freeze({
    baseColor: 0x7ec8bc, ringColor: 0xdffaf4, innerColor: 0x9ce3d4,
    baseAlpha: 0.30, ringAlpha: 0.52, rx: 34, ry: 19, motion: 'orbit', pieces: 5, size: 22,
  }),
  flora: Object.freeze({
    baseColor: 0x295e28, ringColor: 0x8be060, innerColor: 0x4fb842,
    baseAlpha: 0.42, ringAlpha: 0.54, rx: 32, ry: 18, motion: 'drift', pieces: 6, size: 20,
  }),
  storm: Object.freeze({
    baseColor: 0x261d3b, ringColor: 0xd9a8ff, innerColor: 0xfff08a,
    baseAlpha: 0.44, ringAlpha: 0.62, rx: 32, ry: 18, motion: 'spark', pieces: 5, size: 23,
  }),
  dark: Object.freeze({
    baseColor: 0x180b29, ringColor: 0x8754d9, innerColor: 0x451f7a,
    baseAlpha: 0.54, ringAlpha: 0.56, rx: 33, ry: 19, motion: 'pulse', pieces: 6, size: 22,
  }),
  light: Object.freeze({
    baseColor: 0xe6b422, ringColor: 0xfff8cc, innerColor: 0xffe054,
    baseAlpha: 0.36, ringAlpha: 0.62, rx: 33, ry: 19, motion: 'rise', pieces: 6, size: 21,
  }),
});

const ZONE_TO_ELEM = Object.freeze({
  ember: 'flame', volcano: 'flame', flame: 'flame', cinder: 'flame', lava: 'flame',
  frost: 'frost', tundra: 'frost', glacier: 'frost', snow: 'frost', ice: 'frost',
  meadow: 'water', coral: 'water', tide: 'water', shore: 'water', water: 'water', coast: 'water',
  swamp: 'venom', mist: 'venom', bog: 'venom', venom: 'venom', marsh: 'venom',
  cavern: 'stone', quarry: 'stone', stone: 'stone', crag: 'stone', canyon: 'stone',
  sky: 'wind', gale: 'wind', wind: 'wind', ridge: 'wind', highlands: 'wind',
  grove: 'flora', forest: 'flora', briar: 'flora', flora: 'flora', wilds: 'flora',
  storm: 'storm', tempest: 'storm', peak: 'storm', thunder: 'storm',
  shadow: 'dark', abyss: 'dark', void: 'dark', dark: 'dark', crypt: 'dark',
  radiant: 'light', sun: 'light', sanctuary: 'light', light: 'light',
});

function hasElem(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(KILL_AFTERMATH, key);
}

function zoneElem(z) {
  if (typeof z !== 'string' || !z) return null;
  const low = z.toLowerCase();
  if (hasElem(low)) return low;
  if (Object.prototype.hasOwnProperty.call(ZONE_TO_ELEM, low)) return ZONE_TO_ELEM[low];
  for (const [prefix, elem] of Object.entries(ZONE_TO_ELEM)) {
    if (low.includes(prefix)) return elem;
  }
  return null;
}

/** Resolve the most fitting lingering element for a slain monster. */
export function aftermathElement(monster, zoneId) {
  if (hasElem(monster?.element)) return monster.element;
  const fromHome = zoneElem(monster?.home);
  if (fromHome) return fromHome;
  const tag = String(monster?.variant || monster?.type || monster?.archetype || monster?.arch || '').toLowerCase();
  if (/fire|ember|flame|magma|pyro|lava|cinder|goblin/.test(tag)) return 'flame';
  if (/snow|frost|ice|glacial|yeti|chill/.test(tag)) return 'frost';
  if (/slime|water|tide|coral|dew|crab|aqua|bubble/.test(tag)) return 'water';
  if (/bog|venom|poison|toxic|swamp|spore|lurker|acid/.test(tag)) return 'venom';
  if (/storm|spark|thunder|volt|lightning/.test(tag)) return 'storm';
  if (/wind|gale|zephyr|sky|cloud|harpy/.test(tag)) return 'wind';
  if (/flora|leaf|briar|vine|thorn|treant|moss|petal/.test(tag)) return 'flora';
  if (/dark|shadow|void|wraith|shade|night|abyss/.test(tag)) return 'dark';
  if (/light|sun|radiant|holy|solar|gleam/.test(tag)) return 'light';
  if (/stone|rock|golem|skeleton|mummy|earth|cave/.test(tag)) return 'stone';
  return zoneElem(zoneId) || 'stone';
}

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Deterministic per-frame pose for one lingering ground aftermath spot.
 *  Returns null once expired. */
export function aftermathPose(spot, now) {
  if (!spot) return null;
  const age = now - spot.t0;
  if (age < 0 || age >= AFTERMATH_MS) return null;
  const cfg = KILL_AFTERMATH[spot.elem] || KILL_AFTERMATH.stone;
  const m = WEAPON_MATTER[spot.elem] || WEAPON_MATTER.stone;
  const fadeIn = Math.min(1, 0.35 + 0.65 * (age / 180));
  const rem = AFTERMATH_MS - age;
  const fadeOut = rem < AFTERMATH_FADE_MS ? rem / AFTERMATH_FADE_MS : 1;
  const alpha = fadeIn * fadeOut;
  const t = age / 1000;
  const seed = spot.seed || 1;

  const ripple = cfg.motion === 'ripple' ? ((t * 0.75) % 1) : 0;
  const pulse = 1 + 0.06 * Math.sin(t * 4.2 + seed);
  const ringScale = cfg.motion === 'ripple'
    ? (0.45 + 0.75 * ripple)
    : cfg.motion === 'pulse'
      ? (0.92 + 0.12 * Math.sin(t * 3.1 + seed))
      : pulse;
  const ringAlpha = cfg.motion === 'ripple'
    ? cfg.ringAlpha * (1 - ripple) * alpha
    : cfg.ringAlpha * alpha;

  const pieces = [];
  for (let i = 0; i < cfg.pieces; i++) {
    const r1 = hash01(seed + i * 13.7);
    const r2 = hash01(seed + i * 29.3 + 5.1);
    const r3 = hash01(seed + i * 47.9 + 11.3);
    const baseAng = (i / cfg.pieces) * Math.PI * 2 + r1 * 0.9;
    const distFrac = 0.25 + r2 * 0.68;
    let px = spot.x + Math.cos(baseAng) * cfg.rx * distFrac;
    let py = spot.y + Math.sin(baseAng) * cfg.ry * distFrac;
    let rot = (r3 - 0.5) * 1.4;
    let w = cfg.size * (0.72 + r3 * 0.45);
    let h = w;
    let pAlpha = alpha * 0.88;
    const cell = i === 0 ? m.impact : m.chips[i % 4];

    if (cfg.motion === 'rise') {
      const cyc = (t * (0.65 + r1 * 0.5) + r2) % 1;
      py -= cyc * (18 + r3 * 12);
      px += Math.sin(t * 4 + i * 2.1) * 3;
      w *= (1 - cyc * 0.42);
      h = w;
      rot = Math.sin(t * 5 + i) * 0.28;
      pAlpha *= Math.sin(cyc * Math.PI);
    } else if (cfg.motion === 'ripple') {
      const bob = Math.sin(t * 3.8 + i * 1.7);
      py += bob * 1.8;
      w *= 0.95 + 0.1 * bob;
      h *= 0.72;
      rot = 0;
    } else if (cfg.motion === 'bubble') {
      const cyc = (t * (0.55 + r1 * 0.45) + r2) % 1;
      py -= cyc * 10;
      const pop = cyc < 0.82 ? (0.6 + 0.55 * cyc) : (1.15 * (1 - (cyc - 0.82) / 0.18));
      w *= Math.max(0.2, pop);
      h = w;
      pAlpha *= cyc < 0.88 ? 0.9 : (1 - cyc) / 0.12;
    } else if (cfg.motion === 'spark') {
      const flash = Math.sin(t * (9 + r1 * 8) + i * 3.7);
      pAlpha *= flash > 0.15 ? 0.95 : 0.18;
      rot = baseAng + Math.sin(t * 14 + i) * 0.6;
      w *= flash > 0.15 ? 1.1 : 0.75;
      h = w;
    } else if (cfg.motion === 'orbit') {
      const ang = baseAng + t * (1.5 + r1 * 0.8);
      px = spot.x + Math.cos(ang) * cfg.rx * (0.4 + r2 * 0.55);
      py = spot.y + Math.sin(ang) * cfg.ry * (0.4 + r2 * 0.55) - 3;
      rot = ang + Math.PI / 2;
      pAlpha *= 0.78;
    } else if (cfg.motion === 'crystal') {
      const glint = 0.82 + 0.18 * Math.sin(t * 3.5 + i * 1.9);
      pAlpha *= glint;
      rot = (r3 - 0.5) * 0.65;
    } else if (cfg.motion === 'drift') {
      px += Math.sin(t * 1.8 + i * 2.2) * 3.5;
      py += Math.cos(t * 1.4 + i) * 1.5;
      rot = Math.sin(t * 2.2 + i) * 0.45;
    } else if (cfg.motion === 'pulse') {
      const ang = baseAng - t * 0.7;
      const pull = 0.75 + 0.25 * Math.sin(t * 2.6 + i);
      px = spot.x + Math.cos(ang) * cfg.rx * distFrac * pull;
      py = spot.y + Math.sin(ang) * cfg.ry * distFrac * pull - 2;
      rot = ang;
    } else {
      /* settle (stone rubble): static resting pieces on the cracked ground */
      h = w * 0.82;
    }

    pieces.push({ cell, x: px, y: py, rot, w, h, alpha: Math.max(0, Math.min(1, pAlpha)) });
  }

  return {
    cfg,
    alpha,
    rx: cfg.rx * (0.88 + 0.12 * fadeIn),
    ry: cfg.ry * (0.88 + 0.12 * fadeIn),
    ringRx: cfg.rx * ringScale,
    ringRy: cfg.ry * ringScale,
    ringAlpha,
    pieces,
  };
}
