/* ═══ v2.3.5019: THE LOAD TIMER -- WHERE A PHONE'S LOADING TIME GOES ═══
 *
 * The loading time measured on the QA box (mp-coldload, 2026-11-13): 32 MB in
 * 1,808 requests, 27 to 44 s to playable, and only ~5 s of it the page's own
 * work -- the rest waiting (the downloads, the workers, the steps behind each
 * other), and how long each wait is depends on the machine and its line.  The
 * box cannot say what a phone waits on.  Offered a timer in the Test panel to
 * find out, the owner: "Continue Going recommended".
 *
 * So the page notes the moment each step of a load ends (performance.now(),
 * ms since the page began loading), once a page:
 *   app       the game's code is running (main.jsx)
 *   loading   the loading screen is up and the preload begun (BroTown.jsx,
 *             preloadPlayerAssets: after Continue, or at once on a resume)
 *   pictures  every picture group behind the loading screen settled
 *             (preloadAnimations.js: each group's own time is noted too)
 *   arrival / arrived   the world where you arrive began and finished
 *             loading (zoneTransitions.js: the Wheel's zone gate)
 *   world     the loading screen gone, the world on screen
 *             (onboardingPace.js markWorldIn)
 * and the Test panel shows them (DevPanel.jsx "Loading times"): each step's
 * length, the slowest picture groups, and a copy of it all as text.  Nothing
 * is sent anywhere, nothing is kept past the page.
 *
 * v2.3.6760: AND WHAT THE SCREEN WAITED FOR, AND WHY IT LIFTED.  The owner's
 * phone (2026-11-26) read the pictures ready 11.9 s into the loading screen
 * and the world 13.1 s into it, yet the screen was up 21.3 s: IntroVideo's 20 s
 * limit plus its 1 s fade.  It lifted because the limit fired, not because
 * loading finished; what it still waited for is the end of
 * preloadPlayerAssets() -- the bro's own chain after the loads (the worn
 * armour's masked body frames baked, the spare sets, the uploads).  So the
 * bro's own steps (`bro-loads` .. `bro-done`, noted from pixiRenderer's
 * _preStep), the armour's frames ready of wanted at the moment the screen
 * lifted, and WHY it lifted ("ready" or "its 20 s limit", IntroVideo.jsx
 * markLift) are in the readout too, in the same order every time.  Marks and
 * words only: nothing about when the screen lifts changes.
 *
 * v2.3.6764: AND THE DOOR'S HEAD START (card LOAD-doorwarm).  The world's
 * picture groups now start at the door (game/doorWarm.js): the readout says
 * how many seconds before the tap they began, and how many of the door's
 * groups were ready at the tap (noteDoorWarm: the door's own state, read
 * when the readout is), so the owner's next copy shows it.
 *
 * v2.3.6765: AND WHAT THE PICTURES WAITED FOR (card LOAD-readout).  The owner's
 * iPhone read the pictures step 11.9 s on 11-26 and 20.4 s on 12-16, and the
 * readout named only when each group ENDED.  On the session's test machine
 * (the browser's own software renderer, 2026-12-16) every group ends together
 * at the end of one shared last stretch, its files in long before ("capes'
 * files are in by 1.0 s and the group ends at 20 s"), and the box cannot say
 * what that stretch is on a phone.  So the page notes, as numbers stored and
 * nothing else (`_rd` below; DevPanel.jsx loadWaitLines has the words):
 *   1. the renderer made (paletteTex.js setPaletteRenderer), the colour
 *      programs' self-test verdict (selfTest.js), and when the colour
 *      pictures' wait for it ended, and how (p256.js whenPaletteDecided:
 *      "yes", or its 20 s limit);
 *   2. the frames drawn while the loading screen was up (framePacer.js
 *      noteDrawn's listener, set by loadWatch.js: the game loop's own frames,
 *      no loop of its own), their rate
 *      and the longest gap between two;
 *   3. for each picture group, when its LAST FILE was in (loadWatch.js, the
 *      browser's account of a file the page fetched) and, apart, when its last
 *      colour-number twin was read on the strip worker (p256.js: the page's
 *      account never sees a worker's fetch, so this is the read's END, its
 *      queue and decode included) beside when the group was READY, all since
 *      the page began;
 *   4. what was still queued when the pictures were ready and when the screen
 *      lifted (the counts uploadQueue.js, p256.js and the bake workers already
 *      offer the page), and whether
 *      the uploads counted the loading screen as play;
 *   5. the longest hold of the page during the pictures step, and how many
 *      over 200 ms: the browser's long-task count where it has one, else (iPhone
 *      Safari) the gaps between the frames of 2, and the readout says which.
 * Nothing here sets a timer, waits, or measures the page's layout; a browser
 * or a road without a mark reads "not measured".
 *
 * No imports, so node can test it.
 */

const _marks = [];                       /* [{ key, t }] in the order they came */
const _seen = Object.create(null);
const _waits = Object.create(null);      /* v2.3.6763: step -> who waits for it (whenMarked) */
const _groups = Object.create(null);     /* picture group -> ms after its wave began */
let _groupsFrom = null;

function now() {
  try { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); } catch (e) { return Date.now(); }
}

/* v2.3.6765: what the pictures waited for (the header's 1 to 5): numbers only,
   noted once a page and never cleared (a few dozen numbers) */
const _rd = {
  palette: null,        /* whenPaletteDecided's first answer: true, or false (its limit) */
  selfTest: null,       /* the colour programs' self-test verdict: 'pass', 'fail', 'unread', 'skipped' ... */
  fr: { n: 0, last: null, gap: 0, pn: 0, pgap: 0, pfr: 0 },   /* frames while the screen was up; p*: in the pictures step */
  lt: null,             /* the long tasks of the pictures step: { n, max } (null: no observer here) */
  ltObs: null,
  files: Object.create(null),   /* group -> the last of its files the page saw come in (ms since the page began) */
  reads: Object.create(null),   /* group -> the last of its colour-number twins read on the strip worker */
  lastFile: null, nFiles: 0,    /* every file in before the pictures were ready */
  readyAt: Object.create(null), /* group -> when it was ready (ms since the page began) */
  snaps: Object.create(null),   /* 'loading' | 'pictures' | 'lift' -> what was queued then */
  picT: null, loadT: null,
};

/* v2.3.6765: a picture group's files, by the start of their addresses (the
   query left off; a colour-number twin is its original's name with .p256 in
   it, so the same start finds it).  The six groups the owner's phone named
   slowest (2026-11-26 and 12-16), from their loaders: capeSprites.js,
   entityRenderer.js BRO_BADGE_URL, petSprites.js, effectsRenderer.js
   ARROW_BLAST, playerDeathSprites.js, fxStrips.js.  A group with no row
   reads "files not measured". */
export const GROUP_FILES = Object.freeze({
  capes: ['/sprites/traits/cape/'],
  broBadge: ['/icons/ui/verified-bro-small.'],
  petSheet: ['/sprites/pets/pet-sheet.'],
  arrowBlast: ['/sprites/effects/arrow-blast-'],
  playerDeath: ['/sprites/players/death-'],
  fxStrips: ['/sprites/fx/stun-stars-', '/sprites/fx/whirl-vortex-', '/sprites/fx/fire-trail-', '/sprites/fx/portal-beam.', '/icons/ui/blocks-'],
});

/* the queues as they were at a moment, from the read-only counts the page
   already offers (uploadQueue.js __btUploadQueue, p256.js __btP256's pack,
   the bake workers' __btBakeWorker and __btBodyWorker; a page without one
   reads "not measured").  Read three times a page, nothing more. */
function snapQueues(at) {
  if (_rd.snaps[at]) return;
  const o = {};
  const w = typeof window !== 'undefined' ? window : null;
  try { const u = w && typeof w.__btUploadQueue === 'function' ? w.__btUploadQueue() : null; if (u) o.upload = { queued: +u.queued || 0, uploaded: +u.uploaded || 0, pending: +u.pending || 0, maxWaitMs: +u.maxWaitMs || 0, inPlay: !!u.inPlay }; } catch (e) { /* not measured */ }
  try { const p = w && typeof w.__btP256 === 'function' ? w.__btP256() : null; if (p && p.pack) o.pack = { waiting: +p.pack.waiting || 0 }; } catch (e) { /* not measured */ }
  try {
    const m = w && typeof w.__btBakeWorker === 'function' ? w.__btBakeWorker() : null;
    const b = w && typeof w.__btBodyWorker === 'function' ? w.__btBodyWorker() : null;
    if (m || b) o.bake = { masked: m ? (+m.pending || 0) + (+m.queued || 0) : null, body: b ? (+b.pending || 0) + (+b.waiting || 0) : null };
  } catch (e) { /* not measured */ }
  _rd.snaps[at] = o;
}

/** Note that a step of this page's load ended (the first time only). */
export function markLoad(key) {
  if (!key || _seen[key]) return;
  _seen[key] = true;
  _marks.push({ key: String(key), t: Math.round(now()) });
  /* v2.3.6765: the moments the readout's queues are read at */
  if (key === 'loading') { _rd.loadT = _marks[_marks.length - 1].t; snapQueues('loading'); }
  else if (key === 'pictures') { _rd.picT = _marks[_marks.length - 1].t; snapQueues('pictures'); }
  else if (key === 'world' && _rd.ltObs) { try { _rd.ltObs.disconnect(); } catch (e) { /* gone */ } _rd.ltObs = null; }
  const w = _waits[key];
  if (w) { delete _waits[key]; for (const r of w) { try { r(); } catch (e) { /* a waiter's own */ } } }
}

/* v2.3.6763: a promise that settles when a step is noted (at once if it was):
   the spare armour sets wait for 'world', the loading screen gone
   (pixiRenderer.js preloadPlayerAssets, game/spareLater.js) */
export function whenMarked(key) {
  if (_seen[key]) return Promise.resolve();
  return new Promise((r) => { (_waits[key] || (_waits[key] = [])).push(r); });
}

/* v2.3.6763: the spare armour sets bake AFTER the loading screen (the owner's
   yes, 2026-11-27; `?sparelater=0` the old order).  Told once by
   pixiRenderer.js; the readout then lists 'bro-alt' after 'bro-done', the
   order the steps run in, and the panel's words say it was after the screen. */
let _spareLater = false;
export function noteSpareLater(on) { _spareLater = !!on; }

/** The picture groups behind the loading screen: each one's end, timed from
 *  when the groups began.  Returns the groups as given (the promises). */
export function timeLoadGroups(groups) {
  const from = now();
  if (_groupsFrom == null) _groupsFrom = Math.round(from);
  for (const name of Object.keys(groups || {})) {
    const done = () => { if (_groups[name] == null) { const t = now(); _groups[name] = Math.round(t - from); _rd.readyAt[name] = Math.round(t); } };   /* v2.3.6765: + when, since the page began */
    try { Promise.resolve(groups[name]).then(done, done); } catch (e) { /* a group's own trouble */ }
  }
  return groups;
}

/* v2.3.6764: the door's warm, read when the readout is (preloadAnimations.js
   gives its state; none on a road with no door) */
let _door = null;
export function noteDoorWarm(read) { _door = typeof read === 'function' ? read : null; }

let _lift = null;                        /* v2.3.6760: { limit, capS, armour, t } */

/** v2.3.6760: the loading screen began to lift (IntroVideo.jsx maybeFinish):
 *  `limit` is false when the bro's own preload settled by itself ("ready"), true
 *  when the screen's safety limit (`capMs`) lifted it first (a flag, never a
 *  word: the words are DevPanel.jsx's).  The armour's frames
 *  ready of wanted are read at this moment (QA's __btMaskedCoverage; none
 *  worn reads want 0, no reader reads null).  The first call only. */
export function markLift(limit, capMs) {
  if (_lift) return;
  let armour = null;
  try {
    const f = typeof window !== 'undefined' ? window.__btMaskedCoverage : null;
    const c = typeof f === 'function' ? f() : null;
    if (c && typeof c.want === 'number' && typeof c.have === 'number') armour = { want: c.want, have: c.have };
  } catch (e) { /* the readout then says --, the screen lifts all the same */ }
  _lift = { limit: !!limit, capS: capMs ? Math.round(capMs / 1000) : null, armour, t: Math.round(now()) };
  snapQueues('lift');   /* v2.3.6765 */
}

/* ═══ v2.3.6765: THE MARKS OF WHAT THE PICTURES WAITED FOR (the header's 1 to 5) ═══
   Each is a number stored, the first time only; none waits or sets a timer. */

/** The colour pictures' wait for the renderer's word ended (p256.js
 *  whenPaletteDecided): `yes` true when it was decided, false at its limit. */
export function notePalette(yes) {
  if (_rd.palette != null) return;
  _rd.palette = !!yes;
  markLoad('palette');
}

/** The colour programs' self-test said its verdict (selfTest.js). */
export function noteSelfTest(result) {
  if (_rd.selfTest != null) return;
  _rd.selfTest = String(result || '');
  markLoad('selftest');
}

/* the group whose file `p` is (GROUP_FILES), or null */
function groupOf(p) {
  for (const g in GROUP_FILES) {
    const starts = GROUP_FILES[g];
    for (let i = 0; i < starts.length; i++) if (p.startsWith(starts[i])) return g;
  }
  return null;
}

/** A file of the load came in (`path` its address, no query; `t` ms since the
 *  page began, now if not given): loadWatch.js from the browser's account.
 *  Only files in before the pictures were ready count. */
export function noteFileIn(path, t) {
  const at = typeof t === 'number' && t >= 0 ? Math.round(t) : Math.round(now());
  if (_rd.picT != null && at > _rd.picT) return;
  const p = String(path || '');
  if (!p) return;
  _rd.nFiles++;
  if (_rd.lastFile == null || at > _rd.lastFile) _rd.lastFile = at;
  const g = groupOf(p);
  if (g && (_rd.files[g] == null || at > _rd.files[g])) _rd.files[g] = at;
}

/** A colour-number twin's numbers came back from the strip worker (p256.js):
 *  its read ended now (the worker's fetch, queue and decode inside it). */
export function noteTwinRead(path) {
  const at = Math.round(now());
  if (_rd.picT != null && at > _rd.picT) return;
  const g = groupOf(String(path || ''));
  if (g && (_rd.reads[g] == null || at > _rd.reads[g])) _rd.reads[g] = at;
}

/** The game loop drew a frame (framePacer.js noteDrawn: its animation frame's
 *  timestamp).  Counted only while the loading screen is up. */
export function noteFrame(ts) {
  if (!_seen.loading || _lift || _seen.world) return;
  const t = typeof ts === 'number' && ts > 0 ? ts : now();
  const f = _rd.fr;
  f.n++;
  if (f.last != null && t > f.last) {
    const gap = t - f.last;
    if (gap > f.gap) f.gap = gap;
    if (_rd.picT == null) { f.pfr++; if (gap > f.pgap) f.pgap = gap; if (gap > HOLD_MS) f.pn++; }
  }
  f.last = t;
}

/* a hold of the page this long is counted (the card: "how many holds over 200 ms") */
const HOLD_MS = 200;

/* the browser's long tasks, where it has the observer (iPhone Safari has
   none: the frame gaps stand in, and the readout says which) */
try {
  const PO = typeof window !== 'undefined' && typeof PerformanceObserver === 'function' ? PerformanceObserver : null;
  const kinds = PO && PO.supportedEntryTypes;
  if (PO && kinds && typeof kinds.indexOf === 'function' && kinds.indexOf('longtask') >= 0) {
    _rd.lt = { n: 0, max: 0 };
    _rd.ltObs = new PO((list) => {
      if (_rd.loadT == null) return;
      for (const e of list.getEntriesByType('longtask')) {
        const st = e.startTime;
        if (st < _rd.loadT || (_rd.picT != null && st >= _rd.picT)) continue;
        if (e.duration > _rd.lt.max) _rd.lt.max = Math.round(e.duration);
        if (e.duration > HOLD_MS) _rd.lt.n++;
      }
    });
    _rd.ltObs.observe({ type: 'longtask', buffered: true });
  }
} catch (e) { _rd.lt = null; _rd.ltObs = null; }

/* what the pictures waited for, for loadTimes(): plain numbers, seconds */
function waitsNow(at, s) {
  const f = _rd.fr;
  const end = _lift ? _lift.t : at.world;
  const upFor = at.loading != null && end != null ? end - at.loading : null;
  const files = Object.keys(_rd.readyAt).map((name) => ({ name, ready: s(_rd.readyAt[name]), filesIn: s(_rd.files[name]), readIn: s(_rd.reads[name]), measured: !!GROUP_FILES[name] }));
  return {
    renderer: s(at.renderer), selfTest: _rd.selfTest, selfTestAt: s(at.selftest),
    palette: _rd.palette, paletteAt: s(at.palette),
    frames: { n: f.n, upS: s(upFor), perS: upFor > 0 && f.n > 0 ? +(f.n / (upFor / 1000)).toFixed(1) : null, gapMs: f.n > 1 ? Math.round(f.gap) : null },
    files, lastFile: s(_rd.lastFile), nFiles: _rd.nFiles,
    queues: { loading: _rd.snaps.loading || null, pictures: _rd.snaps.pictures || null, lift: _rd.snaps.lift || null },
    holds: _rd.lt ? { from: 'longtask', maxMs: _rd.loadT != null ? _rd.lt.max : null, over: _rd.lt.n }
      : { from: 'frames', maxMs: f.pfr > 0 ? Math.round(f.pgap) : null, over: f.pn },
  };
}

const STEPS = [
  ['app', 'The game started (downloaded and running)'],
  ['loading', 'The loading screen came up'],
  ['pictures', 'The pictures were ready'],
  ['arrival', 'The world began loading'],
  ['arrived', 'The world was loaded'],
  ['world', 'The loading screen was gone'],
];

/* v2.3.6760: the bro's own steps after the pictures, in the order
   preloadPlayerAssets() runs them (pixiRenderer.js _preStep notes each as
   'bro-<step>').  Keys only: the words the Test panel prints for them are
   DevPanel.jsx's (loadTimesLines), a developer-only file. */
const BRO_STEPS = ['bro-loads', 'bro-masks', 'bro-alt', 'bro-upload', 'bro-gear', 'bro-done'];
/* v2.3.6763: ...and with the spare sets after the screen, the order they run in now */
const BRO_STEPS_LATER = ['bro-loads', 'bro-masks', 'bro-upload', 'bro-gear', 'bro-done', 'bro-alt'];

/** This page's load so far: each step's moment (s since the page began), the
 *  loading screen's own length, and the slowest picture groups. */
export function loadTimes() {
  const at = Object.create(null);
  for (const m of _marks) at[m.key] = m.t;
  const s = (ms) => (ms == null ? null : +(ms / 1000).toFixed(1));
  const steps = STEPS.map(([key, label]) => ({ key, label, at: s(at[key]) }));
  const bro = (_spareLater ? BRO_STEPS_LATER : BRO_STEPS).map((key) => ({ key, at: s(at[key]) }));
  const screen = at.loading != null && at.world != null ? s(at.world - at.loading) : null;
  const groups = Object.keys(_groups).map((name) => ({ name, s: s(_groups[name]) }))
    .sort((a, b) => b.s - a.s);
  const lift = _lift ? { limit: _lift.limit, capS: _lift.capS, armour: _lift.armour, at: s(_lift.t) } : null;
  let door = null;
  try { door = _door ? _door() : null; } catch (e) { door = null; }
  return { steps, screen, groups, groupsFrom: s(_groupsFrom), bro, lift, spareLater: _spareLater, door, waits: waitsNow(at, s) };   /* v2.3.6765: + waits */
}

/* v2.3.6765: the most the readout's text may hold, so the panel's Copy button
   copies it whole into one message (mp-loadtimes holds it) */
export const LOAD_TEXT_MAX = 4000;

/** The same as lines of text, for the panel's copy button (and a screenshot).
 *  `middle`: lines to set after the loading screen's own length; `after`
 *  (v2.3.6765): lines to set after the slowest pictures. */
export function loadTimesText(lt, middle, after) {
  const L = lt || loadTimes();
  const out = [];
  for (const st of L.steps) out.push((st.at == null ? '   --' : String(st.at.toFixed(1)).padStart(5) + ' s') + '  ' + st.label);
  if (L.screen != null) out.push('The loading screen was up ' + L.screen.toFixed(1) + ' s');
  /* v2.3.6760: the lines the panel puts here (why it lifted, the bro's own
     steps, the armour at the lift: DevPanel.jsx loadTimesLines), the same
     lines in the same order every time */
  for (const l of (middle || [])) out.push(l);
  if (L.groups.length) {
    out.push('Slowest pictures (s after they began):');
    for (const g of L.groups.slice(0, 6)) out.push('  ' + g.s.toFixed(1) + ' s  ' + g.name);
  }
  for (const l of (after || [])) out.push(l);
  return out.join('\n');
}

if (typeof window !== 'undefined') {
  try { window.__btLoadTimes = () => loadTimes(); } catch (e) { /* QA only */ }
}
