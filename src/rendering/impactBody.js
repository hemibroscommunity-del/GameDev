/* A contact shifts only the body. Its ground ring and health plate stay put.
   White uses the arrival silhouette, with the whirlwind's warning taking priority. */
import { readImpact } from '../game/impactFeel.js';
import { whirlCatchFlash } from '../game/whirlCatch.js';

export class ImpactBodies {
  constructor(whiteFilter) {
    this.whiteFilter = whiteFilter;
    this.bodies = [];
    this.whiteCount = 0;
  }

  // Undo last frame's offsets before culling, death or a texture swap.
  reset() {
    for (const body of this.bodies) {
      if (body.destroyed) continue;
      body.position.set(body._impactX, body._impactY);
      if (body._impactWhite && body.filters === body._impactWhite) body.filters = null;
      body._impactWhite = null;
    }
    this.bodies.length = 0;
    this.whiteCount = 0;
  }

  pose(S, m, display, now) {
    const body = display._spriteBody;
    if (!body?.visible || !(now < m._hitAnimEnd) || m._spawnFxAt || m._burPhase ||
        (m._transformStart && now - m._transformStart < m._transformHoldMs)) return;
    const impact = readImpact(m, now);
    if (!impact) return;
    this.bodies.push(body);
    body._impactX = body.x;
    body._impactY = body.y;
    body.position.set(body.x + impact.dx / display.scale.x, body.y + impact.dy / display.scale.y);
    // Bound the number of filter passes on a swing through a crowd.
    if (impact.white && this.whiteCount < 4 && !body.filters?.length && whirlCatchFlash(S, m, now) < 0) {
      body.filters = [this.whiteFilter];
      body._impactWhite = body.filters;
      this.whiteCount++;
    }
  }
}
