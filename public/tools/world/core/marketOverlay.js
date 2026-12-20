/* The painted market changes the market alone. Keep the room's world size,
   regional coordinates, seed, block grid and outer placement file. */
export function marketPlan(base, search, painted) {
  /* A page cached before the rollout supplies only its preview address. */
  if (painted === undefined) painted = /(?:^|[?&])paintedworld(?:=1)?(?:&|$)/.test(search);
  if (base.town.stalls || !painted) return base;
  return { ...base, town: { ...base.town, lots: {}, stalls: true,
    hallLot: { id: 'stallsquare', name: 'Market square' } } };
}

const furniture = [
  ['lamp', -235, -815], ['lamp', 235, -815], ['lamp', -125, 773], ['lamp', 125, 773],
  ['bench', -765, 536], ['bench', 790, 544, 1],
  ['crate', -436, -260], ['barrel', 423, -246], ['crate', 450, 451, 2],
  ['haybale', -437, 446], ['well', -559, 592], ['noticeboard', -670, 620],
  ['orchard', -601, 802], ['flowers', -540, 793], ['flowers', 790, 750]
];
/* placeObjects writes the building/porch group, then the town furniture,
   then the wilds. Keep the gardens and outlying props. Remove the old
   collision sources before building the footprints and spatial index. */
export function dressMarket(o, centre, porchLength) {
  const cols = ['kind', 'piece', 'flip', 'x', 'y'];
  let next = 0;
  const remove = (i) => {
    const key = o.kinds[o.kind[i]];
    if (o.counts[key] && !--o.counts[key]) delete o.counts[key];
  };
  for (let i = 0; i < o.town; i++) {
    const x = o.x[i] - centre.x, y = o.y[i] - centre.y;
    const edges = Math.abs(x) < 1380 && y > -790 && y < 535;
    if (i < porchLength || edges || (Math.abs(x) < 855 && Math.abs(y) < 1250)) {
      remove(i);
    } else {
      for (const key of cols) o[key][next] = o[key][i];
      next++;
    }
  }
  for (const [name, dx, dy, piece = 0] of furniture) {
    const k = o.kinds.indexOf(name);
    if (k < 0 || next >= o.town) continue;
    o.kind[next] = k;
    o.piece[next] = piece;
    o.flip[next] = 0;
    o.x[next] = centre.x + dx;
    o.y[next] = centre.y + dy;
    o.counts[name] = (o.counts[name] || 0) + 1;
    next++;
  }
  const n = o.n - o.town + next;
  for (const k of cols) o[k] = o[k].copyWithin(next, o.town, o.n).subarray(0, n);
  o.n = n;
  o.town = next;
  o.buildings = 0;
}
