/* ═══ v2.3.7420: THE LOGIN KEY, MASKED UNTIL REVEALED (card ACC PR 1; screen 132) ═══
 *
 * The Account page's key card draws from src/game/keyMask.js.  This suite
 * imports nothing from server/src: it tests the page's own rule and the
 * card's own drawing, and does not deploy.
 *
 *   1. THE TRANSITION: a card opens masked; Reveal shows; the toggle flips;
 *      every masking event the card sends (the app to the background, the
 *      band folded) masks again, from shown or masked; the page's own events
 *      map to them (pagehide and a hidden page mask; coming back masks and
 *      reveals nothing); a name nobody knows never reveals;
 *   2. THE CELLS: masked, eight cells numbered 1 to 8 with NO word anywhere in
 *      them; revealed, the words in order; a key of any other shape never
 *      leaks a word through the masked form;
 *   3. THE CARD, DRAWN (src/ui/account/AccountKeyView.jsx, bundled with
 *      esbuild and drawn without React: tools/guards/lib/jsxText.mjs): the
 *      markup a player's page would hold, attributes included.  Masked, no
 *      word and no key anywhere in it (the hidden Copy field's value is
 *      empty); revealed, the eight words in order; the page's top row is
 *      Reveal, Copy, then the door at its end, above the heading and the
 *      cells (the audit of #2673: sideways the page is 50 px tall); no
 *      aria-pressed beside a label that says the state; an old key keeps its
 *      one-line field and has no Reveal; a guest gets the door and no key;
 *   4. THE CONTINUE FORM's sign-out line no longer carries the key. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyKeyFromField, keyReveal, keyCells, keyMaskOnPage, MASK_TEXT, MASKING_EVENTS } from '../../src/game/keyMask.js';
import { SAY as SAY_LOGIN } from '../../src/data/say/accountLogin.js';
import { bundleViews, html, textOf, loadEsbuild } from '../../tools/guards/lib/jsxText.mjs';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
/* v2.3.7420: a denied clipboard or a selection exception must clear the hidden field too. */
for (const mode of ['ok', 'denied', 'throws', 'select']) {
  const field = { value: '', focus() {}, select() { if (mode === 'select') throw Error(); }, blur() {} };
  const ok = copyKeyFromField(field, 'example', true, () => {
    if (mode === 'throws') throw Error();
    return mode === 'ok' && field.value === 'example';
  });
  check('fallback ' + mode + ': accurate result, empty field', ok === (mode === 'ok') && field.value === '');
}
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/* ── 1. the transition ── */
check('1a Reveal shows', keyReveal(false, 'reveal') === true);
check('1b the toggle flips both ways', keyReveal(false, 'toggle') === true && keyReveal(true, 'toggle') === false);
for (const ev of MASKING_EVENTS) check(`1c ${ev} masks, from shown and from masked`, keyReveal(true, ev) === false && keyReveal(false, ev) === false, ev);
check('1d the masking events are the two the card sends', MASKING_EVENTS.join() === 'background,fold', MASKING_EVENTS);
check('1e a stray name never reveals', keyReveal(false, '__proto__') === false && keyReveal(false, undefined) === false && keyReveal(true, 'nonsense') === false && keyReveal(false, 'constructor') === false);
check('1f the page hidden, or leaving it, is the background', keyMaskOnPage('visibilitychange', 'hidden') === 'background' && keyMaskOnPage('pagehide', 'visible') === 'background' && keyMaskOnPage('pagehide', 'hidden') === 'background');
check('1g the page coming back masks nothing (and so reveals nothing)', keyMaskOnPage('visibilitychange', 'visible') === null && keyMaskOnPage('focus', 'hidden') === null && keyMaskOnPage(undefined, undefined) === null);
check('1h a revealed card, then the app to the background: masked', keyReveal(keyReveal(false, 'reveal'), keyMaskOnPage('visibilitychange', 'hidden')) === false);

/* ── 2. the cells ── */
const KEY = 'slept-hash-quilt-amber-river-frost-delta-lunar';
const WORDS = KEY.split('-');
const masked = keyCells(KEY, false);
check('2a eight cells, numbered 1 to 8', masked.length === 8 && masked.every((c, i) => c.n === i + 1), masked);
check('2b masked: no word in any cell', masked.every((c) => c.word === null && c.text === MASK_TEXT) && !JSON.stringify(masked).match(/slept|hash|quilt|amber|river|frost|delta|lunar/), masked);
check('2c the mask is dots, no letter', !/[a-z0-9]/i.test(MASK_TEXT) && MASK_TEXT.length === 4, MASK_TEXT);
const shown = keyCells(KEY, true);
check('2d revealed: the words in order', shown.map((c) => c.word).join('-') === KEY && shown.every((c) => c.text === c.word), shown);
check('2e no key, no cells', keyCells('', false).length === 0 && keyCells(null, true).length === 0 && keyCells(undefined, false).length === 0);

/* ── 3. the card, drawn ── */
const wordIn = (s) => WORDS.filter((w) => new RegExp('(^|[^a-z])' + w + '([^a-z]|$)').test(String(s).toLowerCase()));
/* the elements of a drawn tree in document order, function components called through (as html() does) */
function walk(el, out = []) {
  if (el === null || el === undefined || typeof el !== 'object') return out;
  if (Array.isArray(el)) { for (const k of el) walk(k, out); return out; }
  if (!el.$el) return out;
  if (typeof el.type === 'function') return walk(el.type(el.props), out);
  if (typeof el.type === 'string') out.push(el);
  walk(el.props.children, out);
  return out;
}
const dataBt = (el) => (el.props && el.props['data-bt']) || null;
const findBt = (list, id) => list.find((e) => dataBt(e) === id) || null;

if (!loadEsbuild(ROOT)) check('3. esbuild loads (npm install in the root or server/)', false);
else {
  const V = await bundleViews(ROOT, "export * from './src/ui/account/AccountKeyView.jsx'; export { createElement } from 'react';");
  const DOOR = V.createElement('button', { type: 'button', 'data-account-door': 'logout' }, 'Log out');
  const draw = (props) => V.createElement(V.AccountKeyView, { phrase: KEY, isNew: true, revealed: false, copied: false, door: DOOR, inputRef: null, onReveal() {}, onCopy() {}, ...props });

  const m = html(draw({}));
  check('3a masked: no word of the key and not the key anywhere in the markup (text, attributes, the field)', wordIn(m).length === 0 && !m.includes(KEY) && !m.includes(WORDS.join(' ')), wordIn(m));
  check('3b masked: eight numbered cells of dots, and the list says so', /data-keyshown="0"/.test(m) && textOf(m).includes('1 ' + MASK_TEXT) && textOf(m).includes('8 ' + MASK_TEXT) && /aria-label="Login Key, hidden"/.test(m), textOf(m).slice(0, 160));
  const r = html(draw({ revealed: true }));
  const rt = textOf(r);
  check('3c revealed: the eight words, numbered, in order', /data-keyshown="1"/.test(r) && WORDS.every((w, i) => rt.includes((i + 1) + ' ' + w)) && rt.indexOf('1 ' + WORDS[0]) < rt.indexOf('8 ' + WORDS[7]), rt.slice(0, 200));
  check('3d Reveal says the state in its label (Reveal key / Hide key), no aria-pressed anywhere', textOf(m).includes('Reveal key') && rt.includes('Hide key') && !/aria-pressed/.test(m + r));

  const els = walk(draw({}));
  const row = findBt(els, 'account-keycard-row');
  const rowEls = row ? walk(row.props.children) : [];
  const order = rowEls.filter((e) => e.type === 'button' || e.type === 'input').map((e) => (e.type === 'input' ? 'field' : dataBt(e) || (e.props['data-account-door'] ? 'door' : '?')));
  check('3e the top row: the hidden field, Reveal, Copy, then the door, in that order', order.join() === 'field,account-keycard-reveal,account-keycard-copy,door', order);
  const firstButton = els.find((e) => e.type === 'button');
  check('3f the card\'s first control is Reveal, never the door', !!firstButton && dataBt(firstButton) === 'account-keycard-reveal', firstButton && firstButton.props);
  const iRow = els.indexOf(row), iWords = els.findIndex((e) => dataBt(e) === 'account-keycard-words');
  const iHead = els.findIndex((e) => e.type === 'div' && textOf(html(e)) === 'Your Login Key');
  check('3g the row comes before the heading and the cells (the first view holds Reveal and Log out)', iRow === 1 && iHead > iRow && iWords > iHead, { iRow, iHead, iWords });
  const doorWrap = findBt(els, 'account-keycard-door');
  check('3h the door is set apart at the row\'s far end', !!doorWrap && doorWrap.props.style && doorWrap.props.style.marginLeft === 'auto' && doorWrap.props.style.paddingLeft >= 10 && rowEls[rowEls.length - 1] === DOOR, doorWrap && doorWrap.props.style);
  const field = rowEls.find((e) => e.type === 'input');
  check('3i the hidden Copy field is controlled and empty, out of the tab order', !!field && field.props.value === '' && field.props.tabIndex === -1 && field.props.readOnly === true, field && field.props);
  const btns = rowEls.filter((e) => e.type === 'button' && e !== DOOR);
  check('3j Reveal and Copy wear the game\'s focus ring class, and are 44 px tall', btns.length === 2 && btns.every((b) => /\bbt-keycard-btn\b/.test(b.props.className || '') && b.props.style.minHeight >= 44), btns.map((b) => b.props.className));

  const o = walk(draw({ phrase: 'oldkey123', isNew: false }));
  const oInputs = o.filter((e) => e.type === 'input');
  check('3k an old key: no Reveal, no cells, its one-line field holds it (controlled), Copy and the door in the row',
    !findBt(o, 'account-keycard-reveal') && !findBt(o, 'account-keycard-words') && oInputs.length === 1 && oInputs[0].props.value === 'oldkey123'
    && !!findBt(o, 'account-keycard-copy') && !!findBt(o, 'account-keycard-door'), oInputs.map((e) => e.props.value));
  const g = walk(draw({ phrase: null, isNew: false }));
  check('3l a guest: no key, no Reveal, the door still drawn', !findBt(g, 'account-keycard-reveal') && !findBt(g, 'account-keycard') && !!findBt(g, 'account-keycard-guest') && g.includes(DOOR));
}

/* ── 4. the continue form's sign-out line ── */
check('4a the sign-out warning names no key (it used to print this character\'s eight words under a masked card)', !/\{key\}/.test(SAY_LOGIN['accountLogin.signOutWarn']) && /Login Key/.test(SAY_LOGIN['accountLogin.signOutWarn']), SAY_LOGIN['accountLogin.signOutWarn']);

console.log(failures ? `key-mask: ${failures} FAILED, ${passes} passed` : `key-mask: all ${passes} passed`);
process.exit(failures ? 1 : 0);
