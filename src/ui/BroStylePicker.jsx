/* v2.3.7429: style belongs to the display. Keep these controls outside the
   trait tabs so changing style never selects a category or resets a dye. */
import React from 'react';
import { SAY } from '@/data/say/broStyle.js';
import { say } from '@/game/say.js';
import { NEWBRO, paintedBroStyle } from '@/rendering/newBro.js';
import { rejoinForStyle, styleStored } from '@/game/broStyle.js';
import { useBroStyle, setBroStyle } from './useBroStyle.js';

export const BRO_STYLE_LABEL = say(SAY, 'broStyle.label');
export const BRO_STYLE_OPTIONS = [
  { id: 'default', label: say(SAY, 'broStyle.default'), title: say(SAY, 'broStyle.painted') },
  { id: 'classic', label: say(SAY, 'broStyle.classic'), short: say(SAY, 'broStyle.short') },
];

export function BroStylePicker({ compact = false }) {
  const style = useBroStyle();
  return (
    <div className="bt-bro-style" role="group" aria-label={BRO_STYLE_LABEL}>
      {BRO_STYLE_OPTIONS.map(({ id, label, short, title }) => (
        <button key={id} type="button" data-bro-style={id} aria-pressed={style === id}
          title={title || label} aria-label={title || label} onClick={() => setBroStyle(id)}>
          {compact && short ? short : label}
        </button>
      ))}
    </div>
  );
}

// Guests keep their session. If an account or map changes while Settings
// is open, recheck on tap instead of rejoining a different character.
export function BroStyleApply({ style }) {
  const [unavailable, setUnavailable] = React.useState(false);
  if (paintedBroStyle(style) === NEWBRO) return null;
  if (!styleStored()) return <span role="status">{say(SAY, 'broStyle.unsaved')}</span>;
  if (unavailable || !rejoinForStyle()) return <span role="status">{say(SAY, 'broStyle.next')}</span>;
  return (
    <button type="button" data-bro-style-apply="" onClick={() => { if (!rejoinForStyle(true)) setUnavailable(true); }}
      style={{ minHeight: 44, width: '100%', font: 'inherit', fontWeight: 700, color: '#ffe2a6', cursor: 'pointer',
        touchAction: 'manipulation', background: '#253642', border: '1px solid #bca071', borderRadius: 8 }}>
      {say(SAY, 'broStyle.rejoin')}
    </button>
  );
}
