/* ═══ v2.3.7021: SETTINGS' SPRINT -- HOW A PHONE ASKS FOR A SPRINT (card SPR part 2) ═══
 *
 * The owner, 2026-12-02, upright on an iPhone: "Also I don't like the
 * automatic sprint but I also don't love a sprint button. The distance from
 * joystick can't work well due to limits on mobile. What are the next best
 * options?"  Offered tap-then-push, a flick or a roll into a run, then a
 * choice in Settings: "Go on both".  So the phone keeps ONE choice, three
 * ways:
 *
 *   push    FULL PUSH (the default; today's, unchanged): the thumb at the
 *           stick's reach sprints (stickZones.js rimSprint, v2.3.6647)
 *   tap     TAP, THEN PUSH: a quick tap on the left stick, then a new touch
 *           that pushes at once, sprints while it is held; a plain push,
 *           however far, only walks (stickZones.js tapPushLand, TAP_PUSH)
 *   button  BUTTON: the round Sprint button by the stick, tap on and off
 *           (SprintButton.jsx), the stick never sprints: what `?rimsprint=0`
 *           gave one phone
 *
 * Only how the phone ASKS changes: the move's sprint field stays a request
 * and the worker bills it (server/src/sprint.js).  A computer keeps Shift
 * held (desktopControls.js) and never shows the row (sprintChoiceShown).
 *
 * WHO WINS.  The address wins for that visit and stores nothing:
 * `?sprint=push|tap|button`, else `?rimsprint=0` (the button, as it always
 * gave), else the phone's stored choice (localStorage `bt_sprint`), else
 * push.  `?fullpush=0` stays a sub-switch of push (yesterday's 1.25 line):
 * it says nothing about which choice.
 *
 * One import, the page's switch reader (itself of no imports), by a relative
 * path: node's suite plays it (server/test/stick-zones.test.mjs §13). */
import { readerFor, swValue, sw } from './switches.js';

export const SPRINT_KEY = 'bt_sprint';

/* the three ways, in the row's order; their words (a chip's and its one line
   of help) are the Settings page's table (src/data/say/settingsPanel.js,
   'settingsPanel.sprint*'; dash/settingsParts.jsx sprintOptions) */
export const SPRINT_CHOICES = Object.freeze(['push', 'tap', 'button']);
export const SPRINT_DEFAULT = 'push';

const _valid = (id) => SPRINT_CHOICES.indexOf(id) >= 0;

function _store(ls) {
  if (ls !== undefined) return ls;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
}

/** The address's word for this visit: 'push' | 'tap' | 'button', or null
 *  when it says nothing.  `search` is for tests. */
export function sprintFromAddress(search) {
  const t = typeof search === 'string';
  const v = t ? readerFor(search).swValue('sprint') : swValue('sprint');
  if (v != null && _valid(String(v).toLowerCase())) return String(v).toLowerCase();
  if (t ? readerFor(search).sw('rimsprint') : sw('rimsprint')) return 'button';
  return null;
}

/* the page's stored choice, read once (the stick asks at every move) and
   kept by setSprintChoice */
let _kept = null;

/** The phone's stored choice, or the default.  `ls` is for tests (read
 *  fresh each time). */
export function sprintStored(ls) {
  if (ls === undefined && _kept !== null) return _kept;
  const s = _store(ls);
  let v = null;
  try { v = s ? s.getItem(SPRINT_KEY) : null; } catch (e) { v = null; }
  const out = _valid(v) ? v : SPRINT_DEFAULT;
  if (ls === undefined) _kept = out;
  return out;
}

/** THE CHOICE on this page: the address for this visit, else the stored. */
export function sprintChoice(search, ls) {
  return sprintFromAddress(search) || sprintStored(ls);
}

/** Store a choice (Settings' row); returns what is stored.  The default is
 *  stored as nothing (a phone that never chose follows the game's default). */
export function setSprintChoice(id, ls) {
  const v = _valid(id) ? id : SPRINT_DEFAULT;
  const s = _store(ls);
  try {
    if (s) { if (v === SPRINT_DEFAULT) s.removeItem(SPRINT_KEY); else s.setItem(SPRINT_KEY, v); }
  } catch (e) { /* no storage: this visit only */ }
  if (ls === undefined) _kept = v;
  return v;
}
