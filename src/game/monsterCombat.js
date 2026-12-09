/* ═══ MONSTER AI + COMBAT — the per-monster simulation + player melee ═══ */
/* v2.3.811: moved verbatim from the game loop in src/ui/BroTown.jsx
   (REBUILD-PLAN Phase 8, slice 3; behavior-frozen). This is the single
   largest game-loop block (~2,460 lines): the `if (S.monsters && S.rpg)`
   body — per-frame weapon/crit setup, the `S.monsters.forEach(m)` AI +
   combat loop (status ticks, archetype AI, aggro, boss abilities/phases,
   telegraphs, fodder ranged attacks, archetype attack FX, block feedback,
   melee resolution, kills, drops/shards/gems/nuggets), the player-swing
   PvP pass against `S.others`, and the periodic RPG save.

   Capture analysis (depth-aware scope scan, since the build can't be run
   in this env): every external reference is either a module import below
   or an explicit dep. The non-obvious captures:
   - `P` is the player; declared here as `S.player` (the loop's own alias).
   - `activeWpn` is the OUTER game-loop `activeWpn` (a separate variable
     from the block-internal `_activeWpn`) — captured via deps so the one
     shard-roll RPC that reads `activeWpn.element1` is byte-identical.
   - `setRpgState` / `setLevelUpMsg` are the React setters.
   `window._pixiRenderer` stays a runtime global (same as the other
   extracted loop modules). S is stateRef.current. */
import { arrowsDryShot } from '@/game/arrows.js';   /* v2.3.7201: the bow needs arrows (card ARW PR 2) */
import { arrowsFx } from '@/game/arrowsFx.js';
import { DMG_CRIT_COLOR } from '@/rendering/systems/effectsRenderer.js'; /* v2.3.2212: one crit colour, every door */
import {
  BT_AUDIO, DEATH_GOLD_PENALTY, DEATH_SCATTER_RECOVERY,
  ECHO_AGGRO_MULT, ELEMENTS, GEM_DROP_RATES, GOLD_NUGGET_DROP, GS_FORWARD_ARC,
  GS_INNER_RADIUS, GS_OUTER_RADIUS, ATK_PRESS_GRACE_MS, PVP_THREAT_DURATION,
  QUEST_CHAINS, QUEST_STATUS, RARITY_TIERS,   /* v2.3.3527: RARE_DROP_* gone (the kill's note below) */
  RESPAWN_BASE, RESPAWN_ESCALATE, RESPAWN_ESCALATE_WINDOW, RESPAWN_MAX, specialAtkMultFor,
  SWING_ARC, SWING_COOLDOWN, weaponSwingMult /* v2.3.2265 */, SWING_RANGE, MELEE_CONTACT_MS /* v2.3.2200 */, TILE, WEAPON_TYPES, WELL_RESTED_XP_MULT,
  ZONES, ZONE_RESOURCES, applyStatus, awardWeaponXp, bowPierceCount, bowRangeMult, calcBlockReduction, calcCritChance,
  calcCritMult, calcCombatDmgRange /* v2.3.2520: the RAW range -- the crit anchor is gameplay, not a readout */, calcSpecialDmg, calcWeaponDmg, cleaveArcBonus, createDefaultCompStats, createDefaultLifeSkills,
  CRIT_ANCHOR_MULT,
  createMonster, discoverCollision, discoverMonster, generateZoneMap, getActiveWeapon,
  getAttunementPts, getCollisionDeathFX, getDefenseBlockBonus, getEffectiveness, getElementDeathFX,
  getShieldStats, getWeaponCritStat, meleeSwingSfx, resolveCollision,
  getEvasionPts, poiseStunFlatMs, rollPassiveDodge, getWeaponCritFlat, spawnElementStatusFX, swingCooldownMult, tickStatuses, updateZoneDimensions,
  trainDefense, applyIronSkin, applyResilience, /* v2.3.1314 */
  monsterBodyOffsetY, monsterMeleeHitRadius, TOWN_SPAWN /* v2.3.1777 */
} from '@/data/index.js';
import { prog3Live, prog3CatFor, prog3CritPct, prog3CritMult, prog3CritFlat } from '@/data/prog3.js'; /* v2.3.2218 */
import { bowReachPx } from '@/data/rangedReach.js';   /* v2.3.6986: BOW_RANGE_PX x Range, as this worker flies it */
import { toDisplayDamage, staffOrbLife, meleeRangeMult, bossSizeK /* v2.3.3556: a dungeon boss's drawn size */ } from '@/data/gameSystems.js'; /* v2.3.2387: one staff range for all four spawn sites; v2.3.2473: the sight gate's reach; v2.3.2520: the display damage scale; v2.3.2592: the RANGE stat scales the orb's life and the melee envelope */
import { MONSTER_VARIANTS, baseArchetypeOf, hitShapeOf, hitMaterialOf /* v2.3.2200 */, isIntangible /* v2.3.2224 */, isFodderLike, maybeTransformMonster, usesClientSideMovement, xpMultFor } from '@/data/monsterVariants.js';
import { monsterNewLife } from '@/game/monsterCarry.js'; /* v2.3.4910: the one new-life reset (TRAPS §245) */
import { isWearingArmor } from '@/rendering/gearCatalog.js'; /* v2.3.1104: armoured-hit SFX check */
import { rollMonsterShard } from '@/data/shards.js';
import { addBuildUse, applyMeleeLifesteal, clearSwingHitFlags, distributeKillXpToBuild, trackMonsterDamage, pushDmgPopup, monsterPopupY, isPlayerDead, hurtPlayerLocal, isAttackInShieldArc, lockAimPoint, spawnHitDebris /* v2.3.2200; v2.3.2843: its decal twin is retired here */, dropLocalRemnantOnce /* v2.3.2233 */, rangedAimAngle, bowGripPoint /* v2.3.2543 */, BOW_SPECIAL_QUEUE_MS /* v2.3.2473 */, propSwingHit /* v2.3.2730 */, shotGroundDy /* v2.3.3206: a shot's ground is under the boots */ } from '@/game/combatHelpers.js';
import { accShot, accSn } from './accuracy.js';   /* v2.3.4545: a basic shot is numbered, and its hits claim its number (accuracy) */
import { updateTargeting } from '@/game/targeting.js'; /* v2.3.2243 */
import { firstSightHit, shotLowAim, lowAimAlong, arrowSureReachPast, shotAimAt, nmlSightAsk, relayShot } from '@/game/projectiles.js'; /* v2.3.2473: the bow's on-target gate reads the hit test's own radii; v2.3.3206: + the low thing a shot is aimed at; v2.3.3528: + No man's land's ask on an empty line */
import { shotTargetId } from '@/game/peerShots.js'; /* v2.3.3266: the player a shot is aimed at, for the others' screens */
import { isStaggered } from '@/game/elemHits.js'; /* v2.3.4387: nor a held attack while a parry has you staggered */
import { specialAttack } from '@/game/playerActions.js'; /* v2.3.2473: a queued bow special fires from the fire site */
import { earnCertification as masteryEarnCert } from '@/game/mastery.js';
import { celebrateLevelUps } from '@/game/levelCelebration.js';
import { pushHudPopup } from '@/ui/XpFlyOverlay.jsx';
import { _objectSpread, _slicedToArray } from '@/lib/babelHelpers.js';
import { saveRpgSoon } from '@/game/rpgSave.js'; /* v2.3.1356 */
import { monsterHitSfx } from '@/game/hitSounds.js'; /* v2.3.3001: a hit sounds like the monster's material */
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: the missing sounds, from recordings already in the game */
import { isWheelSwimming } from '@/game/wheelSwim.js'; /* v2.3.3003: no fighting while you swim */
import { climbRefused } from '@/game/climbActions.js';   /* v2.3.6080: nor on the vines, as the tap (TRAPS §293) */
import { jumpAirborne } from '@/game/jump.js'; /* v2.3.3017: nor in the air */
import { tapAttackWaiting, tapAttackDone, tapSwingAim, freeArrowGo } from '@/game/tapJump.js'; /* v2.3.3712: a tap on the right stick asks for one attack; v2.3.6547: + its free arrow in the two buttons (game/freeAttack.js, card CT item 8) */
import { swordFeelContact } from '@/game/swordFeel.js';   /* v2.3.4800: the cut's weight at contact */
import { manualOn, mcFrame, mcFireWaiting, mcFireDone, mcTakeArmed, mcBowInterval, mcFreeSwing, mcHitVol, mcHitPitch } from '@/game/manualCombat.js'; /* v2.3.4395: manual combat (`?manual=1`) -- a bow or a staff shoots once for each flick, never because the stick is held */
import { staffFeelCycle, staffFireWaiting, staffFireTake, staffShotLife, STAFF_FEEL } from '@/game/staffFeel.js'; /* v2.3.4803: the staff's feel -- a bolt for each lift, carrying its gather */
import { bowFeelGapMs, bowFeelWire, bowFeelLoosed } from '@/game/bowFeel.js'; /* v2.3.4802: the bow's draw -- a drawn bow looses at once for its share, its relay carries the draw (`dr`), its arrow leaves on the loose */
import { isDazed } from '@/game/elemHits.js'; /* v2.3.3014: nor while a rock monster has you dazed */
import { dropShield } from '@/game/shieldToggle.js'; /* v2.3.2248: attacking breaks the shield hold */
import { bodyFacesLock } from '@/game/targeting.js'; /* v2.3.2251: engagedStance; v2.3.6551: bodyFacesLock, which asks it, and mode 5's latched lock faces too */
import { brewMulNow, pvpClaim } from '@/game/fightFood.js'; /* v2.3.3133: the brew, read once and claimed right in a duel */
import { pvpBalanceOn, pvpSwingClaimOk, pvpLockInReach, PVP_SWING } from '@/game/pvpSwing.js'; /* v2.3.3260: one sword claim a swing */
import { fightersInSwing, isLiveFighter } from '@/game/sparTargets.js'; /* v2.3.3267: every swing lands on the sparring clones in its arc, locked or not; v2.3.3268: and on the players you chose to attack */
import { duelSwingTarget } from '@/game/duelPending.js';   /* v2.3.4361: a duel's swing names its foe (the phantom duel's red skull) */
import { nmlSwingAsk } from '@/game/nmlAsk.js'; /* v2.3.3316: a swing at a player you have not chosen asks "Attack <name>?" */
import { arrowEdgeRoom } from '@/game/arrowEdge.js'; /* v2.3.3489: where an arrow comes down at the screen's edge */
import { changeZone } from '@/game/zoneTransitions.js';   /* v2.3.4651: the one door (TRAPS §304) */
import { shotAimWire } from '@/game/shotGround.js';   /* v2.3.3501: what a shot is fired at, on the wire */
import { act } from '@/game/actions.js';   /* v2.3.5187: the page's requests leave through the action door (card K PR 7) */
import { dyingTo } from '@/game/dyingDoor.js';   /* v2.3.5534: the life's page door (card L) */

/* ═══ v2.3.3206: HOW FAR A PLAIN ARROW FLIES BEFORE THE SCREEN'S EDGE ═══
   projectiles.js plants a bow arrow before its drawn point leaves the view
   (v2.3.1095).  The bow's sight hands this to firstSightHit as `ground.len`,
   so a prop past the edge -- out of the arrow's reach -- never opens the gate.
   From the grip, along the shot, in world px; Infinity without a view to
   measure.  v2.3.3489: the arrow's own rule (arrowEdge.js), one copy -- this
   measured to a band 24 px inside EVERY edge while the arrow was tested
   against it from wherever it was, so a bow held inside the band dropped
   arrows the gate had sent; and it caps a monster or a player now too, below. */
function _viewEdgeDist(S, ox, oy, ang) {
  return arrowEdgeRoom(S && S.camera, S && S._viewW, S && S._viewH, ox, oy, ang);
}

/* v2.3.7188: a dodge or a raised shield can stop the animation before its
   hit flags expire. Finish that swing once, using the most recent swing clock. */
function finishExpiredSwing(S) {
  if (S.isSwinging && !S._swingCleanupPending) S._swingCleanupPending = true;
  if (S._swingCleanupPending && Date.now() - S.swingTimer > 450) {
    S._swingCleanupPending = false;
    S.isSwinging = false;
    clearSwingHitFlags(S);
  }
}

export function updateMonsterCombat(S, deps) {
  var P = S.player;
  var activeWpn = deps.activeWpn,
    setRpgState = deps.setRpgState,
    setLevelUpMsg = deps.setLevelUpMsg;
        /* ═══ MONSTER AI + COMBAT ═══ */
        if (S.monsters && S.rpg) {
          var _R6$_amuletBonus, _R6$_amuletBonus2, _S$rpg9;
          var _R6 = S.rpg;
          /* v2.3.1136: tag player with the Attunement channel for status
             duration scaling (replaces the retired Influence stamp — that
             stat is pinned 0 since v2.3.910). */
          S.player._rpgAttune = getAttunementPts(_R6);
          /* §4.4 Weapon Damage — uses new stat system.
             v2.3.213: fall back to a zero-damage "Unarmed" object when
             nothing is equipped so per-frame reads of .type/.tierMult
             don't crash.  Auto-attack is gated separately and won't
             fire without a real weapon. */
          var _activeWpn = getActiveWeapon(_R6) || {
            type: 'greatsword', tier: 'common', tierMult: 0,
            element1: null, element2: null, name: 'Unarmed'
          };
          var wpnType = WEAPON_TYPES[_activeWpn.type] || WEAPON_TYPES.greatsword;
          var pDmg = calcWeaponDmg(_activeWpn.type, _R6 || {}, _activeWpn.tierMult, _activeWpn);
          /* Snapshot the un-modified base — the "block N" popup compares
             the final dmg against this so any negative modifier (curse,
             level-diff scaling, future debuffs) shows up without needing
             a per-source code path.  Matches the value shown in the
             WeaponSwapBar DMG readout.
             v2.3.6702: nothing read the snapshot any more; its unused name
             is deleted (card TD PR 3). */
          /* §4 Amulet bonus — elemental damage boost */
          if (((_R6$_amuletBonus = _R6._amuletBonus) === null || _R6$_amuletBonus === void 0 ? void 0 : _R6$_amuletBonus.stat) === 'elemDmg' && _activeWpn.element1) pDmg *= 1 + _R6._amuletBonus.value / 100;
          /* §18.1 Food buff — damage multiplier */
          /* v2.3.2058: 1.20 is the COOKED-FOOD magnitude and stays the
             fallback; S._dmgBuffMul carries a stronger buff's own number
             (the Fury Tonic's x2). Bounded 1..4 to match the server's read
             in combat.js -- prediction that can outrun the authority just
             produces popups the room then contradicts. */
          /* v2.3.3133: read in one place (fightFood.js brewMulNow, the same
             rule) and KEPT, so a duel claim can take it back out for a worker
             that puts its own brew on (pvpClaim). */
          var _brewK = brewMulNow(S);
          if (_brewK !== 1) pDmg *= _brewK;
          /* Hexer curse debuff — reduces damage by 30% */
          if (S._cursedUntil && Date.now() < S._cursedUntil) pDmg *= 0.7;
          /* Swarm bleed tick — removed (mosquito damage). Application
             site at the swarm-attack branch is also disabled, so this
             never fires in any new save. Old saves with leftover
             _bleedUntil will simply have it ignored. */
          /* §2.1 Crit — T1 stat (Power) is the baseline source; the
             equipped weapon CATEGORY's crit channel is the T2 amp (replaces
             the retired generic Ferocity stat). */
          /* ═══ v2.3.2218: PREDICT THE CRIT THE SERVER ACTUALLY ROLLS ═══
             This block was prog3-BLIND.  Under prog3 the server rolls
             chance = 1% + 0.4%/pt and multiplier = 1.5 + 1%/pt, both read
             from the offense block of the weapon being swung; every line
             below computed the retired Power/Ferocity curves instead.  For
             a character with 75 crit / 100 critDmg points that is 8% at
             x1.5 predicted against 31% at x2.5 rolled — crits appearing a
             quarter as often and each one landing 40% short.

             It was invisible because the two are never shown side by side:
             gameEvents skips the server's own-hit number ("we already show
             it locally"), so on your own swing the popup is ONLY this
             prediction, and the HP bar drains by a different figure.
             (v2.3.3297: NO LONGER TRUE, and it misled an architecture
             review into reporting "two sets of dice".  Since v2.3.2220
             every own hit's NUMBER in a server zone -- a swing, an arrow,
             a bolt -- is painted from the worker's monster_hit (gameEvents,
             search v2.3.2220), and the local popups below are gated on
             !S._serverMonsters.  This prediction still drives what has to
             be instant -- the crit's shake, spark, debris and knockback --
             but never the number.)

             The correct helpers already existed and were already right —
             calcDisplayDps and the Hero screen's Crit row have used them
             since v2.3.2210.  Only this path, the one the player actually
             watches, never called them. */
          var _p3Cat = prog3Live(_R6) ? prog3CatFor((_activeWpn && _activeWpn.type) || 'sword') : null;
          var critChance, critMult, critFlat;
          if (_p3Cat) {
            critChance = prog3CritPct(_R6, _p3Cat);
            critMult = prog3CritMult(_R6, _p3Cat);
            critFlat = prog3CritFlat(_R6, _p3Cat);
            /* No 8% floor and no staff x0.35 here: the server applies
               neither under prog3, and prog3CritPct's own 1% base is what
               replaced the floor (an unallocated character can still crit).
               Re-adding either would put the drift straight back. */
          } else {
            var _wCrit = getWeaponCritStat(_R6);
            critChance = calcCritChance(_R6.power, _wCrit);
            /* v2.3.1133: crit MULT scales on the crit-DMG channel (Executioner /
               Headshot / Arcane Focus), not the crit-CHANCE channel — the old
               call passed _wCrit here, quietly drifting from the server which
               used the retired Ferocity (0). */
            critMult = calcCritMult(_R6.power);
            /* v2.3.1345: the crit-DMG channel is a FLAT accelerating
               bonus on lucky hits now (added after the power mult). */
            critFlat = getWeaponCritFlat(_R6);
            /* Baseline floor: at zero ferocity, calcCritChance returns 0%, which
               meant a brand-new player could never grand-slam. Floor at 8% so a
               grand slam is reachable from the first swing. Applied before the
               staff multiplier so staff still scales as designed (~2.8% floor). */
            critChance = Math.max(critChance, 0.08);
            /* Staff has halved crit chance — lower DPS, higher AoE + variance */
            var isStaffEquipped = (_R6.activeSlot === 'staff');
            if (isStaffEquipped) {
              critChance *= 0.35; /* 35% of normal crit rate */
            }
          }
          /* v2.3.2218: the amulet's critDmg rides the LEGACY branch only.
             combat.js has no amulet crit term at all, so adding it under
             prog3 would re-introduce a client-only bonus — the exact class
             of drift this change removes.  Flagged to the owner rather than
             resolved here: closing it either nerfs a real amulet or is a
             server balance change, and neither is a display fix. */
          if (!_p3Cat && ((_R6$_amuletBonus2 = _R6._amuletBonus) === null || _R6$_amuletBonus2 === void 0 ? void 0 : _R6$_amuletBonus2.stat) === 'critDmg') critMult += _R6._amuletBonus.value / 100;
          var invuln = Date.now() < S.respawnTimer;
          S.monsters.forEach(function (m) {
            if (!m.alive) {
              /* Server handles respawns when _serverMonsters active */
              if (S._serverMonsters) return;
              if (Date.now() > m.respawnAt) {
                /* v2.3.4910: the one reset for a new life, the same list
                   the worker's respawn edge uses (game/monsterCarry.js
                   monsterNewLife): the pile, the stuck arrows, the death
                   animations' clocks (the render loop waits for
                   _slimeDeathStart / _snowmanDeathStart == null), the death
                   sound and a swell.  Health and statuses are this
                   respawn's own (the worker sends its monsters'). */
                monsterNewLife(m, MONSTER_VARIANTS);
                m.curHp = m.hp;
                m.statuses = {}; /* clear statuses on respawn */
                m.x = m.spawnX + (Math.random() - 0.5) * 60;
                m.y = m.spawnY + (Math.random() - 0.5) * 60;
              }
              return;
            }

            /* §9 — Tick statuses (DoT damage, expiry).
               v2.3.1114: for server-driven monsters the WORKER ticks
               authoritative DoT (its monster_hit events carry the damage
               + popups); local tick keeps only duration/FX bookkeeping. */
            tickStatuses(m, 16.7 / 1000, Date.now(), _R6, { applyHp: !S._serverMonsters });

            /* ═══ ELEMENT STATUS OVERLAY — ambient particles on statused monsters ═══ */
            /* v2.3.1347: budget-capped. This runs per statused monster per
               FRAME; a pack of burning fire goblins fed S.hitParticles
               (and, below, S.dmgNumbers — each popup mints a Pixi Text)
               without bound, and the game visibly slowed (owner playtest).
               Past ~250 live particles the extra FX are invisible noise
               anyway, so skip spawning instead of queueing. */
            if (m.statuses && m.alive && S.hitParticles.length < 250) {
              Object.entries(m.statuses).forEach(function (_ref13) {
                var _ref14 = _slicedToArray(_ref13, 2),
                  st = _ref14[1];
                if (!st || !st.element) return;
                var fx = spawnElementStatusFX(m.x, m.y, st.element, Math.random());
                if (fx) S.hitParticles.push(fx);
              });
            }
            if (m._lastDotDmg && Date.now() - m._lastDotDmg.ts < 100) {
              var dot = m._lastDotDmg;
              /* v2.3.1347: DoT popups yield when the popup field is already
                 crowded — every burning monster emits one each 0.5s tick,
                 and each popup is a fresh Pixi Text raster. Player-attack
                 popups are unaffected (their sites don't check this). */
              if ((S.dmgNumbers ? S.dmgNumbers.length : 0) < 30) {
                var dotElem = Object.keys(ELEMENTS).find(function (e) {
                  return ELEMENTS[e].status === dot.statusId;
                });
                var dotColor = dotElem ? ELEMENTS[dotElem].color : '#ff5e6c';
                pushDmgPopup(S, m.x + (Math.random() - 0.5) * 10, monsterPopupY(m, -22), dot.amount + '', dotColor);
              }
              m._lastDotDmg = null;
            }
            /* Check if DoT killed */
            if (m.curHp <= 0 && m.alive) {
              /* When server monsters: server handles kill via monster_kill event — don't set alive=false locally.
                 Drop a visual remnant pile so DoT kills leave debris too. */
              if (S._serverMonsters) {
                m.curHp = 0; /* clamp for HP bar display */
                /* v2.3.2233: ONCE.  This block is re-entered on every DoT
                   tick for as long as the monster sits at 0 hp with `alive`
                   still true -- which in a server zone is the whole window
                   between the last point of damage and the worker's
                   monster_kill, and for an exploding slime is its entire
                   1600ms fuse by design.  Unguarded it minted a claimable
                   pile per tick; measured at 47 in 2.5s. */
                dropLocalRemnantOnce(S, m);
                return;
              }
              /* Mummy -> skeleton on overkill: fire the transform before
                 setting alive=false so the renderer picks up the skeleton
                 death sheet instead of popping a mummy with no death art. */
              maybeTransformMonster(m);
              m.alive = false;
              m.respawnAt = Date.now() + 30000;
              m.statuses = {};
              /* Quest kill tracking.  v2.3.1120: questTrack workers own
                 _questKills (objective-aware increments, echoed on the
                 same kill flush) -- this legacy loop counted EVERY
                 active quest on ANY kill and would fight the
                 authoritative echo.  Legacy workers only. */
              if (!(S._serverCaps && S._serverCaps.questTrack)) {
                if (_R6._questKills === undefined) _R6._questKills = {};
                Object.keys(QUEST_CHAINS).forEach(function (qid) {
                  var _R6$_quests;
                  if (((_R6$_quests = _R6._quests) === null || _R6$_quests === void 0 ? void 0 : _R6$_quests[qid]) === QUEST_STATUS.active) _R6._questKills[qid] = (_R6._questKills[qid] || 0) + 1;
                });
              }
              /* Death feedback */
              pushDmgPopup(S, m.x, m.y - 30, 'KO', '#ff5e6c');
              var _shardD = rollMonsterShard(S.currentZone);
              S.groundLoot.push({
                x: m.x,
                y: m.y,
                coins: m.gold || 2,
                xp: 0,
                skull: m.type,
                skullEmoji: '🦴',
                ts: Date.now(),
                shard: _shardD,
              });
              S.screenShake = 3;
              /* Death particles */
              for (var dp = 0; dp < 12; dp++) {
                S.hitParticles.push({
                  x: m.x,
                  y: m.y,
                  vx: (Math.random() - 0.5) * 6,
                  vy: (Math.random() - 0.5) * 6 - 2,
                  life: 1,
                  color: m.color,
                  size: 1.5 + Math.random() * 2
                });
              }
              BT_AUDIO.deathBoom(m && m.archetype);
              setRpgState(_objectSpread({}, _R6));
            }

            /* ═══ v2.3.1736: POSITION TRACKS THE SERVER EVEN WHILE STUNNED ═══
               Owner: "make the enemy bounce back happen immediately before
               the stun (right now it stuns them and then bounces them back
               which looks awkward)."

               This block used to sit BELOW the two early returns beneath it —
               so a stunned monster returned before ever reaching the
               interpolator, and its renderX/renderY froze at the pre-shove
               position for the entire stun.  Shield Bash applies its 90px
               knockback and its stun in the same instant server-side, but on
               screen the monster stayed put, wore the star ring, and only
               slid backwards once the stun EXPIRED.  Two simultaneous events
               played as a sequence, in the wrong order.

               Moving it above those returns is the whole fix: the shove now
               lands the moment it happens (90px clears the snap threshold
               below, so it is instant), and the stun is just a stun.  The
               v2.3.1736 doubling of stunMs to 1600 would have made the old
               behaviour twice as bad — the delay was the stun's full length.

               The returns below still guard the LOCAL AI, which is what they
               were for: a stunned or knocked-back monster must not chase or
               swing.  For a server monster there is no local AI to skip, only
               a position to mirror. */
            /* When server monsters are active, skip ALL local AI — server handles movement, aggro, attacks, respawns.
               EXCEPTION: client-authoritative variants (e.g. fireGoblin
               with the clientSideMovement flag) fall through and run
               their AI locally so per-archetype spdMult takes effect
               even in MP. */
            if (S._serverMonsters && !usesClientSideMovement(m)) {
              /* Continuous exponential easing toward server position.
                 The previous "jump up to 3 px when gap > 0.5" pattern
                 made slow server-driven variants (mummy at 0.4 spd)
                 stutter visibly: server rounds m.x/m.y to integer
                 before broadcasting, so the integer x bumps by 1 only
                 every ~44 ms.  The interp caught up in one frame then
                 sat for ~3 frames -- 1-frame-of-motion / 3-frames-of-
                 standstill is what the user means by "movement
                 calculation and server tick sync" looking wrong.
                 25 % per frame at 60 fps gives smooth sub-pixel motion
                 every frame: a 1 px jump from a server bump catches
                 up over ~5 frames (~80 ms), which matches the natural
                 ~44 ms bump cadence + a small lag.  Snap on huge
                 jumps (zone change / respawn) stays. */
              if (m.renderX === undefined) { m.renderX = m.x; m.renderY = m.y; }
              /* ═══ v2.3.3558: A SLIME THE GIANT SLIME THREW OUT FLIES OUT OF IT ═══
                 (gameEvents.js 'split': the worker put it on a ring round the
                 boss; `_popFrom` is the boss's middle).  Drawn from there to
                 where it is, in an arc, over its own ms -- the snap below
                 would put it there at once, 80 px being less than the ring. */
              if (m._popFrom) {
                var _pf = m._popFrom;
                var _pfT = (Date.now() - _pf.at) / Math.max(1, _pf.ms);
                if (_pfT >= 0 && _pfT < 1) {
                  var _pfE = 1 - Math.pow(1 - _pfT, 3);
                  m.renderX = _pf.x + (m.x - _pf.x) * _pfE;
                  m.renderY = _pf.y + (m.y - _pf.y) * _pfE - Math.sin(_pfT * Math.PI) * (_pf.hop || 0);
                  return; /* skip all local AI below */
                }
                m._popFrom = null;
                m.renderX = m.x; m.renderY = m.y;
              }
              var mInterpDx = m.x - m.renderX;
              var mInterpDy = m.y - m.renderY;
              var mInterpDist = Math.sqrt(mInterpDx * mInterpDx + mInterpDy * mInterpDy);
              if (mInterpDist > 80) {
                m.renderX = m.x;
                m.renderY = m.y;
              } else if (mInterpDist > 0.05) {
                /* v2.3.1771: 25% OF THE GAP PER FRAME IS A RATE, NOT A SPEED.
                   The comment above reasons entirely in frames at 60fps, and
                   that is the only screen it is true on.  On a 144Hz monitor
                   the same line closes the gap 2.4x faster and lands the
                   monster ON the server position every frame — which is
                   exactly the 1-frame-of-motion / 3-frames-of-standstill
                   stutter this smoothing was added to remove, since the
                   server only bumps the rounded integer x every ~44ms.  On a
                   phone mid-dip it converges too slowly and monsters trail.
                   pow() makes "25% per 60Hz frame" mean the same amount of
                   catch-up per SECOND on every screen. */
                var _mLerp = 1 - Math.pow(0.75, S._dtScale || 1);
                m.renderX += mInterpDx * _mLerp;
                m.renderY += mInterpDy * _mLerp;
              }
              return; /* skip all local AI below */
            }

            /* Skip if stunned */
            if (m._stunUntil && Date.now() < m._stunUntil) return;

            /* Skip during knockback recovery so the player sees the
               bump on client-side-AI variants (fireGoblin etc).
               Without this the AI snaps the monster back toward the
               player on the next frame and the m.x/y += hit at the
               damage site is invisible.  200 ms window matches the
               stamp set by the melee + arrow hit paths. */
            if (m._kbUntil && Date.now() < m._kbUntil) return;

            /* Status-based movement modifiers.
               v2.3.1771: the base is the frame's dt, not 1 — every m.x/m.y
               step below multiplies by moveMult, so this one line makes
               client-local monster AI (the zones the worker does not
               populate, where _serverMonsters is false) chase at a speed
               instead of at a frame rate.  freeze/root still assign 0
               outright, so the `moveMult > 0` gate below is unchanged. */
            var moveMult = S._dtScale || 1;
            if (m.statuses.freeze) moveMult = 0; /* frozen = can't move */
            if (m.statuses.root) moveMult = 0; /* rooted = can't move */
            if (m.statuses.slow) moveMult *= 0.4; /* slowed */
            /* Kill slowmo — everything moves at 30% speed during kill dilation */
            if (S._killSlowmo && Date.now() - S._killSlowmo < (S._killSlowmoDuration || 200)) {
              moveMult *= 0.3;
            } else if (S._killSlowmo) {
              S._killSlowmo = null; /* expired */
            }
            /* Legacy compat for old _frozen/_slowed flags */
            if (m._frozen && Date.now() < m._frozen) moveMult = 0;
            if (m._slowed && Date.now() < m._slowed) moveMult *= 0.3;

            /* ═══ ARCHETYPE AI — §Creative Vision §9: Alive, Not Artificial ═══ */
            var distToP = Math.sqrt(Math.pow(m.x - P.x, 2) + Math.pow(m.y - P.y, 2));
            var arch = m.archetype || m.type || 'fodder';

            /* Aggro range varies by archetype.  fireGoblin sits in this
               table (not in monsterVariants) because the lookup keys
               directly on m.archetype, which is the variant key after
               applyZoneVariant runs.  Bumped 100 -> 200 per user --
               fodder-default felt too close to engage in the ember zone. */
            var aggroRange = {
              fodder: 100,
              brute: 90,
              swarm: 130,
              sentinel: 80,
              volatile: 110,
              stalker: 160,
              hexer: 140,
              fireGoblin: 200
            }[arch] || 120;
            /* Deep Hollows echo — combat noise doubles aggro range */
            if (S._echoActive) aggroRange *= ECHO_AGGRO_MULT;
            /* Retaliation window -- when a fodder-base monster gets hit
               the damage path sets _chaseUntil so the AI keeps chasing
               for a few seconds even if the player runs back out of the
               normal aggro radius.  Fixes the "goblin stands there while
               you shoot it from outside its sight" complaint. */
            var _retaliating = m._chaseUntil && Date.now() < m._chaseUntil;
            /* AI dispatch uses base archetype so variants inherit
               behaviour from their parent (e.g. fireGoblin -> fodder). */
            var _baseArch = baseArchetypeOf(arch);
            var atkRange = _baseArch === 'hexer' ? 60 : _baseArch === 'stalker' ? 30 : _baseArch === 'fodder' ? 80 : 18;
            var atkCooldown = {
              fodder: 1500,
              brute: 2200,
              swarm: 800,
              sentinel: 1800,
              volatile: 1200,
              stalker: 1000,
              hexer: 2500
            }[_baseArch] || 1500;
            if ((distToP < aggroRange || _retaliating) && moveMult > 0) {
              /* ═══ AGGRO ALERT — "!" flash when enemy first notices player ═══ */
              if (!m._aggroed) {
                m._aggroed = true;
                m._aggroTs = Date.now();
              }
              var chDx = P.x - m.x,
                chDy = P.y - m.y;
              /* v2.3.1181: || 1 guards the hexer retreat divide -- every
                 other branch gates on chDist > N before dividing, but the
                 retreat band includes chDist === 0 (knockback landing the
                 player exactly on the monster), and 0/0 = NaN corrupted
                 m.x/m.y permanently (invisible, unkillable monster). Same
                 idiom as the _moveDist guard below. */
              var chDist = Math.sqrt(chDx * chDx + chDy * chDy) || 1;

              /* Archetype-specific movement behavior */
              if (arch === 'stalker') {
                /* Stalker: circle-strafe, then dash in for quick hit */
                if (!m._stalkPhase) m._stalkPhase = 'circle';
                if (m._stalkPhase === 'circle') {
                  /* Circle the player */
                  var perpAngle = Math.atan2(chDy, chDx) + Math.PI / 2;
                  if (chDist > 40) {
                    m.x += chDx / chDist * m.spd * moveMult;
                    m.y += chDy / chDist * m.spd * moveMult;
                  } else {
                    m.x += Math.cos(perpAngle) * m.spd * moveMult * 0.8;
                    m.y += Math.sin(perpAngle) * m.spd * moveMult * 0.8;
                  }
                  if (Math.random() < 0.008) m._stalkPhase = 'dash'; /* randomly dash in */
                } else {
                  /* Dash toward player */
                  if (chDist > 15) {
                    m.x += chDx / chDist * m.spd * moveMult * 2.5;
                    m.y += chDy / chDist * m.spd * moveMult * 2.5;
                  }
                  if (chDist < 20 || Math.random() < 0.02) m._stalkPhase = 'circle';
                }
              } else if (arch === 'hexer') {
                /* Hexer: keep distance, back away if player gets close */
                var idealRange = 50;
                if (chDist < idealRange * 0.7) {
                  /* Retreat */
                  m.x -= chDx / chDist * m.spd * moveMult * 1.2;
                  m.y -= chDy / chDist * m.spd * moveMult * 1.2;
                } else if (chDist > idealRange * 1.3) {
                  /* Approach */
                  m.x += chDx / chDist * m.spd * moveMult * 0.7;
                  m.y += chDy / chDist * m.spd * moveMult * 0.7;
                }
                /* Slight side-to-side wobble */
                m.x += Math.sin(Date.now() / 500 + m.spawnX) * 0.3 * (S._dtScale || 1); /* v2.3.1771: sway drifts per second, not per frame */
              } else if (arch === 'swarm') {
                /* Swarm: rush directly at player, fast, erratic zigzag */
                if (chDist > 12) {
                  var zigzag = Math.sin(Date.now() / 200 + m.spawnX * 10) * 0.6;
                  var moveAngle = Math.atan2(chDy, chDx) + zigzag;
                  m.x += Math.cos(moveAngle) * m.spd * moveMult;
                  m.y += Math.sin(moveAngle) * m.spd * moveMult;
                }
              } else if (arch === 'volatile') {
                /* Volatile: charge straight, explodes on contact if low HP */
                if (chDist > 12) {
                  var chargeSpd = m.curHp < m.hp * 0.3 ? m.spd * 2.0 : m.spd; /* faster when low HP */
                  m.x += chDx / chDist * chargeSpd * moveMult;
                  m.y += chDy / chDist * chargeSpd * moveMult;
                }
              } else if (arch === 'sentinel') {
                /* Sentinel: slow, deliberate, stops periodically to "wind up" attack */
                if (!m._sentinelPause) m._sentinelPause = 0;
                m._sentinelPause -= 16.7;
                if (m._sentinelPause <= 0) {
                  if (chDist > 20) {
                    m.x += chDx / chDist * m.spd * moveMult * 0.6;
                    m.y += chDy / chDist * m.spd * moveMult * 0.6;
                  }
                  if (chDist < 30 && Math.random() < 0.01) m._sentinelPause = 800; /* wind-up pause */
                }
              } else {
                /* Fodder + Brute: direct chase.  Stop at 55 px to give
                   the player room to face the monster and raise their
                   directional shield before the swing connects -- this
                   is the SAME perimeter the worker uses for server-
                   driven monsters (see brotown-server _tickMonsters,
                   ATTACK_RANGE = 55).  Lives here too because variants
                   with clientSideMovement:true (fireGoblin / skeleton)
                   override the server position and run THIS AI locally;
                   without the matching threshold those variants would
                   still chase right onto the player.
                   v2.3.256: fodder-base variants (slime / fireGoblin /
                   mummy / skeleton) use tall sprites anchored near the
                   feet, so m.y is well below the visible body center
                   (see _mHitY table in the swing code).  Player P.y is
                   the sprite center.  Without compensation, chDy =
                   P.y - m.y stops the monster when its HEAD is at the
                   player's center -- visually overshoots the player.
                   Reference the monster's body center for chase so the
                   55 px gate is measured center-to-center. */
                /* v2.3.1110: unified stop ring -- mirror the SERVER's tuned
                   metric exactly (server/src/index.js _tickMonsters:
                   ATTACK_RANGE 45, Y_SCALE 3 on the raw feet-anchored dy;
                   keep in sync).  The old client-only model (body-center
                   offset + 55 px circle) stopped these variants ~55 px away
                   on N/S approaches but only ~27 px on E/W -- the reported
                   "monsters stop further away north/south".  Every monster
                   now stops at the same owner-tuned ring: ~45 px E/W,
                   ~15 px N/S, regardless of which side drives its AI. */
                var _chDyN = P.y - m.y;
                var _ringDist = Math.sqrt(chDx * chDx + (_chDyN * 3) * (_chDyN * 3));
                if (_ringDist > 45) {
                  var _moveDist = Math.sqrt(chDx * chDx + _chDyN * _chDyN) || 1;
                  m.x += chDx / _moveDist * m.spd * moveMult;
                  m.y += _chDyN / _moveDist * m.spd * moveMult;
                }
              }

              /* ═══ BOSS ABILITIES — special attacks on cooldown ═══ */
              if (m._isBoss && m._bossAbilities && Date.now() > (m._nextAbility || 0)) {
                /* ═══ BOSS PHASE CYCLING ═══
                   idle → telegraph (1s warning) → attack → recovery (2s, VULNERABLE) → idle
                   Boss is invulnerable except during recovery phase */
                if (!m._attackPhase || m._attackPhase === 'idle') {
                  /* Start telegraph — warning indicator before attack */
                  m._attackPhase = 'telegraph';
                  m._phaseTimer = Date.now() + 1000; /* 1s telegraph */
                  var abilities = m._bossAbilities;
                  m._currentAttack = abilities[m._attackPattern % abilities.length];
                  m._attackPattern++;
                  /* v2.3.4026: no word for the move (the owner: "Remove all text announcing what attacks or things the monsters are doing") */
                  BT_AUDIO.beep(400, 0.08, 0.1, 'sine');
                  /* Boss glows during telegraph */
                  m.color = '#fbbf24';
                } else if (m._attackPhase === 'telegraph' && Date.now() > m._phaseTimer) {
                  /* Execute the attack */
                  m._attackPhase = 'attack';
                  m._phaseTimer = Date.now() + 500; /* attack lasts 500ms */
                  m.color = '#ff2020';
                  var ability = m._currentAttack;
                  var bossAngle = Math.atan2(P.y - m.y, P.x - m.x);
                  if (ability === 'slam') {
                    var slamRange = 80;
                    S.screenShake = 10;
                    BT_AUDIO.beep(80, 0.2, 0.25, 'sawtooth');
                    /* v2.3.4026: no word for the move (the owner: "Remove all text announcing what attacks or things the monsters are doing") */
                    if (!S._impactRings) S._impactRings = [];
                    S._impactRings.push({
                      x: m.x,
                      y: m.y,
                      ts: Date.now(),
                      color: '#f5c542',
                      maxR: slamRange,
                      duration: 400
                    });
                    for (var sp = 0; sp < 20; sp++) {
                      var sa = sp / 20 * Math.PI * 2;
                      S.hitParticles.push({
                        x: m.x,
                        y: m.y,
                        vx: Math.cos(sa) * (2 + Math.random() * 4),
                        vy: Math.sin(sa) * (2 + Math.random() * 4),
                        life: 0.8,
                        color: '#f5c542',
                        size: 2 + Math.random() * 2
                      });
                    }
                    /* Dodging or shielding avoids damage */
                    var dodged = S._dodgeRoll;
                    /* v2.3.1705: the arc is BACK (owner: "yes blocking should be directional").
                       isAttackInShieldArc has sat unused since v2.3.1110 unified on
                       the omni rule; it is the same +-BLOCK_ARC_HALF wedge the shield
                       cone is drawn at, so what you see is what you block. */
                    var blocked = Date.now() < S.shieldEnd && isAttackInShieldArc(S, m.x, m.y);
                    if (distToP < slamRange && !invuln && !dodged) {
                      var slamDmg = Math.ceil(m.dmg * 1.5);
                      var finalDmg = blocked ? 0 : slamDmg;
                      hurtPlayerLocal(S, _R6, finalDmg);
                      trackMonsterDamage(S, m.id, finalDmg);
                      if (window.__dmgLog) try { console.log('[dmg] boss-slam', { amt: finalDmg, archetype: m.archetype || m.type, blocked: blocked }); } catch (e) {}
                      pushDmgPopup(S, P.x, P.y - 20, blocked ? 'BLOCK' : '-' + toDisplayDamage(finalDmg), '#f5c542');   /* v2.3.2520: display scale */
                      if (blocked) {
                        try { BT_AUDIO.play('shield-block', { vol: 1.0 }); } catch (e) {}
                      } else {
                        try { BT_AUDIO.monsterHitHero(isWearingArmor(), { vol: 0.85 }); } catch (e) {}
                        S.lastDamageTaken = Date.now();
                        S._hitFlash = Date.now();
                        act('player_hurt_by_monster', { id: S.myId, dmg: finalDmg });   /* v2.3.5187: through the action door (actions.js) */
                        /* v2.3.1137: Poise channel shortens the stagger */
                        S._playerStunUntil = Math.max(S._playerStunUntil || 0, Date.now() + Math.max(0, Math.round(250 - poiseStunFlatMs(S.rpg)))); /* v2.3.1345: flat ms */
                      }
                    } else if (distToP < slamRange && dodged) {
                      pushDmgPopup(S, P.x, P.y - 20, 'Dodged!', '#3dd497');
                    }
                  }
                  if (ability === 'charge') {
                    m._chargeUntil = Date.now() + 600;
                    m._chargeAngle = bossAngle;
                    m._chargeSpeed = m.spd * 6;
                    /* v2.3.4026: no word for the move (the owner: "Remove all text announcing what attacks or things the monsters are doing") */
                    BT_AUDIO.beep(200, 0.15, 0.2, 'sawtooth');
                  }
                  if (ability === 'sweep') {
                    /* Wide arc sweep — must dodge or shield */
                    var sweepRange = 70;
                    /* v2.3.4026: no word for the move (the owner: "Remove all text announcing what attacks or things the monsters are doing") */
                    BT_AUDIO.beep(150, 0.15, 0.2, 'square');
                    S.screenShake = 6;
                    if (!S._impactRings) S._impactRings = [];
                    S._impactRings.push({
                      x: m.x,
                      y: m.y,
                      ts: Date.now(),
                      color: '#a855f7',
                      maxR: sweepRange,
                      duration: 300
                    });
                    var _dodged = S._dodgeRoll;
                    var _blocked = Date.now() < S.shieldEnd && isAttackInShieldArc(S, m.x, m.y); /* v2.3.1705: directional */
                    if (distToP < sweepRange && !invuln && !_dodged) {
                      var sweepDmg = Math.ceil(m.dmg * 1.2);
                      var _finalDmg = _blocked ? 0 : sweepDmg;
                      hurtPlayerLocal(S, _R6, _finalDmg);
                      trackMonsterDamage(S, m.id, _finalDmg);
                      if (window.__dmgLog) try { console.log('[dmg] boss-sweep', { amt: _finalDmg, archetype: m.archetype || m.type, blocked: _blocked }); } catch (e) {}
                      pushDmgPopup(S, P.x, P.y - 20, _blocked ? 'BLOCK' : '-' + toDisplayDamage(_finalDmg), '#a855f7');   /* v2.3.2520: display scale */
                      if (_blocked) {
                        try { BT_AUDIO.play('shield-block', { vol: 1.0 }); } catch (e) {}
                      } else {
                        try { BT_AUDIO.monsterHitHero(isWearingArmor(), { vol: 0.85 }); } catch (e) {}
                        S.lastDamageTaken = Date.now();
                        S._hitFlash = Date.now();
                        act('player_hurt_by_monster', { id: S.myId, dmg: _finalDmg });
                        /* v2.3.1137: Poise channel shortens the stagger */
                        S._playerStunUntil = Math.max(S._playerStunUntil || 0, Date.now() + Math.max(0, Math.round(250 - poiseStunFlatMs(S.rpg)))); /* v2.3.1345: flat ms */
                      }
                    }
                  }
                  if (ability === 'summon') {
                    var _S$map$, _S$map3;
                    var summonCount = 2 + Math.floor(Math.random() * 2);
                    var zone2 = ZONES[S.currentZone || S._dungeonZone];
                    var dW2 = ((_S$map$ = S.map[0]) === null || _S$map$ === void 0 ? void 0 : _S$map$.length) || 25,
                      dH2 = ((_S$map3 = S.map) === null || _S$map3 === void 0 ? void 0 : _S$map3.length) || 20;
                    for (var si = 0; si < summonCount; si++) {
                      var _mx3 = m.x + (Math.random() - 0.5) * 80;
                      var _my3 = m.y + (Math.random() - 0.5) * 60;
                      var minion = createMonster('summon-' + Date.now() + '-' + si, 'swarm', Math.max(1, m.level - 5), Math.max(TILE * 2, Math.min(_mx3, (dW2 - 2) * TILE)), Math.max(TILE * 2, Math.min(_my3, (dH2 - 2) * TILE)), zone2 === null || zone2 === void 0 ? void 0 : zone2.element);
                      minion.curHp = minion.hp;
                      minion.type = 'swarm';
                      minion.hp = Math.ceil(minion.hp * 0.3);
                      minion.curHp = minion.hp;
                      minion.maxHp = minion.hp;
                      S.monsters.push(minion);
                    }
                    /* v2.3.4026: no word for the move (the owner: "Remove all text announcing what attacks or things the monsters are doing") */
                    BT_AUDIO.beep(300, 0.1, 0.15, 'square');
                  }
                  if (ability === 'enrage' && m.curHp < m.hp * 0.3 && !m._enraged) {
                    m._enraged = true;
                    m.dmg = Math.ceil(m.dmg * 1.5);
                    m.spd *= 1.4;
                    /* v2.3.4026: no "ENRAGED!" word (the owner: "Remove all text announcing what attacks or things the monsters are doing") */
                    S.screenShake = 6;
                    BT_AUDIO.beep(120, 0.2, 0.3, 'sawtooth');
                  }
                } else if (m._attackPhase === 'attack' && Date.now() > m._phaseTimer) {
                  /* Recovery phase — BOSS IS NOW VULNERABLE */
                  m._attackPhase = 'recovery';
                  m._phaseTimer = Date.now() + 2000; /* 2s vulnerability window */
                  m._invulnerable = false;
                  m.color = '#3dd497'; /* green = vulnerable */
                  pushDmgPopup(S, m.x, m.y - 30, 'EXPOSED!', '#3dd497');
                  BT_AUDIO.beep(600, 0.06, 0.08, 'sine');
                } else if (m._attackPhase === 'recovery' && Date.now() > m._phaseTimer) {
                  /* Back to idle — invulnerable again */
                  m._attackPhase = 'idle';
                  m._invulnerable = true;
                  m.color = '#ff5e6c';
                  m._nextAbility = Date.now() + (m._abilityInterval || 4000);
                }
              }
              /* Boss charge movement */
              if (m._chargeUntil && Date.now() < m._chargeUntil) {
                m.x += Math.cos(m._chargeAngle) * (m._chargeSpeed || 3) * moveMult;
                m.y += Math.sin(m._chargeAngle) * (m._chargeSpeed || 3) * moveMult;
                /* Charge hit detection */
                if (distToP < 20 && !invuln) {
                  var chargeDmg = Math.ceil(m.dmg * 1.5);
                  var _blocked2 = Date.now() < S.shieldEnd && isAttackInShieldArc(S, m.x, m.y); /* v2.3.1705: directional */
                  /* v2.3.232 (Phase 2): block is full negation now; the
                     old partial-block reduction via calcBlockReduction
                     was the last site reading the Fortification scale. */
                  var _finalDmg2 = _blocked2 ? 0 : chargeDmg;
                  hurtPlayerLocal(S, _R6, _finalDmg2);
                  trackMonsterDamage(S, m.id, _finalDmg2);
                  if (window.__dmgLog) try { console.log('[dmg] boss-charge', { amt: _finalDmg2, archetype: m.archetype || m.type, blocked: _blocked2 }); } catch (e) {}
                  pushDmgPopup(S, P.x, P.y - 20, _blocked2 ? 'BLOCK' : '-' + toDisplayDamage(_finalDmg2), '#ea580c');   /* v2.3.2520: display scale */
                  if (_blocked2) {
                    try { BT_AUDIO.play('shield-block', { vol: 1.0 }); } catch (e) {}
                  } else {
                    try { BT_AUDIO.monsterHitHero(isWearingArmor(), { vol: 0.85 }); } catch (e) {}
                    S.lastDamageTaken = Date.now();
                  }
                  S.screenShake = 6;
                  m._chargeUntil = 0; /* stop charging on hit */
                  /* Knockback — v2.3.1402: owner, all knockback -50% (18 -> 9) */
                  var kbA = Math.atan2(P.y - m.y, P.x - m.x);
                  P.x += Math.cos(kbA) * 9;
                  P.y += Math.sin(kbA) * 9;
                }
              }

              /* Monster attacks player if in range */
              if (distToP < atkRange && !invuln) {
                if (!m._atkCd || Date.now() - m._atkCd > atkCooldown) {
                  var _R6$_amuletBonus3;
                  /* ═══ TELEGRAPH — show warning before attack lands ═══ */
                  var telegraphDur = 400; /* ms warning */
                  if (!m._telegraphUntil) {
                    /* Start telegraph — monster winds up */
                    m._telegraphUntil = Date.now() + telegraphDur;
                    m._telegraphAngle = Math.atan2(P.y - m.y, P.x - m.x);
                    m._telegraphRange = atkRange;
                    /* Fodder-like (fodder slimes, fireGoblin variant, etc.):
                       play the shoot/lunge animation across the telegraph
                       window so the wind-up reads visually.  Cleared
                       automatically when the render loop sees now > _shootAnimEnd. */
                    if (isFodderLike(arch)) {
                      m._shootAnimStart = Date.now();
                      m._shootAnimEnd = Date.now() + telegraphDur + 80;
                    }
                    return; /* don't attack yet */
                  }
                  if (Date.now() < m._telegraphUntil) return; /* still telegraphing */
                  /* Telegraph done — execute attack */
                  m._telegraphUntil = null;
                  m._atkCd = Date.now();
                  var shielded = Date.now() < S.shieldEnd && isAttackInShieldArc(S, m.x, m.y); /* v2.3.1705: directional */
                  var rawDmg = Math.max(1, m.dmg);
                  /* §18.1 Food buff — resist reduces incoming damage */
                  if (S._resistBuff && Date.now() < S._resistBuff) rawDmg = Math.max(1, Math.floor(rawDmg * 0.95));   /* v2.3.3130: the Root Stew's real 5% (server combat.js x0.95); this said 15% */
                  /* §4 Amulet elemental resistance */
                  if (((_R6$_amuletBonus3 = _R6._amuletBonus) === null || _R6$_amuletBonus3 === void 0 ? void 0 : _R6$_amuletBonus3.stat) === 'elemResist') rawDmg = Math.max(1, Math.floor(rawDmg * (1 - _R6._amuletBonus.value / 100)));
                  /* Shield gear — flat defense reduction */
                  if (_R6.shield) {
                    var ss = getShieldStats(_R6.shield);
                    if (ss.flatDef) rawDmg = Math.max(1, Math.floor(rawDmg - ss.flatDef));
                  }
                  var blockReduc = shielded ? calcBlockReduction(getDefenseBlockBonus(_R6), _R6.shield) : 0;
                  /* Per-variant damage multiplier (e.g. skeleton.dmgMult = 4
                     for the post-mummy-transform danger form).  This is the
                     LOCAL melee path -- runs for client-side-movement
                     variants like fireGoblin and skeleton, which bypass
                     the server's monster_attack handler.  Without this
                     scale here, the skeleton's 4x damage only applied to
                     monsters whose damage came in via the WS handler. */
                  var _localAtkVariant = MONSTER_VARIANTS[arch];
                  if (_localAtkVariant && _localAtkVariant.dmgMult) {
                    rawDmg = Math.ceil(rawDmg * _localAtkVariant.dmgMult);
                  }
                  /* Full block when shield arc catches the attack -- no
                     damage gets through (was rawDmg * (1 - blockReduc)
                     with a Math.max(1) floor, which always let at least
                     1 hp through even with 75% block).  Player request
                     is "the damage gets blocked," so 0 across the board. */
                  /* v2.3.234 (Phase 4): Agility passive dodge -- a roll
                     before the hit lands; on dodge, full negation +
                     a cyan popup so the player can see it happened. */
                  /* v2.3.1154: + Evasion channel pts, shared 30% cap. */
                  var _passiveDodge = !shielded && rollPassiveDodge(_R6.agility, getEvasionPts(_R6));
                  if (_passiveDodge) {
                    pushDmgPopup(S, P.x, P.y - 18, 'Dodge!', '#00d4ff');
                  }
                  var dmgTaken = (shielded || _passiveDodge) ? 0 : rawDmg;
                  /* v2.3.1113: Iron Skin (defense channel, -0.5%/pt, cap
                     -25%) goes live on the local-AI path; the server
                     mirrors it in _applyDamage for worker-driven damage. */
                  if (dmgTaken > 0) dmgTaken = applyResilience(_R6, applyIronSkin(_R6, dmgTaken)); /* v2.3.1314 */
                  /* v2.3.1113: defense-loop revival -- block trains at full
                     rate, taken damage at quarter rate.
                     v2.3.1140: ±5 valid-threat gate re-enabled (real monster
                     level passed) now that zone bands are unpinned -- the
                     null bypass existed only because every monster was
                     pinned to level 1 (BALANCE-PLAN §7/BF-1). */
                  var _defUpLoc = trainDefense(_R6, shielded ? rawDmg : 0, _passiveDodge ? 0 : dmgTaken, m.level || null, false);
                  if (_defUpLoc) pushDmgPopup(S, P.x, P.y - 34, 'Defense Lv ' + _defUpLoc.level, '#60a5fa', { ts: Date.now() + 2, iconKey: 'defense', iconLead: true });   /* v2.3.3279: the owner's shield (it wore 🛡️) */
                  /* ═══ FODDER SLIMES — RANGED PROJECTILE ATTACK ═══
                     Spawn a slime-orb projectile aimed at the player's
                     position right now. Damage isn't applied here — it
                     lands when the projectile hits (see slime-projectile
                     simulation block). Block/shield is recomputed at
                     impact since the player can raise shield mid-flight.
                     The early return skips all the inline melee damage
                     application + archetype effects below — fodder has
                     no archetype effects, so nothing else is needed
                     here. */
                  /* isFodderLike covers raw fodder AND any variant with
                     baseArchetype: 'fodder' (mummy, skeleton, fireGoblin
                     etc.).  Variants opt out of the slime orb spawn by
                     setting MONSTER_VARIANTS[arch].noProjectile -- e.g.
                     mummies are pure melee shamblers, no green orb.
                     Without this gate every mummy was firing slime
                     projectiles at the player. */
                  var _variantCfg = MONSTER_VARIANTS[arch];
                  if (isFodderLike(arch) && !(_variantCfg && _variantCfg.noProjectile)) {
                    var _projAng = Math.atan2(P.y - m.y, P.x - m.x);
                    if (!S.slimeProjectiles) S.slimeProjectiles = [];
                    /* life=35 ticks × speed=4 px = 140 px range, just past
                       the 80 px attack range. Previous life=90 (360 px)
                       let projectiles travel far past the slime's
                       visible range, hitting the player long after
                       they'd walked away — read as phantom "mystery
                       damage" with no visible attacker. */
                    S.slimeProjectiles.push({
                      x: m.x, y: m.y,
                      ang: _projAng,
                      speed: 4,
                      rawDmg: rawDmg,
                      ownerId: m.id,
                      /* v2.3.1140: carry the shooter's level to impact so
                         trainDefense can apply the ±5 valid-threat gate. */
                      srcLevel: m.level || null,
                      life: 35,
                      ts: Date.now(),
                      /* v2.3.2732: the thrower, for the goo's colour, and the
                         flight's length, for the throw's arc (monsterShotFx) */
                      shooterArch: arch || null,
                      _fxLife0: 35,
                      _fxFrames: 35,
                    });
                    return;
                  }
                  if (shielded) {
                    if (!_R6._questFlags) _R6._questFlags = {};
                    _R6._questFlags.blocksLanded = (_R6._questFlags.blocksLanded || 0) + 1;
                    /* Count-based weight: 1 successful block = 3 hits
                       worth of endurance share.  Pairs with hit weight
                       = 1 to match the user's hits-vs-blocks ratio for
                       the Endurance share of killXp. */
                    addBuildUse(_R6, 'endurance', 3);
                    /* Shield gem: HP on block */
                    if (_R6.shield) {
                      var _ss$gemBonus;
                      var _ss = getShieldStats(_R6.shield);
                      if (((_ss$gemBonus = _ss.gemBonus) === null || _ss$gemBonus === void 0 ? void 0 : _ss$gemBonus.stat) === 'hpOnBlock') {
                        _R6.hp = Math.min(_R6.maxHp, _R6.hp + _ss.gemBonus.value);
                      }
                    }
                    /* Variant block-punish stun (e.g. skeleton: 5 s).
                       Local AI loop checks m._stunUntil and skips the
                       monster's update while it's set, so the chase
                       freezes for the configured window.  Floats a
                       "STUNNED" popup over the monster so the punish
                       reads. */
                    if (_localAtkVariant && _localAtkVariant.blockStunMs) {
                      m._stunUntil = Math.max(m._stunUntil || 0, Date.now() + _localAtkVariant.blockStunMs);
                      /* v2.3.4026: no "STUNNED!" word over it (the owner: "Remove all text announcing what ... the monsters are doing") */
                    }
                  }

                  /* Volatile: AoE damage burst when low HP */
                  if (arch === 'volatile' && m.curHp < m.hp * 0.3 && !m._exploded) {
                    m._exploded = true;
                    m.curHp = 0;
                    m.alive = false;
                    m.respawnAt = Date.now() + 30000;
                    BT_AUDIO.monsterDeath(m && m.archetype);
                    var explodeDmg = Math.round(m.dmg * 2);
                    hurtPlayerLocal(S, _R6, shielded ? 0 : explodeDmg);
                    trackMonsterDamage(S, m.id, shielded ? 0 : explodeDmg);
                    if (window.__dmgLog) try { console.log('[dmg] volatile-explode', { amt: explodeDmg, archetype: m.archetype || m.type, shielded: shielded, mPos: { x: m.x, y: m.y }, pPos: { x: P.x, y: P.y } }); } catch (e) {}
                    if (!shielded) {
                      S._hitFlash = Date.now();
                      act('player_hurt_by_monster', { id: S.myId, dmg: explodeDmg });
                    }
                    S.screenShake = 8;
                    /* v2.3.2521: was full-size — v2.3.2520 converted the ordinary
                       hit popup below and missed this one, so a volatile's death
                       burst printed a raw number next to scaled ones. */
                    pushDmgPopup(S, m.x, m.y - 20, 'BOOM -' + toDisplayDamage(explodeDmg), '#ea580c');
                    for (var ep = 0; ep < 30; ep++) {
                      S.hitParticles.push({
                        x: m.x,
                        y: m.y,
                        vx: (Math.random() - 0.5) * 10,
                        vy: (Math.random() - 0.5) * 10 - 3,
                        life: 1.2,
                        color: ['#ea580c', '#f5c542', '#ff5e6c'][Math.floor(Math.random() * 3)],
                        size: 2 + Math.random() * 3
                      });
                    }
                    BT_AUDIO.deathBoom(m && m.archetype);
                    BT_AUDIO.beep(100, 0.2, 0.3, 'sawtooth');
                    var _shardE = rollMonsterShard(S.currentZone);
                    S.groundLoot.push({
                      x: m.x,
                      y: m.y,
                      coins: m.gold,
                      xp: 0,
                      skull: m.type,
                      skullEmoji: '🦴',
                      ts: Date.now(),
                      shard: _shardE,
                    });
                  } else {
                    hurtPlayerLocal(S, _R6, dmgTaken);
                    trackMonsterDamage(S, m.id, dmgTaken);
                    if (window.__dmgLog) try { console.log('[dmg] monster-melee', { amt: dmgTaken, archetype: m.archetype || m.type, shielded: shielded, mPos: { x: m.x, y: m.y }, pPos: { x: P.x, y: P.y }, dist: Math.round(Math.sqrt((m.x - P.x) ** 2 + (m.y - P.y) ** 2)) }); } catch (e) {}
                    if (shielded) {
                      try { BT_AUDIO.play('shield-block', { vol: 1.0 }); } catch (e) {}
                    } else {
                      try { BT_AUDIO.monsterHitHero(isWearingArmor(), { vol: 0.85 }); } catch (e) {}
                      S.lastDamageTaken = Date.now();
                      S._hitFlash = Date.now();
                      act('player_hurt_by_monster', { id: S.myId, dmg: dmgTaken });
                    }
                    /* GDD §1.2 Vitality: taking damage AND surviving.
                       Tracked as use-frequency; resolved on next kill. */
                    if (_R6.hp > 0) addBuildUse(_R6, 'vitality', dmgTaken);

                    /* ═══ ARCHETYPE-SPECIFIC ATTACK EFFECTS ═══ */
                    if (arch === 'hexer' && !shielded) {
                      /* Hexer: applies curse debuff — reduces player damage for 4s */
                      S._cursedUntil = Date.now() + 4000;
                      pushDmgPopup(S, P.x, P.y - 20, 'Cursed!', '#8E44AD');
                      /* Purple curse particles */
                      for (var cp = 0; cp < 8; cp++) {
                        S.hitParticles.push({
                          x: P.x + (Math.random() - 0.5) * 20,
                          y: P.y + (Math.random() - 0.5) * 20,
                          vx: (Math.random() - 0.5) * 2,
                          vy: -1 - Math.random(),
                          life: 0.8,
                          color: '#8E44AD',
                          size: 2 + Math.random()
                        });
                      }
                    }
                    if (arch === 'brute' && !shielded) {
                      /* Brute: heavy hit — knockback + extra screen shake
                         v2.3.1402: owner, all knockback -50% (12 -> 6) */
                      var kbAngle = Math.atan2(P.y - m.y, P.x - m.x);
                      P.x += Math.cos(kbAngle) * 6;
                      P.y += Math.sin(kbAngle) * 6;
                      S.screenShake = Math.max(S.screenShake || 0, 6);
                      S._playerStunUntil = Date.now() + Math.max(0, Math.round(300 - poiseStunFlatMs(S.rpg))); /* brief stagger — v2.3.1345: Poise shaves flat ms */
                    }
                    /* Swarm bleed DoT removed — at higher levels the
                       1%-of-maxHp tick (every 500 ms for 3 s) read as
                       phantom "mosquito" damage long after the player
                       walked away from the swarm, with no visible
                       source to associate it with. Removed per user
                       request. */
                    if (arch === 'sentinel' && !shielded) {
                      /* Sentinel: armor-piercing — ignores 50% of block reduction */
                      var pierceDmg = Math.max(0, Math.floor(rawDmg * blockReduc * 0.5));
                      if (pierceDmg > 0) {
                        hurtPlayerLocal(S, _R6, pierceDmg);
                        trackMonsterDamage(S, m.id, pierceDmg);
                        if (window.__dmgLog) try { console.log('[dmg] sentinel-pierce', pierceDmg); } catch (e) {}
                        /* v2.3.2521: was full-size.  This popup fires in the SAME
                           blow as the '-N' at the foot of this block (converted in
                           v2.3.2520), so one sentinel hit printed "-2" and
                           "Pierce -9" together — the half-converted screen that
                           makes the whole change look broken. */
                        pushDmgPopup(S, P.x + 10, P.y - 22, 'Pierce -' + toDisplayDamage(pierceDmg), '#e8e8e8');
                      }
                    }
                    if (arch === 'stalker' && !shielded) {
                      /* Stalker: crit chance on dash attacks */
                      if (m._stalkPhase === 'dash' && Math.random() < 0.4) {
                        var critDmg = Math.ceil(dmgTaken * 0.5);
                        hurtPlayerLocal(S, _R6, critDmg);
                        trackMonsterDamage(S, m.id, critDmg);
                        if (window.__dmgLog) try { console.log('[dmg] stalker-crit', critDmg); } catch (e) {}
                        /* v2.3.2521: was full-size — same blow, same block, same
                           mismatch as the Pierce popup above. */
                        pushDmgPopup(S, P.x, P.y - 40, 'CRIT -' + toDisplayDamage(critDmg), '#ff5e6c');
                        S.screenShake = Math.max(S.screenShake || 0, 4);
                      }
                    }
                    if (shielded) {
                      /* No longer stuns the monster on block.  The 2s
                         stun (previously here) effectively prevented
                         monsters from attacking at all while the player
                         held shield -- block, stun, block again before
                         the stun ended, repeat, monster never recovers.
                         Block now only mitigates the incoming damage;
                         the monster continues its normal attack cadence. */
                      pushDmgPopup(S, P.x, P.y - 30, 'BLOCK', '#60a5fa');
                      /* (block-impact sound is now BT_AUDIO.play('shield-block')
                         fired up at the damage application site, so the legacy
                         square+sine beep duo here is dropped.) */
                      /* ═══ BLOCK FEEDBACK — blue flash + shield particles ═══ */
                      S.screenShake = 3;
                      S._blockFlash = Date.now();
                      if (!S._impactRings) S._impactRings = [];
                      S._impactRings.push({
                        x: P.x,
                        y: P.y,
                        ts: Date.now(),
                        color: '#60a5fa',
                        maxR: 25,
                        duration: 200
                      });
                      for (var bp = 0; bp < 10; bp++) {
                        var bpA = Math.atan2(m.y - P.y, m.x - P.x) + (Math.random() - 0.5) * 1.5;
                        S.hitParticles.push({
                          x: P.x + Math.cos(bpA) * 20,
                          y: P.y + Math.sin(bpA) * 20,
                          vx: Math.cos(bpA) * (1 + Math.random() * 3),
                          vy: Math.sin(bpA) * (1 + Math.random() * 3) - 1,
                          life: 0.5,
                          color: ['#60a5fa', '#93c5fd', '#fff'][Math.floor(Math.random() * 3)],
                          size: 1.5 + Math.random()
                        });
                      }
                    } else {
                      pushDmgPopup(S, P.x, P.y - 30, '-' + toDisplayDamage(dmgTaken), '#ff5e6c', { iconKey: 'heart' });   /* v2.3.2520: display scale */
                    }
                  }
                  if (_R6.hp <= 0) {
                    var _R6$_shieldBonus;
                    /* Shield gem: Death Save — chance to survive at 1 HP */
                    if (((_R6$_shieldBonus = _R6._shieldBonus) === null || _R6$_shieldBonus === void 0 ? void 0 : _R6$_shieldBonus.stat) === 'deathResist' && Math.random() < _R6._shieldBonus.value / 100) {
                      _R6.hp = 1;
                      pushDmgPopup(S, P.x, P.y - 50, 'DEATH SAVE!', '#5b52ff');
                      S.screenShake = 6;
                      BT_AUDIO.beep(800, 0.1, 0.12, 'sine');
                      setTimeout(function () {
                        return BT_AUDIO.beep(1000, 0.08, 0.1, 'sine');
                      }, 80);
                    }
                  }
                  if (_R6.hp <= 0 && !S._dying) {
                    /* §5.5 Player death — inventory scatter + escalating respawn.
                       Split into a synchronous "death moment" block (feedback,
                       broadcasts, scatter, popups) and a deferred 3.5 s
                       restore+teleport so the death animation plays at the
                       death position before the player is whisked off to town.
                       S._dying gates re-entry while we wait for the timeout. */
                    dyingTo(S, 'die', Date.now());   /* v2.3.5534: the life's page door (the death and its start) */
                    if (!_R6._compStats) _R6._compStats = createDefaultCompStats();
                    _R6._compStats.deaths++;
                    /* Start the death-animation timeline.  Renderer plays
                       the 21-frame sequence over ~3.15 s, then holds the
                       final pile-of-bones frame until the setTimeout below
                       fires the respawn and clears the dead state (v2.3.5534:
                       its start written above, with the death). */
                    /* Tell the server immediately that we died.  The
                       channelShim move builder reads dead = rpg.hp <= 0,
                       so sending a move now (while hp is still 0) gives
                       the server a fresh playerState.dead = true.  Without
                       this, server-monster AI keeps targeting us. */
                    act('move', { x: P.x, y: P.y, z: S.currentZone, vx: 0, vy: 0 });   /* v2.3.5187: through the action door (actions.js) */
                    act('player_died_to_monster', { id: S.myId, x: P.x, y: P.y });
                    var deathX = P.x,
                      deathY = P.y;
                    var deathZone = S.currentZone;

                    /* Death explosion — whimsical limb detach */
                    for (var _dp = 0; _dp < 35; _dp++) {
                      var dpA = _dp / 35 * Math.PI * 2;
                      S.hitParticles.push({
                        x: P.x,
                        y: P.y,
                        vx: Math.cos(dpA) * (2 + Math.random() * 5),
                        vy: Math.sin(dpA) * (2 + Math.random() * 5) - 1,
                        life: 1.2,
                        color: ['#ff5e6c', '#cc2233', '#ff8888', '#aa0020', '#fff'][Math.floor(Math.random() * 5)],
                        size: 2 + Math.random() * 3
                      });
                    }
                    /* Whimsical skull + bone emojis scatter */
                    var deathEmojis = ['💀', '🦴', '🦴', '💫', '⭐'];
                    for (var de = 0; de < 5; de++) {
                      var deA = de / 5 * Math.PI * 2 + Math.random() * 0.5;
                      S.deathExplosions.push({
                        x: deathX + Math.cos(deA) * 20,
                        y: deathY + Math.sin(deA) * 20,
                        ts: Date.now(),
                        emoji: deathEmojis[de],
                        particles: [{
                          vx: Math.cos(deA) * 3,
                          vy: Math.sin(deA) * 3 - 2,
                          life: 1.5
                        }]
                      });
                    }
                    S.screenShake = 12;
                    S._deathFlash = Date.now();
                    BT_AUDIO.playerDeath ? BT_AUDIO.playerDeath() : (BT_AUDIO.beep(80, 0.3, 0.4, 'sawtooth'), setTimeout(function () {
                      return BT_AUDIO.beep(60, 0.2, 0.3, 'sawtooth');
                    }, 150));

                    /* §5.5 Inventory scatter — carried items drop at death location */
                    /* Equipped weapon + armor are SAFE. Banked items are SAFE. */
                    var scatteredItems = [];
                    if (_R6.inventory) {
                      var invKeys = Object.keys(_R6.inventory).filter(function (k) {
                        return _R6.inventory[k] > 0 && k !== 'potions';
                      });
                      invKeys.forEach(function (k) {
                        var qty = _R6.inventory[k];
                        /* Scatter half of each stack (min 1 if have any) */
                        var scatterQty = Math.max(1, Math.floor(qty * 0.5));
                        _R6.inventory[k] -= scatterQty;
                        if (_R6.inventory[k] <= 0) delete _R6.inventory[k];
                        scatteredItems.push({
                          key: k,
                          qty: scatterQty
                        });
                      });
                    }

                    /* Gold penalty */
                    var goldLost = Math.floor(_R6.coins * DEATH_GOLD_PENALTY);
                    _R6.coins = Math.max(0, _R6.coins - goldLost);

                    /* Escalating respawn timer — §5.5 */
                    if (!_R6._deathTimestamps) _R6._deathTimestamps = [];
                    var dnow = Date.now();
                    _R6._deathTimestamps = _R6._deathTimestamps.filter(function (t) {
                      return dnow - t < RESPAWN_ESCALATE_WINDOW;
                    });
                    var recentDeaths = _R6._deathTimestamps.length;
                    _R6._deathTimestamps.push(dnow);
                    var respawnMs = Math.min(RESPAWN_MAX, RESPAWN_BASE + recentDeaths * RESPAWN_ESCALATE);

                    /* Place scattered items as recoverable ground loot at death site */
                    if (scatteredItems.length > 0) {
                      if (!S._deathDrops) S._deathDrops = [];
                      S._deathDrops.push({
                        zone: deathZone,
                        x: deathX,
                        y: deathY,
                        items: scatteredItems,
                        ts: Date.now(),
                        expiry: Date.now() + DEATH_SCATTER_RECOVERY
                      });
                    }

                    /* Death feedback popups float at the death position
                       (P.x/P.y are still the death coords here — teleport
                       is deferred to the setTimeout below). */
                    pushDmgPopup(S, P.x, P.y - 50, 'YOU DIED', '#ff5e6c');
                    pushDmgPopup(S, P.x, P.y - 35, 'Respawn: ' + (respawnMs / 1000).toFixed(0) + 's', '#f5c542');
                    if (goldLost > 0) pushDmgPopup(S, P.x, P.y - 20, '-' + goldLost + 'G', '#ff5e6c');
                    if (scatteredItems.length > 0) pushDmgPopup(S, P.x, P.y - 5, 'Items scattered! ' + Math.ceil(DEATH_SCATTER_RECOVERY / 1000) + 's to recover', '#ea580c');

                    /* Deferred restore + teleport — runs after the 3.5 s
                       death animation finishes so the player visually
                       collapses at the death position before respawning
                       in town.  hp stays 0 during the hold, which the
                       renderer's selfDead gate keeps the corpse sprite
                       on screen.  S._dying prevents re-entry into this
                       block if more damage events arrive in the
                       meantime. */
                    setTimeout(function () {
                      _R6.hp = _R6.maxHp;
                      _R6.stamina = _R6.maxStamina;
                      _R6.mana = _R6.maxMana;
                      changeZone(S, 'town');   /* v2.3.4651: the one door (TRAPS §304) */
                      updateZoneDimensions('town');
                      BT_AUDIO.startZoneAmbient('town');
                      S.map = generateZoneMap('town');
                      S.monsters = []; /* Town has no monsters */
                      S.gatherNodes = []; /* and no harvestable resources -- clear stale entries from the previous zone */
                      P.x = TOWN_SPAWN.x;   /* v2.3.1777 */
                      P.y = TOWN_SPAWN.y;
                      P.vx = 0; P.vy = 0;
                      S.respawnTimer = Date.now() + respawnMs;
                      /* Clear the death-animation start so the next death
                         retriggers the renderer's death timeline from
                         frame 0 rather than reading a stale _selfElapsed
                         (v2.3.5534: alive and the start, by the life's page door). */
                      dyingTo(S, 'respawn');
                      S.groundLoot = []; if (window._pixiRenderer && window._pixiRenderer.flushAllLoot) window._pixiRenderer.flushAllLoot();
                      S.hitParticles = [];
                      S.arrows = [];
                      S.slimeProjectiles = []; /* v2.3.1181: slime orbs kept flying across zone loads (absolute coords, no zone check) and could hit the player in the new zone */
                      S._ambientParticles = [];
                      /* Server learns dead=false + new zone via this move;
                         other clients clear our _isDead via the broadcast. */
                      act('move', { x: P.x, y: P.y, z: S.currentZone, vx: 0, vy: 0 });
                      act('player_respawned', { id: S.myId });
                      setRpgState(_objectSpread({}, _R6));
                      try { localStorage.setItem('bt_rpg', JSON.stringify(_R6)); } catch (e) {}
                    }, 3500);
                  }
                  setRpgState(_objectSpread({}, _R6));
                }
              }
            } else {
              /* Wander — archetype personality */
              m._aggroed = false;
              m.moveTimer -= 16.7;
              if (m.moveTimer <= 0) {
                var wanderDist = arch === 'swarm' ? 40 : arch === 'stalker' ? 100 : 60;
                m.targetX = m.spawnX + (Math.random() - 0.5) * wanderDist * 2;
                m.targetY = m.spawnY + (Math.random() - 0.5) * wanderDist * 2;
                m.moveTimer = arch === 'swarm' ? 1000 + Math.random() * 1500 : 2000 + Math.random() * 3000;
              }
              var wDx = m.targetX - m.x,
                wDy = m.targetY - m.y;
              var wDist = Math.sqrt(wDx * wDx + wDy * wDy);
              if (wDist > 2) {
                m.x += wDx / wDist * m.spd * 0.5 * moveMult;
                m.y += wDy / wDist * m.spd * 0.5 * moveMult;
              }
            }
          });

          /* v2.3.7188: the procedural ambience is normally off. Only look
             for a nearby monster when the gain can actually respond. */
          if (BT_AUDIO._ambientGain && BT_AUDIO.ctx) {
            const inCombat = S.monsters.some(function (m) {
              if (!m.alive) return false;
              const dx = m.x - P.x, dy = m.y - P.y;
              return dx * dx + dy * dy < 100 * 100;
            });
            BT_AUDIO.setCombatIntensity(inCombat);
          }

          /* ═══ LOW HP HEARTBEAT ═══
             v2.3.3462: the owner's heartbeat, on a clock of its own
             (game/ownSounds.js tickHeartbeat, BroTown's loop).  This was a
             frame-counted timer of two beep()s, silent since v2.3.1103. */

          /* Sword swing — check hits */
          /* Clear lock if target is dead */
          if (S.lockedTarget) {
            var lt = S.lockedTarget;
            if (lt.type === 'monster' && (!lt.ref.alive || lt.ref.curHp <= 0)) S.lockedTarget = null;else if (lt.type === 'npc' && !lt.ref.alive) S.lockedTarget = null;
          }
          /* v2.3.2243: the targeting perimeter -- refresh S._targetCands and
             drop a monster lock that left the hysteresis ring (targeting.js).
             Here, beside the dead-lock clear, because this is the one frame
             hook every lock reader already trusts. */
          try { updateTargeting(S); } catch (e) { /* a targeting fault must not stop the tick */ }
          /* Auto-attack: trigger swing/bow automatically */
          /* §4.5 Attack speed — base cooldown modified by amulet */
          var atkSpdAmulet = ((_S$rpg9 = S.rpg) === null || _S$rpg9 === void 0 || (_S$rpg9 = _S$rpg9._amuletBonus) === null || _S$rpg9 === void 0 ? void 0 : _S$rpg9.stat) === 'atkSpd' ? 1 + S.rpg._amuletBonus.value / 100 : 1.0;
          /* v2.3.1134: Tempo channel multiplies the cooldown AFTER the amulet
             (both sources stack; the 200ms floor still backstops).  The server's
             per-monster cadence floor assumes Tempo's -20% cap. */
          var effectiveSwingCd = Math.max(200, Math.floor(SWING_COOLDOWN * swingCooldownMult(S.rpg) * weaponSwingMult(S.rpg && S.rpg.activeSlot) / atkSpdAmulet));   /* v2.3.2265: the bow's 25% */
          /* Staff fires slower than bow — add the 300 ms penalty to the
             cooldown gate instead of pushing swingTimer into the future,
             which made every `Date.now() - swingTimer` reader negative
             for 300 ms (caused the one-frame character flicker on
             magic cast since downstream render code assumed swingTimer
             is always in the past). */
          var _staffCdExtra = (S.rpg && S.rpg.activeSlot === 'staff') ? 300 : 0;
          if (_staffCdExtra) staffFeelCycle(S, effectiveSwingCd);   /* v2.3.4803: the full gather is this interval and its 300 (game/staffFeel.js) */
          /* v2.3.212: no weapon in active slot -> auto-attack disabled.
             Slot fallback to melee mirrors getActiveWeapon's default. */
          var _aSlot = (S.rpg && S.rpg.activeSlot) || 'melee';
          /* ═══ v2.3.4395: MANUAL COMBAT (`?manual=1`, game/manualCombat.js) ═══
             The loop says each frame how long this weapon's interval is --
             the number the held attack fired on, so a flick can never shoot
             sooner than a held shot did -- and a sword's, the interval its
             swing has always been held to (playerActions swingAttack's gate,
             which reads no amulet).  mcFrame also lets go of a shot nobody
             could take. */
          /* The owner's decision, 2026-11-10: "Keep the staff the old way (prior to
             any of these changes) where it keeps auto-attacking as long at the
             finger is held in whatever direction and you can steer the
             projectile.  For bow keep this new flick mechanism but make attack
             speed 25% faster (in terms of when the next shot can fire again)."
             So a STAFF is not manual here at all (_mcOn false: every line below
             is what it was), and a flicked BOW's interval is three quarters of
             the held bow's (mcBowInterval; never under the worker's own floor). */
          var _mcOn = manualOn() && _aSlot !== 'staff';
          var _mcDraws = _mcOn && _aSlot === 'ranged';
          if (_mcDraws) effectiveSwingCd = mcBowInterval(effectiveSwingCd);
          if (_mcOn) mcFrame(S, Date.now(), effectiveSwingCd + _staffCdExtra, Math.ceil(SWING_COOLDOWN * swingCooldownMult(S.rpg) * weaponSwingMult(_aSlot)));
          /* v2.3.4802: a DRAWN bow (game/bowFeel.js) looses the moment the thumb lifts, for its share
             of a full draw (the worker's drawgather.js): only its own small gap holds it.  mcFrame
             above still has the full draw (the flicked bow's interval), which the draw fills to */
          var _bfGap = _mcDraws ? bowFeelGapMs(S) : null;
          if (_bfGap != null) effectiveSwingCd = _bfGap;
          var _eqWpn = !S.rpg ? null
                     : _aSlot === 'ranged' ? S.rpg.rangedWeapon
                     : _aSlot === 'staff'  ? S.rpg.staffWeapon
                     :                       S.rpg.weapon;
          /* ═══ v2.3.2242: NO STICK, SO THE LOCK IS THE AIM ═══
             The right stick used to write S._aimAngle on every deflection and
             the renderer's facing ladder, the aim caret, the backpedal test
             and the shield all read it.  With the stick gone (the right
             control is a button now) nothing wrote it during a fight, so a
             player auto-attacking a slime to their left kept facing wherever
             they had last WALKED.  Written here, once per frame while the
             button is held and a target is locked, because this loop is the
             one place that already knows both facts; every reader is
             unchanged.  Unlocked, the old fallback (last aim, then facing)
             still applies, so a swing at air goes where the body points. */
          /* ═══ v2.3.2246: A HELD LOCK IS THE AIM, BUTTON OR NO BUTTON ═══
             Owner: "Every move you make is now relative to that target (just
             like the old targeting behavior when you tap on a monster to lock
             on target). ... Player movement (backwards, left, right) should
             revolve around the targeted monster so if you move backwards you
             should be doing a backwards jog (just like behavior of former
             controls moving down but angling up directionally with the right
             joystick)."

             The reference behaviour is exact: deflecting the old right stick
             wrote _aimAngle AND set autoAttack in the same handler
             (origin/main handleRJoyMove), so "aiming at the monster" and
             "attacking it" were one act -- which is why v2.3.2242 could gate
             this write on autoAttack and lose nothing.  With the lock doing
             the stick's job, the lock is what has to drive the aim, and it
             outlives the finger.  So: engaged means facing, and the whole
             facing ladder (entityRenderer aimAttackActive), the backpedal
             test (BroTown's movement step) and the shield angle read one
             fact.
             S._aiming stays gated on autoAttack DELIBERATELY.  On desktop the
             mousemove handler does `if (S.autoAttack || S._aiming) S._aimAngle
             = S._mouseAimAngle` (BroTown ~9187), so setting it here would let
             a hovering cursor overwrite the lock aim every frame -- the two
             writers would fight inside one frame and the winner would be
             whichever ran last.
             DERIVED, NOT STAMPED.  An earlier cut wrote the answer to
             S._lockAim for the renderer to read; the renderer and the
             movement step derive it from S.lockedTarget themselves instead,
             because this whole block sits inside `if (S.monsters && S.rpg)`
             and a flag that stops being refreshed is a flag that lies.  One
             fact, three readers, no lifetime. */
          var _lkRef = (S.lockedTarget && S.lockedTarget.ref) || null;
          var _lkMon = !!_lkRef && S.lockedTarget.type === 'monster';
          /* v2.3.2251: `_lkMon` was "there is a monster lock", which meant
             the player had asked for one.  Acquisition is automatic now, so
             the body would swivel to face whatever wandered into the
             perimeter while you were walking past.  engagedStance is the
             intent test; the AIM POINT below still comes from the bare lock,
             because that is the target either way. */
          if (_lkRef && (S.autoAttack || (_lkMon && bodyFacesLock(S)))) {
            var _lkPt = lockAimPoint(_lkRef);
            if (_lkPt) {
              S._aimAngle = Math.atan2(_lkPt.y - P.y, _lkPt.x - P.x);
              /* ═══ v2.3.2261: SAY WHERE THIS AIM CAME FROM ═══
                 This write happens on every frame a lock is held, and neither
                 _aimAngle nor _aiming has any writer that clears it -- so when
                 the lock ends, both survive as a lock-derived residue that the
                 fire chain cannot tell from a player's own aim.  That residue is
                 the owner's "shooting an invisible monster": measured at exactly
                 -1.571 rad with the lock already cleared and no monsters left in
                 the zone.  One word of provenance lets targeting drop the aim
                 with the lock that made it (see clearLockAim). */
              S._aimSrc = 'lock';
              if (S.autoAttack) S._aiming = true;
              S._facing = Math.abs(Math.cos(S._aimAngle)) > Math.abs(Math.sin(S._aimAngle))
                ? (Math.cos(S._aimAngle) > 0 ? 'right' : 'left')
                : (Math.sin(S._aimAngle) > 0 ? 'down' : 'up');
            }
          }
          /* v2.3.2246: ...and no auto-attack from behind a raised shield
             (owner: "you can both swing and block at the same time. That is
             not right").  THIS is the gate that matters for bow and staff --
             they are fired from this loop, not from the tap handler.

             ═══ v2.3.2248: ASKING TO ATTACK BREAKS THE HOLD ═══
             Owner: "the shield just stays up until you attack (thus breaking
             the shield hold)".  autoAttack is the player HOLDING the attack
             button, so it is a live request to attack and it now lowers the
             guard instead of being silently eaten by it.  Dropped before the
             gate is evaluated, so the shot goes out on this same tick and the
             two states still never coexist.

             Safe against a stuck finger: raiseShieldToggle clears autoAttack
             on the way up, so the flag can only be true again because the
             player pressed AFTER raising -- which is exactly the intent this
             is reading. */
          if (S.autoAttack && S._shieldUp) dropShield(S, 'attack');
          /* ═══ v2.3.2285: ARRIVING AT A MONSTER YOU PICKED STARTS THE FIGHT ═══
             Owner: "When you tap on a monster from a far distance with melee
             sword the character does not attack when they arrive at the
             monster."

             The melee swing had exactly ONE driver -- S.autoAttack, a thumb
             physically held on the attack control -- while every OTHER reader
             of "am I engaged" honoured a more generous test that a tap
             satisfies: the body turns to the monster and tracks it (just
             above), the walk becomes a target-relative backpedal, the reticle
             goes on, the dodge changes. So a tap made the character visibly
             commit, walk the whole way in, and then stand there. The owner's
             own directive is quoted in BroTown's press handler -- "your first
             tap immediately locks on and fires an attack" -- and the comment
             under it lists what one tap buys: the lock, the backwards jog, the
             shield facing. The swing was left off that list.

             AND IT READS S._engaged, NOT engagedStance. Measured
             (mp-tapswing): over a 730px walk the tap lock is stolen by
             anything 12% nearer once the 900ms pin lapses, and when the auto
             rule later re-points at the ORIGINAL monster it comes back with
             src 'auto' -- so engagedStance is false exactly when the player
             arrives, and gating on it would have been a no-op in the reported
             case. `_engaged` is the intent, and it survives the lock moving
             between monsters, which the nearest-target rule requires.

             MELEE ONLY (a bow tap-lock is the only lock that weapon gets, so
             this would auto-fire arrows). IN REACH ONLY, using the sweep's own
             geometry below, so the first swing is one that can land instead of
             whiffing at air every 600ms. NOT during an ability window, or an
             auto-engage swing would send an ordinary monster_damage for the
             same engagement the worker is already resolving -- the double-bill
             the sweep's own _abilFx guard exists to prevent. */
          var _engSwing = false;
          /* ...AND NOT WHILE A LUNGE IS IN FLIGHT. Caught by mp-ability and
             mp-dashhit within one run: the engage reach works out at ~99px for
             a slime (GS_OUTER_RADIUS 72 + the body radius), and the lunge flies
             THROUGH that band on its way to contact at 46px. An auto-swing
             fired mid-flight ends the dash where it stands -- measured, the
             dash stopped at 100px instead of closing, and mp-dashhit's "closed
             all 834px to contact" went with it. _abilitySwingUntil alone did
             not cover it; _bashDash is the flight itself. */
          if (!S.autoAttack && S._engaged && _aSlot === 'melee' && !S._shieldUp
              && !S._bashDash
              && !(S._abilitySwingUntil && Date.now() < S._abilitySwingUntil)) {
            var _eLt = S.lockedTarget && S.lockedTarget.type === 'monster' ? S.lockedTarget.ref : null;
            if (_eLt && _eLt.alive !== false && !(typeof _eLt.curHp === 'number' && _eLt.curHp <= 0)) {
              var _eArch = hitShapeOf(_eLt.archetype || _eLt.type);
              var _eX = (typeof _eLt.renderX === 'number') ? _eLt.renderX : _eLt.x;
              /* v2.3.2790: the body's centre offset and radius shrink with the
                 monster on a depth zone -- its sprite is drawn at depthK. */
              var _eFy = (typeof _eLt.renderY === 'number') ? _eLt.renderY : _eLt.y;
              var _eMk = bossSizeK(_eLt);   /* v2.3.3556: x a dungeon boss's size */
              var _eY = _eFy - monsterBodyOffsetY(_eArch) * _eMk;
              var _eD = Math.sqrt((_eX - P.x) * (_eX - P.x) + (_eY - P.y) * (_eY - P.y))
                - monsterMeleeHitRadius(_eArch) * _eMk;
              _engSwing = _eD <= GS_OUTER_RADIUS * meleeRangeMult(S.rpg); /* v2.3.2592: the engage test reaches as far as the swing does; v2.3.2790: x your depth */
            }
          }
          /* ═══ v2.3.2473: WHERE IS THE BOW ACTUALLY POINTING? ═══
             Owner (backlog §2.5): the bow fires only when the line of sight is
             ON a monster, and the sight stream stops at whatever it is pointed
             at instead of running its full reach through everything.

             RESOLVED HERE, ONCE A FRAME, AND PUBLISHED.  It is needed in two
             places -- the fire gate a few lines below, and the drawn line in
             effectsRenderer -- and those two must never disagree, because the
             whole value of the line is that it promises what the shot will do.
             The renderer therefore reads this answer rather than computing its
             own; it is also outside the cadence gate on purpose, since the line
             is drawn on frames no shot is due.

             Same origin and same ladder as the shot: the bow GRIP (v2.3.1979 --
             measured from the feet, the flight line comes out parallel to the
             line that hits and passes beside the target) and rangedAimAngle
             (combatHelpers, the one ladder).  Reach is the arrow's own plant
             cap, so the gate cannot open on something the arrow could never
             reach. */
          if (_aSlot === 'ranged' && S.rpg && _eqWpn && !isPlayerDead(S)) {
            /* v2.3.2543: the LIVE grip (player + published offset), which is the
               point the sight line is drawn from.  Reading the absolute
               `_bowGripX/Y` here is what made the gate test a ray from
               wherever the player stood when they last fired -- see
               bowGripPoint's note, and mp-bowgate for the 140px measurement. */
            var _bsG = bowGripPoint(S);
            var _bsX = _bsG ? _bsG.x : P.x;
            var _bsY = _bsG ? _bsG.y : P.y;
            var _bsAim = rangedAimAngle(S, _bsX, _bsY);
            var _bsA = _bsAim.ang;
            /* v2.3.2845: a locked shot is aimed at the torso, and its target's hit
               circle is centred there (projectiles _projCentreLift) -- so is the gate's */
            var _bsAimAt = (_bsAim.src === 'lock' && S.lockedTarget && S.lockedTarget.ref) ? S.lockedTarget.ref.id : null;
            var _bsHit = null;
            /* ═══ v2.3.3489: AS FAR AS THE ARROW FLIES, NOT THE BOW'S RANGE ═══
               An arrow comes down short of the screen's edge (arrowEdge.js), so
               a monster or a player past that point is out of this shot: with
               only the 675 px range here, one off the screen to your side, on
               the line, opened the gate and every arrow came down at the edge,
               short of it.  `_bsRoom` is the flight left from the grip, and
               arrowSureReachPast how far past it the arrow's head is always
               tested.  The props were already held to it (`ground.len`). */
            var _bsRange = bowReachPx(S.rpg);   /* v2.3.6986: the reach THIS worker flies (caps.shortRanged: 300 px) */
            var _bsRoom = _viewEdgeDist(S, _bsX, _bsY, _bsA);
            /* v2.3.3528: the length and the ground the gate tests, named once
               for the No man's land ask below */
            var _bsLen = Math.min(_bsRange, _bsRoom + arrowSureReachPast(bowRangeMult(S.rpg) || 1));
            var _bsGround = { x: P.x, y: P.y + shotGroundDy(S), len: _bsRoom };
            try {
              /* v2.3.3206: + `ground`, your boots, so a prop on the line -- a
                 building, a tree, a barrel -- opens the gate and ends the line
                 where the arrow will stop (firstSightHit's prop note) */
              _bsHit = firstSightHit(S, _bsX, _bsY, _bsA,
                _bsLen, { isStaff: false, isSpecial: false, aimAt: _bsAimAt,
                  ground: _bsGround });   /* v2.3.2790: the sight line ends where the (depth-scaled) arrow does */
            } catch (e) { _bsHit = null; }
            S._bowSight = { ang: _bsA, d: _bsHit ? _bsHit.dist : null,
              id: _bsHit ? _bsHit.id : null, at: Date.now(),
              ox: _bsX, oy: _bsY,
              /* v2.3.3206: a low thing it is aimed at (nothing else on the
                 line), the one low thing its arrow will not fly over */
              lp: shotLowAim(_bsHit),
              /* v2.3.3489: where an arrow on this line comes down -- the
                 bow's range or the screen's edge, the nearer -- which the
                 aiming line is drawn to when nothing is on it */
              reach: Math.min(_bsRange, _bsRoom) };
            /* ═══ v2.3.3528: AN EMPTY LINE ON A PLAYER YOU HAVE NOT CHOSEN ASKS ═══
               The owner: the one being attacked "can't attack back unless they
               lock on target ... Apply that there too.  But keep ... needing to
               confirm the "attack" button that pops up in the window first".
               The bow looses only at something, and in No man's land a player
               you have not chosen is nothing to it, so a bow held at the one
               who attacked you just waited -- no arrow crossed them, so no
               window asked, as a swing or a bolt at them does.  While you hold
               the attack, or a special waits for its line, an empty line asks
               about the first such player on it (projectiles.js nmlSightAsk);
               nothing is fired at them until you choose Attack. */
            if (!_bsHit && (S.autoAttack || (S._bowSpecialQueued && Date.now() - S._bowSpecialQueued < BOW_SPECIAL_QUEUE_MS))) {
              try { nmlSightAsk(S, _bsX, _bsY, _bsA, _bsLen, _bsGround); } catch (_nsa) { /* asking is never worth a frame */ }
            }
          } else if (S._bowSight) {
            S._bowSight = null;
          }
          /* ═══ v2.3.2465: HOLD THE FIRST SHOT UNTIL THE GESTURE IS LEGIBLE ═══
             Owner, on a magic special: "When I swipe my finger the normal
             attack (default) is leading."  The special is a FLICK and a flick
             is only classified on touchend (BroTown rE/bE), while this loop
             fires the moment handleRBtnPress sets autoAttack -- so the
             ordinary shot left before the game could know the press was a
             special, and the screenshot shows a white bolt out in front of the
             three orbs.  v2.3.2464 spent the swing clock inside
             specialAttack(), which correctly stops the shot AFTER the special
             and cannot touch the one already gone.
             So the FIRST shot of a press waits out the flick window
             (_atkPressAt, stamped at the top of handleRBtnPress and cleared on
             release, so a tap pays nothing).  ATK_PRESS_GRACE_MS is the whole
             cost of this and is deliberately one named number: the gesture's
             own ceiling is 400-500ms, but a thumb flick is far quicker than
             its ceiling, and every ms here is latency on a held attack.  Raise
             it if a flick still leads; lower it if the hold feels sticky. */
          var _flickWait = S._atkPressAt && (Date.now() - S._atkPressAt) < ATK_PRESS_GRACE_MS;
          /* v2.3.3105: and with no job on the right side, the first swing waits
             to see whether the press is a tap -- a jump (game/tapJump.js) */
          if (S._atkHoldUntil && Date.now() < S._atkHoldUntil) _flickWait = true;
          /* v2.3.3003: and not while you swim -- only your head is out of
             the water (game/wheelSwim.js; BroTown lets go of a held attack).
             v2.3.3014: nor dazed (game/elemHits.js): this loop fires the
             bow's and the staff's shots itself, past swingAttack's gate */
          /* ═══ v2.3.3712: ...AND A TAP ON THE RIGHT STICK ASKS FOR ONE ═══
             A tap with no job there attacks once, the way you face
             (game/tapJump.js requestTapAttack): taken here like a held thumb,
             through every gate below, and marked done by what leaves. */
          var _tapAtkNow = tapAttackWaiting(S, Date.now());
          /* ═══ v2.3.4395: MANUAL COMBAT -- THE LOOP FIRES ONLY WHAT A HAND ASKED FOR ═══
             With `?manual=1` a held thumb fires nothing by itself (it still
             aims, and steers a staff's bolt):
               a bow              one shot for each FLICK (mcFireWaiting: the
                                  lift asked, this frame takes it), through
                                  every refusal below and no sooner than the
                                  weapon's own interval -- a flick a moment
                                  early waits here for it;
               a sword            never from here: its stroke goes to
                                  swingAttack (BroTown mcMeleeSwipe); the
                                  engagement's own swing (_engSwing, no button
                                  held) is off, as is the tap channel;
               a staff            as without the switch: it fires while held.
             Without the switch the line is exactly what it was. */
          var _mcFire = _mcDraws && mcFireWaiting(S, Date.now());
          var _wantAtk = _mcOn ? _mcFire : (S.autoAttack || _engSwing || _tapAtkNow);
          /* ═══ v2.3.4803: THE STAFF'S FEEL -- A BOLT FOR EACH LIFT ═══
             With it (game/staffFeel.js: the game's own combat, a staff, the
             worker's caps.staffGather, `?stafffeel` not 0) a held thumb
             GATHERS and fires nothing: the lift asks for one bolt, taken here
             through every refusal below, no sooner than STAFF_FEEL.GAP_MS
             after the last (its damage is its share of a full gather: the
             worker's).  null: the held staff, exactly as before. */
          var _sfFire = staffFireWaiting(S, Date.now());
          if (_sfFire !== null) _wantAtk = _sfFire;
          /* v2.3.6080 (TRAPS §293, card V7): and the tap's two the held start
             lacked, in the tap's order (playerActions swingAttack): not while
             a life skill's pose plays (S._extraction) and not on the vines
             (climbRefused, swimRefused's other half).  A held attack swung or
             shot through both.  Silent, like the daze test: the press says why. */
          /* v2.3.7201 (card ARW PR 2): a bow with no arrows does not draw or shoot; it says so once and plucks dry (game/arrows.js) */
          if (_wantAtk && _aSlot === 'ranged' && arrowsDryShot(S, Date.now(), arrowsFx(S))) _wantAtk = false;
          if (_wantAtk && (_mcOn || !_flickWait) && !S._shieldUp && !S._extraction && !climbRefused(S) && !isWheelSwimming(S) && !isDazed(S, Date.now()) && !jumpAirborne(S) /* v2.3.3017: a held attack waits for the landing */ && S.rpg && _eqWpn && Date.now() - S.swingTimer >= (_sfFire !== null ? STAFF_FEEL.GAP_MS : effectiveSwingCd + _staffCdExtra)) {
            /* Loot pickup freeze suppresses auto-swing — keeps the
               0.5s pickup animation clean instead of mid-swing. */
            var _lootSwingBlock = S._lootFreezeUntil && Date.now() < S._lootFreezeUntil;
            /* v2.3.1473: ...and the auto-attack loop stops on death, the
               path that actually kept firing during the skeleton anim. */
            /* v2.3.4387: nor while a parry has you staggered: the press asks
               (playerActions staggerRefused), the held loop never did, so a
               staggered holder kept swinging and shooting, each sent and
               refused by the worker (VB-1 G1-4).  Silent, like the daze test
               above: the press already says why. */
            if (!_lootSwingBlock && !isPlayerDead(S) && !(S._playerStunUntil && Date.now() < S._playerStunUntil) && !isStaggered(S, Date.now())) {
              var _S$rpg0, _S$rpg1;
              if (((_S$rpg0 = S.rpg) === null || _S$rpg0 === void 0 ? void 0 : _S$rpg0.activeSlot) === 'ranged' || ((_S$rpg1 = S.rpg) === null || _S$rpg1 === void 0 ? void 0 : _S$rpg1.activeSlot) === 'staff') {
                var _S$rpg10;
                var isStaff = ((_S$rpg10 = S.rpg) === null || _S$rpg10 === void 0 ? void 0 : _S$rpg10.activeSlot) === 'staff';
                /* v2.3.1979: a bow arrow leaves from the GRIP, so the shot is
                   measured from the grip.  Measured from the player's feet (as
                   it was), the arrow's flight line came out PARALLEL to the
                   line that hits, passing 9-32px to the side of a 27px slime
                   -- the owner's "flew beside it without damaging it".
                   Staff bolts have no grip offset (fromGrip is false and they
                   start at dist 14 from the player), so they keep the player
                   origin. */
                /* v2.3.2543: the same live grip the GATE just tested from.  These
                   two must not differ by so much as a pixel: the gate's whole
                   promise is that a shot it lets go is a shot that connects, and
                   it cannot promise that about a ray cast from somewhere else.
                   (Under a lock rangedAimAngle's angle depends on this origin,
                   so a stale point bent the shot as well as the test.) */
                var _shotG = !isStaff ? bowGripPoint(S) : null;
                var _shotX = _shotG ? _shotG.x : P.x;
                var _shotY = _shotG ? _shotG.y : P.y;
                var arrAngle;
                /* v2.3.1111: aim at the BODY CENTRE, not the feet -- the
                   projectile hit-test uses the body-centre Y, and a
                   feet-aimed shot rode below the hit circle for the tall
                   archetypes (fodder gap 40 > arrow radius 26; mummy/
                   skeleton 48 > 40) -- locked bow shots systematically
                   missed while wider staff bolts mostly connected.
                   v2.3.1979: ...and at the RENDERED position the hit-test
                   uses, so the shot does not lead a walking monster's hitbox.
                   v2.3.6702: the point this note sat over was read by nothing;
                   its unused name is deleted (card TD PR 3). */
                /* ═══ v2.3.2260: THE SHOT GOES WHERE THE BODY IS POINTING ═══
                   Owner: "Right now the flight path behavior of the bow and
                   magic are both broken.  The line of site is stuck in a
                   straight path either vertically or horizontally" -- clarified
                   as the FLIGHT PATH, not the (correctly invisible) sight beam.

                   This chain's last branch was `S._facing` quantised to four
                   angles, and four is exactly what the owner was describing.
                   FOUR separate mechanisms all arrive here, which is why it
                   reads as "always broken" rather than "broken sometimes":

                     1. THE AUTO-LOCK THAT USED TO SUPPLY THE ANGLE IS GONE.
                        Until v2.3.2258 a bow player inside 220px auto-acquired
                        a lock and the block above wrote _aimAngle toward it
                        every frame, so branch one carried every shot.  Gating
                        auto-targeting to melee (the owner's own rule: "you must
                        tap on the monster") made UNLOCKED the normal state for
                        ranged without giving the press-only path a substitute.
                     2. A PRESS-AND-HOLD NEVER WRITES AN AIM.  rS does not call
                        rJoyAim -- only rM does, past an 8px dead zone -- so
                        holding to auto-attack without sweeping leaves _aiming
                        false.
                     3. THE DISC SWALLOWS THE THUMB.  v2.3.2258 forced the
                        contextual button permanently live for ranged, and the
                        button's handlers do not steer.
                     4. AND `_facing` IS THE WALK DIRECTION, recomputed from
                        velocity every frame (visualSystems.js).  So the arrow
                        tracked the MOVEMENT stick: standing still it repeated
                        the last walk cardinal, walking it followed the left
                        thumb.  That is the "stuck on an axis" the owner sees.

                   The fix is at the one point all four converge, and it is not
                   a new invention -- it is the ladder the RENDERER already uses
                   to point the body (entityRenderer: `_aimAngle != null ?
                   _aimAngle : _facingAngle`).  The character has been visibly
                   aiming one way while the arrow left on another, which is the
                   same defect seen from the front.  `_facingAngle` is the
                   smoothed CONTINUOUS heading that sits beside the quantised
                   `_facing`, so the fallback stops being one of four angles.

                   The stale-aim branch is deliberate: handleRBtnRelease clears
                   `_aiming` but leaves `_aimAngle`, so an aim you set a moment
                   ago is still the last direction you asked for, and it is
                   already what the body is drawn pointing at.  Refusing to
                   shoot along it while drawing the character aiming down it is
                   the disagreement being closed.

                   ═══ v2.3.2261: AND THE RESIDUE UNDERNEATH IT ═══
                   Clearing the ghost LOCK (targeting.js lockRefPresent) was only
                   the first layer.  monsterCombat writes S._aimAngle toward a
                   held lock on EVERY FRAME, and nothing in the client ever
                   writes that field back to null -- so once a lock has existed,
                   _aimAngle holds a lock-derived angle for the rest of the
                   session.  With the ghost lock gone the chain fell straight
                   onto that residue and kept shooting at the same empty ground:
                   measured at exactly -1.571 rad with `lock: null` and no
                   monsters in the zone.

                   So the "aim you last set" branch reads _lastAimAngle, which is
                   written in ONE place -- rJoyAim, the player's own stick -- and
                   is therefore the only field in the game that actually means
                   "the direction the player asked for".  _aimAngle is still
                   preferred while _aiming is live, because that is a thumb
                   steering right now; it is the STALE read of it that was wrong,
                   not the fresh one. */
                /* v2.3.2307: the five branches that used to be written out here
                   are now rangedAimAngle (combatHelpers).
                   v2.3.2317: the HUD aim arrow it was extracted for is GONE
                   (owner: "remove the arrow pointing idea on the right
                   joystick"), so the second reader has gone with it -- but the
                   extraction STAYS. It is the aim ladder written down once
                   instead of inline, which is what v2.3.2254-2262 cost five
                   versions to learn, and inlining it again to undo a HUD
                   change would put the same trap back for the next feature
                   that needs to know where a shot is going.
                   Behaviour is unchanged: same order, same origin. */
                arrAngle = rangedAimAngle(S, _shotX, _shotY).ang;
                /* ═══ v2.3.2473: THE BOW ONLY LOOSES WHEN THE LINE IS ON SOMETHING ═══
                   Owner (backlog §2.5).  `S._bowSight` was resolved a few
                   hundred lines above, before the cadence gate, from the same
                   grip and the same aim ladder this shot uses.

                   NOT STAMPING `swingTimer` IS THE WHOLE MECHANISM, and it is
                   why this reads as "the bow waits" rather than "the bow
                   refuses".  The cooldown clock runs from the last shot that
                   actually LEFT, so a player holding the attack while sweeping
                   past a monster fires the instant the line touches him --
                   there is no extra beat to wait out, and no rhythm to learn.
                   Stamping it here would have turned every off-target frame
                   into a spent cadence and made the bow fire on a metronome
                   whether or not it could hit.

                   A PRESSED SPECIAL IS QUEUED, not thrown away.  playerActions'
                   specialAttack sets `_bowSpecialQueued` instead of firing when
                   the line is empty (it spends no mana and starts no cooldown
                   doing so), and this is where it is consumed: the first frame
                   the line lands on something, the special goes out INSTEAD of
                   the ordinary arrow.  It has to be instead: specialAttack
                   spends the swing clock itself (v2.3.2464), and letting both
                   go on one frame is the bundled-shot bug that fix was written
                   for.  The queue expires so a request made a fight ago cannot
                   fire at a monster the player never meant.

                   STAFF IS UNTOUCHED -- it is not in this branch's scope (the
                   gate below is `!isStaff`), its bolts splash and home, and no
                   part of the owner's ask is about magic. */
                var _mayLoose = true;
                if (!isStaff) {
                  var _sightOn = !!(S._bowSight && S._bowSight.d != null);
                  if (S._bowSpecialQueued
                      && Date.now() - S._bowSpecialQueued >= BOW_SPECIAL_QUEUE_MS) {
                    S._bowSpecialQueued = 0;   /* the request went stale */
                  }
                  if (_sightOn && S._bowSpecialQueued) {
                    S._bowSpecialQueued = 0;
                    _mayLoose = false;         /* the special IS this beat's shot */
                    try { specialAttack(S); } catch (e) { /* refusals float their own popup */ }
                  } else if (!_sightOn && !_mcFire) {
                    /* v2.3.4395: ...but a FLICK is an arrow, on a line or not: the hand asked
                       for this one shot, and "I flicked and nothing happened" is worse than
                       a miss (the held bow waited for its line; a flick cannot) */
                    _mayLoose = freeArrowGo(S, _tapAtkNow);   /* no line, no arrow, and no spent cadence; v2.3.6547: but in the two buttons Attack's press with nothing sighted is an arrow the way you face (game/freeAttack.js; card CT item 8); v2.3.6651: and the held combat's right stick, a bow dragged and held, an arrow along the thumb (freeAttack.js heldAimLoose; card PAD) */
                  }
                  /* v2.3.3712: a tap's one attack is had either way -- the
                     special that went, or a line on nothing (the bow looses
                     only at something, a press of the disc no differently) */
                  if (_tapAtkNow && !_mayLoose) tapAttackDone(S, Date.now(), _sightOn ? 'special' : 'empty');
                }
                /* v2.3.4395: manual combat -- this frame took the flick's shot,
                   whatever comes of it; and a special ARMED by its button is
                   this attack: if specialAttack went (it stamps _lastSwipe)
                   or queued itself for the bow's next line, the ordinary
                   shot is not also made.  One it refused (its 1.5 s, no
                   mana: its own popup says) leaves the ordinary shot. */
                if (_mcFire) {
                  mcFireDone(S);
                  /* a bow's special needs a line (specialAttack would only queue it for a held
                     bow's next one, which a flick does not have): with none it stays ARMED,
                     and this flick is an ordinary arrow */
                  if ((isStaff || _sightOn) && mcTakeArmed(S)) {
                    var _mcSw = S._lastSwipe, _mcQ = S._bowSpecialQueued;
                    try { specialAttack(S); } catch (e) { /* refusals float their own popup */ }
                    if (S._lastSwipe !== _mcSw || (S._bowSpecialQueued && S._bowSpecialQueued !== _mcQ)) _mayLoose = false;
                  }
                }
                if (_mayLoose) {
                if (!S.arrows) S.arrows = [];
                /* v2.3.2731: ONE timestamp for the arrow and its broadcast, so
                   the 1-in-8 snap (data/arrowSnap.js) rolls the same on the
                   shooter's screen and every peer's. */
                var _shotTs = Date.now();
                /* ═══ v2.3.3206: OVER THE LOW THINGS, BAR THE ONE AIMED AT ═══
                   Owner: "I want arrows to fly over low things".  A shot flies
                   over a bench, a fence, a barrel, a bush (projectiles.js
                   shotSkip) unless that is what it is aimed at: the bow's sight
                   says so above (nothing else on its line); the staff has no
                   sight, so the same question is asked along its bolt's reach. */
                var _shotLp = !isStaff ? ((S._bowSight && S._bowSight.lp) || null)
                  : lowAimAlong(S, _shotX, _shotY, arrAngle, staffOrbLife(S.rpg) * 5,
                    P.x, P.y + shotGroundDy(S), { isStaff: true });   /* a bolt flies 5 px a tick for its life */
                /* ═══ v2.3.3501: ...AND WHAT IT IS FIRED AT, BOOTS TO FEET ═══
                   The target on the shot's line by the gate's own rule
                   (projectiles.js shotAimAt): its ground line then runs from
                   your boots to that target's feet (shotGround.js), and the
                   watchers' copies take it as `gf`.  The bow asks as its gate
                   did (its reach the nearer of the range and the screen's edge);
                   the staff along its bolt's reach, as `_shotLp` above. */
                var _shotLock = (S.lockedTarget && S.lockedTarget.ref && rangedAimAngle(S, _shotX, _shotY).src === 'lock') ? S.lockedTarget.ref.id : null;
                var _shotGd = { x: P.x, y: P.y + shotGroundDy(S) };
                var _shotGf = null;
                if (!isStaff) {
                  var _sgRoom = _viewEdgeDist(S, _shotX, _shotY, arrAngle);
                  _shotGd.len = _sgRoom;
                  _shotGf = shotAimAt(S, _shotX, _shotY, arrAngle,
                    Math.min(bowReachPx(S.rpg), _sgRoom + arrowSureReachPast(bowRangeMult(S.rpg) || 1)),   /* v2.3.6986: bowReachPx */
                    { isStaff: false, isSpecial: false, aimAt: _shotLock, ground: _shotGd });
                } else {
                  _shotGd.len = staffOrbLife(S.rpg) * 5;
                  _shotGf = shotAimAt(S, _shotX, _shotY, arrAngle, _shotGd.len, { isStaff: true, aimAt: _shotLock, ground: _shotGd });
                }
                /* v2.3.4803: the lift's gathered shot (its `ga`, its stage's speed, size and reach), or null */
                var _sfShot = (isStaff && _sfFire) ? staffFireTake(S, _shotTs, arrAngle) : null;
                S.arrows.push({
                  ang: arrAngle,
                  _sn: accShot(S, isStaff ? 'staff' : 'ranged') || undefined,   /* v2.3.4545: this basic shot's number (accuracy.js) */
                  _shotTs: _shotTs,
                  _lp: _shotLp || undefined,   /* v2.3.3206 */
                  _gf: _shotGf || undefined,   /* v2.3.3501: boots to its target's feet */
                  /* v2.3.937: bow shots nock at the teal grip and launch at the
                     (early) release -- start near the player and let projectiles.js
                     hold them at the grip until BOW_RELEASE_MS.  Staff bolts keep
                     the old immediate feet-origin (dist 14, no fromGrip). */
                  dist: isStaff ? 14 : 2,
                  fromGrip: !isStaff,
                  _gdy: shotGroundDy(S),   /* v2.3.3206: its ground is under your boots (projectiles.js _goy) */
                  /* v2.3.109: bow's 0.7x flat now lives inside
                     calcWeaponDmg as the 0.6x-0.8x range, so no
                     per-projectile multiplier is needed here. */
                  dmg: Math.round(pDmg),
                  brew: _brewK,   /* v2.3.3133: the brew folded into dmg, for a duel claim (fightFood.js pvpClaim) */
                  /* v2.3.1335 (owner): bow/staff range -25% — staff 90->68
                     ticks (450->340px at 5px/tick); bow 120->90 ticks (the
                     675px plant cap in projectiles.js governs the real reach).
                     v2.3.2387 (owner: "should be same as arrow"): the staff's
                     68 becomes STAFF_LIFE (135 = 675px at 5px/tick), the
                     arrow's own cap.  340px could not reach the screen corner
                     (573px on a 390x844 phone) -- see the derivation on
                     STAFF_RANGE_PX in gameSystems.js.  The bow's 90 is
                     untouched: its reach is governed by the plant cap, not by
                     life (v2.3.2473: 90 x 24 = 2160, further past 675 than the
                     90 x 8 = 720 this note was written for). */
                  /* v2.3.2592: × the Magic lane's RANGE stat (staffOrbLife). */
                  life: staffShotLife(isStaff ? Math.round(staffOrbLife(S.rpg)) : 90, _sfShot),   /* v2.3.2790: an orb's range is its life; v2.3.4803: at its stage's speed (v2.3.4862: the old map's depth is gone) */
                  maxLife: staffShotLife(isStaff ? Math.round(staffOrbLife(S.rpg)) : 90, _sfShot),
                  /* v2.3.4803: a gathered bolt -- a spark quick, a sphere heavy and slow, drawn its stage's size */
                  speedPx: _sfShot ? _sfShot.speedPx : undefined,
                  _gs: _sfShot ? _sfShot.stage : undefined,
                  _gk: _sfShot ? _sfShot.sizeK : undefined,
                  hitIds: new Set(),
                  isStaff: isStaff,
                  /* v2.3.1135: Piercing/Longshot channels — finite pierce
                     budget (extra targets past the first) + speed/flight
                     multiplier.  Staff bolts have their own AoE identity
                     (Detonation) and take neither. */
                  pierceLeft: isStaff ? undefined : (bowPierceCount(S.rpg) || undefined),
                  pierce: !isStaff && bowPierceCount(S.rpg) > 0,
                  _rangeMult: isStaff ? 1 : bowRangeMult(S.rpg)   /* v2.3.4862: was x depthK (v2.3.2790), gone with the old map's dunes */
                });
                /* Broadcast projectile to other players */
                /* v2.3.5187: through the action door (actions.js); v2.3.5905: a bow's at its release against caps.bowPath (projectiles.js relayShot) */
                relayShot(S, isStaff, {
                  id: S.myId, x: Math.round(P.x), y: Math.round(P.y), ang: arrAngle, isStaff: isStaff, ts: _shotTs,
                  /* v2.3.2919: the shot's ELEMENT.  Your own arrow is tipped in
                     your weapon's element colour and your bolt glows in it
                     (effectsRenderer elemColor, staffCastFx rampFor); a watcher
                     had no element to use, so they drew every peer's arrow tan
                     and every bolt the no-element lavender.  Additive: an older
                     client ignores it. */
                  el: ((getActiveWeapon(S.rpg) || {}).element1) || undefined,
                  /* v2.3.4802: a drawn bow's DRAW, whole ms (game/bowFeel.js; the worker bounds it and
                     counts its share: drawgather.js).  Only against caps.bowDraw; absent, today's arrow */
                  dr: bowFeelWire(S, isStaff),
                  /* v2.3.3206: the low thing it is aimed at, so it stops there on
                     every screen and flies over the rest (visualSystems.js).
                     Additive: an older client ignores it. */
                  lp: _shotLp ? [Math.round(_shotLp.x), Math.round(_shotLp.y)] : undefined,
                  /* v2.3.3501: what it is fired at -- its circle and its feet --
                     so it meets the same props on every screen
                     (visualSystems.js).  Additive: an older client ignores it. */
                  gf: shotAimWire(_shotGf),
                  /* v2.3.2592: the RANGE stat lengthens the flight, so the peer
                     mirror needs the life too or a remote orb dies at 675 px
                     while it flew 1012 on the caster's screen (the v2.3.2387
                     lesson).  Additive: an old client ignores it. */
                  life: staffShotLife(Math.round(isStaff ? staffOrbLife(S.rpg) : 90 * (bowRangeMult(S.rpg) || 1)), _sfShot),   /* v2.3.2790: the orb's range is its life; v2.3.4803: at its stage's speed (v2.3.4862: the old map's depth is gone) */
                  /* v2.3.4803: the GATHER (drawGather.js: whole ms, thumb down to
                     lift; the worker bounds it and lands its share), and the
                     speed it flies at on every screen (peerShots.js reads it).
                     Only against a worker with caps.staffGather (staffFeelOn). */
                  ga: _sfShot ? _sfShot.ga : undefined,
                  speedPx: _sfShot ? _sfShot.speedPx : undefined,
                  /* v2.3.3266: the player you have locked, when this shot may
                     hit them (game/peerShots.js shotTargetId): on every screen
                     it leaves aimed at them and ends where it reaches them, a
                     bolt chasing them -- and `pc`, an arrow that pierces, flies
                     on through as yours does.  Additive: an older client
                     ignores both. */
                  tg: shotTargetId(S, (ZONES[S.currentZone] || {}).safe) || undefined,
                  pc: (!isStaff && bowPierceCount(S.rpg) > 0) ? 1 : undefined,
                });
                S.swingTimer = Date.now(); /* Staff cooldown penalty applied at the gate above, not here */
                if (_tapAtkNow) tapAttackDone(S, S.swingTimer, isStaff ? 'bolt' : 'arrow');   /* v2.3.3712 */
                if (isStaff) {
                  BT_AUDIO.play('magic-cast', { vol: 0.55 });
                  /* v2.3.2841: drive the staff cast (src/rendering/staffCastFx.js),
                     the same way the two lines below drive the bow's stand-in:
                     the release flash and staff kick key off the stamp and the
                     angle, and the crystal's charge fills against the cooldown
                     the gate above actually used (Tempo, the amulet and the
                     staff's +300 included), so it reads full on the frame the
                     next bolt can leave.  Cosmetic only; nothing reads these
                     for combat. */
                  S._staffCastAt = Date.now();
                  S._staffCastAng = arrAngle;
                  S._staffCadenceMs = effectiveSwingCd + _staffCdExtra;
                  if (_sfShot && _sfShot.stage === 2) S._staffCastBig = S._staffCastAt;   /* v2.3.4803: a sphere kicks the staff and flashes as the big bolt does */
                } else {
                  /* v2.3.925: drive the bow-shoot stand-in (entityRenderer reads
                     these to play the load/draw/release frames for the shot). */
                  S._bowShotAt = Date.now();
                  S._bowShotAng = arrAngle;
                  bowFeelLoosed(S, arrAngle);   /* v2.3.4802: a drawn bow's arrow leaves now -- the twang, the streak, the recoil */
                  /* v2.3.3343: the arrow's whoosh on the release frame
                     (entityRenderer BOW_RELEASE_MS, 110 ms), where the arrow
                     leaves the grip.  v2.3.3523: as the jump's rush of air
                     (data/eventSounds.js bowLoose, the owner's "should be
                     current 'jump' sound"), and no bow-pullback drawn first:
                     quickened to fit the quick draw, it was the "duck
                     squeak" the owner heard on every shot. */
                  cue('bowLoose');
                }
                }   /* v2.3.2473: end of `if (_mayLoose)` -- see the sight gate above */
              } else if (!S.isSwinging) {
                S.swingTimer = Date.now();
                S.isSwinging = true;
                S._specialAttack = false;
                clearSwingHitFlags(S); /* v2.3.1421: fresh dedup per swing */
                accShot(S, 'melee');   /* v2.3.4545: a basic swing is a shot (accuracy.js) */
                /* v2.3.1011: defer the player_swing broadcast until S._swingAng
                   is computed just below, so peers get the weapon + facing and
                   can render the full stand-in (not just a bare arc). */
                S._swingBcastPending = true;
                /* v2.3.1798: same rotation as the manual swing — one helper, so
                   the auto-attack and the tapped swing cannot drift apart.
                   v2.3.2450: played on the first tick after the swing starts,
                   like the tap path (see playerActions.swingAttack) — the
                   sweep below fires this flag as soon as it sees it. */
                S._swingSfxKey = meleeSwingSfx(S.rpg);
                S._swingSfxPending = true;
                if (_tapAtkNow) tapAttackDone(S, S.swingTimer, 'swing', S.swingTimer);   /* v2.3.3712 */
              }
            }
          }
          /* v2.3.1733: a STAMINA ABILITY borrows the swing animation and
             must NOT borrow the swing's damage.  Shield Bash and Whirlwind
             are resolved entirely server-side (src/game/abilities.js sets
             _abilitySwingUntil; the worker rolls the targets, damage, stun
             and knockback).  Letting this sweep run during that window
             would send an ORDINARY monster_damage for the same button
             press — the ability would quietly deal its damage twice, once
             authoritatively and once as a normal hit, and the anticheat
             would never blink because both hits are individually legal. */
          var _abilFx = S._abilitySwingUntil && Date.now() < S._abilitySwingUntil;
          if (S.isSwinging && !_abilFx && Date.now() - S.swingTimer < 400) {
            var baseAngle;
            if (S.lockedTarget && S.lockedTarget.ref) {
              var _lt2 = S.lockedTarget.ref;
              var tx = _lt2.x || _lt2.renderX || P.x;
              var ty = _lt2.y || _lt2.renderY || P.y;
              baseAngle = Math.atan2(ty - P.y, tx - P.x);
            } else if (S._aiming && S._aimAngle != null) {
              baseAngle = S._aimAngle;
            } else if (tapSwingAim(S) != null) {
              baseAngle = tapSwingAim(S);   /* v2.3.3712: the tap's swing, the way the body faces */
            } else {
              var swDir = S._facing || 'down';
              baseAngle = swDir === 'right' ? 0 : swDir === 'up' ? -Math.PI / 2 : swDir === 'left' ? Math.PI : Math.PI / 2;
            }
            /* v2.3.936: publish the swing angle so the renderer can pick the
               sword stand-in sheet by DOMINANT AXIS (the big sword covers a
               wide arc, so 3 sheets cover all angles): more-north -> north,
               more-south -> south, more-horizontal -> east/west. */
            S._swingAng = baseAngle;
            /* v2.3.1011: relay the swing once, with weapon type + angle, so
               other players render the full sword/greatsword stand-in facing
               the right way (Phase 1 of MP attack-animation parity). */
            if (S._swingBcastPending) {
              S._swingBcastPending = false;
              if (S.channel) {
                var _bcWpn = getActiveWeapon(S.rpg);
                /* v2.3.5187: through the action door (actions.js) */
                try { act('player_swing', {
                  id: S.myId, ts: Date.now(), wpn: (_bcWpn && _bcWpn.type) || 'sword', ang: baseAngle
                }); } catch (e) {}
              }
            }
            /* ═══ v2.3.1747: THE COMBO CHAIN IS GONE (owner: "I think I want
               you to remove the combo (the x1, x2, x3) from the game") ═══
               §5.9 built a per-target 0-3 counter off auto-attacks and hung
               four things on it: a +15% burst on specials, a status SPREAD at
               count 2, an extended status at count 3, and the x1/x2/x3 badge
               over your head.  All four are removed together — leaving the
               mechanic while hiding its readout would be worse than either
               keeping or dropping it, because the damage would still swing by
               15% for a reason the player can no longer see.
               `_swingHitTarget` stays: it is also what the collision code uses
               to mean "the monster this swipe actually landed on". */
            var _swingHitTarget = null;
            /* v2.3.222: sword special covers a full half-circle at 2x
               reach. Regular swing keeps the v2.3 SWING_RANGE / SWING_ARC. */
            /* v2.3.2592: × the Melee lane's RANGE stat (+50% at cap).  The
               renderer's reach ring and aim preview scale by the same
               meleeRangeMult, so what is drawn is what hits. */
            /* v2.3.2790: ...times your depth (zones.js depthK) -- on Wind Dunes'
               north edge the sword is drawn at 0.42 and now reaches 0.42. */
            var _mRm = meleeRangeMult(S.rpg);
            var _swingRange = (S._specialAttack ? SWING_RANGE * 2 : SWING_RANGE) * _mRm;
            var _swingArc   = S._specialAttack ? Math.PI         : SWING_ARC;
            /* v2.3.940: ALL melee swings are "wild" -- a small 360° core around
               the player (any angle) UNION a wide forward half-circle at a
               bigger reach.  Heavy/special -> full 360° spin at the outer reach.
               (v2.3.939 gated this to the 'greatsword' type, but the default /
               most-used melee weapon is type 'sword', so it never showed.  The
               swing path only runs for an equipped melee weapon anyway.) */
            var _actWpn = S.rpg && getActiveWeapon(S.rpg);
            var _wildSwing = !!(_actWpn && (_actWpn.type === 'sword' || _actWpn.type === 'greatsword'));
            var _gsInner = (S._specialAttack ? GS_INNER_RADIUS * 1.25 : GS_INNER_RADIUS) * _mRm;
            var _gsOuter = (S._specialAttack ? GS_OUTER_RADIUS * 1.5  : GS_OUTER_RADIUS) * _mRm;
            /* v2.3.1134: Cleave widens the normal forward arc (specials are
               already full-circle).  effectsRenderer adds the same bonus to
               the aim preview — keep them in lockstep. */
            var _gsArc   = S._specialAttack ? Math.PI * 2 : GS_FORWARD_ARC + cleaveArcBonus(S.rpg);
            var _maxRange = _wildSwing ? Math.max(_gsInner, _gsOuter) : _swingRange;
            /* ═══ v2.3.2200: CONTACT SYNC ("floaty" fix #1) ═══
               The angle/_swingAng/player_swing broadcast above still runs
               from frame 0 (peers must see the swing start immediately);
               only the HIT TEST below waits for the blade to visually
               reach the target — MELEE_CONTACT_MS into the 300ms swing.
               Dedup is untouched: _hitThisSwing clears per swing, and the
               fastest legal swing cadence (200ms) is longer than the
               contact delay, so no swing loses its window. */
            /* ═══ v2.3.2450: THE WHOOSH LEADS THE BLADE AGAIN ═══
               Owner: "the timing is off.  It plays the sound after the hit so
               it's delayed ... need just a whoosh and a hit sound synced upon
               contact."

               v2.3.2202 moved this to the CONTACT frame so the swing and the
               hit stacked, and that was the right fix for the wrong problem:
               with two percussive metallic samples, splitting them 120ms apart
               did sound like a gallop.  But a whoosh is the sound of the blade
               TRAVELLING -- its energy is at the start of the arc -- so
               starting one at the moment of contact puts its body after the
               impact you already watched.  That is the delay being reported;
               the sample was never late, it was started late.

               So it fires on the first tick after the swing begins, and the hit
               keeps the contact frame (MELEE_CONTACT_MS below).  Whoosh then
               thunk, which is the pairing the owner asked for and auditioned.

               Still through the PENDING flag rather than played at the press:
               raising the shield cancels the swing (v2.3.2246) and clears this
               flag, so a guard raised in the same frame still silences a whoosh
               that has not been heard yet. */
            if (S._swingSfxPending) {
              S._swingSfxPending = false;
              BT_AUDIO.swordSwing(S._swingSfxKey, { vol: 0.55 });
            }
            var _contactOpen = Date.now() - S.swingTimer >= MELEE_CONTACT_MS;
            /* ═══ v2.3.2730: THE BLADE MARKS THE PROP IT LANDS ON ═══
               Owner: "sword slash marks on the props (with debris)".  Once per
               swing, on the same contact frame the monster test waits for, and
               over the same fan (reach and arc) it tests: a prop in it takes a
               slash mark and throws chips (combatHelpers propSwingHit).
               Visual only -- the monster test below is untouched, so a swing
               that clips a rock still hits the slime beside it. */
            if (_contactOpen && S._propSwingAt !== S.swingTimer) {
              S._propSwingAt = S.swingTimer;
              propSwingHit(S, P.x, P.y, baseAngle, _maxRange, (_wildSwing ? _gsArc : _swingArc) / 2);
            }
            /* Hit monsters */
            S.monsters.forEach(function (m) {
              if (!_contactOpen) return; /* v2.3.2200: blade not at target yet */
              /* v2.3.2224: the snow pile is not a target that refuses the hit
                 -- it is not a target.  Sat beside !m.alive because it means
                 the same thing to a swing, and BEFORE _hitThisSwing so the
                 swing is not consumed either: the blade carries on to whoever
                 is standing behind him. */
              if (!m.alive || isIntangible(m) || m._hitThisSwing) return;
              /* Fodder slimes render as a 96 px sprite anchored at the
                 feet (m.y is feet-level).  Sprite frame bottom = m.y+8,
                 frame top = m.y-88, visual mid-frame = m.y-40.  The
                 -17 offset (v2.1.59 era) was tuned to a 50 px sprite;
                 -30 (v2.1.70) still missed the top; -50 (v2.1.71)
                 overshot.  -40 (v2.1.72, mid-frame) is the sweet spot
                 confirmed by user. */
              /* v2.3.1535: resolve reskins to the shape they render as.  A
                 Verdant Wilds slime arrives as 'mossSlime', matched none of
                 the cases below, and got _mHitY = m.y (the FEET) with _hitR
                 = 0 -- so you had to swing at its shadow, with none of the
                 slime's generous radius (owner: "the hitbox is at their
                 shadow").  See hitShapeOf. */
              var _archHit = hitShapeOf(m.archetype || m.type);
              /* v2.3.1822: hit-test the monster where it is DRAWN, not where
                 the logic says it is.  Three separate things were making the
                 owner's swings miss a snowman that the caret was plainly
                 touching, and all three are here:

                 (a) POSITION.  A server-driven monster is painted at
                     renderX/renderY, which trails m.x/m.y by ~4 frames of
                     motion, so the hitbox LED the sprite in the direction of
                     travel.  This is exactly the v2.3.1111 fix the projectile
                     path already got; the melee path never did, which is why
                     the misses were "inconsistent" — they depended on whether
                     the thing was walking.
                 (b) BODY CENTRE.  The offsets were a hand-written chain with
                     no snowman case, so it fell through to m.y = the FEET.
                     monsterBodyOffsetY is the shared table (snowman = 19) that
                     was created for precisely this drift.
                 (c) RADIUS.  Likewise no snowman case, falling through to
                     monsterProceduralRadius, which returns 0 for anything
                     sprite-backed — a point-sized hitbox on a 64px body.
                     See monsterMeleeHitRadius.

                 Together these make the swing land whenever the caret's arc
                 covers the drawn body, which is the owner's actual ask:
                 "if the aim carat is touching the monster during midswing it
                 counts as a hit". */
              var _hitX = (typeof m.renderX === 'number') ? m.renderX : m.x;
              var _hitBaseY = (typeof m.renderY === 'number') ? m.renderY : m.y;
              /* v2.3.2790: x the monster's depth -- a mummy drawn at 0.42 on
                 Wind Dunes' north edge is hit where its smaller body is. */
              /* v2.3.3556: ...and x a dungeon boss's size (gameSystems.js
                 bossSizeK): a huge boss is hit where its body is drawn */
              var _hitMk = bossSizeK(m);
              var _mHitY = _hitBaseY - monsterBodyOffsetY(_archHit) * _hitMk;
              var _hitR = monsterMeleeHitRadius(_archHit) * _hitMk;
              var mDist = Math.sqrt(Math.pow(_hitX - P.x, 2) + Math.pow(_mHitY - P.y, 2)) - _hitR;
              if (mDist > _maxRange) return;
              var mAngle = Math.atan2(_mHitY - P.y, _hitX - P.x);
              var angleDiff = mAngle - baseAngle;
              while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
              while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
              /* v2.3.1822: the arc test measured the angle to the monster's
                 CENTRE, so a wide body straddling the edge of the arc was a
                 miss even though half of it sat inside — the same
                 hitbox-narrower-than-the-art problem as the radius above, in
                 the other axis.  Widen the arc by the angle the body actually
                 subtends from where the player stands (asin(r/d), the exact
                 half-angle of a circle of radius r at distance d).  Clamped
                 to a quarter-turn so a monster standing ON you cannot open the
                 arc to a full circle and turn every swing into a spin. */
              var _centreDist = mDist + _hitR;   // undo the radius subtraction
              var _bodyHalfAng = (_centreDist > _hitR)
                ? Math.min(Math.PI / 4, Math.asin(_hitR / _centreDist)) : Math.PI / 4;
              /* v2.3.940: melee = 360° core OR forward half-circle.  (Heavy:
                 _gsArc = 2π, so the forward test is always true within _gsOuter
                 -> full spin.)  Non-melee fallback keeps the single cone. */
              var _inShape = _wildSwing
                ? (mDist <= _gsInner || (mDist <= _gsOuter && Math.abs(angleDiff) <= _gsArc / 2 + _bodyHalfAng))
                : (Math.abs(angleDiff) < _swingArc / 2 + _bodyHalfAng);
              if (_inShape) {
                var _ELEMENTS$collisionRe2;
                m._hitThisSwing = true;
                if (!_swingHitTarget) _swingHitTarget = m;
                var isCrit = Math.random() < critChance;
                var specialMult = S._specialAttack ? specialAtkMultFor(_activeWpn.type, _R6) : 1; /* v2.3.1397: melee special 3x (owner); v2.3.2592: × the SPECIAL stat */

                /* §9 — Apply element status on hit */
                /* v2.3.3513: a special carries the SECOND gem when there is
                   one, else the first -- as the worker reads it
                   (weapongem.js weaponHitElement).  `element2` alone left a
                   one-gem weapon's special with no element here while the
                   worker applied the first. */
                var hitElement = S._specialAttack ? (_activeWpn.element2 || _activeWpn.element1) : _activeWpn.element1;
                if (hitElement) {
                  var _ELEMENTS$hitElement;
                  var statusId = (_ELEMENTS$hitElement = ELEMENTS[hitElement]) === null || _ELEMENTS$hitElement === void 0 ? void 0 : _ELEMENTS$hitElement.status;
                  if (statusId) {
                    var _m$statuses;
                    var wasNew = !((_m$statuses = m.statuses) !== null && _m$statuses !== void 0 && _m$statuses[statusId]);
                    applyStatus(m, statusId, S.player, Date.now());
                    /* §12.2 cert — first elemental status applied. */
                    masteryEarnCert('first-status');
                    var elemDef = ELEMENTS[hitElement];
                    /* §Stage 2: "Brief bright pop on first application. Then ambient." */
                    if (wasNew) {
                      /* Flash ring at point of contact */
                      for (var ep = 0; ep < 8; ep++) {
                        S.hitParticles.push({
                          x: m.x + (Math.random() - 0.5) * 4,
                          y: m.y + (Math.random() - 0.5) * 4,
                          vx: (Math.random() - 0.5) * 4,
                          vy: (Math.random() - 0.5) * 4 - 1,
                          life: 0.5,
                          color: elemDef.color,
                          size: 1.5 + Math.random() * 2
                        });
                      }
                      /* Soft characteristic sound per element */
                      var pitches = {
                        flame: 350,
                        frost: 800,
                        water: 500,
                        venom: 280,
                        storm: 900,
                        stone: 200,
                        wind: 650,
                        dark: 120,
                        light: 1000
                      };
                      BT_AUDIO.beep(pitches[hitElement] || 400, 0.04, 0.06, 'sine');
                    }
                    /* §10.2 Effectiveness indicator — green/red arrow on hit */
                    /* ═══ v2.3.3518: "UP" IS THE WORKER'S, AND "DN" IS GONE ═══
                       The owner's decision 14 (docs/GEM-PLAN.md): a gem that
                       beats the monster's element hits 25% harder, and there
                       is no penalty the other way.  Against a worker that does
                       it (caps.elemup) the "UP" comes with the worker's own
                       number, off its monster_hit `up` (gameEvents.js), so
                       none is guessed here; an older worker still gets the old
                       guess.  "DN" said a weak matchup hit softer, which no
                       hit ever has: never shown now. */
                    if (m.element && !(S._serverCaps && S._serverCaps.elemup)) {
                      var eff = getEffectiveness(hitElement, m.element);
                      if (eff > 1.0) {
                        pushDmgPopup(S, m.x + 12, m.y - 10, 'UP', '#3dd497');
                        if (!_R6._questFlags) _R6._questFlags = {};
                        _R6._questFlags.usedEffectiveness = true;
                      }
                    }
                  }
                }

                /* §10.3 — Check for collision (two different elements on target) */
                var collisionResult = null;
                if (hitElement) {
                  collisionResult = resolveCollision(m, hitElement, S.player, _R6, Date.now());
                }
                /* v2.3.234 (Phase 4): special-attack damage scales with
                   Mind instead of the weapon stat.  Normal swings still
                   use pDmg (Power-based for melee).  Variance is rolled
                   per-hit so different monsters in a sweep can take
                   slightly different damage. */
                var _specBase = S._specialAttack ? calcSpecialDmg(_activeWpn.type, _R6, _activeWpn.tierMult, _activeWpn) * (_brewK || 1) : pDmg;   /* v2.3.3133: x the brew, as pDmg and the worker's special roll carry it */
                /* v2.3.1747: the `* _comboBurst` term (1.15 at combo 1+) is gone
                   with the chain.  The SERVER's cap is deliberately untouched:
                   its `comboBoost = 5` (combat.js _maxDmgForAttacker) is a
                   single headroom term covering "combo + status amplifier +
                   amulet elemDmg + lunge", so shrinking it for this would
                   clamp legitimate hits from the other three. */
                /* ═══ v2.3.2213: THE ANCHOR BELONGS HERE TOO ═══
                   Owner, on the preview: "the damage was not double the top
                   of the range."  It wasn't, and this line is why: v2.3.2212
                   anchored the SERVER's roll and the DPS readout, and left
                   the number the player actually watches -- this local
                   prediction, which is what paints the popup on your own
                   swing -- multiplying the roll exactly as before.  So the
                   server was paying the anchored damage while the screen
                   showed the old figure.

                   Mirrors combat.js _critAnchor term for term: the floor is
                   2x the top of THIS weapon's displayed range, the flat rides
                   on top of it, and the special multiplier applies after --
                   the same order the server uses. */
                var _rangeTop = 0;
                if (isCrit) {
                  /* v2.3.2520: calcCOMBATDmgRange, not calcDisplayDmgRange.
                     This anchor is GAMEPLAY -- it mirrors combat.js
                     _critAnchor so the local prediction matches the damage
                     the worker actually pays -- and the display scale that
                     shipped in v2.3.2520 divides the DISPLAY range by 5.
                     Reading the display half here would floor every
                     predicted crit at a fifth of the server's floor, i.e.
                     the exact prediction/authority divergence v2.3.2213
                     was written to close.  The raw half is the old function
                     under its new name, unchanged. */
                  var _rng = calcCombatDmgRange(_R6, _activeWpn);
                  _rangeTop = (_rng && _rng.max) || 0;
                }
                /* v2.3.2218: the SPECIAL multiplier goes in BEFORE the crit,
                   because that is the order combat.js uses — it does
                   `base *= 3` and only then anchors, so the anchor floors
                   the already-tripled number and is NOT itself tripled.
                   Applying it afterwards (as this did) multiplied the FLOOR
                   too: a special crit whose ordinary crit fell under the
                   anchor predicted 2 x rangeTop x 3 where the server paid
                   max(base x 3 x critMult, 2 x rangeTop) — around 60% high
                   on exactly the biggest, most-watched hit in the game.
                   Safe to reorder: under prog3 calcSpecialDmg and
                   calcWeaponDmg share prog3DmgTerm, so _specBase is the
                   server's pre-special base term for term. */
                var _base = _specBase * specialMult;
                var _critBase = isCrit
                  ? Math.max(_base * critMult, _rangeTop * CRIT_ANCHOR_MULT) + critFlat
                  : _base;
                var dmg = Math.round(_critBase);
                /* Boss invulnerability — can only be damaged during recovery
                   phase.  v2.3.2224: the burrow never reaches here (skipped
                   above), so this popup stays what it always was: a BOSS
                   cue, where the message is the mechanic. */
                if (m._invulnerable) {
                  pushDmgPopup(S, m.x, m.y - 20, 'IMMUNE', '#888');
                  BT_AUDIO.beep(200, 0.03, 0.04, 'square');
                  return;
                }
                /* v2.3.254: level-difference scaling removed -- monsters
                   always take full weapon damage, matching the v2.3.109
                   WYSIWYG decision for variant incomingDmgScalar.  The
                   "block N" subText below relied on _mitigated and is
                   gone too -- it was firing on every higher-level slime
                   hit and reading as a defensive block from the slime. */
                /* Server-authoritative zones: HP only flows from server
                   monster_hit ticks.  Local decrement would race the
                   server's view and cause double-credit on the kill
                   block below.  Visual hit-react, particles, and the
                   monster_dmg_at broadcast still fire so the hit
                   reads instantly. */
                if (!S._serverMonsters) m.curHp -= dmg;
                /* Peer floater: only in client-local zones.  In server zones
                   the worker's monster_hit is the single source of truth, so
                   this p2p echo would double-count (smooth-peer-damage-numbers
                   Fix B). */
                if (!S._serverMonsters) act('monster_dmg_at', { id: S.myId, x: m.x, y: m.y, dmg: dmg, isCrit: isCrit });   /* v2.3.5187: through the action door (actions.js) */
                /* Hit-reaction sheet plays once per non-fatal hit.  Use
                   (archetype||type) so server-synced monsters without an
                   archetype field still get the reaction.  Snowman gets a
                   600 ms window for its 12-frame recoil; fodder slime
                   stays at 400 ms for its squash. */
                {
                  var _hitArch = m.archetype || m.type;
                  var _hitBase = baseArchetypeOf(_hitArch);
                  /* v2.3.2200: EVERY archetype recoils now, not just
                     fodder/snowman — monsters with a hit sheet play it,
                     everything else gets the renderer's squash fallback.
                     A hit that moves nothing on the target reads as a
                     whiff, which is "floaty" fix #3. */
                  if (m.curHp > 0) {
                    m._hitAnimStart = Date.now();
                    m._hitAnimEnd = Date.now() + (_hitArch === 'snowman' ? 600 : 400);
                  }
                  /* v2.3.2200: flash locally too — the monster_hit echo
                     also stamps this, but town/SP zones never get one and
                     in server zones the echo trails the swing by a beat;
                     re-stamping just extends the same 120ms pulse. */
                  m._hitFlash = Date.now();
                  /* Retaliation — getting hit forces aggro and keeps the
                     monster chasing the player for 5s even if the player
                     is past the normal aggro range.  Gated on fodder-base
                     because that's the only archetype with multi-hit
                     survivors (fireGoblin); plain slimes one-shot so the
                     flag is moot.  Snowmen are stationary turrets, so
                     skip them too. */
                  if (_hitBase === 'fodder' && m.curHp > 0) {
                    m._aggroed = true;
                    m._aggroTs = m._aggroTs || Date.now();
                    m._chaseUntil = Date.now() + 5000;
                  }
                  /* v2.3.2844: the ice-burst plume stamp (_impactAt, v2.3.1124)
                     is gone with the plume -- the snow the hit throws is the
                     reaction now (hitMaterialFx).
                     v2.3.3001: and the snowman's own snowball-thud that played
                     here is the main layer of his voice now ('snow', played
                     with every other monster's below): a crunch of snow
                     over it. */
                }
                /* Count-based weight: 1 per landed hit (Power for melee).
                   Pairs with block = 3 to match the user's hits-vs-blocks
                   ratio for Endurance share of killXp. */
                addBuildUse(_R6, 'power', 1);
                /* T2: damage-driven weapon-skill XP for the equipped
                   category (Sword for melee).  A level-up grants +5 into
                   that category's build pool; surface a small toast. */
                {
                  var _wlM = awardWeaponXp(_R6, dmg);
                  if (_wlM) {
                    pushDmgPopup(S, m.x, m.y - 44, _wlM.cat.toUpperCase() + ' Lv ' + _wlM.level + ' · +' + _wlM.points + 'pt', '#5b52ff');
                    try { BT_AUDIO.levelUp(); } catch (e) {}
                  }
                }
                /* v2.3.2200: the slash-mark writer is GONE — it pushed
                   records nothing ever rendered (no reader anywhere in
                   src/rendering/, verified), and the material debris
                   below is the shipped version of the same intent.
                   v2.3.2200: the 8-circle blood spray is replaced by a
                   directional SPRITE debris burst of the monster's own
                   material (owner: "snow that flies off the monster";
                   code-drawn circles read as placeholder).  One queue,
                   rendered by effectsRenderer._updateDebrisBursts. */
                if (!S.hitParticles) S.hitParticles = [];
                /* ═══ v2.3.4800: THE CUT'S WEIGHT (game/swordFeel.js) ═══
                   The owner's brief: "a quick cut = a light tick, a small
                   spark; a full, gleaming cut = a heavy thud, debris,
                   knock-back, a small camera push in the swing's direction".
                   The spark, the sound and the push are swordFeelContact's;
                   it answers the strength the knock-back, the shake and the
                   debris below are scaled by (null: the feel is off -- the
                   look before it, unchanged).  The look only: the worker
                   rolls the damage and its own shove (freeswing.js). */
                var _sfk = swordFeelContact(S, m, baseAngle);
                /* v2.3.2843: ...and it knows it was a BLADE -- a flat sheet
                   flung off the edge of the swing (hitMaterialFx), heavier off
                   a greatsword, bigger on a crit or a special. */
                spawnHitDebris(S, m, baseAngle, {
                  mine: true,   /* v2.3.3985: your blow, written down for its death (deathBlow.js) */
                  weapon: 'sword', crit: !!isCrit || !!(_sfk && _sfk.tier === 'perfect'), big: !!S._specialAttack,   /* v2.3.4800: a perfect cut throws the crit's bigger sheet */
                  heavy: (_activeWpn && _activeWpn.type) === 'greatsword',
                  elem: (_activeWpn && _activeWpn.element1) || null,
                });

                /* Report attack INTENT to server for authoritative
                   resolution.  The worker now ROLLS the damage itself
                   (server-computed combat, baseline-10) -- we no longer
                   send a damage number; the local popup is prediction
                   only.  Collision/combo damage is intentionally not sent
                   (server has no status model yet -- follow-up slice). */
                if (S._serverMonsters && S.channel) {
                  /* v2.3.5187: through the action door (actions.js) */
                  act('monster_damage', {
                    monsterId: m.id, zone: S.currentZone, element: activeWpn.element1,
                    /* slot=melee tells the worker this hit was a real
                       melee swing, so the lifesteal gate fires even if
                       the persisted activeSlot drifted (desktop slot UI
                       skips set_active_slot).  special drives the Mind-
                       scaled 2x special roll on the server. */
                    slot: 'melee', special: !!S._specialAttack,
                    /* v2.3.4545: the swing this hit belongs to: a swing that catches two monsters is one hit (accuracy.js) */
                    sn: S._specialAttack ? undefined : (accSn(S, 'melee') || undefined),
                    /* v2.3.4520: the free-swing trial: which swing (its own
                       clock), so the worker gives its other targets its share */
                    sw: mcFreeSwing(S) ? S.swingTimer : undefined
                  });
                }

                /* Collision damage + feedback */
                if (collisionResult) {
                  var _ELEMENTS$collisionRe;
                  /* §12.2 certs — collision-driven advancements. */
                  masteryEarnCert('first-collision');
                  if (_activeWpn && _activeWpn.isVolatile) masteryEarnCert('first-volatile');
                  if (collisionResult.resonating) masteryEarnCert('first-resonance-hit');
                  if (collisionResult.collision && collisionResult.collision.type === 'capstone') masteryEarnCert('first-capstone');
                  /* v2.3.1747: the combo burst on collision damage, the
                     count-2 status SPREAD and the count-3 "Next" extended-
                     status flag all went with the chain (owner: remove the
                     combo).  Collisions themselves are untouched — they are
                     the elemental system, which the combo only amplified. */
                  if (!S._serverMonsters) m.curHp -= collisionResult.damage;
                  /* Client-local zones only -- server zones use monster_hit (Fix B). */
                  if (!S._serverMonsters) act('monster_dmg_at', { id: S.myId, x: m.x, y: m.y, dmg: collisionResult.damage, isCrit: true });   /* v2.3.5187: through the action door (actions.js) */
                  var coll = collisionResult.collision;
                  var elemColor = ((_ELEMENTS$collisionRe = ELEMENTS[collisionResult.triggerElement]) === null || _ELEMENTS$collisionRe === void 0 ? void 0 : _ELEMENTS$collisionRe.color) || '#fff';
                  /* §5.7 Resonance — brighten color and prefix the burst
                     with a 🎯 marker when the consumed status was inside
                     its resonance window. Tag a +N% burst readout at peak. */
                  var _bColor = elemColor;
                  var _bPrefix = '';
                  if (collisionResult.resonating) {
                    _bPrefix = 'CRIT ';
                    _bColor = '#fffbb0'; /* near-white shimmer per §5.7.3 */
                  }
                  /* Collision burst damage number.
                     ═══ v2.3.2350: NOT IN A SERVER ZONE ═══
                     Same rule the main hit number learned in v2.3.2220, three
                     screens down, and for the same reason: in a server zone
                     the WORKER resolves the collision (combat.js
                     resolveElementCollision) off its own status clocks and
                     emits the real number on monster_hit with `collision`
                     set.  This local roll is an independent second one -- so
                     the player saw TWO numbers per collision, e.g. a local
                     'CRIT 34 Steam' and then the worker's '-21' a round trip
                     later, with only the second one moving the HP bar.  Worse,
                     the client's status clocks can resolve a collision the
                     worker never did, printing a burst for nothing.
                     Everything else here stays local and instant -- the certs,
                     the ring, the particles, the sound: only the NUMBER waits
                     for the truth.  The styling this roll would have used is
                     handed to gameEvents so the authoritative number arrives
                     wearing the collision's own name and colour instead of a
                     plain '-dmg'. */
                  if (!S._serverMonsters) {
                    pushDmgPopup(S, m.x + 8, monsterPopupY(m, -35), _bPrefix + collisionResult.damage + ' ' + coll.name, _bColor);
                  } else {
                    S._ownCollisionRecent = { id: coll.id, name: coll.name, color: _bColor, prefix: _bPrefix, at: Date.now() };
                  }
                  /* §5.7.3 Resonance ring — brighter ground burst when the
                     consumed status was timed inside its resonance window. */
                  if (collisionResult.resonating) {
                    var _ringR = 28 + collisionResult.resonanceDepth * 14;
                    for (var _rp = 0; _rp < 24; _rp++) {
                      var _rpA = (_rp / 24) * Math.PI * 2;
                      S.hitParticles.push({
                        x: m.x + Math.cos(_rpA) * _ringR,
                        y: m.y + Math.sin(_rpA) * _ringR,
                        vx: Math.cos(_rpA) * 0.6,
                        vy: Math.sin(_rpA) * 0.6,
                        life: 0.45,
                        color: '#ffffff',
                        size: 1.5 + Math.random() * 1.5
                      });
                    }
                  }
                  /* Mana restore feedback */
                  if (collisionResult.manaRestored > 0) {
                    pushDmgPopup(S, P.x, P.y - 45, '+' + collisionResult.manaRestored + ' MP', '#3b82f6');
                  }
                  /* Collision burst particles — element colored */
                  for (var cp = 0; cp < 15; cp++) {
                    S.hitParticles.push({
                      x: m.x + (Math.random() - 0.5) * 6,
                      y: m.y + (Math.random() - 0.5) * 6,
                      vx: (Math.random() - 0.5) * 6,
                      vy: (Math.random() - 0.5) * 6 - 2,
                      life: 0.8,
                      color: elemColor,
                      size: 2 + Math.random() * 3
                    });
                  }
                  S.screenShake = Math.max(S.screenShake, 5);
                  /* Codex discovery */
                  var isNew = discoverCollision(coll.id);
                  if (isNew) {
                    pushDmgPopup(S, P.x, P.y - 65, 'NEW: ' + coll.name + '!', '#f5c542');
                    cue('discovery');   /* v2.3.3343: was collect(), a beep() -- silent */
                  }
                }
                /* Real WAV — replaces the old synth material thump.
                   Snowman gets its own snowball-thud snowman-hit (played
                   in the hit-reaction block above) instead — the metallic
                   sword wav is wrong for a snow body.
                   v2.3.2452: and every OTHER body picks its sample by what
                   it is made of, off the same HIT_MATERIALS table that
                   already chooses this hit's debris and ground decal —
                   flesh thuds, bone cracks, stone clangs.
                   v2.3.3001: ...each a voice of its material now (hitSounds.js,
                   BT_AUDIO.HIT_VOICES): goo squelches, a fire goblin sizzles,
                   stone takes the pickaxe -- the snowman included, his
                   snowball thud the body of his ('snow'), so he is no longer
                   the one monster skipped here. */
                monsterHitSfx(m, 0.55 * mcHitVol(S), 'melee', undefined, mcHitPitch(S, Date.now()));   /* v2.3.4520: lighter for a light free swing; v2.3.4615: higher for a quick one (the trial) */

                /* §19.1 Quest tracking — combat flags */
                if (!_R6._questFlags) _R6._questFlags = {};
                if (isCrit) _R6._questFlags.critsLanded = (_R6._questFlags.critsLanded || 0) + 1;
                if (hitElement) {
                  if (!_R6._questFlags.statusesApplied) _R6._questFlags.statusesApplied = {};
                  _R6._questFlags.statusesApplied[hitElement] = true;
                }
                if (collisionResult && _activeWpn.isVolatile) _R6._questFlags.volatileCollision = true;
                /* Three-layer collision sound if collision fired */
                if (collisionResult) {
                  /* v2.3.3343: collisionSound is all beep()s, which play
                     nothing -- a bolt's crack and a gust from recordings */
                  cue('collision');
                }
                /* v2.3.2200: the §6 hit-stop writes are DELETED, not just
                   disabled.  BroTown.jsx nulls S._hitStop unconditionally
                   every frame (owner: "felt like lag") — that null is the
                   pin and stays; writing values into a field the next
                   frame erases was dead code masquerading as a feature. */
                /* Knockback — §Creative Vision: proportional to hit weight.
                   Special attacks knock back ~2x (per user v2.3.110:
                   "Sword hits make the monsters bounce back a
                   substantial amount.  Special attacks do double that
                   bounce back amount.").  Crit sits between normal
                   and special. */
                var kbAngle = Math.atan2(m.y - P.y, m.x - P.x);
                /* v2.3.1356: owner — "bounce back is too intense for
                   monsters, reduce by 75%": 180/45/30 -> 45/11/8 (the
                   special/crit/normal RATIO from v2.3.110 is kept).
                   v2.3.1397: owner — special bounce = exactly 2x a
                   normal hit (45 -> 16); crit unchanged between.
                   v2.3.1402: owner — reduce ALL knockback 50% (16/11/8 ->
                   8/5.5/4; the 2x-normal special ratio still holds).
                   v2.3.2200: 8/5.5/4 -> 10/7/6.  Both prior cuts reacted
                   to the OLD 180px scale; at 4px a normal hit's bounce is
                   below readability and "floaty" is partly this.  Still
                   25-60% under the last owner-approved pre-halving values
                   (called out in the PR body for a one-word veto). */
                var kbForce = (S._specialAttack ? 10 : isCrit ? 7 : 6) * (_sfk ? _sfk.knock : 1);   /* v2.3.4800: a light cut barely moves it, a perfect one throws it back */
                /* Collision adds extra knockback (v2.3.1356: 6 -> 2; v2.3.1402: -> 1) */
                var collisionKb = collisionResult ? 1 : 0;
                m.x += Math.cos(kbAngle) * (kbForce + collisionKb);
                m.y += Math.sin(kbAngle) * (kbForce + collisionKb);
                /* Knockback recovery -- without this, client-side-AI
                   variants (fireGoblin etc) snap back to chase the
                   player on the next frame and the bump is invisible.
                   Suspends AI movement for ~200 ms so the player sees
                   the hit register. */
                m._kbUntil = Date.now() + 200;
                /* ═══ v2.3.2843: THE MATERIAL IS THE HIT EFFECT ═══
                   Two things used to be drawn here beside the debris burst:
                   spawnWeaponHitFX's flat grey dots (the "slash"/"slice"
                   spray, at the monster's FEET) and a soft ground decal.  The
                   material reaction above now does both jobs -- the blade's
                   sheet of snow / slime / blood / dust / bone, and the pieces
                   that land and lie there for ~5 s (the owner's "stays 5-10s"
                   mark, crisp instead of blurred) -- so both are retired
                   rather than drawn over it. */
                /* Screen shake */
                S.screenShake = _sfk ? Math.max(isCrit ? 6 : 0, _sfk.shake) : (isCrit ? 6 : 3);   /* v2.3.4800: sized by the cut's weight */
                /* Camera punch — directional kick toward the hit */
                if (isCrit || collisionResult) {
                  var cpAngle = Math.atan2(m.y - P.y, m.x - P.x);
                  var cpForce = isCrit ? 12 : 8;
                  S._camPunch = {
                    dx: Math.cos(cpAngle) * cpForce,
                    dy: Math.sin(cpAngle) * cpForce,
                    ts: Date.now()
                  };
                }
                /* Impact ring flash — expanding ring at point of contact */
                if (!S._impactRings) S._impactRings = [];
                S._impactRings.push({
                  x: m.x,
                  y: m.y,
                  ts: Date.now(),
                  color: isCrit ? '#f5c542' : collisionResult ? ((_ELEMENTS$collisionRe2 = ELEMENTS[collisionResult.triggerElement]) === null || _ELEMENTS$collisionRe2 === void 0 ? void 0 : _ELEMENTS$collisionRe2.color) || '#fff' : '#fff',
                  maxR: isCrit ? 30 : collisionResult ? 25 : 16,
                  duration: isCrit ? 250 : 150
                });
                /* Damage number — scaled by crit/normal in the renderer. */
                var _isSpecialDmg = !!S._specialAttack;
                /* ═══ v2.3.2211: crit: true, AT LAST ═══
                   Owner: "I still can't visually distinguish critical hits."
                   The renderer has sized crits bigger since v2.3.1357 off
                   this exact flag, and no crit has ever set it -- the colour
                   swap was doing the whole job alone.  The icon goes to the
                   crit mark too: a sword on a crit says the same thing as a
                   sword on a normal hit, which is nothing. */
                /* ═══ v2.3.2220: IN A SERVER ZONE, DO NOT GUESS THE NUMBER ═══
                   Owner: "I hit a 69 with a critical hit on a special attack
                   and the snowman didn't die."  It didn't, because 69 was
                   not what landed.  The worker rolls its own variance and
                   its own crit and discards the client's, so this popup was
                   an independent second roll -- a client crit on a server
                   non-crit prints about 2.5x the damage actually dealt, and
                   the sword variance alone can differ by 1.67x on top.
                   v2.3.2218 aligned the FORMULA; nothing can align two
                   separate Math.random() calls.

                   gameEvents paints the authoritative number from
                   monster_hit instead (search v2.3.2220 there).  Everything
                   above this line -- flash, recoil, debris, decal, shake,
                   knockback, the hit spark -- stays local and instant; only
                   the number waits, on the same schedule the HP bar has
                   always used.

                   `dmg` is still computed above: the local path below needs
                   it for client-authoritative zones, and _specialAttack's
                   styling rides through S._ownSpecialRecent. */
                S._ownSpecialRecent = _isSpecialDmg;
                if (!S._serverMonsters) {
                  if (isCrit && collisionResult) {
                    pushDmgPopup(S, m.x, monsterPopupY(m, -20), 'ZAP ' + dmg, DMG_CRIT_COLOR, { iconKey: 'crit', crit: true, special: _isSpecialDmg });
                  } else if (isCrit) {
                    pushDmgPopup(S, m.x, monsterPopupY(m, -20), String(dmg), DMG_CRIT_COLOR, { iconKey: 'crit', crit: true, special: _isSpecialDmg });
                  } else {
                    pushDmgPopup(S, m.x, monsterPopupY(m, -20), '' + dmg, '#fff', { iconKey: 'sword', special: _isSpecialDmg });
                  }
                }
                /* v2.3.254: "block N" mitigation indicator removed
                   alongside the level-diff scaling above. */
                if (m.curHp <= 0) {
                  var _ELEMENTS$splatElem, _ZONES$S$currentZone6;
                  /* Mummy -> skeleton on overkill (v2.3.135). */
                  maybeTransformMonster(m);
                  m.alive = false;
                  m.respawnAt = Date.now() + 30000;
                  m.statuses = {};
                  BT_AUDIO.monsterDeath(m && m.archetype);

                  /* §19.1 Quest kill tracking (v2.3.1120: legacy workers
                     only -- see the gate comment at the melee site). */
                  if (!(S._serverCaps && S._serverCaps.questTrack)) {
                    if (_R6._questKills === undefined) _R6._questKills = {};
                    Object.keys(QUEST_CHAINS).forEach(function (qid) {
                      var _R6$_quests2;
                      if (((_R6$_quests2 = _R6._quests) === null || _R6$_quests2 === void 0 ? void 0 : _R6$_quests2[qid]) === QUEST_STATUS.active) _R6._questKills[qid] = (_R6._questKills[qid] || 0) + 1;
                    });
                  }

                  /* ═══ THE GRAND SLAM — §Creative Vision: scaled cinematic micro-event ═══ */
                  var isGrandSlam = isCrit;
                  /* §12.2 cert — first grand-slam swipe kill. */
                  if (isGrandSlam) masteryEarnCert('first-grand-slam');
                  var isBigEnemy = m.archetype === 'brute' || m.archetype === 'sentinel' || m.archetype === 'hexer';
                  var killScale = isGrandSlam ? isBigEnemy ? 3 : 2 : isBigEnemy ? 1.5 : 1;

                  /* ═══ COMPREHENSIVE STATS — monster kill ═══ */
                  if (!_R6._compStats) _R6._compStats = createDefaultCompStats();
                  _R6._compStats.monstersKilled++;
                  if (isGrandSlam) _R6._compStats.grandSlams++;
                  if (m.level > (_R6._compStats.highestMonsterKill || 0)) _R6._compStats.highestMonsterKill = m.level;
                  if (m.isBoss) _R6._compStats.bossesKilled++;
                  /* §12.2 cert — first apex (boss) defeat. Treats any boss-flagged
                     kill as the apex trigger; the dedicated Apex archetype is
                     not yet broken out from generic bosses in code. */
                  if (m.isBoss || m._isBoss) masteryEarnCert('first-apex-defeat');

                  /* §ENC — Bestiary discovery */
                  if (discoverMonster(m.archetype, S.currentZone)) {
                    pushDmgPopup(S, m.x, m.y - 90, 'New Bestiary Entry!', '#00d4b8');
                  }

                  /* v2.3.3527: the "RARE DROP" -- a 0.1% chance on this local
                     kill of 3-10 achievement points (RARE_DROP_ITEMS) -- is
                     gone.  It ran only where this phone kills its own monsters
                     (!S._serverMonsters: no live zone), the worker never heard
                     of it, and its "+N AP" was never real.  Achievement points
                     are the worker's (server achievements.js). */

                  /* ═══ KILL SLOWMO — disabled, felt like lag ═══ */

                  /* Sound — proportional to significance */
                  if (isGrandSlam) {
                    BT_AUDIO.grandSlam();
                  } else {
                    BT_AUDIO.deathBoom(m && m.archetype);
                  }

                  /* Screen shake — proportional. Magic kills get no shake;
                     they read through orb-crash + flash ring already. */
                  if (_activeWpn.type !== 'staff') {
                    S.screenShake = Math.round(4 * killScale);
                    S.screenShake = Math.min(S.screenShake, 4);
                  }
                  var killAngle = Math.atan2(m.y - P.y, m.x - P.x);
                  var deathParts = [];
                  var _killElem = hitElement || _activeWpn.element1 || null;
                  /* Cap: only generate a few simple particles */
                  for (var _dp = 0; _dp < 8; _dp++) {
                    var _dpA = killAngle + (Math.random() - 0.5) * 1.5;
                    deathParts.push({ x: m.x, y: m.y, vx: Math.cos(_dpA) * (2 + Math.random() * 4), vy: Math.sin(_dpA) * (2 + Math.random() * 4) - 2, life: 0.6, color: m.color || '#888', size: 2 + Math.random() * 2 });
                  }
                  /* Skip heavy element/collision death FX — use simple particles above */
                  if (false) {
                  /* v2.3.811: `arch` here resolved to an enclosing-scope binding
                     in the pre-extraction game loop; this block is unreachable
                     dead code (`if (false)`), so declaring it locally with the
                     same archetype expression the live AI uses is byte-equivalent
                     at runtime (never executes) and satisfies no-undef. */
                  var arch = m.archetype || m.type || 'fodder';
                  var _killColl = collisionResult ? collisionResult.collision : null;

                  /* Try element-specific death first */
                  if (_killColl) {
                    /* Collision kill — use the showpiece collision death effect */
                    var collFx = getCollisionDeathFX(m.x, m.y, _killColl.id, killAngle, {
                      fodder: 8,
                      brute: 15,
                      swarm: 6,
                      sentinel: 12,
                      volatile: 9,
                      stalker: 10,
                      hexer: 10
                    }[arch] || 10, killScale);
                    collFx.forEach(function (p) {
                      return deathParts.push(p);
                    });
                    /* Also add element particles for visual richness */
                    if (_killElem) {
                      var elemFx = getElementDeathFX(m.x, m.y, _killElem, killAngle, m.color, {
                        fodder: 8,
                        brute: 15,
                        swarm: 6,
                        sentinel: 12,
                        volatile: 9,
                        stalker: 10,
                        hexer: 10
                      }[arch] || 10, killScale * 0.5);
                      elemFx.particles.forEach(function (p) {
                        return deathParts.push(p);
                      });
                    }
                  } else if (_killElem) {
                    var _elemFx = getElementDeathFX(m.x, m.y, _killElem, killAngle, m.color, {
                      fodder: 8,
                      brute: 15,
                      swarm: 6,
                      sentinel: 12,
                      volatile: 9,
                      stalker: 10,
                      hexer: 10
                    }[arch] || 10, killScale);
                    _elemFx.particles.forEach(function (p) {
                      return deathParts.push(p);
                    });
                  } else {
                    /* No element — generic directional spray */
                    var partCount = Math.round(20 * killScale);
                    for (var dp = 0; dp < partCount; dp++) {
                      var spread = (Math.random() - 0.5) * 1.2;
                      var spd = (2 + Math.random() * 6) * killScale;
                      deathParts.push({
                        x: m.x,
                        y: m.y,
                        vx: Math.cos(killAngle + spread) * spd,
                        vy: Math.sin(killAngle + spread) * spd - Math.random() * 3,
                        life: 1,
                        color: isGrandSlam ? '#f5c542' : m.color,
                        size: (1.5 + Math.random() * 2) * (isGrandSlam ? 1.5 : 1)
                      });
                    }
                  }
                  /* Extra debris for Grand Slam — always present */
                  if (isGrandSlam) {
                    for (var gp = 0; gp < 10; gp++) {
                      deathParts.push({
                        x: m.x,
                        y: m.y,
                        vx: Math.cos(killAngle + (Math.random() - 0.5) * 0.8) * (5 + Math.random() * 8),
                        vy: -3 - Math.random() * 6,
                        life: 1.5,
                        color: ['#f5c542', '#fff', '#fbbf24', '#fde68a'][Math.floor(Math.random() * 4)],
                        size: 2 + Math.random() * 4
                      });
                    }
                  }
                  } /* end if(false) — skip heavy death FX */
                  S.deathExplosions.push({
                    x: m.x,
                    y: m.y,
                    ts: Date.now(),
                    emoji: m.emoji,
                    particles: deathParts,
                    isGrandSlam: isGrandSlam,
                    killScale: killScale,
                    killType: _activeWpn.type === 'staff' ? 'magic' : _activeWpn.type === 'bow' ? 'ranged' : 'melee',
                    killElement: _killElem,
                    killCollision: (_killColl === null || _killColl === void 0 ? void 0 : _killColl.id) || null,
                    weaponType: _activeWpn.type || 'greatsword',
                    killAngle: killAngle,
                    bodyColor: m.color,
                    bodySize: {
                      fodder: 8,
                      brute: 15,
                      swarm: 6,
                      sentinel: 12,
                      volatile: 9,
                      stalker: 10,
                      hexer: 10
                    }[m.archetype || m.type || 'fodder'] || 10,
                    archetype: m.archetype || m.type || 'fodder',
                    stuckArrows: m._stuckArrows || []
                  });

                  /* ═══ GROUND SPLATTER — persistent kill marks ═══ */
                  if (!S.groundSplatter) S.groundSplatter = [];
                  var splatElem = m.element;
                  /* v2.3.2200: non-elemental kills mark the ground in the
                     monster's MATERIAL color (snow leaves snow, slime
                     leaves goo) instead of universal blood red. */
                  var splatCol = splatElem ? ((_ELEMENTS$splatElem = ELEMENTS[splatElem]) === null || _ELEMENTS$splatElem === void 0 ? void 0 : _ELEMENTS$splatElem.color) || '#ff5e6c' : hitMaterialOf(m.archetype || m.type).decal;
                  var splatCount = isGrandSlam ? 5 : 2 + Math.floor(Math.random() * 2);
                  for (var si = 0; si < splatCount; si++) {
                    S.groundSplatter.push({
                      x: m.x + (Math.random() - 0.5) * 24,
                      y: m.y + (Math.random() - 0.5) * 16,
                      color: splatCol,
                      size: 3 + Math.random() * 5 + (isGrandSlam ? 3 : 0),
                      ts: Date.now(),
                      element: splatElem
                    });
                  }
                  /* Cap splatter at 80 marks to prevent memory bloat */
                  if (S.groundSplatter.length > 80) S.groundSplatter.splice(0, S.groundSplatter.length - 80);

                  /* Loot cascade — XP grants on kill, gold rides on the
                     loot drop so the pickup is the only path to coins
                     (matches the bow/staff path at ~9100 and the
                     extracted gameLoop.js single-player path). */
                  var _wrMult = S.rpg._wellRestedUntil && Date.now() < S.rpg._wellRestedUntil ? WELL_RESTED_XP_MULT : 1;
                  var isRare = Math.random() < 0.002; /* 0.2% — 10x scarcer than before */
                  /* Variant XP bonus -- e.g. fireGoblin gives 2x for
                     being tougher to kill (see monsterVariants.xpMult). */
                  var killXp = Math.ceil((isRare ? m.xp * 3 : m.xp) * _wrMult * xpMultFor(m));
                  var killGold = Math.ceil(isRare ? m.gold * 10 : m.gold);
                  _R6.xp += killXp;
                  pushHudPopup(S, { target: 'xpBar', text: '+' + killXp + ' XP', color: '#60a5fa' });
                  var lootCount = isGrandSlam ? 3 : 1;
                  /* One shard roll per kill, attached to the primary pile
                     (li === 0) so grand-slam kills don't compound into
                     multiple shard chances. */
                  var _shardF = rollMonsterShard(S.currentZone);
                  for (var li = 0; li < lootCount; li++) {
                    var lootAngle = killAngle + (Math.random() - 0.5) * 1.0;
                    var lootDist = 15 + Math.random() * 25 * killScale;
                    S.groundLoot.push({
                      x: m.x + Math.cos(lootAngle) * lootDist + (Math.random() - 0.5) * 10,
                      y: m.y + Math.sin(lootAngle) * lootDist + (Math.random() - 0.5) * 10,
                      coins: li === 0 ? killGold : 0,
                      xp: 0,
                      skull: m.type,
                      skullEmoji: '🦴',
                      ts: Date.now() + li * 80,
                      rare: isRare && li === 0,
                      shard: li === 0 ? _shardF : null,
                    });
                  }
                  if (isRare) {
                    pushDmgPopup(S, m.x, m.y - 50, 'RARE DROP!', '#f5c542');
                    BT_AUDIO.collect();
                    setTimeout(function () {
                      return BT_AUDIO.collect();
                    }, 150);
                  }

                  /* §4.6 Weapon drops — extremely rare below Lv100, meaningful at Lv100 */
                  var mLvl = m.level || 1;
                  /* Drop chance itself is much lower at low levels */
                  /* Lv1: 0.05%, Lv50: 0.3%, Lv100: 3% */
                  var lvlFactor = Math.pow(mLvl / 100, 3); /* cubic — Lv50 = 0.125, Lv100 = 1.0 */
                  var dropChance = 0.0005 + lvlFactor * 0.03 + (isGrandSlam ? 0.005 : 0);
                  /* v2.3.1141: weapon drops are SERVER-minted when the
                     worker advertises caps.weaponDrops (they ride the
                     loot pile with drop-time quality).  This local mint
                     stays as the legacy-worker fallback only -- already
                     dead against server-managed zones via the
                     !S._serverMonsters kill gate; the caps check is
                     belt-and-braces per the deploy-order convention. */
                  if (!(S._serverCaps && S._serverCaps.weaponDrops) && Math.random() < dropChance) {
                    var _ZONES$S$currentZone4, _ZONES$S$currentZone5;
                    var _zoneElem = (_ZONES$S$currentZone4 = ZONES[S.currentZone]) === null || _ZONES$S$currentZone4 === void 0 ? void 0 : _ZONES$S$currentZone4.element;
                    var secondaryElem = (_ZONES$S$currentZone5 = ZONES[S.currentZone]) === null || _ZONES$S$currentZone5 === void 0 ? void 0 : _ZONES$S$currentZone5.secondary;
                    var dropTier,
                      dropE1,
                      dropE2,
                      dropName,
                      dropVolatile = false;

                    /* ═══ Level-scaled rarity table — cubic scaling ═══ */
                    /* lvlFactor: Lv1=0.000001, Lv10=0.001, Lv25=0.016, Lv50=0.125, Lv75=0.42, Lv100=1.0 */
                    /* Shift:     Lv1: ~1/5,000,000   Lv50: 1/40,000   Lv100: 1/500 */
                    /* Fusion:    Lv1: ~1/500,000      Lv50: 1/4,000    Lv100: 1/50 */
                    /* Elemental: Lv1: ~1/5,000        Lv50: 1/40       Lv100: 1/4 */
                    var shiftChance = 0.0000002 + lvlFactor * 0.002; /* Lv1: 0.00002%, Lv100: 0.2% */
                    var fusionChance = 0.000002 + lvlFactor * 0.02; /* Lv1: 0.0002%, Lv100: 2% */
                    var elemChance = 0.0002 + lvlFactor * 0.25; /* Lv1: 0.02%, Lv100: 25% */
                    var tierRoll = Math.random();
                    if (tierRoll < shiftChance && _zoneElem) {
                      dropTier = 'shift';
                      dropE1 = _zoneElem;
                      dropE2 = null;
                    } else if (tierRoll < shiftChance + fusionChance && _zoneElem) {
                      dropTier = 'fusion';
                      dropE1 = _zoneElem;
                      dropE2 = secondaryElem || ['flame', 'frost', 'water', 'venom', 'storm', 'stone', 'wind'].filter(function (e) {
                        return e !== _zoneElem;
                      })[Math.floor(Math.random() * 6)];
                      var volPairs = [['flame', 'water'], ['water', 'venom'], ['venom', 'wind'], ['wind', 'stone'], ['stone', 'storm'], ['storm', 'frost'], ['frost', 'flame']];
                      dropVolatile = volPairs.some(function (_ref15) {
                        var _ref16 = _slicedToArray(_ref15, 2),
                          a = _ref16[0],
                          b = _ref16[1];
                        return dropE1 === a && dropE2 === b || dropE1 === b && dropE2 === a;
                      });
                    } else if (tierRoll < shiftChance + fusionChance + elemChance && _zoneElem) {
                      dropTier = 'elemental';
                      dropE1 = _zoneElem;
                      dropE2 = null;
                    } else {
                      dropTier = 'common';
                      dropE1 = null;
                      dropE2 = null;
                    }

                    /* Random weapon type */
                    var dropTypes = ['greatsword', 'sword', 'bow', 'staff'];
                    var dropType = dropTypes[Math.floor(Math.random() * dropTypes.length)];
                    var wpnLabel = WEAPON_TYPES[dropType].label;
                    var tierMult = RARITY_TIERS[dropTier].mult;
                    var tierColor = RARITY_TIERS[dropTier].color;

                    /* Build name */
                    if (dropTier === 'common') dropName = wpnLabel;else if (dropTier === 'elemental') dropName = dropE1.charAt(0).toUpperCase() + dropE1.slice(1) + ' ' + wpnLabel;else if (dropTier === 'fusion') dropName = dropE1.charAt(0).toUpperCase() + dropE1.slice(1) + (dropE2.charAt(0).toUpperCase() + dropE2.slice(1)) + ' ' + wpnLabel;else dropName = 'Prismatic ' + wpnLabel;

                    /* Add to ground loot as weapon drop */
                    var weaponDrop = {
                      x: m.x + (Math.random() - 0.5) * 20,
                      y: m.y + (Math.random() - 0.5) * 20,
                      ts: Date.now(),
                      isWeapon: true,
                      weapon: {
                        type: dropType,
                        tier: dropTier,
                        tierMult: tierMult,
                        element1: dropE1,
                        element2: dropE2,
                        name: dropName,
                        isVolatile: dropVolatile
                      },
                      tierColor: tierColor
                    };
                    S.groundLoot.push(weaponDrop);

                    /* Drop announcement */
                    var tierLabel = RARITY_TIERS[dropTier].label;
                    pushDmgPopup(S, m.x, m.y - 60, tierLabel + ' ' + dropName + '!', tierColor);
                    if (dropTier !== 'common') {
                      BT_AUDIO.collect();
                      if (dropTier === 'fusion' || dropTier === 'shift') setTimeout(function () {
                        return BT_AUDIO.collect();
                      }, 120);
                    }
                  }

                  /* ═══ GEM DROP FROM MONSTER KILL — less efficient than life skills ═══ */
                  /* v2.3.1198: server-rolled under caps.gems (the worker
                     owns gem income now -- server/src/amulet.js
                     _gemRawOnKill rolls in _resolveMonsterKill and the
                     player_state lifeSkills.gems echo fires the popup in
                     wsClient.js).  The local roll stays as the
                     legacy-worker fallback only, else kills would
                     double-award (same shape as the v2.3.1192 nugget
                     gate below). */
                  var killZoneElem = (_ZONES$S$currentZone6 = ZONES[S.currentZone]) === null || _ZONES$S$currentZone6 === void 0 ? void 0 : _ZONES$S$currentZone6.element;
                  if (!(S._serverCaps && S._serverCaps.gems) && killZoneElem && Math.random() < GEM_DROP_RATES.monsterKill) {
                    var _ZONE_RESOURCES$killZ, _ZONE_RESOURCES$killZ2;
                    if (!_R6.lifeSkills) _R6.lifeSkills = createDefaultLifeSkills();
                    if (!_R6.lifeSkills.gems) _R6.lifeSkills.gems = {};
                    var gemKey = 'raw_' + killZoneElem;
                    _R6.lifeSkills.gems[gemKey] = (_R6.lifeSkills.gems[gemKey] || 0) + 1;
                    var gemName = ((_ZONE_RESOURCES$killZ = ZONE_RESOURCES[killZoneElem]) === null || _ZONE_RESOURCES$killZ === void 0 ? void 0 : _ZONE_RESOURCES$killZ.gem) || killZoneElem + ' Gem';
                    var gemCol = ((_ZONE_RESOURCES$killZ2 = ZONE_RESOURCES[killZoneElem]) === null || _ZONE_RESOURCES$killZ2 === void 0 ? void 0 : _ZONE_RESOURCES$killZ2.gemColor) || '#fff';
                    pushDmgPopup(S, m.x, m.y - 65, 'Raw ' + gemName + '!', gemCol);
                  }

                  /* ═══ GOLD NUGGET DROP — rare from monster kills ═══ */
                  /* v2.3.1192: server-rolled under caps.amuletForge (the
                     worker owns the nugget ledger now -- server/src/
                     amulet.js rolls in _resolveMonsterKill and the
                     player_state goldNuggets echo fires the popup in
                     wsClient.js).  The local roll stays as the
                     legacy-worker fallback only, else kills would
                     double-award (same shape as the weaponDrops gate
                     above). */
                  if (!(S._serverCaps && S._serverCaps.amuletForge) && Math.random() < GOLD_NUGGET_DROP.monsterKill) {
                    _R6.goldNuggets = (_R6.goldNuggets || 0) + 1;
                    pushDmgPopup(S, m.x, m.y - 75, 'Gold Nugget!', '#f5c542');
                    BT_AUDIO.beep(1000, 0.08, 0.1, 'sine');
                    setTimeout(function () {
                      return BT_AUDIO.beep(1200, 0.06, 0.08, 'sine');
                    }, 80);
                  }
                  if (isGrandSlam) {
                    pushDmgPopup(S, m.x, m.y - 40, 'Critical hit!', '#fbbf24');
                  }

                  /* Use-trained build progression (GDD §1.1, §1.2, §1.4).
                     killXp = monster XP, distributed across the five T1
                     stats by their relative use-frequency since the last
                     kill (incremented at each combat action via
                     addBuildUse).  Total stat XP per kill = monster XP. */
                  distributeKillXpToBuild(_R6, killXp);
                  /* Melee lifesteal — single-player melee kill path,
                     refund 90% of damage taken from this monster. */
                  applyMeleeLifesteal(S, _R6, m);

                  /* v2.3.910: combat level is DERIVED (set in recalcDerived
                     inside addBuildProg above), so we no longer increment it
                     here.  v2.3.1342: shared celebrateLevelUps — full burst
                     (this melee path used to be chime-only; parity with the
                     loot-pickup celebration was accidental drift). */
                  celebrateLevelUps(S, _R6, { setLevelUpMsg: setLevelUpMsg });
                  setRpgState(_objectSpread({}, _R6));
                  /* v2.3.1356: debounced — the 360° cleave can one-shot a
                     pack, running this kill block N times in one swing;
                     inline full-blob writes stalled the frame (same
                     mechanism as the bow-special freeze).  rpgSave.js. */
                  saveRpgSoon();
                  /* v2.3.4672: a bt_monster_kill RPC went here, to the removed Supabase
                     backend (a no-op since); the worker credits the kill */
                }
              }
            });
            /* v2.3.1747: the post-swing combo bookkeeping lived here. */
            /* §18 Gathering nodes — now use action button, not swing */
            /* Hit NPCs */
            if (S.npcs) {
              S.npcs.forEach(function (npc) {
                if (!npc.alive || npc._hitThisSwing) return;
                var nDist = Math.sqrt(Math.pow(npc.x - P.x, 2) + Math.pow(npc.y - P.y, 2));
                if (nDist > SWING_RANGE * meleeRangeMult(S.rpg)) return; /* v2.3.2592; v2.3.2790 x depth */
                var nAngle = Math.atan2(npc.y - P.y, npc.x - P.x);
                var naDiff = nAngle - baseAngle;
                while (naDiff > Math.PI) naDiff -= Math.PI * 2;
                while (naDiff < -Math.PI) naDiff += Math.PI * 2;
                if (Math.abs(naDiff) < SWING_ARC / 2) {
                  npc._hitThisSwing = true;
                  var npcDmg = pDmg;
                  /* ═══ v2.3.3534: A TOWNSPERSON IS NEVER KILLED ═══
                     The review's check, a week before a reviewer swings a
                     sword in town: a few swings "killed" Mayor Bro, Diego or
                     any of them -- a skull, ten seconds gone (no quest, no
                     shop, no talk), a 5-gold pile and "+5 XP" the worker never
                     paid (nothing about a townsperson goes on the wire: the
                     gold, the XP and an "npc" item in the bag sat on your
                     screen until the worker next sent your gold, XP or bag;
                     mp-npchit on the build before: 50 -> 70 gold).  The owner:
                     "it's far more important for me that the player
                     understands the game" -- and a death that undoes itself,
                     gold and XP that vanish, teach the wrong thing.  A `noHp`
                     townsperson -- every one in NPC_DATA -- loses nothing: the
                     swing still lands (the sound, the red, the shove, which he
                     walks back from: pathRadius 0), and the fake pile and XP
                     are gone for anyone.  mp-npchit. */
                  if (!npc.noHp) npc.hp -= npcDmg;
                  BT_AUDIO.swordHit({ vol: 0.55 }, 'flesh');  /* v2.3.2452 */
                  var nkbA2 = Math.atan2(npc.y - P.y, npc.x - P.x);
                  npc.x += Math.cos(nkbA2) * 4;   /* v2.3.1402: knockback -50% (8 -> 4) */
                  npc.y += Math.sin(nkbA2) * 4;
                  for (var np2 = 0; np2 < 10; np2++) S.hitParticles.push({
                    x: npc.x,
                    y: npc.y,
                    vx: (Math.random() - .5) * 4 + Math.cos(nkbA2) * 2,
                    vy: (Math.random() - .5) * 4 - 1,
                    life: 1,
                    color: ['#cc2233', '#aa1122', '#dd3344'][Math.floor(Math.random() * 3)],
                    size: 1.5 + Math.random() * 2
                  });
                  S.screenShake = 2;
                  var nkbA = Math.atan2(npc.y - P.y, npc.x - P.x);
                  npc.x += Math.cos(nkbA) * 2.5;   /* v2.3.1402: knockback -50% (5 -> 2.5) */
                  npc.y += Math.sin(nkbA) * 2.5;
                  for (var np = 0; np < 8; np++) {
                    S.hitParticles.push({
                      x: npc.x,
                      y: npc.y,
                      vx: (Math.random() - .5) * 4 + Math.cos(nkbA) * 2,
                      vy: (Math.random() - .5) * 4 - 1,
                      life: 1,
                      color: '#cc2233',
                      size: 1.5 + Math.random() * 2
                    });
                  }
                  /* ═══ v2.3.2497: NO DAMAGE NUMBERS ON THE MAYOR ═══
                     Owner.  NPC damage is entirely client-local prediction --
                     no npc_hit exists on the wire and the worker never hears
                     about it -- so a number over the quest giver is a figure
                     the game made up about a character it does not fight.
                     `noHp` is the flag the NPC table already carries for
                     exactly this population (gameDisplay.js: Mayor Bro is
                     hp 100 / noHp true), so the gate reads the fact that is
                     already there instead of naming him.
                     ONLY the number is gated: the swing still registers, the
                     particles and the knockback still play, because "he does
                     not show damage" and "he cannot be hit" are different
                     claims and only the first was made. */
                  if (!npc.noHp) pushDmgPopup(S, npc.x, npc.y - 20, '' + npcDmg, '#fff');
                  S.screenShake = 2;
                  if (npc.hp <= 0) {
                    npc.alive = false;
                    npc.respawnAt = Date.now() + 10000;
                    BT_AUDIO.deathBoom();
                    S.screenShake = 5;
                    var ndParts = [];
                    for (var dp = 0; dp < 15; dp++) ndParts.push({
                      x: npc.x,
                      y: npc.y,
                      vx: (Math.random() - .5) * 6,
                      vy: (Math.random() - .5) * 6 - 2,
                      life: 1,
                      color: npc.color,
                      size: 2 + Math.random() * 2
                    });
                    S.deathExplosions.push({
                      x: npc.x,
                      y: npc.y,
                      ts: Date.now(),
                      emoji: '💀',
                      particles: ndParts
                    });
                    /* v2.3.3534: no 5-gold pile and no "+5 XP" -- the worker
                       pays nothing for an NPC, so both were made up here */
                  }
                }
              });
            }

            /* Hit other players (PvP) — §19 broadcast attack event.
               Only broadcast when the swing is INTENTIONALLY aimed at
               another player: either the player has tap-locked onto
               another player, or both are in an active duel.  Without
               this gate, every swing in a non-safe zone propagates as
               a PvP hit to nearby players — so two co-op partners
               killing the same monster in the meadow get tagged as
               PvP, take damage, and spam "Killed by …" messages. */
            if (S.channel) {
              var _ZONES$S$currentZone7;
              var specialMult2 = S._specialAttack ? specialAtkMultFor(_activeWpn.type, _R6) : 1; /* v2.3.1397; v2.3.2592: × the SPECIAL stat */
              /* §19 PvP only works outside town and safe zones */
              var inSafeZone = (_ZONES$S$currentZone7 = ZONES[S.currentZone]) === null || _ZONES$S$currentZone7 === void 0 ? void 0 : _ZONES$S$currentZone7.safe;
              var pvpLocked = S.lockedTarget && S.lockedTarget.type === 'player' && S.lockedTarget.ref;
              /* v2.3.1605 (owner: "dueling only works with sword ... this was a
                 duel in town").  This gate was `!inSafeZone && (...)`, and town
                 is safe:true — so during a town duel the client sent NO melee
                 attack at all.  The server has always allowed it: _pvpAllowed
                 permits a consented duel pair anywhere, and its comment says so
                 outright ("Duels still work in town via the pair").  The client
                 was the only thing refusing.
                 A DUEL is consent, so it overrides the zone rule; free-fire
                 still requires a lawless zone AND a deliberate lock-on.  The
                 server gate remains the authority and still fails closed —
                 this only decides what is worth reporting. */
              /* v2.3.3260: the reach this swing claims (below), and whether
                 the player it is locked on is in it on this screen -- against
                 a worker that lands one hit a swing the claim goes out at
                 most three times a swing, and only when it can land
                 (pvpSwing.js). */
              var _pvpReach = Math.min(250, Math.round((wpnType.range || SWING_RANGE)
                * (S.rpg && S.rpg.activeSlot === 'ranged' ? bowRangeMult(S.rpg) : meleeRangeMult(S.rpg))));
              var _pvpBal = pvpBalanceOn(S);
              /* v2.3.3267: a lock on one of your sparring clones claims through
                 the clones' own claims below, each naming its clone -- never
                 this cone, which would take anyone else the worker may let you
                 hit standing in it.  v2.3.3268: and No man's land's lock (`nml`,
                 the window's Attack, a foe you chose: game/sparTargets.js) the
                 same -- this cone named nobody, so a second player in it whom
                 the worker would let you fight was hit too, without a choice */
              var _pvpSparLock = !!(pvpLocked && (S.lockedTarget.spar || S.lockedTarget.nml));
              if ((S._inDuel || (!inSafeZone && pvpLocked && !_pvpSparLock))
                  && pvpSwingClaimOk(S, S.swingTimer, Date.now(), pvpLocked ? pvpLockInReach(S.lockedTarget.ref, P.x, P.y, _pvpReach) : null)) {
                var pvpAngle = pvpLocked ? Math.atan2((S.lockedTarget.ref.y || S.lockedTarget.ref.renderY || P.y) - P.y, (S.lockedTarget.ref.x || S.lockedTarget.ref.renderX || P.x) - P.x) : baseAngle;
                /* Track threat — attacking a player starts the threat counter */
                S._pvpThreat = Date.now() + PVP_THREAT_DURATION;
                var _pvpClaim = pvpClaim(S, pDmg * specialMult2, _brewK);   /* v2.3.3133 */
                /* v2.3.5187: through the action door (actions.js) */
                act('player_attack', {
                  id: S.myId,
                  sn: S._specialAttack ? undefined : (accSn(S, 'melee') || undefined),   /* v2.3.4545: the swing it belongs to (accuracy.js) */
                  x: P.x,
                  y: P.y,
                  angle: pvpAngle,
                  /* v2.3.3133: without the brew and `nb: 1` against a worker
                     with caps.pvpbrew, which multiplies by its own after the
                     clamp; as before against an older one (fightFood.js). */
                  dmgBase: _pvpClaim.dmgBase,
                  nb: _pvpClaim.nb,
                  /* v2.3.3260: a PERCENTAGE, which is what the worker has
                     always read -- the fraction (0.01) it was sent as made
                     the sword's crit 0.01% in a fight with a player.  A
                     worker with caps.pvpbalance rolls the crit itself. */
                  critChance: Math.round(critChance * 1000) / 10,
                  /* v2.3.1135: Longshot stretches PvE flight, but PvP
                     reach is hard-capped at the server's 250px clamp
                     (_resolvePvPAttack) — clamp here too so the claimed
                     range matches what the worker will honor. */
                  range: _pvpReach, /* v2.3.2592: melee reach claims its stat too, still clamped; v2.3.2790: x depth (the worker honours min(claim, 250), so claiming less is always safe) */
                  arc: wpnType.arc || SWING_ARC,
                  ts: Date.now(),
                  inDuel: !!S._inDuel,
                  /* v2.3.4361: a duel's swing names its foe, so the worker
                     lands it on them only (combat.js `onlyTarget`) -- never
                     on a bystander in the cone, which in No man's land gave
                     the swinger a red skull (the sweep's V6).  Absent outside
                     a duel: free-fire keeps its cone. */
                  target: duelSwingTarget(S) || undefined,
                  /* v2.3.3260: which swing (its own clock) -- the worker
                     lands one hit a swing (pvpbalance.js); an older one
                     ignores it */
                  sw: S.swingTimer,
                  /* v2.3.3260: the special swing says so, to a worker that
                     counts it only after the swipe it charged and lands one
                     hit a swing -- never to an older one (below). */
                  special: (_pvpBal && S._specialAttack) ? true : undefined,
                  /* v2.3.3264: the gem in the sword, as a monster is told
                     (monster_damage's `element`): a worker with
                     caps.pvpextras puts its status on the player it hit,
                     the same as on a monster.  An older one ignores it. */
                  element: _activeWpn.element1 || undefined,
                  /* v2.3.1302: kind tags the attack for the server's
                     per-kind range clamp.  Old servers ignore it. */
                  kind: 'melee'
                  /* v2.3.3133 (review): NO `special` here, on purpose  [v2.3.3260:
                     against an OLDER worker -- see `special` above].  This
                     send runs on every frame of the 400 ms sweep, and the
                     worker's lanes are what turn that into hits: an ordinary
                     claim gets one hit per 300 ms (two a swing), a special
                     one THREE per 1200 ms.  Marking the special swing put it
                     in that lane -- three hits at the special's ceiling, up
                     to 4.5x the swing before.  It stays held to the ordinary
                     ceiling, as it always was: a PvP balance call for the
                     owner (docs/specs/fight-food.md "Found, not changed"),
                     not a side effect of the brew. */
                });
              }
              /* ═══ v2.3.3267: AND EVERY ONE OF YOUR CLONES IN THE ARC ═══
                 The owner, after the first spar: "attacks need to hit the clone
                 even when you aren't locked on target".  A swing lands on each
                 of your sparring clones it reaches on this screen, as it lands
                 on each monster in its arc, locked or not: one claim a clone,
                 at most PVP_SWING.TRIES a swing (its own count, pvpSwing.js
                 `key`), the bearing to it and `target` naming it -- the worker
                 lands one hit a swing on each (pvpbalance.js) and nobody else
                 is touched by it (game/sparTargets.js).
                 v2.3.3268: and on every player you chose to attack (No man's
                 land's Attack: fightersInSwing), the same way. */
              var _sparSw = fightersInSwing(S, P.x, P.y, baseAngle, _pvpReach, wpnType.arc || SWING_ARC, PVP_SWING.SLACK_PX);
              for (var _spI = 0; _spI < _sparSw.length; _spI++) {
                var _spC = _sparSw[_spI];
                if (!pvpSwingClaimOk(S, S.swingTimer, Date.now(), true, _spC.id)) continue;
                S._pvpThreat = Date.now() + PVP_THREAT_DURATION;
                var _spClaim = pvpClaim(S, pDmg * specialMult2, _brewK);
                act('player_attack', {
                  id: S.myId, x: P.x, y: P.y,
                  angle: _spC.ang,
                  dmgBase: _spClaim.dmgBase, nb: _spClaim.nb,
                  critChance: Math.round(critChance * 1000) / 10,
                  range: _pvpReach, arc: wpnType.arc || SWING_ARC,
                  ts: Date.now(), inDuel: !!S._inDuel,
                  sw: S.swingTimer,
                  special: (_pvpBal && S._specialAttack) ? true : undefined,
                  element: _activeWpn.element1 || undefined,
                  kind: 'melee',
                  target: String(_spC.id)
                });
                if (typeof window !== 'undefined') {
                  /* QA probe (mp-sparfight): the claims a swing sent at clones */
                  var _spq = window.__btSparClaims || (window.__btSparClaims = []);
                  _spq.push({ at: Date.now(), id: String(_spC.id), sw: S.swingTimer, locked: !!(S.lockedTarget && String(S.lockedTarget.id) === String(_spC.id)) });
                  if (_spq.length > 60) _spq.shift();
                }
              }
              /* ═══ v2.3.3316: ...AND A PLAYER IT REACHES WHOM YOU HAVE NOT CHOSEN ASKS ═══
                 The owner: "Attacks without locking on target did not pop up the
                 window for attack ignore etc."  A stray SHOT through such a player
                 asked "Attack <name>?" (projectiles.js _nmlStrayShot); a swing at
                 them -- the sword is the game's first weapon -- did nothing and
                 asked nothing.  It asks now, by the shot's rules (game/nmlAsk.js),
                 over the reach and arc this swing's claims use.  The swing still
                 does them nothing: a blow lands on a player only once you choose
                 Attack. */
              try { nmlSwingAsk(S, P.x, P.y, baseAngle, _pvpReach, wpnType.arc || SWING_ARC, PVP_SWING.SLACK_PX); } catch (_nsa) { /* asking is never worth a frame */ }
            }
            /* ═══ v2.3.1742: ONLY PAINT A HIT WE ACTUALLY THREW ═══
               Owner: "it looked like my attacks were damaging them."

               This block had NO gate of any kind.  Every swing, in every
               zone, sprayed blood particles, played the sword-hit sound,
               shook the screen and pushed a "HIT" popup over EVERY other
               player inside the arc — teammates included, in town, with no
               duel and no lock.  The damage broadcast a few lines above is
               correctly gated (a duel, or a deliberate tap-lock on that
               player); the picture of the damage was not.  So a co-op pair
               standing shoulder to shoulder saw each other getting hit on
               every swing while nothing was being sent.

               Gated on the SAME condition as the broadcast, and additionally
               on the target actually being the one attacked: free-fire aims
               at a locked player, so painting a hit on a bystander who
               merely stood in the arc was never right either.

               The server is the authority on whether the damage lands
               (_pvpAllowed, which since v2.3.1742 refuses party members);
               this only decides what the attacker is shown. */
            /* Recomputed from S rather than reusing the broadcast block's
               `pvpLocked` / `inSafeZone`: those are `var`s declared inside an
               `if (S.channel)` above, so they are merely HOISTED here and
               read undefined whenever that block did not run.  Mirroring the
               same expression locally keeps the picture and the packet on one
               rule without depending on which branch executed. */
            var _pvpLockRef = S.lockedTarget && S.lockedTarget.type === 'player' && S.lockedTarget.ref;
            var _pvpSafe = (ZONES[S.currentZone] || {}).safe;
            var _pvpPaintOk = !!(S._inDuel || (!_pvpSafe && _pvpLockRef));
            var _pvpPaintId = _pvpLockRef ? String(S.lockedTarget.id) : null;
            Object.entries(S.others).forEach(function (_ref17) {
              var _ref18 = _slicedToArray(_ref17, 2),
                pid = _ref18[0],
                o = _ref18[1];
              /* v2.3.3267: your sparring clones take the swing whatever is
                 locked (the claims above), so they show it the same way --
                 v2.3.3268: and the players you chose to attack */
              var _pvpClone = isLiveFighter(S, pid);
              if (!_pvpPaintOk && !_pvpClone) return;
              if (_pvpPaintId && String(pid) !== _pvpPaintId && !_pvpClone) return;
              if (o._hitThisSwing) return;
              var oDist = Math.sqrt(Math.pow(o.x - P.x, 2) + Math.pow(o.y - P.y, 2));
              if (oDist > SWING_RANGE * meleeRangeMult(S.rpg)) return; /* v2.3.2592; v2.3.2790 x depth */
              var oAngle = Math.atan2(o.y - P.y, o.x - P.x);
              var aDiff = oAngle - baseAngle;
              while (aDiff > Math.PI) aDiff -= Math.PI * 2;
              while (aDiff < -Math.PI) aDiff += Math.PI * 2;
              if (Math.abs(aDiff) < SWING_ARC / 2) {
                o._hitThisSwing = true;
                BT_AUDIO.swordHit({ vol: 0.55 }, 'flesh');  /* v2.3.2452 */
                var pvpKbA = Math.atan2(o.y - P.y, o.x - P.x);
                for (var _pp = 0; _pp < 12; _pp++) S.hitParticles.push({
                  x: o.x + (Math.random() - .5) * 6,
                  y: o.y + (Math.random() - .5) * 6,
                  vx: Math.cos(pvpKbA + (Math.random() - .5) * 1.5) * (1 + Math.random() * 3),
                  vy: Math.sin(pvpKbA + (Math.random() - .5) * 1.5) * (1 + Math.random() * 3) - 1,
                  life: 1,
                  color: ['#cc2233', '#aa1122'][Math.floor(Math.random() * 2)],
                  size: 1.5 + Math.random() * 2
                });
                S.screenShake = 3;
                pushDmgPopup(S, o.x, o.y - 20, 'HIT', '#fff');
              }
            });
          }
          finishExpiredSwing(S);

          /* Keep the playtime checkpoint, sharing a pending combat save. */
          if (!S._rpgSaveTimer) S._rpgSaveTimer = 0;
          S._rpgSaveTimer++;
          if (S._rpgSaveTimer % 180 === 0) saveRpgSoon();
        }
}
