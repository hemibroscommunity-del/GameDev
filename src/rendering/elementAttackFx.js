/* v2.3.7176. The sword, arrow and staff carry the weapon's element. A
 * single pool above the cast shares the loading screen's ten strips across
 * the player and peers. No new projectile, simulation, or damage site. */
import { Assets, Cache, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { GS_OUTER_RADIUS, MELEE_CONTACT_MS, SWING_RANGE } from '../data/gameSystems.js';
import { loadSetLater } from './loadSetLater.js';
import { whenPaletteDecided } from './p256.js';
import { WEAPON_MATTER, attackElement, blade, flight, scatter } from './elementAttack.js';
import { STRIKE_LIFE, drawStrike, rememberStrike, paintStrikeAtlas } from './strikeContact.js';
import { witnessCanvas } from './canvasWitness.js';
import { keepAsImage } from './keepAsImage.js';

const frames = Object.create(null);
// Shared with material fragments. The weapon system owns these textures.
export function matterFrame(element, cell) { return frames[element]?.[cell]; }
let masks;
function cutRow(tex) {
  return [0, 1, 2, 3].map(i => new Texture({ source: tex.source,
    frame: new Rectangle(i * 128, 0, 128, 128) }));
}

function strikeMasks() {
  const sheet = document.createElement('canvas');
  sheet.width = 512;
  sheet.height = 128;
  const c = sheet.getContext('2d');
  if (!c) return null;
  paintStrikeAtlas(c);
  // The flash has a solid white centre. Check it on a Safari restore
  // until the four masks can share a single recoverable image.
  witnessCanvas(sheet, 64, 64);
  const tex = Texture.from(sheet, true);
  keepAsImage(tex.source, Cache, { quiet: true });
  return cutRow(tex);
}
let warming;
export function preloadWeaponMatter() {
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
    s.scale.set(width / 128, height / 128);
    s.rotation = angle;
    s.alpha = opacity;
  }

  swing(key, x, y, aim, elapsed, duration, special, turn) {
    this.row = frames[key];
    if (!this.row || !WEAPON_MATTER[key]) return;
    const radius = special ? GS_OUTER_RADIUS * .85 : SWING_RANGE * .86;
    blade(this, WEAPON_MATTER[key], x, y - 10, aim, elapsed, duration, MELEE_CONTACT_MS, radius, turn || (Math.cos(aim) < 0 ? 1 : -1), key);
  }

  localSwing(S, elapsed, duration, turn) {
    const key = attackElement(S.rpg?.weapon, S._specialAttack);
    if (!key) return;
    const aim = S._aimAngle ?? S._lastAimAngle ?? S._swingAng ?? S._facingAngle ?? 0;
    this.swing(key, S.player.x, S.player.y, aim, elapsed, duration, S._specialAttack, turn);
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
    if (!masks) masks = strikeMasks();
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
