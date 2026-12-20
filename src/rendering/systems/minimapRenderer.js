/**
 * ═══ MINIMAP (v2.3.1781) ═══
 *
 * Owner: "I think it'd be good to add a little minimap in the upper right
 * corner.  But I don't know the best way to do that."
 *
 * WHY THIS DRAWS THE MAP ART AND NOT A TILE GRID
 * ----------------------------------------------
 * There was already a minimap — the dashboard's Map panel
 * (src/ui/mobile/dash/MapPanel.jsx) — and it had been drawing a place that
 * does not exist.  It paints from `S.map`, which is `generateZoneMap()`:
 * procedural cross-paths, a ring road, and the TOWN_BUILDINGS rectangles.
 * v2.3.1681 already established that those rectangles are collision boxes
 * inherited from the old 40x30 tile village and line up with nothing in the
 * painted town; since the town became a 96x30 clifftop plateau they line up
 * with even less.  A minimap whose walls are imaginary is worse than none:
 * the player trusts it and walks into a cliff.
 *
 * So this one uses the ONE source that cannot drift — the same painted
 * texture the world itself is drawn from (`IMAGE_ZONE_MAPS[zone]`, already
 * resident in the Assets cache for the zone you are standing in).  It costs
 * no new bytes of memory, needs no build step, and is exactly what the
 * player sees, because it IS what the player sees.  That mattered enough to
 * pick it over the two alternatives:
 *   - re-deriving a tile grid: another representation to keep in sync, i.e.
 *     the MapPanel bug again with extra steps;
 *   - baking per-zone thumbnail assets offline: correct, but new files to
 *     regenerate whenever art changes, and new bytes on a device where RAM
 *     is already the reason zone art loads per-zone (v2.3.1405).
 *
 * WHY A WINDOW AND NOT THE WHOLE ZONE
 * -----------------------------------
 * Owner chose "window around you".  It is also the only choice that works
 * for every zone: town is 3072x960 world px (3.2:1), so fitting the whole
 * zone into a square box would draw it as a ~104x33 sliver floating in dead
 * space, while the square 1536x1536 combat zones would fill it.  A fixed
 * WINDOW_WORLD slice looks identical in every zone and keeps a consistent
 * sense of scale between them.
 *
 * WHY THE PLAYER DOT IS NOT NAILED TO THE CENTRE
 * ----------------------------------------------
 * The map pans under a fixed box and is CLAMPED at the zone edges, exactly
 * like the world camera (v2.3.819).  Near a border the map stops and the
 * player dot walks toward the edge of the box instead.  Locking the dot to
 * the centre would mean drawing void outside the map — the same defect the
 * world camera's clamp exists to prevent, reproduced in miniature.
 *
 * PRELOADING: this system loads NOTHING.  The map texture is whatever the
 * zone gate already put in the cache, and the marker dot is one texture
 * generated once at construction.  If the texture is not resident yet (the
 * per-zone loading overlay is still up) the frame is skipped and retried —
 * a cache LOOKUP, never an Assets.load.  Do not add a lazy load here.
 */
import { Container, Graphics, Sprite, Text, Texture, Assets } from 'pixi.js';
import { IMAGE_ZONE_MAPS } from '../tiledMaps.js';
import { propsForZone } from '@/data/worldProps.js';
import { ZONES } from '@/data/zones.js';
import { TILE } from '@/data/constants.js';
import { questRouteExits, questRoutePoint } from '@/game/questRoute.js'; /* v2.3.1817: which portal the active quest wants; v2.3.2128: plural; v2.3.2992: the road's end */
import { questArrowPoints } from '@/game/mapFrame.js';
import { isWheelTrialZone } from '@/game/worldTrial.js';
import { hudMinimized } from '@/ui/wheelMiniSize.js';
import { WheelMinimap } from './wheelMinimap.js';   /* v2.3.2966: the Wheel's own, bigger box */
import { PARTY_MARK, partyIdsOf } from '@/game/partyMarks.js';   /* v2.3.3277: your party, in its blue */
import { teachRoute4 } from '@/game/teachRoute.js';
import { trackedQuestId } from '@/game/trackedQuest.js';

/* Box size in CSS px.
   v2.3.1781: 104, ~27% of a 390px phone's width.
   ═══ v2.3.2247: 104 -> 52 ═══
   Owner: "shrink the minimap size by 50% but increase the size of the icons
   on it."  Halving the box halves SCALE with it, so the same slice of world
   (WINDOW_WORLD, unchanged) is drawn at half the size -- and because every
   marker below is sized in CSS px and deliberately does NOT scale with SCALE,
   the icons get twice as big RELATIVE to the map for free.  The bumps below
   are on top of that, which is why they are modest: 12->14 and 14->17 lands
   the glyphs at ~2.3x their old share of the box.  Much past that and the
   markers stop being marks ON a map and become the map. */
export const MINIMAP_PX = 52;
/* How much world the box spans, in world px.  960 = 30 tiles ~= 1.6x the
   player's own viewport width (585 at WORLD_ZOOM 1.5) — enough context to
   plan a route without a monster dot going sub-pixel.

   960 is not an arbitrary round number: it is exactly the town plateau's
   DEPTH (30 tiles).  Anything larger and the box is taller than the town,
   so the pan below falls into its centre-a-small-zone branch and draws
   empty tray above and below the map — the same defect that capped
   WORLD_ZOOM at 1.5 in v2.3.1780, reproduced in the corner of the screen.
   Tying the two together is deliberate: if the town ever gets deeper, both
   numbers can move, and this comment is the second place to check. */
export const WINDOW_WORLD = 960;
/* v2.3.2247: MARGIN removed — it was the corner gap the owner asked to close. */

/* Icon footprint in CSS px.  11 is the smallest a distinct SHAPE survives at
   on a phone — below that everything becomes the same grey lozenge and only
   colour carries meaning, which is what the first cut of this shipped. */
/* ═══ v2.3.1819: BIGGER ═══
   Owner: "Icons on the minimap need the be a bit larger."
   9 -> 12 and 11 -> 14, a third up on each.  The glyphs were redrawn in
   v2.3.1810 to carry real detail — a skull has sockets, the portal an arch
   and a step — and at 9px that detail was below the point where any of it
   reads, so the redraw was largely invisible on a phone.  The ratio between
   the two sizes is kept (the things you steer by stay the larger pair), and
   mp-minishot's pairwise distinctness check is what proves the bigger
   glyphs still tell each other apart rather than merging into blobs. */
/* v2.3.2247: 12 -> 14 and 14 -> 17, owner's "increase the size of the icons".
   The ratio between the pair is kept, as v2.3.1819 kept it: the things you
   steer by stay the larger of the two. */
const ICON_PX = 14;
const BIG_ICON_PX = 17;   /* buildings and quest markers: the things you steer by */
const SCALE = MINIMAP_PX / WINDOW_WORLD;

/* Marker radius in CSS px, and colours.  Lantern Slate (docs/LANTERN-SLATE-SPEC.md):
   brass is the one accent, hp-red for hostiles, xp-green for other bros. */
const DOT_R = 4;   /* v2.3.2247: 3 -> 4, same reason as the icons above */
const C_FRAME_BG   = 0x111e23;   /* COL.well  — recessed tray, and the void outside the zone */
/* v2.3.1792: the flat ground.  A step up from the tray so the zone's EDGE
   still reads, and dark/desaturated so every marker colour — brass, red,
   green, blue, white — sits clear of it. */
const C_LAND       = 0x22333a;
const C_BORDER     = 0xd8aa58;   /* COL.accent — lantern brass */
const C_PLAYER     = 0xf4f0e7;   /* COL.text */
const C_MONSTER    = 0xe35d5b;   /* COL.hp */
const C_OTHER      = 0x58b97b;   /* COL.xp */
const C_NPC        = 0x4f8fde;   /* COL.mp */
const C_NODE       = 0x8d9b98;   /* COL.muted — quiet, they are scenery until you want one */
const C_EXIT       = 0xeac675;   /* COL.focus — brighter brass, the thing you look for */
const C_BUILDING   = 0xf4f0e7;   /* COL.text — landmarks read as chrome, not as a faction */
const C_QUEST      = 0xd8aa58;   /* COL.accent — gold '!', same as the in-world badge */
/* ═══ v2.3.1908: THE ROUTE STAR GETS ITS OWN GOLD, AND ITS OWN SIZE ═══
   Owner: "Make the mini map star for quest more yellow and slightly larger."

   NOT by moving C_QUEST. That value is shared with the NPC quest pins, and
   its comment says why: it is the same gold as the '!' badge over the giver's
   head, so the map and the world agree about what a quest marker looks like.
   Recolouring it to brighten the star would silently repaint Mayor Bro's
   badge too and break that agreement.

   The star is answering a different question from the pins — "this is the way
   to go" rather than "this person has something" — so it can afford to be the
   loudest thing on the map. Brighter and yellower than the brass (more green,
   less red), and 14 -> 18px, which reads as bigger beside the portals it sits
   among without crowding them. */
const C_QUEST_STAR = 0xf5ce3c;
const STAR_ICON_PX = 18;
const C_QUEST_DONE = 0x58b97b;   /* COL.xp — green, same as the in-world badge (v2.3.3047: a check) */
/* v2.3.3047: the in-world waiting badge's colour.  v2.3.3336: YELLOW, as that
   badge is now (owner: "be yellow instead of green.  Green implies something
   is done" -- the old grey #8b9695 read as green on a phone): the '?' glyph
   says waiting, and green stays the ready check's */
/* v2.3.3481: GREY again, following the in-world badge -- the owner's icon pick
   4 made it their pin, baked grey (a waiting quest wears a grey "?" so it never
   looks ready).  A neutral grey (the grey pin's own lightness), not
   v2.3.3047's teal #8b9695, which read as green */
const C_QUEST_WAIT = 0xb0b0b0;
/* v2.3.2992: the gold road to the quest's spot -- width and dark casing, CSS
   px; it starts clear of your chevron, is not drawn when the spot is this
   close, and stops this far in from the box's edge when the spot is off it */
const ROAD_W = 1.75, ROAD_CASE = 3.5, ROAD_FROM = 6, ROAD_MIN = 8, ROAD_EDGE = 4, C_ROAD_CASE = 0x0b161b;

/* v2.3.1783: which glyph a building gets, keyed off the ACTION its door
   opens (worldProps.js) rather than off its id.  Keying on the action means
   the icon and the panel come from one field: rename a building and the map
   still promises exactly the trade you get when you walk in. */
/* v2.3.2061 dev probe store, house style: prop id -> the glyph it drew. */
const _propMarks = [];
if (typeof window !== 'undefined') window.__btMinimapMarks = () => _propMarks.slice();

/* ═══ v2.3.2072: EVERY MARK, NOT JUST THE PROPS ═══
   Owner: "I think there's two blacksmith indicators on map" — and there were,
   because the forge BUILDING and the blacksmith MAN were both drawing the
   hammer. _propMarks could never have caught that: it only records props, so
   it saw one hammer and was satisfied. A duplicate is a property of the whole
   set of marks, so the probe has to hold the whole set — glyph, colour and
   where it landed, for props, townsfolk, portals and all. */
const _allMarks = [];
if (typeof window !== 'undefined') window.__btMinimapAll = () => _allMarks.slice();

const BUILDING_ICON = {
  forge: 'forge',
  bank: 'bank',
  enchant: 'enchant',
  auctionhouse: 'shop',   /* v2.3.2624: the action renamed; the GLYPH asset
                             keeps its own name, which is a separate namespace */
};

/* ═══ v2.3.2072: A TOWNSPERSON IS A PERSON ON THE MAP ═══
   Owner: "I think there's two blacksmith indicators on map." There were.

   This map used to give townsfolk who do a job their trade's glyph — the same
   one their building carries — on the reasoning that "the anvil on the map is
   the blacksmith whether you find the forge or the man." That held while the
   man and his building were on opposite sides of town: he stood at (1400,640)
   and his forge at (350,850), so the two hammers were two different places.

   It stopped holding when the owner's blueprint moved him to his own door
   (v2.3.2065) and the forge grew to 2.5x (v2.3.2069). The forge's marker and
   the blacksmith now sit 327 world px apart — about 39 px on the minimap —
   so the map draws two hammers a thumb's width apart and neither one means
   anything the other does not. The auction house is worse: 194 world px, ~23
   minimap px, two shop glyphs nearly on top of each other.

   AND IT POINTED AT THE WRONG MAN. Shopkeeper Bro is the one who actually
   sells you things — his drawer IS the shop — and he had no entry here, so he
   drew as a plain person. Storekeeper Bro sells nothing (his own record says
   "townsfolk until the owner says otherwise") and he was the one wearing the
   shop glyph. A player following the map to buy something walked to the man
   with no stock.

   So the rule is now the one the rest of this file already states twice (the
   v2.3.1810 icon pass, and v2.3.1819's star): one glyph, one meaning. A
   BUILDING carries its trade — that is the thing you walk to and the panel it
   opens. A PERSON carries the person glyph. The blacksmith reads as a man
   standing by a forge, which is what he is.

   Left as an empty map rather than deleted so re-enabling one is a single
   line if a townsperson ever ends up somewhere their trade is not. */
/* ═══ v2.3.1819: THE STAR MEANS QUEST, AND NOTHING ELSE ═══
   Owner: "the start icon should be yellow for quests (if that's what it's
   for)" — and the parenthesis is the real finding.  It was for two things.

   The star was minted once and drawn TWICE in different colours: blue
   (C_NPC) under Mayor Bro because he is an NPC, and gold (C_QUEST) on the
   portal your active quest wants (v2.3.1817).  One glyph, two meanings,
   and the only thing separating them was a colour the player was never told
   about — which is exactly the collision the v2.3.1810 icon pass and
   mp-minishot exist to prevent, reintroduced by hand.

   Mayor Bro takes the plain `npc` mark instead.  He loses nothing: he
   already carries the '!' / '?' quest pin above his head (drawn after the
   NPC loop precisely so nothing can cover it), which says far more than a
   star did — it says whether he has work for you or is waiting to be paid.
   The star is now unambiguous and always gold. */
const NPC_ICON = {};

/* Same order as entityRenderer's SECTORS — S._renderFacing is published from
   there, so this must match it or the chevron points somewhere else. */
const FACING_SECTORS = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];

/* Tile ids that generateZoneMap() stamps for real portals.  These ARE
   trustworthy even though the rest of that grid is not: v2.3.388 and the
   worldview branch stamp them from TOWN_EXITS / WORLDVIEW_EXITS, the same
   coordinates the world's portal-glow pass reads.  Everything else in
   `S.map` (paths, buildings, flowers) is ignored here on purpose. */
/* ═══ v2.3.2135: THE DOOR TO THE SECOND DEPTH IS NOT DRAWN ANY MORE ═══
   Owner, on the demo: "Second depth zone used to exist and minimap icon
   still exists for it but doesn't exist anymore in game."  A reviewer wrote
   it up as "Door didnt exist" in Verdant Wilds.

   Both were right, and it was in every combat zone, not just that one.
   generateZoneMap stamps a 2x2 block of TILE 10 -- the depth-tier dungeon
   entrance -- at (16,2)-(17,2) in verdant, frost, sky, mist, ember and
   thunder alike.  Walking into it does nothing: the transition has been
   hard-off since v2.3.54, where zoneTransitions.js still carries the gate
   verbatim as `if (false && tile === 10)` ("the depth-tier dungeons aren't
   ready for play yet").  So the game has been painting a glowing portal in
   the world and an icon on the minimap, for two and a half years, over a
   door that cannot open.

   THE TILE IS DELIBERATELY LEFT IN THE MAP.  zoneTransitions' note says to
   flip that `false` to re-enable, and gameSystems' mayor_3 note repeats it;
   stamping is what makes that a one-line change.  What is removed is only
   the ADVERTISING.  Tiles 8 and 9 are untouched -- they are the town exits
   and the return-to-town portal, which really do go somewhere.

   IF THE DUNGEONS EVER SHIP, three places take a 10 back: this list, the
   twin in the other renderer named below, and the gate in
   zoneTransitions.js.  The twin is tileRenderer.js's exit-tile collector,
   which drives the portal beams and glows in the WORLD -- the same dead
   door, painted bigger.  Written in both files so neither is found alone. */
const EXIT_TILES = new Set([8, 9]);

export class MinimapRenderer {
  constructor(hudLayer, app) {
    this.layer = hudLayer;
    this.app = app;

    this.root = new Container();
    this.root.label = 'minimap';
    this.root.visible = false;
    /* ═══ v2.3.2247: 20% TRANSPARENT ═══
       Owner: "Make it 20% transparent."  Container alpha, NOT a filter: a
       filter over the WebGL canvas is the iOS grain hazard the shield icon was
       just moved off (v2.3.2246 / TRAPS §42), and alpha on the root is one
       multiply the compositor already does.  Set once -- nothing else writes
       root.alpha, so the per-child alphas (the 0.42 shadow, the 0.75 ring)
       keep their own relationships and simply ride this. */
    this.root.alpha = 0.8;
    hudLayer.addChild(this.root);

    /* Recessed tray behind the map, so a not-yet-resident texture reads as
       an empty well rather than a hole in the UI. */
    /* Dark outer ring UNDER the tray.  The map art is bright sand and pale
       sky in town, and a 1px brass hairline alone disappears against it —
       the box has to read as a separate object sitting on top of the world,
       not as a lighter patch of it. */
    this.shadow = new Graphics();
    this.shadow.roundRect(-2, -2, MINIMAP_PX + 4, MINIMAP_PX + 4, 7).fill({ color: 0x000000, alpha: 0.42 });
    this.root.addChild(this.shadow);

    this.bg = new Graphics();
    /* v2.3.7244: close the same corner on the small indoor map. */
    this.bg.rect(MINIMAP_PX - 6, 0, 6, 6).fill(C_FRAME_BG)
      .roundRect(0, 0, MINIMAP_PX, MINIMAP_PX, 6).fill(C_FRAME_BG);
    this.root.addChild(this.bg);

    /* Everything that pans lives under `pan`, so the map image and every
       marker share ONE transform — a marker can never drift off the terrain
       it is meant to be standing on. */
    this.clip = new Container();
    this.root.addChild(this.clip);
    this.pan = new Container();
    this.clip.addChild(this.pan);

    /* ═══ v2.3.1792: the ground is a FLAT COLOUR, not the painted map ═══
       Owner: "Can the minimap of the map be stripped to only use a plain color
       so it's simpler as an easier contrast against the map".

       v2.3.1781 drew the zone's own painted image here, and the argument for
       it was that it cannot drift from the art because it IS the art.  That
       argument was about accuracy, and accuracy turned out to be the wrong
       thing to optimise at this size: town's cobble is bright warm sand, and
       against it a 3px brass portal or a gold quest pin is nearly invisible.
       A marker layer is only worth the pixels if you can read it at a glance.

       So the ground is one flat slab now, sized and panned exactly as the
       image was — the zone's extent, its edges, and the camera-style clamp all
       behave identically, so what you lose is texture and nothing else.  It
       also means the box no longer waits on art: a flat rect is always ready.

       (The dashboard's Map panel still draws the real image.  It is a much
       bigger box, opened deliberately, where terrain reads fine and is the
       whole point of looking.) */
    this.land = new Graphics();
    this.pan.addChild(this.land);
    this._landW = -1; this._landH = -1;
    /* v2.3.2992: the gold road, over the ground and under every mark */
    this.road = new Graphics();
    this.pan.addChild(this.road);
    this.markers = new Container();
    this.pan.addChild(this.markers);
    /* v2.3.3277: your party's marks' rims, over theirs (the Wheel's box's own
       ring, so a party member never reads as one of town's blue townsfolk) */
    this.partyRims = new Graphics();
    this.pan.addChild(this.partyRims);

    this.maskG = new Graphics();
    this.maskG.roundRect(0, 0, MINIMAP_PX, MINIMAP_PX, 6).fill(0xffffff);
    this.root.addChild(this.maskG);
    this.clip.mask = this.maskG;

    /* Brass hairline on top of the clipped content. */
    this.border = new Graphics();
    this.border.roundRect(0.5, 0.5, MINIMAP_PX - 1, MINIMAP_PX - 1, 6)
      .stroke({ width: 1, color: C_BORDER, alpha: 0.75 });
    this.root.addChild(this.border);

    this._dotTex = this._makeDotTexture();
    this._buildIcons();
    /* v2.3.2966: in the Wheel the box is the Wheel's own (wheelMinimap.js):
       bigger, the land and its roads, and where you are in words -- the
       owner's "larger and the most informative and intuitive it can be" */
    this.wheel = new WheelMinimap(hudLayer, this._icons, this._dotTex);
    this._pool = [];
    this._used = 0;
    this._topInset = 0;
    this._insetFor = null;   /* the cssH the inset was measured at */

    /* Player marker sits above every other marker.  v2.3.1783: a CHEVRON, not
       a dot — rotated to your facing, so the box answers "which way am I
       pointed" as well as "where am I".  Those are the two questions a
       minimap is opened for and a dot only answers one. */
    this._player = new Sprite(this._icons.self || this._dotTex);
    this._player.anchor.set(0.5);
    this._player.width = 13;
    this._player.height = 13;
    this._player.tint = C_PLAYER;
    this.pan.addChild(this._player);

    this._zoneId = null;
    this._exitCache = [];      /* world-space {x,y} per portal, per zone */
    this._exitMapRef = null;   /* identity of the S.map the cache was built from */
  }

  /** One 8px white circle, tinted per marker.  Generated once — a Graphics
   *  per marker would rebuild geometry every frame for every monster. */
  _makeDotTexture() {
    const g = new Graphics();
    g.circle(8, 8, 7).fill(0xffffff);
    try {
      return this.app.renderer.generateTexture({ target: g, resolution: 2 });
    } catch (e) {
      return Texture.WHITE;   /* square dots beat no minimap */
    } finally {
      /* v2.3.4080: photographed, so let go (_mintIcon's note) */
      try { g.destroy(); } catch (e) { /* gone */ }
    }
  }

  /* ═══ v2.3.1783: ICONS, NOT COLOURED DOTS ═══
     Owner: "there needs to be better symbols on the minimap.  Stuff for
     portal, quest marker, icon representing what the building or NPC does
     (blacksmith, auction house, etc).  Monsters should also have an icon
     that makes sense."

     The first cut drew every marker as the same circle in a different colour.
     That is a legend you have to memorise, and on a bright sand map at 3px
     several of those colours are the same colour.  Shape is what reads at
     this size, so each thing gets its own silhouette and colour becomes
     reinforcement rather than the only signal.

     DRAWN, NOT SAMPLED FROM THE UI ICON SET.  The /icons/ui art is 30px+ webp
     with interior detail; scaled to 11px it turns to mush, and it would be
     new bytes to load for a HUD element that must never load anything (see
     the header).  These are minted once at construction into small textures
     off one Graphics, then reused as tinted sprites — so the per-frame cost
     is identical to the coloured dots they replace.

     Each glyph is authored in a 32x32 box and drawn at 2x resolution, so it
     stays crisp when a phone's DPR scales it back up. */
  _mintIcon(key, draw) {
    const g = new Graphics();
    draw(g);
    /* Every glyph is filled WHITE and outlined BLACK, and the two behave
       differently under tint: tinting multiplies RGB, so the white fill takes
       the marker's colour while the black outline stays black whatever colour
       it is tinted.  One texture per glyph therefore carries both its shape
       and a keyline that survives on pale sand and dark cliff alike — which
       is what the first cut lacked, and why a white building marker vanished
       over the cobbles. */
    let tex;
    try {
      tex = this.app.renderer.generateTexture({ target: g, resolution: 2 });
    } catch (e) {
      tex = this._dotTex;
    }
    /* v2.3.4080: the glyph is photographed into its texture at once, and
       nothing draws or reads the Graphics again -- yet it was never
       destroyed: each of the ~18 glyphs (and the dot) kept its shapes and
       the triangles Pixi built them into, ~0.3 MB of the page's heap for the
       session (docs/specs/heap-trim-2026-11-03.md).  _mintPin already let
       its own go. */
    try { g.destroy(); } catch (e) { /* gone */ }
    this._icons[key] = tex;
    return tex;
  }

  /** A quest pin: a filled disc carrying a dark '!' or '?'.
   *
   *  Both parts exploit the same tint rule as the glyphs — the disc is white
   *  so it takes the marker colour, the character and the keyline are
   *  near-black so they stay legible on top of it whatever that colour is.
   *  Bare tinted text was the first attempt and a gold '!' on gold sand is
   *  not a marker.  This is also the in-world badge's own construction
   *  (_drawQuestBadge: dark ring, white ring, state-coloured fill). */
  _mintPin(key, ch) {
    let tex;
    try {
      const c = new Container();
      const g = new Graphics();
      g.circle(16, 16, 13).fill(0xffffff).stroke({ width: 3, color: 0x0b161b, alpha: 1 });
      c.addChild(g);
      if (ch === 'check') {
        /* v2.3.3047: the ready pin is the in-world badge's drawn CHECK, not a
           glyph (no font has to carry it, and no emoji can sneak in) */
        g.moveTo(9.5, 16.5).lineTo(14, 21).lineTo(23, 11).stroke({ width: 4, color: 0x0b161b, cap: 'round', join: 'round' });
      } else {
        const t = new Text({
          text: ch,
          style: { fontFamily: 'Source Sans 3, sans-serif', fontSize: 21, fontWeight: '900', fill: '#0b161b' },
        });
        t.anchor.set(0.5);
        t.x = 16; t.y = 15;
        c.addChild(t);
      }
      tex = this.app.renderer.generateTexture({ target: c, resolution: 2 });
      c.destroy({ children: true });
    } catch (e) {
      tex = this._dotTex;
    }
    this._icons[key] = tex;
    return tex;
  }

  /** QA: dump every minted glyph as a PNG data URL, blown up so a person can
   *  actually judge the SHAPE.  This file already notes that "a screenshot
   *  cannot tell an anvil from a coin at 13px" — which is true of the map and
   *  was equally true of the glyphs themselves, so there was no way to review
   *  the drawings short of shipping them and asking the owner.  Costs nothing
   *  until called; the icons are already minted textures. */
  _dumpIcons() {
    const out = {};
    const keys = Object.keys(this._icons);
    return Promise.all(keys.map((k) => {
      const sp = new Sprite(this._icons[k]);
      sp.width = 96; sp.height = 96;
      return this.app.renderer.extract.base64({ target: sp })
        .then((b64) => { out[k] = b64; sp.destroy(); })
        .catch(() => { out[k] = null; });
    })).then(() => out);
  }

  _buildIcons() {
    this._icons = Object.create(null);
    const C = 16;   /* centre of the 32x32 authoring box */

    /* Every glyph below fills white and strokes near-black; see _mintIcon. */
    const KL = { width: 3, color: 0x0b161b, alpha: 1, join: 'round' };

    /* ═══ v2.3.1810: A SKULL ═══
       Owner: "Monsters should be skulls or something indicating danger."
       The triangle was picked for silhouette alone and it says nothing — it
       reads as a marker, not as a threat.  A skull is the one shape that
       means danger without a legend.
       The sockets and nose are filled near-black rather than left as holes,
       and that is the tint rule doing work: markers are tinted, tinting
       multiplies, so white takes the colour and near-black stays near-black
       whatever the tint is.  Cut as transparent holes they would show the map
       through the face and dissolve at 11px. */
    this._mintIcon('monster', (g) => {
      g.circle(C, 13, 10).fill(0xffffff).stroke(KL);          /* cranium */
      g.roundRect(11, 20, 10, 8, 2.5).fill(0xffffff).stroke(KL); /* jaw */
      g.circle(12, 13, 3.4).fill(0x0b161b);                   /* sockets */
      g.circle(20, 13, 3.4).fill(0x0b161b);
      g.poly([C, 16, 18.4, 20, 13.6, 20]).fill(0x0b161b);     /* nose */
      g.rect(13.5, 22.5, 1.6, 5).fill(0x0b161b);              /* teeth */
      g.rect(17, 22.5, 1.6, 5).fill(0x0b161b);
    });
    /* ═══ v2.3.3986: THE WHEEL'S MONSTERS, A SMALL DOT; ITS BOSSES, A HORNED SKULL ═══
       The owner, on the Wheel's minimap: "smaller enemy markers, potentially
       grouped at low zoom, to eliminate the current clusters of oversized red
       skulls", and its danger marks "visually distinct from the skull used
       for outlaw status" (No man's land's skull, NmlBadge.jsx).  The Wheel's
       box (wheelMinimap.js) draws a monster as this dot, a group of them as
       one, ~5 px with a dark edge; a boss as the horned skull below -- horns
       the outlaws' plain skull never has.  The skull above stays the
       dungeons' and the farm's box's. */
    this._mintIcon('mdot', (g) => {
      g.circle(C, C, 10).fill(0xffffff).stroke({ width: 5, color: 0x0b161b, alpha: 1 });   /* the edge a fifth of it: ~1 px at 5 */
    });
    this._mintIcon('bossSkull', (g) => {
      g.poly([9, 12, 3, 2, 14, 8]).fill(0xffffff).stroke(KL);     /* horns */
      g.poly([23, 12, 29, 2, 18, 8]).fill(0xffffff).stroke(KL);
      g.circle(C, 15, 9).fill(0xffffff).stroke(KL);               /* cranium */
      g.roundRect(11.5, 21, 9, 7, 2).fill(0xffffff).stroke(KL);   /* jaw */
      g.circle(12.6, 15, 3).fill(0x0b161b);                       /* sockets */
      g.circle(19.4, 15, 3).fill(0x0b161b);
      g.poly([C, 17.5, 17.8, 20.5, 14.2, 20.5]).fill(0x0b161b);   /* nose */
    });
    /* ═══ v2.3.1810: ANOTHER BRO IS AN ARROW IN A RING ═══
       It was head-and-shoulders, which is the SAME silhouette as the plain
       townsfolk glyph a few lines down — 20px wide against 18, identical at
       the size this actually renders.  Two different things must not share a
       shape (the rule this file already states for the coin and the portal).
       An arrow inside a ring says "a player" by relating to your own chevron,
       which is the true fact about them: the ring distinguishes, the arrow
       classifies. */
    this._mintIcon('player', (g) => {
      /* A rounded SQUARE, not a disc.  The disc version collided with the two
         quest pins — all three were "filled round thing with a dark mark in
         it", and mp-minishot measured them 0.16 apart against a 0.18 bar.
         That is the test earning its keep: the collision was introduced by
         the very change that fixed the previous one. */
      g.roundRect(3.5, 3.5, 25, 25, 7).fill(0xffffff).stroke(KL);
      g.poly([C, 7.5, 23, 23.5, C, 19.5, 9, 23.5]).fill(0x0b161b);
    });
    /* You: a chevron, rotated to the way you are facing. */
    this._mintIcon('self', (g) => {
      g.poly([C, 3, 28, 29, C, 22, 4, 29]).fill(0xffffff).stroke(KL);
    });
    /* ═══ v2.3.1810: A DOOR YOU CAN SEE THROUGH ═══
       Owner: "Entrances and exits should be a door or portal or something."
       It WAS an arch, drawn as a single outline whose opening was cut out of
       the polygon — so the map showed through the doorway and at 11px the
       thin frame broke up into three unrelated strokes.
       Drawn as two shapes instead: a solid white frame with a near-black
       opening on top of it.  The opening now reads as a dark doorway at any
       size (near-black survives the tint), and the frame stays one continuous
       silhouette.  The step at the foot is what stops it reading as a
       keyhole. */
    this._mintIcon('portal', (g) => {
      /* ROUND-TOPPED, and that is the whole point: the first cut peaked the
         top and became the house glyph three rows down, which is the same
         two-things-one-silhouette mistake this file keeps having to correct.
         An arch is the shape a doorway has and a roof does not. */
      g.moveTo(5, 29).lineTo(5, 14).arc(C, 14, 11, Math.PI, 0).lineTo(27, 29).closePath()
        .fill(0xffffff).stroke(KL);
      g.moveTo(11, 29).lineTo(11, 15).arc(C, 15, 5, Math.PI, 0).lineTo(21, 29).closePath()
        .fill(0x0b161b);
      g.rect(2, 27, 28, 3.5).fill(0xffffff).stroke(KL);
    });
    /* v2.3.1810: a HAMMER, not an anvil.  The anvil needed four separate
       pieces to read (this comment used to admit the first cut "came out a
       goblet"), and four pieces at 11px is mush.  A hammer is two rectangles
       and everyone knows what it means. */
    this._mintIcon('forge', (g) => {
      g.roundRect(5, 6, 22, 9, 2).fill(0xffffff).stroke(KL);   /* head */
      g.roundRect(13.5, 14, 5, 15, 2).fill(0xffffff).stroke(KL); /* haft */
    });
    /* Satchel: the auction house, and the man who runs it.  A coin was the
       obvious choice and it is wrong — at this size a disc with a hole is the
       portal arch again, and two marks that mean different things must not
       share a silhouette. */
    this._mintIcon('shop', (g) => {
      g.poly([9, 11, 23, 11, 27, 29, 5, 29]).fill(0xffffff).stroke(KL);
      g.poly([12, 11, 12, 6, 20, 6, 20, 11]).fill(0xffffff).stroke(KL);
    });
    /* Stacked coins: the bank. */
    this._mintIcon('bank', (g) => {
      g.ellipse(C, 24, 11, 4.5).fill(0xffffff).stroke(KL);
      g.ellipse(C, 17, 11, 4.5).fill(0xffffff).stroke(KL);
      g.ellipse(C, 10, 11, 4.5).fill(0xffffff).stroke(KL);
    });
    /* Gem: the elemental enchanter. */
    this._mintIcon('enchant', (g) => {
      g.poly([C, 3, 29, 13, C, 30, 3, 13]).fill(0xffffff).stroke(KL);
    });
    /* A roof with a chimney: the mayor's house, and any building with no
       trade of its own. */
    this._mintIcon('house', (g) => {
      g.poly([C, 4, 29, 16, 25, 16, 25, 29, 7, 29, 7, 16, 3, 16])
        .fill(0xffffff).stroke(KL);
    });
    /* A plain townsfolk with nothing to sell. */
    this._mintIcon('npc', (g) => {
      g.circle(C, 10, 5.5).fill(0xffffff).stroke(KL);
      g.roundRect(7, 18, 18, 11, 5).fill(0xffffff).stroke(KL);
    });
    /* The mayor.  NOT the house glyph he used to share with his own building:
       two different things a step apart on the map must not draw the same
       mark, or the map says there are two houses. */
    this._mintIcon('star', (g) => {
      g.star(C, C, 5, 13, 6).fill(0xffffff).stroke(KL);
    });
    /* Resource node: a CLUSTER, deliberately the quietest mark.  It was a
       pentagon, which at this size is the house glyph again — see the portal
       note above.  Three lumps piled together is unlike anything else on the
       map and still reads as "stuff on the ground" rather than a landmark. */
    this._mintIcon('node', (g) => {
      g.circle(11, 22, 6.5).fill(0xffffff).stroke(KL);
      g.circle(21, 22, 6.5).fill(0xffffff).stroke(KL);
      g.circle(C, 12, 6.5).fill(0xffffff).stroke(KL);
    });
    /* ═══ v2.3.3012: THE WHEEL'S RESOURCES, ONE SHAPE A KIND ═══
       Owner: "Show nodes on minimap".  The Wheel's minimap (wheelMinimap.js)
       marks each vein, tree and fishing spot near you, so each kind gets its
       own silhouette -- a faceted lump, a pine, a fish -- and its TIER is the
       tint (copper/iron/black steel, pine/softwood/hardwood, minnow/clownfish/
       trout).  White under a near-black keyline, as every glyph here. */
    this._mintIcon('ore', (g) => {
      g.poly([7, 24, 10, 12, 18, 7, 26, 13, 27, 24, 17, 28]).fill(0xffffff).stroke(KL);
      g.poly([14, 15, 18, 12, 21, 16, 17, 19]).fill(0x0b161b);   /* a facet */
    });
    this._mintIcon('tree', (g) => {
      g.poly([C, 3, 25, 15, 20, 15, 27, 24, 5, 24, 12, 15, 7, 15]).fill(0xffffff).stroke(KL);
      g.rect(13.5, 24, 5, 5).fill(0x0b161b);                       /* trunk */
    });
    this._mintIcon('fish', (g) => {
      g.ellipse(14, C, 9.5, 6).fill(0xffffff).stroke(KL);
      g.poly([22, C, 29, 9.5, 29, 22.5]).fill(0xffffff).stroke(KL);   /* tail */
      g.circle(9.5, 14.5, 1.8).fill(0x0b161b);                       /* eye */
    });
    /* The two quest states, matching the in-world badge exactly: '❗' means
       he has work, '❓' means you can hand it in (entityRenderer sets
       npc._questMarker to one of those two glyphs, and this reads it rather
       than re-deriving quest state — one source, so they cannot disagree). */
    this._mintPin('quest', '!');
    /* v2.3.3047: '❔' waiting on you is a grey '?', '❓' ready a green check --
       the in-world badge's three states, one for one */
    this._mintPin('questWait', '?');
    this._mintPin('questDone', 'check');
    /* v2.3.3766: the Town Hall board's red and blue pins (game/mapPins.js) on
       the Wheel's minimap -- a map pin, its round head over its point, white
       under the keyline so the tint makes it red or blue */
    this._mintIcon('mappin', (g) => {
      g.poly([C, 31, 7.5, 16.5, 24.5, 16.5]).fill(0xffffff).stroke(KL);
      g.circle(C, 12, 9.5).fill(0xffffff).stroke(KL);
      g.circle(C, 12, 3.4).fill(0x0b161b);
    });
  }

  /** Place one marker.  `icon` is a key into the minted set (or null for the
   *  plain dot); `px` is its footprint in CSS px; `rot` rotates it (only the
   *  player chevron uses that). */
  _mark(wx, wy, icon, color, px, rot, dyPx) {
    let s = this._pool[this._used];
    if (!s) {
      s = new Sprite(this._dotTex);
      s.anchor.set(0.5);
      this._pool.push(s);
      this.markers.addChild(s);
    }
    const tex = (icon && this._icons[icon]) || this._dotTex;
    if (s.texture !== tex) s.texture = tex;
    /* Markers live under `pan`, which is scaled 1:1 — the world->box
       conversion happens here so a marker keeps a constant SCREEN size
       regardless of how much world the box spans. */
    s.x = wx * SCALE;
    s.y = wy * SCALE + (dyPx || 0);
    /* width/height rather than scale: the minted textures are all authored in
       a 32x32 box but generateTexture trims to the drawn bounds, so their
       pixel sizes differ and a shared scale would render them at different
       apparent sizes. */
    s.width = px;
    s.height = px;
    s.rotation = rot || 0;
    s.tint = color;
    s.alpha = 1;
    s.visible = true;
    /* Recorded where it is DRAWN, so the probe reports the glyph that actually
       reached the box rather than the one the lookup asked for. */
    if (typeof window !== 'undefined') {
      _allMarks.push({ icon: icon || 'dot', color, x: Math.round(s.x), y: Math.round(s.y), px });
    }
    this._used++;
    return s;
  }

  _dot(wx, wy, color, r) {
    const st = this._mark(wx, wy, null, color, (r || DOT_R) * 2, 0);
    return st;
  }

  /** How far down the box has to start to clear the zone-header rail.
   *  Owner: "The minimap is sitting a bit too high (it gets cut off by the
   *  bar at the top with the map name on it)."
   *
   *  MEASURED off the live DOM rather than hard-coded to the rail's 50px,
   *  because that rail is `50px + env(safe-area-inset-top)` — on a notched
   *  iPhone the inset is real and a constant would put the box back under the
   *  bar on exactly the primary platform.  Re-measured only when the canvas
   *  size changes (rotation, resize) or, since v2.3.5401, the rail's own size
   *  does (_watchInset below), so it is not a per-frame layout read.
   *
   *  ═══ v2.3.2247: THE GAP GOES, THE RAIL CLEARANCE STAYS ═══
   *  Owner now: "anchor it to the top right corner ... right now there's some
   *  space between."  Two different numbers were making that space and only
   *  one of them is the gap: the MARGIN padding is dropped on both axes, but
   *  the rail's own height is NOT, because zeroing that is precisely the bug
   *  the owner reported the first time (the box cut off by the zone-name bar).
   *  "Top right corner of the game screen" is read as the top right of the
   *  playable screen — flush against the rail and the right edge, no padding.
   *  With no rail present (it is absent on some layouts) the box goes to 0 and
   *  is genuinely in the corner. */
  _measureTopInset(canvas, cssH) {
    if (this._insetFor === cssH) return this._topInset;
    this._insetFor = cssH;
    let inset = 0;
    try {
      const cv = canvas || document.querySelector('canvas');
      const hdr = document.querySelector('.bt-zone-header, [data-top-edge]');   /* v2.3.6930: with no top bar, the notch's edge (ui/hud/NoTopBar.jsx) */
      this._watchInset(hdr);
      if (cv && hdr) {
        const c = cv.getBoundingClientRect();
        const h = hdr.getBoundingClientRect();
        if (h.height > 0) inset = Math.max(0, Math.round(h.bottom - c.top));
      }
    } catch (e) { /* keep the default */ }
    this._topInset = inset;
    return inset;
  }

  /* ═══ v2.3.5401: AND AGAIN WHEN THE RAIL GROWS, NOT ONLY THE CANVAS ═══
     The inset above was measured once a canvas height, so a rail that grew
     with the canvas the same height -- the status bar's inset arriving after
     the first frame, a rail mounted again -- left the Wheel's box, and the
     World map's button over it (WorldMapOverlay.jsx, placed off the box's
     rect), at the old inset: 53 px down under a 59 px status bar
     (mp-topaudit, SAT=59; card Y, PR 2).  The rail's own size changing, or
     the window's, marks it stale; the next frame measures it once, as a
     rotation does.  Nothing is measured in the observer, nor every frame. */
  _watchInset(hdr) {
    if (typeof window === 'undefined') return;
    const stale = () => { this._insetFor = null; };
    if (!this._insetOnResize) {
      this._insetOnResize = stale;
      try { window.addEventListener('resize', stale); } catch (e) { /* no window */ }
    }
    if (!hdr || hdr === this._insetHdr || typeof ResizeObserver === 'undefined') return;
    try { if (this._insetRO) this._insetRO.disconnect(); } catch (e) { /* gone */ }
    this._insetHdr = hdr;
    try {
      /* its first call (on observe) finds the size just measured: harmless */
      this._insetRO = new ResizeObserver(stale);
      this._insetRO.observe(hdr);
    } catch (e) { this._insetRO = null; }
  }

  /** Portal positions in world px, recomputed only when the zone's map
   *  object identity changes (the same signal pixiRenderer uses for zone
   *  change).  Scanning a 96x48 grid every frame would be 4608 reads for a
   *  handful of dots that never move. */
  _exits(S) {
    const map = S.map;
    if (!map || !map.length) return [];
    if (this._exitMapRef === map) return this._exitCache;
    this._exitMapRef = map;
    const out = [];
    for (let ty = 0; ty < map.length; ty++) {
      const row = map[ty];
      if (!row) continue;
      for (let tx = 0; tx < row.length; tx++) {
        if (!EXIT_TILES.has(row[tx] | 0)) continue;
        const wx = (tx + 0.5) * TILE;
        const wy = (ty + 0.5) * TILE;
        /* The stamps are 2x2 tile blocks, so merge anything within 3 tiles
           of a portal already recorded — otherwise every exit draws as a
           four-dot smudge. */
        let merged = false;
        for (const e of out) {
          if (Math.abs(e.x - wx) <= TILE * 3 && Math.abs(e.y - wy) <= TILE * 3) { merged = true; break; }
        }
        if (!merged) out.push({ x: wx, y: wy });
      }
    }
    this._exitCache = out;
    return out;
  }

  update(S, cssW, cssH, canvas) {
    const P = S && S.player;
    const zoneId = S && S.currentZone;
    const zone = zoneId && ZONES[zoneId];
    /* Hold the box back while the per-zone loading overlay is up — a
       half-swapped zone would draw the new player position on the old map. */
    if (!P || !zone || S._zoneLoading) { this.root.visible = false; this.wheel.hide(); return; }
    /* v2.3.2966: the Wheel has its own box */
    if (isWheelTrialZone(zoneId)) {
      this.root.visible = false;
      this.wheel.update(S, cssW, cssH, canvas, this._measureTopInset(canvas, cssH));
      return;
    }
    this.wheel.hide();
    if (hudMinimized) { this.root.visible = false; return; }

    const zoneW = zone.w * TILE;
    const zoneH = zone.h * TILE;

    /* Redraw the slab only when the zone's extent actually changes — a
       Graphics rebuild every frame would be geometry churn for a rectangle
       that is constant for as long as you are standing in the zone. */
    const landW = zoneW * SCALE, landH = zoneH * SCALE;
    if (landW !== this._landW || landH !== this._landH) {
      this.land.clear();
      this.land.rect(0, 0, landW, landH).fill(C_LAND);
      this._landW = landW; this._landH = landH;
    }

    /* v2.3.1792: NOT used to draw — reported to mp-minimap so it can keep
       asserting that the zone texture is <img>-backed.  That property belongs
       to the dashboard's Map panel, which draws the renderer's own
       HTMLImageElement straight to a 2D canvas and would silently blank if a
       pixi upgrade ever went back to ImageBitmap (v2.3.778).  The minimap is
       the only place with a probe the harness can reach, so the check lives
       on its probe rather than nowhere. */
    const url = IMAGE_ZONE_MAPS[zoneId];
    const tex = url ? Assets.cache.get(url) : null;

    /* Pan so the player sits at the centre of the box, then clamp to the
       zone the way the world camera does — the map stops at its edge and
       the dot walks out to meet it.  A zone smaller than the window centres
       instead, since some empty box is then unavoidable. */
    const spanW = zoneW * SCALE, spanH = zoneH * SCALE;
    const wantX = MINIMAP_PX / 2 - P.x * SCALE;
    const wantY = MINIMAP_PX / 2 - P.y * SCALE;
    this.pan.x = spanW <= MINIMAP_PX ? (MINIMAP_PX - spanW) / 2 : Math.max(MINIMAP_PX - spanW, Math.min(0, wantX));
    this.pan.y = spanH <= MINIMAP_PX ? (MINIMAP_PX - spanH) / 2 : Math.max(MINIMAP_PX - spanH, Math.min(0, wantY));

    /* ═══ v2.3.2247: FLUSH TO THE CORNER ═══
       Owner: "anchor it to the top right corner of the game screen (right now
       there's some space between)."  The MARGIN term is that space; it goes.
       The 2px shadow ring still sits outside the box, so the visible edge
       lands 2px in rather than bleeding off-canvas. */
    this.root.x = Math.round(cssW - MINIMAP_PX);
    this.root.y = this._measureTopInset(canvas, cssH);
    this.root.visible = true;

    /* ── markers ───────────────────────────────────────────────────
       v2.3.1783: every class of thing gets its own SILHOUETTE, not just its
       own colour (see _buildIcons for why).  Drawn quietest-first so what you
       steer by lands on top: nodes < buildings < NPCs < other bros < monsters
       < portals < quest markers < you. */
    this._used = 0;
    _allMarks.length = 0;   /* v2.3.2072: one frame's worth, not a growing log */

    const nodes = S.gatherNodes || [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || n.alive === false) continue;
      this._mark(n.x, n.y, 'node', C_NODE, 7, 0);
    }

    /* Buildings, keyed off the SAME `action` the door panel opens — so the
       icon can never promise a trade the building does not run.  A prop with
       no action (the mayor's house) falls back to the roof glyph. */
    let props = [];
    try { props = propsForZone(zoneId) || []; } catch (e) { props = []; }
    /* v2.3.2061 dev probe, house style (__btWorldProps): which glyph each prop
       got. A wrong icon is invisible to every other check -- the marker is
       drawn, it is the right colour, it is in the right place, and it is a
       picture of the wrong thing. */
    _propMarks.length = 0;
    for (let i = 0; i < props.length; i++) {
      const b = props[i];
      if (!b || !b.sprite) continue;         /* the anvil and stall are scenery */
      /* v2.3.2061: `mapIcon: null` opts a prop OUT. The fallback below reads
         "it blocks, so it is a building", which was true while every blocking
         prop WAS one -- the fountain is the first that is not, and it was
         being marked on the minimap with a little roof. */
      const key = b.mapIcon !== undefined
        ? b.mapIcon
        : (BUILDING_ICON[b.action] || (b.blockW ? 'house' : null));
      if (!key) continue;
      /* Anchored at the bottom-centre in world space, so lift the marker onto
         the middle of the building rather than its doorstep. */
      this._mark(b.x, b.y - (b.worldH || 0) * 0.35, key, C_BUILDING, BIG_ICON_PX, 0);
      _propMarks.push({ id: b.id, key });
    }

    const npcs = S.npcs || [];
    const questPins = [];
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (!n || !n.alive) continue;
      this._mark(n.x, n.y, NPC_ICON[n.id] || 'npc', C_NPC, ICON_PX, 0);
      /* Defer the '!' / '?' so it draws above every other marker — a quest
         pin the monsters can cover is a quest pin you walk past. */
      if (n._questMarker) questPins.push(n);
    }

    const others = S.others;
    /* v2.3.3277: your party is drawn after the monsters, in its blue (below) */
    const party = partyIdsOf(S);
    if (others) {
      for (const id in others) {
        const o = others[id];
        if (!o) continue;
        if (party && party.has(id)) continue;
        if ((o.zone || o.z || 'town') !== zoneId) continue;
        this._mark(o.x, o.y, 'player', C_OTHER, ICON_PX, 0);
      }
    }

    const mons = S.monsters || [];
    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      /* ═══ v2.3.1810: alive === false IS HOW A MONSTER DIES ═══
         Owner: "remove monster icons from minimap when they die."
         This checked m.dead and m.hp and never checked m.alive — and
         m.alive = false is what the kill paths actually set (monsterCombat
         lines 202 / 849 / 1833, and wsClient on a server-side kill).  Neither
         of the other two is guaranteed: `dead` is not set on those paths at
         all, and hp is left wherever the killing blow put it.  So a corpse
         kept its pin until the respawn recycled the slot.
         The NPC loops twenty lines above got this right (`n.alive === false`,
         `!n.alive`); this one was the odd one out.  All three conditions stay,
         because they are cheap and the field that means "gone" has moved
         before. */
      if (!m || m.alive === false || m.dead || (m.hp != null && m.hp <= 0)) continue;
      this._mark(m.x, m.y, 'monster', C_MONSTER, ICON_PX, 0);
    }
    /* ═══ v2.3.3277: YOUR PARTY (src/game/partyMarks.js) ═══
       The Wheel's minimap draws your party in the party's blue, and so does
       this box (a dungeon, the farm): over the monsters, the same size as a
       bro, with the same light rim -- the townsfolk here are a blue of their
       own (C_NPC).  The Wheel's box also rides its edge toward one off it;
       this one is 52 px, too small for marks on its edge, and a member off it
       is off it.  The rims are redrawn only when a mark moved, came or went. */
    let rimSig = '';
    const rims = [];
    if (party && others) {
      for (const id of party) {
        const o = Object.prototype.hasOwnProperty.call(others, id) ? others[id] : null;
        if (!o || o._away || typeof o.x !== 'number') continue;
        if ((o.zone || o.z || 'town') !== zoneId) continue;
        this._mark(o.x, o.y, 'player', PARTY_MARK.COLOR, ICON_PX, 0);
        const rx = o.x * SCALE, ry = o.y * SCALE;
        rims.push(rx, ry);
        rimSig += (rx * 4 | 0) + ',' + (ry * 4 | 0) + ';';
      }
    }
    if (rimSig !== (this._partyRimSig || '')) {
      this.partyRims.clear();
      for (let i = 0; i < rims.length; i += 2) {
        this.partyRims.circle(rims[i], rims[i + 1], ICON_PX / 2 + 0.75).stroke({ width: 1.6, color: PARTY_MARK.RIM, alpha: 0.95 });
        this.partyRims.circle(rims[i], rims[i + 1], ICON_PX / 2 + 1.9).stroke({ width: 1, color: 0x0b161b, alpha: 0.7 });
      }
      this._partyRimSig = rimSig;
    }

    const exits = this._exits(S);
    for (let i = 0; i < exits.length; i++) {
      this._mark(exits[i].x, exits[i].y, 'portal', C_EXIT, BIG_ICON_PX, 0);
    }

    /* ═══ v2.3.1817: A STAR ON THE ONE YOU ACTUALLY WANT ═══
       Owner: "Make star active quest mark marking portals that you're
       supposed to go to on minimap for next steps."

       Every portal above draws identically, so a player carrying "Bring 4
       Snowman Remnants from Frost Ridge" is looking at five interchangeable
       arches.  This marks the next step of the route (questRoute.js) — from
       town that is the World View trail, from the World View it is the spoke
       itself, and standing in the target zone it is deliberately nothing.

       Drawn at the DECLARED exit's own tile rather than snapped to the
       nearest painted portal tile: the declared coordinate is where the
       trigger actually is, so the star marks the spot you must reach rather
       than the art near it.

       Above the plain portals (drawn after) and below the NPC quest pins
       (drawn next), which is the same precedence the pins already have — the
       thing you can act on right now outranks the thing you travel to. */
    /* ═══ v2.3.2128: SOMETIMES EVERY ARCH IS THE RIGHT ONE ═══
       Owner: "on the quest for 2 cooked fish show stars on all the zones on
       minimap — one of the people in demo got confused, there was no stars
       for that quest."

       "Cook 2 fish" names no zone, so the route had nothing to point at and
       drew nothing — and a blank map during an active quest reads as "no
       quest is running", the exact failure the star was added to prevent.
       Fishing holes spawn one per zone, so the truthful mark is all of them:
       questRouteExits returns a list, and this draws however many come back
       (one, normally; four on the World View with a field quest up). */
    const routeList = questRouteExits(zoneId, S.rpg, S);   /* v2.3.1906: S for the spoke return tile */
    for (let i = 0; i < routeList.length; i++) {
      this._mark(routeList[i].x, routeList[i].y, 'star', C_QUEST_STAR, STAR_ICON_PX, 0, -9);
    }
    const routeTo = routeList.length ? routeList[0] : null;

    /* ═══ v2.3.2992: THE GOLD ROAD, ON THE MAP ═══
       Owner: "I think I want to remove the footsteps and just rely on the
       gold road on the minimap of where to go."  The road on the ground is
       put away (questTrailStyle.js GROUND_PATH), so this is the way now: a
       gold line from you to where the quest leads.  It uses the same answer
       the ground road used (questRoutePoint: the portal the star marks, or
       the person to see), drawn under every mark so the star or the pin sits
       on its end.  When the spot is off the box, the road runs to the box's
       edge on the line toward it.  No star waits there: this box's star
       marks portals only (v2.3.1817, mp-minimap), unlike the Wheel's. */
    let questRoad = null;
    let questTo = null;
    try {
      questTo = teachRoute4(this._routeRing || (this._routeRing = []), S, trackedQuestId(), Date.now(), () => questRoutePoint(zoneId, S.rpg || null, S));
    } catch (e) { questTo = null; }
    let roadSig = '';
    if (questTo) {
      const pbx = P.x * SCALE + this.pan.x, pby = P.y * SCALE + this.pan.y;
      const dx = questTo.x * SCALE + this.pan.x - pbx, dy = questTo.y * SCALE + this.pan.y - pby;
      const D = Math.hypot(dx, dy);
      const lo = ROAD_EDGE, hi = MINIMAP_PX - ROAD_EDGE;
      let t = 1;
      if (dx > 0) t = Math.min(t, (hi - pbx) / dx); else if (dx < 0) t = Math.min(t, (lo - pbx) / dx);
      if (dy > 0) t = Math.min(t, (hi - pby) / dy); else if (dy < 0) t = Math.min(t, (lo - pby) / dy);
      t = Math.max(0, t);
      const L = D * t;
      let len = 0;
      if (L > ROAD_MIN) {
        const x0 = P.x * SCALE + (dx / D) * ROAD_FROM, y0 = P.y * SCALE + (dy / D) * ROAD_FROM;
        const x1 = P.x * SCALE + dx * t, y1 = P.y * SCALE + dy * t;
        roadSig = Math.round(x0 * 4) + ',' + Math.round(y0 * 4) + ',' + Math.round(x1 * 4) + ',' + Math.round(y1 * 4);
        if (roadSig !== this._roadSig) {
          this.road.clear();
          this.road.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: ROAD_CASE, color: C_ROAD_CASE, alpha: 0.55, cap: 'round' });
          this.road.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: ROAD_W, color: C_QUEST_STAR, alpha: 0.95, cap: 'round' });
          const arrow = questArrowPoints(P.x * SCALE, P.y * SCALE, x1, y1);
          if (arrow) this.road.poly(arrow).fill(C_QUEST_STAR).stroke({ width: 1.2, color: C_ROAD_CASE, join: 'round' });
          this._roadSig = roadSig;
        }
        len = Math.round(L - ROAD_FROM);
      }
      questRoad = { to: { x: Math.round(questTo.x), y: Math.round(questTo.y), npc: questTo.npc || null, zoneId: questTo.zoneId || null }, edge: t < 1, len };
    }
    if (!roadSig && this._roadSig) { this.road.clear(); this._roadSig = ''; }

    /* '❗' = he has work for you, '❓' = you can hand it in.  Read straight off
       npc._questMarker, which is what the in-world badge over his head reads
       too — one source, so the map and the world can never disagree about
       whether a quest is waiting. */
    for (let i = 0; i < questPins.length; i++) {
      const n = questPins[i];
      /* v2.3.3047: three states now -- '❔' (accepted, waiting on you) is not
         "ready", which the old `!== '❗'` would have called it */
      const m = n._questMarker;
      const ready = m === '❓', wait = m === '❔';
      /* Offset in BOX pixels, not world pixels.  A world offset shrinks with
         the map scale — the 26 world px this started at is 2.8 px in the box,
         so the pin sat inside the NPC glyph it was meant to flag. */
      this._mark(n.x, n.y, ready ? 'questDone' : wait ? 'questWait' : 'quest',
        ready ? C_QUEST_DONE : wait ? C_QUEST_WAIT : C_QUEST, BIG_ICON_PX, 0, -9);
    }

    /* Retire the tail of the pool rather than destroying it — monster counts
       swing every tick and churning Sprites would allocate all combat. */
    for (let i = this._used; i < this._pool.length; i++) if (this._pool[i].visible) this._pool[i].visible = false;

    /* You: a chevron pointing where you face, so the map answers "which way
       am I pointed" as well as "where am I" — the two questions you open a
       minimap for.  SECTORS order is E,SE,S,SW,W,NW,N,NE and the glyph is
       authored pointing up (north), hence the +PI/2. */
    const fIdx = FACING_SECTORS.indexOf(S._renderFacing || 'south');
    this._player.x = P.x * SCALE;
    this._player.y = P.y * SCALE;
    this._player.rotation = fIdx >= 0 ? fIdx * Math.PI / 4 + Math.PI / 2 : 0;

    /* QA probe (tools/qa/mp) — the harness cannot read a WebGL canvas, so
       the numbers a scenario asserts on come from here. */
    try {
      /* v2.3.3074: one function per minimap (not a new closure a frame), so
         destroy() can tell its own from a successor's and take it down: in
         the Wheel this line never runs again, and the probe kept a rebuilt
         renderer's old minimap alive for the rest of the page (TRAPS §139) */
      if (!this._iconDumpFn) this._iconDumpFn = () => this._dumpIcons();
      window.__btIconDump = this._iconDumpFn;
      if (window.__btProbe) window.__btMinimap = {
        /* v2.3.1817: what the quest star is pointing at (null = nothing
           starred).  A scenario cannot read a WebGL canvas, and "is there a
           star" is not the claim worth testing — "is it on the RIGHT portal"
           is. */
        questRoute: routeTo ? { x: Math.round(routeTo.x), y: Math.round(routeTo.y), zoneId: routeTo.zoneId } : null,
        /* v2.3.2128: ALL of them.  `questRoute` above is the first, kept at
           its old shape so the scenarios written against it still read; the
           claim worth testing now is "how many, and which zones" — a single
           entry cannot tell a four-star field quest from a one-star trip. */
        questRoutes: routeList.map((r) => ({ x: Math.round(r.x), y: Math.round(r.y), zoneId: r.zoneId })),
        /* v2.3.2992: the gold road -- where it leads, whether it stops at the
           box's edge, and how long it is drawn (box px) */
        questRoad,
        /* v2.3.1908: the star's own colour and size, so "more yellow and
           slightly larger" is assertable rather than eyeballed — and so a
           later tidy-up cannot quietly fold it back into C_QUEST. */
        questStar: { color: C_QUEST_STAR, px: STAR_ICON_PX, pinColor: C_QUEST, pinPx: BIG_ICON_PX },
        visible: true, zone: zoneId,
        panX: this.pan.x, panY: this.pan.y,
        spanW, spanH, markers: this._used,
        exits: exits.length,
        icons: (() => {
          /* Census of which glyph each live marker is using, for QA — a
             screenshot cannot tell an anvil from a coin at 13px. */
          const out = Object.create(null);
          const byTex = new Map();
          for (const k in this._icons) byTex.set(this._icons[k], k);
          for (let i = 0; i < this._used; i++) {
            const k = byTex.get(this._pool[i].texture) || 'dot';
            out[k] = (out[k] || 0) + 1;
          }
          return out;
        })(),
        topInset: this.root.y,
        /* ═══ v2.3.2247: THE BOX'S OWN NUMBERS, ON THE PROBE ═══
           mp-minimap carried `const BOX = 104` and mp-minishot `const CMP =
           12` -- copies that went stale the moment the box was halved and the
           icons grown, which is TRAPS §35 exactly ("ask the game. Every one of
           those values has a live handle").  They could not simply IMPORT the
           constants: this module pulls in pixi.js and '@/…' aliases that plain
           node cannot resolve, so a static import turns the whole scenario
           into a load error.  A probe field is the handle that actually works
           from a page context. */
        box: MINIMAP_PX,
        iconPx: ICON_PX,
        bigIconPx: BIG_ICON_PX,
        dotR: DOT_R,
        alpha: this.root.alpha,
        rootX: this.root.x,
        facingRot: this._player.rotation,
        playerBoxX: P.x * SCALE + this.pan.x,
        playerBoxY: P.y * SCALE + this.pan.y,
        /* What KIND of thing backs the zone texture.  The dashboard's Map
           panel draws this same object straight to a 2D canvas, which only
           works while pixiRenderer keeps preferCreateImageBitmap:false
           (v2.3.778).  Surfaced here so mp-minimap can assert it rather than
           leave a pixi upgrade to blank that panel silently. */
        texKind: (tex.source && tex.source.resource && tex.source.resource.constructor)
          ? tex.source.resource.constructor.name : null,
        texNaturalW: (tex.source && tex.source.resource && tex.source.resource.naturalWidth) || 0,
      };
    } catch (e) { /* never breaks the frame */ }
  }

  destroy() {
    /* v2.3.5401: the rail's watch goes with the box */
    try { if (this._insetRO) this._insetRO.disconnect(); } catch (e) { /* gone */ }
    this._insetRO = null; this._insetHdr = null;
    try { if (this._insetOnResize) window.removeEventListener('resize', this._insetOnResize); } catch (e) { /* no window */ }
    this._insetOnResize = null;
    try { this.wheel.destroy(); } catch (e) {}
    try { this.root.destroy({ children: true }); } catch (e) {}
    this._pool = [];
    /* v2.3.3074: the QA probe above, if it is still this minimap's */
    try { if (typeof window !== 'undefined' && this._iconDumpFn && window.__btIconDump === this._iconDumpFn) delete window.__btIconDump; } catch (e) { /* no window */ }
  }
}
