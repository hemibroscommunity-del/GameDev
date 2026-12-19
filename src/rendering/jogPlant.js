/* v2.3.7169: the sound and the dust belong to the same boot strike.
   A turn, reversal, jump, climb or fresh jog can seek straight to any
   frame. Only count skipped contacts inside one continuous stride. */
export function jogPlant(display, contacts, dir, frame, count, backward, now, cycle, airborne) {
  const continuous = display._animPose === 'jog' && display._animDir === dir
    && display._stepBackward === backward && display._stepCount === count;
  const prev = continuous ? display._prevJogFrame : null;
  const landing = display._jogAir;
  display._jogAir = airborne;
  if (!airborne && !landing && prev === frame) return false;
  const gap = now - display._prevJogAt;
  display._stepBackward = backward;
  display._stepCount = count;
  display._prevJogFrame = frame;
  display._prevJogAt = now;
  // Jump landing has its own sound. Climbing has no ground contact.
  return !airborne && !landing && _jogPlantCrossed(contacts, prev, frame, count, backward, gap, cycle);
}

function _jogPlantCrossed(contacts, prev, cur, fc, backward, gapMs, cycMs) {
  if (prev === cur) return false;
  if (prev == null || !(fc > 0) || !(gapMs >= 0 && gapMs < cycMs)) return contacts.indexOf(cur) !== -1;
  const d = backward ? ((prev - cur) % fc + fc) % fc : ((cur - prev) % fc + fc) % fc;
  const step = backward ? -1 : 1;
  let f = prev;
  for (let k = 0; k < d; k++) {
    f = ((f + step) % fc + fc) % fc;
    if (contacts.indexOf(f) !== -1) return true;
  }
  return false;
}
