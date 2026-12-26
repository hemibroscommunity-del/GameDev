/* v2.3.7461. A loaded map can still contain a retired texture for just one
   direction. Pick a usable picture and its own fit together, before either
   the walking figure or the attack figure places it. No per-frame pixel reads. */
import { decodedImage, isPaletteSource } from '../paletteDraw.js';

export function traitPictureReady(t) {
  if (!t || t.destroyed) return false;
  const src = t.source;
  if (!src || src.destroyed || !(src.width > 1 && src.height > 1)) return false;
  return isPaletteSource(src) || !!decodedImage(src);
}

// Only for hair or a hat during a missing file. Keep the intended head
// position and size but pin the borrowed picture by its own anchor. Never
// put front-facing facial features on the back of a head.
const neighbours = {
  north: ['northeast', 'east', 'southwest', 'south'],
  northeast: ['north', 'east', 'south', 'southwest'],
  east: ['northeast', 'south', 'southwest', 'north'],
  southwest: ['south', 'east', 'northeast', 'north'],
  south: ['southwest', 'east', 'northeast', 'north'],
};
export function traitFacing(base, colors, dir) {
  if (!base || !base.startedDirs[dir]) return base;
  const meta = base.meta;
  if (meta && !meta.anchors?.[dir]) return base;
  if (meta && traitPictureReady(colors?.[dir])) return { tex: colors, meta, fallbackTex: base.tex };
  const native = base.tex[dir];
  if (native && !traitPictureReady(native)) {
    base.tex[dir] = null;
    base.replace?.(base, base.category, base.id, dir);
  }
  if (meta && base.tex[dir]) return base;
  // A painted variant has a same-facing original already on the loading
  // gate for older poses. Borrow its geometry too, until that facing arrives.
  const original = base.original;
  if (original?.meta?.anchors?.[dir] && traitPictureReady(original.tex[dir])) {
    return { tex: original.tex, meta: original.meta, borrowed: true };
  }
  if (meta && (base.category === 'hair' || base.category === 'headwear')) {
    for (const other of neighbours[dir]) {
      const anchor = meta.anchors[other];
      const picture = traitPictureReady(colors?.[other]) ? colors[other] : base.tex[other];
      if (anchor && traitPictureReady(picture)) {
        return { tex: { [dir]: picture }, meta: { ...meta, anchors: { [dir]: anchor } }, borrowed: true };
      }
    }
  }
  return base;
}
