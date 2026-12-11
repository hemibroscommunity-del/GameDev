/* ═══ v2.3.7117: THE SIDEWAYS PHONE'S TWO SIDE PANELS (card OG part 43) ═══
 *
 * The owner, 2026-12-11, with two mockups of the sideways screen: "Make
 * landscape look like this".  The world's two bars beside it (sheetGeometry
 * oneBandFootprint) hold a panel each while the band is open: the left your
 * bro (GearTab hands his Info card in, `left`), the right "Quest" with the
 * bell and the quest you follow, its giver's face beside it.  The boxes and
 * when they show: src/game/sidePanels.js.  Drawn in the page's body at fixed
 * places (the boxes are the window's pixels), under the band's own layer;
 * a press in them never reaches the world.
 *
 * THE QUEST LINE is the corner card's (src/ui/QuestCard.jsx, which draws
 * nothing while the HUD is up): the quest you track first, its title, its
 * count and its next step, a tap opens its page; between quests the tour's
 * next giver ("Talk to Mayor Bro"), taking no taps -- the coach's mayor card
 * on the world says the same and steps aside for it (game.css). */
import React from 'react';
import { createPortal } from 'react-dom';
import { COL } from './common.js';
import { FaceIcon } from './questParts.jsx';
import { QUEST_CHAINS, QUEST_STATUS, questObjectiveDone, questSteps } from '@/data/gameSystems.js';
import { tourOffer } from '@/game/questRoute.js';
import { TOUR_MEET } from '@/game/tour.js';
import { folkDisplayName } from '@/data/folkNames.js';
import { trackedFirst } from '@/game/trackedQuest.js';
import { questCardWords } from '@/game/questCard.js';
import { openQuestPage } from '@/ui/QuestCard.jsx';
import { SIDE_PANELS } from '@/game/sidePanels.js';
import { SAY } from '@/data/say/sidePanels.js';
import { say } from '@/game/say.js';

const FONT = 11;   /* the owner's floor */
const QUEST_ICON = '/icons/ui/panel-quests.webp';

/* what the line says: the quest you follow, or the tour's next giver, or nothing */
export function sideQuestLine(R, S) {
  if (!R) return null;
  const liveRpg = (S && S.rpg) || R;
  let active = Object.entries(R._quests || {})
    .filter(([, status]) => status === QUEST_STATUS.active)
    .map(([qid]) => QUEST_CHAINS[qid])
    .filter(Boolean);
  if (active.length === 0) {
    let to = null;
    try { to = tourOffer(liveRpg, S); } catch (e) { to = null; }
    /* A brand-new bro: the tour stays silent until the Mayor's first quest is in (questRoute.js tourOffer),
       because the coach's mayor card says it (QuestCoach.jsx 'mayor', preTutorial: no tutorial quest has any
       record).  That card steps aside for this panel (game.css), so the panel says it: the first run showed
       "No quest right now" beside the arrow on Mayor Bro. */
    if (!to) {
      const first = QUEST_CHAINS.tut_1;
      const rec = R._quests || {};
      if (!first || !first.npc || rec.tut_1 || rec.tut_2 || rec.tut_3 || rec.tut_4) return null;
      const who = folkDisplayName(first.npc) || first.npc;
      return { kind: 'tour', id: first.id, npc: first.npc, head: say(SAY, 'sidePanels.talk', { who }),
        sub: say(SAY, 'sidePanels.first'), count: '', ready: false };
    }
    const who = folkDisplayName(to.npc) || to.npc;
    return { kind: 'tour', id: to.quest.id, npc: to.npc, head: say(SAY, 'sidePanels.talk', { who }),
      sub: TOUR_MEET[to.npc] || '', count: '', ready: false };
  }
  active = trackedFirst(active.map((q) => ({ qid: q.id, q }))).map((e) => e.q);
  const q = active[0];
  let done = false;
  try { done = questObjectiveDone(q, S, R); } catch (e) { done = false; }
  let steps = null;
  try { steps = questSteps(q, R, S); } catch (e) { steps = null; }
  const w = questCardWords(q, { done, steps, rpg: liveRpg }) || {};
  return { kind: 'quest', id: q.id, npc: q.npc, head: w.title || q.title || '', sub: w.line || '', count: w.count || '', ready: done };
}

function SideQuest({ R, S, w }) {
  const P = SIDE_PANELS;
  const line = sideQuestLine(R, S);
  /* the head: the scroll where there is room, "Quest", and the bell's place at the right (AlertsBell draws it
     there: sidePanels.js sideBellBox) */
  const roomy = w >= 18 + 4 + 40 + 4 + P.BELL;
  return (
    <div data-side-quest={line ? line.kind : 'none'} style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0, flex: 1 }}>
      <div data-side-quest-head="" style={{ flex: 'none', height: P.BELL, display: 'flex', alignItems: 'center', gap: 4, paddingRight: P.BELL + 4 }}>
        {roomy ? <img src={QUEST_ICON} alt="" draggable={false} style={{ width: 18, height: 18, objectFit: 'contain', flex: 'none', pointerEvents: 'none' }} /> : null}
        <span style={{ fontSize: 13, fontWeight: 900, color: COL.accent, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{say(SAY, 'sidePanels.quest')}</span>
      </div>
      <div aria-hidden="true" style={{ flex: 'none', height: 1, background: COL.divider }} />
      {line ? (
        <div data-side-quest-line={line.id} data-side-quest-ready={line.ready ? '1' : '0'}
          role={line.kind === 'quest' ? 'button' : undefined}
          aria-label={line.kind === 'quest' ? say(SAY, 'sidePanels.openAria', { quest: line.head }) : undefined}
          onClick={line.kind === 'quest' ? (e) => { e.stopPropagation(); openQuestPage(line.id); } : undefined}
          style={{
            flex: 'none', display: 'flex', alignItems: 'flex-start', gap: 6, minWidth: 0, padding: '2px 0',
            cursor: line.kind === 'quest' ? 'pointer' : 'default', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
          }}>
          <FaceIcon npc={line.npc} kind={line.ready ? 'ready' : line.kind === 'tour' ? 'offer' : 'tracked'} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span data-side-quest-text="" style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.2, color: line.ready ? '#7FD69B' : COL.text, overflowWrap: 'anywhere' }}>
              {line.head}{line.count ? <span data-side-quest-count={line.count} style={{ color: COL.accent, fontVariantNumeric: 'tabular-nums' }}>{' ' + line.count}</span> : null}
            </span>
            {line.sub ? <span style={{ fontSize: FONT, fontWeight: 700, lineHeight: 1.25, color: COL.text2, overflowWrap: 'anywhere' }}>{line.sub}</span> : null}
          </div>
        </div>
      ) : (
        <span data-side-quest-none="" style={{ fontSize: FONT, fontWeight: 700, color: COL.text2 }}>{say(SAY, 'sidePanels.none')}</span>
      )}
    </div>
  );
}

/**
 * The two panels, drawn while `box.on` (GearTab mounts this only then).
 *   box   sidePanels.js sidePanelsBox's     left  the left panel's content (the bro's Info card)
 *   R, S  the character and the game's state (the quest line)
 */
export function SidePanels({ box, left, R, S }) {
  if (!box || !box.on || typeof document === 'undefined') return null;
  const P = SIDE_PANELS;
  const frame = (b, side, child) => (
    <div key={side} data-side-panel={side} data-gear-pane={'side-' + side} className="bt-noselect"
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed', left: b.x, top: b.y, width: b.w, height: b.h, zIndex: 29, boxSizing: 'border-box', padding: P.PAD,
        borderRadius: 10, background: COL.wellDeep, border: `1px solid ${COL.edgeWarm}`, color: COL.text,
        fontFamily: 'Source Sans 3, sans-serif', display: 'flex', flexDirection: 'column', overflow: 'hidden', touchAction: 'manipulation',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.45)',
      }}>{child}</div>
  );
  return createPortal(
    <>
      {frame(box.left, 'left', left)}
      {frame(box.right, 'right', <SideQuest R={R} S={S} w={Math.max(0, box.right.w - 2 * P.PAD - 2)} />)}
    </>,
    document.body,
  );
}
