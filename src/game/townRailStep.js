/* v2.3.7177: The player crosses the town rails with the ordinary Jump.
   A skate or dash can clear an entire footprint in one frame. Compare
   the whole step to the rail, even if both endpoints are on dry ground.
   As in BroTown's walk, each call moves one axis. */
import { jumpAirborne, overLow, jumpLatched, jumpLatch, landedOver } from './jump.js';
import { sweepBlockPoint } from '../data/worldProps.js';

function enters(from, to, low, high) {
  /* Already overlapping at a spawn or a landing? Moving back to the
     nearer side stays possible, even with a very long step. */
  const mid = (low + high) / 2;
  return to > from ? from < mid && to > low : to < from && from > mid && to < high;
}

function entersRail(b, x, y, nx, ny, h) {
  if (x !== nx) return y + h > b.y0 && y - h < b.y1 && enters(x, nx, b.x0 - h, b.x1 + h);
  return x + h > b.x0 && x - h < b.x1 && enters(y, ny, b.y0 - h, b.y1 + h);
}

function depth(b, x, y, h) {
  return Math.min(x + h - b.x0, b.x1 - (x - h), y + h - b.y0, b.y1 - (y - h));
}

/* Prop collisions from BroTown.jsx. Both points are at the boots. */
export function feetStepBlocked(S, boxes, x, y, nx, ny, h, railsOnly) {
  const now = S._jump || S._jumpOver ? Date.now() : 0;
  const air = S._jump && jumpAirborne(S, now) ? S._jump : null;
  /* v2.3.3017: the walk's velocity in pixels per millisecond, including
     the cap on the ground covered when a frame takes too long. */
  let vx = 0, vy = 0;
  if (air) {
    const scale = (S._dtScale || 1) / (S._frameMs > 0 ? S._frameMs : 16.667);
    vx = ((S.player && S.player.vx) || 0) * scale;
    vy = ((S.player && S.player.vy) || 0) * scale;
  }
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.townRail) {
      if (!entersRail(b, x, y, nx, ny, h)) continue;
    } else if (railsOnly || nx + h <= b.x0 || nx - h >= b.x1 || ny + h <= b.y0 || ny - h >= b.y1) continue;
    /* v2.3.3499: a jump latches each low thing it clears. If the
       player lands partway across, they can still walk out. The grace
       never allows a second crossing on the ground. */
    if (air && (jumpLatched(air, b) || (overLow(b, air, now, h, nx, ny, vx, vy) && jumpLatch(air, b)))) continue;
    const before = depth(b, x, y, h);
    if (before <= 0) return true;
    if (!air && S._jumpOver && landedOver(S, b, now)) continue;
    if (b.townRail || depth(b, nx, ny, h) > before) return true;
  }
  return false;
}

/* Rolls, lunges and monster shoves already have their own rules for
   other props. Slide along the rail as a normal diagonal walk does. */
export function moveAgainstRails(player, nx, ny, blocked) {
  if (player.x !== nx && !blocked(player.x, player.y, nx, player.y, 10, true)) player.x = nx;
  if (player.y !== ny && !blocked(player.x, player.y, player.x, ny, 10, true)) player.y = ny;
}

/* Moving to a fishing or mining seat is one straight trip. It may be
   diagonal, so use the world's segment test from boot to boot. */
export function seatAcrossRail(zone, player, seatX, seatY, dy) {
  return !!sweepBlockPoint(zone, player.x, player.y + dy, seatX, seatY + dy, b => !b.townRail);
}
