/* ═══ v2.3.6847: THE ATTACK BUTTON AND THE HUD, ABOUT TWICE AS BIG -- ITS RULES (card UI4) ═══
 *
 *   node tools/guards/big-hud.test.mjs
 *
 * The owner, about 07:05 UTC 2026-11-28: "Attack button and HUD need to be
 * about twice as big."  What src/game/bigHud.js DOES (run in node) and how
 * the page wires it (by its text):
 *   1. the switch: on by default, `?bighud=0` off and remembered, `?bighud=1`
 *      forgets; v2.3.6848: off with what it needs off (`?padskin=0`,
 *      `?hudart=0`: the switch table's NEEDS row), for that visit only;
 *   2. hudScale: off, today's (1, sideways .92); on, never under today's,
 *      never over twice, never wider than the room left of the minimap (its
 *      132 and 8 px of air) at 390, 375, 320 and sideways; twice where the
 *      room is (a wide world); sideways never taller than the room over the
 *      stick's lobe; the stack under it its height and 4;
 *   3. bigAttack (on padSkin.js padLayout at 430, 390, 375, 320 and 752):
 *      the face between today's and twice; its touch box the face (44 at
 *      least); over no other well's box (the big button, the top row, the
 *      weapon wells, the stick); inside the column and above the band; every
 *      other well's art where it was, and a top-row box still holding its art;
 *      the layout handed in never changed;
 *   3b. v2.3.6956 (card OG part 36; the owner, 2026-12-02, "Reduce size of
 *      right controller button / joystick to fit in controller body
 *      frame"): with a fit (padFitOf: the tray's, the steel's) Attack's WHOLE
 *      well (k a face) stays inside the plate's leather, its margin clear,
 *      upright and sideways, at 430 smaller than the unfitted 78; the
 *      neighbours' rules of 3 still hold; padFitOf(art, false) is null;
 *   4. the wiring: padSpot.js's padNow grows Attack only under bigHudOn();
 *      HudArt.jsx sets --ha-k from the rule only when it says so and
 *      measures nothing; game.css's own numbers untouched;
 *   5. THE PLANTS: each dodge below is planted into a copy and seen red.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '\n     ' + String(detail).slice(0, 900))); }
}
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const url = (rel) => pathToFileURL(path.join(ROOT, rel)).href;

const PS = await import(url('src/game/padSkin.js'));
const { PAD_ART2 } = await import(url('src/data/padArt2.js'));   /* v2.3.6956: the tray */
const { PAD_ART } = await import(url('src/data/padArt.js'));   /* v2.3.6956: the steel (?padart=0) */
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const cross = (a, b) => Math.abs(a.box.x - b.box.x) < (a.box.size + b.box.size) / 2 - 0.01 && Math.abs(a.box.y - b.box.y) < (a.box.size + b.box.size) / 2 - 0.01;

/* every rule of the module, as a list of what is wrong (empty: right) */
function behave(M) {
  const bad = [];
  /* 1. the switch */
  try {
    if (M.bigHudWanted('', store()) !== true) bad.push('1 not on by default');
    const ls = store();
    if (M.bigHudWanted('?bighud=0', ls) !== false) bad.push('1 ?bighud=0 not off');
    if (ls.m.get(M.BIG_HUD_KEY) !== '0') bad.push('1 ?bighud=0 not remembered');
    if (M.bigHudWanted('', ls) !== false) bad.push('1 off not remembered on the next visit');
    if (M.bigHudWanted('?bighud=1', ls) !== true || ls.m.has(M.BIG_HUD_KEY)) bad.push('1 ?bighud=1 does not forget');
    if (M.bigHudWanted('', null) !== true) bad.push('1 no storage: not on');
    /* v2.3.6848: the switch table's NEEDS row (bighud needs hudart, padskin) is asked: off for the visit, nothing remembered */
    const ln = store();
    if (M.bigHudWanted('?padskin=0', ln) !== false) bad.push('1 ?padskin=0 (a need) does not turn it off');
    if (M.bigHudWanted('?hudart=0', ln) !== false) bad.push('1 ?hudart=0 (a need) does not turn it off');
    if (M.bigHudWanted('?bighud=1&padskin=0', ln) !== false) bad.push('1 ?bighud=1 overrules a need it lacks');
    if (ln.m.has(M.BIG_HUD_KEY) || M.bigHudWanted('', ln) !== true) bad.push('1 a need\'s off was remembered past its visit');
  } catch (e) { bad.push('1 threw ' + e.message); }
  /* 2. the HUD's scale */
  try {
    const B = M.BIG_HUD;
    const off = M.hudScale({ worldW: 390, on: false }), offS = M.hudScale({ worldW: 752, worldL: 46, short: true, worldH: 300, on: false });
    if (off.k !== 1 || offS.k !== 0.92) bad.push('2 off is not today\'s (' + off.k + ', ' + offS.k + ')');
    for (const w of [390, 375, 320, 430]) {
      const s = M.hudScale({ worldW: w });
      if (!(s.k >= 1) || !(s.k <= 2)) bad.push('2 ' + w + ': k ' + s.k + ' outside today\'s to twice');
      const right = B.LEFT + B.HUD_W * s.k, mini = w - B.MINI;
      if (s.k > 1 && right > mini - B.AIR + 0.01) bad.push('2 ' + w + ': the HUD (to ' + right + ') over the minimap\'s air (' + (mini - B.AIR) + ')');
      if (Math.abs(s.w - B.HUD_W * s.k) > 0.02 || Math.abs(s.h - B.HUD_H * s.k) > 0.02) bad.push('2 ' + w + ': the box is not the scale\'s');
    }
    if (!(M.hudScale({ worldW: 390 }).k > 1.2)) bad.push('2 390: not bigger than today\'s');
    if (M.hudScale({ worldW: 320 }).k !== 1) bad.push('2 320: not today\'s where no room is');
    if (M.hudScale({ worldW: 1200 }).k !== 2) bad.push('2 a wide world: not twice');
    const side = M.hudScale({ worldW: 752, worldL: 46, short: true, worldH: 300 });
    if (!(side.k > 0.92) || side.k > 1.84 + 1e-9) bad.push('2 sideways: k ' + side.k + ' outside .92 to 1.84');
    const lobe = (B.REF_H - B.LOBE_TOP_ART2) * (430 / 920);   /* the plate in use (no ?padart=0 here); v2.3.6948: the owner's tray's lobe stands lower than the steel's, so the steel's line was the wrong room */
    const low = M.hudScale({ worldW: 752, worldL: 46, short: true, worldH: 250 });
    if (B.BASE + B.HUD_H * low.k > 250 - lobe - B.AIR + 0.02 && low.k > 0.92) bad.push('2 sideways: taller than the room over the stick\'s lobe');
    if (M.hudStack(1) !== 56 || M.hudStack(0.92) !== 52) bad.push('2 the stack is not today\'s at today\'s scale (' + M.hudStack(1) + ', ' + M.hudStack(0.92) + ')');
  } catch (e) { bad.push('2 threw ' + e.message); }
  /* 3. Attack */
  try {
    for (const [land, w] of [[false, 430], [false, 390], [false, 375], [false, 320], [true, 752]]) {
      const L = PS.padLayout(land, w);
      const before = JSON.stringify(L);
      const G = M.bigAttack(L, 2);
      if (JSON.stringify(L) !== before) bad.push('3 ' + w + ': the layout handed in was changed');
      const a0 = L.wells.attack, a = G.wells.attack;
      if (!(a.d >= a0.d - 1e-9) || a.d > 2 * a0.d + 1e-9) bad.push('3 ' + w + ': the face ' + a.d + ' outside today\'s ' + a0.d + ' to twice');
      if (!(a.d > a0.d * 1.1)) bad.push('3 ' + w + ': not bigger (' + a0.d + ' -> ' + a.d + ')');
      if (Math.abs(a.box.size - Math.max(44, a.d)) > 1e-9 || a.box.x !== a.x || a.box.y !== a.y) bad.push('3 ' + w + ': the touch box is not the face');
      for (const n of Object.keys(G.wells)) {
        if (n === 'attack') continue;
        if (cross(a, G.wells[n])) bad.push('3 ' + w + ': Attack\'s box over ' + n + '\'s');
        const o = L.wells[n], g = G.wells[n];
        if (o.x !== g.x || o.y !== g.y || o.d !== g.d) bad.push('3 ' + w + ': ' + n + '\'s art moved');
        if (g.box.y - g.box.size / 2 > g.y - g.d / 2 + 1e-6 || g.box.y + g.box.size / 2 < g.y + g.d / 2 - 1e-6) bad.push('3 ' + w + ': ' + n + '\'s box no longer holds its art');
      }
      if (a.x + a.d / 2 > G.shell.w || a.y - a.d / 2 < 0) bad.push('3 ' + w + ': Attack past the column\'s edge or under the band');
      if (!G.grow || Math.abs(G.grow.to - a.d) > 0.01) bad.push('3 ' + w + ': no grow record');
    }
    /* a roomy lobe: twice exactly */
    const L = PS.padLayout(false, 390);
    const roomy = { ...L, wells: { ...L.wells, attack: { ...L.wells.attack, d: 20, box: { ...L.wells.attack.box, size: 44 } } } };
    const R = M.bigAttack(roomy, 2);
    if (Math.abs(R.wells.attack.d - 40) > 1e-9) bad.push('3 room for twice: not twice (' + R.wells.attack.d + ')');
  } catch (e) { bad.push('3 threw ' + e.message); }
  /* 3b. v2.3.6956: Attack's whole well inside the plate in use */
  try {
    if (M.padFitOf(PAD_ART2, false) !== null) bad.push('3b ?padfit=0 still fits');
    const f2 = M.padFitOf(PAD_ART2, true), f1 = M.padFitOf(PAD_ART, true);
    if (!f2 || f2.k !== PAD_ART2.well.k || f2.inside !== PAD_ART2.housing.inside) bad.push('3b the tray\'s fit is not its well and leather');
    if (!f1 || f1.k !== 1 || f1.inside !== PAD_ART.housing.inside) bad.push('3b the steel\'s fit is not its socket (1) and leather');
    if (!(M.PAD_FIT.MARGIN >= 1 && M.PAD_FIT.MARGIN <= 4)) bad.push('3b the margin is not small (' + M.PAD_FIT.MARGIN + ')');
    for (const [art, fit] of [[PAD_ART2, f2], [PAD_ART, f1]]) {
      for (const [land, w] of [[false, 430], [false, 414], [false, 390], [false, 375], [false, 360], [false, 320], [true, 667], [true, 752], [true, 844]]) {
        const L = PS.padLayout(land, w);
        const G = M.bigAttack(L, 2, fit), U = M.bigAttack(L, 2);
        const a = G.wells.attack, tag = '3b ' + (art === PAD_ART ? 'steel ' : 'tray ') + (land ? 'sideways ' : '') + w;
        const R = a.d * fit.k / 2, ins = fit.inside;
        if (!PS.insideShell(G, a.x, a.y, R, M.PAD_FIT.MARGIN - 0.01, art)) bad.push(tag + ': the well is not inside the plate\'s leather with its margin');
        if (a.x + R > L.shell.w - ins.right * L.s - M.PAD_FIT.MARGIN + 0.01) bad.push(tag + ': the well past the leather\'s right');
        if (a.y - R < ins.bottom * L.s + M.PAD_FIT.MARGIN - 0.01) bad.push(tag + ': the well under the leather\'s bottom');
        if (art === PAD_ART2 && G.wells.special.y - G.wells.special.d * fit.k / 2 < a.y + R + 0.99) bad.push(tag + ': Attack rim too close to Special');
        if (a.d > U.wells.attack.d + 1e-9) bad.push(tag + ': fitted bigger than unfitted');
        if (Math.abs(a.box.size - Math.max(44, a.d)) > 1e-9) bad.push(tag + ': the touch box is not the face (44 at least)');
        for (const n of Object.keys(G.wells)) {
          if (n === 'attack') continue;
          if (cross(a, G.wells[n])) bad.push(tag + ': Attack\'s box over ' + n + '\'s');
          const o = L.wells[n], g = G.wells[n];
          if (o.x !== g.x || o.y !== g.y || o.d !== g.d) bad.push(tag + ': ' + n + '\'s art moved');
        }
        if (!G.grow || !G.grow.fit || !(G.grow.fit.bottom >= M.PAD_FIT.MARGIN - 0.01) || !(G.grow.fit.right >= M.PAD_FIT.MARGIN - 0.01)) bad.push(tag + ': no fit record, or its air under the margin');
      }
    }
    /* the right edge binding: the top row lifted far off (a tall lobe), so only the leather's right holds it */
    {
      const L0 = PS.padLayout(false, 430);
      const tall = { ...L0, wells: { ...L0.wells } };
      for (const n of ['mobility', 'mid', 'special']) tall.wells[n] = { ...L0.wells[n], y: L0.wells[n].y + 300, box: { ...L0.wells[n].box, y: L0.wells[n].box.y + 300 } };
      const T = M.bigAttack(tall, 2, f2), a = T.wells.attack, R = a.d * f2.k / 2;
      if (a.x + R > tall.shell.w - f2.inside.right * tall.s - M.PAD_FIT.MARGIN + 0.01) bad.push('3b a tall lobe: the well past the leather\'s right');
      if (!(a.d > L0.wells.attack.d * 1.1)) bad.push('3b a tall lobe: not grown where the plate has room (' + a.d + ')');
    }
    /* the owner's width: the unfitted well hung past the leather (the bug), the fitted is smaller and inside */
    const L = PS.padLayout(false, 430), U = M.bigAttack(L, 2), G = M.bigAttack(L, 2, f2);
    if (PS.insideShell(U, U.wells.attack.x, U.wells.attack.y, U.wells.attack.d * f2.k / 2, 0, PAD_ART2)) bad.push('3b 430: the unfitted well was inside (the measured bug gone?)');
    if (!(G.wells.attack.d < U.wells.attack.d - 5)) bad.push('3b 430: not smaller than the unfitted (' + U.wells.attack.d + ' -> ' + G.wells.attack.d + ')');
  } catch (e) { bad.push('3b threw ' + e.message); }
  return bad;
}

/* a copy of the module with `src` for its text, its imports made absolute */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bighud-'));
let nTmp = 0;
async function moduleOf(src) {
  const abs = src.replace(/from '(\.\.?\/[^']+)'/g, (m0, rel) => `from '${pathToFileURL(path.join(ROOT, 'src/game', rel)).href}'`);
  const f = path.join(TMP, 'm' + (nTmp++) + '.mjs');
  fs.writeFileSync(f, abs);
  return import(pathToFileURL(f).href);
}

const MOD = 'src/game/bigHud.js';
const modSrc = read(MOD);
const M = await import(url(MOD));
const bad = behave(M);
check('1-3. the rules do what the owner asked (the switch, the HUD\'s scale, Attack\'s well)', bad.length === 0, bad.join('\n     '));
{
  const b2 = behave(await moduleOf(modSrc));
  check('1-3. ...and the same from a copy (the plants below are read the same way)', b2.length === 0, b2.join('; '));
}

/* ── 4. the wiring, by its text ── */
const padSrc = read('src/ui/panels/padSpot.js');
const artSrc = read('src/ui/hud/HudArt.jsx');
const cssSrc = read('src/styles/game.css');
const hudCss = read('src/ui/hud/hudArt.css');
const padOk = (s) => /if \(!bigHudOn\(\)\) return L;\s*\n\s*const G = bigAttack\(L, BIG_HUD\.WANT, padFitOf\(padArtSet\(!sw\('padart'\)\), !sw\('padfit'\)\)\);/.test(s)
  && /export function padNow\(isLandscape\) \{\s*\n\s*if \(!padLive\(\)\) return null;/.test(s);
check('4. padSpot.js padNow grows Attack only under bigHudOn() (and never on a computer: padLive first)', padOk(padSrc));
const artOk = (s) => /if \(!bigHudOn\(\) \|\| fineInput\(\)\) return null;/.test(s)
  && /if \(big\) \{ vars\['--ha-k'\] = String\(big\.k\);/.test(s)
  && !/getBoundingClientRect|clientWidth|clientHeight|offsetWidth|offsetHeight|innerWidth|innerHeight|getComputedStyle/.test(s);
check('4. HudArt.jsx: today\'s under ?bighud=0 and on a computer, --ha-k from the rule, nothing measured', artOk(artSrc));
check('4. game.css keeps today\'s stack (56, sideways 52) and party chip (192): the switch writes over them, never them',
  /html\[data-charhud="1"\]\{--bt-charhud-h:56px;/.test(cssSrc) && /--bt-charhud-h:52px;\s*\n\s*--bt-party-top:var\(--bt-hud-base\);--bt-party-left:192px\}/.test(cssSrc));
check('4. hudArt.css keeps today\'s scale (1, sideways .92)', /\.bt-hudart\{--ha-k:1;/.test(hudCss) && /@media \(max-height:480px\)\{\.bt-hudart\{--ha-k:\.92\}\}/.test(hudCss));

/* ── 5. THE PLANTS ── */
async function plantModule(name, pairs) {
  let src = modSrc;
  for (const [from, to] of pairs) {
    if (src.indexOf(from) < 0) { check('5 plant "' + name + '" finds its text', false, from); return; }
    src = src.split(from).join(to);
  }
  const b = behave(await moduleOf(src));
  check('5 plant red: ' + name, b.length > 0);
}
const plantSrc = (name, src, from, to, test) => {
  if (src.indexOf(from) < 0) { check('5 plant "' + name + '" finds its text', false, from); return; }
  check('5 plant red: ' + name, !test(src.split(from).join(to)));
};
await plantModule('off by default', [["  try { return !(ls && ls.getItem(BIG_HUD_KEY) === '0'); } catch (e) { return true; }", "  try { return !!(ls && ls.getItem(BIG_HUD_KEY) === '1'); } catch (e) { return false; }"]]);
await plantModule('?bighud=0 not remembered', [["if (v === '0') ls.setItem(BIG_HUD_KEY, '0'); else ls.removeItem(BIG_HUD_KEY);", 'void 0;']]);
await plantModule('the HUD twice whatever the room', [['    k = Math.max(today, Math.min(want, wide, tall));', '    k = want;']]);
await plantModule('the HUD under today\'s on a narrow phone', [['    k = Math.max(today, Math.min(want, wide, tall));', '    k = Math.min(want, wide, tall);']]);
await plantModule('the HUD past twice', [['    k = Math.max(today, Math.min(want, wide, tall));', '    k = Math.max(today, Math.min(want * 1.5, wide, tall));']]);
await plantModule('the minimap\'s air forgotten', [['worldW - B.MINI - B.AIR - B.LEFT)', 'worldW - B.MINI + B.AIR - B.LEFT)']]);
await plantModule('sideways taller than the room', [['      tall = (worldH - lobe - B.AIR - B.BASE) / hudH;', '      tall = Infinity;']]);
await plantModule('Attack twice whatever the room', [['  let d = Math.max(a.d, Math.min(target, room));', '  let d = target;']]);
await plantModule('Attack over the big button', [['  const cx = Math.min(Math.max(a.x, left + d / 2), right - d / 2, inR - d * hw);', '  const cx = big.box.x + 20;']]);
await plantModule('Attack over the top row', [['    top = Math.min(top, w.y - w.d / 2 - 1);', '    top = Math.min(top, w.y + w.d / 2);']]);
await plantModule('a top-row box not risen off Attack', [['    if (low < aTop + 1) w.box.y', '    if (false) w.box.y']]);
await plantModule('Attack\'s touch box smaller than its face', [['  const size = Math.max(44, d);', '  const size = Math.max(44, a.d);']]);
await plantModule('Attack past the column\'s edge', [['  const cx = Math.min(Math.max(a.x, left + d / 2), right - d / 2, inR - d * hw);', '  const cx = L.shell.w;']]);
await plantModule('the layout handed in changed', [['  return { ...L, wells, grow };', '  L.wells.attack = wells.attack; return { ...L, wells, grow };']]);
/* v2.3.6956 (card OG part 36): the plate's fit, the ways a tired hand would undo it */
await plantModule('the plate ignored (the old growth)', [['    d = Math.max(0, Math.min(d, plate));', '    void plate;']]);
await plantModule('the face fitted, not its well (k forgotten)', [['    hw = (fit.k > 0 ? fit.k : 1) / 2;', '    hw = 0.5;']]);
await plantModule('the plate\'s bottom forgotten', [['  const cy = Math.min(Math.max(a.y, B.EDGE + d / 2, inB + d * hw), top - d / 2);', '  const cy = Math.min(Math.max(a.y, B.EDGE + d / 2), top - d / 2);'], ['(top - inB) / (0.5 + hw)', 'Infinity']]);
await plantModule('the plate\'s right forgotten', [['    inR = L.shell.w - fit.inside.right * L.s - m;', '    inR = L.shell.w;']]);
await plantModule('no margin', [['    m = fit.margin > 0 ? fit.margin : 0;', '    m = 0;']]);
await plantModule('?padfit=0 still fits', [['  if (on === false || !art', '  if (!art']]);
await plantModule('the steel\'s socket drawn as the tray\'s well', [['  const k = art.well && art.well.k > 0 ? art.well.k : 1;', '  const k = 1.073;']]);
plantSrc('padNow growing Attack without its plate', padSrc, "const G = bigAttack(L, BIG_HUD.WANT, padFitOf(padArtSet(!sw('padart')), !sw('padfit')));", 'const G = bigAttack(L, BIG_HUD.WANT);', padOk);
plantSrc('padNow fitting the tray under ?padart=0', padSrc, "padArtSet(!sw('padart'))", 'padArtSet(true)', padOk);
plantSrc('padNow growing Attack under ?bighud=0', padSrc, '  if (!bigHudOn()) return L;\n', '', padOk);
plantSrc('the HUD bigger on a computer', artSrc, 'if (!bigHudOn() || fineInput()) return null;', 'if (!bigHudOn()) return null;', artOk);
plantSrc('the HUD measuring the page', artSrc, '  const col = playVw();', '  const col = document.body.clientWidth;', artOk);
plantSrc('today\'s stack rewritten in game.css', cssSrc, 'html[data-charhud="1"]{--bt-charhud-h:56px;', 'html[data-charhud="1"]{--bt-charhud-h:112px;',
  (s) => /html\[data-charhud="1"\]\{--bt-charhud-h:56px;/.test(s));

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* the system's */ }
console.log(`\nbig-hud: ${failed ? failed + ' FAILED' : 'all passed'}`);
if (failed) process.exit(1);
