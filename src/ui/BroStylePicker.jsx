/* v2.3.7429: style belongs to the display. Keep these controls outside the
   trait tabs so changing style never selects a category or resets a dye. */
import React from 'react';
import { SAY } from '@/data/say/broStyle.js';
import { say } from '@/game/say.js';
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
