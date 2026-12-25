/* v2.3.7384: Pooled Pixi renderer for lingering post-kill elemental ground
 * aftermath effects. Lives on telegraphLayer beneath players, monsters, and
 * loot, reusing the already-preloaded matter strips with zero network fetches
 * and zero per-frame allocations. */
import { Container, Graphics, Sprite } from 'pixi.js';
import { matterFrame } from './elementAttackFx.js';
import { AFTERMATH_MAX, AFTERMATH_MS, aftermathElement, aftermathPose } from './killAftermath.js';

const MAX_SPRITES = AFTERMATH_MAX * 6;

export class KillAftermathFx {
  constructor(layer) {
    this.root = layer.addChild(new Container());
    this.root.eventMode = 'none';
    this.gfx = this.root.addChild(new Graphics());
    this.spriteGroup = this.root.addChild(new Container());
    this.spriteGroup.eventMode = 'none';
    this.sprites = [];
    this.spots = [];
    this._aliveById = new Map();
    this._zone = null;
    this._seq = 0;
    this._used = 0;
    this._prevUsed = 0;
    this._spawnedTotal = 0;
    if (typeof window !== 'undefined') {
      const self = this;
      window.__btKillAftermath = () => self.probe();
    }
  }

  clear() {
    this.spots.length = 0;
    this._aliveById.clear();
    this.gfx.clear();
    for (const s of this.sprites) if (s && !s.destroyed) s.visible = false;
    this._used = 0;
    this._prevUsed = 0;
  }

  spawn(x, y, elem, now) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (this.spots.length >= AFTERMATH_MAX) this.spots.shift();
    this.spots.push({
      x,
      y,
      elem: elem || 'stone',
      t0: now,
      seed: ++this._seq,
    });
    this._spawnedTotal++;
  }

  update(S, now) {
    if (!S) return;
    const zone = S.currentZone || null;
    if (zone !== this._zone) {
      this.clear();
      this._zone = zone;
      /* Seed existing monster states on zone entry so already-dead monsters
         never burst fresh patches when you walk into the zone. */
      if (Array.isArray(S.monsters)) {
        for (const m of S.monsters) {
          if (m && m.id != null) this._aliveById.set(m.id, m.alive !== false);
        }
      }
      return;
    }

    if (Array.isArray(S.monsters)) {
      for (let i = 0; i < S.monsters.length; i++) {
        const m = S.monsters[i];
        if (!m || m.id == null) continue;
        const aliveNow = m.alive !== false;
        const wasAlive = this._aliveById.get(m.id);
        if (wasAlive === true && !aliveNow) {
          const sx = Number.isFinite(m.x) ? m.x : m.renderX;
          const sy = Number.isFinite(m.y) ? m.y : m.renderY;
          this.spawn(sx, sy, aftermathElement(m, zone), now);
        }
        this._aliveById.set(m.id, aliveNow);
      }
      if (this._aliveById.size > 256) {
        const liveIds = new Set();
        for (const m of S.monsters) if (m && m.id != null) liveIds.add(m.id);
        for (const id of this._aliveById.keys()) {
          if (!liveIds.has(id)) this._aliveById.delete(id);
        }
      }
    }

    this.gfx.clear();
    this._used = 0;

    for (let i = this.spots.length - 1; i >= 0; i--) {
      const spot = this.spots[i];
      if (now - spot.t0 >= AFTERMATH_MS) {
        this.spots.splice(i, 1);
        continue;
      }
      const pose = aftermathPose(spot, now);
      if (!pose) continue;
      const { cfg } = pose;
      /* Layered ground stain + glowing/rippling rim */
      this.gfx.ellipse(spot.x, spot.y, pose.rx, pose.ry);
      this.gfx.fill({ color: cfg.baseColor, alpha: cfg.baseAlpha * pose.alpha });
      this.gfx.ellipse(spot.x, spot.y, pose.rx * 0.56, pose.ry * 0.56);
      this.gfx.fill({ color: cfg.innerColor, alpha: cfg.baseAlpha * 0.65 * pose.alpha });
      this.gfx.ellipse(spot.x, spot.y, pose.ringRx, pose.ringRy);
      this.gfx.stroke({ color: cfg.ringColor, width: 1.8, alpha: pose.ringAlpha });

      for (let j = 0; j < pose.pieces.length; j++) {
        if (this._used >= MAX_SPRITES) break;
        const p = pose.pieces[j];
        if (!(p.alpha > 0.02)) continue;
        const tex = matterFrame(spot.elem, p.cell);
        if (!tex) continue;
        let sp = this.sprites[this._used++];
        if (!sp || sp.destroyed) {
          sp = this.spriteGroup.addChild(new Sprite(tex));
          sp.anchor.set(0.5);
          this.sprites[this._used - 1] = sp;
        }
        if (sp.texture !== tex) sp.texture = tex;
        sp.position.set(p.x, p.y);
        sp.scale.set(p.w / 128, p.h / 128);
        sp.rotation = p.rot;
        sp.alpha = p.alpha;
        if (!sp.visible) sp.visible = true;
      }
    }

    for (let i = this._used; i < this._prevUsed; i++) {
      const sp = this.sprites[i];
      if (sp && !sp.destroyed && sp.visible) sp.visible = false;
    }
    this._prevUsed = this._used;
  }

  probe() {
    return {
      active: this.spots.length,
      spawnedTotal: this._spawnedTotal,
      spritesUsed: this._prevUsed,
      spots: this.spots.map((s) => ({ elem: s.elem, x: Math.round(s.x), y: Math.round(s.y) })),
    };
  }
}
