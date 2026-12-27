/* ═══ v2.3.6923: DISPLAYS A TAP TAKES AWAY, AND THE BELL THAT BRINGS THEM BACK (card OG, PR 2; `?tapaway=0` none) ═══
 *
 * The owner, 2026-11-29, shown the former dashboard: "Make on screen displays
 * like party count, quests, fully removable by tapping (can bring back in
 * alerts button notification bell - put it below minimap)".
 *
 *   - useTapAway(id): is this display hidden on this phone now?  (redrawn on
 *     a change of the list only: game/ogHud.js onHiddenChange).  Under the
 *     new frame, or `?tapaway=0`, never.
 *   - HideX: the small x a display wears; a tap hides it, remembered on the
 *     phone (ogHud.js HIDDEN_KEY).  A 28 px box (the party chip is 32 tall):
 *     it stops the press, so a tap never walks the bro or swings.
 *   - AlertsBell: the bell under the minimap (WorldMapOverlay.jsx places it
 *     off the minimap's kept box: ogHud.js bellBox, nothing measured).  Its
 *     number is today's unread chat count (notifBus, the one More shows).  A
 *     tap opens its window (sideways, with no room under the minimap, the
 *     bell stands at its left and the window beside it: ogHud.js bellBox): each display with Show / Hide, the World Chat
 *     feed's own switch (notifBus.setShut, today's "Show on screen") and All
 *     notifications (today's page, More -> Notifications).  Its x takes
 *     `data-esc` (Escape closes it on a computer).  It hides under any window
 *     as the old bell did (modalGuardBus, v2.3.3407), and redraws on the chat
 *     log's, the feed's and the list's changes only, never on a clock.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TAP_AWAY, isHidden, hiddenNow, setDisplayHidden, onHiddenChange, tapAwayLive, bellBox, bellMark, bellWindowAt, zoomBtnBox, zoomMenuBox } from '@/game/ogHud.js';
import { currentViewOut, setViewOut, renderDpr } from '@/game/renderRes.js';
import { VIEW_CAP } from '@/game/viewCap.js';
import { winVw, winVh } from '@/ui/mobile/playViewport.js';
import { ui2FrameOn } from '@/ui/mobile/ui2Frame.js';
import { notifBus, notifUnread } from '@/ui/mobile/notifBus.js';
import { chatLogBus } from '@/ui/mobile/chatLogBus.js';
import { chromeSilenced, onGuardChange } from '@/ui/mobile/modalGuardBus.js';
import { dashboardPanelBus } from '@/ui/mobile/dashboardPanelBus.js';
import { swallowTapClick } from '@/ui/swallowTapClick.js';
import { SAY } from '@/data/say/ogHud.js';
import { say } from '@/game/say.js';
import { sideBellBox } from '@/game/sidePanels.js';   /* v2.3.7117: the bell in the sideways phone's right panel (card OG part 43) */
import { useSidePanels } from '@/ui/mobile/useSidePanels.js';

/** Is the tap-away on in this look (the former look, `?tapaway` not thrown)? */
export function tapAwayOn() { return tapAwayLive(ui2FrameOn()); }

/** Is display `id` hidden now (false whenever the tap-away is off)? */
export function useTapAway(id) {
  const on = tapAwayOn();
  const [, setTick] = useState(0);
  useEffect(() => (on ? onHiddenChange(() => setTick((n) => n + 1)) : undefined), [on]);
  return on && isHidden(id);
}

const stop = (e) => e.stopPropagation();

/** The x a display wears (null with the tap-away off); `at` places it
 *  (inside a display's own box: just right of it, XAT_RIGHT). */
export const XAT_RIGHT = Object.freeze({ position: 'absolute', left: '100%', top: 1, marginLeft: 2 });
export function HideX({ id, at }) {
  if (!tapAwayOn()) return null;
  const hide = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setDisplayHidden(id, true);
  };
  return (
    <button type="button" data-hide-display={id}
      aria-label={say(SAY, 'ogHud.hide', { what: say(SAY, id === 'quests' ? 'ogHud.quests' : 'ogHud.party') })}
      title={say(SAY, 'ogHud.hide', { what: say(SAY, id === 'quests' ? 'ogHud.quests' : 'ogHud.party') })}
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop} onClick={hide}
      style={{ flex: 'none', width: 28, height: 28, padding: 0, margin: 0, border: 0, background: 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation',
        pointerEvents: 'auto', ...(at || null) }}>
      <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(17,25,29,.9)', border: '1px solid rgba(238,242,235,.35)', color: '#E5EDE9' }}>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </span>
    </button>
  );
}

/** A display and its x side by side, at the display's place (`at`: its
 *  position style).  The display's own box keeps every look; only its place
 *  moves to the pair's.  With the tap-away off: the display as it was. */
export function withHideX(id, el, at) {
  if (!tapAwayOn() || !el) return el;
  return React.createElement('div', {
    'data-tap-away': id,
    style: { position: 'absolute', top: at.top, left: at.left, zIndex: at.zIndex, display: 'flex', alignItems: 'flex-start', gap: 2, pointerEvents: 'none' },
  }, React.createElement('div', { style: { position: 'relative', pointerEvents: 'auto' } }, el), React.createElement(HideX, { id }));
}

function BellIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2.5a1.6 1.6 0 0 1 1.6 1.6v.6a6.2 6.2 0 0 1 4.6 6v3.8l1.9 2.6a.9.9 0 0 1-.7 1.4H4.6a.9.9 0 0 1-.7-1.4l1.9-2.6v-3.8a6.2 6.2 0 0 1 4.6-6v-.6A1.6 1.6 0 0 1 12 2.5zM9.6 19.6h4.8a2.4 2.4 0 0 1-4.8 0z" />
    </svg>
  );
}

const BTN = { minWidth: 64, height: 36, padding: '0 12px', borderRadius: 10, border: '1px solid rgba(238,242,235,.24)',
  background: '#2B3940', color: '#F7F2E7', fontSize: 13, fontWeight: 700, cursor: 'pointer', touchAction: 'manipulation' };

function BellWindow({ box, onClose, getS }) {
  const [, setTick] = useState(0);
  useEffect(() => notifBus.subscribe(() => setTick((n) => n + 1)), []);
  const hidden = hiddenNow();
  const unread = notifUnread(getS());
  const row = (key, label, shown, toggle) => (
    <div key={key} data-bell-row={key} data-bell-shown={shown ? '1' : '0'}
      style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700, color: '#F7F2E7' }}>{label}</span>
      <button type="button" data-bell-toggle={key} onClick={(e) => { e.stopPropagation(); toggle(); }}
        style={{ ...BTN, background: shown ? '#2B3940' : '#8A6A2E', color: shown ? '#F7F2E7' : '#FFF6E0' }}>
        {shown ? say(SAY, 'ogHud.hideBtn') : say(SAY, 'ogHud.show')}
      </button>
    </div>
  );
  const at = bellWindowAt(box, winVh());
  return (
    <div data-bell-window="1" role="dialog" aria-label={say(SAY, 'ogHud.title')}
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop} onClick={stop}
      style={{ position: 'fixed', left: at.left, top: at.top, width: at.w, maxHeight: at.maxH, overflowY: 'auto', zIndex: 60, boxSizing: 'border-box',
        padding: '8px 12px 10px', borderRadius: 12, border: '1px solid rgba(238,242,235,.24)',
        background: 'linear-gradient(180deg, rgba(35,48,57,.97), rgba(17,25,29,.97))', boxShadow: '0 14px 30px rgba(4,7,9,.45)',
        touchAction: 'pan-y', fontFamily: "'Source Sans 3', sans-serif" }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 2 }}>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: '#EAC675', letterSpacing: '.04em' }}>{say(SAY, 'ogHud.title')}</span>
        <button type="button" data-esc="" data-bell-close="1" aria-label={say(SAY, 'ogHud.close')} title={say(SAY, 'ogHud.close')}
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          style={{ width: 44, height: 44, marginRight: -10, padding: 0, border: 0, background: 'transparent', color: '#E5EDE9', fontSize: 20, cursor: 'pointer', touchAction: 'manipulation' }}>✕</button>
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'rgba(238,242,235,.6)' }}>{say(SAY, 'ogHud.onScreen')}</div>
      {TAP_AWAY.map((id) => row(id, say(SAY, id === 'quests' ? 'ogHud.rowQuests' : 'ogHud.rowParty'), hidden.indexOf(id) < 0, () => setDisplayHidden(id, hidden.indexOf(id) < 0)))}
      {row('chat', say(SAY, 'ogHud.rowChat'), !notifBus.shut, () => notifBus.setShut(!notifBus.shut))}
      <div style={{ fontSize: 11, color: 'rgba(238,242,235,.6)', margin: '2px 0 8px' }}>{say(SAY, 'ogHud.howHide')}</div>
      <button type="button" data-bell-all="1"
        onClick={(e) => { e.stopPropagation(); onClose(); try { dashboardPanelBus.open('more'); dashboardPanelBus.push('notifications'); } catch (e2) { /* the band not mounted yet */ } }}
        style={{ ...BTN, width: '100%', height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <span>{say(SAY, 'ogHud.notifications')}</span>
        {unread > 0 ? <span data-bell-all-new={unread} style={{ color: '#EAC675' }}>{say(SAY, 'ogHud.notifNew', { n: unread })}</span> : null}
      </button>
    </div>
  );
}

/** The bell under the minimap (`mini`, `plate`: the minimap's kept boxes;
 *  `stateRef` the game's state, handed in: its chat log's unread count). */
export function AlertsBell({ mini, plate, stateRef }) {
  const getS = () => (stateRef && stateRef.current) || null;
  const on = tapAwayOn();
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const sp = useSidePanels();   /* v2.3.7117: sideways with the side panels, the bell is the right panel's (card OG part 43) */
  useEffect(() => {
    if (!on) return undefined;
    const bump = () => setTick((n) => n + 1);
    const offs = [chatLogBus.subscribe(bump), notifBus.subscribe(bump), onHiddenChange(bump), onGuardChange(bump)];
    return () => { for (const f of offs) { try { f(); } catch (e) { /* gone */ } } };
  }, [on]);
  /* QA only: the bell's place and number, for mp-oghud */
  const box = on ? (sp.shown && sideBellBox(sp.box)) || bellBox(mini, plate, winVh() <= 480) : null;   /* sideways beside it (hudArt.css's own short screen); v2.3.7117: in the right side panel's head while it shows */
  const n = box ? bellMark(notifUnread(getS())) : 0;
  useEffect(() => {
    try { window.__btBell = () => (box ? { ...box, n, open } : null); } catch (e) { /* QA only */ }
    return () => { try { delete window.__btBell; } catch (e) { /* QA only */ } };
  });
  if (!box || chromeSilenced()) return null;
  const tap = (e) => {
    e.stopPropagation();
    swallowTapClick(e);
    setOpen((v) => !v);
  };
  return createPortal(
    <>
      <button type="button" data-alerts-bell="1" data-bell-n={n}
        aria-label={n > 0 ? say(SAY, 'ogHud.bellUnread', { n }) : say(SAY, 'ogHud.bell')} title={say(SAY, 'ogHud.bell')}
        aria-expanded={open ? 'true' : 'false'}
        onPointerDown={stop} onTouchStart={stop} onPointerUp={tap} onClick={(e) => { if (e.detail === 0) tap(e); }}
        style={{ position: 'fixed', left: box.left, top: box.top, width: box.size, height: box.size, zIndex: 44,
          borderRadius: '50%', border: '2px solid rgba(232,197,135,.9)', background: 'rgba(37,33,27,.82)', color: '#e7c587',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer', touchAction: 'manipulation' }}>
        <BellIcon />
        {n > 0 ? (
          <span data-bell-badge={n} style={{ position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, padding: '0 4px', boxSizing: 'border-box',
            borderRadius: 9, background: '#D95C54', color: '#FFFFFF', fontSize: 11, fontWeight: 800, lineHeight: '18px', textAlign: 'center',
            fontVariantNumeric: 'tabular-nums', pointerEvents: 'none' }}>{n > 99 ? '99+' : n}</span>
        ) : null}
      </button>
      {open ? <BellWindow box={box} getS={getS} onClose={() => setOpen(false)} /> : null}
    </>,
    document.body,
  );
}

/** v2.3.7528: quick mobile camera presets, same persisted world zoom. */
const VIEWS = [
  [VIEW_CAP.ZOOM_IN, say(SAY, 'ogHud.zoomClose')],
  [VIEW_CAP.ZOOM_NORMAL, say(SAY, 'ogHud.zoomNormal')],
  [VIEW_CAP.ZOOM_OUT, say(SAY, 'ogHud.zoomWide')],
];
export function ZoomToggleButton({ mini, plate }) {
  const [zoom, setZoom] = useState(() => currentViewOut());
  const [open, setOpen] = useState(false);
  const [, setGuardTick] = useState(0);
  const anim = useRef(null);
  const sp = useSidePanels();
  useEffect(() => onGuardChange(() => setGuardTick((n) => n + 1)), []);
  useEffect(() => () => {
    if (anim.current) {
      cancelAnimationFrame(anim.current.frame);
      setViewOut(anim.current.target, false);
    }
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!e.target?.closest?.('[data-zoom-toggle], [data-zoom-preset-menu]')) setOpen(false);
    };
    const escape = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const short = winVh() <= 480;
  const bell = tapAwayOn() ? ((sp.shown && sideBellBox(sp.box)) || bellBox(mini, plate, short)) : null;
  const box = zoomBtnBox(mini, plate, short, bell);
  const hidden = !box || chromeSilenced();
  useEffect(() => { if (hidden) setOpen(false); }, [hidden]);
  if (hidden) return null;
  const label = say(SAY, 'ogHud.view');
  const menu = zoomMenuBox(box, winVw(), winVh(), short);
  const tap = (e) => {
    e.stopPropagation();
    swallowTapClick(e);
    setZoom(anim.current?.target ?? currentViewOut());
    setOpen((v) => !v);
  };
  const choose = (e, target) => {
    e.stopPropagation();
    swallowTapClick(e);
    if (anim.current) cancelAnimationFrame(anim.current.frame);
    anim.current = null;
    const from = currentViewOut();
    const dpr = renderDpr();
    setZoom(setViewOut(target));
    setOpen(false);
    // Never resize the canvas repeatedly during a transition, or animate
    // for reduced-motion players. Persist once, then interpolate the live
    // multiplier shared by aim, rendering and the world viewport.
    if (from === target || Math.abs(renderDpr() - dpr) > 1e-6 ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
    setViewOut(from, false);
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 180));
      setViewOut(t === 1 ? target : from + (target - from) * t * t * (3 - 2 * t), false);
      anim.current = t < 1 ? { frame: requestAnimationFrame(tick), target } : null;
    };
    anim.current = { frame: requestAnimationFrame(tick), target };
  };
  return createPortal(
    <>
      <button type="button" data-zoom-toggle="picker" data-zoom-val={String(zoom)}
        aria-label={label} title={say(SAY, 'ogHud.viewChoice')} aria-expanded={open}
        onPointerDown={stop} onTouchStart={stop} onPointerUp={tap}
        onClick={(e) => { if (e.detail === 0) tap(e); }}
        style={{
          ...BTN, position: 'fixed', left: box.left, top: box.top, width: box.size, height: box.size,
          minWidth: 0, padding: 0, zIndex: 44, borderRadius: 12, border: '1.5px solid rgba(232,197,135,.9)',
          background: 'rgba(37,33,27,.92)', color: '#ffe4a6', fontSize: 13,
          boxShadow: '0 1px 4px rgba(0,0,0,.55)',
        }}>
        {label}
      </button>
      {open && <div data-zoom-preset-menu="1" role="group" aria-label={say(SAY, 'ogHud.viewChoice')}
        onPointerDown={stop} onTouchStart={stop} onMouseDown={stop} onClick={stop}
        style={{
          position: 'fixed', left: menu.left, top: menu.top, width: menu.w, height: menu.h, zIndex: 60,
          boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 3, padding: 4, background: '#1b262d', border: '1px solid #a48e61', borderRadius: 12,
          boxShadow: '0 4px 16px #0008',
        }}>
        {VIEWS.map(([target, name]) => {
          const selected = Math.abs(zoom - target) < 1e-6;
          return <button key={target} type="button" data-zoom-preset={target} aria-pressed={selected}
            onPointerDown={stop} onTouchStart={stop} onPointerUp={(e) => choose(e, target)}
            onClick={(e) => { if (e.detail === 0) choose(e, target); }}
            style={{ ...BTN, width: '100%', minWidth: 0, height: 44, padding: 0, fontSize: 13,
              background: selected ? '#ad8543' : '#2b3940', color: selected ? '#10181b' : '#f7f2e7',
              borderColor: selected ? '#f7d88b' : 'rgba(238,242,235,.24)' }}>
            {name}
          </button>;
        })}
      </div>}
    </>, document.body,
  );
}
