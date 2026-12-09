/* ═══ v2.3.6924: THE ONE BRO TAB'S MIDDLE CARD AND ITS PET BAR (card OG part 3; `?onebro=0` as before) ═══
 *
 * The owner, 2026-12-01: "I really like the system prototyped here where
 * "bro" is consolidated into one menu ... Also the tab to change views to
 * life skills. The 3 primary skills beneath the character are also good."
 * The rules (the switch, the card's one state and its transition) are
 * src/game/oneBro.js; this draws them inside the Gear tab's middle card
 * (GearTab.jsx: its figure and its name line are handed in, so the bro is
 * drawn exactly as Gear drew him).  Two small folder tabs on the card's top
 * edge, Info and Skills:
 *   Info    the bro, his name and Lv, and beneath him the three chips (Sword,
 *           Bow, Staff: each "Lv N" and a thin XP bar, a dot while that
 *           weapon has points to spend).  A chip opens its weapon's page in
 *           the card: its XP, its combat stats (broStats, the Bro page's own
 *           reader) and Points (the Bro page's Points window, as before);
 *   Skills  the ten life skills as picture tiles, the bag's own frame and
 *           press (lifeProfile's tiles, the Life Skills page's own reader;
 *           v2.3.6928, card OG part 7); a tap opens that
 *           skill's page in the card: its level, its XP, its next unlock, and
 *           "More" to today's Life Skills page on that skill.
 * v2.3.6933 (card OG part 13): on Info, over the bro, YOUR ELO, ATK and DEF
 * of the weapon in your hand (sheetDraw.js ownRow): ELO a slim line with its
 * number, then "ATK n" (the attack disc's ember) and "DEF n" (the Info blue)
 * side by side; ATK opens Points at the held weapon's lane, DEF at the shared
 * stats, by the chips' own road (pointsBack).  No sheet yet, the cap off, or
 * no weapon of that style: the row is not drawn.  The "<name> Lv N" line gives
 * way to it upright (the HUD and the name plate carry the name).
 * v2.3.6935 (card OG part 15), the owner: "Make tapping on ATK and DEF instead
 * highlight the items and points contributing to that stat instead of taking
 * to points allocation screen. Change 3 primary combat stats to icons within
 * bro preview."  The three are picture badges ON the bro's preview
 * (dash/StatBadges.jsx: ELO top left, ATK bottom left, DEF bottom right), and
 * the "<name> Lv N" line is back over him (the rows' room freed).  A tap on
 * ATK or DEF lights what feeds it (src/game/statTap.js): the Equipped pieces
 * (GearTab's cells) and, in the chips' place, the points (a tap there opens
 * Points at its lane); a second tap, a tap anywhere else, a tab or a page puts
 * it out.  The unspent-points dots stay on the Sword, Bow and Staff chips.
 * Sideways the preview is a sliver: the three stand in a row beside it.
 * A page's back arrow wears data-esc.  No new art: every picture is one the
 * Bro and Life Skills pages already show.  Inline styles, as the Gear tab.
 * v2.3.7113 (the owner, 2026-12-08, with a mockup of the band: "Change layout
 * of middle lane to match this mockup"): upright on Info, ELO, ATK and DEF
 * are a column at the card's left with large numbers (StatBadges.jsx
 * StatColumn), the bro at their right, no name line; under a thin line the
 * three weapons are each its picture and its level (LevelRow), no box and
 * no XP bar.  Sizes from the card's box (src/game/midCard.js); `?midcard=0`
 * the badges on the bro as before.  Sideways and Skills unchanged. */
import React from 'react';
import { COL } from './common.js';
import { WEAPON_SKILLS, combatSkillState } from './combatSkill.js';
import { BRO_WEAPONS, broWeaponStats } from '../sheet/broStats.js';
import { lifeTiles, lifeSkillProgress, lifeSkillFacts, lifeSkillOf } from '@/game/lifeProfile.js';
import { unseenSkillKeys, markSkillsSeen, hasUnseenLevelUps } from '../sheet/skillsModel.js';
import { skillDetailBus } from '../sheet/skillDetailBus.js';
import { heroSectionBus } from '../sheet/heroSectionBus.js';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { infoPopupBus } from '../infoPopupBus.js';
import { profileFromSelf } from '../../panels/playerProfile.js';
import { oneBroBus, ONE_BRO_CHIPS, skillTileFit, xpFrac, pointsBack } from '@/game/oneBro.js';   /* v2.3.6932: + pointsBack (card OG part 12) */
import { SAY } from '@/data/say/oneBro.js';
import { SAY as CARD } from '@/data/say/broCard.js';
import { say } from '@/game/say.js';
import { sheetOwn, sheetLive, subscribeSheet } from '@/game/playerSheet.js';   /* v2.3.6933: ELO, ATK and DEF (card OG part 13) */
import { ownRow } from '@/game/sheetDraw.js';
import { statTapBus, statFeeds } from '@/game/statTap.js';   /* v2.3.6935: a tap on ATK or DEF lights what feeds it (card OG part 15) */
import { StatBadges, StatColumn, LitPoints } from './StatBadges.jsx';
import { midCardWanted, midCardBox } from '@/game/midCard.js';   /* v2.3.7113: the owner's mockup (2026-12-08) */

const FONT = 11;            /* the owner's floor for anything in the card */
const MID_CARD_ON = midCardWanted();   /* v2.3.7113: the owner's mockup; `?midcard=0` the bro with badges, as before */
const TAB_H = 20;           /* the folder tabs */
const XP_FILL = '#8AA9F9';  /* SkillTiles' XP blue */
const fmt = (n) => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US');
const stop = (fn) => (e) => { e.stopPropagation(); fn(e); };
const btn = {
  fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
  boxSizing: 'border-box', minWidth: 0, minHeight: 0, color: COL.text,
};

/* a thin bar: `frac` 0..1 */
const Thin = ({ frac, h = 3 }) => (
  <span aria-hidden="true" style={{ display: 'block', height: h, borderRadius: h, background: 'rgba(0,0,0,.45)', overflow: 'hidden' }}>
    <span style={{ display: 'block', height: '100%', width: (Math.max(0, Math.min(1, frac)) * 100).toFixed(1) + '%', background: XP_FILL }} />
  </span>
);

/* the points the Bro page's Points window opens on, for a weapon's lane; its close comes back here.
   v2.3.6932 (card OG part 12): where its x returns to is ONE field (oneBro.js pointsBack), not a flag that
   outlived the window: HeroExpanded drops it when Points is left by any other road. */
function openPoints(skillKey) {
  heroSectionBus.request('Build', skillKey || undefined);
  dashboardPanelBus.open('hero');
  pointsBack.go({ open: 'onebro' });   /* after the open: the page's own Points (dropped on a leave) is not this one */
}
/** HeroExpanded's close of the Points window: true when it was opened from the one tab (the band back at rest). */
export function oneBroPointsBack() {
  if (pointsBack.go({ close: true }) !== 'onebro') return false;
  try { dashboardPanelBus.toBar(); } catch (e) { /* the page stays */ }
  return true;
}

/** Homestead's door, as the Bro page's (BroCard farmInfo): what is ready, in a popup. */
export function openFarmInfo(S) {
  let plots = 0;
  try { const p = profileFromSelf(S); plots = p && p.homestead ? Math.max(0, Number(p.homestead.plotsReady) || 0) : 0; } catch (e) { plots = 0; }
  try {
    infoPopupBus.open({ title: say(CARD, 'broCard.homestead'), body: plots > 0 ? say(CARD, 'broCard.farmReady', { n: plots }) : say(CARD, 'broCard.farmNone') });
  } catch (e) { /* no popup */ }
}

function useOneBro() {
  const [, tick] = React.useReducer((n) => (n + 1) % 1000000, 0);
  React.useEffect(() => oneBroBus.subscribe(() => tick()), []);
  return oneBroBus.state;
}

/* v2.3.6933: your own sheet, redrawn when the worker sends a new one (subscribeSheet: a change, never a clock) */
function useOwnSheet(S) {
  const [, tick] = React.useReducer((n) => (n + 1) % 1000000, 0);
  React.useEffect(() => subscribeSheet(() => tick()), []);
  let live = false;
  try { live = sheetLive(S); } catch (e) { live = false; }
  return { sheet: sheetOwn(), live };
}

/* v2.3.6935 (card OG part 15): the lit badge, kept by the store (a change, never a clock); put out when the card
   leaves, a tab or a page changes, or a finger lands anywhere but a badge or the lit points */
function useStatTap(st) {
  const [lit, setLit] = React.useState(statTapBus.state);
  React.useEffect(() => statTapBus.subscribe(setLit), []);
  React.useEffect(() => () => { statTapBus.go({ clear: true }); }, []);
  React.useEffect(() => { statTapBus.go({ clear: true }); }, [st.tab, st.page]);
  React.useEffect(() => {
    if (!lit) return undefined;
    const away = (e) => {
      const t = e && e.target;
      if (t && t.closest && (t.closest('[data-stat-badge]') || t.closest('[data-stat-points]'))) return;
      statTapBus.go({ clear: true });
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [lit]);
  return lit;
}

/* ── the folder tabs on the card's top edge ── */
function Tabs({ st, skillsDot, h }) {
  const tab = (id, word, dot) => {
    const on = st.tab === id;
    return (
      <button key={id} type="button" role="tab" aria-selected={on} data-onebro-tab={id}
        onClick={stop(() => oneBroBus.go({ tab: id }))}
        style={{
          ...btn, position: 'relative', flex: 1, height: h, padding: '0 4px', borderRadius: '7px 7px 0 0',
          border: `1px solid ${on ? COL.edgeWarm : COL.border}`, borderBottomColor: on ? 'transparent' : COL.border,
          background: on ? COL.wellSoft : 'transparent', color: on ? COL.accent : COL.muted,
          fontSize: FONT, fontWeight: 800, lineHeight: 1, letterSpacing: '.02em',
        }}>
        {word}
        {dot ? <span data-onebro-dot="skills" aria-hidden="true" style={{ position: 'absolute', top: 2, right: 3, width: 6, height: 6, borderRadius: 6, background: COL.danger }} /> : null}
      </button>
    );
  };
  return (
    <div role="tablist" data-onebro-tabs="" style={{ flex: 'none', display: 'flex', gap: 3 }}>
      {tab('info', say(SAY, 'oneBro.info'), false)}
      {tab('skills', say(SAY, 'oneBro.skills'), skillsDot)}
    </div>
  );
}

/* ── a page's head: the back arrow and its title ──
   v2.3.6936 (card OG part 16; the owner, 2026-12-01: "Make better use of vertical space within skill detail menu
   (text gets truncated and wasted space )"): the title is never cut.  It wraps (minHeight, not height), and the
   head carries only what fits beside a whole name: upright a 122 px card cut "Woodworking" to "Wood..." with its
   icon and "Lv 1" beside it, so a life skill's icon and level moved under the head.  `h` the row (20 in the short
   sideways band); `action` a button at its right end (sideways, More or Points: the card is 52 px tall there and
   a bottom button was below its edge). */
function Head({ title, right, icon, h = 24, action }) {
  return (
    <div data-onebro-head="" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, minHeight: h }}>
      <button type="button" data-esc="" data-onebro-back="" aria-label={say(SAY, 'oneBro.back')}
        onClick={stop(() => oneBroBus.go({ back: true }))}
        style={{ ...btn, flex: 'none', width: 28, height: h, padding: 0, borderRadius: 7, border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft, fontSize: 15, fontWeight: 900, lineHeight: 1 }}>
        {'‹'}
      </button>
      {icon ? <img src={icon} alt="" draggable={false} style={{ flex: 'none', width: 18, height: 18, objectFit: 'contain' }} /> : null}
      <span data-onebro-title="" style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 800, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{title}</span>
      {right ? <span style={{ flex: 'none', fontSize: FONT, fontWeight: 800, color: COL.accent, fontVariantNumeric: 'tabular-nums' }}>{right}</span> : null}
      {action || null}
    </div>
  );
}

/* v2.3.6936: "Lv N" and the XP words on one line, wrapping between them (never cut) */
function LvXp({ lv, xpWords, xpMark }) {
  return (
    <div data-onebro-lvxp="" style={{ flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5, fontSize: FONT, fontWeight: 700, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>
      <span style={{ color: COL.accent, fontWeight: 800 }}>{lv}</span>
      <span {...(xpMark ? { 'data-onebro-xp': xpMark } : null)} style={{ color: COL.muted }}>{xpWords}</span>
    </div>
  );
}

/* v2.3.6936: the bottom button's words, and its compact form in the sideways head */
const actBtn = (short) => ({
  ...btn, flex: 'none', height: short ? 20 : 26, borderRadius: 7, padding: short ? '0 7px' : '0 6px',
  border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft, fontSize: short ? FONT : 12, fontWeight: 800, whiteSpace: 'nowrap',
});
/* the part under the head that scrolls only when its words truly do not fit */
const scroller = { flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y' };

/* ── the three chips beneath the bro ── */
function chipStates(R) {
  return ONE_BRO_CHIPS.map((cat) => {
    const w = BRO_WEAPONS.find((x) => x.cat === cat);
    const s = WEAPON_SKILLS.find((x) => x.key === (w && w.skill));
    const k = s ? combatSkillState(R, s) : null;
    return { cat, w, s, k };
  });
}
function Chips({ R, h, compact }) {
  return (
    <div data-onebro-chips="" style={{ flex: 'none', display: 'flex', gap: 2, height: h }}>
      {chipStates(R).map(({ cat, w, k }) => {
        const lvl = k ? k.lvl : 1;
        const dot = !!(k && k.unspent > 0);
        return (
          <button key={cat} type="button" data-onebro-chip={cat} data-lv={lvl} data-onebro-unspent={k ? k.unspent : 0}
            {...(k && k.p3cat ? { 'data-xpbar': k.p3cat } : null)}
            aria-label={say(SAY, dot ? 'oneBro.chipAriaPts' : 'oneBro.chipAria', { weapon: w.label, n: lvl, pts: k ? k.unspent : 0 })}
            onClick={stop(() => oneBroBus.go({ open: { kind: 'weapon', cat } }))}
            style={{
              ...btn, position: 'relative', flex: 1, height: h, padding: compact ? '1px 2px' : '2px 1px', borderRadius: 7,
              border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft,
              display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2,
            }}>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: compact ? 1 : 1.05, minWidth: 0 }}>
              <span style={{ fontSize: FONT, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{w.label}</span>
              <span style={{ fontSize: FONT, fontWeight: 800, color: COL.accent, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{say(SAY, 'oneBro.lv', { n: lvl })}</span>
            </span>
            <Thin frac={k ? xpFrac(k.xp) : 0} />
            {dot ? <span data-onebro-dot={cat} aria-hidden="true" style={{ position: 'absolute', top: 2, right: 2, width: 7, height: 7, borderRadius: 7, background: COL.danger, boxShadow: '0 0 0 1px rgba(0,0,0,.5)' }} /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ── v2.3.7113: the three weapons as the owner's mockup draws them (src/game/midCard.js) ──
   Under a thin line, one row: each weapon's picture (its Points icon, the one its page heads with) and its
   level, large, no box, no word, no XP bar (its page, a tap away, shows the XP); the red dot while it has
   points to spend.  The chips' hooks kept (data-onebro-chip, data-lv, data-xpbar, the spoken label). */
function LevelRow({ R, h, font }) {
  const pic = Math.max(16, Math.min(22, h - 8));
  return (
    <div data-onebro-chips="" data-onebro-levels="1" style={{ flex: 'none', display: 'flex', justifyContent: 'space-around', alignItems: 'center', height: h }}>
      {chipStates(R).map(({ cat, w, s, k }) => {
        const lvl = k ? k.lvl : 1;
        const dot = !!(k && k.unspent > 0);
        return (
          <button key={cat} type="button" data-onebro-chip={cat} data-lv={lvl} data-onebro-unspent={k ? k.unspent : 0}
            {...(k && k.p3cat ? { 'data-xpbar': k.p3cat } : null)}
            aria-label={say(SAY, dot ? 'oneBro.chipAriaPts' : 'oneBro.chipAria', { weapon: w.label, n: lvl, pts: k ? k.unspent : 0 })}
            onClick={stop(() => oneBroBus.go({ open: { kind: 'weapon', cat } }))}
            style={{
              ...btn, position: 'relative', flex: '0 1 auto', height: h, padding: '0 3px', borderRadius: 7, border: 'none', background: 'transparent',
              display: 'flex', alignItems: 'center', gap: 2,
            }}>
            {s && s.iconSrc ? <img src={s.iconSrc} alt="" draggable={false} style={{ flex: 'none', width: pic, height: pic, objectFit: 'contain', pointerEvents: 'none' }} /> : null}
            <span style={{ fontSize: font, fontWeight: 900, color: COL.accent, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', lineHeight: 1 }}>{lvl}</span>
            {dot ? <span data-onebro-dot={cat} aria-hidden="true" style={{ position: 'absolute', top: 1, right: 0, width: 7, height: 7, borderRadius: 7, background: COL.danger, boxShadow: '0 0 0 1px rgba(0,0,0,.5)' }} /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ── a weapon's page: its XP, its combat stats, Points ── */
function WeaponPage({ R, cat, short }) {
  const c = chipStates(R).find((x) => x.cat === cat) || chipStates(R)[0];
  const k = c.k;
  const stats = broWeaponStats(R, cat);
  const xpWords = !k ? '' : k.xp ? say(SAY, 'oneBro.xp', { prog: fmt(k.xp.prog), thresh: fmt(k.xp.thresh) }) : say(SAY, 'oneBro.xpMax');
  const n = k ? k.unspent : 0;
  const lv = say(SAY, 'oneBro.lv', { n: k ? k.lvl : 1 });
  const xpMark = k && k.xp ? `${Math.round(k.xp.prog)}/${Math.round(k.xp.thresh)}` : 'max';
  const points = (
    <button type="button" data-onebro-points={n} data-section="Build" className={n > 0 ? 'is-live' : undefined}
      aria-label={say(CARD, 'broCard.points') + ': ' + (n > 0 ? say(CARD, 'broCard.pointsSub', { n: fmt(n) }) : say(CARD, 'broCard.pointsSpent'))}
      onClick={stop(() => openPoints(c.s ? c.s.key : null))}
      style={{ ...actBtn(short), position: 'relative', border: `1px solid ${n > 0 ? COL.accent : COL.borderStrong}`, color: n > 0 ? COL.accent : COL.text }}>
      {n > 0 ? <span className="bt-pts-glow" data-pts-glow="tab" aria-hidden="true" /> : null}
      {say(CARD, 'broCard.points')}{n > 0 ? ' ' + fmt(n) : ''} {'›'}
    </button>
  );
  const noWeapon = !stats.has ? <span data-onebro-noweapon={cat} style={{ flex: 'none', display: 'block', fontSize: FONT, lineHeight: 1.3, color: COL.muted }}>{say(SAY, 'oneBro.noWeapon', { weapon: c.w.label.toLowerCase() })}</span> : null;
  /* v2.3.6936: a stat's name wraps beside its number instead of being cut */
  const rows = stats.rows.map((r) => (
    <div key={r.key} data-bro-stat={r.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 4, fontSize: FONT, lineHeight: 1.3, borderBottom: `1px solid ${COL.divider}` }}>
      <span style={{ minWidth: 0, color: COL.muted, fontWeight: 700, overflowWrap: 'anywhere' }}>{r.info}</span>
      <b style={{ flex: 'none', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{r.value}</b>
    </div>
  ));
  if (short) {
    /* v2.3.6936: sideways the card is 168 x 52 (the tabs give way too, OneBroCard below): before, the head, the XP
       and its bar filled it and the stats and the Points button sat below its edge, out of reach.  Now Points is
       in the head, and Lv, the XP, its bar and every stat scroll under it. */
    return (
      <div data-onebro-page="weapon" data-onebro-weapon={cat} data-onebro-short="" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
        <Head title={c.w.label} icon={c.s ? c.s.iconSrc : null} h={20} action={points} />
        <div data-onebro-stats="" style={scroller}>
          <LvXp lv={lv} xpWords={xpWords} xpMark={xpMark} />
          <div style={{ margin: '1px 0 2px' }}><Thin frac={k ? xpFrac(k.xp) : 0} h={3} /></div>
          {noWeapon}
          {rows}
        </div>
      </div>
    );
  }
  return (
    <div data-onebro-page="weapon" data-onebro-weapon={cat} style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3, minHeight: 0 }}>
      <Head title={c.w.label} right={lv} icon={c.s ? c.s.iconSrc : null} />
      <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span data-onebro-xp={xpMark} style={{ fontSize: FONT, fontWeight: 700, color: COL.muted, fontVariantNumeric: 'tabular-nums' }}>{xpWords}</span>
        <Thin frac={k ? xpFrac(k.xp) : 0} h={4} />
      </div>
      {/* v2.3.6936: "No sword worn" scrolls with the stats it explains, so it takes no row of its own */}
      <div data-onebro-stats="" style={scroller}>
        {noWeapon}
        {rows}
      </div>
      {points}
    </div>
  );
}

/* ── the ten life skills as picture tiles (v2.3.6928, card OG part 7) ──
   The owner, 2026-12-01: "making large picture representing that skill instead of labels and the skill on top of the
   thumbnail as a number."  Each tile is the bag's tile (its frame, COL.tile, the normal item's edge; its press, the
   picture giving under the finger: game.css .bt-bag-art), filled by the game's own picture for the skill (the
   roster's iconSrc, 256 px: the same file the level-up burst warms and HOLDS behind the loading screen,
   levelUpBurstPreload.js, so nothing new loads), the level the bag's count badge (.bt-item-qty, lifted over the
   bar), a thin XP bar along the bottom edge.  No word on the tile: the name is its title (a computer's hover) and
   its spoken label, and heads the skill's page a tap opens.  The size is the card's box (cw, bodyH, given: no
   layout read), as many across as gives the largest square (skillTileFit). */
const TILE_GAP = 3;
const TILE_EDGE = 'rgba(139, 150, 149, 0.55)';   /* the bag's normal item (InventoryPanel ItemTile) */
function SkillsGrid({ R, fresh, w, h }) {
  const tiles = lifeTiles(R, null, fresh);
  /* a short box (the sideways band) gives a pixel of each gap back to the squares */
  let gap = TILE_GAP, fit = skillTileFit(w, h, tiles.length, gap);
  if (fit.tile < 30) { gap = 2; fit = skillTileFit(w, h, tiles.length, gap); }
  const bar = fit.tile >= 40 ? 4 : 3;
  /* the bag's count badge, a size down on a small square so the picture shows round it */
  const small = fit.tile < 34;
  const badge = small
    ? { bottom: bar, right: 1, minWidth: 11, height: 11, padding: '0 2px', fontSize: 9, borderRadius: 5 }
    : { bottom: bar + 2 };
  return (
    <div data-onebro-life="" data-onebro-cols={fit.cols} data-onebro-tile={fit.tile} style={{
      height: '100%', display: 'grid', gridTemplateColumns: `repeat(${fit.cols}, ${fit.tile}px)`, gridAutoRows: `${fit.tile}px`,
      gap, justifyContent: 'center', alignContent: 'center',
    }}>
      {tiles.map((t) => (
        <button key={t.key} type="button" data-onebro-skill={t.key} data-life-lv={t.level}
          title={t.name}
          aria-label={say(SAY, t.dot ? 'oneBro.skillAriaNew' : 'oneBro.skillAria', { name: t.name, n: t.level })}
          onClick={stop(() => oneBroBus.go({ open: { kind: 'life', key: t.key } }))}
          style={{
            ...btn, position: 'relative', width: fit.tile, height: fit.tile, padding: 0, borderRadius: 6,
            border: `1px solid ${TILE_EDGE}`, background: COL.tile, overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
          {/* the pictures are 256 px with about a sixth of each side clear: drawn at 130% (the tile clips the clear
              edge) so the skill itself fills the square */}
          <img src={t.art} alt="" draggable={false} className="bt-bag-art"
            style={{ flex: 'none', width: '130%', height: '130%', marginBottom: bar, objectFit: 'contain', pointerEvents: 'none' }} />
          <span className="bt-item-qty" data-onebro-skill-lv="" style={badge}>{t.level == null ? '-' : t.level}</span>
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bar, background: 'rgba(0,0,0,.55)' }}>
            <span style={{ display: 'block', height: '100%', width: (Math.max(0, Math.min(1, t.frac == null ? 1 : t.frac)) * 100).toFixed(1) + '%', background: XP_FILL }} />
          </span>
          {t.dot ? <span data-skill-new="1" aria-hidden="true" style={{ position: 'absolute', top: 2, right: 2, width: 7, height: 7, borderRadius: 7, background: COL.danger, boxShadow: '0 0 0 1px rgba(8,14,18,.9)' }} /> : null}
        </button>
      ))}
    </div>
  );
}

/* ── a life skill's page: its level, its XP, its next unlock, and today's page ── */
function LifePage({ R, skill, short }) {
  const sd = lifeSkillOf(skill);
  if (!sd) return null;
  const p = lifeSkillProgress(R, skill, null);
  const f = lifeSkillFacts(skill, p.level);
  const xpWords = p.xpNow == null ? say(SAY, 'oneBro.xpMax') : say(SAY, 'oneBro.xp', { prog: fmt(p.xpNow), thresh: fmt(p.xpNeed) });
  const next = !f.ladder ? say(SAY, 'oneBro.noLadder') : f.next ? say(SAY, 'oneBro.nextAt', { lvl: f.next.lvl, name: f.next.name }) : say(SAY, 'oneBro.allReached');
  const more = () => { try { skillDetailBus.open(skill); } catch (e) { /* the page opens on its list */ } dashboardPanelBus.open('skills'); };
  const lv = say(SAY, 'oneBro.lv', { n: p.level });
  const moreBtn = (
    <button type="button" data-onebro-more={skill} onClick={stop(more)} style={actBtn(short)}>
      {say(SAY, 'oneBro.more')} {'›'}
    </button>
  );
  /* v2.3.6936: the next unlock, then how the skill earns its XP (the roster's own line, the Life Skills page's
     words): upright the page left about 70 px empty under "Next" */
  const facts = (
    <div data-onebro-facts="" style={{ fontSize: FONT, lineHeight: 1.3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <span style={{ color: COL.muted, fontWeight: 700 }}>{say(SAY, 'oneBro.next')} </span>
        <span data-onebro-next="" style={{ color: f.next ? COL.accent : COL.text, fontWeight: 700 }}>{next}</span>
      </div>
      {sd.earnHint ? <div data-onebro-earn="" style={{ color: COL.text2, fontWeight: 600 }}>{sd.earnHint}</div> : null}
    </div>
  );
  const bar = <Thin frac={p.frac == null ? 1 : p.frac} h={short ? 3 : 4} />;
  if (short) {
    /* v2.3.6936: sideways (168 x 52) the Next line and More were below the card's edge: More is in the head now,
       and Lv, the XP, its bar, Next and how it earns scroll under it */
    return (
      <div data-onebro-page="life" data-onebro-life-skill={skill} data-life-level={p.level} data-onebro-short="" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
        <Head title={sd.name} h={20} action={moreBtn} />
        <div style={scroller}>
          <LvXp lv={lv} xpWords={xpWords} />
          <div style={{ margin: '1px 0 2px' }}>{bar}</div>
          {facts}
        </div>
      </div>
    );
  }
  /* upright: the head is the back arrow and the whole name; under it the skill's picture beside its Lv and XP */
  return (
    <div data-onebro-page="life" data-onebro-life-skill={skill} data-life-level={p.level} style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3, minHeight: 0 }}>
      <Head title={sd.name} />
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
        <img src={sd.iconSrc} alt="" draggable={false} style={{ flex: 'none', width: 28, height: 28, objectFit: 'contain' }} />
        <div style={{ flex: 1, minWidth: 0 }}><LvXp lv={lv} xpWords={xpWords} /></div>
      </div>
      {bar}
      <div style={scroller}>{facts}</div>
      {moreBtn}
    </div>
  );
}

/**
 * The middle card under the one tab, in place of the Gear card's overview.
 *   R          the rpg
 *   figure     (w, h) => the bro, as GearTab draws him
 *   nameLine   (center) => "<name> Lv N", as GearTab draws it
 *   cw, ch     the card's inner box
 *   short      the sideways band's short row
 *   S          the game's state (v2.3.6933: the worker's caps, for the sheet's row)
 */
export function OneBroCard({ R, S, figure, nameLine, cw, ch, short }) {
  const st = useOneBro();
  const own = useOwnSheet(S);   /* S: the game's state, handed in (the cap), never read from the window */
  const row = ownRow(own.sheet, R && R.activeSlot, own.live);   /* v2.3.6933: null: no row drawn */
  const lit = useStatTap(st);   /* v2.3.6935: null, or { kind, cat } */
  const feeds = lit && row ? statFeeds(R, lit.kind, lit.cat) : null;
  const tapStat = (kind) => statTapBus.go({ tap: kind, cat: row ? row.cat : 'sword' });
  const openLit = (lane) => { statTapBus.go({ clear: true }); openPoints(lane); };
  /* a life skill's new level is looked at when the Skills tab opens: read the dots first, then mark them seen
     (the Life Skills page's own order, v2.3.3522) */
  const [fresh, setFresh] = React.useState([]);
  React.useEffect(() => {
    if (st.tab !== 'skills') return;
    try { setFresh(unseenSkillKeys(R || {})); markSkillsSeen(R || {}); } catch (e) { /* no dots */ }
  }, [st.tab]);
  let skillsDot = false;
  try { skillsDot = st.tab !== 'skills' && hasUnseenLevelUps(R || {}); } catch (e) { skillsDot = false; }
  const tabH = short ? 16 : TAB_H;
  const bodyH = Math.max(20, ch - tabH - 2);
  let body;
  if (st.page && st.page.kind === 'weapon') body = <WeaponPage R={R} cat={st.page.cat} short={short} />;
  else if (st.page && st.page.kind === 'life') body = <LifePage R={R} skill={st.page.key} short={short} />;
  else if (st.tab === 'skills') body = <SkillsGrid R={R} fresh={fresh} w={cw} h={bodyH} />;
  else if (short) {
    /* v2.3.6935: sideways the preview is a sliver, so the three badges stand in a row beside it, over the chips */
    const fw = Math.max(28, Math.round(bodyH * 0.52) + 4);
    const chipH = Math.max(26, Math.min(32, bodyH - 18));
    body = (
      <div style={{ display: 'flex', gap: 6, height: '100%', alignItems: 'stretch' }}>
        {figure(fw, bodyH)}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
          {row ? <StatBadges row={row} inline onTap={tapStat} lit={feeds ? lit.kind : null} /> : nameLine(false)}
          {feeds ? <LitPoints feeds={feeds} h={chipH} onOpen={openLit} /> : <Chips R={R} h={chipH} compact />}
        </div>
      </div>
    );
  } else if (MID_CARD_ON) {
    /* v2.3.7113 (the owner's mockup, 2026-12-08: "Change layout of middle lane to match this mockup"): ELO, ATK
       and DEF a column at the left, the bro at their right, no name line, a thin line, then the three weapons'
       pictures and levels (the lit points in their place while a stat is lit).  Sizes from the box, never
       measured (src/game/midCard.js). */
    const m = midCardBox(cw, bodyH, !!row);
    body = (
      <div data-onebro-mid="1" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: m.gap }}>
        {/* v2.3.7115 (the owner, the live card beside the mockup: "the game does not look like the mockup"):
            the bro as tall as the room, his box at the card's right edge and under the column (drawn above
            him) by at most its clear quarter (midCard.js BODY_SPAN) */}
        <div style={{ flex: 'none', height: m.top, position: 'relative', minWidth: 0 }}>
          <div data-onebro-fig="1" style={{ position: 'absolute', right: 0, bottom: 0, width: m.fig, height: m.top }}>{figure(m.fig, m.top)}</div>
          {row ? <div style={{ position: 'relative', zIndex: 1, width: m.col, height: m.top }}><StatColumn row={row} w={m.col} h={m.top} font={m.font} onTap={tapStat} lit={feeds ? lit.kind : null} /></div> : null}
        </div>
        <div aria-hidden="true" style={{ flex: 'none', height: m.line, background: COL.divider }} />
        {feeds ? <LitPoints feeds={feeds} h={m.row} onOpen={openLit} /> : <LevelRow R={R} h={m.row} font={m.font} />}
      </div>
    );
  } else {
    /* v2.3.6935: the name line, the bro with ELO, ATK and DEF on him, the chips (the lit points in their place) */
    const chipH = 34;
    const fh = Math.max(24, bodyH - 16 - chipH - 6);
    body = (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {nameLine(true)}
        <StatBadges row={row} figure={figure(cw, fh)} bw={cw} bh={fh} onTap={tapStat} lit={feeds ? lit.kind : null} />
        {feeds ? <LitPoints feeds={feeds} h={chipH} onOpen={openLit} /> : <Chips R={R} h={chipH} />}
      </div>
    );
  }
  return (
    <div data-onebro-card={st.tab} data-onebro-open={st.page ? st.page.kind : ''} style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
      {/* v2.3.6936: sideways a page's back arrow is its way out, and the folder tabs give their 16 px to it */}
      {short && st.page ? null : <Tabs st={st} skillsDot={skillsDot} h={tabH} />}
      <div style={{ flex: 1, minHeight: 0 }}>{body}</div>
    </div>
  );
}

/** The Pet bar under the nine worn slots: today's Pet door (the Bro page's), opening the Pets page. */
export function PetBar({ h, S }) {
  let pet = null;
  try { const p = profileFromSelf(S); pet = p && p.pet; } catch (e) { pet = null; }
  const words = pet ? pet.customName : say(CARD, 'broCard.noPet');
  return (
    <button type="button" data-onebro-pet="" aria-label={say(CARD, 'broCard.pet') + ': ' + words}
      onClick={stop(() => dashboardPanelBus.open('pets'))}
      style={{
        ...btn, flex: 'none', width: '100%', height: h, marginTop: 'auto', padding: '0 5px', borderRadius: 7,
        border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft,
        display: 'flex', alignItems: 'center', gap: 4, fontSize: FONT, fontWeight: 800, lineHeight: 1,
      }}>
      <img src="/icons/ui/pets-paw.webp?v=2.3.3526" alt="" draggable={false} style={{ flex: 'none', width: h - 6, height: h - 6, objectFit: 'contain' }} />
      <span style={{ flex: 1, minWidth: 0, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{words}</span>
      <span aria-hidden="true" style={{ flex: 'none', color: COL.muted }}>{'›'}</span>
    </button>
  );
}
