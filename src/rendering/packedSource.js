/* v2.3.7437. A private, freshly packed canvas has only frame consumers.
   Texture.from also makes a whole-sheet Texture bound to source.resize.
   Its destroy listener closes over the original canvas even after the
   source swaps to an image. Keep just the source in the cache until the
   swap or release. This preserves accounting and the normal cleanup key.
   Shared input images and canvases still go through Texture.from. */
import { Cache, TextureSource } from 'pixi.js';
import { heapTrimOn } from './heapTrim.js';
import { gpuCopiesKept } from './gpuOnly.js';
import { keepAsImageOn } from './keepAsImage.js';

export function packedSource(canvas) {
  if (!canvas || !heapTrimOn() || gpuCopiesKept() || !keepAsImageOn()) {
    return null;
  }
  // A second request can find either our CanvasSource or a Pixi Texture.
  if (Cache.has(canvas)) return Cache.get(canvas).source;
  const src = TextureSource.from(canvas);
  Cache.set(canvas, src);
  return src;
}
