/* v2.3.7240: the player's portrait and gauges share one steel rim. The
   controls preload already warms the three icons and the border image. */
import React from 'react';
import { HUD_FACE, HUD_FACE_URL, ringNumber } from '@/game/topBar.js';
import { VITAL_ICONS } from '@/data/vitalIcons.js';
import { WHEEL_MINI_PX, PLACE_ROW_Y } from '@/ui/wheelMiniSize.js';

const Gauges = React.memo(function Gauges({ g, fills, nums }) {
  return fills.map((f, i) => {
    const b = g.bars[i];
    const icon = 19 * g.k;
    const label = ringNumber(f.cur, f.max, b.w, g.fs);
    return (
      <React.Fragment key={f.kind}>
        <img className="bt-ring__icon" data-ring-icon={f.kind} src={VITAL_ICONS[f.kind]} alt="" draggable={false}
          style={{ left: b.x - icon, top: b.y + (b.h - icon) / 2, width: icon, height: icon }} />
        <span className="bt-ring__track" data-hudframe-vital={f.kind} data-vital-cur={f.cur} data-vital-max={f.max}
          style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
          <span className="bt-hudframe__fill" style={{ transform: 'scaleX(' + (b.w > 0 ? f.w / b.w : 0) + ')' }} />
          {nums ? <span className="bt-hudframe__num" data-hudframe-num={f.kind}
            style={{ fontSize: label.size }}>{label.text}</span> : null}
        </span>
      </React.Fragment>
    );
  });
}, (a, b) => a.g === b.g && a.fkey === b.fkey && a.nkey === b.nkey && a.nums === b.nums);

export function RingHud({ g, src, crisp, ...gauges }) {
  const r = g.ring;
  return (
    <span className="bt-ring" data-hud-ring="">
      {g.joined
        ? <span className="bt-ring__rail" style={{ '--mini-width': WHEEL_MINI_PX + 'px', '--gauges-h': PLACE_ROW_Y + 'px' }} />
        : <span className="bt-ring__steel" style={{ borderWidth: HUD_FACE.SLICE / 2 * g.k,
          borderImageSource: 'url(' + HUD_FACE_URL + ')', borderImageSlice: String(HUD_FACE.SLICE) }} />}
      <span className="bt-ring__rim" data-hudframe-face="1"
        style={{ left: r.x, top: r.y, width: r.size, height: r.size, padding: r.rim }}>
        <span className="bt-ring__portrait">
          <img className={crisp ? 'bt-hudframe__head--crisp' : undefined} data-hudframe-head="1"
            data-hudframe-crisp={crisp ? '1' : '0'} src={src} alt="" draggable={false} />
        </span>
      </span>
      <Gauges g={g} {...gauges} />
    </span>
  );
}
