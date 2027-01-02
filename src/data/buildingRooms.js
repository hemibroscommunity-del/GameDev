import { WORLD_CUTOFF } from '../game/worldCutoff.js';
/* ═══ v2.3.3258: THE INSIDE OF EACH BUILDING ═══
 *
 * Owner, 2026-10-06: sent seventeen pictures of the inside of BroTown's
 * buildings (the prompts are docs/ART-WISHLIST.md "Inside the buildings"; the
 * pictures were made from them in ChatGPT) and said "Ok wire these up".
 * Each is the BACKGROUND of its building's window, the menu written on it (the
 * owner, choosing the shopkeeper outside over walking in: "Have it open up as
 * backgrounds behind the different buildings menus instead of literally going
 * into a building"); the Auction House's painting (v2.3.2627) is replaced by
 * this set so all seventeen rooms are one family.
 *
 * Which window shows which room is this table: the `buildingPanel` value a
 * door opens (src/game/interactions.js enterBuilding -> setBuildingPanel) ->
 * the plot id of the building (public/tools/world/plan.js town.lots), which
 * is also the picture's name, public/world/interiors/<plot id>.webp.  The
 * panels themselves are untouched: BroTown.jsx draws ONE <BuildingRoom/>
 * behind everything in the window card for whichever panel is open
 * (src/ui/panels/buildings/BuildingRoom.jsx, game.css ".bt-room").
 *
 * No imports, so tools/world/test-world-core.mjs can read it: it checks every
 * door of the Wheel's Brotown (WHEEL_BUILDING_DOORS, WHEEL_HALL_DOORS) lands
 * on its own room, and that every picture is on disk at the size this says.
 */

/* Bump when a picture is replaced (tools/ui/make-room-pictures.py): the files
   are cached for a year (public/_headers) and asked for at this address. */
export const ROOMS_V = '2.3.3143';
export const ROOM_DIR = '/world/interiors/';
/* What tools/ui/make-room-pictures.py makes: 1152 x 768 (3:2).  A 360 CSS px
   window on a 3x phone is 1080 device px, so this is the size it wants, and it
   is 3.5 MB decoded -- the raw 1536 x 1024 would be 6.3 MB for one window. */
export const ROOM_W = 1152;
export const ROOM_H = 768;

/* buildingPanel value -> plot id.  Seventeen windows, sixteen rooms (v2.3.3539:
   + the Hotel's): the Gem Works'
   two tabs ('gemcut' and 'enchant', v2.3.3259) are one room, and the Assay Office
   that had its own is gone.  (The Feed & Seed, the Land
   Office's trip to your farm, the Saloon and the rest open today's own
   panels; the Guild Hall, Post Office and Sheriff's Office are the Wheel's
   halls, v2.3.3066, and so is the Town Hall, v2.3.3258).  'store' (the Market,
   reached by a button inside the Auction House's and the General Store's
   windows) has none: it is a screen of its own, not a building. */
export const BUILDING_ROOMS = {
  forge: 'blacksmith',
  exchange: 'store',          /* the General Store's market */
  bank: 'bank',
  party: 'saloon',            /* the Saloon's party panel (and the arena sign-up the Sheriff sends you to) */
  woodwork: 'woodworker',
  gemcut: 'gemcutter',
  cook: 'cookhouse',
  enchant: 'gemcutter',       /* v2.3.3259: the Enchanter is the Gem Works' second tab -- the same room as 'gemcut' (the Assay Office is gone) */
  gamble: 'gambling',
  farm: 'feedseed',
  farmhome: 'landoffice',     /* the trip to your own farm */
  post: 'post',
  sheriff: 'sheriff',
  guildhall: 'guildhall',
  townhall: 'townhall',       /* v2.3.3258: a hall of the Wheel's own, the leaderboard and the world map */
  hotel: 'hotel',             /* v2.3.3539: the Hotel opens -- a rest the worker pays (server/src/rest.js) */
  auctionhouse: 'auction',
};

/* Pictures made and shipped for buildings that have no window yet: none since
   v2.3.3539, when the Hotel opened (its picture waited here while its rest was
   the farm bed's, on the phone alone).  A picture listed here costs nothing
   until a window asks for it; test-world-core checks its file is there.  (The
   Town Hall's was held here until v2.3.3258 made it a hall.) */
export const SPARE_ROOMS = [];

/* Windows whose card sits LOW so something above stays in view: the forge's
   (BroTown.jsx: the smith is seen working above it, game/smithing.js).  A
   full stage would fill the whole card, so its stage is a slim band of the
   room instead -- its sign, the forge and the anvil (game.css keys the band's
   stage on the forge's room, `[data-room="blacksmith"]`: one band). */
export const BAND_ROOMS = ['forge'];

/* ═══ THE PEOPLE THE GAME DRAWS INTO A ROOM ═══
   The pictures are empty of people on purpose (the prompts say so): the game
   puts its own characters in, so they can blink and smile.  One so far -- the
   Auction House's clerk, behind his counter, who has been there since v2.3.2627
   (the owner's "a clerk behind the counter"), re-placed on the new painting.
   Add a room's keeper here and BuildingRoom.jsx draws him; nothing else to do.

     src     the idle strip: `frames` frames side by side, each `cell` px
     art     frame 0's painted box in strip px (x0..x1, y0..y1).  The figure is
             CUT at y1 (the forearms), so he cannot go between the back wall
             and the counter -- the room is one flat painting with no layer to
             slide him into.  He is drawn ON TOP with that cut landing on the
             counter's top surface, which reads as a man leaning on it.
     w       his painted width, as a fraction of the room's width
     cx      the centre of that width, as a fraction of the room's width
     base    the row his forearms rest on, as a fraction of the room's height

   Placed by looking: on the Auction House's painting the lectern is in the
   middle of the room, between the helmet case and the gem case, and at cx 0.5
   he stands behind it with the gavel on the lectern above his head (at base
   0.645 the gavel sat in his hair), forearms on the red runner.  Left of the
   lectern or at the far end he covers a display case or the barrel. */
export const ROOM_KEEPERS = {
  auction: {
    src: '/sprites/npc/storekeeper-bro-idle.png',
    frames: 6,
    cell: { w: 362, h: 724 },
    art: { x0: 18, y0: 200, x1: 361, y1: 580 },
    w: 0.12, cx: 0.5, base: 0.665,
  },
};

const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/** The plot id whose room a window shows, or null (no room for that panel). */
export function roomIdFor(panel) {
  return own(BUILDING_ROOMS, panel) ? BUILDING_ROOMS[panel] : null;
}

/** True for a window that shows the slim band, not the whole room. */
export function isBandRoom(panel) {
  return BAND_ROOMS.indexOf(panel) >= 0;
}

/** Where a room's picture is asked for. */
export function roomUrl(roomId) {
  if (WORLD_CUTOFF) {
    const label = String(roomId).replace(/[^a-z0-9_-]/gi, '');
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="#304549"/><text x="300" y="80" text-anchor="middle" font-size="36" fill="white">' + label + '</text></svg>');
  }
  return ROOM_DIR + roomId + '.webp?v=' + ROOMS_V;
}

/** The keeper drawn into a room, or null. */
export function keeperFor(roomId) {
  return !WORLD_CUTOFF && own(ROOM_KEEPERS, roomId) ? ROOM_KEEPERS[roomId] : null;
}

/** Where a keeper's cell goes in the room, as percentages of the room's own
    box ({ left, top, width, height }): the painted width is `w` of the room,
    centred on `cx`, with his forearms on row `base`.  The cell is drawn whole
    (the art is inset in it), so it is bigger than the figure. */
export function keeperBox(k) {
  const cw = k.art.x1 - k.art.x0 + 1;               /* painted px across */
  const scale = (k.w * ROOM_W) / cw;                 /* strip px -> room px */
  return {
    left: ((k.cx * ROOM_W - (k.art.x0 + cw / 2) * scale) / ROOM_W) * 100,
    top: ((k.base * ROOM_H - (k.art.y1 + 1) * scale) / ROOM_H) * 100,
    width: ((k.cell.w * scale) / ROOM_W) * 100,
    height: ((k.cell.h * scale) / ROOM_H) * 100,
  };
}
