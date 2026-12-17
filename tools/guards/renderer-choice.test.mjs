/* ═══ v2.3.6426: A PHONE TEST'S BROWSER DRAWS WITH GITHUB'S RENDERER (card CK-renderer; TRAPS §355) ═══
 *
 * tools/qa/mp/renderer.mjs chooses the CHROMIUM_WEBGL_RENDERER the harness's
 * browser gets; harness.mjs's launch passes it as Playwright's `env`, which
 * REPLACES the process's environment.  The cases, each a way a tired
 * programmer would break it:
 *
 *   1. nothing set: the browser gets `swiftshader`, over the image's value;
 *   2. BT_QA_RENDERER=lavapipe-patched (a caller's own value) reaches the
 *      browser as that, not as the default;
 *   3. BT_QA_RENDERER=box changes nothing: the browser's environment is
 *      EXACTLY the process's (the image's swiftshader-llvm-fast included);
 *   4. the rest of the environment is passed whole (PATH, HOME, the proxy's
 *      variables, a variable with an odd name), and the process's own
 *      environment object is never written;
 *   5. a machine with no renderer variable (GitHub's runner) gets the same
 *      answer as one with the image's: the default (it ignores the variable,
 *      and a runner's `playable` green is the proof);
 *   6. an empty BT_QA_RENDERER is "unset", not a renderer named "";
 *   7. harness.mjs's launch really calls it and hands the result to the
 *      browser as `env` (a text read of that one function).
 *
 * BREAK PROOF (rule 8), each tried by hand, 2026-12-16 (and put back):
 *   1. chosenRenderer returning the default for a caller's value   -> FAIL 2
 *   2. chosenRenderer returning the default for `box`              -> FAIL 3
 *   3. rendererEnv returning only { CHROMIUM_WEBGL_RENDERER }      -> FAIL 4
 *   4. launch without `opts.env = rendererEnv(...)`                -> FAIL 7
 *
 * Run from the repository's root.  No worker code: its merge does not deploy.
 */
import { readFileSync } from 'node:fs';
import { RENDERER_DEFAULT, chosenRenderer, rendererEnv } from '../qa/mp/renderer.mjs';

let failed = 0;
const ok = (name, cond, detail) => {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + JSON.stringify(detail)}`);
};
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

const IMAGE = {
  PATH: '/usr/local/bin:/usr/bin', HOME: '/root',
  HTTPS_PROXY: 'http://proxy.local:3128', NODE_EXTRA_CA_CERTS: '/root/.ccr/ca-bundle.crt',
  CHROMIUM_WEBGL_RENDERER: 'swiftshader-llvm-fast', CHROMIUM_WEBGL_RENDERER_FIRST: 'none',
  'ODD.NAME-1': 'x y=z',
};
const RUNNER = { PATH: '/usr/bin', HOME: '/home/runner', CI: 'true' };

/* 1 */
{
  const e = rendererEnv({ ...IMAGE }, undefined);
  ok('1 unset: the browser draws with swiftshader, over the image\'s value',
    e.CHROMIUM_WEBGL_RENDERER === 'swiftshader' && RENDERER_DEFAULT === 'swiftshader', e.CHROMIUM_WEBGL_RENDERER);
}
/* 2 */
{
  const e = rendererEnv({ ...IMAGE, BT_QA_RENDERER: 'lavapipe-patched' });
  ok('2 a caller\'s own value (lavapipe-patched) reaches the browser as that',
    e.CHROMIUM_WEBGL_RENDERER === 'lavapipe-patched', e.CHROMIUM_WEBGL_RENDERER);
  const e2 = rendererEnv({ ...IMAGE }, 'swiftshader-llvm-fast');
  ok('2b and the image\'s own name, asked for by name, is honoured',
    e2.CHROMIUM_WEBGL_RENDERER === 'swiftshader-llvm-fast', e2.CHROMIUM_WEBGL_RENDERER);
}
/* 3 */
{
  const env = { ...IMAGE, BT_QA_RENDERER: 'box' };
  const e = rendererEnv(env);
  ok('3 box: the browser gets exactly the environment the process has', same(e, env), e);
  ok('3b box: the image\'s renderer is still the image\'s', e.CHROMIUM_WEBGL_RENDERER === 'swiftshader-llvm-fast', e.CHROMIUM_WEBGL_RENDERER);
  const bare = { PATH: '/usr/bin' };
  const eb = rendererEnv({ ...bare, BT_QA_RENDERER: 'box' });
  ok('3c box on a machine with no renderer variable adds none', !('CHROMIUM_WEBGL_RENDERER' in eb), eb);
}
/* 4 */
{
  const env = Object.freeze({ ...IMAGE });
  let e, threw = null;
  try { e = rendererEnv(env, undefined); } catch (x) { threw = String(x); }
  ok('4 the process\'s environment is never written (frozen copy survives)', !threw, threw);
  const rest = { ...e }; delete rest.CHROMIUM_WEBGL_RENDERER;
  const want = { ...IMAGE }; delete want.CHROMIUM_WEBGL_RENDERER;
  ok('4b the rest of the environment is passed whole (PATH, HOME, proxy, odd names)', same(rest, want), rest);
  ok('4c the answer is a copy, not the process\'s own object', e !== env);
}
/* 5 */
{
  const e = rendererEnv({ ...RUNNER }, undefined);
  ok('5 a runner with no renderer variable gets the default and its own environment whole',
    e.CHROMIUM_WEBGL_RENDERER === 'swiftshader' && e.CI === 'true' && e.HOME === '/home/runner', e);
}
/* 6 */
{
  ok('6 an empty BT_QA_RENDERER is unset', chosenRenderer('') === 'swiftshader' && chosenRenderer('  ') === 'swiftshader', chosenRenderer(''));
  ok('6b box is the only word that leaves the machine alone', chosenRenderer('box') === null && chosenRenderer('Box') === 'Box', [chosenRenderer('box'), chosenRenderer('Box')]);
}
/* 7 */
{
  const src = readFileSync('tools/qa/mp/harness.mjs', 'utf8');
  const i = src.indexOf('export async function launch(');
  const j = src.indexOf('\n}\n', i);
  const body = src.slice(i, j);
  ok('7 harness.launch hands rendererEnv(process.env) to the browser as env',
    i > 0 && /opts\.env\s*=\s*rendererEnv\(\s*process\.env\s*\)/.test(body) && /chromium\.launch\(opts\)/.test(body), body.slice(0, 80));
  ok('7b harness.mjs imports rendererEnv from ./renderer.mjs', /import\s*\{[^}]*\brendererEnv\b[^}]*\}\s*from\s*'\.\/renderer\.mjs'/.test(src));
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
