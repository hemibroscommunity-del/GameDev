/* ═══ v2.3.7112: A PAGE THAT HAS STOPPED TRYING SAYS WHY (card OG) ═══
 *
 * The loading screen's and the veil's words (serverReady.js serverHoldText)
 * read the server's state only, so a page that stopped on purpose before its
 * first join -- another window took the account, the operator froze it, the
 * AFK logout -- still said "Still connecting... Hang on, we keep trying" over
 * its own banner, which the loading screen covers.  Now such a stop says its
 * own words: the words its banner or popup already shows, none new (TRAPS
 * §305).  The page's rules, read from its files: it imports nothing from
 * server/src, deploys nothing.  The function's own text runs here with the
 * page's state stood in.
 *
 *   §1 a stopped page says its stop's words; ready says nothing; any other
 *      phase the words of before (a fresh wait, "Connecting", "Still
 *      connecting... we keep trying", the lost line, a server not up);
 *   §2 each stop's words are, verbatim, what that stop already shows
 *      (wsClient.js: the banner, or the frozen popup without its icon);
 *   §3 each stop is a phase of the connection door (connectionDoor.js), and
 *      a stop that retries (full, linger, locked) is not among them.
 *
 * The dodge (planted once and seen red): the stop's lookup removed: §1.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';   /* wsClient.js by its system (tests-by-system) */

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const SRC = new URL('../../src/', import.meta.url).pathname;
const SR = readFileSync(join(SRC, 'networking/serverReady.js'), 'utf8');
const CD = readFileSync(join(SRC, 'game/connectionDoor.js'), 'utf8');
const WS = [...readSystem('wire').values()].join('\n');
function fnText(src, head) {
  const i = src.indexOf(head);
  if (i < 0) return '';
  const j = src.indexOf('\n}\n', i);
  return src.slice(i, j < 0 ? undefined : j + 2);
}

/* the table, read as written */
const m = SR.match(/const STOP_WORDS = new Map\(\[([\s\S]*?)\]\);/);
const STOP = new Map(m ? [...m[1].matchAll(/\['([a-z]+)', '([^']+)'\]/g)].map((x) => [x[1], x[2]]) : []);
check('§0 the stops\' table read (superseded, frozen, idle)', STOP.size === 3 && STOP.has('superseded') && STOP.has('frozen') && STOP.has('idle'), [...STOP.keys()]);

/* §1 the function itself, the page's state stood in */
const fn = fnText(SR, 'export function serverHoldText(');
const run = (st, ms, phase) => new Function('getState', '_state', 'STOP_WORDS', fn.replace(/^export /, '') + '\nreturn serverHoldText(ST, MS);'.replace('ST', JSON.stringify(st)).replace('MS', String(ms)))(
  () => (phase === undefined ? null : { _realtimeStatus: phase }), { ready: false, reason: 'waiting', since: 0 }, STOP);
const wait = { ready: false, reason: 'waiting', since: 0 };
check('§1 a stopped page says its stop\'s words, at once and later (the dodge: the lookup removed)',
  [...STOP].every(([ph, w]) => run(wait, 0, ph) === w && run(wait, 60000, ph) === w && run({ ready: false, reason: 'lost' }, 0, ph) === w), [...STOP].map(([ph]) => run(wait, 60000, ph)));
check('§1b ready says nothing, whatever the phase', run({ ready: true }, 60000, 'superseded') === '' && run({ ready: true }, 60000, 'connected') === '');
check('§1c any other phase (or no page) the words of before',
  run(wait, 1000, 'connecting') === '' && /^Connecting to BroTown/.test(run(wait, 10000, 'connecting'))
  && /we keep trying\.$/.test(run(wait, 60000, 'disconnected')) && /we keep trying\.$/.test(run(wait, 60000))
  && /^Reconnecting to BroTown/.test(run({ ready: false, reason: 'lost' }, 0, 'disconnected'))
  && /isn.t fully up yet/.test(run({ ready: false, reason: 'missing:prog3' }, 0, 'full')),
  [run(wait, 60000, 'disconnected'), run({ ready: false, reason: 'lost' }, 0, 'disconnected')]);

/* §2 each stop's words are what it already shows */
const said = {
  superseded: /connTo\(S, 'superseded'\);\s*showResumeBanner\('([^']+)', 'Play here instead'\);/,
  idle: /connTo\(S, 'idle'\);\s*showResumeBanner\('([^']+)', "I'm back"\);/,
  frozen: /pushDmgPopup\(S, S\.player\.x, S\.player\.y - 30, '\u{1F9CA} ([^']+)', '#60a5fa', \{ ttl: 6 \}\);/u,
};
for (const [ph, w] of STOP) {
  const mm = said[ph] && WS.match(said[ph]);
  check('§2 ' + ph + ': its words are its own banner\'s or popup\'s, verbatim', !!mm && mm[1] === w, { want: w, got: mm && mm[1] });
}

/* §3 phases of the connection door; none that retries */
const cm = CD.match(/export const CONN_PHASES = Object\.freeze\(\[([\s\S]*?)\]\);/);
const PH = cm ? [...cm[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]) : [];
check('§3 each stop is a phase of the connection door', PH.length > 5 && [...STOP.keys()].every((k) => PH.includes(k)), PH);
check('§3b no stop that retries by itself is among them (full, linger, locked, disconnected, connecting)',
  ['full', 'linger', 'locked', 'disconnected', 'connecting', 'connected'].every((k) => !STOP.has(k)));

console.log(`\nhold-words: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
