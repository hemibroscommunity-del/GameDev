/* ═══ v2.3.1162 (P4 decomposition): QUESTS extracted from index.js ═══
 *
 * Behavior-frozen move of the quest accept / objective-credit / turn-in
 * handlers out of the GameRoom class body (index.js was 6.4k lines; the
 * OPTIMIZATION-ROADMAP P4 strangler-fig continues).  Nothing here
 * changed: the methods still read/write the same playerState fields
 * (_quests, _questKills, _questFlags), still pay through _addCombatXp /
 * _recomputeMaxes, and still persist via _saveRpg -- all reached
 * through `this` because the object is mixed into GameRoom.prototype
 * (same pattern as market.js, see its header for the re-extraction
 * rationale).
 *
 * Trust model (unchanged, v2.3.1116 + v2.3.1120): the server validates
 * quest STATE transitions (available -> active -> turnedIn) and the
 * declarative objectives in data.js QUEST_REWARDS (kill / gather /
 * collect / flag; v2.3.4441 dungeon_clear).  Quests without an objective remain client-trusted
 * on the "actually completed" claim -- see the data.js QUEST_REWARDS
 * header for the whitelist rationale.
 *
 * Callers that stay in index.js (prototype dispatch, untouched):
 *   - _resolveMonsterKill -> _creditQuestObjective(rid, 'kill', arch)
 *   - harvest resolution  -> _creditQuestObjective(id, 'gather', null)
 *   - webSocketMessage cases 'quest_accept' / 'quest_turn_in'
 * (this.QUEST_AP_REWARD stays in the GameRoom constructor; mirrors
 * QUEST_AP_REWARD in src/data/items.js -- 5 AP per quest.) */

import { QUEST_REWARDS, QUEST_DORMANT, QUEST_FIRST, QUEST_RETIRED, WOODWORKING_TIERS } from './data.js';
import { PROG3 } from './prog3.js';
import { bagGive, bagTake, bagSawShard } from './bag.js'; /* v2.3.4810: the bag door */
import { stashGive, stashTake, stashSet } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2) */

/* v2.3.6800 (card SHOP): THE SHIELD A QUEST GIVES, MADE IN ONE PLACE.  Lifted
   out of _grantQuestItem's shield branch so Diego's replacement (shop.js
   SHIELD_SHELF) is the very piece tut_1 mints, field for field: one shape
   `{tier, tierMult, gearBase, name}`, never a second copy of it.  `item` is
   a quest table's shield row (data.js tut_1 grantOnAccept); a new object
   each call (the provenance ledger stamps `gid` on it). */
export function questShieldMint(item) {
  return {
    tier: 'common',
    tierMult: Math.max(0, Math.min(8, Number(item && item.tierMult) || 1)),
    gearBase: String((item && item.gearBase) || 'wood'),
    name: String((item && item.name) || 'Quest Shield'),
  };
}
import { questStateSet, questCountAdd, questKeep, questKeptTake } from './queststate.js';   /* v2.3.5284: quest state's door (card R PR 5) */

/* ═══ v2.3.3525: THE KINDS A QUEST COUNTS ═══
   One list for the credit and the check: each is a counter in _questKills,
   credited by its own signal while the quest is active and read at the
   hand-in.  The tour's four new ones (data.js QUEST_REWARDS tut_1's header):
     farm   beds a farm act touched (farm.js, `act`: dig/plant/water/feed/harvest)
     craft  pieces made at a bench (`what`: 'smith' at the forge or the
            armour forge, 'wood' at the woodworker's -- gear.js, armorforge.js)
     cook   dishes a recipe made (`what`: the recipe's `makes` -- cooking.js)
     race   races won against Lil Bro (race.js) */
export const QUEST_COUNTED = Object.freeze(['kill', 'gather', 'traps_made', 'trap_roll', 'catch', 'farm', 'craft', 'cook', 'race']);

export const questMethods = {
  _QUEST_REWARDS_DATA() {
    return QUEST_REWARDS;
  },

  /* v2.3.1680: how many of a `collect` objective's items the player holds.
     A single `invKey` is an exact match; `invPrefix` sums a FAMILY — cooked
     fish are `cooked_fish_<species>` and ore is `ore_<name>`, so "bring me
     cooked fish" cannot be one key without picking a favourite species and
     rejecting the rest of the sea. */
  _collectHeld(ps, obj) {
    const inv = (ps && ps.inventory) || null;
    if (!inv || !obj) return 0;
    if (obj.invKey) return inv[obj.invKey] || 0;
    if (!obj.invPrefix) return 0;
    let n = 0;
    for (const k of Object.keys(inv)) {
      if (k.startsWith(obj.invPrefix)) n += inv[k] || 0;
    }
    return n;
  },

  /* Take `count` items matching the objective, oldest-key-first.  Spreads the
     spend across a family so a player holding three species hands over a mix
     rather than having one stack singled out. */
  _collectConsume(ps, obj, count) {
    const inv = (ps && ps.inventory) || null;
    if (!inv || !obj) return;
    let left = Math.max(0, Math.floor(count));
    const keys = obj.invKey ? [obj.invKey]
      : Object.keys(inv).filter((k) => obj.invPrefix && k.startsWith(obj.invPrefix)).sort();
    for (const k of keys) {
      if (left <= 0) break;
      const have = inv[k] || 0;
      const take = Math.min(have, left);
      left -= take;
      bagTake(inv, k, take, 'quest_collect'); /* v2.3.4810: the bag door */
    }
  },

  /* ═══ v2.3.1701: THE QUEST-OBJECTIVE DEATH CARVE-OUT ═══
   *
   * Owner: dying mid-errand dropped the very remnants you were sent to
   * collect, so a death did not just cost you your loot — it RESET the
   * quest.  The tutorial arc is four collect-and-return steps
   * (snowman / slime-remnants / skeleton-remnants / fire-goblin-remnants),
   * every one of them in a zone that can kill a level-1 character, so the
   * step you are on is exactly the thing the death takes.
   *
   * DERIVED FROM THE SHIPPED TABLE, never a hardcoded list: every
   * objective's `invKey` (an exact key) and `invPrefix` (a FAMILY —
   * `cooked_fish_<species>`, `ore_<name>`) is protected, so adding a quest
   * to QUEST_REWARDS covers its objective automatically and nobody has to
   * remember this file.  Matches _collectHeld/_collectConsume's own reading
   * of those two fields, which is what makes "protected" and "countable"
   * the same set.
   *
   * TABLE-WIDE, not per-player-quest, deliberately: the alternative —
   * protect only the items for quests this player has ACTIVE — loses the
   * remnants of a step you have not accepted yet (the arc's steps unlock
   * one at a time, and players farm ahead), which is the same bad moment
   * one indirection later.  Everything else in the bag still drops.
   *
   * Memoised on the room: QUEST_REWARDS is a module constant, so the walk
   * happens once per DO lifetime rather than once per death. */
  _QUEST_KEEP_SPEC() {
    if (this.__questKeepSpec) return this.__questKeepSpec;
    const keys = new Set();
    const prefixes = [];
    const table = this._QUEST_REWARDS_DATA();
    for (const qid of Object.keys(table)) {
      const obj = table[qid] && table[qid].objective;
      if (!obj) continue;
      if (typeof obj.invKey === 'string' && obj.invKey) keys.add(obj.invKey);
      if (typeof obj.invPrefix === 'string' && obj.invPrefix) prefixes.push(obj.invPrefix);
    }
    this.__questKeepSpec = { keys, prefixes };
    return this.__questKeepSpec;
  },

  /** Is this inventory key an objective of some shipped quest? */
  _isQuestObjectiveItem(key) {
    if (typeof key !== 'string' || !key) return false;
    const spec = this._QUEST_KEEP_SPEC();
    if (spec.keys.has(key)) return true;
    for (const p of spec.prefixes) { if (key.startsWith(p)) return true; }
    return false;
  },

  async _handleQuestAccept(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    /* v2.3.4401: the game drew the quest taken before the worker answered;
       a refusal says so (_questSilentEcho), never nothing */
    if (ps.dying || ps.dead || ps.disconnected) { this._questSilentEcho(session.id); return; }
    const { questId } = payload || {};
    if (typeof questId !== 'string') return;
    const rewards = this._QUEST_REWARDS_DATA();
    // Own-property check, NOT truthiness: an inherited key like
    // 'constructor'/'toString'/'__proto__' resolves to a truthy
    // Object.prototype member, so `rewards[questId]` would sail through
    // and (in turn-in) hand out the unconditional AP reward on a junk
    // id while polluting _quests.  The amulet.js tierKey hazard
    // (v2.3.1192); reject inherited keys at the gate.
    if (!Object.prototype.hasOwnProperty.call(rewards, questId)) return;
    const reward = rewards[questId];
    if (!reward) return; // unknown quest
    const cur = ps._quests ? ps._quests[questId] : undefined;   /* v2.3.5284: read here; the quest door makes the map */
    // Allow accepting from 'available' (chain entry granted) or
    // from missing (first quest in chain).  Reject if already
    // active / turnedIn.
    if (cur === 'active' || cur === 'turnedIn') { this._questSilentEcho(session.id); return; }   /* v2.3.4401 */
    /* v2.3.3179: a quest nobody can give, an unchecked one before the first
       quest, or a step taken ahead of the checked step before it */
    if (this._questBarred(ps, questId, reward, true)) { this._questRefusedEcho(session.id); return; }
    questStateSet(ps, questId, 'active', 'accept');   /* v2.3.5284: the quest door */
    /* v2.3.1676 (owner: "He'll give you the sword and shield (with
       instructions on how to use)").  A reward paid on ACCEPT, not turn-in —
       the whole point of the starter kit is that you cannot do the quest
       without it, so paying it at the end would be a joke.  Same
       _grantQuestItem path and the same non-fatal posture as turn-in
       rewards: a failed grant (occupied slot, full stash) must not stop the
       quest being accepted, or a player with a full bag could never start.
       Only ever fires on the accept that MOVES the quest into 'active', so
       it cannot be farmed by re-accepting. */
    if (Array.isArray(reward.grantOnAccept)) {
      for (const it of reward.grantOnAccept) this._grantQuestItem(ps, it, session.id);
      /* v2.3.2420: the accept path pays a weapon too (tut_1's sword), and it
         had the same silent hole. */
      await this._questDrainUnfitWeapons(session.id, ps, 'accept:' + questId);
      this._recomputeMaxes(ps);
    }
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
  },

  // v2.3.1120: increment quest progress counters for every active quest
  // whose declarative objective (data.js QUEST_REWARDS) matches this
  // signal.  kind: 'kill' (arch = monster archetype) | 'gather'.
  // The server is the SOLE writer of _questKills now (client increment
  // sites are gated off by caps.questTrack), so the wholesale
  // player_state echo/adopt of the map is safe.
  /* v2.3.1665: `zone` added.  The kill site (_resolveMonsterKill) always
     knew which zone the monster died in and simply never passed it, so
     "kill 5 in Frost Ridge" was unexpressible and every kill quest was
     "anywhere".  A quest with no `obj.zone` keeps the old any-zone
     behavior, so the legacy chains are untouched.  Callers that omit the
     argument (older call sites) also keep it. */
  /* v2.3.3121: `amount` -- how many this signal is worth (default 1): a
     make_traps that makes five is five `traps_made` (trapping.js).  Clamped
     to 1-999 so a caller's bad number can never jump a counter. */
  /* v2.3.3525: `arch` is the signal's WHAT for the tour's kinds -- a farm
     act ('water'), a bench ('smith' / 'wood'), a dish ('zoomJuice') -- matched
     against the objective's `act` / `what`; one the objective does not name
     counts whatever it is.  Returns whether a counter moved, so a caller
     that saves nothing else (a farm's dig or water writes only the farm)
     knows to save the player. */
  _creditQuestObjective(playerId, kind, arch, zone, amount) {
    const ps = this.playerState[playerId];
    if (!ps || !ps._quests) return false;
    const table = this._QUEST_REWARDS_DATA();
    const n = Math.max(1, Math.min(999, Math.floor(Number(amount) || 1)));
    let changed = false;
    for (const [qid, status] of Object.entries(ps._quests)) {
      if (status !== 'active') continue;
      /* own-property: _quests is client-id keyed (see _handleQuestAccept) */
      if (!Object.prototype.hasOwnProperty.call(table, qid)) continue;
      const obj = table[qid] && table[qid].objective;
      if (!obj || obj.type !== kind) continue;
      if (kind === 'kill' && obj.arch && obj.arch !== arch) continue;
      if (obj.act && obj.act !== arch) continue;    /* v2.3.3525: farm */
      if (obj.what && obj.what !== arch) continue;  /* v2.3.3525: craft, cook */
      if (obj.zone && obj.zone !== zone) continue;
      questCountAdd(ps, qid, n, 'progress');   /* v2.3.5284: the quest door (the map made with no prototype, capped as before) */
      changed = true;
    }
    if (changed) this._queuePlayerStateFlush(playerId);
    return changed;
  },

  /* ═══ v2.3.3179: MAY THIS QUEST BE TAKEN OR HANDED IN AT ALL? ═══
     Three rules, each closing a way a new character was paid for nothing:
       'gone'   -- its giver is not in the world (data.js QUEST_DORMANT):
                   the game shows these to nobody, and the worker took them
                   from anybody;
       'first'  -- it has no objective the worker can check, and the first
                   quest (QUEST_FIRST, which it can) is not handed in yet;
       'order'  -- (accepting only) it is a later step of a chain, the step
                   before it HAS an objective, and that step is not handed
                   in.  Accepting from nothing was meant for a chain's first
                   step, and let mayor_3 (300 g, behind mayor_2's five kills)
                   and tut_4 be taken first.  A step behind an UNCHECKED step
                   is still taken from nothing: since v2.3.3029 the Mayor
                   offers mayor_2 while mayor_1 is hidden.  A step the worker
                   itself opened ('available') is never refused here.
     Returns null when it may, else the rule's name. */
  /* v2.3.3525: and 'retired' -- (accepting only) a quest the tour gave to
     someone else (data.js QUEST_RETIRED: life_1, life_2).  A save that holds
     one active still hands it in.  And a quest's own `after` names the step
     before it where `next` does not: the town's six first steps say `after:
     'tut_1'`, the Beastmaster's beast_3 `after: 'tut_2'` -- or a LIST, every
     one handed in: the Mayor's tut_2 waits for the whole town. */
  _questBarred(ps, questId, reward, accepting) {
    if (!this.__questOrder) {
      const table = this._QUEST_REWARDS_DATA();
      const prev = new Map();
      for (const qid of Object.keys(table)) {
        const nx = table[qid] && table[qid].next;
        if (typeof nx === 'string' && nx && !prev.has(nx)) prev.set(nx, qid);
      }
      this.__questOrder = { prev, dormant: new Set(QUEST_DORMANT), retired: new Set(QUEST_RETIRED) };
    }
    const o = this.__questOrder;
    if (o.dormant.has(questId)) return 'gone';
    /* v2.3.3430: a test-mode character takes and hands in any quest in any
       order (testmode.js) -- the objective is still checked at the hand-in */
    if (typeof this._testMode === 'function' && this._testMode(ps)) return null;
    const q = ps._quests || {};
    if (accepting && o.retired.has(questId)) return 'retired';
    if (!(reward && reward.objective) && questId !== QUEST_FIRST && q[QUEST_FIRST] !== 'turnedIn') return 'first';
    if (accepting && q[questId] !== 'available') {
      const after = reward && reward.after;
      const prevs = Array.isArray(after) ? after.filter((x) => typeof x === 'string' && x)
        : [(typeof after === 'string' && after) || o.prev.get(questId)];
      const table = this._QUEST_REWARDS_DATA();
      for (const prev of prevs) {
        const before = prev && Object.prototype.hasOwnProperty.call(table, prev) ? table[prev] : null;
        if (before && before.objective && q[prev] !== 'turnedIn') return 'order';
      }
    }
    return null;
  },

  /* v2.3.3179: the game marks a quest taken or handed in (and the gold paid)
     before the worker answers; a refusal changes nothing here, so the v2
     delta would send nothing back.  Resend what the game drew. */
  _questRefusedEcho(pid) {
    const ws = this._wsBySessionId(pid);
    if (!ws || !this._resendPlayerState) return;
    /* v2.3.4401 (state-machine sweep V9a): the game also adds the quest's XP
       and +5 achievement points before the worker answers, and the old echo
       left them standing (the phone adopts the AP only when it is sent).
       `disable_quest_echo` puts back the old two fields.
       v2.3.7114: and the BAG.  A hand-in refused because the objective is
       unmet (a `collect` the worker counts short) left the phone's own count
       standing, so it kept offering Claim for ever: the owner, 2026-12-08,
       "stuck in a loop of claiming with nothing going to my inventory" (the
       page held 4 slime remnants, the worker 3; v2.3.7112 took away the
       page-made pile that caused it, TRAPS §354).  The worker's own bag now
       goes back with every refusal, so whatever made the two disagree, the
       phone reads the worker's count and the Claim closes. */
    this._resendPlayerState(ws, pid, this._questEchoOff() ? ['_quests', 'coins']
      : ['_quests', 'coins', 'achievementPoints', 'xp', 'prog3', 'inventory']);
  },

  /* ═══ v2.3.4401: A QUEST TAP THE WORKER REFUSES IS ANSWERED ═══
     The state-machine sweep (V9a G4-1, S9-1, P2-13): four hand-in refusals
     (dying or dead, no XP skill named, not active, objective unmet) and two
     accept refusals (dying or dead, already taken or handed in) sent
     NOTHING.  The game had already drawn the quest handed in, the gold, the
     XP, the +5 points and the giver's next quest, and the v2 delta sends
     nothing when nothing changed -- so the phone kept "Rewards claimed!" and
     coins the worker never paid until the next join.  Each now sends the
     worker's own values back (the same echo the barred and trade refusals
     use).  It writes nothing: a refusal changes no record.
     Kill switch `disable_quest_echo` (live flags): silent again. */
  _questEchoOff() {
    return !!(typeof this._flagOn === 'function' && this._flagOn('disable_quest_echo'));
  },
  _questSilentEcho(pid) {
    if (this._questEchoOff()) return;
    this._questRefusedEcho(pid);
  },

  /* ═══ v2.3.3121: IS THIS QUEST'S OBJECTIVE MET? ═══
     The turn-in's check, one place: the counted kinds (a kill, a gather, and
     trapping's traps made, traps sprung and catches -- data.js beast_1..4)
     read the quest's own counter; `collect` the bag; `flag` a flag; `skill` a
     life skill's level (beast_3: Trapping 6).  An unknown type is NOT met --
     a reward table typo must refuse the hand-in, never pay it. */
  _questObjectiveMet(ps, questId, obj) {
    if (!obj) return true;
    /* v2.3.3525: one list (QUEST_COUNTED), the tour's farm/craft/cook/race in it */
    const counted = QUEST_COUNTED.indexOf(obj.type) >= 0;
    if (counted) return ((ps._questKills && ps._questKills[questId]) || 0) >= (obj.count || 1);
    if (obj.type === 'collect') return this._collectHeld(ps, obj) >= (obj.count || 1);
    if (obj.type === 'flag') return !!(ps._questFlags && ps._questFlags[obj.flag]);
    /* v2.3.4441: the Mayor's "Clear any dungeon" (mayor_3) -- a dungeon
       cleared on the worker's own record (dungeon.js _dungeonComplete writes
       lifeSkills.dungeonClears; the join takes no rpg* claim, so a phone
       cannot write one).  The game's own check reads the same map
       (gameSystems.js QUEST_CHAINS.mayor_3), so an honest Claim is paid as
       before.  `disable_mayor3_check` (live flags): met on the word again. */
    if (obj.type === 'dungeon_clear') {
      if (typeof this._flagOn === 'function' && this._flagOn('disable_mayor3_check')) return true;
      return this._dungeonClearCount(ps) >= (obj.count || 1);
    }
    if (obj.type === 'skill') {
      const ls = ps.lifeSkills && typeof ps.lifeSkills === 'object' ? ps.lifeSkills : null;
      const sk = ls && Object.prototype.hasOwnProperty.call(ls, obj.skill) ? ls[obj.skill] : null;
      const lvl = Math.floor((sk && typeof sk === 'object' && Number(sk.level)) || 1);
      return lvl >= (obj.level || 1);
    }
    return false;
  },

  /* v2.3.4441: how many dungeons this character has cleared on the worker's
     record -- the keys of lifeSkills.dungeonClears set to true (own keys
     only: the map came from a stored record) */
  _dungeonClearCount(ps) {
    const ls = ps && ps.lifeSkills && typeof ps.lifeSkills === 'object' ? ps.lifeSkills : null;
    const dc = ls && ls.dungeonClears;
    if (!dc || typeof dc !== 'object' || Array.isArray(dc)) return 0;
    let n = 0;
    for (const k of Object.keys(dc)) if (dc[k] === true) n++;
    return n;
  },

  async _handleQuestTurnIn(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    /* v2.3.4401: the game paid the hand-in before the worker answered (gold,
       XP, +5 points, his next quest); each refusal below says so */
    if (ps.dying || ps.dead || ps.disconnected) { this._questSilentEcho(session.id); return; }
    const { questId, xpCat, trade } = payload || {};
    if (typeof questId !== 'string') return;
    const rewards = this._QUEST_REWARDS_DATA();
    // Own-property check (see _handleQuestAccept): an inherited key
    // ('constructor' etc.) otherwise passes and farms the unconditional
    // AP reward below (objective/gold/xp are all undefined on it, so
    // only the AP grant fires).  The amulet.js tierKey hazard.
    if (!Object.prototype.hasOwnProperty.call(rewards, questId)) return;
    const reward = rewards[questId];
    if (!reward) return;
    /* v2.3.1669 (owner: "the xp needs to be funneled within one of the
       three primary combat stats so the player must choose which one").
       A prog3 character has no generic XP bar to pay into — every point
       of XP belongs to Melee, Bow or Magic — so the turn-in must name
       one.  Validated BEFORE any mutation: a turn-in that would pay XP
       with nowhere to put it is refused whole rather than half-applied,
       which is what would strand the quest in 'turnedIn' with the reward
       unpaid and no way to retry. */
    const _needsCat = !!(ps.prog3 && reward.xp > 0);
    if (_needsCat && (typeof xpCat !== 'string' || PROG3.SKILLS.indexOf(xpCat) < 0)) { this._questSilentEcho(session.id); return; }   /* v2.3.4401 */
    // Must be 'active' to turn in.  This is the spam-defeat:
    // a cheater can't reclaim the reward by spamming the event,
    // and can't claim a quest they never accepted.
    if (!ps._quests || ps._quests[questId] !== 'active') { this._questSilentEcho(session.id); return; }   /* v2.3.4401; v2.3.5284: no map, nothing active */
    /* v2.3.3179: the accept's rules hold at the hand-in too, for a quest
       accepted before they did (_questBarred) */
    if (this._questBarred(ps, questId, reward, false)) { this._questRefusedEcho(session.id); return; }
    // v2.3.1120: verify the declarative objective before paying.  The
    // old handler validated only the state transition and trusted the
    // completion claim (free gold/XP/AP on request).  Quests without
    // an objective stay client-trusted -- see data.js QUEST_REWARDS
    // header for the whitelist rationale.
    const _obj = reward.objective;
    /* v2.3.3121: one check for every objective type (_questObjectiveMet) --
       trapping's four came in with Beastmaster Bro */
    if (_obj && !this._questObjectiveMet(ps, questId, _obj)) { this._questSilentEcho(session.id); return; }   /* v2.3.4401 */
    /* ═══ v2.3.3525: A TRADE AT THE HAND-IN ═══
       Woodworker Bro's wood_2 (data.js `trade`): "he'll trade you the better
       tier of weapon (after pine) if you turn in a pine one".  Picked HERE,
       after every gate and before anything is paid, as the XP skill is: a
       hand-in with nothing to trade is refused whole (and echoed, so the
       game's prediction snaps back), never paid without its trade. */
    let _trade = null;
    if (reward.trade) {
      _trade = this._questTradePick(ps, reward.trade, trade);
      if (!_trade) { this._questRefusedEcho(session.id); return; }
    }
    /* v2.3.1673: HAND THE ITEMS OVER.  `collect` used to only CHECK that you
       held the items, never take them — which for the tutorial arc would mean
       one stack of remnants satisfying every step at once, and the whole
       five-quest chain collapsing into a single turn-in.  Opt-in via
       `consume` so any future "just prove you own it" collect quest keeps the
       old behaviour.
       Placed AFTER every gate and BEFORE any payout, so a refused turn-in can
       never take the items, and a paid one can never fail to.  Clamped at 0
       because a concurrent path could in principle have drained the stack
       between the check above and here; going negative would turn a bag into
       a debt that no drop can ever pay off. */
    if (_obj && _obj.type === 'collect' && _obj.consume && ps.inventory) {
      this._collectConsume(ps, _obj, _obj.count || 1);
    }
    questStateSet(ps, questId, 'turnedIn', 'turn_in');   /* v2.3.5284: the quest door */
    // v2.3.5097: same commit as the first Mayor payout. This credit never
    // enters a bag or a trade, and repeating the request cannot renew it.
    if (questId === 'tut_1' && ps.lifeSkills?.shardLesson === 'waiting') {
      ps.lifeSkills.shardLesson = bagSawShard(ps) ? 'received'
        : this._shardLessonOn() ? 'ready' : 'closed';
    }
    this._goldGive(ps, reward.gold || 0, 'quest_reward'); /* v2.3.4670: the gold door */
    if (_trade) this._questTradeApply(ps, _trade, reward.trade);   /* v2.3.3525 */
    // XP via _addCombatXp so level-up logic runs (including
    // pool restores via _recomputeMaxes inside).
    if (reward.xp > 0) {
      if (_needsCat) {
        /* Straight into the chosen trained skill — same path a monster
           kill uses, so a quest that pushes you over a threshold levels
           you, grants the point, restores your pools and fires
           prog3_level exactly like fighting for it would. */
        /* v2.3.1727: `flat` — a quest reward is XP already, not damage, so
           it must not be scaled by XP_PER_DMG (which fell to 0.4 in the
           pacing retune).  QUEST_REWARDS numbers are what the player gets. */
        this._prog3AwardXp(session.id, ps, xpCat, reward.xp, { flat: true });
      } else {
        const { leveled } = this._addCombatXp(ps, reward.xp);
        if (leveled) {
          this._recomputeMaxes(ps);
          if (typeof ps.maxHp === 'number') this._hpSet(ps, ps.maxHp, 'quest_level_up');   /* v2.3.4820: the life door */
          if (typeof ps.maxStamina === 'number') ps.stamina = ps.maxStamina;
          if (typeof ps.maxMana === 'number') ps.mana = ps.maxMana;
        }
      }
    }
    ps.achievementPoints = (ps.achievementPoints || 0) + this.QUEST_AP_REWARD;
    /* v2.3.1665: ITEM rewards.  Until now a quest could only pay gold, xp
       and AP, so "the quest giver hands you armor" was unexpressible.
       Failure to grant is deliberately NON-FATAL: a full weapon stash must
       not swallow the whole turn-in (the player would lose the gold and xp
       too and have no way to retry a quest already marked turnedIn). */
    /* v2.3.1687: a reward the worker cannot fit must still reach the player.
       Armour is the one grant with nowhere server-side to overflow into (no
       armour stash, and handoff rule 1 forbids a new rpg-blob field), so when
       the slot is worn it is handed to the CLIENT's armourStash instead —
       exactly the split the shield already uses since v2.3.1683: the worker
       owns "you own this", the client owns where it sits.  Before this it
       returned false and said nothing, so the quest completed, the gold
       landed, and the armour was never mentioned again.
       `_questGrantOverflow` is in-memory scratch — not in _saveRpg's field
       list, so it never persists — read once here and cleared. */
    if (reward.item) {
      questKeptTake(ps, '_questGrantOverflow', 'turn_in_clear');   /* v2.3.5284: the quest door */
      /* v2.3.1692: `item` may be an ARRAY (tut_1 pays the bow AND the staff).
         Granted one at a time so each keeps its own slot rules. */
      const _items = Array.isArray(reward.item) ? reward.item : [reward.item];
      for (const _it of _items) { this._grantQuestItem(ps, _it, session.id); }
      /* v2.3.1695: every armour piece that overflowed to the bag is announced,
         not just the last one (armorSet pays two). */
      const _over = questKeptTake(ps, '_questGrantOverflow', 'turn_in_announce');   /* v2.3.5284: read and emptied in one */
      if (_over && _over.length) {
        const ws0 = this._wsBySessionId(session.id);
        if (ws0) {
          try {
            for (const _piece of _over) {
              this._send(ws0, { type: 'quest_reward_stashed', payload: {
                questId, item: _piece,
              } });
            }
          } catch (e) { /* best effort — the turn-in itself still stands */ }
        }
      }
      /* v2.3.2420: and the weapons that did not fit go to the inbox rather
         than the floor. AFTER the armour announcement so the ordering of
         what the player sees is unchanged. */
      await this._questDrainUnfitWeapons(session.id, ps, 'turnin:' + questId);
    }
    // Unlock next quest in chain.
    if (reward.next && !ps._quests[reward.next]) {
      questStateSet(ps, reward.next, 'available', 'chain_next');   /* v2.3.5284: the quest door */
    }
    /* v2.3.3527: Storyteller (achievements.js: every chain's last quest handed
       in), here and not beside the AP above: the weapons' drain awaits between
       them, and the record's write must go out with the save of its points */
    try { if (this._achvOnQuest) this._achvOnQuest(session.id, ps); } catch (e) { /* never break a hand-in */ }
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
    /* v2.3.3140: handing in the first quest opens the daily quests
       (dailyrewards.js) -- today's three appear now, not at the next login */
    await this._drOnQuestTurnIn(session.id, questId);
  },

  /* ═══ v2.3.3525: THE TRADE AT A HAND-IN (data.js wood_2 `trade`) ═══
     Which weapon goes: one of `trade.types` made of `trade.from` wood --
     `want` (the player's pick on the claim screen: 'bow' or 'staff') when it
     names one of them, else the first type that has one.  The one in your
     hands before one in the bag, so the bow you shoot with is the one that
     gets better.  Returns { type, slot } or { type, idx }, or null when there
     is nothing to trade.  Read only: nothing changes until the hand-in pays
     (_questTradeApply). */
  _questTradePick(ps, trade, want) {
    if (!ps || !trade || !Array.isArray(trade.types) || typeof trade.from !== 'string') return null;
    const from = 'ww_' + trade.from;
    const slotOf = (t) => (t === 'bow' ? 'rangedWeapon' : t === 'staff' ? 'staffWeapon' : null);
    const types = (typeof want === 'string' && trade.types.indexOf(want) >= 0) ? [want] : trade.types;
    const stash = Array.isArray(ps.weaponStash) ? ps.weaponStash : [];
    for (const t of types) {
      const slot = slotOf(t);
      const worn = slot ? ps[slot] : null;
      if (worn && typeof worn === 'object' && worn.type === t && worn.gearBase === from) return { type: t, slot };
      const idx = stash.findIndex((w) => !!w && typeof w === 'object' && w.type === t && w.gearBase === from);
      if (idx >= 0) return { type: t, idx };
    }
    return null;
  },

  /* ...and the trade itself: the SAME weapon, remade in `trade.to` wood --
     its grade, gems, hardening and everything else kept (a Rare pine bow is a
     Rare softwood bow), only its wood, its tier's multiplier and its name
     changed, where it was (in your hands, or at its place in the bag).  No
     ledger row moves: weapons have none (gearprov.js is armour's and
     shields'), and a weapon's signature is read fresh from what it is
     (salvage.js weaponSig). */
  _questTradeApply(ps, pick, trade) {
    if (!ps || !pick || !trade || !Object.prototype.hasOwnProperty.call(WOODWORKING_TIERS, trade.to)) return false;
    const tier = WOODWORKING_TIERS[trade.to];
    const w = pick.slot ? ps[pick.slot] : (Array.isArray(ps.weaponStash) ? ps.weaponStash[pick.idx] : null);
    if (!w || typeof w !== 'object') return false;
    const wood = trade.to.charAt(0).toUpperCase() + trade.to.slice(1);
    const made = { ...w, gearBase: 'ww_' + trade.to, tierMult: tier.tierMult,
      name: wood + ' ' + (pick.type === 'bow' ? 'Bow' : pick.type === 'staff' ? 'Staff' : 'Weapon') };
    if (pick.slot) ps[pick.slot] = made;
    else stashSet(ps, 'weaponStash', made, 'quest_wood', pick.idx);   /* v2.3.5281: the stashes' door */
    return true;
  },

  /* ═══ v2.3.1665: quest item grants ═══
   *
   * Mints the same weapon SHAPE as the forge (gear.js _handleForgeWeapon)
   * so nothing downstream can tell a quest reward from a crafted one --
   * with one deliberate difference: quality is fixed at 'normal' rather
   * than rolled.  A guaranteed reward should not be a slot machine, and a
   * rolled 'godly' here would hand out a damage multiplier the anti-cheat
   * ceiling prices as legitimate.
   *
   * TIER SAFETY: callers must use tierIndex 0 items (see the QUEST_REWARDS
   * header).  Since v2.3.1661 equipping is gated on trained level /
   * defense points, so a high-tier gift would be granted and then refused
   * -- the grant path deliberately does NOT bypass those gates, because a
   * quest item that only works because it skipped the rules is worse than
   * one the player can actually earn.
   *
   * Returns true when something was granted.  Never throws.
   */
  /* ═══ v2.3.2420: THE REWARD THAT DID NOT FIT STILL GETS PAID ═══
     Drains whatever _grantQuestItem could not place into the offline inbox.
     Rule 4: every payout goes through _creditPlayer -- online it applies
     straight to playerState, and when the stash is still full it parks in
     inbox:<id> and is retried at the next join. Rule 5: the opId is
     deterministic and stamped in oplog:, so a reconnect or a crash-retry
     converges instead of minting a second bow.

     Awaits are STORAGE awaits only (_opSeen, _opStamp, _inboxAppend), which
     hold the input gate closed (rule 9) -- no other event interleaves here,
     so this cannot land between a validation and the commit that depends
     on it.

     ═══ v2.3.2421: THE opId NAMES THE WEAPON, NOT ITS ARRAY INDEX ═══
     The first cut keyed on the loop counter -- `...:<tag>:<i>`. Two ways that
     is wrong, and both end in the SILENT LOSS this whole change exists to
     stop, because a deduped credit returns 'dup' and drops the weapon:

       1. The index means nothing about WHICH weapon it is. Change the reward
          list (tut_1 already pays two, and its staff moved here from tut_2 at
          v2.3.1692) and index 0 now names a different weapon than the stamp
          in oplog: was written for. The new weapon is refused as a duplicate
          of the old one.
       2. A weapon can only fit some of the time. Grant it with a FULL stash
          and it inboxes at index 0; free a slot, and the next quest's first
          unfit weapon takes index 0 too.

     So the key is the weapon's own identity -- type plus the gearBase the
     tier is minted into -- with an occurrence counter scoped WITHIN that
     identity, which is the only thing the index was ever legitimately for
     (two identical weapons in one reward, where the second must not dedup
     against the first). Content first means a shifted position is harmless:
     a moved weapon carries its own key with it. */
  _questWeaponOpKey(w) {
    /* Mirrors the minted shape in _grantQuestItem. Sanitised because it lands
       in a storage KEY: anything outside [A-Za-z0-9_-] could collide two
       different weapons onto one key, which is the bug this replaced. */
    const part = (v) => String(v == null ? '' : v).replace(/[^A-Za-z0-9_-]/g, '');
    return part(w && w.type) + '.' + part(w && w.gearBase);
  },

  async _questDrainUnfitWeapons(playerId, ps, tag) {
    const unfit = questKeptTake(ps, '_questWeaponUnfit', 'unfit_drain');   /* v2.3.5284: read and emptied in one */
    if (!unfit || !unfit.length) return 0;
    let n = 0;
    const seen = Object.create(null);   /* rule 4: never a plain {} for a keyed map */
    for (let i = 0; i < unfit.length; i++) {
      const key = this._questWeaponOpKey(unfit[i]);
      const nth = (seen[key] = (seen[key] || 0) + 1);
      try {
        await this._creditPlayer(playerId, {
          opId: 'questitem:' + playerId + ':' + tag + ':' + key + '#' + nth,
          source: 'quest',
          kind: 'weapon',
          payload: { weapon: unfit[i] },
          note: 'quest reward (weapon stash was full)',
        });
        n++;
      } catch (e) { /* one weapon failing must not strand the rest */ }
    }
    return n;
  },

  /* v2.3.2534: `playerId` is the third argument so a granted piece can be
     RECORDED against its owner (gearprov.js).  `ps` carries no id of its
     own, and inferring one by scanning playerState would be a second,
     guessable answer to a question the caller already knows — every call
     site here is inside a handler holding `session.id`, and devtools holds
     the operator's target.  Omitted (the argument absent) the grant still
     works exactly as before and the piece is marked `legacy`: unrecorded
     gear is usable, just not sellable, which is the whole posture. */
  _grantQuestItem(ps, item, playerId) {
    if (!ps || !item || typeof item !== 'object') return false;
    try {
      if (item.kind === 'armor' || item.kind === 'legs') {
        /* ═══ v2.3.1695: ARMOUR GOES TO THE BAG, LIKE EVERYTHING ELSE ═══
           Owner: "Yes make armor behave like a sword."
           Quest weapons have gone to the stash since v2.3.1683 and the shield
           since the same version; armour was the last grant still dressing the
           player itself, and only when the slot happened to be empty — which
           is how the fire-goblin reward ended up ON the character instead of
           in the bag, contradicting the rule the owner set for the sword.
           Now it ALWAYS overflows to the client's armourStash (there is no
           server-side armour stash and handoff rule 1 forbids adding one to
           the rpg blob), and the player equips it themselves.  The worker
           still learns what is worn: equipping sends stats_update, which
           grids.js adopts through the prog3 tier gate.
           An ARRAY because kind:'armorSet' recurses through here — a two-piece
           set must not report only its last piece. */
        const slot = item.kind === 'legs' ? 'legsArmor' : 'armor';
        const _minted = {
          name: String(item.name || 'Quest Armor'),
          tierMult: Math.max(0, Math.min(8, Number(item.tierMult) || 1)),
          slot,
          /* v2.3.1758: the METAL travels with the piece so the client can pick
             its art and its icon from one field instead of matching on the
             display name — a name is a label and gets edited; a material is
             data.  Clamped to a short identifier because it is echoed to every
             client that can see the wearer. */
          mat: item.mat ? String(item.mat).slice(0, 16) : undefined,
          /* v2.3.3142: a grade, only when the item names one -- no quest does;
             the admin test kit does (devtools.js `quality`), so the owner can
             wear and see each grade's look */
          ...(item.quality === 'rare' || item.quality === 'elite' || item.quality === 'godly' ? { quality: item.quality } : {}),
        };
        /* v2.3.2534: record it before it leaves.  This piece goes STRAIGHT to
           the player's browser (quest_reward_stashed) and the server keeps no
           copy of it at all — which is exactly why it needed an id: the id is
           the only thing that comes back able to prove where the piece came
           from.  The row lands in gear_prov:<playerId>, so a crash before the
           announcement still leaves the ownership proof behind. */
        this._gearProvRecord(playerId, slot, _minted, 'quest');
        /* v2.3.4840: the worker's armour stash too (gearstash.js _gearStashLiveAdd) */
        if (this._gearStashLiveAdd) this._gearStashLiveAdd(ps, slot, _minted, 'gear_quest');   /* v2.3.5281: its road */
        questKeep(ps, '_questGrantOverflow', _minted, 'grant_overflow');   /* v2.3.5284: the quest door */
        return false;
      }
      if (item.kind === 'shield') {
        /* v2.3.1676: same empty-slot-only rule as armor — a gift must never
           take away something the player chose.
           v2.3.1683: `ps.shield` is the server's OWNERSHIP record, not a
           statement about what is strapped to the arm.  There is no
           server-side shield stash and handoff rule 1 forbids adding one to
           the rpg blob, so equipped-vs-stashed placement stays where it has
           always lived — the client's `shieldStash` — and wsClient routes a
           newly-granted shield into the BAG rather than onto the arm (the
           owner's "received in inventory first").  Nothing server-side reads
           this field for combat (blocking is computed client-side from
           R._shieldBonus), so the two views cannot disagree about anything
           that affects damage. */
        if (ps.shield) return false;
        ps.shield = questShieldMint(item);   /* v2.3.6800: the one mint, shared with Diego's shelf (shop.js SHIELD_SHELF) */
        /* v2.3.2534: the starter shield is the FIRST piece of gear most
           characters ever own (tut_1 grantOnAccept), so it is also the first
           test of whether provenance reaches a real wardrobe. */
        this._gearProvRecord(playerId, 'shield', ps.shield, 'quest');
        this._recomputeMaxes(ps);
        return true;
      }
      if (item.kind === 'weapon') {
        const isWw = item.weaponType === 'bow' || item.weaponType === 'staff';
        const table = isWw ? this._WOODWORKING_TIERS_DATA() : this._BLACKSMITH_TIERS_DATA();
        if (!Object.prototype.hasOwnProperty.call(table, item.tierKey)) return false;
        const tier = table[item.tierKey];
        const minted = {
          type: item.weaponType,
          tier: 'common',
          tierMult: tier.tierMult,
          element1: null, element2: null,
          isVolatile: false,
          name: String(item.name || 'Quest Weapon'),
          gearBase: isWw ? ('ww_' + item.tierKey) : item.tierKey,
          reforgeBonus: null, hardenBonus: null,
          quality: 'normal',                      // fixed, not rolled -- see header
          hardness: 0, temper: 0,
        };
        /* v2.3.1683 (owner: "I want it to be received in inventory first not
           automatically equipped").  This used to drop the weapon straight
           into its matching equipped slot whenever that slot was empty, and
           only fall back to the stash when it was taken.  For the tutorial
           arc that meant EVERY grant auto-equipped, because a fresh character
           has all three slots empty by design (v2.3.1676) -- so the player
           never saw the sword arrive in their bag and never chose to wield
           it.  Quest weapons now always land in the STASH; equipping is the
           player's move.
           Note this also removes the last auto-equip on the accept path, so
           the town gate is now the only thing standing between a new player
           and walking out with the sword still in the bag.  The gate keys on
           the QUEST RECORD, not on what is equipped (zoneTransitions.js), so
           it still opens -- that is a deliberate design call to raise with
           the owner, not something to "fix" here by tightening the gate.
           Rule 3 of the handoff still applies: check capacity FIRST --
           v2.3.5281: the stashes' door refuses a give past the cap (false),
           so the weapon is kept aside below, never lost. */
        /* ═══ v2.3.2420: A FULL STASH NO LONGER EATS THE REWARD ═══
           Owner: "didn't receive bow and staff after completing first quest",
           on a character old enough to be carrying eight weapons already.
           WEAPON_STASH_CAP is 8, tut_1 pays a bow AND a staff, and this
           branch returned false and said nothing -- while the caller
           discarded the return value, the quest went to 'turnedIn', and the
           gold and xp paid. There is no retry for a turned-in quest, so both
           weapons were gone for good. Resetting the character was the only
           way out, which is what the owner did.

           v2.3.1687 fixed this exact class for ARMOUR (it overflows to the
           client's bag and announces itself) and left weapons behind.

           The refused weapon is now handed to the caller on in-memory scratch
           so it can go through _creditPlayer -- handoff rule 4, "all payouts
           go through _creditPlayer", which parks it in inbox:<id> and drains
           it at the next join once a slot is free. Nothing is minted here and
           nothing is lost.

           SCRATCH, not a blob field: _saveRpg rewrites from a fixed field
           list (rule 1), so this is dropped on the next save by construction
           -- which is what we want, since the credit happens in the same
           handler and rule 5's opId is what survives a crash, not this. */
        /* v2.3.5281: the stashes' door refuses a full bag (false) */
        if (!stashGive(ps, 'weaponStash', minted, 'quest_reward', this)) {
          questKeep(ps, '_questWeaponUnfit', minted, 'weapon_unfit');   /* v2.3.5284: the quest door */
          return false;
        }
        return true;
      }
      /* v2.3.1680: a SET — several pieces in one reward slot, so the mining
         quest can pay upper AND lower body.  Each piece goes through this same
         function, so each keeps the empty-slot-only rule independently: a
         player already wearing a chest piece still receives the legs. */
      if (item.kind === 'armorSet' && Array.isArray(item.pieces)) {
        let any = false;
        for (const piece of item.pieces) { if (this._grantQuestItem(ps, piece, playerId)) any = true; }
        return any;
      }
      if (item.kind === 'inv' && typeof item.key === 'string') {
        if (!ps.inventory) ps.inventory = Object.create(null);
        const n = Math.max(1, Math.min(999, Math.floor(Number(item.n) || 1)));
        /* v2.3.3525: `max` -- the most of it a grant fills to.  The tour's
           tools are `max: 1`: a player who already holds a pickaxe (an old
           save's life_1/life_2 gave one) is not handed a second. */
        const cap = Number(item.max) > 0 ? Math.min(99999, Math.floor(Number(item.max))) : 99999;
        const have = ps.inventory[item.key] || 0;
        if (have >= cap) return false;
        bagGive(ps.inventory, item.key, n, 'quest_item', cap); /* v2.3.4810: the bag door */
        return true;
      }
    } catch (e) { /* a bad reward definition must not break the turn-in */ }
    return false;
  },
};
