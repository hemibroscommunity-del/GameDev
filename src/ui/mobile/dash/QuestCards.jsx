/* ═══ v2.3.6937: THE QUESTS TAB AS A RAIL AND ONE CARD (card OG part 17) ═══
 *
 * The owner, 2026-12-01, with their wireframe (docs/design/owner-2026-12-01-
 * quests-codex/WIREFRAME-v9.5.html): "Modify the structures of quest and
 * codex to be like this wireframe mockup."
 *
 * In today's band (its frame and height kept: the owner, earlier, "No don't
 * change todays dashboard height", about 190 px on an upright iPhone):
 *   the four folder tabs   Active | Daily | Untaken | Done (the wireframe's
 *                          "Open": the owner, 2026-12-01, "Switch \"open\"
 *                          label to \"untaken\" for quest wireframe");
 *   the rail (60 px)       a tile a quest: the thing's picture (the giver's
 *                          face where the bag has none), a star on the one
 *                          you track, a corner badge ("6/10", a tick when it
 *                          can be handed in, "!" for one on offer);
 *   ONE card               the giver's face (a tap: their line in a bubble),
 *                          the name, "giver · place", the star (Track);
 *                          what to do with its count and bar ("Ready! Return
 *                          to <giver>" once it is all there); the reward
 *                          chips; Gold Road (the world map's gold road, as
 *                          today's Map) and Codex (the Codex tab).
 * The card never scrolls on an upright phone; the rail scrolls past three.
 * Daily is today's daily rewards card (the game's daily is not quests);
 * an empty tab says "No quests here".
 *
 * Read-only, as today's pages: the same journal (questJournalList,
 * questJournalPage), Track the phone's own (setTrackedQuest), the map
 * today's (showQuestOnMap); nothing on the wire, no quest's state touched.
 * v2.3.6939 (card OG part 19): Codex opens the Codex ON what the quest names
 * (its monster, gathering or item: questCodexAim), "‹ Quest" there coming
 * back to this card; a quest that names nothing it holds draws no Codex (the
 * wireframe's way); under `?cxgrid=0` the plain door, always, as before.
 * Taking and handing in stay with the givers, in the world.  The rules are
 * src/game/questCards.js.  `?questcards=0` gives back today's pages
 * (QuestPages.jsx), and QuestsPanel.jsx chooses.
 * v2.3.6951 (card OG part 31): the four tabs are gone (the owner, 2026-12-02,
 * "They don't realize which one they're on"): ONE list (118 px) holds every
 * quest, the giver's picture with its kind's word beside it, the card's top
 * saying the same word; `?questwords=0` the tabs as above.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COL, panelStyle } from './common.js';
import { deskWords } from '@/game/deskWords.js';
import { sw } from '@/game/switches.js';
import { trackedQuestId, setTrackedQuest } from '@/game/trackedQuest.js';
import { questJournalList, questJournalPage, journalCtx, questById } from '../sheet/questJournalModel.js';
import { useJournalTap, npcPortrait, showQuestOnMap } from './QuestJournalPage.jsx';
import { useClock, useRoom } from '../sheet/CharacterPage.jsx';
import { DailyPane } from './questParts.jsx';
import { thumbFor } from './InventoryPanel.jsx';
import { coinArtFor } from '@/game/coinArt.js';
import { takeQuestOpen, QUEST_PAGES } from './QuestPages.jsx';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { dailyRewardsBus, questsLive, spinLive } from '@/game/dailyRewards.js';
import { folkDisplayName } from '@/data/folkNames.js';
import { rewardTiles } from '@/game/questPages.js';
import {
  QUEST_CARD_TABS, cardTabStart, cardTabOf, cardRail, cardPick, speechLine, cardSubline, cardActions, questCodexAim,
  questWordList, questWordPick, DAILY_ENTRY,
} from '@/game/questCards.js';
import { OWNER_ICON } from '@/data/ownerIcons.js';
import { codexOpenAt } from '@/game/codexGrid.js';   /* v2.3.6939 (card OG part 19): the Codex button's deep link */
import { SAY } from '@/data/say/questCards.js';
import { SAY as SAY_J } from '@/data/say/questJournal.js';
import { SAY as SAY_P } from '@/data/say/questPages.js';
import { say } from '@/game/say.js';

/* everyone's by default, under today's pages' own switch (CLAUDE.md §7: a trial becomes the default, with its switch) */
export const QUEST_CARDS = (function () { try { return QUEST_PAGES && !sw('questcards'); } catch (_e) { return QUEST_PAGES; } })();

/* v2.3.6951 (card OG part 31): the owner, about 11:10 UTC 2026-12-02: "This screen is confusing people on
   the top row of tabs. They don't realize which one they're on. Figure out a method that allows them to
   navigate quests like maybe just words next to the quest giver image m to categorize what type it is".
   The tab row goes: ONE list, the giver's picture with its kind's word beside it (the rule:
   questCards.js questWordList).  Everyone's by default; `?questwords=0` gives the four tabs back. */
export const QUEST_WORDS = (function () { try { return !sw('questwords'); } catch (_e) { return true; } })();

/* what is shown while the game runs: the tab, and the quest chosen in each (the tabs);
   the entry chosen in the one list (v2.3.6951) */
let lastTab = null;
const lastSel = Object.create(null);
let lastWordSel = null;

/* v2.3.6951: each kind its own colour, the word and the card's top saying the same (green is done:
   UI-DESIGN-NOTES; gold the quests in hand, the game's accent; blue the daily, as the XP chip;
   lavender the ones on offer) */
const KIND_COL = Object.freeze({ active: COL.accent, daily: '#9DB8FA', open: '#C3A6F5', done: '#7FD6AC' });
/* v2.3.7243: let names wrap. Only the list grows for longer titles. */
const WORD_RAIL_W = 'clamp(111px, 36%, 185px)', WORD_PIC = 32;

const GREEN = '#59BF91', GREEN_TEXT = '#7FD6AC';
const TOP_H = 30, RAIL_W = 60, TILE = 48, GAP = 3;
const ONE_LINE = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 };
const BTN = {
  margin: 0, boxSizing: 'border-box', fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation',
};
const tabWord = (t) => say(SAY, t === 'daily' ? 'questCards.tabDaily' : t === 'open' ? 'questCards.tabOpen' : t === 'done' ? 'questCards.tabDone' : 'questCards.tabActive');

/* the journal's counts, by quest (only where the quest counts) */
function countsOf(S, L, ctx) {
  const counts = Object.create(null);
  for (const r of L.active) {
    if (r.ready) continue;
    let p = null;
    try { p = questJournalPage(S, r.id, ctx); } catch (_e) { p = null; }
    if (p && p.now && p.now.count) counts[r.id] = { have: p.now.count.have, n: p.now.count.n };
  }
  return counts;
}

/* what moves the tab: the rails, their badges and stars, the daily card */
function keyOf(S) {
  const ctx = journalCtx(S);
  const L = questJournalList(S, ctx);
  const c = countsOf(S, L, ctx);
  const rows = (g) => g.map((r) => r.id + (r.ready ? 'r' : '') + (r.tracked ? 't' : '') + (c[r.id] ? c[r.id].have + '/' + c[r.id].n : '')).join(',');
  const dailyOn = !!dailyRewardsBus.get() && (questsLive() || spinLive());
  return [rows(L.active), rows(L.available), L.done.map((r) => r.id).join(','), dailyOn ? 'd' : '', trackedQuestId() || ''].join('|');
}

/* a quest's picture on its tile: the thing it asks for (the bag's picture), else its giver's face */
function tilePic(id) {
  const q = questById(id);
  const key = q && q.need && typeof q.need.key === 'string' ? q.need.key : null;
  const thumb = key ? thumbFor(key) : null;
  if (thumb) return { src: thumb, face: false };
  const face = q && q.npc ? npcPortrait(q.npc) : null;
  return face ? { src: face, face: true } : null;
}

const Bar = ({ frac }) => (
  <div aria-hidden="true" style={{ height: 6, borderRadius: 3, background: COL.well, border: `1px solid ${COL.border}`, overflow: 'hidden', boxSizing: 'border-box' }}>
    {/* brass while you work on it, green once it is all there (green means done: UI-DESIGN-NOTES) */}
    <div style={{ width: `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`, height: '100%', background: frac >= 1 ? GREEN : COL.accent }} />
  </div>
);

/* a reward chip: the game's numbers in today's words (gold, XP, AP, an item) */
function chip(t) {
  let pic = null, word = '', col = COL.text, bor = COL.border;
  if (t.kind === 'gold') { pic = <img src={coinArtFor(t.n)} alt="" draggable={false} style={{ width: 14, height: 14, objectFit: 'contain' }} />; word = say(SAY_J, 'questJournal.gold', { gold: t.n }); col = COL.accent; bor = 'rgba(216, 170, 88, 0.55)'; }
  else if (t.kind === 'xp') { word = say(SAY_J, 'questJournal.xp', { xp: t.n }); col = '#9DB8FA'; bor = 'rgba(157, 184, 250, 0.45)'; }
  else if (t.kind === 'ap') { word = say(SAY_P, 'questPages.ap', { ap: t.n }); col = COL.accent; }
  else { pic = t.icon ? <img src={t.icon} alt="" draggable={false} style={{ width: 16, height: 16, objectFit: 'contain', imageRendering: 'pixelated' }} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : null; word = t.label; }
  return (
    <span key={t.kind + (t.label || t.n)} data-quest-chip={t.kind} title={word} style={{
      flex: 'none', maxWidth: '60%', display: 'inline-flex', alignItems: 'center', gap: 3, height: 22, padding: '0 6px', boxSizing: 'border-box',
      borderRadius: 6, background: COL.well, border: `1px solid ${bor}`, color: col, fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap',
    }}>{pic}<span style={ONE_LINE}>{word}</span></span>
  );
}

export const QuestCards = ({ getS }) => {
  useClock(() => keyOf(getS()), 1000);
  const [ref, room] = useRoom();
  const tap = useJournalTap();
  const [, force] = useState(0);
  const [tab, setTabRaw] = useState(() => lastTab);
  const [sel, setSelRaw] = useState(null);
  const [speech, setSpeech] = useState(false);
  const [noteUntil, setNoteUntil] = useState(0);
  const noteTimer = useRef(null);

  const S = getS();
  const ctx = journalCtx(S);
  const L = questJournalList(S, ctx);
  const counts = countsOf(S, L, ctx);
  const dailyOn = !!dailyRewardsBus.get() && (questsLive() || spinLive());

  const setTab = (t) => { lastTab = t; setTabRaw(t); setSpeech(false); };
  const choose = (t, id) => {
    if (QUEST_WORDS) lastWordSel = id; else lastSel[t] = id;
    setSelRaw(id); setSpeech(false);
  };

  /* the tab opened: on the quest a road named (the pinned card's "Open quest", handed here by
     QuestDetailPanel.jsx), else where it was, else your quests in hand */
  useLayoutEffect(() => {
    const qid = takeQuestOpen();
    const named = qid && questById(qid) ? cardTabOf(L, qid) : null;
    if (QUEST_WORDS) { if (named) { lastWordSel = qid; setSelRaw(qid); } return; }
    if (named) { lastSel[named] = qid; setTab(named); setSelRaw(qid); return; }
    if (!lastTab) setTab(cardTabStart(L));
  }, []);
  useEffect(() => () => { if (noteTimer.current) clearTimeout(noteTimer.current); }, []);

  /* v2.3.6951: the one list (every quest, a kind each) in place of a tab's rail; the card draws the
     chosen entry's kind as the tab's ('daily' the daily rewards card) */
  const list = QUEST_WORDS ? questWordList(L, counts, dailyOn) : null;
  const tabNow = tab || cardTabStart(L);
  const rail = list || cardRail(L, tabNow, counts);
  const pickId = list ? questWordPick(list, sel != null && list.some((r) => r.id === sel) ? sel : lastWordSel)
    : cardPick(rail, sel != null && rail.some((r) => r.id === sel) ? sel : lastSel[tabNow]);
  const item = pickId ? rail.find((r) => r.id === pickId) : null;
  const shownTab = list ? (item ? item.kind : 'active') : tabNow;
  let page = null;
  try { page = pickId && pickId !== DAILY_ENTRY ? questJournalPage(S, pickId, ctx) : null; } catch (_e) { page = null; }
  const quest = pickId ? questById(pickId) : null;
  const inHand = !!page && (page.status === 'active' || page.status === 'ready');
  const tracked = inHand && trackedQuestId() === page.id;

  const toggleTrack = (qid) => {
    const on = trackedQuestId() !== qid;
    setTrackedQuest(on ? qid : null);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    /* v2.3.3522: what tracking does, said for five seconds when it is turned on (today's pages' note) */
    if (on) { setNoteUntil(Date.now() + 5000); noteTimer.current = setTimeout(() => setNoteUntil(0), 5000); } else setNoteUntil(0);
    force((v) => (v + 1) % 1e9);
  };

  /* ── the four folder tabs (only under `?questwords=0`, v2.3.6951) ── */
  const tabs = list ? null : (
    <div role="tablist" aria-label={say(SAY, 'questCards.tabsAria')} style={{ display: 'flex', gap: 3, height: TOP_H, flex: 'none' }}>
      {QUEST_CARD_TABS.map((t) => {
        const lit = t === shownTab;
        const nav = t === 'daily' ? { 'data-quest-nav': 'daily' } : t === 'done' ? { 'data-quest-nav': 'done' } : {};
        return (
          <button key={t} type="button" role="tab" aria-selected={lit} data-quest-tab={t} {...nav} {...tap(() => setTab(t))} style={{
            ...BTN, flex: '1 1 0', minWidth: 0, height: TOP_H, padding: '0 4px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            /* a folder tab: rounded on top, the lit one joined to the panel under it */
            background: lit ? '#483c2a' : '#182d42', borderRadius: '9px 9px 0 0',
            border: `1px solid ${lit ? COL.accent : COL.tileBor}`, borderBottom: lit ? `2px solid ${COL.accent}` : `1px solid ${COL.tileBor}`,
            color: lit ? COL.accent : COL.text2, fontSize: 14, fontWeight: 800,
          }}><span style={ONE_LINE}>{tabWord(t)}</span></button>
        );
      })}
    </div>
  );

  /* ── the rail ── */
  const railEl = list ? null : (
    <div role="tablist" aria-orientation="vertical" aria-label={say(SAY, 'questCards.railAria')} data-quest-rail="" style={{
      flex: 'none', width: RAIL_W, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '1px 0 4px', boxSizing: 'border-box',
    }}>
      {rail.map((r) => {
        const lit = r.id === pickId;
        const pic = tilePic(r.id);
        const hooks = r.group === 'active'
          ? { 'data-quest-row': r.id, 'data-quest-row-ready': r.ready ? '1' : '0', 'data-quest-row-track': r.tracked ? 'on' : 'off' }
          : r.group === 'available' ? { 'data-quest-offer-row': r.id } : { 'data-quest-done-row': r.id };
        const b = r.badge;
        return (
          <button key={r.id} type="button" role="tab" aria-selected={lit} aria-label={r.title} title={r.title} {...hooks}
            {...tap(() => choose(shownTab, r.id))} style={{
              ...BTN, flex: 'none', position: 'relative', width: TILE, height: TILE, padding: 2,
              display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8,
              background: r.ready ? 'rgba(89, 191, 145, 0.16)' : lit ? '#483c2a' : '#182d42',
              border: `${lit ? 2 : 1.5}px solid ${lit ? COL.accent : r.ready ? GREEN : COL.tileBor}`,
            }}>
            {pic ? <img src={pic.src} alt="" draggable={false} style={{ width: pic.face ? 38 : 32, height: pic.face ? 38 : 32, objectFit: 'contain', imageRendering: 'pixelated', opacity: r.group === 'done' ? 0.6 : 1 }} /> : null}
            {r.tracked ? <span aria-hidden="true" data-quest-tile-star="" style={{ position: 'absolute', top: 0, right: 2, fontSize: 13, lineHeight: '14px', color: COL.accent }}>★</span> : null}
            {b ? (
              <span data-quest-badge={b.kind} style={{
                position: 'absolute', bottom: 1, left: '50%', transform: 'translateX(-50%)', padding: '0 4px', borderRadius: 4,
                fontSize: 13, fontWeight: 900, lineHeight: '15px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
                background: b.kind === 'ready' ? GREEN : b.kind === 'open' ? COL.accent : 'rgba(9, 15, 28, 0.9)',
                color: b.kind === 'ready' || b.kind === 'open' ? '#10222A' : b.kind === 'done' ? GREEN_TEXT : COL.text,
              }}>{b.text}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  /* ── v2.3.6951: the one list, the giver's picture and its kind's word beside it ── */
  const wordEl = list ? (
    <div role="tablist" aria-orientation="vertical" aria-label={say(SAY, 'questCards.listAria')} data-quest-rail="" data-quest-words="" style={{
      flex: 'none', width: WORD_RAIL_W, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y',
      display: 'flex', flexDirection: 'column', gap: 4, padding: '1px 0 4px', boxSizing: 'border-box',
    }}>
      {list.map((r) => {
        const lit = r.id === pickId;
        const daily = r.kind === 'daily';
        const done = r.kind === 'done';
        /* the giver's face (the owner's "quest giver image"), else the thing it asks for; the daily, its wheel */
        const face = !daily && r.npc ? npcPortrait(r.npc) : null;
        const pic = daily ? { src: OWNER_ICON.prizeWheel.src, face: false } : face ? { src: face, face: true } : tilePic(r.id);
        const hooks = daily ? { 'data-quest-nav': 'daily', 'data-quest-daily-row': '' }
          : r.group === 'active' ? { 'data-quest-row': r.id, 'data-quest-row-ready': r.ready ? '1' : '0', 'data-quest-row-track': r.tracked ? 'on' : 'off' }
            : r.group === 'available' ? { 'data-quest-offer-row': r.id } : { 'data-quest-done-row': r.id };
        const b = r.badge;
        const word = tabWord(r.kind);
        const title = daily ? say(SAY, 'questCards.dailyTitle') : r.title;
        return (
          <button key={r.id} type="button" role="tab" aria-selected={lit} aria-label={word + ': ' + title} title={title} data-quest-kind={r.kind} {...hooks}
            {...tap(() => choose(null, r.id))} style={{
              ...BTN, flex: 'none', position: 'relative', width: '100%', minHeight: 'max(38px, calc(25% - 3px))', padding: '2px 3px 2px 1px',
              display: 'flex', alignItems: 'center', gap: 4, borderRadius: 8, textAlign: 'left',
              background: r.ready ? 'rgba(89, 191, 145, 0.16)' : lit ? '#483c2a' : '#182d42',
              border: `${lit ? 2 : 1.5}px solid ${lit ? COL.accent : r.ready ? GREEN : COL.tileBor}`,
              opacity: done && !lit ? 0.62 : 1,
            }}>
            <span style={{ flex: 'none', position: 'relative', width: WORD_PIC - 2, height: WORD_PIC - 2, display: 'grid', placeItems: 'center' }}>
              {pic ? <img src={pic.src} alt="" draggable={false} style={{ width: pic.face ? 30 : 26, height: pic.face ? 30 : 26, objectFit: 'contain', imageRendering: 'pixelated' }} /> : null}
              {r.tracked ? <span aria-hidden="true" data-quest-tile-star="" style={{ position: 'absolute', top: -2, right: -2, fontSize: 13, lineHeight: '14px', color: COL.accent }}>★</span> : null}
              {/* the count or the tick on the picture, as the tiles wore it ("!" and Done's tick: the word says it) */}
              {b && (b.kind === 'count' || b.kind === 'ready') ? (
                <span data-quest-badge={b.kind} style={{
                  position: 'absolute', bottom: -1, left: '50%', transform: 'translateX(-50%)', padding: '0 3px', borderRadius: 4,
                  fontSize: 13, fontWeight: 900, lineHeight: '15px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
                  background: b.kind === 'ready' ? GREEN : 'rgba(9, 15, 28, 0.9)', color: b.kind === 'ready' ? '#10222A' : COL.text,
                }}>{b.text}</span>
              ) : null}
            </span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span data-quest-word={r.kind} style={{ ...ONE_LINE, display: 'block', fontSize: 13, fontWeight: 750, lineHeight: '14px', color: KIND_COL[r.kind] }}>{word}</span>
              <span data-quest-word-title="" style={{ display: 'block', fontSize: 13, fontWeight: 750, lineHeight: '14px', color: COL.text, overflowWrap: 'anywhere' }}>{title}</span>
            </span>
          </button>
        );
      })}
    </div>
  ) : null;

  /* ── the card ── */
  /* v2.3.6951: the card's top says the chosen entry's kind in its word and colour (read in two places) */
  const compact = room.h > 0 && room.h < 180;
  const kindTop = list && item ? (
    <span data-quest-card-kind={item.kind} style={{ ...ONE_LINE, display: 'block', flex: 'none', fontSize: 13, fontWeight: 900, lineHeight: '15px', letterSpacing: 0.4, textTransform: 'uppercase', color: KIND_COL[item.kind] }}>{tabWord(item.kind)}</span>
  ) : null;
  const short = room.short || room.h < 161;
  const roomy = room.h >= 215;
  const cardBox = {
    flex: 1, minWidth: 0, minHeight: 0, position: 'relative', boxSizing: 'border-box',
    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: list ? 3 : GAP, padding: compact ? '2px 4px' : '4px 6px',
    background: 'linear-gradient(#22384e,#112336)', border: '1px solid #455f76', borderRadius: 9,
    /* a phone on its side (a band about 63-80 px) has no room for the card whole: there it scrolls */
    overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y',
  };
  let card;
  if (shownTab === 'daily') {
    card = (
      <div data-quest-card="daily" style={{ ...cardBox, justifyContent: 'flex-start', overflowY: 'auto', touchAction: 'pan-y' }}>
        {kindTop}
        {dailyOn ? <DailyPane /> : <div data-quest-card-none="" style={{ margin: 'auto', fontSize: 14, fontWeight: 800, color: COL.text2 }}>{say(SAY, 'questCards.none')}</div>}
      </div>
    );
  } else if (!page || !item) {
    card = (
      <div data-quest-card="none" style={{ ...cardBox, justifyContent: 'center', alignItems: 'center' }}>
        <span data-quest-card-none="" style={{ fontSize: 14, fontWeight: 800, color: COL.text2 }}>{say(SAY, 'questCards.none')}</span>
      </div>
    );
  } else {
    const giver = folkDisplayName(page.npc || (quest && quest.npc)) || '';
    const face = npcPortrait(page.npc || (quest && quest.npc));
    const line = speechLine(quest, page.status);
    const note = tracked && Date.now() < noteUntil;
    const now = page.now || null;
    const c = now && now.count ? now.count : null;
    const ready = page.status === 'ready';
    const doing = ready ? say(SAY, 'questCards.ready', { npc: giver }) : deskWords(now ? now.text : '');
    const tiles = rewardTiles(page.reward);
    /* v2.3.6939: the zero-scroll Codex takes the aim; `?cxgrid=0`'s Codex (EncyclopediaPanel.jsx) does not */
    const cxGrid = (() => { try { return !sw('cxgrid'); } catch (_e) { return true; } })();
    const aim = cxGrid ? questCodexAim(quest) : null;
    const acts = cardActions(page, cxGrid ? !!aim : true);
    card = (
      <div key={page.id} data-quest-card={page.id} data-journal-focus={page.id} data-journal-status={page.status} style={cardBox}>
        <div data-quest-details="" style={{ display: 'contents' }}>
        {speech && line ? (
          <div data-quest-speech="" role="dialog" style={{
            position: 'absolute', top: 48, left: 6, right: 6, zIndex: 2, display: 'flex', alignItems: 'flex-start', gap: 4,
            padding: '5px 4px 5px 8px', borderRadius: 8, background: COL.well, border: `1.5px solid ${COL.accent}`, boxShadow: '0 8px 18px rgba(0,0,0,0.8)',
          }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: '16px', color: COL.text, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              <b style={{ color: COL.accent }}>{giver + ': '}</b>{deskWords(line)}
            </span>
            <button type="button" data-esc="" aria-label={say(SAY, 'questCards.speechClose')} {...tap(() => setSpeech(false))} style={{
              ...BTN, flex: 'none', width: 28, height: 28, padding: 0, background: 'transparent', border: 'none', color: COL.text2, fontSize: 15,
            }}>✕</button>
          </div>
        ) : null}
        {/* the head: the giver's face (their line), the name, giver · place, the star */}
        <div data-journal-head="" style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none', minWidth: 0 }}>
          <button type="button" data-quest-face={page.npc || ''} aria-label={say(SAY, 'questCards.faceAria', { npc: giver })} aria-expanded={speech}
            disabled={!line} {...tap(() => setSpeech((v) => !v))} style={{
              ...BTN, flex: 'none', width: 40, height: 40, padding: 1, display: 'grid', placeItems: 'center', borderRadius: 8,
              background: COL.well, border: `2px solid ${ready ? GREEN : COL.borderStrong}`, boxShadow: ready ? '0 0 10px rgba(89, 191, 145, 0.4)' : 'none',
              cursor: line ? 'pointer' : 'default',
            }}>
            {face ? <img data-journal-face={page.npc || ''} src={face} alt="" draggable={false} style={{ width: 34, height: 34, objectFit: 'contain', imageRendering: 'pixelated' }} /> : null}
          </button>
          <span style={{ flex: 1, minWidth: 0, display: 'block' }}>
            {compact && kindTop ? <span style={{ position: 'absolute', clipPath: 'inset(50%)', width: 1, height: 1, overflow: 'hidden' }}>{kindTop}</span> : kindTop}
            <span data-journal-title="" style={{ display: 'block', fontSize: 15, fontWeight: 800, lineHeight: '16px', color: COL.text, overflowWrap: 'anywhere' }}>{page.title}</span>
            {note ? (
              <span data-quest-track-note="" style={{ ...ONE_LINE, display: 'block', fontSize: 13, lineHeight: '16px', color: COL.text2 }}>{say(SAY_J, 'questJournal.trackNote')}</span>
            ) : (
              <span data-quest-card-sub="" title={deskWords(cardSubline(giver, page.where ? page.where.text : ''))}
                style={{ display: 'block', fontSize: 13, lineHeight: '14px', color: '#c2d6e8' }}>
                {compact && room.w < 365 && giver ? giver : deskWords(cardSubline(giver, page.where ? page.where.text : ''))}
              </span>
            )}
          </span>
          {inHand ? (
            <button type="button" data-quest-track={tracked ? 'on' : 'off'} aria-pressed={tracked}
              aria-label={say(SAY_J, tracked ? 'questJournal.trackStopAria' : 'questJournal.trackThis')} title={say(SAY_J, tracked ? 'questJournal.trackStop' : 'questJournal.trackThis')}
              {...tap(() => toggleTrack(page.id))} style={{
                ...BTN, flex: 'none', width: 40, height: 40, padding: 0, display: 'grid', placeItems: 'center', borderRadius: 8,
                background: tracked ? COL.accentFill : COL.wellSoft, border: `1px solid ${tracked ? COL.accent : COL.borderStrong}`,
                color: tracked ? COL.accent : COL.muted, fontSize: 18,
              }}><span aria-hidden="true">{tracked ? '★' : '☆'}</span></button>
          ) : null}
        </div>
        {/* what to do: the words, the count and its bar */}
        <div data-journal="now" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
            <span data-journal-now="" style={{
              flex: 1, minWidth: 0, fontSize: roomy ? 14 : 13, fontWeight: 750, lineHeight: '16px',
              color: ready || page.status === 'done' ? GREEN_TEXT : COL.text,
              overflowWrap: 'anywhere',
            }} title={deskWords(now ? now.text : '')}>{doing}</span>
            {c ? <span data-journal-count={c.have + '/' + c.n} style={{ flex: 'none', fontSize: 14, fontWeight: 800, color: c.have >= c.n ? GREEN_TEXT : COL.text, fontVariantNumeric: 'tabular-nums' }}>{c.have + '/' + c.n}</span> : null}
          </span>
          {c ? <Bar frac={c.have / c.n} /> : null}
        </div>
        {/* the reward chips */}
        {tiles.length ? (
          <div data-journal="reward" aria-label={say(SAY, 'questCards.rewardsAria')} title={page.reward && page.reward.note} style={{ flex: 'none', display: 'flex', gap: 4, overflow: 'hidden', minWidth: 0 }}>
            {tiles.map(chip)}
          </div>
        ) : null}
        </div>
        {/* the footer: Gold Road (where the map can show it) and Codex */}
        <div data-quest-foot="" style={{ flex: 'none', display: 'flex', gap: 5 }}>
          {acts.includes('road') ? (
            <button type="button" data-journal-map={page.id} data-quest-road={page.id} aria-label={say(SAY, 'questCards.goldRoadAria')}
              {...tap(() => showQuestOnMap(page))} style={{
                ...BTN, flex: 1, minWidth: 0, height: short ? 29 : 34, padding: '0 3px', borderRadius: 7,
                background: 'linear-gradient(#ffdc8e,#e3ad4b)', border: '1px solid #ffd889', color: '#2e210c', fontSize: 13, fontWeight: 850,
              }}><span style={ONE_LINE}>{say(SAY, 'questCards.goldRoad')}</span></button>
          ) : null}
          {acts.includes('codex') ? (
          <button type="button" data-quest-codex={aim ? (aim.key || aim.node) : ''} {...tap(() => { if (aim) codexOpenAt(aim, page.id); dashboardPanelBus.open('encyclopedia'); })} style={{
            ...BTN, flex: 1, minWidth: 0, height: short ? 29 : 34, padding: '0 3px', borderRadius: 7,
            background: COL.wellSoft, border: `1px solid ${COL.borderStrong}`, color: COL.text, fontSize: 14, fontWeight: 800,
          }}><span style={ONE_LINE}>{say(SAY, 'questCards.codex')}</span></button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} data-quests-page="cards" data-quest-view={shownTab} data-quest-open={pickId || ''} style={{
      ...panelStyle, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 0, padding: '2px 4px 0', WebkitMaskImage: 'none', maskImage: 'none',
    }}>
      {tabs}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 5, padding: list ? '2px 0 2px' : '4px 0 2px' }}>
        {list ? wordEl : shownTab === 'daily' ? null : railEl}
        {card}
      </div>
    </div>
  );
};
