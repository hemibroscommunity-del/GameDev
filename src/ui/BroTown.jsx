import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { DMG_CRIT_COLOR, FIRE_FRAME_MS } from '@/rendering/systems/effectsRenderer.js'; /* v2.3.2213: the crit preview hook uses the real crit colour; v2.3.3666: + the fire-lighter's cadence */
import { fireLightSpot } from '@/rendering/campfireFx.js';   /* v2.3.3666: where a light's fire burns, and its campfire */
import { FIRE_STRIKE_FRAME } from '@/data/fireStrip.js';     /* v2.3.3666: the strip's strike */
import { shopBus } from './mobile/shopBus.js';   /* v2.3.2050: Shopkeeper Bro's window */
import { aceFlipBus } from '@/ui/mobile/aceFlipBus.js'; /* v2.3.2618 */
import { uiBusyBus } from './mobile/uiBusyBus.js'; /* v2.3.2085: tell chrome outside this tree to stand aside */
import { zoneHomes /* v2.3.3012: the Wheel's fishing spots are in real water */ } from '@/data/zones.js'; /* v2.3.1574: the one copy of the vista perspective curve; v2.3.2745: + the dunes' depth */
import { ExtractionSwipeLayer } from './ExtractionSwipeLayer.jsx';
/* v2.3.855: first UI-panel extraction — the info/online-count popup. */
import { InfoPanel } from './panels/InfoPanel.jsx';
/* v2.3.856: leaderboard panel extraction. */
/* v2.3.857: guild panel extraction. */
import { GuildPanel } from './panels/GuildPanel.jsx';
/* v2.3.858: feedback panel extraction. */
/* v2.3.859: clan panel extraction. */
/* v2.3.860: social panel extraction. */
import { SocialPanel } from './panels/SocialPanel.jsx';
/* v2.3.861: pet house panel extraction. */
/* v2.3.862: furniture panel extraction. */
/* v2.3.863: dungeon creator panel extraction. */
/* v2.3.864: encyclopedia panel extraction. */
/* v2.3.865: skills panel extraction. */
import { SkillsPanel } from './panels/SkillsPanel.jsx';
/* v2.3.866: shop panel extraction. */
/* v2.3.869: stat screen panel extraction. */
/* v2.3.870: quest panel extraction (logic already in @/game/quests.js). */
import { QuestPanel } from './panels/QuestPanel.jsx';
import RaceHud from './mobile/RaceHud.jsx'; /* v2.3.3525: Lil Bro's race on the screen */
import DungeonClearHud from './mobile/DungeonClearHud.jsx'; /* v2.3.3556: after a dungeon's clear, 30 s to pick up the loot */
import { raceTick, raceHeld, raceDriveNpc } from '@/game/race.js'; /* v2.3.3525: Lil Bro's race (server/src/race.js judges it) */
import { windowTo } from '@/game/windowDoor.js';   /* v2.3.5526: the window door, what is open over the world (card L) */
import { arenaTo } from '@/game/arenaDoor.js';   /* v2.3.5531: the arena's page door (card L) */
import { arenaStatusNext, arenaTournamentNext } from '@/game/arenaPoll.js';   /* v2.3.7191: what the status poll does with an answer (card PERF PR 12) */
import { dyingTo } from '@/game/dyingDoor.js';   /* v2.3.5534: the life's page door (card L) */
import { townsfolkFrame, townsfolkStep, folkWalkWanted } from '@/game/townsfolkDay.js';   /* v2.3.4058: the townsfolk walk around and work */
import { lookFolkOn } from '@/rendering/lookFolk.js';   /* v2.3.4058: only while they are drawn live */
import { restOn, requestRest, wellRestedLeft } from '@/game/rest.js'; /* v2.3.3539: a real rest at the Hotel or your farm's bed (server/src/rest.js) */
import { QuestBannerLayer } from './panels/QuestBannerLayer.jsx'; /* v2.3.3030: the quest banners in the owner's art */
import { QuestDonePop } from './panels/QuestDonePop.jsx'; /* v2.3.6953: a quest's tasks done, the card that stays (card OG part 33) */
import { FishCatchPop } from './panels/FishCatchPop.jsx'; /* v2.3.6958: a catch's weight, in the quest card's form (card OG part 37) */
import { InventoryPanel } from './panels/InventoryPanel.jsx';
import { TradePanel } from './panels/TradePanel.jsx';
import { PartyHUD } from './panels/PartyHUD.jsx';
import { IncomingTradePanel } from './panels/IncomingTradePanel.jsx';
import { PlayerListPanel } from './panels/PlayerListPanel.jsx';
import { EmotePanel } from './panels/EmotePanel.jsx';
/* v2.3.3717: the windows opened now and then, each its own script, loaded when first opened with `?codelazy` (lazyPanels.js) */
import { LeaderboardPanel, FeedbackPanel, ClanPanel, PetHousePanel, FurniturePanel, DungeonCreatorPanel, EncyclopediaPanel, StatScreenPanel, TradeWindowPanel, InspectPlayerPanel, ExchangePanel, GamblePanel, PartyPanel,
  /* the buildings' windows: v2.3.2826 the Blacksmith; v2.3.3259 the Gem Cutter and the Enchanter, one window (GemcutPanel, EnchantPanel); v2.3.3258 the Land Office's, in the card like the others; v2.3.2476 the auction house */
  SmithyPanel, WoodworkPanel, GemWorksPanel, FarmPanel, BankPanel, CookPanel, VendorPanel, LandOfficePanel, StorePanel } from './lazyPanels.js';
import { nmlCanAttack, nmlHere, nmlLockedOut } from '../game/noMansLand.js'; /* v2.3.3058: aim at a player in No man's land; v2.3.3253: + where you stand */
import { sparCanAttack, sparAim } from '../game/spar.js'; /* v2.3.3265: aim at your sparring clones */
import { isLiveFoe } from '../game/sparTargets.js'; /* v2.3.3268: a player you chose to attack is aimed at by a tap, no second window */
import { profileRelayFields } from './panels/playerProfile.js'; /* v2.3.2926: the Inspect card's relay fields */
import { NameModal } from './panels/NameModal.jsx';
/* v2.3.1814: the login door that now sits in front of the creator.
   getBtPassphrase is already imported further down with the other
   networking helpers — only checkAccountLogin is new here. */
import { LoginScreen } from './panels/LoginScreen.jsx';
import { checkAccountLogin } from '@/networking/index.js';
import { KeyboardHintsPanel } from './panels/KeyboardHintsPanel.jsx';
import { UpdateBanner } from './panels/UpdateBanner.jsx';
import TimedBanner from './TimedBanner.jsx';   /* v2.3.3839: the warning / stat banner's own clock */
import { keptQuery } from './keepSwitches.js';   /* v2.3.3888: the address's switches kept through the door */
import LevelUpBurstStack from './LevelUpBurstStack.jsx'; /* v2.3.2591: the owner's level-up art, replacing the gold text banner; v2.3.2615: up to two of them, side by side */
import { startBuildWatch } from '@/game/buildWatch.js';
import { onTrackedQuest } from '@/game/trackedQuest.js';   /* v2.3.3522: the pinned quest card shows the quest you track (v2.3.3918: QuestCard.jsx reads it) */
import { treeGeom, treeTrunkEllipse, treeReachBox } from '@/game/tierTrees.js';   /* v2.3.3345: each wood its own tree -- its box, its trunk and where you chop it from */
import { oreGeom, oreBlockEllipse } from '@/game/tierOre.js';   /* v2.3.3345: each metal its own rock -- its box and its body */
import { TouchControls, RKNOB_TRAVEL } from './panels/TouchControls.jsx'; /* v2.3.2264: the disc's resting vs combat wash; v2.3.3018: the wash went with the sprite (game.css data-rstate), and the knob carries the picture */
import { weaponDiscIcon } from './panels/controlSkin.jsx'; /* v2.3.3105: the attack disc wears the weapon in your hand */
import { gatherFace, gatherFaceStamp, facePressed } from '@/game/gatherFace.js'; /* v2.3.6952: Attack's face at a resource (card OG part 32) */
import { AbilityButtons } from './panels/AbilityButtons.jsx'; /* v2.3.1733 */
import { ShieldButton, EDGE_GUARD_PX } from './panels/ShieldButton.jsx'; /* v2.3.2242: the shield is a toggle button under Attack; v2.3.2563: ...and the edge guard's width, shared so the left cluster cannot drift into it */
import { SpecialButton } from './panels/SpecialButton.jsx'; /* v2.3.2472: the special's second trigger; v2.3.2542 moved it to the attack disc's column */
import { staffFeelOn, staffFeelFrame, staffGatherStart, staffGatherAim, staffGatherEnd, staffGatherAbort, staffFireCancel, staffFeelMoveK } from '@/game/staffFeel.js'; /* v2.3.4803: the staff's feel -- thumb down gathers, the lift blasts the orb (docs/specs/staff-feel.md) */
import { swordFeelFrame } from '@/game/swordFeel.js'; /* v2.3.4800: the sword's feel -- the blade refills and glints, the cut follows the thumb (the timing bar of v2.3.4625 is gone: docs/specs/sword-feel.md) */
import { bowFeelOn, bowFeelFrame, bowFeelWalkMult, bowFeelDeskDown } from '@/game/bowFeel.js'; /* v2.3.4802: the bow's feel -- nock, draw back, settle, loose (docs/specs/bow-feel.md) */
import { WeaponPill } from './panels/WeaponPill.jsx'; /* v2.3.4130: the weapon pill, centred at the foot of the world (it was v2.3.3921's triangle, v2.3.3005's chip) */
import { GESTURE_CUE_SPRITES, gestureCueFace, gestureIdle, extractionMeter01, DESK_GESTURE_HINT, PHONE_GESTURE_HINT, FIRST_HINTS } from '@/game/gesturePose.js'; /* v2.3.2760: the mini-tool cue on the button (it replaced v2.3.2245's strip and v2.3.2384's finger); extractionMeter01 v2.3.2514 (shared with the node's HP bar since v2.3.2956, the bar above the head before); DESK_GESTURE_HINT v2.3.3407 (a computer's words over the button) */
import { isTapLock, engagedStance, bodyFacesLock } from '@/game/targeting.js';   /* v2.3.6551: bodyFacesLock, the body faces mode 5's latched lock */ /* v2.3.2251: the target is acquired automatically; a tap is the only deliberate pick.  v2.3.2260: autoAcquires dropped with the forced-live line it gated -- visibility is input-driven now, not weapon-driven */
import { discHeld, discHoldProbe } from '@/game/controlVisibility.js'; /* v2.3.2246: the discs hide themselves unless onboarding is pointing at one */
import { statsUpdateSig, findClosestGatherNode } from '@/networking/rpgSync.js'; /* v2.3.7181: out-of-line stats sig & distance-first gather scan */

/* ═══ v2.3.2260: A JOYSTICK YOU HAVE JUST USED STAYS ON SCREEN ═══
 * Owner: "Regardless of which weapon is equipped, Make the joysticks both each
 * appear when input is detected (or keep the right joystick appeared if the
 * contextual button is active) then fade to disappearing after 2 seconds of no
 * input."
 *
 * The FADE itself is free and already correct: both corner boxes carry
 * `transition: opacity .22s ease` in game.css (and none under
 * prefers-reduced-motion), so flipping the resolver's binary 1/0 at the end of
 * this window IS the dissolve.  Interpolating the opacity per frame would be
 * worse in two ways -- it restarts a 220ms ease toward a new target every
 * frame, and it defeats the resolver's read-back-the-inline-style guard, since
 * CSSOM serialises '0.50' as '0.5' and the compare stops matching.
 *
 * NOT S._lastInputAt, which already exists and looks perfect: it is the idle
 * LOGOUT clock (v2.3.1913, 2 minutes), it is side-agnostic (a tap on the bag
 * would paint both sticks), and it does not fire on touchmove -- so a long drag
 * would not refresh it, which is the one case this must handle. */
export const JOY_FADE_MS = 2000;
/* ═══ v2.3.2542: THE RIGHT CONTROL'S DOUBLE TAP IS UNBOUND, DELIBERATELY ═══
 *
 * Owner, after playing the merged build on a phone: "Revert the right-joystick
 * double-tap weapon swap.  Weapon swapping goes back to the LEFT joystick
 * only."  So RBTN_DBL_MS (300) and RBTN_DBL_DIST_SQ_PX (2500) are gone with the
 * classifier they measured, and nothing on this side of the screen reads a pair
 * of taps as anything: a tap is a tap, twice.
 *
 * ═══ AND IT MUST STAY UNBOUND -- THIS IS THE TRAP ═══
 * The obvious reading of "put the swap back on the left stick" is that the
 * right double tap returns to what it was BEFORE v2.3.2472: v2.3.2446's
 * bow/staff double-tap-and-HOLD guard.  It does not, and restoring it is the
 * one move this comment exists to stop.  That guard was retired because D8 gave
 * bow and staff the shield BUTTON back (shieldToggle.shieldButtonLive), and the
 * owner is keeping the button -- so the button is what replaced the gesture,
 * and bringing the gesture back would put two controls on one guard and
 * recreate exactly the fight the backlog's §0.2 warned about ("two gestures on
 * one classifier").
 *
 * A FREE GESTURE IS A FINE OUTCOME.  The right half is the aim/attack surface;
 * every press on it already means something (tap: lock and swing, hold:
 * sustain, drag: aim, flick: special).  Leaving the pair unclassified is what
 * makes the FIRST tap of any pair behave identically to a single tap -- which
 * is the property the melee lunge depends on below.
 *
 * WHAT STILL SWAPS THE WEAPON: the LEFT stick's double tap (BroTown's lE ->
 * _desktopCycleWeapon), untouched since v2.3.97, which is what the onboarding
 * teaches and what mp-bowshield drives. */
export const GHOST_PAD = 18;
import { raiseShieldToggle, dropShield, shieldAimAngle, shieldTargetAngle /* v2.3.3847 */ } from '@/game/shieldToggle.js'; /* v2.3.2242 */
import { blockFlashFrame } from './panels/blockFlash.js'; /* v2.3.6947: the Block button's flash (card OG part 27) */
import { deskPointerAngle, shieldFollowsPointerAlways } from '@/game/deskShield.js'; /* v2.3.3847: the toggled guard follows the pointer */
import { DuelRequestPanel } from './panels/DuelRequestPanel.jsx';
import { ThreatIncomingPanel } from './panels/ThreatIncomingPanel.jsx';
import { ChatPanel } from './panels/ChatPanel.jsx';
import { ActiveWarBanner, EndedWarBanner } from './panels/WarBanner.jsx';
/* v2.3.1205: named z-index registry — see src/ui/zLayers.js for the
   observed ladder + the tutorial-banner-under-dashboard incident. */
import { Z_ABOVE_DASH_PROMPT } from './zLayers.js';
import { deskWideActive, deskBigActive } from './deskWide.js';   /* v2.3.3769: a computer's building windows are a computer's size; v2.3.4152: deskBigActive, the band on a computer (v2.3.4890: deskBandActive no longer read here) */
import { RevealOverlay } from './reveal/RevealOverlay.jsx'; /* v2.3.1925 */
/* v2.3.872: buildingPanel sub-panels (decomposed individually). */
import { WheelHallPanel, SaloonPanel } from './panels/buildings/WheelHallPanel.jsx';   /* v2.3.3066: the Wheel's halls; v2.3.3258: + the Saloon's own window (parties) */
import { BuildingRoom } from './panels/buildings/BuildingRoom.jsx';   /* v2.3.3258: the inside of each building, behind its window's menu */
import { warmRoom } from '@/game/buildingRooms.js';   /* v2.3.3258 */
import { roomIdFor } from '@/data/buildingRooms.js';   /* v2.3.3258 */
import { ClanInviteCard } from './panels/ClanInviteCard.jsx';            /* v2.3.3066: a clan invite you can take up */
import { StoreToast } from './mobile/StoreToast.jsx';   /* v2.3.2476: "your thing sold" */
import { Menus3Host } from './menus3/Menus3Host.jsx';   /* v2.3.7196 (PERF) */
import { menus3HitTick } from './menus3/menus3Hit.js';   /* v2.3.6860 */
import { menus3CamShift, menus3Active, menus3Go } from './menus3/menus3Wire.js';
import { menus3StationGate } from './menus3/menus3Wire.js';   /* v2.3.6872: a station's door opens its Counter under ?menus3 (card MN step 13) */   /* v2.3.6861: the camera's shift for the open panel (card MN step 4); v2.3.6864: + the Roster's roads (step 10) */
import { WorldMapOverlay, openWorldMap } from './WorldMapOverlay.jsx';  /* v2.3.2966: the Wheel's labelled world map */
import { MINE_SPOT_R, WORLD_ZOOM, FARM_BED_TILE } from '@/data/constants.js';
import { pageIsPinchZoomed } from '@/data/joinGate.js';   /* v2.3.2388 */
/* v2.3.1189: LEGACY DEBT burn-down — these five resolved only via the
   Object.assign(globalThis, DATA) below (eslint grandfathered them).
   Explicit imports close the latent ReferenceError window between
   module eval and the globalThis assignment.  Note TOWN_W/TOWN_H are
   live `let` bindings (updateZoneDimensions reassigns them) — the
   import reads the CURRENT value, where the globalThis copy was frozen
   at boot; the only reader is the NPC wander clamp, dormant while
   NPC_DATA is empty. */
import { CLAN_WAR_REWARDS, PET_LOOT_RADIUS, TOWN_W, TOWN_H, calcDisplayHeal,
  toDisplayDamage, /* v2.3.2520: the display damage scale */
  hasGatherTool,
  nodeShown /* v2.3.7041: drawn and solid -- the tool's rule and the pines everyone sees (card TRE part 2) */,
  NEED_AXE_TEXT /* v2.3.7041: "You need the axe" (src/data/say/seenPines.js) */,
  rangedBasePx as mcRangedBasePx, bowReachPx as mcBowReachPx /* v2.3.6986: BOW_RANGE_PX x Range as this worker flies it (caps.shortRanged; data/rangedReach.js, through the barrel since v2.3.7041) */,
  tryWithoutTool, pressWithoutTool /* v2.3.7041: a tap or a press at a town pine with no axe says so (game/nodeSeen.js, re-exported by lifeSkills.js) */,
  gatherSkillForNodeType /* v2.3.3018: which skill's picture the attack disc shows at a resource */ } from '@/data/index.js';
import { IntroVideo } from './IntroVideo.jsx';
import { waitForWheelArrival } from '@/game/wheelHome.js';   /* v2.3.3025: the loading screen waits for the way in */
/* v2.3.1593: mayorWelcomeSeen dropped — its only caller was the greeting
   trigger the owner asked to remove.  MayorGreeting itself stays imported
   because the (now unreachable) render branch below still references it. */
import { MayorGreeting } from './MayorGreeting.jsx';
/* v2.3.2121: the first-join welcome + "find Mayor Bro" objective.  A banner,
   NOT the greeting video above — see welcomeBanner.js for why those are
   different asks. */
import { maybeShowWelcome } from '@/game/welcomeBanner.js';
import { worldReady, whenWorldReady } from '@/ui/loadingGate.js';   /* v2.3.4136: nothing for the world while a loading screen is up */
import { checkWitnesses, noteCheckActed, EMPTIED_NEED, CANVAS_CHECK_OFF } from '@/rendering/canvasWitness.js'; /* v2.3.3701: a black screen's rebuild asks first whether Safari emptied the pictures */
/* v2.3.3890: a second loss inside a rebuild's 5 s is owed a rebuild (window._rebuildRenderer); `?owedrebuild=0` drops it, as before */
const OWED_REBUILD_OFF = (function () { try { return sw('owedrebuild'); } catch (e) { return false; } })();   /* v2.3.5342: the page's one reader (game/switches.js) */
import { markWorldIn, skipTutorial, worldInMs } from '@/ui/onboardingPace.js'; /* v2.3.2766: one onboarding voice at a time; v2.3.2890 + the welcome plate's Skip tutorial */
import { BUILD_INFO } from './BuildBadge.jsx';
import { assetUrl } from '@/game/assetUrl.js';   /* v2.3.6745: the creator's thumbnails at their files' versions (card KEEP part 6) */
import { pushHudPopup } from './XpFlyOverlay.jsx';
/* v2.3.6244: the door prompt's placing over the bro's head (v2.3.4303) is ui/doorPrompt.js now (card HB PR 5) */
import { placeOverHead } from './doorPrompt.js';
import { AFTER_PAINT } from './afterPaint.js';   /* v2.3.6281: the band's own resize at the top of the next frame (card HB2 PR 2) */
import { canvasPlace } from './mayorScreen.js';   /* v2.3.6282: the canvas's place, remembered (card HB2 PR 3) */
/* ═══ v2.3.6282: A TAP READS THE CANVAS'S PLACE AS REMEMBERED, NOT MEASURED IN THE EVENT (card HB2 PR 3; `?afterpaint`) ═══
   Every tap and click on the world turned its finger's place into the canvas's by the canvas's corner on the page,
   measured in the event (getBoundingClientRect): the right stick's touch end through tapResourceAtClient, tapNpcAt,
   the self-tap's circle (clientToCanvas), and the canvas's own touch, click, press and (a computer) every mouse
   move.  A tap comes after the game has changed the page, so that read laid the whole page out inside it (`rE >
   tapResourceAtClient > clientToCanvas`, 38.1 ms on budget-android: docs/plan/census/HB-holds.md rows 14, 28, 31).
   The canvas only moves when the window or the layout does: under `?afterpaint` (ON) its corner is the one
   mayorScreen.js keeps (canvasPlace: measured again at the top of a frame after a resize, a change of the canvas's
   size, or half a second), so a tap in the frame after a turn of the phone is read from the corner of the frame
   before.  `?afterpaint=0`: measured in the event, as before, through mayorScreen.js's one measure of the canvas
   (canvasPlace(true): docs/specs/layout-reads.md way 2, the guard's helper).  Only `left` and `top` are read by
   every caller, and every caller is the game's canvas (`canvas.brotown-canvas`, the one canvasPlace measures). */
function canvasCorner() {   /* callers pass the canvas the event is on: the one canvasPlace measures */
  return canvasPlace(!AFTER_PAINT) || { left: 0, top: 0 };   /* no canvas on the page: none to tap */
}

/* v2.3.1745: how long the QUEST ACCEPTED! / QUEST COMPLETED! banner stays
   up.  Exported so the headless check reads the real number instead of
   hard-coding a copy that can drift (tools/qa/mp/mp-questbanner.mjs). */
export var QUEST_MSG_MS = 2200;
/* ═══ v2.3.1816: THE ONES THAT SAY WHAT YOU GOT STAY UP LONGER ═══
   Owner: "Make the reward completion message moments after collecting
   required items stay on screen longer."

   Split by KIND rather than raising the one number, because the three
   banners do different jobs.  QUEST ACCEPTED! is a go-cue — you already know
   what you accepted, you were just reading the card — and 2.2s suits it.
   QUEST COMPLETED! and QUEST REWARD carry the thing you actually want to
   read: which quest closed, and what it paid.  Those fire the moment the last
   required item lands, which is usually mid-fight or mid-harvest with your
   eyes somewhere else, so 2.2s routinely expired before the player looked up.

   4200 was a little under twice as long: enough to look up, find the banner
   and read a title plus a reward line, without holding the screen so long
   that the next banner stacks up behind it (the queue gate waits out the
   current one, so an over-long hold delays whatever follows).

   v2.3.1915 (owner: "Make the quest complete message stay for another
   second"): 4200 -> 5200. The reasoning above is unchanged and so is the
   ceiling it describes — the queue gate still waits out the current banner,
   so this costs a second on anything queued behind a completion. That is
   affordable because completions do not arrive back to back: the next banner
   after a QUEST COMPLETED! is the accept of the following step, which needs a
   walk to the giver first. */
export var QUEST_MSG_LONG_MS = 5200;
/* v2.3.2890: the WELCOME plate carries a button now (Skip tutorial), and a
   button needs time to be read and reached -- 5.2s is a line of text, not a
   decision.  Its own hold, so the completions keep theirs. */
export var QUEST_MSG_WELCOME_MS = 9000;
/* ONE place decides, so the queue gate, the expiry sweep, the render gate and
   the CSS fade cannot drift apart — a banner that is drawn while considered
   expired (or held with no fade) is the failure that split constants cause. */
/* v2.3.1884: is this NPC's quest ready to HAND IN right now?
 *
 * The proximity latch (v2.3.1701) records that you have already been shown
 * this NPC; what it could not express is that the NEWS changed while you stood
 * there.  This is the ONLY change of news that releases it — see the note in
 * the proximity opener for why it is deliberately just this one.
 *
 * Defined ONCE, at module scope, because THREE doors arm the latch
 * (proximity, tap, desktop E-key) and a hand-copied condition in any of them
 * would latch a state the others cannot recognise, which reads as the dialogue
 * re-opening at random.  Module scope also side-steps the fact that the game
 * loop is written ABOVE the component body: a `var` helper there is hoisted
 * but unassigned, and would only work because the loop happens to run later.
 *
 * `check` is quest-authored and runs every frame, so it is wrapped — a throw
 * here would take the whole render loop down over a cosmetic re-open. */
/* v2.3.3105: the right stick's picture -- and the tap's act -- when it has no
   fight or harvest to do: a speech bubble beside a character, a door at a
   building's steps, the moon at the farm's bed, else the jump (tapJump.js
   tapActIcon; desktopControls interactKind, the character before the door).
   v2.3.3712: ...else null: the tap attacks, and the stick wears the weapon.
   v2.3.4105: never the speech bubble, and no `npcFirst`: the stick never
   talks (the owner: "Make talking to a npc player and entering a building
   always two different things"); a tap on the person does */
/* v2.3.4884: the player list's rows, built only when the panel is open (the 2 Hz
   roster interval) and once on the open itself, so the panel never opens empty
   or half a second stale. */
function _buildPlayerList(S) {
  return Object.entries(S.others).map(function (_ref27) {
    var o = _ref27[1];
    return {
      id: _ref27[0],
      name: o.name,
      color: o.color,
      avatar: o.avatar,
      bro: o.bro, brn: o.brn,
      x: o.x,
      y: o.y,
      badges: o.badges,
      stats: o.stats
    };
  });
}
function _tapActIcon(S) { return tapActIcon(interactKind(S)); }

/* ═══ v2.3.3871: HIS HAND-IN LINE IS SAID ONCE, IN THE WINDOW THAT PAYS ═══
   The owner, before the showing: "don't make your character click on mayor
   bro again to claim the reward from turning in the first quest.  It's a
   strange series where he says that message.  Then you click on him again to
   claim the reward".  A giver walking with you said his quest's `complete`
   line in his speech bubble the moment it was done -- the reward speech, with
   nothing to claim on it -- and the claim came on the click after.  While a
   quest is ready his bubble says this cue instead (a computer reads "Click
   me!"), and his hand-in line comes with its Claim reward, on the click. */
const NPC_READY_CUE = 'All done? Tap me!';

function _npcQuestReady(S, npcQ) {
  if (!npcQ || npcQ.status !== 'active') return false;
  /* v2.3.1914: the shared implementation, so the opener and the panel it
     opens cannot answer this differently — which is exactly what they were
     doing (see questObjectiveDone). */
  return DATA.questObjectiveDone(npcQ.quest, S, S && S.rpg);
}

export function questMsgMs(kind) {
  /* v2.3.2121: 'welcome' joins the long hold.  It is the one banner whose
     reader has never seen this screen before — 2.2s is a go-cue for someone
     who already knows what the plate is, and the first-join greeting is
     asking them to find a name they have not met yet.  It also fires ONCE in
     a character's life, so the queue cost the note above worries about is
     paid at most once. */
  if (kind === 'welcome') return QUEST_MSG_WELCOME_MS;   /* v2.3.2890 */
  return (kind === 'completed' || kind === 'reward')
    ? QUEST_MSG_LONG_MS : QUEST_MSG_MS;
}

/* v2.3.868: COOK_PAN_BY_FISH removed — it fed panSheetSrc to the
   canvas CookingMinigame (pan + doneness slider), retired in v2.3.853
   when cooking became the swipe-to-flip campfire extraction. The map had
   no remaining consumer. */

/* v2.3.1207: COOKED_HEAL_BY_KEY / COOKED_HEAL_DEFAULT removed — the
   mobile eat path's private 30/50-HP table matched neither
   getFishHealAmount nor the server's recovery-folded heal, and the
   path never sent eat_request, so the worker's next player_state echo
   stomped the fake self-heal.  The eatBus handler now mirrors the
   CookPanel/InventoryPanel eat path (calcDisplayHeal prediction +
   eat_request). */
import { unequipWeaponSlot } from './mobile/dash/equipActions.js'; /* v2.3.2123: on the autotest bridge below */
import { firemakingBus } from './mobile/firemakingBus.js';
import { eatBus } from './mobile/eatBus.js';
import { blockRingBus } from './mobile/blockRingBus.js';
import { chatBubbleBus } from './mobile/chatBubbleBus.js'; /* v2.3.1287: self-tap opens chat */
import { tapDismiss, TAP_DISMISS_STYLE } from './tapDismiss.js'; /* v2.3.2284 */
import { chatLogBus } from './mobile/chatLogBus.js'; /* v2.3.1980: the world-chat feed listens here */
import { BUFF_ICON } from '@/data/smallIcons.js';   /* v2.3.3279: the owner's buff pictures */
import { controlsTutorialBus } from './mobile/controlsTutorialBus.js';
/* v2.3.1796: the questline teaches the controls by flashing the real one
   (owner).  Sibling of, not replacement for, ControlsTutorial above — see
   the header of QuestCoach.jsx for why both exist. */
import { QuestCoach } from './mobile/QuestCoach.jsx';
/* Renderer: PixiJS (WebGL) with Canvas 2D fallback */
import { initPixiRenderer, preloadPlayerAssets } from '@/rendering/pixiRenderer.js';
import { markLoad } from '@/game/loadTimes.js';   /* v2.3.5019: the load timer */
import { CANVAS_BG } from '@/rendering/pixiApp.js';   /* v2.3.3017: the watchdog reads the canvas's own colour as dark */
import { IMAGE_ZONE_MAPS } from '@/rendering/tiledMaps.js';
import { perfTracker } from '@/debug/perfTracker.js';
import { markAlive, recordCrash } from '@/debug/crashTrap.js';   /* v2.3.3017: a page that dies open is reported by the next one; v2.3.5340: a frame step's first throw (frameSteps.js) */
import { t1StatsPayload } from '@/game/t1Sync.js'; /* v2.3.1633: shared T1 report gate */
import * as DATA from '@/data/index.js';
import { wsrvUrl, getBtPlayerId, getBtPassphrase, generatePassphrase, passphraseToId, idForKey } from '@/networking/index.js';
/* v2.3.1923: the device's character roster — see src/networking/charRoster.js */
import { rememberChar, ensureChar, activateChar, inRoster, adoptSharedPhrase, readRoster } from '@/networking/charRoster.js';   /* v2.3.3689: + readRoster, the picked row's look */
import { applyCharacterRecord } from '@/game/characterRecord.js';   /* v2.3.3689: the picked row's look into the stores before the reload */
import { ownedBy, stampOwner, rowKey, tabIdOff } from '@/game/tabIdentity.js';   /* v2.3.4606: which character this tab plays (wsClient _tabJoin) */
/* v2.3.4606: `?tabid=0` -- the old road on this phone (the shared slot's row) */
const TAB_ID_OFF = tabIdOff();
/* v2.3.4606: the key whose list row THIS tab stamps (its name, level, id): its
   own, never the shared slot's -- with another tab switched to B, the slot's
   row was B's, and the 30 s heartbeat wrote A's name, level and id onto it
   (the sweep's V5) */
function _tabRowKey(S) {
  try { return rowKey({ key: S && S._tabKey, off: TAB_ID_OFF }, getBtPassphrase(), inRoster); } catch (e) { return null; }
}
import { HEADWEAR_CATALOG, getHeadwear, setHeadwear } from '@/rendering/traits/headwearCatalog.js';
import { FACIALHAIR_CATALOG, getFacialHair, setFacialHair } from '@/rendering/traits/facialHairCatalog.js';
import { EYEWEAR_CATALOG, getEyewear, setEyewear } from '@/rendering/traits/eyewearCatalog.js';   /* v2.3.2361 */
import { HAIR_CATALOG, getHair, setHair } from '@/rendering/traits/hairCatalog.js';
import { SKIN_CATALOG, SKIN_ROLL_CATALOG, PANTS_CATALOG, SHOES_CATALOG, getSkin, setSkin, getPants, setPants, getShoes, setShoes } from '@/rendering/playerSkins.js';
import { HAIR_COLOR_CATALOG, getHairColor, setHairColor } from '@/rendering/traits/hairColorCatalog.js';
import { HAT_COLOR_CATALOG, hatColorsFor, getHatColor, setHatColor } from '@/rendering/traits/hatColorCatalog.js';
import { eyewearColorsFor, getEyewearColor, setEyewearColor } from '@/rendering/traits/eyewearColorCatalog.js';   /* v2.3.2424 */
import { EYE_STYLE_CATALOG, EYE_STYLE_ROLL_CATALOG, getEyeStyle, setEyeStyle } from '@/rendering/traits/eyeStyleCatalog.js';   /* v2.3.2643; the roll v2.3.3589 */
import { SPECIES_CATALOG, getSpecies, setSpecies, speciesDefaultSkin, speciesDefaultEyes } from '@/rendering/traits/speciesCatalog.js';   /* v2.3.2682; speciesDefaultEyes v2.3.3589 */
import { EYE_COLOR_CATALOG, getEyeColor, setEyeColor } from '@/rendering/traits/eyeColorCatalog.js'; /* v2.3.1928 */
import { HEIGHT_CATALOG, DEFAULT_HEIGHT, getBuildHeight, setBuildHeight, getBuildFrame, wireHeight, wireFrame } from '@/rendering/traits/buildCatalog.js'; /* v2.3.1953; v2.3.1996: frame locked to medium — no FRAME_CATALOG/setBuildFrame here */
import { getShirtArt, getArt, artHasInk } from '@/rendering/traits/playerArt.js'; /* v2.3.1939; v2.3.1940 + pants/tattoo */
import { clearAllArt } from '@/rendering/traits/artOps.js';   /* v2.3.2114/2115: Reset and Randomize clear the painted art */
import { getPattern, setPattern, clearPatterns, randomPattern } from '@/rendering/traits/patternCatalog.js'; /* v2.3.1941; v2.3.2604 reset/randomize */
import { FACIALHAIR_COLOR_CATALOG, getFacialHairColor, setFacialHairColor } from '@/rendering/traits/facialHairColorCatalog.js';
import { SHIRT_CATALOG, getShirt, setShirt } from '@/rendering/traits/shirtCatalog.js';
import { SHIRT_COLOR_CATALOG, getShirtColor, setShirtColor } from '@/rendering/traits/shirtColorCatalog.js';
import { getEquip, setEquip, reconcileGearStash, migrateTier1Armor } from '@/rendering/gearCatalog.js';
import { wireGearWornSync } from '@/game/gearWornSync.js';
import { wireTorchCrackle, wireThemeMusic } from '@/game/splashAudio.js';
import { wireCharacterPortrait, wireSplashPrewarm, clampLongHairColor } from '@/game/characterCreatorEffects.js';
import { wireTownMusic } from '@/game/townMusic.js';
import { nextWeaponSlot } from '@/game/weaponSlots.js'; /* v2.3.1845: one weapon-cycle rotation */
import { prevWeaponSlot } from '@/game/weaponSlots.js'; /* v2.3.3711: the mouse wheel turned up, one weapon back */
import { pickSlot } from '@/game/weaponSlots.js'; /* v2.3.4154: the 1/2/3 keys and the weapon bar take up only a weapon you hold */
import { wheelStep } from '@/game/deskCombos.js'; /* v2.3.3711: the mouse wheel steps through your weapons */
import { isAbilitiesEnabled } from '@/data/abilities.js'; /* v2.3.3711: a click with the shield up bashes only where the worker casts abilities */
import { wireSpriteSheets } from '@/game/spriteSheets.js';
import { wireSlimeAudio } from '@/game/slimeAudio.js';
import { wireOrientationSync } from '@/game/orientationSync.js';
/* v2.3.765: combat helpers extracted behavior-frozen (docs/REBUILD-PLAN.md Phase 0). */
import { releasePeerDamage, addBuildProg, pushDmgPopup, monsterPopupY } from '@/game/combatHelpers.js';
import { isInstantHeal, pvpHealWaitMs, pvpHealWaitText, noteInstantHeal } from '@/game/fightFood.js'; /* v2.3.3133: one bite at a time in a fight with a player (v2.3.3260: in any fight) */
import { FARM_ITEM_NAMES, farmCropOfItem } from '@/data/farmCrops.js'; /* v2.3.3537: "Ate Carrot" -- every crop is food */
import { applyLocalRespawn } from '@/game/respawn.js'; /* v2.3.1822: stuck-dead watchdog */
import { warmStartHp, catchAllDies, refillPools } from '@/game/phoneDeath.js'; /* v2.3.4363: the phone never dies on its own word; one stand-up */
/* v2.3.2330: the SFX manifest loads once the loading gate has what it was
   waiting for -- see BT_AUDIO.unlock for why it no longer loads at the login
   door.  Called at EVERY site that arms the gate: the first cut hung it off the
   rejoin road's spinner chain only, and a brand-new character never loaded the
   manifest at all (measured: 0 of 37 files on the cold load, every first sound
   a one-off silence). */
function kickSfxAtGate(gate) {
  Promise.resolve(gate).catch(function () {}).then(function () {
    try { BT_AUDIO.loadSfxManifest(); } catch (e) {}
  });
}
/* v2.3.2334: the ZONE track (village.mp3, 2.2 MB in town) is the other download
   that used to race the sprite preload -- it started 1.3 s into the burst with
   482 sprite requests still queued behind it.  Its fetch now waits for the
   SAME gate as the SFX manifest above: the full preloadPlayerAssets() promise,
   network and bake, so the download and the decode land in the intro clip's
   remaining seconds with an idle connection and an idle CPU.  (Waiting for
   only the network half was tried first and put the decode under the bake,
   where a slow box tripped the watchdog's 8 s staleness expiry into a second
   fetch -- see the _zoneMusicGate note in gameDisplay.js.)  Called at every
   site that arms the gate, like kickSfxAtGate.  The session track is
   deliberately not here -- it belongs on the login screen (v2.3.1577) and
   asks for low fetch priority instead. */
function holdZoneMusicAtGate(gate) {
  try { BT_AUDIO.holdZoneMusicFor(gate); } catch (e) {}
}
/* v2.3.767: chat send + chat/emote handlers extracted behavior-frozen (REBUILD-PLAN Phase 2). */
import { sendChatMessage, setChatMoveSender } from '@/game/chat.js';   /* v2.3.3392: + /wave, /sit, /dance are moves */
import { subscribeMutes, subscribeBlocks } from '@/game/chatMute.js'; /* v2.3.1981; v2.3.4365: + subscribeBlocks */
/* v2.3.787: zone transitions (town exits, tile-9 return, dungeon entrance/exit)
   extracted behavior-frozen (REBUILD-PLAN Phase 6). */
import { handleZoneTransitions, changeZone } from '@/game/zoneTransitions.js';   /* v2.3.4651: + the one door (TRAPS §304) */
import { holdForAvatar, holdForAvatarAlso } from '@/game/avatarHold.js'; /* v2.3.3520: the straight-in road waits for your bro's pictures behind a veil; v2.3.3689: + the server's look's */
/* v2.3.789: desktop keyboard handlers extracted behavior-frozen (REBUILD-PLAN Phase 7). */
import { setupDesktopControls } from '@/game/desktopControls.js';
import { actionBus } from './mobile/actionBus.js'; /* v2.3.1562: quick-bar weapon swap */
import { dashboardPanelBus } from './mobile/dashboardPanelBus.js'; /* v2.3.1701: "is the bottom sheet open?" for the proximity dialogue */
/* v2.3.809: per-zone mechanics extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 1). */
import { updateZoneMechanics } from '@/game/zoneMechanics.js';
/* v2.3.810: dungeon wave progression extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 2). */
import { updateDungeonWaves } from '@/game/dungeonWaves.js';
/* v2.3.811: monster AI + player-melee block extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 3). */
import { updateMonsterCombat } from '@/game/monsterCombat.js';
/* v2.3.812: ground-loot pickup block extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 4). */
import { updateGroundLootPickup } from '@/game/groundLoot.js';
/* v2.3.813: arrow + slime projectile sims extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 5). */
import { updateArrows, updateSlimeProjectiles } from '@/game/projectiles.js';
/* v2.3.814: pre-render visual-system updates extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 6). */
import { updateVisualSystems } from '@/game/visualSystems.js';
/* v2.3.815: per-frame state-cleanup block extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 7). */
import { updateStateCleanup } from '@/game/stateCleanup.js';
/* v2.3.816: render dispatch + sim/render perf split extracted behavior-frozen (REBUILD-PLAN Phase 8, slice 8). */
import { renderFrame } from '@/game/renderFrame.js';
import { runAfterFrame } from '@/ui/afterFrame.js';   /* v2.3.4360 */
import { worldViewport } from '@/game/worldViewport.js'; /* v2.3.1768b */
/* v2.3.817: §5.8 contextual dodge/lunge/retreat cluster extracted behavior-frozen. */
import { triggerContextualDodge, dodgeWindowMs } from '@/game/dodge.js';   /* v2.3.2916: + the roll window, shared with the broadcast */
import { elemMoveMult, gustStep, wobbleTurn } from '@/game/elemHits.js';   /* v2.3.2996: a snowman's chill, a slime's hold, a mummy's gust */
import { updateWheelSwim, isWheelSwimming, wheelSwimMult, swimGlide, swimNote, SWIM_NOTE, SWIM_NOTE_COLOR } from '@/game/wheelSwim.js';   /* v2.3.3003: swimming in the Wheel */
import { quietOn, keepaliveDue } from '@/game/quietPhone.js';   /* v2.3.3254: the quiet phone -- keepalives and the harvest heartbeat only when needed */
import { updateSprint, sprintMult, sprintHoldsRegen, sprintDust, sprintOutBreathTurn, stopSprint } from '@/game/sprint.js';
import { rideMult, rideCheck, isRiding, rideFeel, rideStepped, rideLineDue } from '@/game/ride.js';   /* v2.3.3776: the skateboard (server/src/ride.js); v2.3.5440: its push start and roll-off */
import { followCamera } from '@/game/cameraFollow.js';   /* v2.3.6660: the view follows your step, not your speed (card GR part 2) */
import { makeFrameClock, frameSmoothOn } from '@/game/frameClock.js';   /* v2.3.4400: a steady step on a steady screen */
import { laneKnob } from '@/game/drawLanes.js';   /* v2.3.5233 (card O PR 13): the step's cap is the lane's */
/* the longest step one frame may move the world: three of the lane's frames
   (laneKnob('step'): 50 ms at 60, 100 at 30); the clock and the clamp read it */
function _stepCapMs() { try { const v = Number(laneKnob('step')); return v > 0 ? v : 50; } catch (e) { return 50; } }
import { framePaceOn, makeFramePacer, noteDrawn, whenDrawn, beforeDraw, runBeforeDraw } from '@/game/framePacer.js';   /* v2.3.4400: a steady rate on a screen the game cannot keep up with */
import { makeFrameSteps } from '@/game/frameSteps.js';   /* v2.3.5340: the frame as named steps (grand plan 5.4, card M) */
import { stickDrive, stickFrame, stickAnalog, stickLift, stickFrom, tapPushLand, weaponPreviewOn } from '@/game/stickZones.js'; import { leftStickShown, leftStickOpacity } from '@/game/stickShow.js'; import { stickCleanLive } from './panels/padSpot.js';   /* v2.3.6927: the left stick leaves no ghost when the thumb stops (card OG part 39) */   /* v2.3.7021: Settings' Sprint, tap then push (card SPR part 2) */ import { sprintTiredSay } from './panels/SprintButton.jsx';   /* v2.3.6545: the rim's sprint refused for stamina says what the button said (card CT item 6) */ import { latchHolds, twoButtonsLive } from '@/game/latch.js'; import { twoButtonPress, twoButtonRelease, twoButtonSlide } from '@/game/freeAttack.js'; import { ctxButtonsLive, ctxHarvestLive, ctxTap, ctxSkillOf } from '@/game/contextButton.js'; import { ContextButton, ctxButtonFrame } from './panels/ContextButton.jsx'; import { thumbFrame } from '@/game/thumbGlue.js';   /* v2.3.6549 */ import { discFrame, discPress, discMove, discLift, discLiftMissed, discLook } from '@/game/rangedStick.js';   /* v2.3.6649: discLiftMissed, the stick's lift the page missed */   /* v2.3.6648: the two buttons' Attack is a latch with a sword, a stick with a bow or a staff (card PAD part 13) */   /* v2.3.6550: the button under the thing, mode 5 (card CT part 17) */   /* v2.3.6547: Attack's press in the two buttons (card CT item 8) */   /* v2.3.6541: the two buttons' left stick (`?manual=5`, card CT PR 2), and the frame's step `input`; v2.3.6542: their Attack, a latch (PR 3) */
import { sw, swHas, pageAddress } from '@/game/switches.js';   /* v2.3.5340: the page's one reader of its switches (`?framesteps=0`); v2.3.5342: every read of the address */
import { accTrack } from '@/game/accuracy.js';   /* v2.3.4545: the shot counts that ride the track */
import { noteMade } from '@/debug/madeLog.js';   /* v2.3.4400: a job between frames says its name and its time */
import { setStripPlay } from '@/rendering/zoneTextures.js';   /* v2.3.4400: a look that loads as you walk is unpacked between frames */
import { rideGround } from '@/game/rideGround.js';   /* v2.3.3776: where a board rolls */   /* v2.3.3006: the sprint (button right of the movement stick, Shift on a keyboard); v2.3.3015: + its push-off dust; v2.3.3475: + the run-out's grunt/breath turn */
import { updateMonsterNoises } from '@/game/monsterNoises.js';   /* v2.3.3340: the monsters chasing you call now and then */
import { renderDpr, noteCanvasCss } from '@/game/renderRes.js';   /* v2.3.3339: ?res= and the speed test; v2.3.5140: + the pixel budget */
import { climbBegin, climbSteer, climbSpeed, climbTick, riseSolidAt } from '@/game/climbActions.js';   /* v2.3.3994: the lagoon's climb and its faces (`?climb=1`) */
import { tickJump, landJump } from '@/game/jumpActions.js';   /* v2.3.3017: jumping (X on a keyboard; v2.3.3105: a tap on the right stick -- v2.3.3712: no longer, so triggerJump is the button's alone) */
import { rightTapBusy, tapFreeMaxMs, tapActIcon, attackingNow, tapPending, settleTapPress, requestTapAttack } from '@/game/tapJump.js';   /* v2.3.3105: a tap jumps only when nothing else wants it; v2.3.3145: and is not an attack until it is one; v2.3.3712: it attacks once now, never jumps */
import { manualOn, tapLockOn, mcSwipes, mcPressIdle, mcBowSling, mcShotAngle, mcSwipeStart, mcSwipeMove, mcSwipeEnd, mcWasQuick, mcAssist, mcAskShot, mcAbort, mcMeleeAsk, mcSwingWaiting, mcSwingDone, mcReadyIn, mcTakeArmed, mcArmToggle, mcArmed, mcShoots } from '@/game/manualCombat.js';   /* v2.3.4395: manual combat (`?manual=1`): every attack is a swipe, no chosen lock */
import { bowRangeMult as mcBowRangeMult, staffRangeMult as mcStaffRangeMult } from '@/data/gameSystems.js';   /* v2.3.4395: how far a quick flick's help reaches */
import { lockShotPoint as mcShotPoint } from '@/game/combatHelpers.js';
import { interactKind } from '@/game/desktopControls.js';   /* v2.3.3105: what E (and now a tap on the right stick) does here; v2.3.4105: talkBeforeDoor retired (E never talks) */
import { jumpAirborne, overLow, jumpLatched, jumpLatch, landedOver, flipBoost } from '@/game/jump.js';         /* v2.3.3017: ...and the low things it clears; v2.3.3499: a crossing once begun stays begun */
import NmlBadge from '@/ui/mobile/NmlBadge.jsx';   /* v2.3.3107: No man's land's badge (v2.3.3629: beside the minimap's name plate) */
import DeathCard from '@/ui/mobile/DeathCard.jsx';   /* v2.3.3817: "You died", what killed you, back in BroTown in N */
import NmlAskCard from '@/ui/mobile/NmlAskCard.jsx';   /* v2.3.3253: "Attack <name>?" -- Attack / Party / Ignore (v2.3.4988: + Trade on a tap's) */
import { nmlAsk, nmlAskOn, nmlAim } from '@/game/nmlAsk.js';   /* v2.3.3253: a tap in No man's land asks first; v2.3.3528: about the one who attacked you too */
import ElemStatusChips from '@/ui/ElemStatusChips.jsx';   /* v2.3.2996: their chips, on their own clock */
import { TrapButton } from '@/ui/panels/TrapButton.jsx';   /* v2.3.3120: the TRAP pop-up */
import { TrapCatchCard } from '@/ui/panels/TrapCatchCard.jsx';   /* v2.3.3120: a new pet's card */
import { NewMonsterCard } from '@/ui/panels/NewMonsterCard.jsx';   /* v2.3.3336: NEW MONSTER, a tap opens its codex page */
import { AchievementBanner } from '@/ui/panels/AchievementBanner.jsx';   /* v2.3.3527: a big achievement's banner, outside the wrap beside QuestCoach */
import { FishWeighCard } from '@/ui/panels/FishWeighCard.jsx';   /* v2.3.4036: a fish's weigh-in, at the banner's spot */
import { activePet } from '@/game/petBook.js';   /* v2.3.3120: the pet out with you is the record's */
import { beastmasterOn } from '@/game/trapping.js';   /* v2.3.3121: Beastmaster Bro stands only against a worker that knows his quests */
/* v2.3.819: swing/special/shield action bodies extracted; component keeps thin useCallback wrappers. */
import { swingAttack, specialAttack, elementBurst } from '@/game/playerActions.js'; /* v2.3.2242: raiseShield superseded by game/shieldToggle.js */
/* v2.3.1733: stamina abilities (Shield Bash / Whirlwind) — PR 5 of the
   combat overhaul.  The cast bodies live in @/game/abilities.js for the
   same reason the swing bodies do; this component keeps thin wrappers. */
import { castAbility, abilityStatus, resolveCastAngle, BASH_POSE_MS, maybeSwordDash,
  applyAbilityStrike, tickWhirlWindup /* v2.3.2824 */, DASH_STEP_PX, DASH_MAX_STEP_PX, DASH_STOP_PX, DASH_MAX_REACH_PX } from '@/game/abilities.js'; /* v2.3.2258: the sword's opening lunge; v2.3.2260: it strikes on arrival */
/* v2.3.841: extraction + fishing/cooking/wood/mining reward bodies extracted; component keeps thin useCallback wrappers. */
import { startExtraction, succeedExtraction, applyCookingResult, tickGatherHits } from '@/game/lifeSkillRewards.js'; /* tickGatherHits v2.3.2956 */
import { harvestTo } from '@/game/harvestDoor.js';   /* v2.3.5219: the one writer of S._extraction (card L PR 5) */
/* v2.3.842: emote + building-entry interaction bodies extracted; component keeps thin useCallback wrappers. */
import { cue, cueLater } from '@/game/eventSounds.js';   /* v2.3.3343: the missing sounds, from recordings already in the game */
import '@/game/soundStudio.js';   /* v2.3.3523: the sound studio's "heard just now" and its way in (the Test panel, ?sounds) */
import { tickWaterAmbience } from '@/game/waterAmbience.js';   /* v2.3.3343: the river heard on its banks */
import { tickTownAmbience } from '@/game/townAmbience.js';   /* v2.3.3434: the forge heard at work */
import { tickMoveSounds, tickDanceMusic } from '@/game/moveSounds.js';   /* v2.3.3434: the emotes and moves heard; v2.3.3462: your dance's beat */
import { tickHeartbeat } from '@/game/ownSounds.js';   /* v2.3.3462: the owner's heartbeat under a quarter of your health */
import { npcSpeaks } from '@/game/npcVoices.js';   /* v2.3.3462: the townsfolk's voices (v2.3.3664: a talk and a quest taken only) */
import { tickAmbientBeds } from '@/game/ambientBeds.js';   /* v2.3.3462: the sea, BroTown's crowd and a fire's crackle */
import { tickRideSound } from '@/game/rideSound.js';   /* v2.3.3791: the skateboard rolling */
import { sendEmote as sendEmoteImpl, enterBuilding as enterBuildingImpl, enterWheelDoor, sendMove as sendMoveImpl, updateOwnEmote, updatePeerEmotes, movesLive } from '@/game/interactions.js';   /* v2.3.3258: + a keeper opens his building; v2.3.3392: + your bro moves */
/* v2.3.784: connection lifecycle extracted behavior-frozen (REBUILD-PLAN Phase 5);
   the Phase-4 dispatcher is now consumed by wsClient.js, not here. */
import { setupWebSocket } from '@/networking/wsClient.js';
import { updateTownsfolkReactions } from '@/game/townsfolkReact.js';   /* v2.3.3394: the townsfolk join in */
import { waitForServerReady, installWorldHold } from '@/networking/serverReady.js'; /* v2.3.2439: the world waits for the server */
import { MONSTER_VARIANTS, isIntangible } from '@/data/monsterVariants.js'; /* isIntangible: v2.3.2244 */
import { shardByKey } from '@/data/shards.js';

/* Destructure everything from DATA — the component body references 100+ symbols */
const {
  TILE, TOWN_SPAWN, PLAYER_COLORS, ZONES, ELEMENTS, TOWN_BUILDINGS, TOWN_EXITS, WORLDVIEW_EXITS, BLOCK_ARC_HALF,
  BLACKSMITH_TIERS, WOODWORKING_TIERS, WEAPON_TYPES, RARITY_TIERS, BT_AUDIO,   /* v2.3.3527: BT_ACHIEVEMENTS gone (the checker below) */
  BUILDINGS, NPC_DATA, TILE_SOLID, TILE_COLORS,
  updateZoneDimensions,
  STAT_POINTS_PER_LEVEL, LEVEL_CAP, GEAR_STAT_REQ,
  REFORGE_BONUSES, GEM_CUT_TIERS, COOKING_RECIPES,
  EMOTES, TEXT_EMOTES, MKT_CATEGORIES,
  PET_EVOLUTION_TIERS, FURNITURE_RECIPES,
  DUNGEON_TERRAIN_PACKS, DUNGEON_MONSTER_PACKS,
  MASKS, MINIGAME_REWARDS,
  QUEST_CHAINS, QUEST_STATUS, REPUTATION,
  CLAN_COLORS, CLAN_CREATE_COST, CLAN_MAX_MEMBERS, CLAN_LOGO_SIZE, CLAN_TAG_MAX, CLAN_NAME_MAX,
  createMonster, createDefaultRpg, createDefaultLifeSkills, migrateLifeSkills,
  recalcDerived, getActiveWeapon, meleeSwingSfx, calcWeaponDmg, calcCritChance, calcCritMult,
  calcDisplayDmgRange, calcDisplayDps, /* v2.3.2259: the two readouts the item card promises, on the autotest surface */
  getWeaponCritStat, awardWeaponXp, migrateWeaponT2,
  migrateDefenseT2, awardDefenseXp, getDefenseBlockBonus, getIronSkinReduction, getBlockStaminaMult,
  migrateGrids, getConditioningFlat, migrateUniformT2,
  /* v2.3.1697: getArmorHp dropped from the import — armor stopped folding
     into maxHp this version, and nothing in this file called it anyway. */
  calcMoveSpeed, calcMaxHp, calcMaxStam, calcMaxMana, calcBlockReduction,
  calcSpecialDmg, rollPassiveDodge,
  xpRequired, monsterStat, createDefaultCompStats,
  applyStatus, tickStatuses, getOldestStatusElement,
  lookupCollision, resolveCollision, getEffectiveness,
  getTileColor, generateZoneMap, spawnMonstersForZone, spawnGatherNodes, createGatherNode,
  drawMask, getStatVisuals, createDefaultClan,
  awardSkillXp, addLifeSkillXp, addResource, getResource, skillXpRequired,
  createPet,
  rollReforgeBonus, hardenChance,
  getShieldBonus, getShieldStats, getAmuletBonus,
  getSalvageReturns, getAmuletSalvageReturns, gemExtractCost,
  getDungeonCreatorUnlocks, validateCustomDungeon, createDefaultDungeonConfig,
  hasUnlock, getNpcQuest, /* v2.3.3047: npcHasQuestChain (v2.3.1773) no longer read -- all done wears nothing */
  discoverMonster, discoverMaterial, discoverZone, discoverCollision,
  getGuildRank, getGuildQuest, GUILD_RANKS, GUILD_QUESTS, SKILL_GUILDS,
  meetsStatReq, meetsGearReq, getGearStatReq, STAT_LABELS,
  LIFE_SKILLS, RESOURCE_TIERS, DEPTH_CONFIG, DEPTH_TIERS,
  FISHING_TIERS, WOODCUTTING_TIERS, MINING_TIERS,
  ZONE_RESOURCES, GEM_DROP_RATES, GOLD_NUGGET_DROP,
  AMULET_TIERS, AMULET_GEM_STATS, SHIELD_GEM_STATS,
  NUGGETS_PER_BAR, SALVAGE_RETURN_RATE, GEM_EXTRACT_BASE_COST,
  ELEMENT_FLAVOR, flavorName, canAccessDepth,
  GAMBLE_WIN_CHANCE, GAMBLE_MIN_BET, GAMBLE_MAX_BET,
  JACKPOT_HOUSE_CUT, JACKPOT_MIN_DEPOSIT,
  QUEST_AP_REWARD,   /* v2.3.3527: RARE_DROP_CHANCE / RARE_DROP_ITEMS gone (monsterCombat.js) */
  FEEDBACK_CATEGORIES, FEEDBACK_TOPICS,
  ARENA_ENTRY_FEE, ARENA_BET_MIN, ARENA_BET_MAX,
  ARENA_WIN_REWARD, ARENA_POLL_INTERVAL, ARENA_IDLE_POLL_INTERVAL,

  SLED_WOOD_COST, SLED_SPEED_MULT, SLED_DURATION,
  SNOWBALL_DMG_BASE, SNOWBALL_STUN_MS, SNOWBALL_CD, SNOWBALL_RANGE, SNOWBALL_SPEED,
  SNOWMAN_AGGRO_RADIUS, SNOWMAN_DURATION, SNOWMAN_SNOW_COST,
  TIDE_CYCLE_MS, RAFT_WOOD_COST, RAFT_WATER_SPEED, SWIM_SPEED_MULT,
  TORCH_WOOD_COST, TORCH_DURATION, TORCH_RADIUS_BASE, DARKNESS_RADIUS, ECHO_AGGRO_MULT,
  THREAT_BASE_DURATION, THREAT_PER_LEVEL_DIFF, THREAT_COOLDOWN,
  GUARD_CONFISCATION_TIME, GUARD_GOLD_LEVY,
  DIVE_MAX_AIR, DIVE_AIR_DRAIN, DIVE_AIR_REFILL, DIVE_DAMAGE_RATE,
  SPEED, ANIM_LERP, SAFE_ZONE_RADIUS, RESPAWN_INVULN,
  RESPAWN_BASE, RESPAWN_ESCALATE, RESPAWN_ESCALATE_WINDOW, RESPAWN_MAX,
  DEATH_SCATTER_RECOVERY, WEAPON_STASH_MAX,
  FARM_PLOT_MAX, WELL_RESTED_DURATION, WELL_RESTED_XP_MULT, HOUSE_SLEEP_MS,
  STATUS_DEFS, ARCHETYPES, COLLISION_TABLE,
  SWING_COOLDOWN, SWING_RANGE, SWING_ARC, SPECIAL_ATK_MULT,
  RESONANCE_WINDOW_RATIO, RESONANCE_STREAK_WINDOW_MS,
  LUNGE_DIRECTION_THRESHOLD, LUNGE_STAMINA_FRACTION, LUNGE_DAMAGE_MULT,
  LUNGE_DASH_FRAMES, LUNGE_DASH_PX_PER_FRAME, LUNGE_IFRAMES_MS,
  RETREAT_SHOT_STAMINA_FRACTION, RETREAT_SHOT_DAMAGE_MULT, RETREAT_STAFF_CONE_RAD,
  spawnWeaponHitFX, spawnElementStatusFX, getElementDeathFX, getCollisionDeathFX,
  MKT_TIERS, MKT_WOOD_TIERS, createMktOrder, matchMktOrders, estimateMktPrice,
  hasDungeonClear, getMaxDepth,
  discoveredCollisions, discoveredMonsters, discoveredMaterials, visitedZones,
  computeOpenDelay, EXTRACT_WINDOW_MS, EXTRACT_CANCEL_R,
} = DATA;

import { _regenerator, _regeneratorDefine2, _asyncToGenerator, _typeof, _slicedToArray, _toConsumableArray, _objectSpread, _defineProperty, _toPropertyKey, _toPrimitive, ownKeys, _arrayWithHoles, _iterableToArrayLimit, _unsupportedIterableToArray, _arrayLikeToArray, _nonIterableRest, _arrayWithoutHoles, _iterableToArray, _nonIterableSpread, _createForOfIteratorHelper, asyncGeneratorStep } from '@/lib/babelHelpers.js';
import { SpriteHpBar } from './SpriteHpBar.jsx'; /* v2.3.1273: owner's HP-bar art (desktop HUD row) */
import { navSlotSize, bandFootprint, DASH_GAP, LAND_FOLD_CHIP_W, deskFoldStripW, bandBlockFor } from './mobile/sheet/sheetGeometry.js'; /* v2.3.1283; v2.3.1290 bar-height canvas; v2.3.1325 slot-derived bar; v2.3.1560 two-row band; v2.3.1635 three-row band; v2.3.1636 columns row; v2.3.2156 one footprint for resize + watchdog */
import { ctlLandscape, bandSideways } from './mobile/bandSideways.js'; /* v2.3.4152: the controls' sideways geometry over a folded band; v2.3.7117: + bandSideways, the side panels' */
import { sidePanelsBus, sidePanelsBox, sidePanelsWanted } from '@/game/sidePanels.js'; /* v2.3.7117: a phone on its side, the band open: two side panels (card OG part 43) */
import { playIsLandscape, winVw, winVh } from './mobile/playViewport.js'; /* v2.3.2156: the data-orient stamp + the isLandscape seed */
import { resolveDashSide, screenAngle } from '../game/dashSidePref.js'; /* v2.3.2177: which edge the landscape dashboard takes, and the player's pin */
import { dashMinBus } from './mobile/dashMinBus.js'; /* v2.3.2119: folded band = identity row only */
import { stampSheetH, sheetPx } from './mobile/sheetStamp.js'; /* v2.3.2197: --sheet-h joins --dash-h under resize() + the watchdog */
import { recolorEnabled } from '@/rendering/traits/recolorOptions.js';
import { mayAsk } from '@/game/lootAsk.js';   /* v2.3.4364: the hand's "may I ask", the pet's too */
import { buildingPropNear, zoneBlockers } from '@/data/worldProps.js'; /* v2.3.1778: building doors; v2.3.2748: + the footprints your feet stop at */
import { isWheelTrialZone, footstepSurface, setWheelArrival } from '@/game/worldTrial.js';   /* v2.3.2975: Mayor Bro in the Wheel's Brotown; v2.3.3574: + the spot a recovery reload puts you back on */
import { wheelDoorAt, enterWheelDungeon, wheelDungeonDoorLine } from '@/game/wheelDungeons.js';   /* v2.3.3016: the Wheel's dungeons, at its landmarks; v2.3.3573: + a party dungeon's line */
import { wheelObjectsInfo, wheelWaterAt } from '@/game/wheelTrial.js';
import { PET_FETCH, petFetchStep, petFetchState, petFetchHolds, petPlaceBad } from '@/game/petFetch.js';   /* v2.3.3806: the pet's fetch; v2.3.4388: petPlaceBad */
import { wheelTownDoorAt, wheelTownDoors } from '@/game/wheelTownDoors.js';
import { stallTownOn, stallMayorAt, folkSpotAt, folkHasStall } from '@/game/stallTownPage.js';   /* v2.3.7060: the stall town, a preview (card STL); v2.3.7163: who has a stall (card ART) */
import { noticeboardAt, noticeboardAtCss } from '@/game/wheelNoticeboard.js';   /* v2.3.3899: the town board is on the square's noticeboard */
import { mayorSaysNext } from '@/game/mayorTalk.js';   /* v2.3.3899: Mayor Bro always talks */
import { FARM_BEDS, FARM_BED_REACH } from '@/data/farmLayout.js';   /* v2.3.3136: the farm you walk */
import { warpToFarm } from '@/game/farmTrip.js';   /* v2.3.3136: the way onto it waits for it; v2.3.4366: the buildings' one warp, which holds */
import { startFarmStep, tickFarmGround, tapTownPlotAtCss, townPlotAtCss, farmMovesZone } from '@/game/townWork.js';   /* v2.3.7005: a plot of the town too (card FRM PR 5); startFarmStep is game/farmWalk.js's (v2.3.3136: a bed worked where it lies), passed on by townWork.js so BroTown.jsx keeps its four-lines line */
import { bedAt, farmExCode } from '@/game/farmWork.js';
import { FarmBedPrompt } from '@/ui/mobile/FarmBedPrompt.jsx';   /* v2.3.3136 */
import { folkDisplayName } from '@/data/folkNames.js';   /* v2.3.4048: the townsfolk's nicknames, where a player reads one */
import { WHEEL_TOWNSFOLK, WHEEL_HALLS, WHEEL_KEEPERS, wheelBuildingIcon } from '@/data/wheelBuildingDoors.js';   /* v2.3.3032: the Wheel's buildings have doors; v2.3.3066: + its halls; v2.3.3258: + its keepers; v2.3.3522: + each one's picture */
import { heapBurnStep } from '@/game/heapBurn.js'; /* v2.3.3748: a burning heap sets you on fire */
import { burningAt } from '@/rendering/buildingFire.js'; /* v2.3.3748: ...where its pieces burn */
import { playerGroundDy, preloadTraits } from '@/rendering/systems/entityRenderer.js'; /* v2.3.2748: how far below your position your boots are; v2.3.3689: + the head pieces' preload, again for the server's look */
import { deskWords, onComputer } from '@/game/deskWords.js';   /* v2.3.3615: "tap" reads "click" on a computer */
import { tooFarWord, tooFarPlace } from '@/game/tooFar.js';   /* v2.3.3990: "Too far away" over a resource out of reach */
import { idleChatMay, idleChatTimer, inTownAt } from '@/game/townChatter.js';   /* v2.3.4040: the townsfolk's idle lines: in town, near, rarely */
import QuestCard from '@/ui/QuestCard.jsx';   /* v2.3.3918: the pinned quest card, top left */
import CharacterHud from '@/ui/hud/CharacterHud.jsx'; import { hudColumnStyle } from '@/ui/hud/hudColumn.js';   /* v2.3.6781: the character HUD above it, and the status column's place */
import { fineInput, computerFrame } from '../game/deviceProfile.js';   /* v2.3.4804: the device profile */
import { act } from '@/game/actions.js';   /* v2.3.5192: the page's requests leave through the action door (card K PR 7, the last of the family) */
import { dashInspectLive, inspectIsWindow, dashInspectCheck } from '@/game/dashInspect.js';   /* v2.3.6926: a tapped player in the band, not a window (card OG part 5) */
import { ui2FrameOn } from './mobile/ui2Frame.js';   /* v2.3.6926: the new frame keeps today's pop-up */

/* ═══ v2.3.2062: THE MANA DRAUGHT'S FLOOR, IN CLIENT FRAMES ═══
 * The server holds the surge as a flat amount PER REGEN TICK (660 ms); this
 * loop runs per FRAME. Converting here rather than shipping a second constant
 * means the two cannot drift: the number itself is the server's, mirrored onto
 * S._manaFlat by wsClient, and all this does is spread it across the frames in
 * a tick. Returns 0 when the buff is not up or the server never sent one, so a
 * cooked meal -- which sets the same timer with no flat amount -- falls through
 * to the ordinary multiplier path untouched.
 * Prediction only: the worker's player_state is the truth, and this exists so
 * the bar climbs smoothly between echoes rather than stepping. */
var MANA_SURGE_TICK_MS = 660;   /* server: REGEN_TICKS x TICK_RATE */
var MANA_SURGE_FPS = 60;
function manaSurgePerFrame(S, active) {
  if (!active) return 0;
  var flat = Number(S && S._manaFlat);
  if (!(flat >= 1 && flat <= 200)) return 0;   /* same bound the server reads */
  return flat / (MANA_SURGE_TICK_MS / 1000) / MANA_SURGE_FPS;
}

/* Expose all exports as globals for the pre-transpiled code.
   The original index.html had everything in one scope; this bridges the gap. */
Object.assign(globalThis, DATA);
Object.assign(globalThis, { wsrvUrl, getBtPlayerId, getBtPassphrase, generatePassphrase, passphraseToId });
/* BT_API_BASE etc from networking — derive fresh each time */
var BT_API_BASE = (window.BROTOWN_WS_URL || 'wss://api.brotown.net').replace('wss://', 'https://').replace('ws://', 'http://');   /* v2.3.2446: see networking/index.js */
Object.assign(globalThis, { BT_API_BASE });   /* v2.3.4672: the Supabase globals (SUPA_URL, SUPA_KEY, supa) are gone */
Object.assign(globalThis, { _regenerator, _regeneratorDefine2, _asyncToGenerator, _typeof, _slicedToArray, _toConsumableArray, _objectSpread, _defineProperty, _toPropertyKey, _toPrimitive, ownKeys, _arrayWithHoles, _iterableToArrayLimit, _unsupportedIterableToArray, _arrayLikeToArray, _nonIterableRest, _arrayWithoutHoles, _iterableToArray, _nonIterableSpread, _createForOfIteratorHelper, asyncGeneratorStep });

/* ── v2.3.1448: tap-to-open resource menu ──────────────────────────
   Owner: "only when a user touches the resource on screen does the
   resource extraction menu pop up.  If they try to extract while too
   far away a message pops up that says they're too far away."

   Two helpers shared by the per-frame proximity scan, the canvas tap
   hit-test and the desktop E key, so "in reach" and "which resource
   is under my finger" are each defined ONCE.

   nodeReachDist: the distance the reach test uses, or null when the
   node is out of reach.

   v2.3.1450 (owner: "the 'too far away' is based on a location that's
   too far down (south) — sometimes you can be standing right on top of
   the resource and it'll say you're too far away.  Make the distance be
   based on the perimeter as if you were standing directly on where the
   resource sprite is located"):  RIGHT.  Trees and ore veins anchor at
   y=1.0, so `node.y` is the BOTTOM of the art and the whole sprite lives
   NORTH of it — a tier-10 tree is ~395 px tall, so standing in the
   middle of its trunk put you ~200 px from the point the old test
   measured to, i.e. "too far away" while visibly on top of it.  Ore was
   worse: a 42 px circle one tile north of the base, against 132+ px of
   rock art.  The reach is now measured to the sprite's PERIMETER (0 when
   you're standing inside the art) with a small pad, so anywhere on or
   just beside the resource counts.  The old anchor-radius tests are kept
   as a floor underneath so nothing that used to be reachable stopped
   being reachable — this change only ever ADDS reach. */
/* ═══ v2.3.1704: THE DEMO'S FREE BLOCK ═══
   Owner: "make it so holding shield doesn't drain energy.  I need to figure
   out what to do with that.  For the demo I want you to be able to block as
   much as you want."
   One named flag rather than deleted code, because the owner said they still
   have to decide what stamina is FOR — this is a suspension, not a verdict.
   Its twin is BLOCK_COSTS_STAMINA in server/src/index.js, and the worker is
   the side that actually owns stamina, so flip both together or the bar will
   drain on the server while the client thinks it is full. */
/* ═══ v2.3.1731: DELIBERATELY STILL false, and no longer a straight twin ═══
   The server's flag went back to TRUE this version.  These two are not the
   same switch any more, so do NOT "fix" this to match it.
   The SERVER charges per BLOCKED HIT (10 stamina, at the melee site).  THIS
   flag drives something different: a drain-while-HELD on the legacy
   client-authoritative path, which runs only in client-driven zones (town
   and the hubs — where nothing attacks you).  A hold tax punishes the player
   who raises early and reads the fight, which is the exact behaviour the
   v2.3.1730 wind-ups exist to teach, so it stays off on purpose.
   The auto-release-at-zero it also gates is not lost: the server owns the
   guard break now, and its flag is on. */
var BLOCK_COSTS_STAMINA = false;

var NODE_REACH_PAD = 56;   /* px of slack outside the sprite box */

/* v2.3.1913: how long a character may sit with no player input before the
   page hangs up (owner: "Game should be logging out characters after 2
   mins").  Kept equal to the worker's IDLE_TIMEOUT_MS (server/src/index.js)
   and to the AWAY flag's threshold below -- three names for one deadline,
   and they must not drift apart. */
var IDLE_LOGOUT_MS = 120000;

/* The node's art box in WORLD px.  Prefers the renderer's live Pixi
   sprite (exact bounds, anchor and tier scale); falls back to nominal
   art sizes for the procedural campfire and for the frame or two before
   a sprite exists.  Shared by the reach test and the tap hit-test so
   "where the resource is" is defined ONCE. */
function nodeWorldBox(S, n) {
  if (!n) return null;
  var spr = n._pixiSprite;
  var w, h, ax, ay, wx, wy;
  if (spr && !spr.destroyed && spr.width > 2 && spr.height > 2) {
    w = spr.width; h = spr.height;
    ax = spr.anchor ? spr.anchor.x : 0.5;
    ay = spr.anchor ? spr.anchor.y : 0.5;
    wx = typeof spr.x === 'number' ? spr.x : n.x;
    wy = typeof spr.y === 'number' ? spr.y : n.y;
  } else if (n.nodeType === 'campfire') {
    /* v2.3.2846: the pixel campfire (rendering/campfireFx.js) on a flat zone:
       logs ~56 wide, the front ends ~12 below the ground point, the flame's tip
       ~55 above it.  Was 56x40 for the vector fire's glow and 21 px flames. */
    w = 64; h = 70; ax = 0.5; ay = 0.82; wx = n.x; wy = n.y;
  } else if (n.nodeType === 'tree') {
    /* v2.3.3345: its wood's own picture, before the sprite exists */
    var _g = treeGeom(n);
    return { l: _g.left, r: _g.right, t: _g.top, b: _g.bottom };
  } else if (n.nodeType === 'oreVein') {
    /* v2.3.3345: and a vein its metal's own rock */
    var _og = oreGeom(n);
    return { l: _og.left, r: _og.right, t: _og.top, b: _og.bottom };
  } else {
    var _ts = Math.min(10, Math.max(1, Math.ceil((n.gatherLvl || 1) / 10)));
    h = (n.nodeType === 'tree' ? 168 : 132) * (1 + (_ts - 1) * 0.15);
    w = h * 0.8;
    ax = 0.5;
    ay = n.nodeType === 'fishSpot' ? 0.5 : 1.0;
    wx = n.x; wy = n.y;
  }
  return {
    l: wx - w * ax, r: wx + w * (1 - ax),
    t: wy - h * ay, b: wy + h * (1 - ay),
  };
}

/* v2.3.1500 (owner): "make the player unable to walk over ore to mine, just
   the base of trees ... and make ponds unwalkable."

   v2.3.1501: MEASURED FROM THE SPRITE BOX, not from the node anchor.  The
   first cut centred every shape on (n.x, n.y) and got ponds right and ore and
   trees badly wrong, because a pond's art is centred on its anchor while ore
   and tree art is anchored at the BASE and drawn upward.  A flat footprint at
   the anchor therefore matched sideways and blocked nothing at all from the
   north: tools/qa/qa-node-collision.mjs walked the player to within 30px of a
   tier-1 vein whose rock is 132px tall, i.e. straight through it, and 28px into
   a tree through both trunk and canopy.  The owner spotted it immediately and
   guessed the cause exactly ("where the image sits relative to where you're
   measuring from").  Everything below is derived from b.t/b.b/b.l/b.r so the
   anchor convention cannot matter again.

   Ellipses rather than the box: the movement code resolves each axis
   separately, so a box catches on its corners and an ellipse lets you round it.

   ORE blocks its whole drawn body -- the owner does not want it stood on.  That
   puts the old "stand here" marker (one tile north) inside the blocker, so the
   marker moves to the north edge of the art; mining reach is unaffected because
   nodeReachDist measures from the sprite PERIMETER first and only falls back to
   the marker radius.  TREES block a trunk-sized column at the foot only, per
   the owner, so you walk under the canopy -- which now draws in front of you.
   PONDS block the whole pool.  The campfire is deliberately absent: you cook
   standing on it. */
/* Fraction of each texture's CANVAS that the artwork actually occupies,
   measured off the source webp (see tools/qa/qa-node-collision.mjs).  This is
   the second half of the same lesson: even after measuring from the sprite BOX
   rather than the node anchor, the box is mostly empty and each type fills a
   different part of it.  The ore rock floats in the upper middle of its canvas
   and its base sits 35px ABOVE the node anchor at tier 1; the pond is a shallow
   ellipse across the middle; the tree fills a tall wedge whose trunk is a
   narrow column at the bottom.  Sizing collision off the canvas therefore
   over-blocks empty air in one direction and under-blocks the art in another,
   which is what the owner was seeing. */
var NODE_ART = {
  /* ore: its whole drawn body.  v2.3.3345: each metal's rock is its own
     picture, trimmed to the rock, so the body is its box (game/tierOre.js
     oreBlockEllipse) and these fractions of the old vein's frame are gone.
     The entry stays: it is what says a vein stops you at all. */
  oreVein:  {},
  fishSpot: { x0: 0.179, x1: 0.816, y0: 0.348, y1: 0.686 },
  /* tree: only the TRUNK is solid -- the owner wants only the base solid, so
     the canopy is walk-under.  v2.3.3345: its fractions are gone with the old
     pine; each wood's trunk is its own picture's (nodeBlockEllipse ->
     game/tierTrees.js treeTrunkEllipse).  The entry stays: it is what says a
     tree stops you at all. */
  tree:     {},
};

/* The ellipse the player cannot walk into, in world pixels.  Ellipse rather
   than a box because the movement code resolves each axis separately: a box
   catches on its corners, an ellipse lets you round it -- and all three of
   these shapes (a blobby rock, a round pond, a trunk) are closer to an ellipse
   than to a rectangle anyway. */
function nodeBlockEllipse(S, n) {
  if (!n || !n.alive) return null;
  if (n.respawnAt && Date.now() < n.respawnAt) return null;
  var art = NODE_ART[n.nodeType];
  if (!art) return null;          /* campfire and anything new: walkable */
  /* ═══ v2.3.3145: WHAT YOU CANNOT SEE DOES NOT STOP YOU ═══
     The owner: "there are invisible areas that block movement near the
     town".  A resource you hold no tool for is not drawn (effectsRenderer's
     hasGatherTool filter, v2.3.1680: "it only becomes visible after giving
     you the quest and equipment"), nor marked on the minimap -- but it was
     still solid here.  The Wheel's commons ring BroTown with six copper veins
     and six pines, and Mayor Bro's "Learn a Trade" hands you the hatchet and
     the rod but not the pickaxe, so a rock-sized patch of empty grass round
     each vein stopped you dead.  The Wheel's objects already keep this rule
     (wheelObjects.js: "what you can see is what stops you"); the resources
     now do too, and the moment the tool is in the bag the node is drawn and
     solid on the same frame.
     v2.3.7041 (card TRE part 2; the owner: "Yes show pines"): solid as it is
     DRAWN -- the town's and the commons' pines are drawn for everyone, so they
     stop everyone (lifeSkills.js nodeShown); a cut is still the tool's
     (_tapHarvestAtCss's word, the Attack button's nearest node). */
  if (!nodeShown(S && S.rpg, n)) return null;
  /* v2.3.3012: the Wheel's fishing spots stand in its real water -- water
     you swim in (v2.3.3003), its fish under you, or with ?noswim a wall the
     walk grid already keeps -- so the pond's ellipse would only take a bite
     out of the bank beside it (it reaches ~33 px east of the spot, where
     the shore and the angler's seat are). */
  if (n.nodeType === 'fishSpot' && zoneHomes(S.currentZone)) return null;
  /* v2.3.3345: a tree's trunk is its own picture's (game/tierTrees.js), not a
     share of the old pine's frame -- the slim pine's narrow, the gnarled
     hardwood's broad, the crown walk-under as ever */
  if (n.nodeType === 'tree') return treeTrunkEllipse(n);
  /* v2.3.3345: a rock's body is its own picture's (game/tierOre.js) */
  if (n.nodeType === 'oreVein') return oreBlockEllipse(n);
  var b = nodeWorldBox(S, n);
  if (!b) return null;
  var w = b.r - b.l, h = b.b - b.t;
  var x0 = art.x0, x1 = art.x1, y0 = art.y0, y1 = art.y1;
  var l = b.l + w * x0, r = b.l + w * x1;
  var t = b.t + h * y0, bt = b.t + h * y1;
  return { x: (l + r) / 2, y: (t + bt) / 2, rx: (r - l) / 2, ry: (bt - t) / 2 };
}

/* Where to stand to mine a vein.  Was n.y - TILE, which v2.3.1501 put inside
   the rock's collision -- it is now the north edge of the art, which is where
   the player physically ends up when they walk into the vein from above. */
function oreStandSpot(S, n) {
  var b = nodeWorldBox(S, n);
  return b ? { x: n.x, y: b.t - 14 } : { x: n.x, y: n.y - TILE };
}

/* `slack` widens every test by that many px — the walk-away cancel uses
   it so a harvest can't self-abort at the range it was started from
   (the v2.3.843 incident: "the button does nothing"). */
function nodeReachDist(S, n, slack) {
  if (!S || !n || !S.player) return null;
  var P = S.player, extra = slack || 0;
  /* 1. Distance to the sprite's perimeter — 0 while standing ON the art.
     v2.3.3345: a TREE's from the box the worker pays a chop from
     (game/tierTrees.js treeReachBox), not its picture: the big crowns reach
     far past the worker's strike range, and a chop begun out there was
     refused in silence.  The tap still finds the whole picture. */
  var _b = n.nodeType === 'tree' ? treeReachBox(n) : nodeWorldBox(S, n);
  if (_b) {
    var _bx = Math.max(_b.l - P.x, 0, P.x - _b.r);
    var _by = Math.max(_b.t - P.y, 0, P.y - _b.b);
    var _bd = Math.sqrt(_bx * _bx + _by * _by);
    if (_bd < NODE_REACH_PAD + extra) return _bd;
  }
  /* 2. Legacy anchor-radius floors, so no old reach ever shrinks. */
  if (n.nodeType === 'campfire') {
    var _dc = Math.sqrt(Math.pow(n.x - P.x, 2) + Math.pow(n.y - P.y, 2));
    return _dc < 80 + extra ? _dc : null;
  }
  if (n.nodeType === 'oreVein') {
    var _sp = oreStandSpot(S, n);
    var _ds = Math.sqrt(Math.pow(_sp.x - P.x, 2) + Math.pow(_sp.y - P.y, 2));
    if (_ds < MINE_SPOT_R + extra) return _ds;
  }
  var _baseH = n.nodeType === 'tree' ? 112 : 88;
  var _tierStep = Math.min(10, Math.max(1, Math.ceil((n.gatherLvl || 1) / 10)));
  var _proxR = Math.max(100, _baseH * (1 + (_tierStep - 1) * 0.15) * 0.75);
  var _d = Math.sqrt(Math.pow(n.x - P.x, 2) + Math.pow(n.y - P.y, 2));
  return _d < _proxR + extra ? _d : null;
}

/* nodeAtScreen: which resource (if any) a CSS-pixel tap landed on.
   Uses the node's LIVE Pixi sprite box when the renderer has built
   one — that carries the exact art bounds, anchor and tier scale —
   and falls back to a nominal box for the procedural campfire and
   for the frame or two before a sprite exists.  World->CSS is
   (world - camera) * publishedWorldScale, the same transform the
   monster tap test uses.  Boxes get a small pad so a fingertip just
   off the trunk still counts (iOS 44px tap-target guidance). */
function nodeAtScreen(S, cssX, cssY) {
  if (!S || !S.camera) return null;
  var sx = S._worldScaleX || 1, sy = S._worldScaleY || 1;
  var PAD = 10;
  var list = [];
  if (S.gatherNodes) for (var i = 0; i < S.gatherNodes.length; i++) list.push(S.gatherNodes[i]);
  if (S._campfire && S._campfire.alive) list.push(S._campfire);
  var best = null, bestD = Infinity;
  for (var j = 0; j < list.length; j++) {
    var n = list[j];
    if (!n || !n.alive) continue;
    if (n.respawnAt && Date.now() < n.respawnAt) continue;
    /* v2.3.1450: same world box the reach test uses, just transformed. */
    var wb = nodeWorldBox(S, n);
    if (!wb) continue;
    var l = (wb.l - S.camera.x) * sx;
    var r = (wb.r - S.camera.x) * sx;
    var t = (wb.t - S.camera.y) * sy;
    var b = (wb.b - S.camera.y) * sy;
    if (cssX < l - PAD || cssX > r + PAD || cssY < t - PAD || cssY > b + PAD) continue;
    /* overlapping boxes (a pond behind a tree): nearest centre wins */
    var d = Math.sqrt(Math.pow(cssX - (l + r) / 2, 2) + Math.pow(cssY - (t + b) / 2, 2));
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/* v2.3.1669: build a FRESH copy of the active NPC list.  The AI loop
   mutates x/y/hp/chatTimer in place, so handing out the shared module
   literal would let one town visit's state leak into the next. */
function _spawnTownNpcs() {
  /* v2.3.1773: the blacksmith joins the mayor.  This allowlist is the gate —
     NPC_DATA carries the record, but a name missing from here never spawns,
     which is how the table can hold entries that are not live yet. */
  /* v2.3.2046: + Shopkeeper Bro, the first NPC in the game that walks.
     Note 'Storekeeper Bro' beside him is a DIFFERENT, older entry -- the two
     names are one letter apart and getNpcQuest keys on the name, so they must
     not be conflated. */
  /* v2.3.2064: + Lil Bro, the second NPC that walks. Scenery with legs -- no
     quest, no shop -- so nothing but this line and his NPC_DATA record. */
  /* v2.3.2073: 'Shopkeeper Bro' -> 'Diego' (owner's rename). This list is
     keyed by NAME and gates the whole NPC tick — an NPC missing from it stops
     walking, talking and being interactable, so it moves with gameDisplay's
     `name` or the rename silently switches him off. */
  /* v2.3.2091: 'Storekeeper Bro' is gone (owner: "Remove the other shopkeeper
     NPC") — two men did one job and only Diego had any stock. His NPC_DATA
     record went with him, so this is not a dormant entry waiting to be
     re-enabled; see the note at the end of NPC_DATA. */
  var ACTIVE_NPCS = ['Mayor Bro', 'Blacksmith Bro', 'Diego', 'Lil Bro', 'Ace']; /* v2.3.1775; + Ace v2.3.2617 */
/* v2.3.2305: hoisted out of the frame loop, where it was a local `var` that a
   tap handler could not reach. Both doors into an NPC -- walking up to him and
   tapping him -- now measure reach with the SAME number instead of one of them
   copying it, which is how a magic 90 becomes a magic 90 and an 85. */
  return NPC_DATA.filter(function (n) { return ACTIVE_NPCS.indexOf(n.name) >= 0; })
    .map(function (npc) { return _objectSpread({}, npc); });
}
var NPC_PROX_OPEN = 90, NPC_PROX_CLEAR = 125;
/* ═══ v2.3.3598: A TAP ON A TOWNSPERSON REACHES FURTHER ═══
   The owner: "The tap to talk to npc characters requires you to be too close
   to them."  Since v2.3.3583 a tap is the only way a townsperson talks, but a
   tap on him still answered "Too far away!" past NPC_PROX_OPEN, 90 world px --
   a step and a half, sized for the walk-up opener that is put away.  A tap
   ON him (your finger on his figure, npcAtCss) now talks from up to
   NPC_TAP_REACH, about half a phone's view across (~640 world px wide at the
   standard zoom).  E and the right stick's tap, which take the nearest
   townsperson without your finger on him, keep _nearNpc's 90: in town the
   stick's tap still jumps rather than talk to someone across the square. */
var NPC_TAP_REACH = 300;
/* ═══ v2.3.3583: A TOWNSPERSON TALKS WHEN YOU TAP HIM, NEVER BY WALKING UP ═══
   The owner, 2026-10-23: "I think I want to change the npc dialog behavior to
   be tap only instead of proximity based. I keep opening dialog by accident.
   Like racing lil bro past the mayor the mayor window talking to me opened
   up."  This puts away v2.3.1701's opener (the frame loop's "QUEST GIVERS
   OPEN ON PROXIMITY"), at the owner's word, as they once asked for it: "it's
   finicky right now needing to tap him".  What made the tap finicky then is
   gone -- the right stick's tap talks to whoever stands beside you, its
   picture a speech bubble (v2.3.3105), E does on a keyboard, and a tap on
   him reaches NPC_PROX_OPEN (v2.3.2305; v2.3.4105: only the tap, or a click,
   is left -- the stick and E never talk) -- and in the Wheel's BroTown the
   townsfolk stand where everyone walks: the race's square, the shops' steps.
   Diego's shop with them: walking past him opened his drawer the same way
   (v2.3.2050).  Ace was tap-only already (v2.3.2620).  `?npcprox` brings the
   walk-up opener back for a tab, to compare. */
var NPC_PROX_OPENS = (function () {
  try { return swHas('npcprox'); } catch (e) { return false; }   /* v2.3.5342: the page's one reader */
})();

/* ═══ v2.3.2975: MAYOR BRO IN THE WHEEL'S BROTOWN ═══
   Owner, with the objects for the new map: "Put mayor bro in town too."
   In `?trial=wheel` the World View is the whole Wheel, Brotown in its
   middle; he stands beside the Town Hall's steps there (the ground worker
   works the spot out from the plan: placing.js mayorSpot), and talks, gives
   and takes his quests exactly as in today's town -- the server's quest
   hand-ins never ask which zone you are in (quests.js).  Only him: the
   shopkeeper, the blacksmith, Lil Bro and Ace stay in today's town until
   their buildings have doors.  (v2.3.3032: Diego came; v2.3.3067: the other
   three, WHEEL_TOWNSFOLK -- Ace's coin flip opens only on a tap on him, so
   while he stayed behind it could not be played.) */
function _spawnWheelNpcs(S) {
  var info = wheelObjectsInfo();
  /* v2.3.7060: in the stall town (`?stalltown`, game/stallTownPage.js) each
     at his stall, still, the Mayor in the square */
  var spot = stallMayorAt(info && info.mayor);
  if (!spot) return null;
  var out = NPC_DATA.filter(function (n) { return n.name === 'Mayor Bro'; })
    .map(function (npc) {
      return _objectSpread(_objectSpread({}, npc), { x: spot.x, y: spot.y, spawnX: spot.x, spawnY: spot.y,
        renderX: spot.x, renderY: spot.y, targetX: spot.x, targetY: spot.y }, stallTownOn() ? { pathRadius: 0, stall: folkHasStall(npc.name) } : null);   /* v2.3.7164: + his Town Hall behind him, north of the market (card ART) */
    });
  /* ═══ v2.3.3032: DIEGO KEEPS THE GENERAL STORE ═══
     "Push to main. Then after that add doors." -- the Wheel's General Store
     has its door now (game/wheelTownDoors.js), and the shopkeeper who buys
     your loot stands beside its steps (src/data/wheelBuildingDoors.js
     WHEEL_TOWNSFOLK): tap him or walk up and his window opens, as in the old
     town.  Only where the store stands (a door the worker found). */
  var doors = wheelTownDoors();
  /* v2.3.3121: Beastmaster Bro only against a worker that knows his quests
     (`cap` on his WHEEL_TOWNSFOLK row; game/trapping.js beastmasterOn) */
  var _bmOn = beastmasterOn(S);
  /* v2.3.3525: and any other `cap` -- the tour's Woodworker Bro and Farmer
     Bro only against a worker that knows the tour (caps.tour) */
  var _capOn = function (c) { return c === 'beastmaster' ? _bmOn : !!(S && S._serverCaps && S._serverCaps[c]); };
  WHEEL_TOWNSFOLK.forEach(function (f) {
    if (f.cap && !_capOn(f.cap)) return;
    var at = folkSpotAt(f, doors, info.mayor);   /* v2.3.7060: his door's foot and offset, or his stall */
    if (!at) return;
    NPC_DATA.filter(function (n) { return n.name === f.name; }).forEach(function (npc) {
      var nx = at.x, ny = at.y;
      out.push(_objectSpread(_objectSpread({}, npc), { x: nx, y: ny, spawnX: nx, spawnY: ny,
        renderX: nx, renderY: ny, targetX: nx, targetY: ny, pathRadius: 0, stall: folkHasStall(f.name) }));
    });
  });
  /* ═══ v2.3.3258: THE KEEPERS ═══
     A townsperson who keeps a building opens its window when you talk to him
     (data/wheelBuildingDoors.js WHEEL_KEEPERS: Blacksmith Bro the forge; Mayor
     Bro the Town Hall until v2.3.3899) -- `keeperOf`, the plot, only where that building
     stands with something to open.  This copy is the Wheel's own, so today's
     town's townsfolk (_spawnTownNpcs) never carry it. */
  out.forEach(function (n) {
    var plot = Object.prototype.hasOwnProperty.call(WHEEL_KEEPERS, n.name) ? WHEEL_KEEPERS[n.name] : null;
    var kd = plot ? doors.filter(function (d) { return d.id === plot && (d.index >= 0 || d.hall); })[0] : null;
    if (kd) n.keeperOf = plot;
  });
  return out;
}
/* the zones townsfolk stand in: today's town, and the Wheel's Brotown */
function _npcZone(z) { return z === 'town' || isWheelTrialZone(z); }

export var BroTown = function BroTown(_ref0) {
  var _stateRef$current, _stateRef$current2, _minigameInstance$win, _minigameInstance$win2, _rpgState$lifeSkills3, _rpgState$lifeSkills4, _rpgState$lifeSkills5, _rpgState$lifeSkills6, _rpgState$lifeSkills0, _rpgState$weapon, _rpgState$rangedWeapo, _rpgState$armor, _rpgState$lifeSkills1, _ELEMENTS$rpgState$am2, _ELEMENTS$rpgState$sh2, _rpgState$lifeSkills14, _rpgState$lifeSkills18, _stateRef$current7, _rpgState$_compStats, _rpgState$_compStats2, _rpgState$_compStats3, _rpgState$_compStats4, _rpgState$_compStats5, _rpgState$_compStats6, _rpgState$_compStats7, _rpgState$_compStats8, _arenaStatus$currentM, _arenaStatus$currentM2, _arenaTournament$play5, _MKT_CATEGORIES$mktCa, _rpgState$lifeSkills21, _rpgState$lifeSkills29, _rpgState$lifeSkills33, _rpgState$lifeSkills36, _stateRef$current18, _stateRef$current19, _stateRef$current20, _stateRef$current$_sl, _stateRef$current21, _stateRef$current22, _stateRef$current$_fe, _stateRef$current23, _stateRef$current24, _stateRef$current$_sl2, _stateRef$current25, _clanData$members, _clanData$members2, _questPanel$npcRef, _incomingTrade$offer, _RARITY_TIERS$rpgStat, _rpgState$armor2, _rpgState$armor3, _rpgState$armor4, _AMULET_TIERS$rpgStat, _ELEMENTS$rpgState$am4, _ELEMENTS$rpgState$am5, _ELEMENTS$rpgState$am6, _BLACKSMITH_TIERS$rpg, _BLACKSMITH_TIERS$rpg2, _rpgState$lifeSkills37, _rpgState$lifeSkills38, _rpgState$lifeSkills39, _rpgState$lifeSkills40, _rpgState$lifeSkills42, _stateRef$current30, _REPUTATION$stateRef$, _REPUTATION$stateRef$2, _stateRef$current31, _ZONES, _stateRef$current33, _REPUTATION$inspectPl, _REPUTATION$inspectPl2, _inspectPlayer$bro$di, _inspectPlayer$rpgDat, _stateRef$current40, _stateRef$current41, _stateRef$current42, _stateRef$current43, _stateRef$current44, _stateRef$current45, _stateRef$current46, _stateRef$current47, _stateRef$current48, _stateRef$current49, _stateRef$current50, _stateRef$current51, _stateRef$current52, _stateRef$current53, _stateRef$current54, _stateRef$current55, _stateRef$current56, _stateRef$current57, _stateRef$current58, _stateRef$current$_ne, _stateRef$current$_ne2, _stateRef$current$_ne3, _stateRef$current$_ne4, _window$matchMedia, _window;
  var nfts = _ref0.nfts,
    onExit = _ref0.onExit;
  var canvasRef = useRef(null);
  var pixiRef = useRef(null);
  /* v2.3.1448: the resource shell is opened by TAPPING the resource, so
     it has to paint on the next frame, not whenever something else
     happens to re-render.  The game loop mirrors S._nearNode into this
     state on the open/close edge only (the ref is the last value it
     pushed, so the compare costs nothing per frame). */
  var _usePromptNode = useState(null),
    promptNode = _usePromptNode[0],
    setPromptNode = _usePromptNode[1];
  var promptNodeRef = useRef(null);
  /* Promise that resolves once the local player's avatar assets (body,
     recolored skin, equipped gear for every direction, weapon, shield) are
     fully baked.  The intro overlay holds until this settles so the player
     never sees the armour->unarmoured flicker on first turn. */
  var introWaitRef = useRef(null);
  var introServerRef = useRef(null);   /* v2.3.2439: the server gate the loading screen awaits beside the assets */
  var introWorldRef = useRef(null);    /* v2.3.3025: ...and the arrival in the Wheel's Brotown (wheelHome.js) */
  /* v2.3.831: the splash theme Audio lives in a ref (not a per-effect
     local) so it survives the splash->loading-screen transition and the
     IntroVideo can crossfade it into the town ambience. */
  var themeAudioRef = useRef(null);
  /* PixiJS is the only render path now — Canvas 2D fallback was
     removed once every system finished migrating.  If Pixi fails
     to init, the game logs the error and continues without a
     visible scene; users on devices that can't run WebGL will see
     a black canvas, which is preferable to maintaining 6000 lines
     of duplicate fallback code. */
  /* Player sprite sheets — 5 directional poses (east/north/northeast/south/
     southwest) × 2 modes (jog 8-frame, stand 1-frame). West/NW/SE are rendered
     by horizontal mirror at draw time. Map<key, {img, frames, w}> when loaded. */
  /* Slime monster sprite sheets — idle bob (6 × 128×128 = 768×128) and
     death splash (8 × 128×128 = 1024×128). Loaded once on mount, used
     in the fodder render branch + the death-effect renderer. */
  /* Web Audio buffer + nodes for the slime proximity loop.  Created
     lazily on first need; gain scales with distance to nearest slime,
     gain goes to 0 when none in range.  Moved off HTMLAudio in v2.1.68
     because iOS Safari's HTMLAudio property accesses / play() promise
     work was firing between RAFs and causing rhythmic 60-80 ms stutter
     in zones with slimes (meadow, ember).  Same recipe as zone music. */
  var slimeIdleAudioRef = useRef({ buffer: null, source: null, gain: null });
  /* Per-zone themed-ground tile sheets — small repeatable swatches
     loaded from public/sprites/tiles/ground-<elem>.webp and converted
     into CanvasPattern objects on first frame so the canvas-2D render
     can fill the floor with createPattern instead of a solid color. */
  /* Per-zone themed tree sprites — replaces the procedural trunk+canopy
     for tree gather-nodes when the current zone has a matching sheet
     loaded.  Keyed by zoneId (ember/mist/frost/etc.). */
  /* Singleton Audio element for the slime death splat — bypasses
     BT_AUDIO.playFile (cloneNode was failing silently on iOS).
     Reused per kill: set currentTime=0 then play(). */
  var slimeDeathAudioRef = useRef(null);
  /* Weapon sprite icons — sword / bow / staff. Drawn next to the character
     scaled down from the 64×64 source. Map<weapon-type, HTMLImageElement>. */
  /* Per-frame right-hand anchor coords (0..64 in source-pixel space).
     Annotated via public/tools/anchor.html. Lets the weapon track the hand
     frame-by-frame instead of using a fixed facing-based offset. */
  /* Per-weapon handle pixel in the source weapon image (0..64).
     Annotated via public/tools/weapon-anchor.html. Without this we'd
     assume the handle is at bottom-center of the weapon image, which is
     wrong for diagonally-drawn sources. */
  var stateRef = useRef({
    player: {
      /* v2.3.1347: first spawn at the fountain plaza (24,24) — same spot
         death-respawn uses; the old (16,16) dropped new players in a
         nothing-corner of town (owner playtest). */
      /* v2.3.1777: the clifftop town moved the plaza — see TOWN_SPAWN. */
      x: TOWN_SPAWN.x,
      y: TOWN_SPAWN.y,
      vx: 0,
      vy: 0,
      dir: 'down'
    },
    others: Object.create(null), /* v2.3.2330: keyed by peer ids -- never a plain {} (TRAPS section 6) */
    camera: {
      x: 0,
      y: 0
    },
    keys: {},
    stickX: 0,
    stickY: 0,
    map: null,
    currentZone: 'town',
    /* zone ID — starts in town */
    chatLog: [],
    /* v2.3.1970: null-prototype -- this map is keyed by the sender id off
       a chat payload, and until the same version that id was whatever the
       wire said (the worker now stamps it, but the client has to hold
       against an un-upgraded one).  On a plain {} the key '__proto__' is
       not a no-op here, it is worse: the value is an object, so the
       assignment REPLACES this map's prototype and every later lookup
       reads through a bubble instead of Object.prototype.  Rule 4 /
       TRAPS #6 -- three incidents in one day (duel.away v2.3.1175, party
       meta v2.3.1185, amulet tiers v2.3.1192). */
    chatBubbles: Object.create(null),
    /* {playerId: {text, ts}} */
    /* v2.3.1116: persistent identity -- stable id derived from a stored
       passphrase (silently generated on first boot) instead of a fresh
       random per pageload.  The worker keys rpg storage by this id, so
       progress finally survives reloads.  ?guest=1 escapes to the old
       throwaway-random id (needed to test multiplayer with two tabs in
       ONE browser: two tabs share localStorage, so they'd share an id
       and evict each other by design).  Falls back to random when
       localStorage is unavailable (some private-mode configurations). */
    myId: (function () {
      try {
        if (sw('guest')) return Math.random().toString(36).slice(2, 10);   /* v2.3.5342: the page's one reader */
        var _pf = localStorage.getItem('bt_passphrase');
        /* ═══ v2.3.2110: BEFORE MINTING A KEY, ASK IF THIS IS REALLY A NEW DEVICE ═══
           Owner: "the continue button ... right now it shows empty each time an
           update is pushed."  It is not a new device — it is a new ORIGIN.  Each
           Cloudflare Pages deployment gets its own hostname, localStorage is
           per-origin, and minting here is what turned "your character is in the
           other drawer" into "you have no character".  adoptSharedPhrase reads
           the roster mirror that DOES cross origins (rosterCookie.js) and hands
           back the most recent character, so the player walks straight in.  It
           returns null on every road that is genuinely new or genuinely a
           delete — see its guards — and then we mint as before.  This has to
           happen HERE, before myId is derived: adopting later would need a
           reload to rebuild the ids already baked into module state. */
        if (!_pf) _pf = adoptSharedPhrase();
        if (!_pf) {
          _pf = generatePassphrase();
          localStorage.setItem('bt_passphrase', _pf);
        }
        /* v2.3.3355: a new Login Key's id is kept, not worked out from it
           (networking/index.js idForKey); an old key's as ever */
        return idForKey(_pf) || passphraseToId(_pf);
      } catch (e) {
        return Math.random().toString(36).slice(2, 10);
      }
    })(),
    /* v2.3.4606: the Login Key THIS tab plays, read as it starts (just after
       the initialiser above, which may have minted it).  Every join sends it,
       never the shared slot as it is later -- another tab may have moved that
       to another character (wsClient.js _tabJoin, game/tabIdentity.js).  It
       changes only by this tab's own key events (key_new, the fallback, Play
       here).  A guest's id sends no key, so it has none. */
    _tabKey: (function () {
      try {
        if (sw('guest')) return null;   /* v2.3.5342 */
        return localStorage.getItem('bt_passphrase');
      } catch (e) { return null; }
    })(),
    myName: '',
    myColor: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)],
    myAvatar: null,
    myBroData: null,
    /* {ID, diScore, rank, tier} */
    channel: null,
    lastBroadcast: 0,
    emote: null,
    /* {emoji, ts} */
    nearBuilding: null,
    /* index into BUILDINGS or null */
    bodyTorso: '#2563eb',
    bodyLegs: '#1e3a5f',
    bodySize: 'slim',
    autoAttack: false,
    weapon: 'sword',
    arrows: [],
    _dodgeRoll: null,
    _aimAngle: null,
    _aimActive: false,
    trail: [],
    /* [{x,y,ts}] — position history for trail effect */
    collectibles: null,
    /* [{x,y,emoji,id,collected}] — scavenger hunt items */
    collectedIds: new Set(),
    /* IDs of collected items */
    score: 0,
    /* collectible score */
    npcs: null,
    /* NPC state array */
    /* RPG state */
    /* RPG state — GDD v8.0 two-tier stat system */
    rpg: null,
    /* created by createDefaultRpg() in useEffect */
    /* Legacy compat fields still read by some UI code: */
    /* rpg.str, rpg.def, rpg.vit, rpg.spd, rpg.lck, rpg.swordTier → mapped from new system */
    monsters: null,
    /* spawned monster instances via createMonster() */
    destroyedTrees: new Set(),
    /* 'col,row' keys of destroyed trees */
    fishTimer: 0,
    swingTimer: 0,
    /* cooldown */
    lockedTarget: null,
    /* {type:'monster'|'player', id, ref} */
    swingAngle: 0,
    /* current swing visual angle */
    isSwinging: false,
    dmgNumbers: [],
    /* [{x,y,text,color,ts}] */
    groundLoot: [],
    /* [{x,y,coins,xp,skull,skullEmoji,ts}] */
    hitParticles: [],
    /* blood/impact particles [{x,y,vx,vy,life,color,size}] */
    groundSplatter: [],
    /* persistent kill marks [{x,y,color,size,ts,element}] */
    screenShake: 0,
    /* shake intensity, decays to 0 */
    deathExplosions: [],
    /* [{x,y,ts,emoji,particles}] */
    _deathDrops: [],
    /* §5.5 [{zone,x,y,items,ts,expiry}] — scattered inventory from death */
    /* Zone-specific mechanic state */
    _snowballs: [],
    /* [{x,y,vx,vy,ts}] — in-flight snowballs */
    _snowmen: [],
    /* [{x,y,ts,hp}] — placed snowman decoys */
    _sled: null,
    /* {started,direction,speed} — active sled ride */
    _torch: null,
    /* {started,radius} — active torch in Deep Hollows */
    _raft: false,
    /* has player crafted a raft for Tidal Caves */
    lastDamageTaken: 0,
    /* timestamp of last damage for HP regen */
    respawnTimer: 0,
    /* invulnerability countdown */
    shieldActive: 0,
    /* timestamp when shield activated */
    shieldEnd: 0,
    /* when shield expires */
    stats: null
    /* persistent player stats */
    /* v2.3.3527: `badges` (the ids the dormant BT_ACHIEVEMENTS checker
       recorded, read by nothing) went with it -- achievements are the
       worker's now (S._achv, game/achievements.js) */
  });
  /* Expose state for autotest */
  window._gameState = stateRef;
  window._gameFns = {
    /* ═══ v2.3.2213: SHOW ME A CRIT WITHOUT PLAYING FOR ONE ═══
       Owner: "You should be able to generate a simulated normal damage
       number vs crit damage number without me needing to start a new char
       and run it every time."

       Right, and the lack of this is why four capture attempts burned ten
       minutes each: to look at a crit you had to accept a quest, equip a
       sword, cross two zones, stay alive, and then wait out a rare roll --
       so a two-second visual question cost a full playthrough, and the
       answer arrived only if the dice agreed.

       This spawns the two popups side by side through the game's OWN
       pushDmgPopup with the game's own flags, so what appears is what a real
       hit paints -- same colour rule, same font sizing, same icon, same
       renderer.  Nothing about the look is mocked; only the dice are
       skipped.  `dmg` defaults are a plausible pair for a starting weapon,
       and a caller can pass the real numbers to compare a specific weapon.

       Autotest surface, same posture as the trait setters below: it mutates
       the world, so it is a hook, not a fixture. */
    previewCritVsNormal: function previewCritVsNormal(normalDmg, critDmg) {
      var S2 = stateRef.current;
      if (!S2 || !S2.player) return null;
      var n = normalDmg || 12, c = critDmg || 41;
      /* BELOW the player, not above: above is where the welcome banner and
         the quest reminder live, and the first run of this put both numbers
         behind the banner where neither could be read. */
      var x = S2.player.x, y = S2.player.y + 44;
      pushDmgPopup(S2, x - 60, y, String(n), '#fff', { iconKey: 'sword', ttl: 6 });
      pushDmgPopup(S2, x + 60, y, String(c), DMG_CRIT_COLOR,
        { iconKey: 'crit', crit: true, ttl: 6 });
      return { normal: n, crit: c };
    },
    /* v2.3.1826: trait setters on the autotest surface.  The owner's
       constraint on the body-size fix was "without breaking anything else
       (relative item scale like hats, beards, etc)", and the only honest way
       to check that is to put a hat on the character and measure it — a
       bare-headed run makes the assertion pass by measuring nothing.  Same
       posture as createMonster above: a hook that mutates the world, so a
       test can set up the case it is actually about. */
    /* v2.3.2123: the weapon unequip flow, on the same surface and for the
       same reason.  It is the path the Equipped pane's button takes, it now
       REFUSES at a full bag (equipActions.js), and "the client refuses what
       the worker refuses" is a claim only reachable by calling the real
       function — a scenario that reimplemented the rule would be asserting
       against its own copy of it. */
    unequipWeaponSlot: unequipWeaponSlot,
    setHeadwear: setHeadwear,
    setFacialHair: setFacialHair,
    setEyewear: setEyewear,   /* v2.3.2361 */
    setEyeStyle: setEyeStyle,   /* v2.3.2643 */
    setSpecies: setSpecies,   /* v2.3.2682 */
    HEADWEAR_CATALOG: HEADWEAR_CATALOG,
    FACIALHAIR_CATALOG: FACIALHAIR_CATALOG,
    EYEWEAR_CATALOG: EYEWEAR_CATALOG,   /* v2.3.2361 */
    EYE_STYLE_CATALOG: EYE_STYLE_CATALOG,   /* v2.3.2643 */
    SPECIES_CATALOG: SPECIES_CATALOG,   /* v2.3.2682 */
    addLifeSkillXp: addLifeSkillXp,
    awardSkillXp: awardSkillXp,
    createMonster: createMonster,
    /* v2.3.2843: warm a zone's monster art from wherever the player stands,
       so a scenario can put a snowman, a fire goblin or a mummy beside a
       client-local test target in town and look at how it takes a hit
       (mp-hitmat).  The same loader zone entry awaits (preloadZoneAssets); a
       hook that mutates the world, same posture as createMonster above. */
    preloadZoneArt: function preloadZoneArt(zoneId) {
      return import('@/rendering/preloadAnimations.js').then(function (m) { return m.preloadZoneAssets(zoneId); });
    },
    createDefaultLifeSkills: createDefaultLifeSkills,
    migrateLifeSkills: migrateLifeSkills,
    spawnMonstersForZone: spawnMonstersForZone,
    spawnGatherNodes: spawnGatherNodes,
    /* v2.3.3345: the reach test itself, at the player's spot, so a scenario
       can ask where a harvest is offered (mp-tiertrees holds every tree's to
       the worker's strike range, gathering.js _nodeStrikeRange) */
    nodeReachDist: function (n, slack) { return nodeReachDist(stateRef.current, n, slack); },
    generateZoneMap: generateZoneMap,
    calcWeaponDmg: calcWeaponDmg,
    /* ═══ v2.3.2259: THE GAME'S OWN ANSWER TO "HOW MUCH DPS IS THAT?" ═══
       The bow/staff retune is a claim about a RATIO between three specific
       starting weapons, and that ratio is made of four things a test would
       otherwise have to re-derive: the base, the tier multiplier, the
       per-type variance band (the bow's is not centred on 1) and the
       cadence (the staff alone pays +300 ms).  A scenario that recomputed
       any of them would be checking its own arithmetic, not the game's
       (TRAPS #35).  These are the exact functions the item card and the
       Equipped pane read, so a test asks them what the player is shown. */
    calcDisplayDmgRange: calcDisplayDmgRange,
    calcDisplayDps: calcDisplayDps,
    calcCritChance: calcCritChance,
    xpRequired: xpRequired,
    ZONES: ZONES,
    ELEMENTS: ELEMENTS,
    ARCHETYPES: ARCHETYPES,
    /* v2.3.2229: the variant table and the body-centre offset, so a
       scenario can check that the drawn figure and the hitbox derived from
       it still agree.  They are separate hand-tuned constants in four
       files and the failure mode of scaling one alone is invisible in a
       screenshot -- arrows pass through a body they visibly hit. */
    MONSTER_VARIANTS: MONSTER_VARIANTS,
    monsterBodyOffsetY: DATA.monsterBodyOffsetY,
    monsterTorsoY: DATA.monsterTorsoY,   /* v2.3.2845: where a locked shot is aimed and lands (mp-shotland) */
    DEPTH_CONFIG: DEPTH_CONFIG,
    ZONE_RESOURCES: ZONE_RESOURCES,
    COOKING_RECIPES: COOKING_RECIPES,
    BLACKSMITH_TIERS: BLACKSMITH_TIERS,
    WOODWORKING_TIERS: WOODWORKING_TIERS,
    GEM_CUT_TIERS: GEM_CUT_TIERS,
    AMULET_TIERS: AMULET_TIERS,
    AMULET_GEM_STATS: AMULET_GEM_STATS,
    GOLD_NUGGET_DROP: GOLD_NUGGET_DROP,
    REFORGE_BONUSES: REFORGE_BONUSES,
    getAmuletBonus: getAmuletBonus,
    rollReforgeBonus: rollReforgeBonus,
    hardenChance: hardenChance,
    SHIELD_GEM_STATS: SHIELD_GEM_STATS,
    getShieldBonus: getShieldBonus,
    getShieldStats: getShieldStats,
    getSalvageReturns: getSalvageReturns,
    getAmuletSalvageReturns: getAmuletSalvageReturns,
    gemExtractCost: gemExtractCost,
    SALVAGE_RETURN_RATE: SALVAGE_RETURN_RATE,
    hasUnlock: hasUnlock,
    QUEST_CHAINS: QUEST_CHAINS,
    QUEST_STATUS: QUEST_STATUS,
    QUEST_AP_REWARD: QUEST_AP_REWARD,
    FISHING_TIERS: FISHING_TIERS,
    WOODCUTTING_TIERS: WOODCUTTING_TIERS,
    MINING_TIERS: MINING_TIERS,
    WEAPON_TYPES: WEAPON_TYPES,
    RARITY_TIERS: RARITY_TIERS,
    TILE: TILE,
    TOWN_BUILDINGS: TOWN_BUILDINGS,
    LIFE_SKILLS: LIFE_SKILLS,
    ELEMENT_FLAVOR: ELEMENT_FLAVOR,
    flavorName: flavorName,
    GEM_DROP_RATES: GEM_DROP_RATES,
    STAT_POINTS_PER_LEVEL: STAT_POINTS_PER_LEVEL,
    RESOURCE_TIERS: RESOURCE_TIERS,
    canAccessDepth: canAccessDepth,
    /* v2.3.1682: drive the MANUAL tap-attack from the QA harness so the
       unarmed-start rule can be tested on the path a finger actually takes.
       This is the same call the doSwing useCallback makes below -- written
       as a thunk because doSwing is not assigned yet at this point in the
       component body (this object literal runs first). */
    swingAttack: function () { swingAttack(stateRef.current); },
    /* v2.3.1703: the hub trail-heads, so the spawn/latch scenario reads the
       game's own coordinates instead of hardcoding a marker that gets
       retuned (mp-townlock already had to say "keep them in step"). */
    TOWN_EXITS: TOWN_EXITS,
    WORLDVIEW_EXITS: WORLDVIEW_EXITS,
    /* v2.3.1703: the WORN LAYER, straight from the store the renderer reads.
       The greaves-don't-show bug was invisible to every assertion that read
       S.rpg, because the stat piece was set correctly the whole time and the
       thing that was wrong lived here. */
    getEquip: getEquip,
    /* v2.3.1720: getEquip's twin.  The bridge exposes the reader because a
       gear-LAYER bug was invisible from S.rpg (v2.3.1703); the same blind
       spot makes a headless check unable to SET a layer, so verifying that a
       new pose's armour sheets actually draw meant reaching through the whole
       server-authoritative grant -> stash -> Equip-button chain just to put a
       plate on a figure.  Reader and writer both, for the same reason. */
    setEquip: setEquip,
    /* v2.3.1705: the shared block half-angle, so the headless check can assert
       that the cone on screen and the arc the worker tests are ONE number
       rather than two that happen to match today. */
    BLOCK_ARC_HALF: BLOCK_ARC_HALF,
    /* v2.3.1706: which quest the walk-up dialogue would show, and in what
       state.  The proximity dialogue is the ONLY route to a turn-in since
       v2.3.1704, so "what does the giver think you are here for" is worth
       being able to ask directly rather than inferring from rendered text. */
    getNpcQuest: getNpcQuest,
    /* v2.3.1702: the same hook for the two other pool-spending actions.
       Their `ability_use` send was gated on _serverMonsters (false in town),
       so the worker never saw a special or a dodge used in the hub and its
       next player_state refunded the spend.  Driven from the harness here so
       the fix is checked on the wire, on the path the finger takes. */
    specialAttack: function () { specialAttack(stateRef.current); },
    contextualDodge: function (ang) { triggerContextualDodge(stateRef.current, stateRef.current.rpg, ang || 0); },
    /* v2.3.1733: the two stamina abilities, on the same bridge and for the
       same reason as specialAttack above — a new client->server type is only
       real if the WORKER hears it (TRAPS #18), and the only way to check
       that is to press the button from the harness and then ask the worker.
       abilityStatus rides along so a scenario can read what the BUTTON would
       show (locked / on cooldown / unaffordable) instead of re-deriving it. */
    castAbility: function (kind) { return castAbility(stateRef.current, kind); },
    /* v2.3.1735: the cast's DIRECTION rule, on the autotest surface for the
       same reason BLOCK_ARC_HALF is (mp-block) — the bug the owner reported
       ("the effect is east") was a pure angle-resolution fault, and a real
       cast needs character level 4, which QA cannot reach.  Exposing the
       rule lets mp-ability pin it at the level a fresh character has. */
    resolveCastAngle: function () { return resolveCastAngle(stateRef.current); },
    BASH_POSE_MS: BASH_POSE_MS,
    abilityStatus: function (kind) { return abilityStatus(stateRef.current, kind); },
    /* v2.3.1734: Element Burst, on the same bridge for the same reason. */
    elementBurst: function () { elementBurst(stateRef.current); }
  };
  /* Restore persisted player on mount and after login */
  useEffect(function () {
    if (showLogin) return;
    /* Load clan data */
    try {
      var savedClan = JSON.parse(localStorage.getItem('bt_clan'));
      if (savedClan) {
        setClanData(savedClan);
        stateRef.current._clanData = savedClan;
      }
    } catch (e) {}
    try {
      var _saved4 = JSON.parse(localStorage.getItem('bt_player'));
      if (_saved4) {
        var S = stateRef.current;
        S.myName = _saved4.name || 'Anon';
        S.myAvatar = _saved4.avatar || null;
        S.myBroData = _saved4.bro || null;
        S.myColor = _saved4.color || S.myColor;
        S.bodyTorso = _saved4.bodyTorso || '#2563eb';
        S.bodySize = _saved4.bodySize || 'slim';
        S.bodyLegs = _saved4.bodyLegs || '#1e3a5f';
      }
      /* Load persistent stats */
      try {
        var stats = JSON.parse(localStorage.getItem('bt_stats'));
        var _S = stateRef.current;
        if (stats) {
          _S.stats = stats;
        } else {
          _S.stats = {
            steps: 0,
            msgsSent: 0,
            emotesUsed: 0,
            buildingsVisited: 0,
            totalCollected: 0,
            dailyCollected: 0,
            daysVisited: 1,
            timesInspected: 0,
            lastDay: '',
            badges: [],
            visitedBuildings: new Set(),
            /* Comprehensive tracking */
            kills: 0,
            deaths: 0,
            pvpKills: 0,
            pvpDeaths: 0,
            lawlessKills: 0,
            lawlessDeaths: 0,
            duelsWon: 0,
            duelsLost: 0,
            bossKills: 0,
            grandSlams: 0,
            totalDmgDealt: 0,
            totalDmgTaken: 0,
            totalHealed: 0,
            collisionsTriggered: 0,
            critsLanded: 0,
            fishCaught: 0,
            oresMined: 0,
            treesChopped: 0,
            cropsHarvested: 0,
            itemsCrafted: 0,
            itemsSalvaged: 0,
            cookingSuccesses: 0,
            cookingBurns: 0,
            reforgeAttempts: 0,
            hardenSuccesses: 0,
            hardenFailures: 0,
            goldEarnedTotal: 0,
            goldLostTotal: 0,
            goldGambled: 0,
            goldWonGambling: 0,
            petsCaptured: 0,
            questsCompleted: 0,
            highestMonsterKill: 0,
            deepestZone: 'shallow',
            rareFounds: 0,
            achievementPoints: 0,
            playTimeSeconds: 0,
            _sessionStart: Date.now()
          };
        }
        /* Track daily visits */
        var today = new Date().toDateString();
        if (_S.stats.lastDay !== today) {
          _S.stats.daysVisited = (_S.stats.daysVisited || 0) + 1;
          _S.stats.dailyCollected = 0;
          _S.stats.lastDay = today;
        }
      } catch (_unused9) {
        var _S2 = stateRef.current;
        _S2.stats = {
          steps: 0,
          msgsSent: 0,
          emotesUsed: 0,
          buildingsVisited: 0,
          totalCollected: 0,
          dailyCollected: 0,
          daysVisited: 1,
          timesInspected: 0,
          lastDay: new Date().toDateString(),
          badges: [],
          visitedBuildings: new Set(),
          kills: 0,
          deaths: 0,
          pvpKills: 0,
          pvpDeaths: 0,
          lawlessKills: 0,
          lawlessDeaths: 0,
          duelsWon: 0,
          duelsLost: 0,
          bossKills: 0,
          grandSlams: 0,
          totalDmgDealt: 0,
          totalDmgTaken: 0,
          totalHealed: 0,
          collisionsTriggered: 0,
          critsLanded: 0,
          fishCaught: 0,
          oresMined: 0,
          treesChopped: 0,
          cropsHarvested: 0,
          itemsCrafted: 0,
          itemsSalvaged: 0,
          cookingSuccesses: 0,
          cookingBurns: 0,
          reforgeAttempts: 0,
          hardenSuccesses: 0,
          hardenFailures: 0,
          goldEarnedTotal: 0,
          goldLostTotal: 0,
          goldGambled: 0,
          goldWonGambling: 0,
          petsCaptured: 0,
          questsCompleted: 0,
          highestMonsterKill: 0,
          deepestZone: 'shallow',
          rareFounds: 0,
          achievementPoints: 0,
          playTimeSeconds: 0,
          _sessionStart: Date.now()
        };
      }
      /* Spawn outside the building we entered from */
      var lastBldg = localStorage.getItem('bt_lastBuilding');
      if (lastBldg !== null) {
        var bi = JSON.parse(lastBldg);
        var b = BUILDINGS[bi];
        if (b) {
          var _S3 = stateRef.current;
          /* Position below the building entrance */
          _S3.player.x = (b.bx + b.bw / 2) * TILE;
          _S3.player.y = (b.by + b.bh + 2) * TILE;
        }
        localStorage.removeItem('bt_lastBuilding');
      }
    } catch (e) {}
  }, [showLogin]);
  var _useState = useState(''),
    _useState2 = _slicedToArray(_useState, 2),
    chatInput = _useState2[0],
    setChatInput = _useState2[1];
  var chatInputValRef = useRef(''); /* mirror for canvas render loop */
  var chatInputRef = useRef(null);
  /* v2.3.772: WebGL-rebuild epoch.  iOS Safari reclaims the GPU context of
     backgrounded tabs and sometimes never restores it on resume (black
     world, and NO webglcontextlost event ever fires).  A lost context can
     never be re-acquired on the same <canvas> element, so the only real
     recovery is: remount the canvas (key'd on this epoch in the JSX) and
     re-run the game-loop effect (epoch in its dep list), which re-inits
     Pixi on the fresh element.  Game state lives in stateRef and the
     socket lives in its own effect -- both survive the rebuild. */
  var _useGlEpoch = useState(0),
    _useGlEpoch2 = _slicedToArray(_useGlEpoch, 2),
    glEpoch = _useGlEpoch2[0],
    setGlEpoch = _useGlEpoch2[1];
  var _useState3 = useState(false),
    _useState4 = _slicedToArray(_useState3, 2),
    chatOpen = _useState4[0],
    setChatOpen = _useState4[1];
  /* v2.3.1718: a tab left open across a deploy keeps running the old bundle
     (owner: a judge "didn't share the same world").  buildWatch polls the
     static host for the sha this build was stamped with; null until they
     disagree, so nothing renders on a current tab. */
  var _useStaleBuild = useState(null),
    _useStaleBuild2 = _slicedToArray(_useStaleBuild, 2),
    staleBuild = _useStaleBuild2[0],
    setStaleBuild = _useStaleBuild2[1];
  useEffect(function () {
    return startBuildWatch(function (info) {
      /* ═══ v2.3.2237: ON A PRE-GAME SCREEN, JUST TAKE THE NEW BUILD ═══
         Owner: "is there a way to make sure that if you play through the
         mobile web app that it only pulls the latest version?"

         The banner below is the right answer MID-GAME -- interrupting a
         fight with a forced reload would be a worse bug than the staleness
         it reports.  But on the login / checking screen, or with the intro
         overlay still up, a reload costs the player nothing at all: there
         is no fight to lose and no state to keep (it all lives on the
         worker).  So there it is taken rather than offered, which closes
         the case that actually bites -- an installed web app is RESUMED
         rather than reloaded, so it lands on the pre-game screen still
         running whatever bundle it had when it was last opened.

         Read off window.__btPhase, which this component already stamps on
         every render for exactly this class of question, rather than
         threading a ref through an effect that deliberately has no deps. */
      var _ph = null;
      try { _ph = window.__btPhase || null; } catch (e) { /* ignore */ }
      var _preGame = !!(_ph && (_ph.bootPhase === 'checking' || _ph.bootPhase === 'login' || _ph.showIntro));
      if (_preGame) {
        try { window.location.reload(); return; } catch (e) { /* fall through to the banner */ }
      }
      setStaleBuild(info);
    });
  }, []);
  /* v2.3.1715: the desktop keyboard-hints strip can be dismissed (owner:
     "do a toggle on and off option for it too").  Read from storage in the
     INITIALISER for the same reason the quest fold below is — an effect
     would flash the strip for one frame on every load before hiding it. */
  var _useKbHints = useState(function () {
    /* v2.3.4152: on a computer playing the band the list started folded to
       its ⌨ until the player had opened it ('0').  v2.3.4890: retired -- since
       v2.3.4263 the list lives IN the band (KeyboardHintsPanel BandKeys), open
       unless '1' is stored, and the floating ⌨ is gone on a computer; this
       copy still started "off" there, so the first H stored '0' and nothing
       moved (mp-oneband: H twice, the list never folded).  One reading of the
       choice, the same as BandKeys' readHidden: off only when '1'. */
    try { return localStorage.getItem('bt_kb_hints_off') === '1'; } catch (e) { return false; }
  }),
    _useKbHints2 = _slicedToArray(_useKbHints, 2),
    kbHintsOff = _useKbHints2[0],
    setKbHintsOff = _useKbHints2[1];
  var toggleKbHints = React.useCallback(function () {
    setKbHintsOff(function (v) {
      var next = !v;
      try { localStorage.setItem('bt_kb_hints_off', next ? '1' : '0'); } catch (e2) { /* private mode */ }
      /* v2.3.3687: the side column's list (KeyboardHintsPanel DeskKeysList)
         follows the same choice */
      try { setTimeout(function () { window.dispatchEvent(new Event('bt-kb-hints')); window.dispatchEvent(new Event('resize')); }, 0); } catch (e3) { /* no list */ }
      return next;
    });
  }, []);
  /* v2.3.3687: ...and its own header toggles it, as the ⌨ does */
  useEffect(function () {
    var on = function () { toggleKbHints(); };
    window.addEventListener('bt-kb-hints-toggle', on);
    return function () { window.removeEventListener('bt-kb-hints-toggle', on); };
  }, [toggleKbHints]);
  /* v2.3.3918: the quest card's v2.3.1714 fold is retired (QuestCard.jsx: a tap opens the quest) */
  /* v2.3.3522: the pinned quest card follows the quest you TRACK (the quest
     page's Track button, game/trackedQuest.js): a change is told here, so the
     card re-renders at once rather than at the next unrelated update */
  var _useTrackTick = useState(0),
    setTrackTick = _useTrackTick[1];
  useEffect(function () {
    return onTrackedQuest(function () { setTrackTick(function (v) { return v + 1; }); });
  }, []);
  var _useState5 = useState(null),
    _useState6 = _slicedToArray(_useState5, 2),
    nearBuilding = _useState6[0],
    setNearBuilding = _useState6[1];
  /* v2.3.4105: deskTalkPick (v2.3.3868: the computer's door button swapped
     for "E  Talk to <name>" while a townsperson stood in range) is gone: E
     never talks, so a door's Enter button is always the door's */
  var _useState7 = useState(false),
    _useState8 = _slicedToArray(_useState7, 2),
    showPlayerList = _useState8[0],
    setShowPlayerList = _useState8[1];
  /* v2.3.2330: a ref mirror, so the 2 Hz roster interval (which has [] deps) can
     see whether the panel is open without being re-subscribed on every toggle. */
  var showPlayerListRef = useRef(false);
  /* v2.3.4884: and the list is built once as the panel opens (the interval below
     now builds it only while open), so it never shows empty or stale. */
  useEffect(function () {
    showPlayerListRef.current = !!showPlayerList;
    if (showPlayerList && stateRef.current && stateRef.current.others) setPlayerList(_buildPlayerList(stateRef.current));
  }, [showPlayerList]);
  var _useState9 = useState(null),
    _useState0 = _slicedToArray(_useState9, 2),
    inspectPlayer = _useState0[0],
    setInspectPlayer = _useState0[1]; /* {id, name, color, avatar, bro, x, y} */
  var _useState1 = useState([]),
    _useState10 = _slicedToArray(_useState1, 2),
    playerList = _useState10[0],
    setPlayerList = _useState10[1];
  var _useState11 = useState(false),
    _useState12 = _slicedToArray(_useState11, 2),
    showEmotes = _useState12[0],
    setShowEmotes = _useState12[1];
  var _useState13 = useState(false),
    _useState14 = _slicedToArray(_useState13, 2),
    showInfo = _useState14[0],
    setShowInfo = _useState14[1];
  /* v2.3.678: the old debug toggles (Armor ON/OFF top-left button + G hotkey,
     window.__btHideArmor) are retired -- armour visibility is now governed
     purely by the equip slots below, surfaced as inventory items in the
     Equipment menu. */
  /* Per-slot armour equip state (chest/legs) -- equip/unequip each gear slot
     live from the Equipment menu.  Mirrors gearCatalog.setEquip; default ids
     per slot. */
  var GEAR_DEFAULT_ID = { chest: 'steelplate', legs: 'steelgreaves', shirt: 'tshirt' };
  var _useStateGear = useState(function () {
    return { chest: getEquip('chest') !== 'none', legs: getEquip('legs') !== 'none', shirt: getEquip('shirt') !== 'none' };
  }),
    _useStateGear2 = _slicedToArray(_useStateGear, 2),
    gearWorn = _useStateGear2[0],
    setGearWorn = _useStateGear2[1];
  var toggleGearSlot = useCallback(function (slot) {
    /* ═══ v2.3.2640: THE TICK IS NOT A SIDE EFFECT OF A setState UPDATER ═══
       Owner, third report: "still problems with it sounding duplicated".

       v2.3.2637 put this call INSIDE the setGearWorn updater below. A
       setState updater must be PURE: React is free to invoke it more than
       once for a single dispatch, and does -- so one tap on Equip could ask
       for the sound twice, from inside a function whose contract says it may
       run again. That is a real double-play and no amount of picking better
       call sites would have fixed it, because the site was right and the
       PLACE within it was wrong.

       Out here it runs exactly once per gesture, which is what a gesture
       sound means. */
    BT_AUDIO.uiEquip();   /* v2.3.2659: gain + offset live in uiEquip, not here */
    setGearWorn(function (g) {
      var worn = !g[slot];
      setEquip(slot, worn ? GEAR_DEFAULT_ID[slot] : 'none');
      var ng = Object.assign({}, g);
      ng[slot] = worn;
      return ng;
    });
  }, []);
  /* v2.3.685: the dashboard Loadout can now equip/unequip the same gear slots
     (popup unequip -> bag).  Track external setEquip calls so this menu's
     WORN ARMOUR toggle reflects them instead of going stale. */
  useEffect(function () {
    return wireGearWornSync(setGearWorn);
  }, []);
  var _useState15 = useState([]),
    _useState16 = _slicedToArray(_useState15, 2),
    chatLog = _useState16[0],
    setChatLog = _useState16[1];
  var _useState19 = useState(0),
    _useState20 = _slicedToArray(_useState19, 2),
    unreadChats = _useState20[0],
    setUnreadChats = _useState20[1];
  var _useState21 = useState(0),
    _useState22 = _slicedToArray(_useState21, 2),
    collectScore = _useState22[0],
    setCollectScore = _useState22[1];
  var _useState23 = useState(null),
    _useState24 = _slicedToArray(_useState23, 2),
    collectMsg = _useState24[0],
    setCollectMsg = _useState24[1]; /* {emoji, text, ts} */
  /* v2.3.3527: `myBadges` (the dormant checker's copy of S.badges, read by
     nothing) went with BT_ACHIEVEMENTS */
  var _useState27 = useState(null),
    _useState28 = _slicedToArray(_useState27, 2),
    achievementMsg = _useState28[0],
    setAchievementMsg = _useState28[1]; /* {icon, name, ts} */
  var _useState29 = useState(null),
    _useState30 = _slicedToArray(_useState29, 2),
    rpgState = _useState30[0],
    setRpgState = _useState30[1];
  var _useState31 = useState(false),
    _useState32 = _slicedToArray(_useState31, 2),
    showStatScreen = _useState32[0],
    setShowStatScreen = _useState32[1];
  var _useState33 = useState(false),
    _useState34 = _slicedToArray(_useState33, 2),
    showEncyclopedia = _useState34[0],
    setShowEncyclopedia = _useState34[1];
  var _useState35 = useState('bestiary'),
    _useState36 = _slicedToArray(_useState35, 2),
    encyclopediaTab = _useState36[0],
    setEncyclopediaTab = _useState36[1]; /* 'bestiary' | 'codex' | 'materials' | 'zones' */
  var _useState37 = useState(null),
    _useState38 = _slicedToArray(_useState37, 2),
    dungeonCreator = _useState38[0],
    setDungeonCreator = _useState38[1]; /* custom dungeon config being edited */
  var _useState39 = useState('design'),
    _useState40 = _slicedToArray(_useState39, 2),
    dungeonCreatorTab = _useState40[0],
    setDungeonCreatorTab = _useState40[1]; /* 'design' | 'monsters' | 'store' | 'play' */
  var _useState41 = useState(false),
    _useState42 = _slicedToArray(_useState41, 2),
    showDungeonCreator = _useState42[0],
    setShowDungeonCreator = _useState42[1];
  /* v2.3.3016: the Wheel dungeon mouth you stand at (its land's id), for the
     Enter button -- synced from the game loop twice a second, as nearBuilding */
  var _useStateWD = useState(null),
    nearWheelDoor = _useStateWD[0],
    setNearWheelDoor = _useStateWD[1];
  /* v2.3.3032: the Wheel's building door you stand at, for the Enter button
     (its name on the sign: the button says "Enter BANK"; v2.3.7061: the
     saloon plot's says "Enter TAVERN", the owner's name, wheelBuildingDoors.js
     PLAYER_PLACE_NAMES) and, for a plot with nothing behind it yet, the id of the shut
     door -- both synced twice a second with nearBuilding */
  var _useStateWB = useState(null),
    nearDoorLabel = _useStateWB[0],
    setNearDoorLabel = _useStateWB[1];
  var _useStateWS = useState(null),
    nearShutDoor = _useStateWS[0],
    setNearShutDoor = _useStateWS[1];
  /* v2.3.3066: the Wheel hall whose door you stand at (data/wheelBuildingDoors.js
     WHEEL_HALL_DOORS: the Guild Hall, the Post Office, the Sheriff's Office),
     and a clan invite waiting for an answer (ClanInviteCard) -- both synced
     with nearBuilding */
  var _useStateWH = useState(null),
    nearHall = _useStateWH[0],
    setNearHall = _useStateWH[1];
  /* v2.3.3548: the farm's three buttons -- the bed's Sleep, the Dungeon
     Workshop and the Pet House -- as one number (1 | 2 | 4), synced with
     nearBuilding.  They are drawn from S._nearHouse, S._nearWorkshop and
     S._nearPetHouse, which the frame loop sets and nothing ever handed to
     React: since v2.3.2330 this tree no longer redraws twice a second, so the
     button came up only when something else redrew it.  Standing at the bed at
     full health, nothing did: no Sleep button (E and the right stick's tap,
     which read the flag themselves, still slept). */
  var _useStateFN = useState(0),
    setFarmNear = _useStateFN[1];
  /* v2.3.3258: the picture of the room behind the door you stand at is decoded
     while you stand there (game/buildingRooms.js), so the window opens with it
     and not a beat after; the first shop or hall door you reach (not the Town
     Hall's, where everyone starts) also starts the other rooms' bytes coming in
     idle moments.  Walk away and it is let go (a cap of one). */
  useEffect(function () {
    var _b = nearBuilding !== null && BUILDINGS[nearBuilding] ? BUILDINGS[nearBuilding] : null;
    var _panel = _b ? (_b.action || _b.id) : nearHall;
    warmRoom(_panel || null);
  }, [nearBuilding, nearHall]);
  var _useStateCI = useState(null),
    clanInvite = _useStateCI[0],
    setClanInvite = _useStateCI[1];
  var _useState43 = useState(false),
    _useState44 = _slicedToArray(_useState43, 2),
    showLeaderboard = _useState44[0],
    setShowLeaderboard = _useState44[1];
  var _useState45 = useState('level'),
    _useState46 = _slicedToArray(_useState45, 2),
    leaderboardTab = _useState46[0],
    setLeaderboardTab = _useState46[1]; /* 'level'|'lifeskills'|'ap'|'kills'|'dungeons'|'gold'|'playtime' */
  var _useState47 = useState('buy'),
    _useState48 = _slicedToArray(_useState47, 2),
    mktMode = _useState48[0],
    setMktMode = _useState48[1]; /* 'buy' | 'sell' */
  var _useState49 = useState('weapon'),
    _useState50 = _slicedToArray(_useState49, 2),
    mktCategory = _useState50[0],
    setMktCategory = _useState50[1];
  var _useState51 = useState('greatsword'),
    _useState52 = _slicedToArray(_useState51, 2),
    mktSubtype = _useState52[0],
    setMktSubtype = _useState52[1];
  var _useState53 = useState('iron'),
    _useState54 = _slicedToArray(_useState53, 2),
    mktTier = _useState54[0],
    setMktTier = _useState54[1];
  var _useState55 = useState(null),
    _useState56 = _slicedToArray(_useState55, 2),
    mktElement1 = _useState56[0],
    setMktElement1 = _useState56[1];
  var _useState57 = useState(null),
    _useState58 = _slicedToArray(_useState57, 2),
    mktElement2 = _useState58[0],
    setMktElement2 = _useState58[1];
  var _useState59 = useState(100),
    _useState60 = _slicedToArray(_useState59, 2),
    mktPrice = _useState60[0],
    setMktPrice = _useState60[1];
  var _useState61 = useState([]),
    _useState62 = _slicedToArray(_useState61, 2),
    mktOrders = _useState62[0],
    setMktOrders = _useState62[1]; /* combined local + remote orders */
  var _useState63 = useState(null),
    _useState64 = _slicedToArray(_useState63, 2),
    mktSellItem = _useState64[0],
    setMktSellItem = _useState64[1]; /* stash index for sell */
  var _useState65 = useState(false),
    _useState66 = _slicedToArray(_useState65, 2),
    showPetHouse = _useState66[0],
    setShowPetHouse = _useState66[1];
  var _useState67 = useState('pets'),
    _useState68 = _slicedToArray(_useState67, 2),
    petHouseTab = _useState68[0],
    setPetHouseTab = _useState68[1]; /* 'pets' | 'evolve' | 'enchant' */
  var _useState69 = useState(null),
    _useState70 = _slicedToArray(_useState69, 2),
    petEvolve1 = _useState70[0],
    setPetEvolve1 = _useState70[1]; /* pet index for evolution slot 1 */
  var _useState71 = useState(null),
    _useState72 = _slicedToArray(_useState71, 2),
    petEvolve2 = _useState72[0],
    setPetEvolve2 = _useState72[1]; /* pet index for evolution slot 2 */
  var _useState73 = useState(false),
    _useState74 = _slicedToArray(_useState73, 2),
    showFurniture = _useState74[0],
    setShowFurniture = _useState74[1];
  var _useState79 = useState(null),
    _useState80 = _slicedToArray(_useState79, 2),
    arenaStatus = _useState80[0],
    setArenaStatus = _useState80[1]; /* {status:'none'|'queued'|'fighting'|'eliminated', ...} */
  var _useState81 = useState(null),
    _useState82 = _slicedToArray(_useState81, 2),
    arenaTournament = _useState82[0],
    setArenaTournament = _useState82[1];
  var _useState83 = useState([]),
    _useState84 = _slicedToArray(_useState83, 2),
    arenaHistory = _useState84[0],
    setArenaHistory = _useState84[1];
  var _useState85 = useState(false),
    _useState86 = _slicedToArray(_useState85, 2),
    showGuildPanel = _useState86[0],
    setShowGuildPanel = _useState86[1];
  var _useState87 = useState('woodcutting'),
    _useState88 = _slicedToArray(_useState87, 2),
    guildSkill = _useState88[0],
    setGuildSkill = _useState88[1]; /* which guild is selected */
  var _useState89 = useState(100),
    _useState90 = _slicedToArray(_useState89, 2),
    arenaBetAmount = _useState90[0],
    setArenaBetAmount = _useState90[1];
  var _useState91 = useState(null),
    _useState92 = _slicedToArray(_useState91, 2),
    arenaBetTarget = _useState92[0],
    setArenaBetTarget = _useState92[1]; /* playerId bet on */
  var _useState93 = useState([]),
    _useState94 = _slicedToArray(_useState93, 2),
    arenaBets = _useState94[0],
    setArenaBets = _useState94[1]; /* [{playerId, amount, targetPlayerId, ts}] */
  var _useState95 = useState(false),
    _useState96 = _slicedToArray(_useState95, 2),
    showFeedback = _useState96[0],
    setShowFeedback = _useState96[1];
  var _useState97 = useState('browse'),
    _useState98 = _slicedToArray(_useState97, 2),
    feedbackTab = _useState98[0],
    setFeedbackTab = _useState98[1]; /* 'browse' | 'submit' */
  var _useState99 = useState('top'),
    _useState100 = _slicedToArray(_useState99, 2),
    feedbackSort = _useState100[0],
    setFeedbackSort = _useState100[1];
  var _useState101 = useState(null),
    _useState102 = _slicedToArray(_useState101, 2),
    feedbackTopic = _useState102[0],
    setFeedbackTopic = _useState102[1];
  var _useState103 = useState(null),
    _useState104 = _slicedToArray(_useState103, 2),
    feedbackCategory = _useState104[0],
    setFeedbackCategory = _useState104[1];
  var _useState105 = useState([]),
    _useState106 = _slicedToArray(_useState105, 2),
    feedbackTickets = _useState106[0],
    setFeedbackTickets = _useState106[1];
  var _useState107 = useState(''),
    _useState108 = _slicedToArray(_useState107, 2),
    feedbackText = _useState108[0],
    setFeedbackText = _useState108[1];
  var _useState109 = useState('combat'),
    _useState110 = _slicedToArray(_useState109, 2),
    feedbackSubmitTopic = _useState110[0],
    setFeedbackSubmitTopic = _useState110[1];
  var _useState111 = useState('add'),
    _useState112 = _slicedToArray(_useState111, 2),
    feedbackSubmitCategory = _useState112[0],
    setFeedbackSubmitCategory = _useState112[1];
  var _useState117 = useState(0),
    _useState118 = _slicedToArray(_useState117, 2),
    minigameScore = _useState118[0],
    setMinigameScore = _useState118[1];
  var _useState119 = useState(0),
    _useState120 = _slicedToArray(_useState119, 2),
    minigameTick = _useState120[0],
    setMinigameTick = _useState120[1];
  /* Close all menus — enforce single menu open at a time */
  var closeAllMenus = function closeAllMenus() {
    setShowStatScreen(false);
    setShowInventory(false);
    setShowSkills(false);
    setShowClanPanel(false);
    setShowSocialPanel(false);
    setShowEmotes(false);
    setShowInfo(false);
    setShowShop(false);
    setShowEncyclopedia(false);
    setShowLeaderboard(false);
    setShowGuildPanel(false);
    setShowFeedback(false);
  };
  /* §15 Onboarding — tutorial teaches by doing */
  var _useState123 = useState(function () {
      try {
        return parseInt(localStorage.getItem('bt_tutorial')) || 0;
      } catch (_unused0) {
        return 0;
      }
    }),
    _useState124 = _slicedToArray(_useState123, 2),
    tutorialStep = _useState124[0],
    setTutorialStep = _useState124[1];
  /* Keep tutorialStep on stateRef so the game loop (which doesn't re-mount on state change) reads the live value */
  stateRef.current._tutorialStep = tutorialStep;
  /* v2.3.1239: owner feedback — onboarding is now OPT-IN.  Instead of the
     step banners auto-appearing on first join, a brand-new player (no
     bt_tutorial flag yet) sees ONE small dismissible prompt.  The
     teach-by-doing step machine AND its banners only run once the player
     taps "Start tour" (tourStarted).  "No thanks"/✕ writes the same
     bt_tutorial='10' completion flag the finished tutorial sets, so it
     never nags again.  Veterans (flag already set — including anyone
     mid-tutorial under the old auto model) get neither the prompt nor the
     banners, exactly as before. */
  /* v2.3.1593 (owner: "remove the tutorial and the mayor bro pop up and
     greeting").  Hard-false instead of the localStorage probe, which is the
     whole removal: no prompt means nobody can tap "Start tour", tourStarted
     stays false, and the teach-by-doing step machine and its banners never
     run — they were already gated on it by v2.3.1239.  So one constant
     retires the entire onboarding flow without touching the step machine.
     The manual controls tutorial in Settings is deliberately untouched: it
     only opens on an explicit tap, so it is not a pop-up. */
  var _tourPromptInit = false;
  var _useStateTourP = useState(_tourPromptInit),
    _useStateTourP2 = _slicedToArray(_useStateTourP, 2),
    showTourPrompt = _useStateTourP2[0],
    setShowTourPrompt = _useStateTourP2[1];
  var _useStateTourS = useState(false),
    _useStateTourS2 = _slicedToArray(_useStateTourS, 2),
    tourStarted = _useStateTourS2[0],
    setTourStarted = _useStateTourS2[1];
  /* Mirror onto stateRef so the game loop's step machine can gate on it. */
  stateRef.current._tourStarted = tourStarted;
  /* v2.3.1235: Checkpoint B §7 — the onboarding banner must also yield to
     the controls-tutorial coach (it was showing through the spotlight at
     both test widths). Live subscription so the banner resumes on close. */
  var ctOpen = React.useSyncExternalStore(controlsTutorialBus.subscribe, controlsTutorialBus.isOpen);
  var _useState125 = useState(false),
    _useState126 = _slicedToArray(_useState125, 2),
    showInventory = _useState126[0],
    setShowInventory = _useState126[1];
  var _useState127 = useState(null),
    _useState128 = _slicedToArray(_useState127, 2),
    selectedItem = _useState128[0],
    setSelectedItem = _useState128[1]; /* {key, emoji, name} */
  var _useState129 = useState(false),
    _useState130 = _slicedToArray(_useState129, 2),
    showSkills = _useState130[0],
    setShowSkills = _useState130[1];
  var _useState131 = useState(false),
    _useState132 = _slicedToArray(_useState131, 2),
    showShop = _useState132[0],
    setShowShop = _useState132[1];
  var _useState133 = useState(null),
    _useState134 = _slicedToArray(_useState133, 2),
    buildingPanel = _useState134[0],
    setBuildingPanel = menus3StationGate(_useState134[1], function () { return stateRef.current && stateRef.current._serverCaps; }); /* v2.3.6872: the Blacksmith's window is the Counter under ?menus3 (menus3Wire.js; the same function every render); v2.3.6877: + the worker's caps (the Gem Works) */ /* 'shop'|'bank'|'enchant'|'cook'|'farm'|'party'|'exchange'|'forge'|'gemcut'|'woodwork' */
  /* v2.3.3481: the Cookhouse's fish game is gone (the owner: "Remove
     cookhouse fish game"; CookPanel.jsx, NO FISH ARE COOKED HERE), and with
     it its state here -- cookMinigame, and the 20 fps cookTick re-render that
     moved its marker.  Fish are cooked at a campfire (the worker's
     cook_request). */
  var _useState139 = useState(null),
    _useState140 = _slicedToArray(_useState139, 2),
    questPanel = _useState140[0],
    setQuestPanel = _useState140[1]; /* {npc, quest, status} or null */
  var _useState149 = useState(null),
    _useState150 = _slicedToArray(_useState149, 2),
    duelRequest = _useState150[0],
    setDuelRequest = _useState150[1]; /* {fromId, fromName, ts} or null */
  var _useState151 = useState(0),
    _useState152 = _slicedToArray(_useState151, 2),
    duelWager = _useState152[0],
    setDuelWager = _useState152[1]; /* gold wager for duels */
  var _useState153 = useState(null),
    _useState154 = _slicedToArray(_useState153, 2),
    threatIncoming = _useState154[0],
    setThreatIncoming = _useState154[1]; /* {fromId, fromName, fromLevel, ts, countdown, responded} */
  var _useState155 = useState(null),
    _useState156 = _slicedToArray(_useState155, 2),
    threatOutgoing = _useState156[0],
    setThreatOutgoing = _useState156[1]; /* {targetId, ts, cooldownUntil} */
  /* v2.3.1132: two-sided trade session snapshot (server truth from
     trade2_state) or the incoming-invite stub ({invite:true, ...}). */
  var _useStateTrade2 = useState(null),
    trade2 = _useStateTrade2[0],
    setTrade2 = _useStateTrade2[1];
  /* v2.3.1185: party roster snapshot (server truth from party_state)
     or the incoming-invite stub ({invite:true, ...}) — see PartyHUD. */
  var _useStateParty = useState(null),
    party = _useStateParty[0],
    setParty = _useStateParty[1];
  var _useState157 = useState(null),
    _useState158 = _slicedToArray(_useState157, 2),
    clanData = _useState158[0],
    setClanData = _useState158[1]; /* clan object or null */
  var _useState159 = useState(false),
    _useState160 = _slicedToArray(_useState159, 2),
    showClanPanel = _useState160[0],
    setShowClanPanel = _useState160[1];
  var _useState161 = useState(false),
    _useState162 = _slicedToArray(_useState161, 2),
    clanCreateMode = _useState162[0],
    setClanCreateMode = _useState162[1];
  var _useState163 = useState(function () {
      try {
        return JSON.parse(localStorage.getItem('bt_friends')) || [];
      } catch (e) {
        return [];
      }
    }),
    _useState164 = _slicedToArray(_useState163, 2),
    friendsList = _useState164[0],
    setFriendsList = _useState164[1];
  var _useState165 = useState(function () {
      try {
        return JSON.parse(localStorage.getItem('bt_blocked')) || [];
      } catch (e) {
        return [];
      }
    }),
    _useState166 = _slicedToArray(_useState165, 2),
    blockedList = _useState166[0],
    setBlockedList = _useState166[1];
  var _useState167 = useState(function () {
      try {
        return JSON.parse(localStorage.getItem('bt_muted')) || [];
      } catch (e) {
        return [];
      }
    }),
    _useState168 = _slicedToArray(_useState167, 2),
    mutedList = _useState168[0],
    setMutedList = _useState168[1];
  /* v2.3.1981: the mute list is a SERVER fact now (server/src/chatmod.js).
     It arrives as chat_mute_list on join and after every mutation, and
     chatMute.js republishes it through the localStorage mirror this state
     was seeded from — so without this subscription the Social panel and
     the inspect card would keep showing whatever THIS browser last
     remembered while the worker enforced something else.  A mute made on
     a phone has to be visibly in force on the laptop; that is the whole
     point of moving it off the device. */
  useEffect(function () {
    return subscribeMutes(function (list) { setMutedList(list); });
  }, []);
  /* v2.3.4365: and the block list, for the same reason: every Block and
     Unblock (the Friends page, the player card) goes through chatMute.js
     setBlockedId, and this copy follows the stored list (the sweep's V12
     P2-19: the card used to write this load-time copy back over it). */
  useEffect(function () {
    return subscribeBlocks(function (list) { setBlockedList(list); });
  }, []);
  var _useState169 = useState(false),
    _useState170 = _slicedToArray(_useState169, 2),
    showSocialPanel = _useState170[0],
    setShowSocialPanel = _useState170[1];
  var _useState171 = useState(false),
    _useState172 = _slicedToArray(_useState171, 2),
    showTrade = _useState172[0],
    setShowTrade = _useState172[1];
  var _useState173 = useState(null),
    _useState174 = _slicedToArray(_useState173, 2),
    tradeTarget = _useState174[0],
    setTradeTarget = _useState174[1]; /* {id, name} */
  var _useState175 = useState({}),
    _useState176 = _slicedToArray(_useState175, 2),
    tradeOffer = _useState176[0],
    setTradeOffer = _useState176[1]; /* {item_key: qty} */
  var _useState177 = useState({}),
    _useState178 = _slicedToArray(_useState177, 2),
    tradeRequest = _useState178[0],
    setTradeRequest = _useState178[1]; /* what we want */
  var _useState179 = useState(null),
    _useState180 = _slicedToArray(_useState179, 2),
    incomingTrade = _useState180[0],
    setIncomingTrade = _useState180[1]; /* received offer */
  var _useState181 = useState([]),
    _useState182 = _slicedToArray(_useState181, 2),
    campfires = _useState182[0],
    setCampfires = _useState182[1]; /* [{x,y,ts}] */
  var _useState183 = useState(null),
    _useState184 = _slicedToArray(_useState183, 2),
    levelUpMsg = _useState184[0],
    setLevelUpMsg = _useState184[1];
  /* v2.3.153: expose the setter to module-scope helpers
     (pushStatIncreaseNotice, addBuildProg) so they can fire the big
     LEVEL UP banner with kind=stat for build-stat ticks. Setter ref
     is stable across renders for useState so this is idempotent. */
  /* v2.3.4136: a banner that comes while a loading screen is up waits for it
     to go and is shown then with a fresh clock (ui/loadingGate.js) */
  if (typeof window !== 'undefined') window._setLevelUpMsg = function (m) {
    if (m && !worldReady()) { whenWorldReady(function () { setLevelUpMsg(Object.assign({}, m, { ts: Date.now() })); }); return; }
    setLevelUpMsg(m);
  };
  /* ═══ v2.3.1745: THE QUEST BANNER ═══
     Owner: "it would be cool if there was a 'QUEST ACCEPTED!' and 'QUEST
     COMPLETED!' when you start or turn in quests that appear over the quest
     modal menu the moment you accept or turn in the quest."
     Its OWN slot rather than a new kind on levelUpMsg, and the reason is
     functional, not tidiness: a turn-in pays XP, and XP can level you up in
     the same instant.  Sharing one useState would make the two celebrations
     race and the loser would simply never be drawn — most likely the level
     up, which is the bigger news.  Two slots, two vertical positions, both
     land. */
  var _useStateQb = useState(null),
    _useStateQb2 = _slicedToArray(_useStateQb, 2),
    questMsg = _useStateQb2[0],
    setQuestMsg = _useStateQb2[1];
  /* quests.js is a plain module, not a component — same window bridge the
     level-up banner uses (see above). */
  /* v2.3.1746: a one-deep queue, and the rule for who waits.
     A turn-in fires COMPLETED, and the worker's quest_reward_stashed notice
     lands a few hundred ms later — with a bare setter the notice would wipe
     the celebration almost immediately.  But queuing EVERYTHING is wrong the
     other way: turning in re-opens the dialogue on the next quest, so a
     player who taps Accept straight away would watch their banner arrive two
     seconds after the tap, which is the opposite of what was asked for.
     So: banners the PLAYER caused preempt; system notices (`queue: true`)
     wait their turn. */
  var questMsgRef = useRef(null);
  questMsgRef.current = questMsg;
  var questQueueRef = useRef([]);
  if (typeof window !== 'undefined') {
    window._setQuestMsg = function (m) {
      if (!m) { setQuestMsg(null); return; }
      /* v2.3.4136: not while a loading screen is up -- it waits, then comes
         with a fresh clock (ui/loadingGate.js) */
      if (!worldReady()) { whenWorldReady(function () { window._setQuestMsg(Object.assign({}, m, { ts: Date.now() })); }); return; }
      var cur = questMsgRef.current;
      if (m.queue && cur && Date.now() - cur.ts < questMsgMs(cur.kind)) {
        questQueueRef.current.push(m);
        if (questQueueRef.current.length > 3) questQueueRef.current.shift();
        return;
      }
      setQuestMsg(m);
    };
    /* published so the headless check reads the REAL hold time instead of
       keeping its own copy to drift out of sync */
    window.__QUEST_MSG_MS = QUEST_MSG_MS;
    /* v2.3.1816: the per-kind hold too, so mp-questbanner asserts the real
       numbers rather than a copy of them that drifts. */
    window.__QUEST_MSG_LONG_MS = QUEST_MSG_LONG_MS;
    window.__questMsgMs = questMsgMs;
    /* v2.3.2766: when the plate on screen (or the last one queued behind it)
       will be gone -- onboardingPace.js keeps the coach and the install card
       off the screen until then, so a new player gets one voice at a time. */
    window.__btQuestMsgUntil = function () {
      var c = questMsgRef.current;
      var until = c ? c.ts + questMsgMs(c.kind) : 0;
      if (questQueueRef.current.length) until = Math.max(until, Date.now() + 1000);
      return until;
    };
  }
  var _useState185 = useState(1),
    _useState186 = _slicedToArray(_useState185, 2),
    playerCount = _useState186[0],
    setPlayerCount = _useState186[1];
  var _useState187 = useState(false),
    _useState188 = _slicedToArray(_useState187, 2),
    joinFlash = _useState188[0],
    setJoinFlash = _useState188[1];
  /* ═══ v2.3.1980: PUBLISH THE ONLINE COUNT ONTO THE GAME STATE ═══
     `playerCount` is the authoritative room population -- the worker
     broadcasts it on every join and leave (`player_count`, getPlayerCount()
     over all sessions, so it is WORLD-wide and not the zone you happen to be
     standing in) and the client's own join/leave/ghost-sweep paths keep it
     honest in between.  All of that lands in this one React state, which the
     chat window cannot reach: ChatBubble is mounted by GameApp, outside this
     component.  Mirroring it onto stateRef is how every other cross-boundary
     read in this file is done, and it means the feed shows the SERVER's
     number rather than recounting S.others and disagreeing with it. */
  useEffect(function () {
    if (stateRef.current) stateRef.current._playerCount = playerCount;
  }, [playerCount]);
  /* ═══ v2.3.1814: WHICH PRE-GAME SCREEN, IF ANY ═══
     Owner: "character selections in terms of names and traits picked during
     login should be permanent.  When you load a character using the key it
     should just bring you into the game not the login menu anymore.  Which
     means a new login screen needs to be made."

     This used to be `useState(true)` under the comment "always show (fresh
     session each time)", which is the whole behaviour the owner is ending:
     the creator was the front door because a character was something you
     re-made every session.  Now there are three outcomes and the boot check
     picks between them:
       'checking' — asking the worker whether THIS device's key already has
                    a character (read-only; see _bootCharCheck below).
       'login'    — it does not, so: log in with a key, or create one.
       'create'   — the creator, now reached deliberately rather than by
                    default.
       null       — it does, so there is no pre-game screen at all and we
                    walk straight into town.
     Starting at 'checking' rather than 'login' matters: flashing the login
     screen for a moment before skipping it would undo the point of skipping
     it. */
  var _useState189 = useState('checking'),
    _useState190 = _slicedToArray(_useState189, 2),
    bootPhase = _useState190[0],
    setBootPhase = _useState190[1];
  /* v2.3.1861 held the name of the character this device's key already had,
     so the door could warn before overwriting it.  v2.3.1923 retired both the
     overwrite and the warning — a device keeps up to ten characters now — so
     the state is gone and the boot check's lookup feeds the ROSTER instead,
     which is a place the answer is still worth something. */
  var showWelcome = bootPhase === 'create';
  var setShowWelcome = function setShowWelcome(v) { setBootPhase(v ? 'create' : null); };
  /* v2.3.2219 (owner: "Create a character need a back button to main menu").
     NOT setShowWelcome(false) -- that means "done, walk into town" and maps
     to null.  Leaving the creator without a character is a THIRD outcome and
     has to name its phase.

     The ?create=1 param is stripped on the way out: the login screen sets it
     after minting a fresh key so the boot check cannot bounce a new key
     straight back to the door (v2.3.1861).  Left in place, a reload from the
     main menu would land in the creator again -- the screen the player just
     backed out of. */
  var backToMenu = function backToMenu() {
    try {
      if (sw('create')) {   /* v2.3.5342: the page's one reader */
        var _u = new URL(window.location.href);
        _u.searchParams.delete('create');
        window.history.replaceState(null, '', _u.pathname + _u.search + _u.hash);
      }
    } catch (e) { /* no URL/history (old webview): the phase change still stands */ }
    setBootPhase('login');
  };
  /* Bro Town intro video — overlays the game for ~4 s after character
     creation (fades out at 3 s).  Town music starts during the video. */
  var _useState229 = useState(false),
    _useState230 = _slicedToArray(_useState229, 2),
    showIntro = _useState230[0],
    setShowIntro = _useState230[1];
  /* v2.3.1219: Mayor Bro welcome greeting — queued after the loading intro
     fades, gated to once per browser (MayorGreeting.jsx owns the localStorage
     flag).  Only ever set from the IntroVideo onComplete below, so it never
     fires on an auto-rejoin/resume (which shows no intro). */
  var _useState231 = useState(false),
    showMayorGreeting = _useState231[0],
    setShowMayorGreeting = _useState231[1];
  var showLogin = false; /* disabled — no passphrase system */
  var showNameModal = showWelcome;
  var _useState191 = useState(''),
    _useState192 = _slicedToArray(_useState191, 2),
    nameInput = _useState192[0],
    setNameInput = _useState192[1];
  var _useState193 = useState(null),
    _useState194 = _slicedToArray(_useState193, 2),
    selectedAvatar = _useState194[0],
    setSelectedAvatar = _useState194[1];
  var _useState195 = useState(''),
    _useState196 = _slicedToArray(_useState195, 2),
    nftIdInput = _useState196[0],
    setNftIdInput = _useState196[1];
  var _useState197 = useState(null),
    _useState198 = _slicedToArray(_useState197, 2),
    nftLookup = _useState198[0],
    setNftLookup = _useState198[1]; /* {ID, Image, broType} or null */
  var _useState199 = useState(false),
    _useState200 = _slicedToArray(_useState199, 2),
    nftLoading = _useState200[0],
    setNftLoading = _useState200[1];
  var _useState201 = useState(''),
    _useState202 = _slicedToArray(_useState201, 2),
    nftError = _useState202[0],
    setNftError = _useState202[1];
  /* Headwear picker selection (login screen). Mirrors the headwearCatalog
     store so the on-screen highlight updates; setHeadwear() persists +
     tells the renderer to swap textures. */
  var _hwSelState = useState(getHeadwear()),
    headwearSel = _hwSelState[0],
    setHeadwearSel = _hwSelState[1];
  var _fhSelState = useState(getFacialHair()),
    facialHairSel = _fhSelState[0],
    setFacialHairSel = _fhSelState[1];
  /* v2.3.2361: eyewear, the same store-mirror pair as the beard above. */
  /* v2.3.2643: the eye style, the same store-mirror pair as the eyewear below. */
  var _esSelState = useState(getEyeStyle()),
    eyeStyleSel = _esSelState[0],
    setEyeStyleSel = _esSelState[1];
  /* v2.3.2682: the species, the same store-mirror pair. */
  var _spSelState = useState(getSpecies()),
    speciesSel = _spSelState[0],
    setSpeciesSel = _spSelState[1];
  var _ewSelState = useState(getEyewear()),
    eyewearSel = _ewSelState[0],
    setEyewearSel = _ewSelState[1];
  var _hairSelState = useState(getHair()),
    hairSel = _hairSelState[0],
    setHairSel = _hairSelState[1];
  var _skinSelState = useState(getSkin()),
    skinSel = _skinSelState[0],
    setSkinSel = _skinSelState[1];
  var _hairColorSelState = useState(getHairColor()),
    hairColorSel = _hairColorSelState[0],
    setHairColorSel = _hairColorSelState[1];
  var _hatColorSelState = useState(getHatColor()),
    hatColorSel = _hatColorSelState[0],
    setHatColorSel = _hatColorSelState[1];
  /* v2.3.2424: the eyewear colour, threaded exactly like the hat's. */
  var _eyewearColorSelState = useState(getEyewearColor()),
    eyewearColorSel = _eyewearColorSelState[0],
    setEyewearColorSel = _eyewearColorSelState[1];
  /* v2.3.1928: eye colour, same shape as every other creator selection. */
  var _eyeColorSelState = useState(getEyeColor()),
    eyeColorSel = _eyeColorSelState[0],
    setEyeColorSel = _eyeColorSelState[1];
  /* v2.3.1953: height + frame, mirrored into React the same way every other
     pick is — the store is the truth, this is what re-renders the tiles and
     re-runs the preview draw. */
  var _heightSelState = useState(getBuildHeight()),
    heightSel = _heightSelState[0],
    setHeightSel = _heightSelState[1];
  /* v2.3.1996: frame is locked to medium, so getBuildFrame() only ever answers
     'medium' and this state never changes.  Kept rather than deleted because
     the preview and the portrait still take a buildFrame, and because putting
     a second frame back is then FRAME_CATALOG plus a picker -- not a re-thread
     of every call site.  setFrameSel is passed down for the same reason. */
  var _frameSelState = useState(getBuildFrame()),
    frameSel = _frameSelState[0],
    setFrameSel = _frameSelState[1];
  var _beardColorSelState = useState(getFacialHairColor()),
    beardColorSel = _beardColorSelState[0],
    setBeardColorSel = _beardColorSelState[1];
  var _shirtSelState = useState(getShirt()),
    shirtSel = _shirtSelState[0],
    setShirtSel = _shirtSelState[1];
  var _shirtColorSelState = useState(getShirtColor()),
    shirtColorSel = _shirtColorSelState[0],
    setShirtColorSel = _shirtColorSelState[1];
  var _pantsSelState = useState(getPants()),
    pantsSel = _pantsSelState[0],
    setPantsSel = _pantsSelState[1];
  var _shoesSelState = useState(getShoes()),
    shoesSel = _shoesSelState[0],
    setShoesSel = _shoesSelState[1];
  /* Which appearance-picker category is active.  v2.3.797: single active
     tab string (replaces the v2.3.711 accordion's expanded-map) — the
     creator always shows exactly one category.  v2.3.1251: always a TYPE
     key; NameModal derives the five-group tab state (Hair/Face/Top/
     Bottom/Feet) from it.  'hair' is the landing type (the mockup's
     Hair group opens on its Hair subtype).
     v2.3.3526 (the owner, of the 2026-10-19 review's "which tab the creator
     opens on": "Go recommended on everything"): it opens on SKIN -- the
     species and skin tone are what the rest is built on, and the Skin tab's
     card shows the drawing (a tattoo) at once; Hair is one tap away.  The
     camera still opens on the whole figure (previewZoom below), and a game
     with no species and no skin recolour falls back to 'hair' (NameModal
     `_activeType`). */
  /* v2.3.3589: and on SPECIES now, the tab that holds the species picker
     since it left the Skin tab (owner: "Yes make species it's own button"):
     of the two halves v2.3.3526 opened on, the species is the one the rest is
     built on, and the Skin tab, with its tattoo card, is the next tab along. */
  var _catState = useState('species'),
    activeCat = _catState[0],
    setActiveCat = _catState[1];
  /* v2.3.1251: the v2.3.834/835 collapse-on-select state (objPicked/
     objOpen/colOpen + markObjPicked) is retired — the approved mockup
     always shows the full option strip with the colors directly below,
     so nothing collapses and colors need no reveal gate. */
  /* Live character preview on the login screen -- redraws whenever any
     cosmetic selection (or the preview angle) changes. */
  var previewCanvasRef = useRef(null);
  /* v2.3.1951: the tap-zoom moved up here from NameModal.  It was local while
     it only resized a box inside that component; it now also tells the preview
     camera to pull back to the whole figure, and that wiring lives in this
     file beside activeCat, which was lifted for the same reason. */
  /* ═══ v2.3.1994: THE CREATOR OPENS ON THE WHOLE CHARACTER ═══
     Owner: "When first getting to the character design screen have the
     character zoomed out normally instead of zooming in by default for his
     hair."

     `previewZoom` true means the WHOLE FIGURE (focusForCat returns FOCUS_FULL,
     and NameModal gives the stage its taller frame) -- the name is a leftover
     from when tapping the character was the only thing that moved the camera.
     It started false, so the very first thing a new player saw was a close-up
     of the top of a head, because `activeCat` starts on 'hair' and v2.3.1951
     wired the camera to follow the open category.  That is the right behaviour
     for a category you CHOSE and the wrong one for the category that merely
     happens to be first.
     So the camera starts pulled back and the category framing engages the
     moment you pick a tab (setActiveCat below) -- the feature is kept, it just
     stops firing before anyone has asked it to. */
  var _zmState = useState(true),
    previewZoom = _zmState[0],
    setPreviewZoom = _zmState[1];
  /* Picking a trait category IS the "aim the camera here" gesture, so it ends
     the opening wide shot.  One place, so the two states can never disagree
     about whether the camera has been aimed yet. */
  var pickPreviewCat = function (c) { setActiveCat(c); setPreviewZoom(false); };
  /* v2.3.711: drag-to-rotate -- horizontal swipes on the preview canvas step
     the facing every 26px of travel; the corner buttons remain for
     discoverability.  Holds the last x where a step fired. */
  var _dragRotX = useRef(null);
  /* Which of the 8 compass directions the preview faces; rotate buttons step
     through them.  Clockwise order. */
  var _PREVIEW_DIRS = ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest'];
  var _previewDirState = useState('southwest'),
    previewDir = _previewDirState[0],
    setPreviewDir = _previewDirState[1];
  var rotatePreview = function (step) {
    var i = _PREVIEW_DIRS.indexOf(previewDir);
    if (i < 0) i = 0;
    setPreviewDir(_PREVIEW_DIRS[(i + step + _PREVIEW_DIRS.length) % _PREVIEW_DIRS.length]);
  };
  /* v2.3.2459: WHICH WAY THE PREVIEW IS FACING, for a scenario to read.
     mp-spinfeet asserts that the boots land on one line at every facing, and
     it names two of them (the owner reported north and south).  Without this
     it had to INFER the facing from the drag order -- so a change to the 26px
     step threshold would have relabelled every row while the assertions went
     on passing, which is the quiet kind of wrong.  Stamped the way
     __btBootRoute and __btInkAim are, and for the same reason: a probe cannot
     ask a ref. */
  try { if (typeof window !== 'undefined') window.__btPreviewDir = previewDir; } catch (e) {}
  useEffect(function () {
    return wireCharacterPortrait(previewCanvasRef, {
      previewDir: previewDir,
      skinSel: skinSel, pantsSel: pantsSel, shoesSel: shoesSel,
      hairSel: hairSel, hairColorSel: hairColorSel,
      facialHairSel: facialHairSel, beardColorSel: beardColorSel,
      headwearSel: headwearSel, hatColorSel: hatColorSel, eyeColor: eyeColorSel,
      eyewearColor: eyewearColorSel,   /* v2.3.2424 */
      eyewearSel: eyewearSel,   /* v2.3.2361 */
      eyeStyleSel: eyeStyleSel,   /* v2.3.2643 */
      speciesSel: speciesSel,   /* v2.3.2682 */
      shirtSel: shirtSel, shirtColorSel: shirtColorSel,
      buildHeight: heightSel, buildFrame: frameSel,   /* v2.3.1953 */
      /* v2.3.1951: which tab is open drives where the preview camera looks,
         and the tap-zoom overrides it with the whole figure. */
      activeCat: activeCat, zoomedOut: previewZoom,
    });
    /* ═══ v2.3.1818: showNameModal IS A DEPENDENCY ═══
       Owner: "loading character assets seems slow (no char in image)."

       Not slow — never drawn, and this was my own regression from
       v2.3.1814.  wireCharacterPortrait opens with
       `if (!previewCanvasRef.current) return;`, which was harmless while the
       creator WAS the landing screen: the canvas existed on mount, so the
       first run of this effect always found it.  Putting a login screen in
       front of the creator made it mount LATER, so this effect ran against a
       null ref, returned, and — with only the trait selections in its
       dependency list — never ran again.  The stage sat empty until the
       player happened to change a trait.

       Diagnosed rather than guessed: the preview canvas was still 300x150
       (the HTML default, so nothing had ever sized it) and carried no
       `__pseq`, the counter drawCharacterPortrait stamps on its FIRST call.
       No throw, no error — the draw simply never happened, which is why it
       reads as a slow load.

       Listing the mount flag is the whole fix: the effect re-runs when the
       creator appears, the ref is attached by then, and the portrait draws. */
  }, [showNameModal, previewDir, skinSel, pantsSel, shoesSel, hairSel, hairColorSel, facialHairSel, beardColorSel, headwearSel, hatColorSel, shirtSel, shirtColorSel, eyeColorSel, eyeStyleSel /* v2.3.2643 */, speciesSel /* v2.3.2682 */, eyewearSel, eyewearColorSel /* v2.3.2424 */, heightSel, frameSel, activeCat, previewZoom]);
  /* v2.3.715: the welcome modal is dead network time -- start pulling the
     heavy in-game sheets (network/decode only; the CPU bakes still run
     behind the intro overlay via preloadPlayerAssets in joinTown) and warm
     the intro clip so it starts instantly on PLAY.  The video element is
     held in a ref so the prefetch isn't garbage-collected mid-download. */
  var _introWarmRef = useRef(null);
  useEffect(function () {
    return wireSplashPrewarm(showNameModal, _introWarmRef);
  }, [showNameModal]);
  /* v2.3.722: torch crackle, extracted from the owner's flame clip.
     Browsers refuse un-muted autoplay, so it arms on the modal's first
     pointerdown (any tap counts), loops quietly, and stops when the
     modal closes (PLAY). */
  useEffect(function () {
    return wireTorchCrackle(showNameModal);
  }, [showNameModal]);
  /* v2.3.830: splash theme music (owner's chiptune adventure track).  Same
     autoplay-policy dance as the torch crackle — browsers block un-muted
     autoplay, so it arms on the modal's first pointerdown and loops.
     v2.3.831: it now KEEPS PLAYING through the loading screen (held in
     themeAudioRef, not stopped on the modal's cleanup); IntroVideo
     crossfades it into the town ambience at the transition.  start() is a
     no-op if the theme is already armed so re-renders don't double it. */
  useEffect(function () {
    return wireThemeMusic(showNameModal, themeAudioRef);
  }, [showNameModal]);
  /* The long-hair sprite is ~88% pure black, so a light hair color over-
     processes into a black band around the face (see characterPortrait recolor
     note).  Restrict that one style to dark colors only; clamp the selection
     back to default if a style switch or a returning player leaves it light. */
  var LONG_HAIR_COLORS = ['black'];
  useEffect(function () {
    clampLongHairColor(hairSel, hairColorSel, setHairColorSel);
  }, [hairSel]);
  /* Category picker helpers: shared tile primitives for the tabs-and-
     drawer creator (v2.3.797 vertical-flow redesign) — thumbnail tiles for
     styles, color chips for colors; the current pick gets a gold ring and
     a check badge. */
  var _apTileStyle = function (sel, size) {
    /* v2.3.731: lighter tile wells (dark thumbs like black hair were
       invisible on the old near-black tiles) + gold ring on the pick.
       v2.3.742: white/light-gray CHECKER wells (owner request).
       v2.3.800: checker -> soft light-gray GRADIENT (owner request) —
       still light enough that dark art silhouettes; selection still
       rides on the gold ring + badge. */
    /* v2.3.1307 (ChatGPT round-7): the bright lavender border on EVERY
       tile made everything look selected — unselected tiles drop to a
       thin muted slate line; only the pick carries the 2px brass ring
       (+ the painted check badge below). */
    /* v2.3.1527: a consistent inset on every tile (owner).  The art inside is
       object-fit: contain, so a wide hat used to run edge to edge while a
       narrow one floated in the middle — the tiles read as different sizes.
       Padding is a share of the tile, not a fixed 2px, so the inset stays
       proportional as --cc-tile changes with the viewport. */
    /* ═══ v2.3.2454: THE OWNER'S PAINTED TILE, IN TWO STATES ═══
       Owner, with both frames: "use these instead of the plain white cards
       (backgrounds for trait items) ... for default vs selected (checkmark)".

       So the tile IS the art now: cc-tile.png is the resting card (thin dark
       gold rim, navy bezel, pale panel) and cc-tile-on.png is the picked one
       (bright thick gold, and the check badge painted into its bottom-right
       corner).  Everything the CSS used to say about selection goes with it --
       the 2px brass ring (v2.3.1307) and the separate check badge (v2.3.711 /
       v2.3.1307) are both drawn INSIDE the selected art, and running either
       alongside it would double the mark.

       BOTH FILES WERE CUT ON ONE SHARED CROP BOX, so the frame does not shift
       or resize between states -- only its metal changes.  Their ink is
       trimmed to the tile's own edges (the sources carried ~11% of
       transparent margin), which is why this needs no background-size fudge.

       PADDING 9% -> 14%: the old flat card had a 1px border and the art
       could run to its edge; this frame is real, and 9% put a wide hat's
       silhouette on top of the gold.  14% seats the thumbnail inside the
       pale panel, which is the point of a frame. */
    return { width: size, height: size, flex: '0 0 auto', padding: '14%', cursor: 'pointer', boxSizing: 'border-box',
      position: 'relative',
      background: 'url(/ui/welcome/cc/' + (sel ? 'cc-tile-on.png' : 'cc-tile.png') + '?v=' + BUILD_INFO.version + ') center/100% 100% no-repeat',
      border: 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'center' };
  };
  /* v2.3.711: explicit checkmark badge on the picked tile.
     v2.3.1307: the owner's painted gold-coin check replaces the flat
     purple disc (round-7 icon set).
     ═══ v2.3.2454: RETIRED -- THE CHECK IS PAINTED INTO THE TILE ═══
     cc-tile-on.png carries its own check in the bottom-right corner, so this
     overlay would put a second one beside it.  The helper goes rather than
     being left unused: an unused overlay is the kind of thing a later edit
     re-adds "because it exists".  cc-selected.webp stays on disk -- this is a
     decision about what the picked tile wears, not a deletion of the art. */
  /* ═══ v2.3.1932: THE OPTION TILES SHOW THE THREE-QUARTER VIEW ═══
   *
   * Owner: "For the trait picker option previews (options within each trait
   * category) can you actually show the southwest orientation instead of the
   * current south face?"
   *
   * `thumb.png` is the SOUTH view — dead-on and symmetric, so a swept fringe
   * reads as a blob and an angled helmet reads as a plain dome.  `thumb-sw.png`
   * is the same tight crop taken from the southwest art
   * (tools/ui/make-southwest-thumbs.mjs), which is the angle the character
   * sheet already draws for the same reason: three-quarter shows the front AND
   * the side.  The picker now agrees with the figure it is dressing.
   *
   * onError falls back to thumb.png rather than leaving a broken tile.  All 49
   * traits have southwest art today and the generator asserts it (--check), but
   * a trait added without it should look old, not broken. */
  /* v2.3.6745 (card KEEP part 6): each at its file's version (assetUrl), not BUILD_INFO.version (package.json's
     hand-kept 2.3.2324, which a redrawn thumbnail never moved: a phone kept the old one); /sprites/traits/ kept a year */
  var _thumbSrc = function (cat, id) { return assetUrl('/sprites/traits/' + cat + '/' + id + '/thumb-sw.png'); };
  var _thumbFallback = function (e, cat, id) {
    var el = e && e.currentTarget;
    if (!el || el.dataset.fellBack) return;
    el.dataset.fellBack = '1';
    el.src = assetUrl('/sprites/traits/' + cat + '/' + id + '/thumb.png');
  };
  var _swatchTile = function (opt, selId, onSet, size, thumbCat, thumbItem) {
    /* The 'default' option = keep the item's original color (no recolor).
       v2.3.711: the old diagonal-slash cue read poorly (owner feedback).
       Now: trait colors (hat/hair/beard/shirt) pass thumbCat/thumbItem and
       the default tile shows the selected item's own thumbnail in its
       original colors -- "this is what you get".  Body colors (skin/pants/
       shoes) keep a plain swatch: their catalog 'default' swatches ARE the
       sprite's native colors, so the swatch is accurate as-is. */
    var sel = selId === opt.id;
    /* v2.3.1932: southwest here too.  This tile is the SAME item as the strip
       above it ("this is what you get"), so leaving it facing south would put
       two different angles of one hat side by side. */
    var inner = opt.id === 'default' && thumbCat && thumbItem && thumbItem !== 'none'
      ? /*#__PURE__*/React.createElement("img", { src: _thumbSrc(thumbCat, thumbItem), alt: 'Original',
          onError: function (e) { _thumbFallback(e, thumbCat, thumbItem); },
          style: { width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' } })
      : /*#__PURE__*/React.createElement("div", { style: { width: '100%', height: '100%', borderRadius: 5, background: opt.swatch, border: '1px solid rgba(0,0,0,0.35)', boxSizing: 'border-box' } });
    return /*#__PURE__*/React.createElement("button", {
      key: 'c_' + opt.id, type: 'button', title: opt.id === 'default' ? 'Original color' : opt.name,
      onClick: function () { onSet(opt.id); }, style: _apTileStyle(sel, size || 32)
    }, inner);   /* v2.3.2454: the check is painted into cc-tile-on.png */
  };
  /* ═══ v2.3.1953: THE BUILD TILE ═══
     Height and frame have no sprite to show and no colour to swatch — they are
     two numbers — so the tile draws what they DO: a stick silhouette scaled by
     that option's own multiplier, with a ghost of the average build behind it
     so the difference is visible in the tile rather than only on the stage.
     Inline SVG rather than art: it is five shapes, it scales to any density,
     and the animation-preload law's whole reason (an asset that loads late
     hitches) does not apply to one that is never fetched.  Same precedent as
     the designer's pencil (v2.3.1946). */
  var _buildTile = function (opt, selId, onSet, axis, size) {
    var sel = selId === opt.id;
    /* ═══ THE ICON EXAGGERATES.  DELIBERATELY. ═══
       A 12% difference is plain on a 300px character and invisible on a 30px
       glyph, so the tile draws the option at 2.2x its real deviation from
       average.  This is an ICON, not a preview — the preview is the bro on the
       stage, who moves the moment you tap, and who moves by the REAL amount.
       Understating the choice in the picker would make three of these tiles
       look identical, which is worse than overstating it. */
    var _ex = 1 + (opt.mul - 1) * 2.2;
    var sx = axis === 'frame' ? _ex : 1;
    var sy = axis === 'frame' ? 1 : _ex;
    var _figure = function () {
      return /*#__PURE__*/React.createElement("g", {
        /* Anchored on the FEET, like everything else in this feature: a figure
           that grew about its middle would float above the tile's baseline and
           the three of them would no longer line up. */
        transform: 'translate(20,36) scale(' + sx + ',' + sy + ') translate(-20,-36)',
        fill: '#3a4450'
      },
      /*#__PURE__*/React.createElement("circle", { cx: 20, cy: 9.5, r: 5 }),
      /*#__PURE__*/React.createElement("rect", { x: 13, y: 15.5, width: 14, height: 11.5, rx: 3 }),
      /*#__PURE__*/React.createElement("rect", { x: 14.8, y: 27, width: 4.2, height: 9, rx: 1.4 }),
      /*#__PURE__*/React.createElement("rect", { x: 21, y: 27, width: 4.2, height: 9, rx: 1.4 }));
    };
    return /*#__PURE__*/React.createElement("button", {
      key: 'b_' + opt.id, type: 'button', title: opt.name,
      onClick: function () { onSet(opt.id); }, style: _apTileStyle(sel, size || 52)
    },
    /*#__PURE__*/React.createElement("div", { style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start' } },
      /*#__PURE__*/React.createElement("span", {
        /* Caption ABOVE the silhouette: the selected tile's check badge sits
           in the bottom-right corner, and a caption under the figure ran into
           it — "Average" came back as "Averag(check)".  Above it, the badge has
           the corner to itself and the label is never clipped. */
        style: { fontSize: 11, fontWeight: 800, letterSpacing: '.02em', color: '#3a4450', lineHeight: 1, flex: '0 0 auto' }
      }, opt.name),
      /*#__PURE__*/React.createElement("svg", {
        /* Headroom above and to the sides so the exaggerated `tall` and
           `large` figures are drawn whole rather than cropped at the box. */
        viewBox: '-4 -8 48 46', "aria-hidden": true, focusable: 'false',
        preserveAspectRatio: 'xMidYMax meet',
        /* overflow visible so a `tall` figure is not clipped by its own box —
           the ghost behind it is the reference, and a silhouette cropped at
           the crown would understate exactly the thing being picked. */
        style: { overflow: 'visible', display: 'block', flex: '1 1 auto', width: '100%', minHeight: 0 }
      },
      /* No ghost-of-average behind it: the first cut drew one and on `Short`
         its head floated above the real figure's, reading as a second head.
         Three tiles in a row ARE the comparison. */
      _figure())),
    null);   /* v2.3.2454: the check is painted into cc-tile-on.png */
  };
  var _thumbTile = function (cat, opt, selId, onSet, size) {
    var sz = size || 50;
    var sel = selId === opt.id;
    return /*#__PURE__*/React.createElement("button", {
      key: 's_' + opt.id, type: 'button', title: opt.name, 'aria-label': opt.name,
      /* v2.3.3481: the 2026-10-19 UI review -- a tab with no colour row now
         gives its band to this grid (NameModal, .bt-cc-colors--yield), so the
         first pick of a hat, hair or beard brings the row in and the strip
         gets ~145px shorter; a tile tapped near the strip's foot would slide
         under it.  After the pick has drawn, scroll THE STRIP (only) by what
         the tile overhangs.  Arithmetic, not scrollIntoView, which can also
         scroll the overflow:hidden creator itself (TRAPS §64).  The tapped
         element is the one to keep: a picked tile has no class of its own
         (its pick is only its background art). */
      onClick: function (e) {
        onSet(opt.id);
        var b = e.currentTarget;
        requestAnimationFrame(function () {
          var s = b.parentNode;
          if (!s) return;
          var over = b.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom;
          if (over > 0) s.scrollTop += over + 4;
        });
      },
      style: _apTileStyle(sel, sz)
    }, opt.id === 'none'
      /* v2.3.1307 (round-7): the dashed circle read as a missing asset /
         loading placeholder — the painted bald-head "none" icon with a
         tiny None caption replaces it. */
      /* v2.3.3481: the 2026-10-19 UI review -- the picked "Human" tile read
         "Huma" + the check: the check is PAINTED into cc-tile-on.png's
         bottom-right corner, so it cannot be moved, and "Human" is wider than
         "None".  On the species strip the caption goes ABOVE the icon, as
         _buildTile's does for the same reason ("Averag" + the check); the check
         then lands on the round icon's empty corner.  "None" tiles keep their
         look.
         v2.3.3481: and the Eyes strip the same: its 'none' is the bro's own
         eyes, so it is captioned with its name, "Normal" (eyeStyleCatalog.js),
         which is as wide as "Human" and goes above the icon for the same
         reason. */
      ? /*#__PURE__*/React.createElement("div", { style: { width: '100%', height: '100%', display: 'flex', flexDirection: (cat === 'species' || cat === 'eyestyle') ? 'column-reverse' : 'column', alignItems: 'center', justifyContent: 'center' } },
          /* v2.3.3592: the owner: "the 'None' option should show a thumbnail
             of what that means - for example human should just show a hemi
             bro head (maybe the one without the eyes to focus on just the
             shape)".  The collection's own plain bro (tools/ui/
             make_none_tiles.py): with no eyes for the Human and wherever None
             takes something OFF the bro (hair, hats, beards, shirts, capes),
             with the collection's Normal Eyes where None is the bro's own eyes
             (the Eyes strip's Normal, and no eyewear).  v2.3.3526's no-entry
             sign and the painted bald head step aside. */
          /*#__PURE__*/React.createElement("img", { src: ((cat === 'eyestyle' || cat === 'eyewear') ? '/ui/welcome/cc/cc-none-eyes.png?v=' : '/ui/welcome/cc/cc-none-bro.png?v=') + BUILD_INFO.version, alt: 'None', draggable: false, style: { width: cat === 'species' ? '100%' : '68%', height: cat === 'species' ? '100%' : '68%', objectFit: 'contain', imageRendering: 'pixelated' } }),
          /* v2.3.4323 (owner): the bro-type buttons carry no words -- the picture fills the button (aria-label keeps the name) */
          cat === 'species' ? null : /*#__PURE__*/React.createElement("span", { style: { fontSize: 11, fontWeight: 700, letterSpacing: '.06em', color: '#3a4450', lineHeight: 1 } }, (cat === 'species' || cat === 'eyestyle') ? opt.name : "None"))   /* v2.3.2682: on the species strip 'none' is the Human; v2.3.3481: on the Eyes strip, Normal */
      /* v2.3.3481: the 2026-10-19 UI review -- the eye styles' tiles are
         whole heads and shoulders (make_eyestyle_thumbs.py), so the eyes, the
         one thing that differs, were a band ~6 CSS px tall and Sleepy read as
         ordinary eyes.  On the Eyes strip only, the picture is drawn 1.7x
         about the eyes (measured where the four thumbs differ: 38% across,
         36-40% down) and clipped to the tile's panel; pixelated, so the scale
         stays crisp.  The frame and every other strip are untouched. */
      /* v2.3.3814: lane A's judge pass, "only the first bro type is labelled
         (Human)": the Human was captioned because it is the strip's 'none'
         (every 'none' tile is), and the Monkey and the Alien were pictures
         alone.  Every bro type now wears its name, above its picture as the
         Human's does (clear of the check painted in the tile's corner). */
      : cat === 'species'
        ? /*#__PURE__*/React.createElement("div", { style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column-reverse', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 4 } },
            /* v2.3.4323 (owner: "monkey and alien heads need to be the same size as the human heads on the buttons"):
               the monkey's and alien's pictures are a small head and shoulders (head ~64 px of 128 wide; the Human's is
               96), so they are drawn 1.5x about a point that puts the head's top and middle where the Human's are
               (top at y 10 of 128, centred); the neck and shoulders go off the button's foot */
            /*#__PURE__*/React.createElement("img", { src: _thumbSrc(cat, opt.id), alt: opt.name, decoding: 'async', draggable: false,
              onError: function (e) { _thumbFallback(e, cat, opt.id); },
              style: { width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated', transform: 'scale(1.5)', transformOrigin: '47% 40.6%' } }))   /* v2.3.4323 (owner: "remove the text labels for human, monkey, and alien on the buttons to make the icons fill the buttons") */
      : cat === 'eyestyle'
        ? /*#__PURE__*/React.createElement("div", { style: { width: '100%', height: '100%', overflow: 'hidden', borderRadius: 4 } },
            /*#__PURE__*/React.createElement("img", { src: _thumbSrc(cat, opt.id), alt: opt.name, decoding: 'async',
              onError: function (e) { _thumbFallback(e, cat, opt.id); },
              style: { width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated', transform: 'scale(1.7)', transformOrigin: '38% 40%' } }))
        : /*#__PURE__*/React.createElement("img", { src: _thumbSrc(cat, opt.id), alt: opt.name, decoding: 'async',
            onError: function (e) { _thumbFallback(e, cat, opt.id); },
            style: { width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' } }),
    null);   /* v2.3.2454: the check is painted into cc-tile-on.png */
  };
  /* v2.3.797: the collapsed-pill kit (_swOf/_miniThumb/_miniSwatch summary
     previews, _chevron, _pillBox/_pillLabel chrome and the _apPill
     accordion itself — the v2.3.710-735 rail era) is retired: the
     vertical-flow redesign renders categories as text tabs with one
     shared drawer, inline in the modal JSX.  The tile helpers above
     (_apTileStyle/_checkBadge/_swatchTile/_thumbTile) carry over
     unchanged. */
  var randomizeAppearance = function () {
    var rpick = function (c) { return c[Math.floor(Math.random() * c.length)].id; };
    /* v2.3.1494: only roll what is still offered.  Rolling a disabled recolor
       would look like a broken button -- the swatch changes, the character
       does not -- and would still persist and broadcast the dead pick. */
    /* v2.3.2665: SKIN_ROLL_CATALOG, not SKIN_CATALOG -- the species base tones
       are out of the random pool (see the note on that export).  The picker
       below still lists all of SKIN_CATALOG. */
    /* v2.3.3589: ...unless the bro is not a human.  The dice leave the species
       alone, so a monkey or an alien rolled a human tone (a tan alien): it
       rolls from the species' own colours instead -- Alien Cyan, Monkey Brown
       and the fur colours, the tones the human pool leaves out. */
    var _skinPool = getSpecies() !== 'none' ? SKIN_CATALOG.filter(function (c) { return c.species; }) : SKIN_ROLL_CATALOG;
    if (recolorEnabled('skin')) { var sk = rpick(_skinPool); setSkin(sk); setSkinSel(sk); }
    if (recolorEnabled('pants')) { var pt = rpick(PANTS_CATALOG); setPants(pt); setPantsSel(pt); }
    if (recolorEnabled('shoes')) { var sh = rpick(SHOES_CATALOG); setShoes(sh); setShoesSel(sh); }
    /* v2.3.1953: roll the build too.  Randomize is how most people first see
       what the creator can do, and a feature it never touches is a feature
       half the players never learn exists. */
    var bh = rpick(HEIGHT_CATALOG); setBuildHeight(bh); setHeightSel(bh);
    /* v2.3.1996: no frame roll -- the axis is locked to medium (FRAME_CATALOG),
       so rolling it would pick 'medium' every time and the only thing it could
       still do is surprise a player whose saved build was Thin or Large. */
    var hr = rpick(HAIR_CATALOG); setHair(hr); setHairSel(hr);
    if (recolorEnabled('hair')) {
      var hcCat = hr === 'long' ? HAIR_COLOR_CATALOG.filter(function (c) { return LONG_HAIR_COLORS.indexOf(c.id) >= 0; }) : HAIR_COLOR_CATALOG;
      var hcc = rpick(hcCat); setHairColor(hcc); setHairColorSel(hcc);
    }
    var bd = rpick(FACIALHAIR_CATALOG); setFacialHair(bd); setFacialHairSel(bd);
    if (recolorEnabled('beard')) { var bcc = rpick(FACIALHAIR_COLOR_CATALOG); setFacialHairColor(bcc); setBeardColorSel(bcc); }
    var st = rpick(SHIRT_CATALOG); setShirt(st); setShirtSel(st);
    if (recolorEnabled('shirt')) { var stc = rpick(SHIRT_COLOR_CATALOG); setShirtColor(stc); setShirtColorSel(stc); }
    var ht = rpick(HEADWEAR_CATALOG); setHeadwear(ht); setHeadwearSel(ht);
    /* v2.3.1927: roll from what THIS hat offers -- rolling a colour its picker
       hides is the same broken-button problem the v2.3.1494 note describes. */
    if (recolorEnabled('hat')) { var htc = rpick(hatColorsFor(ht)); setHatColor(htc); setHatColorSel(htc); }
    if (recolorEnabled('eyes')) { var ec = rpick(EYE_COLOR_CATALOG); setEyeColor(ec); setEyeColorSel(ec); }
    /* v2.3.2361: eyewear rolls with the rest.  While the catalog holds only
       'none' this rolls 'none' every time, which is the correct answer for a
       slot with nothing in it; the day a pair is imported it is a real roll. */
    var ew = rpick(EYEWEAR_CATALOG); setEyewear(ew); setEyewearSel(ew);
    /* v2.3.2643: the eye style rolls with the rest.  Not gated on
       recolorEnabled('eyes') -- that switch is the eye COLOUR's, and a style is
       a sprite, not a recolour; gating it there would have made a randomize
       stop producing eye styles the day somebody turned eye colour off. */
    /* v2.3.3589: EYE_STYLE_ROLL_CATALOG -- a species' own eyes are never
       rolled onto anyone, and the species that has them keeps them (an alien
       keeps its eyes; the other styles roll as before). */
    var es = speciesDefaultEyes(getSpecies()) || rpick(EYE_STYLE_ROLL_CATALOG); setEyeStyle(es); setEyeStyleSel(es);
    /* v2.3.2424: and its colour, from what THIS pair offers -- eyewearColorsFor
       returns null for a pair with no row (3d-glasses, or 'none'), and rolling
       a colour the picker does not show is the v2.3.1927 broken-button problem
       the hat roll two lines up already avoids. */
    if (recolorEnabled('eyewear')) {
      var _ewCols = eyewearColorsFor(ew);
      var ewc = _ewCols && _ewCols.length ? rpick(_ewCols) : 'default';
      setEyewearColor(ewc); setEyewearColorSel(ewc);
    }
    /* v2.3.2604: and the garment patterns, which no reroll had ever moved --
       owner: "Those also survive 'randomize' (patterns kept)".  randomPattern
       rolls from the same list the picker offers (shoes take four tiles, not
       nine) and weights plain, so a reroll can only land a look the player
       could have picked by hand.  Rolled on every pass of the flair loop
       rather than once outside it, unlike clearAllArt: clearing an empty
       canvas four times is wasted work, but a pattern that held still while
       the rest of the bro flickered is the bug being fixed. */
    setPattern('shirt', randomPattern('shirt'));
    setPattern('pants', randomPattern('pants'));
    setPattern('shoes', randomPattern('shoes'));
  };
  /* ═══ v2.3.2036: RESET — BACK TO THE BARE DEFAULT ═══
   *
   * Owner: "add a reset button so you can make the character back to the
   * default", and then, plainly, "bald shirtless character is what I wanted
   * for reset".
   *
   * These are the stores' OWN defaults, not a snapshot: hair, shirt, headwear
   * and beard are 'none' (hairCatalog.js, shirtCatalog.js, etc.), and every
   * colour is 'default', meaning the sprite's native paint.
   *
   * IT IS NOT AS NAKED AS IT SOUNDS, which is worth writing down because the
   * word "shirtless" invites the obvious worry. Skin, pants and shoes are
   * RECOLOUR-only catalogs -- their 'default' is the base sprite's own
   * colours, and the trousers and boots are painted into the body art itself.
   * There is no 'none' to set them to, so reset cannot undress the legs.
   *
   * Deliberately CONSTANTS rather than the opening look. An earlier draft
   * snapshotted the look when the creator opened and restored that. For a
   * brand-new player the two are identical -- a fresh character opens bald and
   * shirtless -- which is why they can look like the same feature. They part
   * company for a returning player, whose saved character loads first: a
   * snapshot would hand back the look they arrived in, and constants hand back
   * a blank slate. The owner asked for the blank slate.
   *
   * Both halves of every trait are written -- the catalog store AND the React
   * selection state -- exactly as randomizeAppearance does above. Writing only
   * the store leaves the picker's tick on the old tile; writing only the state
   * leaves the character unchanged. That is how this goes subtly wrong, so the
   * pairs are kept literally side by side.
   *
   * ═══ v2.3.2114: THE DRAWINGS GO TOO ═══
   * Owner: "The tattoos are not resetting through character reset and
   * randomize", then "Yes make the shirt and pants reset too" (v2.3.2115).
   *
   * They did not, and the paragraph that used to stand here is why: the
   * painted drawings live in their own canvases behind the designer modal, not
   * in this trait state, and the call was that silently wiping someone's
   * drawing from a button labelled Reset would be worse than leaving it.
   *
   * The owner is right and that call was wrong, for a reason the button itself
   * gives: this Reset means "back to the bare default" (their words: "bald
   * shirtless character is what I wanted"), and a character that comes back
   * bald and shirtless still wearing a face tattoo has not been reset — it has
   * been half reset, which reads as a bug rather than as care.  Same for
   * Randomize: a fresh roll of every other trait around a drawing that never
   * changes makes the drawing look stuck.
   *
   * EVERY painted canvas now — the four tattoos, both shirt sides and the
   * trousers — through artOps.clearAllArt, which drops the SHAPES with the
   * drawing rather than only the flat pixels.  See its note for why the set is
   * the whole canvas list rather than a subset, and why the design slots
   * (v2.3.1950) are deliberately left alone: a drawing saved to a slot
   * survives this, which is what keeps a button that erases things honest. */
  var resetLook = function () {
    clearAllArt();   /* v2.3.2114 / v2.3.2115 */
    /* v2.3.2604: the garment PATTERNS are a different store from the drawings
       clearAllArt just emptied, and neither button had ever touched them.  See
       patternCatalog's note -- and note this clears the SHIRT pattern too, which
       the owner's report could not see because Reset also takes the shirt off. */
    clearPatterns();
    setSkin('default'); setSkinSel('default');
    setPants('default'); setPantsSel('default');
    setShoes('default'); setShoesSel('default');
    setBuildHeight(DEFAULT_HEIGHT); setHeightSel(DEFAULT_HEIGHT);
    setHair('none'); setHairSel('none');
    setHairColor('default'); setHairColorSel('default');
    setFacialHair('none'); setFacialHairSel('none');
    setFacialHairColor('default'); setBeardColorSel('default');
    setShirt('none'); setShirtSel('none');
    setShirtColor('default'); setShirtColorSel('default');
    setHeadwear('none'); setHeadwearSel('none');
    setHatColor('default'); setHatColorSel('default');
    setEyeColor('default'); setEyeColorSel('default');
    setEyewear('none'); setEyewearSel('none');   /* v2.3.2361 */
    setEyeStyle('none'); setEyeStyleSel('none');   /* v2.3.2643 */
    setSpecies('none'); setSpeciesSel('none');   /* v2.3.2682: reset is the plain bro */
    setEyewearColor('default'); setEyewearColorSel('default');   /* v2.3.2424 */
  };

  /* v2.3.711: RANDOMIZE rolls a few quick looks before settling -- the
     slot-machine beat makes the button feel fun instead of a dry reroll. */
  var randomizeWithFlair = function () {
    /* v2.3.2114: once, here, rather than inside randomizeAppearance — the
       flair loop calls that four times, and clearing an already-empty canvas
       three more times is work nobody asked for.  This is also the only
       caller, so the button and the clear cannot drift apart. */
    clearAllArt();
    randomizeAppearance();
    var n = 0;
    var t = setInterval(function () { randomizeAppearance(); if (++n >= 3) clearInterval(t); }, 110);
  };
  /* v2.3.711: dice button beside the name box -- naming is the spot players
     freeze on.  Longest combo is 16 chars, inside the 20-char input cap. */
  /* v2.3.747: 100 x 100 pools = 10,000 combos (owner request).  Keep
     firsts <=8 and lasts <=9 chars so the longest combo stays inside the
     20-char input cap; the two lists share no words (no 'Savage Savage'). */
  var _NAME_FIRST = [
    'Brad', 'Chad', 'Turbo', 'Mega', 'Big', 'Lil', 'Iron', 'Captain', 'Duke', 'Rad',
    'Ultra', 'Gnarly', 'Sir', 'Lord', 'Baron', 'Diesel', 'Buck', 'Rex', 'Hank', 'Bruno',
    'Atlas', 'Rowdy', 'Beefy', 'Wild', 'Epic', 'Grand', 'Slick', 'Macho', 'Heavy', 'Stone',
    'Young', 'Crispy', 'Major', 'Frosty', 'Salty', 'Thicc', 'Swift', 'Mighty', 'Brave', 'Bold',
    'Noble', 'Royal', 'Golden', 'Shadow', 'Crimson', 'Cosmic', 'Mystic', 'Arcane', 'Coach', 'Sarge',
    'General', 'Colonel', 'Cadet', 'Rookie', 'Elder', 'Primal', 'Feral', 'Grumpy', 'Spicy', 'Smoky',
    'Chunky', 'Husky', 'Burly', 'Brawny', 'Jacked', 'Ripped', 'Buff', 'Alpha', 'Sigma', 'Omega',
    'Prime', 'Apex', 'Zesty', 'Saucy', 'Toasty', 'Drippy', 'Steely', 'Bronze', 'Cobalt', 'Onyx',
    'Dusty', 'Rusty', 'Stormy', 'Sunny', 'Lunar', 'Solar', 'Astro', 'Hyper', 'Nitro', 'Laser',
    'Cyber', 'Retro', 'Disco', 'Funky', 'Groovy', 'Jolly', 'Cranky', 'Feisty', 'Sneaky', 'Jumbo'];
  var _NAME_LAST = [
    'Bro', 'Flex', 'Gains', 'Smash', 'Thunder', 'Blaze', 'Dozer', 'Knuckles', 'Storm', 'Hammer',
    'Biceps', 'Swole', 'Crusher', 'Punch', 'Wreck', 'Fury', 'Quake', 'Steel', 'Granite', 'Pecs',
    'Cardio', 'Protein', 'Slam', 'Clutch', 'Bolt', 'Rumble', 'Savage', 'Grit', 'Boulder', 'Bash',
    'Stomp', 'Quads', 'Deltoid', 'Mullet', 'Burrito', 'Nugget', 'Lats', 'Traps', 'Mauler', 'Brawler',
    'Slugger', 'Bruiser', 'Clobber', 'Wallop', 'Haymaker', 'Uppercut', 'Suplex', 'Bodyslam', 'Headlock', 'Gunshow',
    'Deadlift', 'Squats', 'Bench', 'Curls', 'Burpee', 'Whey', 'Macros', 'Bulk', 'Shred', 'Dragon',
    'Griffin', 'Phoenix', 'Hydra', 'Kraken', 'Cyclops', 'Titan', 'Golem', 'Ogre', 'Wyvern', 'Chimera',
    'Valor', 'Glory', 'Legend', 'Quest', 'Rune', 'Aegis', 'Bastion', 'Citadel', 'Vanguard', 'Warpath',
    'Tsunami', 'Cyclone', 'Tempest', 'Inferno', 'Wildfire', 'Magma', 'Ember', 'Glacier', 'Blizzard', 'Monsoon',
    'Zephyr', 'Taco', 'Nacho', 'Brisket', 'Gravy', 'Waffle', 'Meatball', 'Pickle', 'Jerky', 'Mohawk'];
  var rollRandomName = function () {
    var p = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    setNameInput(p(_NAME_FIRST) + ' ' + p(_NAME_LAST));
  };
  var nftCatalogRef = useRef(null); /* cached CSV data [{ID,Image,...}] */
  var _useState203 = useState('#2563eb'),
    _useState204 = _slicedToArray(_useState203, 2),
    bodyTorsoColor = _useState204[0],
    setBodyTorsoColor = _useState204[1];
  var _useState205 = useState('slim'),
    _useState206 = _slicedToArray(_useState205, 2),
    bodyWidth = _useState206[0],
    setBodyWidth = _useState206[1];
  var _useState207 = useState('#1e3a5f'),
    _useState208 = _slicedToArray(_useState207, 2),
    bodyLegColor = _useState208[0],
    setBodyLegColor = _useState208[1];
  var avatarPool = useMemo(function () {
    if (!nfts || !nfts.length) return [];
    var top = _toConsumableArray(nfts).sort(function (a, b) {
      return b.diScore - a.diScore;
    }).slice(0, 50);
    var shuffled = _toConsumableArray(top).sort(function () {
      return Math.random() - .5;
    });
    return shuffled.slice(0, 8);
  }, [nfts]);

  /* ═══ NFT ID LOOKUP — fetches CSV from GitHub repo ═══ */
  var NFT_CSV_URL = 'https://raw.githubusercontent.com/hemibroscommunity-del/Hemi-Bros-catalogue/main/Hemi%20Bro%20spreadsheet-CleanDataWithImages.csv';
  var lookupNftById = useCallback(/*#__PURE__*/function () {
    var _ref1 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3(id) {
      var numId, fromProp, resp, text, lines, header, idIdx, imgIdx, typeIdx, catalog, i, cols, found, _t2;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.p = _context3.n) {
          case 0:
            numId = parseInt(id, 10);
            if (!(isNaN(numId) || numId < 1)) {
              _context3.n = 1;
              break;
            }
            setNftError('Enter a valid NFT ID (1-6666)');
            return _context3.a(2);
          case 1:
            setNftLoading(true);
            setNftError('');
            _context3.p = 2;
            if (!(nfts && nfts.length > 0)) {
              _context3.n = 3;
              break;
            }
            fromProp = nfts.find(function (n) {
              return n.ID === numId;
            });
            if (!fromProp) {
              _context3.n = 3;
              break;
            }
            setNftLookup(fromProp);
            setNftError('');
            setNftLoading(false);
            return _context3.a(2);
          case 3:
            if (nftCatalogRef.current) {
              _context3.n = 11;
              break;
            }
            _context3.n = 4;
            return fetch(NFT_CSV_URL);
          case 4:
            resp = _context3.v;
            if (resp.ok) {
              _context3.n = 5;
              break;
            }
            throw new Error('Failed to fetch NFT catalog');
          case 5:
            _context3.n = 6;
            return resp.text();
          case 6:
            text = _context3.v;
            lines = text.split('\n');
            header = lines[0].split(',');
            idIdx = header.indexOf('ID');
            imgIdx = header.indexOf('Image');
            typeIdx = header.indexOf('Bro Type');
            catalog = {};
            i = 1;
          case 7:
            if (!(i < lines.length)) {
              _context3.n = 10;
              break;
            }
            if (lines[i].trim()) {
              _context3.n = 8;
              break;
            }
            return _context3.a(3, 9);
          case 8:
            cols = lines[i].split(',');
            if (cols[idIdx]) catalog[parseInt(cols[idIdx], 10)] = {
              ID: parseInt(cols[idIdx], 10),
              Image: cols[imgIdx],
              broType: cols[typeIdx] || ''
            };
          case 9:
            i++;
            _context3.n = 7;
            break;
          case 10:
            nftCatalogRef.current = catalog;
          case 11:
            found = nftCatalogRef.current[numId];
            if (!found) {
              setNftError('NFT #' + numId + ' not found');
              setNftLookup(null);
            } else {
              setNftLookup(found);
              setNftError('');
            }
            _context3.n = 13;
            break;
          case 12:
            _context3.p = 12;
            _t2 = _context3.v;
            console.warn('NFT lookup failed:', _t2);
            setNftError('Could not load catalog. Check connection.');
          case 13:
            setNftLoading(false);
          case 14:
            return _context3.a(2);
        }
      }, _callee3, null, [[2, 12]]);
    }));
    return function (_x11) {
      return _ref1.apply(this, arguments);
    };
  }(), [nfts]);
  var frameRef = useRef(0);

  /* ═══ v2.3.1980: EVERY WRITE TO THE CHAT LOG ANNOUNCES ITSELF ═══
     The log is written from four modules (game/chat.js on send and on every
     received line, networking/gameEvents.js for party chat and operator
     announcements, networking/wsClient.js for the welcome line) and all four
     were handed THIS setter -- so wrapping it once here is the whole of it.
     The world-chat feed lives in ChatBubble, which GameApp mounts outside
     this component and which therefore cannot see `chatLog` as a prop; it
     reads S.chatLog and re-renders on the bump. */
  var noteChatLog = useCallback(function (v) {
    setChatLog(v);
    try { chatLogBus.bump(); } catch (e) { /* the log still wrote; only the feed misses a frame */ }
  }, []);

  /* Send chat message — input-widget concerns stay here; the network/state
     body lives in src/game/chat.js (v2.3.767, REBUILD-PLAN Phase 2). */
  var sendChat = useCallback(function () {
    var text = chatInput.trim();
    if (!text) return;
    sendChatMessage(stateRef.current, text, { setChatLog: noteChatLog });
    setChatInput('');
    chatInputValRef.current = '';
    /* Keep keyboard open by re-focusing */
    requestAnimationFrame(function () {
      if (chatInputRef.current) chatInputRef.current.focus();
    });
  }, [chatInput, noteChatLog]);
  /* Ambient background music — gentle chiptune loop */
  useEffect(function () {
    return wireTownMusic(showNameModal, showLogin);
  }, [showNameModal, showLogin, bootPhase]);   /* v2.3.1869 */
  /* Load the walkability grids once, on mount.  v2.3.2328: the ten sprite
     refs this used to hand over are gone with the Canvas 2D path that read
     them — see the tombstone in game/spriteSheets.js. */
  useEffect(function () {
    return wireSpriteSheets(stateRef);
  }, []);

  /* Slime proximity-audio loop.  Tick every 80 ms: find nearest alive
     fodder monster within SLIME_AUDIO_RANGE, scale gain by inverse
     distance (closer = louder, max 0.5).  Routed through Web Audio
     (BT_AUDIO.ctx) — the previous HTMLAudio path's property accesses
     and play() promise work were firing between RAFs and caused the
     rhythmic 60-80 ms stutter shown in IMG_8281/8282 (zones with
     slimes: meadow, ember).  Same recipe as zone music: fetch +
     decodeAudioData once, then a single looping BufferSource whose
     gain we modulate. */
  useEffect(function () {
    return wireSlimeAudio(stateRef, slimeIdleAudioRef);
  }, []);

  /* Prevent iOS page scroll + track keyboard height */
  var wrapRef = useRef(null);
  useEffect(function () {
    /* v2.3.1869: bootPhase — the login door (v2.3.1814) is a third pre-game
       screen this guard never knew about, and the refs below only exist once
       the game UI renders.  Without it this effect runs while the door is up,
       bails on a null ref, and never re-runs; see the game-loop effect for
       the full account. */
    if (showNameModal || showLogin || bootPhase !== null) return;
    /* Lock the page so iOS can't scroll it */
    var orig = {
      htmlOF: document.documentElement.style.overflow,
      bodyOF: document.body.style.overflow,
      bodyPos: document.body.style.position,
      bodyW: document.body.style.width,
      bodyH: document.body.style.height
    };
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.width = '100%';
    document.body.style.height = '100%';

    /* ═══ iOS KEYBOARD FIX ═══ */
    /* The wrapper must stay at the FULL viewport height while the iOS keyboard
       is open, so the keyboard overlays the game instead of squashing it.
       v2.3.1533: it used to do that by measuring window.innerHeight ONCE and
       re-stamping that snapshot on every visualViewport resize AND scroll —
       which fire constantly on iOS, so the snapshot won permanently. The
       measurement is taken at the worst possible moment: this effect returns
       early while the login/name modal is up (see the top of the effect), so
       it runs the instant that modal CLOSES — i.e. while the keyboard the
       player just typed their name on is still collapsing. A short reading
       there froze the game into the top half of the screen for the whole
       session, with the toolbar still pinned to the true bottom and black in
       between (owner's friend, several logins in a row; her ~783pt viewport
       was laid out at ~394pt).
       The fix is to stop snapshotting. `100dvh` — already on the element from
       its style prop — is exactly this rule expressed in CSS: it tracks
       browser-chrome changes and does NOT shrink for the on-screen keyboard.
       Where it is supported we simply clear the inline override and let it do
       the work. iOS 14.0-15.3 predates dvh (the game's floor is iOS 14, see
       the WebP note), so those keep a lock — but one that RE-MEASURES, and
       only skips a reading it can tell is keyboard-shrunken, the same test the
       canvas resizer below already uses. */
    var el = wrapRef.current;
    var hasDvh = !!(window.CSS && window.CSS.supports && window.CSS.supports('height', '100dvh'));
    /* clear any px height a previous run of this effect left behind */
    if (el) el.style.height = hasDvh ? '' : window.innerHeight + 'px';

    var lockedHeight = window.innerHeight;
    var relock = function relock(remeasure) {
      if (!el || hasDvh) return;
      var vv = window.visualViewport;
      /* keyboard up: innerHeight stays tall while visualViewport shrinks.
         Hold the last full-height value rather than trust this reading. */
      var keyboardUp = !!(vv && window.innerHeight - vv.height > 100);
      if (remeasure && !keyboardUp) lockedHeight = window.innerHeight;
      el.style.height = lockedHeight + 'px';
    };
    relock(true);

    var handleResize = function handleResize() { relock(true); };
    /* orientation change: iOS reports the new size late, so re-measure again
       after it settles as well as immediately. */
    var handleOrientationChange = function handleOrientationChange() {
      relock(true);
      setTimeout(function () { relock(true); }, 300);
    };
    if (!hasDvh && window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize);
      window.visualViewport.addEventListener('scroll', handleResize);
    }
    if (!hasDvh) {
      window.addEventListener('resize', handleOrientationChange);
      window.addEventListener('orientationchange', handleOrientationChange);
    }
    return function () {
      document.documentElement.style.overflow = orig.htmlOF;
      document.body.style.overflow = orig.bodyOF;
      document.body.style.position = orig.bodyPos;
      document.body.style.width = orig.bodyW;
      document.body.style.height = orig.bodyH;
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
        window.visualViewport.removeEventListener('scroll', handleResize);
      }
      window.removeEventListener('resize', handleOrientationChange);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, [showNameModal, showLogin, bootPhase]);   /* v2.3.1869 */
  /* Initialize WebSocket connection to Durable Objects game server.
     v2.3.784: the ~1,560-line effect body moved verbatim to
     src/networking/wsClient.js setupWebSocket (REBUILD-PLAN Phase 5);
     ctx carries the closure captures it used to take from this scope. */
  /* v2.3.1642: UI PANEL REGISTRY for headless capture (tools/qa/qa-ui-shots.mjs).
     Panel visibility lives in React useState, so an automated pass had no
     way to open a menu without walking the player to the right building and
     clicking it -- which cannot reach panels gated on state a fresh account
     does not have (a clan, a party, an incoming trade).
     Same posture as the window._gameState / window._gameFns autotest hooks
     that have been here since the early harnesses: this exposes ONLY
     client-local VIEW state.  Every setter below toggles what is drawn on
     this device; none of them grants anything.  The server validates every
     action independently and treats this client as hostile regardless
     (docs/ARCHITECTURE-HANDOFF.md rule zero), so opening a panel you have
     not earned shows you an empty panel, not a capability. */
  window._uiPanels = {
    building: setBuildingPanel,
    inventory: setShowInventory, skills: setShowSkills, stats: setShowStatScreen,
    shop: setShowShop, social: setShowSocialPanel, leaderboard: setShowLeaderboard,
    encyclopedia: setShowEncyclopedia, info: setShowInfo,
    emotes: setShowEmotes, clan: setShowClanPanel,
    guild: setShowGuildPanel, feedback: setShowFeedback, petHouse: setShowPetHouse,
    furniture: setShowFurniture, playerList: setShowPlayerList,
    dungeonCreatorShow: setShowDungeonCreator, tradeShow: setShowTrade,
    quest: setQuestPanel, inspect: setInspectPlayer, incomingTrade: setIncomingTrade,
    trade2: setTrade2, duelRequest: setDuelRequest, threat: setThreatIncoming,
    clanData: setClanData, party: setParty, welcome: setShowWelcome,
    mayorGreeting: setShowMayorGreeting, tourPrompt: setShowTourPrompt,
    intro: setShowIntro,
    /* v2.3.2284: the two world toasts, so a scenario can raise one without
       performing a real pickup -- they had no route in at all. */
    collectMsg: setCollectMsg, achievementMsg: setAchievementMsg,
    /* These three panels are gated on a COMPANION value, not just their
       boolean — capturing them needs both halves set. */
    chatOpen: setChatOpen,              // the real chat gate (showChatLog is dead state, below)
    dungeonCreator: setDungeonCreator,  // paired with showDungeonCreator
    tradeTarget: setTradeTarget,        // paired with showTrade
  };
  /* v2.3.1701: IS ANY UI IN FRONT OF THE WORLD RIGHT NOW?
     Mirrored into stateRef because the game loop (a plain rAF closure) cannot
     read React state, and the proximity quest-dialogue below must never steal
     focus from something the player deliberately opened.  Written during
     render like window._uiPanels above it, so it is fresh on the very frame
     the panel appears — an effect would be one frame late, which is exactly
     the frame the auto-open would fire on.  Deliberately generous: false
     negatives here open a dialogue over someone's inventory, which is worse
     than a dialogue that waits. */
  /* v2.3.2078: named, because it is now read twice — the proximity gate
     reads it off stateRef on the same frame (see the note above), and the
     effect that puts Diego's drawer away needs it as a dependency. One
     expression, so the two can never disagree about what "a panel is open"
     means. */
  var _anyPanelOpen = !!(questPanel || buildingPanel || showInventory || showSkills
    || showStatScreen || showShop || showEncyclopedia || showLeaderboard || showSocialPanel
    || showClanPanel || showGuildPanel || showFeedback || showPetHouse || showFurniture
    || showPlayerList || showDungeonCreator || showTrade || incomingTrade || trade2
    || duelRequest || threatIncoming || inspectIsWindow(inspectPlayer, dashInspectLive(ui2FrameOn())) /* v2.3.6926: in the band it is play, not a window */ || chatOpen || showEmotes || showInfo
    || showIntro || showWelcome || showMayorGreeting || showTourPrompt || showNameModal);   /* v2.3.3481: `|| cookMinigame` went with the Cookhouse's fish game */
  windowTo(stateRef.current, 'panel', _anyPanelOpen);   /* v2.3.5526: the window door (S._uiBusy for its readers) */
  /* v2.3.2085: and out to the chrome mounted OUTSIDE this tree.  GameApp's
     WorldChatFeed has no path to this React state (its own comment says so),
     and its scrollable list was sitting over the inspect card's Trade button
     -- see uiBusyBus for the whole story.  Published from the same
     `_anyPanelOpen` this component already gates itself on, so there is one
     definition of "busy" rather than two that drift. */
  uiBusyBus.set(_anyPanelOpen);
  /* v2.3.1643: showChatLog, showClanWar and showArena USED TO LIVE HERE
     and were declared but never read — three dead useState pairs whose
     setters nothing called either. Removed. If you are looking for those
     names: chat renders off `chatOpen`, the war banners off
     stateRef.current._activeClanWar, and the arena UI is PartyPanel under
     buildingPanel === 'arena' (v2.3.3258; it was 'party', the Saloon's door,
     which opens the Saloon's own window now). Wire new panels to those, not
     to a fresh boolean that nothing reads. */
  useEffect(function () {
    return setupWebSocket({
      stateRef: stateRef,
      showNameModal: showNameModal,
      showLogin: showLogin,
      preGame: bootPhase !== null,   /* v2.3.1814: also the boot check + login door */
      setPlayerCount: setPlayerCount,
      setChatLog: noteChatLog,   /* v2.3.1980: wrapped -- see noteChatLog */
      setUnreadChats: setUnreadChats,
      setJoinFlash: setJoinFlash,
      setRpgState: setRpgState,
      setLevelUpMsg: setLevelUpMsg,
      setDuelRequest: setDuelRequest,
      setThreatIncoming: setThreatIncoming,
      setTrade2: setTrade2,
      setParty: setParty,
      setIncomingTrade: setIncomingTrade,
      setArenaTournament: setArenaTournament,
      setArenaBets: setArenaBets,
      /* v2.3.1611: the clan_state echo had nowhere to land in React state --
         see the handler in gameEvents.js for what that broke. */
      setClanData: setClanData,
      pixiRef: pixiRef
    });
  }, [showNameModal, showLogin, bootPhase]);   /* v2.3.1814: reconnect decision changes with the pre-game phase */

  /* ═══ Server stats_update sync ═══
     The worker tracks HP authoritatively but doesn't know our derived
     stats (maxHp / def / amulet hpRegen / restoration).  Whenever
     rpgState changes (equipment, stat allocation, level-up), we push
     a stats_update so the worker's damage math and regen tick stay
     consistent with the client's view.  Debounced via React's
     coalesced state updates -- one emit per render commit.

     Signature dedupe: rpgState changes on every player_state
     received (which is at minimum every regen tick when below max),
     and stats_update triggers a server-side player_state response,
     creating a feedback loop that doubled WS traffic.  Now we only
     emit when the signature actually changes. */
  useEffect(function () {
    if (!rpgState) return;
    var S = stateRef.current;
    if (!S || !S.channel) return;
    /* v2.3.227 (Phase 1): the old `def` damage-reduction formula is
       retired.  Armor contributed flat HP via getArmorHp() inside
       recalcDerived(), so the stats payload no longer carries def.
       Send 0 on the wire to keep any older worker that still reads
       def from crashing on a missing field.
       v2.3.1697: the flat-HP contribution is gone too (owner directive).
       Armor's payout is the server's per-hit `_armorDrMult` reduction —
       still nothing this payload carries, and still 0 on the wire. */
    var def = 0;
    var amuBon = rpgState._amuletBonus || null;
    var amuletHpRegen = (amuBon && amuBon.stat === 'hpRegen') ? (amuBon.value || 0) : 0;
    var amuletStaminaRegen = (amuBon && amuBon.stat === 'staminaRegen') ? (amuBon.value || 0) : 0;
    /* v2.3.7181: flat-object signature in rpgSync.js (avoids 7 of 8 JSON.stringify calls).
       v2.3.7191: (5 of 8 at most: armor is still written out whole, and
       weaponSpecs and weaponSkills hold an object a weapon, which _flatSig
       writes out whole too.  The same answers as before.) */
    var _sig = statsUpdateSig(rpgState);
    if (S._lastStatsUpdateSig === _sig) return;
    try {
      /* v2.3.4641: the signature is kept only when the channel TOOK the message
         (TRAPS §287: it answers false when it drops one, the socket down).
         Stamped before, a stats_update dropped in a Wi-Fi blip was never sent
         again -- the signature already matched -- so the worker kept the old
         armour, stats or skill tracks until something else changed. */
      const _went = act('stats_update', {   /* v2.3.5192: through the action door (actions.js) */
        /* maxHp / maxStamina / maxMana ignored by worker since v2.3.79
           -- server tracks raw stats below and computes its own maxes
           from the formula.  Kept on the wire for backward compat with
           any older worker that hasn't been deployed yet. */
        maxHp: rpgState.maxHp || 100,
        maxStamina: rpgState.maxStamina || 100,
        maxMana: rpgState.maxMana || 100,
        /* Equipment-derived (still client-trusted because amulet
           store isn't server-migrated yet). */
        def: def,
        amuletHpRegen: amuletHpRegen,
        amuletStaminaRegen: amuletStaminaRegen,
        /* v2.3.236: armor object (or null on unequip) -- worker
           clamps tierMult and re-derives the pools.  Without this the
           armorStash flow is purely local and the worker's ps.armor
           stays stale.
           v2.3.1697: it matters MORE now, not less.  ps.armor used to
           feed maxHp (_armorHp, retired this version); it now feeds
           _armorDrMult, which decides how hard every incoming hit
           lands — a stale ps.armor is the difference between taking
           56 and taking 100. */
        armor: rpgState.armor || null,
        /* Raw stats — worker clamps each to level * 10 + 20.  Cheater
           pushing R.vitality = 99999 gets clamped on the server,
           which then recomputes maxHp from the clamped value.  T1
           use-trained increments + amulet stat bonuses still land.

           v2.3.1630: ...but ONLY once this client actually KNOWS them.
           These five are the client's to report and the server's to
           store, which means an uninformed client reporting 0 is
           indistinguishable from a real reset -- that is precisely
           the new-device character wipe audit C-2 describes.  The
           server-side guard (grids.js, v2.3.1624) only protects
           against workers that HAVE it; a rollback below that version,
           or any worker still deploying, is unprotected, and it is
           this client that would do the wiping.  So the honest gate
           lives here too: no seed, no report.  The keys are OMITTED
           rather than zeroed, because _handleStatsUpdate skips absent
           keys (`typeof payload[s] === 'number'`), so an omission is
           a true no-op on every worker version ever shipped.
           _t1Seeded is set when the localStorage cache carried stats
           or when a player_state echo delivered them (wsClient.js). */
        ...t1StatsPayload(stateRef.current, rpgState),
        /* v2.3.1155: the five retired T2 stats are off the wire —
           the worker ignores the keys either way. */
        /* v2.3.912: per-weapon-category build channels.  The worker clamps
           each value to [0,99] and applies the damage + crit channels in its
           authoritative damage roll, so spent build points speed up real
           kills (not just client prediction). */
        weaponSpecs: rpgState.weaponSpecs || {},
        /* v2.3.1021: weapon/defense skill track -- reported so the worker
           persists trained levels / points / channels (durable across
           reconnect + device).  Worker clamps; pure store-and-echo. */
        weaponSkills: rpgState.weaponSkills || {},
        weaponUnspent: rpgState.weaponUnspent || {},
        defenseSkill: rpgState.defenseSkill || { level: 0, xp: 0 },
        defenseUnspent: (typeof rpgState.defenseUnspent === 'number') ? rpgState.defenseUnspent : 0,
        defenseSpec: rpgState.defenseSpec || {},
        /* v2.3.1154: HP/Endurance grid track.  Worker clamps [0,50]
           per channel PLUS the grid budget (sum <= governing stat);
           vigor/stamina feed its authoritative pool recompute. */
        hpSpec: rpgState.hpSpec || {},
        hpUnspent: (typeof rpgState.hpUnspent === 'number') ? rpgState.hpUnspent : 0,
        enduranceSpec: rpgState.enduranceSpec || {},
        enduranceUnspent: (typeof rpgState.enduranceUnspent === 'number') ? rpgState.enduranceUnspent : 0,
      });
      if (_went !== false) S._lastStatsUpdateSig = _sig;
    } catch (e) {}
  }, [rpgState]);


  /* ═══ GAME LOOP — Full simulation + PixiJS/Canvas 2D rendering ═══ */
  /* ═══ v2.3.1869: THE LOGIN DOOR HAD TO BE A DEPENDENCY ═══
     Owner: "When I try to continue my character the screen is black" — on the
     Create Character pop-up's Continue.

     This effect creates the Pixi renderer and starts the game loop, and it
     bails when `canvasRef.current` is null.  Its guard and its dependency
     list knew about two pre-game screens, `showNameModal` and `showLogin`,
     and nothing else.  v2.3.1814 then put a THIRD screen in front of both of
     them — the login door — gated on `bootPhase`, which was never added
     here.  On that road both old flags are false the whole time, so:

       1. the component mounts with bootPhase 'login'; the render returns the
          door and never renders the <canvas>;
       2. this effect runs anyway (its guards are false), finds canvasRef
          null, and returns — no renderer, no loop;
       3. Continue sets bootPhase null and the canvas finally mounts;
       4. ...and this effect does NOT re-run, because none of its three
          dependencies changed.  Pixi is never initialised.

     The canvas is therefore present and permanently unpainted, which is what
     every measurement of this bug said: canvas:true, 0% lit, and a renderer
     "rebuild" that could not help because there was no renderer to rebuild.
     The black-screen watchdog then struck three times and reloaded — into the
     same trap.

     It also explains the shape of the report: creating a character works,
     because that road toggles showNameModal, which IS a dependency.  Only the
     roads gated purely on bootPhase — the Continue pop-up, and a plain reload
     holding your key — came up black.

     So bootPhase joins both the guard and the deps.  The guard matters as
     much as the list: without it the effect would run while the door is up,
     find no canvas and return, and then have nothing left to re-trigger it. */
  useEffect(function () {
    if (showNameModal || showLogin || bootPhase !== null) return;
    var canvas = canvasRef.current;
    if (!canvas) return;
    var S = stateRef.current;

    /* Canvas resize.  Reserve 25vh at the bottom for the BottomDashboard
       so the playfield doesn't draw underneath it.  The camera follows the
       player, so a shorter canvas just means less peripheral world is
       visible — the player stays centered. */
    var vv = window.visualViewport;
    /* v2.3.1283: geometry constants now come from sheetGeometry.js —
       the shared source BottomDashboard also imports — instead of the
       comment-enforced mirror of --dash-h that lived here through
       v2.3.1280.  v2.3.1290: the canvas keys off the BAR height (toolbar-
       only resting state) in all modes; the expanded sheet (the one
       open state since the v2.3.1350 two-state cut) overlays the world
       without resizing the canvas (see sheetGeometry's invariant note). */
    function resize() {
      var dpr = renderDpr();   /* v2.3.3339: the canvas's pixel ratio, lowered by ?res= or the speed test (game/renderRes.js) */
      var vw = vv ? vv.width : window.innerWidth;
      var vhFull = vv ? vv.height : window.innerHeight;
      /* iOS keyboard fix: when the chat input pops the keyboard,
         visualViewport.height shrinks by ~300 px while window.innerHeight
         stays at the original value.  Detect that gap and SKIP the
         canvas resize so the canvas stays full-size — the keyboard
         then floats over the canvas like an overlay instead of
         shifting the scene up and exposing a black bar at the bottom. */
      /* ═══ v2.3.1740: ...ONLY WHEN THERE IS ACTUALLY A KEYBOARD ═══
         Owner joined on an iPhone to a world squashed into a ~150px strip
         with the joysticks floating in black below it.  THIS LINE, which
         had no `_typing` test:

             if (vv && window.innerHeight - vhFull > 100) return;

         The gap it looks for is not unique to a keyboard — Safari's own
         chrome produces it.  On a tall phone with the bottom URL bar the
         difference between innerHeight and visualViewport.height clears 100
         on its own, so the guard fired on EVERY call: the first, pre-layout
         resize sized the canvas at ~150px and every later one returned early,
         freezing it there for the whole session.  Reproduced headlessly by
         stubbing a 140px gap (tools/qa/mp/mp-viewport.mjs) — canvas 150px,
         exactly the owner's screenshot.

         A keyboard cannot be open without a focused text field, so that is
         what the guard now asks.  It keeps doing its v2.3.130 job (the chat
         keyboard must float over the canvas, not resize the scene) and stops
         firing on browser chrome, which was never a keyboard. */
      var _ae = document.activeElement;
      var _typing = !!(_ae && (_ae.tagName === 'INPUT' || _ae.tagName === 'TEXTAREA' || _ae.isContentEditable));
      if (vv && _typing && window.innerHeight - vhFull > 100) return;
      /* ═══ v2.3.2197: --sheet-h RIDES WITH THE REST OF THE GEOMETRY ═══
         Owner: "upon first joining the game and first rotating to landscape
         sometimes the joysticks are indeed missing."  The discs hang off
         --sheet-h, which was stamped only by BottomDashboard, only off its
         own bus and (v2.3.2196) its own resize listener -- edge-triggered,
         while --dash-h and --cols-h beside it have been level-triggered by
         the watchdog since v2.3.1975.  The note above those two already says
         where a joystick anchor belongs: "Stamped HERE and not in the
         dashboard because this function owns the canvas."  So it is stamped
         here too, from the one shared formula (sheetStamp.js), which puts it
         behind every trigger this function already has -- window resize,
         visualViewport resize, the ResizeObserver, the orientationchange
         double-fire, and the watchdog's heal.
         AFTER the keyboard guard on purpose: while a text field is focused
         the band must not move under the composer, and the guard's early
         return is what holds it. */
      stampSheetH();
      /* v2.3.1715: on desktop the whole app lives inside a centred, capped
         shell (#root, see the pointer:fine block in game.css), so the
         viewport is no longer what the game gets to use.  Measure the SHELL
         and let every consumer downstream — the canvas, --dash-h, --cols-h,
         the joystick zones, every world-HUD anchor — derive from that one
         number, exactly as they already derive from the viewport on a phone.
         AFTER the iOS-keyboard guard above, deliberately: that guard aborts
         on a big innerHeight-vs-viewport gap, and a shell SHORTER than the
         window is exactly such a gap — measuring first made it read a 540px
         shell as an open keyboard and skip the resize entirely.
         Guarded by `smaller than`: on mobile the shell IS the viewport, so
         this is a no-op there and the primary platform is untouched. */
      /* v2.3.1740: gated on the SAME media query that creates the shell.
         The comment above asserts "on mobile the shell IS the viewport, so
         this is a no-op there" — that is an assumption, not a guarantee:
         #root is only given `height:100%` inside the desktop rule, and on a
         phone its one real child is position:fixed and therefore out of
         flow, so its clientHeight is whatever incidental in-flow content
         exists when resize() runs.  Any small positive value silently became
         the height of the game.  It was not the cause of the owner's strip
         (the keyboard guard above was), but it is the same failure waiting
         on a different trigger, and asking the media query directly costs
         nothing and makes "phones are untouched" true by construction
         rather than by hope. */
      var shellEl = computerFrame() ? document.getElementById('root') : null;   /* v2.3.4804: the device profile */
      if (shellEl) {
        var _sw = shellEl.clientWidth, _sh = shellEl.clientHeight;
        if (_sw > 0 && _sw < vw) vw = _sw;
        if (_sh > 0 && _sh < vhFull) vhFull = _sh;
      }
      /* v2.3.1325: the bar height is slot-derived (owner: slot-sized
         toolbar icons), so it varies with the viewport.  Stamp the two
         CSS vars here — the ONE place that already owns viewport
         changes — so every game.css consumer (joystick zones, world-HUD
         anchors) and this canvas math share the same rounded value.
         game.css only carries boot fallbacks. */
      /* v2.3.2119: FOLDED = IDENTITY ROW ONLY.  The fold subtracts the
         columns row from the band and zeroes --cols-h, and every consumer
         downstream — canvas height, the identity row's bottom anchor, the
         chat feed, the joystick zones — derives the folded geometry from
         the same two vars they already read.  The expanded-sheet offset is
         the DIFFERENCE (--dash-h - --cols-h), which this arithmetic leaves
         bit-identical, so a sheet opened out of a folded band sits exactly
         where it always has.  Stamped HERE and not in the dashboard because
         this function owns the canvas: a fold the canvas didn't follow
         would be a black stripe where the columns row was. */
      /* v2.3.2156: that arithmetic lives in bandFootprint() now — ONE copy,
         shared with the watchdog below, because orientation is about to
         become a third input to it (owner: "Landscape would be an optional
         view") and two hand-kept copies of a rule that must match is the
         bug worldViewport.js's header narrates.  Same numbers, same flag. */
      /* v2.3.2157: the open sheet is geometry now.  In portrait this input
         changes nothing (bandFootprint ignores it there -- the BAR-height
         invariant); in landscape an expanded destination narrows the world
         to playW and the sheet takes the difference. */
      /* v2.3.2165: the open sheet's KIND rides along — the dashboard column
         is narrower than a pane column (the owner's 2x4 rotation rule). */
      var _sheetOpen = dashboardPanelBus.state.mode === 'expanded'
        ? (dashboardPanelBus.state.stack[0] === 'dashboard' ? 'dashboard' : 'panel')
        : false;
      /* v2.3.2163: the home-indicator inset, measured through CSS because
         JS cannot read env() directly.  The probe is one reusable fixed div
         parked off-screen; 0 in a browser tab, ~21px in a standalone
         landscape launch.  Cached on the element so the getComputedStyle
         cost is paid once per resize, not per frame. */
      /* ═══ v2.3.2174: THE PROBE READS ALL THREE INSETS ═══
         Owner, on a real iPhone sideways: "The iPhone has a punch hole
         that's awkward since it goes right through the menus."  It does,
         and it is not cosmetic: index.html sets viewport-fit=cover, so the
         page draws UNDER the Dynamic Island, and nothing in the game read
         env(safe-area-inset-left/right) until now.  The SAME probe answers
         all three questions -- one element, one getComputedStyle, three
         paddings -- because a second probe is a second thing to keep in
         sync with resize(). */
      var _sabEl = document.getElementById('bt-sab-probe');
      if (!_sabEl) {
        _sabEl = document.createElement('div');
        _sabEl.id = 'bt-sab-probe';
        _sabEl.style.cssText = 'position:fixed;left:-9999px;top:0;'
          + 'padding-bottom:env(safe-area-inset-bottom,0px);'
          + 'padding-left:env(safe-area-inset-left,0px);'
          + 'padding-right:env(safe-area-inset-right,0px);'
          /* v2.3.2255: the FOURTH side.  index.html sets viewport-fit=cover so
             the page draws under the status bar and the Dynamic Island, and
             nothing read the top inset -- which is why the owner's resume
             banner renders inside the clock (measured on their screenshot: the
             banner at CSS y 11..33, the "I'm back" button under the battery,
             on a phone whose top inset is 59px).  Same probe, one more
             padding, for the reason the v2.3.2178 note already gives: a second
             probe is a second thing to keep in sync with resize(). */
          + 'padding-top:env(safe-area-inset-top,0px);';
        document.body.appendChild(_sabEl);
      }
      var _sabCS = getComputedStyle(_sabEl);
      var _sab = parseFloat(_sabCS.paddingBottom) || 0;
      var _sat = parseFloat(_sabCS.paddingTop) || 0;   /* v2.3.2255 */
      var _insL = parseFloat(_sabCS.paddingLeft) || 0;
      var _insR = parseFloat(_sabCS.paddingRight) || 0;
      /* ═══ THE DASHBOARD TAKES THE CLEAR EDGE ═══
         The Island lands on the LEFT or the RIGHT depending on which way the
         phone was rotated, so a fixed side is right for one rotation and
         wrong for the other -- which is why this is measured rather than
         chosen.  Portrait never reads this: the band spans the full width.

         ═══ v2.3.2177: THE INSETS ALONE COULD NEVER ANSWER IT ═══
         This was `(_insL > _insR) ? 'right' : 'left'`, and the owner found
         what that means on a real phone: "It always displays on the left."
         iOS insets BOTH long edges equally in landscape (rounded corners on
         both sides), so the comparison is false in both rotations and the
         tie-break -- left -- was the only answer it ever gave.  The rule now
         lives in dashSidePref.js, which keeps the inset comparison as the
         first signal and falls back to the ROTATION when the insets tie,
         with a Settings pin behind it in case the rotation mapping reads
         backwards on hardware this repo cannot test against. */
      var _dashSide = resolveDashSide(_insL, _insR, screenAngle());
      var _fp = bandFootprint(vw, vhFull, dashMinBus.min, _sheetOpen, _sab);
      var bar = _fp.dashH;
      var colsH = _fp.colsH;
      /* v2.3.2156: the shell's orientation, stamped where every other
         viewport-derived value is stamped.  CSS scoped under
         html[data-orient="landscape"] keys off THIS attribute rather than a
         media query, because a 1400x450 desktop window matches any
         short-and-wide query while its aspect-locked play shell is portrait
         — playIsLandscape() is the one source that knows the difference
         (playViewport.js's two-widths law). Nothing reads it yet; the
         landscape dashboard PR does. */
      try {
        document.documentElement.setAttribute('data-orient', playIsLandscape() ? 'landscape' : 'portrait');
      } catch (e) { /* SSR/teardown: a missed stamp heals on the next resize */ }
      document.documentElement.style.setProperty('--nav-slot', navSlotSize(vw, vhFull) + 'px');
      /* v2.3.1560: --nav-h is the toolbar ribbon alone; --dash-h below is
         the whole band.  Both stamped here so the ribbon and the rows
         above it can be pinned inside the band without any one of them
         re-deriving geometry from CSS. */
      /* v2.3.1637: --nav-h retired with the bottom ribbon.
         v2.3.1642: --rail-w retired too — the nav buttons moved to the
         band's top-left, beside the identity strip, so the rows reserve
         nothing on their left and the top row's own height is simply
         --dash-h minus --cols-h.  Two stamped numbers again. */
      /* v2.3.1635: a third var joins for the same reason --nav-h exists.
         The band is THREE rows now, so the middle row can no longer size
         itself as calc(--dash-h - --nav-h) — that arithmetic silently
         became "middle row + identity row" and would have stretched the
         middle row over both.  Each pinned row is told its own height.
         v2.3.1636: --quick-h -> --cols-h with the three-column row. */
      document.documentElement.style.setProperty('--cols-h', colsH + 'px');
      document.documentElement.style.setProperty('--dash-h', bar + 'px');
      /* v2.3.2157: the play area's width and the sheet's.  Portrait stamps
         playW == vw and sheetW == 0, so nothing there can read a landscape
         number.  In landscape, game.css narrows .brotown-wrap to --play-w
         (contain:paint re-anchors every fixed HUD overlay to it -- the
         desktop shell's own v2.3.1768 mechanic, one level down) and the
         side sheet takes --sheet-w. */
      document.documentElement.style.setProperty('--play-w', _fp.playW + 'px');
      document.documentElement.style.setProperty('--sheet-w', _fp.sheetW + 'px');
      /* v2.3.4182: the band's one centred block -- the nav row and the open
         tab (sheetGeometry BAND_ASSEMBLY_MAX_W; game.css [data-band-box]) */
      document.documentElement.style.setProperty('--band-max-w', bandBlockFor(_fp.playW) + 'px');   /* v2.3.6842: 840 or 480 (card UI4 PR 3) */
      /* ═══ v2.3.2174: WHICH SIDE, AND WHERE THE WORLD STARTS ═══
         Stamped beside --play-w because they are the same fact seen from
         two ends: --play-w is how WIDE the world is, --world-x is where it
         BEGINS.  game.css offsets .brotown-wrap by --world-x, and
         contain:paint carries every fixed HUD child along with it (the
         v2.3.2157 mechanic) -- so the whole world, joysticks and banners
         included, moves with one number.  0 when the panel is on the right,
         which is byte-identical to the layout that shipped.
         --world-pad-l/r are the Island's own insets: the panel takes the
         CLEAR edge, so the Island always falls on the world's side, and the
         owner chose to keep the art full-bleed under it ("keep it
         full-bleed") with the CONTROLS held clear.  game.css spends these
         on the edge clusters only. */
      /* v2.3.3687: on a computer the controls' strip stands at the edge the
         panel does not take (deskWide.js), so with the panel on the right
         the world begins after the strip; --keys-w is its width (0 elsewhere) */
      /* v2.3.4072: + barW, the one band's bar each side of a world wider than
         the world rule (sheetGeometry oneBandFootprint; 0 everywhere else) */
      document.documentElement.style.setProperty('--world-x',
        (_dashSide === 'left' ? _fp.sheetW : (_fp.keysW || 0)) + (_fp.barW || 0) + 'px');
      document.documentElement.style.setProperty('--keys-w', (_fp.keysW || 0) + 'px');
      /* ...and where the world ENDS, from the right: what the panel or the
         strip takes there (0 on a phone with the panel on the left) */
      document.documentElement.style.setProperty('--world-r',
        (_dashSide === 'left' ? (_fp.keysW || 0) : _fp.sheetW) + (_fp.barW || 0) + 'px');
      /* ═══ v2.3.2178: THE HOME-INDICATOR INSET, AS A STAMP ═══
         resize() has measured this since v2.3.2163 (the probe exists
         because JS cannot read env()), but the band, the landscape dock and
         the panels that must clear it each read `env(safe-area-inset-bottom)`
         for themselves.  Two costs, and the owner has now been bitten by
         both: the numbers could DISAGREE with --dash-h, which is what put
         the portrait nav buttons above their own band in a standalone
         launch; and nothing downstream was reachable from a test, because
         env() cannot be set in a headless browser -- so every standalone-only
         layout bug could only ever be found on a phone.
         One measured value, stamped where --dash-h and --world-x are
         stamped, ends both: the layout reads the same number resize() sized
         itself with, and the QA harness simulates a standalone launch by
         overriding the probe exactly as it already simulates an Island. */
      document.documentElement.style.setProperty('--sab', _sab + 'px');
      /* v2.3.2255: stamped BESIDE --sab and for the same reason -- so anything
         pinned to the top of the screen can clear the status bar with one
         number, and so a headless run can simulate it by overriding the probe.
         env() cannot be set in a test; the probe can, which is the whole point
         of measuring it here (v2.3.2178). */
      document.documentElement.style.setProperty('--sat', _sat + 'px');
      document.documentElement.style.setProperty('--world-pad-l', _insL + 'px');
      document.documentElement.style.setProperty('--world-pad-r', _insR + 'px');
      /* v2.3.7117: the side panels' boxes, from the numbers just stamped (src/game/sidePanels.js; card OG part 43) */
      sidePanelsBus.set(sidePanelsBox({ vw: vw, vh: vhFull, barW: _fp.barW || 0, insL: _insL, insR: _insR, sat: _sat, sab: _sab, dashH: bar, colsH: colsH, side: bandSideways(), open: !dashMinBus.min, want: sidePanelsWanted() }));
      /* ═══ v2.3.2176b: THE RESTING FOLD CHIP'S FOOTPRINT ═══
         Found by looking at a screenshot of the resting landscape world:
         the ▴ chip and the v2.3.2155 notification bell were drawn in the
         SAME bottom-left corner, chip on top -- so the bell could not be
         read and could not be tapped.  Neither is wrong on its own; they
         only collide in the one state where the dashboard is minimised
         (--world-x drops to 0 and the world's left edge becomes the
         screen's, right where the chip lives).  So the chip states its
         width and the world's bottom-left cluster steps around it: the
         dock's inset + its padding + the 34px chip, plus air.  Zero
         whenever the chip is NOT on the world's left edge -- portrait,
         any open sheet, and every rotation that puts the dashboard on the
         right -- which keeps those layouts byte-identical. */
      /* v2.3.3687: not on a computer playing wide, where the folded column
         is a strip of its own beside the world (deskFoldStripW), the chip in it */
      document.documentElement.style.setProperty('--land-fold-w',
        (playIsLandscape() && !_sheetOpen && _dashSide === 'left' && !deskFoldStripW()
          ? 2 * DASH_GAP + LAND_FOLD_CHIP_W + 8 : 0) + 'px');
      try {
        document.documentElement.setAttribute('data-dash-side', _dashSide);
      } catch (e) { /* SSR/teardown: a missed stamp heals on the next resize */ }
      var vh = Math.max(120, Math.round(vhFull - bar) + _fp.overlap); /* v2.3.1290: bar is the resting band; v2.3.2156: overlap rides the footprint (a bandless layout earns none) */
      /* v2.3.1283: short-circuit when nothing changed — the
         ResizeObserver below re-fires during layout churn (e.g. the
         sheet's height animation), and assigning canvas.width even to
         the SAME value reallocates the WebGL drawing buffer. */
      /* v2.3.2157: the canvas is the PLAY width, not the viewport width --
         identical in portrait (playW == vw always), narrower in landscape
         while a sheet is open. */
      /* v2.3.5140: the pixel budget reads the canvas's CSS size, told here first (game/renderRes.js); one line, so the file keeps its four-lines count */
      noteCanvasCss(_fp.playW, vh); dpr = renderDpr(); var tw = Math.round(_fp.playW * dpr), th = Math.round(vh * dpr);
      if (canvas.width === tw && canvas.height === th) return;
      canvas.width = tw;
      canvas.height = th;
      canvas.style.width = _fp.playW + 'px';
      canvas.style.height = vh + 'px';
    }
    /* Pre-size the canvas BEFORE Pixi init so pixiApp's createPixiApp
       reads non-zero clientWidth/Height (it falls back to those if the
       attribute width/height aren't set, and at first useEffect run the
       canvas is fresh from React with both undefined). */
    resize();
    /* ═══ v2.3.6281: THE BAND'S OWN RESIZE AT THE TOP OF THE NEXT FRAME (card HB2 PR 2; `?afterpaint`) ═══
       Folding the band or opening a page sends a `resize` of the band's own (playViewport.js bandResize, marked
       btBand) so this one geometry path re-stamps --dash-h and the canvas: it ran right inside the tap, after
       React and the band had changed the page, and its first reads (visualViewport's size, the shell's
       clientWidth, the inset probe's computed style) laid the whole page out there (`onPointerUp > set`, 55.9
       ms on budget-android: docs/plan/census/HB-holds.md row 7).  Under `?afterpaint` (ON) the band's resize is
       run at the top of the game's next frame (framePacer.js beforeDraw), once however many came: the canvas and
       the band's stamps follow a fold a frame later.  The browser's own resizes run here, as before;
       `?afterpaint=0`: the band's too. */
    var _bandAsked = false;
    var _onResize = function (e) {
      if (AFTER_PAINT && e && e.btBand === true) { if (!_bandAsked) { _bandAsked = true; beforeDraw(function () { _bandAsked = false; resize(); }); } return; }
      resize();
    };
    window.addEventListener('resize', _onResize);
    if (vv) vv.addEventListener('resize', resize);
    /* ═══ v2.3.2174: A 180-DEGREE FLIP IS NOT A RESIZE ═══
       Turning the phone end-for-end in landscape moves the Dynamic Island
       from one edge to the other WITHOUT changing 844x390, so the 'resize'
       above may never fire and the dashboard would stay on the edge the
       Island just moved to -- the exact complaint this change answers.
       orientationchange does fire, and iOS reports the new insets LATE
       (the same lateness handleOrientationChange documents at :2557), so
       re-run after it settles as well as immediately.  Costs a no-op
       resize() in every other rotation: the short-circuit at the top
       returns before touching the canvas when nothing moved. */
    var _orientResize = function () {
      resize();
      setTimeout(resize, 300);
    };
    window.addEventListener('orientationchange', _orientResize);
    var resizeObs = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (resizeObs && canvas.parentElement) resizeObs.observe(canvas.parentElement);

    /* ═══ v2.3.1975: A WATCHDOG, BECAUSE THE SPECIAL CASES KEEP RUNNING OUT ═══
       Owner, with a screenshot from the FIRST person ever to play-test the
       game: the world squashed into a band at the top, joysticks floating in
       the page background below it, dashboard fine. Unplayable, and the THIRD
       time this exact symptom has reached him.

       Every previous fix identified the trigger and special-cased it — the
       judging session, then v2.3.1715's #root measurement, then v2.3.1740's
       keyboard guard firing on browser chrome. Each was correct. Each time a
       new trigger turned up, because every one of them is a different way of
       reaching the SAME state: resize() ran once against a viewport that was
       not the real one, and nothing ever fired again to correct it.

       That is the thing worth fixing. resize() is edge-triggered — a window
       resize, a visualViewport resize, or a ResizeObserver on the parent — and
       every one of those is the browser PROMISING to tell us. The failure mode
       is the browser not making that call: an in-app browser whose chrome
       settles without an event, a viewport reported small for one frame during
       load, a devicePixelRatio that changes under us. There is no list of
       those to complete; the list is "everything we have not seen yet".

       So this asserts the invariant directly, on a timer, instead of trusting
       the events: if the canvas is not the size the layout says it should be,
       size it. It is level-triggered, so it cannot be defeated by a missing
       event, and it self-heals rather than requiring a reload.

       MEASURED against the owner's screenshot: the world band is ~12% of the
       page viewport where it should be ~56%. The tolerance below is 8% of the
       expected height, which is far looser than any rounding this code does
       (DASH_OVERLAP and the Math.round in vh are single pixels) and far
       tighter than any failure that has ever been reported.

       Two things it deliberately does NOT do:
         - It does not fight the keyboard. While a text field is focused the
           guard above is doing its job on purpose (v2.3.130: the chat keyboard
           must float over the world, not resize the scene), so the watchdog
           stands down and picks it up on the next tick after the blur.
         - It does not run forever at speed. A wrong size is a startup-shaped
           failure, so it checks briskly while that is being decided and then
           settles to a slow heartbeat that costs two reads a second. */
    var wdTicks = 0;
    var watchdog = setInterval(function () {
      wdTicks++;
      /* Fast for the first ~12s, then a slow heartbeat. */
      if (wdTicks > 24 && (wdTicks % 4)) return;
      var _ae2 = document.activeElement;
      if (_ae2 && (_ae2.tagName === 'INPUT' || _ae2.tagName === 'TEXTAREA' || _ae2.isContentEditable)) return;
      /* v2.3.2197: BEFORE the canvas tolerance check below, deliberately.
         That check short-circuits whenever the canvas is the right size --
         and --sheet-h can be wrong on a canvas that is perfectly fine (a
         rotation whose first resize carried pre-rotation dimensions is
         exactly that shape), so a stamp placed after it would never run in
         the case it exists for.  Costs a few reads a tick: stampSheetH does
         not touch the DOM unless the value actually moved. */
      stampSheetH();
      var vvNow = window.visualViewport;
      var haveH = canvas.getBoundingClientRect().height;
      if (!haveH) return;                       /* not laid out yet */
      var fullH = vvNow ? vvNow.height : window.innerHeight;
      /* v2.3.2119: the watchdog must expect the FOLDED band when the fold
         is on, or it and resize() disagree by the columns row's height —
         ~13% on a phone, past the 8% tolerance — and it "heals" the canvas
         to the wrong size twice a second forever.  Same arithmetic as
         resize(), same flag. */
      var _wdVw = vvNow ? vvNow.width : window.innerWidth;
      /* v2.3.2156: the SAME bandFootprint resize() uses — switched in the
         same commit, deliberately: the watchdog's whole job is to re-derive
         resize()'s arithmetic, and the day the two read different formulas
         (a 243-vs-48 landscape disagreement is 10x the 8% tolerance) it
         "heals" the canvas against resize() twice a second forever. */
      var _wdSab = 0;
      try {
        var _wdEl = document.getElementById('bt-sab-probe');
        if (_wdEl) _wdSab = parseFloat(getComputedStyle(_wdEl).paddingBottom) || 0;
      } catch (e) { /* probe not built yet: 0, same as resize's first pass */ }
      var _wdFp = bandFootprint(_wdVw, fullH, dashMinBus.min,
        dashboardPanelBus.state.mode === 'expanded'
          ? (dashboardPanelBus.state.stack[0] === 'dashboard' ? 'dashboard' : 'panel')
          : false, _wdSab); /* v2.3.2157/2163/2165: same inputs as resize() */
      var wantH = Math.max(120, fullH - _wdFp.dashH + _wdFp.overlap);
      /* v2.3.2157: width joins the check -- it varies with the landscape
         sheet now, and a missed open/close resize would otherwise leave a
         black stripe nothing heals.  Same tolerance, same single warning. */
      var haveW = canvas.getBoundingClientRect().width;
      var wantW = _wdFp.playW;
      if (Math.abs(haveH - wantH) <= wantH * 0.08
        && Math.abs(haveW - wantW) <= wantW * 0.08) return;
      /* Say it once, loudly, with the numbers: if this ever fires in the wild
         the log is the whole diagnosis, and silence here would hide the very
         thing three fixes have failed to see. */
      if (!window.__btResizeHealed) {
        window.__btResizeHealed = { at: Date.now(), had: Math.round(haveH), want: Math.round(wantH) };
        try {
          console.warn('[canvas-watchdog] canvas was ' + Math.round(haveH) + 'px, should be '
            + Math.round(wantH) + 'px — resizing. innerH=' + window.innerHeight
            + ' vvH=' + (vvNow ? Math.round(vvNow.height) : 'n/a')
            + ' dpr=' + (window.devicePixelRatio || 1));
        } catch (e) { /* ignore */ }
      }
      resize();
    }, 500);

    /* Initialize PixiJS renderer (async).  By this point the canvas has
       been resized so createPixiApp reads non-zero clientWidth/Height.
       No fallback path — if Pixi fails to init, the game logs and the
       canvas stays black. */
    if (!pixiRef.current) {
      initPixiRenderer(canvas).then(function(renderer) {
        pixiRef.current = renderer;
        /* v2.3.130: also publish to window so module-distant code
           (gameLoop, panels, ws handlers) can call renderer methods
           like flushAllLoot without ref plumbing.  Mirrors __pixiActive. */
        window._pixiRenderer = renderer;
        window.__pixiActive = true;
        /* v2.3.774: detect the silent Canvas-renderer fallback.  When iOS
           refuses a WebGL context under GPU pressure, createPixiApp falls
           back to Pixi's Canvas renderer -- which cannot draw our
           baked/tinted pipeline: the world shows near-black with the odd
           plain sprite (the iPhone two-window screenshot).  If this device
           ran WebGL before (we're here via a rebuild), keep retrying
           WebGL with backoff while the canvas renderer keeps the lights
           on; foreground tabs usually get a context again within seconds.
           v2.3.778: createPixiApp is now fail-fast (no canvas renderer),
           so this branch is defensive -- it only fires if that ever
           regresses. */
        var _noGl = !(renderer.app && renderer.app.renderer && renderer.app.renderer.gl);
        window.__btCanvasFallback = _noGl && !!window.__btLastGlRebuild;
        if (window.__btCanvasFallback) {
          var _cfails = (window.__btPixiInitFails || 0) + 1;
          window.__btPixiInitFails = _cfails;
          try {
            import('../debug/crashTrap.js').then(function (ct) {
              ct.recordCrash('pixi-canvas-fallback', 'WebGL refused, attempt ' + _cfails + ' -- retrying');
            }).catch(function () {});
          } catch (e) {}
          if (_cfails <= 8) {
            setTimeout(function () {
              setGlEpoch(function (n) { return n + 1; });
            }, Math.min(15000, 1000 * Math.pow(2, _cfails - 1)));
          }
          return;
        }
        window.__btPixiInitFails = 0;
        /* ═══ v2.3.3313: A CONTEXT WITHOUT A STENCIL BUFFER IS MADE AGAIN ═══
           Every mask the game draws (the Wheel's minimap, the swimmer cut at
           the neck) needs the stencil buffer Pixi asks for.  A context someone
           else made first on this canvas has none (TRAPS §194: the crash
           report and the black-screen watchdog did, until this version), and
           the minimap then covers the whole screen until the page is left --
           the owner's "enlarged minimap".  Nothing in the game makes one now;
           should anything ever again, it is said in the crash log and the
           canvas is swapped for a fresh one, whose context Pixi makes -- once a
           page, so a device that truly cannot give one plays on as before. */
        try {
          var _ctxA = renderer.app.renderer.gl.getContextAttributes();
          if (_ctxA && _ctxA.stencil === false) {
            window.__btNoStencil = (window.__btNoStencil || 0) + 1;
            var _remake = window.__btNoStencil === 1;
            import('../debug/crashTrap.js').then(function (ct) {
              ct.recordCrash('gl-no-stencil', 'the canvas context has no stencil buffer: masks draw unclipped'
                + (_remake ? ' -- a fresh canvas' : ' -- again, played as it is'));
            }).catch(function () {});
            if (_remake) { setGlEpoch(function (n) { return n + 1; }); return; }
          }
        } catch (eSt) { /* no attributes to read: as before */ }
        /* v2.3.774: confirm recovery in the crash log -- but only after
           a rebuild, so normal boots stay quiet. */
        if (window.__btLastGlRebuild && Date.now() - window.__btLastGlRebuild < 60000) {
          try {
            import('../debug/crashTrap.js').then(function (ct) {
              ct.recordCrash('gl-rebuild-ok', 'renderer re-initialized (webgl)');
            }).catch(function () {});
          } catch (e) {}
          /* v2.3.776: screen probe.  'gl-rebuild-ok' proves init, not
             pixels -- the iPhone showed a black map under a healthy
             renderer.  Sample the frame: record the result either way
             (evidence), and if it's still dark, retry ONCE. */
          setTimeout(function () {
            if (canvasRef.current !== canvas) return; /* superseded by a newer rebuild */
            try {
              /* v2.3.4400: in a refresh the world was drawn in (framePacer.js whenDrawn) */
              whenDrawn(function () {
                try {
                  var _c2 = document.createElement('canvas');
                  _c2.width = 32; _c2.height = 18;
                  var _g2 = _c2.getContext('2d');
                  _g2.drawImage(canvas, 0, 0, 32, 18);
                  var _d2 = _g2.getImageData(0, 0, 32, 18).data;
                  var _lit = 0;
                  for (var _i2 = 0; _i2 < _d2.length; _i2 += 4) {
                    if (_d2[_i2] + _d2[_i2 + 1] + _d2[_i2 + 2] > 45) _lit++;
                  }
                  var _pct = Math.round(100 * _lit / (32 * 18));
                  import('../debug/crashTrap.js').then(function (ct) {
                    ct.recordCrash('post-rebuild-screen', _pct + '% lit');
                  }).catch(function () {});
                  if (_pct < 2 && !window.__btBlackRetry) {
                    window.__btBlackRetry = true;
                    setTimeout(function () {
                      if (window._rebuildRenderer) window._rebuildRenderer('screen still black after rebuild');
                    }, 2000);
                  } else if (_pct >= 2) {
                    window.__btBlackRetry = false;
                  }
                } catch (e) {}
              });
            } catch (e) {}
          }, 5000);
        }
      }).catch(function(err) {
        console.error('[pixi-init] FAILED:', err);
        window.__pixiActive = false;
        /* v2.3.774: iOS can REFUSE to create a WebGL context while the
           GPU is under memory pressure (e.g. a second game window holds
           one).  This used to be a console-only dead end = permanent
           black canvas with the UI still alive (the iPhone two-window
           screenshot).  Record it and retry on a fresh canvas with
           backoff -- pressure usually clears once this tab is the
           foreground one. */
        var _fails = (window.__btPixiInitFails || 0) + 1;
        window.__btPixiInitFails = _fails;
        try {
          import('../debug/crashTrap.js').then(function (ct) {
            ct.recordCrash('pixi-init-failed', 'attempt ' + _fails + ': ' + ((err && err.message) || err));
          }).catch(function () {});
        } catch (e) {}
        if (_fails <= 8) {
          setTimeout(function () {
            setGlEpoch(function (n) { return n + 1; });
          }, Math.min(15000, 1000 * Math.pow(2, _fails - 1)));
        }
      });
    }

    /* v2.3.772: full renderer rebuild -- the only recovery from a GL
       context the browser refuses to restore.  Bumping the epoch remounts
       the canvas (fresh element = fresh context) and re-runs this whole
       effect; the cleanup below destroys the dead Pixi app first.  Called
       by the resume probe (ws effect) and crashTrap's contextlost
       escalation.  Debounced: a foreground contextlost timer and the
       resume probe can both conclude 'rebuild' for the same death. */
    /* v2.3.773: each effect run starts on a fresh canvas/context -- any
       loss recorded against a previous canvas is history, not a pending
       emergency for the resume probe. */
    window.__btGlLostAt = 0;
    window._rebuildRenderer = function (reason) {
      var _now = Date.now();
      /* v2.3.3890: QA (mp-doubleloss) -- each call, and what came of it */
      var _rbLog = window.__btGlRebuildLog || (window.__btGlRebuildLog = []);
      if (_rbLog.length > 20) _rbLog.shift();
      _rbLog.push({ at: _now, age: window.__btLastGlRebuild ? _now - window.__btLastGlRebuild : null, reason: String(reason || 'manual').slice(0, 80) });
      if (window.__btLastGlRebuild && _now - window.__btLastGlRebuild < 5000) {
        _rbLog[_rbLog.length - 1].inWindow = OWED_REBUILD_OFF ? 'dropped' : (window.__btGlRebuildOwed ? 'already owed' : 'owed');
        /* ═══ v2.3.3890: A SECOND LOSS INSIDE THE WINDOW IS OWED A REBUILD ═══
           The window is there for ONE death that two callers both conclude
           is a rebuild (the loss's own timer and the resume probe).  But a
           second loss on the NEW canvas inside it (an iPhone under memory
           pressure can lose twice in seconds) was dropped as well: that
           context came back in place, and the game never draws on a restored
           context for a reason -- every canvas gpuOnly.js emptied once on the
           chip (the combat gear, the weapon bodies, the damage numbers'
           pages) is sent to it again from nothing, and drew blank until some
           later check.  So a call inside the window is not dropped: one
           rebuild is owed for the moment the window ends, never more than
           one, and only if the canvas drawn on now lost its context after the
           last rebuild began (crashTrap's __btGlLostAt, cleared for each new
           canvas below) -- the same death's second caller owes nothing.
           mp-doubleloss.  `?owedrebuild=0` drops it, as before. */
        if (!OWED_REBUILD_OFF && !window.__btGlRebuildOwed) {
          window.__btGlRebuildOwed = setTimeout(function () {
            window.__btGlRebuildOwed = 0;
            if ((window.__btGlLostAt || 0) > (window.__btLastGlRebuild || 0) && typeof window._rebuildRenderer === 'function') {
              window.__btGlRebuildsOwed = (window.__btGlRebuildsOwed || 0) + 1;
              window._rebuildRenderer((reason || 'manual') + ' (owed: lost again inside the last rebuild\'s 5 s)');
            }
          }, 5000 - (_now - window.__btLastGlRebuild) + 50);
        }
        return;
      }
      /* ═══ v2.3.3701: A REBUILD CANNOT GIVE BACK A PICTURE SAFARI EMPTIED ═══
         The owner: "Northwest jog has trouble loading reloading textures after
         recovering from black screen".  A black screen is the graphics chip
         reset, on an iPhone from memory pressure -- when Safari may also empty
         the canvases the game draws its pictures on (TRAPS §250).  A rebuild
         sends every picture to the new chip again FROM those canvases, so
         after such a purge it draws blanks: in a matched set of armour the
         jog's northeast and its mirror northwest (the only two facings drawn
         from the body baked under the armour on canvases; every other facing
         is the knight figure, from its file), the head over the armour, the
         Wheel's ground.  The return's check (wsClient _resumeRecover,
         canvasWitness.js) runs only when the page comes back or thaws, and a
         black screen in play is neither.  mp-rebuildjog: with the canvases
         emptied and the context lost, the rebuild went ahead, and only a
         freeze of this box's own during it (a 'thaw') or the black-screen
         watchdog's strikes reloaded the page.  So the rebuild asks the same
         question first: two or more pictures read back empty and it is the
         recovery reload instead, on the same spot of the Wheel (one door,
         one cap: two in five minutes).  `?canvascheck=0` is the old way. */
      if (!CANVAS_CHECK_OFF) {
        try {
          var _cw = checkWitnesses();
          if (_cw.emptied >= EMPTIED_NEED) {
            var _cwWhy = 'rebuild (' + (reason || 'manual') + '): ' + _cw.emptied + ' of ' + _cw.checked + ' pictures read back empty (' + _cw.ms + ' ms)';
            import('../debug/crashTrap.js').then(function (ct) { ct.recordCrash('canvas-purge', _cwWhy); }).catch(function () {});
            var _cwGo = typeof window.__btRecoveryReload === 'function' && window.__btRecoveryReload('pictures emptied at a black screen -- ' + _cwWhy, { spot: true });
            noteCheckActed(_cwGo ? 'reload' : 'no-reload');
            if (_cwGo) { window.__btLastGlRebuild = _now; return; }
          }
        } catch (eCw) { /* a check must never stop the rebuild */ }
      }
      window.__btLastGlRebuild = _now;
      window.__btGlRebuilds = (window.__btGlRebuilds || 0) + 1;   /* v2.3.3890: QA (mp-doubleloss) */
      /* v2.3.773: let the fresh renderer record its own first error --
         otherwise a rebuild that didn't cure the throw leaves no trace. */
      window.__pixiUpdateErrLogged = false;
      try {
        import('../debug/crashTrap.js').then(function (ct) {
          ct.recordCrash('gl-rebuild', reason || 'manual');
        }).catch(function () {});
      } catch (e) {}
      setGlEpoch(function (n) { return n + 1; });
    };

    if (!S.map) {
      updateZoneDimensions(S.currentZone);
      S.map = generateZoneMap(S.currentZone);
      /* §11 Start zone ambient sound */
      BT_AUDIO.startZoneAmbient(S.currentZone);
      /* Spawn monsters for current zone */
      var zone = ZONES[S.currentZone];
      if(!S._serverMonsters) S.monsters = spawnMonstersForZone(zone);
      /* Spawn gathering nodes (skipped when the server is authoritative -- the
         worker's state_sync / zone_nodes broadcast replaces S.gatherNodes
         and flips S._serverGatherNodes on). */
      if (!S._serverGatherNodes) S.gatherNodes = spawnGatherNodes(S.currentZone, 'shallow');
      /* Initialize life skills if missing */
      if (S.rpg && !S.rpg.lifeSkills) S.rpg.lifeSkills = createDefaultLifeSkills();
      if (S.rpg && !S.rpg.dungeonClears) S.rpg.dungeonClears = {};
      if (S.rpg && !S.rpg.inventory) S.rpg.inventory = {};
    }

    /* Collectibles removed */
    S.collectibles = [];

    /* Initialize RPG stats — use localStorage as cache, server overwrites async */
    if (!S.rpg) {
      /* Use localStorage cache immediately so game loop can start */
      var savedRpg = function () {
        try {
          return JSON.parse(localStorage.getItem('bt_rpg'));
        } catch (_unused11) {
          return null;
        }
      }();
      /* v2.3.4606: bt_rpg is one slot every tab writes: another character's
         copy (another tab's, saved last) is not this one's warm start -- its
         spare armour went out in this join's stash seeds and was folded into
         this character's record (the sweep's V5) */
      if (savedRpg && !ownedBy(savedRpg, S.myId)) savedRpg = null;

      /* Detect if saved data uses old system (has 'str') or new (has 'power') */
      if (savedRpg && savedRpg.power !== undefined) {
        /* New stat system — load directly */
        S.rpg = savedRpg;
        /* v2.3.1632: seeded only if the cache carries a REAL value.  A
           stored 0 proves nothing -- bt_rpg is rewritten on every
           player_state, so an unseeded session persists zeros and the
           next boot would otherwise mistake them for knowledge. */
        if ((savedRpg.power || 0) > 0 || (savedRpg.vitality || 0) > 0
            || (savedRpg.endurance || 0) > 0 || (savedRpg.agility || 0) > 0
            || (savedRpg.mind || 0) > 0) {
          S._t1Seeded = true;
        }
        /* v2.3.224: retire the legacy "snow" inventory placeholder
           from any save written before the auto-collection was
           removed, so the bag no longer renders a ◇ for it. */
        if (S.rpg.inventory && S.rpg.inventory.snow != null) {
          delete S.rpg.inventory.snow;
        }
        recalcDerived(S.rpg);
        /* v2.3.4363: a page closed while dying left hp 0 in the cache; this
           start is not a death (game/phoneDeath.js warmStartHp) */
        warmStartHp(S.rpg);
      } else {
        /* Either no save or old system — create fresh with new system */
        S.rpg = createDefaultRpg();
        recalcDerived(S.rpg);
        /* Migrate coins/level from old save if present */
        if (savedRpg) {
          S.rpg.level = savedRpg.level || 1;
          S.rpg.xp = savedRpg.xp || 0;
          S.rpg.coins = savedRpg.coins || 50;
          /* Give them points to allocate based on their old level */
          var earnedPts = (S.rpg.level - 1) * STAT_POINTS_PER_LEVEL;
          S.rpg.unspentT1 = 5 + Math.floor(earnedPts / 2);
          S.rpg.unspentT2 = 0; /* T2 retired — weapon points now come from per-category weapon-skill levels */
          recalcDerived(S.rpg);
        }
      }
      stampOwner(S.rpg, S.myId);   /* v2.3.4606: every save of it says whose it is */
      if (!S.rpg.inventory) S.rpg.inventory = {};
      if (!S.rpg.lifeSkills) S.rpg.lifeSkills = createDefaultLifeSkills();
      /* Migrate old saves — adds new skills, converts gathering → mining */
      S.rpg.lifeSkills = migrateLifeSkills(S.rpg.lifeSkills);
      /* T2 redesign: backfill per-weapon-category build fields + wipe the
         retired generic specs (one-time, idempotent). */
      migrateWeaponT2(S.rpg);
      migrateDefenseT2(S.rpg);   /* v2.3.693: backfill the Defense T2 category */
      migrateGrids(S.rpg);       /* v2.3.1154: backfill the HP/Endurance grids */
      migrateUniformT2(S.rpg);   /* v2.3.1156: one-time uniform-cap reprice (double 50-cap grids, refund repriced weapon channels) */
      /* v2.3.910: combat level is now derived (sum of build-skill levels), set
         by recalcDerived above.  Seed _lastShownLevel to the current level so
         the on-kill level-up VFX fires only for levels gained from here on, not
         a burst for every level the character already has.
         v2.3.1342: also clamp DOWNWARD — level-is-build (level = T2 points
         placed) can lower an old save's level, and a stale high-water here
         would mute every celebration until the player re-passed it. */
      if (S.rpg._lastShownLevel == null || S.rpg._lastShownLevel > (S.rpg.level || 1)) S.rpg._lastShownLevel = S.rpg.level || 1;
      /* v2.3.687: restore any orphaned steel piece (worn nowhere, bagged
         nowhere -- e.g. unequipped via the old Equipment-menu toggle) into
         the bag so it's never lost. */
      /* ═══ v2.3.1758: copper replaces iron as tier one ═══
         A save holding the old "Iron Torso" / "Iron Greaves" is rewritten in
         place — see migrateTier1Armor.
         ═══ v2.3.1761: AND IT MUST RUN BEFORE reconcileGearStash ═══
         Owner: "[the steel/iron armor is] appearing in player inventories who
         now also have the copper" / "showing iron greaves thumbnail in legs
         when I had nothing equipped."
         This was ordered after the reconcile, and reconcile is what DERIVES the
         worn cosmetic layer from the stat piece.  So a returning player's
         pieces were still un-migrated at that moment — no material — the layer
         resolved to the STEEL art, and only then did the rename to copper run,
         with nothing re-deriving the layer afterwards.  The result is exactly
         what was reported: copper in the bag, steel on the character and in the
         loadout cell, in the same save.
         The migration is the older fact, so it goes first and everything
         downstream sees one story. */
      try {
        if (migrateTier1Armor(S.rpg)) {
          try { localStorage.setItem('bt_rpg', JSON.stringify(S.rpg)); } catch (e) { /* quota */ }
        }
      } catch (e) { /* a migration must never block the load */ }
      try { reconcileGearStash(S.rpg); } catch (e) { /* best-effort */ }
      if (!S.rpg._quests) S.rpg._quests = {};
      if (!S.rpg._questFlags) S.rpg._questFlags = {};
      if (!S.rpg._questKills) S.rpg._questKills = {};
      if (!S.rpg._statLocks) S.rpg._statLocks = { power: false, vitality: false, endurance: false, agility: false, mind: false };
      if (S.rpg.influence === undefined) S.rpg.influence = 0;
      if (S.rpg.power === undefined) S.rpg.power = 0;
      /* ═══ v2.3.1676: THE STARTER-LOADOUT MIGRATIONS ARE GONE ═══
         Three `if (!S.rpg.X) S.rpg.X = {...}` blocks used to re-grant a
         melee weapon, a bow and a staff to any save whose slots were empty —
         plus a v2.3.943 pass that upgraded an untouched starter sword to a
         greatsword.  As of this version EVERY fresh character has all three
         empty on purpose (owner: "start the game without a weapon"), so these
         would have handed the whole loadout straight back on the first load
         and quietly undone it, with nothing in the diff to point at.
         Mayor Bro's arc is what fills these slots now: sword+shield when you
         accept his first quest, bow when you turn it in, staff on the next.
         Existing saves keep whatever they already had — these blocks only
         ever fired on an EMPTY slot, so removing them takes nothing away from
         anyone who owns a weapon. */
      if (!S.rpg.activeSlot) S.rpg.activeSlot = 'melee';
      /* v2.3.249: Leather Armor removed from the game.  Migration
         strips it from the equipped slot AND any stash entries so
         pre-existing saves that had it stop showing it.  Other armor
         (forged tiers, future drops) passes through untouched. */
      var _isLeather = function (a) { return !!(a && a.name === 'Leather Armor'); };
      if (S.rpg.armor === undefined || _isLeather(S.rpg.armor)) S.rpg.armor = null;
      if (!S.rpg.armorStash) S.rpg.armorStash = [];
      S.rpg.armorStash = S.rpg.armorStash.filter(function (a) { return !_isLeather(a); });
      if (S.rpg.shield === undefined) S.rpg.shield = null;
      if (!S.rpg.amulet) S.rpg.amulet = null; /* {tier, gem, name} */
      /* v2.3.188: existing saves with no shield get the starter wood
         shield so the always-on-back render has something to draw.
         Matches the default in createDefaultRpg. If a player intentionally
         unequips, the popup's Unequip path can clear shield to null
         AGAIN -- that path doesn't re-default. */
      /* v2.3.1676: the "everyone gets a Wood Shield" migration is GONE.
         It re-granted a shield to any save whose slot was empty, which as of
         this version is every FRESH character — the shield is Mayor Bro's to
         give now, and this line would have handed it back on the next load,
         silently undoing the change with nothing in the diff to show it.
         Nothing replaces it: an empty shield slot is a valid state (the
         unequip path has always produced one). */
      if (S.rpg.goldNuggets === undefined) S.rpg.goldNuggets = 0;
      if (S.rpg.goldBars === undefined) S.rpg.goldBars = 0;
      if (S.rpg.achievementPoints === undefined) S.rpg.achievementPoints = 0;
      if (!S.rpg._threatState) S.rpg._threatState = null; /* {target, ts, type:'red'|'white', expires} — v2.3.1193: no longer an orphaned stub; gameEvents.js writes it from the relayed threat handshake (record of MY outgoing threat; the skulls render from S._threatMarks / S._pvpSkull*) */
      if (!S.rpg._threatCooldownUntil) S.rpg._threatCooldownUntil = 0;
      if (!S.rpg._guardConfiscateUntil) S.rpg._guardConfiscateUntil = 0;
      if (!S.rpg.weaponStash) S.rpg.weaponStash = [];
      /* v2.3.210: stash bag for unequipped shields, mirror of weaponStash. */
      if (!S.rpg.shieldStash) S.rpg.shieldStash = [];
      /* v2.3.228: stash bag for unequipped armor. */
      if (!S.rpg.armorStash) S.rpg.armorStash = [];
      if (!S.rpg._deathTimestamps) S.rpg._deathTimestamps = [];
      if (!S.rpg._compStats) S.rpg._compStats = createDefaultCompStats();
      if (S.rpg.achievementPoints === undefined) S.rpg.achievementPoints = 0;
      /* v2.3.230: existing saves cached maxHp from before armor->HP
         shipped (Phase 1, v2.3.227).  Recompute so the armor HP bonus
         actually lands; nudge current HP by the maxHp delta so the
         player isn't stuck at 100/120 right after loading. */
      var _oldMaxHpAtLoad = S.rpg.maxHp || 100;
      recalcDerived(S.rpg);
      var _maxHpDeltaAtLoad = (S.rpg.maxHp || 100) - _oldMaxHpAtLoad;
      var _curHp = S.rpg.hp || S.rpg.maxHp;
      S.rpg.hp = Math.max(1, Math.min(S.rpg.maxHp, _curHp + _maxHpDeltaAtLoad));
      S.rpg.stamina = S.rpg.stamina || S.rpg.maxStamina;
      S.rpg.mana = S.rpg.mana || S.rpg.maxMana;
      S.respawnTimer = Date.now();

      /* Legacy compat properties — some UI/render code still reads these.
         v2.3.1155: def/lck aliased retired stats (always 0) — literal now. */
      S.rpg.str = S.rpg.power;
      S.rpg.def = 0;
      S.rpg.vit = S.rpg.vitality;
      S.rpg.spd = S.rpg.agility;
      S.rpg.lck = 0;
      S.rpg.unspentPts = S.rpg.unspentT1 + S.rpg.unspentT2;
      setRpgState(_objectSpread({}, S.rpg));
      try {
        localStorage.setItem('bt_rpg', JSON.stringify(S.rpg));
      } catch (e) {}
      discoverZone('town'); /* §ENC — Everyone starts in town */

      /* v2.3.4672: a load from the removed Supabase backend (bt_load_player,
         else bt_register_player) went here; both were no-ops.  The worker's
         join is the character's load. */
    }

    /* Monsters spawned with zone map — see S.map init above */
    /* Initialize NPCs — only in town, and only when the Tiled brotown
       map isn't authoring its own town content. */
    /* v2.3.1669: the walkability clause is GONE.  It read "spawn NPCs
       only when the Tiled map isn't authoring town content", but town has
       no walkability grid at all (tiledMaps.js has town's .walk.json
       commented out), so the clause was always TRUE — it never gated
       anything and only obscured why the array was empty.  Keeping it
       would also make NPCs silently vanish the day a town mask ships. */
    if (!S.npcs && S.currentZone === 'town') {
      S.npcs = _spawnTownNpcs();
    } else if (!S.npcs && isWheelTrialZone(S.currentZone)) {
      S.npcs = _spawnWheelNpcs(S);   /* v2.3.2975 */
    }

    /* Loaded avatar images cache */
    var avatarImgs = {};
    var processedAvatars = {}; /* url -> processed canvas with transparent bg */

    var loadAvatarImg = function loadAvatarImg(url) {
      /* Return processed version if available */
      if (processedAvatars[url]) return processedAvatars[url];
      /* Return raw image (triggers load) */
      if (!avatarImgs[url]) {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
          /* Process: remove background color by sampling corner pixels */
          try {
            var size = 64;
            var offCanvas = document.createElement('canvas');
            offCanvas.width = size;
            offCanvas.height = size;
            var offCtx = offCanvas.getContext('2d');
            offCtx.drawImage(img, 0, 0, size, size);
            var imgData = offCtx.getImageData(0, 0, size, size);
            var d = imgData.data;
            /* Sample background color from top-left corner (0,0) */
            var bgR = d[0],
              bgG = d[1],
              bgB = d[2];
            /* Remove pixels similar to background color */
            var tolerance = 40;
            for (var i = 0; i < d.length; i += 4) {
              var dr = Math.abs(d[i] - bgR);
              var dg = Math.abs(d[i + 1] - bgG);
              var db = Math.abs(d[i + 2] - bgB);
              if (dr < tolerance && dg < tolerance && db < tolerance) {
                d[i + 3] = 0; /* set alpha to 0 */
              }
            }
            offCtx.putImageData(imgData, 0, 0);
            processedAvatars[url] = offCanvas;
          } catch (e) {
            /* CORS or other error — use raw image */
            console.warn('[NFT] Background removal failed:', e.message, url);
            processedAvatars[url] = img;
          }
        };
        img.src = url;
        avatarImgs[url] = img;
      }
      return avatarImgs[url];
    };
    /* Preload own avatar */
    if (S.myAvatar) loadAvatarImg(S.myAvatar);

    /* ═══ v2.3.2328: THE CANVAS 2D CHARACTER PATH IS GONE ═══
       Deleted here: the NFT 360° directional sprite system
       (_nftDirCache + getNftDirectional), drawSpriteCharacter and its
       SPRITE_DIR_MAP/SWING_ANIM_MS tuning, and drawNft360 — 512 lines that
       drew the player with ctx.drawImage() before the Pixi renderer existed.
       Every one of them was already ABSENT FROM THE SHIPPED BUNDLE: Rollup
       tree-shook them years ago because nothing calls them (the markers
       `isBackpedaling`, `SWING_ANIM_MS`, `0.88:1.06`, `topCol` and
       `ghost parallax` all return zero hits in dist/assets/index-*.js).
       Their live replacements are entityRenderer.js (the character) and
       entityRenderer.js:3957 (the NFT traits), both on Pixi.

       What the shake could NOT remove is the LOADER that fed them —
       wireSpriteSheets in game/spriteSheets.js — because a network fetch is
       a side effect a bundler must preserve. So the game went on downloading
       1.21 MB across 26 requests on every cold load to populate refs that no
       surviving code reads. That is the real cost this deletion pays back;
       see the tombstone in spriteSheets.js. Measured before and after with
       tools/qa/mp/mp-coldload.mjs, and the bundle shrank by 1.15 kB — proof
       that the JS was already gone and only the fetches were ever real. */
    /* The duplicate resize() block that used to live here has been
       deleted — it called ctx.setTransform(dpr, 0, 0, dpr) UNGUARDED.
       During Pixi's async init window, ctx is null (we deferred the
       getContext('2d') call so Pixi could grab WebGL), and the
       ResizeObserver this block registered would fire on the canvas
       parent's first layout — TypeError on null ctx, gameLoop's
       outer try/catch swallowed it silently, no rendering ever
       happened.  The earlier resize() at line ~2810 (guarded) plus
       its listeners cover the same job. */
    var isSolid = function isSolid(px, py) {
      var _S$map;
      var zone = ZONES[S.currentZone];
      var tx = Math.floor(px / TILE),
        ty = Math.floor(py / TILE);
      if (tx < 0 || tx >= zone.w || ty < 0 || ty >= zone.h) return true;
      /* ═══ v2.3.4098: TOWNSFOLK NEVER BLOCK YOU ═══
         The owner (2026-11-03): "I walked into Npc who walked into me and I
         got stuck."  From v2.3.1794 a townsperson was solid here: a 14 px
         radius about his feet, tested at each corner of your box, with a
         never-trap pass read at your box's CENTRE.  Once they walk
         (v2.3.4058), one who stopped 22 px off your feet (his bump,
         townsfolkDay.js) had a corner of yours inside his radius while your
         centre was outside it, so every step of yours, any way, was solid,
         and his own next step was a bump: both of you held for good.
         So no townsperson is solid, walking or standing: you pass through,
         and a walker pauses before he steps into you (townsfolkDay.js
         folkStepBumps).  This walk test reads no townsperson (townsfolk-walk.test
         holds it).  docs/specs/living-town.md, "Townsfolk never block you". */
      /* Tiled-map walkability grid (if loaded for this zone). When a
         grid is present it is AUTHORITATIVE: cells flagged false block,
         everything else is walkable. The legacy TILE_SOLID check is
         skipped because the procedural S.map still has old building
         tiles (3, etc.) underneath the new Tiled render. */
      var _wgrid = (S._tiledWalkable && S._tiledWalkable[S.currentZone]) || null;
      if (_wgrid && _wgrid.length) {
        /* The walkability grid uses its OWN resolution (set by the
           generator — currently 64x64 for the town).  Scale the
           player's world-pixel position into grid cells via the grid
           dimensions instead of relying on the zone tile size, so the
           generator can choose a finer grid without coordinating with
           this lookup.  zone.w/h * TILE is always the world-pixel
           extent of the zone. */
        var _gh = _wgrid.length;
        var _gw = (_wgrid[0] && _wgrid[0].length) || 0;
        if (_gw > 0) {
          var _mw = zone.w * TILE, _mh = zone.h * TILE;
          /* ═══ v2.3.2999: THE WHEEL'S WATER STOPS YOUR BOOTS ═══
             The Wheel's grid is the ground's own (wheelTrial.js lazyGrid,
             `atFeet`), so it is read where your boots are, playerGroundDy
             below the body's centre -- the same move the NPC test above and
             propFeetBlocked below make.  Read at the centre, a walk south
             took your boots ~45 px into the water and a walk north stopped you
             52 px short of the shore.  The never-trap rule below reads your
             boots too, so it keeps meaning "already standing in it". */
          var _gfd = _wgrid.atFeet ? playerGroundDy(S.currentZone, px, py) : 0;
          /* v2.3.3994: a rise's face, rim, vines or chest -- or the way a
             climb or a jump has through one (game/climbActions.js) */
          if (_gfd && S.currentZone === 'wheel') { var _rsd = riseSolidAt(S, px, py + _gfd, _gfd); if (_rsd !== null) return _rsd; }
          var _gx = Math.floor(px * _gw / _mw);
          var _gy = Math.floor((py + _gfd) * _gh / _mh);
          /* boots past the world's last row: the sea's edge, read as its last row */
          if (_gfd && _gy >= _gh) _gy = _gh - 1;
          if (_gy >= 0 && _gy < _gh && _gx >= 0 && _gx < _gw) {
            /* v2.3.3315: the Wheel's rows are bytes, 0 a wall (wheelTrial.js lazyGrid) */
            var _cv = _wgrid[_gy][_gx], _cellSolid = _cv === false || _cv === 0;
            /* ═══ v2.3.2075: NEVER TRAP SOMEONE ALREADY INSIDE ═══
               The same rule the NPC branch above states and for the same
               reason, applied to the grid: if the player is ALREADY standing
               in a blocked cell then every candidate step is solid too, there
               is no direction out, and they are stuck for good.
               That is not hypothetical here. The World View's town wall
               (v2.3.2075) is new geometry drawn over ground that was open
               yesterday, so a character who logged out against the old wall
               art can load in inside the new band -- and a returning player
               frozen on the spot is a far worse bug than the one the wall
               fixes. Written for every zone rather than for this one: any mask
               that ever tightens has the same failure.
               A player OUTSIDE the geometry is blocked normally, so this
               cannot be used to walk through a wall -- only out of one. */
            /* S.player directly (the NPC branch whose `_pp` this once
               avoided is gone, v2.3.4098) */
            var _me = S.player;
            if (_cellSolid && _me) {
              var _pgx = Math.floor(_me.x * _gw / _mw);
              var _pgy = Math.floor((_me.y + (_gfd ? playerGroundDy(S.currentZone, _me.x, _me.y) : 0)) * _gh / _mh);
              if (_gfd && _pgy >= _gh) _pgy = _gh - 1;
              if (_pgy >= 0 && _pgy < _gh && _pgx >= 0 && _pgx < _gw
                  && (_wgrid[_pgy][_pgx] === false || _wgrid[_pgy][_pgx] === 0)) return false;
            }
            return _cellSolid;
          }
        }
      }
      /* Image-mapped zones (themed/elemental zones) default to fully
         walkable when no explicit walkability grid exists.  Town has
         its own grid via the painted yellow footprints and is handled
         above; the elemental zones (frost / ember / mist / thunder /
         hollows / sky / tidal / meadow) have only the painted art and
         no per-cell collision data, so the player explores freely. */
      if (IMAGE_ZONE_MAPS[S.currentZone]) return false;
      var tile = (_S$map = S.map) === null || _S$map === void 0 || (_S$map = _S$map[ty]) === null || _S$map === void 0 ? void 0 : _S$map[tx];
      if (tile === 8 || tile === 9 || tile === 10 || tile === 12 || tile === 14 || tile === 15) return false; /* exit/dungeon/gate/plot/bed walkable */
      return TILE_SOLID.has(tile);
    };
    /* ═══ v2.3.2078: QA probe — ASK THE GAME WHERE THE WALLS ARE ═══
       Owner, on the world map: "Can't walk through pinkish lines", and "make
       sure the player doesn't spawn on the line or outside of it".  Nothing
       could check either from outside: the walk mask is a JSON file a test
       can read, but whether the CLIENT agrees with it is a different claim,
       and it is the one that decides whether a player walks through a wall.
       This is the game's own answer, at any point, in world coordinates.
       Attached once per mount (this is the game-loop SETUP effect, not the
       tick), so it costs one property write. */
    if (typeof window !== 'undefined') window.__btIsSolid = (px, py) => isSolid(px, py);
    /* ═══ v2.3.2748: A PROP STOPS YOUR FEET, NOT JUST YOUR WAIST ═══
       Owner: "really bad at detecting contact ... Jogging against a prop seems
       to be some of the most problematic."

       isSolid tests a box round S.player -- your body's CENTRE -- against the
       footprints stamped into the walk grid.  Your boots are ~52 px below it
       (playerGroundDy), so walking into a prop from BEHIND stopped your waist
       at its back edge with your feet 52 px further on: straight through a
       bench (34 px deep), out the front of it, and standing on the cobbles
       south of it while the bench was drawn over your chest.  That is
       screenshot two.

       So a step is also refused if it would put your FEET inside a
       footprint.  The waist test stays exactly as it was, and deliberately:
       a prop's cover against attacks reads the same point
       (worldProps.attackBlocked, and the worker's copy in server/src/props.js
       -- "an endpoint inside a box never counts"), so letting the body centre
       into a footprint from the SOUTH would open a hole in the cover of every
       rock a player hugs.  The price is the gap that was always there when
       you walk up to a building's FRONT: your waist still stops at its base.

       Only a step that goes DEEPER into a footprint is refused -- the rule
       _nodeBlock and _monBlock keep -- so a player a knockback or a spawn left
       standing in one can always walk back out. */
    var _boxDepth = function (x, y, b, h) {
      return Math.min(x + h - b.x0, b.x1 - (x - h), y + h - b.y0, b.y1 - (y - h));
    };
    var propFeetBlocked = function (curX, curY, px, py, h) {
      var bx = zoneBlockers(S.currentZone);
      if (!bx || !bx.length) return false;
      var fdy = playerGroundDy(S.currentZone, px, py);
      var fy = py + fdy, cfy = curY + fdy;
      /* ═══ v2.3.3017: IN THE AIR, THE LOW THINGS YOU WILL CLEAR ═══
         A fence, a barrel, a crate, a bush... (game/jump.js JUMP_OVER, the
         Wheel's objects carry their catalog id) does not stop your feet while
         you are high enough AND the way you are going takes them out of its
         footprint before you come down (overLow) -- so a jump clears it and
         never lands in it.  The way you are going is this frame's walk,
         P.vx/vy (px a 60 fps frame, set just before the walk tests). */
      var _air = S._jump && jumpAirborne(S, Date.now()) ? S._jump : null;
      var _airNow = 0, _avx = 0, _avy = 0;
      if (_air) {
        _airNow = Date.now();
        /* px a 60 fps frame -> px a ms, as THIS frame moves you: dtScale over
           the frame's real length (0.06 at any rate until the 3-frame cap; a
           slower frame than that covers less ground than the clock moved, and
           a crossing judged on the clock would come down inside the fence) */
        var _pxMs = (S._dtScale || 1) / (S._frameMs > 0 ? S._frameMs : 16.667);
        _avx = ((S.player && S.player.vx) || 0) * _pxMs;
        _avy = ((S.player && S.player.vy) || 0) * _pxMs;
      }
      /* v2.3.3499: ...and once a jump has started across one, it is passed
         for the rest of the jump, whatever this frame's speed, and a moment
         after it (game/jump.js jumpLatched / landedOver): the owner's "gets
         stuck on some props sometimes that it should be clearing". */
      var _landNow = (!_air && S._jumpOver) ? Date.now() : 0;
      for (var i = 0; i < bx.length; i++) {
        var b = bx[i];
        if (px + h <= b.x0 || px - h >= b.x1 || fy + h <= b.y0 || fy - h >= b.y1) continue;
        if (_air && (jumpLatched(_air, b) || (overLow(b, _air, _airNow, h, px, fy, _avx, _avy) && jumpLatch(_air, b)))) continue;
        var inNow = !(curX + h <= b.x0 || curX - h >= b.x1 || cfy + h <= b.y0 || cfy - h >= b.y1);
        /* v2.3.3499: only feet ALREADY in it walk on out -- never a step into
           a fence you have just cleared, on the ground */
        if (inNow && _landNow && landedOver(S, b, _landNow)) continue;
        if (!inNow) return true;
        if (_boxDepth(px, fy, b, h) > _boxDepth(curX, cfy, b, h)) return true;
      }
      return false;
    };
    if (typeof window !== 'undefined') window.__btPropFeetBlocked = (cx, cy, px, py) => propFeetBlocked(cx, cy, px, py, 10);
    /* v2.3.3806: where a fetching pet may not step (game/petFetch.js): the
       walk's own walls (isSolid: the zone's edge, the walk grid; townsfolk
       none since v2.3.4098),
       the Wheel's water, and an object's footprint (a building, a rock, a
       tree, a bush), read at one point, the pet's feet: it is small.  It goes
       round these; it never sets off across the water (_petWaterAt). */
    var _petWaterAt = function (x, y) { return S.currentZone === 'wheel' && wheelWaterAt(x, y) === true; };
    var _petBlockWhy = null;   /* QA: which rule stopped the last point */
    var _petBlockedAt = function (x, y) {
      /* isSolid reads a feet grid playerGroundDy below a BODY's middle; the
         pet's y is already its feet */
      var _wg = S._tiledWalkable && S._tiledWalkable[S.currentZone];
      if (isSolid(x, (_wg && _wg.atFeet) ? y - playerGroundDy(S.currentZone, x, y) : y)) return (_petBlockWhy = 'solid'), true;
      if (S.currentZone === 'wheel' && wheelWaterAt(x, y) === true) return (_petBlockWhy = 'water'), true;
      var bx = zoneBlockers(S.currentZone);
      for (var i = 0; bx && i < bx.length; i++) {
        var b = bx[i];
        if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return (_petBlockWhy = 'object ' + (b.id || b.kind || i)), true;
      }
      return false;
    };
    /* v2.3.3806: where a fetching pet may not run, for mp-petfetch */
    if (typeof window !== 'undefined') window.__btPetBlockedAt = (x, y) => (_petBlockedAt(x, y) ? _petBlockWhy || true : false);
    /* v2.3.3806: the fetch's state for mp-petfetch (read only) */
    if (typeof window !== 'undefined') window.__btPetFetch = () => {
      var F = S._petFetch;
      return { phase: F ? F.phase : null, lootId: F ? F.lootId : null, runs: F ? F.runs : 0, got: F ? F.got : 0, credited: F && F.credited ? F.credited.slice() : [], closest: F && F.closest < 1e9 ? F.closest : null, goSteps: F ? F.goSteps || 0 : 0, pace: F ? F.pace || 0 : 0, skip: F ? Array.from(F.skip.keys()) : [], why: F ? F.why : null, on: !!(S._serverCaps && S._serverCaps.petfetch && S._serverCaps.petLoot), dt: S._dtScale || 1,
        x: S._petX, y: S._petY, px: S.player ? S.player.x : null, py: S.player ? S.player.y : null };
    };
    /* v2.3.4400: the steady step (game/frameClock.js); none with `?dtsmooth=0` */
    var _frameClock = null;
    try { if (frameSmoothOn(pageAddress())) _frameClock = makeFrameClock(undefined, _stepCapMs); } catch (e) { _frameClock = null; }   /* v2.3.5233: its cap the lane's */
    /* ═══ v2.3.4400: A STEADY RATE ON A FAST SCREEN (game/framePacer.js) ═══
       The owner's iPhone, Safari offering it the screen's own 120 a second,
       twenty-four minutes in: "Still performance issues", "fps ~51  frame
       avg 19.6 p95 26.0 max 32.0" -- frames on the glass for two refreshes,
       then three, then four.  On a screen faster than about 70 a second the
       game draws on a whole number of refreshes it can keep to; every other
       screen is every refresh, as ever.  `?pace=0`: the old way. */
    var _framePacer = null, _paceEvery = 1;
    try { if (framePaceOn(pageAddress())) _framePacer = makeFramePacer(); } catch (e) { _framePacer = null; }   /* v2.3.5342: the address from the page's one reader */
    /* the frame meter's line and QA (mp-steadypace): the screen's rate, and every how many refreshes a frame is drawn */
    if (typeof window !== 'undefined') window.__btPace = function () { return _framePacer ? _framePacer.read() : null; };
    /* v2.3.4400: a monster's look that loads as you walk is unpacked a few ms a frame (zoneTextures.js): this frame's
       length while the world is in play; 0 behind any loading screen, where art loads flat out as ever */
    try {
      setStripPlay(function () {
        if (!S.__introLiftedAt || S._zoneLoading || S._netHold || S._townArtHold || S._farmArtHold || S._wheelDungeonOpening) return 0;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return 0;
        return S._frameMs > 0 ? S._frameMs : 16.667;
      });
    } catch (e) { /* unpacked at once, as before */ }
    /* ═══ v2.3.5340: THE FRAME AS NAMED STEPS (game/frameSteps.js; grand plan 5.4, card M PR 1) ═══
       The loop below is a list of steps: `legacy` (everything before the six
       calls at its end), then each of the six.  Each counts its time and its
       throws; the catch asks which step was open, and a step's first throw a
       page load goes to the crash ring as 'frame-step' (quiet: it rides with
       the next real upload, never sends alone).  Nothing moves: a throw still
       ends the frame as before.  The probe: window.__btSteps().  `?framesteps=0`:
       no marks, no ring entry, the loop as it was.  A line added inside
       legacy turns tools/guards/frame-steps.test.mjs red (its census only falls).
       v2.3.5341 (card M PR 2): each single call inside legacy is a step too
       (tap, sound, ride, zone, farm, townsfolk, monsters, weaponFeel, loot,
       peers), marked `to(a, b)` on its own line: nothing moved. */
    var _steps = sw('framesteps') ? null : makeFrameSteps({ report: function (name, msg) { recordCrash('frame-step', name + ': ' + msg); } });
    if (typeof window !== 'undefined') window.__btSteps = function () { return _steps ? _steps.read() : { on: false }; };
    var _gameLoop = function gameLoop(_rafT) {
      frameRef.current = requestAnimationFrame(_gameLoop);
      /* v2.3.4470: reads that wait for the graphics chip, before anything of this frame is sent to it (framePacer.js) */
      runBeforeDraw();
      /* not this refresh (nothing counted, moved or drawn); never judged behind a loading screen */
      if (_framePacer && !_framePacer.take(typeof _rafT === 'number' ? _rafT : performance.now(), !S._zoneLoading && !!S.__introLiftedAt)) return;
      /* this refresh is one the world is drawn in: whoever reads the canvas asks for one (framePacer.js whenDrawn) */
      noteDrawn(_rafT);
      try {
        if (_steps) _steps.begin(0);   /* v2.3.5340: legacy, the body before the six calls */
        if (!S._frameCount) S._frameCount = 0;
        S._frameCount++;
        /* the rate changed: the steady step's mean is of the old rate's frames, so it starts again */
        if (_framePacer) { var _pe = _framePacer.read().every; if (_pe !== _paceEvery) { _paceEvery = _pe; if (_frameClock) _frameClock.reset(); } }

        /* ── Slow-frame diagnostic ── flags any frame whose delta from
           the previous one exceeds the 60-fps budget by a meaningful
           margin (>20 ms ≈ <50 fps).  Logged with surrounding state so
           dips can be correlated with monster count, damage-number
           churn, open minigames, etc.  Throttled to one log per 500 ms
           and to the worst frame seen in that window so the console
           isn't spammed during a sustained dip.  Toggle off at runtime
           with `window.__btPerf = false`. */
        var _perfNow = performance.now();
        if (!S._perf) S._perf = { prevT: _perfNow, slowLastT: 0, worstMs: 0, worstFps: 60, slowFrameCount: 0, totalSlow: 0 };
        var _perfDelta = _perfNow - S._perf.prevT;
        S._perf.prevT = _perfNow;
        /* ═══ v2.3.1769: MOVEMENT IS PER SECOND, NOT PER FRAME ═══
           Owner, on desktop: "the player movement speed was way higher."
           It was — and not because it was desktop, but because it was a faster
           SCREEN.  Every step below was `P.x += dx * finalSpd` with no time
           term, so speed was literally proportional to refresh rate: a 144Hz
           monitor moved you 2.4x faster than the 60Hz these numbers were tuned
           on.  The same bug runs the other way on the primary platform — an
           iPhone dipping to 30fps moved you at HALF speed, which is part of
           what a frame dip has always felt like here.
           dtScale is the missing term, normalised so 60fps === 1 and every
           existing tuning number keeps exactly the meaning it has today.
           CLAMPED AT BOTH ENDS.  The ceiling (3 frames, 50ms) is what stops a
           tab-return or a GC stall from teleporting the player through a wall —
           collision is tested per step, so an unbounded step tunnels — and it
           keeps the step inside the worker's move cap.  The floor stops a zero
           or negative delta (first frame, clock skew) from freezing movement. */
        /* ═══ v2.3.4400: A STEADY STEP ON A STEADY SCREEN (game/frameClock.js) ═══
           The owner's iPhone, on the skateboard: "it was saying 60fps but the
           screen looked gritty like it was 30fps or worse".  The step was this
           frame's own measured length, which wobbles a few ms round the
           screen's steady 16.7 (its meter: "avg 16.7 p95 19.0 max 24.0"), so
           you moved a third too far on one frame and a third too little on the
           next.  It is now the mean of the last ten frames' lengths; a frame
           past the 3-frame cap is a break and is taken as it is, as before.
           `?dtsmooth=0`: the old way. */
        var _stepMs = _frameClock ? _frameClock.step(_perfDelta) : _perfDelta;
        S._dtScale = Math.max(0.2, Math.min((_frameClock ? _stepCapMs() : 50) * 3 / 50, (_stepMs || 16.667) / 16.667));   /* v2.3.5233: the lane's cap (3 at 60, 6 at 30: card O PR 13); `?dtsmooth=0` the old way, 3 */
        /* v2.3.3017: and how long the frame really was -- past the 3-frame cap a
           step covers less ground than the clock moved, and a jump's crossing
           rule must count what it covers (propFeetBlocked).
           v2.3.4400: up to the cap, the length the step was made from (the
           mean), so a step is still 0.06 px a ms of it; past it, the frame's
           own, as before. */
        S._frameMs = _stepMs > 0 ? _stepMs : 16.667;
        /* QA (mp-steadystep): the frame's measured length and the one moved by */
        if (typeof window !== 'undefined' && window.__btStepLog) window.__btStepLog.push(_perfDelta, _stepMs, S.player ? S.player.x : 0, S.player ? S.player.y : 0, S.camera ? S.camera.x : 0, S.camera ? S.camera.y : 0);
        if (_perfDelta > 20) {
          S._perf.totalSlow++;
          if (_perfDelta > S._perf.worstMs) {
            S._perf.worstMs = _perfDelta;
            S._perf.worstFps = Math.round(1000 / _perfDelta);
          }
          S._perf.slowFrameCount++;
        }
        if (window.__btPerf !== false && _perfNow - S._perf.slowLastT > 500 && S._perf.worstMs > 0) {
           
          console.warn('[bt-perf]', {
            frameMs: +S._perf.worstMs.toFixed(1),
            instFps: S._perf.worstFps,
            slowFramesIn500ms: S._perf.slowFrameCount,
            totalSlowFrames: S._perf.totalSlow,
            zone: S.currentZone,
            monsters: (S.monsters && S.monsters.length) || 0,
            others: (S.others && S.others.length) || 0,
            projectiles: (S.projectiles && S.projectiles.length) || 0,
            dmgNumbers: (S.dmgNumbers && S.dmgNumbers.length) || 0,
            campfires: (S.campfires && S.campfires.length) || 0,
            miningOpen: !!stateRef.current._miningOpen,
            renderer: window.__pixiActive ? 'pixi' : 'none',
          });
           
          S._perf.worstMs = 0;
          S._perf.slowFrameCount = 0;
          S._perf.slowLastT = _perfNow;
        }
        var _S$map$Math$floor$Mat, _S$map2, _S$rpg5, _ZONES$S$currentZone3, _S$rpg7, _S$rpg8, _S$rpg11, _S$_atkEnergy, _ZONES$S$currentZone8, _S$rpg17, _S$rpg19, _S$rpg20, _S$rpg21, _S$rpg24, _ZONES$S$currentZone12;
        /* Ensure canvas has dimensions */
        if (false) { /* canvas size check removed — PixiJS handles resize */
          resize();
          return;
        }

        /* Hit stop + kill slowmo disabled — felt like lag */
        S._hitStop = null;
        S._killSlowmo = null;
        if (false) {
          return;
        }
        /* v2.3.1090: enlarge the logical viewport by WORLD_ZOOM so camera
           centring/clamping matches the zoomed-out render (renderFrame.js
           scales the world by 1/WORLD_ZOOM). Both must use the same W/H or
           the player drifts off-centre. */
        /* v2.3.1768b: capped by worldViewport(), so a bigger desktop box shows
           the SAME world scaled up rather than more of it.  Below the cap this
           returns exactly what these two lines used to compute. */
        /* v2.3.2247: pass the zone so the viewport never exceeds the map
           (owner: "don't zoom out larger than the screen area would show").
           renderFrame passes the SAME id -- the two must agree or the player
           drifts off-centre, the failure v2.3.1768b centralised this to stop. */
        var _wv = worldViewport(canvas, S.currentZone);
        var W = _wv.W;
        var H = _wv.H;
        /* v2.3.1095: publish the logical world-viewport size so the projectile
           sim can tell when an arrow nears the visible screen edge (camera.x/y
           is the viewport's top-left in world coords). */
        S._viewW = W;
        S._viewH = H;
        var P = S.player;
        var K = S.keys;
        /* v2.3.3145: a press that waited to see whether it was a tap and is
           still held past its window is the attack now -- before the sprint,
           the walk, the fight and the drawing read S.autoAttack this frame
           (game/tapJump.js settleTapPress) */
        if (_steps) _steps.to(0, 1); settleTapPress(S, Date.now()); if (_steps) _steps.to(1, 0);   /* v2.3.5341: the step `tap` (game/frameSteps.js) */

        /* ═══ Defensive death-flow catch ═══
           The "rich" death handlers (server monster_attack ~2272, local
           monster damage ~6659) set S._dying, broadcast, scatter
           inventory, and schedule the 3.5 s respawn.  But other damage
           paths — drowning (~5012), PvP attack_confirmed (~2632),
           player_attack (~2710), and anything else that just decrements
           S.rpg.hp — never trigger a respawn, so the player dies, the
           renderer's defensive _deathStart fallback plays the animation,
           and then... nothing.  No teleport.  This block is the
           catch-all: if HP reaches 0 from ANY source without S._dying
           being set, run the essentials of the canonical handler so
           respawn always fires.
           In MP the server is the canonical death authority -- it
           emits player_died as soon as ps.hp hits 0, and the rich
           handler in the WS switch runs the death animation +
           respawn.  We MUST NOT fire this catch-all in MP because
           the server's player_state may overwrite local hp to 0
           one tick before player_died lands, and this block would
           then race the canonical handler -- ending up with two
           respawn timers (3.5s here vs. server's player_respawned)
           and a clobbered post-respawn hp via _defRpg.hp = maxHp. */
        /* v2.3.4363: asked of game/phoneDeath.js catchAllDies, which also
           waits for the worker's first player_state (S._rpgFromServer): a
           fresh page warmed from a cache holding hp 0 ran this on its first
           frame, and the worker's real death was then skipped as "already
           dying" (the 2026-11-03 sweep, V2 U1-2) */
        if (catchAllDies(S)) {
          dyingTo(S, 'die', S._deathStart || Date.now());   /* v2.3.5534: the life's page door (a start already seeded kept) */
          if (!S.rpg._compStats) S.rpg._compStats = createDefaultCompStats();
          S.rpg._compStats.deaths++;
          /* Stop momentum so the corpse doesn't drift during the
             death-anim hold. */
          P.vx = 0; P.vy = 0;
          S._slideVx = 0; S._slideVy = 0;
          /* Tell the server we're dead (move builder reads hp<=0 as
             dead) and broadcast the death so remotes render us prone. */
          if (S.channel) {
            try { act('move', { x: P.x, y: P.y, z: S.currentZone, vx: 0, vy: 0 }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
            try { act('player_died_to_monster', { id: S.myId, x: P.x, y: P.y }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
          }
          /* v2.3.4363: no gold taken.  It was 10% off the gold SHOWN (and
             cached); the worker never takes it, and a v2 delta never re-sends
             unchanged coins, so the low number stayed until the next change. */
          /* Popup (skip if a rich handler already pushed one this tick). */
          pushDmgPopup(S, P.x, P.y - 50, 'YOU DIED', '#D95C54');
          S.screenShake = Math.max(S.screenShake || 0, 10);
          S._deathFlash = Date.now();
          try { BT_AUDIO.playerDeath ? BT_AUDIO.playerDeath() : BT_AUDIO.beep(80, 0.3, 0.4, 'sawtooth'); } catch (e) {}
          /* Deferred restore + teleport.  Captures S.rpg by reference
             (it's the same object across ticks) so mutations apply to
             the current state object even if React reassigns the ref. */
          var _defRpg = S.rpg;
          setTimeout(function () {
            /* v2.3.4363: the worker's own stand-up (or the watchdog) may have
               come first: one stand-up, never two */
            if (!S._dying) return;
            refillPools(_defRpg);
            /* in-flight shots and the old zone's leftovers, which the one
               stand-up below does not clear */
            S.groundLoot = []; if (window._pixiRenderer && window._pixiRenderer.flushAllLoot) window._pixiRenderer.flushAllLoot();
            S.hitParticles = [];
            S.arrows = [];
            S.slimeProjectiles = []; /* v2.3.1181: slime orbs kept flying across zone loads (absolute coords, no zone check) and could hit the player in the new zone */ S.snowballBursts = []; /* v2.3.2217: and an undrained burst would pop in the new zone at old coords */ S.arrowBlasts = []; /* v2.3.2279: same, for the bow blast */
            S._ambientParticles = [];
            P.vx = 0; P.vy = 0;
            /* v2.3.4363: the ONE stand-up (game/respawn.js).  This copy skipped
               freeing the zone's art, the npc list, the dungeon flags, the
               lock, the trip to the Wheel's BroTown, the cue and the chat
               line, and landed on the old plaza.  It sends the move, the
               player_respawned and saves bt_rpg itself. */
            applyLocalRespawn(S, 'town');
            setRpgState(_objectSpread({}, _defRpg));
          }, 3500);
        }

        /* Re-initialize NPCs when entering town (they get nulled on zone transitions) */
        /* Both spawn sites must agree, or the NPC survives the first town
           visit and vanishes on re-entry (zone transitions null S.npcs). */
        if (!S.npcs && S.currentZone === 'town') {
          S.npcs = _spawnTownNpcs();
        } else if (!S.npcs && isWheelTrialZone(S.currentZone)) {
          /* v2.3.2975: Mayor Bro in the Wheel's Brotown (null until the
             worker has said where; tried again next frame) */
          S.npcs = _spawnWheelNpcs(S);
        }
        /* Active weapon — available to all render/combat sections */
        var activeWpn = S.rpg ? getActiveWeapon(S.rpg) : {
          type: 'greatsword',
          tier: 'common',
          tierMult: 1,
          element1: null,
          element2: null,
          isVolatile: false,
          name: 'Fists'
        };
        /* Live map reference — re-read each frame so zone transitions work */
        var map = S.map;

        /* Check if player is stunned. Two flavors:
           - _realStunned: true gameplay stun (hexer, brute stagger, etc.).
             Used for the stun-indicator UI (dark overlay + stars + STUNNED
             text) so the indicator only shows for actual stuns.
           - playerStunned: folds in the 250 ms hit-react lockout so input
             (joystick + keyboard + auto-attack) is suppressed during the
             hit-reaction sprite without triggering the stun visual. */
        var _hitLockActive = S.lastDamageTaken && (Date.now() - S.lastDamageTaken) < 250;
        var _realStunned = S._playerStunUntil && Date.now() < S._playerStunUntil;
        /* ═══ v2.3.1822: STUCK-DEAD WATCHDOG ═══
           Owner: "I died while I was on another tab and my character just got
           stuck there.  I had to wait for a monster to attack me again and
           die again while it was my active screen to respawn in town."

           `S._dying` is cleared by exactly one thing — a `player_respawned`
           from the worker — so any reason that message does not arrive is a
           permanent freeze rather than a hiccup.  The real cause is fixed at
           source (the worker now records an undelivered respawn and replays
           it on rejoin, v2.3.1822 index.js/join.js), but that fix only helps
           against a NEW worker and only when a rejoin actually happens.  This
           is the client's own floor: the worker's respawn timer is 5s, so
           being dead for 20s with the worker reporting us alive means the
           message was lost, not late.  Stand up in town, which is where the
           worker put us.

           Deliberately requires hp > 0 from the wire: while we are really
           dead the worker holds hp at 0 and echoes it, so this cannot fire
           during an honest death, however long the respawn takes. */
        if (S._dying && S._deathStart && (Date.now() - S._deathStart) > 20000
            && S.rpg && S.rpg.hp > 0) {
          try { applyLocalRespawn(S, 'town'); } catch (e) { dyingTo(S, 'respawn'); }   /* v2.3.5534: the life's page door */
        }
        /* Dead during the death-animation hold (HP=0 or _dying set by
           a death handler).  Suppresses joystick + keyboard + dodge so
           the corpse stays put until the respawn setTimeout fires. */
        var _playerDead = !!S._dying || !!(S.rpg && S.rpg.hp <= 0);
        var playerStunned = _realStunned || _hitLockActive;
        /* Loot pickup freeze — locks movement + faces camera for 0.5s on pickup */
        var _playerLootFrozen = S._lootFreezeUntil && Date.now() < S._lootFreezeUntil;

        /* Movement — analog joystick + keyboard fallback */
        /* Dodge roll — cancelled mid-roll if the player just died. */
        if (S._dodgeRoll && !_playerDead) {
          var rollAge = Date.now() - S._dodgeRoll.startTime;
          /* v2.3.232 (Phase 2): Endurance lengthens the dodge i-frame
             window with diminishing returns.  Base 250ms, +1ms per
             Endurance up to 500ms.  Damage sites read truthiness of
             _dodgeRoll for invuln, so this directly stretches the
             invuln window in sync with the movement window. */
          /* v2.3.1314: + Reflexes (Stamina-grid T2) on top of the
             Endurance stretch — the roll window IS the i-frame, so
             this directly buys survival frames.
             v2.3.1343 (kid-simple reprice): +2ms/pt, cap +200ms. */
          /* v2.3.2916: the formula moved to game/dodge.js dodgeWindowMs so the
             player_dodge broadcast can send the same number -- a watcher used
             to play every roll over a flat 300 ms. */
          var _dodgeMs = dodgeWindowMs(S.rpg);
          /* v2.3.1534: publish the window the roll ACTUALLY got so the dodge
             sprite plays its 9 frames across exactly it (entityRenderer).
             Written here rather than at the three _dodgeRoll creation sites
             in game/dodge.js so the elastic formula stays in one place. */
          S._dodgeRoll.durMs = _dodgeMs;
          if (rollAge < _dodgeMs) {
            /* v2.3.1769: same frame-rate term as the walk step — a dodge is
               the player moving.  On a 144Hz screen it covered 2.4x the ground
               while its invulnerability window, which is timed in ms, did not
               stretch with it: the roll out-ran its own i-frames. */
            var _dodgeStep = 6 * (S._dtScale || 1);
            S.player.x += Math.cos(S._dodgeRoll.angle) * _dodgeStep;
            S.player.y += Math.sin(S._dodgeRoll.angle) * _dodgeStep;
          } else S._dodgeRoll = null;
        } else if (S._dodgeRoll && _playerDead) {
          S._dodgeRoll = null;
        }
        /* ═══ v2.3.2252: THE SHIELD BASH CLOSES THE DISTANCE ═══
           Owner: "Make yourself always dash to the enemy and make contact
           whenever you use shield bash."  Stamped by game/abilities.castAbility
           with the monster it named to the worker; driven here so it obeys the
           same per-frame integration everything else does.

           NOT a position jump, deliberately: the worker's anti-teleport check
           rejects a step over ~80px, and a correction mid-bash would put the
           player back where they started and guarantee the miss this exists to
           fix.  Speed is a multiple of a walk, so a long close takes longer --
           it never outruns what the movement validator will accept.

           It stops at the monster's EDGE (contact range), not on its centre:
           a shove delivered from inside the body reads as standing in it, and
           the collision push-out would fight this loop for the frames it ran.
           Ends on arrival, on the window expiring, or if the target dies -- the
           window is the backstop for a target that keeps running. */
        /* ═══ v2.3.2260: ARRIVAL ENDS IT, AND ARRIVAL IS WHEN IT STRIKES ═══
           Owner (of the sword lunge): "I want the character to zoom to the
           enemy AND make a swing at it (all in one motion)."

           Two changes here, and the numbers now come from game/abilities.js
           rather than being literals at this end (see the note on
           DASH_STEP_PX): the step is roughly doubled so the close reads as a
           zoom, and the window stops being what ends the move -- arrival does.
           Measured before: a lunge at 220px closed only to 103px because the
           260ms clock ran out first, and a lock is acquired out to ~220.

           `_endDash` is where the deferred strike goes off.  It fires on
           ARRIVAL and on the window expiring (a target that outran you still
           gets swung at, or the press would cost stamina for nothing), but NOT
           when the target died or the player did -- there is nothing to hit,
           and the worker would refuse it anyway. */
        /* v2.3.2824: the whirlwind's windup -- say where you are just before
           it ends (the worker strikes from ITS copy of your position, and
           moves are batched), then play the strike (abilities.js). */
        if (S._whirlWindup) {
          try {
            tickWhirlWindup(S, Date.now(), function () {
              if (S.channel) act('move', { x: S.player.x, y: S.player.y, z: S.currentZone, vx: S.player.vx || 0, vy: S.player.vy || 0 });   /* v2.3.5192: through the action door (actions.js) */
            });
          } catch (e) { S._whirlWindup = null; }
        }
        if (S._bashDash && !_playerDead) {
          var _bd = S._bashDash;
          /* ═══ v2.3.2261: THE DASH RE-BINDS ITS TARGET, LIKE THE LOCK DOES ═══
             Owner: "Melee still doesn't register a hit when you use sword
             dashing a monster."  In a clean harness run against a worker-driven
             monster the lunge lands (mp-dashhit: 55 -> 43 hp, closing 200 ->
             69px), so the mechanism is sound and the difference is the traffic:
             spoke-zone monsters arrive over the wire, and a snapshot that
             REPLACES the array hands back objects with the same ids and new
             identities.  _bd.ref then points at an ORPHAN -- an object nothing
             updates any more, so it reads permanently alive at a FROZEN
             position.  The dash closes on where the monster used to be, and the
             strike goes out from there; the worker range-checks from the
             player's real position and the hit misses, with a full animation
             and a spent bar to say it should not have.
             Exactly the class of bug the ghost lock was (targeting.js
             lockRefPresent, same version).  Same answer: match by id and
             re-point at the live object, every frame, so the dash chases the
             monster rather than its shadow. */
          if (_bd.targetId != null && (S.monsters || []).indexOf(_bd.ref) < 0) {
            var _list = S.monsters || [];
            for (var _bi = 0; _bi < _list.length; _bi++) {
              var _cand = _list[_bi];
              /* String() on both sides: ids are numbers from local spawns and
                 strings over the wire (see lockRefPresent). */
              if (_cand && _cand.id != null && String(_cand.id) === String(_bd.targetId)) { _bd.ref = _cand; break; }
            }
          }
          /* v2.3.3262: a lunge at a PLAYER re-binds the same way, by their id
             in S.others (a roster REPLACES that map -- wsClient -- and leaves
             the old object frozen where it was).  A player who died or left
             the zone is no longer there to reach: the dash ends without the
             swing, as it does for a monster that died.  (v2.3.3264: a bash at
             a player too, named by `pid` the same way.) */
          if (_bd.pid != null) {
            var _bpo = S.others ? S.others[_bd.pid] : null;
            _bd.ref = (_bpo && !_bpo._isDead && (_bpo.zone || _bpo.z || 'town') === S.currentZone) ? _bpo : null;
          }
          var _bt = _bd.ref;
          var _btLive = _bt && _bt.alive !== false && !(typeof _bt.curHp === 'number' && _bt.curHp <= 0);
          var _endDash = function (strike) {
            S._bashDash = null;
            if (strike && S._dashStrike) {
              var _ds = S._dashStrike;
              S._dashStrike = null;
              /* ═══ v2.3.2263: SAY WHERE YOU LANDED, THEN SWING ═══
                 The broadcast gate above now streams the dash, but this is the
                 ARRIVAL frame: it runs before that gate does, and the strike
                 goes out inside it.  Without this line the worker's newest
                 position is one frame -- and one 26px step -- behind the swing
                 it is about to range-check, on a move whose whole point is that
                 the worker must believe you closed.  Same packet, same
                 validator, nothing new trusted; wsClient's `ability`
                 passthrough flushes it ahead of the cast (v2.3.1765) and
                 WebSocket ordering does the rest. */
              try {
                if (S.channel) act('move', { x: S.player.x, y: S.player.y, z: S.currentZone, vx: 0, vy: 0 });   /* v2.3.5192: through the action door (actions.js) */
              } catch (e) {}
              try { applyAbilityStrike(S, _ds.kind, _ds.targetId, _ds.pid != null ? { pid: _ds.pid } : undefined /* v2.3.3262: a lunge at a player names them */); } catch (e) { /* a failed strike must not stop the frame */ }
            } else if (!strike) {
              S._dashStrike = null;
            }
          };
          if (!_btLive) {
            _endDash(false);
          } else if (Date.now() > _bd.until) {
            _endDash(true);
          } else if ((_bd.travelled || 0) >= (_bd.maxTravel || DASH_MAX_REACH_PX)) {
            /* ═══ v2.3.2263: THE LUNGE IS BOUNDED IN DISTANCE, NOT ONLY TIME ═══
               The window is derived from the gap now (abilities.dashWindowMs)
               so a lunge across the screen can finish, which is the whole point
               -- but a clock long enough for 900px is also long enough for
               ~1350px at full speed, and a tap lock retained while walking away
               would turn a 2.5s-cooldown swing into free travel across half a
               zone.  So the travel is capped where the reach says it is, and
               running out of it ends the move exactly as the clock does: it
               still SWINGS, from where it got to, and the worker decides
               whether that connects. */
            _endDash(true);
          } else {
            var _btx = (typeof _bt.renderX === 'number' ? _bt.renderX : _bt.x);
            var _bty = (typeof _bt.renderY === 'number' ? _bt.renderY : _bt.y);
            var _bdx = _btx - S.player.x, _bdy = _bty - S.player.y;
            var _bdist = Math.sqrt(_bdx * _bdx + _bdy * _bdy) || 1;
            /* v2.3.2463: the tumble points along the travel, and the travel
               re-aims every frame (the dash chases a target that moves), so
               the angle is refreshed here rather than only stamped at cast. */
            var _bang = Math.atan2(_bdy, _bdx);
            if (isFinite(_bang)) _bd.angle = _bang;
            /* v2.3.2790: on Wind Dunes' north edge the dash stops at the
               contact range of a body drawn at depthK and zooms at the same
               share of its speed -- the swing it ends in now reaches depthK
               too (monsterCombat _mRm), so a full-size stop would park you
               outside it. */
            var _bstop = DASH_STOP_PX;
            if (_bdist <= _bstop) {
              _endDash(true);
            } else {
              var _bstep = Math.min(_bdist - _bstop,
                Math.min(DASH_MAX_STEP_PX, DASH_STEP_PX * (S._dtScale || 1)));
              _bd.travelled = (_bd.travelled || 0) + _bstep;
              var _bnx = S.player.x + (_bdx / _bdist) * _bstep;
              var _bny = S.player.y + (_bdy / _bdist) * _bstep;
              /* Honour the same collision the walk does -- a bash must not
                 post the player through a cliff to reach something. */
              var _bhs = 12;
              var _moved = false;
              if (!isSolid(_bnx - _bhs, S.player.y - _bhs) && !isSolid(_bnx + _bhs, S.player.y + _bhs)
                && !propFeetBlocked(S.player.x, S.player.y, _bnx, S.player.y, _bhs)) { S.player.x = _bnx; _moved = true; }   /* v2.3.2748: + the feet */
              if (!isSolid(S.player.x - _bhs, _bny - _bhs) && !isSolid(S.player.x + _bhs, _bny + _bhs)
                && !propFeetBlocked(S.player.x, S.player.y, S.player.x, _bny, _bhs)) { S.player.y = _bny; _moved = true; }
              /* Blocked on BOTH axes: a wall is between you and the target and
                 no amount of window will get you there.  Strike from here
                 rather than grinding against the geometry for the rest of the
                 backstop -- the worker range-checks anyway, so an out-of-reach
                 lunge simply whiffs, which is the honest outcome. */
              if (!_moved) _endDash(true);
            }
          }
        } else if (S._bashDash && _playerDead) {
          S._bashDash = null;
          S._dashStrike = null;
        }
        /* v2.3.6541: the step `input` (game/frameSteps.js): the stick and the keys read, the idle clock, the name tag's facing, moved whole to game/stickZones.js stickFrame (card CT PR 2; sitting 58: its idle clock its own, the walk read only through _in) */
        if (_steps) _steps.to(0, 2); var _in = stickFrame(S, K, _realStunned || _playerDead || _playerLootFrozen, _playerLootFrozen); var _lw = twoButtonsLive() ? discFrame(S, Date.now(), _playerDead, S.rpg && S.rpg.activeSlot, S.rpg ? (S.rpg.activeSlot === 'staff' ? mcStaffRangeMult : mcBowRangeMult)(S.rpg) : 1, S._viewW, S._viewH) : null; if (_lw !== null) S.autoAttack = _lw; if (twoButtonsLive()) thumbFrame(S, Date.now(), _playerDead); if (_steps) _steps.to(2, 0);   /* v2.3.6549: + the right thumb's phase (game/thumbGlue.js: the reach, the threat; card CT part 16) */   /* v2.3.6542: + the two buttons' sight and latch (game/latch.js latchFrame: the held attack is the latch's; card CT PR 3); v2.3.6556: + the view's size, a monster in view first (card CT part 23) */
        var dx = _in.dx, dy = _in.dy;

        /* ═══ v2.3.3003: SWIMMING IN THE WHEEL ═══
           Owner: "add swimming and just use the characters head poking out
           of the water plus code effects to make it look like swimming and
           change the movement behavior".  Before the walk, so this frame's
           step is taken at this frame's answer (game/wheelSwim.js).  Going in
           drops the shield and ends an attack in flight, as raising the
           shield does (shieldToggle.raiseShieldToggle): only your head is out
           of the water.  The sounds are recordings already in the game. */
        /* ═══ v2.3.3017: THE JUMP, BEFORE THE WATER ═══
           Its time up (or cut short by a death or a zone change), you touch
           down here (game/jumpActions.js); in the air the water is not looked
           at at all -- you fly over a stream rather than splash into it and
           out again -- so a landing IN the water is decided below on the
           same frame, with the water's own splash. */
        var _jNow = Date.now();
        var _jLanded = tickJump(S, _jNow, _playerDead);
        if (_steps) _steps.to(0, 3); tickWaterAmbience(S, _jNow);   /* v2.3.5341: the step `sound`, to tickDanceMusic; v2.3.3343: the river heard on its banks (game/waterAmbience.js) */
        tickTownAmbience(S, _jNow);   /* v2.3.3434: the Blacksmith's anvil near the forge (game/townAmbience.js) */
        tickAmbientBeds(S, _jNow);   /* v2.3.3462: the sea from its shore, BroTown's crowd, a fire's crackle (game/ambientBeds.js) */
        tickRideSound(S, _jNow);   /* v2.3.3791: your skateboard's wheels while you ride (game/rideSound.js) */
        tickHeartbeat(S, _jNow);   /* v2.3.3462: under a quarter of your health (game/ownSounds.js) */
        tickDanceMusic(S); if (_steps) _steps.to(3, 0);   /* v2.3.3462: your dance takes the music deck (game/moveSounds.js) */
        var _inAir = !!S._jump;
        var _swEv = _inAir ? null : updateWheelSwim(S, Date.now(), isWheelTrialZone(S.currentZone),
          playerGroundDy(S.currentZone, P.x, P.y));
        if (_swEv === 'in' || _swEv === 'landed') {
          dropShield(S, 'swim');
          S.autoAttack = false;
          S._atkPending = false;   /* v2.3.3145: nor one still waiting on its tap */
          S.isSwinging = false;
          S._swingSfxPending = false;
          S._aiming = false;
          S._bowShotAt = 0;
          if (_swEv === 'in') { try { if (BT_AUDIO.swimSplash) BT_AUDIO.swimSplash('in'); } catch (e) { /* audio is best-effort */ } }
        } else if (_swEv === 'out') {
          try { if (BT_AUDIO.swimSplash) BT_AUDIO.swimSplash('out'); } catch (e) { /* audio is best-effort */ }
        } else if (_swEv === 'stroke') {
          try { if (BT_AUDIO.swimStroke) BT_AUDIO.swimStroke(); } catch (e) { /* audio is best-effort */ }
        }
        /* v2.3.3017: the touch-down's step (none in the water: its splash) */
        if (_jLanded) landJump(S);

        /* ═══ v2.3.3006: THE SPRINT ═══
           Owner: "a sprint button by the left joystick that drains down
           stamina but makes you run about 33% faster until it drains out".
           Decided here, after the water (going in ends it) and before the
           walk, so this frame's step is taken at this frame's answer
           (game/sprint.js; the button is ui/panels/SprintButton.jsx, Shift
           is the keyboard's).  MOVING means the step can take you somewhere:
           mid-roll, held by a slime's goo, veiled or on the sled it cannot,
           and a frame that cannot move must not spend the predicted
           stamina.  An attack, the shield or the water ends a sprint. */
        var _sprNow = Date.now();
        /* ═══ v2.3.3776: THE SKATEBOARD ═══
           Off the board at the safe ground's edge, out of the Wheel, in the
           water, dead or fighting -- the phone's own step, ahead of the
           worker's word (game/ride.js; server/src/ride.js), with its one
           line.  On the board there is no sprint: the board is the faster.
           v2.3.5440: the fight's test (the shield, an attack, a swing, a bash,
           a roll) and the line taken once are ride.js's own (rideFighting,
           rideLineDue), to make room for the roll-off below. */
        try {
          if (isRiding(S)) {
            rideCheck(S, _sprNow, rideGround(S));
            if (isRiding(S) && S._sprint && S._sprint.on) stopSprint(S, 'ride', _sprNow);
          }
          var _rLine = rideLineDue(S);
          if (_rLine) pushDmgPopup(S, S.player.x, S.player.y - 70, _rLine, '#F4E7C8');
        } catch (e) { /* on foot */ }
        var _sprEv = updateSprint(S, _sprNow, {
          moving: (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1)
            && !S._dodgeRoll && !S._sled && !S._zoneLoading && !S._netHold && !S._townArtHold && !S._farmArtHold
            && elemMoveMult(S, _sprNow) > 0,
          key: !!(K['Shift']),
          swimming: isWheelSwimming(S),
          shield: !!S._shieldUp,
          attacking: !!(S.autoAttack || S.isSwinging || S._bashDash),
          dead: _playerDead,
          dtMs: (S._dtScale || 1) * 16.667
        });
        /* v2.3.3015: the first stride of a sprint pushes off -- a rush of air
           and a burst of the ground's dust (game/sprint.js) */
        /* v2.3.3343: a sprint that ran out of stamina mid-run is heard
           deflating (it stopped in silence; SOUND-GAPS) -- only that end, not
           a tap, a stop or the shield's.  v2.3.3475: the owner's grunt and
           their tired breath, turn about (game/sprint.js) */
        if (_sprEv === 'stop' && S._sprint && S._sprint.why === 'empty') cue(sprintOutBreathTurn(S) ? 'sprintOutBreath' : 'sprintOut');
        if (_sprEv === 'run') {
          try { BT_AUDIO.sprintPush(); } catch (e) { /* sound only */ }
          try {
            sprintDust(S, P.x, P.y + playerGroundDy(S.currentZone, P.x, P.y), footstepSurface(S) || 'dirt',
              Math.atan2(dy, dx), 1, 7);
          } catch (e) { /* a look only */ }
        }
        /* v2.3.3340: the monsters chasing you call now and then -- the
           owner's goblin rawr, skeleton rattle, slime bounce and snowman
           snarl (game/monsterNoises.js; the call as one notices you is
           wsClient's, on the "!" edge) */
        try { updateMonsterNoises(S, _sprNow); } catch (e) { /* sound only */ }
        /* v2.3.3392: an emote's moment ends on its own clock, and a held
           pose -- sit, sleep, a dance -- when you walk, swing, raise the
           shield, swim, jump, harvest or die; another player's held pose pops
           its Zzz or its notes now and then (game/interactions.js; drawn by
           rendering/emoteFx.js) */
        try {
          updateOwnEmote(S, _sprNow, {
            moving: Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1,
            attacking: !!(S.autoAttack || S.isSwinging || S._bashDash || S._swordSwinging),
            shield: !!S._shieldUp,
            swimming: isWheelSwimming(S),
            dead: _playerDead,
            jumping: jumpAirborne(S, _sprNow),
            harvesting: !!S._extraction,
            fightAt: Math.max(Number(S.lastDamageTaken) || 0, Number(S._dealtAt) || 0, Number(S._pvpAt) || 0)
          });
          updatePeerEmotes(S, _sprNow);
          /* v2.3.3394: the townsfolk answer the moves near them -- Lil Bro
             copies, Blacksmith Bro flexes back, Diego, Ace and Mayor Bro have
             a word (game/townsfolkReact.js) */
          updateTownsfolkReactions(S, _sprNow);
          /* v2.3.3434: and heard -- another player's pose as it begins, a
             townsperson's copy as it starts (game/moveSounds.js) */
          tickMoveSounds(S, _sprNow);
        } catch (e) { /* a look only */ }
        menus3HitTick(S);   /* v2.3.6860: a hit outside a safe place closes the open menu (card MN step 1; one compare a frame) */

        /* §14 Terrain feel — tile under player affects movement */
        var footTile = (_S$map$Math$floor$Mat = (_S$map2 = S.map) === null || _S$map2 === void 0 || (_S$map2 = _S$map2[Math.floor(P.y / TILE)]) === null || _S$map2 === void 0 ? void 0 : _S$map2[Math.floor(P.x / TILE)]) !== null && _S$map$Math$floor$Mat !== void 0 ? _S$map$Math$floor$Mat : 0;
        var terrainMult = 1.0;
        var terrainSlide = 0;
        if (footTile === 6) terrainMult = 0.7; /* sand: slightly slows */
        if (footTile === 1) terrainMult = 1.1; /* path: feels crisp, slight boost */
        if (footTile === 7) terrainMult = 0.85; /* stone: heavy */
        /* Zone-specific terrain effects */
        var curZone = ZONES[S.currentZone];
        /* v2.3.1402 (owner: "stop the player speed increase in the frozen
           shore zone"): the ice slide applied its momentum ON TOP of normal
           movement (line ~3303 adds _slideVx after the base nx step), so at
           steady state the player moved ~2x speed on ice.  Disabled — frost
           now moves at normal speed.  (Re-enable as a NON-additive slide if
           the glide feel is ever wanted back without the speed gain.) */
        /* if (curZone?.element === 'frost') terrainSlide = 0.92; */
        if ((curZone === null || curZone === void 0 ? void 0 : curZone.element) === 'venom' && footTile === 0) terrainMult *= 0.85; /* swamp: heavy on grass */

        /* v2.3.224: frost-zone snow auto-collection removed.  The
           "snow" inventory key was a placeholder item with no thumb
           art and was retired alongside the Snowman build button. */

        /* Agility-based movement speed */
        /* v2.3.1154: + Swiftness channel (Endurance grid, cap +10%) --
           client-owned; stays under the worker's 500 px/s move bound. */
        /* v2.3.2592: × the allocated MOVE SPEED stat (prog3, +0.4%/pt, +30% at
           cap; 1 for legacy characters and against a worker without it).  The
           worker widens its anti-teleport bound by the same multiplier from
           its own copy of the allocation (movement.js), so a maxed stat runs
           at the same headroom under the bound as an unallocated one. */
        var baseSpd = (S.rpg ? calcMoveSpeed(S.rpg.agility || 0, (S.rpg.enduranceSpec || {}).swiftness || 0) / 5.0 * SPEED : SPEED)
          * DATA.prog3MoveMult(S.rpg);
        /* Food buff speed bonus.
           v2.3.2062: 1.15 is the COOKED-FOOD magnitude and stays the fallback;
           S._spdBuffMul carries a stronger buff's own number (the Swift
           Draught's 1.5). Bounded 1..2 to match the server's read in
           movement.js -- that bound is also what the anti-teleport cap is
           sized against, so a client that ran faster than it would be
           rejected and rubber-banded by the server. */
        var _sbm = Number(S._spdBuffMul);
        var spdBuff = S._spdBuff && Date.now() < S._spdBuff
          ? ((_sbm >= 1 && _sbm <= 2) ? _sbm : 1.15)
          : 1.0;
        /* Amulet move speed bonus */
        var amuletSpdMult = ((_S$rpg5 = S.rpg) === null || _S$rpg5 === void 0 || (_S$rpg5 = _S$rpg5._amuletBonus) === null || _S$rpg5 === void 0 ? void 0 : _S$rpg5.stat) === 'moveSpd' ? 1 + S.rpg._amuletBonus.value / 100 : 1.0;
        var swimMult = S._swimming ? SWIM_SPEED_MULT : 1.0;
        /* Shield up: half speed.  Trades mobility for the guard. */
        var shieldMult = S._shieldUp ? 0.5 : 1.0;
        shieldMult *= staffFeelMoveK(S);   /* v2.3.4803: gathering, the bro plants his feet (game/staffFeel.js MOVE_K; slower is always within the worker's bound) */
        /* v2.3.4862: the vista's and the dunes' slow-with-distance (v2.3.858,
           v2.3.2745) are gone with the old map -- no live zone has either, so
           both were 1 */
        var finalSpd = S._sled ? 0 : baseSpd * terrainMult * spdBuff * amuletSpdMult * swimMult * shieldMult; /* sled overrides movement */
        finalSpd *= wheelSwimMult(S);   /* v2.3.3003: the Wheel's water, in strokes (1 on land) */
        finalSpd *= rideMult(S);   /* v2.3.3776: RIDE_MULT on the skateboard; the worker judges the moves at the same (server/src/ride.js); v2.3.5440: x the board's speed below (rideFeel) */
        finalSpd *= sprintMult(S);   /* v2.3.3006: SPRINT_MULT while you sprint; the worker widens its bound by the same for the moves it paid for (server/src/sprint.js) */
        /* v2.3.1405: per-zone loading gate — while a zone's assets warm
           behind the loading overlay (zoneTransitions.js), freeze the
           player at the hub exit so the proximity trigger stays armed and
           the entry runs the instant the load resolves. */
        if (S._zoneLoading || S._netHold || S._townArtHold || S._farmArtHold || S._avatarArtHold) finalSpd = 0;   /* v2.3.3520: _avatarArtHold -- veiled while the straight-in road makes your bro's pictures (game/avatarHold.js) */   /* v2.3.3136: _farmArtHold -- veiled while your farm loads (game/farmTrip.js); v2.3.2439: _netHold — veiled, waiting for the server (serverReady.js); v2.3.2859: _townArtHold — veiled while town's NPCs load (zoneTransitions syncTownScenery) */
        /* v2.3.3525: on the line for Lil Bro's countdown (game/race.js) -- the
           worker calls a lap begun away from it a false start */
        if (raceHeld(S)) finalSpd = 0;
        /* v2.3.2996: a monster's element on you -- a snowman's chill walks you
           at CHILL_MULT, a blue slime's goo holds you where you stand
           (game/elemHits.js; the worker said so on the hit). */
        finalSpd *= elemMoveMult(S, Date.now());
        finalSpd *= bowFeelWalkMult(S);   /* v2.3.4802: a drawn bow slows the walk, settled it plants you (game/bowDraw.js; slower only) */
        /* ═══ v2.3.5440: THE BOARD PUSHES OFF, AND ROLLS OFF ═══
           The owner: "letting go of skateboard button makes it roll for a
           while down to a slow stop.  Also let the skateboard take a push or
           two before reaching max speed when starting from a stop".  On the
           board the walk's RIDE_MULT is taken at the board's speed, a share
           of top: two pushes from a stand, and let go (the stick, the keys)
           it rolls on the way it went down to a stop in about 2 s -- through
           THIS step, so the walls, the water and everything below see a walk.
           A hold above (the veils, the race line), a stun, the loot freeze or
           a step a wall stopped: the board stops at once (game/ride.js
           rideFeel).  1 and the stick as it is on foot; `?ridecoast=0`: the
           instant start and stop. */
        var _rFeel = isRiding(S) ? rideFeel(S, dx, dy, (S._dtScale || 1) * 16.667, !(finalSpd > 0) || !!_realStunned || !!_playerLootFrozen || _playerDead, P.x, P.y) : null;
        if (_rFeel) { finalSpd *= _rFeel[0]; dx = _rFeel[1]; dy = _rFeel[2]; }
        /* v2.3.3620: a rock monster's bash leaves your steering swaying a
           second after the daze -- the stick's way turned to and fro
           (game/elemHits.js wobbleTurn; the worker said so on the hit) */
        var _wbA = wobbleTurn(S, Date.now());
        if (_wbA) {
          var _wbC = Math.cos(_wbA), _wbS = Math.sin(_wbA);
          var _wbX = dx * _wbC - dy * _wbS;
          dy = dx * _wbS + dy * _wbC;
          dx = _wbX;
        }

        /* Auto-attack movement: 50% speed across the board while
           S.autoAttack is on. Backpedal flag still tracks "moving
           against aim direction" so the renderer can reverse the jog
           cycle and face the aim direction in that specific case. */
        /* v2.3.1500 (owner): "disable attacks while life skills animations are
           playing".  Held here as well as in swingAttack/specialAttack because
           this loop is what fires bow and staff shots — gating only the tap
           handlers would have left ranged builds shooting mid-chop. */
        if (S._extraction) S.autoAttack = false;
        /* v2.3.3003: ...nor while you swim -- the held attack lets go, and
           says why (monsterCombat's engaged swing is held off by the same
           test) */
        if (S.autoAttack && isWheelSwimming(S)) {
          S.autoAttack = false;
          var _swn = swimNote(S, Date.now());
          if (_swn) pushDmgPopup(S, _swn.x, _swn.y, SWIM_NOTE, SWIM_NOTE_COLOR, { ts: Date.now() + 1 });
        }
        /* ═══ v2.3.2246: A LOCK MAKES MOVEMENT TARGET-RELATIVE ═══
           Owner: "Player movement (backwards, left, right) should revolve
           around the targeted monster so if you move backwards you should be
           doing a backwards jog (just like behavior of former controls moving
           down but angling up directionally with the right joystick)."

           _backpedaling is the flag that reverses the jog cycle and holds the
           body on the aim (entityRenderer's aimAttackActive / isMovingBackward),
           and it was computed only `if (S.autoAttack)` -- i.e. only while the
           attack button was physically held.  That was faithful to the OLD
           controls, where aiming and attacking were one gesture, and wrong
           for the new ones, where the lock is the aim and survives the
           finger.  So the backpedal test now runs whenever a MONSTER lock is
           held, and the 0.5x speed stays where it was, under autoAttack: the
           owner asked for a direction, not a slowdown, and halving a merely
           engaged player's walk is a nerf nobody requested.
           Derived from S.lockedTarget rather than a flag stamped by the
           combat tick -- see the note in monsterCombat.js. */
        /* v2.3.2251: engagedStance, not a bare lock.  Target-relative movement
           (the backwards jog, the strafe, the body held toward the target) is
           the owner's v2.3.2246 ask and it is right while you are FIGHTING --
           but a lock is automatic now, so a bare test would put you in a
           combat stance every time a slime wandered within 220px while you
           were walking somewhere. */
        var _lkFace = bodyFacesLock(S);   /* v2.3.6551: mode 5's latched lock faces too (game/lockFace.js) */
        S._backpedaling = false;
        if (S.autoAttack) finalSpd *= 0.5;
        if ((S.autoAttack || _lkFace) && S._aimAngle != null
            && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01)) {
          var moveDotAim = dx * Math.cos(S._aimAngle) + dy * Math.sin(S._aimAngle);
          if (moveDotAim < 0) S._backpedaling = true;
        }

        /* v2.3.1769: the frame-rate term.  Applied HERE, to the step, rather
           than folded into finalSpd above — finalSpd is also read by the ice
           slide's blend below, which is a RATIO between the drive and the
           carried velocity and would be wrong if scaled twice. */
        /* v2.3.3003: in the water you glide -- your way through it eased
           toward the stick, never faster than it (wheelSwim.swimGlide) */
        if (S._wheelSwim && S._wheelSwim.on) {
          var _gl = swimGlide(S, dx, dy, S._dtScale || 1, [0, 0]);
          dx = _gl[0]; dy = _gl[1];
        }
        /* v2.3.3017: in the air you keep going the way you took off when
           you let go of the stick (and steer when you hold it) -- you cannot
           stop half way over a fence.  No faster than the walk, so nothing
           the worker's move bound has not already seen. */
        if (_inAir && S._jump && !_realStunned && !_playerLootFrozen
            && Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
          dx = S._jump.dx || 0; dy = S._jump.dy || 0;
        }
        /* v2.3.3682: a flip in the air carries you faster across the ground,
           the better its timing the more (game/jump.js flipBoost; the owner's
           "time it right to get maximum horizontal distance") */
        finalSpd *= flipBoost(S._jump, Date.now());
        /* ═══ v2.3.3994: ON THE VINES ═══
           At a strip of vines' foot, pushing north, you climb: straight up
           and down at 0.4 of the walk, no weapon (game/climbActions.js); and
           a jump that missed a face drops you back, the walk standing still */
        if (S.currentZone === 'wheel') {
          if (!_playerDead && !S._climb && climbBegin(S, dx, dy, playerGroundDy(S.currentZone, P.x, P.y))) dropShield(S, 'climb');
          if (S._climb) S.autoAttack = false;   /* your hands are on the rock */
          var _clS = climbSteer(S, dx, dy);
          dx = _clS[0]; dy = _clS[1];
          finalSpd *= climbSpeed(S, sprintMult(S));
        }
        var _step = finalSpd * (S._dtScale || 1);
        var nx = P.x + dx * _step;
        var ny = P.y + dy * _step;
        if (_steps) _steps.to(0, 4); rideStepped(S, P.x, P.y, nx, ny); if (_steps) _steps.to(4, 0);   /* v2.3.5341: the step `ride`; v2.3.5440: judged next frame: a step a wall or the Mayor gate stopped ends the roll */

        /* Store velocity for facing/mirroring code */
        P.vx = dx * finalSpd;
        P.vy = dy * finalSpd;

        /* Ice slide momentum */
        if (terrainSlide > 0 && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01)) {
          if (!S._slideVx) S._slideVx = 0;
          if (!S._slideVy) S._slideVy = 0;
          /* v2.3.1769: ice is an EXPONENTIAL blend, so its frame-rate term is a
             POWER, not a multiply.  Retaining `terrainSlide` of the velocity
             once per frame means retaining terrainSlide^dt over dt frames —
             with a plain multiply, a 144Hz screen ran the decay 2.4x as often
             and the ice came out noticeably less slippery than the same zone
             on a phone. */
          var _slideR = Math.pow(terrainSlide, S._dtScale || 1);
          S._slideVx = S._slideVx * _slideR + dx * finalSpd * (1 - _slideR);
          S._slideVy = S._slideVy * _slideR + dy * finalSpd * (1 - _slideR);
        } else if (terrainSlide > 0) {
          var _slideR2 = Math.pow(terrainSlide, S._dtScale || 1);
          S._slideVx = (S._slideVx || 0) * _slideR2;
          S._slideVy = (S._slideVy || 0) * _slideR2;
          if (Math.abs(S._slideVx) < 0.01) S._slideVx = 0;
          if (Math.abs(S._slideVy) < 0.01) S._slideVy = 0;
        } else {
          S._slideVx = 0;
          S._slideVy = 0;
        }

        /* ═══ PERSONAL FARM — Bed sleep mechanic ═══ */
        if (S.currentZone === 'farm_home' && footTile === FARM_BED_TILE && S.rpg) {
          if (!S._sleeping) {
            S._sleeping = {
              started: Date.now()
            };
            pushDmgPopup(S, P.x, P.y - 30, 'Resting... (3s)', '#a0a0ff');
            BT_AUDIO.beep(300, 0.04, 0.06, 'sine');
          } else {
            var sleepElapsed = Date.now() - S._sleeping.started;
            if (sleepElapsed >= HOUSE_SLEEP_MS) {
              /* Full recharge + Well Rested buff */
              var R2 = S.rpg;
              R2.hp = R2.maxHp;
              R2.stamina = R2.maxStamina;
              R2.mana = R2.maxMana;
              R2._wellRestedUntil = Date.now() + WELL_RESTED_DURATION;
              pushDmgPopup(S, P.x, P.y - 40, 'Fully Rested!', '#59BF91');
              pushDmgPopup(S, P.x, P.y - 25, '+10% XP for 30 min', '#D8A94D');
              cue('rested');   /* v2.3.3434: a slow breath and a warm shimmer -- collect() and two beep()s, all silent */
              S._sleeping = null;
              setRpgState(_objectSpread({}, R2));
              try {
                localStorage.setItem('bt_rpg', JSON.stringify(R2));
              } catch (e) {}
            }
          }
        } else {
          S._sleeping = null;
        }

        /* Collision check — check corners of a 20x20 hitbox */
        var hs = 10;
        /* v2.3.820: monsters are SOLID — the player can't walk into/through
           a monster's body.  Fixes the "monsters run through you" feel and
           the shield arc spinning wildly as a monster overlaps your centre.
           Checked per-axis (like the tile check) so you still slide along a
           monster instead of sticking, and only blocks motion that moves
           DEEPER into a monster — so if a server-driven monster ends up on
           top of you, you can always walk back out.  Body centre uses the
           same per-archetype Y offset as tap-to-lock so the solid footprint
           lines up with the sprite you see. */
        /* v2.3.1110: per-archetype body centre + radius, fixed for the tall
           client-AI variants.  The old table gave fireGoblin/mummy/skeleton
           an 8 px disc at the FEET of a ~96 px sprite (offset 0) -- players
           slid straight through the torso, which read as "no collision".
           Offsets now match the chase/tap-lock tables in monsterCombat.js
           (fodder 40, fireGoblin 28, mummy/skeleton 48, snowman 19); the
           variant radius covers the visible torso without intruding on the
           45 px attack ring. */
        var _monBody = function (_m) {
          var _arch = _m.archetype || _m.type;
          var _off = _arch === 'fodder' ? 40
            : _arch === 'snowman' ? 19
            : _arch === 'fireGoblin' ? 28
            : _arch === 'mummy' ? 48
            : _arch === 'skeleton' ? 60   /* v2.3.2229: 1.25x with the sprite */
            : 0;
          var _r = _arch === 'snowman' ? 13
            : _arch === 'fodder' ? 8
            : MONSTER_VARIANTS[_arch] ? 14
            : 32;
          /* v2.3.4862: the dunes' depth factor (v2.3.2790) is gone with the old map */
          return { by: _m.y - _off, r: _r };
        };
        var hsM = hs;
        var _monBlock = function (curX, curY, px, py) {
          var ms = S.monsters;
          if (!ms) return false;
          for (var _mi = 0; _mi < ms.length; _mi++) {
            var _m = ms[_mi];
            if (!_m || !_m.alive) continue;
            /* v2.3.2244 (post-review): a snow pile (or a slime mid-swell) is
               not a wall.  It is intangible to your attacks by rule, and the
               pile now hurts to TOUCH -- a body-block that held you at arm's
               length would make that contact reachable only when he moves
               into you, never when you move into him.  Walk over it; the
               worker charges the touch. */
            if (isIntangible(_m)) continue;
            var _b = _monBody(_m);
            var _rr = _b.r + hsM;
            var _ndx = px - _m.x, _ndy = py - _b.by;
            var _nd2 = _ndx * _ndx + _ndy * _ndy;
            if (_nd2 < _rr * _rr) {
              var _cdx = curX - _m.x, _cdy = curY - _b.by;
              if (_nd2 < _cdx * _cdx + _cdy * _cdy) return true; /* moving deeper in */
            }
          }
          return false;
        };
        /* v2.3.1500: resources are solid, same shape of rule as _monBlock --
           per-axis so you slide around them, and only blocking motion that
           goes DEEPER in, so a node that spawns (or grows a tier) on top of
           you can always be walked back out of. */
        var _nodeBlock = function (curX, curY, px, py) {
          var ns = S.gatherNodes;
          if (!ns) return false;
          /* v2.3.2748: the trunk against your FEET, not your waist -- the same
             fault and the same fix as the NPC radius (isSolid): from behind a
             tree your boots used to walk ~52 px past the trunk's base. */
          var _tfdy = playerGroundDy(S.currentZone, px, py);
          for (var _ni = 0; _ni < ns.length; _ni++) {
            /* v2.3.3012: the Wheel holds ~130 nodes; a node's solid shape is
               never 300 px from its anchor (a tier-11 vein's rock is ~150 px
               tall), so the far ones are skipped before their box is built */
            if (Math.abs(ns[_ni].x - px) > 300 || Math.abs(ns[_ni].y - py) > 300) continue;
            var _e = nodeBlockEllipse(S, ns[_ni]);
            if (!_e) continue;
            var _rx = _e.rx + hs, _ry = _e.ry + hs;
            var _ex = (px - _e.x) / _rx, _ey = (py + _tfdy - _e.y) / _ry;
            var _d2 = _ex * _ex + _ey * _ey;
            if (_d2 < 1) {
              var _cx = (curX - _e.x) / _rx, _cy = (curY + _tfdy - _e.y) / _ry;
              if (_d2 < _cx * _cx + _cy * _cy) return true;
            }
          }
          return false;
        };
        if (!isSolid(nx - hs, P.y - hs) && !isSolid(nx + hs, P.y - hs) && !isSolid(nx - hs, P.y + hs) && !isSolid(nx + hs, P.y + hs) && !_monBlock(P.x, P.y, nx, P.y) && !_nodeBlock(P.x, P.y, nx, P.y) && !propFeetBlocked(P.x, P.y, nx, P.y, hs)) P.x = nx;   /* v2.3.2748: + the feet */
        if (!isSolid(P.x - hs, ny - hs) && !isSolid(P.x + hs, ny - hs) && !isSolid(P.x - hs, ny + hs) && !isSolid(P.x + hs, ny + hs) && !_monBlock(P.x, P.y, P.x, ny) && !_nodeBlock(P.x, P.y, P.x, ny) && !propFeetBlocked(P.x, P.y, P.x, ny, hs)) P.y = ny;
        /* Apply ice slide */
        if (S._slideVx || S._slideVy) {
          /* v2.3.1769: _slideVx is a velocity in px per 60fps-frame (it is
             blended from finalSpd, which is), so applying it once per frame
             slid you further on a faster screen exactly as walking did. */
          var _slideDt = S._dtScale || 1;
          var sx = P.x + (S._slideVx || 0) * _slideDt,
            sy = P.y + (S._slideVy || 0) * _slideDt;
          if (!isSolid(sx - hs, P.y - hs) && !isSolid(sx + hs, P.y + hs) && !_monBlock(P.x, P.y, sx, P.y) && !_nodeBlock(P.x, P.y, sx, P.y) && !propFeetBlocked(P.x, P.y, sx, P.y, hs)) P.x = sx;
          if (!isSolid(P.x - hs, sy - hs) && !isSolid(P.x + hs, sy + hs) && !_monBlock(P.x, P.y, P.x, sy) && !_nodeBlock(P.x, P.y, P.x, sy) && !propFeetBlocked(P.x, P.y, P.x, sy, hs)) P.y = sy;
        }
        /* ═══ v2.3.2996: A MUMMY'S GUST SHOVES YOU ═══
           Owner: "From desert winds mummy an air icon that blows the character
           back."  The worker chose the shove and widened its own speed bound
           for it (server monsterstatus.js); this carries it out over its few
           frames with the ice slide's own per-axis test above, so a wall, a
           monster, a node or a prop stops it on that axis and you slide along
           the rest.  Not while dead: a corpse is not blown about. */
        if (S._gust) {
          var _gs = _playerDead ? (S._gust = null) : gustStep(S, Date.now());
          if (_gs) {
            var gx = P.x + _gs.x, gy = P.y + _gs.y;
            if (!isSolid(gx - hs, P.y - hs) && !isSolid(gx + hs, P.y + hs) && !_monBlock(P.x, P.y, gx, P.y) && !_nodeBlock(P.x, P.y, gx, P.y) && !propFeetBlocked(P.x, P.y, gx, P.y, hs)) P.x = gx;
            if (!isSolid(P.x - hs, gy - hs) && !isSolid(P.x + hs, gy + hs) && !_monBlock(P.x, P.y, P.x, gy) && !_nodeBlock(P.x, P.y, P.x, gy) && !propFeetBlocked(P.x, P.y, P.x, gy, hs)) P.y = gy;
          }
        }
        /* v2.3.3994: the climb's end, a face-crossing jump's landing (a miss
           drops you back), a drop under way, the chest (game/climbActions.js) */
        if (S.currentZone === 'wheel') {
          climbTick(S, Date.now(), playerGroundDy(S.currentZone, P.x, P.y), function (x, y, t) { pushDmgPopup(S, x, y, t, '#f3d77a', { ttl: 2800 }); });
        } else if (S._climb || S._climbDrop || S._riseCross || S._nearChest) {
          /* off the Wheel (a door, a dungeon): nothing of a climb comes along */
          S._climb = null; S._climbDrop = null; S._riseCross = null; S._nearChest = null;
        }
        /* ═══ v2.3.3748: A BURNING HEAP SETS YOU ON FIRE ═══
           Your boots in a burning piece of a fallen building's heap, on this
           screen: the flames on you, and `heap_burn` to the worker, which
           burns you at its own rate (game/heapBurn.js, server heapburn.js) */
        if (S.currentZone === 'wheel' && !_playerDead && S._serverCaps && S._serverCaps.heapburn) {
          var _hbY = P.y + playerGroundDy(S.currentZone, P.x, P.y);
          var _hbNow = Date.now();
          if (heapBurnStep(S, burningAt(P.x, _hbY) >= 0, true, _hbNow) && S.channel) {
            try { act('heap_burn'); } catch (e) { /* the next frame asks again */ }   /* v2.3.5192: through the action door (actions.js) */
          }
        }
        /* v2.3.1110: PUSH-OUT -- _monBlock only stops the player moving
           deeper; a server-driven monster can still walk INTO the player
           (its movement is worker-side and has no player collision).  When
           a monster body overlaps the player, nudge the player outward a
           couple of px per frame (tile-collision permitting) so the two
           bodies separate instead of coexisting.  Gentle on purpose: reads
           as being shouldered aside, and stays far under the server's
           anti-teleport allowance. */
        if (S.monsters) {
          for (var _pmi = 0; _pmi < S.monsters.length; _pmi++) {
            var _pm = S.monsters[_pmi];
            if (!_pm || !_pm.alive) continue;
            var _pb = _monBody(_pm);
            var _pdx = P.x - _pm.x, _pdy = P.y - _pb.by;
            var _pd2 = _pdx * _pdx + _pdy * _pdy;
            var _prr = _pb.r + hsM;
            if (_pd2 > 0.01 && _pd2 < _prr * _prr) {
              var _pd = Math.sqrt(_pd2);
              var _pushX = P.x + (_pdx / _pd) * 2;
              var _pushY = P.y + (_pdy / _pd) * 2;
              if (!isSolid(_pushX - hs, P.y - hs) && !isSolid(_pushX + hs, P.y + hs)) P.x = _pushX;
              if (!isSolid(P.x - hs, _pushY - hs) && !isSolid(P.x + hs, _pushY + hs)) P.y = _pushY;
              break; /* one shove per frame is enough */
            }
          }
        }
        var _zone = ZONES[S.currentZone];
        var ZONE_W = _zone.w * TILE,
          ZONE_H = _zone.h * TILE;
        /* v2.3.822: the local player sprite is CENTRE-anchored; its body
           extends ~57 world-px BELOW P.y (measured from the rendered Pixi
           bounds -- the clamp is in world coords so this is device-
           independent).  With the camera clamped to the map bottom, walking
           to the bottom edge tucked the legs/feet behind the opaque
           dashboard.  Hold the player this far above the map bottom (plus a
           buffer) so the WHOLE character stays above the dashboard -- the
           playable area ends right where the dashboard begins. */
        var _FOOT_MARGIN = 80;
        /* ═══ v2.3.2497: ...AND THE MIRROR OF IT AT THE TOP ═══
           Owner: the bro can walk under the zone rail.  He can, and it is the
           v2.3.822 bug above with the sign flipped: `.bt-zone-header` is
           `position:fixed; top:-4px` OVER the canvas (the canvas is the
           viewport minus the BAND only, so nothing is subtracted for the rail),
           and the camera clamps at y >= 0 -- so at any map's top edge the head
           is drawn behind 46 CSS px of opaque rail.  Town included; town's top
           edge is walkable.
           TWO TERMS, because they are two different things and only one of them
           is a world measurement.  ~57 world px is how far the figure extends
           ABOVE P.y (the sprite is centre-anchored; v2.3.822 measured the same
           distance below it for the feet).  The rail is a SCREEN measurement --
           46 CSS px -- so it is converted at the live world scale, which also
           means the clamp follows the zoom when the dashboard folds instead of
           going stale.
           No live exit sits on a top edge (zoneTransitions PORTAL_EDGE_INSET
           names the top-edge markers as unused, and says "nothing covers the
           top of the screen" -- which is the belief this fixes), so holding the
           player off that edge cannot strand a portal.  A top-edge entry SPAWN
           lands above the clamp and is nudged down on its first frame, which is
           what the bottom edge already does. */
        /* v2.3.3765: the rail grew per layout (game.css --bt-bar-k: 34 px
           of row x k); read once a second, never a style read every frame.
           v2.3.7181: read in beforeDraw (top of frame) so the game loop never forces style recalc. */
        var _rNow = Date.now();
        if (!S._railCssAt || _rNow - S._railCssAt > 1000) {
          S._railCssAt = _rNow;
          beforeDraw(function () {
            var _bk = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bt-bar-k'));
            S._railCss = 46 + 34 * ((_bk > 0 ? _bk : 1) - 1);
          });
        }
        var _RAIL_CSS = S._railCss || 46;
        var _HEAD_MARGIN = 57 + Math.round(_RAIL_CSS / Math.max(0.2, S._worldScaleY || 1));
        P.x = Math.max(hs, Math.min(ZONE_W - hs, P.x));
        P.y = Math.max(hs + _HEAD_MARGIN, Math.min(ZONE_H - _FOOT_MARGIN, P.y));

        /* ═══ ZONE TRANSITION — edge-based detection ═══ */
        var ptx = Math.floor(P.x / TILE),
          pty = Math.floor(P.y / TILE);

        /* v2.3.787: the zone-transition block (town-exit proximity warp,
           tile-9 return-to-town, disabled tile-10 dungeon entrance, dungeon
           exit) moved verbatim to src/game/zoneTransitions.js (REBUILD-PLAN
           Phase 6, behavior-frozen). ptx/pty/_zone are intentionally the
           PRE-transition values and stay in this scope — the water check
           below keeps reading them, same as the inline code. */
        if (_steps) _steps.to(0, 5); handleZoneTransitions(S, ptx, pty, _zone, W, H);   /* v2.3.5341: the step `zone`, to updateDungeonWaves */

        /* v2.3.788: the WASTELAND fence-climb block that lived here was
           removed with the rest of the Lawless Land content (owner decision,
           2026-06-12). The Ferryman NPC had been despawned long before
           (NPC_DATA emptied), so the zone was already unreachable in play. */

        /* ═══ ZONE-SPECIFIC MECHANICS ═══ */
        /* v2.3.809: per-zone mechanics (FROZEN SHORE snowballs/snowmen/sled —
           dormant, action UI disabled; TIDAL CAVES tide/swim/dive — live;
           DEEP HOLLOWS torch/echo — echo live) moved verbatim to
           src/game/zoneMechanics.js (REBUILD-PLAN Phase 8, slice 1). */
        updateZoneMechanics(S, ptx, pty);

        /* §14.1 Dungeon wave progression — v2.3.810: moved verbatim to
           src/game/dungeonWaves.js (REBUILD-PLAN Phase 8, slice 2). Custom
           §DNG dungeons are live; the standard tile-10 path is dormant. */
        updateDungeonWaves(S, { stateRef: stateRef, setRpgState: setRpgState }); if (_steps) _steps.to(5, 0);

        /* ═══ v2.3.1778: THE ENTRANCES ARE BACK, BECAUSE THE ART SHIPPED ═══
           v2.3.823 removed them: "the town buildings have no in-game art yet,
           so their Enter X proximity prompts were floating over empty painted
           ground", and left the instruction "Restore the BUILDINGS proximity
           scan here when building art ships."  It has — the owner supplied a
           forge, a bank, an enchanter and an auction house, and they are placed
           in worldProps.js.

           The scan is driven off the PROPS, not off TOWN_BUILDINGS: the props
           are where the buildings actually stand and are drawn, while the
           TOWN_BUILDINGS rectangles are rescaled leftovers from the old tile
           village and are what put the prompts on bare ground in the first
           place.  BUILDINGS still supplies the action, the label, the icon and
           the quest-unlock gate — matched by action, so the two tables cannot
           drift into pointing at different doors.

           NOTE this restores access to panels that have been UNREACHABLE for
           the whole time the prompt was off: forge, bank, enchanter and the
           vendor shop. */
        var pTileX = Math.floor(P.x / TILE);
        var pTileY = Math.floor(P.y / TILE);
        S.nearBuilding = null;
        S._nearWheelBuilding = null;
        var _doorProp = buildingPropNear(S.currentZone, P.x, P.y, 95);
        if (_doorProp) {
          var _bIdx = BUILDINGS.findIndex(function (b) {
            return (b.action || b.id) === _doorProp.action;
          });
          if (_bIdx >= 0) S.nearBuilding = _bIdx;
        }
        /* ═══ v2.3.3032: THE WHEEL'S BUILDINGS HAVE DOORS ═══
           Owner, 2026-10-04: "Push to main. Then after that add doors."  In
           the Wheel there are no door PROPS (those are the old town's); the
           ground worker says where each building's door is, and
           game/wheelTownDoors.js picks the one your boots stand at.  It sets
           S.nearBuilding to the same BUILDINGS index a prop would, so the
           Enter button, the E key, enterBuilding, the "visit 3 buildings"
           count and the saved visits are all the old town's own -- and the
           door's name goes to S._nearWheelBuilding for the button.  A plot
           with nothing behind it yet comes back `closed` and only says so. */
        if (S.nearBuilding === null) {
          var _wtd = wheelTownDoorAt(S);
          if (_wtd) {
            S._nearWheelBuilding = _wtd;
            if (_wtd.index >= 0) S.nearBuilding = _wtd.index;
          } else {
            /* v2.3.3899: the square's noticeboard, a door to the town board
               (game/wheelNoticeboard.js): its hall is the Town Hall's, so the
               prompt ("Read THE TOWN BOARD"), E and the stick just work */
            S._nearWheelBuilding = noticeboardAt(S);
          }
        }

        /* ═══ PERSONAL FARM — house proximity sleep prompt ═══ */
        if (S.currentZone === 'farm_home' && ZONES.farm_home._house) {
          var hb = ZONES.farm_home._house;
          var inHouse = P.x >= hb.x - TILE && P.x <= hb.x + hb.w + TILE && P.y >= hb.y - TILE && P.y <= hb.y + hb.h + TILE;
          S._nearHouse = inHouse;
        } else {
          S._nearHouse = false;
        }

        /* §DNG — Dungeon Workshop proximity on farm */
        if (S.currentZone === 'farm_home' && ZONES.farm_home._workshop) {
          var wb = ZONES.farm_home._workshop;
          S._nearWorkshop = P.x >= wb.x - TILE * 2 && P.x <= wb.x + wb.w + TILE * 2 && P.y >= wb.y - TILE && P.y <= wb.y + wb.h + TILE * 2;
        } else {
          S._nearWorkshop = false;
        }
        /* v2.3.3016: a Wheel dungeon's mouth (game/wheelDungeons.js) */
        S._nearWheelDoor = wheelDoorAt(S);

        /* §PET — Pet House proximity on farm */
        if (S.currentZone === 'farm_home' && ZONES.farm_home._petHouse) {
          var pb = ZONES.farm_home._petHouse;
          S._nearPetHouse = P.x >= pb.x - TILE * 2 && P.x <= pb.x + pb.w + TILE * 2 && P.y >= pb.y - TILE && P.y <= pb.y + pb.h + TILE * 2;
        } else {
          S._nearPetHouse = false;
        }
        /* ═══ v2.3.3136: A BED ON YOUR FARM ═══
           The one your boots stand in reach of and its next step (the stick's
           picture, E, a tap), and a step under way -- its sounds, its end, or
           your walking away from it (game/farmWalk.js) */
        if (_steps) _steps.to(0, 6); tickFarmGround(S, Date.now()); if (_steps) _steps.to(6, 0);   /* v2.3.5341: the step `farm`; v2.3.7005: + the town's plots (game/townWork.js tickFarmGround: the farm's beds, then the town's; one call, so BroTown.jsx stays at its four-lines line once main's own three statements are in) */


        /* Revive harvested gather nodes whose respawnAt has elapsed.
           Each node keeps its original x/y/tier/etc.; we just flip
           alive back on and refill HP.  Effects renderer recreates the
           sprite next frame because the previous dispose nulled the
           _pixiSprite slot.

           Skipped when the server is authoritative -- the worker ticks
           its own respawn loop and broadcasts the revival via tick
           deltas; wsClient.js applies alive=true on the local node
           there.  Running both would race. */
        if (S.gatherNodes && !S._serverGatherNodes) {
          var _nowMs = Date.now();
          for (var _gi = 0; _gi < S.gatherNodes.length; _gi++) {
            var _gn = S.gatherNodes[_gi];
            if (!_gn.alive && _gn.respawnAt && _nowMs >= _gn.respawnAt) {
              _gn.alive = true;
              _gn.hp = _gn.maxHp;
              _gn.respawnAt = 0;
            }
          }
        }

        /* Detect nearest gatherable node.  Per-node proximity range
           scales with the node's sprite height so high-tier trees
           (112 * (1 + (tierStep-1) * 0.15) = up to ~262 px on tier
           41-50) are still reachable from the canopy area.  Was a
           fixed 100 px ceiling, which left some tall sprites visually
           in-range but proximity-out-of-range (user: "resources
           showing that have no menu to interact with it"). */
        /* v2.3.1448 (owner: "only when a user touches the resource on
           screen does the resource extraction menu pop up"): being NEAR
           a resource no longer opens the shell.  This scan now publishes
           S._proxNode — the closest resource actually within reach —
           which the desktop E key uses; the shell renders from
           S._nearNode, and only a TAP on the resource sets that (see
           _tapResourceAt).  The tapped node is held until it's harvested
           out, respawn-pending, or the player walks out of reach.
           v2.3.853: a lit campfire counts as a node here (Cook). */
        /* v2.3.7181: distance-first AABB rejection + hoisted tool checks in rpgSync.js */
        S._proxNode = findClosestGatherNode(S, hasGatherTool, nodeReachDist);
        /* ═══ v2.3.2245: DETECTED BY PERIMETER ═══
           Owner: "No resource extraction button in the middle of the screen
           or needing to tap on the resource ... Resource extraction will be
           detected by perimeter and contextual button will be tapped to
           begin harvest."  So S._nearNode -- what the E key and the button
           offer -- is the closest resource in reach again (S._proxNode),
           gated on owning the tool for it; the v2.3.1448 tap latch
           (_tapNode), the mid-screen shell and its per-frame re-anchoring
           are gone.  Hidden while a harvest is live, as before: you are
           already doing the thing it offers. */
        {
          var _pn = S._proxNode || null;
          if (_pn && _pn !== S._campfire && _pn.nodeType && !hasGatherTool(S.rpg, _pn.nodeType)) _pn = null;
          S._nearNode = S._extraction ? null : _pn;
        }
        if (S._nearNode !== promptNodeRef.current) {
          promptNodeRef.current = S._nearNode;
          setPromptNode(S._nearNode);
          /* v2.3.5006: a fishing spot in reach: the water under its cast and
             the reel's loop decoded ahead (data/sfxCache.js AHEAD_WHEN) */
          if (S._nearNode && S._nearNode.nodeType === 'fishSpot') { try { BT_AUDIO.sfxAhead('fishSpot'); } catch (_fa) { /* sound only */ } }
        }
        /* ═══ v2.3.2245: THE BUTTON'S FACE, STAMPED PER FRAME ═══
           The right button is contextual: ATTACK with a monster in the
           perimeter (or nothing at all), HARVEST with a resource in reach and
           no monster (control-redesign.md §5.10: Attack wins), and during a
           harvest the owner's gesture cue -- the painted tool strip playing
           at the thumb's own phase, a ring counting the wind-up down and then
           filling with reps.  Imperative DOM writes rather than React state
           because these change every frame while the loop already runs. */
        {
          var _lbl = rLabelRef.current, _ring = rRingRef.current;
          var _hint = rHintRef.current;   /* v2.3.2384 */
          var _ctxOn = ctxButtonsLive(); var _ctxHv = ctxHarvestLive(); var _ex = _ctxHv ? null : S._extraction;   /* v2.3.6550: in mode 5 the harvest is the button under the node's, and Attack wears none of it (card CT part 17); v2.3.6922: only with ?ctxharvest=1, Attack harvests again (card OG) */
          var _cands = S._targetCands || [];
          /* Priority (control-redesign.md §5.10, revised while building):
             a resource IN REACH beats a monster merely IN THE PERIMETER --
             standing at a node is a deliberate act, and monsters leave a
             harvester alone by rule (v2.3.1704); a HELD LOCK beats the
             node, because a lock is the more deliberate act of the two
             (tap the monster, or press Attack once before stepping up to
             the node).  The first cut let any monster within 220px win,
             and a snowman on the far side of a tree turned every chop
             into a swing.
             ═══ v2.3.2251: A LOCK IS NO LONGER A DELIBERATE ACT ═══
             Acquisition is automatic now, so `S.lockedTarget` is set whenever
             ANY monster is inside the perimeter -- which is exactly the "any
             monster within 220px wins" behaviour the paragraph above records
             as a bug, reintroduced through the back door.  Left as a bare
             lock test this would have suppressed the HARVEST button for good
             the moment a slime wandered past your tree.
             engagedStance is the intent test the bare lock used to stand in
             for: your thumb on the button, or a target you tapped. */
          var _lockHeld = engagedStance(S);
          /* ═══ v2.3.2270: A MONSTER IN THE PERIMETER BEATS A RESOURCE ═══
             Owner: "If you're near a lifeskill extraction point prioritize
             attacking nearby monsters instead of the contextual resource
             extraction (if it comes up)."

             The block below already CLAIMS this -- "ATTACK with a monster in
             the perimeter ... HARVEST with a resource in reach and no monster
             (control-redesign.md 5.10: Attack wins)" -- and did not do it.
             `engagedStance` is an INTENT test (your thumb is on the button, or
             you tapped this target), not a presence test, so a monster merely
             standing next to you left the button reading HARVEST: the exact
             case he is describing, where the thing about to hit you is not
             what the button offers.

             Presence, not candidacy.  S._targetCands is EMPTY for bow and
             staff by design (v2.3.2258 gated auto-acquisition to melee), so
             reading it here would have fixed this for swords only and left a
             ranged player still being offered a tree with a goblin on him.
             The scan is the same shape shieldButtonLive uses for the same
             question, over the same perimeter. */
          /* v2.3.7041: S._btnFree, the harvest's gate without a node (no lock, no monster near), kept for
             Attack beside a pine with no axe (game/nodeSeen.js pressWithoutTool); written with _monNear, in
             these lines, BroTown's being full (four-lines) and the _btnHarvest line pinned (context-button 6b) */
          var _monNear = (S._btnFree = !_lockHeld, false);
          if (S.monsters && S.player) {
            var _mR = DATA.TARGET_PERIMETER_PX || 220;
            for (var _mi = 0; _mi < S.monsters.length; _mi++) {
              var _mm = S.monsters[_mi];
              if (!_mm || !_mm.alive) continue;
              if (typeof _mm.curHp === 'number' && _mm.curHp <= 0) continue;
              var _mdx = _mm.x - S.player.x, _mdy = _mm.y - S.player.y;
              if (_mdx * _mdx + _mdy * _mdy <= _mR * _mR) { S._btnFree = !(_monNear = true); break; }
            }
          }
          S._btnHarvest = !!(S._nearNode && !_lockHeld && !_monNear);
          var _harvestCtx = S._btnHarvest && !_ctxHv;   /* v2.3.6922: _ctxHv */   /* v2.3.6550: today's condition stays S._btnHarvest (the button under the node reads it); Attack's look leaves it in mode 5 */
          /* ═══ v2.3.3105: WHEN A TAP WOULD JUMP, THE STICK SAYS SO ═══
             The owner, with their JUMP button picture: shown "on the right
             joystick" whenever a tap would jump.  Not while you harvest or
             stand at a resource, not while the right side has a job
             (rightTapBusy: a monster in the perimeter, a lock), not in the
             water (no jumping there).  It also keeps the stick PAINTED at rest
             (below), at the disc's own 0.5 rest with the arrow over it (the
             owner: "a semi transparent overlay on the existing disc"): the
             jump is always there to be had, as v2.3.3017's button always was --
             painted only, never pressable, so a thumb on it still reaches the
             stick's own zone, which is what jumps. */
          /* v2.3.3712: the same test now says the tap is FREE -- it attacks
             once (or does its act), and never jumps; the JUMP button jumps */
          var _tapFree = !_ex && !_harvestCtx && !rightTapBusy(S, Date.now()) && !(S._wheelSwim && S._wheelSwim.on)
            && !!(S.rpg && !(typeof S.rpg.hp === 'number' && S.rpg.hp <= 0))
            /* the coach's ATTACK lesson holds the disc up as the button it
               teaches (and a press on a held disc swings): the weapon, then */
            && !discHeld('R')
            /* ...and never while you ATTACK: the weapon then (attackingNow) */
            && !attackingNow(S, !!rJoyActive.current, Date.now());
          if (_lbl) {
            var _want;
            if (_ex) _want = (_ex.status === 'ready') ? ({ mining: 'PUMP', woodcutting: 'CHOP', fishing: 'REEL', cooking: 'FLIP' }[_ex.skill] || 'GO') : 'WAIT';
            else if (_harvestCtx) _want = 'HARVEST';
            else _want = 'ATTACK';
            if (_lbl.textContent !== _want) _lbl.textContent = _want;
            /* ═══ v2.3.3018: THE PICTURE SAYS IT; THE WORD SHOWS ONLY AS AN INSTRUCTION ═══
               The owner's mockup puts a picture on every control and a word on
               none (TouchControls' header).  So beside the word, the same
               three facts pick the picture: the weapon in your hand to attack
               (its Character-sheet picture -- an empty slot is fists, which
               swing like the sword), the resource's skill to harvest (the
               campfire is cooking), and NONE during a harvest, where the cue's
               mini tool is the picture and the word (WAIT, CHOP ...) is what
               to do.  Attribute writes, compared against the DOM like every
               stamp here, so a re-render heals on the next frame. */
            /* v2.3.6952 (card OG part 32): the chain below is game/gatherFace.js's rule now (the
               owner: "switched to sword icon though I was wielding staff"); this reads its inputs */
            var _icAct = null;
            /* v2.3.3105: the owner's JUMP button while a tap would jump (the
               same test the tap asks, game/tapJump.js) */
            /* v2.3.3105: ...or what the tap does here instead: a speech bubble
               beside a character, a door at a building's steps (a hall, a
               dungeon's mouth), the moon at the farm's bed -- the owner's
               "an icon that represents the action" (desktopControls
               interactKind, the E key's own chain) */
            /* v2.3.3712: ...and with no act here, no JUMP arrow any more: the
               tap attacks, so the stick wears the weapon in your hand below
               (the owner: "maybe just an attack in its place")
               v2.3.4105: and never the speech bubble -- the stick never
               talks; a tap on the person does */
            if (_tapFree) _icAct = _tapActIcon(S) || null;
            {
              /* v2.3.3105: the weapon in that slot, its bag picture -- the
                 owner: "when attacking it should show the weapon type
                 depending on what weapon is used" (controlSkin weaponDiscIcon) */
              var _slotNow = (S.rpg && S.rpg.activeSlot) || 'melee';
              var _wNow = !S.rpg ? null : _slotNow === 'ranged' ? S.rpg.rangedWeapon
                : _slotNow === 'staff' ? S.rpg.staffWeapon : S.rpg.weapon;
              var _wIc = weaponDiscIcon(_slotNow, _wNow);
            }
            var _gf = gatherFace({ on: !sw('toolface'), ex: !!_ex, harvest: !!_harvestCtx, node: S._nearNode, now: Date.now(),
              skill: _harvestCtx ? ((S._nearNode === S._campfire) ? 'cooking' : gatherSkillForNodeType(S._nearNode.nodeType)) : null,
              act: _icAct, weapon: _wIc, slot: _slotNow, thumb: !!rJoyActive.current });
            var _icWant = _gf.ricon;
            var _rdI = rJoyRef.current;
            if (_rdI && _rdI.getAttribute('data-ricon') !== _icWant) _rdI.setAttribute('data-ricon', _icWant);
            gatherFaceStamp(_rdI, _gf);   /* v2.3.6952: data-rweapon, data-rtool (game.css: the weapon's raised face, capped, under a tool) */
            var _showWant = _ex ? '1' : '0';
            if (_lbl.getAttribute('data-show') !== _showWant) _lbl.setAttribute('data-show', _showWant);
          }
          ctxButtonFrame(ctxBtnRef.current, S, { live: _ctxOn, harvest: _ctxHv, busy: !!(_lockHeld || _monNear), npcsHere: _npcZone(S.currentZone), shown: S._rBtnShown !== false });   /* v2.3.6550: the button under the one nearest thing (game/contextButton.js; card CT part 17) */
          /* ═══ v2.3.2760: THE CUE -- A MINI TOOL, STILL AND FLASHING UNTIL YOU MOVE ═══
             Owner: "before the player performs the gesture the starting spot of
             the cue should be static but flash.  An effect should show you
             which way the cue should move ... the cue was a mini sprite of the
             tool being used."
             gestureCueFace (gesturePose.js) owns every number; this only stamps
             them.  The phase is the CHASED value (_posF) the renderer has
             already written this frame -- the same number the character's
             frames come from -- so the tool under the thumb and the body move
             as one.  Until the first stroke it is 0 and the tool waits at the
             start of its track (idle: flashing, chevrons, a comet running the
             motion).  Every attribute write is guarded against its own last
             value: this runs every frame of every harvest, and a setAttribute
             on an SVG is a style invalidation even when the string is the same
             (the v2.3.2330 reason the ring caches its radius). */
          var _gPhase = null;
          if (_ex && _ex.status === 'ready') {
            _gPhase = Math.max(0, Math.min(0.9999,
              (_ex._posF != null) ? _ex._posF : (_ex.cueFrame01 || 0)));
          }
          if (_hint) {
            var _face = _gPhase != null ? gestureCueFace(_ex.skill, _gPhase, gestureIdle(_ex), Date.now()) : null;
            if (_face) {
              /* Addressed by data-cue, not by child index (v2.3.2384: the
                 track is drawn twice, dark under light). */
              if (_hint._btD !== _face.track) {
                var _trks = _hint.querySelectorAll('[data-cue="track"]');
                for (var _ti = 0; _ti < _trks.length; _ti++) _trks[_ti].setAttribute('d', _face.track);
                var _arws = _hint.querySelectorAll('[data-cue="arrows"]');
                for (var _ai = 0; _ai < _arws.length; _ai++) _arws[_ai].setAttribute('d', _face.arrows);
                _hint._btD = _face.track;
              }
              /* The sprite: which image, and which window of it, per skill. */
              var _spr = GESTURE_CUE_SPRITES[_ex.skill];
              if (_spr && _hint._btSkill !== _ex.skill) {
                var _sv = _hint.querySelector('[data-cue="sprite"]');
                var _im = _sv && _sv.firstChild;
                if (_sv && _im) {
                  _sv.setAttribute('viewBox', _spr.vb);
                  _im.setAttribute('href', _spr.url);
                  /* ...and the xlink spelling too: older iOS WebKit honours only
                     xlink:href on an SVG <image>, and iPhone Safari is the
                     primary platform (CLAUDE.md). */
                  try { _im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', _spr.url); } catch (e) { /* ignore */ }
                  _im.setAttribute('width', String(_spr.w));
                  _im.setAttribute('height', String(_spr.h));
                }
                _hint._btSkill = _ex.skill;
              }
              var _tool = _hint.querySelector('[data-cue="tool"]');
              if (_tool) {
                var _tf = 'translate(' + _face.tool.x.toFixed(1) + ' ' + _face.tool.y.toFixed(1) + ') rotate(' + _face.tool.deg.toFixed(0) + ')';
                if (_tool._btTf !== _tf) { _tool.setAttribute('transform', _tf); _tool._btTf = _tf; }
                var _top = _face.tool.op.toFixed(2);
                if (_tool._btOp !== _top) { _tool.setAttribute('opacity', _top); _tool._btOp = _top; }
                var _glw = _tool.firstChild;
                var _gop = _face.glow.toFixed(2);
                if (_glw && _glw._btOp !== _gop) { _glw.setAttribute('opacity', _gop); _glw._btOp = _gop; }
              }
              /* The chevrons: bright while teaching, a faint guide once you go. */
              var _aop = _face.idle ? '0.95' : '0.35';
              if (_hint._btAop !== _aop) {
                var _arws2 = _hint.querySelectorAll('[data-cue="arrows"]');
                for (var _aj = 0; _aj < _arws2.length; _aj++) _arws2[_aj].setAttribute('opacity', _aop);
                _hint._btAop = _aop;
              }
              var _cmt = _hint.querySelector('[data-cue="comet"]');
              if (_cmt) {
                for (var _ci = 0; _ci < _cmt.childNodes.length; _ci++) {
                  var _dot = _cmt.childNodes[_ci];
                  var _cd = _face.comet && _face.comet[_ci];
                  if (_cd) {
                    _dot.setAttribute('cx', _cd.x.toFixed(1));
                    _dot.setAttribute('cy', _cd.y.toFixed(1));
                    _dot.setAttribute('opacity', _cd.op.toFixed(2));
                  } else if (_dot.getAttribute('opacity') !== '0') _dot.setAttribute('opacity', '0');
                }
              }
              if (_hint.style.display !== 'block') _hint.style.display = 'block';
            } else if (_hint.style.display !== 'none') _hint.style.display = 'none';
          }
          if (_ring) {
            if (_ex) {
              var _c = _ring.firstChild;
              var _frac, _col;
              /* v2.3.2514: the two fractions come from extractionMeter01
                 (gesturePose.js) now, because the new bar above the
                 character's head shows the SAME wind-up and the same strokes.
                 Two meters on two copies of the arithmetic drift, and the
                 drift is the thing a player notices.  (v2.3.2956: that bar is
                 the node's HP bar now, and the strokes are this ring's alone.)  The ring's own
                 behaviour is unchanged: amber sweep for the wind-up, green
                 sweep for the strokes, each from 0. */
              var _m = extractionMeter01(_ex, Date.now());
              if (_ex.status === 'ready') { _frac = _m.reps; _col = 'rgba(89,191,145,.95)'; }
              else { _frac = _m.windup; _col = 'rgba(216,168,95,.55)'; }
              /* r = 40% of the box: circumference in the SVG's own units --
                 the box is square, so a percentage radius resolves against
                 its width; stamp the dash as a fraction of 2*pi*r in px. */
              /* v2.3.2330: clientWidth is a forced style recalc (on some frames a
                 layout flush), and this ran every frame of every harvest after
                 style writes on the ring's siblings, for a box whose size only
                 changes on resize.  Re-read at most once a second. */
              var _rnow = Date.now();
              /* v2.3.2336: show the ring BEFORE measuring it.  The v2.3.2330
                 1s cache read clientWidth while the ring was still
                 display:none from the idle frame before -- 0 -- so the 96
                 fallback was cached for the first second of every harvest
                 (landscape's 108px box drew an ~11% short pie).
                 v2.3.7191: (this note ended "One forced layout on the first
                 frame of a harvest is the intended cost".  Not since
                 v2.3.7181: the read is only ASKED for here, and made at the
                 top of the game's next frame (framePacer.js beforeDraw), so
                 it no longer lands among this frame's style writes.  What a
                 harvest pays now is its first frame drawn at the width last
                 read, 96 before any read: one frame, with the sweep at its
                 start.  Showing the ring first still matters: the read must
                 find it shown.) */
              if (_ring.style.display !== 'block') _ring.style.display = 'block';
              if (!_ring._rpxW || (_rnow - (_ring._rpxAt || 0)) > 1000) {
                _ring._rpxAt = _rnow;
                var _ringEl = _ring;
                beforeDraw(function () { if (_ringEl) _ringEl._rpxW = _ringEl.clientWidth || 96; });
              }
              var _rpx = (_ring._rpxW || 96) * 0.4;
              var _circ = 2 * Math.PI * _rpx;
              if (_c) {
                var _dash = (_circ * _frac).toFixed(1) + ' 9999';
                if (_c.getAttribute('stroke-dasharray') !== _dash) _c.setAttribute('stroke-dasharray', _dash);
                if (_c.getAttribute('stroke') !== _col) _c.setAttribute('stroke', _col);
              }
            } else if (_ring.style.display !== 'none') _ring.style.display = 'none';
          }

          /* ═══ v2.3.2246: THE DISCS SHOW THEMSELVES ═══
             Owner: "Hide the joystick overlays. Just show the left joystick
             when you're moving the character. Just show the right contextual
             button when there's input that can be interacted with."

             One resolver, here, because this is already the block that knows
             what the button's context IS -- the extraction, the node in
             reach, the held lock, the candidate list.  Deciding visibility
             anywhere else would be a second copy of that list, and the two
             would drift.

             THE LINGER.  Candidacy is a hard 220px test (targeting.js; the
             hysteresis ring guards the LOCK, not the list), so a monster
             pacing across the boundary would strobe the button on and off
             several times a second.  400ms of linger costs nothing -- the
             press still works the whole time it is up, because a candidate
             at 221px is still a candidate the moment you lean in -- and it
             turns a strobe into a fade.

             THE HOLDS.  ControlsTutorial and QuestCoach teach both controls
             in town, where neither has anything to do; they take a hold on
             the side they are ringing (game/controlVisibility.js) and the
             `||` below lets it through.  Without it the tour would draw its
             ring around an invisible control and every existing assertion
             would still pass, because a hidden box still measures.

             pointerEvents on the RIGHT DISC and not the box: the box is
             pass-through by design and a child's 'auto' beats a parent's
             'none', so the disc is the only place that can decline the tap. */
          var _now2 = Date.now();
          if (_ex || _harvestCtx || _lockHeld || _cands.length) S._rBtnLiveUntil = _now2 + 400;
          /* ═══ v2.3.2260: PRESSABLE IS NOT THE SAME FACT AS PAINTED ═══
             `_lockHeld` is engagedStance, which is TRUE the moment S.autoAttack
             is set -- and both rS and rJoyAim set it.  So merely pressing the
             ZONE lit the contextual deadline above, and for the 400ms linger
             after release the DISC was pointerEvents:'auto'.  A quick re-press
             whose thumb landed on the disc was then claimed by the button
             handlers, which do not steer: the cardinal-aim bug with a second
             door into it.
             This second deadline is the same context test with the bare
             autoAttack taken out -- a REAL monster lock rather than "a thumb is
             down somewhere on the right".  It is what decides whether the disc
             takes touches; the deadline above still decides whether it paints. */
          /* v2.3.3267: ...or one of your sparring clones (game/sparTargets.js):
             to your weapons a clone is a monster */
          var _monLock = !!(S.lockedTarget && (S.lockedTarget.type === 'monster' || S.lockedTarget.spar) && S.lockedTarget.ref);
          if (_ex || _harvestCtx || _monLock || _cands.length) S._rBtnPressUntil = _now2 + 400;
          /* ═══ v2.3.2260: THE FORCED-LIVE LINE IS GONE, AND THIS REPLACES IT ═══
             v2.3.2258 added `if (!autoAcquires(S)) S._rBtnLiveUntil = _now2 +
             400;` -- with a bow or staff the disc was pinned live on EVERY
             frame, because the game deliberately finds a ranged player no
             targets ("you must tap on the monster") and every other term is
             contextual.  The intent was right (a bow must be able to fire at
             range) and the effect was the owner's bug report: the one screen
             region a right thumb rests on became permanently the BUTTON, which
             does not steer, so the aim was never written and every shot left on
             one of four axes.

             The owner's own answer replaces it, and is better than either:
             "Make the joysticks both each appear when input is detected (or
             keep the right joystick appeared if the contextual button is
             active) then fade to disappearing after 2 seconds of no input."

             So the one boolean becomes THREE, because the old one was answering
             three different questions with the same value:

               PAINTED    context, OR a finger on this side, OR input in the
                          last JOY_FADE_MS, OR an onboarding hold.  This is the
                          owner's rule.
               PRESSABLE  context, OR an onboarding hold.  NOT recency: a disc
                          that takes touches merely because you touched nearby a
                          second ago is the swallowing bug again.  The hold term
                          is not optional -- QuestCoach hit-tests the disc's
                          centre with elementFromPoint and silently skips its
                          attack and special marks if the disc declines
                          (TRAPS §41), and the marks are what request the hold,
                          so losing it is a closed loop no test would catch.
               LIT        context only.  Recency here would light the button
                          brass for two seconds after any touch whether or not a
                          press would do anything -- inverting the exact
                          complaint v2.3.2251 exists to fix.

             A painted-but-unlit disc at its 0.5 resting opacity with a
             transparent border reads as a stick socket, which is what it is in
             that state.  A painted-and-LIT one that then declines your thumb
             would be a discoverability trap. */
          var _rHeld = !!rJoyActive.current; var _tbOn = twoButtonsLive();   /* v2.3.6542: on a touch screen, the two buttons' Attack is always on screen and pressable (card CT PR 3) */
          var _rCtx = (S._rBtnLiveUntil || 0) > _now2;
          var _rPressCtx = (S._rBtnPressUntil || 0) > _now2;
          var _rRecent = (S._rJoyLiveUntil || 0) > _now2;
          var _rOn = _tbOn || _rCtx || _rHeld || _rRecent || discHeld('R') || _tapFree;   /* v2.3.3105: the tap's picture (JUMP, talk, a door) at rest; v2.3.3712: the weapon for the JUMP */
          var _rPressable = _tbOn || _rPressCtx || discHeld('R');
          var _rLitCtx = _rCtx || discHeld('R');
          /* Two facts, ANDed, because either one alone can get stuck: the
             flag is cleared by handleJoystickEnd (bound to touchend AND
             touchcancel) and lTouchId by the same handler, but if the
             dual-joystick effect re-runs mid-touch its listeners come off
             with a touch still down and whichever half it was holding is
             never cleared.  ANDing fails in the safe direction -- a lost
             clear hides the disc rather than pinning it on the world, which
             is the thing being fixed. */
          /* v2.3.2260: + the input tail.  The HELD term stays first and stays
             load-bearing: handleJoystickMove fires on touchstart and on moves
             only, so a thumb that pushes the stick and then holds perfectly
             still emits no further events while the character keeps walking --
             a recency-only rule would fade the stick out mid-walk.  Held, then
             recent, then the weapon-preview window, then an onboarding hold.
             _lJoyPreviewUntil is deliberately NOT reused for the new tail: its
             350ms is tuned to the weapon-swap confirmation and its timer also
             hides the overlay text inside the disc, which is a different job. */
          /* v2.3.6927 (card OG part 39; the owner: "the left joystick makes a weird effect after using it then
             pausing there's an overlay of some kind"): in the controller the moving stick is shown only under a
             thumb -- no 2-s tail, no tour hold: the controller's resting stick is the stick at rest, and the
             pressed one left over it was the ghost (game/stickShow.js; `?stickclean=0` brings it back) */
          var _lOn = leftStickShown({ held: !!S._lJoyHeld && lTouchId.current !== null,
            recent: (S._lJoyLiveUntil || 0) > _now2,
            preview: (S._lJoyPreviewUntil || 0) > _now2, coach: discHeld('L') }, stickCleanLive());
          /* LEVEL-DRIVEN, COMPARED AGAINST THE DOM -- the same shape as the
             label / cue / ring stamps above (`if (_lbl.textContent !==
             _want)`), and for a reason worth writing down.  The first cut
             cached the answer on S and wrote the style only when its own flag
             flipped, which is wrong in this file: TouchControls is a React
             component whose JSX carries the RESTING values (box opacity 0,
             disc pointerEvents 'none'), so any re-render -- an orientation
             change is the obvious one -- re-stamps those over whatever the
             resolver had set, and a change-gated resolver never notices.  A
             live button would have gone painted-but-dead until the next time
             its context happened to change.  Reading the
             element's own inline style makes a React reset self-healing on the
             next frame, at the cost of one string compare each. */
          var _rw = rWrapRef.current;
          var _rWant = _rOn ? '1' : '0';
          if (_rw && _rw.style.opacity !== _rWant) _rw.style.opacity = _rWant;
          /* ═══ v2.3.3407: ON A COMPUTER THE BUTTON COMES BACK FOR THE HARVEST ═══
             The owner: "I don't think you can harvest lifeskills right now on
             the computer."  game.css hides this whole box under pointer:fine,
             and with it the cue that teaches the gesture and the ring that
             counts it -- so a computer's harvest stopped at a full bar with
             nothing on screen to say what came next (gesturePose.js
             DESK_GESTURE_HINT).  `data-harvest` while one runs brings the box
             back there (game.css; on a phone it is shown anyway), and over it
             a line in words while the window is open: drag the way the arrows
             go with the mouse, or hold E.  Not over a locked try, which asks
             for nothing.  DOM-compared like every stamp here. */
          var _hvWant = _ex ? '1' : null;
          if (_rw && _rw.getAttribute('data-harvest') !== _hvWant) {
            if (_hvWant) _rw.setAttribute('data-harvest', _hvWant); else _rw.removeAttribute('data-harvest');
          }
          if (_rw) {
            var _dh = _rw._btDeskHint;
            if (!_dh || _dh.parentNode !== _rw) _dh = _rw._btDeskHint = _rw.querySelector('.bt-rjoy-deskhint');
            if (_dh) {
              var _dhText = (_ex && _ex.status === 'ready' && !_ex.locked) ? (DESK_GESTURE_HINT[_ex.skill] || '') : '';
              /* v2.3.4196: the first FIRST_HINTS harvests say "Now ..." on a phone too (a harvest counted once, as its window first opens) */
              var _dhFirst = '0';
              if (_dhText) {
                if (_rw._btHintEx !== _ex) {
                  _rw._btHintEx = _ex;
                  try { var _hn = (Number(localStorage.getItem('bt_harvestHints')) || 0) + 1; localStorage.setItem('bt_harvestHints', String(_hn)); _rw._btHintN = _hn; } catch (e) { _rw._btHintN = 99; }
                }
                if (_rw._btHintN <= FIRST_HINTS) { _dhFirst = '1'; if (!fineInput()) _dhText = PHONE_GESTURE_HINT[_ex.skill] || _dhText; }
              }
              if (_dh.textContent !== _dhText) _dh.textContent = _dhText;
              var _dhShow = _dhText ? '1' : '0';
              if (_dh.getAttribute('data-show') !== _dhShow) _dh.setAttribute('data-show', _dhShow);
              if (_dh.getAttribute('data-first') !== _dhFirst) _dh.setAttribute('data-first', _dhFirst);
            }
          }
          var _rd = rJoyRef.current;
          var _peWant = _rPressable ? 'auto' : 'none';   /* v2.3.2260: PRESSABLE, not painted */
          if (_rd && _rd.style.pointerEvents !== _peWant) _rd.style.pointerEvents = _peWant;
          /* ═══ v2.3.2251: AND IT LIGHTS UP ═══
             Owner: "The attack button isn't lit up when it becomes available
             (font hard to see)."  Availability moved the WRAP's opacity and
             nothing else, so the button arrived wearing the 0.5 resting
             opacity it inherited from the joystick it replaced -- a faint
             disc with faint text on it, exactly as described.

             Three writes, all inline and DOM-compared like the stamps above,
             so a React re-render self-heals on the next frame:
               opacity      0.5 at rest -> 1 when a press would do something
               borderColor  transparent -> brass, so the disc has a lit EDGE
               boxShadow    a hard brass spread ring, zero blur (LANTERN-SLATE
                            §World HUD: "no blur anywhere")
             Brass for a resource or a plain swing, the brighter focus tone
             when there is something to hit -- so "there is a monster in
             reach" and "you are standing at a tree" do not look identical.
             NOT background-color: base.webp is opaque, so a fill would paint
             under the sprite and never be seen. */
          /* v2.3.2260: LIT is context-only (see the three-way note above) -- a
             disc lit by recency would promise a press that does nothing.
             v2.3.3018: the `_lit` flag that lived here (lit context minus an
             onboarding hold) fed only the brass border, which went with the
             skin; data-rstate below reads _rLitCtx and _ghost directly. */
          var _hot = _rLitCtx && (_cands.length || _lockHeld) && !_ex && !_harvestCtx;
          /* The press ladder still owns the dip while a thumb is down (0.92,
             v2.3.1236), so the resolver must not fight it every frame -- it
             writes the RESTING value only, and 'resting' is 1 now rather than
             the old faint 0.5.  handleRBtnRelease's own 0.5 write went with
             this change; the resolver is the one place that decides. */
          /* v2.3.2260: ...and so does the sprite's own step on the ladder.  A
             painted-but-unlit disc sits at its 0.5 rest value, which is what
             the joystick base it replaced always looked like. */
          var _opWant = !_rLitCtx ? '0.5' : (rJoyActive.current ? '0.92' : '1');
          if (_rd && _rd.style.opacity !== _opWant) _rd.style.opacity = _opWant;
          /* ═══ v2.3.2263: SEE-THROUGH WHILE THERE IS SOMETHING TO FIGHT ═══
             Owner: "Attack button sometimes covers monster ... maybe 50%
             transparency during active combat?"  Only the painted metal fades
             (TouchControls' rBodyRef layer) -- the label, the lit edge and the
             ring are siblings above it and keep full strength, so this does not
             undo v2.3.2251's "the attack button isn't lit up ... font hard to
             see".  See the note on the layer itself.
             `_hot` is already exactly "a monster is in play": it is the term
             that paints the button's brighter focus tone, so the button goes
             see-through in the same frames it goes hot and in no others -- a
             HARVEST press, which covers a tree rather than a monster, is left
             opaque.  0.45 rather than the suggested 0.5 because the metal sits
             on a dark well: measured against the sprite, half strength still
             reads as a solid disc over foliage. */
          /* v2.3.2264: ...and it goes WARM in the same frame, because a faded
             control is the universal look of a disabled one and the owner read
             it that way immediately.  Transparency says "you can see through
             me", colour says "I am live"; the disc needs to say both at once.
             One stamp, same change-gated pattern as every write around it. */
          /* ═══ v2.3.2472: A FOURTH STATE -- OUTLINE, WHILE A MONSTER IS UNDER IT ═══
             Owner (C1, backlog §2.4): the attack disc should ghost to an
             outline when a monster is actually behind it.

             v2.3.2263 already fades the disc's metal to 0.45 whenever `_hot`,
             which is "a monster is in play" -- a proxy, and a coarse one: the
             button dims through whole fights in which it is covering nothing
             but grass, and it still hides the one slime that walks under it.
             This is the real question instead, asked per frame: does any LIVE
             monster project inside the disc's box?

             THE PROJECTION IS THE RENDERER'S OWN, not a re-derivation:
             `screen = (world - camera) * S._worldScaleX/Y` (v2.3.1090's
             tap-to-lock, v2.3.1756's mouse aim -- both incidents were an
             inverse of this transform written slightly differently).  The body
             CENTRE is used rather than the feet, through the same
             DATA.monsterBodyY table the tap path uses, or a tall monster would
             stop counting while its head was still squarely over the button.

             MEASURED AGAINST THE CANVAS, not the viewport.  The disc is a fixed
             DOM element in viewport coordinates and the projection above lands
             in canvas coordinates; in LANDSCAPE the two differ by --world-x
             (game.css offsets .brotown-wrap), so subtracting the canvas's own
             rect is what makes this correct sideways as well as upright.  Both
             rects come from getBoundingClientRect, which is layout truth rather
             than an assumption about either offset -- and they are cached for
             400ms, because this runs every frame and a rect read forces layout.

             PAD: the box is grown by GHOST_PAD so a monster whose sprite laps
             onto the button counts before its centre does.  A blue slime's body
             is about 36px across on screen; half of that is the honest figure.

             It drops the painted METAL only.  The lit border, the label and the
             ring are siblings above it (v2.3.2263's layer split) and keep full
             strength, so the button still reads as a button -- this is the same
             rule v2.3.2251 and v2.3.2264 were both written to protect. */
          var _ghost = false;
          if (_rd && _rOn && S.monsters && S.camera) {
            var _grc = S._discRect;
            if (!_grc || _now2 - (S._discRectAt || 0) > 400) {
              S._discRectAt = _now2;
              var _rdEl = _rd;
              beforeDraw(function () {
                if (!_rdEl || !canvasRef.current) return;
                var _drb = _rdEl.getBoundingClientRect();
                var _cvb = canvasRef.current.getBoundingClientRect();
                if (_drb.width > 1 && _cvb && _cvb.width > 1) {
                  S._discRect = {
                    l: _drb.left - _cvb.left - GHOST_PAD, r: _drb.right - _cvb.left + GHOST_PAD,
                    t: _drb.top - _cvb.top - GHOST_PAD, b: _drb.bottom - _cvb.top + GHOST_PAD,
                  };
                } else { S._discRect = null; }
              });
            }
            if (_grc) {
              var _gsx = S._worldScaleX || 1, _gsy = S._worldScaleY || 1;
              var _gcx = S.camera.x, _gcy = S.camera.y;
              for (var _gi = 0; _gi < S.monsters.length; _gi++) {
                var _gm = S.monsters[_gi];
                if (!_gm || !_gm.alive) continue;
                if (typeof _gm.curHp === 'number' && _gm.curHp <= 0) continue;
                var _gwx = (typeof _gm.renderX === 'number' && isFinite(_gm.renderX)) ? _gm.renderX : _gm.x;
                if (typeof _gwx !== 'number' || !isFinite(_gwx)) continue;
                var _gpx = (_gwx - _gcx) * _gsx;
                if (_gpx < _grc.l || _gpx > _grc.r) continue;
                var _gpy = (DATA.monsterBodyY(_gm) - _gcy) * _gsy;
                if (_gpy >= _grc.t && _gpy <= _grc.b) { _ghost = true; break; }
              }
            }
          }
          S._discGhost = _ghost;   /* probe: __btDiscGhost, mp-joyfade / mp-btnlayout */
          var _bodyWant = _ghost ? '0.08' : (_hot ? '0.45' : '1');
          var _rb = rBodyRef.current;
          if (_rb && _rb.style.opacity !== _bodyWant) _rb.style.opacity = _bodyWant;
          /* ═══ v2.3.3018: THE LOOK IS AN ATTRIBUTE NOW ═══
             The disc wears controlSkin (the owner's mockup): a gold ring round
             a brown face, the picture on the knob.  Its four looks -- idle
             (painted, nothing to press), lit, hot, ghost -- are one attribute
             game.css follows, in place of the sprite swap and the brass border
             these lines stamped (TouchControls' header has the table).  The
             attribute also reads back exactly as written, which the gradient
             strings never did: the DOM re-spells a stamped gradient, so their
             compare never matched and they were rewritten every frame.
             The fades stay inline stamps: the face (above) and now the knob,
             which carries the PICTURE -- it fades only for the ghost, because
             in a fight the picture is what you read the button by (v2.3.2263's
             "still read ATTACK on it", with a sword where the word was). */
          var _rk2 = rKnobRef.current;
          var _knobWant = _ghost ? '0.45' : '1';
          if (_rk2 && _rk2.style.opacity !== _knobWant) _rk2.style.opacity = _knobWant;
          /* v2.3.2472: ...and an outline needs an OUTLINE.  A ghosted disc keeps
             its lit ring even in the frames the lit rule would have hidden it,
             or the control would vanish entirely rather than going see-through.
             v2.3.3018: idle is the 0.5 rung exactly (!_rLitCtx: painted by
             recency alone, nothing to press), so it wears the sheet's
             Disabled.  An onboarding hold with nothing in reach -- the coach
             teaching the button in town -- is full strength and pressable but
             never wore the brass border (it excluded the hold); it wears
             Normal, not the grey, or the coach would ring a button that looks
             switched off. */
          var _stWant = _ghost ? 'ghost' : (!_rLitCtx ? 'idle' : (_hot ? 'hot' : 'lit'));
          if (_rd && _rd.getAttribute('data-rstate') !== _stWant) _rd.setAttribute('data-rstate', _stWant); if (_rd && _tbOn) discLook(_rd, S);   /* v2.3.6542: the two buttons' Attack wears the latch (data-latch: game.css's bevel) */
          /* The sheet's Pressed: a thumb on this side (the same fact the 0.92
             step of the opacity ladder reads). */
          var _prWant = facePressed(!!rJoyActive.current);   /* v2.3.6952: game/gatherFace.js (a thumb, never the empty well) */
          if (_rd && _rd.getAttribute('data-pressed') !== _prWant) {
            if (_prWant) _rd.setAttribute('data-pressed', _prWant); else _rd.removeAttribute('data-pressed');
          }
          var _lw = lWrapRef.current;
          var _lWant = _lOn ? '1' : '0';
          if (_lw && _lw.style.opacity !== _lWant) _lw.style.opacity = _lWant;
          /* The one EDGE, and it stays an edge: the button going away under a
             thumb that is still holding it (the last monster died) has to let
             go of the attack, or autoAttack stays latched on a control that is
             no longer there. */
          /* v2.3.2260: ...and NOT while a finger is still on this side.  With the
             forced-live line gone this guard became reachable for bow and staff
             for the first time, and it clears S._aiming -- which under the old
             fire-site chain was precisely how a steady, motionless aim reverted
             to a cardinal shot.  The aim ladder no longer falls that far, but
             stripping autoAttack out from under a thumb that is still holding
             it is wrong on its own terms.  _rHeld is the term that keeps it
             honest; the original case it was written for (the last monster dies
             under a held thumb) still fires the moment the thumb lifts. */
          if (!_rOn && !_rHeld && S._rBtnShown && S.autoAttack) { S.autoAttack = false; S._aiming = false; }
          S._rBtnShown = _rOn;
          S._lJoyShown = _lOn;
          /* v2.3.2246: the probe, in the house style (__btShieldBtn,
             __btCtlTutSteps).  "The disc is dark" and "the disc is painted"
             each have several possible reasons and a screenshot names none of
             them -- a left disc up with no thumb on it is a coach mark
             holding it, not a broken resolver, and a test that could not tell
             those apart would have to guess (TRAPS §28). */
          if (typeof window !== 'undefined' && !window.__btDiscVis) {
            window.__btDiscVis = function () {
              var s2 = stateRef.current || {};
              return { L: { shown: !!s2._lJoyShown, thumb: !!s2._lJoyHeld,
                            preview: (s2._lJoyPreviewUntil || 0) > Date.now() },
                       R: { shown: !!s2._rBtnShown, liveMs: Math.max(0, (s2._rBtnLiveUntil || 0) - Date.now()),
                            cands: (s2._targetCands || []).length,
                            lock: !!(s2.lockedTarget && s2.lockedTarget.ref),
                            node: !!s2._nearNode, ex: !!s2._extraction,
                            /* v2.3.2472: the ghosting rule -- whether a monster
                               is currently projecting under the disc, and the
                               canvas-space box it was tested against.  "The
                               disc is see-through" has two causes now (_hot and
                               this) and a screenshot cannot tell them apart. */
                            ghost: !!s2._discGhost, ghostRect: s2._discRect || null },
                       holds: discHoldProbe() };
            };
          }
        }

        /* v2.3.853: firemaking → campfire lifecycle.  Firemaking is a one-shot
           animation (set when a log is lit from the Bag); when it finishes,
           light a campfire at the player.  Campfires burn out after ~45s. */
        if (S._firemaking && Date.now() >= S._firemaking.doneAt) {
          var _fm = S._firemaking;
          S._firemaking = null;
          /* ═══ v2.3.2846: THE FIRE IS LIT AT YOUR BOOTS, BESIDE YOU ═══
             A campfire's (x, y) is its GROUND point: the vector fire drew its
             base there and the cook figure plants its feet beside it.  It used
             to be your position +6 -- your HIPS (the body is frame-centred; its
             boots are standFootDy() lower), so the fire stood 46 px behind your
             feet and was hidden by your own body until you walked off.  Now it
             is lit where the fire-lighting strip leaves its burning log: on the
             ground at your boots, a stride to your left, so you end the strike
             standing beside your fire rather than in it or in front of it. */
          /* v2.3.3666: where the light's own fire has burned since the strike
             (fm.fx/fy, worked out by fireLightSpot when you struck: the same
             spot as before), so the campfire takes that fire over in place --
             campfireFx adopts it.  A record written without them (a test) is
             placed the same way here. */
          var _cfSpot = (isFinite(_fm.fx) && isFinite(_fm.fy)) ? { x: _fm.fx, y: _fm.fy } : fireLightSpot(S.currentZone, _fm.x, _fm.y - 6);
          var _cfX = _cfSpot.x;
          var _cfY = _cfSpot.y;
          S._campfire = {
            x: _cfX, y: _cfY, nodeType: 'campfire', alive: true,
            /* ═══ v2.3.1748: THE FIRE REMEMBERS WHERE IT WAS LIT ═══
               Owner: "we made a fire in the frost zone level and it appeared
               in worldview too even when we didn't make one there."
               A campfire is a client-local prop with no server state, so it
               cannot have come from the other player — it was THIS player's
               own fire following them through the exit.  Nothing recorded a
               zone on it, the renderer never asked, and no zone-change path
               cleared it, so for the rest of its 45s it redrew at the same
               absolute world coordinates on whatever map you walked onto.
               Not merely cosmetic: it stays in the tap-hit list and the
               proximity prompt, so you could cook in the World View on a fire
               lit in Frost Ridge. */
            zone: S.currentZone,
            litAt: Date.now(), expiresAt: Date.now() + 45000,
            name: 'Campfire', spotName: 'Campfire', gatherLvl: 1, skill: 'cooking', emoji: '🔥',
          };
          /* v2.3.3343: the fire catching ('campfire') -- since v2.3.3666 played as
             the flame catches at the strike (the light's start, below), not here
             half a second later over a fire already burning */
          /* ═══ v2.3.1753: AND TELL THE OTHER PLAYERS ═══
             Owner: "yes make both peers see a campfire."
             Until now a campfire existed only on the client that lit it, so a
             watcher saw someone crouch, stand up, and then cook over bare
             ground — which is most of what "cooking looked wrong" was.
             This needs NO server change: `type:'broadcast'` already has a
             channelShim passthrough (wsClient.js) and the worker relays
             unknown events room-wide by design, which is the same path
             player_swing / player_dodge / emote already take.  It is
             therefore NOT a privileged event — clients legitimately emit it,
             exactly like a swing.
             Zone rides along in the payload because the relay is room-wide;
             the receiver drops anything from another zone (gameEvents), the
             same rule v2.3.1748 had to add for four other effects. */
          try {
            if (S.channel) act('campfire_lit', {   /* v2.3.5192: through the action door (actions.js) */
            id: S.myId, x: _cfX, y: _cfY, zone: S.currentZone, expiresAt: S._campfire.expiresAt,   /* v2.3.2846: the fire's own ground point */
          });
          } catch (e) {}
        }
        /* v2.3.1431 (owner: "the minnow isn't getting cooked"): the fire
           must NOT burn out mid-cook.  Since v2.3.1416 the cook window
           holds until the flip (no timeout), so a leisurely cook easily
           outlived the flat 45s fuse — the campfire died under the pan
           and the extraction silently cancelled (flip did nothing).
           While a cooking attempt is active, keep pushing the fuse
           ~15s ahead; it starts burning down only once the cook ends,
           leaving time to start the next one. */
        if (S._campfire && S._extraction && S._extraction.skill === 'cooking') {
          var _cfKeepAlive = Date.now() + 15000;
          if (S._campfire.expiresAt < _cfKeepAlive) S._campfire.expiresAt = _cfKeepAlive;
        }
        /* ═══ v2.3.2917: ...AND SO MUST A PEER'S, ON YOUR SCREEN ═══
           Owner: "check all other broadcasted player animations to make sure
           they match what your character does client side."
           The rule above keeps the COOK's own fire lit while they cook, but it
           never reached anyone watching: their copy (S._peerCampfires, from
           campfire_lit) kept the 45 s fuse it was lit with, and CampfireFx
           deletes it when that runs out -- so a peer cooking past 45 s did it
           over bare ground on everybody else's screen while their own fire
           burned on.  Same rule, on the watcher's side: while a peer's relayed
           harvest code says they are cooking, their fire's fuse is pushed the
           same 15 s ahead.  They can only cook at their own fire (the tap list
           holds S._campfire alone), so their entry is the one under the pan. */
        if (S._peerCampfires && S._peerCampfires.size && S.others) {
          var _pcfKeepAlive = Date.now() + 15000;
          S._peerCampfires.forEach(function (_pcf, _pid) {
            var _po = S.others[_pid];
            if (_pcf && _po && _po._ex === 'cook' && _pcf.expiresAt < _pcfKeepAlive) _pcf.expiresAt = _pcfKeepAlive;
          });
        }
        if (S._campfire && Date.now() > S._campfire.expiresAt) {
          S._campfire.alive = false;   // so an in-progress cook cancels
          S._campfire = null;
        }

        /* v2.3.229: extraction state machine tick. Replaces the modal
           minigames. Transitions waiting -> ready when the variable
           open delay elapses; ready -> missed when the swipe window
           closes; cancels silently if the player walks beyond
           EXTRACT_CANCEL_R. Success is fired from the swipe handler
           in ExtractionSwipeLayer (Phase 3). */
        if (S._extraction) {
          var _ex = S._extraction;
          var _exNow = Date.now();
          /* v2.3.253: prefer the stored node reference, fall back to
             id lookup for server-replaced node arrays. */
          var _exNode = (_ex.nodeRef && _ex.nodeRef.alive) ? _ex.nodeRef
                       : (S.gatherNodes && _ex.nodeId
                          ? S.gatherNodes.find(function (n) { return n.id === _ex.nodeId; })
                          : null);
          if (!_exNode || !_exNode.alive) {
            /* Node disappeared (server depleted, zone changed) — silent cancel. */
            harvestTo(S, null, 'lost');   /* v2.3.5219: through the harvest's page door */
          } else {
            /* v2.3.843: the walk-away cancel radius must be at least the
               range the prompt let you START from, or chopping/fishing
               self-cancels on the very next tick (owner: "the button does
               nothing").
               v2.3.1450: so it now asks the reach test ITSELF, with a
               slack ring on top, instead of re-deriving a second radius
               that could drift out of step with it.  This is what keeps
               the perimeter-based reach safe: a chop started while
               standing on the canopy stays alive there. */
            /* v2.3.1500 (owner): "disable whatever lifeskill animation is
               happening when the player tries to walk away — this should
               cancel it".  Cancels on the INPUT, not on the distance: the
               radius check below only fired once you had actually travelled
               EXTRACT_CANCEL_R, so pushing the stick left you jogging on the
               spot mid-swing until you cleared it.  Threshold rather than
               >0 because the value is joystick strength, which ramps from 0
               at the edge of the 12px deadzone — a resting thumb must not
               abort a harvest.  Both cancels stay: this one for deliberate
               movement, the radius one for anything else that displaces you
               (knockback, a dodge roll, a server correction). */
            if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
              harvestTo(S, null, 'walk');   /* v2.3.5219: through the harvest's page door */
            } else if (nodeReachDist(S, _exNode, EXTRACT_CANCEL_R) == null) {
              /* Walk-away cancel — no XP, no node damage, no popup. */
              harvestTo(S, null, 'walk');   /* v2.3.5219: through the harvest's page door */
            } else {
              /* v2.3.2956: the gathering hits land first (each on its swing's
                 blow), so the node always reads 0 by the time the cue appears.
                 With hits, windowOpensAt is a beat after the last one
                 (applyGatherHits, GATHER_HIT_SETTLE_MS); before the plan lands
                 it is Infinity, so nothing below fires early. */
              if (_ex.hits) tickGatherHits(S, _ex, _exNode, _exNow);
              /* v2.3.5219: the window opens through the harvest's page door (waiting -> ready, in place) */
              if (_ex.status === 'waiting' && _exNow >= _ex.windowOpensAt && harvestTo(S, null, 'open')) {
                _ex.readyAt = _exNow;   /* v2.3.2956: when the window really opened -- mp-gatherhits holds it against the last hit */
                /* v2.3.2761 (owner: sounds for the specific actions): for fishing
                   the window opening IS the bite -- a fish on the hook, now reel. */
                if (_ex.skill === 'fishing') { try { if (BT_AUDIO.play) BT_AUDIO.play('fish-on-hook', { vol: 0.65 }); } catch (e) {} }
                /* v2.3.3572: and for the rest NOTHING -- v2.3.3343's "small
                   bright tick" (cue gatherReady, sword-hit2 at 1.6x) was the
                   owner's "splat sound when the ore is ready for the gesture
                   cue (reaches 0hp) ... it needs to be removed".  The rock,
                   tree or pan at 0 and the cue on screen say it; the swings'
                   own strikes lead up to it (mp-gatherquiet). */
              }
            }
            /* v2.3.1416 (owner: "all resources NOT have a time out window
               — it'll just stay on the phase where the resource can be
               harvested; moving away etc cancels it").  The 'ready ->
               windowClosesAt' expiry branch is GONE: no "Fish escaped" /
               "Missed" node depletion, no cooking burn-by-timer.  The
               ready phase (and the character's harvesting animation, which
               loops from the cue renderer) holds until the gesture
               completes or one of the real cancels fires — walk-away
               above, node death/zone change, or starting a different
               extraction.  windowOpensAt (the wind-up) is unchanged; the
               server's late-strike coercion is relaxed in lockstep
               (gathering.js). */
          }
        }

        /* §KB — Detect nearest interactable NPC (for E-key on desktop) */
        S._nearNpc = null;
        if (S.npcs && _npcZone(S.currentZone)) {   /* v2.3.2975: and the Wheel's Brotown */
          /* v2.3.1717: 60 -> 90.  A judge on a fresh character could not talk
             to Mayor Bro at all.  Measured: E works at 55px and dies by 65,
             which is under two tiles -- standing what LOOKS like next to him
             was out of range, and the refusal is silent, so it reads as a
             broken NPC rather than "step closer".  90 is ~2.8 tiles, still
             well inside the 110px latch-release radius so the open/close
             hysteresis is unchanged. */
          var closestNpcDist = 90;
          S.npcs.forEach(function (npc) {
            if (!npc.alive) return;
            var nd = Math.sqrt(Math.pow(npc.x - P.x, 2) + Math.pow(npc.y - P.y, 2));
            if (nd < closestNpcDist) {
              closestNpcDist = nd;
              S._nearNpc = npc;
            }
          });
        }

        /* ═══ v2.3.1701: QUEST GIVERS OPEN ON PROXIMITY ═══
           PUT AWAY since v2.3.3583, the owner's "tap only instead of proximity
           based": it runs only with `?npcprox` (NPC_PROX_OPENS, with the
           owner's words, at module scope).  Kept whole, latch and all, for
           that switch.
           Owner: "make the quest dialog with mayor bro pop up when you get in
           close proximity to him instead of needing to tap him it's finicky
           right now needing to tap him."  Landing a thumb on a 30px NPC while
           the camera moves is the finicky part; walking up to him is not.

           The tap path is UNCHANGED and still works — this is an addition.

           NOTE THE DELIBERATE CONTRAST WITH RESOURCE NODES: those are
           tap-only ON PURPOSE (v2.3.1448, owner: "only when a user touches
           the resource on screen does the resource extraction menu pop up"),
           which is why S._nearNode is fed from S._tapNode and not from
           proximity.  This changes quest-giver NPCs only.

           THE LATCH is the whole design.  Opening on "is he near" alone
           re-opens the dialogue on the very next frame after it is dismissed,
           so the player can never walk away from him — the panel becomes a
           trap rather than a convenience.  So: open ONCE on approach, then
           hold the latch (S._npcProxLatch) until the player has left a LARGER
           radius.  Hysteresis, not one radius: a single threshold flickers
           for anyone standing on the boundary.  Both the TAP and the E-key
           paths arm the same latch, so closing a dialogue you opened yourself
           does not immediately get one back either.

           Radii from his on-screen footprint: the tap target is 30px and
           TILE is 32, so OPEN is ~1.75 tiles (you are standing with him) and
           CLEAR ~3.4 tiles (you have plainly walked off). */
        {
          /* ═══ v2.3.1884: THE LATCH HOLDS A SITUATION, NOT JUST AN NPC ═══
             Owner: "Walking up to claim the quest reward after completing
             'into the blue' doesn't pop up automatically when walking close
             to mayor bro.  Make it so that it does."

             Three readings of that were possible, so all three were MEASURED
             before anything changed (mp-questclaim), and only one was broken:
               A. approaching him with a claimable reward  — already worked
               B. the same, after a zone round trip        — already worked
               C. the reward becoming claimable while you
                  are already standing next to him         — BROKEN

             (C) is the fix.  The latch held the NPC and nothing else, so once
             it had shown you anything about Mayor Bro it stayed armed until
             you left a 110px radius.  "You have already seen this NPC" is not
             the same claim as "you have already seen this NEWS", and a quest
             turning claimable is new news.  It now holds { npc, ready } and
             releases on ONE transition: not-ready -> ready.

             ONE transition, not any change, and THAT IS LOAD-BEARING.  The
             first cut of this released on any change of quest/status, which
             also fires on active -> turnedIn -> next quest offered — so
             handing in a quest while stood on him re-opened the panel with
             the next offer the instant you closed it.  That is the v2.3.1701
             trap wearing a different hat, and mp-questline caught it: three of
             its equip assertions failed because the re-opened dialogue was
             sitting over the gear it was trying to tap.  Ready is the only
             news the player is standing there FOR.

             What this deliberately does NOT do is re-open a claim you
             dismissed while standing still.  That is the frame-after-frame
             re-open the latch exists to prevent, and mp-questprox asserts it.
             Recovering a dismissed panel is a step out and back, which the
             90px release below makes cheap.

             NPC_PROX_CLEAR 110 -> 90.  Not a new number: 90 is the radius
             _nearNpc already uses to decide who you are standing next to
             (raised from 60 at v2.3.1717 for this same family of complaint),
             so the latch now lets go at the same distance the game stops
             considering him nearby.  56 open / 90 release still leaves ~1
             tile of hysteresis, so nobody on the boundary flickers. */
          /* ═══ v2.3.1886: WALKING UP TO HIM MEANS 90px, NOT 56 ═══
             Owner: "Created a new character and first quest didn't trigger by
             walking up to mayor bro.  It should activate by proximity."

             Measured before changing anything, by sweeping the distance: the
             dialogue opened at 40 and 56px and was DEAD from 64px out.  A hard
             cliff at 56 — under two tiles, TILE being 32.

             This is v2.3.1717's incident, in the one place that pass did not
             reach.  That note reads: "A judge on a fresh character could not
             talk to Mayor Bro at all.  Measured: E works at 55px and dies by
             65, which is under two tiles — standing what LOOKS like next to
             him was out of range, and the refusal is silent, so it reads as a
             broken NPC rather than 'step closer'."  It raised the DETECTION
             radius 60 -> 90 and stopped there; the proximity opener, added
             later at v2.3.1701, wrote its own 56 and inherited the bug.  So a
             player standing 60-90px away — close enough that the game calls
             Mayor Bro their nearest NPC, close enough for the tap and the
             E-key to work — got nothing from walking up.  Silently, again.

             90 is not a new number: it is exactly _nearNpc's radius, so "he
             is the NPC you are standing with" and "walking up to him opens
             his quest" are now the same statement rather than two thresholds
             that can drift apart.  That is what stops this recurring a third
             time.

             CLEAR 90 -> 125 to keep the hysteresis: it must exceed OPEN or
             anyone on the boundary flickers, and 35px (~1 tile) is the same
             margin the old 56/90 pair had.  This does cost some of what
             v2.3.1884 bought — recovering a panel you dismissed is a longer
             step now — but an opener that does not fire when you walk up is
             the worse failure of the two, and it is the one that was
             reported. */
          /* v2.3.2305: NPC_PROX_OPEN / NPC_PROX_CLEAR are module-scope now -- the
             tap path needs the same reach and could not see a local. */
          var _px = S.player ? S.player.x : 0, _py = S.player ? S.player.y : 0;
          var _latched = S._npcProxLatch || null;
          var _pn = S._nearNpc;
          /* Resolved BEFORE the latch check so the latch can be compared
             against it.  One small table walk per frame. */
          var _pq = (_pn && _npcZone(S.currentZone)) ? getNpcQuest(S.rpg, _pn.name) : null;
          var _pqReady = _npcQuestReady(S, _pq);
          if (_latched) {
            var _ld = Math.sqrt(Math.pow(_latched.npc.x - _px, 2) + Math.pow(_latched.npc.y - _py, 2));
            /* Released by walking away, by anything that ends this visit to
               town (zone change nulls S.npcs), or by the quest becoming
               claimable under your feet. */
            if (!S.npcs || !_npcZone(S.currentZone) || _ld > NPC_PROX_CLEAR
              || (_pn === _latched.npc && _pqReady && !_latched.ready)) windowTo(S, 'npc', null);   /* v2.3.5526: the window door */
          }
          /* v2.3.3583: only with ?npcprox -- a townsperson talks on a tap */
          if (NPC_PROX_OPENS && _pn && !S._npcProxLatch && _npcZone(S.currentZone)) {
            var _pd = Math.sqrt(Math.pow(_pn.x - _px, 2) + Math.pow(_pn.y - _py, 2));
            /* Every gate that means "not now": something else is on screen,
               mid-extraction, behind the per-zone loading overlay, or dead. */
            var _pOk = _pd <= NPC_PROX_OPEN && !S._uiBusy && !S._extraction && !S._zoneLoading
              && !S._dying && !(S.rpg && typeof S.rpg.hp === 'number' && S.rpg.hp <= 0)
              /* the bottom sheet counts as an open panel — the nav rail's
                 destinations render over the world just like the modals do. */
              && dashboardPanelBus.state.mode === 'bar';
            /* ═══ v2.3.3121: A GIVER BY A BUSY DOOR KEEPS "HOW IT'S GOING" FOR A TAP ═══
               Beastmaster Bro stands beside the Woodworker's steps, and his
               quests send you to the Woodworker again and again (box traps).
               Found by mp-beastmaster: walking past him to its door, his
               "Three box traps. The Woodworker, the Traps tab." stopped you
               every trip.  So a giver marked `quietProgress` opens by himself
               only to OFFER a quest or to PAY one; his progress line waits for
               a tap or E (both still answer).  Every other giver as before. */
            var _pQuiet = !!(_pq && _pn.quietProgress && _pq.status === QUEST_STATUS.active && !_pqReady);
            if (_pOk && _pq && !_pQuiet) {
              windowTo(S, 'npc', { npc: _pn, ready: _pqReady });   /* v2.3.5526 */
              setQuestPanel({ npc: _pn.name, quest: _pq.quest, status: _pq.status, npcRef: _pn });
            /* v2.3.2620: ACE IS TAP-ONLY, and deliberately not here.  He had a
               proximity opener like the two above (v2.3.2618); the owner asked
               for "you have to tap on the joker to open up his dialog window".
               The difference between him and a shopkeeper is that his window is
               a BET: walking past a man who takes your gold should not put the
               stake screen in front of you, and the plaza anchor he stands on
               (gameDisplay.js, 228px from spawn) is walked across, not visited.
               Said out loud rather than silently deleted, because the obvious
               "fix" later is to add him back to this chain for consistency with
               Diego -- that consistency is the thing the owner rejected.
               His door is the tap handler's `npc.flip` branch. */
            } else if (_pOk && _pn.shop && !shopBus.open) {
              /* v2.3.2050: walking up to a shopkeeper opens his window, the
                 same proximity gate a quest giver uses -- _pOk already means
                 "close enough, not in combat, nothing else open". The latch is
                 what stops it reopening every frame after you close it while
                 still standing next to him. */
              windowTo(S, 'npc', { npc: _pn, ready: false });   /* v2.3.5526 */
              shopBus.setOpen(true);
              npcSpeaks(S, _pn);   /* v2.3.3462: he greets you (game/npcVoices.js) */
            }
          }
        }

        /* Trail — record position every few frames */
        if (!S._trailTimer) S._trailTimer = 0;
        S._trailTimer++;
        if (S._trailTimer % 3 === 0 && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01)) {
          S.trail.push({
            x: P.x,
            y: P.y,
            ts: now
          });
          if (S.trail.length > 20) S.trail.shift();
        }
        /* Expire old trail points */
        while (S.trail.length > 0 && now - S.trail[0].ts > 800) S.trail.shift();

        /* §5.5 Expire death drops globally */
        if (S._deathDrops && S._deathDrops.length > 0) {
          S._deathDrops = S._deathDrops.filter(function (d) {
            return Date.now() < d.expiry;
          });
        }

        /* Collectible pickup removed */

        /* §18.1 PET FOLLOW + AUTO-LOOT — active pet follows player and vacuums loot */
        /* v2.3.3120: the pet out with you is the pets RECORD's (game/petBook.js
           activePet: the worker's pets_state; the old lifeSkills pair only
           against an old worker). */
        {
          var pet = activePet(S);
          if (pet) {
            /* Initialize pet position */
            /* v2.3.3120: ...and put it back beside you after a teleport, a
               zone change or a respawn: it walked back from where it was at
               2 px a frame, which across the Wheel took minutes (the plan's
               "things found in the code", 9). */
            /* v2.3.4388: ...and when its place is not a number (petPlaceBad):
               `!S._petX` caught a NaN x but never a NaN y alone */
            if (!S._petX || petPlaceBad(S._petX, S._petY) || Math.abs(S._petX - P.x) + Math.abs(S._petY - P.y) > 900) {
              S._petX = P.x - 30;
              S._petY = P.y + 20;
            }
            /* Follow player — orbit slightly behind */
            /* v2.3.3480: EVERY STEP HERE IS PER 60 Hz FRAME, SO IT IS SCALED
               BY THE FRAME'S TIME (S._dtScale, as the walk's own step is).  The
               2 px a frame was a speed only at 60 fps: a phone at 30 (iPhone
               Low Power Mode) had its pet follow at half pace and a 120 Hz
               screen at double, and the sweep of 2026-10-19 saw mp-petdraw's
               pet left 209 px behind on a machine drawing ~12 frames a second.
               The others' pets were already eased by time (entityRenderer
               _updatePeerPets, v2.3.3123); yours is now 120 px a second on
               every screen, and slows with the walk only where the game itself
               does (under 20 fps, the scale's x3 clamp). */
            var _petDt = S._dtScale || 1;
            /* v2.3.4388: THE PET'S OWN CLOCK.  This block read the frame's
               `now`, but `var now = performance.now()` is set further down
               the loop (the broadcast), so here it was always undefined: the
               fetch's give-up, way back and skip timers never fired, and the
               playful and curious pets' idle sway (sin(now / 300)) made
               their place NaN every frame, a pet never drawn (sweep
               2026-11-03, VA U1-1; server/test/pet-clock.test.mjs). */
            var _petNow = performance.now();
            /* ═══ v2.3.3806: THE FETCH (game/petFetch.js) ═══
               The owner: "make pets run towards loot drops and pick them up
               for you".  A monster pile of yours within PET_FETCH.RADIUS: the
               pet leaves the follow and runs to it at 1.5x your run (your
               measured step, never under the base walk), the vacuum below
               asks for it once it is there, and it runs back.  Only against a
               worker that reaches that far (caps.petfetch, and the vacuum's
               own caps.petLoot); alive, and not while the zone loads. */
            if (!S._petFetch) S._petFetch = petFetchState();
            var _pfRunPx = 0;
            if (typeof S._petPrevPX === 'number' && _petDt > 0) {
              _pfRunPx = Math.sqrt(Math.pow(P.x - S._petPrevPX, 2) + Math.pow(P.y - S._petPrevPY, 2)) / _petDt;
            }
            S._petPrevPX = P.x; S._petPrevPY = P.y;
            /* a walk is ~2.5-6 px a frame; a bigger jump is a teleport, not a run */
            var _pfRun = Math.max(SPEED, _pfRunPx < 12 ? _pfRunPx : 0);
            var _pfOn = !!(S._serverCaps && S._serverCaps.petfetch && S._serverCaps.petLoot) &&
              !S._dying && !(S.rpg && S.rpg.hp <= 0) && !S._zoneLoading && !!S.myId;
            var _pf = null;
            if (_pfOn) {
              _pf = petFetchStep(S._petFetch, {
                now: _petNow, zone: S.currentZone, me: S.myId, piles: S.groundLoot,
                px: P.x, py: P.y, petX: S._petX, petY: S._petY,
                stepPx: _pfRun * PET_FETCH.SPEED_K * _petDt, pace: _pfRun * PET_FETCH.SPEED_K, blockedAt: _petBlockedAt, waterAt: _petWaterAt
              });
            } else if (S._petFetch.phase) {
              S._petFetch.phase = null; S._petFetch.lootId = null;
            }
            if (_pf) { S._petX = _pf.x; S._petY = _pf.y; }
            var petDistToP = Math.sqrt(Math.pow(S._petX - P.x, 2) + Math.pow(S._petY - P.y, 2));
            var petTargetDist = 35;
            if (_pf) {
              /* running: the fetch has it this frame */
            } else if (petDistToP > petTargetDist + 15) {
              var pDx = P.x - S._petX,
                pDy = P.y - S._petY;
              var pDist = Math.sqrt(pDx * pDx + pDy * pDy) || 1;
              S._petX += pDx / pDist * 2.0 * _petDt;
              S._petY += pDy / pDist * 2.0 * _petDt;
            } else if (petDistToP < petTargetDist - 10) {
              /* Too close — drift outward */
              var bx = S._petX - P.x,
                by = S._petY - P.y;
              var bd = Math.sqrt(bx * bx + by * by) || 1;
              S._petX += bx / bd * 0.5 * _petDt;
              S._petY += by / bd * 0.5 * _petDt;
            }
            /* Personality idle movement */
            if (_pf) {
              /* no idle wander on a run */
            } else if (pet.personality === 'playful') {
              S._petX += Math.sin(_petNow / 300) * 0.3 * _petDt;
              S._petY += Math.cos(_petNow / 400) * 0.2 * _petDt;
            }
            if (!_pf && pet.personality === 'curious') {
              S._petX += Math.sin(_petNow / 500 + 1) * 0.5 * _petDt;
            }
            if (!_pf && pet.personality === 'anxious') {
              S._petX += (Math.random() - 0.5) * 0.4 * _petDt;
              S._petY += (Math.random() - 0.5) * 0.4 * _petDt;
            }
            /* v2.3.4388: never drawn, never vacuumed with a place that is not
               a number: whatever made it, the pet is back beside you */
            if (petPlaceBad(S._petX, S._petY)) { S._petX = P.x - 30; S._petY = P.y + 20; }

            /* AUTO-LOOT — pet collects nearby ground loot */
            /* v2.3.7181: skip when groundLoot is empty (zero per-frame array allocation) */
            if (S.groundLoot && S.groundLoot.length) {
              S.groundLoot = S.groundLoot.filter(function (loot) {
                var ld = Math.sqrt(Math.pow(S._petX - loot.x, 2) + Math.pow(S._petY - loot.y, 2));
                if (ld < PET_LOOT_RADIUS && Date.now() > (loot.ts || 0) + 500) {
                  /* v2.3.1200: server-authoritative vacuum.  The self-
                     credit below was pure theatre for worker-owned
                     piles — the player_state echo stomped every coin
                     the pet "collected".  When the worker advertises
                     caps.petLoot, request the pickup through the SAME
                     loot_pickup path as a manual grab (viaPet widens
                     the server's range gate to the pet vacuum radius);
                     the loot_credit reply grants + despawns.  Gated on
                     the cap per deploy-order rules: an old worker
                     would out-of-range-reject the wide pickup, so
                     against one the legacy self-credit path below
                     stays (harmless — stomped, as ever). */
                  if (loot._serverLoot && loot.lootId && S._serverCaps && S._serverCaps.petLoot) {
                    /* v2.3.4364: THE HAND'S RULE, NOT A COPY OF IT
                       (game/lootAsk.js mayAsk): collected (the credit landed;
                       the despawn timer runs), not mine, before an early
                       refusal's one retry, or -- what the copy lacked -- while
                       I am dying: it asked for my own death pile at my feet,
                       was refused 'dead' and asked again every round trip for
                       the five seconds (sweep 2026-11-03, V22 G4-15). */
                    if (!mayAsk(loot, S.myId, Date.now(), { dying: !!S._dying })) return true;
                    /* v2.3.3473: never your own drop (game/itemDrop.js) -- you
                       put it down; the pet at your heels would hand it straight
                       back.  Walking onto it still takes it back. */
                    if (loot.dropped && loot.dropBy === S.myId) return true;
                    /* v2.3.3806: a running pet passes piles far from you; a
                       death drop (or a dropped item) is still the worker's
                       240 from YOU (pets.js), so it is not asked for there */
                    if (loot.isDeathDrop && Math.sqrt(Math.pow(P.x - loot.x, 2) + Math.pow(P.y - loot.y, 2)) > 230) return true;
                    /* v2.3.3806: the pile a pet is running to is asked for when
                       it gets there, not from the vacuum's 80 px on its way in
                       (game/petFetch.js waits at the pile for this ask) */
                    if (petFetchHolds(S._petFetch, loot.lootId)) return true;
                    /* v2.3.2490: THE PET'S IN-FLIGHT FLAG IS ITS OWN.
                       This used to share `_pickupPending` with the manual
                       walk-over path in groundLoot.js, reasoning that pet +
                       player should never double-send for one pile.  What it
                       actually bought was a pet request BLOCKING the
                       player's own hands: the pet fires from 80 px away, the
                       worker refuses it (`no-pet` when the active pet is not
                       a number server-side -- and `no-pet` is not one of the
                       fast re-arms), and the flag then sat set for the full
                       5 s watchdog while the player stood on the pile
                       pressing nothing, because the pile was "pending".
                       A double-send costs one refused request; the shared
                       flag cost the pickup.  Separate flag, separate
                       watchdog; the worker settles the race for us (the
                       loser gets already-claimed / no-pile, which the
                       reject handler now drops the local pile on). */
                    if (loot._petPickupPending && loot._petSentAt && Date.now() - loot._petSentAt > 5000) {
                      loot._petPickupPending = false;
                    }
                    if (!loot._petPickupPending) {
                      loot._petPickupPending = true;
                      loot._petSentAt = Date.now();
                      if (S.channel) {
                        try { act('loot_pickup', { lootId: loot.lootId, zone: S.currentZone, viaPet: true }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
                      }
                    }
                    return true; /* keep pile until the loot_credit despawns it */
                  }
                  /* Pet picks up the loot! (v2.3.1200: this local
                     self-credit path now only runs for client-local
                     piles or against old workers without caps.petLoot
                     — the deploy-order fallback.) */
                  if (loot.isWeapon && loot.weapon) {
                    var _WEAPON_TYPES$drop$ty, _WEAPON_TYPES;
                    /* Weapon drop — equip if better, stash otherwise */
                    var drop = loot.weapon;
                    var wpnDef = WEAPON_TYPES[drop.type];
                    var isRanged = (wpnDef === null || wpnDef === void 0 ? void 0 : wpnDef.type) === 'ranged';
                    var current = isRanged ? S.rpg.rangedWeapon : S.rpg.weapon;
                    var dropPower = drop.tierMult * (((_WEAPON_TYPES$drop$ty = WEAPON_TYPES[drop.type]) === null || _WEAPON_TYPES$drop$ty === void 0 ? void 0 : _WEAPON_TYPES$drop$ty.base) || 30);
                    var curPower = ((current === null || current === void 0 ? void 0 : current.tierMult) || 1) * (((_WEAPON_TYPES = WEAPON_TYPES[(current === null || current === void 0 ? void 0 : current.type) || 'greatsword']) === null || _WEAPON_TYPES === void 0 ? void 0 : _WEAPON_TYPES.base) || 30);
                    if (dropPower >= curPower) {
                      if (current && current.name) {
                        if (!S.rpg.weaponStash) S.rpg.weaponStash = [];
                        /* ═══ v2.3.2123: THE ONE IT REPLACES IS SOLD, NOT BINNED ═══
                           The push was guarded and the assignment below was
                           not, so a pet upgrade at a full stash deleted the
                           weapon you were holding.  The WORSE-drop branch
                           immediately below has always auto-sold at the cap
                           ("dropping value on the floor is worse than a forced
                           sale", index.js) -- this branch is the same trade
                           seen from the other side, and it simply never got
                           the same treatment.  So: keep the upgrade, sell the
                           old one, say so.  See Alix's "just lost my magic
                           stick" and mp-weaponloss. */
                        if (S.rpg.weaponStash.length < WEAPON_STASH_MAX) {
                          S.rpg.weaponStash.push(_objectSpread({}, current));
                        } else {
                          S.rpg.coins += Math.ceil(curPower * 0.5);
                          pushDmgPopup(S, S._petX, S._petY - 30, 'BAG FULL -> sold ' + current.name, '#D8A94D');
                        }
                      }
                      if (isRanged) S.rpg.rangedWeapon = drop;else S.rpg.weapon = drop;
                      pushDmgPopup(S, S._petX, S._petY - 15, 'PET -> ' + drop.name, loot.tierColor || '#fff');
                    } else {
                      if (!S.rpg.weaponStash) S.rpg.weaponStash = [];
                      if (S.rpg.weaponStash.length < WEAPON_STASH_MAX) {
                        S.rpg.weaponStash.push(drop);
                        pushDmgPopup(S, S._petX, S._petY - 15, 'PET -> ' + drop.name, '#B9C1BF');
                      } else {
                        S.rpg.coins += Math.ceil(dropPower * 0.5);
                        pushDmgPopup(S, S._petX, S._petY - 15, 'PET -> sold', '#D8A94D');
                      }
                    }
                  } else {
                    S.rpg.coins += loot.coins || 0;
                    pushHudPopup(S, { target: 'goldIcon', text: '+' + (loot.coins || 0) + ' G', color: '#D8A94D' });
                  }
                  /* Pet hands the elemental shard over too -- otherwise
                     auto-looted piles silently lose the shard since this
                     branch removes the loot entry (return false below). */
                  if (loot.shard && S.rpg.inventory) {
                    S.rpg.inventory[loot.shard] = (S.rpg.inventory[loot.shard] || 0) + 1;
                    var _petShard = shardByKey(loot.shard);
                    pushDmgPopup(S, S._petX, S._petY - 28, '+ ' + (_petShard ? _petShard.label : 'Shard'), (_petShard && _petShard.color) || '#cce6ff');   /* v2.3.3120: no pet emoji: a pet is drawn now */
                  }
                  BT_AUDIO.beep(600, 0.03, 0.04, 'sine');
                  if (!S.rpg._questFlags) S.rpg._questFlags = {};
                  S.rpg._questFlags.petLootCount = (S.rpg._questFlags.petLootCount || 0) + 1;
                  setRpgState(_objectSpread({}, S.rpg));
                  return false; /* remove loot */
                }
                return true;
              });
            }

            /* ═══ v2.3.3120: NO MORE PET "COMBAT" ═══
               Every 1.5 s the pet took a bite out of a nearby monster's health
               ON THIS SCREEN ONLY, with damage numbers, and the worker never
               heard of it -- so a monster's bar could read lower here than its
               real health, and other players saw nothing.  Pets don't fight
               (docs/PET-TRAPPING-PLAN.md, "What pets do"): a fighting pet is a
               second monster for the worker to run and a must-have in PvP.  If
               pets ever help in a fight, it will be as an extra on your own hit
               that the worker works out (Phase 5, the owner's call). */
          }
        }

        /* v2.3.3525: Lil Bro's race -- the countdown's beats, the gun, the end
           (game/race.js) */
        if (_steps) _steps.to(0, 7); raceTick(S, Date.now());   /* v2.3.5341: the step `townsfolk`, to townsfolkFrame */
        /* v2.3.4058: the townsfolk's day in the Wheel's BroTown -- where each is
           on his loop, by the clock (game/townsfolkDay.js) */
        var _fwZone = ZONES[S.currentZone];
        townsfolkFrame(S, Date.now(), { on: isWheelTrialZone(S.currentZone) && folkWalkWanted() && lookFolkOn(), chains: QUEST_CHAINS,
          feetX: P.x, feetY: P.y + playerGroundDy(S.currentZone, P.x, P.y), talking: !!S._uiBusy,
          grid: (S._tiledWalkable && S._tiledWalkable[S.currentZone]) || null, worldW: _fwZone ? _fwZone.w * TILE : 0, worldH: _fwZone ? _fwZone.h * TILE : 0,
          boxes: zoneBlockers(S.currentZone) }); if (_steps) _steps.to(7, 0);
        /* Update NPCs — §19.1 companion follow + quest interaction + wander */
        var _npcTown = null;   /* v2.3.4040: the safe ground, read once a frame when an idle line asks */
        if (S.npcs) {
          S.npcs.forEach(function (npc) {
            var _npc$followZones;
            if (!npc.alive) {
              if (Date.now() > npc.respawnAt) {
                npc.alive = true;
                npc.hp = npc.maxHp;
                npc.x = npc.spawnX;
                npc.y = npc.spawnY;
              }
              return;
            }
            /* v2.3.3525: racing, Lil Bro runs the worker's path at the
               worker's speed (game/race.js), not his wander */
            if (raceDriveNpc(S, npc, Date.now())) {
              if (npc.chatBubble && Date.now() - npc.chatBubble.ts > 5000) npc.chatBubble = null;
              return;
            }

            /* v2.3.1771: THE TOWN RUNS AT A FRAME RATE.  Every NPC step below
               was per frame and every NPC timer counted down by a hard-coded
               16.7ms per frame — one 60Hz frame, assumed.  On a 144Hz monitor
               the town's NPCs walked 2.4x faster, re-picked wander targets
               2.4x sooner and chattered 2.4x more often than the same town on
               a phone.  This is part of what the owner meant by desktop being
               "COMPLETELY different"; the whole NPC body is scaled by dt. */
            var _npcDt = S._dtScale || 1;
            /* §19.1 Companion follow — NPC follows player if they have an active quest */
            var npcQuest = getNpcQuest(S.rpg, npc.name);
            var isActiveCompanion = npcQuest && npcQuest.status === 'active' && npc.canFollow && ((_npc$followZones = npc.followZones) === null || _npc$followZones === void 0 ? void 0 : _npc$followZones.includes(S.currentZone));
            var distToPlayer = Math.sqrt(Math.pow(npc.x - P.x, 2) + Math.pow(npc.y - P.y, 2));
            if (isActiveCompanion) {
              /* Follow the player — stay 40-60px behind */
              if (distToPlayer > 60) {
                var fDx = P.x - npc.x,
                  fDy = P.y - npc.y;
                var fDist = Math.sqrt(fDx * fDx + fDy * fDy);
                npc.x += fDx / fDist * 1.5 * _npcDt;
                npc.y += fDy / fDist * 1.5 * _npcDt;
                if (Math.abs(fDx) > Math.abs(fDy)) npc._facing = fDx > 0 ? 'right' : 'left';else npc._facing = fDy > 0 ? 'down' : 'up';
              } else if (distToPlayer < 30) {
                /* Too close — back off slightly */
                var bDx = npc.x - P.x,
                  bDy = npc.y - P.y;
                var bDist = Math.sqrt(bDx * bDx + bDy * bDy) || 1;
                npc.x += bDx / bDist * 0.5 * _npcDt;
                npc.y += bDy / bDist * 0.5 * _npcDt;
              }
              /* Quest-relevant chat — comment on progress */
              npc.chatTimer -= 16.7 * _npcDt;
              if (npc.chatTimer <= 0) {
                var quest = npcQuest.quest;
                var isComplete = quest.check(S.rpg, S);
                /* v2.3.3871: never his hand-in line over his head (NPC_READY_CUE) */
                var phrase = isComplete ? deskWords(NPC_READY_CUE) : quest.dialogue.progress;
                npc.chatBubble = {
                  text: phrase,
                  ts: Date.now(),
                  isQuest: true
                };
                /* v2.3.3664: no hum as his line pops up -- the owner: the hums
                   "should play when you begin talking to someone or taking a
                   quest"; in town one came every few seconds (game/npcVoices.js) */
                npc.chatTimer = 12000 + Math.random() * 8000;
              }
            } else {
              /* Normal wander behavior */
              /* v2.3.4058: or his day's walk, in the Wheel's BroTown (game/townsfolkDay.js) */
              var _folkWalked = townsfolkStep(S, npc, 16.7 * _npcDt);
              npc.moveTimer -= 16.7 * _npcDt;
              var distToTarget = Math.sqrt(Math.pow(npc.x - npc.targetX, 2) + Math.pow(npc.y - npc.targetY, 2));
              if (!_folkWalked && (distToTarget < 4 || npc.moveTimer <= 0)) {
                var angle = Math.random() * Math.PI * 2;
                var dist = Math.random() * npc.pathRadius;
                npc.targetX = npc.spawnX + Math.cos(angle) * dist;
                npc.targetY = npc.spawnY + Math.sin(angle) * dist;
                /* v2.3.2975: kept inside the zone he is in -- the town's own
                   size in town, the Wheel's in the Wheel, where he stands
                   some 21,000 px from its corner and the town's would walk
                   him out of Brotown toward it */
                var _nz = ZONES[S.currentZone], _nzW = _nz && !isWheelTrialZone(S.currentZone) ? TOWN_W : (_nz ? _nz.w * TILE : TOWN_W);
                var _nzH = _nz && !isWheelTrialZone(S.currentZone) ? TOWN_H : (_nz ? _nz.h * TILE : TOWN_H);
                npc.targetX = Math.max(TILE * 2, Math.min(_nzW - TILE * 2, npc.targetX));
                npc.targetY = Math.max(TILE * 2, Math.min(_nzH - TILE * 2, npc.targetY));
                npc.moveTimer = 2000 + Math.random() * 4000;
              }
              var nDx = npc.targetX - npc.x,
                nDy = npc.targetY - npc.y;
              var nDist = Math.sqrt(nDx * nDx + nDy * nDy);
              if (!_folkWalked && nDist > 2) {
                npc.x += nDx / nDist * 0.8 * _npcDt;
                npc.y += nDy / nDist * 0.8 * _npcDt;
                if (Math.abs(nDx) > Math.abs(nDy)) npc._facing = nDx > 0 ? 'right' : 'left';else npc._facing = nDy > 0 ? 'down' : 'up';
              }
              /* Random chat */
              npc.chatTimer -= 16.7 * _npcDt;
              if (npc.chatTimer <= 0) {
                /* If NPC has available quest, hint at it */
                if (npcQuest && npcQuest.status === 'available' && distToPlayer < 100) {
                  npc.chatBubble = {
                    text: deskWords('I have a task for you! Tap me.'),   /* v2.3.3615: "Click me." on a computer */
                    ts: Date.now(),
                    isQuest: true
                  };
                } else if (distToPlayer < 100 && _npcQuestReady(S, npcQuest)) {
                  /* v2.3.3871: his quest is ready to hand in: the cue, the
                     same as the offer's hint above */
                  npc.chatBubble = {
                    text: deskWords(NPC_READY_CUE),
                    ts: Date.now(),
                    isQuest: true
                  };
                } else if (idleChatMay(S, distToPlayer, inTownAt(isWheelTrialZone(S.currentZone) ? 'wheel' : S.currentZone,
                  (_npcTown || (_npcTown = rideGround(S))).centre, _npcTown.safeR, P.x, P.y), Date.now())) {
                  /* v2.3.4040: an idle line only in town, near him, one
                     town-wide every 20 s (game/townChatter.js) */
                  npc.chatBubble = {
                    text: npc.phrases[Math.floor(Math.random() * npc.phrases.length)],
                    ts: Date.now()
                  };
                }
                /* v2.3.3664: no hum as his line pops up -- the owner: the hums
                   "should play when you begin talking to someone or taking a
                   quest"; in town one came every few seconds (game/npcVoices.js) */
                /* v2.3.4040: 30-60 s between his idle turns ("Way too much town
                   chatter idle while exploring the world"); one with a quest
                   to offer or take in keeps the old 8-23 s, so his hint above
                   comes as often as it did */
                npc.chatTimer = npcQuest && (npcQuest.status === 'available' || _npcQuestReady(S, npcQuest))
                  ? 8000 + Math.random() * 15000 : idleChatTimer();
              }
            }
            /* v2.3.1771: same exponential-approach shape as the camera and
               the monster interpolator — 12% of the gap per 60Hz frame. */
            var _npcLerp = 1 - Math.pow(0.88, _npcDt);
            npc.renderX += (npc.x - npc.renderX) * _npcLerp;
            npc.renderY += (npc.y - npc.renderY) * _npcLerp;
            if (npc.chatBubble && Date.now() - npc.chatBubble.ts > 5000) npc.chatBubble = null;

            /* Quest marker above the NPC's head.
               v2.3.1669 (owner): THREE states, not two.
                 ❗ a quest is waiting to be taken
                 ❓ you are carrying one you can now turn in
                 ✅ everything this NPC has is done
               getNpcQuest returns null once every quest of theirs is
               turnedIn, which is exactly why the all-done state was
               previously unreachable: the old code only looked INSIDE
               `if (npcQuest)`.  The renderer already tints any non-❗
               glyph green, so no renderer change is needed.
               quest.check() runs arbitrary predicate code against live
               state — questModel wraps it in try/catch and this site did
               not, so one bad predicate would kill the whole NPC loop
               mid-frame. */
            npc._questMarker = null;
            if (!npcQuest) {
              /* v2.3.1773: ...only if they HAD any.  getNpcQuest returns null
                 both when every quest of theirs is turned in and when they
                 have no chain at all, and this branch read the second as the
                 first — so the blacksmith, who is townsfolk and gives no
                 quests, stood by the fountain wearing the green all-done tick.
                 A tick you were never owed is worse than no tick: it says
                 "nothing more here" about a character you have never spoken
                 to. */
              /* ═══ v2.3.3047: ALL DONE WEARS NOTHING ═══
                 The '✅' that stood here drew a GREEN badge -- the colour that
                 now means "you can hand it in" (below).  A finished chain has
                 nothing to say, so it says nothing. */
            } else if (npcQuest.status === 'available') {
              npc._questMarker = '❗';
            } else if (npcQuest.status === 'active') {
              var _qReady = false;
              try { _qReady = !!(npcQuest.quest.check && npcQuest.quest.check(S.rpg, S)); } catch (_e) { _qReady = false; }
              /* ═══ v2.3.3047: WAITING IS A GREY "?", READY A GREEN CHECK ═══
                 Owner: "When you've accepted a quest from mayor bro and he's
                 waiting for you to get the items make it turn into a gray
                 question mark.  When you have all the items make it turn into
                 a green checkmark above his head (not emoji)."  Waiting wore no
                 badge at all; ready wore a '?'.  '❔' (waiting) and '❓'
                 (ready) are the wire values entityRenderer draws: a grey disc
                 with a white "?", still; a green disc with a check DRAWN in
                 lines -- no emoji glyph anywhere.
                 v2.3.3336 (owner: "be yellow instead of green.  Green implies
                 something is done"): the waiting "?" is drawn on YELLOW now,
                 the grey having read as green -- same wire values. */
              npc._questMarker = _qReady ? '❓' : '❔';
            }
          });
        }

        /* ═══ MONSTER AI + COMBAT ═══ */
        /* v2.3.811: the ~2,460-line monster AI + player-melee block moved
           verbatim to src/game/monsterCombat.js (REBUILD-PLAN Phase 8,
           slice 3). activeWpn is the outer game-loop weapon (distinct from
           the block-internal _activeWpn); React setters via deps. */
        if (_steps) _steps.to(0, 8); updateMonsterCombat(S, { activeWpn: activeWpn, setRpgState: setRpgState, setLevelUpMsg: setLevelUpMsg }); if (_steps) _steps.to(8, 9);   /* v2.3.5341: the steps `monsters`, then `weaponFeel` */
        /* v2.3.4800: the sword's feel, once a frame after the combat step: the
           blade's readiness (the glint), the cut's arc once the swing has its
           angle (game/swordFeel.js; the timing bar's call stood here) */
        swordFeelFrame(S, Date.now());
        staffFeelFrame(S, Date.now(), BT_AUDIO);   /* v2.3.4803: the staff's gather -- its stage, its hum, the orb the renderer draws */
        bowFeelFrame(S, Date.now()); if (_steps) _steps.to(9, 10);   /* v2.3.5341: then `loot`; v2.3.4802: the bow's draw -- its bend and line, the creak's pitch, the click as it settles, the pose */

        /* Pick up ground loot — walk over it */
        /* v2.3.812: the ~347-line ground-loot pickup block moved verbatim to
           src/game/groundLoot.js (REBUILD-PLAN Phase 8, slice 4). */
        updateGroundLootPickup(S, { pixiRef: pixiRef, setRpgState: setRpgState, setLevelUpMsg: setLevelUpMsg }); if (_steps) _steps.to(10, 0);

        /* §3.2 HP regeneration — OOC: 1.5%/s after 5s no damage. Restoration scales. */
        if (S.rpg && S.lastDamageTaken && Date.now() - S.lastDamageTaken > 5000) {
          var _R7 = S.rpg;
          /* §18.1 Food buff multipliers */
          var hasRegenBuff = S._regenBuff && Date.now() < S._regenBuff;
          var hasHpBuff = S._hpBuff && Date.now() < S._hpBuff;
          var hasManaBuff = S._manaBuff && Date.now() < S._manaBuff;
          var regenMult = hasRegenBuff ? 1.3 : 1.0;
          /* §3.2 OOC HP regen disabled (v2.3.149) -- melee-kill lifesteal
             is now the only HP recovery source per design. Stamina + mana
             regen below stay on. Worker counterpart in
             docs/specs/disable-hp-regen-server.md.
             Restoration coefficient + regen-buff multiplier left intact in
             case food-buff or amulet design adds HP heals back later. */
          /* Stamina regen — 10/s base (10 sec full recharge) × Restoration.
             v2.3.232 (Phase 2): Endurance also multiplies the regen rate.
             0.2% per point up to 2x at E=500, on top of Restoration. */
          /* v2.3.3006: ...and not while you sprint (sprint.sprintHoldsRegen, the
             worker's REGEN_PAUSE_MS): a bar that refilled as it drained would
             never run out. */
          if (_R7.stamina < _R7.maxStamina && !S._serverMonsters && !sprintHoldsRegen(S, Date.now())) {
            var _R7$_amuletBonus;
            /* v2.3.1155: restoration mult deleted with the stat (was
               ×1.0 for every live player since v2.3.910). */
            var stEndMult = 1 + (_R7.endurance || 0) * 0.002;
            var stAmuletMult = ((_R7$_amuletBonus = _R7._amuletBonus) === null || _R7$_amuletBonus === void 0 ? void 0 : _R7$_amuletBonus.stat) === 'staminaRegen' ? 1 + _R7._amuletBonus.value / 100 : 1;
            /* v2.3.1154: × Conditioning (Endurance grid) -- mirrors the
               worker's regen tick. */
            _R7.stamina = Math.min(_R7.maxStamina, _R7.stamina + 10 / 60 * stEndMult * regenMult * stAmuletMult + getConditioningFlat(_R7) / 60); /* v2.3.1345: flat regen */
          }
          /* Mana regen — §3.4: OOC 2.5%/s after 2s × Mind.
             v2.3.234 (Phase 4): Mind speeds up the recharge alongside
             governing mana pool size + special-attack damage.
             v2.3.1155: restoration mult deleted with the stat. */
          if (_R7.mana < _R7.maxMana && Date.now() - S.lastDamageTaken > 2000 && !S._serverMonsters) {
            var mMindMult = 1 + (_R7.mind || 0) * 0.001;
            var manaRegenMult = hasManaBuff ? 1.3 : 1.0;
            _R7.mana = Math.min(_R7.maxMana, _R7.mana
              + Math.max(manaSurgePerFrame(S, hasManaBuff),
                _R7.maxMana * 0.0004 * mMindMult * manaRegenMult));
          }
        } else if (S.rpg) {
          /* In-combat regen — §3.2: 0.3%/s HP, stamina regens always */
          var _R8 = S.rpg;
          /* In-combat HP regen disabled (v2.3.149) -- see OOC block above. */
          /* Stamina always regens — 10/sec.
             v2.3.232 (Phase 2): Endurance multiplies combat regen too. */
          if (_R8.stamina < _R8.maxStamina && !S._serverMonsters && !sprintHoldsRegen(S, Date.now())) {   /* v2.3.3006: not while you sprint */
            var _stEndMult8 = 1 + (_R8.endurance || 0) * 0.002;
            /* v2.3.1154: × Conditioning, same as the OOC branch above. */
            _R8.stamina = Math.min(_R8.maxStamina, _R8.stamina + 10 / 60 * _stEndMult8 + getConditioningFlat(_R8) / 60); /* v2.3.1345: flat regen */
          }
          /* Slow mana regen in combat — 1%/s × Mind.
             v2.3.234 (Phase 4): Mind multiplies combat regen too. */
          if (_R8.mana < _R8.maxMana && !S._serverMonsters) {
            var _mMindMult8 = 1 + (_R8.mind || 0) * 0.001;
            /* v2.3.2062: the surge applies IN COMBAT too -- that is the whole
               point of it, since casting specials nonstop is a thing you do
               while fighting. */
            var _hasMana8 = S._manaBuff && Date.now() < S._manaBuff;
            _R8.mana = Math.min(_R8.maxMana, _R8.mana
              + Math.max(manaSurgePerFrame(S, _hasMana8),
                _R8.maxMana * 0.00017 * _mMindMult8));
          }
        }

        /* Expire damage numbers — in-place compaction so we don't
           allocate a fresh array (and discard the old one for GC) every
           frame.  Date.now() is hoisted out of the inner loop. */
        /* Release any queued peer damage numbers at a live cadence before
           the TTL prune (smooth-peer-damage-numbers.md). */
        if (_steps) _steps.to(0, 11); releasePeerDamage(S, Date.now()); if (_steps) _steps.to(11, 0);   /* v2.3.5341: the step `peers` */
        if (S.dmgNumbers && S.dmgNumbers.length) {
          var _dn = S.dmgNumbers;
          var _dnNow = Date.now();
          var _dnW = 0;
          for (var _dnR = 0; _dnR < _dn.length; _dnR++) {
            /* ═══ v2.3.1985: THE POPUP'S OWN ttl DECIDES, NOT A FLAT 1200ms ═══
               Owner: "Make the quest complete message (like actually right
               after getting the 4th snowman remains) stay longer on screen.
               It's there for half a second or less."

               It was, and this line is why. Popups have carried a per-popup
               `ttl` since long before now — 1.5s by default, 2.5s on a kill
               banner, 5s on an operator announcement, and (v2.3.1985) 4.5s on
               the quest-complete floater — and the renderer honours it. This
               prune did not: it dropped EVERY entry at a flat 1200ms and
               destroyed its Pixi objects, so no popup in the game has ever
               outlived 1.2 seconds whatever it asked for. Worse for reading
               it, the renderer fades a popup out over ttl * 0.8, so a 1.5s
               default was still fading on the assumption it had 1.5s while
               this deleted it at 1.2 — the last visible third of every
               message was spent nearly transparent, then it vanished.

               The v2.3.1741 note below is right that TWO TTLs that must stay
               ordered is a bug waiting to come back, and it is the reason
               this prune owns the destroy. The answer to that is not a second
               constant: it is to read the SAME number the renderer reads.
               Now there is one ttl per popup and two places that agree on it,
               which is what v2.3.1741 was reaching for.

               The leak fix is untouched — whoever drops the entry still
               releases what it owns, on the line below.

               WHAT THIS COSTS. An ordinary damage number now lives 1.5s
               instead of 1.2s, so the steady-state population of the
               damageNumbers layer rises by a quarter. That is bounded on both
               sides: MAX_LIVE_POPUPS (24, combatHelpers) still caps the
               default-ttl popups, and only they are eligible to be aged out
               early, so a long-lived message can never be squeezed by a busy
               fight. Two other popups get the life they always asked for and
               never had: the kill banner (2.5s) and the operator announcement
               (5s, gameEvents.js), which is the only on-screen surface a
               server announcement has. */
            var _dnTtl = ((_dn[_dnR].ttl || 1.5) * 1000);
            if (_dnNow - _dn[_dnR].ts < _dnTtl) {
              if (_dnW !== _dnR) _dn[_dnW] = _dn[_dnR];
              _dnW++;
            } else {
              /* ═══ v2.3.1741: RELEASE THE PIXI OBJECTS THIS DROPS ═══
                 Owner: "the game slowed down significantly towards the end
                 (as if framerate drop was slowly accumulating)... lots of
                 monster killing... it fixed after reloading."

                 THIS LOOP WAS THE LEAK.  A damage popup owns three display
                 objects (_pixiText, _pixiIcon, _pixiSub) minted by
                 effectsRenderer._updateDamageNumbers and parented to the
                 damageNumbers layer.  The ONLY code that destroys them is
                 that renderer's own expiry, at a 1.5s TTL — and this prune
                 drops the entry at 1.2s.  The shorter window always wins, so
                 the renderer never saw an expired entry again and every
                 popup's Text and icon stayed in the layer for the whole
                 session.  One orphan per damage number, which is why it
                 tracked how much you killed, why it grew for twenty minutes,
                 and why a reload cleared it.

                 Measured with tools/qa/mp/mp-soak.mjs: the damageNumbers
                 layer went 32 -> 312 children in five minutes and the mean
                 frame time climbed 31.4ms -> 38.9ms.

                 Fixed HERE rather than by widening the window to 1.5s+: two
                 TTLs that must stay ordered is the same bug waiting to come
                 back the next time either number is tuned.  Whoever drops the
                 entry releases what it owns. */
              var _dnDead = _dn[_dnR];
              if (_dnDead._pixiText && !_dnDead._pixiText.destroyed) _dnDead._pixiText.destroy();
              if (_dnDead._pixiIcon && !_dnDead._pixiIcon.destroyed) _dnDead._pixiIcon.destroy();
              if (_dnDead._pixiSub && !_dnDead._pixiSub.destroyed) _dnDead._pixiSub.destroy();
              _dnDead._pixiText = null;
              _dnDead._pixiIcon = null;
              _dnDead._pixiSub = null;
            }
          }
          if (_dnW !== _dn.length) _dn.length = _dnW;
        }

        /* ═══ PLAYTIME TRACKING — increment every ~60 frames (1 second) ═══ */
        if ((_S$rpg11 = S.rpg) !== null && _S$rpg11 !== void 0 && _S$rpg11._compStats) {
          if (!S._playtimeTick) S._playtimeTick = 0;
          S._playtimeTick++;
          if (S._playtimeTick % 60 === 0) S.rpg._compStats.playtimeSeconds++;
        }

        /* §CW — Clan war timer — check if active war has ended */
        if (S._activeClanWar && S._activeClanWar.status === 'active' && Date.now() > S._activeClanWar.endTime) {
          var war = S._activeClanWar;
          war.status = 'ended';
          var cWin = war.challenger.score > war.defender.score ? war.challenger.tag : war.defender.score > war.challenger.score ? war.defender.tag : 'tie';
          war.winner = cWin;
          /* Broadcast war end */
          if (S.channel) act('clan_war_end', {   /* v2.3.5192: through the action door (actions.js) */
            warId: war.id,
            winner: cWin
          });
          /* Award rewards */
          var isWinner = S._clanData && cWin === S._clanData.tag;
          var reward = cWin === 'tie' ? CLAN_WAR_REWARDS.loser : isWinner ? CLAN_WAR_REWARDS.winner : CLAN_WAR_REWARDS.loser;
          /* v2.3.2301: gated, matching its already-gated sibling in
             gameEvents.js.  This was the last ungated legacy clan payout in
             the client -- a local coin/AP mint the worker never authorised.
             It became reachable in a new way once Leave Clan started actually
             leaving: leave, let a stale _activeClanWar run out its timer, and
             collect a phantom "WAR WON!" plus gold for a clan you are not in.
             Against a registry-capable worker the war is settled server-side.
             v2.3.4912: and the page's own mint for any other worker is gone,
             with the MVP bonus below: gold and points are the worker's
             (CLAUDE.md §5). */
          pushDmgPopup(S, P.x, P.y - 55, cWin === 'tie' ? 'War ended in a TIE!' : isWinner ? 'WAR WON!' : 'War lost...', isWinner ? '#D8A94D' : '#D95C54');
          pushDmgPopup(S, P.x, P.y - 40, '+' + reward.gold + 'G +' + reward.ap + 'AP', '#D8A94D');
          if (isWinner) BT_AUDIO.levelUp();else BT_AUDIO.beep(150, 0.1, 0.15, 'triangle');
          S.screenShake = 8;
          setTimeout(function () {
            S._activeClanWar = null;
          }, 10000);
        }

        /* §15 Tutorial progression — teach by doing */
        /* v2.3.1239: owner feedback — only advance (and write bt_tutorial)
           once the player has opted in via the "Start tour" prompt; a
           player who declined (or hasn't chosen yet) is left untouched. */
        if (S._tourStarted && S._tutorialStep >= 0 && S._tutorialStep < 8) {
          var _S$monsters, _S$rpg12;
          var moved = Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01;
          if (S._tutorialStep === 0 && moved) {
            /* Step 0→1: Player moved! */
            setTutorialStep(1);
            try {
              localStorage.setItem('bt_tutorial', '1');
            } catch (e) {}
          }
          if (S._tutorialStep === 1 && (S._dodgeRoll || S._hasDodged)) {
            /* Step 1→2: Player dodged! */
            setTutorialStep(2);
            try {
              localStorage.setItem('bt_tutorial', '2');
            } catch (e) {}
          }
          if (S._tutorialStep === 2 && S.isSwinging) {
            /* Step 2→3: Player attacked! */
            setTutorialStep(3);
            try {
              localStorage.setItem('bt_tutorial', '3');
            } catch (e) {}
          }
          if (S._tutorialStep === 3 && (_S$monsters = S.monsters) !== null && _S$monsters !== void 0 && _S$monsters.some(function (m) {
            return !m.alive;
          })) {
            /* Step 3→4: Player killed a monster! */
            setTutorialStep(4);
            try {
              localStorage.setItem('bt_tutorial', '4');
            } catch (e) {}
          }
          if (S._tutorialStep === 4 && S.currentZone !== 'town') {
            /* Step 4→5: Left town! */
            setTutorialStep(5);
            try {
              localStorage.setItem('bt_tutorial', '5');
            } catch (e) {}
          }
          if (S._tutorialStep === 5 && (((_S$rpg12 = S.rpg) === null || _S$rpg12 === void 0 ? void 0 : _S$rpg12.level) || 1) >= 3) {
            /* Step 5→6: Reached level 3.  v2.3.1147: was jumping
               straight to 7, which skipped the step-6 "Tutorial
               complete" message forever (the banner hides at >=7). */
            setTutorialStep(6);
            try {
              localStorage.setItem('bt_tutorial', '6');
            } catch (e) {}
          }
          if (S._tutorialStep === 6) {
            /* Tutorial complete -- v2.3.1147: dwell ~6 s so the
               completion message is actually readable (previously
               advanced to 10 on the very next frame). */
            if (!S._tutorialDoneAt) {
              S._tutorialDoneAt = Date.now();
            } else if (Date.now() - S._tutorialDoneAt > 6000) {
              setTutorialStep(10);
              try {
                localStorage.setItem('bt_tutorial', '10');
              } catch (e) {}
            }
          }
        }

        /* v2.3.6660: the camera moves by your step, then closes what gap is left, so the view follows you, not your speed: no slide forward on a push, back on a roll-off; the punch, the chase's rates and their frame-rate power moved whole (game/cameraFollow.js; `?camfollow=0` the old lead and chase; card GR part 2) */
        followCamera(S, P.x, P.y, W, H, dx, dy, Date.now(), !sw('camfollow'), menus3CamShift(H));   /* v2.3.6861: the new panel open upright: the view aims lower so the bro stays above it (card MN step 4) */
        /* v2.3.819: clamp the camera to the map so the viewport never shows
           the out-of-bounds void.  Player movement is already bounded to the
           same ZONE_W/ZONE_H (the P.x/P.y clamp above), so the player keeps
           running toward the screen edge while the camera holds at the map
           boundary -- centered in open areas, edge-locked near the borders.
           Maps narrower/shorter than the viewport (only possible on a very
           wide desktop window) center instead, since some void is then
           unavoidable. */
        /* ═══ v2.3.2932: CLAMP TO THE ZONE YOU ARE IN NOW ═══
           ZONE_W/ZONE_H were read at the top of the frame, BEFORE
           handleZoneTransitions -- deliberately, for the water check.  But
           on the frame a zone change lands, the transition has just snapped
           the camera onto the player in the NEW zone, and clamping that to
           the OLD zone's size pinned it in the old map's far corner; the
           camera then slid in from there over the next ~15 frames.  On a
           1024 px spoke that is a flick nobody noticed.  On the world trial's
           13,312 px island it was a sweep across the whole map, and the
           streamed ground dutifully loaded every piece along the way
           (mp-worldtrial caught 17 wasted loads on arrival). */
        var _camZone = ZONES[S.currentZone];
        var _camZW = _camZone ? _camZone.w * TILE : ZONE_W,
          _camZH = _camZone ? _camZone.h * TILE : ZONE_H;
        var _maxCamX = _camZW - W;
        var _maxCamY = _camZH - H;
        S.camera.x = _maxCamX <= 0 ? _maxCamX / 2 : Math.max(0, Math.min(_maxCamX, S.camera.x));
        S.camera.y = _maxCamY <= 0 ? _maxCamY / 2 : Math.max(0, Math.min(_maxCamY, S.camera.y));

        /* Broadcast position — slim payload for speed */
        var now = performance.now();
        /* ═══ v2.3.2263: A LUNGE IS MOVEMENT, SO IT HAS TO BE BROADCAST LIKE ONE ═══
           Owner: "Sword dash deals damage when attacking using the proximity
           based targeted attack but not when you tap to lock on a monster from
           across the screen.  It always says miss when I do that."

           `dx`/`dy` are the STICK, and the lunge does not use it -- the dash
           block writes S.player.x/y directly.  So with no thumb on the left
           disc this whole gate was false for the entire dash, and the only
           thing that sent a position was the 1s idle keepalive.  The worker
           therefore still had the player standing where the lunge STARTED when
           the strike arrived, and _handleAbility range-checks from exactly
           that: radius 70, or `reach` 240 for a declared target.

           Which is the owner's asymmetry, exactly.  A proximity lunge covers
           ~150-200px, so the stale position is still inside 240 and the hit is
           accepted; a lunge across the screen covers 500-800px, so it is not,
           and the worker answers whiff -- "Missed!" -- while the client shows
           the bro standing on top of the monster.  Measured: mp-dashhit's far
           round closes 794 -> 48px on screen and the monster takes nothing.

           S._dodgeRoll is already in this term for the identical reason -- it
           is the other move that repositions the player without the stick --
           so the lunge joins it rather than getting a mechanism of its own. */
        /* v2.3.2996: ...and so does a mummy's gust (game/elemHits.js), for the
           same reason again: shoved while standing still, the only thing that
           told the worker where you landed was the 1 s keepalive, so for up to
           a second it kept you where the hit found you -- and a monster's next
           swing is measured from there.  mp-elemhits caught it 46 px apart. */
        /* v2.3.3017: + a jump, which can carry you with no thumb on the stick */
        var isMoving = dx || dy || S._dodgeRoll || S._bashDash || S._gust || S._jump;
        /* v2.3.396: also broadcast when the facing changes while standing
           (turning to aim without moving) so remote clients see the turn --
           the move payload now carries the true rendered facing (f). */
        var _facingChanged = S._renderFacing && S._renderFacing !== S._lastBroadcastFacing;
        /* v2.3.1092: broadcast the current harvest/extraction activity so other
           players SEE this player mining/chopping/fishing/cooking/lighting a
           fire. Harvesting is stationary, so the move gate (movement OR facing
           change) would never fire while gathering — add an extraction-change
           trigger plus a ~500ms heartbeat so a peer that joins mid-harvest
           picks it up promptly. Codes: mine|chop|fish|cook|fire (null = none). */
        var _exSkill = (S._extraction && (S._extraction.status === 'waiting' || S._extraction.status === 'ready')) ? S._extraction.skill : null;
        var _exCode = S._firemaking ? 'fire'
          : _exSkill === 'mining' ? 'mine'
          : _exSkill === 'woodcutting' ? 'chop'
          : _exSkill === 'fishing' ? 'fish'
          : _exSkill === 'cooking' ? 'cook'
          : null;
        /* v2.3.3439: and a step on a bed of your farm, so the others there see
           your farmer at it ('farm:<step>:<n>', game/farmWork.js farmExCode) */
        if (!_exCode && S._farmWork && farmMovesZone(S.currentZone)) _exCode = farmExCode(S._farmWork.step, S._farmWork.n);   /* v2.3.7005: and a town plot's */
        var _exChanged = _exCode !== (S._lastBroadcastEx || null);
        /* v2.3.3254: not for the quiet phone (game/quietPhone.js): the
           worker's own roster carries every near player's `ex` whole every
           second (tick.js), which is what a watcher arriving mid-harvest needs;
           the start and the stop still go at once (_exChanged) */
        var _quietPh = quietOn(S);
        var _exHeartbeat = !_quietPh && !!_exCode && (now - (S._lastExBroadcast || 0) > 500);
        /* ═══ v2.3.2915: AND WHICH TREE ═══
           Your screen draws the lumberjack at the tree you are chopping
           (effectsRenderer chopStandInSpot), and you chop from wherever the
           tree offered you the button -- up to a couple of hundred px from
           its base.  `ex: 'chop'` says THAT you are chopping, not WHERE, and
           the worker relays only the fields it knows (tick.js), so a watcher
           drew your lumberjack at your position, up in the canopy.  This names
           the tree on the relay that already carries campfire_lit, player_swing
           and emote: no server change, deploy-order safe both ways (an old
           watcher ignores the event, a new one without it keeps the old
           placement).  Sent when the chop starts, then every 2 s so a watcher
           who arrives mid-chop picks it up -- 0.5/s against the relay's 4/s. */
        if (_exCode === 'chop' && S.channel && S._extraction && S._extraction.nodeRef) {
          var _gnRef = S._extraction.nodeRef;
          var _gnId = S._extraction.nodeId != null ? String(S._extraction.nodeId) : null;
          if (_gnId !== S._lastGatherNodeId || now - (S._lastGatherNodeAt || 0) > 2000) {
            S._lastGatherNodeId = _gnId;
            S._lastGatherNodeAt = now;
            try {
              act('gather_node', {   /* v2.3.5192: through the action door (actions.js) */
              id: S.myId, node: _gnId, x: _gnRef.x, y: _gnRef.y, zone: S.currentZone || 'town',
            });
            } catch (e) {}
          }
        } else if (_exCode !== 'chop') {
          S._lastGatherNodeId = null;
          S._lastGatherNodeAt = 0;
        }
        /* v2.3.1107: explicit REST packet on the moving->stopped edge.
           Stopping used to be signaled by SILENCE (the gate below only fires
           while moving), so peers never got a final vx=0/vy=0 + resting
           position -- their copy coasted on decaying velocity PAST the real
           spot, and the position-delta facing fallback then read the
           convergence as walking backwards.  The staleness timeout, velocity
           snap-to-zero and hysteresis (v2.3.840) all compensate for that
           missing packet; this sends the packet.  P.vx/vy are already 0 on
           the stop frame, so the normal payload below carries the rest state. */
        /* Latched (not edge-only): if the 22ms throttle blocks the exact stop
           frame, the pending flag holds the rest packet for the next slot
           instead of dropping it until the keepalive. Cleared on actual send. */
        if (S._wasMovingBcast && !isMoving) S._restPending = true;
        S._wasMovingBcast = !!isMoving;
        var _justStopped = !!S._restPending;
        /* v2.3.1107: 1 Hz idle keepalive -- same medicine v2.3.1092 gave the
           harvest code (`ex`).  If a facing/rest broadcast is ever lost or a
           peer joins mid-idle, the next keepalive self-heals within a second
           instead of leaving the remote stuck on stale facing forever. */
        var _idleKeepalive = now - S.lastBroadcast > 1000;
        /* v2.3.1110: shield up/down must broadcast IMMEDIATELY.  The
           authoritative ps.blocking rides ONLY on move packets (the wsClient
           shim injects blocking: !!S._shieldUp into every move) and raising
           a shield while standing still fired none of the gate conditions --
           the server kept applying full monster/PvP damage for up to 1 s
           (until the idle keepalive) while the shield was visibly up.  This
           was the dominant "blocking sometimes doesn't work" mechanism, and
           it also starved the PvP lag-comp history of the blocking flag. */
        var _blockNow = !!S._shieldUp;
        var _blockChanged = _blockNow !== !!S._lastBroadcastBlocking;
        /* v2.3.1726: shield ROTATION must broadcast too, not just up/down.
           The authoritative facing (ba) rides only on move packets, and a
           stationary player steering the shield fired none of the gate
           conditions — the server kept testing the arc against a facing up
           to 1 s stale (the idle keepalive), which is a lifetime against a
           1.5 s monster swing cadence.  Same medicine as v2.3.1110 gave
           up/down.  0.05 rad (~3°) of hysteresis so analog ring jitter
           doesn't defeat the 22 ms throttle's purpose. */
        var _baNow = _blockNow && typeof S._shieldAngle === 'number' ? S._shieldAngle : null;
        var _baChanged = _baNow !== null &&
          (typeof S._lastBroadcastBa !== 'number' || Math.abs(_baNow - S._lastBroadcastBa) > 0.05);
        /* v2.3.1107: 33ms -> 22ms send throttle, matching the server's 22ms
           tick.  At 33ms roughly every third server tick relayed a stale
           position; matching cadences means every tick can carry fresh data.
           Delta ticks keep the cost small; revisit if iPhone battery/network
           profiling ever flags it. */
        /* v2.3.3254: with the quiet phone's keepalive 10 s apart (below), what
           it used to carry within a second goes at once instead: dying or
           coming back (ps.dead, which the worker's cook, forge and amulet
           gates read), and the gear (the worker's copy, as the move carries
           it; the look relay carries it to the others too) */
        var _deadNow = !!(S.rpg && S.rpg.hp <= 0);
        var _deadChanged = _quietPh && _deadNow !== !!S._lastBroadcastDead;
        var _gearNow = _quietPh ? getEquip('chest') + '|' + getEquip('legs') + '|' + getEquip('shoulders') : null;
        var _gearChanged = _quietPh && _gearNow !== S._lastBroadcastGear;
        /* ...and so does a place or zone changed with no thumb on the stick (a
           snap onto a harvest's stance, a shove, a door's arrival): the
           keepalive used to tell the worker within a second, this tells it at
           once.  2 px, the diet's own error (game/moveDiet.js). */
        var _zoneNowB = S.currentZone || 'town';
        var _posChanged = _quietPh && typeof S._lastBroadcastX === 'number'
          && (Math.abs(P.x - S._lastBroadcastX) > 2 || Math.abs(P.y - S._lastBroadcastY) > 2 || _zoneNowB !== S._lastBroadcastZone);
        if ((now - S.lastBroadcast > 22 && (isMoving || _facingChanged || _exChanged || _exHeartbeat || _justStopped || _blockChanged || _baChanged || _deadChanged || _gearChanged || _posChanged)) || _idleKeepalive) {
          S.lastBroadcast = now;
          S._lastBroadcastFacing = S._renderFacing;
          if (S.channel) {
            /* ═══ v2.3.3254: THE QUIET PHONE'S KEEPALIVE (game/quietPhone.js) ═══
               The 1 s keepalive above still runs this block -- the away
               logout and the look below ride its slot -- but a standing
               phone's MOVE now goes once, KEEP_CONFIRM_MS after the last one
               (it heals a refused last step, as the keepalive did), then
               every KEEP_QUIET_MS: the worker's roster already gives every
               near phone each player whole every second (tick.js), the
               keepalive's other job since v2.3.1112. */
            var _kaOnly = !(isMoving || _facingChanged || _exChanged || _exHeartbeat || _justStopped || _blockChanged || _baChanged || _deadChanged || _gearChanged || _posChanged);
            var _kaHeld = _quietPh && _kaOnly && !keepaliveDue(Date.now() - (S._lastMoveBroadcast || 0), !!S._kaConfirmed);
            if (!_kaHeld && S.channel && (!S._lastMoveBroadcast || Date.now() - S._lastMoveBroadcast > 22)) {
              S._kaConfirmed = _kaOnly;
              S._lastMoveBroadcast = Date.now();
              /* Calculate effective velocity — use dodge direction during roll */
              var bcastVx = P.vx;
              var bcastVy = P.vy;
              if (S._dodgeRoll) {
                bcastVx = Math.cos(S._dodgeRoll.angle) * 6;
                bcastVy = Math.sin(S._dodgeRoll.angle) * 6;
              }
              act('move', {   /* v2.3.5192: through the action door (actions.js) */
                i: S.myId,
                x: Math.round(P.x * 10) / 10,
                y: Math.round(P.y * 10) / 10,
                d: P.dir,
                f: S._renderFacing || null,
                z: S.currentZone || 'town',
                vx: Math.round(bcastVx * 100),
                vy: Math.round(bcastVy * 100),
                /* v2.3.599: carry equipped gear so remote clients reflect
                   armour on/off live (the renderer reads other.equip; it was
                   only set at join/state_sync, so armour removal never showed
                   for others).  Short ids, cheap. Standing-still changes ride
                   the 2s `track` below + the player_update remap. */
                eqc: getEquip('chest'),
                eql: getEquip('legs'),
                eqs: getEquip('shoulders'),
                /* v2.3.1092: current harvest activity (null when not gathering). */
                ex: _exCode
              });
              S._lastBroadcastEx = _exCode;
              if (_exCode) S._lastExBroadcast = now;
              S._restPending = false; /* v2.3.1107: rest packet delivered */
              S._lastBroadcastBlocking = _blockNow; /* v2.3.1110 */
              S._lastBroadcastBa = _baNow; /* v2.3.1726 */
              S._lastBroadcastDead = _deadNow; /* v2.3.3254 */
              S._lastBroadcastGear = _gearNow; /* v2.3.3254 */
              S._lastBroadcastX = P.x; S._lastBroadcastY = P.y; S._lastBroadcastZone = _zoneNowB; /* v2.3.3254 */
            }
            /* ═══ v2.3.1913: LOG OUT AN IDLE CHARACTER ═══
               Owner: "Sometimes I login to the game and see characters I
               played in separate window hours ago just idle.  Game should
               be logging out characters after 2 mins."
               _lastInputAt (v2.3.1324) is stamped by window-capture
               touchstart/pointerdown/keydown, so it counts a thumb on a
               panel just as much as a thumb on the joystick -- which is
               the reason the hang-up lives HERE and not only in the
               worker's AFK sweep: the worker can only see packets, and a
               player reading the market sends none.  The worker's sweep
               (v2.3.1913, server/src/tick.js) stays as the backstop for a
               page that is frozen, old, or lying.
               Rides the 2 s track slot rather than its own timer: this is
               a 2-minute deadline, 2 s of granularity is free, and a
               frozen page runs neither. */
            /* v2.3.3251: a harvest's HITS are play, not idleness.  The top
               tiers take up to ~2 minutes of swings now (gathering.js
               GATHER_NODE_HP: 104 s on obsidian at Mining 15) with nothing
               to touch until the gesture, and a logout at 2 minutes would
               end the very harvest it was waiting on.  Only while the hits
               run: `ready` waits for the player, and waiting there is idle
               like anything else. */
            if (S._extraction && S._extraction.status === 'waiting' && S._extraction.hits && S._extraction.hits.plan && !S._extraction.locked) {
              S._lastInputAt = Date.now();
            }
            if (S.channel && S.channel.idleLogout &&
                Date.now() - (S._lastInputAt || Date.now()) > IDLE_LOGOUT_MS) {
              S.channel.idleLogout();
            }
            if (S.channel && (!S._lastTrack || Date.now() - S._lastTrack > 2000)) {
              var _rpg$lifeSkills7, _rpg$lifeSkills$pets, _rpg$_anniversaryItem, _rpg$armor, _rpg$shield, _rpg$amulet, _rpg$_compStats, _rpg$_compStats2, _rpg$_compStats3, _rpg$_compStats4, _rpg$_compStats5, _rpg$_compStats6, _rpg$_compStats7, _rpg$_compStats8, _S$_clanData2, _S$_clanData3, _S$_clanData4;
              S._lastTrack = Date.now();
              var _rpg = S.rpg;
              var _aw = getActiveWeapon(_rpg);
              S.channel.track({
                ac: accTrack(S),   /* v2.3.4545: the basic shots fired since this join, a weapon (game/accuracy.js) */
                x: P.x,
                y: P.y,
                name: S.myName,
                color: S.myColor,
                avatar: S.myAvatar,
                /* v2.3.1324: away flag — 2min without input.  Peers get
                   it via the player_update Object.assign for free; the
                   server never interprets it (friends.md). */
                aw: Date.now() - (S._lastInputAt || Date.now()) > IDLE_LOGOUT_MS ? 1 : 0,
                dir: P.dir,
                bt: S.bodyTorso,
                bl: S.bodyLegs,
                hw: getHeadwear(),
                fh: getFacialHair(),
                hr: getHair(),
                sk: getSkin(),
                hc: getHairColor(),
                htc: getHatColor(),
                ewc: getEyewearColor(),   /* v2.3.2424 */
                fhc: getFacialHairColor(),
                ew: getEyewear(),   /* v2.3.2361: eyewear, on the relay road as well as the join road (the v2.3.1939 lesson) */
                es: getEyeStyle(),   /* v2.3.2643: same road, same lesson */
                sc: getSpecies(),   /* v2.3.2682: same road, same lesson */
                st: getShirt(),
                stc: getShirtColor(),
                ec: getEyeColor(),   /* v2.3.1930 */
                /* v2.3.1939: the drawn shirt, only when drawn */
                sa: artHasInk(getShirtArt('front')) ? getShirtArt('front') : undefined,
                sb: artHasInk(getShirtArt('back')) ? getShirtArt('back') : undefined,
                /* v2.3.1940: the drawn pants print and the chest tattoo. */
                pa: artHasInk(getArt('pants')) ? getArt('pants') : undefined,
                ta: artHasInk(getArt('tattoo')) ? getArt('tattoo') : undefined,
                /* v2.3.1953: height and frame, so a build changed mid-session
                   reaches everyone on the next relay rather than only on their
                   next join.  Omitted entirely at average/medium. */
                hg: wireHeight(),
                fr: wireFrame(),
                /* v2.3.1961: the face and arm tattoos, which v2.3.1949 put on
                   the join frame and on BOTH server gates (JOIN_COSMETIC_KEYS
                   and TRACK_COSMETIC_KEYS) but not here -- so the two newest
                   canvases were the only ones the relay could not carry.  No
                   allowlist moves for this: the worker has admitted them since
                   v2.3.1949; this is the sender finally sending them.  Same
                   only-when-drawn rule as the four above. */
                tf: artHasInk(getArt('tattooFace')) ? getArt('tattooFace') : undefined,
                tm: artHasInk(getArt('tattooArm')) ? getArt('tattooArm') : undefined,
                tb: artHasInk(getArt('tattooHeadBack')) ? getArt('tattooHeadBack') : undefined,   /* v2.3.2043 */
                tr: artHasInk(getArt('tattooBack')) ? getArt('tattooBack') : undefined,   /* v2.3.2148 */
                /* v2.3.2428: the back of the trousers.  Same only-when-drawn
                   rule as the six above, and admitted by both server gates in
                   the same change -- a drawing key on one gate and not the
                   other appears on join and vanishes two seconds later. */
                pb: artHasInk(getArt('pantsBack')) ? getArt('pantsBack') : undefined,
                /* v2.3.1941: clothing patterns. */
                sp: getPattern('shirt') || undefined,
                pp: getPattern('pants') || undefined,
                fp: getPattern('shoes') || undefined,   /* v2.3.1944 */
                eqc: getEquip('chest'),
                eql: getEquip('legs'),
                eqs: getEquip('shoulders'),
                /* v2.3.2084: the UNDER-SHIRT, which this payload has never
                   carried.  It rode the join frame alone, so peers lost it on
                   the first relay and fell back to deriving a garment from the
                   legacy `st` style -- and the two disagree about the default
                   (the gear slot dresses every new player in a tshirt, `st` is
                   'none' until somebody picks a style), so an ordinary player
                   was drawn bare-chested on every other screen.  Same shape as
                   the three above it. */
                eqst: getEquip('shirt'),
                pt: getPants(),
                sh: getShoes(),
                rpgLv: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.level) || 1,
                rpgHp: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.hp) || 50,
                rpgMaxHp: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.maxHp) || 50,
                bs: S.bodySize || 'slim',
                zone: S.currentZone || 'town',
                wpnType: (_aw === null || _aw === void 0 ? void 0 : _aw.type) || 'greatsword',
                /* v2.3.1760: the metal, so peers draw the weapon you are
                   actually holding.  Sent as the raw blacksmith tier — the
                   receiving renderer decides what is a metal (weaponMaterial),
                   which keeps the rule in ONE place rather than on both sides
                   of the wire. */
                wpnMat: (_aw === null || _aw === void 0 ? void 0 : _aw.gearBase) || undefined,
                wpnE1: (_aw === null || _aw === void 0 ? void 0 : _aw.element1) || null,
                wpnE2: (_aw === null || _aw === void 0 ? void 0 : _aw.element2) || null,
                rep: S._pvpReputation || 'neutral',
                pet: (_rpg === null || _rpg === void 0 || (_rpg$lifeSkills7 = _rpg.lifeSkills) === null || _rpg$lifeSkills7 === void 0 ? void 0 : _rpg$lifeSkills7.activePet) != null ? (_rpg$lifeSkills$pets = _rpg.lifeSkills.pets) === null || _rpg$lifeSkills$pets === void 0 || (_rpg$lifeSkills$pets = _rpg$lifeSkills$pets[_rpg.lifeSkills.activePet]) === null || _rpg$lifeSkills$pets === void 0 ? void 0 : _rpg$lifeSkills$pets.emoji : null,
                mask: (_rpg === null || _rpg === void 0 ? void 0 : _rpg._activeMask) || null,
                cape: _rpg !== null && _rpg !== void 0 && (_rpg$_anniversaryItem = _rpg._anniversaryItems) !== null && _rpg$_anniversaryItem !== void 0 && _rpg$_anniversaryItem.find(function (a) {
                  return a.type === 'cape';
                }) ? true : false,
                /* Extended RPG data for inspect card.
                   v2.3.2926: wrapped in Object.assign so the Inspect card's
                   four additions (combat levels, active pet, farm plots ready,
                   the server's kill count -- profileRelayFields in
                   ui/panels/playerProfile.js, which says why each) ride the
                   same blob.  No worker change: the track gate admits rpgData
                   as one bounded nested object, whatever its keys. */
                rpgData: Object.assign({
                  weapon: (_aw === null || _aw === void 0 ? void 0 : _aw.name) || 'Fists',
                  armor: (_rpg === null || _rpg === void 0 || (_rpg$armor = _rpg.armor) === null || _rpg$armor === void 0 ? void 0 : _rpg$armor.name) || 'Rags',
                  shield: (_rpg === null || _rpg === void 0 || (_rpg$shield = _rpg.shield) === null || _rpg$shield === void 0 ? void 0 : _rpg$shield.name) || null,
                  amulet: (_rpg === null || _rpg === void 0 || (_rpg$amulet = _rpg.amulet) === null || _rpg$amulet === void 0 ? void 0 : _rpg$amulet.name) || null,
                  power: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.power) || 0,
                  vitality: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.vitality) || 0,
                  endurance: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.endurance) || 0,
                  agility: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.agility) || 0,
                  mind: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.mind) || 0,
                  ap: (_rpg === null || _rpg === void 0 ? void 0 : _rpg.achievementPoints) || 0,
                  kills: (_rpg === null || _rpg === void 0 || (_rpg$_compStats = _rpg._compStats) === null || _rpg$_compStats === void 0 ? void 0 : _rpg$_compStats.monstersKilled) || 0,
                  pvpKills: (_rpg === null || _rpg === void 0 || (_rpg$_compStats2 = _rpg._compStats) === null || _rpg$_compStats2 === void 0 ? void 0 : _rpg$_compStats2.pvpKills) || 0,
                  pvpDeaths: (_rpg === null || _rpg === void 0 || (_rpg$_compStats3 = _rpg._compStats) === null || _rpg$_compStats3 === void 0 ? void 0 : _rpg$_compStats3.pvpDeaths) || 0,
                  deaths: (_rpg === null || _rpg === void 0 || (_rpg$_compStats4 = _rpg._compStats) === null || _rpg$_compStats4 === void 0 ? void 0 : _rpg$_compStats4.deaths) || 0,
                  quests: (_rpg === null || _rpg === void 0 || (_rpg$_compStats5 = _rpg._compStats) === null || _rpg$_compStats5 === void 0 ? void 0 : _rpg$_compStats5.questsCompleted) || 0,
                  playtime: Math.floor(((_rpg === null || _rpg === void 0 || (_rpg$_compStats6 = _rpg._compStats) === null || _rpg$_compStats6 === void 0 ? void 0 : _rpg$_compStats6.playtimeSeconds) || 0) / 60),
                  dungeons: (_rpg === null || _rpg === void 0 || (_rpg$_compStats7 = _rpg._compStats) === null || _rpg$_compStats7 === void 0 ? void 0 : _rpg$_compStats7.dungeonsCleared) || 0,
                  goldEarned: (_rpg === null || _rpg === void 0 || (_rpg$_compStats8 = _rpg._compStats) === null || _rpg$_compStats8 === void 0 ? void 0 : _rpg$_compStats8.totalGoldEarned) || 0,
                  lifeTotal: function () {
                    var ls = _rpg === null || _rpg === void 0 ? void 0 : _rpg.lifeSkills;
                    if (!ls) return 0;
                    return LIFE_SKILLS.reduce(function (s, k) {
                      var _ls$k;
                      return (((_ls$k = ls[k]) === null || _ls$k === void 0 ? void 0 : _ls$k.level) || 0) + s;
                    }, 0);
                  }(),
                  clanTag: ((_S$_clanData2 = S._clanData) === null || _S$_clanData2 === void 0 ? void 0 : _S$_clanData2.tag) || null,
                  clanName: ((_S$_clanData3 = S._clanData) === null || _S$_clanData3 === void 0 ? void 0 : _S$_clanData3.name) || null,
                  clanColor1: ((_S$_clanData4 = S._clanData) === null || _S$_clanData4 === void 0 ? void 0 : _S$_clanData4.color1) || null
                }, profileRelayFields(_rpg, S))
              });
            }
          }
        }
        /* Attack energy recharge */
        S._atkEnergy = (_S$_atkEnergy = S._atkEnergy) !== null && _S$_atkEnergy !== void 0 ? _S$_atkEnergy : 100;
        if (S._atkEnergy < 100) S._atkEnergy = Math.min(100, S._atkEnergy + 0.5);

        /* §2.3 Shield — drains stamina while held. 10/sec = 10 second hold
           at 100 max stamina (was 20/sec → 5 s; user reported shield
           "losing its hold" while finger was still down — auto-release
           on stamina-out happening sooner than expected). */
        /* v2.3.1726: keyboard shield tracks the mouse.  The block ring
           writes S._shieldAngle every RAF frame on touch; this is the
           desktop twin, gated on _shieldKb (set only by the Q handler) so
           it can never fight the ring on a touch device that also has a
           mouse plugged in. */
        if (S._shieldUp && S._shieldKb && typeof S._mouseAimAngle === 'number') {
          /* ═══ v2.3.3847: THE TOGGLED GUARD: AT WHAT IS NEAR, ELSE THE POINTER ═══
             The owner: "right click should just hold up shield until you
             click right click again. You should also be able to just hold it
             up and point if there's no monsters around."  With a lock, the
             player who just hit you, or a monster or fighter near
             (shieldTargetAngle), the guard faces it, as a phone's does; with
             nothing near it follows the pointer -- live, from where the
             pointer is on the screen NOW (deskPointerAngle), so walking with
             the mouse still keeps it on the pointer.  `?shieldaim=mouse`:
             the pointer always, monsters or not (the owner's to choose). */
          if (S._shieldAimMouse == null) S._shieldAimMouse = shieldFollowsPointerAlways(pageAddress());   /* v2.3.5342: the page's one reader */
          var _sta = S._shieldAimMouse ? null : shieldTargetAngle(S);
          var _spa = deskPointerAngle(S);
          S._shieldAngle = _sta != null ? _sta : (_spa != null ? _spa : S._mouseAimAngle);
        } else if (S._shieldUp) {
          /* v2.3.2242: a raised shield faces the locked target every frame --
             BlockRing's lerp used to do this; the toggle button has no finger
             on it to steer, so the game is the only steer there is.
             ═══ v2.3.2472: ...AND WHEN THERE IS NO LOCK, THE NEAREST MONSTER ═══
             Owner decision D8: with the button back on bow and staff it
             "auto-aims at the nearest monster".  This branch used to REQUIRE a
             lock, which those two weapons almost never have (they acquire
             nothing automatically -- a tap is their only lock), so a raised
             guard kept whatever angle raiseShieldToggle seeded it with and
             never turned again as the fight moved.  The whole ladder lives in
             shieldAimAngle (lock -> nearest -> remembered -> aim -> facing), so
             calling it unconditionally is what hands those weapons the live
             tracking melee has had since v2.3.2242 -- and it is a no-op when
             there is nothing to point at, because the ladder then returns the
             angle already stored.
             v2.3.2451's `_rShieldSteered` term is gone with the hold gesture
             that set it: nothing on the sticks steers the arc any more. */
          S._shieldAngle = shieldAimAngle(S);
        }
        blockFlashFrame(S, Date.now());   /* v2.3.6947: the Block button's flash when a parry is on (ui/panels/blockFlash.js; card OG part 27) */
        if (S._shieldUp && S.rpg) {
          /* ═══ v2.3.1704: HOLDING A SHIELD IS FREE ═══
             Owner: "make it so holding shield doesn't drain energy.  I need
             to figure out what to do with that.  For the demo I want you to
             be able to block as much as you want."
             So this is a DELIBERATE, TEMPORARY suspension of a balance rule,
             not a bug fix — the drain and the auto-release-at-zero it feeds
             are switched off behind one named flag rather than deleted, and
             the same flag exists on the worker (BLOCK_COSTS_STAMINA in
             server/src/index.js), which is the side that actually owns
             stamina.  Flip BOTH back to true to restore the old economy; the
             maths either side of the flag is untouched and still correct.
             (Old rule, for whoever flips it: 10 stamina/sec at 60fps =
             0.167/frame on this legacy client-authoritative path, × Bulwark
             block-stamina efficiency; the worker ran 5/tick at ~1.5 Hz.) */
          if (BLOCK_COSTS_STAMINA && !S._serverMonsters) {
            S.rpg.stamina = Math.max(0, (S.rpg.stamina || 0) - 0.167 * getBlockStaminaMult(S.rpg));
          }
          /* v2.3.1110: 100 -> 250 ms rolling window.  Every client-side
             block check gates on Date.now() < shieldEnd, and the window is
             refreshed only by this rAF loop -- a single frame hitch over
             100 ms (common on iPhone) silently expired the block while the
             shield was still up.  250 ms rides out hitches; release paths
             still zero it immediately. */
          S.shieldEnd = Date.now() + 250;
          if (BLOCK_COSTS_STAMINA && S.rpg.stamina <= 0) {
            S.rpg.stamina = 0;
            S._shieldCdUntil = Date.now() + 2000;
            S._shieldAutoReleased = true;
            /* v2.3.2242: the shared drop path (broadcast + bus + shieldEnd). */
            dropShield(S, 'stamina');
          }
        } else {
          S.shieldEnd = 0;
        }


        /* ══════════════════════════════════════════════════════════
           ── VISUAL SYSTEM UPDATES (pre-render simulation) ──
           Game logic extracted from the render section so that
           rendering becomes pure "read state, draw pixels."
           ══════════════════════════════════════════════════════════ */

        /* ── Screen-shake / facing / footstep / interp / remote-projectile:
           v2.3.814: moved verbatim to src/game/visualSystems.js
           (REBUILD-PLAN Phase 8, slice 6). ── */
        if (_steps) { _steps.end(0); _steps.begin(12); } updateVisualSystems(S); if (_steps) _steps.end(12);   /* v2.3.5340: legacy ends; the steps */

        /* ── Arrow projectile simulation — v2.3.813: moved verbatim to
           src/game/projectiles.js (REBUILD-PLAN Phase 8, slice 5). ── */
        if (_steps) _steps.begin(13); updateArrows(S, { setRpgState: setRpgState, setLevelUpMsg: setLevelUpMsg }); if (_steps) _steps.end(13);

        /* ── Slime projectile simulation — v2.3.813: moved verbatim to
           src/game/projectiles.js (REBUILD-PLAN Phase 8, slice 5). ── */
        if (_steps) _steps.begin(14); updateSlimeProjectiles(S); if (_steps) _steps.end(14);

        /* ── State cleanup flags — v2.3.815: moved verbatim to
           src/game/stateCleanup.js (REBUILD-PLAN Phase 8, slice 7). ── */
        if (_steps) _steps.begin(15); updateStateCleanup(S); if (_steps) _steps.end(15);

        /* ══════════════════════════════════════════════════════════
           ── RENDER ── PixiJS only.  The Canvas 2D fallback path was
           removed once every system finished migrating; if Pixi
           throws here we log + flag and let the next frame retry,
           instead of trying to re-init a defunct Canvas 2D pipeline.
           ══════════════════════════════════════════════════════════ */
        /* Sim/render split — always on, logs only on slow frames
           (>30 ms) and throttled to once every 500 ms to avoid spam
           in the mobile console.  Tells us whether the JS game-loop
           work (simMs) or the Pixi render (renderMs) is the
           bottleneck.  */
        /* Sim/render split — the render half moved verbatim to
           src/game/renderFrame.js (v2.3.816, REBUILD-PLAN Phase 8 slice 8).
           Frame-timing values (_perfNow/_perfDelta) computed at loop top
           are passed in; perfTracker recording lives in the module now. */
        if (_steps) _steps.begin(16); renderFrame(S, { pixiRef: pixiRef, canvas: canvas, nfts: nfts, perfNow: _perfNow, perfDelta: _perfDelta }); if (_steps) _steps.end(16);
        /* v2.3.4360: the page's marks on things IN the world (the first
           steps' box and arrow on Mayor Bro) are moved now, from the camera
           this frame was drawn with (ui/afterFrame.js) */
        if (_steps) _steps.begin(17); runAfterFrame(S); if (_steps) _steps.end(17);
      } catch (gameLoopErr) {
        /* v2.3.5340: the step that was open threw: counted, its first throw to the ring */
        var _stepThrew = _steps ? _steps.fault(gameLoopErr) : null;
        console.error('GameLoop error' + (_stepThrew ? ' (step ' + _stepThrew + ')' : '') + ':', gameLoopErr.message, gameLoopErr.stack);
      }
    };
    perfTracker.init();
    perfTracker.setZone(stateRef.current.currentZone || 'town');
    frameRef.current = requestAnimationFrame(_gameLoop);

    /* ═══ DESKTOP KEYBOARD CONTROLS ═══ */
    /* v2.3.789: keyboard handlers moved verbatim to
       src/game/desktopControls.js (REBUILD-PLAN Phase 7, behavior-frozen).
       The _desktop* helpers and the dodge resolver stay in this component
       (they're shared with the touch controls) and go in via deps. */
    /* v2.3.1562: the quick bar's weapon cell fires the SAME cycle handler
       the left-stick double-tap and the keyboard shortcut use — one swap
       path, not three (see actionBus.js). */
    var unregCycleWeapon = actionBus.registerCycleWeapon(_desktopCycleWeapon);
    var unregSelectSlot = actionBus.registerSelectSlot(_desktopSelectSlot);   /* v2.3.4151: the computer's weapon bar */
    var teardownDesktopControls = setupDesktopControls(S, {
      triggerContextualDodge: triggerContextualDodge,
      _desktopEnterBuilding: _desktopEnterBuilding,
      _desktopSleep: _desktopSleep,
      _desktopOpenWorkshop: _desktopOpenWorkshop,
      _desktopGather: _desktopGather,
      /* v2.3.7041 (card TRE part 3): E beside a town pine with no axe says "You need the axe",
         as the Attack press does -- desktopControls asks nodeSeen.js pressWithoutTool with these two */
      nodeReach: nodeReachDist,
      nodeBox: nodeWorldBox,
      /* v2.3.4105: _desktopNpcQuest and _desktopOpenKeeper (v2.3.3258: E
         beside a keeper opened his building) left with E's talk */
      _desktopShieldOn: _desktopShieldOn,
      _desktopShieldOff: _desktopShieldOff,
      _desktopShieldToggle: _desktopShieldToggle,   /* v2.3.4323: Q */
      _desktopCycleWeapon: _desktopCycleWeapon,
      _desktopSelectSlot: _desktopSelectSlot,
      _desktopSpecialAttack: _desktopSpecialAttack,
      _desktopElementBurst: _desktopElementBurst,   /* v2.3.1734: G */
      _desktopCloseAll: _desktopCloseAll,
      setShowPetHouse: setShowPetHouse,
      setChatOpen: setChatOpen,
      chatInputRef: chatInputRef,
      chatOpen: chatOpen,
      toggleKbHints: toggleKbHints,   /* v2.3.1715: H hides the hints strip */
      /* v2.3.1733: the stamina abilities' desktop keys — E (while blocking)
         and R.  Passed in like every other action so desktopControls stays
         a pure key router. */
      _desktopShieldBash: doShieldBash,
      _desktopWhirlwind: doWhirlwind,
      /* v2.3.1717: so E can SAY why it refused instead of going silent. */
      pushNpcMsg: function pushNpcMsg(text) {
        var S2 = stateRef.current;
        if (!S2 || !S2.player) return;
        pushDmgPopup(S2, S2.player.x, S2.player.y - 74, text, '#D8A94D', { ttl: 1.4, crit: true });
      }
    });
    return function () {
      cancelAnimationFrame(frameRef.current);
      unregCycleWeapon(); /* v2.3.1562 */
      unregSelectSlot(); /* v2.3.4151 */
      teardownDesktopControls();
      window.removeEventListener('resize', _onResize);   /* v2.3.6281 */
      window.removeEventListener('orientationchange', _orientResize);
      if (resizeObs) resizeObs.disconnect();
      if (vv) vv.removeEventListener('resize', resize);
      clearInterval(watchdog);   /* v2.3.1975 */
      window._rebuildRenderer = null;
      /* v2.3.772: destroy() can throw mid-teardown when the GL context is
         already dead (the very case the epoch rebuild handles) -- never
         let that skip the ref nulling or the re-init guard stays blocked. */
      if (pixiRef.current) {
        try { pixiRef.current.destroy(); } catch (e) {}
        pixiRef.current = null;
        window._pixiRenderer = null;
        window.__pixiActive = false;
      }
    };
  }, [showNameModal, showLogin, bootPhase, glEpoch]);   /* v2.3.1869: bootPhase — see the note at the top of this effect */

  /* Sync nearBuilding + player list from game loop to React */
  useEffect(function () {
    /* v2.3.1869: bootPhase — the login door (v2.3.1814) is a third pre-game
       screen this guard never knew about, and the refs below only exist once
       the game UI renders.  Without it this effect runs while the door is up,
       bails on a null ref, and never re-runs; see the game-loop effect for
       the full account. */
    if (showNameModal || showLogin || bootPhase !== null) return;
    /* v2.3.777: tiny world-canvas readback -> % of pixels brighter than
       near-black.  Cheap (32x18) and only every 5s. */
    /* ═══ v2.3.3017: LIT IS NEITHER BLACK NOR THE CANVAS'S OWN COLOUR ═══
       The owner's black screen, fighting fire goblins on an iPhone: the world
       gone to the canvas's navy (CANVAS_BG, 13/11/24 -- the owner's
       screenshot read 12/11/23) with only the sword in the bro's hand drawn --
       the GPU's pictures of the body, the ground and the minimap blank, the
       one loaded from a file still there.  The navy's channels sum to 48, past this watchdog's
       old line of 30, so every pixel of it counted as LIT: no strike, no
       rebuild, no reload, nothing in the crash log, the screen dark for good.
       A pixel is lit now only if it is clear of black AND of that colour. */
    var _BG_R = (CANVAS_BG >> 16) & 255, _BG_G = (CANVAS_BG >> 8) & 255, _BG_B = CANVAS_BG & 255;
    function _wdLitPx(r, g, b) {
      return r + g + b > 30 && Math.abs(r - _BG_R) + Math.abs(g - _BG_G) + Math.abs(b - _BG_B) > 24;
    }
    window.__btLitPx = _wdLitPx;   /* QA (mp-glrestore): the same rule */
    /* ═══ v2.3.3151: THE WHEEL WITH NO GROUND IS A BLACK SCREEN TOO ═══
       The owner, 2026-10-11: "the screen went black up until the point I
       began fighting the fire goblins".  The same iPhone graphics reset as
       v2.3.3017's, caught part way: the pictures the game made on the GPU
       gone -- the Wheel's ground above all (its pieces live on the GPU only
       since v2.3.3076, and so do the small map under them and the water) --
       and the ones loaded from a file still drawn: the buildings, trees,
       lamps and townsfolk, standing on the canvas's navy.  To the owner, a
       black screen.  To this watchdog, 30-39% lit in town (mp-bareground),
       far past its 1% line: no strike, no rebuild, no reload, until the walk
       out to the Flame Fields' open ground left so little standing on screen
       that the line was crossed at last, and the rebuild came.
       In the Wheel the ground covers the whole screen, and almost none of it
       is dark: measured in town and out along all eight spokes (51 places,
       a phone at 3x), a screen with its ground reads 95-100% lit, and the
       same screens with the ground blanked 9-56% (the Verdant Wilds' woods
       the most: their trees cover the most of it).  The darkest swatch,
       thunder-3, is 11% dark pixels, 17% all in shade.  So there a screen
       under WD_WHEEL_LIT_MIN lit is a ground gone, and counts as dark.
       Nowhere else: a dungeon's walls, the farm, a zone's own black are
       drawn on purpose.  A part of the Wheel drawn dark on purpose (a night,
       the Dark realm) has to lower this first. */
    var WD_WHEEL_LIT_MIN = 75;
    /* ═══ v2.3.3068: THE GPU MAKES THE THUMBNAIL, AND NOTHING WAITS FOR IT ═══
       The sample is a 32 x 18 thumbnail of the world canvas.  drawImage from a
       WebGL canvas made it by copying the WHOLE drawing buffer out of the GPU
       first (1170 x 2418 on a 3x phone, 11 MB) and shrinking it after -- and,
       like any read of the canvas, by waiting for the GPU to finish the frame.
       Every 5 s, a stall in the frame it landed in: profiled on a phone-sized
       page with the CPU slowed 4x, the game's single biggest cost of its own,
       ~10% of the main thread walking or fighting (docs/MEMORY-PLAN.md).
       WebGL2 does it on the GPU instead: the drawing buffer blitted, LINEAR,
       into a 32 x 18 renderbuffer of our own (the same buffer at the same
       moment -- this runs in an animation frame after the world's, before the
       frame is shown -- the same 576 points over it, each a blend of its
       nearest pixels, which is what drawImage's shrink is), read into a pixel
       buffer behind a fence, and collected a frame or two later when the
       fence says the GPU is done: 2.3 KB, and no wait.  mp-wdsample takes it
       both ways in one frame: the same reading, ~1 ms against ~26 ms.
       Pixi's GL state is put back exactly: both framebuffer bindings, the pixel
       pack buffer, the renderbuffer binding when ours is made, the scissor
       test.  No WebGL2, any GL error, or a fence not done in WD_FENCE_FRAMES:
       the sample is taken the old way, there and then -- a GPU that has hung
       is read (or stalls) exactly as before, never skipped. */
    var WD_FENCE_FRAMES = 30;
    var _wdPendingAt = 0;   /* a sample asked for and not yet back (Date.now()) */
    var _wdThumb = null;   /* { gl, fb, rb, pbo, px } -- this context's */
    var _wdOffGl = null;   /* the context the GPU's way failed on once: the old way on it from then on (a rebuilt renderer's new context tries again) */
    /* ═══ v2.3.3313: THE RENDERER'S CONTEXT, NEVER THE CANVAS'S getContext ═══
       Owner: "often loading from a saved character will show the game as an
       enlarged minimap. You're forced to log back out and back in to fix it."
       A getContext on a canvas nothing has drawn on yet MAKES its context,
       with WebGL's defaults -- no stencil buffer -- and Pixi, asking a moment
       later, is handed that one: every mask draws unclipped for the life of
       the canvas, and the Wheel's minimap (wheelMinimap.js, a stencil mask)
       covers the whole screen.  A rebuild mounts a fresh canvas and loads
       Pixi onto it a moment later, and this watchdog samples on its own
       clock -- so it reads only the context Pixi made for THIS canvas, and
       a canvas with none is read the old way (a canvas with no context draws
       as nothing: dark, a strike, as before).  TRAPS §194; the crash
       report's GPU line had the same hole (crashTrap.js). */
    function _wdGl(cv) {
      try {
        var r = pixiRef.current && pixiRef.current.app && pixiRef.current.app.renderer;
        var g = r && r.gl;
        return g && g.canvas === cv ? g : null;
      } catch (eR) { return null; }
    }
    function _wdThumbSetUp(gl) {
      if (_wdThumb && _wdThumb.gl === gl) return _wdThumb;
      var rbWas = gl.getParameter(gl.RENDERBUFFER_BINDING);
      var packWas = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
      var fbRead0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), fbDraw0 = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      gl.getError();   /* drop an error that is not ours */
      var rb = gl.createRenderbuffer(), fb = gl.createFramebuffer(), pbo = gl.createBuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 32, 18);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbWas);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
      gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      var okFb = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbRead0);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbDraw0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, 32 * 18 * 4, gl.STREAM_READ);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, packWas);
      if (!okFb || gl.getError() !== gl.NO_ERROR) {
        try { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); gl.deleteBuffer(pbo); } catch (eD) { /* gone */ }
        return null;
      }
      _wdThumb = { gl: gl, fb: fb, rb: rb, pbo: pbo, px: new Uint8Array(32 * 18 * 4) };
      return _wdThumb;
    }
    /* Ask the GPU for the thumbnail: { T, sync } to collect, or null (do it
       the old way).  Call it in the animation frame the world was drawn in. */
    /* ═══ v2.3.3450: AND NOTHING ASKS THE GPU FOR ITS ERRORS EVERY 5 s ═══
       The owner: "iterate on what best improves framerate without loss of
       quality (or negligible loss) for phone gameplay".  gl.getError() is the
       one call here that makes the page WAIT -- for the browser's GPU side to
       work through everything the frame has sent it (a round trip to another
       process on an iPhone, the command buffer drained on Android): the
       profile on mp-phoneframe put all of this sample's time in it, ~10 ms a
       sample on this box, every 5 s, a hitch in the frame it landed in.  (The
       getParameter / isEnabled reads are the browser's own copies of the
       bindings, no wait.)  So the errors are asked for on a context's FIRST
       sample only, which proves the way works there (the set-up's checks, and
       the first blit's); after that a failed copy shows itself instead: the
       thumbnail is cleared to see-through before the blit, and one that comes
       back see-through everywhere -- which a drawn frame never is, the canvas
       is cleared opaque -- was not copied, and is taken the old way
       (_wdThumbCollect).  `?wdgeterror` asks every time, as before. */
    var WD_GETERROR_EVERY = swHas('wdgeterror');   /* v2.3.5342: the page's one reader */
    var _WD_CLEAR = new Float32Array([0, 0, 0, 0]);
    function _wdThumbAsk(cv) {
      var gl = _wdGl(cv);   /* v2.3.3313: never cv.getContext (above) */
      if (!gl || gl === _wdOffGl || typeof gl.fenceSync !== 'function' || gl.isContextLost()) return null;
      var T = _wdThumbSetUp(gl);
      if (!T) { _wdOffGl = gl; return null; }
      var check = WD_GETERROR_EVERY || !T.proven;
      var fbRead = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), fbDraw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      var packWas = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
      var scissor = gl.isEnabled(gl.SCISSOR_TEST);
      if (check) gl.getError();
      if (scissor) gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fb);
      /* v2.3.3450: see-through first, so a copy that did not happen reads as
         one (clearBufferfv leaves the clear colour Pixi keeps alone) */
      gl.clearBufferfv(gl.COLOR, 0, _WD_CLEAR);
      gl.blitFramebuffer(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, 0, 0, 32, 18, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.fb);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, T.pbo);
      gl.readPixels(0, 0, 32, 18, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, packWas);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbRead);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbDraw);
      if (scissor) gl.enable(gl.SCISSOR_TEST);
      var sync = (!check || gl.getError() === gl.NO_ERROR) ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) { _wdOffGl = gl; return null; }
      gl.flush();
      return { T: T, sync: sync, check: check };
    }
    /* The thumbnail's pixels once the GPU has them; null while it has not;
       false if it failed (then the old way) */
    function _wdThumbCollect(job) {
      var gl = job.T.gl;
      if (gl.isContextLost()) return false;
      var st = gl.getSyncParameter(job.sync, gl.SYNC_STATUS);
      if (st !== gl.SIGNALED) return null;
      gl.deleteSync(job.sync);
      var packWas = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
      if (job.check) gl.getError();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, job.T.pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, job.T.px);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, packWas);
      if (job.check && gl.getError() !== gl.NO_ERROR) { _wdOffGl = gl; return false; }
      /* v2.3.3450: see-through everywhere is a copy that did not happen (the
         ask cleared it so): the old way, from now on on this context */
      var px = job.T.px, seen = false;
      for (var ia = 3; ia < px.length; ia += 4) { if (px[ia]) { seen = true; break; } }
      if (!seen) { _wdOffGl = gl; return false; }
      job.T.proven = true;
      return px;
    }
    function _wdThumbDrop(job) { try { job.T.gl.deleteSync(job.sync); } catch (eS) { /* gone */ } }
    /* the old way: the whole canvas copied out, then shrunk (v2.3.777) */
    function _wdThumbImage(cv) {
      var c2 = document.createElement('canvas');
      c2.width = 32;
      c2.height = 18;
      var g2 = c2.getContext('2d');
      g2.drawImage(cv, 0, 0, 32, 18);
      return g2.getImageData(0, 0, 32, 18).data;
    }
    function _litPct(d2) {
      var lit = 0;
      for (var i2 = 0; i2 < d2.length; i2 += 4) {
        if (_wdLitPx(d2[i2], d2[i2 + 1], d2[i2 + 2])) lit++;
      }
      return Math.round(100 * lit / (32 * 18));
    }
    /* The % of the thumbnail lit, to `done` -- now, or a frame or two from
       now (v2.3.3068); -1 when it cannot judge.  Called in an animation
       frame after the world's. */
    function _sampleLit(done) {
      var cv = canvasRef.current;
      if (!cv || !cv.width) { done(-1); return; }
      /* v2.3.1383 (owner: rejoin "blanks out"): a LOST WebGL context must
         count as FULLY DARK.  drawImage from a dead GL canvas can throw or
         yield nothing -> the old -1 "can't judge" skip meant the watchdog
         never struck, so an iOS memory-pressure context kill left the
         screen blank forever with no rebuild and no reload. */
      try {
        var _glWd = _wdGl(cv);   /* v2.3.3313: never cv.getContext (_wdGl) */
        if (_glWd && _glWd.isContextLost && _glWd.isContextLost()) { done(0); return; }
      } catch (eWd) { /* fall through to the pixel sample */ }
      var oldWay = function () {
        var p = -1;
        var _tO = performance.now();
        try { p = _litPct(_wdThumbImage(cv)); } catch (eI) { p = -1; }
        noteMade('screen check (copy)', performance.now() - _tO);   /* v2.3.4400 */
        done(p);
      };
      var job = null;
      try { job = _wdThumbAsk(cv); } catch (eA) { job = null; _wdOffGl = _wdGl(cv); }
      if (!job) { oldWay(); return; }
      var frames = 0;
      var poll = function () {
        var px = null;
        /* v2.3.4400: the read waits for the graphics side to work through what the page has sent it (162 ms on the
           QA box with a second page open, mp-peerarrive): it says so to the frame meter (debug/madeLog.js) */
        var _tC = performance.now();
        try { px = _wdThumbCollect(job); } catch (eC) { px = false; _wdOffGl = job.T.gl; }
        noteMade('screen check', performance.now() - _tC);
        if (px) { done(_litPct(px)); return; }
        /* failed, or not done in time: this frame, the old way (in an
           animation frame after the world's, as it always was) */
        /* v2.3.4400: ...one the world was drawn in (whenDrawn): frames have gone by since the ask */
        if (px === false || ++frames > WD_FENCE_FRAMES) { if (px !== false) _wdThumbDrop(job); whenDrawn(oldWay); return; }
        beforeDraw(poll);
      };
      /* v2.3.4470: collected at the TOP of a later frame, before its drawing is sent -- after it, the collect waited
         for the whole frame just sent (framePacer.js beforeDraw has what this is worth, and where it cannot be shown) */
      beforeDraw(poll);
    }
    /* v2.3.3068 QA (mp-wdsample): both ways in one animation frame, as the
       watchdog takes it -- what each reads, and what each costs.  The frame is
       finished first (a 1 x 1 read waits for the GPU) so each is timed on its
       own work; the GPU's way is then collected as the watchdog collects it. */
    window.__btWdSample = function () {
      return new Promise(function (res) {
        whenDrawn(function () {   /* v2.3.4400: as the watchdog takes it, in a refresh the world was drawn in */
          var cv = canvasRef.current;
          if (!cv) { res(null); return; }
          var tw = performance.now();
          try {
            var glw = _wdGl(cv);
            if (glw) glw.readPixels(0, 0, 1, 1, glw.RGBA, glw.UNSIGNED_BYTE, new Uint8Array(4));
          } catch (eW) { /* timed as it comes */ }
          var waitMs = performance.now() - tw;
          var t0 = performance.now();
          var job = null;
          try { job = _wdThumbAsk(cv); } catch (eQ) { job = null; }
          var askMs = performance.now() - t0;
          var t2 = performance.now();
          var im = _litPct(_wdThumbImage(cv));
          var imageMs = performance.now() - t2;
          if (!job) { res({ gl: null, image: im, askMs: +askMs.toFixed(2), imageMs: +imageMs.toFixed(2), frameWaitMs: +waitMs.toFixed(2), off: !!_wdOffGl }); return; }
          var frames = 0, collectMs = 0;
          var poll = function () {
            var t4 = performance.now();
            var px = null;
            try { px = _wdThumbCollect(job); } catch (eP) { px = false; }
            collectMs += performance.now() - t4;
            if (px || px === false || ++frames > WD_FENCE_FRAMES) {
              res({ gl: px ? _litPct(px) : null, image: im, frames: frames, askMs: +askMs.toFixed(2), collectMs: +collectMs.toFixed(2),
                glMs: +(askMs + collectMs).toFixed(2), imageMs: +imageMs.toFixed(2), frameWaitMs: +waitMs.toFixed(2), off: !!_wdOffGl });
              return;
            }
            beforeDraw(poll);   /* v2.3.4470: as the watchdog collects it, at the top of a later frame */
          };
          poll();
        });
      });
    };
    /* ═══ v2.3.1722: THE RECOVERY RELOAD, EXTRACTED ═══
       Measured on a forced-black join: the in-place rebuild does NOT cure
       this failure (a second rebuild fired 8.8s later, still dark) — the
       RELOAD is what fixes it, and it was landing 23.7s after the loading
       screen lifted.  The owner watched ~15s of black on a livestream and
       their friend hit it on an iPhone.  So this had to become reachable in
       seconds rather than after three more five-second strikes, and both
       callers must share ONE implementation, because the 2-per-5-minutes cap
       is the only thing standing between a black screen and a reload loop. */
    function _recoveryReload(why, opts) {
      var S2 = stateRef.current;
      if (!S2 || S2.__wdReloading) return false;
      try {
        var _rls = JSON.parse(sessionStorage.getItem('bt-reloads') || '[]')
          .filter(function (t) { return Date.now() - t < 300000; });
        if (_rls.length >= 2) return false;   /* capped — never loop the page */
        _rls.push(Date.now());
        sessionStorage.setItem('bt-reloads', JSON.stringify(_rls));
        sessionStorage.setItem('bt_resume_now', '1');
        /* v2.3.3574: `spot` -- back on the same spot of the Wheel (the
           pictures-emptied reload: the bro was fine, his pictures were not).
           The straight-in road below hands it to the trip down town's stairs
           (worldTrial setWheelArrival, the dungeon mouth's own way back), and
           the worker judges that way in from where it last had you
           (server/src/lastplace.js).  Elsewhere -- a dungeon, the farm -- the
           road's own arrival, as before. */
        if (opts && opts.spot && S2.currentZone === 'wheel' && S2.player && isFinite(S2.player.x) && isFinite(S2.player.y)) {
          sessionStorage.setItem('bt_resume_spot', JSON.stringify({ x: Math.round(S2.player.x), y: Math.round(S2.player.y), t: Date.now() }));
        }
        S2.__wdReloading = true;
        import('../debug/crashTrap.js').then(function (ct) {
          ct.recordCrash('auto-reload', why);
        }).catch(function () {});
        /* ═══ v2.3.1868: THE RECOVERY RELOAD HAS TO LAND IN THE WORLD ═══
           reload() keeps the query string, and after a logout that string is
           `?noresume=1&login=1` (v2.3.1840).  Both flags defeat this rescue:
           `noresume=1` makes the auto-rejoin effect return early — it is that
           feature's own escape hatch for a deliberate exit — and `login=1`
           forces the login door.  So the one mechanism built to recover a
           black first join was depositing the player back at the door, where
           pressing Continue starts the same cycle again.  Measured on the
           owner's road: reload at ~7s, back on the door at ~20s.

           Reloading to a CLEAN path fixes it without touching either flag's
           real purpose: both are about what a fresh, deliberate navigation
           should do, and this is neither.  bt_resume_now (set just above) is
           what carries the intent through, and the auto-rejoin effect reads
           it — but only if noresume=1 is not there to make it return first. */
        setTimeout(function () {
          try {
            /* v2.3.3888: the page's switches ride along (keepSwitches.js), guest among them */
            window.location.replace(window.location.pathname + keptQuery());
          } catch (e2) { window.location.reload(); }
        }, 350);
        return true;
      } catch (e) { return false; }
    }
    /* v2.3.3574: the return's picture check (wsClient _resumeRecover,
       rendering/canvasWitness.js) reloads through the same door -- the same
       cap -- and only from the world: on the door or in the creator there is
       nobody to put back */
    var _rrOpen = function (why, opts) {
      if (worldInMs() < 0) return false;
      return _recoveryReload(why, opts);
    };
    window.__btRecoveryReload = _rrOpen;
    var interval = setInterval(function () {
      var S = stateRef.current;
      /* v2.3.777: black-screen watchdog + resume-snapshot heartbeat.
         The watchdog is the FINAL stability line: it judges recovery by
         actual pixels, not renderer health flags.  Dark 10s -> in-place
         rebuild.  Dark 20s -> flag a recovery reload and reload the page;
         the auto-rejoin effect puts the player straight back into the
         world (fresh boots have never failed).  Capped at 2 reloads per
         5 min so a server-side black screen can't loop the page. */
      var _nowWd = Date.now();
      if (!S.__wdArmedAt) S.__wdArmedAt = _nowWd; /* grace for first bake */
      /* ═══ v2.3.3017: ALIVE, AND WHERE ═══
         Every 5 s: where you are and what the textures come to, kept so that
         if iPhone Safari kills this page outright (no error, no event: the
         owner's black screen fighting fire goblins) the next page can say so
         (debug/crashTrap.js markAlive).  __btTex walks the asset cache, so
         only at that pace. */
      if (S.player && (!S.__aliveAt || _nowWd - S.__aliveAt >= 5000)) {
        S.__aliveAt = _nowWd;
        try {
          var _txA = window.__btTex ? window.__btTex() : null;
          markAlive({ zone: S.currentZone, x: Math.round(S.player.x), y: Math.round(S.player.y), hp: S.rpg ? S.rpg.hp : null, mb: _txA ? _txA.mb : null });
        } catch (eA) { /* telemetry never breaks the game */ }
      }
      /* ═══ v2.3.1721: A FIRST JOIN DOES NOT WAIT OUT THE MID-SESSION CADENCE ═══
         Owner: "sometimes upon first joining the game after the loading screen
         it's black."  The watchdog above already recovers this -- but on its
         own clock, which is tuned for a context loss during play: 15s grace,
         then a sample every 5s, then a rebuild only on the SECOND dark strike.
         Measured from the loading screen lifting, that is ~5-10s of black
         before anything happens and ~20s to the reload, which is far longer
         than anyone waits before reloading by hand.
         Two strikes is the right rule DURING PLAY, where one dark sample can
         be a transient.  It is the wrong rule here: we have never rendered a
         lit frame since the overlay lifted, so a dark sample is not a blip, it
         IS the failure.  So until the first lit frame is seen, sample ~2s
         after the lift and act on strike one. */
      var _firstLook = !S.__wdEverLit && S.__introLiftedAt
        && (_nowWd - S.__introLiftedAt) > 2000
        && (!S.__wdFirstNext || _nowWd >= S.__wdFirstNext);
      if (_firstLook) S.__wdFirstNext = _nowWd + 1500;
      if (_firstLook || ((!S.__wdNext || _nowWd >= S.__wdNext) && _nowWd - S.__wdArmedAt > 15000)) {
        S.__wdNext = _nowWd + 5000;
        if (!S.__wdHb || _nowWd - S.__wdHb > 30000) {
          S.__wdHb = _nowWd;
          try {
            var _rawHb = sessionStorage.getItem('bt_resume') || localStorage.getItem('bt_resume');
            var _snHb = _rawHb ? JSON.parse(_rawHb) : null;
            /* v2.3.4606: this character's snapshot only -- the device-wide copy
               may be another tab's character, and this tab's look stamped onto
               it went out with the other's name */
            if (_snHb && ownedBy(_snHb, S.myId)) {
              stampOwner(_snHb, S.myId);
              _snHb.t = _nowWd;
              /* v2.3.1391: refresh the TRAITS too — the snapshot captured
                 them once at PLAY, so an auto-rejoin after a mid-session
                 outfit change silently reverted the look AND overwrote the
                 picker stores with the stale values (repro: equip a hat
                 in-game, recovery-reload -> hat gone everywhere). */
              _snHb.traits = {
                headwear: getHeadwear(),
                hair: getHair(),
                facialHair: getFacialHair(),
                skin: getSkin(),
                pants: getPants(),
                shoes: getShoes(),
                hairColor: getHairColor(),
                hatColor: getHatColor(),
                facialHairColor: getFacialHairColor(),
                eyewear: getEyewear(),   /* v2.3.2361 */
                eyewearColor: getEyewearColor(),   /* v2.3.2424 */
                eyeStyle: getEyeStyle(),   /* v2.3.2643 */
                species: getSpecies(),   /* v2.3.2682 */
                shirt: getShirt(),
                shirtColor: getShirtColor()
              };
              var _strHb = JSON.stringify(_snHb);
              sessionStorage.setItem('bt_resume', _strHb);
              localStorage.setItem('bt_resume', _strHb);
            }
            /* v2.3.1923: keep the roster row's LEVEL honest.  The PLAY stamp
               catches the name once; without this a two-hour session that
               took a character from 3 to 12 would still be offering "LV 3" in
               the picker until the next join.  Free — this block is already
               throttled to one write per 30s, and the same guest guard
               applies for the same reason. */
            if (!sw('guest')) {   /* v2.3.5342 */
              var _hbPf = _tabRowKey(S);   /* v2.3.4606: this tab's own row, never the slot's */
              /* v2.3.3355: and a new key's id -- only the one a join got in
                 with (wsClient.js `_joinedId`): S.myId on a page that started
                 before it knew the key's id is a guess, and kept beside the
                 key it would send the next join to nobody */
              if (_hbPf && S.myName) rememberChar(_hbPf, { name: S.myName, level: (S.rpg && S.rpg.level) || 0, id: S._joinedId });
            }
          } catch (e) {}
        }
        if (document.visibilityState === 'visible') {
          /* v2.3.4400: in a refresh the world was DRAWN in -- on one the pacer
             passes the canvas reads as empty, a false strike (whenDrawn) */
          whenDrawn(function () {
            /* v2.3.3017: no judging where the canvas's own colour is MEANT to
               show -- under the loading screen, or behind a zone's veil or the
               wait for the server (both .bt-zone-loading), while what is next
               is laid: it reads as dark now (_wdLitPx), and was always lit */
            var _wdVeiled = function () {
              return !S.__introLiftedAt || S._zoneLoading || S._netHold || S._townArtHold
                || !!document.querySelector('.bt-zone-loading');
            };
            if (_wdVeiled()) return;
            /* v2.3.3068: one sample at a time -- the GPU's comes back a frame
               or two later (a stale one, 20 s, never blocks the next) */
            if (_wdPendingAt && Date.now() - _wdPendingAt < 20000) return;
            _wdPendingAt = Date.now();
            _sampleLit(function (_pctWd) {
            _wdPendingAt = 0;
            /* ...and a veil that went up while it came back is judged as above */
            if (_pctWd < 0 || _wdVeiled()) return;
            /* v2.3.3151: the Wheel with its ground gone (WD_WHEEL_LIT_MIN) */
            var _wdBare = _pctWd >= 1 && _pctWd < WD_WHEEL_LIT_MIN && S.currentZone === 'wheel';
            /* v2.3.1721: the world has rendered at least once — from here the
               conservative two-strike rule applies. */
            if (_pctWd >= 1 && !_wdBare) { S.__wdDark = 0; S.__wdEverLit = true; return; }
            /* v2.3.3151: a bare Wheel still draws what came from a file, so the
               renderer works: two strikes, never the first join's one */
            if (_wdBare) S.__wdEverLit = true;
            S.__wdDark = (S.__wdDark || 0) + 1;
            var _wdWhy = _wdBare ? "the Wheel's ground gone, " : '';
            try {
              import('../debug/crashTrap.js').then(function (ct) {
                ct.recordCrash('watchdog-dark', _wdWhy + 'screen ' + _pctWd + '% lit, strike ' + S.__wdDark);
              }).catch(function () {});
            } catch (e) {}
            /* v2.3.1721: one strike before the first lit frame, two after. */
            var _strikesNeeded = S.__wdEverLit ? 2 : 1;
            if (S.__wdDark === _strikesNeeded && window._rebuildRenderer) {
              if (!S.__wdEverLit) S.__wdFastRebuiltAt = Date.now();
              window._rebuildRenderer(S.__wdEverLit
                ? (_wdBare ? "watchdog: the Wheel's ground gone 10s" : 'watchdog: screen dark 10s')
                : 'watchdog: black on first join');
            }
            /* v2.3.1722: a first join still black a beat after its rebuild
               reloads NOW instead of waiting out three more strikes.  The
               rebuild is given 3.5s to take effect — measured, a rebuild that
               is going to work has repainted well inside that — and the code
               has always held that "fresh boots have never failed", which is
               why the reload is the reliable cure and the rebuild is not. */
            if (!S.__wdEverLit && S.__wdFastRebuiltAt
                && (Date.now() - S.__wdFastRebuiltAt) > 3500) {
              S.__wdFastRebuiltAt = 0;
              S.__wdDark = 0;
              _recoveryReload('black on first join, still dark after rebuild -- reloading into game');
            }
            if (S.__wdDark >= 4) {
              S.__wdDark = 0;
              _recoveryReload(_wdWhy + 'world dark 20s despite rebuild -- reloading into game');
            }
            });
          });
        }
      }
      var nb = S.nearBuilding;
      setNearBuilding(function (prev) {
        return prev === nb ? prev : nb;
      });
      /* v2.3.3032: and the Wheel's building door you stand at (game/wheelTownDoors.js) */
      var nwb = S._nearWheelBuilding || null;
      var nwbLabel = nwb && (nwb.index >= 0 || nwb.hall) ? nwb.label : null;
      setNearDoorLabel(function (prev) {
        return prev === nwbLabel ? prev : nwbLabel;
      });
      var nwbShut = nwb && nwb.index < 0 && !nwb.hall ? nwb.id : null;
      setNearShutDoor(function (prev) {
        return prev === nwbShut ? prev : nwbShut;
      });
      /* v2.3.3066: a hall's door, and a clan invite still live (the worker
         keeps one 120 s, server/src/clans.js) for someone in no clan */
      var nwbHall = nwb && nwb.hall ? nwb.hall : null;
      setNearHall(function (prev) {
        return prev === nwbHall ? prev : nwbHall;
      });
      var _ci = S._pendingClanInvite && !S._clanData && Date.now() - S._pendingClanInvite.ts < 120000 ? S._pendingClanInvite : null;
      setClanInvite(function (prev) {
        return prev === _ci ? prev : _ci;
      });
      /* v2.3.3016: and the Wheel dungeon mouth you stand at */
      var nwd = S._nearWheelDoor && !S._serverDungeon ? S._nearWheelDoor.id : null;
      setNearWheelDoor(function (prev) {
        return prev === nwd ? prev : nwd;
      });
      /* v2.3.3548: and the farm's bed, workshop and pet house (see setFarmNear) */
      var fnear = (S._nearHouse ? 1 : 0) | (S._nearWorkshop ? 2 : 0) | (S._nearPetHouse ? 4 : 0);
      setFarmNear(function (prev) {
        return prev === fnear ? prev : fnear;
      });
      /* Update player list */
      /* v2.3.2330: only while the panel that reads it is open.  This runs
         twice a second for the life of the session, and setPlayerList with a
         freshly-built array re-rendered the ENTIRE BroTown tree each time --
         ~167 createElement calls and 113 inline style objects, standing still
         in town, for a list nobody was looking at.  The panel reads it on open
         within the same half-second, so it is never more than one tick stale.
         The stats save below still runs every tick as it always did
         (v2.3.3527: the achievement check that ran with it is gone). */
      /* v2.3.4884: the rows are built here only while the panel is open (and once on its open, by the effect at the ref). */
      if (showPlayerListRef.current) setPlayerList(_buildPlayerList(S));
      dashInspectCheck(S.others);   /* v2.3.6926: the player the band shows left the world: back to Bro (card OG part 5) */
      /* Save the player's stats (this was "Check achievements") */
      var S2 = stateRef.current;
      if (S2.stats) {
        var _stateRef$current$sta;
        /* ═══ v2.3.3527: THE DORMANT ACHIEVEMENT CHECKER IS GONE ═══
           BT_ACHIEVEMENTS (data/gameDisplay.js) was thirty-two badges checked
           here twice a second against the phone's own S.stats -- copied into
           `_combatLevel`, `_arenaWins`, `_mythicPets` and the rest just for
           that -- and recorded silently in S.badges, which nothing read
           (v2.3.820: the owner had their toasts removed, "none were
           intentional content"; many named systems long gone).  Achievements
           are the WORKER's now (server achievements.js, the owner's "Go
           recommended on everything"): the list, this check, S.badges and
           `myBadges` went together.  S.stats stays (other code reads it) and
           is saved below as before. */
        /* Save stats periodically */
        var statsToSave = _objectSpread(_objectSpread({}, S2.stats), {}, {
          visitedBuildings: S2.stats.visitedBuildings instanceof Set ? _toConsumableArray(S2.stats.visitedBuildings) : S2.stats.visitedBuildings
        });
        /* v2.3.3339: only when it changed -- this runs twice a second, and a
           localStorage write is a synchronous one on the main thread (on an
           iPhone a write to disk); standing still, nothing in it changes */
        try {
          var _statsJson = JSON.stringify(statsToSave);
          if (_statsJson !== stateRef.current._statsSavedJson) {
            localStorage.setItem('bt_stats', _statsJson);
            stateRef.current._statsSavedJson = _statsJson;
          }
        } catch (e) {}
        /* v2.3.4672: a bt_update_stats ping to the removed Supabase backend went here */
      }
      /* Clear collect notification after 2s */
      setCollectMsg(function (prev) {
        return prev && Date.now() - prev.ts > 2500 ? null : prev;
      });
      setAchievementMsg(function (prev) {
        return prev && Date.now() - prev.ts > 3500 ? null : prev;
      });
      setLevelUpMsg(function (prev) {
        return prev && Date.now() - prev.ts > 3500 ? null : prev;
      });
      /* v2.3.1745: the quest banner is deliberately shorter-lived than the
         level-up one.  Turning in a quest re-opens the dialogue on the
         giver's NEXT quest (v2.3.1713), so COMPLETED and ACCEPTED can fire
         seconds apart — a 3.5s banner would still be sitting there when the
         second one arrives. */
      /* v2.3.1746: expire, then promote whatever was waiting.  Done here in
         the interval body rather than inside the state updater on purpose —
         an updater must stay pure, and shifting a ref inside one would drop
         a queued banner the moment React chose to call it twice. */
      var _qCur = questMsgRef.current;
      if ((!_qCur || Date.now() - _qCur.ts > questMsgMs(_qCur.kind)) && questQueueRef.current.length) {
        var _qNext = questQueueRef.current.shift();
        _qNext.ts = Date.now();
        setQuestMsg(_qNext);
      } else {
        setQuestMsg(function (prev) {
          return prev && Date.now() - prev.ts > questMsgMs(prev.kind) ? null : prev;
        });
      }

      /* §ARENA — Background polling for arena match status */
      var S3 = stateRef.current;
      if (!S3._arenaLastBgPoll) S3._arenaLastBgPoll = 0;
      /* v2.3.1623: only poll FAST when this player actually has arena
         business.  This ran at 3 s for every player in the world forever,
         arena or not — 1,028 HTTP requests per player-hour, ~a third of an
         idle player's entire request bill and billed 1:1 (no WS discount).
         "Business" is: in the queue or a live tournament (set from the last
         response below).  It stays a slow poll rather than stopping.
         (v2.3.4911: the old third case, a page-only bet not yet paid,
         went with that bet; the worker pays a stake.)
         v2.3.7191: (this note said "Panel liveness is unaffected:
         PartyPanel runs its own 3 s poll while it is open".  It does not:
         that poll is an expression in the window's render and runs only
         when something draws this page again; the window has no timer.) */
      var _arenaBusy = !!(S3._arenaMatch || S3._arenaInvolved);
      if (Date.now() - S3._arenaLastBgPoll > (_arenaBusy ? ARENA_POLL_INTERVAL : ARENA_IDLE_POLL_INTERVAL)) {
        S3._arenaLastBgPoll = Date.now();
        act('http:/api/arena/status', {}, { query: 'playerId=' + encodeURIComponent(S3.myId) }).then(function (r) {   /* v2.3.5192: through the action door (actions.js) */
          return r.json();
        }).then(function (d) {
          if (!d.ok) return;
          /* v2.3.7181: skip re-rendering BroTown when an idle arena poll returns identical status.
             v2.3.7191 (card PERF PR 12): identical to what the window SHOWS, and
             not while the queue's count runs (game/arenaPoll.js).  The first
             form compared with its own copy of the last answer, hung on the
             setter: the window writes this state too (its poll, the join, the
             leave), and an answer equal to the last no longer put that right;
             and "starts in N s" stood still, because the window has no clock
             and stepped only by this set.  Suite: arena-poll. */
          var _aNow = Date.now();
          setArenaStatus(function (prev) { return arenaStatusNext(prev, d, _aNow); });
          if (d.tournament) setArenaTournament(function (prev) { return arenaTournamentNext(prev, d.tournament); });
          /* v2.3.1623: latch "this player has arena business" from the
             authoritative response, so the gate above can pick the fast or
             idle rate on the NEXT pass.  Queue entries carry playerId; the
             tournament roster carries both playerId and id (gladiator.js
             emits a superset of the old and new shapes — see _arenaWire).
             A completed tournament still lists its players, which is what
             keeps a just-finished player polling fast through the payout. */
          var _meId = S3.myId;
          var _inQueue = Array.isArray(d.queue) && d.queue.some(function (p) {
            return p && p.playerId === _meId;
          });
          var _tPlayers = d.tournament && d.tournament.players;
          var _inTourney = Array.isArray(_tPlayers) && _tPlayers.some(function (p) {
            return p && (p.playerId === _meId || p.id === _meId);
          });
          /* Store current match on stateRef for PvP kill hook -- v2.3.5531: through the arena's page door */
          var _fighting = d.status === 'fighting' && !!d.currentMatch;
          arenaTo(S3, 'poll', _inQueue || _inTourney, _fighting ? d.currentMatch : null, _fighting && d.tournament ? d.tournament.id : undefined);
          if (_fighting) {
            /* Notify player they have a match */
            if (!S3._arenaNotified || S3._arenaNotified !== d.currentMatch.id) {
              S3._arenaNotified = d.currentMatch.id;
              var opp = d.currentMatch.p1 === S3.myId ? d.currentMatch.p2Name : d.currentMatch.p1Name;
              pushDmgPopup(S3, S3.player.x, S3.player.y - 50, 'ARENA MATCH! vs ' + opp, '#D95C54');
              BT_AUDIO.beep(300, 0.15, 0.2, 'sawtooth');
              setTimeout(function () {
                return BT_AUDIO.beep(200, 0.12, 0.15, 'sawtooth');
              }, 100);
              S3.screenShake = 4;
            }
          }
          /* v2.3.4911: the page's own 3x bet payout (§BET, for the old
             wells' page-only bets) is gone with those wells (PartyPanel):
             a stake is the worker's to settle (arena_stake_result). */
        }).catch(function () {});
      }
    }, 500);
    return function () {
      if (window.__btRecoveryReload === _rrOpen) window.__btRecoveryReload = null;   /* v2.3.3574 */
      return clearInterval(interval);
    };
  }, [showNameModal, showLogin, bootPhase]);   /* v2.3.1869 */

  /* Send emote */
  /* Sword swing attack */
  /* Dodge roll */
  var canvasTouchRef = useRef({
    id: null,
    x: 0,
    y: 0,
    t: 0
  });
  var handleCanvasSwipe = useCallback(function (startX, startY, endX, endY, duration) {
    var dx = endX - startX,
      dy = endY - startY;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var speed = dist / Math.max(duration, 1);
    if (speed < 0.8 || dist < 30 || duration > 300) return; /* not a swipe */
    var ang = Math.atan2(dy, dx);
    var S = stateRef.current;
    var R = S.rpg;
    if (!R || S._dodgeRoll) return;
    /* §5.8 Contextual dodge — same input picks dodge / lunge / retreat-shot
       based on lock-on state, swipe direction, and active weapon type. */
    triggerContextualDodge(S, R, ang);
  }, []);
  /* §5.8 — contextual dodge / lunge / retreat-shot cluster moved verbatim
     to src/game/dodge.js (v2.3.817). triggerContextualDodge is imported at
     the top; it dispatches to the internal doStandardDodge/doLunge/
     doRetreatShot. Shared by the touch swipe handler + desktop keyboard. */
  var doSwing = useCallback(function () {
    swingAttack(stateRef.current);
  }, []);

  /* Special attack — 4x damage, 10s cooldown */
  var _useState209 = useState(0),
    _useState210 = _slicedToArray(_useState209, 2),
    specialCd = _useState210[0],
    setSpecialCd = _useState210[1];
  /* v2.3.2156: seeded from playIsLandscape(), not innerWidth>innerHeight —
     on the desktop shell those disagree (a 1920x1080 WINDOW is landscape
     while the aspect-locked 390/715 PLAY AREA is portrait), so the first
     render laid controls out for an orientation the play area never had
     until the first resize event corrected it.  orientationSync has updated
     this flag from playIsLandscape() since v2.3.1715; the seed just never
     caught up. */
  /* v2.3.4152: a phone on its side under the one band (bandSideways.js)
     lays its controls out with the sideways geometry, as the side column's
     world had: the world above the folded band is short, as that one was */
  var _useState213 = useState(ctlLandscape()),
    _useState214 = _slicedToArray(_useState213, 2),
    isLandscape = _useState214[0],
    setIsLandscape = _useState214[1];

  /* Re-render on orientation change */
  useEffect(function () {
    return wireOrientationSync(function () { setIsLandscape(ctlLandscape()); });   /* v2.3.4152 */
  }, []);
  /* Expose legacy panel toggles for the utility wheel (replaces toolbar). */
  useEffect(function () {
    window.__broLegacyUI = {
      stats:        function () { setShowStatScreen(function (v) { return !v; }); },
      inventory:    function () { setShowInventory(function (v) { return !v; }); },
      skills:       function () { setShowSkills(function (v) { return !v; }); },
      encyclopedia: function () { setShowEncyclopedia(function (v) { return !v; }); },
      guild:        function () { setShowGuildPanel(function (v) { return !v; }); },
      leaderboard:  function () { setShowLeaderboard(function (v) { return !v; }); },
      feedback:     function () { setShowFeedback(function (v) { return !v; }); },
      clan:         function () { setShowClanPanel(function (v) { return !v; }); },
      social:       function () { setShowSocialPanel(function (v) { return !v; }); },
      chat:         function () { setChatOpen(function (v) { return !v; }); },
      chatOpen:     function () { setChatOpen(true); },   /* v2.3.6860: People · Chat from the chat lines (card MN step 1) */
      /* v2.3.3066: OPEN, not toggle -- the dashboard's Clan and Guild pages
         call these from a button ("Make a clan", "Open the guild window"),
         and a toggle pressed while the window is already up would shut it */
      clanOpen:     function () { setShowClanPanel(true); },
      guildOpen:    function () { setShowGuildPanel(true); },
      /* v2.3.3321: the player list, where a party starts -- the dashboard's
         Clan page opens it now that clans are parties (dash/ClanPanel.jsx) */
      /* v2.3.6864 (card MN step 10): under ?menus3 the old top-left list is gone (the owner's document):
         every door that opened it opens People · Roster on Nearby, which carries all it did */
      playersOpen:  function () { menus3Active() ? menus3Go('game.players') : setShowPlayerList(true); },
      /* v2.3.3391: the emote picker's doors -- the chat box's smiley opens it
         (ChatBubble.jsx), B toggles it (desktopControls.js).  Its old door
         was the hidden toolbar's (MenuBar.jsx), so it could not be opened. */
      emotes:       function () { setShowEmotes(function (v) { return !v; }); },
      emotesOpen:   function () { setShowEmotes(true); },
      /* the picker's own sender, for mp-emotes (a stable useCallback below) */
      emoteSend:    function (emoji) { sendEmote(emoji); },
      /* v2.3.3392: and the Moves tab's, for mp-emotemoves */
      moveSend:     function (id) { return sendMove(id); },
    };
    return function () { delete window.__broLegacyUI; };
  }, []);
  var goFullscreen = function goFullscreen() {
    var el = document.documentElement;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (el.requestFullscreen) {
        el.requestFullscreen({
          navigationUI: 'hide'
        });
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      } else {
        window.scrollTo(0, 1);
      }
    } catch (e) {}
    try {
      screen.orientation.lock('landscape').catch(function () {});
    } catch (e) {}
  };
  var _useState215 = useState('slim'),
    _useState216 = _slicedToArray(_useState215, 2),
    bodySize = _useState216[0],
    setBodySize = _useState216[1]; /* 'slim' (36x12) or 'armored' (36x16) */
  var _useState217 = useState('sword'),
    _useState218 = _slicedToArray(_useState217, 2),
    weapon = _useState218[0],
    setWeapon = _useState218[1]; /* 'sword' or 'bow' */
  var _useState219 = useState(false),
    _useState220 = _slicedToArray(_useState219, 2),
    autoAttack = _useState220[0],
    setAutoAttack = _useState220[1];
  var _useState221 = useState(100),
    _useState222 = _slicedToArray(_useState221, 2),
    atkEnergy = _useState222[0],
    setAtkEnergy = _useState222[1]; /* max 100 */
  var _useState223 = useState(0),
    _useState224 = _slicedToArray(_useState223, 2),
    shieldCd = _useState224[0],
    setShieldCd = _useState224[1];
  /* v2.3.2242: the `shieldUp` React state is gone -- its only reader was
     the legacy hidden shield joystick in TouchControls; ShieldButton polls
     S._shieldUp directly. */
  var _useState227 = useState(3000),
    _useState228 = _slicedToArray(_useState227, 2),
    shieldStamina = _useState228[0],
    setShieldStamina = _useState228[1]; /* max 3000ms */
  var doSpecialAttack = useCallback(function () {
    specialAttack(stateRef.current);
  }, []);
  /* ═══ v2.3.4395: MANUAL COMBAT -- EVERY ATTACK IS A SWIPE (game/manualCombat.js) ═══
     The owner, of the draw-and-release it first was and its three
     indicators: "I don't like it.  Especially for bow and staffs.  Is there
     any alternatives? ... maybe the sword you have to make a swipe motion
     each attack?" -- and of swipes for all three weapons: "Try version a".

     A SWORD'S STROKE (mcMeleeSwipe; the stick's and the disc's moves call it
     when mcSwipeMove says a stroke was made, a computer's click calls it
     too): not before the sword's own interval -- a stroke too soon swings
     nothing and costs nothing, one a moment too soon (EARLY_MS) is kept for
     that moment.  Ready: the opening lunge if there is one to make
     (maybeSwordDash: its own cooldown, the sword's own automatic lock), else
     the special if it is armed (one it refuses -- its 1.5 s, no mana --
     leaves the ordinary swing), else one swing.  True when an attack was made. */
  var mcMeleeGo = function (S) {
    if (!mcArmed(S)) { try { if (maybeSwordDash(S) === true) return true; } catch (e) { /* no lunge: the swing below */ } }
    if (mcTakeArmed(S)) {
      var before = S._lastSwipe;
      specialAttack(S);
      if (S._lastSwipe !== before) return true;
    }
    swingAttack(S);
    return true;
  };
  var mcMeleeSwipe = useCallback(function () {
    var S = stateRef.current;
    if (!S || !S.rpg || mcShoots(S)) return false;
    var now = Date.now();
    var ask = mcMeleeAsk(S, now);
    if (ask === 'yes') return mcMeleeGo(S);
    if (ask === 'soon') {
      setTimeout(function () {
        var S2 = stateRef.current;
        if (S2 && S2.rpg && mcSwingWaiting(S2, Date.now())) { mcSwingDone(S2); mcMeleeGo(S2); }
      }, mcReadyIn(S, now) + 4);
      return false;
    }
    S._mcEarly = (S._mcEarly || 0) + 1;
    return false;
  }, []);
  /* ═══ v2.3.4396: THE OLD WAY, MADE NEAR A MONSTER, IS ANSWERED WITH THE NEW ═══
     The swipes are the game's combat now, and a player who learned the held
     attack (or a new one who simply presses the button) would see nothing
     happen and not know why.  So a press that ended having made no attack
     gesture at all (mcPressIdle: a tap, a hold) while the attack button is up
     for a fight says the gesture over the bro's head, no oftener than every
     2.5 s.  Not for a staff (it fires as it always did), not over a harvest's
     button.  A computer never comes here: only the two touch lifts call it
     (a click attacks), so no "is this a computer" is asked -- that flag is
     true on a touch page with a mouse too. */
  var mcTeach = useCallback(function () {
    var S = stateRef.current;
    if (!S || !S.rpg || !S.player || !mcSwipes(S) || !S._rBtnShown || S._btnHarvest || S._extraction) return;
    if (!mcPressIdle(S)) return;
    var now = Date.now();
    if (now - (S._mcTeachAt || 0) < 2500) return;
    S._mcTeachAt = now;
    S._mcTeachN = (S._mcTeachN || 0) + 1;
    try { pushDmgPopup(S, S.player.x, S.player.y - 30, mcShoots(S) ? (mcBowSling(S) ? 'Pull back and let go' : 'Flick to shoot') : 'Swipe to swing', '#FFE23A'); } catch (e) { /* display-only */ }
  }, []);
  /* A BOW'S OR A STAFF'S FLICK ENDS (the stick's and the disc's lifts): the
     rules say whether it is a shot (mcSwipeEnd); if it is, the shot leaves
     the way the thumb went from where it touched -- written here as the
     stick's own drag writes it (rJoyAim), because the disc does not aim and
     a flick is over before a frame has read it.  A QUICK flick is turned to
     a monster within a few degrees of its line (mcAssist; a bow only: a
     staff's bolt finds its own way); a drag that took its time is left as
     aimed.  The loop takes the shot on its next frame (mcFireWaiting). */
  var mcFlickEnd = useCallback(function (x, y) {
    var S = stateRef.current;
    if (!S || !S.rpg || !S._mc) return 'none';
    var now = Date.now();
    var ox = S._mc.ox, oy = S._mc.oy;
    var r = mcSwipeEnd(S, now, x, y);
    if (r !== 'fire') return r;
    var ang = mcShotAngle(S, Math.atan2(y - oy, x - ox));   /* the slingshot bow: the opposite way */
    if (S.rpg.activeSlot === 'ranged' && mcWasQuick(S, now) && S.player && S.monsters) {
      var pts = [];
      for (var i = 0; i < S.monsters.length; i++) {
        var mo = S.monsters[i];
        if (!mo || mo.alive === false || (mo.curHp != null && mo.curHp <= 0)) continue;
        var sp = null;
        try { sp = mcShotPoint(mo, S.currentZone); } catch (e) { sp = null; }
        pts.push(sp || { x: mo.x, y: mo.y });
      }
      var gx = S._bowGripX != null ? S._bowGripX : S.player.x, gy = S._bowGripY != null ? S._bowGripY : S.player.y;
      var reach = mcRangedBasePx();
      try { reach = mcBowReachPx(S.rpg); } catch (e2) { /* the plain reach */ }   /* v2.3.6986: the worker's reach (caps.shortRanged: 300 px) */
      ang = mcAssist(ang, gx, gy, pts, reach);
    }
    S._aimAngle = ang;
    S._lastAimAngle = ang;
    S._facing = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang)) ? (Math.cos(ang) > 0 ? 'right' : 'left') : (Math.sin(ang) > 0 ? 'down' : 'up');
    return r;
  }, []);

  /* v2.3.1733: the two stamina abilities (PR 5).  Thin wrappers over
     castAbility, matching how every other action in this component is
     shaped — the body lives in @/game/abilities.js.  Consumed by the
     desktop E/R keys, the shield-up tap gesture on the combat joystick,
     and the AbilityButtons overlay. */
  var doShieldBash = useCallback(function () {
    castAbility(stateRef.current, 'bash');
  }, []);
  var doWhirlwind = useCallback(function () {
    castAbility(stateRef.current, 'whirl');
  }, []);

  /* Legacy fishing/campfire/woodcutting systems removed — replaced by §18 Life Skills */

  /* Shield — v2.3.2242: one module owns raise/drop (game/shieldToggle.js);
     this wrapper is what the desktop Q key reaches through _desktopShieldOn. */
  var doShield = useCallback(function () {
    raiseShieldToggle(stateRef.current);
  }, []);
  var sendEmote = useCallback(function (emoji) {
    sendEmoteImpl(stateRef.current, emoji, { setShowEmotes: setShowEmotes });
  }, []);
  /* v2.3.3392: a move -- a wave, a sit, a dance (game/interactions.js
     sendMove): from the picker's Moves tab, and from the chat's "/wave" */
  var sendMove = useCallback(function (id) {
    return sendMoveImpl(stateRef.current, id, { setShowEmotes: setShowEmotes });
  }, []);
  useEffect(function () {
    setChatMoveSender(sendMove);
    return function () { setChatMoveSender(null); };
  }, [sendMove]);

  /* Enter building */
  var enterBuilding = useCallback(function () {
    enterBuildingImpl(stateRef.current, { setBuildingPanel: setBuildingPanel });
  }, []);
  /* v2.3.3258: a keeper opens his building -- Blacksmith Bro the forge, Mayor
     Bro the Town Hall (data/wheelBuildingDoors.js WHEEL_KEEPERS, `keeperOf` set
     by _spawnWheelNpcs) -- the window his door opens, wherever you talk to him
     from (a tap, E, the right stick).  False when there is nothing to open. */
  var openKeeper = useCallback(function (npc) {
    if (!npc || !npc.keeperOf) return false;
    var door = wheelTownDoors().filter(function (d) { return d.id === npc.keeperOf; })[0];
    return enterWheelDoor(stateRef.current, door, { setBuildingPanel: setBuildingPanel });
  }, []);
  /* v2.3.3525: a tour giver's "how's it going" line opens the building he
     stands at (QuestPanel's action, game/tour.js `opens`): the same door, the
     same window, the same visit counted, as walking to it */
  var openWheelPlot = useCallback(function (plot) {
    var door = wheelTownDoors().filter(function (d) { return d.id === plot; })[0];
    return !!door && enterWheelDoor(stateRef.current, door, { setBuildingPanel: setBuildingPanel });
  }, []);
  /* v2.3.3258: a QA probe -- open any building's window without walking to
     its door, so mp-buildingrooms can look at all sixteen rooms behind their
     menus quickly (the doors themselves are walked to in mp-wheeldoors) */
  useEffect(function () {
    if (typeof window === 'undefined') return undefined;
    window.__btBuildingWindow = { open: function (p) { setBuildingPanel(p || null); } };
    return function () { try { delete window.__btBuildingWindow; } catch (e) { /* probe only */ } };
  }, []);

  /* ═══ DESKTOP CONTROL HELPERS — called from keyboard handler ═══ */
  var _desktopEnterBuilding = useCallback(function () {
    enterBuilding();
  }, [enterBuilding]);
  var _desktopSleep = useCallback(function () {
    var S2 = stateRef.current,
      R = S2.rpg;
    if (!R) return;
    /* ═══ v2.3.3539: THE WORKER PAYS THE REST ═══
       Against a worker that rests (caps.rest, server/src/rest.js) the bed
       asks it: full bars and Well Rested come back in its answer and the
       player_state beside it (game/rest.js).  Below is the rest as it was,
       on this phone alone, for an older worker -- the E key, the right
       stick's tap and the Sleep button all come here. */
    if (restOn(S2)) { requestRest(S2, 'farm'); return; }
    R.hp = R.maxHp;
    R.stamina = R.maxStamina;
    R.mana = R.maxMana;
    R._wellRestedUntil = Date.now() + 1800000;
    pushDmgPopup(S2, S2.player.x, S2.player.y - 40, 'Zzz... Stats restored!', '#59BF91');
    pushDmgPopup(S2, S2.player.x, S2.player.y - 25, 'Well Rested +10% XP (30min)', '#D8A94D');
    cue('rested');   /* v2.3.3434: the farm's bed heard (three beep()s, silent since v2.3.1103) */
    setRpgState(_objectSpread({}, R));
    try {
      localStorage.setItem('bt_rpg', JSON.stringify(R));
    } catch (e2) {}
  }, []);
  /* v2.3.2245: _tapResourceAt is gone with the shell it opened -- resources
     are detected by perimeter (S._proxNode -> S._nearNode in the loop) and
     harvested from the right button.  A tap on bare ground still unlocks. */

  var _desktopGather = useCallback(function () {
    var S = stateRef.current,
      /* v2.3.1448: the E key keeps working on PROXIMITY (desktop has no
         "touch the resource" gesture in the thumb sense) — the tapped
         node wins when there is one. */
      node = S._nearNode || S._proxNode,
      R = S.rpg;
    if (!node || !node.alive || !R) return;
    if (R.lifeSkills) migrateLifeSkills(R.lifeSkills);
    /* v2.3.3038: the level gate lives in startExtraction now (gatherNeed,
       src/data/lifeSkills.js) -- one door for the tap, the button and this
       key, and only while the worker enforces it.  The `if (false)` copy
       that stood here, which printed the TIER as the level, is gone. */
    /* v2.3.229: modal minigames replaced by the windowed-swipe
       extraction loop. _startExtraction sets up the state machine;
       the game-tick (search _extraction) drives waiting -> ready ->
       missed, and the ExtractionSwipeLayer pointer handlers fire
       _succeedExtraction on a valid swipe. */
    if (node.nodeType === 'fishSpot') {
      _startExtraction(node, 'fishing');
      return;
    }
    if (node.nodeType === 'tree') {
      _startExtraction(node, 'woodcutting');
      return;
    }
    if (node.nodeType === 'oreVein') {
      _startExtraction(node, 'mining');
      return;
    }
    if (node.nodeType === 'campfire') {
      _startCookingAtCampfire(node);
      return;
    }
  }, []);

  /* v2.3.229: extraction-loop entry. Tapping a node funnels through
     here instead of opening one of the three modal minigames. The
     game-tick state machine (search _extraction in this file) handles
     waiting -> ready -> missed transitions; success is fired from
     the swipe handler. */
  var _startExtraction = useCallback(function (node, skill, extra) {
    startExtraction(stateRef.current, node, skill, extra);
  }, []);

  /* v2.3.853: tapping the campfire starts a cook on the first raw fish in the
     bag (swipe-up-to-flip extraction).  No raw fish → a nudge popup. */
  var _startCookingAtCampfire = useCallback(function (node) {
    var S = stateRef.current;
    var R = S && S.rpg;
    if (!R || !R.inventory) return;
    /* v2.3.1431 (owner: "the minnow isn't getting cooked"): the campfire
       used to grab the FIRST fish_ key in bag insertion order, so whole
       species could sit uncooked behind whatever was caught first.  Now
       the lowest-tier raw fish cooks first (minnow -> clownfish ->
       trout; unknown species last), a deterministic order the player
       can reason about. */
    var _fishOrder = { fish_minnow: 1, fish_clownfish: 6, fish_trout: 11, fish_salmon: 16, fish_pike: 21 };   /* v2.3.3094: + salmon, pike */
    var fishKey = Object.keys(R.inventory).filter(function (k) {
      return k.indexOf('fish_') === 0 && R.inventory[k] > 0;
    }).sort(function (a, b) { return (_fishOrder[a] || 99) - (_fishOrder[b] || 99); })[0];
    if (!fishKey) {
      pushDmgPopup(S, node.x, node.y - 24, 'Need raw fish', '#D95C54');
      try { BT_AUDIO.beep(200, 0.05, 0.08, 'square'); } catch (e) {}
      return;
    }
    _startExtraction(node, 'cooking', { fishKey: fishKey });
  }, []);

  /* ═══ v2.3.2274: ONE TAP-TO-HARVEST, REACHABLE FROM EVERY SURFACE ═══
   *
   * Owner: "Make sure tapping on a fire to cook fish works.  I received
   * feedback that it does not."
   *
   * It did not, and the reason is that v2.3.2270 put the tap in the one place
   * a finger on a phone can never reach.  The two touch zones
   * (TouchControls, `[data-joyzone]`) are `position:fixed`, 50% wide each,
   * full height above the dashboard, at zIndex 6 -- they cover the canvas
   * edge-to-edge and their touchstart handlers stopPropagation.  So the
   * canvas's own onTouchEnd, which is where v2.3.2270 wrote the tap, fires on
   * DESKTOP and nowhere else.  What a phone actually produces is the zones'
   * synthetic `click` forward (v2.3.816), landing in the canvas onClick --
   * and that handler had no resource branch at all: it fell straight through
   * to "tap on empty space = unlock".
   *
   * And a second one on the same gesture, which matters most for the case the
   * owner named: a campfire is lit AT THE PLAYER'S OWN FEET, so it sits inside
   * isSelfTouch's 52px circle, and both zone releases call openSelfChat() and
   * return before any forward.  Tapping your own fire opened the chat box.
   * v2.3.1448 solved exactly this by giving the resource precedence; v2.3.2245
   * replaced that helper with `return false` and v2.3.2270 did not bring it
   * back -- the stub's own comment still describes the pattern it no longer is.
   *
   * WHY IT SHIPPED GREEN: mp-harvest starts its cook with
   * `cv.dispatchEvent(new TouchEvent(...))` straight on the canvas element,
   * which goes to that element's listeners and ignores hit-testing entirely --
   * TRAPS §41, the trap that exists for precisely this.
   *
   * So the scan and the dispatch live HERE, once, and all three doors call in:
   * the canvas onClick (phones, via the zone forward), the canvas onTouchEnd
   * (desktop and the strip of canvas below the zones when a sheet is open),
   * and tapResourceAtClient (the zone release, ahead of the self-tap chat).
   * A fifth copy of the four-way fishSpot/tree/oreVein/campfire switch is how
   * the three that already exist drifted apart; there is not going to be one.
   *
   * Returns true when it consumed the tap, so a caller can stop. */
  /* ═══ v2.3.3470: THE SCAN ON ITS OWN ═══
     The resource in reach a tap at (cssX, cssY) lands on, or null -- nothing
     started.  A computer's press asks it before it swings (_deskPressTarget):
     the press is held back exactly when the click that follows will use it. */
  /* v2.3.3990: `far` turns the reach test round -- the resource OUT of reach
     under the finger, for the "Too far away" word (_tapHarvestAtCss).  The
     same hit test, so the word and the harvest find the same picture. */
  var _harvestNodeAtCss = useCallback(function (cssX, cssY, far) {
    var _S = stateRef.current;
    if (!_S || !_S.player || !_S.camera) return null;
    var _cx = _S.camera.x, _cy = _S.camera.y;
    var _tapSX = _S._worldScaleX || 1, _tapSY = _S._worldScaleY || 1;
    var _tapNodeBest = null, _tapNodeD = 44;   /* CSS px, generous for a thumb */
    /* THE HIT TEST IS THE SPRITE, NOT THE ANCHOR.  A tree's anchor is its base
       and its art is 100-260px of canopy above that, so a radius around the
       anchor would refuse taps on most of what the player can see.
       nodeWorldBox is the same box nodeReachDist measures from, so what you
       can tap and what you can reach are one shape.
       v2.3.3345: but for a TREE: the tap finds its whole picture, the reach
       is the box the worker pays a chop from (game/tierTrees.js
       treeReachBox) -- a big crown is far wider than that. */
    var _tapScan = function (n) {
      if (!n || !n.alive || (n.respawnAt && Date.now() < n.respawnAt)) return;
      /* ═══ v2.3.3145: ONLY WHAT YOU CAN SEE AND REACH TAKES THE TAP ═══
         The owner: "Sometimes jumping doesn't work because 'too far away!'
         message.  Make jumping work and just remove the too far away message
         when too far away from resource extraction areas."  The right stick
         is the whole right half of the screen, so the thumb that taps it to
         jump is often over a tree or a rock across the screen -- which took
         the tap, said "Too far away!" and ate the jump.  A resource out of
         reach is passed over now, as is one you hold no tool for: the
         renderer does not draw it (effectsRenderer's hasGatherTool filter)
         and since v2.3.3145 it stops nobody either (nodeBlockEllipse), so a
         tap there is a tap on the ground it looks like -- which also lets a
         visible resource beside it win the tap.  The tap then goes on to
         what it would do with nothing under it: let go of a lock, or jump. */
      /* v2.3.7041 (card TRE part 2): what is DRAWN takes the tap -- a town or
         commons pine too, for a player with no axe (lifeSkills.js nodeShown);
         _tapHarvestAtCss then says "You need the axe" and sends nothing */
      if (n !== _S._campfire && n.nodeType && !nodeShown(_S.rpg, n)) return;
      if ((nodeReachDist(_S, n) == null) !== !!far) return;
      var _nb = nodeWorldBox(_S, n);
      var _nsx, _nsy;
      if (_nb) {
        _nsx = ((_nb.l + _nb.r) / 2 - _cx) * _tapSX;
        _nsy = ((_nb.t + _nb.b) / 2 - _cy) * _tapSY;
        /* Inside the box is a hit at distance 0, so a tap anywhere on a tall
           sprite beats a nearer anchor of something small. */
        var _hw = ((_nb.r - _nb.l) / 2) * _tapSX, _hh = ((_nb.b - _nb.t) / 2) * _tapSY;
        var _ox = Math.max(Math.abs(cssX - _nsx) - _hw, 0);
        var _oy = Math.max(Math.abs(cssY - _nsy) - _hh, 0);
        var _od = Math.sqrt(_ox * _ox + _oy * _oy);
        if (_od < _tapNodeD) { _tapNodeD = _od; _tapNodeBest = n; }
        return;
      }
      _nsx = (n.x - _cx) * _tapSX; _nsy = (n.y - _cy) * _tapSY;
      var _dd = Math.sqrt(Math.pow(cssX - _nsx, 2) + Math.pow(cssY - _nsy, 2));
      if (_dd < _tapNodeD) { _tapNodeD = _dd; _tapNodeBest = n; }
    };
    if (_S.gatherNodes) _S.gatherNodes.forEach(_tapScan);
    if (_S._campfire) _tapScan(_S._campfire);
    return _tapNodeBest;
  }, []);
  var _tapHarvestAtCss = useCallback(function (cssX, cssY) {
    var _S = stateRef.current;
    var _tapNodeBest = _harvestNodeAtCss(cssX, cssY);
    if (!_tapNodeBest) {
      /* ═══ v2.3.3990: ...BUT ONE OUT OF REACH SAYS SO ═══
         The owner: "There needs to be a message that you're too far away if
         you can't mine and are tapping on the ore.  Too far away message
         should also be with any resource."  The word floats over it and the
         tap is NOT taken (false, as before): v2.3.3145's reason holds -- the
         old "Too far away!" ate the tap (game/tooFar.js). */
      var _farN = _S && !_S._extraction ? _harvestNodeAtCss(cssX, cssY, true) : null;
      if (_farN) {
        var _fp = tooFarPlace(nodeWorldBox(_S, _farN), _farN);
        if (tooFarWord(_S, _farN.id != null ? _farN.id : (_farN.nodeType + ':' + _farN.x + ',' + _farN.y), _fp.x, _fp.y, Date.now(),
          { push: pushDmgPopup, computer: onComputer() }) && typeof window !== 'undefined' && window.__btProbe) {
          window.__btTooFar = { kind: _farN.nodeType, id: _farN.id, at: Date.now() };
        }
      }
      return false;
    }
    /* CLOSE ENOUGH, as he asked -- the same reach the button and the E key
       use, so the three cannot disagree about what is in range.
       v2.3.3145: the scan above passes over what is out of reach, so the
       "Too far away!" this said there is gone (the owner's ask), and with it
       v2.3.2273's "You need a tool for that": that gate stood here because
       the scan used to find a resource the renderer hides, and it no longer
       does -- so a tap on apparently-empty ground starts nothing, which was
       v2.3.2273's point. */
    /* Already harvesting: leave it alone -- you are doing the thing the tap
       would start.  Still consumed, so the caller does not fall through to
       clearing the lock or opening chat under the finger. */
    /* ═══ v2.3.7041: ...AND A PINE YOU HAVE NO AXE FOR SAYS SO ═══
       The owner, about 14:05 UTC 2026-12-02: "just make message pop up saying
       you need the axe if you try".  The town's and the commons' pines are
       drawn for everyone (game/nodeSeen.js); a tap on one in reach with no
       axe floats the word over it (tooFarWord's way, once a second) and is
       taken -- nothing is sent to the worker, which would refuse it. */
    if (_S._extraction || tryWithoutTool(_S, _tapNodeBest, hasGatherTool(_S.rpg, _tapNodeBest.nodeType), Date.now(),
      { float: tooFarWord, place: tooFarPlace, box: nodeWorldBox, push: pushDmgPopup, text: NEED_AXE_TEXT })) return true;
    try {
      var _tn = _tapNodeBest;
      if (_tn.nodeType === 'fishSpot') _startExtraction(_tn, 'fishing');
      else if (_tn.nodeType === 'tree') _startExtraction(_tn, 'woodcutting');
      else if (_tn.nodeType === 'oreVein') _startExtraction(_tn, 'mining');
      else if (_tn.nodeType === 'campfire') _startCookingAtCampfire(_tn);
    } catch (_e10) { /* refusal floats its own popup */ }
    return true;
  }, []);

  /* ═══ v2.3.3136: A TAP ON A BED OF YOUR FARM ═══
     The owner: "I want the planting process to happen by your character
     taking action on the plot of ground."  A tap on a bed takes its next step
     there, as E and the stick's tap do (game/farmWalk.js startFarmStep), when
     your boots stand in its reach -- the reach they use (farmWork bedAt), so
     the three cannot disagree -- and out of reach says so, the resources'
     rule (v2.3.3145: no longer -- a bed out of reach lets the tap through,
     below).  The bed's box reaches up over a tall crop.  True when it took
     the tap (the caller then neither jumps nor opens chat). */
  /* v2.3.3470: the scan on its own -- the bed in reach a tap at (cssX, cssY)
     lands on (`best`, -1 for none) and one out of reach under it (`far`),
     nothing started; a computer's press asks it before it swings
     (_deskPressTarget) */
  var _farmBedAtCss = useCallback(function (cssX, cssY) {
    var _S = stateRef.current;
    if (!_S || !_S.player || !_S.camera || _S.currentZone !== 'farm_home') return null;
    var _cx = _S.camera.x, _cy = _S.camera.y;
    var _sx = _S._worldScaleX || 1, _sy = _S._worldScaleY || 1;
    var _P = _S.player;
    var _fy = _P.y + playerGroundDy(_S.currentZone, _P.x, _P.y);
    var _best = -1, _bestD = 14;   /* CSS px round a bed's box: a thumb */
    var _far = -1;
    for (var _bi = 0; _bi < FARM_BEDS.length; _bi++) {
      var _b = FARM_BEDS[_bi];
      var _x0 = (_b.x - _cx) * _sx, _x1 = (_b.x + _b.w - _cx) * _sx;
      var _y0 = (_b.y - 44 - _cy) * _sy, _y1 = (_b.y + _b.h - _cy) * _sy;
      var _ox = Math.max(_x0 - cssX, 0, cssX - _x1), _oy = Math.max(_y0 - cssY, 0, cssY - _y1);
      var _d = Math.sqrt(_ox * _ox + _oy * _oy);
      if (!(_d < _bestD)) continue;
      /* ═══ v2.3.3145: A BED OUT OF REACH DOES NOT TAKE THE TAP ═══
         ...and says nothing: the resources' rule again (_tapHarvestAtCss).
         "Too far away!" here ate the jump of a thumb on the right stick over
         a bed across the farm, where six beds cover much of the screen, so
         such a tap goes on to the jump.  (Kneeling at one, any bed still takes
         it: startFarmStep says the press is used, and you cannot jump there.) */
      if (!_S._farmWork && bedAt([_b], _P.x, _fy, FARM_BED_REACH) !== 0) { _far = _bi; continue; }
      _bestD = _d; _best = _bi;
    }
    return { best: _best, far: _far };
  }, []);
  var _tapFarmBedAtCss = useCallback(function (cssX, cssY) {
    var _S = stateRef.current;
    var _hit = _S && _S.currentZone === 'wheel' ? null : _farmBedAtCss(cssX, cssY);
    if (!_hit) return tapTownPlotAtCss(_S, cssX, cssY);   /* v2.3.7005: off the farm, a plot of yours in town (game/townWork.js; false elsewhere) */
    var _best = _hit.best, _far = _hit.far;
    var _probe = typeof window !== 'undefined' && window.__btProbe;
    if (_best < 0) {
      if (_probe && _far >= 0) window.__btBedTap = { bed: _far, far: true, at: Date.now() };
      /* v2.3.3990: a bed out of reach says so too (the tap still goes on) */
      if (_far >= 0) {
        var _fb = FARM_BEDS[_far];
        if (tooFarWord(_S, 'bed' + _far, _fb.x + _fb.w / 2, _fb.y - 52, Date.now(), { push: pushDmgPopup, computer: onComputer() }) && _probe) {
          window.__btTooFar = { kind: 'bed', id: _far, at: Date.now() };
        }
      }
      return false;
    }
    var _used = startFarmStep(_S, _best);
    if (_probe) window.__btBedTap = { bed: _best, used: !!_used, at: Date.now() };
    return true;
  }, []);

  /* Called from the swipe handler when a valid swipe lands during the
     'ready' window. Routes to the existing per-skill reward applier
     so XP + inventory + server node_strike all run unchanged. */
  var _succeedExtraction = useCallback(function (accuracy) {
    return succeedExtraction(stateRef.current, accuracy, { setRpgState: setRpgState });
  }, []);


  /* v2.3.853: tapping a log (wood_*) in the Bag lights a campfire to cook at.
     Consumes one log, plays the one-shot firemaking animation at the player,
     and the tick lights the campfire when it finishes.  Firemaking is NOT a
     tracked skill — no XP. */
  useEffect(function () {
    return firemakingBus.subscribe(function () {
      var key = firemakingBus.consume();
      if (!key) return;
      var S = stateRef.current;
      var R = S && S.rpg;
      if (!R || !R.inventory || (R.inventory[key] || 0) <= 0) return;
      if (S._firemaking) return;  // already lighting one
      /* v2.3.1702: the local delete below is a PREDICTION (rule 20) — the
         worker owns the bag, and until this message existed it never heard
         that the log was spent, so the next player_state echo handed it
         back and one log lit unlimited campfires.  Sent BEFORE the local
         mutation so a throw on send can't leave the client short a log the
         worker still holds. */
      if (S.channel) {
        try { act('firemaking_request', { invKey: key }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
      }
      R.inventory[key] -= 1;
      if (R.inventory[key] <= 0) delete R.inventory[key];
      var now = Date.now();
      /* v2.3.1749: 1500 -> 700ms, following the 3x animation speed-up (owner:
         "for firemaking speed up the animation by about 3x").  The 8-frame
         strip now runs 536ms; leaving the window at 1500 would hold the final
         frame for a second before the real campfire appeared, which reads as a
         freeze rather than a faster animation.  The ~160ms tail is a beat on
         the finished pose, not a stall. */
      /* v2.3.3666: + where its fire burns (fireLightSpot: the campfire's spot,
         worked out once, here) -- campfireFx draws the fire catching there from
         the strip's strike, and the campfire takes it over at the end */
      var _lightAt = fireLightSpot(S.currentZone, S.player.x, S.player.y);
      S._firemaking = { startedAt: now, doneAt: now + 700, x: S.player.x, y: S.player.y + 6, fx: _lightAt.x, fy: _lightAt.y, zone: S.currentZone };
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Lighting fire…', '#ff8a3c', { ts: now });
      cue('fireStrike');   /* v2.3.3343: two strikes of the flint (a beep(), silent) */
      cueLater('campfire', FIRE_STRIKE_FRAME * FIRE_FRAME_MS / 1000);   /* v2.3.3666: the fire catching, as it catches (the strip's strike) */
      setRpgState(_objectSpread({}, R));
      try { localStorage.setItem('bt_rpg', JSON.stringify(R)); } catch (e) {}
    });
  }, []);

  /* Eat a cooked fish from the bag — consume 1 of the cooked_fish_* key
     and heal (clamped to maxHp).  No-op if HP is already full (so the
     player doesn't burn food to no effect — reads as "you're not
     hungry").
     v2.3.1207: legacy remnant rewired to the server eat path.  This
     handler used to self-heal from a private COOKED_HEAL_BY_KEY table
     (30/50 HP — wrong per-fish AND missing the HP-grid Recovery mult)
     and never sent eat_request, so the worker's _handleEatRequest never
     ran and the next player_state echo reverted the heal + restored the
     item.  Now: local heal is an optimistic PREDICTION via
     calcDisplayHeal (the server formula's display twin; rule 20 — the
     echo is the truth) and eat_request makes the worker validate,
     consume, and heal authoritatively — same shape as the
     CookPanel/InventoryPanel eat handlers. */
  useEffect(function () {
    return eatBus.subscribe(function () {
      var key = eatBus.consume();
      if (!key) return;
      var S = stateRef.current;
      var R = S && S.rpg;
      if (!R || !R.inventory) return;
      if ((R.inventory[key] || 0) <= 0) return;
      /* ═══ v2.3.3130: A MEAL FROM THE COOKHOUSE ═══
         Not a heal: half an hour of an effect in the meal slot, which the
         worker applies and echoes (_buffs) -- so no "HP full", no heal to
         predict, and nothing drawn but the bite.  The bag predicts the one
         taken; the echo is the truth (rule 20).  Only offered at all on a
         worker with caps.meals (ItemDetailPopup). */
      var _meal = DATA.dishFor(key);
      /* v2.3.3131: a dish eaten AT ONCE (the Garden Stew) is a heal, so it
         takes the cooked fish's road below -- "HP full", the predicted heal. */
      if (_meal && _meal.buff !== 'heal') {
        if (_meal.slot !== 'meal') return;
        R.inventory[key] -= 1;
        if (R.inventory[key] <= 0) delete R.inventory[key];
        if (S.channel) {
          try { act('eat_request', { invKey: key }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
        }
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Ate ' + _meal.name, '#D8A94D');
        cue('munch');   /* v2.3.3462: the owner's munch (a beep(), silent since v2.3.1103) */
        setRpgState(_objectSpread({}, R));
        try { localStorage.setItem('bt_rpg', JSON.stringify(R)); } catch (e) {}
        return;
      }
      var maxHp = R.maxHp || 100;
      if ((R.hp || 0) >= maxHp) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'HP full', '#B9C1BF');
        cue('denied');   /* v2.3.3462: a refusal is heard (the owner's "denied" tick) */
        return;
      }
      /* v2.3.3133: one bite at a time in a fight with a player (fightFood.js;
         the worker's rule, cooking.js _pvpHealWait) -- held back here, and
         said, rather than eaten and taken back by the refusal. */
      var _bite = isInstantHeal(key, _meal);
      var _wait = _bite ? pvpHealWaitMs(S) : 0;
      if (_wait > 0) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, pvpHealWaitText(_wait), '#B9C1BF');
        cue('denied');   /* v2.3.3462 */
        return;
      }
      var HEAL = calcDisplayHeal(R, key);   /* v2.3.3260: the same heal in any fight (one formula) */
      if (_bite) noteInstantHeal(S);
      var before = R.hp || 0;
      R.hp = Math.min(maxHp, before + HEAL);
      var actual = R.hp - before;
      R.inventory[key] -= 1;
      if (R.inventory[key] <= 0) delete R.inventory[key];
      /* ═══ v2.3.2077: `_serverMonsters` IS FALSE IN TOWN ═══
             Owner-facing symptom: eating and cooking in town do not stick.

             This gate has been `S._serverMonsters && S.channel` since
             v2.3.1207, and that flag means "this zone has server-managed
             monsters" -- wsClient sets it false whenever the zone's monster
             list is empty, and its own comment says so: "Empty list means the
             server has no monsters for this zone (town, or a dungeon the
             server doesn't model)". So in TOWN the message was never sent at
             all. The client healed, decremented the bag and wrote
             localStorage; the server never heard, and its blob -- which is
             authoritative for inventory and HP -- reconciles the change away.

             THIS IS THE THIRD TIME. v2.3.1702 fixed `ability_use` gated the
             same way, and v2.3.2063 fixed `shop_purchase`, where no purchase
             in the game's history had ever reached the server because the
             vendor stands in town. Presence on the channel is the only
             precondition a consume actually has.

             Backlog item N in docs/ARCHITECTURE-HANDOFF.md reads this gate as
             "adequate ... local heal is prediction, the echo is the
             tiebreaker" -- true reasoning about the wrong premise, because
             there is no echo when nothing is sent. */
      if (S.channel) {
        try { act('eat_request', { invKey: key }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
      }
      pushDmgPopup(S, S.player.x, S.player.y - 30, '+' + toDisplayDamage(actual) + ' HP', '#59BF91');   /* v2.3.2520: display scale */
      /* v2.3.3131: or the stew; v2.3.3537: or a crop, by its name */
      var _ateName = _meal ? _meal.name : farmCropOfItem(key) ? FARM_ITEM_NAMES[key] : 'cooked fish';
      pushDmgPopup(S, S.player.x, S.player.y - 46, 'Ate ' + _ateName, '#D8A94D');
      cue('munch');   /* v2.3.3462: the owner's munch (a beep(), silent since v2.3.1103) */
      setRpgState(_objectSpread({}, R));
      try { localStorage.setItem('bt_rpg', JSON.stringify(R)); } catch (e) {}
    });
  }, []);

  /* applyCookingResult — called when the cooking minigame completes.
     Consumes 1 raw fish from inventory and writes either
     cooked_<fishKey> (success) or burnt_dust (over-cooked).  Awards a
     small Cooking life-skill XP bump on success. */
  var _applyCookingResult = useCallback(function (fishKey, kind, taps) {
    applyCookingResult(stateRef.current, fishKey, kind, taps, { setRpgState: setRpgState });
  }, []);



  var _desktopOpenWorkshop = useCallback(function () {
    setShowDungeonCreator(true);
    if (!dungeonCreator) setDungeonCreator(createDefaultDungeonConfig());
    BT_AUDIO.enterBuilding();
  }, [dungeonCreator]);
  /* v2.3.4105: _desktopNpcQuest (E's road to a quest giver's window, since
     v2.3.1701) is gone: E never talks -- a tap or a click on him opens it
     (tapNpcAtCss), the owner: "Make talking to a npc player and entering a
     building always two different things" (desktopControls.js) */
  var _desktopShieldOn = useCallback(function () {
    doShield();
  }, [doShield]);
  var _desktopShieldOff = useCallback(function () {
    dropShield(stateRef.current, 'key');   /* v2.3.2242: shared drop path */
  }, []);
  /* ═══ v2.3.4323: Q IS THE SHIELD'S TOGGLE, THE RIGHT CLICK THE SPECIAL ═══
     The owner: "I think right click should be special attack instead. Block should be moved to something
     else." (and a trackpad's right click is ignored while keys are held, so the shield on a click was
     unreliable for them).  On a computer Q now raises the guard (aimed at the pointer, as the right
     button's did) and Q again lowers it -- while standing or walking.  Everything raiseShieldToggle
     refuses it still refuses (no shield: nothing happens but the refusal; the cooldown after a stamina
     break, the water, a daze, mid-jump).  Returns what the press did, for the probe. */
  var _desktopShieldToggle = useCallback(function () {
    var S = stateRef.current;
    if (!S || !S.rpg) return null;
    var kind;
    if (S._shieldUp) {
      S._shieldMouse = false;
      _desktopShieldOff();
      kind = 'shield-down';
    } else if (!S.rpg.shield) {
      kind = 'no-shield';
    } else {
      if (typeof S._mouseAimAngle === 'number') S._shieldAngle = S._mouseAimAngle;
      S._shieldKb = true;
      S._shieldMouse = true;
      _desktopShieldOn();
      if (!S._shieldUp) { S._shieldKb = false; S._shieldMouse = false; kind = 'refused'; } else kind = 'shield';
    }
    if (typeof window !== 'undefined' && window.__btProbe) window.__btDeskPress = { kind: kind, key: 'q', ts: Date.now() };
    return kind;
  }, [_desktopShieldOn, _desktopShieldOff]);
  /* v2.3.3711: `dir` -1 steps BACK round the cycle (the mouse wheel turned up,
     the canvas's onWheel); anything else -- the Tab key, the swap button, the
     action bus, none of which pass -1 -- steps on, as it always did */
  var _desktopCycleWeapon = useCallback(function (dir) {
    var _S2$rpg$weapon, _S2$rpg$rangedWeapon;
    var S2 = stateRef.current;
    if (!S2.rpg) return;
    /* v2.3.1845: the rotation moved to game/weaponSlots.js, shared with the
       joystick's next-weapon PREVIEW below — the two used to carry separate
       copies and both had 'ranged' ungated, so a sword-only character was
       shown a bow and then moved into an empty ranged slot.  Owner: "when you
       only have sword (no bow or staff) it still shows bow icon when you
       double tap to switch weapons."  A slot you cannot fill is not a weapon
       to switch to. */
    var nextSlot = dir === -1 ? prevWeaponSlot(S2.rpg) : nextWeaponSlot(S2.rpg);
    /* Nowhere to go — one weapon, one slot.  Returning early keeps the beep
       and the name popup for a swap that did not happen off the screen. */
    if (nextSlot === (S2.rpg.activeSlot || 'melee')) return;
    S2.rpg.activeSlot = nextSlot;
    /* v2.3.2472: the guard SURVIVES the swap now.  v2.3.2446 dropped it on the
       way to a bow or a staff because it had just taken the shield button away
       on those weapons, so a raised guard would have stranded with nothing on
       screen to lower it.  D8 gives the button back on every weapon, so the
       hazard is gone -- and lowering a block because the player changed weapon
       is a behaviour nobody asked for: the owner's three exits from a guard are
       attack, tap again, and dodge. */
    /* Mark the session as having an explicit cycle so the player_state
       handler stops accepting the server's persisted activeSlot
       (defense in depth: if set_active_slot never reaches the worker
       due to a transient drop, client at least doesn't revert). */
    S2._userCycledSlot = true;
    /* Tell the worker about the slot change so the persisted value
       is fresh on the next reconnect / fresh session. */
    if (S2.channel) {
      try { act('set_active_slot', { slot: nextSlot }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
    }
    setRpgState(_objectSpread({}, S2.rpg));
    var wpnName = nextSlot === 'melee' ? (_S2$rpg$weapon = S2.rpg.weapon) === null || _S2$rpg$weapon === void 0 ? void 0 : _S2$rpg$weapon.name : nextSlot === 'ranged' ? (_S2$rpg$rangedWeapon = S2.rpg.rangedWeapon) === null || _S2$rpg$rangedWeapon === void 0 ? void 0 : _S2$rpg$rangedWeapon.name : 'Staff';
    pushDmgPopup(S2, S2.player.x, S2.player.y - 40, wpnName, '#D8A94D');
    /* v2.3.3343: the blade drawn (two beep()s played nothing; SOUND-GAPS).
       Stamped as the gesture's own sound so the swap button's generic menu
       click yields to it (uiSfxDelegate: a specific sound wins the tap). */
    /* v2.3.3523: the weapon you took, heard (the owner: "Change weapon
       switch sound") -- the blade, the bow's wood or the staff's shimmer */
    if (nextSlot === 'ranged') cue('swapBow'); else if (nextSlot === 'staff') cue('swapStaff'); else cue('swapSword');
    try { BT_AUDIO._uiSpecificAt = BT_AUDIO._now(); } catch (e) { /* sound only */ }
    S2._weaponSwapFlash = Date.now();
  }, []);
  var _desktopSelectSlot = useCallback(function (slot) {
    var _S2$rpg$weapon2, _S2$rpg$rangedWeapon2;
    var S2 = stateRef.current;
    /* v2.3.4154: only a weapon you hold (weaponSlots.js pickSlot, the cycle's
       own rule: v2.3.1845's "neither offers a slot you cannot fill").  Here,
       not at the keys: 3 asked for the staff at its key and 2 asked nothing,
       so a character with no bow pressed 2 into the empty bow slot -- every
       attack refused, "undefined" over the head, and (v2.3.4151) the worker
       told and the slot saved.  The state-machine sweep, VB-1 G2-17. */
    if (!pickSlot(S2.rpg, slot)) return;
    /* v2.3.2472: and the desktop's direct pick keeps the guard too -- same
       rule as the cycle above. */
    S2.rpg.activeSlot = slot;
    /* v2.3.4151: ...and tells the worker, latched, as the cycle above does.
       The 1/2/3 keys never sent set_active_slot, so the next player_state
       carrying the worker's activeSlot put the old weapon back in the hand;
       the computer's weapon bar (WeaponBar.jsx) runs this same pick. */
    S2._userCycledSlot = true;
    if (S2.channel) {
      try { act('set_active_slot', { slot: slot }); } catch (e) {}   /* v2.3.5192: through the action door (actions.js) */
    }
    setRpgState(_objectSpread({}, S2.rpg));
    var wpnName = slot === 'melee' ? (_S2$rpg$weapon2 = S2.rpg.weapon) === null || _S2$rpg$weapon2 === void 0 ? void 0 : _S2$rpg$weapon2.name : slot === 'ranged' ? (_S2$rpg$rangedWeapon2 = S2.rpg.rangedWeapon) === null || _S2$rpg$rangedWeapon2 === void 0 ? void 0 : _S2$rpg$rangedWeapon2.name : 'Staff';
    pushDmgPopup(S2, S2.player.x, S2.player.y - 40, wpnName, '#D8A94D');
    if (slot === 'ranged') cue('swapBow'); else if (slot === 'staff') cue('swapStaff'); else cue('swapSword');   /* v2.3.3343: as the cycle's (v2.3.3523: by weapon) */
  }, []);
  var _desktopSpecialAttack = useCallback(function () {
    doSpecialAttack();
  }, [doSpecialAttack]);
  /* v2.3.1734: G — Element Burst.  The touch button (ElementBurstButton,
     mounted in GameApp) calls the same action bus entry, so both inputs
     go through ONE implementation (src/game/playerActions.elementBurst). */
  var _desktopElementBurst = useCallback(function () {
    elementBurst(stateRef.current);
  }, []);
  var _desktopCloseAll = useCallback(function () {
    closeAllMenus();
    setBuildingPanel(null);
    setQuestPanel(null);
    setInspectPlayer(null);
  }, []);

  /* ═══ v2.3.2078: THE SHOP DRAWER GETS OUT OF EVERYTHING'S WAY ═══
     Diego's trade drawer is `position: fixed` just above the dashboard, and
     so is every panel that opens over the bottom of the screen. On the
     primary platform's 390x844 they land on top of each other and the drawer
     wins: measured with elementFromPoint, three of the inspect card's four
     actions had the drawer painted over them, so a finger aiming at Trade
     opened a shop slot instead. The sweep found the same shape twice more —
     mp-social could not press "Add Friend", mp-clan could not press "Create
     Clan (500g)" — both reported as visible, enabled and stable and then
     un-clickable, which is what a covered control looks like from outside.

     The proximity gate that OPENS the drawer already refuses while anything
     else is up ("_pOk already means close enough, not in combat, nothing
     else open"). This is that same rule in the other direction, for a drawer
     that was already open when you tapped: one panel at a time.

     Keyed on `_anyPanelOpen` — the SAME expression the gate reads — rather
     than on a list of panels kept here. The card is opened from four places
     and the sheet has a dozen destinations; a rule written per-surface is a
     rule that will be missed on the next one. */
  useEffect(function () {
    if (_anyPanelOpen) { try { shopBus.setOpen(false); } catch (e) { /* no shop */ } }
  }, [_anyPanelOpen]);
  /* ...and the bottom SHEET, which is not in that list. The sheet's
     destinations render off dashboardPanelBus, not off the show* flags
     above, so `_anyPanelOpen` is false while the Social or Clan destination
     is filling the lower half of the screen. Two signals because the app has
     two panel systems; collapsing them into one was tried and quietly
     dropped the sheet. */
  /* ═══ v2.3.3407: ...EXCEPT, SIDEWAYS, THE BAG'S OWN COLUMN ═══
     The owner: "Make sure all actions/buttons can be completed in landscape
     mode."  Upright the shop is HALF a window, the bag in the band under it
     the other half (ShopkeeperPanel's header).  Sideways the band holds no
     bag: the bag is the side column's 'dashboard' page -- and opening that
     closed the shop here, while the shop's drawer lay over the ▴ chip that
     opens it.  So nothing could be SOLD to Diego on a sideways phone.  The
     column on its bag page is the shop's other half there, as the band is
     upright (the drawer opens it, and sits beside it); any other page still
     puts the shop away. */
  useEffect(function () {
    return dashboardPanelBus.subscribe(function () {
      if (dashboardPanelBus.state.mode !== 'bar') {
        if (playIsLandscape() && dashboardPanelBus.current() === 'dashboard') return;
        try { shopBus.setOpen(false); } catch (e) { /* no shop */ }
      }
    });
  }, []);

  /* Virtual joysticks — each tracks its own finger */
  /* v2.3.816: floating model.  The joysticks are hidden until touched and
     spawn under the finger anywhere in their half of the screen.  lZoneRef
     / rZoneRef are the full-height left/right touch-capture zones; the
     joystick visuals (joystickRef / rJoyRef bases) are position:fixed and
     repositioned to the touch point on each touchstart. */
  var lZoneRef = useRef(null);
  var ctxBtnRef = useRef(null);   /* v2.3.6550: the button under the thing (panels/ContextButton.jsx) */
  var rZoneRef = useRef(null);
  var joystickRef = useRef(null);
  var knobRef = useRef(null);
  var lStickRef = useRef(null);
  var joystickActive = useRef(false);
  var lTouchId = useRef(null);
  var rJoyRef = useRef(null);
  var lWrapRef = useRef(null);    /* v2.3.2246: the two corner boxes are the visibility gates */
  var rBodyRef = useRef(null);   /* v2.3.2263: the right disc's painted metal, faded on its own */
  var rWrapRef = useRef(null);
  var rLabelRef = useRef(null);   /* v2.3.2242: the button's contextual label */
  var rHintRef = useRef(null);    /* v2.3.2384: the gesture cue; v2.3.2760: a mini tool (the strip's rCueRef is gone) */
  var rRingRef = useRef(null);    /* v2.3.2245: the wind-up / reps ring */
  var rJoyActive = useRef(false);
  var rTouchId = useRef(null);
  var lTrail = useRef([]);
  /* Double-tap gesture state for the joysticks (v2.3.97+).
     LEFT joystick: two quick taps within DOUBLE_TAP_WINDOW_MS cycle the active
     weapon slot.  Each tap (single-tap classification: no movement + brief
     duration) opens a preview window that renders an icon inside the joystick
     disc; the window auto-closes when the timer expires.
     v2.3.2542: the RIGHT joystick has no double-tap gesture at all.  This note
     used to describe v2.3.2446's tap-then-tap-and-hold shield (retired at
     v2.3.2472, which took the pair for the weapon swap) and then that swap
     (taken back off it by the owner at v2.3.2542).  The right control's pair of
     taps is deliberately unbound -- see the note at handleRBtnPress. */
  var lJoyPreviewRef = useRef(null);
  var rTapState = useRef({ lastEndAt: 0, lastX: 0, lastY: 0, startAt: 0, startX: 0, startY: 0, moved: false, busy: false /* v2.3.3105 */ });
  var lTapState = useRef({ lastEndAt: 0, lastX: 0, lastY: 0, startAt: 0, startX: 0, startY: 0, moved: false });
  /* v2.3.2242: rShieldGesture / rPreviewTimer / rJoyPreviewRef / shieldJoyRef /
     shieldTouchId / shieldJoyActive are gone with the double-tap-hold gesture.
     v2.3.2258: rKnobRef and rStickRef are BACK -- the right control is a
     joystick again (owner: "I want both joysticks back and restore the
     previous behavior right joystick for auto attack and rotation"), and these
     are the two sprites that make a drag look like one. */
  var rKnobRef = useRef(null);
  var rStickRef = useRef(null);
  var lPreviewTimer = useRef(null);
  var handleJoystickMove = useCallback(function (clientX, clientY) {
    var base = joystickRef.current;
    if (!base) return;
    /* v2.3.1233: LANTERN-SLATE-SPEC §10 ENGAGED step — base brightens
       to .92 while the finger is down (fires on touchstart + every
       move; handleJoystickEnd restores the .5 rest value).  The base
       already carries transition:opacity .12s, so this reads as a
       smooth lift, not a blink. */
    base.style.opacity = leftStickOpacity(true, stickCleanLive());   /* v2.3.6927: full strength in the controller, so the resting stick never shows through (game/stickShow.js) */
    /* v2.3.2246: "just show the left joystick when you're moving the
       character" -- this handler runs on touchstart and every move in the
       left zone, so it is exactly "a thumb is driving movement".  The corner
       box's opacity is raised by the loop's one resolver rather than here,
       so the coach-mark hold and the weapon-preview window cannot be
       overwritten by a release a frame later. */
    stateRef.current._lJoyHeld = true;
    /* v2.3.2260: ...and the box stays painted for JOY_FADE_MS after the thumb
       stops.  This handler runs on touchstart AND every move, which is exactly
       "input is detected" on this side. */
    stateRef.current._lJoyLiveUntil = Date.now() + JOY_FADE_MS;
    var rect = base.getBoundingClientRect();
    /* v2.3.949: docked joystick.  The base sits in its left corner at 50%
       opacity and no longer follows the finger; deflection is measured from the
       touch ORIGIN (where the finger went down anywhere in the left zone), so the
       knob on the docked disc reads as a relative drag in that direction. */
    var _lts = lTapState.current;
    var bcx = (_lts && _lts.startX != null) ? _lts.startX : (rect.left + rect.width / 2);
    var bcy = (_lts && _lts.startY != null) ? _lts.startY : (rect.top + rect.height / 2);
    var rawDx = clientX - bcx;
    var rawDy = clientY - bcy;
    /* v2.3.6541: the two buttons (`?manual=5`, a trial): the stick's three zones, rest, turn and walk, by the thumb's share of the disc's DRAWN radius; the knob, the walk, the turn's facing and the phase are stickDrive's (game/stickZones.js; card CT PR 2) */
    if (twoButtonsLive()) { stickDrive(stateRef.current, rawDx, rawDy, rect.width / 2, knobRef.current, lStickRef.current, base.style.opacity, sprintTiredSay, _lts && _lts.from); return; }   /* v2.3.6545: + the thumb past the rim sprints (stickZones.js rimSprint; card CT item 6) */
    var dist = Math.sqrt(rawDx * rawDx + rawDy * rawDy);
    var maxR = rect.width / 2 - 20;
    var angle = Math.atan2(rawDy, rawDx);
    var S = stateRef.current;
    var clampDist = stickAnalog(S, dist, angle, maxR, rect.width / 2, sprintTiredSay, _lts && _lts.from);   /* v2.3.6542: the analog read, moved whole to game/stickZones.js (the stick's one writer); v2.3.6644: + the thumb past the drawn rim sprints on a touch screen, the Sprint button gone (stickZones.js rimSprintLive; card PAD part 9); v2.3.6647: + where it landed: a FULL push sprints, reachable from anywhere, and the knob's length is the read's (card PAD part 12) */
    var knobX = Math.cos(angle) * clampDist;
    var knobY = Math.sin(angle) * clampDist;
    if (knobRef.current) {
      knobRef.current.style.transform = "translate(calc(-50% + ".concat(knobX, "px), calc(-50% + ").concat(knobY, "px))");
    }
    if (lStickRef.current) {
      lStickRef.current.style.width = clampDist + 'px';
      lStickRef.current.style.transform = 'rotate(' + angle + 'rad)';
      /* v2.3.2317: the left rod takes the left disc's opacity for the same
         reason as the right -- see the note there. */
      var _lRodOp = (base && base.style && base.style.opacity) || '0.5';
      lStickRef.current.style.opacity = clampDist > 4 ? _lRodOp : '0';
    }
    lTrail.current.push({
      x: rawDx,
      y: rawDy,
      t: performance.now()
    });
    if (lTrail.current.length > 60) lTrail.current.shift();
  }, []);
  var handleJoystickEnd = useCallback(function () {
    joystickActive.current = false;
    /* v2.3.949: docked joystick stays visible at 50% on release; just recenter
       the knob/stick (no fade-out). */
    if (joystickRef.current) joystickRef.current.style.opacity = leftStickOpacity(false, stickCleanLive());   /* v2.3.6927: in the controller it stays full (its box is hidden the same frame) */
    if (knobRef.current) knobRef.current.style.transform = 'translate(-50%,-50%)';
    if (lStickRef.current) {
      lStickRef.current.style.width = '0px';
      lStickRef.current.style.opacity = '0';
    }
    var S = stateRef.current;
    S._lJoyHeld = false;   /* v2.3.2246: the thumb is off; the disc fades out */
    /* v2.3.2260: ...after two seconds, not immediately.  Re-stamped on the
       RELEASE so the window is measured from the last moment of input rather
       than from the last touchmove, which on a held-still stick can be seconds
       earlier. */
    S._lJoyLiveUntil = Date.now() + JOY_FADE_MS;
    /* Dodge roll disabled on joystick — use screen swipe instead */
    lTrail.current = [];
    stickLift(S);   /* v2.3.6541: a lifted thumb is the stick at rest; v2.3.6542: the lift's writes moved to game/stickZones.js stickLift (the stick's one writer) */
  }, []);

  /* ═══ v2.3.2242: THE RIGHT CONTROL IS A BUTTON ═══
     Owner: "The right thumbstick no longer acts as independent rotation
     angle. It becomes a slightly larger contextual button ... Right button
     will be held down to auto attack. The swipe on button will continue to
     be the special attack."

     handleRJoyMove used to turn a drag into S._aimAngle / S._facing /
     S._aiming and the knob + rod transforms; handleRJoyEnd undid them.  All
     of that is gone.  What is left is the §10 opacity ladder (rest .5,
     ENGAGED .92 -- v2.3.1233) and the auto-attack flag.  Aim comes from the
     LOCK now (monsterCombat writes S._aimAngle toward the locked target each
     frame while the button is held).
     v2.3.2251: and the lock is acquired automatically, every frame, by
     targeting.updateTargeting -- the press no longer acquires anything. */
  /* v2.3.2542: back to taking no arguments.  v2.3.2472 passed the touch point
     in for its double-tap distance test; with the gesture gone there is nothing
     on this side that needs to know WHERE the press landed, and the desktop and
     the tutorial call it with nothing anyway. */
  var handleRBtnPress = useCallback(function () {
    var base = rJoyRef.current;
    if (base) base.style.opacity = '0.92';
    var S = stateRef.current;
    if (!S) return;
    /* v2.3.2260: BOTH right-hand surfaces come through here -- the zone's rS
       and the disc's bS -- so this is the one place that sees every press on
       this side.  See JOY_FADE_MS. */
    S._rJoyLiveUntil = Date.now() + JOY_FADE_MS;
    /* ═══ v2.3.2465: THE PRESS WAITS TO SEE WHAT THE GESTURE MEANT ═══
       Owner, with a screenshot of a magic special: "When I swipe my finger the
       normal attack (default) is leading" -- a white bolt out in front of the
       three orbs, one gesture that fired two attacks.

       THE SPECIAL IS A FLICK, AND A FLICK IS ONLY KNOWN ON touchEND.  The
       sequence is: touchstart lands here and sets autoAttack; the auto-attack
       loop fires an ORDINARY shot on its next eligible frame; the thumb
       flicks; touchend classifies it and casts the special.  So the ordinary
       shot leaves BEFORE the game can know the press was a special -- which is
       why v2.3.2464's fix could not reach it.  That one spends the swing clock
       inside specialAttack(), and by then the bolt is already in the air.

       There is no way to know at press time, so the first shot of a press
       WAITS -- the owner's own choice of remedy ("slight delay option") -- long
       enough for a flick to declare itself.  Stamped at the very top of this
       handler, above every branch, because both right-hand surfaces (the
       zone's rS and the disc's bS) come through here and the leading shot has
       to be held whichever one the thumb landed on.

       IT COSTS A HOLD, NOT A TAP.  handleRBtnRelease clears the stamp, so a
       tap that ends inside the window fires on release rather than being
       delayed -- which is where a player expects a tap to land anyway.  Only a
       sustained hold pays the wait, and only for its FIRST shot; the cadence
       owns every shot after that.  The melee lunge is untouched: it fires
       directly from this handler rather than through the loop. */
    S._atkPressAt = Date.now();
    /* ═══ v2.3.2252: THE FIRST TAP COMMITS TO THE NEAREST ENEMY ═══
       Owner: "when the contextual attack button appears make it so your first
       tap immediately locks on and fires an attack at the enemy closest to
       you."  The swing already went out on the first tap (v2.3.2251) and the
       nearest enemy was already the target -- what was missing is the LOCK:
       the auto target re-points every frame, so a fight could slide onto
       whatever drifted nearer mid-swing, and target-relative movement and the
       shield's aim (both gated on engagedStance) never engaged from a tap.

       So the press PROMOTES the automatic target to a deliberate one: same
       monster, but `src: 'tap'`, which is immune to the nearest rule until it
       dies or you tap it again.  One tap now buys the whole engaged stance --
       the lock, the backwards jog, and a shield that keeps facing him.

       v2.3.2246's rule that the press must not RE-target is intact and is why
       this reads the existing lock rather than re-running the nearest search:
       a monster tapped at bow range, with a slime at your feet, keeps its lock
       -- promoting an already-tapped lock is a no-op. */
    /* ═══ v2.3.2542: NOTHING CLASSIFIES A PAIR OF TAPS HERE ANY MORE ═══
       Owner: "Weapon swapping goes back to the LEFT joystick only."  v2.3.2472's
       double-tap swap stood here, with v2.3.2271's lock stash (`_rTapLockWas`),
       the `_rTapAt` / `_rTapX` press clock and the `_rDblConsumedAt` stamp that
       stopped the consumed press forwarding a lock-on click to the canvas.  All
       of it goes together: with no gesture to recognise there is no press to
       consume and nothing to put back.

       WHAT THIS BUYS THE MELEE OPENER.  The swap was CONSUMING the second press
       -- returning true before it could reach maybeSwordDash at the bottom of
       this function -- and that consumption is what the header's note about
       RBTN_DBL_MS and the lunge was balancing.  With the branch gone every
       press falls through to the lunge exactly as it did before v2.3.2472: tap
       one lunges (maybeSwordDash's own 2500ms cooldown, not a tap classifier,
       is what stops the next tap lunging again), and a quick second tap is an
       ordinary swing rather than a swallowed press.  The two can no longer
       fight because there is only one of them left.

       THE RETIRED GUARD DOES NOT COME BACK IN ITS PLACE -- see the header note
       at RBTN_DBL_MS's grave.  The shield BUTTON is the bow and staff's guard
       now, on purpose. */
    var _lt = S.lockedTarget;
    /* v2.3.4395: manual combat (`?manual=1`) keeps no chosen lock, so the
       press promotes none; and a press attacks nothing -- the swipe that
       may follow it does (rS / bS: mcSwipeStart) */
    var _mcP = manualOn();
    if (tapLockOn() && _lt && _lt.ref && _lt.type === 'monster' && _lt.src !== 'tap') {   /* v2.3.5018: only the old combat turns a press into a lock (not the held combat) */
      /* v2.3.3499: `near` -- an auto lock is only ever made inside the 220 px
         perimeter, so the promoted tap has been there: without the latch a
         press made with the monster 220-275 px off gave a sword a tap lock
         that was never released (targeting.js tapReleased, lockTooFar) */
      S.lockedTarget = { type: 'monster', id: _lt.id, ref: _lt.ref, src: 'tap', near: true };
    }
    /* ═══ v2.3.3145: A PRESS THAT MAY BE A TAP IS NOT AN ATTACK YET ═══
       The owner: "When you tap jump with bow equipped it shows you and your
       line of sight facing southward for a brief instant."  With no job on
       this side (rS opened the tap's window, S._atkHoldUntil) the press
       waits as PENDING: the game loop makes it the attack once the window
       closes with the thumb still down, or a drag ends the window
       (game/tapJump.js settleTapPress), and a release first -- a tap, a jump
       -- lets go of it before anything of the attack was shown. */
    if (tapPending(S, Date.now())) {
      S._atkPending = true;
    } else {
      S.autoAttack = true;
      setAutoAttack(true);
    }
    /* ═══ v2.3.2258: AND THE FIRST ONE LUNGES ═══
       Owner: "the default first attack will be very similar to 'shield bash'
       ... I've been feeling like melee is a little underpowered."
       After the promotion, so the lunge commits to the same monster the press
       just committed to.  Returns true when it took the press; the caller
       skips its ordinary swing, because castAbility has already stamped the
       swing window and the worker will bill this hit at the ability's numbers.
       Melee only, off cooldown, shield down -- see maybeSwordDash. */
    /* v2.3.4395: manual combat -- the lunge is an attack like any other: a
       stroke makes it (mcMeleeSwipe), never the press */
    if (_mcP) return false;
    try { return maybeSwordDash(S); } catch (e) { return false; }
  }, []);
  /* ═══ v2.3.2258: THE AIM, IN ONE PLACE ═══
     v2.3.2242's deleted handleRJoyMove, restored from 588cf49 and given an
     explicit ORIGIN so both surfaces can share it: the right-half ZONE (the
     joystick, which measures from where the thumb went down -- v2.3.949's
     relative drag) and the DISC (the contextual button, which measures from
     where its own press started).  One copy, because two would drift, and the
     4-way `_facing` quantisation in particular is the kind of thing that gets
     re-typed slightly differently and then disagrees with the renderer. */
  /* v2.3.3105: the knob and rod follow the thumb -- split out of rJoyAim so
     the DISC's press can move its picture too (bM), without aiming. */
  var rKnobFollow = useCallback(function (clientX, clientY, originX, originY) {
    var base = rJoyRef.current;
    if (!base) return null;
    var rect = base.getBoundingClientRect();
    var bcx = (originX != null) ? originX : (rect.left + rect.width / 2);
    var bcy = (originY != null) ? originY : (rect.top + rect.height / 2);
    var rawDx = clientX - bcx, rawDy = clientY - bcy;
    var dist = Math.sqrt(rawDx * rawDx + rawDy * rawDy);
    var maxR = rect.width / 2 - 18;
    var clampDist = Math.min(dist, maxR);
    var angle = Math.atan2(rawDy, rawDx);
    if (rKnobRef.current) {
      /* v2.3.3018: the knob is the button's PICTURE now (a 58px sword where
         the 42px dome was), so it travels RKNOB_TRAVEL of the rod's reach --
         the full reach put the picture's edge past the gold ring. */
      var _kt = clampDist * RKNOB_TRAVEL;
      rKnobRef.current.style.transform = 'translate(calc(-50% + ' + (Math.cos(angle) * _kt)
        + 'px), calc(-50% + ' + (Math.sin(angle) * _kt) + 'px))';
    }
    if (rStickRef.current) {
      rStickRef.current.style.width = clampDist + 'px';
      rStickRef.current.style.transform = 'rotate(' + angle + 'rad)';
      /* ═══ v2.3.2317: THE ROD WEARS THE ASSEMBLY'S OWN OPACITY ═══
         Owner: "the joystick rod isn't semi transparent like the rest of the
         joystick assembly."  It was not: the disc runs an engagement ladder
         (0.5 at rest, 0.92 with a finger down -- see bt-rjoy-base) while the
         rod carried a hard-coded 0.85 that tracked nothing. Two numbers for
         one object drift by construction, which is why it read as the solid
         part of a translucent control.
         The rod now takes whatever the DISC is currently wearing, so they
         cannot disagree again and a later retune of the ladder carries the
         rod with it for free. */
      var _rodOp = (base && base.style && base.style.opacity) || '0.92';
      rStickRef.current.style.opacity = clampDist > 4 ? _rodOp : '0';
    }
    return { dist: dist, angle: angle };
  }, []);
  var rJoyAim = useCallback(function (clientX, clientY, originX, originY) {
    var f = rKnobFollow(clientX, clientY, originX, originY);
    if (!f) return;
    var dist = f.dist, angle = f.angle;
    var S = stateRef.current;
    if (!S || dist <= 8) return;
    /* v2.3.4395: the slingshot bow (`?manual=2`) pulls BACK -- the bro and his
       sight point where the arrow will go, opposite the thumb (the knob still
       follows the thumb: rKnobFollow above) */
    if (manualOn()) angle = mcShotAngle(S, angle);
    var dirs = [['right', 0], ['down', Math.PI / 2], ['left', Math.PI], ['up', -Math.PI / 2]];
    var best = 'right', bestD = 99;
    for (var i = 0; i < dirs.length; i++) {
      var diff = Math.abs(angle - dirs[i][1]);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < bestD) { bestD = diff; best = dirs[i][0]; }
    }
    S._facing = best;
    S._aimAngle = angle;
    S._rJoyLiveUntil = Date.now() + JOY_FADE_MS;   /* v2.3.2260: steering is input */
    /* v2.3.2258: _lastAimAngle has had no writer since PR #546 removed this
       function -- abilities and the renderer have been reading a permanently
       undefined field ever since.  Restored with the rest of it. */
    S._lastAimAngle = angle;
    /* ═══ v2.3.2472: THE HELD-GUARD GUARD IS GONE WITH THE HOLD ═══
       v2.3.2451 withheld the two attack flags here whenever `_rShieldHold` was
       set, because v2.3.2446 had made this very stick the shield's STEERING
       control and the drag that aimed the arc was re-arming autoAttack with no
       new press anywhere -- so monsterCombat's `if (S.autoAttack && S._shieldUp)
       dropShield(S, 'attack')` read a rotation as a request to attack and the
       guard fell the moment the thumb moved.

       D8 retires that hold, so the premise is gone: nothing steers the arc from
       this stick any more (shieldAimAngle points it at the lock, else the
       nearest monster), and a drag here means exactly what it meant before
       v2.3.2446 -- aim, and attack.  Breaking a raised guard is then the
       CORRECT reading of it: "attack" is the owner's own first-named exit from
       a block, and it is how the melee toggle has behaved since v2.3.2248. */
    S._aiming = true;
    S._aimSrc = 'stick';   /* v2.3.2261: the player's own aim, not a lock's */
    S.autoAttack = true;
  }, []);
  var handleRBtnRelease = useCallback(function (by) {
    rJoyActive.current = false;
    /* v2.3.2258: the stick returns to centre.  Same three writes the pre-2242
       handleRJoyEnd made; the base's own opacity is NOT reset here, because
       since v2.3.2251 the resolver owns the resting value (see its note). */
    if (rKnobRef.current) rKnobRef.current.style.transform = 'translate(-50%,-50%)';
    if (rStickRef.current) {
      rStickRef.current.style.width = '0px';
      rStickRef.current.style.opacity = '0';
    }
    var base = rJoyRef.current;
    /* v2.3.2251: no 0.5 write here -- the resolver owns the resting value
       and it is 1 while the button is live.  Knocking it to 0.5 on every
       release would have un-lit the button mid-fight for a frame. */
    var S = stateRef.current;
    if (!S) return;
    /* v2.3.2472: nothing to end here any more -- the shield is a latching
       BUTTON on every weapon again, so a release on this side never lowers it.
       (v2.3.2446's `_endShieldHold()` call stood here.) */
    /* v2.3.2465: the flick window ends with the finger.  A tap that lifts
       inside it is not a flick and never will be, so its shot is released
       here rather than made to serve out a delay it cannot use. */
    S._atkPressAt = 0;
    S._atkHoldUntil = 0;   /* v2.3.3105 */
    S._atkPending = false;   /* v2.3.3145: a tap's press never becomes the attack */
    /* v2.3.4395: manual combat -- a thumb's own lift has been judged already
       (rE, bE: mcFlickEnd, before this); any other end of the press (the
       button gone from under it, a slide on to the shield) attacks nothing */
    if (manualOn()) mcAbort(S);
    staffGatherAbort(S, typeof by === 'string' ? by : undefined);   /* v2.3.4803: likewise a staff's gather (its own lift has blasted already); v2.3.4799: a thumb's lift only its own press's (`by`), the other thumb's gather kept */
    S.autoAttack = latchHolds(S);   /* v2.3.6542: false, unless the two buttons' Attack is latched (game/latch.js: the thumb lifts, the fight goes on) */
    setAutoAttack(false);
    S._aiming = false;
    /* v2.3.2260: measured from the RELEASE, for the same reason as the left
       stick's -- a thumb held still on the button emits no further events, so
       a window stamped only from moves would start expiring mid-press. */
    S._rJoyLiveUntil = Date.now() + JOY_FADE_MS;
  }, []);
  /* The old names, kept as aliases so the effect deps below and any late
     reader still resolve.  Behaviour is the press/release above. */
  var handleRJoyMove = handleRBtnPress;
  var handleRJoyEnd = handleRBtnRelease;

  /* iOS Safari left-edge swipe absorber (v2.3.112).  iOS treats a
     touchstart within ~20 px of the screen's left edge as the
     browser's back-history gesture, which on this game manifests as
     "the whole game screen scrolls when I swipe from the outer
     edge".  Sit a 18 px tall transparent strip down the left edge
     and preventDefault any touchstart that lands inside it.  Best
     effort -- Safari sometimes overrules; if it persists the user
     can reflag for a PWA / fullscreen path. */
  /* ═══ v2.3.3407: A LISTENER, NOT A STRIP -- THE BUTTONS AT THE EDGE ANSWER ═══
     The owner: "Make sure all actions/buttons can be completed in landscape
     mode".  The UI review's numbered pictures (tools/qa/ui-review) found the
     strip -- 18 px wide, full height, z 40, over everything outside the
     game's wrap -- lying across the left of every control that touches the
     screen's left edge: the top bar's logout, a sideways page's ◂ back arrow
     and the dashboard's ▴/▼ fold chip (upright, the band's CLOSE pill and its
     first column of bag tiles).  A tap on that part landed on the strip,
     which cancelled it: on a sideways phone the left third of the logout
     button did nothing.  v2.3.2563 moved one cluster off the strip
     (EDGE_GUARD_PX); these were never moved, and moving every one is the
     wrong way round.
     So the guard is a listener now, on the document in the capture phase,
     ahead of the page: a touch that STARTS within EDGE_GUARD_PX of the left edge is
     absorbed exactly as the strip absorbed it -- preventDefault (the bezel
     swipe) and kept from whatever lies under it, the movement pad included --
     unless it lands on a control, which takes it as the tap it is.  Its later
     moves and its end reach the window's listeners as they reached them from
     the strip (the strip only ever stopped the start).  Controls are what the
     UI review counts as pressable. */
  var EDGE_CONTROL = 'button, a[href], input, select, textarea, label, summary,'
    + ' [role="button"], [role="tab"], [role="link"], [role="menuitem"], [role="option"],'
    + ' [role="checkbox"], [role="switch"], [role="slider"], [data-bag-key], [data-gear]';
  useEffect(function () {
    /* v2.3.1869: bootPhase — the login door (v2.3.1814) is a third pre-game
       screen this guard never knew about, and the refs below only exist once
       the game UI renders.  Without it this effect runs while the door is up,
       bails on a null ref, and never re-runs; see the game-loop effect for
       the full account. */
    if (showNameModal || showLogin || bootPhase !== null) return;
    var onTouchStart = function (e) {
      var ts = e.changedTouches;
      if (!ts || !ts.length) return;
      /* every touch this event starts is at the edge (one target per event;
         a second finger landing elsewhere at the same instant goes through) */
      for (var i = 0; i < ts.length; i++) {
        if (!(ts[i].clientX < EDGE_GUARD_PX)) return;   /* v2.3.2563: shared with leftCluster */
      }
      var t = e.target;
      if (t && t.closest && t.closest(EDGE_CONTROL)) return;   /* a button: its tap */
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    };
    /* on the DOCUMENT, capturing: the window's and the document's own
       capture listeners (the input stamp, the audio unlock) still hear the
       touch, as they heard it on its way down to the strip */
    document.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
    return function () {
      document.removeEventListener('touchstart', onTouchStart, { capture: true });
    };
  }, [showNameModal, showLogin, bootPhase]);   /* v2.3.1869 */

  /* Dual joystick — each finger tracked independently */
  /* ═══ v2.3.2305: TAPPING A CHARACTER TO TALK ═══
     Owner: "Tapping on a character to talk is difficult."

     THE OBVIOUS DIAGNOSIS IS WRONG. The target is already an 88x88 CSS px
     circle at every zoom (NPC_TAP_R 44, measured after the viewport scale is
     applied) -- twice Apple's 44pt minimum. Making it bigger would not have
     helped, and one of the real causes gets WORSE the bigger it is.

     What was actually happening, in descending order:

     1. A tap on the right half of the screen SWINGS AT HIM. The right
        control's touchstart calls handleRBtnPress unconditionally, which
        sets autoAttack, and the swing loop hits NPCs: they have hp, they
        take damage, and at hp <= 0 they go `alive = false` for ten seconds.
        While dead BOTH doors are shut -- the tap loop and the proximity
        opener each skip a dead NPC. So "tapping to talk is difficult" was
        often "I have knocked him out by tapping at him".
     2. The self-chat circle claims the tap first. It is 52 world px around
        your own body, and the proximity opener leaves you standing ~14px
        from him, so that circle covers his legs and feet -- the part you aim
        at. Resources already won this argument at v2.3.2274; NPCs now do too.
     3. Three of the four NPCs had no answer. Only the quest branch existed,
        so Diego (shop), Blacksmith Bro and Lil Bro could not be talked to by
        tapping at all, and failed silently.
     4. First-in-array won rather than nearest, so Lil Bro could shadow Diego.

     This is the one shared scan; the canvas click, both joystick releases and
     the attack-suppression test all go through it, so they cannot disagree. */
  var npcAtCss = function (cssX, cssY) {
    var S = stateRef.current;
    if (!S || !S.npcs || !S.camera) return null;
    var sx = S._worldScaleX || 1.0, sy = S._worldScaleY || 1.0;
    var cx = S.camera.x, cy = S.camera.y;
    var NPC_TAP_RISE = 26, NPC_TAP_R = 44;
    var best = null, bestD = Infinity;
    for (var i = 0; i < S.npcs.length; i++) {
      var n = S.npcs[i];
      if (!n || !n.alive) continue;
      var dx = cssX - (n.x - cx) * sx;
      var dy = cssY - ((n.y - cy) * sy - NPC_TAP_RISE);
      var d = Math.sqrt(dx * dx + dy * dy);
      /* NEAREST wins, matching the monster scan just above the click
         handler. First-in-array let Lil Bro shadow Diego. */
      if (d < NPC_TAP_R && d < bestD) { bestD = d; best = n; }
    }
    return best;
  };
  /* v2.3.6550: the doors a harvest press and the button under the thing open (game/contextButton.js ctxTap; `at`, the button's place, for the talk's mark) */
  var _ctxActs = { at: null, extract: function (n, sk) { try { _startExtraction(n, sk); } catch (err) { /* refusal floats its own popup */ } }, cook: function (f) { try { _startCookingAtCampfire(f); } catch (err) { /* the same */ } }, talk: function (npc) { var a = _ctxActs.at; tapNpcAtCss(a ? a.x : 0, a ? a.y : 0, npc); } };
  var tapNpcAtCss = function (cssX, cssY, given) {   /* v2.3.6550: `given`, the townsperson the TALK button stands under (no search) */
    var S = stateRef.current;
    var npc = given || npcAtCss(cssX, cssY);
    /* v2.3.2305: what the scan DECIDED, for the QA harness. The outcome of a
       tap on a character is otherwise only visible as a panel opening or a
       floating line, and a test that reads those is really testing the panel
       and the popup queue -- it cannot tell "nothing was under the finger"
       from "he was found and had nothing to say", which are opposite bugs. */
    var _mark = function (r) {
      if (typeof window !== 'undefined') {
        window.__btNpcTap = { at: [Math.round(cssX), Math.round(cssY)], npc: npc ? npc.name : null, result: r, ts: Date.now() };
      }
      /* v2.3.3434: a window opened by tapping him -- his quest, Ace's coin
         flip, Diego's shop, the Pets page -- opens with the menu click (a tap
         on the world reaches no <button>); a keeper's building has its door's
         knock already (enterBuilding) */
      if (r === 'quest' || r === 'flip' || r === 'shop' || r === 'pets') { try { BT_AUDIO.uiClickNow(); } catch (_ce) { /* sound only */ } }
      /* v2.3.3462: and he answers in his own voice (game/npcVoices.js) -- a
         quest's is the QuestPanel's, as it opens however you reached him */
      if (npc && (r === 'flip' || r === 'shop' || r === 'pets' || r === 'opens' || r === 'says' || r === 'nothing')) npcSpeaks(S, npc);   /* v2.3.3899: + the Mayor's next step */   /* v2.3.3664: a keeper opening his building too */
      return r !== 'miss';
    };
    if (!npc) {
      /* v2.3.3899: the square's noticeboard opens the town board, as the
         Town Hall did (game/wheelNoticeboard.js) */
      var _nbTap = noticeboardAtCss(S, cssX, cssY);
      if (!_nbTap) return _mark('miss');
      if (_nbTap.far) {
        pushDmgPopup(S, _nbTap.board.x, _nbTap.board.y - 150, 'Too far away!', '#D8A94D');
        return _mark('board-far');
      }
      enterWheelDoor(S, _nbTap.board, { setBuildingPanel: setBuildingPanel });
      return _mark('board');
    }
    var P = S.player;
    var _d = Math.sqrt(Math.pow(npc.x - P.x, 2) + Math.pow(npc.y - P.y, 2));
    /* Out of reach is answered, not ignored. A tap that does nothing at all
       reads as a broken character -- the same reason the E key says this. */
    if (_d > NPC_TAP_REACH) {   /* v2.3.3598: NPC_PROX_OPEN (90) until then */
      pushDmgPopup(S, npc.x, npc.y - 30, 'Too far away!', '#D8A94D');
      return _mark('far');
    }
    var npcQ = getNpcQuest(S.rpg, npc.name);
    if (npcQ) {
      /* v2.3.1701: a TAP arms the same latch the proximity opener uses, so
         closing a dialogue you opened by hand while standing on him does not
         get one straight back from the loop. Both doors, one latch. */
      windowTo(S, 'npc', { npc: npc, ready: _npcQuestReady(S, npcQ) });   /* v2.3.5526: the window door */
      setQuestPanel({ npc: npc.name, quest: npcQ.quest, status: npcQ.status, npcRef: npc });
      return _mark('quest');
    }
    /* v2.3.3258: a keeper with no quest to talk about opens his building (the
       owner: "interacting with the building's NPC instead of having the
       building interiors") -- after the quest, so the Mayor's chain is
       untouched */
    if (npc.keeperOf && openKeeper(npc)) return _mark('opens');
    if (npc.flip) {
      /* v2.3.2620: Ace's ONLY door (the proximity opener was removed -- see the
         note in the frame loop).  And with no loop opener left to suppress, the
         latch this used to arm is gone with it: the latch exists solely to stop
         the per-frame opener re-firing, so arming it here now would do nothing
         for Ace and would quietly suppress DIEGO's proximity window while you
         stand next to Ace. */
      try { aceFlipBus.setStake(0); aceFlipBus.setOpen(true); } catch (_e) {}
      return _mark('flip');
    }
    if (npc.shop) {
      /* The latch matters here too: without it the per-frame proximity
         opener reopens the shop the instant you close it while still
         standing inside its radius -- the loop v2.3.1701 exists to stop. */
      windowTo(S, 'npc', { npc: npc, ready: false });   /* v2.3.5526 */
      try { shopBus.setOpen(true); } catch (_e) {}
      return _mark('shop');
    }
    /* v2.3.3121: Beastmaster Bro, his quests done, looks after your pets: a
       tap opens the Pets page (only against a worker that keeps the record) */
    if (npc.pets && S._serverCaps && S._serverCaps.petbook) {
      try { dashboardPanelBus.open('pets'); } catch (_e) {}
      return _mark('pets');
    }
    /* v2.3.3899: Mayor Bro, with nothing of his own, says the next step
       (game/mayorTalk.js) -- he opened the Town Hall's board until now */
    if (mayorSaysNext(S, npc)) return _mark('says');
    pushDmgPopup(S, npc.x, npc.y - 30, folkDisplayName(npc.name) + ' has nothing for you right now', '#B6C1BE');   /* v2.3.4048 */
    return _mark('nothing');
  };
  /* ═══ v2.3.3470: ON A COMPUTER, A PRESS ON SOMETHING YOU USE IS NOT A SWING ═══
     The owner, on a computer: "when you click on a resource on pc it tries to
     do a combat swing first (or at least plays the combat audio). I hear a bow
     shot every time I click on an ore to harvest it", and "I'm having trouble
     of the combat swings while interacting with different objects in the world
     including farming plots too."
     A phone's tap waits to see what it is (settleTapPress, v2.3.3145); a
     mouse's press was the attack at once: the canvas's onMouseDown armed it
     and swung -- a sword's whoosh, a bow's arrow along the cursor's line, a
     staff's bolt -- before the click that follows the release found the ore,
     the bed or the townsperson.  So the press asks first, in the click's own
     order (onClick): a monster or another player under the cursor is still
     the attack; a townsperson (near or not: far, the click says "Too far
     away!"), a resource in reach that you hold the tool for, or a bed of your
     farm is the click's, and the press arms nothing.  A resource OUT of reach
     is left to the attack, as the click passes it over (v2.3.3145): a tree's
     tap box is its whole picture, a maple's 428 px across, and in a wood a bow
     aimed past a crown must still loose.  A far bed is the click's all the
     same: the farm has no monsters, so a swing there is only noise.  What the
     click will do, or null for the attack. */
  var monsterAtCss = function (cssX, cssY) {
    var S = stateRef.current;
    if (!S || !S.monsters || !S.camera) return null;
    var sx = S._worldScaleX || 1.0, sy = S._worldScaleY || 1.0;
    var cx = S.camera.x, cy = S.camera.y;
    /* Hit radius in CSS px -- monster bodies are 12-28 px wide (size 6-14),
       under iOS's 44 px tap-target minimum; 40 px is forgiving without making
       empty-space taps accidentally lock on.  NEAREST wins. */
    var closest = null, closestDist = 40;
    S.monsters.forEach(function (m) {
      if (!m.alive) return;
      /* v2.3.1111: shared body-centre table (the inline copy was missing
         fireGoblin/mummy/skeleton). */
      var _mTapY = DATA.monsterBodyY(m);
      var msx = (m.x - cx) * sx;
      var msy = (_mTapY - cy) * sy;
      /* v2.3.3556: a dungeon's boss is drawn bossSizeK times its size, and is
         as easy to tap: its distance counted in its own size (1 elsewhere) */
      var d = Math.sqrt(Math.pow(cssX - msx, 2) + Math.pow(cssY - msy, 2)) / DATA.bossSizeK(m);
      if (d < closestDist) {
        closestDist = d;
        closest = m;
      }
    });
    return closest;
  };
  /* ═══ v2.3.3694: A COMPUTER'S SWORD PRESS, AS THE PHONE'S ═══
     onMouseDown's lunge (its note says why): the monster under the cursor
     locked as a tap, else the game's own lock promoted to one -- the phone's
     handleRBtnPress, `near` and all -- then maybeSwordDash, which keeps every
     rule of its own (the sword, the shield down, its cooldown, a living target
     within reach).  True when the lunge took the press.  The lock this press
     took or kept is noted for its click (onClick). */
  var _deskLungePress = function (S, cssX, cssY) {
    var slot = S.rpg && S.rpg.activeSlot;
    if (!S.rpg || slot === 'ranged' || slot === 'staff' || S._shieldUp) return false;
    var hit = monsterAtCss(cssX, cssY);
    /* ═══ v2.3.3763: A CLICK ON A PLAYER MEANS THE PLAYER ═══
       With no monster under the pointer this promoted the game's own monster
       lock and noted it as the press's lock, and the click that ends the
       press returns early on that (onClick, `_deskPressLock`) -- before its
       player check.  So a computer clicking another player in No man's land
       with a monster near lunged at the monster and never got the "Attack?"
       window (the soak's mp-longplay, 0 of 2), and outside it never opened
       their card.  A player under the pointer, and no monster: no lunge, no
       lock taken; the press swings as before v2.3.3694 and the click asks
       about them (mp-nomansland). */
    if (!hit && otherPlayerAtCss(cssX, cssY)) return false;
    var lt = S.lockedTarget;
    /* v2.3.4395: manual combat keeps no chosen lock (a click on a monster is
       a press like any other: the sword lunges at what it faces by itself) */
    if (manualOn()) return false;   /* its click is a stroke: mcMeleeSwipe makes the lunge */
    /* v2.3.5018: the held combat keeps no chosen lock either: its click lunges at what the sword faces */
    if (!tapLockOn()) { /* no lock taken */ }
    else if (hit) {
      if (!lt || lt.ref !== hit) S.lockedTarget = { type: 'monster', id: hit.id, ref: hit, src: 'tap' };
      else if (lt.src !== 'tap') S.lockedTarget = { type: 'monster', id: lt.id, ref: lt.ref, src: 'tap', near: true };
    } else if (lt && lt.ref && lt.type === 'monster' && lt.src !== 'tap') {
      S.lockedTarget = { type: 'monster', id: lt.id, ref: lt.ref, src: 'tap', near: true };
    }
    var now = S.lockedTarget;
    if (now && now.type === 'monster' && now.ref) S._deskPressLock = now.ref;
    try { return maybeSwordDash(S) === true; } catch (_e) { return false; }
  };
  /* another player within the click's 25 px (onClick's own loop: the first
     one found, as it acts on) -- their id, or null */
  /* ═══ v2.3.3837: A CLICK ON ANOTHER PLAYER'S BODY OR HEAD FINDS THEM ═══
     The judge pass (2026-10-29): a player was found only within 25 px of
     their FEET (renderX, renderY), while a player clicks their body or head.
     The townsfolk's hit (npcAtCss) rises 26 px to the body and reaches 44;
     a player's now does the same, and the click's own player loop (onClick)
     asks the same distance, so the two cannot disagree.  A monster under the
     pointer is still asked first by every caller.  A computer's click only:
     a phone's tap is the touch path's. */
  var PLAYER_TAP_RISE = 26, PLAYER_TAP_R = 44;
  var otherPlayerDistCss = function (S, o, cssX, cssY) {
    var sx = S._worldScaleX || 1.0, sy = S._worldScaleY || 1.0;
    var osx = (o.renderX - S.camera.x) * sx, osy = (o.renderY - S.camera.y) * sy - PLAYER_TAP_RISE;
    return Math.sqrt(Math.pow(cssX - osx, 2) + Math.pow(cssY - osy, 2));
  };
  var otherPlayerAtCss = function (cssX, cssY) {
    var S = stateRef.current;
    if (!S || !S.others || !S.camera) return null;
    var best = null, bestD = PLAYER_TAP_R;
    for (var id in S.others) {
      var o = S.others[id];
      if (!o) continue;
      var d = otherPlayerDistCss(S, o, cssX, cssY);
      if (d < bestD) { bestD = d; best = id; }
    }
    return best;
  };
  var _deskPressTarget = function (cssX, cssY) {
    if (monsterAtCss(cssX, cssY)) return null;
    if (npcAtCss(cssX, cssY)) return 'talk';
    if (noticeboardAtCss(stateRef.current, cssX, cssY)) return 'talk';   /* v2.3.3899: the town board's noticeboard */
    if (otherPlayerAtCss(cssX, cssY)) return null;
    if (_harvestNodeAtCss(cssX, cssY)) return 'gather';
    var _bed = _farmBedAtCss(cssX, cssY);
    if ((_bed && (_bed.best >= 0 || _bed.far >= 0)) || townPlotAtCss(stateRef.current, cssX, cssY) >= 0) return 'farm';   /* v2.3.7005: + a town plot of yours */
    return null;
  };
  /* ═══ v2.3.3711: THE RIGHT MOUSE BUTTON HELD IS THE SHIELD ═══
     The owner: "Do your recommended keyboard layout. I still think there are
     better layouts if you consider more creative combos (like keyboard
     presses while a click is held down, double clicking, etc)."  The left
     hand walks on WASD, so a guard held on Q took a finger off them; the
     right hand aims, so the guard is held there: the right button down raises
     it, facing the pointer every frame while held (the rAF loop's v2.3.1726
     steer, `_shieldKb`), and its release lowers it (desktopControls.js
     onMouseUp, heard on the window).  Everything raiseShieldToggle refuses it
     still refuses (no shield, the cooldown after a stamina break, the water,
     a daze, mid-jump), and everything that lowers a guard still does (an
     attack, a roll, a jump, the stamina running out) -- pressed again, it
     comes back up.
     WITH NO SHIELD ON YOUR ARM the right click keeps its old use, the
     weapon's special (v2.3.1715's "R-Click Special"): a fresh character has
     no shield, and a right click that did nothing would read as broken.
     Returns what the press did, for the probe. */
  /* ═══ v2.3.3847: ...AND IT IS A TOGGLE: PRESS IT UP, PRESS IT DOWN ═══
     The owner: "Also I think right click should just hold up shield until
     you click right click again."  The release lowers nothing now
     (desktopControls.js onMouseUp); the next right press lowers it.  A guard
     something else lowered (an attack, a roll, a jump, a daze, the water --
     dropShield clears `_shieldMouse`) is down, so the next press raises it
     again.  Leaving the window still lowers it (desktopControls.js onBlur). */
  var _deskRightPress = function (S) {
    /* v2.3.4323 (owner): the right click is the weapon's SPECIAL again, always -- the shield is Q's now
       (_desktopShieldToggle); its level gate and refusal words are doSpecialAttack's, as Q had them */
    if (!S || !S.rpg) return null;
    if (mcSwipes(S)) { mcArmToggle(S); return 'armed'; }   /* v2.3.4395: manual combat ARMS it (again: disarms) */
    if (S._mouseAimAngle != null) S._aimAngle = S._mouseAimAngle;
    doSpecialAttack();
    return 'special';
  };
  /* ═══ v2.3.3711: A LEFT CLICK WITH THE SHIELD UP IS THE SHIELD BASH ═══
     The combo the owner asked for ("keyboard presses while a click is held
     down"), the mouse's own: hold the guard on the right button, click the
     left to shove with it -- the bash was Q+E, two keys on the hand that
     walks.  The bash's own rules are abilityStatus's (a shield, raised); where
     it cannot be cast at all (a worker without abilities) the click is the
     attack it always was, which lowers the guard (v2.3.2248).  On its
     cooldown the click is still the bash's, refused quietly, so a quick second
     click never drops the guard for a swing.  The click that ends the press
     is the bash's too (onClick: no lock taken or let go). */
  var _deskBashPress = function (S) {
    var st = null;
    try { st = abilityStatus(S, 'bash'); } catch (_e) { st = null; }
    if (!st || !st.visible) return false;
    try { if (!isAbilitiesEnabled()) return false; } catch (_e) { return false; }
    S._deskPressBash = true;
    doShieldBash();
    return true;
  };
  useEffect(function () {
    /* v2.3.1869: bootPhase — the login door (v2.3.1814) is a third pre-game
       screen this guard never knew about, and the refs below only exist once
       the game UI renders.  Without it this effect runs while the door is up,
       bails on a null ref, and never re-runs; see the game-loop effect for
       the full account. */
    if (showNameModal || showLogin || bootPhase !== null) return;
    /* v2.3.816: touchstart is captured by the full-height left/right zones
       (floating model), not the small joystick bases.  touchmove/end stay
       on window so a drag tracks anywhere once started. */
    var lBase = lZoneRef.current;
    var rBase = rZoneRef.current;
    if (!lBase) return;
    var findT = function findT(tl, id) {
      for (var i = 0; i < tl.length; i++) if (tl[i].identifier === id) return tl[i];
      return null;
    };
    /* v2.3.845: while a fishing reel is in progress, a touch that lands ON the
       character (the reel zone) must drive the circular reel gesture
       (ExtractionSwipeLayer), NOT spawn a movement / aim joystick -- otherwise
       reeling walks the player off the spot and the catch is cancelled before
       the gesture can complete (so no fish is ever awarded).  The reel cue is
       centered on the player; claim touches within ~170 px of it.  Touches
       outside that (screen edges) still move, so walking away to cancel works. */
    /* v2.3.1429: isReelTouch (v2.3.845) is retired — it predated the
       world-scale fix so its 170px claim circle sat ~20% off at mobile
       viewports, and isGestureTouch below covers fishing (correctly
       scaled) along with every other skill. */
    /* v2.3.1429 (owner: "make sure all life skills can be walked away
       from — I tried walking away while fishing and couldn't"): the
       v2.3.848 guard below used to bail the WHOLE joystick zone while a
       gesture window was open.  Back then 'ready' expired in seconds;
       since v2.3.1416 removed the timeout it lasts forever, so the
       blanket bail rooted the player permanently.  Replace it with a
       cue-proximity claim mirroring ExtractionSwipeLayer's own start
       gate (SWIPE_START_RADIUS 160 + slack): touches near the gesture
       cue belong to the gesture; anything else is movement, so walking
       away works mid-animation for every skill. */
    /* ═══ v2.3.2174: VIEWPORT COORDS ARE NOT CANVAS COORDS ═══
       The two classifiers below compare a raw touch `clientX` (measured from
       the SCREEN's left edge) against world coords converted to CANVAS space
       by (world - camera) * scale.  Those two agree only while the canvas
       starts at screen x=0 -- true on a phone until now, and never true on
       the letterboxed desktop shell, where both have been quietly ~100px off
       for as long as they have existed.
       Landscape can now put the dashboard on the LEFT (owner: the punch hole
       "goes right through the menus"), which offsets the world by the panel's
       whole width -- so a tap on your own character would have opened chat
       ~220px to its left, and the fishing/mining swipe would have missed its
       cue by the same margin.  One helper, both callers, and the desktop bug
       goes with it.  This is the pattern tapResourceAtClient already uses
       forty lines below; it is simply hoisted so everyone shares it. */
    var clientToCanvas = function (clientX, clientY) {
      var c = canvasRef.current;
      if (!c) return { x: clientX, y: clientY };
      var r = canvasCorner(c);   /* v2.3.6282: remembered under `?afterpaint` (canvasCorner, below) */
      return { x: clientX - r.left, y: clientY - r.top };
    };
    /* v2.3.2245: isGestureTouch is gone -- the harvest gesture is performed on
       the right button (ExtractionSwipeLayer anchors on .bt-rjoy-base), so no
       world-space touch is ever a gesture touch. */
    var isSelfTouch = function (clientX, clientY) {
      var S = stateRef.current;
      var cam = S && S.camera, P = S && S.player;
      if (!cam || !P) return false;
      /* v2.3.1111 lesson: world px -> CSS px needs the published
         renderer scale (WORLD_ZOOM), or every tap is ~25% radially off.
         (isReelTouch above predates the fix but its 170px radius
         tolerates the error; this 52px one doesn't.) */
      var sx = S._worldScaleX || 1.0;
      var sy = S._worldScaleY || 1.0;
      var _p = clientToCanvas(clientX, clientY);   /* v2.3.2174 */
      var dx = _p.x - (P.x - cam.x) * sx;
      var dy = _p.y - (P.y - 24 - cam.y) * sy;
      var r = 52 * sx;
      return (dx * dx + dy * dy) < (r * r);
    };
    /* v2.3.1448: the floating joystick zones sit OVER the canvas, so the
       canvas's own touch handlers never see a tap that lands inside one —
       lE/rE forward it as a synthetic click instead.  But the self-tap
       chat gesture (isSelfTouch, ~42 CSS px around the character) claims
       the tap BEFORE that forward, and an in-reach ore vein or campfire
       sits inside exactly that circle — so "touch the resource to open
       its menu" opened chat instead.  Resource wins when its art is under
       the finger; a self-tap on bare character still opens chat. */
    /* v2.3.2274: UN-STUBBED.  v2.3.2245 replaced this with `return false` when
       the tap was removed; v2.3.2270 brought the tap back and put it only on
       the canvas, which is unreachable through the zones -- so the precedence
       the comment above describes went on describing something that no longer
       existed.  It is a thin wrapper now: client px -> canvas px, then the one
       shared scan (_tapHarvestAtCss).  Returning true means the resource took
       the tap and the caller must not also open chat. */
    var tapResourceAtClient = function (clientX, clientY) {
      var _p = clientToCanvas(clientX, clientY);
      /* v2.3.3136: ...or a bed of your farm, before the self-tap's chat (a
         farmer kneeling at a bed stands inside that circle) */
      return _tapHarvestAtCss(_p.x, _p.y) || _tapFarmBedAtCss(_p.x, _p.y);
    };
    var tapNpcAtClient = function (clientX, clientY) {
      var _p = clientToCanvas(clientX, clientY);
      return tapNpcAtCss(_p.x, _p.y);
    };
    /* ═══ v2.3.3253: A PLAYER YOU COULD FIGHT BEATS THE SELF-CHAT CIRCLE ═══
       In No man's land a tap on a player asks "Attack <name>?" (game/nmlAsk.js)
       -- but isSelfTouch's 52 world px circle round your own body claims a tap
       before it is forwarded, and two players at a sword's reach (~34 px)
       stand inside it: a tap on the one beside you opened your chat, every
       time (found by mp-nmlask).  So, as an NPC and a resource already do,
       such a player under the finger -- inside the world tap's own 25 px of
       them, and nearer them than your own body -- takes the tap: it is
       forwarded to the world, whose player branch raises the window (or aims,
       at a player you already chose; v2.3.3528: hitting back asks too).  Only there, and only for a player the rule lets you
       fight: everywhere else your own circle still opens chat. */
    /* v2.3.3265: ...and one of your sparring clones (game/spar.js), anywhere:
       at a sword's reach a tap on it aimed nowhere and opened your chat */
    var nmlPlayerAtClient = function (clientX, clientY) {
      var S = stateRef.current;
      if (!S || !S.others || !S.player || !S.camera) return false;
      /* v2.3.4988: ...and any other player under the finger, anywhere
         (peerAtClient, below) -- asked here so both sticks' callers, and the
         lift's bolt let go with them (staff-feel 10l), stay as they were */
      if (peerAtClient(clientX, clientY)) return true;
      var _nmlTap = nmlAskOn(S) && nmlHere(S);
      var _sparTap = !!(S._spar && S._spar.ids && S._spar.ids.size);
      if (!_nmlTap && !_sparTap) return false;
      var sx = S._worldScaleX || 1.0, sy = S._worldScaleY || 1.0;
      var _p = clientToCanvas(clientX, clientY);
      var cam = S.camera, P = S.player;
      var selfD = Math.hypot(_p.x - (P.x - cam.x) * sx, _p.y - (P.y - 24 - cam.y) * sy);
      for (var _nid in S.others) {
        var _no = S.others[_nid];
        if (!_no || typeof _no.renderX !== 'number' || typeof _no.renderY !== 'number') continue;
        var _nd = Math.hypot(_p.x - (_no.renderX - cam.x) * sx, _p.y - (_no.renderY - cam.y) * sy);
        /* v2.3.3770: a player you are locked out from is still a tap's (it opens the window that says why) */
        if (_nd < 25 && _nd < selfD && ((_nmlTap && nmlCanAttack(S, _nid, true)) || (_sparTap && sparCanAttack(S, _nid)))) return true;
      }
      return false;
    };
    /* ═══ v2.3.4988: ...AND ANY OTHER PLAYER, ANYWHERE ═══
       The owner, 2026-11-12: "Also add trading to the character menu when
       you tap another player."  Played on two upright phones in BroTown
       (mp-taptrade): to trade, two players stand side by side, and a tap on
       the one beside you landed inside your own 52 px self-chat circle and
       opened YOUR CHAT -- never their card with its Trade (only No man's
       land's players and the sparring clones beat the circle, above).  So
       any other player under the finger -- the world tap's own pick
       (otherPlayerAtCss: their body or head, 44 px) and nearer them than your
       own body -- takes the tap and it is forwarded: the world's player
       branch opens their card (or, in No man's land, its window).  A tap on
       your own body still opens chat. */
    var peerAtClient = function (clientX, clientY) {
      var S = stateRef.current;
      if (!S || !S.others || !S.player || !S.camera) return false;
      if (!isSelfTouch(clientX, clientY)) return false;   /* outside your circle the tap is forwarded as it always was */
      var _p = clientToCanvas(clientX, clientY);
      var _pid = otherPlayerAtCss(_p.x, _p.y);
      var _po = _pid != null ? S.others[_pid] : null;
      if (!_po || typeof _po.renderX !== 'number' || typeof _po.renderY !== 'number') return false;
      var sx = S._worldScaleX || 1.0, sy = S._worldScaleY || 1.0;
      var selfD = Math.hypot(_p.x - (S.player.x - S.camera.x) * sx, _p.y - ((S.player.y - S.camera.y) * sy - PLAYER_TAP_RISE));
      return otherPlayerDistCss(S, _po, _p.x, _p.y) < selfD;
    };
    /* ...and the forward itself, as each zone's own tap forward does */
    var forwardTapToWorld = function (clientX, clientY) {
      try {
        if (canvasRef.current) canvasRef.current.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: clientX, clientY: clientY }));
      } catch (err) { /* the tap is lost, as any forward's would be */ }
    };
    var openSelfChat = function () {
      /* v2.3.2306: stamp the GESTURE, for the coach's chat lesson. A state
         stamp rather than a callback pushed into this control -- the coach
         polls state and never has hooks pushed at it, the same way
         _hasUsedSwipe and _atkPressAt already work. It watches the tap
         specifically: opening chat some other way is not the lesson. */
      try { stateRef.current._chatBySelfTap = Date.now(); } catch (_e0) {}
      try {
        var _busC = window.__broDashPanelBus;
        if (_busC && _busC.state.mode !== 'bar') _busC.toBar(); /* v2.3.1290 */
      } catch (_e3) {}
      /* v2.3.6870 (card MN step 11): under ?menus3 the one chat box is People · Chat (SPEC: "tapping own bro opens it") */
      try { if (menus3Active()) menus3Go('hud.chatLines'); else chatBubbleBus.setOpen(true); } catch (_e4) {}
      /* v2.3.3434: the chat box is a menu, so it opens with the menu click --
         a tap on your bro reaches no <button> (ui/uiSfxDelegate.js) */
      try { BT_AUDIO.uiClickNow(); } catch (_e5) { /* sound only */ }
    };
    /* v2.3.1324 (Friends server round): AWAY presence — stamp the last
       real user input; the 2s track relay below carries aw:1 after two
       idle minutes, and peers read it straight off S.others (the
       player_update handler Object.assigns every track field).  Window-
       level capture listeners so joystick, toolbar, and panel touches
       all count as activity. */
    stateRef.current._lastInputAt = Date.now();
    var _stampInput = function () { stateRef.current._lastInputAt = Date.now(); };
    window.addEventListener('touchstart', _stampInput, { passive: true, capture: true });
    window.addEventListener('pointerdown', _stampInput, { passive: true, capture: true });
    window.addEventListener('keydown', _stampInput, { passive: true, capture: true });
    /* v2.3.1913: wheel too, now that this clock decides whether to log the
       character out and not just whether to show peers an AWAY pip.  A
       desktop player scrolling a long panel is present, and scrolling is
       the one common input that fires none of the three above. */
    window.addEventListener('wheel', _stampInput, { passive: true, capture: true });
    /* v2.3.1323 (Friends round): the dash Friends views open a friend's
       profile via this bridge — same InspectPlayerPanel the world-tap
       flow uses, built from the live S.others peer entry.  Returns true
       when the peer is live (caller then drops the sheet so the inspect
       card has the world behind it); false for offline friends, whose
       data the client simply doesn't have. */
    window.__broInspectPlayer = function (fid) {
      var S2 = stateRef.current;
      var o = S2 && S2.others && S2.others[fid];
      if (!o) return false;
      setInspectPlayer({
        id: fid, name: o.name, color: o.color, avatar: o.avatar, bro: o.bro, brn: o.brn,
        x: o.x, y: o.y, rpgLv: o.rpgLv, rpgData: o.rpgData, pet: o.pet,
        rep: o.rep, clanTag: o.allyTag || o.clanTag /* v2.3.3321: an alliance's or former clan's tag first */, clanColor1: o.clanColor1,
      });
      return true;
    };
    /* ═══ v2.3.2926: YOUR OWN INSPECT CARD ═══
       Owner: "I plan to add somewhere you can view this screen for your
       character too."  WHERE is the owner's call, so nothing in the game calls
       this yet -- it is the one line any future button needs.  The same
       InspectPlayerPanel mount serves it: `self: true` makes it draw the
       Inspect card alone, read from your own state (playerProfile.js
       profileFromSelf), with no player card behind it and no Party / Trade /
       Duel dock.  Returns false before you have joined. */
    window.__broInspectSelf = function () {
      var S2 = stateRef.current;
      if (!S2 || !S2.myId) return false;
      setInspectPlayer({ self: true, id: S2.myId, name: S2.myName || 'You', color: S2.myColor });
      return true;
    };
    /* Left joystick double-tap = cycle weapon (melee -> ranged -> staff).
       Constants shared with the right joystick at the head of this
       useEffect so both gestures use the same tap-vs-drag classifier.
       v2.3.98: window tightened from 350->220 ms after user feedback
       that a quick re-press to start moving after a swap was being
       counted as a second tap and double-cycling the weapon. */
    var DOUBLE_TAP_WINDOW_MS = 220;
    var TAP_MAX_DURATION_MS = 200;
    var SELF_TAP_MAX_MS = 400; /* v2.3.1287: chat self-tap dwell ceiling */
    var TAP_MAX_MOVE_SQ_PX = 100; /* 10 px squared */
    var DOUBLE_TAP_MAX_DIST_SQ_PX = 2500; /* 50 px squared */
    var PREVIEW_HOLD_MS = 350;
    var SLOT_ICON = { melee: 'sword', ranged: 'bow', staff: 'staff' };
    /* v2.3.1845: the SAME rotation the double tap performs (weaponSlots.js).
       This is the preview that drew the bow the owner reported — it was a
       second copy of the loop with 'ranged' ungated, so it promised a weapon
       the character did not own, and the tap then delivered it. */
    var getNextWeaponSlot = function () {
      var S2 = stateRef.current;
      if (!S2 || !S2.rpg) return 'melee';
      return nextWeaponSlot(S2.rpg);
    };
    var lS = function lS(e) {
      /* v2.3.848: while the chop swipe window is open, the joystick zones
         must NOT grab the touch — the axe-grab swipe was walking the
         character around.  The chop swipe is handled by the window-level
         pointer layer (ExtractionSwipeLayer), a separate event stream, so
         bailing here leaves it working while stopping movement. */
      /* v2.3.1429: was a blanket "ready => no movement" bail (v2.3.848);
         now only touches near the gesture cue are ceded — see
         isGestureTouch above.  Walking away mid-gesture cancels. */
      e.preventDefault();
      e.stopPropagation();
      var t = e.changedTouches[0];
      /* v2.3.2245: the harvest gesture lives on the right button now, so the movement zone cedes nothing. */
      /* v2.3.1307: the v2.3.1283 "movement collapses the sheet"
         interlock is REMOVED (owner: players may just want to play
         with menus open).  The joystick zones end above the sheet
         (height keys off --sheet-h in TouchControls), so a touch here
         is world-intent AND the sheet stays put. */
      var nowMs = Date.now();
      var lts = lTapState.current;
      lTouchId.current = t.identifier;
      joystickActive.current = true;
      /* v2.3.949: docked joystick -- the base stays in its corner (50% opacity);
         do NOT move it to the finger.  The touch point recorded below is the
         deflection origin (handleJoystickMove reads lTapState.startX/Y). */
      lts.startAt = nowMs;
      lts.startX = t.clientX;
      lts.startY = t.clientY;
      lts.from = stickFrom(t.clientX, t.clientY, winVw(), winVh(), sheetPx());   /* v2.3.6647: where it landed on the glass (the window: sideways the play column is centred in it), the full push's reach (stickZones.js stickReach; card PAD part 12) */
      lts.moved = false;
      tapPushLand(stateRef.current, nowMs, t.clientX, t.clientY, lts.lastEndAt, lts.lastX, lts.lastY);   /* v2.3.7021: Settings' Sprint "Tap, then push": a touch landing soon after a tap is armed to sprint once it pushes (stickZones.js; card SPR part 2) */
      /* No cycle fire on touchstart -- v2.3.98 moved the trigger to
         touchend so a quick re-press to start moving after a single
         tap is correctly classified as a drag and does NOT count as
         the second tap of a double-tap cycle. */
      handleJoystickMove(t.clientX, t.clientY);
    };
    var lM = function lM(e) {
      if (lTouchId.current === null) return;
      var t = findT(e.touches, lTouchId.current);
      if (t) {
        e.preventDefault();
        var lts = lTapState.current;
        var dxs = t.clientX - lts.startX;
        var dys = t.clientY - lts.startY;
        if (dxs * dxs + dys * dys > TAP_MAX_MOVE_SQ_PX) lts.moved = true;
        handleJoystickMove(t.clientX, t.clientY);
      }
    };
    var lE = function lE(e) {
      if (lTouchId.current === null) return;
      var t = findT(e.changedTouches, lTouchId.current);
      if (t) {
        var lts = lTapState.current;
        var endT = Date.now();
        var wasTap = !lts.moved && (endT - lts.startAt) < TAP_MAX_DURATION_MS;
        lTouchId.current = null;
        handleJoystickEnd();
        /* v2.3.1287: a tap ON the character opens chat and consumes —
           BEFORE the double-tap weapon-cycle classifier, so a self-tap
           never counts as tap #1 or #2 of a cycle, and no synthetic
           lock-on click is forwarded.  Own 400ms ceiling (see rE). */
        /* ═══ v2.3.2274: A RESOURCE UNDER THE FINGER BEATS THE CHAT GESTURE ═══
           Exactly the precedence v2.3.1448 established and v2.3.2245 lost when
           it stubbed tapResourceAtClient out.  It matters most for the case
           the owner named: a campfire is lit AT YOUR OWN FEET, so it sits
           inside isSelfTouch's 52px circle -- tapping your own fire to cook
           opened the chat box instead, every time.  A self-tap on bare
           character still opens chat, because the helper only consumes when
           art is actually under the thumb. */
        if (!lts.moved && (endT - lts.startAt) < SELF_TAP_MAX_MS
            && tapResourceAtClient(t.clientX, t.clientY)) {
          lts.lastEndAt = 0;
          return;
        }
        /* v2.3.2305: ...and an NPC beats the self-chat circle for the same
           reason a campfire does. That circle is 52 WORLD px around your own
           body, and the proximity opener leaves you standing ~14px from him,
           so it covers his legs and feet -- the part of a character a player
           actually aims at. Ordered AFTER the resource test so v2.3.2274's
           campfire case is untouched, and it RETURNS like that one does: fall
           through and the canvas click below runs the same scan a second time,
           which used to toggle the lock straight back off. */
        if (!lts.moved && (endT - lts.startAt) < SELF_TAP_MAX_MS
            && tapNpcAtClient(t.clientX, t.clientY)) {
          lts.lastEndAt = 0;
          return;
        }
        /* v2.3.3253: a player you could fight in No man's land beats it too
           (v2.3.4988: any other player under the finger, peerAtClient) */
        if (!lts.moved && (endT - lts.startAt) < SELF_TAP_MAX_MS
            && nmlPlayerAtClient(t.clientX, t.clientY)) {
          lts.lastEndAt = 0;
          forwardTapToWorld(t.clientX, t.clientY);
          return;
        }
        if (!lts.moved && (endT - lts.startAt) < SELF_TAP_MAX_MS
            && isSelfTouch(t.clientX, t.clientY)) {
          lts.lastEndAt = 0;
          openSelfChat();
          return;
        }
        if (wasTap) {
          /* Did this tap COMPLETE a double-tap with a recent prior
             tap?  Check the prior tap's end-time + position against
             this tap-end.  If yes -> cycle weapon and consume.  If no
             -> start a new preview window. */
          var dxPrev = t.clientX - lts.lastX;
          var dyPrev = t.clientY - lts.lastY;
          var isSecondTap = lts.lastEndAt > 0
            && (endT - lts.lastEndAt) < DOUBLE_TAP_WINDOW_MS
            && (dxPrev * dxPrev + dyPrev * dyPrev) < DOUBLE_TAP_MAX_DIST_SQ_PX;
          if (isSecondTap) {
            lts.lastEndAt = 0;
            if (lPreviewTimer.current) { clearTimeout(lPreviewTimer.current); lPreviewTimer.current = null; }
            if (lJoyPreviewRef.current) lJoyPreviewRef.current.style.display = 'none';
            stateRef.current._lJoyPreviewUntil = 0;   /* v2.3.2246 */
            try { _desktopCycleWeapon(); } catch (err) {}
          } else {
            lts.lastEndAt = endT;
            lts.lastX = t.clientX;
            lts.lastY = t.clientY;
            /* v2.3.1122: forward the tap to the canvas as a synthetic
               click, exactly like the right zone (rE) has done since
               v2.3.816 -- the floating zones sit OVER the canvas, so
               without this the tap-to-lock-on hit-test never heard
               about taps on the LEFT half of the screen at all (the
               reported "lock-on only works on the right side" bug).
               Only the FIRST tap forwards; the second tap of a
               weapon-cycle double-tap doesn't, so a double-tap on a
               monster doesn't lock-then-instantly-unlock it. */
            try {
              if (canvasRef.current) {
                canvasRef.current.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY }));
              }
            } catch (err) {}
            /* Show the NEXT weapon slot as a preview inside the disc
               so the player can confirm the swap target before
               committing to the second tap.  Window auto-closes
               after PREVIEW_HOLD_MS. */
            if (lJoyPreviewRef.current && weaponPreviewOn()) {   /* v2.3.7021: not in "Tap, then push": it would flash a swap the push then does not make (card SPR part 2) */
              var nextSlot = getNextWeaponSlot();
              /* v2.3.1845: with one weapon there is no swap target, and a
                 preview of the weapon you are already holding is a promise
                 the second tap cannot keep — nextWeaponSlot returns the
                 CURRENT slot to say so.  Hide the disc instead of drawing it.
                 (Written as an else rather than an early return: this sits
                 inside the touch-end handler, and bailing out of it here
                 would skip the tap bookkeeping below.) */
              var curSlot = (stateRef.current.rpg && stateRef.current.rpg.activeSlot) || 'melee';
              if (nextSlot === curSlot) {
                lJoyPreviewRef.current.style.display = 'none';
              } else {
                lJoyPreviewRef.current.textContent = SLOT_ICON[nextSlot] || 'sword';
                lJoyPreviewRef.current.style.display = 'flex';
                /* ═══ v2.3.2246: THE PREVIEW LIVES INSIDE THE DISC ═══
                   handleJoystickEnd ran a few lines above and let go of the
                   disc, so with the box hidden by default this overlay would
                   have opened inside an invisible parent -- the weapon-swap
                   confirmation, which is the entire point of the single tap,
                   would have shown nothing at all.  Hold the box up for the
                   preview's own window. */
                stateRef.current._lJoyPreviewUntil = Date.now() + PREVIEW_HOLD_MS;
                if (lPreviewTimer.current) clearTimeout(lPreviewTimer.current);
                lPreviewTimer.current = setTimeout(function () {
                  if (lJoyPreviewRef.current) lJoyPreviewRef.current.style.display = 'none';
                  stateRef.current._lJoyPreviewUntil = 0;
                }, PREVIEW_HOLD_MS);
              }
            }
          }
        } else {
          /* Drag/long-press cancels any pending double-tap. */
          lts.lastEndAt = 0;
          /* v2.3.816: a fast flick on the movement side triggers the
             contextual dodge/lunge/retreat-shot.  Previously this lived on
             the canvas swipe handler, which the full-screen floating zones
             now sit over -- route it back in.  handleCanvasSwipe self-gates
             on speed/distance/duration, so a normal slow move-and-release
             never dodges. */
          try { handleCanvasSwipe(lts.startX, lts.startY, t.clientX, t.clientY, endT - lts.startAt); } catch (err) {}
        }
      }
    };
    /* ═══ v2.3.2242: THE RIGHT HALF FORWARDS TAPS; THE BUTTON FIGHTS ═══
       rZoneRef (the whole right half, z6) used to BE the combat input: any
       touch there was a relative drag that aimed and auto-attacked, a
       double-tap-and-hold raised the shield, a flick was the special.  The
       owner replaced the stick with a button, so the zone keeps exactly one
       job -- forwarding a short tap to the canvas (tap a monster to lock on
       manually, tap yourself to chat, tap a resource) -- and the DISC
       (rJoyRef, pointerEvents:auto since v2.3.2242) takes press / hold /
       flick.  Drags on the zone do nothing: the dodge is the LEFT-side
       swipe and the owner kept it there. */
    /* ═══ v2.3.2258: THE ZONE IS THE STICK AGAIN ═══
       Owner: "I want both joysticks back and restore the previous behavior
       right joystick for auto attack and rotation.  BUT I also want the right
       joystick to keep its contextual button properties that exist now."

       BOTH, and they do not need a gesture classifier to tell them apart,
       because they were never the same element.  The right joystick's touch
       target was ALWAYS this zone -- the whole right half, z6 -- and the disc
       was pointerEvents:'none' visuals from v2.3.816 until v2.3.2242 made it a
       button.  So the two halves of the owner's sentence map onto the two
       surfaces that already exist:

         THE DISC is the contextual BUTTON.  Untouched: HARVEST at a tree, the
           gesture cue, ATTACK near a monster, press/hold/flick for the special.
         THE ZONE is the JOYSTICK.  Anywhere else in the right half: press to
           auto-attack, drag to aim.  A child's 'auto' beats a parent's 'none',
           so a thumb that lands on the disc still gets the button and one that
           lands beside it gets the stick.  Nothing has to guess.

       This also closes a gap the button era left open and the owner is asking
       about when he says "restore": the disc only exists when the game has
       found you something (`_rOn`), so with a sword and nothing in the
       perimeter there was no way to swing or to aim at all.  The zone has no
       such gate -- it is the whole half of the screen, always. */
    var rS = function rS(e) {
      e.preventDefault();
      e.stopPropagation();
      var t = e.changedTouches[0];
      var rts = rTapState.current;
      rTouchId.current = t.identifier;
      rts.startAt = Date.now();
      rts.startX = t.clientX;
      rts.startY = t.clientY;
      rts.moved = false;
      /* v2.3.3105: a tap that BEGAN with a job on this side (a monster in the
         perimeter, a resource in reach, a lock) is never a jump, even if the
         job is gone by the release (game/tapJump.js). */
      rts.busy = rightTapBusy(stateRef.current, rts.startAt); if (twoButtonsLive()) return;   /* v2.3.6542: in the two buttons this half is the world's taps only (a door, a townsperson): no held attack, no aim, no flick (card CT PR 3) */
      /* ═══ v2.3.3105: ...AND WITH NO JOB, A PRESS WAITS TO SEE IF IT IS A TAP ═══
         The owner: "it needs priority near props instead of attack. If players
         want to attack props they can still hold the right joystick towards it
         but a tap should jump."  A thumb's tap is often longer than the 200 ms
         the first swing waits (ATK_PRESS_GRACE_MS), so beside a barrel a tap
         swung and chopped it.  With no job on this side the first swing waits
         TAP_JUMP_MAX_MS: a release inside it is a tap (a jump), a hold past it
         or a drag (rM lets go of the wait) attacks as before. */
      if (!rts.busy && stateRef.current) stateRef.current._atkHoldUntil = rts.startAt + tapFreeMaxMs();   /* v2.3.3712: a tap is one attack now, the window the same */
      /* Same press the disc makes -- auto-attack on, and the automatic target
         promoted to a deliberate one (v2.3.2252's "first tap commits").  For a
         bow or staff the promotion is a no-op by construction: autoAcquires is
         false, so there is no automatic lock to promote and the tap-forward in
         rE below is the only way to get one, which is the owner's new rule. */
      rJoyActive.current = true;
      /* v2.3.2305: an earlier draft of this change suppressed the press when
         the touch started over an NPC, on the theory that tapping a character
         swings at him (NPCs do have hp, and at zero they drop for ten seconds
         during which both doors to talking are shut).
         MEASURED, AND IT DOES NOT HAPPEN ON A TAP: the release clears
         autoAttack before the swing cooldown elapses, so a quick tap never
         lands one -- with the guard reverted, an armed character tapping an
         NPC six times leaves both his hp and the autoAttack flag untouched.
         The guard was removed rather than kept "just in case", because it has
         a real cost in the other direction: this is the ATTACK control, and
         suppressing it whenever a townsperson is under the thumb would eat
         legitimate swings at a monster standing next to one. */
      handleRBtnPress();
      if (manualOn() && stateRef.current) mcSwipeStart(stateRef.current, rts.startAt, t.clientX, t.clientY);   /* v2.3.4395: a swipe may start here */
      staffGatherStart(stateRef.current, rts.startAt, t.clientX, t.clientY, 'r');   /* v2.3.4803: a staff gathers (the stick's drag aims it: rJoyAim); v2.3.4799: the stick's own */
    };
    var rM = function rM(e) {
      if (rTouchId.current === null) return;
      var t = findT(e.touches, rTouchId.current);
      if (t) {
        e.preventDefault();
        var rts2 = rTapState.current;
        var dxs = t.clientX - rts2.startX;
        var dys = t.clientY - rts2.startY;
        if (dxs * dxs + dys * dys > TAP_MAX_MOVE_SQ_PX) {
          rts2.moved = true;
          /* v2.3.3105: a drag aims and attacks now -- not a tap, so no wait */
          if (stateRef.current) stateRef.current._atkHoldUntil = 0;
          /* v2.3.2542: v2.3.2271's "a DRAG is not half of a double tap" reset
             (`_rTapAt = 0`) stood here.  It has nothing left to protect -- this
             surface no longer classifies a pair of taps at all -- and the flag
             it cleared is gone with the gesture.  `moved` itself is still set,
             because rE's flick test and its forward-to-canvas gate both read
             it. */
        }
        /* v2.3.2260: the last leg of the drag, for rE's flick test.  Same three
           fields bE keeps (bSwipe.lx/ly/lt) so the two surfaces classify the
           same gesture the same way. */
        rts2.lx = t.clientX; rts2.ly = t.clientY; rts2.lt = Date.now();
        /* v2.3.4395: manual combat -- a sword's stroke is a swing (a bow's or a staff's shot is the lift's) */
        if (manualOn() && stateRef.current && mcSwipeMove(stateRef.current, rts2.lt, t.clientX, t.clientY) === 'swing') mcMeleeSwipe();
        /* v2.3.2472: v2.3.2446's arc-steering block stood here (a raw atan2
           from the touch origin while `_rShieldHold` was set).  It went with the
           hold: the shield is a button again on every weapon and its arc comes
           from shieldAimAngle -- the lock, else the nearest monster. */
        /* THE ROTATION.  v2.3.2242's deleted handleRJoyMove, restored from
           588cf49: deflection from the touch ORIGIN (v2.3.949's relative drag),
           an 8px dead zone, the 4-way _facing quantisation, and the rod + knob
           transforms on the docked disc so the drag has something to look at. */
        /* v2.3.3145: ...but a press still waiting to see whether it is a tap
           does not aim while the thumb stays inside the tap's 10 px.  The aim's
           dead zone is 8 px, so a thumb that rolled 9 px on a tap wrote its
           roll into S._aimAngle and S._lastAimAngle -- the way the body turned
           and the bow aimed from then on -- switched the attack on, and still
           jumped.  The knob follows; the aim waits for a drag. */
        if (twoButtonsLive()) { /* v2.3.6542: nothing aims */ } else if (!rts2.moved && tapPending(stateRef.current, Date.now())) rKnobFollow(t.clientX, t.clientY, rts2.startX, rts2.startY);
        else rJoyAim(t.clientX, t.clientY, rts2.startX, rts2.startY);
      }
    };
    var rE = function rE(e) {
      if (rTouchId.current === null) return;
      var t = findT(e.changedTouches, rTouchId.current);
      if (!t) return;
      rTouchId.current = null;
      /* v2.3.4799: a touchcancel (a call, the notification shade, a palm) is
         not a lift: a staff's gather is let go (no blast) and a drawn bow's
         string let down (no shot).  Before, it ran the lift's path and fired
         the gathered bolt (the combined feel's review, F4).  The flick bow
         and the sword keep their path, as before. */
      var _rCancel = e.type === 'touchcancel';
      /* ═══ v2.3.4395: MANUAL COMBAT -- A FLICK'S LIFT IS THE SHOT ═══
         Before the release below (which only tidies).  A bow or a staff: the
         thumb lifted 24 px or more from where it touched is one shot, that
         way; brought back to where it started, none; a tap, none
         (game/manualCombat.js mcSwipeEnd, mcFlickEnd above). */
      if (manualOn() && stateRef.current) {
        if (_rCancel && bowFeelOn(stateRef.current)) mcAbort(stateRef.current);
        else { mcFlickEnd(t.clientX, t.clientY); mcTeach(); }
      }
      /* v2.3.4803: a staff's lift is its blast -- the bolt the gather made (game/staffFeel.js);
         a tap another job takes below lets it go (staffFireCancel).  v2.3.4799:
         only the stick's own gather ('r'), and a cancel blasts nothing */
      if (_rCancel) staffGatherAbort(stateRef.current, 'r');
      var _sfEnd = _rCancel ? null : staffGatherEnd(stateRef.current, Date.now(), undefined, 'r');
      /* v2.3.2258: the stick lets go -- auto-attack off, aim released, rod and
         knob back to centre.  Before the tap-forward below, so a tap that locks
         a monster is not also left holding the attack down. */
      handleRBtnRelease('r');
      var rts3 = rTapState.current;
      var endT = Date.now();
      /* ═══ v2.3.2260: AND THE FLICK FIRES THE SPECIAL, FROM HERE TOO ═══
         The pre-v2.3.2242 rE ran this classifier; the button-era rewrite kept
         only the tap-forward and the special moved to the disc alone.  That was
         survivable while the disc was pinned live for ranged -- and it is not
         now: with visibility driven by input rather than by weapon, a bow player
         with no lock and no node in reach has a pass-through disc, so the flick
         had nowhere left to live.  Worse than merely dead: a flick on the zone
         sets rts3.moved, which ALSO skips the tap-forward below, so the most
         natural ranged gesture -- sweep to aim, flick to loose -- produced no
         special AND no lock.

         Byte-identical thresholds to bE's (last-leg speed OR total-path speed),
         because the gesture the coach teaches has to be the one that fires on
         either surface.  The aim seed is deliberately NOT copied: rJoyAim has
         already written _aimAngle and _facing from the drag itself, which is a
         better reading of where the player is pointing than the release vector,
         and specialAttack prefers a locked target over both.  Returning early
         keeps a flick out of the self-tap and tap-forward branches below --
         they are for a still thumb, and this one was moving. */
      if (rts3.moved && !twoButtonsLive()) {   /* v2.3.6542: no flick in the two buttons */
        var _rfx = rts3.lx || rts3.startX, _rfy = rts3.ly || rts3.startY;
        var _rft = rts3.lt || rts3.startAt;
        var _rdx = t.clientX - _rfx, _rdy = t.clientY - _rfy;
        var _rdist = Math.sqrt(_rdx * _rdx + _rdy * _rdy);
        var _rdur = endT - _rft;
        var _rtdx = t.clientX - rts3.startX, _rtdy = t.clientY - rts3.startY;
        var _rtDist = Math.sqrt(_rtdx * _rtdx + _rtdy * _rtdy);
        var _rtDur = endT - rts3.startAt;
        var _rFlick = (_rdist / Math.max(_rdur, 1) > 0.15 && _rdist > 8 && _rdur < 400)
          || (_rtDist / Math.max(_rtDur, 1) > 0.2 && _rtDist > 15 && _rtDur < 500);
        /* v2.3.4395: manual combat -- a special is ARMED by its button, never
           flicked: a quick lift after aiming is the shot's own gesture */
        if (_rFlick && !mcSwipes(stateRef.current) && !_sfEnd && !staffFeelOn(stateRef.current)) { doSpecialAttack(); return; }   /* a staff's flick is still its special (v2.3.4803: not with its feel: the flick is an aimed blast, the special its button) */
      }
      /* v2.3.1287: self-tap on the aim side opens chat -- no lock-on click.
         Its own 400ms ceiling (SELF_TAP_MAX_MS): opening chat is not a
         twitch gesture, so a deliberate thumb dwell still counts. */
      /* v2.3.2274: as in lE -- the resource under the finger wins over the
         chat gesture.  See the note there. */
      if (!rts3.moved && (endT - rts3.startAt) < SELF_TAP_MAX_MS
          && tapResourceAtClient(t.clientX, t.clientY)) {
        if (_sfEnd) staffFireCancel(stateRef.current);   /* v2.3.4803: the tap was the resource's */
        return;
      }
      /* v2.3.2305: an NPC beats the self-chat circle here too -- see the note
         in lE. This side matters more, because this is the half of the screen
         where the touchstart used to start a swing at him. */
      if (!rts3.moved && (endT - rts3.startAt) < SELF_TAP_MAX_MS
          && tapNpcAtClient(t.clientX, t.clientY)) {
        if (_sfEnd) staffFireCancel(stateRef.current);   /* v2.3.4803: the tap was the townsperson's */
        return;
      }
      /* v2.3.3253: a player you could fight in No man's land beats the
         self-chat circle too (nmlPlayerAtClient) */
      if (!rts3.moved && (endT - rts3.startAt) < SELF_TAP_MAX_MS
          && nmlPlayerAtClient(t.clientX, t.clientY)) {
        if (_sfEnd) staffFireCancel(stateRef.current);   /* v2.3.4799: the tap was the player's (it selects them: the review's N1) */
        forwardTapToWorld(t.clientX, t.clientY);
        return;
      }
      if (!rts3.moved && (endT - rts3.startAt) < SELF_TAP_MAX_MS
          && isSelfTouch(t.clientX, t.clientY)) {
        if (_sfEnd) staffFireCancel(stateRef.current);   /* v2.3.4803: the tap was the chat's */
        openSelfChat();
        return;
      }
      /* v2.3.2542: v2.3.2271's `_rDblConsumedAt` gate stood here -- it withheld
         the forward for the one press a double tap had eaten, so the pair could
         not lock and then immediately unlock the monster it was aimed at.  With
         no pair to recognise (see handleRBtnPress) no press is ever eaten, so
         EVERY short tap forwards again, which is what it did before v2.3.2269
         and is what tap-to-lock wants. */
      /* v2.3.3105: with no job on this side a tap may last TAP_JUMP_MAX_MS (v2.3.3712: TAP_FREE_MAX_MS)
         (a relaxed thumb's), the first swing waiting as long (rS) */
      if (!rts3.moved && (endT - rts3.startAt) < (rts3.busy ? TAP_MAX_DURATION_MS : tapFreeMaxMs())) {
        /* v2.3.3105: whether a jump may have this tap (game/tapJump.js) is
           read BEFORE the forward -- the forward's empty-space branch drops
           the lock, and a tap that let go of a lock has had its use. */
        var _tjS = stateRef.current;
        var _tjFree = !!_tjS && !rts3.busy && !rightTapBusy(_tjS, endT);
        var _tjSeq = _tjS ? (_tjS._tapEmptySeq || 0) : 0;
        /* v2.3.816: a tap on the combat side forwards a synthetic click to
           the canvas so the existing tap-to-lock-on-target logic (monsters /
           NPCs / players / empty-space unlock) keeps working now that the
           floating zone sits over the canvas. */
        try {
          if (canvasRef.current) {
            canvasRef.current.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY }));
          }
        } catch (err) {}
        /* ═══ v2.3.3105: ...AND A TAP NOTHING ELSE WANTED IS A JUMP ═══
           Owner: "Try moving jump as tap on right joystick but prioritize
           other contextual uses for the tap instead of jump first if any
           apply."  The click above runs synchronously and bumps _tapEmptySeq
           only on its last line, "tap on empty space" -- so a monster, a
           character, another player or a resource under the thumb has
           already taken the tap, as have the harvest / NPC / self-chat
           branches above, which return before this.  triggerJump keeps its
           own refusals (swimming, rolling, in the air...).
           v2.3.3712: an ATTACK now, never the jump (below). */
        if (_tjFree && _tjS && (_tjS._tapEmptySeq || 0) > _tjSeq) {
          /* ═══ v2.3.3105: ...UNLESS THERE IS A DOOR OR A CHARACTER RIGHT HERE ═══
             The owner: "an icon that represents the action ... chat bubble for
             speaking [to NPCs], door for entering door".  The stick wears that
             picture (_tapActIcon), and the tap does it: the E key's own chain
             (desktopControls runInteract) -- a building, a hall, a dungeon's
             mouth, the farm's bed (the character beside you until v2.3.4105:
             a tap on him talks, never the stick). */
          var _tjAct = _tapActIcon(_tjS);
          if (_tjAct && typeof _tjS._interactNow === 'function') {
            if (_sfEnd) staffFireCancel(_tjS);   /* v2.3.4803: the tap was the door's */
            try { if (_tjS._interactNow()) _tjS._tapActs = (_tjS._tapActs || 0) + 1; } catch (err) { /* the door's own refusals speak */ }   /* v2.3.4105: no npcFirst -- the stick never talks */
          } else if (!_tjAct) {
            /* ═══ v2.3.3712: ...AND OTHERWISE IT ATTACKS ONCE -- IT NEVER JUMPS ═══
               The owner: "the contextual jump button gives the jumps only to
               the jump button and what to replace it with (maybe just an
               attack in its place if nothing else is there?)".  One swing, one
               arrow or one bolt the way you face, taken by the auto-attack
               loop as a press of the disc is (game/tapJump.js
               requestTapAttack); the JUMP button and Space jump (X until v2.3.3844). */
            /* v2.3.4395: manual combat -- a tap attacks nothing: a swipe does */
            try { if (twoButtonsLive()) { /* v2.3.6542: in the two buttons the attack is Attack's, never the world's tap */ } else if (!mcSwipes(_tjS) && !_sfEnd) requestTapAttack(_tjS, endT); } catch (err) { /* an attack is never worth a broken tap */ }   /* v2.3.4803: a staff's tap is its spark (the lift's, above) */
          }
        }
      }
    };

    /* THE BUTTON.  Press = engage + swing + auto-attack while held; release
       = stop; a quick flick across it = special (the same classifier the
       stick's release used -- last-leg speed OR total-path speed -- so the
       gesture the coach teaches is byte-for-byte the one that fires). */
    var bSwipe = { sx: 0, sy: 0, st: 0, lx: 0, ly: 0, lt: 0, harvest: false, toShield: false };
    var bTouchId = { current: null };
    var bS = function bS(e) {
      e.preventDefault();
      e.stopPropagation();
      var t = e.changedTouches[0];
      if (!t) return;
      /* ═══ v2.3.3496: A FINGER THAT IS NOT ON THE SCREEN OWNS NOTHING ═══
         The owner: "input dead after returning (needs tab switch)".  The
         button's one-finger rule below kept the press of a finger whose lift
         never reached the page -- the app switched, the notification shade
         pulled, a call came, the screen locked, mid-press: iOS does not
         always send that touch's touchend or touchcancel to a page it has
         frozen -- and from then on EVERY press of the button was taken here
         and thrown away (prevented and stopped above, so the stick under it
         never saw it either), until a tab switch made WebKit cancel the touch
         it still tracked.  A touch the screen no longer has (`e.touches` is
         every finger on it now) is let go of as a lift, and this press takes
         the button. */
      if (bTouchId.current !== null && !findT(e.touches || [], bTouchId.current)) {
        _staleTouch('button');
        _releaseButton();
      }
      if (bTouchId.current !== null) return;   /* one finger owns the button */
      bTouchId.current = t.identifier;
      rJoyActive.current = true;
      bSwipe.sx = t.clientX; bSwipe.sy = t.clientY; bSwipe.st = Date.now();
      bSwipe.lx = 0; bSwipe.ly = 0; bSwipe.lt = 0;
      /* v2.3.2254: clear the slide latch HERE, not only on release -- a
         touchcancel (a call, the notification shade, a palm) never reaches bE,
         and a latch left standing would make the NEXT press a no-op. */
      bSwipe.toShield = false;
      /* ═══ v2.3.2245: THE BUTTON IS CONTEXTUAL ═══
         A harvest in progress owns the button: the press is the gesture
         (ExtractionSwipeLayer takes it at the pointer level), not a swing.
         A resource in reach with no monster in the perimeter: the press
         STARTS the harvest -- exactly what the old shell's tap did.
         Otherwise it is Attack. */
      var Sb = stateRef.current;
      var _ctxPress = ctxHarvestLive();   /* v2.3.6550: mode 5's Attack never takes the harvest branch: the button under the node does (card CT part 17); v2.3.6922: only with ?ctxharvest=1 (card OG) */
      if (Sb && Sb._extraction && !_ctxPress) { bSwipe.harvest = true; return; }
      /* v2.3.7041 (card TRE part 2; the owner: "just make message pop up saying you need the axe if you try"):
         beside a town or commons pine with no axe, the press says "You need the axe" and sends nothing (game/nodeSeen.js).
         v2.3.7041 (after main's merge, 12-03): folded with `bSwipe.harvest = false` (one statement: BroTown's are at
         their line, four-lines) and so asked before the harvest's branch below -- the same as after it, as the two
         never both take a press: pressWithoutTool refuses whenever S._btnHarvest is set, and that branch needs it */
      if ((bSwipe.harvest = !!(Sb && !_ctxPress && pressWithoutTool(Sb, bSwipe, { now: Date.now(), hasTool: hasGatherTool, reach: nodeReachDist,
        float: tooFarWord, place: tooFarPlace, box: nodeWorldBox, push: pushDmgPopup, text: NEED_AXE_TEXT })))) return;
      if (Sb && Sb._btnHarvest && Sb._nearNode && !_ctxPress) {
        ctxTap({ kind: 'node', thing: Sb._nearNode, skill: ctxSkillOf(Sb._nearNode) }, _ctxActs);   /* v2.3.6550: its four kinds by nodeType, as inline before (game/contextButton.js) */
        bSwipe.harvest = true;
        return;
      }
      /* ═══ v2.3.2246: THE PRESS ENGAGES BEFORE IT ATTACKS ═══
         Owner: "right button (former right joystick) should not be a
         standalone attack button anymore. After you engage with an enemy by
         pressing attack within perimeter of it you auto lock on target and
         the button turns into an attack button at that point."

         v2.3.2242 collapsed both halves into one press -- engage AND swing
         AND start the auto-attack -- which is what made it a standalone
         attack button: with nothing in range it swung at air, and with
         something in range the engage was invisible underneath the swing.
         Two states now, decided from the lock, which is the same fact the
         label and the button's own visibility read:

           lock held   -> ATTACK.  Unchanged: swing now, auto-attack while
                          the finger stays down, flick for the special.
           candidate   -> ENGAGE only.  Lock the nearest and stop.  No swing,
                          no auto-attack, and bE must not read the release as
                          a flick, or a brisk tap-to-engage would spend mana
                          on a special aimed at a monster you had not yet
                          picked.

         Neither, which normally cannot happen because the button is not on
         screen (see the visibility resolver): it swings, exactly as before.
         That path is still reachable for one reason and it is a good one --
         ControlsTutorial's `attack` step and QuestCoach's `attack` /
         `special` marks hold the button visible in town to teach it, and a
         lesson you cannot perform is worse than no lesson.  So the rule is
         "if the button is on screen, a press does the most sensible thing it
         can", and the visibility resolver is what makes that honest. */
      /* v2.3.2258: the opening lunge REPLACES this press's swing when it
         fires -- both would bill the same thumb twice, and castAbility has
         already set the swing window and the animation. */
      if (discPress(Sb) === 'stick') return; if (twoButtonsLive()) { twoButtonPress(Sb, Date.now(), requestTapAttack, rJoyRef.current); return; } if (handleRBtnPress() === true) return;   /* v2.3.6542: the two buttons' Attack is a latch: a press with a monster in sight locks it and attacks until an end, again lets go, with none in sight one attack the way you face (game/latch.js; card CT PR 3); v2.3.6547: the press's road is game/freeAttack.js twoButtonPress (nothing on it moves the body: item 8) */
      /* v2.3.4395: manual combat -- the disc's press attacks nothing: a
         stroke across it swings a sword (bM), a flick off it shoots (bE) */
      if (mcSwipes(stateRef.current)) { if (stateRef.current) mcSwipeStart(stateRef.current, bSwipe.st, t.clientX, t.clientY); return; }   /* a staff: the press attacks, as it did */
      if (staffGatherStart(stateRef.current, bSwipe.st, t.clientX, t.clientY, 'b')) return;   /* v2.3.4803: with its feel a staff's press gathers (game/staffFeel.js); v2.3.4799: the disc's own */
      doSwing();
    };
    var bM = function bM(e) {
      if (bTouchId.current === null) return; if (twoButtonsLive()) { var _tb = findT(e.touches, bTouchId.current); if (_tb && !discMove(stateRef.current, _tb.clientX - bSwipe.sx, _tb.clientY - bSwipe.sy, function (still) { (still ? rKnobFollow : rJoyAim)(_tb.clientX, _tb.clientY, bSwipe.sx, bSwipe.sy); })) twoButtonSlide(stateRef.current, rJoyRef.current, _tb.clientX - bSwipe.sx, _tb.clientY - bSwipe.sy); return; }   /* v2.3.6542: the two buttons' Attack is a button: a drag on it aims nothing, slides to nothing (card CT PR 3); v2.3.6548: a finger slid off ends its hold (game/freeAttack.js twoButtonSlide: no layout read) */
      var t = findT(e.touches, bTouchId.current);
      if (t) {
        e.preventDefault();
        bSwipe.lx = t.clientX; bSwipe.ly = t.clientY; bSwipe.lt = Date.now();
        /* v2.3.4395: manual combat -- a sword's stroke across the disc is a swing */
        if (manualOn() && stateRef.current && !bSwipe.toShield && !bSwipe.harvest && mcSwipeMove(stateRef.current, bSwipe.lt, t.clientX, t.clientY) === 'swing') mcMeleeSwipe();
        /* ...and the slingshot bow (`?manual=2`) pulled back off the disc shows where its arrow
           will go, as a pull on the stick does (rJoyAim): the disc does not aim by itself, and
           a pull you cannot see the line of is a guess.  handleRBtnRelease lets the aim go. */
        if (manualOn() && stateRef.current && mcBowSling(stateRef.current) && !bSwipe.toShield && !bSwipe.harvest) {
          var _slDx = t.clientX - bSwipe.sx, _slDy = t.clientY - bSwipe.sy;
          if (_slDx * _slDx + _slDy * _slDy > 64) {
            var _slS = stateRef.current, _slA = mcShotAngle(_slS, Math.atan2(_slDy, _slDx));
            _slS._aimAngle = _slA; _slS._lastAimAngle = _slA;
            _slS._facing = Math.abs(Math.cos(_slA)) > Math.abs(Math.sin(_slA)) ? (Math.cos(_slA) > 0 ? 'right' : 'left') : (Math.sin(_slA) > 0 ? 'down' : 'up');
            _slS._aiming = true; _slS._aimSrc = 'stick';
          }
        }
        /* v2.3.4803: a staff gathering on the disc is aimed by the drag from where it touched (the orb leans that way) */
        if (stateRef.current && !bSwipe.toShield && !bSwipe.harvest) staffGatherAim(stateRef.current, t.clientX - bSwipe.sx, t.clientY - bSwipe.sy, 'b');
        /* v2.3.2472: and the disc's copy of that steer went with it. */
        /* ═══ v2.3.2254: SLIDE DOWN FROM ATTACK ONTO THE SHIELD ═══
           Owner: "I'd like it if I can just slide my finger down from the
           attack button to the shield button and have it activate.  Right now
           if I slide my finger down while attacking the shield button doesn't
           activate."

           It could not: the attack button captures the touch on touchstart and
           every later move belongs to it, so the finger passes OVER the shield
           button without the shield ever seeing an event.  The two controls are
           siblings, not a slider, and the browser has no idea they are related.

           So the ATTACK button watches for its own finger entering the shield's
           box and raises the guard itself.  Read off the live rect rather than
           a stored geometry, because the shield button only exists while it is
           on screen and moves with the band.

           Latched: once the slide has raised the shield, this press is a shield
           press and nothing else.  Without the latch the finger could rock back
           over the boundary and toggle the guard on and off several times in
           one drag -- and, worse, the release would still be measured as a
           flick and spend the special. */
        if (!bSwipe.toShield && !bSwipe.harvest) {
          var _shEl = document.querySelector('[data-shield]');
          if (_shEl) {
            var _shB = _shEl.getBoundingClientRect();
            if (_shB.width > 0
              && t.clientX >= _shB.left && t.clientX <= _shB.right
              && t.clientY >= _shB.top && t.clientY <= _shB.bottom) {
              var _Ssl = stateRef.current;
              if (_Ssl && !_Ssl._shieldUp) {
                bSwipe.toShield = true;
                /* The attack ends first: raiseShieldToggle cancels a swing in
                   flight (v2.3.2246), and this press stops being an attack the
                   moment it becomes a shield press. */
                try { handleRBtnRelease(); } catch (err) { /* release is best-effort */ }
                try { raiseShieldToggle(_Ssl); } catch (err) { /* refused: no shield, or on cooldown */ }
              }
            }
          }
        }
        /* ═══ v2.3.3105: ...AND ITS PICTURE FOLLOWS THE THUMB ═══
           The owner: "when I'm in combat the icon doesn't move to the edge of
           the disc like it does when I'm not in combat just attacking towards
           something".  In a fight the thumb lands on the DISC, which does not
           steer (below), so its weapon picture sat dead centre while the same
           drag on the stick slid it to the rim.  The picture and the rod now
           follow this press too, from where it started -- the look only: no
           aim and no autoAttack, so the flick (the special) is judged exactly
           as before.  handleRBtnRelease puts them back on the release. */
        if (!bSwipe.toShield && !bSwipe.harvest) rKnobFollow(t.clientX, t.clientY, bSwipe.sx, bSwipe.sy);
        /* ═══ v2.3.2258: AND IT IS A JOYSTICK AGAIN ═══
           Owner: "I want both joysticks back and restore the previous behavior
           right joystick for auto attack and rotation.  BUT I also want the
           right joystick to keep its contextual button properties that exist
           now.  So if you walk up to a tree for example the right joystick
           still lets you harvest as that button."

           BOTH, and the two never have to be told apart by a gesture -- the
           CONTEXT decides, on touchstart, before a finger has moved.  bS
           already claims the press as a HARVEST when a node is in reach
           (v2.3.2245) and returns; anything it did not claim is a joystick
           press, and this is its drag.  So "walk up to a tree and the button
           harvests" and "drag to aim" cannot collide: at a tree the press was
           never a joystick press to begin with.

           The body of this is v2.3.2242's deleted handleRJoyMove, restored
           from 588cf49 -- deflection measured from the touch ORIGIN rather
           than the disc centre (v2.3.949's relative drag, so a thumb that
           lands off-centre does not snap the aim), the same 8px dead zone, the
           same 4-way _facing quantisation, and the same rod/knob transforms.

           THE SLIDE-TO-SHIELD LATCH WINS (v2.3.2254).  Both are downward
           drags, and they do not actually compete: deflection is clamped to
           `maxR` = half the disc minus 18px, so an aim-down drag saturates
           well inside the disc while the shield button sits ~58px below its
           centre.  A finger that reaches the shield has left the joystick's
           range behind, which is what makes the gesture readable -- but once
           it latches, steering stops, or the aim would keep swinging while the
           guard goes up. */
        /* ═══ v2.3.2258: THE DISC DOES NOT STEER, AND THAT IS DELIBERATE ═══
           A first cut had the button aim as well as the zone, so a drag that
           happened to start on the disc would rotate too.  It broke the
           SPECIAL: mp-rbutton's flick assertion went red (usedSwipe false,
           four swings instead), because setting autoAttack from a touchmove
           starts swinging mid-gesture and the flick that should have ended the
           press stopped being classified as one.  Isolated by removing this
           one call and re-running -- 62/64 back to 63/64.

           It is also unnecessary.  The two surfaces already divide cleanly:
           the ZONE is the joystick (rM -> rJoyAim, the whole right half), the
           DISC is the contextual button the owner asked to keep -- HARVEST,
           ATTACK, hold, and the flick for the special.  A thumb that wants to
           aim has the other 90% of the right half to do it in. */
      }
    };
    var bE = function bE(e) {
      if (bTouchId.current === null) return; var _bGone = !findT(e.touches || [], bTouchId.current); if (twoButtonsLive() && _bGone) twoButtonRelease(stateRef.current, rJoyRef.current);   /* v2.3.6548: Attack's finger is off the screen: its hold ends HERE, before the changedTouches lookup below (the phone run: a 150 ms tap's lift missed it there and the ring filled to auto) */
      var t = findT(e.changedTouches, bTouchId.current); discLiftMissed(stateRef.current, _bGone, !!t, function () { handleRBtnRelease('b'); });   /* v2.3.6649: a bow's or a staff's stick lets go on EVERY lift, its touch found or missed (sitting 73's reviewer: the return below stood before the stick's release at the end, so a missed lift kept the bow shooting after the thumb was off; 6548 had moved the latch's, not the stick's: game/rangedStick.js) */
      if (!t) return;
      bTouchId.current = null; if (twoButtonsLive()) twoButtonRelease(stateRef.current, rJoyRef.current);   /* v2.3.6548: a lift or a cancel ends Attack's hold, the ring empties (before the fill it was a tap: game/freeAttack.js) */
      /* v2.3.2245: a harvest press is not a swing and its release is not a
         flick -- a fast chop on the button must never fire the special. */
      if (bSwipe.harvest) { bSwipe.harvest = false; rJoyActive.current = false; return; }
      /* v2.3.2254: ...and neither is a slide onto the shield.  Same reasoning
         one more time: the gesture that raised the guard must not also spend
         the special on the way off the button.  A downward slide is a fast,
         committed drag, which is exactly what the flick test below looks for,
         so without this every shield-slide would fire a special too. */
      if (bSwipe.toShield) { bSwipe.toShield = false; rJoyActive.current = false; return; }
      /* Flick detection -- last-leg speed (recent burst) OR
         total-distance/total-duration speed (slow but committed). */
      var refX = bSwipe.lx || bSwipe.sx;
      var refY = bSwipe.ly || bSwipe.sy;
      var refT = bSwipe.lt || bSwipe.st;
      var dx = t.clientX - refX, dy = t.clientY - refY;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var dur = Date.now() - refT;
      var spd = dist / Math.max(dur, 1);
      var totalDx = t.clientX - bSwipe.sx, totalDy = t.clientY - bSwipe.sy;
      var totalDist = Math.sqrt(totalDx * totalDx + totalDy * totalDy);
      var totalDur = Date.now() - bSwipe.st;
      var totalSpd = totalDist / Math.max(totalDur, 1);
      var isFlick = !twoButtonsLive() && ((spd > 0.15 && dist > 8 && dur < 400)
        || (totalSpd > 0.2 && totalDist > 15 && totalDur < 500));   /* v2.3.6542: no flick in the two buttons (the specials are their buttons) */
      /* v2.3.4395: manual combat -- a flick off the disc is a bow's or a
         staff's shot, the way it went (mcFlickEnd writes the aim: the disc
         does not), and no special is flicked */
      /* v2.3.4799: a touchcancel is not a lift (rE's note): the drawn bow's
         string let down, the disc's gather let go -- nothing fires */
      var _bCancel = e.type === 'touchcancel';
      if (stateRef.current && mcSwipes(stateRef.current)) {
        if (_bCancel && bowFeelOn(stateRef.current)) mcAbort(stateRef.current);
        else { mcFlickEnd(t.clientX, t.clientY); mcTeach(); }
        isFlick = false;
      }
      if (_bCancel) staffGatherAbort(stateRef.current, 'b');
      else if (staffGatherEnd(stateRef.current, Date.now(), undefined, 'b')) isFlick = false;   /* v2.3.4803: a staff's lift is its blast; its special is its button */
      if (staffFeelOn(stateRef.current)) isFlick = false;   /* v2.3.4799: ...even a lift whose press was swallowed (the stick's thumb owns the gather) */
      if (isFlick) {
        var Sfk = stateRef.current;
        Sfk._hasUsedSwipe = true;
        /* The flick direction still seeds the aim for an UNLOCKED special;
           specialAttack itself prefers the locked target (lockAimPoint). */
        var useDx = totalDist > dist ? totalDx : dx;
        var useDy = totalDist > dist ? totalDy : dy;
        var flickAng = Math.atan2(useDy, useDx);
        if (!(Sfk.lockedTarget && Sfk.lockedTarget.ref)) {
          Sfk._aimAngle = flickAng;
          Sfk._facing = Math.abs(useDx) > Math.abs(useDy)
            ? (useDx > 0 ? 'right' : 'left')
            : (useDy > 0 ? 'down' : 'up');
        }
        doSpecialAttack();
      }
      handleRBtnRelease('b'); discLift(stateRef.current, Date.now(), requestTapAttack, _bCancel);   /* v2.3.4799: the disc's own gather, never the stick's; v2.3.6648: a stick's lift lets its aim go, and a press that never aimed is the tap's one shot the way the bro faces (game/rangedStick.js) */
    };
    /* ═══ v2.3.3496: THE PAGE GOING AWAY LETS GO OF EVERY FINGER ═══
       The owner: "input dead after returning (needs tab switch)".  Every
       press here is ended only by its own touchend or touchcancel -- and a
       page iOS freezes mid-press (the app switched, the shade pulled, a call,
       the lock button) may never get either: the stick kept walking, the
       attack stayed held, and the button's one-finger rule (bS) swallowed
       every later press.  The keyboard has had this since v2.3.3006
       (desktopControls: a window blur lets every key go); the touch side had
       nothing.  Now the page hiding, coming back (a bfcache restore too) or
       losing focus ends every press here exactly as a lift would.  A finger
       really still down is not harmed: it was never going to be heard again
       on a page that went away, and its next touch starts fresh. */
    var _releaseButton = function () {
      bTouchId.current = null; twoButtonRelease(stateRef.current, rJoyRef.current); discLift(stateRef.current, 0, null, true);   /* v2.3.6548: the page going away ends Attack's hold too; v2.3.6648: and a stick's press, no shot */
      bSwipe.harvest = false;
      bSwipe.toShield = false;
      rJoyActive.current = false;
      handleRBtnRelease();
    };
    var _staleTouch = function (what) {
      try {
        var Sx = stateRef.current;
        if (Sx) Sx._staleTouches = (Sx._staleTouches || 0) + 1;
        import('../debug/crashTrap.js').then(function (ct) {
          ct.recordCrash('touch-stale', what + ' held by a finger the page never saw lift, let go (' + document.visibilityState + ')');
        }).catch(function () {});
      } catch (err) { /* evidence only */ }
    };
    var releaseAllTouches = function (why) {
      var held = [];
      if (lTouchId.current !== null) { held.push('stick'); lTouchId.current = null; handleJoystickEnd(); }
      if (rTouchId.current !== null) { held.push('right'); rTouchId.current = null; handleRBtnRelease(); }
      if (bTouchId.current !== null) { held.push('button'); _releaseButton(); }
      try { window.__btTouchRelease = { why: why, at: Date.now(), held: held }; } catch (err) { /* probe only */ }
      if (held.length) _staleTouch(held.join('+') + ' on ' + why);
      return held;
    };
    var _onPageAway = function (e) {
      releaseAllTouches(e && e.type === 'visibilitychange' ? 'visibility-' + document.visibilityState : (e && e.type) || 'away');
    };
    document.addEventListener('visibilitychange', _onPageAway);
    window.addEventListener('pagehide', _onPageAway);
    window.addEventListener('pageshow', _onPageAway);
    window.addEventListener('blur', _onPageAway);
    try {
      window.__btReleaseTouches = releaseAllTouches;   /* QA probes (mp-comeback) */
      window.__btButtonFinger = function () { return bTouchId.current; };
    } catch (err) { /* QA probe */ }
    lBase.addEventListener('touchstart', lS, {
      passive: false
    });
    /* v2.3.697: iOS rubber-band kill.  The joystick touchmove handlers below
       only preventDefault touches they OWN (lM/rM/sM bail early for touches
       that started near-but-not-on a base), so an unclaimed drag over the
       game area fell through to Safari, which treated it as a document
       scroll and elastic-bounced the whole fixed page (the dashboard
       visibly rubber-banded).  CSS touch-action/overscroll-behavior alone
       are not reliably honored by iOS Safari -- a non-passive global guard
       is.  Touches inside genuinely scrollable UI (open panels, chat log:
       overflowY auto/scroll AND actually overflowing) keep native scroll. */
    var _scrollableUp = function _scrollableUp(el) {
      var n = el, i = 0;
      while (n && n !== document.body && i < 12) {
        try {
          var st = getComputedStyle(n);
          if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && n.scrollHeight > n.clientHeight + 1) return true;
        } catch (_e) { return false; }
        n = n.parentElement; i++;
      }
      return false;
    };
    var gM = function gM(e) {
      if (!e.cancelable) return;
      if (e.target && _scrollableUp(e.target)) return;
      e.preventDefault();
    };
    window.addEventListener('touchmove', gM, {
      passive: false
    });
    window.addEventListener('touchmove', lM, {
      passive: false
    });
    window.addEventListener('touchend', lE, {
      passive: false
    });
    window.addEventListener('touchcancel', lE, {
      passive: false
    });
    if (rBase) {
      rBase.addEventListener('touchstart', rS, {
        passive: false
      });
      window.addEventListener('touchmove', rM, {
        passive: false
      });
      window.addEventListener('touchend', rE, {
        passive: false
      });
      window.addEventListener('touchcancel', rE, {
        passive: false
      });
    }
    /* v2.3.2242: the BUTTON's own listeners.  touchstart on the disc
       (stopPropagation keeps it off the zone beneath); move/end at the
       window so a flick may run off the disc, exactly as the stick's did. */
    var bBase = rJoyRef.current;
    if (bBase) {
      bBase.addEventListener('touchstart', bS, {
        passive: false
      });
      window.addEventListener('touchmove', bM, {
        passive: false
      });
      window.addEventListener('touchend', bE, {
        passive: false
      });
      window.addEventListener('touchcancel', bE, {
        passive: false
      });
    }
    /* v2.3.2242: the legacy shield joystick (sS/sM/sE on shieldJoyRef) is
       gone -- the shield is ShieldButton, a toggle, no handlers here. */
    return function () {
      window.removeEventListener('touchstart', _stampInput, { capture: true });
      window.removeEventListener('pointerdown', _stampInput, { capture: true });
      window.removeEventListener('keydown', _stampInput, { capture: true });
      window.removeEventListener('wheel', _stampInput, { capture: true }); /* v2.3.1913 */
      document.removeEventListener('visibilitychange', _onPageAway);   /* v2.3.3496 */
      window.removeEventListener('pagehide', _onPageAway);
      window.removeEventListener('pageshow', _onPageAway);
      window.removeEventListener('blur', _onPageAway);
      lBase.removeEventListener('touchstart', lS);
      window.removeEventListener('touchmove', gM);
      window.removeEventListener('touchmove', lM);
      window.removeEventListener('touchend', lE);
      window.removeEventListener('touchcancel', lE);
      if (rBase) {
        rBase.removeEventListener('touchstart', rS);
        window.removeEventListener('touchmove', rM);
        window.removeEventListener('touchend', rE);
        window.removeEventListener('touchcancel', rE);
      }
      if (bBase) {
        bBase.removeEventListener('touchstart', bS);
        window.removeEventListener('touchmove', bM);
        window.removeEventListener('touchend', bE);
        window.removeEventListener('touchcancel', bE);
      }
    };
  }, [showNameModal, showLogin, bootPhase, handleJoystickMove, handleJoystickEnd, handleRJoyMove, handleRJoyEnd, handleCanvasSwipe]);   /* v2.3.1869; v2.3.2242: handleShieldMove gone */

  /* Keep keyboard open — focus input when game starts and periodically re-focus */
  useEffect(function () {
    /* v2.3.1869: bootPhase — the login door (v2.3.1814) is a third pre-game
       screen this guard never knew about, and the refs below only exist once
       the game UI renders.  Without it this effect runs while the door is up,
       bails on a null ref, and never re-runs; see the game-loop effect for
       the full account. */
    if (showNameModal || showLogin || bootPhase !== null) return;
    BT_AUDIO.init();
    var focusChat = function focusChat() {
      if (chatInputRef.current) chatInputRef.current.focus();
    };
    /* Initial focus after a short delay for DOM to settle */
    var t1 = setTimeout(focusChat, 300);
    var t2 = setTimeout(focusChat, 600);
    return function () {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [showNameModal, showLogin, bootPhase]);   /* v2.3.1869 */
  /* ═══ v2.3.1814: DOES THIS DEVICE'S KEY ALREADY HAVE A CHARACTER? ═══
     Asked over the READ-ONLY account endpoint, before connecting, and that
     choice is load-bearing rather than incidental: the alternative — join
     first and decide from state_sync — would have the client send its
     current (default) trait catalogs on that join, and the worker locks in
     the first look it is sent.  Deciding before we connect is what stops
     the boot check itself from minting a blank permanent character.

     Three outcomes, and the failure branch is the interesting one: if the
     worker is old, unreachable, or simply says no, we fall through to the
     login screen.  That is the safe direction — the worst case is a player
     who has to tap "Log in with your Key" once, rather than one who gets
     dropped into the creator and makes a second character by accident. */
  var _bootRan = useRef(false);
  var _straightInRef = useRef(false);   /* v2.3.2447: the boot check's decision, for the resume effect */
  useEffect(function () {
    if (_bootRan.current) return;
    _bootRan.current = true;
    var alive = true;
    (function () {
      /* ═══ v2.3.1840: LOGGING OUT LANDS ON THE DOOR, NOT BACK INSIDE ═══
         Owner: "log out behavior should bring you back to main splash screen
         of create new character or the use key option.  Right now it doesn't."

         It didn't because logout reloaded with `?noresume=1`, and that flag
         only suppresses the RESUME SNAPSHOT (the 10-minute rejoin further
         down this file).  The boot check below is a separate road into the
         world: it finds the stored key, asks the worker whether that key has
         a character, and on yes sets bootPhase null — which auto-joins.  So
         logging out reloaded the page and walked straight back in.

         `?login=1` says "show me the door".  The key is deliberately NOT
         cleared: characters are permanent and the passphrase IS the
         character, so wiping it to force the login screen would throw the
         character away to fix a routing bug.  LoginScreen offers both of the
         things the owner asked for — "Log in with your Key" (which still has
         the stored key) and "Create Character". */
      /* ═══ v2.3.1861: `?create=1` — the door said replace, and meant it ═══
         Set by the login screen's "Create new character" answer AFTER it has
         minted a fresh key.  It has to be its own road: with a new key the
         boot check below would find no character and route to the door,
         which would put the player back on the screen they just answered. */
      var _forceCreate = false;
      try { _forceCreate = sw('create'); } catch (e) { _forceCreate = false; }   /* v2.3.5342 */
      /* ═══ v2.3.3046: A KEY THAT ALREADY HAS A CHARACTER IS NOT SENT TO THE CREATOR ═══
         The flag is set by the door AFTER it mints a fresh key, so a key that
         is already in this device's roster -- joinTown writes it there the
         first time it enters the world -- means the flag is left over from
         the tab's past (the owner's crash: the reload after an iOS memory
         kill kept the address).  Take it out and go the ordinary road, which
         sends a returning player to the door with their character on it. */
      if (_forceCreate) {
        var _stale = false;
        try { var _fp = getBtPassphrase(); _stale = !!_fp && inRoster(_fp); } catch (e) { _stale = false; }
        if (_stale) {
          _forceCreate = false;
          try {
            var _u3 = new URL(window.location.href);
            _u3.searchParams.delete('create');
            window.history.replaceState(window.history.state, '', _u3.pathname + _u3.search + _u3.hash);
          } catch (e) { /* the phase decision below is what matters */ }
          try { window.__btBootRoute = 'create-stale'; window.__btCreateStale = true; } catch (e) {}
        }
      }
      if (_forceCreate) {
        if (alive) setBootPhase('create');
        try { window.__btBootRoute = 'create-forced'; } catch (e) {}
        return;
      }
      var _forceLogin = false;
      try { _forceLogin = sw('login'); } catch (e) { _forceLogin = false; }   /* v2.3.5342 */
      if (_forceLogin) {
        if (alive) setBootPhase('login');
        try { window.__btBootRoute = 'login-forced'; } catch (e) {}
        /* v2.3.1861: ...and find out whether this key still has a character,
           because the door needs to know before its Create button is pressed.
           Deliberately AFTER setBootPhase: the screen paints immediately and
           the name arrives when it arrives.  A failed check leaves
           existingName null, which degrades to the old straight-through
           behaviour rather than blocking the button on a network call. */
        try {
          var _p = getBtPassphrase();
          if (_p) {
            try { window.__btDoorCheck = { done: false }; } catch (e) {}   /* v2.3.2447: see the default road */
            checkAccountLogin(_p).then(function (res) {
              if (!alive) return;
              try { window.__btDoorCheck = { done: true, hasChar: !!(res && res.ok && res.exists && res.preview && res.preview.hasChar) }; } catch (e) {}
              if (res && res.ok && res.exists && res.preview && res.preview.hasChar) {
                /* v2.3.1923: the roster self-heals here.  This is the answer
                   to "does the key on this device have a character", asked on
                   every load — so any key the migration could not vouch for
                   locally (charRoster.js) gets its row, with its name, the
                   first time the player passes through the door.
                   ensureChar, NOT rememberChar: standing at the door is not
                   playing, and the list is sorted by when you last played. */
                try { ensureChar(_p, { name: res.preview.name || '', level: res.preview.level || 0, id: res.kv === 2 ? res.id : undefined }); } catch (e2) {}   /* v2.3.3355 */
              }
            }).catch(function () {
              try { window.__btDoorCheck = { done: true, hasChar: false, failed: true }; } catch (e) {}
            });
          }
        } catch (e) {}
        return;
      }
      var phrase = null;
      try { phrase = getBtPassphrase(); } catch (e) { phrase = null; }
      if (!phrase) { if (alive) setBootPhase('login'); return; }
      /* ═══ v2.3.2447: THE PLAYER OPENS THE DOOR ═══
         Owner: "change the behavior of trying to boot the player list
         automatically upon joining the landing page.  Player should need to
         tap continue or create a character."

         Until now a device whose key had a character walked STRAIGHT IN on
         every load -- the boot check below answered "has a character" and
         set bootPhase null, which auto-joins -- and the door, when it did
         show, opened the character list by itself (LoginScreen, v2.3.2111).
         Neither is a tap the player made.  Landing on brotown.net now always
         paints the door with its two buttons; Continue opens the list, Create
         makes a character.  This is the same road `?login=1` has taken since
         v2.3.1840, made the default.

         The straight-in road survives for exactly the moments the player
         HAS already chosen and a reload is only the mechanism:
           - a row played from the picker (onPlay below sets bt_play_now,
             because switching keys reloads -- v2.3.1923),
           - a Login Key typed at the door (applyAccountLogin sets it too),
           - the black-screen watchdog's recovery reload (bt_resume_now,
             v2.3.777 -- crash recovery is not a landing).
         Read synchronously HERE: the check below is asynchronous, and the
         resume effect further down consumes bt_resume_now on its own mount.
         The 10-minute "fresh snapshot" heuristic in that effect no longer
         walks anyone in by itself -- it only pre-seeds identity; the door is
         still the door. */
      /* v2.3.3355: the door's answer for this device's NEW key names its
         character (a new key's id is not made from it): the page plays as
         them from here -- one that started before it knew had worked an id
         out from the key, which is nobody's.  Never a guest's id. */
      var _takeKeyId = function (res) {
        try {
          var _cur = stateRef.current;
          if (res && res.kv === 2 && typeof res.id === 'string' && res.id.indexOf('bp_') === 0
            && _cur && typeof _cur.myId === 'string' && _cur.myId.indexOf('bp_') === 0 && _cur.myId !== res.id) _cur.myId = res.id;
        } catch (e) { /* the join takes the kept id */ }
      };
      var _straightIn = false;
      try {
        _straightIn = sessionStorage.getItem('bt_resume_now') === '1' || sessionStorage.getItem('bt_play_now') === '1';
        sessionStorage.removeItem('bt_play_now');
      } catch (e) { _straightIn = false; }
      _straightInRef.current = _straightIn;   /* read by the resume effect below */
      if (!_straightIn) {
        if (alive) setBootPhase('login');
        try { window.__btBootRoute = 'login'; } catch (e) {}
        /* The door paints immediately; the worker is asked in the background
           so the roster self-heals (v2.3.1923) -- same as the ?login=1 road.
           window.__btDoorCheck is the QA probe for that answer: a fresh
           browser mints a silent key before anything else happens, so "has
           a key" cannot tell the harness whether Continue leads anywhere. */
        try { window.__btDoorCheck = { done: false }; } catch (e) {}
        checkAccountLogin(phrase).then(function (res) {
          if (!alive) return;
          var _has = !!(res && res.ok && res.exists && res.preview && res.preview.hasChar);
          try { window.__btDoorCheck = { done: true, hasChar: _has }; } catch (e) {}
          if (_has) {
            /* Same seed as the straight-in road: Continue on this key ends
               in joinTown, whose `nameInput.trim() || 'Anon'` would
               otherwise stamp Anon until state_sync corrects it. */
            if (res.preview.name) setNameInput(res.preview.name);
            try { ensureChar(phrase, { name: res.preview.name || '', level: res.preview.level || 0, id: res.kv === 2 ? res.id : undefined }); } catch (e2) {}   /* v2.3.3355 */
            _takeKeyId(res);
          }
        }).catch(function () {
          try { window.__btDoorCheck = { done: true, hasChar: false, failed: true }; } catch (e) {}
        });
        return;
      }
      checkAccountLogin(phrase).then(function (res) {
        if (!alive) return;
        if (res && res.ok && res.exists && res.preview && res.preview.hasChar) {
          /* Straight in -- only on an explicit continuation, see above.  The
             NAME comes from the record via state_sync a moment later (wsClient
             applies it); nameInput is seeded here so joinTown's
             `nameInput.trim() || 'Anon'` cannot stamp 'Anon' over a real
             character in the window before that arrives. */
          if (res.preview.name) setNameInput(res.preview.name);
          /* v2.3.1923: same self-heal as the forced-login road above, on the
             road most players actually take — straight in.  Also ensureChar:
             the play stamp is joinTown's job a moment from now, and doing it
             twice from two places is how the two start disagreeing. */
          try { ensureChar(phrase, { name: res.preview.name || '', level: res.preview.level || 0, id: res.kv === 2 ? res.id : undefined }); } catch (e2) {}   /* v2.3.3355 */
          _takeKeyId(res);
          setBootPhase(null);
          try { window.__btBootRoute = 'resume'; } catch (e) {}
        } else {
          setBootPhase('login');
          try { window.__btBootRoute = 'login'; } catch (e) {}
        }
      }).catch(function () {
        if (!alive) return;
        setBootPhase('login');
        try { window.__btBootRoute = 'login'; } catch (e) {}
      });
    })();
    return function () { alive = false; };
  }, []);

  /* Walking in with a stored character: joinTown is the same entry the
     creator's ENTER button uses, so there is ONE way into the world and no
     second path to keep in step.  Held until the phase settles to null AND
     the name has been seeded, so the join carries the right name. */
  var _autoJoined = useRef(false);
  useEffect(function () {
    if (bootPhase !== null || _autoJoined.current) return;
    _autoJoined.current = true;
    try { joinTown(); } catch (e) {
      /* ═══ v2.3.1866: THIS CATCH USED TO ERASE ITS OWN EVIDENCE ═══
         Owner: "When I try to continue my character the screen is black."
         A throw in joinTown lands here, and the only thing that happened was
         a silent bounce back to the login door — no console error (a caught
         exception is not a pageerror), no crash record, nothing on screen to
         say the join had failed.  The player is left looking at the door's
         dark backdrop, which is what "black" is from the outside, and every
         test that checked identity rather than the screen still passed.
         So the error is now RECORDED before the fallback: crashTrap for the
         cross-reload log, and a window probe so a headless run can read the
         message that was previously destroyed here. */
      try {
        window.__btJoinError = { message: String((e && e.message) || e), stack: String((e && e.stack) || '').slice(0, 800), at: Date.now() };
      } catch (e2) {}
      try {
        import('../debug/crashTrap.js').then(function (ct) {
          ct.recordCrash('join-threw', String((e && e.message) || e));
        }).catch(function () {});
      } catch (e3) {}
      /* fall back to the login door */
      setBootPhase('login');
    }
  }, [bootPhase]);

  var joinTown = function joinTown() {
    /* Refuse to start while the page is pinch-zoomed.  iOS Safari ignores
       maximum-scale/user-scalable=no, so users can still pinch.  If they
       enter that state and press PLAY, the canvas sizes off the zoomed
       viewport and the in-game layout breaks.  Easier to gate than to
       try to recover. */
    /* v2.3.2388: the threshold moved to data/joinGate.js so the ENTER BRO
       TOWN button can explain this rule in the creator's own validation line
       instead of a window.alert().  This stays as the enforcement -- joinTown
       is also reached WITHOUT the creator mounted (the stored-character
       auto-join below), and that path has no message slot to write to, so it
       keeps the alert as its last resort. */
    if (pageIsPinchZoomed()) {
      alert('Please pinch-out to reset zoom (back to 100%) before starting.');
      return;
    }
    var name = nameInput.trim() || 'Anon';
    var S = stateRef.current;
    S.myName = name;
    /* NFT ID lookup takes priority over random avatar pool pick */
    if (nftLookup && nftLookup.Image) {
      S.myAvatar = wsrvUrl(nftLookup.Image, 64);
      S.myBroData = {
        ID: nftLookup.ID,
        broType: nftLookup.broType
      };
    } else if (selectedAvatar !== null && avatarPool[selectedAvatar]) {
      var bro = avatarPool[selectedAvatar];
      S.myAvatar = wsrvUrl(bro.Image, 64);
      S.myBroData = {
        ID: bro.ID,
        diScore: bro.diScore,
        rank: bro.rank
      };
    }
    S.bodyTorso = bodyTorsoColor;
    S.bodyLegs = bodyLegColor;
    /* v2.3.1116: persistent identity -- bt_passphrase / bt_rpg / bt_stats
       / bt_tutorial / bt_codex are NO LONGER wiped on PLAY.  The old
       "fresh start for everyone" wipe was the demo-reset posture, and it
       was the reason nothing could ever persist: it deleted the passphrase
       (so every session joined under a fresh random id) and the rpg cache
       on every single PLAY click.  The server's stored record is
       authoritative on reconnect (state_sync overwrites); the local copy
       below is just the fast-start cache, same as the boot initializer.
       Room state still clears so wsClient never locks to a stale room
       (v2.3.222 removed the room code input field). */
    try {
      localStorage.removeItem('bt_room');
      localStorage.removeItem('bt_room_code');
    } catch (e) {}
    /* RPG state: reuse the cached copy when it's the current stat system
       (same `power` check as the boot initializer at ~line 1920); fresh
       otherwise.  Guests (?guest=1) always start fresh -- their random id
       has no server record, and bootstrapping the main identity's cached
       values onto a throwaway would just be confusing. */
    var _cachedRpg = null;
    try {
      if (!sw('guest')) {   /* v2.3.5342 */
        _cachedRpg = JSON.parse(localStorage.getItem('bt_rpg'));
      }
    } catch (e) {}
    /* v2.3.4606: ...this character's (another tab's saved last is not; its
       spare armour went out in this join's stash seeds -- the sweep's V5) */
    if (_cachedRpg && !ownedBy(_cachedRpg, S.myId)) _cachedRpg = null;
    S.rpg = (_cachedRpg && _cachedRpg.power !== undefined) ? _cachedRpg : createDefaultRpg();
    stampOwner(S.rpg, S.myId);
    /* v2.3.2765: a guess until the worker's player_state says otherwise --
       nothing may decide "new player" from it (wsClient player_state) */
    S._rpgFromServer = false;
    if (!S.rpg.inventory) S.rpg.inventory = {};
    if (!S.rpg.lifeSkills) S.rpg.lifeSkills = createDefaultLifeSkills();
    S.rpg.lifeSkills = migrateLifeSkills(S.rpg.lifeSkills);
    recalcDerived(S.rpg);
    /* v2.3.4363: the 2026-11-03 sweep (V2, U1-2): bt_rpg holds hp 0 through
       the dying window, and warming from it showed "YOU DIED" on the first
       frame, before the worker had said anything (game/phoneDeath.js) */
    warmStartHp(S.rpg);
    setRpgState(_objectSpread({}, S.rpg));
    /* Persist */
    try {
      localStorage.setItem('bt_player', JSON.stringify({
        name: S.myName,
        avatar: S.myAvatar,
        bro: S.myBroData,
        color: S.myColor,
        bodyTorso: S.bodyTorso,
        bodyLegs: S.bodyLegs
      }));
    } catch (e) {}
    try {
      localStorage.setItem('bt_rpg', JSON.stringify(S.rpg));
    } catch (e) {}
    /* ═══ v2.3.1923: THE ROSTER LEARNS WHO THIS KEY IS ═══
       Stamped here, on PLAY, because this is the moment both halves are known
       at once — the name is settled and the rpg blob is loaded — and it is
       also what puts the row at the top of the picker's list ("most recent at
       the top", owner).  A roster filled this way needs no network to draw
       itself; the lookup pass in CharacterPicker exists only for rows this
       never ran for.

       GUESTS ARE EXCLUDED, and this is the one place it matters.  ?guest=1
       keeps the device's real passphrase in localStorage and only swaps the
       ID (the myId initialiser at the top of this file), so a guest session
       is a DIFFERENT character playing under the same key on this device.
       Stamping here would write the throwaway's name and level onto the real
       character's row — the row the player later taps to continue. */
    try {
      if (!sw('guest')) {   /* v2.3.5342 */
        var _rosterPf = _tabRowKey(S);   /* v2.3.4606: this tab's own row */
        /* v2.3.3355: no id here -- the join is not in yet, and S.myId may be
           a guess for a new key (the heartbeat keeps the one it got in with) */
        if (_rosterPf) rememberChar(_rosterPf, { name: S.myName, level: (S.rpg && S.rpg.level) || 0 });
      }
    } catch (e) {}
    /* v2.3.4672: a bt_register_player call to the removed Supabase backend went here */
    /* v2.3.777: resume snapshot -- the character needed to rejoin without
       the login screen.  Written on every PLAY; heartbeated in-game; read
       by the auto-rejoin effect after a recovery reload or an iOS tab
       eviction.  sessionStorage survives same-tab reloads (even in
       private windows); localStorage is the backup for normal Safari. */
    try {
      var _snapJ = JSON.stringify({
        t: Date.now(),
        _owner: S.myId,   /* v2.3.4606: whose it is (the resume reader refuses another's) */
        name: S.myName,
        avatar: S.myAvatar,
        bro: S.myBroData,
        color: S.myColor,
        bodyTorso: S.bodyTorso,
        bodyLegs: S.bodyLegs,
        traits: {
          headwear: getHeadwear(),
          hair: getHair(),
          facialHair: getFacialHair(),
          skin: getSkin(),
          pants: getPants(),
          shoes: getShoes(),
          hairColor: getHairColor(),
          hatColor: getHatColor(),
          facialHairColor: getFacialHairColor(),
          eyewear: getEyewear(),   /* v2.3.2361 */
          eyewearColor: getEyewearColor(),   /* v2.3.2424 */
          eyeStyle: getEyeStyle(),   /* v2.3.2643 */
          species: getSpecies(),   /* v2.3.2682 */
          shirt: getShirt(),
          shirtColor: getShirtColor()
        }
      });
      sessionStorage.setItem('bt_resume', _snapJ);
      localStorage.setItem('bt_resume', _snapJ);
    } catch (e) {}
    BT_AUDIO.init();
    BT_AUDIO.join();
    setShowWelcome(false);
    /* ═══ v2.3.3046: IN THE WORLD, THE ADDRESS FORGETS HOW YOU GOT HERE ═══
       Owner: "Game crashed and brought me to trait picker screen."  A page
       iPhone Safari kills for memory is RELOADED from the address it had --
       and the door's "Create new character" puts `?create=1` there (v2.3.1861),
       which only backToMenu ever took away.  So a player who had made a
       character in that tab and played on was sent, by the reload after a
       crash, to the boot check's very first road: the creator, before it asks
       anything.  The routing flags are spent once you are in the world, so
       they go here: `create`, `login` and `noresume` (a ?guest=1 test tab
       keeps its own).  history.replaceState, no navigation. */
    try {
      var _u2 = new URL(window.location.href), _ch2 = false;
      ['create', 'login', 'noresume'].forEach(function (k) { if (_u2.searchParams.has(k)) { _u2.searchParams.delete(k); _ch2 = true; } });
      if (_ch2) window.history.replaceState(window.history.state, '', _u2.pathname + _u2.search + _u2.hash);
    } catch (e) { /* no URL/history (old webview): nothing to tidy */ }
    /* Skip the 4-second intro overlay when the debug console is open
       (URL `?debug=1`) — the intro at z-index 100 with background:#000
       still obscures most of the viewport and makes diagnostics hard to
       read.  Skipping goes straight into gameplay so the panel stays
       readable. */
    var _skipIntro = false;
    try {
      if (sw('debug')) _skipIntro = true;   /* v2.3.5342: the page's one reader */
    } catch (e) {}
    /* Kick off the full avatar-asset preload now (equip is finalized at this
       point) so the intro overlay can hold until it's flicker-free. */
    try { markLoad('loading'); } catch (e) { /* the load timer: v2.3.5019 */ }
    try { introWaitRef.current = preloadPlayerAssets(); } catch (e) { introWaitRef.current = null; }
    /* ═══ v2.3.2439: AND THE SERVER ═══
       Owner: "don't let the player in at all unless it's ready to go".  The
       loading screen now awaits this beside the assets, and installWorldHold
       veils the world on every road that has no loading screen (?debug=1
       here, the resume below) and on a dropped socket.  See serverReady.js. */
    introServerRef.current = waitForServerReady();
    /* v2.3.3025: and the way in, which runs through today's town -- one
       loading screen from the tap to the Wheel's square (wheelHome.js) */
    introWorldRef.current = waitForWheelArrival(function () { return stateRef.current; }, introServerRef.current);
    installWorldHold();
    kickSfxAtGate(introWaitRef.current);
    holdZoneMusicAtGate(introWaitRef.current);   /* v2.3.2334 */
    /* v2.3.3025: the clip is the loading screen from this instant: no zone
       veil over it (game.css body.bt-intro-up), not even on the frame before
       IntroVideo mounts -- it takes the class away when it lifts */
    if (!_skipIntro) { try { document.body.classList.add('bt-intro-up'); window.__btIntroUpAt = Date.now(); } catch (e) {} }
    if (!_skipIntro) setShowIntro(true);
    else {
      /* v2.3.831: no IntroVideo to hand the theme off, so stop it here;
         the join flow starts the town ambience on its own. */
      try { if (themeAudioRef.current) { themeAudioRef.current.pause(); themeAudioRef.current = null; } } catch (e3) {}
    }
  };

  /* v2.3.777: auto-rejoin -- the stability endgame.  Every in-place
     renderer recovery can be defeated by iOS (context refusal, GPU-backed
     bitmap purges, page eviction), but a fresh page boot has worked 100%
     of the time.  So: a recovery reload (bt_resume_now, set by the
     black-screen watchdog) or any reload within 10 min of the last
     heartbeat skips the character screen and rejoins as the same
     character, straight into the world.  ?noresume=1 escapes to the
     normal character screen. */
  useEffect(function () {
    var snap = null;
    var wanted = false;
    var _spot = null;   /* v2.3.3574 */
    try {
      if (sw('noresume')) return;   /* v2.3.5342 */
      wanted = sessionStorage.getItem('bt_resume_now') === '1';
      sessionStorage.removeItem('bt_resume_now');
      /* v2.3.3574: where a pictures-emptied reload left the bro (_recoveryReload
         `spot`), taken once, whatever this page does with it */
      var _rawSpot = sessionStorage.getItem('bt_resume_spot');
      sessionStorage.removeItem('bt_resume_spot');
      if (_rawSpot) _spot = JSON.parse(_rawSpot);
      var _rawSnap = sessionStorage.getItem('bt_resume') || localStorage.getItem('bt_resume');
      if (_rawSnap) snap = JSON.parse(_rawSnap);
      /* v2.3.4606: another character's snapshot (another tab's, or the one
         before a switch) never seeds this one's name and look: the ordinary
         straight-in road takes it from the record (the sweep's V5, U2-3) */
      var S0 = stateRef.current;
      if (snap && S0 && !ownedBy(snap, S0.myId)) snap = null;
    } catch (e) {}
    if (!snap || !snap.name) return;
    var fresh = Date.now() - (snap.t || 0) < 10 * 60 * 1000;
    /* v2.3.2447: a fresh snapshot alone no longer starts this road.  The
       landing page is the door now (boot check above), and everything below
       is for a page that is about to be IN THE WORLD: it pre-seeds the
       avatar, kicks the asset preload with a rejoin spinner, and installs
       the connect veil (v2.3.2439) -- on a door that is waiting for a tap,
       that veil covers the buttons within seconds and the spinner sits over
       them for up to 20s.  So it runs only when the boot check walked the
       player in: a recovery reload (wanted) or a row/key they just chose. */
    if (!wanted && !(fresh && _straightInRef.current)) return;
    var S = stateRef.current;
    /* v2.3.3574: back on the spot the pictures-emptied reload left, when it
       is a few minutes old at most; the trip down town's stairs lands there */
    if (wanted && _spot && isFinite(_spot.x) && isFinite(_spot.y) && Date.now() - (_spot.t || 0) < 5 * 60 * 1000) {
      setWheelArrival({ x: _spot.x, y: _spot.y });
      S._resumeSpot = { x: _spot.x, y: _spot.y };   /* QA (mp-tabwipe) */
    }
    S.myName = snap.name;
    if (snap.avatar) S.myAvatar = snap.avatar;
    if (snap.bro) S.myBroData = snap.bro;
    if (snap.color) S.myColor = snap.color;
    if (snap.bodyTorso) S.bodyTorso = snap.bodyTorso;
    if (snap.bodyLegs) S.bodyLegs = snap.bodyLegs;
    try {
      var tr = snap.traits || {};
      if (tr.headwear != null) setHeadwear(tr.headwear);
      if (tr.hair != null) setHair(tr.hair);
      if (tr.facialHair != null) setFacialHair(tr.facialHair);
      if (tr.eyewear != null) setEyewear(tr.eyewear);   /* v2.3.2361 */
      if (tr.eyeStyle != null) setEyeStyle(tr.eyeStyle);   /* v2.3.2643 */
      if (tr.species != null) setSpecies(tr.species);   /* v2.3.2682 */
      if (tr.skin != null) setSkin(tr.skin);
      if (tr.pants != null) setPants(tr.pants);
      if (tr.shoes != null) setShoes(tr.shoes);
      if (tr.hairColor != null) setHairColor(tr.hairColor);
      if (tr.hatColor != null) setHatColor(tr.hatColor);
      if (tr.eyewearColor != null) setEyewearColor(tr.eyewearColor);   /* v2.3.2424 */
      if (tr.facialHairColor != null) setFacialHairColor(tr.facialHairColor);
      if (tr.shirt != null) setShirt(tr.shirt);
      if (tr.shirtColor != null) setShirtColor(tr.shirtColor);
    } catch (e) {}
    /* NOTE: unlike joinTown, do NOT wipe bt_rpg -- the cached RPG state is
       what makes the rejoin seamless (server state_sync still overwrites). */
    try {
      import('../debug/crashTrap.js').then(function (ct) {
        ct.recordCrash('auto-rejoin', (wanted ? 'recovery reload' : 'fresh snapshot') + ' as ' + snap.name);
      }).catch(function () {});
    } catch (e) {}
    BT_AUDIO.init();
    BT_AUDIO.join();
    try { introWaitRef.current = preloadPlayerAssets(); } catch (e2) { introWaitRef.current = null; }
    /* v2.3.3520: ...and the bro's own pictures are waited for behind a veil
       too, as the loading screen waits for them on the ordinary road -- the
       world went up while his armour's masks were still being baked, and 26
       of the first 58 frames drew the plain body under the plate
       (game/avatarHold.js, mp-joinflicker) */
    holdForAvatar(S, introWaitRef.current, (ZONES.wheel && ZONES.wheel.name) || 'BroTown');
    installWorldHold();   /* v2.3.2439: no loading screen on this road, so the veil is the gate */
    kickSfxAtGate(introWaitRef.current);
    holdZoneMusicAtGate(introWaitRef.current);   /* v2.3.2334 */
    setShowWelcome(false); /* straight in -- no intro video on a resume */
    markWorldIn();   /* v2.3.2766: no intro on this road, so the world is in now */
    /* v2.3.833: a resume skips the intro loading screen and drops straight
       into the world while the avatar's gear sheets are still baking, which
       tanks the frame rate with no on-screen explanation (owner asked for
       this before; it never shipped).  Inject a top-left spinner DIRECTLY
       on document.body — outside the React tree and at z-index 100000, so
       it's guaranteed on the top layer and its compositor-driven CSS spin
       keeps turning through the main-thread stutter (the React tree is too
       busy to animate one itself).  Removed when the preload resolves
       (assets baked, frame rate recovers), with a 20s safety cap. */
    var _rejoinSpin = null;
    try {
      _rejoinSpin = document.createElement('div');
      _rejoinSpin.className = 'bt-rejoin-loading';
      /* v2.3.3470: beside the exit arrow, which on a computer is the game
         column's corner -- this is body's, so its `left` is the window's
         (TRAPS §232), and it showed in the black margin */
      var _rr = document.getElementById('root');
      var _rl = _rr ? _rr.getBoundingClientRect().left : 0;
      if (_rl > 0) _rejoinSpin.style.left = Math.round(_rl + 52) + 'px';
      document.body.appendChild(_rejoinSpin);
    } catch (e4) {}
    var _clearSpin = function () { try { if (_rejoinSpin) { _rejoinSpin.remove(); _rejoinSpin = null; } } catch (e5) {} };
    Promise.resolve(introWaitRef.current).catch(function () {}).then(_clearSpin);
    setTimeout(_clearSpin, 20000);
  }, []); /* mount-only by design: resumes happen once per page load */

  /* ═══ v2.3.3689: THE SERVER'S LOOK, PREPARED BEFORE THE WORLD SHOWS ═══
     state_sync puts the character's stored look on (wsClient), and when that
     changes what your head wears -- a Login Key's first join on a new device,
     a row picked with no look on it yet -- the loading preload had made the
     look this device held.  preloadTraits again: every piece's art is in or
     coming already (cached), so what it adds is the NEW look's colours and its
     hat's clip shapes; and while the straight-in road's veil is up it waits
     for them (holdForAvatarAlso).  `window.__btOwnLookWarm` for QA. */
  useEffect(function () {
    var onLook = function () {
      var p = null;
      try { p = preloadTraits(); } catch (e) { p = null; }
      var held = false;
      try { held = holdForAvatarAlso(stateRef.current, p); } catch (e) { held = false; }
      var rec = { at: Date.now(), held: held, done: 0 };
      try { window.__btOwnLookWarm = rec; } catch (e) { /* no window */ }
      Promise.resolve(p).catch(function () {}).then(function () { rec.done = Date.now(); });
    };
    window.addEventListener('bt-own-look', onLook);
    return function () { window.removeEventListener('bt-own-look', onLook); };
  }, []);

  /* Name / avatar selection modal.
     v2.3.710: redesigned to two side-by-side panes at EVERY width (iPhone
     Safari portrait is the primary platform): big live preview + name +
     PLAY on the left (~57%), scrollable category rail + RANDOMIZE on the
     right.  Layout-only change — every input/button keeps its previous
     handlers and state. */
  /* v2.3.1814: the login door, and the blank hold while we ask whether this
     key already has a character.  Both return BEFORE the creator: the
     creator is now something you choose, not the default landing. */
  /* v2.3.1866 dev probe: WHICH PRE-GAME SCREEN THIS RENDER CHOSE, and the
     three flags that choose it.  Chasing the owner's black screen, every
     other reading agreed the join had run (S.myName had been stamped by
     joinTown) while the door was still on screen — and nothing published the
     one number that decides that, so there was no way to tell "the phase went
     back" from "the phase never moved".  Stamped on every render, cheap. */
  try {
    if (typeof window !== 'undefined') {
      window.__btPhase = { bootPhase: bootPhase, showIntro: showIntro,
        showNameModal: showNameModal, at: Date.now() };
    }
  } catch (e) {}
  if (bootPhase === 'checking' || bootPhase === 'login') {
    return /*#__PURE__*/React.createElement(LoginScreen, {
      checking: bootPhase === 'checking',
      /* ═══ v2.3.1923: PLAYING A ROW FROM THE PICKER ═══
         Two roads, and which one is taken is decided by activateChar rather
         than by this handler: it returns true only when the ACTIVE key
         actually changed.

         When it did, this MUST reload and cannot simply drop the pre-game
         screen.  S.myId was derived from the old phrase when this component's
         state object was built (the myId initialiser at the top of this
         file), and the module-level identity helpers have already read it —
         so continuing in place would join the world as the character the
         player just navigated away from.  Same reasoning v2.3.1861 records
         for the create road, and the same fix.

         When it did not — the tapped row IS the character this device is
         already on — there is nothing to reload for, and bootPhase null is
         the ordinary returning-player road (the auto-join effect owns it). */
      onPlay: function onPlay(phrase) {
        var switched = false;
        try { switched = activateChar(phrase); } catch (e) { switched = false; }
        /* v2.3.4606: the slot already names the row (another tab switched to
           it) but THIS page started on another key: it reloads like a switch,
           or its join would be the other character's (wsClient _tabJoin) */
        if (!switched && !TAB_ID_OFF) {
          var _tk0 = stateRef.current && stateRef.current._tabKey;
          if (_tk0 && _tk0 !== phrase) switched = true;
        }
        if (!switched) { setBootPhase(null); return; }
        /* ═══ v2.3.2690: THE DRAWINGS BELONG TO THE CHARACTER BEING LEFT ═══
           Owner: "every saved character has same face tattoo as one."  The
           drawing canvases and garment patterns are one set per DEVICE, and a
           device holds up to ten characters -- so without this the next
           character's join frame carried the last one's face tattoo to every
           player in the room.  Cleared here, before the reload, so the join
           that follows says nothing it should not; that character's own
           drawings come back from its stored record on state_sync
           (characterRecord.js), which now treats the record as the whole
           look.  The design SLOTS are untouched (clearAllArt's note). */
        try { clearAllArt(); clearPatterns(); } catch (e) { /* the record apply still clears them on join */ }
        /* ═══ v2.3.3689: AND THE LOOK BELONGS TO THE CHARACTER BEING PLAYED ═══
           The owner: "I logged in as another character and traits were missing
           when jogging in certain directions".  The reload's veil waits for
           your bro's pictures (avatarHold.js) -- made from the look in this
           device's stores, which still hold the character being LEFT until
           the worker's state_sync puts the new one's in, after the veil's
           preload has run.  The row keeps that character's look (the picker
           draws its portrait from it, v2.3.2193), so it goes into the stores
           now, and the veil prepares the bro the world will draw.  A row with
           no look yet changes nothing: state_sync's record still applies, and
           the veil waits for it too (wsClient 'bt-own-look'). */
        try {
          var _row = readRoster().find(function (r) { return r && r.phrase === phrase; });
          if (_row && _row.look) applyCharacterRecord({ look: _row.look });
        } catch (e) { /* the record on state_sync is the truth either way */ }
        try {
          /* Plain '/' deliberately: this door is most often reached BY
             LOGGING OUT, which navigates to '/?noresume=1&login=1'
             (v2.3.1840).  Reloading with those still on would land the
             player back on the door they just chose a character from. */
          /* v2.3.3888: ...minus the door's own words (noresume, login), its
             switches kept (keepSwitches.js) */
          var _gp = '/' + keptQuery();
          /* v2.3.2447: the player just chose this row; the reload must not
             land them on the door again.  See the boot check. */
          try { sessionStorage.setItem('bt_play_now', '1'); } catch (e2) {}
          window.location.href = _gp;
        } catch (e) { setBootPhase(null); }
      },
      onCreateNew: function onCreateNew() {
        /* ═══ v2.3.1861: REPLACING A CHARACTER ═══
           Owner: "...otherwise it'll be overwritten with the new character."

           A NEW KEY is what does it, and the choice of mechanism matters.
           The alternative was the server-side wipe (`character_reset`,
           v2.3.1347) — but that needs a LIVE socket, and nobody at this door
           has joined anything yet, so it would have to connect as the old
           character purely to delete it.  Minting a key needs no socket and
           destroys nothing: this device gets a genuinely new character, and
           the old one is still there under its own Login Key for anyone who
           wrote it down.  The dialog says exactly that before this runs.

           The previous phrase is stashed the way the auth-rejection path
           already stashes it (v2.3.1143), so a player who replaces a
           character they meant to keep is one devtools read from recovering
           it rather than nothing at all. */
        /* ═══ v2.3.1923: THE CONDITION IS THE ROSTER, NOT THE WARNING ═══
           This used to fire only when the door had managed to look up a name
           for the current key (`existingName`), because the mint was tied to
           the "you already have a character" dialog that asked permission to
           replace it.  Nothing is replaced any more — the outgoing key stays
           on the device as a row in the picker — so the mint is no longer a
           destructive act needing consent, it is simply what CREATE means:
           a new character needs a key that is not already somebody.

           Asking the roster instead of the lookup also closes the hole the
           old condition had.  `existingName` is set by a NETWORK call, so a
           device whose check was slow or offline fell through to the else
           branch and built the new character on a key that already had one —
           and the worker, which locks char:<id> on first join, handed the OLD
           character straight back (charLock, v2.3.1861).  inRoster is local
           and always knows. */
        /* ═══ v2.3.1923b: ...AND THE KEY THAT MOVED UNDER THE SESSION ═══
           There is a second way to arrive here needing a reload, and it is
           three taps away: Continue -> delete the character this device is on
           -> Back -> Create.  The delete removed `bt_passphrase`, but S.myId
           was derived from it when this page loaded and is still the DELETED
           character's id.  A create road that only asks localStorage sees
           "no key, nothing taken, go ahead", runs the creator on that stale
           id, and the worker hands the deleted character back — the v2.3.1861
           charLock bug, through a door that did not exist when it was fixed.
           Measured in mp-roster before this line existed: same bp_ id before
           the delete and inside the creator after it.

           So the question is not only "is this key taken" but "is this key
           still the one this session IS".  Either answer means reload; only
           the mint differs, because a key that is nobody yet is a perfectly
           good key to build a character on. */
        var _curPf = null;
        try { _curPf = localStorage.getItem('bt_passphrase'); } catch (e) { _curPf = null; }
        var _taken = false;
        try { _taken = inRoster(_curPf); } catch (e) { _taken = false; }
        var _stale = !_curPf || !stateRef.current
          || (idForKey(_curPf) || passphraseToId(_curPf)) !== stateRef.current.myId;   /* v2.3.3355 */
        if (_taken || _stale) {
          try {
            var _prev = _curPf;
            /* Mint only when the current key is somebody, or when there is
               no key at all.  A key that exists and belongs to nobody is
               already what a new character needs — replacing it would just
               strand it. */
            if (_taken || !_curPf) {
              /* Kept for one more release: the stash predates the roster and
                 something else may still read it.  It is no longer the only
                 copy of the outgoing key — the roster row is. */
              if (_prev) localStorage.setItem('bt_passphrase_prev', _prev);
              localStorage.setItem('bt_passphrase', generatePassphrase());
            }
            /* The stale per-character caches belong to the character being
               left behind; carrying them into a new one is how a "new"
               character shows up wearing old progress. */
            ['bt_rpg', 'bt_stats', 'bt_codex', 'bt_bestiary', 'bt_materials', 'bt_zones', 'bt_resume'].forEach(function (k) {
              localStorage.removeItem(k);
            });
            /* v2.3.2690: ...and so are its DRAWINGS.  The creator opens on the
               device's canvases, so a new character started out wearing the
               last one's face tattoo -- and was saved wearing it, because the
               creator's join is what writes the permanent record.  Same
               per-character reason as the caches above; same clear as the
               creator's own Reset (the design slots survive it). */
            try { clearAllArt(); clearPatterns(); } catch (e3) { /* never block the create road */ }
            try { sessionStorage.removeItem('bt_resume'); sessionStorage.removeItem('bt_resume_now'); } catch (e2) {}
          } catch (e) {}
          /* Reload rather than setBootPhase('create'): S.myId was derived
             from the OLD phrase when this component's state was built, so
             the creator would otherwise mint a character against the very
             identity we just walked away from. */
          try {
            /* v2.3.3888: + the page's switches (keepSwitches.js), guest among them */
            window.location.href = '/' + keptQuery(undefined, [['create', '1']]);
            return;
          } catch (e) {}
        }
        setBootPhase('create');
      },
    });
  }
  if (showNameModal) {
    return /*#__PURE__*/React.createElement(NameModal, { onBack: backToMenu, /* v2.3.2219 */ _dragRotX: _dragRotX, _swatchTile: _swatchTile, _thumbTile: _thumbTile, _buildTile: _buildTile, activeCat: activeCat, heightSel: heightSel, setHeightSel: setHeightSel, frameSel: frameSel, setFrameSel: setFrameSel, beardColorSel: beardColorSel, facialHairSel: facialHairSel, hairColorSel: hairColorSel, hairSel: hairSel, hatColorSel: hatColorSel, eyeColorSel: eyeColorSel, setEyeColorSel: setEyeColorSel, headwearSel: headwearSel, eyewearSel: eyewearSel, setEyewearSel: setEyewearSel, /* v2.3.2361 */ eyeStyleSel: eyeStyleSel, setEyeStyleSel: setEyeStyleSel, /* v2.3.2643 */ speciesSel: speciesSel, setSpeciesSel: setSpeciesSel, /* v2.3.2682 */ eyewearColorSel: eyewearColorSel, setEyewearColorSel: setEyewearColorSel, /* v2.3.2424 */ joinTown: joinTown, nameInput: nameInput, pantsSel: pantsSel, previewCanvasRef: previewCanvasRef, previewDir: previewDir, previewZoom: previewZoom, setPreviewZoom: setPreviewZoom, randomizeWithFlair: randomizeWithFlair, resetLook: resetLook, rollRandomName: rollRandomName, rotatePreview: rotatePreview, setActiveCat: pickPreviewCat, setBeardColorSel: setBeardColorSel, setFacialHairSel: setFacialHairSel, setHairColorSel: setHairColorSel, setHairSel: setHairSel, setHatColorSel: setHatColorSel, setHeadwearSel: setHeadwearSel, setNameInput: setNameInput, setPantsSel: setPantsSel, setShirtColorSel: setShirtColorSel, setShirtSel: setShirtSel, setShoesSel: setShoesSel, setSkinSel: setSkinSel, shirtColorSel: shirtColorSel, shirtSel: shirtSel, shoesSel: shoesSel, skinSel: skinSel });
  }
  return /*#__PURE__*/React.createElement(React.Fragment, null, /* v2.3.1925: the mystery-reveal ceremony.  Mounted at the top of the in-world fragment and ALWAYS mounted — it renders null until a hidden grade arrives on the loot credit, and mounting it conditionally would mean the queue it subscribes to could fill before anyone was listening. */ /*#__PURE__*/React.createElement(RevealOverlay, null), showIntro && /*#__PURE__*/React.createElement(IntroVideo, {
    waitFor: introWaitRef.current,
    waitForServer: introServerRef.current,   /* v2.3.2439 */
    waitForWorld: introWorldRef.current,     /* v2.3.3025 */
    themeAudio: themeAudioRef,
    /* v2.3.1219: when the loading intro fades, greet a brand-new player with
       the Mayor's welcome (once per browser).  Returning players — whose
       localStorage flag is already set — drop straight into town.
       v2.3.1593 (owner: "remove the tutorial and the mayor bro pop up and
       greeting"): the trigger is gone, so EVERY player now drops straight
       into town.  showMayorGreeting stays wired below rather than being
       ripped out — it is a plain boolean that nothing else sets, so the
       component is simply unreachable, and restoring the greeting is this
       one line.  Same treatment wireThemeMusic got in v2.3.1103. */
    onComplete: function onComplete() {
      /* v2.3.1721: stamp the moment the world becomes VISIBLE.  The
         black-screen watchdog needs it: before this instant a dark canvas is
         correct (the overlay is covering it), and after it a dark canvas is
         the bug the owner reported. */
      try { if (stateRef.current) stateRef.current.__introLiftedAt = Date.now(); } catch (e) {}
      /* v2.3.3025: and WHERE -- the way in now arrives before the screen lifts
         (mp-wheelhome reads it) */
      try { if (stateRef.current) stateRef.current.__introLiftedZone = stateRef.current.currentZone; } catch (e) {}
      /* v2.3.2121 (owner: "first time upon joining the game you get a message
         about welcome to bro town and find the mayor"): here, because this is
         the instant the world becomes visible — the same beat the v2.3.1593
         greeting used to take.  It is a MESSAGE, not that removed video; see
         welcomeBanner.js.  Once per browser, and it never throws. */
      maybeShowWelcome(function () { return stateRef.current; });
      markWorldIn();   /* v2.3.2766: the onboarding referee's clock starts here */
      setShowIntro(false);
    }
  }), showMayorGreeting && /*#__PURE__*/React.createElement(MayorGreeting, {
    onComplete: function onComplete() { return setShowMayorGreeting(false); }
  }),
  /* v2.3.1239: owner feedback — first-join tutorial OPT-IN prompt.  One small
     unobtrusive Lantern Slate card above the dashboard, shown only to a
     brand-new player once the loading intro + Mayor greeting have cleared.
     "Start tour" begins the EXISTING teach-by-doing flow (tourStarted +
     tutorialStep 0 → the step banners run); "No thanks"/✕ suppresses it and
     writes the same bt_tutorial='10' completion flag the finished tutorial
     sets, so it never reappears. */
  showTourPrompt && !showIntro && !showMayorGreeting && /*#__PURE__*/React.createElement("div", {
    onPointerDown: function onPointerDown(e) { e.stopPropagation(); },
    style: {
      position: 'fixed',
      left: '50%',
      bottom: 'calc(var(--dash-h) + 12px)',
      transform: 'translateX(-50%)',
      zIndex: 31,
      width: 'min(92vw, 320px)',
      pointerEvents: 'auto',
      fontFamily: 'Source Sans 3, sans-serif'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      background: 'rgba(13,22,27,0.92)',
      border: '1px solid rgba(229,237,233,0.20)',
      borderRadius: 12,
      boxShadow: '0 14px 30px rgba(4,7,9,.38)',
      color: '#F4F0E7',
      padding: '12px 14px'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    "aria-label": "Dismiss tour prompt",
    onClick: function onClick() {
      setShowTourPrompt(false);
      setTutorialStep(10);
      try {
        localStorage.setItem('bt_tutorial', '10');
      } catch (e) {}
    },
    style: {
      position: 'absolute',
      top: 0,
      right: 0,
      width: 44,
      height: 44,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'none',
      border: 'none',
      color: 'rgba(244,240,231,.6)',
      fontSize: 15,
      lineHeight: 1,
      cursor: 'pointer',
      padding: 0
    }
  }, "✕"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 700,
      lineHeight: 1.3,
      paddingRight: 30
    }
  }, "New here? Want a quick tour?"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      setShowTourPrompt(false);
      setTourStarted(true);
      setTutorialStep(0);
    },
    style: {
      flex: 1,
      minHeight: 44,
      background: '#D8AA58',
      color: '#172126',
      border: 'none',
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 800,
      letterSpacing: '.03em',
      cursor: 'pointer',
      fontFamily: 'Source Sans 3, sans-serif'
    }
  }, "Start tour"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      setShowTourPrompt(false);
      setTutorialStep(10);
      try {
        localStorage.setItem('bt_tutorial', '10');
      } catch (e) {}
    },
    style: {
      flex: 1,
      minHeight: 44,
      background: '#293B41',
      color: '#F4F0E7',
      border: '1px solid rgba(229,237,233,0.20)',
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: '.03em',
      cursor: 'pointer',
      fontFamily: 'Source Sans 3, sans-serif'
    }
  }, "No thanks")))), /*#__PURE__*/React.createElement("div", {
    className: "brotown-wrap",
    ref: wrapRef,
    style: {
      position: 'fixed',
      top: 0,
      left: 0,
      /* ═══ v2.3.1728: 100vw -> 100%, THE DESKTOP MODAL BLOCKER ═══
         A REGRESSION FROM v2.3.1715, live in production since it merged:
         every modal in the game was unreachable on desktop.  Bisected —
         tools/qa/mp/mp-questline.mjs passes 64/64 at a384c8f4 (v2.3.1714,
         the commit before the shell) and dies on its FIRST action after it.
         Not the judges' bug: that one was the interact radius, fixed in
         v2.3.1717.  This one shipped after they played, and would have
         blocked them far harder.

         v2.3.1715 shrank the play window to #root (25% wide) and relied on
         `contain: paint` to re-anchor the 59 position:fixed overlays without
         editing any of them.  Containment does re-anchor a fixed child's
         ORIGIN — measured, this wrap starts exactly at #root's left edge —
         but a VIEWPORT UNIT is immune to it by definition, so the wrap kept
         its full-window 1440px width while living inside a 380px shell.

         Everything centred inside it therefore centred on the middle of the
         WINDOW, ~600px right of the middle of the play area, and
         `contain: paint` clipped it out of sight.  `.bt-inspect` is
         `inset: 0; justify-content: center`, so that is every modal in the
         game: the quest dialogue's Accept/Turn In buttons, Inspect, trades,
         duels, every building interior.  Present in the DOM, visible to
         getComputedStyle, and unreachable by mouse — elementFromPoint at the
         Accept button's own centre returned <body>.

         `100%` resolves against the containing block, which IS #root when
         contained and the viewport otherwise — so the shell wins on desktop
         and phones are byte-identical.  HEIGHT deliberately stays 100dvh:
         the dynamic unit is what keeps the layout correct under the iOS
         Safari URL bar, and the vertical axis was never broken (#root is
         height:100% of the same viewport). */
      width: '100%',
      height: '100dvh',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    }
  }, /* v2.3.1227: the hanging "N online" pill under the player card is
     removed per Lantern Slate §10 -- presence is now the dot on the
     compact card's portrait; the count will move to a Friends badge. */
  null, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      overflow: 'hidden',
      minWidth: 0,
      minHeight: 0
    }
  }, /*#__PURE__*/React.createElement("canvas", {
    /* v2.3.772: epoch key -- bumping glEpoch swaps in a brand-new canvas
       element (and thus a brand-new WebGL context; a lost context can
       never be re-acquired on the old element). */
    key: 'cv' + glEpoch,
    ref: canvasRef,
    className: "brotown-canvas",
    style: {
      /* Pin the canvas to the upper 75% of the wrapper.  The lower 25vh
         is reserved for the BottomDashboard, which sits in its own fixed
         layer.  Camera centres the player so cropping the periphery just
         hides outer world tiles, not the avatar itself. */
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 'var(--dash-h)',
      cursor: stateRef.current._isDesktop ? 'crosshair' : 'default'
    },
    onTouchStart: function onTouchStart(e) {
      var t = e.changedTouches[0];
      canvasTouchRef.current = {
        id: t.identifier,
        x: t.clientX,
        y: t.clientY,
        t: Date.now()
      };
    },
    onTouchEnd: function onTouchEnd(e) {
      var ct = canvasTouchRef.current;
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === ct.id) {
          var _tdx = t.clientX - ct.x, _tdy = t.clientY - ct.y;
          var _tdist = Math.sqrt(_tdx * _tdx + _tdy * _tdy);
          var _tdur = Date.now() - ct.t;
          if (window.__broTapLog) {
            console.log('[tap-to-lock] touchEnd', {
              dist: _tdist.toFixed(1), durationMs: _tdur,
              treatedAsSwipe: _tdist >= 30 && _tdur < 300 && (_tdist / Math.max(_tdur, 1)) >= 0.8,
            });
          }
          handleCanvasSwipe(ct.x, ct.y, t.clientX, t.clientY, _tdur);
          /* Tap-to-lock-on monsters — handleCanvasSwipe early-returns
             for non-swipe taps; the canvas onClick is unreliable on
             multitouch (e.g. left finger on joystick + right finger
             tapping a monster), so route the lock-on check from here
             too.  Same monster hit-test as onClick below. */
          if (_tdist < 30 && _tdur < 300) {
            /* Mobile fires a synthesized click event after touchend.  Mark
               the timestamp so the canvas onClick handler can skip its
               tap-to-lock logic for ~500 ms — otherwise onClick re-runs
               the toggle on the same monster and instantly UNLOCKS what
               we just locked. */
            stateRef.current._touchHandledAt = Date.now();
            var _S = stateRef.current;
            var _rect = canvasCorner(e.currentTarget);   /* v2.3.6282 */
            var _cssX = t.clientX - _rect.left;
            var _cssY = t.clientY - _rect.top;
            var _cx = _S.camera.x, _cy = _S.camera.y;
            /* v2.3.1111: this MOBILE tap path never got the v2.3.1090
               world-scale fix that onClick below has -- it compared raw
               world px to CSS px, so with WORLD_ZOOM 1.25 every tap was
               ~25% radially off (only monsters near the camera origin
               could be tapped).  Apply the same published renderer scale. */
            var _tapSX = _S._worldScaleX || 1.0;
            var _tapSY = _S._worldScaleY || 1.0;
            var _closest = null;
            if (_S.monsters) {
              var _closestDist = 40;
              _S.monsters.forEach(function (m) {
                if (!m.alive) return;
                /* v2.3.1111: shared body-centre table (was missing the
                   tall variants -- tapping a mummy torso tested its feet). */
                var _mTapY = DATA.monsterBodyY(m);
                var _msx = (m.x - _cx) * _tapSX, _msy = (_mTapY - _cy) * _tapSY;
                var _d = Math.sqrt(Math.pow(_cssX - _msx, 2) + Math.pow(_cssY - _msy, 2)) / DATA.bossSizeK(m);   /* v2.3.3556: a huge boss is as easy to tap */
                if (_d < _closestDist) { _closestDist = _d; _closest = m; }
              });
              if (_closest) {
                /* ═══ v2.3.2251: THE TAP IS THE ONLY DELIBERATE PICK ═══
                   Owner: "Only way to pick target and lock it on is to tap on
                   the monster."  `src: 'tap'` is what makes this lock immune
                   to the automatic nearest-enemy rule -- it survives at any
                   distance (a bow snipe at 675px) until the monster dies or
                   you tap it again.  Tapping the SAME monster releases it to
                   the automatic rule rather than leaving you with no target;
                   with acquisition automatic, `null` here means "resume", not
                   "nothing", and the next frame re-points at the nearest. */
                if (!tapLockOn()) {
                  /* v2.3.4395: manual combat keeps no chosen lock; v2.3.5018: nor the held combat */
                } else if (_S.lockedTarget && _S.lockedTarget.ref === _closest) {
                  _S.lockedTarget = null;
                } else {
                  _S.lockedTarget = { type: 'monster', id: _closest.id, ref: _closest, src: 'tap' };
                }
              }
            }
            /* ═══ v2.3.2270: TAPPING THE RESOURCE STARTS IT AGAIN ═══
               Owner: "allow tapping on the resource to bring up the extraction
               menu (assuming you're close enough)."

               This is a deliberate REVERSAL of v2.3.2245, which deleted the
               tap because the owner had asked for the opposite then ("No
               resource extraction button in the middle of the screen or
               needing to tap on the resource").  What he objected to was the
               mid-screen shell and having tap be the ONLY way in -- and that
               is not what comes back: the contextual button still offers what
               is in reach, and this is a second way to reach it, which is what
               "allow" means.  The v2.3.1448 tap LATCH (_tapNode, the held
               node, the per-frame re-anchoring) stays deleted; a tap starts
               the extraction directly, the same call the button makes.

               MONSTERS KEEP PRIORITY, which the v2.3.1448 note above already
               said and which is the same rule as the button's new one: this
               runs only when nothing was found under the finger, so a goblin
               in front of a tree is still the thing you meant to tap.

               THE HIT TEST IS THE SPRITE, NOT THE ANCHOR.  A tree's anchor is
               its base and its art is 100-260px of canopy above that, so a
               radius around the anchor would refuse taps on most of what the
               player can see -- the "resources showing that have no menu to
               interact with it" complaint the proximity scan above was widened
               for. nodeWorldBox is the same box nodeReachDist measures from,
               so what you can tap and what you can reach are one shape. */
            if (!_closest && _S.player) {
              /* v2.3.2274: the shared helper, not a fourth copy.  This handler
                 is the DESKTOP door (and the strip of canvas exposed below the
                 touch zones when a sheet is open); the phone's tap arrives as
                 a synthetic click in onClick, which now calls the same thing. */
              if (!_tapHarvestAtCss(_cssX, _cssY) && !_tapFarmBedAtCss(_cssX, _cssY)) {   /* v2.3.3136: + a bed of your farm */
                /* ═══ v2.3.2305: ...AND THE NPC DOOR, WHICH WAS MISSING ═══
                   This handler stamps _touchHandledAt, which makes the canvas
                   onClick skip its own tap logic for ~600ms -- so on every
                   route that lands here, the NPC branch in onClick was DEAD
                   CODE and a tap on a character did nothing at all. That is
                   the largest remaining part of the owner's "tapping on a
                   character to talk is difficult": not a small target, a
                   swallowed tap.
                   Ordered after monsters and resources, matching the rule the
                   two notes above already state: whatever is under the finger
                   wins, and a character is the last thing checked because he
                   is the least likely to be in front of something else. */
                tapNpcAtCss(_cssX, _cssY);
              }
            }
          }
          ct.id = null;
          break;
        }
      }
    },
    onMouseMove: function onMouseMove(e) {
      if (!stateRef.current._isDesktop) return;
      var S = stateRef.current;
      var rect = canvasCorner(e.currentTarget);   /* v2.3.6282 */
      var screenX = e.clientX - rect.left;
      var screenY = e.clientY - rect.top;
      /* Convert screen coords to world coords using camera */
      /* ═══ v2.3.1756: THE MOUSE AIMS WHERE THE MOUSE IS ═══
         The forward transform the renderer actually uses is
         screen = (world - camera) * S._worldScaleX/Y, and the scale is
         1/WORLD_ZOOM = 0.8 on every screen (constants.js, fixed value).
         Inverting it as a bare translation is not a 25% error that cancels
         out of an angle — it leaves an ADDITIVE term:
             worldX_wrong - player.x = dxScreen - (player.x - camera.x)*(1 - k)
         so the aim vector is displaced by however far the player sits from
         the camera's top-left, and the further into the map you walk the
         worse it points.  Measured 42 degrees off in the duel harness, which
         is a swing aimed at nothing.
         v2.3.1090 fixed exactly this for tap-to-lock (see SCALE_X below) and
         for the touch tap path; this handler was missed, so mouse aim, mouse
         FACING and every attack seeded from _mouseAimAngle have been
         pointing wrong on desktop ever since. */
      var _msX = S._worldScaleX || 1.0;
      var _msY = S._worldScaleY || 1.0;
      var worldX = screenX / _msX + S.camera.x;
      var worldY = screenY / _msY + S.camera.y;
      /* Aim angle from player to mouse world position. Only push the
         aim into S._aimAngle while the player is actively attacking or
         aiming — otherwise mouse hover would override the body's
         facing direction every frame, causing the weapon to drift off
         the hand while walking (mobile sets _aimAngle only during
         right-joystick / attack events, so the weapon stays locked to
         facing during free movement; this mirrors that behavior). The
         click handlers below still seed _aimAngle from _mouseAimAngle
         at attack-start, so attacks still aim where the cursor is. */
      S._mouseAimAngle = Math.atan2(worldY - S.player.y, worldX - S.player.x);
      S._mouseScreen = { x: screenX, y: screenY };   /* v2.3.3847: where the pointer is, for the toggled guard's live aim (deskPointerAngle) */
      if (S.autoAttack || S._aiming) { S._aimAngle = S._mouseAimAngle; S._aimSrc = 'mouse'; }  /* v2.3.2261 */
      S._mouseWorldX = worldX;
      S._mouseWorldY = worldY;
      /* Update facing based on mouse aim */
      var ang = S._mouseAimAngle;
      if (Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang))) S._facing = Math.cos(ang) > 0 ? 'right' : 'left';else S._facing = Math.sin(ang) > 0 ? 'down' : 'up';
    },
    onMouseDown: function onMouseDown(e) {
      if (!stateRef.current._isDesktop) return;
      /* v2.3.3407: a press during a harvest is the harvest's -- its gesture
         once the window is open (ExtractionSwipeLayer, which cancels the
         pointerdown so this mousedown never comes), nothing in the wind-up --
         and never arms the attack: a swing is refused mid-harvest anyway
         (playerActions) and the loop drops a held attack each frame, but the
         press still set the attack's state and the aim for nothing */
      if (stateRef.current._extraction) return;
      /* v2.3.3470: ...nor while you work a bed of your farm: kneeling, a
         press is the farm's (its click goes to the bed) */
      if (stateRef.current._farmWork) return;
      /* v2.3.3711: the right button held is the shield (_deskRightPress; its
         release is desktopControls.js's onMouseUp) -- or, with no shield on
         your arm, the special the right click always was */
      if (e.button === 2) {
        var _rk = _deskRightPress(stateRef.current);
        if (typeof window !== 'undefined' && window.__btProbe) window.__btDeskPress = { kind: _rk || 'none', button: 2, ts: Date.now() };
        return;
      }
      if (e.button === 0) {
        /* Left click — attack toward mouse */
        var S = stateRef.current;
        S._deskPressLock = null;   /* v2.3.3694: this press's lock, for its own click (below) */
        S._deskPressBash = false;   /* v2.3.3711: this press's bash, for its own click */
        /* v2.3.3711: with the shield up the click is the shield bash
           (_deskBashPress), whatever is under the pointer -- you cannot talk,
           harvest or dig with your guard raised, as E said (v2.3.1733) */
        if (S._shieldUp && _deskBashPress(S)) {
          if (typeof window !== 'undefined' && window.__btProbe) window.__btDeskPress = { kind: 'bash', ts: Date.now() };
          return;
        }
        /* v2.3.3470: ...unless it is on something the click will use -- a
           townsperson, a resource, a bed (_deskPressTarget): no aim, no
           swing, no arrow, no sound; the click that follows does its job */
        var _pr = canvasCorner(e.currentTarget);   /* v2.3.6282 */
        var _pk = _deskPressTarget(e.clientX - _pr.left, e.clientY - _pr.top);
        if (typeof window !== 'undefined' && window.__btProbe) window.__btDeskPress = { kind: _pk || 'attack', ts: Date.now() };
        if (_pk) return;
        if (S._mouseAimAngle != null) S._aimAngle = S._mouseAimAngle;
        S.autoAttack = true;
        setAutoAttack(true);
        S._aiming = true;
        /* ═══ v2.3.4395: MANUAL COMBAT ON A COMPUTER (`?manual=1`) ═══
           Each CLICK is one attack, at the cursor (the owner: "Yes for
           computer controls"): a sword's stroke (a lunge or a swing if it is
           ready), a bow's one shot.  Holding the button down attacks once.
           A STAFF is left as it was (it fires while the button is held:
           the lines below).  No lock is taken. */
        /* v2.3.4803: a staff with its feel: the button held gathers (the cursor aims), its release blasts */
        if (staffGatherStart(S, Date.now(), null, null, 'desk')) return;   /* v2.3.4799: the button's own (its release is heard on the window too: staffFeel.js) */
        if (mcSwipes(S)) {
          if (mcShoots(S)) {
            if (S._mouseAimAngle != null) { S._aimAngle = S._mouseAimAngle; S._lastAimAngle = S._mouseAimAngle; }
            /* v2.3.4802: a DRAWN bow (game/bowFeel.js): the button held draws, its release (heard on
               the window) looses at the cursor; off, the click shoots as before */
            if (!bowFeelDeskDown(S, Date.now())) mcAskShot(S, Date.now());
          } else mcMeleeSwipe();
          return;
        }
        /* ═══ v2.3.3694: A SWORD'S PRESS LUNGES ON A COMPUTER TOO ═══
           The owner, on the desktop version: "The melee needs the "zoom to
           attack monster" behavior that exists on phones when you get close
           enough."  A phone's attack press (handleRBtnPress) makes the game's
           own lock a deliberate one and asks maybeSwordDash, which dashes to
           it and strikes on arrival in place of the swing; this click only
           swung.  It asks the same now, after _deskPressTarget (a click on a
           townsperson, a resource or a bed is still theirs):
           - a monster under the cursor is the one the click means, so it is
             locked as a tap there and then (the click below would have);
           - else the game's own lock (the nearest within the sword's ring) is
             promoted, the phone's rule;
           - the lunge's own rules are unchanged: the sword only, the shield
             down, off its 2.5 s cooldown, a living target within its reach.
           The press's lock is noted (`_deskPressLock`) so the click that ends
           this press does not undo it: a click on the locked monster toggled
           it off, and on empty ground let it go. */
        if (_deskLungePress(S, e.clientX - _pr.left, e.clientY - _pr.top)) return;
        doSwing();
      }
    },
    onMouseUp: function onMouseUp(e) {
      if (!stateRef.current._isDesktop) return;
      if (e.button === 0) {
        staffGatherEnd(stateRef.current, Date.now(), stateRef.current._mouseAimAngle, 'desk');   /* v2.3.4803: a staff's blast, at the cursor (v2.3.4799: a release elsewhere, the window's: staffGatherDeskUp) */
        stateRef.current.autoAttack = false;
        setAutoAttack(false);
        stateRef.current._aiming = false;
      }
    },
    onContextMenu: function onContextMenu(e) {
      /* v2.3.3711: the browser's menu never opens over the world.  The right
         click's special moved to its PRESS (onMouseDown, _deskRightPress):
         the button held is the shield now, and this event comes on the press
         on a Mac and Linux but on the RELEASE on Windows -- where a held
         guard's let-go would have fired a special.  desktopControls.js
         refuses the menu over the rest of the page. */
      e.preventDefault();
    },
    /* ═══ v2.3.3711: A DOUBLE CLICK ON A MONSTER LOCKS ON TO IT ═══
       The owner's "double clicking".  A single click on a monster toggles its
       lock (onClick: a second click on the locked one lets it go), so two
       quick clicks with a bow or staff locked and then let go: the one gesture
       a player tries for "THAT one" undid itself.  A double click now always
       ends locked on the monster under the pointer (its second click keeps the
       lock: onClick's e.detail), as a deliberate pick (`src: 'tap'`, which a
       bow and a staff need to keep it, v2.3.2258); with the sword it asks for
       the opening lunge, as a phone's press on a locked monster does
       (maybeSwordDash, v2.3.3694's desk-lunge path: the sword, the shield
       down, off its cooldown, a living target in reach) -- the first click's
       press has usually lunged already, and then this one swings.  Nothing on
       empty ground, nor with the shield up (that is two bashes). */
    onDoubleClick: function onDoubleClick(e) {
      var S = stateRef.current;
      if (!S._isDesktop || S._extraction || S._farmWork || S._shieldUp) return;
      if (e.button !== 0) return;
      var rect = canvasCorner(e.currentTarget);   /* v2.3.6282 */
      var m = monsterAtCss(e.clientX - rect.left, e.clientY - rect.top);
      if (!m) return;
      if (!tapLockOn()) return;   /* v2.3.4395: manual combat keeps no chosen lock, and a double click is two presses; v2.3.5018: nor the held combat */
      S.lockedTarget = { type: 'monster', id: m.id, ref: m, src: 'tap' };
      var dashed = false;
      try { dashed = maybeSwordDash(S) === true; } catch (_e) { dashed = false; }
      if (typeof window !== 'undefined' && window.__btProbe) window.__btDeskDbl = { id: String(m.id), dashed: dashed, ts: Date.now() };
    },
    /* ═══ v2.3.3711: THE MOUSE WHEEL STEPS THROUGH YOUR WEAPONS ═══
       Down the next, up the one before (game/deskCombos.js wheelStep: a
       notch, or a small flick of a trackpad, one weapon), the swap Tab and the
       swap button make (_desktopCycleWeapon), only weapons you carry.  Over
       the world only: a window or a page scrolls under the wheel as before,
       and with a window up over the world it swaps nothing.  Ctrl with the
       wheel (and a trackpad's pinch) is the browser's zoom, left to it. */
    onWheel: function onWheel(e) {
      var S = stateRef.current;
      if (!S._isDesktop || e.ctrlKey || e.metaKey || !S.rpg) return;
      var step = wheelStep(S._wheelMem || (S._wheelMem = { acc: 0 }), e.deltaY, e.deltaMode, Date.now());
      if (!step) return;
      if (typeof document !== 'undefined' && document.querySelector('.bt-inspect, .bt-npcdlg-scrim')) return;
      _desktopCycleWeapon(step < 0 ? -1 : 1);
    },
    onClick: function onClick(e) {
      /* Mobile dispatches a synthesized click event ~50-300 ms after
         touchend.  onTouchEnd already ran the tap-to-lock toggle and
         set _touchHandledAt — re-running it here would lock then
         instantly unlock the same monster.  Desktop never sets that
         flag (only the touch path does), so this gate doesn't affect
         mouse clicks. */
      if (stateRef.current._touchHandledAt && Date.now() - stateRef.current._touchHandledAt < 600) {
        return;
      }
      var rect = canvasCorner(e.currentTarget);   /* v2.3.6282 */
      /* CSS-pixel tap coords. Compare against monster screen positions in
         the same CSS-pixel space — the renderer applies scaleY 0.8 (world
         Y is compressed by 20% in render, see pixiRenderer + BroTown's
         W/H = canvas.width/dpr / canvas.height/dpr*1.25), so we forward-
         transform monster world coords to CSS pixels rather than reverse-
         transforming the tap. Hit radius is in CSS pixels. */
      var cssX = e.clientX - rect.left;
      var cssY = e.clientY - rect.top;
      var S = stateRef.current;
      /* v2.3.3694: the click that ends a sword's press on a computer is that
         press's (onMouseDown, _deskLungePress): it took a monster's lock, or
         lunged at the one the game had, so this click neither toggles that
         lock off nor lets it go as a click on empty ground.  A phone never
         sets it (its press is the disc's). */
      var _dpl = S._deskPressLock;
      S._deskPressLock = null;
      if (_dpl && S.lockedTarget && S.lockedTarget.ref === _dpl) return;
      /* v2.3.3711: the click that ends a shield bash's press is the bash's
         (onMouseDown, _deskBashPress): no lock taken, none let go */
      if (S._deskPressBash) { S._deskPressBash = false; return; }
      var cx = S.camera.x,
        cy = S.camera.y;
      /* Both render paths use uniform scaling (Canvas 2D: setTransform
         dpr; PixiJS: worldContainer.scale 1.0 because BroTown passes
         viewW=cssW so cssW/viewW=1.0).  World coords map 1:1 to CSS
         pixels after camera offset. */
      /* v2.3.1090: world->CSS scale follows the renderer's actual world scale
         (1/WORLD_ZOOM, e.g. 0.8 when zoomed out), published each frame by
         pixiRenderer. Hardcoding 1.0 here made taps miss once the world was
         zoomed out. Falls back to 1.0 before the first render. */
      var SCALE_X = S._worldScaleX || 1.0;
      var SCALE_Y = S._worldScaleY || 1.0;
      /* TEMP DIAGNOSTIC — remove once tap-to-lock is confirmed working. */
      if (window.__broTapLog) {
        var monstersAlive = (S.monsters || []).filter(function (m) { return m.alive; });
        console.log('[tap-to-lock] click fired', {
          cssX: cssX.toFixed(1), cssY: cssY.toFixed(1),
          camera: { x: cx.toFixed(1), y: cy.toFixed(1) },
          aliveMonsters: monstersAlive.length,
          nearest: monstersAlive.map(function (m) {
            var sx = (m.x - cx) * SCALE_X;
            var sy = (m.y - cy) * SCALE_Y;
            var d = Math.sqrt(Math.pow(cssX - sx, 2) + Math.pow(cssY - sy, 2));
            return { id: m.id, screenX: sx.toFixed(1), screenY: sy.toFixed(1), d: d.toFixed(1) };
          }).sort(function (a, b) { return Number(a.d) - Number(b.d); }).slice(0, 3),
        });
      }
      /* Check monsters for lock-on. Hit radius is in CSS pixels — monster
         bodies are 12-28 px wide (size 6-14, no vertical compression in
         Canvas 2D path), under iOS's 44 px tap-target minimum. 40 px is
         forgiving without making empty-space taps accidentally lock on. */
      if (S.monsters) {
        /* v2.3.3470: the scan is monsterAtCss, shared with the press's own
           question (_deskPressTarget) so the two cannot disagree */
        var closest = monsterAtCss(cssX, cssY);
        /* v2.3.4395: manual combat keeps no chosen lock -- a tap or a click on
           a monster is a tap like any other (the sword's swing, if ready) */
        if (closest && tapLockOn()) {   /* v2.3.5018: only the old combat locks on a tap */
          /* Toggle lock: tap same = unlock, tap new = lock */
          if (S.lockedTarget && S.lockedTarget.ref === closest) {
            /* v2.3.3711: ...but the SECOND click of a double click is the
               double click's, which locks (onDoubleClick): two quick clicks
               on a monster end locked on it, never let go */
            if (e.detail >= 2) return;
            S.lockedTarget = null;
          } else {
            /* ═══ v2.3.2258: THIS IS THE TAP, SO IT HAS TO SAY SO ═══
               `src` arrived in v2.3.2251 to separate a deliberate pick from the
               automatic one, and every writer was updated except this one --
               which is THE tap-a-monster path, the thing the field exists to
               describe ("tap new = lock", right above).  Left untagged it read
               as an 'auto' lock, so targeting's nearest rule was free to
               re-point it on the very next frame: tapping a distant monster
               with a slime at your feet silently snapped back to the slime.
               It matters twice as much now.  The owner's new rule is "For magic
               and ranged ... You must tap on the monster for auto-targeting
               behavior to take effect", and updateTargeting enforces it by
               CLEARING any non-tap lock while a bow or staff is out -- so
               without this line the one gesture that is supposed to work for a
               ranged weapon would be the one that cannot. */
            S.lockedTarget = {
              type: 'monster',
              id: closest.id,
              ref: closest,
              src: 'tap'
            };
          }
          return;
        }
      }
      /* Check NPCs — tap opens quest dialog if available, otherwise lock-on */
      /* ═══ v2.3.2305: ONE SCAN, SHARED ═══
         This loop used to carry its own copy of the hit test and its own
         action list. It is now the same tapNpcAtCss the joystick releases and
         the attack-suppression test use, so the four entry points cannot
         disagree about who was tapped or what happens next.
         THE LOCK-ON FALLBACK IS GONE, and that is a fix rather than a tidy-up:
         an NPC lock short-circuits updateTargeting entirely (it returns early
         for any non-monster lock), so tapping a character with no quest
         silently disabled automatic monster acquisition until you re-tapped
         him, tapped something else, or changed zone. With every NPC now
         answering a tap, nothing needs to write that lock. */
      if (tapNpcAtCss(cssX, cssY)) return;
      /* Check other players for lock-on OR inspect */
      /* v2.3.3837: the player is otherPlayerAtCss's pick -- the NEAREST within
         reach of the body and head, not the first in S.others order: with the
         reach up from 25 px to 44, two bros a step apart are both in reach,
         and the press's question (_deskPressTarget) and this click must name
         the same one */
      var _pickedPeer = otherPlayerAtCss(cssX, cssY);
      for (var _i43 = 0, _Object$entries7 = Object.entries(S.others); _i43 < _Object$entries7.length; _i43++) {
        var _Object$entries7$_i = _slicedToArray(_Object$entries7[_i43], 2),
          id = _Object$entries7$_i[0],
          o = _Object$entries7$_i[1];
        if (o && _pickedPeer !== null && id === _pickedPeer) {
          /* ═══ v2.3.1742: NEVER COMBAT-LOCK A PARTY MEMBER ═══
             Owner: "it auto targeted my teammate".  A tap within 25px of
             another player combat-locks them, and in a lawless zone (which
             is every wilderness zone) that lock is what turns your swings
             into real PvP damage.  Fighting shoulder to shoulder with a
             teammate puts them under your thumb constantly, so this reads as
             the game targeting them by itself.
             The tap still INSPECTS them — that is useful and harmless — it
             just no longer aims a weapon.  Belt and braces with the server,
             which since v2.3.1742 refuses party-member damage outright:
             this stops it being aimed, that stops it landing. */
          var _isPartyMate = false;
          try {
            var _pm = S._party && S._party.members;
            if (_pm && _pm.length) {
              for (var _pmI = 0; _pmI < _pm.length; _pmI++) {
                if (_pm[_pmI] && String(_pm[_pmI].id) === String(id)) { _isPartyMate = true; break; }
              }
            }
          } catch (e) { _isPartyMate = false; }
          if (_isPartyMate) {
            if (S.lockedTarget && S.lockedTarget.id === id) S.lockedTarget = null;
            try { BT_AUDIO.uiClickNow(); } catch (_ce) { /* sound only */ }   /* v2.3.3434: a menu opened by a tap on them -- the menu click (the owner's rule for every menu; a tap on the world reaches no <button>, uiSfxDelegate.js) */
            setInspectPlayer({
              id: id, name: o.name, color: o.color, avatar: o.avatar, bro: o.bro, brn: o.brn,
              x: o.x, y: o.y, rpgLv: o.rpgLv, rpgData: o.rpgData, pet: o.pet,
              rep: o.rep, clanTag: o.allyTag || o.clanTag /* v2.3.3321: an alliance's or former clan's tag first */, clanColor1: o.clanColor1
            });
            return;
          }
          /* ═══ v2.3.3265: ...OR ONE OF YOUR SPARRING CLONES ═══
             The test panel's clones (game/spar.js): a tap aims at once, as at
             a duel's opponent, with no card -- mid-fight it would cover the
             screen.  Tapping it again keeps the lock (a click IS the attack on
             a computer); empty ground lets go, as for any lock. */
          if (sparCanAttack(S, id)) {
            if (!(S.lockedTarget && S.lockedTarget.id === id)) sparAim(S, id);
            return;
          }
          /* ═══ v2.3.1917: YOU CAN ONLY AIM AT A DUEL OPPONENT ═══
             Owner: "Also remove the option to kill other players for now."
             The server is where that is actually enforced (GameRoom.OPEN_PVP
             -> _pvpAllowed), but a lock-on that can never land a hit is worse
             than no lock-on: the reticle says "attacking this" and every
             swing silently does nothing.  So the tap stops aiming unless
             there is a live duel with this player, exactly as the v2.3.1745
             party-mate case above already does — inspect, don't target. */
          var _isDuelOpponent = false;
          try {
            var _ad = S._inDuel || S._activeDuel;
            if (_ad) {
              var _oppId = _ad.opponent || _ad.partnerId;
              _isDuelOpponent = String(_oppId) === String(id);
            }
          } catch (e) { _isDuelOpponent = false; }
          /* ═══ v2.3.3058: ...OR SOMEONE YOU MAY FIGHT IN NO MAN'S LAND ═══
             The worker's rule from your side (src/game/noMansLand.js
             nmlCanAttack): the tap AIMS -- your swings and shots at them
             become player_attack, which the worker judges -- and opens no
             card, which mid-fight would cover the screen.  A second tap lets
             go, as for anyone. */
          var _nmlFoe = false;
          try { _nmlFoe = !_isDuelOpponent && nmlCanAttack(S, id); } catch (e) { _nmlFoe = false; }
          /* ═══ v2.3.3770: ...OR ONE WHO BEAT YOU ═══  Locked out from them
             (nomansland.js _nmlLockSet): the tap opens the window that says
             why, with its "Ask for a rematch" (game/nmlAsk.js) -- never an
             aim, which the worker would refuse. */
          var _nmlLockedTap = false;
          try { _nmlLockedTap = !_nmlFoe && !_isDuelOpponent && nmlAskOn(S) && nmlLockedOut(S, id) > 0 && nmlCanAttack(S, id, true); } catch (e) { _nmlLockedTap = false; }
          if (_nmlLockedTap) {
            try { nmlAsk(S, id, 'tap'); } catch (e) { /* the worker refuses an attack anyway */ }
            return;
          }
          if (_nmlFoe) {
            /* nml: the lock is No man's land's, so noteNoMansLand lets it go
               the moment the rule stops allowing the fight.  Tapping them
               AGAIN keeps it: on a computer the attack IS a click, and a click
               on the one you fight toggling the lock off made every other
               swing a plain one (mp-nomansland).  Tap empty ground to let go,
               as for any lock. */
            if (!(S.lockedTarget && S.lockedTarget.id === id)) {
              /* ═══ v2.3.3253: ...BUT THE TAP ASKS FIRST ═══
                 Owner: "I want attacking other players to be intentional ...
                 Tapping on the player while they're in the no man's land can
                 still have the party and attack (with red skull) options
                 there."  A tap within 25 px of a player aimed at them at once,
                 so a tap meant for the monster beside them started a fight,
                 and the first hit a red skull.  It now raises the small
                 window (ui/mobile/NmlAskCard.jsx): Attack aims exactly as
                 this tap did (nmlAim: the `nml` lock and "TARGET"), Party
                 invites, Ignore lets it go.
                 ?nmlask=0, or a worker without No man's land, aims as before.
                 v2.3.3268: and a player you already chose to attack, while the
                 fight with them lasts (sparTargets.js isLiveFoe): the choice
                 was made, so the tap aims at once -- a window in the middle
                 of that fight would cost it.
                 ═══ v2.3.3528: THE ONE WHO ATTACKED YOU IS ASKED ABOUT TOO ═══
                 The owner: "keep the behavior of needing to confirm the
                 "attack" button that pops up in the window first before any
                 damage is registered to either player in the wilderness".
                 A tap on the player who gave you your white skull aimed at
                 once, with no window (v2.3.3253's "hitting back is one tap"),
                 so the one being attacked fought back without ever choosing.
                 It asks now, as for anyone -- the window saying "Hit back",
                 with the white skull, as hitting them back gives you no red
                 one (game/nmlAsk.js) -- and its Attack chooses them. */
              var _nmlAsked = false;
              try { _nmlAsked = nmlAskOn(S) && !isLiveFoe(S, id) && nmlAsk(S, id, 'tap'); } catch (e) { _nmlAsked = false; }
              if (!_nmlAsked) nmlAim(S, id);
            }
            return;
          }
          if (S.lockedTarget && S.lockedTarget.id === id) {
            S.lockedTarget = null;
          } else if (!_isDuelOpponent) {
            if (S.lockedTarget && S.lockedTarget.id === id) S.lockedTarget = null;
            try { BT_AUDIO.uiClickNow(); } catch (_ce) { /* sound only */ }   /* v2.3.3434: the menu click, as above */
            setInspectPlayer({
              id: id, name: o.name, color: o.color, avatar: o.avatar, bro: o.bro, brn: o.brn,
              x: o.x, y: o.y, rpgLv: o.rpgLv, rpgData: o.rpgData, pet: o.pet,
              rep: o.rep, clanTag: o.allyTag || o.clanTag /* v2.3.3321: an alliance's or former clan's tag first */, clanColor1: o.clanColor1
            });
            return;
          } else {
            /* ═══ v2.3.3399: YOUR DUEL OPPONENT IS AIMED AT, NOT INSPECTED ═══
               This branch also opened their player card, over the middle of
               the fight -- what duelLock.js says it never does ("tapping a
               player opens their inspect card UNLESS they are your duel
               opponent, in which case it locks on instead"), and what No
               man's land's and the sparring clones' taps above refuse to do
               for the same reason.  On a computer a click is the attack, so
               every second click on them opened it, and the card took every
               press after it (found by mp-duelfeel, the sweep of 2026-10-17).
               The lock alone; tapping them again still lets go, as before. */
            S.lockedTarget = {
              type: 'player',
              id: id,
              ref: o
            };
          }
          return;
        }
      }
      /* ═══ v2.3.2274: AND HERE IS WHERE A PHONE'S TAP ACTUALLY ARRIVES ═══
         v2.3.1448's note below has described a branch that was not here since
         v2.3.2245, and v2.3.2270 put the tap back on the canvas's onTouchEnd
         instead -- a handler a finger cannot reach, because the two touch
         zones cover the canvas and stopPropagation.  What a phone produces is
         the zones' synthetic click forward (v2.3.816), which lands right here.
         AFTER the monster / NPC / other-player checks, which is what keeps
         "monsters beat resources" true, and BEFORE the unlock, so a tap that
         starts a harvest does not also throw your target away.
         Desktop reaches this too (the zones are bt-desktop-hide), which adds
         click-to-harvest there alongside the E key -- welcome, and the reach
         and tool gates are the same ones the button uses. */
      if (_tapHarvestAtCss(cssX, cssY)) return;
      /* v2.3.3136: ...or a bed of your farm -- before the count below, so a
         tap on a bed never also jumps */
      if (_tapFarmBedAtCss(cssX, cssY)) return;
      /* v2.3.3105: counted, so the right stick's release knows its forwarded
         tap reached here and nothing above took it -- a jump's cue (rE) */
      S._tapEmptySeq = (S._tapEmptySeq || 0) + 1;
      /* Tap on empty space = unlock */
      S.lockedTarget = null;
    }
  }), achievementMsg && Date.now() - achievementMsg.ts < 3000 && /*#__PURE__*/React.createElement("div", Object.assign({}, tapDismiss(function () { setAchievementMsg(null); }), {
    /* ═══ v2.3.2284: IT WAS ALREADY EATING THE TAP ═══
       This toast and the collect one below set no pointerEvents and carried no
       handler, and they are siblings of the world tap layer inside a container
       that sets no pointer-events either -- so they inherited 'auto' and
       swallowed every tap that landed on them, doing nothing with it. Sitting
       at 20% and 30% height, dead centre of the play area, on a toast that
       fires on every pickup. So this is not "add a convenience", it is "the
       blocker that was already there now does the obvious thing". */
    style: {
      position: 'absolute',
      top: '20%',
      left: '50%',
      transform: 'translate(-50%,-50%)',
      zIndex: 22,
      cursor: TAP_DISMISS_STYLE.cursor,
      touchAction: TAP_DISMISS_STYLE.touchAction,
      padding: '12px 24px',
      borderRadius: 14,
      background: 'rgba(216,168,95,.9)',      border: '2px solid rgba(255,255,255,.3)',
      textAlign: 'center',
      animation: 'scoreReveal .4s cubic-bezier(.22,1,.36,1)',
      boxShadow: '0 4px 20px rgba(216,168,95,.5)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 32
    }
  }, achievementMsg.icon), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      color: 'rgba(255,255,255,.6)',
      letterSpacing: '.1em',
      textTransform: 'uppercase',
      marginTop: 2
    }
  }, "Achievement Unlocked"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 800,
      color: '#fff',
      marginTop: 2
    }
  }, achievementMsg.name)), collectMsg && Date.now() - collectMsg.ts < 2000 && /*#__PURE__*/React.createElement("div", Object.assign({}, tapDismiss(function () { setCollectMsg(null); }), {
    /* v2.3.2284: see the achievement toast above -- same defect, and this is
       the one a player meets constantly, because it fires on every harvest and
       every loot pickup. */
    style: {
      position: 'absolute',
      top: '30%',
      left: '50%',
      transform: 'translate(-50%,-50%)',
      zIndex: 20,
      cursor: TAP_DISMISS_STYLE.cursor,
      touchAction: TAP_DISMISS_STYLE.touchAction,
      padding: '10px 20px',
      borderRadius: 12,
      background: 'rgba(17,25,29,.94)' /* v2.3.1233: spec world-overlay ink; blur removed */,      border: '1.5px solid rgba(216,169,77,.4)',
      textAlign: 'center',
      animation: 'scoreReveal .35s cubic-bezier(.22,1,.36,1)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 28
    }
  }, collectMsg.emoji), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 800,
      color: '#D8A94D',
      marginTop: 4
    }
  }, collectMsg.text)), React.createElement(ActiveWarBanner, { stateRef: stateRef }), React.createElement(EndedWarBanner, { stateRef: stateRef }), /*#__PURE__*/React.createElement(StoreToast, null) /* v2.3.2476 */, /*#__PURE__*/React.createElement(WorldMapOverlay, { stateRef: stateRef }) /* v2.3.2966: the Wheel's world map, opened from its minimap */, menus3Active() && /*#__PURE__*/React.createElement(Menus3Host, { rpgState: rpgState, stateRef: stateRef }) /* v2.3.6860: the new menus' panel (card MN step 1); v2.3.6861: the Bag reads the record (step 4) */, null /* v2.3.1333: bt-exit-fab retired — logout lives in the ZoneHeader rail chip (GameApp), now with confirmation */, showGuildPanel && rpgState && /*#__PURE__*/React.createElement(GuildPanel, { rpgState: rpgState, guildSkill: guildSkill, setGuildSkill: setGuildSkill, setRpgState: setRpgState, setShowGuildPanel: setShowGuildPanel, stateRef: stateRef }), showFeedback && /*#__PURE__*/React.createElement(FeedbackPanel, { stateRef: stateRef, feedbackTab: feedbackTab, setFeedbackTab: setFeedbackTab, feedbackCategory: feedbackCategory, setFeedbackCategory: setFeedbackCategory, feedbackTopic: feedbackTopic, setFeedbackTopic: setFeedbackTopic, feedbackText: feedbackText, setFeedbackText: setFeedbackText, feedbackSort: feedbackSort, setFeedbackSort: setFeedbackSort, feedbackTickets: feedbackTickets, setFeedbackTickets: setFeedbackTickets, feedbackSubmitCategory: feedbackSubmitCategory, setFeedbackSubmitCategory: setFeedbackSubmitCategory, feedbackSubmitTopic: feedbackSubmitTopic, setFeedbackSubmitTopic: setFeedbackSubmitTopic, setShowFeedback: setShowFeedback }), showLeaderboard && /*#__PURE__*/React.createElement(LeaderboardPanel, { stateRef: stateRef, leaderboardTab: leaderboardTab, setLeaderboardTab: setLeaderboardTab, setRpgState: setRpgState, setShowLeaderboard: setShowLeaderboard }), showEncyclopedia && /*#__PURE__*/React.createElement(EncyclopediaPanel, { encyclopediaTab: encyclopediaTab, setEncyclopediaTab: setEncyclopediaTab, setShowEncyclopedia: setShowEncyclopedia }), showPetHouse && rpgState && /*#__PURE__*/React.createElement(PetHousePanel, { rpgState: rpgState, stateRef: stateRef, petHouseTab: petHouseTab, setPetHouseTab: setPetHouseTab, petEvolve1: petEvolve1, setPetEvolve1: setPetEvolve1, petEvolve2: petEvolve2, setPetEvolve2: setPetEvolve2, setRpgState: setRpgState, setShowPetHouse: setShowPetHouse }), showFurniture && rpgState && /*#__PURE__*/React.createElement(FurniturePanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, setShowFurniture: setShowFurniture }), showDungeonCreator && dungeonCreator && rpgState && /*#__PURE__*/React.createElement(DungeonCreatorPanel, { rpgState: rpgState, stateRef: stateRef, dungeonCreator: dungeonCreator, setDungeonCreator: setDungeonCreator, dungeonCreatorTab: dungeonCreatorTab, setDungeonCreatorTab: setDungeonCreatorTab, setRpgState: setRpgState, setShowDungeonCreator: setShowDungeonCreator }), showStatScreen && rpgState && /*#__PURE__*/React.createElement(StatScreenPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, setShowStatScreen: setShowStatScreen }), buildingPanel && rpgState && /*#__PURE__*/React.createElement("div", {
    className: "bt-inspect",
    /* v2.3.2826: the Blacksmith sits LOW with a light scrim, so the smith
       is seen working above it (game/smithing.js) -- every other building
       keeps the centred modal.
       v2.3.3481: the 2026-10-19 UI review -- except the Gem Works, whose
       two tabs are one window (GemWorksPanel.jsx): centred, the short Cut
       gems card sat ~130 px lower than the tall Set gems one, so every tab
       press moved the window.  Both start at the top now, where Set gems
       already did. */
    style: buildingPanel === 'forge' ? { alignItems: 'flex-end', background: 'rgba(8,12,14,.18)' } : (buildingPanel === 'gemcut' || buildingPanel === 'enchant') ? { alignItems: 'flex-start' } : undefined,
    onClick: function onClick() {
      return setBuildingPanel(null);
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "bt-inspect-card",
    "data-building-panel": buildingPanel /* v2.3.3032: which building's panel is open (mp-wheeldoors) */,
    "data-room": roomIdFor(buildingPanel) || undefined /* v2.3.3258: the room pictured at its top (game.css .bt-room) */,
    onClick: function onClick(e) {
      return e.stopPropagation();
    },
    style: {
      /* v2.3.1234: was 300 fixed — dead margins on phones; the 11
         building interiors get the full width they were designed to
         bleed into (margin:-20 roots). Cap keeps it off tablet-huge. */
      /* v2.3.1235: §6 — height capped so building content never
         continues behind the dashboard band. Checkpoint B: 100% = the
         .bt-inspect content box, which now reserves BOTH the band
         (padding-bottom) and the HUD chip strip (padding-top — the chip
         paints over in-wrap modals, see game.css). */
      /* ═══ v2.3.3769: ON A COMPUTER, A COMPUTER'S WINDOW ═══
         The owner: "As you find improvements you can make to the empty space
         on the desktop version go ahead" (the judges play on computers).  The
         building windows were a phone's 360 px card in a ~1170 px world,
         their lists scrolling after two rows with empty world all round.  On
         a computer playing wide (deskWide.js) the card is 470 px and up to
         82% of the world's height, its room picture and rows growing with it,
         so a list shows more before it scrolls.  This card is every
         building's window (each panel's LS_WRAP bleeds to it), the Town
         Hall's board included.  The Blacksmith keeps its height rule below
         (the smith is seen working above it) and takes the width only.
         Phones unchanged. */
      /* v2.3.3802: the Town Hall's board is wider -- up to 800 px on a
         computer and a sideways phone, never wider than the play column
         (100% is the window's box, inside the column: TRAPS §214) -- its
         columns following its own width (game.css .bt-tb) */
      /* v2.3.4152: a computer's size in either layout (deskBigActive: the band, the default, too) */
      width: buildingPanel === 'townhall' ? 'min(800px, calc(100% - 24px))' : deskBigActive() ? 'min(470px, calc(100% - 32px))' : 'min(360px, calc(100vw - 24px))',
      /* v2.3.2826: the Blacksmith card's TOP stays below the player's feet --
         the camera centres the player, so the card ends at the band and is
         (50vh - 72px - band) tall, i.e. its top sits at 50vh + 60px.  230px
         floor so a short phone still gets the header, the tabs and a row. */
      maxHeight: buildingPanel === 'forge' ? (deskBigActive() ? '92%' : '100%') /* v2.3.4303: the Blacksmith's window uses the room above the band, phone and computer (it was 50vh - 72px - band, and its bottom was cut off); the window's own list scrolls inside it */ : '100%' /* v2.3.4353 (owner: "some menus are still compact on desktop view and can't be seen unless you scroll on a tiny portion of the window"): every building's window, the Town Hall's board too, uses all the room above the band on a computer as the phone's does (v2.3.3769/3802 held them to 82% / 85%); a window shorter than that is as short as it is */,
      overflowY: 'auto',
      /* v2.3.1235: batch-3 QA — 18px bottom scroll-edge fade (same recipe
         as the destination sheets/leaderboard): at 390 the Woodworker's
         hardening button was hard-cut in half at the card fold with no
         cue. Inline on the BUILDING card only — the inspect card pins its
         action row at the bottom and must not fade. */
      WebkitMaskImage: 'linear-gradient(180deg, #000 calc(100% - 18px), transparent)',
      maskImage: 'linear-gradient(180deg, #000 calc(100% - 18px), transparent)'
    }
  }, /* \u2550\u2550\u2550 v2.3.3522: THE \u2715 STAYS IN THE CORNER, AND IS EASY TO SEE \u2550\u2550\u2550
       The owner, playtesting: "Vendor menus need a more prominent escape icon
       in the corner."  It was a faint 28 px disc, a child of this card -- the
       SCROLLER -- so in a long menu (the forge, the Woodworker, the Gem Works)
       it scrolled away with the rows.  It is the shared 40 px dark disc now
       (game.css .bt-xclose), in a sticky bar of no height at the top of the
       card, so it stays in the corner while the menu scrolls under it.  Still
       .bt-inspect-close: Esc presses it, the close sound and the computer's
       key cap find it by that. */
  /*#__PURE__*/React.createElement("div", { className: "bt-inspect-closebar" }, /*#__PURE__*/React.createElement("button", {
    className: "bt-inspect-close bt-xclose",
    "aria-label": "Close",
    "data-building-close": "",
    onClick: function onClick() {
      return setBuildingPanel(null);
    }
  }, "\u2715")), /*#__PURE__*/React.createElement(BuildingRoom, { key: roomIdFor(buildingPanel) || buildingPanel, panel: buildingPanel }) /* v2.3.3258: the inside of the building, behind its window's menu; v2.3.3259: keyed by its ROOM, so the Gem Works' two tabs (one room) never load it again */, /* v2.3.3066: the Wheel's halls (data/wheelBuildingDoors.js WHEEL_HALL_DOORS) -- each row
       opens the panel that does the work and closes the hall */
  Object.prototype.hasOwnProperty.call(WHEEL_HALLS, buildingPanel) && /*#__PURE__*/React.createElement(WheelHallPanel, {   /* v2.3.3258: every hall in the table, the Town Hall's too */
    hall: buildingPanel,
    stateRef: stateRef,
    onClan: function onClan() { setBuildingPanel(null); setShowClanPanel(true); },
    onGuild: function onGuild() { setBuildingPanel(null); setShowGuildPanel(true); },
    onMessages: function onMessages() { setBuildingPanel(null); dashboardPanelBus.open('social'); },
    onPlayers: function onPlayers() { setBuildingPanel(null); menus3Active() ? menus3Go('game.players') : setShowPlayerList(true); } /* v2.3.6864: People · Roster under ?menus3 */,
    onArena: function onArena() { setBuildingPanel('arena'); },   /* v2.3.3258: the arena's own window (it was the Saloon's) */
    /* v2.3.3539: the Hotel's rest, asked of the worker (game/rest.js); its answer is said over your bro */
    onRest: function onRest() { setBuildingPanel(null); requestRest(stateRef.current, 'hotel'); },
    /* v2.3.3258: the Town Hall's rows -- the dashboard's Ranks page (More -> Leaderboard, as its tile opens it), and the Wheel's world map */
    onLeaderboard: function onLeaderboard() { setBuildingPanel(null); dashboardPanelBus.open('leaderboard'); },   /* v2.3.4393: its own button on the row, no longer a drill under More */
    onMap: function onMap() { setBuildingPanel(null); openWorldMap(); },
    /* v2.3.3801: the board's shortcuts -- a dashboard page (Quests, the Codex, More -> Journey) -- and closing it (the skateboard's "Ride now") */
    onDash: function onDash(id, sub) { setBuildingPanel(null); dashboardPanelBus.open(id); if (sub) dashboardPanelBus.push(sub); },
    onClose: function onClose() { setBuildingPanel(null); }
  }), buildingPanel === 'auctionhouse' && /*#__PURE__*/React.createElement(VendorPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, setBuildingPanel: setBuildingPanel }), buildingPanel === 'bank' && /*#__PURE__*/React.createElement(BankPanel, { rpgState: rpgState, stateRef: stateRef /* v2.3.3785: the vault asks the worker */ }), buildingPanel === 'cook' && /*#__PURE__*/React.createElement(CookPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState /* v2.3.3481: no cookMinigame props -- the fish game is gone */ }), buildingPanel === 'farm' && /*#__PURE__*/React.createElement(FarmPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, setBuildingPanel: setBuildingPanel }), buildingPanel === 'gamble' && /*#__PURE__*/React.createElement(GamblePanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState }), /* v2.3.3258: the Saloon's door opens the Saloon -- where a party is formed (WheelHallPanel.jsx SaloonPanel) -- and the Gladiator Arena is its own window, 'arena', from the Sheriff's Office (the owner: "the gladiator arena is showing 'saloon' behind it") */
  buildingPanel === 'party' && /*#__PURE__*/React.createElement(SaloonPanel, { stateRef: stateRef, onPlayers: function onPlayers() { setBuildingPanel(null); menus3Active() ? menus3Go('game.players') : setShowPlayerList(true); } /* v2.3.6864: People · Roster under ?menus3 */ }), buildingPanel === 'arena' && /*#__PURE__*/React.createElement(PartyPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, arenaBetAmount: arenaBetAmount, arenaBetTarget: arenaBetTarget, arenaBets: arenaBets, arenaHistory: arenaHistory, arenaStatus: arenaStatus, arenaTournament: arenaTournament, setArenaBetAmount: setArenaBetAmount, setArenaBetTarget: setArenaBetTarget, setArenaBets: setArenaBets, setArenaHistory: setArenaHistory, setArenaStatus: setArenaStatus, setArenaTournament: setArenaTournament }), buildingPanel === 'store' && /*#__PURE__*/React.createElement(StorePanel, { rpgState: rpgState, stateRef: stateRef, setBuildingPanel: setBuildingPanel }), buildingPanel === 'exchange' && /*#__PURE__*/React.createElement(ExchangePanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, setBuildingPanel: setBuildingPanel, mktCategory: mktCategory, mktElement1: mktElement1, mktElement2: mktElement2, mktMode: mktMode, mktOrders: mktOrders, mktPrice: mktPrice, mktSellItem: mktSellItem, mktSubtype: mktSubtype, mktTier: mktTier, setMktCategory: setMktCategory, setMktElement1: setMktElement1, setMktElement2: setMktElement2, setMktMode: setMktMode, setMktOrders: setMktOrders, setMktPrice: setMktPrice, setMktSellItem: setMktSellItem, setMktSubtype: setMktSubtype, setMktTier: setMktTier }), buildingPanel === 'forge' && /*#__PURE__*/React.createElement(SmithyPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState }), buildingPanel === 'woodwork' && /*#__PURE__*/React.createElement(WoodworkPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState }), (buildingPanel === 'gemcut' || buildingPanel === 'enchant') && /*#__PURE__*/React.createElement(GemWorksPanel, { tab: buildingPanel, onTab: setBuildingPanel, rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState }) /* v2.3.3259: cut gems / set gems, one building */, /* v2.3.3258: the Land Office's window is a panel in the card now (it was a separate dialog under an empty card, panels/buildings/LandOfficePanel.jsx) */
  buildingPanel === 'farmhome' && /*#__PURE__*/React.createElement(LandOfficePanel, {
    onCancel: function onCancel() { return setBuildingPanel(null); },
    onTravel: function onTravel() {
      var S2 = stateRef.current;
      /* v2.3.4366: the buildings' one way onto the farm (game/farmTrip.js);
         it asked for the town's music here after the farm's, every time */
      warpToFarm(S2);
      setBuildingPanel(null);
      BT_AUDIO.beep(500, 0.08, 0.12, 'sine');
    }
  }))), ((_stateRef$current18 = stateRef.current) === null || _stateRef$current18 === void 0 ? void 0 : _stateRef$current18.currentZone) === 'farm_home' && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 8,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 20,
      padding: '4px 14px',
      borderRadius: 8,
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was green .15+blur — tint lives in border/text now */,
      border: '1px solid rgba(61,220,151,.3)',      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 800,
      color: '#59BF91',
      fontFamily: 'Source Sans 3,sans-serif'
    }
  }, "\uD83C\uDFE1 Your Farm", ((_stateRef$current19 = stateRef.current) === null || _stateRef$current19 === void 0 || (_stateRef$current19 = _stateRef$current19.rpg) === null || _stateRef$current19 === void 0 ? void 0 : _stateRef$current19._wellRestedUntil) && Date.now() < stateRef.current.rpg._wellRestedUntil && /*#__PURE__*/React.createElement("span", {
    style: {
      color: '#D8A94D'
    }
  }, " \xB7 \uD83C\uDF1F Well Rested"))), ((_stateRef$current20 = stateRef.current) === null || _stateRef$current20 === void 0 ? void 0 : _stateRef$current20._sleeping) && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 38,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 20,
      padding: '4px 14px',
      borderRadius: 8,
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was indigo .2+blur — tint lives in border/text now */,
      border: '1px solid rgba(100,100,200,.3)',      textAlign: 'center',
      minWidth: 200
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      color: '#a0a0ff',
      marginBottom: 3
    }
  }, "\uD83D\uDCA4 Sleeping..."), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 6,
      background: 'rgba(255,255,255,.1)',
      borderRadius: 3,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      borderRadius: 3,
      background: '#a0a0ff',
      transition: 'width 0.1s',
      width: Math.min(100, (Date.now() - (((_stateRef$current$_sl = stateRef.current._sleeping) === null || _stateRef$current$_sl === void 0 ? void 0 : _stateRef$current$_sl.started) || Date.now())) / HOUSE_SLEEP_MS * 100) + '%'
    }
  }))), ((_stateRef$current23 = stateRef.current) === null || _stateRef$current23 === void 0 ? void 0 : _stateRef$current23.currentZone) === 'farm_home' && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 8,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 20,
      padding: '4px 14px',
      borderRadius: 8,
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was green .15+blur — tint lives in border/text now */,
      border: '1px solid rgba(61,220,151,.3)',      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 800,
      color: '#59BF91',
      fontFamily: 'Source Sans 3,sans-serif'
    }
  }, "\uD83C\uDFE1 Your Farm \u2014 Safe Zone")), ((_stateRef$current24 = stateRef.current) === null || _stateRef$current24 === void 0 ? void 0 : _stateRef$current24._sleeping) && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 38,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 20,
      padding: '4px 14px',
      borderRadius: 8,
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was indigo .2+blur — tint lives in border/text now */,
      border: '1px solid rgba(100,100,200,.4)',      textAlign: 'center',
      minWidth: 200
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      color: '#a0a0ff',
      marginBottom: 3
    }
  }, "\uD83D\uDCA4 Sleeping..."), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 6,
      background: 'rgba(255,255,255,.1)',
      borderRadius: 3,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      borderRadius: 3,
      background: '#a0a0ff',
      transition: 'width 0.1s',
      width: Math.min(100, (Date.now() - (((_stateRef$current$_sl2 = stateRef.current._sleeping) === null || _stateRef$current$_sl2 === void 0 ? void 0 : _stateRef$current$_sl2.started) || Date.now())) / HOUSE_SLEEP_MS * 100) + '%'
    }
  }))), /* v2.3.3539: the top-right "Well Rested" badge is gone -- in the Wheel
     it lay over the minimap; Well Rested is a chip with the other timed
     effects now (the "Rested" chip, below), the worker's own since the rest
     is the worker's (game/rest.js) */ showSocialPanel && /*#__PURE__*/React.createElement(SocialPanel, { blockedList: blockedList, friendsList: friendsList, mutedList: mutedList, setBlockedList: setBlockedList, setFriendsList: setFriendsList, setMutedList: setMutedList, setShowSocialPanel: setShowSocialPanel, stateRef: stateRef }), showClanPanel && rpgState && /*#__PURE__*/React.createElement(ClanPanel, { rpgState: rpgState, clanCreateMode: clanCreateMode, setClanCreateMode: setClanCreateMode, clanData: clanData, setClanData: setClanData, setRpgState: setRpgState, setShowClanPanel: setShowClanPanel, stateRef: stateRef }), questPanel && rpgState && /*#__PURE__*/React.createElement(QuestPanel, { rpgState: rpgState, stateRef: stateRef, questPanel: questPanel, setQuestPanel: setQuestPanel, setRpgState: setRpgState, openPlot: openWheelPlot }), /* v2.3.3525: Lil Bro's race on the screen */ /*#__PURE__*/React.createElement(RaceHud, { stateRef: stateRef }), /* v2.3.3556: a dungeon's clear counts down */ /*#__PURE__*/React.createElement(DungeonClearHud, { stateRef: stateRef }), duelRequest && /*#__PURE__*/React.createElement(DuelRequestPanel, { stateRef: stateRef, duelRequest: duelRequest, setDuelRequest: setDuelRequest }), /* v2.3.3066: a clan invite raises its own card (ClanInviteCard) */ clanInvite && !duelRequest && /*#__PURE__*/React.createElement(ClanInviteCard, { stateRef: stateRef, invite: clanInvite, onDone: function onDone() { setClanInvite(null); } }), threatIncoming && !threatIncoming.responded && /*#__PURE__*/React.createElement(ThreatIncomingPanel, { stateRef: stateRef, threatIncoming: threatIncoming, setThreatIncoming: setThreatIncoming }), showTrade && tradeTarget && rpgState && /*#__PURE__*/React.createElement(TradePanel, { rpgState: rpgState, stateRef: stateRef, tradeTarget: tradeTarget, tradeOffer: tradeOffer, setShowTrade: setShowTrade, setTradeOffer: setTradeOffer }), incomingTrade && rpgState && /*#__PURE__*/React.createElement(IncomingTradePanel, { stateRef: stateRef, incomingTrade: incomingTrade, setIncomingTrade: setIncomingTrade, setRpgState: setRpgState }), trade2 && rpgState && /*#__PURE__*/React.createElement(TradeWindowPanel, { rpgState: rpgState, stateRef: stateRef, trade2: trade2, setTrade2: setTrade2 }), party && /*#__PURE__*/React.createElement(PartyHUD, { party: party, setParty: setParty, stateRef: stateRef }),showInventory && rpgState && /*#__PURE__*/React.createElement(InventoryPanel, { rpgState: rpgState, stateRef: stateRef, setRpgState: setRpgState, setShowInventory: setShowInventory, gearWorn: gearWorn, toggleGearSlot: toggleGearSlot }), showSkills && rpgState && /*#__PURE__*/React.createElement(SkillsPanel, { rpgState: rpgState, stateRef: stateRef, setShowSkills: setShowSkills }), /* v2.3.1147: tutorial banner RE-ENABLED (was `false &&` since the
   prototype era -- the step machine ran all along, only the display was
   gated, so veterans' bt_tutorial already reads 7/10 and never see it) */
  /* v2.3.1235: §6 — the banner yields to every blocking decision
     surface (QA caught it rendering beside the duel prompt and behind
     the tutorial coach). It resumes when the modal closes. */
  /* v2.3.1239: gated behind tourStarted — the step banners only show once
     the player opts in via the first-join prompt (see below). */
  tourStarted && tutorialStep >= 0 && tutorialStep < 7 && !ctOpen && !buildingPanel && !duelRequest && !incomingTrade && !trade2 && !inspectPlayer && !questPanel && !showTrade && !threatIncoming && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:180 / zIndex:20 — INSIDE the opaque
         dashboard band (28vh ≈ 225px on iPhone) and BELOW it (z 30),
         so new players never saw the tutorial (2026-07-07 owner
         report).  Offset off the band + registry z per zLayers.js. */
      /* v2.3.1234: moved to TOP-center (below the zone title and the
         top-right player card) and z 34 → 31 — bottom-center is a
         contested band (.bt-interact-prompt +24 z35, emote bar +64,
         joystick ring tops at the edges), so any bottom slot overlapped
         SOMETHING; top-center below y≈128 is owned by nobody. The old
         z (34) also painted the banner OVER every open decision modal
         (QA screenshots showed it covering panel content); 31 beats
         chrome (30) but yields to the .bt-inspect modals (32). See
         zLayers.js. */
      top: 128,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 31,
      textAlign: 'center',
      maxWidth: 280
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'rgba(17,25,29,.94)' /* v2.3.1233: spec world-overlay ink; blur removed */,      padding: '8px 16px',
      borderRadius: 10,
      border: '1px solid rgba(255,255,255,.12)',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      setTutorialStep(10);
      try {
        localStorage.setItem('bt_tutorial', '10');
      } catch (e) {}
    },
    style: {
      /* v2.3.1235: QA \u2014 the \u2715 was a ~14px target; 32px box (44 incl.
         the card padding around the corner) + brighter glyph. */
      position: 'absolute',
      top: 0,
      right: 0,
      width: 32,
      height: 32,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'none',
      border: 'none',
      color: 'rgba(255,255,255,.55)',
      fontSize: 14,
      cursor: 'pointer',
      padding: 0,
      lineHeight: 1
    }
  }, "\u2715"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 700,
      color: '#fff',
      fontFamily: 'Source Sans 3,sans-serif',
      letterSpacing: '.03em',
      paddingRight: 22
    }
  }, tutorialStep === 0 && 'Welcome! Use the LEFT STICK to move around.', tutorialStep === 1 && 'Nice! Now SWIPE the screen to dodge roll!', tutorialStep === 2 && 'Great dodge! Hold the RIGHT STICK to attack enemies.', tutorialStep === 3 && 'First kill! Head to the edge of town to explore the wild.', tutorialStep === 4 && 'Explore! Walk to the edge of town to enter a combat zone.', tutorialStep === 5 && 'Out in the wild! Monsters here are tougher. Reach Level 3 to prove yourself.', tutorialStep === 6 && 'Tutorial complete! The world is yours — explore every zone!' /* v2.3.1205: was "Discover all 36 collisions!" — prototype-era copy; there are no "collisions" and ZONES has never had 36 entries */), /*#__PURE__*/React.createElement("div", {
    style: {
      /* v2.3.1235: QA — 8px was under the 11px floor. */
      fontSize: 11,
      color: 'rgba(255,255,255,.45)',
      marginTop: 3
    }
  }, "Step ", Math.min(tutorialStep + 1, 7), "/7"))),
  /* ═══ v2.3.2591: A LEVEL-UP IS THE OWNER'S ART NOW, NOT A TEXT BANNER ═══
     Owner: "I want a new level up notification instead of the one that
     currently exists upon leveling up both lifeskills and combat skills."

     INSTEAD OF, so this is an either/or and not a second thing on screen.
     The branch is HERE, at the render, rather than at the trigger sites, and
     that is what makes "both lifeskills and combat skills" true without
     having to find every one of them: the four client paths in
     levelCelebration.js, the worker's prog3_level and combat_credit, the
     legacy client loop in gameEvents.js and the seven crafting panels all
     set this same `levelUpMsg`.  Catch it in one place and none can be
     missed, now or later.

     The OTHER kinds this slot carries keep the old banner, deliberately:
     'warning' is the red zone-gate alert (zoneTransitions.js, v2.3.1160) and
     the bare stat kinds are pushStatIncreaseNotice (combatHelpers.js).
     Neither is a level-up and neither should wear a LEVEL UP medallion.

     TWO IN QUICK SUCCESSION: replace-and-restart.  The newest level is the
     truest state, it is what this single useState already did, and queueing
     would be worse than it sounds — a ten-point Build spend would owe the
     player half a minute of overlay.  Multi-level jumps are already
     coalesced into one celebration at the final level upstream
     (celebrateLevelUps), and the STING alone is rate-limited so a restart
     flurry cannot machine-gun it (LevelUpBurst.playLevelUpSting). */
  /* ═══ v2.3.2615: MOUNTED ALWAYS, AND IT OWNS ITS OWN LIFETIME ═══
     Owner: "I'd rather them both play side by side."
     The guard that used to sit here — kind is combat-or-life AND the message
     is younger than LEVELUP_TOTAL_MS — was doing two jobs, and the second one
     broke as soon as there could be more than one burst.  `levelUpMsg.ts` is
     ONE timestamp, and two bursts started at different moments do not end at
     the same one; worse, the test only re-evaluates when something ELSE
     re-renders this tree, which is the very reason the burst drives itself off
     its own rAF.
     So the stack is always mounted and renders null when it is empty.  It
     still takes levelUpMsg as the catch-all funnel — a trigger site nobody
     remembered still cannot be missed, which is v2.3.2591's property — and the
     kind filter moves inside pushLevelUpBurst, where 'warning' and the bare
     T1 stat kinds are rejected and fall through to the banner below. */
  /*#__PURE__*/React.createElement(LevelUpBurstStack, { msg: levelUpMsg }),
  /* v2.3.3877's "Swap weapons" callout (SwapHint.jsx) went at v2.3.4130: the
     guide arrow's swap lesson teaches the weapon pill after the first quest's
     hand-in (ui/guideArrow.js) */
  /* v2.3.2615: 'char' joins 'combat' and 'life' as a kind the STACK owns — it
     is the character-level notification, and it wears the character's portrait
     in the medallion (levelUpIcons.levelUpMedallionSrc). */
  /* v2.3.3839: the banner keeps its own clock (TimedBanner.jsx): drawn once
     a message, its fade froze at its first frame -- the Mayor gate's "Speak
     to Mayor Bro first" all but invisible on a quick computer */
  levelUpMsg && levelUpMsg.kind !== 'combat' && levelUpMsg.kind !== 'life' && levelUpMsg.kind !== 'char' && /*#__PURE__*/React.createElement(TimedBanner, { msg: levelUpMsg, ms: 4000, render: function () { return /*#__PURE__*/React.createElement("div", {
    /* v2.3.2615: an autotest handle, same posture as data-levelup-art on the
       burst.  A banner that did NOT appear photographs exactly like the world
       behind it, and "a prog3 character is never shown this" is a claim about
       absence — the only kind a screenshot cannot make on its own. */
    "data-levelup-banner": levelUpMsg.kind,
    style: {
      position: 'absolute',
      inset: 0,
      /* v2.3.1342: 22 -> 70.  Spending a T2 point in the Build sheet is
         now a level-up (level-is-build), and the dash sheet + spend
         dialog sit at zIndex 60 — the banner must float above them or
         the in-sheet celebration is invisible.  pointerEvents none, so
         nothing underneath loses taps. */
      zIndex: 70,
      pointerEvents: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: '50%',
      top: '55%',
      transform: 'translate(-50%,-50%)',
      width: 220,
      height: 220,
      borderRadius: '50%',
      /* v2.3.1160: banner is kind-aware — 'warning' renders the red
         zone-gate warning (screen-space, readable on iPhone) instead of
         the gold level-up celebration.  zoneTransitions.js used to push
         the warning as a world-space damage number, which the world-view
         camera scaled down to unreadable ("tiny font" playtest report). */
      background: levelUpMsg.kind === 'warning'
        ? 'radial-gradient(circle, rgba(217,92,84,.30) 0%, transparent 70%)'
        : 'radial-gradient(circle, rgba(216,169,77,.35) 0%, transparent 70%)',
      opacity: Math.max(0, 1 - (Date.now() - levelUpMsg.ts) / 3500)
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      transform: "translateY(".concat(Math.max(0, 30 - (Date.now() - levelUpMsg.ts) / 1000 * 40), "px) scale(").concat(Math.min(1.1, 0.8 + (Date.now() - levelUpMsg.ts) / 3000), ")"),
      /* v2.3.3839: a warning HOLDS -- in in a quarter second, full until its
         last 0.7 s: "Speak to Mayor Bro first" faded from the moment it came,
         and was faint for most of its life; the gate says it again every
         2.5 s you lean on it, so it stays up while you do */
      opacity: Date.now() - levelUpMsg.ts >= 3500 ? 0
        : levelUpMsg.kind === 'warning'
          ? Math.min(1, (Date.now() - levelUpMsg.ts) / 250) * Math.min(1, (3500 - (Date.now() - levelUpMsg.ts)) / 700)
          : Math.min(1, (Date.now() - levelUpMsg.ts) / 400) * Math.max(0, 1 - (Date.now() - levelUpMsg.ts) / 3500)
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 40,
      fontWeight: 900,
      fontFamily: 'Source Sans 3,sans-serif',
      color: levelUpMsg.kind === 'warning' ? '#D95C54' : '#D8A94D',
      textShadow: levelUpMsg.kind === 'warning'
        ? '0 0 30px rgba(217,92,84,.8), 0 0 60px rgba(217,92,84,.4), 0 2px 4px rgba(0,0,0,.6)'
        : '0 0 30px rgba(216,169,77,.8), 0 0 60px rgba(216,169,77,.4), 0 2px 4px rgba(0,0,0,.6)',
      letterSpacing: '.15em'
    }
  }, levelUpMsg.kind === 'warning' ? "⚠️ DANGER"
    /* A life skill gets the same banner and the same place on screen — that
       is the part that decides whether it is seen — but says which kind of
       level it is rather than claiming a character level. */
    /* ═══ v2.3.2615: A T1 STAT TICK IS NOT A LEVEL UP ═══
       Owner: "I raised a combat level without leveling up any of my combat
       skills which should be impossible (it also played the legacy level up)."
       This headline is what they saw.  The only kinds that still reach this
       banner are 'warning' and the five bare T1 stat kinds, and a stat kind
       rendered the identical gold "LEVEL UP!" that a character level does, over
       a subline reading a bare "Level 24" — with nothing anywhere to say the 24
       belonged to Melee rather than to them.
       A prog3 character no longer reaches this banner at all: the notice is
       suppressed at source (combatHelpers.pushStatIncreaseNotice) because under
       prog3 those stats buy nothing.  A LEGACY character still does, and for
       them the tick is real — so it keeps its banner and finally says what it
       is. */
    : levelUpMsg.kind === 'life' || levelUpMsg.label ? "SKILL UP!" : "LEVEL UP!"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      fontWeight: 700,
      color: '#fff',
      textShadow: '0 2px 8px rgba(0,0,0,.7)',
      marginTop: 6
    }
  }, levelUpMsg.kind === 'warning' ? levelUpMsg.text
    /* v2.3.1915: a life-skill level names the SKILL and, when more than one
       arrived at once, says how many. "Level 7" is useless to someone who
       last looked at 5 — which is the owner's report exactly. */
    /* v2.3.2615: ...and a bare T1 stat kind carries a label now, so it lands on
       this same line instead of the unlabelled "Level 24" below.  BUILD_LABELS
       calls those stats Melee / Bow / Magic — the same three words as the prog3
       combat skills — which made an unlabelled level the most confusable line
       the HUD could print. */
    : levelUpMsg.kind === 'life' || levelUpMsg.label
      ? (levelUpMsg.label || 'Skill') + " Level " + levelUpMsg.level
        + ((levelUpMsg.gained || 1) > 1 ? "  (+" + levelUpMsg.gained + ")" : "")
      : "Level " + levelUpMsg.level), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'rgba(255,255,255,.6)',
      marginTop: 4
    }
  }, levelUpMsg.kind === 'warning' ? (levelUpMsg.sub || '')
    /* v2.3.1342: was "+5 Capacity · +5 Technique" — legacy copy from the
       retired flat per-level T2 grant.  Kid-true line: every level-up
       (kill-path or point spend) refills all three pools.
       v2.3.1727: state the GAINS when the worker sent them (prog3 levels
       carry `gains`, built in wsClient where the constants live).  "You got
       stronger" is a claim; "+1.5 damage · +6 max HP" is the reason the
       owner asked for the retune in the first place.  The old line stays as
       the fallback for legacy level-ups, which really do only refill. */
    : levelUpMsg.kind === 'life'
      /* A life-skill level does NOT refill the pools (celebrateLevelUps does
         that, and only for character levels), so it must not say it did. */
      ? "Keep at it \u2014 better yields and faster gathers"
    /* v2.3.2615: nor does a legacy T1 stat tick refill anything — it is a
       training crossing, not a level, and it must not inherit the pools line. */
    : levelUpMsg.label ? "Training \u2014 keep using this style"
      : (levelUpMsg.gains || "You got stronger! HP \xB7 Stamina \xB7 Mana refilled")))); } }),
  /* ═══ v2.3.1745: QUEST ACCEPTED! / QUEST COMPLETED! ═══
     Owner: "...that appear over the quest modal menu the moment you accept
     or turn in the quest."
     OVER THE MODAL is the whole point, and it is a z-index fact, not a
     guess: the quest dialogue is .bt-inspect at z-index 32 (game.css), so
     this sits at 71 — one above the level-up banner's 70, which keeps the
     two in a fixed order when a turn-in's XP levels you up in the same
     instant.
     pointerEvents:'none' is load-bearing rather than decorative.  The
     dialogue REMAINS OPEN through both actions (accept flips it to active,
     turn-in re-opens it on the giver's next quest), so the player's very
     next tap is usually a real button underneath this overlay.  A banner
     that ate that tap would make the dialogue feel broken for two seconds.
     Sits at 26% height — above the centred card's middle, and clear of the
     level-up banner at 55%, so both are legible together. */
  /* v2.3.3030: every banner but the first-join WELCOME is drawn by
     QuestBannerLayer -- the owner's green banners, portaled to the body so it
     is over the quest window's scrim and not under it (see the note there).
     The plate below is the welcome's alone now. */
  questMsg && Date.now() - questMsg.ts < questMsgMs(questMsg.kind) && questMsg.kind !== 'welcome'
    && React.createElement(QuestBannerLayer, { msg: questMsg, holdMs: questMsgMs(questMsg.kind) }),
  /* v2.3.6953: the quest-ready card (game/questDone.js; draws nothing while none is up) */
  React.createElement(QuestDonePop, null),
  /* v2.3.6958: a catch's weight (game/fishCard.js; draws nothing while none is up) */
  React.createElement(FishCatchPop, null),
  questMsg && Date.now() - questMsg.ts < questMsgMs(questMsg.kind) && questMsg.kind === 'welcome' && /*#__PURE__*/React.createElement("div", {
    className: "bt-quest-banner",
    "data-quest-banner": questMsg.kind,
    style: {
      position: 'absolute',
      inset: 0,
      zIndex: 71,
      pointerEvents: 'none',
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    /* v2.3.1808: the rise and the fade are CSS now (.bt-quest-plate in
       game.css).  They used to be computed from Date.now() right here, which
       meant the animation only advanced when React re-rendered — the owner saw
       it step.  The key is questMsg.ts so a queued second banner restarts the
       animation instead of inheriting the first one's finished state. */
    className: "bt-quest-plate",
    key: questMsg.ts,
    style: {
      position: 'absolute',
      left: '50%',
      /* v2.3.3481: the 2026-10-19 UI review -- never higher than 150 px.  The
         plate is placed by its MIDDLE, and on a sideways phone (390 px tall)
         26% put its top under the 42 px top bar: "WELCOME" was cut in half.
         Upright and on a computer 26% is already lower, so nothing moves. */
      top: 'max(26%, 150px)',
      /* ═══ v2.3.3812: ON A COMPUTER, BELOW MAYOR BRO, NOT ON HIM ═══
         Lane A's judge pass (1440 x 900, 1280 x 720): at 26% the plate lay
         over the Town Hall and Mayor Bro -- the one it tells you to find
         (measured: the plate 128-282 px, the Mayor 212-309 at 720 tall).
         A new bro comes in at the Hall's steps with the Mayor above the
         world's middle, so on a computer the plate stands lower, its top at
         58%: clear of both, and of the chat bar along the world's foot.  A
         phone keeps 26% (its dashboard is the lower half upright). */
      ...(stateRef.current && stateRef.current._isDesktop ? { top: 'max(58%, 150px)' } : null),
      /* v2.3.1816: the fade starts 500ms before THIS banner's own hold
         ends — a fixed 1700ms here would have the long banners fade out and
         then sit invisible for two more seconds. */
      '--qm-out': (questMsgMs(questMsg.kind) - 500) + 'ms',
      textAlign: 'center',
      /* v2.3.1745b: a PLATE, not bare text.  The first cut floated the words
         straight onto the dialogue and they landed across the giver's
         portrait and name — two pieces of text over each other, which reads
         as a rendering fault rather than a celebration.  Lantern Slate's
         toast recipe (§ "Toasts": ink 12px radius) gives it a surface, so
         overlapping the card is deliberate instead of accidental. */
      maxWidth: 'calc(100% - 24px)',
      padding: '10px 18px 12px',
      borderRadius: 14,
      background: 'rgba(13,21,26,.90)',
      border: '1px solid ' + (questMsg.kind === 'completed'
        ? 'rgba(97,176,107,.55)' : 'rgba(216,169,77,.55)'),
      boxShadow: '0 12px 30px rgba(3,8,10,.45)'
      /* opacity + transform: see .bt-quest-plate */
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      /* v2.3.1745b: sized off the VIEWPORT, and never wrapped.  A flat 30px
         put "QUEST COMPLETED!" onto two lines at 390px — the iPhone width
         that is the primary platform — and the second line ran into the
         quest title below it. */
      fontSize: 'min(30px, 6.4vw)',
      whiteSpace: 'nowrap',
      fontWeight: 900,
      fontFamily: 'Source Sans 3,sans-serif',
      /* completed = the semantic success green; accepted = brass.  Same
         two colors the rest of Lantern Slate uses for "done" and "reward". */
      color: questMsg.kind === 'completed' ? '#61B06B' : '#D8A94D',
      letterSpacing: '.12em',
      textShadow: questMsg.kind === 'completed'
        ? '0 0 26px rgba(97,176,107,.85), 0 0 54px rgba(97,176,107,.4), 0 2px 4px rgba(0,0,0,.65)'
        : '0 0 26px rgba(216,169,77,.85), 0 0 54px rgba(216,169,77,.4), 0 2px 4px rgba(0,0,0,.65)'
    }
  }, questMsg.kind === 'completed' ? "QUEST COMPLETED!"
    : questMsg.kind === 'reward' ? "QUEST REWARD"
    /* v2.3.2121: the first-join greeting borrows this plate.  ONE WORD, and
       that is a layout constraint rather than a style choice: the headline is
       `nowrap` at min(30px, 6.4vw), so "WELCOME TO BRO TOWN" would run off a
       390px screen — the primary platform — the same way "QUEST COMPLETED!"
       did before v2.3.1745b sized it.  The town's name goes in the title line
       below, which wraps. */
    : questMsg.kind === 'welcome' ? "WELCOME"
    : "QUEST ACCEPTED!"),
  questMsg.title && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color: '#F4F0E7',
      textShadow: '0 2px 8px rgba(0,0,0,.75)',
      marginTop: 4,
      /* the giver's card carries the same title right underneath; keep this
         to one line so the two never stack into a wall of text */
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, deskWords(questMsg.title)),   /* v2.3.3615: "tap" reads "click" on a computer */
  questMsg.sub && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: questMsg.kind === 'completed' ? '#D8A94D' : 'rgba(244,240,231,.66)',
      textShadow: '0 2px 8px rgba(0,0,0,.75)',
      marginTop: 3
    }
  }, deskWords(questMsg.sub)),
  /* ═══ v2.3.2890: SKIP TUTORIAL ═══
     Owner: "add just a 'skip tutorial' button on the very first dialog box
     when you join the game.  No pop ups should be scheduled after that."
     The WELCOME plate is that first dialog, and it is the one plate with a
     control on it.  The overlay above stays pointerEvents:'none' (the note
     there is load-bearing for every other kind); only this button takes a
     tap.  onboardingPace.skipTutorial() silences everything scheduled after
     it -- the coach cards, the install card, the step toasts -- and the
     plate goes at once. */
  questMsg.kind === 'welcome' && /*#__PURE__*/React.createElement("button", {
    type: 'button',
    className: 'bt-quest-skip',
    'data-skip-tutorial': '1',
    onClick: function () {
      skipTutorial();
      setQuestMsg(null);
    },
    style: {
      pointerEvents: 'auto',
      marginTop: 10,
      minHeight: 38,
      padding: '8px 18px',
      borderRadius: 999,
      border: '1px solid rgba(216,169,77,.55)',
      background: 'rgba(216,169,77,.12)',
      color: '#F4F0E7',
      font: '700 13px/1 Source Sans 3,sans-serif',
      letterSpacing: '.04em',
      cursor: 'pointer',
      WebkitTapHighlightColor: 'transparent'
    }
  }, "Skip tutorial"))), rpgState && /*#__PURE__*/React.createElement("div", {
    style: hudColumnStyle() /* v2.3.6781: the status column's place, under the HUD's stack (src/ui/hud/hudColumn.js; v2.3.4163's place its fallback) */
  }, React.createElement(ElemStatusChips, { stateRef: stateRef }) /* v2.3.2996: the snowflake, the flame, the slime */,
  /* v2.3.3120: pet trapping -- the TRAP pop-up over a targeted monster and the
     card for a new pet (each on its own clock; game/trapping.js) */
  React.createElement(TrapButton, { stateRef: stateRef, isLandscape: isLandscape }), React.createElement(TrapCatchCard, { stateRef: stateRef }), React.createElement(NewMonsterCard, { stateRef: stateRef }), function () {
    var S = stateRef.current;
    if (!S) return null;
    var effects = [];
    /* v2.3.3130: a meal or brew lasts half an hour now, and "1800s" is not a
       time anyone reads -- minutes from a minute up, seconds below it. */
    var _btime = function (sec) { return sec >= 60 ? Math.ceil(sec / 60) + 'm' : sec + 's'; };
    if (S._cursedUntil && Date.now() < S._cursedUntil) {
      var rem = Math.ceil((S._cursedUntil - Date.now()) / 1000);
      effects.push({
        icon: BUFF_ICON.cursed,
        label: 'Cursed',
        color: '#8E44AD',
        time: rem + 's',
        desc: '-30% dmg'
      });
    }
    if (S._bleedUntil && Date.now() < S._bleedUntil) {
      var _rem = Math.ceil((S._bleedUntil - Date.now()) / 1000);
      effects.push({
        icon: BUFF_ICON.bleed,
        label: 'Bleed',
        color: '#cc3333',
        time: _rem + 's',
        desc: 'DoT'
      });
    }
    if (S._dmgBuff && Date.now() < S._dmgBuff) {
      var _rem2 = Math.ceil((S._dmgBuff - Date.now()) / 1000);
      /* v2.3.2058: the chip used to say "+20%" for every damage buff, which
         became a lie the moment the Fury Tonic started doubling. Read the
         same magnitude the damage math reads, with the same 1..4 bound and
         the same cooked-food fallback. */
      var _dbm2 = Number(S._dmgBuffMul);
      var _dmul2 = (_dbm2 >= 1 && _dbm2 <= 4) ? _dbm2 : 1.20;
      effects.push({
        icon: BUFF_ICON.damage,
        label: 'Dmg+',
        color: '#ea580c',
        time: _btime(_rem2),
        desc: _dmul2 >= 2 ? 'x' + (Math.round(_dmul2 * 100) / 100) : '+' + Math.round((_dmul2 - 1) * 100) + '%'
      });
    }
    /* v2.3.2062: the Mana Draught had no chip at all, because until now it was
       an instant top-up with nothing to count down. A three-minute buff the
       HUD never mentions is one the player cannot tell is still running. */
    if (S._manaBuff && Date.now() < S._manaBuff) {
      var _rem6 = Math.ceil((S._manaBuff - Date.now()) / 1000);
      effects.push({
        icon: BUFF_ICON.mana,
        label: 'Mana',
        color: '#4F8FDE',
        time: _btime(_rem6),
        desc: Number(S._manaFlat) > 0 ? 'Surge' : '+30%'
      });
    }
    if (S._regenBuff && Date.now() < S._regenBuff) {
      var _rem3 = Math.ceil((S._regenBuff - Date.now()) / 1000);
      effects.push({
        icon: BUFF_ICON.regen,
        label: 'Regen',
        color: '#59BF91',
        time: _btime(_rem3),
        desc: 'x2 rest'   /* v2.3.3130: the Herb Bread doubles the out-of-combat healing (server index.js) */
      });
    }
    if (S._resistBuff && Date.now() < S._resistBuff) {
      var _rem4 = Math.ceil((S._resistBuff - Date.now()) / 1000);
      effects.push({
        icon: BUFF_ICON.resist,
        label: 'Resist',
        color: '#60a5fa',
        time: _btime(_rem4),
        desc: '-5%'   /* v2.3.3130: what the worker takes off (combat.js x0.95); it said -15% */
      });
    }
    /* v2.3.3131: the Pumpkin Pie's +10% combat XP (the worker's _buffs.xp,
       mirrored by wsClient) -- only while its strength is one the worker pays
       (prog3.js reads xpMul in (1, 2]): a pie whose strength an older worker
       pruned, after a rollback, said "+10%" while nothing was paid (review). */
    var _xm = Number(S._xpBuffMul);
    if (S._xpBuff && Date.now() < S._xpBuff && _xm > 1 && _xm <= 2) {
      var _remXp = Math.ceil((S._xpBuff - Date.now()) / 1000);
      effects.push({
        icon: BUFF_ICON.xp,
        label: 'XP+',
        color: '#C99A3C',
        time: _btime(_remXp),
        desc: '+' + Math.round((_xm - 1) * 100) + '% XP'
      });
    }
    /* v2.3.3539: Well Rested -- a rest at the Hotel or on your farm's bed, the
       worker's (server/src/rest.js, mirrored onto S.rpg by wsClient against a
       worker that rests; against an older one the bed's own timer). +10% of
       the XP a fight pays, which the worker adds to the pie's. */
    var _restLeft = wellRestedLeft(S);
    if (_restLeft > 0) {
      effects.push({
        icon: BUFF_ICON.rested,   /* the owner's bed, the right stick's sleep picture made small (data/smallIcons.js) */
        label: 'Rested',
        color: '#D8A94D',
        time: _btime(Math.ceil(_restLeft / 1000)),
        desc: '+10% combat XP'
      });
    }
    if (S._spdBuff && Date.now() < S._spdBuff) {
      var _rem5 = Math.ceil((S._spdBuff - Date.now()) / 1000);
      /* v2.3.2062: the chip said "+15%" for every speed buff, which became a
         lie the moment the Swift Draught started multiplying by 1.5. Reads
         the same magnitude the movement math reads, with the same bound and
         the same cooked-food fallback. */
      var _sbm5 = Number(S._spdBuffMul);
      var _smul5 = (_sbm5 >= 1 && _sbm5 <= 2) ? _sbm5 : 1.15;
      effects.push({
        icon: BUFF_ICON.speed,
        label: 'Speed',
        color: '#D8A94D',
        time: _btime(_rem5),
        desc: _smul5 >= 1.5 ? 'x' + (Math.round(_smul5 * 100) / 100)
          : '+' + Math.round((_smul5 - 1) * 100) + '%'
      });
    }
    if (effects.length === 0) return null;
    return React.createElement('div', {
      style: {
        display: 'flex',
        gap: 3,
        marginTop: 3,
        flexWrap: 'wrap'
      }
    }, effects.map(function (e, i) {
      return React.createElement('div', {
        key: i,
        style: {
          padding: '1px 4px',
          borderRadius: 3,
          background: e.color + '20',
          border: '1px solid ' + e.color + '40',
          fontSize: 11,
          color: e.color,
          display: 'flex',
          gap: 2,
          alignItems: 'center'
        }
      }, /* v2.3.3279: the owner's picture for each (data/smallIcons.js BUFF_ICON); they were emoji */
      React.createElement('img', {
        src: e.icon, alt: e.label, title: e.label + ' ' + e.desc, draggable: false, width: 15, height: 15,
        'data-buff-chip': e.label,
        style: { width: 15, height: 15, display: 'block', pointerEvents: 'none' },
      }), React.createElement('span', null, e.time));
    }));
  }(), ((_stateRef$current30 = stateRef.current) === null || _stateRef$current30 === void 0 ? void 0 : _stateRef$current30._pvpReputation) && stateRef.current._pvpReputation !== 'neutral' && /*#__PURE__*/React.createElement("span", {
    style: {
      color: ((_REPUTATION$stateRef$ = REPUTATION[stateRef.current._pvpReputation]) === null || _REPUTATION$stateRef$ === void 0 ? void 0 : _REPUTATION$stateRef$.color) || '#888',
      fontSize: 11,
      padding: '0 4px',
      borderRadius: 3,
      marginTop: 2,
      display: 'inline-block',
      background: 'rgba(0,0,0,.4)'
    }
  }, (_REPUTATION$stateRef$2 = REPUTATION[stateRef.current._pvpReputation]) === null || _REPUTATION$stateRef$2 === void 0 ? void 0 : _REPUTATION$stateRef$2.label), ((_stateRef$current31 = stateRef.current) === null || _stateRef$current31 === void 0 ? void 0 : _stateRef$current31._inDuel) && /*#__PURE__*/React.createElement("span", {
    style: {
      color: '#D95C54',
      fontSize: 11,
      fontWeight: 800,
      animation: 'pulse-dot 1s ease-in-out infinite'
    }
  }, "\u2694\uFE0F DUEL")), /* v2.3.3918: the pinned quest card (src/ui/QuestCard.jsx) */ React.createElement(CharacterHud, { rpgState: rpgState, live: stateRef.current }) /* v2.3.6781: the character HUD, top left (src/ui/hud/) */, React.createElement(QuestCard, { rpgState: rpgState, live: stateRef.current }), null /* v2.3.1333: floating zone label retired — the zone name lives in the ZoneHeader rail (GameApp) */, function (_stateRef$current37, _ZONES$nearest$zone) {
    var dd = (_stateRef$current37 = stateRef.current) === null || _stateRef$current37 === void 0 ? void 0 : _stateRef$current37._deathDrops;
    if (!dd || dd.length === 0) return null;
    var active = dd.filter(function (d) {
      return Date.now() < d.expiry;
    });
    if (active.length === 0) return null;
    var nearest = active[0];
    var timeLeft = Math.ceil((nearest.expiry - Date.now()) / 1000);
    var itemCount = nearest.items.reduce(function (s, i) {
      return s + i.qty;
    }, 0);
    return /*#__PURE__*/React.createElement("div", {
      style: {
        position: 'absolute',
        top: 52, /* v2.3.1333: clears the 46px ZoneHeader rail (was 30, under the old text label) */
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 18,
        fontSize: 11,
        fontWeight: 700,
        fontFamily: 'Source Sans 3,sans-serif',
        background: 'rgba(17,25,29,.85)' /* v2.3.1233: was orange .25+blur — tint lives in border/text now */,
        padding: '3px 12px',
        borderRadius: 6,
        border: '1px solid rgba(234,88,12,.5)',
        color: '#ea580c',        animation: timeLeft < 10 ? 'promptPulse 0.5s ease-in-out infinite' : 'none'
      }
    }, "\uD83D\uDC80 ", itemCount, " items scattered in ", ((_ZONES$nearest$zone = ZONES[nearest.zone]) === null || _ZONES$nearest$zone === void 0 ? void 0 : _ZONES$nearest$zone.name) || nearest.zone, " \u2014 ", timeLeft, "s to recover!");
  }(), showPlayerList && /*#__PURE__*/React.createElement(PlayerListPanel, { playerList: playerList, setInspectPlayer: setInspectPlayer, setShowPlayerList: setShowPlayerList }), inspectPlayer && /*#__PURE__*/React.createElement(InspectPlayerPanel, { stateRef: stateRef, inspectPlayer: inspectPlayer, blockedList: blockedList, clanData: clanData, friendsList: friendsList, mutedList: mutedList, setBlockedList: setBlockedList, setFriendsList: setFriendsList, setInspectPlayer: setInspectPlayer, setMutedList: setMutedList, setShowTrade: setShowTrade, setTradeOffer: setTradeOffer, setTradeTarget: setTradeTarget, inspectDash: dashInspectLive(ui2FrameOn()) /* v2.3.6926 */ }), false && ((_stateRef$current40 = stateRef.current) === null || _stateRef$current40 === void 0 ? void 0 : _stateRef$current40.currentZone) === 'frost' && rpgState && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:130 / zIndex:19 — inside + under the
         opaque 28vh dashboard band, so these zone-action buttons were
         unreachable on iPhone.  See src/ui/zLayers.js. */
      bottom: 'calc(var(--dash-h) + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: Z_ABOVE_DASH_PROMPT,
      display: 'flex',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.55)+blur — spec bans backdrop-filter */,
      borderRadius: 10,      border: '1px solid rgba(160,216,240,.2)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      padding: '4px 8px',
      borderRadius: 6,
      border: '1px solid rgba(160,216,240,.3)',
      background: 'rgba(160,216,240,.12)',
      color: '#a0d8f0',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer'
    },
    onClick: function onClick() {
      var S = stateRef.current;
      if (S._snowballCd && Date.now() < S._snowballCd) return;
      var angle = S._aimAngle || S._facingAngle || 0;
      if (!S._snowballs) S._snowballs = [];
      S._snowballs.push({
        x: S.player.x,
        y: S.player.y,
        vx: Math.cos(angle) * SNOWBALL_SPEED,
        vy: Math.sin(angle) * SNOWBALL_SPEED,
        ts: Date.now()
      });
      S._snowballCd = Date.now() + SNOWBALL_CD;
      BT_AUDIO.beep(600, 0.04, 0.06, 'sine');
    }
  }, "\u2744\uFE0F Snowball"), /*#__PURE__*/React.createElement("button", {
    style: {
      padding: '4px 8px',
      borderRadius: 6,
      border: '1px solid rgba(160,216,240,.3)',
      background: 'rgba(160,216,240,.12)',
      color: '#a0d8f0',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer'
    },
    onClick: function onClick() {
      var S = stateRef.current;
      if (!S._snowmen) S._snowmen = [];
      if (S._snowmen.length >= 3) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Max 3 snowmen!', '#D95C54');
        return;
      }
      S._snowmen.push({
        x: S.player.x + (Math.random() - .5) * 30,
        y: S.player.y + 10,
        ts: Date.now(),
        hp: 50
      });
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Snowman placed!', '#a0d8f0');
      BT_AUDIO.beep(500, 0.06, 0.08, 'sine');
    }
  }, "\u26C4 Snowman"), /*#__PURE__*/React.createElement("button", {
    style: {
      padding: '4px 8px',
      borderRadius: 6,
      border: '1px solid rgba(96,165,250,.3)',
      background: (_stateRef$current41 = stateRef.current) !== null && _stateRef$current41 !== void 0 && _stateRef$current41._sled ? 'rgba(96,165,250,.3)' : 'rgba(96,165,250,.12)',
      color: '#60a5fa',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer'
    },
    onClick: function onClick() {
      var S = stateRef.current;
      var R = S.rpg;
      if (S._sled) return;
      var hasWood = Object.entries(R.inventory || {}).filter(function (_ref198) {
        var _ref199 = _slicedToArray(_ref198, 2),
          k = _ref199[0],
          v = _ref199[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref200) {
        var _ref201 = _slicedToArray(_ref200, 2),
          k = _ref201[0],
          v = _ref201[1];
        return s + v;
      }, 0);
      if (hasWood < SLED_WOOD_COST) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + SLED_WOOD_COST + ' wood!', '#D95C54');
        return;
      }
      /* Consume wood */
      var remaining = SLED_WOOD_COST;
      Object.keys(R.inventory).filter(function (k) {
        return k.startsWith('wood_');
      }).forEach(function (k) {
        if (remaining <= 0) return;
        var take = Math.min(R.inventory[k], remaining);
        R.inventory[k] -= take;
        remaining -= take;
        if (R.inventory[k] <= 0) delete R.inventory[k];
      });
      var angle = S._aimAngle || S._facingAngle || 0;
      S._sled = {
        started: Date.now(),
        angle: angle,
        speed: SLED_SPEED_MULT * 2.5
      };
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'SLED!', '#60a5fa');
      BT_AUDIO.beep(400, 0.1, 0.15, 'triangle');
      setRpgState(_objectSpread({}, R));
    }
  }, "\uD83D\uDEF7 Sled (", SLED_WOOD_COST, "w)")), ((_stateRef$current42 = stateRef.current) === null || _stateRef$current42 === void 0 ? void 0 : _stateRef$current42.currentZone) === 'tidal' && rpgState && hasUnlock(rpgState, 'zone_mechanics') && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:130 / zIndex:19 — inside + under the
         opaque 28vh dashboard band, so these zone-action buttons were
         unreachable on iPhone.  See src/ui/zLayers.js. */
      bottom: 'calc(var(--dash-h) + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: Z_ABOVE_DASH_PROMPT,
      display: 'flex',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.55)+blur — spec bans backdrop-filter */,
      borderRadius: 10,      border: '1px solid rgba(52,152,219,.2)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 8px',
      fontSize: 11,
      fontWeight: 700,
      color: '#3498DB'
    }
  }, "\uD83C\uDF0A Tide: ", ((_stateRef$current43 = stateRef.current) === null || _stateRef$current43 === void 0 ? void 0 : _stateRef$current43._tideLevel) > 0.5 ? 'HIGH' : 'LOW', ((_stateRef$current44 = stateRef.current) === null || _stateRef$current44 === void 0 ? void 0 : _stateRef$current44._swimming) && ' · 🏊 Swimming'), !((_stateRef$current45 = stateRef.current) !== null && _stateRef$current45 !== void 0 && _stateRef$current45._raft) ? /*#__PURE__*/React.createElement("button", {
    style: {
      padding: '4px 8px',
      borderRadius: 6,
      border: '1px solid rgba(52,152,219,.3)',
      background: 'rgba(52,152,219,.12)',
      color: '#3498DB',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer'
    },
    onClick: function onClick() {
      var S = stateRef.current;
      var R = S.rpg;
      var hasWood = Object.entries(R.inventory || {}).filter(function (_ref202) {
        var _ref203 = _slicedToArray(_ref202, 2),
          k = _ref203[0],
          v = _ref203[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref204) {
        var _ref205 = _slicedToArray(_ref204, 2),
          k = _ref205[0],
          v = _ref205[1];
        return s + v;
      }, 0);
      if (hasWood < RAFT_WOOD_COST) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + RAFT_WOOD_COST + ' wood!', '#D95C54');
        return;
      }
      var rem = RAFT_WOOD_COST;
      Object.keys(R.inventory).filter(function (k) {
        return k.startsWith('wood_');
      }).forEach(function (k) {
        if (rem <= 0) return;
        var take = Math.min(R.inventory[k], rem);
        R.inventory[k] -= take;
        rem -= take;
        if (R.inventory[k] <= 0) delete R.inventory[k];
      });
      S._raft = true;
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Raft built! Sail across water.', '#3498DB');
      BT_AUDIO.collect();
      setRpgState(_objectSpread({}, R));
    }
  }, "\uD83D\uDEA3 Build Raft (", RAFT_WOOD_COST, "w)") : /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 8px',
      fontSize: 11,
      fontWeight: 700,
      color: '#59BF91'
    }
  }, "\uD83D\uDEA3 Raft ready")), ((_stateRef$current46 = stateRef.current) === null || _stateRef$current46 === void 0 ? void 0 : _stateRef$current46.currentZone) === 'hollows' && rpgState && hasUnlock(rpgState, 'zone_mechanics') && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:130 / zIndex:19 — inside + under the
         opaque 28vh dashboard band, so these zone-action buttons were
         unreachable on iPhone.  See src/ui/zLayers.js. */
      bottom: 'calc(var(--dash-h) + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: Z_ABOVE_DASH_PROMPT,
      display: 'flex',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.55)+blur — spec bans backdrop-filter */,
      borderRadius: 10,      border: '1px solid rgba(234,88,12,.2)'
    }
  }, !((_stateRef$current47 = stateRef.current) !== null && _stateRef$current47 !== void 0 && _stateRef$current47._torch) ? /*#__PURE__*/React.createElement("button", {
    style: {
      padding: '4px 8px',
      borderRadius: 6,
      border: '1px solid rgba(234,88,12,.3)',
      background: 'rgba(234,88,12,.12)',
      color: '#ea580c',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer'
    },
    onClick: function onClick() {
      var S = stateRef.current;
      var R = S.rpg;
      var hasWood = Object.entries(R.inventory || {}).filter(function (_ref206) {
        var _ref207 = _slicedToArray(_ref206, 2),
          k = _ref207[0],
          v = _ref207[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref208) {
        var _ref209 = _slicedToArray(_ref208, 2),
          k = _ref209[0],
          v = _ref209[1];
        return s + v;
      }, 0);
      if (hasWood < TORCH_WOOD_COST) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + TORCH_WOOD_COST + ' wood!', '#D95C54');
        return;
      }
      var rem = TORCH_WOOD_COST;
      Object.keys(R.inventory).filter(function (k) {
        return k.startsWith('wood_');
      }).forEach(function (k) {
        if (rem <= 0) return;
        var take = Math.min(R.inventory[k], rem);
        R.inventory[k] -= take;
        rem -= take;
        if (R.inventory[k] <= 0) delete R.inventory[k];
      });
      S._torch = {
        started: Date.now(),
        radius: TORCH_RADIUS_BASE
      };
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Torch lit! (2 min)', '#ea580c');
      BT_AUDIO.beep(400, 0.08, 0.1, 'triangle');
      setRpgState(_objectSpread({}, R));
    }
  }, "\uD83D\uDD25 Light Torch (", TORCH_WOOD_COST, "w)") : /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 8px',
      fontSize: 11,
      fontWeight: 700,
      color: '#ea580c'
    }
  }, "\uD83D\uDD25 Torch: ", Math.ceil((TORCH_DURATION - (Date.now() - stateRef.current._torch.started)) / 1000), "s"), ((_stateRef$current48 = stateRef.current) === null || _stateRef$current48 === void 0 ? void 0 : _stateRef$current48._echoActive) && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 8px',
      fontSize: 11,
      fontWeight: 700,
      color: '#D95C54'
    }
  }, "\uD83D\uDD0A Echo! 2\xD7 aggro")), false && ((_stateRef$current49 = stateRef.current) === null || _stateRef$current49 === void 0 ? void 0 : _stateRef$current49.currentZone) === 'frost' && rpgState && hasUnlock(rpgState, 'zone_mechanics') && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:125 / zIndex:19 — inside + under the
         opaque 28vh dashboard band, so these zone-action buttons were
         unreachable on iPhone.  See src/ui/zLayers.js. */
      bottom: 'calc(var(--dash-h) + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: Z_ABOVE_DASH_PROMPT,
      display: 'flex',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.55)+blur — spec bans backdrop-filter */,
      borderRadius: 10,      border: '1px solid rgba(140,180,220,.2)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 8,
      border: 'none',
      fontSize: 14,
      cursor: 'pointer',
      background: stateRef.current._snowballCd && Date.now() < stateRef.current._snowballCd ? 'rgba(255,255,255,.05)' : 'rgba(140,180,220,.2)',
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    },
    title: "Throw Snowball",
    onClick: function onClick() {
      var S = stateRef.current;
      if (S._snowballCd && Date.now() < S._snowballCd) return;
      var angle = S._aimAngle || S._facingAngle || 0;
      if (!S._snowballs) S._snowballs = [];
      S._snowballs.push({
        x: S.player.x,
        y: S.player.y,
        vx: Math.cos(angle) * SNOWBALL_SPEED,
        vy: Math.sin(angle) * SNOWBALL_SPEED,
        ts: Date.now()
      });
      S._snowballCd = Date.now() + SNOWBALL_CD;
      BT_AUDIO.beep(600, 0.04, 0.06, 'sine');
    }
  }, "\u2744\uFE0F"), /*#__PURE__*/React.createElement("button", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 8,
      border: 'none',
      fontSize: 14,
      cursor: 'pointer',
      background: 'rgba(140,180,220,.2)',
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    },
    title: 'Build Snowman (disabled)',
    onClick: function onClick() {
      /* v2.3.224: snow auto-collection retired; button is a no-op
         until a non-placeholder resource is wired in. */
      return;
      /* eslint-disable no-unreachable -- reference impl kept for future wiring */
      var _R$inventory;
      var S = stateRef.current,
        R = S.rpg;
      /* Snow collected from frost zone sand tiles — stored as inventory */
      var snowCount = ((_R$inventory = R.inventory) === null || _R$inventory === void 0 ? void 0 : _R$inventory.snow) || 0;
      if (snowCount < SNOWMAN_SNOW_COST) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + SNOWMAN_SNOW_COST + ' snow (have ' + snowCount + ')', '#a0d8f0');
        return;
      }
      R.inventory.snow -= SNOWMAN_SNOW_COST;
      if (R.inventory.snow <= 0) delete R.inventory.snow;
      if (!S._snowmen) S._snowmen = [];
      S._snowmen.push({
        x: S.player.x + 20,
        y: S.player.y,
        ts: Date.now(),
        hp: 50
      });
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Snowman built!', '#a0d8f0');
      BT_AUDIO.collect();
      setRpgState(_objectSpread({}, R));
    }
  }, "\u26C4"), /*#__PURE__*/React.createElement("button", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 8,
      border: 'none',
      fontSize: 14,
      cursor: 'pointer',
      background: stateRef.current._sled ? 'rgba(96,165,250,.3)' : 'rgba(140,180,220,.2)',
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    },
    title: stateRef.current._hasSled ? 'Ride Sled' : 'Craft Sled (' + SLED_WOOD_COST + ' wood)',
    onClick: function onClick() {
      var S = stateRef.current,
        R = S.rpg;
      if (S._sled) return; /* already sledding */
      if (!S._hasSled) {
        /* Craft sled */
        var woodCount = Object.entries(R.inventory || {}).filter(function (_ref210) {
          var _ref211 = _slicedToArray(_ref210, 2),
            k = _ref211[0],
            v = _ref211[1];
          return k.startsWith('wood_') && v > 0;
        }).reduce(function (s, _ref212) {
          var _ref213 = _slicedToArray(_ref212, 2),
            k = _ref213[0],
            v = _ref213[1];
          return s + v;
        }, 0);
        if (woodCount < SLED_WOOD_COST) {
          pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + SLED_WOOD_COST + ' wood (have ' + woodCount + ')', '#a0d8f0');
          return;
        }
        var remaining = SLED_WOOD_COST;
        Object.keys(R.inventory).filter(function (k) {
          return k.startsWith('wood_');
        }).forEach(function (k) {
          if (remaining <= 0) return;
          var take = Math.min(R.inventory[k], remaining);
          R.inventory[k] -= take;
          remaining -= take;
          if (R.inventory[k] <= 0) delete R.inventory[k];
        });
        S._hasSled = true;
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Sled crafted!', '#60a5fa');
        BT_AUDIO.collect();
        setRpgState(_objectSpread({}, R));
      } else {
        /* Ride sled */
        var angle = S._aimAngle || S._facingAngle || 0;
        S._sled = {
          started: Date.now(),
          angle: angle,
          speed: SPEED * SLED_SPEED_MULT
        };
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'WHOOSH!', '#60a5fa');
        BT_AUDIO.beep(400, 0.1, 0.15, 'triangle');
      }
    }
  }, "\uD83D\uDEF7")), ((_stateRef$current50 = stateRef.current) === null || _stateRef$current50 === void 0 ? void 0 : _stateRef$current50.currentZone) === 'tidal' && rpgState && hasUnlock(rpgState, 'zone_mechanics') && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:125 / zIndex:19 — inside + under the
         opaque 28vh dashboard band, so these zone-action buttons were
         unreachable on iPhone.  See src/ui/zLayers.js. */
      bottom: 'calc(var(--dash-h) + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: Z_ABOVE_DASH_PROMPT,
      display: 'flex',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.55)+blur — spec bans backdrop-filter */,
      borderRadius: 10,      border: '1px solid rgba(52,152,219,.2)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      fontSize: 11,
      color: '#3498DB',
      fontWeight: 700,
      padding: '0 6px'
    }
  }, "\uD83C\uDF0A ", stateRef.current._tideLevel > 0.7 ? 'HIGH' : stateRef.current._tideLevel < 0.3 ? 'LOW' : 'MID', " tide"), /*#__PURE__*/React.createElement("button", {
    style: {
      height: 32,
      padding: '0 10px',
      borderRadius: 8,
      border: 'none',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer',
      background: stateRef.current._raft ? 'rgba(61,220,151,.2)' : 'rgba(52,152,219,.2)',
      color: stateRef.current._raft ? '#59BF91' : '#3498DB'
    },
    onClick: function onClick() {
      var S = stateRef.current,
        R = S.rpg;
      if (S._raft) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Already have a raft!', '#3498DB');
        return;
      }
      var woodCount = Object.entries(R.inventory || {}).filter(function (_ref214) {
        var _ref215 = _slicedToArray(_ref214, 2),
          k = _ref215[0],
          v = _ref215[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref216) {
        var _ref217 = _slicedToArray(_ref216, 2),
          k = _ref217[0],
          v = _ref217[1];
        return s + v;
      }, 0);
      if (woodCount < RAFT_WOOD_COST) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + RAFT_WOOD_COST + ' wood', '#D95C54');
        return;
      }
      var rem = RAFT_WOOD_COST;
      Object.keys(R.inventory).filter(function (k) {
        return k.startsWith('wood_');
      }).forEach(function (k) {
        if (rem <= 0) return;
        var t = Math.min(R.inventory[k], rem);
        R.inventory[k] -= t;
        rem -= t;
        if (R.inventory[k] <= 0) delete R.inventory[k];
      });
      S._raft = true;
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Raft built!', '#3498DB');
      BT_AUDIO.collect();
      setRpgState(_objectSpread({}, R));
    }
  }, stateRef.current._raft ? '🚣 Raft Ready' : '🪵 Build Raft (' + RAFT_WOOD_COST + ' wood)')), ((_stateRef$current51 = stateRef.current) === null || _stateRef$current51 === void 0 ? void 0 : _stateRef$current51.currentZone) === 'hollows' && rpgState && hasUnlock(rpgState, 'zone_mechanics') && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      /* v2.3.1205: was bottom:125 / zIndex:19 — inside + under the
         opaque 28vh dashboard band, so these zone-action buttons were
         unreachable on iPhone.  See src/ui/zLayers.js. */
      bottom: 'calc(var(--dash-h) + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: Z_ABOVE_DASH_PROMPT,
      display: 'flex',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.55)+blur — spec bans backdrop-filter */,
      borderRadius: 10,      border: '1px solid rgba(121,85,72,.2)'
    }
  }, stateRef.current._torch && function () {
    var pct = Math.max(0, 1 - (Date.now() - stateRef.current._torch.started) / TORCH_DURATION);
    return /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: '#ea580c',
        fontWeight: 700,
        padding: '0 6px',
        display: 'flex',
        alignItems: 'center'
      }
    }, "\uD83D\uDD25 ", Math.ceil(pct * 100), "%");
  }(), /*#__PURE__*/React.createElement("button", {
    style: {
      height: 32,
      padding: '0 10px',
      borderRadius: 8,
      border: 'none',
      fontSize: 11,
      fontWeight: 700,
      cursor: 'pointer',
      background: stateRef.current._torch ? 'rgba(255,255,255,.05)' : 'rgba(234,88,12,.2)',
      color: stateRef.current._torch ? 'rgba(255,255,255,.3)' : '#ea580c'
    },
    onClick: function onClick() {
      var S = stateRef.current,
        R = S.rpg;
      if (S._torch) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Torch already lit!', '#ea580c');
        return;
      }
      var woodCount = Object.entries(R.inventory || {}).filter(function (_ref218) {
        var _ref219 = _slicedToArray(_ref218, 2),
          k = _ref219[0],
          v = _ref219[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref220) {
        var _ref221 = _slicedToArray(_ref220, 2),
          k = _ref221[0],
          v = _ref221[1];
        return s + v;
      }, 0);
      if (woodCount < TORCH_WOOD_COST) {
        pushDmgPopup(S, S.player.x, S.player.y - 30, 'Need ' + TORCH_WOOD_COST + ' wood', '#D95C54');
        return;
      }
      var rem = TORCH_WOOD_COST;
      Object.keys(R.inventory).filter(function (k) {
        return k.startsWith('wood_');
      }).forEach(function (k) {
        if (rem <= 0) return;
        var t = Math.min(R.inventory[k], rem);
        R.inventory[k] -= t;
        rem -= t;
        if (R.inventory[k] <= 0) delete R.inventory[k];
      });
      S._torch = {
        started: Date.now(),
        radius: TORCH_RADIUS_BASE
      };
      pushDmgPopup(S, S.player.x, S.player.y - 30, 'Torch lit!', '#ea580c');
      BT_AUDIO.beep(400, 0.06, 0.08, 'triangle');
      setRpgState(_objectSpread({}, R));
    }
  }, stateRef.current._torch ? '🔥 Lit' : '🪵 Light Torch (' + TORCH_WOOD_COST + ' wood)'), !stateRef.current._torch && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'rgba(255,255,255,.3)',
      padding: '0 4px',
      display: 'flex',
      alignItems: 'center'
    }
  }, "\u26A0\uFE0F Dark! Monsters hear you.")), showEmotes && /*#__PURE__*/React.createElement(EmotePanel, { sendEmote: sendEmote, onClose: function () { setShowEmotes(false); } /* v2.3.3391 */, sendMove: sendMove, movesOn: movesLive(stateRef.current) /* v2.3.3392 */ }),
  /* v2.3.3107: No man's land's skull and number over the middle of the band;
     a tap says what it means (the owner: "instead of the top bar") */
  React.createElement(DeathCard, { stateRef: stateRef }),   /* v2.3.3817: the death card (game/deathCard.js) */
  React.createElement(NmlBadge, { stateRef: stateRef }),   /* v2.3.3629: beside the minimap's name plate; v2.3.3765: the pill moved to the top bar (ZoneHeader, NmlPill), this keeps the red line along the band */
  /* v2.3.3253: the small window a tap or a stray shot raises about a player
     you could fight there (game/nmlAsk.js), portalled to the top of the
     screen, under the minimap */
  React.createElement(NmlAskCard, { stateRef: stateRef }), /* v2.3.2051 (owner: "Yeah replace it"): the building-side town shop is
     RETIRED -- both the "Open Shop" prompt and the ShopPanel it opened.
     Shopkeeper Bro does this job now, and does it server-side: the old
     panel credited coins and edited the bag in the CLIENT and then told
     the server, which is the same self-credit shape the marketplace note
     calls free duplication for anyone with devtools.
     Its three consumables were not dropped with it -- traps, whetstones
     and antidotes are staples on his list at the SAME prices (shop.js
     SHOP.STAPLES), because this shop was their only source and deleting
     it without them would have removed them from the game rather than
     moved them. */
    null, /* v2.3.2617 (owner: "get rid of the vendor pop up button after you
       tap it because it's staying on even when you're in the vendor
       marketplace menus"): the prompt is gated on buildingPanel as well as
       proximity.  It was gated on PROXIMITY ALONE, and entering a building
       does not move you -- enterBuilding() (src/game/interactions.js) sets
       the panel and never touches S.nearBuilding, so the door you are
       standing at stays "near" for as long as the panel is open.  The prompt
       therefore survived its own tap, and because it is z35 fixed while the
       panel is .bt-inspect z32 (zLayers.js), it survived ON TOP of the
       marketplace the tap had just opened.
       NOT a z-index fix: dropping it under the panel would leave a pulsing
       "Enter VENDOR" button live behind the menus and still showing wherever
       the panel does not cover it.  The owner asked for it to go away once
       tapped, so it stops rendering. Walking away and back re-arms it
       normally -- nearBuilding is untouched, which keeps the desktop E key
       (desktopControls.js) and the mayor_1 visitedBuildings counter honest. */
    /* v2.3.4105: v2.3.3868's "E  Talk to <name>" in the door prompt's place
       is gone -- E never talks, so at a door the button is ALWAYS the
       door's, whoever stands beside it (the owner: "Make talking to a npc
       player and entering a building always two different things").  A tap
       or a click on the person talks. */
    buildingPanel === null && (nearBuilding !== null && BUILDINGS[nearBuilding] || nearBuilding === null && nearHall && WHEEL_HALLS[nearHall]) && /*#__PURE__*/React.createElement("button", {
    className: "bt-interact-prompt",
    ref: placeOverHead(stateRef),   /* v2.3.4303: over the bro's head */
    /* v2.3.3066: or a Wheel hall's door (the Guild Hall, the Post Office, the
       Sheriff's Office): the same button, its own picture and name */
    "data-enter-hall": nearBuilding === null ? nearHall : undefined,
    /* v2.3.3032: a Wheel door's name is the name on its sign -- GENERAL STORE,
       AUCTION HOUSE -- longer than the old town's labels, and a one-line pill
       that long ran under the JUMP button (v2.3.3017) at the right of the
       band.  So: the word "Enter" over the name, in the free stretch between
       the bell and the jump button (centred a little left of the prompt's
       usual slot), never wider than that stretch. */
    style: nearDoorLabel ? { left: 'calc(50% - 10px)', display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', lineHeight: 1.15, textAlign: 'left' } : undefined,
    /* ═══ v2.3.2617: ONE CLICK, NOT touchstart + THE MOUSEDOWN THAT FOLLOWS ═══
       This opened on `onTouchStart` AND `onMouseDown`, and on a phone BOTH
       fire for one finger: React 18 registers touchstart PASSIVELY, so the
       `e.preventDefault()` these two handlers used to call could not suppress
       the compatibility mouse events (TRAPS §78 records the same primitive
       eating the shield button -- raised on touchstart, dropped again on the
       mousedown behind it).
       While the prompt stayed up after its own tap that was survivable: the
       second event landed back on the prompt and re-entered the same
       building, which is a no-op.  Hiding the prompt (the gate above) takes
       that absorber away -- the compatibility mousedown/click then fall
       through to whatever is newly underneath, which is the .bt-inspect
       BACKDROP of the panel the tap just opened, whose onClick closes it.
       Measured at 390x844: touchstart@bt-interact-prompt, then
       mousedown@bt-inspect, click@bt-inspect, and the vendor panel was shut
       again before it ever painted.  (It survived at 360x640 only because the
       prompt's centre happens to fall on the CARD there, which stops
       propagation -- the same tap, two geometries, two outcomes.)
       So the gesture ends on `onClick`: the LAST event of the tap, one per
       finger on touch and mouse alike, with nothing following it to fall
       through.  This is tapDismiss.js's rule ("dismissing on pointerdown
       unmounts the surface before the browser dispatches the synthesised
       click, and that click then lands on whatever is underneath") applied to
       the control that does the unmounting.  Safe because PixiJS's
       autoPreventDefault is off for exactly this reason (pixiApp.js) -- the
       synthesised click is not suppressed here.
       Cost: the panel opens on release rather than on press, ~50-300ms later
       on mobile.  That is the trade tapDismiss took, and a door is not a
       combat control. */
    onClick: function onClick(e) {
      e.preventDefault();
      enterBuilding();
    }
  }, stateRef.current._isDesktop && /*#__PURE__*/React.createElement("kbd", {
    style: {
      background: 'rgba(255,255,255,.2)',
      padding: '1px 5px',
      borderRadius: 3,
      fontSize: 11,
      marginRight: 4
    }
  }, "E"), (nearBuilding !== null ? BUILDINGS[nearBuilding].iconSrc : WHEEL_HALLS[nearHall].icon) ? /*#__PURE__*/React.createElement("img", {
    /* v2.3.1224: UI Bible building icon (bldg-*) in the enter prompt;
       falls back to the emoji when iconSrc is absent.
       v2.3.3522: at a Wheel door, the picture the maps wear for that building
       (data/wheelBuildingDoors.js WHEEL_BUILDING_ICONS -- the same files, but
       the Land Office's own parchment map where it borrowed the Feed & Seed's
       barn), so the door and the map agree */
    src: (nearDoorLabel && stateRef.current._nearWheelBuilding && wheelBuildingIcon(stateRef.current._nearWheelBuilding.id))
      || (nearBuilding !== null ? BUILDINGS[nearBuilding].iconSrc : WHEEL_HALLS[nearHall].icon),
    alt: "",
    draggable: false,
    style: {
      width: 16,
      height: 16,
      objectFit: 'contain',
      verticalAlign: '-3px',
      marginRight: 3
    }
  }) : nearBuilding !== null ? BUILDINGS[nearBuilding].icon : WHEEL_HALLS[nearHall].emoji, nearDoorLabel ? /*#__PURE__*/React.createElement("span", {
    style: { display: 'block' }
  }, /*#__PURE__*/React.createElement("span", {
    style: { display: 'block', fontSize: 9, letterSpacing: '.08em', textTransform: 'uppercase', opacity: .7 }
  }, " " + ((stateRef.current._nearWheelBuilding && stateRef.current._nearWheelBuilding.verb) || 'Enter') + " "   /* v2.3.3899: "Read" at the noticeboard */), /*#__PURE__*/React.createElement("span", {
    style: { display: 'block' }
  }, nearDoorLabel)) : " Enter ", nearDoorLabel ? null : nearBuilding !== null ? BUILDINGS[nearBuilding].label : WHEEL_HALLS[nearHall].title), nearShutDoor && buildingPanel === null && /*#__PURE__*/React.createElement("div", {
    /* ═══ v2.3.3032: A SHUT DOOR SAYS SO ═══
       The Wheel's Town Hall has Mayor Bro; four plots have no building behind
       them yet (the sheriff's, the hotel, the post office, the guild hall --
       plan.js "(new: ...)").  Standing at one says it is shut, quietly, so a
       player does not take the door for broken.  Not a button: nothing to
       press, and it takes no touch. */
    className: "bt-interact-prompt",
    "data-wheel-shut-door": nearShutDoor,
    style: {
      pointerEvents: 'none',
      animation: 'none',
      cursor: 'default',
      whiteSpace: 'normal',
      textAlign: 'center',
      left: 'calc(50% - 10px)',
      maxWidth: 164,
      padding: '6px 10px',
      lineHeight: 1.25,
      background: 'rgba(17,25,29,.88)',
      borderColor: 'rgba(255,255,255,.3)',
      color: 'rgba(255,255,255,.82)',
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: { fontWeight: 800 }
  }, (stateRef.current._nearWheelBuilding && stateRef.current._nearWheelBuilding.name) || 'Closed'), /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 11, opacity: .85 }
  }, "Shut for now")), ((_stateRef$current52 = stateRef.current) === null || _stateRef$current52 === void 0 ? void 0 : _stateRef$current52._nearHouse) && /*#__PURE__*/React.createElement("button", {
    className: "bt-interact-prompt",
    style: {
      bottom: 140,
      background: 'rgba(89,191,145,.85)'
    },
    /* v2.3.3407: onClick, not onTouchStart -- a mouse never fires a
       touchstart, so on a computer this button did nothing (E did, from
       desktopControls); one click is the tap on both (v2.3.2617's rule) */
    onClick: function onClick(e) {
      e.preventDefault();
      /* v2.3.3539: the E key's sleep, one road (it asks the worker when the
         worker rests, game/rest.js) -- this was a copy of it */
      _desktopSleep();
    },
    onMouseDown: function onMouseDown(e) {
      return e.preventDefault();
    }
  }, stateRef.current._isDesktop && /*#__PURE__*/React.createElement("kbd", {
    style: {
      background: 'rgba(255,255,255,.2)',
      padding: '1px 5px',
      borderRadius: 3,
      fontSize: 11,
      marginRight: 4
    }
  }, "E"), "\uD83D\uDE34 Sleep (Restore All + Well Rested Buff)"), ((_stateRef$current53 = stateRef.current) === null || _stateRef$current53 === void 0 ? void 0 : _stateRef$current53._nearWorkshop) && !showDungeonCreator && /*#__PURE__*/React.createElement("button", {
    className: "bt-interact-prompt",
    style: {
      bottom: 140,
      background: 'rgba(130,80,220,.85)'
    },
    onClick: function onClick(e) {
      e.preventDefault();
      setShowDungeonCreator(true);
      if (!dungeonCreator) setDungeonCreator(createDefaultDungeonConfig());
      BT_AUDIO.enterBuilding();
    },
    onTouchStart: function onTouchStart(e) {
      e.preventDefault();
      setShowDungeonCreator(true);
      if (!dungeonCreator) setDungeonCreator(createDefaultDungeonConfig());
      BT_AUDIO.enterBuilding();
    }
  }, stateRef.current._isDesktop && /*#__PURE__*/React.createElement("kbd", {
    style: {
      background: 'rgba(255,255,255,.2)',
      padding: '1px 5px',
      borderRadius: 3,
      fontSize: 11,
      marginRight: 4
    }
  }, "E"), "\uD83C\uDFD7\uFE0F Dungeon Workshop"), nearWheelDoor && !((_stateRef$current53 = stateRef.current) !== null && _stateRef$current53 !== void 0 && _stateRef$current53._serverDungeon) && /*#__PURE__*/React.createElement("button", {
    /* ═══ v2.3.3016: THE WHEEL'S DUNGEONS ═══
       At a land's landmark -- the Great Cave, the Foundry Dome, the Buried
       City -- this opens the dungeon behind it (game/wheelDungeons.js), the
       Workshop's button's place and shape in the land's own light. */
    className: "bt-interact-prompt",
    "data-wheel-door": nearWheelDoor,
    style: {
      /* the interact prompt's own slot, above the band and below the two
         joystick discs -- NOT the Workshop's `bottom: 140`, which sits on
         the sprint button beside the left disc (v2.3.3006) -- riding the
         sheet as the controls do (ShieldButton.jsx ctlBottom), and nudged
         right of the bell beside the left disc */
      bottom: 'calc(var(--sheet-h, var(--dash-h)) + 24px)',   /* v2.3.3629: no man's land's badge is up by the minimap now (it lifted this over the band's middle, v2.3.3107) */
      left: 'calc(50% + 24px)',
      background: 'rgba(28,92,120,.9)',
      border: '1px solid rgba(160,230,255,.55)'
    },
    onClick: function onClick(e) {
      e.preventDefault();
      enterWheelDungeon(stateRef.current, nearWheelDoor);
    },
    onTouchStart: function onTouchStart(e) {
      e.preventDefault();
      enterWheelDungeon(stateRef.current, nearWheelDoor);
    }
  }, stateRef.current._isDesktop && /*#__PURE__*/React.createElement("kbd", {
    style: {
      background: 'rgba(255,255,255,.2)',
      padding: '1px 5px',
      borderRadius: 3,
      fontSize: 11,
      marginRight: 4
    }
  }, "E"), "\u2694\uFE0F Enter " + ((stateRef.current._nearWheelDoor && stateRef.current._nearWheelDoor.name) || 'the dungeon'),
  /* v2.3.3573: a party dungeon (the Goo Grotto: level 16, built for three)
     says so under its name, so nobody walks in alone unwarned */
  wheelDungeonDoorLine(stateRef.current, nearWheelDoor) && /*#__PURE__*/React.createElement("span", {
    "data-door-line": "1",
    style: { display: 'block', fontSize: 10.5, fontWeight: 600, opacity: 0.9, marginTop: 1 }
  }, wheelDungeonDoorLine(stateRef.current, nearWheelDoor))),
  /* v2.3.3136: the bed you stand at on your farm, its next step as a button
     (and the seed it plants) -- ui/mobile/FarmBedPrompt.jsx.  v2.3.7300 (card
     PRM): what is open, for the prompt layer to stand aside (game/promptLayer.js
     promptHidden: a card, a trade, a window; the menu review's 183, 188, 189) */
  /*#__PURE__*/React.createElement(FarmBedPrompt, { stateRef: stateRef, hide: { window: _anyPanelOpen, building: buildingPanel !== null, petHouse: !!showPetHouse, card: !!inspectPlayer, trade: !!(trade2 || incomingTrade || showTrade), duel: !!duelRequest } }),
  ((_stateRef$current54 = stateRef.current) === null || _stateRef$current54 === void 0 ? void 0 : _stateRef$current54._nearPetHouse) && !showPetHouse && /*#__PURE__*/React.createElement("button", {
    className: "bt-interact-prompt",
    style: {
      bottom: mktMode !== 'orders' && (_stateRef$current55 = stateRef.current) !== null && _stateRef$current55 !== void 0 && _stateRef$current55._nearWorkshop ? 175 : 140,
      background: 'rgba(234,88,12,.85)'
    },
    /* v2.3.3120: the Pet House opens the Pets page (dash/PetsPanel.jsx) when
       the worker keeps the pets record -- one page for your pets, not two
       that disagree; against an old worker, the old Pet House as before */
    onClick: function onClick(e) {
      e.preventDefault();
      if (stateRef.current && stateRef.current._serverCaps && stateRef.current._serverCaps.petbook) dashboardPanelBus.open('pets');
      else setShowPetHouse(true);
      BT_AUDIO.enterBuilding();
    },
    onTouchStart: function onTouchStart(e) {
      e.preventDefault();
      if (stateRef.current && stateRef.current._serverCaps && stateRef.current._serverCaps.petbook) dashboardPanelBus.open('pets');
      else setShowPetHouse(true);
      BT_AUDIO.enterBuilding();
    }
  }, stateRef.current._isDesktop && /*#__PURE__*/React.createElement("kbd", {
    style: {
      background: 'rgba(255,255,255,.2)',
      padding: '1px 5px',
      borderRadius: 3,
      fontSize: 11,
      marginRight: 4
    }
  }, "E"), "\uD83D\uDC3E Pet House"), ((_stateRef$current56 = stateRef.current) === null || _stateRef$current56 === void 0 ? void 0 : _stateRef$current56._nearHouse) && !showFurniture && /*#__PURE__*/React.createElement("button", {
    className: "bt-interact-prompt",
    style: {
      bottom: 175,
      background: 'rgba(139,105,20,.85)'
    },
    /* v2.3.3407: the click alone -- a touchstart twin opened the workshop on
       the press and the click behind it opened it again (the door sound
       twice), on the very surface v2.3.2617's rule is about */
    onClick: function onClick(e) {
      e.preventDefault();
      setShowFurniture(true);
      BT_AUDIO.enterBuilding();
    }
  }, "\uD83E\uDE91 Furniture Workshop"), /* v2.3.2245: the mid-screen harvest shell (#bt-node-prompt, the painted brass-on-navy pill that followed the node) is GONE -- the right button reads HARVEST when a resource is in reach and starts the harvest on a tap (bS in the touch effect). */ null, /*#__PURE__*/React.createElement(ExtractionSwipeLayer, {
    stateRef: stateRef,
    onSuccess: _succeedExtraction
  }), /* v2.3.1235: removed a literal "e.preventDefault();" STRING child —
     leaked into the JSX as visible text by a botched v2.3.1162 edit and
     rendered into the world overlay ever since (caught by a DOM-text QA
     probe; it sat right after the zone label in innerText). */
  function (_R$lifeSkills5, _R$lifeSkills6) {
    var S = stateRef.current;
    var R = S === null || S === void 0 ? void 0 : S.rpg;
    if (!R || (S === null || S === void 0 ? void 0 : S.currentZone) === 'town') return null;
    var wcLvl = ((_R$lifeSkills5 = R.lifeSkills) === null || _R$lifeSkills5 === void 0 || (_R$lifeSkills5 = _R$lifeSkills5.woodcutting) === null || _R$lifeSkills5 === void 0 ? void 0 : _R$lifeSkills5.level) || 0;
    if (wcLvl < 15) return null;
    /* Find best cookable recipe the player can make */
    var cookLvl = ((_R$lifeSkills6 = R.lifeSkills) === null || _R$lifeSkills6 === void 0 || (_R$lifeSkills6 = _R$lifeSkills6.cooking) === null || _R$lifeSkills6 === void 0 ? void 0 : _R$lifeSkills6.level) || 1;
    var inv = R.inventory || {};
    /* v2.3.3130: on a worker with caps.meals a cook MAKES the dish, and the
       field's one button cooks MEALS only -- it picks for you, and picking the
       last recipe would now brew a tonic out of herbs you meant for bread.
       Brews are made at the Cookhouse.  An old worker keeps the old three. */
    var _fieldMeals = !!(S._serverCaps && S._serverCaps.meals);
    /* ...and only rows the worker has (caps.cookRows, CookPanel's rule) */
    var _fieldRows = S._serverCaps && typeof S._serverCaps.cookRows === 'number' ? S._serverCaps.cookRows : 3;
    var available = COOKING_RECIPES.filter(function (r, ri) {
      if (cookLvl < r.cookLvl) return false;
      if (_fieldMeals && ri >= _fieldRows) return false;
      if (_fieldMeals ? !(DATA.dishFor(r.makes) && (DATA.dishFor(r.makes).slot === 'meal' || DATA.dishFor(r.makes).slot === 'now')) : !r.buff) return false;
      return Object.entries(r.ingredients).every(function (_ref230) {
        var _ref231 = _slicedToArray(_ref230, 2),
          type = _ref231[0],
          count = _ref231[1];
        var total = Object.entries(inv).filter(function (_ref232) {
          var _ref233 = _slicedToArray(_ref232, 2),
            k = _ref233[0],
            v = _ref233[1];
          return k.includes(type) && v > 0;
        }).reduce(function (s, _ref234) {
          var _ref235 = _slicedToArray(_ref234, 2),
            k = _ref235[0],
            v = _ref235[1];
          return s + v;
        }, 0);
        return total >= count;
      });
    });
    if (available.length === 0) return null;
    var best = available[available.length - 1]; /* highest tier available */
    return React.createElement('button', {
      className: 'bt-interact-prompt',
      style: {
        bottom: 175,
        background: 'rgba(200,100,20,.85)'
      },
      /* v2.3.3407: onClick, not onTouchStart -- a mouse never fires a
         touchstart, so on a computer the field cook could not be pressed at
         all; one click is the tap on both (v2.3.2617's rule) */
      onClick: function onClick(e) {
        e.preventDefault();
        /* Server-authoritative cooking recipe in MP -- see the cooking
           panel onClick (~line 18989) for the predict + sync flow.
           Recipe index resolved by indexOf since `best` is one of the
           filtered COOKING_RECIPES entries. */
        /* v2.3.2077: see the eat_request note above -- same flag, same
           hole. Cooking happens at a campfire, and a campfire in town is the
           obvious place to cook. */
        if (S.channel) {
          var _recipeIdx = COOKING_RECIPES.indexOf(best);
          if (_recipeIdx >= 0) {
            try { act('cook_recipe', _fieldMeals ? { recipeIdx: _recipeIdx, carry: true } : { recipeIdx: _recipeIdx }); } catch (e2) {}   /* v2.3.5192: through the action door (actions.js) */
          }
        }
        /* Consume ingredients */
        Object.entries(best.ingredients).forEach(function (_ref236) {
          var _ref237 = _slicedToArray(_ref236, 2),
            type = _ref237[0],
            count = _ref237[1];
          var remaining = count;
          Object.keys(R.inventory || {}).forEach(function (k) {
            if (remaining <= 0 || !k.includes(type)) return;
            var take = Math.min(R.inventory[k], remaining);
            R.inventory[k] -= take;
            remaining -= take;
            if (R.inventory[k] <= 0) delete R.inventory[k];
          });
        });
        /* v2.3.3130: the meal goes in the bag (the worker echoes it); the old
           instant buff is predicted only in front of an old worker. */
        if (_fieldMeals && best.makes) {
          if (!R.inventory) R.inventory = {};
          R.inventory[best.makes] = (Math.floor(Number(R.inventory[best.makes]) || 0)) + 1;
        }
        /* Apply buff */
        var dur = _fieldMeals ? 0 : (best.duration || 0) * 1000;
        if (!_fieldMeals && best.buff === 'heal') R.hp = Math.min(R.maxHp, R.hp + best.power);
        if (!_fieldMeals && best.buff === 'regen') S._regenBuff = Date.now() + dur;
        if (!_fieldMeals && best.buff === 'resist') S._resistBuff = Date.now() + dur;
        /* v2.3.2058: cleared with the timer -- a meal states its own
             magnitude (the 1.20 fallback), it must not inherit a Fury
             Tonic's x2 that is still ticking. Mirrors the server's
             `delete ps._buffs.damageMul` in cooking.js. */
        if (!_fieldMeals && best.buff === 'damage') { S._dmgBuffMul = 0; S._dmgBuff = Date.now() + dur; }
        if (!_fieldMeals && best.buff === 'all') {
          S._dmgBuffMul = 0;   /* v2.3.2058: see above */
          S._spdBuffMul = 0;   /* v2.3.2062: nor a Swift Draught's x1.5 */
          S._dmgBuff = Date.now() + dur;
          S._spdBuff = Date.now() + dur;
          S._hpBuff = Date.now() + dur;
          S._manaBuff = Date.now() + dur;
        }
        addLifeSkillXp(R.lifeSkills, 'cooking', best.tier * 25);
        pushDmgPopup(S, S.player.x, S.player.y - 30, _fieldMeals ? '+1 ' + best.name : best.name + '!', '#ea580c');
        BT_AUDIO.collect();
        setRpgState(_objectSpread({}, R));
        try {
          localStorage.setItem('bt_rpg', JSON.stringify(R));
        } catch (e) {}
      },
      onMouseDown: function onMouseDown(e) {
        return e.preventDefault();
      }
    }, '🔥 Cook ' + best.name + ' (Field)');
  }(), function (_ZONES$S$currentZone14, _React2) {
    var S = stateRef.current;
    var R = S === null || S === void 0 ? void 0 : S.rpg;
    if (!R || (S === null || S === void 0 ? void 0 : S.currentZone) === 'town') return null;
    /* v2.3.3016: not in a zone of other zones' monsters -- the Wheel, or one
       of its dungeons, whose arena carries its land's element: the Great
       Cave is "stone", and the old Deep Hollows' torch and echo came up over
       the controls there, for a darkness the arena does not have */
    if (ZONES[S.currentZone] && ZONES[S.currentZone].homes) return null;
    var zElem = (_ZONES$S$currentZone14 = ZONES[S.currentZone]) === null || _ZONES$S$currentZone14 === void 0 ? void 0 : _ZONES$S$currentZone14.element;
    var inv = R.inventory || {};
    var buttons = [];

    /* ── FROZEN SHORE actions ── (UI disabled per user request; underlying
       _snowballs / _snowmen / _sled physics still in the game loop in case
       we re-enable.  Flip the false back to enable.) */
    if (false && zElem === 'frost') {
      /* Throw Snowball */
      var canSnowball = !S._snowballCd || Date.now() > S._snowballCd;
      buttons.push(React.createElement('button', {
        key: 'snowball',
        style: {
          padding: '6px 12px',
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 700,
          cursor: 'pointer',
          background: canSnowball ? 'rgba(160,216,240,.2)' : 'rgba(255,255,255,.05)',
          border: canSnowball ? '1px solid rgba(160,216,240,.4)' : '1px solid rgba(255,255,255,.08)',
          color: canSnowball ? '#a0d8f0' : 'rgba(255,255,255,.3)'
        },
        onClick: function onClick() {
          if (!canSnowball) return;
          S._snowballCd = Date.now() + SNOWBALL_CD;
          var angle = S._aimAngle || Math.atan2(S.stickY || 0, S.stickX || 1);
          if (!S._snowballs) S._snowballs = [];
          S._snowballs.push({
            x: S.player.x,
            y: S.player.y,
            vx: Math.cos(angle) * SNOWBALL_SPEED,
            vy: Math.sin(angle) * SNOWBALL_SPEED,
            ts: Date.now()
          });
          BT_AUDIO.beep(600, 0.04, 0.06, 'sine');
        }
      }, '❄️ Snowball'));

      /* Build Snowman — costs 5 snow (sand tiles give snow when gathered in frost) */
      var snowCount = inv.snow || 0;
      buttons.push(React.createElement('button', {
        key: 'snowman',
        style: {
          padding: '6px 12px',
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 700,
          cursor: 'pointer',
          background: snowCount >= SNOWMAN_SNOW_COST ? 'rgba(160,216,240,.2)' : 'rgba(255,255,255,.05)',
          border: snowCount >= SNOWMAN_SNOW_COST ? '1px solid rgba(160,216,240,.4)' : '1px solid rgba(255,255,255,.08)',
          color: snowCount >= SNOWMAN_SNOW_COST ? '#a0d8f0' : 'rgba(255,255,255,.3)'
        },
        onClick: function onClick() {
          if (snowCount < SNOWMAN_SNOW_COST) return;
          R.inventory.snow -= SNOWMAN_SNOW_COST;
          if (R.inventory.snow <= 0) delete R.inventory.snow;
          if (!S._snowmen) S._snowmen = [];
          S._snowmen.push({
            x: S.player.x + 20,
            y: S.player.y,
            ts: Date.now(),
            hp: 50
          });
          pushDmgPopup(S, S.player.x, S.player.y - 30, 'Snowman placed!', '#a0d8f0');
          BT_AUDIO.collect();
          setRpgState(_objectSpread({}, R));
        }
      }, '⛄ Snowman (' + snowCount + '/' + SNOWMAN_SNOW_COST + ')'));

      /* Craft Sled */
      var woodCount = Object.entries(inv).filter(function (_ref238) {
        var _ref239 = _slicedToArray(_ref238, 2),
          k = _ref239[0],
          v = _ref239[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref240) {
        var _ref241 = _slicedToArray(_ref240, 2),
          k = _ref241[0],
          v = _ref241[1];
        return s + v;
      }, 0);
      var hasSled = !!S._sled;
      buttons.push(React.createElement('button', {
        key: 'sled',
        style: {
          padding: '6px 12px',
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 700,
          cursor: 'pointer',
          background: woodCount >= SLED_WOOD_COST && !hasSled ? 'rgba(96,165,250,.2)' : 'rgba(255,255,255,.05)',
          border: woodCount >= SLED_WOOD_COST && !hasSled ? '1px solid rgba(96,165,250,.4)' : '1px solid rgba(255,255,255,.08)',
          color: woodCount >= SLED_WOOD_COST && !hasSled ? '#60a5fa' : 'rgba(255,255,255,.3)'
        },
        onClick: function onClick() {
          if (woodCount < SLED_WOOD_COST || hasSled) return;
          /* Consume cheapest wood first */
          var remaining = SLED_WOOD_COST;
          Object.keys(R.inventory).filter(function (k) {
            return k.startsWith('wood_');
          }).sort().forEach(function (k) {
            if (remaining <= 0) return;
            var take = Math.min(R.inventory[k], remaining);
            R.inventory[k] -= take;
            remaining -= take;
            if (R.inventory[k] <= 0) delete R.inventory[k];
          });
          var angle = S._aimAngle || 0;
          S._sled = {
            started: Date.now(),
            angle: angle,
            speed: SLED_SPEED_MULT * 2
          };
          pushDmgPopup(S, S.player.x, S.player.y - 30, 'SLED!', '#60a5fa');
          S.screenShake = 3;
          BT_AUDIO.beep(400, 0.1, 0.12, 'triangle');
          setRpgState(_objectSpread({}, R));
        }
      }, '🛷 Sled (' + woodCount + '/' + SLED_WOOD_COST + ')'));
    }

    /* ── TIDAL CAVES actions ── */
    if (zElem === 'water') {
      var _woodCount = Object.entries(inv).filter(function (_ref242) {
        var _ref243 = _slicedToArray(_ref242, 2),
          k = _ref243[0],
          v = _ref243[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref244) {
        var _ref245 = _slicedToArray(_ref244, 2),
          k = _ref245[0],
          v = _ref245[1];
        return s + v;
      }, 0);
      var tideStr = S._tideLevel > 0.7 ? 'HIGH' : S._tideLevel < 0.3 ? 'LOW' : 'MID';
      var tideCol = S._tideLevel > 0.7 ? '#3498DB' : S._tideLevel < 0.3 ? '#D8A94D' : '#B9C1BF';
      buttons.push(React.createElement('span', {
        key: 'tide',
        style: {
          padding: '6px 12px',
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 700,
          background: 'rgba(52,152,219,.1)',
          border: '1px solid rgba(52,152,219,.3)',
          color: tideCol
        }
      }, '🌊 Tide: ' + tideStr));
      if (!S._raft) {
        buttons.push(React.createElement('button', {
          key: 'raft',
          style: {
            padding: '6px 12px',
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer',
            background: _woodCount >= RAFT_WOOD_COST ? 'rgba(139,105,20,.2)' : 'rgba(255,255,255,.05)',
            border: _woodCount >= RAFT_WOOD_COST ? '1px solid rgba(139,105,20,.4)' : '1px solid rgba(255,255,255,.08)',
            color: _woodCount >= RAFT_WOOD_COST ? '#d4a020' : 'rgba(255,255,255,.3)'
          },
          onClick: function onClick() {
            if (_woodCount < RAFT_WOOD_COST) return;
            var rem = RAFT_WOOD_COST;
            Object.keys(R.inventory).filter(function (k) {
              return k.startsWith('wood_');
            }).sort().forEach(function (k) {
              if (rem <= 0) return;
              var take = Math.min(R.inventory[k], rem);
              R.inventory[k] -= take;
              rem -= take;
              if (R.inventory[k] <= 0) delete R.inventory[k];
            });
            S._raft = true;
            pushDmgPopup(S, S.player.x, S.player.y - 30, 'Raft built! You can cross water.', '#d4a020');
            BT_AUDIO.collect();
            setRpgState(_objectSpread({}, R));
          }
        }, '🚣 Build Raft (' + _woodCount + '/' + RAFT_WOOD_COST + ')'));
      } else {
        buttons.push(React.createElement('span', {
          key: 'raft',
          style: {
            padding: '6px 12px',
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 700,
            background: 'rgba(139,105,20,.15)',
            border: '1px solid rgba(139,105,20,.3)',
            color: '#d4a020'
          }
        }, '🚣 Raft Ready'));
      }
    }

    /* ── DEEP HOLLOWS actions ── */
    if (zElem === 'stone') {
      var hasWood = Object.entries(inv).filter(function (_ref246) {
        var _ref247 = _slicedToArray(_ref246, 2),
          k = _ref247[0],
          v = _ref247[1];
        return k.startsWith('wood_') && v > 0;
      }).reduce(function (s, _ref248) {
        var _ref249 = _slicedToArray(_ref248, 2),
          k = _ref249[0],
          v = _ref249[1];
        return s + v;
      }, 0) >= TORCH_WOOD_COST;
      var torchActive = !!S._torch;
      if (!torchActive) {
        buttons.push(React.createElement('button', {
          key: 'torch',
          style: {
            padding: '6px 12px',
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer',
            background: hasWood ? 'rgba(234,88,12,.2)' : 'rgba(255,255,255,.05)',
            border: hasWood ? '1px solid rgba(234,88,12,.4)' : '1px solid rgba(255,255,255,.08)',
            color: hasWood ? '#ea580c' : 'rgba(255,255,255,.3)'
          },
          onClick: function onClick() {
            if (!hasWood) return;
            var rem = TORCH_WOOD_COST;
            Object.keys(R.inventory).filter(function (k) {
              return k.startsWith('wood_');
            }).sort().forEach(function (k) {
              if (rem <= 0) return;
              var take = Math.min(R.inventory[k], rem);
              R.inventory[k] -= take;
              rem -= take;
              if (R.inventory[k] <= 0) delete R.inventory[k];
            });
            S._torch = {
              started: Date.now(),
              radius: TORCH_RADIUS_BASE
            };
            pushDmgPopup(S, S.player.x, S.player.y - 30, 'Torch lit! (2min)', '#ea580c');
            BT_AUDIO.beep(400, 0.08, 0.1, 'triangle');
            setRpgState(_objectSpread({}, R));
          }
        }, '🔥 Light Torch (' + TORCH_WOOD_COST + ' wood)'));
      } else {
        var torchSecs = Math.ceil((TORCH_DURATION - (Date.now() - S._torch.started)) / 1000);
        buttons.push(React.createElement('span', {
          key: 'torch',
          style: {
            padding: '6px 12px',
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 700,
            background: 'rgba(234,88,12,.15)',
            border: '1px solid rgba(234,88,12,.3)',
            color: '#ea580c'
          }
        }, '🔥 Torch: ' + torchSecs + 's'));
      }
      buttons.push(React.createElement('span', {
        key: 'echo',
        style: {
          padding: '6px 12px',
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 600,
          background: S._echoActive ? 'rgba(217,92,84,.1)' : 'rgba(255,255,255,.03)',
          border: S._echoActive ? '1px solid rgba(217,92,84,.2)' : '1px solid rgba(255,255,255,.06)',
          color: S._echoActive ? '#D95C54' : 'rgba(255,255,255,.3)'
        }
      }, S._echoActive ? '📢 ECHO: 2× aggro' : '📢 Echo: quiet'));
    }
    if (buttons.length === 0) return null;
    return (_React2 = React).createElement.apply(_React2, ['div', {
      style: {
        position: 'absolute',
        /* v2.3.1205: was bottom:145 / zIndex:18 — inside + under the
           opaque 28vh dashboard band (see src/ui/zLayers.js).  +32
           keeps its original 15-20px stack above the zone-action bars
           (now at +12). */
        bottom: 'calc(var(--dash-h) + 32px)',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: Z_ABOVE_DASH_PROMPT,
        display: 'flex',
        gap: 4,
        padding: '4px 8px',
        background: 'rgba(17,25,29,.85)' /* v2.3.1233: was rgba(0,0,0,.5)+blur */,
        borderRadius: 10,        border: '1px solid rgba(255,255,255,.08)'
      }
    }].concat(buttons));
  }() /* v2.3.4673: the Dark Sanctum / Light Summit buttons went here: they showed only at depth
     'core' with endgameUnlocked, which only the deleted standard dungeon ever set */), /* v2.3.4672: the hidden toolbar (MenuBar, display:none since v14) is gone */ showInfo && /*#__PURE__*/React.createElement(InfoPanel, { playerCount: playerCount, setPlayerCount: setPlayerCount, setShowInfo: setShowInfo, stateRef: stateRef }),
  /* v2.3.816: floating-joystick touch zones.  Left half = movement, right
     half = aim/combat; each captures touches anywhere in its half and spawns
     the joystick under the finger (see the dual-joystick effect).  Transparent
     and z-index 6 so they sit over the world canvas but under all HUD
     (z>=20).  bt-desktop-hide drops them on desktop so the mouse reaches the
     canvas. */
  /* v2.3.4395: manual combat's build-up ring and weapon badge (nothing without `?manual=1`) */
  /* v2.3.6550: the button under the thing (mode 5): a tap does what Attack did there, or talks (game/contextButton.js ctxTap; card CT part 17) */ React.createElement(ContextButton, { btnRef: ctxBtnRef, onTap: function (p, pos) { _ctxActs.at = pos; window.__btCtxTap = { kind: p.kind, did: ctxTap(p, _ctxActs), ts: Date.now() }; } }), /*#__PURE__*/React.createElement(TouchControls, { stateRef: stateRef, lZoneRef: lZoneRef, rZoneRef: rZoneRef, joystickRef: joystickRef, lStickRef: lStickRef, knobRef: knobRef, lJoyPreviewRef: lJoyPreviewRef, rJoyRef: rJoyRef, rBodyRef: rBodyRef, rLabelRef: rLabelRef, rRingRef: rRingRef, rHintRef: rHintRef, rStickRef: rStickRef, rKnobRef: rKnobRef, lWrapRef: lWrapRef, rWrapRef: rWrapRef, isLandscape: isLandscape }), /* v2.3.1733: the two stamina-ability buttons ride with the touch controls — they self-hide until the worker advertises caps.abil (AbilityButtons.jsx; v2.3.2662: no level gate -- the milestone ladder is gone). */ /*#__PURE__*/React.createElement(AbilityButtons, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.2242: the shield is a toggle button under the Attack button; it shows itself during combat (ShieldButton.jsx). */ /*#__PURE__*/React.createElement(ShieldButton, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.2542: ...and the Special button orbits the ATTACK disc, a second trigger for the flick (SpecialButton.jsx). */ /*#__PURE__*/React.createElement(SpecialButton, { stateRef: stateRef, isLandscape: isLandscape }), /* v2.3.4800: the timing bar (v2.3.4590) is gone: readiness is on the blade (game/swordFeel.js) */ /* v2.3.4130: the weapon pill, centred at the foot of the world on a phone and a computer alike -- a tap or click on a weapon runs the same swap as the double tap and the keys (WeaponPill.jsx; it was v2.3.3921's triangle). */ /*#__PURE__*/React.createElement(WeaponPill, { stateRef: stateRef, onCycle: _desktopCycleWeapon, isLandscape: isLandscape })), /* ═══ v2.3.1796: THE COACH MARKS LIVE OUTSIDE THE WRAP ═══
     Not a style choice — a hard requirement this cost a round of QA to
     find.  .brotown-wrap is position:fixed, and Chrome treats that as its
     own stacking context, so EVERY element inside it is confined to one
     rung of the root stack no matter what z-index it carries.  The coach
     mark rendered inside the wrap measured onto the right control, at the
     right size, at opacity 1 — and was invisible in a screenshot even at
     z-index 99999, because the dashboard band paints from outside.  This
     is the third sighting of the same trap (the HUD player chip at
     v2.3.1235 and the keyboard hints at v2.3.1728, both documented in
     game.css) and the answer is the same one they reached: sit outside
     the wrap, with the other fixed overlays.
     The cost of being outside is that the mark now also outranks the
     in-wrap modals, which it must NOT cover — QuestCoach handles that
     itself, by only drawing on a control a finger can actually reach. */
  /*#__PURE__*/React.createElement(QuestCoach, { stateRef: stateRef }),
  /* v2.3.3527: a rare, arena or super-rare achievement's banner -- here, out
     of the wrap with QuestCoach for the same reason, so its fixed layer is the
     game's column on a computer (ui/panels/AchievementBanner.jsx) */
  /*#__PURE__*/React.createElement(AchievementBanner, { stateRef: stateRef }), /*#__PURE__*/React.createElement(FishWeighCard, null), ((_window$matchMedia = (_window = window).matchMedia) === null || _window$matchMedia === void 0 || (_window$matchMedia = _window$matchMedia.call(_window, '(pointer:fine)')) === null || _window$matchMedia === void 0 ? void 0 : _window$matchMedia.matches) && /*#__PURE__*/React.createElement(KeyboardHintsPanel, { hidden: kbHintsOff, onToggle: toggleKbHints }), staleBuild && /*#__PURE__*/React.createElement(UpdateBanner, { info: staleBuild, onReload: function () { try { window.location.reload(); } catch (e) {} }, onDismiss: function () { setStaleBuild(null); } }), chatOpen && /*#__PURE__*/React.createElement(ChatPanel, { chatInput: chatInput, chatInputRef: chatInputRef, chatInputValRef: chatInputValRef, sendChat: sendChat, setChatInput: setChatInput, setChatOpen: setChatOpen }));
};
