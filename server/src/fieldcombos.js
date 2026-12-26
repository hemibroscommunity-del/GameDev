/* Signature variants of the Wheel combo. The recurring spawn ID, not a
 * client's skin or request, determines the pattern. The mapping is checked
 * against every real spawn and the ordered field art in field-combos.test.
 * M000 keeps the existing spit and death burst. */
import { fieldIndex } from '../../src/data/fieldIdentity.js';
export { fieldSpecies } from '../../src/data/fieldIdentity.js';
import { SPINES, spinePath } from '../../src/game/spineVolley.js';
const WINDUP = Object.freeze([0,
  850, 950, 900, 1200, 900, 800, 1050, 1150,
  900, 950, 1100, 1000, 800, 950, 850, 1100,
  1000, 1200, 900, 1050, 850, 1100, 1000, 1200,
  1000, SPINES.draw, 950, 1200, 950, 1000, 1150, 1050]);

// v2.3.7464: the same creature picks its first-stretch attack and its full
// pattern by the same draw as paintedWild. Never use the player's skin.
export function fieldNumber(m, player, firstStretch = false) {
  if (!m || m.boss || typeof m.id !== 'string') return 0;
  if (firstStretch) {
    // Starter meadow is all blue slimes. Named quest targets still use
    // their own tricks (e.g. burrowing snowmen) at every tier.
    if (m.tier >= 2 || m.home === 'verdant' || !m.id.startsWith('wm-' + m.home + '-') ||
        !/^\d+$/.test(m.id.slice(4 + m.home.length))) return 0;
  } else if (!(m.tier >= 2) || !m.id.startsWith('wm-' + m.home + '-t')) return 0;
  // Only the four Mayor states affect the visible target. Keep the
  // worker's mutable quest map private to its owner.
  const q = player?._quests;
  return Math.max(0, fieldIndex(m, q && {
    tut_1: q.tut_1, tut_2: q.tut_2, tut_3: q.tut_3, tut_4: q.tut_4,
  }));
}

/* A beat is [impact ms, shape, ...]. Shapes are relative to the rounded
 * wind-up origin, in whole world pixels. The very same rounded arrays are
 * sent once, drawn and tested. Dots [x,y,r], rims [x,y,r,inner], strips
 * [x,y,halfWidth,bx,by]. All parts of a beat together can hit only once. */
// The first attack introduces ONE footprint of the signature. Prefer
// the actual contact over an opening feint (paws before the fault, etc.).
// Keep the old melee range for fixed-length patterns. A cast anchored at
// the target's feet or aimed through it can start from further out.
const FIRST_HIT = new Set([6, 10, 16, 20, 21, 22, 24, 28, 31]);
const AIMED = new Set([1, 2, 3, 4, 6, 7, 10, 12, 13, 16, 17, 18, 20, 23, 25, 27, 28, 29, 30, 31, 32]);
export function fieldReach(id) { return id === 26 ? SPINES.reach : AIMED.has(id) ? 210 : 145; }

// v2.3.7473. Only real Water Land field spawns. No change to quests,
// boss kits, summoned fish or the live rollback to family attacks.
export function volleyPuffer(m) {
  return m.home === 'tidal' && fieldNumber(m, null, !(m.tier >= 2)) === 26;
}

export function fieldPattern(id, m, p, firstStretch = false) {
  const opening = WINDUP[id];
  if (!opening) return null;
  const x = Math.round(m.x), y = Math.round(m.y);
  const a = Math.atan2(p.y - y, p.x - x), u = Math.cos(a), v = Math.sin(a);
  const d = Math.round(Math.hypot(p.x - x, p.y - y));
  const point = (f, s) => [Math.round(u * f - v * s) || 0, Math.round(v * f + u * s) || 0];
  const dot = (f, s, r) => [...point(f, s), r];
  const strip = (f, s, b, t, w) => [...point(f, s), w, ...point(b, t)];
  const ray = (angle, len, w, start = 0) => strip(start * Math.cos(angle), start * Math.sin(angle),
    len * Math.cos(angle), len * Math.sin(angle), w);
  const beats = [];
  function beat(delay, ...shapes) { beats.push([opening + delay, ...shapes]); }
  switch (id) {
    case 1: // Acorn Guard. Narrow shield rush, front protected during the tell.
      beat(0, strip(0, 0, d + 65, 0, 28)); break;
    case 2: // Seed Stinger. Three seeds, 320 ms apart.
      beat(0, dot(d, -58, 34)); beat(320, dot(d, 0, 34)); beat(640, dot(d, 58, 34)); break;
    case 3: // Orchid Reaper. Cut one diagonal, then the other.
      beat(0, strip(d - 80, -80, d + 80, 80, 19)); beat(450, strip(d - 80, 80, d + 80, -80, 19)); break;
    case 4: // Hollow Elder. Open cage with an escape on the far side.
      beat(0, strip(d - 70, -70, d - 70, 70, 19), strip(d - 70, -70, d + 62, -70, 19),
        strip(d - 70, 70, d + 62, 70, 19)); beat(540, dot(d, 0, 63)); break;
    case 5: // Kiln Beetle. Side vents. The centre seam is safe.
      beat(0, strip(-30, 36, 162, 36, 24), strip(-30, -36, 162, -36, 24)); break;
    case 6: // Cinder Newt. Hook burns back towards the head.
      beat(0, strip(d + 50, -58, d + 50, 24, 23)); beat(430, strip(d + 50, 24, 10, 58, 27)); break;
    case 7: // Basalt Ram. Bank off the far edge into a second lane.
      beat(0, strip(0, 0, d + 64, 0, 27)); beat(460, strip(d + 64, 0, d - 24, 98, 27)); break;
    case 8: // Fire Goblin. A short line of fire ends in a delayed blast.
      beat(0, strip(0, 0, 85, 0, 28)); beat(410, dot(118, 0, 63)); break;
    case 9: // Rime Owl. Two quill rows split by a safe path.
      beat(0, strip(24, 36, 182, 36, 18)); beat(380, strip(24, -36, 182, -36, 18)); break;
    case 10: // Snowman. Two rows of ice close in, then the centre bursts.
      beat(0, strip(d, -108, d, -24, 27), strip(d, 108, d, 24, 27)); beat(480, dot(d, 0, 47)); break;
    case 11: // Bell Yak. The second chime leaves a safe centre.
      beat(0, [0, 0, 105, 42]); beat(650, [0, 0, 181, 105]); break;
    case 12: // Mirror Fox. A landing print, then a return to its reflection.
      beat(0, dot(d, 0, 48)); beat(530, dot(-d, 0, 48)); break;
    case 13: // Gale Fennec. Only the return lane cuts.
      beat(0, strip(d + 80, 26, -23, -11, 21)); break;
    case 14: // Gale Serpent. Four gusts fan out with a gap down the middle.
      beat(0, ...[-.84, -.42, .42, .84].map(angle => ray(angle, 189, 15))); break;
    case 15: // Dust Devil. A narrow gust catches the first player in its path.
      beat(0, strip(0, 0, 194, 0, 17)); break;
    case 16: // Pilot Vulture. Downwash and a landing disc.
      beat(0, ray(-.38, 128, 23), ray(.38, 128, 23)); beat(500, dot(d + 31, 0, 48)); break;
    case 17: // Drill Mole. Only the last crack erupts.
      beat(0, dot(d, 0, 56)); break;
    case 18: // Temple Tortoise. Square shrine footprint.
      beat(0, strip(d - 51, 0, d + 51, 0, 51)); break;
    case 19: // Amethyst Bat. Out and back over one strip.
      beat(0, strip(0, 0, 178, 0, 24)); beat(560, strip(178, 0, 0, 0, 24)); break;
    case 20: // Rock Golem. Two fists land, then a fault opens between them.
      beat(0, dot(d, -86, 33), dot(d, 86, 33)); beat(470, strip(d, -86, d, 86, 21)); break;
    case 21: // Volt Hare. A three-corner zigzag.
      beat(0, strip(0, 0, 52, -40, 18)); beat(350, strip(52, -40, 108, 40, 18));
      beat(700, strip(108, 40, 174, -28, 18)); break;
    case 22: // Storm Eye. Shock the outside lanes first, then the centre.
      beat(0, strip(18, -55, 146, -55, 22), strip(18, 55, 146, 55, 22));
      beat(520, strip(18, 0, 146, 0, 33)); break;
    case 23: // Arc Eel. Live rim, quiet centre.
      beat(0, [...dot(d, 0, 98), 52]); break;
    case 24: // Thunderbird. Three bolts sweep through a quarter turn.
      beat(0, ray(-Math.PI / 4, 171, 20)); beat(400, ray(0, 171, 20)); beat(800, ray(Math.PI / 4, 171, 20)); break;
    case 25: // Skiff Hermit. Broadside strip and a narrow opening at either end.
      beat(0, strip(d, -115, d, 115, 32)); break;
    case 26: // One launch. Only the moving tips deal damage.
      beat(0, ...Array.from({ length: 5 }, (_, i) => {
        const path = spinePath(0, i);
        return ray(path.a, SPINES.mouth + path.length, Math.ceil(SPINES.radius), SPINES.mouth);
      }));
      break;
    case 27: // Cannon Claw. The barrel and burst have separate timing.
      beat(0, strip(0, 0, d + 27, 0, 18)); beat(420, dot(d + 27, 0, 62)); break;
    case 28: // Riptide Octopus. A ring of water, then crossed tentacles.
      beat(0, [...dot(d, 0, 89), 55]); beat(510, strip(d - 86, 0, d + 86, 0, 18), strip(d, -86, d, 86, 18)); break;
    case 29: // Blister Toad. The second cheek lags.
      beat(0, dot(d - 24, -24, 43)); beat(620, dot(d + 24, 24, 43)); break;
    case 30: // Lantern Moth. Joined lobes.
      beat(0, dot(d, -42, 45), dot(d, 42, 45)); break;
    case 31: // Glass Snail. The spiral tightens, leaving the entry clear.
      beat(0, strip(-54, -60, 81, -60, 21), strip(81, -60, 81, 65, 21));
      beat(490, strip(81, 65, -15, 65, 21), strip(-15, 65, -15, 0, 21)); break;
    case 32: // Pitcher Maw. Two live pads, open on the near side.
      beat(0, dot(d + 30, -37, 40), dot(d + 30, 37, 40)); break;
  }
  if (firstStretch) {
    const hit = beats[FIRST_HIT.has(id) ? 1 : 0];
    hit[0] = Math.max(1150, opening);
    beats.length = 1;
    beats[0] = hit;
  }
  let radius = 0;
  for (const [, ...parts] of beats) for (const s of parts) {
    radius = Math.max(radius, Math.hypot(s[0], s[1]) + s[2]);
    if (s.length === 5) radius = Math.max(radius, Math.hypot(s[3], s[4]) + s[2]);
  }
  // A shield arc uses a centre angle and half-span in milliradians.
  // Use the transmitted angles for the damage test as well as the tell.
  const shield = (angle, half) => [Math.round(angle * 1000), Math.round(half * 1000)];
  let guard;
  if (id === 1) guard = [shield(a, Math.PI / 3)];
  if (id === 5) guard = [shield(a + Math.PI, Math.PI / 2)];
  if (id === 25) guard = [shield(a - Math.PI / 2, Math.asin(.6)), shield(a + Math.PI / 2, Math.asin(.6))];
  if (id === 31) guard = [shield(0, Math.PI)];
  return { x, y, id, u, v, beats, radius: Math.ceil(radius),
    guard: firstStretch ? undefined : guard, firstStretch };
}

export function containsPart(part, x, y) {
  const dx = x - part[0], dy = y - part[1], r = part[2];
  if (part.length === 5) {
    const vx = part[3] - part[0], vy = part[4] - part[1], len2 = vx * vx + vy * vy;
    const along = dx * vx + dy * vy, side = dx * vy - dy * vx;
    return len2 > 0 && along >= 0 && along <= len2 && side * side <= r * r * len2;
  }
  const dist2 = dx * dx + dy * dy;
  return dist2 <= r * r && (part.length !== 4 || dist2 >= part[3] * part[3]);
}

export function fieldGuard(m, attacker) {
  const cast = m._mvAim;
  if (m._mvPhase !== 'windup' || !cast?.guard) return 1;
  const dx = attacker.x - cast.x, dy = attacker.y - cast.y;
  const direction = Math.atan2(dy, dx);
  for (const [middle, half] of cast.guard) {
    if (half >= 3142 || Math.cos(direction - middle / 1000) > Math.cos(half / 1000)) {
      return cast.id === 1 ? .4 : .55;
    }
  }
  return 1;
}
