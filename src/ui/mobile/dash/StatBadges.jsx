/* ═══ v2.3.6935: ELO, ATK AND DEF AS PICTURE BADGES INSIDE THE BRO'S PREVIEW (card OG part 15) ═══
 *
 * The owner, 2026-12-01: "Change 3 primary combat stats to icons within bro
 * preview."  So the text rows over the bro (v2.3.6933) become three small
 * badges set ON the preview, a trading card's corners: ELO top left (the
 * Ranks trophy, the bottom bar's own picture), ATK bottom left (the hero
 * sheet's blade), DEF bottom right (the Defense shield) -- the bro stands
 * between them, readable.  Each badge is its picture and its number on a dark
 * glass chip edged in its colour (ELO the lantern gold, ATK the attack disc's
 * ember, DEF the Info blue: the colours v2.3.6933 gave them).  No new art.
 *
 * On your own Info, ATK and DEF are buttons: a tap lights what feeds it
 * (src/game/statTap.js), a second tap puts it out.  A player you inspect gets
 * the same three, read-only, with their best style's weapon picture by ELO.
 * The lit row of points (LitPoints) stands where the three weapon chips stood
 * under the bro while a badge is lit.  Inline styles, as the Gear tab. */
import React from 'react';
import { COL } from './common.js';
import { HERO_PILL_ICON } from '../sheet/heroStatPills.js';
import { PROG3_ATK_META, PROG3_BODY_META } from '../../../data/prog3.js';
import { sheetNum } from '@/game/sheetDraw.js';
import { feedPointsTotal } from '@/game/statTap.js';
import { SAY as SHEET } from '@/data/say/sheetDraw.js';
import { say } from '@/game/say.js';
import { SAY as SIDE_SAY } from '@/data/say/sidePanels.js';   /* v2.3.7117: the side panel's rows (card OG part 43) */

const FONT = 11;   /* the owner's floor for anything in the card */
/* the pictures: already on the page (the bottom bar's Ranks trophy; the hero sheet's blade and shield) */
export const STAT_BADGE_ICON = Object.freeze({
  elo: '/icons/ui/panel-leaderboard.webp?v=2.3.1224',
  atk: HERO_PILL_ICON.damage,
  def: HERO_PILL_ICON.def,
});
const TONE = Object.freeze({
  elo: COL.accent,
  atk: '#C98551',   /* the attack disc's ember (#9A643B), lifted to read on glass */
  def: '#5D93D2',   /* Lantern Slate's Info blue */
});
const LIT = '#FFD66B';
const PLACE = Object.freeze({
  elo: { top: 2, left: 2 },
  atk: { bottom: 2, left: 2 },
  def: { bottom: 2, right: 2 },
});
const BADGE_H = 20;

function Badge({ kind, n, onTap, lit, aria, extra, inline }) {
  const tone = TONE[kind];
  const style = {
    ...(inline ? { position: 'relative', flex: '0 1 auto', minWidth: 0, overflow: 'hidden' } : { position: 'absolute', ...PLACE[kind], zIndex: 2 }), height: BADGE_H, boxSizing: 'border-box', padding: '0 4px 0 2px',
    display: 'flex', alignItems: 'center', gap: 2, borderRadius: 7, margin: 0,
    background: 'rgba(10, 14, 18, 0.74)', border: `${lit ? 2 : 1}px solid ${lit ? LIT : tone}`,
    boxShadow: lit ? `0 0 8px 1px rgba(255, 214, 107, 0.75)` : '0 1px 2px rgba(0, 0, 0, 0.6)',
    color: COL.text, fontSize: FONT, fontWeight: 900, lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
    touchAction: 'manipulation',
  };
  const body = (
    <>
      <img src={STAT_BADGE_ICON[kind]} alt="" draggable={false} style={{ flex: 'none', width: 15, height: 15, objectFit: 'contain', pointerEvents: 'none' }} />
      {extra}
      <span>{sheetNum(n)}</span>
    </>
  );
  const data = { 'data-stat-badge': kind, 'data-n': n, 'data-lit': lit ? '1' : undefined };
  if (!onTap) return <span {...data} role="img" aria-label={aria} style={style}>{body}</span>;
  return (
    <button type="button" {...data} aria-pressed={!!lit} aria-label={aria}
      onClick={(e) => { e.stopPropagation(); onTap(kind); }}
      style={{ ...style, cursor: 'pointer', font: 'inherit', fontSize: FONT, fontWeight: 900, color: COL.text }}>
      {body}
    </button>
  );
}

/**
 * The bro's preview with the three badges on it.
 *   row      sheetDraw's row ({ style, cat, elo, atk, def }); null: the preview alone
 *   figure   the preview (an element exactly bw x bh)
 *   onTap    (kind) => ... for ATK and DEF (your own); none: read-only (a player you inspect)
 *   lit      'atk' | 'def' | null
 *   styleIcon  a small picture by ELO (the weapon of a peer's best style), or none
 *   weapon     that weapon's word (spoken)
 */
export function StatBadges({ row, figure, bw, bh, onTap, lit, styleIcon, weapon, inline }) {
  if (!row) return figure || null;
  const extra = styleIcon ? <img src={styleIcon} alt="" draggable={false} style={{ flex: 'none', width: 13, height: 13, objectFit: 'contain', pointerEvents: 'none' }} /> : null;
  const aria = (kind, n) => (onTap ? say(SHEET, kind === 'atk' ? 'sheetDraw.atkAria' : 'sheetDraw.defAria', { n: sheetNum(n) })
    : say(SHEET, kind === 'atk' ? 'sheetDraw.atk' : 'sheetDraw.def') + ' ' + sheetNum(n));
  const three = [
    <Badge key="elo" kind="elo" n={row.elo} extra={extra} inline={inline}
      aria={weapon ? say(SHEET, 'sheetDraw.peerAria', { weapon, elo: sheetNum(row.elo), atk: sheetNum(row.atk), def: sheetNum(row.def) }) : say(SHEET, 'sheetDraw.eloAria', { n: sheetNum(row.elo) })} />,
    <Badge key="atk" kind="atk" n={row.atk} onTap={onTap} lit={lit === 'atk'} inline={inline} aria={aria('atk', row.atk)} />,
    <Badge key="def" kind="def" n={row.def} onTap={onTap} lit={lit === 'def'} inline={inline} aria={aria('def', row.def)} />,
  ];
  /* sideways the preview is a sliver beside the chips: the three stand in a row beside it instead (inline) */
  if (inline) return <div data-stat-badges={row.style} data-inline="1" style={{ flex: 'none', display: 'flex', gap: 3, minWidth: 0, height: BADGE_H }}>{three}</div>;
  return (
    <div data-stat-badges={row.style} style={{ position: 'relative', flex: 'none', width: bw, height: bh }}>
      {figure}
      {three}
    </div>
  );
}

/* ═══ v2.3.7113: THE THREE AS A COLUMN BESIDE THE BRO (the owner's mockup, 2026-12-08; src/game/midCard.js) ═══
 * The owner: "Change layout of middle lane to match this mockup".  Upright on Info the three stand in a
 * column at the card's left, the bro at their right: "ELO" in small capitals and the number, the blade and
 * its number, the shield and its number, each number large (`font`, midCardFont: 14 px on a 390 phone),
 * plain on the card (no glass chip).  ATK and DEF stay buttons: a tap lights what feeds them, a lit one
 * wears the gold ring.  The same data hooks as the badges (`data-stat-badges`, `data-stat-badge`, `data-n`,
 * `data-lit`), so statTap's "a tap elsewhere puts it out" and the tests read them alike; `data-stat-column`
 * marks the column.  `?midcard=0`: the badges on the bro, as before. */
function ColRow({ kind, n, onTap, lit, aria, font }) {
  const style = {
    position: 'relative', flex: 'none', display: 'flex', alignItems: 'center', gap: 3, minWidth: 0, margin: 0,
    padding: '1px 1px', borderRadius: 6, boxSizing: 'border-box', background: lit ? 'rgba(255, 214, 107, 0.12)' : 'transparent',
    border: `1px solid ${lit ? LIT : 'transparent'}`, boxShadow: lit ? '0 0 8px 1px rgba(255, 214, 107, 0.55)' : 'none',
    color: COL.text, fontSize: font, fontWeight: 900, lineHeight: 1.1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
    touchAction: 'manipulation',
  };
  const lead = kind === 'elo'
    ? <span style={{ flex: 'none', fontSize: FONT, fontWeight: 800, letterSpacing: '.04em', color: COL.muted }}>ELO</span>
    : <img src={STAT_BADGE_ICON[kind]} alt="" draggable={false} style={{ flex: 'none', width: font + 1, height: font + 1, objectFit: 'contain', pointerEvents: 'none' }} />;
  const body = <>{lead}<span>{sheetNum(n)}</span></>;
  const data = { 'data-stat-badge': kind, 'data-n': n, 'data-lit': lit ? '1' : undefined };
  if (!onTap) return <span {...data} role="img" aria-label={aria} style={style}>{body}</span>;
  return (
    <button type="button" {...data} aria-pressed={!!lit} aria-label={aria}
      onClick={(e) => { e.stopPropagation(); onTap(kind); }}
      style={{ ...style, cursor: 'pointer', font: 'inherit', fontSize: font, fontWeight: 900, color: COL.text }}>
      {body}
    </button>
  );
}

/**
 * The three as a column (upright Info, the owner's mockup).
 *   row    sheetDraw's row ({ style, cat, elo, atk, def })
 *   w, h   the column's box (midCardBox's col and top)
 *   font   the numbers' size (midCardBox's font)
 *   onTap  (kind) => ... for ATK and DEF; lit 'atk' | 'def' | null
 */
export function StatColumn({ row, w, h, font, onTap, lit }) {
  if (!row) return null;
  const aria = (kind, n) => say(SHEET, kind === 'atk' ? 'sheetDraw.atkAria' : 'sheetDraw.defAria', { n: sheetNum(n) });
  return (
    <div data-stat-badges={row.style} data-stat-column="1" style={{
      flex: 'none', width: w, height: h, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 6,
    }}>
      <ColRow kind="elo" n={row.elo} font={font} aria={say(SHEET, 'sheetDraw.eloAria', { n: sheetNum(row.elo) })} />
      <ColRow kind="atk" n={row.atk} font={font} onTap={onTap} lit={lit === 'atk'} aria={aria('atk', row.atk)} />
      <ColRow kind="def" n={row.def} font={font} onTap={onTap} lit={lit === 'def'} aria={aria('def', row.def)} />
    </div>
  );
}

/* ═══ v2.3.7116: THE THREE AS THE SHOWCASE'S LEFT COLUMN (card OG part 42; src/game/broShow.js) ═══
 * The owner, 2026-12-11, with ChatGPT's pair of mockups: "I also like this addition; on the left. Putting elo,
 * attack, and def on the left hand side."  Each is its word over its number, large and cream: ELO (steel), ATK
 * (ember), DEF (sky), spread down the bro's stage at his left.  ATK and DEF stay buttons (a tap lights what feeds
 * them, a lit one wears the gold ring); the badges' hooks kept (`data-stat-badges`, `data-stat-badge`, `data-n`,
 * `data-lit`, `data-stat-column`). */
const STACK_TONE = Object.freeze({ elo: '#B4C6DA', atk: '#F2A56E', def: '#8CC8F2' });
const STACK_WORD = Object.freeze({ elo: 'ELO', atk: 'ATK', def: 'DEF' });
function StackRow({ kind, n, onTap, lit, aria, font, compact }) {
  const style = {
    position: 'relative', flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0, margin: 0,
    padding: '1px 1px', borderRadius: 7, boxSizing: 'border-box', width: '100%',
    background: lit ? 'rgba(255, 214, 107, 0.12)' : 'transparent', border: `1px solid ${lit ? LIT : 'transparent'}`,
    boxShadow: lit ? '0 0 8px 1px rgba(255, 214, 107, 0.55)' : 'none',
    color: '#F3EBD8', lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', touchAction: 'manipulation',
    /* On the shortest upright card, reclaim four pixels per stat to
       keep Defense clear of the sword while retaining the 11 px type. */
    ...(compact && { padding: '0 1px', borderBlockWidth: 0, lineHeight: 1 }),
  };
  const body = (
    <>
      <span style={{ fontSize: FONT, fontWeight: 900, letterSpacing: '.04em', color: STACK_TONE[kind], lineHeight: compact ? 1 : 1.15, textShadow: '0 1px 2px rgba(0, 0, 0, 0.7)' }}>{STACK_WORD[kind]}</span>
      <span style={{ fontSize: font, fontWeight: 900, lineHeight: 1.05, textShadow: '0 1px 2px rgba(0, 0, 0, 0.75)' }}>{sheetNum(n)}</span>
    </>
  );
  const data = { 'data-stat-badge': kind, 'data-n': n, 'data-lit': lit ? '1' : undefined };
  if (!onTap) return <span {...data} role="img" aria-label={aria} style={style}>{body}</span>;
  return (
    <button type="button" {...data} aria-pressed={!!lit} aria-label={aria}
      onClick={(e) => { e.stopPropagation(); onTap(kind); }}
      style={{ ...style, cursor: 'pointer', font: 'inherit', color: '#F3EBD8' }}>
      {body}
    </button>
  );
}
/**
 * The three as the showcase's left column.
 *   row    sheetDraw's row      w, h   the column's box (broShowInfo's col and stage)
 *   font   the numbers' size    onTap  (kind) => ... for ATK and DEF; lit 'atk' | 'def' | null
 */
export function StatStack({ row, w, h, font, onTap, lit, compact }) {
  if (!row) return null;
  const aria = (kind, n) => say(SHEET, kind === 'atk' ? 'sheetDraw.atkAria' : 'sheetDraw.defAria', { n: sheetNum(n) });
  return (
    <div data-stat-badges={row.style} data-stat-column="1" data-stat-stack="1" style={{
      flex: 'none', width: w, height: h, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', alignItems: 'stretch',
    }}>
      <StackRow compact={compact} kind="elo" n={row.elo} font={font} aria={say(SHEET, 'sheetDraw.eloAria', { n: sheetNum(row.elo) })} />
      <StackRow compact={compact} kind="atk" n={row.atk} font={font} onTap={onTap} lit={lit === 'atk'} aria={aria('atk', row.atk)} />
      <StackRow compact={compact} kind="def" n={row.def} font={font} onTap={onTap} lit={lit === 'def'} aria={aria('def', row.def)} />
    </div>
  );
}

/* ═══ v2.3.7117: THE THREE AS ROWS, IN THE SIDEWAYS PHONE'S LEFT PANEL (card OG part 43) ═══
 * The owner's sideways mockup ("Make landscape look like this"): under the bro and his bars, ELO, Attack and
 * Defense a row each -- the badge's picture, the word, the number at the row's right.  ATK and DEF stay buttons
 * (a tap lights what feeds them, the gold ring); the badges' hooks kept (`data-stat-badges`, `data-stat-badge`,
 * `data-n`, `data-lit`), and `data-stat-rows` for the panel's. */
/* each key a literal (the say guard reads every reader's key): the long word, or ATK / DEF where the panel is narrow */
const rowWord = (kind, long) => (kind === 'elo' ? say(SIDE_SAY, 'sidePanels.elo')
  : kind === 'atk' ? say(SIDE_SAY, long ? 'sidePanels.atk' : 'sidePanels.atkShort')
    : say(SIDE_SAY, long ? 'sidePanels.def' : 'sidePanels.defShort'));
function SideRow({ kind, n, onTap, lit, aria, h, font, long }) {
  const pic = Math.max(11, Math.min(h - 3, 15));   /* sidePanels.js ROW_PIC */
  const style = {
    position: 'relative', flex: 'none', height: h, display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, margin: 0,
    padding: '0 3px', borderRadius: 6, boxSizing: 'border-box', width: '100%',
    background: lit ? 'rgba(255, 214, 107, 0.12)' : 'transparent', border: `1px solid ${lit ? LIT : 'transparent'}`,
    boxShadow: lit ? '0 0 6px 1px rgba(255, 214, 107, 0.5)' : 'none',
    color: '#F3EBD8', lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', touchAction: 'manipulation',
    fontSize: font, fontWeight: 800,
  };
  const body = (
    <>
      <img src={STAT_BADGE_ICON[kind]} alt="" draggable={false} style={{ flex: 'none', width: pic, height: pic, objectFit: 'contain', pointerEvents: 'none' }} />
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'left', color: STACK_TONE[kind] }}>{rowWord(kind, long)}</span>
      <span data-stat-num="" style={{ flex: 'none', fontWeight: 900, textShadow: '0 1px 2px rgba(0, 0, 0, 0.7)' }}>{sheetNum(n)}</span>
    </>
  );
  const data = { 'data-stat-badge': kind, 'data-n': n, 'data-lit': lit ? '1' : undefined };
  if (!onTap) return <span {...data} role="img" aria-label={aria} style={style}>{body}</span>;
  return (
    <button type="button" {...data} aria-pressed={!!lit} aria-label={aria}
      onClick={(e) => { e.stopPropagation(); onTap(kind); }}
      style={{ ...style, cursor: 'pointer', fontFamily: 'inherit' }}>
      {body}
    </button>
  );
}
/**
 * The three as rows (the side panel's).
 *   row   sheetDraw's row     h  a row's height     gap  between rows     font  the words' and numbers' size
 *   long  "Attack" and "Defense" (else "ATK" and "DEF": sidePanels.js sideRowWords)
 *   onTap (kind) => ... for ATK and DEF; lit 'atk' | 'def' | null
 */
export function StatRows({ row, h, gap, font, long, onTap, lit }) {
  if (!row) return null;
  const aria = (kind, n) => say(SHEET, kind === 'atk' ? 'sheetDraw.atkAria' : 'sheetDraw.defAria', { n: sheetNum(n) });
  return (
    <div data-stat-badges={row.style} data-stat-rows="1" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap }}>
      <SideRow kind="elo" n={row.elo} h={h} font={font} long={long} aria={say(SHEET, 'sheetDraw.eloAria', { n: sheetNum(row.elo) })} />
      <SideRow kind="atk" n={row.atk} h={h} font={font} long={long} onTap={onTap} lit={lit === 'atk'} aria={aria('atk', row.atk)} />
      <SideRow kind="def" n={row.def} h={h} font={font} long={long} onTap={onTap} lit={lit === 'def'} aria={aria('def', row.def)} />
    </div>
  );
}

/* a point's picture and word: the Points window's own rows (prog3.js PROG3_ATK_META / PROG3_BODY_META) */
const META = (() => {
  const m = Object.create(null);
  for (const r of [].concat(PROG3_ATK_META, PROG3_BODY_META)) if (r && r.key && !m[r.key]) m[r.key] = r;
  return m;
})();

/**
 * While ATK or DEF is lit, in the three chips' place: each spent point that feeds it, its picture and "+n",
 * lit gold; a tap opens Points at its lane (the weapon's for ATK, the shared for DEF) -- the way to Points the
 * badges no longer are.
 *   feeds   statFeeds(...)   h  the chips' height   onOpen  (lane) => ...
 */
export function LitPoints({ feeds, h, onOpen }) {
  const stat = say(SHEET, feeds.kind === 'def' ? 'sheetDraw.def' : 'sheetDraw.atk');
  const total = feedPointsTotal(feeds);
  const list = feeds.points.map((p) => ((META[p.stat] && META[p.stat].label) || p.stat) + ' ' + p.n).join(', ');
  return (
    <button type="button" data-stat-points={feeds.kind} data-n={total} data-lane={feeds.lane}
      aria-label={total ? say(SHEET, 'sheetDraw.litPts', { stat, list }) : say(SHEET, 'sheetDraw.litNone', { stat })}
      onClick={(e) => { e.stopPropagation(); onOpen(feeds.lane); }}
      style={{
        flex: 'none', height: h, width: '100%', boxSizing: 'border-box', margin: 0, padding: '1px 4px', borderRadius: 7, cursor: 'pointer',
        border: `2px solid ${LIT}`, background: 'rgba(255, 214, 107, 0.12)', boxShadow: '0 0 8px 1px rgba(255, 214, 107, 0.55)',
        display: 'flex', alignItems: 'center', gap: 3, color: COL.text, font: 'inherit', fontSize: FONT, fontWeight: 900, lineHeight: 1,
        touchAction: 'manipulation', overflow: 'hidden',
      }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '1px 5px', overflow: 'hidden', maxHeight: '100%' }}>
        {total ? feeds.points.map((p) => (
          <span key={p.stat} data-stat-point={p.stat} data-n={p.n} style={{ display: 'flex', alignItems: 'center', gap: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: '#FFE7A3' }}>
            {META[p.stat] && META[p.stat].iconSrc ? <img src={META[p.stat].iconSrc} alt="" draggable={false} style={{ width: 13, height: 13, objectFit: 'contain', pointerEvents: 'none' }} /> : null}
            {'+' + p.n}
          </span>
        )) : <span style={{ color: COL.muted, fontWeight: 800 }}>{say(SHEET, 'sheetDraw.noPts')}</span>}
      </span>
      <span aria-hidden="true" style={{ flex: 'none', color: LIT }}>{'›'}</span>
    </button>
  );
}
