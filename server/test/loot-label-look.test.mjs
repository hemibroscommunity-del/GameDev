/* ═══ v2.3.7191 (card PERF PR 12): THE GROUND LOOT'S LABELS LOOK AS THEY DID ═══
 *
 * The eight labels of _updateGroundLoot (effectsRenderer.js) were each
 * written as a spread of a base style with a size, weight or colour of its
 * own: `{ ...LABEL_STYLE, fontSize: 7, fontWeight: '700' }`.  A spread of a
 * Pixi TextStyle loses what it adds (TRAPS section 254; textRelease.js): the
 * base's private fields are written back over them, so every one was DRAWN
 * as its base, 11 px, regular, white.  That is the look the owner has seen.
 * v2.3.7180 swapped the spreads for clones WITH the overrides, and a clone
 * applies them: the names on a pile and the coin count went to 7 px bold,
 * the coin count from white to gold, the death pile's skull to 27 px, its
 * countdown to 12 px bold, "N items" to 10.5 px bold, the old weapon drop's
 * emoji to 16 px, in a performance change that said nothing of the look.
 * Measured with Pixi 8.17.1's own Text and TextStyle (the fixer's report;
 * this suite holds no Pixi: Server CI installs server/ only).
 *
 * The rule (TRAPS sections 254 and 305): a label already written that way
 * is drawn as the owner has seen it, and a fix never turns on something
 * nobody has seen.  So each of the eight is its base's clone with nothing
 * set on it, and the sizes the code asked for are the owner's question.
 *
 *   1. THE EIGHT SITES: found in _updateGroundLoot's text, in their order;
 *      each style is `cloneTextStyle(BASE)` on its own base and nothing
 *      more (RED on v2.3.7180: eight with a size, six with a weight, one
 *      with a colour; RED on the spread before it, which is the trap).
 *   2. WHAT IS DRAWN: each site's own style expression, run with the REAL
 *      cloneTextStyle (textFill.js's text) on a stand-in that does what
 *      Pixi's TextStyle does (its constructor writes every key it is given,
 *      the private fields last; clone() is a new style of the public
 *      values), then made a style the way a Text makes one: the base's
 *      size, weight, fill and font, on a style of its own (RED on
 *      v2.3.7180; green on the spread, which drew the same).
 *   3. THE BASES: LABEL_STYLE and LABEL_STYLE_EMOJI are 11 px, regular,
 *      white; the first with its 2 px shadow.  The eight labels' look IS
 *      the base's, so a change there is a change to all of them.
 *   4. NOTHING AFTER: no later write to a size, weight or scale of these
 *      Texts; the fill is set each frame on four of them (the countdown,
 *      the two weapon names, the rare line) and on no other: the coin count
 *      stays the base's white.
 *   5. THE HELPER: cloneTextStyle(base) with nothing else is the base's
 *      clone, untouched, and never the base itself.
 *
 * Break proofs (each tried 2026-12-07 on a copy of the tree, never on the
 * shared file): v2.3.7180's effectsRenderer.js -> 1b, 2a red; the spread's
 * (89a8831f) -> 1b, 1c red (2a green: it drew the same); the weapon name
 * back to `cloneTextStyle(LABEL_STYLE, 7, null, '700')` -> 1b, 2a red;
 * `Object.assign(cloneTextStyle(LABEL_STYLE), { fontSize: 7 })` -> 1b, 2a
 * red; `style: LABEL_STYLE` (the base itself, which a fill would then
 * paint for every label) -> 1b, 2a red; `l._pixiCount.style.fontSize = 9;`
 * -> 4a red; `setTextFill(l._pixiLabel, '#f5c542');` under the coin count
 * -> 4b, 4c red; LABEL_STYLE's fontSize 12 -> 3a, 2b red; a ninth label on
 * LABEL_STYLE -> 1a red (and 1b, 2a, 4c with it: they go by place).  And
 * the reading by system: the renderer's file under another name in its
 * folder -> green (as it should be); a second render file that holds the
 * method, or the method's file outside the render system -> 0a red (and
 * what stands on it).
 *
 * TRAPS §254 (one case): the ground loot's eight labels are each their base's clone with nothing set, drawn as the spreads they were written as drew them. Break: effectsRenderer.js: the weapon name back to `cloneTextStyle(LABEL_STYLE, 7, null, '700')` -> FAIL (tried 2026-12-07).
 *
 * Pure node: the renderer and textFill.js are read as text, BY SYSTEM
 * (tests-by-system: a suite never names a big file by its path, so the
 * renderer can be split without this suite moving).  Each text is found by
 * what it holds, in the one file of its system that holds it. */
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

const RENDER = [...readSystem('render', { only: /\.js$/ }).values()];
const ECONOMY = [...readSystem('economy', { only: /\.js$/ }).values()];
/* the one text of a system that holds `mark` ('' when none does, or two do: the check that reads it says so) */
const holder = (texts, mark) => { const got = texts.filter((t) => t.includes(mark)); return got.length === 1 ? got[0] : ''; };
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 700))); }
}

/* the end of the string or comment that starts at `i`, or `i` where none does */
function skip(s, i) {
  const c = s[i];
  if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); return e < 0 ? s.length : e + 1; }
  if (c === '/' && s[i + 1] === '/') { const e = s.indexOf('\n', i); return e < 0 ? s.length : e; }
  if (c === '\'' || c === '"' || c === '`') {
    let j = i + 1;
    for (; j < s.length && s[j] !== c; j++) if (s[j] === '\\') j++;
    return j;
  }
  return i;
}
/* where the bracket opened at `at` closes */
function closeOf(s, at) {
  let depth = 0;
  for (let i = at; i < s.length; i++) {
    i = skip(s, i);
    const c = s[i];
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') { depth--; if (!depth) return i; }
  }
  return -1;
}
/* an object literal's value for `key`, as written: from after `key:` to its comma or the end, at the top level */
function valueOf(obj, key) {
  let depth = 0, start = -1;
  for (let i = 1; i < obj.length - 1; i++) {
    i = skip(obj, i);
    const c = obj[i];
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') depth--;
    else if (depth === 0 && start < 0 && obj.startsWith(key + ':', i) && /[\s{,]/.test(obj[i - 1])) { start = i + key.length + 1; i = start - 1; }
    else if (depth === 0 && start >= 0 && c === ',') return obj.slice(start, i).trim();
  }
  return start < 0 ? null : obj.slice(start, obj.length - 1).trim();
}

const fx = holder(RENDER, '\n  _updateGroundLoot(S, now) {');   /* effectsRenderer.js today */
const m0 = fx.indexOf('\n  _updateGroundLoot(S, now) {');
const m1 = m0 < 0 ? -1 : fx.indexOf('\n  }\n', m0);
const loot = m0 >= 0 && m1 > m0 ? fx.slice(m0, m1) : '';
check('0a _updateGroundLoot is read: the one file of the render system that holds it (effectsRenderer.js today)',
  loot.length > 5000 && /this\._knownLoot/.test(loot), { files: RENDER.length, m0, m1 });

/* every Text the method makes on one of the two bases: the field it is kept in and its style, as written */
const sites = [];
for (const x of loot.matchAll(/l\.(_pixi\w+)\s*=\s*new Text\(/g)) {
  const open = x.index + x[0].length - 1;
  const close = closeOf(loot, open);
  const arg = close < 0 ? '' : loot.slice(open + 1, close).trim();
  if (!/LABEL_STYLE/.test(arg)) continue;
  sites.push({ field: x[1], at: x.index, style: arg.startsWith('{') ? valueOf(arg, 'style') : null });
}
const WANT = [
  ['_pixiIcon', 'LABEL_STYLE_EMOJI', 'the death pile\'s skull'],
  ['_pixiTimer', 'LABEL_STYLE', 'the death pile\'s countdown'],
  ['_pixiCount', 'LABEL_STYLE', 'the death pile\'s "N items"'],
  ['_pixiWpnLabel', 'LABEL_STYLE', 'a weapon\'s name on a pile'],
  ['_pixiRareLabel', 'LABEL_STYLE', 'the rare line on a pile'],
  ['_pixiIcon', 'LABEL_STYLE_EMOJI', 'the old weapon drop\'s emoji'],
  ['_pixiLabel', 'LABEL_STYLE', 'the old weapon drop\'s name'],
  ['_pixiLabel', 'LABEL_STYLE', 'your coin pile\'s count'],
];

/* ── 1. the eight sites ── */
check('1a the eight labels on LABEL_STYLE / LABEL_STYLE_EMOJI, in their order (a ninth is the owner\'s question too)',
  sites.length === WANT.length && sites.every((s, i) => s.field === WANT[i][0]), sites.map((s) => s.field));
{
  const off = sites.map((s, i) => ({ what: (WANT[i] || [])[2], style: s.style, want: 'cloneTextStyle(' + (WANT[i] || [])[1] + ')' }))
    .filter((r) => r.style !== r.want);
  check('1b each style is its base\'s clone and nothing more: no size, no fill, no weight (RED on v2.3.7180)', sites.length > 0 && off.length === 0, off);
  const spread = sites.filter((s) => /\.\.\.\s*LABEL_STYLE/.test(s.style || ''));
  check('1c none spreads its base (TRAPS section 254)', spread.length === 0, spread.map((s) => s.style));
}

/* ── 3. the bases (read first: section 2 stands on them) ── */
const baseOf = (name) => {
  const x = new RegExp('\\nconst ' + name + ' = new TextStyle\\(').exec(fx);
  if (!x) return null;
  const open = x.index + x[0].length - 1, close = closeOf(fx, open);
  try { return close < 0 ? null : new Function('return (' + fx.slice(open + 1, close) + ')')(); } catch (e) { return null; }
};
const LABEL = baseOf('LABEL_STYLE'), EMOJI = baseOf('LABEL_STYLE_EMOJI');
check('3a LABEL_STYLE: 11 px, regular, white, centred, Source Sans 3, its 2 px black shadow, and nothing else',
  !!LABEL && LABEL.fontSize === 11 && LABEL.fontWeight === undefined && LABEL.fill === '#ffffff' && LABEL.align === 'center'
  && LABEL.fontFamily === 'Source Sans 3, sans-serif' && Object.keys(LABEL).length === 5
  && JSON.stringify(LABEL.dropShadow) === '{"color":"#000000","blur":2,"distance":1}', LABEL);
check('3b LABEL_STYLE_EMOJI: 11 px, regular, white, centred, no shadow, the text font before the emoji fonts, and nothing else',
  !!EMOJI && EMOJI.fontSize === 11 && EMOJI.fontWeight === undefined && EMOJI.fill === '#ffffff' && EMOJI.align === 'center'
  && EMOJI.dropShadow === undefined && Object.keys(EMOJI).length === 4
  && EMOJI.fontFamily === '"Source Sans 3","Apple Color Emoji","Segoe UI Emoji",sans-serif', EMOJI);

/* ── 2. what is drawn, with the real cloneTextStyle ── */
const tf = holder(RENDER, '\nexport function cloneTextStyle(');   /* textFill.js today */
const c0 = tf.indexOf('export function cloneTextStyle(');
const c1 = c0 < 0 ? -1 : tf.indexOf('\n}\n', c0);
let cloneTextStyle = null;
try { cloneTextStyle = c0 >= 0 && c1 > c0 ? new Function(tf.slice(c0, c1 + 2).replace('export function cloneTextStyle', 'return function cloneTextStyle'))() : null; } catch (e) { /* 0b says so */ }
check('0b cloneTextStyle is read: the one file of the render system that holds it (textFill.js today)', typeof cloneTextStyle === 'function');
/* the drop's growth (the economy system's tables): the sizes v2.3.7180 asked for were multiples of it */
const grow = /\nconst DROP_GROW = ([\d.]+);/.exec(holder(ECONOMY, '\nconst DROP_GROW = '));
/* Pixi 8.17.1's TextStyle in small (node_modules/pixi.js/lib/scene/text/TextStyle.mjs): the values are private fields
   behind setters; the constructor writes EVERY key of { ...defaults, ...given } in that order, so a spread style's own
   private fields land after the public keys it added; clone() is a new style made from the public values */
const KEYS = ['fill', 'fontFamily', 'fontSize', 'fontWeight'];
const DEFAULTS = { fill: 'black', fontFamily: 'Arial', fontSize: 26, fontWeight: 'normal' };
class Style {
  constructor(given = {}) { const full = { ...DEFAULTS, ...given }; for (const k in full) this[k] = full[k]; }
  get fill() { return this._fill; } set fill(v) { this._fill = v; }
  get fontFamily() { return this._fontFamily; } set fontFamily(v) { this._fontFamily = v; }
  get fontSize() { return this._fontSize; } set fontSize(v) { this._fontSize = v; }
  get fontWeight() { return this._fontWeight; } set fontWeight(v) { this._fontWeight = v; }
  clone() { const o = {}; for (const k of KEYS) o[k] = this[k]; return new Style(o); }
}
const pick = (o) => { const p = {}; for (const k of KEYS) if (o[k] !== undefined) p[k] = o[k]; return p; };
const lookOf = (s) => KEYS.map((k) => s[k]).join(' | ');
/* a Text's style setter: a style is taken as it is, anything else is made one (AbstractText.mjs) */
const asText = (given) => (given instanceof Style ? given : new Style(given));
if (LABEL && EMOJI && cloneTextStyle) {
  const BASES = { LABEL_STYLE: new Style(pick(LABEL)), LABEL_STYLE_EMOJI: new Style(pick(EMOJI)) };
  const off = [];
  sites.forEach((s, i) => {
    const base = BASES[(WANT[i] || [])[1]];
    let drawn = null, why = null;
    try {
      const given = new Function('LABEL_STYLE', 'LABEL_STYLE_EMOJI', 'G_', 'cloneTextStyle', 'return (' + s.style + ');')(BASES.LABEL_STYLE, BASES.LABEL_STYLE_EMOJI, Number(grow && grow[1]), cloneTextStyle);
      if (given === BASES.LABEL_STYLE || given === BASES.LABEL_STYLE_EMOJI) why = 'the base itself: a fill set on this label paints every label';
      else drawn = asText(given);
    } catch (e) { why = 'threw: ' + e.message; }
    if (!base || !drawn || lookOf(drawn) !== lookOf(base)) off.push({ what: (WANT[i] || [])[2], drawn: drawn ? lookOf(drawn) : why, seen: base ? lookOf(base) : null });
  });
  check('2a each label is drawn as its base, on a style of its own (RED on v2.3.7180: 27 px, 12 bold, 10.5 bold, 7 bold three times, 16 px, 7 bold gold)',
    sites.length === WANT.length && off.length === 0, off);
  const B = BASES.LABEL_STYLE;
  const kept = B.clone(); kept.fontSize = 7; kept.fontWeight = '700'; kept.fill = '#f5c542';
  check('2b the stand-in does what Pixi does: a spread loses the size, weight and fill it adds; a clone keeps them',
    lookOf(asText({ ...B, fontSize: 7, fontWeight: '700', fill: '#f5c542' })) === lookOf(B)
    && lookOf(B) === '#ffffff | Source Sans 3, sans-serif | 11 | normal' && lookOf(kept) === '#f5c542 | Source Sans 3, sans-serif | 7 | 700',
    { spread: lookOf(asText({ ...B, fontSize: 7, fontWeight: '700', fill: '#f5c542' })), base: lookOf(B), clone: lookOf(kept) });
  /* ── 5. the helper ── */
  const one = cloneTextStyle(B);
  check('5a cloneTextStyle(base) alone: the base\'s clone, untouched, never the base itself',
    one instanceof Style && one !== B && lookOf(one) === lookOf(B), one instanceof Style ? lookOf(one) : one);
} else {
  check('2a each label is drawn as its base (the bases and cloneTextStyle were not both read)', false, { LABEL: !!LABEL, EMOJI: !!EMOJI, clone: !!cloneTextStyle });
}

/* ── 4. nothing after ── */
{
  const NAMES = '_pixiIcon|_pixiTimer|_pixiCount|_pixiWpnLabel|_pixiRareLabel|_pixiLabel';
  /* a write to anything of the style but its fill, to the style whole, or to the Text's own size */
  const sizeWrites = [...loot.matchAll(new RegExp('l\\.(?:' + NAMES + ')\\.(?:style\\.(?!fill\\b)\\w+\\s*[-+*/]?=(?!=)|style\\s*=(?!=)|scale\\b|width\\s*[-+*/]?=(?!=)|height\\s*[-+*/]?=(?!=)|resolution\\s*=(?!=))', 'g'))].map((x) => x[0]);
  check('4a no later write to a size, a weight, the whole style or the scale of these Texts', sizeWrites.length === 0, sizeWrites);
  /* the fill: set through setTextFill or on the style, counted by field */
  const fills = [...loot.matchAll(new RegExp('(?:setTextFill\\(\\s*l\\.(' + NAMES + ')\\s*,|l\\.(' + NAMES + ')\\.style\\.fill\\s*=(?!=))', 'g'))]
    .map((x) => ({ field: x[1] || x[2], at: x.index }));
  const by = {};
  for (const f of fills) by[f.field] = (by[f.field] || 0) + 1;
  check('4b the fill is set on the countdown, the two weapon names and the rare line, once each, and on no other',
    JSON.stringify(Object.keys(by).sort()) === JSON.stringify(['_pixiLabel', '_pixiRareLabel', '_pixiTimer', '_pixiWpnLabel']) && Object.values(by).every((n) => n === 1), by);
  const name7 = sites[6], coin8 = sites[7];
  const labelFills = fills.filter((f) => f.field === '_pixiLabel');
  check('4c ...the old weapon drop\'s name, never the coin count (it stays the base\'s white)',
    !!name7 && !!coin8 && labelFills.length > 0 && labelFills.every((f) => f.at > name7.at && f.at < coin8.at), { name: name7 && name7.at, fills: labelFills.map((f) => f.at), coin: coin8 && coin8.at });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
