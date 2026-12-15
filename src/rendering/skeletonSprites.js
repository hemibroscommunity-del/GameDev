/* Skeleton variant sprite loader -- the post-transform form of the
 * mummy.  Skeletons appear at runtime when a mummy's HP drops below
 * its transform threshold (see MONSTER_VARIANTS.mummy.transformAt).
 *
 * Directional run strips (per-facing strip of 8 x 256 px frames):
 *   run-{s,w,nw,n,sw}.png  -- 5 source directions
 *
 * The user-uploaded set covers the LEFT half of the compass; right
 * facings (e, ne, se) are produced by mirror=true off the left-side
 * art at lookup time.
 */

import { Texture } from 'pixi.js';

import { loadTrackedStrip, unloadBundle } from './zoneTextures.js'; /* v2.3.2272: zone art must be releasable */
const FRAME_W = 256;
const FRAME_H = 256;
const SPRITE_VERSION = '2.3.63';

const RUN_DIRS = ['s', 'w', 'nw', 'n', 'sw'];
const DEATH_FRAMES_EXPECTED = 16;

/* Run set covers s / w / nw / n / sw -- mirror w for e, nw for ne,
   sw for se. */
const RUN_MAP = {
  south:     { src: 's',  mirror: false },
  southwest: { src: 'sw', mirror: false },
  west:      { src: 'w',  mirror: false },
  northwest: { src: 'nw', mirror: false },
  north:     { src: 'n',  mirror: false },
  northeast: { src: 'nw', mirror: true  },
  east:      { src: 'w',  mirror: true  },
  southeast: { src: 'sw', mirror: true  },
};

const runSheets = {};
let deathFrames = [];      // Texture[] -- non-directional crumble + bone pile
let remnantsTex = null;    // single-frame texture for the loot drop on the ground
let loadPromise = null;
let combatPromise = null;   /* v2.3.7195: same load, before the optional loot picture */

async function loadStrip(url, into, key) {
  try {
    /* v2.3.2870: cropped to the art, orig = the whole cell (zoneTextures.loadTrackedStrip) */
    const frames = await loadTrackedStrip('skeleton', url, FRAME_W, FRAME_H);
    if (!frames.length) return;
    into[key] = { frames };
  } catch { /* missing strip -- caller falls back */ }
}

async function loadRemnants(owner) {
  try {
    /* v2.3.6964 (card LIT, PR 5): through the strip door, its colour numbers and its shape (lit) */
    const [tex] = await loadTrackedStrip('skeleton', `/sprites/monsters/skeleton/remnants.png?v=${SPRITE_VERSION}`, 256, 256);
    if (owner === combatPromise && tex && tex.source) remnantsTex = tex;
  } catch { /* the preloaded ground bone pile remains available */ }
}

async function loadDeathStrip() {
  try {
    /* v2.3.2870: cropped to the art, orig = the whole cell (zoneTextures.loadTrackedStrip) */
    deathFrames.push(...(await loadTrackedStrip('skeleton', `/sprites/monsters/skeleton/death.png?v=${SPRITE_VERSION}`, FRAME_W, FRAME_H)));
  } catch { /* missing -- renderer falls back to no death anim */ }
}

export function loadSkeletonSprites(combatOnly = false) {
  if (loadPromise) return combatOnly === true ? combatPromise : loadPromise;
  const tasks = [];
  for (const d of RUN_DIRS) {
    tasks.push(loadStrip(`/sprites/monsters/skeleton/run-${d}.png?v=${SPRITE_VERSION}`, runSheets, d));
  }
  tasks.push(loadDeathStrip());
  combatPromise = Promise.all(tasks);
  const owner = combatPromise;
  loadPromise = Promise.all([owner, loadRemnants(owner)]);
  /* The Wheel may await only combat. Observe the full load too and let a
     later request retry on rejection, without clearing a newer bundle. */
  loadPromise.catch(() => {
    if (combatPromise !== owner) return;
    combatPromise = null;
    loadPromise = null;
  });
  if (combatOnly === true) return combatPromise;
  return loadPromise;
}

function lookup(map, sheets, facing, frameIdx) {
  const m = map[facing] || map.south;
  let sheet = sheets[m.src];
  let mirror = m.mirror;
  if (!sheet || sheet.frames.length === 0) {
    const south = sheets['s'];
    if (south && south.frames.length) {
      sheet = south;
      mirror = false;
    } else {
      for (const key of Object.keys(sheets)) {
        if (sheets[key].frames.length > 0) { sheet = sheets[key]; mirror = false; break; }
      }
    }
  }
  if (!sheet || sheet.frames.length === 0) return null;
  const len = sheet.frames.length;
  const idx = ((frameIdx % len) + len) % len;
  return { tex: sheet.frames[idx], mirror };
}

function countOf(map, sheets, facing) {
  const m = map[facing] || map.south;
  const sheet = sheets[m.src];
  return (sheet && sheet.frames.length) || 0;
}

export function getFrame(facing, frameIdx) {
  return lookup(RUN_MAP, runSheets, facing, frameIdx);
}

export function frameCount(facing) {
  return countOf(RUN_MAP, runSheets, facing);
}

export function hasFrames() {
  return Object.keys(runSheets).length > 0;
}

/* Death animation -- non-directional, plays once clamped to last
   frame so the bone pile settles on the ground. */
export function getDeathFrame(frameIdx) {
  if (deathFrames.length === 0) return null;
  const idx = Math.max(0, Math.min(deathFrames.length - 1, frameIdx));
  return deathFrames[idx];
}

export function deathFrameCount() {
  return deathFrames.length;
}

export function hasDeathFrames() {
  return deathFrames.length > 0;
}

/* Single-frame remnants texture for the loot drop on the ground.
   The ground renderer uses its smaller bone pile until this PNG resolves. */
export function getRemnantsTexture() {
  return remnantsTex;
}


/* ═══ v2.3.2272: AND BACK AGAIN ═══
 * The counterpart to the loader above.  Everything this module holds lives in
 * module-scope closures behind a memoised `loadPromise`, so before v2.3.2272
 * a zone's art was resident for the life of the page once visited -- measured
 * as a monotone +92MB across a four-zone tour (mp-texdrift).  Clearing the
 * promise is the part that makes this re-enterable: without it the next
 * load() would hand back a settled promise for textures that are gone.
 * Called only from preloadAnimations' freeZoneAssets, which never frees art
 * the zone you are walking INTO needs. */
export function unloadSkeletonSprites() {
  combatPromise = null;
  loadPromise = null;
  for (const k in runSheets) delete runSheets[k];
  deathFrames = [];
  remnantsTex = null;
  return unloadBundle('skeleton');
}
