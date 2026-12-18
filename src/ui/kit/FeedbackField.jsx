/* v2.3.7421: keep the draft mounted when a phone keyboard covers the bottom
   of the game. Only move the panel while editing, never the play surface. */
import React from 'react';
import { subscribeVisible, visibleTop, visibleHeight } from './visibleViewport.js';
import { winVh } from '../mobile/playViewport.js';
import { followFeedbackField, feedbackGap } from '@/game/feedbackFit.js';
import './feedbackField.css';

export function FeedbackField(props) {
  const field = React.useRef(null);
  const [editing, setEditing] = React.useState(false);
  const blurTimer = React.useRef(null);
  React.useEffect(() => () => clearTimeout(blurTimer.current), []);
  React.useEffect(() => {
    if (!followFeedbackField(editing)) return;
    const el = field.current;
    const box = el.closest('.bt-dashboard, .bt-land-sheet, .bt-inspect');
    if (!box) return;
    const clear = () => {
      box.classList.remove('bt-writing-feedback');
      box.style.removeProperty('--fb-gap');
      box.style.removeProperty('--fb-height');
    };
    const place = () => {
      const height = visibleHeight();
      const gap = feedbackGap(winVh(), height, visibleTop());
      if (gap === null) { clear(); return; }
      box.style.setProperty('--fb-gap', gap + 'px');
      box.style.setProperty('--fb-height', height + 'px');
      box.classList.add('bt-writing-feedback');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    const off = subscribeVisible(place);
    place();
    return () => { off(); clear(); };
  }, [editing]);
  return <textarea {...props} ref={field} aria-label="Your feedback"
    onFocus={() => { clearTimeout(blurTimer.current); setEditing(true); }}
    onBlur={() => {
      /* Let the tap on Send finish before the keyboard layout folds. */
      clearTimeout(blurTimer.current);
      blurTimer.current = setTimeout(() => setEditing(false), 250);
    }} />;
}
