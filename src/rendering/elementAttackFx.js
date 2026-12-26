/* v2.3.7176. The sword, arrow and staff carry the weapon's element. A
 * single pool above the cast shares the loading screen's ten strips across
 * the player and peers. No new projectile, simulation, or damage site. */
import { Assets, Cache, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { MELEE_CONTACT_MS } from '../data/gameSystems.js';
import { loadSetLater } from './loadSetLater.js';
import { whenPaletteDecided } from './p256.js';
import { WEAPON_MATTER, blade, flight, scatter } from './elementAttack.js';
import { drawSwordSwipe, paintSwordSwipe, SWIPE_FRAMES, SWIPE_W, SWIPE_H } from './swordSwipe.js';
import { STRIKE_LIFE, drawStrike, rememberStrike, paintStrikeAtlas } from './strikeContact.js';
import { witnessCanvas } from './canvasWitness.js';
import { keepAsImage } from './keepAsImage.js';

const frames = Object.create(null);
// Shared with material fragments. The weapon system owns these textures.
export function matterFrame(element, cell) { return frames[element]?.[cell]; }
let masks, swipes;
function cutRow(tex, n = 4, w = 128, h = 128) {
  return Array.from({ length: n }, (_, i) => new Texture({ source: tex.source,
    frame: new Rectangle(i * w, 0, w, h) }));
}

function paintedRow(paint, count, width, height, solidX) {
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
  if (!swipes) swipes = paintedRow(paintSwordSwipe, SWIPE_FRAMES, SWIPE_W, SWIPE_H, SWIPE_W * 3 + 68);
  /* Load the indexed originals after renderer selection. A missing row
     retries independently without holding up entry or discarding peers. */
  if (warming) { warming.ensure(); return warming.start(); }
  const files = Object.fromEntries(Object.keys(WEAPON_MATTER).map(key =>
    [key, `/sprites/fx/matter/${key}.png?v=2.3.7176`]));
  warming = loadSetLater({
    files, into: frames, switchName: 'retrylooks',
    load: async url => {
      await whenPaletteDecided();
      const tex = await Assets.load(url);
      if (!tex || tex.width !== 512 || tex.height !== 128) {
        if (tex) await Assets.unload(url);
        return null;
      }
      return cutRow(tex);
    },
    unload: url => Assets.unload(url),
  });
  return warming.start();
}

/* Bound both the number of active contacts and the cost of a crowded
 * fight. Live weapon poses have priority over the remnants of old hits. */
const PIECES = 256, CONTACTS = 16;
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
      window.__btWeaponMatter = () => ({ pieces: self.previous, loaded: Object.keys(frames).length });
    }
  }

  hasElementArt(key) {
    return !!(key && frames[key]);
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
    this.used = 0;
  }

  place(cell, x, y, angle, width, height, opacity, tint = 0xffffff) {
    if (this.used >= PIECES || !Number.isFinite(x + y + angle + opacity)) return;
    const tex = this.row[cell];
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
    this.row = frames[key];
    if (!this.row || !WEAPON_MATTER[key]) return;
    blade(this, WEAPON_MATTER[key], x, y, aim, elapsed, duration, MELEE_CONTACT_MS, radius * .82, turn, key);
  }

  shot(a, angle, opacity) {
    const key = a._projElem || a._releaseElem || a._fxElem || a.element || null;
    this.row = key ? frames[key] : null;
    if (this.row && WEAPON_MATTER[key]) flight(this, WEAPON_MATTER[key], a, angle, opacity, this.now, key);
  }

  /* Called inside the existing accepted-burst path after deduplication.
   * The optional verdict contains only time, weapon slot and crit. */
  impact(rec) {
    if (!rememberStrike(this.contacts[this.cursor], rec)) return;
    this.cursor = (this.cursor + 1) % CONTACTS;
    if (!masks) masks = paintedRow(paintStrikeAtlas, 4, 128, 128, 64);
  }

  end() {
    for (let i = 1; i <= CONTACTS && this.used < PIECES; i++) {
      const b = this.contacts[(this.cursor + CONTACTS - i) % CONTACTS];
      if (!b.weapon) continue;
      const m = frames[b.elem] && WEAPON_MATTER[b.elem];
      const t = (this.now - b.t0) / 1000;
      if (t < 0 || t >= (m ? m.life : STRIKE_LIFE)) { b.weapon = null; continue; }
      if (b.strike?.crit) b.crit = true;
      if (m) {
        this.row = frames[b.elem];
        scatter(this, m, b, t);
      }
      if (masks && t < STRIKE_LIFE) {
        this.row = masks;
        drawStrike(this, b, t);
      }
    }
    for (let i = this.used; i < this.previous; i++) this.sprites[i].alpha = 0;
    this.previous = this.used;
  }
}
