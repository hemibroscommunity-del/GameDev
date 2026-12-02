/* ═══ v2.3.6945: A CONTROLLER BUTTON STAYS PRESSED WHILE WHAT IT DOES IS ACTIVE (card OG part 25) ═══
 * The owner, about 06:35 UTC 2026-12-02, on their iPhone: "New beveled
 * buttons should stay depressed while active. ... Skateboarding button
 * depressed while skateboard active. Jump button depressed until jump cycle
 * is complete and awaits another button press. Etc."
 *
 * The owner's art of 2026-12-02 (v2.3.6941, OG part 21) has a PRESSED twin
 * (`-down`) for every face; until now it showed only while a thumb was on
 * the button (game.css [data-pressed]).  This is the ONE rule for when a face
 * shows it with no thumb on it: a control and the facts its button already
 * reads -> 'down' or 'up'.  The buttons hand their facts in; none decides on
 * its own (PAD_HOLDS is the whole list, one row a control):
 *
 *   jump     the jump's cycle: from the press, through the air (a second
 *            press there is the flip), to the landing's rest's end
 *            (jump.js JUMP_REST_MS), when a press can start a jump again
 *   skate    the skateboard ridden (ride.js isRiding)
 *   block    the shield up (the toggle: shieldToggle.js, S._shieldUp)
 *   charge   the sword's dash running (abilities.js S._bashDash, kind
 *            'sworddash', until its window ends)
 *   special  armed for the next attack (manual combat) or a bow's special
 *            queued for its line: the button's own 'ready' (SpecialButton)
 *   whirl    Whirlwind winding up (S._whirlWindup)
 *   bash     Shield Bash's dash running (S._bashDash, kind 'bash')
 *
 * Not here, and why: Attack is a hold (the thumb IS the press: [data-pressed]
 * already); Sprint has no face on the controller (the stick's rim sprints,
 * v2.3.6644); the weapon wells are a choice, worn by their lit ring.
 *
 * A button reads its facts on the poll it already runs and redraws only when
 * its key changes (drawOnChange, TRAPS §343): `held` is in that key.
 * Imports jump.js only (pure): node tests it (server/test/pad-held.test.mjs).
 */
import { jumpActive, JUMP_REST_MS } from './jump.js';

/* control -> the facts that hold its face down (any one of them) */
export const PAD_HOLDS = Object.freeze({
  jump: Object.freeze(['air', 'landing']),
  skate: Object.freeze(['riding']),
  block: Object.freeze(['shieldUp']),
  charge: Object.freeze(['dashing']),
  special: Object.freeze(['armed', 'queued']),
  whirl: Object.freeze(['windup']),
  bash: Object.freeze(['dashing']),
});

/** 'down' when what `control` does is active (any of its PAD_HOLDS facts
 *  is true in `facts`), else 'up'.  An unknown control, or a key off the
 *  object's prototype, is 'up'. */
export function padHeld(control, facts) {
  if (!Object.prototype.hasOwnProperty.call(PAD_HOLDS, control) || !facts) return 'up';
  const row = PAD_HOLDS[control];
  for (let i = 0; i < row.length; i++) if (facts[row[i]] === true) return 'down';
  return 'up';
}

/** The jump's facts: { air, landing } at `now`.  `air` your own jump in
 *  flight; `landing` the rest after it touched down (jump.js jumpRefusal's
 *  'landing'), so the face comes up exactly when a press may jump again. */
export function jumpFacts(S, now) {
  const t = typeof now === 'number' ? now : Date.now();
  const air = !!(S && S._jump) && jumpActive(S._jump, t);
  const landing = !air && !!(S && S._jumpLandAt) && t - S._jumpLandAt < JUMP_REST_MS;
  return { air, landing };
}

/** A dash's facts: { dashing } when S._bashDash of `kind` ('sworddash' for
 *  Charge, 'bash' for Shield Bash) runs at `now`. */
export function dashFacts(S, kind, now) {
  const d = S && S._bashDash;
  const t = typeof now === 'number' ? now : Date.now();
  return { dashing: !!d && d.kind === kind && !(typeof d.until === 'number' && t >= d.until) };
}
