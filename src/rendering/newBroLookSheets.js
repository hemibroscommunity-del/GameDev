/* ═══ v2.3.7165: ?newbro=1, HIS SHEETS IN A PLAYER'S LOOK (card ART) ═══
 *
 * His run, standing and getting hit in a player's skin, trousers and boots
 * (./newBroLook.js: the same file, its palette changed), each made into
 * frames by the plain sheet's own steps (playerSprites.js framesOf), held
 * while the look is drawn and freed when newBroLook.js lets it go (its cap:
 * a look nobody drew for LOOK_IDLE_MS, its drop).  Until a look's sheet is
 * in, his own colours are drawn (getNewBroLookFrame); yours is asked behind
 * the loading screen (playerSkins preloadBodyAll, the preload law).  Asked
 * for players only (playerSkins getBodyFrame: townsfolk keep his colours).
 * Its own file, not playerSprites.js: the player's own sheets there are kept
 * for the page's life (TRAPS §49's census), these are let go.
 */
import { NEWBRO, newBroPose, newBroUrl } from './newBro.js';
import { getFrame, framesOf, SPRITE_VERSION } from './playerSprites.js';
import { newBroLookImage, newBroLookAsk, newBroLookHeld } from './newBroLook.js';
import { releaseFrames } from './releaseCanvasTexture.js';

/* his drawn sheets: the poses and the five drawn facings (the rest mirrors) */
const POSES = Object.freeze(['stand', 'jog', 'hit']);
const DIRS = Object.freeze(['east', 'north', 'northeast', 'south', 'southwest']);
const _looks = new Map();   /* look key -> { sheets: { 'pose-dir': frames | null }, done: promise } */

function _loadLook(key, skinT, pantsT, shoesT) {
  const slot = newBroLookAsk(key, skinT, pantsT, shoesT);
  if (!slot) return null;
  let L = _looks.get(key);
  if (L) return L;
  L = { sheets: Object.create(null), done: null };
  _looks.set(key, L);
  slot.drops.push(() => {
    if (_looks.get(key) === L) _looks.delete(key);
    for (const k of Object.keys(L.sheets)) releaseFrames(L.sheets[k]);
    L.sheets = Object.create(null);
  });
  const tasks = [];
  for (const pose of POSES) {
    if (!newBroPose(pose)) continue;
    for (const dir of DIRS) {
      const path = newBroUrl(pose, dir), sheet = path.replace(/^.*\/newbro\//, '').replace(/\.png$/, '');
      tasks.push(newBroLookImage(`${path}?v=${SPRITE_VERSION}`, sheet, skinT, pantsT, shoesT).then((img) => {
        const out = img ? framesOf(img, pose, dir) : null;
        if (out && !newBroLookHeld(key, slot)) { releaseFrames(out); return; }   /* dropped while it loaded */
        if (out) for (const t of out) t._btNewBroLook = key;   /* QA: the look on the body (mp-newbrolook) */
        L.sheets[pose + '-' + dir] = out;
      }).catch(() => {}));
    }
  }
  L.done = Promise.all(tasks);
  return L;
}

/** Load his drawn sheets in a look (targets [r, g, b] or null; `key`
 *  newBroLookKey's): the promise ends when every sheet is in or given up
 *  (his own colours drawn for it), at once for his own colours or no room. */
export function loadNewBroLook(key, skinT, pantsT, shoesT) {
  const L = NEWBRO && key ? _loadLook(key, skinT, pantsT, shoesT) : null;
  return L ? L.done : Promise.resolve();
}

/** His frame in a look (playerSkins getBodyFrame, a player's): the look's
 *  when in, else his own colours (getFrame). */
export function getNewBroLookFrame(key, skinT, pantsT, shoesT, pose, dir, frameIdx) {
  const L = _loadLook(key, skinT, pantsT, shoesT), set = L && L.sheets[pose + '-' + dir];
  if (!set || !set.length) return getFrame(pose, dir, frameIdx);
  return set[((frameIdx % set.length) + set.length) % set.length];
}

/* QA (mp-newbrolook): the looks held, their sheets and MB on the graphics
   chip (read off the sources' sizes, no pixel read).  Never called by the game. */
if (typeof window !== 'undefined') {
  window.__btNewBroLooks = () => [..._looks].map(([key, L]) => {
    const srcs = new Set(Object.values(L.sheets).filter((f) => f && f[0]).map((f) => f[0].source));
    let bytes = 0;
    for (const s of srcs) bytes += s.width * s.height * 4 * (s.autoGenerateMipmaps ? 4 / 3 : 1);
    return { key, sheets: srcs.size, mb: +(bytes / 1048576).toFixed(2) };
  });
}
