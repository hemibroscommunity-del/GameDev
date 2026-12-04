/* ═══ v2.3.7060: THE STALL TOWN'S TABLE (`?stalltown`; card STL) ═══
 * Who stands at which stall, and which plot's door is whose stall: the
 * table src/game/stallTown.js lays out (the rule and its sizes are there).
 * No imports (node reads it: server/test/stall-town.test.mjs holds every
 * name to WHEEL_TOWNSFOLK and every plot to the plan).
 */

/* The market, north to south, west to east: each row's names, `null` for the
   square's open middle.  Grouped by trade, as the live town's districts are:
   the civic and the makers north, the money and the gems, the square's four
   locals beside it, the strip (the saloon, the cards, the hotel, the law),
   and the farm road's cook, farmer, store and deeds south. */
export const STALL_ROWS = Object.freeze([
  /* v2.3.7096 (card ART, part 11): Blacksmith Bro and Gavel Greg change
     places, so the forge stall (the owner's first stall picture: stallTown.js
     STALL_ART) stands in a row an upright phone shows clear of the top bar
     (the top row is under it: docs/plan/census/STL-stalltown.md) */
  /* v2.3.7164 (card ART, part 14): the keepers of the four buildings and two
     tents leave the rows for their own places at the market's edge
     (STALL_EDGE, below): `null` where they stood */
  Object.freeze([null, 'Postmaster Pete', 'Gavel Greg', 'Woodworker Bro']),
  Object.freeze(['Beastmaster Bro', null, 'Glint', 'Blacksmith Bro']),
  Object.freeze(['Lil Bro', null, null, 'Bean']),
  Object.freeze(['Tourist Terry', null, null, 'Old Man Reel']),
  Object.freeze([null, null, null, 'Sheriff Buck']),
  Object.freeze(['Chef Blaze', 'Farmer Bro', 'Diego', 'Deed Dave']),
]);

/* ═══ v2.3.7163 (card ART, part 13): THE FIVE WHO KEEP NO BUILDING STAND FREE ═══
   The owner's split for a market BroTown (docs/ART-REMAKE-PLAN.md 13b,
   decided about 00:33 UTC 2026-12-04: *"That split looks good except change
   saloon to tavern"*): four buildings (Town Hall, Tavern, Bank, Hotel), two
   big tents (Guild Hall, Gambling Den) and ten stalls; and the five who keep
   no building have no stall at all: they stand in the square (13d).  Here
   they keep their places and lose the stall behind them (stallTown.js
   hasStall), so the market shows 15 stalls and the Mayor: fewer things on
   the square, the plan's first easing of the rows the top bar and the
   controls cover.  Each is held to WHEEL_TOWNSFOLK and to keeping no plot's
   door (server/test/stall-town.test.mjs). */
export const STALL_FREE = Object.freeze(['Beastmaster Bro', 'Lil Bro', 'Bean', 'Tourist Terry', 'Old Man Reel']);

/* ═══ v2.3.7164 (card ART, part 14): THE FOUR BUILDINGS AND TWO TENTS AT THE MARKET'S EDGE ═══
   The owner's split (docs/ART-REMAKE-PLAN.md 13b, decided about 00:33 UTC
   2026-12-04): four stay buildings (Town Hall, Tavern, Bank, Hotel) and two
   become big tents (Guild Hall, Gambling Den), "placed at the square's edge"
   (13e item 2).  In the preview, on the page only (no plot in plan.js, so
   nothing re-bakes and the worker does not change): each drawn behind its
   keeper as a stall is, from TODAY's building pictures (the Wheel's object
   sheets, public/world/objects/<sheet>.png and .json, one building a sheet,
   2 picture px a game px) as stand-ins until he paints the four and the two
   tents (`src`: the sheet's page, written out so the build gives it its
   version, card KEEP).  `at`: the picture's foot (its bottom middle), game px from the
   square's middle; its keeper stands at its door, STALL_EDGE_DOOR px in front
   of it.  The Town Hall's keeper is the Mayor, who stays in the square's
   middle (his first quest): the hall stands north of the market behind him
   (`at` straight north of his spot).  The Guild Hall and the Bank west of the
   market, the Tavern, the Gambling Den and the Hotel east of it (the live
   town's ends: the guild west, money east, the saloon end's strip).
   `w`: game px wide (the frame's width over the sheet's scale).  The suite
   (server/test/stall-town.test.mjs §7) holds every sheet's frame and size,
   and no two pictures over each other or over the market. */
export const STALL_EDGE_DOOR = 14;
export const STALL_EDGE = Object.freeze([
  Object.freeze({ door: 'townhall', kind: 'building', keeper: 'Mayor Bro', src: '/world/objects/buildings-17.png', frame: 'townhall-1', w: 406, at: Object.freeze([0, -700]) }),
  Object.freeze({ door: 'guildhall', kind: 'tent', keeper: 'Guildmaster Gary', src: '/world/objects/buildings-12.png', frame: 'guildhall-1', w: 386, at: Object.freeze([-600, -300]) }),
  Object.freeze({ door: 'bank', kind: 'building', keeper: 'Sterling', src: '/world/objects/buildings-13.png', frame: 'bank-1', w: 386, at: Object.freeze([-600, 180]) }),
  Object.freeze({ door: 'saloon', kind: 'building', keeper: 'Slim', src: '/world/objects/buildings-5.png', frame: 'saloon-1', w: 386, at: Object.freeze([600, -300]) }),
  Object.freeze({ door: 'gambling', kind: 'tent', keeper: 'Ace', src: '/world/objects/buildings-6.png', frame: 'gambling-1', w: 386, at: Object.freeze([600, 180]) }),
  Object.freeze({ door: 'hotel', kind: 'building', keeper: 'Benny', src: '/world/objects/buildings-7.png', frame: 'hotel-1', w: 386, at: Object.freeze([600, 720]) }),
]);

/* the one who stands in the square's middle, at no stall */
export const STALL_MAYOR_NAME = 'Mayor Bro';

/* plot (plan.js town lots) -> who keeps it, and its name on the Enter button
   (the plan's own; server/test/stall-town.test.mjs holds both) */
export const STALL_DOORS = Object.freeze({
  townhall: Object.freeze({ keeper: STALL_MAYOR_NAME, name: 'Town Hall' }),
  guildhall: Object.freeze({ keeper: 'Guildmaster Gary', name: 'Guild Hall' }),
  post: Object.freeze({ keeper: 'Postmaster Pete', name: 'Post Office & Telegraph' }),
  blacksmith: Object.freeze({ keeper: 'Blacksmith Bro', name: 'Blacksmith' }),
  woodworker: Object.freeze({ keeper: 'Woodworker Bro', name: 'Woodworker' }),
  bank: Object.freeze({ keeper: 'Sterling', name: 'Bank' }),
  gemcutter: Object.freeze({ keeper: 'Glint', name: 'Gem Works' }),
  auction: Object.freeze({ keeper: 'Gavel Greg', name: 'Auction House' }),
  saloon: Object.freeze({ keeper: 'Slim', name: 'Saloon' }),
  gambling: Object.freeze({ keeper: 'Ace', name: 'Gambling Den' }),
  hotel: Object.freeze({ keeper: 'Benny', name: 'Hotel' }),
  sheriff: Object.freeze({ keeper: 'Sheriff Buck', name: "Sheriff's Office" }),
  cookhouse: Object.freeze({ keeper: 'Chef Blaze', name: 'Cookhouse' }),
  feedseed: Object.freeze({ keeper: 'Farmer Bro', name: 'Feed & Seed' }),
  store: Object.freeze({ keeper: 'Diego', name: 'General Store' }),
  landoffice: Object.freeze({ keeper: 'Deed Dave', name: 'Land Office' }),
});
