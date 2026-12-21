import React from 'react';
import { assetUrl } from '../../game/assetUrl.js';
import { paintings } from '../../data/realmPaintings.js';

/* The same four small front views as the creator. No game state, frame
   callbacks or second copy of the background. */
function Head({ at }) {
  return (
    <g transform={at}>
      <image className="bt-fire-look" href={assetUrl('/sprites/traits/headwear/painted-bandana/south.png')} x="-88" y="-76" width="176" height="176" />
      <image className="bt-frost-look" href={assetUrl('/sprites/traits/headwear/painted-wizard-hat/south.png')} x="-128" y="-93" width="256" height="256" />
      <image className="bt-dark-look" href={assetUrl('/sprites/traits/headwear/painted-evil-crown/south.png')} x="-99" y="-97" width="198" height="198" />
      <image className="bt-light-look" href={assetUrl('/sprites/traits/headwear/painted-halo/south.png')} x="-103" y="-126" width="206" height="206" />
    </g>
  );
}

export function RealmLight() {
  return (
    <>
      <div className="bt-login-motes bt-realms-metal" aria-hidden="true">
        <div className="bt-realms-fx">
          {paintings.map(p => (
            <svg className={'bt-realms-' + p.size} viewBox={p.view} key={p.size}>
              <path className="bt-metal-ink" d={p.steel} />
            </svg>
          ))}
        </div>
      </div>
      <div className="bt-login-motes" aria-hidden="true">
        <div className="bt-realms-fx">
          <span className="bt-realms-eclipse" />
          <span className="bt-realms-sun" />
          {paintings.map(p => (
            <svg className={'bt-realms-' + p.size} viewBox={p.view} key={p.size}>
              <g className="bt-realm-stream">
                <path d={p.edge} pathLength="100" className="bt-blade-glow" />
                <path d={p.dusk} pathLength="100" className="bt-dusk-stream" />
                <path d={p.dawn} pathLength="100" className="bt-dawn-stream" />
              </g>
              <Head at={p.head} />
            </svg>
          ))}
          <i /><i /><i /><i /><i /><i /><i /><i />
        </div>
      </div>
    </>
  );
}
