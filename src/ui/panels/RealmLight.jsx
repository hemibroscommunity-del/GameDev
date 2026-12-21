import React, { useState } from 'react';
import { assetUrl } from '../../game/assetUrl.js';
import { paintings } from '../../data/realmPaintings.js';
import { cast } from '../../data/realmCast.js';

/* v2.3.7460. The same little front views as the creator, fitted in
   the space of a single brow. No frame callbacks or login state. */
function Head({ at }) {
  return (
    <g transform={at}>
      {cast.map((look, i) => (
        <g key={i} className="bt-realm-portrait" style={{ '--arrival': (i - cast.length) * 5 + 's' }}>
          {look.map(([slot, id, x, y, width, height]) => (
            <image key={id}
              href={assetUrl('/sprites/traits/' + slot + '/' + id + '/south.png')}
              x={x} y={y} width={width} height={height} preserveAspectRatio="none" />
          ))}
        </g>
      ))}
    </g>
  );
}

function Drift({ p }) {
  return (
    <>
      <g className="bt-realm-stream">
        <path d={p.cloud} pathLength="100" className="bt-cloud-line" />
        <path d={p.wind} pathLength="100" className="bt-cape-rim" />
        <path d={p.edge} pathLength="100" className="bt-blade-glow" />
        <path d={p.dusk} pathLength="100" className="bt-dusk-stream" />
        <path d={p.dawn} pathLength="100" className="bt-dawn-stream" />
        <path d={p.fire} pathLength="100" className="bt-ember-stream" />
        <path d={p.water} pathLength="100" className="bt-foam-stream" />
      </g>
      <g transform={p.sparks} className="bt-sky-coals">
        {embers.map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} style={{ animationDelay: -i * 1.7 + 's' }} />
        ))}
      </g>
      <g transform={p.wave} className="bt-sky-spray">
        {embers.map(([x, y, r], i) => (
          <circle key={i} cx={-x * .75} cy={y * .65} r={r} style={{ animationDelay: -i * 1.3 + 's' }} />
        ))}
      </g>
      <g transform={p.gem}>
        <path className="bt-realm-star" d="M0 -44 Q2 -3 27 0 Q2 3 0 44 Q-2 3 -27 0 Q-2 -3 0 -44" />
      </g>
      <Head at={p.head} />
    </>
  );
}

const embers = [[-16,-10,2.5],[-47,-34,2],[-165,-46,1.6],[-110,-70,2],[-67,-14,3],[-129,-9,1.7],[-84,-51,2.3]];

export function RealmLight() {
  const [offset] = useState(() => Math.floor(Math.random() * cast.length) * 5 + 1);
  return (
    <div className="bt-login-motes" aria-hidden="true" style={{ '--entry': -offset + 's' }}>
      <div className="bt-realms-fx bt-realms-metal">
        {paintings.map(p => (
          <svg className={'bt-realms-' + p.size} viewBox={p.view} key={p.size}>
            <path className="bt-metal-ink" d={p.steel} />
          </svg>
        ))}
      </div>
      <div className="bt-realms-fx bt-realms-skin">
        {paintings.map(p => (
          <svg className={'bt-realms-' + p.size} viewBox={p.view} key={p.size}>
            <path className="bt-skin-ink" transform={p.head} fillRule="evenodd" d={p.face} />
          </svg>
        ))}
      </div>
      <div className="bt-realms-fx">
        <span className="bt-realms-eclipse" />
        <span className="bt-realms-sun" />
        {paintings.map(p => (
          <svg className={'bt-realms-' + p.size} viewBox={p.view} key={p.size}>
            <Drift p={p} />
          </svg>
        ))}
        <i /><i /><i /><i /><i /><i /><i /><i />
      </div>
    </div>
  );
}
