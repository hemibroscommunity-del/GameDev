/* ═══ mp-loadbar (v2.3.7220, card LDB PR 1): THE LOADING BAR TELLS THE TRUTH ═══
 *
 * The owner, 2026-12-08: "loading screen appears to freeze when first
 * booting up the game as it loads. Make it loading bar only coincide with
 * loading progress and include numbers if you can of how much is left to
 * download and percentage done".  On a phone entering the Wheel:
 *
 *   1. A FIRST VISIT (nothing kept): the bar is drawn by the page; its
 *      percentage only rises, reads 100 once and only as the screen lifts;
 *      the MB left falls to 0 with files really downloaded; ONE picture of the
 *      bar mid-way (deviceScaleFactor 2: loadbar-midway.png).
 *   2. v2.3.7500: five shared layers and exactly one real meter.
 *   3. A SECOND VISIT in the same browser (dodge 4): (almost) nothing left to
 *      download -- the files come from the phone's cache.  The test box's
 *      server keeps nothing, so this run's pages go through a door that keeps
 *      what the real host keeps (a file asked for with its version, `?v=`,
 *      and /assets/: a year, public/_headers and card KEEP).
 *   4. `?loadbar=0`: today's clip with its baked bar, no bar drawn by the
 *      page; ONE picture of it for the owner to compare (loadbar-today.png).
 *   5. A MISSING PAINTING (v2.3.7222): the image refused, the bar still
 *      drawn, and the screen held until the pictures were ready.
 *   6. No page errors.
 *
 * BT_LB_HOLDS=1 (card LDB item 4): the first visit is also profiled (Chrome's
 * sampling profiler, from the door to the screen's lift), and every hold of
 * the page's thread over its 12 ms line while the screen was up is listed
 * with what was running (the functions with the most time in it, and the
 * stack that led there): tools/qa/mp/out/loadbar-holds.json.  Run it on an
 * unminified build for names (docs/specs/held-sweep.md):
 *   QA_DIST=dist-prof BT_LB_HOLDS=1 node tools/qa/mp/run.mjs loadbar
 *
 *   node tools/qa/mp/run.mjs loadbar          (BT_QA_SHOTS=<dir> for the pictures)
 */
import * as H from './harness.mjs';
import http from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const SHOTS = process.env.BT_QA_SHOTS || join(process.cwd(), 'qa-shots', 'loadbar');

/* the real host's keep, in front of the test box's server: a versioned file
   and the build's scripts kept a year (public/_headers), anything else asked
   again (Cloudflare's default for the rest is 4 hours: card KEEP) */
function keepDoor(port, upstream, { refuseArt } = {}) {
  const srv = http.createServer((q, s) => {
    /* part 5: the painting refused at the door (a route in the browser would slow
       every one of the screen's ~1,800 requests on this box) */
    if (refuseArt && /^\/ui\/welcome\/splash\//.test(q.url)) {
      refuseArt();
      s.writeHead(404); s.end(); return;
    }
    const f = http.request({ host: '127.0.0.1', port: upstream, path: q.url, method: q.method, headers: q.headers }, (r) => {
      const h = { ...r.headers };
      if (r.statusCode === 200 || r.statusCode === 206) {
        if (/[?&]v=/.test(q.url) || q.url.startsWith('/assets/')) h['cache-control'] = 'public, max-age=31536000, immutable';
        else h['cache-control'] = 'no-cache';
      }
      s.writeHead(r.statusCode, h);
      r.pipe(s);
    });
    f.on('error', () => { try { s.writeHead(502); s.end(); } catch (e) { /* gone */ } });
    q.pipe(f);
  });
  return new Promise((res) => srv.listen(port, () => res(srv)));
}

/* the bar's box read off the clip as it plays: the share of the box that is
   the baked bar's brass (its segments and frame) */
const FRAME_READ = () => {
  const v = document.querySelector('.bt-intro video');
  const art = document.querySelector('.bt-intro .bt-splash[data-phase=WorldLoading]');
  if (art) {
    return {
      src: art.querySelector('.bt-login-logo').getAttribute('src'),
      layers: Number(art.dataset.layers), painted: art.dataset.painted === 'true',
      bars: document.querySelectorAll('.bt-intro [role="progressbar"]').length,
      oneScene: !v && art.querySelectorAll('canvas').length === 1,
    };
  }
  if (!v || v.readyState < 2 || !v.videoWidth) return null;
  const c = document.createElement('canvas');
  c.width = 400; c.height = 736;
  const g = c.getContext('2d', { willReadFrequently: true });
  try { g.drawImage(v, 0, 0, 400, 736); } catch (e) { return null; }
  const d = g.getImageData(213, 693, 178, 20).data;
  let brass = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if ((r > 150 && gg > 85 && r - b > 60) || (r > 190 && gg > 170 && b > 120)) brass++;
    n++;
  }
  return { brass: +(brass / n).toFixed(3), src: (v.currentSrc || '').replace(/^https?:\/\/[^/]+/, ''), t: +v.currentTime.toFixed(2) };
};

/* watch the loading screen while it is up: a frame read, and the picture
   mid-way once the bar is between 15 and 90 (this box draws a few frames a second: the bar may step past a narrow window) */
async function watchScreen(P, { shotFile = null, wantBar = true } = {}) {
  const out = { frames: [], shot: null, sawBar: false, sawFallback: false };
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const r = await P.page.evaluate(() => {
      const L = window.__btLoadBar;
      const last = L && L.log.length ? L.log[L.log.length - 1] : null;
      return {
        up: !!document.querySelector('.bt-intro'),
        bar: !!document.querySelector('.bt-ldb'),
        fallback: !!document.querySelector('.bt-intro .bt-splash[data-layers="0"]'),
        pct: last ? last.pct : null,
      };
    }).catch(() => null);
    if (r && r.bar) out.sawBar = true;
    if (r && r.fallback) out.sawFallback = true;
    if (r && r.up) {
      if (out.frames.length < 6) { const f = await P.page.evaluate(FRAME_READ).catch(() => null); if (f) out.frames.push(f); }
      if (shotFile && !out.shot && ((wantBar && r.pct != null && r.pct >= 15 && r.pct <= 90) || (!wantBar && out.frames.length >= 2))) {
        try { mkdirSync(SHOTS, { recursive: true }); await P.page.screenshot({ path: join(SHOTS, shotFile) }); out.shot = join(SHOTS, shotFile); out.shotPct = r.pct; } catch (e) { /* the picture only */ }
      }
    } else if (out.frames.length || out.sawBar || Date.now() - t0 > 20000) {
      if (r && !r.up && (out.sawBar || out.frames.length)) break;
    }
    await P.page.waitForTimeout(250);
  }
  return out;
}

/* ── the holds while the screen is up (BT_LB_HOLDS=1) ── */
const LINE_MS = 12;
async function profileStart(P) {
  const cdp = await P.page.context().newCDPSession(P.page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  await cdp.send('Profiler.start');
  const at = await P.page.evaluate(() => performance.now());
  return { cdp, at };
}
function holdsOf(profile, fromMs, toMs, pageAt) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const name = (n) => (n.callFrame.functionName || '(anonymous)') + (n.callFrame.url ? '@' + n.callFrame.url.replace(/^.*\//, '').replace(/\?.*$/, '') + ':' + (n.callFrame.lineNumber + 1) : '');
  const IDLE = new Set(['(idle)', '(program)']);
  let t = 0; const out = []; let run = null;
  const close = () => { if (run && run.ms >= LINE_MS && run.at >= fromMs && run.at <= toMs) out.push(run); run = null; };
  for (let i = 0; i < profile.samples.length; i++) {
    t += (profile.timeDeltas[i] || 0) / 1000;
    const n = nodes.get(profile.samples[i]);
    const busy = n && !IDLE.has(n.callFrame.functionName);
    const d = (profile.timeDeltas[i + 1] || 0) / 1000;
    if (!busy) { close(); continue; }
    if (!run) run = { at: Math.round(pageAt + t), ms: 0, self: new Map(), leaf: new Map() };
    run.ms += d;
    run.self.set(name(n), (run.self.get(name(n)) || 0) + d);
    run.leaf.set(n.id, (run.leaf.get(n.id) || 0) + d);
  }
  close();
  return out.map((r) => {
    const top = [...r.self].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(1)}ms`);
    const heavy = [...r.leaf].sort((a, b) => b[1] - a[1])[0];
    const stack = [];
    for (let id = heavy && heavy[0]; id != null && stack.length < 40; id = parent.get(id)) { const n = nodes.get(id); if (n && n.callFrame.functionName !== '(root)') stack.push(name(n)); }
    return { at: r.at, ms: +r.ms.toFixed(1), top, stack: stack.slice(0, 14) };
  }).sort((a, b) => b.ms - a.ms);
}

const barLog = (P) => P.page.evaluate(() => (window.__btLoadBar ? window.__btLoadBar.log.slice() : null)).catch(() => null);
const rising = (xs) => xs.every((x, i) => i === 0 || x >= xs[i - 1]);
const MB = (b) => +(b / 1e6).toFixed(2);

export async function run({ browser, wsPort, webPort, rec }) {
  const port = await H.freePort();
  const door = await keepDoor(port, webPort);
  const errs = [];
  try {
    /* ── 1-3. a first visit, then a second in the same browser ── */
    const A = await H.newPlayer(browser, { name: 'Loadbro', wsPort, webPort: port, world: 'wheel', viewport: PHONE, touch: true, dpr: 2,
      init: () => {
        localStorage.setItem('bt_title_scene', 'run');
        performance.setResourceTimingBufferSize(12000);
        /* v2.3.7500: keep numbers only. Retaining a detached canvas in the
           test itself would mask whether the scene is collectable. */
        window.releasedSplashPixels = [];
        new MutationObserver(records => {
          for (const r of records) for (const node of r.removedNodes) {
            if (node.nodeType !== 1) continue;
            for (const canvas of node.querySelectorAll('.bt-splash canvas')) {
              window.releasedSplashPixels.push(canvas.width * canvas.height);
            }
          }
        }).observe(document, { childList: true, subtree: true });
      },
    });
    const stopA = H.keepAlive(A);
    let first = null;
    const prof = process.env.BT_LB_HOLDS === '1' ? await profileStart(A).catch((e) => { console.log('    (no profile: ' + e.message + ')'); return null; }) : null;
    try {
      const [, w] = await Promise.all([H.enterWorld(A, 240000), watchScreen(A, { shotFile: 'loadbar-midway.png' })]);
      if (prof) {
        const { profile } = await prof.cdp.send('Profiler.stop');
        const span = await A.page.evaluate(() => {
          const L = window.__btLoadBar; const intro = window.__btIntro || [];
          const m = intro.find((e) => e.ev === 'mount'), f = intro.find((e) => e.ev === 'finish');
          /* the screen's span on the page's own clock */
          const off = Date.now() - performance.now();
          return { from: m ? m.at - off : (L && L.log.length ? L.log[0].t : 0), to: f ? f.at - off : performance.now() };
        });
        const holds = holdsOf(profile, span.from, span.to, prof.at);
        const sum = holds.reduce((a, h) => a + h.ms, 0);
        mkdirSync(join(process.cwd(), 'tools/qa/mp/out'), { recursive: true });
        writeFileSync(join(process.cwd(), 'tools/qa/mp/out/loadbar-holds.json'), JSON.stringify({ span, holds }, null, 1));
        console.log(`    HOLDS over ${LINE_MS} ms while the screen was up (${((span.to - span.from) / 1000).toFixed(1)} s): ${holds.length}, ${(sum / 1000).toFixed(1)} s in all; the longest:`);
        for (const h of holds.slice(0, 25)) console.log(`      ${h.ms} ms at ${((h.at - span.from) / 1000).toFixed(1)} s: ${h.top.join(', ')}\n         <- ${h.stack.slice(0, 8).join(' < ')}`);
      }
      const log = (await barLog(A)) || [];
      const pcts = log.map((e) => e.pct);
      const last = log[log.length - 1] || {};
      const before = log.slice(0, -1);
      const maxLeft = Math.max(0, ...log.map((e) => e.left));
      first = { got: last.got || 0, total: last.total || 0 };
      console.log('    FIRST ' + JSON.stringify({ n: log.length, pcts: pcts.filter((p, i) => i === 0 || p !== pcts[i - 1]).join(','), last, maxLeftMB: MB(maxLeft), shot: w.shot, shotPct: w.shotPct, frames: w.frames }));
      rec.ok(`1. the page drew the bar on the loading screen (${log.length} changes seen)`, w.sawBar && log.length > 5, { sawBar: w.sawBar, n: log.length });
      rec.ok(`1b. the percentage only rose (${pcts[0]} .. ${pcts[pcts.length - 1]})`, pcts.length > 0 && rising(pcts), pcts.join(','));
      rec.ok(`1c. 100% once, and only as the screen lifted (last change ${last.pct}% "${last.stage}", ${before.filter((e) => e.pct >= 100).length} before it)`,
        last.pct === 100 && last.stage === 'ready' && before.every((e) => e.pct <= 99), { last, high: before.filter((e) => e.pct > 99).slice(0, 3) });
      rec.ok(`1d. files really downloaded (${MB(first.got)} MB), the MB left fell to 0 (most left ${MB(maxLeft)} MB, at the lift ${MB(last.left || 0)})`,
        first.got > 1e6 && maxLeft > 0 && last.left === 0, { last, maxLeft });
      rec.ok(`1e. the steps came in after the downloads: the words went from loading to ready (${[...new Set(log.map((e) => e.stage))].join(' > ')})`,
        log.length > 0 && log[0].stage === 'download' && last.stage === 'ready', log.map((e) => e.stage).filter((s, i, a) => i === 0 || s !== a[i - 1]));
      rec.ok(`1f. the picture of the bar mid-way (${w.shotPct}%): ${w.shot}`, !!w.shot, w);
      const art = await A.page.evaluate(() => performance.getEntriesByType('resource')
        .map(e => new URL(e.name).pathname).filter(p => p.startsWith('/ui/welcome/')));
      rec.ok('2. five shared paintings, one canvas and a single live meter',
        w.frames.some(f => f.layers === 5 && f.painted) && w.frames.every(f => f.bars === 1 && f.oneScene)
          && new Set(art.filter(p => /splash\/layer[1-5]-[^/]+\.webp$/.test(p) && !p.includes('mask'))).size === 5
          && !art.some(p => p.includes('/run/') || p.includes('/journey.webp')),
        { frames: w.frames, art });
      await A.page.waitForSelector('.bt-intro', { state: 'detached', timeout: 60000 });
      const released = await A.page.evaluate(() => window.releasedSplashPixels);
      rec.ok('2b. every detached splash released its backing pixels before gameplay',
        released.length > 0 && released.every(n => n === 0) && await A.page.locator('.bt-splash canvas').count() === 0, released);

      /* the same browser, again: a second visit */
      await A.page.reload({ waitUntil: 'domcontentloaded' });
      await H.enterWorld(A, 240000);
      await H.waitFor(A, () => document.querySelectorAll('.bt-intro').length, (n) => n === 0, { timeout: 60000, label: 'the screen gone' }).catch(() => {});
      const log2 = (await barLog(A)) || [];
      const last2 = log2[log2.length - 1] || {};
      const maxLeft2 = Math.max(0, ...log2.map((e) => e.left));
      console.log('    SECOND ' + JSON.stringify({ n: log2.length, last: last2, maxLeftMB: MB(maxLeft2) }));
      rec.ok(`3. a second visit: (almost) nothing to download -- ${MB(last2.got || 0)} MB came over the line (the first visit ${MB(first.got)}), ${MB(last2.kept || 0)} MB from the phone's keep`,
        log2.length > 0 && last2.pct === 100 && (last2.got || 0) < first.got * 0.15 && (last2.kept || 0) > first.got * 0.5, { last2, first });
      rec.ok(`3b. ...and its percentage only rose too`, rising(log2.map((e) => e.pct)), log2.map((e) => e.pct).join(','));
    } finally {
      stopA();
      errs.push(...A.logs.filter((l) => l.startsWith('pageerror')));
      await A.ctx.close().catch(() => {});
    }

    /* ── 4. ?loadbar=0: today's screen ── */
    const T = await H.newPlayer(browser, { name: 'Todaybro', wsPort, webPort, world: 'wheel', viewport: PHONE, touch: true, dpr: 2, query: 'loadbar=0' });
    try {
      const [, w] = await Promise.all([H.enterWorld(T, 240000), watchScreen(T, { shotFile: 'loadbar-today.png', wantBar: false })]);
      const bf = w.frames.filter((f) => /loading-ashore-baked\.mp4/.test(f.src));
      console.log('    TODAY ' + JSON.stringify({ sawBar: w.sawBar, frames: w.frames, shot: w.shot }));
      rec.ok(`4. ?loadbar=0: the baked clip plays (${bf.length} frames read: ${bf.map((f) => f.brass).join(', ')} brass in the bar's box), no bar drawn by the page`,
        !w.sawBar && bf.length > 0 && bf.some((f) => f.brass > 0.2), w);
      rec.ok(`4b. the picture of today's screen: ${w.shot}`, !!w.shot);
    } finally {
      errs.push(...T.logs.filter((l) => l.startsWith('pageerror')));
      await T.ctx.close().catch(() => {});
    }

    /* ── 5. the loading painting fails to load ── */
    const port2 = await H.freePort();
    let refused = 0;
    const door2 = await keepDoor(port2, webPort, { refuseArt: () => { refused++; } });
    const B = await H.newPlayer(browser, { name: 'Brokenbro', wsPort, webPort: port2, world: 'wheel', viewport: PHONE, touch: true });
    try {
      const [, w] = await Promise.all([H.enterWorld(B, 240000), watchScreen(B)]);
      const seen = await B.page.evaluate(() => ({ intro: window.__btIntro || [], steps: window.__btPreloadSteps || {} }));
      const mount = seen.intro.find((e) => e.ev === 'mount');
      const fin = seen.intro.find((e) => e.ev === 'finish');
      /* v2.3.1868: the screen lifts when the pictures are loaded, or at its
         20 s limit (which stays), whichever comes first -- never sooner for
         a missing painting */
      const due = mount ? mount.at + Math.min(20000, seen.steps.loads ? seen.steps.loads - mount.at : 20000) : null;
      console.log('    BROKEN ' + JSON.stringify({ sawBar: w.sawBar, fallback: w.sawFallback, mount, fin, steps: seen.steps }));
      rec.ok(`5. all splash art unavailable: the bar still drawn (${w.sawBar}), the fallback shown (${w.sawFallback}), and the screen held (lifted ${fin && mount ? ((fin.at - mount.at) / 1000).toFixed(1) : '?'} s after it came up; the pictures ${seen.steps.loads && mount ? ((seen.steps.loads - mount.at) / 1000).toFixed(1) + ' s' : 'not by then'}, its limit 20 s)`,
        refused >= 5 && w.sawBar && w.sawFallback && !!fin && !!mount && fin.ready === true && fin.at >= due - 50, { refused, mount, fin, steps: seen.steps });
    } finally {
      door2.close();
      errs.push(...B.logs.filter((l) => l.startsWith('pageerror')));
      await B.ctx.close().catch(() => {});
    }
    rec.ok(`6. nothing went wrong on the pages (${errs.length} page errors)`, errs.length === 0, errs.slice(0, 5));
  } finally {
    door.close();
  }
}
