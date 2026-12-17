/* ═══ mp-loadtimes (v2.3.5019): THE TEST PANEL'S LOADING TIMES ═══
 *
 * The box cannot say what a phone's loading screen waits on (mp-coldload,
 * 2026-11-13: 27 to 44 s here, ~5 s of it the page's own work), so the page
 * notes when each step of its load ended (game/loadTimes.js) and the Test
 * panel shows them, for a screenshot from the owner's phone.  On a phone-sized
 * page entering the Wheel this checks:
 *   1. every step was noted, in the order a load runs: the game started, the
 *      loading screen came up, the pictures were ready, the world began
 *      loading and was loaded, the loading screen was gone;
 *   2. the picture groups behind the loading screen each have their time,
 *      none longer than the loading screen itself;
 *   3. the Test panel shows the steps as text, and a step's number there is
 *      the page's own;
 *   4. (v2.3.6760, card LOAD part 1) what the screen waited for and why it
 *      lifted: the Test panel's text carries, in this order after "The loading
 *      screen was up", the "Why it lifted" line (ready, or its 20 s limit), the
 *      bro's six own steps (loads, masks, alt, upload, gear, done) and the
 *      armour's frames line; and window.__btLoadTimes() has the same (a bare
 *      character: every bro step noted in the preload's order, "none worn");
 *      v2.3.6765: since part 3b (v2.3.6763) the spare armour sets bake AFTER the
 *      loading screen (spareLater), and the readout lists them LAST, "The spare
 *      armour sets were baked, after the loading screen", after "The bro was
 *      ready", where they may still read -- (they run in play); the check now
 *      says the same (it wanted them before the upload, red on main since 6763);
 *   5. nothing went wrong on the page;
 *   6. (v2.3.6765, card LOAD-readout) what the pictures waited for: the panel's
 *      text carries, in this order after "Slowest pictures", the renderer
 *      made, the self-test's verdict, the colour pictures' wait and how it
 *      ended, the frames while the screen was up, the slowest groups' last
 *      file beside when each was ready, the queues when the pictures were
 *      ready and when the screen lifted, whether the uploads counted the
 *      screen as play, and the longest hold; and on this box each is measured
 *      (window.__btLoadTimes().waits: numbers in a load's order);
 *   7. (node, no browser) the marks never wait: loadTimes.js holds no timer, no
 *      frame loop and no await, and no line of the held renderer files that
 *      calls a mark awaits, times or chains it; the readout on the resume
 *      road (no loading screen, no frames, no lift) and on a browser with no
 *      long-task observer prints no `undefined` or `NaN` and throws nothing;
 *   8. the Copy button copies the panel's text whole, and it is within
 *      loadTimes.js LOAD_TEXT_MAX.
 */
import * as H from './harness.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };

const panelUp = (P) => P.page.evaluate(() => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));

/* the Test panel opens on a held zone title (mp-speedtest's way: held until
   the panel is up, since a slow frame here can let the release clear the
   title's 1.2 s timer, v2.3.3425) */
async function holdTitle(P, ms) {
  const at = await P.page.evaluate(() => {
    const el = document.querySelector('.bt-zone-header__title');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  if (!at) return false;
  await P.page.mouse.move(at.x, at.y);
  await P.page.mouse.down();
  const t0 = Date.now();
  await P.page.waitForTimeout(1400);
  while (Date.now() - t0 < ms && !(await panelUp(P))) await P.page.waitForTimeout(250);
  await P.page.mouse.up();
  return true;
}

async function openPanel(P) {
  for (let i = 0; i < 3; i++) {
    if (await panelUp(P)) return true;
    await holdTitle(P, 8000);
    for (const t0 = Date.now(); Date.now() - t0 < 8000;) {
      if (await panelUp(P)) return true;
      await P.page.waitForTimeout(250);
    }
  }
  return panelUp(P);
}

/* ── 7: the node side (v2.3.6765) ── */
const MARK_FILES = ['src/rendering/paletteTex.js', 'src/rendering/selfTest.js', 'src/rendering/p256.js', 'src/rendering/uploadQueue.js',
  'src/rendering/loadWatch.js', 'src/game/framePacer.js', 'src/rendering/pixiRenderer.js', 'src/ui/IntroVideo.jsx'];
const MARK_CALL = /\b(markLoad|markLift|notePalette|noteSelfTest|noteFileIn|noteTwinRead|noteFrame|onDrawn)\s*\(/;
export async function nodeChecks() {
  const notes = [];
  let ok = true;
  const fail = (why) => { ok = false; notes.push('FAIL ' + why); };
  /* the marks never wait: no timer, frame loop or await in loadTimes.js; no mark call awaited, timed or chained */
  const ltSrc = readFileSync(join(H.REPO, 'src/game/loadTimes.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const waits = ltSrc.match(/\b(setTimeout|setInterval|requestAnimationFrame|requestIdleCallback|await|async)\b/g);
  if (waits) fail('loadTimes.js waits: ' + waits.join(', ')); else notes.push('loadTimes.js: no timer, loop or await');
  let calls = 0;
  for (const f of MARK_FILES) {
    const src = readFileSync(join(H.REPO, f), 'utf8');
    for (const line of src.split('\n')) {
      const code = line.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '');
      if (!MARK_CALL.test(code) || /^\s*import\b/.test(code) || /\bfunction\s+(markLoad|noteFrame)\b/.test(code)) continue;
      calls++;
      if (/\bawait\s+(markLoad|markLift|notePalette|noteSelfTest|noteFileIn|noteTwinRead|noteFrame|onDrawn)\b|(markLoad|markLift|notePalette|noteSelfTest|noteFileIn|noteTwinRead|noteFrame|onDrawn)\s*\([^;]*\)\s*\.then\b|(setTimeout|setInterval|requestAnimationFrame|requestIdleCallback)\s*\([^;]*(markLoad|markLift|notePalette|noteSelfTest|noteFileIn|noteTwinRead|noteFrame|onDrawn)/.test(code)) fail(f + ': ' + code.trim().slice(0, 120));
    }
  }
  notes.push(calls + ' mark calls in the held files, none awaited, timed or chained');
  /* the readout's words, read alone from DevPanel.jsx (sparelater.test's way) */
  const panel = readFileSync(join(H.REPO, 'src/ui/panels/DevPanel.jsx'), 'utf8');
  const m1 = panel.match(/const BRO_STEP_WORDS = [\s\S]*?\nexport function loadTimesLines\(L\) \{[\s\S]*?\n {2}return out;\n\}/);
  const m2 = panel.match(/\nexport function loadWaitLines\(L\) \{[\s\S]*?\n {2}return out;\n\}/);
  if (!m1 || !m2) { fail('DevPanel.jsx: loadTimesLines or loadWaitLines not found as one block'); return { ok, notes, max: 4000 }; }
  const lines1 = new Function(m1[0].replace('export function', 'function') + '\nreturn loadTimesLines;')();
  const lines2 = new Function(m2[0].replace('export function', 'function') + '\nreturn loadWaitLines;')();
  const url = pathToFileURL(join(H.REPO, 'src/game/loadTimes.js')).href;
  let max = 4000;
  /* the resume road: no loading screen, no frames, no lift (a fresh copy of the module) */
  try {
    const LT = await import(url + '?resume=' + Date.now());
    max = LT.LOAD_TEXT_MAX;
    for (const k of ['app', 'arrival', 'arrived', 'world']) LT.markLoad(k);
    LT.noteFrame(123);
    const L = LT.loadTimes();
    const txt = LT.loadTimesText(L, lines1(L), lines2(L));
    if (/undefined|NaN/.test(txt)) fail('the resume road prints undefined or NaN: ' + txt.split('\n').filter((l) => /undefined|NaN/.test(l)).join(' | '));
    else notes.push('the resume road: ' + txt.split('\n').length + ' lines, no undefined or NaN');
  } catch (e) { fail('the resume road threw: ' + e.message); }
  /* a browser with no long-task observer (iPhone Safari): a window, frames, no 'longtask' */
  const hadWin = 'window' in globalThis, hadPO = globalThis.PerformanceObserver;
  try {
    globalThis.window = globalThis;
    globalThis.PerformanceObserver = class { static get supportedEntryTypes() { return ['resource', 'mark']; } observe() {} disconnect() {} };
    const LT = await import(url + '?nolongtask=' + Date.now());
    let t = 1000;
    LT.markLoad('app'); LT.markLoad('loading');
    for (let i = 0; i < 30; i++) LT.noteFrame(t += (i === 10 ? 450 : 17));
    LT.noteFileIn('/sprites/traits/cape/x/south.p256.png', 1200);
    LT.timeLoadGroups({ capes: Promise.resolve() });
    await new Promise((r) => setImmediate(r));
    LT.markLoad('pictures'); LT.markLift(true, 20000); LT.markLoad('world');
    const L = LT.loadTimes();
    const txt = LT.loadTimesText(L, lines1(L), lines2(L));
    const hold = txt.split('\n').find((l) => /^Longest hold/.test(l)) || '';
    if (/undefined|NaN/.test(txt)) fail('no long-task observer prints undefined or NaN');
    else if (!/450 ms; 1 over 200 ms \(no long-task count in this browser: the gaps between frames\)/.test(hold)) fail('no long-task observer: ' + hold);
    else notes.push('no long-task observer: "' + hold + '"');
  } catch (e) { fail('no long-task observer threw: ' + e.message); }
  finally {
    if (!hadWin) delete globalThis.window;
    globalThis.PerformanceObserver = hadPO;
  }
  return { ok, notes, max };
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Loady', wsPort, webPort, world: 'wheel', viewport: PHONE, touch: true });
  const stopAlive = H.keepAlive(P);
  try {
    await H.enterWorld(P);
    const inWheel = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l,
      { timeout: 120000, label: 'in the Wheel' }).catch(() => null);
    rec.ok('in the Wheel (guard)', !!inWheel);
    /* the world step is noted when the loading screen goes (markWorldIn) */
    const lt = await H.waitFor(P, () => (window.__btLoadTimes ? window.__btLoadTimes() : null),
      (v) => !!v && v.steps.every((s) => s.at != null), { timeout: 60000, label: 'every step noted' }).catch(() => null)
      || await P.page.evaluate(() => (window.__btLoadTimes ? window.__btLoadTimes() : null));
    console.log('    TIMES ' + JSON.stringify(lt));

    /* ── 1 ── */
    const at = Object.create(null);
    for (const s of (lt && lt.steps) || []) at[s.key] = s.at;
    const order = ['app', 'loading', 'pictures', 'arrival', 'arrived', 'world'];
    const all = order.every((k) => typeof at[k] === 'number');
    /* the world's own loading may begin before the pictures are ready (the
       zone gate runs beside the preload), so the order is held where a step
       must wait for the one before it */
    const inOrder = all && at.app <= at.loading && at.loading <= at.pictures && at.arrival <= at.arrived
      && at.pictures <= at.world && at.arrived <= at.world;
    rec.ok(`1. every step of the load was noted, in a load's order (${order.map((k) => k + ' ' + at[k]).join(', ')} s)`, all && inOrder, at);

    /* ── 2 ── */
    const groups = (lt && lt.groups) || [];
    const screen = lt && lt.screen;
    const longest = groups.length ? groups[0].s : null;
    rec.ok(`2. the picture groups each have their time (${groups.length}; slowest ${groups[0] && groups[0].name} ${longest} s), none longer than the loading screen (${screen} s)`,
      groups.length >= 3 && groups.every((g) => typeof g.s === 'number' && g.s >= 0) && typeof screen === 'number' && longest <= screen + 0.1,
      { groups: groups.slice(0, 6), screen });

    /* ── 3 ── */
    const opened = await openPanel(P);
    const shown = opened ? await P.page.evaluate(() => {
      const pre = document.querySelector('[data-dev-load-times]');
      if (!pre) return null;
      pre.scrollIntoView({ block: 'center' });
      return { text: pre.textContent, copy: !!document.querySelector('[data-dev-load-copy]') };
    }) : null;
    console.log('    PANEL ' + JSON.stringify(shown));
    const worldLine = shown && shown.text.split('\n').find((l) => /loading screen was gone/.test(l));
    rec.ok(`3. the Test panel shows the steps as text (${shown ? shown.text.split('\n').length : 0} lines), the last step's number the page's own (${worldLine && worldLine.trim()})`,
      opened && !!shown && shown.copy && /The game started/.test(shown.text) && /The pictures were ready/.test(shown.text)
        && !!worldLine && typeof at.world === 'number' && worldLine.includes(at.world.toFixed(1)) && /Slowest pictures/.test(shown.text),
      { opened, shown });

    /* ── 4 (v2.3.6760) ── */
    const txt = (shown && shown.text) || '';
    const lines = txt.split('\n');
    const at1 = (re) => lines.findIndex((l) => re.test(l));
    /* v2.3.6765: with the spare sets after the screen (spareLater, the default since 6763) their line is LAST,
       after "The bro was ready", and may read -- when the panel is read (they bake in play) */
    const later = !!(lt && lt.spareLater);
    const altRe = later ? /The spare armour sets were baked, after the loading screen$/ : /The spare armour sets were baked$/;
    const idx = (later
      ? [/The loading screen was up/, /^Why it lifted: (ready|its \d+ s limit)$/, /The bro's own steps/,
        /The bro's pictures and sheets were loaded/, /The armour's body frames were baked/,
        /sent to the graphics chip$/, /The gear sheets were sent/, /The bro was ready/, altRe, /^Armour frames ready when it lifted: /, /Slowest pictures/]
      : [/The loading screen was up/, /^Why it lifted: (ready|its \d+ s limit)$/, /The bro's own steps/,
        /The bro's pictures and sheets were loaded/, /The armour's body frames were baked/, altRe,
        /sent to the graphics chip$/, /The gear sheets were sent/, /The bro was ready/, /^Armour frames ready when it lifted: /, /Slowest pictures/]).map(at1);
    const sorted = idx.every((i, k) => i >= 0 && (k === 0 || i > idx[k - 1]));
    const broAt = Object.create(null);
    for (const b of (lt && lt.bro) || []) broAt[b.key] = b.at;
    const broOrder = later ? ['bro-loads', 'bro-masks', 'bro-upload', 'bro-gear', 'bro-done'] : ['bro-loads', 'bro-masks', 'bro-alt', 'bro-upload', 'bro-gear', 'bro-done'];
    const listed = ((lt && lt.bro) || []).map((b) => b.key);
    const broOk = broOrder.every((k) => typeof broAt[k] === 'number') && broOrder.every((k, i) => i === 0 || broAt[k] >= broAt[broOrder[i - 1]])
      && typeof at.pictures === 'number' && broAt['bro-loads'] >= 0
      && (!later || (listed[listed.length - 1] === 'bro-alt' && (broAt['bro-alt'] == null || broAt['bro-alt'] >= broAt['bro-done'])));
    const lift = lt && lt.lift;
    rec.ok(`4. the panel says what the screen waited for and why it lifted, in order (${lines.filter((l) => /Why it lifted|Armour frames/.test(l)).join(' | ')}); the bro's steps ${broOrder.map((k) => broAt[k]).join(', ')} s${later ? ', the spare sets after the screen ' + broAt['bro-alt'] : ''}; lift ${JSON.stringify(lift)}`,
      sorted && broOk && !!lift && typeof lift.limit === 'boolean' && !!lift.armour && lift.armour.want === 0,
      { idx, sorted, broAt, lift, later });

    /* ── 6 (v2.3.6765) ── */
    const W = (lt && lt.waits) || {};
    const idx6 = [/Slowest pictures/, /^What the pictures waited for \(s since the page began\):$/, /^ {2}The renderer was made: /,
      /^ {2}The colour programs' self-test: /, /^ {2}The colour pictures stopped waiting for it: /, /^Frames while the loading screen was up: /,
      /^The slowest pictures' last file in, and when each was ready:$/, /^ {2}The last file of all in: /, /^Still queued when the pictures were ready: /,
      /^Still queued when the screen lifted: /, /^The uploads counted the loading screen as play: /, /^Longest hold of the page while the pictures loaded: /].map(at1);
    const sorted6 = idx6.every((i, k) => i >= 0 && (k === 0 || i > idx6[k - 1]));
    const num = (v) => typeof v === 'number' && isFinite(v);
    const fr = W.frames || {};
    const groupLines = idx6[6] >= 0 ? lines.slice(idx6[6] + 1, idx6[7]) : [];
    const slowFiles = groups.slice(0, 6).filter((g) => (W.files || []).some((f) => f.name === g.name && num(f.ready)));
    const anyFiles = (W.files || []).filter((g) => num(g.filesIn) || num(g.readIn));
    const Q = W.queues || {};
    const qOk = (q) => !!q && !!q.upload && num(q.upload.pending) && typeof q.upload.inPlay === 'boolean' && !!q.pack && num(q.pack.waiting);
    const measured = num(W.renderer) && !!W.selfTest && num(W.selfTestAt) && W.palette != null && num(W.paletteAt)
      && W.renderer <= W.selfTestAt && num(at.loading)
      && num(fr.n) && fr.n > 0 && num(fr.perS) && num(fr.gapMs)
      && groupLines.length === Math.min(6, slowFiles.length) && slowFiles.length >= 3 && anyFiles.length >= 1 && anyFiles.every((g) => (!num(g.filesIn) || g.filesIn <= at.pictures + 0.1) && (!num(g.readIn) || g.readIn <= at.pictures + 0.1))
      && num(W.lastFile) && W.nFiles > 0 && qOk(Q.loading) && qOk(Q.pictures) && qOk(Q.lift)
      && !!W.holds && num(W.holds.maxMs) && (W.holds.from === 'longtask' || W.holds.from === 'frames');
    const wl = idx6[1] >= 0 ? lines.slice(idx6[1]) : [];
    rec.ok(`6. what the pictures waited for, in order after the slowest pictures, each measured here (renderer ${W.renderer} s, self-test ${W.selfTest} at ${W.selfTestAt} s, palette ${W.palette} at ${W.paletteAt} s, ${fr.n} frames ${fr.perS}/s gap ${fr.gapMs} ms, files in for ${anyFiles.map((g) => g.name + ' ' + g.filesIn + '/' + g.readIn).join(', ')}, holds ${JSON.stringify(W.holds)})`,
      sorted6 && measured, { idx6, sorted6, waits: W, lines: wl });
    console.log('    WAITS\n' + wl.map((l) => '      ' + l).join('\n'));

    /* ── 7 (node) ── */
    const seven = await nodeChecks();
    rec.ok(`7. the marks never wait, and the readout holds on the resume road and with no long-task observer (${seven.notes.join('; ')})`, seven.ok, seven);

    /* ── 8 ── */
    const copied = opened ? await P.page.evaluate(async () => {
      const b = document.querySelector('[data-dev-load-copy]');
      if (!b || !navigator.clipboard) return null;
      let got = null;
      const was = navigator.clipboard.writeText;
      try { navigator.clipboard.writeText = (t) => { got = String(t); return Promise.resolve(); }; } catch (e) { return null; }
      b.click();
      try { navigator.clipboard.writeText = was; } catch (e) { /* as it was */ }
      const pre = document.querySelector('[data-dev-load-times]');
      return { got, shown: pre ? pre.textContent : null };
    }) : null;
    const maxLen = seven.max;
    rec.ok(`8. the Copy button copies the panel's text whole (${copied && copied.got ? copied.got.length : 0} characters, ${copied && copied.got ? copied.got.split('\n').length : 0} lines; at most ${maxLen})`,
      !!copied && !!copied.got && copied.got === copied.shown && copied.got.length <= maxLen && !/undefined|NaN/.test(copied.got),
      { len: copied && copied.got && copied.got.length, same: !!copied && copied.got === copied.shown });

    /* ── 5 ── */
    const bad = P.logs.filter((l) => l.startsWith('pageerror'));
    rec.ok(`5. nothing went wrong on the page (${bad.length} page errors)`, bad.length === 0, bad.slice(0, 5));
  } finally {
    stopAlive();
    await P.ctx.close().catch(() => {});
  }
}
