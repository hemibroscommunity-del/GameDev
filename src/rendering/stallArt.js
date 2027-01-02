import { WORLD_CUTOFF } from '../game/worldCutoff.js';
/* The optional market shares one indexed page across ten booths and
 * two tents, plus four landmark pages. A Bro and his labels stay on
 * the normal folk renderer. Booths sort independently at their feet.
 * The forge banner uses the existing cloth material and wind. */
import { MARKET_VIEWS } from '../data/marketViews.js';
import { makeMarketLife, quietMarket } from './marketJay.js';
import { Assets, Sprite, Rectangle, Texture } from 'pixi.js';
import { shopBus } from '../ui/mobile/shopBus.js';
import { stallTownOn, folkShowsStructure } from '../game/stallTownPage.js';
import { STALL_PICTURE, STALL_ART, stallArtFor } from '../game/stallTown.js';
import { hungCloth, hangSway, mattersOn } from '../game/matterTable.js';   /* v2.3.7147: the cloth rule's hung sway (card MAT) */
import { loadSetLater } from './loadSetLater.js';
import { whenPaletteDecided } from './p256.js';
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.7164: a sheet page at its file's version (card KEEP) */

const _got = Object.create(null);
let _set = null;
const _shown = Object.create(null);   /* QA: each keeper's own picture drawn, by its key, and its banner (__btStallArt); v2.3.7164: by key */

/* Only the preview loads the market. Four landmarks use their own pages. */
const halls = {
  'townhall-1': '/world/objects/market-17.png',
  'saloon-1': '/world/objects/market-5.png',
  'bank-1': '/world/objects/market-13.png',
  'hotel-1': '/world/objects/market-7.png',
};
function page(path) {
  const u = assetUrl(path);
  return u + (u.indexOf('?') >= 0 ? '&' : '?') + 'stall=1';
}
function stallFiles() {
  const files = {
    anvil: assetUrl('/sprites/fx/smith-anvil.webp'),
    hammer: assetUrl('/icons/ui/smith-hammer.webp'),
    booths: page('/world/objects/market-stalls.png'),
    courier: page('/world/objects/market-jay.png'),
  };
  for (const [name, a] of Object.entries(STALL_ART)) {
    if (!folkShowsStructure(name)) continue;
    if (halls[a.key]) files[a.key] = page(halls[a.key]);
    if (a.banner) files[a.key + '-banner'] = assetUrl(a.banner.src);
  }
  return files;
}

/* Share the page and palette row. One texture view per counter. */
const cuts = new WeakMap();
function frame(tex, id, x, y, w, h) {
  const source = tex.source;
  let list = cuts.get(source);
  if (!list) { list = []; cuts.set(source, list); }
  if (!list[id]) list[id] = new Texture({ source, frame: new Rectangle(x, y, w, h) });
  return list[id];
}

/** Load the stalls' pictures, in the stall town only (resolves when they have
 *  come or been given up on for now). */
import { marker } from './worldMarkers.js';
export function loadStallArt() {
  if (WORLD_CUTOFF) return Promise.resolve(null);
  if (!stallTownOn()) return Promise.resolve(null);
  if (!_set) {
    // Preload can run before WebGL is ready. Let Pixi choose its parser after
    // the palette check, inside the same timeout as the rest of the load.
    const ready = whenPaletteDecided();
    _set = loadSetLater({ files: stallFiles(), into: _got,
      load: (u) => ready.then(() => Assets.load(u)), unload: (u) => Assets.unload(u) });
  }
  return _set.start();
}

/* Each entity renderer owns one small performance. Only a visible stall in
 * the preview can start one. A late or failed atlas never hides a vendor. */
export function updateMarket(life, displays, S, now, wind, cues) {
  if (WORLD_CUTOFF || !stallTownOn() || !displays?.size || !S.npcs?.length) return life?.destroy();
  if (!_got.courier) _set?.ensure();
  const quiet = quietMarket(S, now);
  const map = typeof window !== 'undefined' && !!window.__btWorldMap?.open;
  const cam = S.camera;
  const cull = cam && S._viewW > 0 && S._viewH > 0;
  for (const npc of S.npcs) {
    const display = displays.get(npc.id);
    if (!display) continue;
    // The longest departure travels 331 px across, above a 161 px counter.
    const far = cull && (npc.x < cam.x - 350 || npc.x > cam.x + S._viewW + 250 ||
        npc.y < cam.y - 100 || npc.y > cam.y + S._viewH + 260);
    if (far || !npc.alive || !display._stall || !npc.stall || !_got.courier || (quiet && !life)) continue;
    if (!life) life = makeMarketLife(_got.courier, MARKET_VIEWS);
    life?.observe(npc, display);
  }
  life?.finish(now / 1000, S, quiet, S._uiBusy || shopBus.open || map, map, wind, cues, shopBus);
  return life;
}

/** His stall behind him, once its picture is in (entityRenderer _updateNPCs);
 *  and his banner's sway, each frame after (its rotation only). */
export function npcStall(layer, display, npc) {
  if (!folkShowsStructure(npc?.name)) return;
  if (display._stall) {
    if (display._stallBanner) swayBanner(display._stallBanner);
    else if (display._pendingBanner) hangBanner(display, npc, display._pendingBanner);
    return;
  }
  const own = stallArtFor(npc && npc.name);
  const art = MARKET_VIEWS[npc.name];
  const t = WORLD_CUTOFF ? marker("Stall", 110, 82) : art ? (_got.booths && frame(_got.booths, art.cell, ...art.frame))
    : own && _got[own.key];
  if (!t) { if (_set) _set.ensure(); return; }
  const st = new Sprite(t);
  st.anchor.set(0.5, 1);
  if (art) { st.width = art.width; st.height = art.height; } else if (own) {
    st.width = own.w;
    st.height = Math.round(own.w * (t.height / t.width));
  } else { st.width = STALL_PICTURE.w; st.height = STALL_PICTURE.h; }
  st.label = 'npc_stall';
  const back = own ? own.back : STALL_PICTURE.back;
  st.x = (npc.spawnX ?? npc.x) + (art ? art.dx : 0);
  st.y = (npc.spawnY ?? npc.y) + (art ? art.dy : -back);
  display._stall = st;
  layer.addChild(st);
  const key = own ? own.key : art?.key || npc.id;
  _shown[key] = { key, stall: st, banner: null };
  if (WORLD_CUTOFF) display.once('destroyed', () => t.destroy(true));
  else if (own?.banner) hangBanner(display, npc, own);
  display.once('destroyed', () => { try { st.destroy({ children: true }); } catch (e) { /* gone */ } });
}

/* A slow banner or a retry can arrive after the stall is already drawn. */
function hangBanner(display, npc, own) {
  const bt = _got[own.key + '-banner'];
  if (!bt) {
    display._pendingBanner = own;
    _set?.ensure();
    return;
  }
  display._pendingBanner = null;
  const st = display._stall, t = st.texture, art = MARKET_VIEWS[npc.name];
  const b = new Sprite(bt);
  b.anchor.set(0.5, 0);   /* pinned at its rod's middle */
  const sx = 1 / Math.abs(st.scale.x || 1), sy = 1 / Math.abs(st.scale.y || 1);
  const bh = own.banner.h, bw = Math.round(bh * (bt.width / bt.height));
  b.width = bw * sx; b.height = bh * sy;
  /* the beam, in the stall's own texture px (its anchor is its foot) */
  b.x = (art ? 0.34 : own.banner.beam[0]) * t.width;
  b.y = -t.height + (art ? 0.59 : own.banner.beam[1]) * t.height;
  b.label = 'npc_stall_banner';
  /* its matter and its place, read once (game/matterTable.js hungCloth): cloth hung from a pin sways */
  b._sway = hungCloth('banner', own.key, npc.x, npc.y - own.back);
  st.addChild(b);
  display._stallBanner = b;
  if (_shown[own.key]?.stall === st) _shown[own.key].banner = b;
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

export function benchTools() {
  return _got.anvil && _got.hammer ? _got : null;
}
