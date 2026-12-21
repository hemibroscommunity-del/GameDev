import React from 'react';
import { fineInput } from '../game/deviceProfile.js';
import { DESK_GESTURE_HINT, PHONE_GESTURE_HINT, FIRST_HINTS } from '../game/gesturePose.js';
import { gatherLayout } from '../game/gatherLayout.js';
import { canvasPlace } from './mayorScreen.js';
import { GatherInstrument, paintGatherInstrument } from './GatherInstrument.jsx';
import '../styles/gatherSurface.css';

export function GatherSurface({ surfaceRef }) {
  return <div ref={surfaceRef} hidden data-gather-surface="" role="group"
    onContextMenu={e => e.preventDefault()} onClick={e => e.stopPropagation()}>
    <GatherInstrument />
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
  if (el.hidden) return;
  el.hidden = true;
  el._session = null;
  el._position = null;
  if (el._btDial) el._btDial.attempt = null;
  el.dataset.ready = '0';
}

export function stampGatherSurface(el, S, now) {
  if (!el) return;
  const ex = S._extraction;
  if (!ex || !PHONE_GESTURE_HINT[ex.skill]) return hide(el);
  const box = canvasPlace();
  if (!box) return hide(el);
  const fresh = el._session !== ex;
  if (fresh || !S._gatherPointerActive || el._boxW !== box.vw || el._boxH !== box.vh) {
    const pos = gatherLayout(S, box, fresh ? null : el._position?.side);
    if (!pos) return hide(el);
    const last = el._position;
    if (pos.size !== last?.size) el.style.width = pos.size + 'px';
    if (pos.x !== last?.x || pos.y !== last?.y) el.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
    el._position = pos;
    el._boxW = box.vw;
    el._boxH = box.vh;
  }
  if (fresh) {
    el._session = ex;
    el._first = null;
    el._hint = el.querySelector('.bt-gather-hint');
    el.dataset.skill = ex.skill;
    el.setAttribute('aria-label', ex.skill);
    el.hidden = false;
  }
  const ready = ex.status === 'ready' && !ex.locked;
  if (ready && el._first === null) el._first = firstLesson();
  const hint = el._hint;
  const words = !ready ? '' : fineInput() ? DESK_GESTURE_HINT[ex.skill] : el._first ? PHONE_GESTURE_HINT[ex.skill] : '';
  const first = el._first ? '1' : '0';
  if (hint.dataset.first !== first) hint.dataset.first = first;
  if (hint.textContent !== words) hint.textContent = words;
  if (el.dataset.ready !== String(+ready)) el.dataset.ready = String(+ready);
  paintGatherInstrument(el, ex, now);
}
