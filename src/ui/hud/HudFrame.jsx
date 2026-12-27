/* ═══ v2.3.6930: THE FRAMED HUD (card OG, part 9; `?topbar=1` v2.3.6923's HUD) ═══
 *
 * The owner, 2026-12-01, with one picture: "Use this for the player HUD and
 * just fill the resource bars."  Their steel frame (public/ui/hud/frame.png,
 * cut by tools/art/cut-hudframe.mjs) drawn OVER the face and three fills: the
 * face in its window, HP, MP and EN in its three slots, top to bottom, in the
 * Gear card's colours (VitalBar.jsx's), each fill clipped to its slot's
 * rounded hole and its width the value's share (a transform, on whole half-pixels),
 * its numbers on it (the owner's later word: "Keep the numbers on the bars"; no
 * words or pictures, there is no room).  The name and the level are the plate
 * under your bro now (game/ownPlate.js).  Every place is the picture's own
 * measured hole (src/data/hudFrameArt.js) times the group's scale.
 *
 * ONE BUTTON: a tap opens Bro, as the face did (`click` only, the press
 * stopped: a tap never walks the bro, a computer's click never swings).  A
 * 1.2 s hold opens the owner's Test panel (devDoor.js: it was the top bar's
 * title's).
 *
 * v2.3.6934 (card OG part 14; the owner, 2026-12-01: "Changed my mind on
 * keeping resource bars inside the hud. Connect them all to the right of it
 * and give them more room by lengthening them and making font larger and
 * easier to read"): the frame holds the face alone (face.png, no slots) and
 * the three bars run out to its right in a steel plate cut from the same
 * picture (a 9-slice, its left end under the frame: one piece of steel), as
 * far as the minimap's air (game/topBar.js barsGroup), their numbers bigger.
 * `?barsout=0` the bars back in the frame's slots, as above.
 *
 * v2.3.6946 (card OG part 26; the owner, 2026-12-02: "Shorten HUD resource bar and
 * container areas by 50% lengthwise. Make character portrait not get cut off by
 * container as it currently is and actually appear to lay in layer on top
 * slightly"): the bars and their plate half as long (barsGroup `short`; a
 * number that no longer fits shows the current value, barNumText), and the
 * portrait is drawn OVER the frame, whole (game/topBar.js headBox): its hair
 * lies over the rim, the window's navy stays behind it in the window.
 * `?hudshort=0` v2.3.6934's.
 *
 * NOTHING IS MEASURED: the scale is read from kept sizes (HudBelow.jsx's
 * way); the fills are drawn again only when a value they show moves (a memo
 * on whole pixels), their widths a style, never animated (TRAPS section 42).
 */
import React, { useEffect, useMemo } from 'react';
import { HUD_FRAME, HUD_FRAME_URL, FRAME_VITALS, frameStack, frameBesideLeft, frameScale, slotFillPx } from '@/game/topBar.js';
import { HUD_FACE, HUD_FACE_URL, barsOutLive, barsGroup, barFillPx, groupBesideLeft, groupStack } from '@/game/topBar.js';   /* v2.3.6934 */
import { hudShortLive, barNumText, headBox } from '@/game/topBar.js';   /* v2.3.6946 */
import { headSizeLive, headShare } from '@/game/topBar.js';   /* v2.3.6957: the portrait 15% smaller (card OG part 36) */
import { wheelMiniBox, WHEEL_MINI_PX, PHONE_HUD_H, HUD_TOGGLE_PX, setHudLayout } from '@/ui/wheelMiniSize.js';
import { FOLD_MINUS_URL, FOLD_PLUS_URL } from '@/ui/mobile/dash/foldArrowSwitch.js';
import { isWheelTrialZone } from '@/game/worldTrial.js';
import { ogVitals } from '@/game/ogHud.js';
import { hudScale } from '@/game/bigHud.js';
import { portraitSrc } from '@/ui/mobile/sheet/portraitStore.js';
import { VITAL_FILL } from '@/ui/mobile/sheet/VitalBar.jsx';
import { toDisplayHp } from '@/data/gameSystems.js';
import { dashboardPanelBus } from '@/ui/mobile/dashboardPanelBus.js';
import { SAY } from '@/data/say/charHud.js';
import { say } from '@/game/say.js';
import { bigHudOn } from '@/game/bigHud.js';
import { usePadWidth } from '@/ui/panels/padSpot.js';
import { canvasCssW, canvasCssH } from '@/game/renderRes.js';
import { playVw, winVh } from '@/ui/mobile/playViewport.js';
import { fineInput, phoneScreen } from '@/game/deviceProfile.js';   /* v2.3.7320: + phoneScreen (the cap by device) */
import { devHold } from './devDoor.js';
import { crispHeadOn, CRISP_HEAD_PX } from '@/game/crispHead.js';   /* v2.3.6959: the crisp head (card OG part 38) */
import { hudFlushLive, HUD_FLUSH_ATTR } from '@/game/hudCorner.js';   /* v2.3.6950: hard in the corner (`?hudflush=0` the 8 px) */
import { hudRingLive, ringGroup, phoneRingGroup } from '@/game/topBar.js';
import { RingHud } from './RingHud.jsx';
import { sw } from '@/game/switches.js';
/* v2.3.7320 (card HUDC PR 1; the menu review's row 75, the owner's 2026-12-16 request): the ring group capped
   about 240 x 84 sideways and 300 x 104 on a tablet, its box kept for the cards under it (`?hudcap=0` today's) */
import { hudCapK, cappedK, hudToggleSide, hudFoldTab, hudFrameBoxSet, hudFrameBoxClear } from '@/game/hudCap.js';
import './hudArt.css';

const F = HUD_FRAME;
const CRISP_PX = CRISP_HEAD_PX;   /* v2.3.6959: the crisp head's side (characterPortrait.js HEAD_CROP 96 x 3) */
const devRatio = () => { try { return (typeof window !== 'undefined' && window.devicePixelRatio) || 1; } catch (e) { return 1; } };
const px = (n, k) => Math.round(n * k * 100) / 100 + 'px';

/* the scale: HudBelow.jsx's way, for THIS group */
function scaleNow(out) {
  const short = winVh() <= 480;   /* hudArt.css's own media query, max-height 480 */
  const col = playVw();
  const cw = canvasCssW();
  const worldW = cw > 0 && cw < col ? cw : col;
  const worldL = Math.max(0, (col - worldW) / 2);
  const big = bigHudOn() && !fineInput()
    ? frameScale({ worldW, worldL, short, worldH: canvasCssH(), on: true, h: out ? HUD_FACE.H : HUD_FRAME.H }, hudScale)
    : null;
  /* v2.3.6934: the room from the HUD's left to the minimap's air (bigHud.js hudScale's own sum; kept sizes, never measured) */
  const avail = worldW > 0 ? worldL + worldW - wheelMiniBox() - 16 : Infinity;
  return { k: big ? big.k : (short ? 0.92 : 1), big: !!big, short, avail, worldW };
}

/* QA only: what the HUD shows and where, for mp-hudframe */
let _seen = null;
function publish(o) {
  _seen = o;
  try { if (typeof window !== 'undefined') window.__btHudFrame = () => (_seen ? { ..._seen, fills: _seen.fills.map((f) => ({ ...f })) } : null); } catch (e) { /* QA only */ }
}

/* the three fills: drawn again only when a whole pixel of one moves */
const Fills = React.memo(function Fills({ fills, k }) {
  return fills.map((f, i) => {
    const s = F.SLOTS[i];
    return (
      <span key={f.kind} className="bt-hudframe__slot" data-hudframe-vital={f.kind} data-vital-cur={f.cur} data-vital-max={f.max}
        style={{ left: px(s.x, k), top: px(s.y, k), width: px(s.w, k), height: px(s.h, k), borderRadius: px(s.h / 2, k) }}>
        <span className="bt-hudframe__fill" style={{ transform: 'scaleX(' + (s.w * k > 0 ? Math.round(f.w / (s.w * k) * 1000) / 1000 : 0) + ')', background: VITAL_FILL[f.kind] }} />
      </span>
    );
  });
}, (a, b) => a.k === b.k && a.fkey === b.fkey);

/* v2.3.6930: the owner, 04:45 UTC 2026-12-01, told the bars would be plain fills: "Keep the numbers on the
   bars".  Each slot's "448/448", centred on it, OVER the steel (a slot is 6-7 px tall at scale 1, so the
   number is a little taller than its hole: never clipped by it), white on a dark edge.  The words HP / MP /
   EN and the pictures would crowd the numbers at this size: the numbers win, the colours say which is which.
   Drawn again only when a number moves. */
const Nums = React.memo(function Nums({ fills, k }) {
  return fills.map((f, i) => {
    const s = F.SLOTS[i];
    const fs = Math.max(8, Math.round(s.h * k * 1.3 * 10) / 10);
    return (
      <span key={f.kind} className="bt-hudframe__num" data-hudframe-num={f.kind}
        style={{ left: px(s.x, k), top: px(s.y + s.h / 2, k), width: px(s.w, k), fontSize: fs + 'px', lineHeight: fs + 'px', marginTop: (-fs / 2) + 'px' }}>{f.cur}/{f.max}</span>
    );
  });
}, (a, b) => a.k === b.k && a.nkey === b.nkey);

/* v2.3.6934: the three long bars in their plate (barsGroup's places), each a trough with a silver rim,
   its fill a transform (never animated: TRAPS section 42), its numbers on it, bigger.  Drawn again only
   when a whole half-pixel of a fill or a number moves, or the group's size does. */
const Bars = React.memo(function Bars({ g, fills, nums }) {
  const P = g.plate;
  return (
    <>
      <span className="bt-hudframe__plate" data-hudframe-plate="1" style={P.clip
        /* v2.3.6957: under a smaller face the plate's tucked end is bare: rounded off as the face's corner */
        ? { left: P.x + 'px', top: 0, width: P.w + 'px', height: P.h + 'px', clipPath: P.clip, WebkitClipPath: P.clip }
        : { left: P.x + 'px', top: 0, width: P.w + 'px', height: P.h + 'px' }}>
        <span className="bt-hudframe__floor" style={{ top: P.floor.t + 'px', right: P.floor.r + 'px', bottom: P.floor.b + 'px', borderRadius: '0 ' + P.floor.rad + 'px ' + P.floor.rad + 'px 0' }} />
        <span className="bt-hudframe__steel"
          style={{ borderWidth: P.edge + 'px ' + P.edge + 'px ' + P.edge + 'px 0', borderImageSource: 'url(' + HUD_FACE_URL + ')', borderImageSlice: String(HUD_FACE.SLICE) }} />
      </span>
      {fills.map((f, i) => {
        const b = g.bars[i];
        const sx = b.w > 0 ? Math.round(f.w / b.w * 1000) / 1000 : 0;
        return (
          <span key={f.kind} className="bt-hudframe__bar" data-hudframe-vital={f.kind} data-vital-cur={f.cur} data-vital-max={f.max}
            style={{ left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', borderRadius: b.h / 2 + 'px' }}>
            <span className="bt-hudframe__fill" style={{ transform: 'scaleX(' + sx + ')', background: VITAL_FILL[f.kind] }} />
          </span>
        );
      })}
      {nums ? fills.map((f, i) => {
        const b = g.bars[i];
        return (
          <span key={f.kind} className="bt-hudframe__num bt-hudframe__num--out" data-hudframe-num={f.kind}
            style={{ left: b.x + 'px', top: b.y + b.h / 2 + 'px', width: b.w + 'px', fontSize: g.fs + 'px', lineHeight: g.fs + 'px', marginTop: (-g.fs / 2) + 'px' }}>{g.short ? barNumText(f.cur, f.max, b.w, g.fs) : f.cur + '/' + f.max}</span>
        );
      }) : null}
    </>
  );
}, (a, b) => a.gkey === b.gkey && a.fkey === b.fkey && a.nkey === b.nkey && a.nums === b.nums);

export default function HudFrame({ live, rpg, hud }) {
  useEffect(() => () => {
    _seen = null;
    try { if (typeof window !== 'undefined') delete window.__btHudFrame; } catch (e) { /* QA only */ }
  }, []);
  usePadWidth();   /* redrawn when the world's width moves (a turn, a fold: told, never measured) */
  const hold = useMemo(() => devHold(), []);
  useEffect(() => hold.stop, [hold]);
  const out = barsOutLive();   /* v2.3.6934: the bars to the right (`?barsout=0` in the frame) */
  const ring = hudRingLive();
  /* v2.3.7320: the cap by device (a phone's screen and a mouse are kept answers; the short window is scaleNow's),
     the ring group's scale lowered to it before anything is laid out (the older looks keep theirs) */
  const sc0 = scaleNow(out);
  const cap = ring ? hudCapK({ on: !sw('hudcap'), fine: fineInput(), phone: phoneScreen(), short: sc0.short }) : { k: Infinity, kind: '' };
  const sc = ring && cap.kind ? { ...sc0, k: cappedK(sc0.k, cap) } : sc0;
  /* the cap LOWERED the scale (not merely "a cap exists here", the audit's finding 3): under `?bighud=0` sideways
     (0.92) or a scale already under it, the look and its button are today's */
  const capped = !!cap.kind && sc.k < sc0.k;
  const shortOn = hudShortLive();   /* v2.3.6946: half as long, the face on top (`?hudshort=0` v2.3.6934's) */
  /* v2.3.6957 (card OG part 36; the owner, 2026-12-02: "Shrink the portrait of character in HUD by about 15%"):
     the face's frame and the head at 0.85, the bars as they were (`?headsize=0` today's) */
  /* v2.3.7240: one footprint for the button, the status chips and QA. Keep
     geometry stable while the game changes a value or the portrait. */
  const [minimized, setMinimized] = React.useState(false);
  /* v2.3.7528: detached HUD by default; ?hudjoin=1 keeps v2.3.7244.
     Only the upright phone's full map meets the portrait when enabled.
     Side panels, desktop and the smaller indoor map keep their own fit. */
  const flush = hudFlushLive();
  const joinedWidth = sw('hudjoin') && ring && flush && sc.big && !sc.short && sc.worldW >= 300 && sc.worldW <= 540
    && sc.worldW < winVh() && isWheelTrialZone(live?.currentZone) ? Math.round(sc.worldW) - WHEEL_MINI_PX : 0;
  React.useLayoutEffect(() => {
    setHudLayout(joinedWidth, minimized);
    document.documentElement.toggleAttribute('data-hud-minimized', minimized);
    return () => {
      setHudLayout(0);
      document.documentElement.removeAttribute('data-hud-minimized');
    };
  }, [joinedWidth, minimized]);
  const { g, head, fk, W } = useMemo(() => {
    if (joinedWidth) {
      const g = phoneRingGroup(joinedWidth, PHONE_HUD_H);
      return { g, head: g.head, fk: g.fk };
    }
    const g0 = out ? barsGroup({ k: sc.k, avail: sc.avail, short: shortOn, head: headShare(headSizeLive()) }) : null;
    if (ring && g0) {
      const g = ringGroup(g0);
      return { g, head: g.head, fk: g.fk };
    }
    const g = g0 ? { ...g0, short: shortOn } : null;
    const W = g ? HUD_FACE.WINDOW : F.WINDOW;
    const fk = g ? g.fk : sc.k;
    const head = shortOn ? headBox(fk, W) : null;
    return { g, head, fk, W };
  }, [out, shortOn, ring, sc.k, sc.avail, joinedWidth]);
  const k = g ? g.k : sc.k;
  const box = minimized ? { w: HUD_TOGGLE_PX, h: HUD_TOGGLE_PX } : g;
  /* v2.3.7320 (the audit of PR 1): under the cap the minimize button hangs as a tab under the frame's lower-left
     corner, its 44 px hit area from the rim under the portrait's circle down over the world (hudCap.js
     hudFoldTab): no part of the face is the button's, so a tap on the bro opens Bro.  What it hangs below the
     frame is counted in the stack under the HUD, --bt-hudframe-bottom and the kept box. */
  const tab = capped && !minimized && !joinedWidth && g && g.ring
    ? hudFoldTab({ h: g.h, faceBottom: g.ring.y + g.ring.size, k: g.k }) : null;
  const stackPx = box ? groupStack(tab ? { ...box, h: tab.foot } : box) : frameStack(k);
  const frameW = box ? box.w : Math.round(F.W * k * 100) / 100, frameH = box ? box.h : Math.round(F.H * k * 100) / 100;   /* v2.3.7320 */
  const over = tab ? tab.over : 0;
  const besideLeft = sc.short ? (box ? groupBesideLeft(box) : frameBesideLeft(k)) : null;
  useEffect(() => {
    /* the stack under the HUD moves down under it; sideways the status chips
       and the party chip stand beside it (game.css html[data-oghud="1"], the
       same rule as v2.3.6923's group): a write, never a read */
    let st = null;
    try { st = document.documentElement.style; } catch (e) { return undefined; }
    try { document.documentElement.setAttribute('data-oghud', '1'); } catch (e) { /* no page */ }
    st.setProperty('--bt-charhud-h', stackPx + 'px');
    /* v2.3.7320: the frame's own height, for hudArt.css's --bt-hudframe-bottom (the one value a card under it reads) */
    st.setProperty('--bt-hudframe-h', frameH + 'px');
    st.setProperty('--bt-hudframe-over', over + 'px');   /* the minimize tab under the capped frame */
    if (besideLeft) st.setProperty('--bt-party-left', besideLeft + 'px'); else st.removeProperty('--bt-party-left');
    return () => {
      try { st.removeProperty('--bt-charhud-h'); st.removeProperty('--bt-hudframe-h'); st.removeProperty('--bt-hudframe-over'); st.removeProperty('--bt-party-left'); document.documentElement.removeAttribute('data-oghud'); } catch (e) { /* no page */ }
    };
  }, [stackPx, besideLeft, frameH, over]);
  /* v2.3.7320: the kept box (HudFrame's own numbers, never measured), told on a change only */
  useEffect(() => { hudFrameBoxSet({ w: frameW, h: frameH, over, minimized, kind: cap.kind }); }, [frameW, frameH, over, minimized, cap.kind]);
  useEffect(() => () => { hudFrameBoxClear(); }, []);
  /* v2.3.6950 (card OG part 30): the HUD hard in the screen's corner, its backing
     under the notch (hudArt.css html[data-hudflush="1"]; game/hudCorner.js) */
  useEffect(() => {
    if (!flush) return undefined;
    try { document.documentElement.setAttribute(HUD_FLUSH_ATTR, '1'); } catch (e) { return undefined; }
    return () => { try { document.documentElement.removeAttribute(HUD_FLUSH_ATTR); } catch (e) { /* no page */ } };
  }, [flush]);

  const stop = (e) => e.stopPropagation();
  const label = say(SAY, minimized ? 'charHud.expand' : 'charHud.minimize');
  /* The minus occupies the left end of the place row. On the separate
     frame it sits on the outer rim, clear of the centre of the face.
     Keep the button outside Bro so neither a tap nor a hold reaches it. */
  /* v2.3.7320: under the cap the group is 84 tall: the button keeps a finger's 44, not half of it (review row 75),
     and hangs BELOW the frame as a tab (`tab`, above), the minus about 15 px on it, so it is outside Bro as this
     rule says (the first cut's 44 inside the 84 px corner covered the face's centre: the audit) */
  const side = minimized || joinedWidth ? HUD_TOGGLE_PX : hudToggleSide(g?.h || 72, capped);
  const toggle = ring ? (
    <button key="hud-fold" type="button" className="bt-hudart bt-hud-fold" data-hud-fold=""
      data-hud-fold-tab={tab ? '1' : undefined}
      data-charhud-box={minimized ? '1' : undefined} aria-expanded={!minimized} aria-label={label} title={label}
      style={{ width: side, height: side, marginTop: minimized ? 0 : tab ? tab.top : g.h - side }}
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop}
      onClick={(e) => { stop(e); hold.stop(); setMinimized((v) => !v); }}>
      {tab ? (
        <span className="bt-hud-fold__tab" style={{ marginTop: Math.max(0, tab.lip - 1), padding: Math.round(3 * k * 10) / 10 + 'px ' + Math.round(6 * k * 10) / 10 + 'px' }}>
          <img src={FOLD_MINUS_URL} alt="" draggable={false} style={{ width: tab.img, height: tab.img }} />
        </span>
      ) : <img src={minimized ? FOLD_PLUS_URL : FOLD_MINUS_URL} alt="" draggable={false} />}
    </button>
  ) : null;
  if (minimized) {
    publish({ minimized, w: side, h: side, stack: stackPx, beside: besideLeft, cap: cap.kind, fills: [] });
    return <>{toggle}</>;
  }

  const vit = ogVitals(rpg, toDisplayHp);
  const fills = FRAME_VITALS.map((kind, i) => {
    const v = vit ? vit.find((b) => b.kind === kind) : null;
    const frac = v ? v.frac : 0;
    return { kind, cur: v ? v.cur : 0, max: v ? v.max : 0, frac, w: g ? barFillPx(g.bars[i], frac) : slotFillPx(F.SLOTS[i], frac, k) };
  });
  const fkey = fills.map((f) => f.w).join(',');
  /* v2.3.6959 (card OG part 38): the crisp head (288 px, characterPortrait.js) drawn pixelated where the screen
     shows it at least that many device pixels (a 390-430 iPhone: 265-310), so its last stretch keeps hard edges;
     smaller (a computer's 1x or 2x) the browser's smooth shrink.  The ratio is a kept number, never a measure. */
  const crisp = !!head && crispHeadOn() && head.w * devRatio() >= CRISP_PX * 0.9;
  const nkey = fills.map((f) => f.cur + '/' + f.max).join(',');
  const gkey = g && !g.ring ? [g.w, g.h, g.fs, g.short ? 1 : 0, g.plate.x, g.plate.clip].join(',') : '';   /* v2.3.6957: + the plate's tuck and its round end */
  publish({ k, ring, big: sc.big, out, flush, cap: cap.kind, capped, capK: Number.isFinite(cap.k) ? cap.k : null, kGrown: sc0.k, toggle: side, tab: tab ? { ...tab } : null, w: g ? g.w : Math.round(F.W * k * 100) / 100, h: g ? g.h : Math.round(F.H * k * 100) / 100, stack: stackPx, beside: besideLeft,
    bars: g ? g.bars.map((b) => ({ ...b })) : null, fs: g ? g.fs : null, short: shortOn, kIn: sc.k, avail: Number.isFinite(sc.avail) ? sc.avail : null, head: head ? { x: head.x, y: head.y, w: head.w, over: head.over, crisp } : null, fk, faceW: g ? g.faceW : null, faceH: g ? g.faceH : null,
    fills: fills.map((f) => ({ kind: f.kind, cur: f.cur, max: f.max, frac: Math.round(f.frac * 1000) / 1000, w: f.w })) });

  const openBro = (e) => {
    e.stopPropagation();
    if (hold.held()) return;   /* the release after a hold that opened the Test panel */
    try { dashboardPanelBus.open('hero'); } catch (e2) { /* the dashboard not mounted yet */ }
  };
  const frame = (
    <div
      className="bt-hudart bt-hudframe"
      style={{ '--ha-k': String(k), width: g ? g.w + 'px' : px(F.W, k), height: g ? g.h + 'px' : px(F.H, k) }}
      data-hudframe-out={out ? '1' : '0'}
      data-hud-joined={joinedWidth ? '1' : undefined}
      data-charhud-box="1"
      data-hudframe="1"
      data-dev-door="1"
      data-charhud-level={hud.ready ? hud.level : ''}
      role="button"
      title={say(SAY, 'charHud.open')}
      aria-label={say(SAY, 'charHud.aria', { name: hud.name, n: hud.ready ? hud.level : '' })}
      onPointerDown={(e) => { stop(e); hold.onPointerDown(e); }}
      onPointerMove={hold.onPointerMove}
      onPointerUp={hold.onPointerUp}
      onPointerLeave={hold.onPointerLeave}
      onPointerCancel={hold.onPointerCancel}
      onTouchMove={hold.onTouchMove}
      onTouchEnd={hold.onTouchEnd}
      onTouchCancel={hold.onTouchCancel}
      onContextMenu={hold.onContextMenu}
      onMouseDown={stop}
      onClick={openBro}
    >
      {g && g.ring ? (
        <RingHud g={g} src={portraitSrc(live)} crisp={crisp} fills={fills} fkey={fkey} nkey={nkey} nums={!!vit} />
      ) : (
        <>
          {/* v2.3.6934: the plate first, so its left end lies under the face and the frame */}
          {g ? <Bars g={g} gkey={gkey} fills={fills} fkey={fkey} nkey={nkey} nums={!!vit} /> : null}
          <span className="bt-hudframe__window" data-hudframe-face="1"
            style={{ left: px(W.x, fk), top: px(W.y, fk), width: px(W.w, fk), height: px(W.h, fk), borderRadius: px(W.r, fk) }}>
            {head ? null : <img src={portraitSrc(live)} alt="" draggable={false} />}
          </span>
          {g ? null : <Fills fills={fills} fkey={fkey} k={k} />}
          {g
            ? <img className="bt-hudframe__pic" src={HUD_FACE_URL} alt="" draggable={false} style={{ width: g.faceW + 'px', height: g.faceH + 'px' }} />
            : <img className="bt-hudframe__pic" src={HUD_FRAME_URL} alt="" draggable={false} />}
          {vit && !g ? <Nums fills={fills} nkey={nkey} k={k} /> : null}
          {/* v2.3.6946: the face last, over the frame's rim (its picture's own see-through pixels show the steel) */}
          {head ? <img className={crisp ? 'bt-hudframe__head bt-hudframe__head--crisp' : 'bt-hudframe__head'} data-hudframe-head="1" data-hudframe-crisp={crisp ? '1' : '0'} src={portraitSrc(live)} alt="" draggable={false}
            style={{ left: head.x + 'px', top: head.y + 'px', width: head.w + 'px', height: head.h + 'px', clipPath: head.clip, WebkitClipPath: head.clip }} /> : null}
        </>
      )}
    </div>
  );
  return <>{frame}{toggle}</>;
}
