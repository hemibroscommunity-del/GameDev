// v2.3.7437: the loading screen still downloads, trims and decodes each
// sheet. Only allocate a frame's Pixi view when a draw or a lighting pass
// uses its index. Keep actual arrays for the sheet readers and QA tools.
export function gearFrameViews(source, cells, count, fw, fh, Texture, Rectangle, lazy) {
  const orig = cells ? new Rectangle(0, 0, fw, fh) : null;
  const out = new Array(count);
  const make = i => {
    if (!cells) return new Texture({ source, frame: new Rectangle(i * fw, 0, fw, fh) });
    const c = cells[i];
    const t = new Texture({
      source, orig, frame: new Rectangle(c.ax, c.ay, c.w, c.h),
      trim: new Rectangle(c.tx, c.ty, c.w, c.h),
    });
    t.__btIx = i;
    return t;
  };
  for (let i = 0; i < count; i++) {
    if (!lazy || i === 0) {
      // Eviction and source inspection only need the first entry.
      out[i] = make(i);
      continue;
    }
    Object.defineProperty(out, i, {
      configurable: true, enumerable: true,
      get() {
        const value = make(i);
        Object.defineProperty(out, i, { value, writable: true, enumerable: true, configurable: true });
        return value;
      },
    });
  }
  return out;
}
