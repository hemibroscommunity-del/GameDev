/* ═══ v2.3.7420: THE LOGIN KEY, MASKED UNTIL REVEALED (card ACC PR 1; screen 132) ═══
 *
 * The Account page's key card draws from src/game/keyMask.js.  This suite
 * imports nothing from server/src: it tests the page's own rule, and does not
 * deploy.
 *
 *   1. THE TRANSITION: a card opens masked; Reveal shows; the toggle flips;
 *      every way of leaving (hide, leave, background, fold, unmount) masks
 *      again, from shown or masked; a name nobody knows never reveals;
 *   2. THE CELLS: masked, eight cells numbered 1 to 8 with NO word anywhere in
 *      them; revealed, the words in order; a key of any other shape never
 *      leaks a word through the masked form;
 *   3. THE CARD: its source draws only through keyCells (no `phrase.split` of
 *      its own), holds no value in the hidden field while masked, and masks
 *      on the band's fold and the app's background. */
import { readFileSync } from 'node:fs';
import { keyReveal, keyCells, MASK_TEXT, MASKING_EVENTS } from '../../src/game/keyMask.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* ── 1. the transition ── */
check('1a Reveal shows', keyReveal(false, 'reveal') === true);
check('1b the toggle flips both ways', keyReveal(false, 'toggle') === true && keyReveal(true, 'toggle') === false);
for (const ev of MASKING_EVENTS) check(`1c ${ev} masks, from shown and from masked`, keyReveal(true, ev) === false && keyReveal(false, ev) === false, ev);
check('1d the masking events are the five ways out', MASKING_EVENTS.join() === 'hide,leave,background,fold,unmount', MASKING_EVENTS);
check('1e a stray name never reveals', keyReveal(false, '__proto__') === false && keyReveal(false, undefined) === false && keyReveal(true, 'nonsense') === false && keyReveal(false, 'constructor') === false);

/* ── 2. the cells ── */
const KEY = 'slept-hash-quilt-amber-river-frost-delta-lunar';
const masked = keyCells(KEY, false);
check('2a eight cells, numbered 1 to 8', masked.length === 8 && masked.every((c, i) => c.n === i + 1), masked);
check('2b masked: no word in any cell', masked.every((c) => c.word === null && c.text === MASK_TEXT) && !JSON.stringify(masked).match(/slept|hash|quilt|amber|river|frost|delta|lunar/), masked);
check('2c the mask is dots, no letter', !/[a-z0-9]/i.test(MASK_TEXT) && MASK_TEXT.length === 4, MASK_TEXT);
const shown = keyCells(KEY, true);
check('2d revealed: the words in order', shown.map((c) => c.word).join('-') === KEY && shown.every((c) => c.text === c.word), shown);
check('2e no key, no cells', keyCells('', false).length === 0 && keyCells(null, true).length === 0 && keyCells(undefined, false).length === 0);

/* ── 3. the card ── */
{
  const card = src('src/ui/account/AccountKeyCard.jsx');
  check('3a the card draws its words only through keyCells', /keyCells\(phrase, revealed\)/.test(card) && !/phrase\.split\(/.test(card));
  check('3b the hidden field holds no value for an eight-word key', /\.\.\.\(hideField \? \{\} : \{ value: phrase \}\)/.test(card));
  check('3c the band folded masks it', /dashMinBus\.subscribe/.test(card) && /mask\('fold'\)/.test(card));
  check('3d the app in the background masks it', /visibilitychange/.test(card) && /pagehide/.test(card) && /mask\('background'\)/.test(card));
  check('3e it opens masked', /useState\(false\);[\s\S]{0,200}const inputRef/.test(card) && /const \[revealed, setRevealed\] = useState\(false\)/.test(card));
  const panel = src('src/ui/mobile/dash/AccountPanel.jsx');
  check('3f Log out comes after the key card on the page', panel.indexOf('<AccountKeyCard />') > 0 && panel.indexOf('<AccountKeyCard />') < panel.indexOf('data-account-door={many'));
}

console.log(failures ? `key-mask: ${failures} FAILED, ${passes} passed` : `key-mask: all ${passes} passed`);
process.exit(failures ? 1 : 0);
