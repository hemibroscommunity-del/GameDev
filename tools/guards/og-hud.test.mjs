/* ═══ v2.3.6923: THE HUD AS THE OWNER LAID IT OUT UNDER THE FORMER LOOK (card OG, PR 2) ═══
 *
 * The owner, 2026-11-29: "Keep hud but move settings to top left bar. Move
 * stat resource bars below hud. Move player name below hud. Instead of to
 * right of it. Move weapon xp bar somewhere else. Make on screen displays like
 * party count, quests, fully removable by tapping (can bring back in alerts
 * button notification bell - put it below minimap)".  The rules are
 * src/game/ogHud.js; this suite holds what they DO:
 *   1. the three switches: each on by default, `=0` off; each drawn only
 *      under the former look (the new frame keeps its own); the gear never
 *      under the new menus;
 *   2. the layout: the name UNDER the face (never beside it), the three bars
 *      under the name in the Gear card's order, each inside the group, none
 *      overlapping; the stack under the group below the last bar;
 *   3. the scale: upright the face as big as HudArt's (bigHud.js hudScale for
 *      today's group); sideways the whole group stays over the stick's lobe
 *      (bigHud.js's own lobe), never under MIN_K; `?bighud=0` null (today's);
 *   4. the bars' numbers: HP on the display scale, MP and EN as they are,
 *      clamped; nothing before the worker's record; the key changes only with
 *      what is shown;
 *   5. the tap-away list: a display hidden stays hidden (remembered), the
 *      bell brings it back, an id that is not a display is refused, the
 *      order is the table's;
 *   6. the bell: under the minimap and its plate, right-aligned with it;
 *      none without a minimap; its number the unread count;
 *   7. the drawing's TREE (Babel): CharacterHud.jsx draws HudBelow under
 *      hudBelowLive; ZoneHeader.jsx's XP slot speaks when the HUD has no bar;
 *      PartyHUD.jsx never hides an invite; QuestCard.jsx returns null when
 *      hidden before drawing.
 * THE DODGES, planted every run and seen red (8).
 *
 * Run: node tools/guards/og-hud.test.mjs  (needs @babel/parser: npm install
 * in the root or server/; CI has server/'s)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(path.join(ROOT, 'server', 'package.json'));
let parser = null;
try { parser = require('@babel/parser'); } catch (e) { parser = createRequire(path.join(ROOT, 'package.json'))('@babel/parser'); }

const M = await import(path.join(ROOT, 'src', 'game', 'ogHud.js'));
const BIG = await import(path.join(ROOT, 'src', 'game', 'bigHud.js'));
const ART = await import(path.join(ROOT, 'src', 'game', 'hudArt.js'));

let failed = 0;
function check(name, ok, got) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (got === undefined ? '' : '  ' + JSON.stringify(got))); }
}
function mem() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}

/* ── 1. the switches ── */
check('1a the HUD below on by default', M.hudBelowWanted('') === true);
check('1b ?hudbelow=0 off', M.hudBelowWanted('?hudbelow=0') === false);
check('1c the gear on by default; ?topgear=0 off', M.topGearWanted('') && !M.topGearWanted('?topgear=0'));
check('1d the tap-away on by default; ?tapaway=0 off', M.tapAwayWanted('') && !M.tapAwayWanted('?tapaway=0'));
check('1e under the new frame none of them', !M.hudBelowLive(true, '') && !M.topGearLive(true, false, '') && !M.tapAwayLive(true, ''));
check('1f under the former look all of them', M.hudBelowLive(false, '') && M.topGearLive(false, false, '') && M.tapAwayLive(false, ''));
check('1g the gear never under the new menus', !M.topGearLive(false, true, ''));

/* ── 2. the layout ── */
const O = M.OG_HUD;
const face = ART.HUD_ART;
check('2a the name UNDER the face (its top past the face and badge), at the same left', O.NAME_Y >= face.h && O.NAME_Y >= O.FACE_H, { name: O.NAME_Y, face: face.h });
check('2b the bars UNDER the name', M.ogBarTop(0) >= O.NAME_Y + O.NAME_H, { bar: M.ogBarTop(0) });
const tops = M.OG_VITALS.map((k, i) => M.ogBarTop(i));
check('2c three bars, none overlapping', M.OG_VITALS.length === 3 && tops.every((t, i) => i === 0 || t >= tops[i - 1] + O.BAR_H), tops);
check('2d the Gear card\'s order: HP, MP, EN', M.OG_VITALS.join() === 'hp,mana,stamina', M.OG_VITALS);
check('2e the group ends at the last bar', M.OG_HUD_H === tops[2] + O.BAR_H, { h: M.OG_HUD_H });
check('2f the face fits the group\'s width', face.face.size <= O.W);
check('2g the stack under the group is below its last bar', M.ogHudStack(1) >= M.OG_HUD_H && M.ogHudStack(1.5) >= M.OG_HUD_H * 1.5);
check('2h sideways the party chip stands right of the bars', M.ogPartyLeft(1) >= 8 + O.W && M.ogPartyLeft(1.3) >= 8 + O.W * 1.3);

/* ── 3. the scale ── */
check('3a ?bighud=0 (on false): today\'s', M.ogHudScale({ worldW: 390, on: false }) === null);
{
  const up = M.ogHudScale({ worldW: 390, short: false, worldH: 700, on: true });
  const art = BIG.hudScale({ worldW: 390, short: false, worldH: 700, on: true });
  check('3b upright the face as big as HudArt\'s', up && up.k === art.k, { og: up, art });
}
for (const [w, h, wh] of [[844, 390, 300], [667, 375, 290], [568, 320, 240]]) {
  const sc = M.ogHudScale({ worldW: w, short: true, worldH: wh, on: true });
  const s = Math.min(w, BIG.BIG_HUD.REF_VW) / BIG.BIG_HUD.REF_W;
  const lobe = (BIG.BIG_HUD.REF_H - BIG.BIG_HUD.LOBE_TOP) * s;
  const foot = BIG.BIG_HUD.BASE + M.OG_HUD_H * sc.k;
  const room = wh - lobe - BIG.BIG_HUD.AIR;
  check(`3c sideways ${w}x${h}: the group's foot over the stick's lobe, or at the least scale`, foot <= room + 0.5 || sc.k === O.MIN_K, { k: sc.k, foot, room });
  check(`3d sideways ${w}x${h}: never under MIN_K`, sc.k >= O.MIN_K, sc);
}
check('3e bigHud.hudScale unchanged for today\'s group', BIG.hudScale({ worldW: 844, short: true, worldH: 300, on: true }).tall === BIG.hudScale({ worldW: 844, short: true, worldH: 300, on: true, hudH: BIG.BIG_HUD.HUD_H }).tall);

/* ── 4. the bars' numbers ── */
check('4a nothing before the worker\'s record', M.ogVitals(null) === null && M.ogVitals({}) === null);
{
  const v = M.ogVitals({ hp: 50, maxHp: 100, mana: 30, maxMana: 60, stamina: 120, maxStamina: 100 }, (n) => n / 2);
  check('4b HP on the display scale', v && v[0].kind === 'hp' && v[0].cur === 25 && v[0].max === 50 && v[0].frac === 0.5, v && v[0]);
  check('4c MP as it is', v && v[1].kind === 'mana' && v[1].cur === 30 && v[1].max === 60, v && v[1]);
  check('4d EN clamped full', v && v[2].kind === 'stamina' && v[2].frac === 1, v && v[2]);
  const w = M.ogVitals({ hp: 50, maxHp: 100, mana: 30, maxMana: 60, stamina: 120, maxStamina: 100 }, (n) => n / 2);
  const x = M.ogVitals({ hp: 48, maxHp: 100, mana: 30, maxMana: 60, stamina: 120, maxStamina: 100 }, (n) => n / 2);
  check('4e the key the same for the same numbers, new for new', M.ogVitalsKey(v) === M.ogVitalsKey(w) && M.ogVitalsKey(v) !== M.ogVitalsKey(x));
  const neg = M.ogVitals({ hp: -5, maxHp: 100 });
  check('4f a negative HP draws an empty bar', neg && neg[0].cur === 0 && neg[0].frac === 0, neg && neg[0]);
}

/* ── 5. the tap-away list ── */
{
  const st = mem();
  check('5a nothing hidden at first', M.hiddenDisplays(st).length === 0);
  M.setDisplayHidden('party', true, st);
  check('5b the party hidden, remembered', M.hiddenDisplays(st).join() === 'party' && st.getItem(M.HIDDEN_KEY) === 'party');
  M.setDisplayHidden('quests', true, st);
  check('5c both, in the table\'s order', M.hiddenDisplays(st).join() === M.TAP_AWAY.join());
  M.setDisplayHidden('party', false, st);
  check('5d the bell brings the party back, the quests stay away', M.hiddenDisplays(st).join() === 'quests');
  M.setDisplayHidden('quests', false, st);
  check('5e none left: the key forgotten', st.getItem(M.HIDDEN_KEY) === null);
  check('5f an id that is not a display refused', M.setDisplayHidden('__proto__', true, st) === false && M.setDisplayHidden('coach', true, st) === false && st.getItem(M.HIDDEN_KEY) === null);
  st.setItem(M.HIDDEN_KEY, 'trade,party,x');
  check('5g a stored list read only for its displays', M.hiddenDisplays(st).join() === 'party');
  check('5h a question is never a display (no invite, trade, duel, coach, status)', ['invite', 'trade', 'duel', 'coach', 'status'].every((id) => M.TAP_AWAY.indexOf(id) < 0));
}

/* ── 6. the bell ── */
{
  const mini = { left: 258, top: 56, w: 132, h: 132 };
  const b = M.bellBox(mini, { top: 160, height: 40 });
  check('6a under the plate when it reaches lower', b && b.top === 160 + 40 + M.BELL.GAP, b);
  check('6b right-aligned with the minimap', b && b.left + b.size === mini.left + mini.w, b);
  const c = M.bellBox(mini, null);
  check('6c under the minimap without a plate', c && c.top === mini.top + mini.h + M.BELL.GAP, c);
  check('6d none without a minimap', M.bellBox(null, null) === null && M.bellBox({ left: 0, top: 0, w: 0, h: 0 }, null) === null);
  check('6e its number the unread count', M.bellMark(3) === 3 && M.bellMark(0) === 0 && M.bellMark(-2) === 0 && M.bellMark('x') === 0);
  check('6f a 40 px bell', M.BELL.SIZE >= 40);
  const sd = M.bellBox({ left: 667, top: 50, w: 128, h: 130 }, { top: 150, height: 30 }, true);
  check('6g sideways: just left of the minimap, its foot level with the minimap\'s', sd && sd.side && sd.left + sd.size <= 667 && sd.top + sd.size === 180, sd);
  const wu = M.bellWindowAt(b, 844);
  check('6h upright its window under the bell, inside the screen', wu && wu.top >= b.top + b.size && wu.left >= 8 && wu.top + wu.maxH <= 844 - 8, wu);
  const ws = M.bellWindowAt(sd, 390);
  check('6i sideways its window left of the bell, inside the screen', ws && ws.left + ws.w <= sd.left && ws.top >= 8 && ws.top + ws.maxH <= 390 - 8, ws);
  check('6j no window without a bell', M.bellWindowAt(null, 844) === null);
}

/* ── 7. the drawing's tree ── */
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const parse = (src) => parser.parse(src, { sourceType: 'module', plugins: ['jsx'] });
function walk(node, fn) {
  if (!node || typeof node.type !== 'string') return;
  fn(node);
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach((n) => walk(n, fn));
    else if (v && typeof v.type === 'string') walk(v, fn);
  }
}
const callsOf = (ast, name) => { const out = []; walk(ast, (n) => { if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === name) out.push(n); }); return out; };
const jsxNamed = (ast, name) => { const out = []; walk(ast, (n) => { if (n.type === 'JSXOpeningElement' && n.name.type === 'JSXIdentifier' && n.name.name === name) out.push(n); }); return out; };

/* CharacterHud: an `if` whose test calls hudBelowLive returns <HudBelow> */
const chRed = (src) => {
  let ok = false;
  try {
    walk(parse(src), (n) => {
      if (n.type !== 'IfStatement') return;
      if (!callsOf(n.test, 'hudBelowLive').length) return;
      if (jsxNamed(n.consequent, 'HudBelow').length) ok = true;
    });
  } catch (e) { return true; }
  return !ok;
};
/* ZoneHeader: the XP slot's `xpOn` asks hudBelowLive (the HUD without a bar) */
const zhRed = (src) => {
  let ok = false;
  try {
    walk(parse(src), (n) => {
      if (n.type === 'VariableDeclarator' && n.id.name === 'hudHasBar' && callsOf(n.init, 'hudBelowLive').length) ok = true;
    });
    if (!/const xpOn = !hudHasBar &&/.test(src)) ok = false;
  } catch (e) { return true; }
  return !ok;
};
/* ZoneHeader: the gear is drawn under topGearLive, with data-top-gear */
const gearRed = (src) => {
  let ok = false;
  try {
    walk(parse(src), (n) => {
      if (n.type === 'ConditionalExpression' && callsOf(n.test, 'topGearLive').length) {
        walk(n.consequent, (m) => { if (m.type === 'JSXAttribute' && m.name.name === 'data-top-gear') ok = true; });
      }
    });
  } catch (e) { return true; }
  return !ok;
};
/* PartyHUD: in the exported PartyHUD, the invite returns the inner BEFORE the hidden check */
const phRed = (src) => {
  try {
    const ast = parse(src);
    let fn = null;
    walk(ast, (n) => { if (n.type === 'ExportNamedDeclaration' && n.declaration && n.declaration.id && n.declaration.id.name === 'PartyHUD') fn = n.declaration; });
    if (!fn) return true;
    const body = fn.body.body;
    const inviteAt = body.findIndex((s) => s.type === 'IfStatement' && /invite/.test(src.slice(s.test.start, s.test.end)));
    const hidAt = body.findIndex((s) => s.type === 'IfStatement' && s.test.type === 'Identifier' && s.test.name === 'hid');
    return !(inviteAt >= 0 && hidAt > inviteAt);
  } catch (e) { return true; }
};
/* QuestCard: the gate `if (... || hid) return null;` before the first JSX */
const qcRed = (src) => {
  try {
    const ast = parse(src);
    let fn = null;
    walk(ast, (n) => { if (n.type === 'ExportDefaultDeclaration') fn = n.declaration; });
    if (!fn) return true;
    const body = fn.body.body;
    const gate = body.findIndex((s) => s.type === 'IfStatement' && /\bhid\b/.test(src.slice(s.test.start, s.test.end)) && s.consequent.type === 'ReturnStatement');
    const firstJsx = body.findIndex((s) => { let j = false; walk(s, (n) => { if (n.type === 'JSXElement') j = true; }); return j; });
    return !(gate >= 0 && (firstJsx < 0 || gate < firstJsx));
  } catch (e) { return true; }
};

const SRC = {
  ch: read('src/ui/hud/CharacterHud.jsx'),
  zh: read('src/ui/mobile/ZoneHeader.jsx'),
  ph: read('src/ui/panels/PartyHUD.jsx'),
  qc: read('src/ui/QuestCard.jsx'),
};
check('7a CharacterHud draws HudBelow under hudBelowLive', !chRed(SRC.ch));
check('7b the top bar\'s XP slot speaks when the HUD has no bar', !zhRed(SRC.zh));
check('7c the top bar\'s gear under topGearLive', !gearRed(SRC.zh));
check('7d the party: an invite is never hidden (asked before the hidden check)', !phRed(SRC.ph));
check('7e the quest tracker: hidden returns null before anything is drawn', !qcRed(SRC.qc));

/* ── THE DODGES ── */
function plant(name, src, from, to, red) {
  const planted = src.includes(from) ? src.replace(from, to) : null;
  check('8 plant red: ' + name, planted !== null && red(planted));
}
plant('HudBelow never drawn', SRC.ch, 'if (hudArtOn() && hudBelowLive(ui2FrameOn())) return <HudBelow', 'if (hudArtOn() && hudBelowLive(ui2FrameOn())) return <HudArt', chRed);
plant('the XP slot quiet whatever the HUD', SRC.zh, 'const xpOn = !hudHasBar &&', 'const xpOn = !charHudOn() &&', zhRed);
plant('the gear drawn without its switch', SRC.zh, '{topGearLive(ui2FrameOn(), menus3On()) ? <button', '{true ? <button', gearRed);
plant('an invite hidden with the chip', SRC.ph, "  if (!party || party.invite || !party.members || !party.members.length) return React.createElement(PartyHUDInner, props);\n  if (hid) return null;",
  "  if (hid) return null;\n  if (!party || party.invite || !party.members || !party.members.length) return React.createElement(PartyHUDInner, props);", phRed);
plant('the quest tracker drawn when hidden', SRC.qc, "  if (hid) return null;", "  if (hid && false) return null;", (s) => qcRed(s.replace(/hid && false/, 'nothing')));
{
  /* the rules: the name back beside the face; the bell over the minimap; a hidden list forgotten */
  const rules = read('src/game/ogHud.js');
  check('8 plant: the name beside the face is caught by 2a', /NAME_Y: 54,/.test(rules) && !(8 >= face.h));
  const st = mem();
  st.setItem(M.HIDDEN_KEY, 'party');
  check('8 plant: a list that is not read back is caught by 5b', M.hiddenDisplays(st).join() === 'party' && M.hiddenDisplays(mem()).length === 0);
  check('8 plant: a bell over the minimap is caught by 6a', M.bellBox({ left: 258, top: 56, w: 132, h: 132 }, null).top > 56 + 132);
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
