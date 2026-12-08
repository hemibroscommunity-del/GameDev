/* ═══ v2.3.7060: THE STALL TOWN'S STALL, BEHIND THE LOADING SCREEN (card STL) ═══
 *
 * The stall town (`?stalltown`, game/stallTown.js) stands every townsperson
 * in front of a market stall: the one picture the game has of one
 * (public/sprites/props/market-stall.png, the retired town's, 512 x 384),
 * the same for every stall (the owner's other option: a picture per trade,
 * theirs to supply).  PRELOADING IS LAW: loaded behind the loading screen
 * (preloadAnimations.js preloadWorldAnimations), in the stall town only --
 * the live game loads nothing new -- through loadSetLater (a time limit, and
 * asked for again later if it failed: TRAPS §257).  Kept for the page's
 * life: one picture, 0.75 MB on the chip, in a preview only.
 *
 * npcStall: a townsperson's stall (`npc.stall`, BroTown.jsx _spawnWheelNpcs),
 * a sprite of the entity layer as a prop is, its foot `back` px behind his,
 * so the depth sort draws it behind him (inside his display it covered him:
 * his figure is drawn apart from it).  It goes when his display does.
 *
 * ═══ v2.3.7096 (card ART, part 11): A KEEPER'S OWN STALL, AND ITS BANNER ═══
 * The owner's first stall picture, the open forge (docs/plan/census/
 * ART-forge-stall.md), behind Blacksmith Bro: a keeper listed in
 * stallTown.js STALL_ART has his own picture (`w` wide, its height from the
 * picture's shape) and, where it has one, a BANNER hung under its awning's
 * front beam.  The banner's matter is the materials table's cloth
 * (game/matterTable.js: cloth sways), read once when it is hung; it leans
 * from its rod as a hanging sign of the old town did (worldLife.js SWING: a
 * pendulum), pushed by the same gust fronts that sway the trees
 * (timeOfDay.js gustAt and windAt): a breeze's slow swing, and a
 * gust laying it over downwind.  Each frame only its rotation changes
 * (entityRenderer, with the stall's keeper); loaded with the plain stall,
 * behind the same screen, in the stall town only.
 *
 * v2.3.7147 (card MAT): the sway is the table's cloth rule now
 * (matterTable.js hungCloth, hangSway, HANG_SWAY: the interim BANNER_SWAY's
 * very numbers, moved there as agreed with ART part 7); `?materials=0` holds
 * it still (`?stallsway` is gone).
 *
 * v2.3.7164 (card ART, part 14): the four buildings and two tents at the
 * market's edge (stallTownRows.js STALL_EDGE) are keepers' own pictures too:
 * today's buildings, a page of the Wheel's object sheets each, read as colour
 * numbers (`stall=1`, paletteLoad.js: the memory law's 256 colours) at the
 * page's version (assetUrl: /world/objects/ is kept a year).  The QA probe
 * names each keeper's own picture by its key.
 */
import { Assets, Sprite } from 'pixi.js';
import { stallTownOn } from '../game/stallTownPage.js';
import { STALL_PICTURE, STALL_ART, stallArtFor } from '../game/stallTown.js';
import { hungCloth, hangSway, mattersOn } from '../game/matterTable.js';   /* v2.3.7147: the cloth rule's hung sway (card MAT) */
import { loadSetLater } from './loadSetLater.js';
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.7164: a sheet page at its file's version (card KEEP) */

const _got = Object.create(null);
let _set = null;
const _shown = Object.create(null);   /* QA: each keeper's own picture drawn, by its key, and its banner (__btStallArt); v2.3.7164: by key */

/* every picture the stall town draws: the plain stall, and each keeper's own
   and its banner (stallTown.js STALL_ART) */
function stallFiles() {
  const files = { stall: STALL_PICTURE.src };
  for (const name of Object.keys(STALL_ART)) {
    const a = STALL_ART[name];
    /* v2.3.7164: a building's sheet page, as colour numbers at its version */
    if (a.sheet) { const u = assetUrl(a.src); files[a.key] = u + (u.indexOf('?') >= 0 ? '&' : '?') + 'stall=1'; } else files[a.key] = a.src;
    if (a.banner) files[a.key + '-banner'] = a.banner.src;
  }
  return files;
}

/** Load the stalls' pictures, in the stall town only (resolves when they have
 *  come or been given up on for now). */
export function loadStallArt() {
  if (!stallTownOn()) return Promise.resolve(null);
  if (!_set) _set = loadSetLater({ files: stallFiles(), into: _got, load: (u) => Assets.load(u), unload: (u) => Assets.unload(u) });
  return _set.start();
}

/** His stall behind him, once its picture is in (entityRenderer _updateNPCs);
 *  and his banner's sway, each frame after (its rotation only). */
export function npcStall(layer, display, npc) {
  if (display._stall) { if (display._stallBanner) swayBanner(display._stallBanner); return; }
  const own = stallArtFor(npc && npc.name);
  const t = own ? _got[own.key] : _got.stall;
  if (!t) { if (_set) _set.ensure(); return; }
  const st = new Sprite(t);
  st.anchor.set(0.5, 1);
  if (own) {
    st.width = own.w;
    st.height = Math.round(own.w * (t.height / t.width));
  } else { st.width = STALL_PICTURE.w; st.height = STALL_PICTURE.h; }
  st.label = 'npc_stall';
  const back = own ? own.back : STALL_PICTURE.back;
  st.x = npc.x; st.y = npc.y - back;
  display._stall = st;
  layer.addChild(st);
  /* his banner, hung under the awning's front beam: a child of the stall, so
     the depth pass moves them together */
  const bt = own && own.banner ? _got[own.key + '-banner'] : null;
  if (bt) {
    const b = new Sprite(bt);
    b.anchor.set(0.5, 0);   /* pinned at its rod's middle */
    const sx = 1 / Math.abs(st.scale.x || 1), sy = 1 / Math.abs(st.scale.y || 1);
    const bh = own.banner.h, bw = Math.round(bh * (bt.width / bt.height));
    b.width = bw * sx; b.height = bh * sy;
    /* the beam, in the stall's own texture px (its anchor is its foot) */
    b.x = own.banner.beam[0] * t.width;
    b.y = -t.height + own.banner.beam[1] * t.height;
    b.label = 'npc_stall_banner';
    /* its matter and its place, read once (game/matterTable.js hungCloth): cloth hung from a pin sways */
    b._sway = hungCloth('banner', own.key, npc.x, npc.y - back);
    st.addChild(b);
    display._stallBanner = b;
  }
  if (own) _shown[own.key] = { key: own.key, stall: st, banner: display._stallBanner || null };
  display.once('destroyed', () => { try { st.destroy({ children: true }); } catch (e) { /* gone */ } });
}

/* ═══ THE BANNER'S SWAY: the table's cloth rule (v2.3.7147, matterTable.js hangSway) ═══ */
function swayBanner(b) {
  const s = b._sway;
  if (!s || b.destroyed) return;
  b.rotation = hangSway(s, performance.now(), Date.now());
}

/* QA (mp-stalltown): the keepers' own stalls drawn and their banners hung */
if (typeof window !== 'undefined') {
  window.__btStallArt = (key = 'forge') => {
    const s0 = _shown[key];
    const sh = s0 && !s0.stall.destroyed ? s0 : null;
    const b = sh && sh.banner && !sh.banner.destroyed ? sh.banner : null;
    return { loaded: Object.keys(_got).sort(), sway: mattersOn(), drawn: Object.keys(_shown).filter((k) => !_shown[k].stall.destroyed).sort(),
      own: sh ? { key: sh.key, w: Math.round(sh.stall.width), h: Math.round(sh.stall.height),
        banner: b ? { rot: +b.rotation.toFixed(4), h: Math.round(b.height * Math.abs(sh.stall.scale.y)) } : null } : null };
  };
}
