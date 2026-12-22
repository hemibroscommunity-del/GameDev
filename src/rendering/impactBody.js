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
      if (body.scale) {
        body.scale.set(body._impactSX, body._impactSY);
        body.rotation = body._impactRotation;
      }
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
    // Save the actual pose, including an attack mirrored on this tick.
    // No scale, tilt or offset can leak into the next frame or a death.
    if (body.scale) {
      body._impactSX = body.scale.x;
      body._impactSY = body.scale.y;
      body._impactRotation = body.rotation;
      body.scale.set(body.scale.x * (1 + impact.squeeze), body.scale.y / (1 + impact.squeeze));
      body.rotation += impact.lean;
    }
    body.position.set(body.x + impact.dx / display.scale.x, body.y + (impact.dy - impact.lift) / display.scale.y);
  }
}
