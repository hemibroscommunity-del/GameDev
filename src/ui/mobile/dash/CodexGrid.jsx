/* ═══ v2.3.6938: THE ZERO-SCROLL CODEX (card OG part 18) ═══
 *
 * The owner, 2026-12-01, with the wireframe "BroTown v9.5 (Zero-Scroll Codex:
 * Monsters, Loot Tables & NPCs)": "Modify the structures of quest and codex to
 * be like this wireframe mockup."  Its own words: "STAR FEATURE: STRICT
 * ZERO-SCROLL CODEX (Monsters | NPCs | Gather | Items)", "LEFT PANEL:
 * Zero-Scroll 2x3 Paged Icon Grid + Compact Pager", "RIGHT PANEL: Zero-Scroll
 * Structured Detail Card".  So, in the dashboard's frame and height as they
 * are (the wireframe's own frame is not this job):
 *
 *   five folder tabs   Monsters | Bestiary | Townsfolk | Gather | Items
 *                      Bestiary uses the full width for the painted variants.
 *                      The four original tabs keep the two panels below.
 *   LEFT               six picture tiles two by three, spare slots dashed, and
 *                      a pinned pager "‹ 1 / N ›" (src/game/codexGrid.js);
 *   RIGHT              one card: a header (picture, name, "a · b · c", Back
 *                      after a cross-link), its chips, then a section of four
 *                      chips two by two with its own small pager past four.
 *
 * What each tab holds is the page's own (src/game/codexBook.js for monsters,
 * gather and items; dash/codexFolk.js for the townsfolk): what the page does
 * not hold is LEFT OUT, never invented (the wireframe's HP, ATK, DEF, XP and
 * weakness of a monster, a respawn, a rarity word, a sell price, the Map
 * button; the census notes, docs/plan/census/OG-codexv95.md).  A loot chip
 * opens its item; an item's source opens its monster or gathering; Back
 * returns.  A townsperson's Quests opens the Quests tab (v2.3.6939, card OG
 * part 19: ON their quest, Active, else Untaken, else Done; a quest card's
 * Codex opens here ON its monster, gathering or item, and "‹ Quest" goes
 * back to that card).  Today's monster page
 * (what it does, its fight, where it lives, its story: none of the four tabs)
 * stays one tap away, "More ›" on a met monster's card, drawn by today's
 * MonsterCodex.jsx (its stage loads on its Info tab and is freed on leaving,
 * as today), its "‹ All" back to this grid.
 *
 * Pictures: a monster's is the pet sheet's twin the loading screen fetched
 * (PetPortrait: nothing loads); an item's and a harvest's the bag's own small
 * icon; a townsperson's the dialogue window's 96 px head.  The browser holds
 * the img only while it is drawn.  Nothing here measures the page: the box is
 * the dashboard's flex, and its sideways height is read by useRoom (a
 * ResizeObserver, docs/specs/layout-reads.md).
 *
 * `?cxgrid=0` keeps today's Codex (EncyclopediaPanel.jsx's EncyclopediaWas). */
import React, { useEffect, useMemo, useState } from 'react';
import { COL } from './common.js';
import { MonsterCodex } from './MonsterCodex.jsx';
import { PetPortrait } from '@/ui/petPortrait.jsx';
import { codexCounts, codexFresh, codexSeen, takeCodexOpen } from '@/game/monsterCodex.js';
import { killRollLive } from '@/game/killRoll.js';
import { gridPage, chipPage, pagerWords, stepPage, chosenOf, pageOfIndex, backPush, backPop, CODEX_GRID_SIZE, codexAimEntry, takeCodexAt } from '@/game/codexGrid.js';
import { folkQuestPick } from '@/game/questCards.js';   /* v2.3.6939 (card OG part 19): the deep links */
import { QUEST_CARDS } from './QuestCards.jsx';
import { openQuestOnPages } from './QuestPages.jsx';
import { questJournalList, questById } from '../sheet/questJournalModel.js';
import { codexMonsters, codexGathers, codexItems } from '@/game/codexBook.js';
import { codexFolk } from './codexFolk.js';
import { thumbFor, ITEM_NAMES } from './InventoryPanel.jsx';
import { codexItemName } from './itemPageOpen.js';
import { resolveItemCard } from './ItemDetailPopup.jsx';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { useClock, useRoom } from '../sheet/CharacterPage.jsx';
import { SAY } from '@/data/say/codexGrid.js';
import { say } from '@/game/say.js';
import { SAY as PAGES } from '@/data/say/codexPages.js';
import { Bestiary, FieldPortrait } from './Bestiary.jsx';
import { BESTIARY, bestiaryEntry } from '@/data/bestiary.js';

const TABS = ['monsters', 'bestiary', 'folk', 'gather', 'items'];
function tabWord(id) {
  switch (id) {
    case 'monsters': return say(SAY, 'codexGrid.tabMonsters');
    case 'bestiary': return say(PAGES, 'codexPages.bestiary');
    case 'folk': return say(SAY, 'codexGrid.tabFolk');
    case 'gather': return say(SAY, 'codexGrid.tabGather');
    default: return say(SAY, 'codexGrid.tabItems');
  }
}
const revOf = (S) => String(S && S._codex ? S._codex.rev : -1);
const safe = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };

/* the bag's own readers, so an item reads the same here as in the bag */
const nameOfKey = (key) => (Object.prototype.hasOwnProperty.call(ITEM_NAMES, key) ? ITEM_NAMES[key] : '');
const artOfKey = (key) => safe(() => thumbFor(key), null);
const descOfKey = (key) => safe(() => (resolveItemCard({ kind: 'inventory', key, count: 0 }) || {}).desc, '');

/* ── the looks (the Lantern Slate tokens, dash/common.js) ── */
const TAP = { touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', fontFamily: 'inherit', cursor: 'pointer' };
const S_ROOT = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', touchAction: 'manipulation' };
const S_TABS = { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr .85fr .75fr', flex: 'none', background: COL.wellDeep, borderBottom: `1px solid ${COL.border}` };
const tabStyle = (on) => ({
  ...TAP, position: 'relative', height: 32, padding: '0 2px', margin: 0, border: 0, borderRight: `1px solid ${COL.divider}`,
  borderRadius: 0, background: on ? '#254460' : '#102132', color: on ? COL.text : '#c3d7e6',
  fontSize: 12, fontWeight: on ? 800 : 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
  boxShadow: on ? `inset 0 2px 0 ${COL.accent}` : 'none',
});
const S_SPLIT = { flex: 1, minHeight: 0, display: 'flex', gap: 5, padding: 5, overflow: 'hidden' };
const S_LEFT = { width: 'clamp(88px, 28%, 135px)', flex: 'none', display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0, overflow: 'hidden' };
const S_GRID = { flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(3, minmax(0, 1fr))', gap: 4, overflow: 'hidden' };
const tileStyle = (on, dim) => ({
  ...TAP, minHeight: 0, minWidth: 0, padding: 1, margin: 0, borderRadius: 8, position: 'relative', overflow: 'hidden',
  background: on ? COL.raised : COL.tile, border: `1.5px ${dim ? 'dashed' : 'solid'} ${on ? COL.accent : COL.border}`,
  boxShadow: on ? `0 0 0 1px ${COL.accentFill}` : 'none',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
});
const S_SPARE = { minHeight: 0, borderRadius: 8, border: `1px dashed ${COL.border}`, opacity: 0.35 };
const S_BADGE = {
  position: 'absolute', bottom: 1, right: 1, fontSize: 10, fontWeight: 900, padding: '0 3px', borderRadius: 3, lineHeight: 1.25,
  background: 'rgba(7, 12, 20, 0.9)', color: COL.text, fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
};
const S_PAGER = {
  height: 28, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2,
  background: COL.wellDeep, border: `1px solid ${COL.divider}`, borderRadius: 6, padding: '0 2px',
};
const pagerBtn = (off) => ({ ...TAP, height: 26, width: 30, minWidth: 0, padding: 0, border: 0, background: 'transparent', color: off ? COL.disabled : COL.text, fontSize: 16, fontWeight: 900, lineHeight: 1 });
const S_CARD = (side) => ({
  flex: 1, minWidth: 0, minHeight: 0, overflow: side ? 'auto' : 'hidden', background: 'linear-gradient(#1b3249,#102133)', border: `1px solid ${COL.border}`,
  borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4,
});
const S_HDR = { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 'none' };
const S_THUMB = { width: 40, height: 40, flex: 'none', borderRadius: 7, background: COL.bg, border: `1.5px solid ${COL.border}`, display: 'grid', placeItems: 'center', overflow: 'hidden' };
const S_NAME = { fontSize: 14, fontWeight: 850, lineHeight: 1.15, color: COL.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const S_SUB = { fontSize: 11, color: COL.muted, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const miniBtn = { ...TAP, height: 28, padding: '0 8px', fontSize: 11, fontWeight: 850, borderRadius: 6, border: `1px solid ${COL.borderStrong}`, background: COL.raised, color: COL.text, whiteSpace: 'nowrap', flex: 'none' };
const S_CHIPS = { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'nowrap', overflow: 'hidden', flex: 'none' };
const S_CHIP = { display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 6px', borderRadius: 4, background: COL.bg, border: `1px solid ${COL.divider}`, fontSize: 11, fontWeight: 800, color: COL.text2, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };
const S_QUOTE = { background: COL.bg, borderLeft: `2px solid ${COL.accent}`, borderRadius: '0 4px 4px 0', padding: '3px 6px', fontSize: 11, fontStyle: 'italic', color: COL.text, lineHeight: 1.25, flex: 'none', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };
const S_SEC = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, flex: 'none', minHeight: 22 };
const S_SECLBL = { fontSize: 10, fontWeight: 900, letterSpacing: '.06em', color: COL.muted, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const S_LOOTGRID = { flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(2, minmax(0, 1fr))', gap: 4, overflow: 'hidden' };
const S_LOOT = {
  ...TAP, minHeight: 0, minWidth: 0, margin: 0, padding: '2px 5px', borderRadius: 6, background: COL.bg, border: `1px solid ${COL.divider}`,
  borderLeft: `3px solid ${COL.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3, textAlign: 'left', overflow: 'hidden', color: COL.text,
};
const S_LOOTSPARE = { minHeight: 0, borderRadius: 6, border: `1px dashed ${COL.divider}`, opacity: 0.3 };
const S_LOOTNM = { fontSize: 11, fontWeight: 750, color: COL.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 };
const S_PCT = { fontSize: 10, fontWeight: 900, padding: '1px 4px', borderRadius: 4, background: COL.wellDeep, color: COL.accent, flex: 'none', fontVariantNumeric: 'tabular-nums' };
const S_MPAGER = { display: 'inline-flex', alignItems: 'center', gap: 2, background: COL.bg, border: `1px solid ${COL.border}`, borderRadius: 999, padding: '0 2px', flex: 'none' };
const mPagerBtn = (off) => ({ ...TAP, height: 22, width: 24, padding: 0, border: 0, background: 'transparent', color: off ? COL.disabled : COL.accent, fontSize: 13, fontWeight: 900, lineHeight: 1 });
const S_ACT = { ...TAP, flex: 1, height: 32, padding: '2px 8px', fontSize: 12, fontWeight: 800, borderRadius: 6, border: `1px solid ${COL.accent}`, background: COL.accentFill, color: COL.accent, whiteSpace: 'nowrap', overflow: 'hidden' };

/* a picture: the bag's icon, or nothing (never a broken image) */
function Pic({ src, px }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <span aria-hidden="true" style={{ width: px, height: px, display: 'inline-block' }} />;
  return <img src={src} alt="" draggable={false} onError={() => setBad(true)} style={{ width: px, height: px, objectFit: 'contain', display: 'block', imageRendering: 'auto' }} />;
}

/* a tile's picture by its tab */
function TileArt({ tab, e, px }) {
  if (tab === 'monsters') return <PetPortrait pet={{ kind: e.kind, stage: 1 }} size={px} shadow={!e.met} />;
  if (tab === 'folk') return <Pic src={e.portrait} px={px} />;
  return <Pic src={e.art} px={px} />;
}

/* the small pager of a card's chips (shown past four) */
function ChipPager({ p, onStep }) {
  if (p.pages <= 1) return null;
  return (
    <span style={S_MPAGER} data-cx-chip-pager={p.page + 1}>
      <button type="button" style={mPagerBtn(p.page <= 0)} disabled={p.page <= 0} aria-label={say(SAY, 'codexGrid.prevPage')} onClick={() => onStep(-1)}>{'‹'}</button>
      <span style={{ fontSize: 10, fontWeight: 850, color: COL.text, fontVariantNumeric: 'tabular-nums' }}>{(p.page + 1) + '/' + p.pages}</span>
      <button type="button" style={mPagerBtn(p.page >= p.pages - 1)} disabled={p.page >= p.pages - 1} aria-label={say(SAY, 'codexGrid.nextPage')} onClick={() => onStep(1)}>{'›'}</button>
    </span>
  );
}

/* the 2 x 2 chips: each { id, name, art | kind, chance, on } */
function ChipGrid({ p, pic, attr, drops = false }) {
  /* one or two chips (a gathering's one yield, an item's one source) take the whole width, so a
     name is not cut for want of the empty half beside it */
  const filled = p.slots.filter(Boolean);
  const one = !drops && p.pages === 1 && filled.length > 0 && filled.length <= 2;
  return (
    <div style={drops ? { ...S_LOOTGRID, gridTemplateColumns: 'minmax(0,1fr)', gridTemplateRows: 'repeat(4,minmax(0,1fr))', gap: 2 }
      : one ? { ...S_LOOTGRID, gridTemplateColumns: '1fr', gridTemplateRows: 'repeat(' + filled.length + ', minmax(0, 1fr))' } : S_LOOTGRID} data-cx-chips data-cx-cols={one || drops ? 1 : 2}>
      {(one ? filled : p.slots).map((c, i) => (c ? (
        <button key={c.id + ':' + i} type="button" style={drops ? { ...S_LOOT, background: '#21394f', borderLeft: 'none', padding: '0 4px' } : S_LOOT} {...{ [attr]: c.id }} title={c.name} onClick={c.on} aria-label={c.name + (c.chance ? ', ' + c.chance : '')}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: 1 }}>
            {pic(c)}
            <span style={drops ? { ...S_LOOTNM, fontSize: 'clamp(11px, 4.9cqw, 14px)', lineHeight: 1.02, whiteSpace: 'normal' } : S_LOOTNM}>{c.name}</span>
          </span>
          {c.chance ? <span style={S_PCT}>{c.chance}</span> : null}
        </button>
      ) : <div key={'spare' + i} style={S_LOOTSPARE} aria-hidden="true" />))}
    </div>
  );
}

export function CodexGrid({ getS }) {
  useClock(() => revOf(getS()), 500);
  const [ref, room] = useRoom();
  const [tab, setTab] = useState(() => Object.keys(getS()?._codex?.f || {}).length ? 'bestiary' : 'monsters');
  const [sel, setSel] = useState(() => Object.create(null));     /* tab -> chosen id */
  const [page, setPage] = useState(() => Object.create(null));   /* tab -> grid page */
  const [chip, setChip] = useState(0);                            /* the card's chip page */
  const [back, setBack] = useState([]);                           /* where Back returns */
  const [full, setFull] = useState(null);                         /* today's monster page, open */
  const S = getS();
  const caps = (S && S._serverCaps) || {};
  const shared = safe(() => killRollLive(S), false);
  const crack = !!caps.shardcrack;
  const rev = revOf(S);

  /* the four lists, rebuilt only when a kill or the caps change them */
  const lists = useMemo(() => {
    const opts = {
      countsOf: (k) => codexCounts(S, k), freshOf: (k) => codexFresh(S, k), shared, crack,
      nameOf: codexItemName, artOf: artOfKey, descOf: descOfKey,
    };
    const gathersOpts = { artOf: artOfKey, nameOf: nameOfKey };
    const monsters = codexMonsters(opts);
    const gathers = codexGathers(gathersOpts);
    const items = codexItems({ ...opts, monsters, gathers, field: BESTIARY });
    return { monsters, folk: safe(() => codexFolk(), []), gather: gathers, items };
  }, [rev, shared, crack]);

  /* go to entry `id` of tab `t`, its grid page with it */
  const goTo = (t, id) => {
    const list = lists[t] || [];
    const i = list.findIndex((e) => e.id === id);
    setTab(t);
    setSel((m) => ({ ...m, [t]: id }));
    if (i >= 0) setPage((m) => ({ ...m, [t]: pageOfIndex(i, CODEX_GRID_SIZE) }));
    setChip(0);
  };
  /* the NEW MONSTER card's tap: that monster, chosen */
  useEffect(() => {
    const k = takeCodexOpen(getS());
    if (k) { setFull(null); setBack([]); goTo(bestiaryEntry(k) ? 'bestiary' : 'monsters', k); }
    /* v2.3.6939 (card OG part 19): a quest card's Codex: its entry, Back's first stop the quest */
    const at = takeCodexAt();
    if (at) {
      const to = codexAimEntry(at.aim, lists);
      setFull(null);
      setBack(at.from ? backPush([], { tab: 'quest', id: at.from }) : []);
      if (to) goTo(to.tab, to.id);
    }
  });

  const list = lists[tab] || [];
  const g = gridPage(list, page[tab] || 0);
  const cur = chosenOf(list, sel[tab], g.page);
  /* a met monster's page shown: nothing on it is new any more (today's rule) */
  useEffect(() => { if (tab === 'monsters' && cur && cur.met && cur.fresh) codexSeen(getS(), cur.kind); }, [tab, cur && cur.id, cur && cur.fresh]);

  if (full) {
    /* today's monster page, whole: its "‹ All" (setOpen(null)) comes back here */
    return (
      <div style={{ ...S_ROOT, overflow: 'auto', touchAction: 'pan-y', overscrollBehavior: 'contain' }} data-codex-grid="full" data-cx-full={full}>
        <MonsterCodex compact open={full} setOpen={(k) => setFull(k || null)} />
      </div>
    );
  }

  const pickTab = (t) => {
    if (t === 'bestiary') setSel(m => ({ ...m, bestiary: null }));
    setTab(t); setChip(0); setBack([]);
  };
  const pickEntry = (id) => { setSel((m) => ({ ...m, [tab]: id })); setChip(0); };
  const stepGrid = (dir) => { setPage((m) => ({ ...m, [tab]: stepPage(g.page, dir, g.pages) })); setChip(0); setSel((m) => ({ ...m, [tab]: null })); };
  const link = (t, id) => { setBack((b) => backPush(b, { tab, id: cur && cur.id })); goTo(t, id); };
  const goBack = () => {
    const r = backPop(back);
    setBack(r.stack);
    if (!r.to) return;
    /* v2.3.6939: back to the quest card the Codex was opened from (the Quests tab takes it on mount) */
    if (r.to.tab === 'quest') { openQuestOnPages(r.to.id); try { dashboardPanelBus.open('quests'); } catch (err) { /* no dashboard */ } return; }
    goTo(r.to.tab, r.to.id);
  };
  /* v2.3.6939: a townsperson's Quests: the Quests tab ON their quest (the rail and card only:
     under `?questcards=0` the tab opens plainly, as before) */
  const openFolkQuest = (name) => {
    if (QUEST_CARDS) {
      const qid = safe(() => folkQuestPick(questJournalList(getS()), name, (id) => { const q = questById(id); return q ? q.npc : null; }), null);
      if (qid) openQuestOnPages(qid);
    }
    try { dashboardPanelBus.open('quests'); } catch (err) { /* no dashboard */ }
  };

  const side = room.short;
  const compact = !side && room.h > 0 && room.h < 212;
  const tiny = compact && room.h < 182;
  return (
    /* sideways the dashboard's panel is short: the Codex keeps its least height and scrolls inside
       the panel, as today's Codex does there (the zero-scroll rule is the upright phone's) */
    <div ref={ref} style={side ? { ...S_ROOT, overflowY: 'auto', touchAction: 'pan-y', overscrollBehavior: 'contain' } : S_ROOT} data-codex-grid={tab} data-codex-side={side ? 1 : 0}>
      <div style={S_TABS} role="tablist" aria-label={say(SAY, 'codexGrid.tabsAria')}>
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} style={compact ? { ...tabStyle(t === tab), height: 26 } : tabStyle(t === tab)} data-cx-tab={t} onClick={() => pickTab(t)}>{tabWord(t)}</button>
        ))}
      </div>
      {tab === 'bestiary' ? <Bestiary key={sel.bestiary} S={S} initialId={sel.bestiary} showDrops={!!sel.bestiary && !codexFresh(S, sel.bestiary).length}
        onItem={(id, key) => { setBack(b => backPush(b, { tab: 'bestiary', id })); goTo('items', key); }}
      /> : <div style={side ? { ...S_SPLIT, flex: '1 0 auto', minHeight: 168 } : compact ? { ...S_SPLIT, padding: 3, gap: 3 } : S_SPLIT}>
        <div style={S_LEFT} data-cx-left>
          <div style={S_GRID}>
            {g.slots.map((e, i) => (e ? (
              <button key={e.id} type="button" style={tileStyle(cur && cur.id === e.id, tab === 'monsters' && !e.met)} data-cx-tile={e.id}
                aria-label={e.name} aria-pressed={!!(cur && cur.id === e.id)} onClick={() => pickEntry(e.id)}>
                <TileArt tab={tab} e={e} px={side ? 26 : compact ? Math.min(32, Math.max(17, Math.floor((room.h - 92) / 3))) : 34} />
                {e.badge ? <span style={S_BADGE}>{e.badge}</span> : null}
                {tab === 'folk' && e.quests ? <span style={{ position: 'absolute', top: 3, left: 3, width: 7, height: 7, borderRadius: '50%', background: COL.xp, boxShadow: `0 0 4px ${COL.xp}` }} data-cx-qdot aria-hidden="true" /> : null}
                {tab === 'monsters' && e.fresh ? <span style={{ position: 'absolute', top: 3, right: 3, width: 7, height: 7, borderRadius: '50%', background: COL.accent }} aria-hidden="true" /> : null}
              </button>
            ) : <div key={'spare' + i} style={S_SPARE} aria-hidden="true" />))}
          </div>
          <div style={S_PAGER} data-cx-pager={pagerWords(g)}>
            <button type="button" style={pagerBtn(g.page <= 0)} disabled={g.page <= 0} aria-label={say(SAY, 'codexGrid.prevPage')} onClick={() => stepGrid(-1)}>{'‹'}</button>
            <span style={{ fontSize: 11, fontWeight: 850, color: COL.muted, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{pagerWords(g)}</span>
            <button type="button" style={pagerBtn(g.page >= g.pages - 1)} disabled={g.page >= g.pages - 1} aria-label={say(SAY, 'codexGrid.nextPage')} onClick={() => stepGrid(1)}>{'›'}</button>
          </div>
        </div>
        {cur ? <Card compact={compact} tiny={tiny} tab={tab} e={cur} side={side} chip={chip} setChip={setChip} back={back.length > 0} backQuest={back.length > 0 && back[back.length - 1].tab === 'quest'} onBack={goBack} link={link} onFull={setFull} onFolkQuest={openFolkQuest} familySource={back.at(-1)?.tab === 'monsters'} /> : null}
      </div>}
    </div>
  );
}

function Card({ compact, tiny, tab, e, side, chip, setChip, back, backQuest, onBack, link, onFull, onFolkQuest, familySource }) {
  const body = compact ? { ...S_CARD(side), padding: '3px 5px', gap: 2 } : S_CARD(side);
  const backBtn = back ? <button type="button" style={miniBtn} data-cx-back={backQuest ? 'quest' : ''} onClick={onBack}>{say(SAY, backQuest ? 'codexGrid.backQuest' : 'codexGrid.back')}</button> : null;
  const head = (art, sub, extra) => (
    <div style={S_HDR}>
      <div style={tiny ? { ...S_THUMB, width: 32, height: 32 } : S_THUMB}>{art}</div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <div style={S_NAME} data-cx-name>{e.name}</div>
        <div style={S_SUB}>{sub}</div>
      </div>
      {backBtn}{extra}
    </div>
  );
  const chips = (list) => (list.length ? (
    <div style={S_CHIPS}>
      {list.map((c) => (
        <span key={c.id} style={S_CHIP} data-cx-stat={c.id}>
          {c.icon ? <img src={c.icon} alt="" draggable={false} style={{ width: 12, height: 12, objectFit: 'contain' }} /> : null}
          {c.text}
        </span>
      ))}
    </div>
  ) : null);
  const section = (label, p) => (
    <div style={S_SEC}>
      <span style={S_SECLBL}>{label}</span>
      <ChipPager p={p} onStep={(d) => setChip(stepPage(p.page, d, p.pages))} />
    </div>
  );
  const itemPic = (c) => <Pic src={c.art} px={18} />;

  if (tab === 'monsters') {
    if (!e.met) {
      const p = chipPage([], 0);
      return (
        <div style={S_CARD(side)} data-cx-card={e.id} data-cx-known={0}>
          {head(<PetPortrait pet={{ kind: e.kind, stage: 1 }} size={tiny ? 28 : 34} shadow />, e.sub.join(' · '))}
          <div style={{ ...S_QUOTE, fontStyle: 'normal' }}>{e.hint}</div>
          <ChipGrid p={p} pic={itemPic} attr="data-cx-drop" />
        </div>
      );
    }
    const p = chipPage(e.loot.map((d) => ({ ...d, on: () => link('items', d.key) })), chip);
    /* v2.3.7243: the selected monster is already pictured on the left.
       Spend the space on four readable loot names and their actual odds. */
    const element = e.chips.find((c) => c.id === 'element');
    const inlinePager = tiny && !back;
    const pager = <ChipPager p={p} onStep={(dir) => setChip(stepPage(p.page, dir, p.pages))} />;
    return (
      <div style={{ ...S_CARD(side), padding: 4, gap: 2, containerType: 'inline-size' }} data-cx-card={e.id} data-cx-known={1}>
        <div style={{ ...S_HDR, gap: 3 }}>
          {backBtn}
          <div style={{ ...S_NAME, flex: 1, minWidth: 0, fontSize: tiny ? 12 : 14 }} data-cx-name>{e.name}</div>
          {inlinePager ? pager : null}
          <button type="button" style={{ ...miniBtn, color: '#ffda89', padding: '0 6px', height: 26 }} data-cx-full-open
            onClick={() => onFull(e.kind)} aria-label={say(SAY, 'codexGrid.fullPageAria')}>{say(SAY, 'codexGrid.fullPage')}</button>
        </div>
        {inlinePager ? null : compact ? (
          <div style={S_SEC}>
            <span style={{ ...S_SUB, color: '#c7ddf2' }}>{e.sub.slice(0, 2).join(' · ')}</span>
            {pager}
          </div>
        ) : (
          <>
            <div style={{ ...S_SUB, flex: 'none', color: '#bed2e4' }}>{e.sub.join(' · ')}</div>
            {section(element ? element.text : say(SAY, 'codexGrid.lootTable'), p)}
          </>
        )}
        <ChipGrid p={p} pic={itemPic} attr="data-cx-drop" drops />
      </div>
    );
  }

  if (tab === 'folk') {
    return (
      <div style={body} data-cx-card={e.id}>
        {head(<Pic src={e.portrait} px={tiny ? 28 : 36} />, [e.role, e.place].filter(Boolean).join(' · '))}
        {e.line ? <div style={S_QUOTE}>{e.line}</div> : null}
        {e.services.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 'none' }}>
            <span style={S_SECLBL}>{say(SAY, 'codexGrid.services')}</span>
            {chips(e.services.map((s, i) => ({ id: 'svc' + i, text: s })))}
          </div>
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 'none', marginTop: 'auto' }}>
          <span style={S_SECLBL}>{say(SAY, 'codexGrid.questsActions')}</span>
          {e.quests ? (
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" style={S_ACT} data-cx-quests aria-label={say(SAY, 'codexGrid.questsAria')}
                onClick={() => onFolkQuest(e.name)}>{say(SAY, 'codexGrid.quests')}</button>
            </div>
          ) : <span style={{ fontSize: 11, color: COL.muted }}>{say(SAY, 'codexGrid.noQuests')}</span>}
        </div>
      </div>
    );
  }

  if (tab === 'gather') {
    const p = chipPage(e.yields.map((y) => ({ ...y, on: () => link('items', y.key) })), chip);
    return (
      <div style={body} data-cx-card={e.id}>
        {head(<Pic src={e.art} px={30} />, e.sub.join(' · '))}
        {chips(e.chips)}
        {section(say(SAY, 'codexGrid.yield'), p)}
        <ChipGrid p={p} pic={itemPic} attr="data-cx-yield" />
      </div>
    );
  }

  /* an item: DROPPED BY / SOURCE, turned round from the monsters' and gatherings' tables */
  const sources = !familySource && e.field ? e.field : e.sources;
  const p = chipPage(sources.map((s) => ({ ...s, id: s.tab + ':' + s.id, on: () => link(s.tab, s.id) })), chip);
  const srcPic = (c) => c.tab === 'bestiary' ? <FieldPortrait entry={bestiaryEntry(c.kind)} size={18} />
    : c.tab === 'monsters' ? <PetPortrait pet={{ kind: c.kind, stage: 1 }} size={18} shadow={!c.met} /> : <Pic src={c.art} px={18} />;
  return (
    <div style={body} data-cx-card={e.id}>
      {head(<Pic src={e.art} px={30} />, e.type)}
      {e.desc ? <div style={{ ...S_QUOTE, fontStyle: 'normal', ...(tiny && { display: 'block', whiteSpace: 'nowrap', textOverflow: 'ellipsis', padding: '1px 6px' }) }} title={e.desc}>{e.desc}</div> : null}
      {section(say(SAY, 'codexGrid.droppedBy'), p)}
      {sources.length ? <ChipGrid p={p} pic={srcPic} attr="data-cx-source" /> : <span style={{ fontSize: 11, color: COL.muted }}>{say(SAY, 'codexGrid.noSource')}</span>}
    </div>
  );
}
