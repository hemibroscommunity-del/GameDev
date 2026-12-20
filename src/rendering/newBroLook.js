/* ═══ v2.3.7165: ?newbro=1, HIS COLOURS (card ART) ═══
 *
 * The owner asked whether the new bro "can be recolored and used with other
 * art traits" (he was drawn in his own colours: newBro.js left the recolour
 * off him), then fed back on the first try: "Black character idle east and
 * southwest has eyes getting recolored. Also spot on south and southwest
 * boot when jogging identified for recoloring when it should just be black
 * outline of boot".  So a player's skin, trousers and boots (the catalogs'
 * targets: playerSkins.js skinTarget, pantsTarget, shoesTarget) are worn by
 * him too, on his run, standing, getting hit, swing and the menus' figure.
 *
 * HOW: every sheet of his is a palette picture (256 colours, the memory
 * law), and tools/art/figure-render/newbro-roles.py gives each of its
 * palette's colours a role offline (keep, skin, trousers, boots, an eye's
 * white: an iris, an outline and his steel kept; ./newBroRoles.js).  A look is the
 * same file with its palette's colours changed, and nothing else: the file
 * is fetched (the one the plain sheet loaded: the browser's copy), its PLTE
 * chunk rewritten (and its check number), and the browser decodes it as any
 * picture, off the page's thread.  No pixel is read or written on the page
 * (the one thread's budget, CLAUDE.md section 7: the palette first).
 *
 * THE MATHS is today's recolour's (playerSkins _retint: a colour's
 * brightness over its role's ref, times the target), so a look's colour
 * lands on him as it lands on today's art; his refs are today's scaled to
 * his own art (newBroRoles.js REFS, measured by the tool).
 *
 * HIS EYES' WHITES (and teeth) are a fifth role: painted warm, a pale orange
 * in the east facing's shade, they read as an orange eye on a dark skin (the
 * owner, after the first fix: "Dark skin east still needs the whites of his
 * eyes fixed").  In any skin but his own they are EYE_WHITE at their own
 * shading (the same maths, REFS.eye); in his own skin, drawn as drawn.
 *
 * A sheet whose palette is not the one the roles were made for (redrawn and
 * the tool not run again: its hash) is drawn as drawn, never recoloured
 * wrong.  A leaf: no renderer, no Pixi (four-lines rule 3).
 */
import { REFS, ROLES } from './newBroRoles.js';
import { timeLimit } from './retryLooks.js';   /* a request that never answers ends (TRAPS §257) */

/** an eye's white in a look whose skin is not his own (the brightest of his whites comes out as this) */
export const EYE_WHITE = Object.freeze([240, 236, 228]);

/** A look's key (its three targets), or null when it is his own colours. */
export function newBroLookKey(skinT, pantsT, shoesT) {
  if (!skinT && !pantsT && !shoesT) return null;
  return [skinT, pantsT, shoesT].map((t) => (t ? t.join(',') : '-')).join('|');
}

/* FNV-1a 32 of bytes [a, b): the tool's plte_hash */
function fnv(bytes, a, b) {
  let h = 0x811c9dc5;
  for (let i = a; i < b; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
  return h;
}
/* the PNG chunk check (CRC-32), over a chunk's type and data */
let _crcTable = null;
function crc32(bytes, a, b) {
  if (!_crcTable) {
    _crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      _crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = a; i < b; i++) c = _crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const u32 = (b, p) => ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;

/** The PNG `buf` of his sheet `sheet` (newBroRoles.js's key: 'run-south',
 *  'portrait/stand-east', ...) in a look: a copy with its palette's
 *  colours of each role taken to that role's target ([r, g, b], or null to
 *  keep it).  Null when the sheet has no roles, its palette is not theirs,
 *  or the file is not a palette PNG: the caller draws it as drawn. */
export function newBroRecolourPng(buf, sheet, skinT, pantsT, shoesT, roles) {
  const row = ROLES[sheet];
  if (!row || !buf) return null;
  const b = new Uint8Array(buf);
  const T = [null, skinT, pantsT, shoesT, skinT && EYE_WHITE], R = [0, REFS.skin, REFS.pants, REFS.boots, REFS.eye];
  for (let p = 8; p + 12 <= b.length;) {
    const len = u32(b, p), d = p + 8;
    const type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    if (type === 'IDAT' || type === 'IEND' || d + len + 4 > b.length) return null;
    if (type === 'PLTE') {
      if (fnv(b, d, d + len) !== row.hash) return null;
      const out = b.slice();
      const n = Math.min(len / 3, row.roles.length);
      for (let i = 0; i < n; i++) {
        const k = row.roles.charCodeAt(i) - 48, t = T[k];
        const o = d + i * 3, lum = 0.299 * b[o] + 0.587 * b[o + 1] + 0.114 * b[o + 2];
        if (t) for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(t[c] * lum / R[k]));
        if (roles) {
          const rgb = (out[o] << 16) | (out[o + 1] << 8) | out[o + 2];
          // A role collision on an especially dark palette must preserve outlines.
          roles.set(rgb, roles.has(rgb) && roles.get(rgb) !== k ? 0 : k);
        }
      }
      const crc = crc32(out, p + 4, d + len);
      out[d + len] = crc >>> 24; out[d + len + 1] = (crc >>> 16) & 255; out[d + len + 2] = (crc >>> 8) & 255; out[d + len + 3] = crc & 255;
      return out;
    }
    p = d + len + 4;
  }
  return null;
}

/* the file's bytes, with a time limit a try and two more tries (TRAPS §257:
   the loading screen waits on yours, so a request that never answers must
   end): null when every try failed, his own colours drawn then.  The file is
   the plain sheet's own (the browser's copy, its loader's retries before it). */
const LOOK_MS = 20000, LOOK_TRIES = 3, LOOK_AGAIN_MS = 2000;
function lookBytes(url, n = 0) {
  return timeLimit(fetch(url), LOOK_MS).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('http ' + r.status))))
    .catch(() => {
      /* v2.3.7165: the next try's promise is handed back, so a loading screen waiting on
         this waits for the retry too (TRAPS §266) */
      if (n + 1 >= LOOK_TRIES) return null;
      return new Promise((res) => setTimeout(res, LOOK_AGAIN_MS * (n + 1))).then(() => lookBytes(url, n + 1));
    });
}
/* a recoloured PNG's own bytes as a picture (a blob URL, let go once decoded) */
function blobImage(png) {
  const u = URL.createObjectURL(new Blob([png], { type: 'image/png' }));
  return new Promise((res) => {
    const im = new Image();
    const finish = (result) => {
      im.onload = im.onerror = null;
      URL.revokeObjectURL(u);
      res(result);
    };
    im.onload = () => finish(im);
    im.onerror = () => finish(null);
    im.src = u;
  });
}

/** His sheet at `url` in a look, decoded: a promise of an Image, or of null
 *  (drawn as drawn: no roles, another palette, the file not got). */
export function newBroLookImage(url, sheet, skinT, pantsT, shoesT, roles) {
  if ((!roles && !newBroLookKey(skinT, pantsT, shoesT)) || !ROLES[sheet]) return Promise.resolve(null);
  return lookBytes(url).then((buf) => {
    const png = buf && newBroRecolourPng(buf, sheet, skinT, pantsT, shoesT, roles);
    return png ? blobImage(png) : null;
  }).catch(() => null);
}

/* ═══ HOW MANY LOOKS ARE KEPT (the memory law: a cache has a cap) ═══
   A look's sheets are a few MB on the graphics chip (his run, standing,
   getting hit and swing, five facings each).  A look is held while it is
   drawn: each draw asks for it, every frame (newBroLookAsk), yours behind
   the loading screen first.  Past LOOK_CAP looks, a new one takes the place
   of the look asked for longest ago, if that was over LOOK_IDLE_MS ago (a
   look you tried on in the wardrobe, a player gone: drawn by nobody, so no
   sprite shown holds its frames), its sheets freed (each loader's drop);
   else the new one is drawn in his own colours until one is.  Townsfolk are never recoloured
   (playerSkins getBodyFrame: their twenty-odd looks would be 40 MB): they
   walk in his own colours. */
export const LOOK_CAP = 6;
export const LOOK_IDLE_MS = 2000;
const _slots = new Map();   /* look key -> { asked: ms, drops: [fn] } */
const _onNew = [];
const _now = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now());
/** A look asked for by a draw (or the loading screen): its slot (stamped
 *  now), made if there is room or an idle look to free; null: drawn in his
 *  own colours.  A new slot is handed to every loader (newBroLookOnNew). */
export function newBroLookAsk(key, skinT, pantsT, shoesT, now = _now(), detail) {
  if (!key) return null;
  let slot = _slots.get(key);
  if (slot) { slot.asked = now; return slot; }
  if (_slots.size >= LOOK_CAP) {
    let old = null, oldAt = Infinity;
    for (const [k, v] of _slots) if (v.asked < oldAt) { old = k; oldAt = v.asked; }
    if (!(now - oldAt > LOOK_IDLE_MS)) return null;
    newBroLookDrop(old);
  }
  slot = { asked: now, drops: [] };
  _slots.set(key, slot);
  for (const fn of _onNew) { try { fn(key, skinT, pantsT, shoesT, detail); } catch (e) { /* one loader's fault is its own */ } }
  return slot;
}
/** Is the look still held? (an answer arriving after it was dropped frees itself) */
export const newBroLookHeld = (key, slot) => !!slot && _slots.get(key) === slot;
/** Free a look's sheets now (each loader's drop) and its place. */
export function newBroLookDrop(key) {
  const slot = _slots.get(key);
  if (!slot) return;
  _slots.delete(key);
  for (const fn of slot.drops) { try { fn(); } catch (e) { /* freed */ } }
}
/** A loader told of each new look (its sheets to load, a drop on the slot). */
export function newBroLookOnNew(fn) { if (!_onNew.includes(fn)) _onNew.push(fn); }
/** QA: the looks held (key, ms since asked). */
export const newBroLooksHeld = () => [..._slots].map(([k, v]) => [k, Math.round(_now() - v.asked)]);

/* the menus' figure: its look's pictures, the last few kept (a canvas
   draws them; the creator's picker walks through looks) */
const MENU_KEEP = 10;
const _menu = new Map();
/** The menus' copy of his standing in a look (as newBroLookImage), the
 *  last MENU_KEEP kept. */
export const menuRoles = new WeakMap();
export function newBroMenuImage(url, sheet, skinT, pantsT, shoesT) {
  const key = url + '#' + newBroLookKey(skinT, pantsT, shoesT);
  let p = _menu.get(key);
  if (p) _menu.delete(key);
  else {
    const roles = sheet.startsWith('portrait/') ? new Map() : null;
    p = newBroLookImage(url, sheet, skinT, pantsT, shoesT, roles).then((img) => {
      if (img && roles) menuRoles.set(img, roles);
      return img;
    });
  }
  _menu.set(key, p);
  while (_menu.size > MENU_KEEP) _menu.delete(_menu.keys().next().value);
  return p;
}
