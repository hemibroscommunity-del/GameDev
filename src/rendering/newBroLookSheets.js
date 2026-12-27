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
import { detailBody } from './newBroDetails.js';
import { NEWBRO, newBroPose, newBroUrl, NEWBRO_RUN_REVISION } from './newBro.js';
import { getFrame, framesOf, SPRITE_VERSION } from './playerSprites.js';
import { newBroLookImage, newBroLookAsk, newBroLookHeld } from './newBroLook.js';
import { releaseFrames } from './releaseCanvasTexture.js';
import { FACINGS as HIT_FACINGS } from './newBroHit.js';
import { FACINGS as GEAR_FACINGS, RUN_FACINGS as GEAR_RUN_FACINGS } from './newBroGear.js';   /* v2.3.7165: his arms over his plate (standing; and running) */

/* his drawn sheets: the poses and the five drawn facings (the rest mirrors) */
const POSES = Object.freeze(['stand', 'jog', 'hit']);
const DIRS = Object.freeze(['east', 'north', 'northeast', 'south', 'southwest']);
const _looks = new Map();   /* look key -> { sheets: { 'pose-dir': frames | null }, done: promise } */

// v2.3.7090: pre-flip ink for the three sheets shown both ways. Reuse
// their decoded pixels, arms and palette. A blank or failed variant
// must leave the ordinary body available on the first turn.
function bodyFrames(img, roles, pose, dir, detail, art, key) {
  const body = detail ? detailBody(img, roles, pose, dir, { ...detail, art }) : img;
  try {
    const out = framesOf(body, pose, dir, { requireInk: true });
    if (out) for (const t of out) t._btNewBroLook = key;
    return out;
  } finally {
    if (body && body !== img) body.width = 0;
  }
}

function _loadLook(key, skinT, pantsT, shoesT, detail) {
  const slot = newBroLookAsk(key, skinT, pantsT, shoesT, undefined, detail);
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
      const roles = detail ? new Map() : null;
      tasks.push(newBroLookImage(`${path}?v=${SPRITE_VERSION}${pose === 'jog' ? NEWBRO_RUN_REVISION : ''}`, sheet, skinT, pantsT, shoesT, roles).then((img) => {
        if (!img || !newBroLookHeld(key, slot)) return;
        const id = pose + '-' + dir, art = detail?.forDir(dir);
        L.sheets[id] = bodyFrames(img, roles, pose, dir, detail, art, key);
        if (art && detail.mirrorDirs?.includes(dir)) {
          L.sheets[id + '-mirror'] = bodyFrames(img, roles, pose, dir, detail, { ...art, mirror: true }, key);
        }
      }).catch(() => {}));
    }
  }
  /* v2.3.7165: his arms over his plate (newBroGearSheets.js newBroArmsFrame; the
     owner: "Arms look too skinny"), in the look's skin as his body: five small
     pieces a look, held and let go with it */
  for (const dir of GEAR_FACINGS.arms || []) {
    const path = `/sprites/newbro/gear/arms/${dir}.png`;
    tasks.push(newBroLookImage(`${path}?v=${SPRITE_VERSION}`, `gear/arms/${dir}`, skinT, pantsT, shoesT).then((img) => {
      const t = img ? framesOf(img, 'stand', dir)[0] : null;
      if (!t) return;
      if (!newBroLookHeld(key, slot)) { releaseFrames([t]); return; }   /* dropped while it loaded */
      delete t._btNewBro;   /* framesOf marks his body's frames: this is a piece over it */
      t._btNewBroGear = 'arms-' + dir;   /* QA: the piece drawn (mp-newbro) */
      t._btNewBroLook = key;
      L.sheets['arms-' + dir] = [t];
    }).catch(() => {}));
  }
  /* Moving arms keep their own skin palette across every run and hit frame. */
  const motions = [['run', 'jog', GEAR_RUN_FACINGS.arms || []], ['hit', 'hit', HIT_FACINGS]];
  for (const [motion, pose, dirs] of motions) for (const dir of dirs) {
    const id = motion + '-' + dir;
    const path = `/sprites/newbro/gear/arms/${id}.png`;
    tasks.push(newBroLookImage(`${path}?v=${SPRITE_VERSION}${motion === 'run' ? NEWBRO_RUN_REVISION : ''}`, `gear/arms/${id}`, skinT, pantsT, shoesT).then((img) => {
      const out = img ? framesOf(img, pose, dir) : null;
      if (!out || !out.length) return;
      if (!newBroLookHeld(key, slot)) { releaseFrames(out); return; }   /* dropped while it loaded */
      out.forEach((t, i) => {
        delete t._btNewBro;
        t._btNewBroGear = 'arms-' + id + '-' + i;   /* QA: the piece and its frame (mp-newbro) */
        t._btNewBroLook = key;
      });
      L.sheets['arms-' + id] = out;
    }).catch(() => {}));
  }
  L.done = Promise.all(tasks);
  return L;
}

/** His arms over his plate in a look (newBroGearSheets.js newBroArmsFrame): the
 *  look's piece when in, else null (his own colours' drawn).  Never asks for the
 *  look: his body's frame does, every frame it is drawn. */
export function getNewBroLookArms(key, dir, i = 0) {
  const L = _looks.get(key), set = L && L.sheets['arms-' + dir];   /* v2.3.7165: 'run-<dir>' and its frame `i` on his run */
  return set && set[i] ? set[i] : null;
}

/** Load his drawn sheets in a look (targets [r, g, b] or null; `key`
 *  newBroLookKey's): the promise ends when every sheet is in or given up
 *  (his own colours drawn for it), at once for his own colours or no room. */
export function loadNewBroLook(key, skinT, pantsT, shoesT, detail) {
  const L = NEWBRO && key ? _loadLook(key, skinT, pantsT, shoesT, detail) : null;
  return L ? L.done : Promise.resolve();
}

/** His frame in a look (playerSkins getBodyFrame, a player's): the look's
 *  when in, else his own colours (getFrame). */
export function getNewBroLookFrame(key, skinT, pantsT, shoesT, pose, dir, frameIdx, detail, mirror) {
  const L = _loadLook(key, skinT, pantsT, shoesT, detail), id = pose + '-' + dir;
  const set = L && ((mirror && L.sheets[id + '-mirror']) || L.sheets[id]);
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
