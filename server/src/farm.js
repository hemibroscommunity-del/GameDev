/* ═══ v2.3.3127: THE FARM, SETTLED BY THE WORKER (Phase 1) ═══
 *
 * Owner, 2026-10-06: "Research how farming can work in my game.  I'm
 * thinking mechanics similar to the old FarmVille game where you have to
 * wait to harvest and each has a wait time different depending on what it
 * is.  Need to dig, plant seeds, fertilize, water, etc."  Then, on the
 * research (docs/FARMING-PLAN.md): "Good.  Go ahead and build it".
 *
 * This is the plan's Phase 1: the Feed & Seed window becomes a real farm the
 * worker settles.  Until now that window planted and harvested in the
 * browser only (FarmPanel.jsx wrote localStorage and sent nothing), so the
 * next player_state quietly undid every harvest, and its "seeds" were item
 * keys the worker has never minted -- a current player saw "No seeds" and
 * nothing else.  Rule zero (ARCHITECTURE-HANDOFF): the migration direction is
 * always client -> server.
 *
 * THE LOOP
 *   rough --dig--> tilled --plant (one seed)--> planted --(time)--> ripe
 *   ripe --harvest--> rough again, the crop in the bag and Farming XP paid.
 *   Water and fertilizer are OPTIONAL boosts with a payoff you can see:
 *   watering makes a crop ready 25% sooner (WATER_TIME), and one bag of
 *   compost makes its harvest half again as big (FEED_YIELD).  Forgetting
 *   them costs a little time or a little yield, never the crop: the plan's
 *   research found that withering (FarmVille's) and water as a GATE
 *   (FarmVille 2's well) were the two things players hated most.
 *
 * NOTHING WITHERS, NOTHING TICKS.  A planted bed stores the server-clock
 * moment it ripens (`readyAt`); it is ripe when Date.now() passes it.  The
 * worker never wakes up for a crop -- there are no alarms in this codebase
 * and the tick stops when the room empties (rule 12) -- it just compares the
 * stored time with the clock whenever the farm is read: on opening the
 * window, on every action, and on join.  So crops grow while their owner is
 * offline and while the room is empty, exactly like the food buffs' endsAt
 * (cooking.js), and a ripe crop waits in the ground for as long as it takes.
 *
 * STORAGE (rule 1, rule 2).  One record per player, `farm:<pid>`, never a
 * field on the rpg blob (whose fixed field list would drop it).  One record
 * rather than a key per bed: one row written per action.  Created on first
 * use with FREE_BEDS rough beds -- the free deed the owner asked the Land
 * Office to hand out ("you get a free plot from the land office"); buying
 * more land there is Phase 3.
 *
 * ONE EVENT, BOTH WRITES (rules 8 and 9).  Every action loads the record
 * (a storage await, which keeps the input gate closed), then changes the
 * record and the player's bag in memory and issues BOTH puts -- the farm
 * record first, then _saveRpg -- with no await between them, so the
 * Durable Object commits them as one batch.  Were they ever split, the farm
 * record going first means a crash could lose a harvest but never pay one
 * twice (the guild-claims order, guilds.js); a planting could keep its seed,
 * a few coins, never take two.  The bed's own state is the replay guard: a
 * resent harvest finds a rough bed and pays nothing -- which holds only
 * because the bed turns BEFORE anything is paid and nothing between the pay
 * and the commit can throw (v2.3.3127, the harvest branch).
 *
 * WHAT THE CLIENT MAY SAY.  Bed indexes (clamped, deduplicated) and a crop
 * id looked up with hasOwnProperty, so '__proto__' / 'constructor' resolve to
 * nothing (TRAPS #6).  Never a time, a yield or a bed's contents.  Farming XP
 * is paid ONLY at harvest -- never for digging or planting -- which closes
 * FarmVille's plant-delete-replant power-levelling before it can start.
 *
 * DEPLOY ORDER (rule 19).  caps.farm gates the client's new window and every
 * farm send: against an OLD worker the flag is absent and the window keeps
 * its old face, because that worker has no case for farm_act and would
 * REBROADCAST it to the room while settling nothing.  Against a NEW worker an
 * old client never sends one.  KILL SWITCH: `farm: false` in liveflags
 * un-advertises the cap AND answers every farm message with err 'off';
 * beds, seeds and crops are untouched and keep their times.
 *
 * A NEWER RECORD (v2.3.3127).  Every record says which shape it is
 * (FARM.V).  A record from a newer worker is refused whole -- err 'newer',
 * nothing read into it or written back -- so a rollback to this worker can
 * cost a farm visit but never the beds of a crop it does not know.  A phase
 * that changes the record must bump FARM.V.
 *
 * Spec: docs/specs/farm.md.  Suite: server/test/farm.test.mjs.  The crop
 * table is mirrored in src/data/farmCrops.js and pinned by mirror-audit. */

import { bagCount, bagGive, bagTake } from './bag.js'; /* v2.3.4810: the bag door */
import { lifeOf, LIFE } from './life.js';   /* v2.3.5920: the dying seconds, read in each handler that takes (TRAPS §150) */
import { WIRE_DOOR } from './wire/door.js';

export const FARM = {
  /* v2.3.3127: the shape of a `farm:<pid>` record this worker reads and
     writes.  A later phase that adds a crop, a field or a state to the
     record BUMPS it, and this worker refuses to write a record newer than
     it knows (err 'newer', read nothing into it, write nothing).  Without
     that, a Cloudflare rollback to this worker rebuilt a newer record from
     the fields it knows on the first action and wrote it back: every bed
     of a crop it had never heard of became grass, for good (the review
     showed it on a copy; the owner: "Yes fix all of your recommended
     fixes").  Not mirrored on the client: the window never reads it.
     v2.3.3131: 2 -- the potato and the pumpkin.  A worker at 1 has never
     heard of either, and would have turned their beds into grass.  A record
     is stamped with the version its CONTENT needs (_farmShape: the highest
     crop `v` among its planted beds), not this number: stamping every record
     this worker wrote closed EVERY farm touched under it on a rollback, a
     carrot-only farm included (review).  So FARM.V is the highest crop `v`
     (farm.test pins it), and a phase that adds anything else to the record
     raises both.
     v2.3.3135: 3 -- the ten new crops (wheat to heartroot).  A worker at 2
     has never heard of them; a farm growing one is a 3 while it grows. */
  // v2.3.7471: the first piece of furniture makes this farm a 4.
  // No room yet? Its version is still determined by the planted crops.
  V: 4,
  /* The free deed: six beds, the plan's starter farm. */
  FREE_BEDS: 6,
  /* The most a farm can ever hold (the Land Office's top step, Phase 3) --
     about as many beds as one finger can drag across on a phone. */
  MAX_BEDS: 25,
  /* A watered crop takes this share of its time: ready 25% sooner. */
  WATER_TIME: 0.75,
  /* A fertilized crop's harvest is this many times as big. */
  FEED_YIELD: 1.5,
  /* One bag of compost per bed, sold at the Feed & Seed. */
  COMPOST: 'compost',
  COMPOST_PRICE: 4,
  /* Most seeds or compost one tap can buy. */
  BUY_MAX: 50,
  /* v2.3.7002 (card FRM PR 2): FARMING ANYWHERE IN BROTOWN (farmspots.js,
     docs/specs/farm-anywhere.md).  The bag key of the shovel every town dig
     and fill needs (card FRM PR 3 sells and grants it); the plots a player
     may hold in the town (everyone SPOTS_FREE today, SPOTS_MAX the Land
     Office's later steps; the farm's beds never count); how near a cell's
     centre a player's own x, y must be (game px; test mode skips it); and
     how far past the safe ground's edge a player is told of a plot's change
     (a screen and a half). */
  SHOVEL: 'farming_shovel',
  /* v2.3.7003 (card FRM PR 3): the shovel at the Feed & Seed -- 20 coins, ONE
     at a time (a buy is refused `have` while the bag holds one), the farm's
     own buy path, gold road and bag road (spec §6).  Never in FARM_SHOP_BASE:
     Diego will not buy it (a shovel he paid for would be a faucet). */
  SHOVEL_PRICE: 20,
  SPOTS_FREE: 6,
  SPOTS_MAX: 25,
  SPOT_REACH: 200,
  SPOT_SEE: 1600,
  /* Farm messages a player may send in a minute.  Each action is one write
     of one small record, so this is a bound on a script, not on a person: a
     drag across every bed is ONE message, and the quickest hand tapping bed
     by bed stays well under it. */
  MSG_PER_MIN: 90,
  /* The starter crops.  Two short ones that reward being on the farm, two
     long ones that reward coming back.  Three of the four are the exact herb
     keys the Cookhouse's recipes already ask for (COOKING_RECIPES in
     data.js), which until now nothing in the game could make.
       seed   the bag key a planting takes, sold at the Feed & Seed for price
       item   the bag key a harvest pays
       lvl    Farming level to buy and plant (the owner's "levels of 5")
       mins   minutes to ripen UNWATERED (watered: x WATER_TIME)
       yield  crops per bed (fertilized: x FEED_YIELD)
       xp     Farming XP per bed harvested
       base   Diego's base value for the crop (shop.js): he pays half of it
              into an empty pile and less as his pile grows. */
  CROPS: {
    carrot:     { name: 'Carrot',     seed: 'seed_carrot',     item: 'crop_carrot',     lvl: 1,  price: 2,  mins: 8,    yield: 2, xp: 25,  base: 8 },
    firebloom:  { name: 'Firebloom',  seed: 'seed_firebloom',  item: 'herb_firebloom',  lvl: 1,  price: 5,  mins: 40,   yield: 2, xp: 50,  base: 16 },
    rock_vine:  { name: 'Rock Vine',  seed: 'seed_rock_vine',  item: 'herb_rock_vine',  lvl: 5,  price: 10, mins: 320,  yield: 2, xp: 120, base: 30 },
    cloudpetal: { name: 'Cloudpetal', seed: 'seed_cloudpetal', item: 'herb_cloudpetal', lvl: 10, price: 15, mins: 640,  yield: 2, xp: 180, base: 40 },
    /* v2.3.3131: the plan's two food crops (docs/FARMING-PLAN.md, "Six starter
       crops"), for the Garden Stew and the Pumpkin Pie (data.js DISHES).  The
       potato is the one crop that yields 3 -- fertilized, 4 or 5 (farmYield's
       chance at the half).  The pumpkin is the long one: 22 hours watered,
       planted once a day.  Every seed still costs at least a coin a crop, so
       Diego (half of `base`, falling as his pile grows) is never a faucet. */
    /* `v`: the record version a bed of it needs (FARM.V); the first four
       have none, 1.  APPEND new crops: FARM_CROP_IDS below is in this order,
       and caps.farmCrops counts it. */
    potato:     { name: 'Potato',     seed: 'seed_potato',     item: 'crop_potato',     lvl: 5,  price: 6,  mins: 160,  yield: 3, xp: 90,  base: 12, v: 2 },
    pumpkin:    { name: 'Pumpkin',    seed: 'seed_pumpkin',    item: 'crop_pumpkin',    lvl: 10, price: 25, mins: 1760, yield: 2, xp: 320, base: 60, v: 2 },
    /* v2.3.3135: A GOOD VARIETY TO GROW -- the owner: "The main focus is just
       getting a good variety of crops to grow. Then the next step is deciding
       what each one does."  Ten more, sixteen in all (docs/specs/farm.md "The
       sixteen crops"):
         five everyday crops (`crop_*`): wheat, strawberry, tomato, corn and
         cabbage -- quick to middling, cheap, the makings of everyday meals;
         five magic crops (`herb_*`, beside firebloom, rock vine and
         cloudpetal), one for each land that had none: frostberry (frost),
         dewmelon (water), thunder pepper (storm), gloomcap (venom) and
         heartroot (flora) -- slower, worth more, opening up to Farming 20.
       What each one cooks into is the owner's next decision; until then they
       grow, pay Farming XP, sell to Diego and trade.  Numbers on the curve of
       the first six: a bed's worth to Diego about 7 x mins^0.38 coins, its XP
       about 9 x mins^0.48, a little more for the higher levels; every seed at
       least a coin a crop (farm.test 16).  All `v: 3`. */
    wheat:          { name: 'Wheat',          seed: 'seed_wheat',          item: 'crop_wheat',          lvl: 1,  price: 3,  mins: 20,   yield: 3, xp: 35,  base: 6,  v: 3 },
    strawberry:     { name: 'Strawberry',     seed: 'seed_strawberry',     item: 'crop_strawberry',     lvl: 1,  price: 4,  mins: 60,   yield: 3, xp: 60,  base: 10, v: 3 },
    tomato:         { name: 'Tomato',         seed: 'seed_tomato',         item: 'crop_tomato',         lvl: 5,  price: 5,  mins: 100,  yield: 3, xp: 75,  base: 11, v: 3 },
    frostberry:     { name: 'Frostberry',     seed: 'seed_frostberry',     item: 'herb_frostberry',     lvl: 5,  price: 8,  mins: 240,  yield: 2, xp: 110, base: 26, v: 3 },
    corn:           { name: 'Corn',           seed: 'seed_corn',           item: 'crop_corn',           lvl: 10, price: 9,  mins: 300,  yield: 2, xp: 125, base: 28, v: 3 },
    cabbage:        { name: 'Cabbage',        seed: 'seed_cabbage',        item: 'crop_cabbage',        lvl: 10, price: 11, mins: 420,  yield: 2, xp: 150, base: 34, v: 3 },
    dewmelon:       { name: 'Dewmelon',       seed: 'seed_dewmelon',       item: 'herb_dewmelon',       lvl: 10, price: 18, mins: 900,  yield: 2, xp: 220, base: 48, v: 3 },
    thunder_pepper: { name: 'Thunder Pepper', seed: 'seed_thunder_pepper', item: 'herb_thunder_pepper', lvl: 15, price: 12, mins: 540,  yield: 3, xp: 200, base: 30, v: 3 },
    gloomcap:       { name: 'Gloomcap',       seed: 'seed_gloomcap',       item: 'herb_gloomcap',       lvl: 15, price: 20, mins: 1080, yield: 2, xp: 270, base: 55, v: 3 },
    heartroot:      { name: 'Heartroot',      seed: 'seed_heartroot',      item: 'herb_heartroot',      lvl: 20, price: 28, mins: 1440, yield: 2, xp: 340, base: 70, v: 3 },
  },
};

/* v2.3.3131: the crops this worker grows, in the order they came (FARM.CROPS'
   own).  caps.farmCrops is how many: the Feed & Seed window offers a crop only
   below it, as the Cookhouse offers a recipe below caps.cookRows -- caps.farm
   alone let a newer page offer an older worker's farm seeds it could not sell
   or plant, and the buy hung on "No answer yet" (review; TRAPS §9). */
export const FARM_CROP_IDS = Object.freeze(Object.keys(FARM.CROPS));

/* The five things a hand can do to a bed.  A null-prototype map read with
   hasOwnProperty, so no inherited name is ever an op.
   v2.3.7002 (card FRM PR 2): and a sixth, `fill`, for a town plot only
   (farmspots.js): a dug plot back to grass.  A message filling the farm's
   beds is dropped. */
const OPS = Object.freeze(Object.assign(Object.create(null), {
  furnish: true, arrange: true,
  dig: true, plant: true, water: true, feed: true, harvest: true, fill: true,
}));
// v2.3.7471: only these six one-off designs, each in one of six places.
// Furniture has no resale or combat value. Costs are quoted by the worker
// in farm_state, then checked again at the bench. No implicit use of
// valuable materials. A craft names the ONE timber the player chose.
const DESIGNS = [
  { id: 'stool', cost: 1 },
  { id: 'table', cost: 2 },
  { id: 'fern', cost: 2 },
  { id: 'bed', cost: 3 },
  { id: 'shelf', cost: 4 },
  { id: 'clock', cost: 5 },
];
const TIMBER = [
  'wood_pine_log',
  'wood_softwood',
  'wood_hardwood',
  'wood_cedar_wood',
  'wood_maple_wood',
];
const ROOM_V = 4;
const SLOTS = 6;
function roomOf(src) {
  const slots = Array(SLOTS).fill(null);
  if (!Array.isArray(src)) return slots;
  for (let i = 0; i < SLOTS; i++) {
    const id = src[i];
    if (DESIGNS.some(d => d.id === id) && !slots.includes(id)) slots[i] = id;
  }
  return slots;
}

const STATES = Object.freeze(Object.assign(Object.create(null), {
  rough: true, tilled: true, planted: true,
}));

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/* How long a crop takes, in ms, watered or not. */
export function farmGrowMs(crop, watered) {
  return Math.round(crop.mins * 60000 * (watered ? FARM.WATER_TIME : 1));
}

/* What one bed pays.  A fractional fertilized yield (a 3-crop bed would
   give 4.5) is the whole part plus a chance at one more, so the AVERAGE is
   exactly FEED_YIELD -- the four starter crops all yield 2, so 3 exactly.
   v2.3.3131: the potato yields 3, so its fertilized bed pays 4 or 5. */
export function farmYield(crop, fed, rand = Math.random) {
  if (!fed) return crop.yield;
  const q = crop.yield * FARM.FEED_YIELD;
  const whole = Math.floor(q);
  return whole + (rand() < q - whole ? 1 : 0);
}

/* The seed key -> crop id map the buy path reads.  Built once from CROPS. */
const SEED_TO_CROP = Object.freeze(Object.keys(FARM.CROPS).reduce((m, id) => {
  m[FARM.CROPS[id].seed] = id; return m;
}, Object.create(null)));

/* Diego's base values for everything the farm makes or sells (shop.js
   spreads this into SHOP.BASE).  Without them every farm key fell to his
   BASE_DEFAULT of 20 -- he would have paid 10 for a 2-coin seed, a gold
   faucet the size of a click.  A seed's value is its Feed & Seed price and
   compost's is its own, so with his half-price spread selling him one you
   just bought is always a loss; a crop's value is the plan's (`base`). */
export const FARM_SHOP_BASE = Object.freeze(Object.keys(FARM.CROPS).reduce((m, id) => {
  const c = FARM.CROPS[id];
  m[c.seed] = c.price;
  m[c.item] = c.base;
  return m;
}, { [FARM.COMPOST]: FARM.COMPOST_PRICE }));

/* ═══ v2.3.3537: EVERY CROP IS FOOD ═══
   The owner, 2026-10-21: "I value SIMPLICITY and INTELLIGIBILITY".  Ten of
   the sixteen crops (v2.3.3135) were grown for nothing: no recipe cooks them
   and no order asks for them.  The rule agreed for all sixteen, one a player
   can guess: ANY CROP CAN BE EATEN, raw, for a small heal -- half what a fish
   heals at the same level.  A crop's level is the Farming level it asks; a
   fish's is the Fishing level its spot asks (gathering.js GATHER_REQ_LVL
   fishSpot: the minnow at 1, clownfish 5, trout 10, salmon 15, pike 20), and
   the crops open at exactly those five levels.  So by data.js FISH_HEAL,
   rounded up: 50, 75, 113, 163, 238 HP -- 10, 15, 23, 33, 48 on the game's
   screen (HP shown divided by 5).  crop-food.test holds the relation to both
   tables; src/data/farmCrops.js mirrors it (mirror-audit).
   A crop is eaten as a cooked fish is (cooking.js _handleEatRequest): one
   bite at a time in a fight, none in an arena match.  `cropeat: false` in the
   live flags stops it (_cropEatOff) and un-advertises caps.cropeat, so the
   bag offers no Eat on a crop. */
export const CROP_HEAL = Object.freeze({ 1: 50, 5: 75, 10: 113, 15: 163, 20: 238 });

/* The bag key a harvest pays -> its crop.  Null-prototype: a key from the
   phone is looked up only as an own key (TRAPS §6). */
const CROP_BY_ITEM = Object.freeze(Object.keys(FARM.CROPS).reduce((m, id) => {
  m[FARM.CROPS[id].item] = FARM.CROPS[id]; return m;
}, Object.create(null)));

/* What eating one of this bag key heals: CROP_HEAL by the crop's level, or 0
   for anything that is not a crop (a seed, compost, a fish, junk). */
export function cropHealFor(itemKey) {
  if (typeof itemKey !== 'string' || !Object.prototype.hasOwnProperty.call(CROP_BY_ITEM, itemKey)) return 0;
  const lvl = CROP_BY_ITEM[itemKey].lvl;
  return Object.prototype.hasOwnProperty.call(CROP_HEAL, lvl) ? CROP_HEAL[lvl] : 0;
}

const clampInt = (v, lo, hi) => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
};

export const farmMethods = {
  /* The kill switch, read the storeGear / smelting way. */
  _farmOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'farm') && !f.farm);
  },

  _furnishCap() {
    const f = this._liveFlags;
    return this._farmOff() || (f && own(f, 'furnish') && !f.furnish) ? undefined : DESIGNS.length;
  },

  _farmNew() {
    const plots = [];
    for (let i = 0; i < FARM.FREE_BEDS; i++) plots.push({ s: 'rough' });
    return { v: 1, beds: FARM.FREE_BEDS, plots };
  },

  /* v2.3.3131: the record version these beds need -- the highest crop `v`
     planted in them (FARM.V's note).  A farm of the first four crops is a 1,
     which every farm worker reads. */
  _farmShape(plots, room) {
    let v = room?.some(Boolean) ? ROOM_V : 1;
    for (const p of plots || []) {
      if (p && p.s === 'planted' && own(FARM.CROPS, p.crop)) v = Math.max(v, Math.floor(Number(FARM.CROPS[p.crop].v) || 1));
    }
    return v;
  },

  /* Whatever storage holds, hand back a record every reader can trust: the
     bed count inside its bounds, one plot per bed, and every planted plot
     naming a real crop with finite times.  Anything else is a rough bed --
     a planted bed that cannot be read is never a free harvest. */
  _farmHeal(rec) {
    if (!rec || typeof rec !== 'object') return this._farmNew();
    const beds = clampInt(rec.beds, FARM.FREE_BEDS, FARM.MAX_BEDS);
    const src = Array.isArray(rec.plots) ? rec.plots : [];
    const plots = [];
    for (let i = 0; i < beds; i++) {
      const p = src[i];
      if (!p || typeof p !== 'object' || !own(STATES, p.s)) { plots.push({ s: 'rough' }); continue; }
      if (p.s !== 'planted') { plots.push({ s: p.s }); continue; }
      if (!own(FARM.CROPS, p.crop) || !Number.isFinite(p.plantedAt) || !Number.isFinite(p.readyAt)) {
        plots.push({ s: 'rough' }); continue;
      }
      plots.push({ s: 'planted', crop: p.crop, plantedAt: p.plantedAt, readyAt: p.readyAt, water: p.water ? 1 : 0, feed: p.feed ? 1 : 0 });
    }
    const room = roomOf(rec.room);
    const healed = { v: this._farmShape(plots, room), beds, plots };
    if (room.some(Boolean)) healed.room = room;
    return healed;
  },

  /* v2.3.3127: written by a newer worker (FARM.V above): never healed, never
     written, never paid from.  Only the worker writes these records, so `v`
     is always a number. */
  _farmNewer(stored) {
    return !!stored && typeof stored === 'object' && Number.isFinite(stored.v) && stored.v > FARM.V;
  },

  async _farmLoad(pid) {
    const stored = await this.state.storage.get('farm:' + pid);
    if (!stored) return { rec: this._farmNew(), fresh: true };
    if (this._farmNewer(stored)) return { rec: null, fresh: false, newer: true };
    return { rec: this._farmHeal(stored), fresh: false };
  },

  /* What the window is sent.  `now` is the worker's clock, so a phone whose
     own clock is wrong still counts down to the right moment (the client
     subtracts its arrival time, never its own idea of the date). */
  _farmView(rec, now, withHouse = false) {
    return {
      ...(withHouse && this._furnishCap() ? { house: { slots: roomOf(rec.room), designs: DESIGNS, timber: TIMBER } } : {}),
      beds: rec.beds,
      now,
      plots: rec.plots.map((p) => (p.s === 'planted'
        ? { s: 'planted', crop: p.crop, plantedAt: p.plantedAt, readyAt: p.readyAt, water: p.water ? 1 : 0, feed: p.feed ? 1 : 0 }
        : { s: p.s })),
    };
  },

  _farmSend(pid, payload) {
    const ws = this._wsBySessionId(pid);
    if (!ws) return;
    try { this._send(ws, { type: 'farm_state', payload }); } catch (e) { /* the farm is saved */ }
  },

  /* v2.3.5920 (card V3, TRAPS §150): the answer to a farm request sent in
     the dying seconds -- nothing done, `dead` ("Could not" in the window) */
  _farmDeadSend(pid, did) {
    this._farmSend(pid, { err: 'dead', did });
  },

  /* A fixed one-minute window per player, in memory.  A deploy resets it,
     which buys a script one more minute at most; a reconnect does not, as it
     is keyed by player id.  v2.3.3127: windows already over are swept once
     the map passes 256 players, so it never grows past the farmers of the
     last minute (it was never pruned, and its comment said a reconnect
     reset it). */
  _farmRateOk(pid) {
    if (!this._farmRate) this._farmRate = new Map();
    const now = Date.now();
    if (this._farmRate.size > 256) {
      for (const [k, w] of this._farmRate) if (now - w.t0 >= 60000) this._farmRate.delete(k);
    }
    let r = this._farmRate.get(pid);
    if (!r || now - r.t0 >= 60000) { r = { t0: now, n: 0 }; this._farmRate.set(pid, r); }
    r.n += 1;
    return r.n <= FARM.MSG_PER_MIN;
  },

  /* v2.3.3127: the player's Farming level as a whole number, 1 at least,
     whatever the record holds -- a first join stores the client's life
     skills as sent (join.js), so a level could be a string or the skill a
     bare number.  A string compared with a crop's level was coerced, and a
     bare number read as 1 by luck. */
  _farmLevel(ps) {
    const s = ps.lifeSkills && ps.lifeSkills.farming;
    const n = Math.floor(Number(s && typeof s === 'object' ? s.level : 1));
    return Number.isFinite(n) && n >= 1 ? n : 1;
  },

  /* Who may farm right now: a live, joined player.  Returns their state. */
  _farmPs(session) {
    if (!session || !session.id) return null;
    const ps = this.playerState[session.id];
    if (!ps || ps.dying || ps.dead || ps.disconnected) return null;
    if (!ps.inventory) ps.inventory = {}; // proto-ok: keys written here come from FARM's own table
    return ps;
  },

  /* Commit a changed farm (and the bag it paid into) as one batch: the farm
     record's put is ISSUED first and _saveRpg's in the same synchronous run,
     no await between -- see the header. */
  _farmCommit(pid, ps, rec) {
    /* v2.3.3131: stamped by what the beds hold NOW -- a plant of a potato
       makes this record a 2, its harvest a 1 again (_farmShape). */
    rec.v = this._farmShape(rec.plots, rec.room);
    const p = this.state.storage.put('farm:' + pid, rec);
    if (p && p.catch) p.catch(() => { /* the next action rewrites the whole record */ });
    if (ps) this._saveRpg(pid, ps);
  },

  async _handleFarmOpen(session, payload) {
    const ps = this._farmPs(session);
    if (!ps) return null;
    // v2.3.7012: reflect the page's optional visit only on this answer.
    // No storage, authority or replay semantics attach to a visit.
    const send = view => {
      const id = payload?.roomVisit;
      if (typeof id === 'string' && WIRE_DOOR.REQ_ID_RE.test(id)) view.roomVisit = id;
      this._farmSend(session.id, view);
    };
    if (this._farmOff()) { send({ err: 'off' }); return null; }
    if (!this._farmRateOk(session.id)) return null;
    const { rec, fresh, newer } = await this._farmLoad(session.id);
    if (newer) { send({ err: 'newer' }); return null; }
    /* The free deed is written the first time it is opened, so the record
       exists from then on (and a second tab sees the same rough beds). */
    if (fresh) this._farmCommit(session.id, null, rec);
    const now = Date.now();
    const view = this._farmView(rec, now, true);
    /* v2.3.3134: and today's order board (farmorders.js) -- null when it is
       switched off, so the window drops a board it was showing (a bed
       action's answer carries no `orders` at all and leaves it be). */
    if (this._farmOrdersForOpen) view.orders = await this._farmOrdersForOpen(session.id, ps, now);
    send(view);
    return view;
  },

  // v2.3.7471: a craft never moves a piece, a move never crafts one.
  // Even a late replay after rearranging cannot spend a second log.
  async _farmRoom(session, ps, op, piece, slot, wood) {
    const pid = session.id;
    const reject = err => this._farmSend(pid, { err, did: { op, n: 0 } });
    if (!this._furnishCap()) return reject('off');
    const design = DESIGNS.find(d => d.id === piece);
    if (!design || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return reject('design');
    if (op === 'furnish' ? !TIMBER.includes(wood) : wood !== undefined) return reject('design');
    const { rec, newer } = await this._farmLoad(pid);
    if (newer) return reject('newer');
    if (ps !== this.playerState[pid] || ps.disconnected || lifeOf(ps) !== LIFE.ALIVE || ps.dead) return reject('dead');
    // The door's centre is (132,504) at player height. Allow the final
    // move packet either side of the prompt. No client position is read.
    if (ps.z !== 'farm_home' || !(Math.hypot(ps.x - 132, ps.y - 504) <= 170)) return reject('home');
    if (this._bagLockedByFight?.(pid)) return reject('fight');
    const slots = roomOf(rec.room);
    const from = slots.indexOf(piece);
    const craft = op === 'furnish';
    let err;
    if (craft) {
      if (from !== -1 || slots[slot]) err = 'occupied';
      else if (bagCount(ps.inventory, wood) < design.cost) err = 'wood';
    } else if (from === -1 || from === slot) err = 'nothing';
    if (!err) {
      if (craft) bagTake(ps.inventory, wood, design.cost, 'farm_furnish');
      else slots[from] = slots[slot];
      slots[slot] = piece;
      rec.room = slots;
      this._farmCommit(pid, craft ? ps : null, rec);
    }
    const view = this._farmView(rec, Date.now(), true);
    view.did = { op, piece, slot, n: err ? 0 : 1 };
    if (err) view.err = err;
    this._farmSend(pid, view);
    if (craft && !err) {
      const ws = this._wsBySessionId(pid);
      if (ws) this._sendPlayerState(ws, pid);
    }
    return view;
  },

  /* farm_act { op, beds: [i, ...], crop? } -- one message for a tap or a
     whole drag across the beds.  Applies the op to every bed it fits and
     skips the rest; answers farm_state with `did` (what happened) or `err`
     (why nothing did). */
  async _handleFarmAct(session, payload) {
    /* v2.3.5920 (card V3, TRAPS §150): a body in its dying seconds farms
       nothing -- as before (_farmPs refuses it, in silence), now answered
       here, where the guard reading each handler for its life read sees it.
       `dead` is a word the window does not know: it says "Could not". */
    const who = session && session.id ? this.playerState[session.id] : null;
    if (who && (lifeOf(who) !== LIFE.ALIVE || who.dead)) { this._farmDeadSend(session.id, { op: payload && own(OPS, payload.op) ? payload.op : null, n: 0 }); return null; }
    const ps = this._farmPs(session);
    if (!ps) return null;
    if (this._farmOff()) { this._farmSend(session.id, { err: 'off' }); return null; }
    if (!this._farmRateOk(session.id)) return null;
    const op = payload && payload.op;
    /* v2.3.7002 (card FRM PR 2): the farm's beds or the town's `spots`
       (farmspots.js), read before the op is judged */
    const rawBeds = payload && payload.beds;
    const rawSpots = payload && payload.spots;
    const piece = payload && payload.piece;
    const slot = payload && payload.slot;
    const wood = payload && payload.wood;
    const cropId = payload && payload.crop;
    if (!own(OPS, op)) return null;
    const furniture = op === 'furnish' || op === 'arrange';
    if (furniture ? (rawBeds !== undefined || rawSpots !== undefined || cropId !== undefined)
      : (piece !== undefined || slot !== undefined || wood !== undefined)) {
      this._farmSend(session.id, { err: 'design', did: { op, n: 0 } });
      return null;
    }
    if (furniture) return this._farmRoom(session, ps, op, piece, slot, wood);
    /* v2.3.3183: seeds and compost don't leave the bag in a fight with a
       player (nomansland.js _bagLockedByFight) */
    if ((op === 'plant' || op === 'feed') && this._bagLockedByFight && this._bagLockedByFight(session.id)) {
      this._farmSend(session.id, { op, err: 'fight' });
      return null;
    }
    /* v2.3.7002: a message naming both lists is dropped, and `fill` is the
       town's alone (a fill of the farm's beds is no message's shape) */
    const town = rawSpots !== undefined;
    if (town ? (rawBeds !== undefined || !Array.isArray(rawSpots)) : (!Array.isArray(rawBeds) || op === 'fill')) return null;
    if (town && this._farmSpotsOff()) { this._farmSend(session.id, { err: 'off' }); return null; }

    /* ═══ v2.3.7002: THE TARGETS FIRST, THEN ONE OP CODE (spec §5) ═══
       Each target is a slot -- `get()` the plot (undefined: a town cell's
       grass), `set(plot)` its one writer (null: grass again), `room()` a
       plot to spare -- resolved from the farm's beds (here) or the town's
       cells (farmspots.js _farmSpotTargets, its checks before any op), so
       the code below plants, waters, feeds and harvests both, and the bag's
       call sites stay one each (bag-door). */
    let tg;
    if (town) {
      tg = await this._farmSpotTargets(session.id, ps, op, rawSpots);
      if (tg.err) { this._farmSend(session.id, { err: tg.err, did: { op, n: 0 } }); return null; }
    } else {
      const { rec, newer } = await this._farmLoad(session.id);
      if (newer) { this._farmSend(session.id, { err: 'newer' }); return null; }
      /* Bed indexes: integers inside this farm, each once, in the order given
         (the order a finger dragged across them -- seeds run out in that
         order).  Sliced first so a forged million-entry array costs nothing. */
      const seen = new Set();
      const beds = [];
      for (const i of rawBeds.slice(0, FARM.MAX_BEDS * 2)) {
        /* Whole numbers only: Number(null) is 0 and Number('2') is 2, and a bed
           the client did not name must never be the one acted on. */
        if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= rec.beds || seen.has(i)) continue;
        seen.add(i); beds.push(i);
      }
      if (!beds.length) return null;
      tg = {
        slots: beds.map((i) => ({ get: () => rec.plots[i], set: (np) => { rec.plots[i] = np; }, room: () => false })),
        why: null,
        commit: (withPs) => this._farmCommit(session.id, withPs, rec),
        view: (at) => this._farmView(rec, at),
        after: null,
      };
    }
    /* v2.3.7009 (card FRM, sitting 80's job 4): asked again after the await
       above (the town's first sector read, or the farm's record): a body
       that began its dying seconds meanwhile farms nothing (TRAPS §150) */
    if (lifeOf(ps) !== LIFE.ALIVE || ps.dead) { this._farmDeadSend(session.id, { op, n: 0 }); return null; }
    const slots = tg.slots;
    const now = Date.now();

    const level = this._farmLevel(ps);
    const did = { op, n: 0 };
    let err = null;

    if (op === 'dig') {
      for (const t of slots) {
        const p = t.get();
        /* v2.3.7002: a town cell's grass is claimed by the dig (farmspots.js
           kept only the mask's cells); a farm bed is never grass */
        if (p === undefined) { if (!t.room()) { err = 'full'; break; } }
        else if (p.s !== 'rough') continue;
        t.set({ s: 'tilled' });
        did.n += 1;
      }
    } else if (op === 'fill') {
      /* v2.3.7002: a town plot that is not planted back to grass, free again */
      for (const t of slots) {
        const p = t.get();
        if (!p || p.s === 'theirs') continue;   /* v2.3.7009: another's (farmspots.js THEIRS) */
        if (p.s === 'planted') { err = 'growing'; continue; }
        t.set(null);
        did.n += 1;
      }
    } else if (op === 'plant') {
      if (!own(FARM.CROPS, cropId)) return null;
      const crop = FARM.CROPS[cropId];
      did.crop = cropId;
      if (level < crop.lvl) {
        err = 'level';
      } else {
        let seeds = Math.floor(Number(ps.inventory[crop.seed]) || 0);
        for (const t of slots) {
          if (t.get().s !== 'tilled') continue;
          if (seeds <= 0) { err = 'no-seeds'; break; }
          seeds -= 1;
          t.set({ s: 'planted', crop: cropId, plantedAt: now, readyAt: now + farmGrowMs(crop, false), water: 0, feed: 0 });
          did.n += 1;
        }
        if (did.n > 0) {
          bagTake(ps.inventory, crop.seed, did.n, 'farm_plant'); /* v2.3.4810: the bag door */
          did.used = { [crop.seed]: did.n };
        }
      }
    } else if (op === 'water') {
      /* Only a crop still growing: watering a ripe one would do nothing.
         Watering re-times the WHOLE crop, so it pays in full whenever it is
         done -- forgetting until later is never punished. */
      for (const t of slots) {
        const p = t.get();
        if (p.s !== 'planted' || p.water || now >= p.readyAt) continue;
        p.water = 1;
        p.readyAt = p.plantedAt + farmGrowMs(FARM.CROPS[p.crop], true);
        t.set(p);   /* v2.3.7002: written back through its slot (a town plot's sector is marked) */
        did.n += 1;
      }
    } else if (op === 'feed') {
      let bags = Math.floor(Number(ps.inventory[FARM.COMPOST]) || 0);
      for (const t of slots) {
        const p = t.get();
        if (p.s !== 'planted' || p.feed) continue;
        if (bags <= 0) { err = 'no-compost'; break; }
        bags -= 1;
        p.feed = 1;
        t.set(p);   /* v2.3.7002: as water's */
        did.n += 1;
      }
      if (did.n > 0) {
        bagTake(ps.inventory, FARM.COMPOST, did.n, 'farm_feed'); /* v2.3.4810: the bag door */
        did.used = { [FARM.COMPOST]: did.n };
      }
    } else if (op === 'harvest') {
      /* v2.3.3127: THE BED FIRST, THEN THE BAG, AND NOTHING BETWEEN THEM AND
         THE COMMIT THAT CAN THROW.  The first cut paid each bed's crops, then
         its Farming XP, then turned the bed back to grass.  `_addLifeSkillXp`
         threw on a life skill stored as a bare number (a first join copied
         the client's as sent: migrations.js healLifeSkillLevels), so the bed
         was never turned and _farmCommit never ran, and the router's catch
         swallowed it all.  The crops stayed in the bag and the bed stayed ripe
         in storage, so the same bed paid again on every message (review
         finding: 1 seed, unbounded carrots).  The bed is the replay guard
         (the header), so it changes before anything is paid, the way
         gathering's node dies before its strike pays.  The XP comes last,
         inside a try: if it fails, the harvest loses its XP but is never
         paid twice. */
      const items = Object.create(null);
      const picked = [];
      for (const t of slots) {
        const p = t.get();
        if (p.s !== 'planted' || now < p.readyAt) continue;
        const crop = FARM.CROPS[p.crop];
        const q = farmYield(crop, !!p.feed);
        t.set({ s: 'rough' });
        items[crop.item] = (items[crop.item] || 0) + q;
        picked.push(crop);
        did.n += 1;
      }
      if (did.n > 0) {
        for (const k of Object.keys(items)) {
          bagGive(ps.inventory, k, items[k], 'farm_harvest'); /* v2.3.4810: the bag door */
        }
        let xp = 0;
        let leveled = false;
        let newLevel = level;
        try {
          /* Per bed, not one lump: the level curve is per level (smelting.js). */
          for (const crop of picked) {
            const res = this._addLifeSkillXp(ps, 'farming', crop.xp);
            if (res.leveled) leveled = true;
            newLevel = res.newLevel;
            xp += crop.xp;
          }
        } catch (e) {
          console.error('[farm] harvest XP for', session.id, e && e.message);
        }
        did.items = { ...items };
        did.xp = xp;
        did.leveled = leveled;
        did.fromLevel = level;
        did.newLevel = newLevel;
      }
    }

    if (did.n > 0) {
      /* dig and water change only the farm; plant, feed and harvest change
         the bag too.  _saveRpg for those three only. */
      const bagChanged = op === 'plant' || op === 'feed' || op === 'harvest';
      /* v2.3.3525: the beds an act touched count for the tour's farm_1
         (quests.js `farm`, its `act`).  A count that moved is on the player,
         so a dig or a water that moved one saves the player as well -- only
         while such a quest is running, so a farmer's every watering is still
         one row. */
      let questMoved = false;
      try { questMoved = !!this._creditQuestObjective(session.id, 'farm', op, null, did.n); } catch (e) { /* a quest must never undo the farm */ }
      tg.commit((bagChanged || questMoved) ? ps : null);
      const view = tg.view(now);
      view.did = did;
      /* e.g. seeds ran out partway through a drag; v2.3.7002: or a town
         cell of the drag skipped (farmspots.js: `taken`, `theirs`, `where`) */
      if (err || tg.why) view.err = err || tg.why;
      this._farmSend(session.id, view);
      if (bagChanged) {
        const ws = this._wsBySessionId(session.id);
        if (ws) this._sendPlayerState(ws, session.id);
      }
      /* v2.3.7002: a town plot's change, to the others in sight */
      if (tg.after) tg.after();
      return view;
    }
    const view = tg.view(now);
    view.err = err || tg.why || 'nothing';
    view.did = did;
    this._farmSend(session.id, view);
    return view;
  },

  /* farm_buy { item, count } -- seeds and compost at the Feed & Seed.  A
     seed is sold only to a farmer who can plant it (the window shows it
     locked), and never part of an order: the whole order or nothing. */
  async _handleFarmBuy(session, payload) {
    /* v2.3.5920 (TRAPS §150): nothing bought in the dying seconds (the
       trap's own counter: a buy the respawn wiped), answered as above */
    const who = session && session.id ? this.playerState[session.id] : null;
    if (who && (lifeOf(who) !== LIFE.ALIVE || who.dead)) { this._farmDeadSend(session.id, { op: 'buy', n: 0 }); return null; }
    const ps = this._farmPs(session);
    if (!ps) return null;
    if (this._farmOff()) { this._farmSend(session.id, { err: 'off' }); return null; }
    if (!this._farmRateOk(session.id)) return null;
    const item = payload && payload.item;
    let price;
    /* v2.3.7003 (card FRM PR 3): the shovel, one whatever `count` asks; a
       second is refused `have` (no gold taken), so the bag never holds two */
    let one = false;
    if (item === FARM.SHOVEL) {
      /* the kill switch: `farmspots: false` stops the sale with the plots (caps.farmspots then unsent) */
      if (this._farmSpotsOff && this._farmSpotsOff()) { this._farmSend(session.id, { err: 'off', did: { op: 'buy', item, n: 0 } }); return null; }
      if (Math.floor(Number(ps.inventory && own(ps.inventory, FARM.SHOVEL) ? ps.inventory[FARM.SHOVEL] : 0) || 0) >= 1) {
        this._farmSend(session.id, { err: 'have', did: { op: 'buy', item, n: 0 } });
        return null;
      }
      price = FARM.SHOVEL_PRICE;
      one = true;
    } else if (item === FARM.COMPOST) {
      price = FARM.COMPOST_PRICE;
    } else if (own(SEED_TO_CROP, item)) {
      const crop = FARM.CROPS[SEED_TO_CROP[item]];
      if (this._farmLevel(ps) < crop.lvl) { this._farmSend(session.id, { err: 'level', did: { op: 'buy', item, n: 0 } }); return null; }
      price = crop.price;
    } else {
      return null;
    }
    const count = one ? 1 : clampInt(payload.count, 1, FARM.BUY_MAX);
    const cost = price * count;
    if ((ps.coins || 0) < cost) { this._farmSend(session.id, { err: 'coins', did: { op: 'buy', item, n: 0 } }); return null; }
    /* One event, live state (the jackpot deposit's shape): the coins and the
       bag change together and _saveRpg writes both. */
    this._goldTake(ps, cost, 'farm_buy'); /* v2.3.4670: the gold door */
    bagGive(ps.inventory, item, count, 'farm_buy'); /* v2.3.4810: the bag door */
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
    const did = { op: 'buy', item, n: count, cost };
    this._farmSend(session.id, { did });
    return did;
  },

  /* On join: if this player has a farm, send it, flagged `login`, so the
     game can say how many beds are ready without the window being opened.
     Never creates the record (a player who has never farmed gets nothing)
     and never throws into the join. */
  async _farmOnJoin(pid) {
    try {
      if (this._farmOff()) return;
      const stored = await this.state.storage.get('farm:' + pid);
      if (!stored || this._farmNewer(stored)) return;
      const view = this._farmView(this._farmHeal(stored), Date.now());
      view.login = true;
      this._farmSend(pid, view);
    } catch (e) { /* a farm that cannot be read never blocks a join */ }
  },
};
