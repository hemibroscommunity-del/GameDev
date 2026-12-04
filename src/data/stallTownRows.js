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
  Object.freeze(['Guildmaster Gary', 'Postmaster Pete', 'Gavel Greg', 'Woodworker Bro']),
  Object.freeze(['Beastmaster Bro', 'Sterling', 'Glint', 'Blacksmith Bro']),
  Object.freeze(['Lil Bro', null, null, 'Bean']),
  Object.freeze(['Tourist Terry', null, null, 'Old Man Reel']),
  Object.freeze(['Slim', 'Ace', 'Benny', 'Sheriff Buck']),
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
