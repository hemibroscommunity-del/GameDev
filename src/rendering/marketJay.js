import { Sprite, Container, Texture, Rectangle } from 'pixi.js';
import { BOOTHS, CELL, createDirector, pose } from './marketLife.js';
import { makeMarketAccents } from './marketAccents.js';
import { destroyTextures } from './bulkTexDestroy.js';
import { thumbPhase, hurtLately } from '../game/thumbSide.js';

// Use the game's current combat and panel state. NPC proximity alone isn't
// a panel. Keep the dynamic media query so a live setting change takes effect.
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export function quietMarket(S, now) {
  return Boolean(
    reduced?.matches ||
    (typeof document !== 'undefined' && document.hidden) ||
    (typeof window !== 'undefined' && window.__btAmbienceOff) ||
    !S.player ||
    (S._realtimeStatus && S._realtimeStatus !== 'connected') ||
    S._zoneLoading ||
    S._dying ||
    S._netHold ||
    S.autoAttack ||
    S.isSwinging ||
    thumbPhase(S) !== 'calm' ||
    hurtLately(S, now),
  );
}

// Only the slices belong to this renderer. All sixteen share the single
// indexed page that the versioned stall loader keeps for the session.
const limits = Object.freeze({ post: 2, cookhouse: 10, forge: 16 });
export function makeMarketLife(page, views) {
  if (!page?.source || page.width !== 4 * CELL || page.height !== 4 * CELL) return null;
  const hosts = [];
  for (const [name, view] of Object.entries(views)) {
    const { key, width, height } = view;
    if (!Object.hasOwn(BOOTHS, key)) continue;
    if (width !== BOOTHS[key].w || height !== BOOTHS[key].h || hosts.some((s) => s.key === key))
      return null;
    hosts.push({ name, key, view, x: 0, y: 0, visible: false });
  }
  if (hosts.length !== 3) return null;
  const frames = Array.from(
    { length: 16 },
    (_, i) =>
      new Texture({
        source: page.source,
        frame: new Rectangle((i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL),
      }),
  );
  const dir = createDirector();
  const accents = makeMarketAccents(views, frames);
  let disposed = false;
  const slots = hosts.map((slot) => {
    const { key, view } = slot;
    const root = new Container();
    root.label = 'market_life_' + key;
    root.eventMode = 'none';
    root.interactiveChildren = false;
    root.visible = false;
    const pool = [];
    for (let i = 0; i < limits[key]; i++) {
      const s = new Sprite(frames[0]);
      s.anchor.set(0.5);
      s.visible = false;
      s.eventMode = 'none';
      pool.push(root.addChild(s));
    }
    let count = 0,
      old = 0;
    function emit(cell, x, y, w, h, turn, alpha) {
      if (alpha < 0.005) return;
      const s = pool[count++];
      s.texture = frames[cell];
      s.position.set(x - view.width * 0.5, y - view.height);
      s.scale.set(w / CELL, h / CELL);
      s.rotation = turn;
      s.alpha = alpha;
      s.visible = true;
    }
    function paintCourier(age, clock) {
      count = 0;
      pose(key, age, clock, emit);
      for (let i = count; i < old; i++) pool[i].visible = false;
      old = count;
      root.visible = !!count;
    }
    return { ...slot, root, paintCourier };
  });
  return {
    // Call once per render frame after the NPC pass and before the depth sort.
    // Call observe only for the market hosts already inside the camera margin.
    observe(npc, display) {
      if (disposed) return;
      const host = display?._stall;
      if (!host || host.destroyed || !host.parent || !host.visible || !host.renderable) return;
      accents.observe(npc, host);
      for (const slot of slots)
        if (slot.name === npc.name) {
          const r = slot.root;
          if (r.parent !== host.parent) host.parent.addChild(r);
          r._ridesOn = host;
          r.position.set(host.x, host.y);
          r.scale.set(host.width / slot.view.width, host.height / slot.view.height);
          r.alpha = host.alpha;
          slot.x = npc.x;
          slot.y = npc.y;
          slot.visible = true;
          break;
        }
    },
    // Seconds from the game clock. quiet suppresses all draws and cancels
    // an in-flight visit. No server event, item or interaction is created.
    finish(now, S, quiet, covered, map, wind, cues, shop) {
      if (disposed) return;
      accents.finish(now, S, quiet, covered, map, wind, cues, shop);
      const player = S.player;
      quiet = quiet || covered;
      dir.tick(now, player?.x, player?.y, slots, quiet);
      for (const s of slots) {
        const r = s.root;
        if (!s.visible || !r._ridesOn || r._ridesOn.destroyed || !r._ridesOn.parent) {
          r.visible = false;
          r._ridesOn = null;
          if (r.parent) r.parent.removeChild(r);
        } else if (quiet) r.visible = false;
        else s.paintCourier(dir.ageAt(s.key), now);
        s.visible = false;
      }
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      for (const s of slots) {
        s.root._ridesOn = null;
        s.root.destroy({ children: true });
      }
      accents.destroy();
      destroyTextures(frames);
    },
  };
}
