/* v2.3.7176. The sword, arrow and staff carry the weapon's element. A
 * single pool above the cast shares the loading screen's ten strips across
 * the player and peers. No new projectile, simulation, or damage site. */
import { Container, Sprite, Texture } from 'pixi.js';
import { GS_OUTER_RADIUS, MELEE_CONTACT_MS, SWING_RANGE } from '../data/gameSystems.js';
import { loadTrackedStrip } from './zoneTextures.js';
import { WEAPON_MATTER, attackElement, blade, flight, scatter } from './elementAttack.js';

const frames = Object.create(null);
let warming;
export function preloadWeaponMatter() {
  /* Wait for all ten reads before allowing a retry. A failed sheet is
     asked for again on the next preload, without reloading its siblings. */
  if (!warming) warming = Promise.allSettled(Object.keys(WEAPON_MATTER).map(async key => {
    if (frames[key]) return;
    const url = `/sprites/fx/matter/${key}.png?v=2.3.7176`;
    const row = await loadTrackedStrip('weapon-matter', url, 128, 128);
    if (row.length !== 4) throw new Error(`Missing weapon matter strip ${key}`);
    frames[key] = row;
  })).then(results => {
    const failed = results.find(r => r.status === 'rejected');
    if (failed) throw failed.reason;
  }).catch(error => {
    warming = null;
    throw error;
  });
  return warming;
}

/* Bound both the number of active contacts and the cost of a crowded
 * fight. Live weapon poses have priority over the remnants of old hits. */
const PIECES = 128, CONTACTS = 16;
export class ElementAttackFx {
  constructor(layer) {
    const group = new Container();
    layer.addChild(group);
    this.sprites = Array.from({ length: PIECES }, () => {
      const sprite = new Sprite(Texture.EMPTY);
      sprite.anchor.set(.5);
      sprite.alpha = 0;
      group.addChild(sprite);
      return sprite;
    });
    this.contacts = Array.from({ length: CONTACTS }, () => ({}));
    this.cursor = this.used = this.previous = 0;
  }

  clear() {
    for (const b of this.contacts) b.elem = null;
    for (const sprite of this.sprites) sprite.alpha = 0;
    this.cursor = this.used = this.previous = 0;
  }

  begin(zone, now) {
    if (zone !== this.zone) { this.clear(); this.zone = zone; }
    this.now = now;
    this.used = 0;
  }

  place(cell, x, y, angle, width, height, opacity) {
    if (this.used >= PIECES || !Number.isFinite(x + y + angle + opacity)) return;
    const s = this.sprites[this.used++];
    const tex = this.row[cell];
    if (s.texture !== tex) s.texture = tex;
    s.position.set(x, y);
    s.scale.set(width / 128, height / 128);
    s.rotation = angle;
    s.alpha = opacity;
  }

  swing(key, x, y, aim, elapsed, duration, special, turn) {
    this.row = frames[key];
    if (!this.row) return;
    const radius = special ? GS_OUTER_RADIUS * .85 : SWING_RANGE * .86;
    blade(this, WEAPON_MATTER[key], x, y - 10, aim, elapsed, duration, MELEE_CONTACT_MS, radius, turn || (Math.cos(aim) < 0 ? 1 : -1));
  }

  localSwing(S, elapsed, duration, turn) {
    const key = attackElement(S.rpg?.weapon, S._specialAttack);
    if (!key) return;
    const aim = S._aimAngle ?? S._lastAimAngle ?? S._swingAng ?? S._facingAngle ?? 0;
    this.swing(key, S.player.x, S.player.y, aim, elapsed, duration, S._specialAttack, turn);
  }

  shot(a, angle, opacity) {
    this.row = frames[a._projElem];
    if (this.row) flight(this, WEAPON_MATTER[a._projElem], a, angle, opacity, this.now);
  }

  /* Called inside the existing accepted-burst path after deduplication.
   * Keep only coordinates and scalar flags, never monster art references. */
  impact(rec) {
    if (!frames[rec.elem] || (rec.weapon !== 'sword' && rec.weapon !== 'arrow' && rec.weapon !== 'bolt')) return;
    const b = this.contacts[this.cursor];
    this.cursor = (this.cursor + 1) % CONTACTS;
    b.id = rec.id;
    b.t0 = rec.t0;
    b.elem = rec.elem;
    b.weapon = rec.weapon;
    b.ang = rec.ang;
    b.ex = rec.ex;
    b.ey = rec.ey;
    b.ez = rec.ez;
    b.crit = rec.crit;
    b.big = rec.big;
  }

  end() {
    for (let i = 1; i <= CONTACTS && this.used < PIECES; i++) {
      const b = this.contacts[(this.cursor + CONTACTS - i) % CONTACTS];
      if (!b.elem) continue;
      const m = WEAPON_MATTER[b.elem];
      const t = (this.now - b.t0) / 1000;
      if (t < 0 || t >= m.life) { b.elem = null; continue; }
      this.row = frames[b.elem];
      scatter(this, m, b, t);
    }
    for (let i = this.used; i < this.previous; i++) this.sprites[i].alpha = 0;
    this.previous = this.used;
  }
}
