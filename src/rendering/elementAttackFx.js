/* v2.3.7176. The sword, arrow and staff carry the weapon's element. A
 * single pool above the cast shares the loading screen's ten strips across
 * the player and peers. No new projectile, simulation, or damage site. */
import { Assets, Cache, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { MELEE_CONTACT_MS, STAFF_BIG_BOLT_SCALE } from '../data/gameSystems.js';
import { loadSetLater } from './loadSetLater.js';
import { whenPaletteDecided } from './p256.js';
import { WEAPON_MATTER, blade, flight, scatter } from './elementAttack.js';
import { drawSwordSwipe, paintSwordSwipe, SWIPE_FRAMES, SWIPE_W, SWIPE_H } from './swordSwipe.js';
import { STRIKE_LIFE, drawStrike, rememberStrike, paintStrikeAtlas } from './strikeContact.js';
import { witnessCanvas } from './canvasWitness.js';
import { keepAsImage } from './keepAsImage.js';
import { lazyPaintedRow, paintCut, paintFlight, paintBreak, paintWake, shotElement } from './imbued.js';
import { monsterContacts } from '../game/elemHits.js';
import { motionReduced } from '../game/contactPunch.js';
import { paintSpecialCut, paintSpecialFlight, paintSpecialField, SPECIAL_EXTRA_MAX } from './elementSpecialFx.js';
import { elementFields, fieldDuration } from '../game/elementSpecialFields.js';
import { WHIRL_FX_MS } from './fxStrips.js';

const frames = Object.create(null);
// v2.3.7151: two independent requests per element. Losing an overlay
// cannot lose a missile. No per-frame cropping, masks or new canvases.
function paintedRow(key) { return frames['paint:' + key]; }
export function elementFrame(key, name) { return paintedRow(key)?.(name); }
function cutPaint(tex) {
  return lazyPaintedRow((x, y, width, height) =>
    new Texture({ source: tex.source, frame: new Rectangle(x, y, width, height) }));
}
// Shared with material fragments. The weapon system owns these textures.
export function matterFrame(element, cell) { return frames[element]?.[cell]; }
let masks, swipes;
function cutRow(tex, n = 4, w = 128, h = 128) {
  return Array.from({ length: n }, (_, i) => new Texture({ source: tex.source,
    frame: new Rectangle(i * w, 0, w, h) }));
}

function canvasRow(paint, count, width, height, solidX) {
  const sheet = document.createElement('canvas');
  sheet.width = width * count;
  sheet.height = height;
  const c = sheet.getContext('2d');
  if (!c) return null;
  paint(c);
  // Check an opaque pixel on Safari restores until the image is ready.
  witnessCanvas(sheet, solidX, height / 2);
  const tex = Texture.from(sheet, true);
  keepAsImage(tex.source, Cache, { quiet: true });
  return cutRow(tex, count, width, height);
}
let warming;
export function preloadWeaponMatter() {
  if (!swipes) swipes = canvasRow(paintSwordSwipe, SWIPE_FRAMES, SWIPE_W, SWIPE_H, SWIPE_W * 3 + 68);
  /* Load the indexed originals after renderer selection. A missing row
     retries independently without holding up entry or discarding peers. */
  if (warming) { warming.ensure(); return warming.start(); }
  const files = Object.fromEntries(Object.keys(WEAPON_MATTER).map(key =>
    [key, `/sprites/fx/matter/${key}.png?v=2.3.7176`]));
  for (const key of Object.keys(WEAPON_MATTER)) files['paint:' + key] = '/sprites/fx/imbued/' + key + '.png?v=2.3.7151';
  warming = loadSetLater({
    files, into: frames, switchName: 'retrylooks',
    load: async url => {
      await whenPaletteDecided();
      const tex = await Assets.load(url);
      const page = url.includes('/imbued/');
      if (!tex || tex.width !== (page ? 320 : 512) || tex.height !== (page ? 176 : 128)) {
        if (tex) await Assets.unload(url);
        return null;
      }
      return page ? cutPaint(tex) : cutRow(tex);
    },
    unload: url => Assets.unload(url),
  });
  return warming.start();
}

/* Bound both the number of active contacts and the cost of a crowded
 * fight. Live weapon poses have priority over the remnants of old hits. */
const PIECES = 256, CONTACTS = 16, SPECIAL_PIECES = 60;
export class ElementAttackFx {
  constructor(layer) {
    // Retain only the high-water mark of simultaneous weapon effects.
    this.group = layer.addChild(new Container());
    this.group.eventMode = 'none';
    this.sprites = [];
    this.contacts = Array.from({ length: CONTACTS }, () => ({}));
    this.cursor = this.used = this.previous = 0;
    if (typeof window !== 'undefined') {
      const self = this;
      window.__btWeaponMatter = () => {
        const keys = Object.keys(WEAPON_MATTER);
        return { pieces: self.previous, loaded: keys.filter(k => frames[k]).length, painted: keys.filter(paintedRow).length };
      };
    }
  }

  select(key) {
    this.row = frames[key];
    this.paint = paintedRow(key);
    return !!this.paint;
  }

  /* v2.3.7151: one projectile body. StaffCastFx still computes the
     crystal-to-flight offset, including very close impacts. If a sheet is
     unavailable or the pool fills, leave the original shot visible. */
  drawShot(renderer, arrow, S, p, angle, alpha, now, probe, who, color) {
    if (!this.canPaintShot(p) || !(alpha > 0)) return false;
    const staff = p.isStaff || p._isStaffProj;
    const pose = staff && renderer._staffFx
      ? renderer._staffFx.bolt(p, p._renderX, p._renderY, p.ang, 1, now, S, alpha, true) : null;
    if (!this.shot(p, pose ? pose.rot : angle, alpha, arrow, pose ? pose.grow : 1)) return false;
    if (probe) probe.push({ who, kind: staff ? (p.big ? 'bigbolt' : 'bolt') : 'arrow',
      elem: shotElement(p), color, painted: true, alpha: +alpha.toFixed(3), life: p.life });
    if (!staff) {
      if (p.isSpecial) { renderer._specialArrowsDrawn++; renderer._specialArrowHeads++; }
      else { renderer._arrowsDrawn++; renderer._arrowHeadsDrawn++; }
    }
    return true;
  }

  canPaintShot(p) {
    return !p.planted && (!p.stuckIn || p._landFx) && (!p.ice || p.isStaff) &&
      this.used + 8 <= PIECES && !!paintedRow(shotElement(p));
  }

  clear() {
    for (const b of this.contacts) b.weapon = null;
    for (const sprite of this.sprites) sprite.alpha = 0;
    this.cursor = this.used = this.previous = 0;
  }

  begin(zone, now) {
    if (warming) warming.ensure();
    if (zone !== this.zone) { this.clear(); this.zone = zone; }
    this.now = now;
    this.used = this.specialUsed = 0;
  }

  place(cell, x, y, angle, width, height, opacity, tint = 0xffffff) {
    if (this.used >= PIECES || !Number.isFinite(x + y + angle + opacity)) return;
    const tex = typeof cell === 'string' ? this.paint?.(cell) : typeof cell === 'number' ? this.row?.[cell] : cell;
    if (!tex) return;
    let s = this.sprites[this.used++];
    if (!s) {
      s = this.group.addChild(new Sprite(tex));
      s.anchor.set(.5);
      this.sprites.push(s);
    }
    if (s.texture !== tex) s.texture = tex;
    s.tint = tint;
    s.position.set(x, y);
    s.scale.set(width / tex.width, height / tex.height);
    s.rotation = angle;
    s.alpha = opacity;
  }

  // v2.3.6228. One pooled swipe for every sword. The gem follows the
  // same arc just inside it, even on a mirrored sheet or a backhand.
  swing(key, x, y, aim, elapsed, duration, radius, turn, special) {
    if (swipes) {
      this.row = swipes;
      drawSwordSwipe(this, x, y, aim, elapsed, duration, MELEE_CONTACT_MS, radius, turn,
        special && !key ? 0xffdf85 : 0xffffff);
    }
    if (!key || !Object.hasOwn(WEAPON_MATTER, key)) return false;
    if (this.select(key) && this.used < PIECES) {
      paintCut(this, key, x, y, aim, elapsed, duration, MELEE_CONTACT_MS, radius * .92, turn);
      if (special && this.canSpecial(SPECIAL_EXTRA_MAX)) {
        const before = this.used;
        paintSpecialCut(this, key, x, y, aim, elapsed, duration, MELEE_CONTACT_MS, radius * .92, turn);
        this.specialUsed += this.used - before;
      }
      return true;
    }
    if (this.row) blade(this, WEAPON_MATTER[key], x, y, aim, elapsed, duration, MELEE_CONTACT_MS, radius * .82, turn, key);
    return false;
  }

  shot(a, angle, opacity, arrow, grow = 1) {
    const key = shotElement(a);
    if (!key || !(opacity > 0)) return false;
    if (this.select(key) && this.used + 8 <= PIECES) {
      const k = a.big ? STAFF_BIG_BOLT_SCALE : a.isSpecial ? 1.35 : a._gk > 0 ? a._gk : 1;
      // The painted core is wider than the plain orb. Leave room for its wake.
      const scale = k * grow * (a.big ? .81 : 1);
      // Reserve the primary projectile before adding the special corona.
      if (a.isSpecial && this.canSpecial(SPECIAL_EXTRA_MAX, 8)) {
        const before = this.used;
        paintSpecialFlight(this, key, a, angle, opacity, this.now, arrow.lenPx, arrow.anchor.x, scale);
        this.specialUsed += this.used - before;
      }
      paintFlight(this, key, a, angle, opacity, this.now, arrow.lenPx, arrow.anchor.x, scale, arrow.full);
      return true;
    }
    return false;
  }

  fallback(a, angle, opacity) {
    const key = shotElement(a);
    if (!key) return;
    this.select(key);
    if (this.row) flight(this, WEAPON_MATTER[key], a, angle, opacity, this.now, key);
  }

  canSpecial(n, reserve = 0) {
    return this.used + reserve + n <= PIECES && this.specialUsed + n <= SPECIAL_PIECES;
  }

  specialField(field, duration) {
    if (!field?.elem || !this.canSpecial(field.kind === 'pushback' ? 16 : SPECIAL_EXTRA_MAX) || !this.select(field.elem)) return;
    const before = this.used;
    paintSpecialField(this, field, this.now - field.t0, duration);
    this.specialUsed += this.used - before;
  }

  snow(sp) {
    if (this.select('frost')) paintWake(this, 'frost', sp.x, sp.y, sp.ang || 0, .82, .82, this.now);
  }

  blows(S) {
    // v2.3.7152: use this existing late-frame door. The large effects
    // renderer has no new hot-path call sites and normal combat allocates
    // no empty tactical arrays. Only living infused casts draw here.
    if (S._whirlFx?.elem) this.specialField(S._whirlFx, WHIRL_FX_MS);
    const peers = S._peerWhirlFx;
    if (peers?.length) for (const field of peers) this.specialField(field, WHIRL_FX_MS);
    const fields = elementFields(S, this.now);
    if (fields) for (const field of fields) this.specialField(field, fieldDuration(field));
    const q = monsterContacts(S);
    if (!q?.length) return;
    for (const hit of q) {
      if (hit.zone === S.currentZone && this.now - hit.at < 400)
        this.landing(hit.elem, hit.x, hit.y, 24, hit.ang, hit.at);
    }
    q.length = 0;
  }

  landing(elem, x, y, height, ang, at = this.now) {
    if (!paintedRow(elem)) return false;
    const b = this.contacts[this.cursor];
    // Use the radial spread for an enemy strike. No second verdict or flash.
    b.id = this.cursor;
    b.weapon = 'bolt'; b.enemy = true; b.crit = b.big = false; b.strike = null;
    b.ang = ang; b.elem = elem; b.t0 = at; b.ex = x; b.ey = y; b.ez = height;
    this.cursor = (this.cursor + 1) % CONTACTS;
    return true;
  }

  /* Called inside the existing accepted-burst path after deduplication.
   * The optional verdict contains only time, weapon slot and crit. */
  impact(rec) {
    if (!rememberStrike(this.contacts[this.cursor], rec)) return;
    this.contacts[this.cursor].enemy = false;
    this.cursor = (this.cursor + 1) % CONTACTS;
    if (!paintedRow(rec.elem) && !masks) masks = canvasRow(paintStrikeAtlas, 4, 128, 128, 64);
  }

  end() {
    for (let i = 1; i <= CONTACTS && this.used < PIECES; i++) {
      const b = this.contacts[(this.cursor + CONTACTS - i) % CONTACTS];
      if (!b.weapon) continue;
      const painted = this.select(b.elem);
      const m = (painted || this.row) && WEAPON_MATTER[b.elem];
      const t = (this.now - b.t0) / 1000;
      if (t < 0 || t >= (m ? m.life : STRIKE_LIFE)) { b.weapon = null; continue; }
      if (b.strike?.crit) b.crit = true;
      if (painted) paintBreak(this, b, t);
      if (m && this.row && !motionReduced()) scatter(this, m, b, t, painted);
      if (!painted && masks && t < STRIKE_LIFE) {
        this.row = masks;
        drawStrike(this, b, t);
      }
    }
    for (let i = this.used; i < this.previous; i++) this.sprites[i].alpha = 0;
    this.previous = this.used;
  }
}
