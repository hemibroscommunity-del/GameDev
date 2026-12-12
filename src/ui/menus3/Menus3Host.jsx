/* v2.3.7196 (PERF). The default dashboard has no use for the alternate
   panel, its sections or their CSS. Start fetching them at boot only on
   the layout that uses them. The dock and the router remain available. */
import { useSyncExternalStore } from 'react';
import { lazyPanel } from '../lazyPanel.js';
import { menus3Active, menus3Bus, menus3Close } from './menus3Wire.js';

const Panel = lazyPanel(() => import('./Menus3Panel.jsx'), 'Menus3Panel', () => menus3Close('x'));
const snapshot = () => menus3Bus.state;

export function warmMenus3() {
  if (menus3Active()) Panel.preload();
}

/* Keep the subscription outside the download. A close during a slow load
   must cancel the pending view, and a failed preload must not cover play. */
export function Menus3Host({ rpgState, stateRef }) {
  const st = useSyncExternalStore(menus3Bus.subscribe, snapshot, snapshot);
  return st.open ? <Panel st={st} rpgState={rpgState} stateRef={stateRef} /> : null;
}
