/* ═══ GAME EVENTS — the server/peer event dispatcher (40+ message types) ═══ */
import { lockOntoDuelOpponent } from '@/game/duelLock.js'; /* v2.3.2145 */
import { settleOwnAccept, declineDropsDuel } from '@/game/duelPending.js'; /* v2.3.4361: the phantom duel */
import { DMG_CRIT_COLOR } from '@/rendering/systems/effectsRenderer.js'; /* v2.3.2212: one crit colour, every door */
/* v2.3.783: _processGameEvent moved verbatim from the inline WS client in
   src/ui/BroTown.jsx (REBUILD-PLAN Phase 4, behavior-frozen). It handles
   both batched `tick.events` entries and direct sends (see
   docs/WIRE-PROTOCOL.md for the full message inventory).
   Closure captures became explicit:
   - module imports below (data tables, variant helpers, combat/chat
     helpers, babel runtime) per the extracted-module rule — never rely on
     the globalThis copies;
   - React setters + the effect-scoped _buildServerPile arrive via `deps`
     (destructured to the original names so the body is untouched).
   S is stateRef.current. */
import { _onBroNonce, _onBroResult, broCountOf } from './broWallet.js'; /* v2.3.1576; v2.3.3255: + the count */
import { shopBus } from '../ui/mobile/shopBus.js';   /* v2.3.2050 */
import { aceFlipBus } from '@/ui/mobile/aceFlipBus.js'; /* v2.3.2618 */
import { capeStatusBus } from '../ui/mobile/capeStatusBus.js'; /* v2.3.2118 */
import { storeToastBus } from '../ui/mobile/storeToastBus.js'; /* v2.3.2476 */
import { BT_AUDIO, ZONES, TILE, CLAN_WAR_REWARDS, createDefaultCompStats, recalcDerived, PVP_THREAT_CONSENT_MS, updateZoneDimensions, generateZoneMap, trainDefense, getGuildRank, SKILL_GUILDS } from '@/data/index.js';
import { localSkull, MONSTER_VARIANTS, maybeTransformMonster, isRemnantSkull, xpMultFor } from '@/data/monsterVariants.js';
import { waterBlowKind } from '@/data/waterAttack.js';   /* v2.3.4355: which water a frog's blow throws */
import { toDisplayDamage, toDisplayHitDamage, GS_OUTER_RADIUS, GS_FORWARD_ARC } from '@/data/gameSystems.js'; /* v2.3.2520: the display damage scale (§5.8 D1); v2.3.2730: + a peer's swing reach */
import { prog3Live } from '@/data/prog3.js'; /* v2.3.1727: the kill-XP popup is a legacy number under prog3 */
/* v2.3.1734: Element Burst paints the element's status onto the local
   monster objects (the server owns statuses and never syncs them) — see
   the element_nova case. */
import { rememberElementField } from '@/game/elementSpecialFields.js';
import { ELEMENTS } from '@/data/elements.js';
import { fillWords } from '@/data/words.js';   /* v2.3.5197: the words rule (the mail's note from its template) */
import { applyLocalRespawn } from '@/game/respawn.js'; /* v2.3.4363: the one stand-up */
import { refillPools } from '@/game/phoneDeath.js'; /* v2.3.4363 */
import { STATUS_DEFS, applyStatus, COLLISION_TABLE /* v2.3.3264: a collision on a player, by its name */ } from '@/data/gameSystems.js';
import { rollMonsterShard } from '@/data/shards.js';
import { shotStyleOf } from '@/data/monsterShots.js'; /* v2.3.3343: a monster's throw sounds like its ball */
import { attackBlockPoint } from '@/data/worldProps.js'; /* v2.3.2699: a snowball stops where the worker's own line meets a prop */
import { isWearingArmor } from '@/rendering/gearCatalog.js'; /* v2.3.1598: armoured-hit SFX check */
import { queueBlood } from '@/rendering/worldFx.js'; /* v2.3.2712: blood thrown away from the blow */
import { applyElemHit, applyHitShove, elemLook, hitElementLook, isBurnTick, tickKind } from '@/game/elemHits.js'; /* v2.3.2996: a monster's hit carries its element; v2.3.3014: + the poison's and the storm's ticks; v2.3.3264: + a player's blow's shove */
import { echoHitSfx, heroHitSfx, earVol, deathVol, shotHitMe } from '@/game/hitSounds.js'; /* v2.3.3001: hits nobody here played, heard; a ball's blow not a sword's; v2.3.3248: a far death, slam or blast heard and felt by distance; v2.3.3343: + was a blocked blow the ball */
import { slimeBlastAftermath } from '@/game/slimeBlast.js'; /* v2.3.3679: a slime's blast breaks the trees near it and leaves soot */
import { cue, cueAt, peerShare, cuePeer, cueLater } from '@/game/eventSounds.js'; /* v2.3.3343: the missing sounds, from recordings already in the game; v2.3.3523: + cueLater, a peer's shot */
import { localBlockApplies, applyPeerShieldEdge } from '@/game/shieldCopies.js'; /* v2.3.4405: the fallback block in a server zone; a peer's shield edge in any zone */
import { hurtGrunt } from '@/game/ownSounds.js'; /* v2.3.3462: your hurt grunt (the owner's recordings) */
import { peerJump } from '@/game/jump.js'; /* v2.3.3017: another player's jump */
import { peerShotFlight } from '@/game/peerShots.js'; /* v2.3.3266: another player's shot at their speed and reach */
import { ARROW_SPEED_PX } from '@/game/projectiles.js'; /* v2.3.3266: ...the bow's own speed */
import { shotAimFromWire } from '@/game/shotGround.js'; /* v2.3.3501: what a peer's shot is fired at */
import { BOW_VOLLEY } from '@/game/bowVolley.js'; /* v2.3.3266: ...and the volley's */
import { STAFF_ORB_SPEED_PX } from '@/data/gameSystems.js'; /* v2.3.6986: a bolt's 5 px a tick */
import { rangedBasePx } from '@/data/rangedReach.js'; /* v2.3.3266: ...and where an arrow comes down; v2.3.6986: as this worker flies it (caps.shortRanged: 300 px) */
/* v2.3.3266: the game's numbers peerShots.js works with, one copy of each --
   read on first use, never while the modules are still being loaded */
var _peerShotGame = null;
function peerShotGame() {
  /* v2.3.6986: made again when the worker's reach changes (a state_sync's caps.shortRanged) */
  var reach = rangedBasePx();
  return (_peerShotGame && _peerShotGame.reachPx === reach) ? _peerShotGame
    : (_peerShotGame = Object.freeze({ arrowPx: ARROW_SPEED_PX, reachPx: reach, volleyK: BOW_VOLLEY.SPEED_K, peerPx: BOW_VOLLEY.PEER_PX_PER_FRAME }));
}
import { recordMail, itemWords } from '@/game/postOffice.js'; /* v2.3.3066: the Post Office keeps the mail; v2.3.3516: + its words for an item */
import { keepDungeonBack, leaveWheelDungeon, wheelArenaMap, loadDungeonFloor, freeDungeonFloor, WHEEL_DUNGEON_FLOOR } from '@/game/wheelDungeons.js'; /* v2.3.3016: the Wheel's dungeons -- their arena, its floor, and the way back out to their mouths */
import { loadDungeonArt, freeDungeonArt, enterArenaWithLooks } from '@/game/dungeonArt.js'; /* v2.3.3566: and the owner's pictures of it -- its walls, its things, the boss's chest; v2.3.5256: a workshop's slimes loaded before you step in */
import { startDungeonClear, setDungeonClearReward } from '@/game/dungeonClear.js'; /* v2.3.3556: 30 s to pick up the loot after a clear; v2.3.3565: and what the boss's chest held */
import { loadLandLooks } from '@/rendering/wheelMonsterArt.js'; /* v2.3.3016: a Wheel dungeon's monsters' looks, loaded before you step in */
import { campfireAtlas } from '@/rendering/campfireFx.js'; /* v2.3.3567: its torches burn with the campfire's flames, made before you step in */
import { showZoneLoadingOverlay, hideZoneLoadingOverlay, releaseLeftZoneArt, changeZone } from '@/game/zoneTransitions.js'; /* v2.3.3016: ...behind the zone's loading screen; v2.3.4414: + the flip and its wipe */
import { FARM_FROM_WORKSHOP } from '@/data/farmLayout.js';   /* v2.3.3136: the farm you walk */
import { hardenMaterialWord } from '@/data/hardenCosts.js';   /* v2.3.3139: "-2 Hardened Pine Wood" on a failed attempt */
import { holdFarmUntilReady } from '@/game/farmTrip.js';
/* BT_API_BASE: same window.BROTOWN_WS_URL-derived value BroTown computes at
   its own module scope — the barrel export is the canonical copy. */
import { BT_API_BASE } from '@/networking/index.js';
import { pushHudPopup, flyKillXp } from '@/ui/XpFlyOverlay.jsx'; /* v2.3.3893: flyKillXp */
import { killXpOnKill, killXpOn } from '@/game/killXp.js'; /* v2.3.3893: the kill's XP, the moment it dies */
import { enqueuePeerDamage, peerDmgKey, distributeKillXpToBuild, applyMeleeLifesteal, addBuildUse, pushDmgPopup, monsterPopupY, heroPopupY, peerPopupY /* v2.3.3026: a hit on you pops over your head */, isAttackInShieldArc, spawnHitDebris /* v2.3.2200; v2.3.2843: its decal twin is retired here */, propSwingHit /* v2.3.2730 */ } from '@/game/combatHelpers.js';
import { dropShield, noteShieldThreat } from '@/game/shieldToggle.js'; /* v2.3.2242: a landed block lowers the shield; v2.3.3260: and faces who hit you */
import { handleChatEvent, handleEmoteEvent, handlePartyChatEvent, handleAreaChatEvent, handleWhisperEvent, handleWhisperErrorEvent, handleDiceEvent } from '@/game/chat.js'; /* v2.3.2136: the @area / @user lanes; v2.3.3393: + a /roll or /flip */
import { applyServerMuteList, isBlockedId } from '@/game/chatMute.js'; /* v2.3.1981; v2.3.3526: a block stops requests */
import { dropAsBlocked, withoutBlockedRows } from '@/game/blockedAsks.js'; /* v2.3.4365: one block check, one table */
import { pushAbilityRings, BASH_POSE_MS } from '@/game/abilities.js'; /* v2.3.1735: a peer's bash draws the caster's own shockwave; v2.3.2920 + its pose window */
import { friendsSrv } from '@/ui/mobile/sheet/friendsSync.js'; /* v2.3.1324 */
import { friendErrorText, friendErrorFresh } from '@/game/friendErrors.js'; /* v2.3.4404: a refused request says why */
import { deskWords } from '@/game/deskWords.js'; /* v2.3.4404 */
import { _objectSpread, _slicedToArray, _toConsumableArray } from '@/lib/babelHelpers.js';
import { storeChatBus } from '@/ui/mobile/storeChatBus.js';   /* v2.3.2621 */
import { petMailWords } from '@/data/trapping.js';   /* v2.3.3122: a pet in the mail */
import { mcLightHit } from '@/game/manualCombat.js';   /* v2.3.4520: a light free swing rings no crit */
import { staffFeelHit, staffPeerK } from '@/game/staffFeel.js';   /* v2.3.4803: the staff's feel -- your bolt's verdict, another's bolt's size */
import { achvMailPhrase } from '@/game/achievements.js';   /* v2.3.3527: an achievement in the mail (the arena's crown) */
import { markStakePlaced, dropRefusedStake } from '@/game/arenaStakes.js';   /* v2.3.4421: a refused arena bet leaves the screen, a placed one never */
import { noteWard } from '@/game/trapping.js';   /* v2.3.3123: a hit the pet out with you softened */
import { sparkLine } from '@/game/shockSpark.js';   /* v2.3.3518: a shock's spark, drawn */
import { moveGeometry } from '@/game/monsterMoves.js';   /* v2.3.4011: the moves' warnings' shapes */
import { abilityPoint, cancelWindup, markThrowLanding } from '../game/fieldWarnings.js';
import { fieldImpact } from '../game/fieldFacing.js';
import { monsterMoveEvent, moveColor } from '@/networking/monsterMoveEvents.js';   /* v2.3.4011: an enrage, a volley's balls */

/* ═══ v2.3.2232: THE DAMAGE NUMBER NAMES THE WEAPON THAT DEALT IT ═══
 *
 * Owner: "Monsters are showing melee damage from bow and melee and magic
 * damage from magic."
 *
 * Since v2.3.2220 the popup for EVERY own hit in a server zone is painted
 * from monster_hit rather than from the local prediction -- and that site
 * passed `iconKey: 'sword'` flat, so a bow hit and a staff hit both came
 * out marked as melee.  The mark had been right before: the local ranged
 * prediction picks 'arrow'/'spell' (projectiles.js) and still does; what
 * v2.3.2220 changed was WHICH popup the player ends up reading.
 *
 * `slot` now rides on the event (server/src/combat.js v2.3.2232), which
 * also answers it for PEER hits -- another player's weapon is not knowable
 * locally at any price, which is why peer numbers carried no mark at all.
 *
 * DEPLOY-ORDER (rule 19): an older worker sends no slot, so this falls back
 * to the slot WE are holding.  That is right for our own hits at anything
 * but a weapon swap inside the round trip, and for a peer it declines to
 * guess rather than marking their arrow with our sword. */
const SLOT_ICON = { melee: 'sword', ranged: 'arrow', staff: 'spell' };
/* v2.3.3263: how far off an onlooker still draws a hit between two other
   players -- the reach a monster's hit on them has (server eventplace.js
   EVENT_PLACE.R = INTEREST_OUT); pvp_hit itself goes to the whole room. */
const PVP_ONLOOK_R = 2800;

/* ═══ v2.3.2233: A CRIT IS NOT ALWAYS A SWORD ═══
 *
 * Owner, after v2.3.2232 marked ordinary hits correctly: "Damage still shows
 * sword icon (melee) for bow damage."  It did, and this is why -- the crit
 * mark (/icons/ui/hero/crit.webp) is a gold starburst with a STEEL BLADE
 * through it, and it was stamped on every critical hit whatever dealt it.
 * Since v2.3.2211 a crit is also the loudest number on screen (38px in
 * DMG_CRIT_COLOR against 21px white), so the one number a player is sure to
 * read was the one asserting a sword.
 *
 * The crit reads as a crit from its SIZE and COLOUR alone -- that is what
 * v2.3.2211 built and what the owner approved ("I like the new crit") -- so
 * the icon slot is free to carry the thing it was getting wrong.  A crit now
 * takes the weapon mark; `crit: true` still drives the big yellow treatment.
 *
 * If the burst is wanted back, the fix is per-weapon crit art (a burst with
 * an arrow, a burst with a bolt) rather than one blade for all three; that
 * is an art call, not a code one. */
/* ═══ v2.3.3263: ONE FIGURE FOR A HIT ON A PLAYER, ON EVERY SCREEN ═══
   Owner: "Same with damage dealt it stays consistent.  Everything is 1
   version".  A hit on a monster prints the change in its bar
   (toDisplayHitDamage, the monster_hit branch -- v2.3.2520's consistency
   rule); a hit on a player printed round(dmg / 5), so one blow read "-2" on
   the striker's screen and "-3" on the target's (mp-pvpnumbers caught it).
   Now a hit on a player is the change in THEIR bar too, from the worker's own
   numbers: `hp` (their HP after it -- pvp_hit and, since this version,
   monster_attack carry it) and `dmgTaken`; a Second Wind that healed them
   after the blow is taken back off first.  The same figure on the striker's,
   the target's and every onlooker's screen, and for a monster's hit and a
   player's alike.  An older worker sends no `hp` on monster_attack: the old
   round, as before.  `dmg` > 0 only (a hit that took nothing says nothing). */
function takenFigure(payload, dmg) {
  var d = Math.ceil(Number(dmg) || 0);
  if (payload && typeof payload.hp === 'number' && isFinite(payload.hp)) {
    var after = payload.hp - (payload.secondWind > 0 ? payload.secondWind : 0);
    return toDisplayHitDamage(after + d, after, d);
  }
  return toDisplayDamage(d);
}

export function dmgIconForSlot(S, payload, isOwn) {
  const look = hitElementLook(payload);
  if (look) return look.icon;
  const fromWire = payload && Object.prototype.hasOwnProperty.call(SLOT_ICON, payload.slot) && SLOT_ICON[payload.slot];
  if (fromWire) return fromWire;
  if (!isOwn) return undefined;
  const R = S && S.rpg;
  return SLOT_ICON[(R && R.activeSlot) || 'melee'] || 'sword';
}

/* ═══ v2.3.3264: A COLLISION'S NAME BY ITS ID ═══
   An element collision set off on a monster is named from the roll this page
   ran for it a moment before (S._ownCollisionRecent, monster_hit); one set off
   on a PLAYER is the worker's alone (server pvpextras.js), so its name comes
   from the table by the id the worker sends.  A Map built once; null for an id
   the table does not have (a newer worker's). */
var _collisionNames = null;
export function collisionNameOf(id) {
  if (typeof id !== 'string' || !id) return null;
  if (!_collisionNames) {
    _collisionNames = new Map();
    for (var _ck in COLLISION_TABLE) {
      var _cv = COLLISION_TABLE[_ck];
      if (_cv && typeof _cv.id === 'string' && !_collisionNames.has(_cv.id)) _collisionNames.set(_cv.id, _cv.name || null);
    }
  }
  return _collisionNames.has(id) ? _collisionNames.get(id) : null;
}

/* ═══ v2.3.3264: THE COLOUR OF A NUMBER YOU DEALT A PLAYER ═══
   The monster_hit branch's own colours for the same blows, so one blow reads
   one way on a monster and on a player: a crit's, the staff's violet for a
   splash (and the big bolt's blast), the burst's purple, a collision's pale
   gold, a status's tick in its element's colour, else the weapon's amber. */
export function pvpDealtColor(payload) {
  if (!payload) return '#ffd08a';
  var tk = tickKind(payload);
  if (tk) { var lk = elemLook(payload.elem); return lk ? lk.color : '#ffb36b'; }
  if (payload.collision) return '#fffbb0';
  if (payload.isCrit) return DMG_CRIT_COLOR;
  if (payload.ability === 'splash' || payload.ability === 'blast') return '#c4b5fd';
  if (payload.ability === 'burst') return '#c084fc';
  return '#ffd08a';
}
import { saveRpgSoon } from '@/game/rpgSave.js'; /* v2.3.1356 */
import { monsterById, lootById } from './entityIndex.js'; /* v2.3.7181: O(1) lazy entity lookup */
import { syncRpgState } from './rpgSync.js'; /* v2.3.7181: microtask-coalesced RPG state sync */
import { notePvpHit, noteDealt } from '@/game/fightFood.js'; /* v2.3.3133: a pvp_hit starts a fight with a player (the one-bite rule); v2.3.3260: so does a hit you land on a monster */
import { notePvpBlow } from '@/game/sparTargets.js'; /* v2.3.3268: a blow between you and a player keeps the fight with them on (the shield; a chosen foe) */
import { adoptHeldShields, shieldsInFrame } from '@/game/shieldAdopt.js'; /* v2.3.6800: the shields the worker holds, added to the phone's bag by id (sitting 71's hold) */
import { gearBagPut } from '@/game/gearAdopt.js'; /* v2.3.6801: the mail's piece in by the bag's one way (card SHOP-gearbag) */
import { syncShieldWorn } from '@/game/shieldWear.js'; /* v2.3.6800: the arm said again after a "have" adopts a worn piece */
import { nmlJoinFight } from '@/game/nmlAsk.js'; /* v2.3.3530: one of a group whose blow lands on you joins the fight you chose, no window */
import { allyMomentText } from '@/game/alliance.js'; /* v2.3.3313: the alliance's moments on party_state */
import { monsterShed } from '@/game/monsterNoises.js'; /* v2.3.3340: the mummy's bones rattle as it sheds */
import { noteLootDrop, notePileShine } from '@/game/dropLines.js'; /* v2.3.3627: a kill's drops, a line of words each over the monster */
import { confirmStrike } from '@/game/strikeFeedback.js';
import { noteHitBlow } from '@/game/deathBlow.js'; /* v2.3.3985: the killing blow's direction and size, for the monster's own death */
import { t2LeaveDrop, t2IgnoreBusy, t2Hushed, t2LiveTo } from '@/game/tradeSlot.js'; /* v2.3.4362: the trade window never outlives its server */
import { peerFireOut } from '@/game/fireRefuse.js'; /* v2.3.4942: a peer's refused fire, put out */
import { sameWire } from '@/game/partyEq.js'; /* v2.3.4884: an identical party_state re-echo does not re-render */
import { act } from '@/game/actions.js';   /* v2.3.5189: the page's requests leave through the action door (card K PR 7) */
import { duelTo } from '@/game/duelDoor.js';   /* v2.3.5529: the duel's page door, S._inDuel's one writer (card L) */
import { partyTo } from '@/game/partyDoor.js';   /* v2.3.5529: the party's page door, S._party's one writer (card L) */
import { dungeonTo } from '@/game/dungeonDoor.js';   /* v2.3.5535: the dungeon's page door, your run (card L) */
import { skullTo } from '@/game/skullDoor.js';   /* v2.3.5533: the fight's page door, your skull's one writer (card L) */
import { dyingTo } from '@/game/dyingDoor.js';   /* v2.3.5534: the life's page door, your dying seconds (card L) */
import { pageAddress } from '@/game/switches.js';   /* v2.3.5743: the page's one reader (card T2) */

/* v2.3.1107: angle -> 8-way compass, same SECTORS convention as
   entityRenderer (atan2(dy,dx) -> 'east' when dx>0).  Used to reconcile a
   remote's BODY facing with the angle carried by its action events
   (swing/dodge/bow) -- those angles were applied to the action stand-in
   only, so under broadcast latency the body could face one way while the
   swing pointed another.  The next move broadcast (sender's own `f`)
   overwrites this, so it's a between-packets correction, never a fork. */
/* v2.3.1193: threat-skull marks (docs/specs/threats.md, "Skull
   rendering").  S._threatMarks[pid] = { type:'red'|'white', until }
   drives the 💀 entityRenderer draws over OTHER players; the local
   player's own skull rides the previously ORPHANED S._pvpSkullType /
   S._pvpSkullUntil anchors (InspectPlayerPanel writes them at
   threat-issue; the handlers below keep them authoritative).  Pure
   display state derived from the relayed, server-validated handshake —
   never sent back to the server, and time-bounded (≤10-min consent
   window) so reconnects/deploys just let stale marks age out. */
/* v2.3.1970: mirrors PARTY.INVITE_TTL in server/src/party.js -- the window the
   worker keeps a recorded invite for.  Mirrored rather than imported because
   the client has no copy of the server's config objects; if that number moves,
   move this one (a client clock that is SHORTER would hide a still-valid
   invite, which is the failure worth avoiding). */
var PARTY_INVITE_TTL_MS = 60000;

/* v2.3.2423: how long the attacker remembers that the SERVER resolved a PvP
   exchange against a given opponent -- see the stamp in the pvp_hit handler
   and the read in pvp_confirmed.

   It only has to outlive ONE round trip: pvp_confirmed is the defender's
   answer to the same pvp_hit that set the stamp, so the two are separated by
   client->worker->client and nothing else.  5s is far longer than that on any
   connection worth playing on, and short enough that it cannot silently
   suppress a genuinely legacy popup in a later fight.  In a sustained duel it
   never lapses at all -- hits land every ~450ms and each one re-stamps. */
var PVP_SRV_HIT_MS = 5000;

function _setThreatMark(S, pid, type, until) {
  if (!pid || typeof pid !== 'string' || pid === S.myId) return;
  if (!S._threatMarks) S._threatMarks = {};
  S._threatMarks[pid] = { type: type, until: until };
}

/* v2.3.1574 (owner: "combat attacks broadcast to every zone in multiplayer
   where the other player is.  Keep it only where they are").
   Combat FX ride the room-wide broadcast channel -- there is one GameRoom for
   the whole world, and #327's tick scoping deliberately left this path alone
   because it carries chat/clan/trade alongside combat.  So a peer swinging in
   the Flame Fields sends their swing to everyone, in every zone.
   The BODY renderers already drop out-of-zone peers (entityRenderer's remote
   loop, this file's harvest stand-ins), which is why this never showed as a
   floating torso -- but the effects that do NOT go through a peer's body
   container still landed: their arrow flew across your screen, their dodge
   smear painted your zone, their damage popup opened over your ground.
   Peers carry their zone on every tick payload (wsClient sets `.zone` from
   `data.z`), so gate on that.  An UNKNOWN sender is dropped too: we cannot
   place them, and the renderers would not draw their body either. */
function _peerInZone(S, id) {
  var o = S && S.others && S.others[id];
  if (!o) return false;
  return (o.zone || o.z || 'town') === S.currentZone;
}

var _FACING8 = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
function _reconcileFacing(other, ang) {
  if (!other || typeof ang !== 'number' || !isFinite(ang)) return;
  var sector = Math.round(ang / (Math.PI / 4));
  other._renderFacing = _FACING8[((sector % 8) + 8) % 8];
}

/* v2.3.6800 (card SHOP; the mend of sitting 71's hold): the shields a shop
   frame carries for the bag, added by id to the phone's copy
   (src/game/shieldAdopt.js), only against a worker that says `shieldshop`.
   `sayArm`: a "have" frame may name a piece the worker holds on the ARM,
   which this copy now holds in the bag: the arm is said again
   (game/shieldWear.js), as the player_state case does for its `shield`. */
function _adoptShopShields(S, type, payload, sayArm) {
  if (!S || !S.rpg || !S._serverCaps || !S._serverCaps.shieldshop) return;
  if (adoptHeldShields(S.rpg, shieldsInFrame(type, payload)) > 0) {
    saveRpgSoon(); /* v2.3.7181: debounced cache write (the next join adopts it) */
    if (sayArm) { try { syncShieldWorn(S); } catch (_se) { /* the next change reports it */ } }
  }
}

export function processGameEvent(type, payload, S, deps) {
  var setRpgState = deps.setRpgState,
    pixiRef = deps.pixiRef,
    setChatLog = deps.setChatLog,
    setUnreadChats = deps.setUnreadChats,
    setDuelRequest = deps.setDuelRequest,
    setThreatIncoming = deps.setThreatIncoming,
    setLevelUpMsg = deps.setLevelUpMsg,
    setIncomingTrade = deps.setIncomingTrade,
    setTrade2 = deps.setTrade2,
    setParty = deps.setParty,
    setArenaTournament = deps.setArenaTournament,
    setArenaBets = deps.setArenaBets,
    setClanData = deps.setClanData, /* v2.3.1611 */
    _buildServerPile = deps._buildServerPile;
        /* v2.3.4365: a blocked player's chat, emotes and requests stop HERE,
           once, for every social type in one table (src/game/blockedAsks.js),
           not handler by handler: the per-handler checks missed the game's
           own Duel button (duel_wager_request) and the friend request's
           chime (the state-machine sweep, V6 N2-18, V12 M4-9). */
        if (dropAsBlocked(type, payload, isBlockedId)) return;
        payload = withoutBlockedRows(type, payload, isBlockedId);   /* the DM backlog: a blocked player's rows */
        switch (type) {
          case 'loot_drop':
            {
              /* Server-authoritative pile from a monster kill.  Push to
                 local groundLoot if not already present -- the worker
                 also includes new piles in state_sync / zone_loot for
                 joiners, so the same id may arrive twice. */
              if (!payload || !payload.pile || !S.groundLoot) break;
              /* v2.3.2342: ONLY YOUR OWN ZONE'S PILES.  loot_drop rides the
                 room-wide `events` buffer (tick.js: "NOT scoped: events"),
                 so a kill or a death pile in Ember reached every client in
                 the room and was pushed here at its raw world coordinates --
                 a stranger's pile drawn in Frost, and a free-for-all death
                 pile that B walked into fired loot_pickup requests the
                 worker can never grant (the pile is in another zone's
                 list).  _serializePile sends `zone` precisely so the
                 receiver can filter, and every OTHER loot entry already
                 does (_applyZoneLootMsg drops a foreign msg.zone;
                 _peerInZone gates player_died_to_monster).  A pile with NO
                 zone -- an older worker that pre-dates the field -- still
                 applies, so this is deploy-order safe in both directions. */
              if (payload.pile.zone && payload.pile.zone !== S.currentZone) break;
              var _existing = lootById(S.groundLoot, payload.pile.lootId);
              if (_existing) {
                /* v2.3.3473: a dropped item's clocks, told again (its reveal
                   at a minute reaches its dropper too; /dev/dropage): the
                   newer times, put on this phone's clock (item drop) */
                if (_existing.dropped && payload.pile.dropped) {
                  var _again = _buildServerPile(payload.pile, S.myId);
                  _existing.ownerOnlyUntil = _again.ownerOnlyUntil;
                  _existing.flashAt = _again.flashAt;
                  _existing.expiry = _again.expiry;
                }
                break;
              }
              var _newPile = _buildServerPile(payload.pile, S.myId);
              S.groundLoot.push(_newPile);
              /* v2.3.3627: what it dropped, a line of words each rising off
                 the monster (game/dropLines.js), when the pile is yours to
                 pick up */
              try { noteLootDrop(S, _newPile, S.myId); } catch (_dl) { /* display only */ }
              /* v2.3.3746: your pile shines in its best line's colour */
              try { notePileShine(S, _newPile, S.myId); } catch (_ps) { /* display only */ }
              /* v2.3.3343: a pile landing is heard, a little coin rattle by
                 distance (it was silent; SOUND-GAPS) */
              if (_newPile) cueAt(S, 'lootDrop', _newPile.x, _newPile.y);
              break;
            }
          case 'loot_claimed':
            {
              /* Broadcast: another player claimed against this pile.
                 If they were the first claimer, the one-of inventory
                 portion is gone -- null it on our local copy so the
                 visual reverts to a plain coin pile and a subsequent
                 pickup doesn't try to claim the inventory again. */
              if (!payload || !payload.lootId || !S.groundLoot) break;
              var _loCl = lootById(S.groundLoot, payload.lootId);
              if (_loCl) {
                if (payload.inventoryClaimedNow) {
                  _loCl.inventoryClaimed = true;
                  _loCl.skull = null;
                  _loCl.shard = null;
                  _loCl.supplies = null;
                }
                /* v2.3.1141: weapon has its own claim flag; clear the
                   glow/label on everyone's copy once someone takes it. */
                if (payload.weaponClaimedNow) {
                  _loCl.hasWeapon = false;
                }
                /* If WE are the one who claimed, the loot_credit case
                   (top-level) handles the local despawn -- nothing
                   else to do here for the picker. */
              }
              break;
            }
          case 'loot_despawn':
            {
              /* Server says the pile is done -- last recipient claimed
                 or 60 s expiry hit.  Mark expired so renderer + filter
                 clear it.  v2.3.113: also immediate-dispose so a frame
                 of latency between _expired and the orphan sweep can't
                 leave a stale coin sprite (mummy / skeleton bug). */
              if (!payload || !payload.lootId || !S.groundLoot) break;
              var _loDe = lootById(S.groundLoot, payload.lootId);
              if (_loDe) _loDe._expired = true;
              try {
                if (pixiRef.current && pixiRef.current.disposeLootById) {
                  pixiRef.current.disposeLootById(payload.lootId);
                }
              } catch (_e) {}
              break;
            }
          /* ═══ v2.3.2050: SHOPKEEPER BRO'S TWO ANSWERS ═══
             Both are server-emitted (PRIVILEGED_EVENTS), so what arrives here
             is the room's own arithmetic and not another client's claim.
             `shop_state` is BROADCAST on every sale, not just to the player
             who made it: the pile is public, so someone with the window open
             watches it move as other people trade. */
          case 'shop_state': {
            const _sp = payload || {};
            shopBus.setStock(_sp.items || []);
            break;
          }
          /* v2.3.2057: a stack price, quoted without moving anything. */
          case 'shop_quoted': {
            const _sq = payload || {};
            /* v2.3.6800 (sitting 71's hold, mended): a shield's "have" quote
               carries what the worker holds for you (`held`), BEFORE the
               panel redraws, so the row of a shield you own goes */
            _adoptShopShields(S, 'shop_quoted', _sq, true);
            shopBus.setQuote(_sq.ok ? _sq : null);
            break;
          }
          /* ═══ v2.3.2101: WHERE THE CONTEST STANDS, IN THE CHAT ═══
             The drop was reported dead four separate times and every round
             went on guessing at state nobody could see -- the kill switch,
             the rate and the ledger all live in durable worker storage,
             readable only through an admin endpoint behind a secret. The
             wiring was correct throughout (driving the kill resolver grants
             the ticket); what was missing was a window into it.

             So the worker now says, on join, whether the contest is running,
             how many of the three are left and the rate it will actually
             roll. A player wants to know all three during an event, and when
             it goes wrong again this line is the diagnosis instead of an
             afternoon of inference. */
          case 'cape_status': {
            const _cs = payload || {};
            const _c = (_cs.capes && _cs.capes.crimson) || null;
            const _pct = Math.round((_cs.rate || 0) * 100);
            const _line = !_cs.live
              ? 'Golden ticket event: not running.'
              : _c && _c.remaining === null
                ? 'Golden ticket event: running (counting tickets\u2026)'
                : _c && _c.remaining > 0
                  ? `Golden ticket event: ${_c.remaining} of ${_c.cap} left, ~${_pct}% per kill.`
                  : 'Golden ticket event: all tickets have been found.';
            /* ═══ v2.3.2117: OFF THE BOARD, NOT OUT OF REACH ═══
             * Owner: "Hide the gold ticket message board, it covers the left
             * joystick."
             *
             * This line used to go into world chat, and in a quiet room it was
             * the ONLY line — which is what made the board permanent.  The feed
             * renders nothing at all when nobody has said anything
             * (WorldChatFeed's "quiet when empty"), so a status message posted
             * on every single join is the difference between a lower-left
             * corner that is clear and one that has a 260px panel parked over
             * the joystick from the moment you load.  A status readout should
             * not be able to hold a chat panel open.
             *
             * It is not deleted, because of why it exists: v2.3.2101 added it
             * after the drop was reported dead four times and every round was
             * spent guessing at state nobody could see — the kill switch, the
             * rate and the ledger all live in durable storage and are invisible
             * from source.  Blinding that again to clear a corner would trade a
             * layout problem for the diagnostic one it was built to end.  So it
             * goes to the console, where it costs no pixels and is one devtools
             * tab away, and to a field QA can read without parsing chat. */
            try { console.log('[bt] ' + _line); } catch (e) { /* ignore */ }
            try { S._capeStatusLine = _line; } catch (e) { /* ignore */ }
            /* v2.3.2118: and to the chip (owner: "one line near chat like
               #/# golden tickets left").  The RAW payload, because the chip
               wants numbers, not this sentence.  Via a bus because this
               message arrives once, on join, usually before WorldChatFeed
               mounts — see capeStatusBus.js. */
            try { capeStatusBus.set(_cs); } catch (e) { /* ignore */ }
            break;
          }
          case 'shop_result': {
            const _sr = payload || {};
            if (_sr.ok && _sr.kind === 'shop_sell') {
              shopBus.setNote(`Sold ${_sr.sold} for ${_sr.paid} coins.`, true);
              /* ═══ v2.3.2606: A SALE MAKES THE COIN NOISE ═══
                 Owner: "Play gold sound when you sell stuff for money."

                 The SAME sample and the same path the loot pickup uses
                 (v2.3.2490, wsClient.js): SFX_MANIFEST 'coin-pickup' through
                 BT_AUDIO.play.  Deliberately not a second audio road -- that
                 one already carries the iOS unlock (the ctx is resumed on the
                 first gesture and self-heals per play), and BT_AUDIO.play
                 early-returns on `muted`, which is the flag SettingsPanel's
                 sound toggle writes.  A hand-rolled Audio() here would be
                 silent on iPhone Safari and deaf to that toggle.

                 ON THE SERVER'S ANSWER, NOT ON THE TAP.  This case only runs
                 for a `shop_result` the worker sent, and only in the `ok`
                 branch -- selling is server-settled (server/src/index.js
                 _shopSell), so a sound on the button press would ring for
                 sales that then failed, and the refusal is right there in the
                 else branch below.  `paid` is the worker's number.

                 NOT GATED ON paid > 0: the shop refuses a worthless item
                 rather than buying it for nothing, so an `ok` sell always
                 moved coins.  The loot line takes the opposite care for the
                 opposite reason -- a kill share really can credit 0. */
              try { BT_AUDIO.play('coin-pickup', { vol: 0.45 }); } catch (_ce) { /* never block the sale on a sound */ }
              /* Dev probe, house style and gated on the harness flag, exactly
                 as the loot cue's (v2.3.2545).  mp-sellcue counts THIS, so
                 "a refused sale makes no coin sound" is an assertion about the
                 sound rather than a re-reading of the code that plays it. */
              try {
                if (typeof window !== 'undefined' && window.__btProbe) {
                  window.__btSellSfx = (window.__btSellSfx || 0) + 1;
                }
              } catch (_pe) { /* ignore */ }
            } else if (_sr.ok && _sr.kind === 'shop_buy') {
              shopBus.setNote(`Bought ${_sr.bought} for ${_sr.cost} coins.`, true);
              /* v2.3.6800 (card SHOP): Diego's Pine Shield lands in the worker's
                 copy of the bag (shop.js, the stashes' door); the phone's
                 copy catches up here, as the auction house's gear credit
                 does (kind 'gear' below).  Only against a worker that says
                 `shieldshop`, never twice (the same id is already held):
                 _adoptShopShields, the one way (src/game/shieldAdopt.js). */
              _adoptShopShields(S, 'shop_result', _sr, false);
              /* v2.3.3343: a purchase is heard as a sale always was -- coins
                 handed over and the thing into the bag, on the worker's ok
                 (selling rang since v2.3.2606; buying was silent) */
              cue('shopBuy');
            } else {
              /* His refusal, in his words -- "He's full of those" reads as a
                 shopkeeper; "error" reads as a broken game. */
              shopBus.setNote(_sr.error || 'He shakes his head.', false);
              /* v2.3.6800 (sitting 71's hold, mended): "You already have one"
                 carries the shields the worker holds for you (`held`): a
                 phone that never got the buy's answer sees the one it paid
                 for.  The worker may hold it on the arm, so the arm is said
                 again after (the player_state case's own rule). */
              _adoptShopShields(S, 'shop_result', _sr, true);
            }
            break;
          }

          case 'chat':
            {
              /* v2.3.767: body moved to src/game/chat.js (Phase 2). */
              handleChatEvent(payload, S, { setChatLog: setChatLog, setUnreadChats: setUnreadChats });
              break;
            }
          case 'emote':
            {
              /* v2.3.767: body moved to src/game/chat.js (Phase 2). */
              handleEmoteEvent(payload, S);
              break;
            }
          case 'dice_roll':
            {
              /* v2.3.3393: a /roll or /flip the WORKER made (server/src/dice.js) */
              handleDiceEvent(payload, S, { setChatLog: setChatLog, setUnreadChats: setUnreadChats });
              break;
            }
          case 'gather_node':
            {
              /* ═══ v2.3.2915: THE TREE A PEER IS CHOPPING ═══
                 Sent by the chopper (BroTown.jsx, beside the move broadcast)
                 so this client can stand their lumberjack at the trunk, where
                 their own screen draws it, rather than at their position up in
                 the canopy.  Read by effectsRenderer._peerChopTree, which
                 prefers this client's OWN copy of the node (looked up by id)
                 and bounds the result to the peer's reach.
                 A Map keyed by the chopper's id (rule 4), one entry per peer;
                 only a peer standing in this zone gets one, so a forged id
                 cannot grow it past the room.  Cleared on a zone change
                 (zoneTransitions), with the peers' campfires. */
              if (!payload || payload.id === S.myId || !_peerInZone(S, payload.id)) break;
              if ((payload.zone || 'town') !== S.currentZone) break;
              var _gnX = Number(payload.x), _gnY = Number(payload.y);
              if (!isFinite(_gnX) || !isFinite(_gnY)) break;
              var _gnNode = (payload.node != null && String(payload.node).length <= 64) ? String(payload.node) : null;
              if (!S._peerGatherNode) S._peerGatherNode = new Map();
              S._peerGatherNode.set(String(payload.id), { node: _gnNode, x: _gnX, y: _gnY, at: Date.now() });
              break;
            }
          case 'campfire_lit':
            {
              /* ═══ v2.3.1753: THE OTHER PLAYER'S FIRE ═══
                 Owner: "yes make both peers see a campfire."  A campfire used
                 to exist only on the client that lit it, so a watcher saw a
                 peer crouch, stand, and then cook over bare ground.
                 Kept in a MAP keyed by the lighter's id — rule 4, not a plain
                 object, because the key is client-supplied and a plain {}
                 no-ops on '__proto__' (three incidents on 2026-07-07).  One
                 entry per player, so the collection is bounded by the room
                 rather than by how many fires anyone lights, and re-lighting
                 replaces your own rather than stacking.
                 Everything here is defensive because the relay is room-wide
                 and a client emits this: own echo dropped, other zones
                 dropped (the v2.3.1748 rule), coordinates and lifetime
                 sanitised, and the fuse capped at the 45s the game itself
                 uses +5s of slack so a forged payload cannot plant a fire
                 that burns forever. */
              if (!payload || payload.id === S.myId) break;
              if ((payload.zone || 'town') !== S.currentZone) break;
              var _cfX = Number(payload.x), _cfY = Number(payload.y);
              if (!isFinite(_cfX) || !isFinite(_cfY)) break;
              if (!S._peerCampfires) S._peerCampfires = new Map();
              var _cfExp = Number(payload.expiresAt) || 0;
              var _cfCap = Date.now() + 50000;
              S._peerCampfires.set(String(payload.id), {
                x: _cfX, y: _cfY, zone: payload.zone || 'town',
                litAt: Date.now(),
                expiresAt: Math.min(_cfExp > Date.now() ? _cfExp : Date.now() + 45000, _cfCap),
              });
              cuePeer(S, 'campfire', _cfX, _cfY);   /* v2.3.3343: their fire heard catching, by distance (silent) */
              break;
            }
          case 'campfire_out':
            {
              /* v2.3.4942: the worker refused that fire (no such log): the
                 lighter put it out and tells us (game/fireRefuse.js).  The
                 relay stamps the sender's id, so only their own fire goes. */
              peerFireOut(S, payload);
              break;
            }
          case 'party_chat':
            {
              /* v2.3.1212: server-validated party-only chat (item D
                 follow-up). Body in chat.js beside the room-chat path. */
              handlePartyChatEvent(payload, S, { setChatLog: setChatLog, setUnreadChats: setUnreadChats });
              break;
            }
          /* v2.3.2136: the @area and @user lanes (server/src/chatlanes.js).
             Bodies in chat.js beside the room and party paths, so all four
             lanes clamp, block and mute the same way. */
          case 'area_chat':
            {
              handleAreaChatEvent(payload, S, { setChatLog: setChatLog, setUnreadChats: setUnreadChats });
              break;
            }
          case 'whisper':
            {
              handleWhisperEvent(payload, S, { setChatLog: setChatLog, setUnreadChats: setUnreadChats });
              break;
            }
          /* v2.3.2621: the auction house's per-listing threads
             (server/src/storechat.js).  All three are PRIVILEGED, so what
             arrives here is the room's own record of the conversation and
             never another client's claim.  Routed to a bus rather than into
             the chat log: these belong to a listing, not to a channel. */
          case 'store_dm_thread':
            storeChatBus.setThread(payload || {});
            break;
          case 'store_dm':
            storeChatBus.addMsg(payload || {});
            break;
          case 'store_dm_error':
            storeChatBus.setErr(payload || {});
            break;
          /* v2.3.2623: the escrowed-offer answers.  PRIVILEGED, so what
             arrives is the room's own record of whose gold it is holding. */
          case 'store_offer_state':
            storeChatBus.setOffers(payload || {});
            break;
          case 'store_offer_error':
            storeChatBus.setOfferErr(payload || {});
            break;
          case 'whisper_error':
            {
              handleWhisperErrorEvent(payload, S, { setChatLog: setChatLog });
              break;
            }
          /* v2.3.1324: friends system (server/src/friends.js).  The doc
             sync is the single truth for list/requests; DMs append to
             the local thread archive (the server backlog is delivered-
             once).  A one-time migration graduates the legacy local
             bt_friends follows into real requests. */
          case 'friend_sync':
            {
              friendsSrv.setDoc(payload);
              try {
                if (S._serverCaps && S._serverCaps.friends && S.channel
                    && !localStorage.getItem('bt_friendsMigrated')) {
                  var _legacy = JSON.parse(localStorage.getItem('bt_friends') || '[]');
                  for (var _li = 0; _li < _legacy.length && _li < 25; _li++) {
                    var _lf = _legacy[_li];
                    var _lid = (_lf && _lf.id) || _lf;
                    if (!_lid || (payload.list && payload.list[_lid]) || (payload.reqOut && payload.reqOut[_lid])) continue;
                    act('friend_request', { target: _lid, name: (_lf && _lf.name) || 'Bro' });   /* v2.3.5189: through the action door (actions.js) */
                  }
                  localStorage.setItem('bt_friendsMigrated', '1');
                }
              } catch (_e) {}
              break;
            }
          case 'friend_request_in':
          case 'friend_accepted':
            /* Display state rides the friend_sync that accompanies
               every mutation; these are notification hooks (badge
               refresh happens via the store's emit on that sync). */
            cue('notify');   /* v2.3.3462: a friend's request or yes, heard (the owner's chime) */
            break;
          case 'friend_dm':
            {
              if (payload && payload.from) {
                friendsSrv.appendDm(payload.from, payload, false);
                if (payload.from !== S.myId) cue('notify');   /* v2.3.3462: a friend's message, heard */
              }
              break;
            }
          case 'friend_dm_backlog':
            {
              var _msgs = (payload && payload.messages) || [];
              for (var _mi = 0; _mi < _msgs.length; _mi++) {
                if (_msgs[_mi] && _msgs[_mi].from) friendsSrv.appendDm(_msgs[_mi].from, _msgs[_mi], false);
              }
              break;
            }
          case 'friend_error':
            {
              friendsSrv.setError(payload || null);
              /* v2.3.4404: and said, in plain words (src/game/friendErrors.js):
                 nothing ever read the stored error, so a refused request was a
                 tap that did nothing.  The sale notice's toast; the same reason
                 again within a few seconds is one toast (the old-list move
                 sends many at once). */
              try {
                if (friendErrorFresh(payload)) {
                  storeToastBus.push(deskWords(friendErrorText(payload, function (id) {
                    var _fp = S.others && S.others[id];
                    return _fp && _fp.name;
                  })));
                }
              } catch (_e) { /* words only: a toast must never break the socket */ }
              break;
            }
          /* v2.3.1981: chat moderation (server/src/chatmod.js).  The mute
             list is the SERVER's — it arrives on join and after every
             mutation, and replaces this browser's localStorage mirror so
             a mute made on one device is in force on the next. */
          case 'chat_mute_list':
            {
              applyServerMuteList(payload, S);
              if (payload && payload.error === 'list-full' && S.player) {
                pushDmgPopup(S, S.player.x, S.player.y - 30, 'Mute list is full', '#D95C54');
              }
              break;
            }
          case 'chat_report_ack':
            {
              /* The only feedback a reporter gets, and it matters: without
                 it the button is indistinguishable from a button that does
                 nothing, which is how a safety control loses its users. */
              var _rrOk = !!(payload && payload.ok);
              /* Last ack, kept on S so a headless check can ask what the
                 WORKER answered rather than racing the popup's 3s ttl
                 (tools/qa/mp/mp-chat.mjs). */
              S._lastReportAck = payload || null;
              var _rrMsg = _rrOk ? 'Report sent to the moderators'
                : (payload && payload.error) === 'duplicate' ? 'Already reported just now'
                  : (payload && String(payload.error || '').indexOf('rate-') === 0) ? 'Too many reports — try later'
                    : 'Report failed';
              if (S.player) pushDmgPopup(S, S.player.x, S.player.y - 30, _rrMsg, _rrOk ? '#59BF91' : '#D95C54', { ttl: 3 });
              break;
            }
          case 'gamble_result':
            {
              /* v2.3.1124: server-rolled gamble outcome (private).  The
                 coins already moved server-side and arrive via the
                 authoritative player_state echo -- this event only
                 drives the win/loss feedback, mirroring the visuals the
                 legacy local roll produced (GamblePanel). */
              var _gR = S.rpg;
              if (!_gR) break;
              if (!_gR._compStats) _gR._compStats = createDefaultCompStats();
              _gR._compStats.totalGambled += payload.wager || 0;
              _gR._compStats.totalGoldSpent += payload.wager || 0;
              if (payload.won) {
                _gR._compStats.totalGambleWon += payload.payout || 0;
                _gR._compStats.totalGoldEarned += payload.payout || 0;
                S._gambleResult = { won: true, amount: payload.payout || 0, ts: Date.now() };
                pushDmgPopup(S, S.player.x, S.player.y - 30, '+' + (payload.payout || 0) + 'g!', '#3dd497');
                S.screenShake = 3;
                cue('betWon');   /* v2.3.3434: the coins and Ace's win -- collect() is beep()s, silent */
              } else {
                _gR._compStats.totalGambleLost += payload.wager || 0;
                S._gambleResult = { won: false, amount: payload.wager || 0, ts: Date.now() };
                pushDmgPopup(S, S.player.x, S.player.y - 30, '-' + (payload.wager || 0) + 'g', '#ff5e6c');
                cue('betLost');   /* v2.3.3434: Ace's loss (a beep(), silent) */
              }
              setRpgState(_objectSpread({}, _gR));
              break;
            }
          case 'ace_flip_result':
            {
              /* v2.3.2618: Ace's coin flip, server-rolled and privately sent.
                 The coins already moved server-side and arrive on the
                 authoritative player_state echo (rule 20) -- this event only
                 says WHICH WAY the coin fell, so the panel can play the right
                 strip and the world can get a popup.  Nothing here credits
                 anything; a client that paid itself 3x a stake would be the
                 solo gold faucet gamble.js's header exists to remember. */
              var _aR = S.rpg;
              if (!_aR) break;
              if (!_aR._compStats) _aR._compStats = createDefaultCompStats();
              var _aStake = payload.stake || 0;
              var _aRisk = payload.risk || 0;
              _aR._compStats.totalGambled += _aStake;
              aceFlipBus.settle(payload);
              if (payload.won) {
                _aR._compStats.totalGambleWon += _aRisk;
                _aR._compStats.totalGoldEarned += _aRisk;
                if (S.player) pushDmgPopup(S, S.player.x, S.player.y - 30, '+' + _aRisk + 'g!', '#3dd497');
                S.screenShake = 3;
              /* v2.3.2623: the owner's WIN/LOSE stings.  These replace
                 BT_AUDIO.collect() and a sawtooth beep: collect() is the
                 gold-PICKUP sound the whole game uses, so a payout here was
                 indistinguishable from walking over a coin pile -- the one
                 moment in this window that most needs its own sound.  Trimmed
                 at the call (the clips carry dead tails); wrapped because a
                 missing sample must never cost a settled bet. */
                try { BT_AUDIO.play('flip-win', { vol: 0.5, duration: 1.6 }); } catch (_w) {}
              } else {
                _aR._compStats.totalGambleLost += _aRisk;
                _aR._compStats.totalGoldSpent += _aRisk;
                if (S.player) pushDmgPopup(S, S.player.x, S.player.y - 30, '-' + _aRisk + 'g', '#ff5e6c');
                try { BT_AUDIO.play('flip-lose', { vol: 0.5, duration: 0.7 }); } catch (_l) {}
              }
              setRpgState(_objectSpread({}, _aR));
              break;
            }
          case 'ace_item_flip_result':
            {
              /* v2.3.2619: the item wager, double or nothing.  Like the coin
                 flip this is feedback ONLY -- the bag already changed
                 server-side and arrives on the player_state echo (rule 20).
                 Nothing here adds or removes an item. */
              aceFlipBus.settleItems(payload);
              var _aiN = payload.total || 0;
              if (payload.won) {
                if (S.player) pushDmgPopup(S, S.player.x, S.player.y - 30, 'Doubled! +' + _aiN, '#3dd497');
                S.screenShake = 3;
                /* v2.3.2623: same pair as the gold flip above -- one outcome,
                   one sound, whichever tab it was bet from. */
                try { BT_AUDIO.play('flip-win', { vol: 0.5, duration: 1.6 }); } catch (_w) {}
              } else {
                if (S.player) pushDmgPopup(S, S.player.x, S.player.y - 30, 'Lost ' + _aiN + ' items', '#ff5e6c');
                try { BT_AUDIO.play('flip-lose', { vol: 0.5, duration: 0.7 }); } catch (_l) {}
              }
              break;
            }
          case 'ace_board':
            {
              /* v2.3.2619: Ace's hall of fame (server-owned; arrives on join
                 and after each flip).  Straight into the bus -- the panel
                 renders each row's portrait from the `look` it carries, using
                 the same shared recipe every other peer portrait uses. */
              aceFlipBus.setBoard(payload);
              break;
            }
          case 'jackpot_state':
            {
              /* v2.3.1149: server-authoritative jackpot pool (private;
                 sent on join and after a deposit).  Coins already moved
                 server-side (player_state echo) -- this drives the
                 GamblePanel pool display + the deposit popup. */
              S._jackpotPool = payload.pool || 0;
              S._jackpotTickets = payload.yourTickets || 0;
              /* v2.3.5090: ...or a deposit the worker refused, with its words (the
                 code `paused`: server valuepause.js, the owner's words) */
              if (payload.deposited || payload.reason === 'paused') {
                pushDmgPopup(S, S.player.x, S.player.y - 30, payload.reason === 'paused' ? 'Saving is paused for a moment, try again.' : 'Deposited ' + payload.deposited + 'g to jackpot (' + (payload.yourTickets || 0) + ' 🎟️)', payload.reason === 'paused' ? '#ff5e6c' : '#f5c542');
                cue(payload.reason === 'paused' ? 'denied' : 'betIn');   /* v2.3.3434: coins into the pot (it was silent) */
              }
              break;
            }
          case 'jackpot_result':
            {
              /* v2.3.1149: weekly draw settled (broadcast).  Winner's
                 gold rides _creditPlayer (online delivery or inbox). */
              S._jackpotPool = 0;
              S._jackpotTickets = 0;
              pushDmgPopup(S, S.player.x, S.player.y - 44, '🎰 ' + (payload.winnerName || 'Someone') + ' won the ' + (payload.amount || 0) + 'g jackpot!', '#f5c542', { ttl: 5 });
              /* v2.3.3434: the winner hears it -- the fanfare and the coins
                 (collect() was beep()s, silent for everyone).  Everyone else's
                 news waits for an announcement chime (docs/SOUND-GAPS.md). */
              if (payload.winnerId && payload.winnerId === S.myId) cue('jackpotWin');
              else cue('notify');   /* v2.3.3462: everyone else hears the news (the owner's chime) */
              break;
            }
          case 'dungeon_started':
            {
              /* v2.3.1127: the worker accepted our dungeon_start (config
                 re-validated + clamped server-side) and pre-spawned wave
                 1 into a private instance zone.  Build the local arena
                 exactly like the legacy launchDungeon did, register a
                 synthetic ZONES entry so every ZONES[S.currentZone]
                 deref keeps working while we're inside, and step into
                 the instance -- the move's zone change makes the server
                 reply with zone_state, which flips S._serverMonsters
                 and delivers the wave. */
              if (!payload || !payload.zone) break;
              var _dCfg = payload.cfg || {};
              /* ═══ v2.3.3016: A WHEEL DUNGEON -- ITS LAND'S OWN MONSTERS ═══
                 Opened at one of the Wheel's mouths (game/wheelDungeons.js,
                 server/src/wheeldungeon.js): its config names the land
                 (`home`) and the worker sends the way back out (`back`, a
                 step outside the mouth).  Every look the land's monsters
                 wear loads first, behind the loading screen (the law, for
                 any zone but the Wheel itself); then the arena below, as for
                 any dungeon; then the Wheel's own looks that the arena does
                 not use are let go (releaseLeftZoneArt).  The worker holds
                 the wave until someone stands in it. */
              var _dHome = (typeof _dCfg.home === 'string' && Object.prototype.hasOwnProperty.call(ZONES, _dCfg.home)) ? _dCfg.home : null;
              var _dFrom = S.currentZone;
              var _enterArena = function () {
                var _ddW = _dCfg.width || 25,
                  _ddH = _dCfg.height || 20;
                S._preDungeonPos = { x: S.player.x, y: S.player.y };
                var _ddMap, _ddSpawn = null;
                if (_dHome) {
                  /* v2.3.3016: a Wheel dungeon's arena is its own -- the size
                     an upright phone shows at the Wheel's character size, its
                     way out a row you can step on (game/wheelDungeons.js) */
                  var _wa = wheelArenaMap(_ddW, _ddH);
                  _ddW = _wa.W; _ddH = _wa.H;
                  _ddMap = _wa.map;
                  _ddSpawn = _wa.spawn;
                } else {
                  _ddMap = Array.from({ length: _ddH }, function () { return Array(_ddW).fill(0); });
                  for (var _ddx = 0; _ddx < _ddW; _ddx++) { _ddMap[0][_ddx] = 7; _ddMap[_ddH - 1][_ddx] = 7; }
                  for (var _ddy = 0; _ddy < _ddH; _ddy++) { _ddMap[_ddy][0] = 7; _ddMap[_ddy][_ddW - 1] = 7; }
                  var _ddMX0 = Math.floor(_ddW / 2),
                    _ddMY = Math.floor(_ddH / 2);
                  for (var _ddx2 = 1; _ddx2 < _ddW - 1; _ddx2++) _ddMap[_ddMY][_ddx2] = 1;
                  for (var _ddy2 = 1; _ddy2 < _ddH - 1; _ddy2++) _ddMap[_ddy2][_ddMX0] = 1;
                  for (var _ddi = 0; _ddi < Math.floor(_ddW * _ddH * 0.08); _ddi++) {
                    _ddMap[2 + Math.floor(Math.random() * (_ddH - 4))][2 + Math.floor(Math.random() * (_ddW - 4))] = 1;
                  }
                  _ddMap[_ddH - 1][_ddMX0] = 9;
                  _ddMap[_ddH - 1][_ddMX0 + 1] = 9;
                }
                var _ddMX = Math.floor(_ddW / 2);
                S.map = _ddMap;
                globalThis.TOWN_W = _ddW * TILE;
                globalThis.TOWN_H = _ddH * TILE;
                globalThis.COLS = _ddW;
                globalThis.ROWS = _ddH;
                /* Synthetic zone entry: not safe (combat works), not
                   lawless (PvP fails closed server-side anyway), empty
                   spawns (spawnMonstersForZone guards on it).  Tagged
                   _instance so exit paths only ever delete what we added
                   and the Encyclopedia can filter it. */
                ZONES[payload.zone] = {
                  id: payload.zone, name: _dCfg.name || 'Dungeon', w: _ddW, h: _ddH,
                  level: [_dCfg.monsterLevel || 1, _dCfg.monsterLevel || 1],
                  element: _dCfg.element || null, safe: false, spawns: [], _instance: true
                };
                /* v2.3.3016: a Wheel dungeon's monsters are its land's own:
                   the land is the arena's `homes`, so their looks are kept
                   and drawn as in the Wheel (rendering/wheelMonsterArt.js),
                   and the townsfolk of where you came from stay there */
                if (_dHome) {
                  ZONES[payload.zone].homes = [_dHome];
                  S.npcs = null;
                  /* v2.3.3016: and its land's look -- its colours (the floor's
                     fallback, and every reader of a zone's palette) and its own
                     ground picture for the floor (tileRenderer.js
                     _rebuildFloorPic), walled in the floor's darkest shade */
                  var _hz = ZONES[_dHome], _fl = WHEEL_DUNGEON_FLOOR[_dHome] || {};
                  if (_hz && _hz.palette) ZONES[payload.zone].palette = _hz.palette;
                  if (_dFloor) ZONES[payload.zone].floorPic = _dFloor;
                  /* v2.3.3566: and its pictures, when the land has them --
                     walls of the owner's art (tileRenderer.js) and the things
                     standing in it (rendering/arenaWorld.js) */
                  if (_dArt) ZONES[payload.zone].arenaArt = _dArt;
                  if (_fl.wall != null) ZONES[payload.zone].wallColor = _fl.wall;
                  if (_fl.edge != null) ZONES[payload.zone].edgeColor = _fl.edge;
                }
                S._dungeonZone = S.currentZone; /* return zone for the tile-9 exit */
                /* v2.3.4414: the flip, and the world's leftovers with it -- a
                   fire, a lunge at a monster left outside, the lock on one
                   (sweep V11 G3-6: this way skipped the list) */
                changeZone(S, payload.zone);
                S._serverDungeon = payload.zone;
                S._dungeonEnteredAt = Date.now();   /* v2.3.3016: its door is deaf a moment (zoneTransitions.js) */
                /* v2.3.3610: the dungeon's music, the owner's Swift Skirmish
                   Clash -- startZoneAmbient reads every `dungeon:*` as
                   'dungeon'.  The arena's map is set straight in above, so the
                   zone change's own call (BroTown's `if (!S.map)`) never runs,
                   and the land's music played on inside (mp-googrotto) */
                try { BT_AUDIO.startZoneAmbient(payload.zone); } catch (e) { /* sound only */ }
                dungeonTo(S, 'enter', { in: true, custom: true, complete: false });   /* v2.3.5535: the dungeon's page door */
                S._customDungeonConfig = _dCfg;
                S._dungeonDepth = 'shallow';
                S._dungeonWave = 0;
                S._dungeonMaxWaves = _dCfg.waves || 3;
                S._dungeonBossSpawned = false;
                S.monsters = [];
                S.gatherNodes = [];
                S.groundLoot = [];
                if (window._pixiRenderer && window._pixiRenderer.flushAllLoot) window._pixiRenderer.flushAllLoot();
                S.hitParticles = [];
                S.deathExplosions = [];
                S.arrows = [];
                S.slimeProjectiles = []; /* v2.3.1181: slime orbs kept flying across zone loads (absolute coords, no zone check) and could hit the player in the new zone */ S.snowballBursts = []; /* v2.3.2217: and an undrained burst would pop in the new zone at old coords */ S.arrowBlasts = []; /* v2.3.2279: same, for the bow blast */ S.slimeShockwaves = []; /* v2.3.2912: and the slime burst's shockwave */
                S.player.x = _ddSpawn ? _ddSpawn.x : _ddMX * TILE;
                S.player.y = _ddSpawn ? _ddSpawn.y : (_ddH - 3) * TILE;
                S._zoneWipe = Date.now();
                /* Step into the instance NOW (not on the next joystick
                   packet) so the wave-1 zone_state arrives immediately. */
                if (S.channel) {
                  try { act('move', { x: S.player.x, y: S.player.y, z: S.currentZone, vx: 0, vy: 0 }); } catch (e) {}   /* v2.3.5189: through the action door (actions.js) */
                }
                pushDmgPopup(S, S.player.x, S.player.y - 50, _dCfg.name || 'Dungeon', '#a070e0');
                pushDmgPopup(S, S.player.x, S.player.y - 35, 'Wave 1/' + (_dCfg.waves || 3), 'rgba(255,255,255,.5)');
                cue('dungeonIn');   /* v2.3.3343: in, with a rush and a low thud (a beep(), silent; SOUND-GAPS) */
              };
              var _dFloor = null, _dFloorLate = false, _dArt = null;
              if (_dHome && payload.back) {
                keepDungeonBack(S, payload.back);
                S._wheelDungeonOpening = payload.zone;
                showZoneLoadingOverlay(_dCfg.name || 'Dungeon');
                /* v2.3.3016: ...and its floor, the land's own ground picture.
                   One that comes in after the screen has lifted without it is
                   let go: the arena already drew the land's flat colour. */
                var _floorP = loadDungeonFloor(_dHome).then(function (u) {
                  if (_dFloorLate) { freeDungeonFloor(u); return; }
                  _dFloor = u;
                }).catch(function () { return null; });
                /* v2.3.3566: ...and its pictures, if the land has them (game/
                   dungeonArt.js), behind the same screen; late ones let go.
                   v2.3.3567: and the campfire's flames its torches burn with
                   (rendering/arenaWorld.js), made here if no fire has been */
                try { campfireAtlas(); } catch (e) { /* made on the first frame, then */ }
                var _artP = loadDungeonArt(_dHome).then(function (rec) {
                  if (_dFloorLate) { freeDungeonArt(rec); return; }
                  _dArt = rec;
                }).catch(function () { return null; });
                Promise.race([
                  Promise.all([loadLandLooks(_dHome).catch(function () { return null; }), _floorP, _artP]),
                  new Promise(function (r) { setTimeout(r, 8000); }),
                ]).then(function () {
                  _dFloorLate = true;
                  /* v2.3.4366: the screen lifts only for the opening that is
                     still this one (the sweep, V11 N2-10): one a newer opening
                     replaced lifted the newer one's screen while it loaded. */
                  if (S._wheelDungeonOpening !== payload.zone) { freeDungeonFloor(_dFloor); freeDungeonArt(_dArt); return; }
                  S._wheelDungeonOpening = null;
                  /* died, or somewhere else, while it loaded: the worker
                     sweeps the instance nobody entered.
                     v2.3.4414: and the screen is lifted below this check,
                     not above it, and here only if no other way took it over
                     meanwhile: a death behind it hands it to the respawn's
                     trip (veilWheelTrip renames it, S._wheelTripVeil), and
                     lifting it showed today's town with the trip still
                     marked veiled, so nothing put it back (sweep V11 G3-2) */
                  if (S.currentZone !== _dFrom || S._dying || !S.player) {
                    if (!S._wheelTripVeil && !S._zoneLoading && !S._townArtHold && !S._farmArtHold) hideZoneLoadingOverlay();
                    S._dungeonBack = null; freeDungeonFloor(_dFloor); freeDungeonArt(_dArt); return;
                  }
                  hideZoneLoadingOverlay();
                  _enterArena();
                  try { releaseLeftZoneArt(_dFrom, payload.zone); } catch (e) { /* a leak, not a crash */ }
                });
              } else {
                enterArenaWithLooks(S, _dCfg, payload.zone, _enterArena, { show: showZoneLoadingOverlay, hide: hideZoneLoadingOverlay });   /* v2.3.5256: a workshop's slimes loaded first, behind its screen */
              }
              break;
            }
          case 'dungeon_wave':
            {
              /* Server cleared the wave-advance check; the fresh wave
                 arrives via a zone_state re-push right before this. */
              if (!payload || payload.zone !== S._serverDungeon) break;
              S._dungeonWave = (payload.wave || 1) - 1;
              pushDmgPopup(S, S.player.x, S.player.y - 40, 'Wave ' + (payload.wave || 1) + '/' + (payload.total || S._dungeonMaxWaves), '#ff5e6c');
              cue('dungeonWave');   /* v2.3.3343: a heavy knock and a gust -- a horn would be better (a new recording) */
              S.screenShake = 4;
              break;
            }
          case 'dungeon_boss':
            {
              if (!payload || payload.zone !== S._serverDungeon) break;
              S._dungeonBossSpawned = true;
              pushDmgPopup(S, S.player.x, S.player.y - 50, 'BOSS FIGHT!', '#ff5e6c');
              cue('bossArrive');   /* v2.3.3343: a great thud and a swell (a beep(), silent) */
              S.screenShake = 8;
              break;
            }
          case 'dungeon_complete':
            {
              /* Rewards are settled server-side (coins ride the
                 authoritative player_state echo; XP is the server's
                 analytics counter) -- this event drives the win
                 feedback and the 3s return-home, mirroring the legacy
                 dungeonWaves completion visuals. */
              if (!payload || payload.zone !== S._serverDungeon) break;
              dungeonTo(S, 'complete', { complete: true });   /* v2.3.5535: the dungeon's page door */
              var _dcR = S.rpg;
              if (_dcR) {
                if (!_dcR._compStats) _dcR._compStats = createDefaultCompStats();
                if (payload.boss) _dcR._compStats.dungeonsCleared++;
                _dcR._compStats.totalGoldEarned += (payload.gold || 0) + ((payload.chest && payload.chest.gold) || 0);   /* v2.3.3565: and the boss's chest */
                setRpgState(_objectSpread({}, _dcR));
              }
              pushDmgPopup(S, S.player.x, S.player.y - 60, 'DUNGEON CLEARED!', '#f5c542');
              /* ═══ v2.3.3543: SAY ONLY WHAT THE CLEAR PAYS ═══
                 The worker pays a clear's XP through _addCombatXp
                 (dungeon.js _dungeonComplete), and under prog3 that is the
                 old single-level counter: it moves no skill, no bar and no
                 level.  So "+40G +265XP" promised 265 XP that went nowhere --
                 a player who looked for it on the Skills page found nothing.
                 Under prog3 the line says the gold alone, as the kill's
                 popup has since v2.3.1727; a pre-prog3 character, for whom
                 the number is real, still sees it.  (v2.3.3565: a world
                 dungeon's clear now PAYS its XP into the weapons you fought
                 with there, and the clear's card says so under the boss's
                 chest -- below, setDungeonClearReward; docs/specs/
                 boss-chest.md.  This popup stays the clear's gold.) */
              var _dcXp = payload.xp > 0 && !prog3Live(_dcR) ? ' +' + payload.xp + 'XP' : '';
              pushDmgPopup(S, S.player.x, S.player.y - 45, '+' + (payload.gold || 0) + 'G' + _dcXp, '#f5c542');
              cue('dungeonClear');   /* v2.3.3343: the old quest fanfare -- levelUp() is beep()s only, silent */
              S.screenShake = 10;
              /* ═══ v2.3.3556: 30 SECONDS TO PICK UP THE LOOT ═══
                 It was three: "DUNGEON CLEARED!" and you were outside, the
                 boss's drop left on the floor (docs/specs/dungeons-today.md).
                 game/dungeonClear.js keeps the clock (a card counts it down,
                 its Leave now goes at once) and leaves only while you are
                 still in THIS dungeon -- the old `!S._serverDungeon` test let a
                 clear's timer take you out of a new run you had gone straight
                 back into. */
              startDungeonClear(S, payload.zone, Date.now(), function () {
                /* v2.3.3016: a Wheel dungeon's way home is the mouth you went in
                   by (game/wheelDungeons.js), not the farm */
                if (leaveWheelDungeon(S)) return;
                if (ZONES[S._serverDungeon] && ZONES[S._serverDungeon]._instance) delete ZONES[S._serverDungeon];
                S._serverDungeon = null;
                dungeonTo(S, 'leave', { in: false, custom: false });   /* v2.3.5535: the dungeon's page door */
                S._customDungeonConfig = null;
                S._serverMonsters = false;
                /* v2.3.4414: and the arena's leftovers go with it: a fire lit
                   in the cleared arena was a working Cook spot on the farm for
                   its 45 s (sweep V11 G3-6, the v2.3.1748 bug come back) */
                changeZone(S, 'farm_home');
                updateZoneDimensions('farm_home');
                S.map = generateZoneMap('farm_home');
                var _fz = ZONES.farm_home;
                globalThis.TOWN_W = _fz.w * TILE;
                globalThis.TOWN_H = _fz.h * TILE;
                globalThis.COLS = _fz.w;
                globalThis.ROWS = _fz.h;
                S.monsters = [];
                S.gatherNodes = [];
                S.groundLoot = [];
                S.hitParticles = [];
                S.deathExplosions = [];
                S.arrows = [];
                S.slimeProjectiles = []; /* v2.3.1181: slime orbs kept flying across zone loads (absolute coords, no zone check) and could hit the player in the new zone */ S.snowballBursts = []; /* v2.3.2217: and an undrained burst would pop in the new zone at old coords */ S.arrowBlasts = []; /* v2.3.2279: same, for the bow blast */ S.slimeShockwaves = []; /* v2.3.2912: and the slime burst's shockwave */
                /* v2.3.3136: back at the Dungeon Workshop's board, held under
                   the farm's loading screen until it is all there
                   (game/farmTrip.js; v2.3.1406 only kicked the load) */
                S.player.x = FARM_FROM_WORKSHOP.x;
                S.player.y = FARM_FROM_WORKSHOP.y;
                S._zoneWipe = Date.now();
                holdFarmUntilReady(S);
                if (S.channel) {
                  try { act('move', { x: S.player.x, y: S.player.y, z: 'farm_home', vx: 0, vy: 0 }); } catch (e) {}   /* v2.3.5189: through the action door (actions.js) */
                }
              });
              /* ═══ v2.3.3565: THE BOSS'S CHEST, AND THE CLEAR'S XP ═══
                 A world dungeon's clear also pays the boss's chest and puts
                 its XP into the weapons you fought with there
                 (server/src/dungeonreward.js); the event says what, and the
                 clear's card shows it (game/bossChest.js,
                 ui/mobile/DungeonClearHud.jsx).  Display only: the coins and
                 the bag arrive on the worker's echo. */
              setDungeonClearReward(S, payload.zone, payload.chest, payload.skillXp, Date.now());
              break;
            }
          case 'dungeon_error':
            {
              pushDmgPopup(S, S.player.x, S.player.y - 30, (payload && payload.message) || 'Dungeon unavailable', '#ff5e6c');
              cue('forgeFail', 0.7);   /* v2.3.3343: the loss sting, softer (a beep(), silent) */
              break;
            }
          case 'parry':
            {
              /* ═══ v2.3.1731: PARRY ═══
                 Display-only.  The server decided this (it timestamps the
                 shield's raise and measures the hit against it) and the
                 damage negation already rode in on monster_attack — nothing
                 here may re-decide or re-apply anything.

                 NOT routed through blockRingBus.resolveIncoming, despite
                 that being the dormant parry code this feature was supposed
                 to wake: it runs its OWN 150ms timing test, so calling it
                 would mean two authorities disagreeing about whether a parry
                 happened, and the client would lose that argument on every
                 laggy phone.  The ring's decision function stays dormant;
                 only the celebration is wanted here. */
              if (!payload || !S.player) break;
              /* ═══ v2.3.3264: A PLAYER PARRIED YOUR BLOW ═══
                 A parried monster loses its swing; a parried player is
                 STAGGERED for the parry's `ms`, the worker refusing every blow
                 they send meanwhile (server pvpextras.js _pvpParry).  This page
                 sends none (combatHelpers.staggerRefused) and says why. */
              if (payload.attackerId && S.myId && payload.attackerId === S.myId) {
                var _stgMs = Math.max(0, Math.min(3000, Number(payload.ms) || 1500));
                S._staggerUntil = Date.now() + _stgMs;
                S._staggerNoteAt = Date.now();
                pushDmgPopup(S, S.player.x, heroPopupY(S), 'Staggered!', '#e9a27a', { taken: true });
                try { BT_AUDIO.play('shield-block', { vol: 0.5, rate: 0.85 }); } catch (e) { /* sound only */ }
                if (window.__btProbe) { try { (window.__btPvpExtras || (window.__btPvpExtras = [])).push({ parriedBy: payload.targetId, ms: _stgMs, at: Date.now() }); } catch (e) { /* probe only */ } }
                break;
              }
              cancelWindup(S._telegraphZones, payload.monsterId);
              if (payload.targetId && S.myId && payload.targetId !== S.myId) {
                /* v2.3.3343: another player's parry is heard where they stand,
                   at their share by distance (it was silent) */
                var _ppO = S.others && S.others[payload.targetId];
                if (_ppO && _peerInZone(S, payload.targetId)) cuePeer(S, 'parry', typeof _ppO.renderX === 'number' ? _ppO.renderX : _ppO.x, typeof _ppO.renderY === 'number' ? _ppO.renderY : _ppO.y);
                break;
              }
              var _pX = typeof payload.x === 'number' ? payload.x : S.player.x;
              var _pY = typeof payload.y === 'number' ? payload.y : S.player.y;
              pushDmgPopup(S, S.player.x, S.player.y - 46, 'PARRY!', '#8FD6A0');
              if (!S._impactRings) S._impactRings = [];
              S._impactRings.push({
                x: _pX, y: _pY, ts: Date.now(), color: '#8FD6A0', maxR: 46, duration: 320,
              });
              /* v2.3.3343: the parry's bright clang with the shield under it
                 -- this was a beep(), which plays nothing (SOUND-GAPS) */
              cue('parry');
            }
            break;

          /* ═══ v2.3.2279: THE BOW SPECIAL'S BLAST -- the visual half ═══
             Server-emitted (server/src/arrowblast.js) and DISPLAY-ONLY: every
             point of its damage already arrived on monster_hit, so a client
             that drops this still has a correct game, it just misses the
             fireball.  Drawn for EVERYONE in the zone, including the shooter
             -- the client does not predict it -- so there is one source of
             truth for where it went off and nobody sees a second ghost
             explosion beside the real one.
             The queue is drained by effectsRenderer._updateArrowBlasts, which
             sizes the sprite off `r`, the server's own blast radius, so a
             retune on the worker needs no client edit. */
          case 'arrow_boom':
            {
              if (!payload) break;
              if (payload.zone && S.currentZone && payload.zone !== S.currentZone) break;
              if (typeof payload.x !== 'number' || typeof payload.y !== 'number') break;
              if (!S.arrowBlasts) S.arrowBlasts = [];
              /* Bounded: a burst of these must never grow the queue faster
                 than the renderer drains it (one frame). */
              if (S.arrowBlasts.length < 8) {
                S.arrowBlasts.push({ x: payload.x, y: payload.y, r: payload.r, at: Date.now() });
              }
              /* v2.3.2279 QA: the server's own blast point, kept after the
                 renderer drains the queue.  A scenario that inferred it from
                 the arrow's last known position measured the wrong circle --
                 a stuck arrow rides a monster that is still walking. */
              S._lastArrowBoom = { x: payload.x, y: payload.y, r: payload.r, at: Date.now(),
                targets: payload.targets || [] };
              /* v2.3.3248: in full for the shooter, by distance for the
                 rest -- it boomed on every phone in the Wheel. */
              var _abK = payload.id && payload.id === S.myId ? 1 : earVol(S, payload.x, payload.y);
              if (_abK > 0) { try { BT_AUDIO.play('tree-fall', { vol: 0.7 * _abK }); } catch (e) { /* audio is best-effort */ } }
            }
            break;

          case 'element_nova':
            {
              /* ═══ v2.3.1734: ELEMENT BURST — the visual half ═══
                 Server-emitted (server/src/burst.js) and DISPLAY-ONLY for
                 damage: every point of it already arrived on monster_hit.
                 This paints two things, and the second one is why the
                 event exists at all:

                 1. The nova ring at the server's position and radius, in
                    the element's colour, plus a puff of that element's
                    ambient particles.  Drawn for everyone in the zone, so
                    a party sees each other's bursts.

                 2. THE STATUS, applied to each target's LOCAL monster
                    object.  The server owns statuses and does not sync
                    them — the client's own m.statuses map is what feeds
                    the ambient element particles (monsterCombat.js) and
                    the coloured pip row above the monster
                    (entityRenderer.js).  Without this the burst's whole
                    point (it applies your element to a pack) would be a
                    completely invisible mechanic.  Purely cosmetic: the
                    local tick runs with applyHp:false against a server
                    zone (v2.3.1114), so this never touches HP, and a
                    duration that drifts from the server's is a particle
                    fading early.  A status id the closed table doesn't
                    know renders nothing. */
              if (!payload || !S.monsters) break;
              if (payload.zone && S.currentZone && payload.zone !== S.currentZone) break;
              var _nvElem = ELEMENTS[payload.element] ? payload.element : null;
              if (!_nvElem) break; /* never render an arbitrary wire string */
              var _nvColor = ELEMENTS[_nvElem].color;
              var _nvNow = Date.now();
              var _nvX = payload.x || 0, _nvY = payload.y || 0;
              var _nvR = payload.r || 70;
              if (!S._impactRings) S._impactRings = [];
              /* Two rings at different rates read as an expanding shell
                 rather than a flat circle.  maxR is scaled by 1/1.5
                 because the renderer sweeps (0.5 + age) x maxR, so the
                 outer ring lands on the radius the server actually
                 tested — the same "never draw a lie about the radius"
                 rule the telegraph markers follow. */
              S._impactRings.push({ x: _nvX, y: _nvY, ts: _nvNow, color: _nvColor, maxR: _nvR / 1.5, duration: 420 });
              S._impactRings.push({ x: _nvX, y: _nvY, ts: _nvNow, color: '#ffffff', maxR: _nvR / 2.2, duration: 260 });
              if (S.hitParticles && S.hitParticles.length < 300) {
                for (var _nvI = 0; _nvI < 16; _nvI++) {
                  var _nvA = (_nvI / 16) * Math.PI * 2;
                  S.hitParticles.push({
                    x: _nvX, y: _nvY,
                    vx: Math.cos(_nvA) * (2 + Math.random() * 2.5),
                    vy: Math.sin(_nvA) * (1.4 + Math.random() * 1.8) - 0.6,
                    life: 0.55 + Math.random() * 0.3, color: _nvColor,
                    size: 1.5 + Math.random() * 1.5,
                  });
                }
              }
              if (payload.id === S.myId) S.screenShake = Math.max(S.screenShake || 0, 3);
              /* v2.3.3343: the blast HEARD where it goes off -- yours in full,
                 another player's at their share by distance (it played
                 nothing; SOUND-GAPS) */
              if (payload.id === S.myId) cue('burstNova');
              else cuePeer(S, 'burstNova', _nvX, _nvY);
              var _nvIds = Array.isArray(payload.targets) ? payload.targets : [];
              if (_nvIds.length && STATUS_DEFS[payload.status]) {
                /* One pass over the zone's monsters against a Set, rather
                   than a .find per target: a nova can name a dozen ids and
                   the zone list is walked every frame already. */
                var _nvSet = new Set(_nvIds);
                for (var _nvJ = 0; _nvJ < S.monsters.length; _nvJ++) {
                  var _nvM = S.monsters[_nvJ];
                  if (_nvM && _nvM.alive && _nvSet.has(_nvM.id)) {
                    applyStatus(_nvM, payload.status, null, _nvNow);
                  }
                }
              }
            }
            break;

          case 'ability_windup':
            {
              /* v2.3.2824: a PEER's whirlwind is winding up (server
                 abilities.js).  Our own ring is drawn from the press
                 (S._whirlWindup), so only another player in this zone gets an
                 entry; the renderer follows them and drops it when it ends.
                 Numbers are coerced -- this is server-emitted (privileged),
                 but it only ever gates a drawing. */
              var _wp = payload || {};
              if (_wp.playerId && _peerInZone(S, _wp.playerId) && (!_wp.zone || _wp.zone === S.currentZone)) {
                if (!S._peerWindups) S._peerWindups = Object.create(null);
                var _wn = Date.now();
                S._peerWindups[_wp.playerId] = { t0: _wn, until: _wn + Math.max(0, Math.min(5000, Number(_wp.ms) || 0)),
                  r: Math.max(0, Math.min(600, Number(_wp.radius) || 240)) };
                /* v2.3.3343: ...and HEARD, as your own is -- the whirlwind's
                   clip from the press, its loudest part on the strike
                   (abilities.js), at their share by distance (it was silent) */
                try {
                  var _wpo = S.others[_wp.playerId];
                  var _wpk = peerShare(S, typeof _wpo.renderX === 'number' ? _wpo.renderX : _wpo.x, typeof _wpo.renderY === 'number' ? _wpo.renderY : _wpo.y);
                  if (_wpk > 0) { BT_AUDIO.play('whirlwind', { vol: 0.9 * _wpk }); S._peerWindups[_wp.playerId].heard = true; }
                } catch (e) { /* sound only */ }
              }
              break;
            }

          case 'monster_ability':
            {
              /* ═══ v2.3.1730: STANDARD-ZONE TELEGRAPHS ═══
                 Owner: "Monsters are also 'dumb' ... There's no strategy.
                 No timed blocking, no dodging."  Brutes and stalkers now
                 wind up a heavy attack (server/src/telegraph.js) and the
                 wind-up is the whole point — this renders the tell.

                 DISPLAY-ONLY, exactly like dungeon_boss_ability below: the
                 damage arrives on the authoritative monster_attack, so
                 nothing here may touch hp/alive/dmg.  An old client that
                 ignores this type still takes the correct damage and simply
                 does not see the warning, which is what makes the event
                 deploy-order safe with no caps flag (monster_projectile set
                 that precedent).

                 Separate case rather than a relaxed gate on the boss one:
                 that handler drops anything outside S._serverDungeon, and
                 widening it would let a dungeon event render in the
                 overworld.  The whitelist discipline is the same — an
                 unknown ability string renders nothing at all. */
              if (!payload || !S.player) break;
              if (payload.zone && S.currentZone && payload.zone !== S.currentZone) break;
              /* v2.3.1812: `lunge` is fodder's beginner tell (owner: "Yes
                 give fodder a tell").  This whitelist is the reason it
                 needs an entry AT ALL — an ability the client does not
                 know renders NOTHING, silently, which is this codebase's
                 signature failure.  server/test/mirror-audit now pins
                 these keys against TELEGRAPH.KITS so a future kit cannot
                 ship server-side and simply not appear.
                 Softer orange than the brute's amber and a smaller shake
                 below: the tell should read as "here it comes", not as
                 "you are in trouble". */
              var _maLabels = { slam: 'SLAM!', pounce: 'POUNCE!', lunge: 'LUNGE!', roar: 'ROAR!', combo: '!', charge: '!', volley: '!', stomp: '!', quake: '!' };   /* v2.3.3621: the mummy's roar; v2.3.4011: the tiers' moves, no words */
              var _maColors = { slam: '#f5c542', pounce: '#2C3E50', lunge: '#E8955A', roar: '#E6D3A8', combo: '#f0a050', charge: '#ea580c', volley: '#9fd8ff', stomp: '#c8a070', quake: '#f5c542' };
              var _maShake = { slam: 8, pounce: 5, lunge: 3, roar: 6, combo: 4, charge: 7, volley: 3, stomp: 7, quake: 9 };
              /* v2.3.4011: a move's own parts (src/networking/monsterMoveEvents.js):
                 an elder's enrage, a volley's balls; then its warning's
                 shape rides the ring below */
              if (monsterMoveEvent(S, payload)) break;
              /* ═══ v2.3.2215: THE UNIVERSAL BASIC-ATTACK TELL ═══
                 Every monster now winds up before an ordinary swing or throw
                 (server/src/telegraph.js BASIC_WINDUP).  Handled ABOVE the
                 kit whitelist and returning early, because it is a different
                 kind of event: it fires roughly every 1.5s per engaged
                 monster, so it deliberately gets NO popup, NO screen shake
                 and NO beep — a label per jab would be noise, and the noise
                 is what made the shipped kit telegraphs unreadable.  It lights the ground in
                 monsterMoveEvent and animates the body here.  Whitelisted like the kits (mirror-audit
                 pins the pair) so a future server kind cannot render an
                 arbitrary wire string. */
              /* ═══ v2.3.2221: THE SNOW-PILE BURROW ═══
                 Three phases off one ability, each with its own strip.  The
                 pile sets _invulnerable, which is the SAME flag the boss
                 phases already use — so the IMMUNE popup on a swing into it
                 comes for free and reads identically to every other
                 "you can't hurt this right now" in the game.

                 Duration is stamped from the server's own ms, and the phase
                 self-clears when it expires (see entityRenderer): the server
                 sends no "done" event, and a delta cannot express a REMOVED
                 field, so a client that missed the last transition must be
                 able to recover on its own rather than hold the mound
                 forever. */
              /* ═══ v2.3.2224: THE BLUE SLIME'S DEATH BURST ═══
                 The swell IS the telegraph, so the ground ring uses the same
                 _telegraphZones the kits draw -- one visual language for
                 "this circle is about to hurt", rather than a second one the
                 player has to learn. */
              if (payload.ability === 'burst') {
                var _sbM = monsterById(S.monsters, payload.monsterId);
                if (_sbM && _sbM._burstPeakFrom) break; // already detonated this life
                if (payload.phase === 'swell') {
                  var _sbMs = Math.max(120, Math.min(4000, Number(payload.ms) || 800));
                  if (_sbM) {
                    _sbM._burstFrom = Date.now();
                    _sbM._burstUntil = Date.now() + _sbMs;
                    _sbM._burstScale = Math.max(1, Math.min(6, Number(payload.scale) || 3.5));
                    /* v2.3.3343: the swell is HEARD too -- the slime orb's
                       splort stretched long and low, by distance (it swelled
                       in silence; SOUND-GAPS) */
                    cueAt(S, 'blueSwell', _sbM.x, _sbM.y);
                  }
                } else if (payload.phase === 'execute') {
                  if (_sbM) {
                    _sbM._burstUntil = 0; _sbM._burstFrom = 0;
                    /* v2.3.2227: hand the peak size to the death burst.  The
                       slime's own explosion (slime-death-v10, 15 frames) used
                       to play at 1x because clearing the swell snapped the
                       sprite back first -- so the thing that blew up was not
                       the thing that had just filled the screen.  The
                       renderer releases this on its own after the animation's
                       length, which it owns. */
                    _sbM._burstPeakFrom = Date.now();
                  }
                  /* v2.3.2226: and the ground splat with it -- it was a
                     minted radial blob sized to the blast, which is a
                     code-drawn impact area by another name.  What is left is
                     what does not look drawn: the camera kick and the sound.
                     A real goo-burst strip is the upgrade here. */
                  /* ═══ v2.3.2912: A SHOCKWAVE, AND THE SHAKE ONLY IF IT GOT YOU ═══
                     Owner: "when the slime explodes make an explosion effect
                     like a shockwave in the damage area.  Also if you're
                     within damage radius when it explodes make the screen do
                     a little shake".  The wave is drawn by effectsRenderer
                     (_updateSlimeShockwaves) at the worker's own ax/ay/radius.
                     The shake used to be 10 for EVERYONE who could see the
                     slime; now it is a smaller 6, and only inside the radius
                     -- measured from where we stand now against the same
                     centre and radius telegraph.js resolved the hit with.  An
                     older worker that sends no radius falls back to 110, its
                     SLIME_BURST.RADIUS. */
                  var _sbX = (typeof payload.ax === 'number') ? payload.ax : (_sbM ? _sbM.x : NaN);
                  var _sbY = (typeof payload.ay === 'number') ? payload.ay : (_sbM ? _sbM.y : NaN);
                  var _sbR = Math.max(10, Math.min(600, Number(payload.radius) || 110));
                  if (isFinite(_sbX) && isFinite(_sbY)) {
                    if (!S.slimeShockwaves) S.slimeShockwaves = [];
                    if (S.slimeShockwaves.length < 8) S.slimeShockwaves.push({ x: _sbX, y: _sbY, r: _sbR, at: Date.now() });
                    /* v2.3.3679: and what it leaves: the trees and props in
                       its radius broken (in the Wheel), soot on the ground */
                    slimeBlastAftermath(S, _sbX, _sbY, _sbR);
                    var _sbPl = S.player;
                    if (_sbPl && !S._dying) {
                      var _sbDx = _sbPl.x - _sbX, _sbDy = _sbPl.y - _sbY;
                      if (_sbDx * _sbDx + _sbDy * _sbDy <= _sbR * _sbR) {
                        S.screenShake = Math.max(S.screenShake || 0, 6);
                      }
                    }
                  }
                  /* v2.3.3248: heard by how near it went off (hitSounds.earVol),
                     not by every phone in the Wheel (OPEN-DECISIONS 22). */
                  var _sbK = isFinite(_sbX) && isFinite(_sbY) ? earVol(S, _sbX, _sbY) : 1;
                  /* v2.3.3343: the blast itself -- this was a beep(), which
                     plays nothing; the slime's own splat comes with its kill */
                  if (_sbK > 0) cue('blueBurst', _sbK);
                }
                break;
              }
              var _burPhases = { dig: 1, pile: 1, emerge: 1 };
              if (payload.ability === 'burrow' && _burPhases[payload.phase]) {
                var _buM = monsterById(S.monsters, payload.monsterId);
                if (_buM) {
                  /* v2.3.2244 (post-review): the ceiling was 6000 from when
                     PILE_MAX_MS was 4000; v2.3.2225 doubled the pile to 8000
                     and left this behind, so the renderer's self-clear
                     (_burUntil + 500) surfaced him on the client at 6.5s
                     while the worker still had him intangible -- and, now,
                     hurting to touch -- for another 1.5s.  9000 covers the
                     cap with the same margin the old number had.
                     ═══ v2.3.2251: 9000 STAYS, THOUGH THE PILE IS NOW 3000 ═══
                     Tightening this to match the new cap looks tidy and is a
                     deploy-order regression: this client can meet a worker
                     still running the 8000ms pile (the worker deploys on merge,
                     the page can be a cached tab), and a 3000 ceiling would
                     self-clear the mound five seconds early -- rendering an
                     ordinary snowman who shrugs off hits and hurts to touch,
                     which is the v2.3.2244 bug in the other direction.  The
                     duration is carried on the event (`payload.ms`), so the
                     client never needs to know the constant; this is only a
                     sanity ceiling and it should stay ABOVE the largest value
                     any live worker might send. */
                  var _buMs = Math.max(80, Math.min(9000, Number(payload.ms) || 400));
                  /* v2.3.3343: digging in and bursting out are heard, by
                     distance (both were silent; SOUND-GAPS) */
                  if (payload.phase === 'dig' && _buM._burPhase !== 'dig') cueAt(S, 'burrow', _buM.x, _buM.y);
                  else if (payload.phase === 'emerge' && _buM._burPhase !== 'emerge') cueAt(S, 'emerge', _buM.x, _buM.y);
                  _buM._burPhase = payload.phase;
                  _buM._burFrom = Date.now();
                  _buM._burUntil = Date.now() + _buMs;
                  _buM._invulnerable = payload.phase === 'pile';
                  /* A body mid-collapse has no swing to finish. */
                  _buM._shootAnimEnd = 0; _buM._tgUntil = 0;
                  /* v2.3.2700: a shield bonk dazes him -- start the stars NOW.
                     The worker's stun also arrives as `st` on the next monster
                     tick (tick.js), and that alone would draw them; this closes
                     the gap before it, so the stars come up WITH him rather than
                     a tick late.  A RELATIVE duration (dazeMs), not an epoch, so
                     it carries no clock skew -- and MAX, the same rule the `st`
                     merge uses, so neither can cut the other short. */
                  if (payload.bonk && payload.phase === 'emerge') {
                    var _bkDaze = Math.max(0, Math.min(5000, Number(payload.dazeMs) || 0));
                    if (_bkDaze > 0) _buM._stunUntil = Math.max(_buM._stunUntil || 0, Date.now() + _bkDaze);
                  }
                }
                /* ═══ v2.3.2700: ...AND THE SNOW FLIES OFF THE SHIELD ═══
                   Owner: "pop up early with a little powder ... like it just
                   slammed into your shield."  The powder is the snowball's own
                   burst strip, smaller -- snow off a shield, drawn in the art the
                   game already uses for snow hitting something, and small
                   because the owner said LITTLE.  Above px/py, which the worker
                   puts halfway between him and the shield he hit.
                   Outside the monster lookup on purpose: the powder belongs to
                   the place, and a client that has not got this monster in its
                   list yet should still see the snow where the shield is.  The
                   "Blocked!" popup and the shield clang are NOT added here --
                   they arrive on the blocked monster_attack the worker sends
                   for the same slam, the one every block already draws. */
                if (payload.bonk && payload.phase === 'emerge'
                    && typeof payload.px === 'number' && typeof payload.py === 'number') {
                  if (!S.snowballBursts) S.snowballBursts = [];
                  /* LIFTED to shield height.  px/py is a GROUND point (between
                     his feet and the player's), and a burst drawn there is white
                     snow on white snow -- the first screenshots of this showed
                     nothing at all.  34 world px up puts it against the shield
                     and his body, where the slam actually is, and where it has
                     something darker behind it to read against.  0.75x: still
                     smaller than a thrown ball's burst ("a little powder"), but
                     0.6x vanished against the snow even at chest height. */
                  if (S.snowballBursts.length < 12) {
                    S.snowballBursts.push({ x: payload.px, y: payload.py - 34, at: Date.now(), scale: 0.75 });
                  }
                  /* A small kick for the one whose shield it hit, not for
                     everyone watching. */
                  if (payload.targetId && payload.targetId === S.myId) {
                    S.screenShake = Math.max(S.screenShake || 0, 4);
                  }
                }
                break;
              }
              var _bwKinds = { swing: 1, throw: 1 };
              if (payload.phase === 'windup' && _bwKinds[payload.ability]) {
                var _bwMs = Math.max(80, Math.min(3000, Number(payload.ms) || 400));
                var _bwM = monsterById(S.monsters, payload.monsterId);
                if (_bwM) {
                  /* The existing throb (entityRenderer _windupFx) reads these
                     two, so the tell is the same visual language as a kit
                     cast — just shorter and quieter. */
                  _bwM._tgFrom = Date.now();
                  _bwM._tgUntil = Date.now() + _bwMs;
                  /* And the ATTACK SHEET, for any monster that has one.  This
                     branch is why the sheets exist: _shootAnim* has been read
                     by the renderer for versions but was only ever written by
                     the client-local AI, which does not run for server-driven
                     monsters — so no monster in a live zone has ever played an
                     attack animation.  Every future per-monster attack strip
                     lights up here the moment its art lands, with no further
                     wiring. */
                  _bwM._shootAnimStart = Date.now();
                  _bwM._shootAnimEnd = Date.now() + _bwMs;
                  /* v2.3.2216: and WHICH basic this is, because the art is
                     not interchangeable.  The snowman's only attack strip is
                     a snowball throw, but he melee-pokes inside his 100px
                     minRange — which is exactly where you stand to fight him
                     — so stamping this field blind made every melee poke
                     play a throw: a ball appeared in his hand and no
                     projectile ever followed it.  The renderer gates the
                     throw strip on this. */
                  _bwM._shootAnimKind = payload.ability;
                  _bwM._blowKind = 'spray'; _bwM._blowR = 0;   /* v2.3.4355: an ordinary blow's water (rendering/waterAttackFx.js) */
                  /* v2.3.2217: a stale release from the PREVIOUS throw would
                     make the renderer think this one has already left his
                     hand, so it plays the follow-through over the wind-up. */
                  _bwM._throwReleaseAt = 0;
                }
                break;
              }
              var _maLabel = _maLabels[payload.ability];
              if (!_maLabel) break; /* never render an arbitrary wire string */
              var { x: _maX, y: _maY } = abilityPoint(payload, S.player);
              if (payload.phase === 'telegraph') {
                /* v2.3.4026: no word over it (the owner: "Remove all text announcing what attacks or things the monsters are doing. It's lame.") -- the table stays the whitelist; the ring, wind-up, shake and sound stay */
                /* The ground marker is the readable half of the tell: it
                   shows WHERE, at the radius the server will actually test,
                   so stepping out is an informed choice rather than a
                   guess.  Drawn for the full wind-up. */
                if (typeof payload.ax === 'number' && typeof payload.ay === 'number') {
                  if (!S._telegraphZones) S._telegraphZones = [];
                  S._telegraphZones.push({
                    x: payload.ax, y: payload.ay, r: payload.radius || 55, mid: payload.monsterId,
                    ts: Date.now(), duration: payload.ms || 800,
                    color: moveColor(S, payload, _maColors[payload.ability] || '#fbbf24'),   /* v2.3.4011: a move's in its monster's element colour */
                    geo: moveGeometry(payload),   /* v2.3.4011: a lane, a fan, two rings (telegraphShapes.js); null for a ring */
                  });
                }
                /* ═══ v2.3.1811: AND MARK THE MONSTER ITSELF ═══
                   Owner: "add monster attack animations or just having you
                   add something to them so that way attacks are predictable
                   enough to block."
                   The ground marker above says WHERE and is genuinely the
                   readable half — but it is on the FLOOR, and the thing a
                   player watches in a fight is the enemy.  Stamping the
                   wind-up on the monster lets entityRenderer make the body
                   itself load up, so the tell is where the eye already is.
                   monsterId is already in this payload; no wire change. */
                var _tgm = payload.monsterId ? monsterById(S.monsters, payload.monsterId) : null;
                if (_tgm) {
                  var _tgNow = Date.now();
                  _tgm._tgFrom = _tgNow;
                  _tgm._tgUntil = _tgNow + (payload.ms || 800);
                  /* v2.3.4355: a look whose attack strip is its specials'
                     wind-up too (the water frog: MONSTER_VARIANTS
                     `telegraphAttack`) plays it over this warning, as a
                     swing's wind-up does above */
                  var _tgV = MONSTER_VARIANTS[_tgm.archetype || _tgm.type];
                  if (_tgV && _tgV.telegraphAttack) {
                    _tgm._shootAnimStart = _tgNow;
                    _tgm._shootAnimEnd = _tgNow + Math.max(80, Math.min(3000, Number(payload.ms) || 800));
                    _tgm._shootAnimKind = 'swing';
                    /* ...and its water: a ring for a slam, at the
                       worker's own radius (data/waterAttack.js) */
                    _tgm._blowKind = waterBlowKind(payload.ability);
                    _tgm._blowR = Number(payload.radius) > 0 ? Number(payload.radius) : 0;
                  }
                }
                /* v2.3.3248: the warning beep for whoever is near the caster
                   or where it aims (its target stands there): the Wheel is one
                   zone, and every wind-up in it beeped on every phone. */
                var _tgK = Math.max(earVol(S, _maX, _maY),
                  (typeof payload.ax === 'number' && typeof payload.ay === 'number') ? earVol(S, payload.ax, payload.ay) : 0);
                /* v2.3.3343: ...a beep(), which plays nothing.  The wind-up is
                   heard now: a slow swell before a slam, a low rush before a
                   lunge (SOUND-GAPS). */
                /* v2.3.3621: a mummy's roar is its roar (the owner's dragon,
                   higher and shorter: data/eventSounds.js mummyRoar) */
                if (_tgK > 0) cue(payload.ability === 'slam' || payload.ability === 'stomp' || payload.ability === 'quake' ? 'windSlam' : payload.ability === 'roar' ? 'mummyRoar' : 'windLunge', _tgK);   /* v2.3.4011: the slams' swell */
                break;
              }
              /* execute — a landed hit shakes, a whiff deliberately does
                 not, so "I got out of the way" reads as a win on screen.
                 v2.3.3248: FELT WHERE IT LANDED (OPEN-DECISIONS 22).  The
                 Wheel is one zone, so this shook, punched and beeped every
                 phone in it for every slam anywhere (events by place, #901,
                 cut that to 2,800 px, still mostly off screen).  The shake,
                 the camera's kick and the beep now go by how near you are to
                 where it landed, on the hits' own curve (hitSounds.earVol:
                 all of it within 220 px -- the one it hit stands inside the
                 ring -- none past 1,150).  The ring and MISS are drawn where
                 they happen, as before. */
              var _exK = earVol(S, _maX, _maY);
              var _field = fieldImpact(monsterById(S.monsters, payload.monsterId), payload, Date.now());
              if (_field || payload.hit) (S._impactRings ||= []).push(_field || {
                x: _maX, y: _maY, ts: Date.now(), color: _maColors[payload.ability] || '#f5c542',
                maxR: payload.radius || 55, duration: 400,
              });
              if (payload.hit) {
                if (_exK > 0) {
                  S.screenShake = Math.max(S.screenShake || 0, Math.round((_maShake[payload.ability] || 5) * _exK));
                  /* v2.3.2200: a landed telegraph also KICKS the camera
                     toward the impact — the big attacks should read bigger
                     than an ordinary hit's shake alone. */
                  var _cpAngT = Math.atan2(_maY - S.player.y, _maX - S.player.x);
                  S._camPunch = { dx: Math.cos(_cpAngT) * 8 * _exK, dy: Math.sin(_cpAngT) * 8 * _exK, ts: Date.now() };
                  /* v2.3.3343: the landing HEARD (this was a beep(), silent):
                     a slam's thud on the ground; a lunge's rush (the blow on
                     whoever it caught is their own monster_attack's sound) */
                  if (payload.ability === 'slam' || payload.ability === 'stomp' || payload.ability === 'quake') cue('slamHit', _exK);   /* v2.3.4011: + the moves' slams */
                  else cue('lungeMiss', 0.6 * _exK);
                }
              } else {
                pushDmgPopup(S, _maX, _maY - 30, 'MISS', '#8FD6A0');
                /* v2.3.3343: a slam still hits the ground; a lunge whooshes
                   past (a beep(), silent) */
                if (_exK > 0) cue(payload.ability === 'slam' || payload.ability === 'stomp' || payload.ability === 'quake' ? 'slamHit' : 'lungeMiss', _exK);   /* v2.3.4011: + the moves' slams */
              }
            }
            break;

          case 'dungeon_boss_ability':
            {
              /* v2.3.1194: server-scripted boss ability notice
                 (handoff item F follow-up -- the slam/charge/summon/
                 sweep kit moved from the dead local boss AI into
                 dungeon.js).  DISPLAY-ONLY on purpose: warning popup at
                 telegraph, ring/shake/beep at execute, mirroring the
                 legacy monsterCombat.js visuals.  All damage arrives
                 via the authoritative monster_attack + player_state
                 events; never mutate HP or monsters here (v2.3.1199:
                 sole exception is the cosmetic color tint on enrage --
                 display state only, never hp/alive/dmg). */
              if (!payload || payload.zone !== S._serverDungeon) break;
              var _dbaLabels = { slam: 'SLAM!', charge: 'CHARGE!', summon: 'Summon!', sweep: 'SWEEP!', enrage: 'ENRAGED!', siphon: 'DRAIN!', split: 'BURSTING!' };
              var _dbaColors = { slam: '#f5c542', charge: '#ea580c', summon: '#9333ea', sweep: '#a855f7', enrage: '#ff2020', siphon: '#22c55e', split: '#fbbf24' };
              var _dbaLabel = _dbaLabels[payload.ability];
              if (!_dbaLabel) break; /* whitelist -- never render arbitrary wire strings */
              var _dbaX = typeof payload.x === 'number' ? payload.x : S.player.x;
              var _dbaY = typeof payload.y === 'number' ? payload.y : S.player.y;
              /* ═══ v2.3.3558: THE GIANT SLIME SPLITS (server/src/slimeboss.js) ═══
                 The owner: "a giant slime that explodes and spawns small
                 (normal size slimes) ... but shrinks in size afterwards".  At
                 each quarter of its health the Goo Grotto's boss (and since
                 v2.3.3562 the Foundry Dome's) swells, goes off and throws out
                 its own slimes.  Drawn as a blue slime's
                 own burst is (the case above): the TELEGRAPH swells it by the
                 worker's `scale` over its `ms` -- the same `_burstUntil` the
                 renderer swells a dying slime by, which also makes it
                 intangible here (monsterVariants.js isIntangible), as the
                 worker refuses every hit while it swells -- with its warning
                 and the swell's sound.  The EXECUTE comes just after the
                 zone_state re-push that brought its new, smaller size and the
                 new slimes: the shockwave at the worker's radius, a big shake
                 inside it and a small one out of it, the blast's sound, and
                 each slime it named flown out of its middle (monsterCombat.js
                 `_popFrom`).  All display: its blast's damage comes on the
                 authoritative monster_attack, as every boss move's does. */
              if (payload.ability === 'split') {
                var _spM = monsterById(S.monsters, payload.monsterId);
                if (payload.phase === 'telegraph') {
                  var _spMs = Math.max(120, Math.min(4000, Number(payload.ms) || 1600));
                  if (_spM) {
                    _spM._burstFrom = Date.now();
                    _spM._burstUntil = Date.now() + _spMs;
                    _spM._burstScale = Math.max(1, Math.min(2, Number(payload.scale) || 1.3));
                  }
                  /* v2.3.4026: no "BURSTING!" (the owner had approved it on the
                     giant slime, docs/specs/slime-boss.md; his later "Remove all
                     text announcing what attacks ... the monsters are doing"
                     wins): its swell and sound say it */
                  cueAt(S, 'blueSwell', _dbaX, _dbaY);
                  break;
                }
                if (payload.phase === 'pop') {
                  /* its last form is dead, and the slimes it threw out that
                     still stand pop with it (the run is won): each splats as
                     any slime dies, but QUIETLY -- twenty splats at once on a
                     bus with no limiter is a roar -- and one plays for all */
                  var _ppIds = Array.isArray(payload.ids) ? payload.ids : [];
                  for (var _ppI = 0; _ppI < _ppIds.length && _ppI < 40; _ppI++) {
                    var _ppId = _ppIds[_ppI];
                    var _ppM = monsterById(S.monsters, _ppId);
                    if (_ppM) _ppM._quietDeath = true;
                  }
                  if (_ppIds.length) {
                    try { BT_AUDIO.play('slime-death', { vol: 0.425 }); } catch (_pe) { /* never block the clear on a sound */ }
                  }
                  break;
                }
                if (payload.phase !== 'execute') break;
                if (_spM) { _spM._burstUntil = 0; _spM._burstFrom = 0; }
                var _spR = Math.max(10, Math.min(600, Number(payload.radius) || 110));
                if (!S.slimeShockwaves) S.slimeShockwaves = [];
                if (S.slimeShockwaves.length < 8) S.slimeShockwaves.push({ x: _dbaX, y: _dbaY, r: _spR, at: Date.now() });
                slimeBlastAftermath(S, _dbaX, _dbaY, _spR);   /* v2.3.3679: its soot (a dungeon has no Wheel objects to break) */
                var _spPl = S.player;
                if (_spPl && !S._dying) {
                  var _spDx = _spPl.x - _dbaX, _spDy = _spPl.y - _dbaY;
                  S.screenShake = Math.max(S.screenShake || 0, _spDx * _spDx + _spDy * _spDy <= _spR * _spR ? 10 : 4);
                }
                cueAt(S, 'blueBurst', _dbaX, _dbaY);
                var _spIds = Array.isArray(payload.ids) ? payload.ids : [];
                var _spAt = Date.now();
                for (var _spI = 0; _spI < _spIds.length && _spI < 24; _spI++) {
                  var _spId = _spIds[_spI];
                  var _spS = monsterById(S.monsters, _spId);
                  if (_spS) _spS._popFrom = { x: _dbaX, y: _dbaY, at: _spAt, ms: 420, hop: 46 };
                }
                break;
              }
              if (payload.phase === 'telegraph') {
                /* Legacy telegraph read: amber "<ABILITY>!" over the boss.
                   /* v2.3.4026: no word over it (the owner: "Remove all text announcing what attacks or things the monsters are doing. It's lame.") -- the table stays the whitelist; the ring, wind-up, shake and sound stay */
                /* v2.3.3343: every boss sound here was a beep(), which plays
                   nothing (SOUND-GAPS) -- its warning now a deep swell and a
                   growl-like thump, and each move below its own sound */
                cue('bossWarn');
                break;
              }
              /* Execute visuals per ability (legacy colors/shake). */
              /* v2.3.4026: no word over it (the owner: "Remove all text announcing what attacks or things the monsters are doing. It's lame.") -- the table stays the whitelist; the ring, wind-up, shake and sound stay */
              if (payload.ability === 'slam' || payload.ability === 'sweep') {
                if (!S._impactRings) S._impactRings = [];
                S._impactRings.push({
                  x: _dbaX, y: _dbaY, ts: Date.now(),
                  color: _dbaColors[payload.ability],
                  maxR: payload.range || 80,
                  duration: payload.ability === 'slam' ? 400 : 300
                });
                S.screenShake = payload.ability === 'slam' ? 10 : 6;
                cue('bossSlam', payload.ability === 'slam' ? 1 : 0.7);   /* v2.3.3343 */
              } else if (payload.ability === 'charge') {
                cue('bossCharge');   /* v2.3.3343 */
              } else if (payload.ability === 'enrage') {
                /* v2.3.1199: soft anti-stall timer armed / ramped
                   server-side (BOSS_ABILITIES.ENRAGE).  Legacy enrage
                   visuals (monsterCombat.js: red popup + shake + low
                   sawtooth) plus a cosmetic red tint on the boss
                   sprite.  Best-effort tint: a full zone re-push (or
                   any v1 dirty-list resend) restores the server color,
                   but the event repeats every ramp step so it comes
                   back; the popup is the primary signal. */
                var _dbaBoss = monsterById(S.monsters, payload.monsterId);
                if (_dbaBoss) _dbaBoss.color = '#ff2020';
                if (payload.stacks > 1) {
                  pushDmgPopup(S, _dbaX, _dbaY - 45, '+' + (payload.pct || 0) + '% DMG', '#ff2020');
                }
                S.screenShake = 6;
                cue('bossEnrage');   /* v2.3.3343 */
              } else if (payload.ability === 'siphon') {
                /* v2.3.1217: life-drain.  DISPLAY-ONLY like the rest --
                   the boss's actual HP gain rides the authoritative
                   monster tick delta; here we just surface the heal as a
                   green "+N" over the boss and a rising two-note chime. */
                if (typeof payload.heal === 'number' && payload.heal > 0) {
                  pushDmgPopup(S, _dbaX, _dbaY - 45, '+' + toDisplayDamage(payload.heal), '#22c55e');   /* v2.3.2520: display scale */
                }
                cue('bossSiphon');   /* v2.3.3343 */
              } else {
                /* summon -- the fresh minions arrive via the zone_state
                   re-push that precedes this event. */
                cue('bossSummon');   /* v2.3.3343 */
              }
              break;
            }
          case 'arena_stake_placed':
            {
              /* v2.3.1128: the worker escrowed our sponsorship stake
                 (gold already debited server-side; the player_state
                 echo shows it).  Private ack -- just the confirm UI. */
              if (!payload) break;
              pushDmgPopup(S, S.player.x, S.player.y - 30, 'Staked ' + (payload.amount || 0) + 'G on ' + (payload.targetName || 'a gladiator'), '#f5c542');
              /* v2.3.4421: the bet drawn at the tap is real now: an error
                 for a later bet never takes it off (arenaStakes.js) */
              if (setArenaBets) setArenaBets(function (prev) { return markStakePlaced(prev, payload); });
              cue('betIn');   /* v2.3.3434: coins put down (it was silent) */
              break;
            }
          case 'arena_stake_result':
            {
              /* v2.3.1128: server-observed match settled our stake --
                 3x credit already applied via _creditPlayer (or the
                 stake went to the winning competitor).  Visuals only. */
              if (!payload) break;
              var _stR = S.rpg;
              if (payload.won) {
                if (_stR && _stR._compStats) _stR._compStats.totalGoldEarned += payload.payout || 0;
                if (!S.stats._betsWon) S.stats._betsWon = 0;
                S.stats._betsWon++;
                pushDmgPopup(S, S.player.x, S.player.y - 50, 'SPONSORSHIP PAID! +' + (payload.payout || 0) + 'G', '#3dd497');
                cue('betWon');   /* v2.3.3434: collect() is beep()s, silent */
              } else {
                pushDmgPopup(S, S.player.x, S.player.y - 50, 'Stake lost (-' + (payload.amount || 0) + 'G)', '#ff5e6c');
                cue('betLost');   /* v2.3.3434 */
              }
              if (_stR) setRpgState(_objectSpread({}, _stR));
              break;
            }
          case 'arena_stake_error':
            {
              pushDmgPopup(S, S.player.x, S.player.y - 30, (payload && payload.message) || 'Stake rejected', '#ff5e6c');
              /* v2.3.4421: the refused bet leaves the screen, and the form
                 comes back (it read "Bet placed" all round); only a still-
                 pending bet, never a placed one (arenaStakes.js) */
              if (setArenaBets && payload) setArenaBets(function (prev) { return dropRefusedStake(prev, payload); });
              cue('denied');   /* v2.3.3462: the owner's "denied" tick (a beep(), silent since v2.3.1103) */
              break;
            }
          case 'arena_stake_board':
            {
              /* v2.3.1210: server-summed spectator stake board (display
                 only -- PRIVILEGED, so it can't be forged; the worker
                 recomputes it from the escrow ledger on each
                 placement/settlement).  Stored on the state object and
                 read by PartyPanel's arena view (which re-renders on its
                 3s poll) -- no self-mint, no coin touch.  This is NOT
                 the legacy arena_bet relay (TRAPS #1); it's a distinct
                 privileged type carrying only per-competitor sums. */
              S._arenaStakeBoard = (payload && Array.isArray(payload.board)) ? payload.board : [];
              break;
            }
          case 'guild_quest_result':
            {
              /* v2.3.1128: server-verified guild quest turn-in.  Gold
                 and AP are already applied server-side (authoritative
                 player_state echo); here we adopt the server's ladder
                 index into the client-owned _guildProgress UI field and
                 replay the completion visuals the old local mint drew
                 (GuildPanel).  ADOPT, don't increment -- a re-sent
                 result can't double-advance the ladder. */
              if (!payload || !payload.skill) break;
              var _gqR = S.rpg;
              if (!_gqR) break;
              if (!_gqR._guildProgress) _gqR._guildProgress = {};
              _gqR._guildProgress[payload.skill] = (payload.index || 0) + 1;
              var _gqLvl = (_gqR.lifeSkills && _gqR.lifeSkills[payload.skill] && _gqR.lifeSkills[payload.skill].level) || 1;
              var _gqRank = getGuildRank(_gqLvl);
              if (!_gqR._titles) _gqR._titles = [];
              var _gqTitle = _gqRank.title + ' ' + payload.skill.replace(/([A-Z])/g, ' $1').trim();
              if (!_gqR._titles.includes(_gqTitle)) _gqR._titles.push(_gqTitle);
              if (_gqR._compStats) {
                _gqR._compStats.totalGoldEarned += payload.gold || 0;
                _gqR._compStats.questsCompleted++;
              }
              if (!S.stats._guildRanksEarned) S.stats._guildRanksEarned = 0;
              S.stats._guildRanksEarned++;
              if (_gqRank.rank >= 5) {
                if (!S.stats._guildMasterCount) S.stats._guildMasterCount = 0;
                S.stats._guildMasterCount++;
              }
              var _gqG = SKILL_GUILDS[payload.skill] || {};
              pushDmgPopup(S, S.player.x, S.player.y - 40, (_gqG.name || 'Guild') + ' quest complete!', _gqG.color || '#f5c542');
              pushDmgPopup(S, S.player.x, S.player.y - 25, '+' + (payload.gold || 0) + 'G +' + (payload.ap || 0) + 'AP', '#f5c542');
              cue('guildQuest');   /* v2.3.3434: every quest's turn-in chime -- collect() is beep()s, silent */
              syncRpgState(setRpgState, _gqR);
              saveRpgSoon();
              break;
            }
          case 'guild_quest_error':
            {
              pushDmgPopup(S, S.player.x, S.player.y - 30, (payload && payload.message) || 'Turn-in rejected', '#ff5e6c');
              cue('denied');   /* v2.3.3462 */
              break;
            }
          case 'inbox_delivered':
            {
              /* v2.3.1117: offline mail landed (market refund, trade
                 payout, wager return).  The credits are already applied
                 server-side and arrive via the authoritative player_state
                 echo -- this event only drives the "you received X"
                 system message.  A dedicated mail panel can replace this
                 later; the payload shape is docs/specs/inbox-escrow.md. */
              var _inbEntries = (payload && payload.entries) || [];
              /* v2.3.3462: mail is heard -- the owner's notification chime,
                 once for a batch (CUE_GAP_MS), never for the daily rewards'
                 payouts, which have their own news (below) */
              for (var _in = 0; _in < _inbEntries.length; _in++) {
                var _ins = _inbEntries[_in] && _inbEntries[_in].source;
                if (_ins !== 'daily' && _ins !== 'dailyquest' && _ins !== 'season' && _ins !== 'dailyspin') { cue('notify'); break; }
              }
              for (var _ie = 0; _ie < _inbEntries.length; _ie++) {
                var _e = _inbEntries[_ie] || {};
                var _ep = _e.payload || {};
                /* v2.3.3066: and the Wheel's Post Office keeps it -- every
                   delivery of this visit, the daily reward and what drained
                   at the join included (game/postOffice.js) */
                try { recordMail(S, _e); } catch (_me) { /* the mail is paid either way */ }
                /* v2.3.2037 (owner: "remove the 25 gold message").  The daily
                   login reward is 25 gold (CADENCE.DAILY_BASE_GOLD) and it
                   rides _creditPlayer like any other delivery, so it printed
                   "📫 You received +25 gold (Daily reward — day 1)" into chat
                   on EVERY login -- the first thing anyone read, every time.
                   Only the LINE is dropped; the gold is still paid, and the
                   coin counter still moves. Filtered on `source`, which
                   inbox.js already puts on the wire, rather than on the text
                   or the amount: a real delivery of 25 gold from a trade is
                   still worth announcing, and a match on "25" would have
                   silenced that too. */
                /* v2.3.2820 (2026-09-24 demo audit, owner: "Do the quick
                   polish"): the reward was paid and NEVER mentioned, so a
                   7-day streak nobody could see was not a reason to come
                   back.  It stays OUT of chat -- v2.3.2037's complaint was
                   the line sitting at the top of the feed every day -- and
                   shows once as the same small self-dismissing toast a store
                   sale uses (storeToastBus, 6s, tap to close).  The note is
                   the server's own ("Daily reward — day 3"). */
                /* v2.3.3140: the daily rewards' payouts (server dailyrewards.js)
                   -- a finished daily quest's coins, a claimed or season-end
                   tier's coins and items, the daily spin's pot taken or kept
                   at the day's end -- are announced by their own
                   rewards_state news (game/dailyRewards.js: a toast for a
                   quest or a kept pot, the window itself for a claim or a
                   pot taken), so they stay out of chat the way the daily
                   login reward has since v2.3.2037.  The coins and items are
                   already applied; the player_state echo carries them. */
                if (_e.source === 'dailyquest' || _e.source === 'season' || _e.source === 'dailyspin') continue;
                if (_e.source === 'daily') {
                  try {
                    var _dAmt = (_ep && _ep.amount) || 0;
                    /* v2.3.2820: the day now pays a CHEST (kind 'item'), so the
                       toast says where it went and what to do with it. */
                    /* v2.3.2820: a CHEST day announces itself with its own claim
                       window (ChestReveal.jsx opens once the intro lifts), so it
                       needs no toast; the gold fallback (liveflags
                       dailyChest:false) keeps the toast. */
                    if (_e.kind === 'item') continue;
                    var _dTxt = (_e.note || 'Daily reward') + (_dAmt ? ' · +' + _dAmt + ' gold' : '');
                    /* The worker pays this DURING the join, while the loading
                       screen is still up -- a 6s toast pushed now would time
                       out behind it and never be seen.  So it waits for the
                       intro to lift (BroTown stamps __introLiftedAt) and for
                       no zone-load / connect veil to be covering the game,
                       then shows; it gives up quietly after 90s. */
                    var _dT0 = Date.now();
                    var _dTry = function () {
                      var _S = window._gameState && window._gameState.current;
                      if (_S && _S.__introLiftedAt && !_S._zoneLoading && !_S._netHold) { storeToastBus.push(_dTxt); return; }
                      if (Date.now() - _dT0 < 90000) setTimeout(_dTry, 400);
                    };
                    _dTry();
                  } catch (_de) { /* a toast must never stop the mail */ }
                  continue;
                }
                /* ═══ v2.3.2533: A PIECE OF GEAR COMING HOME ═══
                   The comment above is right about gold, items and
                   weapons: the worker already applied them and the
                   player_state echo carries them, so this event is only a
                   message.  GEAR is the exception, and it is the other
                   half of v2.3.2532's local splice.

                   That splice takes a listed piece out of the bag you can
                   see, because the worker has escrowed it.  But the worker
                   also GIVES IT BACK -- on a take-down, on the 24h expiry,
                   on a listing whose record could not be written -- and
                   this client never reads the gear stashes off
                   player_state (gear-stash.md: making it a reader "is
                   still open").  So without this branch the piece returns
                   into a list nobody renders: you take your own listing
                   down and the plate is simply gone from your bag, with
                   the worker holding it where you cannot see it.  The
                   splice on its own turns "sold it twice" into "lost it".

                   So a gear delivery is adopted into the local stash here,
                   which is exactly what loot_credit and
                   quest_reward_stashed already do with dropped and quest
                   armour (wsClient.js).  The worker's copy stays the
                   record; this is the bag catching up with it, and the
                   hand-over's multiset merge converges the two on the next
                   login rather than doubling them.  Offline sellers are
                   covered by the same line: the mail drains at join and
                   arrives as this same event.

                   `field` is matched against the five literal names rather
                   than used to index anything -- it arrives over the wire
                   (TRAPS #6). */
                if (_e.kind === 'gear') {
                  var _gf = _ep.field;
                  var _gOk = _gf === 'armorStash' || _gf === 'legsStash' || _gf === 'shieldStash'
                          || _gf === 'gearStash' || _gf === 'amuletStash';
                  /* v2.3.6801 (card SHOP-gearbag): by the bag's one way in
                     (src/game/gearAdopt.js gearBagPut 'mail'), which refuses a
                     second copy of an id: the state's adopt may have put the
                     worker's copy in first.  A piece with no id goes in as before. */
                  if (_gOk && S.rpg && gearBagPut(S.rpg, _gf, _ep.piece, 'mail')) {
                    saveRpgSoon();
                  }
                }
                /* v2.3.3481: the 2026-10-19 UI review -- gold with its thousands
                   separator (the top bar's "2,550", not "2550"), and the
                   arena champion's achievement points named beside the prize:
                   the worker pays them in the same credit since v2.3.3481
                   (gladiator.js ARENA.CHAMPION_AP, payload `ap`). */
                var _apIn = Math.floor(Number(_ep.ap) || 0);
                var _what = _e.kind === 'gold' ? '+' + Math.floor(Number(_ep.amount) || 0).toLocaleString('en-US') + ' gold' + (_apIn > 0 ? ' and ' + _apIn + ' AP' : '')
                  : _e.kind === 'item' ? (_ep.count || 1) + '× ' + itemWords(_ep.invKey)   /* v2.3.3516: words, not the key ("1× Frost gem") */
                  : _e.kind === 'weapon' ? ((_ep.weapon && _ep.weapon.name) || 'a weapon')
                  : _e.kind === 'gear' ? ((_ep.piece && _ep.piece.name) || 'a piece of gear')
                  : _e.kind === 'pet' ? petMailWords(_ep.pet)   /* v2.3.3122: a pet (store, trade, the mail) */
                  /* v2.3.3527: an achievement (server inbox.js `achv`: the
                     arena's crown, gladiator.js) -- "the Gladiator
                     achievement", its name from the phone's table, never "?" */
                  : _e.kind === 'achv' ? achvMailPhrase(_ep)
                  : 'a delivery';
                /* v2.3.5197 (the gatekeeper, sitting 30): the words rule -- the
                   note from its template (src/data/words.js), the worker's own
                   sentence when this page's table lacks it; word for word the same */
                const _said = (_e.noteT && fillWords(_e.noteT)) || _e.note;
                S.chatLog = [].concat(_toConsumableArray(S.chatLog.slice(-50)), [{
                  id: 'inbox-' + Date.now() + '-' + _ie,
                  name: '',
                  text: '📫 You received ' + _what + (_said ? ' (' + _said + ')' : ''),
                  ts: Date.now()
                }]);
                /* ═══ v2.3.2476: A SALE IS THE ONE DELIVERY YOU WAIT FOR ═══
                   The store and the order book both settle the seller's gold
                   through _creditPlayer with source 'market' and a note saying
                   what sold and for how much (server/src/store.js), so the
                   notice needs nothing new on the wire -- only somewhere to be
                   seen.  The chat line above stays and is still the record;
                   this is the same sentence as a card that shows itself for six
                   seconds, because chat on a phone mid-fight is not a
                   notification.
                   NARROW ON PURPOSE: only 'market'.  Every other delivery keeps
                   the chat line alone -- the daily reward was made silent
                   deliberately (v2.3.2037) and a toast would put it back,
                   louder. */
                if (_e.source === 'market') {
                  storeToastBus.push('You received ' + _what + (_said ? ' \u2014 ' + _said : ''));
                  /* v2.3.3343: ...and heard, a coin clink and a note (it was
                     silent).  Market only, as the card is: the rest stays as
                     quiet as v2.3.2037 made the daily reward. */
                  cue('marketSold');
                }
              }
              if (_inbEntries.length && setChatLog) setChatLog(_toConsumableArray(S.chatLog));
              if (payload && payload.queued) {
                S.chatLog = [].concat(_toConsumableArray(S.chatLog.slice(-50)), [{
                  id: 'inbox-q-' + Date.now(),
                  name: '',
                  text: '📫 ' + payload.queued + ' more deliveries waiting (weapon stash is full)',
                  ts: Date.now()
                }]);
                if (setChatLog) setChatLog(_toConsumableArray(S.chatLog));
              }
              break;
            }
          case 'server_announce':
            {
              /* v2.3.1150: operator announcement (PRIVILEGED -- only the
                 worker can emit it; riding the un-privileged 'chat'
                 relay would let any client impersonate the server).
                 Sent as a broadcast from /api/admin/announce, and with
                 payload.motd:true on join when a sticky MOTD is set.
                 Pushed BOTH to the chat log (future mail/chat panel)
                 and as an on-screen banner -- the chat log currently
                 has no renderer (pre-existing gap), so the dmgNumbers
                 banner is the visible surface (gear_locked precedent). */
              var _annText = (payload && payload.text) || '';
              if (!_annText) break;
              S.chatLog = [].concat(_toConsumableArray(S.chatLog.slice(-50)), [{
                id: 'sys-' + Date.now(),
                name: '',
                text: '📢 ' + _annText,
                ts: Date.now()
              }]);
              if (setChatLog) setChatLog(_toConsumableArray(S.chatLog));
              pushDmgPopup(S, S.player.x, S.player.y - 55, '📢 ' + (_annText.length > 60 ? _annText.slice(0, 57) + '…' : _annText), '#f5c542', { ttl: 5 });
              cue('notify');   /* v2.3.3462: the owner's notification chime (a beep(), silent since v2.3.1103) */
              break;
            }
          /* v2.3.1576: Hemi Bro ownership handshake.  Both are SERVER-emitted
             (PRIVILEGED_EVENTS), so a peer cannot forge either one — a forged
             result would paint a badge that was never earned.  The flow lives
             in broWallet.js; this just hands the message over. */
          case 'bro_nonce':
            _onBroNonce(payload);
            break;
          case 'bro_verify_result':
            _onBroResult(payload);
            /* The badge itself comes from the authoritative echo, not from
               here — this only unblocks the UI's spinner. */
            if (payload && payload.ok && S.rpg) S.rpg._bro = payload.tokenId;
            /* v2.3.3255: and the wallet's Hemi Bro count, from a wallet check
               or a join's background re-read (`refresh`); a worn-Bro answer
               without one leaves it as it was */
            if (payload && payload.ok && S.rpg && payload.count !== undefined) S.rpg._broN = broCountOf(payload.count);
            break;

          case 'player_swing':
            {
              if (payload.id && _peerInZone(S, payload.id)) {
                S.others[payload.id]._swingTs = Date.now();
                S.others[payload.id]._swingSpecial = !!payload.special;
                /* v2.3.1735: Shield Bash rides this event with bash:true so a
                   watching player sees the same shove the caster does rather
                   than a sword slash (src/game/abilities.js).  Coerced to a
                   boolean — this payload is peer-supplied and only ever gates
                   which effect draws. */
                S.others[payload.id]._swingBash = !!payload.bash;
                /* v2.3.2920: ...and for how long, so the watcher holds THEIR
                   shield out for the caster's own window (abilities.js
                   BASH_POSE_MS), as the caster's screen does (entityRenderer). */
                S.others[payload.id]._bashUntil = payload.bash ? Date.now() + BASH_POSE_MS : 0;
                /* ...and give the watcher the same shockwave the caster
                   sees, through the caster's own helper so the two can
                   never drift.  Drawn at the PEER's position, which is why
                   this lives here and not in abilities.js. */
                /* v2.3.2824: a peer's whirlwind strikes -- the same full-size
                   vortex and edge ring the caster sees, at the peer. */
                /* v2.3.3343: a whirlwind heard at its wind-up (ability_windup,
                   above) is not heard again at its strike */
                var _whirlHeard = !!(payload.whirl && S._peerWindups && S._peerWindups[payload.id] && S._peerWindups[payload.id].heard);
                if (payload.whirl) {
                  var _wo = S.others[payload.id];
                  var _wx = (typeof _wo.renderX === 'number') ? _wo.renderX : (_wo.x || 0);
                  var _wy = (typeof _wo.renderY === 'number') ? _wo.renderY : (_wo.y || 0);
                  var _wr = Math.max(0, Math.min(600, Number(payload.r) || 240));
                  if (!S._peerWhirlFx) S._peerWhirlFx = [];
                  if (S._peerWhirlFx.length < 8) S._peerWhirlFx.push({ t0: Date.now(), x: _wx, y: _wy, radius: _wr, elem: typeof payload.el === 'string' && Object.hasOwn(ELEMENTS, payload.el) ? payload.el : null });
                  pushAbilityRings(S, _wx, _wy, 'whirl', 0, _wr);
                  if (S._peerWindups) delete S._peerWindups[payload.id];
                }
                if (payload.special && payload.wpn === 'bow' && !payload.whirl && !payload.bash && Number.isFinite(payload.r)) {
                  var _pb = S.others[payload.id];
                  rememberElementField(S, 'pushback', payload.el, _pb.renderX ?? _pb.x, (_pb.renderY ?? _pb.y) - 10, payload.r, Date.now());
                }
                if (payload.bash) {
                  var _bo = S.others[payload.id];
                  pushAbilityRings(S, _bo.x || 0, (_bo.y || 0) - 10, 'bash',
                    typeof payload.ang === 'number' ? payload.ang : 0, 70);
                }
                /* v2.3.1011: weapon + angle let the remote render the full
                   sword/greatsword stand-in facing the right way. */
                S.others[payload.id]._swingWpn = payload.wpn || null;
                /* Optional, cosmetic, and cleared even when an older peer omits it. */
                S.others[payload.id]._swingElem = typeof payload.el === 'string' && Object.prototype.hasOwnProperty.call(ELEMENTS, payload.el) ? payload.el : null;
                if (typeof payload.ang === 'number') S.others[payload.id]._swingAng = payload.ang;
                /* v2.3.1107: point the body the same way as the swing. */
                _reconcileFacing(S.others[payload.id], payload.ang);
                /* v2.3.2730: a peer's blade marks a prop on YOUR screen too, or
                   the slash the owner asked for is something only the swinger
                   ever sees.  Same helper and same fan as the local swing, from
                   where the peer is drawn, at the base reach (their Range stat
                   is not on the wire, and a mark a few px short of theirs is
                   invisible).  Not for Shield Bash -- a shove leaves no cut.
                   Purely visual; the angle is only ever used to draw. */
                if (!payload.bash && typeof payload.ang === 'number' && isFinite(payload.ang)) {
                  var _so = S.others[payload.id];
                  var _sox = (typeof _so.renderX === 'number') ? _so.renderX : _so.x;
                  var _soy = (typeof _so.renderY === 'number') ? _so.renderY : _so.y;
                  if (typeof _sox === 'number' && typeof _soy === 'number') {
                    propSwingHit(S, _sox, _soy, payload.ang,
                      payload.special ? GS_OUTER_RADIUS * 1.5 : GS_OUTER_RADIUS,
                      payload.special ? Math.PI : GS_FORWARD_ARC / 2,
                      earVol(S, _sox, _soy));   /* v2.3.3343: heard by how near they are */
                  }
                }
                /* ═══ v2.3.3343: ANOTHER PLAYER'S BLOW IS HEARD ═══
                   Everything another player did was silent but their hits
                   (SOUND-GAPS §5): their swing's whoosh, the special's swoosh,
                   the bash's impact, your own sounds at their share
                   (eventSounds.peerShare: about half, by distance, a few at a
                   time in a crowd).  The sparring clones' swings come this way
                   too (server spar.js relays them as a page's). */
                if (!_whirlHeard) {
                  var _sw = S.others[payload.id];
                  var _swk = peerShare(S, typeof _sw.renderX === 'number' ? _sw.renderX : _sw.x, typeof _sw.renderY === 'number' ? _sw.renderY : _sw.y);
                  if (_swk > 0) {
                    try {
                      if (payload.whirl) BT_AUDIO.play('whirlwind', { vol: 0.9 * _swk, offset: 0.9 });
                      else if (payload.bash) BT_AUDIO.play('shield-bash', { vol: 0.9 * _swk });
                      else if (payload.special) BT_AUDIO.specialSwipe({ vol: 0.55 * _swk });
                      else BT_AUDIO.swordSwing('sword-swing', { vol: 0.6 * _swk });
                    } catch (e) { /* sound only */ }
                  }
                }
              }
              break;
            }
          case 'player_projectile':
            {
              /* Another player fired an arrow or staff bolt */
              if (payload.id === S.myId) break;
              /* v2.3.1574: the worst of the cross-zone leaks -- this pushes onto a
                 GLOBAL array the projectile renderer walks without any zone
                 test, so a peer's arrow really did fly across your screen from
                 a zone away.  Every other combat case at least died at the
                 body renderer's own filter. */
              if (!_peerInZone(S, payload.id)) break;
              if (!S._remoteProjectiles) S._remoteProjectiles = [];
              /* ═══ v2.3.3266: AT THE SHOOTER'S SPEED, TO THE SHOOTER'S REACH ═══
                 (game/peerShots.js has the whole story.)  An arrow's copy flew
                 8 px a frame, a third of the real 24, and ran its life out
                 well past where the real one came down.  Its life says the
                 multiplier both are scaled by, so the copy flies the shooter's
                 speed to the shooter's reach -- for any shooter, nothing new
                 on the wire for it -- and a volley's wait is counted in that
                 speed's frames.  A bolt, and any shot that names its own
                 speed, is exactly as before. */
              var _rpLife = (Number(payload.life) > 0)
                ? Math.min(600, Math.round(Number(payload.life)))
                : (payload.isStaff ? Math.round(rangedBasePx() / STAFF_ORB_SPEED_PX) : 90);   /* v2.3.6986: STAFF_LIFE (135) from the worker's reach: 60 under caps.shortRanged */
              var _rpFl = peerShotFlight(payload, _rpLife, peerShotGame());
              /* a volley's later arrows take the first one's line (visualSystems):
                 the first already here, same shooter, same shot */
              var _rpSib = null;
              if (payload.volley && payload.isSpecial && !payload.isStaff && Number(payload.delayMs) > 0) {
                for (var _rsi = S._remoteProjectiles.length - 1; _rsi >= 0; _rsi--) {
                  var _rsq = S._remoteProjectiles[_rsi];
                  if (_rsq && _rsq.volley && _rsq.ownerId === payload.id && _rsq.shotTs != null && _rsq.shotTs === Number(payload.ts) && !_rsq._sib) { _rpSib = _rsq; break; }
                }
              }
              S._remoteProjectiles.push({
                x: payload.x, y: payload.y, ang: payload.ang,
                isStaff: payload.isStaff, isSpecial: !!payload.isSpecial, dist: 14,
                /* v2.3.2919: the shooter's element, read by the renderer exactly
                   as it reads your own shot's (_projElem).  A real element key
                   or nothing -- the value is peer-supplied (rule 4 posture). */
                _projElem: (typeof payload.el === 'string' && Object.prototype.hasOwnProperty.call(ELEMENTS, payload.el)) ? payload.el : null,
                /* v2.3.1335: mirror the -25% range.  v2.3.2387: and mirror the
                   staff's extension too -- this is what YOU see of someone
                   ELSE's orb, so a stale 68 here would kill a remote caster's
                   orb at 340px on your screen while it flew 675 on theirs. */
                /* v2.3.2592: the caster's RANGE stat lengthens the flight, and
                   the caster says how long (playerActions / monsterCombat put
                   `life` on the payload).  Bounded; absent (an old client) ->
                   the type's own life, exactly as before. */
                life: _rpLife,   /* v2.3.3266: worked out above, the same rule */
                /* v2.3.2259: the staff special's three orbs share one ray and
                   are spaced in TIME (playerActions.js), so a peer needs the
                   same stagger or all three draw on top of each other and read
                   as one orb.  Absent/legacy payload -> 0 -> old behaviour. */
                holdUntil: payload.isStaff ? Date.now() + (Number(payload.delayMs) > 0 ? Math.min(1000, Number(payload.delayMs)) : 0) : 0,
                /* ═══ v2.3.2848: A PEER'S ARROW WAITS IN FRAMES ═══
                   The bow special is a volley of three now (bowVolley.js), and
                   its stagger rides `delayMs` like the orbs'.  But a peer's
                   arrow flies 8 px a FRAME (visualSystems.js), so a wait in
                   milliseconds shrinks the train with the watcher's frame rate
                   -- measured 14-22 px apart on a busy tab where the archer's
                   screen shows 80.  Counted in the same frames it flies in,
                   the gap is 80 at any rate.  Arrows only: the orbs keep their
                   clock, and nothing else sends a delay.
                   v2.3.3266: in the frames of the speed it really flies at
                   (peerShots.js), so the gap is still the shooter's 200 px. */
                holdFrames: _rpFl.holdFrames,
                /* v2.3.2262: the magic special's orbs fly fast / medium / slow,
                   so a peer needs the speed too or all three drift together and
                   the spread the caster sees is not the spread anyone else does.
                   Clamped, and absent on every other projectile -> the type's
                   own speed, exactly as before. */
                /* v2.3.3266: ...and an arrow's own speed and reach, read off
                   its life (peerShots.js); null reach = its life ends it */
                speedPx: _rpFl.speedPx,
                reach: _rpFl.reach,
                /* v2.3.2842: the staff special as ONE big bolt (playerActions,
                   caps.bigorb) -- drawn as the basic bolt's art, bigger, from
                   the caster's crystal.  Absent (an older caster) -> their
                   charged orbs, exactly as before. */
                big: !!(payload.big && payload.isStaff && payload.isSpecial),
                /* v2.3.4803: a gathered bolt drawn its stage's size, from the gather
                   the worker counted (`ga`, game/staffFeel.js); absent: as ever */
                _gk: staffPeerK(payload),
                /* v2.3.3265: a shot that names its target (`tg`): a bolt chases
                   it, as a staff bolt chases the lock on its caster's own screen
                   (projectiles.js), and an arrow keeps its line -- and either
                   ends where it reaches them, where the worker lands it
                   (visualSystems.js).  Sent by a sparring clone (server
                   spar.js).  A player id or nothing.
                   v2.3.3266: and by every page, for a shot at the player it has
                   locked (peerShots.js shotTargetId) -- an arrow now LEAVES
                   aimed at them as this screen draws them, as it left aimed at
                   the lock on the shooter's -- unless it pierces (`pierce`: a
                   bow special, or `pc`, the Piercing stat), which flies on
                   through them as it does on the shooter's screen. */
                tg: (typeof payload.tg === 'string' && payload.tg.length < 80) ? payload.tg : null,
                pierce: _rpFl.pierce,
                /* v2.3.3266: the volley's first arrow, whose line this one takes */
                _sib: _rpSib,
                /* v2.3.2849: an arrow of the bow volley -- it burns out on the
                   volley's 2.5 s where it stands (visualSystems), not the lone
                   arrow's 4.  Absent (an older shooter) -> the lone arrow's. */
                volley: !!(payload.volley && payload.isSpecial && !payload.isStaff),
                ts: Date.now(), ownerId: payload.id,
                /* v2.3.2731: the SHOOTER's timestamp, which `ts` above is not (it
                   is when this screen heard about it) -- the snap roll hashes
                   this, so an arrow that breaks on their screen breaks on yours */
                shotTs: Number.isFinite(Number(payload.ts)) ? Number(payload.ts) : null,
                /* v2.3.3206: the low thing the shot was aimed at, a ground point
                   in its footprint -- it flies over every other (visualSystems,
                   projectiles.js shotSkip).  Two finite numbers or nothing: the
                   value is peer-supplied, and it only decides where a drawn
                   arrow stops on this screen. */
                _lp: (Array.isArray(payload.lp) && payload.lp.length === 2
                  && Number.isFinite(Number(payload.lp[0])) && Number.isFinite(Number(payload.lp[1])))
                  ? { x: Number(payload.lp[0]), y: Number(payload.lp[1]) } : null,
                /* v2.3.3501: what the shot was fired at -- its circle and its
                   feet -- so its ground line runs from the shooter's boots to
                   those feet here too (visualSystems, shotGround.js).  Five
                   numbers in range or nothing (shotGround.js shotAimFromWire):
                   a peer's, and it decides only where a drawn copy meets a
                   prop.  An older shooter sends none: the parallel line. */
                _gf: shotAimFromWire(payload.gf)
              });
              /* v2.3.1011: a bow shot (non-staff) drives the remote bow-draw
                 stand-in (Phase 4 reads _bowShotAt/_bowShotAng). */
              /* v2.3.2919: not for a retreat shot (dodge.js): the shooter's own
                 screen draws no bow for it and keeps them facing the way they
                 ROLL, so neither the draw nor the turn below belongs to it. */
              if (!payload.isStaff && !payload.retreat && payload.id && S.others[payload.id]) {
                S.others[payload.id]._bowShotAt = Date.now();
                S.others[payload.id]._bowShotAng = payload.ang;
                /* v2.3.1107: point the body the same way as the bow shot. */
                _reconcileFacing(S.others[payload.id], payload.ang);
              }
              /* v2.3.2841: a peer's basic staff bolt drives THEIR staff kick and
                 release flash (entityRenderer + staffCastFx), mirroring the bow
                 stamp above.  The special keeps its own art and gets neither.
                 `ang` is a peer's number, so only a finite one is kept -- it
                 aims a cosmetic kick and nothing else. */
              /* v2.3.2842: ...and so does their one-bolt special, the heavy
                 version of both (_staffCastBig equal to the stamp). */
              var _bigCast = !!(payload.isStaff && payload.isSpecial && payload.big);
              if (payload.isStaff && (!payload.isSpecial || _bigCast) && !payload.retreat && payload.id && S.others[payload.id]) {
                var _castNow = Date.now();
                S.others[payload.id]._staffCastAt = _castNow;
                S.others[payload.id]._staffCastAng = Number.isFinite(payload.ang) ? payload.ang : 0;
                S.others[payload.id]._staffCastBig = _bigCast ? _castNow : 0;
              }
              /* ═══ v2.3.3343: ...AND HEARD ═══
                 A peer's shot made no sound (SOUND-GAPS §5): each arrow's
                 whoosh as it leaves (a volley's later ones on their own wait,
                 `delayMs`), a staff's cast once per shot or volley (its orbs
                 share one `ts`), a special with its swoosh -- your sounds, at
                 their share by distance.  The clones' shots come this way too. */
              try {
                var _psO = S.others[payload.id];
                var _psX = Number.isFinite(payload.x) ? payload.x : (_psO ? _psO.x : NaN);
                var _psY = Number.isFinite(payload.y) ? payload.y : (_psO ? _psO.y : NaN);
                var _psFirst = !_psO || _psO._shotSndTs !== payload.ts || payload.ts == null;
                if (_psO) _psO._shotSndTs = payload.ts;
                if (payload.isStaff) {
                  if (_psFirst) { var _psk = peerShare(S, _psX, _psY); if (_psk > 0) BT_AUDIO.play('magic-cast', { vol: (payload.isSpecial ? 0.9 : 0.55) * _psk, rate: payload.isSpecial ? 0.75 : 1 }); }
                } else {
                  var _pak = peerShare(S, _psX, _psY);
                  if (_pak > 0) {
                    var _pad = Math.max(0, Math.min(2, (Number(payload.delayMs) || 0) / 1000));
                    /* v2.3.3523: the shot's own sound (bowLoose), at the
                       relay's moment -- its release frame came with it */
                    cueLater('bowLoose', _pad - 0.11, _pak);
                    if (payload.isSpecial && _psFirst) BT_AUDIO.specialSwipe({ vol: 0.55 * _pak });
                  }
                }
              } catch (e) { /* sound only */ }
              break;
            }
          case 'player_shield':
            {
              /* v2.3.4405: the edge is applied whatever their zone (the
                 worker sends it room-wide for that, TRAPS §176); only the
                 sound is for a peer here (game/shieldCopies.js) */
              var _shO = (payload.id && S.others && Object.prototype.hasOwnProperty.call(S.others, payload.id)) ? S.others[payload.id] : null;   /* own keys only: never Object.prototype */
              /* v2.3.3343: their shield coming up is heard, softly (it was
                 silent) -- not going down: a crowd's guards would chatter */
              if (applyPeerShieldEdge(_shO, payload.up, !!payload.id && _peerInZone(S, payload.id), Date.now())) {
                cuePeer(S, 'peerShield', typeof _shO.renderX === 'number' ? _shO.renderX : _shO.x, typeof _shO.renderY === 'number' ? _shO.renderY : _shO.y);
              }
              break;
            }
          case 'player_dodge':
            {
              /* v2.3.1011: another player dodged/lunged/retreated -- mirror the
                 local _dodgeRoll shape so the remote render shows the move. */
              if (payload.id && _peerInZone(S, payload.id)) {
                /* v2.3.2916: + how long THEIR roll lasts (game/dodge.js
                   dodgeWindowMs), so their tumble plays over their window
                   rather than a flat 300 ms.  Clamped: the real range is 250-700,
                   and a forged or garbled value must not freeze a figure in a
                   roll.  Absent (an older client) = undefined, which keeps the
                   old defaults downstream. */
                var _ddur = Number(payload.dur);
                S.others[payload.id]._dodgeRoll = {
                  angle: payload.angle, kind: payload.kind || 'dodge', startTime: Date.now(),
                  durMs: (isFinite(_ddur) && _ddur > 0) ? Math.max(150, Math.min(1000, _ddur)) : undefined,
                  /* v2.3.2918: whether they were walking when it started
                     (dodge.js walkingNow) -- the one thing their position
                     packets cannot say mid-roll, and what decides whether the
                     roll leaves prints in the snow.  Only a real boolean is
                     kept; absent (an older client) = undefined, and the print
                     rule falls back to their relayed velocity. */
                  walk: typeof payload.walk === 'boolean' ? payload.walk : undefined,
                };
                /* v2.3.1107: dodge/lunge re-point the body along the dash.
                   retreat_shot is EXCLUDED: it dashes away while firing AT
                   the target -- its player_projectile event (which follows
                   immediately) carries the correct shooting facing. */
                if (payload.kind !== 'retreat_shot') {
                  _reconcileFacing(S.others[payload.id], payload.angle);
                }
                /* v2.3.3343: their roll's rush of air (and a lunge's or a
                   dash's, quicker), at their share by distance -- silent */
                try {
                  var _dgO = S.others[payload.id];
                  var _dgk = peerShare(S, typeof _dgO.renderX === 'number' ? _dgO.renderX : _dgO.x, typeof _dgO.renderY === 'number' ? _dgO.renderY : _dgO.y);
                  /* v2.3.3686: a roll (a dodge or a retreat shot) the rush; a dash
                     or lunge the rush, quicker (v2.3.3680's "goblin fall" is the
                     jump's landing now) */
                  if (_dgk > 0) cue('dodgeRoll', _dgk, payload.kind === 'dodge' || payload.kind === 'retreat_shot' ? 1 : 1.2);
                } catch (e) { /* sound only */ }
              }
              break;
            }
          case 'player_jump':
            {
              /* ═══ v2.3.3017: ANOTHER PLAYER JUMPED ═══
                 (game/jumpActions.js triggerJump.)  Their body is drawn lifted
                 over THEIR jump's window, holding the same leaping frame of
                 the jog yours does (entityRenderer, rendering/jumpFx.js), from
                 when the relay lands here -- a beat after they took off, as a
                 roll is.  The numbers are clamped (jump.js peerJump): a forged
                 or garbled one must not hang a figure in the air.  Their
                 position streams as for any move; this is only the picture. */
              if (payload.id && _peerInZone(S, payload.id)) {
                S.others[payload.id]._jump = peerJump(payload, Date.now());
                /* v2.3.3343: their push-off and landing, at their share by
                   distance (both silent) -- the landing when their jump's own
                   window ends, where they are then */
                try {
                  var _jpO = S.others[payload.id];
                  var _jpPos = function () { return [typeof _jpO.renderX === 'number' ? _jpO.renderX : _jpO.x, typeof _jpO.renderY === 'number' ? _jpO.renderY : _jpO.y]; };
                  var _jpA = _jpPos();
                  /* v2.3.3682: their flip is the owner's flip sound */
                  cuePeer(S, payload.flip ? 'jumpFlip' : 'jumpUp', _jpA[0], _jpA[1]);
                  var _jpMs = Math.max(150, Math.min(2000, (_jpO._jump && _jpO._jump.dur) || Number(payload.dur) || 560));
                  setTimeout(function () { try { var _jpB = _jpPos(); cuePeer(S, 'jumpLand', _jpB[0], _jpB[1]); } catch (e) { /* sound only */ } }, _jpMs);
                } catch (e) { /* sound only */ }
              }
              break;
            }
          case 'fire_trail':
            {
              /* ═══ v2.3.2238: THE FIRE GOBLIN'S BURNING GROUND ═══
                 Owner: "build the fire trail for the fire goblin."

                 VISUAL ONLY, on exactly the terms monster_projectile set
                 below: the server owns every point of the damage and
                 delivers it as an ordinary monster_attack on each burn
                 tick, reported from the PATCH so the handler's 160px
                 attacker-distance gate passes.  This case exists so the
                 fire the player is walking into is a thing they can see.

                 Drawn rather than sprited, and that is a deliberate
                 simplification rather than a corner cut: the patch is a
                 flickering ember disc a Graphics call already makes well,
                 and adding a strip would mean registering a loader in the
                 preload manifest (CLAUDE.md's animation-preloading law)
                 for an effect that does not need one.  No new asset, no
                 new first-use hitch.

                 THE RADIUS ON SCREEN IS THE RADIUS THE SERVER TESTS, the
                 same promise the telegraph rings make: a hazard that drew
                 itself smaller than it burns would be worse than one that
                 did not draw itself at all. */
              if (payload && payload.zone === S.currentZone && S.player) {
                if (!S._fireTrail) S._fireTrail = [];
                /* Bounded client-side too.  The server caps at
                   FIRE_TRAIL.MAX_PER_ZONE (60); this is the same backstop
                   against a flood the client did not expect, and it drops
                   the OLDEST so the newest fire — the one under the
                   goblin chasing you — is never the one discarded. */
                if (S._fireTrail.length >= 80) S._fireTrail.shift();
                S._fireTrail.push({
                  zone: payload.zone,
                  x: payload.x, y: payload.y,
                  r: payload.r || 26,
                  ts: Date.now(),
                  /* The server sends the REMAINING life, which is what makes
                     the zone-entry replay expire in step with everyone
                     else's copy instead of restarting each patch's clock. */
                  duration: Math.max(200, Math.min(15000, Number(payload.ms) || 4000)),
                  arm: Math.max(0, Math.min(2000, Number(payload.arm) || 0)),
                });
              }
              break;
            }
          case 'monster_projectile':
            {
              /* v2.3.1640: server-thrown snowball — VISUAL ONLY.
                 The server owns the damage entirely: it scheduled the
                 impact when it threw, and delivers it as an ordinary
                 monster_attack on the impact tick (reported from the
                 impact point so the existing 160px attacker-distance
                 gate passes).  This entry exists purely so the player can
                 SEE the ball coming and step out of it.

                 It rides the existing S.slimeProjectiles pipeline —
                 already simulated in game/projectiles.js and drawn by
                 effectsRenderer — so it needs no new renderer and no new
                 art.  The `displayOnly` flag is what keeps it honest:
                 that simulator normally applies client-side damage on
                 contact, which for a server monster would double-hit and
                 violate server authority (rule zero). */
              if (payload && payload.zone === S.currentZone && S.player) {
                if (!S.slimeProjectiles) S.slimeProjectiles = [];
                /* v2.3.2217: launch it from the THROWING HAND, and tell the
                   renderer the ball is now real.

                   The server creates the ball at the monster's logical point
                   — the snowman's feet — because that is the only position
                   it has.  Drawn from there it appeared at his base instead
                   of out of his claw, 17-45px below the hand that just threw
                   it (owner, 2026-09-01).  The renderer publishes the hand
                   offset for the facing it is actually drawing
                   (_muzzleX/_muzzleY, see snowmanSprites.throwMuzzle); a
                   monster with no attack strip has none and launches from
                   its own point exactly as before.

                   Safe to move: this event is display-only.  The server
                   already scheduled the impact and aimed at a frozen point,
                   and delivers the damage itself — shifting the visual
                   origin changes the drawn path and nothing else.  Travel
                   time is unchanged (life is frames, speed is re-derived
                   from the new distance), so it still lands exactly when
                   the authoritative hit does. */
                var _pmM = monsterById(S.monsters, payload.monsterId);
                if (_pmM) _pmM._throwReleaseAt = Date.now();
                var _sbX = (payload.x || 0) + ((_pmM && Number(_pmM._muzzleX)) || 0);
                var _sbY = (payload.y || 0) + ((_pmM && Number(_pmM._muzzleY)) || 0);
                var _sbDx = (payload.tx || 0) - _sbX;
                var _sbDy = (payload.ty || 0) - _sbY;
                var _sbDist = Math.sqrt(_sbDx * _sbDx + _sbDy * _sbDy);
                var _sbMs = Math.max(1, payload.travelMs || 900);
                /* Derive the per-frame step from the server's own travel
                   time rather than a hard-coded speed, so the visual
                   always lands when the authoritative hit does even if
                   the server retunes travelMs. ~60fps assumed, matching
                   the rest of this simulator's frame-based life/speed. */
                var _sbFrames = Math.max(1, Math.round((_sbMs / 1000) * 60));
                /* ═══ v2.3.2699: THE BALL STOPS WHERE THE WORKER SAYS IT DOES ═══
                   Owner: "The client side isn't showing snowballs bursting upon
                   hitting props but is successfully mitigating damage server
                   side."

                   The worker decides a ball's fate on ONE line: where it left
                   his hand (m._projFromX/Y) to where it was aimed
                   (m._projTx/Ty), both frozen at release (index.js, the
                   impact-tick check).  This event carries exactly those four
                   numbers -- payload.x/y and tx/ty are written from m.x/m.y and
                   ps.x/ps.y in the same breath the worker freezes them
                   (telegraph.js) -- so asking attackBlockPoint the same question
                   here gives the same answer BY CONSTRUCTION: the same slab test,
                   the same prop table, and mirror-audit pins both sides of each.
                   No per-frame geometry, and nothing for it to disagree about.

                   v2.3.2657 tried a per-frame test in the simulator instead, and
                   it never fired at all: attackBlockPoint skips a box whenever an
                   endpoint is inside it, and one frame's step always has an end
                   inside the rock it is crossing (worldProps.js, sweepBlockPoint).

                   ACTING ON IT: cut `life` to the fraction of the flight that
                   reaches the face.  The simulator's life<=0 branch then bursts
                   it (queueSnowballBurst) wherever it has got to, which is the
                   drawn path at that same fraction.  The drawn path starts at the
                   hand, not the feet, so the burst sits a few px above the ground
                   point the worker hit -- on the rock's face, which is where a
                   ball in the air would strike it.  life is in frames at ~60fps,
                   the same unit it was already derived in above. */
                var _sbStop = attackBlockPoint(S.currentZone,
                  Number(payload.x) || 0, Number(payload.y) || 0,
                  Number(payload.tx) || 0, Number(payload.ty) || 0);
                var _sbLife = _sbStop ? Math.max(1, Math.round(_sbStop.t * _sbFrames)) : _sbFrames;
                markThrowLanding(S, payload, _sbMs, _sbStop);
                S.slimeProjectiles.push({
                  x: _sbX,
                  y: _sbY,
                  ang: Math.atan2(_sbDy, _sbDx),
                  speed: _sbDist / _sbFrames,
                  life: _sbLife,
                  /* v2.3.2699: where along its flight a prop stops it (0..1), or
                     null for a clear line.  Read by nothing in the game; it is
                     what lets mp-propshots say WHY a ball ended early rather than
                     inferring it from where it happened to vanish. */
                  propStopT: _sbStop ? _sbStop.t : null,
                  displayOnly: true,
                  ownerId: payload.monsterId,
                  rawDmg: 0,
                  /* v2.3.1678: carry the KIND through to the renderer.  Owner:
                     "I couldn't see the snowman projectile."  It was drawing —
                     as the green slime orb, because the renderer picks its
                     texture from the zone's variant map and Frost Ridge has no
                     entry, so every ball fell through to the slime fallback.
                     A green blob against snow at 25px is invisible in the way
                     that matters: you cannot tell it is coming at you. */
                  kind: payload.kind || 'slime',
                  ts: Date.now(),
                  /* v2.3.2732: WHO threw it, so the ball is drawn in the
                     thrower's own colour (data/monsterShots.js) -- a green
                     slime's goo is green beside a blue one's -- and how long
                     the whole flight is, which is how the renderer knows how far
                     along its throw the ball is when a prop cut `life` short. */
                  shooterArch: _pmM ? (_pmM.archetype || _pmM.type || null) : null,
                  _fxLife0: _sbLife,
                  _fxFrames: _sbFrames,
                });
                /* v2.3.3343: the THROW is heard, as the break always was
                   (hitSounds.shotEndSfx) -- a snowball's whoosh, a fireball's
                   cast and hiss, a glob's plop -- from the hand, by distance */
                try {
                  var _thSt = shotStyleOf(_pmM ? (_pmM.archetype || _pmM.type) : null, payload.kind);
                  cueAt(S, _thSt === 'snowball' ? 'throwSnow' : _thSt === 'fire' ? 'throwFire' : 'throwGoo', _sbX, _sbY);
                } catch (e) { /* sound only */ }
              }
              break;
            }
          case 'monster_transform':
            {
              /* Server-driven variant transform (currently just
                 mummy -> skeleton at HP <= 50%).  Worker detects the
                 threshold + emits this event for every client in the
                 zone, so every screen plays the shred animation at
                 the same tick.  Replaces the per-client
                 maybeTransformMonster() trigger in entityRenderer.js
                 -- that local path is now gated on !S._serverMonsters
                 (dungeon / SP only). */
              if (!payload || !S.monsters) break;
              var tm = monsterById(S.monsters, payload.id);
              if (!tm) break;
              var fromV = MONSTER_VARIANTS[payload.fromVariant];
              tm._transformStart = Date.now();
              tm._transformHoldMs = (fromV && fromV.transformHoldMs) || 480;
              tm._transformFromArch = payload.fromVariant;
              tm.archetype = payload.toVariant;
              tm.type = payload.toVariant;
              if (tm.arch !== undefined) tm.arch = payload.toVariant;
              var toV = MONSTER_VARIANTS[payload.toVariant];
              if (toV && toV.spd != null) tm.spd = toV.spd;
              /* v2.3.3343: the wrappings heard whipping away (it was silent;
                 SOUND-GAPS), by distance -- the cloth only: the bones are the
                 skeleton's own rattle, next */
              cueAt(S, 'unwrap', tm.renderX != null ? tm.renderX : tm.x, tm.renderY != null ? tm.renderY : tm.y);
              /* v2.3.3340: the owner's "rattling bones ... for the skeleton
                 form of the mummy" -- heard first as it comes apart */
              if (payload.toVariant === 'skeleton') { try { monsterShed(S, tm); } catch (e) { /* sound only */ } }
              break;
            }
          case 'monster_hit':
            {
              /* v2.3.3260: a blow this page landed puts it in a fight for the
                 one-bite rule (fightFood.js noteDealt; the worker's
                 _lastDealtAt) -- before anything below decides what to draw */
              noteDealt(S, payload);
              /* v2.3.3518: a test's record of your own landed hits (mp-gemweight) */
              try { if (payload.attackerId === S.myId && typeof window !== 'undefined' && window.__btProbe) { var _hl = window.__btHitLog || (window.__btHitLog = []); _hl.push({ id: payload.monsterId, dmg: payload.dmg, up: !!payload.up, spark: payload.spark || null }); if (_hl.length > 300) _hl.shift(); } } catch (e) { /* probe only */ }
              /* A monster was hit — show damage number and hit effects for everyone */
              if (S.monsters) {
                var hitM = monsterById(S.monsters, payload.monsterId);
                if (hitM) {
                  /* v2.3.3985: the blow, for the death's direction and size (game/deathBlow.js) */
                  noteHitBlow(S, payload, hitM);
                  /* Update curHp from the server's authoritative hpPct,
                     but DON'T touch hitM.hp — that's the spawn-time
                     max-HP reference the HP bar uses as its denominator.
                     Clobbering it made curHp == hp on every hit, which
                     locked the bar percentage at 100%. */
                  /* ═══ v2.3.2520: THE POPUP NUMBER, UNDER THE CONSISTENCY
                     RULE (§5.8 D1 -- see toDisplayHitDamage) ═══
                     Every popup below now prints _popDmg instead of
                     payload.dmg.  A NON-KILL hit reports the change in
                     DISPLAYED hp, so three hits in a row visibly add up to
                     the drop in the bar the player is watching; the KILLING
                     blow reports the roll itself, because the bar goes to
                     zero however hard it landed.
                     The BEFORE figure is the curHp we last displayed, which
                     is exactly the number the previous popup was measured
                     against.  When we have never seen this monster (first
                     sighting, a zone join mid-fight) we reconstruct it from
                     the server's own credited damage instead, which is the
                     pre-hit HP by definition.
                     NOTHING else changes: hitM.curHp, hpPct and the bar are
                     the server's real numbers, untouched. */
                  var _hpBefore = (typeof hitM.curHp === 'number' && isFinite(hitM.curHp))
                    ? hitM.curHp : null;
                  hitM.curHp = Math.round(payload.hpPct * hitM.maxHp);
                  /* ═══ v2.3.2513: "HIT BY YOU IN THE LAST 3s" (D4) ═══
                     The nameplate hides while a monster is the fight you are
                     actually in, and one of the two facts that decides it is a
                     hit YOU landed -- which nothing recorded.  (`_hitFlash` is
                     not it: it is stamped for a PEER's hits and for your own
                     server-rolled ones, and deliberately not for your own
                     swings, which stamp it at blade contact instead.)
                     Stamped off the worker's echo rather than at the local
                     swing site so every weapon and every ability counts once,
                     from the one message that says a hit really landed; a
                     round trip is nothing against a 3-second window.
                     entityRenderer reads it; nothing else does. */
                  if (payload.attackerId === S.myId) hitM._hitByMeAt = Date.now();
                  var _hpAfter = hitM.curHp;
                  if (_hpBefore === null || _hpBefore < _hpAfter) {
                    _hpBefore = _hpAfter + (payload.dmg || 0);
                  }
                  /* v2.3.2481 wrote this as `rawDmg > dmg ? rawDmg : dmg`.
                     v2.3.2520 does not replace that fix -- it CARRIES it:
                     rawDmg goes straight into toDisplayHitDamage, which uses
                     it for exactly the case v2.3.2481 wrote it for (the
                     killing blow, hpAfter <= 0) and ignores it otherwise,
                     where the consistency rule wants the change in DISPLAYED
                     hp instead.  Keeping v2.3.2481's line here instead would
                     print raw, unscaled numbers on every hit.
                     DEPLOY-ORDER (rule 19): a worker that sends no rawDmg
                     leaves it undefined and a kill falls back to the credited
                     damage, which is what the player saw before either
                     change. */
                  var _popDmg = toDisplayHitDamage(_hpBefore, _hpAfter, payload.rawDmg);
                  /* ═══ v2.3.2372: THE LUNGE'S ELEMENT PIP RIDES THE REAL HIT ═══
                     The server owns statuses and never syncs them, so the
                     coloured pip and the ambient element particles are drawn
                     from the LOCAL m.statuses copy -- which is why dodge.js has
                     always called applyStatus for its own lunge, and why the
                     element_nova case below does the same thing for Element
                     Burst.  When v2.3.2361 gave the lunge a server damage leg,
                     the first draft simply moved dodge.js's call out of its
                     `!_serverMonsters` gate so a server zone would get a pip
                     too.  That painted one on EVERY lunge the client fired:
                     the ones the worker refuses (reach, cadence floor, an
                     invulnerable phase, a dead target, a harvest in progress)
                     and every lunge sent to a worker too old to have
                     _lungeStrike -- the same local fiction v2.3.2351 deleted
                     the local NUMBER for.
                     So it is painted here instead, off the one thing that only
                     exists when the worker actually landed one: monster_hit
                     tagged `ability: 'lunge'`.  OUR OWN hits only (a peer's
                     statuses were never painted locally and are not ours to
                     guess), and only in a server zone, where dodge.js's gate is
                     shut -- so the two paths are mutually exclusive by
                     construction and one lunge can never paint twice.
                     THE MELEE WEAPON'S element, not the active slot's:
                     _lungeStrike rolls it off ps.weapon and a lunge only fires
                     with melee equipped (resolveDodgeContext), so both halves
                     read the same field.  hitM.curHp > 0 mirrors the worker's
                     own m.hp > 0 guard -- a corpse catches no burn.
                     DEPLOY-ORDER (rule 19): an older worker sends no `ability`
                     tag, so this never fires against one -- and that worker
                     applies no status either, so nothing is lost. */
                  if (S._serverMonsters && payload.ability === 'lunge'
                      && payload.attackerId === S.myId) {
                    var _lgEl = S.rpg && S.rpg.weapon && S.rpg.weapon.element1;
                    var _lgSid = _lgEl && (ELEMENTS[_lgEl] || {}).status;
                    if (_lgSid && hitM.curHp > 0) applyStatus(hitM, _lgSid, S.player, Date.now());
                  }
                  /* ═══ v2.3.2200: EVERY HIT VISIBLY LANDS ("floaty" #3) ═══
                     _hitFlash was written for years and read by nothing
                     (entityRenderer now renders it as a brief brightness
                     pulse).  And the recoil sheet/squash only fired from
                     OUR OWN local swing/arrow sites — a teammate's hits
                     moved nothing.  Stamp flash + hit-react here for peer
                     hits and for our own server-rolled hits (ability/
                     thorns/burst, which have no local prediction site).
                     OUR OWN swings/arrows already stamped BOTH at blade
                     contact — v2.3.2200b: the flash stamp used to sit
                     above this gate, so the echo of your own hit RE-FIRED
                     the flash a network round-trip later, and that
                     trailing second pulse read as "the flash is delayed"
                     (owner report, first playtest).  Everything
                     echo-driven now sits behind the same gate. */
                  confirmStrike(hitM, payload, S.myId);
                  if (payload.attackerId !== S.myId || payload.ability || payload.thorns || payload.burst
                      || payload.splash /* v2.3.2481: a splashed neighbour has no local hit site of its own */
                      || payload.spark /* v2.3.3518: nor has a shock's spark */) {
                    hitM._hitFlash = Date.now();
                    if (hitM.curHp > 0) {
                      hitM._hitAnimStart = Date.now();
                      hitM._hitAnimEnd = Date.now() + ((hitM.archetype || hitM.type) === 'snowman' ? 600 : 400);
                    }
                    /* Material debris + ground mark for hits with no local
                       spawn site.  Peer weapon/angle unknown: infer the
                       direction from the attacker's position when we can
                       see them, else default "up" (what the retired snowman
                       plume did too). */
                    var _dbAng = -Math.PI / 2;
                    var _dbAtk = payload.attackerId && S.others && S.others[payload.attackerId];
                    if (_dbAtk && typeof _dbAtk.x === 'number') {
                      _dbAng = Math.atan2((hitM.y || 0) - _dbAtk.y, (hitM.x || 0) - _dbAtk.x);
                    }
                    /* v2.3.2843: the worker names the slot that dealt it
                       (v2.3.2232), which is the weapon the reaction needs:
                       a teammate's arrow punches, their bolt blasts, their
                       blade slices (hitMaterialFx).  A splash is a bolt's
                       lighter echo.  Abilities, bursts and thorns carry no
                       weapon of their own and take the generic spray.  The
                       soft decal is retired: the pieces that land are the
                       mark now. */
                    var _dbW = (payload.splash || payload.spark) ? 'splash'   /* v2.3.3518: a spark is a lighter echo too */
                      : (payload.ability || payload.burst || payload.thorns) ? null
                      : payload.slot === 'melee' ? 'sword'
                      : payload.slot === 'ranged' ? 'arrow'
                      : payload.slot === 'staff' ? 'bolt' : null;
                    spawnHitDebris(S, hitM, _dbAng, { weapon: _dbW, crit: !!payload.isCrit, elem: payload.el || null });
                    /* ═══ v2.3.3001: ...AND IS HEARD ═══
                       These hits were silent: a teammate's blows, and your own
                       Shield Bash, Whirlwind, staff splash and bursts (rolled
                       by the worker, with no local hit site).  Now each is the
                       monster's material voice at about a third of your own
                       melee, softer with distance -- never a blow, tick or
                       collision you already heard (game/hitSounds.js). */
                    echoHitSfx(S, payload, hitM);
                  }
                  /* v2.3.2844: the peer half of the snowman's ice-burst plume
                     (v2.3.1124) is retired with the plume -- a teammate's hit on
                     a snowman throws snow through spawnHitDebris above, the same
                     as yours. */
                  /* Show damage number (skip our own — we already show it
                     locally).  Peer numbers go through the smoothing queue so
                     a coalesced burst drips out at a live cadence instead of
                     stacking into a column. */
                  if (payload.attackerId !== S.myId) {
                    enqueuePeerDamage(S, peerDmgKey(payload.monsterId, hitM.x || hitM.renderX, hitM.y || hitM.renderY), {
                      x: hitM.x || hitM.renderX, y: monsterPopupY(hitM, -20),
                      text: '-' + _popDmg,   /* v2.3.2481 */
                      color: payload.isCrit ? DMG_CRIT_COLOR
                        : (payload.splash ? '#c4b5fd' : payload.spark ? '#9fd8ff' : '#ff8888'),   /* v2.3.2481: peer splash reads as splash too; v2.3.3518: a spark in the storm's blue */
                      /* v2.3.2211: the server's crit gets the same treatment
                         the local swing gets -- big number + the crit mark.
                         These two doors painted the same event differently,
                         which is how a crit could read as ordinary depending
                         on which path produced its number. */
                      crit: !!payload.isCrit,
                      pw: payload.pw,   /* v2.3.4520: a free swing's share sizes its number (effectsRenderer) */
                      /* v2.3.2232: ...and a peer's arrow reads as an arrow.
                         Undefined until the worker names the slot -- better
                         no mark than OUR weapon on THEIR hit.
                         v2.3.2233: the crit takes the weapon here too. */
                      iconKey: dmgIconForSlot(S, payload, false),
                    });
                  } else if (payload.ability || S._serverMonsters) {
                    /* v2.3.1733: OUR OWN stamina-ability hit.  The rule
                       above ("skip our own — we already show it locally")
                       assumes a local prediction produced a popup, which is
                       true for swings and arrows and false for Shield Bash
                       and Whirlwind: those are rolled entirely server-side
                       (see src/game/abilities.js), so with no branch here
                       the ability chips the HP bar and prints NOTHING.
                       Same shape, same reason, as the thorns case below.

                       ═══ v2.3.2220: AND NOW EVERY OWN HIT IN A SERVER ZONE ═══
                       Owner: "I hit a 69 with a critical hit on a special
                       attack and the snowman didn't die."  The number was
                       never the damage.  In a server zone the worker rolls
                       its own variance AND its own crit and ignores the
                       client's entirely (_handleMonsterDamage: "Client
                       damage number is no longer trusted"), so the local
                       prediction was a SECOND, independent roll that only
                       ever agreed with the truth by luck.  v2.3.2218 made
                       the two use the same formula; it could not make two
                       Math.random() calls return the same thing.  A client
                       crit landing on a server non-crit shows ~2.5x the
                       damage actually dealt.

                       So the popup now reports the hit instead of guessing
                       it.  Everything that has to feel instant — the flash,
                       recoil, debris, decal, shake, knockback — is still
                       local and unchanged; only the NUMBER waits for the
                       truth, on the same schedule the HP bar already used.
                       A number half a round-trip late beats a number that
                       is wrong. */
                    /* v2.3.2350: a COLLISION hit is not an ordinary hit.  The
                       worker marks it (`collision: col.id`, combat.js since
                       v2.3.1114) and, now that the local burst number is gated
                       off in server zones, this is the only number the player
                       gets for it -- so it arrives wearing the burst's own
                       name, colour and higher line, not a plain '-dmg' in
                       weapon colours.  The styling comes from the local roll
                       that ran moments ago for the same collision id (the
                       client still resolves its own for status bookkeeping);
                       if that memory is missing or stale -- 1.5 s is many
                       round trips -- the name still reads, in a neutral
                       burst colour.  The ID is checked, so a burst cannot
                       borrow a different collision's colours. */
                    var _colId = payload.collision;
                    var _colMem = _colId && S._ownCollisionRecent;
                    var _colFresh = _colMem && _colMem.id === _colId && (Date.now() - _colMem.at) < 1500;
                    if (_colId) {
                      pushDmgPopup(S, (hitM.x || hitM.renderX) + 8, monsterPopupY(hitM, -35),
                        (_colFresh ? _colMem.prefix : '') + '-' + _popDmg   /* v2.3.2481 */
                          + (_colFresh && _colMem.name ? ' ' + _colMem.name : ''),
                        _colFresh ? _colMem.color : '#fffbb0', { iconKey: hitElementLook(payload)?.icon });
                    } else {
                      pushDmgPopup(S, hitM.x || hitM.renderX, monsterPopupY(hitM, -20),
                        '-' + _popDmg,
                        /* v2.3.2481: a SPLASH number wears the staff's violet
                           rather than the weapon amber, so at a glance you can
                           tell the bolt's own target from the neighbours it
                           caught.  Crit colour still wins -- a crit is the
                           louder fact. */
                        payload.isCrit ? DMG_CRIT_COLOR : (payload.splash ? '#c4b5fd' : payload.spark ? '#9fd8ff' /* v2.3.3518: a shock's spark */ : '#ffd08a'),
                        /* v2.3.2232: the weapon that dealt it, not a flat sword.
                           v2.3.2233: ...and that now includes the crit, which
                           carried a bladed burst on bow and staff hits alike. */
                        { crit: !!payload.isCrit, iconKey: dmgIconForSlot(S, payload, true),
                          special: !!S._ownSpecialRecent, pw: payload.pw /* v2.3.4520: a free swing's share sizes it */ });  /* v2.3.2211; v2.3.2220 */
                      /* v2.3.3343: your crit RINGS -- the grand slam's own
                         sample over the hit you heard land (it sounded like any
                         other hit; SOUND-GAPS).  The worker's roll, so a round
                         trip after the contact sound.  v2.3.4520: not a light
                         free swing's (a crit's extras are a full swing's) */
                      if (payload.isCrit && !mcLightHit(payload.pw)) cue('crit');
                      /* v2.3.4615: a PERFECT STRIKE (the worker's `pf`,
                         freeswing.js): a small bright accent over the hit --
                         the drop roll's glint, quiet (an existing cue) */
                      if (payload.pf === 1) cue('rollWin', 0.45);
                      staffFeelHit(S, payload);   /* v2.3.4803: a gathered bolt's verdict -- its stage (`gs`) and share (`pw`) -- kept (game/staffFeel.js) */
                    }
                  } else if (payload.thorns) {
                    /* v2.3.1137: Thorns reflect is SERVER-rolled with no
                       local prediction (unlike swings), so our own thorns
                       hits DO need the popup or the block just silently
                       chips the monster's bar. */
                    pushDmgPopup(S, hitM.x || hitM.renderX, monsterPopupY(hitM, -20), '-' + _popDmg + ' 🌵', '#a3e635');   /* v2.3.2481 */
                  } else if (payload.burst) {
                    /* v2.3.1734: same gap, same fix.  An Element Burst is
                       resolved entirely server-side (no local prediction —
                       see playerActions.elementBurst for why), so without
                       this branch the caster's own biggest button would
                       land in silence on their own screen while every
                       OTHER player in the zone saw the numbers. */
                    pushDmgPopup(S, hitM.x || hitM.renderX, monsterPopupY(hitM, -20), '-' + _popDmg, '#c084fc');   /* v2.3.2481 */
                  }
                  /* ═══ v2.3.3518: EVERY GEM PULLS ITS WEIGHT (docs/GEM-PLAN.md
                     Phase 4; server elemental.js has the story) ═══
                     "UP": the worker landed YOUR hit 25% harder because its
                     gem beats this monster's element -- printed beside the
                     worker's own number, never guessed (monsterCombat.js's
                     guess is for an older worker); and the quest step that
                     asks for a hit like it is counted here.
                     A spark: the monster it leapt from, drawn on every screen
                     (game/shockSpark.js). */
                  if (payload.up && payload.attackerId === S.myId && S._serverCaps && S._serverCaps.elemup) {
                    pushDmgPopup(S, (hitM.x || hitM.renderX) + 12, (hitM.y || hitM.renderY) - 10, 'UP', '#3dd497');
                    if (S.rpg) {
                      if (!S.rpg._questFlags) S.rpg._questFlags = {};
                      S.rpg._questFlags.usedEffectiveness = true;
                    }
                    try { if (typeof window !== 'undefined' && window.__btProbe) (window.__btUpLog || (window.__btUpLog = [])).push({ id: payload.monsterId, dmg: payload.dmg, at: Date.now() }); } catch (e) { /* probe only */ }
                  }
                  if (payload.spark != null) {
                    var _sparkFrom = monsterById(S.monsters, payload.spark);
                    var _sparkDrawn = _sparkFrom ? sparkLine(S, _sparkFrom, hitM) : 0;
                    try { if (typeof window !== 'undefined' && window.__btProbe) (window.__btSparkLog || (window.__btSparkLog = [])).push({ from: payload.spark, to: payload.monsterId, dmg: payload.dmg, drawn: _sparkDrawn, mine: payload.attackerId === S.myId, at: Date.now() }); } catch (e) { /* probe only */ }
                  }
                  /* v2.3.2844: the three flat dots that used to follow here
                     (v2.3.2200b, same gate as the flash above) are gone.  Every
                     hit that passed that gate already throws its material
                     through spawnHitDebris, so they were a second, older puff
                     on top of it, in the monster's flat body colour -- one of
                     the "old ... hit effects" the owner asked to remove. */
                }
              }
              break;
            }
          case 'monster_kill':
            {
              /* A monster was killed — show death effects, award XP if
                 we're a recipient.  Gold no longer auto-adds: it rides
                 on the loot pickup so the player must walk over the
                 coin (matches the SP melee/staff/bow paths). */
              var _amRecipient = payload.recipients && payload.recipients.includes(S.myId);
              var _goldList = payload.goldRecipients || payload.recipients || [];
              var _amGoldRecipient = _amRecipient && _goldList.includes(S.myId);
              var _myShare = (payload.shares && typeof payload.shares[S.myId] === 'number') ? payload.shares[S.myId] : 1;
              var deadM = S.monsters ? monsterById(S.monsters, payload.monsterId) : null;
              var _killVarMult = xpMultFor(deadM);
              var _killXpPre = _amRecipient ? Math.max(0, Math.round((payload.xp || 0) * _myShare * _killVarMult)) : 0;
              var _killGoldPre = _amGoldRecipient ? Math.max(0, Math.round((payload.gold || 0) * _myShare)) : 0;
              if (S.monsters) {
                if (deadM) {
                  /* In server-mode the local m.curHp -= dmg branches are
                     all gated on !S._serverMonsters, so neither melee nor
                     arrow kill code ever fires `if (m.curHp <= 0)` --
                     meaning the local loot push never happens.  Drop the
                     remnant here so fodder + variants leave debris on the
                     ground in MP.  _lootDropped is the canonical
                     "already pushed" flag (cleared on respawn in the
                     tick handler) -- v2.3.17 fix: the previous _wasAlive
                     gate fired false-negative when the tick handler
                     arrived first and set alive=false silently. */
                  /* Mummy -> skeleton on overkill (v2.3.135): MP kill events
                     can arrive before any damage tick, so curHp may still be
                     full client-side. Force curHp to 0 so the transform
                     check fires regardless of the cached HP fraction. */
                  deadM.curHp = 0;
                  maybeTransformMonster(deadM);
                  if (payload.element && !deadM.element) deadM.element = payload.element;
                  deadM.alive = false;
                  /* Loot drop: push the pile on every client so two screens
                     show the same drop at the same position.  Each client
                     stores its own per-share coin amount on the pile (coin
                     icon glow stays visible even when coins=0 because the
                     renderer also gates on l.recipients).  The recipients
                     list gates pickup so a non-contributor walking over
                     just gets a "not yours" beep instead of taking the
                     loot.  Position uses the server's kill x/y (payload.x/y)
                     so every screen agrees -- no per-client jitter. */
                  var _lootX = (typeof payload.x === 'number') ? payload.x : (deadM.x || deadM.renderX);
                  var _lootY = (typeof payload.y === 'number') ? payload.y : (deadM.y || deadM.renderY);
                  /* Local loot-pile push.  Skipped when the worker is
                     authoritative for loot (S._serverLoot): in that
                     mode the server emits loot_drop and we receive the
                     pile via the loot_drop case in _processGameEvent
                     above.  This block remains as the fallback for
                     dungeons / SP / zones the worker doesn't model.
                     Death SFX, particles, and XP attribution still run
                     either way (see below). */
                  if (!S._serverLoot) {
                    var _lootId = 'mk-' + payload.monsterId;
                    /* Killer name for the "[X]'s loot" label on non-owner
                       screens.  Fall back to 'Player' if we don't have the
                       other-player entry yet (e.g. they just joined). */
                    var _killerName = (payload.killerId === S.myId)
                      ? (S.myName || 'You')
                      : ((S.others && S.others[payload.killerId] && S.others[payload.killerId].name) || 'Player');
                    if (!deadM._lootDropped && S.groundLoot && isRemnantSkull(deadM.type)) {
                      deadM._lootDropped = true;
                      var _shardB = rollMonsterShard(S.currentZone);
                      S.groundLoot.push({
                        lootId: _lootId,
                        x: _lootX, y: _lootY,
                        coins: _killGoldPre,
                        xp: 0,
                        skull: localSkull(S, deadM),
                        skullEmoji: '🦴',
                        ts: Date.now(),
                        shard: _shardB,
                        recipients: _goldList,
                        killerName: _killerName,
                      });
                    } else if (!deadM._lootDropped && S.groundLoot) {
                      deadM._lootDropped = true;
                      S.groundLoot.push({
                        lootId: _lootId,
                        x: _lootX, y: _lootY,
                        coins: _killGoldPre,
                        xp: 0,
                        ts: Date.now(),
                        recipients: _goldList,
                        killerName: _killerName,
                      });
                    }
                  }
                  /* Per-archetype death SFX (snowman-death, monster-death
                     fallback; slime fodder is muted via its own splat
                     hook in entityRenderer).  Local hit paths call this
                     too but bail in MP before reaching it -- monster_kill
                     is the only path that knows the kill happened here. */
                  /* v2.3.3248: heard by how near it died, or in full when you
                     helped kill it (hitSounds.deathVol; OPEN-DECISIONS 21) --
                     every death in the Wheel used to play on every phone.
                     `_killMine` is cleared with the other per-life flags on
                     respawn (wsClient's tick), and read by the slime's splat
                     (entityRenderer), which has no kill event of its own. */
                  deadM._killMine = !!_amRecipient;
                  if (!deadM._deathSfxPlayed) {
                    deadM._deathSfxPlayed = true;
                    var _dvK = deathVol(S, deadM, payload.x, payload.y);
                    if (_dvK > 0) { try { BT_AUDIO.monsterDeath(deadM.archetype || deadM.type, null, _dvK); } catch (e) {} }
                  }
                  /* Don't clobber deadM.hp — for server monsters it's
                     the spawn-time max-HP reference used by the HP bar
                     denominator.  Zeroing it broke every slime's bar
                     on its 2nd life after respawn. */
                  /* The slime's burst already throws its own droplets. */
                  if (!deadM._burstPeakFrom && !deadM._burstUntil && deadM._paintedLook !== 'M000') for (var dp = 0; dp < 8; dp++) {
                    S.hitParticles.push({
                      x: deadM.x || deadM.renderX, y: deadM.y || deadM.renderY,
                      vx: (Math.random() - 0.5) * 4, vy: -1 - Math.random() * 3,
                      life: 1.0, color: deadM.color || '#ff5e6c', size: 3
                    });
                  }
                }
              }
              /* Award XP if we are a recipient.  GDD §7:
                 contribution-weighted split — each recipient gets
                 monster.xp * shares[myId].  Gold is no longer added
                 here; it spawned on the loot drop above and the player
                 must walk over it (pickup logic awards coins + shows
                 the +NG popup in gold w/ coin icon). */
              if (_amRecipient) {
                var R = S.rpg;
                if (R) {
                  var killXp = _killXpPre;
                  if (R._compStats) {
                    R._compStats.monstersKilled = (R._compStats.monstersKilled || 0) + 1;
                  }
                  /* Use-trained T1 split: divide killXp across stats by
                     their relative _buildUse share since the last kill,
                     then reset the tally.  T1 stats are still
                     client-side; T2 (xp/level/unspentT2) is server-
                     authoritative when S._serverMonsters is true. */
                  distributeKillXpToBuild(R, killXp);
                  /* Melee lifesteal — refund 90% of damage this monster
                     dealt to us, but only if we currently have melee equipped. */
                  applyMeleeLifesteal(S, R, deadM);
                  /* "+N XP" popup -- client-predicted from
                     payload.xp * shares[myId] * killVarMult for snappy
                     UX.  The actual R.xp update arrives via
                     player_state shortly after; combat_credit handles
                     the level-up popup + SFX. */
                  /* ═══ v2.3.1727: DON'T POP A NUMBER THAT MEANS NOTHING ═══
                     payload.xp is the monster's KILL xp, and under prog3 it
                     lands in _addCombatXp — a no-op that returns
                     {leveled:false} and moves no level anywhere.  Real
                     progression is 1 xp per point of DAMAGE dealt, into the
                     trained skill, and it is typically 5-6x this number.
                     So a prog3 player was watching "+10 XP" float past while
                     something entirely different drove their levels, which is
                     its own small contribution to "levelling doesn't feel
                     like anything".  Legacy (non-prog3) players still get it:
                     for them the number is real. */
                  if (!prog3Live(R)) {
                    pushHudPopup(S, { target: 'xpBar', text: '+' + Math.round(killXp) + ' XP' /* v2.3.3992: never a decimal */, color: '#60a5fa' });
                  } else {
                    /* v2.3.3893: ...a prog3 kill's "+N XP" is the worker's skill
                       XP the bar took for it, flown from here to the bar (game/
                       killXp.js), or the moment it lands if it is still on its way */
                    try {
                      if (killXpOn(pageAddress())) {   /* v2.3.5743: the address from the page's one reader (card T2) */
                        var _kxF = killXpOnKill(S, payload, Date.now());
                        if (_kxF) flyKillXp(S, _kxF);
                      }
                    } catch (_kx) { /* feedback only */ }
                  }
                  /* Local R.xp += / level-up loop runs only when the
                     worker doesn't own combat XP for this kill (i.e.
                     when _serverMonsters is false -- dungeons / SP).
                     For server monsters, _addCombatXp on the worker
                     applies XP + level-up + 5 unspentT2 per level,
                     then sends combat_credit (popup/SFX) and
                     player_state (authoritative totals). */
                  if (!S._serverMonsters) {
                    R.xp = (R.xp || 0) + killXp;
                    /* A1: combat level is determined PURELY by build
                       points -- 5 BP = 1 level. killXp accumulates on
                       R.xp for the bar UI but no longer gates anything. */
                    while ((R._buildPointsThisLvl || 0) >= 5) {
                      R._buildPointsThisLvl -= 5;
                      R.level++;
                      R.unspentT2 = 0; /* T2 retired — weapon points now come from per-category weapon-skill levels */
                      recalcDerived(R);
                      R.hp = R.maxHp; R.stamina = R.maxStamina; R.mana = R.maxMana;
                      /* v2.3.2615: 'char' — this loop raises the CHARACTER
                         level (5 build points = 1 level) with no skill
                         attached, so the notification wears the character's
                         portrait rather than a generic XP glyph.  And no
                         BT_AUDIO.levelUp(): that is the pre-v2.3.2591 arpeggio,
                         which was still playing under the new sting on every
                         level-up — the owner's "it also played the legacy level
                         up".  The overlay plays its own, once. */
                      setLevelUpMsg({ kind: 'char', level: R.level, ts: Date.now() });
                    }
                  }
                  syncRpgState(setRpgState, R);
                  /* v2.3.1356: debounced — a piercing special one-shotting
                     a pack delivers N monster_kill events back-to-back;
                     the inline full-blob write per event froze the frame
                     (owner report: bow specials vs snowmen).  rpgSave.js. */
                  saveRpgSoon();
                }
              }
              break;
            }
          case 'monster_attack':
            {
              /* Server monster attacked someone */
              if (payload.targetId !== S.myId) {
                /* Remote-player hit feedback: flash their sprite + float a
                   damage number over them so other players' fights read
                   as real, not invisible.  No HP math — server is
                   authoritative on remote HP; this is purely visual.
                   Suppress entirely when the remote is dead: prevents
                   phantom hit-flashes on a corpse while the server
                   hasn't yet stopped its monster AI from targeting
                   them (idle players, slow disconnect detection). */
                var rOther = S.others && S.others[payload.targetId];
                if (rOther && !rOther._isDead) {
                  rOther._hitFlash = Date.now();
                  /* v2.3.2996: their chill, goo, flames or gust, drawn on them
                     (their movement is their own client's) */
                  applyElemHit(S, payload, Date.now(), rOther);
                  var _rLook = elemLook(payload.elem) || (payload.ability === 'firetrail' ? elemLook('flame') : null);
                  /* v2.3.2712: a friend being hit bleeds too, the same way
                     (see the local branch below).  Their max HP is the one
                     their health bar reads (rpgMaxHp). */
                  var _bdmg = typeof payload.dmgTaken === 'number' ? payload.dmgTaken : 0;
                  if (_bdmg > 0 && !payload.blocked && !payload.dodged && !tickKind(payload)) {   /* v2.3.2996: fire does not bleed; v2.3.3014: nor poison, nor a storm's arc */
                    var _bSrc = (payload.monsterId && S.monsters) ? monsterById(S.monsters, payload.monsterId) : null;
                    var _bx = (typeof payload.attackerX === 'number') ? payload.attackerX : (_bSrc ? _bSrc.x : null);
                    var _by = (typeof payload.attackerY === 'number') ? payload.attackerY : (_bSrc ? _bSrc.y : null);
                    var _rx = rOther.renderX != null ? rOther.renderX : rOther.x, _ry = rOther.renderY != null ? rOther.renderY : rOther.y;
                    queueBlood(S, _rx || 0, _ry || 0, _bx, _by, _bdmg / Math.max(1, rOther.rpgMaxHp || 100));
                  }
                  /* v2.3.3263: with the worker's `hp` the figure is what they TOOK, the
                     change in their bar (takenFigure) -- as a player's hit on them
                     reads -- and a blow that took nothing says nothing; an older
                     worker's keeps its old raw number */
                  if (typeof payload.hp !== 'number') {
                    pushDmgPopup(S, rOther.x || 0, peerPopupY(rOther), '-' + toDisplayDamage(payload.dmg || 0), '#ff5e6c', _rLook ? { iconKey: _rLook.icon, taken: true } : { taken: true });   /* v2.3.2520: display scale; v2.3.2996: + the element's icon; v2.3.3026: over their head, not on their face (combatHelpers peerPopupY) */
                  } else if (_bdmg > 0) {
                    pushDmgPopup(S, rOther.x || 0, peerPopupY(rOther), '-' + takenFigure(payload, _bdmg), '#ff5e6c', _rLook ? { iconKey: _rLook.icon, taken: true } : { taken: true });
                  }   /* v2.3.2520: display scale; v2.3.2996: + the element's icon; v2.3.3026: over their head, not on their face (combatHelpers peerPopupY) */
                  /* ═══ v2.3.3343: A BLOW ON A FRIEND IS HEARD ═══
                     Only yours ever was (SOUND-GAPS §5): the blow they took
                     (the armour's clang on armour, the thud bare), their
                     shield's clang, or the miss's rush -- at their share by
                     distance.  Not a burn's or poison's tick, nor a parry (its
                     own 'parry' event plays the parry). */
                  if (!tickKind(payload)) {
                    var _rhx = rOther.renderX != null ? rOther.renderX : rOther.x, _rhy = rOther.renderY != null ? rOther.renderY : rOther.y;
                    if (payload.blocked) { if (!payload.parried) cuePeer(S, 'shieldBlock', _rhx, _rhy); }
                    else if (payload.dodged && !(_bdmg > 0)) cuePeer(S, 'dodged', _rhx, _rhy);
                    else if (_bdmg > 0 || typeof payload.hp !== 'number') {
                      var _rhk = peerShare(S, _rhx, _rhy);
                      var _rArm = !!(rOther.equip && rOther.equip.chest && rOther.equip.chest !== 'none');
                      if (_rhk > 0) { try { BT_AUDIO.monsterHitHero(_rArm, { vol: 0.85 * 0.8 * _rhk }); } catch (e) { /* sound only */ } }
                    }
                  }
                }
                break;
              }
              var R2 = S.rpg;
              if (!R2) break;
              if (R2.hp <= 0) {
                /* ═══ v2.3.3042: THE KILLING BLOW IS SEEN AND HEARD ═══
                   The worker sends player_died and the hp-0 player_state the
                   moment you die, and the blow that did it a beat later, in
                   the tick -- which this line used to drop, as a hit on a
                   corpse.  So the death had no number and no clang: quieter
                   than any ordinary hit (the owner's "death sound effect ...
                   didn't take effect").  Within a moment of the death, the
                   blow still shows its number and plays its sound -- nothing
                   else (no status, no flinch: the body is falling). */
                var _kb = typeof payload.dmgTaken === 'number' ? payload.dmgTaken : 0;
                if (S._dying && Date.now() - (S._deathStart || 0) < 1200 && Math.ceil(_kb) > 0 && !payload.blocked && !payload.dodged && !tickKind(payload)) {
                  var _kLook = elemLook(payload.elem);
                  pushDmgPopup(S, S.player.x, heroPopupY(S), '-' + toDisplayDamage(Math.ceil(_kb)), '#ff5e6c', { iconKey: _kLook ? _kLook.icon : 'heart', taken: true });
                  try { heroHitSfx(S, payload, isWearingArmor()); } catch (e) { /* audio is best-effort */ }
                  hurtGrunt(S, _kb);   /* v2.3.3462: the blow that fells you is grunted too (game/ownSounds.js) */
                }
                break;
              }
              /* v2.3.2242 (post-review): "IN COMBAT" HAS TO BE TRUE OF A
                 SERVER-ZONE HIT.  The shield button's liveness rule
                 (shieldToggle.js shieldButtonLive) counts damage taken in
                 the last 5s, and S.lastDamageTaken was only ever stamped by
                 the client-local legacy AI path -- so a snowman throwing
                 from its 300px band, outside the 220px perimeter, could hit
                 you and no shield button would appear.  The worker has just
                 said we were struck; that is the stamp, before any of the
                 display filters below decide whether to DRAW it. */
              S.lastDamageTaken = Date.now();
              /* ═══ v2.3.2996: WHAT ITS ELEMENT DID ═══
                 A snowman's chill, a fire goblin's burn, a mummy's gust, a
                 blue slime's hold -- carried out HERE, before the filters
                 below, for the reason the stamp above is: they decide whether
                 to draw a number, not whether the hit happened, and the worker
                 has said it did (game/elemHits.js, server monsterstatus.js). */
              var _elSt = applyElemHit(S, payload, Date.now());
              /* v2.3.3747: a slime's blast blows you back -- a `kb` with no
                 gust's `st` (server telegraph.js _blastShove), carried out as
                 a blow's shove, with the gust's streaks round you */
              if (_elSt !== 'gust' && payload.kb && !payload.blocked && !payload.dodged && applyHitShove(S, payload, Date.now())) {
                S._gustAt = Date.now(); S._gustAng = Math.atan2(Number(payload.kb[1]), Number(payload.kb[0]));
              }
              if (_elSt) { try { BT_AUDIO.elemHit(_elSt); } catch (e) { /* sound only */ } }
              /* v2.3.3123: ...and the pet out with you took the edge off it (its land ward) */
              if (_elSt && payload.wd > 0) { try { noteWard(S, payload); } catch (e) { /* words only */ } }
              if (window.__btProbe && (payload.elem || _elSt)) {   /* QA (mp-elemhits), armed by the harness only */
                try {
                  var _eLog = window.__btElemLog || (window.__btElemLog = []);
                  _eLog.push({ elem: payload.elem || null, st: _elSt, stMs: payload.stMs, kb: payload.kb || null, ability: payload.ability || null, dmgTaken: payload.dmgTaken, monsterId: payload.monsterId, at: Date.now(),
                    wd: payload.wd || null,   /* v2.3.3123: the land ward's percent (mp-petsmatter) */
                    fz: payload.fz || null, wb: payload.wb || null });   /* v2.3.3620: the freeze and the wobble (mp-elemhits) */
                  if (_eLog.length > 60) _eLog.splice(0, _eLog.length - 60);
                } catch (e) { /* a probe never breaks the game */ }
              }
              /* v2.3.3014: a poison's tick and a storm's arc are not blows
                 either -- `_burnTick` below means "a tick", whichever; its
                 kind picks the sparks and the sound */
              var _tickK = tickKind(payload);
              var _burnTick = !!_tickK;
              var _elLook = elemLook(payload.elem) || (payload.ability === 'firetrail' ? elemLook('flame') : null);
              /* ── Out-of-range filter ──
                 The server's monster-attack ranging was firing damage
                 events for monsters the player can't see (off-screen or
                 desynced from the local snapshot), which read as
                 mystery damage with no visible attacker. Drop the event
                 client-side when the attacker isn't a known nearby
                 monster. The server is authoritative on HP, so on the
                 next state_sync any genuine HP delta gets reconciled —
                 this just suppresses the visual "ghost hit" in the
                 normal case. */
              var atkSrc = (payload.monsterId && S.monsters) ? monsterById(S.monsters, payload.monsterId) : null;
              /* ═══ v2.3.2295: THE PLATE GOES RED WHILE IT IS HITTING YOU ═══
                 Owner: "change the monster name plate to a red background when
                 they're actively attacking you."

                 No new wire field for this one: the worker has always named
                 the victim on the swing itself, and we are already inside the
                 `payload.targetId === S.myId` branch, so reaching this line at
                 all means the server just said this monster hit ME.

                 A WINDOW, not a flag, because there is no "stopped attacking"
                 message to turn it off -- a monster that loses aggro, dies at
                 range or walks away simply stops swinging. 2.6s is a little
                 over the slowest archetype's swing gap, so a monster in a real
                 exchange stays red between blows while one that has actually
                 disengaged clears within a beat.

                 Stamped BEFORE the display filters below, on the same footing
                 as S.lastDamageTaken above: the filters decide whether to draw
                 a number, not whether the hit happened. */
              if (atkSrc) atkSrc._atkMeUntil = Date.now() + 2600;
              /* Drop the event when the attacker isn't in our local
                 monster snapshot — even if the server provided
                 attackerX/Y. If the client doesn't have the monster
                 registered, it can't render the source, so the user
                 sees damage with no visible attacker. The
                 wsClient.js tick handler only UPDATES existing local
                 monsters, so a server-spawned monster the client
                 missed during initial sync stays invisible until a
                 zone change re-syncs. Server doesn't track player HP,
                 so dropping is safe — no desync to reconcile. */
              /* ═══ v2.3.2235: A TELEGRAPH HIT IS NOT A GHOST HIT ═══
                 Owner, on the exploding slime: "I don't think I saw damage
                 numbers on my own health bar ... once slime exploded."

                 Both filters in this handler -- attacker-in-snapshot, and
                 attacker-within-160px-of-where-we-are-NOW -- exist to
                 suppress melee ghost hits from monsters the client cannot
                 see.  They are the wrong question for a blast: it was
                 resolved against where we stood at DETONATION, by a monster
                 in the act of dying, and running from a swelling slime is
                 the correct thing to do.  Measured: each filter swallows
                 the number on its own (mp-burstdmg), while the same payload
                 floats one fine when neither trips.

                 `ability` is the worker saying "I resolved this one here"
                 (telegraph.js v2.3.2235), and it comes with the authoritative
                 dmgTaken, so there is nothing left to second-guess.  An older
                 worker omits it and every filter below behaves exactly as it
                 does today (rule 19). */
              var _srvResolved = !!(payload.ability && S._serverMonsters
                && typeof payload.dmgTaken === 'number');
              if (!atkSrc && !_srvResolved) {
                if (window.__dmgLog) try { console.log('[dmg] net-monster_attack DROPPED (not in snapshot)', { monsterId: payload.monsterId, srvAttackerXY: (typeof payload.attackerX === 'number') ? { x: Math.round(payload.attackerX), y: Math.round(payload.attackerY) } : null }); } catch (e) {}
                break;
              }
              /* Prefer the server's authoritative position (payload.attackerX/Y)
                 over the local snapshot — the server's view is what decided the
                 attack should fire, and the snapshot can lag a few ticks. */
              /* v2.3.2235: atkSrc may legitimately be null now (a blast from
                 a monster already gone), so every read of it below is
                 guarded.  The worker always sends attackerX/Y on a
                 telegraph hit, which is why the visuals still have a source
                 to point away from. */
              var _atkX = (typeof payload.attackerX === 'number') ? payload.attackerX : (atkSrc ? atkSrc.x : S.player.x);
              var _atkY = (typeof payload.attackerY === 'number') ? payload.attackerY : (atkSrc ? atkSrc.y : S.player.y);
              var _atkDx = _atkX - S.player.x, _atkDy = _atkY - S.player.y;
              var _atkDist = Math.sqrt(_atkDx * _atkDx + _atkDy * _atkDy);
              if (_atkDist > 160 && !_srvResolved) {
                if (window.__dmgLog) try { console.log('[dmg] net-monster_attack DROPPED (out of range)', { monsterId: payload.monsterId, dist: Math.round(_atkDist) }); } catch (e) {}
                break;
              }
              /* Server-side block resolution (v2.3.103+): worker fires
                 monster_attack with blocked:true + staminaDrain when
                 ps.blocking was set at attack time.  Show the "Blocked!"
                 popup, push the floating stamina-cost number, skip the
                 HP-damage path entirely.  Player_state will arrive
                 shortly after to mirror the authoritative stamina value. */
              if (payload.blocked) {
                /* ═══ v2.3.2248: THE BLOCK NO LONGER ENDS THE BLOCK ═══
                   v2.3.2242 dropped the shield here, from the owner's original
                   "Shield will automatically disengage upon receiving damage
                   (successful block)."  Overruled by the owner after playing
                   it: "Instead of dropping the shield at first hit I want it
                   to keep being held ... until you attack (thus breaking the
                   shield hold) or you tap the shield button again."
                   So a landed block is now just a landed block.  The hold ends
                   on exactly three things -- an attack (playerActions /
                   monsterCombat), a second tap (toggleShield), or stamina
                   running out (BroTown's auto-release) -- and the owner's own
                   balance argument is the third of those: "it costs stamina
                   and can't be held indefinitely".
                   The quest counter below stays: it counts blocks, and a block
                   still happened. */
                /* v2.3.2242 (post-review): the "block 10 hits" quest counted
                   only the client-local legacy AI's blocks (monsterCombat
                   ~863), so in every server zone it could never complete.
                   A worker-confirmed block is the better evidence. */
                if (!R2._questFlags) R2._questFlags = {};
                R2._questFlags.blocksLanded = (R2._questFlags.blocksLanded || 0) + 1;
                pushDmgPopup(S, S.player.x, heroPopupY(S), 'Blocked!', '#60a5fa');   /* v2.3.3026: over your head, where the hit's number would be */
                /* v2.3.3343: and HEARD -- the shield's clang (SOUND-GAPS: the
                   comment at monster_ability said it played here; nothing did,
                   only the old single-player path played it).  Not for a parry
                   (its own event plays the parry) nor a ball that broke on the
                   shield (projectiles.js plays its break and the shield's knock
                   under it; shotHitMe also spends that ball, as heroHitSfx's
                   own call would have). */
                try { if (!payload.parried && !shotHitMe(S, payload.monsterId)) cue('shieldBlock'); } catch (e) { /* sound only */ }
                /* ═══ v2.3.3297: WHAT THE WORKER CHARGED, NOT A GUESS ═══
                   This said 15 whenever the event named no cost -- the cost a
                   blocked hit had before v2.3.1731.  But every worker since
                   v2.3.1686 names the cost whenever it charges one, and leaves
                   it off on purpose when it charges nothing (v2.3.1704: no
                   "-0⚡" beside every Blocked!).  So the guess was only ever
                   wrong: a PARRY, which pays stamina back (v2.3.1731), and a
                   snowball, free to block, both drew "-15⚡" here.  The cost
                   is the worker's or nothing, as a blocked player hit already
                   reads it (pvp_hit, below). */
                var _staminaDrainBlock = typeof payload.staminaDrain === 'number' ? payload.staminaDrain : 0;
                if (_staminaDrainBlock > 0) {
                  /* v2.3.1686 (owner: "I see negative numbers during blocks.
                     I don't know what that refers to").  This is the STAMINA
                     the block cost, and it said so only in yellow — next to a
                     red "-N" HP number that looks identical apart from hue,
                     during the one moment the player is being hit.  Colour was
                     carrying the whole meaning and it could not.  The ⚡ is the
                     same mark the energy readout under the character uses
                     (entityRenderer's stamina label), so the number now names
                     the bar it came out of. */
                  pushDmgPopup(S, S.player.x + 18, S.player.y - 4, '-' + _staminaDrainBlock + '⚡', '#facc15', { ts: Date.now() + 1 });
                }
                addBuildUse(R2, 'endurance', 3);
                /* v2.3.1113: DEFENSE LOOP REVIVAL -- awardDefenseXp/
                   trainDefense existed since v2.3.1021 but were never
                   called, so the 6th combat skill could not level and
                   Bulwark/Iron Skin points were unreachable.  Server-
                   confirmed block: prevented damage trains at full rate.
                   v2.3.1140: ±5 valid-threat gate re-enabled (atkSrc.level
                   from the local snapshot) -- the null bypass existed only
                   while every monster was pinned to level 1; zone bands
                   are now unpinned (BALANCE-PLAN §7/BF-1). */
                var _defUpBlk = trainDefense(R2, payload.dmg || 5, 0, (atkSrc && atkSrc.level) || null, false);
                if (_defUpBlk) pushDmgPopup(S, S.player.x, S.player.y - 34, 'Defense Lv ' + _defUpBlk.level, '#60a5fa', { ts: Date.now() + 2, iconKey: 'defense', iconLead: true });   /* v2.3.3279: the owner's shield (it wore 🛡️) */
                break;
              }
              var mDmg = payload.dmg || 5;
              /* Per-variant damage multiplier + range gating.  Server
                 doesn't know about variants, so we apply the local
                 attacker variant's scalars here:
                 - dmgMult: skeleton hits ~4x harder.
                 - noProjectile: server's fodder AI fires ranged
                   slime-orb attacks; the client suppresses the
                   visual via noProjectile, but the server's
                   monster_attack still applies the hit, which the
                   user reads as "invisible projectile".  Drop the
                   damage entirely when a noProjectile attacker is
                   outside melee range so mummies / skeletons can
                   only land melee swings. */
              var _atkArchKey = atkSrc ? (atkSrc.archetype || atkSrc.type) : null;   /* v2.3.2235: null on a blast from a departed monster */
              var _atkVariant = MONSTER_VARIANTS[_atkArchKey];
              /* v2.3.2235: ...and the melee-only filter is the same question
                 a third time.  The blue slime carries no noProjectile flag so
                 this is not what swallowed the owner's blast, but the next
                 variant to get an AoE would walk straight into it. */
              if (_atkVariant && _atkVariant.noProjectile && _atkDist > 60 && !_srvResolved) {
                if (window.__dmgLog) try { console.log('[dmg] net-monster_attack DROPPED (noProjectile out of melee)', { monsterId: payload.monsterId, dist: Math.round(_atkDist), arch: _atkArchKey }); } catch (e) {}
                break;
              }
              if (_atkVariant && _atkVariant.dmgMult) {
                mDmg = Math.ceil(mDmg * _atkVariant.dmgMult);
              }
              /* Apply player defense.  In MP the worker is the source of
                 truth for HP -- it ran the same formula and pushed the
                 resolved dmgTaken in the event payload.  Prefer that for
                 the popup; fall back to local recompute when serverMonsters
                 isn't set (SP-only mode, local AI). */
              var pDef2 = (R2.endurance || 0) * 0.5 + ((R2.armor ? R2.armor.tierMult : 1) || 1) * 3;
              var dmgTaken2 = (typeof payload.dmgTaken === 'number' && S._serverMonsters)
                ? payload.dmgTaken
                : Math.max(1, mDmg - pDef2 * 0.3);
              /* v2.3.1705: …and now the arc test is what KEEPS it agreeing —
                 the server went directional in the same version. */
              /* v2.3.1705: directional again (owner: "yes blocking should be
                 directional").  This is the FALLBACK path — the worker's own
                 `blocked` flag above is the authority in a server zone — but it
                 has to agree with the new rule or a client-side block would
                 keep a hit the server just landed. */
              /* ═══ v2.3.2238: ...AND THE LOCAL BLOCK MUST NOT EAT A HIT
                 THE WORKER ALREADY RESOLVED ═══
                 This branch is the FALLBACK — its own comment below says
                 the worker's `blocked` flag is the authority in a server
                 zone — but it was gated only on S._shieldUp, so it fired
                 against server-resolved damage too and zeroed the number
                 while player_state quietly dropped the HP.  That is the
                 same class of bug as v2.3.2235's three filters, found in
                 the same handler, and the fire trail is the case that
                 makes it certain rather than theoretical: fire under your
                 feet has no direction, so a shield pointed anywhere near
                 it would swallow every tick's popup.  `_srvResolved` means
                 the worker already priced block, parry and mitigation. */
              /* v2.3.4405: ...and in a server zone NO landed blow is the
                 phone's to re-judge (game/shieldCopies.js) */
              if (S._shieldUp && localBlockApplies(S, _srvResolved) && isAttackInShieldArc(S, _atkX, _atkY)) {
                /* Full block: no damage through.  (Was partial via
                   calcBlockReduction; user request is "the damage gets
                   blocked.")  In MP the server already skipped the
                   attack when ps.blocking was set on the move event,
                   so dmgTaken2 from payload is for non-block hits; but
                   if a stale shield-up arc-test landed here we still
                   want the local block visual. */
                dmgTaken2 = 0;
                R2.stamina = Math.max(0, (R2.stamina || 0) - 15);
                /* Count-based weight: 1 successful block = 3 hits worth
                   of endurance share.  Pairs with hit weight = 1 to
                   match the user's hits-vs-blocks ratio for the
                   Endurance share of killXp. */
                addBuildUse(R2, 'endurance', 3);
                /* v2.3.1113: fallback block trains defense too.
                   v2.3.1140: ±5 gate live (see block above). */
                trainDefense(R2, mDmg, 0, (atkSrc && atkSrc.level) || null, false);
              }
              /* Check dodge */
              /* v2.3.2996: ...but a burn's tick is fire on you, not a blow a
                 roll slips: the worker priced it as elemental, which no roll
                 or Dodge stat avoids (combat.js v2.3.2680), so it shows. */
              /* ═══ v2.3.3300: ...AND IN A SERVER ZONE THE WORKER DECIDED ═══
                 A roll slips a monster's blow on the worker now (movement.js
                 _rollIFrames: a dodge or a lunge inside the window it charged
                 for), and a blow it slipped sends nothing.  So a monster_attack
                 that reaches a rolling phone LANDED -- the snow pile, fire, a
                 storm's arc, a retreat shot's roll (no i-frames), or a blow
                 judged a moment before the worker heard of the roll -- and its
                 HP is already off the bar.  Hiding its number left the bar
                 dropping with nothing said (hit-door.md decision 4).  The
                 local monsters keep their own i-frames. */
              if (S._dodgeRoll && !_burnTick && !S._serverMonsters) break; /* in i-frames */
              /* HP mutation: worker authoritative in MP.  Don't decrement
                 local R.hp here -- the player_state event that follows
                 monster_attack carries the new authoritative hp.  Keep
                 the SP-only path for client-local monsters. */
              if (!S._serverMonsters) {
                R2.hp = Math.max(0, R2.hp - Math.ceil(dmgTaken2));
              }
              /* v2.3.1113: unblocked hit taken -> defense XP at quarter
                 rate (DEFENSE_XP_TAKEN inside trainDefense).  Runs in MP
                 too -- the damage really landed; only HP echo is deferred
                 to player_state. */
              if (dmgTaken2 > 0) {
                /* v2.3.1140: ±5 gate live (see block above). */
                var _defUpTk = trainDefense(R2, 0, Math.ceil(dmgTaken2), (atkSrc && atkSrc.level) || null, false);
                if (_defUpTk) pushDmgPopup(S, S.player.x, S.player.y - 34, 'Defense Lv ' + _defUpTk.level, '#60a5fa', { ts: Date.now() + 2, iconKey: 'defense', iconLead: true });   /* v2.3.3279: the owner's shield (it wore 🛡️) */
              }
              if (window.__dmgLog) try {
                console.log('[dmg] net-monster_attack', {
                  amt: Math.ceil(dmgTaken2),
                  monsterId: payload.monsterId,
                  /* server-side fields — present means brotown-server is deployed past 582553b */
                  srvAttackerXY: (typeof payload.attackerX === 'number') ? { x: Math.round(payload.attackerX), y: Math.round(payload.attackerY) } : null,
                  srvDeployed: typeof payload.attackerX === 'number',
                  /* local snapshot */
                  localAttacker: atkSrc ? { x: Math.round(atkSrc.x), y: Math.round(atkSrc.y), arch: atkSrc.arch || atkSrc.archetype, alive: atkSrc.alive } : 'NOT_IN_SNAPSHOT',
                  /* what the filter saw */
                  resolvedAtk: { x: Math.round(_atkX), y: Math.round(_atkY) },
                  player: { x: Math.round(S.player.x), y: Math.round(S.player.y) },
                  dist: Math.round(_atkDist),
                  shieldUp: !!S._shieldUp,
                  /* v2.3.1705: arc restored -- block is directional again */
                  inArc: !!S._shieldUp && isAttackInShieldArc(S, _atkX, _atkY),
                });
              } catch (e) {}
              /* v2.3.248: player sprite hit-flash on MP server-monster
                 hits.  SP paths (lines 7585 / 7653 / 7906 / 7950 / 10919)
                 already set this on local hits; the MP monster_attack
                 handler was missing it, so the renderer's
                 isHit = S._hitFlash && (now - S._hitFlash) < 250
                 check at entityRenderer.js:1943 never tripped and the
                 sprite never flashed red.  Only flash when actual damage
                 lands (block / dodge zero dmgTaken2 → no flash). */
              /* v2.3.2996: ...except a burn's tick (or the fire trail's): fire
                 on you, not a blow -- no flinch, no shove of the camera, no
                 blood thrown away from a blow that has no direction.  It gets
                 its flame on the number, flame-coloured sparks and the sizzle
                 (below). */
              if (Math.ceil(dmgTaken2) > 0 && !_burnTick) {
                S._hitFlash = Date.now();
                /* v2.3.2200: directional camera kick AWAY from the
                   attacker — being hit should physically shove the view,
                   not just tint it.  Same single-slot _camPunch the melee
                   crit uses (BroTown.jsx applies + 300ms-decays it);
                   force 6 stays under the crit's 12 per LANTERN-SLATE
                   restraint.  Guarded on real damage so blocks/dodges
                   don't shove. */
                var _cpAng2 = Math.atan2(S.player.y - _atkY, S.player.x - _atkX);
                S._camPunch = { dx: Math.cos(_cpAng2) * 6, dy: Math.sin(_cpAng2) * 6, ts: Date.now() };
                /* ═══ v2.3.2712: BLOOD, THROWN AWAY FROM THE BLOW ═══
                   Owner: "directionally aware blood effects ... tiny per every
                   hit that the monster takes 10% hp or less, moderate between
                   11% and 32%, and high if 33% or more."  The share is the
                   hit's own damage over YOUR max HP -- how hard it landed on
                   you -- and the direction is the same attacker position the
                   camera kick above already points away from.  Same guard:
                   blocks and dodges bleed nothing. */
                queueBlood(S, S.player.x, S.player.y, _atkX, _atkY, dmgTaken2 / Math.max(1, R2.maxHp || 100));
              }
              /* v2.3.110: heart glyph alongside "-N" popup so the
                 loss-of-HP intent reads instantly. */
              /* v2.3.2996: the element's icon in the heart's place -- the
                 owner's "fire icon as the damage type" (game/elemHits.js). */
              /* ═══ v2.3.3026: OVER YOUR HEAD, ITS ICON AS BIG AS THE SWORD ═══
                 Owner: "when monsters damage you I want the damage numbers
                 as large as they usually are and with the elemental icon
                 after the damage number similar to how the sword has sword
                 icon if melee damage, arrow icon if bow damage".  Spawned
                 over your band as a number you deal is over the monster's
                 (combatHelpers heroPopupY -- it was y - 20, your face), the
                 element's icon cut to its own size (effectsRenderer
                 _tightPopupIcon).  And no "-0": a dodge the worker rolled
                 says "Dodged", as a peer's does (pvp_hit), and a hit that
                 did nothing else (the arrival grace) says nothing. */
              if (payload.dodged && !(Math.ceil(dmgTaken2) > 0)) {
                pushDmgPopup(S, S.player.x, heroPopupY(S), 'Dodged', '#9ca3af', { taken: true });
              } else if (Math.ceil(dmgTaken2) > 0 || _elSt) {
                pushDmgPopup(S, S.player.x, heroPopupY(S), '-' + takenFigure(payload, dmgTaken2), '#ff5e6c', { iconKey: _elLook ? _elLook.icon : 'heart', taken: true });   /* v2.3.2520: display scale; v2.3.3263: the change in your bar, as a player's hit on you (takenFigure) */
              }
              /* v2.3.1137: Second Wind — the worker healed us right after
                 this hit (defense channel, 10s cooldown); green popup.
                 The authoritative hp arrives via player_state as usual. */
              /* v2.3.1314: Last Stand — the killing blow left us at 1 HP. */
              if (payload.lastStand) {
                pushDmgPopup(S, S.player.x, S.player.y - 52, 'LAST STAND!', '#D8AA58', { ts: Date.now() + 3 });
              }
              if (payload.secondWind > 0) {
                pushDmgPopup(S, S.player.x + 16, S.player.y - 38, '+' + payload.secondWind + ' Second Wind', '#4ade80', { ts: Date.now() + 2 });
              }
              /* v2.3.3014: a poison's sparks green, a storm's yellow-white */
              var _tickCols = _tickK === 'poison' ? ['#b6f05a', '#6fbf3a'] : _tickK === 'shock' ? ['#fff7b0', '#9fd8ff'] : ['#ffd27a', '#ff9a3c'];
              /* v2.3.3343: a blow the worker rolled as DODGED landed nothing:
                 no red sparks off you and no shake below (it shook the screen
                 and threw "you got hit" sparks like a landed blow; SOUND-GAPS:
                 "It should be a whoosh" -- its sound is below) */
              var _dodgedClean = !!payload.dodged && !(Math.ceil(dmgTaken2) > 0);
              if (!_dodgedClean) for (var hp3 = 0; hp3 < 4; hp3++) S.hitParticles.push({
                x: S.player.x, y: S.player.y,
                vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2,
                life: 0.6, color: _burnTick ? _tickCols[hp3 & 1] : '#ff5e6c', size: 2
              });
              if (_burnTick) {
                /* v2.3.2996: the sizzle is the tick's sound; the armour clang
                   below is for a blow.  v2.3.3014: a poison's tick bubbles,
                   a storm's arc crackles. */
                try { BT_AUDIO.elemHit(_tickK + 'Tick'); } catch (e) { /* sound only */ }
                break;
              }
              if (!_dodgedClean) S.screenShake = 3;
              /* v2.3.1598 (owner): the armour clang, not a dead beep.
                 This is the SERVER-AUTHORITATIVE hit path — the one that
                 actually runs, since the game is 100% server-based — and it
                 still called beep(), which has been a no-op since v2.3.1103
                 removed all synthesised audio.  So being hit by a monster has
                 been SILENT ever since.  The real sound existed the whole
                 time: monsterHitHero() picks the metallic armor-hit-1/2 when
                 armoured and falls back to the bare 'monster-hit' thud, and
                 the legacy client-local combat path in monsterCombat.js has
                 called it since v2.3.1108.  Only the network path was missed,
                 and the network path is the only one players hear.
                 vol 0.85 matches the four monsterCombat.js call sites.
                 v2.3.3001: ...unless the blow is the ball that just broke on
                 you, which was heard as itself (a snowball's crunch, a
                 fireball's sizzle): then the clang is a muted share of this
                 in armour and nothing without -- a snowball no longer sounds
                 like a sword.  hitSounds.heroHitSfx; the element's own sound
                 above is untouched. */
              /* v2.3.3343: a blow the worker rolled as DODGED (the "Dodged"
                 popup above, nothing taken) is a rush of air past you, never
                 the clang of a hit -- it played the clang (SOUND-GAPS). */
              if (_dodgedClean) { cue('dodged'); }
              else {
                try { heroHitSfx(S, payload, isWearingArmor()); } catch (e) { /* audio is best-effort */ }
                /* v2.3.3462: and you grunt -- a blow that lands, not a block or a
                   burn's tick (game/ownSounds.js; the owner's recordings) */
                if (!payload.blocked && !tickKind(payload)) hurtGrunt(S, payload.dmgTaken);
              }
              /* Death path: in MP the worker fires player_died (which
                 handles the death animation + popup) and player_respawned
                 (which teleports to town) -- both wired in the WS switch
                 above.  Local R2.hp can lag the server by a tick, so we
                 must NOT trigger death from a local <=0 check in MP.
                 Keep the SP path for client-local monsters. */
              if (!S._serverMonsters && R2.hp <= 0 && !S._dying) {
                /* Player death from client-local monster (SP mode) */
                dyingTo(S, 'die', Date.now());   /* v2.3.5534: the life's page door (the death and its start) */
                if (!R2._compStats) R2._compStats = createDefaultCompStats();
                R2._compStats.deaths++;
                /* Death-anim timeline starts now; renderer plays the
                   21-frame sequence until respawn clears it (v2.3.5534: written
                   above, with the death, by the life's page door). */
                /* Tell the server we died now so monster AI stops
                   targeting us during the 5 s respawn window, and
                   broadcast the death so remote clients render a
                   dead pose at our last position. */
                if (S.channel) act('move', { x: S.player.x, y: S.player.y, z: S.currentZone, vx: 0, vy: 0 });   /* v2.3.5189: through the action door (actions.js) */
                if (S.channel) act('player_died_to_monster', { id: S.myId, x: S.player.x, y: S.player.y });
                /* v2.3.4363: no gold taken -- it was 10% off the gold SHOWN; the
                   worker never takes it (the 2026-11-03 sweep, V2 U1-2) */
                /* Death particles */
                for (var dp2 = 0; dp2 < 25; dp2++) {
                  var dpA2 = dp2 / 25 * Math.PI * 2;
                  S.hitParticles.push({
                    x: S.player.x, y: S.player.y,
                    vx: Math.cos(dpA2) * (2 + Math.random() * 4),
                    vy: Math.sin(dpA2) * (2 + Math.random() * 4) - 1,
                    life: 1.0, color: ['#ff5e6c','#cc2233','#ff8888'][Math.floor(Math.random()*3)], size: 2 + Math.random() * 3
                  });
                }
                S.screenShake = 10;
                pushDmgPopup(S, S.player.x, S.player.y - 40, 'YOU DIED', '#ff5e6c');
                BT_AUDIO.deathBoom();
                /* Respawn in town after delay */
                var respawnDelay = 5000;
                setTimeout(function() {
                  /* v2.3.4363: a stand-up already done (the worker's, the
                     watchdog's) is never done twice */
                  if (!S._dying) return;
                  refillPools(R2);
                  /* v2.3.4363: the ONE stand-up (game/respawn.js).  This copy
                     skipped the zone's art, the npc list, the dungeon flags,
                     the lock, the trip to the Wheel's BroTown, the cue and the
                     chat line, and landed on today's town's tile 24,24.  Its
                     reach (the sweep, V2): a blow still in flight as you walk
                     out of a Wheel dungeon's door, after _serverMonsters went
                     off.  It sends the move and player_respawned, and saves
                     bt_rpg. */
                  applyLocalRespawn(S, 'town');
                  syncRpgState(setRpgState, R2);
                }, respawnDelay);
              }
              syncRpgState(setRpgState, R2);
              break;
            }
          case 'player_hurt_by_monster':
            {
              /* Client-local monster damage report — used in zones that
                 still run client-local AI (e.g. dungeon waves).  For
                 server-authoritative zones the monster_attack handler
                 above already does this; this case covers anything
                 else.  Visual only. */
              if (payload.id === S.myId) break;
              /* v2.3.1574: popup is drawn at THEIR world coords -- from another zone
                 those land at an arbitrary spot on your map. */
              if (!_peerInZone(S, payload.id)) break;
              var hurtOther = S.others && S.others[payload.id];
              if (!hurtOther) break;
              hurtOther._hitFlash = Date.now();
              pushDmgPopup(S, hurtOther.x || 0, (hurtOther.y || 0) - 20, '-' + toDisplayDamage(payload.dmg || 0), '#ff5e6c');   /* v2.3.2520: display scale */
              break;
            }
          case 'monster_dmg_at':
            {
              /* Client-local monster damage broadcast — used in zones
                 that still run client-local AI.  Server-authoritative
                 zones use monster_hit instead, which the handler above
                 already covers.  Drops own echoes. */
              if (payload.id === S.myId) break;
              /* v2.3.1748: same missing zone gate as the death burst above —
                 and conspicuous here, because the sibling case immediately
                 above this one (player_hurt_by_monster) has always had it.
                 Cross-zone damage floaters drifted over your map at the
                 hitter's coordinates. */
              if (!_peerInZone(S, payload.id)) break;
              /* Client-local peer floater -> smoothing queue (keyed by a
                 coarse position bucket since this carries only x,y). */
              /* v2.3.5532 (card SEC's find, handed to L): a relay is another
                 phone's words, so what it draws is held to its form -- the
                 damage a number (Number(dmg) || 0), the place finite -- and
                 never a string a sender chose drawn as the floater's text. */
              var _rd = Number(payload.dmg) || 0;
              var _rx = Number(payload.x), _ry = Number(payload.y);
              if (!Number.isFinite(_rx)) _rx = 0;
              if (!Number.isFinite(_ry)) _ry = 0;
              enqueuePeerDamage(S, peerDmgKey(null, _rx, _ry), {
                x: _rx,
                y: _ry - 20,
                text: '-' + _rd,
                color: payload.isCrit ? DMG_CRIT_COLOR : '#ff8888',
                /* v2.3.2211: a peer's crit reads as a crit too -- found by the
                   crit-popup precheck rule, not by hand. */
                crit: !!payload.isCrit,
                iconKey: payload.isCrit ? 'crit' : undefined
              });
              break;
            }
          case 'player_died_to_monster':
            {
              /* Remote player died on their client.  Spawn the same
                 red death-burst + skull popup we render locally,
                 anchored to the reported position.  Also set
                 _isDead on the remote entry so we render a death
                 pose and suppress further hit-flash events for them
                 until they broadcast player_respawned (or their next
                 tick payload shows them alive in a new zone).  PvP
                 deaths are handled by pvp_confirmed and aren't
                 double-rendered. */
              if (payload.id === S.myId) break;
              /* v2.3.1748: and not from another zone.  The event relay is
                 room-wide by design (server/src/index.js: the one tick section
                 v2.3.1575's interest management deliberately did NOT
                 zone-scope), so EVERY zone-scoping decision for these effects
                 is the client's.  This one was missing: a death in Frost Ridge
                 painted a 20-particle burst and a 'KO' popup at those raw
                 world coordinates onto whatever map you were standing on. */
              if (!_peerInZone(S, payload.id)) break;
              var deadOther = S.others && S.others[payload.id];
              if (deadOther) {
                deadOther._isDead = true;
                deadOther._deathTs = Date.now();
              }
              var dthX = payload.x || 0, dthY = payload.y || 0;
              for (var dpx = 0; dpx < 20; dpx++) {
                var dpAx = dpx / 20 * Math.PI * 2;
                S.hitParticles.push({
                  x: dthX, y: dthY,
                  vx: Math.cos(dpAx) * (2 + Math.random() * 4),
                  vy: Math.sin(dpAx) * (2 + Math.random() * 4) - 1,
                  life: 1.0,
                  color: ['#ff5e6c','#cc2233','#ff8888'][Math.floor(Math.random()*3)],
                  size: 2 + Math.random() * 2
                });
              }
              pushDmgPopup(S, dthX, dthY - 40, 'KO', '#ff5e6c', { ttl: 2.0 });
              /* v2.3.3343: their death is heard -- the blow and the bones, at
                 their share by distance (it was silent; a clone's knockout
                 comes this way too) */
              try { var _dthK = peerShare(S, dthX, dthY); if (_dthK > 0) BT_AUDIO.playerDeath(_dthK); } catch (e) { /* sound only */ }
              break;
            }
          case 'player_respawned':
            {
              /* Remote player respawned — clear the death visual.  We
                 also tolerate the tick-arrival ordering case where the
                 remote's move msg (with the new town position) arrives
                 first; the renderer simply reads _isDead each frame, so
                 clearing it here is sufficient. */
              if (payload.id === S.myId) break;
              var resOther = S.others && S.others[payload.id];
              if (resOther) {
                resOther._isDead = false;
                resOther._deathTs = 0;
              }
              break;
            }
          /* mkt_order removed — marketplace uses server API now */
          case 'clan_invite':
            {
              /* v2.3.1125: incoming invites used to have NO handler --
                 joining a clan was impossible.  Park the invite; the
                 Clan panel's no-clan view renders the accept button
                 (sends clan_join_accept, validated server-side). */
              if (payload.target === S.myId && !S._clanData) {
                S._pendingClanInvite = {
                  inviter: payload.from,
                  fromName: payload.fromName || 'Someone',
                  clanName: payload.clanName || '',
                  clanTag: payload.clanTag || '?',
                  ts: Date.now()
                };
                /* v2.3.3066: "(open Clans)" pointed at a panel nothing in play
                   opened, so no invite could be taken up; the invite now raises
                   its own card (ui/panels/ClanInviteCard.jsx, BroTown's sync). */
                pushDmgPopup(S, S.player.x, S.player.y - 40, '[' + S._pendingClanInvite.clanTag + '] clan invite!', '#a78bfa');
                cue('notify');   /* v2.3.3462: the owner's notification chime (a beep()) */
              }
              break;
            }
          case 'clan_state':
            {
              /* v2.3.1125: the server's clan registry echo -- cache it
                 where the panel reads (S._clanData) and where the boot
                 path caches (bt_clan).  null = not in a clan. */
              S._clanData = payload.clan || null;
              try {
                if (payload.clan) localStorage.setItem('bt_clan', JSON.stringify(payload.clan));
                else localStorage.removeItem('bt_clan');
              } catch (e) {}
              /* v2.3.1611: ...and into REACT state, which is what the UI
                 actually renders from.  Every clan surface reads the
                 `clanData` prop, and setClanData was called from exactly two
                 places: the mount-time bt_clan restore, and ClanPanel's
                 LEGACY local-mint create path.  Against a real (caps.clans)
                 worker the create path returns early after sending
                 clan_create, so this echo was the only thing that could
                 update the UI — and it didn't.  Founding a clan therefore
                 charged the 500g, created the clan server-side, and left the
                 screen insisting you had no clan: the panel still offered
                 "Create Clan (500g)", and the inspect card's
                 "Invite to [TAG]" button — gated on clanData — never
                 appeared, so a founder could not invite anyone.  Only a page
                 reload (which reads bt_clan) fixed it.  The same echo lands a
                 JOIN, so an accepted invite was equally invisible.
                 Found by the headless clan scenario (tools/qa/mp): the clan
                 existed in S._clanData with the fee debited, while the UI
                 offered no way to act on it. */
              if (setClanData) setClanData(payload.clan || null);
              break;
            }
          case 'clan_error':
            {
              if (payload && payload.text) pushDmgPopup(S, S.player.x, S.player.y - 30, payload.text, '#ff5e6c');
              break;
            }
          case 'clan_war_declare':
            {
              /* Another clan declared war — check if we're the target */
              var war = payload.war;
              if (!war || !S._clanData) break;
              if (war.defender.tag === S._clanData.tag) {
                var _ZONES$war$zone;
                /* We're being challenged! */
                S._activeClanWar = war;
                war.defender.members.push(S.myId);
                pushDmgPopup(S, S.player.x, S.player.y - 40, '[' + war.challenger.tag + '] declared WAR!', '#ff5e6c');
                pushDmgPopup(S, S.player.x, S.player.y - 25, 'Battle zone: ' + (((_ZONES$war$zone = ZONES[war.zone]) === null || _ZONES$war$zone === void 0 ? void 0 : _ZONES$war$zone.name) || war.zone), 'rgba(255,255,255,.5)');
                cue('allianceWar');   /* v2.3.3462: a war declared on you, on the owner's war horn (a beep(), silent) */
                S.screenShake = 6;
              } else if (war.challenger.tag === S._clanData.tag) {
                /* We're in the challenger clan — join the war */
                if (!S._activeClanWar) S._activeClanWar = war;
                S._activeClanWar.challenger.members.push(S.myId);
              }
              break;
            }
          case 'clan_war_kill':
            {
              /* A kill happened in the war zone */
              if (!S._activeClanWar) break;
              var _war = S._activeClanWar;
              if (payload.warId !== _war.id) break;
              _war.killLog.push(payload.kill);
              if (payload.scoreSide === 'challenger') _war.challenger.score += payload.kill.points;else if (payload.scoreSide === 'defender') _war.defender.score += payload.kill.points;
              pushDmgPopup(S, S.player.x, S.player.y - 50, payload.kill.killer + ' -> ' + payload.kill.victim, 'rgba(255,255,255,.4)');
              break;
            }
          case 'clan_war_end':
            {
              if (!S._activeClanWar || payload.warId !== S._activeClanWar.id) break;
              S._activeClanWar.status = 'ended';
              S._activeClanWar.winner = payload.winner;
              var isWinner = S._clanData && payload.winner === S._clanData.tag;
              var reward = isWinner ? CLAN_WAR_REWARDS.winner : CLAN_WAR_REWARDS.loser;
              /* v2.3.1125: clan-capable workers pay war rewards
                 server-side via the mail/escrow plumbing (gold arrives
                 through inbox_delivered + the player_state echo).
                 v2.3.4912: the page's own mint for a worker without
                 caps.clans is gone: gold and points are the worker's. */
              pushDmgPopup(S, S.player.x, S.player.y - 50, isWinner ? 'WAR WON!' : 'War lost...', isWinner ? '#f5c542' : '#ff5e6c');
              /* v2.3.3180: the worker pays only the members who fought (made
                 or took a war kill) and are still in the clan, and names them
                 in `paid`; a worker from before it sends no list and paid
                 every member */
              if (!Array.isArray(payload.paid) || payload.paid.indexOf(S.myId) >= 0) {
                pushDmgPopup(S, S.player.x, S.player.y - 35, '+' + reward.gold + 'G +' + reward.ap + 'AP', '#f5c542');
              } else {
                pushDmgPopup(S, S.player.x, S.player.y - 35, 'No pay: only those who fought are paid', '#8D9B98');
              }
              if (isWinner) BT_AUDIO.levelUp();else BT_AUDIO.beep(150, 0.1, 0.15, 'triangle');
              setTimeout(function () {
                S._activeClanWar = null;
              }, 10000); /* clear after 10s */
              break;
            }
          case 'arena_bet':
            /* v2.3.1176: relayed spectator bets are deliberately
               IGNORED.  History: this switch carried TWO 'arena_bet'
               cases; the first (dead code -- it keyed on bettorId,
               which only one of the send sites carries, and fed an
               unread S._remoteBets array) shadowed this one, so no
               remote bet ever reached the UI.  Un-shadowing the old
               setArenaBets handler here was tried and is UNSAFE: the
               arenaBets consumers in PartyPanel predate remote
               delivery -- the Active Bets renderer crashes on
               bettorId-shaped bets (b.playerId.slice of undefined),
               'Your Bets' filters by tournament only (others' bets
               would render as yours), the sender's own server echo
               isn't filtered (double-count), and on legacy workers
               (!caps.sponsor) the local pot-split mint would count
               forged remote amounts straight into S.rpg.coins.  Real
               stakes settle server-side via arena_sponsor
               (docs/specs/sponsorship.md); a spectator stake board
               needs a server-owned validated feed (handoff item A).
               Until then this relay is display-noise: drop it. */
            break;
          case 'stunned':
            {
              if (payload.target === S.myId) S._stunEnd = Date.now() + (payload.duration || 2000);
              break;
            }
          case 'trade_offer':
            {
              if (payload.target === S.myId) setIncomingTrade({
                from: payload.from,
                fromName: payload.fromName,
                offer: payload.offer,
                ts: Date.now()
              });
              break;
            }
          case 'trade_accept':
            {
              if (payload.target === S.myId) {
                var _R = S.rpg;
                if (!_R) break;
                /* v2.3.1119: this is the SENDER hearing their offer was
                   accepted.  The old mint below was the other half of
                   the trade duplication engine -- the GIVER credited
                   themselves the goods they just gave away (it also
                   read a shape that trade offers never had, offer.coins
                   / offer.items vs the real {itemKey: qty, _gold}).
                   Settlement-aware workers annotate the relay with
                   settled:true and have already debited us server-side.
                   v2.3.4915: the legacy mint (an unsettled accept, which
                   any phone's relay could also send) is gone: the goods
                   and the gold are the worker's (CLAUDE.md §5). */
                pushDmgPopup(S, S.player.x, S.player.y - 40, 'Trade complete!', '#3dd497');
                BT_AUDIO.collect();
                setRpgState(_objectSpread({}, _R));
              }
              break;
            }
          case 'trade_reject':
            {
              if (payload.target === S.myId) {
                pushDmgPopup(S, S.player.x, S.player.y - 30, payload.reason === 'paused' ? 'Saving is paused for a moment, try again.' : 'Trade declined', '#ff5e6c');   /* v2.3.5090: + the worker's code `paused` (server valuepause.js PAUSE.WORDS, the owner's words) */
                cue('denied');   /* v2.3.3462 */
              }
              break;
            }
          case 'pvp_hit':
            {
              var _R2$armor, _R2$_shieldBonus;
              /* v2.3.3133: a hit to or from me is a fight with a player, for
                 the one-bite rule (fightFood.js) -- stamped off the same event
                 the worker stamps its own copy beside. */
              /* v2.3.3268: ...and WITH WHOM: the fight with them is on for a
                 minute past each blow, either way (sparTargets.js
                 notePvpBlow) -- the shield's button stays up for every
                 weapon, and a player you chose to attack stays chosen */
              notePvpBlow(S, payload);
              /* v2.3.3530: a blow on you while you fight a player you chose:
                 its striker joins that fight with no window of their own --
                 the owner's "If the 2nd, 3rd, etc people already approved
                 "attack" at you you can immediately hit back at each of them"
                 (nmlAsk.js nmlJoinFight; nothing without a fight you chose) */
              if (payload.target === S.myId && payload.attacker != null) {
                try { nmlJoinFight(S, payload.attacker); } catch (_nj) { /* the next blow tries again */ }
              }
              if (notePvpHit(S, payload) && typeof window !== 'undefined') {
                /* QA probe (mp-fightfood): the last hits to or from me, with
                   the worker's resolved dmgBase -- the brew it put on. */
                var _ffq = window.__btFightFood || (window.__btFightFood = { hits: [] });
                _ffq.hits.push({ attacker: payload.attacker, target: payload.target, dmgBase: payload.dmgBase,
                  dmgTaken: payload.dmgTaken, blocked: !!payload.blocked, at: Date.now(),   /* v2.3.3260: + blocked (mp-pvpshield) */
                  dodged: !!payload.dodged, ability: payload.ability || null, st: payload.st || null, stMs: payload.stMs || null });   /* v2.3.3262: + the lunge and its daze (mp-pvplunge) */
                if (_ffq.hits.length > 60) _ffq.hits.shift();
              }
              // §16.12 — Server-authoritative PvP hit (lag-compensated)
              // Server already decided this is a hit. Defender applies own defense calc.
              /* v2.3.1917: stamp the target's authoritative HP onto the peer
                 record FIRST, before any of the my-target / my-hit branching
                 below, so the health bar is fed on every hit no matter who is
                 watching.  Spectators included — a duel is something a room
                 gathers to watch.  `hp` is absent on an old worker, in which
                 case nothing is written and the bar simply never arms
                 (deploy-order safe: no bar beats a wrong bar). */
              if (payload.hp !== undefined && S.others && S.others[payload.target]) {
                var _pvB = S.others[payload.target];
                _pvB.rpgHp = payload.hp;
                if (payload.maxHp) _pvB.rpgMaxHp = payload.maxHp;
                _pvB._hpSeenAt = Date.now();
              }
              /* v2.3.3262: a sword's opening lunge at a player that landed
                 (server pvplunge.js) carries `st: 'daze'` and `stMs` -- the
                 fields a rock monster's hit carries.  v2.3.3264: every status a
                 player's blow carries (the daze among them, server
                 pvpextras.js) is carried out and drawn by the branches below,
                 by the same code -- on you (applyElemHit, its sound), on the
                 one you hit, and on a player an onlooker in their zone sees. */
              if (payload.target !== S.myId) {
                // Not targeted at us — if we're the attacker, show hit confirmation
                if (payload.attacker === S.myId) {
                  /* ═══ v2.3.2423: REMEMBER THAT THE SERVER RESOLVED THIS ═══
                     Owner, a THIRD time: "Sometimes during duels it just says
                     'hit' instead of the damage HP amount."

                     SOMETIMES was the whole clue.  v2.3.1612 suppressed the
                     legacy amber popup on a flag -- `srv` -- that the OTHER
                     PLAYER sets, in their pvp_hit handler, on the
                     pvp_confirmed they send back.  So this screen was correct
                     only when the person being fought was running a client new
                     enough to send it: an opponent on a tab opened before
                     v2.3.1612, or anyone mid-deploy, sends the same bookkeeping
                     message without the flag and the word comes back -- on the
                     ATTACKER's screen, for a reason that has nothing to do with
                     the attacker and that they cannot do anything about.  That
                     is exactly "sometimes", and it is why two fixes did not
                     hold: both trusted the peer.

                     The attacker does not need to be told.  Receiving this
                     event at all IS the fact -- pvp_hit is server-emitted
                     (PRIVILEGED_EVENTS, server/src/index.js) and carries the
                     resolved number this branch is about to draw.  So stamp it
                     here and let pvp_confirmed read our own memory instead of
                     the peer's word.

                     STAMPED BEFORE THE OUTCOME BRANCHES ON PURPOSE: a dodge or
                     a block is just as resolved as a damaging hit, and the
                     legacy "Hit! -N" is just as wrong on top of "Dodged".

                     A Map, not a plain object: the key is a player id off the
                     wire, and CLAUDE.md rule 4 is the standing scar -- a plain
                     {} silently no-ops on '__proto__' (three incidents in one
                     day, v2.3.1175/1185/1192). */
                  if (!(S._pvpSrvHits instanceof Map)) S._pvpSrvHits = new Map();
                  S._pvpSrvHits.set(String(payload.target), Date.now());
                  /* Bounded: one entry per opponent fought, pruned when it
                     grows past a crowd.  Nothing here is load-bearing after
                     PVP_SRV_HIT_MS, so dropping stale rows can only restore
                     the legacy popup for a worker that is not sending pvp_hit
                     anyway -- which is the behaviour it is there for. */
                  if (S._pvpSrvHits.size > 32) {
                    var _pvpCut = Date.now() - PVP_SRV_HIT_MS;
                    S._pvpSrvHits.forEach(function (t, k) { if (t < _pvpCut) S._pvpSrvHits.delete(k); });
                  }
                  /* v2.3.1605 (owner: "all it says is hit when I hit the other
                     player ... needs to actually show HP damage numbers").
                     This used to float the literal word "Hit!" over the
                     ATTACKER'S OWN HEAD — the wrong text in the wrong place.
                     The server has always sent the resolved dmgTaken on this
                     payload (combat.js builds it); nothing read it on the
                     attacker's side.  Now the real number floats over the
                     TARGET, matching how PvE damage reads, with crit and the
                     block/dodge outcomes distinguished. */
                  var _pvTgt = S.others && S.others[payload.target];
                  var _pvX = _pvTgt ? (_pvTgt.x != null ? _pvTgt.x : _pvTgt.renderX) : S.player.x + 20;
                  var _pvY = (_pvTgt ? (_pvTgt.y != null ? _pvTgt.y : _pvTgt.renderY) : S.player.y) - 30;
                  /* v2.3.3343: what became of your blow is heard as well as
                     read -- you heard the flesh hit when it landed, before the
                     worker said they blocked or dodged it (SOUND-GAPS "Also
                     wrong"): their shield's clang, softer, or the miss's rush
                     of air; and a crit has the grand slam's ring. */
                  if (payload.dodged) {
                    pushDmgPopup(S, _pvX, _pvY, 'Dodged', '#9ca3af');
                    cue('dodged', 0.6);
                  } else if (payload.blocked) {
                    pushDmgPopup(S, _pvX, _pvY, 'Blocked', '#607D8B');
                    if (!payload.parried) cue('shieldBlock', 0.55);   /* a parry is the parry event's (the stagger's sound) */
                  } else if (typeof payload.dmgTaken === 'number' && payload.dmgTaken > 0) {
                    if (payload.isCrit && !payload.collision && !tickKind(payload) && !mcLightHit(payload.pw)) cue('crit');   /* v2.3.4520: not a light free swing's */
                    /* ═══ v2.3.3263: YOUR HIT ON A PLAYER READS AS YOUR HIT ON A MONSTER ═══
                       Owner: "the numbers for damage between PVP and PVE can be
                       exactly the same for each combat skill type ... Everything
                       is 1 version".  The worker rolls one hit for both
                       (combat.js _rollHit); it is drawn one way too -- the
                       monster_hit branch's own number (toDisplayHitDamage: the
                       change in the bar, the roll itself on a kill), its amber
                       and crit colours, its weapon mark (the worker now names
                       the `slot`) and the special's flourish, over the target's
                       band as monsterPopupY puts it over a monster's.  It was
                       red with a '!' -- the colours of a hit TAKEN -- so one
                       swing read as two different things.  A hit that took
                       nothing (the arrival grace) says nothing, as on you. */
                    /* ═══ v2.3.3264: ...AND WHAT ELSE IT DID, AS ON A MONSTER ═══
                       Owner: "Yes the monster only extras should work on
                       players too" (server pvpextras.js): your gem's status
                       ticking on them reads in its element's colour with its
                       icon, a collision with its name, a splash, a blast or
                       the burst in the monster_hit branch's colours
                       (pvpDealtColor). A plain blow uses the weapon icon. */
                    var _pvDtk = tickKind(payload);
                    var _pvDlk = (_pvDtk || payload.collision) && hitElementLook(payload);
                    var _pvDcn = payload.collision ? collisionNameOf(payload.collision) : null;
                    pushDmgPopup(S, _pvX, _pvTgt ? peerPopupY(_pvTgt) : _pvY,
                      '-' + takenFigure(payload, payload.dmgTaken) + (_pvDcn ? ' ' + _pvDcn : ''),
                      pvpDealtColor(payload),
                      _pvDtk || payload.collision
                        ? { iconKey: _pvDlk ? _pvDlk.icon : undefined }
                        : { crit: !!payload.isCrit, iconKey: dmgIconForSlot(S, payload, true),
                          special: !payload.ability && !!S._ownSpecialRecent, pw: payload.pw /* v2.3.4520 */ });
                  }
                  /* Flash the opponent so a hit reads even off-centre, the same
                     feedback a monster gets -- not for a tick (a burn on them
                     is not a blow; it has its own look). */
                  if (_pvTgt && !_pvTgt._isDead && !tickKind(payload)) _pvTgt._hitFlash = Date.now();
                  /* v2.3.3264: the status your blow put on them, drawn on them
                     (their movement is their own page's) */
                  if (_pvTgt && !_pvTgt._isDead) applyElemHit(S, payload, Date.now(), _pvTgt);
                } else {
                  /* ═══ v2.3.3263: AN ONLOOKER SEES IT AS A MONSTER'S HIT ON THEM ═══
                     One version (above): a player hit by a player reads, to
                     everyone watching, the way a player hit by a monster does
                     (the monster_attack peer branch) -- the flash, the blood,
                     and their number in the taken red over their head.  It
                     drew nothing at all.  pvp_hit goes to the whole room --
                     every zone, a duel in the arena too -- so only a fight in
                     OUR zone (_peerInZone, the gate every relayed effect here
                     has) within PVP_ONLOOK_R, the reach a monster's hit on
                     them has (server eventplace.js EVENT_PLACE.R), is drawn:
                     without the zone, two players fighting elsewhere bled and
                     took numbers over our own ground (mp-pvpnumbers 5). */
                  var _pvOn = _peerInZone(S, payload.target) ? S.others[payload.target] : null;
                  if (_pvOn && !_pvOn._isDead && S.player) {
                    var _pvOx = _pvOn.x != null ? _pvOn.x : _pvOn.renderX;
                    var _pvOy = _pvOn.y != null ? _pvOn.y : _pvOn.renderY;
                    var _pvOdx = (_pvOx || 0) - S.player.x, _pvOdy = (_pvOy || 0) - S.player.y;
                    if (_pvOdx * _pvOdx + _pvOdy * _pvOdy <= PVP_ONLOOK_R * PVP_ONLOOK_R) {
                      /* v2.3.3264: a player's gem on them -- its status drawn on
                         them and its icon on the number, as a monster's
                         element on them is; a tick is no blow, so no flinch
                         and no blood (the monster_attack peer branch's rule) */
                      var _pvOtk = tickKind(payload);
                      var _pvOlk = hitElementLook(payload);
                      if (!_pvOtk) _pvOn._hitFlash = Date.now();
                      applyElemHit(S, payload, Date.now(), _pvOn);
                      var _pvOd = typeof payload.dmgTaken === 'number' ? payload.dmgTaken : 0;
                      if (_pvOd > 0 && !payload.blocked && !payload.dodged) {
                        var _pvOa = S.others && S.others[payload.attacker];
                        if (!_pvOtk) {
                          queueBlood(S, _pvOn.renderX != null ? _pvOn.renderX : (_pvOx || 0), _pvOn.renderY != null ? _pvOn.renderY : (_pvOy || 0),
                            _pvOa ? _pvOa.x : null, _pvOa ? _pvOa.y : null, _pvOd / Math.max(1, _pvOn.rpgMaxHp || 100));
                        }
                        pushDmgPopup(S, _pvOx || 0, peerPopupY(_pvOn), '-' + takenFigure(payload, _pvOd), '#ff5e6c', _pvOlk ? { iconKey: _pvOlk.icon, taken: true } : { taken: true });
                      }
                      /* v2.3.3343: ...and heard as a monster's blow on them is
                         (the monster_attack peer branch): a flesh hit, their
                         shield's clang, or the miss's rush, by distance */
                      if (!_pvOtk) {
                        if (payload.blocked) { if (!payload.parried) cuePeer(S, 'shieldBlock', _pvOx || 0, _pvOy || 0); }
                        else if (payload.dodged && !(_pvOd > 0)) cuePeer(S, 'dodged', _pvOx || 0, _pvOy || 0);
                        else if (_pvOd > 0) { var _pvOk = peerShare(S, _pvOx || 0, _pvOy || 0); if (_pvOk > 0) { try { BT_AUDIO.materialHit('flesh', { vol: 0.55 * _pvOk }); } catch (e) { /* sound only */ } } }
                      }
                    }
                  }
                }
                break;
              }
              var _R2 = S.rpg;
              if (!_R2) break;
              var pDef = _R2.endurance * 0.5 + (((_R2$armor = _R2.armor) === null || _R2$armor === void 0 ? void 0 : _R2$armor.tierMult) || 1) * 3 + (((_R2$_shieldBonus = _R2._shieldBonus) === null || _R2$_shieldBonus === void 0 ? void 0 : _R2$_shieldBonus.blockFlat) || 0);
              var rawDmg = payload.dmgBase || 10;
              var dmgTaken = Math.max(1, rawDmg - pDef * 0.3);
              // §16.12 — Server already resolved block via historical state
              if (payload.blocked) dmgTaken = Math.ceil(dmgTaken * 0.25);
              /* v2.3.2248: a blocked duel hit no longer lowers the shield --
                 same rule as the monster branch above, same one-line reason.
                 A duel is where a shield that survives its first block matters
                 most, so the two branches must not drift apart. */
              S.lastDamageTaken = Date.now();   /* v2.3.2242 (post-review): a duel hit is combat too */
              noteShieldThreat(S, payload);      /* v2.3.3260: a guard raised now faces whoever threw it (shieldToggle.js) */
              /* ═══ v2.3.3264: WHAT A PLAYER'S BLOW DOES TO YOU BESIDES ═══
                 Owner: "Yes the monster only extras should work on players
                 too".  The worker (server pvpextras.js) puts the attacker's
                 gem on you in monster_attack's own words -- a burn, a hold, a
                 daze, a soak, a crackle, and a slow, a fracture or thorns that
                 no monster gives -- and a blow's knockback (a bash's, a
                 whirlwind's pull) as `kb`.  Carried out HERE, before the
                 number is drawn, for the reason the monster branch gives: the
                 drawing decides what you see, not whether it happened.  A
                 status's tick (a burn, a root, a thorn's prick when you swing)
                 is no blow: no flinch, no shake, no clang, the tick's own sound
                 and sparks (tickKind). */
              var _pvNow = Date.now();
              var _pvSt = applyElemHit(S, payload, _pvNow);
              if (_pvSt) { try { BT_AUDIO.elemHit(_pvSt); } catch (e) { /* sound only */ } }
              if (_pvSt && payload.wd > 0) { try { noteWard(S, payload); } catch (e) { /* words only */ } }
              var _pvShoved = applyHitShove(S, payload, _pvNow);
              var _pvTk = tickKind(payload);
              var _pvLk = hitElementLook(payload);
              if (window.__btProbe && (payload.ability || _pvSt || payload.kb)) {   /* QA (mp-pvpextras), armed by the harness only */
                try {
                  var _pxLog = window.__btPvpExtras || (window.__btPvpExtras = []);
                  _pxLog.push({ attacker: payload.attacker, ability: payload.ability || null, st: _pvSt, stMs: payload.stMs || null,
                    kb: payload.kb || null, elem: payload.elem || null, mult: payload.mult || null, stacks: payload.stacks || null,
                    collision: payload.collision || null, dmgTaken: payload.dmgTaken, blocked: !!payload.blocked, at: _pvNow,
                    shoved: !!_pvShoved });
                  if (_pxLog.length > 80) _pxLog.splice(0, _pxLog.length - 80);
                } catch (e) { /* a probe never breaks the game */ }
              }
              if (payload.isCrit) dmgTaken = Math.ceil(dmgTaken * 1.5);
              /* Prefer the server's resolved dmgTaken when present
                 (worker now applies HP damage and the value rides on
                 the payload).  Falls back to local recompute if a peer
                 hasn't deployed the new worker yet. */
              if (typeof payload.dmgTaken === 'number') dmgTaken = payload.dmgTaken;
              /* Worker authoritative HP store: don't mutate R2.hp here.
                 The player_state event that follows pvp_hit carries the
                 new authoritative value.  Death is driven by the server's
                 player_died event. */
              if (window.__dmgLog) try { console.log('[dmg] net-pvp_hit', { amt: Math.ceil(dmgTaken), attacker: payload.attacker, blocked: payload.blocked }); } catch (e) {}
              /* ═══ v2.3.3263: A PLAYER'S HIT ON YOU READS AS A MONSTER'S ═══
                 One version (the attacker's branch above): the monster_attack
                 branch's own words for the same three outcomes -- "Dodged", a
                 block's "Blocked!" and the ⚡ it cost (the worker now sends
                 `staminaDrain`, as monster_attack does) and the block counted
                 for the "block 10 hits" quest, or the number with the heart --
                 over your head.  It printed a grey "-0" and "BLOCKED" for a
                 block and a number with no heart for a hit. */
              if (payload.dodged && !(Math.ceil(dmgTaken) > 0)) {
                pushDmgPopup(S, S.player.x, heroPopupY(S), 'Dodged', '#9ca3af', { taken: true });
              } else if (payload.blocked) {
                if (!_R2._questFlags) _R2._questFlags = {};
                _R2._questFlags.blocksLanded = (_R2._questFlags.blocksLanded || 0) + 1;
                pushDmgPopup(S, S.player.x, heroPopupY(S), 'Blocked!', '#60a5fa');
                if (typeof payload.staminaDrain === 'number' && payload.staminaDrain > 0) {
                  pushDmgPopup(S, S.player.x + 18, S.player.y - 4, '-' + payload.staminaDrain + '⚡', '#facc15', { ts: Date.now() + 1 });
                }
              } else if (Math.ceil(dmgTaken) > 0) {
                pushDmgPopup(S, S.player.x, heroPopupY(S), '-' + takenFigure(payload, dmgTaken), '#ff5e6c', { iconKey: _pvLk ? _pvLk.icon : 'heart', taken: true });   /* v2.3.2520: display scale; v2.3.3026: over your head (heroPopupY); v2.3.3263: the change in your bar (takenFigure); v2.3.3264: a player's gem's icon in the heart's place, as a monster's element's */
              }
              /* v2.3.1137: Second Wind fires in PvP too (see server
                 _applyDamage); mirror the green heal popup here. */
              /* v2.3.1314: Last Stand — the killing blow left us at 1 HP. */
              if (payload.lastStand) {
                pushDmgPopup(S, S.player.x, S.player.y - 52, 'LAST STAND!', '#D8AA58', { ts: Date.now() + 3 });
              }
              if (payload.secondWind > 0) {
                pushDmgPopup(S, S.player.x + 16, S.player.y - 38, '+' + payload.secondWind + ' Second Wind', '#4ade80', { ts: Date.now() + 2 });
              }
              /* (v2.3.3263: the block's own popup is "Blocked!" above, as a monster's) */
              /* v2.3.3264: a tick's sparks are its element's (the monster
                 branch's colours), a thorn's the leaf's */
              var _pvTcols = _pvTk === 'poison' ? ['#b6f05a', '#6fbf3a'] : _pvTk === 'thorn' ? ['#8be36a', '#c9e38a'] : ['#ffd27a', '#ff9a3c'];
              for (var hp2 = 0; hp2 < (_pvTk ? 4 : 6); hp2++) S.hitParticles.push({
                x: S.player.x,
                y: S.player.y,
                vx: (Math.random() - .5) * (_pvTk ? 3 : 4),
                vy: -1 - Math.random() * 2,
                life: _pvTk ? 0.6 : 0.8,
                color: _pvTk ? _pvTcols[hp2 & 1] : '#ff5e6c',
                size: 2
              });
              if (_pvTk) {
                /* v2.3.3264: the tick's own sound, not the clang of a blow */
                try { BT_AUDIO.elemHit(_pvTk + 'Tick'); } catch (e) { /* sound only */ }
              } else {
                S.screenShake = payload.blocked ? 2 : 4;
                /* v2.3.1605: real hit sound, not the beep() that has been a no-op
                   since v2.3.1103 — the same dead call the monster hit carried
                   until v2.3.1598.  Being hit by a PLAYER was silent for the same
                   reason and is fixed the same way.
                   v2.3.3343: ...but a blow you BLOCKED is your shield's clang
                   and one you DODGED a rush of air: both played the armour
                   clang of a hit (SOUND-GAPS "Also wrong"). */
                if (payload.blocked) { if (!payload.parried) cue('shieldBlock'); }   /* a parry is its own event's sound */
                else if (payload.dodged && !(Math.ceil(dmgTaken) > 0)) cue('dodged');
                else {
                  try { BT_AUDIO.monsterHitHero(isWearingArmor(), { vol: 0.85 }); } catch (e) {}
                  hurtGrunt(S, dmgTaken);   /* v2.3.3462: and you grunt, as a monster's blow (game/ownSounds.js) */
                }
              }
              /* Predict "Killed by X" popup from the (server-resolved
                 or locally-computed) dmgTaken vs current local hp.  HP
                 doesn't mutate locally in MP anymore, so checking
                 _R2.hp <= 0 directly would never fire.  The server-side
                 player_died event drives the death animation; this
                 attribution popup is best-effort. */
              /* v2.3.1306: prefer the server's authoritative died flag —
                 the local-hp prediction reads STALE hp when several
                 pvp_hits land before one player_state flush (staff heavy
                 = 3 bolts/cast), under-counting real kills and minting
                 phantom ones when Second Wind saved the target. */
              var _wouldDiePvp = typeof payload.died === 'boolean'
                ? payload.died
                : (_R2.hp - Math.ceil(dmgTaken)) <= 0;
              if (_wouldDiePvp) {
                pushDmgPopup(S, S.player.x, S.player.y - 45, 'Killed by ' + (payload.attackerName || '???'), '#ff5e6c');
                BT_AUDIO.deathBoom();
              }
              // Send pvp_confirmed back for kill tracking, clan wars, arena
              /* v2.3.3264: not for a tick that did not kill -- a burn on you
                 ticks eight times; the bookkeeping is the kill's, and the
                 attacker's own screen already knows the hit was the worker's
                 (_pvpSrvHits) */
              if (S.channel && !(_pvTk && !_wouldDiePvp)) act('pvp_confirmed', {   /* v2.3.5189: through the action door (actions.js) */
                target: payload.attacker,
                from: S.myId,
                dmg: dmgTaken,
                isCrit: payload.isCrit,
                died: _wouldDiePvp,
                name: S.myName,
                blocked: payload.blocked,
                /* v2.3.1612: "this one came from the SERVER's pvp_hit".  The
                   attacker uses it to skip the legacy hit popup, which would
                   otherwise double up on the real damage number — see the
                   pvp_confirmed handler below.  Old clients ignore the
                   field; old workers never produce a pvp_hit for us to set
                   it on, so both deploy orders keep working (rule 19). */
                srv: true
              });
              setRpgState(_objectSpread({}, _R2));
              break;
            }
          case 'player_attack':
            {
              var _S$_activeDuel, _ZONES$S$currentZone, _ZONES$S$currentZone2, _R3$armor, _R3$_shieldBonus;
              if (payload.target !== S.myId) break;
              var _R3 = S.rpg;
              if (!_R3) break;
              var isInDuel = ((_S$_activeDuel = S._activeDuel) === null || _S$_activeDuel === void 0 ? void 0 : _S$_activeDuel.partnerId) === payload.id;
              var isLawless = (_ZONES$S$currentZone = ZONES[S.currentZone]) === null || _ZONES$S$currentZone === void 0 ? void 0 : _ZONES$S$currentZone.lawless;
              if (!isInDuel && !isLawless && (_ZONES$S$currentZone2 = ZONES[S.currentZone]) !== null && _ZONES$S$currentZone2 !== void 0 && _ZONES$S$currentZone2.safe) {
                pushDmgPopup(S, S.player.x, S.player.y - 30, 'Safe zone!', '#3dd497');
                break;
              }
              var _pDef = _R3.endurance * 0.5 + (((_R3$armor = _R3.armor) === null || _R3$armor === void 0 ? void 0 : _R3$armor.tierMult) || 1) * 3 + (((_R3$_shieldBonus = _R3._shieldBonus) === null || _R3$_shieldBonus === void 0 ? void 0 : _R3$_shieldBonus.blockFlat) || 0);
              var _rawDmg = payload.dmg || 10;
              var _dmgTaken = Math.max(1, _rawDmg - _pDef * 0.3);
              var isCrit = payload.isCrit;
              if (isCrit) _dmgTaken = Math.ceil(_dmgTaken * 1.5);
              /* Worker authoritative HP store: don't mutate R3.hp here.
                 The player_state event that follows player_attack carries
                 the new authoritative value.  Death is driven by the
                 server's player_died event. */
              if (window.__dmgLog) try { console.log('[dmg] net-player_attack', { amt: Math.ceil(_dmgTaken), attacker: payload.id, isCrit: isCrit }); } catch (e) {}
              pushDmgPopup(S, S.player.x, heroPopupY(S), '-' + toDisplayDamage(Math.ceil(_dmgTaken)), '#ff5e6c', { taken: true });   /* v2.3.2520: display scale; v2.3.3026: over your head (heroPopupY) */
              for (var _hp = 0; _hp < 6; _hp++) S.hitParticles.push({
                x: S.player.x,
                y: S.player.y,
                vx: (Math.random() - .5) * 4,
                vy: -1 - Math.random() * 2,
                life: 0.8,
                color: '#ff5e6c',
                size: 2
              });
              S.screenShake = 4;
              BT_AUDIO.beep(200, 0.1, 0.15, 'sawtooth');
              if (S.channel) act('stunned', {   /* v2.3.5189: through the action door (actions.js) */
                target: payload.id,
                duration: 2000
              });
              /* Predict "Killed by X" popup from predicted dmg vs current
                 local hp (worker-authoritative store means _R3.hp won't
                 reflect the hit until player_state arrives). */
              var _wouldDieAtk = (_R3.hp - Math.ceil(_dmgTaken)) <= 0;
              if (_wouldDieAtk) {
                pushDmgPopup(S, S.player.x, S.player.y - 45, 'Killed by ' + payload.name, '#ff5e6c');
                BT_AUDIO.deathBoom();
              }
              if (S.channel) act('pvp_confirmed', {   /* v2.3.5189: through the action door (actions.js) */
                target: payload.id,
                from: S.myId,
                dmg: _dmgTaken,
                isCrit: isCrit,
                died: _wouldDieAtk
              });
              setRpgState(_objectSpread({}, _R3));
              break;
            }
          case 'pvp_confirmed':
            {
              if (payload.target !== S.myId) break;
              /* v2.3.1612 (owner, again: "all it says is hit when I hit the
                 other player").  v2.3.1605 fixed the pvp_hit popup — the real
                 number now floats over the TARGET — but it never touched this
                 one, and this is the one the owner was looking at: bright
                 amber, over your OWN head, led by the literal word "Hit!".
                 Both fire on every single server-resolved hit, because the
                 defender answers pvp_hit with a pvp_confirmed for kill
                 tracking, and the attacker drew a second popup off that
                 bookkeeping message.  Caught by the headless duel scenario,
                 which read the attacker's popups and found "Hit! -4".
                 pvp_confirmed carries no damage information the attacker did
                 not already receive on pvp_hit, so on a server-resolved hit it
                 draws nothing and stays what it is: kill/clan-war/arena
                 bookkeeping.  Against a LEGACY worker that resolves no PvP
                 there is no pvp_hit, the defender sends no `srv`, and this
                 popup remains the attacker's only feedback — so it still
                 shows, exactly as before. */
              /* ═══ v2.3.2423: OUR OWN MEMORY DECIDES, NOT THE PEER'S FLAG ═══
                 `payload.srv` stays as the fast path and the deploy-order
                 handshake it was built to be (v2.3.1612), but it is no longer
                 the only way to know: an opponent who never sends it can no
                 longer put this word on our screen.  See the stamp in pvp_hit
                 above for why the peer was the wrong authority.

                 THE LEGACY POPUP IS STILL HERE, and still shows, for the case
                 it was kept for: against a worker that resolves no PvP there is
                 no pvp_hit, so nothing stamps `_pvpSrvHits`, nothing sets
                 `srv`, and this remains the attacker's only feedback -- exactly
                 as before, in both deploy orders (rule 19).  The suppression
                 got STRICTER, never wider: every path that drew nothing before
                 still draws nothing.

                 `from` is the defender -- the player we hit -- which is the
                 same id pvp_hit carried as `target`, so the two agree on the
                 key without either of them having to say so. */
              var _pvpSrvSeen = false;
              if (S._pvpSrvHits instanceof Map) {
                var _pvpWhen = S._pvpSrvHits.get(String(payload.from));
                if (_pvpWhen && Date.now() - _pvpWhen < PVP_SRV_HIT_MS) _pvpSrvSeen = true;
              }
              if (!payload.srv && !_pvpSrvSeen) {
                pushDmgPopup(S, S.player.x + 20, S.player.y - 20, 'Hit! -' + Math.ceil(payload.dmg), '#fbbf24');
              }
              if (payload.died) {
                pushDmgPopup(S, S.player.x, S.player.y - 50, 'KILL!', '#3dd497');
                cue('pvpKill');   /* v2.3.3343: was collect(), a beep() -- silent */
                if (!S.rpg._compStats) S.rpg._compStats = createDefaultCompStats();
                S.rpg._compStats.pvpKills++;
                /* §CW — Score clan war kill.  v2.3.1125: clan-capable
                   workers referee wars themselves (the server observes
                   its own pvp deaths and emits clan_war_kill) -- this
                   self-scoring block was half of the forgeable peer war
                   and runs only against legacy workers. */
                if (!(S._serverCaps && S._serverCaps.clans) && S._activeClanWar && S._activeClanWar.status === 'active' && S.currentZone === S._activeClanWar.zone) {
                  var _S$_clanData, _S$rpg4;
                  var _war2 = S._activeClanWar;
                  var isChallenger = ((_S$_clanData = S._clanData) === null || _S$_clanData === void 0 ? void 0 : _S$_clanData.tag) === _war2.challenger.tag;
                  var points = 1 + Math.floor((((_S$rpg4 = S.rpg) === null || _S$rpg4 === void 0 ? void 0 : _S$rpg4.level) || 1) / 20); /* higher level = more points */
                  var kill = {
                    killer: S.myName,
                    victim: payload.name || '???',
                    ts: Date.now(),
                    points: points
                  };
                  _war2.killLog.push(kill);
                  if (isChallenger) _war2.challenger.score += points;else _war2.defender.score += points;
                  if (S.channel) act('clan_war_kill', {   /* v2.3.5189: through the action door (actions.js) */
                    warId: _war2.id,
                    kill: kill,
                    scoreSide: isChallenger ? 'challenger' : 'defender'
                  });
                  pushDmgPopup(S, S.player.x, S.player.y - 65, '+' + points + ' war points!', '#ff5e6c');
                }
                /* §ARENA: v2.3.4911, the page's own arena result (a POST
                   naming its own winner, then crediting itself the win's
                   gold and points) for a worker without caps.arena is gone.
                   Every worker referees its own matches (v2.3.1126) and
                   pays through arena_match_result / arena_tournament_complete. */
              }
              break;
            }
          case 'arena_match_start':
            {
              /* v2.3.1126: the referee paired us -- server-observed
                 arena flow (spec: docs/specs/arena.md).  Damage works
                 via the duel consent pair; healing is server-gated. */
              pushDmgPopup(S, S.player.x, S.player.y - 50, '⚔️ ARENA R' + (payload.round || 1) + ': fight ' + (payload.opponentName || '???') + '!', '#f5c542');
              cue('arenaStart');   /* v2.3.3343: was a beep() -- silent */
              S.screenShake = 5;
              /* ═══ v2.3.3713: AN ARENA MATCH IS A DUEL ON THIS PHONE TOO ═══
                 The worker runs every match as a wager-0 duel (gladiator.js
                 _arenaTryActivate: the consent pair, the shot clock), but this
                 handler only showed the popup.  The phone's PvP gates key on
                 S._inDuel (monsterCombat's melee claim, projectiles' shot
                 target, peerShots, the abilities' safe-zone rule), and the
                 world's BroTown is safe ground, so a fighter's swings sent NO
                 attack at a player at all: every match could only end on its
                 3-minute clock, by the health tiebreak (found by mp-arena, the
                 first tournament played in the world).  Now the match puts the
                 phone in the duel as a duel's accept does (duel_accept above),
                 locked onto the opponent -- the block and Special buttons with
                 it (duelLock.js) -- and `arena` names the match, so duel_end
                 can leave the result to arena_match_result.  duel_end (the
                 worker sends it for every resolution: kill, forfeit, clock)
                 clears it all.  A lock that cannot take yet (the opponent not
                 drawn: far away) waits for a tap, which BroTown's tap handler
                 turns into the lock for a duel opponent. */
              if (payload.opponentId != null) {
                duelTo(S, {
                  opponent: payload.opponentId,
                  opponentName: payload.opponentName || '',
                  wager: 0,
                  startTime: Date.now(),
                  arena: payload.matchId || true,
                  round: payload.round || 1,
                  deadline: payload.deadline || 0
                }, 'start', { partnerId: payload.opponentId, startTs: Date.now(), arena: payload.matchId || true });   /* v2.3.5529: the duel's page door */
                lockOntoDuelOpponent(S, payload.opponentId);
              }
              break;
            }
          case 'arena_match_result':
            {
              if (payload.winner === S.myId) {
                pushDmgPopup(S, S.player.x, S.player.y - 60, 'Arena win! (' + (payload.how || 'kill') + ')', '#3dd497');
                cue('duelWin');   /* v2.3.3343: was collect(), a beep() -- silent */
              } else if (payload.loser === S.myId) {
                pushDmgPopup(S, S.player.x, S.player.y - 60, 'Eliminated from the arena', '#ff5e6c');
                cue('duelLose');   /* v2.3.3343 */
              }
              break;
            }
          case 'arena_tournament_complete':
            {
              /* v2.3.1210: the tournament is over -- clear the spectator
                 stake board so a stale board doesn't linger into the
                 gap before the next tournament. */
              S._arenaStakeBoard = [];
              var _champ = payload.champion || {};
              if (_champ.playerId === S.myId && S.rpg) {
                /* Gold arrives via _creditPlayer (player_state echo /
                   mail).  The title stays client-granted for now --
                   titles aren't server-owned yet (handoff backlog). */
                if (!S.rpg._titles) S.rpg._titles = [];
                if (!S.rpg._titles.includes('Gladiator')) S.rpg._titles.push('Gladiator');
                pushDmgPopup(S, S.player.x, S.player.y - 80, 'GLADIATOR CHAMPION!', '#f5c542');
                cue('champion');   /* v2.3.3343: levelUp() is beep()s only -- silent */
                S.screenShake = 10;
                setRpgState(_objectSpread({}, S.rpg));
              } else if (_champ.playerName) {
                pushDmgPopup(S, S.player.x, S.player.y - 50, '🏆 ' + _champ.playerName + ' is the Gladiator champion!', '#f5c542');
              }
              break;
            }
          case 'duel_request':
            {
              /* ═══ v2.3.3526: A BLOCKED PLAYER'S REQUESTS NEVER REACH YOU ═══
                 The owner, of the 2026-10-19 review's "should blocking a
                 player also stop their trade and duel requests?": "Go
                 recommended on everything".  Block (the player card's, and
                 the friends list's) was chat and emotes only (chat.js), so a
                 blocked player could still put a duel challenge, a trade
                 request or a party invite in front of you, over and over.
                 Now this phone drops each from anyone on its block list --
                 no card, no popup, no sound -- and the request runs out on
                 the sender's side as an unanswered one does (duel: their
                 card's own clock; trade: trade2.js's invite TTL; party:
                 PARTY.INVITE_TTL), so nothing tells them they are blocked.
                 The block list is this device's (bt_blocked), as it always
                 was; Mute is the one the worker keeps.
                 v2.3.4365: the check moved to the top of this switch, one
                 table for every social type (src/game/blockedAsks.js). */
              if (payload.target === S.myId) {
                setDuelRequest({
                  fromId: payload.from,
                  fromName: payload.fromName,
                  ts: Date.now()
                });
                cue('duelAsk');   /* v2.3.3434: a blade ringing out -- a challenge came in silently */
              }
              break;
            }
          case 'duel_accept':
            {
              /* v2.3.4361: this phone's OWN accept, echoed settled: the duel
                 the Accept tap showed at once is real (duelPending.js) */
              if (settleOwnAccept(S, payload)) break;
              if (payload.target === S.myId) {
                /* v2.3.1306: the CHALLENGER never got S._inDuel — only the
                   accepter sets it (DuelRequestPanel).  Both PvP attack
                   gates key on it (monsterCombat melee, projectiles
                   ranged/staff), so the challenging side only landed hits
                   while tap-locked: the owner's "only melee hurt" duel
                   report was half challenger-side gating.  Mirror the
                   accepter's shape; duel_end clears both fields already. */
                duelTo(S, {
                  opponent: payload.from,
                  opponentName: payload.fromName || '',
                  wager: payload.wager || 0,
                  startTime: Date.now()
                }, 'start', { partnerId: payload.from, startTs: Date.now() });   /* v2.3.5529: the duel's page door (its note beside it) */
                /* v2.3.2145: lock onto them, which is what a duel means -- and
                   is what puts the BLOCK BUTTON on screen at all
                   (LockOnActions returns null without a lock). See
                   src/game/duelLock.js. */
                lockOntoDuelOpponent(S, payload.from);
                pushDmgPopup(S, S.player.x, S.player.y - 40, 'DUEL STARTED!', '#fbbf24');
                cue('duelStart');   /* v2.3.3343: the challenger hears it begin (DuelRequestPanel plays the accepter's) */
              }
              break;
            }
          case 'duel_end':
            {
              /* v2.3.1121: server duel resolution (kill / death /
                 forfeit).  The pot (if any) was settled server-side --
                 winner's gold arrives via player_state echo or mail.
                 This just closes out the local duel state + tells the
                 participants how it ended. */
              if (payload.winner === S.myId || payload.loser === S.myId) {
                var _won = payload.winner === S.myId;
                /* v2.3.3713: an ARENA match's end is said by arena_match_result
                   ("Arena win!" / "Eliminated from the arena") and its sound;
                   the duel's own popup and sound on top read "DUEL WON!" over
                   "Arena win!".  So for a match this phone knows as the arena's
                   (arena_match_start's `arena`), the state is cleared quietly. */
                var _arenaDuel = !!(payload.arena || (S._inDuel && S._inDuel.arena) || (S._activeDuel && S._activeDuel.arena));   /* v2.3.3713: + the worker's word (duel.js) */
                /* v2.3.3713: ...and the end of an EARLIER match never clears the
                   next one.  When a round's last match ends the worker starts
                   the next round inside the same call and sends its
                   arena_match_start at once, while this duel_end waits for the
                   event buffer's flush: the winner's phone heard "fight
                   Retiarius!" and then lost the final's duel to the old one's
                   end (mp-arena).  So an arena duel is cleared only by an end
                   naming its own opponent. */
                var _endFoe = _won ? payload.loser : payload.winner;
                if (S._inDuel && S._inDuel.arena && String(S._inDuel.opponent) !== String(_endFoe)) break;
                duelTo(S, null, 'end', null);   /* v2.3.5529: the duel's page door */
                /* v2.3.2242 (post-review): the duel took the lock and may have
                   raised the shield; neither outlives it.  A lock on a
                   player is only ever a duel lock (duelLock.js). */
                if (S.lockedTarget && S.lockedTarget.type === 'player') S.lockedTarget = null;
                try { dropShield(S, 'duel_end'); } catch (e) { /* display-only */ }
                if (_arenaDuel) break;   /* v2.3.3713: arena_match_result says it */
                pushDmgPopup(S, S.player.x, S.player.y - 40, _won ? ('DUEL WON!' + (payload.wager ? ' +' + payload.wager * 2 + 'g' : '')) : (payload.how === 'forfeit' ? 'Duel forfeited' : 'Duel lost' + (payload.wager ? ' -' + payload.wager + 'g' : '')), _won ? '#f5c542' : '#ff5e6c');
                /* v2.3.3343: levelUp() and beep() play nothing -- Ace's coin
                   flip's own win and loss, at his levels */
                cue(_won ? 'duelWin' : 'duelLose');
              }
              break;
            }
          case 'duel_decline':
            {
              /* v2.3.4361: the worker's declineBoth to the accepter of a
                 refused accept (a challenger gone, dying, in another zone)
                 ends the duel its Accept tap showed, not only a popup */
              if (payload.target === S.myId) {
                declineDropsDuel(S, payload);
                pushDmgPopup(S, S.player.x, S.player.y - 30, payload.reason === 'paused' ? 'Saving is paused for a moment, try again.' : 'Duel declined', '#888');   /* v2.3.5090: + the worker's code `paused` (valuepause.js) */
              }
              break;
            }
          case 'pvp_threat':
            {
              if (payload.target === S.myId) {
                setThreatIncoming({
                  fromId: payload.from,
                  fromName: payload.fromName,
                  fromLevel: payload.fromLevel,
                  ts: Date.now(),
                  /* v2.3.1129: the panel does MILLISECOND math on this
                     value.  Settlement-aware workers stamp the
                     authoritative countdown in ms; the old default of
                     `120` (seconds) rendered a ~0.12s bar. */
                  countdown: payload.countdown || 120000,
                  responded: false
                });
                BT_AUDIO.beep(300, 0.1, 0.15, 'square');
                setTimeout(function () {
                  return BT_AUDIO.beep(200, 0.08, 0.12, 'square');
                }, 150);
              }
              /* v2.3.1193: skull state for EVERY receiver — the relay is
                 room-wide, matching the panel copy ("red 💀 above their
                 head" that anyone can see).  Red over the threatener
                 while the countdown runs; the renderer flips a lapsed
                 red mark white for the consent window (expiry == ignore
                 is the server's own semantics, _tickThreats). */
              {
                var _thFrom = payload.from || payload.id;
                var _thUntil = Date.now() + (payload.countdown || 120000);
                if (_thFrom === S.myId) {
                  /* Echo of my own threat — replace InspectPlayerPanel's
                     optimistic base-countdown anchor with the server's
                     authoritative (level-scaled) one. */
                  skullTo(S, 'red', _thUntil, 'threat');   /* v2.3.5533: the fight's page door */
                  if (S.rpg) S.rpg._threatState = { target: payload.target, ts: Date.now(), type: 'red', expires: _thUntil };
                } else {
                  _setThreatMark(S, _thFrom, 'red', _thUntil);
                }
              }
              break;
            }
          case 'threat_response':
            {
              /* v2.3.1129: read `action` -- the field the panel has
                 ALWAYS sent.  The old `payload.accepted` branch was
                 dead (nothing ever set it), so every response showed
                 "They fled!".  Guard-fine details arrive separately
                 via the private threat_penalty event. */
              if (payload.target === S.myId) {
                if (payload.action === 'guards') pushDmgPopup(S, S.player.x, S.player.y - 40, 'They called the guards!', '#ff5e6c');else pushDmgPopup(S, S.player.x, S.player.y - 40, 'Threat ignored — they can fight back!', '#fbbf24');
              }
              /* v2.3.1193: skull transitions for EVERY receiver.
                 payload.target is the original THREATENER: guards clears
                 their skull (no consent granted), ignore turns it white
                 for the fight window.  Forged/expired responses are
                 dropped server-side, so a relayed response is truth. */
              if (payload.target === S.myId) {
                if (payload.action === 'guards') {
                  skullTo(S, null, 0, 'threat');   /* v2.3.5533: the fight's page door */
                  if (S.rpg) S.rpg._threatState = null;
                } else {
                  skullTo(S, 'white', Date.now() + PVP_THREAT_CONSENT_MS, 'threat');   /* v2.3.5533: the fight's page door */
                  if (S.rpg) S.rpg._threatState = { target: payload.from || payload.id, ts: Date.now(), type: 'white', expires: S._pvpSkullUntil };
                }
              } else if (payload.target) {
                if (payload.action === 'guards') {
                  if (S._threatMarks) delete S._threatMarks[payload.target];
                } else {
                  _setThreatMark(S, payload.target, 'white', Date.now() + PVP_THREAT_CONSENT_MS);
                }
              }
              break;
            }
          case 'threat_penalty':
            {
              /* v2.3.1129: private guard-fine notice to the threatener.
                 The coins already moved server-side (authoritative
                 player_state echo); this drives the feedback only. */
              if (!payload) break;
              if (payload.levy > 0) pushDmgPopup(S, S.player.x, S.player.y - 55, '-' + payload.levy + 'G guard fine!', '#ff5e6c');
              pushDmgPopup(S, S.player.x, S.player.y - 40, 'Gear locked 30m by the guards!', '#ff5e6c');
              cue('denied');   /* v2.3.3462 */
              /* v2.3.1193: guards were called on me — drop my own red
                 skull.  The threat_response guards branch above does the
                 same via the relay; this private event is the guaranteed
                 copy (it only exists when the levy/lock really landed). */
              skullTo(S, null, 0, 'threat');   /* v2.3.5533: the fight's page door */
              if (S.rpg) S.rpg._threatState = null;
              break;
            }
          case 'threat_expired':
            {
              /* v2.3.1129: an unanswered threat countdown ran out --
                 the pair may fight (same as an ignore). */
              pushDmgPopup(S, S.player.x, S.player.y - 40, 'Threat expired — fight is on!', '#fbbf24');
              /* v2.3.1193: expiry == ignore, so skulls go WHITE for the
                 fight window.  This event is private to the pair:
                 payload.from set => I'm the target (whiten THEIR mark);
                 payload.target set => I'm the threatener (whiten MINE).
                 Bystanders never get it — their red mark self-whitens in
                 the renderer when the countdown lapses. */
              {
                var _thWhiteUntil = Date.now() + PVP_THREAT_CONSENT_MS;
                if (payload && payload.from) _setThreatMark(S, payload.from, 'white', _thWhiteUntil);
                if (payload && payload.target) {
                  skullTo(S, 'white', _thWhiteUntil, 'threat');   /* v2.3.5533: the fight's page door */
                  if (S.rpg) S.rpg._threatState = { target: payload.target, ts: Date.now(), type: 'white', expires: _thWhiteUntil };
                }
              }
              break;
            }
          case 'trade2_invite':
            {
              /* v2.3.1132: someone opened a two-sided trade toward us.
                 Park the invite stub; TradeWindowPanel renders the
                 accept/decline card (accepting sends trade2_open back,
                 which completes the mutual open server-side). */
              if (!payload || !payload.from) break;
              /* v2.3.4442: a blocked player's invite is dropped before this switch (blockedAsks.js); this case's own block line was a leftover */
              /* v2.3.4362: the worker spoke -- a leave waiting on it stops
                 (game/tradeSlot.js), and the window now shows the invite */
              t2LeaveDrop(S);
              t2LiveTo(S, null, 'close');   /* v2.3.5530: the trade's page door */
              if (setTrade2) setTrade2({ invite: true, from: payload.from, fromName: payload.fromName || 'Someone', ts: Date.now() });
              if (payload.rejoin) break;   /* v2.3.4382: the worker saying a live invite again after a rejoin (rejoinresend.js) -- heard once already */
              pushDmgPopup(S, S.player.x, S.player.y - 40, '🤝 ' + (payload.fromName || 'Someone') + ' wants to trade!', '#3dd497');
              cue('tradeAsk');   /* v2.3.3434: two coins' clink (a beep(), silent) */
              break;
            }
          case 'trade2_state':
            {
              /* v2.3.1132: the server's session snapshot -- the window
                 is a pure renderer of this.  Terminal states clear it;
                 goods from a settled swap arrive via the authoritative
                 player_state echo (coins + inventory adopted). */
              if (!payload || !setTrade2) break;
              /* v2.3.4362: the worker answered, so a leave waiting on it
                 stops (game/tradeSlot.js t2Leave closes the window itself
                 only when nothing comes).  And a 'busy' refusal -- a second
                 "Open trade" tap, or Trade on another card mid-trade -- is
                 about the NEW ask: the window showing your own live trade
                 stays up, and nothing is said (V8b P2-1). */
              t2LeaveDrop(S);
              if (t2IgnoreBusy(S, payload)) break;
              /* v2.3.1235: trade-completion receipt — any newer session
                 snapshot supersedes a pending done-reveal watcher (guards
                 a hyper-fast re-open racing the ≤1.5s echo wait below). */
              if (S._t2DoneWatch && payload.state !== 'done') {
                try { clearInterval(S._t2DoneWatch); } catch (e) {}
                S._t2DoneWatch = null;
              }
              if (payload.state === 'open' || payload.state === 'invited') {
                setTrade2(payload);
                t2LiveTo(S, payload.state === 'open' ? (payload.id || true) : null, payload.state === 'open' ? 'open' : 'close');   /* v2.3.4362; v2.3.5530: the trade's page door */
              } else if (payload.state === 'done') {
                t2LiveTo(S, null, 'close');   /* v2.3.4362; v2.3.5530: the trade's page door */
                /* v2.3.1235: trade-completion receipt — HOLD the window
                   open and drop the old floating "Trade complete!" world
                   popup (it rendered before the wallet echo and the modal
                   just vanished).  Receipt = the final session snapshot
                   (my offers = what I sent, theirs = what I received;
                   the v2.3.1213 weapon lanes ride alongside).  The
                   swapped goods/gold arrive ONLY via the authoritative
                   player_state echo, which trade2.js QUEUES before this
                   broadcast but flushes on the next tick — so 'done'
                   normally lands first, and revealing now would show a
                   stale balance.  player_state is applied in
                   wsClient.js's own switch case (it never reaches this
                   dispatcher), so we chain off its OBSERVABLE effects
                   instead of the message: wsClient overwrites R.coins
                   (number) and replaces R.inventory (fresh object
                   identity) whenever the echo carries them — either
                   differing from the pre-'done' snapshot means the echo
                   has been APPLIED.  A 1500ms fallback reveals anyway so
                   a dropped (or delta-elided no-change) echo can't wedge
                   the modal.  One-shot: the watcher clears itself. */
                var _t2OtherId = payload.a === S.myId ? payload.b : payload.a;
                var _t2Receipt = {
                  sent: (payload.offers && payload.offers[S.myId]) || {},
                  received: (payload.offers && payload.offers[_t2OtherId]) || {},
                  sentWeapons: (payload.weapons && payload.weapons[S.myId]) || [],
                  receivedWeapons: (payload.weapons && payload.weapons[_t2OtherId]) || [],
                  /* v2.3.3122: the pets that moved (trade2.js petsMoved), each way */
                  sentPets: (Array.isArray(payload.petsMoved) ? payload.petsMoved : []).filter(function (m) { return m && m.from === S.myId; }).map(function (m) { return m.pet; }),
                  receivedPets: (Array.isArray(payload.petsMoved) ? payload.petsMoved : []).filter(function (m) { return m && m.to === S.myId; }).map(function (m) { return m.pet; }),
                  otherName: payload.a === S.myId ? (payload.bName || 'Trader') : (payload.aName || 'Trader'),
                  /* v2.3.2294: and their ID, so the receipt can draw their
                     PORTRAIT and not just their name. The 'done' snapshot is
                     the only trade2 state that does not carry a/b -- it is
                     built here rather than forwarded -- so the panel's
                     `trade2.a === myId ? trade2.b : trade2.a` came back
                     undefined on the receipt and its face fell through to the
                     '?' placeholder, on the one screen of the three the owner
                     actually looks at last. otherName has been in this object
                     since v2.3.1235 and nothing ever read it; both are read
                     now. */
                  otherId: _t2OtherId,
                };
                var _t2PreCoins = S.rpg ? S.rpg.coins : null;      /* pre-trade coins */
                var _t2PreInv = S.rpg ? S.rpg.inventory : null;    /* pre-trade inventory ref */
                if (S._t2DoneWatch) { try { clearInterval(S._t2DoneWatch); } catch (e) {} }
                var _t2Deadline = Date.now() + 1500;
                S._t2DoneWatch = setInterval(function () {
                  var _t2Echoed = !!(S.rpg && (S.rpg.coins !== _t2PreCoins || S.rpg.inventory !== _t2PreInv));
                  if (!_t2Echoed && Date.now() < _t2Deadline) return;
                  try { clearInterval(S._t2DoneWatch); } catch (e) {}
                  S._t2DoneWatch = null;
                  /* Only NOW may "Trade complete" render — the receipt's
                     Balance line reads the server-echoed wallet.  The
                     panel auto-closes itself (~2800ms) via the existing
                     setTrade2(null); no after-close toast (the only
                     toast mechanism is the salvage-undo queue in
                     ItemTooltip.jsx — item/undo-specific, not suitable —
                     and the floating world text is deliberately gone). */
                  setTrade2({ state: 'done', receipt: _t2Receipt, ts: Date.now() });
                  cue('tradeDone');   /* v2.3.3343: coins and goods changing hands -- collect() is a beep(), silent (SOUND-GAPS) */
                  if (S.rpg) setRpgState(_objectSpread({}, S.rpg));
                }, 80);
              } else {
                /* v2.3.1235: trade-completion receipt — settlement
                   failure is a CANCEL: trade2.js _handleTrade2Confirm
                   validates at commit and calls _t2Cancel(s,
                   'insufficient:<pid>') when a side spent its staged
                   goods, deleting the session.  The session is DEAD
                   server-side, so "return to Editing with the same
                   session" would be a lie — instead the panel keeps its
                   shell up briefly with an honest in-modal notice
                   ("Trade failed — nothing was exchanged", state
                   'failed', auto-closes ~2200ms).  Inventory/gold are
                   never touched locally on any trade path — a failed
                   commit sends no credit and no player_state mutation.
                   True retry-in-place would need a server change (the
                   session surviving a failed commit) — out of scope.
                   Every other cancel reason keeps the legacy
                   clear-window + world-popup behavior. */
                t2LiveTo(S, null, 'close');   /* v2.3.4362; v2.3.5530: the trade's page door */
                /* v2.3.4362: the worker's late 'declined' to a leave this phone
                   already closed by itself: the window is gone and the words
                   were said once (game/tradeSlot.js t2Hushed) */
                if (t2Hushed(S, payload)) { setTrade2(null); break; }
                var _t2SettleFail = !!(payload.reason && /^(insufficient|pet-gone|pets-full)/.test(String(payload.reason)));   /* v2.3.3122: + the pet lane's */
                cue('tradeOff');   /* v2.3.3343: a trade called off or failed is heard closing (it was silent) */
                if (_t2SettleFail) {
                  setTrade2({ state: 'failed', reason: payload.reason, ts: Date.now() });
                } else {
                  setTrade2(null);
                  var _t2Why = {
                    'declined': 'Trade declined', 'disconnected': 'They disconnected',
                    'expired': 'Trade expired', 'busy': 'They are already trading',
                    'target-gone': 'Player unavailable', 'party-gone': 'Player unavailable',
                    /* v2.3.4362: closed on this phone -- the worker never
                       answered the leave, or the socket was down */
                    'gone': 'The trade was cancelled',
                  }[payload.reason] || 'Trade cancelled';
                  /* ═══ v2.3.2497: SAY IT IN THE CHAT LANE TOO ═══
                     The popup below is a floating world label over your own
                     head for about a second (v2.3.1235 chose it because the
                     only toast mechanism in the game is ItemTooltip's
                     salvage-undo queue, which is item-specific).  A trade
                     ending is not a thing to miss while you are looking at the
                     other player, and the server already tells BOTH sides
                     (trade2.js _t2Cancel, and _t2ClearInvites for a declined
                     invite since v2.3.2289) -- so the same sentence also goes
                     to the chat log, which persists and scrolls back.
                     BOTH, not instead: the popup is where your eyes already
                     are, the line is what is still there a moment later.
                     Same shape as the inbox and announce lines above (slice
                     -50, an id, setChatLog with a fresh array so the feed's
                     React state actually changes). */
                  S.chatLog = [].concat(_toConsumableArray(S.chatLog.slice(-50)), [{
                    id: 'trade-' + Date.now(),
                    name: '',
                    text: '🤝 ' + _t2Why,
                    ts: Date.now()
                  }]);
                  if (setChatLog) setChatLog(_toConsumableArray(S.chatLog));
                  pushDmgPopup(S, S.player.x, S.player.y - 40, _t2Why, '#ff5e6c');
                }
              }
              break;
            }
          case 'party_invited':
            {
              /* v2.3.1185: someone invited us to a party.  Park the
                 invite stub; PartyHUD renders the accept/decline card
                 (accepting sends party_accept, validated against the
                 inviter's own recorded invite server-side). */
              if (!payload || !payload.from) break;
              /* v2.3.3526: a blocked player's request never reaches you; v2.3.4365: checked at the top of this switch (blockedAsks.js) */
              var _piTs = Date.now();
              if (setParty) setParty({ invite: true, from: payload.from, fromName: payload.fromName || 'Someone', partySize: payload.partySize || 1, ts: _piTs });
              pushDmgPopup(S, S.player.x, S.player.y - 40, '🎪 ' + (payload.fromName || 'Someone') + ' invites you to a party!', '#fbbf24');
              cue('notify');   /* v2.3.3462: the owner's notification chime (a beep()) */
              /* ═══ v2.3.1970: AN IGNORED INVITE HAS TO GO AWAY BY ITSELF ═══
                 The server drops the recorded invite after PARTY.INVITE_TTL
                 (party.js, 60 s) and _handlePartyAccept answers a late Join
                 with party_error 'expired'.  The CARD had no such clock: the
                 stub carried a `ts` that nothing ever read, so an invite
                 nobody answered sat on screen for the rest of the session.
                 That is not cosmetic on the primary platform -- v2.3.1966
                 portalled this card to document.body at Z_ABOVE_DASH_PROMPT
                 precisely so it outranks the dashboard, which means a dead
                 invite parks a 240px panel over the top-centre of a 390px
                 phone and nothing but tapping it will move it.  A demo crowd
                 invites strangers constantly and most of them will never
                 answer, so this is the common case, not the edge one.
                 Cleared with the functional setter and an identity check, so
                 a NEWER invite (or a party you have since joined -- the same
                 slot holds the roster) can never be swept away by an older
                 invite's timer. */
              setTimeout(function () {
                if (setParty) setParty(function (cur) {
                  return (cur && cur.invite && cur.from === payload.from && cur.ts === _piTs) ? null : cur;
                });
              }, PARTY_INVITE_TTL_MS);
              break;
            }
          case 'party_state':
            {
              /* v2.3.1185: the server's roster snapshot -- the party
                 HUD is a pure renderer of this (same posture as
                 trade2_state).  Re-echoed every ~2s while partied so
                 member HP/zone stay live cross-zone; terminal
                 {state:'none'} clears it. */
              if (!payload || !setParty) break;
              if (payload.state === 'open' && payload.members) {
                /* v2.3.4884: the worker re-sends the roster every ~2 s and most
                   are identical; handing React the old object back skips the
                   whole-tree render (every field is compared).  S._party
                   below stays the fresh one. */
                setParty(function (prev) { return sameWire(prev, payload) ? prev : payload; });
                /* v2.3.1185: mirror for the renderer's nameplate party
                   marker (entityRenderer reads S._party per frame --
                   grafted from the competing party build, PR #221). */
                partyTo(S, payload, 'state');   /* v2.3.5529: the party's page door */
                /* v2.3.3313: the alliance's moments (server alliance.js): it
                   became one or a party again, was named, a war began or a war
                   kill landed -- said over you and in the chat */
                var _allyLine = allyMomentText(payload);
                if (_allyLine && S.player) {
                  pushDmgPopup(S, S.player.x, S.player.y - 48, _allyLine, payload.became === 'party' ? '#B9C1BF' : '#f5c542');
                  /* v2.3.3343: the big two heard -- an alliance made, a war
                     declared (both were silent; SOUND-GAPS) */
                  if (payload.became === 'alliance') cue('allianceUp');
                  else if (payload.war === 'start') cue('allianceWar');
                  if (payload.war !== 'kill') {
                    S.chatLog = (S.chatLog || []).slice(-50).concat([{ id: 'ally-' + Date.now(), name: '', text: '⚔️ ' + _allyLine, ts: Date.now(), system: true }]);
                    if (setChatLog) setChatLog(S.chatLog.slice());
                  }
                }
              } else {
                setParty(null);
                partyTo(S, null, 'gone');   /* v2.3.5529 */
                var _ptyWhy = {
                  'left': 'You left the party', 'kicked': 'Kicked from the party',
                  'disbanded': 'Party disbanded', 'offline': 'Removed from party (offline)',
                }[payload.reason] || 'Party ended';
                pushDmgPopup(S, S.player.x, S.player.y - 40, _ptyWhy, '#fbbf24');
              }
              break;
            }
          case 'party_error':
            {
              /* v2.3.1185: private invite-flow notices (declines and
                 validation misses).  Display only. */
              if (!payload) break;
              var _ptyErr = {
                'declined': (payload.name || 'They') + ' declined the party',
                'target-busy': (payload.name || 'They') + ' is already in a party',
                'target-gone': 'Player unavailable',
                'busy': 'You are already in a party',
                'full': 'Party is full',
                'expired': 'Party invite expired', /* v2.3.1185 */
                /* v2.3.3284: your stored party could not be read at your join
                   (party.js _partyLoad): no invites either way until a rejoin */
                'not-loaded': "Your party didn't load. Rejoin to try again",
              }[payload.reason] || 'Party action failed';
              pushDmgPopup(S, S.player.x, S.player.y - 40, _ptyErr, '#ff5e6c');
              break;
            }
          case 'harden_result':
            {
              /* v2.3.1131: the §4.6c hardening roll came back (private).
                 Gold already debited + weapon hardness/temper already
                 mutated server-side -- the authoritative player_state
                 echo carries both; this event drives the feedback. */
              if (!payload) break;
              if (payload.error) {
                pushDmgPopup(S, S.player.x, S.player.y - 30, payload.message || 'Cannot harden', '#ff5e6c');
                cue('denied');   /* v2.3.3462 */
                break;
              }
              if (payload.success) {
                pushDmgPopup(S, S.player.x, S.player.y - 45, '⚒️ HARDENED! Now H' + payload.hardness + '/5', '#f5c542');
                S.screenShake = 6;
                cue('hardenOk');   /* v2.3.3343: a bright ring and a chime -- collect() and beep() play nothing (SOUND-GAPS) */
              } else {
                /* v2.3.3139: and the material the attempt took -- bars, or a
                   bow's hardened wood (none on the old ladder) */
                var _hBars = payload.amount > 0 && typeof payload.material === 'string'
                  ? ', -' + hardenMaterialWord(payload.material, payload.amount)
                  : '';
                /* v2.3.3529: against caps.hardenkeep a failure KEEPS the
                   level (the owner: "the worst that can happen is you just
                   stay at hardening 2 and lose resources"): the words say what
                   was spent and that the level held, and no longer speak of
                   temper or resets; an older worker still drops it back */
                if (S._serverCaps && S._serverCaps.hardenkeep) {
                  pushDmgPopup(S, S.player.x, S.player.y - 45, 'Hardening failed! (-' + (payload.cost || 0) + 'G' + _hBars + ')', '#ff5e6c');
                  pushDmgPopup(S, S.player.x, S.player.y - 30, 'You keep H' + payload.hardness, 'rgba(255,255,255,.5)');
                } else {
                  pushDmgPopup(S, S.player.x, S.player.y - 45, 'Hardening failed! (-' + (payload.cost || 0) + 'G' + _hBars + ') → H' + payload.hardness, '#ff5e6c');
                  pushDmgPopup(S, S.player.x, S.player.y - 30, 'Temper ' + (payload.temper || 0) + ' (pity softens future resets)', 'rgba(255,255,255,.5)');
                }
                cue('hardenFail');   /* v2.3.3343: a dull strike and the loss sting (a beep(), silent) */
              }
              if (S.rpg) setRpgState(_objectSpread({}, S.rpg));
              break;
            }
          case 'pet_capture_result':
            {
              /* v2.3.1130: server-rolled capture outcome (private).
                 v2.3.3120: the 20%-health capture is RETIRED (server pets.js
                 answers 'retired' and touches nothing), and nothing in this
                 client sends it any more -- this answers an old client's
                 leftover request, or a worker from before the change.
                 Pets are caught by arming a trap and killing the monster
                 (game/trapping.js); "Need a trap! (Vendor sells them)" went
                 with it -- nobody has sold a trap since v2.3.2069. */
              if (!payload) break;
              if (payload.error === 'retired') {
                pushDmgPopup(S, S.player.x, S.player.y - 30, 'Target a monster and tap TRAP', '#D8AA58');
              } else if (payload.captured && payload.pet) {
                pushDmgPopup(S, S.player.x, S.player.y - 35, 'Captured ' + (payload.pet.name || 'a pet') + '!', '#3dd497');
                if (S.rpg) setRpgState(_objectSpread({}, S.rpg));
              } else if (payload.error) {
                pushDmgPopup(S, S.player.x, S.player.y - 30, 'Capture failed', '#ff5e6c');
              }
              break;
            }
          case 'gear_locked':
            {
              /* v2.3.1129: an equip attempt was rejected by the guard
                 gear lock; the player_state echo alongside snaps any
                 local equip mutation back. */
              var _glMin = payload && payload.until ? Math.max(1, Math.ceil((payload.until - Date.now()) / 60000)) : 30;
              pushDmgPopup(S, S.player.x, S.player.y - 40, 'Gear locked by guards! (' + _glMin + 'm left)', '#ff5e6c');
              cue('denied');   /* v2.3.3462 */
              break;
            }
          case 'duel_wager_request':
            {
              if (payload.target === S.myId) {
                setDuelRequest({
                  fromId: payload.from,
                  fromName: payload.fromName,
                  ts: Date.now(),
                  wager: payload.wager
                });
                cue('duelAsk');   /* v2.3.3434: a blade ringing out (two beep()s, silent) */
              }
              break;
            }
        }
}
