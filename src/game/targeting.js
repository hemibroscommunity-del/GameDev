import { swordNearest } from './swordStick.js';
/* ═══ v2.3.2242 / v2.3.2243: TARGETING — the perimeter, the lock, the switch ═══
 *
 * Owner: "Combat will rely on the auto targeting system. The contextual
 * button will say 'attack' on it to engage the enemy and begin the existing
 * targeting system (currently tap to lock on monster). ... Monsters will
 * have a circular perimeter around them for targeting zone. It'll be same
 * for all weapon types. If multiple monsters in same perimeter there will
 * be arrows above the dashboard on that right side beneath the right button
 * that allows you to switch targets. Otherwise the target stays locked on
 * the same monster."
 *
 * The lock itself is unchanged -- the same {type:'monster', id, ref} the
 * canvas tap writes, read by the swing sweep, the projectile aim, the shield
 * angle, the reticle and the renderer's facing.  What this module adds:
 *
 *   - CANDIDATES (v2.3.2243): every alive, tangible monster whose
 *     TARGET_PERIMETER_PX circle the player is standing inside, refreshed
 *     once per frame into S._targetCands (nearest first) so the arrows, the
 *     rings and the shield button all read one list.
 *   - ENGAGE (v2.3.2242): pressing Attack with no live lock locks the nearest
 *     candidate.  Nothing in range -> no lock, and the press still swings.
 *   - PERSISTENCE (v2.3.2243): a lock holds while its monster stays inside
 *     the perimeter x TARGET_HYST -- "otherwise the target stays locked on
 *     the same monster".  The hysteresis ring is what stops a target dancing
 *     on the edge from flickering in and out.  It drops on death, on leaving
 *     that ring, or on zone change (zoneTransitions already clears it).
 *   - SWITCH (v2.3.2243): with two or more candidates, cycleTarget steps
 *     through them in SCREEN-X order, so the left arrow always means "the
 *     one to the left of this one".
 *
 * Tap-to-lock is kept as the manual override (control-redesign.md §5.1); a
 * tapped lock outside the perimeter is left alone by the persistence rule
 * until it dies or the player walks further than the hysteresis ring.
 * NPC and player locks (a duel opponent) are never touched here -- those are
 * deliberate taps and mean something else.
 */
import { TARGET_PERIMETER_PX, TARGET_HYST, GS_OUTER_RADIUS, meleeRangeMult, monsterBodyOffsetY, monsterMeleeHitRadius, bossSizeK } from '@/data/index.js';   /* v2.3.6820: + the sword's reach (lockPick's near rule) */
import { lockPick, reachHas } from '@/game/lockPick.js';   /* v2.3.6820: the pick (card LOCK) */
import { sw, swHas } from '@/game/switches.js';   /* v2.3.6820: `?locknear=0` */
import { padOn } from '@/game/padSkin.js';
import { fineInput } from '@/game/deviceProfile.js';
import { touchFreeOn } from '@/game/tapJump.js';
import { bowReachPx, staffReachPx } from '@/data/rangedReach.js';
import { walkNow } from '@/game/stickZones.js';   /* v2.3.6820: the push, without a reader of S.stickX (stick-zones §8) */
import { isIntangible } from '@/data/monsterVariants.js';
import { isPlayerDead, pushDmgPopup } from '@/game/combatHelpers.js'; /* v2.3.2251: a corpse acquires nothing; v2.3.4361: + the dropped duel's word */
import { chosenNear, isLiveClone, isLiveFighter, clonePos } from '@/game/sparTargets.js'; /* v2.3.3267: your sparring clones, monsters to your weapons; v2.3.3268: and the players you chose to attack */
import { zoneHomes } from '@/data/zones.js';   /* v2.3.3499: the Wheel's far cull, which a lock may not outlive */
import { keepDuelLock } from '@/game/duelLock.js';   /* v2.3.3713: a player lock follows its peer; an arena match locks on sight */
import { tapLockOn, mcLockAllowed } from './manualCombat.js';   /* v2.3.4395: manual combat keeps no chosen lock; v2.3.5018: nor the held combat (tapLockOn) */
import { dropUnsettledDuel } from '@/game/duelPending.js';   /* v2.3.4361: an accept the worker never settled */
import { latchLocked, twoButtonsLive, latchPhase } from '@/game/latch.js';   /* v2.3.6551: + latchPhase (bodyFacesLock) */ import { facesLock } from '@/game/lockFace.js';   /* v2.3.6542: the two buttons' lock is the latch's (card CT PR 3) */
import { resetOn } from '@/game/resetOn.js';   /* v2.3.5206: the fight you picked ends at the zone door (card L) */
import { monsterById } from '@/networking/entityIndex.js';

function monPos(m) {
  const x = (typeof m.renderX === 'number' && isFinite(m.renderX)) ? m.renderX : m.x;
  const y = (typeof m.renderY === 'number' && isFinite(m.renderY)) ? m.renderY : m.y;
  if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return null;
  return { x: x, y: y };
}

function monLive(m) {
  return !!m && m.alive && !(typeof m.curHp === 'number' && m.curHp <= 0) && !isIntangible(m);
}

/* ═══ v2.3.2252: A BURROWED SNOWMAN IS STILL YOUR FIGHT ═══
 * Owner: "make the character keep his targeting on the snowman even during
 * burrow because you're still in active combat with him you just can't damage
 * him.  Makes it hard to use shield against him when auto targeting of the
 * monster drops."
 *
 * `monLive` is false while he is a snow pile (isIntangible), which is right for
 * ACQUIRING -- a mound you cannot hit must never steal the target off a live
 * monster standing next to it -- and wrong for KEEPING.  Dropping the target
 * mid-burrow points the shield away from the one thing that is about to hit
 * you, at exactly the moment the shield is the whole point.
 *
 * So the two questions are separated: `monLive` still answers "can this be
 * picked up", and this answers "is this still the thing I am fighting".  A
 * corpse fails both; a snow pile passes only this one, and only because it is
 * ALREADY the target -- the caller checks that. */
function monHoldable(m) {
  return !!m && m.alive && !(typeof m.curHp === 'number' && m.curHp <= 0);
}

/* ═══ v2.3.2261: A LOCK'S AIM DIES WITH THE LOCK ═══
 * monsterCombat writes S._aimAngle toward a held lock on every frame and sets
 * S._aiming with it, and NEITHER has a writer that ever clears it.  So dropping
 * the lock alone was not enough: the fire chain kept reading the residue and
 * kept shooting at the ghost -- measured at exactly -1.571 rad with the lock
 * already null and no monsters left in the zone.
 *
 * `_aimSrc` says who wrote the aim last.  If it was the LOCK, it goes with the
 * lock.  If it was the player's stick or the desktop mouse, it is left entirely
 * alone -- that IS the direction they asked for, and dropping it would bring
 * back the cardinal fallback from the other side.
 *
 * Called from every site that drops a monster lock. */
function clearLockAim(S) {
  if (!S || S._aimSrc !== 'lock') return;
  S._aimAngle = null;
  S._aiming = false;
  S._aimSrc = null;
}

/* ═══ v2.3.2261: A LOCK MUST STILL BE POINTING AT SOMETHING THAT IS HERE ═══
 *
 * Owner: "the monster somehow gets targeted twice (tap to lock AND auto target
 * active) I could see both lock circles at the same time.  It also forced me to
 * shoot a different direction (as if shooting an invisible monster) even when a
 * monster was close nearby."
 *
 * Both halves are one bug, and monHoldable above is where it lives: it reads
 * the monster OBJECT'S OWN FIELDS and nothing else.  An object that has left
 * S.monsters keeps `alive: true` and a positive `curHp` for as long as anything
 * holds a reference to it -- forever, because nothing mutates a monster the
 * zone has stopped tracking.  So:
 *
 *   - the tap branch of updateTargeting asks monHoldable, gets true, and
 *     RETURNS -- the lock is immortal, and because that return sits above the
 *     automatic rule the auto target can never take over either;
 *   - lockAimPoint keeps answering with the ghost's frozen position, so every
 *     shot flies at empty ground: "as if shooting an invisible monster";
 *   - and the reticle keeps drawing there, which with a live monster nearby is
 *     the "two lock circles at the same time".
 *
 * PRESENCE IS THE MISSING TEST, and it is cheap: S.monsters is the list the
 * renderer draws and the hit tests read, so "in that array" is the authoritative
 * definition of "still in this fight".
 *
 * IT RE-BINDS BEFORE IT DROPS, and that half matters more than the drop in the
 * zone the owner actually plays in.  Spoke-zone monsters arrive over the wire;
 * a snapshot that REPLACES the array hands back objects with the same ids and
 * different identities, and a lock holding the old object would be dropped on
 * every full sync even though the monster is standing right there.  So an id
 * match re-points the lock at the live object and the fight continues -- which
 * also repairs the position the aim and the dash read.  Only a lock whose id is
 * nowhere in the zone is a ghost, and that one is cleared.
 *
 * Returns true if the lock is (still, or again) valid; false if it is gone. */
function lockRefPresent(S) {
  const lt = monsterLock(S);
  if (!lt) return true;                       /* nothing locked: nothing to fix */
  const list = (S && S.monsters) || [];
  if (list.indexOf(lt.ref) >= 0) return true; /* same object, the common case */
  if (lt.id != null) {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      /* String() on both sides: monster ids are numbers in some spawn paths and
         strings over the wire, and a === between the two silently never matches
         -- which would turn every full sync into a dropped lock. */
      if (m && m.id != null && String(m.id) === String(lt.id)) { lt.ref = m; return true; }
    }
  }
  return false;
}

/* Every monster the player could engage right now, nearest first. */
export function targetCandidates(S, radiusPx) {
  const out = [];
  if (!S || !S.player || !S.monsters) return out;
  const P = S.player;
  const px = P.x, py = P.y;
  const R = radiusPx || perimeterPx(S);   /* v2.3.3595: the sword's is twice as wide */
  const R2 = R * R;
  const list = S.monsters;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!monLive(m)) continue;
    const mx = (typeof m.renderX === 'number' && isFinite(m.renderX)) ? m.renderX : m.x;
    const my = (typeof m.renderY === 'number' && isFinite(m.renderY)) ? m.renderY : m.y;
    if (typeof mx !== 'number' || typeof my !== 'number' || !isFinite(mx) || !isFinite(my)) continue;
    const dx = mx - px;
    if (dx > R || dx < -R) continue;
    const dy = my - py;
    if (dy > R || dy < -R) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 <= R2) out.push({ m: m, d2: d2, x: mx, y: my });
  }
  if (out.length > 1) out.sort((a, b) => a.d2 - b.d2);
  return out;
}

/* Is the current lock a MONSTER lock that the perimeter rule owns? */
/* v2.3.2542: exported for the whirlwind gate (game/abilities.js).  "Is a
   monster locked" is the canonical reading of "a fight is under way" for a
   melee player -- updateTargeting acquires it automatically inside the
   perimeter, re-points it across a kill, and drops it every frame the ref is
   dead or gone (lockRefPresent / monHoldable below) -- and a second copy of
   that test in another file would drift from this one. */
export function monsterLock(S) {
  const lt = S && S.lockedTarget;
  return (lt && lt.type === 'monster' && lt.ref) ? lt : null;
}

/* ═══ v2.3.3267: AND A LOCK THIS RULE MADE ON ONE OF YOUR CLONES ═══
 * The owner, after the first spar: "attacks need to hit the clone even when
 * you aren't locked on target".  To your weapons a sparring clone is a monster
 * now (game/sparTargets.js), so the sword's automatic target takes the nearest
 * one inside the perimeter as it takes the nearest monster -- the nearest of
 * the two -- and lets it go by the same rules: down (a knockout), past the
 * hysteresis ring, a nearer rival, a bow or staff drawn.  The lock is a
 * PLAYER lock ({type: 'player', spar: true}, the one a tap on a clone writes,
 * game/spar.js sparAim), because every road a hit on a player takes reads
 * that shape (monsterCombat's claim, projectiles.js, the lunge and the bash);
 * `src: 'auto'` is what says this rule owns it.  A clone you TAPPED is yours,
 * as a tapped monster is, until it goes down.
 * v2.3.3268: and a player you chose to attack in No man's land (a FOE,
 * sparTargets.js: the window's Attack), the same way -- the lock No man's
 * land's window writes ({type: 'player', nml: true}, nmlAsk.js nmlAim), with
 * `src: 'auto'`, so noteNoMansLand still lets it go the moment the fight is
 * no longer allowed, and a foe whose choice lapses goes like a dead monster. */
function fighterAutoLock(S) {
  const lt = S && S.lockedTarget;
  return (lt && lt.type === 'player' && (lt.spar || lt.nml) && lt.src === 'auto' && lt.ref) ? lt : null;
}
/* the auto rule's own lock: a monster's, a clone's or a foe's */
function autoLock(S) { return monsterLock(S) || fighterAutoLock(S); }
/* is the auto lock still a live target -- a monster's monHoldable, a clone
   up, a foe still chosen and up */
function autoHoldable(S, lt) {
  return lt.type === 'monster' ? monHoldable(lt.ref) : isLiveFighter(S, lt.id);
}
/* ...and inside the hysteresis ring (lockHolds' test, for either kind) */
function autoLockHolds(S, lt) {
  if (!lt || !autoHoldable(S, lt) || !S.player) return false;
  const p = lt.type === 'monster' ? monPos(lt.ref) : clonePos(lt.ref);
  if (!p) return false;
  const R = perimeterPx(S) * TARGET_HYST;   /* v2.3.3595 */
  const dx = p.x - S.player.x, dy = p.y - S.player.y;
  return dx * dx + dy * dy <= R * R;
}

/* Does the locked monster still count?  Inside the hysteresis ring and alive. */
// eslint-disable-next-line no-unused-vars -- lockHolds' test is the one autoLockHolds runs for either kind, and the note where the lock is cleared names it
function lockHolds(S) {
  const lt = monsterLock(S);
  if (!lt) return false;
  /* v2.3.2252: monHoldable, not monLive -- a burrowed snowman is intangible but
     is still the fight you are in, and this is the function that decides
     whether the target survives.  Acquisition still uses monLive, so the pile
     can never be PICKED UP as a new target. */
  if (!monHoldable(lt.ref)) return false;
  const p = monPos(lt.ref);
  if (!p || !S.player) return false;
  const R = perimeterPx(S) * TARGET_HYST;   /* v2.3.3595 */
  const dx = p.x - S.player.x, dy = p.y - S.player.y;
  return dx * dx + dy * dy <= R * R;
}

/* ═══ v2.3.2246: THE RANGE RULE OWNS ONLY THE LOCKS IT MADE ═══
 * §5.1 of the spec says a tapped lock "outside the perimeter is left alone by
 * the persistence rule", and the code did not do that: updateTargeting
 * cleared ANY monster lock outside the hysteresis ring, tapped or engaged.
 * So tap-to-lock silently stopped working past 275px -- and a bow plants at
 * 675px (up to 1350 with Longshot), so locking a distant monster and sniping
 * it, which worked before v2.3.2243, dropped the lock on the next frame.
 * That went unnoticed because the button still swung at air; with the button
 * hidden unless it can do something (v2.3.2246), tap-to-lock is now the only
 * way to engage anything beyond the perimeter, so the gap had to close.
 *
 * `viaPerimeter` is stamped by the two writers here (an Attack press and the
 * switch arrows) and by nothing else; a lock the canvas tap wrote has no such
 * mark, and keeps its old lifetime -- it ends when the monster dies (the
 * dead-lock clear in monsterCombat, which is separate and applies to every
 * lock), on zone change, or on another tap. */
function tapOwned(S) {
  const lt = monsterLock(S);
  return !!lt && lt.src === 'tap';
}

/* How much nearer a rival has to be before the auto target switches to it:
   v2.3.6820, game/lockPick.js's table (LOCK_PICK.FAR_STEP, the same 0.88),
   now only OUTSIDE the sword's reach; inside it a rival takes the lock after a
   short dwell on the clock (card LOCK).  The old note: "Pure 'nearest every
   frame' flip-flops between two monsters standing at near-equal distance, and
   every flip moves the reticle, the body facing, the shield angle and the next
   shot's aim -- a jitter the player reads as the game being unable to make up
   its mind. 12% is enough to need a real step." */
const _HELD = { key: null, d2: 0, inReach: false };
const _PUSH = { x: 0, y: 0 };
const _PICK_IN = { cands: null, held: null, push: null, px: 0, py: 0, now: 0, mem: null, near: true };
const _PICK_OUT = { take: null, why: 'none' };
/* v2.3.6820: inside the sword's reach?  The swing's own sum, to the body
   centre (the reticle's nearestInMeleeReach, effectsRenderer): GS_OUTER_RADIUS
   x meleeRangeMult + the monster's hit radius x a boss's size; a clone or a
   foe is a player's body (23 up, 24 round: the fodder's numbers, the
   reticle's defaults).  The lunge's 48 is lockPick's (reachHas). */
function candInReach(S, m, x, y, isPlayer) {
  const sword = GS_OUTER_RADIUS * meleeRangeMult(S.rpg);
  if (isPlayer || !m) return reachHas(S.player.x, S.player.y, x, y, 23, sword, 24);
  const arch = m.arch || m.archetype || m.type, mk = bossSizeK(m);
  return reachHas(S.player.x, S.player.y, x, y, (monsterBodyOffsetY(arch) || 23) * mk, sword, (monsterMeleeHitRadius(arch) || 24) * mk);
}

/* ═══ v2.3.2263: A TAP PICKS THE FIGHT; IT DOES NOT OWN IT FOREVER ═══
 * Owner: "the lock on targeting when attacking with melee isn't working the way
 * I want when other monsters are nearer than the one you're locked on to.  I
 * want the lock on system to go by the nearest monster for which one to target,
 * not just the one you've been fighting."
 *
 * The rule that produced that is directly above: a tap-owned lock RETURNS out
 * of updateTargeting before the automatic nearest rule can run, at any
 * distance, until the monster dies or you tap again.  So one tap early in a
 * fight pinned the target for the rest of it, and a slime standing on your feet
 * could not take it off a goblin across the clearing.
 *
 * TWO THINGS STOP THIS BEING A REVERT of the rule it narrows, because both are
 * live owner directives that a plain "always nearest" would break:
 *
 *   - A BOW OR STAFF TAP IS STILL ABSOLUTE.  v2.3.2251 made the tap the ONLY
 *     way a ranged weapon acquires anything, and v2.3.2246's snipe at 675px
 *     depends on the lock surviving far outside the 220px perimeter.  Nothing
 *     is stolen from a weapon whose automatic rule does not run at all --
 *     `autoAcquires` is the same classifier the rule below reads.
 *   - A TAP IS PINNED BRIEFLY.  "Tap a monster across the screen, then press
 *     Attack to lunge at it" is v2.3.2260's directive, and the press comes some
 *     hundreds of ms after the tap.  Without a pin, a slime already at your
 *     feet takes the lock in the very next FRAME and the lunge goes to the
 *     wrong monster -- the new rule would break the previous round's feature.
 *     TAP_PIN_MS covers thumb-to-thumb; after it, nearest wins.
 *
 * The steal itself reuses AUTO_SWITCH_MARGIN rather than inventing a second
 * threshold, so "meaningfully nearer" means one thing in this file.  A tapped
 * lock with NOTHING nearer is never touched here, which is what keeps a distant
 * tapped target alive while you close on it. */
/* v2.3.2513: TAP_PIN_MS (900) is retired with the steal it gated -- there is
   nothing left to pin a tap against.  Named here rather than deleted silently
   because the paragraph above explains a rule in terms of it, and the next
   reader needs to know the constant is gone on purpose. */
/* ═══ v2.3.2513: D3 -- A TAP IS ABSOLUTE, AND THE STEAL IS RETIRED ═══
 * Owner, asked to choose between the two directives above and the complaint
 * they produced: a tap lock is absolute until the monster dies or leaves the
 * 220px perimeter.  So the 900ms pin and the 12%-nearer steal are gone, and
 * what replaces them is a release rather than a theft: nothing TAKES your
 * target off you; the target can only LEAVE.
 *
 * Reconciling that with v2.3.2263's own directive ("go by the nearest monster,
 * not just the one you've been fighting") is the point of the release.  The
 * complaint that produced the steal was a tapped lock pinning the fight while
 * a slime stood on your feet -- and that is exactly the case where the tapped
 * monster has walked out of the fight.  Once it leaves, the automatic rule
 * takes over and the nearest monster is the target again, which is what the
 * owner asked for both times.
 *
 * THREE THINGS THE RELEASE MUST NOT BREAK, all of them shipped features with
 * their own scenarios, and all three are why this is not simply "drop a tap
 * lock outside 220px":
 *
 *   - A BOW OR STAFF TAP SNIPES AT 675px (v2.3.2246, up to 1350 with
 *     Longshot).  The tap is the ONLY lock those weapons get, so a perimeter
 *     release there would delete ranged targeting outright.  autoAcquires
 *     gates this the same way it gated the steal.
 *   - TAP A MONSTER ACROSS THE SCREEN, THEN WALK TO IT (v2.3.2285, mp-tapswing
 *     taps at 730px).  It was never inside the perimeter, so a bare distance
 *     test would drop the lock on the frame it was made.  Hence LATCHED: the
 *     release arms only once the monster has actually been inside the
 *     perimeter, i.e. once the fight has really started.
 *   - THE BOUNDARY MUST NOT CHATTER.  A monster pacing the edge would flip the
 *     lock on and off every few frames, so the release uses the hysteresis
 *     ring the rest of this file already uses -- in at 220, out at 275.
 */
function tapReleased(S) {
  const lt = monsterLock(S);
  if (!lt) return false;
  /* Ranged and magic: the tap is the whole targeting system.  Never released
     by range -- the 675px snipe depends on it. */
  if (!autoAcquires(S)) return false;
  const p = monPos(lt.ref);
  if (!p || !S.player) return false;
  const dx = p.x - S.player.x, dy = p.y - S.player.y;
  const d2 = dx * dx + dy * dy;
  const IN = perimeterPx(S);   /* v2.3.3595: the sword's ring, twice TARGET_PERIMETER_PX */
  if (d2 <= IN * IN) { lt.near = true; return false; }   /* the latch */
  if (!lt.near) return false;                            /* still on the way in */
  const OUT = IN * TARGET_HYST;
  return d2 > OUT * OUT;
}

/* ═══ v2.3.3499: NO LOCK ON A MONSTER ACROSS THE MAP ═══
 * The owner: "You can get stuck targeted to a monster way across the map."
 * Three ways it happened, all of them in the Wheel, which is one zone, so the
 * zone change that clears every lock never comes while you roam:
 *   - a bow or staff tap lock is never released by range (tapReleased: the
 *     675 px snipe needs it), so it lasted until the monster died, you tapped
 *     it again, or you tapped empty ground;
 *   - a sword's tap lock is released only once it has been inside the 220 px
 *     perimeter (the latch), so one tapped from afar and never closed on, or an
 *     auto lock the ATTACK press promoted to a tap with no latch (BroTown), was
 *     never released at all;
 *   - and past 2,400 px the worker stops telling this phone about a monster
 *     while the copy stays in S.monsters, alive where it was last seen: a
 *     frozen ghost the renderer no longer draws (FAR_MARGIN, entityRenderer),
 *     that your body still turned to face and your bow still aimed at.
 * So ANY monster lock -- tapped or automatic, every weapon -- goes ('far')
 * when the monster is past LOCK_FAR_PX (25% past the longest bow a Range
 * stat can make, 675 x 2.0), or when, in a zone that culls far monsters (one
 * with `homes`), it has been off the drawn circle for LOCK_UNDRAWN_MS: a
 * monster you cannot see is not your target.  Both are far outside every
 * shipped lock: a tap at 730 px walked to (mp-tapswing), a bow's 620 px snipe
 * (mp-target). */
export const LOCK_FAR_PX = 1700;
export const LOCK_UNDRAWN_MS = 1500;
const LOCK_DRAW_MARGIN = 400;   /* entityRenderer's FAR_MARGIN: the circle a monster is drawn in */
function lockTooFar(S, now) {
  const lt = monsterLock(S);
  if (!lt || !S.player) return false;
  const p = monPos(lt.ref);
  if (!p) return false;
  const dx = p.x - S.player.x, dy = p.y - S.player.y;
  if (dx * dx + dy * dy > LOCK_FAR_PX * LOCK_FAR_PX) return true;
  if (!(zoneHomes(S.currentZone) && S.camera && S._viewW > 0 && S._viewH > 0)) { lt.undrawnSince = 0; return false; }
  const cx = S.camera.x + S._viewW / 2, cy = S.camera.y + S._viewH / 2;
  const R = Math.hypot(S._viewW, S._viewH) / 2 + LOCK_DRAW_MARGIN;
  const ex = p.x - cx, ey = p.y - cy;
  if (ex * ex + ey * ey <= R * R) { lt.undrawnSince = 0; return false; }
  if (!lt.undrawnSince) { lt.undrawnSince = now; return false; }
  return now - lt.undrawnSince >= LOCK_UNDRAWN_MS;
}

/* Once per frame (monsterCombat's tick): refresh the candidate list, then
   ACQUIRE.  Cheap -- one pass over the zone's monsters. */
/* ═══ v2.3.2258: ONLY A BLADE FINDS ITS OWN TARGET ═══
   Owner: "For ONLY melee (sword) I want to keep the auto targeting behavior
   that exists now (also within proximity of monster attack button appears) ...
   For magic and ranged, I do not want the auto targeting behavior when you get
   in proximity of monsters.  You must tap on the monster for auto-targeting
   behavior to take effect."

   S.rpg.activeSlot is the classifier the rest of the game already branches on
   ('ranged' the bow, 'staff' the magic, anything else -- including a legacy
   unset slot -- melee), so this reads the same field entityRenderer,
   monsterCombat and the equip screen read.  Defaulting the unknown case to
   MELEE is deliberate: melee is the case that keeps the old behaviour, so a
   slot this function has not heard of degrades to what shipped rather than to
   a silently disarmed one. */
export function autoAcquires(S) {
  const slot = S && S.rpg && S.rpg.activeSlot;
  return !(slot === 'ranged' || slot === 'staff');
}

/* ═══ v2.3.3595: THE SWORD'S RING IS TWICE AS WIDE ═══
 * The owner: "I want the proximity for the melee ring where you can charge or
 * auto attack the monster to be twice as large (making it easier)."  With a
 * sword (the weapon that acquires by itself, autoAcquires) a monster is a
 * candidate -- its ground ring drawn, the attack button hot, the press's
 * lock, and so the dash that charges it -- from MELEE_PERIMETER_K x
 * TARGET_PERIMETER_PX, 440 world px, held out to that x TARGET_HYST (550).
 * The bow and the staff, whose tap is their targeting, keep the 220; so do
 * the shield's and the Special's "a fight is near" (they pass their radius),
 * and the worker's arrow blast, mirror-pinned to the 220. */
export const MELEE_PERIMETER_K = 2;
export function perimeterPx(S) {
  return autoAcquires(S) ? TARGET_PERIMETER_PX * MELEE_PERIMETER_K : TARGET_PERIMETER_PX;
}

/* ═══ v2.3.2285: ENGAGEMENT IS A MODE, NOT A MONSTER ═══
 *
 * Owner: "When you tap on a monster from a far distance with melee sword the
 * character does not attack when they arrive at the monster."
 *
 * MEASURED (mp-tapswing): tap a monster 730px away, walk all the way to a gap
 * of 4px, and the client never sends a single monster_damage. But the reason
 * is not only that the swing has no driver except a held thumb -- it is that
 * BY THE TIME YOU ARRIVE THE GAME HAS FORGOTTEN YOU CHOSE THIS FIGHT. The run
 * recorded the lock coming back on the SAME monster id with src flipped from
 * 'tap' to 'auto'.
 *
 * That flip was tapStealable doing its job (v2.3.2263, the owner's own "go by
 * the nearest monster" directive): 900ms after the tap, anything 12% nearer
 * takes the lock. Walk 730px across a spoke and you pass something. The lock
 * then returns to your target when it is nearest again -- but as an automatic
 * one, and engagedStance reads src === 'tap', so your expressed intent has
 * been quietly erased by walking past a slime.
 *
 * v2.3.2513 RETIRED THAT STEAL (D3), so the flip it describes can no longer
 * happen on the walk itself -- but this flag is not retired with it. A tapped
 * monster that walks out of the perimeter releases the lock now (tapReleased),
 * and the lock legitimately comes and goes on a long approach, so "the game
 * has forgotten you chose this fight" is still a state this file has to be
 * able to answer, and _engaged is still the answer.
 *
 * So intent cannot live on the lock: the lock is allowed to move, and should.
 * `_engaged` is the intent itself -- "I picked a fight" -- and it survives the
 * lock moving between monsters, which is exactly what the nearest-target rule
 * requires. It begins at a melee tap and ends when there is no monster lock at
 * all: walk away from everything, or kill what is there, and you are out of
 * combat. Nothing else needs to remember to clear it.
 *
 * MELEE ONLY. A bow or staff tap-lock is the ONLY lock those weapons get
 * (v2.3.2258), so an engagement flag there would auto-fire arrows from a
 * single tap forever. */
/* THE ENGAGEMENT REMEMBERS THE MONSTER, NOT THE LOCK. Two measured failures
   pushed it here. Keyed off "is anything locked" it died on the first empty
   frame; with a 1.5s grace it still died crossing 723px of open ground between
   monsters, because the lock legitimately comes and goes on a long walk and
   only a fresh TAP could set it again. So the flag is anchored to the monster
   the player actually picked: it lives while that monster is still in the
   zone, however far away it is and whatever the lock is currently pointing at,
   and it ends when the monster you chose is dead or gone. That is also the
   natural end of a fight -- kill it and you are out of combat until you pick
   another -- which keeps an idle player from swinging forever. */
const ENGAGE_GRACE_MS = 1500;
function _updateEngagement(S) {
  const lt = monsterLock(S);
  if (lt && lt.src === 'tap' && autoAcquires(S) && lt.id != null) {
    S._engagedId = String(lt.id);
  }
  if (!S._engagedId) { S._engaged = false; return; }
  /* Switching to a bow or staff ends it outright: a tap-lock is the only lock
     those weapons get, so an engagement there would auto-fire arrows. */
  if (!autoAcquires(S)) { S._engagedId = null; S._engaged = false; S._engagedGapAt = 0; return; }
  const list = (S && S.monsters) || [];
  let still = false;
  const hitM = monsterById(list, S._engagedId) || monsterById(list, Number(S._engagedId));
  if (hitM) {
    still = monHoldable(hitM);
  } else {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m && m.id != null && String(m.id) === S._engagedId) { still = monHoldable(m); break; }
    }
  }
  if (still) { S._engaged = true; S._engagedGapAt = 0; return; }
  /* Dead, or gone from the set -- which a delta tick can do for a frame, hence
     the grace before the fight is called over. A zone change ends it here too,
     because the id is simply not in the new zone's list. */
  const now = Date.now();
  if (!S._engagedGapAt) { S._engagedGapAt = now; return; }
  if (now - S._engagedGapAt > ENGAGE_GRACE_MS) {
    S._engaged = false; S._engagedId = null; S._engagedGapAt = 0;
  }
}

/* ═══ v2.3.5206: THE FIGHT YOU PICKED STAYS IN THE PLACE YOU LEFT (card L) ═══
   The check above ends it when its monster is not in the list, but only after
   ENGAGE_GRACE_MS: for a second and a half in the new place the fight with a
   monster left behind was still on.  The zone's door (resetOn.js) ends it as
   the check does, with the same three values.
   `?combatreset=0` leaves it to the check, as before. */
function endEngagement(S) {
  S._engaged = false;
  S._engagedId = null;
  S._engagedGapAt = 0;
}
resetOn('zone', endEngagement, 'combat');

/* v2.3.6542: the two buttons' lock (above): the latch's id, or none */
function latchLock(S) {
  const id = latchLocked(S) ? S._latchId : null;   /* v2.3.6548: a tap's lock or auto-attack's (card CT part 15) */
  const lt = autoLock(S);
  /* v2.3.6542: kept only once its ref is the LIVE monster of the list
     (lockRefPresent: a replaced one re-pointed by id, as mode 4's path does
     below the mode's return).  A whole list's replace (a zone_state) left the
     latch holding the old object: still "holdable", frozen where it was, and
     every swing (monsterCombat: the lock's ref is the aim) went that way --
     45 swings at a fishman 25 px off, 48 degrees wide, none landing (part 6's
     probe, mp-twobuttons 2c sideways) */
  if (lt && id != null && lt.type === 'monster' && String(lt.id) === String(id) && lockRefPresent(S) && monHoldable(lt.ref)) return;
  let m = null;
  if (id != null && Array.isArray(S.monsters)) {
    const fast = monsterById(S.monsters, id) || monsterById(S.monsters, String(id));
    if (fast && monHoldable(fast)) {
      m = fast;
    } else if (!fast) {
      for (let i = 0; i < S.monsters.length; i++) {
        const c = S.monsters[i];
        if (c && c.id != null && String(c.id) === String(id) && monHoldable(c)) { m = c; break; }
      }
    }
  }
  if (m) { S.lockedTarget = { type: 'monster', id: m.id, ref: m, src: 'auto', latch: true, at: Date.now() }; return; }
  if (lt) { S.lockedTarget = null; S._lockDroppedAt = Date.now(); S._lockDroppedWhy = 'latch'; clearLockAim(S); }
}

export function updateTargeting(S) {
  if (!S || !S.player) return;
  /* First, so every early return below still leaves the flag current. */
  _updateEngagement(S);
  /* v2.3.4361: a duel this phone accepted that the worker never settled is
     dropped once its clock runs out (duelPending.js: the phantom duel) --
     before the lock below follows it */
  if (dropUnsettledDuel(S, Date.now())) {
    try { pushDmgPopup(S, S.player.x, S.player.y - 30, 'Duel did not start', '#888'); } catch (e) { /* display-only */ }
  }
  /* v2.3.3713: before the rule below returns early on a player lock */
  /* ═══ v2.3.4395: MANUAL COMBAT KEEPS NO LOCK A PLAYER CHOSE ═══
     The owner: "Remove the tap to target system for now.  All combat types
     (melee, bow, staff) will no longer be able to tap and lock on monster",
     and of duels, "Yes duels lose tap lock."  The writers are guarded where
     they are (BroTown's taps and clicks), and this is the one place every
     lock passes each frame: with `?manual=1` only the rule's own automatic
     lock (`src: 'auto'`: the sword facing the nearest) is left standing. */
  /* v2.3.5018: and the held combat, the game's own again (manualCombat.js
     tapLockOn): only the old combat (`?manual=0`) keeps a chosen lock */
  if (!tapLockOn()) {
    if (S.lockedTarget && !mcLockAllowed(S.lockedTarget)) S.lockedTarget = null;
  } else keepDuelLock(S);
  /* v2.3.7198: skip 1,920-monster targetCandidates scan on bow/staff frames where
     autoAcquires(S) is false and S._targetCands is unconditionally cleared. */
  const _acq = autoAcquires(S);
  const _perim = perimeterPx(S);
  S._perimeterPx = _perim;   /* v2.3.3595: the ring the candidates were found in (effectsRenderer's fade) */
  let cands;
  if (_acq) {
    const monCands = targetCandidates(S, _perim);
    const sparCands = chosenNear(S, _perim);
    cands = sparCands.length ? monCands.concat(sparCands).sort((a, b) => a.d2 - b.d2) : monCands;
  } else {
    cands = [];
  }
  S._targetCands = cands;

  /* ═══ v2.3.2251: THE TARGET IS ALWAYS THE NEAREST, UNLESS YOU TAPPED ONE ═══
     Owner: "Change the auto targeting system to always be nearest enemy. Only
     way to pick target and lock it on is to tap on the monster."

     So this function stopped being a janitor that only ever CLEARED a lock and
     became the single writer of the automatic one.  Two kinds of lock now, and
     `src` says which: 'tap' is a deliberate pick and is left completely alone
     here, at any distance (that is what makes a bow snipe at 675px work, the
     v2.3.2246 regression); 'auto' is this rule's own and it re-points every
     frame at whatever is nearest.

     THE GUARDS THAT USED TO LIVE IN engageNearest LIVE HERE NOW, because this
     is where acquisition happens: a dead or dying player acquires nothing (a
     corpse aiming at a monster was a real bug the shield/lock clear in
     wsClient fixed), and a live NPC or player lock is a deliberate thing the
     monster rule must not stamp over. */
  const lt = S.lockedTarget;
  /* v2.3.3267: a clone you tapped (game/spar.js sparAim) lets go when it goes
     down, as a tapped monster's death does (the dead-lock clear in
     monsterCombat), and the rule below may take the next one */
  if (lt && lt.spar && lt.src !== 'auto' && !isLiveClone(S, lt.id)) {
    S.lockedTarget = null;
    S._lockDroppedAt = Date.now();
    S._lockDroppedWhy = 'dead';
    clearLockAim(S);
  } else if (lt && lt.ref && lt.type !== 'monster' && !fighterAutoLock(S)) return;   /* npc/player: not ours (v2.3.3267: but a clone's auto lock is; v2.3.3268: and a foe's) */
  /* ═══ v2.3.2504: EVERY LOCK CARRIES A START TIME, NOT JUST A TAPPED ONE ═══
     `at` existed only because tapStealable needed a pin clock, and it was
     stamped LAZILY inside that function -- which is reached only for melee
     (it returns early at `!autoAcquires`) and only on the tap-owned branch.
     So an AUTOMATIC lock -- the common case, the one you get by walking up to
     a slime -- had no `at` at all, and the lock-on chip could not tell a lock
     one frame old from one thirty seconds old.  That is why the chip could not
     flash when a target is first acquired (F1): there was no start to flash
     from, not a missing animation.

     Stamped HERE, before any branch below reads the lock, so it covers all
     four writers (the auto rule at the foot of this file and the three tap
     sites in BroTown.jsx) from ONE place rather than four that can each forget
     it -- the same reasoning the retired tapStealable's own comment gave for
     not stamping at the tap sites.  (That function's lazy stamp was left in
     place by v2.3.2504 as "lane H's to retire with the rest of it"; v2.3.2496
     did retire it, so this is now the ONLY writer of `at` besides the auto
     rule's own fresh object -- which is what that version was counting on.)

     A RE-POINT IS A NEW LOCK.  The auto rule allocates a fresh object whenever
     the monster changes (see the comment at its assignment), so a switch to a
     new monster arrives here with `at` unset and gets a fresh stamp -- which is
     what makes the chip flash again for the new target.  A lock that merely
     survives the frame keeps the stamp it already had. */
  if (S.lockedTarget && S.lockedTarget.at == null) S.lockedTarget.at = Date.now();
  /* v2.3.3267: a clone's auto lock points at the copy that is drawn (a peer's
     object can be replaced), or goes when the clone does (v2.3.3268: a foe's
     the same, when the choice lapses) */
  {
    const sl = fighterAutoLock(S);
    if (sl) {
      if (isLiveFighter(S, sl.id)) sl.ref = S.others[sl.id];
      else { S.lockedTarget = null; S._lockDroppedAt = Date.now(); S._lockDroppedWhy = 'dead'; clearLockAim(S); }
    }
  }
  /* v2.3.2261: before ANY branch below reads the lock -- including the tap
     branch, which returns early and is what made the ghost immortal -- make the
     lock point at a monster that is actually in this zone, or drop it.  See
     lockRefPresent. */
  if (!lockRefPresent(S)) {
    S.lockedTarget = null;
    S._lockDroppedAt = Date.now();
    S._lockDroppedWhy = 'gone';
    clearLockAim(S);
  }
  /* v2.3.3499: ...nor one across the map (lockTooFar) */
  if (lockTooFar(S, Date.now())) {
    S.lockedTarget = null;
    S._lockDroppedAt = Date.now();
    S._lockDroppedWhy = 'far';
    clearLockAim(S);
  }
  if (S._dying || S._zoneLoading || isPlayerDead(S)) {
    if (S.lockedTarget) { S.lockedTarget = null; S._lockDroppedAt = Date.now(); S._lockDroppedWhy = 'dead'; clearLockAim(S); }
    return;
  }
  /* ═══ v2.3.6542: THE TWO BUTTONS LOCK WHAT ATTACK LATCHED, AND NOTHING ELSE ═══
     The owner, 2026-11-23: "It will lock on target while combat is active."
     With `?manual=5` on a touch screen (card CT PR 3) the lock is the
     latch's: its monster while it is active (game/latch.js: Attack pressed
     with a monster in sight), none while it is idle -- no automatic nearest
     lock for any weapon, so a bow and a staff lock too, and their shots fly
     at it (combatHelpers rangedAimAngle: the lock first).  `src: 'auto'` so
     mcLockAllowed keeps it; `latch: true` says whose.  The latch's ends
     (game/latch.js latchCheck) are its range and its death, so nothing
     below judges it.  A player's lock (a duel's, a spar's) returned above,
     as in mode 4. */
  if (twoButtonsLive()) { latchLock(S); return; }

  /* A TAPPED lock survives until it dies or you tap again -- range never
     clears it.  (v2.3.2246 §7.9: the range rule owns only the locks it made,
     and now it makes them all except this one.) */
  if (tapOwned(S)) {
    if (!monHoldable(S.lockedTarget.ref)) {
      S.lockedTarget = null;
      S._lockDroppedAt = Date.now();
      S._lockDroppedWhy = 'dead';
      clearLockAim(S);
    } else if (!tapReleased(S)) {
      return;
    }
    /* else: fall through to the automatic rule below, which re-points at
       cands[0] -- or clears the lock if there is nothing in the perimeter at
       all, which is now a reachable and correct outcome: the monster you
       tapped has left the fight and nothing has replaced it.  Only reachable
       for MELEE (see tapReleased). */
  }

  /* ═══ v2.3.2258: ...AND A BOW DOES NOT ═══
     Below this line is the automatic rule, and with a ranged or magic weapon it
     does not run at all.  Reached only when the lock is NOT tap-owned (that
     case returned above and is untouched at any distance -- it is what makes a
     bow snipe work), so anything still held here is an 'auto' lock this rule
     made, most likely while a sword was equipped a moment ago.  Dropping it on
     the weapon swap is the honest move: it was acquired by a rule that no
     longer applies, and leaving it would let a player keep a free lock simply
     by drawing the bow after walking up. */
  if (!autoAcquires(S)) {
    const hlt = S.lockedTarget;
    if (hlt && hlt.type === 'monster' && hlt.hitLock) {
      const slotNow = (S.rpg && S.rpg.activeSlot) || 'melee';
      if (hlt.slot === slotNow && !isPlayerDead(S)) {
        let live = monsterById(S.monsters, hlt.id) || monsterById(S.monsters, String(hlt.id));
        if (!live && Array.isArray(S.monsters)) {
          for (let i = 0; i < S.monsters.length; i++) {
            const c = S.monsters[i];
            if (c && c.id != null && String(c.id) === String(hlt.id)) { live = c; break; }
          }
        }
        if (live && monHoldable(live)) {
          const lp = monPos(live);
          const reach = (slotNow === 'staff' ? staffReachPx(S.rpg) : bowReachPx(S.rpg)) * 1.35;
          const maxR = Math.max(reach, 540);
          if (lp && (lp.x - S.player.x) ** 2 + (lp.y - S.player.y) ** 2 <= maxR * maxR) {
            if (hlt.ref !== live) hlt.ref = live;
            return;
          }
        }
      }
    }
    if (autoLock(S)) {   /* v2.3.3267: a clone's auto lock too */
      S.lockedTarget = null;
      S._lockDroppedAt = Date.now();
      S._lockDroppedWhy = 'weapon';
      clearLockAim(S);
    }
    return;
  }

  /* Everything below is the AUTO target. */
  /* v2.3.3267: a monster's lock or a clone's -- the candidates hold both */
  const cur = autoLock(S);
  if (!cands.length) {
    /* THE HYSTERESIS SURVIVES THE REWRITE.  An empty candidate list means
       nothing is inside the 220px perimeter -- but the lock is held out to
       TARGET_HYST x that (275px), and dropping it at 220 is exactly the
       flicker the ring was added to stop: a monster pacing the boundary would
       lose and regain the target several times a second, and every flip moves
       the reticle, the facing, the shield angle and the next shot's aim.
       So the lock is only cleared once it fails lockHolds -- dead, or truly
       past the ring. */
    if (cur && !autoLockHolds(S, cur)) {
      S.lockedTarget = null;
      S._lockDroppedAt = Date.now();
      S._lockDroppedWhy = autoHoldable(S, cur) ? 'range' : 'dead';
      clearLockAim(S);
    }
    return;
  }
  /* v2.3.6820: THE PICK IS game/lockPick.js's (card LOCK; the owner, 2026-11-26:
     "it will lock on the wrong target.  I think it should go towards the
     nearest enemy or at least let you switch to nearest enemy").  Here: the
     candidates' reach, the held lock, the stick; there: who wears the lock.
     `?locknear=0` is today's rule whole (the 12% step at every distance). */
  const near = !sw('locknear');
  const P = S.player;
  if (near) for (let i = 0; i < cands.length; i++) cands[i].inReach = candInReach(S, cands[i].m, cands[i].x, cands[i].y, !!(cands[i].spar || cands[i].foe));
  let held = null;
  if (cur && autoLockHolds(S, cur)) {
    const p = cur.type === 'monster' ? monPos(cur.ref) : clonePos(cur.ref);
    if (p) {
      held = _HELD;
      held.key = cur.id != null ? cur.id : (cur.ref && cur.ref.id);
      const dx = p.x - P.x, dy = p.y - P.y;
      held.d2 = dx * dx + dy * dy;
      held.inReach = near && candInReach(S, cur.ref, p.x, p.y, cur.type !== 'monster');
    }
  }
  for (let i = 0; i < cands.length; i++) { const q = cands[i]; q.key = q.id != null ? q.id : q.m.id; }
  { const w = walkNow(); _PUSH.x = w.dx || 0; _PUSH.y = w.dy || 0; }   /* the walk is the push (stickZones.js walkNow: the stick, or the keys) */
  if (!S._lockPickMem) S._lockPickMem = { rival: null, since: 0, last: 0 };
  _PICK_IN.cands = cands; _PICK_IN.held = held; _PICK_IN.push = _PUSH;
  _PICK_IN.px = P.x; _PICK_IN.py = P.y; _PICK_IN.now = Date.now();
  _PICK_IN.mem = S._lockPickMem; _PICK_IN.near = near;
  let pick = null;
  if (S._engaged && S._engagedId && freeTouchActive()) {
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      if (c && !c.spar && !c.foe && c.m && String(c.m.id) === S._engagedId) {
        pick = _PICK_OUT;
        pick.take = c;
        pick.rule = 'engaged';
        break;
      }
    }
  }
  if (!pick) {
    if (swordNearest(S, _PICK_IN.now)) {
      pick = _PICK_OUT;
      pick.take = cands[0];
      pick.rule = 'sword';
    } else pick = lockPick(_PICK_IN, _PICK_OUT);
  }
  _PICK_IN.cands = null; _PICK_IN.held = null;   /* hold no frame's monsters past the frame */
  S._lockPickRule = pick.rule;   /* the QA probe (mp-locknear) and the census's word */
  if (!pick.take) return;
  const best = pick.take;
  /* Allocate only when the monster actually changes: this runs 60x a second
     and a fresh object every frame would churn the field every consumer of
     S.lockedTarget compares by reference. */
  if (!cur || cur.ref !== best.m) {
    /* v2.3.2504: `at` on the literal as well as on the guard above, so the
       stamp is the moment of acquisition rather than the top of the NEXT
       frame -- a ~16ms difference that mattered to nothing in the retired
       900ms tap pin (v2.3.2496) but is the zero point the chip's first-second
       flash lerps from. */
    S.lockedTarget = best.spar
      /* v2.3.3267: a clone, as a player lock (the shape a tap writes) */
      ? { type: 'player', id: best.id, ref: best.m, spar: true, src: 'auto', at: Date.now() }
      : best.foe
        /* v2.3.3268: a foe, as No man's land's lock (the window's shape) */
        ? { type: 'player', id: best.id, ref: best.m, nml: true, src: 'auto', at: Date.now() }
        : pick.rule === 'engaged'
          ? { type: 'monster', id: best.m.id, ref: best.m, src: 'auto', hitLock: true, slot: 'melee', at: Date.now() }
          : { type: 'monster', id: best.m.id, ref: best.m, src: 'auto', at: Date.now() };
  }
}

export function freeTouchActive() {
  return touchFreeOn(swHas('padskin') && padOn(sw('padskin'), fineInput()), fineInput(), twoButtonsLive());
}

/** Controllerless mobile touch: first hit with bow, staff, or sword locks
 *  that monster (and engages auto-attack for sword) until dead, out of range,
 *  or overridden by right-side directional aim. */
export function lockHitMonster(S, m, slot, force) {
  if (!S || !m || !monHoldable(m)) return false;
  if (!force && !freeTouchActive()) return false;
  if (S.lockedTarget && S.lockedTarget.type === 'player') return false;
  const useSlot = slot || (S.rpg && S.rpg.activeSlot) || 'melee';
  S.lockedTarget = { type: 'monster', id: m.id, ref: m, src: 'auto', hitLock: true, slot: useSlot, at: Date.now() };
  if (useSlot === 'melee') {
    S._engaged = true;
    S._engagedId = String(m.id);
    S._engagedGapAt = 0;
  }
  return true;
}

/** Clear controllerless hit-lock and sword auto-engagement when the player
 *  overrides aim direction on the right side of the screen. */
export function clearHitLock(S) {
  if (!S) return;
  if (S.lockedTarget && S.lockedTarget.hitLock) {
    S.lockedTarget = null;
    S._lockDroppedAt = Date.now();
    S._lockDroppedWhy = 'gone';
    clearLockAim(S);
  }
  if (S._engaged || S._engagedId) endEngagement(S);
}

/* ═══ v2.3.2251: WHAT WENT, AND WHY ═══
 * engageNearest / heldMonster / hasCandidate / candidatesByX / cycleTarget are
 * gone.  Every one of them existed to serve the two-step press (v2.3.2246:
 * press once to engage, again to attack) or the switch arrows (v2.3.2243), and
 * the owner replaced both: "always be nearest enemy", "only way to pick target
 * and lock it on is to tap on the monster".  With acquisition automatic there
 * is nothing for a press to engage and nothing for an arrow to cycle, so the
 * button is a plain attack button again and the arrows are deleted rather than
 * left pointing at a system that no longer steps.
 *
 * `targetCandidates` stays -- the perimeter still decides who is in play, and
 * both the auto rule above and the on-screen marks read it. */

/* Is the current monster lock one the player picked by tapping? */
export function isTapLock(S) {
  return tapOwned(S);
}

/* ═══ v2.3.2251: "AM I DELIBERATELY FIGHTING THIS?" ═══
 * Before this, a monster lock existed only because the player had ASKED for
 * one -- an Attack press or a tap -- so a bare `S.lockedTarget` was a fair
 * proxy for intent, and half a dozen sites used it that way: the backpedal,
 * the locked facing, the aim write, the lock beam, the dodge context, and
 * (the dangerous one) the harvest button's priority rule.
 *
 * Automatic acquisition breaks that proxy completely.  A lock is now present
 * whenever ANY monster is within the perimeter, whether or not the player has
 * so much as looked at it -- so those sites would read "in combat" while you
 * are standing at a tree with a slime wandering past, and the harvest button
 * in particular would never appear again.
 *
 * This is the replacement, and it is deliberately narrow: you are fighting if
 * your thumb is on the attack button, or if you picked this target yourself.
 * Sites that genuinely mean "point at the current target" (shieldAimAngle,
 * lockAimPoint, the melee base angle, projectiles) keep reading the bare lock
 * -- they want the target, not the intent. */
export function engagedStance(S) {
  if (!S) return false;
  if (S.autoAttack) return true;
  const lt = monsterLock(S);
  return !!lt && (lt.src === 'tap' || lt.hitLock === true);
}

/** v2.3.6551 (card CT part 18): does the body face its lock?  engagedStance
 *  in modes 1 to 4; in mode 5 also a latched monster lock, whose src is
 *  'auto' (game/lockFace.js says why).  The three facing sites ask this. */
export function bodyFacesLock(S) {
  return facesLock(engagedStance(S), twoButtonsLive(), latchPhase(S), S && S.lockedTarget);
}
