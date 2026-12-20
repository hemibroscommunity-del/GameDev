/* Small incidental movements, in the original stall painting's pixel
 * coordinates. Crop the painted details on first use. The grains and
 * reflected light borrow the courier's two soft-edged effect cells. */
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { gustAt } from '../game/timeOfDay.js';
import { destroyTextures } from './bulkTexDestroy.js';

const { sin, PI, abs, max, min } = Math;
const unit = (t) => max(0, min(t, 1));
const bounce = (t) => 4 * t * (1 - t);

function makeDetail(slot, host, frames) {
  const root = new Container();
  root.label = 'market_detail_' + slot.view.key;
  root.eventMode = 'none';
  root.interactiveChildren = false;
  const [ax, ay, w, h] = slot.view.frame;
  root.pivot.set(ax + w / 2, ay + h);
  const source = host.texture.source;
  const cuts = [];
  function piece(tex, x, y) {
    const s = root.addChild(new Sprite(tex));
    s.eventMode = 'none';
    s.anchor.set(0.5);
    s.position.set(x, y);
    return s;
  }
  function cut(x, y, w, h, px = 0.5, py = 0.5) {
    const tex = new Texture({ source, frame: new Rectangle(x, y, w, h) });
    cuts.push(tex);
    const s = piece(tex, x + w * px, y + h * py);
    s.anchor.set(px, py);
    return s;
  }
  function light(id, x, y, w, h) {
    const s = piece(frames[id], x, y);
    s.width = w;
    s.height = h;
    return s;
  }
  let draw;
  switch (slot.view.key) {
    case 'auction': {
      // The cord and collar move independently, pinned at the bell's axle.
      const shade = cut(522, 134, 12, 40);
      shade.tint = 0x502a17;
      const bell = cut(506, 96, 43, 40, 0.5, 0);
      const cord = cut(521, 134, 14, 40, 0.5, 0);
      draw = (t) => {
        const swing = sin(2 * PI * t) * (1 - t);
        bell.rotation = -0.12 * sin(PI * t) ** 2;
        cord.x = 528 - 38 * bell.rotation;
        cord.rotation = 0.22 * swing;
        shade.alpha = unit(abs(swing) * 6);
      };
      break;
    }
    case 'feedseed': {
      const grains = [light(15, 0, 0, 10, 9), light(15, 0, 0, 9, 8), light(15, 0, 0, 11, 10)];
      draw = (t) => {
        for (let i = 0; i < 3; i++) {
          const g = grains[i];
          const p = unit((t - i * 0.06) / 0.5);
          const drop = unit((t - 0.75) / 0.22);
          // The last kernel lands on the wheel rim and hangs there briefly.
          const fall = i === 2 ? drop : unit((t - i * 0.06 - 0.5) / 0.25);
          g.x = 1203 - (37 + i * 52) * p - 15 * fall;
          g.y =
            421 +
            (i === 2 ? 113 : 184) * p * p -
            56 * bounce(p) +
            (i === 2 ? 89 * drop * drop : -23 * bounce(fall));
          g.rotation = 4 * p + fall;
          g.alpha = unit(12 * p) * unit(4 * (1 - fall));
        }
      };
      break;
    }
    case 'woodworker': {
      const curl = cut(765, 265, 14, 14);
      draw = (t) => {
        const u = unit(t / 0.8);
        curl.x = 790 + 9 * u;
        curl.y = 248 + 32 * u * u - 23 * bounce(u);
        curl.scale.set(0.38 + 0.55 * u, 0.3 + 0.7 * u);
        curl.rotation = -PI * 1.5 * (1 - u);
        curl.alpha = unit(t * 8) * unit(5 * (1 - t));
      };
      break;
    }
    case 'gemcutter': {
      const gleam = light(13, 0, 0, 6, 19);
      gleam.rotation = 0.42;
      draw = (t, dir) => {
        const hop = (dir < 0 ? 1 - t : t) * 4;
        const u = hop % 1;
        gleam.x = 462 + 17 * u;
        gleam.y = 752 + 28 * Math.floor(hop);
        gleam.alpha = 0.86 * sin(PI * u);
      };
      break;
    }
    case 'sheriff': {
      // Compress the page against its tack and light the turning edge.
      const poster = cut(46, 468, 35, 28, 0, 0);
      const edge = light(13, 73, 490, 16, 4);
      edge.tint = 0xf6cd86;
      draw = (t) => {
        const lift = t < 0.78 ? sin(((PI / 2) * t) / 0.78) : (1 - t) / 0.22;
        poster.rotation = -lift * 0.19;
        poster.scale.y = 1 - lift * 0.12;
        edge.rotation = -0.5 * lift;
        edge.y = 494 - 10 * lift;
        edge.alpha = 0.8 * lift;
      };
      break;
    }
    case 'store': {
      const left = cut(761, 439, 31, 34, 0.5, 0);
      const right = cut(810, 439, 31, 34, 0.5, 0);
      draw = (t) => {
        const dip = 0.18 * sin(2 * PI * t) * (1 - t);
        left.scale.y = 1 + dip;
        right.scale.y = 1 - dip;
      };
      break;
    }
    case 'landoffice': {
      const needle = cut(352, 471, 23, 13);
      draw = (t) => {
        needle.rotation = 1.1 * sin(3 * PI * t) * (1 - t) ** 2;
      };
      break;
    }
  }
  return {
    paint(host, t, dir) {
      if (root.parent !== host.parent) host.parent.addChild(root);
      root._ridesOn = host;
      root.position.set(host.x, host.y);
      root.scale.set(host.width / w, host.height / h);
      root.alpha = host.alpha;
      draw(t, dir);
    },
    hide() {
      root._ridesOn = null;
      if (root.parent) root.parent.removeChild(root);
    },
    destroy() {
      root._ridesOn = null;
      root.destroy({ children: true });
      destroyTextures(cuts);
    },
  };
}

const durations = Object.freeze({
  auction: 0.83,
  feedseed: 0.98,
  woodworker: 0.82,
  gemcutter: 0.78,
  sheriff: 0.44,
  store: 0.8,
  landoffice: 0.92,
});

// Read receipts once per frame. Keep their baselines on this renderer only.
// A menu can obscure a fresh receipt briefly. Combat, a reconnect, leaving
// the counter or missing a frame for half a second discards it outright.
export function makeMarketAccents(views, frames) {
  const slots = new Map();
  for (const [name, view] of Object.entries(views)) {
    if (Object.hasOwn(durations, view.key))
      slots.set(name, { view, since: -Infinity, pending: -Infinity });
  }
  let previous, wasMap, lastTime, px, py, joins, accepted, crafts, settled, bought;
  return {
    observe(npc, host) {
      const s = slots.get(npc.name);
      if (!s) return;
      s.host = host;
      s.x = npc.x;
      s.y = npc.y;
    },
    finish(now, S, quiet, covered, map, wind, cues, shop) {
      const p = S.player;
      const continuous =
        !quiet && previous === p && joins === shop.joins && now >= lastTime && now - lastTime < 0.5;
      const dx = p?.x - px,
        dy = p?.y - py;
      const step = dx * dx + dy * dy;
      const sold = shop.settled !== settled && shop.noteOk && bought === cues?.played?.shopBuy;
      for (const s of slots.values()) {
        const host = s.host;
        s.host = null;
        const key = s.view.key;
        const d2 = !host || !p ? Infinity : (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
        const near = !quiet && d2 < 195 ** 2;
        if (!continuous || !near || !s.near || step > 64 ** 2) {
          s.pending = s.since = -Infinity;
          s.pass = 0;
          s.gusting = false;
          s.detail?.hide();
          s.near = near;
          continue;
        }
        if (
          (key === 'auction' && cues?.acceptedBids > accepted) ||
          (key === 'woodworker' && (cues?.played?.hardWood || 0) > crafts) ||
          (key === 'store' && sold) ||
          (key === 'landoffice' && wasMap && !map)
        )
          s.pending = now;
        if (covered) {
          s.since = -Infinity;
          s.detail?.hide();
          continue;
        }
        if (s.pending > now - 1.6) s.since = now;
        s.pending = -Infinity;
        if (key === 'gemcutter' || key === 'feedseed') {
          if (d2 > 151 ** 2) s.pass = 0;
          const dir = Math.sign(abs(dy) > abs(dx) ? dy : dx);
          if (
            d2 < 128 ** 2 &&
            step > 0.01 &&
            dir !== s.pass &&
            now - s.since > 1.4 &&
            (key === 'gemcutter' || S._sprint?.on)
          ) {
            s.since = now;
            s.pass = dir;
          }
        }
        if (key === 'sheriff' && wind) {
          const gust = gustAt(s.x, s.y, performance.now() / 1000, wind) > 0.33;
          if (gust && !s.gusting && now - s.since > 3) s.since = now;
          s.gusting = gust;
        }
        const t = (now - s.since) / durations[key];
        if (t < 1) {
          s.detail ??= makeDetail(s, host, frames);
          s.detail.paint(host, t, s.pass);
        } else s.detail?.hide();
      }
      previous = quiet ? null : p;
      px = p?.x;
      py = p?.y;
      joins = shop.joins;
      settled = shop.settled;
      bought = cues?.played?.shopBuy;
      accepted = cues?.acceptedBids || 0;
      crafts = cues?.played?.hardWood || 0;
      lastTime = now;
      wasMap = map;
    },
    destroy() {
      for (const s of slots.values()) s.detail?.destroy();
    },
  };
}
