/* v2.3.6224: the worker rolls a critical hit. Its verdict can get here
   before a shot reaches the body or after the flash starts. Carry one
   small record from claim to landing to the renderer. Never start a
   second animation, and never hold a monster in an effect pool. */
const waiting = new WeakMap();
const MAX_WAIT = 450;
const MAX_CLAIMS = 8;

function expire(list, now) {
  while (list.length && now - list[0].at > MAX_WAIT) list.shift();
}

/* monster_hit names the monster and weapon but has no shot number.
   Keep claims in wire order for each weapon. Lingering bow ticks use
   the same wire message so they take a place but draw no contact. */
export function expectStrike(m, slot, now = Date.now()) {
  let list = waiting.get(m);
  if (!list) waiting.set(m, list = []);
  expire(list, now);
  if (list.length === MAX_CLAIMS) list.shift();
  const strike = { slot, at: now, crit: false };
  list.push(strike);
  return strike;
}

export function confirmStrike(m, hit, myId, now = Date.now()) {
  if (!myId || hit.attackerId !== myId || hit.monsterId !== m.id ||
      hit.ability || hit.thorns || hit.burst || hit.splash || hit.spark ||
      hit.collision || hit.dot || typeof hit.isCrit !== 'boolean') return;
  const list = waiting.get(m);
  if (!list) return;
  expire(list, now);
  const index = list.findIndex(s => s.slot === hit.slot);
  if (index < 0) return;
  const strike = list.splice(index, 1)[0];
  strike.crit = hit.isCrit;
  if (strike.crit && strike.ring && now - strike.ring.ts < strike.ring.duration) {
    markCritical(strike.ring);
  }
  if (m._paintedStrike === strike && m._paintedHit === m._hitAnimStart) {
    m._paintedCrit = strike.crit;
  }
}

/* A sweep can catch several bodies at different angles, even on the
   edge of its reach. Start each cut on the incoming side of that body.
   Keep the flash inside the drawn torso, including on short slimes. */
export function bladeContact(x, y, height, radius, angle, distance, reach, turn) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const near = Math.min(radius * .78, Math.max(radius * .32, distance - reach));
  const across = (turn || (dx < 0 ? 1 : -1)) * radius * .36;
  const lift = Math.max(0, height * .64);
  return {
    hitX: x - dx * near + dy * across,
    hitY: y - Math.max(-lift, Math.min(lift, dy * near + dx * across)),
  };
}

// v2.3.6224: the ring and flash share the worker's verdict. An expired
// ring stays gone and a critical never starts a second ring.
function markCritical(ring) {
  ring.color = '#f5c542';
  ring.maxR = 30;
  ring.duration = 250;
}

export function bladeRing(point, strike, localCrit, collisionColor, now = Date.now()) {
  const ring = { x: point.hitX, y: point.hitY, ts: now, color: collisionColor || '#fff',
    maxR: collisionColor ? 25 : 16, duration: 150 };
  if (strike) strike.ring = ring;
  if (strike ? strike.crit : localCrit) markCritical(ring);
  return ring;
}
