/* ═══ DODGE — contextual dodge / lunge / retreat-shot (§5.8) ═══ */
/* v2.3.817: moved verbatim from src/ui/BroTown.jsx (REBUILD-PLAN — the
   first post-Phase-8 game-logic extraction; behavior-frozen). The §5.8
   contextual-dodge cluster shared between the touch swipe handler and the
   desktop keyboard handler: triggerContextualDodge resolves the input
   (dodge / lunge / retreat-shot) by lock-on state + swipe direction +
   active weapon, then dispatches to doStandardDodge / doLunge /
   doRetreatShot. All five take explicit (S, R, ang) — no React state, no
   refs; the only external references are the module imports below. Each
   was `var X = function...` in the component; `export var` here keeps the
   bodies byte-identical and the cross-calls resolve within the module. */
import { staffOrbLife, bowRangeMult } from '@/data/gameSystems.js'; /* v2.3.2387; v2.3.2592: × the RANGE stat */
import { bowReachPx } from '@/data/rangedReach.js';   /* v2.3.3501: BOW_RANGE_PX; v2.3.6986: the worker's reach */
import { ZONES } from '@/data/zones.js';   /* v2.3.2790; v2.3.3266: + whether the zone is safe (peerShots.js) */
import { shotTargetId } from '@/game/peerShots.js'; /* v2.3.3266: the player the retreat shot is aimed at, for the others' screens */
import { BT_AUDIO, ELEMENTS, LUNGE_DAMAGE_MULT, LUNGE_DIRECTION_THRESHOLD, LUNGE_IFRAMES_MS, RETREAT_SHOT_DAMAGE_MULT, RETREAT_STAFF_CONE_RAD, applyStatus, calcWeaponDmg, getActiveWeapon, rpgBlockSize } from '@/data/index.js';
import { addBuildUse, pushDmgPopup, lockAimPoint, swimRefused /* v2.3.3003 */, dazeRefused /* v2.3.3014 */, airRefused /* v2.3.3017 */, shotGroundDy /* v2.3.3206 */ } from '@/game/combatHelpers.js';
import { earnCertification as masteryEarnCert } from '@/game/mastery.js';
import { dropShield } from '@/game/shieldToggle.js'; /* v2.3.2242 */
import { engagedStance } from '@/game/targeting.js'; /* v2.3.2251 */
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: the roll and the dash heard */
import { monsterHitSfx } from '@/game/hitSounds.js'; /* v2.3.3001: the lunge's hit in its monster's voice (was hitMaterialOf, v2.3.2452) */
import { isStuck, isStaggered } from '@/game/elemHits.js'; /* v2.3.2996: a slime's goo holds you; v2.3.3264: a parry staggers you */
import { pvpExtrasTarget } from '@/game/abilities.js'; /* v2.3.3264: the player a lunge may take */
import { brewMulNow } from '@/game/fightFood.js'; /* v2.3.3133: the retreat shot carries the damage brew */
import { shotAimAt } from '@/game/projectiles.js'; /* v2.3.3501: what the retreat shot is fired at, boots to feet */
import { shotAimWire } from '@/game/shotGround.js'; /* v2.3.3501: ...and on the wire */
import { resetOn } from '@/game/resetOn.js';   /* v2.3.5206: a roll ends at the zone door (card L) */
import { act } from '@/game/actions.js';   /* v2.3.5187: the page's requests leave through the action door (card K PR 7) */
import { arrowsDry, arrowsSpend } from '@/game/arrows.js';   /* v2.3.7201: a retreat's arrow from the bag (card ARW PR 2) */

/* ═══ v2.3.2916: HOW LONG A ROLL LASTS -- ONE ANSWER, SENT WITH IT ═══
   Owner: "check all other broadcasted player animations to make sure they
   match what your character does client side."

   The roll window is elastic: 250 ms, +1 ms per Endurance point up to +250
   (v2.3.232), +2 ms per Reflexes point up to +200 (v2.3.1314/1343) -- so 250 to
   700 ms.  Your own tumble plays its frames across exactly that (entityRenderer,
   off S._dodgeRoll.durMs, which the game loop publishes from this), and your
   i-frames and movement last exactly that.  The player_dodge broadcast carried
   no duration, so everybody else played your roll over a flat 300 ms
   (DODGE_DURATION_MS) and dropped it at 400: a high-Endurance roll finished its
   tumble early on their screen and then slid, standing, the rest of the way.

   So the formula lives here, where the game loop and the three broadcasts below
   can all read it, and each broadcast now says how long its roll lasts. */
export function dodgeWindowMs(R) {
  return 250 + Math.min((R && R.endurance) || 0, 250)
    + Math.min(200, 2 * ((R && R.enduranceSpec && R.enduranceSpec.reflexes) || 0));
}

/* ═══ v2.3.2918: ...AND WHETHER YOU WERE WALKING WHEN IT STARTED ═══
   Owner: "check all other broadcasted player animations to make sure they
   match what your character does client side."
   Your snow prints come from your WALK velocity (visualSystems), and the stick
   is not locked out mid-roll, so a roll with a direction held leaves prints
   and one with nothing held leaves none.  Nobody else could tell the two
   apart: while you roll, your position packets report the ROLL's velocity
   (BroTown's move send), whatever your stick is doing.  So each roll says
   which it is, off the same vx/vy and the same 0.01 threshold the print rule
   reads. */
export function walkingNow(S) {
  var P = S && S.player;
  return !!P && (Math.abs(P.vx || 0) > 0.01 || Math.abs(P.vy || 0) > 0.01);
}

/* ═══ v2.3.5206: A ROLL DOES NOT FOLLOW YOU THROUGH A DOOR (card L) ═══
   The game loop moves you along a roll for its whole window (dodgeWindowMs,
   250 to 700 ms, 6 px a frame), wherever you are: a roll begun in one place
   went on sliding you from the spot you arrived at in the next.  The zone's
   door (resetOn.js) ends it as the loop does when its window runs out
   (BroTown.jsx: `S._dodgeRoll = null`).  `?combatreset=0` leaves it to its
   window, as before. */
function endRollAtDoor(S) {
  S._dodgeRoll = null;
}
resetOn('zone', endRollAtDoor, 'combat');

export var triggerContextualDodge = function (S, R, ang) {
    if (S._dodgeRoll) return;
    /* ═══ v2.3.2996: HELD IN PLACE MEANS NO ROLL EITHER ═══
       Owner: "slime for floral damage ... a brief held in place effect".  A
       roll out of the goo would make the hold a speed bump, so for its 0.7 s
       the swipe says why it did nothing instead (game/elemHits.js).  The
       shield stays up: nothing was spent. */
    if (isStuck(S, Date.now())) {
      if (!S._stuckNoteAt || Date.now() - S._stuckNoteAt > 600) {
        S._stuckNoteAt = Date.now();
        if (S.player) pushDmgPopup(S, S.player.x, S.player.y - 44, 'Stuck!', '#8cc4ff', { ts: Date.now() + 1 });   /* v2.3.3675: the goo's blue */
      }
      return;
    }
    /* v2.3.3003: no roll, lunge or retreat shot in the water either (the
       shield is already down: going in dropped it) */
    if (swimRefused(S) || dazeRefused(S)) return;
    /* v2.3.3017: nor a roll mid-jump -- you are not on the ground to roll */
    if (airRefused(S)) return;
    /* ═══ v2.3.2242: A DODGE CANCELS THE BLOCK ═══
       Owner: "Dodge will be a swipe on the left side of the screen as it
       already is and will cancel any blocking action by doing so."  Dropped
       BEFORE the roll resolves, so a lunge or retreat-shot (which spend
       stamina and move the body) never starts with a shield still raised --
       and dropped regardless of which of the three it turns out to be. */
    dropShield(S, 'dodge');
    var ctx = resolveDodgeContext(S, ang);
    /* v2.3.3264: staggered by a player's parry, the lunge and the retreat
       shot are blows the worker refuses (pvpextras.js) -- the swipe is a
       plain roll meanwhile: your feet are yours (combatHelpers.staggerRefused) */
    if ((ctx === 'lunge' || ctx === 'retreat_shot') && isStaggered(S, Date.now())) return doStandardDodge(S, R, ang);
    if (ctx === 'lunge') return doLunge(S, R, ang);
    if (ctx === 'retreat_shot') return doRetreatShot(S, R, ang);
    return doStandardDodge(S, R, ang);
  };
export var resolveDodgeContext = function (S, swipeAng) {
    /* v2.3.2251: a lock is acquired automatically now, so "there is a lock"
       no longer means the player is fighting.  A retreat-shot is a combat
       manoeuvre and should not fire because a slime happened to be in range
       while you rolled; it needs the same intent test the facing uses. */
    var lt = engagedStance(S) ? (S.lockedTarget && S.lockedTarget.ref) : null;
    if (!lt) return 'dodge';
    var P = S.player;
    var tx = lt.x - P.x, ty = lt.y - P.y;
    var tlen = Math.sqrt(tx * tx + ty * ty);
    if (tlen < 0.001) return 'dodge';
    var tdx = tx / tlen, tdy = ty / tlen;
    var sdx = Math.cos(swipeAng), sdy = Math.sin(swipeAng);
    var dot = sdx * tdx + sdy * tdy;
    var thresh = LUNGE_DIRECTION_THRESHOLD || 0.707;
    var slot = (S.rpg && S.rpg.activeSlot) || 'melee';
    var isRanged = slot === 'ranged' || slot === 'staff';
    if (dot > thresh && !isRanged) return 'lunge';
    if (dot < -thresh && isRanged) return 'retreat_shot';
    return 'dodge';
  };
export var doStandardDodge = function (S, R, ang) {
    var dodgeCost = rpgBlockSize(R, 'stamina');   /* v2.3.2302: one block */
    if ((R.stamina || 0) < dodgeCost) return;
    /* Server-authoritative stamina in MP: send ability_use and let the
       worker validate + deduct.  Local predict for snappy bar feedback;
       player_state arrives shortly with the authoritative value.  In SP
       the local mutation is the only writer. */
    R.stamina -= dodgeCost;
    /* v2.3.1702: see the note in playerActions.js — `_serverMonsters` is
       false in town, so the worker never saw this spend and refunded it. */
    try { act('ability_use', { type: 'dodge' }); } catch (e) {}   /* v2.3.5187: through the action door (actions.js) */
    /* GDD §1.2 Endurance + Agility — tracked as use-frequency and
       resolved when the next monster dies. */
    addBuildUse(R, 'endurance', dodgeCost);
    addBuildUse(R, 'agility', dodgeCost);
    S._dodgeRoll = { angle: ang, startTime: Date.now() };
    cue('dodgeRoll');   /* v2.3.3343: the roll's rush of air (it was silent; SOUND-GAPS); v2.3.3686: the rush again -- the owner's "goblin fall" is the jump's landing */
    /* v2.3.1011: broadcast so peers see the dodge (trail + movement). */
    /* v2.3.1702: `_serverMonsters` dropped here too — it is false in town, so
       nobody standing in the hub ever saw anybody else dodge. */
    try { act('player_dodge', { id: S.myId, kind: 'dodge', angle: ang, ts: Date.now(), dur: dodgeWindowMs(R), walk: walkingNow(S) }); } catch (e) {}
    S._hasDodged = true;
    S._dodgeFlash = Date.now();
    if (!S.respawnTimer || Date.now() > S.respawnTimer) S.respawnTimer = Date.now() + 400;
  };
export var doLunge = function (S, R, ang) {
    /* v2.3.213: no melee weapon -> fall back to a plain dodge. */
    if (!R.weapon) return doStandardDodge(S, R, ang);
    var lungeCost = rpgBlockSize(R, 'stamina');   /* v2.3.2302: one block -- was 0.25, a block and a quarter on a bar you count */
    if ((R.stamina || 0) < lungeCost) return doStandardDodge(S, R, ang);
    var lt = S.lockedTarget && S.lockedTarget.ref;
    /* ═══ v2.3.3264: A LUNGE AT THE PLAYER YOU ARE FIGHTING ═══
       Owner: "Yes the monster only extras should work on players too".  A
       player lock (a duel's, No man's land's aim) is a lunge's target too, by
       the sword's own lunge's rule, against a worker that strikes players with
       it (abilities.js pvpExtrasTarget, caps.pvpextras; server abilities.js
       _lungeStrike, through pvpextras.js's one door).  A peer record has no
       `alive`: the rule is its own test. */
    var _ltPlayerRef = (S.lockedTarget && S.lockedTarget.type === 'player') ? pvpExtrasTarget(S) : null;
    var _ltPlayer = !!_ltPlayerRef;
    if (_ltPlayer) lt = _ltPlayerRef;
    if (!lt || (!lt.alive && !_ltPlayer)) return doStandardDodge(S, R, ang);
    /* Server-authoritative stamina in MP — see doStandardDodge note. */
    R.stamina -= lungeCost;
    /* v2.3.1702: see the note in playerActions.js — `_serverMonsters` is
       false in town, so the worker never saw this spend and refunded it. */
    /* ═══ v2.3.2361: NAME THE MONSTER, SO THE WORKER CAN HIT IT ═══
       One optional field on a message this function has always sent.  The
       worker's lunge deals damage ONLY when it is named (server/src/abilities.js
       _lungeStrike), which is what keeps a pre-v2.3.2351 tab — one that still
       applies its own lunge number in a server zone — from being handed a
       second, server-rolled number for the same swing.  So this field is the
       opt-in handshake, and it is why no caps flag is involved: an old worker
       ignores it, a new worker does nothing without it.
       MONSTER LOCKS ONLY.  `lt` is S.lockedTarget.ref read directly, and that
       lock is a PLAYER during a duel (game/duelLock.js) or after tapping
       somebody (BroTown.jsx) — so without the type check this would ship a
       player id on a monster field.  The worker resolves it against the monster
       list alone and fails closed either way; sending it anyway would just be a
       lie about what the field means. */
    if (S.channel) {
      var _lockIsMonster = !!(S.lockedTarget && S.lockedTarget.type === 'monster');
      var _lungeTargetId = (_lockIsMonster && lt.id != null) ? String(lt.id) : null;
      /* v2.3.3264: ...or the player you are fighting, named as `pid` (never
         `targetId`, which is a monster's: the sword lunge's way, v2.3.3262) */
      try {
        act('ability_use', _ltPlayer   /* v2.3.5187: through the action door (actions.js) */
          ? { type: 'lunge', pid: String(S.lockedTarget.id) }
          : { type: 'lunge', targetId: _lungeTargetId });
      } catch (e) {}
    }
    addBuildUse(R, 'endurance', lungeCost);
    addBuildUse(R, 'agility', lungeCost);
    /* §12.2 cert — first lunge executed. */
    masteryEarnCert('first-lunge');
    var P = S.player;
    var tdx = lt.x - P.x, tdy = lt.y - P.y;
    var dirAng = Math.atan2(tdy, tdx);
    /* Reuse the dodge-roll state for visual + i-frames; mark as a lunge so
       the post-dash hit fires on landing. */
    S._dodgeRoll = { angle: dirAng, startTime: Date.now(), kind: 'lunge', targetId: lt.id || null };
    cue('dodgeRoll', 0.9, 1.2);   /* v2.3.3343: the dash's rush, quicker than a roll's (its blow on arrival has its own) */
    /* v2.3.1011: broadcast the lunge so peers see it. */
    /* v2.3.1702: `_serverMonsters` dropped here too — it is false in town, so
       nobody standing in the hub ever saw anybody else dodge. */
    try { act('player_dodge', { id: S.myId, kind: 'lunge', angle: dirAng, ts: Date.now(), dur: dodgeWindowMs(R), walk: walkingNow(S) }); } catch (e) {}
    S._lungeIFramesUntil = Date.now() + (LUNGE_IFRAMES_MS || 150);
    S._dodgeFlash = Date.now();
    S._hasDodged = true;
    /* Hit on arrival — reduced damage, applies element_1 status (setup). */
    var activeWpn = getActiveWeapon(R);
    var pDmg = calcWeaponDmg(activeWpn.type || 'sword', R || {}, activeWpn.tierMult || 1, activeWpn);
    var lDmg = Math.max(1, Math.round(pDmg * (LUNGE_DAMAGE_MULT || 0.6)));
    setTimeout(function () {
      if (!lt.alive) return;
      var hitEl = activeWpn.element1;
      /* ═══ v2.3.2361: THE OWNER ANSWERED, AND THE WORKER ROLLS IT NOW ═══
         The note this replaces asked whether the lunge should deal damage at
         all; the answer was "Yes lunge damage should take effect", so
         server/src/abilities.js _lungeStrike now rolls it at this move's own
         0.6 next to _abilityStrikeMonster — which is what that note predicted
         it would take, and the reason it could not be done by sending
         monster_damage from here (the worker would have rolled a FULL swing).

         THE GATE BELOW STAYS, and it stays for the ORIGINAL reason, not
         because the lunge does nothing any more.  The worker's number and a
         local guess are two different numbers: they are two independent
         Math.random() rolls of the same formula, so they agree only by luck
         (v2.3.2220 for the main hit, v2.3.2350 for the collision burst,
         v2.3.2351 for this one).  In a server zone the worker rolls, the
         monster_hit echo displays — gameEvents.js has painted own server-rolled
         NUMBERS since v2.3.1733/v2.3.2220, and that half needed no change (the
         STATUS half did; see below) — and this function predicts NOTHING.  lDmg is computed above and, in a server zone,
         deliberately goes nowhere.
         Client-authoritative zones (town, and any pre-caps worker) are
         untouched: there the three lines below are still the only writer.

         AND THE STATUS IS INSIDE THE GATE WITH THEM (v2.3.2372).  A draft of
         this change put the applyStatus call OUTSIDE, so a server zone would
         still get the coloured pip and the ambient element particles the
         server owns statuses for but never syncs.  The pip then painted on
         EVERY lunge this function fired -- including every one the worker
         refuses (out of reach, inside the cadence floor, an invulnerable
         phase, a dead target, a harvest in progress) and every one sent to a
         worker too old to have _lungeStrike at all.  That is the same local
         fiction v2.3.2351 deleted the local NUMBER for, one field over.
         The pip now rides the truth the number already rides: the worker tags
         its monster_hit `ability: 'lunge'`, and gameEvents.js paints the
         status off that echo for our own hits in a server zone.  Here it stays
         gated, so the two are mutually exclusive by construction and one lunge
         can never paint twice. */
      if (!S._serverMonsters) {
        lt.curHp = (lt.curHp || lt.hp) - lDmg;
        if (hitEl) {
          var sid = (ELEMENTS[hitEl] || {}).status;
          if (sid) applyStatus(lt, sid, S.player, Date.now());
        }
        pushDmgPopup(S, lt.x, lt.y - 18, String(lDmg), '#fffbb0');
      }
      /* v2.3.2452: the lunge lands in the same body the swing does, so it
         picks its sample the same way.  `lt` is a live monster here — it is
         S.lockedTarget.ref, returned out of this function when null and again
         when !lt.alive before the strike timer fires.
         v2.3.3001: the monster's voice (hitSounds.js), as the swing's is --
         and the stamp it leaves is what keeps the worker's `ability: 'lunge'`
         echo of this same blow from sounding again. */
      monsterHitSfx(lt, 0.5, 'lunge');
      /* v2.3.1747: a lunge hit used to advance the combo chain; chain removed. */
    }, 160);
  };
export var doRetreatShot = function (S, R, ang) {
    /* v2.3.213: no ranged weapon in active slot -> plain dodge. */
    var _rwSlot = R.activeSlot || 'ranged';
    var _rwEq = _rwSlot === 'staff' ? R.staffWeapon : R.rangedWeapon;
    if (!_rwEq) return doStandardDodge(S, R, ang);
    var retCost = rpgBlockSize(R, 'stamina');     /* v2.3.2302: one block */
    if ((R.stamina || 0) < retCost) return doStandardDodge(S, R, ang);
    var lt = S.lockedTarget && S.lockedTarget.ref;
    if (!lt || !lt.alive) return doStandardDodge(S, R, ang);
    /* Server-authoritative stamina in MP — see doStandardDodge note. */
    R.stamina -= retCost;
    /* v2.3.1702: see the note in playerActions.js — `_serverMonsters` is
       false in town, so the worker never saw this spend and refunded it. */
    try { act('ability_use', { type: 'retreat' }); } catch (e) {}   /* v2.3.5187: through the action door (actions.js) */
    addBuildUse(R, 'endurance', retCost);
    addBuildUse(R, 'agility', retCost);
    /* §12.2 cert — first retreat shot executed. */
    masteryEarnCert('first-retreat-shot');
    /* Standard dodge movement — but no i-frames per §5.8.3 (the shot is
       the tradeoff for safety). We mark this on _dodgeRoll so the damage
       interceptor can skip i-frames when checked. */
    S._dodgeRoll = { angle: ang, startTime: Date.now(), kind: 'retreat_shot', noIFrames: true };
    /* v2.3.3680: a retreat shot is a roll too, and sounds like one (it was
       silent here, and the others heard the rush); v2.3.3686: the roll's rush
       of air, as the dodge's */
    cue('dodgeRoll');
    /* v2.3.1011: broadcast the retreat shot so peers see it. */
    /* v2.3.1702: `_serverMonsters` dropped here too — it is false in town, so
       nobody standing in the hub ever saw anybody else dodge. */
    try { act('player_dodge', { id: S.myId, kind: 'retreat_shot', angle: ang, ts: Date.now(), dur: dodgeWindowMs(R), walk: walkingNow(S) }); } catch (e) {}
    S._dodgeFlash = Date.now();
    S._hasDodged = true;
    /* Fire a setup shot at the locked target. */
    var P = S.player;
    /* v2.3.1979: the retreat shot aimed at the target's FEET (lt.y raw), the
       one aim site that never got the v2.3.1111 body-centre fix -- so it flew
       under the hit circle by the full body offset.  Same helper as every
       other aim now; it also reads the rendered position and refuses a target
       whose position is not a number. */
    var _rLock = lockAimPoint(lt);
    var aimAng = _rLock ? Math.atan2(_rLock.y - P.y, _rLock.x - P.x)
                        : Math.atan2((lt.y || P.y) - P.y, (lt.x || P.x) - P.x);
    var activeWpn = getActiveWeapon(R);
    var pDmg = calcWeaponDmg(activeWpn.type || 'bow', R || {}, activeWpn.tierMult || 1, activeWpn);
    /* v2.3.3133: x the damage brew, as every shot carries it (fightFood.js),
       and tagged with it so a duel claim can hand it to the worker. */
    var _rBrew = brewMulNow(S);
    var shotDmg = Math.max(1, Math.round(pDmg * (RETREAT_SHOT_DAMAGE_MULT || 0.5) * _rBrew));
    var slot = R.activeSlot || 'ranged';
    var isStaff = slot === 'staff';
    if (!S.arrows) S.arrows = [];
    var pushArrow = function (a) {
      /* v2.3.7201 (card ARW PR 2): a retreat's arrow leaves the bag too (the
         worker takes one at its relay); with none, the roll goes and no arrow */
      if (!isStaff) { if (arrowsDry(S)) return; arrowsSpend(S, 1); }
      var _shotTs = Date.now();   /* v2.3.2919: one stamp for the arrow and its broadcast (the snap roll, data/arrowSnap.js) */
      /* v2.3.3501: what this shot is fired at along its own line -- the lock,
         or whatever stands in front of it -- so its ground line runs from your
         boots to that target's feet (shotGround.js), on every screen (`gf`).
         A cone bolt with nothing on its line keeps the parallel one. */
      var _rLen = isStaff ? staffOrbLife(R) * 5 : bowReachPx(R);   /* v2.3.6986: the reach THIS worker flies (caps.shortRanged: 300 px) */
      var _rGf = shotAimAt(S, P.x, P.y, a, _rLen,
        { isStaff: isStaff, ground: { x: P.x, y: P.y + shotGroundDy(S), len: _rLen } });
      S.arrows.push({
        /* v2.3.1335: range -25%.  v2.3.2387: the staff's 68 becomes STAFF_LIFE
           (675px, the arrow's cap) -- gameSystems.js has the derivation. */
        ang: a, dist: 14, dmg: shotDmg, life: isStaff ? Math.round(staffOrbLife(R)) : 90,
        maxLife: isStaff ? Math.round(staffOrbLife(R)) : 90, hitIds: new Set(), isStaff: isStaff,
        _rangeMult: isStaff ? 1 : bowRangeMult(R), /* v2.3.2592: the retreat shot reaches as far as an ordinary arrow (v2.3.2790 x depth: gone, v2.3.4862) */
        element: activeWpn.element1 || null, retreatShot: true, brew: _rBrew,
        _gdy: shotGroundDy(S),   /* v2.3.3206: its ground is under your boots (projectiles.js _goy) */
        _gf: _rGf || undefined,   /* v2.3.3501 */
        _shotTs: _shotTs   /* v2.3.2731: the snap roll's timestamp (data/arrowSnap.js) */
      });
      /* ═══ v2.3.2919: AND EVERYONE ELSE SEES IT ═══
         Owner: "check all other broadcasted player animations to make sure
         they match what your character does client side."
         The retreat shot never told anybody it fired: the roll went out
         (player_dodge) but its arrow -- or its three bolts -- flew on your
         screen alone.  Now each goes out the way an ordinary shot does
         (monsterCombat's player_projectile: where, which way, how far, its
         element and its snap stamp), plus `retreat`, because your own screen
         plays no draw or cast pose for it and keeps you facing the way you
         roll, and the watcher must not add either (gameEvents). */
      try {
        act('player_projectile', {
          id: S.myId, x: Math.round(P.x), y: Math.round(P.y), ang: a, isStaff: isStaff, ts: _shotTs,
          el: activeWpn.element1 || undefined,
          life: Math.round(isStaff ? staffOrbLife(R) : 90 * (bowRangeMult(R) || 1)),
          retreat: 1,
          gf: shotAimWire(_rGf),   /* v2.3.3501: additive */
          /* v2.3.3266: the player it is aimed at, as monsterCombat's shot
             says (game/peerShots.js).  Additive. */
          tg: shotTargetId(S, (ZONES[S.currentZone] || {}).safe) || undefined,
        });
      } catch (e) {}
    };
    if (isStaff) {
      var c = RETREAT_STAFF_CONE_RAD || (25 * Math.PI / 180);
      pushArrow(aimAng - c / 2);
      pushArrow(aimAng);
      pushArrow(aimAng + c / 2);
    } else {
      pushArrow(aimAng);
    }
    /* v2.3.3343: a staff's three bolts are a cast, as a staff's shot is
       (monsterCombat: magic-cast 0.55) -- they whooshed like an arrow */
    if (isStaff) BT_AUDIO.play('magic-cast', { vol: 0.55 });
    else BT_AUDIO.play('arrow-fly', { vol: 0.7 });
  };

