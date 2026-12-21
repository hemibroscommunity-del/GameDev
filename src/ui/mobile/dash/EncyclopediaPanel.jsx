import React, { useEffect, useState } from 'react';
import { COL, panelStyle, getState } from './common.js';
import { MonsterCodex } from './MonsterCodex.jsx';   /* v2.3.3209: the monster codex */
import { takeCodexOpen, codexOpenWaiting } from '@/game/monsterCodex.js';   /* v2.3.3336: the NEW MONSTER card's tap */
import { CodexPage } from './CodexPage.jsx';   /* v2.3.6693: the Codex under the new dashboard (card UI2-codex) */
import { Bestiary, BestiaryDoor } from './Bestiary.jsx';
import { bestiaryEntry } from '@/data/bestiary.js';
import { ui2FrameOn } from '../ui2Frame.js';
import { CodexGrid } from './CodexGrid.jsx';   /* v2.3.6938: the zero-scroll Codex, the owner's wireframe v9.5 (card OG part 18) */
import { sw } from '@/game/switches.js';

/* v2.3.3209: 'Bestiary' -> 'Monsters', the monster codex (MonsterCodex.jsx).
   The old tab listed `rpg._seenMonsters || rpg.killedMonsters`, which nothing
   has written since the fights moved to the worker -- it was empty for
   everyone.  The worker counts the kills now (server/src/codex.js). */
const TABS = [
  { id: 'monsters',  label: 'Monsters' },
  { id: 'codex',     label: 'Codex' },
  { id: 'materials', label: 'Materials' },
  { id: 'zones',     label: 'Zones' },
];

/* v2.3.1232: Lantern Slate pass (docs/LANTERN-SLATE-SPEC.md) — category
   buttons become spec chips (32px pill; selected = brass-fill #3B3427
   + brass label instead of a solid brass slab), discovery rows go to
   44px with tabular ×counts right-aligned, and the empty state gets
   the codex icon at .4 opacity.  Tab state, the row-building switch
   and the 800ms refresh interval are unchanged. */
/* v2.3.1235: batch-1 rollout — the tappable chip button is now a
   transparent 44px-tall hitbox (contract: every interactive element
   ≥44×44) wrapping the 32px visual pill, so the approved chip look
   survives without an undersized touch target. */
const chipHit = {
  flex: '0 0 auto',
  minHeight: 44,
  padding: 0,
  margin: 0,
  background: 'transparent',
  border: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  cursor: 'pointer',
  touchAction: 'manipulation',
};
const chip = (active) => ({
  display: 'inline-flex',
  alignItems: 'center',
  height: 32,
  padding: '0 12px',
  background: active ? COL.accentFill : 'transparent',
  color: active ? COL.accent : COL.text2,
  border: `1px solid ${active ? COL.accent : COL.border}`,
  borderRadius: 999,
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 700,
  whiteSpace: 'nowrap',
});

/* ═══ v2.3.6693: UNDER THE FRAME, THE COLLECTION; UNDER ?ui2=0, TODAY'S CODEX (card UI2-codex) ═══
   The choice is made here, on the frame's own switch (as GearTab.jsx's
   GearTabChoice): CodexPage.jsx (the kit's collection; a monster's showcase
   and its doors are frame pages, dash/MonsterShowcase.jsx) or today's tabs
   and MonsterCodex.jsx, below, unchanged.  tools/guards/codex-mount.test.mjs
   follows the syntax tree from BottomDashboard's PANELS `encyclopedia`,
   through lazyPanels.js's import, to the page each way draws. */
const EncyclopediaChoice = () => {
  const frameOn = (() => { try { return ui2FrameOn(); } catch (e) { return false; } })();
  if (frameOn) return <CodexPage getS={getState} />;
  return <EncyclopediaFormer getS={getState} />;   /* the game's state handed down: the page's own reaches fell 3 -> 2 (open-hand.test) */
};
/* v2.3.6938 (card OG part 18; the owner, 2026-12-01, with the wireframe v9.5: "Modify the
   structures of quest and codex to be like this wireframe mockup"): under the former look the
   Codex is five folder tabs, a 2 x 3 paged grid and one card, nothing scrolling
   (dash/CodexGrid.jsx); `?cxgrid=0` today's tabs and MonsterCodex.jsx, below */
const EncyclopediaFormer = ({ getS }) => (sw('cxgrid') ? <EncyclopediaWas getS={getS} /> : <CodexGrid getS={getS} />);
export { EncyclopediaChoice as EncyclopediaPanel };

/* today's Codex (`?ui2=0`) */
const EncyclopediaWas = ({ getS }) => {
  const [tab, setTab] = useState('monsters');
  /* v2.3.3209: the monster page open (MonsterCodex.jsx).  These tabs step
     aside while one is, its header and tabs taking their place on the
     sheet's short height; "‹ All monsters" brings them back */
  /* v2.3.3336: opened by the NEW MONSTER card (src/ui/panels/NewMonsterCard.jsx)
     on that monster's page -- shown from the first render (codexOpenWaiting),
     taken by the effect below as it mounts, or after any render while it is
     up (the card's tap re-opens the dashboard, which renders this).  Taken in
     an effect, not the initializer: React may call an initializer twice. */
  const [monster, setMonster] = useState(() => codexOpenWaiting(getS()));
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force(v => v + 1), 800);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const k = takeCodexOpen(getS());
    if (k) { setTab('monsters'); setMonster(k); }
  });

  const S = getS();
  const R = S?.rpg || {};
  const seenCol       = R._seenCollisions || {};
  const seenMats      = R._seenMaterials || {};
  const seenZones     = R._visitedZones || R._seenZones || [];

  /* ═══ v2.3.3215: TABS WITH NOTHING IN THEM, FOR ANYONE, STEP ASIDE ═══
     The owner: "is there a way to display more data without needing to
     scroll down so much?"  The row of tabs over the monsters is 50 px of a
     ~190 px sheet, and three of its four tabs read lists nothing in the game
     writes any more (`_seenCollisions`, `_seenMaterials`, `_visitedZones`:
     grep finds no writer, only readers) -- "Nothing discovered in this
     category yet" for every player.  So the row shows only once one of them
     has something in it; the code that draws them is all still here. */
  const lists = {
    codex: Object.keys(seenCol).map(id => ({ id, label: id })),
    materials: Object.entries(seenMats).map(([id, n]) => ({ id, label: id, count: n })),
    zones: (Array.isArray(seenZones) ? seenZones : []).map(z => ({ id: z, label: z })),
  };
  const showTabs = lists.codex.length + lists.materials.length + lists.zones.length > 0;
  const cur = showTabs ? tab : 'monsters';
  const rows = cur === 'monsters' ? [] : lists[cur] || [];
  if (tab === 'bestiary' || bestiaryEntry(monster)) {
    return <Bestiary key={monster} S={S} initialId={monster} onClose={() => { setMonster(null); setTab('monsters'); }} />;
  }

  return (
    <div style={panelStyle}>
      <div data-cx-panel-tabs style={{ display: !showTabs || (cur === 'monsters' && monster) ? 'none' : 'flex', gap: 6, marginBottom: 6, overflowX: 'auto', padding: '2px 0' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={chipHit}>
            <span style={chip(t.id === cur)}>{t.label}</span>
          </button>
        ))}
      </div>
      {cur === 'monsters' && !monster ? <BestiaryDoor onClick={() => setTab('bestiary')} /> : null}
      {cur === 'monsters' ? <MonsterCodex open={monster} setOpen={setMonster} /> : rows.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          {/* v2.3.1235: batch-1 rollout — empty-state contract: icon ≤40px,
              message 13/700 secondary (was 44px icon + 13/400 muted). */}
          <img src="/icons/ui/nav-codex.webp" alt="" draggable={false}
            style={{ width: 40, height: 40, objectFit: 'contain', opacity: 0.4, margin: '0 auto' /* v2.3.1233: img{display:block} in game.css defeats textAlign centering */ }}
            onError={(e) => { e.currentTarget.replaceWith(document.createTextNode('📖')); }} />
          <div style={{ fontSize: 13, fontWeight: 700, color: COL.text2, marginTop: 6 }}>
            Nothing discovered in this category yet.
          </div>
        </div>
      ) : rows.map(r => (
        <div key={r.id} style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minHeight: 44,
          padding: '0 8px',
          borderBottom: `1px solid ${COL.divider}`,
        }}>
          {/* v2.3.1235: batch-1 rollout — type ladder: body 13 (was 13.5),
              row key number 16/700 tabular primary (was 14/700 secondary). */}
          <span style={{
            flex: 1, minWidth: 0, fontSize: 13, color: COL.text,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{r.label}</span>
          {r.count != null && (
            <span style={{ fontSize: 16, fontWeight: 700, color: COL.text, fontVariantNumeric: 'tabular-nums' }}>
              ×{r.count}
            </span>
          )}
        </div>
      ))}
    </div>
  );
};
