/* ═══ v2.3.3806: THE PET'S FETCH (docs/specs/pet-fetch.md) ═══
   The owner: "Also make pets run towards loot drops and pick them up for you".

   When a monster pile you may claim lies within PET_FETCH.RADIUS of you, your
   own pet leaves its place at your heels and RUNS to it, at SPEED_K times your
   run, checks for another nearby pile, then heads home.  It asks for
   nothing itself: the loot vacuum in BroTown.jsx
   (PET_LOOT_RADIUS, v2.3.1200) sends the one `loot_pickup` {viaPet: true}
   when the pet comes near the pile, as it always has, and the worker now
   reaches that far for such a pile (server/src/pets.js PETS.FETCH_RANGE, only
   against a worker that says caps.petfetch).

   It gives up -- and the pile is left alone for SKIP_MS -- when the pile goes,
   you walk LEASH from it, it runs for GIVE_UP_MS, or it is boxed in.  It never
   sets off across water (its straight line to the pile), and it goes round a
   bush, a rock or a wall on the way (a few turns either side; a building it
   cannot get round runs out its GIVE_UP_MS).  Leaving the zone drops the
   fetch at once.

   No imports, so node can test it (server/test/petfetch.test.mjs). */

export const PET_FETCH = {
  /* how far from YOU a pile may lie: a little under half the phone's
     sideways screen (~900 game px wide), so the pet runs only to piles you
     can see, and well past the vacuum's 80 px at your heels */
  RADIUS: 450,
  /* v2.3.7472: run a short route through a cluster. Each new pile still
     has to be in RADIUS of the player, not of the last pile. */
  MAX_STOPS: 3,
  NEXT_RADIUS: 240,
  /* you walking this far from the pile ends the run.  The worker's reach
     (PETS.FETCH_RANGE, 600) is this plus ~50 px of its lag behind your walk */
  LEASH: 550,
  SPEED_K: 1.5,      /* the owner's ~1.5x your run */
  ARRIVE: 14,        /* px: at the pile */
  /* a wall this close to the pile (a pile dropped against a rock or a
     fence): the pet stops there and the vacuum (PET_LOOT_RADIUS 80) asks */
  REACH: 70,
  HOME: 60,          /* px: back at your heels, the follow takes over */
  GIVE_UP_MS: 4000,  /* the longest run to one pile */
  BACK_MS: 4000,     /* the longest run back (then the follow's catch-up) */
  SKIP_MS: 8000,     /* a pile given up on is left alone this long */
  LINE_MS: 1000,     /* ...and one behind water or a wall, this long (you may step round) */
  LOOK_MS: 200,      /* how often an idle pet looks for a pile */
  SAMPLE: 32,        /* px between the points read along its line */
};

/* a pile your pet may fetch: the worker's, a monster's (never a death drop or
   a dropped item, which keep the vacuum's 240), yours to claim, not already
   taken, and not one you put down yourself */
export function petFetchOk(p, me) {
  if (!p || !p._serverLoot || !p.lootId) return false;
  if (p.isDeathDrop || p.dropped) return false;
  if (p._collected || p._expired) return false;
  if (!Array.isArray(p.recipients) || p.recipients.indexOf(me) < 0) return false;
  return true;
}

/* the nearest such pile within RADIUS of (px, py), or null; `skipped(id)`
   says a pile was given up on. v2.3.6211: a shorter, blocked leg must
   never hide a reachable one. Test the water only for contenders. */
export function petFetchPick(piles, px, py, me, skipped, from = null, reachable = null) {
  if (!piles || !piles.length) return null;
  const radius2 = PET_FETCH.RADIUS * PET_FETCH.RADIUS;
  let best = null, bestD = from ? PET_FETCH.NEXT_RADIUS ** 2 : radius2;
  for (let i = 0; i < piles.length; i++) {
    const p = piles[i];
    if (!petFetchOk(p, me)) continue;
    if (skipped && skipped(p.lootId)) continue;
    const dx = p.x - px, dy = p.y - py;
    let d = dx * dx + dy * dy;
    if (from) {
      if (d > radius2 || p._petPickupPending || p._pickupPending) continue;
      d = (p.x - from.x) ** 2 + (p.y - from.y) ** 2;
    }
    if (d <= bestD && (!reachable || reachable(p))) { best = p; bestD = d; }
  }
  return best;
}

/* true when every SAMPLE px along the line is open (`blockedAt(x, y)` true for
   water or a wall; null means "no ground to read": open) */
export function petLineClear(x0, y0, x1, y1, blockedAt) {
  if (!blockedAt) return true;
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / PET_FETCH.SAMPLE));
  for (let i = 1; i <= n; i++) {
    if (blockedAt(x0 + dx * i / n, y0 + dy * i / n)) return false;
  }
  return true;
}

/* the turns a running pet tries, in radians: straight, then ever wider round
   to the side it last went, then the other */
const TURNS = [0, 0.6, 1.1, 1.6];
function turnsFrom(side) {
  const out = [0];
  for (let i = 1; i < TURNS.length; i++) out.push(TURNS[i] * side, -TURNS[i] * side);
  return out;
}

const skipIt = (F, id, now, ms) => { if (id) F.skip.set(id, now + (ms || PET_FETCH.SKIP_MS)); };

function startLeg(F, c, from) {
  // Check water from the pet's real feet for each leg. A pile just behind
  // a bank can still be reached from the near side by the usual vacuum.
  const x = from ? from.x : c.petX, y = from ? from.y : c.petY;
  const pile = petFetchPick(c.piles, c.px, c.py, c.me, id => F.skip.has(id), from, p => {
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy), k = d > PET_FETCH.REACH ? (d - PET_FETCH.REACH) / d : 0;
    if (petLineClear(x, y, x + dx * k, y + dy * k, c.waterAt)) return true;
    skipIt(F, p.lootId, c.now, PET_FETCH.LINE_MS);
    F.why = 'water';
    return false;
  });
  if (!pile) return false;
  F.phase = 'go'; F.lootId = pile.lootId; F.t0 = c.now; F.atPile = false;
  F.closest = Infinity; F.goSteps = 0; F.side = 1; F.runs++;
  F.stop = from ? F.stop + 1 : 1;
  return true;
}

/* One frame of the fetch.  F is the fetch's own state (S._petFetch; made by
   petFetchState), c: { now, zone, me, piles, px, py (you), petX, petY,
   stepPx (the pet's step this frame), pace (its step in px a 60 Hz frame,
   for QA), blockedAt (water, a wall, an object), waterAt (water alone) }.
   Returns the pet's place
   {x, y} while it runs, or null when the follow has it. */
export function petFetchStep(F, c) {
  const P = PET_FETCH;
  /* v2.3.4388: NO CLOCK, NO FETCH.  BroTown.jsx passed the frame's `now`
     before the loop had set it (a hoisted `var`, undefined there), so every
     timer here compared against undefined and never fired: a pet never gave
     up on a pile it could not reach, and a pile it skipped was skipped for
     good (sweep 2026-11-03, VA U1-1).  A step without a time is a caller's
     bug: the pet stays with the follow rather than run with dead timers. */
  if (!Number.isFinite(c.now)) { F.phase = null; F.lootId = null; return null; }
  if (F.zone !== c.zone) { F.zone = c.zone; F.phase = null; F.lootId = null; F.touchAt = null; F.skip.clear(); }
  for (const [id, until] of F.skip) if (c.now > until) F.skip.delete(id);
  if (!F.phase) {
    if (c.now < F.lookAt) return null;
    F.lookAt = c.now + P.LOOK_MS;
    if (!startLeg(F, c, null)) return null;
  }
  let x = c.petX, y = c.petY;
  if (F.phase === 'go') {
    let pile = null;
    for (let i = 0; c.piles && i < c.piles.length; i++) if (c.piles[i].lootId === F.lootId) { pile = c.piles[i]; break; }
    const gone = !pile || pile._expired;
    const far = pile && Math.hypot(pile.x - c.px, pile.y - c.py) > P.LEASH;
    // Fast acknowledgements can remove a pile before the next render.
    // Only a real request or its server credit starts another leg.
    const asked = F.atPile && (gone ? F.credited?.includes(F.lootId) : pile._petPickupPending || pile._collected);
    if (asked && !far) {
      skipIt(F, F.lootId, c.now);
      F.got++;
      F.touchAt = c.now;
      if (F.stop < P.MAX_STOPS && startLeg(F, c, { x, y })) return { x, y };
      F.phase = 'back'; F.t0 = c.now;
    } else if (gone || far || c.now - F.t0 > P.GIVE_UP_MS) {
      if (!gone) skipIt(F, F.lootId, c.now);
      F.why = gone ? 'gone' : far ? 'leash' : 'time';
      F.phase = 'back'; F.t0 = c.now;
    } else {
      const dx = pile.x - x, dy = pile.y - y, d = Math.hypot(dx, dy);
      if (!(F.closest <= d)) F.closest = d;
      if (F.atPile || d <= Math.max(P.ARRIVE, c.stepPx)) {
        if (!F.atPile) { x = pile.x; y = pile.y; }
        F.atPile = true;
        /* at the pile; it waits there until the vacuum has asked for it (a
           pile younger than the vacuum's half second is not asked for yet) */
      } else {
        /* straight at it, or round what is in the way: the first open one of
           a few turns, the side it last went round first (no dithering) */
        let moved = false;
        for (const a of turnsFrom(F.side || 1)) {
          const ca = Math.cos(a), sa = Math.sin(a);
          const ux = (dx * ca - dy * sa) / d, uy = (dx * sa + dy * ca) / d;
          const nx = x + ux * c.stepPx, ny = y + uy * c.stepPx;
          if (c.blockedAt && c.blockedAt(nx, ny)) {
            /* by the pile and the way in shut: close enough, never circle it */
            if (a === 0 && d <= P.REACH) break;
            continue;
          }
          if (a !== 0) F.side = a > 0 ? 1 : -1;
          x = nx; y = ny; moved = true;
          F.goSteps = (F.goSteps || 0) + 1; F.pace = c.pace || 0;
          break;
        }
        if (!moved) {
          if (d <= P.REACH) { F.atPile = true; F.why = 'near'; }   /* close enough: wait here for the ask */
          else { skipIt(F, F.lootId, c.now); F.why = 'wall'; F.phase = 'back'; F.t0 = c.now; }
        }
      }
      if (F.phase === 'go') return { x, y };
    }
  }
  /* back: straight home at the same pace (the follow never minds walls) */
  const dx = c.px - x, dy = c.py - y, d = Math.hypot(dx, dy);
  if (d <= P.HOME || c.now - F.t0 > P.BACK_MS) { F.phase = null; F.lootId = null; return null; }
  const s = Math.min(c.stepPx, d - P.HOME + 1);
  return { x: x + dx / d * s, y: y + dy / d * s };
}

/* the vacuum (BroTown.jsx) holds its ask for the pile the pet runs to until
   the pet is there, so the pet touches what it fetches */
export function petFetchHolds(F, lootId) {
  return !!(F && F.phase === 'go' && F.lootId === lootId && !F.atPile);
}

/* v2.3.4388: a pet's place that is not a pair of numbers (NaN, undefined,
   Infinity).  The renderer draws any number, NaN included, so such a pet was
   simply gone from the screen; BroTown.jsx puts it back beside you. */
export function petPlaceBad(x, y) {
  return !Number.isFinite(x) || !Number.isFinite(y);
}

export function petFetchState() {
  /* why: the last reason a run ended early, or a pile was passed over (QA) */
  return { phase: null, lootId: null, zone: null, t0: 0, lookAt: 0, skip: new Map(), runs: 0, got: 0,
    why: null, atPile: false, stop: 0, touchAt: null };
}
