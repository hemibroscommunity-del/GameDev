/* ═══ v2.3.7127: A MESH'S PROGRAM NEVER REUSES PIXI'S PER-MESH NAMES ═══
 *
 * Pixi gives every Mesh its own uniform group (uTransformMatrix a mat3,
 * uColor a vec4: the mesh's tint and alpha, uRound a float) and uploads it to
 * whatever program the mesh draws with.  A program of ours drawn on a Mesh
 * that declares one of those names with another type has that upload refused
 * by WebGL every draw: the shadow pre-pass's shade (lightfx/shadows.js
 * shadeProgram) shared the shadow filter's fragment stage, whose own colour
 * was `uniform vec3 uColor`, and the hand-only `smoke` job logged it as
 * "glUniform4f: Uniform size does not match uniform method" (1 605 refused
 * calls a run, on main since v2.3.3458; the colour drawn kept only because a
 * refused call changes nothing).  The shade's colour is uShadeColor now.
 *
 *   §1 every file of src/rendering that draws a Mesh with a program of its own
 *      declares none of Pixi's per-mesh names with another type;
 *   §2 the shade's fragment stage names its colour uShadeColor, and every
 *      group that feeds it (the filter's, the pre-pass's, the self-test's)
 *      and every write uses that name.
 *
 * It reads files only: nothing from server/src, nothing deployed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}

const ROOT = new URL('../../', import.meta.url).pathname;
const REND = join(ROOT, 'src/rendering');
const files = [];
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(m?js|jsx)$/.test(e.name)) files.push(p);
  }
})(REND);

/* Pixi's per-mesh group: its names and the only type each may be declared as */
const MESH_LOCALS = { uColor: 'vec4', uTransformMatrix: 'mat3', uRound: 'float' };

/* §1 */
{
  const bad = [];
  let meshFiles = 0;
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    if (!/new Mesh\(/.test(s) || !/GlProgram/.test(s)) continue;
    meshFiles++;
    for (const m of s.matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?(\w+)\s+(\w+)\s*(?:\[[^\]]*\])?\s*;/g)) {
      const want = MESH_LOCALS[m[2]];
      if (want && m[1] !== want) bad.push(f.slice(ROOT.length) + ': uniform ' + m[1] + ' ' + m[2] + ' (Pixi sends a ' + want + ')');
    }
  }
  check('§1 no program drawn on a Mesh declares Pixi\'s per-mesh uColor, uTransformMatrix or uRound with another type (' + meshFiles + ' files draw a Mesh with a program of their own)', meshFiles >= 2 && bad.length === 0, bad);
}

/* §2 */
{
  const s = readFileSync(join(REND, 'lightfx/shadows.js'), 'utf8');
  const frag = ((s.match(/const FRAG = `([\s\S]*?)`;/) || [])[1] || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');   /* its code, not its comments */
  check('§2a the shade\'s fragment stage declares its colour uShadeColor and uses it, and no uColor', /uniform vec3 uShadeColor;/.test(frag) && /finalColor = vec4\(uShadeColor \* a, a\);/.test(frag) && !/\buColor\b/.test(frag), frag.slice(0, 200));
  check('§2b every group feeding it names uShadeColor (the filter\'s, the pre-pass\'s, the self-test\'s), none uColor',
    (s.match(/uShadeColor: \{ value: new Float32Array\(/g) || []).length === 3 && !/\buColor:/.test(s));
  check('§2c every write of the colour names uShadeColor', (s.match(/u\.uShadeColor\[[012]\] =/g) || []).length === 6 && !/\.uColor\[/.test(s));
  check('§2d the pre-pass still draws that fragment stage on a Mesh (the reason for the rule)', /GlProgram\.from\([\s\S]{0,200}fragment: FRAG, name: 'bt-shadow-shade'/.test(s) && /new Mesh\(\{ geometry, shader \}\)/.test(s));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
