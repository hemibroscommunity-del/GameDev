/* ═══ v2.3.7002: THE TOWN'S PLOTS, SETTLED BY THE WORKER (card FRM PR 2) ═══
 *
 * The owner, 2026-12-02: "I'm thinking of allowing farming anywhere in
 * Brotown just dig up wherever with a shovel and do normal planting
 * process."  Asked BroTown and its safe commons only (recommended) or the
 * whole world: "Yees go recommended."  The design: docs/specs/farm-anywhere.md
 * (§2 to §5 are this file); the suite: server/test/farmspots.test.mjs.
 *
 * WHERE.  The Wheel's safe ground is cut into a grid of plots (one cell one
 * plot, WHEEL_DIG.cellW x cellH game px) and a BAKED mask says which cells a
 * plot may be dug on (WHEEL_DIG in the Wheel's table: card FRM PR 1,
 * tools/world/bake-wheel-spawns.mjs).  The worker never builds a map: it
 * reads one bit a cell (`digOpen` below, its OWN reader of the base64 bits,
 * apart from the bake's `digBit`, so a writer and a reader flipped together
 * still fail farmspots.test §1).
 *
 * STORAGE (handoff rule 2: `farmhub:<long>:<n>`).  Everyone sees everyone's
 * plots, so the room must know every plot of the town; rebuilding that from
 * each player's `farm:` record would list a prefix that grows with players
 * (rule 9).  So the town's plots live in sixteen records of the room's own,
 * the grid cut 4 x 4, `{ v, plots: { "<c>": { p, s, crop?, plantedAt?,
 * readyAt?, water?, feed? } } }`, read ALL in one bounded `get([...16])`
 * once a room's life (`_farmHubEnsure`), held in memory as a copy (rule 11:
 * a deploy loses nothing).  `farm:<pid>` and FARM.V do not change.
 *
 * ONE HANDLER (spec §5).  farm.js `_handleFarmAct` resolves its targets
 * FIRST -- the farm's beds or, here, the town's cells -- into slots, and
 * the SAME op code plants, waters, feeds and harvests both, so the two
 * cannot drift and the bag's call sites are not multiplied (bag-door's
 * EXPECT lines unchanged).  This file is the town's half: the checks before
 * any op (`_farmSpotTargets`), the commit (sector puts, then `_saveRpg`, one
 * synchronous run: handoff rules 7 and 8), the look (`farm_look` ->
 * `farm_spots`), the tell to the others in sight, the restart and the dev
 * ripen.
 *
 * A NEWER SECTOR (FARM.V): refused whole -- its cells count as taken (no dig
 * lands there), its plots are not sent, nothing is written to it, and an act
 * naming one of its cells answers `newer`.
 *
 * THE KILL SWITCH: `farmspots: false` in the live flags un-advertises the cap
 * and answers `farm_look` and every town act `off`; every plot stays as it is
 * in storage.  The farm's own `farm: false` closes both.  THE CAP:
 * `caps.farmspots`, a COUNT (TRAPS §9): 1 the town's plots; 2 (card FRM PR 3)
 * the shovel sold at the Feed & Seed too. */
import { FARM } from './farm.js';
import { wheelTable } from './wheeltables.js';
import { WHEEL_ZONE } from './wheelzone.js';

export const FARM_HUB = Object.freeze({
  PREFIX: 'farmhub:',
  /* the grid cut SIDE x SIDE into sectors, one record each */
  SIDE: 4,
  /* what an owner's id may look like (a `bp_` id; a suite's are shorter):
     a plot whose `p` is anything else is dropped back to grass on the read */
  PID_RE: /^[A-Za-z0-9_.:-]{1,96}$/,
});
export const FARM_HUB_SECTORS = FARM_HUB.SIDE * FARM_HUB.SIDE;

const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/* ── the grid (pure: the suite reads them alone) ── */

/* the mask's bytes, decoded once a table (atob: the worker's and node's own) */
const BYTES = new Map();
function digBytes(dig) {
  let b = BYTES.get(dig.bits);
  if (!b) {
    const s = atob(dig.bits);
    b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    BYTES.set(dig.bits, b);
  }
  return b;
}
/* the number of cells in the grid */
export const digCells = (dig) => dig.cols * dig.rows;
/* is c a cell of the grid (a whole number in range)? */
export const digCellOk = (dig, c) => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < digCells(dig);
/* 1 where a plot may be dug (spec §1: byte c >> 3, bit 1 << (c & 7)) */
export function digOpen(dig, c) {
  if (!digCellOk(dig, c)) return 0;
  return (digBytes(dig)[c >> 3] >> (c & 7)) & 1;
}
/* the sector (0 to 15) a cell's record is in */
export function spotSector(dig, c) {
  const i = c % dig.cols, j = (c / dig.cols) | 0;
  return Math.floor((j * FARM_HUB.SIDE) / dig.rows) * FARM_HUB.SIDE + Math.floor((i * FARM_HUB.SIDE) / dig.cols);
}
/* a cell's centre, in world px, from the Wheel's table (never a written number) */
export function spotCentre(T, c) {
  const d = T.WHEEL_DIG, i = c % d.cols, j = (c / d.cols) | 0;
  return [T.WHEEL_CENTRE[0] + d.origin[0] + (i + 0.5) * d.cellW, T.WHEEL_CENTRE[1] + d.origin[1] + (j + 0.5) * d.cellH];
}
export const hubKey = (long, n) => FARM_HUB.PREFIX + long + ':' + n;
/* v2.3.7009 (card FRM, sitting 80's jobs 2 and 3): what a slot hands the op
   code for a cell that became ANOTHER's plot after its slot was made (two
   digs of one cell on a cold room: both slots are made after the first read,
   before either dig runs).  No op takes it: a dig wants grass or 'rough', a
   plant 'tilled', water, feed and harvest 'planted', and a fill skips it
   (farm.js). */
export const THEIRS = Object.freeze({ s: 'theirs' });

/* a plot as the wire carries it: [c, s, crop, plantedAt, readyAt, water, feed, mine] */
function spotRow(c, q, mine) {
  return q.s === 'planted'
    ? [c, 'planted', q.crop, q.plantedAt, q.readyAt, q.water ? 1 : 0, q.feed ? 1 : 0, mine ? 1 : 0]
    : [c, q.s, null, 0, 0, 0, 0, mine ? 1 : 0];
}

export const farmSpotMethods = {
  /* the kill switch: `farmspots: false`, or the farm off whole */
  _farmSpotsOff() {
    if (this._farmOff()) return true;
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && own(f, 'farmspots') && !f.farmspots);
  },
  /* caps.farmspots: a count (header) */
  _farmSpotsCap() {
    return this._farmSpotsOff() ? undefined : 2;   /* v2.3.7003: 2 -- the shovel sold at the Feed & Seed (and farm_1 grants it) */
  },

  /* ── storage ── */

  /* The town's plots of the Wheel this room plays, read once a room's life
     (spec §2): sixteen keys in ONE bounded get, never a list().  A read that
     throws is NOT taken as an empty town (a dig would then write a sector
     over plots it never saw): it throws on, and the next ask reads again. */
  async _farmHubEnsure() {
    const long = this._wheelLongNow();
    if (this._farmHub && this._farmHub.long === long) return this._farmHub;
    if (!this._farmHubLoading) {
      const keys = [];
      for (let n = 0; n < FARM_HUB_SECTORS; n++) keys.push(hubKey(long, n));
      this._farmHubLoading = (async () => {
        try {
          const got = await this.state.storage.get(keys);
          this._farmHub = this._farmHubRead(long, got instanceof Map ? got : new Map());
          return this._farmHub;
        } finally { this._farmHubLoading = null; }
      })();
    }
    return this._farmHubLoading;
  },

  /* Whatever storage holds, a hub every reader can trust (spec §2): own
     keys only (TRAPS §6), a cell inside the grid and in ITS sector's record,
     an owner's id of the right form, and the farm's own healing per plot
     (_farmHeal: a planted plot that cannot be read turns rough, never a free
     harvest).  Anything else is grass again. */
  _farmHubRead(long, got) {
    const d = wheelTable(long).WHEEL_DIG;
    const hub = { long, cells: new Map(), byPid: new Map(), newer: new Set() };
    for (let n = 0; n < FARM_HUB_SECTORS; n++) {
      const rec = got.get(hubKey(long, n));
      if (!rec || typeof rec !== 'object') continue;
      if (this._farmNewer(rec)) { hub.newer.add(n); continue; }
      const plots = rec.plots;
      if (!plots || typeof plots !== 'object' || Array.isArray(plots)) continue;
      for (const k of Object.keys(plots)) {
        if (!/^(0|[1-9][0-9]{0,5})$/.test(k)) continue;
        const c = Number(k);
        if (!digCellOk(d, c) || spotSector(d, c) !== n) continue;
        const q = plots[k];
        if (!q || typeof q !== 'object' || typeof q.p !== 'string' || !FARM_HUB.PID_RE.test(q.p)) continue;
        const healed = this._farmHeal({ beds: FARM.FREE_BEDS, plots: [q] }).plots[0];
        this._farmHubSet(hub, c, Object.assign({ p: q.p }, healed));
      }
    }
    return hub;
  },

  /* the one writer of a hub's memory: a plot (with its owner `p`), or null
     for grass; byPid follows */
  _farmHubSet(hub, c, plot) {
    const was = hub.cells.get(c);
    if (was) {
      const s = hub.byPid.get(was.p);
      if (s) { s.delete(c); if (!s.size) hub.byPid.delete(was.p); }
    }
    if (!plot) { hub.cells.delete(c); return; }
    hub.cells.set(c, plot);
    let s = hub.byPid.get(plot.p);
    if (!s) { s = new Set(); hub.byPid.set(plot.p, s); }
    s.add(c);
  },

  /* Put sector records from memory: each ISSUED here, nothing awaited (the
     caller's run goes on to _saveRpg: handoff rules 7 and 8).  A newer
     sector is never written. */
  _farmHubPut(hub, sectors) {
    const d = wheelTable(hub.long).WHEEL_DIG;
    for (const n of sectors) {
      if (hub.newer.has(n)) continue;
      const plots = Object.create(null);
      const list = [];
      for (const [c, q] of hub.cells) {
        if (spotSector(d, c) !== n) continue;
        plots[String(c)] = { ...q };
        list.push(q);
      }
      const p = this.state.storage.put(hubKey(hub.long, n), { v: this._farmShape(list), plots });
      if (p && p.catch) p.catch(() => { /* the next change rewrites the whole sector */ });
    }
  },

  /* ── what is sent ── */

  /* a player's own plots, all of them (farm_state's `spots`) */
  _farmSpotsMine(hub, pid) {
    const s = hub.byPid.get(pid);
    if (!s) return [];
    return [...s].sort((a, b) => a - b).map((c) => spotRow(c, hub.cells.get(c), true));
  },

  /* The change to every OTHER player in the Wheel within sight of the town
     (spec §4: WHEEL_SAFE_R + FARM.SPOT_SEE of the centre, by the worker's own
     x, y).  Nothing on the tick, nothing as a crop grows. */
  _farmSpotsTell(pid, hub, cells) {
    if (!cells.length) return;
    const T = wheelTable(hub.long), C = T.WHEEL_CENTRE, R = T.WHEEL_SAFE_R + FARM.SPOT_SEE;
    const spots = cells.map((c) => { const q = hub.cells.get(c); return q ? spotRow(c, q, false) : [c, null]; });
    const msg = { type: 'farm_spots', payload: { now: Date.now(), long: hub.long, spots } };
    for (const id of Object.keys(this.playerState)) {
      if (id === pid) continue;
      const o = this.playerState[id];
      if (!o || o.z !== WHEEL_ZONE || o.disconnected || typeof o.x !== 'number' || typeof o.y !== 'number') continue;
      const dx = o.x - C[0], dy = o.y - C[1];
      if (dx * dx + dy * dy > R * R) continue;
      const ws = this._wsBySessionId(id);
      if (!ws) continue;
      try { this._send(ws, msg); } catch (e) { /* the plot is saved */ }
    }
  },

  /* farm_look {} -> farm_spots, the whole town (spec §4).  Writes nothing;
     counts against the farm's own minute. */
  async _handleFarmLook(session) {
    const ps = this._farmPs(session);
    if (!ps) return null;
    const ws = this._wsBySessionId(session.id);
    if (this._farmSpotsOff()) {
      if (ws) { try { this._send(ws, { type: 'farm_spots', payload: { err: 'off' } }); } catch (e) { /* nothing to say */ } }
      return null;
    }
    /* past the farm's minute: answered `rate` (TRAPS §284), nothing read */
    if (!this._farmRateOk(session.id)) {
      if (ws) { try { this._send(ws, { type: 'farm_spots', payload: { err: 'rate' } }); } catch (e) { /* nothing to say */ } }
      return null;
    }
    const hub = await this._farmHubEnsure();
    const spots = [];
    for (const [c, q] of hub.cells) spots.push(spotRow(c, q, q.p === session.id));
    spots.sort((a, b) => a[0] - b[0]);
    const payload = { all: 1, now: Date.now(), long: hub.long, spots };
    if (ws) { try { this._send(ws, { type: 'farm_spots', payload }); } catch (e) { /* a look */ } }
    return payload;
  },

  /* ── a town act: its targets (spec §5) ── */

  /* The checks before any op, in the spec's order, then the cells as slots
     for farm.js's op code.  Returns { err } for a refusal of the whole
     message (`nothing`: no cell of the grid named), or { slots, why, commit,
     view, after } -- `why` the first cell skipped and why (a drag across
     cells does what it can). */
  async _farmSpotTargets(pid, ps, op, rawSpots) {
    /* 1. in the world, on its safe ground (the dying seconds and the switch
       were asked by the caller) */
    if (ps.z !== WHEEL_ZONE || !this._wheelSafeAt(ps.x, ps.y)) return { err: 'where' };
    const hub = await this._farmHubEnsure();
    const T = wheelTable(hub.long), d = T.WHEEL_DIG;
    /* 2. cells of the grid, each once, in the order a finger went (sliced
       first so a forged huge array costs nothing) */
    const seen = new Set();
    const cells = [];
    for (const c of rawSpots.slice(0, FARM.SPOTS_MAX * 2)) {
      if (!digCellOk(d, c) || seen.has(c)) continue;
      seen.add(c); cells.push(c);
      if (cells.length >= FARM.SPOTS_MAX) break;
    }
    /* none left: answered `nothing` (TRAPS §284: the phone is answered) */
    if (!cells.length) return { err: 'nothing' };
    for (const c of cells) if (hub.newer.has(spotSector(d, c))) return { err: 'newer' };
    /* 3. reach: each cell's centre within SPOT_REACH of the player's own x,
       y on the worker.  The one check test mode skips (testmode.js); the
       cell being someone else's protects another player and never does. */
    if (!this._testMode(ps)) {
      const R2 = FARM.SPOT_REACH * FARM.SPOT_REACH;
      for (const c of cells) {
        const [cx, cy] = spotCentre(T, c);
        if ((cx - ps.x) * (cx - ps.x) + (cy - ps.y) * (cy - ps.y) > R2) return { err: 'where' };
      }
    }
    /* every town dig and every fill needs the shovel (the bag's, 1 at least) */
    if ((op === 'dig' || op === 'fill') && !(Math.floor(Number(own(ps.inventory, FARM.SHOVEL) ? ps.inventory[FARM.SHOVEL] : 0) || 0) >= 1)) {
      return { err: 'shovel' };
    }
    const slots = [];
    let why = null;
    const dirty = new Set();
    const otherWord = op === 'dig' ? 'taken' : 'theirs';
    for (const c of cells) {
      const q = hub.cells.get(c);
      if (q && q.p !== pid) { why = why || otherWord; continue; }
      if (!q) {
        /* grass: only a dig, and only where the mask says */
        if (op !== 'dig') continue;
        if (!digOpen(d, c)) { why = why || 'where'; continue; }
      }
      slots.push({
        /* the cell as it is NOW (never the q above: a second digger whose slot
           was made while the first's read was in flight must find the first's
           plot, not grass); another's is THEIRS, and the answer says `taken` */
        get: () => {
          const p = hub.cells.get(c);
          if (p && p.p !== pid) { why = why || otherWord; return THEIRS; }
          return p ? p : undefined;
        },
        set: (np) => {
          const p = hub.cells.get(c);
          if (p && p.p !== pid) return;   /* v2.3.7009: never over another's plot */
          this._farmHubSet(hub, c, np ? Object.assign({ p: pid }, np) : null); dirty.add(c);
        },
        /* a plot to spare (spec §3: everyone has SPOTS_FREE today) */
        room: () => { const s = hub.byPid.get(pid); return (s ? s.size : 0) < FARM.SPOTS_FREE; },
      });
    }
    return {
      slots,
      /* v2.3.7009: read when the answer is made (a slot's get() may have found
         the cell taken since: sitting 80's job 3, `taken` where it said `nothing`) */
      get why() { return why; },
      /* the touched sectors first, then the player's record, ONE synchronous
         run (handoff rules 7 and 8; the plot turned before it paid) */
      commit: (withPs) => {
        const sectors = new Set();
        for (const c of dirty) sectors.add(spotSector(d, c));
        this._farmHubPut(hub, sectors);
        if (withPs) this._saveRpg(pid, withPs);
      },
      view: (now) => ({ now, long: hub.long, spots: this._farmSpotsMine(hub, pid) }),
      after: () => this._farmSpotsTell(pid, hub, [...dirty].sort((a, b) => a - b)),
    };
  },

  /* ── a character restart (persistence.js _resetCharacterData) ── */

  /* Read (the one await) BEFORE the restart's run of writes, then hand back
     the run's part: that player's plots back to grass, their sectors put in
     the restart's own synchronous run (spec §2), and the others told.  Null
     when there is nothing to give back. */
  async _farmHubForReset(pid) {
    /* v2.3.7009 (sitting 80's job 5): switched off, the town's plots stay as
       they are in storage (the switch's word), and nothing is read */
    if (this._farmSpotsOff()) return null;
    const hub = await this._farmHubEnsure();
    if (!hub.byPid.has(pid)) return null;
    return () => {
      const s = hub.byPid.get(pid);
      if (!s) return;
      const d = wheelTable(hub.long).WHEEL_DIG;
      const cells = [...s].filter((c) => !hub.newer.has(spotSector(d, c))).sort((a, b) => a - b);
      const sectors = new Set();
      for (const c of cells) { this._farmHubSet(hub, c, null); sectors.add(spotSector(d, c)); }
      this._farmHubPut(hub, sectors);
      this._farmSpotsTell(pid, hub, cells);
    };
  },

  /* ── the dev lever (devtools.js _devFarmRipe) ── */

  /* Every planted town plot of this player made ripe NOW, its sectors put,
     the player and the others told.  The count ripened. */
  async _farmSpotsRipe(pid) {
    const hub = await this._farmHubEnsure();
    const s = hub.byPid.get(pid);
    if (!s) return 0;
    const d = wheelTable(hub.long).WHEEL_DIG;
    const now = Date.now();
    const cells = [];
    for (const c of s) {
      const q = hub.cells.get(c);
      if (q && q.s === 'planted' && q.readyAt > now && !hub.newer.has(spotSector(d, c))) { q.readyAt = now; cells.push(c); }
    }
    if (!cells.length) return 0;
    this._farmHubPut(hub, new Set(cells.map((c) => spotSector(d, c))));
    this._farmSend(pid, { now, long: hub.long, spots: this._farmSpotsMine(hub, pid) });
    this._farmSpotsTell(pid, hub, cells.sort((a, b) => a - b));
    return cells.length;
  },
};
