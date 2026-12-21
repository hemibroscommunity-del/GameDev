/* ═══ v2.3.2047: SHOPKEEPER BRO'S STOCK ═══
 *
 * Owner: "Make it so you can buy and sell things from him. His inventory is
 * public so other players who sell monster remains (etc) can see it and buy
 * from him. The more quantity he has of a thing the cheaper he's willing to
 * buy from you."
 *
 * ── WHAT MAKES THIS DIFFERENT FROM THE MARKETPLACE ──
 * market.js is an ORDER BOOK: players set their own prices and trade with each
 * other, and the room only matches and settles. This is a MERCHANT: he has one
 * shared pile of goods, he names the price himself, and the price is a pure
 * function of how much of the thing he is already holding. Two different
 * economies, deliberately -- an order book needs a counterparty and a merchant
 * does not, so the merchant is what makes a slime tooth worth picking up at
 * 3am when nobody else is online.
 *
 * ── THE PRICE RULE, AND WHY IT IS THE WHOLE DESIGN ──
 * The owner's rule ("the more he has of a thing the less he'll pay") is a
 * self-balancing sink and it needs no tuning table to stay sane: the first
 * player to sell a stack of bones gets a good price, the tenth gets very
 * little, and the price recovers as players buy the pile back down. Nobody has
 * to nerf anything by hand when a farm becomes popular.
 *
 * It decays HYPERBOLICALLY (base / (1 + stock/SOFTEN)) rather than linearly:
 * a linear decay hits zero at some stock level and then has to be clamped,
 * which produces a cliff where one more sale is worth nothing. This curve
 * approaches a floor and never reaches it, so there is always a reason to
 * bring one more, just less of one.
 *
 * ONLY THE BUY SIDE DECAYS. What he CHARGES stays flat, which is what makes
 * the pile worth buying from: if his asking price fell with his stock too,
 * a glut would be cheap to buy and cheap to sell and the two would cancel.
 *
 * ── STORAGE ──
 *   shop_stock   {  <itemKey>: qty  }  -- ONE global record, not per item.
 * A bare key rather than a prefix family (precedent: harden_h5_log) because it
 * is read whole on every listing and there is exactly one shopkeeper. It is
 * the same record for everyone, which is the "public inventory" the owner
 * asked for: what you sell him is immediately what someone else can buy.
 *
 * ── SETTLEMENT ──
 * Both sides run as synchronous mutations of the player blob and this record
 * inside ONE Durable Object, under the same input gates as everything else --
 * so, exactly as market.js documents for its placement path, there is no
 * cross-object window to journal an opId against. The authoritative
 * player_state echo is the tiebreaker (handoff rule 20).
 */

import { SHOP_ITEMS, DIEGO_SHELF, DISHES, QUEST_REWARDS } from './data.js';   /* v2.3.2063: his staple shelf; v2.3.3130: his shelf is DIEGO_SHELF, and no dish; v2.3.3316: the quests that give the tools */
import { FARM_SHOP_BASE } from './farm.js';   /* v2.3.3127: seeds, crops and compost */
import { bagGive, bagSet, bagTake, bagCount } from './bag.js'; /* v2.3.4810: the bag door; v2.3.4900: + bagTake, bagCount (the sale) */
import { stashGive } from './stash.js';   /* v2.3.6800: the stashes' door (the shield he sells) */
import { questShieldMint } from './quests.js';   /* v2.3.6800: the one mint of a quest's shield */

/* ═══ v2.3.2063: THE THINGS HE ALWAYS HAS ═══
 *
 * Owner: "These potions should be purchasable there" -- there being
 * Shopkeeper Bro, not the vendor building.
 *
 * A STAPLE is not part of the pile, and the distinction is the whole reason
 * this is a separate list. The pile is public and player-driven: what someone
 * sells him is what you can buy, and his offer decays as it grows. Nobody can
 * sell him a potion, so a potion in the pile would be a finite stock that
 * drains once and never refills -- the shelf would work for a week and then
 * quietly stop selling potions forever. Staples sit outside that: fixed
 * price, always available, no decay, and buying one never moves the pile.
 *
 * THE ITEMS ARE THE VENDOR'S OWN, read out of SHOP_ITEMS rather than
 * re-listed, so the two shelves cannot drift into selling the same potion at
 * two prices with two effects. That table is already the one the server
 * applies effects from and the one mirror-audit pins the client against.
 *
 * BOUGHT ONE AT A TIME, because what you get is an EFFECT and only one runs
 * at a time (owner: "Only 1 effect active at a time though") -- so a stack of
 * five would charge for five and give you one. The quantity stepper is hidden
 * for staples in the drawer for the same reason. */
/* v2.3.3130: the shelf is DIEGO_SHELF (data.js), not the whole of SHOP_ITEMS:
   the three tonics are brewed at the Cookhouse now and he no longer sells
   them (the farming plan's "Diego keeps his staples and loses his tonics"). */
export function shopStaples() {
  return DIEGO_SHELF.filter((id) => Object.prototype.hasOwnProperty.call(SHOP_ITEMS, id)).map((id) => ({
    key: id,
    cost: Math.max(1, Math.floor(SHOP_ITEMS[id].cost)),
  }));
}
export function isShopStaple(key) {
  return typeof key === 'string' && DIEGO_SHELF.includes(key) && Object.prototype.hasOwnProperty.call(SHOP_ITEMS, key);
}
/* v2.3.3130: ...and what he never BUYS is still every SHOP_ITEMS key.  The
   tonics left his shelf, not his rule: a bottle sold into the pile would turn
   up for sale on it again, the shelf he just stopped selling them on, and his
   pile pricing would make a brewer's three herbs worth more as a bottle sold
   to him than as herbs -- a faucet the farm would open.  They trade between
   players (the auction house, a trade) instead. */
export function isShopPotion(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(SHOP_ITEMS, key);
}

/* v2.3.3130: ...and he buys no Cookhouse DISH (DISHES) either.  The first cut
   paid a dish its herbs' worth (the sum of their bases), which held only at
   equal piles: a dish has a pile of its own, starting at the top of his curve
   while its herbs' piles sit low.  With 400 Rock Vine and 400 Cloudpetal in
   his piles, ten of each sold as herbs paid 30 coins and cooked into ten Root
   Stews paid 315 (found by the review) -- the faucet at his counter the price
   was meant to rule out, and the tonics' reason above.  Food is for eating,
   giving and the auction house. */
export function isCookhouseDish(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(DISHES, key);
}
/* v2.3.3132: ...and no COOKED FOOD at all.  Owner: "I want food and drink to
   come exclusively from farming and recipes."  A cooked fish he bought would
   go back on his shelf, food from his counter; and the six cooked trout every
   world's pile started with (SEED, below) came from nowhere.  So cooked fish
   go the dishes' way -- eaten, given, or sold on the auction house.  He still
   buys the RAW fish (fish_), as he buys the crops. */
export function isCookedFood(key) {
  return typeof key === 'string' && /^cooked/i.test(key);
}
/* What he neither buys nor sells out of his pile: the tonics, the dishes and
   cooked food -- since v2.3.3132, everything you eat or drink. */
function heWontTrade(key) {
  return isShopPotion(key) || isCookhouseDish(key) || isCookedFood(key);
}

/* ═══ v2.3.3316: A LOST TOOL, BOUGHT BACK ═══
 *
 * A death in No man's land takes the whole bag now, the axe, the rod and the
 * pickaxe with it (nomansland.js).  Asked whether they should go, the owner
 * chose "Drop them, sell replacements": "the General Store sells a
 * replacement to anyone who already earned that tool from the quest".  Diego
 * keeps the General Store's counter, and his window opens as you walk up to
 * its door, so they are on his shelf.
 *
 * WHO MAY BUY ONE: a player the quest GAVE that tool -- read off the shipped
 * quest table the way the quests pay it: a tool in a quest's `grantOnAccept`
 * once the quest is accepted (life_1's axe and rod), its turn-in `item` once
 * it is turned in (life_1's pickaxe) -- who holds NONE in the bag: a
 * replacement, never a second.  So gathering stays behind the Mayor's quest
 * (v2.3.1680, the owner's "gate ... behind a mayor bro quest"), and a quest
 * skipped buys nothing.
 *
 * ONE AT A TIME, at a flat price (TOOL_SHELF, one number a tool), and he
 * never buys one back: the tools stay out of SHOP.BASE (v2.3.3184 found "a
 * quest's pickaxe skipped the quest" at the old default price), so a tool
 * taken from a dead player is no gold at his counter.
 *
 * On his shelf as `tool: true` with no count -- not as a staple, which an
 * older game would sell as "Always in stock" -- so only a game that knows the
 * row shows it; the LIST is everyone's (it is broadcast after every sale), so
 * whether YOU may buy is the quote's to say (_shopQuote's `ps`: `why`).
 * Kill switch: the live flag `toolshop: false` takes them off the shelf and
 * refuses every buy.
 */
export const TOOL_SHELF = Object.freeze({
  woodcutting_axe: 100,
  fishing_pole: 100,
  mining_pickaxe: 100,
});
export function isToolKey(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(TOOL_SHELF, key);
}
/* Did a quest give the player with quest states `quests` the tool `key`? */
export function toolEarned(quests, key) {
  if (!quests || typeof quests !== 'object' || !isToolKey(key)) return false;
  for (const qid of Object.keys(QUEST_REWARDS)) {
    const r = QUEST_REWARDS[qid];
    if (!r) continue;
    const st = Object.prototype.hasOwnProperty.call(quests, qid) ? quests[qid] : null;
    const onAccept = Array.isArray(r.grantOnAccept) && r.grantOnAccept.some((it) => it && it.kind === 'inv' && it.key === key);
    if (onAccept && (st === 'active' || st === 'turnedIn')) return true;
    const onTurnIn = !!(r.item && r.item.kind === 'inv' && r.item.key === key);
    if (onTurnIn && st === 'turnedIn') return true;
  }
  return false;
}

/* ═══ v2.3.6800 (card SHOP): A LOST SHIELD, BOUGHT BACK ═══
 *
 * The owner, 2026-11-26: "make the store keeper sell shield I lost mine".
 * A player's only first shield is the Pine Shield tut_1 mints on accept
 * (data.js; quests.js questShieldMint) and nothing crafts one, so a shield
 * lost to No man's land, listed at the auction house or cut by the join's
 * cap left no way back.  Diego sells it as the tools are sold (above): ONE,
 * at a flat price, a REPLACEMENT to a player a quest gave one who owns none.
 *
 * WHO MAY BUY ONE (shieldWhyNot, pure, so a suite calls it): a quest gave
 * the player a shield -- read off the shipped quest table as toolEarned
 * reads a tool (a shield in `grantOnAccept` once accepted, a turn-in `item`
 * once turned in) -- and they own NONE: nothing on the arm (`ps.shield`) and
 * nothing in the bag (`ps.shieldStash`).  A shield of theirs LISTED at the
 * auction house is in escrow, owned by neither list, so by the tools' own
 * rule (what you hold, not what you might get back) it does not count: a
 * second Pine Shield for 100 burnt coins.  No hole: no road pays coins for
 * a shield (the shop buys none), and it is always the tier-1 piece.
 *
 * WHAT: the very piece tut_1 mints (SHIELD_ITEM is read off its row, the
 * shape made by questShieldMint), its provenance row stamped 'shop' as the
 * quest's is stamped 'quest'.  WHERE: into the BAG, through the stashes'
 * door (road `shop_shield`) -- where the quest's piece ends up too: the
 * worker puts that one on `ps.shield` and the phone moves it to the bag and
 * says the arm is empty (wsClient.js, shieldwear.js).  `shop_result` carries
 * the piece (`shield`), and the panel adds it to the phone's copy of the bag.
 * v2.3.6800 (sitting 71's hold, mended): a lost `shop_result` no longer
 * loses the piece: the phone adds, by id, every shield the worker holds for
 * it (`player_state.shieldStash`; a "have" quote's or refusal's `held`,
 * shieldHeld below; src/game/shieldAdopt.js).
 *
 * Reasons, in lower case as the tools' are: 'off' (switched off), 'have'
 * (owns one), 'quest' (not yet given one), and at the buy 'coins' (short).
 * Cap `shieldshop`; kill switch: the live flag `shieldshop: false` takes it
 * off the shelf and refuses every buy (present and false is off).
 */
/* the refusals a tool and the shield share, in Diego's words (written once:
   the player-words census, docs/specs/player-words.md) */
const SAY_HAVE = 'You already have one';
const SAY_QUEST = "Mayor Bro's quest gives you your first one";
const SAY_NONE = "He hasn't got any";
const SAY_POOR = 'Not enough coins';
export const SHIELD_KEY = 'pine_shield';
export const SHIELD_PRICE = 100;   /* the tools' price (TOOL_SHELF), burnt */
export function isShieldKey(key) { return key === SHIELD_KEY; }
/* The quest table's shield row that the shop sells: tut_1's Pine Shield (the
   first shield row a quest gives, in the table's order). */
export const SHIELD_ITEM = (() => {
  for (const qid of Object.keys(QUEST_REWARDS)) {
    const r = QUEST_REWARDS[qid];
    const rows = [...(r && Array.isArray(r.grantOnAccept) ? r.grantOnAccept : []), ...(r && r.item ? [r.item] : [])];
    const it = rows.find((x) => x && x.kind === 'shield');
    if (it) return Object.freeze({ ...it });
  }
  return null;
})();
/* Did a quest give the player with quest states `quests` a shield? */
export function shieldEarned(quests) {
  if (!quests || typeof quests !== 'object') return false;
  for (const qid of Object.keys(QUEST_REWARDS)) {
    const r = QUEST_REWARDS[qid];
    if (!r) continue;
    const st = Object.prototype.hasOwnProperty.call(quests, qid) ? quests[qid] : null;
    const onAccept = Array.isArray(r.grantOnAccept) && r.grantOnAccept.some((it) => it && it.kind === 'shield');
    if (onAccept && (st === 'active' || st === 'turnedIn')) return true;
    if (r.item && r.item.kind === 'shield' && st === 'turnedIn') return true;
  }
  return false;
}
/* Why he will not sell the player `ps` a shield, or null if he will.  `off`:
   the switch is thrown.  Both places a shield is owned are read: the arm AND
   the bag. */
export function shieldWhyNot(ps, off) {
  if (off || !ps || !SHIELD_ITEM) return 'off';
  if (ps.shield) return 'have';
  if (Array.isArray(ps.shieldStash) && ps.shieldStash.length > 0) return 'have';
  if (!shieldEarned(ps._quests)) return 'quest';
  return null;
}
/* v2.3.6800 (the mend of sitting 71's hold): the recorded shields the worker
   holds for `ps` -- on the arm and in the bag, each with its id -- that a
   shield's "have" quote and refusal carry as `held`, so a phone that lost
   its copy (a `shop_result` it never got) sees the one it paid for instead
   of a row it may not buy (src/game/shieldAdopt.js adds them by id).  The
   worker's own pieces only, never a copy of the message's; at most the
   stash's cap (gearstash.js), and none without an id (the phone cannot tell
   it from its twin). */
export const SHIELD_HELD_MAX = 48;
export function shieldHeld(ps) {
  const out = [];
  if (!ps) return out;
  const recorded = (p) => !!(p && typeof p === 'object' && typeof p.gid === 'string' && p.gid);
  /* copies, read only: the answer never holds the worker's own pieces */
  if (recorded(ps.shield)) out.push({ ...ps.shield });
  for (const p of Array.isArray(ps.shieldStash) ? ps.shieldStash : []) {
    if (out.length >= SHIELD_HELD_MAX) break;
    if (recorded(p)) out.push({ ...p });
  }
  return out;
}

export const SHOP_FISH_MULT = Object.freeze({ albino: 5, large: 10 });

export const SHOP = {
  /* Coins he pays for the FIRST unit of something he has none of, before the
     stock decay applies. Keyed by a family SUBSTRING of the inventory key,
     because the game mints keys like `wood_pine_log`, `slime-remnants` and
     `shard_ember` -- matching on family means a new tier or a new monster is
     priced sensibly on the day it ships rather than falling to the default
     and looking broken.
     THESE ARE THE GAME'S REAL KEYS. The first cut of this table priced
     `bone`, `hide`, `tooth`, `claw`, `pelt` and `feather` -- none of which
     exist in this game. Every one of them would have matched nothing and every
     real item would have fallen to BASE_DEFAULT, so the whole table would have
     been decoration and every price identical. Read out of remnantInvKey
     (monsterVariants.js), _harvestInvKey (gathering.js), ZONE_SHARDS
     (shards.js) and the legacy SHOP_PRICES, rather than imagined. */
  /* The numbers are large enough for the DECAY TO BE VISIBLE, which is not a
     cosmetic concern -- it is the owner's whole rule. The first cut priced a
     bone at 6, which made his opening offer 3 and put him on the 1-coin floor
     after a dozen of them: the curve existed in the arithmetic and was
     invisible in the game, because there is nothing between 3 and 1 to fall
     through. Measured, not guessed -- the suite asserts the offer at an empty
     pile is meaningfully above the offer at a full one, and that is what
     caught it.
     Scale check against the rest of the economy: a player starts with 75
     coins and the daily reward is 25, so a bone at 24 makes an afternoon of
     hunting worth a few hundred -- and the decay is what stops the tenth
     afternoon being worth as much as the first. */
  BASE: {
    /* Monster remains. remnantInvKey (src/data/monsterVariants.js) resolves
       every variant down to a handful of these, so matching on 'remnants'
       covers slime-remnants, skeleton-remnants and fire-goblin-remnants at
       once -- and covers whatever the next monster resolves to on the day it
       ships, which is the point of matching on family rather than on a list. */
    remnants: 18, snowman: 26,
    /* Other Frozen Shore remains retain the snowman's original value. */
    'm009-remnants': 26, 'm011-remnants': 26, 'm012-remnants': 26,
    /* Gathered materials. The keys are built as <resType>_<name> by
       gathering.js _harvestInvKey, so these three prefixes catch every tier
       of every node: wood_pine_log, ore_copper, fish_trout and their
       successors. */
    ore_: 40, wood_: 24, fish_: 28,
    /* v2.3.2822: smelted bars (smelting.js). Five ore go into one, so a bar
       is priced above the five ore it cost (5 x 40 = 200) -- smelting before
       selling is worth a little, never a loss.
       v2.3.3981: ONE ore goes into one (the owner's one-to-one), so 48: the
       ore's 40 and the same fifth on top (240 / 200).  At 240 a 40-coin ore
       became a 240-coin bar -- buy his ore, smelt, sell him the bar (120) --
       a gold tap.  He pays 24 for a bar and asks 48, the ore 20 and 40:
       smelting before selling still earns a little, and buying ore to sell
       him bars loses.  `onetoone: false` puts back 240 (FIVE_TO_ONE below). */
    bar_: 48,
    /* v2.3.3141: the essences salvaging a Rare, Elite or Godly piece leaves
       (salvage.js).  Each turns a plain piece of its metal into its grade --
       a rare weapon hits 1.3x, an elite 1.75x, a godly 5x (data.js
       QUALITY_GRADES) -- and he SELLS what he buys, so a low price here would
       be gold turned into grades at his counter.  Priced as the grade is
       worth, not as the bars are: he pays half (750 / 4,000 / 125,000), the
       auction house sets the real price.  The longest family wins, so these
       three beat any shorter match. */
    essence_rare_: 1500, essence_elite_: 8000, essence_godly_: 250000,
    /* v2.3.3139: hardened wood (hardenedwood.js), the bar's twin: five logs go
       into one, so it is priced above the five logs it cost (5 x 24 = 120) by
       the bar's margin -- hardening before selling is worth a little, never a
       loss.  Its keys are `hardened_<tier>`, never `wood_`, so no log price
       reaches it.
       v2.3.3981: one log goes into one, so 29: the log's 24 and the bar's
       fifth on top (28.8, rounded up).  He pays 14 and asks 29, a log 12 and
       24 -- the same rule as the bar's.  `onetoone: false` puts back 144. */
    hardened_: 29,
    /* Longer than 'fish_', so the longest-match rule below prefers it: a
       cooked fish is worth more than the raw one it came from. */
    cooked_fish: 45,
    /* Zone shards (ZONE_SHARDS, all 'shard_<zone>'). Rare -- one roll per
       kill -- so they are worth an order more than the remains beside them. */
    shard_: 110,
    /* v2.3.2055: the vendor building's consumables, priced at THEIR OWN COST
       (SHOP_ITEMS, server/src/data.js). Without these they all fell to
       BASE_DEFAULT and he offered a flat 10g for a 35g tonic and a 12g salt
       alike -- not an exploit, since his half-of-cost spread keeps every one
       a loss to flip, but flat pricing that makes the expensive thing feel
       worthless. Lowercased-exact: the keys are camelCase, and 'whetstone'
       is caught by no family rule at all. */
    whetstone: 35, manashard: 18, staminasalts: 12, basictrap: 20, cookedminnow: 8,
    /* The legacy town shop's own keys, priced in the same family so the two
       cannot disagree about what a slime is worth while they both exist. */
    slime: 14, bat: 16, skeleton: 22, crab: 16, golem: 40,
    logs: 20, rawfish: 20, cookedfish: 34, rarefish: 90,
    /* v2.3.3127: everything the farm sells or grows (farm.js FARM_SHOP_BASE).
       Without these every farm key fell to BASE_DEFAULT and he paid 10 for a
       2-coin seed -- buy at the Feed & Seed, sell to him, repeat: a faucet the
       size of a tap.  A seed is worth its Feed & Seed price and compost its
       own, so his half-price spread makes reselling one a loss; a crop is worth
       the plan's value (docs/FARMING-PLAN.md), a carrot 8 and a Cloudpetal 40,
       and his pile's decay does the rest. */
    ...FARM_SHOP_BASE,
    /* v2.3.3184: three keys that were priced only by the old 20-coin default
       (below) and are worth selling to him, kept at exactly that price: the
       rare gem has no other use yet (a drop and a season reward), a box trap
       is made from one log, burnt dust is a burnt fish's leftovers. */
    /* v2.3.3516: the Rare Gem cuts into any of the eight elemental gems now
       (shardcrack.js gem_combine {rare}; the gem plan's decision 6), so it is
       worth one: at 20 he would sell one for 20 that the Gem Works turns into
       a gem he pays 2,000 for. */
    rare_gem: 4000, trap_box: 20, burnt_dust: 20,
    /* ═══ v2.3.3516: GEMS ARE BAG ITEMS (gems.js; the gem plan) ═══
       A raw gem is about ten shards' worth (a shard holds one 1 time in 10,
       shardcrack.js) and an elemental gem three raw gems, so each is priced
       above what went into it (10 x 110 = 1,100; 3 x 1,200 = 3,600): cracking
       and combining never lose money against selling the shards.  He pays half
       (600, 2,000) and sells what he buys.  The longest family wins, so
       'gem_raw_' beats 'gem_' for a raw gem. */
    gem_raw_: 1200, gem_: 4000,
  },
  /* v2.3.3184: NO LONGER USED -- a key with no family has no price, and he
     neither buys nor sells it (_shopBaseValue returns null).  It priced
     everything unknown at 20 (he paid 10): a golden ticket bought back for
     20 was one of the contest's ten capes, a quest's pickaxe skipped the
     quest, the old daily chest paid more to open than 20.  Kept as the
     number the three keys above were held to. */
  BASE_DEFAULT: 20,
  /* v2.3.3981: the two families' prices while `onetoone: false` brings back
     five ore a bar and five logs a hardened wood (smelting.js _oneToOneOff):
     the prices they had until v2.3.3981, priced on five raw items each.
     _shopBaseValue lays these over BASE, so a bar is never sold at its
     one-to-one price while it costs five ore to make, nor bought at its
     five-to-one price while it costs one. */
  FIVE_TO_ONE: { bar_: 240, hardened_: 144 },
  /* He buys at half his asking price before decay -- the ordinary shopkeeper
     spread, and the thing that stops buy-then-sell-back being a money loop. */
  BUY_RATE: 0.5,
  /* How many of a thing he needs before his offer HALVES. Big enough that the
     curve still has somewhere to fall at a realistic pile size: at 12 the
     offer reached the 1-coin floor by about a hundred units, and past that
     point buying the pile back down could not raise the price again because
     it was already floored -- the rule silently stopped working at exactly the
     stock levels a popular farm produces. Caught by the assertion that
     draining a pile raises the next offer, which is the half of the owner's
     rule that is easy to forget to check.
     At 40, on an 18-coin item: 9 coins at an empty pile, 7 after ten sold,
     4 after forty, 2 after a hundred. Visible movement across the range a
     player actually generates, and still above the floor. */
  SOFTEN: 40,
  /* He never offers zero: a price of 0 reads as "broken", not as "worthless",
     and an item you cannot give away clutters a bag forever. */
  MIN_BUY: 1,
  /* A ceiling per item so one player cannot grind his pile into millions of
     units and make the listing unreadable. At the cap he stops buying and
     says so, rather than silently paying the minimum. */
  MAX_STOCK: 999,
  /* Most a player can move in one action, so a fat-fingered quantity cannot
     empty a bag or a purse in a single tap. */
  MAX_QTY_PER_OP: 100,

  /* ═══ v2.3.2053: WHAT HE HAS ON HIM WHEN THE WORLD IS NEW ═══
   * Owner: "I don't have any use for those items yet you can remove them...
   * He's mainly there to buy extra remnants from the players. So actually his
   * inventory can just start with a few cooked fish."
   *
   * v2.3.2051 gave him the retired town shop's three consumables as
   * always-in-stock staples, on the reasoning that shop was their only source.
   * That was over-cautious: the VENDOR BUILDING (VendorPanel) still sells
   * whetstones at 35g and they still carry their dmgBuff effect
   * (server/src/data.js), so that one was never at risk. Traps and antidotes
   * genuinely were only in the retired shop -- and the owner does not want
   * them, so they go rather than being preserved for their own sake.
   *
   * A SEED, NOT A STAPLE. The distinction matters: a staple never runs out and
   * has no price movement, which made him a vending machine. These are just
   * stock, priced by the same decay as everything else, and when players buy
   * them they are gone. He is a man who buys remains and happens to have had
   * lunch on him, not a shop with a permanent shelf.
   *
   * Written ONCE, on the first read of a world that has never had a pile. A
   * pile that has been emptied is a written record of {}, which is not the
   * same as no record -- so clearing him out does not quietly restock him. */
  /* v2.3.3132: nothing.  Food comes only from farming and recipes (owner,
     isCookedFood above), and a world's pile that already took its six trout
     keeps them out of sight: heWontTrade lists and sells no cooked fish. */
  SEED: {},
};

/* v2.3.3184: does family `pre` (a SHOP.BASE key) price the lower-cased key
   `k`?  As a family, never as any piece of the name: the key itself; a family
   ending in '_' as the key's start (ore_, bar_, shard_, hardened_,
   essence_godly_ ...); a whole name continued with '_' (cooked_fish ->
   cooked_fish_trout); or a monster's remains, '-' + family at the end
   (remnants -> slime-remnants).  Every key the game mints is priced exactly
   as the old substring rule priced it (shop suite §25). */
export function shopFamilyMatch(k, pre) {
  if (k === pre) return true;
  if (pre.endsWith('_')) return k.startsWith(pre);
  return k.startsWith(pre + '_') || k.endsWith('-' + pre);
}

export const shopMethods = {
  /** One event to one player, by session id. Mirrors _sendInboxDelivered:
   *  a dead socket is not an error here -- the stock and the coins are
   *  already committed, and the next shop_list rebuilds the view. */
  /* v2.3.3316: the tool shelf's kill switch (live flag `toolshop: false`) */
  _toolShopOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'toolshop') && !f.toolshop);
  },
  /* v2.3.6800: the shield's kill switch (live flag `shieldshop: false`; present and false is off) */
  _shieldShopOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'shieldshop') && !f.shieldshop);
  },

  /* v2.3.3316: why he will not sell this player that tool, or null if he
     will: 'off' (not on his shelf), 'have' (one is in the bag), 'quest' (no
     quest gave them one yet) */
  _toolWhyNot(ps, key) {
    if (!isToolKey(key) || this._toolShopOff() || !ps) return 'off';
    const inv = ps.inventory;
    const have = inv && Object.prototype.hasOwnProperty.call(inv, key) ? Math.floor(Number(inv[key]) || 0) : 0;
    if (have > 0) return 'have';
    if (!toolEarned(ps._quests, key)) return 'quest';
    return null;
  },

  _shopSend(playerId, type, payload) {
    const ws = this._wsBySessionId(playerId);
    if (!ws) return;
    try { this._send(ws, { type, payload }); } catch (e) { /* dead socket */ }
  },

  /** Base worth of one unit, by longest matching family. Longest wins
   *  so a specific key beats a general one when both would match.
   *  v2.3.3184: a family matches AS A FAMILY (shopFamilyMatch), never as any
   *  piece of the name -- it was `k.indexOf(pre) !== -1`, so a key merely
   *  CONTAINING `essence_godly_` priced at 250,000 and `crowbar_` as a bar --
   *  and a key no family matches has NO price: null, and he neither buys nor
   *  sells it (it fell to BASE_DEFAULT's 20). */
  _shopBaseValue(key) {
    if (typeof key !== 'string' || !key) return null;
    const k = key.toLowerCase();
    let best = 0, val = null, fam = null;
    for (const pre in SHOP.BASE) {
      if (pre.length > best && shopFamilyMatch(k, pre)) { best = pre.length; val = SHOP.BASE[pre]; fam = pre; }
    }
    /* v2.3.3981: the five-to-one prices while the switch is off */
    if (fam && Object.prototype.hasOwnProperty.call(SHOP.FIVE_TO_ONE, fam)
      && typeof this._oneToOneOff === 'function' && this._oneToOneOff()) val = SHOP.FIVE_TO_ONE[fam];
    /* v2.3.4036: a rare fish (fishlog.js) is worth more than its plain twin:
       an albino x5, a large one x10 (the lane's decision) -- he still pays
       half and sells what he buys, so a flip is a loss as ever */
    if (val != null && /^(cooked_)?fish_[a-z]+_(albino|large)$/.test(k)) val *= SHOP_FISH_MULT[k.slice(k.lastIndexOf('_') + 1)];
    return val;
  },

  /** What he PAYS for one more unit, given how many he already holds.
   *  The decay is the owner's rule; see the module note for why it is
   *  hyperbolic rather than linear.  v2.3.3184: 0 for a key with no price
   *  (its callers refuse it first). */
  _shopBuyRaw(key, stock) {
    const base = this._shopBaseValue(key);
    if (base == null) return 0;
    const held = Math.max(0, Number(stock) || 0);
    return (base * SHOP.BUY_RATE) / (1 + held / SHOP.SOFTEN);
  },
  _shopBuyPrice(key, stock) {
    return Math.max(SHOP.MIN_BUY, Math.floor(this._shopBuyRaw(key, stock)));
  },

  /** What he CHARGES for one unit. Flat -- see the module note.
   *  v2.3.3184: 0 for a key with no price (its callers refuse it first). */
  _shopSellPrice(key) {
    const base = this._shopBaseValue(key);
    return base == null ? 0 : Math.max(1, Math.ceil(base));
  },

  async _shopStock() {
    /* Object.create(null): the keys are inventory ids that originate from
       clients, and a plain {} silently no-ops on '__proto__' (CLAUDE.md rule
       4 -- three incidents in one day). */
    let raw = await this.state.storage.get('shop_stock');
    /* UNDEFINED, not falsy: a pile players have emptied is a stored {}, and
       treating that as "never seeded" would restock him every time someone
       cleared him out. See SHOP.SEED. */
    if (raw === undefined) {
      raw = { ...SHOP.SEED };
      await this.state.storage.put('shop_stock', raw);
    }
    const out = Object.create(null);
    for (const k in raw) {
      const n = Math.floor(Number(raw[k]) || 0);
      if (n > 0) out[k] = n;
    }
    return out;
  },

  async _shopSaveStock(stock) {
    const clean = {};
    for (const k in stock) {
      const n = Math.floor(Number(stock[k]) || 0);
      if (n > 0) clean[k] = Math.min(SHOP.MAX_STOCK, n);
    }
    await this.state.storage.put('shop_stock', clean);
  },

  /** The public listing: every line carries BOTH prices, because a player
   *  deciding whether to sell needs to see what he is already holding -- that
   *  is the number that sets their offer. */
  /** @param keys optional item keys the asking player is CARRYING. He quotes
   *  for those too, at qty 0.
   *
   *  Without this the panel showed a bare "Sell" with no number on anything
   *  he did not already hold -- which is the commonest case by far, since the
   *  whole point of him is selling him something new. The client cannot fill
   *  that number in itself (it computes no prices, deliberately), so the ask
   *  has to carry the keys and the answer has to carry the quotes. */
  async _shopList(keys) {
    const stock = await this._shopStock();
    const items = [];
    /* v2.3.2063: HIS STAPLES LEAD THE SHELF. They are the things he always
       has, so they never move and they are where a player looks first. `qty`
       is null rather than a number -- the drawer draws no count badge for
       them, because "6" on a potion he can never run out of is a lie. */
    for (const st of shopStaples()) {
      items.push({ key: st.key, qty: null, staple: true,
        buy: 0,          /* he does not buy his own stock back */
        base: 0,
        sell: st.cost, full: false });
    }
    /* v2.3.3316: the tools he sells back (TOOL_SHELF) -- the same row for
       everyone; whether you may buy one is your quote's to say */
    if (!this._toolShopOff()) {
      for (const k of Object.keys(TOOL_SHELF)) {
        items.push({ key: k, qty: null, tool: true, buy: 0, base: 0, sell: TOOL_SHELF[k], full: false });
      }
    }
    /* v2.3.6800: the Pine Shield he sells back -- the same row for everyone,
       as a tool's; whether you may buy it is your quote's to say.  `shield:
       true` and no count, so only a game that knows the row shows it. */
    if (!this._shieldShopOff() && SHIELD_ITEM) {
      items.push({ key: SHIELD_KEY, qty: null, shield: true, name: SHIELD_ITEM.name, buy: 0, base: 0, sell: SHIELD_PRICE, full: false });
    }
    if (Array.isArray(keys)) {
      /* Bounded and type-checked: this list arrives from a client. 60 is well
         past a full bag and far short of anything worth flooding us with. */
      const seen = Object.create(null);   /* CLAUDE.md rule 4 */
      for (const k of keys.slice(0, 60)) {
        if (typeof k !== 'string' || !k || k.length > 64) continue;
        if (seen[k] || stock[k]) continue;      /* held keys are listed below */
        if (heWontTrade(k)) continue;          /* v2.3.2063: already on the shelf above; v2.3.3130: or a potion or dish he never buys */
        if (this._shopBaseValue(k) == null) continue;   /* v2.3.3184: nor anything he has no price for */
        seen[k] = 1;
        items.push({ key: k, qty: 0, buy: this._shopBuyPrice(k, 0),
          base: this._shopBuyPrice(k, 0),
          sell: this._shopSellPrice(k), full: false, quote: true });
      }
    }
    for (const k in stock) {
      /* v2.3.3130: never a potion from the pile -- a tonic sold into it before
         his staples existed would otherwise be back on the shelf he stopped
         selling them from (found by the review) -- nor a dish. */
      if (heWontTrade(k)) continue;
      /* v2.3.3184: nor anything he has no price for -- a pile that took
         golden tickets or quest tools in at the old 20-coin default keeps
         them, unsold */
      if (this._shopBaseValue(k) == null) continue;
      items.push({
        key: k,
        qty: stock[k],
        buy: this._shopBuyPrice(k, stock[k]),    /* he pays you this */
        /* v2.3.2059: what he WOULD pay with an empty pile. The bag's per-slot
           quote shows an arrow -- "he is paying under the odds for this" vs
           "he wants this" -- and the only honest way to draw it is to compare
           against a number the SERVER computed. Deriving the baseline on the
           client would mean shipping a copy of the price table, which is the
           one thing this whole feature is built to avoid. */
        base: this._shopBuyPrice(k, 0),
        sell: this._shopSellPrice(k),            /* you pay him this */
        full: stock[k] >= SHOP.MAX_STOCK,
      });
    }
    /* v2.3.2063: staples first, THEN the pile by size. Sorting them together
       would have compared `null` against a number -- b.qty - a.qty is NaN for
       every staple, which is not "sorts last", it is an inconsistent
       comparator and the order it produces is undefined. They lead by intent
       anyway: they are the shelf that is always there. */
    /* v2.3.3316: ...then his tools, then the pile -- by rank, so a row with
       no count is never compared by count */
    const rank = (i) => (i.staple ? 0 : (i.tool || i.shield) ? 1 : 2);   /* v2.3.6800: the shield beside the tools */
    items.sort((a, b) => {
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (rank(a) < 2) return a.key.localeCompare(b.key);
      return b.qty - a.qty || a.key.localeCompare(b.key);
    });
    return { ok: true, items, settled: true };
  },

  /** What a whole STACK is worth, without moving anything.
   *
   *  The panel needs this because a stack is not unit-price times N: his offer
   *  decays as the pile grows, so selling ten is worth less than ten times the
   *  first one. The client cannot work that out -- it holds no price table,
   *  deliberately -- and multiplying the unit price on screen would show a
   *  number the settlement then disagrees with, which is the one thing a shop
   *  must never do.
   *
   *  Walks the same per-unit loop the real sale does rather than a closed form,
   *  so the quote and the settlement cannot drift apart: if one is wrong they
   *  are both wrong in the same direction, and the test that compares them
   *  catches it. */
  /* v2.3.3316: `ps`, the asking player, for a tool's quote (whether he will
     sell you one is yours alone: _toolWhyNot) */
  async _shopQuote(key, qty, mode, ps) {
    if (typeof key !== 'string' || !key) return { ok: false, error: 'Bad request' };
    const want = Math.floor(Number(qty) || 0);
    if (!(want >= 1 && want <= SHOP.MAX_QTY_PER_OP)) return { ok: false, error: 'Bad quantity' };
    /* a tool is one at a time; `why` says what stands in the way */
    if (mode === 'buy' && isToolKey(key)) {
      const why = this._toolWhyNot(ps, key);
      return { ok: true, key, qty: why ? 0 : 1, mode, tool: true,
        total: why ? 0 : TOOL_SHELF[key], ...(why ? { why } : null), settled: true };
    }
    /* v2.3.6800: the shield too, one at a time (shieldWhyNot) */
    if (mode === 'buy' && isShieldKey(key)) {
      const why = shieldWhyNot(ps, this._shieldShopOff());
      return { ok: true, key, qty: why ? 0 : 1, mode, shield: true,
        total: why ? 0 : SHIELD_PRICE, ...(why ? { why } : null),
        ...(why === 'have' ? { held: shieldHeld(ps) } : null),   /* v2.3.6800: the mend -- what you own, so the phone sees it */
        settled: true };
    }
    const stock = await this._shopStock();
    if (mode === 'buy') {
      /* v2.3.2063: a staple has no pile to be limited by and is always one --
         quoting it against `held` would answer 0 for everything on his shelf
         that he never runs out of, and the drawer would grey out the buy
         button for every potion. */
      if (isShopStaple(key)) {
        const it = this._getShopItem(key);
        return { ok: true, key, qty: 1, mode, staple: true,
          total: it ? Math.max(1, Math.floor(it.cost)) : 0, settled: true };
      }
      /* v2.3.3130: a potion off his shelf is not for sale from the pile
         either (_shopList skips it; _shopBuy refuses it), nor is a dish. */
      if (heWontTrade(key)) return { ok: true, key, qty: 0, mode, total: 0, settled: true };
      if (this._shopBaseValue(key) == null) return { ok: true, key, qty: 0, mode, total: 0, settled: true };   /* v2.3.3184 */
      const held = stock[key] || 0;
      const take = Math.min(want, held);
      return { ok: true, key, qty: take, mode,
        total: this._shopSellPrice(key) * take, settled: true };
    }
    /* v2.3.3130: a sell quote for something he will not buy is nothing --
       before, it priced a staple (and now would a tonic) as if he would, and
       the drawer offered a Sell button the sale then refused. */
    if (heWontTrade(key)) return { ok: true, key, qty: 0, mode: 'sell', total: 0, settled: true };
    if (this._shopBaseValue(key) == null) return { ok: true, key, qty: 0, mode: 'sell', total: 0, settled: true };   /* v2.3.3184 */
    let held = stock[key] || 0;
    let total = 0, n = 0;
    for (let i = 0; i < want; i++) {
      if (held >= SHOP.MAX_STOCK) break;
      total += this._shopBuyRaw(key, held);
      held++; n++;
    }
    return { ok: true, key, qty: n, mode: 'sell',
      total: n ? Math.max(n * SHOP.MIN_BUY, Math.floor(total)) : 0, settled: true };
  },

  /** Sell player stock TO him. Each unit is priced against the pile as it
   *  grows, not all at his opening offer -- otherwise a hundred-unit sale
   *  would dodge the decay entirely, which is the rule's whole point. */
  /* v2.3.3137: `pid` is the seller's id, so the sale can be SAVED (below).
     The router passes it; the suite's direct calls, on bare objects with
     no stored player, leave it out. */
  async _shopSell(ps, key, qty, pid) {
    if (!ps || typeof key !== 'string' || !key) return { ok: false, error: 'Bad request' };
    /* v2.3.3163: not with the dead -- the check every other counter makes
       (salvage, the forges, smelting, traps, the farm, the weapon vendor).
       Reproduced on main: a dying player bought 5 bars for 1,200 and the
       respawn wiped them, gold spent; nobody honest is at his counter then
       (he stands in town, where no one dies). */
    if (ps.dying || ps.dead || ps.disconnected) return { ok: false, error: 'Not now' };
    /* v2.3.2063: he does not buy his own stock back. Two reasons, and the
       second is the load-bearing one: his staple price is fixed, so buying at
       a decayed price and selling back at the fixed one would be a coin
       printer; and a staple sold INTO the pile would then be listed twice on
       his shelf, once as a staple and once as stock. */
    if (isShopStaple(key)) return { ok: false, error: "He only sells those" };
    /* v2.3.3130: the tonics are off his shelf and still not bought back
       (isShopPotion above). */
    /* v2.3.3132: one answer for all of it -- since then, nothing you eat or
       drink (heWontTrade). */
    if (heWontTrade(key)) return { ok: false, error: "He doesn't buy food or drink" };
    /* v2.3.3183: not in a fight with a player (nomansland.js _bagLockedByFight) */
    if (pid && this._bagLockedByFight && this._bagLockedByFight(pid)) return { ok: false, error: 'Not while you are fighting a player' };
    const want = Math.floor(Number(qty) || 0);
    if (!(want >= 1 && want <= SHOP.MAX_QTY_PER_OP)) return { ok: false, error: 'Bad quantity' };
    if (!ps.inventory) ps.inventory = {};
    const have = Math.floor(Number(ps.inventory[key]) || 0);
    if (have < want) return { ok: false, error: "You don't have that many" };
    /* v2.3.3184: nothing he has no price for (_shopBaseValue) */
    if (this._shopBaseValue(key) == null) return { ok: false, error: "He doesn't deal in those" };

    const stock = await this._shopStock();
    let held = stock[key] || 0;
    let paid = 0, sold = 0;
    for (let i = 0; i < want; i++) {
      if (held >= SHOP.MAX_STOCK) break;      /* he is full; stop, do not pay 0 */
      /* Accumulated as a REAL and floored ONCE at the end, not floored per
         unit. Flooring every unit quietly robs the seller of up to a coin on
         each one -- down the tail of the curve on a hundred-unit sale that is
         most of the payment, and it is invisible because every individual
         price still looks right. */
      paid += this._shopBuyRaw(key, held);
      held++; sold++;
    }
    if (!sold) return { ok: false, error: "He's full of those" };
    paid = Math.max(sold * SHOP.MIN_BUY, Math.floor(paid));

    /* v2.3.4810: the bag door.  v2.3.4900: a TAKE, the count read again HERE.
       Step 1 wrote `have - sold`, `have` read before the stock's await above:
       safe only while nothing could change the bag across that await (the
       Durable Object's input gate holds other messages through a storage
       read, but not through a cached one, and a later await could open it).
       Now the bag is asked again after the await, and a stack that shrank
       meanwhile refuses the sale before a coin moves (docs/specs/bag-door.md). */
    if (!ps.inventory || bagCount(ps.inventory, key) < sold) return { ok: false, error: "You don't have that many" };
    bagTake(ps.inventory, key, sold, 'shop_sell');
    this._goldGive(ps, paid, 'shop_sell'); /* v2.3.4670: the gold door */
    stock[key] = held;
    /* ═══ v2.3.3137: THE SELLER'S BAG AND PURSE ARE SAVED WITH THE PILE ═══
       Neither buy nor sell ever called _saveRpg, and nothing else saves a
       player who stands still at full health (the regen tick writes only a
       pool that moved, webSocketClose only a dirty one, and a reconnect
       reloads from storage).  So a sale followed by closing the app, a
       reconnect or a deploy came undone: the coins gone, the goods back in
       the bag -- and ALSO in Diego's pile, saved on the line below.  Sold
       again, and again: a free copy into his public shelf each time; and a
       purchase undone the same way emptied his shelf for nothing (the
       review proved both on main).  Every other single-event payout saves
       on its own line (gamble, smelting, the daily chest, gathering).
       _saveRpg ISSUES its put before its first await, and so does
       _shopSaveStock: both in this one synchronous run, so the Durable
       Object commits them as ONE batch (rules 8 and 9) -- never the pile
       without the purse. */
    if (pid) this._saveRpg(pid, ps);
    await this._shopSaveStock(stock);
    return { ok: true, sold, paid, coins: ps.coins, stock: held,
      nextBuy: this._shopBuyPrice(key, held), settled: true };
  },

  /** Buy FROM his pile. Priced flat, so buying does not get cheaper as you
   *  clear him out -- but every unit you take raises what he will pay the next
   *  seller, which is how the pile drains and the price recovers. */
  async _shopBuy(ps, key, qty, pid) {   /* v2.3.3137: pid, as _shopSell's */
    if (!ps || typeof key !== 'string' || !key) return { ok: false, error: 'Bad request' };
    if (ps.dying || ps.dead || ps.disconnected) return { ok: false, error: 'Not now' };   /* v2.3.3163: see _shopSell */
    const want = Math.floor(Number(qty) || 0);
    if (!(want >= 1 && want <= SHOP.MAX_QTY_PER_OP)) return { ok: false, error: 'Bad quantity' };

    /* v2.3.3316: a lost tool, bought back (TOOL_SHELF): one, to a player a
       quest gave one, who holds none */
    if (isToolKey(key)) {
      const why = this._toolWhyNot(ps, key);
      if (why === 'have') return { ok: false, error: SAY_HAVE };
      if (why === 'quest') return { ok: false, error: SAY_QUEST };
      if (why) return { ok: false, error: SAY_NONE };
      const cost = TOOL_SHELF[key];
      const purse = Math.floor(Number(ps.coins) || 0);
      if (purse < cost) return { ok: false, error: SAY_POOR };
      this._goldTake(ps, cost, 'shop_tool'); /* v2.3.4670: the gold door */
      if (!ps.inventory) ps.inventory = {};
      /* `key` passed isToolKey, an own-property test on our own table, so it
         cannot be '__proto__' (rule 4) */
      bagSet(ps.inventory, key, 1, 'shop_tool'); /* v2.3.4810: the bag door */
      /* saved, or the purchase came undone on the next reconnect (v2.3.3137) */
      if (pid) this._saveRpg(pid, ps);
      return { ok: true, bought: 1, cost, coins: ps.coins, tool: true, settled: true };
    }

    /* v2.3.6800: a lost shield, bought back (SHIELD_KEY): one, to a player a
       quest gave one, who owns none.  The price is the worker's own, never
       the message's.  ONE WRITE (handoff rules 5, 7, 10): the give, the take,
       the provenance row and the save are one synchronous run, no await, and
       the record is saved before shop_result or shop_state goes (index.js
       sends both after this returns).  A second send of the same buy is
       refused 'have' (the first one's shield is in the bag), and the action
       door's request id acts once (reqonce.js). */
    if (isShieldKey(key)) {
      const why = shieldWhyNot(ps, this._shieldShopOff());
      if (why === 'have') return { ok: false, error: SAY_HAVE, why, held: shieldHeld(ps) };   /* v2.3.6800: the mend -- the one you paid for, so the phone sees it */
      if (why === 'quest') return { ok: false, error: SAY_QUEST, why };
      if (why) return { ok: false, error: SAY_NONE, why };
      const purse = Math.floor(Number(ps.coins) || 0);
      if (purse < SHIELD_PRICE) return { ok: false, error: SAY_POOR, why: 'coins' };
      const piece = questShieldMint(SHIELD_ITEM);
      /* the bag is empty (shieldWhyNot), so the door's cap cannot refuse it;
         if it ever did, nothing has been taken */
      if (!stashGive(ps, 'shieldStash', piece, 'shop_shield', this)) return { ok: false, error: SAY_NONE, why: 'full' };
      this._goldTake(ps, SHIELD_PRICE, 'shop_shield');
      if (pid && this._gearProvRecord) this._gearProvRecord(pid, 'shield', piece, 'shop');   /* its gid, as the quest's piece gets (src 'quest') */
      if (pid) this._saveRpg(pid, ps);
      return { ok: true, bought: 1, cost: SHIELD_PRICE, coins: ps.coins, shield: piece, settled: true };
    }

    /* ═══ v2.3.2127: A STAPLE IS CARRIED NOW, AND DRUNK LATER ═══
       Owner: "Also work on putting a potions to inventory after buying."

       v2.3.2063 applied the effect on the spot and said why: "a potion in
       your bag would need a Drink action, and there is none -- cooked fish is
       the only consumable the bag can use. Selling a bottle nobody can open
       would be worse than not selling it." That reasoning was right and the
       conclusion has expired, because the missing half now exists:
       _handleDrinkRequest (cooking.js) is the Drink action, built on the same
       validate-consume-persist-echo shape as eating a fish.

       THE EFFECT IS UNCHANGED AND STILL SINGLE-SOURCED. Drinking runs the
       same _applyShopItem this used to call, so the bottle does on the bench
       exactly what it did at the counter and the two shops still cannot
       disagree about what a potion is.

       THE QUANTITY COMES BACK, and that is a consequence rather than a
       feature. "Always one" was forced by the effect not stacking -- charging
       for five and running one is all a quantity could have meant. Five
       BOTTLES stack perfectly well; you drink them one at a time. So the
       stepper the drawer hides for staples can come back with them.

       The pile is still untouched: no decay, no restock, nothing to run out
       of. That is what a staple is. */
    if (isShopStaple(key)) {
      const item = this._getShopItem(key);
      if (!item) return { ok: false, error: "He hasn't got any" };
      const unit = Math.max(1, Math.floor(item.cost));
      const cost = unit * want;
      const purse = Math.floor(Number(ps.coins) || 0);
      if (purse < cost) return { ok: false, error: 'Not enough coins' };
      this._goldTake(ps, cost, 'shop_staple'); /* v2.3.4670: the gold door */
      /* Plain {} is safe: `key` passed isShopStaple, which is a
         hasOwnProperty test against SHOP_ITEMS -- our own table -- so it
         cannot be '__proto__' (rule 4). */
      if (!ps.inventory) ps.inventory = {};
      bagGive(ps.inventory, key, want, 'shop_staple'); /* v2.3.4810: the bag door */
      /* v2.3.3137: saved, or the purchase came undone on the next reconnect
         (see _shopSell). A staple touches no pile, so this is the one write. */
      if (pid) this._saveRpg(pid, ps);
      return { ok: true, bought: want, cost, coins: ps.coins, staple: true, settled: true };
    }

    /* v2.3.3130: the tonics are brewed at the Cookhouse now, so a potion that
       is not one of his staples is not for sale -- not even out of a pile that
       took some in before the staples existed. */
    if (isShopPotion(key)) return { ok: false, error: "He doesn't sell tonics any more" };
    if (isCookhouseDish(key) || isCookedFood(key)) return { ok: false, error: "He hasn't got any" };
    /* v2.3.3184: nor anything he has no price for, though his pile holds it */
    if (this._shopBaseValue(key) == null) return { ok: false, error: "He doesn't deal in those" };
    const stock = await this._shopStock();
    const held = stock[key] || 0;
    if (held <= 0) return { ok: false, error: "He hasn't got any" };
    const take = Math.min(want, held);
    const unit = this._shopSellPrice(key);
    const cost = unit * take;
    const purse = Math.floor(Number(ps.coins) || 0);
    if (purse < cost) return { ok: false, error: 'Not enough coins' };

    this._goldTake(ps, cost, 'shop_pile'); /* v2.3.4670: the gold door */
    if (!ps.inventory) ps.inventory = {};
    bagGive(ps.inventory, key, take, 'shop_pile'); /* v2.3.4810: the bag door */
    stock[key] = held - take;
    /* v2.3.3137: the buyer saved in the pile's batch (see _shopSell) */
    if (pid) this._saveRpg(pid, ps);
    await this._shopSaveStock(stock);
    return { ok: true, bought: take, cost, coins: ps.coins, stock: stock[key],
      nextBuy: this._shopBuyPrice(key, stock[key]), settled: true };
  },
};
