// v2.3.7534: isolate the per-column diagnostic from the page owner.
/* QA (mp-pagebases): the worker's line against the page's own canvas reading, column by column.  A browser scales
   a picture its own way (Chromium: Skia's halved copies, then a coarse blend; Safari: its own), so a column that
   half covers the EDGE of a post or a wall can fall on either side of it -- the board above one way, the foot the
   other.  That is the only disagreement there should be: a column more than a row apart counts as `edge` when the
   worker's reading is the page's reading of the column beside it (or the other way round), and as `stray` when
   nothing beside it explains it. */
export async function comparePageBases(sheet, m, readPageBottoms, _bottoms, _basesStats, reportColumn) {
  await readPageBottoms(sheet, m.bytes);
  for (const name of Object.keys(sheet.textures)) {
    const a = _bottoms.get(sheet.textures[name]), b = m.bottoms[name];
    if (!a || !b || a.length !== b.length) { _basesStats.stray++; continue; }
    _basesStats.frames++;
    /* in rows of the read's own height (the canvas's: up to 256) */
    const fr = sheet.textures[name].frame, res = sheet.textureSource.resolution || 1;
    const fw = Math.round(fr.width * res), fh = Math.round(fr.height * res);
    const H = Math.max(1, Math.min(256, Math.round((fh / fw) * a.length)));
    const near = (u, v) => ((u < 0) && (v < 0)) || ((u >= 0) && (v >= 0) && Math.round(Math.abs(u - v) * H) <= 1);
    for (let x = 0; x < a.length; x++) {
      _basesStats.cols++;
      const empty = (a[x] < 0) !== (b[x] < 0);
      const d = empty ? 999 : Math.round(Math.abs(a[x] - b[x]) * H);
      if (d === 0) continue;
      _basesStats.differ++;
      if (d <= 1) continue;
      _basesStats.far++;
      if (empty) _basesStats.emptyDiffers++; else if (d > _basesStats.worst) _basesStats.worst = d;
      let edge = false;
      for (const o of [-1, 1, -2, 2]) {
        const y = x + o;
        const pa = (y < 0 || y >= a.length) ? -1 : a[y], pb = (y < 0 || y >= a.length) ? -1 : b[y];
        if (near(b[x], pa) || near(a[x], pb)) { edge = true; break; }
      }
      if (edge) _basesStats.edge++;
      else { _basesStats.stray++; reportColumn({ name, x, n: a.length, H, page: +a[x].toFixed(4), worker: +b[x].toFixed(4), fw, fh }); }
    }
  }
}
