/* ═══ v2.3.3058: NO MAN'S LAND ═══
 *
 * Owner, 2026-10-05:
 *   "Add a new 'No man's land' notification when you cross into zones with
 *    lvl 6+ monsters.  It'll start at 1.  This means any other player 1 level
 *    above or below you can attack you.  If you die by another player you
 *    lose all the things in your inventory except what you have actively
 *    equipped.  The player who attacks you gets a red skull above their head
 *    for 20 minutes based on time in the game and the timer resets each time
 *    they attack a player.  Players who get attacked have a white skull above
 *    their head.  If the red skull player dies they lose everything (all
 *    equipment, gold, etc)."
 *
 * WHERE.  The Wheel's lands, from their second tier of five levels outward:
 * the ring the Lv 6-10 monsters stand in is No man's land 1, the next 2, and
 * so on out to 15 at the keystone gates.
 *   v2.3.3690: FROM THE FIRST TIER -- the owner, 2026-10-28: "No man's land
 *   should begin just outside of town where you can fight the lvl 1
 *   monsters".  The ring of the Lv 1-5 monsters is No man's land 1, the
 *   Lv 6-10 ring 2, out to 16, starting at the safe ground's edge
 *   (WHEEL_SAFE_R, `SAFE_R`): the first tier begins a little inside it, and
 *   nobody on the safe ground is ever under the rule.  `nmlnear: false` in
 *   the live flags is the rule as it was (FIRST_TIER 2, the phone told by
 *   caps.nmlnear).  Measured from the Wheel's centre on
 * the plan's own rings (hub 2.7 zones of 1,024 px, a tier every 1,024 px --
 * public/tools/world/plan.js; nomansland.test.mjs checks the numbers against
 * it), with no wobble, so the server and the game (src/game/noMansLand.js,
 * mirror-audit) can never disagree about which side of a line you stand on.
 * The safe ground, the commons and Brotown, is never in it.  Dungeons are
 * their own zones and never in it.
 *
 * WHO MAY HIT WHOM (_nmlAllowed, consulted by _pvpAllowed BEFORE the
 * OPEN_PVP master switch, which stays off everywhere else -- v2.3.1917's
 * "remove the option to kill other players for now" still holds outside No
 * man's land):
 *   - both players in No man's land, both alive, not in one party;
 *   - their CHARACTER levels (ps.level, the worker's own) at most N apart,
 *     where N is the LOWER of the two No man's land levels they stand in.
 *     (v2.3.3538: the character level is the highest weapon skill, prog3.js;
 *     it was the three added up, so two players with the same best weapon
 *     could be "levels" apart for the weapons they had tried.)
 *     "Any other player 1 level above or below you can attack you" read
 *     from both sides at once, so a player standing deep cannot reach over
 *     the line into a shallow player's tighter range.
 *
 * THE SKULLS (_nmlOnHit, on every landed hit under that rule):
 *   - the attacker gets a RED skull for SKULL_MS (20 min), reset by every
 *     hit -- EXCEPT a player hitting back the one who attacked them (they
 *     hold a white skull BY that player, and no red of their own):
 *     defending yourself is not attacking, or every victim would be
 *     punished for fighting back.  The one who started it keeps resetting
 *     theirs with every hit, fought back or not;
 *   - the one hit gets a WHITE skull for the same 20 minutes, reset by every
 *     hit, remembering who gave it (that is all the retaliation rule needs).
 *   Since v2.3.3530 both start at the window's Attack too, before any blow
 *   (_handleNmlAttack: "Whenever someone attacks you in no man's land you
 *   always get a white skull"), and the white one keeps EVERY attacker's
 *   right to be hit back, not only the last's (`from`, _nmlHitsBack).
 *   Both count TIME IN THE GAME: _tickNml takes the tick's time off only
 *   while the player is connected (a disconnected player has no playerState
 *   at all), so logging out does not wait a skull out.  Stored in
 *   `nml_state:<pid>` (rule 2's registry) whenever one starts or ends and
 *   every SAVE_EVERY_MS while it runs, read back on join.  Others see it on
 *   the tick (`sk: 'r' | 'w'`), you on `nml_skull` {red, white} in ms left
 *   -- and since v2.3.3253 `by`, who gave you your white skull (_nmlSend).
 *
 * WHAT A DEATH COSTS (_nmlOnDeath, from _handlePlayerDeath).  Since
 * v2.3.3316 (the owner: "Opponents do not drop all of their items except what
 * they have equipped ... make sure red skulls ... lose all their stuff if
 * killed by another player.  If they're killed by a monster ... everything
 * except their equipped items"):
 *   - killed by a player under No man's land's rule (the killing blow, or a
 *     tick of a status that player set, came through it in the last few
 *     seconds): EVERYTHING CARRIED, nothing worn --
 *       the bag        -> the death pile, but the KILLER's for its owner
 *                         window (then anyone's, as every death pile), and
 *                         ALL of it: none of the death's carve-outs stays
 *                         (_keptThroughDeath -- the gathering tools, and every
 *                         ore, cooked fish and quest remains: life_1/life_2's
 *                         objectives), `all` on the pile.  Diego sells a lost
 *                         tool back to anyone the quest gave one (shop.js);
 *       the gold       -> credited to the killer (_creditPlayer: inbox if
 *                         they are offline or full), opIds `nmlloot:`;
 *       spare weapons  -> credited to the killer;
 *       spare armour, legs, shields (once the arm is known) and amulets ->
 *                         credited to the killer with each piece's provenance
 *                         row, so it stays a provable piece in their hands.
 *     What this worker cannot tell from what you WEAR stays: a stash copy of
 *     the armour on your body (adopted at join, worn since) and every
 *     cosmetic OUTFIT piece.  Taking either would risk the killer a second
 *     copy of something you still wear (storegear.js §2 has the long
 *     version).  SHIELDS joined the spares in v2.3.3091: the game says which
 *     one is on your arm (shieldwear.js), and until it has said so this
 *     session every shield stays.
 *   - a RED-skulled player killed by a player: all of that AND everything
 *     worn, every shield, the armour stashes whole -- to the killer.  (Outfit
 *     pieces still stay.)  A piece is taken once: the one you wear and its
 *     stale stash copy are one piece.
 *   - a RED-skulled player killed by anything else (a monster, a fall): all
 *     that a player kill takes, to nobody -- the bag in a death pile anyone
 *     may take at once, the gold and the spares gone -- and what they WEAR
 *     stays (before v2.3.3316 that went too).
 *   The victim's own game is told exactly what went (`nml_loss`) so it can
 *   clear its bag -- the gear stashes are also a CLIENT's list, re-offered
 *   on every join (gearstash.js); every forfeited piece's id is kept in
 *   `nml_state:<pid>`'s `forfeit` and refused if it is offered again.  The
 *   killer is told what they took (`nml_take`, v2.3.3316).
 *
 * KILL SWITCH (lower case, TRAPS §117): `nomansland: false` in liveflags
 * un-advertises caps.nomansland, refuses every No man's land hit, starts no
 * skull and takes nothing on a death -- the safe Wheel of v2.3.3057 exactly.
 */
import { WHEEL_ZONE } from './wheelzone.js';
import { withoutShardLesson } from './weapongem.js';
import { wheelTable } from './wheeltables.js';   /* v2.3.3315 */
import { GEAR_PROV_FIELD, GEAR_PROV_SLOTS } from './gearprov.js';
import { PVP_HEAL } from './data.js';   /* v2.3.4841: the lock's window */
import { stashGive, stashTake, stashSet } from './stash.js';   /* v2.3.5281: the stashes' door (card R PR 2) */

export const NML = Object.freeze({
  /* the Wheel's rings, game px (plan.js wheel: hub 2.7 zones, tierZones 1,
     zonePx 1024; 16 tiers of 5 levels).  v2.3.3315: TIER is the short
     Wheel's; a Wheel `long` times longer has tiers `long` times as long
     (nmlTierAt), round its own centre (its table's WHEEL_CENTRE) */
  HUB: 2764.8,
  TIER: 1024,
  TIERS: 16,
  LEVELS_PER_TIER: 5,
  /* v2.3.3690: tier 1, Lv 1-5, is No man's land 1 (the owner: "just
     outside of town where you can fight the lvl 1 monsters"); it was tier 2,
     "zones with lvl 6+ monsters" (v2.3.3058), which `nmlnear: false` puts
     back (WAS_FIRST_TIER, _nmlFirstTier) */
  FIRST_TIER: 1,
  WAS_FIRST_TIER: 2,
  /* v2.3.3690: the safe ground's radius, game px (the bake's WHEEL_SAFE_R,
     the same on both Wheels; nomansland.test holds them equal): no No man's
     land on it, though the first tier begins at HUB, a little inside it */
  SAFE_R: 2937,
  /* v2.3.3767: a tier's monsters stand this far in from either of its ends
     (the bake's clearTier): the band their levels climb across, which No
     man's land's number now climbs across too (nmlStepLevelAt) */
  BAND_CLEAR: 120,
  SKULL_MS: 20 * 60 * 1000,
  /* how often a running skull's time left is written down */
  SAVE_EVERY_MS: 30000,
  /* a stalled tick takes no more than this off a skull at once */
  STEP_CAP_MS: 2000,
  /* how recent the killing blow under the rule must be for the death to be
     a No man's land kill */
  KILL_BLOW_MS: 5000,
  /* forfeited gear ids remembered per player */
  FORFEIT_CAP: 64,
  /* v2.3.3530: the attackers whose hit-back right a player keeps at once
     (`from`, _nmlFromSet): a group's every member, and room to spare */
  FROM_CAP: 16,
  /* v2.3.3530: the window's Attack (_handleNmlAttack): the one chosen this
     near -- the near radius, past a bow's reach with every point in Range --
     and one choice a player this often */
  CHOOSE_R: 2400,
  CHOOSE_GAP_MS: 300,
  /* v2.3.3770: the lock after a red skull's death (_nmlLockSet): how long the
     one who killed them is safe from them (wall clock, stored), how many such
     locks a player carries, and how often a locked player may ask (the "?"
     over their head, _handleNmlLockAsk) */
  LOCK_MS: 30 * 60 * 1000,
  LOCK_CAP: 16,
  LOCK_ASK_MS: 60 * 1000,
});

export const NML_KEY = (pid) => 'nml_state:' + pid;

/* The tier at (x, y): 0 inside the hub, else 1..16 -- wheel.js tierAt's
   arithmetic on the plan's rings, without the blueprint's wobble. */
export function nmlTierAt(x, y, long = 1) {
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const C = wheelTable(long).WHEEL_CENTRE, tier = NML.TIER * (wheelTable(long).WHEEL_LONG || 1);
  const r = Math.hypot(x - C[0], y - C[1]);
  if (r < NML.HUB) return 0;
  return Math.max(1, Math.min(NML.TIERS, Math.ceil((r - NML.HUB) / tier)));
}

/* No man's land's level at a spot: 0 outside it, 1 from the tier `first`
   (v2.3.3690: the Lv 1-5 tier, FIRST_TIER; it was the Lv 6-10 tier) -- in
   the Wheel `long` times longer (v2.3.3315: the room's, _wheelLongNow).
   Never on the safe ground (SAFE_R round the Wheel's centre). */
export function nmlLevelAt(zone, x, y, long = 1, first = NML.FIRST_TIER) {
  if (zone !== WHEEL_ZONE) return 0;
  const t = nmlTierAt(x, y, long);
  if (t < first) return 0;
  const C = wheelTable(long).WHEEL_CENTRE;
  if (Math.hypot(x - C[0], y - C[1]) < NML.SAFE_R) return 0;
  return t - first + 1;
}

/* ═══ v2.3.3767: ONE STEP A MONSTER LEVEL ═══
   The owner: "also the no mans land level should raise at the same rate you
   see other monster levels increasing".  The number above was the plan's
   tier, one step every five monster levels.  Here it is the level of the
   monsters at that spot, by the worker's own arithmetic for them
   (server/src/wheelzone.js _wheelSpawnMonsters: `Math.round(lo + depth *
   (hi - lo))`, depth 0-1 across the tier's BAND -- the tier less the bake's
   clearTier, BAND_CLEAR, at either end -- lo..hi the tier's five levels): so
   standing among Lv 7 monsters is No man's land 7.  On the plan's rings,
   never a coordinate; the radius stands for the bake's distance along the
   spoke (they differ by under 6 px near the axis).  From the tier `first`:
   with caps.nmlnear (tier 1) the number IS the monster level; under
   `nmlnear: false` (tier 2) it still starts at 1 there -- the monster level
   less five a tier skipped.  Never on the safe ground.  The game's copy is
   src/data/noMansLandRings.js nmlStepLevelAt, mirror-audit holds them equal. */
export function nmlStepLevelAt(zone, x, y, long = 1, first = NML.FIRST_TIER) {
  if (zone !== WHEEL_ZONE) return 0;
  const t = nmlTierAt(x, y, long);
  if (t < first) return 0;
  const C = wheelTable(long).WHEEL_CENTRE, L = wheelTable(long).WHEEL_LONG || 1;
  const r = Math.hypot(x - C[0], y - C[1]);
  if (r < NML.SAFE_R) return 0;
  const len = NML.TIER * L;
  const b0 = NML.HUB + (t - 1) * len + NML.BAND_CLEAR, b1 = NML.HUB + t * len - NML.BAND_CLEAR;
  const depth = Math.max(0, Math.min(1, (r - b0) / (b1 - b0)));
  const lo = (t - 1) * NML.LEVELS_PER_TIER + 1, hi = t * NML.LEVELS_PER_TIER;
  return Math.round(lo + depth * (hi - lo)) - NML.LEVELS_PER_TIER * (first - 1);
}

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const clampMs = (v) => Math.max(0, Math.min(NML.SKULL_MS, Math.round(Number(v) || 0)));
/* the worn gear a red skull loses, by field (the provenance slot is the
   field's own name for these four) */
const WORN_GEAR = ['armor', 'legsArmor', 'shield', 'amulet'];
const WORN_WEAPONS = ['weapon', 'rangedWeapon', 'staffWeapon'];

export const noMansLandMethods = {
  _nmlOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && own(f, 'nomansland') && !f.nomansland);
  },

  /* ═══ v2.3.3183: NOTHING LEAVES THE BAG IN A FIGHT WITH A PLAYER ═══
     A death to a player drops the bag in a pile that is the killer's (and a
     red skull's gold), but a modified game could empty the bag in the last
     seconds of a losing fight -- sell it to Diego, list it on the auction
     house, put it in a market order or a trade, plant the seeds -- so the
     pile was empty, and cancel the orders afterwards.  The order board
     already refused this ('order-fight', farmorders.js); now every road out
     of the bag does, on the same test: in a duel, or a hit between players
     in the last PVP_HEAL.WINDOW_MS (10 s, cooking.js's clock).  Honest
     players never meet it: the shops are in town and a fight is not.  What
     only rearranges the bag (cooking, smelting, salvage) or brings things in
     is untouched; cancelling an order or a listing stays open.  Kill switch:
     the live flag `fightlock: false`.
     v2.3.4510: every road, these six and the ones found open since, is now
     one table in fightlock.js (FIGHT_LOCK), which the router asks. */
  _bagLockedByFight(pid, now) {
    if (!pid || typeof pid !== 'string') return false;
    const f = this._liveFlags;
    if (f && typeof f === 'object' && own(f, 'fightlock') && !f.fightlock) return false;
    const t = typeof now === 'number' ? now : Date.now();
    if (this._farmOrderInFight && this._farmOrderInFight(pid, t)) return true;
    /* v2.3.4841: A RED SKULL IN A FIGHT WITH A MONSTER (STATE-MACHINES.md
       "what is left"; the sweep's V21 Q3, #1523).  A red skull a monster kills
       loses all it carries, the same as one a player kills (_nmlOnDeath: the
       loss runs for `red` whatever the cause), but the lock above watches
       player fights only -- so a red skull losing to a monster could sell,
       list, trade or bank the bag in its last seconds and leave an empty
       pile.  Locked for a blow taken in the same 10 s window
       (PVP_HEAL.WINDOW_MS; `lastDamageAt`, every hit's own stamp in
       combat.js _applyDamage, no new clock).  A player without a red skull
       keeps everything to a monster, so is never locked by one.  Kill switch:
       `fightlockmonster: false`. */
    if (f && typeof f === 'object' && own(f, 'fightlockmonster') && !f.fightlockmonster) return false;
    const ps = this.playerState ? this.playerState[pid] : null;
    if (!ps || !ps._nml || !(ps._nml.red > 0)) return false;
    const hitAt = Number(ps.lastDamageAt) || 0;
    return hitAt > 0 && t - hitAt >= 0 && t - hitAt < PVP_HEAL.WINDOW_MS;
  },

  /* the No man's land level a live player stands in */
  _nmlLevelOf(ps) {
    if (!ps || ps.dead || ps.dying) return 0;
    /* v2.3.3315: a phone that does not draw this room's Wheel stands somewhere
       else on its own map: no rule holds for it (wheeltables.js _wheelInStep) */
    if (this._wheelInStep && !this._wheelInStep(ps)) return 0;
    /* v2.3.3767: one step a monster level (nmlStepLevelAt), or the tier's
       number under `nmlsteps: false` */
    const at = this._nmlStepsOn() ? nmlStepLevelAt : nmlLevelAt;
    return at(ps.z, ps.x, ps.y, this._wheelLongNow(), this._nmlFirstTier());
  },

  /* v2.3.3767: the No man's land number climbs a step a monster level --
     unless `nmlsteps: false` is in the live flags, which puts the tier's
     number back here AND takes caps.nmlsteps from the phones, so both sides
     count alike again at once.  The rule reads whichever number this says:
     two players may fight within the LOWER of the two numbers they stand in,
     so the range now widens a level a step, five times as fast. */
  _nmlStepsOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && own(f, 'nmlsteps') && !f.nmlsteps);
  },

  /* v2.3.3690: the tier No man's land starts at: the Lv 1-5 one, or with
     `nmlnear: false` in the live flags the Lv 6-10 one as before (the phone
     reads caps.nmlnear, which the same flag takes away) */
  _nmlFirstTier() {
    const f = this._liveFlags;
    return (f && typeof f === 'object' && own(f, 'nmlnear') && !f.nmlnear) ? NML.WAS_FIRST_TIER : NML.FIRST_TIER;
  },

  /* May `attackerId` hit `targetId` under No man's land's rule? */
  _nmlAllowed(attackerId, targetId) {
    if (this._nmlOff() || !attackerId || !targetId || attackerId === targetId) return false;
    const a = this.playerState[attackerId], t = this.playerState[targetId];
    if (!a || !t || a.disconnected || t.disconnected) return false;
    /* v2.3.3265: a sparring clone is never under the rule -- no skull, no
       loss, either way (spar.js) */
    if (a._spar || t._spar) return false;
    /* v2.3.3770: beaten by them, not again for half an hour (_nmlLockSet) */
    if (this._nmlLockedFrom(a, targetId, Date.now())) return false;
    const la = this._nmlLevelOf(a), lt = this._nmlLevelOf(t);
    if (la < 1 || lt < 1) return false;
    const ca = Number(a.level) || 1, ct = Number(t.level) || 1;
    if (Math.abs(ca - ct) > Math.min(la, lt)) return false;
    const pa = this._partyOf && this._partyOf(attackerId);
    const pb = this._partyOf && this._partyOf(targetId);
    if (pa && pb && pa.id && pa.id === pb.id) return false;
    return true;
  },

  _nmlState(ps) {
    if (!ps._nml) ps._nml = { red: 0, white: 0, whiteBy: null, from: null, forfeit: [], savedAt: 0 };
    return ps._nml;
  },

  /* ═══ v2.3.3530: A GROUP ATTACKS YOU, AND YOU MAY HIT BACK EVERY ONE ═══
     The owner, 2026-10-20: "If you get attacked simultaneously by a group of
     people you don't need additional windows to approve.  If the 2nd, 3rd,
     etc people already approved "attack" at you you can immediately hit back
     at each of them after that."
       A white skull remembered ONE giver, `whiteBy`: the LAST player to hit
     you.  So with two attackers, hitting back the first once the second had
     hit you read as an attack, and gave you a red skull -- the skull a player
     killed takes everything you wear for.  Now each attacker's right is kept
     (`from`: id -> ms left, SKULL_MS from their last blow on you, counted down
     with the skulls and stored with them), and hitting back ANY of them is no
     red skull (_nmlHitsBack); `whiteBy` stays the last one, as `by` for an
     older game.  The game is told them all (`bys` on nml_skull), so its
     window says "Hit back" for each (src/game/nmlAsk.js nmlHitBack), and
     against a worker that says `caps.nmlgroup` your attackers join a fight
     you chose with no window of their own (nmlAsk.js nmlJoinFight).
       Kill switch `nmlgroup: false` in the live flags: the last giver alone,
     as before, no `bys`, and caps.nmlgroup false at each phone's next join. */
  _nmlGroupOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && own(f, 'nmlgroup') && !f.nmlgroup);
  },

  /* ═══ v2.3.3530: THE WINDOW'S ATTACK IS THE ATTACK ═══
     The owner, 2026-10-20: "Whenever someone attacks you in no man's land
     you always get a white skull above your head.  You only keep what you
     have equipped.  Doesn't matter if you attack back or not."
       The skulls came with the first blow the worker resolved.  But an
     attacker's opening shots can all miss -- the worker never hears of a
     miss -- or be rolled through (combat.js skips a blow in a roll's
     i-frames), and then the one attacked carried no white skull: hitting
     back was, to the worker, the first attack, so THEY took the red skull
     (the one a player kill takes everything worn for) and the one who
     started it a white one.  Now the game tells the worker the choice
     itself -- `nml_attack {target}`, sent by the window's Attack
     (src/game/nmlAsk.js nmlAim) -- and both skulls start at once, before any
     blow: the attacker red (unless hitting back), the one attacked white
     with the attacker's right to be hit back (_nmlSkulls).  Whoever chose to
     attack you, you are white, and hitting them back keeps you white.
       A choice kills nobody: it leaves `_nmlLastHitBy` alone, so a death in
     the next seconds is a No man's land kill only by a real blow
     (_nmlOnDeath), and it is no blow for the fight-food clock or the
     linger.  It does count as the chooser's engagement (pvpextras.js
     _notePvpEngage): their area moves reach the one they chose, as a blow of
     theirs would let them, and the one attacked fights them back under
     v2.3.3530's group rule.  Checked as a hit is: No man's land's rule
     between the two (_nmlAllowed), no duel or arena pair, both alive and in
     the Wheel, within CHOOSE_R, one choice a CHOOSE_GAP_MS.  An older game
     sends none, and the skulls wait for the first blow as before.
       Kill switch `nmlchoice: false`: the choice is ignored (the first blow
     starts the skulls) and caps.nmlchoice is false at each phone's next
     join. */
  _nmlChoiceOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && own(f, 'nmlchoice') && !f.nmlchoice);
  },

  _handleNmlAttack(session, payload) {
    if (this._nmlOff() || !this._nmlChoiceOn()) return false;
    const aid = session && session.id;
    if (typeof aid !== 'string' || !own(this.playerState, aid)) return false;
    const a = this.playerState[aid];
    if (!a || a.dead || a.dying || a.disconnected) return false;
    const tid = payload && typeof payload.target === 'string' ? payload.target : null;
    if (!tid || tid === aid || tid.length > 64 || !own(this.playerState, tid)) return false;
    const t = this.playerState[tid];
    if (!t || t.dead || t.dying || t.disconnected || !(t.hp > 0)) return false;
    if (a.z !== WHEEL_ZONE || t.z !== WHEEL_ZONE) return false;
    if (typeof a.x !== 'number' || typeof t.x !== 'number' || Math.hypot(t.x - a.x, t.y - a.y) > NML.CHOOSE_R) return false;
    const now = Date.now();
    if (now - (a._nmlChoiceAt || 0) < NML.CHOOSE_GAP_MS) return false;
    if (!this._nmlAllowed(aid, tid)) return false;
    if (this._pvpConsent && (this._pvpConsent.get(this._pvpPairKey(aid, tid)) || 0) > now) return false;
    a._nmlChoiceAt = now;
    this._nmlSkulls(aid, tid, now);
    if (this._notePvpEngage) this._notePvpEngage(aid, tid, now);
    return true;
  },

  /* `pid` hit the holder of `s`: their right to be hit back, a full skull's
     time from now.  A Map (ids are players'), FROM_CAP at most: the one with
     the least time left gives way. */
  _nmlFromSet(s, pid) {
    if (!s || typeof pid !== 'string' || !pid) return;
    if (!(s.from instanceof Map)) s.from = new Map();
    s.from.delete(pid);
    if (s.from.size >= NML.FROM_CAP) {
      let low = null, lowMs = Infinity;
      for (const [k, v] of s.from) if (v < lowMs) { low = k; lowMs = v; }
      if (low != null) s.from.delete(low);
    }
    s.from.set(pid, NML.SKULL_MS);
  },

  /* Is a hit by the holder of `sa` on `targetId` hitting back?  A white skull
     running, no red one, and `targetId` its giver -- the last (whiteBy) or,
     v2.3.3530, any whose right still runs (`from`). */
  _nmlHitsBack(sa, targetId) {
    if (!sa || !(sa.white > 0) || sa.red > 0 || typeof targetId !== 'string') return false;
    if (sa.whiteBy === targetId) return true;
    if (!this._nmlGroupOn() || !(sa.from instanceof Map)) return false;
    return (sa.from.get(targetId) || 0) > 0;
  },

  /* v2.3.3530: the givers whose right still runs, as [[id, ms left], ...]
     most time left first, FROM_CAP at most -- nml_skull's `bys` and the
     stored record's `from` -- or null */
  _nmlBys(s) {
    if (!s || !(s.white > 0) || !(s.from instanceof Map) || !s.from.size) return null;
    const out = [];
    for (const [k, v] of s.from) if (v > 0) out.push([k, clampMs(v)]);
    if (!out.length) return null;
    out.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return out.slice(0, NML.FROM_CAP);
  },

  /* 'r', 'w' or null: what the others draw over this player */
  _nmlSkullOf(ps) {
    const s = ps && ps._nml;
    if (!s) return null;
    return s.red > 0 ? 'r' : s.white > 0 ? 'w' : null;
  },

  /* A landed hit under the rule (combat.js _resolvePvPAttack). */
  _nmlOnHit(attackerId, targetId, now) {
    const a = this.playerState[attackerId], t = this.playerState[targetId];
    if (!a || !t) return;
    /* the blow is what a death under the rule is judged by (_nmlOnDeath:
       KILL_BLOW_MS) -- never a choice (_handleNmlAttack) */
    t._nmlLastHitBy = attackerId;
    t._nmlLastHitAt = now;
    this._nmlSkulls(attackerId, targetId, now);
  },

  /* The skulls of one attack -- a landed hit (_nmlOnHit) or, since
     v2.3.3530, the window's Attack (_handleNmlAttack): the attacker red
     unless hitting back, the one attacked white with the attacker's right to
     be hit back. */
  _nmlSkulls(attackerId, targetId, now) {
    const a = this.playerState[attackerId], t = this.playerState[targetId];
    if (!a || !t) return;
    const sa = this._nmlState(a), st = this._nmlState(t);
    /* v2.3.3770: the one who beat them starts a new fight: the lock lifts,
       and they may fight back */
    if (this._nmlLockedFrom(t, attackerId, now)) this._nmlLockLift(targetId, t, attackerId);
    /* hitting back: you hold a white skull BY this player and no red of
       your own -- the one who started it keeps resetting theirs.
       v2.3.3530: by ANY player whose right still runs, not only the last
       (_nmlHitsBack: a group's first attacker too) */
    const retaliating = this._nmlHitsBack(sa, targetId);
    const aWas = this._nmlSkullOf(a), tWas = this._nmlSkullOf(t);
    if (!retaliating) sa.red = NML.SKULL_MS;
    st.white = NML.SKULL_MS;
    st.whiteBy = attackerId;
    this._nmlFromSet(st, attackerId);
    for (const [id, ps, was] of [[attackerId, a, aWas], [targetId, t, tWas]]) {
      const changed = this._nmlSkullOf(ps) !== was;
      if (changed) this.dirtyPlayers.add(id);
      this._nmlSend(id, ps);
      /* written when a skull starts or changes colour; a mere reset rides
         _tickNml's every-30-s save, so a fight is not a write a hit */
      if (changed || now - (ps._nml.savedAt || 0) >= NML.SAVE_EVERY_MS) this._nmlSave(id, ps);
    }
  },

  /* Once a tick (tick.js): take the time off every running skull. */
  _tickNml(now) {
    const last = this._nmlTickAt || now;
    this._nmlTickAt = now;
    const dt = Math.max(0, Math.min(NML.STEP_CAP_MS, now - last));
    if (!dt) return;
    for (const id of Object.keys(this.playerState)) {
      const ps = this.playerState[id];
      const s = ps && ps._nml;
      if (!s || ps.disconnected || !(s.red > 0 || s.white > 0)) continue;
      const was = this._nmlSkullOf(ps);
      if (s.red > 0) s.red = Math.max(0, s.red - dt);
      if (s.white > 0) {
        s.white = Math.max(0, s.white - dt);
        if (!s.white) s.whiteBy = null;
      }
      /* v2.3.3530: each giver's right counts down with it, and goes with it */
      if (s.from instanceof Map && s.from.size) {
        if (!s.white) s.from.clear();
        else for (const [k, v] of [...s.from]) { if (v - dt > 0) s.from.set(k, v - dt); else s.from.delete(k); }
      }
      if (this._nmlSkullOf(ps) !== was) {
        this.dirtyPlayers.add(id);
        this._nmlSend(id, ps);
        this._nmlSave(id, ps);
      } else if (now - (s.savedAt || 0) >= NML.SAVE_EVERY_MS) {
        this._nmlSave(id, ps);
      }
    }
  },

  /* your own skulls, in ms left (the game counts them down between sends) */
  _nmlSend(id, ps) {
    const s = ps && ps._nml;
    const ws = this._wsBySessionId && this._wsBySessionId(id);
    if (!ws) return;
    const payload = { red: s ? Math.round(s.red) : 0, white: s ? Math.round(s.white) : 0 };
    /* ═══ v2.3.3253: AND WHO GAVE YOU YOUR WHITE SKULL ═══
       `by`, the whiteBy the retaliation rule above reads (_nmlOnHit), only
       while a white skull runs.  The game uses it to tell hitting back from
       attacking (src/game/nmlAsk.js nmlHitBack): a tap on the player who
       attacked you aims at once, as hitting them back gives you no red skull,
       while a tap on anyone else asks first ("Attack / Party / Ignore", the
       owner's "I want attacking other players to be intentional").  An older
       game ignores it, and a game against an older worker asks every time. */
    if (s && s.white > 0 && typeof s.whiteBy === 'string') payload.by = s.whiteBy;
    /* v2.3.3530: ...and EVERY player who gave it whose right still runs, with
       its ms left ([[id, ms], ...]): a group's members, each of them yours to
       hit back (_nmlHitsBack).  An older game reads `by` alone. */
    const bys = this._nmlGroupOn() ? this._nmlBys(s) : null;
    if (bys) payload.bys = bys;
    try {
      this._send(ws, { type: 'nml_skull', payload });
    } catch (e) { /* the next send will carry it */ }
  },

  /* v2.3.5804 (MS-1): `nmlonewrite: false` in the live flags pays the
     killer a credit a piece, as before (_nmlOnDeath) */
  _nmlOneWriteOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'nmlonewrite') && !f.nmlonewrite);
  },

  _nmlSave(id, ps) {
    const s = ps && ps._nml;
    if (!s || !id) return;
    s.savedAt = Date.now();
    const rec = {
      red: clampMs(s.red), white: clampMs(s.white),
      whiteBy: s.white > 0 && typeof s.whiteBy === 'string' ? s.whiteBy : null,
      forfeit: (Array.isArray(s.forfeit) ? s.forfeit : []).slice(-NML.FORFEIT_CAP),
    };
    /* v2.3.3530: each giver's right, so a reconnect keeps a group's (an
       older worker ignores the field and keeps whiteBy) */
    const from = this._nmlBys(s);
    if (from) rec.from = from;
    /* v2.3.3770: the locks, [[id, until], ...] (an older worker ignores the
       field, and a save of its own drops it: the locks lapse, nothing worse) */
    const lock = this._nmlLockList(s, Date.now());
    if (lock) rec.lock = lock;
    try {
      const p = (!rec.red && !rec.white && !rec.forfeit.length && !rec.lock)
        ? this.state.storage.delete(NML_KEY(id))
        : this.state.storage.put(NML_KEY(id), rec);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) { /* the next save will carry it */ }
  },

  /* On join, BEFORE the gear stashes are adopted (join.js): the skulls'
     time left, and the ids of pieces this player has forfeited. */
  async _nmlLoadOnJoin(id, ps) {
    if (!id || !ps) return;
    let rec = null;
    try { rec = await this.state.storage.get(NML_KEY(id)); } catch (e) { rec = null; }
    if (!rec || typeof rec !== 'object') return;
    const s = this._nmlState(ps);
    s.red = clampMs(rec.red);
    s.white = clampMs(rec.white);
    s.whiteBy = s.white > 0 && typeof rec.whiteBy === 'string' ? rec.whiteBy.slice(0, 64) : null;
    /* v2.3.3530: each giver's right, as stored (a record from before it has
       none, and whiteBy holds alone) */
    s.from = new Map();
    if (s.white > 0 && Array.isArray(rec.from)) {
      for (const e of rec.from.slice(0, NML.FROM_CAP)) {
        if (!Array.isArray(e) || typeof e[0] !== 'string' || !e[0] || e[0].length > 64) continue;
        const ms = clampMs(e[1]);
        if (ms > 0) s.from.set(e[0], ms);
      }
    }
    s.forfeit = Array.isArray(rec.forfeit) ? rec.forfeit.filter((g) => typeof g === 'string' && g.length <= 64).slice(-NML.FORFEIT_CAP) : [];
    /* v2.3.3770: the locks still running, as stored */
    s.lock = new Map();
    if (Array.isArray(rec.lock)) {
      const now = Date.now();
      for (const e of rec.lock.slice(0, NML.LOCK_CAP)) {
        if (!Array.isArray(e) || typeof e[0] !== 'string' || !e[0] || e[0].length > 64) continue;
        const until = Math.min(Number(e[1]) || 0, now + NML.LOCK_MS);
        if (until > now) s.lock.set(e[0], until);
      }
    }
    s.savedAt = Date.now();
    if (this._nmlSkullOf(ps)) this.dirtyPlayers.add(id);
  },

  /* gearstash.js: is a claimed piece one this player forfeited? */
  _nmlForfeited(ps, piece) {
    const s = ps && ps._nml;
    if (!s || !Array.isArray(s.forfeit) || !s.forfeit.length || !piece || typeof piece !== 'object') return false;
    return typeof piece.gid === 'string' && s.forfeit.indexOf(piece.gid) >= 0;
  },

  _nmlForfeit(ps, gid) {
    if (typeof gid !== 'string' || !gid) return;
    const s = this._nmlState(ps);
    if (s.forfeit.indexOf(gid) < 0) s.forfeit.push(gid);
    if (s.forfeit.length > NML.FORFEIT_CAP) s.forfeit = s.forfeit.slice(-NML.FORFEIT_CAP);
  },

  /* A piece of gear leaving its owner by death: its provenance row comes
     with it (taken straight out of the ledger -- the sell gate's checks are
     about a piece its owner is choosing to part with, and nobody chooses
     this), and its id is forfeited.  Returns { piece, row } or null. */
  _nmlTakeGear(playerId, ps, slot, piece) {
    if (!piece || typeof piece !== 'object' || GEAR_PROV_SLOTS.indexOf(slot) < 0) return null;
    let row = null;
    const gid = typeof piece.gid === 'string' ? piece.gid : null;
    if (gid && this._gearProvOf) {
      const ledger = this._gearProvOf(playerId);
      const at = ledger && Array.isArray(ledger.list) ? ledger.list.findIndex((r) => r && r.id === gid) : -1;
      if (at >= 0) {
        const r = ledger.list[at];
        ledger.list.splice(at, 1);
        if (this._gearProvSave) this._gearProvSave(playerId, ledger);
        row = { id: r.id, slot: r.slot, src: r.src, at: r.at, p: r.p };
      }
      this._nmlForfeit(ps, gid);
    }
    const clean = { ...piece };
    delete clean.prov;
    return { piece: clean, row };
  },

  /* The death (index.js _handlePlayerDeath, after the duel hook): what No
     man's land takes.  Returns null when it takes nothing, else
     { to, lost, pile: {recipients, ownerName, ownerOnlyUntil, all} } -- the
     pile options are for _spawnDeathPile (`all`: no carve-out stays, below),
     `to` and `lost` for _nmlTellKiller; everything else is already done.

     ═══ v2.3.3316: EVERYTHING BUT WHAT YOU WEAR ═══
     The owner, 2026-10-17: "Opponents do not drop all of their items except
     what they have equipped if they die in no mans land.  This should also be
     fixed.  Additionally make sure red skulls (players who attack another
     person) lose all their stuff if killed by another player.  If they're
     killed by a monster then make it so they just lose everything except their
     equipped items."  Then, asked, "Drop them, sell replacements" of the axe,
     rod and pickaxe, and "Lose their gold too" of a victim with no skull.

     What a death here kept that it should not have:
       - the death's CARVE-OUTS (_keptThroughDeath): the gathering tools, and
         every quest objective's family -- which is EVERY ORE (`ore_`) and
         EVERY COOKED FISH (`cooked_fish_`), life_1/life_2's objectives, and
         four monsters' remains.  A gatherer killed with a bag of iron ore
         dropped nothing, and a bag of only ore and tools no pile at all.  A
         loss here takes the whole bag now (`all`), the tools with it -- Diego
         sells a replacement to anyone the quest gave one (shop.js TOOL_SHELF);
       - the GOLD of a victim with no skull: the killer's now, as a red
         skull's always was;
       - the spare AMULETS (the amulet stash) of a victim with no skull.
     And a red skull killed by anything but a player kept nothing at all: the
     owner's rule is everything except what they wear.

       killed by a player   everything carried: the bag (the killer's pile),
       under the rule       the gold, every spare weapon, armour, legs, shield
                            (once the arm is known) and amulet -- to the
                            killer.  A RED skull everything worn as well.
       a red skull, killed  everything carried, the same, to nobody: the bag
       by anything else     in a pile anyone may take at once, the rest gone.
                            What they WEAR stays.
     What you wear is the three weapons in your hands' slots, the armour, the
     legs, the shield on your arm and the amulet -- and the outfit pieces,
     which are never taken (nothing says which you wear, and nothing is in
     them to take: see below). */
  _nmlOnDeath(ps, playerId, cause) {
    if (!ps || this._nmlOff()) return null;
    const now = Date.now();
    const killerId = typeof cause === 'string' && cause.startsWith('pvp:') ? cause.slice(4) : null;
    const nmlKill = !!(killerId && ps._nmlLastHitBy === killerId && now - (ps._nmlLastHitAt || 0) <= NML.KILL_BLOW_MS);
    const red = !!(ps._nml && ps._nml.red > 0);
    if (!nmlKill && !red) return null;
    const to = nmlKill ? killerId : null;
    /* v2.3.3527: Outlaw (achievements.js) -- the killer of a player under No
       man's land's rule, its points saved there */
    if (nmlKill && killerId !== playerId) {
      try { if (this._achvOnNmlKill) this._achvOnNmlKill(killerId); } catch (e) { /* never break a death */ }
    }
    /* v2.3.3770: a red skull killed under the rule by the player they
       attacked is locked out from them (_nmlLockSet) */
    if (nmlKill && red && to && to !== playerId) {
      try { this._nmlLockSet(playerId, ps, to, now); } catch (e) { /* never break a death */ }
    }
    /* v2.3.3316: what is WORN goes only with a red skull a player killed */
    const takeWorn = red && nmlKill;
    const killerSession = to && this._sessionById ? this._sessionById(to) : null;
    const lost = { weapons: 0, gear: [], worn: [], coins: 0 };
    let n = 0;
    /* v2.3.5804 (card RV PR 5, MS-1): gathered, then paid at the end (below) */
    const owed = [];
    const credit = (kind, payload, note) => {
      if (!to || !this._creditPlayer) return;
      /* one id per piece of this one death (its time and its place in the
         list): a retry of the same credit pays once, never twice */
      owed.push({ seq: n++, kind, payload, note });
    };
    /* each credit written out whole at its call, its op id a literal word
       (opid-audit, gold-door §8: the money guards read it there) */
    const payOne = (o) => {
      try {
        const p = this._creditPlayer(to, { opId: 'nmlloot:' + playerId + ':' + now + ':' + o.seq, source: 'nml', kind: o.kind, payload: o.payload, note: o.note });
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) { /* the piece is gone either way: a loss, never a duplicate */ }
    };
    /* spare weapons; a red skull's worn ones too, when a player killed them */
    const weapons = Array.isArray(ps.weaponStash) ? ps.weaponStash.filter(Boolean) : [];
    stashSet(ps, 'weaponStash', [], 'nml_weapons');   /* v2.3.5281: the stashes' door */
    if (takeWorn) {
      for (const f of WORN_WEAPONS) {
        if (ps[f]) { weapons.push(ps[f]); lost.worn.push(f); }
        ps[f] = null;
      }
    }
    for (const w of weapons) { credit('weapon', { weapon: withoutShardLesson(w) }, 'No man\'s land'); lost.weapons++; }
    /* GEAR -- only what this worker can tell apart (storegear.js §2):
       - armour and legs: every equip reaches the worker (stats_update), so a
         piece WORN is known by its id -- but the stash is adopted at join, so
         one put on since can still sit in it under the SAME id.  That copy is
         the piece on your body: never taken, never forfeited.  A copy with no
         id that matches what you wear is the same question with no id to
         answer it, and is left alone too (taking a real spare is a loss for
         you; giving a stale copy is a second piece for the killer);
       - shields: since v2.3.3091 the game says which shield is on the arm
         (shieldwear.js, shield_wear), so `ps.shield` is the one WORN and
         `ps.shieldStash` the spares, exactly as for armour -- a loss takes
         the spares, with the same stale-copy rule.  Only once the game has
         said so this session (`ps._shieldKnown`): a game too old to report,
         or a report the worker could not place, leaves every shield
         (`ps.shield` may still be the old ownership record, quests.js); and
         `shieldwear: false` puts that back too.  A red skull a player killed
         loses them all, worn or not, so it needs no report;
       - the amulet stash: the spares, taken in every loss (v2.3.3316; it was
         a red skull's only).  The amulet worn stays unless a player killed
         a red skull;
       - cosmetic outfit pieces (gearStash): never -- nothing says which you
         wear, and (v2.3.3091, asked about shields AND outfits) there is
         nothing in them to take: the wardrobe is the T-shirt every player
         may pick (gearCatalog.js GEAR_CATALOG) and the plate's look, which
         follows the armour piece itself -- taken above, as armour.  An
         outfit that can be EARNED joins the spares the same way, with its
         own wear report.
       A piece is taken once (`takenGids`): the worn piece and its stale stash
       copy are one piece. */
    const sigOf = (p) => (p && typeof p === 'object' ? [p.name, p.gearBase, p.tierMult, p.tier].join('|') : '');
    const takenGids = new Set();
    const take = (slot, piece) => {
      if (!piece || typeof piece !== 'object') return;
      const gid = typeof piece.gid === 'string' && piece.gid ? piece.gid : null;
      if (gid) {
        if (takenGids.has(gid)) return;
        takenGids.add(gid);
      }
      const field = GEAR_PROV_FIELD[slot];
      const got = this._nmlTakeGear(playerId, ps, slot, piece);
      if (!got) return;
      lost.gear.push(gid ? { field, gid } : { field, gid: null, sig: sigOf(piece) });
      credit('gear', { field, piece: got.piece, row: got.row }, 'No man\'s land');
    };
    const worn = Object.create(null);
    for (const f of WORN_GEAR) worn[f] = ps[f] && typeof ps[f] === 'object' ? ps[f] : null;
    if (takeWorn) {
      /* everything worn first, so its stale stash copies below are the same
         piece already taken */
      for (const f of WORN_GEAR) {
        if (!worn[f]) { ps[f] = null; continue; }
        lost.worn.push(f);
        take(f, worn[f]);
        ps[f] = null;
      }
    }
    /* v2.3.3091: + the spare shields, once the arm is known (shieldwear.js) */
    const shieldsKnown = ps._shieldKnown === true && !(this._shieldWearOff && this._shieldWearOff());
    const slots = (takeWorn || shieldsKnown) ? ['armor', 'legsArmor', 'shield', 'amulet'] : ['armor', 'legsArmor', 'amulet'];
    for (const slot of slots) {
      const field = GEAR_PROV_FIELD[slot];
      const list = Array.isArray(ps[field]) ? ps[field] : [];
      const keep = [];
      const w = worn[slot];
      const wGid = w && typeof w.gid === 'string' ? w.gid : null;
      for (const piece of list) {
        if (!piece || typeof piece !== 'object') continue;
        const gid = typeof piece.gid === 'string' && piece.gid ? piece.gid : null;
        const stale = !!w && (gid ? gid === wGid : sigOf(piece) === sigOf(w));
        if (stale) {
          /* the piece you wear (or wore, a red skull's, already taken) */
          if (!takeWorn) keep.push(piece);
          continue;
        }
        take(slot, piece);
      }
      stashSet(ps, field, keep, 'nml_gear');
    }
    /* the gold -- every loss's since v2.3.3316 (a red skull's only before).
       (The amulet forge's gold NUGGETS and BARS are ingredient counters of
       their own with no credit kind to carry them, so they stay -- written
       down in docs/specs/no-mans-land.md.) */
    lost.coins = Math.max(0, Math.floor(Number(ps.coins) || 0));
    /* v2.3.5084: two roads, two classes (grand plan card E PR 5; the owner's
       yes of 2026-11-14): a player's kill MOVES the purse to the killer's
       mail (`nmlloot:` below), a red skull killed by anything else loses it
       to nobody, a BURN */
    if (to) this._goldSet(ps, 0, 'nml_loss'); /* v2.3.4670: the gold door */
    else this._goldSet(ps, 0, 'nml_lost');
    if (lost.coins) credit('gold', { amount: lost.coins }, 'No man\'s land');
    /* ═══ v2.3.5804 (card RV PR 5, MS-1): THE KILLER PAID IN THE VICTIM'S OWN WRITE ═══
       The victim's purse and stashes are emptied here and saved by the
       death (index.js _handlePlayerDeath's _saveRpg, the same synchronous
       run: no await between this hook and that save), but the killer was
       paid by a credit a piece, each awaiting its stamp's read first, so in
       LATER writes: a restart between (every merge touching server/
       restarts the room) left the victim at nothing and the killer unpaid,
       and nothing on file said what was owed.  Now the gold and the weapons
       go to a killer who is in the room in ONE synchronous run
       (inbox.js _creditLiveTogether: applied, the killer saved, each stamp
       issued), which is the victim's save's run too, so the two commit
       together.  The same op ids as before.  What that run cannot carry
       keeps the old road, a credit a piece: a piece of gear (its provenance
       row is read first), a killer no longer in the room, a weapon stash
       without room.  `nmlonewrite: false`: every piece by the old road. */
    if (owed.length) {
      let rest = owed;
      if (this._nmlOneWriteOn() && this._creditLiveTogether && this.playerState[to]) {
        const now1 = owed.filter((e) => e.kind === 'gold' || e.kind === 'weapon');
        if (now1.length) {
          const run = this._creditLiveTogether(now1.map((o) => ({ pid: to, entry: { opId: 'nmlloot:' + playerId + ':' + now + ':' + o.seq, source: 'nml', kind: o.kind, payload: o.payload, note: o.note } })), [], null);
          if (run) {
            if (typeof run.catch === 'function') run.catch(() => {});
            rest = owed.filter((e) => !(e.kind === 'gold' || e.kind === 'weapon'));
          }
        }
      }
      for (const o of rest) payOne(o);
    }
    this._nmlSave(playerId, ps);
    /* tell the victim's game what went, so it clears its own copies.
       v2.3.3316: `named` -- the gear list names every piece taken, a red
       skull's too, and the game takes out exactly those (an older worker
       took a red skull's lists whole, and said nothing of it); `keepWorn` --
       a red skull no player killed keeps what it wears. */
    const ws = this._wsBySessionId && this._wsBySessionId(playerId);
    if (ws) {
      try {
        this._send(ws, { type: 'nml_loss', payload: {
          by: to ? ((killerSession && killerSession.name) || 'a player') : null,
          red, weapons: lost.weapons, gear: lost.gear, worn: lost.worn,
          coins: lost.coins, bag: true, named: true, keepWorn: red && !takeWorn,
        } });
      } catch (e) { /* the echo still carries the worker's own state */ }
    }
    /* v2.3.3770: the owner -- "A red skull disappears after dying": it goes
       with the death (any death this hook takes), sent and saved at once */
    if (red && this._nmlLockOn()) {
      const s = this._nmlState(ps);
      s.red = 0;
      this.dirtyPlayers.add(playerId);
      this._nmlSend(playerId, ps);
      this._nmlSave(playerId, ps);
    }
    return {
      to,
      lost,
      pile: to
        ? { recipients: [to], ownerName: (killerSession && killerSession.name) || 'Player', all: true }
        : { recipients: [], ownerOnlyUntil: now, all: true },   /* the pile wears the dead player's name */
    };
  },

  /* ═══ v2.3.3770: BEATEN BY THEM, NOT AGAIN FOR HALF AN HOUR ═══
     The owner, 2026-10-28: "I think another rule I want is that a player
     attacks you (and gets red skulled) but you kill him, he can't attack you
     for at least 30 minutes unless you approve of letting him have another
     attack. A red skull disappears after dying but the game should remember
     if the red skull player was killed by you. This prevents griefing where
     the player keeps coming back with cheap weapons to attack you over and
     over again".  And then: "...they can only pop up with a sword clash icon
     and question mark above their head (once per minute)".
       WHEN: A dies under the rule (_nmlOnDeath's own attribution: the killing
     blow, or a status it set, in the last KILL_BLOW_MS) to V, carrying a red
     skull, having attacked V (A is V's white skull's giver: `whiteBy`, or a
     right still running in `from`).  The red skull goes at the death.
       THEN, for LOCK_MS (half an hour, wall clock): No man's land's rule from
     A toward V is false (_nmlAllowed), so A's every blow and stray shot at V
     is refused; V toward A is untouched.  Per pair: V's party is not covered.
     Stored in A's own record (`nml_state:<A>` `lock`, [[V, until]], at most
     LOCK_CAP, the soonest to end giving way), so a restart or A's rejoin
     keeps it.
       ENDS: at its time; when V attacks A (V started a new fight:
     _nmlSkulls); or when V lets A at them again -- V's No man's land window
     on A, while the lock runs, says "Let <A> attack you again"
     (`nml_lock_allow`, _handleNmlLockAllow).
       A CANNOT REACH V: no card, no line, no sound.  A's window on V says why
     ("<V> beat you...") and its one button pops a sword clash with a "?"
     over A's own head for V alone (`nml_lock_ask` both ways,
     _handleNmlLockAsk), once a LOCK_ASK_MS a pair, refused faster.
       Both players are told the locks they are in (`nml_lock`, _nmlLockSend):
     `out` the players this one may not attack, `in` those locked out from
     this one, each with its ms left.  Never asks test mode: it protects
     another player.  Kill switch `nmllock: false`: no lock is set, none is
     enforced, no ask is passed on, the red skull stays at a death as before,
     and caps.nmllock is false at each phone's next join. */
  _nmlLockOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && own(f, 'nmllock') && !f.nmllock);
  },

  /* Is the holder of `ps` locked out from attacking `targetId` now? */
  _nmlLockedFrom(ps, targetId, now) {
    if (!this._nmlLockOn()) return false;
    const s = ps && ps._nml;
    if (!s || !(s.lock instanceof Map) || !s.lock.size || typeof targetId !== 'string') return false;
    const until = s.lock.get(targetId) || 0;
    if (until > now) return true;
    if (until) s.lock.delete(targetId);
    return false;
  },

  /* [[id, until], ...] still running, soonest to end last -- or null */
  _nmlLockList(s, now) {
    if (!s || !(s.lock instanceof Map) || !s.lock.size) return null;
    const out = [];
    for (const [k, v] of s.lock) if (v > now) out.push([k, Math.round(v)]);
    if (!out.length) return null;
    out.sort((a, b) => b[1] - a[1]);
    return out.slice(0, NML.LOCK_CAP);
  },

  _nmlLockSet(aid, a, vid, now) {
    if (!this._nmlLockOn() || !a || typeof vid !== 'string') return false;
    const v = this.playerState[vid];
    const sv = v && v._nml;
    const attacked = !!(sv && (sv.whiteBy === aid || (sv.from instanceof Map && sv.from.has(aid))));
    if (!attacked) return false;
    const s = this._nmlState(a);
    if (!(s.lock instanceof Map)) s.lock = new Map();
    s.lock.delete(vid);
    if (s.lock.size >= NML.LOCK_CAP) {
      let low = null, lowAt = Infinity;
      for (const [k, t] of s.lock) if (t < lowAt) { low = k; lowAt = t; }
      if (low != null) s.lock.delete(low);
    }
    s.lock.set(vid, now + NML.LOCK_MS);
    this._nmlSave(aid, a);
    this._nmlLockSend(aid);
    this._nmlLockSend(vid);
    return true;
  },

  _nmlLockLift(aid, a, vid) {
    const s = a && a._nml;
    if (!s || !(s.lock instanceof Map) || !s.lock.delete(vid)) return false;
    this._nmlSave(aid, a);
    this._nmlLockSend(aid);
    this._nmlLockSend(vid);
    return true;
  },

  /* `nml_lock` {out, in}: the locks one player is in, ms left each.
     `quietIfNone`: not sent when there is none (a join's: a message a join
     costs nothing for the many players never locked) */
  _nmlLockSend(id, quietIfNone) {
    if (!this._nmlLockOn() || typeof id !== 'string') return;
    const ws = this._wsBySessionId && this._wsBySessionId(id);
    if (!ws) return;
    const now = Date.now();
    const me = this.playerState[id];
    const out = [];
    const mine = me && this._nmlLockList(me._nml, now);
    if (mine) for (const [k, t] of mine) out.push([k, t - now]);
    const inn = [];
    for (const oid of Object.keys(this.playerState)) {
      if (oid === id) continue;
      const o = this.playerState[oid];
      const t = o && o._nml && o._nml.lock instanceof Map ? (o._nml.lock.get(id) || 0) : 0;
      if (t > now) inn.push([oid, t - now]);
      if (inn.length >= NML.LOCK_CAP) break;
    }
    if (quietIfNone && !out.length && !inn.length) return;
    try { this._send(ws, { type: 'nml_lock', payload: { out, in: inn } }); } catch (e) { /* the next change carries it */ }
  },

  /* At a join (join.js, after the record is read): this player's locks, if
     any; and each player online they are locked out from hears they are
     back (that player's `in`) */
  _nmlLockOnJoin(id) {
    if (!this._nmlLockOn()) return;
    this._nmlLockSend(id, true);
    const me = this.playerState[id];
    const mine = me && this._nmlLockList(me._nml, Date.now());
    if (mine) for (const [vid] of mine) if (own(this.playerState, vid)) this._nmlLockSend(vid);
  },

  /* `nml_lock_ask {target}`, from the locked player: the sword clash and "?"
     over their head, sent to the one they are locked out from ALONE, once a
     LOCK_ASK_MS a pair.  True when it went. */
  _handleNmlLockAsk(session, payload) {
    if (this._nmlOff() || !this._nmlLockOn()) return false;
    const aid = session && session.id;
    if (typeof aid !== 'string' || !own(this.playerState, aid)) return false;
    const a = this.playerState[aid];
    const vid = payload && typeof payload.target === 'string' ? payload.target : null;
    if (!a || a.dead || a.disconnected || !vid || vid === aid || vid.length > 64 || !own(this.playerState, vid)) return false;
    const now = Date.now();
    if (!this._nmlLockedFrom(a, vid, now)) return false;
    if (!(a._nmlLockAskAt instanceof Map)) a._nmlLockAskAt = new Map();
    if (now - (a._nmlLockAskAt.get(vid) || 0) < NML.LOCK_ASK_MS) return false;
    if (a._nmlLockAskAt.size >= NML.LOCK_CAP) a._nmlLockAskAt.clear();
    a._nmlLockAskAt.set(vid, now);
    const ws = this._wsBySessionId && this._wsBySessionId(vid);
    if (!ws) return false;
    try { this._send(ws, { type: 'nml_lock_ask', payload: { from: aid } }); } catch (e) { return false; }
    return true;
  },

  /* `nml_lock_allow {target}`, from the one who beat them: the lock on
     `target` lifts.  True when it did. */
  _handleNmlLockAllow(session, payload) {
    if (this._nmlOff() || !this._nmlLockOn()) return false;
    const vid = session && session.id;
    if (typeof vid !== 'string' || !own(this.playerState, vid)) return false;
    const v = this.playerState[vid];
    const aid = payload && typeof payload.target === 'string' ? payload.target : null;
    if (!v || !aid || aid === vid || aid.length > 64 || !own(this.playerState, aid)) return false;
    const now = Date.now();
    if (now - (v._nmlAllowAt || 0) < NML.CHOOSE_GAP_MS) return false;
    v._nmlAllowAt = now;
    const a = this.playerState[aid];
    if (!this._nmlLockedFrom(a, vid, now)) return false;
    return this._nmlLockLift(aid, a, vid);
  },

  /* ═══ v2.3.3316: A STATUS'S TICK KEEPS THE KILL ITS SETTER'S ═══
     A tick of a burn, a poison or the like, a thorn's recoil and a blow's
     collision (pvpextras.js _strikePlayer, `dot`) is part of the blow that
     set it: it starts no skull (_nmlOnHit is the blow's) -- but a kill by it
     is that player's.  Before, only a blow refreshed the kill's 5 s
     (KILL_BLOW_MS), so a poison's last tick a little after its blow killed
     with nothing taken, as if a monster had. */
  _nmlTouch(attackerId, targetId, now) {
    const t = this.playerState[targetId];
    if (!t || !attackerId) return;
    t._nmlLastHitBy = attackerId;
    t._nmlLastHitAt = typeof now === 'number' ? now : Date.now();
  },

  /* ═══ v2.3.3316: AND THE KILLER IS TOLD WHAT THEY TOOK ═══
     One line (`nml_take`) after the pile is down (index.js, the death's
     hooks): who, how many things lie where they fell -- the killer's for its
     owner window -- and the gold and spare gear already theirs (each piece
     also has its own "You received" line, inbox.js).  The pile is what the
     killer has to walk to, and nothing pointed at it. */
  _nmlTellKiller(res, victimId, pile) {
    if (!res || !res.to) return;
    const ws = this._wsBySessionId && this._wsBySessionId(res.to);
    if (!ws) return;
    const vs = this._sessionById ? this._sessionById(victimId) : null;
    let items = 0;
    for (const it of (pile && Array.isArray(pile.deathItems) ? pile.deathItems : [])) items += Math.max(0, Math.floor(Number(it && it.qty) || 0));
    const lost = res.lost || {};
    try {
      this._send(ws, { type: 'nml_take', payload: {
        from: (vs && vs.name) || 'a player',
        items, lootId: pile && pile.lootId ? pile.lootId : null,
        coins: Math.max(0, Math.floor(Number(lost.coins) || 0)),
        weapons: Math.max(0, Math.floor(Number(lost.weapons) || 0)),
        gear: Array.isArray(lost.gear) ? lost.gear.length : 0,
        worn: Array.isArray(lost.worn) ? lost.worn.length : 0,
      } });
    } catch (e) { /* the pile and the mail say it anyway */ }
  },
};
