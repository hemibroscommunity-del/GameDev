/* ═══ v2.3.3091: THE WORKER LEARNS WHICH SHIELD IS ON YOUR ARM ═══
 *
 * Asked "Shields and outfits in no man's land?" -- No man's land's open
 * question (docs/specs/no-mans-land.md, "Decisions for the owner"): a spare
 * shield stayed in your bag on an ordinary loss there because nothing told
 * the worker which shield you WEAR -- the owner said "Yes".
 *
 * Until now the shield was the one piece of gear the worker could not place.
 * Equipping one is a purely local move in the game (ItemDetailPopup,
 * equipActions.js: R.shield <-> R.shieldStash), and `ps.shield` was the
 * worker's OWNERSHIP record (quests.js v2.3.1683: "not a statement about
 * what is strapped to the arm").  So a worn shield and a spare looked alike
 * here, and No man's land took neither.
 *
 * Now the game says so, the way it says which armour you wear: whenever the
 * shield on your arm changes (and once on every join) it sends
 *
 *     shield_wear { gid }        -- a recorded piece, named by its id
 *     shield_wear { sig }        -- a piece from before the ledger (no id),
 *                                   by the signature both sides already use
 *                                   (name|gearBase|tierMult|tier)
 *     shield_wear { none: true } -- nothing on the arm
 *
 * and `ps.shield` becomes the shield you WEAR, `ps.shieldStash` the ones you
 * carry -- the armour's own model (grids.js armorRef), so No man's land's
 * loss treats a spare shield exactly as a spare torso (nomansland.js).
 *
 * ONLY A SHIELD YOU OWN.  The named piece must be one the worker already
 * holds for you: on your arm, in its copy of your bag (gearstash.js adopts
 * the bag at join, the auction house and the mail credit into it), or -- by
 * id -- in your provenance ledger.  Nothing is described on the wire, so
 * nothing can be inflated.  A piece the worker does not know leaves
 * everything as it was and marks the arm UNKNOWN for the session, and No
 * man's land then takes no shield (the fail-safe it always had).
 *
 * NO GATES.  Blocking is computed by the game (R._shieldBonus) and the
 * worker never refused a shield before; refusing one now would only make
 * the two disagree about which shield is spare -- the one thing this
 * message exists to settle.
 *
 * WHAT MOVES.  The piece you now wear leaves the bag list (that ONE copy)
 * and the one you wore goes into it, unless a copy of it is already there
 * (bagIt says why).  Nothing is ever deleted: a stale copy
 * the bag list may still carry from an earlier join (a piece put on since)
 * stays, and No man's land already treats such a copy as the piece you
 * wear (same id, or the same signature for a piece with none).
 *
 * `ps._shieldKnown` (runtime only, never saved: rule 1) says the game has
 * told this session which shield it wears.  A game too old to say leaves it
 * unset, and No man's land takes no shield from that player.
 *
 * DEPLOY ORDER (rule 19): the game sends shield_wear only when the worker
 * advertises caps.shieldwear -- an older worker would rebroadcast an unknown
 * type to the room.  An older game never sends it, and keeps every shield in
 * No man's land, as before.  KILL SWITCH (lower case, TRAPS §117):
 * `shieldwear: false` in liveflags un-advertises it, ignores every report,
 * and No man's land takes no shield on an ordinary loss again. */
import { GEAR_PROV_FIELD } from './gearprov.js';
import { stashGive, stashTake, stashSet } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2) */

export const SHIELD_WEAR = Object.freeze({
  /* the longest id or signature the worker reads */
  GID_MAX: 40,
  SIG_MAX: 200,
});

/* the shield's signature: wsClient.js `_shSig`, gearstash.js stashSig and
   nomansland.js sigOf all spell it this way */
export function shieldSig(p) {
  return p && typeof p === 'object' ? [p.name || '', p.gearBase || '', p.tierMult == null ? '' : p.tierMult, p.tier || ''].join('|') : '';
}

const gidOf = (p) => (p && typeof p === 'object' && typeof p.gid === 'string' && p.gid ? p.gid : null);
/* one piece, as both sides count pieces: by id, or by signature for two
   pieces neither of which has one */
const samePiece = (a, b) => {
  const ga = gidOf(a), gb = gidOf(b);
  if (ga || gb) return ga === gb;
  return shieldSig(a) === shieldSig(b);
};
/* the shield you took off goes into the bag list -- unless a copy of it is
   already there (an earlier join's): the bag is re-offered and merged on every
   join (gearstash.js, the larger count wins), so one copy too few here is
   made up then, and one too many would be a second shield for whoever takes
   the bag in No man's land */
/* v2.3.5281: through the stashes' door, by its caller's road */
function bagIt(ps, field, piece, road) {
  const bag = Array.isArray(ps[field]) ? ps[field] : [];
  return !piece || bag.some((p) => p && typeof p === 'object' && samePiece(p, piece)) ||
    stashGive(ps, field, piece, road);
}

export const shieldWearMethods = {
  /* v2.3.7472: shield_wear and the old unequip_request both need a
     successful deposit before clearing the arm. */
  _stowShield(ps) {
    return bagIt(ps, GEAR_PROV_FIELD.shield, ps.shield, 'shield_off');
  },

  _shieldWearOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'shieldwear') && !f.shieldwear);
  },

  /* shield_wear: which shield is on the arm.  Returns 'worn' | 'none' |
     'same' | 'unknown' | 'fight' (v2.3.4510, the fight lock) | null (refused
     outright) -- for the tests; the game is answered by the player_state
     echo, as for armour. */
  _handleShieldWear(session, payload) {
    if (this._shieldWearOff() || !session || !session.id) return null;
    const ps = this.playerState[session.id];
    if (!ps || !payload || typeof payload !== 'object') return null;
    const field = GEAR_PROV_FIELD.shield;
    const bag = () => (Array.isArray(ps[field]) ? ps[field] : []);   /* v2.3.5281: the door makes the list */
    const worn = ps.shield && typeof ps.shield === 'object' ? ps.shield : null;

    if (payload.none === true && !this._stowShield(ps)) {
      this._refusalEcho(session, ['shield', 'shieldStash']);
      return null;
    }
    if (payload.none === true) {
      ps.shield = null;
      ps._shieldKnown = true;
      if (worn) {
        this._shieldWearSaved(session.id, ps);
        /* v2.3.7191: "answered by the player_state echo", and this sends
           none: the echo rode the regen flush, which since v2.3.7183's fast
           path sees only the pools.  A shield coming on or off is told all
           the same, by the regen tick's bars check (partners.js: the Stamina
           bar's partner is a shield; your own DEF and ELO go with it), but
           not under `partners: false`, and not one shield swapped for
           another, below (measured on v2.3.7183, 2026-12-07).  Owed, so the
           answer does not hang on another system's switch: the next regen
           flush is the whole compare (persistence.js PS_FLUSH; suite
           perf-hotpaths 1k). */
        if (this._playerStateOwed) this._playerStateOwed(ps);
      }
      return 'none';
    }

    const gid = typeof payload.gid === 'string' && payload.gid && payload.gid.length <= SHIELD_WEAR.GID_MAX ? payload.gid : null;
    const sig = !gid && typeof payload.sig === 'string' && payload.sig && payload.sig.length <= SHIELD_WEAR.SIG_MAX ? payload.sig : null;
    if (!gid && !sig) return null;
    const same = (p) => (gid ? gidOf(p) === gid : !gidOf(p) && shieldSig(p) === sig);

    /* already on the arm: nothing moves */
    if (worn && same(worn)) {
      ps._shieldKnown = true;
      return 'same';
    }
    /* from the bag: that ONE copy leaves it */
    let piece = null;
    const at = bag().findIndex((p) => p && typeof p === 'object' && same(p));
    if (at >= 0) piece = { ...bag()[at] };  // inspect a copy before withdrawing the actual shield
    /* by id, a piece the ledger says is yours though no list holds it */
    else if (gid && this._gearProvPieceByRef) piece = this._gearProvPieceByRef(session.id, 'shield', gid);
    if (!piece) {
      /* v2.3.4510: ...but not in a fight with a player in No man's land
         (fightlock.js, `fightlockequip`): a report naming a shield the worker
         does not hold, sent then, was a modified phone's way to keep every
         spare shield from the killer.  The arm stays as the worker knew it;
         nothing moves either way, so the phone has nothing to put back.
         (Putting a held spare ON is not refused: which shield is on the arm
         is still the phone's to say -- wsClient.js never takes the worker's
         -- so a refusal would leave its screen showing the swap.) */
      if (this._fightLockHolds && this._fightLockHolds(session.id, 'fightlockequip')) return 'fight';
      /* a shield the worker does not hold for you: nothing moves, and the
         arm is unknown -- No man's land takes no shield this session */
      ps._shieldKnown = false;
      return 'unknown';
    }
    // v2.3.7468. Before moving either piece, check the new metal shield's
    // own gate. A player can buy or forge one long before they can wear it.
    if (piece.slot === 'shield' && !this._prog3EquipOk(ps, 'shield', piece)) {
      this._refusalEcho(session, ['shield', 'shieldStash', 'prog3']);
      return null;
    }
    const exchange = this._gearSwapAtCap(ps, 'shield', piece);
    if (exchange === 'full') {
      this._refusalEcho(session, ['shield', 'shieldStash']);
      return null;
    }
    if (exchange === 'room') {
      if (at >= 0) piece = stashTake(ps, field, at, 'shield_on');
      bagIt(ps, field, worn, 'shield_swap_off');
    }
    ps.shield = piece;
    ps._shieldKnown = true;
    this._shieldWearSaved(session.id, ps);
    if (this._playerStateOwed) this._playerStateOwed(ps);   /* v2.3.7191: as for a shield off, above */
    return 'worn';
  },

  /* ═══ v2.3.3293: PACED, AS EVERY EQUIP TAP IS (handoff rule 27) ═══
     A shield on or off was the one equip tap still on the full save: the
     phone's word for which shield is on the arm, sent as fast as a script
     liked, wrote the whole record each time.  Measured (the architecture
     review, 2026-10-17): 200 reports switching between `{none}` and the
     starter shield at ~110 a second wrote 200 rows and kept the socket open
     (the flood budget is 120 a second) -- the free plan's 100,000 rows a day
     in about 15 minutes, from one player, after which Cloudflare stops the
     game until midnight UTC.  Now a burst of 30, then one every 10 s; the
     rest rides the regen drain or the close flush (_regenDirty).  Nothing is
     at risk in the wait: both lists are fields of that ONE record, so a late
     write never splits a shield between the arm and the bag, and the phone
     reports the arm again on every join. */
  _shieldWearSaved(id, ps) {
    try {
      if (this._saveRpgPaced) { this._saveRpgPaced(id, ps); return; }
      if (this._saveRpg) {
        const p = this._saveRpg(id, ps);
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) { /* the next save carries it */ }
  },
};
