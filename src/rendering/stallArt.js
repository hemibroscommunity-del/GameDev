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
 */
import { Assets, Sprite } from 'pixi.js';
import { stallTownOn } from '../game/stallTownPage.js';
import { STALL_PICTURE } from '../game/stallTown.js';
import { loadSetLater } from './loadSetLater.js';

const _got = Object.create(null);
let _set = null;

/** Load the stall's picture, in the stall town only (resolves when it has
 *  come or been given up on for now). */
export function loadStallArt() {
  if (!stallTownOn()) return Promise.resolve(null);
  if (!_set) _set = loadSetLater({ files: { stall: STALL_PICTURE.src }, into: _got, load: (u) => Assets.load(u), unload: (u) => Assets.unload(u) });
  return _set.start();
}

/** His stall behind him, once its picture is in (entityRenderer _updateNPCs). */
export function npcStall(layer, display, npc) {
  if (display._stall) return;
  const t = _got.stall;
  if (!t) { if (_set) _set.ensure(); return; }
  const st = new Sprite(t);
  st.anchor.set(0.5, 1);
  st.width = STALL_PICTURE.w; st.height = STALL_PICTURE.h;
  st.label = 'npc_stall';
  st.x = npc.x; st.y = npc.y - STALL_PICTURE.back;
  display._stall = st;
  layer.addChild(st);
  display.once('destroyed', () => { try { st.destroy(); } catch (e) { /* gone */ } });
}
