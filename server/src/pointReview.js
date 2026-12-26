/* v2.3.6997: Only the session that previewed a build can spend that exact draft.
   The memo contains requests, never player objects, and dies on reconnect. */
import { sheetFingerprint } from './sheet.js';
import { PROG3 } from './prog3.js';

const drafts = new WeakMap();
const style = { sword: 'melee', bow: 'bow', staff: 'magic' };
const pace = { BURST: 6, REFILL_MS: 500 };
const validId = n => Number.isSafeInteger(n) && n > 0;

function current(room, ps) {
  const p = ps.prog3;
  return JSON.stringify([sheetFingerprint(ps), ps.activeSlot, p.pool, p.poolBy,
    p.shared, p.free, p.freeBy, room._partnerBarsKey(ps), room._sheetOn()]);
}

/* Leave XP, equipment, the live skill records and unrelated player state
   alone. Each request is replayed on today's build, including at Confirm. */
function project(room, ps, steps) {
  const p = ps.prog3;
  const atk = { ...p.atk };
  for (const cat of PROG3.SKILLS) atk[cat] = { ...atk[cat] };
  const copy = { ...ps, prog3: { ...p, alloc: { ...p.alloc }, atk,
    poolBy: { ...p.poolBy }, freeBy: { ...p.freeBy } } };
  for (const step of steps) if (!room._placeProg3Point(copy, step.stat, step.cat)) return null;
  return copy;
}

function ratings(room, ps, projected, cat) {
  if (!room._sheetOn()) return null;
  const before = room._sheetFor(ps)?.[style[cat]];
  const after = room._sheetFor(projected)?.[style[cat]];
  if (!before?.elo || !after?.elo) return null;
  return { elo: after.elo - before.elo, atk: after.atk - before.atk, def: after.def - before.def };
}

export const pointReviewMethods = {
  _reviewPoints(session, ps, request) {
    const ws = this._wsBySessionId(session.id);
    if (!ws || !validId(request.id)) return;
    const { id } = request;
    const reply = (result, delta) => this._send(ws, { type: 'prog3_allocated',
      payload: { review: { id, result, delta } } });
    const refuse = () => {
      this._refusalEcho(session, ['prog3']);
      reply('changed');
    };
    const old = drafts.get(session);
    if (request.confirm === true) {
      if (!old || old.id !== id) return refuse();
      drafts.delete(session);
      if (old.expires < Date.now() || old.build !== current(this, ps)) return refuse();
      const after = project(this, ps, old.steps);
      if (!after || JSON.stringify(ratings(this, ps, after, old.cat)) !== old.ratings) return refuse();
      // Synchronous validation of the entire draft succeeded. Preserve
      // live object identity and apply through the original points door.
      for (const step of old.steps) this._placeProg3Point(ps, step.stat, step.cat);
      this._prog3Recompute(ps);
      this._saveRpg(session.id, ps);
      this._sendPlayerState(ws, session.id);
      return reply('spent');
    }
    const { cat, stats } = request;
    if (request.confirm !== false || !PROG3.SKILLS.includes(cat) ||
        !Array.isArray(stats) || !stats.length || stats.length > 100) return reply('invalid');
    if (!this._paceTake('pointReview', session.id, pace)) return reply('busy');
    drafts.delete(session);
    const steps = [];
    for (const stat of stats) {
      if (typeof stat !== 'string' || stat.length > 16) return reply('invalid');
      if (Object.hasOwn(PROG3.ATK, stat)) steps.push({ stat, cat });
      else if (Object.hasOwn(PROG3.BODY, stat)) steps.push({ stat, cat: null });
      else return reply('invalid');
    }
    const after = project(this, ps, steps);
    if (!after) return refuse();
    const delta = ratings(this, ps, after, cat);
    drafts.set(session, { id, steps, cat, build: current(this, ps),
      ratings: JSON.stringify(delta), expires: Date.now() + 120000 });
    reply('ready', delta);
  },
};
