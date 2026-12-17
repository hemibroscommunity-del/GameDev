/* ═══ v2.3.6764: THE WORLD'S PICTURES START AT THE DOOR (card LOAD-doorwarm) ═══
 *
 * The owner (2026-12-16), told "Start earlier: download the world's pictures
 * while the player is still on the login screen. Today they start only after
 * the tap into the game; on Nov 26 your phone had spent about 6 s on the
 * login screen by then": "Go with your recommended".
 *
 * Until now the world's picture groups (rendering/preloadAnimations.js
 * preloadWorldAnimations: about 1,000 files) were all asked for at the tap into the
 * game, behind the loading screen; the login screen and the character
 * creator before it were dead network time for them (the bro's own base
 * sheets alone had a head start: characterCreatorEffects.js, v2.3.715).
 * Now, once a door has been up DOOR_FLOOR_MS (the door's own art dressed
 * first: v2.3.717's "modal loads slow" was a warm racing it), the groups on
 * DOOR_ORDER start, DOOR_AT_ONCE at a time, through their OWN loaders
 * (preloadAnimations.js DOOR_STARTS: each the function its loading-screen
 * line calls, held equal by doorwarm.test), so
 * every address is the loader's and nothing is asked twice: at the tap the
 * loading screen calls the same loaders and each gives back its kept promise.
 *
 * THIS FILE IS ONLY THE RULE: when the warm starts, in what order, how many
 * at once, and when it stops.  It never decides what a loader does.  At the
 * tap the pacing ends at once: every group not yet started is started by the
 * loading screen exactly as before (preloadWorldAnimations calls them all),
 * and the loading screen awaits the same promises as before (the preloading
 * LAW: nothing moves to first use).
 *
 * ONE PHASE, one field, one way to change it (CLAUDE.md §5):
 *   idle     no door seen yet (a resume or the auto-rejoin never shows one:
 *            those roads are as they were);
 *   waiting  a door is up, its floor not yet passed;
 *   warming  starting groups, a few at a time;
 *   tapped   the player tapped in: the pacing is over (the loading screen's);
 *   off      `?doorwarm=0`: the game as it was.
 *
 * LEFT OUT (DOOR_LEFT_OUT, each with its reason, LEFT_OUT_WHY): above all
 * the groups that wait for the renderer's word on their 256-colour twins
 * (the renderer is made only after the door: MEASURED, see `twin`), which
 * are the slowest ones; then a group whose loader is not the same kept
 * promise when asked twice, one that rejects, one that reads the player's
 * own look (the creator changes it: a second bake), one that draws pixels
 * on the page (the door must answer), one already started by the page
 * itself, and the second wave (the memory law's own order).  `doorwarm.test` holds that every group is in one list or the
 * other, so a new group is a decision, not an accident.
 *
 * No imports, so node can test it (tools/guards/doorwarm.test.mjs).
 */

export const DOOR_FLOOR_MS = 2500;   /* v2.3.717's delay: the door's own art first */
export const DOOR_AT_ONCE = 2;       /* gentle: a few groups at a time, the door stays quick */
export const FIRST_CAP_MS = 8000;    /* the bro's base sheets first, but never waited on longer */

/* The order: the groups whose loaders never wait for the renderer (each
   checked by hand, 2026-12-16), DOM pictures and plain files.  The groups
   that ended LAST behind the loading screen (the orchestrator's part 1, main
   9a42541: petSheet, arrowBlast, playerDeath, capes, slime, townPlots ...)
   are NOT here: see `twin` below. */
export const DOOR_ORDER = [
  'npcArt', 'lootIcons', 'smallIcons', 'questPins', 'coinPiles', 'nodeLabels',
  'dailyChest', 'rideArt', 'xpBar', 'gestureCue', 'controls', 'questArt',
  'walkability',
];

/* Each group the door does NOT start, by its reason (the card's reading 2:
   named, never patched in a hurry).  They start at the tap, as before.  The
   reasons (LEFT_OUT_WHY):
   twin      MEASURED (mp-doorwarm's first run, the session's test machine,
             the browser's own renderer): the game's renderer is made only once
             the door is gone (BroTown.jsx: the canvas mounts at bootPhase
             null), and a picture with a 256-colour twin (rendering/p256.js)
             waits for the renderer's word 20 s, then takes the FULL-COLOUR
             original: at the door a second address (pet-sheet.png where the
             screen asks pet-sheet.p256.png) and four bytes a pixel where one
             was held -- the memory law broken.  So a group that reads a twin
             or waits for whenPaletteDecided stays behind the loading screen.
   look      reads the player's own look (the hat, hair and beard's colours
             baked, the portrait, the knight's head): the creator changes it,
             so a door start bakes a look that may never be worn.
   rejects   rejects on the test box in every plain run (the loading
             report's `rejected`: the Bro badge).
   fetch     asks with fetch() at each call, no kept promise: a second call
             is a second request (the login wheel's pictures).
   town      decided by townSkippedOnTheWay(), which may not be known at the
             door (35 MB if it reads wrong).
   page      pixel work on the page's one thread (a canvas drawn or baked, an
             atlas read): the door must answer.
   renderer  made for or through the renderer, which is made at the tap.
   early     already asked as the page loads (and as the renderer is made):
             nothing for the door to start.
   wave2     the second wave: after every other group, the memory law's
             order (and the player's own look).
   switched  only with a switch (`?stalltown`, `?newbro=1`, `?hemiface=1`,
             `?farmtools=login`): not checked at the door. */
export const LEFT_OUT_WHY = ['twin', 'look', 'rejects', 'fetch', 'town', 'page', 'renderer', 'early', 'wave2', 'switched'];
export const DOOR_LEFT_OUT = {
  petSheet: 'twin', arrowBlast: 'twin', playerDeath: 'twin', capes: 'twin', slime: 'twin', townPlots: 'twin',
  traits: 'look', levelUpBurst: 'look',
  broBadge: 'rejects',
  loginSpin: 'fetch',
  townScenery: 'town', worldLife: 'town',
  statDemo: 'page', worldFx: 'page', monsterShots: 'page', elemWindup: 'page', waterAttack: 'page', stormSparks: 'page', soot: 'page',
  selfTest: 'renderer', litDesk: 'renderer',
  fx: 'early', fxStrips: 'early',
  fullset: 'wave2', jogHeads: 'wave2',
  stallArt: 'switched', newBroGear: 'switched', hemiBust: 'switched', farmTools: 'switched',
};

const PHASES = ['idle', 'waiting', 'warming', 'tapped', 'off'];
/* the only moves the phase may make */
const MOVES = {
  idle: ['waiting', 'tapped', 'off'],
  waiting: ['warming', 'tapped'],
  warming: ['tapped'],
  tapped: [],
  off: [],
};

/**
 * The door's warm.  `opts`:
 *   on        false for `?doorwarm=0` (nothing ever starts)
 *   order     the names to start, in order (DOOR_ORDER, as the table has them)
 *   start     (name) -> the group's own promise (its loader)
 *   later     (fn, ms) -> a timer (setTimeout)
 *   now       () -> ms (performance.now)
 *   floorMs, atOnce, firstCapMs   the numbers above, for a test
 */
export function makeDoorWarm(opts) {
  const o = opts || {};
  const order = (o.order || []).slice();
  const floorMs = o.floorMs != null ? o.floorMs : DOOR_FLOOR_MS;
  const atOnce = Math.max(1, o.atOnce || DOOR_AT_ONCE);
  const firstCapMs = o.firstCapMs != null ? o.firstCapMs : FIRST_CAP_MS;
  const now = o.now || (() => Date.now());
  const later = o.later || ((fn, ms) => setTimeout(fn, ms));
  const st = {
    phase: o.on === false ? 'off' : 'idle',
    door: null, doorAt: null, warmFrom: null, tapAt: null,
    next: 0, running: 0,
    started: Object.create(null),   /* name -> ms it started */
    settled: Object.create(null),   /* name -> ms it settled */
    failed: Object.create(null),    /* name -> true when it rejected or threw */
    first: null, readyAtTap: null, startedAtTap: null,
  };

  function to(phase) {
    if (st.phase === phase) return false;
    if (!MOVES[st.phase] || MOVES[st.phase].indexOf(phase) < 0) return false;
    st.phase = phase;
    return true;
  }

  /* A rejected request has settled but its picture is unavailable. */
  function readyNames() {
    return Object.keys(st.settled).filter((name) => !st.failed[name]);
  }

  function settle(name, bad) {
    st.running--;
    if (st.settled[name] == null) st.settled[name] = now();
    if (bad) st.failed[name] = true;
    pump();
  }

  function launch(name) {
    st.running++;
    st.started[name] = now();
    let p;
    try { p = o.start(name); } catch (e) { p = Promise.reject(e); }
    /* the door's own copy of the ending: a rejection is caught HERE, never on
       the loader's promise, which the loading screen awaits as before */
    Promise.resolve(p).then(() => settle(name, false), () => settle(name, true));
  }

  function pump() {
    while (st.phase === 'warming' && st.running < atOnce && st.next < order.length) launch(order[st.next++]);
  }

  function dressed() {
    if (!to('warming')) return;
    st.warmFrom = now();
    const first = st.first;
    if (typeof first !== 'function') { pump(); return; }
    /* the bro's base sheets first, as today (v2.3.715), then the world's
       groups; never held longer than firstCapMs */
    let go = false;
    const begin = () => { if (go) return; go = true; pump(); };
    try { Promise.resolve(first()).then(begin, begin); } catch (e) { begin(); }
    later(begin, firstCapMs);
  }

  return {
    /** A door is up (the login screen, the character list, the creator).
     *  The first call starts the floor; later ones only name the door. */
    door(kind, first) {
      /* `?doorwarm=0`: the door is noted (the readout, QA's window), nothing starts */
      if (st.phase === 'off' && st.doorAt == null) { st.door = kind || 'door'; st.doorAt = now(); }
      if (st.phase !== 'idle') return st.phase;
      st.door = kind || 'door';
      st.doorAt = now();
      st.first = first || null;
      to('waiting');
      later(dressed, floorMs);
      return st.phase;
    },
    /** The tap into the game: the pacing ends at once (whatever was not
     *  started is started by the loading screen, as before). */
    tap() {
      if (st.tapAt == null) st.tapAt = now();
      if (st.phase === 'off' || st.phase === 'tapped') return st.phase;
      if (st.phase === 'warming') {
        st.readyAtTap = readyNames().length;
        st.startedAtTap = Object.keys(st.started).length;
      }
      to('tapped');
      return st.phase;
    },
    /** What the door did, for the readout and QA. */
    state() {
      const s = (ms) => (ms == null ? null : +(ms / 1000).toFixed(1));
      return {
        phase: st.phase,
        door: st.door,
        doorAt: s(st.doorAt),
        warmFrom: s(st.warmFrom),
        tapAt: s(st.tapAt),
        /* the seconds the world's pictures had before the tap */
        headStart: st.warmFrom != null && st.tapAt != null ? s(Math.max(0, st.tapAt - st.warmFrom)) : null,
        total: order.length,
        startedAtTap: st.startedAtTap,
        readyAtTap: st.readyAtTap,
        started: Object.keys(st.started),
        ready: readyNames(),
        failed: Object.keys(st.failed),
      };
    },
  };
}

export const DOOR_PHASES = PHASES;
