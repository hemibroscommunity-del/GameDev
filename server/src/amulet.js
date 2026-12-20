/* ═══ v2.3.1192: SERVER AMULET FORGE (handoff item I follow-up) ═══
 *
 * Until this slice amulets were a 100% client-crafted blob: the client
 * consumed its own localStorage nuggets/bars/gold and wrote R.amulet
 * directly, and the server only ever saw the result at join (whitelisted
 * by _sanitizeAmulet, gear.js, since v2.3.1180).  Two problems:
 *   - forgery: a fresh identity could bootstrap a free legit-shaped
 *     mythic flame amulet (+10.5% authoritative elemDmg,
 *     _computeAttackDamage) without paying the 10-bars/1200g cost;
 *   - legit play was BROKEN server-side: a mid-session craft or gem
 *     slot never reached the worker at all, so the elemDmg bonus never
 *     applied and the join player_state echo stomped the client's
 *     crafted amulet back to the stale stored copy on every reconnect.
 *
 * This mixin makes the worker the amulet mint, on the _handleForgeWeapon
 * pattern (gear.js): validate from SERVER state, consume, mint into ps,
 * _saveRpg, echo player_state.  One client->server event,
 * amulet_forge_request { op, ... }, three ops mirroring the three live
 * client flows (ForgePanel smelt/craft, EnchantPanel gem slot):
 *
 *   op 'smelt'            NUGGETS_PER_BAR goldNuggets -> +1 goldBar
 *   op 'craft' {tierKey}  AMULET_FORGE_TIERS gate: blacksmithing level
 *                         >= minLvl, goldBars >= bars, coins >= goldCost
 *                         -> consume both, mint {tier, gem:null, name},
 *                         blacksmithing XP minLvl*3 (client parity)
 *   op 'gem'   {gem}      requires an equipped amulet + one
 *                         lifeSkills.gems['polished_<gem>'] -> consume,
 *                         set amulet.gem + name, enchanting XP 20
 *
 * Ingredient ledger: goldNuggets/goldBars become server-owned rpg-blob
 * fields (persistence.js).  They were client-local before, so join.js
 * captures the client's claimed counts ONCE (clamped, the v2.3.1021
 * weaponSkills adoption posture) when the stored record predates this
 * slice; stored wins forever after.  Nugget INCOME moves server-side
 * too: _amuletNuggetOnKill rides _resolveMonsterKill (combat.js) with
 * the client's exact monster-kill rate -- the client's local roll is
 * gated off under caps.amuletForge (monsterCombat.js) or kills would
 * double-award.
 *
 * Trust posture notes:
 *   - Denials are SILENT (no reject event), matching forge_weapon: the
 *     client's local prediction may briefly diverge; the next
 *     player_state echo / reconnect heals it (handoff rule 20).
 *   - 'craft' and 'gem' mutate equipped gear, so both sit behind the
 *     guard gear lock (_threatGearLocked, threat.js) like the four
 *     v2.3.1129 equip mutators.  'smelt' is resource conversion only.
 *   - ~~The polished-gem economy is STILL client-local~~ -- MIGRATED
 *     v2.3.1198 (this slice, the successor the v2.3.1192 header named):
 *     the raw-gem kill drop is server-rolled (_gemRawOnKill) and the
 *     Gem Cutter's cut is server-settled (_handleGemCut), so the gem
 *     op's deny-by-default consume now sees legitimately-earned gems.
 *     Gem EXTRACTION (ForgePanel's two Extract buttons) is server-
 *     settled too as of v2.3.1209 (op:'extract' below, caps.gemExtract).
 *     Residual (documented in docs/specs/amulet-forge.md): the
 *     shield/weapon gem-SLOT consumes stay client-local -- their bonuses
 *     are point-of-use effects the server has nothing to validate yet
 *     (v2.3.1139 posture), so they migrate alongside the slots' stats.
 *   - The join-time amulet bootstrap (first connect only) stays as the
 *     legacy-player migration path; its ceiling is unchanged and
 *     documented in elemental-completion.md.
 *
 * v2.3.1192 added no server-emitted event type; v2.3.1198 adds ONE,
 * gem_cut_result (private, the harvest_credit precedent: a cut's
 * outcome is server-owned RNG the client cannot predict), registered
 * in PRIVILEGED_EVENTS -- wire-audit pins it.  Deploy-order safety:
 * caps.amuletForge gates the forge sends + the legacy nugget roll;
 * caps.gems (narrow flag, NOT reused -- a v2.3.1192 worker advertises
 * amuletForge but has no cut op, so a shared flag would silently kill
 * cutting against it) gates the client's gem_cut_request send + its
 * legacy kill-gem roll + local cut roll (rules 19/20). */

import { AMULET_FORGE_TIERS, NUGGETS_PER_BAR, GOLD_NUGGET_MONSTER_DROP, AMULET_GEMS, GEM_CUT_TIERS, GEM_RAW_MONSTER_DROP, GEM_EXTRACT_BASE_COST, BLACKSMITH_TIER_LABELS, WOODWORKING_TIER_LABELS, WEAPON_TYPE_LABELS } from './data.js';
import { GEM_ELEMENTS, gemCount, gemTake, gemGive, gemsIntoBag } from './gems.js';   /* v2.3.3516: gems live in the bag */
import { WEAPON_GEM } from './weapongem.js';   /* v2.3.3516: UNPAID_MAX, the owed XP's bound */

// One-time join-capture clamps for the previously client-local ledger.
// Honest values are tiny (nuggets drop at 1-in-10k kills; mythic needs
// 50 nuggets' worth of bars) -- these bound a tampered localStorage
// claim without punishing any realistic legit hoard.
const AMULET_BOOTSTRAP_NUGGET_CAP = 250;
const AMULET_BOOTSTRAP_BAR_CAP = 50;

// v2.3.1198: per-key clamp for the one-time gem capture (and for any
// gems map the server ever ingests).  Raw gems drop at 5% of kills in
// elemental zones and cutting consumes them, so even a dedicated legit
// hoard sits in the low hundreds; 200 per key bounds a tampered
// localStorage claim without punishing anyone real.
const GEM_BOOTSTRAP_PER_KEY_CAP = 200;
// Client parity: GemcutPanel awards addLifeSkillXp('gemCutting', 15)
// per cut, success or shatter (a literal at the call site, no client
// constant to mirror).
const GEM_CUT_XP = 15;

export const amuletMethods = {
  _amuletClampNuggets(v) {
    const n = Math.floor(Number(v) || 0);
    return Math.max(0, Math.min(AMULET_BOOTSTRAP_NUGGET_CAP, n));
  },

  _amuletClampBars(v) {
    const n = Math.floor(Number(v) || 0);
    return Math.max(0, Math.min(AMULET_BOOTSTRAP_BAR_CAP, n));
  },

  // Gold-nugget drop roll for a monster kill.  Called from
  // _resolveMonsterKill (combat.js) for the KILLER only -- mirrors the
  // client's legacy roll site (monsterCombat.js "GOLD NUGGET DROP",
  // which ran on the killing player's machine).  Caller's _saveRpg +
  // player_state flush carry the credit; no popup event (the client
  // detects the goldNuggets increase in its player_state handler).
  /* v2.3.3209: `hit` -- the kill's one roll landed on the nugget's number
     (killroll.js), or did not; left out (the `killroll: false` switch), it
     rolls on its own as before.  True when it paid one. */
  _amuletNuggetOnKill(ps, hit) {
    if (!ps) return false;
    if (hit === undefined ? Math.random() < GOLD_NUGGET_MONSTER_DROP : hit) {
      ps.goldNuggets = (ps.goldNuggets || 0) + 1;
      return true;
    }
    return false;
  },

  _handleAmuletForge(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    if (ps.dying || ps.dead || ps.disconnected) return;
    const op = payload && payload.op;
    /* v2.3.4880: a refusal of a known op answers the phone with what the
       bench reads (it was a bare return: refusal door, TRAPS §284) */
    const refuse = () => this._refusalEcho(session, ['goldNuggets', 'goldBars', 'coins', 'amulet', 'inventory', 'lifeSkills', 'weapon', 'rangedWeapon', 'staffWeapon', 'shield', 'weaponStash']);

    if (op === 'smelt') {
      if ((ps.goldNuggets || 0) < NUGGETS_PER_BAR) return refuse();
      ps.goldNuggets -= NUGGETS_PER_BAR;
      ps.goldBars = (ps.goldBars || 0) + 1;

    } else if (op === 'craft') {
      // Crafting mints INTO the equipped amulet slot -- a gear change,
      // so the guard lock covers it (threat.js, v2.3.1129 posture).
      if (this._threatGearLocked(session.id, ps)) return;
      const tierKey = payload && payload.tierKey;
      // Own-property check, not truthiness: tierKey '__proto__' or
      // 'constructor' resolves to a truthy INHERITED object whose
      // undefined .bars/.goldCost would sail through every `<` gate and
      // NaN-poison coins (the same prototype-key hazard the duel `away`
      // map fix documents, handoff item L).
      const tier = (typeof tierKey === 'string'
        && Object.prototype.hasOwnProperty.call(AMULET_FORGE_TIERS, tierKey))
        ? AMULET_FORGE_TIERS[tierKey] : null;
      if (!tier) return;
      const bsLvl = (ps.lifeSkills && ps.lifeSkills.blacksmithing && ps.lifeSkills.blacksmithing.level) || 1;
      if (bsLvl < tier.minLvl) return refuse();
      if ((ps.goldBars || 0) < tier.bars) return refuse();
      if ((ps.coins || 0) < tier.goldCost) return refuse();
      ps.goldBars -= tier.bars;
      this._goldTake(ps, tier.goldCost, 'amulet_craft'); /* v2.3.4670: the gold door */
      // Mint mirrors the client mint at ForgePanel "Amulet Crafting"
      // exactly ({tier, gem:null, name}; the old amulet has no stash --
      // it is replaced, same as the client).  Shape is what
      // _sanitizeAmulet whitelists, by construction.
      ps.amulet = { tier: tierKey, gem: null, name: tier.label + ' Gold Amulet' };
      /* v2.3.2534: a forged amulet is the most expensive thing in the game,
         and this is the ONLY path that mints one -- so it is also the only
         amulet that can ever be proved (gearprov.js).  Everything already on
         a character predates the ledger and stays `legacy`: usable, not
         sellable.  Note the mint REPLACES the worn amulet with no stash to
         catch the old one (client parity, v2.3.1192) -- the replaced amulet's
         row is left in the ledger rather than removed, because a row is a
         record of a mint, not an inventory; PR 3's listing gate asks whether
         the player still HOLDS the piece as well as whether we minted it. */
      this._gearProvRecord(session.id, 'amulet', ps.amulet, 'forge');
      // Crafting XP -- client parity: addLifeSkillXp('blacksmithing',
      // at.minLvl * 3) at the craft site.
      this._addLifeSkillXp(ps, 'blacksmithing', (tier.minLvl || 1) * 3);

    } else if (op === 'gem') {
      // Slotting mutates the equipped amulet -- gear-locked too.
      if (this._threatGearLocked(session.id, ps)) return;
      // Server-held amulets are server-minted or sanitizer-whitelisted,
      // but own-property check anyway (see the craft op's tier note).
      if (!ps.amulet || typeof ps.amulet.tier !== 'string'
        || !Object.prototype.hasOwnProperty.call(AMULET_FORGE_TIERS, ps.amulet.tier)) return refuse();
      const gem = payload && payload.gem;
      if (typeof gem !== 'string' || !AMULET_GEMS.has(gem)) return;
      // Consume one polished gem from the server-held lifeSkills.gems
      // map (the client's EnchantPanel source, captured at join).
      // Deny-by-default when the server has none -- see the header's
      // trust-posture note on the client-local gem economy.
      /* v2.3.3516: an elemental gem from the bag (gems.js: the bag, then any
         the old pouch still holds) */
      if (gemCount(ps, gem, false) < 1) return refuse();
      gemTake(ps, gem, false, 1);
      const label = AMULET_FORGE_TIERS[ps.amulet.tier].label;
      ps.amulet.gem = gem;
      ps.amulet.name = label + ' ' + gem.charAt(0).toUpperCase() + gem.slice(1) + ' Amulet';
      // Client parity: addLifeSkillXp('enchanting', 20) at the slot
      // site.  (The client's _questFlags.slottedGem write stays
      // client-side -- rule 18, the server must not write _questFlags
      // mid-session.)
      /* v2.3.2534: the gem slot MUTATES a piece the server may have minted,
         so the provenance row has to follow it (gearprov.js).  Without this
         a reconnect rebuilds the amulet from its mint-time row and the gem
         is gone -- which is not theory: it is what amulet.test.mjs caught
         when the first cut of the resolve rebuilt every path. */
      this._gearProvTouch(session.id, ps.amulet);
      /* v2.3.3513: GEM_SET_XP (400, the owner's decision 11, docs/GEM-PLAN.md;
         was the game's 20) -- once a gem.  v2.3.3516: for a gem this player
         made (weapongem.js _gemSetXp, "THE XP, ONCE A GEM"). */
      this._gemSetXp(ps, gem);

    } else if (op === 'extract') {
      // v2.3.1209: pull gems/elements back out of a SERVER-held gear
      // blob, credit polished gems, charge coins.  Mirrors ForgePanel's
      // two Extract sites -- the last client-local gem mutations
      // (amulet-forge.md "Residuals").  Equipped targets are the four
      // gearBase-bearing slots ForgePanel's extract list renders:
      // 'weapon'/'rangedWeapon'/'staffWeapon' (elements) and 'shield'
      // (a single gem).  The AMULET is deliberately NOT here: its
      // extract button never renders (the list filters on
      // s.item.gearBase, which amulets lack -- dead code, documented in
      // amulet-forge.md's trust posture), so per the dormant-content
      // rule no server support is built for it.  'stash' extracts a
      // weaponStash entry by stashIdx.
      const target = payload && payload.target;
      let item = null;
      if (target === 'weapon' || target === 'rangedWeapon'
        || target === 'staffWeapon' || target === 'shield') {
        // Equipped-gear mutation -> guard gear lock (the craft/gem
        // posture; threat.js v2.3.1129).
        if (this._threatGearLocked(session.id, ps)) return;
        item = ps[target];
      } else if (target === 'stash') {
        // Stash weapons are not equipped, so no gear lock (matching the
        // gear.js stash ops).  Index-addressed like _handleUnstash.
        const idx = this._gidPlace(ps, payload && payload.stashIdx, payload && payload.gid);   /* v2.3.5196: by its id when sent (gidnames.js) */
        if (!Array.isArray(ps.weaponStash)
          || !Number.isInteger(idx) || idx < 0 || idx >= ps.weaponStash.length) return;
        item = ps.weaponStash[idx];
      } else {
        return; // unknown target -- deny by default
      }
      if (!item) return refuse();
      // Shield yields its single .gem; every weapon slot (equipped or
      // stashed) yields element1/element2.
      const kind = target === 'shield' ? 'shield' : 'weapon';
      // Read-only first: what polished gems would this yield, and what
      // does it cost?  Only mutate after the coin gate passes (no
      // partial spend on a rejected extract).
      const gained = this._extractableGems(item, kind);
      /* v2.3.7431: removing a shard costs the same, but returns nothing
         for that slot. A real second gem still comes back. */
      if (!gained.length && !(kind === 'weapon' && item.shardLand && item.element1)) return refuse();
      const cost = this._gemExtractCost(item);
      if ((ps.coins || 0) < cost) return refuse();
      this._goldTake(ps, cost, 'gem_extract'); /* v2.3.4670: the gold door */
      /* v2.3.3516: back into the BAG (gems.js) -- an elemental gem, the item
         the gem plan's decision 5 makes it */
      for (const key of gained) gemGive(ps, key.slice('polished_'.length), false, 1);
      /* v2.3.3513 counted these as come back, so setting one again paid no
         XP.  v2.3.3516: a gem taken out is owed nothing -- only a gem a
         player MAKES is (weapongem.js "THE XP, ONCE A GEM"), so there is
         nothing to count here. */
      this._stripGems(item, kind);
      /* ═══ v2.3.2537: THE ROW FOLLOWS THIS MUTATION TOO ═══
         _stripGems REWRITES the piece in place -- a shield loses its `gem`
         and has its display name rebuilt.  A shield is something this server
         mints (tut_1's Pine Shield is the first gear most characters own), so
         without this the ledger's stored copy keeps the gem that was just
         extracted.  The gem-SLOT op above already called this; the extract op
         did not, which is the same miss in the same file.

         It matters more than it looks: v2.3.2535 makes rebuilding a piece
         from its row routine (equipping by name), and against a stale row
         extract -> unequip -> re-equip hands the gem back.  Free gems on a
         loop.  Caught by the review of #648 before that PR existed.

         Called unconditionally: _gearProvTouch is a no-op for a piece with no
         id, which covers the weapon and stash-weapon targets this op also
         serves, so there is no branch here to get wrong later. */
      this._gearProvTouch(session.id, item);

    } else {
      return; // unknown op -- deny by default
    }

    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) this._sendPlayerState(ws, session.id);
  },

  /* ═══ v2.3.1209: gem-extraction helpers (op:'extract' above) ═══ */

  // Polished-gem keys an item currently yields on extraction (read-only,
  // so the coin gate can run before any mutation).  Shield carries a
  // single .gem; weapons carry element1/element2.  Only a real element
  // (AMULET_GEMS) mints a polished gem -- a junk element on a tampered
  // blob is still stripped by _stripGems, just never paid out.
  _extractableGems(item, kind) {
    const out = [];
    if (kind === 'shield') {
      /* v2.3.3172: only a shield this server MADE (gearprov.js `prov:
         'minted'`, rebuilt from its own ledger copy).  No server path ever
         slots a shield gem -- the shield's gem slot is still the game's own
         (ARCHITECTURE-HANDOFF backlog A) -- so a gem on any other shield is
         one the server never took.  Since v2.3.3091's shield_wear, a shield
         adopted from the join's bag claim (shape-checked only, `gem` kept)
         can be put on the arm, and this paid a polished gem for each one,
         for a coin (its claimed tierMult): ~31 a join, any element.  Such a
         shield keeps its gem; it just cannot be cashed in. */
      if (item.prov === 'minted' && item.gem && AMULET_GEMS.has(item.gem)) out.push('polished_' + item.gem);
    } else {
      /* v2.3.3516: any gem element (gems.js GEM_ELEMENTS) -- a weapon's Flora
         gem (the gem plan's decision 7) is not an amulet's, and comes back too */
      if (!item.shardLand && item.element1 && GEM_ELEMENTS.has(item.element1)) out.push('polished_' + item.element1);
      if (item.element2 && GEM_ELEMENTS.has(item.element2)) out.push('polished_' + item.element2);
    }
    return out;
  },

  // Mirror of src/data/items.js gemExtractCost AS THE CLIENT CALLS IT:
  // ForgePanel invokes gemExtractCost(item) with NO tier-table args, so
  // that fn's BLACKSMITH/WOODWORKING fallbacks are always undefined and
  // the live cost is simply ceil(base * (item.tierMult || 1)) -- an
  // amulet (no tierMult) pays the flat base.  Matching it exactly keeps
  // the coin gate in lockstep with the button the player tapped; a
  // table-fallback here would reject spends the client predicted.
  _gemExtractCost(item) {
    return Math.ceil(GEM_EXTRACT_BASE_COST * ((item && item.tierMult) || 1));
  },

  // Strip the extracted gems/elements and rebuild the display name so
  // the player_state echo matches ForgePanel's optimistic prediction
  // exactly (the client wholesale-replaces the blob from the echo, name
  // included -- wsClient.js).  Weapons also reset the elemental RARITY
  // tier to common + clear isVolatile (ForgePanel does both; element1 on
  // a flame-amulet wearer is authoritative damage, combat.js:319, so
  // this is a real strip, not just cosmetics).
  _stripGems(item, kind) {
    if (kind === 'shield') {
      item.gem = null;
      item.name = (BLACKSMITH_TIER_LABELS[item.gearBase] || 'Basic') + ' Shield';
    } else {
      delete item.shardLand;
      item.element1 = null;
      item.element2 = null;
      item.isVolatile = false;
      item.tier = 'common';
      const base = (item && item.gearBase) || '';
      const tierLabel = base.startsWith('ww_')
        ? (WOODWORKING_TIER_LABELS[base.slice(3)] || 'Basic')
        : (BLACKSMITH_TIER_LABELS[base] || 'Basic');
      item.name = tierLabel + ' ' + (WEAPON_TYPE_LABELS[item.type] || 'Weapon');
    }
  },

  /* ═══ v2.3.1198: polished-gem income (the v2.3.1192 successor slice) ═══ */

  // Whitelist + clamp a gems map.  Valid keys are raw_/polished_ ×
  // AMULET_GEMS (the nine elements, 18 keys total) -- anything else is
  // dropped (a tampered localStorage could otherwise stuff thousands of
  // junk keys into the rpg blob, the _questKills bloat posture).
  // Values floor to integers in [1, GEM_BOOTSTRAP_PER_KEY_CAP]; zero /
  // negative / NaN entries are dropped (the live maps delete-at-zero).
  /* v2.3.3172: `cap` -- the 200 ceiling is for a CLAIM (and for a record
     that may still hold an old unclamped bootstrap capture).  A map the
     server has been keeping since its capture stamp is its own: kills and
     cuts add to it with no ceiling, so clamping it at every join deleted
     what the server itself had paid. */
  _sanitizeGems(raw, cap = GEM_BOOTSTRAP_PER_KEY_CAP) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const k of Object.keys(raw)) {
      let gem = null;
      if (k.startsWith('raw_')) gem = k.slice(4);
      else if (k.startsWith('polished_')) gem = k.slice(9);
      if (!gem || !AMULET_GEMS.has(gem)) continue;
      const n = Math.floor(Number(raw[k]));
      if (!Number.isFinite(n) || n <= 0) continue;
      out[k] = Math.min(cap, n);
    }
    return out;
  },

  // Join-time adoption of the previously client-local gem economy.
  // Called from _handleJoin for BOTH branches (stored + first-connect
  // bootstrap), before the join path's final _saveRpg:
  //   - always heal/clamp whatever gems map the server currently holds
  //     (the stored blob, or the wholesale lifeSkills bootstrap capture
  //     -- which used to ingest gems UNCLAMPED);
  //   - if the stored record predates this slice (no gemsCaptured
  //     stamp), fold the client's claimed counts in ONCE, per-key
  //     max-merge (max, not add: the stored map already contains
  //     whatever the original bootstrap captured, and adding would
  //     double-count it).  The v2.3.1021 weaponSkills / v2.3.1192
  //     nugget-ledger capture posture.
  //   - stamp ps.gemsCaptured so every later reconnect ignores the
  //     claim (stored wins forever; persisted via the _saveRpg fixed
  //     list, persistence.js).
  _gemsAdoptOnJoin(ps, stored, claimedLifeSkills) {
    if (!ps) return;
    if (!ps.lifeSkills || typeof ps.lifeSkills !== 'object') ps.lifeSkills = {};
    /* v2.3.3172: whitelisted always, but clamped only when the record
       predates its capture stamp (the old unclamped bootstrap capture is
       what the clamp heals).  A stamped record's counts are the server's
       own: a long cutting session past 200 of one gem lost the excess to
       the next join. */
    ps.lifeSkills.gems = this._sanitizeGems(ps.lifeSkills.gems,
      stored && stored.gemsCaptured ? Infinity : GEM_BOOTSTRAP_PER_KEY_CAP);
    if (!(stored && stored.gemsCaptured)) {
      const claim = this._sanitizeGems(claimedLifeSkills && claimedLifeSkills.gems);
      for (const k of Object.keys(claim)) {
        ps.lifeSkills.gems[k] = Math.max(ps.lifeSkills.gems[k] || 0, claim[k]);
      }
    }
    ps.gemsCaptured = true;
    /* ═══ v2.3.3516: THE POUCH INTO THE BAG, AND THE XP OWED ═══
       Every gem in the pouch moves into the BAG (gems.js gemsIntoBag: the gem
       plan's decision 5) -- at every join, as the capture above is a writer of
       the pouch that runs after any stored record was loaded; an empty pouch
       moves nothing.  First, the XP its polished gems are owed (weapongem.js
       "THE XP, ONCE A GEM"): the pouch never traded, so every polished gem in
       it was made by this player -- each one owed its 400, less the ones that
       came back out of gear (v2.3.3513's `gemsBack`), which paid going in.  A
       raw gem is owed when it is combined.  `gemsBack` goes with the move: the
       XP is counted by the gems made now. */
    const pouch = ps.lifeSkills.gems;
    const back = ps.lifeSkills.gemsBack && typeof ps.lifeSkills.gemsBack === 'object' && !Array.isArray(ps.lifeSkills.gemsBack)
      ? ps.lifeSkills.gemsBack : null;
    if (pouch && typeof pouch === 'object') {
      for (const k of Object.keys(pouch)) {
        if (k.indexOf('polished_') !== 0) continue;
        const e = k.slice(9);
        if (!GEM_ELEMENTS.has(e)) continue;
        const held = Math.max(0, Math.floor(Number(pouch[k]) || 0));
        const came = back && Object.prototype.hasOwnProperty.call(back, e) ? Math.max(0, Math.floor(Number(back[e]) || 0)) : 0;
        if (held - came > 0) this._gemMade(ps, e, held - came);
      }
    }
    gemsIntoBag(ps);
    delete ps.lifeSkills.gemsBack;
    /* the owed count, healed: an element's own key, a whole number of at least
       1, at most UNPAID_MAX -- anything else dropped.  Kept as an object (the
       page never drops a lifeSkills key the worker leaves out) */
    const owed = ps.lifeSkills.gemsUnpaid;
    if (owed !== undefined) {
      const healed = {};
      if (owed && typeof owed === 'object' && !Array.isArray(owed)) {
        for (const k of Object.keys(owed)) {
          if (!GEM_ELEMENTS.has(k)) continue;
          const n = Math.min(WEAPON_GEM.UNPAID_MAX, Math.floor(Number(owed[k]) || 0));
          if (n > 0) healed[k] = n;
        }
      }
      ps.lifeSkills.gemsUnpaid = healed;
    }
  },

  // Raw-gem drop roll for a monster kill.  Called from
  // _resolveMonsterKill (combat.js) for the KILLER only, right beside
  // _amuletNuggetOnKill -- mirrors the client's legacy roll site
  // (monsterCombat.js "GEM DROP FROM MONSTER KILL": zone element only,
  // client rate, now gated off under caps.gems).  Caller's _saveRpg +
  // player_state flush carry the credit; the client fires the "Raw X
  // Gem!" popup off the raw_<elem> increase in its player_state
  // handler (the v2.3.1192 goldNuggets-popup pattern).  Dungeon zones
  // have no _getZoneConfig entry -> no roll, matching the reward
  // posture of dungeon.js (instances pay via their own tables).
  /* v2.3.3209: `hit`, as the nugget's -- the kill's one roll on the raw gem's
     numbers, which a monster of a zone with no such element has none of
     (killroll.js _killRollCan reads the same element).  True when it paid. */
  _gemRawOnKill(ps, zone, hit) {
    if (!ps) return false;
    /* v2.3.3516: raw gems come only from cracking shards (shardcrack.js; the
       gem plan's decision 1) -- none off a kill while that is on.  The kill
       roll has no raw gem then either (killroll.js _killRollCan); this is
       the roll-it-yourself road the kill roll's own switch leaves. */
    if (typeof this._shardCrackOff === 'function' && !this._shardCrackOff()) return false;
    const cfg = this._getZoneConfig(zone);
    const elem = (cfg && cfg.element) || null;
    if (!elem || !AMULET_GEMS.has(elem)) return false;
    if (hit === undefined ? Math.random() >= GEM_RAW_MONSTER_DROP : !hit) return false;
    gemGive(ps, elem, true, 1);   /* v2.3.3516: into the bag (gems.js) */
    return true;
  },

  // Gem Cutter settle: gem_cut_request { gem }.  Validates the raw gem
  // from SERVER state, consumes it, rolls success against the
  // SERVER-held gemCutting level (GEM_CUT_TIERS -- fixed table walked
  // descending, exactly the GemcutPanel formula), mints the polished
  // gem on success, gemCutting XP either way (client parity).  NOT a
  // timing minigame (single tap + pure RNG), so no cook-style rate
  // limit / physics floor: every attempt consumes a server-held raw
  // gem, which is the supply bound.  No gear mutation -> no gear lock.
  // Outcome feedback rides the private gem_cut_result event (the
  // harvest_credit precedent: server-owned RNG the client cannot
  // predict; registered in PRIVILEGED_EVENTS, index.js).
  _handleGemCut(session, payload) {
    if (!session || !session.id) return;
    const ps = this.playerState[session.id];
    if (!ps) return;
    if (ps.dying || ps.dead || ps.disconnected) return;
    /* v2.3.3516: refused while the crack and the combine are on
       (shardcrack.js): an elemental gem takes THREE raw gems now (the gem
       plan's decision 3), and a page from before this version would make one
       from one.  Its own prediction took a raw gem off, so the gems go back
       to it. */
    if (typeof this._shardCrackOff === 'function' && !this._shardCrackOff()) {
      const w0 = this._wsBySessionId(session.id);
      if (w0) this._resendPlayerState(w0, session.id, ['inventory', 'lifeSkills']);
      return;
    }
    const gem = payload && payload.gem;
    if (typeof gem !== 'string' || !AMULET_GEMS.has(gem)) return;
    /* v2.3.3516: from the bag (gems.js) */
    /* v2.3.4880: no uncut gem of that kind -- the phone's cut took one off
       (the crack's refusal above), so the bag goes back to it (refusal door) */
    if (!gemTake(ps, gem, true, 1)) return this._refusalEcho(session, ['inventory', 'lifeSkills']);
    // Success rate from the server-held skill level -- a modified
    // client can't claim a Perfect Cut rate at level 1.
    const gcLvl = (ps.lifeSkills.gemCutting && ps.lifeSkills.gemCutting.level) || 1;
    let successRate = 0.6;
    const tierKeys = Object.keys(GEM_CUT_TIERS);
    for (let i = tierKeys.length - 1; i >= 0; i--) {
      if (gcLvl >= GEM_CUT_TIERS[tierKeys[i]].minLvl) {
        successRate = GEM_CUT_TIERS[tierKeys[i]].successRate;
        break;
      }
    }
    const success = Math.random() < successRate;
    /* v2.3.3516: into the bag -- a gem this player made, so its set pays
       the Enchanting XP (weapongem.js "THE XP, ONCE A GEM") */
    if (success) { gemGive(ps, gem, false, 1); this._gemMade(ps, gem, 1); }
    const { leveled, newLevel } = this._addLifeSkillXp(ps, 'gemCutting', GEM_CUT_XP);
    this._saveRpg(session.id, ps);
    const ws = this._wsBySessionId(session.id);
    if (ws) {
      this._sendPlayerState(ws, session.id);
      try {
        this._send(ws, {
          type: 'gem_cut_result',
          payload: { gem, success, leveled, newLevel },
        });
      } catch (e) {}
    }
  },
};
