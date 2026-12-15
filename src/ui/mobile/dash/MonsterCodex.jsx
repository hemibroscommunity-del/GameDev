import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chipPage, pagerWords, stepPage } from '@/game/codexGrid.js';
import { SAY as GRID } from '@/data/say/codexGrid.js';
import './codexDrops.css';
import { SAY } from '@/data/say/monsterCodex.js';   /* v2.3.6326: its words, in the one table (docs/specs/player-words.md, W1) */
import { say, sayPieces } from '@/game/say.js';   /* v2.3.6326: a plain row's "tap" reads "click" on a computer, as deskWords did here */
import { COL, getState, QUALITY_COLOR, QUALITY_LABEL, QUALITY_PRISM, qualityInk } from './common.js';
import { PetPortrait } from '@/ui/petPortrait.jsx';
import { CODEX_KINDS, CODEX_ENTRIES, CODEX_ELEMENTS, CODEX_OPEN_AT, codexFactsAt } from '@/data/monsterCodex.js';
import { codexCounts, codexFresh, codexSeen, codexLive } from '@/game/monsterCodex.js';
import { landLook } from '@/data/wheelLands.js';
import { landLevelsText } from '@/data/wheelSignposts.js';
import { codexMet, codexLandName } from '@/game/codexView.js';   /* v2.3.6693: the game's rule, read in one place */
import { levelsText, stageBands, wayThere } from '@/game/entityInspect.js';
import { RARITY_TIERS } from '@/data/gameSystems.js';
import { CodexStage } from './CodexStage.jsx';
import { codexDropsFor, codexGrades, codexGradePercent, codexRollText, codexRollFreeFrom, CODEX_ROLL_SIDES } from '@/data/codexDrops.js';
import { killRollLive } from '@/game/killRoll.js';   /* v2.3.3209: does the worker roll once a kill (caps.killroll) */
import { panelVw } from '../playViewport.js';   /* v2.3.3215: the sheet's own width (sideways it is the side column) */
import { deskWideActive } from '../../deskWide.js';   /* v2.3.3687: a computer's tall column */

/* ═══ v2.3.3209: THE CODEX'S MONSTERS ═══
 *
 * Owner, 2026-10-12: "Begin working on the monster section of the codex.
 * After you kill a monster you learn more about it, what it does, where it's
 * from, elemental type, special attack, (make up a backstory) etc. it'll be
 * another dashboard section that just displays information."  Then, with a
 * mockup: "I want all the facts revealed after just 1 kill.  I also want to
 * change the structure of each monster entry to look like this."
 *
 * More -> Codex -> Monsters (the tab that was "Bestiary", which read a list
 * nothing wrote).  A card for each of the Wheel's nine kinds, its shape alone
 * until you have killed one; a tap opens its page, all of it open from the
 * first kill the worker counted (server/src/codex.js, game/monsterCodex.js),
 * laid out as the owner's mockup:
 *
 *   the header   its portrait, its name, and three badges: its levels, its
 *                element, its kind of creature;
 *   Drops        ITEM / TYPE / CHANCE, every item a kill can drop, most often
 *                first, a bar for each chance out of 100% and its dice
 *                (data/codexDrops.js, the worker's own rolls); a tap on a
 *                row opens its CARD -- the
 *                item, what it is, FOUND FROM, BASE DROP CHANCE, and for a
 *                weapon or armour piece the POSSIBLE RARITY it rolls after it
 *                drops -- whose X comes back to the list, that row marked;
 *   Info         its stage (CodexStage.jsx: it plays its attack, its
 *                element and its special beside your own character) and what
 *                it does, its element, its special attack, its story and its
 *                elder form;
 *   Locations    its land and levels, its elder form's stretch, the road from
 *                BroTown, and its dungeon.
 *
 * It only displays: nothing here sends anything.  Its pictures are the
 * bag's and the world's own (the stage's load only while the Info tab is
 * open).
 *
 * It lives on the dashboard's own sheet, at the height every other page has,
 * and scrolls in it -- asked whether it should grow tall as the mockup draws
 * it, the owner: "Stay short and scroll".  So what a tap brings up is put
 * where it can be seen (`reveal`): a page and an item's card from their top,
 * a tab's content at the top of the sheet (Info's stage first: it is 150 of
 * the ~167 px a phone's sheet shows), the list again at the row, and the
 * monsters at the card, you came from. */

/* v2.3.6693 (card UI2-codex): a land's name, its levels, the first pass and the way
   there are src/game/entityInspect.js's (and codexView.js's) now, read by the new
   dashboard's showcase too, so the two Codexes say one thing */
const landName = codexLandName;
const oneLevels = levelsText;

/* the scrolling box a page sits in (EncyclopediaPanel's, common.js
   panelStyle), and putting something in its view: its top at the box's top
   ('top'), or as little scrolling as shows all of it ('near') -- clear of the
   box's bottom fade (panelStyle's 18 px mask) */
const FADE = 18;
function scrollBox(el) {
  for (let p = el ? el.parentElement : null; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if (oy === 'auto' || oy === 'scroll') return p;
  }
  return null;
}
/* v2.3.3215: `inset` is what stands pinned over the box's top -- the page's
   tab bar, which stays put while you scroll (`Tabs`) -- so "at the top" is
   just under it, never behind it */
function reveal(el, how, inset = 0) {
  const box = scrollBox(el);
  if (!box) return;
  const br = box.getBoundingClientRect(), er = el.getBoundingClientRect();
  const at = er.top - br.top + box.scrollTop;
  const pad = inset || 4;
  if (how === 'top' || er.top < br.top + inset) box.scrollTop = Math.max(0, at - pad);
  else if (er.bottom > br.bottom - FADE) box.scrollTop = Math.max(0, Math.min(at - pad, at + er.height + FADE - box.clientHeight));
}
/* the pinned tab bar's height and the gap under it, when the page has one:
   what stands over the box's top once it is pinned (it pins at the box's own
   top edge: `top` -4 against panelStyle's 4 px padding) */
function barInset(root) {
  const bar = root ? root.querySelector('[data-cx-tabbar]') : null;
  if (!bar) return 0;
  return Math.round(bar.getBoundingClientRect().height + (parseFloat(getComputedStyle(bar).marginBottom) || 0));
}

/* ── small drawn glyphs: the TYPE line's, and the card's info mark ── */
const GLYPH = {
  Weapon: 'M3 3l10 10M13 3L3 13M2.5 10.5l3 3M10.5 13.5l3-3',
  Armor: 'M8 1.8l5.2 2.1v4c0 3.2-2.2 5.3-5.2 6.3-3-1-5.2-3.1-5.2-6.3v-4z',
  Currency: 'M8 2.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM8 5.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6z',
  Gem: 'M4.2 3h7.6l2.7 3.4L8 14 1.5 6.4zM1.5 6.4h13M6.3 3L5 6.4 8 14l3-7.6L9.7 3',
  Material: 'M2.5 5L8 2l5.5 3v6L8 14l-5.5-3zM2.5 5L8 8l5.5-3M8 8v6',
  Craft: 'M9.2 1.8l5 5-2.1 2.1-5-5zM7.6 5.4L2 13.6',
  Road: 'M8 1.5v13M8 3h4.6l1.6 1.6-1.6 1.6H8M8 8.2H3.4L1.8 9.8l1.6 1.6H8',
};
function Glyph({ type, size = 16, color }) {
  const d = GLYPH[type];
  if (!d) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <path d={d} fill="none" stroke={color || 'currentColor'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function InfoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <circle cx="11" cy="11" r="9.2" fill="none" stroke={COL.text2} strokeWidth="1.6" />
      <circle cx="11" cy="6.6" r="1.25" fill={COL.text2} />
      <path d="M11 9.6v6.2" stroke={COL.text2} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const GOLD_EDGE = 'rgba(216, 170, 88, 0.55)';
const BAR = '#4FA3E8';
const SECTION = { fontSize: 11, fontWeight: 900, letterSpacing: '.12em', textTransform: 'uppercase', color: COL.text2 };

/* a framed square, the mockup's portrait and item boxes */
function Frame({ size, children, edge }) {
  return (
    <div style={{ width: size, height: size, flex: 'none', display: 'grid', placeItems: 'center', borderRadius: 9,
      background: 'linear-gradient(#1B2C32, #0F1C21)', border: '1px solid ' + (edge || 'rgba(229,237,233,.22)'),
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.06)', overflow: 'hidden' }}>{children}</div>
  );
}
function Pill({ children, attr }) {
  return (
    <span data-cx-pill={attr} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 21, padding: '0 8px', borderRadius: 7,
      border: '1px solid rgba(229,237,233,.28)', background: 'rgba(11,22,27,.55)', color: COL.text, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{children}</span>
  );
}

/* ═══ v2.3.3215: A CARD IS ONE LINE OF ITS GRID ═══
   The owner: "is there a way to display more data without needing to scroll
   down so much?"  Measured on the QA phone (mp-codexfit), the list showed NO
   whole card without scrolling: each stood 122 px tall (its picture over its
   name, its land and its count) in a box of 167.  Now the picture stands
   beside the three lines, ~44 px a card, and all nine are on the screen at
   once.  Nothing it said is gone.  `wrap`: in a narrow sheet (sideways, the
   ~220 px side column) its lines take two rows rather than lose their ends
   ("N..." for "Not met yet"). */
function Card({ kind, n, fresh, onOpen, wrap, big }) {
  const e = CODEX_ENTRIES[kind];
  const known = codexMet(n);
  const look = landLook(e.home);
  const line = wrap ? { lineHeight: 1.15, overflowWrap: 'anywhere' }
    : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.15 };
  /* ═══ v2.3.3687: ON A COMPUTER, A CARD THE COLUMN'S HEIGHT CAN HOLD ═══
     The owner: "Every menu needs to look like it fits the space."  The nine
     cards were sized for a phone's 191 px sheet, three to a 44 px row, and on
     a computer's column (the window's height) they filled its top fifth: the
     picture on top at 72 px, the words under it, three cards to a fifth of
     the window's height. */
  if (big) {
    return (
      <button onClick={() => onOpen(kind)} data-cx-card={kind} data-cx-known={known ? 1 : 0} data-cx-fresh={fresh ? 1 : 0}
        style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
          background: known ? COL.slot : COL.well, border: '1px solid ' + COL.border,
          borderTop: '3px solid ' + ((look && look.color) || COL.border), borderRadius: 10, padding: '10px 6px 8px',
          textAlign: 'center', minWidth: 0, minHeight: 'clamp(150px, 22vh, 210px)', fontFamily: 'inherit', color: COL.text, cursor: 'pointer', touchAction: 'manipulation' }}>
        <span style={{ position: 'relative', flex: 'none', width: 72, height: 72, display: 'grid', placeItems: 'center' }}>
          <PetPortrait pet={{ kind, stage: 1 }} size={72} shadow={!known} />
          {fresh ? <span style={{ position: 'absolute', top: -4, left: -8, padding: '0 4px', borderRadius: 999, background: '#2E7D6F', color: '#E9FFF8', fontSize: 9.5, fontWeight: 900, letterSpacing: '.05em', lineHeight: '13px' }}>{say(SAY, 'monsterCodex.cardNew')}</span> : null}
        </span>
        <span style={{ minWidth: 0, width: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span data-cx-card-name style={{ ...line, fontSize: 14, fontWeight: 800, color: known ? COL.text : COL.text2 }}>{known ? e.name : say(SAY, 'monsterCodex.unknownName')}</span>
          <span style={{ ...line, fontSize: 11.5, color: COL.muted }}>{landName(e.home)}</span>
          <span style={{ ...line, fontSize: 12, fontWeight: 800, color: known ? '#7EE0A8' : COL.muted, fontVariantNumeric: 'tabular-nums' }}>
            {known ? say(SAY, 'monsterCodex.cardKills', { n }) : say(SAY, 'monsterCodex.cardNotMet')}
          </span>
        </span>
      </button>
    );
  }
  return (
    <button onClick={() => onOpen(kind)} data-cx-card={kind} data-cx-known={known ? 1 : 0} data-cx-fresh={fresh ? 1 : 0}
      style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 5, background: known ? COL.slot : COL.well, border: '1px solid ' + COL.border,
        borderTop: '3px solid ' + ((look && look.color) || COL.border), borderRadius: 9, padding: '2px 4px 2px 2px',
        textAlign: 'left', minWidth: 0, minHeight: 44, fontFamily: 'inherit', color: COL.text, cursor: 'pointer', touchAction: 'manipulation' }}>
      <span style={{ position: 'relative', flex: 'none', width: 34, height: 34, display: 'grid', placeItems: 'center' }}>
        <PetPortrait pet={{ kind, stage: 1 }} size={34} shadow={!known} />
        {fresh ? <span style={{ position: 'absolute', top: -2, left: -1, padding: '0 3px', borderRadius: 999, background: '#2E7D6F', color: '#E9FFF8', fontSize: 8, fontWeight: 900, letterSpacing: '.05em', lineHeight: '11px' }}>{say(SAY, 'monsterCodex.cardNew')}</span> : null}
      </span>
      <span style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <span data-cx-card-name style={{ ...line, fontSize: 12, fontWeight: 800, color: known ? COL.text : COL.text2 }}>{known ? e.name : say(SAY, 'monsterCodex.unknownName')}</span>
        <span style={{ ...line, fontSize: 9.5, color: COL.muted }}>{landName(e.home)}</span>
        <span style={{ ...line, fontSize: 10.5, fontWeight: 800, color: known ? '#7EE0A8' : COL.muted, fontVariantNumeric: 'tabular-nums' }}>
          {known ? say(SAY, 'monsterCodex.cardKills', { n }) : say(SAY, 'monsterCodex.cardNotMet')}
        </span>
      </span>
    </button>
  );
}

/* ═══ THE HEADER: portrait, name, and its three badges ═══
   v2.3.3215 (the owner: "is there a way to display more data without needing
   to scroll down so much?"): 78 px -> 50.  Measured on the QA phone, a page's
   first look was ALL header -- "‹ All monsters", this, and the tabs ended 172
   px down a box 167 px tall, so not one line of its tab showed.  The picture
   goes 60 -> 44, the count rides the name's line, the badges a size down. */
/* v2.3.3972: the name went up into the pinned bar, beside the buttons (the
   owner: "Move the 'all monsters, drops, info, and locations' row of buttons
   to be in the same row it talks about the monster title ... that will give
   much more room on mobile to see more of the drop table"); here the
   portrait, the kills and the badges, one row shorter */
function Header({ kind, e, n, n2, elder }) {
  const el = CODEX_ELEMENTS[e.element];
  return (
    <div data-cx-header style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '0 2px 2px' }}>
      <Frame size={40} edge={GOLD_EDGE}><PetPortrait pet={{ kind, stage: elder ? 2 : 1 }} size={36} /></Frame>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div data-cx-kills style={{ fontSize: 11, color: COL.muted, fontVariantNumeric: 'tabular-nums' }}>
          {say(SAY, 'monsterCodex.pageKills', { n })}{n2 ? say(SAY, 'monsterCodex.pageKillsElder', { n: n2 }) : ''}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
          <Pill attr="level">{landLevelsText()}</Pill>
          {el ? <Pill attr="element">{el.name}<img src={el.icon} alt="" draggable={false} style={{ width: 14, height: 14, objectFit: 'contain' }} /></Pill> : null}
          <Pill attr="type">{e.type}</Pill>
        </div>
      </div>
    </div>
  );
}

/* ═══ v2.3.3215: THE TABS STAY AT THE TOP, AND THE WAY BACK RIDES WITH THEM ═══
   Scrolled down a long tab -- Info is ~900 px of story on a 190 px sheet --
   changing tab, or going back to the monsters, meant scrolling all the way up
   again.  So the bar is PINNED to the top of the sheet while you scroll
   (`position: sticky`, its own opaque ground so the table passes under it),
   and "‹ All monsters", which was a 40 px row of its own above the header,
   is its first button.  `reveal` keeps what a tap brings up just under it. */
const TABS = [['drops', say(SAY, 'monsterCodex.tabDrops')], ['info', say(SAY, 'monsterCodex.tabInfo')], ['locations', say(SAY, 'monsterCodex.tabLocations')]];
/* ═══ v2.3.3972: THE NAME AND THE BUTTONS ON ONE ROW ═══
   The owner: "Move the 'all monsters, drops, info, and locations' row of
   buttons to be in the same row it talks about the monster title (In this
   case 'Fire goblin') that will give much more room on mobile to see more of
   the drop table etc."  So the pinned bar is [‹][the name][Drops][Info]
   [Where] ("‹ All" where there is room): the name on the left, the buttons on the right, compact -- an
   icon and a short word each (TAB_SHORT), 40 px tall to tap -- and the
   header under it loses its name line.  Where the bar is narrow (a 320 px
   phone, the sideways column: under BACK_WORDS_MIN_VW, as v2.3.3481's rule)
   the buttons are their icons alone, the word in the aria-label and
   tooltip, so the name keeps ~60 px or more; a long name wraps to two lines
   in the bar's height rather than push the buttons off. */
const BACK_WORDS_MIN_VW = 350;
const TAB_SHORT = { drops: say(SAY, 'monsterCodex.tabDropsShort'), info: say(SAY, 'monsterCodex.tabInfoShort'), locations: say(SAY, 'monsterCodex.tabLocationsShort') };
const TAB_ICON = {
  drops: 'M5.6 2.4h4.8L9.2 4.7c2.5 1.2 4 3.6 4 6.1 0 1.9-1.6 2.7-5.2 2.7s-5.2-.8-5.2-2.7c0-2.5 1.5-4.9 4-6.1zM6.6 4.7h2.8',
  info: 'M8 1.8a6.2 6.2 0 1 0 0 12.4a6.2 6.2 0 1 0 0-12.4zM8 7.2v4.4M8 4.7v.2',
  locations: 'M8 14.4s-4.7-4.5-4.7-8a4.7 4.7 0 0 1 9.4 0c0 3.5-4.7 8-4.7 8zM8 4.6a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6z',
};
function TabIcon({ id }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <path d={TAB_ICON[id]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Tabs({ tab, setTab, onBack, name, compact }) {
  const words = compact || panelVw() >= BACK_WORDS_MIN_VW;
  const btn = { minHeight: 40, boxSizing: 'border-box', borderRadius: 9, fontFamily: 'inherit', fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, whiteSpace: 'nowrap' };
  return (
    <div data-cx-tabbar data-cx-tabwords={words ? 1 : 0} className="bt-cx-tabbar"
      style={{ position: 'sticky', top: -4, zIndex: 3, display: 'flex', alignItems: 'center', gap: 4,
        /* v2.3.3972: 40 px buttons in a bar no taller than the old 34 px
           ones' (41 px): a tapped tab's first rows stay in view under it */
        padding: '1px 0 0', margin: 0 }}>
      <button onClick={onBack} data-cx-back aria-label={say(SAY, 'monsterCodex.backLabel')} title={say(SAY, 'monsterCodex.backLabel')}
        style={{ ...btn, flex: 'none', minWidth: words ? 36 : 28, fontSize: 22, lineHeight: 1, padding: words ? '0 6px' : 0,
          border: '1px solid rgba(229,237,233,.18)', color: COL.accent, background: 'rgba(11,22,27,.45)' }}>
        ‹{words ? <span style={{ fontSize: 12.5 }}>{say(SAY, 'monsterCodex.backShort')}</span> : null}</button>
      <div data-cx-name style={{ minWidth: 0, flex: 1, fontSize: words ? 16 : 13, fontWeight: 900, lineHeight: 1.1, color: COL.text,
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', padding: '0 2px' }}>{name}</div>
      {TABS.map(([id, label]) => {
        const on = tab === id;
        return (
          <button key={id} onClick={() => setTab(id)} data-cx-tab={id} data-cx-on={on ? 1 : 0}
            aria-label={label} title={label}
            style={{ ...btn, flex: 'none', minWidth: words ? 0 : 32, padding: words ? '0 8px' : 0, fontSize: 12.5,
              border: '1px solid ' + (on ? COL.accent : 'rgba(229,237,233,.18)'), color: on ? COL.focus : COL.text,
              background: on ? 'linear-gradient(rgba(216,170,88,.30), rgba(216,170,88,.12))' : 'rgba(11,22,27,.45)',
              boxShadow: on ? 'inset 0 0 0 1px rgba(234,198,117,.25)' : 'none' }}>
            <TabIcon id={id} />{words ? <span>{TAB_SHORT[id]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ═══ DROPS: ITEM / TYPE / CHANCE ═══
   On a near-black panel of its own -- the owner: "The drops table needs a
   different background so the information can stand out more from the
   dashboard background. Maybe black?" -- the stage's own black (game.css
   bt-cx-stage), so the page's two wells match.  Then: "Make the codex section
   that has the table more readable with the background" -- so on that black:
     - every other row a shade lighter, no lines: the eye runs from a name
       across to its chance without slipping a row;
     - the headings on a band of their own, brighter;
     - names a size up and never cut short ("Fire Goblin Remnants" was
       "Fire Goblin Re..."): a long one takes two lines;
     - the type and the chance brighter and a size up;
     - the bar says HOW COMMON over the chance's powers of ten (`barWidth`):
       on a straight scale every drop rarer than the shard was the same
       sliver, so the bars said nothing; the number beside it is exact.
   v2.3.3209: and then: "Wrap text for the item name and increase the usable
   area for the bar size. Looks like the chance column reserves too much
   space" -- the chance column was 76 px for the one long chance, the random
   weapon's "0.05–0.24%", so every other number sat far from its bar.  It was
   one number wide (40 px; the ROLL column below took its place); the type column is its longest word's
   ("Currency"); and the name and the bar share the rest, the bar the bigger
   part (44 -> ~115 px on a 390 px phone), a long name taking two lines.
   And then: "Remove 'a random weapon' drop.  All drop chances should be a
   single value.  Also make the percentage bars out of 100%.  The 10% bar
   almost looks as long as the 100%" -- the random weapon is out of the game
   (data/codexDrops.js), every chance one number, and the bar the chance OUT
   OF 100% (`barWidth`; the powers-of-ten scale drew 10% at 77%), a drop
   rarer than a pixel's worth a 2 px nub so no bar reads "never".  And the
   owner's dice, "a 'roll-based system' where you see dice and number", each
   drop's own roll (their pick): the numbers of a kill's roll of 1 to 10,000
   that drop it (then `r.roll`, the top one), the rarest 1.  Then: "Actually 'roll'
   column with a number range and drop chance percentage in parentheses might
   be better" -- so the chance column is a ROLL column, its range ("1–1,000")
   over its chance in parentheses ("(10%)"), "Always" for an every-kill drop
   (nothing to roll), the dice in its heading; the bar stays the chance out of
   100%, and the range is the widest thing in the column (`ROLL_W`).
   And then: "Shouldn't these numbers not overlap each other? Getting a roll
   of 1 implies you'd get all the loot with 1, but it's really just the gold
   nugget. I think these should be number ranges" -- so the worker rolls ONCE
   a kill and each drop owns its own run of the numbers (server killroll.js,
   data/codexDrops.js `from`-`to`): "612–1,611" down to the nugget's "1", the
   numbers that drop nothing more said under the table.  Against a worker that
   rolls each drop on its own (`shared` false: no caps.killroll) the column
   still says 1 to each drop's own number.  The widest is a shard's
   "612–1,611": 64 px. */
const ROLL_W = 64;
const COLS = `26px minmax(0, 1fr) 52px minmax(0, 1.2fr) ${ROLL_W}px`;
const TABLE_BG = '#05090B';
const STRIPE = 'rgba(229,237,233,.055)';
const HEAD_BG = '#101A1F';
const DICE = '/icons/ui/bldg-gamble.webp';
/* a chance (0..1) as the bar's width: its share of 100%, to 0.01 */
function barWidth(p) {
  const x = Math.max(0, Math.min(1, Number(p) || 0));
  return Math.round(x * 10000) / 100;
}
const n0 = (n) => Number(n).toLocaleString('en-US');
/* the numbers of the roll that drop it: "612–1,611", "1"; null for an
   every-kill drop (v2.3.3209: its own run of them, data/codexDrops.js) */
const rollRange = (r) => (r && r.from ? codexRollText(r.from, r.to) : null);
/* the Gambling Den's two dice (the card's own picture), cut to the dice
   themselves: they stand at 50-206 x 90-216 of its 256 px */
function Dice({ h = 12 }) {
  const k = h / 126;
  return <span aria-hidden="true" style={{ display: 'inline-block', flex: 'none', width: Math.round(156 * k), height: h,
    backgroundImage: `url(${DICE})`, backgroundRepeat: 'no-repeat', backgroundSize: `${256 * k}px ${256 * k}px`,
    backgroundPosition: `${-50 * k}px ${-90 * k}px` }} />;
}
function DropsTab({ rows, sel, onPick, shared }) {
  const free = codexRollFreeFrom(rows, shared);
  /* ═══ v2.3.3481: SIDEWAYS, THE NAME GETS THE MIDDLE (the 2026-10-19 UI review) ═══
     In the side column (~190 px inside a row) the five tracks' fixed parts
     -- picture 26, type 52, roll 64 and the gaps -- left the name and the
     bar ~25 px between them: "Gold 5–18" wrapped a letter a line and
     "Snowman Remnants" stood as a tall column.  There, and only there (the
     grid's own `narrow` test), a row is three tracks: the picture, ONE
     middle cell -- the name over the type and the bar -- and the roll.  The
     name gets ~90 px (one or two lines), the stripes, the black panel, the
     bars out of 100% and the exact roll ranges are as before; upright and
     on a computer nothing changes. */
  const narrow = panelVw() < 300;
  const cols = narrow ? `26px minmax(0, 1fr) ${ROLL_W}px` : COLS;
  return (
    <div data-cx-drops={rows.length}>
      <div data-cx-drops-panel style={{ background: TABLE_BG, border: '1px solid rgba(229,237,233,.18)', borderRadius: 10, overflow: 'hidden',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,.04)' }}>
      <div data-cx-drops-head style={{ display: 'grid', gridTemplateColumns: cols, gap: 6, alignItems: 'center', padding: '4px 9px 3px', background: HEAD_BG,
        borderBottom: '1px solid rgba(229,237,233,.14)', ...SECTION, fontSize: 11, color: '#CBD5D2' }}>
        <span style={{ gridColumn: '1 / span 2' }}>{say(SAY, 'monsterCodex.dropsItemHead')}</span>
        {narrow ? null : <span>{say(SAY, 'monsterCodex.dropsTypeHead')}</span>}
        <span data-cx-roll-head style={{ gridColumn: narrow ? '3' : '4 / span 2', justifySelf: 'end', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Dice h={12} />{say(SAY, 'monsterCodex.dropsRollHead')}</span>
      </div>
      <div style={{ padding: 2 }}>
        {rows.map((r, i) => {
          const on = sel === r.id;
          const w = barWidth(r.chance);
          const name = (
            <span data-cx-name-cell style={{ minWidth: 0, fontSize: 13.5, fontWeight: 700, lineHeight: 1.1, color: r.color || COL.text, overflowWrap: 'anywhere' }}>
              {r.name}{r.amount ? <span style={{ color: '#B3BEBB', fontWeight: 600 }}> {r.amount}</span> : null}
            </span>
          );
          const type = <span data-cx-type style={{ fontSize: 12.5, color: '#CBD3D0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.type}</span>;
          const bar = (
            <span data-cx-bar-track style={{ height: 8, borderRadius: 4, background: 'rgba(229,237,233,.18)', overflow: 'hidden', ...(narrow ? { flex: 1, minWidth: 24 } : null) }}>
              <span data-cx-bar-fill style={{ display: 'block', width: w + '%', minWidth: w > 0 ? 2 : 0, height: '100%', borderRadius: 4, background: BAR }} />
            </span>
          );
          return (
            /* v2.3.3215: 42 -> 34 px a row, what the roll over its chance
               needs (a two-line name takes 36) -- the owner: "display more
               data without needing to scroll down so much" */
            <button key={r.id} onClick={() => onPick(r.id)} data-cx-drop={r.id} data-cx-sel={on ? 1 : 0} data-cx-who={r.who} data-cx-bar={w}
              style={{ display: 'grid', gridTemplateColumns: cols, gap: 6, alignItems: 'center', width: '100%', minHeight: 34, padding: '2px 6px',
                fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', touchAction: 'manipulation', color: COL.text, borderRadius: 7,
                background: on ? 'rgba(216,170,88,.16)' : i % 2 ? STRIPE : 'transparent',
                border: '1px solid ' + (on ? COL.accent : 'transparent') }}>
              <img src={r.icon} alt="" draggable={false} style={{ width: 26, height: 26, objectFit: 'contain' }} />
              {narrow ? (
                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {name}
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>{type}{bar}</span>
                </span>
              ) : <>{name}{type}{bar}</>}
              <span data-cx-roll-cell style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: 0, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                <span data-cx-roll={r.from ? r.from + '-' + r.to : 'always'} style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.1, color: '#FFFFFF' }}>{rollRange(r) || say(SAY, 'monsterCodex.dropsAlways')}</span>
                <span data-cx-pct style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.1, color: '#B3BEBB' }}>({r.pct})</span>
              </span>
            </button>
          );
        })}
      </div>
      </div>
      <div style={{ fontSize: 11.5, color: COL.text2, lineHeight: 1.35, margin: '6px 4px 0' }}>
        <div data-cx-dice-key={shared ? 'shared' : 'own'} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Dice h={13} />
          {shared
            ? <span>{sayPieces(SAY, 'monsterCodex.diceShared', { sides: n0(CODEX_ROLL_SIDES),
                free: free ? <React.Fragment key="free">{sayPieces(SAY, 'monsterCodex.diceFree', {
                  range: <span key="range" data-cx-free={free} style={{ whiteSpace: 'nowrap' }}>{n0(free)}–{n0(CODEX_ROLL_SIDES)}</span> })}</React.Fragment> : null })}</span>
            : <span>{say(SAY, 'monsterCodex.diceOwn', { sides: n0(CODEX_ROLL_SIDES) })}</span>}
        </div>
        <div style={{ marginTop: 2 }}>{say(SAY, 'monsterCodex.dropsHint')}</div>
      </div>
    </div>
  );
}

/* ═══ AN ITEM'S CARD (a tap on a drop) ═══ */
function GradeTile({ q, p, icon }) {
  const edge = q === 'normal' ? 'rgba(229,237,233,.32)' : q === 'godly' ? 'transparent' : QUALITY_COLOR[q];
  return (
    <div data-cx-grade={q} style={{ minWidth: 0, textAlign: 'center' }}>
      <div className={q === 'godly' ? 'ls-slot--godly' : undefined}
        style={{ position: 'relative', aspectRatio: '1 / 1', borderRadius: 9, border: '2px solid ' + edge, display: 'grid', placeItems: 'center',
          background: q === 'normal' ? 'linear-gradient(#1B2C32, #0F1C21)' : 'radial-gradient(circle at 50% 55%, ' + (q === 'godly' ? 'rgba(199,125,255,.20)' : (QUALITY_COLOR[q] || '#000') + '33') + ', #0F1C21 72%)' }}>
        <img src={icon} alt="" draggable={false} style={{ width: '70%', height: '70%', objectFit: 'contain' }} />
      </div>
      <div style={{ fontSize: 13, fontWeight: 900, marginTop: 5, color: COL.text, ...(qualityInk(q) || {}) }}>{QUALITY_LABEL[q]}</div>
      <div data-cx-grade-pct style={{ fontSize: 12, fontWeight: 800, marginTop: 1, fontVariantNumeric: 'tabular-nums', color: QUALITY_COLOR[q] || COL.text,
        ...(q === 'godly' ? { color: 'transparent', backgroundImage: QUALITY_PRISM, WebkitBackgroundClip: 'text', backgroundClip: 'text' } : {}) }}>{codexGradePercent(p)}</div>
    </div>
  );
}

function ItemCard({ kind, e, r, onClose }) {
  const el = CODEX_ELEMENTS[e.element];
  const tier = r.tier && RARITY_TIERS[r.tier];
  return (
    <div data-cx-item={r.id}
      style={{ position: 'relative', border: '1px solid ' + GOLD_EDGE, borderRadius: 12, padding: '10px 10px 10px', background: 'linear-gradient(#1A2B31, #13232A)' }}>
      <button onClick={onClose} data-cx-item-close aria-label={say(SAY, 'monsterCodex.itemClose')}
        data-esc="" data-key="Esc" data-key-at="hang"   /* v2.3.3407: Esc presses it (game/deskKeys.js) */
        style={{ position: 'absolute', top: 6, right: 6, width: 40, height: 40, borderRadius: 9, border: '1px solid rgba(229,237,233,.28)',
          background: 'rgba(11,22,27,.6)', color: COL.text, fontFamily: 'inherit', fontSize: 20, fontWeight: 700, cursor: 'pointer', touchAction: 'manipulation' }}>✕</button>
      <div style={{ display: 'flex', gap: 11, alignItems: 'center', paddingRight: 44 }}>
        <Frame size={70}><img src={r.icon} alt="" draggable={false} style={{ width: 56, height: 56, objectFit: 'contain' }} /></Frame>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.15, color: r.color || COL.text }}>{r.name}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 5, color: COL.text2 }}>
            <Glyph type={r.type} size={17} />
            <span style={{ fontSize: 14, color: COL.text }}>{r.type}</span>
            {tier ? (
              <span data-cx-tier={r.tier} style={{ marginLeft: 'auto', padding: '2px 10px', borderRadius: 7, border: '1px solid rgba(229,237,233,.32)',
                fontSize: 12.5, fontWeight: 800, color: COL.text, background: 'rgba(11,22,27,.55)' }}>{tier.label}</span>
            ) : null}
          </div>
        </div>
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.45, color: COL.text, margin: '10px 0 0', paddingBottom: 9, borderBottom: '1px solid ' + COL.divider }}>{r.desc}</div>

      <div data-cx-found style={{ padding: '8px 0 9px', borderBottom: '1px solid ' + COL.divider }}>
        <div style={SECTION}>{say(SAY, 'monsterCodex.itemFoundFrom')}</div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', marginTop: 6 }}>
          <Frame size={44}><PetPortrait pet={{ kind, stage: 1 }} size={40} /></Frame>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: COL.text }}>{e.name}</div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontSize: 12.5, color: COL.text2, marginTop: 2 }}>
              <span>{landLevelsText()}</span><span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{el ? el.name : ''}{el ? <img src={el.icon} alt="" draggable={false} style={{ width: 14, height: 14, objectFit: 'contain' }} /> : null}</span>
              <span>•</span><span>{e.type}</span>
            </div>
          </div>
        </div>
      </div>

      <div style={{ padding: '8px 0 9px', borderBottom: r.graded ? '1px solid ' + COL.divider : 'none' }}>
        <div style={SECTION}>{say(SAY, 'monsterCodex.itemBaseChance')}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 5 }}>
          <img src="/icons/ui/bldg-gamble.webp" alt="" draggable={false} style={{ width: 40, height: 40, objectFit: 'contain', flex: 'none' }} />
          <div data-cx-base style={{ fontSize: 28, fontWeight: 900, color: COL.text, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{r.pct}</div>
          <div style={{ fontSize: 12, lineHeight: 1.35, color: COL.text2, minWidth: 0 }}>
            {say(SAY, 'monsterCodex.itemChanceNote')}<br /><span style={{ color: COL.muted }}>{r.chanceNote}</span>
            {/* v2.3.3209: its dice, as the table shows them */}
            {r.from ? <><br /><span data-cx-card-roll={r.from + '-' + r.to} style={{ color: COL.muted }}>
              {say(SAY, 'monsterCodex.itemRoll', { range: rollRange(r), sides: n0(CODEX_ROLL_SIDES) })}</span></> : null}
          </div>
        </div>
      </div>

      {r.graded ? (
        <div data-cx-rarity style={{ padding: '8px 0 4px' }}>
          <div style={SECTION}>{say(SAY, 'monsterCodex.itemRarity')} <span style={{ letterSpacing: 0, textTransform: 'none', fontWeight: 600, color: COL.muted }}>{say(SAY, 'monsterCodex.itemRarityNote')}</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7, marginTop: 7 }}>
            {codexGrades().map((g) => <GradeTile key={g.q} q={g.q} p={g.p} icon={r.icon} />)}
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: 8, marginTop: 9, padding: '8px 9px', borderRadius: 9, border: '1px solid rgba(229,237,233,.14)', background: 'rgba(11,22,27,.4)' }}>
        <InfoMark />
        <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, lineHeight: 1.45, color: COL.text2 }}>
          {r.info.map((t, i) => <li key={i} style={{ marginTop: i ? 3 : 0 }}>{t}</li>)}
        </ul>
      </div>
    </div>
  );
}

/* ═══ v2.3.3215: THE STAGE, AS BIG AS FITS UNDER THE PINNED TABS ═══
   With the tab bar pinned to the sheet's top (`Tabs`), Info's 150 px stage
   no longer fits under it on a phone's sheet (~190 px, the bar ~46), and the
   tap on Info is meant to show ALL of it (mp-codex).  So the stage is drawn
   smaller to fit -- one CSS scale of the whole thing (its strips, its
   numbers, its frame), so nothing inside it moves against anything else --
   never bigger than it was, and never wider than the sheet: sideways the
   sheet is ~205 px and the 300 px stage was simply cut off.  STAGE_IN_FADE:
   the lower part of the ground strip may sit under the sheet's 18 px bottom
   fade (panelStyle); the feet stand on its top edge, 16 px up, clear of it. */
const STAGE_W = 300, STAGE_HT = 150, STAGE_IN_FADE = 10, STAGE_MIN = 0.6;
function StageFit({ children }) {
  const ref = useRef(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      const box = el ? scrollBox(el) : null;
      if (!el || !box) return;
      /* a tap on Info puts the stage's top just under the pinned bar
         (`reveal` with the bar's inset), and its foot may reach STAGE_IN_FADE
         into the fade: what is left between the two, a pixel spare */
      const room = box.clientHeight - barInset(el.closest('[data-cx-page]')) - (FADE - STAGE_IN_FADE) - 1;
      const wide = el.parentElement ? el.parentElement.clientWidth : STAGE_W;
      const next = Math.max(STAGE_MIN, Math.min(1, room / STAGE_HT, wide / STAGE_W));
      setK((cur) => (Math.abs(cur - next) > 0.005 ? next : cur));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div ref={ref} data-cx-stage-fit={k.toFixed(3)}
      style={{ position: 'relative', width: Math.round(STAGE_W * k), height: Math.round(STAGE_HT * k), margin: '0 auto' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: STAGE_W, height: STAGE_HT, transformOrigin: '0 0', transform: k < 1 ? `scale(${k})` : 'none' }}>
        {children}
      </div>
    </div>
  );
}

/* ═══ INFO: its stage, and everything it does ═══ */
function Fact({ fact, title, children, gold }) {
  return (
    <div data-cx-fact={fact} data-cx-open={1}
      style={{ background: COL.raised, border: '1px solid ' + (gold ? 'rgba(234,198,117,.35)' : COL.border), borderRadius: 10, padding: '6px 9px', marginTop: 6 }}>
      <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.10em', textTransform: 'uppercase', color: gold ? '#EAC675' : COL.accent, marginBottom: 2 }}>{title}</div>
      {children}
    </div>
  );
}
function InfoTab({ kind, e, S, elder, setElder }) {
  const look = landLook(e.home);
  const el = CODEX_ELEMENTS[e.element];
  return (
    <div data-cx-info={kind}>
      <StageFit><CodexStage kind={kind} facts={codexFactsAt(CODEX_OPEN_AT)} elder={elder} S={S} /></StageFit>
      {e.elder && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, margin: '6px 2px 0' }}>
          {[[false, e.name], [true, e.elder.name]].map(([on, nm]) => (
            <button key={String(on)} onClick={() => setElder(on)} data-cx-elder-toggle={on ? 1 : 0}
              style={{ minHeight: 30, padding: '0 10px', borderRadius: 999, border: '1px solid ' + (elder === on ? COL.accent : COL.border),
                background: elder === on ? COL.accentFill : 'transparent', color: elder === on ? COL.accent : COL.text2,
                fontFamily: 'inherit', fontSize: 12, fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation' }}>{nm}</button>
          ))}
        </div>
      )}
      <Fact fact="page" title={say(SAY, 'monsterCodex.factWhat')}>
        <div style={{ fontSize: 13, lineHeight: 1.4, color: COL.text }}>{e.what}</div>
      </Fact>
      <Fact fact="element" title={say(SAY, 'monsterCodex.factElement', { name: el ? el.name : '' })}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          {el ? <img src={el.icon} alt="" draggable={false} style={{ width: 30, height: 30, objectFit: 'contain', flex: 'none' }} /> : null}
          <div style={{ fontSize: 13, lineHeight: 1.4, color: COL.text }}>
            <b style={{ color: (look && look.color) || COL.text }}>{el ? el.status : ''}.</b> {el ? el.effect : ''}
            <div style={{ fontSize: 11.5, color: COL.text2, marginTop: 3 }}>{say(SAY, 'monsterCodex.factPet', { land: landName(e.home) })}</div>
          </div>
        </div>
      </Fact>
      <Fact fact="special" title={say(SAY, 'monsterCodex.factSpecial', { name: e.special.name })}>
        <div style={{ fontSize: 13, lineHeight: 1.4, color: COL.text }}>{e.special.text}</div>
        <div style={{ fontSize: 12, lineHeight: 1.35, color: '#B9E4C9', marginTop: 4 }}><b>{say(SAY, 'monsterCodex.factTip')}</b> {e.special.tip}</div>
      </Fact>
      <Fact fact="story" title={say(SAY, 'monsterCodex.factStory')}>
        {e.story.map((para, i) => <p key={i} style={{ fontSize: 13, lineHeight: 1.45, color: COL.text, margin: i ? '5px 0 0' : 0 }}>{para}</p>)}
      </Fact>
      {e.elder && (
        <Fact fact="elder" title={say(SAY, 'monsterCodex.factElder', { name: e.elder.name })} gold>
          <div style={{ fontSize: 13, lineHeight: 1.4, color: COL.text }}>{e.elder.text}</div>
        </Fact>
      )}
    </div>
  );
}

/* ═══ LOCATIONS: where it lives, and the way there ═══ */
function LocRow({ attr, icon, title, children }) {
  return (
    <div data-cx-loc={attr} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 4px', borderBottom: '1px solid ' + COL.divider }}>
      <div style={{ width: 30, flex: 'none', display: 'grid', placeItems: 'center' }}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ ...SECTION, fontSize: 10.5 }}>{title}</div>
        <div style={{ fontSize: 13, lineHeight: 1.4, color: COL.text, marginTop: 1 }}>{children}</div>
      </div>
    </div>
  );
}
function LocationsTab({ kind, e }) {
  const look = landLook(e.home);
  const bands = stageBands();
  const road = wayThere(e.home);
  return (
    <div data-cx-locations={kind}>
      <LocRow attr="land" title={say(SAY, 'monsterCodex.locLand')}
        icon={look && look.icon ? <img src={look.icon} alt="" draggable={false} style={{ width: 28, height: 28, objectFit: 'contain' }} /> : null}>
        {sayPieces(SAY, 'monsterCodex.locLandText', {
          land: <b key="land" style={{ color: (look && look.color) || COL.text }}>{landName(e.home)}</b>, levels: landLevelsText() })}
      </LocRow>
      <LocRow attr="levels" title={say(SAY, 'monsterCodex.locFirst')} icon={<Frame size={30}><PetPortrait pet={{ kind, stage: 1 }} size={28} /></Frame>}>
        {say(SAY, 'monsterCodex.locFirstText', { name: e.name, levels: oneLevels(bands.first) })}
      </LocRow>
      {bands.elder && e.elder ? (
        <LocRow attr="elder" title={say(SAY, 'monsterCodex.locElder')} icon={<Frame size={30} edge="rgba(234,198,117,.5)"><PetPortrait pet={{ kind, stage: 2 }} size={28} /></Frame>}>
          {say(SAY, 'monsterCodex.locElderText', { name: e.elder.name, levels: oneLevels(bands.elder) })}
        </LocRow>
      ) : null}
      {road ? (
        <LocRow attr="road" title={say(SAY, 'monsterCodex.locRoad')} icon={<span style={{ color: COL.accent }}><Glyph type="Road" size={24} /></span>}>
          {road}
        </LocRow>
      ) : null}
      {e.dungeon ? (
        <LocRow attr="dungeon" title={say(SAY, 'monsterCodex.locDungeon')} icon={<span style={{ color: COL.accent }}><Glyph type="Weapon" size={24} /></span>}>
          {say(SAY, 'monsterCodex.locDungeonText', { dungeon: e.dungeon.charAt(0).toUpperCase() + e.dungeon.slice(1), land: landName(e.home), levels: oneLevels(e.dungeonLevels) })}
        </LocRow>
      ) : null}
    </div>
  );
}

/* v2.3.7243: the dashboard's detailed table uses the same four-row pager
   as the collection and the same kill-roll/shard rules as the long view.
   The exact roll interval, grades and description remain on the item card. */
function DashboardDrops({ rows, page, turn, sel, onPick, n, n2 }) {
  const p = chipPage(rows, page);
  return (
    <div className="bt-drop-sheet" data-cx-drops={rows.length}>
      <div data-cx-drops-head="">
        <span>{say(SAY, 'monsterCodex.dropsItemHead')}</span>
        <span>{say(SAY, 'monsterCodex.dropsTypeHead')}</span>
        <span>{say(SAY, 'monsterCodex.chance')}</span>
      </div>
      <div className="bt-drop-rows">
        {p.slots.map((r) => r ? (
          <button type="button" key={r.id} onClick={() => onPick(r.id)} data-cx-drop={r.id}
            data-cx-sel={sel === r.id ? 1 : 0} data-cx-who={r.who}>
            <span data-cx-name-cell="">
              <img src={r.icon} alt="" draggable={false} />
              <span>{r.name}{r.amount ? <small>{' '}{r.amount}</small> : null}</span>
            </span>
            <span data-cx-type="">{r.type}</span>
            <b data-cx-pct="" data-cx-roll={r.from ? r.from + '-' + r.to : 'always'}>{r.pct}</b>
          </button>
        ) : null)}
      </div>
      <div className="bt-drop-foot">
        <span>{say(SAY, 'monsterCodex.pageKills', { n })}{n2 ? say(SAY, 'monsterCodex.pageKillsElder', { n: n2 }) : ''}</span>
        {p.pages > 1 ? (
          <div data-cx-drop-page={p.page + 1}>
            <button type="button" aria-label={say(GRID, 'codexGrid.prevPage')} disabled={!p.page}
              onClick={() => turn(stepPage(p.page, -1, p.pages))}>{'‹'}</button>
            <b>{pagerWords(p)}</b>
            <button type="button" aria-label={say(GRID, 'codexGrid.nextPage')} disabled={p.page >= p.pages - 1}
              onClick={() => turn(stepPage(p.page, 1, p.pages))}>{'›'}</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Page({ kind, S, onBack, compact }) {
  const [dropPage, setDropPage] = useState(0);
  const e = CODEX_ENTRIES[kind];
  const [n, n2] = codexCounts(S, kind);
  const [elder, setElder] = useState(false);
  const [tab, setTab] = useState('drops');
  const [tabTap, setTabTap] = useState(0);    /* every tap on a tab, the open one's too */
  const [sel, setSel] = useState(null);       /* the drop row last tapped */
  const [card, setCard] = useState(null);     /* ...whose card is open */
  const root = useRef(null);
  const body = useRef(null);
  useEffect(() => { codexSeen(S, kind); }, [kind]);
  /* the page opens at its top, a card too (it takes the list's place); its
     X brings the list back with the row it came from in view */
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const row = !card && sel ? el.querySelector(`[data-cx-drop="${sel}"]`) : null;
    if (row) reveal(row, 'near', barInset(el));
    else reveal(el, 'top');
  }, [card]);
  /* a tap on a tab shows what it opened, at the top of the sheet -- just
     under the pinned tab bar (v2.3.3215) */
  useLayoutEffect(() => { if (tabTap && body.current) reveal(body.current, 'top', barInset(root.current)); }, [tabTap]);
  const known = codexMet(n);
  const shared = killRollLive(S);   /* v2.3.3209: one roll a kill, each drop its own numbers */
  /* v2.3.3516: no raw gem off a kill where shards are cracked for them
     (caps.shardcrack, the gem plan's decision 1): no row, the shard lower */
  const crack = !!(S && S._serverCaps && S._serverCaps.shardcrack);
  const rows = known ? (codexDropsFor(kind, { shared, crack }) || []) : [];
  const open = card ? rows.find((r) => r.id === card) : null;
  const paged = compact && known && !open && tab === 'drops';
  const pickDrop = (id) => { setSel(id); setCard(id); };
  return (
    <div ref={root} className={paged ? 'bt-drop-page' : undefined} data-cx-page={kind} data-cx-kills={n} data-cx-tabbed={known ? tab : ''}>
      {/* v2.3.3215: a known page's way back is the tab bar's first button
         (`Tabs`, pinned while you scroll); a page not yet open has no tabs,
         so it keeps its own */}
      {!known ? (
        <button onClick={onBack} data-cx-back style={{ minHeight: 40, padding: '0 10px 0 4px', background: 'transparent', border: 'none', color: COL.accent,
          fontFamily: 'inherit', fontSize: 13, fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation' }}>{say(SAY, 'monsterCodex.backButton')}</button>
      ) : null}
      {!known ? (
        <div style={{ textAlign: 'center', padding: '10px 0 4px' }}>
          <div style={{ display: 'grid', placeItems: 'center' }}><PetPortrait pet={{ kind, stage: 1 }} size={96} shadow /></div>
          <div data-cx-name style={{ fontSize: 18, fontWeight: 900, color: COL.text2, marginTop: 6 }}>{say(SAY, 'monsterCodex.unknownName')}</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: COL.text2, marginTop: 6 }}>{say(SAY, 'monsterCodex.lockedHint')}</div>
          <div style={{ fontSize: 12, color: COL.muted, marginTop: 3 }}>{say(SAY, 'monsterCodex.lockedHome', { land: landName(e.home) })}</div>
        </div>
      ) : open ? (
        <ItemCard kind={kind} e={e} r={open} onClose={() => setCard(null)} />
      ) : (
        <>
          {/* v2.3.3972: the bar, with the name, first; the header under it */}
          <Tabs compact={compact} tab={tab} setTab={(id) => { setTab(id); setTabTap((v) => v + 1); }} onBack={onBack}
            name={elder && e.elder ? e.elder.name : e.name} />
          {paged ? null : <Header kind={kind} e={e} n={n} n2={n2} elder={elder} />}
          <div ref={body} className={paged ? 'bt-drop-body' : undefined}>
            {paged ? <DashboardDrops rows={rows} page={dropPage} turn={setDropPage} sel={sel} onPick={pickDrop} n={n} n2={n2} />
              : tab === 'drops' ? <DropsTab rows={rows} sel={sel} shared={shared} onPick={pickDrop} />
              : tab === 'info' ? <InfoTab kind={kind} e={e} S={S} elder={elder} setElder={setElder} />
                : <LocationsTab kind={kind} e={e} />}
          </div>
        </>
      )}
    </div>
  );
}

/* `open` / `setOpen`: the page open, held by EncyclopediaPanel, which puts
   the Codex's own tabs away in the same render while one is */
export function MonsterCodex({ open = null, setOpen = () => {}, compact = false } = {}) {
  const [, force] = useState(0);
  const grid = useRef(null);
  const from = useRef(null);
  /* back on the monsters, the card you came from is in view */
  useLayoutEffect(() => {
    if (open) { from.current = open; return; }
    const c = from.current && grid.current ? grid.current.querySelector(`[data-cx-card="${from.current}"]`) : null;
    if (c) reveal(c, 'near');
  }, [open]);
  useEffect(() => {
    let rev = -1;
    const id = setInterval(() => {
      const c = getState()._codex;
      const r = c ? c.rev : -1;
      if (r !== rev) { rev = r; force((v) => v + 1); }
    }, 500);
    return () => clearInterval(id);
  }, []);
  const S = getState();
  const c = S._codex;
  if (open) return <Page key={open} compact={compact} kind={open} S={S} onBack={() => setOpen(null)} />;
  const rows = CODEX_KINDS.map((k) => ({ k, counts: codexCounts(S, k), fresh: codexFresh(S, k).length > 0 }));
  const met = rows.filter((r) => codexMet(r.counts[0])).length;
  const narrow = panelVw() < 300;
  const big = deskWideActive();   /* v2.3.3687: a computer's column (Card's note) */
  return (
    <div ref={grid} data-cx-grid={met} data-cx-narrow={narrow ? 1 : 0} data-cx-big={big ? 1 : 0}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', margin: '1px 2px 4px' }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.10em', textTransform: 'uppercase', color: COL.muted }}>{say(SAY, 'monsterCodex.listTitle')}</div>{/* v2.3.3552: never "Wheel" to a player */}
        <div style={{ fontSize: 11, color: COL.text2, fontVariantNumeric: 'tabular-nums' }}>{say(SAY, 'monsterCodex.listMet', { met, total: CODEX_KINDS.length })}</div>
      </div>
      {!(c && c.known) && !codexLive(S) ? (
        <div data-cx-note="old" style={{ fontSize: 12, color: COL.muted, margin: '0 2px 8px' }}>{say(SAY, 'monsterCodex.noteOld')}</div>
      ) : null}
      {c && c.unavailable ? (
        <div data-cx-note="unavailable" style={{ fontSize: 12, color: COL.muted, margin: '0 2px 8px' }}>{say(SAY, 'monsterCodex.noteUnavailable')}</div>
      ) : null}
      {/* v2.3.3215: three across, all nine on a phone's sheet at once; two
         across in a narrow one, their words wrapping (sideways) */}
      <div style={{ display: 'grid', gridTemplateColumns: narrow ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))', gap: big ? 8 : 4 }}>
        {rows.map((r) => <Card key={r.k} kind={r.k} n={r.counts[0]} fresh={r.fresh} onOpen={setOpen} wrap={narrow} big={big} />)}
      </div>
      <div style={{ fontSize: big ? 12.5 : 11, color: COL.muted, lineHeight: 1.4, marginTop: big ? 12 : 8 }}>
        {say(SAY, 'monsterCodex.listHint')}
      </div>
    </div>
  );
}

export default MonsterCodex;
