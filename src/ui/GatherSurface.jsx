import React from 'react';
import { fineInput } from '../game/deviceProfile.js';
import { DESK_GESTURE_HINT, PHONE_GESTURE_HINT, FIRST_HINTS } from '../game/gesturePose.js';
import { gatherLayout } from '../game/gatherLayout.js';
import { sheetPx } from './mobile/sheetStamp.js';
import { canvasPlace } from './mayorScreen.js';
import { GatherInstrument, paintGatherInstrument } from './GatherInstrument.jsx';
import '../styles/gatherSurface.css';

export function GatherSurface({ surfaceRef }) {
  // Keep the anchor for input and the guide. Mount the SVG only for a
  // harvest, so combat never keeps four hidden tools or their animation DOM.
  const [active, setActive] = React.useState(false);
  const attach = React.useCallback(el => {
    surfaceRef.current = el;
    if (el) el._setActive = setActive;
  }, [surfaceRef]);
  React.useLayoutEffect(() => {
    const el = surfaceRef.current;
    if (active && el?._session) paintGatherInstrument(el, el._session, Date.now());
  }, [active, surfaceRef]);
  return <div ref={attach} hidden data-gather-surface="" role="group"
    onContextMenu={e => e.preventDefault()} onClick={e => e.stopPropagation()}>
    {active && <GatherInstrument />}
    <div className="bt-gather-hint" role="status" aria-live="polite" />
  </div>;
}

function firstLesson() {
  try {
    const count = (Number(localStorage.getItem('bt_harvestHints')) || 0) + 1;
    localStorage.setItem('bt_harvestHints', String(count));
    return count <= FIRST_HINTS;
  } catch { return true; }
}

function hide(el) {
  if (el.hidden) return 0;
  el.hidden = true;
  el._session = null;
  el._position = null;
  el._btDial = null;
  el._setActive(false);
  el.dataset.ready = '0';
  return 0;
}

export function stampGatherSurface(el, S, now) {
  if (!el) return 0;
  const ex = S._extraction;
  if (!ex || ex.locked || S._dying || !PHONE_GESTURE_HINT[ex.skill]) return hide(el);
  const box = canvasPlace();
  if (!box) return hide(el);
  const fresh = el._session !== ex;
  const desktop = fineInput();
  // PadHousings sizes the shell inline. Keep its node and read that
  // explicit value without a layout flush. The band is cached at resize.
  if (fresh || el._shell?.isConnected === false) el._shell = document.querySelector('.bt-pad-shell');
  const pad = desktop ? 0 : parseFloat(el._shell?.style.height) || 0;
  const reserved = sheetPx() + pad;
  // Freeze both the touch centre and radius during a press. Refit after
  // a turn or a change in the size of the visible play area.
  if (fresh || !ex._gesturePointer || el._boxW !== box.width || el._boxH !== box.height || el._reserved !== reserved) {
    const pos = gatherLayout(S, box, reserved);
    if (!pos) return hide(el);
    const last = el._position;
    if (pos.hint !== last?.hint) el.dataset.hint = pos.hint;
    if (pos.hintWidth !== last?.hintWidth) el.style.setProperty('--gather-hint-width', pos.hintWidth + 'px');
    if (pos.size !== last?.size) el.style.width = pos.size + 'px';
    if (pos.x !== last?.x || pos.y !== last?.y) el.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
    el._position = pos;
    el._boxW = box.width;
    el._boxH = box.height;
    el._reserved = reserved;
  }
  if (fresh) {
    el._session = ex;
    el._first = null;
    el._hint = el.querySelector('.bt-gather-hint');
    el.dataset.skill = ex.skill;
    el.setAttribute('aria-label', ex.skill);
    if (el.hidden) el._setActive(true);
    el.hidden = false;
  }
  const ready = ex.status === 'ready';
  if (ready && el._first === null) el._first = firstLesson();
  const hint = el._hint;
  const words = !ready ? '' : desktop ? DESK_GESTURE_HINT[ex.skill] : el._first ? PHONE_GESTURE_HINT[ex.skill] : '';
  const first = el._first ? '1' : '0';
  if (hint.dataset.first !== first) hint.dataset.first = first;
  if (hint.textContent !== words) hint.textContent = words;
  if (el.dataset.ready !== String(+ready)) el.dataset.ready = String(+ready);
  paintGatherInstrument(el, ex, now);
  return el._position.lift;
}
