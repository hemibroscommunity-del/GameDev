import React, { useEffect, useRef, useState } from 'react';
import { getServerReadyState, serverHoldText } from '@/networking/serverReady.js'; /* v2.3.2439 */
import { markLift } from '@/game/loadTimes.js'; /* v2.3.6760: why the screen lifted (the Test panel's Loading times) */
import { loadBarOn, startLoadWatch, loadBarStep, stopLoadWatch } from '@/rendering/loadWatch.js'; /* v2.3.7220: the true bar (card LDB) */
import { mbLine } from '@/game/loadBar.js'; /* v2.3.7220 */

/* Bro Town intro overlay — shown once after character creation.
   Plays the intro clip, then fades to reveal the game world.

   Asset gating (v2.3.591): the overlay will NOT finish until `waitFor`
   resolves, so the player never drops into the world before their avatar's
   sheets (body, recolored skin, equipped gear for every direction, weapon,
   shield) are fully baked — that lazy-load was the armour->unarmoured flicker
   on first turn.  The clip plays for at least MIN_MS; if assets are still
   loading past that, the overlay holds and only fades once they're ready.
   Town zone music starts on mount.

   v2.3.1220: swapped to the owner's portrait "washed ashore" beach clip,
   which bakes its own LOADING caption + progress bar into the art — so the
   JS-drawn caption/bar (and the prewarmProgress poll that fed it) were
   removed to avoid a doubled "LOADING". The asset gate above is unchanged;
   it just holds silently on the clip until the avatar sheets are ready. */
const MIN_MS = 3000;     // minimum clip display before we even consider fading
const FADE_MS = 1000;    // opacity fade duration

/* ═══ v2.3.3025: THE CLIP'S OWN SHAPE FROM THE FIRST FRAME ═══
   Owner, 2026-10-04: "sometimes the loading screen of the ocean is too small
   before it fits the right screen size."  The <video> carried no size of its
   own: until the clip's first frame had decoded it had none (a video's
   default is 300 x 150), and the box round it leaned on `inset`, which an
   older iPhone does not know -- so the beach could come up small and jump.
   Now the video fills its screen absolutely (game.css, explicit edges), says
   its shape up front (width/height 400 x 736, the clip's), and shows its own
   first frame as a picture (POSTER) from the moment it mounts -- a still of
   the same beach, cut from the clip, so there is nothing to jump to. */
/* ═══ v2.3.7220: THE BAR TELLS THE TRUTH (card LDB PR 1) ═══
   The owner, 2026-12-08: "loading screen appears to freeze when first
   booting up the game as it loads. Make it loading bar only coincide with
   loading progress and include numbers if you can of how much is left to
   download and percentage done".  The clip's baked bar filled by the clip's
   clock and then held full and still while the gates below were open: the
   "freeze".  The clip is now the same beach with its caption and bar painted
   out (offline, ffmpeg: docs/specs/load-bar.md), and this screen draws them
   itself, in the clip's place and look, from what has really loaded
   (game/loadBar.js, the page's count in rendering/loadWatch.js): the
   percentage, the MB left to download, and what it is doing.  With nothing
   in it filling any more, the clip loops again (v2.3.1347's reason gone).
   `?loadbar=0`: the clip with its baked bar, as before (kept beside it as
   -baked, so the switch shows exactly today's screen). */
const BAR_ON = loadBarOn();
const POSTER = BAR_ON ? '/intro/loading-ashore-poster.webp' : '/intro/loading-ashore-baked-poster.webp';
export const INTRO_CLIP = BAR_ON ? '/intro/loading-ashore.mp4' : '/intro/loading-ashore-baked.mp4';
export const INTRO_POSTER = POSTER;

export const IntroVideo = ({ onComplete, waitFor, waitForServer, waitForWorld, themeAudio }) => {
  const [fading, setFading] = useState(false);
  const [waiting, setWaiting] = useState(false);   // assets still loading past MIN_MS
  /* ═══ v2.3.2439: THE SECOND GATE, AND IT HAS NO CAP ═══
     `waitFor` is the asset gate (v2.3.591).  `waitForServer` is the server
     gate (serverReady.js): the first state_sync that advertises the caps the
     game is built on.  The asset gate keeps its 20s safety cap -- a stuck
     preload should not trap anyone -- but that cap must NEVER stand in for
     the server.  Before this, it did exactly that: twenty seconds after a
     join the room never answered, the overlay came off and the player was
     standing in the client-local legacy game with combat levels of 0.  The
     owner's rule is that the world does not appear without the server, so
     this ref has no timer behind it at all.  What the player sees instead is
     `holdMsg`: the screen says it is waiting, and for what. */
  const serverRef = useRef(false);
  const [holdMsg, setHoldMsg] = useState('');
  /* v2.3.1868: the clip failed to load/decode.  Tracked so the overlay can
     paint something instead of a black rectangle — with the caption baked
     into the video art (v2.3.1220), a failed video leaves this screen with
     nothing on it at all, which is its own "black screen" report waiting to
     happen while the assets legitimately load behind it. */
  const [videoFailed, setVideoFailed] = useState(false);
  const finishedRef = useRef(false);
  const minDoneRef = useRef(false);
  const readyRef = useRef(false);
  const worldRef = useRef(false);   /* v2.3.3025: the world gate (below) */
  /* maybeFinish lives inside the mount effect (it closes over `cancelled`),
     and the video's error handler is outside it.  The ref is the seam. */
  const maybeFinishRef = useRef(null);
  /* v2.3.7220: the bar's parts, written straight to the page when the count
     changes (never a React render a file: the screen's ~1,800 files) */
  const barFillRef = useRef(null);
  const barWordsRef = useRef(null);
  const barMbRef = useRef(null);
  const barPctRef = useRef(null);
  const barRef = useRef(null);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try { document.body.classList.remove('bt-intro-up'); } catch (e) {}   /* v2.3.3025 */
    /* v2.3.1866 probe: WHO took the loading screen down, and when.  Chasing
       the owner's black screen, the overlay was measured coming off in under
       a second against a 3000ms floor — which is either this finish() running
       early or the overlay never really being up.  One is a timer bug and the
       other is a mount bug, and nothing distinguished them. */
    try {
      window.__btIntro = window.__btIntro || [];
      window.__btIntro.push({ ev: 'finish', at: Date.now(),
        minDone: minDoneRef.current, ready: readyRef.current });
    } catch (e) {}
    onComplete && onComplete();
  };

  /* v2.3.831: the splash theme keeps playing across this loading screen
     (passed in via themeAudio).  At the transition we crossfade: ramp the
     theme down over the visual fade while the town ambience starts up, so
     the music dissolves into the town's sound instead of cutting.  Guarded
     so it only runs once. */
  const transitionedRef = useRef(false);
  const beginTransition = () => {
    if (transitionedRef.current) return;
    transitionedRef.current = true;
    try { window.BT_AUDIO && window.BT_AUDIO.startZoneAmbient('town'); } catch (e) {}
    const a = themeAudio && themeAudio.current;
    if (a) {
      const v0 = a.volume;
      const steps = 24;
      let i = 0;
      const id = setInterval(() => {
        i++;
        try { a.volume = Math.max(0, v0 * (1 - i / steps)); } catch (e) {}
        if (i >= steps) {
          clearInterval(id);
          try { a.pause(); a.src = ''; } catch (e) {}
          if (themeAudio) themeAudio.current = null;
        }
      }, FADE_MS / steps);
    }
  };

  useEffect(() => {
    try {
      window.__btIntro = window.__btIntro || [];
      window.__btIntro.push({ ev: 'mount', at: Date.now(), hasWaitFor: !!waitFor });
    } catch (e) {}
    /* v2.3.3025: while this is up it is THE loading screen -- no zone veil is
       painted over it (game.css body.bt-intro-up), whatever the way in does
       behind it (wheelHome.js) */
    try { document.body.classList.add('bt-intro-up'); } catch (e) {}
    let cancelled = false;
    /* ═══ v2.3.7220: THE BAR, DRAWN ON A CHANGE ═══
       The count (loadWatch.js) calls `queue` when a file is asked for or
       arrives, or a step ends; one draw a frame at most, and only after a
       change (TRAPS §343): no timer reads the loaders.  The fill is a
       transform (no layout), the words two text nodes written only when
       they read differently. */
    const bar = startLoadWatch();
    let drawAsked = false, raf = 0;
    const last = { words: null, mb: null, p: -1, stage: 'download' };
    const qa = (() => { try { return (window.__btLoadBar = { log: [], view: () => (bar ? bar.view() : null) }); } catch (e) { return null; } })();
    const draw = () => {
      drawAsked = false;
      if (!bar) return;
      const v = bar.view();
      const words = (v.words + (v.stage === 'ready' ? '' : '\u2026')).toUpperCase();
      const mb = mbLine(v);
      if (words !== last.words && barWordsRef.current) { barWordsRef.current.textContent = words; last.words = words; }
      if (mb !== last.mb && barMbRef.current) { barMbRef.current.textContent = mb; last.mb = mb; }
      if (v.pct !== last.p) {
        last.p = v.pct;
        if (barFillRef.current) barFillRef.current.style.transform = 'scaleX(' + (1 - v.pct / 100) + ')';
        if (barPctRef.current) barPctRef.current.textContent = v.pct + '%';
        if (barRef.current) barRef.current.setAttribute('aria-valuenow', String(v.pct));
      }
      if (v.stage !== last.stage) { last.stage = v.stage; if (barRef.current) barRef.current.setAttribute('data-stage', v.stage); }
      /* QA (mp-loadbar): each change the player could see, a few hundred at most */
      if (qa && qa.log.length < 400) qa.log.push({ t: Math.round(performance.now()), pct: v.pct, left: v.left, got: v.got, total: v.total, kept: v.kept, stage: v.stage });
    };
    const queue = () => {
      if (drawAsked || cancelled) return;
      drawAsked = true;
      try { raf = requestAnimationFrame(draw); } catch (e) { draw(); }
    };
    const unsub = bar ? bar.subscribe(queue) : null;
    if (bar) queue();
    /* v2.3.6760: did the bro's own preload (waitFor) settle by itself?  The
       safety limit below also sets readyRef, so readyRef alone cannot say; this
       is only ever read to NAME why the screen lifted (markLift), never to
       decide when it does.  The limit is its own const so the readout says
       the same number the timer runs on. */
    let gateSettled = false;
    const HARD_CAP_MS = 20000;
    const maybeFinish = () => {
      if (cancelled || finishedRef.current) return;
      if (minDoneRef.current && readyRef.current && serverRef.current && worldRef.current) {
        markLift(!gateSettled, HARD_CAP_MS);   /* v2.3.6760 */
        /* v2.3.7220: 100% only now, as it lifts; the count's doors put back */
        if (bar) { stopLoadWatch(); if (unsub) unsub(); try { cancelAnimationFrame(raf); } catch (e) { /* none */ } draw(); }
        setWaiting(false);
        beginTransition();
        setFading(true);
        setTimeout(finish, FADE_MS);
      } else if (minDoneRef.current) {
        setWaiting(true);   // clip done but assets or the server not ready -> hold
      }
    };

    maybeFinishRef.current = maybeFinish;
    const minTimer = setTimeout(() => { minDoneRef.current = true; maybeFinish(); }, MIN_MS);

    /* No waitFor supplied -> behave like the old fixed-duration intro. */
    Promise.resolve(waitFor).catch(() => {}).then(() => {
      gateSettled = true;   /* v2.3.6760 */
      readyRef.current = true;
      maybeFinish();
    });
    /* Safety net: never trap the player on the overlay forever if a preload
       somehow never settles (network stall). */
    const hardCap = setTimeout(() => { readyRef.current = true; maybeFinish(); }, HARD_CAP_MS);
    /* v2.3.2439: the server gate.  No cap -- see serverRef above.  A missing
       prop resolves at once so any other caller keeps the old behaviour. */
    Promise.resolve(waitForServer).catch(() => {}).then(() => {
      if (cancelled) return;
      serverRef.current = true;
      loadBarStep('server');   /* v2.3.7220 */
      setHoldMsg('');
      maybeFinish();
    });
    /* ═══ v2.3.3025: THE WORLD GATE ═══
       The way in to the Wheel's Brotown runs through today's town (the
       client starts every session there, wheelHome.js), and this screen came
       off when the art and the server were ready -- mid-trip.  So it holds
       for the arrival too: one loading screen from the tap to the Wheel's
       square.  Its own cap lives in waitForWheelArrival (30 s past the
       server's gate); a missing prop resolves at once, as the others. */
    Promise.resolve(waitForWorld).catch(() => {}).then(() => {
      if (cancelled) return;
      worldRef.current = true;
      loadBarStep('world');   /* v2.3.7220 */
      maybeFinish();
    });
    /* While the server gate holds, say so.  Polled rather than subscribed:
       the message also depends on how long we have been waiting, and half a
       second is well inside how fast a person reads a loading screen. */
    const mountedAt = Date.now();
    const statusTimer = setInterval(() => {
      if (cancelled || finishedRef.current || serverRef.current) return;
      setHoldMsg(serverHoldText(getServerReadyState(), Date.now() - mountedAt));
    }, 500);

    return () => {
      /* An UNMOUNT here is the interesting case: the overlay disappearing
         without finish() ever running means something above it stopped
         rendering it, and the world is then on screen with none of the
         assets this screen exists to wait for. */
      try {
        window.__btIntro = window.__btIntro || [];
        window.__btIntro.push({ ev: 'unmount', at: Date.now(), finished: finishedRef.current });
      } catch (e) {}
      cancelled = true;
      /* v2.3.7220: gone without lifting: the count's doors put back too */
      if (bar) { if (unsub) unsub(); try { cancelAnimationFrame(raf); } catch (e) { /* none */ } stopLoadWatch(); }
      clearTimeout(minTimer);
      clearTimeout(hardCap);
      clearInterval(statusTimer);   /* v2.3.2439 */
      try { document.body.classList.remove('bt-intro-up'); } catch (e) {}   /* v2.3.3025 */
    };
  }, []);

  return (
    <div className={'bt-intro' + (fading ? ' bt-intro--fading' : '')}>
      {/* v2.3.1868: shown only when the clip could not load — the art
          normally carries its own caption and progress bar, so this stands in
          for them rather than sitting on top of them.  Same spinner the
          per-zone loading veil uses, so a player who hits this sees the
          game's own loading language and not a blank hold. */}
      {videoFailed && (
        <div className="bt-intro-fallback">
          <div className="bt-zone-loading-spin" />
          <div className="bt-intro-fallback-text">Loading{waiting ? '…' : '…'}</div>
        </div>
      )}
      <video
        /* v2.3.822: ocean clip (owner art) — the loading screen leads into
           the planned opening beat of the player washing ashore.
           v2.3.823: swapped for the pixel-art underwater reef clip (owner);
           ocean-intro.mp4 and the original brotown-intro.mp4 both live in
           git history.
           v2.3.854: swapped for the owner's painted island vista (the volcano
           island the town sits on), re-encoded muted/no-audio, 900px wide,
           H.264 yuv420p + faststart (~1 MB, was 14.8 MB) so it loads fast on
           iPhone Safari.  loading-reef.mp4 stays in git history.
           v2.3.1220: swapped for the owner's portrait "washed ashore" beach
           clip (400x736, driftwood + shells at sunset), re-encoded muted/
           no-audio + thumbnail stream stripped, H.264 yuv420p + faststart
           (~0.6 MB). It carries its OWN LOADING caption + bar in the art, so
           the JS overlay was dropped.  loading-island.mp4 stays in git
           history.
           v2.3.1347: `loop` removed — the bar is baked into the frames, so
           looping replayed the "loading" fill from empty after it had
           visually completed (owner playtest: "shows it load all the way
           then replays it loading halfway"). The clip now plays once and
           holds its final (bar-full) frame while the asset gate resolves. */
        src={INTRO_CLIP}
        /* v2.3.3025: its shape and its first frame before a byte of it has
           decoded (POSTER, above) */
        poster={POSTER}
        width={400}
        height={736}
        autoPlay
        /* v2.3.7220: nothing in the clip fills any more: it loops (the
           baked clip, ?loadbar=0, still plays once and holds) */
        loop={BAR_ON}
        muted
        playsInline
        preload="auto"
        onEnded={(e) => { if (BAR_ON) return; try { e.target.pause(); } catch (err) {} }}
        /* ═══ v2.3.1868: A BROKEN VIDEO MUST NOT UNLOCK THE ASSET GATE ═══
           Owner: "When I try to continue my character the screen is black" —
           on the Create-Character pop-up's Continue.

           This handler used to read:

             onError={() => { minDoneRef.current = true; readyRef.current = true;
                              beginTransition(); finish(); }}

           `readyRef` is not a timer, it is THE ASSET GATE: it means
           preloadPlayerAssets() has resolved.  Forcing it true on a video
           error told the overlay that assets were ready when nothing had
           loaded, so the loading screen came off instantly and the world was
           revealed with no art in it — a canvas that renders 0% lit.  From
           there the black-screen watchdog struck three times, rebuilt the
           renderer, and reloaded the page; measured on this road, the overlay
           finished 761ms after mounting against a 3000ms floor, which is only
           possible through this line.

           It also breaks the animation-preloading law outright (CLAUDE.md):
           every asset is supposed to be loaded before the intro overlay
           lifts, and the loading screen is explicitly allowed to take longer.
           A decorative clip failing to decode is not a reason to show the
           player an empty world.

           So the error now drops only the MINIMUM DISPLAY TIME — there is no
           point holding a clip that will never play — and hands the decision
           to maybeFinish(), which lifts the overlay when the assets are
           genuinely ready and otherwise holds.  The 20s hardCap above still
           guarantees nobody is trapped here forever. */
        onError={() => {
          minDoneRef.current = true;
          setVideoFailed(true);
          maybeFinishRef.current && maybeFinishRef.current();
        }}
      />
      {/* v2.3.7220: the bar, drawn by the page in the clip's own place
          (its box is the clip's, contained as the video is: game.css
          .bt-ldb-frame), drawn whether or not the clip plays (v2.3.1868) */}
      {BAR_ON && (
        <div className="bt-ldb-frame" aria-hidden="false">
          <div className="bt-ldb-card">
            <div className="bt-ldb" ref={barRef} role="progressbar" aria-label="Loading"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} data-stage="download" data-ldb="1">
              <div className="bt-ldb-words" ref={barWordsRef}>{'LOADING\u2026'}</div>
              <div className="bt-ldb-track"><div className="bt-ldb-segs" /><div className="bt-ldb-rest" ref={barFillRef} /><div className="bt-ldb-pct" ref={barPctRef}>0%</div></div>
              <div className="bt-ldb-mb" ref={barMbRef} />
            </div>
          </div>
        </div>
      )}
      {/* v2.3.2439: the server gate's own words.  Empty while the clip's baked
          caption is all that is needed; appears once the wait is the server's. */}
      {holdMsg && <div className="bt-intro-status" data-intro-status="1">{holdMsg}</div>}
    </div>
  );
};
