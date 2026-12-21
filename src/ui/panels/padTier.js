import { useLayoutEffect } from 'react';

/* ═══ v2.3.6642: THE RIGHT LOBE'S TIER, TOLD (card PAD part 6) ═══
 * Whirlwind and Shield Bash sit in a tier over the right lobe while either
 * shows (game/padSkin.js specialLayout).  Whether one shows is
 * AbilityButtons' own list (abilityStatus: its 200 ms poll and the shield's
 * edge), so it TELLS the shell (PadHousings.jsx, which polls nothing) here,
 * in a layout effect: the shell grows in the same paint the buttons arrive
 * in, never a frame of a button over the outline.  `shown` is
 * { bash, whirl } or null (no tier: nothing drawn).  A change only when the
 * pair moves: the shell redraws on an edge, never per poll.
 */
let shown = null;
const subs = new Set();

function keyOf(v) { return v ? (v.bash ? 'b' : '') + (v.whirl ? 'w' : '') : ''; }

export const padTierBus = {
  get() { return shown; },
  set(v) {
    const next = v && (v.bash === true || v.whirl === true) ? { bash: v.bash === true, whirl: v.whirl === true } : null;
    if (keyOf(next) === keyOf(shown)) return;
    shown = next;
    subs.forEach((f) => { try { f(); } catch (e) { /* one listener's fault */ } });
  },
  subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
};

/* v2.3.7467. Mounted controls tell the tray exactly what's visible.
   Nothing samples the DOM or reimplements an ability's visibility check.
   A layout effect and an external store put the art and every hit target
   in the same paint, even when a weapon or shield changes mid-fight. */
let buttons = Object.create(null);
const changes = new Set();
export const padButtons = {
  get() { return buttons; },
  subscribe(f) { changes.add(f); return () => { changes.delete(f); }; },
};
export function usePadButtons(names) {
  useLayoutEffect(() => {
    if (!names) return;
    const keys = names.split(',');
    const update = (delta) => {
      buttons = { ...buttons };
      for (const k of keys) buttons[k] = (buttons[k] || 0) + delta;
      changes.forEach(f => f());
    };
    update(1);
    return () => update(-1);
  }, [names]);
}
