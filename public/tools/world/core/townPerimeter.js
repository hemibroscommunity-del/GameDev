/* v2.3.7177: the four corners of each street belong to ONE town fence.
   Reuse the posts, gates and the pasture in both placement files. The
   world centre moves, so these are offsets from Town Hall, in game px.
   The two little doglegs leave the orchard plots and Reel's bank clear.
   The actual safety and Mayor rules stay farther down the roads. */
const FOOT = 7;
const HINGES = [[-64, 66.5], [-67, 64.5], [-76, 76.5]];

function outline(o, runs) {
  const cx = o.worldW / 2, cy = o.worldH / 2;
  const arches = [];
  for (let i = 0; i < o.town; i++) if (o.kinds[o.kind[i]] === 'gate') arches.push(i);
  if (arches.length !== 2) return null;
  arches.sort((a, b) => o.y[a] - o.y[b]);
  const north = o.y[arches[0]] - cy, south = o.y[arches[1]] - cy;
  const pen = runs.find(r => r.left < cx && r.left > cx - 1920 && r.y > cy && r.right - r.left > 335);
  if (!pen || north >= 0 || south <= 0) return null;
  const low = pen.y - cy, west = -1984, east = 2112, heel = pen.right - cx;
  const corners = [
    [west, -780], [-1164, -780], [-1164, north], [840, north], [840, -1680],
    [1224, -1680], [1224, -636], [east, -636], [east, low], [1344, low],
    [1344, south], [-1080, south], [-1080, 1600], [heel, 1600], [heel, low], [west, low],
  ];
  return { cx, cy, north, south, west, east, arches, corners, pen };
}

/* Small piles that were deliberately scattered across the old open ends
   of the streets now belong at the side of the rail. Leave buildings,
   doors, plots, trees, harvests and both bridge approaches in place. */
function dressVerge(o, plan) {
  const { cx, cy, west, east, pen, north, south } = plan;
  for (let i = 0; i < o.n; i++) {
    const id = o.kinds[o.kind[i]], x = o.x[i] - cx, y = o.y[i] - cy;
    if (Math.abs(x) > 2300 || Math.abs(y) > 2100) continue;
    if (id === 'lamp' && Math.abs(x) > 1950) {
      o.x[i] = cx + (x > 0 ? east - 58 : west + 58);
      o.y[i] = cy + Math.sign(y) * 110;
    } else if (id === 'signpost' && Math.abs(x) > 1950) {
      o.x[i] = cx + (x > 0 ? east - 105 : west + 105);
      o.y[i] = cy - 197;
    } else if (id === 'signpost') {
      o.y[i] = cy + (y > 0 ? south : north) - 160;
    } else if (Math.abs(o.y[i] - pen.y) < 38 && Math.abs(x) > 1650 &&
      ['cart', 'barrel', 'crate', 'haybale'].includes(id) && x > west) {
      o.y[i] = pen.y - 49;
      if (x < 0) o.x[i] += 19;
    } else if (id === 'trough' && Math.abs(x - west) < 40) {
      o.x[i] = cx + west + 82;
    } else if (id === 'haybale' && Math.abs(x - west) < 25) {
      o.x[i] = cx + west + 61;
    } else if (id === 'crate' && Math.abs(x - east) < 36) {
      o.x[i] -= 26;
    } else if (id === 'stone' && Math.abs(x - east) < 30) {
      o.x[i] -= 54;
    } else if (id === 'stone' && Math.abs(y - north) < 24) {
      o.y[i] = cy + north - 54;
    } else if (id === 'stone' && Math.abs(x - west) < 30) {
      o.x[i] = cx + west - 60;
    } else if (id === 'stone' && y < -636 && y > -1680 && Math.abs(x - 1224) < 30) {
      o.x[i] = cx + 1154;
    } else if (id === 'stump' && y > 1092 && Math.abs(x - 1344) < 25) {
      o.x[i] = cx + 1390;
    }
  }
}

/* Connect the measured post centres on the original painted panels.
   Partition a complete run between two joints before sizing any panel.
   A low bar sits in each arch and two shorter bays flank the centre
   latch on each of the two roads seen edge-on. */
function panels(plan) {
  const { cx, cy, north, south, west, east, pen, corners } = plan;
  const rows = [];
  const across = (l, r, y, gate = false, penBay = false) => {
    const n = gate ? 1 : Math.round((r - l) / 131);
    if (!n) return;
    const span = (r - l) / n;
    for (let i = 0; i < n; i++) {
      const piece = gate || penBay ? 2 : i % 3 === 1 ? 1 : 0;
      const [a, b] = HINGES[piece], scale = span / (b - a);
      const x = cx + l + span * i;
      rows.push({ x: x - a * scale, y: cy + y, piece, scale, span, gate, vertical: false,
        box: [x, cy + y - 2 * FOOT, x + span, cy + y] });
    }
  };
  const down = (x, start, end, gate = false) => {
    const n = gate ? 2 : Math.max(1, Math.round((end - start) / 75));
    const span = (end - start) / n;
    for (let i = 0; i < n; i++) {
      const y = cy + start + (i + 1) * span;
      const mid = gate && !i ? (x < 0 ? 12 : -12) : 0;
      rows.push({ x: cx + x + mid, y, piece: gate ? 1 : 0, flip: gate ? (i === 0) === (x > 0) : x > 0,
        span, gate, vertical: true, box: [cx + x - FOOT, y - span - FOOT, cx + x + FOOT, y + FOOT] });
    }
  };
  for (const [i, [x, y]] of corners.entries()) {
    const [u, v] = corners[(i + 1) % corners.length];
    if (x === u) {
      const t = Math.min(y, v), b = Math.max(y, v);
      if (x !== east && x !== west) down(x, t, b);
      else { down(x, t, -90); down(x, -90, 90, true); down(x, 90, b); }
      continue;
    }
    const l = Math.min(x, u), r = Math.max(x, u);
    if (y === north || y === south) {
      across(l, -105, y);
      across(-105, 105, y, true);
      across(105, r, y);
    } else if (cy + y === pen.y && l === west) {
      const post = pen.left - cx;
      across(l, post, y);
      across(post, post + 130.5, y);
      across(post + 130.5, r - 130.5, y, false, true);
      across(r - 130.5, r, y);
    } else across(l, r, y);
  }
  return rows;
}

export function encloseTown(o, runs) {
  if (!o.town) return;
  const plan = outline(o, runs);
  if (!plan) return;
  const rows = panels(plan), old = [];
  const h = o.kinds.indexOf('fence'), v = o.kinds.indexOf('fence-down');
  if (h < 0 || v < 0) return;
  for (let i = 0; i < o.town; i++) if (o.kind[i] === h || o.kind[i] === v) old.push(i);
  if (rows.length < old.length) return;
  dressVerge(o, plan);
  /* Dock the two roadside fences at the east gate. These remain
     ordinary breakable panels beyond the town boundary. */
  for (const run of runs) {
    const gap = run.left - plan.cx - plan.east;
    if (gap <= 0 || gap > 130) continue;
    for (let i = o.town; i < o.n; i++) {
      if (o.kind[i] === h && o.y[i] === run.y && o.x[i] > run.left && o.x[i] < run.right) o.x[i] -= gap;
    }
  }
  /* Keep the entire placed file's numbering, including far-away props
     that other players are chopping or repairing. Only append the extra
     panels. A sparse lookup keeps the 63k unrelated objects unchanged. */
  const first = o.n, count = first + rows.length - old.length;
  for (const key of ['kind', 'piece', 'flip', 'x', 'y']) {
    const a = o[key], larger = new a.constructor(count);
    larger.set(a.subarray(0, first));
    o[key] = larger;
  }
  o.n = count;
  const rails = Object.create(null);
  for (const [j, row] of rows.entries()) {
    const i = j < old.length ? old[j] : first + j - old.length;
    o.kind[i] = row.vertical ? v : h;
    o.x[i] = row.x; o.y[i] = row.y;
    o.piece[i] = row.piece; o.flip[i] = row.flip ? 1 : 0;
    rails[i] = row;
  }
  for (const i of plan.arches) rails[i] = { arch: true, gate: true, span: 210, vertical: false };
  o.rails = rails;
  o.fencePath = plan.corners.map(([x, y]) => [plan.cx + x, plan.cy + y]);
}

export function fitTownRails(o, foot) {
  if (!o.rails) return;
  for (const [i, r] of Object.entries(o.rails)) {
    if (r.box && foot.boxOf[+i + 1] > foot.boxOf[i]) foot.boxes.set(r.box, 4 * foot.boxOf[i]);
  }
}
