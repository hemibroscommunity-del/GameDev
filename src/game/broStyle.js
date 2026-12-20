// v2.3.7429: one display preference for this device. A style switch must
// never overwrite a saved Bro, send a cosmetic change, or reset a dye.
const KEY = 'bt_bro_style';
const listeners = new Set();
let style = 'default';
try {
  if (localStorage.getItem(KEY) === 'classic') style = 'classic';
} catch { /* Safari can disable storage. Keep this page's choice. */ }

export function getBroStyle() { return style; }
export function setBroStyle(next) {
  if ((next !== 'default' && next !== 'classic') || next === style) return style;
  style = next;
  try { localStorage.setItem(KEY, next); } catch { /* session only */ }
  for (const notify of listeners) notify();
  return style;
}
export function onBroStyleChange(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

// A running game holds a complete set of fitted sheets. A style change
// takes effect together at the next join, never halfway through a frame.
let rejoin = null;
export function bindStyleRejoin(fn) {
  rejoin = fn;
  return () => { if (rejoin === fn) rejoin = null; };
}
export function styleStored() {
  try { return localStorage.getItem(KEY) === style; } catch { return false; }
}
export function rejoinForStyle(apply = false) {
  if (!rejoin || !styleStored()) return false;
  try { return rejoin(apply); } catch { return false; }
}
