/* ═══ v2.3.7198: CHARGE BUTTON IDLE GATE DRAWS ONLY WHAT CHANGES ═══
 *
 * ChargeButton.jsx previously called setTick unconditionally every 200 ms even
 * while hidden or idle (5 React commits/sec forever).  It now uses chargeLook()
 * + drawOnChange + readyFlash + React.startTransition, matching AbilityButtons,
 * ShieldButton, and SpecialButton (TRAPS §346).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chargeLook } from '../../src/game/chargeLook.js';
import { drawStore, drawNow } from '../../src/game/drawOnChange.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}

const skin = read('src/ui/panels/controlSkin.jsx');
const fm = /export const FLASH_MS = (\d+);/.exec(skin);
const rf0 = skin.indexOf('export function readyFlash(store, key, coolingNow, now) {');
const rf1 = skin.indexOf('\n}\n', rf0);
const FLASH_MS = fm ? Number(fm[1]) : 0;
const readyFlash = rf0 >= 0 && rf1 > rf0
  ? new Function('FLASH_MS', skin.slice(rf0, rf1 + 2).replace('export function readyFlash', 'return function readyFlash'))(FLASH_MS) : null;
check('0 readyFlash and FLASH_MS are read from controlSkin.jsx', typeof readyFlash === 'function' && FLASH_MS > 0, { FLASH_MS });

const baseSt = { cdLeft: 0, afford: true };
const baseOpts = { flash: false, held: 'up', phase: 'fight' };

/* ── 1. every rendered field changes the key ── */
{
  const rest = chargeLook(true, baseSt, baseOpts);
  const hid = chargeLook(false, baseSt, baseOpts);
  const cool = chargeLook(true, { cdLeft: 3000, afford: true }, baseOpts);
  const poor = chargeLook(true, { cdLeft: 0, afford: false }, baseOpts);
  const fl = chargeLook(true, baseSt, { ...baseOpts, flash: true });
  const held = chargeLook(true, baseSt, { ...baseOpts, held: 'down' });
  const calm = chargeLook(true, baseSt, { ...baseOpts, phase: 'calm' });
  const coolPoor = chargeLook(true, { cdLeft: 3000, afford: false }, baseOpts);
  check('1a cooling moves by the clock; rest and hidden do not', cool.moving === true && rest.moving === false && hid.moving === false);
  check('1b hiding or showing changes the key', hid.key !== rest.key);
  check('1c cooling changes the key', cool.key !== rest.key);
  check('1d cooling + unaffordable differs from cooling + affordable', coolPoor.key !== cool.key);
  check('1e stamina/afford changing changes the key', poor.key !== rest.key);
  check('1f ready flash on/off changes the key', fl.key !== rest.key);
  check('1g held face changes the key', held.key !== rest.key && held.key !== fl.key);
  check('1h thumb phase changes the key', calm.key !== rest.key);
  check('1i identical state produces identical key', chargeLook(true, { ...baseSt }, { ...baseOpts }).key === rest.key);
  check('1j null/false input is safe', chargeLook(false, null, null).key === 'off' && chargeLook(false, null, null).moving === false);
}

/* ── 2. played through drawOnChange across idle -> cast -> cooldown -> flash -> idle ── */
if (readyFlash) {
  const store = drawStore();
  const flashStore = Object.create(null);
  const CD = 4000;
  let cdUntil = 0;
  const lookAt = (now) => {
    const cdLeft = Math.max(0, cdUntil - now);
    const look = chargeLook(true, { cdLeft, afford: true }, {
      flash: (cooling) => readyFlash(flashStore, 'charge', cooling, now),
      held: 'up',
      phase: 'fight',
    });
    return drawNow(store, look.key, look.moving);
  };
  let t = 1000000;
  const first = lookAt(t);
  let idle = 0;
  for (let i = 0; i < 10; i++) { t += 200; if (lookAt(t)) idle++; }
  cdUntil = t + CD;
  let coolingDraws = 0, coolingTicks = 0;
  while (t + 200 < cdUntil) { t += 200; coolingTicks++; if (lookAt(t)) coolingDraws++; }
  const after = [];
  for (let i = 0; i < 15; i++) { t += 200; after.push(lookAt(t) ? 1 : 0); }
  check('2a at rest the poll draws zero times after initial draw', first === true && idle === 0, { first, idle });
  check('2b while cooling every tick draws to animate the arc', coolingTicks > 15 && coolingDraws === coolingTicks, { coolingDraws, coolingTicks });
  const afterDraws = after.reduce((a, b) => a + b, 0);
  check('2c flash starts and ends cleanly then returns to zero idle draws', afterDraws === 2 && after[after.length - 1] === 0, { after });
}

/* ── 3. ChargeButton.jsx wiring ── */
{
  const src = read('src/ui/panels/ChargeButton.jsx');
  check('3a ChargeButton gates its 200ms poll on chargeLook + drawOnChange + startTransition',
    /chargeLook/.test(src) && /drawStore/.test(src) && /drawNow/.test(src) && /startTransition/.test(src) && /readyFlash/.test(src));
  check('3b ChargeButton is wrapped in React.memo', /React\.memo/.test(src));
}

console.log('\ncharge-look: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
