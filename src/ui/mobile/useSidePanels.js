/* v2.3.7117: the side panels' state for a component (src/game/sidePanels.js; card OG part 43): drawn again when
   resize() hands in new boxes or GearTab starts or stops drawing them */
import React from 'react';
import { sidePanelsBus } from '@/game/sidePanels.js';

export function useSidePanels() {
  const [, tick] = React.useReducer((n) => (n + 1) % 1000000, 0);
  React.useEffect(() => sidePanelsBus.subscribe(() => tick()), []);
  return sidePanelsBus.state;
}
