/* ═══ v2.3.7191 (card PERF PR 12): A SHORT GROUND PIECE JUST OUTSIDE THE WINDOW IS STILL LAID AGAIN ═══
 *
 * A ground piece whose picture has not come is laid short (the plan's flat
 * colour where the picture goes) and is DUE once the picture comes: the
 * ground lays it again, one at a time, on screen first (v2.3.2959).
 * v2.3.7180 put that scan behind a flag, `_hasDue`, so a frame with nothing
 * due scans nothing, and put the flag down when the scan found nothing due.
 * But the scan walks the WINDOW (the view and its margin), and a late
 * picture marks every HELD piece due: pieces are held KEEP_PX past the
 * window.  A short piece waiting just outside it had the flag put down over
 * it: walk back, and that ground came on screen in flat colour and stayed
 * so until another late picture put the flag up again, or you walked on far
 * enough to let it go, and back (each seen, on v2.3.7180's file).  Now the
 * scan never puts the flag down: update's own walk of the held pieces (the
 * one that frees what is left behind, every frame) says whether one is
 * still due.
 *
 * The REAL wheelGround.js is run here: the whole file's text, its imports
 * handed in as stand-ins (Pixi's classes, the ground worker, a clock), so
 * the real constructor, update, _load, _relay, _short and _free play it.
 *
 *   1. THE INCIDENT: stand, walk 100 px east (column 0 is held, outside the
 *      window), the picture comes, the window's pieces are laid again; walk
 *      back: column 0 is laid again too (RED on v2.3.7180: 5 of 5 still
 *      flat on screen).
 *   2. THE SAVING IS KEPT: a frame with no held piece due makes no scan (the
 *      look-ups of a frame are counted); while a held piece is due the scan
 *      runs (RED on v2.3.7180: it had stopped); once every piece is whole
 *      the scan stops again.
 *   3. LET GO WHILE DUE: walk on instead, column 0 is freed: the flag comes
 *      down, the scan stops, and column 0 is laid whole when wanted again.
 *   4. THE FLAG'S OTHER WRITERS, each played: a piece whose laying again
 *      fails is tried again; a second picture that comes while a piece is
 *      being laid again still counts; a piece the zone gate laid short is
 *      laid again once, not on a timer, and again when its picture comes
 *      (v2.3.4400).
 *   5. A DUE PIECE NOBODY RAISED THE FLAG FOR is still found: the walk says
 *      so (RED on v2.3.7180: never).
 *   6. THE TEXT: nothing but the walk of the held pieces puts the flag down
 *      (RED on v2.3.7180); the scan is still behind the flag.
 *
 * Break proofs (each tried 2026-12-07 on a copy of the tree, never on the
 * shared file): v2.3.7180's wheelGround.js -> 1c, 1d, 2b, 2c, 5, 6a red
 * (2c: column 0 is never whole); the foot's `this._hasDue = heldDue;` out
 * (the flag never comes down) -> 2c, 3a, 3b, 5, 6a red; `this._hasDue &&`
 * out of the scan's test (a scan every frame, as before v2.3.7180) -> 2a,
 * 2b, 3b, 6b red; `if (rec.due) heldDue = true;` out (the flag down at
 * every frame's end) -> 1b, 1c, 1d, 2b, 2c, 3a, 3c, 4a, 4b, 4c, 5, 6a red;
 * the scan's own `else if (!anyDue) this._hasDue = false;` kept BESIDE the
 * fix -> 6a red alone (the walk puts the flag up again the same frame: the
 * pin is on there being one writer); wheelOnGot without its `this._hasDue
 * = true` -> 4b red (the scan a frame late); _relay's catch without
 * `rec.due = true` -> 4a red; `rec.due = due && !!rec.lacking` as `rec.due
 * = false` -> 4b red; _relay without its first `rec.due = false` -> 4c red
 * (the piece laid again over and over); _load's `if (warm && rec.lacking)
 * rec.due = true;` out -> 4c red.  Tried and NOT a break (so no check):
 * counting a due piece the same walk frees (the flag comes down a frame
 * later).
 *
 * TRAPS §348 (one case): the ground's "a piece is due" flag is put down only by update's walk of every held piece, never by the window's scan. Break: src/rendering/wheelGround.js: the scan's own `else if (!anyDue) this._hasDue = false;` kept beside the fix -> FAIL (tried 2026-12-07).
 *
 * Pure node: wheelGround.js is read as text; nothing is imported.  (It is
 * read by its path: it is not one of the eight big files that a suite reads
 * by system, tools/guards/lib/bigFileSuites.mjs.) */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = readFileSync(join(ROOT, 'src/rendering/wheelGround.js'), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 500))); }
}

/* ── the real file, made runnable: its imports become the function's arguments ── */
const imported = [];
const body = src.replace(/^import\s*\{([^}]*)\}\s*from\s*['"][^'"]+['"];?[^\n]*$/gm, (all, names) => {
  for (const n of names.split(',')) if (n.trim()) imported.push(n.trim().split(/\s+as\s+/).pop().trim());
  return '';
}).replace(/^export (class|function) /gm, '$1 ');
const num = (name) => { const m = new RegExp('\\nconst ' + name + ' = ([\\d.]+);').exec(src); return m ? Number(m[1]) : NaN; };
const MARGIN = num('MARGIN'), KEEP_PX = num('KEEP_PX');
const CS = 192, VW = 390, VH = 600, CY = 1000;   /* a piece is 192 game px (the file's header); a phone's view */
/* the camera's four places: column 0 in the window; 100 px east, column 0 held but outside it; back west, column 0 on
   screen; and far enough east that column 0 is let go */
const STAND = CS + MARGIN + 12, START = STAND - 100, BACK = START - 50, FAR = STAND + 100;

function world(opts = {}) {
  const W = { T: 0, pending: [], calls: [], come: new Set(), listeners: [], gets: 0, g: null,
    stats: { popIns: 0, relaid: 0, mended: 0, resident: 0, short: 0, loading: 0, under: false },
    lackOf: opts.lackOf || (() => ['sw1']), warm: opts.warm || (() => false) };
  class Container { constructor() { this.children = []; } addChild(c) { this.children.push(c); return c; } addChildAt(c, i) { this.children.splice(i, 0, c); return c; } destroy() { this.destroyed = true; } }
  class Sprite { constructor(texture) { this.texture = texture; this.destroyed = false; } destroy() { this.destroyed = true; } }
  class Texture { constructor(o) { this.source = o.source; this.frame = o.frame; } }
  class Rectangle { constructor(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; } }
  class Source { constructor(o) { this.options = o; this.resource = o.resource; } }
  const info = { chunk: { gamePx: CS, cols: 400, rows: 400, apronPx: 3, px: 384 }, worldW: 400 * CS, worldH: 400 * CS };
  const STAND_INS = {
    Container, Sprite, Texture, Rectangle, BufferImageSource: Source, CanvasSource: Source, ImageSource: Source,
    /* v2.3.7177: these dummy pieces have no grass or material data. */
    MeshSimple: Sprite, grassRoots: () => null, grassGeometry: () => ({}), bendGrass() {},
    wheelInfo: () => info, wheelStart: () => Promise.resolve(), wheelOverview: () => null, watchOverviewCanvas: () => {}, wheelStats: W.stats,
    wheelIsWarm: (i, j) => !!W.warm(i, j), wheelDropWarm() {}, wheelWarmGen: () => 0,
    /* the ground worker: a piece asked for (`again`: laid again) comes when the test settles it */
    wheelChunk: (i, j, again) => new Promise((resolve, reject) => { W.pending.push({ i, j, again: !!again, resolve, reject }); }),
    /* the worker's 'got': the ground's own listener is kept, and called when a picture comes */
    wheelOnGot: (fn) => { W.listeners.push(fn); return () => { W.listeners = W.listeners.filter((f) => f !== fn); }; },
    worldTrialLeft() {}, WheelWater: { on: () => false },
    paletteOn: () => false, makePaletteSource: () => null, paletteStats: () => ({ pieces: 0, expanded: 0, piecesRgba: 0, pieceColours: 0, pieceColoursMax: 0 }),
    noteGround() {}, litOn: () => false, ZONES: { wheel: null }, wheelLandAt: () => null,
    isRiding: () => false, RIDE_MULT: 2, sw: () => false, queueGpuUpload: () => false,
  };
  W.missing = imported.filter((n) => !Object.prototype.hasOwnProperty.call(STAND_INS, n));
  if (W.missing.length) return W;
  const names = imported.concat(['performance']);
  const made = new Function(...names, '"use strict";\n' + body + '\nreturn { WheelGround };')(...imported.map((n) => STAND_INS[n]), { now: () => W.T });
  const g = W.g = new made.WheelGround(new Container(), null);
  /* the look-ups of a frame, counted: the scan is a walk of the window through this map */
  W.mapOk = g._byInt instanceof Map && g._byInt.size === 0;
  class Counted extends Map { get(k) { W.gets++; return super.get(k); } }
  g._byInt = new Counted();
  /* a picture comes: the worker has it from now on, and says so */
  W.picture = (k) => { W.come.add(k); for (const fn of W.listeners.slice()) fn(k); };
  /* the worker answers what was asked: short of whatever has not come (or as `how` says: 'fail', 'wait', or a list) */
  W.settle = async (how) => {
    const batch = W.pending.splice(0);
    for (const p of batch) {
      const said = how ? how(p) : undefined;
      if (said === 'wait') { W.pending.push(p); continue; }
      W.calls.push(p);
      if (said === 'fail') { p.reject(new Error('the worker failed')); continue; }
      const lacking = Array.isArray(said) ? said : W.lackOf(p.i, p.j).filter((k) => !W.come.has(k));
      p.resolve({ w: 390, h: 390, data: new Uint8Array(4), wf: null, partial: lacking.length > 0, lacking });
    }
    await new Promise((r) => setImmediate(r));
  };
  /* frames, a second apart (a slow walk: the look ahead stays a few px) */
  W.frame = async (cx, n = 1, how) => { for (let q = 0; q < n; q++) { W.T += 1000; g.update(cx, CY, VW, VH, {}); await W.settle(how); } };
  W.walk = async (from, to) => { const d = to > from ? 10 : -10; for (let x = from + d; d > 0 ? x <= to : x >= to; x += d) await W.frame(x); };
  W.count = async (cx) => { W.gets = 0; await W.frame(cx); return W.gets; };
  W.held = () => [...g.pieces.values()];
  W.col = (i) => W.held().filter((r) => r.i === i);
  W.again = (key) => W.calls.filter((p) => p.again && p.i + ',' + p.j === key).length;
  return W;
}

/* up to the incident: every piece laid short; column 0 held outside the window; the picture comes; the window's pieces laid again */
async function toTheIncident(W) {
  await W.frame(START, 12);
  await W.walk(START, STAND);
  await W.frame(STAND, 6);
  const before = { held: W.held().length, col0: W.col(0).length, short: W.held().filter((r) => r.ready && r.lacking).length, due: W.held().filter((r) => r.due).length, flag: W.g._hasDue };
  const quiet = await W.count(STAND);
  W.picture('sw1');
  const marked = W.held().filter((r) => r.due).length;
  await W.frame(STAND, 30);
  return { before, quiet, marked };
}

/* ── 0. the file runs ── */
const first = world();
check('0a every import of wheelGround.js has a stand-in here (a new one is given one)', imported.length > 0 && first.missing.length === 0, first.missing);
if (first.missing.length || !imported.length) { console.log(`\n${passed} passed, ${failed} failed`); process.exit(1); }
check('0b MARGIN and KEEP_PX are read, and the ground keeps its pieces by whole number in a Map', MARGIN > 0 && KEEP_PX > 0 && first.mapOk, { MARGIN, KEEP_PX, map: first.mapOk });
check('0c the camera\'s places: column 0 in the window at the start, held but outside it 100 px east, let go further on',
  Math.floor((START - MARGIN) / CS) === 0 && Math.floor((STAND - MARGIN) / CS) === 1 && Math.floor((STAND - MARGIN - KEEP_PX) / CS) === 0
  && Math.floor(BACK / CS) === 0 && Math.floor((FAR - MARGIN - KEEP_PX) / CS) === 1, { START, STAND, BACK, FAR });

/* ── 1 and 2. the incident, and the saving ── */
{
  const W = first, g = W.g;
  const { before, quiet, marked } = await toTheIncident(W);
  check('1a the stage: 25 pieces held, all laid short, none due, the flag down; column 0\'s five held outside the window',
    before.held === 25 && before.col0 === 5 && before.short === 25 && before.due === 0 && before.flag === false, before);
  check('1b the picture comes: every HELD piece is due (column 0 too), and the window\'s twenty are laid again whole',
    marked === 25 && W.held().filter((r) => r.i >= 1 && !r.lacking).length === 20 && W.col(0).every((r) => r.due && r.lacking) && W.stats.mended === 20,
    { marked, whole: W.held().filter((r) => !r.lacking).length, col0due: W.col(0).filter((r) => r.due).length, mended: W.stats.mended });
  const waiting = await W.count(STAND);
  check('2a a frame with no held piece due makes no scan: the flag is down, and it makes fewer look-ups than a frame that scans (the same camera, the same pieces)',
    before.flag === false && quiet > 0 && (g._hasDue !== true || quiet < waiting), { quiet, waiting });
  check('2b while column 0 waits outside the window the flag stays up and the scan runs (RED on v2.3.7180: the flag came down over it)',
    g._hasDue === true && waiting > quiet, { flag: g._hasDue, quiet, waiting });
  await W.walk(STAND, BACK);
  await W.frame(BACK, 10);
  check('1c walk back: column 0 is on screen and laid again whole (RED on v2.3.7180: 5 of 5 still flat)',
    W.col(0).length === 5 && W.col(0).every((r) => r.ready && !r.lacking && !r.due), W.col(0).map((r) => ({ j: r.j, short: !!r.lacking, due: !!r.due })));
  check('1d ...every one of the 25 mended, none short on the ground\'s own count', W.stats.mended === 25 && W.stats.short === 0, { mended: W.stats.mended, short: W.stats.short });
  await W.walk(BACK, STAND);
  await W.frame(STAND, 6);
  const after = await W.count(STAND);
  check('2c once every piece is whole the flag is down and the scan has stopped: the look-ups of the first quiet frame',
    g._hasDue === false && after === quiet && W.held().every((r) => r.ready && !r.lacking), { flag: g._hasDue, quiet, after });
}

/* ── 3. let go while due ── */
{
  const W = world(), g = W.g;
  await toTheIncident(W);
  const waiting = await W.count(STAND);
  await W.walk(STAND, FAR);
  await W.frame(FAR, 8);
  check('3a walk on instead: column 0 is let go while due; no held piece is due any more and the flag is down',
    g._hasDue === false && W.col(0).length === 0 && W.held().every((r) => !r.due), { flag: g._hasDue, col0: W.col(0).length, due: W.held().filter((r) => r.due).length });
  const rest = await W.count(FAR);
  /* the same camera with one piece made due by hand: that frame scans */
  const one = W.held().find((r) => r.ready);
  one.lacking = ['sw9']; one.due = true; g._hasDue = true;
  const scanning = await W.count(FAR);
  check('3b ...and the scan has stopped: fewer look-ups than a frame that scans, there and where it stood', rest < scanning && rest > 0 && waiting > 0, { rest, scanning });
  await W.frame(FAR, 3);
  await W.walk(FAR, BACK);
  await W.frame(BACK, 10);
  check('3c back where it began, column 0 is laid whole (the picture has come): nothing short', W.col(0).length === 5 && W.held().every((r) => r.ready && !r.lacking) && W.stats.short === 0,
    { col0: W.col(0).length, short: W.stats.short });
}

/* ── 4. the flag's other writers ── */
{
  /* a: a piece whose laying again fails is tried again */
  const W = world();
  await W.frame(STAND, 12);
  W.picture('sw1');
  let failures = 1;
  await W.frame(STAND, 40, (p) => (p.again && failures-- > 0 ? 'fail' : undefined));
  const tries = W.calls.filter((p) => p.again).length;
  check('4a a piece whose laying again fails is due again and tried again: all twenty whole, twenty-one tries',
    W.held().length === 20 && W.held().every((r) => r.ready && !r.lacking) && tries === 21, { held: W.held().length, short: W.stats.short, tries });
}
{
  /* b: two pictures; the second comes while a piece is being laid again with the first */
  const W = world({ lackOf: () => ['sw1', 'sw2'] }), g = W.g;
  await W.frame(STAND, 12);
  W.picture('sw1');
  W.T += 1000; g.update(STAND, CY, VW, VH, {});   /* one piece asked for again, not come yet */
  const flying = W.pending.filter((p) => p.again).map((p) => p.i + ',' + p.j);
  W.picture('sw2');
  await W.settle(() => ['sw2']);   /* it was laid before the second came: still short of it */
  const rec = g.pieces.get(flying[0]);
  const midway = { flying: flying.length, short: !!(rec && rec.lacking), due: !!(rec && rec.due), flag: g._hasDue };
  await W.frame(STAND, 60);
  check('4b a picture that comes while a piece is being laid again still counts: it is due again, and laid again whole',
    midway.flying === 1 && midway.short && midway.due && midway.flag === true && W.again(flying[0]) === 2 && W.held().every((r) => r.ready && !r.lacking),
    { midway, again: W.again(flying[0]), short: W.stats.short });
}
{
  /* c: a piece the zone gate laid ahead, short (v2.3.4400) */
  const W = world({ warm: (i, j) => i === 2 && j === 5 });
  await W.frame(STAND, 20);
  const once = W.again('2,5'), others = W.calls.filter((p) => p.again).length - once;
  await W.frame(STAND, 10);
  const still = W.again('2,5');
  W.picture('sw1');
  await W.frame(STAND, 40);
  check('4c a piece the gate laid short is laid again once when the ground takes it, not on a timer, and again when its picture comes',
    once === 1 && others === 0 && still === 1 && W.again('2,5') === 2 && W.held().every((r) => r.ready && !r.lacking), { once, others, still, final: W.again('2,5'), short: W.stats.short });
}

/* ── 5. a due piece nobody raised the flag for ── */
{
  const W = world(), g = W.g;
  await W.frame(STAND, 12);
  W.come.add('sw1');   /* the picture is there, and nobody said so */
  const rec = g.pieces.get('2,5');
  rec.due = true;      /* due, with the flag left down */
  const flagBefore = g._hasDue;
  await W.frame(STAND, 4);
  check('5 a due piece with the flag left down is found by the walk and laid again (RED on v2.3.7180: never)',
    flagBefore === false && !rec.lacking && !rec.due && W.again('2,5') === 1, { flagBefore, short: !!rec.lacking, due: !!rec.due, again: W.again('2,5') });
}

/* ── 6. the text ── */
{
  const u0 = src.indexOf('\n  update(cx, cy, viewW, viewH, S) {'), u1 = src.indexOf('\n  _load(i, j, info, onScreen) {');
  const update = u0 >= 0 && u1 > u0 ? src.slice(u0, u1) : '';
  const downs = [...src.matchAll(/this\._hasDue = (?!true\b)([^;]+);/g)].map((x) => x[1].trim());
  check('6a the flag is put down by the walk of the held pieces alone (RED on v2.3.7180: by the scan of the window)',
    update.length > 0 && JSON.stringify(downs) === JSON.stringify(['false', 'heldDue'])
    && /for \(const \[key, rec\] of this\.pieces\) \{[^}]*this\._free\(key, rec\);[^}]*\{[^}]*if \(rec\.due\) heldDue = true;[^}]*\}\s*\}\s*this\._hasDue = heldDue;/.test(update), downs);
  check('6b the scan is still behind the flag (v2.3.7180\'s saving)', /if \(this\._hasDue && !this\.relays && this\.inFlight < most\) \{/.test(update));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
