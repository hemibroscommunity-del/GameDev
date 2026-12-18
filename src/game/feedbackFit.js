/* v2.3.7421: only a focused draft needs to track the phone keyboard. */
import { sw } from './switches.js';

export function followFeedbackField(editing) {
  return editing && !sw('feedbackfit');
}

export function feedbackGap(full, height, top) {
  // A toolbar resize alone should leave the panel in its usual position.
  if (!height || full - height <= 100) return null;
  return Math.max(0, full - top - height);
}
