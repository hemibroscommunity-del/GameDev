/* v2.3.7197 (PERF). The Wheel's static spatial index, shared by page
   planning, visibility and walk footprints. Keep objects in placement
   order within each cell so a wider scan preserves draw order. */
const BUCKET = 512;          /* game px a side, the index's cells */

/* pkOf maps a kind and piece to the renderer's piece number (0 if absent).
   Count and fill in two passes, without an array per cell. */
export function buildObjectGrid(o, pkOf, h, reach) {
  const n = o.n, worldW = o.worldW, worldH = o.worldH;
  const cols = Math.ceil(worldW / BUCKET), rows = Math.ceil(worldH / BUCKET);
  const pk = new Uint16Array(n);
  /* (and the index's numbers in 16 bits while every object's number fits) */
  const Ix = n < 65536 ? Uint16Array : Uint32Array;
  const count = new Ix(cols * rows + 1);
  let maxH = 0, maxHalfW = 0, placed = 0;
  for (let i = 0; i < n; i++) {
    const ks = pkOf[o.kind[i]];
    if (!ks || !o.present[o.kind[i]]) continue;
    const p = ks[o.piece[i] % ks.length];
    if (!p) continue;
    pk[i] = p;
    if (h[p] > maxH) maxH = h[p];
    if (reach[p] > maxHalfW) maxHalfW = reach[p];
    placed++;
    count[cellOf(o.x[i], o.y[i], cols, rows) + 1]++;
  }
  for (let c = 1; c < count.length; c++) count[c] += count[c - 1];
  const fill = count.slice(0, cols * rows);
  const items = new Ix(placed);
  for (let i = 0; i < n; i++) if (pk[i]) items[fill[cellOf(o.x[i], o.y[i], cols, rows)]++] = i;
  return { cols, rows, start: count, items, pk, maxH, maxHalfW, placed };
}

function cellOf(x, y, cols, rows) {
  const c = Math.max(0, Math.min(cols - 1, Math.floor(x / BUCKET))), r = Math.max(0, Math.min(rows - 1, Math.floor(y / BUCKET)));
  return r * cols + c;
}
/* every object whose foot is in the rectangle (game px) */
export function each(ix, x0, y0, x1, y1, fn) {
  const c0 = Math.max(0, Math.floor(x0 / BUCKET)), c1 = Math.min(ix.cols - 1, Math.floor(x1 / BUCKET));
  const r0 = Math.max(0, Math.floor(y0 / BUCKET)), r1 = Math.min(ix.rows - 1, Math.floor(y1 / BUCKET));
  const ox = ix.o.x, oy = ix.o.y;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const k = r * ix.cols + c;
    for (let q = ix.start[k], e = ix.start[k + 1]; q < e; q++) {
      const i = ix.items[q], x = ox[i], y = oy[i];
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) fn(i);
    }
  }
}
