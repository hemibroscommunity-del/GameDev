/* ═══ v2.3.6937: THE QUESTS TAB AS A RAIL AND ONE CARD (card OG part 17) ═══
 *
 * The owner, 2026-12-01, with their wireframe (docs/design/owner-2026-12-01-
 * quests-codex/WIREFRAME-v9.5.html): "Modify the structures of quest and
 * codex to be like this wireframe mockup."  Its Quests: four folder tabs
 * (Active | Daily | Open | Done); on the left a narrow rail of quest tiles
 * (the thing's picture, a star when tracked, a corner badge: "6/10", a tick
 * when ready, "!" for one on offer); on the right ONE quest card (the giver's
 * face, a tap shows their line; the title; "giver · place"; the star; the
 * objective with its count and bar; the reward chips; Gold Road and Codex).
 *
 * THE RULES ARE HERE (node tests them: tools/guards/quest-cards.test.mjs);
 * the drawing is src/ui/mobile/dash/QuestCards.jsx.  Everything is read from
 * today's journal (questJournalList / questJournalPage): nothing new on the
 * wire, no quest's state touched, no number the page does not hold.
 * Imports nothing, so node can test it.
 */

/** The four tabs, in the wireframe's order. */
export const QUEST_CARD_TABS = Object.freeze(['active', 'daily', 'open', 'done']);

/** Where the tab opens when nothing was chosen yet: your quests in hand, else
 *  one on offer (the old landing listed offers under its empty line), else
 *  the ones handed in; Active when there is nothing at all. */
export function cardTabStart(L) {
  if (L && L.active && L.active.length) return 'active';
  if (L && L.available && L.available.length) return 'open';
  if (L && L.done && L.done.length) return 'done';
  return 'active';
}

/** The tab a quest's id lives in (a road that names a quest opens there), or null. */
export function cardTabOf(L, id) {
  if (!L || typeof id !== 'string') return null;
  if ((L.active || []).some((r) => r.id === id)) return 'active';
  if ((L.available || []).some((r) => r.id === id)) return 'open';
  if ((L.done || []).some((r) => r.id === id)) return 'done';
  return null;
}

/** The rail of a tab: [{ id, npc, title, ready, tracked, group, badge }].
 *  `counts` id -> { have, n } (the journal's count, where the quest counts).
 *  The badge: a tick once it can be handed in, "have/n" while it counts,
 *  "!" for one on offer, a tick for one handed in; none where the game
 *  holds no number (never invented).  Daily has no rail (the game's daily
 *  is its rewards card, not quests). */
export function cardRail(L, tab, counts) {
  if (!L) return [];
  const c = counts || Object.create(null);
  if (tab === 'active') {
    return (L.active || []).map((r) => {
      const n = Object.prototype.hasOwnProperty.call(c, r.id) ? c[r.id] : null;
      const badge = r.ready ? { kind: 'ready', text: '✓' }
        : n && n.n > 0 ? { kind: 'count', text: n.have + '/' + n.n } : null;
      return { id: r.id, npc: r.npc || '', title: r.title, ready: !!r.ready, tracked: !!r.tracked, group: 'active', badge };
    });
  }
  if (tab === 'open') {
    return (L.available || []).map((r) => ({ id: r.id, npc: r.npc || '', title: r.title, ready: false, tracked: false, group: 'available', badge: { kind: 'open', text: '!' } }));
  }
  if (tab === 'done') {
    return (L.done || []).map((r) => ({ id: r.id, npc: r.npc || '', title: r.title, ready: false, tracked: false, group: 'done', badge: { kind: 'done', text: '✓' } }));
  }
  return [];
}

/** The quest the card shows: the one chosen if it is still in the rail, else
 *  the first (the tracked one leads Active: the journal's own order). */
export function cardPick(rail, chosen) {
  if (!rail || !rail.length) return null;
  if (typeof chosen === 'string' && rail.some((r) => r.id === chosen)) return chosen;
  return rail[0].id;
}

/** Which of the giver's lines the face's bubble says: what they said when
 *  they offered it, while it waits ("start"); when it is all there or handed
 *  in ("complete"); while you work on it ("progress"): the same choice as the
 *  giver's own window (src/ui/panels/QuestPanel.jsx _speech). */
export function speechKey(status) {
  if (status === 'available' || status === 'locked') return 'start';
  if (status === 'ready' || status === 'done') return 'complete';
  return 'progress';
}

/** The giver's line for `status` from the quest's own dialogue, or '' (no bubble). */
export function speechLine(quest, status) {
  const d = quest && quest.dialogue;
  if (!d || typeof d !== 'object') return '';
  const s = d[speechKey(status)];
  return typeof s === 'string' ? s.trim() : '';
}

/** The line under the title: "giver · place".  The journal's WHERE for a
 *  hand-in or an offer already names the giver ("Mayor Bro, Town Hall"), so
 *  it stands alone; a handed-in quest has no place, so the giver alone. */
export function cardSubline(giver, whereText) {
  const g = typeof giver === 'string' ? giver : '';
  const w = typeof whereText === 'string' ? whereText : '';
  if (!w) return g;
  if (!g || w.indexOf(g + ',') === 0 || w === g) return w;
  return g + ' · ' + w;
}

/** The card's footer: Gold Road where the world map can show the road (the
 *  journal's WHERE says so), and the Codex door always.  The game hands a
 *  quest in only at its giver, in the world, so there is no Turn In here: a
 *  ready quest's card says "Ready! Return to <giver>" and its Gold Road leads
 *  to them.  v2.3.6939: `codex` false leaves the Codex door out. */
export function cardActions(page, codex) {
  const out = [];
  if (page && page.where && page.where.map) out.push('road');
  /* v2.3.6939 (card OG part 19): the Codex door only where the quest names something the Codex
     holds (questCodexAim), as the owner's wireframe draws it (its button only when the quest has a
     codexId); `codex` left out (or `?cxgrid=0`'s plain door) keeps it always */
  if (codex !== false) out.push('codex');
  return out;
}

/* ═══ v2.3.6939: THE DEEP LINKS BETWEEN QUESTS AND THE CODEX (card OG part 19) ═══
 * The owner, 2026-12-01, asked "the quest card's 'Codex' button currently just opens the Codex.
 * Shall I have it jump straight to that quest's monster, and a townsperson's Quests button jump
 * to their quest, as your wireframe shows? I recommend yes": "Yes do your recommended". */

/* the three gatherings a quest's step can name (codexBook.js GATHERS' nodes) */
const AIM_NODES = Object.freeze(['oreVein', 'tree', 'fishSpot']);

/** What a quest's Codex button aims at: { key } (the bag key the quest asks you to bring: a
 *  monster's remains, an ore, a log) or { node } (a step at a gathering), else null (the quest
 *  names nothing the Codex holds: a forge, a visit, a race).  The Codex turns it into its entry
 *  (codexGrid.js codexAimEntry): the quest's own data only, nothing guessed from its words. */
export function questCodexAim(quest) {
  if (!quest) return null;
  const need = quest.need;
  if (need && typeof need.key === 'string' && need.key) return { key: need.key };
  const steps = Array.isArray(quest.steps) ? quest.steps : [];
  for (const st of steps) if (st && AIM_NODES.includes(st.node)) return { node: st.node };
  return null;
}

/** A townsperson's quest for their Codex card's Quests button: the one of theirs you hold
 *  (Active) first, else one on offer (Untaken), else one handed in (Done, the latest first, as
 *  the list holds them); null when none.  `npcOf(id)` names a done quest's giver (the journal's
 *  done rows carry no giver). */
export function folkQuestPick(L, npc, npcOf) {
  if (!L || typeof npc !== 'string' || !npc) return null;
  const a = (L.active || []).find((r) => r && r.npc === npc);
  if (a) return a.id;
  const o = (L.available || []).find((r) => r && r.npc === npc);
  if (o) return o.id;
  const giver = typeof npcOf === 'function' ? npcOf : () => null;
  const d = (L.done || []).find((r) => { try { return r && giver(r.id) === npc; } catch (e) { return false; } });
  return d ? d.id : null;
}
