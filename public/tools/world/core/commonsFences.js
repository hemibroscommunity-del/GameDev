/* v2.3.7177: Town edges follow a jagged lawn and Old Road panels follow
   a fixed stride. Neither is the distance between the painted posts.
   Fit short runs once, before the worker builds footprints. Keep the
   rows and their order so each bay still breaks and mends on its own. */

/* Left and right post centres from the bottom anchor, game px (town-4).
   The third frame is the latched gate, with two rails either side. */
const POSTS = [[-64, 66.5], [-67, 64.5], [-76, 76.5]];

function across(o, run, mill, cell) {
  const first = run[0], last = run[run.length - 1];
  const centre = (o.x[first] + o.x[last]) / 2;
  const y = Math.min(...run.map(i => o.y[i]));
  const road = first >= o.town;
  const gate = run.length < 3 ? -1 : Math.floor(run.length / 2);
  let span = 0;
  for (const [k, i] of run.entries()) {
    const piece = gate < 0 ? 1 : k === gate ? 2 : 0;
    o.piece[i] = piece;
    span += POSTS[piece][1] - POSTS[piece][0];
  }
  let left = Math.round(2 * centre - span) / 2;
  if (road && centre > o.worldW / 2) {
    /* Work outwards from the town end. Leave the last post short of
       the rocks at the far end of the east road. */
    left = o.x[first] + POSTS[o.piece[first]][0] - 8;
  }
  if (road && mill && centre < mill.x0 * cell) {
    /* At the Mill the old end stood in the river and through the south
       bridge rail. Leave two clear cells plus the timber's overhang. */
    left = Math.min(left, mill.x0 * cell - 2 * cell - 16 - span);
  }
  let post = left;
  for (const i of run) {
    const [start, end] = POSTS[o.piece[i]];
    o.y[i] = y;
    o.x[i] = post - start;
    post = o.x[i] + end;
  }
  return { left, right: post, y };
}

/* The receding rails on town-5 are foreshortened. Their post centres
   are 15 across and 75 down. Flare the pair out away from town. */
const DOWN = 75;
function down(o, run) {
  const x = o.x[run[0]], mid = (o.y[run[0]] + o.y[run[run.length - 1]]) / 2;
  const slope = (x < o.worldW / 2) === (mid < o.worldH / 2) ? 15 : -15;
  for (const [k, i] of run.entries()) {
    const offset = k - (run.length - 1) / 2;
    o.piece[i] = 0;
    o.flip[i] = slope < 0 ? 1 : 0;
    o.x[i] = x + offset * slope;
    o.y[i] = mid + offset * DOWN;
  }
}

export function joinCommonsFences(o, decks, cell) {
  const mill = decks.find(d => d.kind === 'bridge' && d.road === 'west');
  const ends = [];
  for (const vertical of [false, true]) {
    const kind = o.kinds.indexOf(vertical ? 'fence-down' : 'fence');
    const along = vertical ? o.y : o.x, cross = vertical ? o.x : o.y;
    const rows = [];
    for (let i = 0; i < o.n; i++) if (o.kind[i] === kind) rows.push(i);
    rows.sort((a, b) => along[a] - along[b]);
    /* Preserve field entrances (one missing panel or more) and never
       join opposite verges. The uneven lawn can wander three cells. */
    while (rows.length) {
      const run = [rows.shift()];
      for (let k = 0; k < rows.length;) {
        const i = rows[k];
        if (along[i] - along[run[run.length - 1]] > (vertical ? 144 : 192)) break;
        if (Math.abs(cross[i] - cross[run[0]]) > (vertical ? 0 : 72)) { k++; continue; }
        run.push(i);
        rows.splice(k, 1);
      }
      if (run.length < 2) continue;
      if (vertical) down(o, run);
      else ends.push(across(o, run, mill, cell));
    }
  }
  return ends;
}

/* The original box extended behind the back post by most of an
   upright. Keep just the rails and a half-post at the top of a run. */
export function fitFenceFeet(o, foot) {
  const kind = o.kinds.indexOf('fence-down');
  for (let i = 0; i < o.n; i++) {
    if (o.kind[i] !== kind) continue;
    for (let b = foot.boxOf[i]; b < foot.boxOf[i + 1]; b++) {
      foot.boxes[4 * b + 1] = o.y[i] - DOWN - 9;
    }
  }
}
