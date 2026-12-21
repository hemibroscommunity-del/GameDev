/* The booth foot is offset from the Bro's feet. Art, counter face and
 * interaction point stay fixed when the character turns. No NPC pixels here. */
import { sector } from '../game/fieldFacing.js';
import { stallSpots } from '../game/stallTown.js';
export const MARKET_VIEWS = Object.freeze({
  "Postmaster Pete": {"key":"post","face":"SE","dx":-40,"dy":-6,"width":132,"height":161,"frame":[2,2,259,316],"cell":0},
  "Gavel Greg": {"key":"auction","face":"S","dx":0,"dy":-12,"width":146,"height":151,"frame":[322,2,306,316],"cell":1},
  "Woodworker Bro": {"key":"woodworker","face":"SW","dx":40,"dy":-6,"width":132,"height":151,"frame":[642,2,277,316],"cell":2},
  "Blacksmith Bro": {"key":"forge","face":"W","dx":68,"dy":32,"width":87,"height":143,"frame":[962,2,192,316],"cell":3},
  "Sheriff Buck": {"key":"sheriff","face":"W","dx":69,"dy":32,"width":95,"height":144,"frame":[2,322,209,316],"cell":4},
  "Deed Dave": {"key":"landoffice","face":"NW","dx":52,"dy":142,"width":135,"height":147,"frame":[322,322,290,316],"cell":5},
  "Diego": {"key":"store","face":"N","dx":0,"dy":167,"width":152,"height":149,"frame":[642,322,316,310],"cell":6},
  "Farmer Bro": {"key":"feedseed","face":"NE","dx":-50,"dy":142,"width":134,"height":150,"frame":[962,322,282,316],"cell":7},
  "Chef Blaze": {"key":"cookhouse","face":"E","dx":-68,"dy":32,"width":92,"height":159,"frame":[2,642,183,316],"cell":8},
  "Glint": {"key":"gemcutter","face":"E","dx":-66,"dy":32,"width":87,"height":155,"frame":[322,642,177,316],"cell":9},
  "Guildmaster Gary": {"key":"guildhall","face":"SE","dx":-68,"dy":-10,"width":276,"height":306,"frame":[642,642,285,316],"cell":10},
  "Ace": {"key":"gambling","face":"SW","dx":68,"dy":-10,"width":276,"height":292,"frame":[962,642,299,316],"cell":11},
});

const DIRECTIONS = { E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest', N: 'north', NE: 'northeast' };

/* Use the Bro's own eight standing poses. A passing customer can turn
 * him, never the stall. Other folk keep their ordinary facing. */
export function counterFacing(display, npc, player) {
  if (npc._folkDay?.working) return 'south';
  const view = MARKET_VIEWS[npc.name];
  if (!view) return null;
  const dir = player ? marketFacing(view.face, display._shopDir, player.x - npc.x, player.y - npc.y) : view.face;
  display._shopDir = dir;
  return DIRECTIONS[dir];
}

/* A wider release radius and angular deadband prevent chatter near the player.
 * Feet are the origin. Someone on the back side gets the same service. */
export function marketFacing(home, last, dx, dy) {
  const rr = dx * dx + dy * dy;
  if (!(rr < (last && last !== home ? 148 * 148 : 128 * 128))) return home;
  if (rr < 14 * 14) return last || home;
  return sector(dx, dy, last, 0.62);
}

/* v2.3.7128: Leave a 16-unit gutter only where labels share a row.
 * The tightest row has 190 between people, but e.g. the Woodworker
 * has 285. Measure the fixed market layout once, independent of zoom. */
const labelRoom = new Map();
{
  const spots = stallSpots({ x: 0, y: 0 });
  for (const [name, spot] of spots) {
    let left = Infinity, right = Infinity;
    for (const other of spots.values()) {
      if (other === spot || other.y !== spot.y) continue;
      const dx = other.x - spot.x;
      if (dx < 0) left = Math.min(left, -dx / 2 - 8);
      else right = Math.min(right, dx / 2 - 8);
    }
    labelRoom.set(name, { left, right });
  }
}

/* Keep the screen-sized text from the renderer. Resetting the scale
 * to 1 here halved every name on a zoomed-out phone. Recheck the fit
 * when the renderer reapplies its zoom even if the name hasn't changed. */
export function fitCounterLabel(d, npc, { player: p, camera, _viewW }) {
  const pill = d._namePill;
  if (d._shopPillKey !== d._pillKey || d._shopPillZoom !== d._pillZoom || d._shopBelow == null) {
    d._shopBelow ??= pill.y;
    d._shopPillKey = d._pillKey;
    d._shopPillZoom = d._pillZoom;
    const room = labelRoom.get(npc.name);
    const half = d._pillName.width / 2 + 9;
    const scale = room ? Math.min(d._pillZoom, room.left / half, room.right / half) : d._pillZoom;
    pill.scale.set(scale);
    const h = d._shopHalf = half * scale;
    d._shopLeft = room ? Math.max(-h, h - room.left) : -h;
    d._shopRight = room ? Math.min(h, room.right - h) : h;
  }
  // Keep the name on screen while its owner is visible, without
  // crossing the midpoint to a neighbour or leaving the owner behind.
  if (camera && _viewW > 0) {
    const x = npc.x - camera.x;
    const shift = Math.max(0, d._shopHalf - x) - Math.max(0, x + d._shopHalf - _viewW);
    pill.x = Math.max(d._shopLeft, Math.min(d._shopRight, shift));
  }
  const dx = p ? Math.abs(p.x - npc.x) : Infinity;
  const dy = p ? p.y - npc.y : 0;
  // Walking between a keeper and the awning can split their draw layers.
  // In that case lift the name clear, as when standing under it.
  const stall = d._stall;
  const split = stall && stall.parent !== d.parent && stall.y - d.y > stall.height / 2;
  const above = !!split || (dx < 102 && dy > 3 && dy < (d._shopAbove ? 173 : 153));
  if (above !== d._shopAbove) {
    d._shopAbove = above;
    pill.y = above ? -178 : d._shopBelow;
  }
}
