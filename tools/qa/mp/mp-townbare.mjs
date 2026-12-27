/* v2.3.7064: the live world, not ?stalltown. The placeholder town buildings
 * and tents are absent; their keepers, door IDs, actual taps and walking
 * access remain. No separate world, no service changes. */
import * as H from './harness.mjs';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
export const lane = 'full';
const OUT = join(H.REPO, 'tools/qa/mp/out');
const KEEPERS = ['Mayor Bro', 'Guildmaster Gary', 'Sterling', 'Slim', 'Ace', 'Benny'];
const EDGE = ['townhall-1', 'guildhall-1', 'guildhall', 'bank-1', 'saloon-1', 'gambling-1', 'gambling', 'hotel-1'];
export async function run({ browser, wsPort, webPort, rec }) {
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'BareTown', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, dpr: 2, touch: true, lookDefault: true });
  const stop = H.keepAlive(P), errors = [];
  P.page.on('pageerror', (e) => errors.push(String(e).slice(0, 180)));
  try {
    await H.enterWorld(P, 150000);
    const folk = await H.waitFor(P, (S) => S.currentZone === 'wheel' && !S._zoneLoading && (S.npcs || []).length >= 21 ? S.npcs.map((n) => ({ id: n.id, name: n.name, keeperOf: n.keeperOf, x: n.x, y: n.y })) : null,
      Boolean, { timeout: 150000, label: 'live market townsfolk' });
    rec.ok('1. all six keepers remain in the live world', KEEPERS.every((name) => folk.some((n) => n.name === name)), folk.map((n) => n.name));
    const doors = await P.page.evaluate(() => window.__btWheelTownDoors.doors());
    rec.ok('2. all six original service positions coincide with the keepers', ['townhall', 'guildhall', 'bank', 'saloon', 'gambling', 'hotel'].every((id, i) => {
      const d = doors.find((q) => q.id === id), n = folk.find((q) => q.name === KEEPERS[i]);
      return d && n && Math.hypot(d.x - n.x, d.y - n.y) < 1;
    }), doors.map((d) => d.id));
    await H.waitFor(P, () => window.__btGroundCover?.(), (v) => !!v && v.inView > 0 && v.laid >= v.inView && !v.short, { timeout: 60000, label: 'starting terrain painted' });
    await P.page.screenshot({ path: join(OUT, 'townbare-start.png') });
    const initial = await P.page.evaluate(() => ({ art: window.__btStallArt(), gpu: window.__btGpuMb?.(), cover: window.__btGroundCover?.() }));
    rec.ok('3. hidden building pages are not loaded', ['townhall-1', 'bank-1', 'saloon-1', 'hotel-1'].every((k) => !initial.art.loaded.includes(k)), initial);
    const mayor = folk.find((n) => n.name === 'Mayor Bro');
    const hiddenFoot = await P.page.evaluate(({ x, y }) => ({ near: window.__btWheelObjects.near(x, y - 810, 250), blockers: window.__btWheelObjects.blockers() }), mayor);
    rec.ok('4. no hidden Town Hall object is indexed into the collision system', !hiddenFoot.near.some((n) => n.id.startsWith('townhall')), hiddenFoot.near);
    for (const name of ['Sterling', 'Slim', 'Guildmaster Gary', 'Benny']) {
      const n = folk.find((q) => q.name === name);
      await H.approachNpc(P, n.id).catch(() => false);
      const opened = await H.waitFor(P, () => { const card = document.querySelector('[data-building-panel]'); return card ? card.getAttribute('data-building-panel') : null; }, Boolean,
        { timeout: 6000, label: name + ' service' }).catch(() => null);
      rec.ok(`5. a real tap on ${name} still opens a service`, !!opened, opened);
      await P.page.evaluate(() => window.__btBuildingWindow.open(null));
      await H.closeNpcDialogue(P);
      await P.page.waitForTimeout(400);
      if (name === 'Sterling') {
        await H.waitFor(P, () => window.__btGroundCover?.(), (v) => !!v && v.inView > 0 && v.laid >= v.inView && !v.short, { timeout: 60000, label: 'bank terrain painted' });
        await P.page.screenshot({ path: join(OUT, 'townbare-bank.png') });
      }
    }
    const after = await P.page.evaluate(() => ({ art: window.__btStallArt(), gpu: window.__btGpuMb?.(), cover: window.__btGroundCover?.() }));
    rec.ok('6. no hidden building or tent is drawn even after visiting', EDGE.every((k) => !after.art.drawn.includes(k)), after);
    rec.ok('7. no page errors', !errors.length, errors);
  } finally { stop(); await P.ctx.close(); }
}
