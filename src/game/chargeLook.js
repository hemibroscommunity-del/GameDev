/* ═══ v2.3.7198: WHAT THE CHARGE BUTTON DRAWS, AS A KEY (PERF PR 15) ═══
 *
 * Pure zero-import key builder mirroring src/game/abilityLook.js so
 * ChargeButton.jsx draws only when its visible state changes or while its
 * cooldown sweep is moving (game/drawOnChange.js, honoring ?drawgate=0).
 *
 * Every field ChargeButton renders is in the key:
 *   shown   whether the button mounts at all
 *   cooling st.cdLeft > 0: cooldown skin + live arc (moving = true)
 *   ready   !cooling && st.afford !== false (data-charge & normal skin)
 *   afford  disabled vs normal skin when not cooling
 *   flash   ready flash glow after cooldown completes (700 ms)
 *   held    pressed face while sworddash runs (padHeld.js)
 *   phase   right thumb arc placement (S._thumbPhase)
 */

/** Answer `{ key, moving }` for ChargeButton's drawNow gate. */
export function chargeLook(shown, st, opts) {
  if (!shown || !st) return { key: 'off', moving: false };
  const o = opts || {};
  const cooling = st.cdLeft > 0;
  const afford = st.afford !== false;
  const ready = !cooling && afford;
  const flash = typeof o.flash === 'function' ? !!o.flash(cooling) : !!o.flash;
  const held = o.held === 'down' || o.held === true;
  const key = 'on:' + (cooling ? 'c' : '-') + (ready ? 'r' : '-')
    + (afford ? 'a' : '-') + (flash ? 'f' : '-') + (held ? 'd' : '-')
    + '|' + (o.phase || '');
  return { key, moving: cooling };
}
