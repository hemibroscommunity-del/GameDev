/* ═══ v2.3.6938: THE ZERO-SCROLL CODEX'S TOWNSFOLK (card OG part 18) ═══
 *
 * The wireframe's NPCs tab (the game calls them townsfolk): a portrait tile,
 * a green dot when they give quests; a card with their name, "role · place",
 * one of their lines, SERVICES and QUESTS & ACTIONS.  Read from the page's
 * own tables, never beside them:
 *   who        the townsfolk who stand in the world: Mayor Bro on the Town
 *              Hall's steps (WHEEL_MAYOR_STEPS) and wheelBuildingDoors.js
 *              WHEEL_TOWNSFOLK, each with the door they stand at;
 *   name, role, portrait, line
 *              gameDisplay.js NPC_DATA (the name plate's `plateRole`, the
 *              dialogue's head `portrait`, the first of their `phrases`);
 *   place      the building at their door, by plan.js's name (the say table;
 *              codex-grid.test holds the words to plan.js);
 *   services   Diego's shop (`shop`) and the building a keeper opens
 *              (WHEEL_KEEPERS);
 *   quests     whether any of gameSystems.js QUEST_CHAINS is theirs (`npc`):
 *              its button opens the Quests tab, plainly.
 * The wireframe's Map button is LEFT OUT (as on every card): the world map's
 * road follows only a tracked quest; nothing on the page points it at a place.
 * The portraits are the dialogue window's heads (96 px webp), small, loaded
 * by the browser when the tab shows them and let go with the page. */
import { NPC_DATA } from '../../../data/gameDisplay.js';
import { QUEST_CHAINS } from '../../../data/gameSystems.js';
import { WHEEL_TOWNSFOLK, WHEEL_KEEPERS, WHEEL_MAYOR_STEPS } from '../../../data/wheelBuildingDoors.js';
import { say } from '../../../game/say.js';   /* spelt by its folder (guards/say.test reads the path) */
import { SAY } from '../../../data/say/codexGrid.js';

/** The building at plot `door`, by the world's own name. */
export function folkPlace(door) {
  switch (door) {
    case 'store': return say(SAY, 'codexGrid.placeStore');
    case 'gambling': return say(SAY, 'codexGrid.placeGambling');
    case 'blacksmith': return say(SAY, 'codexGrid.placeBlacksmith');
    case 'townhall': return say(SAY, 'codexGrid.placeTownhall');
    case 'woodworker': return say(SAY, 'codexGrid.placeWoodworker');
    case 'feedseed': return say(SAY, 'codexGrid.placeFeedseed');
    case 'bank': return say(SAY, 'codexGrid.placeBank');
    case 'saloon': return say(SAY, 'codexGrid.placeSaloon');
    case 'cookhouse': return say(SAY, 'codexGrid.placeCookhouse');
    case 'gemcutter': return say(SAY, 'codexGrid.placeGemcutter');
    case 'post': return say(SAY, 'codexGrid.placePost');
    case 'landoffice': return say(SAY, 'codexGrid.placeLandoffice');
    case 'hotel': return say(SAY, 'codexGrid.placeHotel');
    case 'guildhall': return say(SAY, 'codexGrid.placeGuildhall');
    case 'sheriff': return say(SAY, 'codexGrid.placeSheriff');
    case 'auction': return say(SAY, 'codexGrid.placeAuction');
    default: return say(SAY, 'codexGrid.placeTown');
  }
}

/** The townsfolk's entries, in the order the world places them (the Mayor
 *  first).  No copy is kept here (the Codex's useMemo holds its lists). */
export function codexFolk() {
  const byName = new Map();
  let mayor = null;
  for (const n of NPC_DATA) {
    if (n && n.name) byName.set(n.name, n);
    if (n && n.id === 'mayor_bro') mayor = n;
  }
  const givers = new Set();
  for (const c of Object.values(QUEST_CHAINS || {})) if (c && typeof c.npc === 'string') givers.add(c.npc);
  const who = (mayor ? [{ name: mayor.name, door: WHEEL_MAYOR_STEPS }] : []).concat(WHEEL_TOWNSFOLK);
  const out = [];
  const seen = new Set();
  for (const w of who) {
    const n = byName.get(w.name);
    if (!n || seen.has(n.id)) continue;
    seen.add(n.id);
    const services = [];
    if (n.shop) services.push(say(SAY, 'codexGrid.shop'));
    if (Object.prototype.hasOwnProperty.call(WHEEL_KEEPERS, n.name)) services.push(folkPlace(WHEEL_KEEPERS[n.name]));
    out.push(Object.freeze({
      id: n.id, name: n.name, role: n.plateRole || '', place: folkPlace(w.door),
      portrait: n.portrait || null, line: Array.isArray(n.phrases) && n.phrases.length ? String(n.phrases[0]) : '',
      services: Object.freeze(services), quests: givers.has(n.name),
    }));
  }
  return Object.freeze(out);
}
