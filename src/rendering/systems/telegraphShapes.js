/* ═══ v2.3.4011: THE MOVES' WARNINGS, DRAWN (a lane, a fan, two rings) ═══
 * (spec: docs/specs/monster-moves.md)
 *
 * effectsRenderer.js draws every kit's warning as a ring that fills as the
 * wind-up runs (v2.3.1730: when it is solid, the hit lands).  A move of the
 * tiers past the first (server/src/monstermoves.js) may warn in another
 * shape; the telegraph's entry carries it as `geo` (src/game/monsterMoves.js
 * moveGeometry) and is drawn here, in the same Graphics, the same colour and
 * the same filling, so it reads as the same language:
 *
 *   line    a charge's lane: a band from the monster through you and on,
 *           with an arrowhead at its end -- step off its side
 *   fan     a volley: a faint line to each ball's landing spot and a ring
 *           where each lands -- stand between them, or further off
 *   rings   a two-step slam: the small ring and the big one round it
 *   ring    an area slam's ring round it
 *   follow  a combo's ring, round the monster wherever it is (a player's
 *           blows cannot shove it while it winds up, but a gust can)
 *
 * Exactly what the worker tests: the lane's width, each ball's ring and each
 * slam's radius are its numbers (a warning that lied about its size would be
 * worse than none).
 *
 * EACH EDGE IS DRAWN TWICE, a dark band under the colour: an element's colour
 * on its own land's ground (the Stone Hollows' brown on its stones, frost's
 * blue on snow) read as nothing on the first phone picture
 * (tools/qa/mp/out/monstermoves-combo.png), the elemWindup shapes' lesson.
 * Returns true when it drew the entry. */
import { monsterById } from '../../networking/entityIndex.js';

const EDGE = 0x1a1410;
function edge(gfx, col, a, w) {
  gfx.stroke({ color: EDGE, width: (w || 2) + 3, alpha: a * 0.55 });
}
function line(gfx, col, a, w) {
  gfx.stroke({ color: col, width: w || 2.5, alpha: a });
}
// All beats are visible at once. The next one fills to impact. A spent
// lane disappears so a player can cross it between two strikes.
function drawBeats(gfx, tz, age, col) {
  const time = age * tz.duration;
  let last = 0, next = true;
  for (const beat of tz.geo.beats) {
    if (beat[0] <= time) { last = beat[0]; continue; }
    const phase = Math.max(0, (time - last) / (beat[0] - last));
    const strokeA = next ? 0.86 + phase * 0.14 : 0.42;
    const fillA = next ? 0.24 + phase * 0.27 : 0.09;
    for (let i = 1; i < beat.length; i++) {
      const part = beat[i], x = tz.x + part[0], y = tz.y + part[1], r = part[2];
      if (part.length === 5) {
        const bx = tz.x + part[3], by = tz.y + part[4];
        const len = Math.hypot(bx - x, by - y);
        const nx = (y - by) * r / len, ny = (bx - x) * r / len;
        const band = [x + nx, y + ny, bx + nx, by + ny, bx - nx, by - ny, x - nx, y - ny];
        gfx.poly(band);
        gfx.fill({ color: col, alpha: fillA });
        gfx.poly(band);
        edge(gfx, col, strokeA);
        gfx.poly(band);
        line(gfx, col, strokeA);
        if (next) {
          const px = x + (bx - x) * phase, py = y + (by - y) * phase;
          gfx.moveTo(px - nx, py - ny);
          gfx.lineTo(px + nx, py + ny);
          line(gfx, 0xfffadc, 0.95, 3.5);
        }
      } else {
        const hole = part[3] || 0;
        if (hole) {
          gfx.circle(x, y, (r + hole) / 2);
          gfx.stroke({ color: col, width: r - hole, alpha: fillA });
          gfx.circle(x, y, hole);
          edge(gfx, col, strokeA);
          gfx.circle(x, y, hole);
          line(gfx, col, strokeA);
        } else {
          gfx.circle(x, y, r);
          gfx.fill({ color: col, alpha: fillA });
        }
        gfx.circle(x, y, r);
        edge(gfx, col, strokeA);
        gfx.circle(x, y, r);
        line(gfx, col, strokeA);
        if (next && phase > 0) {
          gfx.circle(x, y, hole + (r - hole) * phase);
          line(gfx, 0xfffadc, 0.95, 3.5);
        }
      }
    }
    next = false;
  }
  // Ice-blue double rim on the defended side, only while braced.
  if (tz.geo.guard && time < tz.geo.beats[0][0]) {
    for (const [middle, half] of tz.geo.guard) {
      const from = (middle - half) / 1000, to = (middle + half) / 1000;
      for (const [width, color] of [[8, EDGE], [5, 0x49bff1], [2, 0xeaffff]]) {
        if (half >= 3142) gfx.circle(tz.x, tz.y, 45);
        else gfx.arc(tz.x, tz.y, 45, from, to);
        gfx.stroke({ color, width, alpha: 0.92 });
      }
    }
  }
  return true;
}

// Keep the damage boundary fixed. A second band of light expands to meet
// it at impact. All strokes share the ground Graphics, below both actors.
function rim(gfx, x, y, rx, ry) {
  if (rx === ry) gfx.circle(x, y, rx);
  else gfx.ellipse(x, y, rx, ry);
}

function lightGround(gfx, x, y, rx, ry, age, col, k) {
  rim(gfx, x, y, rx, ry);
  gfx.fill({ color: col, alpha: 0.23 + age * 0.25 });
  rim(gfx, x, y, rx, ry);
  gfx.stroke({ color: EDGE, alpha: 0.64, width: 6 * k });
  rim(gfx, x, y, rx, ry);
  gfx.stroke({ color: col, alpha: 0.94, width: 4 * k });
  rim(gfx, x, y, rx, ry);
  gfx.stroke({ color: 0xfff2ae, alpha: 0.83 + age * 0.17, width: 1.5 * k });
  if (age > 0.02) {
    rim(gfx, x, y, rx * age, ry * age);
    gfx.stroke({ color: 0xffbb37, width: 7 * k, alpha: 0.23 });
    rim(gfx, x, y, rx * age, ry * age);
    gfx.stroke({ color: 0xfffcd9, width: 2 * k, alpha: 0.55 + age * 0.45 });
  }
}

// A swing is single-target. Show the full escape distance and light the
// facing side. A throw has only a heading until its destination is known.
function drawGroundCue(gfx, tz, age, col, S) {
  const g = tz.geo;
  let x = tz.x, y = tz.y;
  if (g?.shape === 'swing' || g?.shape === 'throw') {
    const m = S?.monsters && monsterById(S.monsters, g.mid);
    if (interrupted(m, tz.ts)) return true;
    if (m && Number.isFinite(m.x) && Number.isFinite(m.y)) { x = m.x; y = m.y; }
  }
  const r = tz.r || 55, cam = S?.camera;
  if (cam && S._viewW > 0 && S._viewH > 0 &&
      (x + r + 16 < cam.x || x - r - 16 > cam.x + S._viewW ||
       y + r + 16 < cam.y || y - r - 16 > cam.y + S._viewH)) return true;
  const k = Math.max(0.75, Math.min(2, 1 / (S?._worldScaleX || 1)));
  if (g?.shape !== 'throw') lightGround(gfx, x, y, r, g?.ry || r, age, col, k);
  if (g?.tip) {
    const { ux, uy, tip } = g;
    const size = Math.min(tip * 0.27, 10 * k);
    for (let i = 0; i < 2; i++) {
      const d = tip - size * (1.3 - age + i * 1.25);
      const px = x + ux * d, py = y + uy * d, bx = px - ux * size, by = py - uy * size;
      for (let j = 0; j < 2; j++) {
        gfx.moveTo(bx - uy * size, by + ux * size);
        gfx.lineTo(px, py);
        gfx.lineTo(bx + uy * size, by - ux * size);
        gfx.stroke({ color: j ? 0xfffadc : 0xb92f14, width: (j ? 2.5 : 6) * k, alpha: i ? 0.82 : 1 });
      }
    }
  }
  return true;
}

function interrupted(m, start) {
  return m && (m.alive === false || m.curHp === 0 || m._burstUntil > start || m._stunUntil > start);
}

export function drawTelegraphShape(gfx, tz, age, col, S) {
  const g = tz && tz.geo;
  if (!tz) return false;
  // Only pending casts carry a top-level mid. Bash and death cancel
  // them, including later beats of the same combo. A fuse still burns.
  if (tz.mid != null && interrupted(monsterById(S?.monsters, tz.mid), tz.ts)) return true;
  if (!g || g.shape === 'swing' || g.shape === 'throw' || g.shape === 'landing' ||
      g.shape === 'burst' || g.shape === 'ring') return drawGroundCue(gfx, tz, age, col, S);
  if (g.shape === 'field') return drawBeats(gfx, tz, age, col);
  const fillA = 0.22 + age * 0.26, lineA = 0.83 + age * 0.17;
  if (g.shape === 'line') {
    const dx = g.bx - tz.x, dy = g.by - tz.y, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * g.w, ny = dx / L * g.w;
    const band = [tz.x + nx, tz.y + ny, g.bx + nx, g.by + ny, g.bx - nx, g.by - ny, tz.x - nx, tz.y - ny];
    gfx.poly(band);
    gfx.fill({ color: col, alpha: fillA });
    gfx.poly(band);
    edge(gfx, col, lineA);
    gfx.poly(band);
    line(gfx, col, lineA);
    /* the arrowhead: which way it runs */
    const ux = dx / L, uy = dy / L, hx = g.bx - ux * g.w * 1.4, hy = g.by - uy * g.w * 1.4;
    gfx.poly([g.bx, g.by, hx + nx * 0.8, hy + ny * 0.8, hx - nx * 0.8, hy - ny * 0.8]);
    gfx.fill({ color: col, alpha: lineA });
    return true;
  }
  if (g.shape === 'fan') {
    for (let i = 0; i < g.n; i++) {
      const a = g.ang + (g.n > 1 ? (i / (g.n - 1) - 0.5) * g.span : 0);
      const ex = tz.x + Math.cos(a) * g.len, ey = tz.y + Math.sin(a) * g.len;
      gfx.moveTo(tz.x, tz.y);
      gfx.lineTo(ex, ey);
      line(gfx, col, lineA * 0.5, 2);
      gfx.circle(ex, ey, g.br);
      gfx.fill({ color: col, alpha: fillA });
      gfx.circle(ex, ey, g.br);
      edge(gfx, col, lineA);
      gfx.circle(ex, ey, g.br);
      line(gfx, col, lineA);
    }
    return true;
  }
  if (g.shape === 'rings') {
    const R = tz.r || 150;
    gfx.circle(tz.x, tz.y, R);
    gfx.fill({ color: col, alpha: fillA * 0.6 });
    gfx.circle(tz.x, tz.y, R);
    edge(gfx, col, lineA);
    gfx.circle(tz.x, tz.y, R);
    line(gfx, col, lineA);
    gfx.circle(tz.x, tz.y, g.r0);
    gfx.fill({ color: col, alpha: fillA });
    gfx.circle(tz.x, tz.y, g.r0);
    edge(gfx, col, lineA);
    gfx.circle(tz.x, tz.y, g.r0);
    line(gfx, col, lineA);
    return true;
  }
  if (g.shape === 'follow') {
    /* round the monster where it is drawn now (its last place if gone) */
    let x = tz.x, y = tz.y;
    const list = (S && S.monsters) || [];
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m && m.id === g.mid) {
        x = typeof m.renderX === 'number' ? m.renderX : m.x;
        y = typeof m.renderY === 'number' ? m.renderY : m.y;
        tz.x = x; tz.y = y;
        break;
      }
    }
    const R = tz.r || 100;
    gfx.circle(x, y, R);
    gfx.fill({ color: col, alpha: fillA });
    gfx.circle(x, y, R);
    edge(gfx, col, lineA);
    gfx.circle(x, y, R);
    line(gfx, col, lineA);
    return true;
  }
  return false;
}
