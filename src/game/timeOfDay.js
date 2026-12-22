/* ═══ v2.3.2712: TIME OF DAY ═══
 *
 * Owner: "Can you make time of day by adding certain effects for that?
 * Maybe also subtle atmospheric effects."
 *
 * ONE CLOCK FOR EVERYONE, AND NO SERVER.  The phase is a pure function of
 * wall-clock time, so every client in the room computes the same dusk at the
 * same moment without a message on the wire -- a player who sees night while
 * their friend beside them sees noon would be a bug report, and a synced
 * value would be a new server field, a new cap and a deploy-order question
 * (CLAUDE.md "Deploy-order safety") for something that is purely a picture.
 * Phones keep their clocks within a second or two of each other; on a
 * forty-minute day that is invisible.
 *
 * It is DISPLAY ONLY.  Nothing in combat, spawning or the economy reads it,
 * so it can never be the reason two clients disagree about a fight.
 *
 * `S._dayNightCache` in effectsRenderer is an older, never-wired attempt at
 * this (nothing ever assigned it); it is left alone rather than revived --
 * a full-screen flat fill cannot light a lantern, which is most of what makes
 * a night read as night rather than as a dim screen.
 */
import { pageAddress, swValue } from './switches.js';   /* v2.3.5311: the page's one read of its address (card T) */

/* Forty minutes, dawn to dawn.  Long enough that a session sees one change
   rather than a strobe, short enough that someone who plays for an evening
   sees the whole cycle. */
export const DAY_CYCLE_MS = 40 * 60 * 1000;

/* v2.3.7128: Keep every outdoor zone in full daylight for now. Pause
   only the automatic clock so lighting previews and wind still work. */
const DAY_CYCLE_PAUSED = true;

/* Zones under the open sky.  The caves, the foundry, the sanctum and every
   dungeon have their own light and keep it: a dungeon that goes dark because
   it is night on the surface is a dungeon that got harder for no reason the
   player can see.
   v2.3.2716: + worldview.  The first cut left the world map out as "a map",
   and the owner walked out of a night-time town into broad daylight and back
   into night at Frost Ridge -- the one screen between every two outdoor zones
   is the one place a sun that jumps is impossible to miss.  It is outdoors;
   it takes the hour. */
const OUTDOOR = Object.create(null);
for (const z of ['town', 'worldview', 'wheel' /* v2.3.2978 */, 'meadow', 'ember', 'mist', 'verdant', 'frost', 'sky', 'radiant', 'farm_home']) OUTDOOR[z] = true;

export function zoneHasSky(zoneId, S) {
  if (S && S._inDungeon) return false;
  return !!(zoneId && OUTDOOR[zoneId]);
}

/* ── the day, as keyframes ──
   `mul` multiplies the whole world (1 = untouched); `lamp` is how strongly
   lanterns and fireflies show (0 by day).  Phase 0 is the first grey before
   sunrise.  Night is deliberately NOT black: this is played on a phone, often
   outdoors, and a monster you cannot see is not atmosphere, it is a bug.  The
   lantern round each player does the rest.
   v2.3.2892: night is a quarter of what it was.  Owner: "Make night last
   only 25% of the current time."  Named night ran 0.685-0.975 of the cycle
   (~11.6 of the 40 minutes); it now runs 0.9025-0.975 (2.9 min).  The four
   keys from day's end to night's start slid later by 0.2175 and the time
   went to DAY (20 -> ~28.7 min); golden hour, dusk and dawn keep their
   lengths and the ramps into and out of the dark keep their shape.  The
   cycle itself stays 40 minutes.  Everything else (light map, fireflies,
   sun shadows, lit windows) reads these keys through lightingAt, so it
   follows. */
const KEYS = [
  { p: 0.000, name: 'dawn',   mul: [0.68, 0.66, 0.80], lamp: 0.70 },
  { p: 0.050, name: 'dawn',   mul: [0.90, 0.80, 0.80], lamp: 0.25 },
  { p: 0.100, name: 'day',    mul: [1.00, 0.97, 0.93], lamp: 0.00 },
  { p: 0.160, name: 'day',    mul: [1.00, 1.00, 1.00], lamp: 0.00 },
  { p: 0.7575, name: 'day',   mul: [1.00, 1.00, 1.00], lamp: 0.00 },
  { p: 0.8275, name: 'golden', mul: [1.00, 0.90, 0.76], lamp: 0.00 },
  { p: 0.8775, name: 'dusk',  mul: [0.80, 0.64, 0.72], lamp: 0.35 },
  { p: 0.9275, name: 'night', mul: [0.60, 0.64, 0.84], lamp: 1.00 },
  { p: 0.950, name: 'night',  mul: [0.60, 0.64, 0.84], lamp: 1.00 },
  { p: 1.000, name: 'dawn',   mul: [0.68, 0.66, 0.80], lamp: 0.70 },
];
/* v2.3.6964 (card LIT, PR 5): the night a little lighter (0.50 0.54 0.78 ->
   0.60 0.64 0.84; its dawn 0.62 0.60 0.76 -> 0.68 0.66 0.80), the same blue.
   The owner found the Wheel's night "too dark" (2026-10-01, the daylight
   hold); it comes back with the moon and the lamps lighting the world's
   shapes (lit 2D), so it need not be as black to read as night */

/* Named phases for the preview override and QA -- the middle of each. */
export const NAMED_PHASES = { dawn: 0.03, morning: 0.2, day: 0.35, golden: 0.8275, dusk: 0.8825, night: 0.94 };   /* v2.3.2892: moved with the keys */

/* A manual phase for previews and QA: `?tod=night` (or dawn/day/golden/dusk,
   or a number 0..1) in the URL, or window.__btTod = 0.8 from the console.
   Read once per frame; a bad value is ignored, never thrown. */
function overridePhase() {
  if (typeof window === 'undefined') return null;
  const v = window.__btTod;
  if (typeof v === 'number' && isFinite(v)) return ((v % 1) + 1) % 1;
  if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(NAMED_PHASES, v)) return NAMED_PHASES[v];
  if (overridePhase._url === undefined) {
    overridePhase._url = null;
    try {
      const m = /[?&]tod=([a-z0-9.]+)/i.exec(pageAddress());
      if (m) {
        const s = m[1].toLowerCase();
        if (Object.prototype.hasOwnProperty.call(NAMED_PHASES, s)) overridePhase._url = NAMED_PHASES[s];
        else if (isFinite(parseFloat(s))) overridePhase._url = ((parseFloat(s) % 1) + 1) % 1;
      }
    } catch (e) { /* no location */ }
  }
  return overridePhase._url;
}

/* v2.3.2963: DAYLIGHT ONLY, for now, in the Wheel trial.  Owner, 2026-10-01,
   after one visit came out very dark just past the game's night ("Something is
   wrong with the way it's displaying after entering the wheel (preview). Too
   dark"), then: "Yeah make it daylight only for now".  While they judge the
   ground's colours in the Wheel, the sky there holds at midday; town and every
   other zone keep the 40-minute day.  Set every frame by worldTrial.js
   (syncWheel) while you are in the Wheel or walking into it, and it wins over
   ?tod= and window.__btTod too -- "only daylight" means only daylight.
   v2.3.6964 (card LIT, PR 5): held only with `?night=0` (nightHeld below). */
let _alwaysDay = false;
export function setAlwaysDay(on) { _alwaysDay = !!on; }
/* v2.3.6964 (card LIT, PR 5): the night is back in the world by default (an
   orchestrator read the owner's "Yees go recommended", 06:33 UTC 2026-12-02,
   as covering it and told them twice; they did not object).  `?night=0`
   holds the Wheel at daylight, as from v2.3.2963 */
export function nightHeld() { return swValue('night') === '0'; }
export function alwaysDay() { return _alwaysDay; }

export function dayPhase(nowMs) {
  if (_alwaysDay) return NAMED_PHASES.day;
  const o = overridePhase();
  if (o != null) return o;
  if (DAY_CYCLE_PAUSED) return NAMED_PHASES.day;
  return (((nowMs || Date.now()) % DAY_CYCLE_MS) + DAY_CYCLE_MS) % DAY_CYCLE_MS / DAY_CYCLE_MS;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** The light at a phase: {mul:[r,g,b], lamp, name, phase}. */
export function lightingAt(phase) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (phase >= KEYS[i].p && phase <= KEYS[i + 1].p) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  }
  const span = b.p - a.p;
  const t = span > 0 ? smooth((phase - a.p) / span) : 0;
  return {
    /* v2.3.7193: direct 3-tuple instead of [0, 1, 2].map(...) every frame */
    mul: [
      a.mul[0] + (b.mul[0] - a.mul[0]) * t,
      a.mul[1] + (b.mul[1] - a.mul[1]) * t,
      a.mul[2] + (b.mul[2] - a.mul[2]) * t,
    ],
    lamp: a.lamp + (b.lamp - a.lamp) * t,
    name: t < 0.5 ? a.name : b.name,
    phase,
  };
}

/* ── the breeze ──
   One slow wind for the whole world, shared by everything that drifts: the
   dust your feet kick up, the motes in the sun, the clouds' shadows.  Things
   that blow the same way read as weather; things that each pick their own
   direction read as noise.  Also a pure function of the clock, so it agrees
   across clients for free. */
export function windAt(nowMs) {
  const t = (nowMs || Date.now()) / 1000;
  const ang = 0.35 + Math.sin(t / 97) * 0.55 + Math.sin(t / 23) * 0.12;   /* mostly east-south-east, wandering */
  const speed = 14 + Math.sin(t / 41) * 5;                               /* world px per second: a breeze, not a gale */
  return { x: Math.cos(ang) * speed, y: Math.sin(ang) * speed * 0.6, ang, speed };
}

/* ═══ v2.3.7096: THE GUST FRONTS, BESIDE THE WIND ═══
   Moved verbatim from rendering/worldLife.js (v2.3.3000), which exports it
   still: pure arithmetic of the wind, so the stall town's banner
   (rendering/stallArt.js) reads the same gusts as the trees without pulling
   in the world's life. */
/* A gust front: 0 until it arrives, a quick rise, a long ease back.  `p`
   grows as the front passes a point. */
function front(p) {
  const u = p - Math.floor(p);
  if (u < 0.05) return u / 0.05;
  if (u < 0.34) { const d = (u - 0.05) / 0.29; return (1 - d) * (1 - d); }
  return 0;
}
/** How hard the gusts are blowing at (x, y): 0..1.  Two trains of fronts
 *  rolling DOWNWIND at 70 px/s, 8 and 13 s apart at any one spot, each
 *  weaker or stronger than the last -- so a gust visibly travels across a
 *  stand of trees, and no two are the same. */
export function gustAt(x, y, t, wind) {
  /* v2.3.7177: worldLife turns a travelling front around the viewer
     (grassWind.turnWind), rather than the far corner of the map. */
  const ux = wind.ux ?? Math.cos(wind.ang), uy = wind.uy ?? Math.sin(wind.ang);
  const s = x * ux + y * uy + (wind.shift || 0);
  const g1 = front((t * 70 - s) / 560);
  const g2 = front((t * 70 - s) / 910 + 0.37);
  const k = 0.6 + 0.4 * Math.sin(t / 13 + s / 1500);
  return Math.min(1, (g1 * 0.85 + g2 * 0.65) * k);
}

/* Dev probe, house style. */
if (typeof window !== 'undefined') {
  window.__btTimeOfDay = () => {
    const ph = dayPhase(Date.now());
    const L = lightingAt(ph);
    return { phase: +ph.toFixed(4), name: L.name, lamp: +L.lamp.toFixed(2), mul: L.mul.map((v) => +v.toFixed(3)) };
  };
}
