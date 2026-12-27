/* ═══ v2.3.3120: THE PETS RECORD — pets:<playerId> ═══
 * Plan: docs/PET-TRAPPING-PLAN.md, "For the builder".  Spec:
 * docs/specs/trapping.md.  Catches come from trapping.js.
 *
 * Until now a pet lived inside the rpg blob's lifeSkills (`pets`, an array of
 * up to six, and `activePet`, an INDEX into it), with an id made fresh at
 * every join and a shape that kept only the archetype -- a fire goblin, a
 * storm slime and a blue slime all became the same pet.  And the join took up
 * to six pets from the browser for anyone the server had none for
 * (pets.js _petsAdoptOnJoin): any kind, at level 100, on every join.
 *
 * THE RECORD IS THE ONLY PROOF A PET IS YOURS.  Only the worker writes it, and
 * nothing a phone says about its pets is ever read again.  Each pet has an id
 * made by the worker that never changes and is unique across every player
 * (`p_...`), so a pet can be followed from owner to owner once pets trade
 * (Phase 3), and a short story: what it is (`kind`, `look`, `home`, `stage`),
 * who caught it and when (`caughtBy`, `at`), how many owners it has had, and
 * when it may first be traded (`tradeAfter`, a day after its catch).
 *
 *   pets:<pid> = { v: 1, cap: 30, active: 'p_...' | null, moved: true,
 *     list: [{ id, kind, look, home, stage, gold, size, name, lv, xp, at,
 *              caughtBy, owners, tradeAfter, legacy? }],
 *     journal: { '<kind>.<stage>': { tries, n, gold, big } } }
 *
 * Its own storage key (handoff rules 1 and 2): one GET at join, never a prefix
 * list.  Versioned: a worker that finds a NEWER `v` leaves the record whole
 * and refuses to touch it (a rollback must not destroy it) -- arms and pet
 * actions are refused for that session instead.  Deleted by
 * _resetCharacterData.  Not in the daily rpgsnap:.
 *
 * WHEN IT IS WRITTEN.  A catch and every pet action write at once.  A miss
 * only counts a try (`journal`), which never changes the odds, so it is kept
 * in memory and written at most every SAVE_MS, and on disconnect: rows
 * written per kill were the regen mistake (handoff rule 4).
 *
 * OLD PETS MOVE IN ONCE (`moved`), from the stored rpg blob's lifeSkills.pets
 * -- never from the browser: the join no longer adopts a client's list, and a
 * first connect's life skills lose `pets` before anything reads them
 * (trapping.js trapBootstrapGuard).  The kind is guessed from the old element
 * and archetype, the level capped at the player's Trapping level, and each is
 * marked `legacy`: it may have been made by a browser in the years the join
 * adopted them, so, like gear with no provenance row (gearprov.js), it works
 * in every way and can never be traded.
 *
 * KILL SWITCH (lower case, TRAPS §117): `petbook: false` in liveflags
 * un-advertises caps.petbook and refuses naming, setting active and
 * releasing.  The record still loads, a catch still lands in it, and an
 * active pet still picks up loot: switching the page off must not take
 * anyone's pets away.
 */
import { trapLevelOf } from './trapping.js';
import { nameReadsAsStaff } from './reservednames.js';   /* v2.3.5814 (card RV, S7): a new pet name's staff words */
import { lifeOf, LIFE } from './life.js';   /* v2.3.5920: the dead take nothing (life.js _deadTakeOn; TRAPS §150) */

export const PETS_KEY = (playerId) => 'pets:' + playerId;

export const PETBOOK = Object.freeze({
  V: 1,
  CAP: 30,            // the collection to start (the Pet House sells more, Phase 4)
  CAP_MAX: 120,       // the most it can ever hold, so the record stays small
  SAVE_MS: 60000,     // a try counted in memory is written at most this often
  ACTIONS_PER_MIN: 30,
  TRADE_HOLD_MS: 24 * 3600 * 1000,   // a new pet can't be traded for a day
  GOLD_CHANCE: 1 / 50,               // about one catch in fifty is golden
  /* A pet's size: 0.85-1.25, most near 1.05 (the mean of two rolls), and a
     Big badge from 1.18, about one in sixteen. */
  SIZE_MIN: 0.85, SIZE_MAX: 1.25, BIG_AT: 1.18,
  /* v2.3.3121: PET XP (Phase 2).  The pet out with you earns XP_SHARE of the
     combat XP each kill pays you -- the plan's "about a tenth" -- and needs
     petXpToNext(lv) for its next level: 25 at Lv 1, x1.08 a level (50 at
     Lv 10, 108 at Lv 20, 503 at Lv 40).  A kill pays 10 combat XP at Lv 1
     and ~23 at Lv 20, so a pet takes about 25 kills of its own level's
     monsters a level at first and ~50 at Lv 20.  Mirrored on the phone
     (src/data/trapping.js PET_XP), held to it by mirror-audit. */
  XP_SHARE: 0.1,
  XP_BASE: 25,
  XP_GROWTH: 1.08,
  /* v2.3.3122: TRADING (Phase 3).  At most this many pets a side in one
     trade window. */
  TRADE_MAX: 4,
  /* v2.3.3123: THE LAND WARD (Phase 4).  The pet out with you takes
     petWardOf(its level) off what its own land's element does to you
     (monsterstatus.js _elemOnHit): 15% at Lv 1, a point more a level, never
     more than half (Lv 36).  Its level for this is the one it works at, never
     above your Trapping level -- the plan's "a traded pet above your Trapping
     level works at your Trapping level".  Mirrored on the phone
     (src/data/trapping.js PET_WARD), held to it by mirror-audit. */
  WARD_BASE: 0.15,
  WARD_PER_LV: 0.01,
  WARD_MAX: 0.5,
  /* v2.3.3123: MORE ROOM (Phase 4), the plan's "The Pet House holds more for
     gold" -- a gold sink, as the plan says it is.  HOUSE_STEP more places at
     a time, each step HOUSE_BASE more than the one before (petHousePrice):
     30 -> 40 for 1,000, 40 -> 50 for 2,000 ... 110 -> 120 for 9,000; 45,000
     gold for all ninety.  Mirrored on the phone (src/data/trapping.js
     PET_HOUSE), held to it by mirror-audit. */
  HOUSE_STEP: 10,
  HOUSE_BASE: 1000,
});

/** The gold the next HOUSE_STEP places cost for a collection holding `cap`,
 *  or 0 when it holds CAP_MAX already. */
export function petHousePrice(cap) {
  const C = Math.max(PETBOOK.CAP, Math.floor(Number(cap) || PETBOOK.CAP));
  if (C >= PETBOOK.CAP_MAX) return 0;
  return PETBOOK.HOUSE_BASE * (Math.floor((C - PETBOOK.CAP) / PETBOOK.HOUSE_STEP) + 1);
}

/** How much a pet working at level `lv` takes off its land's element: a
 *  fraction, to the hundredth (0.15 at Lv 1 ... 0.5 from Lv 36). */
export function petWardOf(lv) {
  const L = Math.max(1, Math.floor(Number(lv) || 1));
  return Math.round(Math.min(PETBOOK.WARD_MAX, PETBOOK.WARD_BASE + PETBOOK.WARD_PER_LV * (L - 1)) * 100) / 100;
}

/** v2.3.3123 (Phase 4): the pet out with a player, as everyone else's game
 *  draws it -- tick.js playerWire `pw`: 'kind.stage.gold.size.lv'
 *  ("snowling.1.0.105.4", the size in hundredths), or null.  Never its name:
 *  the others draw a pet, not a label (src/data/trapping.js parsePetWire). */
export function petWireOf(p) {
  if (!p || typeof p !== 'object' || !has(PET_KINDS, p.kind)) return null;
  return p.kind + '.' + Math.max(1, Math.floor(Number(p.stage) || 1)) + '.' + (p.gold === true ? 1 : 0)
    + '.' + Math.round((Number(p.size) || 1) * 100) + '.' + Math.max(1, Math.floor(Number(p.lv) || 1));
}

/** What a buyer is shown of a pet (a trade window, a listing): never the
 *  record's whole object.  `owners` and `caughtBy` are its story. */
export function petPublic(p) {
  if (!p || typeof p !== 'object') return null;
  return {
    id: typeof p.id === 'string' ? p.id : '',
    kind: typeof p.kind === 'string' && has(PET_KINDS, p.kind) ? p.kind : 'dewdrop',
    stage: Math.max(1, Math.floor(Number(p.stage) || 1)),
    gold: p.gold === true,
    size: Math.round((Number(p.size) || 1) * 100) / 100,
    name: typeof p.name === 'string' ? p.name : null,
    lv: Math.max(1, Math.floor(Number(p.lv) || 1)),
    owners: Math.max(1, Math.floor(Number(p.owners) || 1)),
  };
}

/** XP a pet at `lv` needs for its next level. */
export function petXpToNext(lv) {
  const L = Math.max(1, Math.floor(Number(lv) || 1));
  return Math.ceil(PETBOOK.XP_BASE * Math.pow(PETBOOK.XP_GROWTH, L - 1));
}

/** A pet's level and XP after `gain` more, never past `cap` (its owner's
 *  Trapping level).  At the cap the XP is 0: nothing builds up there (the
 *  plan: "No XP builds up while the pet is at the cap"), so a pet starts its
 *  next level from nothing when Trapping rises.  Pure: the phone runs it too. */
export function petGainXp(lv, xp, gain, cap) {
  let L = Math.max(1, Math.floor(Number(lv) || 1));
  let X = Math.max(0, Math.floor(Number(xp) || 0));
  const C = Math.max(1, Math.floor(Number(cap) || 1));
  if (L >= C) return { lv: L, xp: 0, leveled: 0 };
  X += Math.max(0, Math.floor(Number(gain) || 0));
  let leveled = 0;
  while (L < C) {
    const need = petXpToNext(L);
    if (X < need) break;
    X -= need; L++; leveled++;
  }
  if (L >= C) X = 0;
  return { lv: L, xp: X, leveled };
}

/* The nine kinds: each land's monsters, tamed.  `look` is the monster's look
   as the game draws it (its archetype once its zone's variant is applied --
   src/data/wheelStageLooks.js's keys), `home` its land.  The names a kind goes
   by are the phone's (src/data/trapping.js PET_KINDS); mirror-audit holds the
   two tables to the same kinds, lands and looks.  v2.3.3123: `el` is the
   element its land's monsters hit with (monsterstatus.js ELEM_HITS), the one
   its ward takes the edge off -- the eight lands and the eight effects match
   one to one (the plan, "Ward"). */
export const PET_KINDS = Object.freeze({
  snowling: Object.freeze({ home: 'frost', look: 'snowman', el: 'frost' }),
  gobling: Object.freeze({ home: 'ember', look: 'fireGoblin', el: 'flame' }),
  mumling: Object.freeze({ home: 'sky', look: 'mummy', el: 'wind' }),
  pebbling: Object.freeze({ home: 'hollows', look: 'rockmonster', el: 'stone' }),
  sparklet: Object.freeze({ home: 'thunder', look: 'fodder', el: 'storm' }),
  finling: Object.freeze({ home: 'tidal', look: 'fishman', el: 'water' }),
  wisplet: Object.freeze({ home: 'mist', look: 'mireWisp', el: 'venom' }),
  lurkling: Object.freeze({ home: 'mist', look: 'bogLurker', el: 'venom' }),
  dewdrop: Object.freeze({ home: 'verdant', look: 'blueSlime', el: 'flora' }),
});

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const KIND_BY_HOME = Object.freeze({
  frost: 'snowling', ember: 'gobling', sky: 'mumling', hollows: 'pebbling',
  thunder: 'sparklet', tidal: 'finling', mist: 'wisplet', verdant: 'dewdrop',
});
/* v2.3.7386: one Lv 1 starter pet for each of the 8 starter elements
   (flora, flame, water, frost, wind, stone, storm, venom).  Mirrored in
   src/data/trapping.js STARTER_PET_KINDS. */
export const STARTER_PET_KINDS = Object.freeze([
  'dewdrop', 'gobling', 'finling', 'snowling', 'mumling', 'pebbling', 'sparklet', 'wisplet',
]);

/** The kind a Wheel monster becomes, from its land and the look it SPAWNED in
 *  (a mummy torn down to its skeleton is still a mummy).  null for a monster
 *  with no land. */
export function petKindOf(m) {
  const home = m && typeof m.home === 'string' ? m.home : '';
  if (!has(KIND_BY_HOME, home)) return null;
  const look = (m && (m.spawnVariant || m.variant)) || '';
  if (home === 'mist' && (look === 'bogLurker' || (!look && m.arch === 'brute'))) return 'lurkling';
  return KIND_BY_HOME[home];
}

/** A land's stage: 1 for levels 1-20, 2 for 21-40 (wheelStageLooks.js). */
export function petStageOf(level) {
  const L = Math.floor(Number(level) || 0);
  return L >= 1 ? Math.ceil(L / 20) : 1;
}

/** The journal's key for a kind at a stage. */
export function journalKey(kind, stage) {
  return kind + '.' + Math.max(1, Math.floor(Number(stage) || 1));
}
const JOURNAL_KEY_RE = /^[a-z]{2,16}\.\d{1,2}$/;

/** A size from two rolls: the mean of two uniforms, so most land near 1.05. */
export function petSizeFrom(r1, r2) {
  const t = (Math.max(0, Math.min(1, Number(r1) || 0)) + Math.max(0, Math.min(1, Number(r2) || 0))) / 2;
  return Math.round((PETBOOK.SIZE_MIN + (PETBOOK.SIZE_MAX - PETBOOK.SIZE_MIN) * t) * 100) / 100;
}

/* ═══ A NAME ═══
   2-16 letters, numbers, spaces, hyphens or apostrophes; spaces collapsed and
   trimmed.  NO EMOJI: an emoji in the world's outlined text is a known iPhone
   Safari crash (src/rendering/nodeLabels.js), and a pet's name will float
   over it.  Letters of any alphabet are letters.  The phone runs the same
   rule (src/data/trapping.js cleanPetName; mirror-audit). */
export const PET_NAME = Object.freeze({ MIN: 2, MAX: 16 });
export function cleanPetName(raw) {
  if (typeof raw !== 'string' || raw.length > 64) return null;
  const s = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (s.length < PET_NAME.MIN || s.length > PET_NAME.MAX) return null;
  if (!/^[\p{L}\p{N} '-]+$/u.test(s)) return null;
  if (!/[\p{L}\p{N}]/u.test(s)) return null;
  return s;
}

const PET_ID_RE = /^p_[a-z0-9]{6,40}$/;
const int = (v, lo, hi, dflt) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt;
};

/* One stored pet, every field coerced to its shape.  The record is written
   only by the worker, so this is a guard against a future bug, not against a
   player -- and so it keeps a pet whenever it can, never drops one for a bad
   field: a lost pet is worse than a defaulted one. */
export function cleanPet(p, now) {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !PET_ID_RE.test(p.id)) return null;
  const kind = (typeof p.kind === 'string' && has(PET_KINDS, p.kind)) ? p.kind : 'dewdrop';
  const at = int(p.at, 0, now + 60000, now);
  const out = {
    id: p.id,
    kind,
    look: PET_KINDS[kind].look,
    home: PET_KINDS[kind].home,
    stage: int(p.stage, 1, 9, 1),
    gold: p.gold === true,
    size: Math.round(Math.max(PETBOOK.SIZE_MIN, Math.min(PETBOOK.SIZE_MAX, Number(p.size) || 1)) * 100) / 100,
    name: cleanPetName(p.name),
    lv: int(p.lv, 1, 999, 1),
    xp: int(p.xp, 0, 1e12, 0),
    at,
    caughtBy: typeof p.caughtBy === 'string' ? p.caughtBy.slice(0, 64) : '',
    owners: int(p.owners, 1, 1e6, 1),
    tradeAfter: int(p.tradeAfter, 0, 1e15, at + PETBOOK.TRADE_HOLD_MS),
  };
  if (p.legacy === true) out.legacy = true;
  return out;
}

/** A stored record, normalised; `{locked: true}` when it is from a NEWER
 *  worker than this one, which must then leave it whole. */
export function normalizePetbook(raw, now = Date.now()) {
  if (raw && typeof raw === 'object' && Number(raw.v) > PETBOOK.V) return { locked: true, rec: null };
  const rec = { v: PETBOOK.V, cap: PETBOOK.CAP, active: null, moved: false, starterClaimed: false, list: [], journal: Object.create(null) };
  if (raw && typeof raw === 'object') {
    rec.cap = int(raw.cap, PETBOOK.CAP, PETBOOK.CAP_MAX, PETBOOK.CAP);
    rec.moved = raw.moved === true;
    rec.starterClaimed = raw.starterClaimed === true;
    const seen = new Set();
    if (Array.isArray(raw.list)) {
      for (const p of raw.list.slice(0, PETBOOK.CAP_MAX + 10)) {
        const c = cleanPet(p, now);
        if (c && !seen.has(c.id)) { seen.add(c.id); rec.list.push(c); }
      }
    }
    if (typeof raw.active === 'string' && seen.has(raw.active)) rec.active = raw.active;
    if (raw.journal && typeof raw.journal === 'object') {
      for (const k of Object.keys(raw.journal)) {
        if (!JOURNAL_KEY_RE.test(k)) continue;
        const j = raw.journal[k];
        if (!j || typeof j !== 'object') continue;
        rec.journal[k] = {
          tries: int(j.tries, 0, 1e9, 0), n: int(j.n, 0, 1e9, 0), gold: int(j.gold, 0, 1e9, 0),
          big: Math.round(Math.max(0, Math.min(PETBOOK.SIZE_MAX, Number(j.big) || 0)) * 100) / 100,
        };
      }
    }
  }
  return { locked: false, rec };
}

/* The kind an OLD pet (lifeSkills.pets, v2.3.1130) most likely was: its
   element names its land, the archetype splits the Poison Forest's two and
   stands in when the element was lost ('flora' was missing from the old
   element list, so a Verdant pet came back with none). */
const OLD_KIND_BY_ELEMENT = Object.freeze({
  frost: 'snowling', flame: 'gobling', wind: 'mumling', stone: 'pebbling',
  storm: 'sparklet', water: 'finling', venom: 'wisplet', flora: 'dewdrop',
});
const OLD_KIND_BY_ARCH = Object.freeze({
  snowman: 'snowling', brute: 'pebbling', stalker: 'mumling', hexer: 'mumling', volatile: 'mumling',
});
export function oldPetKind(p) {
  const el = p && typeof p.element === 'string' ? p.element : '';
  const arch = p && typeof p.archetype === 'string' ? p.archetype : '';
  if (el === 'venom') return arch === 'brute' ? 'lurkling' : 'wisplet';
  if (has(OLD_KIND_BY_ELEMENT, el)) return OLD_KIND_BY_ELEMENT[el];
  if (has(OLD_KIND_BY_ARCH, arch)) return OLD_KIND_BY_ARCH[arch];
  return 'dewdrop';
}

export const petbookMethods = {
  /* `petbook: false` in liveflags -- no naming, setting active or releasing */
  _petbookOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'petbook') && !f.petbook);
  },

  /* v2.3.3121: `petlevels: false` in liveflags -- no pet earns XP (levels
     already earned stay). */
  _petLevelsOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'petlevels') && !f.petlevels);
  },

  /* playerId -> { rec, locked, dirty, savedAt, acts, xpFrac }.  The cache
     lives as long as the session; storage is the truth (rule 11). */
  _petbookMap() {
    if (!this._petbookCache) this._petbookCache = new Map();
    return this._petbookCache;
  },
  _petbookOf(pid) {
    return (pid && this._petbookMap().get(pid)) || null;
  },
  _petbookForget(pid) {
    if (pid) this._petbookMap().delete(pid);
  },

  _petbookMintId() {
    this._petSeq = (this._petSeq || 0) + 1;
    const rnd = Math.floor(Math.random() * 2176782336).toString(36).padStart(6, '0');
    return 'p_' + Date.now().toString(36) + this._petSeq.toString(36) + rnd;
  },

  /* Put a COPY: storage clones on put anyway, and the test suites' storage
     does not -- an aliased object would let a test pass on a write that never
     happened. */
  _petbookSave(pid, book) {
    if (!book || book.locked || !book.rec) return;
    book.dirty = false;
    book.savedAt = Date.now();
    try { this.state.storage.put(PETS_KEY(pid), JSON.parse(JSON.stringify(book.rec))); } catch (e) { /* fire-and-forget, the _saveRpg posture */ }
  },
  /* On disconnect (index.js webSocketClose): a copy of a record with a try
     counted only in memory, or null -- taken synchronously, so the cache can
     go at once -- and its put, awaited at the end of the handler. */
  _petbookDirtyCopy(pid) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.dirty || !book.rec) return null;
    book.dirty = false;
    return JSON.parse(JSON.stringify(book.rec));
  },
  async _petbookPut(pid, copy) {
    if (!pid || !copy) return;
    try { await this.state.storage.put(PETS_KEY(pid), copy); } catch (e) { /* best-effort: a lost try never changes the odds */ }
  },

  /* ═══ AT JOIN ═══
     After the rpg blob has set ps.lifeSkills (join.js), before anything reads
     a pet.  One storage GET.  A book already in memory for this player -- a
     session the same id just superseded (join.js's eviction, which skips
     webSocketClose) -- is the newest truth and is kept rather than re-read. */
  async _petbookLoadOnJoin(pid, ps) {
    if (!pid || !ps) return null;
    const map = this._petbookMap();
    let book = map.get(pid);
    if (!book || book.locked) {
      let raw, failed = false;
      try { raw = await this.state.storage.get(PETS_KEY(pid)); } catch (e) { failed = true; }
      if (failed) {
        book = { rec: null, locked: true, dirty: false, savedAt: 0, acts: [] };
        map.set(pid, book);
        return book;
      }
      const n = normalizePetbook(raw);
      book = { rec: n.rec, locked: n.locked, dirty: false, savedAt: Date.now(), acts: [] };
      map.set(pid, book);
    }
    if (book.locked) return book;
    const ls = ps.lifeSkills && typeof ps.lifeSkills === 'object' ? ps.lifeSkills : null;
    if (!book.rec.moved) {
      this._petbookMoveOldPets(pid, ps, book.rec);
      book.rec.moved = true;
      /* v2.3.5610: a fresh guest's join saves no book (guestlazy.js): it stays in memory */
      if (!(this._guestLazy && this._guestLazy(pid))) this._petbookSave(pid, book);
    }
    /* The old fields stay empty from now on: the record is the only list. */
    if (ls) {
      if (has(ls, 'pets')) ls.pets = [];
      if (has(ls, 'activePet')) ls.activePet = null;
    }
    return book;
  },

  _petbookMoveOldPets(pid, ps, rec) {
    const ls = ps.lifeSkills && typeof ps.lifeSkills === 'object' ? ps.lifeSkills : null;
    const old = ls && Array.isArray(ls.pets) ? ls.pets : [];
    if (!old.length) return 0;
    const T = trapLevelOf(ps);
    const now = Date.now();
    const activeIdx = ls && typeof ls.activePet === 'number' ? ls.activePet : -1;
    let moved = 0;
    old.slice(0, PETBOOK.CAP).forEach((p, i) => {
      if (!p || typeof p !== 'object' || rec.list.length >= PETBOOK.CAP) return;
      const kind = oldPetKind(p);
      const at = (typeof p.captured_at === 'number' && p.captured_at > 0 && p.captured_at <= now) ? Math.floor(p.captured_at) : now;
      const pet = {
        id: this._petbookMintId(),
        kind, look: PET_KINDS[kind].look, home: PET_KINDS[kind].home,
        stage: 1, gold: false, size: 1,
        name: cleanPetName(p.name),
        lv: Math.max(1, Math.min(T, Math.floor(Number(p.level) || 1))),
        xp: 0, at, caughtBy: pid, owners: 1, tradeAfter: at + PETBOOK.TRADE_HOLD_MS,
        legacy: true,
      };
      rec.list.push(pet);
      if (i === activeIdx && !rec.active) rec.active = pet.id;
      moved++;
    });
    return moved;
  },

  /* What the phone is sent: the record, copied, and when it was sent. */
  _petbookWire(book) {
    const r = book.rec;
    const journal = {};
    for (const k of Object.keys(r.journal)) journal[k] = { ...r.journal[k] };
    return { v: r.v, cap: r.cap, active: r.active, starterClaimed: r.starterClaimed === true, list: r.list.map((p) => ({ ...p })), journal };
  },
  _petbookSend(pid, extra) {
    this._petWireRefresh(pid);   /* v2.3.3123: every change to the record passes here */
    const book = this._petbookOf(pid);
    const ws = this._wsBySessionId(pid);
    if (!ws) return;
    const payload = (!book || book.locked)
      ? { unavailable: true, ...(extra || {}) }
      : { ...this._petbookWire(book), ...(extra || {}) };
    try { this._send(ws, { type: 'pets_state', payload }); } catch (e) {}
  },

  /* ═══ v2.3.3123: WHAT THE OTHERS SEE (Phase 4) ═══
     "Other players see your pet."  The pet out with player `pid`, as
     petWireOf puts it, kept on their playerState as `_petWire` (memory only,
     never in the rpg blob: persistence.js writes a fixed field list) for
     tick.js playerWire to put on their record as `pw`.  Refreshed from every
     change to the record (_petbookSend) and a level-up; when it changes the
     player is marked dirty, so a pet taken out while standing still reaches
     the others on the next tick, not only at the 1 Hz roster.
     `petshow: false` in liveflags (lower case, TRAPS §117) takes `pw` off
     every record (_petShowOff, read once a tick). */
  _petShowOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'petshow') && !f.petshow);
  },

  _petWireRefresh(pid) {
    const ps = this.playerState && this.playerState[pid];
    if (!ps) return;
    const book = this._petbookOf(pid);
    let w = null;
    if (book && !book.locked && book.rec && book.rec.active) {
      w = petWireOf(book.rec.list.find((p) => p.id === book.rec.active));
    }
    if ((ps._petWire || null) !== w) {
      ps._petWire = w;
      if (this.dirtyPlayers && typeof this.dirtyPlayers.add === 'function') this.dirtyPlayers.add(pid);
    }
  },

  /* The active pet, for the loot vacuum (index.js _handleLootPickup). */
  _petbookActive(pid) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec || !book.rec.active) return null;
    return book.rec.list.find((p) => p.id === book.rec.active) || null;
  },

  /* ═══ A CATCH (trapping.js) -- written at once ═══
     The pet starts at the monster's level, which the arm rule keeps at or
     below the catcher's Trapping level.  Never refused for a full collection
     here: the arm checked it, and a pet already caught is never lost, so a
     rare race past the cap lands one over it. */
  _petbookAddCatch(pid, ps, m, T, now) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return null;
    const kind = petKindOf(m) || 'dewdrop';
    const lvl = Math.max(1, Math.floor(Number(m.level) || 1));
    const stage = petStageOf(lvl);
    /* v2.3.3123: the admin test kit's `look` lever (devtools.js
       /dev/trapping): the next pet made golden and/or a set size, once */
    const lk = (this._petLookForced instanceof Map) ? this._petLookForced.get(pid) : null;
    if (lk) this._petLookForced.delete(pid);
    const pet = {
      id: this._petbookMintId(),
      kind, look: PET_KINDS[kind].look, home: PET_KINDS[kind].home,
      stage,
      gold: lk && typeof lk.gold === 'boolean' ? lk.gold : Math.random() < PETBOOK.GOLD_CHANCE,
      size: lk && Number.isFinite(lk.size)
        ? Math.round(Math.max(PETBOOK.SIZE_MIN, Math.min(PETBOOK.SIZE_MAX, lk.size)) * 100) / 100
        : petSizeFrom(Math.random(), Math.random()),
      name: null,
      lv: Math.max(1, Math.min(Math.max(1, Math.floor(Number(T) || 1)), lvl)),
      xp: 0,
      at: now,
      caughtBy: pid,
      owners: 1,
      tradeAfter: now + PETBOOK.TRADE_HOLD_MS,
    };
    book.rec.list.push(pet);
    if (!book.rec.active) book.rec.active = pet.id;
    const key = journalKey(kind, stage);
    const j = book.rec.journal[key] || (book.rec.journal[key] = { tries: 0, n: 0, gold: 0, big: 0 });
    j.tries++; j.n++;
    if (pet.gold) j.gold++;
    if (pet.size > j.big) j.big = pet.size;
    this._petbookSave(pid, book);
    return { ...pet };
  },

  /* A miss: one more try at this kind, kept in memory (SAVE_MS). */
  _petbookCountMiss(pid, m, now) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return;
    const kind = petKindOf(m) || 'dewdrop';
    const key = journalKey(kind, petStageOf(m.level));
    const j = book.rec.journal[key] || (book.rec.journal[key] = { tries: 0, n: 0, gold: 0, big: 0 });
    j.tries++;
    book.dirty = true;
    if (now - (book.savedAt || 0) >= PETBOOK.SAVE_MS) this._petbookSave(pid, book);
  },

  /* ═══ v2.3.3121: PET XP -- the pet out with you, from each kill ═══
     Called from the kill's XP loop (combat.js _resolveMonsterKill) with the
     combat XP this kill paid its owner, after it is paid.  A tenth of it goes
     to the ACTIVE pet, never past its owner's Trapping level ("the way to
     grow your pets is to trap"); a pet at or above that level earns nothing
     (a traded pet keeps a higher level for when you catch up, Phase 3).
     The fraction under 1 XP is kept in memory on the book (`xpFrac`): a Lv 1
     kill pays the pet 1, and a party share of one pays it 0.25, kept for
     the next.  WRITTEN like a try (SAVE_MS, and on disconnect), never per
     kill -- the regen mistake (handoff rule 4) -- except a level-up, which is
     written at once: a pet's level must not go back after a crash.
     Returns what the phone is told on the kill's combat_credit, or null. */
  _petbookAddXp(pid, ps, xpAmt, now) {
    if (this._petLevelsOff()) return null;
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec || !book.rec.active) return null;
    const pet = book.rec.list.find((p) => p.id === book.rec.active);
    if (!pet) return null;
    const T = trapLevelOf(ps);
    if (pet.lv >= T) {
      book.xpFrac = 0;
      return null;
    }
    const raw = (Number(book.xpFrac) || 0) + Math.max(0, Number(xpAmt) || 0) * PETBOOK.XP_SHARE;
    const whole = Math.floor(raw);
    book.xpFrac = Math.min(1, raw - whole);
    if (whole <= 0) return null;
    const g = petGainXp(pet.lv, pet.xp, whole, T);
    pet.lv = g.lv;
    pet.xp = g.xp;
    book.dirty = true;
    const t = Number(now) || Date.now();
    if (g.leveled > 0 || t - (book.savedAt || 0) >= PETBOOK.SAVE_MS) this._petbookSave(pid, book);
    if (g.leveled > 0) this._petWireRefresh(pid);   /* v2.3.3123: the others see it a little bigger */
    return { id: pet.id, lv: pet.lv, xp: pet.xp, gain: whole, leveled: g.leveled, cap: T };
  },

  _petbookTries(pid, m) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return 0;
    const key = journalKey(petKindOf(m) || 'dewdrop', petStageOf(m.level));
    const j = book.rec.journal[key];
    return j ? j.tries : 0;
  },

  /* ═══ v2.3.3123: THE LAND WARD (Phase 4, docs/PET-TRAPPING-PLAN.md) ═══
     "An active pet from a land takes the edge off that land's monster hits on
     you, more as it levels."  How much the pet out with player `pid` takes
     off a hit carrying element `elem`: petWardOf(the level it works at) when
     its kind's `el` is that element, else 0.  Read by monsterstatus.js on
     every element hit that lands, so it only reads: the record in memory, the
     active pet, its level -- nothing written, nothing sent.  It softens what
     the element DOES (a chill's or a hold's length, a burn's or a poison's
     ticks, a gust's shove, a soak's length, a storm arc's bite), never the
     hit itself, and it never makes anyone hit harder.  `petwards: false` in
     liveflags turns every ward off (lower case, TRAPS §117). */
  _petWardsOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'petwards') && !f.petwards);
  },

  _petWard(pid, ps, elem) {
    if (typeof elem !== 'string' || !ps || this._petWardsOff()) return 0;
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec || !book.rec.active) return 0;
    const pet = book.rec.list.find((p) => p.id === book.rec.active);
    if (!pet || !has(PET_KINDS, pet.kind) || PET_KINDS[pet.kind].el !== elem) return 0;
    return petWardOf(Math.min(Math.max(1, Math.floor(Number(pet.lv) || 1)), trapLevelOf(ps)));
  },

  /* ═══ v2.3.3122: PETS CHANGE HANDS (Phase 3, docs/PET-TRAPPING-PLAN.md) ═══
     The trade window (trade2.js), the auction house (store.js) and the mail
     (inbox.js `pet`) all move a pet through these three, and nothing else
     writes a pet into a record but a catch.

       _petSellable  may this pet leave its owner now?  It must be theirs,
                     not out with them (the plan: "the pet that's out with
                     you can't be listed"), not an old pet moved in from the
                     browser years (`legacy`: usable, never tradeable, like
                     gear with no provenance row), and a day past its catch
                     (`tradeAfter`, the plan's 24-hour hold).
       _petbookTake  out of its owner's record, written at once.
       _petbookGive  into a record, written at once; false when the record
                     is not loaded or the collection is full, so the caller
                     keeps it -- the mail stays queued ("collection full ->
                     stays in the mail", the plan).  A pet whose id is
                     already there is not added twice.

     `pettrade: false` in liveflags stops new trades and listings
     (_petSellable answers 'off'); a pet already on its way -- a sale's
     delivery, a refund, the mail -- still arrives. */
  _petTradeOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'pettrade') && !f.pettrade);
  },

  _petSellable(pid, petId, now) {
    if (this._petTradeOff()) return { ok: false, why: 'off' };
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return { ok: false, why: 'pets-unavailable' };
    const pet = typeof petId === 'string' ? book.rec.list.find((p) => p.id === petId) : null;
    if (!pet) return { ok: false, why: 'no-pet' };
    if (pet.legacy) return { ok: false, why: 'legacy' };
    if (book.rec.active === pet.id) return { ok: false, why: 'active' };
    const t = Number(now) || Date.now();
    if (t < (Number(pet.tradeAfter) || 0)) return { ok: false, why: 'too-new', until: pet.tradeAfter };
    return { ok: true, pet };
  },

  /* Places left in a player's collection (0 when it is not loaded). */
  _petbookRoom(pid) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return 0;
    return Math.max(0, book.rec.cap - book.rec.list.length);
  },

  _petbookTake(pid, petId) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return null;
    const i = book.rec.list.findIndex((p) => p.id === petId);
    if (i < 0) return null;
    const pet = book.rec.list.splice(i, 1)[0];
    if (book.rec.active === pet.id) book.rec.active = null;
    this._petbookSave(pid, book);
    this._petbookSend(pid, { op: 'gone', id: pet.id });
    return pet;
  },

  /* `from`: who it comes from -- a pet coming back to its own owner (a
     listing that did not sell) is not one more owner. */
  _petbookGive(pid, raw, from, now) {
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return false;
    const pet = cleanPet(raw, Number(now) || Date.now());
    if (!pet) return true;   /* malformed: consumed, never wedging the mail (it cannot be ours) */
    if (book.rec.list.some((p) => p.id === pet.id)) return true;   /* already here: never twice */
    if (book.rec.list.length >= book.rec.cap) return false;
    if (typeof from === 'string' && from && from !== pid) pet.owners = Math.min(1e6, (pet.owners || 1) + 1);
    book.rec.list.push(pet);
    this._petbookSave(pid, book);
    this._petbookSend(pid, { op: 'arrived', id: pet.id });
    return true;
  },

  /* ═══ THE PETS PAGE: set active, name, release ═══
     Each the same shape: the switch, the record, a rate limit, the pet found
     by its id in the list (an array search, so '__proto__' is simply not a
     pet), the change, written at once, and the whole record sent back -- on a
     refusal too, so the page can never drift from the truth. */
  _petbookAct(session, op, payload, apply) {
    if (!session || !session.id) return;
    const pid = session.id;
    const ps = this.playerState[pid];
    if (!ps || ps.disconnected) return;
    const refuse = (error) => this._petbookSend(pid, { op, error });
    if (this._petbookOff()) return refuse('off');
    const book = this._petbookOf(pid);
    if (!book || book.locked || !book.rec) return refuse('pets-unavailable');
    const now = Date.now();
    book.acts = (book.acts || []).filter((t) => now - t < 60000);
    if (book.acts.length >= PETBOOK.ACTIONS_PER_MIN) return refuse('too-fast');
    const id = payload && typeof payload.id === 'string' ? payload.id : null;
    const pet = id ? book.rec.list.find((p) => p.id === id) : null;
    const err = apply(book.rec, pet, id);
    if (err) return refuse(err);
    book.acts.push(now);
    this._petbookSave(pid, book);
    this._petbookSend(pid, { op, id });
  },

  /* pet_active {id}: this pet follows you; {id: null} puts yours away. */
  _handlePetActive(session, payload) {
    this._petbookAct(session, 'active', payload, (rec, pet, id) => {
      if (payload && payload.id === null) { rec.active = null; return null; }
      if (!pet) return 'no-pet';
      rec.active = pet.id;
      return null;
    });
  },

  /* pet_name {id, name} */
  _handlePetName(session, payload) {
    let renamed = null;
    this._petbookAct(session, 'name', payload, (rec, pet) => {
      if (!pet) return 'no-pet';
      /* v2.3.6699: an explicit empty string removes the nickname; missing,
         whitespace-only and invalid names remain refused. */
      const reset = payload && payload.name === '';
      const name = reset ? null : cleanPetName(payload && payload.name);
      if (!reset && !name) return 'bad-name';
      /* v2.3.5814 (card RV, S7; the owner's call, decided while away: "Go
         recommended on all"): a NEW name is held to the character name's
         rule too -- nothing that draws nothing (the Hangul filler is a
         letter), and nothing that reads as the game or its staff
         (reservednames.js) -- with the refusal a bad name already has.  A
         name already given is never touched (cleanPetName on load is as
         before).  `namestaff: false` in the live flags: as before. */
      if (name && this._nameStaffOn && this._nameStaffOn() && (/\p{Default_Ignorable_Code_Point}/u.test(name) || nameReadsAsStaff(name))) return 'bad-name';
      if (pet.name !== name) renamed = pet.id;
      pet.name = name;
      return null;
    });
    /* v2.3.3186: a pet in an open trade window renamed is a change to the
       offer (trade2.js _t2PetRenamed) */
    if (renamed && this._t2PetRenamed) this._t2PetRenamed(session.id, renamed);
  },

  /* ═══ v2.3.3123: MORE ROOM IN THE PET HOUSE (Phase 4) ═══
     pet_house_buy {cap, confirm: true}: HOUSE_STEP more places for
     petHousePrice(cap) gold.  `cap` is the size the page showed: a send whose
     cap is not the record's now -- a stale page, or the same tap arriving
     twice -- is refused ('stale') and charges nothing, so a retry can never
     buy twice and nobody pays a price they were not shown.  The gold comes
     off ps.coins and the place goes on the record in one synchronous run:
     _saveRpg's put and the record's (_petbookAct, straight after) are issued
     with no await between them, one atomic batch of writes (the trade
     window's rule).  `pethouse: false` in liveflags stops it ('off'). */
  _petHouseOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && Object.prototype.hasOwnProperty.call(f, 'pethouse') && !f.pethouse);
  },

  _handlePetHouseBuy(session, payload) {
    const pid = session && session.id;
    const ps = pid ? this.playerState[pid] : null;
    this._petbookAct(session, 'house', payload, (rec) => {
      if (this._petHouseOff()) return 'off';
      if (!payload || payload.confirm !== true) return 'confirm';
      if (rec.cap >= PETBOOK.CAP_MAX) return 'house-full';
      if (Math.floor(Number(payload.cap)) !== rec.cap) return 'stale';
      const price = petHousePrice(rec.cap);
      if (!ps || !(price > 0) || !(Math.floor(Number(ps.coins) || 0) >= price)) return 'no-gold';
      /* v2.3.5920 (card V3, TRAPS §150; `deadtake`, life.js): nothing bought
         in the dying seconds ("Not right now") */
      if (lifeOf(ps) !== LIFE.ALIVE && this._deadTakeOn()) return 'not-now';
      this._goldTake(ps, price, 'pet_house'); /* v2.3.4670: the gold door */
      rec.cap = Math.min(PETBOOK.CAP_MAX, rec.cap + PETBOOK.HOUSE_STEP);
      this._saveRpg(pid, ps);
      if (this._queuePlayerStateFlush) this._queuePlayerStateFlush(pid);
      return null;
    });
  },

  /* pet_release {id, confirm: true}: it goes back to the wild, for good.  The
     confirm, as a character restart asks for one: a stray send is a no-op. */
  _handlePetRelease(session, payload) {
    this._petbookAct(session, 'release', payload, (rec, pet) => {
      if (!pet) return 'no-pet';
      if (!payload || payload.confirm !== true) return 'confirm';
      rec.list = rec.list.filter((p) => p !== pet);
      if (rec.active === pet.id) rec.active = null;
      return null;
    });
  },

  /* v2.3.7386: pet_starter_claim {kind}: one-time choice of any Lv 1 pet of
     the 8 starter elements, minted cleanly and set active immediately so it
     follows the player and fetches loot. */
  _handlePetStarterClaim(session, payload) {
    const pid = session && session.id;
    this._petbookAct(session, 'starter', payload, (rec) => {
      const kind = payload && typeof payload.kind === 'string' ? payload.kind : '';
      if (!STARTER_PET_KINDS.includes(kind)) return 'bad-kind';
      if (rec.starterClaimed === true) return 'starter-claimed';
      if (rec.list.length >= rec.cap) return 'pets-full';
      const now = Date.now();
      const pet = {
        id: this._petbookMintId(),
        kind,
        look: PET_KINDS[kind].look,
        home: PET_KINDS[kind].home,
        stage: 1,
        gold: false,
        size: 1,
        name: null,
        lv: 1,
        xp: 0,
        at: now,
        caughtBy: pid || '',
        owners: 1,
        tradeAfter: now + PETBOOK.TRADE_HOLD_MS,
      };
      rec.list.push(pet);
      rec.active = pet.id;
      rec.starterClaimed = true;
      const key = journalKey(kind, 1);
      const j = rec.journal[key] || (rec.journal[key] = { tries: 0, n: 0, gold: 0, big: 0 });
      j.n++;
      if (pet.size > j.big) j.big = pet.size;
      return null;
    });
  },
};
