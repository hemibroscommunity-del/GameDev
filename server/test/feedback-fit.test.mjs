/* v2.3.7421: exercise the actual switch reader and keyboard placement used by both Feedback forms. */
import assert from 'node:assert/strict';
import { followFeedbackField, feedbackGap } from '../../src/game/feedbackFit.js';

const previous = globalThis.location;
try {
  for (const [search, enabled] of [['', true], ['?feedbackfit=0', false], ['?feedbackfit=1', true]]) {
    globalThis.location = { search };
    assert.equal(followFeedbackField(false), false, 'an inactive form never subscribes');
    assert.equal(followFeedbackField(true), enabled, 'focused form at ' + search);
  }
} finally {
  if (previous === undefined) delete globalThis.location;
  else globalThis.location = previous;
}

assert.equal(feedbackGap(844, 0, 0), null, 'before the first viewport measurement');
assert.equal(feedbackGap(844, 844, 0), null, 'keyboard closed');
assert.equal(feedbackGap(844, 744, 0), null, 'toolbar resize');
assert.equal(feedbackGap(844, 492, 0), 352, 'keyboard open');
assert.equal(feedbackGap(844, 492, 76), 276, 'Safari panned the visible area');
assert.equal(feedbackGap(390, 198, 34), 158, 'landscape');
assert.equal(feedbackGap(390, 198, 200), 0, 'the panel cannot move below the screen');
console.log('PASS feedback positioning and fallback');
