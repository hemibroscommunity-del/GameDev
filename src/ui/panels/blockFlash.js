/* ═══ v2.3.6947: THE BLOCK BUTTON'S FLASH, WIRED (card OG part 27) ═══
 *
 * The rule is src/game/blockCue.js (when); this is where it meets the page:
 *   - the Block button hands its element over while it is on the screen
 *     (ShieldButton.jsx `ref`: blockFlashEl), and none when it goes;
 *   - BroTown's loop asks blockFlashFrame(S, now) once a frame, beside the
 *     shield's own per-frame steer.  With no button on the screen it returns
 *     at once; with one, it looks at the monsters for a wind-up at THIS player
 *     (`m.tg`, `m._tgFrom`, `m._tgUntil`: what gameEvents and the tick already
 *     wrote for the monster's throb -- nothing new on the wire);
 *   - the button wears `bt-blockflash` while the flash shows, a class set and
 *     taken off on a CHANGE only (drawOnChange.js drawNow; TRAPS §343), never
 *     a React redraw: the look is game.css's, a CSS animation of FLASH_MS.
 * `?blockflash=0` turns it off (its row in the switch table).
 *
 * The old client ring's bus (ui/mobile/blockRingBus.js resolveIncoming, a
 * 150 ms parry judged on the page) is NOT used: it judged the parry itself,
 * and the worker is the judge now (index.js _parryOpen).  Its drawing stays
 * off (TRAPS §305).
 */
import { BLOCK_CUE, pickCue, facesBlow, cueAllowed } from '@/game/blockCue.js';
import { drawStore, drawNow } from '@/game/drawOnChange.js';
import { shieldAimAngle } from '@/game/shieldToggle.js';
import { isPlayerDead } from '@/game/combatHelpers.js';
import { sw } from '@/game/switches.js';

let _el = null;
const _draw = drawStore();
let _faced = { key: null, front: false };   /* a wind-up's facing, asked once (shieldAimAngle scans the monsters) */
const _probe = { on: false, shown: false, flashes: 0, last: null, log: [] };
const _threats = [];

/** The Block button's element while it is on the screen, null when it goes. */
export function blockFlashEl(el) {
  if (_el && _el !== el) { try { _el.classList.remove('bt-blockflash'); } catch (e) { /* gone */ } }
  _el = el || null;
  _draw.key = undefined;
}

/* a thrown ball's wind-up: the ball can be blocked, never parried (hits.js
   `snowball`), so it gets no flash.  The same handler stamps both clocks. */
function thrown(m) {
  return m._shootAnimKind === 'throw' && typeof m._shootAnimStart === 'number' && Math.abs(m._shootAnimStart - m._tgFrom) < 50;
}

function setOn(on) {
  if (!drawNow(_draw, on ? 1 : 0, false)) return;
  if (!_el) return;
  try {
    if (on) _el.classList.add('bt-blockflash');
    else _el.classList.remove('bt-blockflash');
  } catch (e) { /* the look only */ }
}

/** Once a frame (BroTown's loop). */
export function blockFlashFrame(S, now) {
  if (!_el) { _probe.shown = false; _probe.on = false; return; }
  _probe.shown = true;
  const t = typeof now === 'number' ? now : Date.now();
  const allowed = !!S && cueAllowed({
    shown: true,
    shieldUp: !!S._shieldUp,
    dead: isPlayerDead(S) || !!S._dead || !!(S.player && S.player.dead),
    cooling: !!(S._shieldCdUntil && t < S._shieldCdUntil),
    off: sw('blockflash'),
  });
  let cue = null;
  if (allowed && S.myId && S.player && S.monsters) {
    _threats.length = 0;
    const ms = S.monsters;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (!m || m.tg !== S.myId || m.alive === false) continue;
      if (!(m._tgUntil > t) || typeof m._tgFrom !== 'number') continue;
      const key = m.id + ':' + m._tgFrom;
      if (_faced.key !== key) {
        const mx = typeof m.renderX === 'number' ? m.renderX : m.x;
        const my = typeof m.renderY === 'number' ? m.renderY : m.y;
        _faced = { key, front: facesBlow(shieldAimAngle(S), Math.atan2(my - S.player.y, mx - S.player.x)) };
      }
      _threats.push({ key, seenAt: m._tgFrom, land: m._tgUntil, front: _faced.front, parry: !thrown(m) });
    }
    cue = _threats.length ? pickCue(_threats, t) : null;
  }
  const on = !!(cue && cue.on);
  if (on && !_probe.on) {
    _probe.flashes++;
    _probe.last = { key: cue.key, at: t, start: cue.start, end: cue.end, open: cue.open, close: cue.close, land: cue.land };
    _probe.log.push(_probe.last);
    if (_probe.log.length > 12) _probe.log.shift();
  }
  _probe.on = on;
  setOn(on);
}

/* QA probe (house style: __btShieldBtn): the flash's state, the last one's
   times (this page's Date.now()) and the table. */
if (typeof window !== 'undefined') {
  window.__btBlockCue = function () {
    return { on: _probe.on, shown: _probe.shown, flashes: _probe.flashes, last: _probe.last, log: _probe.log.slice(), table: BLOCK_CUE, draws: _draw.draws };
  };
}
