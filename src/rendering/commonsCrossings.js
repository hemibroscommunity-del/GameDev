/* v2.3.7177: The old boardwalk is still the surface for swimming, steps,
   and a slow connection. Give its two Commons crossings a timber face,
   two independently sorted rails, and a footpath to the fishing bend. */
import { Sprite } from 'pixi.js';

/* The Bog Trail crosses the river several more times out in the wilds,
   even with overlapping decks. Dress just its first crossing from town.
   All coordinates here are measurements from a deck or a fitted post. */
export function commonsSites(info) {
  if (!info.bridges?.length) return [];
  const decks = info.bridges, cell = info.worldW / info.walk.cols;
  const sites = [];
  for (const road of ['west', 'bog-trail']) {
    const d = decks.find(b => b.road === road);
    if (!d || d.along !== 'x') continue;
    const w = (d.x1 - d.x0) * cell, h = (d.y1 - d.y0) * cell;
    const x = d.x0 * cell + w / 2, y = d.y0 * cell + h / 2;
    const mill = road === 'west';
    sites.push({ x, y, w, h, mill, rx: w / 2 + 175, ry: h / 2 + 190 });
    if (mill) continue;
    /* The pasture across the east bank. Do not plant wagon wheels on the
       fences beside the highways or in a different town layout. */
    const pasture = info.fenceRuns?.find(r => r.left > x && r.left < x + 4 * w
      && r.y > y + h && r.y < y + 8 * h && r.right - r.left > 335);
    if (pasture) {
      const { left, right } = pasture;
      sites.push({ x: (left + right) / 2, y: pasture.y, pasture, rx: (right - left) / 2 + 105, ry: 180 });
    }
  }
  return sites;
}

function near(s, x0, y0, x1, y1) {
  return s.x + s.rx >= x0 && s.x - s.rx <= x1 && s.y + s.ry >= y0 && s.y - s.ry <= y1;
}

export function wantCrossings(ix, pages, x0, y0, x1, y1) {
  if (ix.creekPage == null) return;
  for (const site of ix.sites) if (near(site, x0, y0, x1, y1)) { pages.add(ix.creekPage); return; }
}

export class CommonsCrossings {
  constructor(ground, entities) {
    this.ground = ground;
    this.entities = entities;
    this.visible = new Map();
  }
  update(sites, textures, x0, y0, x1, y1) {
    if (!textures) { this.clear(); return; }
    for (const site of sites) {
      const wanted = near(site, x0, y0, x1, y1);
      if (wanted && !this.visible.has(site)) this.draw(site, textures);
      else if (!wanted && this.visible.has(site)) this.remove(site);
    }
  }
  nearRail(px, py) {
    if (!this.visible.size) return false;
    for (const s of this.visible.keys()) {
      if (!s.pasture && Math.abs(px - s.x) < s.w / 2 + 114 && py > s.y - s.h / 2 - 100 && py <= s.y + s.h / 2 + 6) return true;
    }
    return false;
  }
  forEachSwayer(fn) {
    for (const group of this.visible.values()) {
      for (const s of group) if (s.label === 'creek-rush' || s.label === 'creek-iris') fn(s, 'shrub', s.x, s.y, null);
    }
  }
  remove(site) {
    for (const s of this.visible.get(site)) s.destroy();
    this.visible.delete(site);
  }
  clear() {
    for (const site of this.visible.keys()) this.remove(site);
  }
  draw(site, textures) {
    const { x, y, w, h, mill, pasture } = site;
    const group = [];
    this.visible.set(site, group);
    /* Flat pieces are part of the floor, under shadows and loot. All
       standing pieces enter the normal depth pass at their own feet. */
    const put = (flat, frame, dx, dy, width, height, alpha = 1) => {
      const tex = textures['creek-' + frame];
      if (!tex) return;
      const s = new Sprite(tex);
      s.label = 'creek-' + frame;
      s.anchor.set(0.5, flat ? 0.5 : 1);
      s.position.set(x + dx, y + dy);
      s.scale.set(width / tex.width, height / tex.height);
      s.alpha = alpha;
      (flat ? this.ground : this.entities).addChild(s);
      group.push(s);
      return s;
    };
    const earth = (dx, dy, width, height, alpha) => put(true, 'earth', dx, dy, width, height, alpha);
    const prop = (frame, dx, dy, width, height) => {
      put(true, 'shade', dx + 4, dy - 3, Math.abs(width) * 1.12, height * 0.36, 0.82);
      put(false, frame, dx, dy, width, height);
    };
    if (pasture) {
      const end = pasture.right - x;
      earth(-10, 0, 162, 194, 0.65);
      earth(-end + 28, 0, 160, 55, 0.5);
      earth(end - 40, 1, -162, 47, 0.52);
      put(true, 'steps', -8, -75, 73, 46);
      prop('hay', -end + 29, 14, 103, 73);
      prop('iris', -end + 91, 10, -36, 32);
      prop('rock', end - 11, 15, -62, 41);
      prop('iris', end + 21, 9, 53, 49);
      return;
    }

    const half = w / 2, north = -h / 2, south = h / 2;
    if (!mill) {
      earth(-half - 41, 1, 188, 116, 0.9);
      earth(half + 36, 4, -194, 108, 0.85);
      put(true, 'steps', -half - 43, 5, 79, 44);
      put(true, 'steps', half + 53, 4, -86, 46);
      prop('fish', half + 153, north + 1, 64, 90);
      prop('iris', half + 135, north + 3, -43, 40);
      prop('rock', -half + 7, north - 9, 75, 50);
      prop('rush', -half + 39, north - 17, 51, 57);
      prop('iris', -half - 33, north - 3, 41, 38);
      prop('rush', half - 38, south + 78, -59, 64);
      prop('rock', half - 2, south + 80, -46, 30);
      prop('iris', -half + 11, south + 93, 56, 50);
      prop('rush', -half + 2, south + 160, 42, 48);
    } else {
      prop('rock', -half + 24, north - 2, 57, 38);
      prop('rush', half - 42, north - 14, -55, 60);
      prop('iris', half + 10, south + 56, -45, 42);
    }
    /* The painting has an extra tenth of the deck width at each end
       for the stone footings. Keep the rail heights the same even on
       the deeper Mill crossing. */
    const span = w * 1.2;
    put(true, 'arch', 4, south + 29, span, 78);
    put(true, 'shade', -half + 7, south + 41, 82, 23);
    put(true, 'shade', half + 9, south + 41, 82, 23);
    put(true, 'deck', 0, 22, span, h + 44);
    const shadow = put(true, 'near', 7, north + 9, span, -19, 0.35);
    if (shadow) shadow.tint = 0x341832;
    put(false, 'far', 0, north + 1, span, 34);
    put(false, 'near', 0, south + 2, span, 40);
  }
}
