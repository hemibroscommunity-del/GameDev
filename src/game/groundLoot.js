/* ═══ GROUND-LOOT PICKUP — magnetism, claim/pickup, sparkle + level-up burst ═══ */
/* v2.3.812: moved verbatim from the game loop in src/ui/BroTown.jsx
   (REBUILD-PLAN Phase 8, slice 4; behavior-frozen). Runs once per frame
   after the monster-combat pass. The whole `if (S.groundLoot)` body: the
   `S.groundLoot.filter(loot => ...)` that expires stale piles, applies
   loot magnetism, gates multiplayer recipient claims, awards coins/xp/
   items/shards on pickup, fires the pickup sparkle + level-up burst, and
   keeps piles visible through the post-pickup despawn delay.
   Captures (depth-aware scope scan; build can't run in this env): `P` is
   the player; `pixiRef`, `setRpgState`, `setLevelUpMsg` arrive via deps;
   everything else is a module import below. S is stateRef.current. */
import { BT_AUDIO, WEAPON_STASH_MAX, WEAPON_TYPES, ZONES, meetsStatReq } from '@/data/index.js';
import { isRemnantSkull, remnantInvKey } from '@/data/monsterVariants.js';
import { shardByKey } from '@/data/shards.js';
import { pushHudPopup } from '@/ui/XpFlyOverlay.jsx';
import { _objectSpread } from '@/lib/babelHelpers.js';

import { pushDmgPopup } from '@/game/combatHelpers.js';
import { cue } from '@/game/eventSounds.js'; /* v2.3.3462: a pile that is not yours, heard */
import { celebrateLevelUps } from '@/game/levelCelebration.js';
import { saveRpgSoon } from '@/game/rpgSave.js'; /* v2.3.1356 */
import { amLootRecipient, mayAsk } from '@/game/lootAsk.js'; /* v2.3.4364: one "may I ask" for the hand and the pet */
import { dropWaitsForYou } from '@/game/itemDrop.js'; /* v2.3.3473: your own drop, left alone until you step off it */
import { act } from '@/game/actions.js';   /* v2.3.5188: the page's requests leave through the action door (card K PR 7) */
import { syncRpgState } from '@/networking/rpgSync.js';   /* v2.3.7181: coalesced React transition */
export function updateGroundLootPickup(S, deps) {
  /* v2.3.7181: skip empty groundLoot and compact in-place (zero per-frame array allocation) */
  if (!S.groundLoot || !S.groundLoot.length) return;
  var P = S.player;
  var pixiRef = deps.pixiRef,
    setRpgState = deps.setRpgState,
    setLevelUpMsg = deps.setLevelUpMsg;
  var _glArr = S.groundLoot;
  var _glNow = Date.now();
  var _glW = 0;
  for (var _gli = 0; _gli < _glArr.length; _gli++) {
    var loot = _glArr[_gli];
    if (_stepGroundLoot(loot, S, P, pixiRef, setRpgState, setLevelUpMsg, _glNow)) {
      _glArr[_glW++] = loot;
    }
  }
  if (_glW !== _glArr.length) {
    _glArr.length = _glW;
    S.groundLoot = _glArr;
  }
}

function _stepGroundLoot(loot, S, P, pixiRef, setRpgState, setLevelUpMsg, _glNow) {
            /* Expire after 60 seconds (death drops use their own expiry
               timer; fodder slime + variant remnants persist forever
               until picked up — pickup-only inventory item, players
               shouldn't lose them to a 60 s clock). */
            if (loot.isDeathDrop && loot.expiry && _glNow > loot.expiry) return false;
            if (loot._expired) return false;
            /* v2.3.189: post-pickup despawn delay -- pile remains visible
               for 0.75 s after the pickup fires so the player's pickup
               animation has time to play before the pile pops out. */
            if (loot._collected && loot._despawnAt && _glNow > loot._despawnAt) {
              try { if (pixiRef.current && pixiRef.current.disposeLootRef) pixiRef.current.disposeLootRef(loot); } catch (_e) {}
              return false;
            }
            if (!loot.isDeathDrop && !isRemnantSkull(loot.skull) && _glNow - loot.ts > 60000) return false;
            /* v2.3.3476: a corpse picks nothing up.  Lying on its own death
               pile it asked for it the moment it landed, the worker said yes
               (it read the phone's own "alive" flag: server/src/index.js
               _handleLootPickup, which now asks `dying`) and the respawn's
               wipe then took the items out of the bag for good.  The pile
               waits, magnet and all, for the player to walk back to it. */
            if (S._dying) return true;
            /* v2.3.189: pickup origin 15 px above the player center so the
               trigger zone reads as "around the body" instead of "at the
               feet" (user said the area felt 15 px too low). */
            var _pickupOriginY = P.y - 15;
            var lDist = Math.sqrt(Math.pow(P.x - loot.x, 2) + Math.pow(_pickupOriginY - loot.y, 2));
            /* v2.3.1161: anchor = the pile's TRUE (server) position,
               stamped before magnetism ever mutates loot.x/y.  The pull
               below used to re-anchor on the pulled position each frame,
               so a slowly-walking player could drag a pile arbitrarily
               far from where the server thinks it is — then the pickup
               request (validated server-side against the ORIGINAL spot)
               came back "out of range" with the loot visibly at their
               feet (the snowman playtest report).  Magnetism is now
               render-only: it engages by anchor distance, so the visual
               pile can never stray farther than the magnet range from
               the position the server validates. */
            if (loot._sx === undefined) { loot._sx = loot.x; loot._sy = loot.y; }
            var sDist = Math.sqrt(Math.pow(P.x - loot._sx, 2) + Math.pow(_pickupOriginY - loot._sy, 2));
            /* v2.3.3473: your own drop lands at your feet -- inside the 20 px
               below -- so it waits, magnet and all, until your boots have once
               been DROP_LEAVE_PX from it (game/itemDrop.js); then walking back
               onto it takes it back, as with any pile of yours */
            if (dropWaitsForYou(S, loot, sDist)) return true;

            /* v2.3.254: skip magnetism only for the variants with the
               same-frame splat-vacuum risk (raw slime fodder + fireGoblin).
               v2.3.253 tried isFodderLike here but that also matches
               mummy / skeleton (both baseArchetype: 'fodder'), so the
               intended pull-in for mummy-area coins never actually
               restored -- user still had to walk within 20 px exactly.
               isRemnantSkull is still used for the 100 ms render-delay
               gate below so all splat/drop animations get to play. */
            var _isFodder = loot.skull === 'fodder' || loot.skull === 'fireGoblin';
            var _isRemnant = isRemnantSkull(loot.skull);
            /* MP: only magnetize loot the player can actually pick up.
               Previously every pile within 50 px got pulled toward the
               player, then sat stuck at ~20 px because the recipient
               gate below blocked pickup -- looked like own-coin pickup
               was broken (v2.3.136 bug report). */
            /* Death drops: owner-only until ownerOnlyUntil, then anyone
               in zone may claim until expiry.  Flip the recipient check
               to true once the free-for-all window opens so non-owners
               get magnetism + skip the bounce-back. */
            /* v2.3.4364: the rule the pet asks too (game/lootAsk.js) */
            var _amPileRecipient = amLootRecipient(loot, S.myId, Date.now());
            /* ═══ LOOT MAGNETISM — pull toward player when close ═══ */
            var magnetRange = 50;
            /* v2.3.948: fodder/fireGoblin coins were excluded from magnetism to
               avoid the "splat-vacuum" (the coin flying to the player on the same
               frame the death splat plays).  But with no pull-in they required an
               exact ~20px approach, so they often read as "out of range" while
               other loot pulled in — the coin-pickup bug.  Let them magnetize too,
               just gated behind a 220ms delay so the splat finishes first. */
            var _magnetReady = !_isFodder || (Date.now() - (loot.ts || 0) > 220);
            /* v2.3.1161: gate on the ANCHOR distance (see above) so the
               pull can't compound frame-over-frame into an unbounded
               drag; lDist still bounds the inner edge so the pile stops
               crawling once it visually reaches the player. */
            /* ═══ v2.3.2545: "THE MAGNET HAS IT" IS ONE FACT, NAMED ONCE ═══
               The pull below and the pickup request further down are the two
               halves of the same event -- the pile is committed to this
               player -- and they used to be written as two unrelated
               conditions that happened to overlap.  Naming it once is what
               lets the request fire on the same frame the pull starts (see
               the request block below) instead of half a second later. */
            var _magnetHolds = _magnetReady && _amPileRecipient && sDist < magnetRange;
            /* v2.3.2545: the pull no longer stops dead on `_collected`.  The
               credit arrives while the coin is still in flight now, and the
               pile stays on screen for its 0.5 s despawn delay -- without
               this the sprite froze in mid-air for that half second and then
               blinked out, which reads worse than the old late pickup did.
               It finishes its trip into the player instead. */
            if (_magnetHolds && lDist > 20) {
              /* v2.3.2490: THREE FAULTS IN ONE LINE.  The pull used to be
                 `(1 - lDist / magnetRange) * 3` with no clamp at either end.
                 Once the VISUAL pile sat farther than magnetRange from the
                 player that term went NEGATIVE and the "magnet" pushed the
                 pile AWAY, accelerating as it went (-3 px/frame at 100 px,
                 -6 at 150) for as long as the player stayed near the anchor
                 -- which is exactly what fighting on the spot looks like.
                 That is the "coins I cannot pick up" report: the server
                 validates a pickup against the pile's ANCHOR
                 (server/src/index.js _handleLootPickup, LOOT_PICKUP_RANGE
                 160), so a pile that has run 160 px from its anchor can
                 never be granted again -- the player chases the sprite, the
                 worker measures the spot, every request comes back
                 out-of-range.  A melee dash is the reliable way in:
                 DASH_STOP_PX is 46 and magnetRange is 50, so a dash kill
                 parks the player right on the sign change and any small
                 step flips lDist across it.
                 Faults 2 and 3: the strength was applied PER FRAME (2.4x
                 stronger on a 144Hz desktop than on the phone this game is
                 built for -- the v2.3.1771 class), and it could overshoot
                 the player on a long frame.  Clamped, dt-scaled, and given
                 a floor of 0.35 (about 1 px/frame at 60Hz) so the pull
                 CONVERGES from outside magnetRange instead of stalling at
                 zero.  That floor also pulls harder at the outer edge than
                 the old curve did -- 1.05 px/frame instead of 0.24 at 46 px
                 -- which is deliberate: 46 px is DASH_STOP_PX, so it is
                 exactly where a dash kill parks the player, and it is the
                 distance the owner's "it just won't pick up" reports are
                 about.  Inside ~33 px the curve is unchanged. */
              var _pullK = Math.max(0.35, 1 - lDist / magnetRange);
              var pullStrength = Math.min(_pullK * 3 * (S._dtScale || 1), lDist);
              var pullAngle = Math.atan2(P.y - loot.y, P.x - loot.x);
              loot.x += Math.cos(pullAngle) * pullStrength;
              loot.y += Math.sin(pullAngle) * pullStrength;
            }
            /* v2.3.2490: HARD INVARIANT, enforced rather than assumed.  The
               v2.3.1161 comment above already CLAIMS this ("the visual pile
               can never stray farther than the magnet range from the
               position the server validates") and the code never enforced
               it: the anchor gated when the pull RAN, not how far it could
               carry the sprite.  Anchor distance is the only distance the
               worker will ever measure, so clamp the drift here, every
               frame, for every pile -- including one that arrived drifted
               (an older build's runaway surviving in a live session).
               magnetRange, not LOOT_PICKUP_RANGE: 50 px is the design
               intent and leaves the whole 160 px budget for the things the
               client cannot control (the pile spawns at the monster's
               centre, and the server's view of the player lags the move
               throttle).  The projection only ever shaves a fraction of a
               pixel in normal play, because the pull above is <= 3 px. */
            var _driftX = loot.x - loot._sx,
              _driftY = loot.y - loot._sy;
            var _drift = Math.sqrt(_driftX * _driftX + _driftY * _driftY);
            if (_drift > magnetRange) {
              var _homeK = magnetRange / _drift;
              loot.x = loot._sx + _driftX * _homeK;
              loot.y = loot._sy + _driftY * _homeK;
              /* lDist is stale the moment the pile moves, and every gate
                 below (the not-yours beep, the pickup trigger) reads it. */
              lDist = Math.sqrt(Math.pow(P.x - loot.x, 2) + Math.pow(_pickupOriginY - loot.y, 2));
            }
            /* Pickup gate matches the render delay (0.1 s) so the
               splat is on-screen and visible before it can be picked
               up — otherwise the player walks over the spot during the
               death anim and the invisible loot vanishes silently.
               Kept on the full remnant set since mummy / skeleton drop
               animations should also play before pickup. */
            if (_isRemnant && Date.now() - (loot.ts || 0) < 100) return true;
            /* Safe zones never legitimately have loot piles -- if a
               stale pile leaked through (cross-zone server snapshot),
               drop it silently rather than beeping at the player every
               time they walk past (v2.3.136 town-loot bug report). */
            var _curZoneCfgPK = ZONES[S.currentZone];
            if (_curZoneCfgPK && _curZoneCfgPK.safe) return false;
            /* Multiplayer recipient gate: monster_kill loot piles carry a
               `recipients` list of player ids who can claim the drop.
               Non-recipients walk over without picking up; the pile stays
               on screen so the rightful owner can come grab it.  Plays a
               soft "not yours" beep once per pile per player. */
            if (lDist < 20 && !_amPileRecipient) {
              if (!loot._notYoursBeeped) {
                loot._notYoursBeeped = true;
                cue('denied', 0.6);   /* v2.3.3462: the owner's "denied" tick, softly (a beep(), silent since v2.3.1103) */
              }
              return true;
            }
            /* Server-authoritative loot: when a recipient walks into a
               worker-owned pile, send a loot_pickup request and wait
               for the server's loot_credit reply (which both grants
               the share and despawns the pile locally via
               _applyLootCredit).  Keep the pile visible until then so
               there's no ghost-state if the request fails. */
            /* ═══ v2.3.2545: ASK WHEN THE MAGNET TAKES IT, NOT WHEN THE
                   SPRITE ARRIVES ═══
               Owner: "the coin sound lands too late when picking up coins."

               The sound is played from _applyLootCredit (wsClient.js) when the
               WORKER confirms the credit, and that is deliberate -- it is the
               only moment the game knows the coins are really yours, so it can
               never ring for a pickup that did not happen.  What was late was
               not the sound, it was the ASK.

               MEASURED: the magnet engages at 50 px from the pile's anchor and
               the request only went out once the SPRITE was inside 20 px.  The
               pull is floored at 0.35 (v2.3.2490), i.e. ~1.05 px per frame at
               the outer edge, so crossing that last 30 px takes about 30
               frames -- half a second at 60 Hz, longer on a phone -- during
               which the player has already watched the coin fly at them and is
               waiting for something to happen.  The network round trip the
               sound also waits for is a few tens of milliseconds next to that.

               So the request goes out on the frame the magnet TAKES the pile.
               This is not a wider pickup radius in disguise: the pull
               converges from anywhere inside the magnet range, so every pile
               the magnet holds today is already collected a moment later --
               the set of pickups does not change, only when they are asked
               for.  The one behaviour that does change is in the player's
               favour: a pile the magnet had hold of when you turned and walked
               off is now yours instead of being left behind.

               Nothing about AUTHORITY moves.  The worker still checks the
               recipient list, the zone, death, the claim flags and its own
               160 px range (LOOT_PICKUP_RANGE, measured from the anchor) --
               and 50 px from that anchor is deep inside 160, so asking here
               asks from a position the worker can actually grant.

               DEATH PILES KEEP THE 20 px TRIGGER, deliberately.  A death drop
               carries no recipient list on the client (null is what lets
               anyone walk over it once the free-for-all window opens), so the
               client cannot tell whose bag it is -- only the worker can, and
               its answer for someone else's is `not-recipient`, which
               v2.3.2490 treats as a permanent no and drops the local pile on.
               Asking early would make another player's bag vanish off your
               screen from 50 px out instead of 20.  The coin sound this is
               for is a kill-pile sound; there is nothing to gain here. */
            var _askNow = lDist < 20 || (_magnetHolds && !loot.isDeathDrop);
            if (_askNow && !loot._collected && loot._serverLoot && loot.lootId) {
              /* Watchdog: if the server never replied with loot_credit
                 (network drop, bot rejection, etc.), the pile would sit
                 forever with _pickupPending=true. After 5 s clear the
                 flag so the next within-range tick can re-send. */
              if (loot._pickupPending && loot._pickupSentAt && Date.now() - loot._pickupSentAt > 5000) {
                loot._pickupPending = false;
              }
              /* v2.3.2327: ...and honour the fast re-arm an out-of-range
                 refusal sets (wsClient's loot_pickup_rejected).  Without this
                 the flag cleared but the very next tick re-sent instantly,
                 which is a send loop rather than a retry. */
              /* v2.3.4364: ...and the one rule the pet's vacuum asks too
                 (game/lootAsk.js: not dying, not collected, mine, and not
                 before an early refusal's one retry) */
              if (!loot._pickupPending && Date.now() >= (loot._pickupRetryAt || 0) &&
                  mayAsk(loot, S.myId, Date.now(), { dying: !!S._dying })) {
                loot._pickupPending = true;
                loot._pickupSentAt = Date.now();
                if (S.channel) {
                  try { act('loot_pickup', { lootId: loot.lootId, zone: S.currentZone }); } catch (e) {}   /* v2.3.5188: through the action door (actions.js) */
                }
              }
              return true;
            }
            if (lDist < 20 && !loot._collected) {
              /* Pickup freeze — 0.5s lock + face camera, immersion + lets pet vacuum nearby loot */
              S._lootFreezeUntil = Date.now() + 500;
              P.dir = 'down';
              /* §4.6 Weapon drop pickup — equip if better, stash otherwise */
              if (loot.isWeapon && loot.weapon) {
                var _WEAPON_TYPES$drop$ty2, _WEAPON_TYPES2;
                var drop = loot.weapon;
                var wpnDef = WEAPON_TYPES[drop.type];
                var isRanged = wpnDef.type === 'ranged';
                var current = isRanged ? S.rpg.rangedWeapon : S.rpg.weapon;
                var dropPower = drop.tierMult * (((_WEAPON_TYPES$drop$ty2 = WEAPON_TYPES[drop.type]) === null || _WEAPON_TYPES$drop$ty2 === void 0 ? void 0 : _WEAPON_TYPES$drop$ty2.base) || 30);
                var curPower = ((current === null || current === void 0 ? void 0 : current.tierMult) || 1) * (((_WEAPON_TYPES2 = WEAPON_TYPES[(current === null || current === void 0 ? void 0 : current.type) || 'greatsword']) === null || _WEAPON_TYPES2 === void 0 ? void 0 : _WEAPON_TYPES2.base) || 30);
                var canEquipDrop = meetsStatReq(S.rpg, drop, drop.type);
                if (dropPower >= curPower && canEquipDrop) {
                  /* Better weapon — equip and stash the old one */
                  if (current && current.name) {
                    if (!S.rpg.weaponStash) S.rpg.weaponStash = [];
                    if (S.rpg.weaponStash.length < WEAPON_STASH_MAX) S.rpg.weaponStash.push(_objectSpread({}, current));else {
                      var _WEAPON_TYPES$sold$ty;
                      /* Stash full — auto-sell the oldest stashed weapon */
                      var sold = S.rpg.weaponStash.shift();
                      var sv = Math.ceil((sold.tierMult || 1) * (((_WEAPON_TYPES$sold$ty = WEAPON_TYPES[sold.type]) === null || _WEAPON_TYPES$sold$ty === void 0 ? void 0 : _WEAPON_TYPES$sold$ty.base) || 30) * 0.5);
                      S.rpg.coins += sv;
                    }
                  }
                  if (isRanged) S.rpg.rangedWeapon = drop;else S.rpg.weapon = drop;
                  pushDmgPopup(S, loot.x, loot.y - 20, 'EQUIPPED: ' + drop.name, loot.tierColor || '#fff');
                  BT_AUDIO.collect();
                  if (drop.tier === 'fusion' || drop.tier === 'shift') {
                    BT_AUDIO.beep(523, 0.1, 0.08, 'sine');
                    setTimeout(function () {
                      return BT_AUDIO.beep(659, 0.1, 0.08, 'sine');
                    }, 100);
                    setTimeout(function () {
                      return BT_AUDIO.beep(784, 0.15, 0.1, 'sine');
                    }, 200);
                  }
                } else {
                  /* Weaker drop — stash it for later comparison */
                  if (!S.rpg.weaponStash) S.rpg.weaponStash = [];
                  if (S.rpg.weaponStash.length < WEAPON_STASH_MAX) {
                    S.rpg.weaponStash.push(drop);
                    pushDmgPopup(S, loot.x, loot.y - 20, 'STASHED: ' + drop.name, '#8B9695');
                  } else {
                    /* Stash full — auto-sell */
                    var sellValue = Math.ceil(dropPower * 0.5);
                    S.rpg.coins += sellValue;
                    if (S.rpg._compStats) S.rpg._compStats.totalGoldEarned += sellValue;
                    pushDmgPopup(S, loot.x, loot.y - 20, '+' + sellValue + 'G (sold)', '#f5c542');
                  }
                  BT_AUDIO.beep(400, 0.05, 0.08, 'sine');
                }
                setRpgState(_objectSpread({}, S.rpg));
                saveRpgSoon(); /* v2.3.1356: debounced -- pack-kill loot showers fire this per pile */
                /* v2.3.189: mark for delayed despawn instead of
                   immediate dispose; the top-of-filter check fires
                   the dispose after 0.75 s so the pickup animation
                   has time to play. */
                loot._collected = true;
                loot._despawnAt = Date.now() + 500;
                return true;
              }

              /* §5.5 Death drop recovery — pick up scattered inventory items */
              if (loot.isDeathDrop && loot.deathItems) {
                if (!S.rpg.inventory) S.rpg.inventory = {};
                var recoveredCount = 0;
                loot.deathItems.forEach(function (item) {
                  S.rpg.inventory[item.key] = (S.rpg.inventory[item.key] || 0) + item.qty;
                  recoveredCount += item.qty;
                });
                pushDmgPopup(S, loot.x, loot.y - 20, 'RECOVERED ' + recoveredCount + ' items!', '#3dd497');
                if (!S.rpg._questFlags) S.rpg._questFlags = {};
                S.rpg._questFlags.recoveredDeathDrop = true;
                BT_AUDIO.collect();
                BT_AUDIO.beep(523, 0.08, 0.08, 'sine');
                setTimeout(function () {
                  return BT_AUDIO.beep(659, 0.08, 0.08, 'sine');
                }, 80);
                setTimeout(function () {
                  return BT_AUDIO.beep(784, 0.1, 0.1, 'sine');
                }, 160);
                setRpgState(_objectSpread({}, S.rpg));
                saveRpgSoon(); /* v2.3.1356: debounced -- pack-kill loot showers fire this per pile */
                /* v2.3.189: mark for delayed despawn instead of
                   immediate dispose; the top-of-filter check fires
                   the dispose after 0.75 s so the pickup animation
                   has time to play. */
                loot._collected = true;
                loot._despawnAt = Date.now() + 500;
                return true;
              }

              /* Legacy local-pickup path -- runs for dungeons / SP /
                 any zone the worker doesn't model.  Server-authoritative
                 piles bail above via the loot_pickup request path and
                 never reach here.  No cross-client broadcast needed
                 (no other contributors share this drop without the
                 server). */
              S.rpg.coins += loot.coins || 0;
              if (loot.coins && S.rpg._compStats) S.rpg._compStats.totalGoldEarned += loot.coins;
              if (loot.skull && S.rpg.inventory) {
                /* v2.3.1673: one shared resolver with the server (see
                   remnantInvKey).  The chain that used to live here fell
                   through to the raw variant name, so a Verdant Wilds moss
                   slime credited a 'mossSlime' key nothing reads. */
                var _invKey = remnantInvKey(loot.skull);
                S.rpg.inventory[_invKey] = (S.rpg.inventory[_invKey] || 0) + 1;
              }
              if (loot.shard && S.rpg.inventory) {
                S.rpg.inventory[loot.shard] = (S.rpg.inventory[loot.shard] || 0) + 1;
                var _pickedShard = shardByKey(loot.shard);
                pushDmgPopup(S, loot.x + 12, loot.y - 22, '+ ' + (_pickedShard ? _pickedShard.label : 'Shard'), (_pickedShard && _pickedShard.color) || '#cce6ff');
              }
              if (loot.skull) {
                if (!S.rpg.skulls) S.rpg.skulls = {};
                S.rpg.skulls[loot.skull] = (S.rpg.skulls[loot.skull] || 0) + 1;
              }
              if (loot.coins) pushHudPopup(S, { target: 'goldIcon', text: '+' + loot.coins + ' G', color: '#f5c542' });
              BT_AUDIO.beep(500, 0.06, 0.1, 'sine');
              /* ═══ LOOT PICKUP SPARKLE — gold/blue particles burst upward ═══ */
              for (var lsp = 0; lsp < 8; lsp++) {
                var lspA = lsp / 8 * Math.PI * 2;
                S.hitParticles.push({
                  x: loot.x,
                  y: loot.y,
                  vx: Math.cos(lspA) * (1 + Math.random() * 2),
                  vy: -1.5 - Math.random() * 3,
                  life: 0.6,
                  color: lsp % 2 === 0 ? '#f5c542' : '#60a5fa',
                  size: 1.5 + Math.random()
                });
              }
              /* Check level up.
                 v2.3.910: combat level is DERIVED (set in recalcDerived
                 inside addBuildProg above), so we no longer increment it
                 here.  v2.3.1342: the burst body moved to the shared
                 celebrateLevelUps (levelCelebration.js) — the Build
                 sheet's spend path is a level-up site now too. */
              celebrateLevelUps(S, S.rpg, { setLevelUpMsg: setLevelUpMsg, burstAt: P });
              syncRpgState(setRpgState, S.rpg);
              saveRpgSoon(); /* v2.3.1356: debounced -- see rpgSave.js */
              /* v2.3.138: explicit Pixi dispose for the picked-up pile.
                 The orphan sweep would catch this next frame, but
                 intermittently the coin sprite was sticking on the
                 ground after the gold was credited (user-reported on
                 desert-winds mummy drops). Direct ref-dispose closes
                 that race regardless of whether the pile has a lootId. */
              /* v2.3.189: delayed despawn; see top-of-filter dispose. */
              loot._collected = true;
              loot._despawnAt = _glNow + 500;
              return true; /* keep visible for 0.75 s after pickup */
            }
            return true;
}
