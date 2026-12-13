/* ═══ PROJECTILES — arrow + slime projectile simulation ═══ */
/* ═══════════════════════════════════════════════════════════════════════════
   v2.3.2426: A PROJECTILE HITS WHAT ITS PATH CROSSES, NOT WHAT IT LANDS ON
   ═══════════════════════════════════════════════════════════════════════════
   Owner: "Also check hit detection I'm not sure it's accurate."  It was not.

   Both impact tests below used to measure from the arrow's CURRENT position
   only, once per frame:  dist(target, a._renderX/Y) < radius.  But an arrow
   advances  8 * bowRangeMult * _dtScale  px between frames — _dtScale is
   clamped to 3 (BroTown.jsx) and bowRangeMult caps at 2.0 ("arrows fly twice
   as far/fast at the cap", gameSystems.js) — so the step runs from 8px to
   48px against a 22px PvP radius and an 18px default monster radius.  Once
   the step is longer than the chord the path cuts through the hitbox, the
   arrow is sampled on ONE SIDE of the target and then the other, and the hit
   is simply never seen.

   MEASURED before this changed (tools/qa/mp/mp-hitsweep.mjs, ten shots per
   cell, every shot aimed so its flight line passes inside the 22px hitbox so
   that 100% is the correct answer): 101/150.  Traced frame by frame, the
   clearest were shots whose line passed 0px from the centre — dead through
   the middle — whose nearest frame sample was 24.6px away.  Grazing shots
   failed first and at half the step, which is the "I clipped them and nothing
   happened" report exactly.

   IT MATTERS MOST FOR PvP, where there is no second chance: a ranged PvP hit
   is decided ENTIRELY here.  This test is what emits player_attack at all,
   and the worker only CLAMPS that claim (_resolvePvPAttack's range/arc caps)
   — it never re-simulates the projectile.  A miss here is final.

   So the question becomes the honest one: how close did the arrow's PATH come
   this frame, not how close did it happen to be sampled.  That is the segment
   from where it was last frame to where it is now.

   THIS IS NOT A RANGE OR SIZE BUFF.  Radii are untouched; a shot that never
   entered the hitbox still misses.  What changes is only that a shot which
   went through it is no longer lost to the frame clock — so hit rates rise
   for FAST arrows and on LOW frame rates, and are unchanged at 60fps with a
   plain bow, where the 8px step never straddled anything. */
/* Where the closest approach happened, written by _segGap so a caller can put
   the impact at the point the arrow actually crossed rather than at wherever
   the frame clock left it.  Module scope, overwritten per call: this runs per
   arrow per monster per frame and an allocation here is the kind of per-frame
   garbage v2.3.2331 spent a version removing. */
var _segHitX = 0, _segHitY = 0;
/* ═══════════════════════════════════════════════════════════════════════════
   v2.3.2433: THE HITBOX IS THE SPRITE YOU CAN SEE
   ═══════════════════════════════════════════════════════════════════════════
   Owner: "I do think you should change the arrow hitbox to match the px sprite
   size.  Same with magic projectiles (if there's any difference there)."

   There is a difference, and MEASURED, it is the arrow alone.  Every impact
   test here treats the projectile as a POINT at its anchor and compares that
   against a radius standing for the TARGET.  Resolve what each projectile is
   actually drawn at (frame size x the renderer's own scale) and the radii
   already in the file line up almost exactly with "the player's body, 22px,
   plus the projectile's drawn half-THICKNESS":

     projectile        drawn WxH     half-thick   radius here   22 + half
     arrow (pine)      52.5 x 13.1          6.6            22        28.6
     magic bolt        39.1 x 23.0         11.5            34        33.5
     bow special       53.4 x 21.8         10.9            33        32.9

   Magic is within half a pixel.  The bow special is within a tenth.  The plain
   arrow is the one that never had its own size added -- and it is the one the
   owner has been shooting.  So this is not a new rule being invented, it is
   the rule the other three already follow, applied to the fourth.

   AND THE BIGGER MISS IS LENGTH, which none of them had.  An arrow is drawn
   52.5px long: its tip leads the tested point by 28.5px and its tail trails it
   by 24px, and not one of those pixels was ever tested.  A shot whose drawn
   arrowhead visibly buried itself in a monster missed if the ANCHOR had not
   arrived yet.  A circle cannot express that -- the arrow is 4:1 -- so the
   projectile becomes a CAPSULE: its drawn body, swept along the segment it
   travelled this frame (v2.3.2426), against the target's circle.

   RADII NEVER SHRINK.  The effective radius is max(what it was, 22 + half),
   so magic and both specials keep the exact numbers they have today and only
   the arrow moves (22 -> 28.6).  The ×1.5 special allowance (v2.3.222) is
   untouched.  Nothing here is a stealth rebalance in the quiet direction.

   LITERALS, NOT IMPORTS.  These numbers are the renderer's (ARROW_PINE.lenPx
   and .anchor, MAGIC_BOLT_ANCHOR and its 0.18, ARROW_SPECIAL/MAGIC_SPECIAL
   .scale and .anchor, all in effectsRenderer.js) resolved against the sheets
   in public/sprites/projectiles/.  They are copied rather than imported for
   the reason BOW_RELEASE_MS is (see the nock comment below): game/ does not
   import from rendering/.  IF THE ART IS RECUT OR RESCALED, THESE MOVE WITH
   IT -- that is the standing cost of the copy, and it is written here so the
   next person re-cutting a sheet knows to look. */
/* ═══ v2.3.2473: AN ARROW FLIES THREE TIMES AS FAST ═══
 * Owner (backlog §2.5): 8 px/frame -- 480 px/s at 60fps -- crossed the bow's
 * own 675px reach in 1.4 seconds, which reads as a lobbed stone rather than a
 * loosed arrow, and is most of why a moving target had to be led by a body
 * width.  24 px/frame is 1440 px/s: the full reach in under half a second.
 *
 * THREE GUARDS ARE MEASURED AGAINST THIS NUMBER and all three still hold:
 *   - the sweep cap in _segGap (200px): the fastest legitimate advance is
 *     ARROW_SPEED_PX x the Longshot cap 2.0 x _dtScale's clamp 3 = 144px, so
 *     the cap still separates flight from a teleport.  The margin is thinner
 *     than it was (144 vs 48) and is written out at the cap itself.
 *   - the trail's own teleport check (effectsRenderer, raised with this).
 *   - mp-arrowdt, which measures px/second and therefore only needed its
 *     sample window shortening -- its claim is frame-rate independence, which
 *     is a property of the integrator and not of this constant.
 * The SERVER needs nothing: it never simulates a projectile and has no
 * travel-time check (server/src/combat.js only gates zone, cadence and damage),
 * so speed is client-only with no anticheat coupling.
 * Range is untouched -- the 675px plant cap governs reach, not speed. */
export var ARROW_SPEED_PX = 24;
var PROJ_BODY = {
  /* back = anchor.x * drawnW, front = (1 - anchor.x) * drawnW, half = drawnH / 2 */
  arrow:        { back: 24.0, front: 28.5, half: 6.6 },   /* 128x32  @ 52.5/128, anchor .457 */
  magicBolt:    { back: 26.9, front: 12.2, half: 11.5 },  /* 217x128 @ 0.18,     anchor .688 */
  arrowSpecial: { back: 28.9, front: 33.9, half: 12.8 },  /* v2.3.2511: 314x128 @ 0.20 (was 0.17), anchor .460 */
  /* v2.3.2847: the special is now DRAWN as the pine arrow at 62.8 px (hotArrowFx
     HOT_LEN, the painted sheet's own length) -- pivot .457, so back 28.7 / front
     34.1 -- inside a heat aura built to reach this 12.8 half.  The row is left
     as it is on purpose: the picture was sized to the capsule, so the hit test
     does not move.  If HOT_LEN or the aura changes, re-read this row. */
  magicSpecial: { back: 42.6, front: 24.0, half: 19.2 },  /* 222x128 @ 0.30,     anchor .639 */
};
/* v2.3.2842: the one-bolt staff special is the basic bolt's art drawn
   STAFF_BIG_BOLT_SCALE bigger (effectsRenderer), so its hit body is that bolt's
   body scaled the same -- the drawn bolt and the tested bolt stay one shape. */
PROJ_BODY.magicBig = {
  back: PROJ_BODY.magicBolt.back * STAFF_BIG_BOLT_SCALE,
  front: PROJ_BODY.magicBolt.front * STAFF_BIG_BOLT_SCALE,
  half: PROJ_BODY.magicBolt.half * STAFF_BIG_BOLT_SCALE,
};
/* ═══ v2.3.3489: HOW FAR PAST WHERE IT COMES DOWN AN ARROW STILL HITS ═══
   An arrow comes down short of the screen's edge (arrowEdge.js), and the gate
   counts a monster only as far as the arrow is sure to reach (monsterCombat).
   Its head leads its point by PROJ_BODY.arrow.front, and the last frame it is
   tested on leaves its point within one 60 fps step of where it comes down --
   ARROW_SPEED_PX x its range multiplier, the step this file takes -- so a
   body that begins this far past that point is always met.  Negative for a
   long-range bow, whose step outruns its head. */
export function arrowSureReachPast(rangeMult) {
  return PROJ_BODY.arrow.front - ARROW_SPEED_PX * (rangeMult > 0 ? rangeMult : 1);
}
/* ═══ v2.3.2473: THE HIT RADIUS, IN ONE PLACE ═══
 * Lifted verbatim out of the per-monster loop below so the BOW'S NEW SIGHT GATE
 * (firstSightHit, under this) can ask the same question the hit test answers.
 * A gate that decided "the line is on him" with its own copy of these numbers
 * would be right the day it shipped and wrong the next time one of them moved
 * -- and the whole promise of the gate is that a shot it lets go is a shot that
 * connects.  Same failure shape as the aim ladder (combatHelpers' own note).
 *
 * `opts` carries the two multipliers that used to read off the projectile:
 * { isStaff, isSpecial }.  Everything else is the monster.
 */
export var SPECIAL_HIT_R_MULT = 3;   /* v2.3.222: special arrow has 3x damage radius */
/* v2.3.2511: and it may not reach more than half the special arrow's own drawn
   length past the monster's own circle.  The special is drawn 62.8 world px
   long (PROJ_BODY.arrowSpecial: a 314px sheet at ARROW_SPECIAL.scale 0.20), so
   half of it is 31.4 -- see the cap at the bottom of monsterProjRadius.  If the
   art is rescaled, this moves with it, exactly as the PROJ_BODY row does.
   v2.3.2847: the white-hot special (hotArrowFx) is drawn at the same 62.8. */
export var SPECIAL_HIT_R_CAP_PX = 31;
export function monsterProjRadius(m, S, opts) {
  var _archProj = hitShapeOf(m.archetype || m.type);
  /* ═══ v2.3.2243: MAGIC HITS AS WIDE AS AN ARROW ═══
     Owner: "Magic attack radius will be nerfed to be same as
     bow."  The staff bolt used to carry its own, wider radius
     per archetype (30/38/40/44/50 vs the arrow's 18/27/26/32/40)
     -- the splash was the staff's identity.  Now both weapons
     read the ARROW column; the per-archetype numbers below are
     the measured body sizes and stay.  Detonation (staffAoeMult)
     and the x3 special still multiply the new base, so the
     channel is nerfed with it rather than silently deleted. */
  var _hitR = 18;
  if (_archProj === 'fodder') {
    /* Slime body is wider than the 18 px default — bump
       the radius so arrows that visually hit the body
       register.  Same intuition as the melee bonus.
       v2.3.1824: 26 -> 27, the blob's measured half-width in
       world px (48 frame-px * 0.75 * 1.5 / 2).  A small change,
       but it is now a MEASURED number rather than a guess, and
       it is paired with the anchor fix that finally puts the
       centre it is measured from in the right place.
       ═══ v2.3.2511: 27 -> 25, AND THE MEASUREMENT COVERS BOTH AXES ═══
       Owner (backlog §2.5): arrows register on slimes they clearly miss.
       Re-measured with tools/gear/measure-monster-body.mjs, which decodes the
       shipped sheets frame by frame rather than trusting the arithmetic in the
       line above: slime-idle-v5 is 24 frames, widths min 34 / median 48 / max
       54 frame-px, and the blob is 41 frame-px tall (the same number
       monsterBodyOffsetY's own derivation uses).  So 27 was right about ONE
       axis -- the median frame's half-WIDTH -- and the body is an ellipse with
       half-axes 27 across and 23 up.  A single circle at the larger axis is
       46% too generous vertically before the arrow's own 6.6px half-thickness
       is even added on top, which is the "passed clean over its head and
       counted" the owner is describing.
       25 is the mean of the two half-axes: the fairest single circle for that
       ellipse, and still wider than the blob in its squashed frames.  With the
       plain arrow's 6.6px capsule the effective radius is 31.6 -- an arrow
       whose drawn EDGE touches the drawn blob, which is what a hit should
       mean. */
    _hitR = 25;   /* v2.3.2243: was staff 38.  v2.3.2511: 27 -> 25, measured */
  } else if (_archProj === 'fireGoblin') {
    _hitR = 26;   /* v2.3.2243: was staff 40 */
  } else if (_archProj === 'snowman') {
    _hitR = 32;   /* v2.3.2243: was staff 44 */
  } else if (_archProj === 'mummy') {
    _hitR = 40;   /* v2.3.2243: was staff 50 */
  } else if (_archProj === 'skeleton') {
    /* v2.3.2229: 1.25x with the sprite (liveScalePx 96 -> 120).
       Bow shots at a skeleton were already the tightest fit in
       the game -- v2.3.1111's note names mummy/skeleton as the
       case where a mis-aimed shot missed outright -- so a bigger
       figure over an unchanged 40px circle would have been a
       visible regression, not a cosmetic one. */
    _hitR = 50;   /* v2.3.2243: was staff 63 */
  } else {
    /* v2.3.1536: sprite-less archetypes (the dungeon roster --
       brute / swarm / sentinel / volatile / stalker / hexer)
       render as a 48px-radius circle but had no case here, so
       they kept the bare 18 default and a visibly-connecting
       shot passed through (owner: "the special arrow correctly
       hits the slime but not the procedural ones").  Match the
       drawn body; keep the default for anything that returns 0. */
    var _procR = monsterProceduralRadius(_archProj);
    if (_procR > 0) _hitR = Math.max(_hitR, _procR);
  }
  /* v2.3.3556: a dungeon's boss is drawn bossSizeK(m) times its size
     (gameSystems.js: twice your height), and is hit where it is drawn */
  _hitR *= bossSizeK(m);
  /* v2.3.1136: Detonation channel widens staff bolt blasts
     (+0.7%/pt, cap +69.3%) before the special multiplier. */
  if (opts && opts.isStaff && S && S.rpg) _hitR *= staffAoeMult(S.rpg);
  /* v2.3.222: special arrow has 3x damage radius.
     ═══ v2.3.2511: ...UP TO A CAP TIED TO THE ART ═══
     Owner (backlog §2.5): cap the special's radius multiplier.  A bare x3 is
     not a radius, it is a compounding one -- it scales with whatever the
     monster's own circle already is -- so the biggest targets got the biggest
     blasts and the smallest got the most absurd ones.  Measured against the
     shipped sprites: a slime's drawn body is 54 world px across, and x3 on the
     old 27 gave an 81px radius plus the special arrow's 10.9px half-thickness
     = 92, which is three and a half blob-widths of reach for a shot the player
     sees as one arrow.  A skeleton's 50 gave 150, wider than the skeleton is
     tall (120).
     THE CAP IS THE PROJECTILE'S OWN DRAWN BODY.  The special arrow is drawn
     62.8 world px long (PROJ_BODY.arrowSpecial, back 28.9 + front 33.9, after
     v2.3.2511's own scale bump), so its blast may reach at most half that --
     31px -- beyond the monster's own circle.  The rule is then "you can hit what the arrow could plausibly
     sweep", which is a sentence the art can be re-measured against, rather
     than a multiplier nobody can picture.
     x3 still applies wherever it is the smaller of the two, so nothing with a
     small circle loses its buff: the cap only bites above _hitR 15.5.
     Effective radii after this, the capsule's 12.8 included -- slime 69 (was
     92), fire goblin 70, snowman 76, mummy 84, skeleton 94 (was 161). */
  /* v2.3.2842: ...but not the one-bolt staff special (`big`).  Its reach is
     its own drawn body -- PROJ_BODY.magicBig, 1.7x a basic bolt's, which the
     capsule test adds on top of this radius -- so it connects when the bolt
     you can see touches the monster, the rule every other bolt follows.  With
     the x3 as well, its crash (drawn where the orb was, v2.3.2505) went off
     ~50 px short of a slime, in open air. */
  if (opts && opts.isSpecial && !opts.big) {
    _hitR = Math.min(_hitR * SPECIAL_HIT_R_MULT, _hitR + SPECIAL_HIT_R_CAP_PX);
  }
  return _hitR;
}

/* Which body a projectile is drawn with.  Mirrors the branch order in
   effectsRenderer's projectile pass: special first, then staff-vs-bow.  `ice`
   rides with staff because it is the legacy "draw as orb" toggle every staff
   special carries (v2.3.1396). */
function _projBody(a) {
  if (a.big) return PROJ_BODY.magicBig;   /* v2.3.2842: before the special row -- it is drawn as a bolt */
  var staff = !!(a.isStaff || a._isStaffProj || a.ice);
  if (a.isSpecial) return staff ? PROJ_BODY.magicSpecial : PROJ_BODY.arrowSpecial;
  return staff ? PROJ_BODY.magicBolt : PROJ_BODY.arrow;
}
/* The capsule this projectile swept this frame: its drawn body (back..front
   along its heading) carried from last frame's anchor to this one's.  Written
   into module scope for the same no-allocation-per-frame reason as _segHit. */
var PVP_BODY_R = 22;
var _capAx = 0, _capAy = 0, _capBx = 0, _capBy = 0;
function _projCapsule(a) {
  var bd = _projBody(a);
  var c = Math.cos(a.ang), s2 = Math.sin(a.ang);
  var px = (a._prevX != null ? a._prevX : a._renderX);
  var py = (a._prevY != null ? a._prevY : a._renderY);
  _capAx = px - c * bd.back;  _capAy = py - s2 * bd.back;
  _capBx = a._renderX + c * bd.front;  _capBy = a._renderY + s2 * bd.front;
  return bd.half;
}
/* ═══ v2.3.2844: WHERE A SHOT LANDS IN THE BODY IT HIT ═══
   The hit test is a circle round the body (monsterProjRadius); the landing is
   a point IN it.  LAND_CORE is the half-width and half-height of the region a
   shot lands in, round the body centre monsterBodyOffsetY publishes (world px,
   read off the same sprite measurements as the stuck-arrow table this replaced:
   the slime's blob is 27 x 23 half-axes, the mummy and skeleton are tall and
   thin).
   v2.3.2845: ...round the TORSO (gameSystems monsterTorsoY), which is where a
   locked shot is aimed now too.  On the tall figures the body centre is the
   skeleton's knees (owner: "The arrows are grouping around the skeleton's
   knee.  Center it on the torso"); the slime, snowman and fire goblin were
   already centred and are unchanged.  The tall figures' regions are their
   measured torsos: the skeleton's ribcage 95-118 round 100 (its thin lumbar
   spine below is no place to hang a shaft), the mummy's chest 60-88, the
   fishman's 50-88, the rock egg's middle.  Both the centre and the region are
   scaled by the size the figure is drawn at (combatHelpers monsterDrawScale:
   1 except on the World View and v2.3.2745's dunes depth preview).
   A landing point is drawn from it with a triangular spread -- mostly
   near the middle, now and then out toward the edge of the core -- and then
   kept within LAND_TURN of the shot's own line, so a shot arrives at it rather
   than visibly steering: a few degrees for a bolt, fewer for an arrow, whose
   shaft is drawn at its flight angle when it sticks. */
var LAND_CORE = { fodder: [10, 7], fireGoblin: [8, 12], snowman: [10, 9], mummy: [8, 11], skeleton: [8, 11],
  stormEye: [10, 10] /* v2.3.4356: the storm eye's ball */, fishman: [16, 13] /* v2.3.4355: the water frog, a wide body (its half-width ~55) */, bogLurker: [16, 12] /* v2.3.4357: the great rotcap */, mireWisp: [11, 8] /* ...and the ordinary one */, rockmonster: [18, 13] /* v2.3.4358: the rock golem, wide and low */, thornShambler: [18, 13] };   /* v2.3.2845: + the tall figures' torsos */
var LAND_TURN_BOLT = 0.25;    /* tan(14 deg) */
var LAND_TURN_ARROW = 0.14;   /* tan(8 deg) */
var LAND_MAX_MS = 700;        /* a safety cap, not a pace: at 60 fps the longest landing (a skeleton, ~60 px) takes ~200 ms */
function _tri() { return Math.random() + Math.random() - 1; }
function _landCore(m, S) {
  var core = LAND_CORE[hitShapeOf(m.archetype || m.type)];
  if (core) {
    var k = monsterDrawScale(m, S && S.currentZone);   /* v2.3.2845 */
    return k === 1 ? core : [core[0] * k, core[1] * k];
  }
  /* sprite-less dungeon shapes and the other sprite variants: a share of the
     body circle across, and of the centre height up */
  var r = monsterProjRadius(m, S, null);
  var bo = (monsterBodyOffsetY(m.archetype || m.type) || 0) * bossSizeK(m);   /* v2.3.3556: x a boss's size */
  return [Math.max(5, Math.min(14, r * 0.3)), Math.max(5, Math.min(18, (bo > 0 ? bo : r) * 0.3))];
}
/* Where a shot whose tip (a bolt: its centre) is at (tipX, tipY) lands in
   monster `m`: world coordinates plus the monster's own position they were
   measured from, so the landing can ride the monster.  `ahead` is false when
   the tip is already at or past the point -- an arrow's 24 px step often
   carries it deep on the very frame it hits, sometimes clean past the centre
   -- and the hit is then put on screen at the point straight away, not at the
   overshot tip (that pinned slime shafts 25 px out on the FAR side).
   ACROSS THE LINE: a bolt is drawn flying the whole way in, so it may only
   bend LAND_TURN_BOLT; an arrow lands within a frame of its hit, and its
   flying sprite is gone on the frame its shaft appears, so its shaft may sit
   anywhere across most of the core -- otherwise a level shot at a tall
   skeleton pins every shaft at the same height (measured: all five within
   2 px), which is the one-spot look this replaces. */
function _pickLanding(S, a, m, tipX, tipY) {
  var mx = (typeof m.renderX === 'number') ? m.renderX : m.x;
  var my = (typeof m.renderY === 'number') ? m.renderY : m.y;
  var core = _landCore(m, S);
  var lx = mx + _tri() * core[0];
  var ly = my - torsoLift(m, S && S.currentZone) + _tri() * core[1];   /* v2.3.2845: round the torso */
  var ux = Math.cos(a.ang), uy = Math.sin(a.ang);
  var s = (lx - tipX) * ux + (ly - tipY) * uy;     /* ahead, along the line */
  var l = (ly - tipY) * ux - (lx - tipX) * uy;     /* across it */
  var lim = a.isStaff ? Math.max(0, s) * LAND_TURN_BOLT
    /* the core's own half-width across this line, most of it */
    : Math.max(Math.max(0, s) * LAND_TURN_ARROW, 0.7 * Math.sqrt(core[0] * uy * core[0] * uy + core[1] * ux * core[1] * ux));
  if (l > lim) l = lim; else if (l < -lim) l = -lim;
  return { x: tipX + ux * s - uy * l, y: tipY + uy * s + ux * l, mx: mx, my: my, ahead: s > 2 };
}
/* ═══ v2.3.2845: THE CIRCLE A SHOT MUST TOUCH SITS WHERE IT WAS AIMED ═══
   A locked shot is aimed at the torso now (combatHelpers lockShotPoint), and
   the hit circle was centred on the hitbox centre below it -- 40 px lower on
   a skeleton.  A shot aimed 40 px above a circle's centre has 40 px less room
   on one side: measured in mp-hitreal, a mummy that drifted 20 px across a
   torso shot let it through its chest without a hit, where the old aim at the
   centre had room to spare.  So the monster a shot was AIMED AT tests a circle
   of the same radius centred on the point it was aimed at: exactly the room
   the old aim had, round the new point.  Every other monster the shot meets,
   and every shot the player aims by hand, tests the circle where it always
   was.  `a._aimAt` is stamped wherever the flight line is resolved from the
   lock (updateArrows); the sight gate passes the same thing as opts.aimAt. */
function _projCentreLift(S, a, m) {
  if (a && a._aimAt != null && a._aimAt === m.id) return torsoLift(m, S && S.currentZone);
  return (monsterBodyOffsetY(hitShapeOf(m.archetype || m.type)) || 0) * bossSizeK(m);   /* v2.3.3556: x a boss's size */
}
/* A hit, on screen, at the point (tx, ty) where the shot landed: the monster's
   recoil and flash (v2.3.2200), its material (v2.3.2843), the sound of what was
   hit (v2.3.2511), a bolt's crash (v2.3.2505 / v2.3.2841) and a plain arrow's
   stuck shaft (v2.3.2511).  Every one of these used to run inline on the frame
   the hit registered, at the hit circle; `fx` carries what that frame knew.
   Called once per hit: from the landing flight, from the stuckIn branch for a
   bow special, or straight away for a shot that does not stop (it pierces). */
function _projImpactFx(S, a, m, fx, tx, ty) {
  var arch = fx.arch || m.archetype || m.type;   /* what it was when the hit landed (a mummy unwraps in between) */
  var now = Date.now();
  /* v2.3.2200: every archetype recoils (squash fallback covers sheet-less
     monsters) and flashes -- mirrors the melee path */
  if (m.curHp > 0) {
    m._hitAnimStart = now;
    m._hitAnimEnd = now + (arch === 'snowman' ? 600 : 400);
  }
  m._hitFlash = now;
  /* v2.3.2841: the staff cast draws a bolt eased off the crystal over its first
     40 px; a crash inside that stretch is drawn where the orb was SEEN, which
     is the real point plus the drawing offset still left */
  var vdx = (fx.staff && Number.isFinite(a._fxResX)) ? a._fxResX : 0;
  var vdy = (fx.staff && Number.isFinite(a._fxResY)) ? a._fxResY : 0;
  /* v2.3.2843: AN ARROW PUNCHES, A BOLT BLASTS -- the material leaves from
     where the shot landed; the pieces that come down are the ground mark */
  spawnHitDebris(S, m, a.ang, {
    mine: true,   /* v2.3.3985: your shot's travel, written down for its death (deathBlow.js) */
    weapon: fx.bolt ? 'bolt' : 'arrow', big: fx.big, elem: fx.elem, arch: arch,
    hitX: tx + vdx, hitY: ty + vdy,
  });
  /* v2.3.2511: an arrow sounds like what it hit; magic keeps its own voice on
     top, with the material under it (the long note at the hit block)
     v2.3.3001: the material is a VOICE now (hitSounds.js monsterHitSfx,
     BT_AUDIO.HIT_VOICES) -- and a snowman's is 'snow', his snowball thud with
     a crunch.  This used to play that thud here AND swordHit('snow'), which
     had no snow sample and fell to the slime's flesh thud: every arrow or bolt
     into a snowman sounded like two hits, one of them a slime's. */
  if (fx.staff) {
    try { BT_AUDIO.magicHit({ vol: 0.3 }); } catch (e) { /* audio is best-effort */ }
    monsterHitSfx(m, 0.22, 'bolt', fx.snd);
  } else {
    monsterHitSfx(m, 0.6, 'arrow', fx.snd, mcHitPitch(S, Date.now()));   /* v2.3.4615: a semitone higher a quick hit, on the trial */
  }
  if (fx.staff) {
    /* v2.3.2505: the crash where the orb is.  v2.3.2730: through combatHelpers'
       orbCrashFx, the one a bolt stopped by a prop uses too; v2.3.2841: which
       carries the staff cast's restyle -- pixel rings, and the hot-to-cool
       burst in place of the 22 flat dots.  v2.3.2842: the one-bolt special's
       crash runs bigger (`big`).  v2.3.2849: and it EXPLODES -- the worker
       hits every other monster within STAFF_BIG_BOLT_BLAST_PX (x Detonation,
       the same staffAoeMult it scales by), so the crash draws that reach as a
       ring: the area you see is the area that was hit. */
    orbCrashFx(S, tx, ty, fx.orbColor, { elem: fx.elem, vdx: vdx, vdy: vdy, big: !!fx.bigBolt,
      blastR: fx.bigBolt ? STAFF_BIG_BOLT_BLAST_PX * staffAoeMult(S.rpg || {}) : 0 });
    staffFeelImpact(S, a, tx + vdx, ty + vdy);   /* v2.3.4803: a gathered bolt's ring of force, sized by its stage (game/staffFeel.js) */
  }
  if (fx.stub) {
    if (fx.snap) {
      /* v2.3.2731: one arrow in eight SNAPS instead -- the break is drawn at
         the arrow's pivot (queueArrowSnap), which lands a head-length behind
         its tip */
      var fr = _projBody(a).front;
      queueArrowSnap(S, tx - Math.cos(a.ang) * fr, ty - Math.sin(a.ang) * fr,
        (typeof m.renderY === 'number') ? m.renderY : m.y, a.ang);
    } else {
      /* v2.3.2511: one arrow, not two -- a plain arrow leaves its shaft, pinned
         by its cut end at the point it landed (effectsRenderer draws it at the
         monster's own x/y plus this offset, headless: the head is in the body) */
      if (!m._stuckArrows) m._stuckArrows = [];
      /* v2.3.2891: not into a corpse.  Owner: "Arrows stuck in monsters
         persist even after death."  The killing arrow's impact runs after the
         monster is already down; its shaft would sit on the dead body until
         the respawn cleared it (effectsRenderer also skips the dead). */
      if (m.alive !== false && !(m.curHp <= 0) && m._stuckArrows.length < 12) {
        /* v2.3.2923: + arch and born, so effectsRenderer can open a wound of the
           monster's own material round the shaft (and wobble it on arrival) --
           owner: "it looks like a headless arrow was just stickered on top of
           the slime". */
        m._stuckArrows.push({ ang: a.ang, ox: tx - m.x, oy: ty - m.y, isStaff: false, color: fx.stubColor,
          arch: arch, born: now, seed: Math.random() });
      }
    }
  }
}
/* ═══ v2.3.2701: A MONSTER STANDING IN A ROCK IS STILL A TARGET ═══
   v2.3.2699 stopped an arrow at the first footprint its step entered.  Right
   for an empty rock, wrong for one with a monster in it.  The worker spawns
   and leashes monsters without looking at geometry -- server/src/props.js:
   "one WILL end up inside a footprint" -- and its own rule for that case is
   that an endpoint inside a box never blocks, because otherwise the monster
   becomes "an invincible turret -- unable to be answered and still able to
   swing".  Its snowballs still fly out (the launch-inside rule), so v2.3.2699
   had built exactly that turret for anyone holding a bow or a staff.
   mp-lockaim found it: its due-west shot from the town plaza puts the slime
   153px inside the footprint west of spawn, and the arrow planted on the wall.

   So a footprint lets an arrow in when it holds what the arrow is flying AT:
   a live monster whose feet are in the box and whose hit circle the arrow's
   line crosses, ahead of it.  Same centre and radius as the hit test, so "on
   the line" here means what "hit" means there.  A monster off to one side of
   the line does not open the box, and an empty box stops the arrow at its
   face as before.  Asked only on a frame the arrow reaches a face. */
function _quarryInBox(S, a, b) {
  var list = S.monsters;
  if (!b || !list || !list.length) return false;
  var c = Math.cos(a.ang), s2 = Math.sin(a.ang);
  var px = (a._prevX != null ? a._prevX : a._renderX);
  var py = (a._prevY != null ? a._prevY : a._renderY);
  var half = _projBody(a).half;
  for (var i = 0; i < list.length; i++) {
    var m = list[i];
    if (!m || !m.alive || isIntangible(m) || (a.hitIds && a.hitIds.has(m.id))) continue;
    var fx = (typeof m.renderX === 'number') ? m.renderX : m.x;
    var fy = (typeof m.renderY === 'number') ? m.renderY : m.y;
    if (!(fx >= b.x0 && fx <= b.x1 && fy >= b.y0 && fy <= b.y1)) continue;
    var r = monsterProjRadius(m, S, a) + half;
    var vx = fx - px, vy = (fy - _projCentreLift(S, a, m)) - py;   /* v2.3.2845: the hit test's own centre */
    if (vx * c + vy * s2 < -r) continue;              /* behind the arrow */
    if (Math.abs(vx * s2 - vy * c) < r) return true;  /* the line crosses its circle */
  }
  return false;
}
/* ═══ v2.3.2701: TOUCHING IS NOT ENOUGH IF A ROCK STANDS BETWEEN ═══
   The hit test sweeps the arrow's drawn body against a circle round the
   monster's drawn body -- both up in the air, where the sprites are.  A prop is
   a box on the floor, and across a thin one the two can meet.  The arrowhead
   leads the anchor by 28.5px, so on the frames just before the anchor reaches
   a rock the head is already inside it; and a monster's circle is centred on
   its drawn body, up to 23px above its feet, so one pressed to the far side
   of a rock is drawn up over it, toward the arrow.  How often either lands
   depends on the step length and on how high the bow's grip sits, but neither
   needs luck: mp-propshots' southward shot at a slime behind a 27px town rock
   landed through it on the pre-v2.3.2701 code.  The snowman's own snowballs,
   meanwhile, were refused by the worker in both directions.

   So a hit also has to pass the rule the worker applies to every monster hit
   on a player (server/src/props.js attackBlocked): no prop between the two
   GROUND points, an endpoint inside a box never counting -- which is also what
   keeps a monster standing IN a rock hittable here.  The arrow's point is the
   start of this frame's step: never on a face, and always somewhere the arrow
   actually was.  Asked only when a hit is about to land. */
function _rockBetween(S, a, ox, oy, fx, fy) {
  if (a._prevX == null || a._prevY == null) return false;
  return attackBlocked(S.currentZone, a._prevX - ox, a._prevY - oy, fx, fy, _shotSkipOf(a) || undefined);   /* v2.3.3206: not a low thing it flies over */
}
/* ═══ v2.3.3253: A STRAY SHOT THROUGH A PLAYER ASKS, ONCE ═══
   Owner: "I don't necessarily want stray projectiles to hit another player and
   have a red skull appear above the player just for that ... Maybe if a stray
   projectile hits a player a one time window pops up asking if you want to
   attack the player ... The window won't pop up again."

   A stray shot never hurt anyone: the PvP hit test below this file's monster
   loop looks only at the player you aim at or duel.  This asks the question
   instead (game/nmlAsk.js, ui/mobile/NmlAskCard.jsx) when one of YOUR shots --
   S.arrows holds only yours; the others' are S._remoteProjectiles -- passes
   through a player you could fight in No man's land who is not your aim: by
   the very test a real hit uses (the drawn capsule swept this frame, the same
   radius, not through a rock), so "it would have hit them" means what it says.
   The shot flies on and does them nothing.  nmlAsk keeps the rules: once per
   player, never over an open window, never in a duel (v2.3.3528: and no
   longer "never your attacker" -- hitting back goes through the window too).
   Asked only while you stand in No man's land (nmlHere), and of players drawn
   on your screen; the geometry first, the rule only for a player the shot
   crossed. */
function _nmlStrayShot(S, a, ox, goy) {
  if (!S.others || S._inDuel || !nmlAskOn(S) || nmlAskCurrent() || !nmlHere(S)) return;
  var lt = S.lockedTarget && S.lockedTarget.type === 'player' && S.lockedTarget.id != null ? String(S.lockedTarget.id) : null;
  var half = _projCapsule(a);
  var r = a.isStaff ? 34 : PVP_BODY_R;
  if (a.isSpecial) r *= 1.5;
  r = Math.max(r, PVP_BODY_R + half);
  var notDrawn = S._peersNotDrawn;
  for (var id in S.others) {
    if (id === lt || (notDrawn && notDrawn.has(id))) continue;
    /* v2.3.3268: a player you chose to attack (or a clone) is no stray: the
       hit test above tried them, and nothing is asked about them again */
    if (isLiveFighter(S, id)) continue;
    var o = S.others[id];
    if (!o) continue;
    var x = (typeof o.renderX === 'number') ? o.renderX : o.x;
    var y = (typeof o.renderY === 'number') ? o.renderY : o.y;
    if (typeof x !== 'number' || typeof y !== 'number') continue;
    if (_segGap(x, y - 24, _capAx, _capAy, _capBx, _capBy) >= r) continue;
    var gy = a._gdy ? y + playerGroundDy(S.currentZone, x, y) : y;
    if (_rockBetween(S, a, ox, goy, x, gy)) continue;
    if (nmlAsk(S, id, 'shot')) return;
  }
}
/* ═══ v2.3.3528: THE BOW'S LINE ON A PLAYER YOU HAVE NOT CHOSEN ASKS ═══
   The owner: "If a red skull player ... attacks, the other player can't attack
   back unless they lock on target ... Apply that there too.  But keep the
   behavior of needing to confirm the "attack" button that pops up in the
   window first".  A swing at a player you have not chosen asks (nmlAsk.js
   nmlSwingAsk), and so does a bolt through them (_nmlStrayShot, above) -- but
   the BOW looses only when its line is on something (firstSightHit), and a
   player you have not chosen is nothing to it: held at one with nothing else
   on its line it simply waited, so no arrow ever crossed them and nothing
   asked.  Now, while you hold the attack (or a special waits for its line),
   an empty line asks about the first player along it that the arrow would
   reach: the sight's own circle (their body, PVP_BODY_R + the arrow's half,
   24 px over their feet), within `maxLen` (the sight's), not behind a rock
   from your boots (`ground`: the sight's rock gate, boots to feet).  nmlAsk
   keeps the rules (once per answer, never over an open window, never in a
   duel; the one who attacked you included, as "Hit back").  The bow still
   looses nothing at them: a blow lands only once you choose Attack, and then
   they are on its line (a foe, sparTargets.js shotPlayerTargets).  True when
   it raised the window. */
export function nmlSightAsk(S, ox, oy, ang, maxLen, ground) {
  if (!S || !S.others || S._inDuel || !nmlAskOn(S) || nmlAskCurrent() || !nmlHere(S)) return false;
  if (typeof ox !== 'number' || typeof oy !== 'number' || !isFinite(ox) || !isFinite(oy) || !isFinite(ang) || !(maxLen > 0)) return false;
  var lt = S.lockedTarget && S.lockedTarget.type === 'player' && S.lockedTarget.id != null ? String(S.lockedTarget.id) : null;
  var dx = Math.cos(ang), dy = Math.sin(ang);
  var r = PVP_BODY_R + PROJ_BODY.arrow.half;
  var skip = shotSkip(null);
  var notDrawn = S._peersNotDrawn;
  var cands = [];
  for (var id in S.others) {
    if (id === lt || (notDrawn && notDrawn.has(id))) continue;
    /* a foe or a clone is on the line already (the sight's own list) */
    if (isLiveFighter(S, id)) continue;
    var o = S.others[id];
    if (!o) continue;
    var x = (typeof o.renderX === 'number' && isFinite(o.renderX)) ? o.renderX : o.x;
    var y = (typeof o.renderY === 'number' && isFinite(o.renderY)) ? o.renderY : o.y;
    if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) continue;
    var vx = x - ox, vy = (y - 24) - oy;
    var t = vx * dx + vy * dy;
    if (t < -r) continue;
    var perp2 = (vx * vx + vy * vy) - t * t;
    if (perp2 > r * r) continue;
    var enter = Math.max(0, t - Math.sqrt(Math.max(0, r * r - perp2)));
    if (enter > maxLen) continue;
    if (ground && S.currentZone && isFinite(ground.x) && isFinite(ground.y)
        && attackBlocked(S.currentZone, ground.x, ground.y, x, y + playerGroundDy(S.currentZone, x, y), skip)) continue;
    cands.push({ id: id, d: enter });
  }
  cands.sort(function (p, q) { return p.d - q.d; });
  for (var i = 0; i < cands.length; i++) {
    if (nmlAsk(S, cands[i].id, 'aim')) return true;
  }
  return false;
}
/* ═══ v2.3.3206: A SHOT FLIES OVER LOW THINGS ═══
   Owner, asked whether a bench, a fence or a bush right in front of you should
   catch your arrow: "I want arrows to fly over low things".

   LOW is what you can jump: game/jump.js JUMP_OVER -- fences, walls, benches,
   barrels, crates, rocks, bushes, stumps, troughs, hay bales, the things 70
   game px tall or less as drawn -- asked of a footprint by its id, the test
   the jump itself makes.  A shot leaves the bow grip 72-85 px over the boots
   (a bolt the staff, about the same), over the top of every one of them.
   Everything else -- a building, a tree, a lamp post, a boulder, a cart, the
   farm's edge -- still stops it where it stands.

   A low thing still takes the shot AIMED at it.  The bow is aimed at a low
   thing when nothing else is on its line (firstSightHit: no monster, no duel
   target, nothing tall within reach), so a bench alone in front of you is
   still shot, and a slime behind the same bench is shot over it.  The shot
   carries which, as `_lp`: a ground point inside that footprint (shotLowAim),
   and on every other screen too (the relay's `lp`, visualSystems.js).

   Only the game's own shots, which carry `_gdy`: a scenario's hand-made arrow
   keeps the old meaning, every prop in its way. */
function _isLow(b) { return !!(b && JUMP_OVER.has(b.id)); }
function _notLow(b) { return !_isLow(b); }
/** v2.3.3206: the footprints a shot aimed at `lp` (a ground point, or null)
 *  flies over: the low ones, except the one it is aimed at. */
export function shotSkip(lp) {
  return function (b) {
    return _isLow(b) && !(lp && lp.x >= b.x0 && lp.x <= b.x1 && lp.y >= b.y0 && lp.y <= b.y1);
  };
}
function _shotSkipOf(a) {
  if (!a || a._gdy == null) return null;
  if (!a._skip) a._skip = shotSkip(a._lp || null);
  return a._skip;
}
/** v2.3.3206: the low thing a sight answer (firstSightHit) is aimed at, as a
 *  ground point inside its footprint ({x, y}, its middle), or null. */
export function shotLowAim(hit) {
  var b = hit && hit.low ? hit.prop : null;
  return b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : null;
}
/** v2.3.3206: for a shot with no sight of its own (the staff, the bow's
 *  retreat shot): the low thing it is aimed at, by firstSightHit's own rule,
 *  from (ox, oy) along `ang` with its boots at (gx, gy), as far as `len` --
 *  or null. */
export function lowAimAlong(S, ox, oy, ang, len, gx, gy, opts) {
  if (!(len > 0) || !isFinite(gx) || !isFinite(gy)) return null;
  try {
    return shotLowAim(firstSightHit(S, ox, oy, ang, len, {
      isSpecial: !!(opts && opts.isSpecial), ground: { x: gx, y: gy, len: len } }));
  } catch (e) { return null; }
}
/* Dev probe, house style: would a game shot aimed at `lp` (null: at nothing
   low) fly over footprint `b`?  mp-bowprops picks its spots with it, so a
   scenario never keeps its own list of the low things. */
if (typeof window !== 'undefined') {
  window.__btShotFliesOver = function (b, lp) { return shotSkip(lp || null)(b); };
}
/* ═══ v2.3.2473: WHAT IS THE BOW ACTUALLY POINTED AT? ═══
 *
 * Owner (backlog §2.5): the bow should fire only when the line of sight is ON
 * a monster, and the sight stream should STOP at whatever it is pointed at
 * rather than running its full 675px through everything.
 *
 * One function answers both, which is the point: the fire gate
 * (monsterCombat) and the drawn line (effectsRenderer) must never disagree
 * about where the shot is going to land, or the guide is lying.  It lives HERE
 * rather than in a module of its own because this file owns the radii it has
 * to use -- monsterProjRadius above, and the arrow's own drawn half-thickness
 * from PROJ_BODY.
 *
 * A RAY, NOT THE SWEPT CAPSULE.  The hit test below sweeps the arrow's drawn
 * body across the step it took this frame; this is asked BEFORE any arrow
 * exists, so there is no step to sweep.  The arrow's half-thickness is added to
 * the monster's radius, which is exactly what the capsule test does
 * (`_hitRE = _hitR + _hitHalf`); its LENGTH is deliberately not, because the
 * gate is about the line, and the 28.5px the arrowhead leads by is slack in
 * the shot's favour that the hit test will apply on its own.
 *
 * WHY THE PvP TARGET IS IN HERE TOO.  Without it a bow would be unable to fire
 * a single arrow in a duel -- there are no monsters in an arena -- which is the
 * kind of thing a gate like this breaks silently.  Same one-target rule the
 * impact test uses (the duel opponent, or a tap-locked player in a lawless
 * zone), so the gate can never open on a bystander the impact would refuse.
 *
 * Returns { dist, id, m } for the NEAREST thing on the line inside maxLen, or
 * null.  `dist` is the distance from the origin to where the ray ENTERS that
 * circle -- the near edge, which is where the drawn line should stop.
 * (v2.3.3206: or a prop's face, with `opts.ground`: { dist, id: 'prop:...',
 * m: null, prop: its footprint } -- see below; `low: true` when it is a low
 * thing the shot is aimed at, nothing else being on the line.)
 */
export function firstSightHit(S, ox, oy, ang, maxLen, opts) {
  var s = _sightLine(S, ox, oy, ang, maxLen, opts);
  return s ? s.best : null;
}
/* v2.3.3515: firstSightHit's answer and what a shot fired now is aimed at
   (shotAimAt), worked out together, as { best, aim } -- or null */
function _sightLine(S, ox, oy, ang, maxLen, opts) {
  if (!S || typeof ox !== 'number' || typeof oy !== 'number' || !isFinite(ang)) return null;
  var half = ((opts && opts.isSpecial) ? PROJ_BODY.arrowSpecial : PROJ_BODY.arrow).half;
  var dx = Math.cos(ang), dy = Math.sin(ang);
  var best = null;
  /* v2.3.3515: every target on the line, behind a rock or not, and the first
     of them -- what the shot is aimed at (the cover note, below) */
  var cands = [], first = null;
  /* The one place a ray meets a circle: project the centre onto the ray, and
     the entry point is that projection minus the half-chord.  A centre BEHIND
     the origin by more than its own radius can never be hit. */
  var consider = function (cx, cy, r, id, ref, gate, fx, fy, mon) {
    if (!isFinite(cx) || !isFinite(cy)) return;
    var vx = cx - ox, vy = cy - oy;
    var t = vx * dx + vy * dy;
    if (t < -r) return;
    var perp2 = (vx * vx + vy * vy) - t * t;
    var r2 = r * r;
    if (perp2 > r2) return;
    var hc = Math.sqrt(Math.max(0, r2 - perp2));
    var enter = t - hc;
    if (enter < 0) enter = 0;          /* the origin is already inside it */
    if (enter > maxLen) return;
    /* v2.3.3485: a target the hit test would refuse is not on the line (the
       rock gate, below) -- v2.3.3515: but it is still on it, for the cover
       note below; `t` its nearest approach, as shotGroundOffset measures it */
    var clear = !gate || !!gate(enter, t + hc, t);
    /* v2.3.3501: + what a shot fired now is aimed at (shotGround.js): the
       circle measured here and the feet the rock gate asked from */
    var on = { dist: enter, id: id, m: ref, aim: shotAim(cx, cy, r, fx, fy), t: t, fx: fx, fy: fy, clear: clear, mon: !!mon };
    cands.push(on);
    if (!first || enter < first.dist) first = on;
    if (!clear) return false;
    if (!best || enter < best.dist) best = { dist: enter, id: id, m: ref, aim: on.aim };
    return true;   /* v2.3.3206: on the line, for the prop's let-in below */
  };
  /* ═══ v2.3.3206: AND THE PROPS -- a building, a tree, a barrel ═══
     Owner: "Make the bow able to shoot at any props including buildings".
     The arrow already stopped at a prop and the Wheel's objects already took
     the hit (v2.3.2730, v2.3.2995) -- but this gate asked only about monsters
     and the duel target, so the bow would not loose at a prop at all: held on
     the Town Hall, it drew its line through the wall and waited.

     The prop on the line is the one the ARROW will stop at: its own step test
     (sweepBlockPoint, a box the line starts inside never counting) along its
     own ground track, cast from the shooter's boots (`opts.ground`,
     combatHelpers.shotGroundDy) at the same heading.  That track runs parallel
     to the drawn line, so a distance along one is the same distance along the
     other.  The farm's edge is a boundary, not a thing: it stops an arrow but
     is not something to aim at.  A monster standing IN the box the line meets
     is still the target, as _quarryInBox lets the arrow in to it. */
  /* `ground.len`, when given, is how far the arrow really flies before it
     comes down: a plain arrow plants at the edge of the screen (the
     v2.3.1095 range rule), so a prop past it -- a building off to the side of
     an upright phone -- is not something this shot can reach, and must not
     set the bow firing at it. */
  /* v2.3.3206: the shot flies over the low things (_isLow), so the prop that
     STOPS it is the first one past them; and the first low thing before that,
     `low`, is what it is aimed at if nothing else is on the line (below). */
  var prop = null, low = null;
  var g = opts && opts.ground;
  if (g && isFinite(g.x) && isFinite(g.y) && S.currentZone) {
    var gLen = (typeof g.len === 'number' && g.len >= 0) ? Math.min(maxLen, g.len) : maxLen;
    if (gLen > 0) {
      var gx1 = g.x + dx * gLen, gy1 = g.y + dy * gLen;
      var ph = sweepBlockPoint(S.currentZone, g.x, g.y, gx1, gy1, _isLow);
      if (ph && ph.box && ph.box.id !== 'edge') prop = { dist: ph.t * gLen, box: ph.box };
      var lh = sweepBlockPoint(S.currentZone, g.x, g.y, gx1, gy1, _notLow);
      if (lh && lh.box && (!ph || lh.t < ph.t)) low = { dist: lh.t * gLen, box: lh.box };
    }
  }
  /* ═══ v2.3.3485: NOT BEHIND A ROCK, BY THE HIT TEST'S OWN RULE ═══
     Found by mp-hitreal on the QA box: frost's bow row lost arrows that the
     sight had promised.  A snowman stood just north of a snowbank (its box
     202 x 42), you just south of it, 98 px apart.  Its hit circle reaches
     back to the bow, so this gate said "on the snowman" at distance 0 and the
     bow loosed; the drawn arrow passed 0-4 px from its centre, well inside the
     38.6 px; and the hit test refused it on both frames, because a hit also
     has to pass _rockBetween -- no prop between the arrow's ground point and
     the monster's FEET -- and the snowbank stood between them.  The arrow
     stuck in the snowbank's face, drawn at the snowman's feet, and it took
     nothing.  Seen on the screen: a shot the line said would land, landing on
     the monster's body for no damage -- the guide lying, which is what this
     function is for (the header above).  And an arrow whose own ground track
     passes BESIDE a prop that stands between that track and a monster's feet
     flies on through the monster, untouched.
     So a monster or player counts as on the line only if the hit test could
     take it somewhere along the stretch where the arrow's capsule meets its
     circle: from where the arrowhead first reaches it (enter - front) to where
     the tail leaves it (exit + back), cut short of the face of the prop on the
     ground track unless its feet are in that prop's box (the let-in).  Three
     ground points of that stretch are asked -- its start, the nearest
     approach, its end -- as the hit test asks at a step's start, with the low
     things flown over (no low thing is aimed at when something else is on the
     line).  If none is clear the target is passed over: the line ends at the
     prop on the ground track, or at nothing, as the arrow will.
     Only with `ground` (the game's own shots; firstSightHit's other askers
     and a hand-made arrow keep the old meaning). */
  /* ═══ v2.3.3501: ...ALONG THE LINE THE SHOT NOW TAKES, BOOTS TO FEET ═══
     A shot fired at a target now asks the ground from your boots to its feet
     (shotGround.js), so the question is that one line, the very one
     _rockBetween asks of the hit: clear (the low things flown over), and the
     arrow's ground line meets no prop before the target, so the target is on
     the line whatever the parallel line would have met (below); blocked, and
     the target is passed over -- the line ends at the prop, or at nothing, as
     the arrow will.  (v2.3.3485 sampled three points of the parallel line, the
     ground the shot then took.) */
  var rockGate = null;
  if (g && isFinite(g.x) && isFinite(g.y) && S.currentZone) {
    var _gSkip = shotSkip(null);
    rockGate = function (fx, fy) {
      return function () { return !attackBlocked(S.currentZone, g.x, g.y, fx, fy, _gSkip); };
    };
  }
  var letIn = false;
  var list = S.monsters;
  if (list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m || !m.alive || isIntangible(m)) continue;
      if (typeof m.curHp === 'number' && m.curHp <= 0) continue;
      var mx = (typeof m.renderX === 'number' && isFinite(m.renderX)) ? m.renderX : m.x;
      var my = (typeof m.renderY === 'number' && isFinite(m.renderY)) ? m.renderY : m.y;
      var mArch = hitShapeOf(m.archetype || m.type);
      /* v2.3.2845: the monster the shot is aimed at, round its torso -- as the hit test will */
      var onLine = consider(mx, my - ((opts && opts.aimAt != null && opts.aimAt === m.id) ? torsoLift(m, S.currentZone) : monsterBodyOffsetY(mArch) * bossSizeK(m)),   /* v2.3.3556: x a boss's size */
        monsterProjRadius(m, S, opts) + half, m.id, m, rockGate ? rockGate(mx, my) : null, mx, my, true);   /* v2.3.3485: + the rock gate, at its feet; v2.3.3501: + the feet; v2.3.3515: a monster */
      /* v2.3.3206: on the line with its feet in the prop's box: the arrow is let in */
      if (onLine && prop) {
        var b = prop.box;
        if (mx >= b.x0 && mx <= b.x1 && my >= b.y0 && my <= b.y1) letIn = true;
      }
    }
  }
  /* The duel opponent, or a player you tap-locked outside a safe zone -- the
     same gate the impact report uses, so the two cannot disagree about who is
     a legitimate target.  Body centre 24px above the feet, radius as the PvP
     impact test computes it. */
  if (S.others) {
    var pid = null;
    if (S._inDuel) pid = S._inDuel.opponent;
    else if (S.lockedTarget && S.lockedTarget.type === 'player' && S.lockedTarget.id
             && !((ZONES[S.currentZone] || {}).safe)) pid = S.lockedTarget.id;
    /* v2.3.3267: and every one of your sparring clones, locked or not -- the
       impact test's own list (sparTargets.js shotPlayerTargets), so the bow
       looses at a clone on its line as at a monster ("attacks need to hit the
       clone even when you aren't locked on target") */
    var pids = shotPlayerTargets(S, pid);
    for (var pk = 0; pk < pids.length; pk++) {
      var o = S.others[pids[pk]];
      if (!o) continue;
      var oxp = (typeof o.renderX === 'number' && isFinite(o.renderX)) ? o.renderX : o.x;
      var oyp = (typeof o.renderY === 'number' && isFinite(o.renderY)) ? o.renderY : o.y;
      var pr = PVP_BODY_R;
      if (opts && opts.isSpecial) pr *= 1.5;
      /* v2.3.3485: + the rock gate, at their boots (the PvP hit test's _pvpGy) */
      consider(oxp, oyp - 24, Math.max(pr, PVP_BODY_R + half), 'p_' + pids[pk], o,
        rockGate ? rockGate(oxp, oyp + playerGroundDy(S.currentZone, oxp, oyp)) : null,
        oxp, oyp + playerGroundDy(S.currentZone, oxp, oyp));   /* v2.3.3501: + their boots */
    }
  }
  /* ═══ v2.3.3515: A TARGET BEHIND A ROCK IS STILL WHAT THE SHOT IS AT ═══
     The owner, offered "a covered monster still counts as the target, so the
     bolt stops at the rock": "continue recommended".  Until now the rock gate
     passed a covered target over: no aim, so the shot kept the PARALLEL ground
     line, and where that line passed beside the rock a staff bolt (no gate of
     its own) flew on, met the monster's circle, and asked _rockBetween from
     its ground point there -- beside the monster, past the rock -- and HIT
     what the gate had called covered; the bow, meanwhile, waited with its line
     on nothing.  Now the first target on the line is what the shot is aimed
     at, behind a rock or not: its ground runs boots to feet (shotGround.js),
     meets the rock, and stops there -- and the line ends at that rock, so the
     bow looses into it as at any prop (v2.3.3206; mp-sightrock's bank).  A
     target further along is not reached, nor a prop the parallel line meets;
     _coverOf says where it stops.  Only with `ground` (the rock gate), and
     only when the target is ahead of the shot's start (`t` > 1: else the
     aim does not apply, shotGroundOffset, and the line is as before). */
  if (rockGate && first && !first.clear && first.t > 1) {
    return { best: _coverOf(S, g, first, gLen, cands), aim: first.aim };
  }
  /* v2.3.3206: the prop, when it comes first and the arrow will not be let
     into it.  `id` says which (the Wheel's object number, else the prop's
     own id), for a scenario reading the gate.
     v2.3.3501: with `ground`, only when NO target is on the line: one that
     passed the rock gate is reached along boots-to-feet, past any prop the
     parallel line meets (shotGround.js).  Without `ground` as before. */
  if (prop && !letIn && (!best || (!rockGate && prop.dist < best.dist))) {
    best = { dist: prop.dist, id: 'prop:' + (prop.box.oi != null ? prop.box.oi : prop.box.id), m: null, prop: prop.box };
  }
  /* v2.3.3206: nothing else on the line -- the low thing is what the shot is
     aimed at, and it stops there (`low`; the shot carries it, shotLowAim).
     Anything else on the line, behind it or not, and the shot flies over it. */
  if (!best && low) {
    best = { dist: low.dist, id: 'prop:' + (low.box.oi != null ? low.box.oi : low.box.id), m: null, prop: low.box, low: true };
  }
  return { best: best, aim: (best && best.m && best.aim) ? best.aim : null };
}
/* ═══ v2.3.3515: WHERE A SHOT AT A TARGET BEHIND A ROCK STOPS ═══
   Its ground runs from your boots to the target's feet, so it stops at the
   first prop on that line that it does not fly over and the target is not
   standing in -- attackBlocked's own boxes, the rock gate's answer
   (sweepBlockPoint never counts the box the boots are in) -- at the drawn
   distance where its ground gets there: `k` of the way to the feet is `k` of
   the way to the target's nearest approach (`first.t`, shotGroundOffset).
   As in flight:
     - another target met before that, with no rock between where the
       shot's ground is then and its feet (_rockBetween), is hit first;
     - a monster on the line standing IN that rock lets the shot in
       (_quarryInBox), and is what it lands on;
     - past where the shot goes (`gLen`) it stops at nothing, and the farm's
       edge stops it but is not a thing to aim at (above): null.
   Null too if no box is found -- attackBlocked said there is one. */
function _coverOf(S, g, first, gLen, cands) {
  var fx = first.fx, fy = first.fy;
  var ph = sweepBlockPoint(S.currentZone, g.x, g.y, fx, fy, function (b) {
    return _isLow(b) || (fx >= b.x0 && fx <= b.x1 && fy >= b.y0 && fy <= b.y1);
  });
  var d = (ph && ph.box) ? ph.t * first.t : Infinity;
  var lowSkip = shotSkip(null);
  var hitFirst = null;
  for (var i = 0; i < cands.length; i++) {
    var c = cands[i];
    if (c === first || !(c.dist < d) || (hitFirst && c.dist >= hitFirst.dist)) continue;
    var k = c.dist / first.t;
    if (!attackBlocked(S.currentZone, g.x + (fx - g.x) * k, g.y + (fy - g.y) * k, c.fx, c.fy, lowSkip)) hitFirst = c;
  }
  if (hitFirst) return { dist: hitFirst.dist, id: hitFirst.id, m: hitFirst.m, aim: hitFirst.aim };
  if (!ph || !ph.box || ph.box.id === 'edge' || !(d <= gLen)) return null;
  var b = ph.box, inside = null;
  for (var j = 0; j < cands.length; j++) {
    var cj = cands[j];
    if (cj.mon && cj.fx >= b.x0 && cj.fx <= b.x1 && cj.fy >= b.y0 && cj.fy <= b.y1 && (!inside || cj.dist < inside.dist)) inside = cj;
  }
  if (inside) return { dist: inside.dist, id: inside.id, m: inside.m, aim: inside.aim };
  return { dist: d, id: 'prop:' + (b.oi != null ? b.oi : b.id), m: null, prop: b };
}
/* ═══ v2.3.3501: WHAT A SHOT IS FIRED AT, AS IT LEAVES ═══
   The target on its line by the gate's own rule -- the lock when it is aimed
   at it (`aimAt`), else the first monster or player on the line that the rock
   gate lets through -- as shotGround.js wants it: the hit circle the gate
   measured, and the feet it asked from.  Null for a shot at a prop, at a low
   thing or at nothing: it keeps the parallel ground line.  Every game shot
   asks this as it is made (monsterCombat, playerActions, dodge.js), and sends
   it with the shot (`gf`, shotGround.js shotAimWire) so it meets the same
   props on every screen.
   v2.3.3515: ...or the first target on the line when it is behind a rock, as
   the gate's answer is then the rock (_sightLine's cover note): its ground
   runs into the rock, and it stops there. */
export function shotAimAt(S, ox, oy, ang, len, opts) {
  var s = null;
  try { s = _sightLine(S, ox, oy, ang, len, opts); } catch (e) { s = null; }
  return (s && s.aim) ? s.aim : null;
}

/* v2.3.5233: a projectile steps at most the old clamp's 3 (frameClock.js combatDt, the why) */
function _combatDt(S) { return combatDt(S._dtScale); }

function _segGap(px, py, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay;
  var L = dx * dx + dy * dy;
  /* No movement recorded yet (first frame after release, or a pose that
     freezes the arrow): fall back to the point test, which is what it was. */
  if (!(L > 0)) { _segHitX = bx; _segHitY = by; return Math.sqrt((px - bx) * (px - bx) + (py - by) * (py - by)); }
  /* A step this long is not flight.  The fastest legitimate advance is
     ARROW_SPEED_PX * 2.0 * 3 = 144px (v2.3.2473: it was 48 at 8px/frame) --
     the Longshot cap times _dtScale's own x3 clamp -- and anything past this
     cap is a zone change, a respawn or a tab that was backgrounded and
     resumed, where sweeping across the gap would award hits along a line the
     arrow never travelled.  The same class of guard _updateProjectileTrail
     uses (its teleport check, raised alongside this).  200 stays: it is still
     above the legitimate maximum, which is an EXACT bound rather than a
     typical one because both terms are clamped. */
  if (L > 200 * 200) { _segHitX = bx; _segHitY = by; return Math.sqrt((px - bx) * (px - bx) + (py - by) * (py - by)); }
  var t = ((px - ax) * dx + (py - ay) * dy) / L;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  var cx = ax + t * dx, cy = ay + t * dy;
  _segHitX = cx; _segHitY = cy;
  return Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
}
/* v2.3.813: moved verbatim from the game loop in src/ui/BroTown.jsx
   (REBUILD-PLAN Phase 8, slice 5; behavior-frozen). Two adjacent
   per-frame blocks:
   - updateArrows: the `if (S.arrows...)` filter — flight integration,
     aim/homing, monster hit detection + kills (with the same drop/shard/
     xp/level path the melee loop uses), wall/range expiry.
   - updateSlimeProjectiles: the `if (S.slimeProjectiles...)` filter —
     fodder-slime projectiles flying at the player, with mid-flight
     shield/block re-evaluation and damage on contact.
   Captures (depth-aware scope scan; build can't run in this env): `P` is
   the player; `setRpgState`/`setLevelUpMsg` arrive via deps (arrows only);
   everything else is a module import below. S is stateRef.current. */
import { combatDt } from './frameClock.js';   /* v2.3.5233: the 30 lane's step is not combat's (card O PR 13) */
import {
  BT_AUDIO, ELEMENTS, QUEST_CHAINS, QUEST_STATUS, RARITY_TIERS,
  PVP_THREAT_DURATION,
  WEAPON_TYPES, WELL_RESTED_XP_MULT, ZONES, applyStatus, awardWeaponXp, calcWeaponDmg,
  discoverCollision, getActiveWeapon, getCollisionDeathFX, getElementDeathFX,
  getEvasionPts, resolveCollision, rollPassiveDodge, staffAoeMult,
  monsterBodyOffsetY, monsterProceduralRadius, trainDefense, applyIronSkin, applyResilience, /* v2.3.1314 */
  toDisplayDamage, /* v2.3.2520: the display damage scale */
  STAFF_BIG_BOLT_SCALE, /* v2.3.2842: the one-bolt special's drawn + hit size */
  STAFF_BIG_BOLT_BLAST_PX, /* v2.3.2849: how far its explosion reaches */
  bossSizeK, /* v2.3.3556: a dungeon boss's drawn size */
} from '@/data/index.js';
import { baseArchetypeOf, hitShapeOf, hitMaterialOf /* v2.3.2511: arrows sound like what they hit */, hitSoundOf /* v2.3.3001: ...in its material's voice */, isIntangible /* v2.3.2224 */, maybeTransformMonster, xpMultFor } from '@/data/monsterVariants.js';
import { monsterHitSfx, shotEndSfx } from '@/game/hitSounds.js'; /* v2.3.3001: hits and monster balls sound like their material */
import { mcHitPitch, mcPerfectOn } from '@/game/manualCombat.js'; /* v2.3.4615: the free-swing trial's rising pitch, and its arrows named */
import { staffSw, staffFeelImpact } from '@/game/staffFeel.js'; /* v2.3.4803: a gathered bolt names its shot, and its ring of force is drawn */
import { bowFeelSw, bowFeelContact } from '@/game/bowFeel.js'; /* v2.3.4802: a drawn arrow's claims name its shot (`sw`), and its hit is sized by its draw */
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: the missing sounds, from recordings already in the game */
import { isWearingArmor } from '@/rendering/gearCatalog.js'; /* v2.3.1108: armoured-hit clang on projectile hits */
import { rollMonsterShard } from '@/data/shards.js';
import { rangedBasePx } from '@/data/rangedReach.js';   /* v2.3.2448: the arrow's plant cap (BOW_RANGE_PX), shared with the sight stream; v2.3.6986: as this worker flies it (caps.shortRanged: 300 px) */
import { sweepBlockPoint, boxExitPoint, attackBlocked, boxFace } from '@/data/worldProps.js'; /* v2.3.2652: a prop in the flight path stops the shot; v2.3.2699: asked per STEP, which needs the sweep form; v2.3.2701: and the far face of a rock a monster stands in */
import { addBuildUse, applyMeleeLifesteal, distributeKillXpToBuild, trackMonsterDamage, pushDmgPopup, monsterPopupY, hurtPlayerLocal, isAttackInShieldArc, lockShotPoint, torsoLift, monsterDrawScale /* v2.3.2845: aimed at, and landing round, the torso */, spawnHitDebris /* v2.3.2200; v2.3.2843: its decal twin is retired here */, dropLocalRemnantOnce /* v2.3.2233 */, orbCrashFx, spawnPropDebris, propImpactSound, markProp /* v2.3.2730 */, queueArrowSnap /* v2.3.2731 */, STUCK_ARROW_MS, SCORCH_MS, scorchStyle, scorchGlow /* v2.3.2995 */, propHitHeight /* v2.3.3206: a hit on a prop is shown on the prop */ } from '@/game/combatHelpers.js';
import { strikeWheelObject } from '@/game/wheelBreak.js'; /* v2.3.2995: the Wheel's objects take hits, break, and are mended */
import { JUMP_OVER } from '@/game/jump.js'; /* v2.3.3206: what you can jump, a shot flies over */
import { arrowEdgeRoom } from '@/game/arrowEdge.js'; /* v2.3.3489: where an arrow comes down at the screen's edge */
import { shotAim, shotGroundOffset } from '@/game/shotGround.js'; /* v2.3.3501: an aimed shot's ground line runs from your boots to its target's feet */
import { playerGroundDy } from '@/rendering/systems/entityRenderer.js'; /* v2.3.3206: a duel target's ground is under its boots */
import { arrowSnaps } from '@/data/arrowSnap.js'; /* v2.3.2731: one arrow in eight breaks on what it hits */
import { BOW_VOLLEY, burnT0, burnLifeMs, volleyRested, volleyBurns, volleyShoves } from '@/game/bowVolley.js'; /* v2.3.2848: the special's three arrows share one train, one burn and one shove; v2.3.2849: + its burn length */
import { earnCertification as masteryEarnCert } from '@/game/mastery.js';
import { celebrateLevelUps } from '@/game/levelCelebration.js';
import { saveRpgSoon } from '@/game/rpgSave.js'; /* v2.3.1356 */
import { pushHudPopup } from '@/ui/XpFlyOverlay.jsx';
import { _objectSpread, _slicedToArray } from '@/lib/babelHelpers.js';
import { pvpClaim } from '@/game/fightFood.js'; /* v2.3.3133: a duel claim without the brew, for a worker that adds its own */
import { nmlAsk, nmlAskOn, nmlAskCurrent } from '@/game/nmlAsk.js'; /* v2.3.3253: a stray shot through a player asks, once */
import { nmlHere } from '@/game/noMansLand.js'; /* v2.3.3253: ...only while you stand in No man's land */
import { shotPlayerTargets, isLiveFighter } from '@/game/sparTargets.js'; /* v2.3.3267: your sparring clones are hit like monsters, locked or not; v2.3.3268: and the players you chose to attack */
import { act } from '@/game/actions.js';   /* v2.3.5187: the page's requests leave through the action door (card K PR 7) */
import { arrowsSpend } from '@/game/arrows.js';   /* v2.3.7201: an arrow leaves the bag (card ARW PR 2) */

/* ═══ v2.3.5905 (card K4 PR 6): A BOW'S RELAY AT ITS RELEASE ═══
   A bow's arrow is fired nocked at the grip and leaves on the line the aim
   resolves to at RELEASE (the 110 ms latch below, a frame or more later on a
   slow phone), while its `player_projectile` relay used to go at fire, with
   the fire's angle -- and a held aim moves on in between.  Against a worker
   that holds each claim to its arrow's line (caps.bowPath: server bowshot.js,
   the live flag `bowpath`, an opt-in) the relay waits on the arrow and goes
   at release with the line it flies: its launch point and angle.  Every
   other shot, and a bow against any other worker, relays at fire as before.
   The watchers' copy then starts on the true line too (gameEvents.js). */
export function relayShot(S, isStaff, payload) {
  if (!isStaff) arrowsSpend(S, 1);   /* v2.3.7201 (card ARW PR 2): the arrow leaves the bag (a prediction; the worker's count follows) */
  var arr = S.arrows && S.arrows[S.arrows.length - 1];
  if (!isStaff && arr && arr.fromGrip && S._serverCaps && S._serverCaps.bowPath) { arr._relayAtRelease = payload; return; }
  act('player_projectile', payload);
}
function releaseRelay(a) {
  var p = a._relayAtRelease;
  if (!p) return;
  a._relayAtRelease = null;
  /* v2.3.5906: an arrow that hits or goes while still nocked (a monster in
     contact) has no launch point yet: its fire's place, and its angle now */
  if (a._pathX != null) { p.x = Math.round(a._pathX); p.y = Math.round(a._pathY); }
  p.ang = a.ang;
  act('player_projectile', p);
}
/* v2.3.5906 (the gatekeeper's sitting 45): an arrow removed while its relay is
   still held (it hit or planted before its release) sends it now, so the
   worker counts the arrow and the watchers see it */
function flushHeldRelays(before, after) {
  for (var i = 0; i < before.length; i++) {
    if (before[i] && before[i]._relayAtRelease && after.indexOf(before[i]) < 0) releaseRelay(before[i]);
  }
}

/* ═══ v2.3.2217: THE SNOWBALL BURSTS WHERE ITS FLIGHT ENDS ═══
   The thrown ball had no impact at all — it simply stopped existing on the
   frame it arrived (owner asked for the burst, and supplied the sheet).
   Queued here rather than in the renderer's reap because BOTH ways a ball's
   flight can end run through this function and only this function: life
   running out (it reached the point it was aimed at — a dodge) and reaching
   the player (a hit).  Reaping a destroyed sprite would also fire on a zone
   change, spraying bursts for every ball in the air as you leave.

   Both endings burst, deliberately: the ball is aimed at a frozen point and
   lands there whether you moved or not, so bursting only on damage would
   make a successful dodge look like the ball evaporated. */
/* ═══ v2.3.2732: A SLIME'S GOO AND A GOBLIN'S FIRE LAND TOO ═══
   Everything but a snowball used to simply vanish where it ended -- on the
   ground, on a rock, on you.  Queued here on the SAME end paths the snowball
   burst uses (the simulator is the one place that knows a ball ended and
   why), drained by rendering/monsterShotFx.js, which splats the goo and
   bursts the fire.  Drawing only: where the ball stops and what it does to
   you are untouched.  `lift` is how high the renderer was drawing it at that
   moment, so a glob that hit a rock face splats ON the face and its splat
   forms on the ground below. */
function queueShotImpact(S, proj, why) {
  if (!proj || proj.kind === 'snowball') return;
  if (!S._shotImpacts) S._shotImpacts = [];
  if (S._shotImpacts.length >= 16) return;   /* nothing drains it if FX are off */
  S._shotImpacts.push({
    x: proj.x, y: proj.y, lift: typeof proj._fxLift === 'number' ? proj._fxLift : null,
    look: proj._fxLook || null, shooterArch: proj.shooterArch || null, ownerId: proj.ownerId,
    kind: proj.kind || 'slime', ang: proj.ang || 0, ts: proj.ts,
    zone: S.currentZone, why: why || 'land',
  });
}

function queueSnowballBurst(S, proj) {
  var why = (proj && proj._fxWhy) || (proj && proj.propStopT != null ? 'prop' : 'land');
  queueShotImpact(S, proj, why);
  /* ═══ v2.3.3001: ...AND EVERY ONE OF THEM IS HEARD ═══
     Owner: "Same with when monster projectiles break on you."  Every ending
     of a ball runs through here (see above), so here is where it breaks in
     its own material: a snowball's crunch, a fireball's sizzle, a glob's
     squelch -- on you at full, on your shield at half, on the ground or a
     rock quieter and softer with distance (game/hitSounds.js shotEndSfx).
     The legacy local orb's hit on you never comes here: it has its own
     sound, below. */
  shotEndSfx(S, proj, proj && proj._shotShield ? 'shield' : why);
  /* v2.3.3343: ...and on your shield the shield is heard taking it, under the
     ball's own break (the worker's blocked blow for it plays nothing more:
     gameEvents.js monster_attack) */
  if (proj && proj._shotShield) cue('shieldBall');
  if (!proj || proj.kind !== 'snowball') return;
  if (!S.snowballBursts) S.snowballBursts = [];
  if (S.snowballBursts.length >= 12) return;   /* nothing drains it if FX are off */
  S.snowballBursts.push({ x: proj.x, y: proj.y, at: Date.now() });
}

/* ═══ v2.3.2279: THE BOW SPECIAL'S FINAL SEND-OFF ═══
 *
 * Owner: "Add this explosion once the arrow is done adding tick damage for the
 * final send off.  Make the explosion a large area about the size of the
 * perimeter that a melee character can auto target a monster.  Make it about
 * 3x the damage of the base damage bow attack for any caught in the blast
 * radius."
 *
 * CALLED FROM BOTH DoT ENDS, because the special has two and they are equally
 * real: the arrow that EMBEDS in a monster and chips it every 500ms for 4s,
 * and the arrow that MISSES, plants in the ground, and ticks a 100px radius on
 * the same clock.  Wiring only the first would make a miss a dud rather than a
 * delayed area denial, and "once the arrow is done adding tick damage" is true
 * of both.  A plain (non-special) arrow never ticks and never gets here -- the
 * isSpecial gate below is what keeps an ordinary shot from detonating.
 *
 * FIRING ON EVERY END CONDITION IS DELIBERATE, including the host dying early:
 * the arrow has finished its work either way, and swallowing the blast exactly
 * when you were winning would read as a bug.  What it structurally CANNOT fire
 * on is a zone change or your own death -- both clear S.arrows wholesale
 * without ever running the filter this lives inside.  That is a guarantee
 * rather than a guard, which is worth saying out loud because the next reader
 * will go looking for the guard.
 *
 * THE CLIENT SENDS INTENT AND A POSITION.  No target list, no number: the
 * worker decides who is caught and what they take (server/src/arrowblast.js),
 * which is the only way this can be damage at all.  Gated on S.channel rather
 * than on S._serverMonsters -- precheck's town-gate rule, and the reason is
 * real: _serverMonsters is false in TOWN, so gating on it would mean the blast
 * silently never happens there. */
function _arrowSendOff(S, a, bx, by) {
  if (!S || !a || a._blasted || !a.isSpecial || a.isStaff) return;
  /* v2.3.2848: the three-arrow volley has no send-off -- owner, "Burn, but no
     blast": area is the staff's.  Only an arrow fired against a worker that
     advertises caps.bowvolley is a volley, and that worker refuses the blast
     too (arrowblast.js), so the lone arrow an old worker gets keeps its
     blast and nothing else changes for it. */
  if (a.volley) return;
  if (typeof bx !== 'number' || typeof by !== 'number') return;
  a._blasted = true;   /* a re-entrant frame must not send twice */
  if (S.channel) {
    try {
      act('arrow_blast', { zone: S.currentZone, x: bx, y: by });   /* v2.3.5187: through the action door (actions.js) */
    } catch (e) { /* the DoT already landed either way */ }
    return;
  }
  /* Offline / dungeon fallback, mirroring the local branch the ticks take.
     3x the frozen base, which is what the worker's special roll comes to. */
  if (!S.arrowBlasts) S.arrowBlasts = [];
  S.arrowBlasts.push({ x: bx, y: by, r: 220, at: Date.now() });
  var _bd = Math.max(1, Math.round((a.baseDmg || 1) * 3));
  (S.monsters || []).forEach(function (m) {
    if (!m || !m.alive || m.curHp <= 0) return;
    var dx = m.x - bx, dy = m.y - by;
    if (dx * dx + dy * dy > 220 * 220) return;
    m.curHp = Math.max(0, m.curHp - _bd);
  });
}

export function updateArrows(S, deps) {
  var P = S.player;
  var setRpgState = deps.setRpgState,
    setLevelUpMsg = deps.setLevelUpMsg;
        /* ── Arrow projectile simulation + hit detection + kills ── */
        if (S.arrows && S.arrows.length > 0) {
          /* v2.3.1111: home toward the body centre the hit-test uses.
             v2.3.1979: ...and from the point the arrow is actually FLYING
             from, not from the player's feet.  A bow arrow launches at the
             grip (see the _ox/_oy freeze below), so an angle measured from the
             player gives the arrow a flight line PARALLEL to the one that
             would hit -- it arrives beside the target by the perpendicular
             share of the grip offset, measured at 9-32px against a 27px
             slime.  The angle is therefore per-ARROW now, resolved once the
             arrow's own origin is known.  See lockAimPoint in combatHelpers. */
          /* v2.3.2845: ...at the TORSO (lockShotPoint), and the target's hit circle is centred there for this shot (_projCentreLift) */
          var lockPt = lockShotPoint(S.lockedTarget && S.lockedTarget.ref, S.currentZone);
          var lockId = (lockPt && S.lockedTarget.ref.id != null) ? S.lockedTarget.ref.id : null;   /* v2.3.2845: see _projCentreLift */
          var freeAim = S._aiming ? (S._aimAngle || 0) : null;
          var _arrPrev = S.arrows;   /* v2.3.5906: for the held relays of arrows gone this frame (flushHeldRelays) */
          S.arrows = S.arrows.filter(function (a) {
            var _S$rpg15;
            /* v2.3.1425: STUCK-IN-MONSTER -- a special projectile that
               hit a monster embeds in its body instead of vanishing (it
               used to look like it flew past).  While stuck it rides
               the monster's rendered position and applies the chip-
               damage contract of the landed bow special (v2.3.1402):
               every 0.5s a BASE weapon hit on the stuck monster, for
               4s.  Server mode sends a normal hit and lets the worker
               roll the authoritative number.
               v2.3.1426 (owner: "I meant the ARROW special get stuck in
               the monster, not the orbs"): this state now belongs to the
               bow special -- see the stick site in the hit block. */
            if (a.stuckIn) {
              var _sm = a.stuckIn;
              var _sAge = Date.now() - a.stuckAt;
              /* v2.3.2848: a volley's arrows live on the VOLLEY's clock, from
                 its first arrival, and burn out together (bowVolley.js) */
              var _sLife = Date.now() - burnT0(a);
              if (_sLife >= burnLifeMs(a) || !_sm || !_sm.alive || _sm.curHp <= 0) {   /* v2.3.2849: a volley burns 2.5 s, a lone arrow 4 */
                /* v2.3.2844: a monster that died while the arrow was still
                   flying in still shows it landing, where the arrow is */
                if (a._landFx && _sm) {
                  var _sdF = _projBody(a).front * 0.45;
                  _projImpactFx(S, a, _sm, a._landFx, a._renderX + Math.cos(a.ang) * _sdF, a._renderY + Math.sin(a.ang) * _sdF);
                  a._landFx = null;
                }
                _arrowSendOff(S, a,
                  (typeof a._renderX === 'number') ? a._renderX : (_sm ? _sm.x : null),
                  (typeof a._renderY === 'number') ? a._renderY : (_sm ? _sm.y : null));
                a._spent = true;   /* v2.3.2848: a sibling still in something may take the volley's burn over */
                return false;
              }
              var _smx = (typeof _sm.renderX === 'number') ? _sm.renderX : _sm.x;
              var _smy = ((typeof _sm.renderY === 'number') ? _sm.renderY : _sm.y) - torsoLift(_sm, S.currentZone);   /* v2.3.2845: the torso */
              var _stX = _smx + (a._stickOx || 0), _stY = _smy + (a._stickOy || 0);
              if (a._landFx) {
                /* ═══ v2.3.2844: THE SPECIAL FLIES IN, THEN LANDS ═══
                   It used to take its stuck pose on the frame it touched the
                   hit circle -- a jump of ~95 px into the body.  It now covers
                   the rest of the way at its own speed and lands on arrival:
                   the burst leaves from partway up its head, as a plain
                   arrow's did (v2.3.2843).  Its chip ticks were already
                   counted from the hit (stuckAt), so none of that moves. */
                var _sdx = _stX - a._renderX, _sdy = _stY - a._renderY;
                var _sdd = Math.sqrt(_sdx * _sdx + _sdy * _sdy);
                var _sStep = (a.speedPx != null ? a.speedPx : ARROW_SPEED_PX * (a._rangeMult || 1)) * _combatDt(S);   /* v2.3.2891: a volley lands at its own (slower) speed */
                if (_sdd > _sStep && _sAge < LAND_MAX_MS) {
                  a._renderX += _sdx / _sdd * _sStep;
                  a._renderY += _sdy / _sdd * _sStep;
                } else {
                  a._renderX = _stX; a._renderY = _stY;
                  var _sfx = a._landFx;
                  a._landFx = null;
                  var _sF = _projBody(a).front * 0.45;
                  _projImpactFx(S, a, _sm, _sfx, _stX + Math.cos(a.ang) * _sF, _stY + Math.sin(a.ang) * _sF);
                }
              } else {
                a._renderX = _stX;
                a._renderY = _stY;
              }
              /* v2.3.2848: ONE arrow of a volley carries its burn, on the
                 volley's own cadence, so a hand-over (bowVolley.js) never buys
                 an extra tick.  A lone arrow is its own clock, as before. */
              var _cClk = a.volley || a;
              if (_cClk._lingerNext == null) _cClk._lingerNext = burnT0(a) + 500;
              if (volleyBurns(a) && Date.now() >= _cClk._lingerNext) {
                _cClk._lingerNext = Date.now() + 500;   /* relative reset — no burst catch-up after a background tab */
                var _cBase = a.baseDmg || 1;
                if (S._serverMonsters && S.channel) {
                  /* authoritative BASE hit (special:false -> normal lane; ticks are 500ms apart).
                     v2.3.1435 (owner): noKb — chip ticks must not shove the
                     monster around (only the arrow's FIRST hit knocks back);
                     the worker zeroes kbForce when the flag is present.  Old
                     workers ignore it (knockback until the merge deploys). */
                  act('monster_damage', { monsterId: _sm.id, zone: S.currentZone, element: a.element || null, slot: a.isStaff ? 'staff' : 'ranged', special: false, noKb: true });   /* v2.3.5187: through the action door (actions.js) */
                } else {
                  _sm.curHp -= _cBase;
                  if (_sm.curHp < 0) _sm.curHp = 0;
                }
                if (!S.dmgNumbers) S.dmgNumbers = [];
                /* ═══ v2.3.2232: IN A SERVER ZONE THE NUMBER COMES FROM THE SERVER ═══
                   The other half of v2.3.2220, which did this for melee and
                   left ranged behind.  Above this line the shot has ALREADY
                   sent monster_damage and the worker rolls its own variance
                   and its own crit, ignoring ours -- so this popup was a
                   second, independent roll that agreed with the truth only by
                   luck, printed BESIDE the authoritative one from monster_hit.
                   Two numbers per arrow, and the wrong one first.
                   Everything above -- impact fx, stuck arrows, knockback,
                   decals -- is still local and instant; only the NUMBER
                   waits, on the schedule the HP bar already used. */
                if (!S._serverMonsters) {
                  pushDmgPopup(S, _sm.x, monsterPopupY(_sm, -10), _cBase + '', '#ffe08a', { iconKey: a.isStaff ? 'spell' : 'arrow' });
                }
              }
              return true;
            }
            /* ═══ v2.3.2844: LANDING -- the shot has hit, and flies on in ═══
               Set by the hit block (see "THE SHOT FLIES ON INTO THE BODY"): the
               hit is already decided and sent, so this only carries the drawn
               shot, at its own speed, to its landing point in the body -- which
               rides the monster, so a monster that steps aside is still landed
               in -- and then puts the hit on screen there (_projImpactFx) and
               retires the shot.  No hit test, no prop stop, no range check: it
               is spent.  LAND_MAX_MS bounds it if something keeps it from
               arriving (a stalled frame clock, a monster outrunning it). */
            if (a._land) {
              var _Ld = a._land, _Lm = _Ld.m;
              var _Lmx = (typeof _Lm.renderX === 'number') ? _Lm.renderX : _Lm.x;
              var _Lmy = (typeof _Lm.renderY === 'number') ? _Lm.renderY : _Lm.y;
              var _Ltx = _Lmx + _Ld.ox, _Lty = _Lmy + _Ld.oy;   /* where the tip lands (a bolt: its centre) */
              var _Lc = Math.cos(a.ang), _Ls = Math.sin(a.ang);
              var _Ldx = _Ltx - (a._renderX + _Lc * _Ld.front), _Ldy = _Lty - (a._renderY + _Ls * _Ld.front);
              var _Ldd = Math.sqrt(_Ldx * _Ldx + _Ldy * _Ldy);
              var _Lstep = (a.speedPx != null ? a.speedPx : (a.isStaff ? 5 : ARROW_SPEED_PX * (a._rangeMult || 1))) * _combatDt(S);
              if (_Ldd <= _Lstep || Date.now() >= _Ld.until) {
                a._renderX = _Ltx - _Lc * _Ld.front;
                a._renderY = _Lty - _Ls * _Ld.front;
                a._land = null;
                _projImpactFx(S, a, _Lm, _Ld.fx, _Ltx, _Lty);
                return false;
              }
              /* A bolt turns onto the last few degrees of its path (its drawn
                 heading reads a.ang); an arrow keeps its angle -- its stuck
                 shaft is drawn at it -- and slides the pixel or two instead. */
              if (a.isStaff) a.ang = Math.atan2(_Ldy, _Ldx);
              a._prevX = a._renderX; a._prevY = a._renderY;
              a._renderX += _Ldx / _Ldd * _Lstep;
              a._renderY += _Ldy / _Ldd * _Lstep;
              a.dist += _Lstep;   /* the staff cast's launch easing runs on distance flown */
              return true;
            }
            /* v2.3.1095: PLANTED -- the arrow reached the screen edge / max
               range, arced down, and is stuck in the ground.  Hold its frozen
               world position, take no hits, and remove ~2 s after planting. */
            if (a.planted) {
              var _pAge = Date.now() - burnT0(a);   /* v2.3.2848: plantedAt, or its volley's clock */
              /* v2.3.1402 (owner): a landed BOW SPECIAL becomes a lingering
                 ground hazard — every 0.5 s it deals BASE bow damage to any
                 monster within 100 px of where it stuck, until it disappears
                 (4 s).  Regular arrows just sit for 2 s as before.  Base
                 damage was captured at fire time (a.baseDmg) so a weapon swap
                 can't change it; server mode sends a normal ranged hit and
                 lets the worker roll the authoritative number. */
              var _pLife = (a.isSpecial && !a.isStaff) ? burnLifeMs(a) : 2000;   /* v2.3.2849: a volley's 2.5 s, a lone arrow's 4 */
              if (a.isSpecial && !a.isStaff && S.monsters && _pAge < _pLife) {
                /* v2.3.2848: one ground hazard per volley, on the volley's
                   cadence -- the stuck branch's rule, above */
                var _gClk = a.volley || a;
                if (_gClk._lingerNext == null) _gClk._lingerNext = burnT0(a) + 500;
                if (volleyBurns(a) && Date.now() >= _gClk._lingerNext) {
                  _gClk._lingerNext = Date.now() + 500;   /* relative reset — no burst catch-up after a background tab */
                  var _lBase = a.baseDmg || 1;
                  var _lElem = a.element || null;
                  var _lcx = (a._plantX != null) ? a._plantX : a._renderX;
                  var _lcy = (a._plantY != null) ? a._plantY : a._renderY;
                  for (var _lmi = 0; _lmi < S.monsters.length; _lmi++) {
                    var _lm = S.monsters[_lmi];
                    if (!_lm || !_lm.alive) continue;
                    var _lmx = (typeof _lm.renderX === 'number') ? _lm.renderX : _lm.x;
                    var _lmy = ((typeof _lm.renderY === 'number') ? _lm.renderY : _lm.y) - monsterBodyOffsetY(_lm.archetype || _lm.type) * bossSizeK(_lm);   /* v2.3.3556: x a boss's size */
                    var _ldx = _lmx - _lcx, _ldy = _lmy - _lcy;
                    if (_ldx * _ldx + _ldy * _ldy > 100 * 100) continue;   /* outside the 100px vicinity */
                    if (S._serverMonsters && S.channel) {
                      /* authoritative BASE ranged hit (special:false -> normal lane, 1/335ms; ticks are 500ms apart) */
                      act('monster_damage', { monsterId: _lm.id, zone: S.currentZone, element: _lElem, slot: 'ranged', special: false });
                    } else {
                      _lm.curHp -= _lBase;
                      if (_lm.curHp < 0) _lm.curHp = 0;
                    }
                    if (!S.dmgNumbers) S.dmgNumbers = [];
                    /* v2.3.2232: server-settled zones read the number off
                       monster_hit -- see the note on the in-flight tick. */
                    if (!S._serverMonsters) {
                      pushDmgPopup(S, _lm.x, monsterPopupY(_lm, -10), _lBase + '', '#ffe08a', { iconKey: 'arrow' });
                    }
                  }
                }
              }
              if (_pAge >= _pLife) {
                /* The ground-planted arrow's DoT ends here, and it is a real
                   one: 4s of 500ms ticks in a 100px radius for a special
                   (the block just above).  An earlier draft of this change
                   claimed the planted arrow "never ticked" and detonated only
                   the stuck one -- wrong, and it would have made a miss feel
                   like a dud instead of a delayed area denial. */
                _arrowSendOff(S, a,
                  (a._plantX != null) ? a._plantX : a._renderX,
                  (a._plantY != null) ? a._plantY : a._renderY);
                a._spent = true;   /* v2.3.2848: see the stuck branch */
              }
              return _pAge < _pLife;
            }
            /* v2.3.213: fall back to inert object when unarmed so
               arrow tick doesn't crash on .type/.tierMult reads. */
            var activeWpn = (S.rpg && getActiveWeapon(S.rpg)) || { element1: null, element2: null };
            var pDmg = S.rpg ? calcWeaponDmg(activeWpn.type || 'greatsword', S.rpg || {}, activeWpn.tierMult || 1, activeWpn) : 10;
            /* Derive element/type early so kill logic can use them */
            var projElem = a.element || (activeWpn === null || activeWpn === void 0 ? void 0 : activeWpn.element1);
            var isStaffProj = (activeWpn === null || activeWpn === void 0 ? void 0 : activeWpn.type) === 'staff' || a.isSpecial && ((_S$rpg15 = S.rpg) === null || _S$rpg15 === void 0 ? void 0 : _S$rpg15.activeSlot) === 'staff';
            /* v2.3.937: bow arrows nock at the teal grip (S._bowGrip{X,Y},
               published each frame by the bow stand-in) and don't fly until the
               quick draw reaches its release at BOW_RELEASE_MS (110 ms; mirrors
               the export in entityRenderer.js -- kept as a literal to avoid a
               game/ -> rendering/ import).  While nocked, the offset tracks the
               live grip; at release it freezes so the arrow leaves from the bow.
               Staff bolts have no fromGrip and behave exactly as before. */
            /* v2.3.1095: release is LATCHED per arrow from its own birth time.
               It used to read the GLOBAL S._bowShotAt, so firing a NEW arrow
               reset _released for every in-flight arrow -- they snapped back to
               the grip and froze for 110 ms ("arrows freeze mid-flight"). */
            if (a._bornTs == null) a._bornTs = Date.now();
            /* ═══ v2.3.2259: A STAGGERED VOLLEY WAITS ITS TURN AT THE CASTER ═══
               The staff special is three orbs on ONE ray now (playerActions.js);
               what makes that three HITS rather than one wall is that each waits
               `launchDelayMs` at the hand before it flies.  A held orb does not
               advance, does not age and cannot hit -- so the trailing orbs cover
               exactly the same 560 px the first one does.  (Spending `life`
               while waiting would leave orb 3 sixty pixels short, and "the same
               linear path" would then be true only near the caster.)
               Distinct from the bow's nock (`fromGrip` + the 110 ms latch just
               below), which deliberately DOES ride the grip and DOES age: that
               is a draw animation, this is a queue. */
            if (a.launchDelayMs > 0 && (Date.now() - a._bornTs) < a.launchDelayMs) {
              a._renderX = P.x + Math.cos(a.ang) * a.dist;
              a._renderY = P.y + Math.sin(a.ang) * a.dist;
              a._held = true;   /* v2.3.2848: the renderer does not draw an ARROW still on the string (an orb keeps its old look) */
              return true;
            }
            if (a._held) {
              a._held = false;
              /* ═══ v2.3.2848: A VOLLEY ARROW LEAVES ON ITS MARK ═══
                 Its wait ends on a whole frame, up to one 24 px step after its
                 moment, so the gaps in the bow volley's train would jitter
                 between one step and two.  It is caught up, once, by the time
                 it overstayed -- every gap is then the one bowVolley.js asked
                 for.  Bow volleys only: the staff's orbs keep their queue. */
              if (a.volley) {
                var _vOver = Math.min(50, (Date.now() - a._bornTs) - a.launchDelayMs);
                if (_vOver > 0) a.dist += (a.speedPx != null ? a.speedPx : ARROW_SPEED_PX * (a._rangeMult || 1)) * _vOver / (1000 / 60);   /* v2.3.2891: at the volley's speedPx */
              }
            }
            if (!a._released) a._released = !a.fromGrip || (Date.now() - a._bornTs) >= 110;
            var _released = a._released;
            if (a.fromGrip && (!_released || a._ox == null) && S._bowGripX != null) {
              /* ═══ v2.3.3206: THE GRIP AS AN OFFSET, NOT WHERE YOU LAST SHOT ═══
                 The absolute grip is rewritten only while the bow pose shows
                 (bowGripPoint's note), so between volleys it is where you last
                 SHOT.  `absolute - P` taken on a new shot's first frame is
                 that old spot, and the 110 ms nock is what used to put it
                 right: at 60 fps the pose republishes it before release.  At a
                 few frames a second the nock is one frame and the arrow left
                 from the old spot -- found by mp-bowprops, its first arrow
                 after a walk leaving 621 px away.  The offset pair is written
                 on the same line and stays the grip's place on YOU. */
              var _gripDx = S._bowGripDX, _gripDy = S._bowGripDY;
              if (typeof _gripDx === 'number' && isFinite(_gripDx) && typeof _gripDy === 'number' && isFinite(_gripDy)) {
                a._ox = _gripDx;
                a._oy = _gripDy;
              } else {
                a._ox = S._bowGripX - P.x;
                a._oy = S._bowGripY - P.y;
              }
            }
            var _ox = a._ox || 0, _oy = a._oy || 0;
            /* ═══ v2.3.3206: THE GROUND UNDER THE SHOT IS UNDER THE BOOTS ═══
               _ox/_oy carry the drawn shot back to the shooter's POSITION, the
               body's centre; `_gdy` (combatHelpers.shotGroundDy, stamped when
               the game fires it) carries it on down to the boots.  Every ground
               question below -- the prop stop, a rock between, where the hit is
               shown -- reads the drawn point minus (_ox, _goy).  A hand-made
               arrow with no `_gdy` keeps the old meaning. */
            var _goy = _oy - (a._gdy || 0);
            /* v2.3.1095: PLANTING -- past the screen edge / max range, flight is
               over.  Arc sharply downward in ABSOLUTE world coords (decoupled
               from the player) and plant once it has dropped a little; the
               `planted` early-return above then holds it for ~2 s.  No hits while
               falling. */
            if (a.planting) {
              /* v2.3.1770: gravity is an ACCELERATION — the velocity gains
                 0.9 per 60fps-frame and the position gains that velocity, so
                 both terms take the scale or a spent arrow falls at the
                 refresh rate too. */
              var _fdt = _combatDt(S);
              a._fallVy = (a._fallVy || 0) + 0.9 * _fdt;
              a._plantY = (a._plantY != null ? a._plantY : a._plantStartY) + a._fallVy * _fdt;
              a._renderX = a._plantX;
              a._renderY = a._plantY;
              a.ang = a.ang + (Math.PI / 2 - a.ang) * 0.35;   // rotate to straight-down
              if (a._plantY - a._plantStartY >= 26) {
                a.planted = true; a.plantedAt = Date.now(); a.ang = Math.PI / 2;
                volleyRested(a, a.plantedAt);   /* v2.3.2848: the volley's burn clock starts with its first arrow down */
              }
              return true;
            }
            /* v2.3.1135: Longshot — bow arrows fly faster (same multiplier
               scales the plant threshold below, so speed AND reach grow
               together and flight TIME stays constant). */
            /* ═══ v2.3.1770: AN ARROW FLIES AT A SPEED, NOT AT A FRAME RATE ═══
               The same defect v2.3.1769 fixed for the player, in the system it
               deliberately left alone.  Both terms below were per FRAME, and
               because BOTH were, total range came out fps-independent by
               accident — 8px x N frames of life is the same distance on any
               screen.  What was NOT independent is how long that takes: on a
               144Hz monitor the arrow covered its range in 40% of the time and
               vanished 2.4x sooner, so a shot that led a moving target on a
               phone missed in front of it on a desktop.
               Scaling both keeps the accidental range invariance (the two
               scale together) and makes the flight TIME the same everywhere,
               which is the half that was broken.
               `life` becomes fractional — every reader compares or divides
               (`life <= 0`, `life / 20` for the fade), none index by it. */
            var _pdt = _combatDt(S);
            var _dist0 = a.dist;   /* v2.3.2473: where this frame's step STARTED -- see the prev-point seed below */
            /* v2.3.2262: `speedPx` is an optional per-projectile override.  The
               magic special's three orbs each fly at their own speed (fast,
               medium, slow -- owner), and speed is otherwise a property of the
               weapon TYPE, so the override is the smallest way to let one
               volley disagree with its own type.  Absent on everything else,
               which keeps the bow's _rangeMult path exactly as it was. */
            if (_released) a.dist += (a.speedPx != null ? a.speedPx
              : (a.isStaff ? 5 : ARROW_SPEED_PX * (a._rangeMult || 1))) * _pdt;
            a.life -= _pdt;
            /* ═══ v2.3.2258: A LOOSED ARROW KEEPS THE LINE IT WAS SHOT ON ═══
               Owner: "Instead of the projectile changing course mid flight with
               rotational change of the right joystick, I now want the projectile
               to stay on the original flight path it was shot from and to stay
               on that path until termination."

               TWO things tied a flying arrow to the present, not one.  The
               obvious one is the angle: `a.ang` was rewritten every frame from
               the LIVE lock point or the LIVE aim angle, so turning the stick
               swept the arrow round with it.  The other is the origin --
               position was `P.x + _ox + cos(ang) * dist`, measured from where
               the player IS, so walking after the shot dragged the whole flight
               line along behind you.  A path is an origin AND a direction; both
               have to be stamped at release or it is not the path it was shot
               on.

               BEFORE release the old behaviour is exactly right and is kept:
               while the arrow is nocked (the 110ms in v2.3.1095's latch) it
               rides the bow grip and follows the aim, because it has not been
               loosed yet.  The stamp happens on the first frame after release.

               v2.3.1425's stuck-in-monster arrows return above this line and
               never reach it; planting (below) already flies in absolute world
               coords and is unaffected.

               ═══ v2.3.2260: AND MAGIC FLIES STRAIGHT TOO ═══
               v2.3.2258 left staff bolts homing and said so, on the reading
               that the owner had scoped the request to "bow weapons".  The
               follow-up settles it the other way: "the flight path behavior of
               the bow and magic are BOTH broken", so both keep the line they
               were fired on.

               This is also load-bearing rather than cosmetic.  The same
               version's fix for the cardinal flight path makes `_aiming` and
               `_aimAngle` live for ranged again, and `freeAim` above is
               `S._aiming ? S._aimAngle : null` -- re-read on EVERY frame by
               every projectile that is not a released bow arrow.  Left as it
               was, turning the aim back on would have silently restored
               mid-flight steering to every staff bolt, to the three-orb
               special line (v2.3.2259 -- the orbs would fan apart as the thumb
               moved, undoing "the same linear path"), and to the retreat cone.
               So the two changes have to ship together: the aim comes back,
               and the projectiles stop listening to it after release.

               ═══ v2.3.2261: ...AND MAGIC IS PUT BACK THE WAY IT WAS ═══
               Owner: "Magic projectiles still need the ability to change course
               with the right joystick rotation mid flight" / "Keep bow mechanics
               the same."  Which is the pre-v2.3.2258 split exactly: the original
               request that started all of this was scoped to BOW ("the
               projectile to stay on the original flight path it was shot from"),
               v2.3.2260 over-applied it to staff, and this puts the line back
               where the owner drew it.

               `!a.isStaff` restores BOTH halves of the freeze for magic, not
               just the angle -- the origin too, because _pathX is only stamped
               inside this branch.  So a staff bolt once again sweeps around the
               PLAYER rather than around its launch point, which is what it did
               before v2.3.2258 and therefore what "still need the ability" is
               describing.  Worth naming because it is a second behaviour riding
               on one flag: walking after a cast drags the bolt's line along with
               you.  That was a real defect for BOWS (v2.3.2258's note) and is
               the accepted cost of homing for magic; if it reads wrong in play
               it is separable -- keep the origin stamp for staff and re-resolve
               only the angle.

               THE THREE ORBS STAY COLLINEAR.  They re-resolve a.ang from the
               same lockPt / freeAim on the same frame, so they sweep together
               and v2.3.2259's "same linear path" survives -- the line rotates,
               it does not fan. */
            var _straight = _released && !a.isStaff;
            if (_straight && a._pathX == null) {
              /* First frame after release: freeze the launch point in ABSOLUTE
                 world coords, the grip offset included, and keep whatever angle
                 the aim resolved to on this frame -- that is the line the shot
                 was actually taken along. */
              /* v2.3.2848: ...and the bow volley's second and third arrows take
                 the FIRST one's line, origin and angle both, so the three
                 follow each other (owner) instead of each aiming afresh from
                 wherever the player has walked in the ~100 ms between them. */
              var _vPath = a.volley && a.volley.path;
              if (_vPath) {
                a.ang = _vPath.ang; a._aimAt = _vPath.aimAt;
                a._pathX = _vPath.x; a._pathY = _vPath.y;
              } else {
                if (lockPt) { a.ang = Math.atan2(lockPt.y - (P.y + _oy), lockPt.x - (P.x + _ox)); a._aimAt = lockId; }
                else if (freeAim !== null) { a.ang = freeAim; a._aimAt = null; }
                a._pathX = P.x + _ox;
                a._pathY = P.y + _oy;
                releaseRelay(a);   /* v2.3.5905: the relay held for release goes now, on this line */
                if (a.volley) a.volley.path = { x: a._pathX, y: a._pathY, ang: a.ang, aimAt: a._aimAt };
              }
            }
            if (!_straight) {
              if (lockPt) { a.ang = Math.atan2(lockPt.y - (P.y + _oy), lockPt.x - (P.x + _ox)); a._aimAt = lockId; }
              else if (freeAim !== null) { a.ang = freeAim; a._aimAt = null; }
            }
            var _bx = a._pathX != null ? a._pathX : P.x + _ox;
            var _by = a._pathY != null ? a._pathY : P.y + _oy;
            /* v2.3.2426: last frame's drawn position, kept BEFORE this frame's
               is written, so the two hit tests below can measure the segment
               the arrow actually travelled rather than the point it stopped
               at.  Stamped here rather than at the top of the update because
               this is the only branch that FLIES — the stuck, held and
               planting branches above all freeze _renderX, and a segment
               built from one of those is not a flight path. */
            /* ═══ v2.3.2473: THE FIRST FLIGHT FRAME SWEEPS FROM ITS LAUNCH POINT ═══
               `_renderX` does not exist yet on a projectile whose FIRST update
               is a flying one -- anything without the bow's nock latch, which
               is every staff bolt and the bow special (it carries no
               `fromGrip`, so `_released` is true immediately).  `_prevX` came
               out undefined there, and _projCapsule falls back to
               `px = a._renderX`: the capsule became the arrow's drawn body
               sitting at where it had ARRIVED, with nothing behind it, so that
               first step went untested as a segment.

               Seeding the previous point at the pre-step distance makes the
               first frame sweep 14 -> 86 the way every later frame sweeps,
               which is the geometry the drawn arrow actually travels.  It is
               the same principle v2.3.2426 and v2.3.2433 shipped -- test the
               segment the sprite crossed, not the point it stopped at -- and
               v2.3.2473's 3x speed makes that untested first step three times
               longer than it used to be.

               HONEST ABOUT ITS EVIDENCE.  This was written to explain five bow
               specials missing charging slimes in mp-hitreal, and IT DOES NOT
               EXPLAIN THEM: a scenario that scripts exactly that charge, with
               the frame rate throttled to pin _dtScale at its x3 clamp, hits
               all four cases WITH this change and without it.  So the hitreal
               misses have some other cause and are still open (reported on the
               PR).  What is kept here is only the narrow claim the code
               supports -- a segment test should test the whole segment -- and
               the measurement that it changes no observed outcome, which is
               why it is safe to keep rather than a fix to rely on. */
            if (a._renderX == null || a._renderY == null) {
              a._prevX = _bx + Math.cos(a.ang) * _dist0;
              a._prevY = _by + Math.sin(a.ang) * _dist0;
            } else {
              a._prevX = a._renderX; a._prevY = a._renderY;
            }
            a._renderX = _bx + Math.cos(a.ang) * a.dist;
            a._renderY = _by + Math.sin(a.ang) * a.dist;
            if (a.life <= 0) return false;
            /* v2.3.1095: range / screen-edge limit (regular arrows, not staff
               magic).  Once a flying arrow nears the visible edge or exceeds the
               max flight distance, begin the downward plant rather than flying
               on forever. camera.x/y is the viewport top-left in world coords. */
            if (!a.isStaff && _released) {
              /* v2.3.3489: 24 px of flight short of the edge it is flying
                 TOWARD (arrowEdge.js) -- it was within 24 px of ANY edge, so an
                 arrow loosed with the bow already in that band came down at
                 once, at a monster right in front of you; the gate and the
                 aiming line read the same rule from the grip (monsterCombat) */
              var _edge = arrowEdgeRoom(S.camera, S._viewW, S._viewH, a._renderX, a._renderY, a.ang) <= 0;
              /* v2.3.1335 (owner): bow range -25% (900 -> 675). */
              if (_edge || a.dist > rangedBasePx() * (a._rangeMult || 1)) {   /* v2.3.6986: the worker's reach (gameSystems.js rangedBasePx) */   /* v2.3.2448: named, and the sight stream draws to the same number */
                a.planting = true;
                a._plantX = a._renderX;
                a._plantStartY = a._renderY;
                /* v2.3.2848: a volley that missed stands in the ground as three
                   arrows, not one: each plants a little short of and beside the
                   one before (bowVolley.js PLANT_SPREAD).  Under one step of
                   flight, so it reads as where it came down, not as a jump. */
                var _vSp = a.volley ? BOW_VOLLEY.PLANT_SPREAD[a.volleyIx] : null;
                if (_vSp) {
                  var _vPc = Math.cos(a.ang), _vPs = Math.sin(a.ang);
                  a._plantX += _vPc * _vSp.along - _vPs * _vSp.side;
                  a._plantStartY += _vPs * _vSp.along + _vPc * _vSp.side;
                }
                a._plantY = a._plantStartY;
                a._fallVy = 2;        // initial downward kick -> "sharply downward"
                a.life = 999;         // plantedAt governs removal now, not life
                return true;
              }
            }
            /* ═══ v2.3.2652: A PROP IN THE FLIGHT PATH STOPS THE SHOT ═══
               Owner: "I would like it if these props could block my and enemy
               attacks."

               BEFORE the monster loop, because a shot that hit the rock never
               reached the monster behind it -- testing after would let a
               single frame's step register the hit and then stop the arrow,
               which is the same frame-clock bug v2.3.2426 fixed for hits.

               GROUND SPACE, not flight space.  The arrow is drawn from the bow
               GRIP (_bx/_by = P.x+_ox, P.y+_oy), so _renderX/_renderY sit a
               grip's offset above the shooter's feet, while a prop footprint
               is a box on the floor.  Subtracting the same offset the flight
               was built from puts both in the coordinates movement and depth
               sorting already use -- at dist 0 that returns exactly P.x/P.y,
               which is the check that says the conversion is right.

               The SEGMENT this frame, for the reason the header gives: the
               step runs to 48px and a point test would sample either side of
               a 42px-deep footprint and never see it.

               This is the half of the feature the CLIENT owns. A ranged hit is
               decided entirely here (the worker only clamps range/arc and
               deliberately has no proximity gate on ranged at all, so that the
               bow special can keep chipping while you kite) -- so refusing to
               claim the hit IS the block, and the worker needs no matching
               test to agree with it. */
            /* v2.3.2699: sweepBlockPoint, NOT attackBlockPoint.  This asks about
               one frame's STEP, and attackBlockPoint skips a box whenever either
               end is inside it -- so the step that reaches a rock (leading end
               inside) and every step after (trailing end inside) were all
               skipped, and no arrow ever stopped.  With no test on the worker
               for a player's ranged hit (above), that meant arrows and staff
               bolts sailed through props and hit monsters behind them from the
               day this shipped.  The sweep counts the leading end; see its
               header in worldProps.js. */
            /* ═══ v2.3.2701: DECIDED HERE, APPLIED AFTER THE MONSTER LOOP ═══
               v2.3.2699 stopped the arrow right here and returned, so the
               monster loop never saw the step that reached a rock.  Three
               things were wrong around that, found by mp-lockaim and by
               working the geometry through afterwards:

               1. A MONSTER STANDING IN THE ROCK -- see _quarryInBox.  An empty
                  footprint still stops the arrow at its face; one holding
                  what the arrow is flying at lets it in, and its flight ends
                  at that box's FAR face if it comes out unspent, so a missed
                  shot still cannot fly on behind the rock.

               2. A MONSTER RIGHT IN FRONT OF THE ROCK.  When one step covered
                  both its circle and the rock face -- a 48px step at 30fps,
                  more under a slow clock -- the arrow planted on the rock and
                  the monster in front of it was never tested: the frame-clock
                  miss v2.3.2426 fixed for hits, back again.  Now the step is
                  cut at the face and the loop tests what is left of it.

               3. HITS THROUGH A THIN ROCK -- see _rockBetween, in the loop.

               The stop itself is the v2.3.2652 code, moved below the loop
               unchanged: plant on the face, or for magic, be spent on it. */
            /* ═══ v2.3.3206: "AT DIST 0 THAT RETURNS EXACTLY P.x/P.y" WAS THE CHEST ═══
               v2.3.2748 found the player's position is the body's CENTRE, 52 px
               over the boots, and moved walking down to the boots; this test
               stayed up at the chest.  Standing at the Town Hall's front the
               chest is already inside its footprint, which a step that starts
               inside never stops at -- the owner's "shoot at ... buildings",
               point blank, went straight through.  With `_gdy` (_goy above) dist
               0 is the boots. */
            /* ═══ v2.3.3501: AN AIMED SHOT'S GROUND RUNS BOOTS TO FEET ═══
               The drawn point minus (_ox, _goy) is the parallel line; a shot
               fired at a target (`_gf`, shotAimAt) slides that offset so its
               ground point reaches the target's FEET as the drawn point reaches
               it (shotGround.js).  At this step's start (`_off0`, also every
               rock-between and stray-shot question below) and its end. */
            /* A locked BOLT is steered at its target every frame (above), so
               its aim follows the target, circle and feet moved together; an
               arrow's line was fixed as it left, and so is its aim. */
            if (a._gf && a.isStaff && lockPt && lockId != null && a._aimAt === lockId
              && (lockPt.x !== a._gf.cx || lockPt.y !== a._gf.cy)) {
              a._gf = shotAim(lockPt.x, lockPt.y, a._gf.r, a._gf.fx + (lockPt.x - a._gf.cx), a._gf.fy + (lockPt.y - a._gf.cy));
            }
            var _off0 = shotGroundOffset(_bx, _by, a.ang, _ox, _goy, a._gf || null, _dist0);
            var _off1 = shotGroundOffset(_bx, _by, a.ang, _ox, _goy, a._gf || null, a.dist);
            var _propStop = null;
            if (_released && !a.planting) {
              var _gx0 = a._prevX - _off0[0], _gy0 = a._prevY - _off0[1];   /* v2.3.3206: _goy, to the boots; v2.3.3501: _off0 */
              var _gx1 = a._renderX - _off1[0], _gy1 = a._renderY - _off1[1];
              /* Out the far side of a rock it was let into: that face ends it. */
              var _ib = a._inBox;
              if (_ib && !(_gx1 >= _ib.x0 && _gx1 <= _ib.x1 && _gy1 >= _ib.y0 && _gy1 <= _ib.y1)) {
                _propStop = boxExitPoint(_ib, _gx0, _gy0, _gx1, _gy1);
                a._inBox = _ib = null;
              }
              var _gp = sweepBlockPoint(S.currentZone, _gx0, _gy0, _gx1, _gy1, _shotSkipOf(a) || undefined);   /* v2.3.3206: over the low things, bar the one it is aimed at */
              if (_gp && !(_propStop && _propStop.t <= _gp.t)) {
                if (!_propStop && !_ib && _quarryInBox(S, a, _gp.box)) {
                  /* Let in.  If this same step already comes out the far side
                     (a thin rock, a long step) it ends there, after the loop
                     has had its chance at the monster inside. */
                  a._inBox = _gp.box;
                  _propStop = boxExitPoint(_gp.box, _gx0, _gy0, _gx1, _gy1);
                  if (_propStop) a._inBox = null;
                } else {
                  _propStop = _gp;
                }
              }
              /* Put it back into flight space to draw, so the arrow stops
                 against the face of the rock it is drawn against -- and so
                 the loop below sweeps only the part of the step before it. */
              /* v2.3.3501: by the offset where it stopped, part way along the step */
              var _offS = _propStop ? shotGroundOffset(_bx, _by, a.ang, _ox, _goy, a._gf || null,
                _dist0 + (a.dist - _dist0) * (isFinite(_propStop.t) ? _propStop.t : 1)) : null;
              if (_propStop) { a._renderX = _propStop.x + _offS[0]; a._renderY = _propStop.y + _offS[1]; }
            }
            var hit = false;
            if (S.monsters) S.monsters.forEach(function (m) {
              /* Non-piercing arrows bail after the first hit (default).
                 Piercing arrows keep iterating so a single shot chains
                 through every monster in its hit radius; hitIds still
                 prevents the same monster from taking multiple ticks
                 of damage from one arrow. */
              /* v2.3.1426: a stuck special takes no further hits -- the
                 bow special pierces, so without this gate it would keep
                 chaining through monsters after embedding in one.
                 v2.3.1435: the staff-special volley shared volleyHitIds
                 -- one orb per monster; sister orbs passed it and flew on
                 to the rest of the pack (owner: special was 4-hitting
                 single monsters).
                 v2.3.2259: NOTHING SETS volleyHitIds ANY MORE.  The owner
                 asked for the three-hits-on-one-monster shape back ("so
                 that way a monster can get hit 3 times in a row"), so the
                 staff special stopped sharing a set.  The guard is left
                 standing because it is the mechanism a shared-hit volley
                 needs and it is inert without the field -- but do not read
                 it as live behaviour. */
              /* v2.3.2224: `isIntangible` sits with !m.alive because it means
                 the same thing to a projectile -- there is nothing here to
                 collide with.  NOT added to hitIds, so a pierce shot does not
                 spend one of its targets on a mound of snow, and the arrow
                 flies on to whatever is behind it. */
              if (!m.alive || isIntangible(m) || a.hitIds.has(m.id) || (hit && !a.pierce) || a.stuckIn
                  || (a.volleyHitIds && a.volleyHitIds.has(m.id))) return;
              /* Same y-offset fix as the melee path — fodder slimes
                 render at 96 px anchored at the feet, sprite mid-frame
                 at m.y - 40, so projectiles aim there (v2.1.72).
                 Snowman is taller (64 px sprite anchored to the feet
                 at m.y + 13), visual center ~19 px above m.y and arms
                 that extend outward — needs both the y-offset and a
                 wider radius. */
              /* v2.3.1111: Y offsets now come from the shared body-centre
                 table (monsterBodyOffsetY -- same values this block carried
                 inline).  Radii stay per-archetype below. */
              /* v2.3.1535: same reskin resolution as the melee path -- a
                 variant used to miss every case here and keep the bare
                 default radius while monsterBodyOffsetY put its centre at
                 the feet.  See hitShapeOf. */
              /* v2.3.2473: the radius table moved to monsterProjRadius (top of
                 file) so the bow's sight gate can ask the same question this
                 test answers.
                 v2.3.6702: the `_archProj` once kept here for the body centre
                 was read by nothing; its unused name is deleted (card TD PR 3). */
              var _hitR = monsterProjRadius(m, S, a);
              /* v2.3.1111: hit-test against the RENDERED position when the
                 monster is interpolating (server-driven monsters draw at
                 renderX/Y, trailing the logic m.x by ~4 frames of motion) --
                 a visually-on-target shot at a walking monster used to miss
                 in the travel direction because the hitbox led the sprite. */
              var _hitX = (typeof m.renderX === 'number') ? m.renderX : m.x;
              var _hitBaseY = (typeof m.renderY === 'number') ? m.renderY : m.y;
              var _mProjY = _hitBaseY - _projCentreLift(S, a, m);   /* v2.3.2845: round the torso, for the monster it was aimed at */
              /* v2.3.2426: the SEGMENT this frame, not the endpoint — see the
                 header.  a._prevX is undefined on the first flight frame and
                 _segGap falls back to the point test there.
                 v2.3.2433: ...and the segment now carries the projectile's own
                 drawn BODY, so what is tested is the sprite the player can see
                 rather than a point at its anchor.  `_hitR` here is the
                 MONSTER's radius with no projectile allowance baked into it
                 (unlike the PvP numbers next door -- see the header), so the
                 half-thickness is a straight capsule-vs-circle sum. */
              var _hitHalf = _projCapsule(a);
              var _segD = _segGap(_hitX, _mProjY, _capAx, _capAy, _capBx, _capBy);
              var _hitRE = _hitR + _hitHalf;
              /* v2.3.2701: touching is not enough if a rock stands between. */
              if (_segD < _hitRE && _rockBetween(S, a, _off0[0], _off0[1], _hitX, _hitBaseY)) return;   /* v2.3.3501: _off0 */
              if (_segD < _hitRE) {
                /* ═══ PUT THE IMPACT WHERE IT HAPPENED ═══
                   Only in the case the old test would have MISSED, which keeps
                   every previously-landing shot byte-identical: there the point
                   was already inside and nothing moves.  For a newly-caught
                   shot the arrow's drawn position is wherever the frame clock
                   left it — one whole step past the target, up to 48px — and
                   spawning the impact FX there (and letting the arrow die
                   there) reads as an arrow that vanished before it arrived or
                   burst in mid-air behind its target.  The crossing point lies
                   ON this frame's segment, so this never moves the arrow
                   backwards past where it already was. */
                var _pointD = Math.sqrt(Math.pow(_hitX - a._renderX, 2) + Math.pow(_mProjY - a._renderY, 2));
                if (_pointD >= _hitRE) { a._renderX = _segHitX; a._renderY = _segHitY; }
                a.hitIds.add(m.id);
                if (a.volleyHitIds) a.volleyHitIds.add(m.id);   /* v2.3.1435: claim for the whole cone */
                /* v2.3.4387: a special's element is the second gem, or the first on a
                   one-gem weapon, as the sword's (monsterCombat v2.3.3513) and
                   the worker's (weapongem.js weaponHitElement): read as
                   element2 alone, a one-gem bow's or staff's special showed no
                   status here while the worker put one on (VB-1 G1-7) */
                var arrowElem = a.isSpecial ? activeWpn && (activeWpn.element2 || activeWpn.element1) : activeWpn === null || activeWpn === void 0 ? void 0 : activeWpn.element1;
                if (arrowElem) {
                  var _ELEMENTS$arrowElem;
                  var statusId = (_ELEMENTS$arrowElem = ELEMENTS[arrowElem]) === null || _ELEMENTS$arrowElem === void 0 ? void 0 : _ELEMENTS$arrowElem.status;
                  if (statusId) {
                    applyStatus(m, statusId, S.player, Date.now());
                    /* §12.2 cert — first elemental status applied (ranged). */
                    masteryEarnCert('first-status');
                    /* v2.3.1747: combo "Next" status extension removed with the chain. */
                  }
                }
                var arrowCollision = null;
                if (arrowElem && S.rpg) {
                  arrowCollision = resolveCollision(m, arrowElem, S.player, S.rpg, Date.now());
                }
                if (m._invulnerable) {
                  pushDmgPopup(S, m.x, m.y - 20, 'IMMUNE', '#888');
                  a.hit = true;
                  return;
                }
                var _hpBefore = m.curHp;
                /* v2.3.2848: the bow volley shoves a monster once -- its first
                   arrow to hit it does, the rest send noKb (bowVolley.js) */
                var _vShove = volleyShoves(a, m.id);
                /* v2.3.109: variant incomingDmgScalar removed (WYSIWYG)
                   -- arrow damage lands at its displayed value. */
                var _arrowDmg = a.dmg;
                if (!S._serverMonsters) m.curHp -= _arrowDmg;
                /* Client-local zones only -- server zones use monster_hit (Fix B). */
                if (!S._serverMonsters) act('monster_dmg_at', { id: S.myId, x: m.x, y: m.y, dmg: _arrowDmg, isCrit: false });   /* v2.3.5187: through the action door (actions.js) */
                /* Hit-reaction (ranged variant) — mirrors the melee path.
                   ═══ v2.3.2844: THE PICTURE WAITS FOR THE SHOT TO LAND ═══
                   The recoil, the white flash, the material burst (v2.3.2843)
                   and the snowman's grunt used to fire HERE, on the frame the
                   shot's capsule first touched the monster's hit CIRCLE -- a
                   ring round the body, 18-50 px out from its centre, so every
                   shot burst on the same invisible edge.  They now fire where
                   and when the shot LANDS, inside the body: _projImpactFx,
                   called from the landing at the end of this block (or from
                   the stuckIn branch for a bow special).  The retaliation below
                   is behaviour, not a picture, so it still happens on contact. */
                {
                  var _hitArchR = m.archetype || m.type;
                  var _hitBaseR = baseArchetypeOf(_hitArchR);
                  /* Retaliation — mirrors the melee path so arrow/staff
                     hits also force fireGoblin to chase the player for 5s. */
                  if (_hitBaseR === 'fodder' && m.curHp > 0) {
                    m._aggroed = true;
                    m._aggroTs = m._aggroTs || Date.now();
                    m._chaseUntil = Date.now() + 5000;
                  }
                }
                /* Count-based weight: 1 per landed projectile.  Bow hits
                   feed Agility, staff hits feed Mind — so ranged kills
                   train Agility and magic kills train Mind via
                   distributeKillXpToBuild's share split.  Power stays
                   reserved for melee swing damage. */
                if (S.rpg && _vShove) addBuildUse(S.rpg, isStaffProj ? 'mind' : 'agility', 1);   /* v2.3.2848: a volley counts once per monster, as the one arrow did */
                if (!isStaffProj) bowFeelContact(S, a, m);   /* v2.3.4802: a drawn arrow's spark and sound, sized by its draw (nothing for any other) */
                /* T2: damage-driven weapon-skill XP — the equipped slot
                   resolves to Bow or Staff at hit time. */
                if (S.rpg) {
                  var _wlR = awardWeaponXp(S.rpg, _arrowDmg);
                  if (_wlR) {
                    pushDmgPopup(S, m.x, m.y - 44, _wlR.cat.toUpperCase() + ' Lv ' + _wlR.level + ' · +' + _wlR.points + 'pt', '#5b52ff');
                    try { BT_AUDIO.levelUp(); } catch (e) {}
                  }
                }
                if (S._serverMonsters && S.channel) {
                  releaseRelay(a);   /* v2.3.5906: a nocked arrow's held relay goes before its first claim (the gatekeeper's sitting 45) */
                  act('monster_damage', {
                    /* v2.3.1114: carry the projectile's element -- the
                       server now drives authoritative statuses/DoT/
                       collisions from it (melee always sent it; this was
                       null, so bow/staff builds had no server elemental). */
                    monsterId: m.id, zone: S.currentZone, element: projElem || null,
                    /* Arrow path = ranged; worker uses this to deny the
                       melee-only lifesteal even if activeSlot drifted
                       (that gate is slot-keyed, so special can't leak it).
                       Server rolls the damage.
                       v2.3.1238: ranged specials declare special:true.
                       This was hardcoded false ("ranged shots are never
                       special") -- wrong: the bow heavy and the staff
                       3-bolt cone are BOTH projectiles spawned with
                       isSpecial:true (playerActions.js).  The worker's
                       hit-cadence floor (server/src/combat.js v2.3.1134)
                       was built with a special lane (<=3 hits/1200ms per
                       monster) EXPLICITLY so the staff cone can land all
                       3 bolts on one target -- but with special:false
                       those bolts fell into the normal 335ms lane and
                       bolts 2-3 were silently dropped, and every ranged
                       special forfeited the server's Mind-scaled 2x
                       special roll (_computeAttackDamage).  Net effect:
                       authoritative ranged-special damage came in far
                       under the client's predicted popups ("kills slowed
                       down after bow/staff specials").  Trust model
                       unchanged: melee has always declared client-side
                       special (monsterCombat.js:1551) and a forged
                       special:true is bounded by the same existing lane
                       cap + _maxDmgForAttacker special headroom.  The
                       special lane shipped v2.3.1134 (on main, deployed)
                       so no caps gate is needed; old clients keep
                       sending special:false and keep the old lane. */
                    slot: isStaffProj ? 'staff' : 'ranged', special: !!a.isSpecial,
                    /* v2.3.4545: the shot this hit belongs to (accuracy.js): an arrow through three monsters is one hit */
                    sn: (!a.isSpecial && a._sn) || undefined,
                    /* v2.3.2848: an arrow of the bow volley is a third of the
                       special (the worker divides its own roll -- combat.js,
                       caps.bowvolley), and only the volley's first arrow into
                       this monster shoves it.  Both absent on every other shot. */
                    part: a.part > 1 ? a.part : undefined,
                    noKb: _vShove ? undefined : true,
                    /* v2.3.2842: the one-bolt staff special carries the three
                       orbs it replaced -- the worker rolls that many special
                       hits and sums them into ONE monster_hit (combat.js).
                       Only ever > 1 on a bolt born under caps.bigorb; left
                       undefined otherwise, which JSON drops from the wire. */
                    orbs: a.orbs > 1 ? a.orbs : undefined,
                    /* v2.3.4615: on the free-swing trial an arrow names its
                       shot (its relay's `ts`), so the worker judges it by the
                       moment it left (freeswing.js _pfBowClaim) */
                    sw: (!isStaffProj && !a.isSpecial && mcPerfectOn(S) && typeof a._shotTs === 'number') ? a._shotTs
                      /* v2.3.4803: and a GATHERED bolt names its shot too (its relay carried `ga`:
                         drawGather.js), so the worker lands its share and its stage's blast;
                         v2.3.4802: ...and a drawn arrow always (its share: drawGather.js) */
                      : (staffSw(S, a) ?? bowFeelSw(a))
                  });
                }
                if (arrowCollision) {
                  var _ELEMENTS$arrowCollis;
                  /* §12.2 certs — collision-driven advancements (ranged). */
                  masteryEarnCert('first-collision');
                  if (activeWpn && activeWpn.isVolatile) masteryEarnCert('first-volatile');
                  if (arrowCollision.resonating) masteryEarnCert('first-resonance-hit');
                  if (arrowCollision.collision && arrowCollision.collision.type === 'capstone') masteryEarnCert('first-capstone');
                  if (!S._serverMonsters) m.curHp -= arrowCollision.damage;
                  var coll = arrowCollision.collision;
                  var elemCol = ((_ELEMENTS$arrowCollis = ELEMENTS[arrowCollision.triggerElement]) === null || _ELEMENTS$arrowCollis === void 0 ? void 0 : _ELEMENTS$arrowCollis.color) || '#fff';
                  /* §5.7 Resonance — bright readout + ring on resonance-timed projectile collisions. */
                  var _arPrefix = arrowCollision.resonating ? '🎯💥' : '💥';
                  var _arColor = arrowCollision.resonating ? '#fffbb0' : elemCol;
                  /* v2.3.2350: the ranged twin of the melee gate -- see the
                     long note at the collision burst in monsterCombat.js.  In
                     a server zone the worker owns this number; the local roll
                     only leaves its styling behind for the echo to wear. */
                  if (!S._serverMonsters) {
                    pushDmgPopup(S, m.x + 8, monsterPopupY(m, -30), _arPrefix + arrowCollision.damage + ' ' + coll.name, _arColor);
                  } else {
                    S._ownCollisionRecent = { id: coll.id, name: coll.name, color: _arColor, prefix: _arPrefix, at: Date.now() };
                  }
                  if (arrowCollision.resonating) {
                    var _arRingR = 28 + arrowCollision.resonanceDepth * 14;
                    for (var _arrp = 0; _arrp < 24; _arrp++) {
                      var _arrpA = (_arrp / 24) * Math.PI * 2;
                      S.hitParticles.push({
                        x: m.x + Math.cos(_arrpA) * _arRingR,
                        y: m.y + Math.sin(_arrpA) * _arRingR,
                        vx: Math.cos(_arrpA) * 0.6,
                        vy: Math.sin(_arrpA) * 0.6,
                        life: 0.45,
                        color: '#ffffff',
                        size: 1.5 + Math.random() * 1.5
                      });
                    }
                  }
                  if (arrowCollision.manaRestored > 0) {
                    pushDmgPopup(S, P.x, P.y - 45, '+' + arrowCollision.manaRestored + ' MP', '#3b82f6');
                  }
                  cue('collision');   /* v2.3.3343: collisionSound is all beep()s, which play nothing */
                  for (var cp = 0; cp < 12; cp++) {
                    S.hitParticles.push({ x: m.x + (Math.random() - 0.5) * 6, y: m.y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5 - 2, life: 0.7, color: elemCol, size: 2 + Math.random() * 2 });
                  }
                  S.screenShake = Math.max(S.screenShake, 4);
                  BT_AUDIO.beep(400, 0.1, 0.12, 'sine');
                  var isNew = discoverCollision(coll.id);
                  if (isNew) {
                    pushDmgPopup(S, P.x, P.y - 60, 'NEW: ' + coll.name + '!', '#f5c542');
                    cue('discovery');   /* v2.3.3343: was collect(), a beep() -- silent */
                  }
                }
                /* ═══ v2.3.2511: AN ARROW SOUNDS LIKE WHAT IT HIT ═══
                   Owner (backlog §2.5): melee hits have been material-keyed
                   since v2.3.2452 -- goo and ember and flesh thud, bone
                   cracks, stone rings -- and arrows and bolts kept playing one
                   flat sample at everything.  So a slime and a skeleton, which
                   sound completely different to a sword, sounded identical to
                   a bow.

                   THE SAME TABLE, NOT A SECOND ONE.  hitMaterialOf(arch).kind
                   is the classifier the sword already uses (monsterCombat's
                   swordHit call) and BT_AUDIO.swordHit is the mixer that owns
                   the per-sample gain trim; routing through it is what keeps
                   the two weapons agreeing about what a mummy sounds like, and
                   it is why no new samples are needed.  `_swordHit` is a
                   misleading name for it by now -- it has been "the
                   material-keyed impact" since v2.3.2452 -- but renaming a
                   function three call sites deep for tidiness is the kind of
                   churn this repo pays for twice.

                   THE VOLUME STAYS THE ARROW'S.  0.6 is what the flat
                   'arrow-hit' was mixed at and what the owner has been hearing;
                   handing swordHit the melee's 0.55 would have quietly
                   re-levelled every ranged hit in the game.

                   MAGIC KEEPS ITS OWN VOICE ON TOP.  A bolt is not a physical
                   impact -- 'magic-hit'/'magic-hit2' is the spell landing --
                   so the material sound is layered UNDER it at a lower level
                   rather than replacing it: the player still hears magic, and
                   still hears what the magic hit.
                   v2.3.2844: played by _projImpactFx now, when the shot LANDS in
                   the body, so the sound and the burst are one event. */
                var _hitMat = hitMaterialOf(m.archetype || m.type);
                /* v2.3.2844: the "blood spray on bow hits" is retired -- seven flat
                   red dots at the monster's FEET on every arrow hit, the same for
                   a slime, a snowman and a skeleton.  It was the last of the flat
                   generic sprays (v2.3.2843 retired the splinters, v2.3.2841 the
                   staff's purple ones): the material burst is the arrow's hit,
                   and it already brings blood where there is blood (the fire
                   goblin, hitMaterialFx). */
                /* Magic orb crash & dissipate — element-tinted impact ring
                   plus radial particle burst when a staff bolt collides.
                   v2.3.2844: drawn by _projImpactFx where the orb LANDS; the
                   notes below are the history of where it is drawn. */
                if (a.isStaff) {
                  /* ═══ v2.3.2505: THE CRASH HAPPENS WHERE THE ORB DID ═══
                   *
                   * Owner (F2): magic orbs "vanish" in Desert Winds.
                   *
                   * MEASURED, not reasoned -- the triage says outright that this
                   * one cannot be judged from code (BACKLOG-TRIAGE-2026-09-14
                   * §2.5), so mp-orbrange §6 flies real orbs at the real zone's
                   * real monsters and reports where each one ends and where its
                   * crash is drawn.  Every orb died on a HIT, with most of its
                   * life left, at the distance of the monster it hit -- the range
                   * is fine and nothing is vanishing.  What IS wrong is the
                   * feedback: the crash ring and its 22 sparks were spawned at
                   * `m.x, m.y` -- the monster's FEET -- while the hit test that
                   * just fired is a circle at its BODY CENTRE (renderY minus
                   * monsterBodyOffsetY).  Measured over six flights: the crash
                   * landed 22-37 px below and 23-42 px to the side of the point
                   * where the orb actually disappeared.
                   *
                   * WHY DESERT WINDS AND NOWHERE ELSE.  That gap IS the body
                   * offset, and this zone is the game's tallest cast: every
                   * archetype here re-skins to the mummy (offset 48), which
                   * turns into the skeleton (60) on its first point of damage.
                   * On a slime (23) the ring lands close enough to read as the
                   * same event.  On a 120px skeleton the orb winks out at chest
                   * height and a small ring flashes at its feet, mostly behind
                   * the sprite -- which from the outside is exactly "it vanished
                   * before it got there".
                   *
                   * The fix is the contact point: the orb's last rendered
                   * position, which is the last place the player's eye had it, so
                   * the crash continues the flight instead of jumping off it.
                   * `m.x/m.y` stays as the fallback for a frame with no render
                   * position yet, because that is what shipped.  Nothing about
                   * the hit, the damage, the knockback or the wire changes --
                   * this moves two rings and a particle spray.
                   *
                   * The knockback angle three lines below already reads
                   * a._renderX/_renderY for the same reason; this block was the
                   * one that did not. */
                  /* ═══ v2.3.2844: ...AND NOW THE ORB IS IN THE BODY WHEN IT DOES ═══
                     The two rings and the staff cast's burst (v2.3.2841) are
                     spawned by _projImpactFx, at the orb, once the landing flight
                     has carried it into the body.  v2.3.2505's rule is unchanged
                     -- the crash continues the flight, where the eye has the orb
                     -- only the flight now ends inside the monster instead of on
                     the ring its hit test draws round it.  Burn marks stay
                     removed (owner): the crash and the material burst are the
                     whole of the mark. */
                }
                var kba = Math.atan2(m.y - a._renderY, m.x - a._renderX);
                /* Special projectiles (bow heavy / staff burst) knock
                   back 3x.  v2.3.1356: owner — monster bounce-back
                   reduced 75% (23/8 -> 6/2; ratio kept).
                   v2.3.1402: owner — all knockback -50% (6/2 -> 3/1). */
                /* v2.3.1476 (owner: "remove regular arrow attack knockback
                   by 75%"): the REGULAR arrow drops 1 -> 0.25.  Scoped to
                   arrows: the special keeps its 3 (it is the heavy shot's
                   whole read), and staff bolts keep 1 — they are not
                   arrows, and nothing was said about magic. */
                var _projKb = a.isSpecial ? 3 : (a.isStaff ? 1 : 0.25);
                if (!_vShove) _projKb = 0;   /* v2.3.2848: the volley's first arrow already shoved it */
                m.x += Math.cos(kba) * _projKb;
                m.y += Math.sin(kba) * _projKb;
                /* Knockback recovery -- see melee path; pauses
                   client-side AI so the bump is visible. */
                m._kbUntil = Date.now() + 200;
                /* v2.3.2841: a staff bolt's hit is drawn once, by its crash above --
                   at the orb, which is v2.3.2505's whole point.  The generic
                   'staff' burst this used to add was a second spray of flat
                   purple dots at the monster's FEET, the exact spot that fix
                   moved the crash away from.
                   v2.3.2843: and the arrow's generic splinter-and-dust spray
                   goes the same way -- brown dots and tan dust at the feet of
                   every monster alike.  The material reaction above (a jet of
                   the monster's own snow / slime / blood / dust / bone from the
                   contact point) is the arrow's hit now. */
                /* Staff projectiles are magic — no physical shaft to
                   leave embedded in the body.  Their visual residue is the
                   crash above (v2.3.2841), and the material reaction (v2.3.2843). */
                /* ═══ v2.3.2511: ONE ARROW, NOT TWO ═══
                   Owner (backlog §2.5): "two stuck arrows on a special".  Both
                   halves were doing their job and neither knew about the
                   other: this block pushes a plain `_stuckArrows` stub for
                   EVERY non-staff arrow -- entityRenderer draws it as the
                   headless pine shaft -- while the special ALSO sets
                   `a.stuckIn = m` a hundred lines below, which rides the
                   monster as the golden flame art for four seconds.  Two
                   drawings of one arrow, which is exactly what the owner sees.
                   The special's own art is the one to keep: it is the shot
                   that was fired, it carries the chip tick, and it is what
                   tells the player their heavy shot landed. */
                /* ═══ v2.3.2844: THE SHOT FLIES ON INTO THE BODY, AND LANDS THERE ═══
                   Owner: "make sure the bolts land somewhere in the center of the
                   target before exploding (with some variation from center for
                   variety) and same with arrows.  Right now it looks like it hits
                   the same invisible edge on every monster."
                   It did.  The hit test above is a capsule against a CIRCLE round
                   the body -- slime 25, snowman 32, mummy 40, skeleton 50, plus the
                   shot's own half-thickness -- so a bolt fired at a slime's centre
                   registered with its orb about 45-49 px out and burst there, in
                   the air in front of a 27 px blob: every staff hit, on every
                   monster, on the same ring.  And a plain arrow's shaft was pinned
                   to one fixed spot on the entry side of a small ellipse (the
                   per-archetype table that lived here: v2.3.1534's slime sheets,
                   v2.3.2511's mummy and skeleton), +/-1.5 px.
                   THE HIT IS UNCHANGED.  This frame still decided it, sent it and
                   applied it -- damage, status, knockback, aggro, XP -- and a shot
                   that touched the circle is a hit exactly as before.  Only the
                   PICTURE moves: the shot is kept alive (`a._land`) and flies on at
                   its own speed to a point in the body's core -- the centre the hit
                   test and the aim already use (monsterBodyOffsetY), give or take
                   LAND_CORE -- and the recoil, flash, burst, crash, sound and stuck
                   shaft all happen there (_projImpactFx).  The point is picked
                   within a few degrees of the shot's own line, so it arrives
                   rather than homes.
                   Not for a bow special that sticks (the stuckIn branch flies it
                   in and lands it) or a piercing shot (it carries on through, so it
                   marks the body where it passes, now). */
                /* ═══ v2.3.2731: ...OR IT SNAPS ═══
                   Owner: "some arrows snapped on hitting the target (still
                   causing the same amount of damage) in maybe every 1 out of
                   every 8 hits".  The damage above has already been dealt and
                   claimed; this only chooses the PICTURE -- a shaft left in the
                   body, or the arrow breaking on it (data/arrowSnap.js decides,
                   on a roll the other screens make the same way).  Not a
                   piercing arrow: it carries on to its next target, and a
                   broken one could not.  v2.3.2844: rolled here, on the hit,
                   and shown where the arrow LANDS (_projImpactFx). */
                var _snapHere = !a.isStaff && !a.isSpecial && !a.pierce && arrowSnaps(S.myId, a._shotTs);
                var _lfx = {
                  arch: m.archetype || m.type,   /* what it is NOW, for the burst at the landing */
                  snap: _snapHere,
                  bolt: !!(a.isStaff || isStaffProj), staff: !!a.isStaff, big: !!a.isSpecial,
                  bigBolt: !!a.big,   /* v2.3.2842: the one-bolt staff special -- its crash runs bigger */
                  elem: projElem || null,
                  orbColor: projElem && ELEMENTS[projElem] ? ELEMENTS[projElem].color : '#a78bfa',
                  kind: (_hitMat && _hitMat.kind) || 'flesh',
                  snd: hitSoundOf(m.archetype || m.type),   /* v2.3.3001: its voice, as it was when hit */
                  stub: !a.isStaff && !a.isSpecial,
                  stubColor: projElem && ELEMENTS[projElem] ? ELEMENTS[projElem].color : '#8B6914',
                };
                if (!a.isStaff && a.isSpecial && !a.stuckIn && m.alive && m.curHp > 0) {
                  a._landFx = _lfx;   /* it sticks, below; the stuckIn branch lands it */
                } else {
                  var _lFront = a.isStaff ? 0 : _projBody(a).front;
                  var _lTipX = a._renderX + Math.cos(a.ang) * _lFront;
                  var _lTipY = a._renderY + Math.sin(a.ang) * _lFront;
                  var _lPt = _pickLanding(S, a, m, _lTipX, _lTipY);
                  if (_lPt.ahead && !a.pierce) {
                    a._land = { m: m, ox: _lPt.x - _lPt.mx, oy: _lPt.y - _lPt.my, front: _lFront, fx: _lfx, until: Date.now() + LAND_MAX_MS };
                    a.life = Math.max(a.life || 0, 30);
                  } else if (a.isStaff) {
                    /* a bolt already at (or past) its point -- a point-blank
                       cast, whose first step starts inside the ring -- bursts
                       where it IS: the eye has the orb there (v2.3.2505) */
                    _projImpactFx(S, a, m, _lfx, _lTipX, _lTipY);
                  } else {
                    /* an arrow the hit's own step carried to or past its point
                       lands ON the point -- its shaft replaces the flying arrow
                       this frame -- and one carrying on through (it pierces)
                       leaves its mark there as it passes */
                    if (!a.pierce) {
                      a._renderX = _lPt.x - Math.cos(a.ang) * _lFront;
                      a._renderY = _lPt.y - Math.sin(a.ang) * _lFront;
                    }
                    _projImpactFx(S, a, m, _lfx, _lPt.x, _lPt.y);
                  }
                }
                if (!S.dmgNumbers) S.dmgNumbers = [];
                /* Cap display at the HP that was actually removed so the kill
                   blow doesn't show an inflated overkill number. */
                var _displayDmg = Math.min(a.dmg, _hpBefore);
                /* ═══ v2.3.2232: IN A SERVER ZONE THE NUMBER COMES FROM THE SERVER ═══
                   The other half of v2.3.2220, which did this for melee and
                   left ranged behind.  Above this line the shot has ALREADY
                   sent monster_damage and the worker rolls its own variance
                   and its own crit, ignoring ours -- so this popup was a
                   second, independent roll that agreed with the truth only by
                   luck, printed BESIDE the authoritative one from monster_hit.
                   Two numbers per arrow, and the wrong one first.
                   Everything above -- impact fx, stuck arrows, knockback,
                   decals -- is still local and instant; only the NUMBER
                   waits, on the schedule the HP bar already used. */
                if (!S._serverMonsters) {
                  pushDmgPopup(S, m.x, monsterPopupY(m, -10), _displayDmg + '', '#ff9', { iconKey: a.isStaff ? 'spell' : 'arrow', special: !!a.isSpecial });
                }
                if (m.curHp <= 0) {
                  /* In server-mode the network monster_killed event is
                     authoritative for XP/T1 distribution — only clamp
                     local HP for display and bail.  Push a visual
                     remnant pile before bailing so kills via bow / staff
                     still leave debris on the ground (fireGoblin debris
                     bug v2.3.10). */
                  if (S._serverMonsters) {
                    m.curHp = 0;
                    hit = true;
                    /* v2.3.2233: ONCE -- see the note at the DoT twin in
                       monsterCombat.js.  Every arrow that lands on a monster
                       already at 0 hp (a pierce volley, a second shot in
                       flight, anything during an exploding slime's fuse)
                       came through here and minted another claimable pile. */
                    dropLocalRemnantOnce(S, m);
                    return;
                  }
                  /* Mummy -> skeleton on overkill (v2.3.135). */
                  maybeTransformMonster(m);
                  m.alive = false;
                  m.respawnAt = Date.now() + 30000;
                  m.statuses = {};
                  try { BT_AUDIO.monsterDeath(m && m.archetype); } catch (e) {}
                  if (S.rpg) {
                    var _R9 = S.rpg;
                    /* v2.3.1120: questTrack workers own _questKills --
                       legacy workers only (see monsterCombat.js gate). */
                    if (!(S._serverCaps && S._serverCaps.questTrack)) {
                      if (!_R9._questKills) _R9._questKills = {};
                      Object.keys(QUEST_CHAINS).forEach(function (qid) {
                        var _R9$_quests;
                        if (((_R9$_quests = _R9._quests) === null || _R9$_quests === void 0 ? void 0 : _R9$_quests[qid]) === QUEST_STATUS.active) _R9._questKills[qid] = (_R9._questKills[qid] || 0) + 1;
                      });
                    }
                    /* XP grant; gold rides on the loot drop only (no
                       direct grant + popup pair anymore — the pickup is
                       the only gold path now). */
                    var _wrMultR = _R9._wellRestedUntil && Date.now() < _R9._wellRestedUntil ? WELL_RESTED_XP_MULT : 1;
                    var _isRareR = Math.random() < 0.002;
                    /* Same variant XP bonus as the melee path -- keeps
                       bow/staff kills on the same XP curve as melee. */
                    var _killXpR = Math.ceil((_isRareR ? m.xp * 3 : m.xp) * _wrMultR * xpMultFor(m));
                    _R9.xp = (_R9.xp || 0) + _killXpR;
                    if (_R9._compStats) {
                      _R9._compStats.monstersKilled = (_R9._compStats.monstersKilled || 0) + 1;
                    }
                    /* +XP popup anchored next to the XP bar (HudPopupOverlay). */
                    pushHudPopup(S, { target: 'xpBar', text: '+' + _killXpR + ' XP', color: '#3ddc97' });
                    distributeKillXpToBuild(_R9, _killXpR);
                    /* Lifesteal helper is melee-only; calling it on a
                       ranged/staff kill is a no-op (activeSlot gate),
                       but we still clear the per-monster damage entry. */
                    applyMeleeLifesteal(S, _R9, m);
                    /* v2.3.910: combat level is DERIVED (set in recalcDerived
                       inside addBuildProg above), so no increment here.
                       v2.3.1342: shared celebrateLevelUps (full burst). */
                    celebrateLevelUps(S, _R9, { setLevelUpMsg: setLevelUpMsg });
                    var isCrit = a.dmg > pDmg;
                    try { BT_AUDIO.deathBoom(m && m.archetype); } catch (e) {}
                    S.screenShake = isCrit ? 6 : 3;
                    /* Bow / staff kill effects.  Wrapped in try/catch +
                       hard-capped particle counts because this path was
                       triggering a full-tab WebKit/WebGL crash on iOS
                       (no JS error captured — pure native OOM-style
                       kill).  Both hitParticles AND deathExplosion
                       rendered the same particles in two separate Pixi
                       Graphics passes, doubling the GPU load right when
                       memory was tightest.  Particles now go ONLY into
                       hitParticles; the deathExplosion entry is dropped
                       (the Pixi effects renderer doesn't read its
                       weaponType/killCollision/etc anyway). */
                    try {
                      var killAngle = a.ang;
                      var arrowDeathParts = [];
                      var _arrowKillElem = arrowElem || projElem || null;
                      var _arrowKillColl = arrowCollision ? arrowCollision.collision : null;
                      var _arrowBodySize = { fodder: 8, brute: 15, swarm: 6, sentinel: 12, volatile: 9, stalker: 10, hexer: 10 }[m.archetype || 'fodder'] || 10;
                      if (_arrowKillColl) {
                        var collFx = getCollisionDeathFX(m.x, m.y, _arrowKillColl.id, killAngle, _arrowBodySize, isCrit ? 1.5 : 1);
                        for (var _ci = 0; _ci < Math.min(collFx.length, 8); _ci++) arrowDeathParts.push(collFx[_ci]);
                      } else if (_arrowKillElem) {
                        var elemFx = getElementDeathFX(m.x, m.y, _arrowKillElem, killAngle, m.color, _arrowBodySize, isCrit ? 1.5 : 1);
                        var _ep = elemFx && elemFx.particles ? elemFx.particles : [];
                        for (var _ei = 0; _ei < Math.min(_ep.length, 8); _ei++) arrowDeathParts.push(_ep[_ei]);
                      } else {
                        for (var dp = 0; dp < 5; dp++) {
                          arrowDeathParts.push({ x: m.x, y: m.y, vx: Math.cos(killAngle + (Math.random() - 0.5) * 1.5) * (2 + Math.random() * 4), vy: Math.sin(killAngle + (Math.random() - 0.5) * 1.5) * (2 + Math.random() * 4) - 2, life: 1, color: m.color, size: 1.5 + Math.random() * 2 });
                        }
                      }
                      for (var _di = 0; _di < arrowDeathParts.length; _di++) S.hitParticles.push(arrowDeathParts[_di]);
                    } catch (_bowFxErr) {
                      console.error('[bow-kill] death FX threw', _bowFxErr && _bowFxErr.message, _bowFxErr && _bowFxErr.stack);
                    }
                    /* Gold rides on the loot — rare kills carry the 10x bonus
                       through the drop instead of via a direct grant. */
                    var _killGoldR = Math.ceil(_isRareR ? (m.gold || 2) * 10 : (m.gold || m.coins || 2));
                    var _shardH = rollMonsterShard(S.currentZone);
                    S.groundLoot.push({ x: m.x + (Math.random() - 0.5) * 15, y: m.y + (Math.random() - 0.5) * 15, coins: _killGoldR, xp: 0, skull: m.type, skullEmoji: '🦴', ts: Date.now(), shard: _shardH });
                    /* v2.3.1141: server-minted drops (caps.weaponDrops)
                       supersede this local mint -- legacy-worker fallback
                       only, same as monsterCombat.js.  NOTE this path's
                       generous linear table (3%+0.1%/lvl, 60/25/12/3
                       rarity split) was never reconciled with the §4.6
                       cubic the melee path uses; the server mint unifies
                       on the cubic. */
                    var dropChance = Math.min(0.15, 0.03 + (m.level || 1) * 0.001);
                    if (!(S._serverCaps && S._serverCaps.weaponDrops) && Math.random() < dropChance) {
                      var _zone7 = ZONES[S.currentZone];
                      var _zoneElem2 = _zone7 === null || _zone7 === void 0 ? void 0 : _zone7.element;
                      var dropRoll = Math.random();
                      var dropTier, dropE1 = null, dropE2 = null, dropName = '', dropVolatile = false;
                      if (dropRoll < 0.60) { dropTier = 'common'; }
                      else if (dropRoll < 0.85) { dropTier = 'elemental'; dropE1 = _zoneElem2 || 'flame'; }
                      else if (dropRoll < 0.97) {
                        dropTier = 'fusion'; dropE1 = _zoneElem2 || 'flame';
                        var palette = ['flame', 'frost', 'water', 'venom', 'storm', 'stone', 'wind'].filter(function (e) { return e !== dropE1; });
                        dropE2 = palette[Math.floor(Math.random() * palette.length)];
                        var volPairs = [['flame', 'water'], ['water', 'venom'], ['venom', 'wind'], ['wind', 'stone'], ['stone', 'storm'], ['storm', 'frost'], ['frost', 'flame']];
                        dropVolatile = volPairs.some(function (_ref19) { var _ref20 = _slicedToArray(_ref19, 2), a2 = _ref20[0], b = _ref20[1]; return dropE1 === a2 && dropE2 === b || dropE1 === b && dropE2 === a2; });
                      } else { dropTier = 'shift'; dropE1 = _zoneElem2 || 'flame'; dropE2 = 'adaptive'; }
                      var dropTypes = ['greatsword', 'sword', 'bow', 'staff'];
                      var dropType = dropTypes[Math.floor(Math.random() * dropTypes.length)];
                      var tierMult = RARITY_TIERS[dropTier].mult;
                      if (dropTier === 'common') dropName = WEAPON_TYPES[dropType].label; else if (dropTier === 'elemental') dropName = dropE1.charAt(0).toUpperCase() + dropE1.slice(1) + ' ' + WEAPON_TYPES[dropType].label; else if (dropTier === 'fusion') dropName = dropE1.charAt(0).toUpperCase() + dropE1.slice(1) + (dropE2.charAt(0).toUpperCase() + dropE2.slice(1)) + ' ' + WEAPON_TYPES[dropType].label; else dropName = 'Prismatic ' + WEAPON_TYPES[dropType].label;
                      S.groundLoot.push({ x: m.x + (Math.random() - 0.5) * 20, y: m.y + (Math.random() - 0.5) * 20, ts: Date.now(), isWeapon: true, weapon: { type: dropType, tier: dropTier, tierMult: tierMult, element1: dropE1, element2: dropE2, name: dropName, isVolatile: dropVolatile }, tierColor: RARITY_TIERS[dropTier].color });
                      pushDmgPopup(S, m.x, m.y - 40, dropName + '!', RARITY_TIERS[dropTier].color);
                    }
                    setRpgState(_objectSpread({}, _R9));
                    /* v2.3.1356: debounced — this runs once PER CORPSE
                       inside the monster forEach; an unlimited-pierce
                       special one-shotting a pack used to fire N
                       synchronous full-blob writes in one frame (the
                       frozen-screen report).  See rpgSave.js. */
                    saveRpgSoon();
                  }
                  /* Kill marker removed — the damage number (capped at
                     remaining HP) plus the death effects already convey
                     the kill without a separate glyph. */
                }
                hit = true;
                /* v2.3.1426 (owner clarification of v2.3.1425): the BOW
                   special arrow EMBEDS in the monster it just hit
                   (survivors only -- a kill lets it pierce onward as
                   before, and a miss still ends in the v2.3.1402 ground
                   plant + lingering AoE).  Entry offset mirrors the
                   stuck-arrow intuition: back along the flight direction
                   so the head buries into the body silhouette; the
                   stuckIn early-return above takes over from the next
                   tick and chips the stuck monster every 0.5s.  Staff
                   orbs are back to dying on their first hit. */
                if (!a.isStaff && a.isSpecial && !a.stuckIn && m.alive && m.curHp > 0) {
                  a.stuckIn = m;
                  a.stuckAt = Date.now();
                  volleyRested(a, a.stuckAt);   /* v2.3.2848: the volley's burn clock starts with its first arrow in */
                  a.life = 999;      /* stuckAt governs removal now, not life */
                  /* v2.3.2844: ...give or take the body's core, so two specials
                     do not stick in the same hole.  It used to JUMP here from
                     the hit circle -- ~95 px in one frame on a slime; the
                     stuckIn branch now flies it the rest of the way in and
                     lands it (_projImpactFx) when it arrives. */
                  var _stCore = _landCore(m, S);
                  a._stickOx = -Math.cos(a.ang) * 8 + _tri() * _stCore[0] * 0.7;
                  a._stickOy = -Math.sin(a.ang) * 8 + _tri() * _stCore[1] * 0.7;
                }
                /* v2.3.1135: finite pierce budget (Piercing channel).
                   pierceLeft = extra targets past the first; once the
                   arrow has hit 1 + pierceLeft monsters, clear the pierce
                   flag so the loop gate stops further hits this frame and
                   the arrow dies below.  Special arrows have pierce:true
                   with pierceLeft undefined — unlimited, unchanged. */
                if (a.pierce && a.pierceLeft != null && a.hitIds.size >= 1 + a.pierceLeft) {
                  a.pierce = false;
                }
              }
            });
            /* ── PvP projectile hits (v2.3.1302) ──
               Duel bug (owner two-player report): only the melee swing
               ever emitted player_attack, so bow arrows and staff bolts
               sailed straight through the opponent — "only melee damage
               hurt the other player".  Mirror the melee §19 intent gate
               (monsterCombat.js): report a hit ONLY on an intentional
               target — the duel opponent or a tap-locked player — never
               a bystander, so a co-op partner can't eat (or stop) a
               stray arrow.  The server's _pvpAllowed consent gate stays
               the real authority; this is just the report.  The server
               damage popup arrives via pvp_hit (gameEvents), so no
               local damage number here — impact FX only. */
            /* v2.3.1605: same duel-in-town fix as the melee gate
               (monsterCombat.js).  The safe-zone test sat AHEAD of the duel
               test, so arrows and bolts were dropped in town exactly as swings
               were — which is why "dueling only works with sword" understated
               it: in town nothing worked, and outside town only melee had ever
               been wired before v2.3.1302.  Consent overrides the zone rule;
               free-fire still needs a lawless zone and a deliberate lock-on. */
            /* ═══ v2.3.3267: ...AND EVERY ONE OF YOUR SPARRING CLONES ═══
               The owner, after the first spar: "attacks need to hit the clone
               even when you aren't locked on target".  The one target above
               stays exactly as it was (the duel opponent, or the player locked
               where your PvP test may try them); your live clones are tried
               after it whether or not anything is locked, as a monster is
               (game/sparTargets.js) -- each named as its claim's `target`, so
               no other player is ever touched by it.  A piercing shot may take
               more than one in a frame, as it does monsters. */
            var _pvpLockId = S._inDuel ? S._inDuel.opponent
              : ((!((ZONES[S.currentZone] || {}).safe) && S.lockedTarget && S.lockedTarget.type === 'player' && S.lockedTarget.id)
                ? S.lockedTarget.id : null);
            var _pvpList = (!hit && S.others) ? shotPlayerTargets(S, _pvpLockId) : null;
            if (_pvpList && _pvpList.length) {
              /* v2.3.1919: QA probe.  Arrows and magic were measured doing
                 ZERO damage in duels (tools/qa/mp/mp-duelfeel.mjs: 64
                 projectiles sent, 0 HP removed) while the wire showed no
                 player_attack at all — so the miss is HERE, in the impact
                 test, not on the server.  Reports how close the projectile
                 actually got, which is the number that decides it. */
              if (typeof window !== 'undefined') {
                var _pq = window.__btPvpProj || (window.__btPvpProj = { gated: 0, noTarget: 0, tested: 0, hits: 0, closest: 1e9 });
                _pq.gated++;
              }
              for (var _pvpK = 0; _pvpK < _pvpList.length && !(hit && !a.pierce); _pvpK++) {
              var _pvpTid = _pvpList[_pvpK];
              var _pvpO = S.others[_pvpTid] || null;
              if (!_pvpO && typeof window !== 'undefined' && window.__btPvpProj) window.__btPvpProj.noTarget++;
              if (_pvpO && !a.hitIds.has('p_' + _pvpTid)) {
                var _pvpX = (typeof _pvpO.renderX === 'number') ? _pvpO.renderX : _pvpO.x;
                var _pvpY = (typeof _pvpO.renderY === 'number') ? _pvpO.renderY : _pvpO.y;
                /* Body centre sits above the feet anchor — same intuition
                   as monsterBodyOffsetY; player sprites are fodder-scale. */
                /* v2.3.2433: 22 is the PLAYER's body; the staff's 34 is that
                   plus a bolt's half-thickness, added by hand long ago.  Named
                   so the generalisation below reads as the same idea. */
                var _pvpHitR = a.isStaff ? 34 : PVP_BODY_R;
                if (a.isSpecial) _pvpHitR *= 1.5;
                /* v2.3.2426: the SEGMENT this frame, not the endpoint.  This is
                   the one with no safety net — the worker never re-simulates a
                   projectile, so whatever this line decides is final. */
                /* v2.3.2433: the drawn body, swept — see the header.  The
                   radius is max(what it was, the player's 22px body + this
                   projectile's drawn half-thickness), so magic and both
                   specials keep the exact numbers they have today (34, 33, 51
                   against 33.5, 32.9, 41.2) and only the plain arrow moves,
                   22 -> 28.6.  A floor rather than a replacement precisely so
                   this cannot quietly shrink anything. */
                var _pvpHalf = _projCapsule(a);
                _pvpHitR = Math.max(_pvpHitR, PVP_BODY_R + _pvpHalf);
                var _pvpPointGap = Math.sqrt(Math.pow(_pvpX - a._renderX, 2) + Math.pow(_pvpY - 24 - a._renderY, 2));
                var _pvpGap = _segGap(_pvpX, _pvpY - 24, _capAx, _capAy, _capBx, _capBy);
                /* v2.3.2701: and not through a rock, exactly as for a monster. */
                /* v2.3.3206: a player's position is their body's centre, and a
                   shot fired with `_gdy` looks for rocks at the ground, so the
                   other end of the line is their boots too. */
                var _pvpGy = a._gdy ? _pvpY + playerGroundDy(S.currentZone, _pvpX, _pvpY) : _pvpY;
                if (_pvpGap < _pvpHitR && _rockBetween(S, a, _off0[0], _off0[1], _pvpX, _pvpGy)) _pvpGap = Infinity;   /* v2.3.3501: _off0 */
                /* Impact FX go where the path crossed, and only for a shot the
                   old point test would have missed — see the monster branch. */
                if (_pvpGap < _pvpHitR && _pvpPointGap >= _pvpHitR) { a._renderX = _segHitX; a._renderY = _segHitY; }
                if (typeof window !== 'undefined' && window.__btPvpProj) {
                  window.__btPvpProj.tested++;
                  if (_pvpGap < window.__btPvpProj.closest) window.__btPvpProj.closest = Math.round(_pvpGap);
                  window.__btPvpProj.radius = _pvpHitR;
                }
                if (_pvpGap < _pvpHitR) {
                  if (typeof window !== 'undefined' && window.__btPvpProj) window.__btPvpProj.hits++;
                  a.hitIds.add('p_' + _pvpTid);
                  var _pvpDx = _pvpX - P.x, _pvpDy = _pvpY - P.y;
                  var _pvpDist = Math.sqrt(_pvpDx * _pvpDx + _pvpDy * _pvpDy);
                  S._pvpThreat = Date.now() + PVP_THREAT_DURATION;
                  /* v2.3.3133: the brew it was fired with comes back out for a
                     worker that puts on its own (fightFood.js pvpClaim). */
                  var _pvpC = pvpClaim(S, Math.max(1, a.dmg || 1), a.brew);
                  /* v2.3.5187: through the action door (actions.js) */
                  act('player_attack', {
                    id: S.myId,
                    sn: (!a.isSpecial && a._sn) || undefined,   /* v2.3.4545: the shot it belongs to (accuracy.js) */
                    x: P.x,
                    y: P.y,
                    /* Exact bearing to the target + a narrow arc: the
                       server re-checks angle from the ATTACKER, so a
                       wide arc is unnecessary and exploitable. */
                    angle: Math.atan2(_pvpDy, _pvpDx),
                    /* a.dmg already includes any crit rolled at spawn —
                       critChance 0 so the server can't double-crit it. */
                    dmgBase: Math.max(1, Math.round(_pvpC.dmgBase)),
                    nb: _pvpC.nb,   /* v2.3.3133: 1 = "the worker adds my brew" */
                    critChance: 0,
                    /* Server measures attacker→target distance and
                       rejects hits past payload.range, so claim the
                       actual distance + lag slack, capped just under
                       the server's 950 ranged/staff clamp. */
                    range: Math.min(940, Math.round(_pvpDist + 60)),
                    arc: 0.9,
                    ts: Date.now(),
                    inDuel: !!S._inDuel,
                    special: !!a.isSpecial,
                    /* v2.3.3260: what the shot is, as a monster is told
                       (monster_damage above), for a worker that rolls the
                       hit between players itself (caps.pvpbalance,
                       pvpbalance.js): the big staff bolt's orbs, a volley
                       arrow's share, the retreat shot.  An older worker
                       takes the claim and ignores all three. */
                    orbs: a.orbs > 1 ? a.orbs : undefined,
                    part: a.part > 1 ? a.part : undefined,
                    rs: a.retreatShot ? 1 : undefined,
                    /* v2.3.3264: the gem in the bow or staff, as a monster is
                       told (monster_damage's `element`): a worker with
                       caps.pvpextras puts its status on the player it hit,
                       the same as on a monster.  An older one ignores it. */
                    element: projElem || undefined,
                    /* v2.3.4802: a drawn arrow names its shot (drawgather.js: its share lands as a sword's); absent, today's.
                       v2.3.4803: a gathered bolt's share lands on a player as a sword's does.  ONE key: the two lanes each
                       added an `sw:` here and in an object literal the second silently wins (the arrow's was lost). */
                    sw: staffSw(S, a) ?? bowFeelSw(a),
                    kind: isStaffProj ? 'staff' : 'ranged',
                    /* v2.3.1306: declare the single intended target so
                       the server skips everyone else in the cone — the
                       "never a bystander" promise is now enforced
                       server-side too.  Old workers ignore the field. */
                    target: _pvpTid
                  });
                  /* Impact feedback — sound + a few particles at the
                     target; damage number waits for the server pvp_hit. */
                  /* v2.3.2511: the same material routing as the monster hit
                     above.  A player has no archetype, so 'flesh' -- exactly
                     what monsterCombat passes for an NPC (v2.3.2452). */
                  if (a.isStaff) {
                    BT_AUDIO.magicHit({ vol: 0.3 });
                    try { BT_AUDIO.swordHit({ vol: 0.22 }, 'flesh'); } catch (e) {}
                  } else {
                    try { BT_AUDIO.swordHit({ vol: 0.6 }, 'flesh'); }
                    catch (e) { try { BT_AUDIO.play('arrow-hit', { vol: 0.6 }); } catch (e2) {} }
                  }
                  if (!S.hitParticles) S.hitParticles = [];
                  for (var _pvpP = 0; _pvpP < 6; _pvpP++) {
                    var _pvpA = a.ang + (Math.random() - 0.5) * 0.8;
                    S.hitParticles.push({
                      x: _pvpX + (Math.random() - 0.5) * 4,
                      y: _pvpY - 24 + (Math.random() - 0.5) * 4,
                      vx: Math.cos(_pvpA) * (1.5 + Math.random() * 2.5),
                      vy: Math.sin(_pvpA) * (1.5 + Math.random() * 2.5) - 0.5,
                      life: 0.4 + Math.random() * 0.2,
                      color: a.isStaff ? '#a78bfa' : '#ffd79a',
                      size: 1 + Math.random() * 1.5,
                    });
                  }
                  hit = true;
                }
              }
              }   /* v2.3.3267: each target in turn */
            }
            /* v2.3.3253: no hit, but through a player you could fight in No
               man's land who is not your aim: ask (once) whether to attack
               them -- the shot itself does them nothing (_nmlStrayShot) */
            if (!hit) _nmlStrayShot(S, a, _off0[0], _off0[1]);   /* v2.3.3501: _off0 */
            /* Non-piercing arrows die on the first hit.  Piercing
               arrows survive each hit and only expire when a.life
               (line 8954, decrements each frame) hits zero -- so
               the arrow flies its full range and damages everything
               along the line. */
            /* v2.3.1425: a freshly-stuck orb survives its hit -- the
               stuckIn branch at the top owns its lifetime from here. */
            /* v2.3.2844: ...and a shot flying on into the body it hit survives
               too, until it lands (the `_land` branch at the top). */
            if (hit && !a.pierce && !a.stuckIn && !a._land) return false;
            /* Store render-ready element info */
            a._projElem = projElem;
            a._isStaffProj = isStaffProj;
            if (a._land) return true;   /* v2.3.2844: no prop stop for a shot that has already hit */
            /* v2.3.2701: the prop stop decided above the loop.  Not for a
               special that has just embedded in a survivor -- the stuckIn
               branch at the top owns that arrow now. */
            if (_propStop && !a.stuckIn) {
              /* v2.3.3206: shown ON the prop -- lifted the height the shot flew
                 at (-_goy), but never above PROP_HIT_SHARE of its picture, so a
                 bench or a barrel hit at the boots takes the arrow in its upper
                 part rather than in the air over it (combatHelpers.propHitHeight).
                 What it hit, its face and its ground line are unchanged. */
              /* v2.3.3501: the height it flew THERE: an aimed shot's comes down
                 toward its target's body as its ground nears the feet (_offS) */
              var _offH = _offS || [_ox, _goy];
              var _impX = _propStop.x + _offH[0], _impY = _propStop.y - propHitHeight(_propStop.box, -_offH[1]);
              a._renderX = _impX; a._renderY = _impY;
              a._inBox = null;
              /* ═══ v2.3.2730: AND THE PROP FEELS IT ═══
                 Owner: "subtle debris comes off the props once they're hit by a
                 player projectile ... the bolt projectiles to explode even if
                 they hit props with debris, arrow stuck in (with debris)".
                 Until now a shot that met a rock simply ended: the bolt winked
                 out, the arrow dropped at the foot of the face.  The debris comes
                 BACK off the face (the heading reversed), is keyed to the prop so
                 the renderer's dedup treats the rock as one target, and sounds
                 like the material through the same mixer a monster hit uses. */
              var _pBox = _propStop.box || null;
              var _pId = _pBox ? _pBox.id : null;
              var _pGy = _propStop.y;   /* the ground line at the contact point */
              /* ═══ v2.3.2995: ONE OF THE WHEEL'S OBJECTS ═══
                 Owner: "change the sound if projectiles hit props to be more
                 appropriate for the type of material ... destructive props
                 would be cool ... burn marks from magic or arrows stuck in it".
                 Its footprint says which object (`oi`), and wheelBreak.js
                 answers for it: its own material's sound and pieces, a shake,
                 and a hit toward breaking it. */
              var _wOi = (_pBox && _pBox.oi != null) ? _pBox.oi : null;
              var _wHit = null;
              var _pFace = _pBox ? boxFace(_pBox, _propStop.x, _propStop.y) : 's';
              if (_wOi != null) {
                _wHit = strikeWheelObject(S, { oi: _wOi, x: _impX, y: _impY, gy: _pGy, ang: a.ang + Math.PI,
                  weapon: a.isStaff ? 'bolt' : 'arrow', special: !!a.isSpecial, vol: a.isStaff ? 0.18 : 0.32 });
              } else if (_pId) {
                spawnPropDebris(S, { id: _pId, x: _impX, y: _impY, gy: _pGy,
                  ang: a.ang + Math.PI, weapon: a.isStaff ? 'bolt' : 'arrow' });
                propImpactSound(_pId, a.isStaff ? 0.18 : 0.32);   /* under a monster hit's 0.6: a rock is hit far more often than it is news */
              }
              if (a.isStaff) {
                /* Magic has no plant animation -- it is spent on contact,
                   the same as reaching its range.  v2.3.2730: and it CRASHES
                   there, through the same orbCrashFx a monster hit uses, in the
                   element's colour, with the spell-landing voice on top. */
                orbCrashFx(S, _impX, _impY, projElem && ELEMENTS[projElem] ? ELEMENTS[projElem].color : '#a78bfa',
                  { elem: projElem || null, vdx: a._fxResX, vdy: a._fxResY });   /* v2.3.2841: the staff cast's crash, where the orb was seen */
                try { BT_AUDIO.magicHit({ vol: 0.3 }); } catch (e) { /* audio is best-effort */ }
                /* v2.3.2995: and it leaves its mark on the object, in its
                   element's way (combatHelpers.scorchStyle) -- unless the
                   object broke, or it hit the side you cannot see */
                if (_wHit && !_wHit.broke && _pFace !== 'n') {
                  var _mkStyle = scorchStyle(projElem);
                  if (_mkStyle) markProp(S, { kind: 'scorch', id: _pId, oi: _wOi, x: _impX, y: _impY, gy: _pGy, face: _pFace,
                    r: a.isSpecial ? 18 : 11, style: _mkStyle, glow: scorchGlow(projElem && ELEMENTS[projElem] ? ELEMENTS[projElem].color : null), ttl: SCORCH_MS });
                }
                return false;
              }
              /* v2.3.2995: an arrow that broke what it hit flies on through the
                 pieces (the object's footprint left the walk test in the same
                 call: wheelObjects' onWheelBreak) */
              if (_wHit && _wHit.broke) { a._inBox = null; return true; }
              /* v2.3.2731: ...unless it is one of the one-in-eight that SNAP,
                 which on a rock is the likelier thing an arrow does anyway.
                 Nothing hangs off a plain arrow's planted life (the send-off
                 is the special's), so it can simply go. */
              if (!a.isSpecial && arrowSnaps(S.myId, a._shotTs)) {
                queueArrowSnap(S, _impX, _impY, _pGy, a.ang);
                return false;
              }
              /* v2.3.2995: a plain arrow in one of the Wheel's objects STAYS in
                 it -- a mark on the object (effectsRenderer), not a planted
                 projectile with a 2 s life -- until STUCK_ARROW_MS has passed or
                 the object breaks.  A special keeps its planted life below: its
                 ground ticks and its send-off hang off the arrow itself. */
              if (_wOi != null && !a.isSpecial) {
                markProp(S, { kind: 'arrow', id: _pId, oi: _wOi, x: _impX, y: _impY, gy: _pGy, face: _pFace,
                  ang: a.ang, ttl: STUCK_ARROW_MS });
                return false;
              }
              /* v2.3.2730: an arrow that met a prop STICKS IN IT -- no spent
                 drop to the ground.  It keeps its flight angle and is planted
                 where it hit, so the existing planted life applies unchanged
                 (2 s; a bow special's 4 s of ground ticks and its send-off
                 blast, centred on the stuck point).  `_inProp` tells the
                 renderer to draw it ON the prop -- sorted with the rock, not in
                 the ground layer under everything -- and headless, which
                 `planted` already means: the head is in the rock. */
              a.planted = true;
              a.plantedAt = Date.now();
              a._plantX = _impX;
              a._plantY = _impY;
              a._plantStartY = _impY;
              volleyRested(a, a.plantedAt);   /* v2.3.2848 */
              /* v2.3.2848: three arrows in one hole read as one -- a volley's
                 later arrows stand beside the first, across the line of flight */
              var _vRs = a.volley ? BOW_VOLLEY.PLANT_SPREAD[a.volleyIx] : null;
              if (_vRs && _vRs.side) {
                a._plantX -= Math.sin(a.ang) * _vRs.side;
                a._plantY += Math.cos(a.ang) * _vRs.side;
                a._plantStartY = a._plantY;
              }
              a.life = 999;        // plantedAt governs removal now, not life
              a._inProp = _pId ? { id: _pId, oi: _wOi, gy: _pGy, face: _pFace } : null;   /* v2.3.2995: + which of the Wheel's objects */
            }
            return true;
          });
          flushHeldRelays(_arrPrev, S.arrows);   /* v2.3.5906 */
        }
}

export function updateSlimeProjectiles(S) {
  var P = S.player;
        /* ── Slime projectile simulation + player collision + damage ──
           Spawned by fodder slimes at telegraph end (see attack code).
           Travels in a straight line at proj.speed px/tick toward where
           the player was at fire time. Player can dodge by moving. On
           contact: re-evaluate shield/block (player can raise shield
           mid-flight) and apply damage. */
        if (S.slimeProjectiles && S.slimeProjectiles.length > 0) {
          var _R6P = S.rpg || {};
          var _pInvuln = Date.now() < (S.respawnTimer || 0);
          var _sdt = _combatDt(S);
          S.slimeProjectiles = S.slimeProjectiles.filter(function (proj) {
            /* v2.3.1770: same frame-rate term as the arrow above.  A monster's
               shot that flies faster on a faster screen gives the player less
               time to dodge it, which is the incoming half of the same unfair
               difference — worth fixing even though I could not confirm this
               path still runs (monsters are server-driven since the world
               moved to the worker; this is the local fodder-slime sim, and
               CLAUDE.md's note about client-local logic being a legacy remnant
               applies).  Two lines, correct either way. */
            proj.life -= _sdt;
            if (proj.life <= 0) { queueSnowballBurst(S, proj); return false; }
            var _ppx = proj.x, _ppy = proj.y;
            proj.x += Math.cos(proj.ang) * proj.speed * _sdt;
            proj.y += Math.sin(proj.ang) * proj.speed * _sdt;
            /* v2.3.2657 put a prop test here and it never fired -- see
               v2.3.2699 below for why, and the owner's report that caught it:
               "The client side isn't showing snowballs bursting upon hitting
               props but is successfully mitigating damage server side."

               v2.3.2699: TWO KINDS OF BALL, TWO QUESTIONS.
               A SERVER ball (displayOnly -- the snowman's) already knows where
               it stops: gameEvents asked the worker's exact question when it
               spawned (release point -> aim point, the same four numbers the
               worker tested) and cut its `life` to end on the rock face, so the
               life<=0 branch above bursts it there.  It must NOT be re-tested
               here.  This ball is drawn from the snowman's HAND, not his feet,
               so its drawn line is not the worker's line, and a second test on
               it could burst a ball the worker lets through -- the player would
               take a hit from a ball they watched pop on a rock.
               A LOCAL ball (the legacy client-side slime orb, which rolls its
               own damage) has no worker line to agree with.  It is launched
               from the monster's feet in ground space, so the per-step sweep is
               the exact test for it -- and sweep, not attackBlockPoint, whose
               endpoint rule skips every step of a moving projectile. */
            if (!proj.displayOnly) {
              var _propHit = sweepBlockPoint(S.currentZone, _ppx, _ppy, proj.x, proj.y);
              if (_propHit) {
                proj.x = _propHit.x; proj.y = _propHit.y;
                proj._fxWhy = 'prop';   /* v2.3.2732 */
                queueSnowballBurst(S, proj);
                return false;
              }
            }
            var pdx = P.x - proj.x, pdy = P.y - proj.y;
            if (pdx * pdx + pdy * pdy > 16 * 16) return true;
            /* v2.3.2732: it reached you -- every path below consumes it, and a
               glob that hits you splats on you (a snowball's burst is queued by
               its own displayOnly line, as before) */
            proj._fxWhy = 'player';
            if (!proj.displayOnly) queueShotImpact(S, proj, 'player');
            /* v2.3.1640: a server-thrown projectile (the snowman's
               snowball) is a VISUAL ONLY — the worker scheduled its
               impact when it threw and delivers the damage itself as a
               monster_attack.  Everything below this line is the legacy
               client-authoritative slime path: it rolls its own damage,
               block and hit-react, which for a server monster would
               double-hit the player and take damage authority back to the
               client (rule zero).  Despawn on contact and let the
               server's own event draw the popup, flash and particles. */
            if (proj.displayOnly) {
              /* v2.3.3001: on your raised shield, if it faces the thrower --
                 the worker's own question at impact (_blockArcCovers from the
                 monster), so the ball breaks on the shield, half as loud */
              var _thr = null;
              for (var _ti = 0; S.monsters && _ti < S.monsters.length; _ti++) {
                if (S.monsters[_ti] && S.monsters[_ti].id === proj.ownerId) { _thr = S.monsters[_ti]; break; }
              }
              var _thrX = _thr ? _thr.x : P.x - Math.cos(proj.ang) * 50;
              var _thrY = _thr ? _thr.y : P.y - Math.sin(proj.ang) * 50;
              proj._shotShield = !!(S._shieldUp && isAttackInShieldArc(S, _thrX, _thrY));
              /* one line: mirror-audit counts the flight's endings by it */
              queueSnowballBurst(S, proj); return false;
            }
            if (_pInvuln) return false;
            /* Shield blocks slime projectiles outright — no damage,
               no hit-react, plays the metal-clang shield-block SFX,
               same as the melee block paths. (Previously the projectile
               got reduced damage and still triggered the hit-react +
               the wrong sound.)

               Pass an "incoming-attack" point computed from proj.ang
               (the projectile's travel direction) instead of its
               current x/y. At collision time the projectile can have
               overshot the player by a few px in the direction it was
               traveling, which made the arc test see the attack coming
               from in FRONT of the player even though the slime was
               clearly behind it. The virtual point sits 50 px from the
               player along (proj.ang + π) — i.e. straight back along
               the projectile's path — so the arc check resolves to the
               actual attacker direction. */
            var _atkFromX = P.x - Math.cos(proj.ang) * 50;
            var _atkFromY = P.y - Math.sin(proj.ang) * 50;
            /* v2.3.1705: directional again.  The virtual point below (_atkFromX/Y,
               50px back along the projectile's own travel line) already exists
               precisely because a projectile can OVERSHOOT the player by a few px
               and make a naive test read the attack as coming from in front — so
               the arc test gets that point, not proj.x/y. */
            var pShielded = Date.now() < S.shieldEnd && isAttackInShieldArc(S, _atkFromX, _atkFromY);
            if (pShielded) {
              try { BT_AUDIO.play('shield-block', { vol: 1.0 }); } catch (e) {}
              pushDmgPopup(S, P.x, P.y - 20, 'BLOCK', '#60a5fa');
              S.screenShake = Math.max(S.screenShake || 0, 3);
              S._blockFlash = Date.now();
              if (!S._impactRings) S._impactRings = [];
              S._impactRings.push({
                x: P.x, y: P.y, ts: Date.now(),
                color: '#60a5fa', maxR: 25, duration: 200,
              });
              for (var _bp = 0; _bp < 8; _bp++) {
                var _bpA = Math.atan2(P.y - proj.y, P.x - proj.x) + (Math.random() - 0.5) * 1.5;
                S.hitParticles.push({
                  x: P.x + Math.cos(_bpA) * 16,
                  y: P.y + Math.sin(_bpA) * 16,
                  vx: Math.cos(_bpA) * (1 + Math.random() * 3),
                  vy: Math.sin(_bpA) * (1 + Math.random() * 3) - 1,
                  life: 0.5,
                  color: ['#60a5fa', '#93c5fd', '#fff'][Math.floor(Math.random() * 3)],
                  size: 1.5 + Math.random(),
                });
              }
              /* v2.3.1113: blocked projectile trains defense (full rate).
                 v2.3.1140: ±5 valid-threat gate live -- shooter level rides
                 the projectile (srcLevel, set at spawn in monsterCombat.js). */
              trainDefense(_R6P, proj.rawDmg, 0, proj.srcLevel || null, false);
              return false;
            }
            /* v2.3.234 (Phase 4): Agility passive dodge on projectiles too.
               v2.3.1154: + Evasion channel pts, shared 30% cap. */
            var _projDodge = rollPassiveDodge(_R6P.agility, getEvasionPts(_R6P));
            if (_projDodge) {
              pushDmgPopup(S, P.x, P.y - 18, 'Dodge!', '#00d4ff');
              return false;
            }
            /* v2.3.1113: Iron Skin cut + quarter-rate defense XP on the
               taken hit.  v2.3.1140: ±5 gate live via proj.srcLevel. */
            var _projDmg = applyResilience(_R6P, applyIronSkin(_R6P, proj.rawDmg)); /* v2.3.1314 */
            var _defUpPj = trainDefense(_R6P, 0, _projDmg, proj.srcLevel || null, false);
            if (_defUpPj) pushDmgPopup(S, P.x, P.y - 34, 'Defense Lv ' + _defUpPj.level, '#60a5fa', { ts: Date.now() + 2, iconKey: 'defense', iconLead: true });   /* v2.3.3279: the owner's shield (it wore 🛡️) */
            /* v2.3.1702: the local slime orb is spawned by the local AI, so in a
               server zone the worker fired its own and will bill us for it. */
            hurtPlayerLocal(S, _R6P, _projDmg);
            trackMonsterDamage(S, proj.ownerId, _projDmg);
            if (window.__dmgLog) try { console.log('[dmg] slime-projectile', { amt: _projDmg, lifeAtHit: proj.life, ageMs: Date.now() - proj.ts, projPos: { x: Math.round(proj.x), y: Math.round(proj.y) }, pPos: { x: Math.round(P.x), y: Math.round(P.y) } }); } catch (e) {}
            try { BT_AUDIO.monsterHitHero(isWearingArmor(), { vol: 0.7 }, 'slime-projectile-hit'); } catch (e) {}
            S.lastDamageTaken = Date.now();
            S._hitFlash = Date.now();
            act('player_hurt_by_monster', { id: S.myId, dmg: _projDmg });   /* v2.3.5187: through the action door (actions.js) */
            if (_R6P.hp > 0) addBuildUse(_R6P, 'vitality', _projDmg);
            pushDmgPopup(S, P.x, P.y - 20, '-' + toDisplayDamage(_projDmg), '#fff');   /* v2.3.2520: display scale */
            S.screenShake = Math.max(S.screenShake || 0, 4);
            for (var _hp = 0; _hp < 6; _hp++) {
              var _hpA = Math.random() * Math.PI * 2;
              S.hitParticles.push({
                x: P.x, y: P.y,
                vx: Math.cos(_hpA) * (1 + Math.random() * 2),
                vy: Math.sin(_hpA) * (1 + Math.random() * 2) - 1,
                life: 0.5,
                color: '#3dd497',
                size: 1.5 + Math.random(),
              });
            }
            return false;
          });
        }
}
