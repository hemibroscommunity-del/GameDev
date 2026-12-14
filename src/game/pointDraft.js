/* v2.3.7241: the order of taps matters. A Body point can empty the
   equipped weapon before the next weapon point is spent. Replay in tap
   order, group only the receipt, and never write to the live player. */
import {
  PROG3, prog3ActiveCat, prog3AtkPts, prog3Pts, prog3FreeBy, prog3FreeCat,
  prog3PoolBy, prog3PoolAny, prog3PoolFor, prog3Shared, prog3StatCap,
} from '../data/prog3.js';

export function firstPointTab(R, requested) {
  if (PROG3.SKILLS.includes(requested)) return requested;
  const held = prog3ActiveCat(R);
  return prog3PoolFor(R, held) ? held : PROG3.SKILLS.find(c => prog3PoolFor(R, c)) || held;
}

export const pointCount = (R, { cat, stat }) => cat ? prog3AtkPts(R, cat, stat) : prog3Pts(R, stat);

/* Mirrors _handleProg3Allocate. A null cat is Body. Selecting a tab
   never changes the hand, even to preview spending from another weapon. */
export function pointSource(R, cat) {
  if (cat && prog3PoolBy(R, cat)) return { kind: 'only', cat };
  if (!cat && prog3Shared(R)) return { kind: 'shared', cat: null };
  const from = cat || prog3FreeCat(R);
  if (from && prog3FreeBy(R, from)) return { kind: 'flex', cat: from };
  return prog3PoolAny(R) ? { kind: 'any', cat: null } : null;
}

export function planPoints(R, changes) {
  const p = R.prog3;
  const copy = { ...p, poolBy: { ...p.poolBy }, freeBy: { ...p.freeBy } };
  const left = { ...R, prog3: copy };
  const rows = new Map();
  const costs = [];
  for (const change of changes) {
    const { stat, cat } = change;
    const source = pointSource(left, cat);
    if (!source || (cat && !PROG3.SKILLS.includes(cat)) ||
        !Object.hasOwn(cat ? PROG3.ATK : PROG3.BODY, stat)) return null;
    const id = (cat || 'shared') + '.' + stat;
    const row = rows.get(id) || { id, stat, cat, before: pointCount(R, change), n: 0, costs: {} };
    if (row.before + row.n >= prog3StatCap(R, stat)) return null;
    if (source.kind === 'flex') {
      copy.free--;
      copy.freeBy[source.cat]--;
    } else if (source.kind === 'shared') copy.shared--;
    else {
      copy.pool--;
      if (source.kind === 'only') copy.poolBy[cat]--;
    }
    const name = source.cat || source.kind;
    row.costs[name] = (row.costs[name] || 0) + 1;
    row.n++;
    rows.set(id, row);
    costs.push(source.kind + '.' + name);
  }
  return { left, rows: Array.from(rows.values()), costs };
}

export function removePoint(changes, target) {
  const i = changes.findLastIndex(c => c.stat === target.stat && c.cat === target.cat);
  return i < 0 ? changes : changes.slice(0, i).concat(changes.slice(i + 1));
}

/* Compare the exact draft displayed with a fresh read at Apply, including
   which weapon pays for each Body point. A changed balance can still be
   used after the player has seen the new price. */
export function samePlan(a, b) {
  return !!a && !!b && a.costs.join() === b.costs.join() && a.rows.length === b.rows.length &&
    a.rows.every((r, i) => r.id === b.rows[i].id && r.before === b.rows[i].before && r.n === b.rows[i].n);
}
