/* v2.3.6997: a review correlates exactly two requests. Never retry a
   spend on a timeout, and never consume a late preview as a receipt. */
import { act } from './actions.js';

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
    const timer = setTimeout(() => finish({ status: 'timeout' }), 6000);
    waiting.set(id, { finish, confirm });
    try {
      if (act('prog3_allocate', { review }) === false) finish({ status: 'offline' });
    } catch { finish({ status: 'offline' }); }
  });
}
export function receivePointReview(response) {
  const pending = waiting.get(response.id);
  if (!pending || (pending.confirm && response.status === 'ready') ||
      (!pending.confirm && response.status === 'spent')) return;
  pending.finish(response);
}
