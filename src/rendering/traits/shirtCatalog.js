// A single pose-specific garment carries the selected fabric, dye and custom print.
import { shirtStyles, shirtStyle } from './shirtStyles.js';
export const SHIRT_CATALOG = [
  { id: 'none', name: 'None' },
  { id: 'tshirt', name: 'T-Shirt' },
  ...shirtStyles,
];

const STORAGE_KEY = 'bt-shirt';
let _active = 'none';
try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
  if (saved) _active = saved;
} catch (e) { /* localStorage unavailable */ }

const _listeners = new Set();
// Unequipping in Gear is temporary. A creator selection or a character
// restore (even another 'none') clears this character's remembered outfit.
let removedStyle = null;
export function setShirtWorn(on) {
  const previous = shirtStyle(_active);
  setShirt(on ? removedStyle || previous || 'tshirt' : 'none');
  if (!on) removedStyle = previous;
}

/** Currently selected shirt id ('none' = bare torso). */
export function getShirt() { return _active; }

/** Set + persist the active shirt.  Notifies the renderer.  No-op if same. */
export function setShirt(id) {
  removedStyle = null;
  if (id === _active) return;
  _active = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* ignore */ }
  _listeners.forEach(fn => { try { fn(id); } catch (e) { /* ignore */ } });
}

/** Subscribe to selection changes.  Returns an unsubscribe fn. */
export function onShirtChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

/* v2.3.3580: for tools/qa/npc-looks.mjs, which dresses a bro in each townsperson's creator look (as __btSetHair) */
if (typeof window !== 'undefined') window.__btSetShirt = setShirt;
