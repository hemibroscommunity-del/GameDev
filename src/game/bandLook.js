/* ═══ v2.3.7191 (card PERF PR 12): WHAT THE RESTING BAND DRAWS, AS A KEY ═══
 *
 * v2.3.7182 put the band's 200 ms beat (ui/mobile/BottomDashboard.jsx) behind
 * drawOnChange (a view makes a KEY of everything it would draw, and draws
 * again only when the key changes or while something on it moves by the
 * clock).  The band is BroTown's sibling, so that beat is its only redraw
 * from the game's state: what the key leaves out stands still until
 * something the key does hold happens to change.  The key was the zone,
 * dying, HP, mana, stamina, gold, the level, the hand, the points to spend,
 * the weapon bag's LENGTH, and three of the row's marks.  So, at rest:
 *   - the bag.  A stack's count, a new stack, a new piece of armour: none
 *     was in the key.  A player chopping or fishing with full pools sees
 *     "Pine Log 3" stand still while the bag fills, until gold or HP moves;
 *   - the Quests dot.  The key asked `readyQuestCount(R0)`, the character
 *     where the function reads the state: always 0.  A quest made ready lit
 *     no dot until something else drew the band;
 *   - More's badge (the bell's unread lines, a ready spin).  The key read
 *     `_unreadChats` and `_unreadDm`, two fields nothing writes;
 *   - the nine worn cells, a "?" piece's reveal landing, the card's name and
 *     level, the three weapon chips (level, XP bar, the points dot), the ten
 *     skill tiles, the pet's name: in no key at all;
 *   - and the other way round: HP, mana and stamina drew the whole band
 *     again on every tick of a regen, though the look every player has (the
 *     one Bro tab) draws no vitals on it.
 * (All of it read from the code and played in node; none was seen on a
 * phone.)
 *
 * This is the key, made from what the band's render reads, in one place a
 * node test can hold (server/test/band-look.test.mjs).  No imports: the beat
 * hands in the facts, each read by the function the render reads it with
 * (BottomDashboard.jsx bandFacts).  The band has four shapes at rest:
 *   the former look   the row's marks, and the Gear tab under it: the coins,
 *                     the bag, the nine worn cells, the Pet bar and the card
 *                     (the one Bro tab's Info or Skills; under `?onebro=0`
 *                     the bro, his name and the three bars);
 *   the frame look    (`?ui2=1`) the header's Menu mark and People dot, and
 *                     Gear's two panels: the coins, the bag, the worn cells;
 *   folded            the row (or the header) alone;
 *   the side column   (`?oneband=0`, sideways) at rest only its OPEN chip:
 *                     nothing from the game's state.
 * An open page, an open window that works through the bag (the shop, a
 * trade, an item's card), a pick, a lit badge or another player's panels are
 * not at rest: every look draws, as before v2.3.7182.
 */

/* the bag's five lists of spare pieces, and the kind the bag's model names
   each by (ui/mobile/dash/bagModel.js getBagEntries) */
const STASHES = Object.freeze([
  Object.freeze(['weaponStash', 'stashWeapon']),
  Object.freeze(['shieldStash', 'stashShield']),
  Object.freeze(['armorStash', 'stashArmor']),
  Object.freeze(['legsStash', 'stashLegs']),
  Object.freeze(['gearStash', 'stashGear']),
]);
/* the worn pieces the nine cells and the figure read (dash/gearCells.js
   cellContent; the gem's cell is the hand weapon's own fields) */
const WORN = Object.freeze(['weapon', 'rangedWeapon', 'staffWeapon', 'shield', 'armor', 'legsArmor', 'amulet']);

/** One piece of gear as text: every field it holds (a field that is itself a
 *  table, one level down).  All of them, not a list of the drawn ones: the
 *  bag stacks spare armour by every field a piece has (dash/gearBag.js
 *  groupSpare), so any of them can change a square's count. */
export function pieceMark(o) {
  if (o == null) return '-';
  if (typeof o !== 'object') return String(o);
  let s = '';
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'function') continue;
    if (v !== null && typeof v === 'object') {
      s += k + '={';
      for (const j in v) s += j + '=' + v[j] + ',';
      s += '},';
    } else s += k + '=' + v + ',';
  }
  return s;
}

/** The bag as text: every stack's count, and every spare piece in its place
 *  (an empty place too: a square is named by its place).  `opts.hidden(kind,
 *  place, piece)` true while the piece is drawn as a "?" (revealBag.js
 *  shownUnrevealed: not yet revealed, or its reveal still playing);
 *  `opts.ident(piece)` a number that is the same for the same object and new
 *  for a new one (the bag orders its squares by when it first saw each
 *  object, so a list the worker sends again is a new order).  Neither given:
 *  the stacks and the pieces alone, which is what the pickup watcher wants
 *  (BottomDashboard.jsx: a new square, a stack that grew). */
export function bagMark(R, opts) {
  if (!R) return '';
  const o = opts || {};
  const hidden = typeof o.hidden === 'function' ? o.hidden : null;
  const ident = typeof o.ident === 'function' ? o.ident : null;
  let s = '';
  const inv = R.inventory;
  if (inv) { for (const k in inv) { if (inv[k] > 0) s += k + ':' + inv[k] + ';'; } }
  for (let i = 0; i < STASHES.length; i++) {
    const list = R[STASHES[i][0]];
    s += '|';
    if (!list || !list.length) continue;
    const kind = STASHES[i][1];
    for (let j = 0; j < list.length; j++) {
      const p = list[j];
      if (!p) { s += '-;'; continue; }
      s += (ident ? '#' + ident(p) + ' ' : '') + (hidden && hidden(kind, j, p) ? '?' : '') + pieceMark(p) + ';';
    }
  }
  return s;
}

/* a row button's mark as NavRail draws it: nothing, an empty dot (true), a
   number ("9+" past nine), or a word */
function railMark(v) {
  if (!v) return '-';
  if (v === true) return 'T';
  if (typeof v === 'number') return v > 9 ? '9+' : String(v);
  return String(v);
}

/* a thin XP bar's width as its components write it (OneBroCard.jsx Thin and
   the skill tiles): one decimal of a percent */
function bar(frac) {
  return (Math.max(0, Math.min(1, frac)) * 100).toFixed(1);
}

/* one of the old card's three bars (`?onebro=0`), as GearTab and VitalBar
   draw it: the two whole numbers, and the fill's width */
function vital(cur, max) {
  return Math.ceil(cur) + '/' + Math.ceil(max) + '@' + Math.max(0, Math.min(100, (cur / (max || 1)) * 100));
}

/** The resting band's look.  `f`:
 *    S        the game's state (its `rpg` the character); none: every look draws
 *    open     a page is open (dashboardPanelBus: not 'bar')
 *    busy     a window works through the bag, something is picked, a menu of
 *             the Gear tab is open, a badge is lit, another player is shown
 *    stale    the worker's caps are not the ones the band last drew with
 *    land     the old side column (sideways under `?oneband=0`)
 *    folded   the band is folded to its row
 *    frame    the new frame (`?ui2=1`): `menu` its Menu mark ({ count, glow,
 *             dot }, dashDests.js frameMarks) and `people` its People dot;
 *             else `rail`, the row's buttons' marks in the row's order
 *    hidden, ident   as bagMark's
 *    locks    the pinned squares' keys in their order (inventoryLocks.js)
 *    cape     the worn cape's id (its trophy leaves the bag while worn)
 *    equip    the worn cosmetic layers' ids (chest, shirt, legs)
 *  and, for the former look's card:
 *    level    the character's level as the card says it (gearStats.js charLevel)
 *    oneBro   the one Bro tab (false: `?onebro=0`, the bro and his three bars;
 *             then `hp`, the HP's display scale, gameSystems.js toDisplayHp)
 *    tab      the one tab's leaf: 'info' or 'skills'
 *    skillsNew   a skill's new level not yet looked at (the Skills leaf's dot)
 *    chips    Info: the three weapon chips, each [level, points, bar 0..1] or null
 *    tiles    Skills: the ten tiles, each { level, frac }
 *    pet      the pet out with you (petBook.js activePet), or none
 *  Answers `{ key, moving }` for drawNow. */
export function bandLook(f) {
  const o = f || {};
  const S = o.S || null;
  if (!S || o.open || o.busy || o.stale) return { key: '', moving: true };
  if (o.land) return { key: 'L', moving: false };
  let key = (o.frame ? 'F' : 'O') + (o.folded ? 'f' : '-') + '|';
  if (o.frame) {
    const m = o.menu || {};
    key += (m.count || 0) + (m.glow ? 'g' : '-') + (m.dot ? 'd' : '-') + (o.people ? 'p' : '-');
  } else {
    const rail = o.rail || [];
    for (let i = 0; i < rail.length; i++) key += (i ? ',' : '') + railMark(rail[i]);
  }
  if (o.folded) return { key, moving: false };
  const R = S.rpg || null;
  if (!R) return { key: key + '|0', moving: false };

  /* the coins, the hand, the bag's squares in their order, the nine worn cells */
  key += '|' + (Number(R.coins) || 0) + '|' + (R.activeSlot || '') + '|' + (o.cape || '') + '|' + (o.equip || '') + '|' + (o.locks || '');
  for (let i = 0; i < WORN.length; i++) key += '|' + pieceMark(R[WORN[i]]);
  key += '|' + bagMark(R, o);
  if (o.frame) return { key, moving: false };

  /* the card, and the Pet bar under the nine */
  key += '|' + (S.myName || '') + '|' + (o.level || 0);
  if (!o.oneBro) {
    const hp = typeof o.hp === 'function' ? o.hp : Number;
    return {
      key: key + '|' + vital(hp(R.hp || 0), hp(R.maxHp || 100)) + '|' + vital(R.mana || 0, R.maxMana || 100)
        + '|' + vital(R.stamina || 0, R.maxStamina || 100),
      moving: false,
    };
  }
  const skills = o.tab === 'skills';
  key += '|' + (skills ? 'S' : 'I' + (o.skillsNew ? '*' : '-'));
  if (skills) {
    const tiles = o.tiles || [];
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i] || {};
      key += ',' + (t.level == null ? '-' : t.level) + ':' + bar(t.frac == null ? 1 : t.frac);
    }
  } else {
    const chips = o.chips || [];
    for (let i = 0; i < chips.length; i++) {
      const c = chips[i];
      key += ',' + (c ? c[0] + ':' + c[1] + ':' + bar(c[2]) : '-');
    }
  }
  const pet = o.pet || null;
  key += '|' + (pet ? (pet.id || '') + ':' + (pet.name || '') + ':' + (pet.kind || '') + ':' + (pet.stage || '') : '-');
  return { key, moving: false };
}
