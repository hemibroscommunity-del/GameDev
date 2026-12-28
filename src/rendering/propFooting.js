/* v2.3.7177: A cart rests on its wheels, a tree on its trunk. The long
   cast shadow is still wheelObjectCasters' job. Only the tight dark under
   the weight, scuffed earth and a few blades in front of it belong here. */
import { Sprite, Texture, Rectangle } from 'pixi.js';
import { wheelGroundAt } from '@/game/wheelTrial.js';
import { witnessCanvas } from './canvasWitness.js';
import { keepOnGpuOnly } from './gpuOnly.js';
import { destroyTextures } from './bulkTexDestroy.js';
import { GRASS_COLOURS } from './grassWind.js';
import { HYBRID_CAP, hybridBiome, hybridMaterialFits, hybridFootprint, hybridFootingPlan } from './hybridGround.js';

/* One small page made when the world opens. Nothing is painted as an
   object streams in. Every cell is transparent around its edges. */
const W = 160, H = 64;
function paintCell(g, cell) {
  let seed = 728 + cell;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const dab = (x, y, w, h, colour, tilt = 0) => {
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(x, y, w, h, tilt, 0, Math.PI * 2);
    g.fill();
  };
  if (cell === 0) {
    /* v2.3.7485: cool contact under the weight, fading quickly enough
       that the ground texture still shows at the edge of the shadow. */
    g.scale(74, 30);
    const dark = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    dark.addColorStop(0, '#14191ed9');
    dark.addColorStop(0.5, '#1b20229d');
    dark.addColorStop(0.77, '#2025263d');
    dark.addColorStop(1, '#20252600');
    dab(0, 0, 1, 1, dark);
  } else if (cell <= 2) {
    /* Broken edges, a few loose chips and their shaded sides. */
    for (let i = 0; i < 340; i++) {
      const a = rand() * 6.283, r = Math.sqrt(rand());
      const x = Math.cos(a) * r * 69, y = Math.sin(a) * r * 26;
      const k = Math.max(0.2, 1.35 - r);
      g.globalAlpha = k * 0.52;
      dab(x, y, k * 7 + 2, k * 4 + 0.6, i % 3 ? '#89643d' : '#634e31', rand() - 0.5);
    }
    g.globalAlpha = 0.72;
    for (let i = 0; i < 64; i++) {
      const a = rand() * 6.283, r = 0.44 + rand() * 0.56;
      const x = Math.cos(a) * r * 72, y = Math.sin(a) * r * 29, d = 0.7 + rand() * 2.1;
      dab(x + 0.5, y + 0.9, d, d * 0.61, '#32291fa0');
      dab(x, y, d * 0.85, d * 0.48, i % 4 ? '#a68358' : '#ceb083', rand() - 0.5);
    }
  } else if (cell === 3) {
    /* Loose straw around bales and haystacks. */
    for (let i = 0; i < 64; i++) {
      const a = rand() * 6.283, r = 0.38 + rand() * 0.58;
      const x = Math.cos(a) * r * 74, y = Math.sin(a) * r * 24, d = rand() * 5 + 3;
      const tilt = rand() * 1.6 - 0.8;
      dab(x + 0.6, y + 1, d, 1.3, '#543217a0', tilt);
      dab(x, y, d, 0.94, i % 3 ? '#bf8e4c' : '#deb56e', tilt);
    }
  } else {
    /* The root line is just below the centre. Keep the middle open to
       show the foot. A few blades overlap one side or both. */
    const meadow = GRASS_COLOURS[0];
    for (const [x, y, scale] of cell === 4 ? [[-49, 6, 1], [36, 4, 0.6]] : [[-35, 5, 0.7], [-53, 2, 0.48]]) {
      dab(x, y, 19 * scale, 5 * scale, '#28320d8a');
      for (let i = 0; i < 15; i++) {
        const side = rand() - 0.5, dx = side * 39 * scale;
        const h = (14 + rand() * 18 - Math.abs(dx) * 0.6) * scale;
        const bx = x + dx * 0.4, by = y + rand() * 5;
        const tint = g.createLinearGradient(bx, by, bx + dx, by - h);
        tint.addColorStop(0, '#263d0b48');
        tint.addColorStop(0.17, meadow[0]);
        tint.addColorStop(0.68, meadow[1]);
        tint.addColorStop(1, i % 3 ? meadow[2] : meadow[3]);
        g.fillStyle = tint;
        g.beginPath();
        g.moveTo(bx - 3, by);
        g.quadraticCurveTo(bx - 4 + dx * 0.22, by - h * 0.88, bx + dx, by - h);
        g.quadraticCurveTo(bx + 3 + dx * 0.18, by - h * 0.48, bx + 3, by);
        g.fill();
      }
    }
  }
}

function footingPage(renderer) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 2 * W;
  canvas.height = 3 * H;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const frames = [];
  for (let cell = 0; cell < 6; cell++) {
    const x = cell % 2 * W, y = (cell >> 1) * H;
    g.save();
    g.translate(x + W / 2, y + H / 2);
    paintCell(g, cell);
    g.restore();
    frames.push(new Rectangle(x, y, W, H));
  }
  witnessCanvas(canvas, W / 2, H / 2);
  const base = Texture.from(canvas);
  keepOnGpuOnly(renderer, base.source);
  const cells = frames.map(frame => new Texture({ source: base.source, frame }));
  return { base, cells };
}

/* Sizes here are the bottoms of the shipped sheets, in game pixels
   before scale. A fruit tree's roots can be well off the middle of its
   picture and a cart has very little weight under its handles. */
function footprint(id, piece, w) {
  switch (id) {
    case 'gate': return { post: true, width: 55 };
    case 'fence': case 'fence-down': return { post: true, width: 23 };
    case 'lamp': case 'signpost': case 'scarecrow': return { soil: true, width: id === 'lamp' ? 33 : 23 };
    case 'bench': case 'noticeboard': case 'hitch': case 'trough': return { pair: true, width: w * 0.8 };
    case 'cart': return { soil: true, width: 65, dx: 14 };
    case 'minecart': return { soil: true, pair: true, width: 69 };
    case 'well': case 'crate': case 'barrel': return { soil: true, width: w * 0.86 };
    case 'haybale': case 'haystack': return { soil: true, straw: true, width: w * 0.86 };
    case 'birch': case 'pine': case 'orchard': case 'oak': return { width: Math.min(64, w * 0.3) };
    case 'deadtree': return { width: 83, dx: piece ? -25 : 0 };
    case 'wildfruit': return { width: 85, dx: piece ? -71 : -14 };
    case 'boulder': case 'stone': case 'stump': case 'coal': case 'scrap': return { width: w * 0.8 };
    case 'flowers': case 'bush': return { width: w * 0.72, low: true };
    default: return null;
  }
}

/* Pieces can arrive after the sprite. Leave the contact shade in place
   while waiting. A patch of grass never grows on boards or on the river. */
function terrain(rec) {
  const { x, y, width, shape, seed, add } = rec;
  const mat = wheelGroundAt(x, y - 3);
  if (!mat) return false;
  if (rec.hybrid) {
    const h = rec.hybrid, tex = h.view.hybridResolve(h.ix, h.biome);
    // Only reuse already resident primary art; never load another texture
    // specifically for decoration when the primary page isn't in view.
    if (tex && hybridMaterialFits(mat, h.biome)) {
      const plan = hybridFootingPlan({ x, y, width, shape, seed, biome: h.biome });
      for (const item of plan) {
        if (h.view.hybridUsed >= HYBRID_CAP) break;
        const t = tex['hybrid-' + item.kind + '-' + item.variant];
        if (!t) continue;
        const l = wheelGroundAt(item.x - item.w * .34, item.y);
        const r = wheelGroundAt(item.x + item.w * .34, item.y);
        const c = wheelGroundAt(item.x, item.y);
        if (!l || !r || !c || l.id !== mat.id || r.id !== mat.id || c.id !== mat.id
            || l.water || r.water || c.water) continue;
        h.add(t, item);
      }
      return true;
    }
  }
  if (mat.water || mat.id === 'boardwalk') return true;
  const grass = mat.id === 'commons' || mat.id === 'verdant-1';
  const yard = mat.id === 'town-yard' || mat.id === 'street' || mat.id === 'road' || mat.id === 'gravel';
  const flip = seed & 1 ? 1 : -1;
  if (!grass && !yard) return true;
  if (shape.soil || shape.straw || (shape.post && seed % 3 === 0)) {
    const reach = width * 0.75 + 9;
    if (!wheelGroundAt(x - reach, y)?.water && !wheelGroundAt(x + reach, y)?.water) {
      add(1 + seed % 2, x, y - 2, flip * reach * 2, width * 0.45 + 15, grass ? 0.77 : 0.53);
    }
  }
  if (shape.straw) add(3, x, y - 5, flip * (width * 1.5 + 18), width * 0.44 + 16, 0.84);
  if (grass && !shape.straw && (!shape.post || seed % 4 === 0)) {
    const spread = Math.max(36, Math.min(86, width * 1.3));
    const left = wheelGroundAt(x - spread * 0.4, y);
    const right = wheelGroundAt(x + spread * 0.4, y);
    if (left?.id === mat.id && right?.id === mat.id) {
      add(4 + (seed >> 2 & 1), x, y, flip * spread, 19 + seed % 14, 0.95, true);
    }
  }
  return true;
}

function attach(host, ix, i, view) {
  const o = ix.o, k = ix.pk[i], scale = ix.scl[k];
  const id = o.kinds[o.kind[i]], biome = view.hybridResolve ? hybridBiome(ix.pageNames[ix.page[k]]) : null;
  const oldShape = footprint(id, o.piece[i], ix.w[k] / scale);
  const newShape = biome && hybridFootprint(id, ix.w[k] / scale);
  const hybridShape = newShape && { ...oldShape, ...newShape };
  const shape = hybridShape || oldShape;
  const parts = [];
  const rec = { host, parts, pending: false, alpha: 1, hybridCount: 0,
    hybridBiome: hybridShape ? biome : null, hybridRef: hybridShape ? view.hybridResolve(ix, biome) ?? null : null };
  if (!shape) return rec;
  const seed = ((Math.imul(Math.floor(o.x[i]), 4439) ^ Math.imul(Math.floor(o.y[i]), 2141)) >>> 0) % 997;
  const x = o.x[i] + (shape.dx || 0) * (o.flip[i] ? -scale : scale), y = o.y[i], width = shape.width * scale;
  const add = (cell, px, py, w, h, alpha, front = false) => {
    const p = new Sprite(view.page.cells[cell]);
    p.anchor.set(0.5);
    p.position.set(px, py);
    p.scale.set(w / W, h / H);
    p.label = 'propFooting';
    p.alpha = p._baseAlpha = alpha;
    if (front) p._ridesOn = host;
    (front ? view.layer : view.ground).addChild(p);
    parts.push(p);
  };
  const shade = (px, py, w, a) => add(0, px + 1, py - w * 0.06, w * 1.58, w * 0.37 + 6, a);
  const addHybrid = (texture, item) => {
    if (view.hybridUsed >= HYBRID_CAP) return;
    const p = new Sprite(texture);
    p.anchor.set(0.5);
    p.position.set(item.x, item.y);
    p.scale.set(item.w / texture.orig.width, item.h / texture.orig.height);
    p.label = 'hybridFooting';
    p.alpha = p._baseAlpha = item.alpha;
    if (item.front) p._ridesOn = host;
    (item.front ? view.layer : view.ground).addChild(p);
    parts.push(p); rec.hybridCount++; view.hybridUsed++;
  };
  const dress = (cx, cy) => {
    const site = { x: cx, y: cy, width, shape, seed, add,
      hybrid: hybridShape ? { ix, biome, view, add: addHybrid } : null };
    if (!terrain(site)) { rec.pending = true; rec.site = site; }
  };
  if (shape.post) {
    const rail = o.rails?.[i];
    const arch = id === 'gate', down = id === 'fence-down';
    const span = rail?.span || (down ? 75 : arch ? 208 : o.piece[i] === 2 ? 152 : 131);
    const a = arch ? 0.87 : 0.53;
    /* The two leaves of a side gate meet at a slight angle. The
       roadside panels lean farther than the perimeter rails. */
    const sign = o.flip[i] ? -1 : 1;
    const near = down ? x + (rail ? 0 : sign * 4) : rail?.box?.[0] ?? x - span / 2;
    const lean = !rail ? 15 : rail.gate ? 12 : 0;
    const far = down ? near - sign * lean : near + span;
    if (rail?.gate && !arch) add(2, x, y - (down ? span / 2 : 4), down ? 96 : span, down ? span + 31 : 90, 0.67);
    else if (!arch) dress(near, y);
    shade(near, y, width, a);
    shade(far, down ? y - span : y, width, a);
  } else {
    if (!shape.low || hybridShape) dress(x, y);
    if (shape.pair || shape.hybridPair) {
      shade(x - width * 0.45, y, width * 0.24, 0.75);
      shade(x + width * 0.45, y, width * 0.24, 0.75);
    } else shade(x, y, width, shape.low ? 0.44 : 0.89);
  }
  return rec;
}

function remove(rec, view) {
  view.hybridUsed = Math.max(0, view.hybridUsed - rec.hybridCount);
  for (const p of rec.parts) if (!p.destroyed) p.destroy();
}

export class PropFooting {
  constructor(ground, layer, renderer, hybridResolve = null) {
    this.hybridResolve = hybridResolve;
    this.hybridUsed = 0;
    this.ground = ground;
    this.layer = layer;
    this.live = new Map();
    this.frame = 0;
    this.page = ground && layer ? footingPage(renderer) : null;
  }
  update(ix, sprites, pageRev = 0) {
    if (!this.page) return;
    this.frame++;
    const pagesChanged = !!this.hybridResolve && this._hybridRev !== pageRev;
    this._hybridRev = pageRev;
    for (const [i, rec] of this.live) {
      if (rec.host !== sprites.get(i) || rec.host.destroyed ||
          (pagesChanged && rec.hybridBiome && (this.hybridResolve(ix, rec.hybridBiome) ?? null) !== rec.hybridRef)) {
        remove(rec, this);
        this.live.delete(i);
      }
    }
    for (const [i, host] of sprites) {
      if (!host || host.destroyed) continue;
      let rec = this.live.get(i);
      if (!rec) { rec = attach(host, ix, i, this); this.live.set(i, rec); }
      if (rec.pending && ((this.frame + i) & 7) === 0 && terrain(rec.site)) {
        rec.pending = false;
        rec.site = null;
        rec.alpha = -1;
      }
      /* A tree becoming transparent to show the player keeps its shadow.
         A prop growing back after a repair gains its shadow as it appears. */
      const alpha = host._mendA ?? 1;
      if (rec.alpha === alpha) continue;
      rec.alpha = alpha;
      for (const p of rec.parts) p.alpha = p._baseAlpha * alpha;
    }
  }
  clear() {
    for (const rec of this.live.values()) remove(rec, this);
    this.live.clear();
  }
  destroy() {
    this.clear();
    if (!this.page) return;
    destroyTextures(this.page.cells);
    this.page.base.destroy(true);
    this.page = null;
  }
}
