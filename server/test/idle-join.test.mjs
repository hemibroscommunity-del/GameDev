/* ═══ v2.3.7111: THE AFK LOGOUT ONLY LOGS OUT A PAGE THE SERVER LET IN (card OG) ═══
 *
 * A page frozen past IDLE_LOGOUT_MS between Play and its join (a phone locked
 * right after Play; the first page of a slow box) thawed, opened its line,
 * and BroTown's 2 s slot hung it up at once (`idleLogout`, 4006: its last
 * input was the Play tap) -- a page that never joined.  The "You were away"
 * banner lay under the loading veil ("Still connecting... we keep trying")
 * while nothing tried (qa-facing; docs/plan/debts.md).  The page's rules,
 * read from its files: it imports nothing from server/src, deploys nothing.
 *
 *   §1 idleLogout returns before it hangs up unless the server let the page
 *      in (serverReady.js's state, ready only after a state_sync);
 *   §2 that state is the one state_sync sets and an ordinary drop clears;
 *   §3 a joined page is logged out as before: the caller (BroTown's 2 s
 *      slot, IDLE_LOGOUT_MS 2 min) and the close (4006 'idle timeout')
 *      unchanged;
 *   §4 the page's FIRST entry into the world ends its Play press: the AFK
 *      clock starts there (else the late join was hung up the moment it
 *      landed), once a page.
 *
 * The dodges (each planted once and seen red): D1 the guard removed: §1;
 * D2 the first entry not stamped: §4.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';   /* the big files by their system, never their path (tests-by-system) */

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const SRC = new URL('../../src/', import.meta.url).pathname;
const WS = [...readSystem('wire').values()].join('\n');
const SR = readFileSync(join(SRC, 'networking/serverReady.js'), 'utf8');
const BT = [...readSystem('ui').values()].join('\n');

const i0 = WS.indexOf('idleLogout: function idleLogout() {');
const body = i0 >= 0 ? WS.slice(i0, WS.indexOf('\n      },', i0)) : '';
/* §1 */
const guard = body.indexOf("if (!ws || ws.readyState !== WebSocket.OPEN || !getServerReadyState().ready) return;");
check('§1 idleLogout returns unless the server let the page in (the dodge: the guard removed)', guard > 0 && guard < body.indexOf('_old.close('), body.slice(0, 300));
check('§1b ...the state read from serverReady.js', /import \{[^}]*\bgetServerReadyState\b[^}]*\} from '@\/networking\/serverReady\.js';/.test(WS));
/* §2 */
check('§2 ready only through markServerReady (state_sync with the caps) and cleared by resetServerReady',
  /export function getServerReadyState\(\) \{ return _state; \}/.test(SR) && /_set\(true, null\);/.test(SR) && /export function resetServerReady\(reason\) \{ _set\(false, reason \|\| 'lost'\); \}/.test(SR)
  && /const _srvReady = markServerReady\(S\._serverCaps\);/.test(WS) && /resetServerReady\('lost'\);/.test(WS));
/* §3 */
check('§3 a joined page as before: the 2 s slot past IDLE_LOGOUT_MS (2 min) calls it, and it closes 4006 idle timeout',
  /var IDLE_LOGOUT_MS = 120000;/.test(BT) && /Date\.now\(\) - \(S\._lastInputAt \|\| Date\.now\(\)\) > IDLE_LOGOUT_MS\) \{\s*S\.channel\.idleLogout\(\);/.test(BT)
  && /_old\.close\(4006, 'idle timeout'\)/.test(body), body.slice(-400));

/* §4 */
check('§4 the first state_sync that lets the page in restarts the AFK clock, once a page (D2)',
  /const _srvReady = markServerReady\(S\._serverCaps\);[\s\S]{0,700}?if \(_srvReady && !_firstIn\) \{ _firstIn = true; S\._lastInputAt = Date\.now\(\); \}/.test(WS)
  && /var _firstIn = false;/.test(WS) && (WS.match(/_firstIn = true/g) || []).length === 1);

console.log(`\nidle-join: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
