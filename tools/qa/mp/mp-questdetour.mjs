/* v2.3.6622: choose Carrot Comeback first, while the Mayor's snowmen
   still need ore and fish. Seed the earlier hand-in and watering only.
   The Farmer's offer, his last line and the claim go through the phone. */
import * as H from './harness.mjs';
export const lane = 'full';

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Detour', wsPort, webPort,
    world: 'wheel', touch: true, viewport: { width: 390, height: 844 } });
  try {
    await H.enterWorld(P);
    const myId = await H.waitFor(P,
      S => S.currentZone === 'wheel' && !S._zoneLoading && S._rpgFromServer && S.myId,
      id => typeof id === 'string' && !!id, { timeout: 120000, label: 'player in BroTown' });
    // The phone predicts both transitions. Check the worker's save separately.
    const saved = async (state) => {
      const end = Date.now() + 12000;
      let quests;
      do {
        quests = (await H.adminPlayer(wsPort, myId)).rpg?._quests;
        if (quests?.farm_1 === state) break;
        await P.page.waitForTimeout(400);
      } while (Date.now() < end);
      return rec.ok('Worker recorded Carrot Comeback as ' + state, quests?.farm_1 === state, quests);
    };

    const jump = await H.devOp(wsPort, 'tour', myId, { at: 'smith_1' });
    if (!rec.ok('Only Into the Blue has been handed in', jump.ok && jump.step === 2, jump)) return;
    await H.waitFor(P, (S) => S.npcs?.find(n => n.id === 'farmer_bro')?._questMarker,
      pin => pin === '❗', { label: 'Farmer Bro offering carrots' });
    const offered = await H.approachNpc(P, 'farmer_bro') && await H.advanceNpcDialogue(P) === 'offer';
    if (!rec.ok('Accept Carrot Comeback before visiting the forge', offered && await H.confirmQuestOffer(P))) return;
    if (!await saved('active')) return;
    await H.leaveNpc(P, 'farmer_bro');

    const watered = await H.devOp(wsPort, 'questcount', myId, { quest: 'farm_1', n: 3 });
    if (!rec.ok('Three beds watered', watered.ok, watered)) return;
    await H.waitFor(P, (S) => S.rpg?._questKills?.farm_1, n => n === 3, { label: 'watering progress' });
    const ready = await H.approachNpc(P, 'farmer_bro') && await H.claimOnLastLine(P, { press: false });
    if (!rec.ok('Farmer Bro offers the reward', ready)) return;
    const line = await P.page.locator('.bt-npcdlg-text').innerText();
    rec.ok('Farmer Bro sends us to Blacksmith Bro at the forge while the Mayor is locked',
      /Blacksmith Bro at the forge/i.test(line) && !/Mayor Bro/i.test(line), line);
    if (!rec.ok('Claim the carrot reward', await H.claimOnLastLine(P))) return;
    if (!await saved('turnedIn')) return;
    const road = await H.waitFor(P, () => window.__btMinimap?.quest?.npc,
      name => name === 'Blacksmith Bro', { label: 'gold road to the forge' });
    rec.ok('The gold road agrees with the Farmer', line.includes(road), { line, road });
  } finally {
    await P.ctx.close();
  }
}
