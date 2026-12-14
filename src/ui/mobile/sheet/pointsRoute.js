/* v2.3.7241: the rail, level reminder and Bro's weapons take the same
   route. Only a request to Build selects a tab. Equipment stays put. */
import { sw } from '../../../game/switches.js';
import { pointsBack, oneBroWanted } from '../../../game/oneBro.js';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { heroSectionBus } from './heroSectionBus.js';

export const pointsTraining = !sw('pointstraining');
export const pointsShortcut = pointsTraining && oneBroWanted();

export function openPoints(skillKey) {
  heroSectionBus.request('Build', skillKey || undefined);
  dashboardPanelBus.open('hero');
  pointsBack.go({ open: 'onebro' });
}
