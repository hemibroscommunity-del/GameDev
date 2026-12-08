/* ═══ v2.3.7191 (card PERF PR 12): THE TOP RAIL'S BEAT DRAWS WHAT CHANGES ═══
 *
 * v2.3.7182 put the top rail's 500 ms beat (ZoneHeader.jsx) behind
 * drawOnChange (a view draws again only when its KEY changes, or while
 * something on it moves by the clock).  The rail is BroTown's sibling, so
 * the beat is its only redraw from the game's state.  The key held the zone,
 * the gold, the achievement points, the XP bar and a term for the daily
 * spin, and so:
 *   - TEST MODE (v2.3.3430: "a test character is never taken for a real
 *     one") was in no key: the owner flips test mode in the Test panel and
 *     the tag stays as it was until gold, AP or the zone happens to change;
 *   - the place's name was in no key (the land under you with the bar drawn,
 *     the trip home's words and the depth off the Wheel);
 *   - the worker's achievement record coming (`known`) was in no key: the
 *     "+N AP" word takes its first reading on a draw after it, so with the
 *     points the same the first gain could go unsaid;
 *   - with the bar drawn: its gold (shown once the worker's record is in),
 *     the spin's slot and the Log out door were in no key;
 *   - the spin's term read two fields off a METHOD (always 0), and the XP
 *     bar kept the rail drawing twice a second with no bar on screen.
 * (All of it read from the code and played below; none was seen on a phone.)
 * The key is one pure function now (src/game/railLook.js), made from facts
 * the beat reads the way the render under it reads them.
 *
 *   1. THE STAND-IN (the look every player has: no top bar): the key changes
 *      with the tag, the zone, the name it draws, the gold and the points
 *      (their words), the record coming -- and with nothing of the bar.
 *   2. THE BAR (`?topbar=1`, the new frame): its gold, the spin's slot, the
 *      door, and the XP bar, which moves by the clock while it is up.
 *   3. PLAYED THROUGH drawOnChange on the beat's 500 ms, beside v2.3.7182's
 *      own key on the same play: test mode flipped, the record coming, an XP
 *      gain with no bar drawn, a walk into another land with one.
 *   4. THE TEXT: the beat makes its key with railLook; each fact is read as
 *      the render reads it; the dead spin term is gone (each RED on
 *      v2.3.7182); the stand-in draws only what it is handed.
 * Break proofs (each one run, 2026-12-08, in a copy of the tree, so no file
 * another suite reads was broken meanwhile; after "->", the checks that went
 * red). v2.3.7182's ZoneHeader.jsx back -> 4a, 4b, 4c, 4d. In railLook.js:
 * the TEST MODE tag out of the key -> 1b, 2e, 3b; the record's coming out of
 * the key -> 1e, 2e, 3c; the name out of the key -> 1c, 2d, 3f; the XP bar
 * moves the stand-in -> 1f, 3d; the bar's gold out of the key -> 2b, 3g; the
 * slot and the door out of the key -> 2c; the XP bar's last gain out of the
 * key -> 2f; the gold out of the key -> 1d, 2e; the bar does not move while
 * its XP bar is up -> 2f, 3e; the points out of the key -> 1d, 2e; the zone
 * out of the key -> 2e; the stand-in moves by the clock at rest (every look
 * draws: no saving) -> 1a, 1f, 1h, 3a, 3b, 3c, 3d; the stand-in reads the
 * bar's gold and slot -> 1g; a purse not yet a number told from 0 -> 1h; the
 * bar moves by the clock at rest -> 2a, 3e, 3f, 3g; the last XP gain in the
 * key while its bar is down -> 2g; railLook.js imports a module -> 4h. In
 * ZoneHeader.jsx: the beat does not read the tag -> 4c; the spin's dead term
 * back -> 4b; the beat ignores `moving` -> 4a; the XP bar read with no bar
 * drawn -> 4d; the render reads the tag another way than the beat -> 4c; the
 * beat does not read the record's coming -> 4c; the beat reaches for the
 * state itself -> 4e; an XP gain no longer draws the rail as it lands -> 4f.
 * In NoTopBar.jsx (not this change's file: in the copy only): the stand-in
 * reads the state -> 4g.
 *
 * Pure node: railLook has no imports; drawOnChange has one, the switches'
 * reader (src/game/switches.js), which node reads too. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { railLook } from '../../src/game/railLook.js';
import { drawStore, drawNow } from '../../src/game/drawOnChange.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}

/* the facts at rest in BroTown, with no top bar (the stand-in) and with one */
const standIn = (o) => Object.assign({ bar: false, zone: 'wheel', title: '', test: false, coins: 120, ap: 15, apKnown: true }, o);
const withBar = (o) => Object.assign({ bar: true, zone: 'wheel', title: 'BroTown', test: false, coins: 120, ap: 15, apKnown: true,
  gold: 120, spinCap: true, door: false, xpOn: false, xpAt: 0, xpGain: 0 }, o);
const keyOf = (f) => railLook(f).key;

/* ── 1. the stand-in ── */
{
  const k0 = keyOf(standIn());
  check('1a at rest: the same facts are the same key, and nothing moves by the clock', k0 === keyOf(standIn()) && railLook(standIn()).moving === false);
  check('1b the TEST MODE tag changes the key (RED on v2.3.7182: in no key)', keyOf(standIn({ test: true })) !== k0);
  check('1c the zone, and the name drawn off the Wheel (the depth, the trip home\'s words), change the key',
    keyOf(standIn({ zone: 'dungeon_3', title: 'Crypt 1' })) !== k0 && keyOf(standIn({ zone: 'dungeon_3', title: 'Crypt 1' })) !== keyOf(standIn({ zone: 'dungeon_3', title: 'Crypt 2' })));
  check('1d the gold and the points change the key: the "+N gold" and "+N AP" words are said on the draw that sees them rise',
    keyOf(standIn({ coins: 125 })) !== k0 && keyOf(standIn({ ap: 20 })) !== k0);
  check('1e the worker\'s achievement record coming changes the key with the points the same (RED on v2.3.7182: in no key)',
    keyOf(standIn({ ap: 0, apKnown: false })) !== keyOf(standIn({ ap: 0, apKnown: true })) && keyOf(standIn({ apKnown: false })) !== k0);
  check('1f no XP bar is drawn with no top bar: an XP gain neither moves the rail nor changes its key (RED on v2.3.7182 the other way)',
    railLook(standIn({ xpOn: true, xpAt: 5000, xpGain: 12 })).moving === false && keyOf(standIn({ xpOn: true, xpAt: 5000, xpGain: 12 })) === k0);
  check('1g nor is the bar\'s gold, the spin\'s slot or the door read', keyOf(standIn({ gold: 999, spinCap: true, door: true })) === k0);
  check('1h a purse not yet a number is 0, and a key is made with no facts at all', keyOf(standIn({ coins: undefined })) === keyOf(standIn({ coins: 0 })) && typeof railLook().key === 'string' && railLook(null).moving === false);
}

/* ── 2. the bar ── */
{
  const k0 = keyOf(withBar());
  check('2a the bar and its stand-in are two keys (the same facts), and the bar at rest does not move', k0 !== keyOf(standIn({ title: 'BroTown' })) && railLook(withBar()).moving === false);
  check('2b the bar\'s gold: none before the worker\'s record, then its number (RED on v2.3.7182: the record coming with the same purse)',
    keyOf(withBar({ gold: null })) !== k0 && keyOf(withBar({ gold: null })) !== keyOf(withBar({ gold: 0 })) && keyOf(withBar({ gold: 121 })) !== k0);
  check('2c the spin\'s slot (the worker\'s cap) and the Log out door change the key', keyOf(withBar({ spinCap: false })) !== k0 && keyOf(withBar({ door: true })) !== k0);
  check('2d the land\'s name under you changes the key with the zone the same (RED on v2.3.7182: in no key)', keyOf(withBar({ title: 'Emberfall' })) !== k0);
  check('2e the tag, the zone, the gold\'s word, the points and the record change it as on the stand-in',
    [{ test: true }, { zone: 'farm' }, { coins: 1 }, { ap: 16 }, { apKnown: false }].every((o) => keyOf(withBar(o)) !== k0));
  const up = railLook(withBar({ xpOn: true, xpAt: 5000, xpGain: 12 }));
  check('2f the XP bar up: the rail moves by the clock, and its last gain is in the key',
    up.moving === true && up.key !== k0 && up.key !== keyOf(withBar({ xpOn: true, xpAt: 6000, xpGain: 12 })) && up.key !== keyOf(withBar({ xpOn: true, xpAt: 5000, xpGain: 14 })));
  check('2g ...and down again: the key it had before, whatever the last gain was', keyOf(withBar({ xpOn: false, xpAt: 5000, xpGain: 12 })) === k0);
}

/* ── 3. played through drawOnChange on the beat's 500 ms ── */
{
  /* v2.3.7182's key as it shipped, on the same play.  Its spin term read `.ready` and `.nextAt` off
     loginSpinBus.state, a method: the 0 it always was.  It moved while the XP bar was up, bar or no bar. */
  const shipped = (f) => ({
    key: (f.zone || '') + '|' + (f.coins || 0) + '|' + (f.ap || 0) + '|' + (f.xpOn ? (f.xpAt || 0) + ':' + (f.xpGain || 0) : '0') + '|' + 0,
    moving: !!f.xpOn,
  });
  const play = (beats, base, step) => {
    const now = drawStore(), was = drawStore();
    let drawsNow = 0, drawsWas = 0;
    for (let i = 0; i < beats; i++) {
      const f = base(step(i) || {});
      const a = railLook(f), b = shipped(f);
      if (drawNow(now, a.key, a.moving)) drawsNow++;
      if (drawNow(was, b.key, b.moving)) drawsWas++;
    }
    return { now: drawsNow, was: drawsWas };
  };
  const rest = play(120, standIn, () => null);
  check('3a a minute at rest: one draw of 120 looks', rest.now === 1 && rest.was === 1, rest);
  const tag = play(40, standIn, (i) => (i >= 10 ? { test: true } : null));
  check('3b test mode turned on in the Test panel: the tag is drawn at the next look (v2.3.7182\'s key: never)', tag.now === 2 && tag.was === 1, tag);
  const rec = play(40, standIn, (i) => ({ ap: 0, apKnown: i >= 6 }));
  check('3c the achievement record comes with the points the same: one draw takes the word\'s first reading (v2.3.7182\'s key: none)', rec.now === 2 && rec.was === 1, rec);
  /* an XP gain at look 10, its bar up for six looks (3 s), with NO top bar drawn */
  const xp = play(40, standIn, (i) => (i >= 10 && i < 16 ? { xpOn: true, xpAt: 5000, xpGain: 12 } : null));
  check('3d an XP gain with no bar drawn: no draw for it (v2.3.7182\'s key: ' + xp.was + ' draws, the stand-in drawn again at every look of it)', xp.now === 1 && xp.was === 8, xp);
  const xpBar = play(40, withBar, (i) => (i >= 10 && i < 16 ? { xpOn: true, xpAt: 5000, xpGain: 12 } : null));
  check('3e ...and with the bar drawn: every look while it is up, and the one that takes it down, as before', xpBar.now === 8 && xpBar.was === 8, xpBar);
  const walk = play(40, withBar, (i) => (i >= 20 ? { title: 'Emberfall' } : null));
  check('3f a walk into another land with the bar drawn: its name follows at the next look (v2.3.7182\'s key: not until something else changed)', walk.now === 2 && walk.was === 1, walk);
  const purse = play(40, withBar, (i) => (i >= 5 ? { gold: 120 } : { gold: null }));
  check('3g the worker\'s record comes with the same purse: the bar\'s gold is drawn (v2.3.7182\'s key: not)', purse.now === 2 && purse.was === 1, purse);
}

/* ── 4. the text ── */
{
  const zh = read('src/ui/mobile/ZoneHeader.jsx');
  const p0 = zh.indexOf('const st = drawStore();');
  const p1 = zh.indexOf('}, 500);', p0);
  const poll = p0 >= 0 && p1 > p0 ? zh.slice(p0, p1) : '';
  const render = p1 > 0 ? zh.slice(p1) : '';
  check('4a the beat makes its key with railLook and draws by it (RED on v2.3.7182)',
    /const look = railLook\(f\);\s*if \(drawNow\(st, look\.key, look\.moving\)\) startTransition\(\(\) => force\(\(v\) => v \+ 1\)\);/.test(poll)
    && /import \{ railLook \} from '\.\.\/\.\.\/game\/railLook\.js';/.test(zh), { poll: poll.slice(0, 200) });
  check('4b the spin\'s dead term is gone: nothing in the beat reads a field off loginSpinBus.state, a method (RED on v2.3.7182)', poll !== '' && !/loginSpinBus/.test(poll));
  /* each fact, as the beat reads it and as the render under it does: a render that changes its reader fails here, and the key follows */
  const pairs = [
    ['const bar0 = topBarLive(ui2FrameOn());', 'if (!topBarLive(ui2FrameOn())) {'],
    ['test: testModeOn(S0),', 'testTag={testModeOn(S) ? '],
    ['test: testModeOn(S0),', '{testModeOn(S) && ('],
    ["title: (bar0 || S0.currentZone !== 'wheel') ? placeName(S0) : '',", "title={S.currentZone === 'wheel' ? '' : placeName(S)}"],
    ["title: (bar0 || S0.currentZone !== 'wheel') ? placeName(S0) : '',", '>{placeName(S) '],
    ['coins: S0.rpg && S0.rpg.coins,', 'const purse = (S.rpg && (S.rpg.coins || 0)) || 0;'],
    ['const apOn0 = achvLive(S0);', 'const apOn = achvLive(S);'],
    ['ap: apOn0 ? achvApTotal(S0) : 0,', 'const ap = apOn ? achvApTotal(S) : 0;'],
    ['apKnown: !!(apOn0 && S0._achv && S0._achv.known),', 'if (apOn && S._achv && S._achv.known) {'],
    ['const gold0 = topGoldModel(S0, topGoldOn());', 'const gold = topGoldModel(S, topGoldOn());'],
    ['f.gold = gold0 ? gold0.n : null;', 'tg.n = gold ? gold.n : null;'],
    ['f.spinCap = !!(S0._serverCaps && S0._serverCaps.loginspin);', 'S._serverCaps && S._serverCaps.loginspin ? ('],
    ['f.door = logoutOnBar(menus3On(), !!(isWheelTrialZone(S0.currentZone) && wheelMapInfo()));', '{!logoutOnBar(menus3On(), !!(isWheelTrialZone(S.currentZone) && wheelMapInfo())) ? null : <button'],
    ['const hudBar0 = charHudOn() && !(hudArtOn() && hudBelowLive(ui2FrameOn()));', 'const hudHasBar = charHudOn() && !(hudArtOn() && hudBelowLive(ui2FrameOn()));'],
    ["f.xpOn = !hudBar0 && (xpBarShown(xb0, Date.now()) || (!!xb0 && typeof window !== 'undefined' && window.__btXpHold === true));",
      "const xpOn = !hudHasBar && (xpBarShown(xb, Date.now()) || (!!xb && typeof window !== 'undefined' && window.__btXpHold === true));"],
  ];
  const off = pairs.filter(([inPoll, inRender]) => poll.indexOf(inPoll) < 0 || render.indexOf(inRender) < 0).map(([a, b]) => (poll.indexOf(a) < 0 ? 'beat: ' + a : 'render: ' + b));
  check('4c each fact is read in the beat the way the render reads it (RED on v2.3.7182: the tag, the name, the record, the bar\'s gold, slot and door were not read)', poll !== '' && off.length === 0, off);
  const b0 = poll.indexOf('if (bar0) {');
  check('4d the XP bar, the bar\'s gold, its slot and its door are read only where a bar is drawn',
    b0 > 0 && ['f.xpOn =', 'f.xpAt =', 'f.xpGain =', 'f.gold =', 'f.spinCap =', 'f.door ='].every((w) => poll.indexOf(w) > b0));
  check('4e the beat still reads the state its render kept, and draws at once with none (no new reach for the state)',
    /const S0 = stateSnapRef\.current;\s*if \(!S0\) \{ force\(\(v\) => v \+ 1\); return; \}/.test(poll) && /stateSnapRef\.current = S;/.test(render)
    && /if \(typeof document !== 'undefined' && document\.visibilityState === 'hidden'\) return;/.test(poll));
  check('4f an XP gain still draws the rail the moment it lands, outside the beat (v2.3.3695)', /useEffect\(\(\) => onXpBar\(\(\) => force\(\(v\) => v \+ 1\)\), \[\]\);/.test(zh));
  const standInFile = read('src/ui/hud/NoTopBar.jsx');
  check('4g the stand-in draws only what it is handed (the name, the tag, the panel): it reads no state of its own',
    /export default function NoTopBar\(\{ title, testTag, testWhy, dev \}\) \{/.test(standInFile) && !/_gameState|getState\(|_xpBar|\.coins\b/.test(standInFile));
  check('4h railLook.js imports nothing', !/^\s*import\s/m.test(read('src/game/railLook.js')));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all rail-look checks passed');
