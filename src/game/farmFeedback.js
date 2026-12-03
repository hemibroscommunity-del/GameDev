/* ═══ v2.3.3127: WHAT THE FARM SAYS BACK ═══
 *
 * The moment after the worker answers a farm request (server/src/farm.js):
 * the words over the player, the sound, the level celebration, and on join
 * the line saying beds are ready.  Called from wsClient.js's direct
 * 'farm_state' case AFTER farmBus has taken the answer, and only ever from it
 * -- never from processGameEvent, which the room's relayed events reach too.
 *
 * Feedback only.  The bag, the coins and the Farming XP arrive on the
 * player_state that follows every value-bearing answer (rule 20); nothing
 * here adds or takes anything.  Sounds are recordings already in the game
 * (SFX_MANIFEST): the dirt footstep for a spade in the ground, the fishing
 * lure's plop for a watering can, and for a harvest the soil giving and a pop
 * (v2.3.3434, data/eventSounds.js farmHarvest: the "pickup chime" it named
 * was collect(), two beep()s that played nothing). */
import { BT_AUDIO } from '@/data/index.js';
import { FARM, FARM_LOOK, farmCropOfSeed, farmCropOfItem } from '@/data/farmCrops.js';
import { pushDmgPopup } from '@/game/combatHelpers.js';
import { celebrateLifeSkillLevel } from '@/game/levelCelebration.js';
import { _flyResourceToInventory } from '@/game/lifeSkillRewards.js';   /* v2.3.3136: the crop flies to the bag */
import { FARM_BEDS } from '@/data/farmLayout.js';
import { farmArtUrl } from '@/data/farmArtUrl.js';   /* data only: the network imports no renderer */
import { SAY as TOWN_SAY } from '@/data/say/townPlot.js';   /* v2.3.7005 */
import { say as sayWords } from '@/game/say.js';   /* this file's own say() is a popup */
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: ripe beds heard */

const GOOD = '#59BF91';
const XP_GOLD = '#D8A94D';
const BAD = '#D8635D';

/* Why nothing happened, in the words the window and the popup use. */
export const FARM_ERR_TEXT = {
  'no-seeds': 'Out of seeds',
  'no-compost': 'Out of compost',
  level: 'Farming level too low',
  coins: 'Not enough gold',
  off: 'The farm is closed for now',
  newer: 'The farm is closed for now',   /* v2.3.3127: the record is a newer worker's (farm.js FARM.V) */
  nothing: 'Nothing to do there',
  timeout: 'No answer, try again',
  'timeout-buy': 'No answer yet. Check your bag',   /* v2.3.3127: a buy is not safe to repeat blind (farmBus.js) */
  /* v2.3.3134: the order board (server farmorders.js) */
  'order-short': 'Not enough yet',
  'order-done': 'Already delivered',
  'order-stale': 'New orders are up',
  'order-gone': 'That order is gone',
  'order-fight': 'Not while fighting',   /* v2.3.3134 (review): no deliveries in a fight with a player */
  fight: 'Not while fighting a player',   /* v2.3.3183: no planting or compost in a fight with a player (server nomansland.js) */
  'timeout-order': 'No answer yet. Checking the board',   /* v2.3.3134 (review): farmBus asks for the board */
  'orders-closed': 'The order board is closed for now',
  /* v2.3.7005: the town's plots (server/src/farmspots.js; card FRM PR 5),
     their words in the table (data/say/townPlot.js).  `newer` above serves
     them too: a sector a newer worker wrote is shut */
  taken: sayWords(TOWN_SAY, 'townPlot.errTaken'),
  full: sayWords(TOWN_SAY, 'townPlot.errFull'),
  theirs: sayWords(TOWN_SAY, 'townPlot.errTheirs'),
  shovel: sayWords(TOWN_SAY, 'townPlot.errShovel'),
  growing: sayWords(TOWN_SAY, 'townPlot.errGrowing'),
  where: sayWords(TOWN_SAY, 'townPlot.errWhere'),
  have: sayWords(TOWN_SAY, 'townPlot.errHave'),
};

/* A bag key's name as the farm says it: "Carrot", "Carrot Seeds", "Compost".
   v2.3.3127: a key the farm does not know is "Crop" (a newer worker's), never
   the key itself -- the words over a player are never text a message chose. */
export function farmItemName(key) {
  if (key === FARM.COMPOST) return 'Compost';
  if (key === FARM.SHOVEL) return 'Shovel';   /* v2.3.7005: the Feed & Seed sells one (card FRM) */
  const s = farmCropOfSeed(key);
  if (s) return FARM.CROPS[s].name + ' Seeds';
  const c = farmCropOfItem(key);
  if (c) return FARM.CROPS[c].name;
  return 'Crop';
}

/* v2.3.3127: how many ripe beds the player has already been told of this
   page session.  The worker sends the farm on EVERY join (farm.js
   _farmOnJoin), and an iPhone rejoins on nearly every return to the app, so
   "3 beds are ready" came back each time for crops that never wither.  Said
   again only when there is news: more beds ripe than last said.  Any other
   answer (a harvest, the window opening) brings it down to what is ripe now,
   so the next ripening is news again. */
let toldRipe = 0;
function ripeIn(payload) {
  if (!Array.isArray(payload.plots)) return null;
  const now = Number.isFinite(payload.now) ? payload.now : Date.now();
  return payload.plots.filter((p) => p && p.s === 'planted' && now >= p.readyAt).length;
}

function play(key, opts) { try { BT_AUDIO.play(key, opts); } catch (e) { /* sound only */ } }

const SOUND = {
  dig: () => play('footstep-v3', { vol: 0.7, rate: 0.75 }),
  plant: () => play('footstep-v3', { vol: 0.45, rate: 1.25 }),
  water: () => play('lure-drop', { vol: 0.5 }),
  feed: () => play('footstep-v3', { vol: 0.55, rate: 0.6 }),
  harvest: () => cue('farmHarvest'),   /* v2.3.3434: the soil giving and a pop -- collect() is two beep()s, silent since v2.3.1103 */
  buy: () => play('coin-pickup', { vol: 0.5 }),
  order: () => play('coin-pickup', { vol: 0.7 }),   /* v2.3.3134: an order delivered, paid in gold */
};

function say(S, dy, text, color, extra) {
  if (!S || !S.player || !S.dmgNumbers) return;
  try { pushDmgPopup(S, S.player.x, S.player.y - dy, text, color, extra); } catch (e) { /* popup only */ }
}

export function farmFeedback(S, payload, deps) {
  if (!payload || typeof payload !== 'object') return;

  const ripeNow = ripeIn(payload);
  /* On join: say how many beds are ripe, in the chat log and over the
     player -- when it is news (toldRipe, above).  The farm itself already
     went into farmBus. */
  if (payload.login) {
    const ripe = ripeNow || 0;
    const news = ripe > toldRipe;
    toldRipe = ripe;
    if (news && S) {
      /* v2.3.3136: on your farm -- the beds are worked where they lie now */
      const text = FARM_LOOK.harvest + ' ' + ripe + (ripe === 1 ? ' bed is' : ' beds are') + ' ready on your farm';
      try {
        S.chatLog = (S.chatLog || []).slice(-50).concat([{ id: 'farm-' + Date.now(), name: '', text, ts: Date.now() }]);
        if (deps && deps.setChatLog) deps.setChatLog(S.chatLog.slice());
      } catch (e) { /* the window still shows them */ }
      say(S, 55, text, GOOD, { ttl: 5 });
      cue('cropRipe');   /* v2.3.3343: the news heard (it was silent) */
    }
    return;
  }

  if (ripeNow !== null) toldRipe = Math.min(toldRipe, ripeNow);
  const did = payload.did;
  if (did && did.n > 0) {
    const fx = SOUND[did.op];
    if (fx) fx();
    if (did.op === 'harvest' && did.items) {
      /* ═══ v2.3.3136: THE CROP JUMPS OUT OF ITS BED AND INTO THE BAG ═══
         On your farm, from the bed you just pulled it from (farmWalk.js
         S._farmLastStep), in the owner's own ripe picture -- the fish's way
         out of the water (lifeSkillRewards v2.3.1429, `pop`). */
      const ls = S && S._farmLastStep;
      const fresh = ls && ls.step === 'harvest' && Date.now() - ls.at < 8000;
      const bed = fresh && S.currentZone === 'farm_home' ? FARM_BEDS[ls.bed] : null;
      /* v2.3.7005: or the town plot you pulled it from (game/townWork.js
         keeps its centre: card FRM PR 5) */
      const spot = bed ? { x: bed.x + bed.w / 2, y: bed.y + 20 }
        : fresh && S.currentZone === 'wheel' && Number.isFinite(ls.x) && Number.isFinite(ls.y) ? { x: ls.x, y: ls.y } : null;
      if (spot) {
        let k = 0;
        for (const key of Object.keys(did.items)) {
          const cropId = farmCropOfItem(key);
          if (!cropId) continue;
          const at = spot;
          setTimeout(() => { try { _flyResourceToInventory(S, at.x, at.y, farmArtUrl(cropId + '-ripe'), { pop: true }); } catch (e) { /* visual */ } }, k * 160);
          k += 1;
        }
      }
      let dy = 34;
      for (const key of Object.keys(did.items)) {
        say(S, dy, '+' + did.items[key] + ' ' + farmItemName(key), GOOD);
        dy += 14;
      }
      if (did.xp > 0) say(S, dy, '+' + did.xp + ' Farming XP', XP_GOLD);
      if (did.leveled && did.newLevel > did.fromLevel) {
        try { celebrateLifeSkillLevel(S, 'farming', did.newLevel, did.fromLevel); } catch (e) { /* visual */ }
      }
      /* v2.3.3127: the quest flag the old browser-only window set on a harvest
         (trader_3, "Plant and harvest a crop"), now on the worker's confirmed
         one.  Trader Tix is not in the game today, so nothing reads it yet;
         without it his chain would stall the day he returns.  The client's
         own flag (rule 18: the worker never writes _questFlags).  Safe only
         because this runs on the worker's direct answer (wsClient.js). */
      try {
        const R = S && S.rpg;
        if (R) { if (!R._questFlags) R._questFlags = {}; R._questFlags.harvestedCrop = true; }
      } catch (e) { /* a quest flag never blocks the moment */ }
    } else if (did.op === 'buy') {
      say(S, 34, '+' + did.n + ' ' + farmItemName(did.item), GOOD);
    } else if (did.op === 'order') {
      /* v2.3.3134: an order delivered -- what it paid; the gold and the XP
         themselves ride the player_state that follows. */
      say(S, 34, 'Order delivered', GOOD);
      if (did.gold > 0) say(S, 48, '+' + did.gold + ' gold', XP_GOLD);
      if (did.xp > 0) say(S, 62, '+' + did.xp + ' Farming XP', XP_GOLD);
      if (did.leveled && did.newLevel > did.fromLevel) {
        try { celebrateLifeSkillLevel(S, 'farming', did.newLevel, did.fromLevel); } catch (e) { /* visual */ }
      }
    }
  }
  /* A refusal the player can act on gets words; 'nothing' (a tap on a bed
     the tool does not fit) and a seed running out mid-drag are said by the
     window itself, which is where the player is looking. */
  if (payload.err && (!did || !did.n) && payload.err !== 'nothing') {
    say(S, 34, FARM_ERR_TEXT[payload.err] || 'Could not', BAD);
    cue('denied');   /* v2.3.3462: the farm's no, heard (the owner's "denied" tick) */
  }
}
