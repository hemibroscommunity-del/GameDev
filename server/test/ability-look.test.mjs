/* ═══ v2.3.7191 (card PERF PR 12): THE BUTTONS' IDLE GATE DRAWS WHAT CHANGES ═══
 *
 * v2.3.7182 put the 200 ms polls of Whirlwind / Shield Bash, Block and
 * Special behind drawOnChange (a view draws again only when its KEY changes,
 * or while something on it moves by the clock).  Two of the keys were wrong:
 *   - Whirlwind / Shield Bash (AbilityButtons.jsx) read `cdLeft`, `ready`
 *     and `afford` off a list entry, which is `{ kind, st }` and has none of
 *     them: a constant key and `moving` never true.  A cast, its cooldown
 *     arc and its end were not drawn by the poll; the held face and the
 *     ready flash were not in the key at all.
 *   - Block and Special (and the two above) wrote data-flash="1" when a
 *     cooldown ended and had nothing to take it off: the flash's end was in
 *     no key, so with the page quiet the button pulsed until something else
 *     redrew it.
 * The first key is now one pure function (src/game/abilityLook.js); the
 * flash is in all three keys, from a store the look shares with the render.
 *
 *   1. THE KEY (abilityLook): a cooling button moves by the clock; the key
 *      changes with everything the render reads (a cast, mana or stamina
 *      running out, the weapon put away, the flash on and off, the face held
 *      and let go, the thumb's phase, a button joining the list) and with
 *      nothing else.
 *   2. PLAYED THROUGH drawOnChange: a cast, 6 s of cooldown, its end, the
 *      flash's 700 ms, then quiet -- drawn every look while it cools, once
 *      when the flash starts, once when it ends, and never again.
 *   3. THE TEXT: AbilityButtons' poll makes its key with abilityLook and
 *      reads no number off an entry (RED on v2.3.7182); each of the three
 *      buttons keeps its flash in a store its look and its render share, and
 *      its look's key holds the flash (RED on v2.3.7182).
 * Break proofs (tried by hand, 2026-12-07): `cooling` read off the entry in
 * abilityLook (`e.cdLeft`) -> 1a, 1b, 1c, 2b, 2c red; the flash out of its
 * key -> 1f, 2c red; the held face out -> 1g red; v2.3.7182's
 * AbilityButtons.jsx back -> 3a red; `|flash` out of ShieldButton's key, or
 * its v2.3.7182 file back -> 3b red; the same for SpecialButton -> 3c red.
 *
 * TRAPS §346 (one case): the Whirlwind and Shield Bash buttons' key is made from what their render reads, and a change of each drawn thing is a new key. Break: src/game/abilityLook.js: `cooling` read off the entry (`e.cdLeft`) -> FAIL (tried 2026-12-07).
 *
 * Pure node: abilityLook and the flash's bookkeeping (read from
 * controlSkin.jsx's text, which imports React) have no imports; drawOnChange
 * has one, the switches' reader (src/game/switches.js), which node reads
 * too. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { abilityLook } from '../../src/game/abilityLook.js';
import { drawStore, drawNow } from '../../src/game/drawOnChange.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}

/* the game's own readyFlash and FLASH_MS, from controlSkin.jsx */
const skin = read('src/ui/panels/controlSkin.jsx');
const fm = /export const FLASH_MS = (\d+);/.exec(skin);
const rf0 = skin.indexOf('export function readyFlash(store, key, coolingNow, now) {');
const rf1 = skin.indexOf('\n}\n', rf0);
const FLASH_MS = fm ? Number(fm[1]) : 0;
const readyFlash = rf0 >= 0 && rf1 > rf0
  ? new Function('FLASH_MS', skin.slice(rf0, rf1 + 2).replace('export function readyFlash', 'return function readyFlash'))(FLASH_MS) : null;
check('0 readyFlash and FLASH_MS are read from controlSkin.jsx', typeof readyFlash === 'function' && FLASH_MS > 0, { FLASH_MS });

const st = (o) => Object.assign({ visible: true, cdLeft: 0, cdFrac: 0, afford: true, equipped: true, engaged: true }, o);
const entry = (kind, o) => ({ kind, st: st(o) });
const none = { flash: () => false, held: () => 'up', phase: 'fight' };

/* ── 1. the key ── */
{
  const rest = abilityLook([entry('bash'), entry('whirl')], none);
  const cast = abilityLook([entry('bash'), entry('whirl', { cdLeft: 6000, cdFrac: 0 })], none);
  check('1a a button that is cooling moves by the clock (RED on v2.3.7182: never)', cast.moving === true && rest.moving === false, { rest, cast });
  check('1b ...and a cast changes the key', cast.key !== rest.key, { rest: rest.key, cast: cast.key });
  const mid = abilityLook([entry('bash'), entry('whirl', { cdLeft: 3000, cdFrac: 0.5 })], none);
  check('1c the arc\'s own progress is not in the key (it is drawn by `moving`)', mid.key === cast.key && mid.moving === true);
  const poor = abilityLook([entry('bash'), entry('whirl', { afford: false })], none);
  check('1d stamina or mana running out changes the key', poor.key !== rest.key);
  const bare = abilityLook([entry('bash'), entry('whirl', { equipped: false })], none);
  check('1e the weapon put away changes the key', bare.key !== rest.key && bare.key !== poor.key);
  const flash = abilityLook([entry('bash'), entry('whirl')], Object.assign({}, none, { flash: (k) => k === 'whirl' }));
  check('1f the ready flash is in the key (on, and off again)', flash.key !== rest.key);
  const held = abilityLook([entry('bash'), entry('whirl')], Object.assign({}, none, { held: (k) => (k === 'bash' ? 'down' : 'up') }));
  check('1g the held face is in the key (padHeld.js\'s rule)', held.key !== rest.key && held.key !== flash.key);
  const phase = abilityLook([entry('bash'), entry('whirl')], Object.assign({}, none, { phase: 'calm' }));
  check('1h the thumb\'s phase is in the key', phase.key !== rest.key);
  const one = abilityLook([entry('whirl')], none);
  check('1i a button joining or leaving the list changes the key', one.key !== rest.key);
  check('1j no list: an empty key, nothing moving', abilityLook(null, none).key === '' && abilityLook([], none).key === '' && abilityLook(null, none).moving === false);
  const same = abilityLook([entry('bash', { cdFrac: 0 }), entry('whirl', { visible: true })], { flash: () => false, held: () => 'up', phase: 'fight' });
  check('1k nothing the render reads changed: the same key', same.key === rest.key);
  check('1l a key is made with no flash or held given (a caller that has neither)', typeof abilityLook([entry('bash')]).key === 'string');
}

/* ── 2. a cast, played through drawOnChange on the poll's 200 ms ── */
if (readyFlash) {
  const store = drawStore();
  const flashStore = Object.create(null);
  const CD = 6000;
  let cdUntil = 0;
  const lookAt = (now) => {
    const cdLeft = Math.max(0, cdUntil - now);
    const list = [entry('whirl', { cdLeft, cdFrac: cdLeft > 0 ? 1 - cdLeft / CD : 0 })];
    const look = abilityLook(list, { phase: 'fight', held: () => 'up', flash: (kind, cooling) => readyFlash(flashStore, kind, cooling, now) });
    return drawNow(store, look.key, look.moving);
  };
  let t = 1000000;
  const first = lookAt(t);                       /* the first look always draws */
  let idle = 0;
  for (let i = 0; i < 10; i++) { t += 200; if (lookAt(t)) idle++; }
  cdUntil = t + CD;                              /* the cast */
  let cooling = 0, looks = 0;
  while (t + 200 < cdUntil) { t += 200; looks++; if (lookAt(t)) cooling++; }
  let after = [];
  for (let i = 0; i < 20; i++) { t += 200; after.push(lookAt(t) ? 1 : 0); }
  check('2a at rest the poll draws nothing', first === true && idle === 0, { first, idle });
  check('2b while the cooldown runs every look draws (' + cooling + ' of ' + looks + '): the arc closes (RED on v2.3.7182: none)', looks > 20 && cooling === looks, { cooling, looks });
  const draws = after.reduce((a, b) => a + b, 0);
  const lastDraw = after.lastIndexOf(1);
  check('2c the cooldown ends: drawn when the flash starts and once more when its ' + FLASH_MS + ' ms are up, then never (' + after.join('') + ')',
    draws === 2 && after[0] === 1 && (lastDraw + 1) * 200 >= FLASH_MS && (lastDraw + 1) * 200 <= FLASH_MS + 400, { after, draws, lastDraw });
}

/* ── 3. the text ── */
{
  const ab = read('src/ui/panels/AbilityButtons.jsx');
  const p0 = ab.indexOf('var id = setInterval(function () {');
  const p1 = ab.indexOf('}, 200);', p0);
  const poll = p0 >= 0 && p1 > p0 ? ab.slice(p0, p1) : '';
  check('3a AbilityButtons\' poll makes its key with abilityLook and reads no number off an entry (RED on v2.3.7182)',
    /abilityLook\(list,/.test(poll) && /drawNow\(st, look\.key, look\.moving\)/.test(poll)
    && !/\be\.(cdLeft|ready|afford)\b/.test(poll) && /readyFlash\(flashRef\.current, kind, cooling, now0\)/.test(poll), { poll: poll.slice(0, 200) });
  const flashShared = (file, name) => {
    const t = read(file);
    const q0 = t.indexOf('var id = setInterval(function () {');
    const q1 = t.indexOf('}, 200);', q0);
    const look = q0 >= 0 && q1 > q0 ? t.slice(q0, q1) : '';
    const inLook = /readyFlash\(flashRef\.current, 'one', [^;]*\);/.test(look) && /\(fl0 \? '\|flash' : ''\)/.test(look);
    const inRender = /var flash = readyFlash\(flashRef\.current, 'one', /.test(t.slice(q1 > 0 ? q1 : 0));
    check('3' + name + ' ' + file.split('/').pop() + ': the flash is in the look\'s key, from the store the render reads (RED on v2.3.7182)',
      inLook && inRender && !/useReadyFlash/.test(t), { inLook, inRender });
  };
  flashShared('src/ui/panels/ShieldButton.jsx', 'b');
  flashShared('src/ui/panels/SpecialButton.jsx', 'c');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all ability-look checks passed');
