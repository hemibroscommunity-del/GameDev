/* ═══ COMBAT HELPERS — build progression, peer damage smoothing, shield arc, lifesteal ═══ */
/* v2.3.765: moved verbatim from src/ui/BroTown.jsx lines 139-406 as the first
   behavior-frozen extraction of the rebuild-in-place plan (docs/REBUILD-PLAN.md).
   No logic changes; all version-tag comments preserved. The only edit is the
   explicit imports below — in BroTown.jsx these three symbols resolved via the
   module-level DATA destructure / Object.assign(globalThis, DATA); an extracted
   module must never rely on those globals because it evaluates before BroTown's
   globalThis assignments run. The defensive typeof guards in the code are kept
   verbatim. window._gameState / window._setLevelUpMsg stay as runtime lookups
   by design (they are wired up inside the BroTown component each render). */
import { xpRequired, recalcDerived, BT_AUDIO, BLOCK_ARC_HALF, monsterBodyOffsetY, monsterTorsoY, bossSizeK /* v2.3.3556 */ } from '@/data/index.js';   /* v2.3.2845: + the torso a shot is aimed at, and the size it is drawn */
import { localSkull, hitMaterialOf, hitFxTintOf, isRemnantSkull } from '@/data/monsterVariants.js'; /* v2.3.2200: hit-feedback material table; v2.3.2233: remnant guard; v2.3.2844: goo in the drawn colour */
import { propMaterial, propSwingContact } from '@/data/worldProps.js';   /* v2.3.2730: what a prop is made of, and where a swing meets one */
import { strikeWheelObject } from '@/game/wheelBreak.js';   /* v2.3.2995: the Wheel's objects take hits, break, and are mended */
import { rollMonsterShard } from '@/data/shards.js';   /* v2.3.2233 */
import { prog3Live } from '@/data/prog3.js';          /* v2.3.2615: is the T1 track still load-bearing for this character? */
import { isWheelSwimming, swimNote, SWIM_NOTE, SWIM_NOTE_COLOR } from '@/game/wheelSwim.js';   /* v2.3.3003: no fighting while you swim */
import { jumpAirborne } from '@/game/jump.js';   /* v2.3.3017: nor in the air */
import { playerGroundDy } from '@/rendering/systems/entityRenderer.js';   /* v2.3.3105: a swing meets a prop at the swinger's boots */
import { isDazed, isStaggered, isFrozen } from '@/game/elemHits.js';   /* v2.3.3014: nor while a rock monster has you dazed; v2.3.3264: nor while a parry has you staggered */
import { cue } from '@/game/eventSounds.js';   /* v2.3.3462: a refusal is heard (the owner's "denied" tick) */
import { climbRefused } from '@/game/climbActions.js';   /* v2.3.3994: nor on the vines */
import { MONSTER_MATTER } from './monsterMatter.js';
import { startImpact, echoImpact } from './impactFeel.js';
import { noteBlow } from '@/game/deathBlow.js';   /* v2.3.3985: your own blow at its contact, for the monster's own death */
import { resetOn } from '@/game/resetOn.js';   /* v2.3.5206: what a fight left on the place you leave goes at the zone door (card L) */
import { act } from '@/game/actions.js';   /* v2.3.5187: the page's requests leave through the action door (card K PR 7) */

/* ═══ v2.3.1979: WHERE A LOCKED TARGET ACTUALLY IS, FOR AIMING ═══
   Owner: "Tap to lock on enemy sometimes does not hit the target.  I was
   locked on to a blue slime shooting with bow and the arrows were on a flight
   path that wasn't targeted at its center and flew beside it without damaging
   it."

   Measured (tools/qa/mp/mp-lockaim.mjs, before the fix): a locked bow shot's
   flight line passed 9.4, 11.2, 17.1, 17.1 and 32.0 px to the SIDE of the
   slime's hit centre on five headings, against a 27 px body.  Four connected
   anyway; the 32 px one drew no blood.  That is exactly what "sometimes does
   not hit" feels like from the inside -- the aim is wrong every single time
   and the body is just big enough to absorb most of it.

   Two separate errors put it there, and both are about aiming at a DIFFERENT
   point than the hit-test measures from:

   1. THE ORIGIN.  Every aim site computed atan2(target - PLAYER), but a bow
      arrow does not launch from the player -- projectiles.js nocks it at the
      teal bow grip (v2.3.937) and freezes that offset at release, so the
      flight line is the aim line shifted sideways by 20-44 px.  Parallel
      lines never meet: the arrow arrived beside the slime by exactly the
      perpendicular share of the grip offset, at every range.  Aim has to
      start where the arrow starts.

   2. THE TARGET POINT.  The aim read m.x / m.y (the logic position) while
      the hit-test reads m.renderX / m.renderY (v2.3.1111, because server
      monsters draw ~4 frames behind their logic position).  On a walking
      monster the aim led the hitbox.  Same scenario, with the two positions
      pulled 26 px apart by hand: 38.6 px of miss and no damage at all.

   And a landmine found while measuring: the old sites wrote
   `(lt.x || 0)` / `(monsterBodyY(lt) || 0)`.  A monster whose position had
   gone NaN therefore aimed at 0 -- the WORLD ORIGIN -- and the whole volley
   flew off toward the top-left corner of the map at a constant bearing.
   Returning null here says "no usable lock" so callers fall back to the
   facing, instead of confidently shooting at nothing. */
/* ═══ v2.3.2307: ONE LADDER FOR "WHERE WILL THIS SHOT GO" ═══
 * The bow's firing direction was a five-branch chain written out at the fire
 * site. The owner now wants an ARROW on the right control showing where the
 * shot will go -- and an arrow that re-derives that chain would be right the
 * day it ships and wrong the next time someone edits one of the five branches.
 *
 * That is not hypothetical: v2.3.2254-2262 is exactly this failure. Four
 * separate mechanisms fed one 4-way fallback, and shots went due EAST while
 * every individual piece looked correct. TRAPS #44 and mp-aimpath exist
 * because of it.
 *
 * So the ladder lives here, the fire site calls it, and the HUD arrow calls
 * it. `src` is returned for the QA probe: a test that can only see the ANGLE
 * cannot tell "the lock" from "the last drag that happened to agree with it".
 *
 * NOT shared with the SPECIAL's ladder (playerActions.js), which is genuinely
 * different -- four branches floored at zero with the lock applied after, from
 * a different origin. Merging them would be a behaviour change wearing a
 * refactor's clothes. */
/* ═══ v2.3.2543: ...AND ONE ANSWER FOR "WHERE DOES IT COME FROM" ═══
 * The ladder above settles the shot's DIRECTION from an origin it is handed.
 * This settles that origin, for the same reason and after the same bug.
 *
 * OWNER, after playing the merged bow rework: sometimes the sight line is
 * visibly on a monster and the bow will not fire, and sometimes it is visibly
 * off one and fires anyway.  Wrong in BOTH directions is never a radius that
 * needs a nudge -- a circle a few px too small misses on the edges and never
 * fires early.  It is two pieces of code disagreeing about the same line.
 *
 * THEY DISAGREED ABOUT THE ORIGIN, AND ONLY ABOUT THE ORIGIN.  effectsRenderer
 * publishes the bow grip twice on adjacent lines: `_bowGripX/Y`, the absolute
 * world point, and `_bowGripDX/DY`, the same point as an offset from the
 * player.  The drawn beam read the OFFSET and tracked the player live; the fire
 * gate and the shot site read the ABSOLUTE.  Both are written inside
 * `_updateBowShot`, which returns early unless `S._bowShowing` -- true only for
 * the 360 ms of BOW_SHOT_MS after a shot (and a held block).  So between
 * volleys the absolute pair stops being rewritten and FREEZES at the world
 * point of the last shot, while the offset pair keeps tracking.
 *
 * The gap is then exactly how far the player has walked since they last fired,
 * with no bound on it, which is why the same build does both things:
 *   - walk sideways and re-point at a monster -> the drawn line is on him, the
 *     stale ray is parallel and offset, nothing fires;
 *   - keep the old heading -> the drawn line clears him, the stale ray still
 *     crosses him, and an arrow goes out at a line nobody was shown.
 * Measured at 140 px of divergence for a 140 px step, with the two rays held
 * parallel by construction so the origin is the only variable: mp-bowgate.
 *
 * WHY A HELPER RATHER THAN COPYING THE OFFSET EXPRESSION TO THE GATE.  Three
 * call sites need this point -- the gate, the shot that follows it, and the
 * line that promises both -- and the whole value of the sight line is that it
 * cannot disagree with the shot.  A third inline copy of `player + delta` is
 * the same shape of trap the note above this one was written about, one layer
 * down: right the day it ships, wrong the next time the grip moves.
 *
 * The fallback is the player's own position, which is what every one of these
 * sites already fell back to before the grip has ever been published (a bow
 * that has not fired yet, or art that never loaded). */
export function bowGripPoint(S) {
  if (!S || !S.player) return null;
  var px = S.player.x, py = S.player.y;
  if (typeof px !== 'number' || typeof py !== 'number' || !isFinite(px) || !isFinite(py)) return null;
  var dx = S._bowGripDX, dy = S._bowGripDY;
  if (typeof dx === 'number' && typeof dy === 'number' && isFinite(dx) && isFinite(dy)) {
    return { x: px + dx, y: py + dy };
  }
  return { x: px, y: py };
}

/* ═══ v2.3.3206: A SHOT'S GROUND IS UNDER ITS SHOOTER'S BOOTS ═══
 * Owner: "Make the bow able to shoot at any props including buildings".
 *
 * A shot is drawn from the shooter's POSITION -- the body's centre (v2.3.2748),
 * the bow's grip 20-33 px above that -- and a prop's footprint is on the
 * ground, under the boots, playerGroundDy (52 px) below the centre.  The arrow
 * sim used to take the centre for the ground, which left its track 52 px north
 * of the boots: standing at a building's front the centre is already INSIDE its
 * footprint, and a box a shot starts inside is one it flies out of
 * (sweepBlockPoint), so an arrow went through the Town Hall point blank; and a
 * level shot at a tree's trunk or a lamp post ran 52 px behind it.  Walking
 * (v2.3.2748), the swing (v2.3.3105), the water, the doors and the prints all
 * ask the ground at the boots already.
 *
 * So every shot the game fires carries `_gdy`, this drop, and projectiles.js
 * takes it off the drawn point to find the ground under it; the bow's sight
 * (firstSightHit's `ground`) casts from the same boots.  A shot WITHOUT `_gdy`
 * (a scenario's hand-made arrow) keeps the old meaning, drawn point minus the
 * grip offset, so the scenarios built on that geometry still mean what they
 * say. */
export function shotGroundDy(S) {
  var P = S && S.player;
  if (!P || !Number.isFinite(P.x) || !Number.isFinite(P.y)) return 0;
  var d = playerGroundDy(S.currentZone, P.x, P.y);
  return Number.isFinite(d) ? d : 0;
}

/* ═══ v2.3.3206: ...AND A HIT ON A PROP IS SHOWN ON THE PROP ═══
 * Judged at the boots, an arrow flies ~80 px over the ground it is tracking --
 * shoulder height -- and a bench is 46 px tall, a barrel 61: drawn where it
 * flew, the arrow would stand in the air above what it hit.  So the point a hit
 * is SHOWN at (the arrow left in it, the chips, the burn) is lifted
 * `flightH` above the contact, but never more than PROP_HIT_SHARE of the
 * prop's picture: a building, a tree or a lamp post takes it where it flew; a
 * low thing takes it in its upper part.  `box.h` is the picture's height in
 * game px (the Wheel's footprints carry it, wheelObjects.js); a box without
 * one (the farm's, the old zones') shows it where it flew. */
var PROP_HIT_SHARE = 0.7;
export function propHitHeight(box, flightH) {
  if (!Number.isFinite(flightH)) return 0;
  var ph = box && Number.isFinite(box.h) && box.h > 0 ? box.h : 0;
  return ph && flightH > 0 ? Math.min(flightH, ph * PROP_HIT_SHARE) : flightH;
}

export function rangedAimAngle(S, originX, originY) {
  /* v2.3.6659: an active right-half thumb hold/drag always overrides lock-on aim. */
  if (S && S._aiming && S._aimSrc === 'stick' && S._aimAngle != null) return { ang: S._aimAngle, src: 'aiming' };
  /* v2.3.2845: at the torso, not the hitbox centre -- see lockShotPoint */
  var lockPt = lockShotPoint(S && S.lockedTarget && S.lockedTarget.ref, S && S.currentZone);
  if (lockPt) {
    return { ang: Math.atan2(lockPt.y - originY, lockPt.x - originX), src: 'lock' };
  }
  /* A thumb steering RIGHT NOW beats any remembered heading. It is the stale
     read of _aimAngle that was wrong at v2.3.2262, not the fresh one. */
  if (S && S._aiming && S._aimAngle != null) return { ang: S._aimAngle, src: 'aiming' };
  if (S && S._lastAimAngle != null) return { ang: S._lastAimAngle, src: 'last' };
  if (S && typeof S._facingAngle === 'number') return { ang: S._facingAngle, src: 'facing' };
  var fd = (S && S._facing) || 'down';
  return {
    ang: fd === 'right' ? 0 : fd === 'up' ? -Math.PI / 2 : fd === 'left' ? Math.PI : Math.PI / 2,
    src: 'facing4',
  };
}

/* ═══ v2.3.2473: HOW LONG A QUEUED BOW SPECIAL WAITS FOR A LINE ═══
 * The bow only looses when its line of sight is on something (monsterCombat's
 * sight gate), so a special pressed while the line is empty is REMEMBERED
 * rather than thrown away -- it goes out on the first frame the line lands.
 * It cannot wait forever: a request made while the player was pointing at
 * nothing, fired half a minute later at whatever wandered past, is a special
 * they did not ask for and cannot predict.  Two and a half seconds is longer
 * than a sweep of the thumb and shorter than a change of mind.
 * Lives here because both ends of the queue need it -- playerActions sets it,
 * monsterCombat consumes it -- and a second copy would drift.
 */
export var BOW_SPECIAL_QUEUE_MS = 2500;

export function lockAimPoint(t) {
  if (!t) return null;
  var x = (typeof t.renderX === 'number' && isFinite(t.renderX)) ? t.renderX : t.x;
  var y = (typeof t.renderY === 'number' && isFinite(t.renderY)) ? t.renderY : t.y;
  if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return null;
  /* Same body-centre offset the projectile hit-test applies (0 for NPCs and
     anything without an archetype, i.e. aim at the feet as before). */
  /* v2.3.3556: x a dungeon boss's size (1 for anything else) */
  return { x: x, y: y - (monsterBodyOffsetY(t.archetype || t.type) || 0) * bossSizeK(t) };
}

/* ═══ v2.3.2845: A RANGED SHOT IS AIMED AT THE TORSO ═══
 * Owner: "The arrows are grouping around the skeleton's knee. Center it on the
 * torso."  Shots land round where they are aimed (projectiles _pickLanding keeps
 * a landing within a few degrees of the shot's own line), and a locked shot was
 * aimed at lockAimPoint -- the centre of the HIT circle, which on the tall
 * figures is their knees or thighs (monsterTorsoY has the measurements).  So
 * the shot now flies at the drawn torso and lands round it, and the monster it
 * was aimed at tests a circle of the same radius centred there
 * (projectiles _projCentreLift): the room a shot has to hit is what it was,
 * round the point it is aimed at.  Everything else still tests the circle
 * where it always was.
 *
 * FOR RANGED SHOTS ONLY.  lockAimPoint keeps its other readers -- the body
 * facing a lock drives (monsterCombat), the dodge and the shield arc -- on the
 * hitbox centre: pointing those at a skeleton's chest would turn a player to
 * face UP at one standing beside them.  The readers here are the three that
 * must agree with each other: the bow's sight gate and drawn sight line
 * (rangedAimAngle), the flight line of every locked arrow and bolt
 * (projectiles), and the specials (playerActions).
 *
 * The torso is scaled by the size the figure is drawn at, zonePlayerScale at
 * its feet: 1 everywhere except where a zone draws things smaller (the World
 * View, and v2.3.2745's Wind Dunes depth preview, where a skeleton on the
 * horizon is drawn at 0.42 and its chest is 42 px up, not 100). */
export function monsterDrawScale(m, zoneId) {
  if (!m) return 1;
  /* v2.3.3556: ...times a dungeon boss's own size (data/gameSystems.js
     bossSizeK, 1 for any other monster) -- the scale it is drawn at */
  /* v2.3.4862: the zone's own draw scale (zonePlayerScale) is gone with the
     old map's World View and dunes -- 1 in every live zone.  `zoneId` stays
     in the signature for its callers. */
  void zoneId;
  return bossSizeK(m);
}
export function torsoLift(m, zoneId) {
  if (!m) return 0;
  var lift = monsterTorsoY(m.archetype || m.type) || 0;
  return lift ? lift * monsterDrawScale(m, zoneId) : 0;
}
export function lockShotPoint(t, zoneId) {
  var p = lockAimPoint(t);   /* the same checks: a usable, rendered position */
  if (!p) return null;
  var feetY = p.y + (monsterBodyOffsetY(t.archetype || t.type) || 0) * bossSizeK(t);   /* v2.3.3556: lockAimPoint's own lift, back to the feet */
  return { x: p.x, y: feetY - torsoLift(t, zoneId) };
}

/* Use-trained Tier-1 stat progression (GDD §1.1, §1.2, §1.4).
   Per-level budget = 5 T1 points; threshold per +1 stat = xpRequired/5.
   No per-stat ceiling in this prototype — the lifetime cap is the total
   T1 budget (5/level × 99 earned levels = 495 points, GDD §1.4), so a
   locked-pure build can reach ~495 in one stat and clear the §4.1
   tier-20 gate at stat 200.  Diverges from the GDD §1.4 99-per-stat
   ceiling intentionally; reconciliation is a deferred follow-up.

   Two-phase model:
   1. Each combat action increments `_buildUse[stat]` by an action-
      magnitude weight (damage dealt, damage taken, stamina spent, mana
      spent).  No stat XP is granted yet.
   2. On monster kill, `distributeKillXpToBuild` divides `killXp`
      proportionally across stats by their share of `_buildUse`, then
      resets the tally so the next encounter starts clean.
   Net result: total stat XP per kill = monster XP exactly, distributed
   by relative usage frequency — matches the user's request and GDD
   invariant. */

/* v2.3.153: relabel the T1 stats to the weapon-class names the user
   talks about (Power -> Melee, Agility -> Archery, Mind -> Magic).
   Vitality / Endurance keep their existing names since they don't
   correspond to a weapon. Used by both the dmgNumbers floater
   (pushStatIncreaseNotice) and the LEVEL UP banner (levelUpMsg). */
/* v2.3.1311 (owner canonical taxonomy): the six combat parents are
   Melee / Bow / Magic / Vitality / Defense / STAMINA — this map used
   to say 'Archery' (vs 'Bow' everywhere else) and 'Endurance' (the
   parent's canonical NAME is Stamina; only the storage key stays
   'endurance').  Floaters/banners now match the Hero menu. */
var BUILD_LABELS = {
  power: 'Melee', vitality: 'Vitality', endurance: 'Stamina',
  agility: 'Bow', mind: 'Magic',
};
/* Icon for each stat's level-up banner. Combat falls through to
   '/icons/popups/xp.webp' in the banner render itself. */
var BUILD_ICONS = {
  power:     '/icons/popups/sword.webp',
  vitality:  '/icons/popups/heart.webp',
  endurance: '/icons/ui/bar-stam.webp',
  agility:   '/icons/popups/arrow.webp',
  mind:      '/icons/popups/spell.webp',
};

/* ─── Peer damage-number smoothing (spec: smooth-peer-damage-numbers.md) ───
   Other players' hits arrive coalesced when the watcher's socket / main
   thread hitches: several server ticks deliver in one JS turn, so a burst
   of floaters all get a near-identical ts and the anti-overlap stacker
   lays them out as a vertical column ("all at once").  These give *incoming
   peer* numbers a tiny playback buffer (the same idea as the remote-position
   interpolation buffer) so a burst drips out at a live cadence.  The local
   player's own numbers stay immediate -- only attackerId !== myId entries
   enqueue, so self-feedback keeps zero latency. */
var PEER_DMG_MIN_SPACING_MS = 80;   /* min gap between released peer numbers per source (~live attack cadence) */
var PEER_DMG_MAX_HOLD_MS    = 600;  /* force-release a queued number after this; bounds lag (<= 1200ms float TTL) */
var PEER_DMG_QUEUE_CAP      = 12;   /* per-source queue cap; collapse oldest beyond this */

/* Stable per-source key: monsterId when the server zone gives us one, else a
   coarse position bucket for client-local monster_dmg_at (carries only x,y). */
function peerDmgKey(monsterId, x, y) {
  if (monsterId !== null && monsterId !== undefined) return 'm:' + monsterId;
  return 'p:' + Math.round((x || 0) / 24) + ':' + Math.round((y || 0) / 24);
}

function enqueuePeerDamage(S, key, floater) {
  if (!S._peerDmgQueue) S._peerDmgQueue = {};
  var q = (S._peerDmgQueue[key] = S._peerDmgQueue[key] || []);
  floater.recvTs = Date.now();
  q.push(floater);
  /* Bound growth: collapse the oldest if one source's queue runs away
     (sustained arrival rate > release rate). */
  if (q.length > PEER_DMG_QUEUE_CAP) q.splice(0, q.length - PEER_DMG_QUEUE_CAP);
}

/* Drain -- called once per frame from the main loop.  Releases at most one
   queued number per source per frame, spaced by MIN_SPACING, force-flushing
   any head past MAX_HOLD so heavy DPS can't build an ever-growing backlog. */
function releasePeerDamage(S, now) {
  /* ═══ v2.3.2232: PRIME THE ZONE STAMP BEFORE THE EMPTY-QUEUE BAILOUT ═══
     This zone check used to sit BELOW `if (!Q) return`, and _peerDmgQueue is
     created lazily by the first enqueue -- so for the whole span before any
     peer damage arrived, this function returned early and _peerDmgZone was
     never stamped.  The first peer number of a session therefore arrived,
     was queued, and was WIPED on the very next frame by a zone-change clear
     for a zone change that had not happened.  Exactly one number, silently,
     per session; found while testing the weapon marks (mp-dmgicon), which
     is the only reason a bug this quiet was ever going to surface.
     Stamping first is also strictly more correct on its own terms: the
     stamp describes where we ARE, not where the queue is. */
  if (S._peerDmgZone !== S.currentZone) {
    /* Zone change: drop queued numbers from the previous zone so a stale
       position never spawns into the new one.  Centralizes the clear across
       every zone-transition path (dmgNumbers itself is never explicitly
       cleared either -- it ages out -- so this stays in parity, just
       faster). */
    S._peerDmgQueue = {};
    S._peerDmgLastRel = {};
    S._peerDmgZone = S.currentZone;
    return;
  }
  var Q = S._peerDmgQueue;
  if (!Q) return;
  var L = S._peerDmgLastRel || (S._peerDmgLastRel = {});
  for (var key in Q) {
    var q = Q[key];
    if (!q || !q.length) continue;
    var last = L[key] || 0;
    var head = q[0];
    var held = now - head.recvTs;
    if (now - last >= PEER_DMG_MIN_SPACING_MS || held >= PEER_DMG_MAX_HOLD_MS) {
      head.ts = now;            /* restart the float animation from release time */
      delete head.recvTs;
      S.dmgNumbers.push(head);
      q.shift();
      L[key] = now;
    }
    if (!q.length) delete Q[key];
  }
}

function pushStatIncreaseNotice(R, stat, beforeMax) {
  var S = (typeof window !== 'undefined') && window._gameState && window._gameState.current;
  if (!S || !S.dmgNumbers || !S.player) return;
  /* ═══ v2.3.2615: A PROG3 CHARACTER MUST NOT BE TOLD THIS ═══
   *
   * Owner: "I raised a combat level without leveling up any of my combat skills
   * which should be impossible (it also played the legacy level up)."
   *
   * It was not a level and nothing was minted — this line is what they saw.
   * distributeKillXpToBuild still runs on every kill with no prog3 gate, so the
   * legacy T1 stats (power / vitality / endurance / agility / mind) still tick
   * over their thresholds, and every crossing fired the old gold banner reading
   * "LEVEL UP!" over "Level 24".  BUILD_LABELS even calls them Melee / Bow /
   * Magic — the same three words as the prog3 combat skills — so the message was
   * indistinguishable from a combat level-up that had not happened.
   *
   * And under prog3 those stats buy NOTHING.  recalcDerived's prog3 branch
   * (src/data/gameSystems.js) and the server's _prog3Recompute (server/src/
   * prog3.js, reached because grids.js _recomputeMaxes returns to it whenever
   * ps.prog3 exists) both derive level, maxHp, maxStamina and maxMana from the
   * prog3 track alone.  Character level is the SUM of the three trained skill
   * levels and cannot move without one of them moving — which is exactly why
   * the owner was right that what they saw should be impossible.  The benefit
   * line below proves the inertness on its own: it reads maxHp minus the maxHp
   * from a moment ago, and for a prog3 character that difference is always 0.
   *
   * So the notice is suppressed rather than reworded.  A dead counter announced
   * politely is still a dead counter announced, and the honest report of a
   * prog3 vitality tick is nothing at all.  The stats keep ticking (the T1 track
   * is still the fail-open path for any blob prog3 adoption could not produce,
   * and a legacy character below still gets its banner) — only the claim goes. */
  if (prog3Live(R)) return;
  var label = BUILD_LABELS[stat] || stat;
  var newVal = R[stat] || 0;
  var benefit = '';
  if      (stat === 'vitality')  benefit = '+' + Math.max(0, (R.maxHp      || 0) - (beforeMax.hp   || 0)) + ' HP';
  else if (stat === 'mind')      benefit = '+' + Math.max(0, (R.maxMana    || 0) - (beforeMax.mp   || 0)) + ' mana';
  else if (stat === 'endurance') benefit = '+' + Math.max(0, (R.maxStamina || 0) - (beforeMax.stam || 0)) + ' stamina';
  /* v2.3.1207: 0.8 was the retired pre-v2.3.912 stat rate — the real
     coefficient is 0.1667 base dmg per point (calcDisplayDmgRange /
     the server's _computeAttackDamage stat term).  The loadout copy of
     this drift was fixed in v2.3.912; this floater (and the dashboard
     build-cell tooltip, fixed alongside) was missed. */
  else if (stat === 'power')     benefit = '+0.17 base damage';
  else if (stat === 'agility')   benefit = 'speed +0.12%';
  /* Small in-world floater (silver as of v2.3.153 -- matches the
     banner color so the two pieces of feedback read as the same
     event). */
  pushDmgPopup(S, S.player.x, S.player.y - 70, label + ' level ' + newVal + '!', '#c0c0c0');
  /* Benefit (green) — sits just under the title. */
  if (benefit) {
    pushDmgPopup(S, S.player.x, S.player.y - 55, benefit, '#3dd497');
  }
  try { if (typeof BT_AUDIO !== 'undefined' && BT_AUDIO.beep) BT_AUDIO.beep(900, 0.06, 0.10, 'sine'); } catch (e) {}
  /* Fire the big banner with kind=stat so it renders in silver with
     the weapon icon. window._setLevelUpMsg is exposed inside the
     BroTown component each render. */
  if (typeof window !== 'undefined' && typeof window._setLevelUpMsg === 'function') {
    /* v2.3.2615: carry the LABEL.  A legacy character still gets this banner,
       and it used to read a bare "LEVEL UP! / Level 24" with no hint that the
       24 belonged to Melee rather than to the character — the same confusion
       the prog3 guard above removes, one system older.  The banner names it
       now (BroTown.jsx render site). */
    window._setLevelUpMsg({ kind: stat, label: label, level: newVal, ts: Date.now() });
  }
}

function addBuildProg(R, stat, amount) {
  if (!R || !amount || amount <= 0) return;
  /* GDD §1.5 — locked stat: share is burned, not redistributed. */
  if (R._statLocks && R._statLocks[stat]) return;
  if (!R._buildProg) R._buildProg = { power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0 };
  R._buildProg[stat] = (R._buildProg[stat] || 0) + amount;
  /* v2.3.113: bumped 5x slower per user feedback ("leveling way too
     quickly").  Was Math.max(50, floor(xpRequired/5)) -- now uses
     full xpRequired with a 200 floor.
     v2.3.910: keyed to the STAT'S OWN level, not combat level, so specializing
     (one skill 10->11) costs progressively more than a fresh point (3->4) --
     "pure" builds spend more time for the same combat level than "spread"
     ones.  (Combat level is now the SUM of the stats, so keying the cost to it
     would make leveling stall.) */
  var thresh = Math.max(200, Math.floor(xpRequired(R[stat] || 0)));
  while (R._buildProg[stat] >= thresh) {
    R._buildProg[stat] -= thresh;
    R[stat] = (R[stat] || 0) + 1;
    /* v2.3.1154: HP/Endurance grids — a vitality/endurance level grants
       grid points (WEAPON_PTS_PER_LEVEL parity; the server backfills
       pre-grid saves via its migrations).  v2.3.1157: 2 points per
       level, and the grant stops at stat 100 — earned = min(200,
       2 × stat), the per-skill lifetime pool of the 1000-pt economy. */
    if (stat === 'vitality' && (R.vitality || 0) <= 100) R.hpUnspent = (R.hpUnspent || 0) + 2;
    else if (stat === 'endurance' && (R.endurance || 0) <= 100) R.enduranceUnspent = (R.enduranceUnspent || 0) + 2;
    /* A1 gate accumulator -- combat level-up is blocked until 5 of
       these have ticked since the last level. Counts crossings in any
       T1 stat, mirrors the per-level budget. */
    R._buildPointsThisLvl = (R._buildPointsThisLvl || 0) + 1;
    /* v2.3.154: tell the worker about the build-point tick so its
       MP-side BP gate (build-points-gate-server.md) can count toward
       its own level-up. No-op in SP / pre-worker-update sessions
       (S.channel may be null). Server doesn't need to echo back --
       its level-up will arrive via the existing combat_credit +
       player_state events. */
    /* v2.3.5187: through the action door (actions.js), which sends nothing
       without a connection: the game state was read here only for its channel */
    try { act('build_point_earned'); } catch (e) {}
    var beforeMax = { hp: R.maxHp, mp: R.maxMana, stam: R.maxStamina };
    if (typeof recalcDerived === 'function') recalcDerived(R);
    pushStatIncreaseNotice(R, stat, beforeMax);
  }
}

function addBuildUse(R, stat, weight) {
  if (!R || !weight || weight <= 0) return;
  if (!R._buildUse) R._buildUse = { power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0 };
  R._buildUse[stat] = (R._buildUse[stat] || 0) + weight;
}

/* 120° shield arc check per brotown_directional_block_spec Part 3.
   Returns true if an attacker at (ax, ay) is within ±60° of the
   player's current shield facing.  When _shieldAngle is unset
   (non-directional fallback path), returns true to preserve old
   behavior. */
function isAttackInShieldArc(S, ax, ay) {
  if (!S || !S.player) return true;
  if (typeof S._shieldAngle !== 'number') return true;
  var atkFromAng = Math.atan2(ay - S.player.y, ax - S.player.x);
  var d = ((atkFromAng - S._shieldAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return Math.abs(d) <= BLOCK_ARC_HALF; /* v2.3.1705: the shared half-angle */
}

/* Melee-kill lifesteal — tracks per-monster damage dealt to the player.
   On a melee kill the Cloudflare Worker refunds 90% of the net damage
   that specific monster cost and pushes the new HP via player_state;
   the worker also emits a `lifesteal_credit` event whose handler renders
   the +N HP floater (see WS switch). Client side is responsible for:
   1. Mirroring the per-monster damage map so it stays in sync if the
      worker ever asks for verification (and so debug overlays can show
      it). Tracked in S._dmgFromMonster.
   2. Clearing the entry on kill resolution. The worker independently
      clears its own map; this client-side delete is just hygiene so a
      stale entry doesn't linger if we add a future debug readout.
   Notes on scope:
   - Melee-only by design. Ranged/staff get a vitality side-train
     instead (v2.3.127, distributeKillXpToBuild below). Don't double-
     reward.
   - Worker contract documented at docs/specs/lifesteal-server.md. */
function trackMonsterDamage(S, monsterId, amount) {
  if (!S || monsterId == null || !amount || amount <= 0) return;
  if (!S._dmgFromMonster) S._dmgFromMonster = {};
  S._dmgFromMonster[monsterId] = (S._dmgFromMonster[monsterId] || 0) + amount;
}

function applyMeleeLifesteal(S, R, m) {
  if (!S || !R || !m || m.id == null) return;
  if ((R.activeSlot || 'melee') !== 'melee') return;
  if (!S._dmgFromMonster) return;
  /* Drop the entry so the local map doesn't accumulate stale ids.
     The actual heal + floater come from the server. No HP mutation
     here -- the worker is authoritative and the player_state push
     that follows monster_kill carries the bumped hp. */
  delete S._dmgFromMonster[m.id];
}

function distributeKillXpToBuild(R, killXp) {
  if (!R || !killXp || killXp <= 0) return;
  if (!R._buildUse) R._buildUse = { power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0 };
  var activeSlot = R.activeSlot || 'melee';
  /* Bow/magic stat separation — bow kills must not train mind, magic
     kills must not train agility. Zero the incompatible stat's usage
     before the proportional split so a player who briefly cast a
     mana-cost ability mid-bow-fight doesn't get cross-stat training
     when they kill with the bow. */
  if (activeSlot === 'ranged') R._buildUse.mind = 0;
  else if (activeSlot === 'staff') R._buildUse.agility = 0;
  var keys = ['power', 'vitality', 'endurance', 'agility', 'mind'];
  var total = 0;
  keys.forEach(function (k) { total += R._buildUse[k] || 0; });
  if (total <= 0) {
    /* No tracked usage — fallback by weapon type so the bar at least
       moves on a fresh character. */
    var fallbackStat = activeSlot === 'staff'
      ? 'mind'
      : (activeSlot === 'ranged' ? 'agility' : 'power');
    addBuildProg(R, fallbackStat, killXp);
  } else {
    keys.forEach(function (k) {
      var share = (R._buildUse[k] || 0) / total;
      if (share > 0) addBuildProg(R, k, killXp * share);
    });
  }
  /* Magic and bow kills passively train HP — glass cannons still build
     vitality at 25% rate even when they never get hit. Suppressed when
     vitality is locked (GDD §1.5 pure build). Melee builds vit the
     normal way (damage-taken weights _buildUse.vitality). */
  if ((activeSlot === 'ranged' || activeSlot === 'staff')
      && !(R._statLocks && R._statLocks.vitality)) {
    addBuildProg(R, 'vitality', killXp * 0.25);
  }
  /* Reset usage tally for the next encounter — each kill's
     distribution reflects activity since the last kill. */
  R._buildUse = { power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0 };
}


/* ═══ v2.3.2233: ONE LOCAL REMNANT PER MONSTER LIFE ═══
 *
 * Owner: "Slime remnants still have dozens dropping as loot now."  MEASURED:
 * one fodder slime left 47 piles in 2.5 seconds (tools/qa/mp/mp-remnant.mjs).
 *
 * In a server zone the client never sets `alive = false` -- the worker owns
 * the kill -- so a monster whose hp has reached 0 sits at `curHp <= 0 &&
 * alive` until monster_kill arrives.  Both local kill blocks test exactly
 * that, and neither remembered having fired: every DoT tick and every
 * further hit inside that window minted another pile.  The exploding slime
 * made it impossible to miss, because its fuse HOLDS that state for 1600ms
 * by design (v2.3.2226 doubled it) -- but the bug is not the slime's.  Any
 * monster lingering between its last point of damage and the worker's kill
 * event does this.
 *
 * And these are not decoration: groundLoot.js credits a skull pile straight
 * into the bag on pickup (remnantInvKey), and remnant piles are exempt from
 * the 60s despawn, so they accumulate and every one of them is claimable.
 * That is the owner's "dozens in my bag then fixes the amounts" -- the
 * authoritative inventory sync correcting what the client invented.
 *
 * The flag lives on the monster object and is cleared where the client
 * revives one (monsterCombat's respawn branch), so a monster that dies again
 * next life drops its one pile again.
 */
export function dropLocalRemnantOnce(S, m) {
  if (!S || !S.groundLoot || !m) return false;
  /* ═══ v2.3.7112: NOT WHERE THE WORKER DEALS THE LOOT ═══
     The owner, 2026-12-08: "Once I try to claim reward from first quest from
     mayor bro it doesn't complete and gets stuck in a loop of claiming with
     nothing going to my inventory."  With S._serverLoot (the worker sends
     the pile list: wsClient's state_sync and zone loot) the worker's own
     loot_drop is the remains' pile, so this one was a SECOND, page-made
     pile beside it, with no lootId: groundLoot.js's legacy pickup put its
     remnant straight into the page's bag, which the worker never held.
     When the worker's own credit for that kill had already come, nothing
     corrected it, so the page read 4 slime remnants and offered the
     Mayor's Claim, the worker held 3 and refused (quests.js
     _collectHeld), and the Claim came back for ever.  The monster_kill
     handler has skipped its local pile under S._serverLoot since the
     worker took the loot (gameEvents.js); this and the tick's alive->dead
     edge (wsClient.js) were the two left.  Without it (an older worker, a
     zone the worker does not model): as before. */
  if (S._serverLoot) return false;
  if (m._localRemnantDropped) return false;
  const skull = localSkull(S, m);
  if (!isRemnantSkull(skull)) return false;
  m._localRemnantDropped = true;
  S.groundLoot.push({
    x: m.x + (Math.random() - 0.5) * 12,
    y: m.y + (Math.random() - 0.5) * 12,
    coins: 0,
    xp: 0,
    skull,
    skullEmoji: '\u{1F9B4}',
    ts: Date.now(),
    shard: rollMonsterShard(S.currentZone),
  });
  return true;
}

/* v2.3.1188: the ONE way to spawn a floating damage/notice popup.  The
   ~417 hand-rolled `S.dmgNumbers.push({x,y,text,color,ts})` literals
   across ~39 files all collapse onto this.  `extra` merges over the
   defaults, so the handful of non-default sites (ttl, iconKey/special,
   stacked `ts: Date.now() + n` render-order nudges, precomputed `now`
   timestamps) pass exactly what they differ by and nothing else. */
/* v2.3.1357: global live-popup budget.  Every popup mints a freshly
   rasterized Pixi Text (a synchronous canvas draw); profiling a 12-
   monster pack fight showed the popup field reaching 80+ live Texts
   and dominating the frame (avg -55ms and the 400ms+ spikes vanished
   with popups suppressed).  +100-HP fights run several times longer,
   so the churn is now sustained — the owner's "running badly" report.
   Over budget, the OLDEST default-ttl popup is expired by aging it out
   (ts=0): the renderer's own age cleanup destroys its Text on the next
   frame — the ONE sanctioned destroy path (never prune the array here;
   see the destroyed-Text crash note in effectsRenderer).  Long-lived
   popups (custom ttl: kill banners, warnings) are never dropped. */
var MAX_LIVE_POPUPS = 24;
function pushDmgPopup(S, x, y, text, color, extra) {
  var p = { x: x, y: y, text: text, color: color, ts: Date.now() };
  if (extra) for (var k in extra) p[k] = extra[k];
  var list = S.dmgNumbers;
  if (list.length >= MAX_LIVE_POPUPS) {
    for (var i = 0; i < list.length; i++) {
      if (!list[i].ttl && list[i].ts !== 0) { list[i].ts = 0; break; }
    }
  }
  list.push(p);
}

/* v2.3.1338: spawn-Y for a damage number on a monster — just ABOVE its
   floating HP bar (owner: numbers rise from over the bar, not over the
   sprite body).  entityRenderer stamps _popupTopOff each frame from the
   real bar geometry (variant/snowman/fodder sprite tops all differ);
   `fallback` is the site's old hand-tuned offset, used until the first
   render stamp (freshly spawned monster) or in headless paths. */
/* v2.3.1638: floor for the no-stamp path.  The stamp is missing only
   transiently — a monster minted fresh by a zone snapshot before the
   renderer's first frame, or before the HP-bar texture resolves — but the
   per-site `fallback` values (-10, -20, -22, -30, -35) were hand-tuned in
   the renderer's LOCAL space back when the stamp was too, so on their own
   they now spawn the popup ON the monster.  Real stamped values run
   -102 (procedural) to -189 (fodder slime); -120 clears a typical bar
   without flinging the number off the top of a short one. */
var POPUP_NO_STAMP_Y = -120;
function monsterPopupY(m, fallback) {
  var y = (m.y != null ? m.y : m.renderY) || 0;
  if (m._popupTopOff != null) return y + m._popupTopOff;
  var off = fallback != null ? fallback : -30;
  /* min, not max: these are negative offsets, so the LOWER number is the
     higher popup.  A site that deliberately passes something taller than
     the floor keeps its own value. */
  return y + Math.min(off, POPUP_NO_STAMP_Y);
}

/* ═══ v2.3.3026: A HIT ON YOU POPS OVER YOUR HEAD, AS ONE ON A MONSTER DOES ═══
   Owner, 2026-10-04: "when monsters damage you I want the damage numbers as
   large as they usually are and with the elemental icon after the damage
   number similar to how the sword has sword icon if melee damage, arrow icon
   if bow damage".  The number was the same 21 px as the ones you deal -- but
   it spawned at y - 20, on your own face and shirt: white digits on the
   white tee and the skin, under the swing, under the monster's plate, and at
   40 px a second it needed most of its life to climb clear of your head.  A
   number you deal spawns POPUP_BAR_CLEAR (34) over the TOP of the monster's
   bar, in clear air (monsterPopupY).  So a number taken now does the same
   over YOUR band -- the name plate or your HP bar, whichever is up, its top
   published every frame as S._selfBandTopY (a peer's as other._bandTopY) --
   and the icon after it is cut to its own size (effectsRenderer
   _tightPopupIcon).  Where no band is up (a lumberjack or cook stand-in has
   the display hidden) it falls back to about where the band would be. */
var HERO_POPUP_CLEAR = 34;     /* entityRenderer's POPUP_BAR_CLEAR */
var HERO_POPUP_NO_BAND = -136; /* the band's top (-102) at a flat zone's scale, less the clear */
function heroPopupY(S) {
  var top = S ? S._selfBandTopY : null;
  if (typeof top === 'number' && isFinite(top)) return top - HERO_POPUP_CLEAR;
  return ((S && S.player && S.player.y) || 0) + HERO_POPUP_NO_BAND;
}
function peerPopupY(o) {
  var top = o ? o._bandTopY : null;
  if (typeof top === 'number' && isFinite(top)) return top - HERO_POPUP_CLEAR;
  return ((o && o.y) || 0) + HERO_POPUP_NO_BAND;
}

/* v2.3.1421: clear the per-swing melee dedup flags on every entity.
   Called at every swing START (manual tap, auto-swing, and the sword
   SPECIAL).  Previously the flags only cleared 450ms after a swing
   began (the swing-end sweep in monsterCombat), so a special fired
   right after a normal swing inherited the previous swing's
   "already hit" marks and silently skipped those monsters — the
   owner's "special right after a normal swing doesn't register the
   hit". */
/* v2.3.7198: record every entity marked _hitThisSwing in a per-state WeakMap
   so clearSwingHitFlags clears O(hits) instead of walking 1,920 monsters + NPCs +
   Object.values(S.others) per swing, without adding a new field to S. */
const _swingHits = new WeakMap();
function trackSwingHit(S, entity) {
  if (!S || !entity) return;
  var list = _swingHits.get(S);
  if (!list) { list = []; _swingHits.set(S, list); }
  list.push(entity);
}

function clearSwingHitFlags(S) {
  if (!S) return;
  var list = _swingHits.get(S);
  if (list && list.length) {
    for (var i = 0; i < list.length; i++) {
      if (list[i]) list[i]._hitThisSwing = false;
    }
    list.length = 0;
  }
}

/* v2.3.1473 (owner: "don't ... allow them to keep attacking during the
   death animation"): the single death test every attack path gates on.
   Mirrors BroTown's own `_playerDead` idiom (which already zeroes the
   movement stick), so a corpse can't swing, shoot or fire a special
   while the skeleton animation plays.  hp<=0 covers the server-monster
   window (hp is restored only on respawn); _dying covers the local path,
   where the handler restores hp on a timeout but holds the animation. */
export function isPlayerDead(S) {
  return !!(S && (S._dying || (S.rpg && S.rpg.hp <= 0)));
}

/* ═══ v2.3.3003: NOTHING OF THIS IN THE WATER ═══
   Swimming in the Wheel (game/wheelSwim.js), only your head is out of the
   water: no swing, special, burst, ability, roll or block.  True when
   refused, having said "Swimming!" over your head -- not more often than
   wheelSwim's NOTE_MS, so a held button does not stack them.  Next to
   isPlayerDead because it is the same kind of gate on the same paths. */
export function swimRefused(S) {
  /* v2.3.3994: on the vines (game/climbActions.js) your hands are on the
     rock: refused the same, saying "Climbing!" as often as "Swimming!" */
  if (climbRefused(S, function (t) {
    var now = Date.now();
    if (S._climbNoteAt && now - S._climbNoteAt < 1200) return;
    S._climbNoteAt = now;
    pushDmgPopup(S, S.player.x, S.player.y - 70, t, SWIM_NOTE_COLOR, { ts: now + 1 });
    cue('denied');
  })) return true;
  if (!isWheelSwimming(S)) return false;
  var at = swimNote(S, Date.now());
  if (at) { pushDmgPopup(S, at.x, at.y, SWIM_NOTE, SWIM_NOTE_COLOR, { ts: Date.now() + 1 }); cue('denied'); }   /* v2.3.3462: said and heard */
  return true;
}

/* ═══ v2.3.3034: NOTHING THE WORKER SETTLES WHILE IT CANNOT HEAR YOU ═══
   Owner: "Logs aren't going to the inventory after getting chopped, and
   points in point stat allocation menu weren't getting allocated" -- the
   session's socket was gone (an idle logout behind its banner, a dead pipe)
   and the game played on: a harvest swung on the timer because its hits were
   never asked for, its log flown to the bag, a point "spent" into nothing.
   The channel brings the session back (wsClient reconnectNow) and this says
   so over your head; the caller does not start what only the worker can
   finish.  True when refused.  Against a client with no live socket at all
   (no channel, or one too old to say) nothing is refused: the legacy local
   paths stay what they were. */
export var OFFLINE_NOTE = 'Reconnecting…';
export var ELSEWHERE_NOTE = 'Playing in another window';
export function offlineRefused(S) {
  var ch = S && S.channel;
  if (!ch || typeof ch.isLive !== 'function' || ch.isLive()) return false;
  var why = 'reconnecting';
  try { if (typeof ch.reconnectNow === 'function') why = ch.reconnectNow(); } catch (e) { /* the note still shows */ }
  var now = Date.now();
  if (S.player && (!S._offlineNoteAt || now - S._offlineNoteAt > 1500)) {
    S._offlineNoteAt = now;
    pushDmgPopup(S, S.player.x, S.player.y - 44, why === 'elsewhere' ? ELSEWHERE_NOTE : OFFLINE_NOTE, '#e9d27a', { ts: now + 1 });
    cue('denied');   /* v2.3.3462 */
  }
  return true;
}

/* ═══ v2.3.3017: ...NOR IN THE AIR ═══
   A jump (game/jump.js) is half a second with only the body drawn lifted.
   The swing, the shot, the shield, the roll and the abilities are drawn on
   the ground -- their stand-ins plant on your feet -- so they wait for the
   landing.  Refused QUIETLY, unlike the water's "Swimming!": you are down
   again before a note could be read, and a held attack simply goes on. */
export function airRefused(S) {
  return jumpAirborne(S, Date.now());
}
/* ═══ v2.3.3014: NOTHING OF THIS WHILE DAZED ═══
   "stone stuns briefly": a rock monster's landed hit leaves you dazed for
   half a second (server/src/monsterstatus.js DAZE, carried out here as the
   slime's hold is: game/elemHits.js).  No swing, special, ability, roll or
   shield until it passes -- true when refused, having said "Dazed!" over
   your head, not more often than every 600 ms.  Beside swimRefused, on
   every one of its paths. */
export var DAZE_NOTE = 'Dazed!';
/* v2.3.3620: frozen solid by a snowman refuses the same things (isDazed
   answers for both), and says so in ice */
export var FROZEN_NOTE = 'Frozen!';
export function dazeRefused(S) {
  var now = Date.now();
  if (!isDazed(S, now)) return false;
  if (S.player && (!S._dazeNoteAt || now - S._dazeNoteAt > 600)) {
    S._dazeNoteAt = now;
    var _fz = isFrozen(S, now);
    pushDmgPopup(S, S.player.x, S.player.y - 44, _fz ? FROZEN_NOTE : DAZE_NOTE, _fz ? '#bfe7ff' : '#e9d27a', { ts: now + 1 });
    cue('denied');   /* v2.3.3462 */
  }
  return true;
}

/* ═══ v2.3.3264: STAGGERED BY A PARRY ═══
   A player who parried your blow staggers you, as a parried monster loses its
   swing (server pvpextras.js _pvpParry): for the parry's `ms` the worker
   refuses every blow you send -- a swing, a special, an ability, the burst --
   so this side says so and sends none, rather than playing out a swing that
   lands nothing.  Your feet, your roll and your shield are yours. */
export var STAGGER_NOTE = 'Staggered!';
export function staggerRefused(S) {
  var now = Date.now();
  if (!isStaggered(S, now)) return false;
  if (S.player && (!S._staggerNoteAt || now - S._staggerNoteAt > 600)) {
    S._staggerNoteAt = now;
    pushDmgPopup(S, S.player.x, S.player.y - 44, STAGGER_NOTE, '#e9a27a', { ts: now + 1 });
    cue('denied');   /* v2.3.3462 */
  }
  return true;
}

/* ═══ v2.3.1702: THE WORKER OWNS PLAYER HP IN SERVER ZONES ═══
   Headless measurement (Ember Hollow, one fire goblin, no input): the
   client's S.rpg.hp read 66 while the worker's stored blob read 96, and
   a later run played a whole local death sequence — skeleton animation,
   respawn timer — for a character the worker still had alive at 40 HP.

   Cause: the local monster AI in monsterCombat.js subtracts player HP
   itself, and it has no `_serverMonsters` gate.  In a server zone the
   worker is ALSO running its own copy of that monster and applying its
   own damage (_monsterStrikePlayer), so the hit lands twice — once on
   the worker's number, once on the client's.  It goes unnoticed for
   ordinary monsters only because the local AI early-returns for them
   (`S._serverMonsters && !usesClientSideMovement(m)`).  The variants
   that DO run their AI locally in MP — fireGoblin, skeleton — take the
   full double.  Between player_state echoes the client drifts down at
   twice the real rate, and if it crosses 0 first the player watches
   themselves die while the server never agrees.

   The network path already did this right: the monster_attack handler
   in gameEvents.js has carried `if (!S._serverMonsters)` around its HP
   write since the MP port, and monster HP has the twin gate
   (`if (!S._serverMonsters) m.curHp -= dmg`).  This is the same rule for
   the local-AI side of player HP, in one place so the eight call sites
   can't drift apart again.

   Everything ELSE the local AI does on a hit — popup, flash, screen
   shake, SFX, defense XP, build-use tracking — still runs.  Only the
   number is deferred to the authoritative echo. */
export function hurtPlayerLocal(S, R, amount) {
  var amt = Number(amount) || 0;
  if (!R || amt <= 0) return;
  if (S && S._serverMonsters) return; /* player_state carries the truth */
  R.hp -= amt;
}

/* ═══ v2.3.2200: HIT FEEDBACK SPAWNERS (one home, four call sites) ═══
 *
 * Owner: hits should throw material off the monster and leave marks on
 * the ground.  These two helpers are the only writers of the debris
 * queue and the on-hit decal path, called from the local melee sweep,
 * the two projectile impact sites, and the monster_hit handler (peer +
 * server-rolled hits) — so all four kinds of hit read identically.
 * They only ENQUEUE; effectsRenderer owns textures and lifetimes
 * (sprite-based, per the owner's "code-drawn effects look bad" call).
 *
 * spawnHitDebris: directional burst of the monster's material.
 * Renderer-side dedup (per-monster 150ms gap) lives with the sprites,
 * but the queue is still hard-capped here so a hit storm can't grow an
 * unbounded array between frames (the hitParticles-400 posture). */
/* ═══ v2.3.2843: ...AND WHAT HIT IT, AND WHERE ═══
 * Owner: the materials should react "upon getting hit by the impacts from
 * different weapon type (arrow, bolt, sword)".  So the record now carries the
 * WEAPON (`opts.weapon`: 'arrow' | 'bolt' | 'sword' | 'splash', absent when a
 * peer's hit gives us nothing to go on), whether it was a crit, a heavy blade
 * (greatsword) or a special (`big`), the element, and -- for a projectile --
 * the contact point, so a shot's spray leaves from where the shot went in.
 * `gy`/`h` are the monster's ground line and body height: the pieces fly in
 * three dimensions and need to know where the ground is (hitMaterialFx).
 * `kind` is now the LOOK (`fx`, falling back to the sound's `kind` -- see
 * HIT_MATERIALS).  Additive: every existing field keeps its meaning. */
export function spawnHitDebris(S, m, angle, opts) {
  if (!S || !m) return;
  var o = opts || {};
  angle = o.contactAngle ?? angle;
  if (o.mine) startImpact(S, m, angle, o);
  else echoImpact(m, angle, o);
  if (m._paintedLook) {
    m._paintedHit = m._hitAnimStart;
    m._paintedWeapon = o.weapon;
    m._paintedStrike = o.strike || null;
    m._paintedCrit = !!(o.crit || o.strike?.crit);
  }
  /* v2.3.2844: `arch` -- what the monster WAS when the hit landed on it.  A shot
     now flies on into the body before its burst (projectiles.js), and a mummy's
     first hit turns it into a skeleton in between: the wrappings that hit tore
     are ash and linen, not bone. */
  /* v2.3.3985: your own swing or shot at its contact (`mine`) writes the
     blow down for the monster's death: the swing's or the shot's direction,
     and big for a special (game/deathBlow.js) -- before the queue's cap */
  if (o.mine) noteBlow(m, { ang: angle, weapon: o.weapon, big: !!(o.big || o.perfect || o.heavy), by: S.myId || null, mine: true, aim: true });
  var arch = o.arch || m.archetype || m.type;
  // The frog and starter also appear on native sheets. Their final
  // contact must not lay down a goo decal under the breaking body.
  const painted = MONSTER_MATTER[m._paintedLook] ||
    (arch === 'fishman' ? MONSTER_MATTER.M026 : arch === 'blueSlime' ? MONSTER_MATTER.M000 : null);
  var mat = painted || hitMaterialOf(arch);
  if (!S._debrisBursts) S._debrisBursts = [];
  if (S._debrisBursts.length >= 24) return;
  var gy = (typeof m.renderY === 'number') ? m.renderY : m.y;
  var h = monsterBodyOffsetY(arch) * bossSizeK(m);   /* v2.3.3556: a boss's debris from its drawn body */
  S._debrisBursts.push({
    /* v2.3.2844: the tint is the colour the monster is DRAWN in -- a blue
       slime's goo is its recolour's blue (hitFxTintOf, monsterVariants.js). */
    monsterId: m.id, kind: mat.fx || mat.kind, tint: painted?.tint ?? hitFxTintOf(arch),
    x: (typeof m.renderX === 'number') ? m.renderX : m.x,
    y: gy - h,
    gy: gy, h: h,
    ang: (typeof angle === 'number' ? angle : -Math.PI / 2), side: o.side,
    t0: Date.now(),
    weapon: o.weapon || null, strike: o.strike, crit: !!(o.crit || o.perfect), big: !!o.big, heavy: !!o.heavy, elem: o.elem || null,
    hitX: (typeof o.hitX === 'number' && isFinite(o.hitX)) ? o.hitX : undefined,
    hitY: (typeof o.hitY === 'number' && isFinite(o.hitY)) ? o.hitY : undefined,
  });
}

/* ═══ v2.3.2730: A HIT ON A PROP ═══
   Owner: "make it so that subtle debris comes off the props once they're hit
   by a player projectile ... I still want the bolt projectiles to explode even
   if they hit props with debris, arrow stuck in (with debris), and sword slash
   marks on the props (with debris)."

   ONE QUEUE, NOT A SECOND ONE.  A prop's debris goes into S._debrisBursts, the
   queue the four monster hit sites have fed since v2.3.2200, under a key of its
   own ('prop:<id>') so the renderer's per-target 150ms dedup treats each prop
   as one target.  The record carries every field the hit-materials rewrite
   reads (gy/h for where pieces land, `weapon` for the shape of the spray,
   hitX/hitY for the contact point), so when that lands the props get its
   crisp material pieces with no second change; today's renderer reads x/y,
   kind and tint, and draws its chunks.  `prop`/`scale`/`parts` are what make
   those chunks SUBTLE -- a rock is hit far more often than it is interesting.

   `hit` is { id, x, y, gy, ang, weapon }: the prop's id, the contact point as
   drawn (x/y -- where the arrow or bolt is on screen, or the blade's height for
   a swing), the ground line under it (gy), and the direction the pieces should
   leave in.  A projectile's pieces come BACK off the face (ang = its heading
   + PI); a sword's go the way the blade was travelling. */
export function spawnPropDebris(S, hit) {
  if (!S || !hit) return;
  if (!Number.isFinite(hit.x) || !Number.isFinite(hit.y) || !Number.isFinite(hit.gy)) return;
  var mat = propMaterial(hit.id);
  if (!S._debrisBursts) S._debrisBursts = [];
  if (S._debrisBursts.length >= 24) return;
  S._debrisBursts.push({
    monsterId: 'prop:' + (hit.id || '?'), kind: mat.kind, tint: mat.tint,
    x: hit.x, y: hit.y, gy: hit.gy, h: Math.max(4, hit.gy - hit.y),
    ang: Number.isFinite(hit.ang) ? hit.ang : -Math.PI / 2,
    t0: Date.now(),
    weapon: hit.weapon || null,
    hitX: hit.x, hitY: hit.y,
    prop: true, scale: 0.6, parts: 4,
  });
}

/* ═══ v2.3.2995: WHAT A HIT LEAVES IN ONE OF THE WHEEL'S OBJECTS ═══
   Owner: "It would be cool if there were burn marks from magic or arrows
   stuck in it if using bow."  An arrow that sticks in one of them now STAYS
   in it -- the old 2 s was a rock's, when nothing on the map could hold one
   -- until this long has passed or the object breaks; a bolt leaves its
   mark there (effectsRenderer, the object's own pixels burnt:
   wheelObjects.wheelScorch) for SCORCH_MS.  The mark is the bolt's element:
   fire and lightning and plain magic burn, frost leaves rime, water a wet
   stain, venom and flora a green one, wind and stone nothing at all. */
export const STUCK_ARROW_MS = 90000;
export const SCORCH_MS = 60000;
export function scorchStyle(elem) {
  if (elem === 'frost') return 'frost';
  if (elem === 'water') return 'wet';
  if (elem === 'venom' || elem === 'flora') return 'stain';
  if (elem === 'wind' || elem === 'stone') return null;
  return 'burn';
}
/* the heat that glows off a burn for its first moments: the element's own
   colour when it has one (a CSS '#rrggbb'), else ember orange */
export function scorchGlow(color) {
  if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) return parseInt(color.slice(1), 16);
  return 0xff8a2a;
}

/* v2.3.2730: and what it SOUNDS like -- the same material mixer a monster hit
   goes through (BT_AUDIO.swordHit, v2.3.2452), so a rock rings like a rock
   monster and a bench cracks like wood.  Snow takes the snowball thud, which
   swordHit deliberately does not carry.  Best-effort, like every sound here. */
export function propImpactSound(propId, vol) {
  var mat = propMaterial(propId);
  try {
    if (mat.sound === 'snow') BT_AUDIO.play('snowman-hit', { vol: vol * 0.8 });
    else BT_AUDIO.swordHit({ vol: vol }, mat.sound);
  } catch (e) { /* audio is best-effort */ }
}

/* ═══ v2.3.2730: THE BOLT'S CRASH, IN ONE PLACE ═══
   Lifted verbatim out of the monster-hit block in projectiles.js (v2.3.2505's
   rings and v2.3.1356's dissipation spray), because a bolt that lands on a
   rock has to explode exactly the way one that lands on a monster does -- the
   owner's words -- and two copies of an effect drift the day one is restyled.
   The monster hit, a bolt stopped by a prop, and a peer's bolt stopped by a
   prop all call this.
   v2.3.2841 (the staff-cast work, #707): its restyle of this crash lives
   HERE, as this note asked when it was lifted, so props get it too --
   `style: 'staff'` on both rings hands them to the staff cast's pixel rings in
   the element's heat ramp, and an S._staffCrashes record (the white flash,
   sparks that cool white -> element -> dark, slow embers; staffCastFx) takes
   the place of the 22 flat dots.
   `color` is a CSS colour (the element's, or the default violet).  `opts`:
   `elem` (the element, for the crash's heat ramp; absent -> the default) and
   `vdx`/`vdy` -- the bolt is DRAWN easing off the staff's crystal for its first
   40 px, and a crash inside that stretch is drawn where the orb was SEEN, the
   real point plus that leftover offset (v2.3.2841).  v2.3.2842: `big` -- the
   one-bolt staff special's crash: its rings run 1.6x wider and its outer one
   a little longer, and staffCastFx draws its burst bigger. */
export function orbCrashFx(S, x, y, color, opts) {
  if (!S || !Number.isFinite(x) || !Number.isFinite(y)) return;
  var o = opts || {};
  var ringK = o.big ? 1.6 : 1;
  var elem = o.elem || null;
  var vdx = Number.isFinite(o.vdx) ? o.vdx : 0;
  var vdy = Number.isFinite(o.vdy) ? o.vdy : 0;
  if (!S._impactRings) S._impactRings = [];
  /* Outer expanding ring — the "crash" flash.  The records keep their
     positions and lifetimes: they are also the crash's record (mp-orbrange
     asserts where they land). */
  S._impactRings.push({
    x: x, y: y, ts: Date.now(),
    color: color, maxR: 26 * ringK, duration: o.big ? 420 : 320,
    style: 'staff', elem: elem, vdx: vdx, vdy: vdy,
  });
  /* Inner brighter ring 40 ms later for double-pulse
     intensity. Use a startDelay field rather than
     setting ts in the future — future-ts caused the
     render to compute negative ages and weird radii on
     the first frame after spawn (same family of bug
     as the swingTimer +300 player-flicker on cast). */
  S._impactRings.push({
    x: x, y: y, ts: Date.now(), startDelay: 40,
    color: color, maxR: 14 * ringK, duration: 220,
    style: 'staff', elem: elem, vdx: vdx, vdy: vdy,
  });
  /* v2.3.2849: the big bolt's EXPLOSION -- a third ring that opens out to the
     blast's own reach (`blastR`, the radius the worker hits within), so the
     area is on screen, not only in the numbers.  staffCastFx.ring grows a
     ring to exactly its maxR. */
  if (o.big && o.blastR > 0) {
    S._impactRings.push({
      x: x, y: y, ts: Date.now(), startDelay: 20,
      color: color, maxR: o.blastR, duration: 460,
      style: 'staff', elem: elem, vdx: vdx, vdy: vdy, blast: true,
    });
  }
  /* ═══ v2.3.2841: THE CRASH BURNS HOT AND COOLS ═══
     Queued as a FACT (where, which element) rather than as particles, so how
     it looks lives in the renderer.  Bounded, because a hidden tab stops the
     consumer. */
  if (!S._staffCrashes) S._staffCrashes = [];
  S._staffCrashes.push({ x: x, y: y, vdx: vdx, vdy: vdy, elem: elem, big: !!o.big });
  if (S._staffCrashes.length > 24) S._staffCrashes.splice(0, S._staffCrashes.length - 24);
}

/* ═══ v2.3.2730: A MARK LEFT ON A PROP ═══
   A slash from a sword, or an arrow standing in the rock -- anything that is
   drawn ON the prop and has to sort with it (behind you when the rock is, in
   front when it is).  Queued as a fact; effectsRenderer owns the drawing and
   the lifetime.  `rec` is { kind: 'slash'|'arrow', id, x, y, gy, face, ang,
   ttl, ...extra }: the prop, where on it as drawn (x/y), the ground line
   under that point (gy), which face, and the angle to draw at.  Bounded, and
   tagged with the zone so a mark cannot follow you through a door. */
export function markProp(S, rec) {
  if (!S || !rec || !rec.id) return;
  if (!Number.isFinite(rec.x) || !Number.isFinite(rec.y)) return;
  if (!S._propMarks) S._propMarks = [];
  rec.zone = S.currentZone;
  rec.t0 = rec.t0 || Date.now();
  S._propMarks.push(rec);
  if (S._propMarks.length > 32) S._propMarks.splice(0, S._propMarks.length - 32);
}

/* ═══ v2.3.2730: A SWORD SWING THAT LANDS ON A PROP ═══
   The swing's own hit test only ever asks about monsters, so a blade that met
   a rock went through it without a mark.  This asks the rock: the swing's fan
   (propSwingContact) from the swinger's feet, and on a contact -- chips off the
   face the way the blade was travelling, the material's sound, and a SLASH
   MARK drawn on the prop.  No mark on a back face ('n'): the camera cannot see
   it, and a gash painted over the front of the art for a cut on the far side
   is a mark in the wrong place.  The chips still fly -- those you would see
   over the top.
   Purely visual.  It changes nothing about what the swing hits.
   BLADE_H is the height the edge is drawn at through the contact frame, so the
   mark sits where the blade was seen to land rather than on the ground line. */
var PROP_BLADE_H = 30;
var _propSlashFlip = 0;
export function propSwingHit(S, px, py, ang, reach, halfArc, peerK) {
  if (!S) return null;
  /* v2.3.3343: `peerK`, ANOTHER player's swing, its share by distance
     (gameEvents player_swing): the knock and any break that quiet -- it rang
     at your own swing's level from across the view (SOUND-GAPS "Also wrong") */
  var _pk = typeof peerK === 'number' ? Math.max(0, Math.min(1, peerK)) : 1;
  /* ═══ v2.3.3105: FROM THE BOOTS, NOT THE CHEST ═══
     Both callers pass a player's POSITION, the body's centre (v2.3.2748), and
     a prop's footprint is on the ground, ~52 px lower (playerGroundDy).  Asked
     from the chest, a swing at a barrel north of you swept the air above it
     and never landed -- found by mp-tapprop, the owner having said a player
     who wants to attack a prop "can still hold the right joystick towards it".
     Every other ground question already adds the drop (movement, depth,
     prints, the doors). */
  if (Number.isFinite(px) && Number.isFinite(py)) py = py + playerGroundDy(S.currentZone, px, py);
  var c = propSwingContact(S.currentZone, px, py, ang, reach, halfArc);
  if (!c) return null;
  var dir = Math.atan2(c.y - py, c.x - px);
  var y = c.y - PROP_BLADE_H;
  /* v2.3.2995: one of the Wheel's objects -- its own material's sound and
     pieces, and a blow toward breaking it (wheelBreak.js); the cut stays on
     it longer, as its arrows do */
  if (c.box && c.box.oi != null) {
    var wr = strikeWheelObject(S, typeof peerK === 'number'
      ? { oi: c.box.oi, x: c.x, y: y, gy: c.y, ang: dir, weapon: 'sword', vol: 0.35 * _pk, peer: true, k: _pk }
      : { oi: c.box.oi, x: c.x, y: y, gy: c.y, ang: dir, weapon: 'sword', vol: 0.35 });
    if (wr && !wr.broke && c.face !== 'n') {
      var wtilt = ((_propSlashFlip++ & 1) ? 1 : -1) * (0.38 + Math.random() * 0.14);
      markProp(S, { kind: 'slash', id: c.id, oi: c.box.oi, x: c.x, y: y, gy: c.y, face: c.face,
        ang: dir + Math.PI / 2 + wtilt, ttl: 20000 });
    }
    return c;
  }
  spawnPropDebris(S, { id: c.id, x: c.x, y: y, gy: c.y, ang: dir, weapon: 'sword' });
  if (_pk > 0.02) propImpactSound(c.id, 0.35 * _pk);
  if (c.face !== 'n') {
    /* Across the swing, not along it: the edge travels tangentially, so the
       cut runs perpendicular to the line from the swinger to the contact --
       level on a face you are standing in front of, upright on a side face --
       tipped either way in turn so a flurry reads as separate cuts. */
    var tilt = ((_propSlashFlip++ & 1) ? 1 : -1) * (0.38 + Math.random() * 0.14);
    markProp(S, { kind: 'slash', id: c.id, x: c.x, y: y, gy: c.y, face: c.face,
      ang: dir + Math.PI / 2 + tilt, ttl: 4500 });
  }
  return c;
}

/* ═══ v2.3.2731: AN ARROW THAT BROKE ON WHAT IT HIT ═══
   Queued as a fact -- where it hit (x/y as drawn), the ground under that
   (gy), the heading -- and drawn by effectsRenderer: the head drops, the
   fletched half kicks back toward the shooter end over end, a few splinters.
   The dry crack is the material mixer's bone sample, which is the one sound in
   the library that is a snap.  Whether an arrow breaks is data/arrowSnap.js;
   what it did to its target was already done by the time this is called. */
export function queueArrowSnap(S, x, y, gy, ang, vol) {
  if (!S || !Number.isFinite(x) || !Number.isFinite(y)) return;
  if (!S._arrowSnaps) S._arrowSnaps = [];
  S._arrowSnaps.push({ x: x, y: y, gy: Number.isFinite(gy) ? gy : y + 20,
    ang: Number.isFinite(ang) ? ang : 0, t0: Date.now(), zone: S.currentZone });
  if (S._arrowSnaps.length > 12) S._arrowSnaps.splice(0, S._arrowSnaps.length - 12);
  try { BT_AUDIO.swordHit({ vol: vol != null ? vol : 0.26 }, 'bone'); } catch (e) { /* audio is best-effort */ }
}

/* v2.3.2843: no HIT site calls this any more -- the material reaction's
   landed pieces are the on-hit mark (rendering/hitMaterialFx.js).  Kept, and
   exported, for a mark that is not a hit (the groundSplatter pool it feeds
   still carries the kill splatter).
   spawnGroundDecal: one persistent mark at the monster's feet.  Rides
   the EXISTING S.groundSplatter array (cap 80, TTL/fade in
   effectsRenderer + stateCleanup) — on-hit marks are small and
   probabilistic (50%) so a fight doesn't flush the cap; kills keep
   their bigger multi-mark burst at the call site.  `color` may
   override the material decal tint (element kills). */
export function spawnGroundDecal(S, x, y, arch, opts) {
  if (!S) return;
  var o = opts || {};
  if (o.chance != null && Math.random() > o.chance) return;
  var mat = hitMaterialOf(arch);
  if (!S.groundSplatter) S.groundSplatter = [];
  S.groundSplatter.push({
    x: x + (Math.random() - 0.5) * (o.spread != null ? o.spread : 18),
    y: y + (Math.random() - 0.5) * (o.spread != null ? o.spread : 12),
    color: o.color || mat.decal,
    size: o.size != null ? o.size : 4 + Math.random() * 4,
    ts: Date.now(),
    element: o.element || null,
  });
  if (S.groundSplatter.length > 80) S.groundSplatter.splice(0, S.groundSplatter.length - 80);
}

/* ═══ v2.3.5206: WHAT A FIGHT LEFT ON THE PLACE YOU LEAVE (card L) ═══
   Each of these is a place's, and goes at the zone door (resetOn.js):
   - the marks on the ground carry no zone, so for their 8 s (stateCleanup)
     they lay on the new map where the old one had them;
   - the other players' damage numbers still queued: releasePeerDamage's own
     zone check drops them a frame later with the same two values, and stays
     as the off-ramp (`?combatreset=0`);
   - the per-monster damage mirror names the old place's monsters, and only
     a kill ever took an entry out (applyMeleeLifesteal), so it only grew. */
function leavePlaceFight(S) {
  S.groundSplatter = [];
  S._peerDmgQueue = {};
  S._peerDmgLastRel = {};
  S._dmgFromMonster = null;
  _swingHits.delete(S);
}
resetOn('zone', leavePlaceFight, 'combat');

export {
  trackSwingHit,
  clearSwingHitFlags,
  pushDmgPopup,
  monsterPopupY,
  heroPopupY,   /* v2.3.3026 */
  peerPopupY,   /* v2.3.3026 */
  BUILD_LABELS,
  BUILD_ICONS,
  peerDmgKey,
  enqueuePeerDamage,
  releasePeerDamage,
  pushStatIncreaseNotice,
  addBuildProg,
  addBuildUse,
  distributeKillXpToBuild,
  isAttackInShieldArc,
  trackMonsterDamage,
  applyMeleeLifesteal,
};
