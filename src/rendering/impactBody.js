/* v2.3.6226. Keep the direction and weight of the hit without whitening
   a creature or replacing any existing filters, even for a whole crowd. */
import { readImpact } from '../game/impactFeel.js';

export class ImpactBodies {
  constructor() {
    this.bodies = [];
  }

  // Undo last frame's offsets before culling, death or a texture swap.
  reset() {
    for (const body of this.bodies) {
      if (body.destroyed) continue;
      body.position.set(body._impactX, body._impactY);
    }
    this.bodies.length = 0;
  }

  pose(m, display, now) {
    const body = display._spriteBody;
    if (!body?.visible || !(now < m._hitAnimEnd) || m._spawnFxAt || m._burPhase ||
        (m._transformStart && now - m._transformStart < m._transformHoldMs)) return;
    const impact = readImpact(m, now);
    if (!impact) return;
    this.bodies.push(body);
    body._impactX = body.x;
    body._impactY = body.y;
    body.position.set(body.x + impact.dx / display.scale.x, body.y + impact.dy / display.scale.y);
  }
}
