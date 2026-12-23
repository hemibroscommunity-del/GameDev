/* v2.3.6654. Monster actions follow the camera, never a second joystick.
   The skill keeps its existing touch handlers and cast rules. Recheck the
   target at contact so an old frame cannot spend a cast on a new enemy. */
import React from 'react';
import { skillTarget, skillInReach, rangedSpecial } from '@/game/targetSkill.js';
import { onAfterFrame, onDevicePx } from '@/ui/afterFrame.js';
import { canvasPlace } from '@/ui/mayorScreen.js';
import { sheetPx } from '@/ui/mobile/sheetStamp.js';
import { playerFightHoldsLock } from '@/game/controlVisibility.js';
import { fightOn } from '@/game/sparTargets.js';
import { padLive, touchFreeLive } from './padSpot.js';
import { skillPosition } from '@/game/skillPosition.js';

export const SKILL_SIZE = 48;

export function besideMonster(S) {
  return (padLive() || touchFreeLive()) && !playerFightHoldsLock(S) && !(fightOn(S) && !S.lockedTarget?.ref);
}

export function TargetAction({ stateRef, kind, style, docked = false, ...button }) {
  const node = React.useRef(null);
  const target = React.useRef(null);
  React.useLayoutEffect(() => {
    const el = node.current;
    if (docked) el.style.removeProperty('transform');
    const plate = !docked && document.querySelector('.bt-pad-shell .bt-pad-plate');
    let next = 0, side = 0, last = '';
    function place(S) {
      if (el.dataset.pressed === '1' && target.current && skillInReach(S, kind, target.current)) return;
      const now = Date.now();
      if (!S?.player || !S.camera) {
        target.current = null;
      } else if (now >= next) {
        const pick = skillTarget(S, kind);
        if (target.current !== pick) side = 0;
        target.current = pick;
        next = now + 90;
      }
      const m = target.current;
      // v2.3.6656. Drop the old placement immediately on weapon swap,
      // including the frames before React mounts the new weapon control.
      const valid = m && skillInReach(S, kind, m) && (kind !== 'special' || docked === rangedSpecial(S.rpg));
      if (docked) {
        const display = valid ? 'block' : 'none';
        if (el.style.display !== display) el.style.display = display;
        return;
      }
      const box = valid && canvasPlace();
      // v2.3.6659. Without a controller plate, keep only a thin margin over the dashboard sheet.
      const gap = plate ? (Number(plate.dataset.clearance) || 124) : 12;
      const spot = box && skillPosition(S, m, box, sheetPx() + gap, kind, side);
      if (!spot) {
        if (el.style.display !== 'none') el.style.display = 'none';
        return;
      }
      side = spot.side;
      const move = 'translate(' + onDevicePx(spot.x) + 'px,' + onDevicePx(spot.y) + 'px)';
      if (move !== last) { el.style.transform = move; last = move; }
      if (el.style.display !== 'block') el.style.display = 'block';
    }
    place(stateRef.current);
    return onAfterFrame(place);
  }, [stateRef, kind, docked]);
  function checked(handler) {
    if (!handler) return undefined;
    return e => {
      const S = stateRef.current;
      if (S && target.current && (kind !== 'special' || docked === rangedSpecial(S.rpg))
          && skillTarget(S, kind) === target.current) return handler(e);
      e.preventDefault();
      e.stopPropagation();
    };
  }
  return <div {...button} ref={node} data-target-skill={docked ? undefined : kind} data-docked-skill={docked ? kind : undefined}
    style={docked ? style : { ...style, left: 0, top: 0, bottom: undefined, right: undefined }}
    onTouchStart={checked(button.onTouchStart)} onMouseDown={checked(button.onMouseDown)} onClick={checked(button.onClick)} />;
}
