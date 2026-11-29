/* ═══ v2.3.6550: THE BUTTON UNDER THE THING (card CT part 17: the two-button trial, mode 5) ═══
 *
 * The owner, 2026-11-24, whole: "I'm also thinking contextual buttons like
 * mining fishing or interacting with npc should appear below the item instead
 * of having a dual purpose attack button. Attack button always stays attack".
 *
 * In the two buttons (`?manual=5`, latch.js twoButtonsLive) and only there:
 *
 *   - Attack NEVER harvests and never changes its word or picture (BroTown's
 *     stamp and press ask ctxButtonsLive and leave the harvest branch);
 *   - ONE button stands under the ONE nearest thing there is to do:
 *       a node (a tree, an ore vein, a fishing spot, a campfire) exactly when
 *         Attack would have become the harvest button before (the caller's
 *         S._btnHarvest: a node in reach with its tool held, no lock held, no
 *         monster within the perimeter's 220) -- its word CHOP, MINE, FISH or
 *         COOK, and a tap starts the work (`_startExtraction`,
 *         `_startCookingAtCampfire`);
 *       a harvest under way: the SAME button under its node, wearing the
 *         beat's word (PUMP, CHOP, REEL, FLIP; WAIT in the wind-up); its tap
 *         does nothing of its own -- the gesture layer (ExtractionSwipeLayer)
 *         anchors on this button while it shows and takes the beat there;
 *       a townsperson within CTX_TALK_REACH (120 px) when nothing is in a
 *         fight (no lock, no monster in the perimeter): TALK, and a tap talks
 *         as a tap on him does (BroTown's tapNpcAtCss, his own door).  Nothing
 *         opens by itself: the button only offers (the standing rule: talking
 *         is a tap, never a walk-up opener).
 *     A node and a townsperson both near: the nearer one (one button at a time).
 *   - `?ctxbuttons=0`: no button, and in mode 5 Attack harvests as before.
 *
 * Doors and the notice board stay taps on the world (not here).
 *
 * Pure rules: no DOM, no game state of its own.  Four imports, the page's
 * switch reader (switches.js), mode 5's gate (latch.js twoButtonsLive), its
 * words (data/say/contextButton.js) and their reader (say.js), by relative
 * paths: tools/guards/context-button.test.mjs plays it bare.  The DOM button is
 * src/ui/panels/ContextButton.jsx (one reused element, moved by transform).
 */
import { readerFor, sw } from './switches.js';
import { twoButtonsLive } from './latch.js';
import { say } from '../game/say.js';   /* spelt by its folder (guards/say.test reads the path) */
import { SAY } from '../data/say/contextButton.js';   /* its words (docs/specs/player-words.md) */
import { NPC_PLATE_DROP_FRAC } from '../rendering/tables/townsfolk.js';   /* v2.3.6553: the name tag's drop, the renderer's own number (a table: no imports) */

/** How near a townsperson stands for his TALK button (world px, from the
 *  bro's feet to his).  v2.3.6550: between _nearNpc's 90 (the E key) and the
 *  tap's reach (NPC_TAP_REACH 300): "close", the brief's about 120. */
export const CTX_TALK_REACH = 120;

/** The node's word before the work starts (its skill's verb). */
export const CTX_NODE_WORDS = Object.freeze({ tree: say(SAY, 'contextButton.chop'), oreVein: say(SAY, 'contextButton.mine'), fishSpot: say(SAY, 'contextButton.fish'), campfire: say(SAY, 'contextButton.cook') });
/** The beat's word while the window is open: Attack's own words before
 *  v2.3.6550 (BroTown's stamp), moved here for mode 5. */
export const CTX_BEAT_WORDS = Object.freeze({ mining: say(SAY, 'contextButton.pump'), woodcutting: say(SAY, 'contextButton.chop'), fishing: say(SAY, 'contextButton.reel'), cooking: say(SAY, 'contextButton.flip') });
/** The kinds of button, and what a tap on each does (ctxTap). */
export const CTX_KINDS = Object.freeze(['node', 'beat', 'talk']);

/** The switch: on unless `?ctxbuttons=0`.  `search` reads that address
 *  instead of the page's (the suite's). */
export function ctxButtonsOn(search) {
  return !(typeof search === 'string' ? readerFor(search).sw('ctxbuttons') : sw('ctxbuttons'));
}

/** The whole gate: mode 5 on a touch screen, and the switch on. */
export function ctxButtonsLive() {
  return twoButtonsLive() && ctxButtonsOn();
}

/* ═══ v2.3.6922: HARVEST BACK ON ATTACK IN THE TWO BUTTONS (card OG) ═══
   The owner, 2026-11-29: "the former contextual gestures for resource
   harvesting were better"; asked "Do you want to keep the two-button
   controls, with only harvesting moved back onto the Attack button?": "Yes
   to 2 button controls. Yes harvest back to attack button. Keep magic and bow
   as joystick in place of attack button".  So in the two buttons the button
   under a node (CHOP, MINE, FISH, COOK and the beat's word) is gone by
   default: Attack is the harvest button again beside a node (its picture,
   its press, the beat on it), as under `?ctxbuttons=0`.  TALK under a
   townsperson STAYS (the owner asked for it on 2026-11-24 and has not asked
   for it to go), so this is its own switch, not `ctxbuttons`: `?ctxharvest=1`
   brings the button under the node back (v2.3.6550 to v2.3.6921).  The bow's
   and the staff's stick (rangedStick.js) are untouched: a harvest needs its
   tool in hand. */
/** The button under a node wanted: only with `?ctxharvest=1`.  `search`
 *  reads that address instead of the page's (the suite's). */
export function ctxHarvestOn(search) {
  return typeof search === 'string' ? readerFor(search).sw('ctxharvest') : sw('ctxharvest');
}

/** Is the harvest the button under the node's (and not Attack's) now: the
 *  buttons under things live, and `?ctxharvest=1`. */
export function ctxHarvestLive() {
  return ctxButtonsLive() && ctxHarvestOn();
}

/** The skill a node is worked with (a campfire cooks): the four kinds
 *  Attack's press started before v2.3.6550, and null for any other. */
export function ctxSkillOf(node, campfire) {
  if (!node) return null;
  if (node === campfire || node.nodeType === 'campfire') return 'cooking';
  if (node.nodeType === 'tree') return 'woodcutting';
  if (node.nodeType === 'fishSpot') return 'fishing';
  if (node.nodeType === 'oreVein') return 'mining';
  return null;   /* not a kind Attack's press worked before (its four) */
}

function d2(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/** The node a harvest under way works: its own reference while alive, else
 *  the node of its id, else the fire it cooks at; null when none is found. */
export function ctxExtractionNode(S, ex) {
  if (!ex) return null;
  if (ex.nodeRef && ex.nodeRef.alive !== false) return ex.nodeRef;
  if (ex.nodeId != null && Array.isArray(S.gatherNodes)) {
    for (let i = 0; i < S.gatherNodes.length; i++) {
      const n = S.gatherNodes[i];
      if (n && n.id === ex.nodeId) return n;
    }
  }
  if (ex.skill === 'cooking' && S._campfire) return S._campfire;
  return null;
}

/**
 * The one button this frame, or null.
 *   S     the state: S.player, S.rpg.hp, S._uiBusy, S._extraction,
 *         S._btnHarvest, S._nearNode, S._campfire, S.gatherNodes, S.npcs
 *   o     { live: the switch and mode 5 (ctxButtonsLive), harvest: false when
 *         Attack is the harvest button (v2.3.6922: ctxHarvestLive), busy: a lock held or
 *         a monster in the perimeter, npcsHere: townsfolk talk in this zone,
 *         shown: the controls are on screen }
 * Returns { kind, thing, word, skill }: kind 'beat' (a harvest under way),
 * 'node' (today's harvest condition) or 'talk'.
 */
export function ctxPick(S, o) {
  if (!S || !o || !o.live || !o.shown || !S.player) return null;
  /* a panel over the world (the window door's `panel`: S._uiBusy), or the
     bro down: nothing to offer */
  if (S._uiBusy) return null;
  if (S.rpg && typeof S.rpg.hp === 'number' && S.rpg.hp <= 0) return null;
  const P = S.player;
  const ex = S._extraction;
  /* v2.3.6922: `o.harvest` false (ctxHarvestLive): Attack is the harvest
     button, so nothing stands under a node, and nothing during the work */
  if (ex && o.harvest === false) return null;
  if (ex) {
    const n = ctxExtractionNode(S, ex);
    if (!n) return null;
    const word = ex.status === 'ready' ? (CTX_BEAT_WORDS[ex.skill] || say(SAY, 'contextButton.go')) : say(SAY, 'contextButton.wait');
    return { kind: 'beat', thing: n, word: word, skill: ex.skill || ctxSkillOf(n, S._campfire) };
  }
  let best = null, bestD = Infinity;
  const sk = (o.harvest !== false && S._btnHarvest && S._nearNode) ? ctxSkillOf(S._nearNode, S._campfire) : null;   /* v2.3.6922: + o.harvest */
  if (sk) {
    const n = S._nearNode;
    best = { kind: 'node', thing: n, word: sk === 'cooking' ? CTX_NODE_WORDS.campfire : CTX_NODE_WORDS[n.nodeType], skill: sk };
    bestD = d2(n, P);
  }
  if (!o.busy && o.npcsHere && Array.isArray(S.npcs)) {
    const r2 = CTX_TALK_REACH * CTX_TALK_REACH;
    for (let i = 0; i < S.npcs.length; i++) {
      const npc = S.npcs[i];
      if (!npc || npc.alive === false) continue;
      const dd = d2(npc, P);
      if (dd <= r2 && dd < bestD) { bestD = dd; best = { kind: 'talk', thing: npc, word: say(SAY, 'contextButton.talk'), skill: null }; }
    }
  }
  return best;
}

/* ═══ v2.3.6552: WHAT THE BUTTON WEARS (card CT part 19) ═══
 * The owner, 2026-11-25, with a picture: "Your talk button is intrusive use
 * the left icon I attached here instead (ignore the right one)."  TALK is the
 * owner's pill (a dark slate pill, a gold rim, a cream speech bubble with
 * three dots; tools/ui/cut-talk-pill.mjs, src/data/talkPill.js): the
 * picture IS the button, no brass plate behind it, no word drawn (its name,
 * "Talk", for a screen reader only).  CHOP, MINE, FISH, COOK and the beats
 * keep the brass word button with the skill's picture, as part 17 made them.
 * The pick (ctxPick) is unchanged: its word stays TALK for the probe; only
 * what is DRAWN changes, here, and the panel (ContextButton.jsx) writes it. */
/** TALK's picture as drawn (CSS px: the file's 132 x 91 at 3 device pixels a
 *  point), and the touch box round it (invisible: past 44 points). */
export const CTX_TALK_W = 44;
export const CTX_TALK_H = 30;
export const CTX_TOUCH = 48;
/** The picture a TALK button wears (the panel's data-ctx-icon). */
export const CTX_TALK_PIC = 'talk';

/**
 * What a pick is drawn as: { plate: the brass word button (true) or the
 * picture alone (false), word: the word drawn ('' for none), pic: the
 * picture shown ('talk', a skill, or 'none'), label: the element's
 * accessible name }.  Null for no pick.
 */
export function ctxLook(pick) {
  if (!pick) return null;
  if (pick.kind === 'talk') return { plate: false, word: '', pic: CTX_TALK_PIC, label: say(SAY, 'contextButton.talkLabel') };
  return { plate: true, word: pick.word, pic: pick.skill || 'none', label: say(SAY, 'contextButton.label') };
}

/** Below a thing's feet, how far the button's centre sits (CSS px): CHOP,
 *  MINE, FISH, COOK and the beats (a townsperson's: ctxTalkBelow). */
export const CTX_BELOW_CSS = 34;

/* ═══ v2.3.6553: TALK STANDS BELOW THE NAME TAG (card CT part 21) ═══
 * The owner, 2026-11-25: "Talk icon below npc".  Part 19 hung the pill
 * CTX_BELOW_CSS under his feet, where the old TALK button stood: over his
 * name tag and his "1 quest available" line.  A townsperson's pill now
 * stands below everything written under him, CTX_TALK_GAP under the lowest
 * line, centred on him; never over either.  A RULE in the labels' known
 * sizes, never a measure of the page a frame (the thread law,
 * docs/specs/layout-reads.md).  The renderer's numbers (read, unchanged):
 *  - the tag's top hangs off his figure's own height, max(14,
 *    round(figH * NPC_PLATE_DROP_FRAC)) world px under his feet
 *    (entityRenderer v2.3.2069; ctxPlateTop), so it rides the view's scale;
 *  - the tag itself is held one size on screen (_fitPlateToZoom: its 13 px
 *    name on one line, 14 tall, plus 6: CTX_PLATE_CSS, 20; the hold's 0.2-3 clamp bites
 *    only past a view of 5x or under a third: never in play);
 *  - the offer line (his marker the offer's, '\u2757': v2.3.3600) is a child
 *    of the tag, its middle 13 under the tag's foot, its 13 px stroked words
 *    inked 7 under their middle: its foot CTX_QUEST_CSS (20) under the tag's (the line shows
 *    or not: ctxScreen reads his marker, the same field the renderer reads).
 * The view's foot still holds the pill on the screen (ctxScreen's clamp). */
export const CTX_PLATE_CSS = 20;   /* measured: mp-contextbuttons' 3x shot, Mayor Bro's tag 170-189 CSS px */
export const CTX_QUEST_CSS = 20;   /* measured: his line inked 197-209, the tag's foot 190 */
export const CTX_TALK_GAP = 6;
/** His marker when the offer's line shows (BroTown's questline sets it). */
export const CTX_QUEST_OFFER = '\u2757';

/** The name tag's top under his feet (world px), from his figure's height
 *  (world px, npcFigureHeight: the frame passes it). */
export function ctxPlateTop(figH) {
  return Math.max(14, Math.round((figH > 0 ? figH : 0) * NPC_PLATE_DROP_FRAC));
}

/** Under the tag's top, how far the pill's centre sits (CSS px): the tag,
 *  the quest line when it shows, the gap, half the pill. */
export function ctxTalkBelow(questShown) {
  return CTX_PLATE_CSS + (questShown ? CTX_QUEST_CSS : 0) + CTX_TALK_GAP + CTX_TALK_H / 2;
}

/**
 * Where the button's centre goes on the page (CSS px), on whole device
 * pixels so it does not shimmer as the camera (itself on whole device
 * pixels) moves.  `box` is the canvas's place on the page (mayorScreen.js
 * canvasPlace: kept, never measured here; its `vh` the window's height),
 * `dpr` the device's pixel ratio, `figH` a townsperson's figure height
 * (world px; v2.3.6553: where his name tag hangs).  A centre past the
 * window's foot is held CTX_TOUCH / 2 inside it.  Null when anything is
 * missing.
 */
export function ctxScreen(pick, cam, sx, sy, box, dpr, figH) {
  if (!pick || !pick.thing || !cam || !box) return null;
  const t = pick.thing;
  const x = typeof t.renderX === 'number' ? t.renderX : t.x;
  const y = typeof t.renderY === 'number' ? t.renderY : t.y;
  const talk = pick.kind === 'talk';
  const foot = talk ? ctxPlateTop(figH) : 0;
  const cx = box.left + (x - cam.x) * (sx || 1);
  let cy = box.top + (y + foot - cam.y) * (sy || 1) + (talk ? ctxTalkBelow(t._questMarker === CTX_QUEST_OFFER) : CTX_BELOW_CSS);
  if (!isFinite(cx) || !isFinite(cy)) return null;
  if (box.vh > 0 && cy > box.vh - CTX_TOUCH / 2) cy = box.vh - CTX_TOUCH / 2;
  const k = dpr > 0 ? dpr : 1;
  return { x: Math.round(cx * k) / k, y: Math.round(cy * k) / k };
}

/**
 * A tap on the button.  `acts` = { extract(node, skill), cook(fire),
 * talk(npc) }, the screens' own doors.  Returns what it did: 'extract',
 * 'cook', 'talk', or null (a beat: the gesture layer's; nothing picked; a
 * node of no skill).  v2.3.6550: also Attack's own harvest press in modes 1
 * to 4 and with `?ctxbuttons=0` ({kind 'node', skill ctxSkillOf(node)}: its
 * four kinds by nodeType, the mapping it had inline).
 */
export function ctxTap(pick, acts) {
  if (!pick || !pick.thing || !acts) return null;
  if (pick.kind === 'talk') { acts.talk(pick.thing); return 'talk'; }
  if (pick.kind !== 'node' || !pick.skill) return null;
  if (pick.skill === 'cooking') { acts.cook(pick.thing); return 'cook'; }
  acts.extract(pick.thing, pick.skill);
  return 'extract';
}
