import React from 'react';
import './broInventory.css';
import { COL, getState, qualityInk, QUALITY_LABEL, QUALITY_COLOR } from './common.js';
import { getBagEntries } from './bagModel.js';
import { BagTile, GEAR_SEL_RING, GEAR_SEL_BLUE, GEAR_SEL_TINT } from './InventoryPanel.jsx';
import { GEAR_FILTERS, GEAR_CELLS, gearCell } from './itemCategory.js';
import { gearTabBus } from './gearTabBus.js';
import { groupSpare } from './gearBag.js';   /* v2.3.6688: shared with the two panels (card UI2-gear PR 2) */
import { GearFilterMenu } from './GearFilterMenu.jsx';   /* v2.3.6688: likewise */
import { cellContent, HAND_FIELD } from './gearCells.js';   /* v2.3.6687: the nine cells' reader, shared with the one item page (card UI2-gear) */
import { ui2FrameOn } from '../ui2Frame.js';
import { GearPanels } from './GearPanels.jsx';   /* v2.3.6688: the two panels, under the frame (card UI2-gear PR 2) */
import { itemActionList, runItemAction, entryTarget } from './itemActions.js';
import { resolveItemCard } from './ItemDetailPopup.jsx';
import { itemDetailBus } from './itemDetailBus.js';
import { weaponSlotFor } from './equipActions.js';
import { weaponRows, shieldRows, armourRows, gainRows, charLevel } from './gearStats.js';
import { getEquippedSlots, weaponDisplayName, GHOST_SRC } from '../sheet/equipModel.js';
import { CharacterView } from '../sheet/CharacterView.jsx';   /* v2.3.4191: the overview's full-body bro */
import { HERO_PILL_ICON } from '../sheet/heroStatPills.js';   /* v2.3.4191: the item card's stat pictures, the Points window's own */
import { VitalBar, VITAL_ICONS, VITAL_LABEL } from '../sheet/VitalBar.jsx';   /* v2.3.4151: the overview's bars, the Character page's own */
import { shopBus } from '../shopBus.js';
import { toDisplayHp } from '../../../data/gameSystems.js';
import { gemCutKey, gemIcon } from '@/data/gems.js';
import { coinArtFor } from '@/game/coinArt.js';   /* v2.3.4151: the coins beside the filter */
import { barNumber } from '@/game/barNumbers.js';   /* v2.3.4151: the coins' badge says a big purse short, as the top bar does */
import { UnrevealedMark } from '@/ui/reveal/UnrevealedMark.jsx';   /* v2.3.4151: a "?" piece's mark, as on its card */
import { beforeDraw } from '@/game/framePacer.js';   /* v2.3.6289: the bag's edges read at the top of the frame (card HB2 PR 10) */
import { AFTER_PAINT } from '@/ui/afterPaint.js';   /* v2.3.6281: the first measure off the commit (card HB2 PR 2); v2.3.6283: the tab's redraw beside the game's (PR 4) */
import { assetUrl } from '../../../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */
import { OneBroCard, PetBar } from './OneBroCard.jsx';   /* v2.3.6924: the one Bro tab's middle card and Pet bar (card OG part 3) */
import { oneBroLive } from '@/game/oneBro.js';
import { DashInspectPanel as DashInspect } from '../../lazyPanels.js';   /* v2.3.6926 / v2.3.7192: another player's panels, lazy-loaded when inspecting */
import { dashInspectBus } from '@/game/dashInspect.js';
import { wornMarks } from '@/game/wornLook.js';   /* v2.3.6929: green for worn (card OG part 8); v2.3.6935: the green ground only (card OG part 15) */
import { statTapBus, statFeeds, cellLight } from '@/game/statTap.js';   /* v2.3.6935: a tap on ATK or DEF lights what feeds it (card OG part 15) */
import { createPortal } from 'react-dom';
import { SidePanels } from './SidePanels.jsx';   /* v2.3.7117: a phone on its side, the band open: two side panels (card OG part 43) */
import { useSidePanels } from '../useSidePanels.js';
import { sidePanelsBus, SIDE_PANELS } from '@/game/sidePanels.js';
import { SAY as SIDE_SAY } from '@/data/say/sidePanels.js';
import { SAY as ITEM_SAY } from '@/data/say/itemDetail.js';
import { say } from '@/game/say.js';
/* v2.3.6924: under the former look (this tab draws only there) Gear and Bro are one tab, unless `?onebro=0` */
const ONE_BRO = (() => { try { return oneBroLive(false); } catch (e) { return false; } })();

/* ═══ v2.3.4151: THE GEAR TAB -- YOUR BAG, ONE CARD, YOUR GEAR ═══
 *
 * The owner's design (2026-11-02): three panels, "inventory on left with
 * filter on top ... the furthest right tab has all the equipped items
 * (tapping on an item highlights it in blue to show active press but
 * highlighted yellow shows what's 'on')".  It is the resting dashboard -- what
 * the bag button opens -- in all three of its homes: the upright phone's
 * band, the sideways phone's column, the computer's column.
 *
 * AS THE OWNER'S SECOND MOCKUP DRAWS IT (2026-11-03: "Inventory slots too
 * cramped. Changed to 9 visible slots"; "The middle panel should function as
 * one contextual information card, without tabs or a character portrait"),
 * with the owner's notes on it the same day:
 *   LEFT    "All Items" (a funnel, the words, a chevron) and the coins (the
 *           coin picture, the amount a count badge as on a bag slot), over a
 *           bag of THREE square slots a row, three rows in view, the rest by
 *           scrolling;
 *   MIDDLE  ONE card.  v2.3.4191 (A4): nothing picked, the full-body bro
 *           wearing what is equipped (CharacterView), "<name> Lv N" above
 *           him and the HP, MP and EN bars below (the owner's arrangement 1;
 *           the three skill tiles moved to the Bro page).  Something picked:
 *           its framed picture, its name in its grade's colour, the grade's
 *           STARS under it (no "Copper · Greatsword" subtitle), "Hardness
 *           N/5" for a weapon, "Qty N" for a stack; then up to four large stat
 *           pills (each its picture, its word, its number and the change
 *           against what you wear) or two lines of what it is for; ONE gold
 *           button at the foot (Equip / Unequip / Use / Reveal...), and the
 *           rest (Drop, Pin, Inspect) behind a "⋯" top-right.  No Sell here
 *           (the item window keeps its own);
 *   RIGHT   "Equipped" over Sword Bow Staff / Chest Legs Cape / Shield Amulet
 *           Gem.
 * v2.3.4151, the owner: "Make equipped slots as big as the slots you're using
 * for inventory" -- one size `t` for both grids; "connect the middle panel
 * ... to whatever the active attention item is (blue outline)" -- the card
 * wears the pick's blue (GEAR_SEL_BLUE, the ring's own colour) while
 * something is picked; "fit data in middle panel compact ... without needing
 * to do any scrolling" -- every state of the card fits its box (nothing in it
 * under 11 px), so it never scrolls (mp-geartab measures it).
 *
 * LAID OUT FROM ITS OWN BOX, NOT THE DEVICE.  The root measures itself
 * (ResizeObserver).  Wide enough (WIDE_AT): the bag | the card | the gear,
 * the two grids' squares one size `t` (as big as the card's MID_MIN allows,
 * never under 34 px), the card the rest.  Narrower (the sideways ~238 px
 * column): the bag and the gear side by side on top, the card the full width
 * under them.  A taller or wider band (Lane B's ?oneband=1) makes `t` bigger.
 *
 * WHAT A TAP DOES (gearTabBus.js holds the state and the rules):
 *   a cell    blue ring; the bag filters to its kind ("Swords" and its ×);
 *             the card shows that item with ONE gold button, Unequip -- tapped
 *             again, both go;
 *   a bag piece  blue ring; the card shows it, its numbers against what is
 *             in its slot, its main action from the one action list
 *             (itemActions.js) gold at the foot, the others behind "⋯";
 *   the bag's empty space, or the picked piece again: back to the overview;
 *   Equip / Unequip  the automatic filter goes back to "All Items".
 * The weapon in your hand wears GOLD (its edge and a glow); the cell you
 * tapped the BLUE ring outside it; both can show.  v2.3.4151: the weapon
 * cells are plain (their level and XP: the Bro page's skill tiles, v2.3.4191).
 * Across a wide band it fills the band's centred assembly (840 px, PR #1424).
 *
 * This retires, for the bag, the notes "a Bag button", "Worn gear back on the
 * band" and "an item card that pushes the character or vitals around"
 * (docs/UI-DESIGN-NOTES.md, "The Gear tab").
 */

const PAD = 3;      /* the panels' own padding (both grids' panels: one size) */
const GAP = 3;      /* between the panels */
const G = 3;        /* between the squares, in both grids */
const SQ_MIN = 34;  /* the floor for a square, bag or gear */
const BAG_COLS = 3;    /* the owner's "9 visible slots": three by three */
const BAG_ROWS = 3;
const MID_MIN = 130;   /* the card wants this much before the squares grow */
const MID_HARD = 110;  /* ...and below this it goes under them (stacked) */
const WIDE_AT = 2 * (3 * SQ_MIN + 2 * G + 2 * PAD + 2) + MID_HARD + 2 * PAD + 2 * GAP;   /* two grid panels (their 1 px borders), the card, the gaps */
const HDR_H = 34;      /* the bag's filter-and-coins row (its controls 32 px: the UI review's floor for a finger) */
const EQ_HEAD = 18;    /* "Equipped" */
const FONT_MIN = 11;   /* the owner's floor for anything in the card */
/* v2.3.4151 capped the tab at 560 px across a wide band (the owner: "The
   stretched middle panel looks silly on computer").  v2.3.4191: Lane B's one
   centred dashboard assembly (PR #1424: sheetGeometry BAND_ASSEMBLY_MAX_W,
   840 px on a computer or a tablet, the button row spanning it) holds every
   tab now, so the Gear tab fills that block as the Bro tab does and has no
   cap of its own.  (Against #1386's 1056 px box the card had stretched to
   ~740 px: the 840 px block is what makes dropping the cap right.) */

/* v2.3.4233's groupSpare (identical spare armour as ONE cell with its count): v2.3.6688, in gearBag.js, shared with the two panels */

/* v2.3.4273: the card's ✕ button, its side, and the card width under which the head's picture steps aside for it */
const CARD_X_WIDE_AT = 150;   /* a card this wide (a computer, a tablet) has the room for the full 36 px button and its head room */


/* what each slot is, in one plain sentence */
const SLOT_SENTENCE = {
  sword: 'A melee weapon: swing it up close.',
  bow: 'Shoots arrows from a distance.',
  staff: 'Casts magic orbs that fly at your target.',
  shield: 'Raise it to block a hit.',
  chest: 'Cuts the damage of every hit you take.',
  legs: 'Cuts the damage of every hit you take.',
  cape: 'A contest prize, worn on your back.',
  amulet: 'Adds its gem’s power to your fighting.',
};

const rarityEdge = (q) => (q === 'rare' ? { c: '#5B99DE', w: 2, cls: 'ls-slot--rare' }
  : q === 'elite' ? { c: '#E8893A', w: 2, cls: 'ls-slot--legendary' }
  : q === 'godly' ? { c: 'transparent', w: 2, cls: 'ls-slot--godly' }
  : { c: 'rgba(139, 150, 149, 0.55)', w: 1, cls: '' });

function useMeasure() {
  const ref = React.useRef(null);
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => {
      const r = el.getBoundingClientRect();
      const w = Math.round(r.width), h = Math.round(r.height);
      setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
    };
    /* v2.3.6281 (card HB2 PR 2; `?afterpaint`): the first read from the observer (told on observe, after the
       browser's own layout), not here in the commit of the band that put the tab in, where it laid the whole page
       out (`read2 > getBoundingClientRect`, 59.2 ms on budget-android at `windows`): the tab is laid out for its
       box a frame later.  `?afterpaint=0`, or no ResizeObserver: read here too, as before. */
    if (!AFTER_PAINT || typeof ResizeObserver === 'undefined') read();
    let ro = null;
    try { ro = new ResizeObserver(read); ro.observe(el); } catch (e) { /* an old browser: the first read stands */ read(); }
    return () => { try { ro && ro.disconnect(); } catch (e) { /* gone */ } };
  }, []);
  return [ref, box];
}

/* The equipped piece in a cell, as { item, icon, quality, name, target, rows }.
   `target` is what the cell's Unequip acts on (null: no button). */
const actBtn = (tone, off) => ({
  width: '100%', minHeight: 32, padding: '4px 4px', boxSizing: 'border-box',
  fontSize: 12, fontWeight: 800, fontFamily: 'inherit', borderRadius: 8, cursor: off ? 'default' : 'pointer',
  border: `1px solid ${tone === 'primary' ? COL.accent : tone === 'danger' ? '#C7655F' : COL.borderStrong}`,
  background: tone === 'primary' ? COL.accentFill : tone === 'danger' ? 'rgba(124,52,49,.55)' : COL.raised,
  color: tone === 'danger' ? '#FFF1EE' : COL.text, opacity: off ? 0.45 : 1,
  touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
});

/* v2.3.4151: the mockup's small pictures, drawn inline (no new picture files:
   the memory law) -- the filter's funnel and its chevron */
const Funnel = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
    <path d="M2 2.5h12l-4.6 5.6v4.6l-2.8 1.3V8.1z" fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);
const Chevron = ({ size, color, up }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', display: 'block', transform: up ? 'rotate(180deg)' : undefined }}>
    <path d="M3 6l5 5 5-5" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ═══ v2.3.4191: THE ITEM CARD'S PILLS, STARS AND HARDNESS ═══
 * The owner (2026-11-03): "I want the item selection menu to look more like
 * this (larger pills) ... Remove the 'greatsword common' type subtitles ...
 * a simple star system in the place of the item subtitles (one star - white
 * for common), (two star, blue for rare, etc) ... a basic number line
 * hardness 0/5 ... each large cell 'damage' 'DPS' was accompanied by icons.
 * There should already be icons made for all of these stats."
 *   PILLS  a stat a pill, two to a row: its picture (the Points window's and
 *          the hero sheet's own files, HERO_PILL_ICON), its word, its number,
 *          and -- when it would replace something you wear -- the change in
 *          the pill: a green ▲ +N, a red ▼ -N, or "--" for the same;
 *   STARS  the game's own grades (common.js QUALITY_COLOR / QUALITY_LABEL,
 *          server QUALITY_GRADES): normal 1 white, rare 2 blue, elite 3
 *          orange (the game's elite colour), godly 4 in the godly gold --
 *          the name already wears the same colour;
 *   HARDNESS  a weapon's hardness, 0 to 5 (gameSystems weaponEffBase; the
 *          worker's hardening.js ladder), as "Hardness N/5". */
const PILL_ICON = {
  Damage: '/icons/ui/stat/dmg.png?v=2.3.2642', DPS: HERO_PILL_ICON.dps, Speed: HERO_PILL_ICON.aspd, Range: HERO_PILL_ICON.range,
  Block: HERO_PILL_ICON.def, Stamina: HERO_PILL_ICON.stam, Defence: HERO_PILL_ICON.def, 'Damage cut': HERO_PILL_ICON.armor,
};
const PILL_WORD = { Damage: 'DAMAGE', DPS: 'DPS', Speed: 'SPEED', Range: 'RANGE', Block: 'BLOCK', Stamina: 'ENERGY', Defence: 'DEFENCE', 'Damage cut': 'ARMOR' };   /* v2.3.4191: the owner, of 'CUT': "ARMOR" (42% = you take 42% less damage) */
/* a narrow pill (the 390 phone's ~58 px): three letters, the picture beside them says the rest */
const PILL_SHORT = { Damage: 'DMG', DPS: 'DPS', Speed: 'SPD', Range: 'RNG', Block: 'BLK', Stamina: 'EN', Defence: 'DEF', 'Damage cut': 'ARMOR' };
/* v2.3.7117: the item bar's words, as the owner's mockup spells them ("Defense 9 → 12") */
const BAR_WORD = { Damage: 'Damage', DPS: 'DPS', Speed: 'Speed', Range: 'Range', Block: 'Block', Stamina: 'Energy', Defence: 'Defense', 'Damage cut': 'Armor' };
const STAR_COUNT = { normal: 1, rare: 2, elite: 3, godly: 4 };
const GEAR_MORE_ONLY = { drop: 1, lock: 1, inspect: 1 };   /* never the gold button: always behind "⋯" */
const HARDNESS_MAX = 5;   /* weapon.hardness is an int 0-5 (hardening.js) */
const Stars = ({ q }) => {
  const g = STAR_COUNT[q] ? q : 'normal';
  const c = QUALITY_COLOR[g] || COL.text;
  return (
    <span data-gear-stars={STAR_COUNT[g]} data-grade={g} title={QUALITY_LABEL[g] || 'Normal'} aria-label={(QUALITY_LABEL[g] || 'Normal') + ', ' + STAR_COUNT[g] + ' star' + (STAR_COUNT[g] > 1 ? 's' : '')}
      style={{ flex: 'none', fontSize: 12, lineHeight: 1, letterSpacing: 1, color: c, whiteSpace: 'nowrap' }}>{'★'.repeat(STAR_COUNT[g])}</span>
  );
};
/* the stat pills: `rows` gearStats rows ({k, v}) or compareRows ({k, now,
   diff, tone, old}); `cmp` true when the change is shown (a bag piece:
   against what you wear, a missing stat or an empty slot as 0, v2.3.4191);
   `w` the card's inner width, for the words */
const StatPills = ({ rows, cmp, w, line, bar, phone }) => {
  const pw = Math.floor(((w || 120) - 4) / 2);
  const words = pw >= 78 ? PILL_WORD : PILL_SHORT;
  /* v2.3.7117 (card OG part 43, the owner's sideways mockup: "Defense 9 → 12" in green): the item bar's form, up
     to three in a row, each its picture, its word, and against what you wear "worn → this" in the change's colour
     (green up, red down); the piece's own number alone where nothing is worn to compare */
  if (bar) {
    return (
      <div data-gear-grid="" data-gear-bar-pills="" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, overflow: 'hidden' }}>
        {rows.slice(0, 3).map((r) => {
          const up = cmp && r.tone > 0, down = cmp && r.tone < 0;
          const was = cmp && r.old != null && r.old !== '—' ? r.old : null;
          const tone = up ? '#7FD69B' : down ? '#E8817A' : COL.text;
          return (
            <span key={r.k} {...(cmp ? { 'data-gear-cmp': r.k, 'data-tone': r.tone } : { 'data-gear-stat': r.key || r.k })}
              title={was != null ? `${r.k}: ${was} → ${r.now}` : r.k}
              style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
              {PILL_ICON[r.k] && <img src={PILL_ICON[r.k]} alt="" draggable={false} style={{ width: 14, height: 14, objectFit: 'contain', flex: 'none', pointerEvents: 'none' }} />}
              <span style={{ fontSize: 12, fontWeight: 800, color: COL.text2 }}>{BAR_WORD[r.k] || r.k}</span>
              {was != null && was !== r.now ? (
                <span style={{ fontSize: 13, fontWeight: 900 }}>
                  <span style={{ color: COL.text }}>{was}</span>
                  <span style={{ color: tone }}>{' → ' + (r.now != null ? r.now : r.v)}</span>
                </span>
              ) : (
                <span style={{ fontSize: 13, fontWeight: 900, color: COL.text }}>{r.now != null ? r.now : r.v}</span>
              )}
            </span>
          );
        })}
      </div>
    );
  }
  if (line) {
    /* the short band: the first three on one line, "WORD value change" */
    return (
      <div data-gear-grid="" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', columnGap: 4 }}>
        {rows.slice(0, 3).map((r) => (
          <div key={r.k} {...(cmp ? { 'data-gear-cmp': r.k, 'data-tone': r.tone } : { 'data-gear-stat': r.key || r.k })}
            style={{ minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 3, overflow: 'hidden', whiteSpace: 'nowrap' }}>
            <span style={{ fontSize: FONT_MIN, fontWeight: 800, color: COL.muted }}>{PILL_SHORT[r.k] || r.k}</span>
            <span style={{ fontSize: 12, fontWeight: 800, color: COL.text, fontVariantNumeric: 'tabular-nums' }}>{r.now != null ? r.now : r.v}</span>
          </div>
        ))}
      </div>
    );
  }
  // Trade the inner padding for text on small screens. If the comparison
  // needs a second line in both rows, keep the action and title fixed.
  const snug = phone && (w < 116 || (cmp && rows.some(r => r.tone)));
  const list = phone && w < 104 && rows.length > 2;
  const layout = list ? { gridTemplateColumns: '1fr', gap: 1 } : { gridTemplateColumns: '1fr 1fr', gap: snug ? 1 : 3 };
  return (
    <div data-gear-grid="" style={{ display: 'grid', ...layout,
      ...(snug ? { gridAutoRows: 'max-content', overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y' } : null) }}>
      {rows.slice(0, 4).map((r, i, all) => {
        const up = cmp && r.tone > 0, down = cmp && r.tone < 0;
        /* v2.3.4191, the owner: no "--" -- equal, or nothing to compare, shows nothing under the value */
        const change = !cmp ? null : r.old == null || r.old === '—' ? null : (r.diff === '=' || !r.diff) ? null : (up ? '▲ ' : down ? '▼ ' : '') + r.diff;
        return (
          <div key={r.k} {...(cmp ? { 'data-gear-cmp': r.k, 'data-tone': r.tone } : { 'data-gear-stat': r.key || r.k })}
            title={cmp && r.old != null ? `${r.k}: ${r.old} → ${r.now}` : r.k}
            style={{
              /* v2.3.4191: a lone pill (armour's one ARMOR) spans the row, so its word is whole */
              ...(all.length === 1 ? { gridColumn: '1 / -1' } : null),
              minWidth: 0, boxSizing: 'border-box', padding: snug ? '0 2px' : '1px 5px', borderRadius: snug ? 4 : 8,
              background: COL.wellSoft, border: snug ? 'none' : `1px solid ${COL.border}`,
              display: 'flex', flexDirection: 'column', gap: 0, lineHeight: snug ? 1 : 1.1, overflow: 'hidden',
              ...(list ? { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', padding: 0 } : null),
            }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
              {!list && PILL_ICON[r.k] && <img src={PILL_ICON[r.k]} alt="" draggable={false} style={{ width: 12, height: 12, objectFit: 'contain', flex: 'none', pointerEvents: 'none' }} />}
              <span style={{ fontSize: FONT_MIN, fontWeight: 800, color: COL.muted, letterSpacing: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{words[r.k] || r.k}</span>
            </span>
            {/* v2.3.4191: the number and its change side by side where they
                fit, the change under the number where they do not -- never
                "2.. ▲ +27" (a gain beside a number cut it short) */}
            <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 3, rowGap: 0, minWidth: 0, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
              <span data-gear-val="" style={{ flex: 'none', maxWidth: '100%', fontSize: list ? 12 : 13, fontWeight: 800, color: COL.text, overflow: 'hidden' }}>{r.now != null ? r.now : r.v}</span>
              {change && (
                <span data-gear-diff={up ? 'up' : down ? 'down' : 'same'} style={{ flex: 'none', fontSize: FONT_MIN, fontWeight: 800, lineHeight: 1, color: up ? COL.xp : down ? COL.danger : COL.muted }}>{list ? r.diff : change}</span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
};

/* v2.3.4191: THE NAME IS NEVER CUT.  The owner dropped the type subtitle
   because "the type of sword is already in the name", so a name cut to
   "Copper Grea..." loses the type.  It takes the head row's whole width (the
   "⋯" moved to the foot, beside the gold button) and two lines (one in the
   short band); a name that still needs more is set smaller, half a px at a
   time, down to NAME_FLOOR (10 px -- the name alone; everything else keeps
   the 11 px floor), before anything is clipped.  Words never break inside
   (the longest in the game: "Worldbreaker Greatsword", "Black Steel
   Greaves"; mp-geartab sets those on a real card and reads them whole). */
const NAME_FLOOR = 10;
const NAME_LH = 1.12;
/* v2.3.4293, the owner: "item descriptions need wrapped text. It gets cut off in
   middle panel on phones": a description shows in FULL -- it wraps to as many
   lines as it needs; if that overflows the card's room its font steps down
   (12.5 px to the 11 px floor); only past that does the description block ALONE
   scroll (the card never does).  The block takes the room the head and pills
   leave (flex), so it is what gives. */
const INFO_FS = 12.5;
/* ═══ v2.3.6289: A FIT WHEN ITS WORDS OR ITS BOX CHANGE, NOT AT EVERY DRAW (card HB2 PR 10; `?afterpaint`) ═══
   FitInfo and FitName below fitted their words in a layout effect with no list, so at EVERY draw of the gear tab
   (every change to the character: card HB2 PR 4's `ui:GearTab`) each wrote a font size and read the box back, step
   by step, in React's commit: the page laid out once a step.  The fit depends only on the words and the box: under
   `?afterpaint` it runs when the words change (the effect's list) and when the box changes size (a ResizeObserver
   on the element: a turn, the band's height, the card's room; the observer's read is told after the browser's own
   layout).  The same fit, by the same steps.  `?afterpaint=0`: at every draw, as before. */
function useFitWhenNeeded(ref, fit, deps) {
  const fitRef = React.useRef(fit);
  fitRef.current = fit;   /* the latest fit (its state), for the observer */
  React.useLayoutEffect(() => { fitRef.current(); }, AFTER_PAINT ? deps : undefined);
  React.useEffect(() => {
    const el = ref.current;
    if (!AFTER_PAINT || !el || typeof ResizeObserver === 'undefined') return undefined;
    let seen = false;   /* the first notice is the size the layout effect just fitted for */
    const ro = new ResizeObserver(() => { if (seen) fitRef.current(); seen = true; });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
}
const FitInfo = ({ txt, color }) => {
  const ref = React.useRef(null);
  useFitWhenNeeded(ref, () => {   /* v2.3.6289: when the words or the box change (above) */
    const el = ref.current;
    if (!el) return;
    let f = INFO_FS;
    for (; f >= FONT_MIN; f -= 0.5) {
      el.style.fontSize = f + 'px';
      if (el.scrollHeight <= el.clientHeight + 1) break;
    }
    if (f < FONT_MIN) el.style.fontSize = FONT_MIN + 'px';
  }, [txt]);
  return (
    <div ref={ref} data-gear-info="" style={{
      flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', touchAction: 'pan-y', overscrollBehavior: 'contain',
      fontSize: INFO_FS, color: color || COL.text2, lineHeight: 1.3, overflowWrap: 'break-word',
    }}>{txt}</div>
  );
};

const FitName = ({ name, quality, size, lines }) => {
  const ref = React.useRef(null);
  const [fit, setFit] = React.useState({ fs: size, clamp: false });
  useFitWhenNeeded(ref, () => {   /* v2.3.6289: when the name or the box changes (above) */
    const el = ref.current;
    if (!el) return;
    /* measured as a plain block (a line clamp reports its own heights) */
    const prev = el.style.cssText;
    el.style.display = 'block'; el.style.webkitLineClamp = 'unset'; el.style.maxHeight = 'none';
    let f = size, ok = false;
    for (; f >= NAME_FLOOR; f -= 0.5) {
      el.style.fontSize = f + 'px';
      /* its lines by its own height (offsetHeight: a glyph's overhang does
         not count), its widest word by scrollWidth */
      if (el.offsetHeight - 2 <= lines * f * NAME_LH + 1 && el.scrollWidth <= el.clientWidth + 0.5) { ok = true; break; }
    }
    if (!ok) f = NAME_FLOOR;
    el.style.cssText = prev;
    if (f !== fit.fs || !ok !== fit.clamp) setFit({ fs: f, clamp: !ok });
  }, [name, size, lines]);
  /* a plain block that fits (1 px above and below: the bold face's
     overhang inside its box, so nothing is clipped); only past the floor
     (nothing in the game's data today) the line clamp's ellipsis */
  return (
    <div ref={ref} data-gear-name={name} data-fs={fit.fs} data-clamped={fit.clamp ? '1' : undefined} style={{
      fontSize: fit.fs, fontWeight: 800, lineHeight: NAME_LH, padding: '1px 0', color: COL.text, ...(qualityInk(quality) || null), overflowWrap: 'normal', wordBreak: 'normal',
      ...(fit.clamp ? { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical' } : { display: 'block' }), overflow: 'hidden',
    }}>{name}</div>
  );
};

/* ═══ v2.3.5047: ONE EQUIPMENT CELL, ITS OWN COMPONENT ═══
   held-budget.mjs `ui:*`: one component of the band drawn in one piece.
   React lets a frame in between components, never inside one, and the
   band's beat is drawn as a transition (docs/specs/held-sweep.md fix 6).
   The nine equipment cells were built by a function inside GearTab
   (`cellEl`), so all nine, with each cell's own work (cellContent: the
   weapon's rows, the amulet's stat card from getEquipContribs), were part of
   GearTab's one piece: the held sweep's `ui:GearTab` holds name `cellEl` and
   `cellContent > getEquipContribs` in them.  As a component each cell is a
   piece of its own.  The cell is drawn exactly as before (the same body; its
   key moved to the element that names it). */
/* v2.3.6935 (card OG part 15): the lit look -- a gold ring and glow outside the slot, its share a small tag along
   the slot's foot; the store read by each cell (nine listeners; a change, never a clock) */
const STAT_LIT_RING = '0 0 0 2px #FFD66B, 0 0 10px 2px rgba(255, 214, 107, 0.8)';
const STAT_SHARE_TAG = {
  position: 'absolute', left: '50%', bottom: -2, transform: 'translateX(-50%)', zIndex: 1, padding: '0 3px', borderRadius: 5,
  background: 'rgba(12, 16, 20, 0.88)', border: '1px solid #FFD66B', color: '#FFE7A3', fontSize: FONT_MIN, fontWeight: 900,
  lineHeight: '12px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
};
function useStatTap() {
  const [st, setSt] = React.useState(statTapBus.state);
  React.useEffect(() => statTapBus.subscribe(setSt), []);
  return st;
}
const EQ_TILE = ['sword', 'bow', 'staff', 'chest', 'legs', 'cape', 'shield', 'amulet', 'gem'];
const GearCellView = ({ c, R, slots, selCell, hand, t }) => {
  const ct = cellContent(R, c.id, slots);
  const filled = !!ct.item;
  const blue = selCell === c.id;
  const gold = !!(c.active && c.active === hand && filled);
  const edge = rarityEdge(ct.quality);
  /* the weapon in hand gold-edged and glowing, as the mockups draw it (a
     ring inside, so a rarity edge and the blue pick ring outside can both
     still show) */
  /* v2.3.6929 (card OG part 8), the owner: "a green border around each equipped item or a green background for
     equipped items ... Probably green outline but I'd need to see both": a slot that holds an item is green
     (src/game/wornLook.js); an empty slot stays plain.  v2.3.6935 (card OG part 15), the owner: "I like green
     background better": the green ground behind the item, the one look; the hand's gold ring and glow and the
     grade's border (the rare blue, the elite orange) as they always were. */
  const tile0 = (!filled || (c.id === 'gem' && !(ct.els && ct.els.length))) && EQ_TILE.includes(c.id);
  const wm = wornMarks({ worn: filled && !tile0 });
  /* v2.3.6935 (card OG part 15), the owner: "Make tapping on ATK and DEF instead highlight the items and points
     contributing to that stat": while a badge on Bro's Info is lit, a piece that feeds it wears a gold ring and
     glow OUTSIDE the slot (apart from the green ground and the hand's inner gold) and its own stat under it (a
     weapon's damage, an armour's cut: the cell's first row); every other slot dims.  src/game/statTap.js says
     which feed which, from the worker's own sheet. */
  const tap = useStatTap();
  const light = tap ? cellLight(tap, statFeeds(R, tap.kind, tap.cat), c.id) : null;
  const share = light === 'lit' && ct.rows && ct.rows[0] ? String(ct.rows[0].v) : '';
  const ring = [gold ? `inset 0 0 0 2px ${COL.focus}` : null, ...wm.insets, gold && !blue && !light ? '0 0 9px rgba(234, 198, 117, 0.55)' : null, blue ? GEAR_SEL_RING : null, light === 'lit' ? STAT_LIT_RING : null].filter(Boolean).join(', ');
  /* v2.3.4151, the owner: "remove the points badges and thin xp lines from
     those" -- a weapon cell is its picture (and the hand's gold) only; the
     level and the XP live on the Bro page's skill tiles (v2.3.4191) */
  const pic = c.id === 'gem'
    ? null
    : (ct.icon || GHOST_SRC[c.id === 'sword' || c.id === 'bow' || c.id === 'staff' ? 'weapon' : c.id]);
  /* v2.3.4199, the owner's placeholder art: an EMPTY cell is its framed
     tile (its own steel-and-gold frame is the cell's border, so no second
     frame); 128 px webps, 256 colours, cut from the owner's sheet, loaded
     as plain <img> like the slot-*.webp ghosts they replace */
  const tile = tile0 ? assetUrl(`/icons/bag/equip-${c.id}.webp`) : null;   /* v2.3.6743: its file's version, not ?v=2.3.4199 */
  return (
    <div data-eqslot={c.id} data-gear-cell={c.id}
      data-gear-sel={blue ? '1' : undefined} data-gear-active={gold ? '1' : undefined}
      data-gear-filled={filled ? '1' : '0'} data-gear-worn={wm.background ? 'fill' : undefined} data-stat-light={light || undefined}
      className={edge.cls || undefined}
      role="button" aria-pressed={blue} aria-label={c.label + (filled ? ': ' + ct.name : ', empty')}
      title={c.label + (filled ? ' — ' + ct.name : '')}
      onPointerUp={(e) => { e.stopPropagation(); gearTabBus.tapCell(c.id); }}
      style={{
        width: t, height: t, boxSizing: 'border-box', position: 'relative', flex: 'none',
        background: tile ? 'transparent' : wm.background || (filled ? COL.slot : COL.wellSoft),
        border: tile ? 'none' : `${filled ? edge.w : 1}px solid ${gold ? COL.accent : filled ? edge.c : COL.border}`, borderRadius: tile ? 0 : 8,
        boxShadow: ring || undefined, opacity: light === 'dim' ? 0.32 : undefined,
        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation',
      }}>
      {share ? <span data-stat-share={c.id} aria-hidden="true" style={STAT_SHARE_TAG}>{share}</span> : null}
      {tile ? (
        <img src={tile} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'fill', pointerEvents: 'none' }} />
      ) : c.id === 'gem' ? (
        ct.els && ct.els.length ? (
          <span style={{ display: 'flex', gap: 1, pointerEvents: 'none' }}>
            {ct.els.map((el, i) => <img key={el + i} src={gemIcon(gemCutKey(el))} alt="" draggable={false} style={{ width: ct.els.length > 1 ? t * 0.42 : t * 0.66, height: ct.els.length > 1 ? t * 0.42 : t * 0.66, objectFit: 'contain' }} />)}
          </span>
        ) : (
          <span aria-hidden="true" style={{ fontSize: t * 0.46, lineHeight: 1, opacity: 0.25, filter: 'grayscale(1)', pointerEvents: 'none' }}>{'💎'}</span>
        )
      ) : (
        <img src={pic} alt="" draggable={false} style={{ width: filled ? 'var(--bro-art, 94%)' : '78%', height: filled ? 'var(--bro-art, 94%)' : '78%', objectFit: 'contain', opacity: filled ? 1 : 0.3, pointerEvents: 'none' }} />
      )}
    </div>
  );
};

/* v2.3.6687's door to the one item page (the picked card's head) left with the middle column: under the frame
   Gear is the two panels, whose summary carries the Details button (v2.3.6688, GearPanels.jsx). */

/* ═══ v2.3.6688: UNDER THE NEW FRAME, GEAR IS TWO PANELS (card UI2-gear PR 2) ═══
   Inventory left, Equipped right in a body's shape, the quick look in the panel opposite the source, no middle
   column: dash/GearPanels.jsx.  `?ui2=0` (the frame's way back) keeps today's three panels below, whole. */
const GearTabChoice = (props) => {
  const frameOn = (() => { try { return ui2FrameOn(); } catch (e) { return false; } })();
  if (frameOn) return <GearPanels R={props.R} />;
  return <GearTab {...props} />;
};
export { GearTabChoice as GearTab };

/* today's Gear: its own name kept (the layout reads' list names its reads by it) */
const GearTab = ({ R: Rin, desk }) => {
  const R = Rin || {};
  const [rootRef, box] = useMeasure();
  const [, tick] = React.useReducer((n) => (n + 1) % 1000000, 0);
  React.useEffect(() => gearTabBus.subscribe(() => tick()), []);
  React.useEffect(() => shopBus.subscribe(() => tick()), []);   /* v2.3.2059: the bag is half the shop */
  React.useEffect(() => itemDetailBus.subscribe(() => tick()), []);
  React.useEffect(() => dashInspectBus.subscribe(() => tick()), []);   /* v2.3.6926: a player shown or gone */
  const sp = useSidePanels();   /* v2.3.7117: the side panels' boxes (card OG part 43) */
  /* v2.3.4191: no XP count-up here any more (the skills' tiles left for the
     Bro page), so no frame loop either */
  const bro = React.useRef(null);
  /* v2.3.4233: the bag's scroll edges -- a soft shadow where more slots lie
     above or below (set by the box's own onScroll and once on mount) */
  const [bagEdge, setBagEdge] = React.useState({ top: false, bot: false });
  const bagRef = React.useRef(null);
  const readEdge = React.useCallback(() => {
    const el = bagRef.current;
    if (!el) return;
    const top = el.scrollTop > 1, bot = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setBagEdge((e) => (e.top === top && e.bot === bot ? e : { top, bot }));
  }, []);
  /* ═══ v2.3.6289: THE BAG'S EDGES READ AT THE TOP OF THE FRAME, ONCE A FRAME (card HB2 PR 10; `?afterpaint`) ═══
     The bag's ref was a new function at every draw of the tab, so React let go of it and called the new one at every
     commit, and each call asked for the edges in a requestAnimationFrame: the bag's scroll and heights read after
     whatever the frame had changed, at every redraw (the tab's own `scrollTop`, `clientHeight`, `scrollHeight`:
     docs/specs/layout-reads.md's list).  Under `?afterpaint` the ref is one function, and after each draw the edges
     are read at the top of the game's next frame (framePacer.js beforeDraw), once however many draws came: the
     shade still follows a new bag a frame later, as it did.  Scrolling reads them at once, as before (onScroll). */
  const edgeAskRef = React.useRef(false);
  const bagRefSet = React.useCallback((el) => { bagRef.current = el; }, []);
  React.useEffect(() => {
    if (!AFTER_PAINT || edgeAskRef.current || !bagRef.current) return;
    edgeAskRef.current = true;
    beforeDraw(() => { edgeAskRef.current = false; if (bagRef.current) readEdge(); });
  });

  const S = getState();   /* v2.3.6924: read once for the tab (the card's name; the Pet bar's pet, card OG part 3) */
  const st = gearTabBus.state;
  const allEntries = groupSpare(getBagEntries(Rin));
  const fid = st.filter.id;
  const entries = fid === 'all' ? allEntries : allEntries.filter((e) => e.gcat === fid);
  const counts = Object.create(null);
  for (const e of allEntries) counts[e.gcat] = (counts[e.gcat] || 0) + 1;
  const weaponsHeld = (R.weaponStash || []).filter(Boolean).length;
  const slots = Rin ? getEquippedSlots(R) : [];

  /* the bag pick, resolved against the bag as it is now (a stash object by
     identity, an item by its key) -- a pick the bag no longer holds is none */
  let selEntry = null;
  if (st.sel && st.sel.bag) {
    selEntry = allEntries.find((e) => (st.sel.obj ? e.obj === st.sel.obj : (e.kind === 'item' && 'i-' + e.key === st.sel.bag))) || null;
  }
  const selCell = st.sel && st.sel.cell ? st.sel.cell : null;
  const selGold = !!(st.sel && st.sel.gold) && !selCell && !selEntry;   /* v2.3.4233 */
  const view = selCell || selEntry || selGold ? 'item' : 'overview';
  const linked0 = view === 'item';

  /* ── geometry: one square size `t` for both grids ── */
  const W = Math.max(0, box.w), H = Math.max(0, box.h);
  /* v2.3.7245: stacking put the entire skill row below a 320 px phone's
     dashboard. With 1 px gutters the two 34 px grids need 108 px each,
     leaving 100 px for Info. Keep the tall side column stacked. */
  const tight = ONE_BRO && W >= 320 && W < WIDE_AT && H < W && H >= 3 * SQ_MIN + HDR_H + 9;
  const wide = W >= WIDE_AT || tight;
  /* v2.3.4191: the computer's weapon bar under the three is retired: since
     #1405 the weapon pill at the foot of the world (keys 1 2 3) is the one
     weapon switcher on every layout, the owner's choice */
  const footH = 0;
  let t, sideH, broW, broH;
  let padX = 0;   /* v2.3.4191: the two grid panels' extra side padding in a wide block (below) */
  /* v2.3.4151: SHORT -- a box too short for three rows of 34 px squares (the
     one band open on a sideways phone, Lane B's ~78 px row: PR #1410).  Both
     grids lie in ONE row of nine (the bag's nine in view, the nine cells in
     their order), and the card goes compact (shortCard below), so nothing is
     cut off, nothing scrolls, and the squares keep their one size. */
  const short = wide && !tight && (H - 2 * PAD - footH - 2 * PAD - 2 - HDR_H - 3 * G) / 3 < SQ_MIN;
  // Spend the phone's nested margins on the two grids. Reserve the same
  // centre width on every selection so the slots never jump under a tap.
  const phone = ONE_BRO && wide && !short && W <= 480 && dashInspectBus.state.id == null;
  const gg = tight ? 1 : phone ? 2 : wide && !short ? G : 2;
  const pp = tight || phone ? 1 : wide && !short ? PAD : 2;
  const rp = wide && !tight && !phone ? PAD : 1;
  const rg = tight ? 1 : wide && !phone ? GAP : 2;
  const cols = short ? 9 : BAG_COLS, rows = short ? 1 : BAG_ROWS;
  const hdr = short ? 28 : HDR_H;   /* the filter row: 26 px controls in the short band */
  const side = (x) => cols * x + (cols - 1) * gg + 2 * pp + 2;
  /* v2.3.7117 (card OG part 43; the owner's sideways mockups: "Make landscape look like this"): a phone on its
     side with the world's bars wide enough, the card stands up in the left bar (SidePanels.jsx) and the bag and
     the gear share the band's width, each grid centred in its half; a bag item picked shows as a bar in the
     five buttons' row (below).  Not while another player's panels are shown (DashInspect keeps the three). */
  const sideMode = !!(ONE_BRO && short && sp.box && sp.box.on && dashInspectBus.state.id == null);
  if (short && sideMode) {
    sideH = H - 2 * PAD - footH;
    const half = Math.floor((W - 2 * PAD - GAP) / 2);
    const tW = Math.floor((half - 2 * pp - 2 - 8 * gg) / 9);
    const tH = sideH - 2 * pp - 2 - hdr - gg;
    t = Math.max(24, Math.min(tW, tH, 44));
    padX = Math.max(0, Math.floor((half - side(t)) / 2));
    broW = 0;
    broH = sideH;
  } else if (short) {
    const inner = W - 2 * PAD - 2 * GAP;
    sideH = H - 2 * PAD - footH;
    const tW = Math.floor((inner - 170 - 2 * (8 * gg + 2 * pp + 2)) / 18);
    const tH = sideH - 2 * pp - 2 - hdr - gg;
    t = Math.max(24, Math.min(tW, tH, 44));
    broW = inner - 2 * side(t);
    broH = sideH;
  } else if (wide) {
    /* the bag | the card | the gear: the squares as big as the card's
       MID_MIN and the height allow (never under 34 px; a 360 px phone pays
       for its 34 px squares out of the card), the card the rest */
    const inner = W - 2 * rp - 2 * rg;
    sideH = H - 2 * rp - footH;
    const mid = phone ? Math.max(100, Math.min(MID_MIN, Math.round(W / 3))) : MID_MIN;
    const tW = Math.floor((inner - mid - 2 * (2 * gg + 2 * pp + 2)) / 6);
    const tH = Math.min(Math.floor((sideH - 2 * pp - 2 - hdr - gg - 2 * gg) / 3), Math.floor((sideH - 2 * pp - 2 - EQ_HEAD - 2 * gg) / 3));
    // Keep a glimpse of the next row and room for the pet button.
    const phoneH = Math.floor((sideH - 2 * pp - 2 - hdr - 3 * gg - 6) / 3);
    t = Math.max(SQ_MIN, Math.min(tW, phone ? phoneH : tH, 64));
    broW = inner - 2 * side(t);
    broH = sideH;
    /* v2.3.4191: THREE EQUAL PANELS IN A WIDE BLOCK.  The squares are held by
       the row's height (three rows: ~45 px in the band's 191 px), so in Lane
       B's 840 px assembly (PR #1424) the card alone took the rest -- 530 px
       beside two 149 px panels, the bro small in a long box, the bars long
       strips.  Once the card would be more than twice a grid panel, the
       three share the width equally (the Bro tab's own thirds, ~276 px each),
       each grid centred in its panel at its own size; a phone (the card
       ~134 px) is untouched. */
    if (broW > 2 * side(t)) {
      padX = Math.max(0, Math.floor((Math.floor(inner / 3) - side(t)) / 2));
      broW = inner - 2 * (side(t) + 2 * padX);
    }
  } else {
    /* the sideways column: the bag and the gear side by side on top, the
       card the full width under them */
    const inner = W - 2 * rp;
    t = Math.max(28, Math.min(56, Math.floor((inner - rg - 2 * (2 * gg + 2 * pp + 2)) / 6)));
    sideH = 2 * pp + 2 + hdr + gg + 3 * t + 2 * gg;
    broW = inner;
    broH = H > 0 ? Math.max(120, H - 2 * rp - footH - sideH - rg) : 160;
  }
  const sideW = side(t) + 2 * padX;
  /* v2.3.7117: the page's one answer to "are the side panels showing" (game.css html.bt-side-panels, the bell) */
  React.useEffect(() => { sidePanelsBus.show(sideMode); }, [sideMode]);
  React.useEffect(() => () => sidePanelsBus.show(false), []);
  const gridH = sideH - 2 * pp - 2 - hdr - gg;
  const rowsIn = Math.max(1, Math.min(rows, Math.floor((gridH + gg) / (t + gg))));
  /* v2.3.6929 (card OG part 8), the owner: "show the next row of the inventory slots as shadowed cutoff. Looks like
     there's a pill shaped strip at the bottom that's just taking up room for no reason": the room under the whole
     rows (the panel's empty strip) shows the top of the NEXT row, cut off by the panel's edge and darkened into it
     (the bottom shade grows to cover it).  The squares keep their size; the bag scrolls as before, and at its end
     the last row sits whole at the bottom (no peek).  Not in the short band (one row, no slack). */
  const peek = short ? 0 : Math.max(0, gridH - (rowsIn * t + (rowsIn - 1) * gg));
  const viewH = rowsIn * t + (rowsIn - 1) * gg + (peek >= 6 ? peek : 0);
  const shadeH = peek >= 6 ? Math.max(16, peek + Math.round(t * 0.35)) : 16;
  /* v2.3.4233, the owner: "the shadowed effect for additional inventory slots
     ... you should be able to scroll within the inventory container downwards":
     every slot shows, empty ones too -- at least one empty row past the last
     item, so there is always somewhere further down to scroll to */
  const fillTo = Math.max(Math.ceil((entries.length + 1) / cols), rows + 1) * cols;

  const panel = (extra) => ({
    background: ONE_BRO ? 'linear-gradient(#1a3045,#0f1d2c)' : COL.well, border: `1px solid ${ONE_BRO ? '#3c566e' : COL.borderStrong}`, borderRadius: 10,
    boxSizing: 'border-box', padding: PAD, minWidth: 0, minHeight: 0, position: 'relative',
    display: 'flex', flexDirection: 'column', overflow: 'hidden', ...(extra || null),
  });

  /* ═════ INVENTORY ═════ */
  const filterWord = fid === 'all' ? 'All Items' : ((GEAR_FILTERS[fid] || {}).pill || 'Filter');
  const hdrW = side(t) - 2 * pp - 2;   /* the grid's own width: the head lines up with the squares */
  const coins = Number(R.coins || 0);
  const roomy = hdrW >= (phone ? 138 : 128);   /* room for the chevron beside the coins */
  const goldText = barNumber(coins, true, 10000);
  const filtering = phone && fid !== 'all';
  // The clear button shares this row with the filter and coins.
  const compactFilter = filtering && hdrW < 120;
  const goldW = phone && !compactFilter && goldText.length >= 4 ? 42 : hdr;
  const filterSize = !phone || (filtering && hdrW < 112) ? 11 : hdrW < 120 || filtering ? 12 : 13;
  const inventory = (
    <div data-gear-pane="inv" style={panel({ width: sideW, height: sideH, flex: 'none', padding: `${pp}px ${pp + padX}px` })}>
      {/* the mockup's head -- "All Items" (or the filter on, with its ×) and
          the coins beside it */}
      <div style={{ height: hdr, flex: 'none', display: 'flex', alignItems: 'center', gap: compactFilter ? 0 : filtering ? 1 : 3 }}>
        {/* v2.3.7117: sideways with the side panels, the mockup's head: the bag's picture and "Inventory" */}
        {sideMode ? (
          <span data-gear-invhead="" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, marginRight: 'auto', paddingLeft: 2, fontSize: 13, fontWeight: 800, color: COL.text, whiteSpace: 'nowrap' }}>
            {/* the Bag button's sack (nav-inventory), the mockup's bag: bag.webp's backpack is small in its square and dark here */}
            <img src="/icons/ui/nav-inventory.webp" alt="" draggable={false} style={{ width: 20, height: 20, objectFit: 'contain', pointerEvents: 'none' }} />
            {say(SIDE_SAY, 'sidePanels.inventory')}
          </span>
        ) : null}
        <button type="button" data-gear-filter={fid} aria-expanded={st.menu} aria-label={'Filter: ' + filterWord}
          onClick={(e) => { e.stopPropagation(); gearTabBus.setMenu(!st.menu); }}
          style={{
            flex: sideMode ? '0 1 150px' : '1 1 auto', minWidth: 0, height: hdr - 2, padding: filtering ? 0 : phone ? '0 2px' : '0 5px', borderRadius: 8,
            display: 'flex', alignItems: 'center', gap: 4,
            border: `1px solid ${fid === 'all' ? COL.borderStrong : COL.accent}`,
            background: fid === 'all' ? COL.wellSoft : COL.accentFill, color: COL.text,
            fontFamily: 'inherit', fontSize: filterSize, fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}>
          {/* with a filter on, its word needs the room: the gold edge says "filtered" */}
          {(fid === 'all' || hdrW >= 150) && (!phone || hdrW >= 122) && <Funnel size={12} color={fid === 'all' ? COL.text2 : COL.accent} />}
          <span style={{ flex: 1, minWidth: 0, textAlign: phone ? 'center' : 'left', whiteSpace: phone ? 'normal' : 'nowrap', lineHeight: phone ? 1.24 : undefined, overflow: 'hidden', textOverflow: 'ellipsis' }}>{filterWord}</span>
          {fid === 'all' && roomy && <Chevron size={11} color={COL.text2} up={st.menu} />}
        </button>
        {fid !== 'all' && (
          <button type="button" data-gear-filter-clear="" aria-label="Clear the filter"
            onClick={(e) => { e.stopPropagation(); gearTabBus.clearFilter(); }}
            style={{
              flex: 'none', width: compactFilter ? 22 : 26, height: hdr - 2, borderRadius: 8, padding: 0,
              border: `1px solid ${COL.accent}`, background: COL.accentFill, color: COL.text,
              fontFamily: 'inherit', fontSize: 14, fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation',
            }}>{'×'}</button>
        )}
        {/* v2.3.4151, the owner: "Make gold icon as big as it can fit in that
            space and just put a badge over the number of gold (or whatever
            you currently do for item quantities)" -- the coins as a bag slot
            is: the picture filling its box, the amount the slots' own count
            badge (.bt-item-qty), a big purse said short as the top bar says
            it (barNumber: "12.4K") */}
        <button type="button" data-gear-gold={coins} data-gear-sel={selGold ? '1' : undefined} aria-pressed={selGold}
          title={coins.toLocaleString() + ' coins'} aria-label={coins.toLocaleString() + ' coins'}
          onClick={(e) => { e.stopPropagation(); gearTabBus.tapGold(); }}
          style={{
            flex: 'none', width: goldW, ...(compactFilter ? { '--count-size': '11px' } : null), height: hdr - 2, boxSizing: 'border-box', position: 'relative', padding: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', fontFamily: 'inherit',
            borderRadius: 8, border: `1px solid ${selGold ? GEAR_SEL_BLUE : COL.border}`, background: COL.wellSoft,
            /* v2.3.4233: tapped, it wears the bag tiles' blue ring (a 2 px one: the head row clips a wider glow) */
            ...(selGold ? { boxShadow: `0 0 0 2px ${GEAR_SEL_BLUE}` } : null),
          }}>
          <img src={coinArtFor(coins)} alt="" draggable={false} style={{ width: '88%', height: '88%', objectFit: 'contain', pointerEvents: 'none' }} />
          <span className="bt-item-qty" data-gear-gold-badge="">{goldText}</span>
        </button>
      </div>
      {/* the bag */}
      {entries.length === 0 && fid !== 'all' ? (
        <div data-gear-empty={fid} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 6, textAlign: 'center' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: COL.text2 }}>No {(GEAR_FILTERS[fid] || {}).none || 'items'} in your bag</span>
          <button type="button" data-gear-showall=""
            onClick={(e) => { e.stopPropagation(); gearTabBus.clearFilter(); }}
            style={{ ...actBtn(undefined, false), width: 'auto', padding: '4px 14px' }}>Show all</button>
        </div>
      ) : (
        /* nine in view, the rest by scrolling; a tap on an empty square (or
           the space round them) puts the pick down */
        <div style={{ flex: 'none', height: viewH, marginTop: gg, position: 'relative' }}>
        <div data-gear-bag="" ref={AFTER_PAINT ? bagRefSet : (el) => { bagRef.current = el; if (el) requestAnimationFrame(readEdge); }} onScroll={readEdge}
          onClick={(e) => { if (!(e.target && e.target.closest && e.target.closest('[data-bag-key]'))) gearTabBus.deselect(); }}
          style={{
            height: '100%', overflowY: 'auto', touchAction: 'pan-y', WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
          }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${t}px)`, gridAutoRows: `${t}px`, gap: gg, justifyContent: 'center' }}>
            {Array.from({ length: fillTo }, (_, i) => {
              const e = entries[i];
              if (!e) return <div key={'w' + i} data-gear-slot-empty="" aria-hidden="true" style={{ background: COL.wellSoft, border: `1px solid ${COL.border}`, borderRadius: 8 }} />;
              const bagKey = e.kind === 'item' ? 'i-' + e.key : `${e.kind}-${e.index}`;
              const on = !!(selEntry && selEntry === e);
              return (
                <BagTile key={bagKey + ':' + i} entry={e} selected={on}
                  onSelect={() => gearTabBus.tapBag(bagKey, e.kind === 'item' ? null : e.obj)}
                  style={{ aspectRatio: 'auto', height: '100%', ...(phone ? {
                    '--count-size': (e.count >= 1000 ? (t < 40 ? 11 : 12) : t >= 42 ? 14 : 13) + 'px',
                  } : null) }} />
              );
            })}
          </div>
        </div>
        {/* v2.3.4233: the soft inner shadows: below while more slots lie
            further down, above once scrolled down; they take no touches */}
        <span data-gear-bag-shade="bot" data-gear-peek={peek >= 6 ? peek : undefined} aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: shadeH, pointerEvents: 'none', borderRadius: '0 0 6px 6px', background: peek >= 6 ? `linear-gradient(to top, ${COL.well} 0%, rgba(0,0,0,.55) ${Math.round(100 * Math.min(0.5, (peek * 0.45) / shadeH))}%, rgba(0,0,0,0) 100%)` : 'linear-gradient(to top, rgba(0,0,0,.55), rgba(0,0,0,0))', opacity: bagEdge.bot ? 1 : 0, transition: 'opacity 120ms' }} />
        <span data-gear-bag-shade="top" aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 16, pointerEvents: 'none', borderRadius: '6px 6px 0 0', background: 'linear-gradient(to bottom, rgba(0,0,0,.55), rgba(0,0,0,0))', opacity: bagEdge.top ? 1 : 0, transition: 'opacity 120ms' }} />
        </div>
      )}
      {/* the menu: down over the bag panel only (v2.3.6688: its own file, shared with the two panels) */}
      {st.menu && <GearFilterMenu fid={fid} allEntries={allEntries} counts={counts} weaponsHeld={weaponsHeld} box={short ? { inset: 0 } : { left: pp + padX, right: pp + padX, top: pp + hdr, bottom: pp }} />}
    </div>
  );

  /* ═════ EQUIPMENT ═════ */
  const hand = R.activeSlot || 'melee';
  /* v2.3.6924: the Pet bar's height: what the panel has left under the nine (none in the short band, or under 16 px) */
  const petRoom = sideH - 2 * pp - 2 - EQ_HEAD - 3 * t - 2 * gg - 2;
  const petH = ONE_BRO && !short && petRoom >= 16 ? Math.min(26, petRoom) : 0;
  const equipment = (
    <div data-gear-pane="equip" style={panel({ width: sideW, height: sideH, flex: 'none', padding: `${pp}px ${pp + padX}px`, alignItems: 'center', justifyContent: 'flex-start' })}>
      {/* the mockup's "Equipped" head */}
      {/* v2.3.7117: sideways with the side panels, the mockup's head: as tall as the bag's, at the left, with its picture */}
      {sideMode ? (
        <div data-gear-eqhead="" style={{ height: hdr, width: '100%', flex: 'none', display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 2, boxSizing: 'border-box', fontSize: 13, fontWeight: 800, color: COL.text, whiteSpace: 'nowrap' }}>
          <img src="/icons/ui/panel-loadout.webp" alt="" draggable={false} style={{ width: 18, height: 18, objectFit: 'contain', pointerEvents: 'none' }} />
          {say(SIDE_SAY, 'sidePanels.equipped')}
        </div>
      ) : (
        <div data-gear-eqhead="" style={{ height: EQ_HEAD, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: phone ? 14 : 11.5, fontWeight: 800, color: COL.text, letterSpacing: '.02em' }}>Equipped</div>
      )}
      {/* v2.3.6929 (card OG part 8), the owner: "move the 9 equipment slots down a little bit to them vertically
          centered in that space": with the Pet bar, the nine sit in the middle of the room between "Equipped" and
          the bar (they sat high under the title) */}
      <div data-gear-eqroom="" style={petH ? { flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' } : { display: 'contents' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${t}px)`, gridAutoRows: `${t}px`, gap: gg, marginTop: sideMode ? gg : petH ? 0 : Math.max(0, Math.min(hdr + gg - EQ_HEAD, Math.floor((sideH - 2 * pp - 2 - EQ_HEAD - 3 * t - 2 * gg) / 2))) }}>
        {GEAR_CELLS.map((c) => <GearCellView key={c.id} c={c} R={R} slots={slots} selCell={selCell} hand={hand} t={t} />)}
      </div>
      </div>
      {/* v2.3.6924 (card OG part 3): the Pet bar under the nine, the Bro page's Pet door, where the panel has the room */}
      {petH ? <div style={{ flex: 'none', width: '100%', display: 'flex', alignItems: 'flex-end', paddingTop: 2 }}><PetBar h={petH} S={S} /></div> : null}
    </div>
  );

  /* ═════ THE CARD ═════ */
  const nameEl = (name, quality) => <FitName name={name} quality={quality} size={short || (phone && iw < 100) ? 12 : phone ? 14 : 13} lines={short ? 1 : 2} />;
  /* one or two lines of plain words, never more (the card never scrolls) */
  const sentence = (txt, color) => (txt ? <FitInfo txt={txt} color={color} /> : null);   /* v2.3.4293: whole, wrapped (the old line clamp cut it) */
  /* the pick's picture in its frame */
  /* v2.3.4191: 30 px on a narrow card (a 360 px phone's ~104 px inside),
     so the name beside it keeps "Worldbreaker" on one line */
  const iw = Math.max(60, broW - 2 * (short ? 2 : PAD) - 2 - (short ? 2 : 4));   /* the card's inner width */
  /* v2.3.4273: the ✕'s button: 36 px with head room on a wide card; on a narrow phone's ~104 px card
     there is no room for a name AND a 36 px button ("Worldbreaker" would drop under the 11 px floor),
     so it is a 28 px bevel there with 5 px of room -- a long name's end can sit under its corner */
  const cardXRoom = iw >= CARD_X_WIDE_AT;
  const cardX = cardXRoom ? 36 : 28;
  const artPx = phone ? 28 : short ? 24 : (iw < 116 ? (linked0 ? 26 : 30) : 38);   /* v2.3.4273: 4 px back for the ✕ on a narrow card */
  const art = (thumb, glyph, hidden) => (
    <div data-gear-art="" style={{
      width: artPx, height: artPx, flex: 'none', position: 'relative', boxSizing: 'border-box', borderRadius: 8,
      background: '#121B20', border: `1.5px solid ${COL.edgeWarm}`,
      boxShadow: 'inset 0 2px 4px rgba(0,0,0,.44)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: short ? 15 : 20,
    }}>
      {thumb
        ? <img src={thumb} alt="" draggable={false} style={{ width: '94%', height: '94%', objectFit: 'contain', pointerEvents: 'none', ...(hidden ? { filter: 'brightness(0) opacity(.55)' } : null) }} />
        : glyph ? <span aria-hidden="true">{glyph}</span> : null}
      {hidden && <UnrevealedMark size={short ? 16 : 22} />}
    </div>
  );
  /* v2.3.4191: the "⋯" -- at the card's foot beside the gold button (it
     sat top-right and ate the name's room) -- the card's other actions (Drop, Pin,
     Inspect...), never Sell (the owner: "Just remove the 'sell' option for
     now. I don't think this is a good feature to have next to equip button") */
  let compactShard = false;
  const moreBtn = (has) => (has ? (
    <button type="button" data-gear-act="more" aria-label="More actions" aria-expanded={st.more}
      onClick={(e) => { e.stopPropagation(); gearTabBus.setMore(!st.more); }}
      style={{
        flex: 'none', width: short ? 36 : 44, minHeight: short ? 36 : 40, marginLeft: compactShard ? 0 : 6, padding: 0, borderRadius: 9,
        border: `1px solid ${COL.borderStrong}`, background: st.more ? COL.raised : COL.wellSoft, color: COL.text,
        fontFamily: 'inherit', fontSize: 16, fontWeight: 900, lineHeight: 1, cursor: 'pointer', touchAction: 'manipulation',
      }}>{'⋯'}</button>
  ) : null);
  /* the head: the frame, the name in its grade's colour, and under it the
     stars (or a "?" piece's "Rare or better"), "Hardness N/5" for a weapon,
     the count of a stack -- no "Copper · Greatsword" subtitle */
  const head = (pic, name, quality, opts) => {
    const o = opts || {};
    const meta = (
      <div data-gear-kind="" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: phone ? 2 : 6, rowGap: 1, minWidth: 0, whiteSpace: phone ? 'normal' : 'nowrap', fontSize: phone ? 12 : FONT_MIN, fontWeight: 700, color: COL.muted, lineHeight: 1.2 }}>
        {/* v2.3.4191: it wraps, never clips -- "Qty 12" beside the star was cut to "Qty 1" in a 390 phone's card */}
        {o.hidden ? <span style={{ color: o.infoColor || COL.text2 }}>{o.info}</span> : o.noStars ? null : <Stars q={quality} />}
        {o.qty > 1 && <span data-gear-qty={o.qty} style={{ color: COL.text, flex: phone ? '0 1 auto' : 'none' }}>Qty {o.qty}</span>}
        {o.extra && <span style={{ wordBreak: phone ? 'break-all' : undefined, overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.extra}</span>}
      </div>
    );
    // A long name used to end under the close button. On upright phones
    // give the title its own line, below the art, quantity and close.
    // A very narrow card can fit four stars or the full quantity by
    // leaving out the duplicate thumbnail. The item stays lit in the grid.
    const besidePic = iw - artPx - cardX - 4;
    const omitPic = besidePic < 12 * STAR_COUNT[quality] || (besidePic < 54 && (o.qty > 9 || o.extra || o.hidden));
    if (phone) return (
      <div style={{ flex: 'none', minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 4, minHeight: cardX, paddingRight: cardX, alignItems: 'center' }}>{omitPic ? null : pic}{meta}</div>
        {nameEl(name, quality)}
      </div>
    );
    return (
      <div style={{ display: 'flex', gap: 6, alignItems: barOn ? 'center' : 'flex-start', minWidth: 0, flex: barOn ? '0 1 auto' : 'none', ...(barOn ? { maxWidth: '40%' } : linked0 ? { paddingRight: cardXRoom ? cardX + 4 : 5 } : null) }}>
        {pic}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {nameEl(name, quality)}
          {meta}
        </div>
      </div>
    );
  };
  /* v2.3.4191: the owner's "basic number line hardness 0/5" -- the word,
     five marks (the hardened ones gold) and "N/5", a row of its own under the
     head (beside the stars it was cut to "Hard..." on a 390 phone); the
     short band (one row, ~66 px) has no room for it */
  const hardLine = (n) => (n == null ? null : (
    <div data-gear-hardness={n} aria-label={`Hardness ${n} of ${HARDNESS_MAX}`}
      style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: phone && iw < 100 ? 2 : 4, minWidth: 0, whiteSpace: 'nowrap', fontSize: FONT_MIN, fontWeight: 800, color: COL.muted, lineHeight: 1 }}>
      <span>Hardness</span>
      <span aria-hidden="true" style={{ flex: 1, minWidth: phone ? 10 : 20, display: 'flex', gap: phone && iw < 100 ? 1 : 2 }}>
        {Array.from({ length: HARDNESS_MAX }, (_, i) => (
          <span key={i} style={{ flex: 1, height: 5, borderRadius: 3, background: i < n ? COL.accent : COL.border }} />
        ))}
      </span>
      <span data-gear-hardness-num="" style={{ color: COL.text, fontVariantNumeric: 'tabular-nums' }}>{n}/{HARDNESS_MAX}</span>
    </div>
  ));
  const hardOf = (w) => (w && typeof w === 'object' ? Math.max(0, Math.min(HARDNESS_MAX, Math.floor(Number(w.hardness) || 0))) : null);
  /* the ONE main button, gold, at the card's foot */
  const goldBtn = (id, label, onClick, attrs) => (
    <button type="button" data-gear-act={id} aria-label={compactShard ? label : undefined} {...(attrs || {})}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      style={{
        flex: 1, minWidth: 0, minHeight: short ? 22 : 32, boxSizing: 'border-box', padding: short ? '0 6px' : '3px 6px', borderRadius: 9,
        border: `1px solid ${COL.focus}`, background: `linear-gradient(180deg, ${COL.focus}, ${COL.accent})`, color: COL.onAccent,
        fontFamily: 'inherit', fontSize: short ? 12 : 13.5, fontWeight: 900, letterSpacing: '.02em', cursor: 'pointer',
        touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', boxShadow: '0 2px 6px rgba(0,0,0,.25)',
        ...(compactShard ? { padding: '0 1px', fontSize: 12, minHeight: short ? 36 : 44 } : null),
      }}>{compactShard ? say(ITEM_SAY, 'itemDetail.applyShort') : label}</button>
  );

  /* v2.3.7117: the overview (your bro) as a function of its box: the band's card as before, or `side`, the left
     side panel's (SidePanels.jsx; card OG part 43), drawn beside a pick shown as the bar.  `broW`, `broH`,
     `short` are the box's, shadowing the band card's, so the arrangement below reads as it always did. */
  const overview = (broW, broH, short, side) => {
    let body;
    /* v2.3.4191: THE OVERVIEW IS YOUR BRO.  The owner (2026-11-03): "Move
       the 3 primary combat skills out of the gear menu and put them into the
       bro menu", then "I want the character preview in the middle panel by
       default (actually showing what he's equipped) like how I had it in the
       previous character layout ... Keep the profile picture in the bro tab.
       This one just put the character preview in middle".  So the card at
       rest is the full-body bro (CharacterView: the Character page's own
       compositor, wearing exactly what is equipped, facing southwest as the
       owner chose), his name and "Lv N", and the HP, MP and EN bars -- no
       headshot.  Of three arrangements the owner picked the first: the name
       and Lv above, the figure centred and as large as fits, the bars below.
       The short band (the sideways one band, ~66 px) lays it sideways: the
       figure at the left, the name and bars beside it.  HP on the
       display scale (toDisplayHp); EN and MP as they are -- stamina IS the
       game's energy (VitalBar's "EN"), one resource, one bar.  The skills'
       tiles and their XP bars leave for the Bro page (Lane B, PR #1386); the
       XP that flies in after a kill floats and fades while no card is on
       screen (xpLanding xpCardPoint). */
    const who = (S && S.myName) || 'You';
    const lvl = charLevel(R);
    const handWpn = R[HAND_FIELD[R.activeSlot || 'melee']] || null;
    /* the card's inner box, the figure's room is measured from */
    const cardPad = short ? 2 : PAD;
    const cw = side ? Math.max(40, broW) : Math.max(40, broW - 2 * cardPad - 2 - (short ? 2 : 4));   /* v2.3.7117: the side panel's box is its inside */
    const ch = side ? Math.max(30, broH) : Math.max(30, broH - 2 * cardPad - 2 - (short ? 0 : 5));
    /* a bar: its picture and word where there is room, the numbers always */
    const bar = (kind, cur, max, thick, w) => {
      const roomy = w == null || w >= 96, wordy = w == null || w >= 74;
      return (
        <div key={kind} data-vital={kind} title={VITAL_LABEL[kind]} style={{ display: 'flex' }}>
          <VitalBar kind={kind} cur={cur} max={max} thick={thick}
            inset={(
              <div style={{
                width: '100%', minWidth: 0, display: 'flex', alignItems: 'center', gap: 3, padding: '0 5px 0 3px', boxSizing: 'border-box',
                color: '#FFFFFF', lineHeight: 1, textShadow: '0 1px 2px rgba(0,0,0,.85), 0 0 3px rgba(0,0,0,.7)',
              }}>
                {roomy && <img src={VITAL_ICONS[kind]} alt="" draggable={false} style={{ width: thick - 1, height: thick - 1, objectFit: 'contain', flex: 'none', pointerEvents: 'none' }} />}   {/* v2.3.4293: as tall as its bar (was 12 px in a 16 px one) */}
                {wordy && <span style={{ fontSize: FONT_MIN, fontWeight: 800, letterSpacing: '.02em' }}>{VITAL_LABEL[kind]}</span>}
                <span style={{ flex: 1 }} />
                <span style={{ fontSize: FONT_MIN, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{Math.ceil(cur)}/{Math.ceil(max)}</span>
              </div>
            )} />
        </div>
      );
    };
    const vitals = [
      ['hp', toDisplayHp(R.hp || 0), toDisplayHp(R.maxHp || 100)],
      ['mana', R.mana || 0, R.maxMana || 100],
      ['stamina', R.stamina || 0, R.maxStamina || 100],
    ];
    const bars = (thick, w, gap) => (
      <div data-gear-bars="" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap }}>
        {vitals.map(([k, c, m]) => bar(k, c, m, thick, w))}
      </div>
    );
    const nameLine = (center) => (
      <div data-gear-level={lvl} style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: center ? 'center' : 'flex-start', gap: 5, minWidth: 0 }}>
        <span data-gear-who="" style={{ minWidth: 0, fontSize: 13, fontWeight: 800, color: COL.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{who}</span>
        <span style={{ flex: 'none', fontSize: 12, fontWeight: 800, color: COL.accent, fontVariantNumeric: 'tabular-nums' }}>Lv {lvl}</span>
      </div>
    );
    /* the figure: CharacterView's compact crop (its window 52% of the size),
       as large as `bw` x `bh` allows */
    const figure = (bw, bh) => {
      const size = Math.max(24, Math.floor(Math.min(bh, bw / 0.52)));
      return (
        <div data-gear-figure="" data-size={size} style={{ flex: 'none', width: bw, height: bh, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' }}>
          <CharacterView size={size} weapon={handWpn} shield={R.shield} dir="southwest" crop />
        </div>
      );
    };
    let inner;
    if (short) {
      const fw = Math.max(28, Math.round(ch * 0.52) + 4);
      inner = (
        <div style={{ display: 'flex', gap: 6, height: '100%', alignItems: 'stretch' }}>
          {figure(fw, ch)}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
            {nameLine(false)}
            {bars(14, cw - fw - 6, 2)}
          </div>
        </div>
      );
    } else {
      /* v2.3.4293, the owner: "middle panel resource bar icons ... larger in the bar so it's easier to see":
         the bars are 20 px (were 16) and each icon as tall as its bar */
      const BAR = 20;
      const nh = 16, bh = 3 * BAR + 2 * 3;
      inner = (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3 }}>
          {nameLine(true)}
          {figure(cw, ch - nh - bh - 6)}
          {bars(BAR, cw, 3)}
        </div>
      );
    }
    body = (
      <div data-gear-stats="mine" data-gear-arrangement={short ? 'short' : 'centred'} style={{ height: '100%', boxSizing: 'border-box' }}>
        {inner}
      </div>
    );
    /* v2.3.6924 (card OG part 3): the one Bro tab -- Info (the bro, his name, three chips) and Skills (the ten) */
    if (ONE_BRO) {
      body = (
        <div data-gear-stats="mine" data-gear-arrangement={side ? 'side' : short ? 'short' : 'centred'} style={{ height: '100%', boxSizing: 'border-box' }}>
          <OneBroCard R={R} S={S} figure={figure} nameLine={nameLine} cw={cw} ch={ch} short={short} side={side} bars={side ? bars : null} />
        </div>
      );
    }
    return body;
  };
  /* v2.3.7117: sideways with the side panels, a pick is a bar in the five buttons' row (the mockup's "Wooden
     Shield | Defense 9 → 12 | Equip | ✕"): its parts in a row, the card's own parts */
  const barOn = sideMode && view === 'item';
  const itemBox = barOn
    ? { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minHeight: 0, minWidth: 0, height: '100%' }
    : { display: 'flex', flexDirection: 'column', gap: phone ? 1 : short ? 2 : 3, flex: 1, minHeight: 0 };
  let footer = null;
  let body;
  let moreList = [];
  let morePress = null;
  if (selCell) {
    const c = gearCell(selCell);
    const ct = cellContent(R, selCell, slots);
    if (ct.item && ct.unequip) footer = goldBtn('unequip', 'Unequip', () => { ct.unequip(); gearTabBus.afterChange(); });
    const word = c.label.toLowerCase();
    const cellPic = selCell === 'gem'
      ? art(ct.els && ct.els.length ? gemIcon(gemCutKey(ct.els[0])) : null, ct.els && ct.els.length ? null : '💎', false)
      : art(ct.item ? ct.icon : null, null, false);
    body = (
      <div data-gear-stats="cell" data-gear-stats-for={selCell} style={itemBox}>
        {selCell === 'gem' ? (
          <>
            {head(cellPic, ct.els && ct.els.length ? ct.name : 'No gem yet', null, { noStars: true })}
            {sentence(ct.hand
              ? (ct.els && ct.els.length ? 'Set in your ' + weaponDisplayName(ct.hand) + '. Gems are set at the Gem Works.' : 'Your ' + weaponDisplayName(ct.hand) + ' has no gem in it. Gems are set at the Gem Works.')
              : 'Nothing in your hand.', null, short ? 1 : 2)}
          </>
        ) : ct.item ? (
          <>
            {head(cellPic, ct.name, ct.quality)}
            {!short && hardLine(c.field ? hardOf(ct.item) : null)}
            {ct.rows.length > 0 ? <StatPills rows={ct.rows} w={iw} line={short} bar={barOn} phone={phone} /> : sentence(SLOT_SENTENCE[selCell], null, short ? 1 : 2)}
          </>
        ) : (
          <>
            {head(art(null, null, false), c.label, null, { noStars: true, extra: 'Empty' })}
            {sentence(`No ${word} yet. Pick one from your bag.`, null, short ? 1 : 2)}
          </>
        )}
      </div>
    );
  } else if (selGold) {
    /* v2.3.4233, the owner: "allow the gold amount to be tapped on to have its
       own item detail in the second pane similar to how every other object can
       be tapped on": the coin picture, the name, the amount, a line on what
       gold is for; no buttons */
    body = (
      <div data-gear-stats="gold" data-gear-stats-for="gold" style={itemBox}>
        {head(art(coinArtFor(coins), null, false), 'Gold', null, { noStars: true, extra: coins.toLocaleString() })}
        {sentence('Gold buys gear and food at the shops.', null, short ? 1 : 2)}
      </div>
    );
  } else if (selEntry) {
    const target = entryTarget(selEntry);
    const card = (() => { try { return resolveItemCard(target); } catch (e) { return null; } })() || {};
    const o = selEntry.obj || null;
    /* v2.3.4191: the change is always shown, against what you wear; a stat
       the worn piece lacks, or an empty slot, reads as 0 -- a real gain, the
       green "▲ +N" (gearStats gainRows); the same number stays "--" */
    let rows = null;
    if (selEntry.kind === 'stashWeapon' && o) {
      const cur = R[weaponSlotFor(o.type)] || null;
      rows = gainRows(cur ? weaponRows(R, cur) : [], weaponRows(R, o));
    } else if (selEntry.kind === 'stashShield' && o) {
      rows = gainRows(shieldRows(R.shield), shieldRows(o));
    } else if ((selEntry.kind === 'stashArmor' || selEntry.kind === 'stashLegs') && o) {
      const slot = selEntry.kind === 'stashArmor' ? 'chest' : 'legs';
      const cur = slot === 'chest' ? R.armor : R.legsArmor;
      rows = gainRows(armourRows(cur, slot), armourRows(o, slot));
    }
    /* a "?" piece (v2.3.4012's mystery reveal) shows its card's name, "Rare
       or better" and no numbers -- they would give its grade away */
    const hidden = !!card.unrevealed;
    if (hidden) rows = null;
    if (rows) rows = rows.filter((r) => r.now !== '—');   /* a stat the new piece lacks is not its pill */
    const name = !hidden && selEntry.kind === 'stashWeapon' && o ? weaponDisplayName(o) : (card.name || '');
    /* the one action list (itemActions.js), Sell left out here */
    const list = itemActionList(target, card).filter((x) => x.id !== 'sell');
    const anchorOf = () => {
      try { const r = bro.current.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; } catch (e) { return null; }
    };
    const ui = {
      close: () => gearTabBus.deselect(),
      sell: () => {},
      drop: () => { gearTabBus.setMore(false); itemDetailBus.open({ ...target, anchor: anchorOf(), flow: 'drop' }); },
    };
    const press = (x) => {
      if (x.off) return;
      const changes = x.id === 'equip' || x.id === 'unequip' || x.id === 'capeOn' || x.id === 'capeOff';
      runItemAction(x.id, target, card, changes ? { ...ui, close: () => gearTabBus.afterChange() } : ui, { equip: { activate: false } });
    };
    /* the gold one: the list's own primary (Equip, Reveal, Drink, Eat,
       Light fire...), else the first that is not Drop, Pin or Inspect -- those
       three are the "⋯"'s (the owner's brief); a stack with nothing to do
       (an ore) has no gold button, only its "⋯" */
    const lead = list.find((x) => !x.off && x.tone === 'primary')
      || list.find((x) => !x.off && !GEAR_MORE_ONLY[x.id]) || null;
    moreList = list.filter((x) => x !== lead);
    morePress = press;
    /* the foot: the gold button and, beside it, "⋯" (alone when there is no
       main action) */
    /* v2.3.4191, the owner: a piece you can wear (a weapon, a shield, armour)
       has NO "⋯" -- its gold Equip alone, the full width; "⋯" stays on what
       has more to do (materials, potions...) and on a "?" piece, whose Equip
       sits behind it beside the gold Reveal */
    const wearable = /^stash(Weapon|Shield|Armor|Legs|Gear)$/.test(selEntry.kind) && !hidden;
    if (wearable) moreList = [];
    /* v2.3.7433: short label beside More on a narrow card or side bar.
       Keep the full action name for assistive readers. */
    compactShard = lead?.id === 'applyShard' && (barOn || iw < 180);
    if (lead || moreList.length) footer = (<>{lead ? goldBtn(lead.id, lead.label, () => press(lead), lead.attrs) : <span style={{ flex: 1 }} />}{moreBtn(moreList.length > 0)}</>);
    const q = !hidden && o ? o.quality : null;
    body = (
      <div data-gear-stats="bag" data-gear-stats-for={selEntry.kind === 'item' ? 'i-' + selEntry.key : selEntry.kind} style={itemBox}>
        {head(art(card.thumb, card.glyph, hidden), name, q, {
          hidden, info: card.info, infoColor: card.infoColor,
          qty: selEntry.count || 0,
        })}
        {!short && hardLine(!hidden && selEntry.kind === 'stashWeapon' ? hardOf(o) : null)}
        {rows && rows.length > 0
          ? <StatPills rows={rows} cmp w={iw} line={short} bar={barOn} phone={phone} />
          : hidden ? null : sentence(/^Quantity:/.test(card.info || '') ? null : card.info, card.infoColor, short ? 1 : 2)}
      </div>
    );
  } else {
    body = sideMode ? null : overview(broW, broH, short, false);   /* v2.3.7117: sideways with the panels, the bro is the left panel's */
  }

  /* the card: data-gear-pane="bro" since v2.3.4151's first layout (mp-revealbag
     reads a "?" piece's Reveal in it).  While something is picked it wears
     the pick's own blue (GEAR_SEL_BLUE, the ring's colour) and a faint blue
     wash -- the owner's link between the blue outline and the card. */
  const linked = view === 'item';
  const barBox = barOn ? sp.box.bar : null;
  const broPane = (
    <div ref={bro} data-gear-pane="bro" data-gear-view={view} data-gear-linked={linked ? '1' : undefined} data-gear-bar={barOn ? '1' : undefined}
      style={panel({
        width: broW, height: broH, flex: 'none', padding: short ? 2 : PAD,
        border: `1px solid ${linked ? GEAR_SEL_BLUE : COL.edgeWarm}`,
        background: COL.wellDeep,
        /* v2.3.7117: the item bar, fixed over the five buttons' row (sidePanels.js box.bar), its parts in a row */
        ...(barBox ? { position: 'fixed', left: barBox.x, bottom: barBox.bottom, width: barBox.w, height: barBox.h, zIndex: 31,
          padding: '3px 6px', flexDirection: 'row', alignItems: 'center', gap: 10, fontFamily: 'Source Sans 3, sans-serif', color: COL.text } : null),
        ...(linked ? { backgroundImage: `linear-gradient(${GEAR_SEL_TINT}, ${GEAR_SEL_TINT})`, boxShadow: `inset 0 0 0 1px ${GEAR_SEL_BLUE}, 0 0 12px 1px rgba(140, 196, 255, 0.45)` } : null),
      })}>
      {/* v2.3.4253, the owner: "Make the x larger in the top right corner": 18 px
          bold (was 11), a 40 px hit box, the head gives it 5 px of room (the picture 4 px smaller on a narrow card).
          v2.3.4233, the owner: "add an 'X' close button on the top right corner of
          the detail view ... that removes the active tap of it": clears the pick
          (the blue ring goes, the card is the bro again); Esc does the same on a
          computer (data-esc); a 32 px finger-sized box over the card's corner.
          v2.3.4273, the owner: "Make the x about twice as large and put it on top
          of a beveled button": the game's raised chip bevel (bt-chisel, as CLOSE's),
          a 22 px bold ✕ on it, 36 px with a 44 px touch area (game.css .bt-card-x),
          and the head leaves it its room (head(): the picture steps aside on a
          narrow card) so a name never runs under it. */}
      {linked && (
        <button type="button" className="bt-chisel bt-chisel--chip bt-card-x" data-gear-card-close="" data-esc="" aria-label="Close the details"   /* v2.3.4303: no data-key -- its Esc cap, drawn from ::after, collided with the touch area's ::after and showed as an EMPTY square left of the ✕ on a computer (the owner); Esc still presses it (data-esc) */
          onClick={(e) => { e.stopPropagation(); gearTabBus.deselect(); }}
          style={{
            position: 'absolute', top: 2, right: 2, zIndex: 3, width: cardX, height: cardX, padding: 0, minHeight: 0,
            ...(barOn ? { position: 'relative', top: 'auto', right: 'auto', order: 9, flex: 'none', width: 36, height: 36 } : null),
            fontFamily: 'inherit', fontSize: cardXRoom ? 22 : 17, fontWeight: 900, lineHeight: 1, color: COL.text, cursor: 'pointer',
            touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{'✕'}</button>
      )}
      {/* never scrolls: every state is laid out to fit (mp-geartab measures
          scrollHeight against clientHeight at 390 and 360 px) */}
      <div data-gear-scroll="" style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: short ? '0 1px' : '1px 2px 0', ...(barOn ? { minWidth: 0, height: '100%', justifyContent: 'center' } : null) }}>
        {body}
      </div>
      {footer && <div data-gear-foot="" style={{ flex: 'none', paddingTop: short ? 1 : 2, display: 'flex', gap: 4, alignItems: 'stretch', ...(barOn ? { width: Math.max(96, Math.min(160, Math.round(barBox.w * 0.18))), paddingTop: 0, height: Math.max(26, barBox.h - 14) } : null) }}>{footer}</div>}
      {/* v2.3.4191: the "⋯" list -- over the card, never beside it (the card
          never scrolls and keeps its size); its ✕ is the window's (data-esc) */}
      {st.more && moreList.length > 0 && morePress && (
        <div data-gear-more-menu="" role="menu"
          onPointerUp={(e) => e.stopPropagation()}
          style={{
            position: 'absolute', inset: 0, zIndex: 3, boxSizing: 'border-box', padding: short ? 3 : 6,
            overflow: 'auto', overscrollBehavior: 'contain', touchAction: short ? 'pan-x' : 'pan-y',
            background: COL.wellDeep, borderRadius: 10, border: `1px solid ${GEAR_SEL_BLUE}`,
            display: 'flex', flexDirection: short ? 'row' : 'column', alignItems: short ? 'center' : 'stretch', gap: short ? 4 : 5,
          }}>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, ...(short ? { order: 9 } : null) }}>
            {!short && <span style={{ fontSize: FONT_MIN, fontWeight: 800, color: COL.muted, letterSpacing: '.04em' }}>MORE</span>}
            <button type="button" data-esc="" data-gear-act="more-close" aria-label="Close"
              onClick={(e) => { e.stopPropagation(); gearTabBus.setMore(false); }}
              style={{
                flex: 'none', width: short ? 36 : 40, height: short ? 36 : 40, padding: 0, borderRadius: 7,
                border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft, color: COL.text,
                fontFamily: 'inherit', fontSize: 13, fontWeight: 900, lineHeight: 1, cursor: 'pointer', touchAction: 'manipulation',
              }}>{'✕'}</button>
          </div>
          {moreList.map((a) => (
            <button key={a.id} type="button" role="menuitem" data-gear-act={a.id} disabled={!!a.off} {...(a.attrs || {})}
              title={a.off && a.why ? a.why : undefined}
              onClick={(e) => { e.stopPropagation(); if (a.off) return; gearTabBus.setMore(false); morePress(a); }}
              style={{
                flex: short ? '1 0 auto' : 'none', minWidth: 0, minHeight: short ? 36 : 44, marginTop: !short && a.id === 'drop' ? 8 : 0,
                marginLeft: short && a.id === 'drop' ? 8 : 0, boxSizing: 'border-box', padding: '0 8px', borderRadius: 8,
                border: `1px solid ${a.tone === 'danger' ? COL.danger : COL.borderStrong}`, background: COL.wellSoft,
                color: a.off ? COL.muted : a.tone === 'danger' ? COL.danger : COL.text, opacity: a.off ? 0.6 : 1,
                fontFamily: 'inherit', fontSize: short ? 12 : 13, fontWeight: 800, textAlign: short ? 'center' : 'left',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                cursor: a.off ? 'default' : 'pointer', touchAction: 'manipulation',
              }}>{a.label}</button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div ref={rootRef} className="bt-dashcols" data-gear-tab="" data-bro-phone={phone ? '' : undefined} data-gear-layout={wide ? 'wide' : 'stack'}
      /* v2.3.4353 (owner: "make the detail menu more obvious that it's a menu setting opened because you have
         something selected ... maybe blur everything else out until it's closed"): while a pick is open the rest
         of the tab is veiled (game.css [data-gear-veil]: the other cells dim, the picked cell and the card stay
         bright, still tappable), and a tap on the veiled space outside any cell, button or the card puts the pick down */
      data-gear-veil={view === 'item' ? '1' : undefined}
      onClick={view === 'item' ? (e) => { const t = e.target; if (!(t && t.closest && t.closest('[data-bag-key],[data-gear-cell],[data-gear-pane],button,[data-gear-menu]'))) gearTabBus.deselect(); } : undefined}
      {...(desk ? { 'data-dash-desk': '' } : null)}
      style={{
        height: '100%', minHeight: 0, width: '100%', boxSizing: 'border-box', padding: rp,
        display: 'flex', flexDirection: 'column', gap: rg,
      }}>
      {box.w === 0 ? null : dashInspectBus.state.id != null ? (
        /* v2.3.6926 (card OG part 5): another player's three panels in these panels' sizes; your gold, bag and points not drawn */
        <DashInspect S={S} g={{ wide, short, sideW, sideH, broW, broH, t, gg, pp, padX, cols, rg, gap: rg, panel }} />
      ) : (
        <>
          {wide ? (
            <div style={{ flex: 'none', display: 'flex', gap: rg, justifyContent: 'center', alignItems: 'flex-start' }}>
              {inventory}{sideMode ? null : broPane}{equipment}
            </div>
          ) : (
            <>
              <div style={{ flex: 'none', display: 'flex', gap: rg, justifyContent: 'center' }}>{inventory}{equipment}</div>
              {broPane}
            </>
          )}
          {/* v2.3.7117 (card OG part 43): sideways with the side panels, the bro stands in the left bar and the quest
              in the right (SidePanels.jsx), and a pick is the bar over the five buttons */}
          {sideMode ? <SidePanels box={sp.box} R={R} S={S}
            left={overview(sp.box.left.w - 2 * SIDE_PANELS.PAD - 2, sp.box.left.h - 2 * SIDE_PANELS.PAD - 2, false, true)} /> : null}
          {barOn && typeof document !== 'undefined' ? createPortal(broPane, document.body) : null}
        </>
      )}
    </div>
  );
};

/* ═══ v2.3.6283: THE TAB DRAWN AGAIN BESIDE THE GAME'S REDRAW, NOT INSIDE IT (card HB2 PR 4; `?afterpaint`) ═══
   The band hands this tab the live character (S.rpg), and every change the game makes to it (a hit taken, mana
   spent, a pickup: setRpgState) draws the whole page again in one piece: React draws an ordinary update without
   letting a frame in, and this tab was the biggest part of that piece in a fight and on the lands (`ui:GearTab`
   and `the GearTab redrawn`, 15 to 19 ms on budget-android: card FX's find, docs/plan/census/HB-holds.md row 38).
   Here the band's columns draw the tab through a deferred copy of its props (useDeferredValue): the game's redraw
   passes the copy it already drew, so this skips (memo), and React draws the tab again just after as background
   work, letting a frame in between its pieces (each cell, each bag square, each bar is a component).  The tab's
   own taps and windows (its buses) still draw it at once.  So the bars and the bag follow the character a frame
   or so later than the rest of the page.  `?afterpaint=0`: drawn inside the game's redraw, as before. */
/* v2.3.6688 (the mends): the turn draws the CHOICE.  It drew the module's own `GearTab` (today's three panels;
   only the export is renamed GearTabChoice), so under the frame the two panels never mounted: DashColumns ->
   GearTabDeferred -> here -> today's Gear.  tools/guards/gear-mount.test.mjs follows the syntax tree's bindings
   from DashColumns, so a rename cannot dodge it. */
const GearTabTurn = React.memo(function GearTabTurn(p) {
  return <GearTabChoice R={p.R} desk={p.desk} />;
});
export const GearTabDeferred = (props) => {
  const laterR = React.useDeferredValue(props.R);
  const laterDesk = React.useDeferredValue(props.desk);
  return <GearTabTurn R={AFTER_PAINT ? laterR : props.R} desk={AFTER_PAINT ? laterDesk : props.desk} />;
};
