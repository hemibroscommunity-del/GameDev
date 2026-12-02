/* ═══ v2.3.7020: THE SPRINT'S OWN POOL (card SPR, PR 1) ═══
 *
 * The owner, 2026-12-02: "Maybe a dedicated sprint resource pool could work ?
 * Automatic running that way wouldn't be terrible but I'd like other
 * convenient options too"; to the orchestrator's reading (a pool of its own,
 * about 6 s of running when full, refilling in about 6 s starting a second
 * after you ease off, a quarter back before a sprint that ran it dry starts
 * again, stamina left for blocking and dodging): "Go on both".
 *
 * WHAT IT IS.  A sprint no longer spends STAMINA (the bar a player blocks
 * and dodges with): it spends this pool, which is the sprint's alone.  The
 * worker is its authority, as it is stamina's: sprint.js still decides which
 * move is a sprint step and how long the player ran through it
 * (`_sprintBill`'s milliseconds); with the pool on, those milliseconds come
 * off the pool here instead of stamina off the bar, and the sprint holds
 * stamina's regen off no longer (sprint.js `_sprintHoldsRegen`).  The
 * sprint's speed (SPRINT.MULT), its bound, its grace and everything that
 * reads "is sprinting" (the tick's `spr`, a jump's bigger flips) are as they
 * were.
 *
 * THE NUMBERS are ONE table, SPRINT_POOL below -- MIRROR: src/game/sprint.js
 * SPRINT_POOL (mirror-audit.test.mjs pins every pair).  In milliseconds of
 * sprint: FULL_MS of running when full; empty to full in REFILL_MS; the
 * refill starts WAIT_MS after the sprint's last step; a pool that ran EMPTY
 * starts a sprint again only once it is back to RESTART of full (no
 * start-stop stutter at the bottom), and any amount starts one otherwise; a
 * sprint under way runs to zero.
 *
 * ONE PHASE, ONE FUNCTION (CLAUDE.md section 5).  `ps._poolPhase` is
 * 'ready' (full), 'draining' (a sprint step within WAIT_MS), 'spent' (ran
 * empty, under RESTART) or 'refilling'; only `_poolTo` writes it (the phase
 * table's `sprintpool` row; sprint-pool.test §9 fails a second writer).  The
 * pool's value is `ps._poolMs` at `ps._poolAt` (the last step it paid for),
 * and its refill since is worked out when it is asked (`_poolNow`), never on
 * a timer: nothing runs while a player stands, walks or sprints (handoff
 * rule 12: no alarms).  The phone's move never names the pool or the phase:
 * its `sp: 1` stays a REQUEST, and a forged field on the move is never read.
 *
 * THE WIRE, THE CHEAPEST HONEST WAY.  The phone PREDICTS the pool from the
 * mirrored table (src/game/sprint.js), as it predicted the stamina drain, so
 * standing, walking and sprinting add NO message and NO write:
 *   - `state_sync.sprintPool` {ms, ph, w} only when the pool is not full (a
 *     body taken back mid-fight, bodytake.js / linger.js, keeps its player
 *     state, and its pool with it); absent, the phone's pool is full;
 *   - `sprint_pool` {ms, ph, w}, the CORRECTION: only when a move marked
 *     `sp: 1` is refused a sprint step for the pool alone -- the phone
 *     believed it had some and the worker says it has not -- ONCE for each
 *     time the pool runs empty (`_poolSay`: keyed to the step that emptied
 *     it, never a clock on the player, TRAPS §276).  An honest phone, whose prediction tracks the
 *     worker's, hears it about never.
 *   `w` is how long until the refill starts (WAIT_MS less the time since the
 *   last step), so the phone's refill starts when the worker's does.
 *
 * NOTHING IS SAVED (handoff rules 1 and 11).  The pool refills in seconds;
 * every join makes the player state afresh (join.js), so a rejoin is a full
 * pool, and a worker restart forgetting it is correct.  Not in the rpg blob,
 * no storage key, no `_regenDirty`, no player_state flush.
 *
 * NOT AN HONESTY CHECK (CLAUDE.md section 5, test mode).  The pool is a rule
 * of play, as stamina is: it decides how long a sprint lasts, not whether the
 * phone told the truth.  A test-mode character's moves are already taken
 * where its phone says (testmode.js, movement.js), so it asks nothing of
 * `_testMode`.
 *
 * DEPLOY ORDER (rule 19).  `caps.sprintpool` (join.js, its own line): the
 * phone predicts the pool, and stops predicting a stamina drain, only against
 * a worker that says it; an old worker bills stamina and the phone predicts
 * that, as before.  An old phone against this worker predicts a stamina drain
 * the worker no longer makes; the worker's player_state (stamina unchanged)
 * corrects the bar, and its sprint runs on the pool.
 * KILL SWITCH: `sprintpool: false` in the live flags -- a sprint bills
 * stamina exactly as before this change (sprint.js) and the cap goes; the
 * `sprint: false` switch still turns the sprint off whole.
 */

export const SPRINT_POOL = Object.freeze({
  /* milliseconds of sprint in a full pool -- MIRROR: src/game/sprint.js */
  FULL_MS: 6000,
  /* empty to full, once it refills -- MIRROR */
  REFILL_MS: 6000,
  /* the refill starts this long after the sprint's last step -- MIRROR */
  WAIT_MS: 1000,
  /* a pool that ran empty starts a sprint again at this share of full -- MIRROR */
  RESTART: 0.25,
  /* the phase's states, in the order a sprint goes through them */
  PHASES: Object.freeze(['ready', 'draining', 'spent', 'refilling']),
});

const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/* The pool at `now`, from its value `ms` at `at` (the last step it paid for)
   and its phase -- pure, the same arithmetic as src/game/sprint.js
   poolAt (sprint-pool.test §8 plays both against each other).  Returns
   { ms, ph }: the refill since, and the phase it is in now. */
export function poolAt(ph, ms, at, now) {
  const P = SPRINT_POOL;
  const base = typeof ms === 'number' && Number.isFinite(ms) ? Math.max(0, Math.min(P.FULL_MS, ms)) : P.FULL_MS;
  if (!ph || ph === 'ready') return { ms: P.FULL_MS, ph: 'ready' };
  const since = typeof at === 'number' && Number.isFinite(at) ? Math.max(0, now - at) : Infinity;
  const fill = since > P.WAIT_MS ? (since - P.WAIT_MS) * (P.FULL_MS / P.REFILL_MS) : 0;
  const cur = Math.min(P.FULL_MS, base + fill);
  if (cur >= P.FULL_MS) return { ms: P.FULL_MS, ph: 'ready' };
  if (ph === 'spent' && cur < P.FULL_MS * P.RESTART) return { ms: cur, ph: 'spent' };
  if (ph === 'draining' && since <= P.WAIT_MS) return { ms: cur, ph: 'draining' };
  return { ms: cur, ph: 'refilling' };
}

export const sprintPoolMethods = {
  /* `sprintpool: false` in the live flags: the sprint bills stamina as it
     did before (lower case, TRAPS §117).  Off with the sprint too. */
  _sprintPoolOn() {
    const f = this._liveFlags;
    if (own(f, 'sprintpool') && !f.sprintpool) return false;
    return !(typeof this._sprintOff === 'function' && this._sprintOff());
  },

  /* THE ONE WRITER of `ps._poolPhase` (the phase table's `sprintpool` row) */
  _poolTo(ps, ph) {
    if (!ps || SPRINT_POOL.PHASES.indexOf(ph) < 0) return false;
    if (ps._poolPhase === ph) return false;
    ps._poolPhase = ph;
    return true;
  },

  /* The pool now: its refill since the last step worked out, and the phase
     moved on to match (spent -> refilling at RESTART, draining -> refilling
     after WAIT_MS, refilling -> ready at full).  The value is left where it
     was paid down to (`_poolMs` at `_poolAt`): only a step moves it. */
  _poolNow(ps, now) {
    const t = typeof now === 'number' ? now : Date.now();
    const p = poolAt(ps && ps._poolPhase, ps && ps._poolMs, ps && ps._poolAt, t);
    if (ps) {
      if (p.ph === 'ready') { ps._poolMs = SPRINT_POOL.FULL_MS; ps._poolAt = 0; }
      this._poolTo(ps, p.ph);
    }
    return p;
  },

  /* May a sprint step be paid from the pool?  A pool that ran empty waits
     for RESTART; otherwise any amount starts one, and one under way runs to
     zero. */
  _poolAllows(ps, now) {
    const p = this._poolNow(ps, now);
    return p.ph !== 'spent' && p.ms > 0;
  },

  /* A sprint step ran `ms` (sprint.js _sprintBill, at most STEP_MAX_MS; 0 on
     a run's first step, which still marks the sprint as under way): off the
     pool, the refill's wait begun again.  No stamina, no message, no write. */
  _poolDrain(ps, ms, now) {
    if (!ps) return;
    const p = this._poolNow(ps, now);
    const left = Math.max(0, p.ms - Math.max(0, Number(ms) || 0));
    ps._poolMs = left;
    ps._poolAt = now;
    this._poolTo(ps, left <= 0 ? 'spent' : 'draining');
  },

  /* What the phone is told: the pool, its phase, and how long until its
     refill starts.  null when it is full (absent means full). */
  _poolWire(ps, now) {
    if (!ps || !this._sprintPoolOn()) return null;
    const p = this._poolNow(ps, now);
    if (p.ph === 'ready') return null;
    const since = typeof ps._poolAt === 'number' ? Math.max(0, now - ps._poolAt) : SPRINT_POOL.WAIT_MS;
    return { ms: Math.round(p.ms), ph: p.ph, w: Math.max(0, Math.round(SPRINT_POOL.WAIT_MS - since)) };
  },

  /* THE CORRECTION: a marked move refused a sprint step for the pool alone.
     Once for each time the pool ran empty -- `_poolSaidFor` is the step that
     emptied it (`_poolAt`), so a phone that keeps marking its moves while
     spent hears it once, and the next empty pool may be said again; to that
     player's socket only.  Not a clock on the player (TRAPS §276: a pace
     stamped on ps lasts one connection) -- and a join makes the pool full. */
  _poolSay(ps, pid, now) {
    if (!ps || !pid) return false;
    if (ps._poolSaidFor === ps._poolAt) return false;
    const payload = this._poolWire(ps, now) || { ms: SPRINT_POOL.FULL_MS, ph: 'ready', w: 0 };
    if (typeof this._wsBySessionId !== 'function') return false;
    const ws = this._wsBySessionId(pid);
    if (!ws) return false;
    ps._poolSaidFor = ps._poolAt;
    try { this._send(ws, { type: 'sprint_pool', payload }); } catch (e) { return false; /* the phone's own prediction stands */ }
    return true;
  },
};
