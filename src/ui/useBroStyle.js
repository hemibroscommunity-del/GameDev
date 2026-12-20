// v2.3.7429: subscribe only the menus that show a figure or the switch.
import { useSyncExternalStore } from 'react';
import { getBroStyle, onBroStyleChange } from '../game/broStyle.js';
export { setBroStyle } from '../game/broStyle.js';

export function useBroStyle() {
  return useSyncExternalStore(onBroStyleChange, getBroStyle, getBroStyle);
}
