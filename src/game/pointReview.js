/* v2.3.6997: a review correlates exactly two requests. Never retry a
   spend on a timeout, and never consume a late preview as a receipt. */
import { act } from './actions.js';
import { stampPoints } from './sixPoints.js';

let serial = Date.now();
const waiting = new Map();
export function askPointReview(cat, changes, ticket) {
  const confirm = ticket != null;
  const id = confirm ? ticket : ++serial;
  const review = confirm ? { id, confirm } : { id, confirm, cat, stats: changes.map(c => c.stat) };
  return new Promise(resolve => {
    const finish = response => {
      clearTimeout(timer);
      waiting.delete(id);
      resolve(response);
    };
    const timer = setTimeout(() => finish({ result: 'timeout' }), 6000);
    waiting.set(id, { finish, confirm });
    try {
      if (act('prog3_allocate', { review }) === false) finish({ result: 'offline' });
    } catch { finish({ result: 'offline' }); }
  });
}
export function receivePointReview(response) {
  const pending = waiting.get(response.id);
  if (!pending || (pending.confirm && response.result === 'ready') ||
      (!pending.confirm && response.result === 'spent')) return;
  pending.finish(response);
}

/* Return true for confirmed spending only, so a preview never plays
   the spend chime. Older workers send each allocation separately. */
export function applyPointReply(build, payload) {
  if (payload.review) {
    receivePointReview(payload.review);
    return payload.review.result === 'spent';
  }
  const { stat, pts, cat } = payload;
  if (!stat) return false;
  if (typeof pts === 'number') {
    if (typeof cat === 'string' && cat) {
      if (!build.atk || typeof build.atk !== 'object') build.atk = {};
      if (!build.atk[cat]) build.atk[cat] = {};
      build.atk[cat][stat] = pts;
    } else if (build.alloc) build.alloc[stat] = pts;
  }
  stampPoints(build, payload, false);
  return true;
}
