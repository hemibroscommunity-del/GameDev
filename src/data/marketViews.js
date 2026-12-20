/* The booth foot is offset from the Bro's feet. Art, counter face and
 * interaction point stay fixed when the character turns. No NPC pixels here. */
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
const AROUND = Object.keys(DIRECTIONS);

/* Use the Bro's own eight standing poses. A passing customer can turn
 * him, never the stall. Other folk keep their ordinary facing. */
export function counterFacing(display, npc, player) {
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
  const a = Math.atan2(dy, dx) * 4 / Math.PI;
  if (last) {
    const gap = Math.abs(a - AROUND.indexOf(last));
    if (Math.min(gap, 8 - gap) < 0.62) return last;
  }
  return AROUND[(Math.round(a) + 8) % 8];
}

/* The nearest two centres can be 190 apart. Keep a gutter. If a Bro
 * walks up under a name, move the text clear of his head. */
export function fitCounterLabel(d, npc, p) {
  const pill = d._namePill;
  if (d._shopPillKey !== d._pillKey || d._shopBelow == null) {
    d._shopBelow ??= pill.y;
    d._shopPillKey = d._pillKey;
    const w = d._pillName.width + 18;
    pill.scale.set(Math.min(1, 174 / Math.max(1, w)));
  }
  const dx = p ? Math.abs(p.x - npc.x) : Infinity;
  const dy = p ? p.y - npc.y : 0;
  const above = dx < 102 && dy > 3 && dy < (d._shopAbove ? 173 : 153);
  if (above !== d._shopAbove) {
    d._shopAbove = above;
    pill.y = above ? -178 : d._shopBelow;
  }
}
