/* ═══ v2.3.7220: THE LOADING BAR'S RULE (card LDB PR 1) ═══
 *
 * The owner, 2026-12-08: "loading screen appears to freeze when first
 * booting up the game as it loads. Make it loading bar only coincide with
 * loading progress and include numbers if you can of how much is left to
 * download and percentage done".
 *
 * Why it froze: the beach clip (public/intro/) carried its own bar BAKED
 * into its frames (v2.3.1220) and held its last frame, the bar full, while
 * the real gates were still open (v2.3.1347).  So the bar filled by the
 * clip's clock and then stood still.  This module is what the bar shows
 * now, made only from what has really happened:
 *
 *   - THE DOWNLOADS, four fifths of the bar, weighted by bytes: every file
 *     the loading screen asks for, its size known when it is asked
 *     (the build's sizes table, tools/assets/keepVersions.mjs), done when it
 *     arrives.  A file the phone already keeps (the year-long cache, card
 *     KEEP) is done at once and is never "left to download".
 *   - THE STEPS after them, the last fifth, a fixed slice each: the bro's
 *     own chain (pixiRenderer.js _preStep: loads, masks, upload, gear,
 *     done), the world, the server's answer.
 *
 *   - It NEVER goes backwards: a late file added to the list re-spreads what
 *     is left of the bar over what is left to download (the anchor below);
 *     it never takes back what was shown.
 *   - It never reads 100% before it is told the screen lifts (`lift`): 99 at
 *     most, whatever is done.
 *   - It holds NO clock: nothing here reads the time or sets a timer.  The
 *     bar moves when a file arrives or a step ends, and stands still when
 *     nothing does (TRAPS §343; server/test/load-bar.test.mjs §1 and §5).
 *
 * No imports: node tests it (server/test/load-bar.test.mjs).  The page's
 * side (which files are asked for and when they arrive) is
 * src/rendering/loadWatch.js; the drawing is src/ui/IntroVideo.jsx.
 */

/** The downloads' share of the bar; the steps share the rest. */
export const DOWNLOAD_SHARE = 0.8;
/** The steps after the downloads, each a fixed slice of the last fifth.
 *  The bro's chain is game/spareLater.js broChain's (the spare sets, `alt`,
 *  bake after the screen by default and are not the screen's to wait for). */
export const STEPS = Object.freeze(['loads', 'masks', 'upload', 'gear', 'done', 'world', 'server']);
/** A file's size when the sizes table has no row for it (`npm run dev`,
 *  node, a file outside the table): the loading screen's mean file
 *  (mp-coldload, 2026-11-13: 32 MB in 1,808 requests).  Its real size
 *  replaces it the moment it arrives. */
export const GUESS_BYTES = 17000;
/** Until every download gate is passed, a new burst of files may move the
 *  download share this much of what is left of it: room is always kept for
 *  a burst still to come, so a quick first burst cannot fill it and leave
 *  the rest of the loading standing still. */
export const ROOM = 0.85;

const isStep = (k) => STEPS.indexOf(k) >= 0;

/** A request's file as the bar counts it: '/sprites/x.png' from
 *  'https://brotown.net/sprites/x.png?v=1' (the query is the version, the
 *  same file); null for another site, data:, blob:, the page itself and the
 *  loading screen's own clip (/intro/: what plays, not what loads). */
export function addressOf(url, origin) {
  const s = String(url == null ? '' : url);
  if (!s || /^(?:data|blob|ws|wss|about|javascript):/i.test(s)) return null;
  const m = /^(https?:\/\/[^/?#]+)?(\/[^?#]*)/i.exec(s);
  if (!m) return null;
  if (m[1] && origin && m[1].toLowerCase() !== String(origin).toLowerCase()) return null;
  let a = m[2];
  try { a = decodeURIComponent(a); } catch (e) { /* a stray '%': as written */ }
  if (a === '/' || a.indexOf('/intro/') === 0 || /\.html?$/i.test(a)) return null;
  return a;
}

/** "640 KB", "12.4 MB" (decimal units, as the files' own sizes are told) */
export function fmtBytes(n) {
  const b = Math.max(0, Number(n) || 0);
  if (b < 1e6) return Math.round(b / 1e3) + ' KB';
  return (b / 1e6).toFixed(1) + ' MB';
}

/** "12.4 of 18.0 MB" (the total's unit for both, below 1 MB in KB) */
export function fmtOf(done, total) {
  const t = Math.max(0, Number(total) || 0), d = Math.min(t, Math.max(0, Number(done) || 0));
  if (t < 1e6) return Math.round(d / 1e3) + ' of ' + Math.round(t / 1e3) + ' KB';
  return (d / 1e6).toFixed(1) + ' of ' + (t / 1e6).toFixed(1) + ' MB';
}

/**
 * One loading screen's bar.  `sizeOf(address)` -> bytes or null (the sizes
 * table; settable later with `sizes`, as the table may arrive after the
 * first asks).
 *
 *   ask(address)                 the screen asked for a file
 *   arrive(address, bytes, kept) it arrived (`kept`: from the phone's cache)
 *   settle()                     a gate the downloads were for has opened:
 *                                a file still waited for is not the
 *                                screen's (a request that never reports)
 *   step(name)                   a step of STEPS ended
 *   lift()                       the screen lifts: 100%
 *   view()                       { pct, got, total, left, kept, words, stage }
 *   subscribe(fn)                fn() on every change; returns its undo
 */
export function makeLoadBar(opts) {
  let sizeOf = (opts && opts.sizeOf) || (() => null);
  const files = new Map();          /* address -> { bytes, st: 'wait'|'got'|'kept'|'gone' } */
  let asked = 0;                    /* bytes of every file counted (waiting, got and kept) */
  let wait = 0;                     /* bytes still to arrive */
  let got = 0;                      /* bytes that arrived over the network */
  let kept = 0;                     /* bytes the phone already kept */
  const done = new Set();
  let lifted = false;
  /* the anchor: the download share shown (d) is s0 + (t - s0) * (have - h0) / (a0 - h0),
     re-set whenever the bytes asked change, so it only ever rises */
  let d = 0, s0 = 0, h0 = 0, a0 = 0, t = ROOM;
  let shown = 0;
  const subs = new Set();

  const have = () => got + kept;
  const allIn = () => done.has('loads') && done.has('world');
  const reanchor = () => {
    s0 = d; h0 = have(); a0 = asked;
    t = s0 + (1 - s0) * ROOM;
  };
  const downloadShare = () => {
    if (asked <= 0) return allIn() ? 1 : 0;
    if (wait <= 0 && allIn()) return 1;
    if (a0 - h0 <= 0) return d;
    const f = Math.min(1, Math.max(0, (have() - h0) / (a0 - h0)));
    return Math.max(d, s0 + (t - s0) * f);
  };
  const changed = () => {
    d = downloadShare();
    let pct = DOWNLOAD_SHARE * 100 * d;
    for (const k of STEPS) if (done.has(k)) pct += (100 - DOWNLOAD_SHARE * 100) / STEPS.length;
    pct = lifted ? 100 : Math.min(99, Math.floor(pct));
    if (pct > shown) shown = pct;
    for (const fn of subs) { try { fn(); } catch (e) { /* a drawer's own trouble */ } }
  };
  const resize = (delta) => { if (delta) { d = downloadShare(); asked += delta; reanchor(); } };

  const api = {
    sizes(fn) {
      if (lifted) return;
      sizeOf = typeof fn === 'function' ? fn : () => null;
      /* a file still waited for takes its size from the table now */
      let delta = 0;
      for (const [a, f] of files) {
        if (f.st !== 'wait' || !f.guess) continue;
        const b = Number(sizeOf(a));
        if (b > 0) { delta += b - f.bytes; wait += b - f.bytes; f.bytes = b; f.guess = false; }
      }
      resize(delta);
      changed();
    },
    ask(address) {
      if (lifted || typeof address !== 'string' || files.has(address)) return;
      const b = Number(sizeOf(address));
      const bytes = b > 0 ? b : GUESS_BYTES;
      files.set(address, { bytes, st: 'wait', guess: !(b > 0) });
      wait += bytes;
      resize(bytes);
      changed();
    },
    arrive(address, bytes, isKept) {
      if (lifted || typeof address !== 'string') return;
      let f = files.get(address);
      const real = Number(bytes) > 0 ? Number(bytes) : 0;
      if (!f) {
        /* arrived with no ask seen (a picture a style sheet asked for, a
           request begun before the screen): counted on both sides at once */
        const b = real || Number(sizeOf(address)) || GUESS_BYTES;
        f = { bytes: b, st: 'wait', guess: false };
        files.set(address, f);
        wait += b;
        resize(b);
      }
      if (f.st === 'gone') {
        /* given up on at a gate (settle) and arrived after all (the world's
           files, which load beside the pictures): counted again, both sides */
        f.st = 'wait'; wait += f.bytes; resize(f.bytes);
      }
      if (f.st !== 'wait') return;
      if (real && real !== f.bytes) { const delta = real - f.bytes; wait += delta; f.bytes = real; resize(delta); }
      wait -= f.bytes;
      if (isKept) { kept += f.bytes; f.st = 'kept'; } else { got += f.bytes; f.st = 'got'; }
      changed();
    },
    settle() {
      if (lifted) return;
      let delta = 0;
      for (const f of files.values()) {
        if (f.st !== 'wait') continue;
        f.st = 'gone'; delta -= f.bytes; wait -= f.bytes;
      }
      resize(delta);
      changed();
    },
    step(name) {
      if (lifted || !isStep(name) || done.has(name)) return;
      done.add(name);
      changed();
    },
    lift() {
      if (lifted) return;
      lifted = true;
      // The final view stays readable after the intro. Only its counters
      // are needed in play, not the file records or asset-size lookup.
      files.clear();
      sizeOf = null;
      changed();
    },
    view() {
      let stage;
      if (lifted) stage = 'ready';
      else if (wait > 0) stage = 'download';
      else if (!done.has('done')) stage = 'bro';
      else if (!done.has('world')) stage = 'world';
      else if (!done.has('server')) stage = 'server';
      else stage = 'ready';
      return {
        pct: shown,
        got, kept, left: Math.max(0, wait),
        /* "of what": what comes over the network, arrived or still to */
        total: got + Math.max(0, wait),
        stage,
        words: WORDS[stage],
        steps: STEPS.filter((k) => done.has(k)),
      };
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
  return api;
}

/** What the screen says it is doing (its caption, upper-cased by its style). */
export const WORDS = Object.freeze({
  download: 'Loading',
  bro: 'Preparing your bro',
  world: 'Entering BroTown',
  server: 'Connecting to BroTown',
  ready: 'Ready',
});

/** The line under the bar: "12.4 of 18.0 MB · 5.6 MB left" while files
 *  come; once none is left, what came ("18.0 MB downloaded"), or that it was
 *  all on the phone already; '' before anything is counted. */
export function mbLine(v) {
  if (!v) return '';
  if (v.left > 0) return fmtOf(v.got, v.total) + ' \u00b7 ' + fmtBytes(v.left) + ' left';
  if (v.got > 0) return fmtBytes(v.got) + ' downloaded';
  if (v.kept > 0) return 'Kept on this device';
  return '';
}
