/* v2.3.7386: pub/sub bus for the brief skippable gesture combat tutorial.
   Matches controlsTutorialBus / infoPopupBus house pattern. */

const SEEN_KEY = 'bt_gesture_tut_v1';

let _open = false;
let _onClose = null;
const listeners = new Set();
const emit = () => { for (const fn of listeners) fn(); };

function hasSeen() {
  try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (_e) { return false; }
}
function markSeen() {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch (_e) {}
}

export const gestureTutorialBus = {
  open(opts) {
    _onClose = opts && typeof opts.onClose === 'function' ? opts.onClose : null;
    _open = true;
    emit();
  },
  close(opts) {
    const wasOpen = _open;
    const cb = _onClose;
    _open = false;
    _onClose = null;
    if (!opts || opts.markSeen !== false) markSeen();
    emit();
    if (wasOpen && cb) { try { cb(); } catch (_e) {} }
  },
  isOpen() { return _open; },
  hasSeen,
  markSeen,
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

try {
  if (typeof window !== 'undefined') window.__btGestureTut = gestureTutorialBus;
} catch (_e) {}
