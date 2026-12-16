/* ═══ v2.3.6426: WHICH RENDERER A PHONE TEST'S BROWSER DRAWS WITH (card CK-renderer) ═══
 *
 * A Claude session's cloud image sets CHROMIUM_WEBGL_RENDERER=swiftshader-llvm-fast
 * and its /opt/pw-browsers/chromium is a wrapper that then draws WebGL with
 * /opt/swiftshader-llvm-fast/libvk_swiftshader.so.  On EVERY page load that
 * library spends about 140 s compiling the game's shader programs while the
 * page waits: 147 to 170 s a load (nine runs), a second page in a test costs
 * the same again, and enterWorld's wait for the Wheel runs out.  GitHub's
 * runners draw with the browser's own `swiftshader` (22.5 to 30.4 s a load on
 * the session's machine).  So a test's browser gets `swiftshader` unless the
 * caller says otherwise:
 *
 *   BT_QA_RENDERER unset (or empty)  CHROMIUM_WEBGL_RENDERER=swiftshader
 *   BT_QA_RENDERER=box               the machine's own value, untouched (the
 *                                    image's fast frames: a frame-rate reading)
 *   BT_QA_RENDERER=<anything else>   passed on as the renderer
 *                                    (lavapipe-patched, swiftshader-llvm-fast...)
 *
 * Playwright's `env` REPLACES the process's environment, so the answer is the
 * whole environment (PATH, HOME, the proxy's variables), never the one key.
 * No imports: node tests it (tools/guards/renderer-choice.test.mjs).
 */
export const RENDERER_DEFAULT = 'swiftshader';

/* The renderer the harness asks for, or null for "the machine's own". */
export function chosenRenderer(btQaRenderer) {
  const v = typeof btQaRenderer === 'string' ? btQaRenderer.trim() : '';
  if (v === '') return RENDERER_DEFAULT;
  if (v === 'box') return null;
  return v;
}

/* The whole environment for the browser: a copy of `processEnv`, with the
   renderer set when one is chosen.  `box` returns the environment as it is. */
export function rendererEnv(processEnv, btQaRenderer = processEnv && processEnv.BT_QA_RENDERER) {
  const env = {};
  for (const k of Object.keys(processEnv || {})) if (processEnv[k] !== undefined) env[k] = processEnv[k];
  const r = chosenRenderer(btQaRenderer);
  if (r !== null) env.CHROMIUM_WEBGL_RENDERER = r;
  return env;
}
