/* Decide once per page so the ground, doors, NPCs and artwork agree.
   Keep the short map design previews independent from the live market. */
import { sw, swHas, swValue } from './switches.js';

export function paintedWorldOn({ sw, swHas, swValue }) {
  if (sw('paintedworld')) return false;
  if (swHas('paintedworld')) return true;
  return !swHas('bigtown') && !swHas('plaintown') && swValue('placing') !== '2'
    && !swHas('stalltown') && !swHas('paintedwild') && !sw('newbro');
}

export const PAINTED_WORLD = paintedWorldOn({ sw, swHas, swValue });
