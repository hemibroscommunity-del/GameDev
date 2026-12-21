/* ═══ v2.3.2523: THE SERVER-SIDE GEAR STASHES (spec:
 * docs/specs/gear-stash.md) ═══
 *
 * Until now the server held ONE piece of gear per slot -- `armor`,
 * `legsArmor`, `shield`, `amulet` -- and the player's unequipped
 * spares lived only in their browser (`armorStash` / `legsStash` /
 * `shieldStash` / `gearStash` in src/data/gameSystems.js).  wsClient's
 * own shield-rescue comment states the reason in so many words: "there
 * is no server-side shield stash (handoff rule 1 forbids a new
 * rpg-blob field)".  Rule 1 forbids an AD-HOC field (TRAPS #2); it has
 * always allowed one added to the fixed list in `_saveRpg`, the way
 * goldNuggets/goldBars were (v2.3.1192).  That is what this slice does.
 *
 * WHY IT MATTERS, and why it is its own PR: nothing client-local can be
 * escrowed.  The auction house (v2.3.2475, store.js) lists stackables
 * and stash WEAPONS and nothing else, because rule 16 forbids taking
 * custody of a value blob the client supplied -- the server can only
 * escrow what it already holds by reference.  So armour, legs, shields,
 * cosmetic gear and amulets cannot be sold until the server is the one
 * holding them.  This slice moves the holding; the selling is the next
 * one (backlog §2.2 lane M, M2 -> M3).  Nothing here changes what a
 * player can DO -- no new op, no new wire verb, no store change.
 *
 * FIVE LISTS, ONE FIXED FIELD LIST.  Four have a client stash to adopt
 * from; `amuletStash` has none yet (an amulet has no unequip flow --
 * InventoryPanel.jsx "amulet/cape have no unequip flow, so no button"),
 * and it ships here EMPTY and on the same rails so that the day it gets
 * one, no second migration and no second field-list edit is needed.
 *
 * ADOPTION, AND THE TWO SHAPES IT HAS TO SURVIVE.  Adoption is the
 * v2.3.1021 weaponSkills / v2.3.1192 nugget-ledger / v2.3.1198 gems
 * posture: the server's own copy is the record, and the client's local
 * lists are folded into it.  Two failure modes, both of which have
 * bitten this codebase before:
 *   - ADOPT TWICE.  #615's refund/delete crash window paid a listing out
 *     twice.  The same shape here would duplicate a player's armour on
 *     every reconnect.  Closed by a MULTISET UNION rather than a
 *     concatenation: the merged count for one piece is max(server's,
 *     client's), never the sum.  Re-running the merge on its own output
 *     is therefore a no-op -- the merge converges whether it runs once,
 *     twice, or after a half-written restart.
 *   - LOSE THE STASH.  A capture marked done for a browser whose gear
 *     it never saw throws that wardrobe away for good.  v2.3.2523
 *     closed only the narrowest version of this (a client that predates
 *     the seed) and shipped three wider ones; v2.3.2527 closes the rest
 *     by keeping adoption OPEN on every join and letting the stamp
 *     record a capture rather than authorise one.  The long version is
 *     on _gearStashAdoptOnJoin, below -- read that before changing the
 *     stamp, because the idempotent merge above is what makes an open
 *     door safe, and the two are one design.
 * The stash and the stamp land in the SAME `_saveRpg` put, so there is
 * no window where one exists without the other; a crash before that put
 * leaves both absent and the next join redoes the whole thing.
 *
 * Handoff compliance: no new storage prefix (these ride `rpg:<playerId>`
 * -- registry table updated), no new opId (nothing is paid), no caps
 * flag (nothing client-side gates on this -- see the spec's deploy-order
 * table), and every map keyed by a client-supplied string is a `Map`
 * (TRAPS #6).
 */

import { QUALITY_GRADES, ARMOR_FORGE } from './data.js';   /* v2.3.2527 -- see sanitizeGearPiece */
import { stashGive, stashTake, stashSet } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2) */
import { PROV_MINTED } from './gearprov.js';   /* v2.3.5812: a claim the ledger backs (shieldclaim, below) */

/* Per-list ceiling.  The client has NO cap on these four lists today
   (equipActions.js caps weaponStash alone, at WEAPON_STASH_MAX = 8), so
   this is the first bound they have ever had.  32 is sized to be
   unreachable in honest play -- four times the weapon cap, and armour
   pieces arrive one per forge or drop -- while keeping the blob, the
   join frame (MAX_INBOUND_BYTES = 16 KB, index.js) and the
   player_state echo bounded.  A list past the cap keeps its FIRST 32
   server-side; the player's own copy is untouched and still shows
   everything (this slice does not take the client's stash away). */
export const GEAR_STASH_CAP_LEGACY = 32;
/* v2.3.4224: THE BAG LIMITS (owner, 2026-11-04: "I don't really want there to
   be a limit ... maybe make the cap equal to the number of different items in
   the game (140ish)").  Weapons go 8 -> 140 and each gear list 32 -> 48.  Gear
   is NOT 140 on purpose: every list rides the ONE `rpg:<id>` value (128 KiB at
   most per Durable Object value); measured worst case (a max-name, max-grade
   piece is 225 B, a weapon 265 B): 140 weapons = 36 KiB, five gear lists at
   140 = 154 KiB (190 KiB total: does NOT fit), at 48 = 53 KiB (89 KiB total
   with the weapons, ~39 KiB of margin for the rest of the record).  The
   kill switch `disable_bigbags` puts 8 / 32 back (liveops.js _syncBagCaps). */
export const GEAR_STASH_CAP = 48;
export const WEAPON_STASH_CAP_NEW = 140;
export const WEAPON_STASH_CAP_LEGACY = 8;
let _gearCap = GEAR_STASH_CAP;
export function gearStashCap() { return _gearCap; }
export function setGearStashCap(n) { _gearCap = Number.isFinite(n) && n > 0 ? Math.floor(n) : GEAR_STASH_CAP; }
/* v2.3.5703 (card SEC PR 4): THE CUTS' CAP.  `disable_bigbags` lowers
   gearStashCap() to 32, and the cuts rule 3 calls "the cuts that remain"
   (the join's, the save's, the migration's) ran at it: a player's 48 pieces
   of a list became 32 on file at their next login.  A cut of what is STORED
   runs at the normal cap always; the lowered one only bounds what a give
   (the stashes' door, stash.js) or a claim may fill.  No kill switch, for
   rule 3's reason: one would only bring back a cut that destroys gear. */
export function gearStashKeepCap() { return GEAR_STASH_CAP; }

/* The five fields, in one place, because three files have to agree on
   them: the fixed field list (_saveRpg), the echo (_sendPlayerState)
   and the migration (v16).  A list spelled out separately in each is
   how the v2.3.1679 legs slot nearly shipped half-persisted. */
export const GEAR_STASH_FIELDS = ['armorStash', 'legsStash', 'shieldStash', 'gearStash', 'amuletStash'];

/* The join-payload key that seeds each field.  Written out rather than
   computed from the field name so both halves are greppable -- the
   audits and precheck read literals, not string arithmetic.

   v2.3.2527 (review finding 3): `amuletStash` HAS NO ENTRY HERE, and
   that absence is the point.  It has no client stash to adopt from (no
   unequip flow exists), so no honest client can ever send a claim for
   it -- but v2.3.2523 still READ `rpgAmuletStash`, which meant a
   modified client could mint itself up to gearStashCap() amulets that
   came out the far side VALIDATED by _sanitizeAmulet, i.e. legitimate
   top-tier ones, the most expensive thing in the forge.  Nothing reads
   the list today so nothing was lost, but a seed key for a list with no
   client source is a claim the server should never have been willing to
   hear.  The FIELD and its migration stay (an always-empty array costs
   one slot; a field-list entry forgotten later costs a player their
   gear -- the v2.3.1679 legs lesson).  Only the ear for it is gone.
   The day an unequip flow ships, the key comes back in that same PR. */
export const GEAR_STASH_SEED_KEYS = {
  armorStash: 'rpgArmorStash',
  legsStash: 'rpgLegsStash',
  shieldStash: 'rpgShieldStash',
  gearStash: 'rpgGearStash',
};

/* `gearStash` is the COSMETIC list and has a different entry shape from
   the other four: {slot, gearId, name} (gearCatalog.js), not a gear
   blob.  Kept as one boolean rather than two parallel field lists. */
const COSMETIC_FIELD = 'gearStash';

/* ═══ v2.3.2552: THE `_sv` MARK IS RETIRED — THE LEDGER ANSWERS THIS NOW ═══
   `_sv` was a boolean the server set on a piece it had written and stripped
   off anything a client handed back.  It is gone, and so is `carryProv`,
   the rule that carried it across a sanitize.  Written down rather than
   silently deleted, because the next reader will find `_sv: true` sitting
   in real stored blobs and needs to know it means nothing.

   It only ever drove ONE decision: `_stGearListable` (storegear.js), which
   under the `store_gear_strict` live flag allowed only pieces carrying the
   mark.  `gear_prov:<playerId>` answers the same question by a strictly
   stronger means -- a server-assigned id looked up in the player's own
   ledger -- and answers three more besides (is it worn, is it still in the
   post, is it for this slot at all).  A boolean can be copied onto a blob;
   a row cannot be copied into someone's ledger.  #643's own review found
   `_sv` forgeable on the join claim precisely because a self-asserting flag
   is only as strong as the completeness of its stripping, and gearprov.js
   exists because of that finding.

   THE TOMBSTONE BELOW IS THE WHOLE REMOVAL PLAN.  `sanitizeGearPiece`
   deletes the field unconditionally, in both modes, so every stored piece
   sheds it on the next join and every escrowed piece sheds it on delivery.
   Idempotent, fail-open, and no migration: a stray `_sv` is an unknown
   field on a gear blob that nothing reads, so leaving it would cost
   nothing except a future reader's afternoon. */

const STR_CAP = 40;

function boundStr(v) {
  return (typeof v === 'string' && v) ? v.slice(0, STR_CAP) : null;
}

/* ═══ Shape pass (pure; used by migration v16) ═══
 * Fixes the CONTAINER, not the values: every field is an array of plain
 * objects, capped.  The value clamps live on the join path with every
 * other clamp (_sanitizeWeapon's v2.3.1104 heal-on-load posture) --
 * a migration that re-implemented them would be a second copy of the
 * ceiling to forget.  Idempotent, partial-tolerant, never throws.
 * Returns true when it changed the blob. */
export function normalizeGearStashes(blob) {
  if (!blob || typeof blob !== 'object') return false;
  let changed = false;
  for (const f of GEAR_STASH_FIELDS) {
    const cur = blob[f];
    /* Absent on every record written before this slice, which is the
       common case; a non-array here is a corrupt or hand-restored blob.
       Either way the field lands as an empty list rather than being left
       for the next reader to guess at.  v2.3.5281: one set through the
       stashes' door, either way */
    const next = !Array.isArray(cur) ? [] : cur.filter((e) => e && typeof e === 'object' && !Array.isArray(e)).slice(0, gearStashKeepCap());   /* v2.3.5703: a stored list, the cuts' cap */
    if (Array.isArray(cur) && next.length === cur.length) continue;
    stashSet(blob, f, next, 'gear_migrate');
    changed = true;
  }
  return changed;
}

/* ═══ Value pass ═══
 * One gear piece (armour / legs / shield).  Deliberately the SAME shape
 * as _sanitizeWeapon (gear.js): shallow copy, clamp tierMult into
 * [0, 8] -- the ceiling every armour reader already uses (_armorHp's
 * ARMOR_TIER_MULT_CAP, grids.js's stats_update clamp) -- and in STRICT
 * mode (a client-supplied blob) strip the three server-minted forge
 * fields, because a join payload carrying them is by definition not
 * ours.  Unknown fields are KEPT for the same reason _sanitizeWeapon
 * keeps unknown weapon types: nulling them would destroy legitimate
 * items the moment the client ships a field this table has not learned
 * about yet.  Nothing here feeds a damage roll -- a stashed piece is
 * not worn -- but M3 will PRICE these, and rule 16 says the price must
 * be read from the server's own copy, which is this one. */
export function sanitizeGearPiece(g, strict) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
  const out = { ...g };
  // v2.3.7468. A newly minted plate keeps its whole step on the way
  // into the stash. Claims still have the legacy clamp. The resolver
  // strips client provenance and rebuilds genuine pieces from the ledger.
  if (strict || out.prov !== PROV_MINTED || !ARMOR_FORGE.extended(out)) {
    out.tierMult = (typeof out.tierMult === 'number' && out.tierMult > 0)
      ? Math.min(8, out.tierMult) : 1;
  }
  if (typeof out.name === 'string') out.name = out.name.slice(0, STR_CAP);
  /* ═══ v2.3.2527: QUALITY IS CLAMPED, NEVER STRIPPED (review finding 2) ═══
     v2.3.2523 copied _sanitizeWeapon's strict posture wholesale and
     deleted `quality` off a client-supplied piece.  That was wrong for
     ARMOUR, and it was wrong destructively: adoption is the only moment
     the server ever sees a legacy wardrobe, so every graded plate anyone
     had ever earned would have been written down ungraded, for good.

     Quality is not decoration on armour.  _armorDrMult (combat.js,
     v2.3.1925) multiplies the piece's TIER by the grade -- an Elite
     plate really does stop more damage -- and the item card mirrors it
     to the digit.  Pricing M3's listings off the server's copy (rule 16)
     would then have priced every pre-existing piece as plain.

     It is safe to keep for the reason the weapon strip is NOT: the
     weapon path strips because quality feeds the anti-cheat DAMAGE
     ceiling, so a forged "godly" would raise its own cap.  Armour has no
     such loop -- _armorDrMult applies the identical [0, 8] clamp AFTER
     multiplying by the grade, and the 75% DR cap sits above that as the
     last word, so no grade can escape either.  grids.js's stats_update
     already accepts a client-supplied armour `quality` on the path that
     actually feeds combat, for exactly that reason; this is the same
     value arriving by a colder route into a list nothing wears.

     What both modes do instead is the ENUM clamp _sanitizeWeapon's
     non-strict branch uses: a grade the table does not know is dropped,
     so `quality: 'transcendent'` cannot enter the blob and wait for a
     future reader to believe it.  (An unknown grade already multiplies
     by 1 in _armorDrMult; dropping it keeps the stored copy honest
     rather than relying on every future reader being as careful.) */
  if (out.quality !== undefined && !QUALITY_GRADES[out.quality]) delete out.quality;
  /* v2.3.2552: sweep out the retired `_sv` mark (see the note above).  This
     is a shallow COPY, so a stored piece written before the retirement --
     or a client claim asserting the mark it has learned to send -- would
     otherwise carry it forward forever.  Unconditional, because there is no
     mode in which the field means anything any more. */
  delete out._sv;
  if (strict) {
    /* hardness and temper stay stripped in strict mode: unlike quality
       they are FORGE-MINTED (v2.3.1141 -- drops are server-minted, so
       every legitimate one was written here and persists through
       _saveRpg), and a join payload carrying them is by definition not
       ours.  Only quality moved out of this branch. */
    delete out.hardness;
    delete out.temper;
  } else {
    if (typeof out.hardness === 'number') out.hardness = Math.max(0, Math.min(5, Math.floor(out.hardness)));
    if (typeof out.temper === 'number') out.temper = Math.max(0, Math.min(9999, Math.floor(out.temper)));
  }
  return out;
}

/* One cosmetic entry: {slot, gearId, name}.  Both ids are bounded
   strings and NOT checked against GEAR_SLOTS / GEAR_CATALOG on purpose
   -- the catalog is client art (gearCatalog.js) and an enum here would
   silently delete a player's piece the first time a new slot ships
   client-first, which is exactly the trade _sanitizeWeapon documents
   for weapon types.  They are ids, never values: nothing multiplies
   them. */
export function sanitizeCosmeticEntry(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
  const slot = boundStr(g.slot);
  const gearId = boundStr(g.gearId);
  if (!slot || !gearId) return null;
  const out = { slot, gearId };
  const name = boundStr(g.name);
  if (name) out.name = name;
  return out;
}

/* One whole list, capped and per-shape sanitized; rejected entries are
   dropped rather than kept as holes (_sanitizeWeaponList's posture).
   Amulets are the one shape whose values reach the authoritative
   damage roll once worn (AMULET_TIER_POWER, _computeAttackDamage), so
   they go through the room's own _sanitizeAmulet instead of a second
   copy of that whitelist -- which is why the sanitizer is passed IN:
   this module stays pure so migration v16 can call into it. */
export function sanitizeStashList(field, arr, strict, amuletSanitizer, report) {
  if (!Array.isArray(arr)) return [];
  /* v2.3.2527: tell the caller when the CAP -- not the sanitizer -- ate
     part of the claim, so it can decline to stamp a capture it knows is
     incomplete (review finding 1c).  A rejected entry is deliberately
     NOT truncation: junk is not a piece of gear, and treating it as one
     would leave a player with a single malformed row permanently
     unstamped for no gain. */
  if (report && arr.length > gearStashCap()) report.truncated = true;
  const cap = arr.slice(0, gearStashCap());
  const out = [];
  for (const src of cap) {
    let piece;
    if (field === COSMETIC_FIELD) piece = sanitizeCosmeticEntry(src);
    else if (field === 'amuletStash') piece = amuletSanitizer ? amuletSanitizer(src) : null;
    else piece = sanitizeGearPiece(src, strict);
    if (!piece) continue;
    /* v2.3.2552: `carryProv` used to wrap this push, carrying `_sv` across
       a REBUILDING sanitizer (_sanitizeAmulet and sanitizeCosmeticEntry
       whitelist, so a mark the server had genuinely set was lost on the
       round trip).  The mark is retired; `gid` needs no such help because
       it is never CARRIED -- gearprov.js re-derives it from the ledger on
       every inbound path, which is the whole reason it replaced `_sv`.
       A loop rather than three `.map`s because `.map(fn)` hands the
       callback the INDEX as its second argument, which is exactly how a
       `strict` flag becomes "false for entry 0, true for the rest". */
    out.push(piece);
  }
  return out;
}

/* The identity of a piece, for the merge below.  Deliberately the
   CLIENT's own signature (wsClient.js _shSig, v2.3.1683: "matching by
   value means a shield we already hold -- on the arm OR in the bag --
   is recognised and ignored"), so both sides call the same two pieces
   the same piece.  Cosmetics key on slot+gearId, which IS their
   identity; amulets on tier+gem+name. */
export function stashSig(field, g) {
  if (!g) return '';
  /* v2.3.2534: a server-minted piece is identified by its ID, full stop.
     That is the whole point of gearprov.js: two pieces with different gids
     are two different pieces however identically they are named, and one
     piece carrying the same gid on both sides of a merge is ONE piece.  The
     value signature below stays for everything the server cannot prove
     (legacy gear, cosmetics), which is what it was always really doing.

     This is deliberately NOT the reconciliation-by-signature that #643 was
     caught by -- that one GUESSED that a stash entry matching the worn piece
     by name|gearBase|tierMult|tier was a stale duplicate and deleted real
     gear.  Nothing is deleted here and nothing is guessed: an id either is
     or is not the same id. */
  if (typeof g.gid === 'string' && g.gid) return 'gid:' + g.gid;
  if (field === COSMETIC_FIELD) return (g.slot || '') + '|' + (g.gearId || '');
  if (field === 'amuletStash') return (g.tier || '') + '|' + (g.gem || '') + '|' + (g.name || '');
  return [g.name || '', g.gearBase || '', g.tierMult == null ? '' : g.tierMult, g.tier || ''].join('|');
}

/* ═══ The merge: a MULTISET UNION, not a concatenation ═══
 *
 * Result count for one signature = max(count held, count claimed).  The
 * three properties that buys, all of which the adoption path needs:
 *   - IDEMPOTENT.  merge(merge(a, b), b) === merge(a, b).  A retry after
 *     a crash, a second join, or a restart that lost the save converges
 *     on the same list instead of doubling it (the #615 failure shape).
 *   - LOSSLESS FOR REAL DUPLICATES.  A player holding two identical
 *     copper plates keeps two: counts are compared, not signatures.  A
 *     plain by-signature union would have quietly eaten one, which is
 *     the "without losing anything a player owns" half of the brief.
 *   - ORDER-STABLE.  What the server already holds keeps its order and
 *     its object identity; only the surplus is appended, so an index
 *     into the list (how M3 will address a piece, rule 16) does not
 *     shuffle under a reconnect.
 * Map, never a plain object: the keys are built from client-supplied
 * strings and '__proto__' is a legal name for a forged piece (TRAPS #6,
 * three incidents in one day). */
/* ═══ v2.3.2527: BACKFILL A GRADE ONTO A PIECE WE ALREADY HOLD ═══
 * The other half of review finding 2, and it exists because v2.3.2523
 * MERGED and deployed before the repair did: real stored records were
 * written by the version that stripped `quality`, so armour on the
 * server right now is graded `undefined` where the player's own copy
 * says Elite.
 *
 * Re-opening the door (finding 1) does not fix those by itself, and it
 * is worth being precise about why: `stashSig` keys armour on
 * name|gearBase|tierMult|tier and NOT on quality -- deliberately, since
 * a grade must not make one plate look like two.  So on the next join
 * the merge recognises the player's graded plate as a plate it already
 * holds, takes no surplus, and the stripped copy would sit there
 * ungraded forever.
 *
 * So a matched pair backfills: if we hold the piece with NO grade and
 * the claim carries a valid one, we take the grade.  Deliberately
 * one-directional and absent-only -- it can never overwrite or
 * downgrade a grade the server already has, so a client cannot use it
 * to re-roll a piece.  It grants no power a client did not already
 * have either: it could always claim a whole graded piece instead (the
 * open trust boundary, finding 4), and grids.js already accepts a
 * client-supplied armour quality on the live combat path.
 *
 * Idempotent, like everything else on this path: the second run finds
 * the grade present and does nothing.  Only `quality` -- `hardness` and
 * `temper` are forge-minted and stay stripped. */
function healGradeFromClaim(field, heldPiece, claimedPiece) {
  if (field === COSMETIC_FIELD || field === 'amuletStash') return;
  if (!heldPiece || typeof heldPiece !== 'object') return;
  if (heldPiece.quality !== undefined) return;
  if (!claimedPiece || typeof claimedPiece !== 'object') return;
  if (!QUALITY_GRADES[claimedPiece.quality]) return;
  heldPiece.quality = claimedPiece.quality;
}

export function mergeStashLists(field, held, claimed, report) {
  const out = Array.isArray(held) ? held.slice(0, gearStashKeepCap()) : [];   /* v2.3.5703: what is held, the cuts' cap */
  if (!Array.isArray(claimed) || !claimed.length) return out;
  /* Signature -> the indexes in `out` holding it, in order.  An index
     list rather than a bare count (v2.3.2527) because a matched pair
     now has something to say to each other -- see healGradeFromClaim.
     Indexes stay valid as the loop runs: the merge only ever APPENDS. */
  const heldIdx = new Map();
  for (let i = 0; i < out.length; i++) {
    const s = stashSig(field, out[i]);
    if (!heldIdx.has(s)) heldIdx.set(s, []);
    heldIdx.get(s).push(i);
  }
  const takenCounts = new Map();
  for (const g of claimed) {
    /* v2.3.2527: the cap cut the claim short -- the caller must not
       stamp this capture complete (review finding 1c). */
    if (out.length >= gearStashCap()) { if (report) report.truncated = true; break; }
    const s = stashSig(field, g);
    const taken = takenCounts.get(s) || 0;
    const idxs = heldIdx.get(s);
    /* Only the SURPLUS of the claim over what we already hold. */
    if (taken >= (idxs ? idxs.length : 0)) out.push(g);
    else healGradeFromClaim(field, out[idxs[taken]], g);
    takenCounts.set(s, taken + 1);
  }
  return out.slice(0, Math.max(gearStashCap(), Math.min(held && held.length || 0, gearStashKeepCap())));   /* v2.3.5703: a claim fills to the give cap; what was held stays */
}

/* Which provenance slot each stash list belongs to (gearprov.js).  Written
   out, not derived, for the same reason GEAR_STASH_SEED_KEYS is: the audits
   and precheck read literals, not string arithmetic. */
export const GEAR_STASH_PROV_SLOT = {
  armorStash: 'armor',
  legsStash: 'legsArmor',
  shieldStash: 'shield',
  gearStash: 'gear',
  amuletStash: 'amulet',
};

/* v2.3.4840: the two slots kept live (the armour stash; the loss's spares) */
function liveField(slot) { return slot === 'armor' ? 'armorStash' : slot === 'legsArmor' ? 'legsStash' : null; }

export const gearStashMethods = {
  /* ═══ v2.3.4840: THE ARMOUR STASH KEPT LIVE ON THE WORKER ═══
     (STATE-MACHINES.md "what is left", from #1531; the sweep's V21 S7-23.)
     The worker learned `armorStash` / `legsStash` only at join, from the
     phone's claim below.  A piece that reached the phone's bag THIS session --
     forged, won from a chest or a quest, picked up, or taken off -- was in
     nothing the No man's land loss reads (nomansland.js takes the spares in
     ps.armorStash / legsStash), so a losing player kept it until the next
     join.  Now every road that hands a piece to the bag puts it in the
     worker's list too, and a piece put on leaves it.

     ADD ONLY WHAT IS ABSENT, never a second copy.  The loss CREDITS what it
     takes to the killer: a copy too many here would be a piece minted out of
     nothing.  So an add is skipped when the list already holds the piece (by
     its id, or by the value signature for an old unrecorded one): at worst
     the worker still holds too few, which is the old behaviour, never too
     many.  The phone never adopts this list (wsClient.js seeds from its own),
     and the join's merge is a max, so the two cannot double each other.

     No write of its own: each caller already saves (the forge, the chest,
     the pickup, the quest, stats_update, the take-off) and the list rides
     that put (cost-guard).  `armorstashlive: false` in the live flags puts
     the join-only behaviour back. */
  _gearStashLiveOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'armorstashlive') && !f.armorstashlive);
  },
  /* ═══ v2.3.5715 (card SEC PR 16): GEAR IS WORN ONLY IF THE WORKER HOLDS IT ═══
     A piece the phone DESCRIBES (grids.js, the armour and legs describe
     branches) was worn as described: a character with an empty bag that
     described an elite chest and legs wore them (prov 'legacy') and took 15%
     of a blow, and each swap pushed the invented piece into the stash.  Now a
     described piece goes on only if one with its signature (stashSig: its
     gid, else name|gearBase|tierMult|tier) is the worn piece or in the
     worker's own stash for that slot -- the stash this worker keeps live
     (_gearStashLiveAdd, every road that hands a piece to the bag); else what
     is worn stays, and the worn slots are sent back.  And the join stops
     merging the phone's armour and legs claims (_gearStashAdoptOnJoin):
     those two the worker keeps live, so a claim adds nothing honest.
     v2.3.5715 (gatekeeper Z40's review): CAPTURED OR NOT.  The first build
     closed them only once `gearStashCaptured` was set, but that stamp is
     set only by a join whose merge took something -- and since v2.3.4840
     the worker adds every piece itself, so an honest record usually stays
     uncaptured.  One join with a forged elite chest then merged it, stamped
     the record, and the describe path wore it.  A piece only a phone made
     before the worker kept the stash live is the one honest loss (named in
     card SEC's status).  The signature is read through sanitizeGearPiece on
     both sides (_gearHeld): the stash's copy went through it (tierMult 1
     when it had none), so a described piece with no tierMult matched
     nothing and could never be worn again.  What is already worn or stashed on file is
     untouched.  With the live stash off (`armorstashlive: false`) the worker
     holds no stash to ask, and the gate stands aside.
     KILL SWITCH `gearheld: false`: the describe path and the join as before. */
  /* ═══ v2.3.5812 (card RV PR 12, SEC-F2): A JOIN'S SHIELD AND COSMETIC CLAIMS, ONLY WHAT THE LEDGER BACKS ═══
     gearheld (v2.3.5715, above) closed the armour and legs claims; the
     shield and cosmetic lists were left open because "the worker keeps no
     live copy of those" (gear-stash.md, the planning session's answer then).
     That was already untrue: since v2.3.3091 (shieldwear.js) every road that
     hands out a shield leaves it on the worker -- the quest's Pine Shield in
     `ps.shield` (quests.js _grantQuestItem, its ledger row minted), a sale,
     a refund and No man's land's loot in `ps.shieldStash` through the mail
     (storegear.js _stGearApplyCredit) -- and no honest road gives a shield to
     the phone alone (the blacksmith stopped forging them at v2.3.2826).  So
     a claimed shield the worker never handed out is one a modified phone
     made up.  Now the join merges a shield claim only when it resolves to
     this player's own ledger (`prov` minted: rebuilt from the ledger's copy,
     whatever the claim said), and never a copy of the one already worn (its
     twin would come back as a wearable legacy piece through _gearProvDedupe).
     Cosmetic claims are never minted (no road mints one), so none is merged:
     the worker's copy of that list stays what is on file, and nothing on the
     worker reads it (the worn look rides every move: eqc/eql/eqs).
     What a forged shield bought was little (blocking never reads it; it
     cannot be sold, listed or salvaged), but Shield Bash asks only for a
     shield, and the record grew by whatever was claimed.
     THE HONEST LOSS (decided for the owner while away, at RV's
     recommendation): a legacy shield (no id: a Wood Shield from before
     v2.3.1676, a Pine Shield or a forged one from before the ledger,
     v2.3.2534) that sat only on a phone and was never in its bag at any join
     since v2.3.2527 (the merge ran every join, so one that was is on file).
     The phone keeps it in its own bag; the worker just does not adopt it:
     No man's land takes no shield that session and a gem can't be slotted
     in it.  What is already on file is never touched.
     KILL SWITCH `shieldclaim: false` in the live flags: the old merge. */
  _shieldClaimOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'shieldclaim') && !f.shieldclaim);
  },
  _gearHeldOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'gearheld') && !f.gearheld) && this._gearStashLiveOn();
  },
  /** true when the worker holds a piece with this one's signature for the
   *  slot: worn now, or in its stash */
  _gearHeld(ps, slot, piece) {
    const field = liveField(slot);
    if (!field || !ps || !piece || typeof piece !== 'object') return false;
    const heldSig = (g) => stashSig(field, sanitizeGearPiece(g, false) || g);   /* as the stash's copy was made */
    const sig = heldSig(piece);
    if (!sig) return false;
    if (ps[slot] && heldSig(ps[slot]) === sig) return true;
    return Array.isArray(ps[field]) && ps[field].some((g) => heldSig(g) === sig);
  },
  /** the describe path's refusal: what is worn stays, and is sent back */
  _gearHeldRefuse(session) {
    if (this._gearResendOff && this._gearResendOff()) return;   /* `gearresend: false`: silent, as the other refusals */
    const w = session && this._wsBySessionId(session.id);
    if (w) this._resendPlayerState(w, session.id, ['armor', 'legsArmor']);
  },
  /* v2.3.5281: each through the stashes' door (stash.js), by the road its
     caller names (stash-door.test holds that every caller names one) */
  /* v2.3.7472: keep the worn piece if a full bag cannot take it. A
     real exchange still fits, even if the limit was lowered from 48 to
     32 since the bag filled. Replace the selected item in place because
     a take followed by a give would lose the old piece over that limit.
     'room' leaves the normal move and its legacy deduplication alone. */
  _gearSwapAtCap(ps, slot, next) {
    const shield = slot === 'shield';
    const field = shield ? 'shieldStash' : liveField(slot);
    const worn = ps[slot], list = ps[field];
    if (!worn || !Array.isArray(list) || list.length < gearStashCap() ||
        (!shield && !this._gearStashLiveOn())) return 'room';
    const oldSig = stashSig(field, worn);
    if (list.some(g => stashSig(field, g) === oldSig)) return 'room';
    if (!next) return 'full';
    const nextSig = stashSig(field, next);
    if (nextSig === oldSig) return 'room';
    const at = list.findIndex(g => stashSig(field, g) === nextSig);
    if (at < 0) return 'full';
    const back = shield ? worn : sanitizeGearPiece(worn, false);
    return back && stashSet(ps, field, back, 'gear_full_swap', at) ? 'swapped' : 'full';
  },
  _gearStashLiveAdd(ps, slot, piece, road) {
    if (!ps || !piece || typeof piece !== 'object' || Array.isArray(piece)) return false;
    const field = liveField(slot);
    if (!field || !this._gearStashLiveOn()) return false;
    const list = Array.isArray(ps[field]) ? ps[field] : [];
    const sig = stashSig(field, piece);
    if (!sig || list.some((g) => stashSig(field, g) === sig)) return false;
    const clean = sanitizeGearPiece(piece, false);
    if (!clean) return false;
    return stashGive(ps, field, clean, road, this);   /* false at the cap */
  },
  _gearStashLiveTake(ps, slot, piece, road) {
    if (!ps || !piece || typeof piece !== 'object') return false;
    const field = liveField(slot);
    if (!field || !this._gearStashLiveOn() || !Array.isArray(ps[field])) return false;
    /* v2.3.5715: read as the stash's copy was made (sanitizeGearPiece: a
       piece with no tierMult has 1 there), so the piece put on leaves it */
    const heldSig = (g) => stashSig(field, sanitizeGearPiece(g, false) || g);
    const sig = heldSig(piece);
    const i = ps[field].findIndex((g) => heldSig(g) === sig);
    if (i < 0) return false;
    return stashTake(ps, field, i, road) !== null;
  },

  /* ═══ v2.3.2527: THE DOOR STAYS OPEN (review finding 1) ═══
     Join-time load + adoption of the four client-local stashes.  Called
     from _handleJoin for BOTH branches (stored record and first-connect
     bootstrap), right after _gemsAdoptOnJoin and before the join path's
     final _saveRpg -- the same seam, for the same reason: the stamp has
     to ride the same put as the data.

     v2.3.2523 made this a ONE-SHOT capture gated on `gearStashCaptured`,
     and the stamp landed on the mere PRESENCE of a claim.  Those two
     together lost gear, silently and permanently, for ordinary players:

       - Sign in on a second device, in a private tab, or after clearing
         site data, and that browser has no stash.  The old client sent
         four empty arrays anyway, the server read "a claim" and stamped
         CAPTURED -- and the real wardrobe back on the main phone was
         never looked at again.  Reproduced by the review directly: two
         plates and a shield gone from the server's record for good.
       - Same ending when the client's shared seed budget ran out
         part-way down the four lists, or when a list overflowed
         gearStashCap(): a partial capture, stamped done.

     That is the #615 shape after all -- a broken record that LOOKS
     healthy on the next wake, so nothing ever retries it.  The crash
     half was closed in v2.3.2523; this half was not.  Three changes
     close it, and all three are needed:

       1. THE STAMP NO LONGER GATES ADOPTION.  The merge runs on every
          join, against whatever the client offers.  This is safe BY
          CONSTRUCTION, not by care: the merge is a multiset union, so
          re-running it with a claim we already hold adds nothing
          (`merge(merge(a,b),b) === merge(a,b)`, proven in §5 of the
          suite).  Idempotence is exactly the property that lets a
          door stay open.  A player whose wardrobe arrives on the
          third join -- from the device that actually has it -- now
          gets it captured on the third join.
       2. THE STAMP RECORDS, IT DOES NOT AUTHORISE.  It is set only when
          adoption actually TOOK something and the cap did not cut the
          claim short, so it now means what it says: a real, complete
          capture landed.  A device with nothing to offer no longer
          writes "this player owns nothing" over a player who owns
          plenty, because it no longer writes anything at all.
          Monotone once true -- a later empty-handed join cannot unset
          a capture that did happen.
       3. THE CLIENT OMITS AN EMPTY LIST'S KEY (wsClient.js, same
          version), so "I have nothing" and "I am not telling you about
          this" stop arriving as the same four empty arrays.

     What the open door does NOT close is the trust boundary: the claim
     is checked for SHAPE, never for ownership, so a modified client can
     still hand itself gear -- see the spec's "What this does NOT solve".
     That was already true of the one-shot version (and of a brand-new
     character, which anyone can make for free); keeping the door open
     does not deepen it, and closing it was never what the gate bought.
     M3 must not read "it is in the adopted list" as proof of ownership.

     Returns nothing; mutates ps.  Never throws -- a join must not fail
     because a stash was malformed. */
  _gearStashAdoptOnJoin(ps, stored, md, playerId) {
    if (!ps) return;
    const amuletSan = (a) => this._sanitizeAmulet(a);
    const claimed = new Map();   /* field -> sanitized claim (TRAPS #6: never a plain object) */
    /* One report for the whole join: any list the cap cut short means
       this capture is not the player's whole wardrobe, whichever list
       it was. */
    const report = { truncated: false };
    const claimsClosed = this._gearHeldOn();   /* v2.3.5715: captured or not (Z40's review, above) */
    const shieldClaimOn = this._shieldClaimOn();   /* v2.3.5812: SEC-F2 (above) */
    for (const f of GEAR_STASH_FIELDS) {
      const slot = GEAR_STASH_PROV_SLOT[f];
      /* v2.3.2534: every entry, ours and theirs, goes through the provenance
         resolve (gearprov.js) -- which strips `gid`/`prov` from the raw entry
         FIRST, then rebuilds the piece from the ledger's own copy if the id
         is one we minted for this player, and otherwise marks it `legacy`.
         The per-entry sanitizer is this field's existing one, so the clamps
         are unchanged; only the provenance is new.  It runs on the STORED
         list too, so a record written before this version heals into a marked
         one on the next reconnect rather than being trusted for being ours
         (the v2.3.1104 posture). */
      const strictSan = (g) => sanitizeStashList(f, [g], true, amuletSan)[0] || null;
      const ownSan = (g) => sanitizeStashList(f, [g], false, amuletSan)[0] || null;
      const own = stored ? stored[f] : ps[f];
      stashSet(ps, f, this._gearProvResolveList(playerId, slot, Array.isArray(own) ? own.slice(0, gearStashKeepCap()) : [], ownSan, !!stored), 'gear_join_own');   /* v2.3.5281 */
      /* GEAR_STASH_SEED_KEYS has no amuletStash entry on purpose
         (v2.3.2527 finding 3), so that list simply has no claim to read. */
      const key = GEAR_STASH_SEED_KEYS[f];
      const raw0 = (key && md) ? md[key] : undefined;
      /* v2.3.3058: a piece forfeited in No man's land (nomansland.js) is not
         taken back from a client that still offers it -- by its id; the
         dead player's own game was told to drop it (nml_loss) */
      const raw = Array.isArray(raw0) && this._nmlForfeited ? raw0.filter((g) => !this._nmlForfeited(ps, g)) : raw0;
      /* v2.3.5715 (gearheld, above): no record takes armour or legs from
         the phone -- the worker keeps those two itself */
      if (claimsClosed && liveField(slot) === f) continue;
      if (Array.isArray(raw)) {
        /* v2.3.2540: v2.3.2527's truncation accounting, kept exactly --
           a claim the CAP cut short must not stamp the capture complete.
           Done here rather than by passing `report` into sanitizeStashList
           because the resolve below works entry-by-entry: it has to read
           `gid` BEFORE the sanitizer runs, since _sanitizeAmulet and
           sanitizeCosmeticEntry rebuild a whitelisted object and would drop
           it.  Same predicate, same place in the flow, same effect. */
        if (raw.length > gearStashCap()) report.truncated = true;
        let list = this._gearProvResolveList(playerId, slot, raw.slice(0, gearStashCap()), strictSan);
        /* v2.3.5812 (shieldclaim, above): a shield or cosmetic claim only
           when this player's ledger backs it, never the worn shield's twin */
        if (shieldClaimOn && (f === 'shieldStash' || f === COSMETIC_FIELD)) {
          const wornGid = ps.shield && typeof ps.shield === 'object' && typeof ps.shield.gid === 'string' ? ps.shield.gid : null;
          list = list.filter((g) => g && g.prov === PROV_MINTED && !(wornGid && g.gid === wornGid));
        }
        claimed.set(f, list);
      }
    }
    let took = 0;
    for (const [f, list] of claimed) {
      const before = ps[f].length;
      stashSet(ps, f, mergeStashLists(f, ps[f], list, report), 'gear_join_claim');   /* v2.3.5281 */
      took += ps[f].length - before;
    }
    /* Already stamped stays stamped; a fresh stamp needs a capture that
       both took something and was not cut short. */
    ps.gearStashCaptured = !!(stored && stored.gearStashCaptured) || (took > 0 && !report.truncated);
  },
};
