/* ═══ v2.3.3092: BARS INTO ARMOUR ═══
 *
 * Asked "Should smelted bars make armour?", the owner said "Yes".  It is the
 * second half of the loop they asked for when smelting shipped ("Make ore
 * smelt in to bars.  Bars into armor.", smelting.js): until now a bar was
 * only worth its vendor price.
 *
 * The blacksmith's Armour tab (SmithyPanel.jsx) forges a TORSO or GREAVES in
 * the metal of the bars it takes -- copper, iron or black steel -- each the
 * same piece a monster drops, the daily chest pays or a quest grants
 * (`{name, mat, slot, tierMult, quality}`), on the armour's own ladder of
 * whole steps (copper 1, iron 2, black steel 3; docs/specs/monster-drops.md,
 * "Two ladders, one metal").  So nothing new has to learn to draw, wear or
 * price it: black steel asks for 5 Defense through armorDefReq like any
 * third-tier piece, and its quality is rolled as every piece's is
 * (_rollWeaponQuality: rare, elite, the 1-in-2,000,000 godly).
 *
 * NO gearBase AND NO type on the piece: either one moves it off the armour
 * ladder (data.js isArmourLadderPiece) and prices it from the weapon table.
 *
 * SERVER-SETTLED (rule 20).  The client sends `forge_armor { recipe }` -- a
 * key, nothing else -- and does not touch its own bag.  The worker takes the
 * bars from ITS copy, mints the piece into the provenance ledger (src
 * 'forge', as the amulet bench does), pays the Smithing XP, saves, and
 * answers `forge_armor_result { recipe, piece, xp, leveled, fromLevel,
 * newLevel }`; the game puts the piece in its bag (wsClient
 * _applyLootCredit, the daily chest's own path) and the worker adopts it by
 * its id at the next join (gearstash.js), as it does a dropped piece.
 *
 * ONE KEY, OWN-PROPERTY.  RECIPES is looked up with hasOwnProperty, so
 * '__proto__' / 'constructor' forge nothing (TRAPS #6).  Synchronous, one
 * mutation, so no opId -- the shape of smelt_bar and forge_weapon.
 *
 * DEPLOY ORDER (rule 19).  caps.armorforge gates the client's Armour tab:
 * an older worker has no case for forge_armor and would rebroadcast it to the
 * room.  KILL SWITCH (lower case, TRAPS §117): `armorforge: false` in
 * liveflags refuses every forge and un-advertises the cap; bars and armour
 * already made are untouched. */

import { bagTake } from './bag.js'; /* v2.3.4810: the bag door */

/* v2.3.7468. Copper through Worldbreaker. See makeArmorForge for
   the shared shape. Only a shield has gearBase. The original six keys
   still cost the same five bars. The rest use the sword's bar or ore cost. */
import { ARMOR_FORGE } from './data.js';
import { gearStashCap } from './gearstash.js';
import { stashGive } from './stash.js';
import { forgeResource } from './forgeladder.js';
export { ARMOR_FORGE };

export const armorForgeMethods = {
  _armorForgeOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'armorforge') && !f.armorforge);
  },

  _armorForgeFullOn() {
    return !this._armorForgeOff() && !this._forgeLadderOff();
  },

  /* forge_armor { recipe, material? }. Returns the result sent, or null when refused
     (v2.3.4880: the bag and skill echoed back, the refusal door; the panel says "Could not
     forge" when no receipt comes). */
  _handleForgeArmor(session, payload) {
    if (!session || !session.id || this._armorForgeOff()) return null;
    const { recipe: key, material } = payload || {};
    if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(ARMOR_FORGE.RECIPES, key)) return null;
    const r = ARMOR_FORGE.RECIPES[key];
    const ps = this.playerState[session.id];
    if (!ps || ps.dying || ps.dead || ps.disconnected || !ps.inventory) return null;

    const lvl = (ps.lifeSkills && ps.lifeSkills.blacksmithing && ps.lifeSkills.blacksmithing.level) || 1;
    /* v2.3.4880: refused for the level or the bars, the bag and the skill go
       back to the phone (it was silent: the refusal door) */
    if (lvl < r.minLvl) { this._refusalEcho(session, ['inventory', 'lifeSkills']); return null; }
    const shield = r.slot === 'shield';
    const full = this._armorForgeFullOn();
    if ((shield || r.ore || r.minLvl > 10) && !full) {
      this._refusalEcho(session, ['inventory', 'lifeSkills']);
      return null;
    }
    const source = forgeResource(r, material, full);
    const cost = r.bars || r.oreCost;
    const have = source && Math.floor(Number(ps.inventory[source]) || 0);
    const field = shield ? 'shieldStash' : r.slot === 'armor' ? 'armorStash' : 'legsStash';
    if (!source || !(have >= cost) || (Array.isArray(ps[field]) && ps[field].length >= gearStashCap())) {
      this._refusalEcho(session, ['inventory', 'lifeSkills', field]);
      return null;
    }

    /* minted into the ledger before it leaves -- the daily chest's and the
       loot pickup's order (dailychest.js, index.js) */
    const piece = { name: r.name, mat: r.mat, slot: r.slot, tierMult: r.tierMult };
    if (shield) {
      // Like the shop shield, the stash holds the object the ledger stamps.
      // Shields do not roll body armour quality. Their metal sets block cost.
      piece.gearBase = r.gearBase;
      piece.tier = 'common';
      if (!stashGive(ps, 'shieldStash', piece, 'shield_forge', this)) {
        this._refusalEcho(session, ['inventory', 'lifeSkills', 'shieldStash']);
        return null;
      }
    } else piece.quality = this._rollWeaponQuality();
    bagTake(ps.inventory, source, cost, 'armor_forge');
    this._gearProvRecord(session.id, r.slot, piece, 'forge');
    /* v2.3.4840: into the worker's armour stash too, so a No man's land loss
       can take it this session (gearstash.js _gearStashLiveAdd) */
    if (!shield && this._gearStashLiveAdd) this._gearStashLiveAdd(ps, r.slot, piece, 'gear_forge');   /* v2.3.5281: its road */

    const res = this._addLifeSkillXp(ps, 'blacksmithing', r.xp);
    /* v2.3.3525: armour made counts for the tour's smith_2 as a sword does
       (quests.js `craft` 'smith'), saved with the piece */
    try { this._creditQuestObjective(session.id, 'craft', 'smith'); } catch (e) { /* a quest must never undo the forge */ }
    /* v2.3.3527: an Elite or Godly piece is an achievement (achievements.js),
       riding this save */
    try { if (this._achvOnPiece) this._achvOnPiece(session.id, ps, piece, 'forge'); } catch (e) { /* never break a forge */ }
    this._saveRpg(session.id, ps);
    const result = { recipe: key, piece, xp: r.xp, leveled: !!res.leveled, fromLevel: lvl, newLevel: res.newLevel };
    const ws = this._wsBySessionId(session.id);
    if (ws) {
      try { this._send(ws, { type: 'forge_armor_result', payload: result }); } catch (e) { /* the forge is saved */ }
      this._sendPlayerState(ws, session.id);
    }
    return result;
  },
};
