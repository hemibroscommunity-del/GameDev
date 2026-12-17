/* ═══ v2.3.7191 (card PERF PR 12): WHAT THE WHIRLWIND AND SHIELD BASH BUTTONS DRAW, AS A KEY ═══
 *
 * v2.3.7182 put the two buttons' 200 ms poll behind drawOnChange (the rule:
 * a view makes a KEY of everything it would draw, and draws again only when
 * the key changes or while something on it moves by the clock).  Its key was
 * built from `e.cdLeft`, `e.ready` and `e.afford` -- fields an entry of the
 * list does not have (an entry is `{ kind, st }`: the numbers are on `st`,
 * and `ready` exists only inside the render).  So the key was a constant and
 * `moving` never true: after a cast the button stayed bright, its cooldown
 * arc stood still or jumped, and it stayed dark after the cooldown was over,
 * until something else happened to redraw the page.  The held face
 * (padHeld.js: "`held` is in that key") and the ready flash's end were not
 * in the key at all.
 *
 * This is the key, made from what the render reads (AbilityButtons.jsx), in
 * one place a node test can hold (server/test/ability-look.test.mjs):
 *   cooling    st.cdLeft > 0: the cooldown skin and its arc (the arc moves
 *              by the clock: `moving`, every look draws, as before v2.3.7182)
 *   ready      the brass edge and data-ready
 *   afford, equipped   the disabled skin
 *   flash      the glow when a cooldown ends, 700 ms (controlSkin.jsx
 *              readyFlash): in the key, so it is drawn when it starts AND
 *              when it is over (ElementBurstButton's way, v2.3.6720)
 *   held       the pressed face while Whirlwind winds up or Bash's dash runs
 *   phase      the right thumb's arc (the buttons' places)
 * No imports: the caller hands in the flash and the held face.
 */

/** The look of the list `liveSpecials` made (null or empty: none).
 *  `opts.flash(kind, cooling)` true while that button's ready flash is on;
 *  `opts.held(kind)` 'down' or 'up'; `opts.phase` the thumb's phase.
 *  Answers `{ key, moving }` for drawNow. */
export function abilityLook(list, opts) {
  const o = opts || {};
  let key = '';
  let moving = false;
  if (list && list.length) {
    for (let i = 0; i < list.length; i++) {
      const e = list[i] || {};
      const st = e.st || {};
      const cooling = st.cdLeft > 0;
      if (cooling) moving = true;
      const ready = !cooling && !!st.afford && !!st.equipped && st.engaged !== false;
      const flash = typeof o.flash === 'function' ? !!o.flash(e.kind, cooling) : false;
      const held = typeof o.held === 'function' ? o.held(e.kind) === 'down' : false;
      key += (i ? ';' : '') + e.kind + ':' + (cooling ? 'c' : '-') + (ready ? 'r' : '-')
        + (st.afford ? 'a' : '-') + (st.equipped ? 'e' : '-') + (flash ? 'f' : '-') + (held ? 'd' : '-');
    }
    key += '|' + (o.phase || '');
  }
  return { key, moving };
}

/* v2.3.7194 (PERF): Charge has its own readiness rule and socket. Use
   the same values to draw it and to decide when it needs a redraw. */
export function chargeLook(st, at, held, flash) {
  const cooling = st.cdLeft > 0;
  const ready = !cooling && st.afford !== false;
  const skinState = cooling ? 'cooldown' : ready ? 'normal' : 'disabled';
  const lit = ready && flash;
  return {
    key: [skinState, held, lit, at.size, at.right, at.bottomPx, at.pad, at.face, at.dy].join('|'),
    moving: cooling, at, held, ready, skinState, flash: lit,
    progress: cooling ? 1 - st.cdFrac : null,
  };
}
