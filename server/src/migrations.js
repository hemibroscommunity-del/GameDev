/* ═══ v2.3.1152: RPG SAVE-FORMAT MIGRATION REGISTRY (spec:
 * docs/specs/migrations.md) ═══
 *
 * The rpg blob's shape has already changed several times (lifeSkills
 * corruption heal v2.3.769, leather-armor removal v2.3.249, the T1/T2
 * stat redesign, weapon-skill persistence v2.3.1021), and each change
 * shipped as its own ad-hoc heal-on-load branch scattered through
 * index.js.  Ad-hoc heals have two failure modes this registry closes:
 *   - they run on EVERY load forever (no way to know a blob is clean),
 *   - nothing records which fixes a blob has been through, so a
 *     restored snapshot (admin rail) or an escrow-path re-put can
 *     resurrect a shape every live path stopped defending against.
 *
 * Design:
 *   - `_v` on the blob = the highest migration version that has
 *     COMPLETED for it.  Absent/0 = legacy blob, run everything.
 *   - `runRpgMigrations(blob)` runs pending migrations IN ORDER,
 *     stamping `_v` after each success.  FAIL-OPEN on throw: stop,
 *     do NOT stamp past the failure, return what succeeded — the blob
 *     stays playable with the old shape and the failed migration
 *     retries on the next load (after the bug is fixed).  Never throw
 *     out of here; a save that can't migrate must still load.
 *   - v2.3.7200 (card ARW part 3): a migration may WAIT -- return
 *     MIGRATION_WAIT when the room's switches (`ctx`, the second
 *     argument: `{ arrows }`) say its change is off.  The run stops
 *     there unstamped, as a failure does but quietly (`waited`), so it
 *     runs on the first load after the switch is back on.
 *   - Migrations MUST be: small, idempotent (safe to re-run on a
 *     half-migrated blob — a crash can land between the put and the
 *     stamp), and partial-tolerant (any field may be missing; blobs
 *     from every historical version flow through).
 *   - RULE-1 EXCEPTION (ARCHITECTURE-HANDOFF): `_saveRpg` writes a
 *     fixed field list and drops everything else; `_v` is the ONE
 *     blessed extra field — _saveRpg stamps `_v: RPG_SCHEMA_VERSION`
 *     (the constant, never ps._v) because a blob written by current
 *     code IS current-shape by construction.
 *     v2.3.3303: except when a migration FAILED on that player's load
 *     -- then it is not, and the join's own save stamped it done, so
 *     the "retries next load" below never happened.  _loadRpg now notes
 *     the version the load reached and _saveRpg stamps that until a load
 *     gets further (persistence.js _rpgSaveVFor); a blob above
 *     RPG_SCHEMA_VERSION (a newer worker's, on a rollback) is refused at
 *     the join.  docs/specs/migrations.md.
 *
 * Adding migration N+1 (the recipe, also in the spec):
 *   1. bump RPG_SCHEMA_VERSION to N+1;
 *   2. append { v: N+1, name, run } here — never reorder or renumber
 *      shipped entries;
 *   3. delete the live-path defense the migration replaces ONLY if no
 *      unmigrated writer remains (client bootstrap payloads are always
 *      unmigrated writers — their ingest defenses stay);
 *   4. add a case to test/migrations.test.mjs with a real legacy blob.
 */

import { t2ReplayFlat } from './data.js';
import { ECON_V } from './gold.js';   /* v2.3.5085: `_econ`'s shape number, one place */
import { sitCleanInto } from './sitting.js';   /* v2.3.6481: the sitting's card, inside `_econ` (card WHO PR 2) */
import { prog3FromLegacy, prog3SplitAtk, prog3GrantRetroPoints, prog3MoveElemToAtk,
  prog3FoldLuck, prog3GrantSharedPoints /* v2.3.2592 */, prog3Redeal /* v2.3.3538 */, prog3SixRedeal /* v2.3.6981 */ } from './prog3.js';
import { normalizeGearStashes } from './gearstash.js';
import { convertRecordSwords } from './swordconvert.js';   /* v2.3.3895: v19, swords become greatswords */
import { convertRecordGreatswords } from './gscopper.js';   /* v2.3.3980: v20, old wooden greatswords become copper */
import { bagGive, bagCount } from './bag.js';   /* v2.3.7200: v24, the arrows' welcome through the bag door */
import { ARROWS } from './arrows.js';   /* v2.3.7200: v24, the key and the welcome's count, one table */
import { weaponIdsAll } from './stash.js';   /* v2.3.5282: v22, every weapon its own id */

/* v2.3.2523: 16, appended above the attributes restructure's v15
 * (v2.3.2512), which merged while this slice was in flight.  Migration
 * numbers are APPENDED and never renumbered (the recipe above), so a
 * blob stamped 15 runs v16 next and one stamped 16 has run both. */
/* v2.3.2592: 17 — the four-column points redesign (luck fold + shared pool). */
/* v2.3.3538: 18 — one level (the highest skill): every character's points
   dealt again once (prog3Redeal). */
/* v2.3.7200 (card ARW part 3): a migration's "not now" (the header) */
export const MIGRATION_WAIT = Object.freeze({ wait: true });
export const RPG_SCHEMA_VERSION = 24;   /* v2.3.3895: 18 -> 19, swords-become-greatswords; v2.3.3980: 19 -> 20, wooden-greatswords-become-copper; v2.3.5083: 20 -> 21, econ-field; v2.3.5282: 21 -> 22, weapon-gid; v2.3.6981: 22 -> 23, six-points-redeal; v2.3.7200: 23 -> 24, arrows-welcome */

/* ═══ v2.3.5083: `_econ`, THE SECOND EXCEPTION TO RULE 1 ═══
 * (grand plan step 4.4, card E PR 4; docs/SHAPES.md part 7, "Open", ruled;
 * ARCHITECTURE-HANDOFF rule 1.)  The character's running MINTED and BURNED,
 * by kind of value: what the world's sum (step 4.4) and the day's book's
 * `econ` part read.  The plan's rule 5 -- what the sums read is written with
 * what it counts, in the same put -- and the owner's "server costs must not
 * go up" together leave one place for it: a field on the `rpg:` record, the
 * one record written with a player's gold and bag, so no new row.  The
 * second named exception to rule 1, beside `_v`; the third is refused by
 * migrations.test §econ.  Card Q puts the open sitting's card inside it,
 * under a key of its own (step 10.2): never a third field.
 *
 *   _econ: { v: 2,   (v2.3.6481: 1 -> 2, + `s` and `sh`, the sitting's card: sitting.js)
 *            g: { m, b },              gold minted, burned (whole coins)
 *            i: { <bag key>: { m, b } } each bag key's, by itself }
 *
 * A `set` road books its difference signed (SHAPES part 3, edge 1), so a
 * count may be below 0.  `move` and `escrow` roads change no world total and
 * are not kept here.  Written ONLY by the two doors (gold.js, bag.js: card
 * E PR 5) and `_saveRpg`'s fixed list; read back through econClean, which
 * keeps what it knows and bounds the rest (ECON.KEYS_MAX keys, finite
 * numbers, never an Object.prototype name). */
export const ECON = Object.freeze({
  /* v2.3.5085 (the gatekeeper's sitting 8): ONE number, gold.js's ECON_V --
     the shape the doors write into and the shape this reads back are the
     same by construction (a bump here alone made the doors stop counting
     for everyone, silently).  gold.js is the place: this file reaches
     gold.js through its imports, so the number cannot live here */
  V: ECON_V,
  KEYS_MAX: 512,       /* bag keys a character's record carries (the game has a few hundred) */
  KEY_MAX: 64,
  NUM_MAX: 1e15,
});
const ECON_BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const econNum = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-ECON.NUM_MAX, Math.min(ECON.NUM_MAX, n)) : 0; };
const econPair = (o) => ({ m: econNum(o && o.m), b: econNum(o && o.b) });
/** A blank `_econ`. */
export function econBlank() {
  return { v: ECON.V, g: { m: 0, b: 0 }, i: Object.create(null) };
}
/** A stored or live `_econ` made safe: known keys only, numbers finite and
 *  bounded, at most KEYS_MAX bag keys.  A NEWER `v` is kept whole (a rolled
 *  back worker never rewrites what a newer one wrote; the join refuses that
 *  record anyway, through `_v`). */
export function econClean(raw) {
  if (raw && typeof raw === 'object' && typeof raw.v === 'number' && raw.v > ECON.V) return raw;
  const out = econBlank();
  if (!raw || typeof raw !== 'object') return out;
  out.g = econPair(raw.g);
  const i = raw.i && typeof raw.i === 'object' ? raw.i : null;
  if (i) {
    let n = 0;
    for (const k of Object.keys(i)) {
      if (n >= ECON.KEYS_MAX) break;
      if (typeof k !== 'string' || !k || k.length > ECON.KEY_MAX || ECON_BAD_KEYS.has(k)) continue;
      const p = econPair(i[k]);
      if (!p.m && !p.b) continue;
      out.i[k] = p;
      n++;
    }
  }
  /* v2.3.6481 (card WHO PR 2; SHAPES part 7, "Open": the card goes INSIDE
     `_econ`, under keys of its own -- the orchestrator's yes for this file):
     the open sitting's card `s` and the closed ones `sh`, made safe by their
     one writer (sitting.js).  ECON_V 1 -> 2: a v1 record has neither and
     reads as before; a worker rolled back to v1 keeps a v2 `_econ` whole
     (the line at the top) and counts nothing into it. */
  return sitCleanInto(out, raw);
}

/* Pure version of the v2.3.769 heal (was GameRoom._healLifeSkills):
 * records bootstrapped from pre-fix clients carry lifeSkills with
 * ARRAYS object-spread into plain objects (pets: {0:..}) and null
 * into {} (activePet).  Exported separately because the client-join
 * bootstrap ingest must ALSO run it on fresh payloads — a pre-fix
 * client can re-corrupt a brand-new blob after the one-time migration
 * already ran (the boundary heal; see index.js bootstrap branch). */
export function healLifeSkills(blob) {
  const ls = blob && blob.lifeSkills;
  if (!ls || typeof ls !== 'object') return false;
  let changed = false;
  if (ls.pets && !Array.isArray(ls.pets) && typeof ls.pets === 'object') {
    ls.pets = Object.values(ls.pets);
    changed = true;
  }
  if (ls.activePet && typeof ls.activePet === 'object' && Object.keys(ls.activePet).length === 0) {
    ls.activePet = null;
    changed = true;
  }
  return changed;
}

/* ═══ v2.3.3041: A LIFE SKILL IS NEVER LEVEL 0 ═══
 * Owner: "The level up notification shows the wrong skill level (shows level
 * 1 was you level up from 1 to 2)."  A new client's skills started at level
 * 0, which _addLifeSkillXp (gathering.js) has always READ as 1 (`level || 1`)
 * and so levelled straight to 2 -- while the client, charging the level-0
 * price, predicted 1 and announced it.  The client now does the worker's
 * arithmetic and starts at 1; this heals the stored 0s at the join boundary,
 * both for a record on file and a first join's payload, so the echo says 1
 * and the first level-up is 1 -> 2 everywhere.  Pure, mutates in place, true
 * when anything changed; XP is never touched (a level-0 skill's XP is already
 * counted toward level 1 -> 2 by the `|| 1`). */
export const LIFE_SKILL_KEYS = ['woodcutting', 'fishing', 'mining', 'cooking', 'blacksmithing', 'woodworking', 'gemCutting', 'enchanting', 'farming', 'trapping'];
/* v2.3.3138: a brand-new character's life skills, exactly the client's
 * createDefaultLifeSkills (gameSystems.js; mirror-audit pins the two) --
 * every skill at level 1, the empty pouches, no pet.  The first join used
 * to take them from the join payload, wholesale and uncapped (join.js). */
export function freshLifeSkills() {
  const ls = {};
  for (const k of LIFE_SKILL_KEYS) ls[k] = { level: 1, xp: 0 };
  ls.resources = {};
  ls.gems = {};
  ls.farmPlots = {};
  ls.dungeonClears = {};
  ls.gathering = null;
  ls.pets = [];
  ls.activePet = null;
  return ls;
}
export function healLifeSkillLevels(blob) {
  const ls = blob && blob.lifeSkills;
  if (!ls || typeof ls !== 'object') return false;
  let changed = false;
  for (const k of LIFE_SKILL_KEYS) {
    const sk = Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null;
    /* v2.3.3127: a skill that is not an object at all -- `farming: 1`, a
       string, true, a list -- is a fresh one.  A first join stores the
       client's skills as sent, and `_addLifeSkillXp` (gathering.js) THREW
       writing XP onto a number, after the farm's harvest had paid (farm.js:
       one bed paid on every message).  Healed here, at the join boundary, a
       record already on file heals on its next join. */
    if (sk !== null && sk !== undefined && (typeof sk !== 'object' || Array.isArray(sk))) { ls[k] = { level: 1, xp: 0 }; changed = true; }
    else if (sk && !(Number(sk.level) >= 1)) { sk.level = 1; changed = true; }
  }
  return changed;
}

/* v2.3.1158: the canonical pool formula, extracted from migration v7 so
 * the live stats_update path can apply it too.  One source of truth for
 * "unspent = max(0, min(200, 2 × level-or-stat) − Σ spec)":
 *   - migration v7 runs it once per stored blob at upgrade time;
 *   - _handleStatsUpdate (index.js) re-runs it whenever a spec/skill
 *     field arrives, so a mid-session truncation (grid budget clamp or
 *     the 1000-point combat ceiling) credits the clipped points back to
 *     the pools IMMEDIATELY instead of waiting for the next reconnect —
 *     the "pools display stale after a clamped spend" playtest bug.
 * Mutates blob's pool fields in place; returns true when any changed. */
export function computeCanonicalPools(blob) {
  if (!blob || typeof blob !== 'object') return false;
  let changed = false;
  const sum = (spec, keys) => keys.reduce((a, k) => a + ((spec && typeof spec[k] === 'number') ? Math.max(0, Math.min(100, Math.floor(spec[k]))) : 0), 0);
  const pool = (level, spent) => Math.max(0, Math.min(200, 2 * Math.max(0, Math.floor(level || 0))) - spent);
  const WCH = {
    sword: ['edge', 'precision', 'executioner', 'tempo', 'cleave'],
    bow:   ['drawPower', 'marksmanship', 'headshot', 'piercing', 'longshot'],
    staff: ['spellPower', 'overload', 'detonation', 'attunement', 'focus'],
  };
  for (const cat of Object.keys(WCH)) {
    const level = blob.weaponSkills && blob.weaponSkills[cat] && blob.weaponSkills[cat].level;
    const next = pool(level, sum(blob.weaponSpecs && blob.weaponSpecs[cat], WCH[cat]));
    if (!blob.weaponUnspent || typeof blob.weaponUnspent !== 'object') blob.weaponUnspent = {};
    if (blob.weaponUnspent[cat] !== next) { blob.weaponUnspent[cat] = next; changed = true; }
  }
  const defNext = pool(blob.defenseSkill && blob.defenseSkill.level,
    sum(blob.defenseSpec, ['bulwark', 'ironskin', 'thorns', 'secondwind', 'poise']));
  if (blob.defenseUnspent !== defNext) { blob.defenseUnspent = defNext; changed = true; }
  /* v2.3.1342: 'laststand' was missing from this list since the channel
     shipped (v2.3.1160) — Last Stand spends were never counted as
     "spent", so this recompute refunded them into hpUnspent every pass:
     free points and a client/server pool desync.  Found during the
     level-is-build design audit. */
  const hpNext = pool(blob.vitality, sum(blob.hpSpec, ['vigor', 'recovery', 'lifeblood', 'resilience', 'laststand']));
  if (blob.hpUnspent !== hpNext) { blob.hpUnspent = hpNext; changed = true; }
  const enNext = pool(blob.endurance, sum(blob.enduranceSpec, ['stamina', 'conditioning', 'swiftness', 'evasion', 'reflexes']));
  if (blob.enduranceUnspent !== enNext) { blob.enduranceUnspent = enNext; changed = true; }
  return changed;
}

/* v2.3.1342: total T2 points PLACED across all six grids — the new
 * combat level (owner directive 2026-07-16: "each tier 2 point should
 * raise your combat level", cap 1000 = COMBAT_BUILD_CEILING).  Pure and
 * blob-shaped so migration v8, _recomputeMaxes (grids.js), and tests
 * share ONE summation; per-channel [0,100] clamp matches the
 * sanitizers.  Read-only — never reuse _clampBuildTotal (it mutates). */
const BUILD_KEYS = {
  weapon: {
    sword: ['edge', 'precision', 'executioner', 'tempo', 'cleave'],
    bow:   ['drawPower', 'marksmanship', 'headshot', 'piercing', 'longshot'],
    staff: ['spellPower', 'overload', 'detonation', 'attunement', 'focus'],
  },
  defense:   ['bulwark', 'ironskin', 'thorns', 'secondwind', 'poise'],
  hp:        ['vigor', 'recovery', 'lifeblood', 'resilience', 'laststand'],
  endurance: ['stamina', 'conditioning', 'swiftness', 'evasion', 'reflexes'],
};
export function computeBuildTotal(blob) {
  if (!blob || typeof blob !== 'object') return 0;
  const sum = (spec, keys) => keys.reduce((a, k) => a + ((spec && typeof spec[k] === 'number') ? Math.max(0, Math.min(100, Math.floor(spec[k]))) : 0), 0);
  let total = 0;
  for (const cat of Object.keys(BUILD_KEYS.weapon)) {
    total += sum(blob.weaponSpecs && blob.weaponSpecs[cat], BUILD_KEYS.weapon[cat]);
  }
  total += sum(blob.defenseSpec, BUILD_KEYS.defense);
  total += sum(blob.hpSpec, BUILD_KEYS.hp);
  total += sum(blob.enduranceSpec, BUILD_KEYS.endurance);
  return total;
}

export const MIGRATIONS = [
  {
    v: 1,
    name: 'heal-lifeskills',
    run: healLifeSkills,
  },
  {
    v: 2,
    name: 'strip-leather-armor',
    // v2.3.249 removed Leather Armor from the game; saves that predate
    // the removal still carry it.  Was an every-load strip in the join
    // handler (now deleted); the join-payload bootstrap keeps its own
    // strip because client payloads are unmigrated by definition.
    run(blob) {
      if (blob && blob.armor && blob.armor.name === 'Leather Armor') {
        blob.armor = null;
        return true;
      }
      return false;
    },
  },
  {
    v: 3,
    name: 'refund-damage-channels',
    // v2.3.1153: the damage channels (edge/drawPower/spellPower) were
    // repriced from flat +1/pt pre-tierMult (~+725% DPS at 99 pts
    // mid-band, the BALANCE-PLAN §4 outlier) to ×(1 + pts×0.005) —
    // roughly an 85% value cut for invested builds.  Owner decision
    // (2026-07-03): refund, don't silently reprice — points move back
    // to weaponUnspent and players re-choose at the honest price.
    // NOT a shape repair: a pre-fix client's join payload re-seeding
    // channel points is a valid new-price spend, so the bootstrap
    // ingest keeps no boundary heal for this (the refund is a
    // courtesy, not a corruption fix).  Idempotent: second run finds
    // the channel at 0 and does nothing.
    run(blob) {
      const K = { sword: 'edge', bow: 'drawPower', staff: 'spellPower' };
      if (!blob || !blob.weaponSpecs || typeof blob.weaponSpecs !== 'object') return false;
      let changed = false;
      for (const [cat, key] of Object.entries(K)) {
        const spec = blob.weaponSpecs[cat];
        if (!spec || typeof spec[key] !== 'number' || spec[key] === 0) continue;
        // Same [0,99] clamp as _sanitizeWeaponSpecs so a corrupt blob
        // can't refund more than a legit spend (unspent pool cap 999
        // mirrors _sanitizeWeaponUnspent).
        const pts = Math.max(0, Math.min(99, Math.floor(spec[key])));
        if (pts > 0) {
          if (!blob.weaponUnspent || typeof blob.weaponUnspent !== 'object') blob.weaponUnspent = {};
          blob.weaponUnspent[cat] = Math.min(999, (blob.weaponUnspent[cat] || 0) + pts);
        }
        spec[key] = 0;
        changed = true;
      }
      return changed;
    },
  },
  {
    v: 4,
    name: 'backfill-grid-points',
    // v2.3.1154: the HP/Endurance channel grids ship AFTER vitality/
    // endurance have been leveling for months, so existing characters
    // get their grid points retroactively: 1 point per stat level
    // (WEAPON_PTS_PER_LEVEL parity), minus any points a half-migrated
    // blob already shows as spent.  Only fills ABSENT pools (typeof
    // check) so it is idempotent and never resets a live pool to the
    // formula value.  The join bootstrap runs the same computation on
    // fresh client payloads (the boundary heal).
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      const clampPt = (v) => Math.max(0, Math.min(50, Math.floor(v || 0)));
      const sum = (o, keys) => keys.reduce((a, k) => a + ((o && typeof o[k] === 'number') ? clampPt(o[k]) : 0), 0);
      const HPK = ['vigor', 'recovery', 'lifeblood', 'resilience'];
      const ENK = ['stamina', 'conditioning', 'swiftness', 'evasion', 'reflexes'];
      let changed = false;
      if (typeof blob.hpUnspent !== 'number') {
        blob.hpUnspent = Math.max(0, Math.floor(blob.vitality || 0) - sum(blob.hpSpec, HPK));
        changed = true;
      }
      if (typeof blob.enduranceUnspent !== 'number') {
        blob.enduranceUnspent = Math.max(0, Math.floor(blob.endurance || 0) - sum(blob.enduranceSpec, ENK));
        changed = true;
      }
      return changed;
    },
  },
  {
    v: 5,
    name: 'strip-retired-t2',
    // v2.3.1155: the T2-stat cleanup, shipped AS the coordinated change
    // migrations.md §"Why v3 was not shipped" demanded — this entry
    // lands in the SAME version as the deletion of every unmigrated
    // writer: the join RAW_STATS fallback (T1-only now), the
    // stats_update T2 clamp (ignores the keys), the _saveRpg field
    // list, and the last live formula reads (restoration -> the HP/
    // Endurance grids' Recovery/Conditioning; influence's vendor
    // discount retired outright, owner decision 2026-07-03).  All five
    // have been pinned 0 for every live player since v2.3.910, so this
    // deletes plumbing, not balance.  A partial ship of this list
    // re-injects client-controlled values on reconnect — never split.
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      let changed = false;
      for (const k of ['ferocity', 'elementalMastery', 'fortification', 'restoration', 'influence']) {
        if (k in blob) { delete blob[k]; changed = true; }
      }
      return changed;
    },
  },
  {
    v: 6,
    name: 'uniform-t2-caps',
    // v2.3.1156: every T2 channel now caps at 100 (owner design
    // 2026-07-04 — one allocation max, every cap-value landing at
    // exactly 100 points).  Two rebalances land with it:
    //   - the formerly-50-cap grids (defense/HP/endurance) halved their
    //     per-point coefficients, so stored points are DOUBLED here —
    //     exactly power-neutral for every player;
    //   - the materially-repriced weapon channels (crit trio 0.5->0.3%/pt,
    //     tempo, cleave, piercing breakpoints) are REFUNDED to
    //     weaponUnspent, the v3 refund-damage-channels pattern.
    // RE-RUN SAFETY: the doubling is not re-run idempotent in isolation,
    // but re-runs are unreachable under the registry's machinery — the
    // mutation and the _v stamp land in ONE atomic storage put
    // (runRpgMigrations stamps in-memory; _loadRpg re-puts once), and
    // post-migration _saveRpg snapshots carry _v >= 6, so even the
    // admin-restore path can only replay this on a genuinely pre-v6
    // blob.  The client twin (migrateUniformT2 in gameSystems.js) gates
    // on the rpg._t2uniform flag for its localStorage copy.
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      let changed = false;
      const CAP = 100;
      const dbl = (spec, keys) => {
        if (!spec || typeof spec !== 'object') return;
        for (const k of keys) {
          if (typeof spec[k] === 'number' && spec[k] > 0) {
            spec[k] = Math.min(CAP, Math.floor(spec[k]) * 2);
            changed = true;
          }
        }
      };
      dbl(blob.defenseSpec, ['bulwark', 'ironskin', 'thorns', 'secondwind', 'poise']);
      dbl(blob.hpSpec, ['vigor', 'recovery', 'lifeblood', 'resilience']);
      dbl(blob.enduranceSpec, ['stamina', 'conditioning', 'swiftness', 'evasion', 'reflexes']);
      const REFUND = { sword: ['precision', 'tempo', 'cleave'], bow: ['marksmanship', 'piercing'], staff: ['overload'] };
      for (const [cat, keys] of Object.entries(REFUND)) {
        const spec = blob.weaponSpecs && blob.weaponSpecs[cat];
        if (!spec) continue;
        for (const k of keys) {
          if (typeof spec[k] !== 'number' || spec[k] === 0) continue;
          const pts = Math.max(0, Math.min(CAP, Math.floor(spec[k])));
          if (pts > 0) {
            if (!blob.weaponUnspent || typeof blob.weaponUnspent !== 'object') blob.weaponUnspent = {};
            blob.weaponUnspent[cat] = Math.min(999, (blob.weaponUnspent[cat] || 0) + pts);
          }
          spec[k] = 0;
          changed = true;
        }
      }
      return changed;
    },
  },
  {
    v: 7,
    name: 'uniform-t2-pools',
    // v2.3.1157: the 1000-point economy doubles the earn rate to 2
    // points per skill level (200 lifetime per skill), so every pool is
    // RECOMPUTED to the canonical earned-minus-spent at the new rate:
    //   unspent = max(0, min(200, 2 × level-or-stat) − Σ spec)
    // This runs AFTER v6 (doubled grid points, refunded weapon
    // channels), so "spent" is already on the new scale.  Idempotent by
    // construction — the recompute converges on re-run.  Existing
    // characters only ever GAIN here: the old rate was 1/level, so the
    // recomputed pool is at least as large as anything they could have
    // held.  (Spending stays bounded by the per-grid budget and the
    // 1000-point combat ceiling, both enforced live in index.js.)
    // v2.3.1158: formula extracted to computeCanonicalPools (above) so
    // the live stats_update path shares it; this entry just delegates.
    run: computeCanonicalPools,
  },
  {
    v: 8,
    name: 'level-is-build',
    // v2.3.1342: combat level = total T2 points PLACED, cap 1000 (owner
    // directive 2026-07-16 — every point spent is +1 level, so every
    // level-up is a real power gain; max level 1000).  Replaces the
    // v2.3.910 stat-sum derivation (sum of six skill levels, cap 500).
    // Recomputed here once per stored blob so saves converge on load
    // without waiting for a stats_update; _recomputeMaxes re-derives
    // the same formula live.  Levels can DROP for characters with
    // skill levels but unspent points — accepted (no live players;
    // celebration loops only fire on increases).  Idempotent: the
    // recompute converges.  Runs AFTER the v8-adjacent laststand pool
    // fix in computeCanonicalPools so "placed" counts every channel.
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      // 1 + placed (capped 1000) — mirrors _recomputeMaxes: fresh
      // characters are level 1 and the first point is +1 like every
      // other (level = points alone made point #1 a 1 -> 1 dud).
      const next = Math.min(1000, 1 + computeBuildTotal(blob));
      if (blob.level !== next) { blob.level = next; return true; }
      return false;
    },
  },
  {
    v: 9,
    name: 'bench-locked-t2',
    // v2.3.1451: BENCH-LOCKED T2 PRICING (owner directive 2026-07-24 —
    // "make the strength of that skill relative to current level
    // monsters... with decaying power carried to the next level up").
    // The 10 flat channels stop reading t2Accel(pts, unit) and read a
    // server-owned per-channel accumulator (blob.t2Flat) instead; a
    // point banks its value AT SPEND TIME, sized to the benchmark
    // monster of the buyer's level (t2PointValue, data.js).  Existing
    // characters never chose under that rule, so their spent points
    // are REPLAYED at benchmark: t2ReplayFlat assumes each channel's
    // points were bought uniformly interleaved across the character's
    // whole purchase history (owner-approved migration choice —
    // nobody loses points, no player action needed).  Absent-only
    // fill (the v4 idempotency pattern): a blob that already carries
    // t2Flat was priced live and must NEVER be re-replayed — the
    // replay is an estimate, the live accumulator is the truth.
    // The join bootstrap runs the same computation on fresh client
    // payloads (the boundary heal — payloads never carry a trusted
    // t2Flat; see the bootstrap branch in join/index.js).
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (blob.t2Flat && typeof blob.t2Flat === 'object') return false;
      blob.t2Flat = t2ReplayFlat(blob);
      return true;
    },
  },
  {
    v: 10,
    name: 'prog3-respec',
    // v2.3.1659: THE COMBAT REBUILD RESPEC (docs/PROGRESSION-REDESIGN.md,
    // owner-approved 2026-08-13).  Every stored character gets the new
    // trained-skill track: prog3FromLegacy (prog3.js) recomputes from
    // carried XP — trained level = legacy weapon-skill level + 1 (same
    // curve, 1-based now), leftover xp carried, allocation pool = Σ
    // legacy weapon levels + legacy defense level, all seven allocated
    // stats zeroed (the full respec: players re-choose their build).
    // Absent-only fill (the v4/v9 idempotency pattern): a blob already
    // carrying prog3 was respecced once and its live trained levels are
    // the truth — never re-derive from the frozen legacy fields.
    // The legacy fields themselves (weaponSkills/weaponSpecs/defense*/
    // hpSpec/enduranceSpec/t2Flat/T1 stats) are deliberately KEPT: the
    // rollback path needs them, and every prog3 read of them is gated
    // off at the choke points instead (_t2Flat and the point-count
    // helpers return neutral for prog3 players — that IS the doc's
    // "ratchet zeroed" invariant, enforced at the single read site so a
    // rollback recovers the real accumulator instead of an estimate).
    // The join bootstrap runs prog3FromLegacy on first-connect payloads
    // (the boundary heal — join.js).  Cleanup PR retires the legacy
    // fields after soak (§10 PR-6).
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (blob.prog3 && typeof blob.prog3 === 'object') return false;
      blob.prog3 = prog3FromLegacy(blob);
      return true;
    },
  },
  {
    v: 11,
    name: 'prog3-per-type-offense',
    /* v2.3.1668 (owner: "the attack power ... are specific to the combat
       type").  v10 gave every character ONE global set of seven allocated
       stats.  Offense (crit / critDmg / aspd) is now allocated per combat
       type, so a v10-shaped blob has to be folded into the BODY/ATK split.

       prog3SplitAtk REFUNDS the three offense stats to the pool rather
       than copying them into each type: copying would triple a player's
       investment for free, and choosing one type to receive them would be
       guessing on their behalf.  Refunding hands the choice back, which is
       the entire point of the change.  Body stats (def/hp/dodge/stam) are
       untouched — they did not move.

       Absent-only by construction: prog3SplitAtk returns immediately when
       `atk` already exists, so a re-run cannot double-refund.  A blob with
       no prog3 at all is left for v10 above to build (migrations run in
       order, so that has already happened by the time we get here). */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (!blob.prog3 || typeof blob.prog3 !== 'object') return false;
      if (blob.prog3.atk && typeof blob.prog3.atk === 'object') return false;
      prog3SplitAtk(blob.prog3);
      return true;
    },
  },
  {
    v: 12,
    name: 'starter-weapons-named-for-their-metal',
    /* v2.3.1772 (owner: "rename bros sword, staff, and bow to the correct
       metals (copper great sword, pine bow, pine staff)").

       Only the NAMES were wrong — the grants have been copper/pine/pine since
       v2.3.1760/1763 — so this is a pure relabel and touches no stat.  Renaming
       the grant table alone would leave every existing player holding the old
       name forever while new players got the new one: the same item under two
       identities, which is the exact failure v2.3.1758 called out when copper
       replaced iron in the armour tiers.  So saved records are rewritten too,
       by the same by-exact-name rule.

       The TYPE is checked alongside the name so this can only ever hit the
       three starter weapons, and the rename is idempotent by construction: once
       renamed, the old name no longer matches.  Every weapon-bearing field on
       the blob is covered — the three equipped slots and the stash — because a
       player who stashed their bow and carried the sword must not end up with
       one renamed and one not. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      /* `wtype`, not `type`: the hardening suite extracts server-emitted event
         types by scanning for `type:` literals, and a weapon kind sitting in
         one reads to it as an unregistered emittable event. */
      const RENAME = {
        "Bro's Sword": { to: 'Copper Great Sword', wtype: 'greatsword' },
        "Bro's Bow":   { to: 'Pine Bow',           wtype: 'bow' },
        "Bro's Staff": { to: 'Pine Staff',         wtype: 'staff' },
      };
      let changed = false;
      const fix = (w) => {
        if (!w || typeof w !== 'object') return;
        const r = RENAME[w.name];
        if (!r || w.type !== r.wtype) return;
        w.name = r.to;
        changed = true;
      };
      fix(blob.weapon);
      fix(blob.rangedWeapon);
      fix(blob.staffWeapon);
      if (Array.isArray(blob.weaponStash)) for (const w of blob.weaponStash) fix(w);
      return changed;
    },
  },
  {
    v: 13,
    name: 'starter-shield-is-a-pine-shield',
    /* v2.3.1774 (owner: "change bro's shield to pine shield").  Same relabel,
       same reasoning as v12: renaming the grant alone would leave existing
       players holding "Bro's Shield" while new ones get the new name.

       Nothing but the name changes — `gearBase` stays 'wood', which is the
       BLACKSMITH_TIERS key the client reads for the shield's tier label and
       multiplier.  Guarded on that base so it can only ever hit the starter
       shield, and idempotent by construction. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      const sh = blob.shield;
      if (!sh || typeof sh !== 'object') return false;
      if (sh.name !== "Bro's Shield" || sh.gearBase !== 'wood') return false;
      sh.name = 'Pine Shield';
      return true;
    },
  },
  {
    v: 14,
    name: 'prog3-three-points-per-level',
    /* v2.3.2199 (owner: "each level up gives the character 3 points to
       spend instead of 1").  The mint moved to PROG3.POINTS_PER_LEVEL and
       this back-pays every stored character the difference — +2 per
       level-up already earned (level − 1 per skill, the v10 convention),
       stamped into poolBy per the earning skill — so a veteran holds
       exactly what a fresh character reaching the same levels would.
       The v10 defense-skill carry was a one-time bonus, not per-level
       minting, and is deliberately NOT tripled.

       Idempotent via the blob's `ppl` rate stamp (prog3GrantRetroPoints
       returns false when already at the current rate), which also covers
       the two paths that never see this migration: fresh v10-derives
       (prog3FromLegacy now mints at the new rate and stamps ppl itself)
       and fail-open blobs healed at join (_sanitizeProg3 runs the same
       grant as a boundary heal — the v11 pattern). */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (!blob.prog3 || typeof blob.prog3 !== 'object') return false;
      return prog3GrantRetroPoints(blob.prog3);
    },
  },
  {
    v: 15,
    name: 'prog3-elem-per-weapon',
    /* v2.3.2512 (owner ask, backlog triage §2.1c).  Elemental power was ONE
       global BODY channel from v2.3.2199; it is now an ATK channel allocated
       per combat type, alongside DAMAGE / CRIT / CRIT DMG / ATK SPD.

       A stored `prog3.alloc.elem` therefore has nowhere to land, and
       prog3MoveElemToAtk REFUNDS it to the pool.  The v11 precedent
       (prog3-per-type-offense) chose the same answer for the same two
       reasons: copying the points into all three types would triple a
       player's investment for free, and picking one type to receive them
       would be guessing on their behalf.  Refunding hands the choice back,
       which is the entire point of the change.

       NOTHING ELSE TO DO for the two BODY channels arriving in the same
       version (ELEM RESIST, MAX MANA): they start at zero, prog3FreshAlloc
       carries them, and _sanitizeProg3 fills any blob that lacks them — and
       max mana is ADDED to the Magic-level derivation, so at zero points
       every stored character's pool is unchanged.

       Idempotent: prog3MoveElemToAtk returns false the moment `alloc.elem`
       is absent, so a re-run cannot double-refund.  Fail-open covered: the
       join boundary heal (_sanitizeProg3) runs the same fold, the v11
       pattern. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (!blob.prog3 || typeof blob.prog3 !== 'object') return false;
      return prog3MoveElemToAtk(blob.prog3);
    },
  },
  {
    v: 16,
    name: 'gear-stash-fields',
    /* v2.3.2523: the five gear stashes become real rpg-blob fields
       (gearstash.js, spec docs/specs/gear-stash.md).  Every record
       written before this slice has none of them, so this is the shape
       pass that gives every stored blob the same known container:
       five arrays of plain objects, capped.

       SHAPE ONLY, deliberately.  The value clamps (tierMult ceilings,
       the amulet whitelist, the strict strip of server-minted forge
       fields) live on the join path beside every other clamp, the
       v2.3.1104 heal-on-load posture -- a migration carrying its own
       copy of a ceiling is a second ceiling to forget.

       It does NOT adopt anything: a migration cannot see the client,
       and the player's stash is still in their browser at this point.
       Adoption is a join-time, once-per-character step stamped by
       `gearStashCaptured` (_gearStashAdoptOnJoin), which this
       deliberately leaves absent -- absent means "not captured yet",
       the goldNuggets/gems posture (v2.3.1192 / v2.3.1198).

       Idempotent: the second pass finds five arrays and changes
       nothing.  Partial-tolerant: any subset may be present already
       (an interrupted earlier pass, or a blob saved by this version). */
    run: normalizeGearStashes,
  },
  {
    v: 17,
    name: 'prog3-luck-and-shared-points',
    /* v2.3.2592 (owner: the four-column points redesign).  Two folds that
       ship together because they share the allocation grid:

       LUCK.  `crit` and `critDmg` become ONE per-type stat, so a stored
       `atk[cat].crit` / `atk[cat].critDmg` has nowhere to land.  prog3FoldLuck
       REFUNDS both into the lane that holds them — `pool` AND `poolBy[cat]`,
       so the parts-≤-whole invariant survives.  The v11/v15 precedent (refund,
       never copy, never guess), and stricter than either: these points were
       already per-lane, so they go back to the lane that paid for them.

       SHARED POINTS.  "For every point earned through one of the 3 combat
       channels, you earn one 'shared' point too."  prog3GrantSharedPoints
       back-pays SHARED_POINTS_PER_LEVEL × (level − 1) per skill — exactly
       what a fresh character reaching the same levels mints — stamped in
       `spl` so it is idempotent (the v14 `ppl` pattern).  Body points already
       placed with lane points under the retired v2.3.2176 rule STAY placed
       (nothing recorded which lane paid, and taking them back would read as
       theft); the veteran comes out slightly ahead of a fresh character, by
       design (prog3.js header).

       Both are idempotent (the fold returns false once no lane carries either
       key; the grant returns false once `spl` is at the current rate) and
       both run again at the join boundary (_sanitizeProg3), because migrations
       FAIL OPEN and a blob that missed this one would otherwise have its crit
       points dropped by the sanitizer's own-key loop with no refund. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (!blob.prog3 || typeof blob.prog3 !== 'object') return false;
      const a = prog3FoldLuck(blob.prog3);
      const b = prog3GrantSharedPoints(blob.prog3);
      return a || b;
    },
  },
  {
    v: 18,
    name: 'one-level-redeal',
    /* v2.3.3538: ONE LEVEL (prog3.js header).  The character level is the
       highest trained skill now, and shared points come 3 a CHARACTER level,
       so a character who trained two or three weapons holds more shared
       points than the new per-stat bound has room for, and may hold
       placements above it.  prog3Redeal hands every placed point back and
       sets each pool to what the skill levels give under the new rule --
       skills, XP and everything else untouched.  Idempotent by its `olr`
       stamp, and run again at the join boundary (_sanitizeProg3), because
       migrations FAIL OPEN. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (!blob.prog3 || typeof blob.prog3 !== 'object') return false;
      return prog3Redeal(blob.prog3);
    },
  },
  {
    v: 19,
    name: 'swords-become-greatswords',
    /* v2.3.3895 (owner: "Yes turn old swords into greatswords"; spec
       docs/specs/sword-to-greatsword.md).  Every one-handed sword the record
       holds -- the three slots and the bag, as v12 walks them -- becomes a
       greatsword of the same metal, a wood one a copper one, its grade,
       hardening and gems kept, the game's own names rebuilt and a hand-given
       one kept, and marked `was` (swordconvert.js, the one function every door
       uses).  Idempotent: a greatsword is never touched again.  The post and
       the shelves, which this never sees, convert at their own boundaries
       (inbox.js, store.js, market.js); the Forge makes no new sword. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      return convertRecordSwords(blob);
    },
  },
  {
    v: 20,
    name: 'wooden-greatswords-become-copper',
    /* v2.3.3980 (owner: "'Copper great sword' when Smithed looks gray in
       color like iron.  Fix that.  Also just remove any of the 'wooden'
       swords"; spec docs/specs/greatsword-copper.md).  Every greatsword the
       record holds at gearBase 'wood' -- the old starter grant, which v12
       renamed "Copper Great Sword" by name only and left wood, so it drew in
       grey steel; the old Forge's wood tier -- and every one with no gearBase
       no stronger than copper (the old drops' "Great Sword") becomes a copper
       greatsword: tierMult 1.12, the game's names rebuilt, its grade,
       hardening and gems kept, marked `was` (gscopper.js, the one function
       every door uses).  v2.3.3980: and a base-less one STRONGER than copper
       becomes the metal whose multiplier is the closest not above its own
       (1.50 Black Steel, 2.25 Diamond, 3.00 Shadowsteel), its tierMult kept.  The three slots and the bag, as v12 and v19 walk
       them; no shield is read (the Pine Shield stays wood).  Idempotent: a
       copper greatsword is never touched again.  The post and the shelves,
       which this never sees, convert at their own boundaries (inbox.js,
       store.js, market.js). */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      return convertRecordGreatswords(blob);
    },
  },
  {
    v: 21,
    name: 'econ-field',
    /* v2.3.5083 (grand plan card E, PR 4): the record carries `_econ`, the
       character's running minted and burned (ECON above), blank until the
       doors count (card E PR 5).  A record that has one is cleaned, never
       reset.  The shape number is the point as much as the field: a worker
       rolled back past this one refuses the record at the join (handoff
       rule 1, v2.3.3303) instead of saving it without `_econ`, which would
       lose the counts silently. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      const had = blob._econ;
      blob._econ = econClean(had);
      return true;
    },
  },
  {
    v: 22,
    name: 'weapon-gid',
    /* v2.3.5282 (grand plan step 4.3, card R PR 3; SHAPES part 2): every
       weapon carries its own `gid`, made by the minter gear has
       (gearprov.js gearMintId) -- in the hands and in the bag
       (stash.js weaponIdsAll): a weapon without one is given one, and the
       second of two that share one a new one.  Idempotent: a weapon with its
       own keeps it, so a re-run gives nothing.  The shape number is the
       point too: a worker rolled back past this one refuses the record at
       the join (handoff rule 1) instead of saving its weapons without ids. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      return weaponIdsAll(blob) > 0;
    },
  },
  {
    v: 23,
    name: 'six-points-redeal',
    /* v2.3.6981 (card PTS PR 2; docs/specs/six-points.md (f)): SIX POINTS A
       LEVEL, ONE POT (prog3.js FREE_POINTS_PER_LEVEL).  Every character's
       points dealt again once by the new rule: the free pool 6 a level past
       1, stamped to the best weapon; each other weapon 3 a level past 1; every
       placed point back, free.  The total is the old deal's to the point.
       Idempotent by its `sxr` stamp, and run again at the join boundary
       (_sanitizeProg3), because migrations FAIL OPEN.  (The spec named it v19;
       19 to 22 were taken by then -- numbers are appended, never reused.)
       The shape number matters too: a worker rolled back past this one does
       not know `free`, and refuses the record at the join (handoff rule 1)
       instead of saving the free points away. */
    run(blob) {
      if (!blob || typeof blob !== 'object') return false;
      if (!blob.prog3 || typeof blob.prog3 !== 'object') return false;
      return prog3SixRedeal(blob.prog3);
    },
  },
  {
    v: 24,
    name: 'arrows-welcome',
    /* v2.3.7200 (card ARW PR 1; arrows.js): THE BOW NEEDS ARROWS, and Mayor
       Bro's tut_1 pays its first 100 from now on.  A character who handed
       tut_1 in before gets them here, once, so no bow is left empty: a
       record at 23 or below is one from before the arrows, and the stamp
       this run writes is the mark (no new field: handoff rule 1; no row of
       its own: a new character is saved at 24 and never comes here, its
       quest pays).  Idempotent: it fills the stack UP TO the welcome, so a
       re-run (a restored snapshot) gives nothing a bag already holds.
       Through the bag door's own road (`arrow_welcome`).
       Part 3 (sitting 87's sixth): with `arrows: false` it WAITS
       (MIGRATION_WAIT; ctx.arrows from persistence.js _loadRpg): no welcome
       and no stamp, so the record keeps 23 and is paid at the first load
       after the switch is back on, as the switch row says.
       Part 4 (sitting 88's advice a): it waits ONLY for a record actually
       owed the welcome (tut_1 handed in, fewer than 100 held), asked
       first.  Waiting before those questions held EVERY record at 23 while
       the switch was off: one that handed tut_1 in meanwhile got the
       quest's 100 and then this top-up once the switch was back on (up to
       100 more when the first were banked, dropped or shot), and every
       later migration (25 on) waited behind it too.  A record owed
       nothing is stamped 24 whatever the switch says. */
    run(blob, ctx) {
      if (!arrowsWelcomeOwed(blob)) return false;
      if (ctx && ctx.arrows === false) return MIGRATION_WAIT;
      return arrowsWelcomePay(blob);
    },
  },
];

/* v2.3.7200 (card ARW part 4, sitting 88's advice b): the arrows welcome's
   two halves, for the migration above AND for a player online when the
   switch comes back on (arrows.js _arrowsWelcomeWaited: their record waited
   at 23 at the join, and a kept-body takeover never loads it again).
   `blob` is a record or the live player state: `_quests` and `inventory`
   have the same shape in both (join.js).  Owed: tut_1 handed in and fewer
   than ARROWS.WELCOME held; paid: filled UP TO the welcome (idempotent),
   through the bag door's one road `arrow_welcome`. */
export function arrowsWelcomeOwed(blob) {
  if (!blob || typeof blob !== 'object') return false;
  const q = blob._quests;
  if (!q || typeof q !== 'object' || !Object.prototype.hasOwnProperty.call(q, 'tut_1') || q.tut_1 !== 'turnedIn') return false;
  if (!blob.inventory || typeof blob.inventory !== 'object') return false;   /* every saved record has its bag (persistence.js) */
  return bagCount(blob.inventory, ARROWS.KEY) < ARROWS.WELCOME;
}
export function arrowsWelcomePay(blob) {
  if (!arrowsWelcomeOwed(blob)) return false;
  bagGive(blob.inventory, 'arrows', ARROWS.WELCOME - bagCount(blob.inventory, ARROWS.KEY), 'arrow_welcome');
  return true;
}
/* the welcome's schema number: what a paid welcome's saves stamp */
export const ARROWS_WELCOME_V = 24;

/* Run every migration newer than blob._v, in order.  Returns
 * { changed, version, failed } — `changed` covers BOTH data mutations
 * and version stamps (the caller re-puts when true), `failed` is the
 * name of the migration that threw (null when all pending completed).
 * Never throws. */
export function runRpgMigrations(blob, ctx) {
  const result = { changed: false, version: (blob && typeof blob._v === 'number') ? blob._v : 0, failed: null, waited: null };
  if (!blob || typeof blob !== 'object') return result;
  for (const m of MIGRATIONS) {
    if (m.v <= result.version) continue;
    try {
      const r = m.run(blob, ctx || null);
      /* v2.3.7200 (card ARW part 3): a migration that waits on a switch
         stops the run unstamped (the header), quietly */
      if (r === MIGRATION_WAIT) { result.waited = m.name; break; }
      if (r) result.changed = true;
    } catch (e) {
      // Fail-open: stop here, don't stamp past the failure.  The blob
      // keeps its pre-failure _v and this migration retries next load.
      result.failed = m.name;
      break;
    }
    blob._v = m.v;
    result.version = m.v;
    result.changed = true; // the stamp itself must persist
  }
  return result;
}
