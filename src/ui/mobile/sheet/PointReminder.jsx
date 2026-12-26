/* v2.3.7241: the medallion stays non-interactive during the fight.
   Offer the earning weapon once the controller is quiet. */
import React, { useEffect, useState } from 'react';
import { prog3FreeBy, prog3PoolBy, prog3Shared } from '@/data/prog3.js';
import { onPointsAward } from '@/game/sixPoints.js';
import { pointsTipCalm } from '@/game/pointsTips.js';
import { say } from '@/game/say.js';
import { SAY } from '@/data/say/pointsTraining.js';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { openPoints } from './pointsRoute.js';
import { POINTS_ICONS } from './statWindow.jsx';
import { pointNames } from './PointsTraining.jsx';

export function PointReminder({ stateRef }) {
  const [award, setAward] = useState(null);
  useEffect(() => onPointsAward(setAward), []);
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!award) return;
    let since = 0, timer;
    function check() {
      const S = stateRef.current, R = S?.rpg;
      const now = Date.now();
      const remaining = prog3FreeBy(R, award.cat) + prog3PoolBy(R, award.cat) + (award.body ? prog3Shared(R) : 0);
      const quiet = pointsTipCalm(S, now) && dashboardPanelBus.state.mode === 'bar';
      if (!remaining || now - award.at > 120000 ||
          document.querySelector('[data-bro-popup="Build"]') || (since && (!quiet || now - since > 7000))) {
        setShown(null);
        return;
      }
      if (!since && quiet && now - award.at >= 2500) {
        since = now;
        setShown(award);
      }
      timer = setTimeout(check, 250);
    }
    timer = setTimeout(check, 250);
    return () => clearTimeout(timer);
  }, [award, stateRef]);
  if (!award || shown !== award) return null;
  const { cat, only, flex, body } = award;
  const w = pointNames[cat];
  return <button className="pt-reminder" type="button" data-point-award={cat}
    onPointerDown={e => e.stopPropagation()} onClick={e => {
      e.stopPropagation();
      setAward(null);
      setShown(null);
      if (pointsTipCalm(stateRef.current)) openPoints(cat);
    }}>
    <img src={POINTS_ICONS[cat]} alt="" />
    <span>{only > 0 && <b>+{only} {body ? w : say(SAY, 'pointsTraining.only', { w })}</b>}
      {body > 0 && <b>+{body} {pointNames.shared}</b>}
      {flex > 0 && <b>+{flex} {say(SAY, 'pointsTraining.flex', { w })}</b>}</span>
    {say(SAY, 'pointsTraining.available')} ›
  </button>;
}
