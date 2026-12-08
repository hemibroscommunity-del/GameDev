/* ═══ v2.3.7191 (card PERF PR 12): THE RESTING BAND'S BEAT DRAWS WHAT CHANGES ═══
 *
 * v2.3.7182 put the band's 200 ms beat (BottomDashboard.jsx) behind
 * drawOnChange (a view draws again only when its KEY changes, or while
 * something on it moves by the clock).  The band is BroTown's sibling, so
 * the beat is its only redraw from the game's state.  The key held the zone,
 * dying, the three pools, gold, the level, the hand, the points to spend,
 * the weapon bag's LENGTH and three marks, and so:
 *   - a stack's count, a new stack, a new piece of armour were in no key: a
 *     player chopping with full pools sees the count stand still;
 *   - the Quests dot's term was `readyQuestCount(R0)`, the character handed
 *     to a function that reads the state: always 0;
 *   - More's badge went by `_unreadChats` and `_unreadDm`, which nothing
 *     writes; the bell's unread lines and a ready spin were in no key;
 *   - the worn cells, a "?" piece's reveal, the name, the chips, the skill
 *     tiles and the pet were in no key;
 *   - the pools were, though the look every player has draws none of them.
 * (All of it read from the code and played below; none was seen on a phone.)
 * The key is one pure function now (src/game/bandLook.js), made from the
 * facts BottomDashboard's bandFacts reads with the render's own readers.
 *
 *   1. THE BAG'S MARK (bagMark, pieceMark): every stack's count and every
 *      spare piece in its place; a "?" piece; a new object for the same
 *      piece (the bag's order); and nothing else of the character.
 *   2. THE KEY (bandLook) for the look every player has (the former look,
 *      the one Bro tab): it changes with each thing the row, the bag, the
 *      nine cells, the card and the Pet bar draw, and with nothing else (not
 *      the pools, the zone or the place).
 *   3. THE OTHER SHAPES: open or busy (every look draws), the side column,
 *      folded, the new frame, `?onebro=0` (the old card's three bars).
 *   4. PLAYED THROUGH drawOnChange on the beat's 200 ms: chopping with full
 *      pools, a regen with nothing else changing, a quest made ready --
 *      beside v2.3.7182's own key on the same play.  And the rule's
 *      off-ramp, `?drawgate=0`: the band at rest is drawn at every look.
 *   5. THE TEXT: the beat makes its key with bandLook from bandFacts; the
 *      marks are made in one place from the STATE; the facts are read with
 *      the render's readers; the pickup watcher's mark holds the cape (each
 *      RED on v2.3.7182).  And readyQuestCount itself, run: given the
 *      character it counts nothing.
 *   6. WHAT THE KEY LEAVES OUT IS NOT DRAWN: the one Bro card, the row, the
 *      badges and the cells read no pool and no zone (a pool drawn there one
 *      day goes in the key: this check says so).
 * Break proofs (each one run, 2026-12-08, in a copy of the tree, so no file
 * another suite reads was broken meanwhile; after "->", the checks that went
 * red). v2.3.7182's BottomDashboard.jsx back -> 5a, 5b, 5c, 5d, 5e, 5g, 5h,
 * 5i. In bandLook.js: the bag's mark out of the key -> 2f, 2g, 2l, 3e, 4a;
 * the pools back in the one Bro key -> 2s, 3g, 4b; the row's marks out of
 * the key -> 2b, 2c, 2d, 2e, 3c, 4c; a piece read by a fixed list of fields
 * -> 1f, 1m, 2j; the "?" not asked -> 1h, 2l; the piece's identity not asked
 * -> 1i, 2l; an open page, a busy bag, new caps not live -> 3a; a chip's bar
 * unrounded -> 2o; the worn pieces out of the key -> 2i, 2j, 3e; folded
 * reads the bag -> 3c; the frame reads the card -> 3e; the old card's HP off
 * its display scale -> 3g; an empty place dropped -> 1g; a stack at 0 kept
 * -> 1b; a badge past nine by its number -> 2e; the side column reads the
 * state -> 3b; the pet out of the key -> 2r; the name out of the key -> 2m;
 * the coins out of the key -> 2h, 3e; the Skills leaf's dot out of the key
 * -> 2p; a table inside a piece not read -> 1m; the cape, the layers and the
 * pins out of the key -> 2k; the Skills leaf reads the chips -> 2q; the
 * stacks out of the bag's mark -> 1a, 1b, 2f, 3e, 4a; only the weapons' list
 * read (v2.3.7182 read its length) -> 1c, 1f, 1h, 2g, 2l; a list by its
 * length, v2.3.7182's way -> 1e, 1f, 1h, 1i, 2l; the pools and the gold in
 * the bag's mark -> 1k, 2s, 3g, 4b; the band at rest moves by the clock
 * (every look draws: no saving) -> 2a, 4a, 4b, 4c, 4d; the chips out of the
 * key -> 2n, 2o; the zone and dying back in the key -> 2t; the People dot
 * out of the frame's key -> 3d; the old card's mana and stamina out of its
 * key -> 3f; bandLook.js imports a module -> 5j; the lists run together (no
 * mark between them) -> 1d; the hand out of the key -> 2h; the level out of
 * the key -> 2m; a skill tile's level out of the key -> 2q; the Menu's mark
 * out of the frame's key -> 3d. In BottomDashboard.jsx: the Quests dot asks
 * the counter for the character again -> 5c; the beat ignores `moving` ->
 * 5a; the watcher's mark without the cape -> 5i; the facts do not ask which
 * pieces are "?" -> 5d; a trade no longer keeps the band live -> 5g; the
 * render does not tell the beat its shape -> 5h; the key's marks made apart
 * from the render's -> 5c; a field nothing writes read again -> 5b, 5g; the
 * chips found another way than the card's -> 5e; the beat reads the
 * character itself again -> 5a; the stale caps not asked -> 5g; the chips'
 * bar not the card's -> 5d. In OneBroCard.jsx (not this change's file: in
 * the copy only): the one Bro card draws a pool -> 6a. In GearTab.jsx (not
 * this change's file: in the copy only): the Gear tab reads a pool outside
 * the old card's bars -> 6b. In NavRail.jsx (not this change's file: in the
 * copy only): the row draws the zone -> 6a. In questModel.js (not this
 * change's file: in the copy only): the Quests counter made to take the
 * character too -> 5f. In drawOnChange.js (run 2026-12-08, the same way):
 * drawNow never asks the switch -> 4e; the switch asked by another name
 * (`drawgates`) -> 4e; the switch read the wrong way round (`!sw(...)`) ->
 * 4a, 4b, 4c, 4d, 4e.
 *
 * Pure node: bandLook has no imports; drawOnChange has one, the switches'
 * reader (src/game/switches.js), which asks the page's address at every ask,
 * so 4e writes one.  5f imports the quest model (questModel.js) to run the
 * Quests dot's own counter. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { bandLook, bagMark, pieceMark } from '../../src/game/bandLook.js';
import { drawStore, drawNow } from '../../src/game/drawOnChange.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}

/* a character at rest in BroTown: full pools or not, a small bag, a sword and a bow worn */
const mkS = () => ({
  myName: 'Bro', currentZone: 'wheel', _dying: false, player: { x: 1200, y: 800 },
  rpg: {
    coins: 120, level: 4, activeSlot: 'melee', hp: 900, maxHp: 1000, mana: 40, maxMana: 100, stamina: 70, maxStamina: 100,
    inventory: { pine_log: 3, fish_trout: 1, old_boot: 0 },
    weapon: { type: 'greatsword', name: 'Copper Greatsword', gearBase: 'copper', tierMult: 1.1, quality: 'normal', gid: 'w1' },
    rangedWeapon: { type: 'bow', gearBase: 'ww_pine', quality: 'normal', gid: 'w3' }, staffWeapon: null,
    shield: { name: 'Pine Shield', gearBase: 'wood', tierMult: 1 }, armor: null, legsArmor: null, amulet: null,
    weaponStash: [{ type: 'sword', gearBase: 'copper', tierMult: 1.1, quality: 'normal', gid: 'w2' }],
    shieldStash: [], armorStash: [{ name: 'Copper Torso', mat: 'copper', quality: 'normal', gid: 'a1' }], legsStash: [], gearStash: [],
  },
});
/* what the beat hands in at rest for the look every player has: the former look, the one Bro tab on Info */
const facts = (S, o) => Object.assign({
  S, open: false, busy: false, stale: false, land: false, folded: false, frame: false,
  rail: [0, false, undefined, 0, 0], hidden: () => false, ident: null, locks: '', cape: 'none', equip: 'none,tshirt,none',
  level: 4, oneBro: true, tab: 'info', skillsNew: false, chips: [[4, 0, 0.5], [1, 0, 0], [1, 0, 0]], tiles: null, pet: null,
}, o);
const keyOf = (S, o) => bandLook(facts(S, o)).key;
/* the key before and after one change to the state */
const moved = (change, o) => { const S = mkS(); const a = keyOf(S, o); change(S); return a !== keyOf(S, o); };

/* ── 1. the bag's mark ── */
{
  const mark = (change, opts) => { const S = mkS(); const a = bagMark(S.rpg, opts); change(S.rpg); return a !== bagMark(S.rpg, opts); };
  check('1a a stack\'s count changes the mark (RED on v2.3.7182\'s key: no count in it)', mark((R) => { R.inventory.pine_log = 4; }));
  check('1b a new stack changes it; a stack at 0 is not in it', mark((R) => { R.inventory.oak_log = 1; }) && !mark((R) => { delete R.inventory.old_boot; }) && !mark((R) => { R.inventory.mud = 0; }));
  const lists = ['weaponStash', 'shieldStash', 'armorStash', 'legsStash', 'gearStash'];
  const grown = lists.map((l) => mark((R) => { R[l].push({ name: 'New', gid: 'n-' + l }); }));
  check('1c a new spare piece in each of the bag\'s five lists changes it (v2.3.7182: the weapons\' length alone)', grown.every(Boolean), grown);
  const a = bagMark({ weaponStash: [{ gid: 'x' }], armorStash: [] });
  const b = bagMark({ weaponStash: [], armorStash: [{ gid: 'x' }] });
  check('1d the same piece in another list is another mark', a !== b, { a, b });
  check('1e a piece swapped in its place (the list no longer) changes it', mark((R) => { R.weaponStash[0] = { type: 'greatsword', gearBase: 'iron', quality: 'rare', gid: 'w9' }; }));
  check('1f any field of a piece changes it: the bag stacks spare armour by all of them (gearBag.js groupSpare)',
    mark((R) => { R.armorStash[0].quality = 'rare'; }) && mark((R) => { R.armorStash[0].wear = 2; }) && mark((R) => { delete R.weaponStash[0].tierMult; }));
  check('1g an empty place is kept: a square is named by its place', bagMark({ weaponStash: [null, { gid: 'x' }] }) !== bagMark({ weaponStash: [{ gid: 'x' }] }));
  const S = mkS();
  const shown = bagMark(S.rpg, { hidden: () => false });
  const q = bagMark(S.rpg, { hidden: (kind, i) => kind === 'stashArmor' && i === 0 });
  check('1h a "?" piece is marked, so its reveal landing is a change with no field of it changed', shown !== q && /\?name=Copper Torso/.test(q), { shown, q });
  const seen = new Map();
  const ident = (p) => { if (!seen.has(p)) seen.set(p, seen.size + 1); return seen.get(p); };
  const same = bagMark(S.rpg, { ident });
  const again = bagMark(S.rpg, { ident });
  S.rpg.weaponStash = S.rpg.weaponStash.map((p) => Object.assign({}, p));   /* the worker sends the list again */
  const resent = bagMark(S.rpg, { ident });
  check('1i the same pieces as NEW objects are a new mark with `ident` (the bag orders by first sight), the same objects are not', same === again && resent !== same, { same, resent });
  check('1j ...and without `ident` (the pickup watcher) a list sent again is the same mark', (() => { const T = mkS(); const m = bagMark(T.rpg); T.rpg.weaponStash = T.rpg.weaponStash.map((p) => Object.assign({}, p)); return m === bagMark(T.rpg); })());
  check('1k nothing else of the character is in it: the pools, gold, the level, the worn pieces, the amulets\' list',
    !mark((R) => { R.hp = 1; R.mana = 0; R.stamina = 0; R.coins = 9; R.level = 9; R.weapon = null; R.amuletStash = [{ tier: 2 }]; }));
  check('1l no character: an empty mark; a piece that is not a table: its text', bagMark(null) === '' && pieceMark(null) === '-' && pieceMark('ring') === 'ring');
  check('1m a field that is itself a table is read one level down', pieceMark({ gem: { el: 'fire' } }) !== pieceMark({ gem: { el: 'ice' } }));
}

/* ── 2. the key, for the look every player has ── */
{
  check('2a at rest nothing moves by the clock, and the same facts are the same key', bandLook(facts(mkS())).moving === false && keyOf(mkS()) === keyOf(mkS()));
  /* the row's marks, as NavRail draws them */
  const rail = (r) => keyOf(mkS(), { rail: r });
  const r0 = rail([0, false, undefined, 0, 0]);
  check('2b the Quests dot changes the key (RED on v2.3.7182: its term was always 0)', rail([0, true, undefined, 0, 0]) !== r0);
  check('2c More\'s badge changes the key, and its count (RED on v2.3.7182: two fields nothing writes)', rail([0, false, undefined, 0, 1]) !== r0 && rail([0, false, undefined, 0, 1]) !== rail([0, false, undefined, 0, 2]));
  check('2d the points to spend, a plain dot, the Codex\'s count: each its own key',
    new Set([r0, rail([3, false, undefined, 0, 0]), rail([true, false, undefined, 0, 0]), rail([0, false, undefined, 2, 0])]).size === 4);
  check('2e past nine the badge says "9+": 9 and 10 differ, 10 and 25 do not (nothing drawn changes)', rail([9, false, undefined, 0, 0]) !== rail([10, false, undefined, 0, 0]) && rail([10, false, undefined, 0, 0]) === rail([25, false, undefined, 0, 0]));
  /* the Gear tab under the row */
  check('2f a stack\'s count changes the key: the bag\'s square (RED on v2.3.7182)', moved((S) => { S.rpg.inventory.pine_log++; }));
  check('2g a new piece of armour changes the key (RED on v2.3.7182: only the weapons\' length)', moved((S) => { S.rpg.armorStash.push({ name: 'Iron Torso', mat: 'iron', gid: 'a2' }); }));
  check('2h the coins and the hand change the key', moved((S) => { S.rpg.coins += 5; }) && moved((S) => { S.rpg.activeSlot = 'ranged'; }));
  const worn = ['weapon', 'rangedWeapon', 'staffWeapon', 'shield', 'armor', 'legsArmor', 'amulet'].map((w) => moved((S) => { S.rpg[w] = { name: 'Other', gid: 'o-' + w }; }));
  check('2i each of the seven worn pieces changes the key (RED on v2.3.7182: none in it)', worn.every(Boolean), worn);
  check('2j a gem set in the hand\'s weapon, a piece\'s grade: a field of a worn piece changes the key', moved((S) => { S.rpg.weapon.element1 = 'fire'; }) && moved((S) => { S.rpg.shield.quality = 'rare'; }));
  const k0 = keyOf(mkS());
  check('2k the cape, the worn layers, the pinned squares: each changes the key',
    keyOf(mkS(), { cape: 'harvest' }) !== k0 && keyOf(mkS(), { equip: 'steelplate,tshirt,none' }) !== k0 && keyOf(mkS(), { locks: 'pine_log' }) !== k0);
  check('2l a "?" piece and a list sent again reach the key through the bag\'s mark',
    keyOf(mkS(), { hidden: (kind) => kind === 'stashArmor' }) !== k0
    && (() => { const S = mkS(); const seen = new Map(); const ident = (p) => { if (!seen.has(p)) seen.set(p, seen.size + 1); return seen.get(p); };
      const a = keyOf(S, { ident }); S.rpg.weaponStash = S.rpg.weaponStash.map((p) => Object.assign({}, p)); return a !== keyOf(S, { ident }); })());
  /* the card and the Pet bar */
  check('2m the name and the level change the key', moved((S) => { S.myName = 'Other Bro'; }) && keyOf(mkS(), { level: 5 }) !== k0);
  const chips = (c) => keyOf(mkS(), { chips: c });
  const c0 = chips([[4, 0, 0.5], [1, 0, 0], [1, 0, 0]]);
  check('2n a chip\'s level, its points and its XP bar change the key (RED on v2.3.7182: none in it)',
    chips([[5, 0, 0.5], [1, 0, 0], [1, 0, 0]]) !== c0 && chips([[4, 1, 0.5], [1, 0, 0], [1, 0, 0]]) !== c0 && chips([[4, 0, 0.6], [1, 0, 0], [1, 0, 0]]) !== c0
    && chips([[4, 0, 0.5], [1, 0, 0], [1, 0, 0.3]]) !== c0);
  check('2o ...the bar to the one decimal of a percent its width is written with: less is the same key', chips([[4, 0, 0.5001], [1, 0, 0], [1, 0, 0]]) === c0 && chips([[4, 0, 0.502], [1, 0, 0], [1, 0, 0]]) !== c0);
  check('2p the Skills leaf\'s dot (a level not yet looked at) changes the key on Info', keyOf(mkS(), { skillsNew: true }) !== k0);
  const tiles = (t) => keyOf(mkS(), { tab: 'skills', tiles: t });
  const t0 = tiles([{ level: 3, frac: 0.2 }, { level: 1, frac: 0 }]);
  check('2q on Skills the ten tiles are the key: a level, a bar; a skill at its cap is a full bar; the chips and the dot are not read',
    t0 !== k0 && tiles([{ level: 4, frac: 0.2 }, { level: 1, frac: 0 }]) !== t0 && tiles([{ level: 3, frac: 0.25 }, { level: 1, frac: 0 }]) !== t0
    && tiles([{ level: 3, frac: null }, { level: 1, frac: 0 }]) === tiles([{ level: 3, frac: 1 }, { level: 1, frac: 0 }])
    && keyOf(mkS(), { tab: 'skills', tiles: [{ level: 3, frac: 0.2 }], chips: [[9, 9, 0.9]], skillsNew: true }) === keyOf(mkS(), { tab: 'skills', tiles: [{ level: 3, frac: 0.2 }] }));
  check('2r the pet: none, one out, one renamed', new Set([k0, keyOf(mkS(), { pet: { id: 'p1', kind: 'slime', stage: 1 } }), keyOf(mkS(), { pet: { id: 'p1', kind: 'slime', stage: 1, name: 'Goo' } })]).size === 3);
  /* and nothing else */
  check('2s the pools are NOT in this look\'s key: no bar of them is drawn (RED on v2.3.7182 the other way: a regen drew the band)',
    !moved((S) => { S.rpg.hp = 100; S.rpg.maxHp = 2000; S.rpg.mana = 0; S.rpg.maxMana = 50; S.rpg.stamina = 1; S.rpg.maxStamina = 300; }));
  check('2t nor the zone, dying, the place, the worker\'s quest counters: nothing the resting band draws',
    !moved((S) => { S.currentZone = 'dungeon_3'; S._dying = true; S.player.x += 500; S.rpg._questKills = { q: 3 }; S.monsters = [{}]; S._unreadChats = 4; S._unreadDm = 2; }));
  check('2u a key is made with no facts at all (every look draws), and with a state that has no character yet',
    bandLook().moving === true && bandLook(null).key === '' && typeof bandLook({ S: {}, rail: [1] }).key === 'string' && bandLook({ S: {}, rail: [1] }).moving === false);
}

/* ── 3. the other shapes ── */
{
  const live = ['open', 'busy', 'stale'].map((w) => bandLook(facts(mkS(), { [w]: true })));
  check('3a a page open, a window through the bag or a pick, the worker\'s caps new: every look draws', live.every((l) => l.moving === true && l.key === '') && bandLook(facts(null)).moving === true, live);
  const land = (change) => { const S = mkS(); const a = keyOf(S, { land: true }); change(S); return a === keyOf(S, { land: true, rail: [9, true, 1, 1, 1] }); };
  check('3b the side column at rest draws only its OPEN chip: one key whatever the state', land((S) => { S.rpg.inventory.pine_log = 99; S.rpg.coins = 0; }) && bandLook(facts(mkS(), { land: true })).moving === false);
  check('3c folded, the row alone: a mark changes the key, the bag, the coins and the card do not',
    keyOf(mkS(), { folded: true, rail: [0, true, undefined, 0, 0] }) !== keyOf(mkS(), { folded: true })
    && !moved((S) => { S.rpg.inventory.pine_log = 99; S.rpg.coins = 0; S.myName = 'x'; S.rpg.weapon = null; }, { folded: true })
    && keyOf(mkS(), { folded: true }) !== keyOf(mkS()));
  const fr = (o) => keyOf(mkS(), Object.assign({ frame: true, menu: { count: 0, glow: false, dot: false }, people: false }, o));
  const f0 = fr();
  check('3d the new frame: the Menu\'s mark (count, glow, dot) and People\'s dot change the key',
    new Set([f0, fr({ menu: { count: 2, glow: true, dot: false } }), fr({ menu: { count: 0, glow: false, dot: true } }), fr({ people: true })]).size === 4);
  check('3e ...its two panels: the bag, the coins and a worn piece do; the name, the level, the chips and the pet do not (no card)',
    moved((S) => { S.rpg.inventory.pine_log++; }, { frame: true }) && moved((S) => { S.rpg.coins++; }, { frame: true }) && moved((S) => { S.rpg.shield = null; }, { frame: true })
    && !moved((S) => { S.myName = 'x'; }, { frame: true }) && fr({ level: 9, chips: [[9, 9, 0.9]], pet: { id: 'p' }, rail: [5] }) === f0);
  /* `?onebro=0`: the old card, the bro over his three bars */
  const scale = (n) => (n <= 0 ? 0 : Math.ceil(n / 10));   /* the HP's display scale (toDisplayHp's shape) */
  const old = { oneBro: false, hp: scale };
  check('3f `?onebro=0`: mana and stamina change the key, as their bars\' widths do', moved((S) => { S.rpg.mana = 41; }, old) && moved((S) => { S.rpg.stamina = 70.5; }, old) && moved((S) => { S.rpg.maxMana = 120; }, old));
  check('3g ...HP on its display scale: a point inside one shown number is the same key, the next number is not', !moved((S) => { S.rpg.hp = 899; }, old) && moved((S) => { S.rpg.hp = 890; }, old) && moved((S) => { S.rpg.maxHp = 1100; }, old));
  check('3h ...and that card has no chips, tiles or Pet bar', keyOf(mkS(), Object.assign({ chips: [[9, 9, 0.9]], pet: { id: 'p' }, tab: 'skills', skillsNew: true }, old)) === keyOf(mkS(), old));
}

/* ── 4. played through drawOnChange on the beat's 200 ms ── */
{
  /* v2.3.7182's key as it shipped, on the same play: its helpers' answers handed in; readyQuestCount was
     given the character, which counts nothing (5f), so its term is the 0 it always was */
  const shipped = (S0, h) => {
    const R0 = S0.rpg;
    return (S0.currentZone || '') + '|' + (S0._dying ? 1 : 0) + '|' + (S0._unreadChats || 0) + '|' + (S0._unreadDm || 0)
      + '|' + (R0 ? (Math.round(R0.hp || 0) + '/' + Math.round(R0.maxHp || 0) + ',' + Math.round(R0.mana || 0) + ',' + Math.round(R0.stamina || 0)
        + ',' + (R0.coins || 0) + ',' + (R0.level || 0) + ',' + (R0.activeSlot || '') + ',' + h.pts
        + ',' + (h.skillsNew ? 1 : 0) + ',' + 0
        + ',' + (R0.weaponStash ? R0.weaponStash.length : 0)) : '0')
      + '|' + (h.rewards ? 1 : 0) + '|' + h.codex;
  };
  const play = (beats, step) => {
    const S = mkS();
    const h = { pts: 0, skillsNew: false, rewards: 0, codex: 0, questReady: false };
    const now = drawStore(), was = drawStore();
    let drawsNow = 0, drawsWas = 0;
    for (let i = 0; i < beats; i++) {
      step(S, h, i);
      const look = bandLook(facts(S, { rail: [h.pts, h.questReady || h.rewards > 0, undefined, h.codex, 0] }));
      if (drawNow(now, look.key, look.moving)) drawsNow++;
      if (drawNow(was, shipped(S, h), false)) drawsWas++;
    }
    return { now: drawsNow, was: drawsWas };
  };
  const chop = play(51, (S, h, i) => { if (i > 0 && i % 5 === 0) S.rpg.inventory.pine_log++; });
  check('4a chopping with full pools, a log every second for 10 s: drawn at the first look and at each of the 10 logs (v2.3.7182\'s key: ' + chop.was + ' draw)', chop.now === 11 && chop.was === 1, chop);
  const regen = play(51, (S, h, i) => { if (i > 0) { S.rpg.stamina = Math.min(100, S.rpg.stamina + 0.6); S.rpg.mana = Math.min(100, S.rpg.mana + 1); S.rpg.hp = Math.min(1000, S.rpg.hp + 2); } });
  check('4b a regen with nothing on the band changing: one draw (v2.3.7182\'s key: ' + regen.was + ' draws of 51 looks)', regen.now === 1 && regen.was > 40, regen);
  const quest = play(20, (S, h, i) => { if (i === 10) h.questReady = true; });
  check('4c a quest made ready: the dot is drawn at that look (v2.3.7182\'s key: never)', quest.now === 2 && quest.was === 1, quest);
  const still = play(300, () => {});
  check('4d a minute at rest: one draw of 300 looks', still.now === 1, still);
  /* v2.3.7191: `?drawgate=0`, the rule's off-ramp for one phone (drawOnChange.js): the same minute at rest
     is drawn at every look, as the band was before v2.3.7182 */
  const had = Object.getOwnPropertyDescriptor(globalThis, 'location');
  let off = null;
  try {
    Object.defineProperty(globalThis, 'location', { value: { search: '?drawgate=0' }, configurable: true, writable: true });
    off = play(300, () => {});
  } finally {
    if (had) Object.defineProperty(globalThis, 'location', had); else delete globalThis.location;
  }
  check('4e the same minute with `?drawgate=0` in the address: drawn at each of the 300 looks (the rule\'s off-ramp)', !!off && off.now === 300, off);
}

/* ── 5. the text ── */
{
  const bd = read('src/ui/mobile/BottomDashboard.jsx');
  const p0 = bd.indexOf('const st = drawStore();');
  const p1 = bd.indexOf('}, 200);', p0);
  const poll = p0 >= 0 && p1 > p0 ? bd.slice(p0, p1) : '';
  check('5a the beat makes its key with bandLook from bandFacts, and reads the character itself no more (RED on v2.3.7182)',
    /look = bandLook\(bandFacts\(stateSnapRef\.current, bandShapeRef\.current, ident\)\);/.test(poll) && /if \(!drawNow\(st, look\.key, look\.moving\)\) return;/.test(poll)
    && !/readyQuestCount|R0\b|\.hp\b|weaponStash/.test(poll), { poll: poll.slice(0, 200) });
  check('5b the two fields nothing writes are read nowhere in the band (RED on v2.3.7182)', !/_unreadChats|_unreadDm/.test(bd));
  const d0 = bd.indexOf('function bandDots(Sb, withSocial) {');
  const d1 = bd.indexOf('\nfunction bandFacts(S0, shape, ident) {', d0);
  const e1 = bd.indexOf('\nexport const BottomDashboard = () => {', d1);
  const dotsFn = d0 >= 0 && d1 > d0 ? bd.slice(d0, d1) : '';
  const factsFn = d1 >= 0 && e1 > d1 ? bd.slice(d1, e1) : '';
  check('5c the row\'s marks are made in ONE place, from the state, for the render and the key (RED on v2.3.7182: the key asked the counter for the character)',
    /quests: readyQuestCount\(Sb\) > 0 \|\| rewardsWaiting\(Sb\) > 0,/.test(dotsFn) && /more: notifUnread\(Sb\) \+ spinOnMore\(Sb, ui2FrameOn\(\), loginSpinBus\.get\(\)\),/.test(dotsFn)
    && /encyclopedia: codexFreshCount\(Sb\),/.test(dotsFn) && (bd.match(/readyQuestCount\(/g) || []).length === 1 && (bd.match(/notifUnread\(/g) || []).length === 1
    && /const \{ dots, pts: _pts, skillsNew: _skillsNew \} = bandDots\(Sb, true\);/.test(bd) && /const d = bandDots\(S0, f\.frame\);/.test(factsFn)
    && /else f\.rail = RAIL_ITEMS\.map\(\(it\) => d\.dots\[it\.id\]\);/.test(factsFn) && /f\.menu = frameMarks\(d\.dots, d\.pts, d\.skillsNew\)\.menu; f\.people = chatPeopleDot\(S0\)\.dock;/.test(factsFn));
  const readers = [/f\.hidden = shownUnrevealed;/, /f\.ident = ident;/, /f\.locks = lockedKeysInOrder\(\)\.join\(','\);/, /f\.cape = getCape\(\);/,
    /f\.equip = getEquip\('chest'\) \+ ',' \+ getEquip\('shirt'\) \+ ',' \+ getEquip\('legs'\);/, /f\.level = charLevel\(R0\);/, /f\.oneBro = ONE_BRO_ROW;/,
    /if \(!ONE_BRO_ROW\) \{ f\.hp = toDisplayHp; return f; \}/, /f\.tab = oneBroBus\.state\.tab;/, /f\.tiles = lifeTiles\(R0, null, null\);/,
    /const k = s \? combatSkillState\(R0, s\) : null; return k \? \[k\.lvl, k\.unspent, xpFrac\(k\.xp\)\] : null;/, /f\.pet = activePet\(S0\);/];
  const missing = readers.filter((re) => !re.test(factsFn)).map(String);
  check('5d the facts are read with the readers the Gear tab and the one Bro card draw with (RED on v2.3.7182: no such function)', factsFn !== '' && missing.length === 0, missing);
  const card = read('src/ui/mobile/dash/OneBroCard.jsx');
  const find1 = 'const w = BRO_WEAPONS.find((x) => x.cat === cat);', find2 = 'WEAPON_SKILLS.find((x) => x.key === (w && w.skill))';
  check('5e the three chips\' skills are found the way the card finds them (OneBroCard.jsx chipStates)',
    card.indexOf(find1) >= 0 && card.indexOf(find2) >= 0 && bd.indexOf(find1) >= 0 && bd.indexOf(find2) >= 0 && /const CHIP_SKILLS = ONE_BRO_CHIPS\.map\(/.test(bd));
  check('5g what is not at rest is live: an open page, the shop, a trade, a pick, the tab\'s menus, a page of the card, an item\'s card, another player, a lit badge; and the caps the band last drew with',
    /open: dashboardPanelBus\.state\.mode !== 'bar',/.test(factsFn)
    && /busy: !!\(gt\.sel \|\| gt\.menu \|\| gt\.more \|\| oneBroBus\.state\.page \|\| shopBus\.open \|\| tradeBagBus\.open\s*\|\| itemDetailBus\.state\.open \|\| dashInspectBus\.state\.id != null \|\| statTapBus\.state\),/.test(factsFn)
    && /stale: \(\(S0 && S0\._serverCaps\) \|\| null\) !== _capsNow,/.test(factsFn) && /_capsNow = \(Sb && Sb\._serverCaps\) \|\| null;/.test(bd));
  check('5h the render tells the beat its shape (the side column, folded, the frame)', /bandShapeRef\.current = \{ land, folded: dashMin, frame: ui2 \};/.test(bd) && /land: !!sh\.land, folded: !!sh\.folded, frame: !!sh\.frame,/.test(factsFn));
  check('5i the pickup watcher\'s mark is the bag\'s mark and the worn cape (RED on v2.3.7182: lengths and counts, blind to a cape taken off)',
    /const sig = bagMark\(R\) \+ '\|' \+ getCape\(\);\s*if \(sig === lastSig\) return;\s*lastSig = sig;/.test(bd) && !/amuletStash/.test(bd));
  check('5j bandLook.js imports nothing', !/^\s*import\s/m.test(read('src/game/bandLook.js')));

  /* the Quests dot's own counter, run: it reads the STATE */
  const Q = await import('../../src/ui/mobile/sheet/questModel.js');
  const offer = Q.deriveQuestOffers({ rpg: { level: 1, _quests: {} }, npcs: [] })[0];
  const S = offer ? { rpg: { level: 1, _quests: { [offer.id]: 'complete' } } } : null;
  check('5f readyQuestCount counts a ready quest from the state, and nothing from the character (what v2.3.7182\'s key handed it)',
    !!S && Q.readyQuestCount(S) === 1 && Q.readyQuestCount(S.rpg) === 0, { quest: offer && offer.id });
}

/* ── 6. what the key leaves out is not drawn ── */
{
  const POOLS = /\.(hp|maxHp|mana|maxMana|stamina|maxStamina|currentZone|_dying)\b/;
  const files = ['src/ui/mobile/dash/OneBroCard.jsx', 'src/ui/mobile/dash/NavRail.jsx', 'src/ui/mobile/dash/StatBadges.jsx', 'src/ui/mobile/dash/gearCells.js', 'src/ui/mobile/dash/GearPanels.jsx'];
  const reads = files.filter((f) => POOLS.test(read(f)));
  check('6a the one Bro card, the row, the badges, the cells and the frame\'s panels read no pool, no zone (one that does goes in bandLook\'s key)', reads.length === 0, reads);
  const gt = read('src/ui/mobile/dash/GearTab.jsx');
  const v0 = gt.indexOf('const vitals = [');
  const o0 = gt.indexOf('if (ONE_BRO) {', v0);
  check('6b the Gear tab reads the pools in one place, the old card\'s three bars, which the one Bro card replaces',
    v0 >= 0 && o0 > v0 && (gt.match(/\bR\.(hp|maxHp|mana|maxMana|stamina|maxStamina)\b/g) || []).length === 6
    && /\['hp', toDisplayHp\(R\.hp \|\| 0\), toDisplayHp\(R\.maxHp \|\| 100\)\],\s*\['mana', R\.mana \|\| 0, R\.maxMana \|\| 100\],\s*\['stamina', R\.stamina \|\| 0, R\.maxStamina \|\| 100\],/.test(gt)
    && /<OneBroCard R=\{R\} S=\{S\} /.test(gt.slice(o0, o0 + 400)));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all band-look checks passed');
