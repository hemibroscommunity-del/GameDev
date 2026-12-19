/* ═══ v2.3.7340: THE WINDOW SHELL (card SHL PR 1; card UIF, the owner's 2026-12-16 request) ═══
 *
 * One frame for a window that asks the player to decide something (the item
 * card's price, later a craft, a bank transfer): a header (the title, the ✕),
 * a body of two slots (`a`: what it is; `b`: what to do) and a footer the
 * actions are pinned to.  The rules (which way it lies, its size, where it
 * goes) are src/game/shellLayout.js; this file only draws them:
 *
 *   stacked   one column, the footer at the foot;
 *   columns   a sideways phone: `a` left, `b` right (the review's layout
 *             study 03: the decision never below the fold);
 *   keyboard  typing on a touch screen: the same parts as ONE row at the top
 *             of the visible part (the title, whatever in `b` is marked
 *             `data-shell-kbd`, the footer); the rest hidden by the style
 *             sheet, never unmounted, so the field keeps its focus.
 *
 * Why the tree never changes shape: a field that is unmounted loses the
 * focus, and on a phone the keyboard goes with it.  So the three modes are
 * one tree and a `data-shell` attribute (windowShell.css).
 *
 * The footer's buttons keep the focus in keyboard mode (a mousedown's default
 * is the focus move; it is prevented there), so pressing "Put it up" in the
 * bar does not first fold the bar back into the card under the finger.
 *
 * It does not place itself: the window gives its `style` (where, how wide,
 * how tall at most: shellSize / shellPlace).  `?shell=0`: no window uses it. */
import React from 'react';
import { swallowTapClick } from '@/ui/swallowTapClick.js';
import { sw } from '@/game/switches.js';
import { shellMode } from '@/game/shellLayout.js';
import { fineInput } from '@/game/deviceProfile.js';
import { playVw, playVh } from '@/ui/mobile/playViewport.js';
import { subscribeVisible, visibleTop, visibleHeight } from './visibleViewport.js';
import './windowShell.css';

/** On unless the address says `?shell=0` (the switch table's row). */
export function shellWanted() { return !sw('shell'); }

/** The shell's mode for a window, and what places it: { mode, w, h, visTop,
 *  visH }.  `active`: the window is open and in the shell (it listens to
 *  nothing otherwise); `typing`: one of its fields has the focus.
 *  The play box's size is the kept one (playVw / playVh: no read of the page
 *  here); a resize or a turn draws it again, and in keyboard mode the visible
 *  part's moves do (visibleViewport.js, read from the browser's events). */
export function useShellMode(active, typing) {
  const [, tick] = React.useReducer((n) => (n + 1) % 1000000, 0);
  React.useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined;
    const f = () => tick();
    window.addEventListener('resize', f);
    window.addEventListener('orientationchange', f);
    return () => { window.removeEventListener('resize', f); window.removeEventListener('orientationchange', f); };
  }, [active]);
  const w = active ? playVw() : 0, h = active ? playVh() : 0;
  const touch = !fineInput();
  const mode = shellMode({ w, h, typing: !!typing, touch });
  const kb = active && mode === 'keyboard';
  React.useEffect(() => (kb ? subscribeVisible(() => tick()) : undefined), [kb]);
  /* v2.3.7340 (the audit): `mode` is the box's call; a window that knows
     whether its right slot has anything in it asks shellMode again with
     `split` (columns only then), from these same `w`, `h`, `touch` */
  return { mode, w, h, touch, visTop: visibleTop(), visH: visibleHeight() };
}

/* v2.3.7341. The building card already owns its room, sticky Close and
   dashboard clearance. Use the same mode as the item window in that card,
   without nesting another dialog. Keep one tree when the phone rotates. */
export function useRoomShell(enabled = true) {
  const active = enabled && shellWanted();
  const { mode } = useShellMode(active, false);
  return active ? mode : undefined;
}

export const useCraftShell = useRoomShell;

/** A field's focus as a shell's `typing`: on at the focus, off a moment after
 *  the blur (a tap on the bar's own button moves no focus, but a tap that
 *  does is answered by the button before the bar folds back). */
export function useShellTyping() {
  const [typing, setTyping] = React.useState(false);
  const t = React.useRef(0);
  React.useEffect(() => () => clearTimeout(t.current), []);
  const onFocus = React.useCallback(() => { clearTimeout(t.current); setTyping(true); }, []);
  const onBlur = React.useCallback(() => {
    clearTimeout(t.current);
    t.current = setTimeout(() => setTyping(false), 250);
  }, []);
  const reset = React.useCallback(() => { clearTimeout(t.current); setTyping(false); }, []);
  return { typing, onFocus, onBlur, reset };
}

const keepFocus = (e) => { e.preventDefault(); };

/* v2.3.7342. The room has a Close already. While typing, lift only the
   active row above the keyboard. The field, amount and its original action
   stay mounted. Done folds the keyboard without sending anything. */
export function useTownEditor() {
  const active = shellWanted();
  const { typing, onFocus, onBlur, reset } = useShellTyping();
  const [field, setField] = React.useState('');
  const input = React.useRef(null);
  const { mode, touch, visTop, visH } = useShellMode(active, typing);
  const editing = active && mode === 'keyboard';
  // A server reply can remove a stack or close the vault while typing.
  React.useEffect(() => {
    if (typing && !input.current?.isConnected) reset();
  });
  const finish = () => { input.current?.blur(); reset(); };
  return {
    mode: active ? mode : undefined,
    editing: editing ? field : undefined,
    style: editing ? { '--town-top': (visTop + (visH ? Math.min(74, Math.max(0, visH - 64)) : 74)) + 'px' } : undefined,
    bind: (id) => active ? {
      // WebKit focuses on mousedown. Moving the field then sends that
      // tap's remaining click to the backdrop (or to a transfer button).
      onMouseDown: touch && !editing ? swallowTapClick : undefined,
      onFocus: (e) => { input.current = e.currentTarget; setField(id); onFocus(); },
      onBlur,
    } : {},
    done: (label) => editing ? (
      <button type="button" data-town-done="" onMouseDown={keepFocus} onClick={finish}>{label}</button>
    ) : null,
    keepFocus: editing ? keepFocus : undefined,
  };
}

/**
 * mode      'stacked' | 'columns' | 'keyboard' (useShellMode)
 * title     the header's words (in the bar: its first part)
 * lead      before the title in the header (a pin chip), hidden in the bar
 * onClose   the ✕ (data-esc: Esc presses it on a computer); always drawn:
 *           a window you cannot leave is a fault (the kit's Overlay says the same)
 * closeLabel  its name for a screen reader
 * a, b      the body's two slots; in the bar only `b`'s [data-shell-kbd] parts
 * foot      the actions (44 px each), pinned at the foot
 * shellRef  the root's ref (the window measures and places it)
 */
export function WindowShell({ mode, title, lead, onClose, closeLabel, a, b, foot, shellRef, className, style, ...rest }) {
  const kbd = mode === 'keyboard';
  return (
    <div ref={shellRef} className={'bt-shell' + (className ? ' ' + className : '')} data-shell={mode} role="dialog"
      aria-label={typeof title === 'string' ? title : undefined} style={style} {...rest}>
      <div className="bt-shell-head" data-shell-head="">
        {lead ? <span className="bt-shell-lead">{lead}</span> : null}
        <span className="bt-shell-title" data-shell-title="">{title}</span>
        {/* v2.3.7340 (the audit): data-key-at="hang" -- without it game.css drew
            the 16 px "Esc" cap INSIDE the 30 px ✕ on a computer (no ✕ showed);
            a ✕ that Esc presses wears its cap to its LEFT (v2.3.3813), and
            windowShell.css keeps the title clear of it */}
        <button type="button" className="bt-chisel bt-chisel--chip bt-shell-x" data-esc="" data-key="Esc" data-key-at="hang" data-shell-close=""
          aria-label={closeLabel || 'Close'} onClick={onClose}>{'✕'}</button>
      </div>
      <div className="bt-shell-body" data-shell-body="">
        <div className="bt-shell-a" data-shell-a="">{a}</div>
        <div className="bt-shell-b" data-shell-b="">{b}</div>
      </div>
      {foot ? (
        <div className="bt-shell-foot" data-shell-foot="" onMouseDown={kbd ? keepFocus : undefined}>{foot}</div>
      ) : null}
    </div>
  );
}
