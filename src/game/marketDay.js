// v2.3.7465. The painted square is much tighter than the original town.
// Its stalls and doors NEVER travel. Each trip starts at the talk point,
// on clear paving, and returns there. Distances are relative to the
// counter, so these paths also fit the short and long world centres.
import { PAINTED_WORLD } from './paintedWorld.js';
import { sw } from './switches.js';

const atCounter = [[0, 0, 1000]];
const stationed = (job) => ({ job, stops: atCounter });
export const MARKET_DAYS = Object.freeze({
  'Mayor Bro': stationed(),
  'Old Man Reel': stationed('fish'),
  'Blacksmith Bro': stationed('forge'),
  'Woodworker Bro': stationed(),
  'Chef Blaze': stationed(),
  'Farmer Bro': stationed(),
  'Glint': stationed(),
  'Gavel Greg': stationed(),
  'Deed Dave': stationed(),
  'Beastmaster Bro': stationed(),
  // The centre aisle is the spawn and the Mayor's approach. Walk the
  // periphery, never through it or over Lil Bro's race line to the north.
  'Sheriff Buck': { stops: [[0, 0, 2650], [0, 68, 700], [88, 68, 1850], [44, 66, 470], [0, 66, 250]] },
  'Postmaster Pete': { stops: [[0, 0, 7100], [-84, 24, 1870], [-45, 30, 710]] },
  'Tourist Terry': { stops: [[0, 0, 4200], [-87, -66, 1940], [36, -66, 1580]] },
  'Bean': { stops: [[0, 0, 3450], [52, -71, 2020], [6, -92, 1180]] },
  'Benny': { stops: [[0, 0, 3100], [-78, 15, 1500], [-12, 49, 1400], [83, 9, 2070]] },
  'Guildmaster Gary': { stops: [[0, 0, 3800], [74, 42, 4150], [-61, 32, 3150]] },
  'Slim': { stops: [[0, 0, 6300], [98, 32, 2250], [42, 26, 700]] },
  'Sterling': { stops: [[0, 0, 7900], [-55, 8, 1940], [49, 6, 1460]] },
  'Ace': { stops: [[0, 0, 6000], [-56, 51, 2700], [-22, 55, 1500]] },
  // Both give quests. A small step within their 30px tether is enough.
  'Diego': { stops: [[0, 0, 5150], [19, -4, 2080], [-19, -5, 2100]] },
  'Lil Bro': { stops: [[0, 0, 4210], [-24, 13, 1930], [-7, 9, 1260]] },
});

const off = sw('folkwalk');
const noWork = sw('folkwork');
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)');
export function marketDayOn() {
  return PAINTED_WORLD && !off && !reduced?.matches
    && !(typeof window !== 'undefined' && window.__btAmbienceOff);
}

// On a computer without the shared live palette, only the people with
// their own walking art take trips. Anyone can work at their counter.
// A new quest for a roamer always pins them back to their home.
export function marketStops(npc, live, giver) {
  const key = npc.name;
  if (!Object.hasOwn(MARKET_DAYS, key)) return null;
  if (!live && !npc.walk) return atCounter;
  if (giver && key !== 'Diego' && key !== 'Lil Bro') return atCounter;
  return MARKET_DAYS[key].stops;
}
export function marketTask(name) {
  return noWork ? null : MARKET_DAYS[name]?.job || null;
}

// Find a dry east bank for the south fishing strip. Its line drops 52
// world pixels west of his boots. Sample both boots and the whole bobber
// path, avoiding the central stalls, buildings and player fishing seats.
export function reelBank(mid, water, blocked, nodes) {
  if (!mid || !water) return null;
  let best = null, nearest = Infinity;
  for (let r=360;r<=2400 && r<nearest;r+=48) {
    for (let i=-r;i<=r;i+=48) {
      for (let edge=0;edge<4;edge++) {
        const x=mid.x+(edge<2?i:edge===2?r:-r);
        const y=mid.y+(edge>=2?i:edge===0?r:-r);
        const dist=Math.hypot(x-mid.x,y-mid.y);
        if (dist>=nearest || !water(x-52,y) || water(x,y)) continue;
        for (let dx=-18;dx<=18;dx+=6) {
          const bx=x+dx;
          if (!bankFits(bx,y,water) || blocked(bx,y)) continue;
          if (nodes?.some(n=>n.nodeType==='fishSpot' && Math.hypot(n.x+52-bx,n.y-y)<90)) continue;
          best={x:bx,y}; nearest=dist;
          break;
        }
      }
    }
  }
  return best;
}
export function bankFits(x,y,water) {
  return water(x-52,y) && water(x-52,y+20) && water(x-64,y+10) && water(x-40,y+10)
    && water(x-10,y)===false && water(x+10,y)===false && water(x,y+14)===false;
}
