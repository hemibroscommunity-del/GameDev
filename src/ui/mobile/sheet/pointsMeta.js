/* v2.3.7192 (card PERF): pure point-lane icons and labels shared by the
   resting dashboard reminder (PointReminder / BottomDashboard) and the lazy
   points windows (statWindow / PointsTraining), so the main bundle does not
   pull StatDemo / statWindow / PointsTraining into index-*.js. */
import { POINTS_ART_DIR, POINTS_ART_V } from '../../../data/pointsHeadArt.js';
import { SAY } from '@/data/say/pointsTraining.js';
import { say } from '@/game/say.js';
import { assetUrl } from '../../../game/assetUrl.js';

export const POINTS_ICONS = Object.freeze({
  sword: assetUrl(`${POINTS_ART_DIR}sword.png?v=${POINTS_ART_V}`),
  staff: assetUrl(`${POINTS_ART_DIR}staff.png?v=${POINTS_ART_V}`),
  bow: assetUrl(`${POINTS_ART_DIR}bow.png?v=${POINTS_ART_V}`),
  shared: assetUrl(`${POINTS_ART_DIR}character.png?v=${POINTS_ART_V}`),
});

export const pointNames = {
  sword: say(SAY, 'pointsTraining.sword'),
  bow: say(SAY, 'pointsTraining.bow'),
  staff: say(SAY, 'pointsTraining.staff'),
  shared: say(SAY, 'pointsTraining.body'),
  any: say(SAY, 'pointsTraining.any'),
};
