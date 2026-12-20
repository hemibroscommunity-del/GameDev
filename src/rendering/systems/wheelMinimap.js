/**
 * ═══ v2.3.2966: THE WHEEL'S MINIMAP ═══
 *
 * Owner, 2026-10-01: "I'm thinking the minimap will need to be larger and
 * the most informative and intuitive it can be for navigation purposes.
 * Maybe tapping it brings up an overlay of a labelled world map.  It would
 * probably help to have areas labelled so players can start memorizing the
 * territory."
 *
 * Only in the Wheel (`?trial=wheel`): MinimapRenderer hands the box over
 * while you are there, and today's zones keep their own (52 px, a flat slab
 * with icons, as the owner asked for them in v2.3.1792 / v2.3.2247).  The
 * Wheel is 42 zones across, and a slab with icons says nothing about where
 * you are in it.  So this one:
 *
 *   - is BOX px (2.5x the zones'), flush in the same top-right corner;
 *   - shows WINDOW game px round you, about three zones across: the land
 *     itself from the worker's overview (its own ground colours, a touch
 *     darker so the marks stand out), the sea, and the roads, the river and
 *     the railway as clean lines over it (wheelmap.js);
 *   - marks the town, the camps, the passes, the gates and the landmarks,
 *     you (a chevron the way you face), other bros and monsters;
 *   - said under it where you are, in words: the land, its stage and the
 *     levels there ("Frost Ridge / the thaw line · Lv 6-10"), from the
 *     worker's answer for the spot under you (wheelHere).  v2.3.3009: the
 *     TOP BAR says it now, in place of "The Wheel (Lv1-2)" (ZoneHeader.jsx
 *     wheelWhere) -- the owner: "It'll free up more room around the
 *     minimap".  The probe below still carries the words;
 *   - v2.3.3009: wears a THICK FRAME, the owner's "give the minimap thicker
 *     borders so it's not confused with game screen area": a dark keyline, a
 *     slate band the colour of the bars, and the brass line it always had,
 *     inside, FRAME px in all, drawn over the map's edge (the box stays BOX
 *     px, the map centred in it as before), and the box is opaque;
 *   - carries a small "expand" mark: tapping the box opens the world map
 *     (src/ui/WorldMapOverlay.jsx, a DOM button laid exactly over this box,
 *     whose place is published here as window.__btWheelMini).
 *   - v2.3.2990: stars the quest's way (questRoute.js questRoutePoint): the
 *     Wheel's Mayor Bro for the welcome or a hand-in, or the middle of a
 *     land's monsters for a quest that names the land.  While the spot is off
 *     the box, the star waits at its edge on the line from you, so the box
 *     says which way however far.  Today's zones star their portals, and the
 *     Wheel has none to star.
 *   - v2.3.2992: and draws the GOLD ROAD to it, from you to the star.  The
 *     owner: "I think I want to remove the footsteps and just rely on the
 *     gold road on the minimap of where to go".  The road on the ground is put
 *     away (questTrailStyle.js GROUND_PATH), so this is the way now.
 *
 *   - v2.3.3108: and SAYS WHERE YOU ARE AGAIN, on a NAME PLATE under the map
 *     -- the owner: "move the zone name and level band beneath the minimap but
 *     I want to reduce the size of the minimap to make room for it (rather
 *     than enlargen it further)", choosing the shorter rectangle.  The box
 *     keeps its 132 x 132 on the page: the map is cut to MAP_BOT px tall and
 *     the frame's slate runs on below it as the plate, two lines -- the
 *     land's element icon and its name in its colour (as the top bar had
 *     them, v2.3.3024), and the level band in gold ("safe" at home).  The
 *     stage's name ("the thaw line") did not fit a phone's 11 px floor in
 *     the 118 px across, so it stays on the world map.  The top bar says
 *     "BroTown" in the Wheel now (ZoneHeader.jsx), and a land's banner docks
 *     into the plate (zoneBannerOverlay.js titleRect, window.__btWheelPlate).
 *
 *   - v2.3.3146: and draws THE TOWN'S BUILDINGS -- the owner: "Also all the
 *     buildings in town should show on the minimap".  The town was one white
 *     square at its middle; now each of its buildings is drawn where it
 *     stands, the ground it stands on (its footprint, from the ground worker's
 *     placed objects: about 17 x 9 px here, the Town Hall 21 x 11) in a roof's
 *     colour, a shut one grey (as the world map has them), each with a light
 *     mark at its door.  The white square stays only for a Wheel whose
 *     buildings are not known (`?noobjects`).
 *
 *   - v2.3.3986: A BIGGER, CLEANER BOX -- the owner, playtesting on a
 *     computer: "Map system is confusing... make the mini map 100% + bigger/
 *     double the size... and change the look of the mini map", and
 *     "Questioning the minimap border shape, placement, size, and minimap
 *     quality as well".  From the review they took: the top-right place kept;
 *     a rounded square, "a thin charcoal or muted gold border, gentle corner
 *     rounding, and no attached oversized location plaque"; "smaller enemy
 *     markers, potentially grouped at low zoom, to eliminate the current
 *     clusters of oversized red skulls", "visually distinct from the skull
 *     used for outlaw status".  So:
 *       . on a computer the box is TWICE AS BIG (264 CSS px) and shows 1.5x
 *         the world (ui/wheelMiniSize.js); a phone keeps 132.  Everything
 *         here is drawn in the phone's units and the root is scaled by K
 *         (this._k), the Texts drawn K times finer; what is published (the
 *         box's place, the plate's, the probe) is in CSS px;
 *       . the frame is 3 px (was 7): a dark charcoal keyline and band with a
 *         thin muted-gold line inside, round corners of 12, a soft shadow
 *         under it -- still "not the game area" (v2.3.3009's reason), without
 *         the heavy slate band; the lands under a light wash of the world's
 *         ground and a gentle shade at the window's edge, so their flat
 *         colours read softer;
 *       . the monsters are SMALL RED DOTS, GROUPED: one dot a MON_GRID-px cell
 *         of the box, a little bigger for three or more (they were a 12 px
 *         skull each: a pack was a pile of skulls); a boss a small HORNED
 *         skull, never the plain skull No man's land's outlaws wear
 *         (ui/mobile/NmlBadge.jsx NmlSkull);
 *       . the name plate stays inside the box, slimmer (MAP_BOT 98, was 92):
 *         the top bar is to say the place soon, and the plate goes then.
 *
 * PRELOADING: nothing to load.  The overview is a canvas the worker made
 * before the Wheel opened (behind its loading screen); the lines and marks
 * are drawn once from numbers.
 */
import { Container, Graphics, Sprite, Texture, CanvasSource, ImageSource, Text, Assets } from 'pixi.js';
import { wheelOverviewLands, watchOverviewCanvas, wheelMapInfo, wheelHere, wheelObjectsInfo, wheelLocalLands } from '@/game/wheelTrial.js';
import { wheelTownDoors } from '@/game/wheelTownDoors.js';   /* v2.3.3146: the town's buildings */
import { questRoutePoint } from '@/game/questRoute.js';   /* v2.3.2990: the quest's way */
import { questArrowPoints } from '@/game/mapFrame.js';
import { teachRoute4 } from '@/game/teachRoute.js';         /* v2.3.7198: 4-cell route cache (TRAPS §343) */
import { trackedQuestId } from '@/game/trackedQuest.js';      /* v2.3.7198: cache key for tracked quest */
import { starCue } from '@/ui/starCue.js';                 /* v2.3.3872: a new star, shown */
import { hasGatherTool } from '@/data/lifeSkills.js';      /* v2.3.3012: a node is marked as the world draws it */
import { peerDotAt } from '@/game/peerDot.js';             /* v2.3.3243: a player's dot where they are now */
import { PARTY_MARK, partyIdsOf, clampToBox } from '@/game/partyMarks.js';   /* v2.3.3277: your party, blue, and on the box's edge when off it */
import { questPinsOf, MAP_PIN } from '@/game/questPins.js';   /* v2.3.3525: the townsfolk's quest pins */
import { QUEST_PIN } from '@/data/ownerIcons.js';              /* v2.3.3525: ...in the owner's own pictures */
import { loadPins, PIN_SLOTS, PIN_COLORS, pinOf, pinPlace, mapPinsOn } from '@/game/pinSlots.js';   /* v2.3.3766: the Town Hall board's red and blue pins; v2.3.4045: one store with the dropped ones */
import { boardPlaceAt } from '@/game/mapPinPlaces.js';
import { boardPinnable } from '@/data/townBoard.js';
import { noteWheelLand } from '@/ui/zoneBannerOverlay.js';  /* v2.3.3024: a land's banner as you cross into it */
import { noteNoMansLand } from '@/game/noMansLand.js';       /* v2.3.3058: No man's land's banner */
import { plateSafety } from '@/game/plateSafety.js';         /* v2.3.4113: No man's land and Outlaw on the plate (the top bar's chip moved here) */
import { noteWheelMusic } from '@/game/wheelMusic.js';      /* v2.3.3064: ...and its music */
import { BT_AUDIO } from '@/data/gameDisplay.js';
import { landLook } from '@/data/wheelLands.js';           /* v2.3.3108: the plate's land colour */
import { landIconTexture, holdLandIcons, releaseLandIcons } from '../wheelSignposts.js';   /* v2.3.3108: the plate's icon */
import { wheelBuildingIconTexture, holdBuildingIcons, releaseBuildingIcons } from '../wheelBuildingIcons.js';   /* v2.3.3522: each building's picture */
import { MAP_BOTTOM as MAP_BOT, MAP_EDGE as FRAME, PHONE_HUD_H, PLACE_ROW_Y, HUD_TOGGLE_PX, phoneHudWidth, hudMinimized } from '@/ui/wheelMiniSize.js';
import { WHEEL_MINI_PX, wheelMiniK, WHEEL_MINI_WINDOW, WHEEL_MINI_DESK_WINDOW } from '@/ui/wheelMiniSize.js';   /* v2.3.3986: twice as big on a computer */
import { winVw } from '@/ui/mobile/playViewport.js';   /* v2.3.7180: cached window width */
import { leanGraphics } from '../gfxLean.js';   /* v2.3.4080: the lines' building lists let go once drawn (~1 MB of the heap) */

/* v2.3.3986: every size below is in the box's own units, a phone's CSS px; on
   a computer the root is scaled by K (ui/wheelMiniSize.js), so the box is
   WHEEL_BOX x K CSS px there */
export const WHEEL_BOX = WHEEL_MINI_PX;   /* a side (v2.3.3108: across; and tall, the plate included) */
/* v2.3.3108: THE NAME PLATE (the header's note).  The map's window ends
   MAP_BOT px down the box (was the box's own 132 - FRAME); the plate is the
   frame's slate below it, PLATE_PAD in from the box's sides and bottom.
   v2.3.3986: slimmer -- the map's window 98 (was 92), the plate 29 px tall
   (was 33), on the frame's charcoal */
export const WHEEL_H = WHEEL_BOX;
const PLATE_GAP = 2, PLATE_PAD = 3;
const TITLE_PX = 13, SUB_PX = 11, MIN_PX = 11, ICON_PX = 14, ICON_GAP = 4;
const C_PLATE = 0x141d22, C_SUB = 0xeac675, C_TITLE = 0xf7f2e7;
export const WHEEL_WINDOW = WHEEL_MINI_WINDOW;  /* game px across the box on a phone: about three zones (v2.3.3986: 4,800 on a computer) */
/* v2.3.3243: peerDotAt's answer, reused every frame */
const _peerAt = { x: 0, y: 0 };

/* v2.3.3986: the frame's gold muted (was the brass 0xd8aa58), as the owner's
   "a thin charcoal or muted gold border" */
const C_SEA = 0x16324a, C_FRAME = 0xc4a468, C_ROAD = 0xf2e4c2, C_PATH = 0xe6d5ae, C_RIVER = 0x5aaee8, C_RAIL = 0x2b2320;
const C_TOWN = 0xf4f0e7, C_CAMP = 0xeac675, C_GATE = 0xc58cff, C_PASS = 0xf4f0e7, C_LANDMARK = 0x9fe0c0;
const C_PLAYER = 0xf4f0e7, C_OTHER = 0x58b97b, C_MONSTER = 0xe35d5b;
/* v2.3.3009: the frame -- its width over the map's edge, CSS px: a dark
   keyline, a slate band (the bars' panel colour, LANTERN-SLATE) and the brass
   line inside it.
   v2.3.3986: 3 px (was 7, its corners 8): the keyline (C_KEYLINE), a px of
   charcoal (C_CHAR) and the muted-gold line, round corners of R_BOX, over a
   soft shadow -- the owner's "thin charcoal or muted gold border, gentle
   corner rounding".  The charcoal runs on under the map as the plate's
   ground. */
const R_BOX = 12, R_IN = R_BOX - FRAME, C_KEYLINE = 0x0b1013, C_CHAR = 0x1c2328;
/* v2.3.3986: the lands' wash (the world's warm ground, faint: their flat
   colours softened toward it) and the window's gentle inner shade */
const C_WASH = 0x6e6852, WASH_A = 0.2;
/* ═══ v2.3.3986: THE MONSTERS, SMALL AND GROUPED (the header's note) ═══
   One dot a MON_GRID x MON_GRID cell of the box (the world's own grid, so a
   group holds still as you walk), at its monsters' middle: MON_PX across with
   a dark edge (the 'mdot' glyph, minimapRenderer.js), MON_BIG_PX for
   MON_MANY or more.  A boss is its own small horned skull ('bossSkull'),
   drawn over the dots, never grouped. */
const MON_GRID = 10, MON_PX = 5, MON_BIG_PX = 7, MON_MANY = 3, BOSS_PX = 11, C_BOSS = 0xff6b4a;
/* the "tap me" mark's box in the minimap's box, CSS px (drawn below) --
   published with the box (window.__btWheelMini.mark), where the world map's
   button puts its key beside it (v2.3.3407, game/deskKeys.js) */
const EXPAND_MARK = Object.freeze({ x: FRAME + 3, y: MAP_BOT - 19, w: 16, h: 16 });
/* v2.3.2990: as the zones' minimap stars, held this far in from the box's
   edge -- v2.3.3009: and clear of the frame (was 10) */
const C_QUEST_STAR = 0xf5ce3c, QUEST_STAR_PX = 17, QUEST_EDGE = FRAME + 9;
/* v2.3.3766: the board's pins, CSS px (a quest pin's 14 x 17; smaller on the edge) */
const MAP_PIN_PX = 18, MAP_PIN_EDGE_PX = 13;
/* v2.3.4045: the line to each pin -- its width and its dark casing, where it
   starts clear of your chevron (the gold road's), how short is not drawn, and
   the arrow past an edge pin, toward it: its tip and base out from the pin's
   middle and its half width (inside the QUEST_EDGE - FRAME px to the frame) */
const PIN_LINE_W = 2, PIN_LINE_CASE = 4.5, PIN_ARROW_TIP = 9, PIN_ARROW_BASE = 4.5, PIN_ARROW_HALF = 3.5;
/* v2.3.2992: the gold road -- its width and its dark casing, CSS px; it
   starts clear of your chevron and is not drawn when the spot is this close */
const ROAD_W = 2.5, ROAD_CASE = 5, ROAD_FROM = 8, ROAD_MIN = 12, C_ROAD_CASE = 0x0b161b;
const FACING_SECTORS = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
/* ═══ v2.3.3012: THE RESOURCES NEAR YOU ═══
   Owner: "Show nodes on minimap".  One glyph a kind (minimapRenderer mints
   'ore', 'tree', 'fish'), tinted by its tier as the world draws it: the
   vein's flecks (copper, rust-red iron, black steel -- a blued slate light
   enough to read on the map), the tree's tint (pine, pale softwood, olive
   hardwood), the fish in the water (silver minnows, orange clownfish, olive
   trout).  Small: they sit under the bros, monsters and the quest's star. */
const NODE_ICON = { oreVein: 'ore', tree: 'tree', fishSpot: 'fish' };
/* v2.3.3094: + the second stage's: titanium and obsidian, cedar and maple,
   salmon and pike */
const C_NODE = {
  oreVein: { 1: 0xe08a45, 6: 0xc65f45, 11: 0x8e9ab8, 16: 0xc8d0dc, 21: 0x7a55b5 },
  tree: { 1: 0x58b85a, 6: 0xc6dc6c, 11: 0xa08c52, 16: 0xc0786a, 21: 0xf09a40 },
  fishSpot: { 1: 0xd6e8f5, 6: 0xff8a3a, 11: 0xc4b46a, 16: 0xf09080, 21: 0x8aaa50 },
};
const NODE_PX = 10;
/* ═══ v2.3.3023: THE WAY HOME ═══
   Owner, 2026-10-04: "Right now the world feels hard to navigate without
   losing your sense of position relative to the town center."  The box shows
   about 1,400 game px round you, so Brotown's square left it at the town's
   own gates and nothing on screen said where town was.  Now, whenever town is
   off the box, a HOME BADGE rides the box's inner edge on the line from you
   to the town's centre -- the house on a dark disc, a point on its outer
   side aimed at town -- the way the quest's star rides it (v2.3.2990).  When
   the quest's own way leads to Mayor Bro, in town, the star says it, and the
   badge stands aside. */
const HOME_R = 10, HOME_ICON_PX = 13, C_HOME = 0xf4f0e7, C_HOME_BG = 0x0b161b, C_HOME_RING = 0xd8aa58;
/* ═══ v2.3.3065: NORTH ═══
   Asked how to make the Wheel easier to find your way round, the owner said to
   go on building the list ("Continue building recommended"), and a north mark
   was on it.  The box never turns -- up is always north -- and nothing said so;
   the lands are named by where they lie (Frost Ridge north-west, the Water
   Caves south).  A brass N on a slate bead over the top band.
   v2.3.7244: keep the letter below the status area. Only the top of its
   rim can extend above the box. */
const NORTH_R = 6, NORTH_Y = FRAME + 1, NORTH_FONT = 9, NORTH_UP = NORTH_R - NORTH_Y;
/* ═══ v2.3.3146: THE TOWN'S BUILDINGS (the header's note) ═══
   A roof's terracotta on the town's tan ground, under a dark keyline; a shut
   one (nothing behind its door yet) the world map's grey; the door a light
   notch on the footprint's front edge, where the building's steps are. */
const C_BUILDING = 0xa4553a, C_BUILDING_SHUT = 0x7d8a88, C_BUILDING_KEY = 0x0b161b, C_DOOR = 0xf2e4c2;
const DOOR_W = 3.5, DOOR_H = 2;
/* ═══ v2.3.3522: EACH BUILDING WEARS ITS PICTURE ═══
   The owner, playtesting: "Have icons representing each building on each
   building in the minimap/compass."  The footprints said where the buildings
   stand, not which is which; now each wears the picture its Enter button does
   (data/wheelBuildingDoors.js WHEEL_BUILDING_ICONS, loaded behind the Wheel's
   loading screen: rendering/wheelBuildingIcons.js), BLD_ICON_PX across,
   centred on its footprint a touch high (BLD_ICON_UP) so the door's notch
   under it still shows, a shut one's in grey.  Made ONCE, with the town (a
   Sprite each in townIcons, over the footprints, under every mark that
   moves) -- never redrawn a frame.
   v2.3.3614: each picture was a white symbol on a dark grey disc (the owner:
   "It blends in with the building visually").
   v2.3.3630: in its own colours again, BIGGER THAN THE BUILDING -- the owner:
   "just do the colored icons but oversized so they aren't competing with the
   buildings color and size": BLD_ICON_PX across (the footprints are ~17 x 9),
   ringed in a thin dark outline (wheelBuildingIcons.js drawIcon), so the
   picture is what you read and the roof is a base under it.
   v2.3.3678: AND NO ROOF UNDER IT -- the owner: "I also want the building
   shapes behind the town icons to go away so only the icons are left".  A
   footprint is drawn only for a building whose picture has not loaded (it
   goes the moment its picture is up: _drawFootprints), so a town is never
   blank; with no door notch to keep clear, the picture sits on its footprint's
   middle (BLD_ICON_UP 0, was 1.5). */
const BLD_ICON_PX = 20, BLD_ICON_UP = 0;

/* v2.3.3108: the land's colour lifted toward white to read on the dark plate,
   as the top bar had it (ZoneHeader.jsx landTint, k 0.42) */
function landTintHex(hex, k = 0.42) {
  const v = parseInt(String(hex).slice(1), 16);
  const f = (c) => Math.round(c + (255 - c) * k);
  return (f((v >> 16) & 255) << 16) | (f((v >> 8) & 255) << 8) | f(v & 255);
}

export class WheelMinimap {
  constructor(hudLayer, icons, dotTex) {
    this.icons = icons || {};
    this.dotTex = dotTex;
    this.root = new Container();
    this.root.label = 'wheel-minimap';
    this.root.visible = false;
    /* v2.3.3009: opaque (was 0.92): the world showing through it is part of
       what made it read as more of the game screen */
    this.root.alpha = 1;
    hudLayer.addChild(this.root);
    /* v2.3.3986: the box's scale (ui/wheelMiniSize.js) and the game px a box
       px is at it -- set by _setK, from update() */
    this._k = 1;
    this.win = WHEEL_MINI_WINDOW;
    this.sc = WHEEL_BOX / this.win;
    /* ...and the monsters' cells, reused every frame (MON_GRID's note) */
    this._cells = new Map();
    this._cx = []; this._cy = []; this._cn = [];
    this._monOut = { dots: 0, groups: 0, big: 0, bosses: 0, inBox: 0 };

    this._frameShadow = new Graphics();
    this._frameBack = new Graphics();
    this.root.addChild(this._frameShadow, this._frameBack);
    this.clip = new Container();
    this.root.addChild(this.clip);
    this.pan = new Container();
    this.clip.addChild(this.pan);
    /* v2.3.3108: the map's window only -- the plate below is the frame's */
    const mask = this._windowMask = new Graphics();
    this.root.addChild(mask);
    this.clip.mask = mask;
    this.lines = new Graphics();     /* roads, river, railway: drawn once */
    this.buildings = new Graphics(); /* v2.3.3146: the town's buildings: drawn once their places are known */
    this.places = new Graphics();    /* camps, passes, gates, landmarks: drawn once */
    this.townMark = new Graphics();  /* the town's square: v2.3.3146, only while its buildings are not known */
    this.marks = new Container();    /* bros and monsters: every frame */
    this.road = new Graphics();      /* v2.3.2992: the gold road to the quest's star (v2.3.3339: redrawn when it moves) */
    this.partyRims = new Graphics(); /* v2.3.3277: your party's marks' rims, over theirs: every frame */
    this.townIcons = new Container(); /* v2.3.3522: each building's picture: made once, with the town */
    this.townIcons.label = 'wheel-minimap-building-icons';
    /* v2.3.3986: the lands' wash (C_WASH's note), over the overview and the
       finer lands round you (both put in under it: _placeUnder, _placeLocal),
       under every line and mark; drawn once a map (_build), and held over the window as it pans */
    this.wash = new Graphics();
    this.pan.addChild(this.wash, this.lines, this.buildings, this.townIcons, this.places, this.townMark, this.road, this.marks, this.partyRims);
    /* v2.3.4045: the lines to the pins (update: redrawn when they move), over
       the gold road, under every mark */
    this.pinLines = new Graphics();
    this.pan.addChildAt(this.pinLines, this.pan.getChildIndex(this.marks));
    this._pinSig = '';
    this.player = new Sprite(this.icons.self || this.dotTex);
    this.player.anchor.set(0.5);
    this.player.width = 15; this.player.height = 15;
    this.player.tint = C_PLAYER;
    this.pan.addChild(this.player);
    /* v2.3.3009: the thick frame (was one 1.5 px brass line at 0.85): a
       ring FRAME px wide drawn over the map's edge -- the slate band with a
       lighter top-left lip, a dark keyline outside and in, and the brass line
       just inside it -- so the box reads as a panel, not a hole in the world */
    /* v2.3.3108: the box is B across and WHEEL_H tall; the map's window
       (the cut) ends at MAP_BOT and the slate runs on below it as the plate */
    const IN = WHEEL_BOX - 2 * FRAME, MH = MAP_BOT - FRAME;
    /* v2.3.3986: the window's gentle inner shade, over the map's edge and
       under the frame: two faint dark rings just inside it */
    const shade = new Graphics();
    shade.roundRect(FRAME + 1, FRAME + 1, IN - 2, MH - 2, R_IN - 1).stroke({ width: 2, color: 0x000000, alpha: 0.2 })
      .roundRect(FRAME + 3, FRAME + 3, IN - 6, MH - 6, R_IN - 3).stroke({ width: 2.5, color: 0x000000, alpha: 0.07 });
    this.root.addChild(shade);
    const border = this._frameBorder = new Graphics();
    /* the "tap me" mark: two corner arrows, bottom left (v2.3.3009: inside
       the frame) */
    const expand = new Graphics();
    const ex = EXPAND_MARK.x + 2, ey = EXPAND_MARK.y + 2;   /* v2.3.3108: the map's corner (was the box's) */
    expand.roundRect(ex - 2, ey - 2, EXPAND_MARK.w, EXPAND_MARK.h, 4).fill({ color: 0x0b161b, alpha: 0.7 });
    expand.moveTo(ex + 2, ey + 6).lineTo(ex + 2, ey + 2).lineTo(ex + 6, ey + 2)
      .moveTo(ex + 10, ey + 6).lineTo(ex + 10, ey + 10).lineTo(ex + 6, ey + 10)
      .moveTo(ex + 2, ey + 2).lineTo(ex + 5, ey + 5).moveTo(ex + 10, ey + 10).lineTo(ex + 7, ey + 7)
      .stroke({ width: 1.5, color: C_FRAME, cap: 'round', join: 'round' });
    this.root.addChild(border, expand);
    /* v2.3.3065: north (NORTH, above) -- fixed to the box, over the frame */
    this.north = new Container();
    this.north.label = 'wheel-minimap-north';
    const nBead = new Graphics();
    nBead.circle(0, 0, NORTH_R + 0.75).fill(C_KEYLINE)
      .circle(0, 0, NORTH_R).fill(C_CHAR).stroke({ width: 1.4, color: C_FRAME });   /* v2.3.3986: charcoal (was the slate) */
    const nRes = Math.min(4, Math.max(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    this._tRes = nRes;   /* v2.3.3986: x K on a computer (_setK) */
    const nText = new Text({ text: 'N', resolution: nRes, style: {
      fontFamily: 'Source Sans 3, sans-serif', fontSize: NORTH_FONT, fontWeight: '900', fill: C_FRAME,
    } });
    nText.anchor.set(0.5, 0.5);
    nText.y = 0.25;
    this.northText = nText;
    this.north.addChild(nBead, nText);
    this.north.x = WHEEL_BOX / 2;
    this.north.y = NORTH_Y;
    this.root.addChild(this.north);
    /* v2.3.3023: the way home (THE WAY HOME, above) -- over the frame, as the
       badge rides its inner edge */
    this.home = new Container();
    this.home.label = 'wheel-minimap-home';
    this.homeDisc = new Graphics();
    this.homeDisc.circle(0, 0, HOME_R).fill({ color: C_HOME_BG, alpha: 0.88 }).stroke({ width: 1.5, color: C_HOME_RING });
    this.homePoint = new Graphics();
    this.homePoint.poly([HOME_R + 5.5, 0, HOME_R - 1, -4.5, HOME_R - 1, 4.5]).fill(C_HOME_RING).stroke({ width: 1, color: C_HOME_BG });
    this.homeIcon = new Sprite(this.icons.house || this.dotTex);
    this.homeIcon.anchor.set(0.5);
    this.homeIcon.width = HOME_ICON_PX; this.homeIcon.height = HOME_ICON_PX;
    this.homeIcon.tint = C_HOME;
    this.home.addChild(this.homePoint, this.homeDisc, this.homeIcon);
    this.home.visible = false;
    this.root.addChild(this.home);

    /* v2.3.3009: the words that were printed under the box went to the top
       bar (ZoneHeader.jsx wheelWhere) -- and v2.3.3108 brought them back, on
       the plate: the land's icon and name, then the level band */
    const tRes = Math.min(4, Math.max(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    this.plate = new Container();
    this.plate.label = 'wheel-minimap-plate';
    this.plateIcon = new Sprite(Texture.EMPTY);
    this.plateIcon.anchor.set(0, 0.5);
    this.plateIcon.visible = false;
    this.plateTitle = new Text({ text: '', resolution: tRes, style: {
      fontFamily: 'Source Sans 3, sans-serif', fontSize: TITLE_PX, fontWeight: '800', fill: C_TITLE,
    } });
    this.plateTitle.anchor.set(0, 0.5);
    this.plateSub = new Text({ text: '', resolution: tRes, style: {
      fontFamily: 'Source Sans 3, sans-serif', fontSize: SUB_PX, fontWeight: '700', fill: C_SUB,
    } });
    this.plateSub.anchor.set(0.5, 0.5);
    this._plateTrim = new Graphics();
    this.plate.addChild(this._plateTrim, this.plateIcon, this.plateTitle, this.plateSub);
    this._setFrame(0);
    this.root.addChild(this.plate);
    this._plateKey = '';
    this._plateOut = null;
    this._lastWords = null;
    /* the icons are the signposts' and go when you leave the Wheel: let go of
       ours first (a sprite on a destroyed texture throws in the next render) */
    this._iconHold = { clear: () => { this.plateIcon.texture = Texture.EMPTY; this.plateIcon.visible = false; this._plateKey = ''; } };
    holdLandIcons(this._iconHold);
    /* v2.3.3522: the buildings' pictures go when you leave the Wheel: take the
       sprites off them first, and make them again on the way back in */
    this._bldIconsOn = false;
    this._bldIconHold = { clear: () => { this._dropTownIcons(); } };
    holdBuildingIcons(this._bldIconHold);

    this.pool = [];
    this.used = 0;
    this._doorsFor = null;  /* v2.3.3146: the doors the buildings were drawn from */
    this._bld = [];         /* ...and what was drawn, for the probe */
    this.built = null;      /* the map the lines were drawn from */
    this.under = null;      /* the overview sprite */
    this.local = null;      /* v2.3.3315: the lands round you, finer (_placeLocal) */
    this._localCanvas = null;
    this._localKey = '';
    this._rectFor = '';
  }

  hide(keepPlace = false) {
    if (this.root.visible) this.root.visible = false;
    if (!keepPlace) this._lastWords = null;
    try { if (window.__btMinimap) window.__btMinimap = null; } catch (e) { /* no page */ }
    try { if (window.__btWheelMini) window.__btWheelMini = null; } catch (e) { /* no page */ }
    try { if (window.__btWheelPlate) window.__btWheelPlate = null; } catch (e) { /* no page */ }
  }

  /* ═══ v2.3.3986: THE BOX'S SCALE (ui/wheelMiniSize.js) ═══
     K 2 on a computer playing wide, 1 on a phone.  The root is scaled by it
     (the Graphics are vector: the frame and the lines stay sharp), its Texts
     drawn K times finer, and the world in it is at the box's window: what was
     drawn at the old scale (the lines and places, the town, the overview's
     size) is drawn again.  Only when K changes: a window made narrower than
     the computer's rule, or wider again. */
  _setK(K) {
    this._k = K;
    this.win = K >= 2 ? WHEEL_MINI_DESK_WINDOW : WHEEL_MINI_WINDOW;   /* v2.3.4263: the band's 1.35 shows a phone's window */
    this.sc = WHEEL_BOX / this.win;
    this.root.scale.set(K);
    const res = this._tRes * K;
    for (const t of [this.northText, this.plateTitle, this.plateSub]) { try { t.resolution = res; } catch (e) { /* drawn at the old */ } }
    this._plateKey = '';
    this._rectFor = '';
    this._roadSig = '';
    this._partyRimSig = '-';   /* redrawn at the new scale */
    if (this.built) this._build(this.built);
    if (this.under && this.built) { this.under.width = this.built.worldW * this.sc; this.under.height = this.built.worldH * this.sc; }
    if (this._doorsFor) this._buildTown(this._doorsFor);
  }

  /* v2.3.7244: only the frame and label move. The same map, pins, quest
     edges and player stay in the original 132 x 101 window. At width
     zero use the separate map with its plate underneath. */
  _setFrame(width) {
    this._hudWidth = width;
    const B = WHEEL_BOX, H = width ? PHONE_HUD_H : WHEEL_H;
    this._height = H;
    const IN = B - 2 * FRAME, MH = MAP_BOT - FRAME;
    const shadow = this._frameShadow.clear(), bg = this._frameBack.clear();
    const border = this._frameBorder.clear(), mask = this._windowMask.clear();
    if (width) {
      bg.rect(-width, -1, B + width, H + 1).fill(0x0b1a28);
      mask.roundRect(FRAME, FRAME, IN, MH, R_IN).fill(0xffffff);
      border.rect(0, 0, B, H).fill(C_KEYLINE);
      this._plateBox = { x: -width + HUD_TOGGLE_PX, y: PLACE_ROW_Y, w: width - HUD_TOGGLE_PX - 5, h: H - FRAME - PLACE_ROW_Y };
    } else {
      for (const [g, a] of [[4, 0.08], [2.5, 0.12], [1.2, 0.2]]) {
        shadow.roundRect(-g, -g + 1.5, B + 2 * g, H + 2 * g, R_BOX + g).fill({ color: 0x000000, alpha: a });
      }
      bg.rect(R_BOX, -1, B - R_BOX, R_BOX + 1).fill(C_KEYLINE);
      mask.roundRect(0, 0, B, MAP_BOT + R_IN, R_BOX).fill(0xffffff);
      border.roundRect(0, 0, B, H, R_BOX).fill(C_CHAR);
      const y = MAP_BOT + PLATE_GAP;
      this._plateBox = { x: PLATE_PAD, y, w: B - 2 * PLATE_PAD, h: H - PLATE_PAD - y };
    }
    bg.roundRect(0, 0, B, width ? H : MAP_BOT + R_IN, R_BOX).fill(C_SEA);
    border.roundRect(FRAME, FRAME, IN, MH, R_IN).cut();
    if (!width) {
      border.roundRect(0.5, 0.5, B - 1, H - 1, R_BOX - 0.5).stroke({ width: 1, color: C_KEYLINE });
      const p = this._plateBox;
      border.roundRect(p.x, p.y, p.w, p.h, R_IN - 3).fill(C_PLATE);
    }
    border.roundRect(FRAME - 0.5, FRAME - 0.5, IN + 1, MH + 1, R_IN + 0.5).stroke({ width: 1, color: C_FRAME, alpha: 0.92 });
    this.north.y = width ? FRAME + NORTH_R : NORTH_Y;
    this._plateKey = null;
    this._rectFor = '';
  }

  /* v2.3.3108: the name plate's two lines, redrawn only when they change.
     `w` the worker's words for the spot under you ({title, sub}), kept while
     you are over open water (no land, no words) so the plate never blinks;
     `region` its land.  No man's land is its own badge (v2.3.3107,
     ui/mobile/NmlBadge.jsx; since v2.3.3629 just left of this box, level
     with this plate, so the place, its levels and the skull read together),
     so the plate keeps the level band there too. */
  _plate(safety) {
    const at = this._lastWords;
    const look = at ? landLook(at.region) : null;
    const icon = look && look.element ? landIconTexture(at.region) : null;
    /* the level band alone: the stage's name before it did not fit (the
       header's note); "safe" and "safe, no monsters" at home as they were */
    let sub = at ? at.sub : '';
    /* v2.3.3703: the en dash written as an escape -- esbuild leaves a regular
       expression's characters as written, and one past ASCII keeps the whole
       script two bytes a character (vite.config.js, docs/specs/ascii-script.md) */
    const lv = /Lv \d+[\u2013-]\d+/.exec(sub);
    if (lv) sub = lv[0];
    /* ═══ v2.3.4113: THE TOP BAR'S SAFETY CHIP, HERE NOW ═══
       The owner: "Remove name of town and "safe" or other designation from
       top bar ... The minimap label area already does this."  In No man's
       land the second line is "No man's land 12" in red, and while you carry
       the red skull "Outlaw · 18 min" (game/plateSafety.js); a tap on the
       plate then opens the rules (NmlBadge.jsx PlateTap). */
    const subFill = safety ? safety.color : C_SUB;
    if (safety) sub = safety.text;
    const key = at ? `${at.title}|${sub}|${subFill}|${at.region}|${icon ? 1 : 0}` : '';
    if (key === this._plateKey) return this._plateOut;
    this._plateKey = key;
    const P = this._plateBox, avail = P.w - 8;
    const T = this.plateTitle, U = this.plateSub, I = this.plateIcon;
    T.text = at ? at.title : '';
    T.style.fill = look && look.element ? landTintHex(look.color) : C_TITLE;
    U.text = sub;
    U.style.fill = subFill;
    I.visible = !!icon;
    if (icon) { I.texture = icon; I.width = ICON_PX; I.height = ICON_PX; }
    /* fit: a long name ("Electric Foundry") steps down to the 11 px floor,
       and only past that is it narrowed */
    const iconW = icon ? ICON_PX + ICON_GAP : 0;
    const joined = !!this._hudWidth;
    const safe = joined && !safety && /^safe\b/i.test(sub);
    const trim = this._plateTrim.clear();
    let px = joined ? 15 : TITLE_PX, subPx = joined ? 13 : SUB_PX;
    T.style.fontSize = px; T.scale.x = 1;
    U.style.fontSize = subPx; U.scale.x = 1;
    const gap = joined && sub ? (safe ? 37 : 22) : 0;
    if (joined) {
      /* One line, including the worker's entire safety message. Shrink
         the text together before narrowing either part on a small phone. */
      const room = avail - iconW - gap;
      while (px > MIN_PX && T.width + U.width > room) {
        px -= 0.5;
        subPx = Math.max(MIN_PX, px - 2);
        T.style.fontSize = px; U.style.fontSize = subPx;
      }
      const ratio = Math.min(1, room / Math.max(1, T.width + U.width));
      T.scale.x = U.scale.x = ratio;
      const x = Math.round(P.x + (P.w - iconW - T.width - gap - U.width) / 2);
      const y = Math.round(P.y + P.h / 2);
      I.x = x; T.x = x + iconW; U.x = Math.round(T.x + T.width + gap + U.width / 2);
      I.y = T.y = U.y = y;
      const line = Math.round(T.x + T.width) + 11;
      if (sub) trim.rect(line, y - 6, 1, 12).fill(0x526b7c);
      if (safe) {
        const mid = line + 16;
        trim.poly([mid - 5, y - 5, mid, y - 7, mid + 5, y - 5, mid + 4, y + 2, mid, y + 6, mid - 4, y + 2])
          .fill(0x73542a).stroke({ width: 1.3, color: C_SUB, join: 'round' });
        trim.moveTo(mid - 2, y - 1).lineTo(mid - 0.5, y + 1).lineTo(mid + 2, y - 3)
          .stroke({ width: 1.4, color: 0xffedb4, cap: 'round', join: 'round' });
      }
    } else {
      while (px > MIN_PX && iconW + T.width > avail) { px -= 0.5; T.style.fontSize = px; }
      if (iconW + T.width > avail) T.scale.x = (avail - iconW) / T.width;
      if (U.width > avail) U.scale.x = avail / U.width;
      const x0 = P.x + (P.w - iconW - T.width) / 2, y1 = P.y + P.h * 0.32, y2 = P.y + P.h * 0.74;
      I.x = Math.round(x0); I.y = Math.round(y1);
      T.x = Math.round(x0 + iconW); T.y = Math.round(y1);
      U.x = Math.round(P.x + P.w / 2); U.y = Math.round(y2);
    }
    const rowW = iconW + T.width + (joined && sub ? gap + U.width : 0);
    this._plateOut = { title: T.text, sub: U.text, land: at ? at.region : null, icon: !!icon, red: !!safety,
      safety: safety ? safety.kind : null,   /* v2.3.4113 */
      color: '#' + Number(T.style.fill).toString(16).padStart(6, '0'),
      titlePx: px, subPx, joined, squeezed: T.scale.x < 1 || U.scale.x < 1,
      fits: rowW <= avail + 0.5 && U.width <= avail + 0.5, y: P.y, h: P.h };
    return this._plateOut;
  }

  /* the lines and places, once per map */
  _build(map) {
    const SCALE = this.sc;   /* v2.3.3986: box px a game px, at the box's window (_setK) */
    this.built = map;
    /* v2.3.3986: the lands' wash (C_WASH's note): the map's window only, held
       over it as the map pans (update) -- never the world's span, which the
       stencil would cut away only after filling it (a screen of fill a frame) */
    this.wash.clear();
    this.wash.rect(0, 0, WHEEL_BOX, MAP_BOT + R_IN).fill({ color: C_WASH, alpha: WASH_A });
    const L = this.lines;
    L.clear();
    const path = (pts) => { L.moveTo(pts[0] * SCALE, pts[1] * SCALE); for (let i = 2; i < pts.length; i += 2) L.lineTo(pts[i] * SCALE, pts[i + 1] * SCALE); };
    const draw = (want, style) => {
      let any = false;
      for (const r of map.routes) if (want(r) && r.pts.length >= 4) { path(r.pts); any = true; }
      if (any) L.stroke({ cap: 'round', join: 'round', ...style });
    };
    draw((r) => r.kind === 'river', { width: 2.6, color: C_RIVER, alpha: 0.95 });
    draw((r) => r.kind === 'rail', { width: 1.2, color: C_RAIL, alpha: 0.9 });
    draw((r) => r.kind === 'road' && !r.trunk, { width: 1.4, color: C_PATH, alpha: 0.85 });
    draw((r) => r.kind === 'road' && r.trunk, { width: 2.2, color: C_ROAD, alpha: 0.95 });
    const P = this.places;
    P.clear();
    for (const p of map.places) {
      const x = p.x * SCALE, y = p.y * SCALE;
      if (p.kind === 'camp') P.poly([x, y - 5, x + 5, y + 4, x - 5, y + 4]).fill(C_CAMP).stroke({ width: 1, color: 0x0b161b });
      else if (p.kind === 'gate') P.circle(x, y, 5).fill(C_GATE).stroke({ width: 1.2, color: 0x0b161b });
      else if (p.kind === 'pass') P.poly([x, y - 4, x + 4, y, x, y + 4, x - 4, y]).fill(C_PASS).stroke({ width: 1, color: 0x0b161b });
      else if (p.kind === 'landmark') P.circle(x, y, 4).fill(C_LANDMARK).stroke({ width: 1, color: 0x0b161b });
    }
    /* the town's square: v2.3.3146, only while its buildings are not known
       (_buildTown draws them, and puts it away) */
    const t = map.hub.town;
    this.townMark.clear();
    this.townMark.rect(t.x * SCALE - 5, t.y * SCALE - 5, 10, 10).fill(C_TOWN).stroke({ width: 1.2, color: 0x0b161b });
    this.townMark.visible = !this._bld.length;
  }

  /* ═══ v2.3.3146: THE TOWN'S BUILDINGS (the header's note) ═══
     Once per set of doors the ground worker posts (wheelTownDoors, one per
     standing building, the foot of its steps): each building's footprint --
     its placed object's boxes, the ground it stops you on, which is the
     ground it stands on -- and its door.  [] before the worker has posted
     its objects, or with `?noobjects`: then the town is its square again. */
  _buildTown(doors) {
    const SCALE = this.sc;   /* v2.3.3986: box px a game px, at the box's window (_setK) */
    this._doorsFor = Array.isArray(doors) && doors.length ? doors : null;
    const G = this.buildings;
    G.clear();
    this._bld = [];
    const info = wheelObjectsInfo();
    if (info && info.kinds && info.boxOf && info.boxes && Array.isArray(doors) && doors.length) {
      /* each building kind's first placed object: a building stands once */
      const want = new Map(doors.map((d) => [info.kinds.indexOf(d.id), d]));
      want.delete(-1);
      const seen = new Set();
      for (let i = 0; i < info.n && seen.size < want.size; i++) {
        const k = info.kind[i];
        const d = want.get(k);
        if (!d || seen.has(k)) continue;
        seen.add(k);
        const b0 = info.boxOf[i], b1 = info.boxOf[i + 1];
        if (!(b1 > b0)) continue;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let b = b0; b < b1; b++) {
          const q = 4 * b;
          x0 = Math.min(x0, info.boxes[q]); y0 = Math.min(y0, info.boxes[q + 1]);
          x1 = Math.max(x1, info.boxes[q + 2]); y1 = Math.max(y1, info.boxes[q + 3]);
        }
        if (!isFinite(x0) || !(x1 > x0) || !(y1 > y0)) continue;
        const bx = x0 * SCALE, by = y0 * SCALE, bw = (x1 - x0) * SCALE, bh = (y1 - y0) * SCALE;
        this._bld.push({ id: d.id, closed: !!d.closed, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1),
          w: +bw.toFixed(1), h: +bh.toFixed(1), doorX: Math.round(d.x), doorY: Math.round(d.y),
          /* v2.3.3522: its picture's middle, in the pan (box px) */
          iconX: +(bx + bw / 2).toFixed(1), iconY: +(by + bh / 2 - BLD_ICON_UP).toFixed(1), icon: false,
          /* v2.3.3678: where its footprint would be drawn (a placeholder only) */
          bx, by, bw, bh, doorBx: d.x * SCALE });
      }
    }
    this.townMark.visible = !this._bld.length;
    this._dropTownIcons();
    this._buildTownIcons();
    this._drawFootprints();
  }

  /* ═══ v2.3.3678: A FOOTPRINT ONLY WHERE THERE IS NO PICTURE ═══
     (BLD_ICON_PX's note: the owner wants only the icons.)  A building whose
     picture is up draws nothing under it; one whose picture has not loaded (or
     never will) keeps its footprint and door notch, so the town is never
     blank.  Redrawn whenever the pictures change: a Graphics redrawn on a
     change, never a frame (TRAPS §218). */
  _drawFootprints() {
    const G = this.buildings;
    G.clear();
    let n = 0;
    for (const b of this._bld) {
      if (b.icon) continue;
      G.rect(b.bx, b.by, b.bw, b.bh).fill(b.closed ? C_BUILDING_SHUT : C_BUILDING)
        .stroke({ width: 1, color: C_BUILDING_KEY, alpha: 0.9 });
      /* the door: a notch on the front edge, at the foot of its steps */
      const dx = Math.max(b.bx + 1, Math.min(b.bx + b.bw - 1 - DOOR_W, b.doorBx - DOOR_W / 2));
      G.rect(dx, b.by + b.bh - DOOR_H, DOOR_W, DOOR_H).fill(C_DOOR);
      n++;
    }
    this._footprints = n;
  }

  /* ═══ v2.3.3522: THE BUILDINGS' PICTURES (BLD_ICON_PX's note) ═══
     Once per town, when its footprints are drawn -- or the first frame the
     pictures are there, if the town came first.  A building whose picture did
     not load goes without, and is asked again only when the town is built
     again (never a fetch on sight). */
  _buildTownIcons() {
    if (this._bldIconsOn || !this._bld.length) return;
    let n = 0;
    for (const b of this._bld) {
      const tex = wheelBuildingIconTexture(b.id, b.closed);
      if (!tex) continue;
      const sp = new Sprite(tex);
      sp.anchor.set(0.5);
      sp.width = BLD_ICON_PX; sp.height = BLD_ICON_PX;
      sp.x = b.iconX; sp.y = b.iconY;
      /* a shut one is grey and a touch faint, as its footprint is grey */
      if (b.closed) sp.alpha = 0.85;
      sp.label = 'bld-icon-' + b.id;
      this.townIcons.addChild(sp);
      b.icon = true;
      n++;
    }
    this._bldIconsOn = n > 0;
    /* v2.3.3678: the footprints under them go (only the pictures are left) */
    if (n > 0) this._drawFootprints();
  }
  _dropTownIcons() {
    for (const c of this.townIcons.removeChildren()) { try { c.destroy(); } catch (e) { /* gone */ } }
    for (const b of this._bld) b.icon = false;
    this._bldIconsOn = false;
  }

  _placeUnder(map) {
    const SCALE = this.sc;   /* v2.3.3986: box px a game px, at the box's window (_setK) */
    if (this.under) return;
    /* v2.3.3024: each land one flat colour (wheelTrial.js landsCanvas; the
       owner: "There might need to be flat colors on the minimap to help
       orient you to what elemental zone you're in") */
    const c = wheelOverviewLands();
    if (!c || !c.width) return;
    /* a fresh source, as wheelGround.js makes its own (never Texture.from
       a canvas: that one is cached by the canvas and shared) */
    const isImg = typeof HTMLImageElement !== 'undefined' && c instanceof HTMLImageElement;
    const src = isImg
      ? new ImageSource({ resource: c, resolution: 1, scaleMode: 'linear' })
      : new CanvasSource({ resource: c, width: c.width, height: c.height, resolution: 1, scaleMode: 'linear' });
    if (!isImg) watchOverviewCanvas(c, (img) => { if (!src.destroyed && src.resource === c) src.resource = img; });
    const tex = new Texture({ source: src });
    const s = new Sprite(tex);
    s.width = map.worldW * SCALE; s.height = map.worldH * SCALE;
    /* a touch darker than the ground, so every mark on it reads --
       v2.3.3024: the flat land colours a lighter touch (they are mid-tones
       already) */
    /* v2.3.3986: a lighter touch (was 0xdadada): the wash over it darkens and
       softens it toward the world's ground */
    s.tint = 0xebebeb;
    this.pan.addChildAt(s, 0);
    this.under = s;
  }

  _dropUnder() {
    if (!this.under) return;
    const s = this.under;
    this.under = null;
    try { s.destroy({ texture: true, textureSource: true }); } catch (e) { /* gone */ }
  }

  /* v2.3.3315: THE LONG WHEEL'S LANDS ROUND YOU.  Its whole-map picture is a
     pixel every 16 cells (worldblocks.js overviewCells), ~16 px of this box
     a pixel, so a land's edge was a blur of steps; the blocks round you
     bring their lands a pixel every 4 cells, the short Wheel's own detail
     (wheelTrial.js wheelLocalLands), laid over it here.  The short Wheel has
     no such picture (null): its whole map is that fine already. */
  _placeLocal(P) {
    const SCALE = this.sc;   /* v2.3.3986: box px a game px, at the box's window (_setK) */
    const L = wheelLocalLands(P.x, P.y);
    if (!L) { if (this.local) this.local.visible = false; return; }
    const c = L.canvas;
    if (!this.local || this._localCanvas !== c || this.local.texture.source.width !== c.width) {
      this._dropLocal();
      /* a fresh source, as _placeUnder's */
      const tex = new Texture({ source: new CanvasSource({ resource: c, width: c.width, height: c.height, resolution: 1, scaleMode: 'linear' }) });
      const s = new Sprite(tex);
      s.tint = 0xebebeb;   /* the overview's touch darker (v2.3.3986: its lighter touch) */
      this.pan.addChildAt(s, this.under ? 1 : 0);
      this.local = s; this._localCanvas = c; this._localKey = '';
    }
    const s = this.local;
    /* the canvas is drawn again when a block comes or you cross into another */
    if (this._localKey !== L.key) { this._localKey = L.key; s.texture.source.update(); }
    s.x = L.x * SCALE; s.y = L.y * SCALE;
    s.width = L.w * SCALE; s.height = L.h * SCALE;
    s.visible = true;
  }

  _dropLocal() {
    if (!this.local) return;
    const s = this.local;
    this.local = null; this._localCanvas = null; this._localKey = '';
    /* the canvas is wheelTrial.js's: only our texture and its source go */
    try { s.destroy({ texture: true, textureSource: true }); } catch (e) { /* gone */ }
  }

  _mark(x, y, icon, color, px) {
    const SCALE = this.sc;   /* v2.3.3986: box px a game px, at the box's window (_setK) */
    let s = this.pool[this.used];
    if (!s) { s = new Sprite(this.dotTex); s.anchor.set(0.5); this.marks.addChild(s); this.pool.push(s); }
    s.texture = (icon && this.icons[icon]) || this.dotTex;
    s.width = px; s.height = px;
    s.tint = color;
    s.x = x * SCALE; s.y = y * SCALE;
    s.visible = true;
    this.used++;
  }

  /* ═══ v2.3.3525: A QUEST PIN (src/game/questPins.js) ═══
     The owner's pin from over the townsperson's head (data/ownerIcons.js
     QUEST_PIN, loaded behind the loading screen for the heads and only looked
     up here), its tip on where he stands; while its picture is not in, the
     drawn disc the zones' box uses (minimapRenderer.js), in its colour.  On
     the box's EDGE (a townsperson just off it), smaller, its middle on the
     edge point.  Returns where it went in the box, for the probe. */
  _pin(x, y, state, edge) {
    const SCALE = this.sc;   /* v2.3.3986: box px a game px, at the box's window (_setK) */
    const url = QUEST_PIN[state];
    let tex = null;
    try { tex = url && Assets.cache.has(url) ? Texture.from(url) : null; } catch (e) { tex = null; }
    if (tex && tex.destroyed) tex = null;
    let s = this.pool[this.used];
    if (!s) { s = new Sprite(this.dotTex); s.anchor.set(0.5); this.marks.addChild(s); this.pool.push(s); }
    const pw = edge ? MAP_PIN.EDGE_W : MAP_PIN.MINI_W, ph = edge ? MAP_PIN.EDGE_H : MAP_PIN.MINI_H;
    if (tex) {
      s.texture = tex;
      s.tint = 0xffffff;
      s.width = pw; s.height = ph;
    } else {
      s.texture = this.icons[state === 'ready' ? 'questDone' : state === 'waiting' ? 'questWait' : 'quest'] || this.dotTex;
      s.tint = state === 'ready' ? 0x58b97b : state === 'waiting' ? 0xb0b0b0 : 0xd8aa58;
      s.width = pw; s.height = pw;
    }
    s.x = x * SCALE; s.y = y * SCALE - (edge ? 0 : s.height / 2);
    s.visible = true;
    this.used++;
    return { x: Math.round(s.x + this.pan.x), y: Math.round(s.y + this.pan.y), art: !!tex };
  }

  update(S, cssW, cssH, canvas, topInset) {
    const P = S && S.player;
    const map = wheelMapInfo();
    if (!P || !map) { this.hide(); return; }
    /* Keep the last land over water and play crossings and music even
       while the player has put the entire top bar away. */
    const here = wheelHere(P.x, P.y);
    const w = here && here.words;
    if (w && w.title) this._lastWords = { title: w.title, sub: w.sub || '', region: here.region || null };
    try { noteWheelLand(here ? here.region : null, w ? w.title : null, S); } catch (e) { /* never breaks the frame */ }
    try { noteNoMansLand(S); } catch (e) { /* never breaks the frame */ }
    try { noteWheelMusic(here, S, BT_AUDIO); } catch (e) { /* sound only */ }
    if (hudMinimized) { this.hide(true); return; }
    /* v2.3.3986: the box's scale (_setK) */
    const K = wheelMiniK();
    if (K !== this._k) this._setK(K);
    const width = K === 1 && phoneHudWidth === Math.round(cssW - WHEEL_BOX) ? phoneHudWidth : 0;
    if (width !== this._hudWidth) this._setFrame(width);
    const SCALE = this.sc;
    /* a new map is a new Wheel (left and come back): its overview is a new
       canvas too */
    if (this.built !== map) { this._build(map); this._dropUnder(); this._dropLocal(); }
    this._placeUnder(map);
    this._placeLocal(P);
    /* v2.3.3146: the town's buildings, once their doors are known (the same
       array until the worker posts new objects) */
    let doors = [];
    try { doors = wheelTownDoors(); } catch (e) { doors = []; }
    /* (none yet is a fresh [] on every call: nothing to redraw for it) */
    if ((doors.length ? doors : null) !== this._doorsFor) this._buildTown(doors);
    /* v2.3.3522: the buildings' pictures, if the town was drawn before they
       had loaded (a flag read a frame; built once) */
    else if (!this._bldIconsOn && this._bld.length) this._buildTownIcons();

    /* centred on you, held at the world's edge like the camera */
    const spanW = map.worldW * SCALE, spanH = map.worldH * SCALE;
    /* v2.3.3108: centred in the map's window, above the plate */
    const winMidY = (FRAME + MAP_BOT) / 2;
    this.pan.x = Math.max(WHEEL_BOX - spanW, Math.min(0, WHEEL_BOX / 2 - P.x * SCALE));
    this.pan.y = Math.max(MAP_BOT - spanH, Math.min(0, winMidY - P.y * SCALE));
    this.wash.x = -this.pan.x; this.wash.y = -this.pan.y;   /* v2.3.3986: over the window (a move, never a redraw) */
    this.root.x = Math.round(cssW - WHEEL_BOX * K);
    this.root.y = topInset;
    this.root.visible = true;

    this.used = 0;
    /* v2.3.3012: the resources first, under everything else -- the live ones
       you hold the tool for, as the world draws them (effectsRenderer,
       v2.3.1680: a node you cannot work is not drawn), and only those the box
       can reach (it shows WHEEL_WINDOW round you) */
    let nodeMarks = 0;
    const nodes = S.gatherNodes || [];
    const reach = this.win * 0.6;
    /* v2.3.7180: hoist frame clock and pulse size once.  (v2.3.7191: its note
       also said "cull off-minimap nodes before tool check": that is the order
       this loop always had; nothing was moved.) */
    const _now = Date.now();
    const _rpg = S.rpg || null;
    const _canTree = hasGatherTool(_rpg, 'tree');
    const _canOre = hasGatherTool(_rpg, 'oreVein');
    const _canFish = hasGatherTool(_rpg, 'fishSpot');
    const _bigPx = S._teachNode ? NODE_PX * (1.7 + 0.4 * Math.sin(_now / 250)) : NODE_PX;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || !n.alive) continue;
      const nt = n.nodeType;
      const icon = NODE_ICON[nt];
      if (!icon) continue;
      if (Math.abs(n.x - P.x) > reach || Math.abs(n.y - P.y) > reach) continue;
      if (nt === 'tree' ? !_canTree : nt === 'oreVein' ? !_canOre : nt === 'fishSpot' ? !_canFish : !hasGatherTool(_rpg, nt)) continue;
      const lvl = n.gatherLvl || 1, tier = lvl >= 21 ? 21 : lvl >= 16 ? 16 : lvl >= 11 ? 11 : lvl >= 6 ? 6 : 1;   /* v2.3.3094: + 16, 21 */
      /* v2.3.4343: the resource a quest wants pulses larger (ui/deskTeach.js sets S._teachNode): the owner's player
         "couldn't identify where the other pine trees were (minimap marker not obvious enough)" */
      const big = S._teachNode && S._teachNode === nt;
      this._mark(n.x, n.y, icon, C_NODE[nt][tier], big ? _bigPx : NODE_PX);
      nodeMarks++;
    }
    /* other bros and monsters (v2.3.3243: each where they are now -- one
       past 2,400 px, at the Wheel's edge where the box stops centring on you,
       is sent about once a second: src/game/peerDot.js) */
    /* v2.3.3315: only those in the box (half a mark past its edges).  Every
       live monster was marked every frame, wherever it stood, and the pool
       keeps a sprite for the most ever marked at once: 1,920 sprites on the
       Wheel five times longer (~2 MB of the page's heap, mp-membudget), all
       but a few far past the box's edge. */
    const pad = 14 / SCALE;
    const bx0 = -this.pan.x / SCALE - pad, bx1 = (WHEEL_BOX - this.pan.x) / SCALE + pad;
    const by0 = -this.pan.y / SCALE - pad, by1 = (MAP_BOT - this.pan.y) / SCALE + pad;
    const inBox = (x, y) => x >= bx0 && x <= bx1 && y >= by0 && y <= by1;
    const others = S.others;
    /* v2.3.3277: your party is drawn last, in its blue (below) */
    const party = partyIdsOf(S);
    /* v2.3.3250: never a parked copy (src/game/presence2.js) -- it is kept
       past the box's corner anyway, so this only spares it a sprite */
    if (others) {
      const at = _peerAt;
      for (const id in others) {
        const o = others[id];
        if (party && party.has(id)) continue;
        if (o && !o._away && (o.zone || o.z) === S.currentZone) {
          peerDotAt(o, _now, at);
          if (inBox(at.x, at.y)) this._mark(at.x, at.y, 'player', C_OTHER, 13);
        }
      }
    }
    /* ═══ v2.3.3986: THE MONSTERS, GROUPED (MON_GRID's note) ═══
       Each live monster in the box goes into its cell of the box's grid
       (fixed to the world: the cell is its place over MON_GRID); one dot a
       cell, at its monsters' middle, bigger for MON_MANY or more; the bosses
       after, over them, each its own horned skull.  A Map and three arrays
       reused every frame: no allocation a monster. */
    const mons = S.monsters || [];
    const cells = this._cells, cx = this._cx, cy = this._cy, cn = this._cn;
    const bosses = this._bossBuf || (this._bossBuf = []);
    bosses.length = 0;
    cells.clear();
    let nCells = 0, nIn = 0;
    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      if (!m || m.alive === false || m.dead || (m.hp != null && m.hp <= 0)) continue;
      if (m.x < bx0 || m.x > bx1 || m.y < by0 || m.y > by1) continue;
      if (m.boss) { bosses.push(m); continue; }
      nIn++;
      const key = Math.floor((m.x * SCALE) / MON_GRID) * 100003 + Math.floor((m.y * SCALE) / MON_GRID);
      let c = cells.get(key);
      if (c === undefined) { c = nCells++; cells.set(key, c); cx[c] = 0; cy[c] = 0; cn[c] = 0; }
      cx[c] += m.x; cy[c] += m.y; cn[c]++;
    }
    let nBig = 0, nGroups = 0;
    for (let c = 0; c < nCells; c++) {
      const n = cn[c];
      if (n >= 2) nGroups++;
      if (n >= MON_MANY) nBig++;
      this._mark(cx[c] / n, cy[c] / n, 'mdot', C_MONSTER, n >= MON_MANY ? MON_BIG_PX : MON_PX);
    }
    for (let i = 0; i < bosses.length; i++) {
      this._mark(bosses[i].x, bosses[i].y, 'bossSkull', C_BOSS, BOSS_PX);
    }
    const mo = this._monOut;
    mo.dots = nCells; mo.groups = nGroups; mo.big = nBig; mo.bosses = bosses.length; mo.inBox = nIn;
    /* ═══ v2.3.3277: YOUR PARTY (src/game/partyMarks.js) ═══
       Over the bros and monsters, in the party's blue with a light rim, a
       little bigger than a bro.  One off the box rides its inner edge on the
       line to them (the quest star's clamp), smaller -- walk that way.  The
       worker sends your party wherever they are in the Wheel (presence2.js),
       so their copy is never parked; a member in another zone is on no map. */
    const partyMarks = [];
    const rimBuf = this._rimBuf || (this._rimBuf = []);
    rimBuf.length = 0;
    if (party && others) {
      const at = _peerAt;
      const pbx = P.x * SCALE + this.pan.x, pby = P.y * SCALE + this.pan.y;
      const lo = QUEST_EDGE, hi = WHEEL_BOX - QUEST_EDGE, hiY = MAP_BOT - (QUEST_EDGE - FRAME);
      for (const id of party) {
        const o = Object.prototype.hasOwnProperty.call(others, id) ? others[id] : null;
        if (!o || o._away || (o.zone || o.z) !== S.currentZone || typeof o.x !== 'number') continue;
        peerDotAt(o, _now, at);
        const c = clampToBox(pbx, pby, at.x * SCALE + this.pan.x, at.y * SCALE + this.pan.y, lo, hi, hiY);
        const px = c.edge ? PARTY_MARK.EDGE_PX : PARTY_MARK.PX;
        const mx = c.x - this.pan.x, my = c.y - this.pan.y;
        this._mark(mx / SCALE, my / SCALE, 'player', PARTY_MARK.COLOR, px);
        partyMarks.push({ id, x: Math.round(c.x), y: Math.round(c.y), edge: c.edge, px });
        rimBuf.push(mx, my, px);
      }
    }
    /* the rims are redrawn only when a mark moved, came or went: a party
       standing still, or none at all, is no Graphics change a frame (each is a
       rebuild of the scene's draw list, docs/MEMORY-PLAN.md) */
    let rimSig = '';
    for (let i = 0; i < rimBuf.length; i += 3) rimSig += (rimBuf[i] * 4 | 0) + ',' + (rimBuf[i + 1] * 4 | 0) + ',' + rimBuf[i + 2] + ';';
    if (rimSig !== (this._partyRimSig || '')) {
      this.partyRims.clear();
      for (let i = 0; i < rimBuf.length; i += 3) {
        const rmx = rimBuf[i], rmy = rimBuf[i + 1], rpx = rimBuf[i + 2];
        this.partyRims.circle(rmx, rmy, rpx / 2 + 0.75).stroke({ width: 1.6, color: PARTY_MARK.RIM, alpha: 0.95 });
        this.partyRims.circle(rmx, rmy, rpx / 2 + 1.9).stroke({ width: 1, color: 0x0b161b, alpha: 0.7 });
      }
      this._partyRimSig = rimSig;
    }
    /* ═══ v2.3.3525: THE QUEST PINS (src/game/questPins.js) ═══
       Every townsperson with a quest for you that the box shows, in the pin
       over his head -- the owner: "Make the quest icons appear on the minimap
       and map too".  After the Mayor's first quest the whole town offers one
       at once, and the gold road can lead to only one of them.  Over the bros
       and the party, under the quest's star.  One just off the box, near you
       (MAP_PIN.EDGE_R), rides its edge on the line to him, smaller, as your
       party does: from where you arrive the box holds only half the town. */
    const questPins = [];
    {
      const pbx = P.x * SCALE + this.pan.x, pby = P.y * SCALE + this.pan.y;
      const lo = QUEST_EDGE, hi = WHEEL_BOX - QUEST_EDGE, hiY = MAP_BOT - (QUEST_EDGE - FRAME);
      for (const q of questPinsOf(S)) {
        let x = q.x, y = q.y, edge = false;
        if (!inBox(q.x, q.y)) {
          if (Math.hypot(q.x - P.x, q.y - P.y) > MAP_PIN.EDGE_R) continue;
          const c = clampToBox(pbx, pby, q.x * SCALE + this.pan.x, q.y * SCALE + this.pan.y, lo, hi, hiY);
          x = (c.x - this.pan.x) / SCALE; y = (c.y - this.pan.y) / SCALE; edge = true;
        }
        const at = this._pin(x, y, q.state, edge);
        questPins.push({ name: q.name, state: q.state, x: at.x, y: at.y, art: at.art, edge });
      }
    }
    /* ═══ v2.3.3766: THE BOARD'S PINS (game/mapPins.js) ═══
       The red and the blue pin from the Town Hall's board, its point on the
       place (found where it stands this frame: game/mapPinPlaces.js); off the
       box, smaller, riding its edge on the line to it, as your party does --
       so the box always says which way.  Pooled marks like every other: a
       pin is a sprite's texture, tint and place, never a Graphics change.
       (v2.3.3879 drew your own purple pin the same way.)
       ═══ v2.3.4045: TWO PINS, AND A LINE TO EACH ═══
       The owner: "Add a line path when you drop pins on your minimap".  The
       pins are one pair now, blue and red, each a board row or a place
       (game/pinSlots.js); from you to each a SOLID line in its colour, cased
       dark like the gold road, to its point -- or, off the box, to its edge
       mark, with a small arrow past it pointing on.  The lines are one
       Graphics (pinLines), redrawn only when one moved, came or went
       (pinSig, as the road's roadSig: TRAPS §218).  `?mappin=0`: the board's
       pins only, no lines, as before. */
    const mapPins = [];
    let pinSig = '';
    const pinSegs = [];
    {
      loadPins(S, null, boardPinnable);
      const linesOn = mapPinsOn();
      const resolve = (id) => boardPlaceAt(S, id);
      const pbx = P.x * SCALE + this.pan.x, pby = P.y * SCALE + this.pan.y;
      const lo = QUEST_EDGE, hi = WHEEL_BOX - QUEST_EDGE, hiY = MAP_BOT - (QUEST_EDGE - FRAME);
      for (const k of PIN_SLOTS) {
        const pin = pinOf(S, k);
        if (!pin || (!linesOn && !pin.id)) continue;
        const at = pinPlace(S, k, resolve);
        if (!at) continue;
        let x = at.x, y = at.y, edge = false;
        if (!inBox(x, y)) {
          const c = clampToBox(pbx, pby, x * SCALE + this.pan.x, y * SCALE + this.pan.y, lo, hi, hiY);
          x = (c.x - this.pan.x) / SCALE; y = (c.y - this.pan.y) / SCALE; edge = true;
        }
        const px = edge ? MAP_PIN_EDGE_PX : MAP_PIN_PX;
        /* its point on the place: the glyph's tip is its box's bottom */
        this._mark(x, y - (edge ? 0 : px / 2 / SCALE), 'mappin', PIN_COLORS[k], px);
        /* the line, in the pan's own px (as the road) */
        let line = null;
        if (linesOn) {
          const x1 = x * SCALE, y1 = y * SCALE, dx = x1 - P.x * SCALE, dy = y1 - P.y * SCALE, L = Math.hypot(dx, dy);
          if (L > ROAD_MIN) {
            const ux = dx / L, uy = dy / L;
            const x0 = P.x * SCALE + ux * ROAD_FROM, y0 = P.y * SCALE + uy * ROAD_FROM;
            pinSegs.push({ k, x0, y0, x1, y1, ux, uy, edge });
            pinSig += k + Math.round(x0 * 4) + ',' + Math.round(y0 * 4) + ',' + Math.round(x1 * 4) + ',' + Math.round(y1 * 4) + (edge ? 'e' : '') + ';';
            line = { x0: Math.round(x0 + this.pan.x), y0: Math.round(y0 + this.pan.y), x1: Math.round(x1 + this.pan.x), y1: Math.round(y1 + this.pan.y), arrow: edge };
          }
        }
        mapPins.push({ color: k, id: pin.id, edge, x: Math.round(x * SCALE + this.pan.x), y: Math.round(y * SCALE + this.pan.y), line });
      }
    }
    if (pinSig !== this._pinSig) {
      const G = this.pinLines;
      G.clear();
      for (const q of pinSegs) {
        G.moveTo(q.x0, q.y0).lineTo(q.x1, q.y1).stroke({ width: PIN_LINE_CASE, color: C_ROAD_CASE, alpha: 0.55, cap: 'round' });
        G.moveTo(q.x0, q.y0).lineTo(q.x1, q.y1).stroke({ width: PIN_LINE_W, color: PIN_COLORS[q.k], alpha: 0.95, cap: 'round' });
        if (q.edge) {
          /* the arrow past the edge mark, on toward the pin */
          const tx = q.x1 + q.ux * PIN_ARROW_TIP, ty = q.y1 + q.uy * PIN_ARROW_TIP;
          const bx = q.x1 + q.ux * PIN_ARROW_BASE, by = q.y1 + q.uy * PIN_ARROW_BASE;
          G.poly([tx, ty, bx - q.uy * PIN_ARROW_HALF, by + q.ux * PIN_ARROW_HALF, bx + q.uy * PIN_ARROW_HALF, by - q.ux * PIN_ARROW_HALF])
            .fill(PIN_COLORS[q.k]).stroke({ width: 1, color: C_ROAD_CASE, alpha: 0.8 });
        }
      }
      this._pinSig = pinSig;
      this._pinDraws = (this._pinDraws || 0) + 1;   /* the probe's: a redraw, never a frame's */
    }
    /* v2.3.2990: the quest's way (above the bros and monsters: drawn last) */
    let quest = null;
    try { quest = teachRoute4(this._routeRing || (this._routeRing = []), S, trackedQuestId(), _now, () => questRoutePoint(S.currentZone, _rpg, S)); } catch (e) { quest = null; }
    let questEdge = false, road = null;
    /* v2.3.3339: the road is redrawn only when it moved (roadSig below), as
       the party's rims are: cleared and drawn again every frame, it was a
       Graphics change a frame, and each one rebuilds the screen's whole draw
       list (the frame-rate hunt after the owner's "30fps to 40ish fps") */
    let roadSig = '';
    if (quest) {
      const pbx = P.x * SCALE + this.pan.x, pby = P.y * SCALE + this.pan.y;
      const dx = quest.x * SCALE + this.pan.x - pbx, dy = quest.y * SCALE + this.pan.y - pby;
      const lo = QUEST_EDGE, hi = WHEEL_BOX - QUEST_EDGE, hiY = MAP_BOT - (QUEST_EDGE - FRAME);   /* v2.3.3108: the map's bottom */
      let t = 1;
      if (dx > 0) t = Math.min(t, (hi - pbx) / dx); else if (dx < 0) t = Math.min(t, (lo - pbx) / dx);
      if (dy > 0) t = Math.min(t, (hiY - pby) / dy); else if (dy < 0) t = Math.min(t, (lo - pby) / dy);
      t = Math.max(0, t);
      questEdge = t < 1;
      /* v2.3.2992: the gold road, you to the star (in the pan's own px, as
         everything here is), cased dark so it reads on any ground */
      const L = Math.hypot(dx, dy) * t;
      if (L > ROAD_MIN) {
        const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
        const x0 = P.x * SCALE + ux * ROAD_FROM, y0 = P.y * SCALE + uy * ROAD_FROM;
        const x1 = P.x * SCALE + dx * t, y1 = P.y * SCALE + dy * t;
        /* v2.3.7198: quantize to 0.25 px so sub-pixel drift does not rebuild Pixi Graphics */
        roadSig = Math.round(x0 * 4) + ',' + Math.round(y0 * 4) + ',' + Math.round(x1 * 4) + ',' + Math.round(y1 * 4);
        if (roadSig !== this._roadSig) {
          this.road.clear();
          this.road.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: ROAD_CASE, color: C_ROAD_CASE, alpha: 0.55, cap: 'round' });
          this.road.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: ROAD_W, color: C_QUEST_STAR, alpha: 0.95, cap: 'round' });
          const arrow = questArrowPoints(P.x * SCALE, P.y * SCALE, x1, y1);
          if (arrow) this.road.poly(arrow).fill(C_QUEST_STAR).stroke({ width: 1.2, color: C_ROAD_CASE, join: 'round' });
          this._roadSig = roadSig;
        }
        road = { len: Math.round(L - ROAD_FROM), x0: Math.round(x0 + this.pan.x), y0: Math.round(y0 + this.pan.y), x1: Math.round(x1 + this.pan.x), y1: Math.round(y1 + this.pan.y) };
      }
      this._mark((pbx + dx * t - this.pan.x) / SCALE, (pby + dy * t - this.pan.y) / SCALE, 'star', C_QUEST_STAR, QUEST_STAR_PX);
      this._starAt = { x: pbx + dx * t, y: pby + dy * t };   /* v2.3.3872: its place in the box, for the cue below */
    } else this._starAt = null;
    if (!roadSig && this._roadSig) { this.road.clear(); this._roadSig = ''; }   /* v2.3.3339: no road now */
    for (let i = this.used; i < this.pool.length; i++) if (this.pool[i].visible) this.pool[i].visible = false;
    /* v2.3.3023: the way home -- when the town's centre is off the box, its
       badge on the box's inner edge, on the line from you to it (the quest's
       clamp, a badge's width further in), its point aimed at town; aside
       while the quest's star leads to Mayor Bro, who stands there */
    let home = null;
    {
      const T = map.hub.town;
      const pbx = P.x * SCALE + this.pan.x, pby = P.y * SCALE + this.pan.y;
      const dx = (T.x - P.x) * SCALE, dy = (T.y - P.y) * SCALE;
      const lo = QUEST_EDGE + 1, hi = WHEEL_BOX - QUEST_EDGE - 1, hiY = MAP_BOT - (QUEST_EDGE - FRAME) - 1;   /* v2.3.3108 */
      let t = 1;
      if (dx > 0) t = Math.min(t, (hi - pbx) / dx); else if (dx < 0) t = Math.min(t, (lo - pbx) / dx);
      if (dy > 0) t = Math.min(t, (hiY - pby) / dy); else if (dy < 0) t = Math.min(t, (lo - pby) / dy);
      t = Math.max(0, t);
      const mayor = !!(quest && quest.npc === 'Mayor Bro');
      const show = t < 1 && !mayor && Math.hypot(dx, dy) > 1;
      this.home.visible = show;
      if (show) {
        let hx = pbx + dx * t, hy = pby + dy * t;
        /* clear of the "tap me" mark in the bottom-left corner: slid along
           the edge it rides, away from the corner */
        const ex1 = FRAME + 5 + 14 + HOME_R + 2, ey0 = MAP_BOT - 17 - 2 - HOME_R - 2;   /* v2.3.3108: the map's corner */
        if (hx < ex1 && hy > ey0) {
          if (hy >= hiY - 0.5) hx = ex1; else hy = ey0;
        }
        this.home.x = Math.round(hx);
        this.home.y = Math.round(hy);
        this.homePoint.rotation = Math.atan2(T.y * SCALE + this.pan.y - hy, T.x * SCALE + this.pan.x - hx);
      }
      const deg = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
      home = { edge: t < 1, shown: show, x: show ? this.home.x : null, y: show ? this.home.y : null, deg, dist: Math.round(Math.hypot(T.x - P.x, T.y - P.y)), aside: mayor && t < 1 };
    }
    const f = FACING_SECTORS.indexOf(S._renderFacing || 'south');
    this.player.x = P.x * SCALE; this.player.y = P.y * SCALE;
    this.player.rotation = f >= 0 ? f * Math.PI / 4 + Math.PI / 2 : 0;

    /* v2.3.4080: the roads, river and railway of the whole Wheel (and the
       town's buildings and the places), drawn once: once Pixi has made their
       own buffers, the three lists it built them from are let go
       (rendering/gfxLean.js; ~1 MB of the page's heap, the same pixels) */
    leanGraphics(this.lines); leanGraphics(this.buildings); leanGraphics(this.places);
    let plate = null;
    let safety = null;
    try { safety = plateSafety(S); } catch (e) { safety = null; }   /* v2.3.4113 */
    try { plate = this._plate(safety); } catch (e) { plate = null; }

    /* the box's place on the page, for the button that opens the world map */
    try {
      /* v2.3.3470: + the window's width and the dashboard's side, both read
         without a layout.  On a computer the canvas is a column centred in the
         window (TRAPS §232), so a window made wider or narrower moves the box
         with the canvas the same size -- and the world map's button, the No
         man's land card and a land's banner kept the old place (mp-deskplace);
         a sideways phone whose dashboard changes side, the same. */
      const rk = `${cssW}x${cssH}x${this.root.y}x${winVw()}x${document.documentElement.getAttribute('data-dash-side') || ''}`;
      if (rk !== this._rectFor) {
        this._rectFor = rk;
        const c = (canvas || document.querySelector('canvas')).getBoundingClientRect();
        /* v2.3.3986: in CSS px -- the box's own units times K */
        const mk = K === 1 ? EXPAND_MARK : { x: EXPAND_MARK.x * K, y: EXPAND_MARK.y * K, w: EXPAND_MARK.w * K, h: EXPAND_MARK.h * K };
        this._rect = { left: Math.round(c.left + this.root.x), top: Math.round(c.top + this.root.y), w: WHEEL_BOX * K, h: this._height * K, mark: mk, k: K };
        /* v2.3.3108: the plate's own box, where a land's banner docks */
        const pb = this._plateBox;
        this._plateRect = { left: this._rect.left + pb.x * K, top: this._rect.top + pb.y * K, width: pb.w * K, height: pb.h * K };
        if (this._hudWidth) this._rect.place = this._plateRect;
      }
      window.__btWheelMini = this._rect;
      window.__btWheelPlate = this._plateRect;
      /* v2.3.3872: a NEW quest star is shown with a big star shrinking onto it
         (ui/starCue.js: once a target, the DOM's own animation) */
      if (!S._zoneLoading && !S._spawnToWheel) starCue(quest, this._starAt ? { x: this._rect.left + this._starAt.x * K, y: this._rect.top + this._starAt.y * K } : null, this._rect);
      /* QA probe (tools/qa/mp/mp-wheelmap.mjs).  v2.3.3986: every place and
         size in the box in CSS px (the box's own units times K: the same
         numbers on a phone); `k` the box's scale, `scale` CSS px a game px.
         v2.3.7180: build the full probe object only under QA (__btProbe); on
         live frames keep only mapPins (read on minimap tap by WorldMapOverlay). */
      const kp = K === 1 ? (o) => o : (o) => (o && typeof o.x === 'number' ? { ...o, x: o.x * K, y: o.y * K, ...(typeof o.px === 'number' ? { px: o.px * K } : null) } : o);
      const scaledMapPins = mapPins.length === 0 ? mapPins : (K === 1 ? mapPins : mapPins.map((m) => ({ ...kp(m), line: m.line ? { ...m.line, x0: m.line.x0 * K, y0: m.line.y0 * K, x1: m.line.x1 * K, y1: m.line.y1 * K } : null })));
      if (!window.__btProbe) {
        const mm = this._liveMini || (this._liveMini = { mapPins: scaledMapPins });
        mm.mapPins = scaledMapPins;
        window.__btMinimap = mm;
      } else {
        window.__btMinimap = {
          wheel: true, visible: true, zone: S.currentZone, box: WHEEL_BOX * K, window: this.win, k: K,
          rootX: this.root.x, topInset: this.root.y, panX: this.pan.x * K, panY: this.pan.y * K,
          playerBoxX: (P.x * SCALE + this.pan.x) * K, playerBoxY: (P.y * SCALE + this.pan.y) * K,
          facingRot: this.player.rotation, markers: this.used, under: !!this.under,
          /* v2.3.3315: the long Wheel's finer lands round you, where they lie (game px) */
          local: this.local && this.local.visible ? { x: Math.round(this.local.x / SCALE), y: Math.round(this.local.y / SCALE), w: Math.round(this.local.width / SCALE), key: this._localKey } : null,
          routes: map.routes.length, places: map.places.length, words: w ? { ...w } : null,
          nodes: nodeMarks,   /* v2.3.3012: the resources marked */
          frame: FRAME * K, label: false,   /* v2.3.3009: the frame's width; nothing printed under the box */
          /* v2.3.3986: the frame's look, its corners' radius and its two lines' colours */
          frameLook: { radius: R_BOX * K, keyline: C_KEYLINE, band: C_CHAR, gold: C_FRAME },
          /* v2.3.3108: the map's window ends here, and the plate's two lines */
          h: this._height * K, mapBottom: MAP_BOT * K,
          plate: plate ? { ...plate, y: plate.y * K, h: plate.h * K, titlePx: plate.titlePx * K, subPx: plate.subPx * K, rect: this._plateRect || null } : null,
          /* v2.3.3522: + whose road it is and where it leads (game/questWays.js) */
          star: this._starAt ? { x: Math.round(this._starAt.x * K), y: Math.round(this._starAt.y * K) } : null,   /* v2.3.3872: the star in the box (mp-starcue) */
          /* v2.3.3986: the monsters' marks -- dots (one a cell), how many cells
             hold two or more (groups) and three or more (big), the bosses'
             skulls, the live monsters in the box, and the marks' sizes */
          monsters: { ...this._monOut, px: MON_PX * K, bigPx: MON_BIG_PX * K, bossPx: BOSS_PX * K, grid: MON_GRID * K, glyph: 'mdot', bossGlyph: 'bossSkull' },
          quest: quest ? { x: Math.round(quest.x), y: Math.round(quest.y), npc: quest.npc || null, zoneId: quest.zoneId || null, edge: questEdge,
            road: road && K !== 1 ? { len: road.len * K, x0: road.x0 * K, y0: road.y0 * K, x1: road.x1 * K, y1: road.y1 * K } : road,
            qid: quest.qid || null, way: quest.way || null, door: quest.door || null } : null,
          /* v2.3.3023: the way home: whether town is off the box, whether its
             badge shows (and where, in the box), town's bearing from you
             (degrees, 0 east, 90 south) and how far, game px */
          home: home && K !== 1 ? { ...home, x: home.x == null ? null : home.x * K, y: home.y == null ? null : home.y * K } : home,
          /* v2.3.3065: the north bead, in the box (its middle and radius) */
          north: { x: this.north.x * K, y: this.north.y * K, r: NORTH_R * K, up: (this._hudWidth ? 0 : NORTH_UP) * K, text: 'N', visible: !!this.north.visible },
          /* v2.3.3146: the town's buildings drawn (game px boxes, their size in
             the box, their doors), and whether the town's square still shows */
          buildings: this._bld.map((b) => (K === 1 ? { ...b } : { ...b, w: b.w * K, h: b.h * K, iconX: b.iconX * K, iconY: b.iconY * K })), townMark: !!this.townMark.visible,
          /* v2.3.3678: how many footprints are drawn (a placeholder for a
             picture not loaded; 0 once every picture is up) */
          footprints: this._footprints || 0,
          /* v2.3.3522: the buildings' pictures on the box (how many, and their
             size, CSS px) */
          buildingIcons: { n: this.townIcons.children.length, px: BLD_ICON_PX * K },
          scale: SCALE * K,
          /* v2.3.3277: your party's marks (in the box, and whether on its edge) */
          party: K === 1 ? partyMarks : partyMarks.map(kp),
          /* v2.3.3525: the quest pins drawn (who, which, where in the box, and
             whether in the owner's picture) */
          questPins: K === 1 ? questPins : questPins.map(kp),
          /* v2.3.3766; v2.3.4045: both pins, board rows (id) or places (id null),
             each with its line, in CSS px like every place here (v2.3.3986) */
          mapPins: scaledMapPins,
          pinLineDraws: this._pinDraws || 0,   /* v2.3.4045: how often the pins' lines were redrawn (mp-mappin: not while you stand) */
        };
      }
    } catch (e) { /* never breaks the frame */ }
  }

  destroy() {
    releaseLandIcons(this._iconHold);
    releaseBuildingIcons(this._bldIconHold);   /* v2.3.3522 */
    try { if (window.__btWheelPlate) window.__btWheelPlate = null; } catch (e) { /* no page */ }
    this._dropUnder();
    this._dropLocal();
    try { this.root.destroy({ children: true }); } catch (e) { /* gone */ }
    this.pool = [];
  }
}
