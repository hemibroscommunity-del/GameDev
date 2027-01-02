import { plainSource } from '@/rendering/bronze/plain.mjs';
import {watchStarter,starterShown} from '@/rendering/bronze/starter.mjs';
import { starterFace } from '@/rendering/bronze/appearance.mjs';
import { onBroStyleChange } from '../../game/broStyle.js';
import { getEyewearColor, onEyewearColorChange, eyewearColorTarget } from '../../rendering/traits/eyewearColorCatalog.js';
import React, { useEffect, useRef, useState, startTransition } from 'react';   /* v2.3.4470: + startTransition (the band's beat) */
/* v2.3.1236: owner feedback r4 §2 — WEAPON_TYPES / calcDisplayDmgRange /
   calcDisplayDps return to this import (r3 §1 had dropped them with the
   DMG/DPS/DEF footer): the readout is reinstated as the icon-based line
   in the Loadout column's freed third row. */
import { xpRequired, calcMaxHp, calcMaxStam, calcMaxMana, calcCritChance, calcBlockReduction, getDefenseBlockBonus, WEAPON_TYPES, getActiveWeapon, getWeaponCritStat, STAT_TO_WEAPON_CAT, calcDisplayDmgRange, calcDisplayDps, toDisplayHp /* v2.3.7191: the old card's HP bar, for the beat's key */ } from '../../data/gameSystems.js';
import { skillXpRequired } from '../../data/items.js';
import { ZONES } from '../../data/zones.js';
import { portraitDataUrl } from '../../rendering/characterPortrait.js';
import { crispHeadOn, CRISP_HEAD_SCALE } from '../../game/crispHead.js';   /* v2.3.6959: the crisp head (card OG part 38) */
import { getSkin, getPants, getShoes, onSkinChange, onPantsChange, onShoesChange } from '../../rendering/playerSkins.js';
import { getHair, onHairChange } from '../../rendering/traits/hairCatalog.js';
import { getHairColor, hairColorTarget, onHairColorChange } from '../../rendering/traits/hairColorCatalog.js';
import { getHatColor, hatColorTarget, onHatColorChange } from '../../rendering/traits/hatColorCatalog.js';
import { getFacialHair, onFacialHairChange } from '../../rendering/traits/facialHairCatalog.js'; /* v2.3.1835: the beard STYLE was never subscribed */
import { getFacialHairColor, facialHairColorTarget, onFacialHairColorChange } from '../../rendering/traits/facialHairColorCatalog.js';
import { getHeadwear, onHeadwearChange } from '../../rendering/traits/headwearCatalog.js';
import { getEyewear, onEyewearChange } from '../../rendering/traits/eyewearCatalog.js';   /* v2.3.2361 */
import { getEyeStyle, onEyeStyleChange } from '../../rendering/traits/eyeStyleCatalog.js';   /* v2.3.2643 */
import { getSpecies, onSpeciesChange } from '../../rendering/traits/speciesCatalog.js';   /* v2.3.2682 */
import { getShirt, onShirtChange } from '../../rendering/traits/shirtCatalog.js';
import { getShirtColor, shirtColorTarget, onShirtColorChange } from '../../rendering/traits/shirtColorCatalog.js';
import { getEyeColor, onEyeColorChange } from '../../rendering/traits/eyeColorCatalog.js'; /* v2.3.1928 */
import { getEquip } from '../../rendering/gearCatalog.js';
import { dashboardPanelBus } from './dashboardPanelBus.js';
import { expandedSheetHeight, drillSheetHeight, dashPanelWidths, DASH_GAP, bandFootprint, LAND_NAV_BTN_W, landscapeNavGroupW, landscapeSheetW, identityRowHeight, LAND_FOLD_CHIP_W, landDockFootprint, deskFoldStripW, DESK_NAV_BTN_H, DESK_NAV_ICON, DESK_FOLD_CHIP_W, navButtonSize, navRowFills } from './sheet/sheetGeometry.js'; /* v2.3.1283; v2.3.1350 two-state; v2.3.1311e drill height; v2.3.2197 barHeight left with the --sheet-h formula; v2.3.2157 the sideways band; v2.3.2166 the nav dock; v2.3.2168 the barless landscape */
import { DashColumns, DeskRailWeapons } from './dash/DashColumns.jsx';           /* v2.3.1636; v2.3.3769 the folded rail's weapons */
import { ItemPage, itemPageTitle } from './dash/ItemPage.jsx';   /* v2.3.6687: the one item page, a page of Gear's stack (card UI2-gear) */
import { pointsShortcut, openPoints } from './sheet/pointsRoute.js';
import { PointReminder } from './sheet/PointReminder.jsx';
import { SAY as POINTS } from '@/data/say/pointsTraining.js';
import { POINTS_ICONS } from './sheet/statWindow.jsx';
import { NavRail } from './dash/NavRail.jsx';                   /* v2.3.1637 */
import { OneBandColumns } from './dash/OneBandColumns.jsx';    /* v2.3.4072 */
import { oneBandActive } from '../oneBand.js';                  /* v2.3.4072 */
import { bandSideways } from './bandSideways.js';             /* v2.3.4182: the nav row fills its block, not sideways */
import { tallSheetNow, tallSheetSubscribe, tallSheetShown, tallHitTick } from './sheet/tallSheetWire.js';   /* v2.3.7360: the tall reading sheet sideways (card SHT) */
import { TALL_TAP_PX } from '../../game/tallSheet.js';          /* v2.3.7360 */
import { swallowTapClick } from '../swallowTapClick.js';         /* v2.3.7360: the world's tap that folds the tall sheet (TRAPS §247) */
import './sheet/tallSheet.css';                                  /* v2.3.7360 */
import { portraitStore } from './sheet/portraitStore.js';          /* v2.3.1294 */
import { hasUnseenLevelUps } from './sheet/skillsModel.js';        /* v2.3.1296 */
import { getFriendRows } from './sheet/friendsModel.js';           /* v2.3.1323 */
import { friendsSrv } from './sheet/friendsSync.js';               /* v2.3.1324 */
import { readyQuestCount } from './sheet/questModel.js';           /* v2.3.1298 */
import { rewardsWaiting } from '@/game/dailyRewards.js';          /* v2.3.3140: a season tier to claim lights the Quests dot */
import { codexFreshCount } from '@/game/monsterCodex.js';        /* v2.3.3215: a page with something new marks the Codex's button */
import { clanPartyOn } from '@/game/alliance.js';              /* v2.3.3526: the clan page is headed Party once clans are parties */
import { getState } from './dash/common.js';                    /* v2.3.3526 */
import { chatPeopleDot } from '../menus3/menus3People.js';   /* v2.3.6870 (card MN step 11) */
import { sheetTransition } from './sheet/motion.js';            /* v2.3.1283 */
import { bagUnseen, bagEntryKey } from './sheet/bagUnseenModel.js'; /* v2.3.1312 */
import { bagLife, startBagLife } from './dash/bagLife.js'; /* v2.3.2815: the bag's small motions */
import { drawStore, drawNow } from '../../game/drawOnChange.js'; /* v2.3.7182: dirty-gate idle dashboard beat */
/* v2.3.7191: the beat's key holds what the resting band draws (game/bandLook.js); the lines under it are the
   readers the Gear tab and the one Bro card draw with, so the key reads what they read (bandFacts, below) */
import { bandLook, bagMark } from '../../game/bandLook.js';
import { gearTabBus } from './dash/gearTabBus.js';
import { WEAPON_SKILLS, combatSkillState } from './dash/combatSkill.js';
import { charLevel } from './dash/gearStats.js';
import { BRO_WEAPONS } from './sheet/broStats.js';
import { lifeTiles } from '@/game/lifeProfile.js';
import { activePet } from '@/game/petBook.js';
import { shownUnrevealed } from '@/game/revealBag.js';
import { dashInspectBus } from '@/game/dashInspect.js';
import { statTapBus } from '@/game/statTap.js';
import { getCape } from '@/rendering/traits/capeCatalog.js';
import { COMBAT_SKILLS, unspentPointsTotal } from './sheet/heroModel.js'; /* v2.3.1311: hero toolbar badge; v2.3.1635: shared unspent total */
/* v2.3.1635 -> v2.3.2320: IdentityStrip's band import is gone with the band
   purse (see the row below).  The component's other branch has no caller in
   src/ either -- that predates this change -- so the file is now reference
   material rather than live code, and it says so at its top. */
/* v2.3.7199: HeroExpanded (+ StatDemo, 118 KB) lazy-loaded via lazyPanels.js */
import { deskWideActive, DESK_SHEET_W } from '../deskWide.js';  /* v2.3.3687: a computer plays the sideways layout */
import { DeskKeysList, BandKeys } from '../panels/KeyboardHintsPanel.jsx';   /* v2.3.3687: the controls at the screen's far edge */
import { InventoryPanel }              from './dash/InventoryPanel.jsx';
import { ItemDetailPopup }             from './dash/ItemDetailPopup.jsx';
import { itemDetailBus }               from './dash/itemDetailBus.js';
import { subscribe as subscribeInvLocks, lockedKeysInOrder /* v2.3.7191: the pinned squares' order, for the beat's key */ } from './dash/inventoryLocks.js';
import { getBagEntries }               from './dash/bagModel.js';
import { SelfPanel }         from './dash/SelfPanel.jsx';
import { JourneyPanel }      from './dash/JourneyPanel.jsx';
import { MapPanel }          from './dash/MapPanel.jsx';
import { SocialPanel }       from './dash/SocialPanel.jsx';
import { MorePanel }         from './dash/MorePanel.jsx';
import { PetsPanel, PetsFramePage } from './dash/PetsPanel.jsx'; /* v2.3.3120; v2.3.6696: Pets' frame pages */
import { petsPageTitle }     from './dash/petsPageOpen.js';   /* v2.3.6696 (card UI2-pets) */
/* v2.3.3717: the pages opened now and then, each its own script, loaded when first opened with `?codelazy` (ui/lazyPanels.js) */
import { DashHeroExpanded as HeroExpanded, DashAchievementsPanel as AchievementsPanel, DashAchievementsHead as AchievementsHead, DashEncyclopediaPanel as EncyclopediaPanel,
  DashLeaderboardPanel as LeaderboardPanel, DashClanPanel as ClanPanel, DashFeedbackPanel as FeedbackPanel, DashSettingsPanel as SettingsPanel } from '../lazyPanels.js'; /* v2.3.3527: achievements */
import { DashCodexDoorPage as CodexDoorPage } from '../lazyPanels.js';   /* v2.3.6693: the Codex's frame pages (card UI2-codex) */
import { codexPageTitle } from './dash/codexPageOpen.js';
import { DashFeatsPages } from '../lazyPanels.js';   /* v2.3.6695 (card UI2-feats): Feats' deeper pages, in the Achievements script */
import { StatsPanel }        from './dash/StatsPanel.jsx';
import { LifeSkillsDoor }    from './dash/SkillsPanel.jsx';   /* v2.3.6694 (card UI2-life) */
import { GuildPanel }        from './dash/GuildPanel.jsx';
import { AboutPanel }        from './dash/AboutPanel.jsx';   /* v2.3.2820 */
/* v2.3.1143: account panel -- Login Key display + device transfer. */
import { AccountPanel }      from './dash/AccountPanel.jsx';
import { NotificationsPanel } from './dash/NotificationsPanel.jsx';   /* v2.3.4172: the bell's page */
import { notifUnread } from './notifBus.js';                         /* v2.3.4172: the bell's unread count on More */
import { spinOnMore } from '../../game/topBar.js';   /* v2.3.6930: a ready spin on More's badge, with no top bar (card OG part 9) */
import { loginSpinBus } from '../../game/loginSpinWheel.js';
import { ui2FrameOn } from './ui2Frame.js';
import { BandGrip, BandClose } from './dash/BandGrip.jsx';           /* v2.3.4172: the slim handle on the band's edge, and CLOSE at the row's left */
import { bandGripOn, foldHook } from './dash/bandGripSwitch.js';  /* v2.3.6697: the handle gone (?bandgrip=1 brings it back); the fold's hook on the row's own control */
import { QuestsPanel }        from './dash/QuestsPanel.jsx';
import { QuestDetailPanel }   from './dash/QuestDetailPanel.jsx'; /* v2.3.1298 */
import { QuestFramePage, isQuestFramePage } from './dash/QuestPage.jsx'; /* v2.3.6691 (card UI2-quests) */
import { T2Panel, requestT2Category } from './dash/T2Panel.jsx';
import { SpendPointConfirm }   from './dash/SpendPointConfirm.jsx';
import { playVw, playVh, playIsLandscape, winVh } from './playViewport.js'; /* v2.3.2157: the band has a sideways shape; v2.3.6241: + winVh */
import { dashMinBus } from './dashMinBus.js';
/* v2.3.6681: the new frame (card UI2-frame): the one header, the Menu's directory, its hubs */
import { DashHeader } from './dash/DashHeader.jsx';
import { MenuGrid, HomesteadPage, doorWord, openDoor, farmPlots, hubWordFor } from './dash/MenuGrid.jsx';
import { MENU_DESTS, DASH_HUBS, FRAME_PAGES, frameMarks } from '@/game/dashDests.js';
import { isBroHubPage } from '@/game/broHub.js';   /* v2.3.6683 (card UI2-bro): Bro's own frame pages */
import { BroDoorPage } from './sheet/BroCard.jsx';
import { featsWord } from '@/game/feats.js';
import { ranksTitle } from './dash/rankWords.js';   /* v2.3.6692 (card UI2-ranks): a Ranks group's or board's name in the header */
import { dashScrollBox, useDashScrollBack } from './dash/dashScroll.js';
import { DashGrowBox } from './dash/DashGrowBox.jsx';   /* v2.3.6682: the page grows out of the tile tapped (card UI2-frame PR 2) */
import { ui2RootClass } from '@/ui/kit/index.js';
import { shopBus } from './shopBus.js';          /* v2.3.3399: a window that sells from the bag unfolds it */
import { SAY } from '@/data/say/bottomDashboard.js';   /* v2.3.6344: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { tradeBagBus } from './tradeBagBus.js';
import { startGearFlash } from './gearFlash.js';   /* v2.3.3049: the first quest's gear flashes until it is on */
import { oneBroWanted, oneBroRail, oneBroRailId, oneBroBus, ONE_BRO_CHIPS, xpFrac } from '@/game/oneBro.js';   /* v2.3.6924: Gear and Bro, one tab (card OG part 3); v2.3.6932: + oneBroRailId (part 12); v2.3.7191: + the card's store, its chips and their bar (the beat's key) */
import { stampSheetH, unstampSheetH } from './sheetStamp.js'; /* v2.3.2197: one --sheet-h formula, shared with resize() + the watchdog */ /* v2.3.2119: fold the band to the identity row */

// Bottom-of-screen dashboard.  Replaces the radial UtilityWheel.
// Opening a destination grows the band into a sheet while the ribbon
// remains available.
/* v2.3.1636: this header described the pre-v2.3.1287 "Bag / Loadout /
   Build overview" for ~350 versions after that row was deleted.  The
   resting band is now THREE pinned rows, top to bottom:
     identity row   IdentityStrip band  (v2.3.1635) -- 52px
     columns row    DashColumns         (v2.3.1636) -- 133px
     nav ribbon     the 6 destinations              -- 87px
   The columns row is the old three-column overview restored at the
   owner's request, renamed BAG / EQUIPPED / COMBAT.  Keep this list
   honest -- it is the first thing anyone reads about this file. */

/* v2.3.1227: Lantern Slate (docs/LANTERN-SLATE-SPEC.md) — dark
   mineral charcoal shelf, warm-white text, one lantern-brass accent.
   overlay* tokens are for chrome floating OVER the game world
   (player card, tooltips): same language at world-card opacity. */
/* v2.3.1235: correction-pass palette — this local block had gone stale
   (the QA reviewer sampled the band's "brass" top edge as gray-green:
   the old .28-alpha straw).  Values MUST stay in sync with game.css
   :root tokens and dash/common.js COL. */
const COL = {
  bg:        '#1E2E34',                    // sheet
  raised:    '#293B41',
  well:      '#111E23',
  wellSoft:  '#16262C',
  slot:      '#24363C',
  toolbar:   '#0E191E',
  border:    'rgba(229,237,233,0.11)',
  divider:   'rgba(229,237,233,0.11)',
  edgeWarm:  'rgba(216,170,88,0.42)',
  text:      '#F4F0E7',
  text2:     '#B6C1BE',
  muted:     '#8D9B98',
  hp:        '#E35D5B',
  stam:      '#DFAE4E',
  mp:        '#4F8FDE',
  xp:        '#58B97B',
  gold:      '#D8AA58',
  brass:     '#D8AA58',
  brassFill: 'rgba(216,170,88,0.15)',
  brassText: '#D8AA58',
  onAccent:  '#172126',
  tileBor:   'rgba(229,237,233,0.08)',
  overlayBg:     'rgba(13,22,27,0.88)',
  overlayBorder: 'rgba(229,237,233,0.20)',
  overlayText:   '#F4F0E7',
};

/* v2.3.1294: BAR_IMG + the Bar capsule component retired — the last
   consumers (three-panel dashboard bars, then the identity card) are
   gone.  The PNGs stay in public/icons/ui/ for stale-cached bundles. */

// Toolbar icon source.  v2.3.1224: swapped to the UI Bible icon set
// (docs/UI-BIBLE.md Part 4; generated per the Part 5 master prompt and
// sliced by tools/process_icon_sheets.py).  The old mockup-sliced
// bag/friends/... webps stay in public/icons/ui/ untouched so any
// stale-cached bundle keeps working.
const ICON_SRC = {
  inventory: '/icons/ui/nav-inventory.webp?v=2.3.1224',
  friends:   '/icons/ui/nav-friends.webp?v=2.3.1224',
  codex:     '/icons/ui/nav-codex.webp?v=2.3.1224',
  journey:   '/icons/ui/nav-journey.webp?v=2.3.1224',
  map:       '/icons/ui/nav-map.webp?v=2.3.1224',
  more:      '/icons/ui/nav-more.webp?v=2.3.1224',
  /* v2.3.1225: chat finally gets a real icon (was an inline SVG since
     v2.3.1015, the one toolbar glyph the v2.3.1224 swap missed). */
  chat:      '/icons/ui/panel-chat.webp?v=2.3.1225',
  /* v2.3.1265: Quests joins the ribbon (5-button toolbar). */
  quests:    '/icons/ui/panel-quests.webp?v=2.3.1224',
};

// Character build stats shown in the middle dashboard column, ordered for a
// 2-row x 3-col grid (v2.3.692): TOP row = damage stats (Power / Agility /
// Mind), BOTTOM row = combat resources (Vitality / Endurance / Defense).
// Defense is the Tier-2 trained skill (rpg.defenseSkill); the others are
// Tier-1 capacity stats.  Tooltip phrasing per GDD §1.2.
/* v2.3.1224: stat icons swapped to the UI Bible set (combat-* for the
   three weapon-category damage stats, stat-* for the resource stats).
   The old popups/*.webp icons stay for damage popups.
   v2.3.1225: iconScale 1.5 across the grid — the Bible icons carry a
   12% built-in margin, so at 1.0 they rendered visibly smaller than
   the full-bleed popups icons they replaced (owner report).  Bow +
   endurance re-sliced with interior background knockout. */
/* v2.3.1235: batch-4 state-correction §2 — the old `tip` prose paragraphs
   are gone; each stat now carries `train`, the one-sentence training line
   rendered as the tooltip's explanation row (the quantified benefit line
   is derived live in the render loop from the same formulas the cells
   already display). */
/* v2.3.1287: CHAR_STATS moved to sheet/heroModel.js (COMBAT_SKILLS);
   the life-skills roster to sheet/skillsModel.js. */

/* Dashboard now focuses on the build/combat stats; the life-skills grid is
   hidden behind this flag (flip to true to restore the 10-skill column). */


// Tiny column-header used at the top of each of the three dashboard
// columns.  Centered above its column.
/* v2.3.1249: owner — panel-header TEXTURES only, with everything else
   (spacing, alignment, type) untouched.  `variant` paints a raster
   texture cap (real material cropped from the owner's approved mockup;
   classes in game.css) behind the existing title.  FLOW-NEUTRAL by
   construction: the negative margins are exactly cancelled by added
   padding (top −4+4, sides −4+(2+4), bottom unchanged), so the title
   glyphs and every sibling stay at the same pixel; the cap just paints
   edge-to-edge through the column's 4px inset.  Verified by pixel-diff
   against the pre-change build. */
/* v2.3.1287: ColHeader retired with the 3-panel row (headers left the
   band in v2.3.1280; the sheet header strip is the one title now).
   v2.3.1636: column headers are BACK in the band with the three-column
   row, but they are NOT this component — DashColumns renders its own
   plain bgStrong strip.  This one carried the v2.3.1249 raster texture
   caps, which Lantern Slate no longer uses; it stays retired. */

// Tooltip popup module — taps on stat / skill rows show a short
// description above the dashboard.  One active tooltip at a time;
// auto-dismisses after 3s or on next tap.
/* v2.3.1235: batch-4 state-correction §2 — Build/stat tooltips upgraded
   from a single prose toast to a three-part anchored card: title line
   ("Melee 12", 13/700), quantified benefit line (15/700), and a short
   training sentence (12/1.35), with an 8px caret pointing at the tapped
   cell and x-clamping (12px margins) so the card never leaves the
   screen.  Callers that still pass a plain string (bars, player-card
   readouts, life skills) keep the legacy centered toast unchanged.
   Radius 10 + committed panel-shadow recipe per the earlier batch-4
   rollout (was off-recipe rgba(0,0,0,.5)). */
const Tooltip = ({ tip, onClose }) => {
  useEffect(() => {
    if (!tip) return;
    const id = setTimeout(onClose, 3000);
    return () => clearTimeout(id);
  }, [tip]);
  if (!tip) return null;
  const surface = {
    background: COL.overlayBg,
    border: `1px solid ${COL.overlayBorder}`,
    borderRadius: 10,
    color: COL.overlayText,
    fontFamily: 'Source Sans 3, sans-serif',
    zIndex: 36,
    boxShadow: '0 14px 30px rgba(4,7,9,.38)',
  };
  if (typeof tip === 'string') {
    // Legacy path — centered prose toast above the dashboard band.
    return (
      <div
        onPointerDown={(e) => { e.stopPropagation(); onClose(); }}
        style={{
          ...surface,
          position: 'fixed',
          left: '50%',
          /* v2.3.1290: toast docks above the OPEN sheet (--sheet-h is
             the live snap height stamped by the dashboard), not the
             resting bar — tips fire from panel content. */
          bottom: 'calc(var(--sheet-h, var(--dash-h)) + 12px)',
          transform: 'translateX(-50%)',
          maxWidth: '88vw',
          padding: '8px 12px',
          fontSize: 15,
          lineHeight: 1.3,
        }}
      >
        {tip}
      </div>
    );
  }
  const { title, benefit, body, anchor } = tip;
  const vw = playVw();   /* v2.3.1715: the shell, not the window */
  const vh = window.innerHeight;
  const w = Math.min(280, vw - 24);
  const cx = anchor ? anchor.left + anchor.width / 2 : vw / 2;
  const left = Math.max(12, Math.min(cx - w / 2, vw - 12 - w));
  /* Prefer ABOVE the tapped cell (caret pointing down at it) so the
     card sits over the world, never under the dashboard band; flip
     below with the caret up only when the cell hugs the top edge. */
  const above = !anchor || anchor.top > 160;
  /* Caret offsets along the clamped card so it keeps pointing at the
     cell; 19px floor keeps the triangle clear of the 10px corners. */
  const caretX = Math.max(19, Math.min(cx - left, w - 19));
  const pos = !anchor
    ? { left, bottom: 'calc(var(--sheet-h, var(--dash-h)) + 12px)' } /* v2.3.1290 */
    : above
      ? { left, bottom: vh - anchor.top + 10 }
      : { left, top: anchor.bottom + 10 };
  /* Two-triangle bordered caret: outer 9px in the border color, inner
     8px in the surface color, hanging off the edge nearest the cell. */
  const tri = (size, color) => ({
    position: 'absolute',
    [above ? 'top' : 'bottom']: '100%',
    left: caretX - size,
    width: 0,
    height: 0,
    borderLeft: `${size}px solid transparent`,
    borderRight: `${size}px solid transparent`,
    [above ? 'borderTop' : 'borderBottom']: `${size}px solid ${color}`,
    pointerEvents: 'none',
  });
  return (
    <div
      onPointerDown={(e) => { e.stopPropagation(); onClose(); }}
      style={{ ...surface, position: 'fixed', width: w, padding: '12px 14px', ...pos }}
    >
      <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2, color: COL.text2 }}>{title}</div>
      {benefit && (
        <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.25, color: '#F4F0E7', marginTop: 2 }}>{benefit}</div>
      )}
      {body && (
        <div style={{ fontSize: 12, lineHeight: 1.35, color: '#B6C1BE', marginTop: 4 }}>{body}</div>
      )}
      {anchor && <div style={tri(9, COL.overlayBorder)} />}
      {anchor && <div style={tri(8, COL.overlayBg)} />}
    </div>
  );
};

/* v2.3.1205: `tut` = optional data-tut anchor id so the live-DOM
   ControlsTutorial can getBoundingClientRect() the real button.
   v2.3.1289: `snap` (owner request) — the ACTIVE destination shows a
   small brass chevron in its top-right corner: pointing up while
   compact ("tap to expand"), rotating to point down while expanded
   ("tap to collapse").  Matches the swipe direction, so the one glyph
   teaches both the tap toggle and the drag gesture. */
/* v2.3.1296: `dot` (round-5 notifications) — a small brass dot on the
   button's top-LEFT (the chevron owns top-right) for ACTIONABLE state
   only: unviewed skill level-ups, ready quest turn-ins.  Never for
   routine churn like XP gains or friends-online counts. */
/* v2.3.1318 (owner: touch/swipe conflicts resolve to THIS session):
   `onSwipe` returns — vertical swipes ON a toolbar icon are classified
   here at pointer-up (|dy| >= 24px and |dy| > 1.5·|dx| reads as a
   swipe; anything smaller stays a tap) and routed to the bus's
   discrete advance/retreat, which enforce open-compact-on-inactive
   and no-op-on-foreign-retreat.  Replaces #285/#288's ribbon-bound
   useSheetDrag (deleted with its __btNavSwipeTs tap swallow — the
   classifier IS the tap/swipe decision now).  Pointer capture keeps
   the up event on the button when the finger drifts off mid-swipe.
   v2.3.1311 (#288): a NUMBER `dot` renders as a count badge (Hero's
   unspent points); `true` keeps the notification dot.
   `pulse` (round-8 §Badges) — an epoch counter; each bump remounts the
   icon span (key) to replay one restrained scale pulse (CSS
   .bt-nav-pulse, reduced-motion guarded). */
const IconButton = ({ glyph, src: srcProp, label, active, onClick, onSwipe, node, tut, snap, dot, pulse }) => {
  /* v2.3.1283: destinations pass an explicit `src`; `glyph` (ICON_SRC
     lookup) stays for any legacy caller. */
  const src = srcProp || ICON_SRC[glyph];
  const [pressed, setPressed] = useState(false);
  const gestureStart = useRef(null);
  // Use onPointerUp instead of onClick so iOS fires it even when
  // another finger is mid-drag on a joystick.  stopPropagation
  // prevents the event reaching the dashboard's outer pointerdown
  // handler (which only stops further bubbling, not local).
  const fire = (e) => {
    e.stopPropagation();
    setPressed(false);
    const s = gestureStart.current;
    gestureStart.current = null;
    if (s && onSwipe) {
      const dy = e.clientY - s.y;
      const dx = e.clientX - s.x;
      if (Math.abs(dy) >= 24 && Math.abs(dy) > Math.abs(dx) * 1.5) {
        onSwipe(dy < 0 ? 'up' : 'down');
        return;
      }
    }
    onClick && onClick();
  };
  /* v2.3.1240: the toolbar is one dark navigation ribbon, but every
     destination gets a one-pixel micro-bevel so its hit area reads as a
     button.  The selected destination reverses that bevel (pressed) and
     gains the focus-ring edge.  The default dashboard has no selected
     toolbar destination. */
  return (
    <button
      type="button"
      onPointerUp={fire}
      onPointerDown={(e) => {
        e.stopPropagation();
        setPressed(true);
        gestureStart.current = { x: e.clientX, y: e.clientY };
        /* Without capture a swipe whose finger leaves the button never
           delivers pointerup here and the gesture dies silently. */
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
      }}
      onPointerCancel={() => { setPressed(false); gestureStart.current = null; }}
      onPointerLeave={() => setPressed(false)}
      data-tut={tut}
      aria-label={label}
      aria-pressed={active}
      data-pressed={pressed ? 'true' : 'false'}
      className="bt-dashboard-nav-button"
    >
      {/* v2.3.1326 (owner correction of v2.3.1325): classic 30px icon +
          text label restored — only the BUTTON grew (the shelf keeps the
          slot-derived height, so the tiles are taller touch targets). */}
      <span className={'bt-dashboard-nav-icon' + (pulse ? ' bt-nav-pulse' : '')} key={pulse || 0}>
        {node ? node : (
          <img
            src={src}
            alt={label}
            draggable={false}
            style={{ objectFit: 'contain', imageRendering: 'auto' }}
          />
        )}
      </span>
      <span className="bt-dashboard-nav-label">{label}</span>
      {/* v2.3.1311: a NUMBER dot renders as a count badge (the Hero
          icon's global unspent points — spec: badge only actionable
          things); `true` keeps the original notification dot.
          v2.3.1323: 'online' renders the dot in presence GREEN — the
          Friends icon's "someone is online" signal (never a count). */}
      {typeof dot === 'number' && dot > 0 ? (
        <span aria-hidden="true" style={{
          position: 'absolute', top: 2, left: 4,
          background: '#D8AA58', color: '#20170D',
          fontSize: 11, fontWeight: 900,
          borderRadius: 7, padding: '0 4px', lineHeight: 1.4,
          border: '1px solid rgba(0,0,0,.5)',
          pointerEvents: 'none',
        }}>{dot}</span>
      ) : (dot === true || dot === 'online') ? (
        <span aria-hidden="true" style={{
          position: 'absolute', top: 4, left: 6,
          width: 8, height: 8, borderRadius: '50%',
          background: dot === 'online' ? '#55B98A' : '#D8AA58',
          border: '1px solid rgba(0,0,0,.5)',
          pointerEvents: 'none',
        }} />
      ) : null}
      {/* v2.3.1314 (owner round-8b): state-aware chevrons — ONE chevron
          per available step, shown only while a view is open (never at
          bar).  v2.3.1350 (two-state): expanded is the only open state,
          so the active destination shows a single down chevron (bar is
          the one step down).  The gentle bob animation reads as
          "swipeable"; direction matches both the icon swipe and the
          tap toggle. */}
      {active && snap === 'expanded' && (
        <span className="bt-nav-snap" aria-hidden="true">
          <svg className="bt-nav-snap-down" viewBox="0 0 12 7" width="11" height="6">
            <path d="M2 1.5 L6 5.5 L10 1.5" stroke="currentColor" strokeWidth="1.8"
              fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </button>
  );
};

// Map of panel id → { title, Component }.  Children pushed onto the stack
// from MorePanel use the same registry, which is why MorePanel doesn't
// hard-code its child component refs.
/* v2.3.1285: InventoryPreview (the quick-bag card) retired — BagCompact
   (sheet/BagCompact.jsx) is the home view now. */
const PANELS = {
  /* v2.3.1240: Bag is the always-on quick preview; Inventory is the
     deeper toolbar destination that opens the full item surface. */
  inventory:    { title: say(SAY, 'bottomDashboard.titleInventory'),   Component: InventoryPanel },
  self:         { title: say(SAY, 'bottomDashboard.titleSelf'),        Component: SelfPanel },
  /* v2.3.3527: kept for a stale drill id and a worker without
     caps.achievements, where More's tile is still Journey.
     v2.3.3773: a page of its own beside Achievements, the Character page's
     old records tab moved here (the owner: "journey ... its own icon in the
     more/other apps menus") */
  journey:      { title: say(SAY, 'bottomDashboard.titleJourney'),     Component: JourneyPanel },
  /* v2.3.3527: the Achievements page (dash/AchievementsPanel.jsx): More's
     Journey tile against a worker that grants them (the owner's decision 6),
     and your AP number on Life Skills.  `Head`: drawn in the drilled page's
     header row, right of "◂ ACHIEVEMENTS" (the owner's ChatGPT review: the
     AP, the count and the title there, so the page's 191 px go to its rows) */
  achievements: { title: 'Achievements', Component: AchievementsPanel, Head: AchievementsHead },
  /* v2.3.1265: Quests toolbar destination — read-only quest log.
     v2.3.1298: questDetail = the per-quest drill (objectives, rewards,
     tracking). */
  quests:       { title: say(SAY, 'bottomDashboard.titleQuests'),      Component: QuestsPanel },
  questDetail:  { title: say(SAY, 'bottomDashboard.titleQuest'),       Component: QuestDetailPanel },
  map:          { title: say(SAY, 'bottomDashboard.titleMap'),         Component: MapPanel },
  /* v2.3.1291 (ChatGPT round-3 §1): the tab says Friends, so the header
     says Friends — one name everywhere (the panel id stays 'social' on
     the wire-free client side; renaming ids resets nothing). */
  /* v2.3.4172: 'Social', its More tile's word now (v2.3.2038's rule) */
  social:       { title: say(SAY, 'bottomDashboard.titleSocial'),      Component: SocialPanel },
  more:         { title: say(SAY, 'bottomDashboard.titleMore'),        Component: MorePanel },
  /* v2.3.3120: the Pets page (dash/PetsPanel.jsx): More -> Pets, and the
     farm's Pet House (docs/PET-TRAPPING-PLAN.md) */
  pets:         { title: say(SAY, 'bottomDashboard.titlePets'),        Component: PetsPanel },
  stats:        { title: say(SAY, 'bottomDashboard.titleStats'),       Component: StatsPanel },
  /* v2.3.1296 (round-5): expanded header says LIFE SKILLS to separate
     these from Hero's combat attributes; the toolbar label stays
     Skills.  v2.3.1312: the skillDetail drill is retired — the
     per-skill detail renders IN-PANEL inside SkillsPanel now. */
  skills:       { title: say(SAY, 'bottomDashboard.titleSkills'), Component: LifeSkillsDoor },   /* v2.3.6694 (card UI2-life): the new landing under the frame, today's under ?ui2=0 */
  encyclopedia: { title: say(SAY, 'bottomDashboard.titleCodex'),       Component: EncyclopediaPanel },
  guild:        { title: say(SAY, 'bottomDashboard.titleGuild'),       Component: GuildPanel },
  /* v2.3.3481: the 2026-10-19 UI review -- headed 'Ranks', the More tile's
     word (v2.3.2038's rule: what you tap and what opens carry one name);
     "Leaderboard" is too long for a six-across tile.  The Town Hall's row
     and the profile's button still say Leaderboard: they describe the
     board, and renaming them is the owner's taste. */
  /* v2.3.4172: 'Leaderboards', the word in the owner's More list (its tile
     breaks "Leader-boards" where six across has no room, as Achievements'
     did) -- one name for the tile and the page, v2.3.2038's rule */
  leaderboard:  { title: 'Leaderboards', Component: LeaderboardPanel },
  /* v2.3.6692 (card UI2-ranks): under the frame, Ranks' own pages (dash/RanksLanding.jsx reads which from the
     entry, its `sel` the group or the board; the header's word is dash/rankWords.js ranksTitle's) */
  ranksGroup:   { title: say(SAY, 'bottomDashboard.titleRanksPage'), Component: LeaderboardPanel },
  ranksPoints:  { title: say(SAY, 'bottomDashboard.titleRanksPage'), Component: LeaderboardPanel },
  ranksBoard:   { title: say(SAY, 'bottomDashboard.titleRanksPage'), Component: LeaderboardPanel },
  /* v2.3.3526: headed as its More tile is labelled -- Party once clans are
     parties (caps.clanparty), Clan under the kill switch (MorePanel
     `labelFor`; v2.3.2038's rule: what you tap and what opens carry one name) */
  clan:         { get title() { return say(SAY, clanPartyOn(getState()) ? 'bottomDashboard.titleParty' : 'bottomDashboard.titleClan'); }, Component: ClanPanel },
  feedback:     { title: say(SAY, 'bottomDashboard.titleFeedback'),    Component: FeedbackPanel },
  about:        { title: say(SAY, 'bottomDashboard.titleAbout'), Component: AboutPanel },   /* v2.3.2820: privacy, rules, credits (demo audit) */
  settings:     { title: say(SAY, 'bottomDashboard.titleSettings'),    Component: SettingsPanel },
  /* v2.3.1143: Login Key display + device transfer. */
  /* v2.3.2038: titled 'Login Key' to match the More tile that now opens it
     directly -- what you tap and what opens should carry one name. */
  /* v2.3.4172: More -> Account: Log out / Switch character, then the key
     (the owner's review: "Switch character / logout: More → Account") */
  account:      { title: say(SAY, 'bottomDashboard.titleAccount'),     Component: AccountPanel },
  /* v2.3.4172: what the bell in the world's corner showed (the owner: "The
     notification bell could also move to More, retaining an unread badge") */
  notifications: { title: say(SAY, 'bottomDashboard.titleNotifications'), Component: NotificationsPanel },
  /* v2.3.235 (Phase 5): Tier 2 spec allocation panel. */
  /* v2.3.1236: owner feedback — stat screen shows the six combat skills;
     Weapons menu renamed Build (display string only; the t2 id and
     WEAPON_* internals keep their names). */
  t2:           { title: say(SAY, 'bottomDashboard.titleBuild'),       Component: T2Panel },
  /* v2.3.1283: nav-system destination roots.  v2.3.1286: Hero gets its
     dedicated expanded sheet.  v2.3.1291 (ChatGPT round-3 §1): Hero
     OWNS identity/stats/build now — the Self and Stats tiles left the
     More launcher; their PANELS entries stay only so stale drill ids
     in old sessions don't render a blank sheet. */
  bag:          { title: say(SAY, 'bottomDashboard.titleBag'),         Component: InventoryPanel },
  hero:         { title: say(SAY, 'bottomDashboard.titleBro'),         Component: HeroExpanded },   /* v2.3.4172: the Bro page */
  item:         { get title() { return itemPageTitle(); }, Component: ItemPage },   /* v2.3.6687: the one item page (dash/ItemPage.jsx; card UI2-gear) */
  /* v2.3.6693 (card UI2-codex): a monster's showcase and its doors, the item page's Found from (dash/codexPageOpen.js) */
  codexMonster: { get title() { return codexPageTitle('codexMonster'); }, Component: CodexDoorPage },
  codexCombat:  { get title() { return codexPageTitle('codexCombat'); }, Component: CodexDoorPage },
  codexLoot:    { get title() { return codexPageTitle('codexLoot'); }, Component: CodexDoorPage },
  codexHabitat: { get title() { return codexPageTitle('codexHabitat'); }, Component: CodexDoorPage },
  codexStory:   { get title() { return codexPageTitle('codexStory'); }, Component: CodexDoorPage },
  codexFound:   { get title() { return codexPageTitle('codexFound'); }, Component: CodexDoorPage },
  /* v2.3.6696 (card UI2-pets): Pets' Owned, a pet's page and All (the journal), dash/petsPageOpen.js */
  petsOwned:    { get title() { return petsPageTitle('petsOwned'); }, Component: PetsFramePage },
  petsOne:      { get title() { return petsPageTitle('petsOne'); }, Component: PetsFramePage },
  petsAll:      { get title() { return petsPageTitle('petsAll'); }, Component: PetsFramePage },
  /* ═══ v2.3.2163: THE DASHBOARD, AS A DESTINATION — LANDSCAPE ONLY ═══
     Owner: "I can see 8 slots playing in [portrait] view (plus space for
     combat skills) so this should translate to 8 slots of space viewable
     in landscape."  Portrait's resting columns row IS this view, so
     portrait never routes here (NavRail's dashboard tap rests there); the
     landscape side sheet opens it as a destination: the same bag grid at
     the same PORTRAIT tile size (vwBasis = the device's short side),
     combat pills stacked below in the vertical space, scrolling as one
     column. */
  dashboard:    { title: say(SAY, 'bottomDashboard.titleDashboard'),   Component: function LandDash() {
    /* v2.3.3687: on a computer playing wide the column is an upright phone's
       width (deskWide.js DESK_SHEET_W), so the dashboard is the upright band's
       own row -- the bag and the combat skills side by side, at that width --
       not the 2-wide stack a sideways phone's narrow column needs */
    var desk = deskWideActive();
    return React.createElement('div', {
      style: desk ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } : { flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' },
    }, React.createElement(DashColumns, {
      R: (window._gameState && window._gameState.current && window._gameState.current.rpg) || null,
      stacked: !desk,
      desk: desk,
      vwBasis: desk ? DESK_SHEET_W : Math.min(playVw(), playVh()),
    }));
  } },
  /* v2.3.6695 (card UI2-feats): Feats' pages past its landing (the landing is `achievements`, a frame page:
     dashDests.js FRAME_PAGES), each drawn from its frame entry by sheet/FeatsPage.jsx FeatsPages, in the lazy Achievements script */
  featsMedals:    { title: featsWord('featsMedals'), Component: DashFeatsPages },
  featsCommon:    { title: featsWord('featsCommon'), Component: DashFeatsPages },
  featsRare:      { title: featsWord('featsRare'), Component: DashFeatsPages },
  featsArena:     { title: featsWord('featsArena'), Component: DashFeatsPages },
  featsSuperrare: { title: featsWord('featsSuperrare'), Component: DashFeatsPages },
  featsMedal:     { title: featsWord('featsMedal'), Component: DashFeatsPages },
  featsAp0:       { title: featsWord('featsAp0'), Component: DashFeatsPages },
  featsAp1:       { title: featsWord('featsAp1'), Component: DashFeatsPages },
  featsAp2:       { title: featsWord('featsAp2'), Component: DashFeatsPages },
  featsQuests:    { title: featsWord('featsQuests'), Component: DashFeatsPages },
};

/* v2.3.1283: the six toolbar destinations (nav-system spec).  Chat left
   the toolbar (owner) — the composer opens by tapping your own
   character in the world (BroTown self-tap gate).
   v2.3.1288 (PR B): every destination has a compact view now — the
   `compact:false` promotion flag and the compactless registration are
   gone (the bus keeps the mechanism, registered empty). */
/* v2.3.3687: the computer's column opened once a page load (BottomDashboard) */
let _deskOpened = false;

/* v2.3.4877, lifted out v2.3.4878: PUT THE BAG IN FRONT, the way the Gear
   button and the Bro card's Equipment row go there (BroCard openGear): the
   band at rest, unfolded; with the old side column (?oneband=0, sideways),
   its 'dashboard' page.  For a window that works through the band's own bag
   tiles (the trade, Diego's shop) as it OPENS -- see the effect below. */
function bagToFront() {
  try {
    const bus = dashboardPanelBus;
    const onBag = bus.state.mode === 'expanded' && bus.current() === 'dashboard';
    if (playIsLandscape()) {
      if (!onBag) bus.open('dashboard');
    } else if (bus.state.mode === 'expanded' && !onBag) {
      bus.toBar();
      if (dashMinBus.min) dashMinBus.set(false);
    }
  } catch (e) { /* the window still works through its own lanes */ }
}

const DESTINATIONS = [
  { id: 'bag',    label: say(SAY, 'bottomDashboard.navBag'),     icon: '/icons/ui/nav-inventory.webp?v=2.3.1224' },
  /* v2.3.4172: "Bro" -- the owner's word for the page that is you (the id
     stays 'hero': tests, hooks and the guide arrow key on it, TRAPS §29) */
  { id: 'hero',   label: 'Bro',     icon: '/icons/ui/panel-self.webp?v=2.3.1224' },
  /* v2.3.1331 (owner art drop): dedicated life-skills crest replaces
     the borrowed panel-skills art (magenta knocked out, 256px webp). */
  { id: 'skills', label: say(SAY, 'bottomDashboard.navSkills'),  icon: '/icons/ui/nav-lifeskills.webp?v=2.3.1331' },
  { id: 'social', label: say(SAY, 'bottomDashboard.navFriends'), icon: '/icons/ui/nav-friends.webp?v=2.3.1224' },
  { id: 'quests', label: say(SAY, 'bottomDashboard.navQuests'),  icon: '/icons/ui/panel-quests.webp?v=2.3.1224' },
  /* v2.3.3215 (owner: "Are you able to fit the codex as another dashboard
     button?"): More's own Codex picture, so what you tapped there and what you
     tap here are the same thing. */
  { id: 'encyclopedia', label: say(SAY, 'bottomDashboard.navCodex'), icon: '/icons/ui/panel-encyclopedia.webp?v=2.3.1224' },
  /* v2.3.4393 (owner: "make room for a new 'leaderboards' button on the
     dashboard (I think this is already in the 'more' button)"): More's own
     Leaderboards picture.  "Ranks" on the button: "Leaderboards" is twelve
     letters and a phone's button holds six ("Quests", NavRail's badge); the
     page, the button's tooltip and its spoken name say Leaderboards
     (`title`). */
  { id: 'leaderboard', label: say(SAY, 'bottomDashboard.navRanks'), title: say(SAY, 'bottomDashboard.navRanksTitle'), icon: '/icons/ui/panel-leaderboard.webp?v=2.3.1224' },
  { id: 'more',   label: say(SAY, 'bottomDashboard.navMore'),    icon: '/icons/ui/nav-more.webp?v=2.3.1224' },
];

/* v2.3.1637 (owner correction to their own mockup: "it should be a new
   icon that represent a dashboard"): the rail's SEVENTH button, first in
   the stack.  The resting three-column band is a destination like any
   other and was the one state the toolbar could never light, because bar
   mode lights nothing.  panel-stats is the painted set's bar-chart-with-
   rising-arrow -- the only "your numbers" glyph in it, and used on one
   legacy screen otherwise, so it costs no collision.  Tapping it closes
   to rest (toBar) rather than opening a panel; there is no 'dashboard'
   entry in DESTINATIONS and the bus never sees the id.
   v2.3.3784, the owner: "Instead of the bar graphs for the dashboard button
   that brings up the inventory slots and 3 primary combat skills I actually
   think a bag icon mini combat icons would be better" -- its picture is now
   nav-dashboard.png, the sack with the sword, bow and staff small across its
   front (tools/ui/make-dash-bag-icon.mjs); panel-stats stays the stat
   screen's. */
/* v2.3.1637b (owner): HERO is not in the rail — "the hero can just be
   pressing on the icon of the hero up top".  IdentityStrip's portrait
   carries it in band mode, which is the v2.3.1294 rule the ribbon's own
   Hero button already followed (the icon WAS the player's bust).  One
   fewer rail button is also ~32px of band height back. */
/* v2.3.1638 (owner): FOUR buttons — "just keep the dashboard, bag,
   quests, and friends buttons on that left side".  Hero was already the
   identity row's portrait (v2.3.1637b); Skills and More leave the rail
   here.
   MORE IS PINNED LAST, at the rail's bottom (owner: "you can add the
   more at bottom", immediately after the four-button cut).  It has to be
   somewhere: 'more' is the ONLY entry to Journey, Codex, Ranks, Clan,
   Guild and Settings — and Settings is the only route to Account, which
   holds the login key for device transfer.  Dropping it would have
   stranded all seven behind a screen nothing opens.

   v2.3.1639 (owner: "change left navigation to just dashboard, bag, and
   more"): Quests and Friends leave the rail too.  Neither is listed in
   MorePanel, so they join the stranded set below.

   STILL STRANDED, and now three: 'skills', 'quests' and 'social'.  The life
   skill tree (cooking / fishing / mining) lost its last entry point when
   the quick bar went at v2.3.1636 — the destination works, MorePanel
   does not list it, and nothing on screen opens it. */
/* v2.3.1651 (owner: "add one more button to the dashboard navigation to
   the right of bag for quests — I think those are the main buttons people
   will use").  FOUR now: Dashboard, Bag, Quests, More.  Quests slots in
   before More rather than after it, so More stays the last thing in the
   row — it is the overflow, and an overflow that is not on the end reads
   as just another destination. */
/* v2.3.1654 (owner: "you can replace bag view navigation with the
   character view").  Dashboard, Character, Quests, More.

   Bag's button had nothing left to open.  Since v2.3.1653 the resting
   dashboard IS the bag — four columns, its own filter header, and now its
   own scroll — so a Bag destination would have been a second, slightly
   wider copy of the screen you are already looking at.  The character
   view is what actually gained content in that trade (Hero > Overview
   took the equipped slots and their stat cards), so it takes the button. */
/* v2.3.1655 (owner: "make room for one more navigation button for
   lifeskills"): FIVE — Dashboard, Character, Quests, Skills, More.  Skills
   goes before More for the same reason Quests did at v2.3.1651: More is
   the overflow and has to stay on the end. */
/* v2.3.3215 (owner: "Are you able to fit the codex as another dashboard
   button?"): SIX -- the Codex goes before More, which is the overflow and
   stays on the end (v2.3.1651's reason).  It still has its tile in More too,
   as Quests and Life Skills do.  The width it needed came from the drill's
   back chip, which left this row for the panel's own header (the owner's
   choice: sheetGeometry IDENTITY_MIN_LINE). */
/* ═══ v2.3.4172: FIVE -- GEAR, BRO, QUESTS, CODEX, MORE ═══
   The owner: "I want to consolidate the dashboard area as much as possible
   (limit lots of buttons to switch between different context)", with his
   table: Gear (the bag, the figure, what you wear, stats, gold), Bro (you:
   your picture and card, combat stats and skills, points, achievements),
   Codex, and More (the map, social, settings, account).  Asked, he kept
   Quests on its own button ("the quest journal is the main 'what do I do
   next' help for new players, so it stays one tap away") and moved Life
   Skills inside Bro (a page under it, the Bro card's Life Skills row its
   door; the bus puts 'skills' there, and L opens it).  The ids stay what they were -- 'dashboard' is Gear, 'hero' is
   Bro -- because tests, the coach and the guide arrow key on them; only the
   words changed (aria-label and title: the buttons stay icon-only). */
/* ═══ v2.3.4393: SIX -- GEAR, BRO, QUESTS, RANKS, CODEX, MORE ═══
   The owner, 2026-11-09: "I want to reorganize the 'quests' section and make
   room for a new 'leaderboards' button on the dashboard (I think this is
   already in the 'more' button)."  The Leaderboards leave More for a button
   of their own, between Quests and the Codex -- the two things you do, then
   the two things you look up -- with More still last (v2.3.1651: the
   overflow stays on the end).  The room comes out of the five: 48 px each at
   390 where they were 58 (sheetGeometry RAIL_COUNT; six were 44 at 390 from
   v2.3.3215 to v2.3.4172), the words still under the pictures. */
const RAIL_ORDER = ['hero', 'quests', 'leaderboard', 'encyclopedia', 'more'];
/* ═══ v2.3.6924: ONE BRO TAB (card OG part 3; the owner, 2026-12-01: "I really like the system prototyped here
   where "bro" is consolidated into one menu") ═══
   Under the former look the row is Close, Bro, Quests, Ranks, Codex, More: Gear's button ('dashboard', the id kept
   for the tests, the coach and the guide arrow) is named Bro and wears your face and Bro's points glow; Bro's own
   button ('hero') leaves the row, its page still reached by name (the Points window).  `?onebro=0` the two tabs. */
const ONE_BRO_ROW = (() => { try { return oneBroWanted(); } catch (e) { return false; } })();
const RAIL_ITEMS = [
  ONE_BRO_ROW
    ? { id: 'dashboard', label: say(SAY, 'bottomDashboard.navBro'), icon: '/icons/ui/nav-dashboard.png?v=2.3.3784', face: true }
    : { id: 'dashboard', label: say(SAY, 'bottomDashboard.navGear'), icon: '/icons/ui/nav-dashboard.png?v=2.3.3784' },   /* v2.3.3784: the bag and its three fights; v2.3.4172: "Gear" */
  /* v2.3.7241: put the Points button back in the space the merged Bro tab freed. */
  ...(pointsShortcut ? [{ id: 'hero', label: say(POINTS, 'pointsTraining.points'), icon: POINTS_ICONS.shared, points: true, run: openPoints }] : []),
  ...oneBroRail(RAIL_ORDER, ONE_BRO_ROW).map(id => DESTINATIONS.find(d => d.id === id)).filter(Boolean),
];

/* v2.3.1350 (owner): the COMPACT_VIEWS registry and the six compact
   glance views are RETIRED — bar and expanded are the only two nav
   states now (files deleted; git history has them). */

/* v2.3.4470: `?bandbeat=0` -- the band's 200 ms redraw in one piece, as before (see the beat, below) */
const BAND_BEAT_WHOLE = (() => { try { return /(^|[?&])bandbeat=(0|off|false)(&|$)/.test(window.location.search || ''); } catch (e) { return false; } })();

/* ═══ v2.3.6681: THE NEW FRAME (card UI2-frame): its own pages (drawn by the
   frame, titled by the header), a page's name, and the pages the worker offers
   (a resumed Menu whose page is gone falls to its root: dashNav's 'menu') ═══ */
const FRAME_ACTIVE = Object.freeze({ title: '', Component: null });
let _capsNow = null;
const CAP_PAGES = Object.freeze({ pets: 'petbook', achievements: 'achievements',
  petsOwned: 'petbook', petsOne: 'petbook', petsAll: 'petbook' });   /* v2.3.6696: Pets' pages, as Pets */
dashboardPanelBus.setOffers((id) => !!(PANELS[id] || FRAME_PAGES[id]) && (!CAP_PAGES[id] || !_capsNow || !!_capsNow[CAP_PAGES[id]]));
const titleOf = (id) => (id === 'menu' ? doorWord('dashFrame.menu') : FRAME_PAGES[id] ? doorWord(FRAME_PAGES[id]) : ranksTitle(id, dashboardPanelBus.nav()) || (PANELS[id] && PANELS[id].title) || doorWord('dashFrame.page'));

/* ═══ v2.3.7191: THE BEAT'S KEY HOLDS WHAT THE RESTING BAND DRAWS (game/bandLook.js) ═══
   v2.3.7182 put the band's 200 ms beat behind drawOnChange with a key of the zone, HP, mana, stamina, gold, the
   level, the hand, the points to spend, the weapon bag's length and three marks.  The band is BroTown's sibling,
   so that beat is its only redraw from the game's state, and what the key left out stood still: a player chopping
   with full pools sees a stack's count stand while the bag fills; the Quests dot never lit by the beat (the key
   asked readyQuestCount for the character where it reads the state: always 0); More's badge went by two fields
   nothing writes; the worn cells, a "?" piece's reveal, the name, the chips and the pet were in no key.  And HP,
   mana and stamina drew the whole band on every tick of a regen though the one Bro tab draws no vitals.
   (Read from the code and played in node, server/test/band-look.test.mjs: none of it was seen on a phone.)
   Two helpers, so the key is made from what the render reads:
     bandDots   the row's marks, made HERE for the render and for the key (they were worked out in the render);
     bandFacts  what bandLook wants, each read by the function the Gear tab and the one Bro card draw it with.
   Open, or with a window working through the bag, a pick, a lit badge or another player shown, every look draws,
   as before v2.3.7182.  No switch of its own: `?bandbeat=0` still draws the beat in one piece. */
/* the three weapon chips' skills, found as the card finds them (dash/OneBroCard.jsx chipStates) */
const CHIP_SKILLS = ONE_BRO_CHIPS.map((cat) => {
  const w = BRO_WEAPONS.find((x) => x.cat === cat);
  return WEAPON_SKILLS.find((x) => x.key === (w && w.skill)) || null;
});
/** The row's marks: `dots` by button id, `pts` the points to spend, `skillsNew` an unseen level-up.
    `withSocial`: Social's too (the render, and the frame's Menu mark; it reads the friends' store, and the
    former look's row has no Social button to wear it). */
function bandDots(Sb, withSocial) {
  /* v2.3.1296 (round-5): actionable badges only — skills: unviewed
     level-ups; quests: READY turn-ins (v2.3.1298); hero: the GLOBAL
     unspent-point total (v2.3.1311, one definition since v2.3.1635);
     social: pending requests + unread DMs, else an online dot.  The Bag's
     circle dot was removed at v2.3.1315 (owner) — the pickup pulse and
     the in-bag sparkles stay. */
  /* v2.3.4172: Life Skills are inside Bro now, so an unseen level-up marks
     Bro (a plain dot when there are no points to count) and More carries the
     bell's unread count (More -> Notifications) */
  const _skillsNew = hasUnseenLevelUps((Sb && Sb.rpg) || {});
  const _pts = unspentPointsTotal(Sb && Sb.rpg);
  const dots = {
    skills: _skillsNew,
    /* v2.3.3140: ...or a season tier waiting to be claimed (dailyRewards.js).
       Only a reward that is really there -- not the free spin, which would
       light the dot every day for players who never gamble. */
    quests: readyQuestCount(Sb) > 0 || rewardsWaiting(Sb) > 0,
    hero: pointsShortcut ? _pts : _pts > 0 ? _pts : (_skillsNew ? true : 0),
    /* v2.3.6924: the one Bro tab carries Bro's mark */
    ...(ONE_BRO_ROW ? { dashboard: pointsShortcut ? _skillsNew : _pts > 0 ? _pts : (_skillsNew ? true : 0) } : null),
    more: notifUnread(Sb) + spinOnMore(Sb, ui2FrameOn(), loginSpinBus.get()),   /* v2.3.6930: + a ready spin, with no top bar */
    /* v2.3.3215: the monsters whose codex page has something you have not
       looked at yet -- the cards' NEW (game/monsterCodex.js), counted */
    encyclopedia: codexFreshCount(Sb),
    social: !withSocial ? false : (() => {
      try {
        const actionable = friendsSrv.requestsIn().length + friendsSrv.unreadTotal();
        if (actionable > 0) return actionable;
        return getFriendRows(Sb).some(r => r.online) ? 'online' : false;
      } catch (_e) { return false; }
    })(),
  };
  return { dots, pts: _pts, skillsNew: _skillsNew };
}
/** The facts of the band's look at this moment, for bandLook.  `S0` the game's state as the last draw held it,
    `shape` that draw's shape ({ land, folded, frame }), `ident` a number for each spare piece (the beat's own). */
function bandFacts(S0, shape, ident) {
  const sh = shape || {};
  const gt = gearTabBus.state;
  const f = {
    S: S0 || null,
    open: dashboardPanelBus.state.mode !== 'bar',
    /* the shop and a trade work through the bag's squares; a pick, the Gear tab's menus, a page of the card, an
       item's card, another player's panels and a lit ATK or DEF all show the character live */
    busy: !!(gt.sel || gt.menu || gt.more || oneBroBus.state.page || shopBus.open || tradeBagBus.open
      || itemDetailBus.state.open || dashInspectBus.state.id != null || statTapBus.state),
    /* the worker's caps came, or came again: the draw takes them (`_capsNow`, which pages the band offers) */
    stale: ((S0 && S0._serverCaps) || null) !== _capsNow,
    land: !!sh.land, folded: !!sh.folded, frame: !!sh.frame,
  };
  if (!S0 || f.open || f.busy || f.stale || f.land) return f;
  const d = bandDots(S0, f.frame);
  if (f.frame) { f.menu = frameMarks(d.dots, d.pts, d.skillsNew).menu; f.people = chatPeopleDot(S0).dock; }
  else f.rail = RAIL_ITEMS.map((it) => d.dots[it.id]);
  const R0 = S0.rpg || null;
  if (f.folded || !R0) return f;
  f.hidden = shownUnrevealed;
  f.ident = ident;
  f.locks = lockedKeysInOrder().join(',');
  f.cape = getCape();
  f.equip = getEquip('chest') + ',' + getEquip('shirt') + ',' + getEquip('legs');
  if (f.frame) return f;
  f.level = charLevel(R0);
  f.oneBro = ONE_BRO_ROW;
  if (!ONE_BRO_ROW) { f.hp = toDisplayHp; return f; }
  f.tab = oneBroBus.state.tab;
  f.skillsNew = d.skillsNew;
  if (f.tab === 'skills') f.tiles = lifeTiles(R0, null, null);
  else f.chips = CHIP_SKILLS.map((s) => { const k = s ? combatSkillState(R0, s) : null; return k ? [k.lvl, k.unspent, xpFrac(k.xp)] : null; });
  f.pet = activePet(S0);
  return f;
}

export const BottomDashboard = () => {
  /* v2.3.3049: OPEN, then the sword and the shield (then the bow and the
     staff) flash until worn -- the owner's first-quest flashes (gearFlash.js).
     Mounted with the band, which is on screen for the whole of play. */
  useEffect(() => startGearFlash(() => (typeof window !== 'undefined' && window._gameState) ? window._gameState.current : null), []);
  const [, force] = useState(0);
  const [tooltip, setTooltip] = useState('');
  const dashRef = useRef(null);
  /* v2.3.2119: folded = columns row gone, identity row (and this component)
     still here.  Initialised from the bus — the preference is persisted and
     this component remounts on reconnect (the v2.3.2085 lesson). */
  const [dashMin, setDashMin] = useState(() => dashMinBus.min);
  /* ═══ v2.3.2157: WHICH SHAPE IS THE BAND? ═══
     Owner: "Landscape would be an optional view."  Self-subscribed from
     playIsLandscape() exactly the way ElementBurstButton and SpecialChargePie
     already do -- the shell's orientation, not the window's (a desktop
     monitor is landscape while the aspect-locked play shell is portrait,
     playViewport's two-widths law).  Sideways, the band is the identity row
     alone and an open destination renders as a SIDE sheet beside the world
     rather than the band growing. */
  const [land, setLand] = useState(() => playIsLandscape());
  /* ═══ v2.3.2174: WHICH EDGE THE PANEL TAKES ═══
     Owner, sideways on a real iPhone: "The iPhone has a punch hole that's
     awkward since it goes right through the menus."  BroTown's resize()
     measures both safe-area insets and stamps the CLEAR edge on <html>;
     this reads that one answer rather than measuring again, so the panel,
     the world offset and the CSS can never disagree about which side it is.
     'left' whenever there is no Island to dodge (a browser tab, Android,
     desktop, every headless run) -- the side the owner asked for. */
  const [side, setSide] = useState(() => {
    try { return document.documentElement.getAttribute('data-dash-side') || 'left'; }
    catch (e) { return 'left'; }
  });
  /* v2.3.4182: the nav row fills the band's centred block (sheetGeometry
     navRowFills): the one band, not a phone on its side, buttons at their
     ceiling -- a tablet, a computer.  A phone's row is unchanged. */
  const navFillNow = () => oneBandActive() && !bandSideways()
    && navRowFills(playVw(), typeof window !== 'undefined' ? (winVh() || 844) : 844);   /* v2.3.6241: winVh, kept (card HB PR 2) */
  const [navFill, setNavFill] = useState(navFillNow);
  useEffect(() => {
    const onR = () => {
      setLand(playIsLandscape());
      setNavFill(navFillNow());
      try { setSide(document.documentElement.getAttribute('data-dash-side') || 'left'); }
      catch (e) { /* teardown: the next event heals it */ }
    };
    window.addEventListener('resize', onR);
    window.addEventListener('orientationchange', onR);
    /* The stamp is written INSIDE resize(); a listener registered here can
       run before it on the very same event, so re-read once the frame has
       settled.  Cheap: two attribute reads per rotation. */
    const onSettle = () => setTimeout(onR, 320);
    window.addEventListener('orientationchange', onSettle);
    return () => {
      window.removeEventListener('resize', onR);
      window.removeEventListener('orientationchange', onR);
      window.removeEventListener('orientationchange', onSettle);
    };
  }, []);
  useEffect(() => dashMinBus.subscribe(setDashMin), []);
  useDashScrollBack();   /* v2.3.6681: a page up again gets its kept scroll back (dash/dashScroll.js; card UI2-frame) */
  /* v2.3.2178: the landscape dock's box and the room panels keep clear of
     it, from one seam (sheetGeometry.landDockFootprint).  Recomputed every
     render like the other playVw()-derived numbers here -- the component
     already re-renders on resize, orientationchange and the 200ms force. */
  const landDock = landDockFootprint(playVw(), playVh());
  /* v2.3.1025: the BUILD/stats column rect -- the loadout equip picker docks
     over it (to the right of the loadout cells) so switching categories never
     moves the menu or covers the loadout, and it can't exceed the dashboard. */
  /* ═══ v2.3.4470: THE BAND'S FIVE-A-SECOND REDRAW LETS THE FRAME IN ═══
     The whole-game sweep of what holds the page (tools/qa/mp/mp-heldsweep.mjs,
     docs/specs/held-sweep.md) found this beat everywhere it looked: the whole
     band -- the gear tab and every column under it -- redrawn five times a
     second for as long as you play, each one 4 to 14 ms of the page's one
     thread IN ONE PIECE, between two frames (a frame on a 120 Hz screen is
     8 ms).  The band reads the game's live state, so the beat stays; but as
     a TRANSITION React draws it in pieces of 5 ms and lets a frame in between
     them (the root is a concurrent one: main.jsx createRoot).  And not at all
     while the tab is hidden.  `?bandbeat=0`: in one piece, as before. */
  /* v2.3.7182: dirty-gate the 200ms resting-bar beat via drawOnChange (open
     panels stay live at 5 Hz; resting bar only re-renders when a visible HUD
     value or badge actually changes). Reads stateSnapRef (zero new open-hand). */
  /* v2.3.7191: ...and that key left out most of what the resting band draws (a stack's count, the Quests dot,
     More's badge, the worn cells, the chips: the note over bandDots, above).  The key is game/bandLook.js's now,
     from bandFacts; the saving stays (at rest a look is a few reads, and nothing is drawn). */
  const stateSnapRef = useRef(null);
  const bandShapeRef = useRef(null);
  useEffect(() => {
    const st = drawStore();
    /* v2.3.7191: a number for each spare piece, the same while it is the same object: the bag orders its squares
       by when it first saw each object (bagModel.js stampStash), so a list the worker sends again is a new order */
    const seen = new WeakMap();
    let seenN = 0;
    const ident = (p) => {
      if (!p || typeof p !== 'object') return 0;
      let n = seen.get(p);
      if (!n) { n = ++seenN; seen.set(p, n); }
      return n;
    };
    const id = setInterval(() => {
      /* v2.3.7360 (card SHT): a hit taken outside a safe place with the tall sheet up folds it (the menus3 rule:
         no fight fought blind); one compare of the hurt stamp, before the draw's gate (tallSheetWire.js) */
      try { tallHitTick(stateSnapRef.current); } catch (e) { /* its own */ }   /* the state the band was handed (zero new open-hand) */
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        let look;
        try { look = bandLook(bandFacts(stateSnapRef.current, bandShapeRef.current, ident)); }
        catch (e) { look = { key: '', moving: true }; }   /* a look that cannot be made draws, as before v2.3.7182 */
        if (!drawNow(st, look.key, look.moving)) return;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (BAND_BEAT_WHOLE) force(v => v + 1);
      else startTransition(() => force(v => v + 1));
    }, 200);
    return () => clearInterval(id);
  }, []);
  /* v2.3.1235: batch-4 state-correction §2 — an anchored stat tooltip
     must not linger over a freshly opened panel: clear it on every
     panel-bus event (it did NOT clear before; only the 3s timer did). */
  /* ═══ v2.3.1698: THE ITEM CARD GOES WITH THE PANEL THAT OPENED IT ═══
     Found in a headless playtest of the early game: equip the starter
     sword from Character > Weapon > CHANGE, then walk out of town.  The
     equip card was still floating mid-screen over the World View, over
     Verdant Wilds, and back in town again — it outlived the Character
     panel, the destination switch, the collapse to the toolbar AND two
     zone changes.  It then sat on top of Mayor Bro's turn-in dialogue and
     covered the Turn In Quest button, which is how a UI nit became a
     quest you cannot hand in.  (Its scrim swallows the tap that dismisses
     it, so the player's first tap anywhere is spent on the ghost card.)
     Same shape, same reason, as the v2.3.1235 tooltip line above — a
     floating layer anchored to a panel must not survive that panel.
     Gated on an ACTUAL destination/mode change, not on every bus emit:
     every itemDetailBus.open() call site lives INSIDE a panel view and
     none of them navigates, so a change-gated close can never race a
     card that is only just opening. */
  useEffect(() => {
    let last = dashboardPanelBus.root() + '|' + dashboardPanelBus.state.mode;
    return dashboardPanelBus.subscribe(() => {
      const now = dashboardPanelBus.root() + '|' + dashboardPanelBus.state.mode;
      if (now !== last) { last = now; itemDetailBus.close(); }
      setTooltip(''); force(v => v + 1);
    });
  }, []);
  /* v2.3.1312 (round-8 §Badges): the pickup watcher lives HERE — the
     dashboard is mounted in every snap mode.  It used to live in
     BagCompact, which unmounts at bar (the resting default!) and
     expanded, so pickups made while resting never badged the toolbar
     and inspections from the expanded grid never cleared it.  New bag
     keys register as unseen; opening a matching detail card marks
     seen.  Stack quantity increments reuse their key — no re-badge. */
  useEffect(() => {
    let prev = null;
    /* v2.3.2815: stack sizes too, so a growing stack can bump its count */
    let prevCount = null;
    let lastSig = '';
    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const S = window._gameState && window._gameState.current;
      if (!S || !S.rpg) return;
      /* v2.3.7182: cheap bag fingerprint before building full getBagEntries() list */
      /* v2.3.7191: ...which was the lists' lengths and the stacks' counts, and blind to the worn cape: a cape
         taken off comes back into the bag (bagModel.js wornCapeKey) with no count changed, so its square was not
         marked new, and did not pop in, until some other stack moved.  The mark is bandLook.js's bagMark now
         (the stacks, and each spare piece in its place: the walk the beat's key makes), and the cape. */
      const R = S.rpg;
      const sig = bagMark(R) + '|' + getCape();
      if (sig === lastSig) return;
      lastSig = sig;
      /* v2.3.1636: sampleQuickbar retired with the quick bar.  It existed
         to remember which life skill and which two combat skills you last
         trained, so nine cells could pick three to show; the COMBAT
         column shows all six parents and needs no such memory. */
      const entries = getBagEntries(R);
      const keys = entries.map(bagEntryKey);
      /* v2.3.2815: the same "new key" that badges the pickup also pops it
         into its slot (bagLife.js) -- and a stack that grew bumps its count */
      if (prev) {
        const fresh = keys.filter((k) => !prev.has(k));
        /* a handful at once is loot; a bag's worth at once is the first sync
           after joining, which should not pop every slot in the bag */
        for (const k of fresh) { bagUnseen.add(k); if (fresh.length <= 3) bagLife.arrive(k); }
      }
      const counts = new Map();
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (e.kind !== 'item') continue;
        counts.set(keys[i], e.count || 0);
        if (prevCount && prev && prev.has(keys[i]) && (e.count || 0) > (prevCount.get(keys[i]) || 0)) bagLife.bump(keys[i]);
      }
      prev = new Set(keys);
      prevCount = counts;
    };
    tick();
    const id = setInterval(tick, 400);
    const stopLife = startBagLife();
    const unsubDetail = itemDetailBus.subscribe(() => {
      const t = itemDetailBus.state.open && itemDetailBus.state.target;
      if (!t) return;
      if (t.kind === 'inventory' && t.key) bagUnseen.markSeen(`i-${t.key}`);
      else if (typeof t.kind === 'string' && t.kind.startsWith('stash')) bagUnseen.markSeen(`${t.kind}-${t.index}`);
    });
    const unsubUnseen = bagUnseen.subscribe(() => force(v => v + 1));
    return () => { clearInterval(id); unsubDetail(); unsubUnseen(); stopLife(); };
  }, []);
  /* v2.3.1288: PR B — stamp the snap mode on <html> so pure CSS can dim
     the floating combat chrome (joystick discs + charge pie) while a
     sheet is open; rules live in game.css next to .bt-joystick-zone.
     CSS-driven so the dim never depends on those overlays re-rendering.
     v2.3.1290: also stamp --sheet-h (the sheet's CURRENT snap height in
     px) — overlays that dock above the OPEN sheet (the legacy tooltip
     toast) anchor to it, while world chrome keeps var(--dash-h). */
  useEffect(() => {
    /* ═══ v2.3.2197: THE FORMULA MOVED OUT; THIS OWNS THE LIFETIME ═══
       The arithmetic is in sheetStamp.js now, because three callers need it
       and the day two of them read different formulas they fight -- the
       lesson bandFootprint already taught the canvas watchdog.  What stays
       here is what genuinely belongs to the dashboard: stamping on mount, on
       every bus change, and REMOVING the stamp on unmount.

       v2.3.2196 (the resize listeners) was necessary and not sufficient.  It
       fixed a stamp that never re-ran on rotation; it left the stamp
       edge-triggered, still betting on the browser to send an event with the
       new dimensions on it.  Owner: "upon FIRST joining the game and first
       rotating to landscape SOMETIMES the joysticks are indeed missing" --
       sometimes and first-time is what a lost race sounds like, and iOS is
       specifically known for reporting pre-rotation dimensions on the first
       resize after an orientationchange.  BroTown's resize() and its 500ms
       watchdog now call the same function (see sheetStamp.js), which makes
       --sheet-h level-triggered like every other viewport-derived var: a
       missed or early event heals on the next tick instead of lasting until
       the player happens to open a menu.

       These listeners stay anyway.  They are the FAST path -- no waiting on a
       heartbeat for the common case -- and they keep the dashboard correct on
       its own terms rather than depending on another component being mounted.
       Calling twice costs nothing: stampSheetH skips the DOM write when the
       value has not moved. */
    stampSheetH();
    const unsub = dashboardPanelBus.subscribe(stampSheetH);
    const vv = window.visualViewport;
    window.addEventListener('resize', stampSheetH);
    if (vv) vv.addEventListener('resize', stampSheetH);
    return () => {
      unstampSheetH();
      window.removeEventListener('resize', stampSheetH);
      if (vv) vv.removeEventListener('resize', stampSheetH);
      unsub();
    };
  }, []);
  /* v2.3.1283: snap heights — recomputed on viewport changes with the
     same iOS-keyboard guard the canvas resize uses: when the keyboard
     shrinks visualViewport, HOLD the last value so the sheet doesn't
     jump under the chat composer.  v2.3.1350: the compact snap left
     with the compact state. */
  const [snapPx, setSnapPx] = useState(() => ({
    expanded: expandedSheetHeight(playVw(), playVh()),
    drill: drillSheetHeight(playVw(), playVh()),
  }));
  useEffect(() => {
    const vv = window.visualViewport;
    const recompute = (e) => {
      /* v2.3.6241: the band's own resize (playViewport.js bandResize) moves neither the window nor the play column,
         so these heights stand; it ran here inside the tap, laying the page out (card HB PR 2) */
      if (e && e.btBand === true) return;
      const vw = playVw();   /* v2.3.1715 */
      const vh = vv ? vv.height : window.innerHeight;
      if (vv && window.innerHeight - vh > 100) return; /* keyboard up */
      setSnapPx({ expanded: expandedSheetHeight(vw, vh), drill: drillSheetHeight(vw, vh) });
    };
    recompute();
    window.addEventListener('resize', recompute);
    if (vv) vv.addEventListener('resize', recompute);
    return () => {
      window.removeEventListener('resize', recompute);
      if (vv) vv.removeEventListener('resize', recompute);
    };
  }, []);
  /* v2.3.1312/1307 (retag: #288 owns 1311): BODY drags are gone — the
     sheet body is content, not a handle (drags fought panel scrolling).
     v2.3.1318 (owner: touch/swipe conflicts resolve to THIS session):
     useSheetDrag is retired AGAIN — icon swipes are classified in
     IconButton (pointer events) and routed to bus.advance/retreat; the
     mode change animates the band via the height ternary's 220ms
     transition, so there is no live height-tracking drag and no second
     writer to the band's height.  toolbarRef stays on the frame (tutorial
     anchoring + any future gesture surface).
     v2.3.2196: snapPxRef is GONE.  It existed only to feed the <html>
     stamp effect, and it raced that effect's own resize listener -- both
     listen for the same event, and the ref is written a render later than
     the stamp reads it.  The stamp computes the two heights live now
     (expandedSheetHeight / drillSheetHeight, the same helpers the state
     below uses); the snapPx STATE stays, because the band's own height
     still renders from it. */
  const toolbarRef = useRef(null);
  /* Player-card portrait: a head-and-shoulders render of the player's
     chosen cosmetics (skin / hair / hair color / beard / hat).  Generated
     on mount (captures the login picker) and regenerated if a cosmetic
     changes.  Falls back to the NFT avatar, then the static icon. */
  /* v2.3.1294: the portrait now ALSO feeds portraitStore — the Hero
     toolbar icon below and the Hero identity strip read it (the
     top-right card it used to serve is retired). */
  const [profilePortrait, setProfilePortrait] = useState('');
  useEffect(() => { portraitStore.set(profilePortrait); }, [profilePortrait]);
  /* ═══ v2.3.1835: THE FACE IN THE CORNER IS THE ONE YOU ARE PLAYING ═══
     Owner: "the character displayed in the HUD doesn't match the character
     played anymore."

     Two independent ways this portrait went stale, and both are the same
     class of bug — the picture is generated from a snapshot of eleven stores
     and nothing guaranteed the snapshot was the current one.

     1. A MISSING SUBSCRIPTION.  It READ getFacialHair() but only subscribed
        to onFacialHairColorChange, so changing the beard STYLE repainted
        nothing.  CharacterView, which draws the same figure on the equip
        screen, subscribes to the full set and says why in its own comment:
        "Missing a subscription does not break the picture — it makes it
        STALE, which is worse."  This is that, one store short.

     2. AN UNSEQUENCED ASYNC RACE, which is the one that can go wrong on a
        cosmetic that IS subscribed.  portraitDataUrl is async, several
        regens can be in flight at once (rolling a random bro fires ten
        setters in a row), and `alive` only guards unmount — so whichever
        render FINISHES last won, not whichever STARTED last.  A slow early
        portrait landing after a fast late one leaves the corner showing a
        character you have already changed away from.  A sequence number
        fixes it: only the newest request may set state. */
  useEffect(() => {
    let alive = true;
    let seq = 0;
    let controller;
    const regen = () => {
      const mine = ++seq;
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      if (plainSource) {
        setProfilePortrait('');
        if (starterShown()) starterFace(document.createElement('canvas'), signal)
          .then(url => { if (alive && url && mine === seq) setProfilePortrait(url); })
          .catch(() => {});
        return;
      }
      portraitDataUrl({
        skin: getSkin(), pants: getPants(), shoes: getShoes(),
        hair: getHair(), hairColor: hairColorTarget(getHairColor()),
        facialHair: getFacialHair(), facialHairColor: facialHairColorTarget(getFacialHairColor()),
        headwear: getHeadwear(), hatColor: hatColorTarget(getHatColor(), getHeadwear()), /* v2.3.1927 */
        eyeColor: getEyeColor(),
        eyewear: getEyewear(),
        eyewearColor: eyewearColorTarget(getEyewearColor(), getEyewear()),
        eyeStyle: getEyeStyle(),   /* v2.3.2643 */
        species: getSpecies(),   /* v2.3.2682 */
        shirt: getShirt(), shirtColor: shirtColorTarget(getShirtColor()),
      /* v2.3.6959 (card OG part 38): the head composed at 3x, nearest (characterPortrait.js crispHeadOn; `?crisphead=0` the 96 px) */
      }, true, crispHeadOn() ? CRISP_HEAD_SCALE : 1, starterShown() ? cv => starterFace(cv,signal) : undefined)
      .then(url => { if (alive && url && mine === seq) setProfilePortrait(url); });
    };
    regen();
    const unsubs = [watchStarter(regen), onBroStyleChange(regen), onSkinChange(regen), onHairChange(regen), onHairColorChange(regen),
      onHeadwearChange(regen), onHatColorChange(regen),
      onFacialHairChange(regen), onFacialHairColorChange(regen),
      onShirtChange(regen), onShirtColorChange(regen), onEyeColorChange(regen), /* v2.3.1928 */
      onEyewearChange(regen), onEyewearColorChange(regen), /* v2.3.2361: subscribed in the same change that added the read -- the v2.3.1835 lesson */
      onEyeStyleChange(regen), /* v2.3.2643: same rule, same change */
      onSpeciesChange(regen), /* v2.3.2682: same rule, same change */
      onPantsChange(regen), onShoesChange(regen)];
    return () => { controller?.abort(); alive = false; unsubs.forEach(u => u && u()); };
  }, []);
  /* Native non-passive touchmove preventDefault on the dashboard.
     Stops iOS from interpreting an upward swipe over the bars/buttons
     as a page pan -- which previously caused the dashboard area to
     shake (rubber-band / URL-bar transition).  React's synthetic
     onTouchMove is passive on some Safari versions so preventDefault
     there is ignored; this listener is explicitly passive: false.
     Touches that started inside a scrollable panel (overflow auto/scroll)
     are allowed to bubble untouched so panel content can still scroll. */
  useEffect(() => {
    const el = dashRef.current;
    if (!el) return;
    const onMove = (e) => {
      let node = e.target;
      while (node && node !== el && node.nodeType === 1) {
        try {
          const cs = window.getComputedStyle(node);
          if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') return;
        } catch (_) {}
        node = node.parentNode;
      }
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchmove', onMove, { passive: false });
    return () => el.removeEventListener('touchmove', onMove);
  }, []);

  const stack = dashboardPanelBus.state.stack;
  /* v2.3.1283: two snap points.  `active` (the expanded panel) is only
     truthy in expanded mode — compact renders the destination's compact
     view with no header chrome (spec: compact views are glanceable,
     label-free). */
  const mode = dashboardPanelBus.state.mode;
  const rootId = dashboardPanelBus.root();
  const activeId = stack.length ? stack[stack.length - 1] : null;
  /* v2.3.6681: under the new frame (card UI2-frame) the Menu's root and the
     frame's own pages are pages too (dashDests.js FRAME_PAGES): drawn below
     by the frame, never by PANELS */
  const ui2 = !land && dashboardPanelBus.frameOn();
  const framePage = ui2 && mode === 'expanded' && (activeId === 'menu' || FRAME_PAGES[activeId]) ? activeId : null;
  const active = framePage ? FRAME_ACTIVE : mode === 'expanded' ? (PANELS[activeId] || PANELS[rootId] || PANELS.bag) : null;
  /* v2.3.2119: OPENING A DESTINATION UNFOLDS.  Tapping Bag from a folded
     band means "I want the UI back", and the expanded sheet's own layout
     assumes the resting geometry.  Restoring here (not in the nav handler)
     catches every way a panel can open — nav tap, drill, a panel another
     system pushes. */
  useEffect(() => {
    if (mode === 'expanded' && dashMinBus.min) dashMinBus.set(false);
  }, [mode]);
  /* ═══ v2.3.3399: ...AND SO DOES A WINDOW THAT WORKS THROUGH YOUR BAG ═══
     Diego's drawer ("tap your bag below to sell", v2.3.2059) and the trade
     window (v2.3.2149) work through the band's OWN bag tiles, and a folded
     band draws none (the columns row waits on the fold).  So a new player,
     whose first join arrives folded (v2.3.2495), opened the shop to "tap your
     bag below" with no bag below it, and a trade with nothing to offer from
     -- found by the sweep of 2026-10-17 (mp-shopkeeper).  The same rule as a
     destination: the window that needs the bag brings it back.  Only as one
     OPENS: a player who folds the band with it open is not overruled by the
     next price update. */
  /* ═══ v2.3.4877: ...AND THE TRADE BRINGS THE BAG ITSELF, NOT JUST THE BAND ═══
     The owner, 2026-11-12: "Previously I had it to where you could just tap
     your inventory items to put up items.  Now it only has predetermined pull
     buttons you can tap on in the trade window."  Unfolding was not enough
     once the band had pages of its own (Bro, Quests, Ranks, Codex, More:
     v2.3.4172, v2.3.4393), which stay open while you play (v2.3.1307): a
     player who last looked at their Bro card opened a trade over the Bro card,
     no bag in sight, and the drawer's own pills (the weapon lane, the gold
     steps) were all there was to tap (mp-tradebag, red on main).  So as the
     trade window TAKES the bag (tradeBagBus opens: a live trade, never the
     invite) the bag comes to the front, the way the Gear button and the Bro
     card's Equipment row go there (BroCard openGear): upright the band at
     rest, unfolded; with the old side column, its 'dashboard' page.  Only on
     that edge: a player who taps another page mid-trade is not pulled back.
     The bag stays in front after the trade -- the receipt tosses the goods
     into it.
     v2.3.4878: ...AND SO DOES DIEGO'S SHOP, UPRIGHT.  The same hole: his
     drawer is half a window, "tap your bag below to sell" (v2.3.2059), and a
     tap on him opens it whatever page the band is on, so a player who last
     looked at their Bro card got his shelf over the Bro card and nothing to
     sell from (mp-shopbag, red on main).  The owner asked for the trade's
     fix here too.  Upright only (which, with the one band, v2.3.4072, is
     every screen): the old side column's shop rule is ShopkeeperPanel's own
     (v2.3.3407: it opens the column's bag page and folds it again on the way
     out if it was what opened it -- opening it from here first would rob it
     of that fold).  Its bag stays in front after, as the trade's does. */
  useEffect(() => {
    let was = false;
    let tradeWas = false;
    let shopWas = false;
    const onChange = () => {
      const now = !!(shopBus.open || tradeBagBus.open);
      if (now && !was && dashMinBus.min) dashMinBus.set(false);
      was = now;
      const trade = !!tradeBagBus.open;
      if (trade && !tradeWas) bagToFront();
      tradeWas = trade;
      const shop = !!shopBus.open;   /* v2.3.4878 */
      if (shop && !shopWas && !playIsLandscape()) bagToFront();
      shopWas = shop;
    };
    onChange();
    const offShop = shopBus.subscribe(onChange);
    const offTrade = tradeBagBus.subscribe(onChange);
    return () => { offShop(); offTrade(); };
  }, []);
  /* ═══ v2.3.2157: ROTATION CLOSES AN OPEN DESTINATION ═══
     The portrait bottom sheet and the landscape side sheet share no
     geometry, so there is no defined mid-state to animate between -- a
     panel left open across the flip would be laid out for a surface that
     no longer exists.  toBar() keeps the root, so the next tap resumes the
     same destination; the world is what greets the rotation. */
  /* ═══ v2.3.3687: A COMPUTER OPENS WITH THE DASHBOARD BESIDE THE WORLD ═══
     Playing wide (deskWide.js) the column has the width the pages were drawn
     for, and a computer has the width to spare, so it starts open, once a
     page load: the fold chip still folds it, and it stays as the player left
     it after that. */
  useEffect(() => {
    if (_deskOpened || !land || !deskWideActive()) return;
    _deskOpened = true;
    if (dashboardPanelBus.state.mode === 'bar') dashboardPanelBus.open('dashboard');
  }, [land]);
  const _landRef = useRef(land);
  useEffect(() => {
    if (_landRef.current !== land) {
      _landRef.current = land;
      if (dashboardPanelBus.state.mode === 'expanded') dashboardPanelBus.toBar();
    }
  }, [land]);

  /* v2.3.1642: litId and the badge counts were computed inside the
     retired ribbon's render IIFE.  The nav group needs them one level up
     now that it lives in the top row, so they are hoisted verbatim —
     same rules, same sources, just evaluated before the return. */
  /* v2.3.1290: bar mode = NOTHING lit — the resting state has no open
     destination (the remembered root only matters for resume). */
  /* v2.3.1922: inside a drilled child (Weapons, Settings, Friends, a quest
     detail...) rather than at a destination's root — the condition the old
     in-flow header rendered on, now read by the toolbar row instead. */
  const drill = mode === 'expanded' && stack.length > 1;
  /* ═══ v2.3.7360: THE TALL READING SHEET ON A PHONE ON ITS SIDE (card SHT PR 1) ═══
     The owner, 2026-12-16: "I'm ok with allowing taller overlay on sideways phone".  This relaxes the band's
     third (v2.3.1258's hard lock, barHeight) for READING pages on a sideways phone only: the Codex, Quests,
     Ranks, Life Skills, More and its pages open about 70% of the screen tall (game/tallSheet.js), the band's
     button row at their top, over the world's lower part (the canvas keeps its size: an overlay, as asked);
     the bag, gear, the resting row and Points keep the band.  0 everywhere else; `?tallsheet=0` the third. */
  const tallPx = !land ? tallSheetNow() : 0;
  /* ...its class and probe follow what is drawn; the status frame's kept foot moving (its ResizeObserver,
     tallSheetWire.js) draws the band again */
  useEffect(() => { tallSheetShown(tallPx); });   /* every commit: a toggle that is a no-op when nothing moved */
  useEffect(() => tallSheetSubscribe(() => {
    stampSheetH();
    force((v) => v + 1);
  }), []);
  const litRoot = mode === 'bar' ? null
    /* v2.3.2176: 'dashboard' is a real destination sideways (PANELS.dashboard,
       the 2x4 column) but it is not in DESTINATIONS, so it fell through to the
       legacy-root branch and lit MORE -- the wrong button entirely, on the one
       screen the chart button names.  Matched first, before that fallback. */
    : rootId === 'dashboard' ? 'dashboard'
    : DESTINATIONS.map(d => d.id).includes(rootId) ? rootId
    /* legacy drill roots (inventory push, tutorial ids...) light More */
    : (rootId ? 'more' : 'bag');
  /* v2.3.6932 (card OG part 12): Bro's page ('hero': the P key, the face, Ranks' own row) lit no button under
     the one tab, its own having left the row: it lights the one Bro tab's (oneBroRailId) */
  const litId = litRoot && oneBroRailId(litRoot, ONE_BRO_ROW);
  const Sb = (typeof window !== 'undefined') && window._gameState && window._gameState.current;
  stateSnapRef.current = Sb;
  /* v2.3.7191: the shape this draw has, for the beat's key (bandLook: the side column, folded, the frame) */
  bandShapeRef.current = { land, folded: dashMin, frame: ui2 };
  /* v2.3.7191: the row's marks are made by bandDots (above the component, with the notes that stood here): the
     one place the beat's key reads them from too, so the key and the row cannot disagree about a mark */
  const { dots, pts: _pts, skillsNew: _skillsNew } = bandDots(Sb, true);

  /* v2.3.1294: the card's level/gold reads and the v2.3.131 gold
     count-up left with the card — the Hero identity strip owns the
     readouts now (its coin keeps the glimmer class; the RAF count-up
     retired with its anchor). */

  /* v2.3.6681: the frame's marks (dashDests.js frameMarks: points glow on Bro
     and climb to the Menu), the farm's count, and Party or Clan (card UI2-frame) */
  _capsNow = (Sb && Sb._serverCaps) || null;
  const marks = ui2 ? frameMarks(dots, _pts, _skillsNew) : null;
  const plotsReady = ui2 ? farmPlots(Sb) : 0;
  const hubWord = hubWordFor(Sb);

  const Active = active?.Component;
  const deskKeys = land && deskWideActive();   /* v2.3.3687: a computer playing wide (deskWide.js) */
  /* v2.3.3687: and its column folded: the chip's strip (sheetGeometry deskFoldStripW) */
  const deskStripW = land && !active ? deskFoldStripW() : 0;
  const Head = active?.Head || null;   /* v2.3.3527: a page's own words on its drilled header row */
  /* v2.3.1649: the top row shares the columns row's tracks — see the grid
     below.  One call, so the two rows can never disagree about where a
     column starts. */
  const dashCols = dashPanelWidths(playVw());   /* v2.3.1715 */

  /* v2.3.1236: owner dashboard feedback §6 — the build-points XP strip
     (v2.3.114 bottom trim -> v2.3.152 BP progress -> v2.3.821/v2.3.1227
     player-card bottom strip) is REMOVED along with its xpPct/bp calc;
     the per-cell Build strips are now the progress readout. */

  return (
    <>
      {/* v2.3.177 (F3): item-detail popup mounts here so it inherits the
          dashboard's React tree but its position:fixed inset:0 makes it
          float above the entire app at zIndex 50. */}
      <ItemDetailPopup stateRef={stateSnapRef} />
      {pointsShortcut && !ui2 && <PointReminder stateRef={stateSnapRef} />}
      {/* v2.3.911: build-skill point-spend confirmation window (floats above
          the dashboard at zIndex 60, over the Builds menu). */}
      <SpendPointConfirm />
      <Tooltip tip={tooltip} onClose={() => setTooltip('')} />

      {/* ═══ v2.3.2157: THE LANDSCAPE SIDE SHEET ═══
          Owner: "No I don't want an overlay over the world" + "You should be
          able to play the game with the menus open.  That's the idea."

          Sideways, an open destination renders HERE -- a fixed column on the
          right, from the top of the screen down to the band -- instead of
          the band growing.  The world does not sit under it: resize()
          narrows the canvas (and game.css narrows .brotown-wrap) to
          --play-w, so this sheet occupies ground the world has already
          yielded.  Side by side, never on top.

          A SIBLING of the band, outside .brotown-wrap -- placement, not
          z-index, is what keeps it out of the wrap's stacking context
          (TRAPS §20: no number crosses that boundary).  The band below it
          never moves and never grows (the v2.3.1637b one-position law), so
          the nav that opened this sheet is the nav that closes it, in the
          same place.

          Deliberately NOT in _anyPanelOpen/uiBusyBus: this is the dashboard
          sheet, which has never counted as "busy" -- that gate is for the
          legacy full-screen panels.  The joysticks stay live on the world
          beside it, which is the entire point.

          Opaque world-chrome surface, no backdrop-filter (iOS Safari +
          WebGL, LANTERN-SLATE-SPEC), radius on the one corner that meets
          the world. */}
      {land && active ? (
        <div
          className="bt-land-sheet bt-noselect" /* v2.3.2273: the landscape bag lives HERE, not under .bt-dashboard (which is display:none sideways) -- see game.css .bt-noselect */
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: 0,
            /* v2.3.2174 (owner: the punch hole "goes right through the
               menus"): the panel takes the CLEAR edge — see the `side`
               state above.  The border and the radius are the seam where
               the panel meets the world, so they mirror with it. */
            ...(side === 'left' ? { left: 0 } : { right: 0 }),
            /* v2.3.2166 (owner: the dashboard buttons "should all be
               included in that container on that whole right side"): the
               sheet runs to the SCREEN's bottom edge now, not the band's
               top — the strip narrows to the world's width beside it
               (game.css), and the nav dock below occupies the container's
               own bottom row.  The content wrapper reserves that row via
               --dash-h so panels never slide under the buttons. */
            bottom: 0,
            width: 'var(--sheet-w, 400px)',
            zIndex: 30,
            boxSizing: 'border-box',
            background: 'rgba(13,22,27,.96)',
            ...(side === 'left'
              ? { borderRight: '1px solid rgba(229,237,233,.20)' }
              : { borderLeft: '1px solid rgba(229,237,233,.20)' }),
            color: COL.text,
            fontFamily: 'Source Sans 3, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            touchAction: 'none',
            /* v2.3.3687: on a computer the nav dock is the column's top row
               (landDockFootprint's reserveTop), so the drill header and the
               page start under it */
            paddingTop: landDock.reserveTop ? (landDock.reserveTop + 'px') : 'env(safe-area-inset-top, 0px)',
          }}
        >
          {/* ═══ v2.3.2168: THE DRILL HEADER LIVES IN THE SHEET NOW ═══
              The back-chip and title used to ride the band's identity row;
              with the bar gone sideways (owner: "remove that whole bottom
              length bar"), a drill (Settings, Build, quest detail) would
              have had no way back.  Same chip, same title treatment, at
              the top of the container where the drill actually is. */}
          {drill && (
            <div style={{ flex: 'none', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, padding: '6px 8px 0' }}>
              <button
                onPointerUp={(e) => { e.stopPropagation(); dashboardPanelBus.pop(); }}
                className="bt-chisel bt-chisel--chip"
                /* v2.3.3407: a name for it, as the upright one has (the UI
                   review listed it as "◂") */
                aria-label={active && active.title ? say(SAY, 'bottomDashboard.backFrom', { title: active.title }) : say(SAY, 'bottomDashboard.back')}
                style={{ ...chipStyle, flex: 'none' }}
              >◂</button>
              <div style={{
                minWidth: 0, fontSize: 13, fontWeight: 700, letterSpacing: '.10em',
                textTransform: 'uppercase', color: COL.text,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>{active ? active.title : ''}</div>
              {/* v2.3.3527: the page's Head (Achievements' AP and title): the
                  side column is ~238 px, so it takes its own line under the
                  title (flex-wrap) */}
              {Head ? <div data-dash-head="" style={{ flex: '1 1 100%', minWidth: 0, display: 'flex', padding: '0 2px' }}><Head side /></div> : null}
            </div>
          )}
          {/* v2.3.2166: the bottom padding is the nav dock's zone.
              v2.3.2178: and it is the DOCK's own arithmetic now, not a second
              copy of it -- the reserve never knew where the dock actually
              sat, only how tall it was, so an inset that moved the dock left
              the panel reserving the wrong row.  landDockFootprint returns
              both from the same expression. */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `8px 8px ${landDock.reserve}` }}>
            {Active && <Active />}
            {/* ═══ v2.3.3769: THE WEAPONS AT THE FOOT OF EVERY PAGE ═══
                On a computer the dashboard's own page ends in the three
                weapons and their levels; every other page ended in empty
                column (the owner: "As you find improvements you can make to
                the empty space on the desktop version go ahead").  Now each
                page does, the same three (DeskRailWeapons, as the folded
                strip's), pinned at the column's foot under the page, which
                scrolls above them when it needs the height.  A computer only;
                the dashboard page keeps its own row. */}
            {deskKeys && active && dashboardPanelBus.state.stack[0] !== 'dashboard' ? (
              <div data-desk-foot="" style={{ flex: 'none', marginTop: 'auto', paddingTop: 2 * DASH_GAP }}>
                <DeskRailWeapons
                  R={(typeof window !== 'undefined' && window._gameState && window._gameState.current && window._gameState.current.rpg) || null}
                  row />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {/* ═══ v2.3.3687: THE CONTROLS AT THE SCREEN'S FAR EDGE ═══
          The owner: "find a good place to keep a list of all the controls",
          then "If you split the keyboard shortcuts on its own strip to the
          right and kept the inventory on the left it might look better", and
          "I meant the right side of the screen consists of the black strip
          with the shortcuts.  Not just on the right side of the left black
          strip."  On a computer playing wide (deskWide.js) the list is a
          column of its own at the edge the panel does not take, the screen's
          height, open or folded to its ⌨ whether the pages are up or not; the
          world is between the two (bandFootprint's keysW, --world-x). */}
      {deskKeys ? <DeskKeysList side={side === 'left' ? 'right' : 'left'} /> : null}
      {/* v2.3.3687: the folded column on a computer: a strip in the column's
          slate, the chip at its top (the dock below), the world after it */}
      {/* ═══ v2.3.3769: THE FOLDED STRIP, IN THE TOP BAR'S GREY, POINTS AT THE WORLD ═══
          The owner: "Make the left long strip black bar the same gray color
          as the top bar but have an arrow centered in the middle pointing
          towards the screen play area."  The strip wears the top bar's face
          (zone-header-bar.svg's #152A34, its rim #526A74 at the edge), one
          arrow at its middle points into the world, and the whole strip is
          the way back: a click opens the dashboard, as OPEN at its top does
          and as I does (its data-key). */}
      {deskStripW ? (
        <div
          className="bt-desk-foldstrip bt-noselect"
          data-desk-foldstrip=""
          role="button"
          aria-label={say(SAY, 'bottomDashboard.openDashboard')}
          title={say(SAY, 'bottomDashboard.openDashboardKey')}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => { e.stopPropagation(); dashboardPanelBus.open('dashboard'); }}
          style={{
            position: 'fixed', top: 0, bottom: 0, width: deskStripW, zIndex: 29,
            ...(side === 'left' ? { left: 0, borderRight: '1px solid rgba(82,106,116,.85)' } : { right: 0, borderLeft: '1px solid rgba(82,106,116,.85)' }),
            boxSizing: 'border-box', background: '#152A34',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', touchAction: 'manipulation',
          }}
        >
          {/* v2.3.3793 (the owner: "Also you can remove the 'open' button on
              desktop since the arrow takes the place of that (redundant with
              both)"): OPEN is gone from a computer's folded strip, so the
              arrow wears what it wore -- I's key cap (data-key, hanging under
              it) and the fold hook the coach's "open the dashboard" lessons
              ring (data-land-fold="min", QuestCoach.jsx) */}
          <span data-desk-foldarrow="" data-land-fold="min" data-key="I" data-key-at="hang"
            style={{ position: 'relative', display: 'block', pointerEvents: 'none' }}>
            <svg width="30" height="44" viewBox="0 0 30 44" aria-hidden="true"
              style={{ display: 'block', transform: side === 'left' ? 'none' : 'scaleX(-1)' }}>
              <path d="M9 6 L23 22 L9 38" fill="none" stroke="#E8D9B0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      ) : null}

      {/* ═══ v2.3.2168: GOLD, AS A CHIP ═══
          Owner: "Coins can go someplace else (they don't need an entire
          screen length)."  The bar existed to carry this one number; the
          number survives as a compact chip at the WORLD's bottom centre —
          left is keyed to --play-w, so when a sheet opens and the world
          narrows, the chip re-centres over the world rather than the
          screen.  This is the ONLY gold count on a landscape screen (the
          band that carried the other one no longer renders), so the
          v2.3.1563 one-count rule holds by construction.  pointer-events
          none: it is a readout over the touch zones, never a control. */}
      {/* v2.3.2320: the landscape gold chip retires with the band purse.
          Sideways the count sat at the world's bottom centre because the band
          does not exist there and the top rail had nowhere to put it; the
          rail has a purse column now, and it spans the world's width in
          landscape too (game.css's html[data-orient="landscape"] block), so
          the same readout serves both orientations from the same place.  One
          count, one code path, and the one-count rule holds without a
          second component to keep in step. */}

      {/* ═══ v2.3.2166: THE LANDSCAPE NAV DOCK ═══
          Owner: "the dashboard buttons (for dashboard bag view, character
          view, lifeskills) should all be included in that container on that
          whole right side."

          Sideways the five buttons leave the band's flex row and become a
          FIXED dock in the screen's bottom-right corner — the same corner
          they occupied inside the band, so nothing moves under a thumb
          that knows where they live (v2.3.1637b).  What changes is what
          is painted BEHIND them: the strip at rest, the side container
          when a sheet is open — which is exactly "included in that
          container" without the buttons ever moving between two parents
          or two positions.  Rendered after the band so it always paints
          on top; the buttons narrow to LAND_NAV_BTN_W so the whole group
          fits inside the container's width. */}
      {/* v2.3.3793: on a computer, folded, no dock: its one control was OPEN,
          which the strip's arrow replaces (the owner) */}
      {land && !deskStripW ? (
        <div
          className="bt-land-navdock bt-noselect"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            /* v2.3.2174: the dock rides the panel to whichever edge is
               clear — it is the container's own bottom row. */
            ...(side === 'left' ? { left: DASH_GAP } : { right: DASH_GAP }),
            /* v2.3.2178 (owner: "the dashboard buttons can go down some to
               make more room so the combat skills don't get clipped"): the
               dock gives most of the home-indicator inset back instead of
               sitting on top of it, and its height and the panel's reserve
               now come from ONE place -- landDockFootprint.  Installed, the
               old anchor lifted the dock 21px into the panel and it covered
               the combat cards; in a browser tab the inset is 0 and none of
               this moves, which is exactly why the bug never showed here. */
            /* v2.3.3687: on a computer the column's TOP row (landDockFootprint) */
            ...(landDock.top != null ? { top: landDock.top } : { bottom: landDock.bottom }),
            /* v2.3.2168: its OWN height — --dash-h is only the inset now
               that the bar is gone, so the dock states the row height the
               band used to lend it. */
            height: landDock.h,
            /* v2.3.2170 (owner, zoomed screenshot: "the left side of the
               buttons has space to fill"): the dock spans the DASHBOARD
               container's inner width — always that width, whatever is
               open, so the buttons hold one screen position (v2.3.1637b)
               — and NavRail's `fill` flexes the five buttons into it. */
            /* v2.3.2176 (owner: "the dashboard navigation buttons still
               visible that should've been hidden inside the main dashboard
               screen when it's minimized"): the dock is only as wide as
               what it shows.  At rest that is the chip alone, so the row
               stops reserving a container's worth of world for buttons
               that are not there; open, it is the container's inner width
               and the buttons fill it (NavRail's `fill`).  The chip itself
               never moves -- it is the first item either way, at the same
               screen position (v2.3.1637b). */
            width: mode === 'expanded'
              ? landscapeSheetW(playVw(), playVh(), 'dashboard') - 2 * DASH_GAP
              : undefined,
            zIndex: 31,
            display: 'flex', alignItems: 'center', paddingLeft: DASH_GAP,
          }}
        >
          {/* ═══ v2.3.2171: THE LANDSCAPE FOLD CHIP ═══
              Owner: "add a button for minimizing that whole dashboard area
              (just like the portrait equivalent)."  Same chip, same corner
              rule as portrait's (v2.3.2120: far left of the row, there in
              every mode).  Landscape's rest state IS minimized, so the
              glyph pair maps to the sheet: ▾ closes whatever is open, ▴
              opens the dashboard column. */}
          <button
            onPointerUp={(e) => {
              e.stopPropagation();
              try { e.currentTarget.blur(); } catch (_) {}   /* v2.3.3481: as the upright chip's (no gold focus ring after a key) */
              if (dashboardPanelBus.state.mode === 'expanded') dashboardPanelBus.toBar();
              else dashboardPanelBus.open('dashboard');
            }}
            className="bt-chisel bt-chisel--chip"
            aria-label={say(SAY, mode === 'expanded' ? 'bottomDashboard.minimize' : 'bottomDashboard.expand')}
            aria-expanded={mode === 'expanded'}
            data-land-fold={mode === 'expanded' ? 'open' : 'min'}
            /* ═══ v2.3.2497: A 44pt BOX, AND THE GLYPH GROWS WITH IT ═══
               The box goes to the house minimum (LAND_FOLD_CHIP_W, which is
               where the reason lives).  HEIGHT has to be stated here because
               chipStyle's 34 would otherwise leave a 44x34 target -- compliant
               on one axis, which is exactly the half-fix v2.3.2320 found on the
               nav buttons.
               The glyph follows the box rather than staying at 15: .bt-chisel
               draws its frame from a 9-sliced border-image whose 6px slices do
               NOT scale with the element, so a bigger box is all middle, and a
               15px arrow rattling in 32px of it reads as a mis-sized button
               rather than a bigger one.  18 keeps the same optical weight
               inside the frame that 15 had at 34. */
            /* ═══ v2.3.3687: ON A COMPUTER, A WORD ═══
               The owner: "Instead of the down arrow chip I think you should
               just have a "close" button that says close for hiding the
               display menus" -- CLOSE while the pages are open, OPEN while
               they are folded, the upright phone's chip (v2.3.2266) in the
               computer's sizes (sheetGeometry DESK_FOLD_CHIP_W: why a phone
               on its side keeps the arrows). */
            /* v2.3.4172: and on a phone on its side, the word too -- the
               owner's drawing has CLOSE at the row's left on every screen;
               "CLOSE" at 11 px with its tracking is ~40 of the chip's 44 */
            style={deskKeys
              ? { ...chipStyle, flex: 'none', width: DESK_FOLD_CHIP_W, height: DESK_NAV_BTN_H,
                  padding: 0, fontSize: 12, fontWeight: 800, letterSpacing: '.08em' }
              : { ...chipStyle, flex: 'none', fontSize: 11, fontWeight: 800, letterSpacing: '.04em', padding: 0,
                  width: LAND_FOLD_CHIP_W, height: LAND_FOLD_CHIP_W }}
          >{say(SAY, mode === 'expanded' ? 'bottomDashboard.closeWord' : 'bottomDashboard.openWord')}</button>
          {/* ═══ v2.3.2176: MINIMIZED MEANS MINIMIZED ═══
              Owner: the nav buttons "should've been hidden inside the main
              dashboard screen when it's minimized."  So sideways they are
              part of the CONTAINER, not permanent world chrome: at rest the
              only control on the world is the chip that opens it (plus the
              gold chip and the bell, which are readouts).  Reaching a
              destination costs one extra tap, which the owner weighed and
              chose -- the world is what landscape is for. */}
          {mode === 'expanded' ? (
            <div style={{ flex: 1, minWidth: 0 }}>
              <NavRail
                items={RAIL_ITEMS}
                litId={litId}
                atRest={mode === 'bar'}
                vw={playVw()}
                vh={typeof window !== 'undefined' ? window.innerHeight : 844}
                dots={dots}
                btnW={LAND_NAV_BTN_W}
                btnH={deskKeys ? DESK_NAV_BTN_H : undefined}
                iconPx={deskKeys ? DESK_NAV_ICON : undefined}
                fill
                landLit
                profilePortrait={profilePortrait} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* v2.3.1294 (ChatGPT round-4, owner-approved): the persistent
          top-right identity card is RETIRED — name/level/XP/gold are
          rarely needed mid-play, and the card cost world space in the
          new toolbar-only resting state.  Hero owns the character HUD
          now (sheet/IdentityStrip.jsx); transient +XP/+gold popups
          (XpFlyOverlay) still land top-right; combat health stays on
          the above-head bars (v2.3.1272). */}

    {/* ═══ v2.3.7360: A TAP ON THE WORLD ABOVE THE TALL SHEET FOLDS IT (card SHT PR 1) ═══
        Clear, over the world the sheet leaves (z 29, just under the band's 30): the tap lands here, never on the
        canvas (its React touch handlers lock a monster or talk), so the tap that folds the sheet does nothing
        else.  It folds on the lift and swallows the click that follows (TRAPS §247); the page shuts and the band
        folds to its row (bandSideways.js), the controls back. */}
    {tallPx > 0 && mode === 'expanded' ? (
      <div data-tall-scrim="" aria-hidden="true"
        style={{ position: 'fixed', left: 0, right: 0, top: 0, bottom: `calc(${tallPx}px + var(--sab, 0px))`, zIndex: 29,
          background: 'transparent', touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => { e.stopPropagation(); swallowTapClick(e); try { dashboardPanelBus.toBar(); } catch (err) { /* no dashboard */ } }} />
    ) : null}
    <div
      ref={dashRef}
      className="bt-dashboard"
      data-tall={tallPx > 0 && mode === 'expanded' ? tallPx : undefined}   /* v2.3.7360: the tall sheet, as drawn (mp-tallsheet) */
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        left: 0, right: 0, bottom: 0,
        /* v2.3.1283: ONE bottom sheet.  v2.3.1350 (owner): TWO snap
           points — bar (var(--dash-h) toolbar shelf, the resting
           default; canvas/zones/HUD all key off it) and expanded
           (detail).  Every destination uses the same snaps.  220ms
           token; reduced-motion drops the transition. */
        /* v2.3.2157: sideways the band NEVER grows -- expanded content
           lives in the side sheet, and a band that grew would cover the
           world the owner asked to keep playing in. */
        /* ═══ v2.3.2198: THE EXPANDED SHEET PAYS THE INSET TOO ═══
           Owner, on the installed web app: "none of the other menus sit
           right.  Portrait mode."

           The resting band is `var(--dash-h)`, which since v2.3.2178
           INCLUDES the home-indicator inset.  The expanded snap is a plain
           pixel number that does not -- while this element pays
           `paddingBottom: var(--sab)` in both states.  So on an installed
           phone, opening a destination made the sheet SHRINK by the inset
           (measured: band 277 resting, 243 expanded) and its top edge DROP
           by the same 34px, which is the gap under the gold row in the
           owner's screenshot.  Expanding must never take room away.

           Zero in a browser tab, which is exactly why every headless run
           and every desktop check missed it -- the same blind spot, in the
           same arithmetic, that v2.3.2178's note describes. */
        height: land ? 'var(--dash-h)'
          /* v2.3.7360: a reading page on a phone on its side, the tall sheet (card SHT; the owner, 2026-12-16:
             "I'm ok with allowing taller overlay on sideways phone"); it pays the inset as the band does */
          : mode === 'expanded' && tallPx > 0 ? `calc(${tallPx}px + var(--sab, 0px))`
          : mode === 'expanded'
            ? `calc(${stack.length > 1 ? snapPx.drill : snapPx.expanded}px + var(--sab, 0px))` /* v2.3.1311e: drill = taller */
          : 'var(--dash-h)',
        transition: sheetTransition(),
        /* v2.3.1240: surface, rounded top edge, and crisp contact shadow
           live in .bt-dashboard so the mockup recipe stays testable in
           CSS instead of being split across inline declarations. */
        color: COL.text,
        fontFamily: 'Source Sans 3, sans-serif',
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        paddingBottom: 'var(--sab, 0px)',
        /* touch-action: none swallows browser default gestures (pan,
           zoom, swipe) on the dashboard chrome.  Inner scrollable panels
           use panelStyle.touchAction = 'pan-y' to opt back in to
           vertical scrolling. Without this, an accidental horizontal
           swipe on the dashboard area was being interpreted as a page
           pan and the viewport visibly juddered. */
        touchAction: 'none',
      }}
    >
      {/* v2.3.4172: the fold's grip on the band's top edge (dash/BandGrip.jsx).
          Upright only: sideways the band is not drawn (the fold chip is in
          the dock), and a computer plays sideways.
          v2.3.6697: GONE by default (the owner, 2026-11-26: "remove the pull
          handle on the dashboard.  It has an open button making pull handle
          redundant"): the band's top edge carries nothing, and the row's own
          control folds it (bandGripSwitch.js).  `?bandgrip=1` draws it again. */}
      {!land && bandGripOn() ? <BandGrip min={dashMin} expanded={mode === 'expanded'} /> : null}
      {/* v2.3.4263: the short key list in the band's empty right side, on a computer (CSS shows it only there) */}
      {!land ? <BandKeys /> : null}
      {/* v2.3.1307/1311: the top-edge drag handle is gone — band-wide
          swipes are retired (owner: too ambiguous over interactive
          menus; a handle with no gesture behind it is a lie).  Resizing
          lives on the toolbar: tap cycle + icon swipes + chevrons. */}
      {active && !land ? (
        <>
          {/* v2.3.1350 (owner: "remove the headers — it's redundant"):
              ROOT panels have no header strip — the lit toolbar button
              already names the destination, and the freed 44px goes to
              content (the Bag's second item row was the motivating
              case).  DRILL children (Settings, Build, quest detail...)
              still need their title and a way out — their titles are NOT
              on the toolbar and the back-chip is the way out — but at
              v2.3.1922 both moved INTO the toolbar row rather than
              standing in a header of their own here; see below. */}
          {/* ═══ v2.3.1922: THE DRILL HEADER MOVED UP INTO THE TOOLBAR ROW ═══
              The 44px header that stood here is gone — not deleted, RELOCATED
              into the absolute nav row further down this file, where the back
              chip and the title now sit beside the gold and the nav buttons.

              It had to move because it was never really a row.  Measured on a
              390x844 phone with Weapons drilled open: the header occupied
              y601..645 and the absolute nav row (zIndex 3) occupied y601..653
              — the SAME pixels.  So the header was drawn underneath the
              toolbar, and both of the owner's reports are that one fact seen
              from two sides:

                "The gold amount is over the back button."  The chip sat at
                x52..86 and the gold group at x67..115 — 19px of overlap, with
                the coin painted on top of the glyph.  v2.3.1689 had already
                fixed this once by padding the header 52px past the Hero
                PORTRAIT (right edge 44); the portrait later gave that corner
                up to the gold readout (v2.3.1635), and a hand-tuned offset
                against one neighbour does not survive a new neighbour.

                "The char stats should be raised up to fit the window better."
                The band paid for the toolbar TWICE — 44px of invisible header
                in the flex flow, then the 52px marginTop below that reserves
                the toolbar's real height.  Panel bodies got 147px of a 243px
                band; they now get 191, which is the whole of the Weapons
                sheet's fifth channel row that was falling off the bottom.

              The title moved with it rather than being dropped: it is the one
              thing the toolbar does NOT already say for a drill (v2.3.1350's
              reasoning for why root panels have no header at all). */}
          {/* v2.3.1229: panels render in a flex body ABOVE the persistent
              toolbar (spec §9: the toolbar stays visible in panel mode;
              its lit item identifies the panel).  v2.3.1307b: the toolbar
              is absolute-pinned to the band bottom now — the marginBottom
              reserves its height so panel content never hides under it
              (v2.3.1325: var — the shelf is slot-derived now). */}
          {/* v2.3.1560: reserve the RIBBON's height, not the whole band's
              — the quick bar hides while a panel is expanded, so the
              panel gets those ~50px back (var(--dash-h) here would have
              left a blank strip and cost the Bag its third item row). */}
          {/* v2.3.1637: reserve the RAIL's width, not the retired
              ribbon's height.  Same purpose as the v2.3.1307b
              marginBottom it replaces -- panel content must never slide
              under the persistent navigation. */}
          {/* v2.3.1642: reserve the nav group's ROW at the band's top,
              not the retired rail's width down its left. */}
          {/* v2.3.1922: this marginTop is now the band's ONLY reservation for
              the toolbar row — the 44px drill header that used to stack on
              top of it has moved into that row.  One overlay, one
              reservation. */}
          {/* v2.3.2198: MINUS --sab.  This reserves the absolute nav row
              pinned at the band's top, and that row's own height is
              `--dash-h - --cols-h - --sab` (see it, ~60 lines below).  This
              line kept the v2.3.1922 subtraction as it was, so once
              v2.3.2178 folded the home-indicator inset into --dash-h the
              reservation and the thing it reserves disagreed by exactly the
              inset -- and since the sheet ALSO pays it as paddingBottom, the
              inset was charged twice.  That is the same failure v2.3.1922
              wrote up as "the band paid for the toolbar TWICE", arriving by
              a new road: 34px of dead space above every panel on an
              installed phone, and 34px of panel falling off the bottom. */}
          {/* v2.3.4152: data-band-box -- the band's content box (the page, the nav
              row, the resting columns), centred at the world's width and at
              most 1200 px on a wide screen (game.css html.bt-one-band block) */}
          <DashGrowBox data-band-box="page" boxRef={ui2 ? dashScrollBox : undefined} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', marginTop: 'calc(var(--dash-h, 145px) - var(--cols-h, 93px) - var(--sab, 0px))' }}>
            {/* ═══ v2.3.2320b: THE DRILL TITLE COMES BACK DOWN HERE ═══
                v2.3.1922 moved it UP into the toolbar row, and its reasoning
                was sound at the time: the 44px header it replaced sat in the
                flex flow ABOVE the row's reservation and was therefore drawn
                UNDERNEATH the toolbar, which is what produced "the gold amount
                is over the back button".

                What changed is that the toolbar row ran out of width.  Drilled
                on a 390px phone it carries the CLOSE pill (76), the back chip
                (34) and five nav buttons (244 at the width the owner asked
                for) — 354 of 382 before the title gets a pixel.  There is no
                button width that fits a nine-character title beside those:
                even the 36px buttons this replaced needed 29, and what
                actually happened at 36 was that the row silently overflowed
                and the "More" button left the screen.

                And the title is not decoration.  mp-loginkey asserts BOTH that
                the drilled panel is named and that its name renders WHOLE —
                "a title that renames itself longer fails by silently becoming
                LOGIN K... rather than by throwing".  Hiding it, or letting it
                ellipsise, breaks a promise somebody wrote a test for.

                So it comes back down — but INSIDE the reservation, not above
                it, which is the specific mistake v2.3.1922 fixed.  This div
                already carries the toolbar's full height as marginTop, so
                anything in it starts below the toolbar and cannot be drawn
                under it.  And it costs 24px of panel height rather than the
                44px header that left: one line of caption type, not a bar.

                The back chip stays in the toolbar row.  It is a control you
                aim at, it has lived at that spot since v2.3.1922, and moving
                it would be the thing the one-position rule (v2.3.1637b) exists
                to prevent. */}
            {/* ═══ v2.3.3215: AND THE BACK CHIP COMES DOWN WITH IT ═══
                The owner, given the choice between six narrower buttons and
                moving this arrow so the Codex's button fits at full width:
                "Move back arrow".  So the drill's header is ONE button, the
                chip and the title in it -- "◂ SETTINGS", tap to go back, as
                landscape's sheet has carried them since v2.3.2168 -- and the
                toolbar row keeps only the CLOSE pill and the buttons, in the
                same places in every mode.  The whole row is the target, the
                chip only its mark; 32 px tall, 8 more than the title line
                alone, which is what a drilled panel gives for it.
                The title still renders whole (mp-loginkey), now with the row's
                full width beside one small chip instead of beside six. */}
            {/* v2.3.3527: a page with a `Head` (Achievements) draws it on this
                row, right of the back button: the row's free width, wrapping
                under the button where there is none.  Every other page: the
                button alone, as before. */}
            {/* v2.3.6681: under the new frame the header above carries Back and
                the page's name; a page's own `Head` keeps its row */}
            {ui2 && Head ? (
              <div data-dash-head-row="" style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minHeight: 32 }}>
                <div data-dash-head="" style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', justifyContent: 'flex-end', padding: '0 2px' }}><Head /></div>
              </div>
            ) : null}
            {!ui2 && drill && (() => {
              const back = (
                <button
                  data-dash-back
                  aria-label={active && active.title ? say(SAY, 'bottomDashboard.backFrom', { title: active.title }) : say(SAY, 'bottomDashboard.back')}
                  onPointerUp={(e) => { e.stopPropagation(); dashboardPanelBus.pop(); }}
                  style={{
                    flex: 'none',
                    display: 'flex', alignItems: 'center', gap: 7,
                    /* v2.3.7360: on the tall sheet Back takes the touch minimum (card SHT: "gives Back and Close
                       44 px"; the review's 49, "one 44 px Back"); the band's 82 px page keeps its 32 */
                    minHeight: tallPx > 0 ? TALL_TAP_PX : 32, minWidth: tallPx > 0 ? TALL_TAP_PX : undefined, margin: 0, padding: '0 2px 2px',
                    background: 'transparent', border: 'none', textAlign: 'left',
                    cursor: 'pointer', touchAction: 'manipulation',
                    fontFamily: 'inherit',
                  }}>
                  <span className="bt-chisel bt-chisel--chip" aria-hidden="true"
                    style={{ ...chipStyle, width: 30, height: 30, fontSize: 18 }}>◂</span>
                  <span style={{
                    minWidth: 0,
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '.10em',
                    textTransform: 'uppercase',
                    color: COL.text2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>{active ? active.title : ''}</span>
                </button>
              );
              return Head ? (
                <div data-dash-head-row="" style={{ flex: 'none', display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 2 }}>
                  {back}
                  <div data-dash-head="" style={{ flex: '1 1 140px', minWidth: 0, display: 'flex', justifyContent: 'flex-end', padding: '0 2px' }}><Head /></div>
                </div>
              ) : back;
            })()}
            {framePage ? (
              <div className={ui2RootClass()} data-dash-page={framePage} style={{ flex: 1, minHeight: 0, padding: 4 }}>
                {framePage === 'homestead' ? <HomesteadPage plots={plotsReady} />
                  : isBroHubPage(framePage) ? <BroDoorPage id={framePage} points={_pts} />   /* v2.3.6683 (card UI2-bro): Character, Combat */
                  : isQuestFramePage(framePage) ? <QuestFramePage id={framePage} S={Sb} />   /* v2.3.6691 (card UI2-quests): Rewards, Daily, Completed, On offer */
                  : <MenuGrid label={framePage} doors={framePage === 'menu' ? MENU_DESTS : DASH_HUBS[framePage]} marks={marks.doors}
                      wordFor={framePage === 'socialHub' ? hubWord : undefined} onDoor={openDoor} />}
              </div>
            ) : Active && <Active />}
          </DashGrowBox>
        </>
      ) : null /* v2.3.1350: bar mode — toolbar only, the game's resting
           default (owner: maximum world visibility).  The compact
           branch left with the compact state. */}

      {/* v2.3.1635 (owner "option C"): the PERSISTENT IDENTITY ROW —
          portrait, name, level, exact XP to the next one, unspent build
          points, active weapon, gold.  Third persistent row, pinned
          above the quick bar for the same reason that one is pinned
          (v2.3.1307b): anything in the band's flex flow hops when a
          sheet closes and its content unmounts.

          THIS RETIRES THE v2.3.1563 FLOATING GOLD CHIP.  That chip put a
          coin count over the world precisely because the band had
          nowhere to show one, and its own comment records the rule that
          makes keeping both impossible: "two live gold counts on one
          screen disagree the moment one of them lags".  The row carries
          gold in the same corner of the screen and reads it from the
          same rpg blob, so the chip is redundant, not merely duplicated.

          Hidden while a panel is expanded, exactly like the quick bar
          and the old chip: Hero's own IdentityStrip owns the readout
          there, and that is the same one-count rule.  --dash-h does NOT
          change when it hides (the BAR-height invariant) — the row just
          isn't drawn, so the canvas is never reallocated. */}
      {/* v2.3.1642 (owner: "put the rail buttons on the top to the left
          of the character in its own little section up there"): the TOP
          ROW is the nav group and the identity strip, side by side.

          THE GROUP IS OUTSIDE the `mode !== 'expanded'` gate on purpose.
          The strip hides when a panel opens (Hero's own header owns that
          readout — the one-count rule), but navigation cannot hide with
          it: the ribbon this descends from stayed visible under an open
          sheet because it was the only way to switch destination or get
          out, and putting the buttons inside the strip would have
          restored exactly that trap.  Keeping it mounted also holds it at
          one screen position in both modes, so nothing slides out from
          under the thumb that just tapped it (the v2.3.1637b rule). */}
      {/* v2.3.1649 (owner: "shift the player HUD data to the left ... move
          the navigation buttons all the way to the right in that little
          ribbon area"): the top row is a GRID on the columns row's own
          three tracks, not a flex row.

          That is what makes the two alignment promises in the same message
          keepable — gold "above the inventory preview slots" and DPS
          "aligned above the weapon" are claims about specific columns, and
          the only honest way to keep them at every viewport is to lay this
          row out with the same dashPanelWidths the columns use.  The strip
          renders straight into tracks 1 and 2; the nav group takes track 3
          and right-aligns, which is the "all the way to the right" ask and
          also frees the LEFT of this row — where the bag's filter chips now
          go while the Bag is open. */}
      <div data-band-box="nav" style={{
        position: 'absolute',
        left: 0, right: 0,
        /* v2.3.7360: on the tall sheet the row stays at the sheet's TOP (card SHT: "the sheet keeps the band's
           button row at its top"): pinned from the bottom it would stand in the middle of the page.  At the
           band's own height the two are the same place (the band's height less the columns and the inset). */
        ...(tallPx > 0 ? { top: 0 } : { bottom: 'calc(var(--sab, 0px) + var(--cols-h, 93px))' }),
        /* v2.3.2178: --dash-h carries the home-indicator inset now (see
           bandFootprint), and this row is offset from the band's bottom by
           that same inset -- so it must come OUT of the height, or the row
           grows by an inset it has already been moved past and overhangs
           the band's top edge.  Zero in a browser tab; the whole bug on an
           installed phone. */
        height: 'calc(var(--dash-h, 145px) - var(--cols-h, 93px) - var(--sab, 0px))',
        zIndex: 3,
        boxSizing: 'border-box',
        /* v2.3.2166: sideways the nav group is a fixed dock (below), so the
           strip must RESERVE its corner or the identity readout flexes
           under the buttons the moment they leave the flex row. */
        padding: land
          ? `0 ${landscapeNavGroupW() + DASH_GAP}px 0 ${DASH_GAP}px`
          : `0 ${DASH_GAP}px`,
        /* v2.3.1653: a flex row again.  The grid existed to put the strip
           on the columns row's tracks; with two panels below and no weapon
           cell to align to, there is nothing left for the tracks to keep
           in register — see IdentityStrip. */
        display: 'flex', alignItems: 'center', gap: DASH_GAP,
        /* v2.3.4172: the five buttons centred in the row the pill left */
        justifyContent: 'center',
        borderBottom: mode === 'expanded' ? 'none' : `1px solid ${COL.divider}`,
      }}>
        {/* v2.3.1650 (owner: "put player HUD in same spot when the 'more
            options' pane is displayed on the dashboard").  The strip used to
            hide the moment ANY panel opened, which is why the More pane
            arrived with the top row suddenly empty and your name, level, XP
            and gold gone.  It stays now, in the same place, for every
            destination — the row is band chrome, and the panel below it has
            its own body either way.

            THE ONE EXCEPTION IS THE BAG, and only because the Bag is the
            destination that asked for this space: its category chips (also
            the owner's, v2.3.1649) take the strip's place there.  Two
            things cannot occupy one row, and in the Bag the chips win
            because they are controls and the strip is a readout. */}
        {/* v2.3.1652 (owner: "make the player HUD on the dashboard on the
            expanded bag view too"): no exceptions left.  The strip renders
            in EVERY mode and destination, including the Bag — the filter
            chips that displaced it here have moved into the Bag panel as
            their own header row, so the two are no longer competing for
            one row and the HUD never moves or disappears. */}
        {/* v2.3.1922: the drill back-chip, FIRST in the row.  Laid out as a
            flex sibling of the gold readout and the nav buttons rather than
            positioned against them, which is the whole point — the row now
            allocates the space instead of the chip guessing an offset that
            goes stale the next time this corner is rearranged.  34px against
            the 44px touch rule is the pre-existing chipStyle; the row is 52px
            tall and centres it, so the tappable area is the row's height. */}
        {/* v2.3.2119: the FOLD chip; v2.3.2120 (owner: "all the way left on
            the dashboard (to the left of gold count) and stays there
            regardless of which tab is open"): FIRST in the row, in every
            mode.  A control that anchors the row's left edge cannot also
            migrate with the modes — same one-screen-position rule the nav
            group follows (v2.3.1637b): nothing slides out from under the
            thumb that knows where it lives.

            IN EXPANDED MODE the tap means "get all this out of my way":
            close the sheet to the bar FIRST, then fold.  In that order on
            purpose — the mode-effect above unfolds whenever a sheet is
            open, so folding while still expanded would be setting a flag
            for the effect to immediately revert; with the sheet already
            closed the effect has nothing to say.  Opening any tab still
            unfolds (that effect is unchanged) — the chip stays put, its
            meaning flips with the glyph. */}
        {/* ═══ v2.3.4172: THE CLOSE / OPEN PILL LEFT THIS ROW ═══
            The owner, adopting the review: "remove the large OPEN/CLOSE button
            taking up a full navigation slot.  A slim, centered handle at the
            top of the dashboard would communicate that the panel can be
            expanded or collapsed."  The fold is BandGrip now, on the band's
            top edge (below, a child of the band itself), with the same tap
            and the same data-dash-fold hook; this row is the five buttons'.
            Sideways and on a computer the fold chip stays until B3 unifies the
            layouts.
            ...AND CLOSE CAME BACK (v2.3.4172, the same PR): the owner's
            drawing of the Bro page puts CLOSE at the row's left, then the five
            buttons with their words.  So BandClose (dash/BandGrip.jsx) stands
            first here, the grip staying on the edge; it does what the grip
            does, and the row keeps its width (sheetGeometry BAND_CLOSE_W). */}
        {/* v2.3.3215: the drill's back chip USED to stand here (v2.3.1922).
            It is in the panel's own header now, beside the title ("◂
            SETTINGS", the drill branch above) -- the owner's choice when a
            sixth button, the Codex, needed the width.  So this row is the
            CLOSE pill and the six buttons in every mode, and the buttons no
            longer step right when a drill opens. */}
        {/* v2.3.692: the LOADOUT / BUILD ColHeader treatment (13px, .10em
            tracking, uppercase) so every open panel title reads the same.
            v2.3.1922: the title sat HERE, next to the back chip, taking its
            natural width.
            v2.3.2320b: it is gone from this row — see the note in the panel
            body, which is where it went and why.  The short version is that
            with five 44px buttons this row has 28px left over on a 390px
            phone after CLOSE and the back chip, and the title has to render
            whole (mp-loginkey asserts it). */}
        {/* v2.3.2320b: the title is NOT in this row any more — it moved into
            the panel body just above (full reasoning there).  What stays here
            is the back chip, which is a control rather than a label, and the
            row's width now goes to the buttons the owner asked to widen. */}
        {/* v2.3.2320: the identity strip is GONE from this row.  Its last
            content was the gold purse and the purse moved to the zone header
            rail (owner: "very top right on the top bar that lists the zone
            name"); IdentityStrip's band branch now returns null and the file
            carries the full reasoning.  What that buys is this row's middle,
            which is what the same message asked for — "make the 5 dashboard
            navigation buttons wider to increase tap surface".

            It also fixes a real defect nobody had reported: with the purse in
            here the row's children measured 486px inside 382, and the purse
            was the ONLY flexible one, so it collapsed to zero and the rail
            still overflowed — on a drilled screen the "More" button's centre
            sat 22px OFF the right edge of a 390px phone.  Nothing clipped it
            (the row is overflow:visible), it was simply unreachable, which is
            TRAPS 41's silent failure: QuestCoach's Login Key lesson measures
            that button and skips itself when it cannot be reached. */}
        {/* Track 3, right-aligned.  The group is WIDER than the narrow
            track (132 vs 90 at 390w) and deliberately overflows it to the
            LEFT: track 2 holds only the DPS anchor box, which is pinned to
            that track's left edge over the weapon cell, so the overflow
            crosses empty space and never the readout.  Sizing the buttons
            down to fit the track instead would have put them back at 24px
            wide — the size the owner asked to grow away from at
            v2.3.1644. */}
        {/* v2.3.2166: not sideways — there the five buttons live in the
            fixed nav dock so the side container can enclose them (owner:
            "included in that container on that whole right side"). */}
        {/* v2.3.6681: the new frame's one header in the row's place (dash/DashHeader.jsx) */}
        {/* v2.3.6697: with the handle gone the header's Gear (folded) and Close (shown) wear the fold's hook (foldHook) */}
        {ui2 && <DashHeader nav={dashboardPanelBus.nav()} titleOf={titleOf} menuMark={marks ? marks.menu : null} foldHook={!land && !bandGripOn()}
          peopleDot={chatPeopleDot(Sb).dock /* v2.3.6870: the new menus' People, its reason Chat's (card MN step 11) */} />}
        {!land && !ui2 && (
          <BandClose min={dashMin} expanded={mode === 'expanded'} hook={foldHook(dashMin, land)}
            h={navButtonSize(playVw(), typeof window !== 'undefined' ? window.innerHeight : 844).h} />
        )}
        {/* v2.3.4182: on a tablet or a computer the five fill the block's
            width after CLOSE (`navFill`; the owner: "part of the dashboard
            assembly the same way it appears on mobile"), so the row's ends
            are the open tab's ends; a phone's row is as it was */}
        {!land && !ui2 && (
          <div data-nav-fill={navFill ? '1' : undefined} style={{ flex: navFill || pointsShortcut ? '1 1 0' : 'none', minWidth: 0, display: 'flex', alignItems: 'center' }}>
            <NavRail
              items={RAIL_ITEMS}
              litId={litId}
              atRest={mode === 'bar'}
              vw={playVw()}   /* v2.3.1715 */
              vh={typeof window !== 'undefined' ? window.innerHeight : 844}
              fill={navFill || pointsShortcut}
              dots={dots}
              profilePortrait={profilePortrait} />
          </div>
        )}
      </div>

      {/* v2.3.1636 (owner, with a reference shot): the THREE-COLUMN ROW —
          BAG / EQUIPPED / COMBAT — in the slot the v2.3.1560 quick bar
          held.  Absolute-pinned directly on top of the ribbon for the
          same reason the ribbon itself is pinned (v2.3.1307b): anything
          in the band's flex flow hops when a sheet closes and the content
          unmounts.  Hidden while a panel is expanded — the open
          destination already shows all of this at full size, and the
          panel keeps its height. */}
      {mode !== 'expanded' && !dashMin && !land && (
        <DashGrowBox data-band-box="cols" style={{
          position: 'absolute',
          left: 0, right: 0,
          bottom: 'var(--sab, 0px)',
          zIndex: 2,
          boxSizing: 'border-box',
          /* v2.3.1635: its OWN height, not calc(--dash-h - --nav-h).  With
             the identity row added that subtraction became "middle row +
             identity row" and would have stretched this over both.
             v2.3.2119: gated on the fold too — --cols-h is stamped 0 while
             folded, and a row rendered into 0px would still mount all three
             panels to show nothing. */
          height: 'var(--cols-h, 93px)',
        }}>
          {/* v2.3.4072: the one band (?oneband=1) lays the row out from its measured box */}
          {oneBandActive()
            ? <OneBandColumns R={(window._gameState && window._gameState.current && window._gameState.current.rpg) || null} />
            : <DashColumns R={(window._gameState && window._gameState.current && window._gameState.current.rpg) || null} />}
        </DashGrowBox>
      )}


    </div>
    </>
  );
};

/* v2.3.1332: frame via .bt-chisel — layout only here. */
/* v2.3.2168 -> RETIRED v2.3.2320: the landscape gold chip (`.bt-land-gold`)
   drew the count at the world's bottom centre, because sideways there is no
   band to carry it (sheetGeometry: "the ONLY count on a landscape screen") and
   the zone rail had only an empty spacer at its right.  That spacer is the
   purse now, in both orientations — the rail narrows to the world's width in
   landscape and takes the Island's inset as padding — so this component would
   be the second live count on the screen, which is the thing the one-count
   rule exists to prevent.  TradeWindowPanel's gold toss kept a
   `.bt-land-gold` fallback behind `[data-purse]`; the rail carries
   `data-purse` in both orientations, so the fallback is dead and the toss
   still lands. */
const chipStyle = {
  width: 34, height: 34,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: COL.text,
  fontFamily: 'inherit',
  fontSize: 20,
  fontWeight: 700,
  lineHeight: 1,
  cursor: 'pointer',
  flex: '0 0 auto',
};
