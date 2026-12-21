/* ═══ v2.3.3513: THE WEAPON'S GEM, PUT IN BY THE WORKER ═══
 *
 * The owner, 2026-10-20, on docs/GEM-PLAN.md: "All of that sounds good" --
 * its Phase 1.  The Enchanter's weapon slot was this browser's alone: it took
 * a gem off its own count and wrote its own copy of the weapon, and the
 * worker -- which owns the gem count (v2.3.1198) and sends its own weapons --
 * put both back: the gem was never spent, the weapon came back plain, the
 * Element Burst was refused and the flame amulet never counted.
 *
 * Against a worker that advertises caps.weapongem the gem is ASKED for
 * (server/src/weapongem.js):
 *
 *   weapon_gem { slot, gem }   slot 'weapon' | 'rangedWeapon' | 'staffWeapon'
 *   weapon_gem { slot, shard, gid }   v2.3.7431, caps.weaponshard
 *
 * and nothing changes here until the worker answers.  The player_state that
 * follows `weapon_gem_result` carries the weapon (wsClient takes weapons
 * wholesale from it), the gem count and the Enchanting XP; the answer itself
 * says what was paid, so a level is celebrated and a refusal is put in words.
 * Taking a gem out is the Blacksmith's own ask (amulet_forge_request
 * op 'extract', caps.gemExtract), offered on the Enchanter's weapon too.
 *
 * Against an older worker, or with the kill switch on, the Enchanter keeps
 * its old local slot (EnchantPanel.jsx). */
import { ELEMENTS } from '@/data/index.js';
import { gemElementName } from '@/data/gems.js';
import { ZONE_SHARDS } from '@/data/shards.js';
import { SAY } from '@/data/say/enchant.js';
import { say } from '@/game/say.js';
import { pushDmgPopup } from '@/game/combatHelpers.js';
import { cue } from '@/game/eventSounds.js';
import { celebrateLifeSkillLevel } from '@/game/levelCelebration.js';
import { act } from '@/game/actions.js';   /* v2.3.5187: the page's requests leave through the action door (card K PR 7) */

/* how long an unanswered ask holds the gem buttons */
export const WEAPON_GEM_WAIT_MS = 4000;

let _last = null;
let _pending = null;
const _listeners = new Set();
const emit = () => { for (const fn of _listeners) { try { fn(); } catch (e) { /* one dead listener must not starve the rest */ } } };

/** The last answer {ok, reason?, slot, gem, shard?, gid?, at}, and the ask in flight
 *  ({slot, gem, at}, {slot, shard, gid, at} or a take-out: {slot, out: true, at}). */
export const weaponGemBus = {
  get() { return _last; },
  pending() { return _pending && Date.now() - _pending.at < WEAPON_GEM_WAIT_MS ? _pending : null; },
  subscribe(fn) { _listeners.add(fn); return () => _listeners.delete(fn); },
};

/** Does the worker put weapon gems in?  (else the Enchanter's old local slot) */
export function weaponGemOnServer(S) {
  return !!(S && S._serverCaps && S._serverCaps.weapongem && S.channel);
}

/** One shard for the equipped weapon in the chosen slot, only on a
 *  supporting worker. Never spend a shard or set a weapon locally. */
export function canUseWeaponShard(S) {
  return weaponGemOnServer(S) && !!S._serverCaps.weaponshard;
}

export function canUseShardLesson(S) {
  return canUseWeaponShard(S) && !!S._serverCaps.shardlesson && S.rpg?.lifeSkills?.shardLesson === 'ready';
}

// Only the transition on the worker's player_state is announced.
export function noteShardLesson(S, next) {
  if (next === 'ready' && S.rpg?.lifeSkills?.shardLesson === 'waiting' && S._serverCaps?.shardlesson) {
    popup(S, say(SAY, 'enchant.lessonReady'));
  }
}

/* v2.3.7433: a weapon waiting for its server ID cannot be chosen by
   slot alone. A delayed reply for a different weapon can share the slot. */
export function weaponShardReady(w) {
  return !!w && typeof w.gid === 'string' && !!w.gid && !w.element1 && !w.element2;
}

/** Is the monsters' hold rule on?  (the Enchanter's words for frost and venom) */
export function monsterHoldOn(S) {
  return !!(S && S._serverCaps && S._serverCaps.monsterhold);
}

const REASON = Object.freeze({
  off: 'Weapon gems are closed for now',
  down: 'Not while you are down',
  bad_slot: 'Could not set the gem',
  bad_gem: 'That gem does not fit a weapon',
  bad_shard: say(SAY, 'enchant.badShard'),
  no_shard: say(SAY, 'enchant.noShard'),
  changed: say(SAY, 'enchant.weaponChanged'),
  locked: 'Your gear is locked for now',
  no_weapon: 'No weapon in that slot',
  full: 'Take the gem out first',
  level: 'A second gem needs Enchanting 20',
  same: 'The second gem must be another element',
  volatile: 'That pair needs Fusion-ready gear',
  no_gem: 'No polished gem of that kind left',
  bad: 'Could not set the gem',
});
export function weaponGemReasonText(reason) {
  return Object.prototype.hasOwnProperty.call(REASON, reason) ? REASON[reason] : REASON.bad;
}

/** Ask the worker to put `gem` into the weapon in `slot`.  The payload sent,
 *  or null (no weapon, an ask already waiting, or a worker that does not). */
export function askWeaponGem(S, slot, gem) {
  if (!weaponGemOnServer(S) || !S.rpg || !S.rpg[slot] || weaponGemBus.pending()) return null;
  const payload = { slot, gem };
  try { act('weapon_gem', payload); } catch (e) { return null; }   /* v2.3.5187: through the action door (actions.js) */
  _pending = { at: Date.now(), slot, gem };
  emit();
  return payload;
}

export function applyWeaponShard(S, slot, shard) {
  if (!canUseWeaponShard(S) || weaponGemBus.pending()) return false;
  if (slot !== 'weapon' && slot !== 'rangedWeapon' && slot !== 'staffWeapon') return false;
  const lesson = shard === 'lesson';
  if (lesson ? !canUseShardLesson(S) : typeof shard !== 'string' || !Object.prototype.hasOwnProperty.call(ZONE_SHARDS, shard)) return false;
  const R = S.rpg;
  const w = R && R[slot];
  if (!weaponShardReady(w) || (!lesson && !(R.inventory?.[ZONE_SHARDS[shard].key] > 0))) return false;
  // Send the inventory source and weapon identity. Only the worker names the element.
  try {
    if (act('weapon_gem', { slot, shard, gid: w.gid }) === false) return false;
  } catch { return false; }
  _pending = { at: Date.now(), slot, shard, gid: w.gid };
  emit();
  return true;
}

/** Take the gem(s) out of the weapon in `slot`: the Blacksmith's own ask
 *  (server/src/amulet.js op 'extract', caps.gemExtract) -- it has no answer of
 *  its own, so the ask is let go when the weapon comes back bare (the
 *  player_state, `noteWeaponsArrived`) or after the wait. */
export function askWeaponGemOut(S, slot) {
  if (!S || !S._serverCaps || !S._serverCaps.gemExtract || !S.channel || !S.rpg || !S.rpg[slot] || weaponGemBus.pending()) return null;
  const payload = { op: 'extract', target: slot };
  try { act('amulet_forge_request', payload); } catch (e) { return null; }   /* v2.3.5187: through the action door (actions.js) */
  _pending = { at: Date.now(), slot, out: true };
  emit();
  return payload;
}

/** The player_state brought weapons: a take-out waiting on a weapon that is
 *  bare now is done. */
export function noteWeaponsArrived(S) {
  if (!_pending || !_pending.out || !S || !S.rpg) return;
  const w = S.rpg[_pending.slot];
  if (w && (w.element1 || w.element2)) return;
  const slot = _pending.slot;
  _pending = null;
  _last = { ok: true, out: true, slot, at: Date.now() };
  try { cue('gemSet'); } catch (e) { /* sound only */ }
  emit();
}

function popup(S, text, color) {
  try { const P = S && S.player; if (P) pushDmgPopup(S, P.x, P.y - 30, text, color || '#D8AA58'); } catch (e) { /* popup only */ }
}

/** weapon_gem_result */
export function applyWeaponGemResult(S, payload) {
  if (!payload || typeof payload !== 'object') return;
  // An older answer can arrive after the wait expired and a new choice was sent.
  if (_pending && !_pending.out && _pending.slot === payload.slot
      && (_pending.shard ? _pending.shard === payload.shard && _pending.gid === payload.gid : !payload.shard)) _pending = null;
  const R = S && S.rpg;
  if (payload.ok) {
    const el = ELEMENTS[payload.gem];
    popup(S, payload.shard ? say(SAY, 'enchant.shardApplied', { element: gemElementName(payload.gem) })
      : (typeof payload.gem === 'string' ? payload.gem : 'Gem') + ' set!', el && el.color);
    if (R) {
      /* the quests that ask for a gem set read these (the browser's own
         flags, rule 18: the worker never writes them mid-session) */
      if (!R._questFlags) R._questFlags = {};
      R._questFlags.enchantedWeapon = true;
      if (!payload.shard) R._questFlags.slottedGem = true;
    }
    if (payload.leveled && typeof payload.newLevel === 'number') {
      try { celebrateLifeSkillLevel(S, 'enchanting', payload.newLevel, typeof payload.fromLevel === 'number' ? payload.fromLevel : payload.newLevel - 1); } catch (e) { /* the bar still shows it */ }
    }
    try { cue('gemSet'); } catch (e) { /* sound only */ }
  } else {
    popup(S, weaponGemReasonText(payload.reason), '#E58C7A');
  }
  _last = { ok: !!payload.ok, reason: payload.reason || null, slot: payload.slot || null, gem: payload.gem || null,
    shard: payload.shard || null, gid: payload.gid || null, xp: payload.xp || 0, at: Date.now() };
  try { if (typeof window !== 'undefined' && window.__btProbe) (window.__btWeaponGemLog || (window.__btWeaponGemLog = [])).push(_last); } catch (e) { /* probe only */ }
  emit();
}
