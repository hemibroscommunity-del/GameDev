/* ═══ v2.3.7220: THE LOADING BAR TELLS THE TRUTH (card LDB PR 1; src/game/loadBar.js) ═══
 *
 * The owner, 2026-12-08: "loading screen appears to freeze when first
 * booting up the game as it loads. Make it loading bar only coincide with
 * loading progress and include numbers if you can of how much is left to
 * download and percentage done".  Played on the rule itself (no worker
 * code: this suite imports only the page's own rules and the guards'
 * parser), one section a dodge of the card:
 *
 *   1. NO CLOCK: fed nothing for 30 s (the clock moved under it), the bar
 *      reads what it read; the rule reads no time and sets no timer.
 *   2. NEVER 100 EARLY: every download in and every step but the world, or
 *      but the server, reads 99 at most; 100 only at `lift`.
 *   3. NEVER BACKWARDS: a late file, a burst after the first was all in, a
 *      real size larger than the table's, a gate dropping what never
 *      reported -- the percentage never falls, and the MB left falls to 0.
 *   4. A KEPT FILE IS NOT LEFT TO DOWNLOAD: a file the phone keeps is done
 *      at once; a second visit (every file kept) shows nothing left, and
 *      the bar is the steps; a file asked for that never reports is let go
 *      at the gate (settle), never "left" forever.
 *   5. NO setInterval READS THE LOADERS: off the syntax tree, no timer in
 *      the loading screen's files calls into the bar or the count.
 *   6. THE WORDS: "12.4 of 18.0 MB · 5.6 MB left", KB under 1 MB, what it
 *      is doing once nothing is left; the address of a request as the bar
 *      counts it.
 *   7. THE PARTS ARE WIRED: the screen starts the count, reports the world
 *      and the server, lifts it with the screen; _preStep reports the bro's
 *      steps; `?loadbar=0` plays the baked clip; the sizes are the build's;
 *      the count's <img> door is put back, and it wraps no fetch.
 */
import { readFileSync } from 'node:fs';
import { makeLoadBar, STEPS, DOWNLOAD_SHARE, GUESS_BYTES, fmtBytes, fmtOf, mbLine, addressOf, WORDS } from '../../src/game/loadBar.js';
import { sizeTable, sizeTableJson } from '../../tools/assets/versions.mjs';
import { babel } from '../../tools/guards/lib/renderTables.mjs';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log(`FAIL ${name}${detail !== undefined ? ' -- ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
}
const ROOT = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

/* a bar with a table of sizes; `watch` records every percentage it shows */
function bar(sizes = {}) {
  const b = makeLoadBar({ sizeOf: (a) => sizes[a] || null });
  const seen = [];
  b.subscribe(() => seen.push(b.view().pct));
  return { b, seen };
}
const rising = (xs) => xs.every((x, i) => i === 0 || x >= xs[i - 1]);

/* ── 1. NO CLOCK ───────────────────────────────────────────────────────── */
{
  const realNow = Date.now, realPerf = performance.now.bind(performance);
  const { b } = bar({ '/a.png': 1e6, '/b.png': 1e6 });
  b.ask('/a.png'); b.ask('/b.png'); b.arrive('/a.png', 1e6, false);
  const before = JSON.stringify(b.view());
  /* the clock moves 30 s under it, and nothing arrives */
  let shift = 0;
  Date.now = () => realNow() + shift;
  performance.now = () => realPerf() + shift;
  shift = 30000;
  const after = JSON.stringify(b.view());
  Date.now = realNow; performance.now = realPerf;
  check('1.1 thirty seconds with nothing arriving: the bar reads the same', before === after, { before, after });
  check('1.2 half the bytes in, no step: 40% (the downloads\' four fifths, weighted by bytes, with room for a burst still to come)', b.view().pct > 0 && b.view().pct <= 40, b.view());
  const src = read('src/game/loadBar.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('1.3 the rule reads no clock and sets no timer', !/\b(Date\.now|performance\.now|setTimeout|setInterval|requestAnimationFrame)\b/.test(src));
  check('1.4 the rule has no imports (node tests it)', !/^\s*import\s/m.test(src));
}

/* ── 2. NEVER 100 EARLY ────────────────────────────────────────────────── */
{
  const all = () => { const { b, seen } = bar({ '/a.png': 5e5 }); b.ask('/a.png'); b.arrive('/a.png', 5e5, false); return { b, seen }; };
  for (const missing of ['world', 'server']) {
    const { b } = all();
    for (const k of STEPS) if (k !== missing) b.step(k);
    check(`2.1 everything but the ${missing}: under 100`, b.view().pct < 100 && b.view().pct >= 80, b.view());
    check(`2.2 ...and the words say what it waits for (${missing})`, b.view().stage === missing, b.view().stage);
  }
  const { b, seen } = all();
  for (const k of STEPS) b.step(k);
  check('2.3 every gate open, not yet lifted: 99 at most', b.view().pct === 99, b.view().pct);
  b.lift();
  check('2.4 100 only as the screen lifts', b.view().pct === 100 && seen[seen.length - 1] === 100 && seen.filter((p) => p === 100).length === 1, seen.slice(-3));
  const v0 = b.view();
  const draws = seen.length;
  b.sizes(() => 7);
  b.ask('/late.png'); b.arrive('/late.png', 7, false); b.step('server');
  check('2.5a late file sizes and arrivals cause no more draws', seen.length === draws);
  check('2.5b nothing counts after the lift', JSON.stringify(b.view()) === JSON.stringify(v0));
  check('2.6 the steps are the bro\'s chain, the world and the server: the last fifth', STEPS.join() === 'loads,masks,upload,gear,done,world,server' && DOWNLOAD_SHARE === 0.8);
}

/* ── 3. NEVER BACKWARDS ────────────────────────────────────────────────── */
{
  /* a quick first burst all in, then a much bigger late one */
  const sizes = { '/a.png': 1e5 };
  for (let i = 0; i < 50; i++) sizes['/late' + i + '.png'] = 4e5;
  const { b, seen } = bar(sizes);
  b.ask('/a.png'); b.arrive('/a.png', 1e5, false);
  const afterFirst = b.view().pct;
  for (let i = 0; i < 50; i++) b.ask('/late' + i + '.png');
  check('3.1 a late burst added: not one point back', b.view().pct === afterFirst, { afterFirst, now: b.view().pct });
  for (let i = 0; i < 50; i++) b.arrive('/late' + i + '.png', 4e5, false);
  check('3.2 ...and the late burst moves the bar as it arrives', b.view().pct > afterFirst, { afterFirst, now: b.view().pct });
  /* a file whose real size is larger than the table said */
  b.ask('/big.png'); b.arrive('/big.png', 9e6, false);
  /* a gate drops what never reported */
  b.ask('/never.png'); b.settle();
  b.step('loads'); b.step('world');
  for (const k of STEPS) b.step(k);
  b.lift();
  check('3.3 through every kind of change, the percentage never fell', rising(seen), seen.join(','));
  /* a mixed run, randomised but seeded: asks, arrivals, sizes off, steps */
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let run = 0; run < 40; run++) {
    const sz = {}; const { b: r, seen: rs } = bar(sz);
    const names = [];
    for (let i = 0; i < 300; i++) {
      const x = rnd();
      if (x < 0.4) { const a = '/f' + i + '.png'; if (rnd() < 0.7) sz[a] = Math.round(rnd() * 3e5); names.push(a); r.ask(a); }
      else if (x < 0.85 && names.length) { const a = names[Math.floor(rnd() * names.length)]; r.arrive(a, Math.round(rnd() * 4e5), rnd() < 0.3); }
      else if (x < 0.9) r.arrive('/un' + i + '.png', Math.round(rnd() * 1e5), false);
      else if (x < 0.95) r.step(STEPS[Math.floor(rnd() * STEPS.length)]);
      else if (x < 0.97) r.settle();
      else r.sizes((a) => sz[a] || Math.round(rnd() * 2e5));
    }
    if (!rising(rs) || rs.some((p) => p > 99)) { check(`3.4 random run ${run}: never backwards, never 100 unlifted`, false, rs.join(',')); break; }
  }
  check('3.4 forty random runs: never backwards, never 100 unlifted', true);
  /* the MB left falls to 0 as the files arrive */
  const { b: m } = bar({ '/x.png': 2e6, '/y.png': 3e6 });
  m.ask('/x.png'); m.ask('/y.png');
  const l0 = m.view().left; m.arrive('/x.png', 2e6, false); const l1 = m.view().left; m.arrive('/y.png', 3e6, false);
  check('3.5 the MB left falls to 0', l0 === 5e6 && l1 === 3e6 && m.view().left === 0, [l0, l1, m.view().left]);
}

/* ── 4. A KEPT FILE IS NOT LEFT TO DOWNLOAD ───────────────────────────── */
{
  const sizes = {}; for (let i = 0; i < 100; i++) sizes['/k' + i + '.png'] = 2e5;
  /* a first visit: everything comes over the network */
  const { b: first } = bar(sizes);
  for (let i = 0; i < 100; i++) first.ask('/k' + i + '.png');
  check('4.1 a first visit: 20.0 MB left before anything arrives', first.view().left === 2e7 && mbLine(first.view()) === '0.0 of 20.0 MB \u00b7 20.0 MB left', mbLine(first.view()));
  /* a second visit: the phone keeps every file */
  const { b: second } = bar(sizes);
  for (let i = 0; i < 100; i++) { second.ask('/k' + i + '.png'); second.arrive('/k' + i + '.png', 2e5, true); }
  const v = second.view();
  check('4.2 a second visit: nothing left to download, nothing counted as downloaded', v.left === 0 && v.got === 0 && v.kept === 2e7, v);
  check('4.3 ...its words say so, and the bar is past the downloads', mbLine(v) === 'Kept on this device' && v.pct >= 60 && v.stage === 'bro', { line: mbLine(v), v });
  /* a request the browser never reports (a picture from the page's own
     memory) is let go at the gate, never left forever */
  const { b: lost } = bar({ '/mem.png': 3e6, '/ok.png': 1e6 });
  lost.ask('/mem.png'); lost.ask('/ok.png'); lost.arrive('/ok.png', 1e6, false);
  check('4.4 before the gate, the unreported file is still left', lost.view().left === 3e6);
  lost.settle();
  check('4.5 at the gate it is let go: nothing left', lost.view().left === 0 && mbLine(lost.view()) === '1.0 MB downloaded', mbLine(lost.view()));
  lost.arrive('/mem.png', 3e6, false);
  check('4.6 ...and if it does arrive after all, it is counted as come, never left', lost.view().left === 0 && lost.view().got === 4e6, lost.view());
  /* the table arriving after the first asks re-sizes what is still waited for */
  const { b: late } = bar();
  late.ask('/t.png');
  check('4.7 no table yet: a file is guessed at the mean', late.view().left === GUESS_BYTES);
  late.sizes((a) => (a === '/t.png' ? 5e6 : null));
  check('4.8 the table comes: the file takes its size', late.view().left === 5e6, late.view());
}

/* ── 5. NO setInterval READS THE LOADERS ───────────────────────────────── */
{
  const { parse, traverse } = babel();
  const BAR = /^(bar|queue|draw|loadBar|loadBarStep|startLoadWatch|stopLoadWatch|ask|onEntries|view)$/;
  const files = ['src/ui/IntroVideo.jsx', 'src/rendering/loadWatch.js', 'src/game/loadBar.js'];
  let timers = 0, bad = [];
  for (const f of files) {
    const ast = parse(read(f), { sourceType: 'module', plugins: ['jsx'], errorRecovery: true });
    traverse(ast, {
      CallExpression(p) {
        const c = p.node.callee;
        const name = c.type === 'Identifier' ? c.name : (c.type === 'MemberExpression' && c.property.type === 'Identifier' ? c.property.name : '');
        if (name !== 'setInterval' && name !== 'setTimeout') return;
        timers++;
        let touches = false;
        p.traverse({ Identifier(q) { if (BAR.test(q.node.name)) touches = true; } });
        if (touches) bad.push(`${f}:${p.node.loc.start.line} ${name}`);
      },
    });
  }
  check('5.1 no timer in the loading screen\'s files calls the bar or the count', bad.length === 0, bad.join('; '));
  check('5.2 (the read found the screen\'s own timers: it reads what it says)', timers >= 3, timers);
  /* the plant: a timer that would fill the bar is caught by the same read */
  const plant = parse("const id = setInterval(() => { draw(); }, 250);", { sourceType: 'module' });
  let caught = false;
  traverse(plant, { CallExpression(p) { if (p.node.callee.name === 'setInterval') p.traverse({ Identifier(q) { if (BAR.test(q.node.name)) caught = true; } }); } });
  check('5.3 a planted setInterval drawing the bar is caught', caught);
}

/* ── 6. THE WORDS ──────────────────────────────────────────────────────── */
{
  check('6.1 KB under 1 MB, one decimal over it', fmtBytes(640e3) === '640 KB' && fmtBytes(5.6e6) === '5.6 MB' && fmtBytes(0) === '0 KB');
  check('6.2 "12.4 of 18.0 MB"', fmtOf(12.4e6, 18e6) === '12.4 of 18.0 MB' && fmtOf(300e3, 900e3) === '300 of 900 KB');
  check('6.3 the line under the bar', mbLine({ got: 12.4e6, total: 18e6, left: 5.6e6, kept: 0 }) === '12.4 of 18.0 MB \u00b7 5.6 MB left');
  check('6.4 what it is doing once nothing is left', WORDS.bro === 'Preparing your bro' && WORDS.world === 'Entering BroTown' && WORDS.download === 'Loading');
  check('6.5 a request\'s file: the version and the site taken off', addressOf('https://brotown.net/sprites/a%20b.png?v=0123456789', 'https://brotown.net') === '/sprites/a b.png');
  check('6.6 another site, data:, blob:, the page and the clip are not the screen\'s downloads',
    addressOf('https://cdn.x/a.png', 'https://brotown.net') === null && addressOf('data:image/png;base64,x') === null
    && addressOf('blob:https://brotown.net/1') === null && addressOf('/') === null && addressOf('/intro/loading-ashore.mp4') === null && addressOf('/index.html') === null);
  check('6.7 the words\' middle dot is written \\u00b7 (the script stays ASCII: TRAPS §258)', /' \\u00b7 '/.test(read('src/game/loadBar.js')) && !/' \u00b7 '/.test(read('src/game/loadBar.js')));
}

/* ── 7. THE PARTS ARE WIRED ────────────────────────────────────────────── */
{
  const iv = read('src/ui/IntroVideo.jsx');
  check('7.1 the screen starts the count when it comes up', /const bar = startLoadWatch\(\)/.test(iv));
  check('7.2 the world and the server report their steps', /worldRef\.current = true;\s*loadBarStep\('world'\)/.test(iv) && /serverRef\.current = true;\s*loadBarStep\('server'\)/.test(iv));
  check('7.3 100 is drawn where the screen lifts (maybeFinish, after markLift)', /markLift\([^)]*\);[^\n]*\n[\s\S]{0,200}stopLoadWatch\(\)/.test(iv));
  check('7.4 ?loadbar=0 plays the baked clip and poster', /BAR_ON \? '\/intro\/loading-ashore\.mp4' : '\/intro\/loading-ashore-baked\.mp4'/.test(iv) && /loading-ashore-baked-poster\.webp/.test(iv));
  const onErr = iv.slice(iv.lastIndexOf('onError={'), iv.lastIndexOf('onError={') + 260);   /* the handler itself, not the comment quoting the old one */
  check('7.5 v2.3.1868 stands: a broken clip opens no gate (onError sets the floor only)', /^onError=\{\(\) => \{\s*minDoneRef\.current = true;\s*setVideoFailed\(true\);/.test(onErr) && !/readyRef|serverRef|worldRef|finish\(\)/.test(onErr.slice(0, onErr.indexOf('}}') + 2)), onErr.slice(0, 160));
  check('7.6 the bar is drawn whether or not the clip plays (outside the videoFailed branch)', /\{BAR_ON && \(\s*<div className="bt-ldb-frame"/.test(iv));
  const pr = read('src/rendering/pixiRenderer.js');
  check('7.7 _preStep reports the bro\'s steps to the bar', /function _preStep\(k\) \{[\s\S]{0,600}loadBarStep\(k\)/.test(pr));
  const lw = read('src/rendering/loadWatch.js');
  check('7.8 the count puts the <img> door back as it stops, and wraps no fetch (the action door keeps fetch the page\'s own)', /Object\.defineProperty\(proto, 'src', d\)/.test(lw) && /_undo\.splice\(0\)/.test(lw) && !/window\.fetch\s*=/.test(lw));
  check('7.9 ?loadbar=0 starts nothing', /export const LOADBAR_ON = typeof location === 'undefined' \|\| !sw\('loadbar'\)/.test(lw) && /if \(!LOADBAR_ON \|\| _bar\) return null/.test(lw));
  const t = sizeTable();
  const j = sizeTableJson(t);
  check('7.10 the sizes table: every shipped file with its bytes on disk', t.size > 3000 && t.get('/intro/loading-ashore.mp4') === readFileSync(new URL('public/intro/loading-ashore.mp4', ROOT)).length, t.size);
  check('7.11 its JSON parses back to the same', Object.keys(JSON.parse(j)).length === t.size);
  check('7.12 the placeholder module is null outside a build', /export default null;/.test(read('src/game/loadSizes.js')));
  check('7.13 the build writes it (keepVersions keep-load-sizes)', /name: 'keep-load-sizes'/.test(read('tools/assets/keepVersions.mjs')));
}

console.log(`load-bar: ${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
