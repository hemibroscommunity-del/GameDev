/* ═══ v2.3.7090 (card ART, part 7, job 2): THE GUSTS' CLOCK, SHARED ═══
 * The world's life (worldLife.js) works its gust fronts out on its
 * own clock (`t` in its update: seconds of life, stepped by the frames); the
 * wind over the grass (wheelWind.js, `?grasswind=1`) reads the same
 * clock here so its gusts roll in step with the trees they sway.  No imports:
 * a leaf, so neither file pulls the other's world in. */
let _t = null;
/** the life's clock, seconds, or null before its first frame */
export function lifeClock() { return _t; }
/** worldLife's update, each frame */
export function setLifeClock(t) { _t = t; }
