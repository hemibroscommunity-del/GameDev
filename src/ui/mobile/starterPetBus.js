/* v2.3.7386: pub/sub bus for the 8-element Lv 1 starter pet picker modal. */

let _open = null;
const listeners = new Set();
const emit = () => { for (const fn of listeners) fn(); };

export const starterPetBus = {
  open(S) { _open = S || true; emit(); },
  close() { _open = null; emit(); },
  isOpen() { return !!_open; },
  state() { return _open && typeof _open === 'object' ? _open : null; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

try {
  if (typeof window !== 'undefined') window.__btStarterPet = starterPetBus;
} catch (_e) {}
