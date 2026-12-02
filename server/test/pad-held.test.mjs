/* ═══ v2.3.6945: A CONTROLLER BUTTON STAYS PRESSED WHILE WHAT IT DOES IS ACTIVE (card OG part 25; src/game/padHeld.js) ═══
 *
 * The owner, 2026-12-02: "New beveled buttons should stay depressed while active. ... Skateboarding button
 * depressed while skateboard active. Jump button depressed until jump cycle is complete and awaits another
 * button press. Etc."  The ONE rule, played on the module:
 *
 *   1. each control's facts hold it down, and nothing else does: Jump in the air and the landing's rest,
 *      Skate riding, Block the shield up, Charge and Shield Bash their dash, Special armed or queued,
 *      Whirlwind its windup;
 *   2. the jump's cycle: down from the press, through the air, through the landing's rest, and up exactly
 *      when jump.js would take a press again (jumpRefusal null);
 *   3. a dash's facts: only its own kind, only inside its window;
 *   4. an unknown control or a prototype key is up; no facts is up;
 *   5. the CSS shows the PRESSED twin for data-held, the owner's art only, and every button of the
 *      controller that has an active state hands padHeld its facts.
 *
 * Imports the client module only (no worker code).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAD_HOLDS, padHeld, jumpFacts, dashFacts } from '../../src/game/padHeld.js';
import { jumpRefusal, JUMP_MS, JUMP_REST_MS, startJump, endJump } from '../../src/game/jump.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let passes = 0, failures = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { failures++; console.log('  FAIL ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }
}

/* ── 1. the table ── */
{
  const want = { jump: ['air', 'landing'], skate: ['riding'], block: ['shieldUp'], charge: ['dashing'], special: ['armed', 'queued'], whirl: ['windup'], bash: ['dashing'] };
  check('1a. the table names exactly these controls and facts', JSON.stringify(PAD_HOLDS) === JSON.stringify(want), PAD_HOLDS);
  const bad = [];
  for (const k of Object.keys(PAD_HOLDS)) {
    if (padHeld(k, {}) !== 'up') bad.push([k, 'no facts']);
    for (const f of PAD_HOLDS[k]) {
      if (padHeld(k, { [f]: true }) !== 'down') bad.push([k, f, 'true']);
      if (padHeld(k, { [f]: 1 }) !== 'up') bad.push([k, f, 'truthy is not true']);
    }
    /* another control's fact never holds this one */
    for (const o of Object.keys(PAD_HOLDS)) for (const f of PAD_HOLDS[o]) if (!PAD_HOLDS[k].includes(f) && padHeld(k, { [f]: true }) !== 'up') bad.push([k, 'by', o, f]);
  }
  check('1b. each control down on any of its own facts, up on none, never on another\'s', bad.length === 0, bad);
  check('1c. Skate: riding down, off up', padHeld('skate', { riding: true }) === 'down' && padHeld('skate', { riding: false }) === 'up');
  check('1d. Block: the shield up down, lowered up', padHeld('block', { shieldUp: true }) === 'down' && padHeld('block', { shieldUp: false }) === 'up');
}

/* ── 2. the jump's cycle ── */
{
  const S = { player: { x: 0, y: 0 }, rpg: { hp: 10 } };
  const t0 = 1_000_000;
  check('2a. on the ground before a jump: up', padHeld('jump', jumpFacts(S, t0)) === 'up' && jumpRefusal(S, t0) === null);
  startJump(S, t0, 0, 0);
  const seen = [];
  for (let t = t0; t < t0 + JUMP_MS; t += 25) seen.push(padHeld('jump', jumpFacts(S, t)));
  check('2b. through the air (every 25 ms of ' + JUMP_MS + '): down', seen.every((v) => v === 'down'), seen);
  const land = t0 + JUMP_MS;
  endJump(S, land);
  const rest = [];
  for (let t = land; t < land + JUMP_REST_MS; t += 10) rest.push([padHeld('jump', jumpFacts(S, t)), jumpRefusal(S, t)]);
  check('2c. through the landing\'s rest (' + JUMP_REST_MS + ' ms): down, and a press is still refused', rest.every(([v, why]) => v === 'down' && why === 'landing'), rest);
  check('2d. at the rest\'s end: up exactly when a press may jump again',
    padHeld('jump', jumpFacts(S, land + JUMP_REST_MS)) === 'up' && jumpRefusal(S, land + JUMP_REST_MS) === null);
  check('2e. no state: up', padHeld('jump', jumpFacts(null, t0)) === 'up' && padHeld('jump', jumpFacts({}, t0)) === 'up');
}

/* ── 3. a dash ── */
{
  const S = { _bashDash: { kind: 'sworddash', until: 2000 } };
  check('3a. Charge down inside its dash\'s window, up at its end', padHeld('charge', dashFacts(S, 'sworddash', 1999)) === 'down' && padHeld('charge', dashFacts(S, 'sworddash', 2000)) === 'up');
  check('3b. a sword dash never holds Shield Bash, nor a bash Charge',
    padHeld('bash', dashFacts(S, 'bash', 1500)) === 'up' && padHeld('charge', dashFacts({ _bashDash: { kind: 'bash', until: 2000 } }, 'sworddash', 1500)) === 'up');
  check('3c. no dash: up', padHeld('charge', dashFacts({}, 'sworddash', 1)) === 'up' && padHeld('bash', dashFacts(null, 'bash', 1)) === 'up');
}

/* ── 4. what is not a control ── */
check('4. an unknown control, a prototype key or no facts: up',
  padHeld('attack', { air: true, riding: true }) === 'up' && padHeld('__proto__', { riding: true }) === 'up'
  && padHeld('toString', { riding: true }) === 'up' && padHeld('constructor', {}) === 'up' && padHeld('skate', null) === 'up');

/* ── 5. the wiring ── */
{
  const css = fs.readFileSync(path.join(REPO, 'src/styles/game.css'), 'utf8');
  check('5a. game.css shows a face\'s PRESSED twin for data-held, the owner\'s art only',
    /\.bt-pad\[data-art="2"\]\[data-held="1"\] \.bt-pad-face>img\[data-down\]\{visibility:visible\}/.test(css));
  check('5b. ...and a tier button\'s blank PRESSED (Whirlwind, Shield Bash)', /\.bt-skin\[data-metal="padart"\]\[data-held="1"\]::before/.test(css));
  const skin = fs.readFileSync(path.join(REPO, 'src/ui/panels/controlSkin.jsx'), 'utf8');
  check('5c. the skin writes data-held from its `held` prop (the controller\'s face and the tier\'s)', (skin.match(/'data-held': props\.held === 'down'/g) || []).length === 2);
  const wired = { 'JumpButton.jsx': "padHeld('jump'", 'RideButton.jsx': "padHeld('skate'", 'ShieldButton.jsx': "padHeld('block'", 'ChargeButton.jsx': "padHeld('charge'", 'SpecialButton.jsx': "padHeld('special'", 'AbilityButtons.jsx': 'padHeld(kind' };
  const miss = Object.keys(wired).filter((f) => !fs.readFileSync(path.join(REPO, 'src/ui/panels', f), 'utf8').includes(wired[f]));
  check('5d. every button with an active state hands padHeld its facts (' + Object.keys(wired).length + ')', miss.length === 0, miss);
  check('5e. the attack\'s idle no longer dims (game.css: no data-rstate="idle" rule on the controller\'s faces)', !/\.bt-rjoy-base\[data-pad\]\[data-rstate="idle"\]/.test(css));
}

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
