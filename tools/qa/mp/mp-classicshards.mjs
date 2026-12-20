/* v2.3.7431: the Bag on a phone, a real worker and a Classic Bro.
   Select one of three equipped weapons, check the returned player state,
   exercise the original sword pose and rejoin with the same character. */
import * as H from './harness.mjs';
export const lane = 'full';
const init = `
  localStorage.setItem('bt_bro_style', 'classic');
  localStorage.setItem('bt-headwear', 'wizard-hat');
  localStorage.setItem('bt-facialhair', 'braided');
  localStorage.setItem('bt-shirt', 'bolt');`;

// As in mp-newbro, sample the pose mid-swing without sending a combat claim.
async function swingPoses() {
  const now = Date.now;
  const S = window._gameState.current;
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
  let count = 0;
  try {
    for (let i = 0; i < 8; i++) {
      const t = now();
      S._aimAngle = i * Math.PI / 4;
      S.isSwinging = true;
      S.swingTimer = t;
      window.__btNewBroSwing = window.__btSwingZ = null;
      Date.now = () => t + 100;
      await tick(); await tick(); await tick();
      const z = window.__btSwingZ;
      if (z?.sheet && z.bodyIdx >= 0 && z.weaponIdx >= 0 && z.weaponVisible && !window.__btNewBroSwing) count++;
      Date.now = now;
      S.isSwinging = false;
      await tick();
    }
  } finally { Date.now = now; S.isSwinging = false; }
  return count;
}

function gear(S) {
  const r = S.rpg || {};
  return {
    type: r.weapon?.type, gid: r.weapon?.gid, cap: S._serverCaps?.weaponshard,
    count: r.inventory?.shard_ember, element: r.weapon?.element1, source: r.weapon?.shardLand,
    bow: r.rangedWeapon?.type, bowElement: r.rangedWeapon?.element1,
    staff: r.staffWeapon?.type, staffElement: r.staffWeapon?.element1,
  };
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Shardrun', wsPort, webPort, world: 'wheel',
    viewport: { width: 430, height: 932 }, touch: true, dpr: 1, query: 'menus3=1', init });
  const { page } = P;
  const wait = ms => page.waitForTimeout(ms);
  const shot = name => page.screenshot({ path: 'tools/qa/out/classicshards-' + name + '.png' });
  const tap = async sel => { await page.locator(sel).first().tap({ timeout: 18000 }); await wait(450); };
  const join = async () => {
    await H.enterWorld(P, 240000);
    await H.waitFor(P, S => S.currentZone === 'wheel' && !S._zoneLoading, v => v,
      { timeout: 150000, label: 'BroTown ready' });
  };
  try {
    await join();
    await H.pastWelcome(P, 25000);
    const me = await H.readState(P, S => S.myId);
    await H.devOp(wsPort, 'quests', me, {});
    await H.armWorker(P, wsPort, me);
    await H.grant(wsPort, me, 'item', { invKey: 'shard_ember', count: 3 });
    await H.equipWeapon(P, 'greatsword', 'weapon', 'melee');
    const before = await H.waitFor(P, gear, w => w.count === 3 && w.type === 'greatsword' && w.bow && w.staff,
      { timeout: 30000, label: 'all three weapons and three shards' });
    rec.ok('the worker offers direct use on a clean weapon', !!before.cap && !before.element, before);
    const style = await page.evaluate(() => {
      const d = window._pixiRenderer.playerDisplayRaw();
      const body = d._spriteBody;
      return localStorage.getItem('bt_bro_style') === 'classic' && body?.visible && body.texture?.width > 1
        && !body.texture._btNewBro && !d._classicFilter && !d._classicHud;
    });
    rec.ok('Classic uses the original in-world body without conversion', !!style);
    await tap('[data-menus3-dock="bro"]');
    await tap('[data-m3-tile="item:shard_ember"]');
    rec.ok('the card uses the shard catalog name', await page.locator('[data-m3-item-name="Lava Shard"]').count() === 1);
    await tap('[data-m3-act="applyShard"]');
    await tap('[data-shard-slot="weapon"]');
    await shot('choose');
    await tap('[data-shard-confirm]');
    await page.locator('[data-shard-applied="weapon"]').waitFor({ timeout: 18000 });
    const infused = w => w.count === 2 && w.element === 'flame' && w.source === 'ember'
      && w.gid === before.gid && w.type === before.type && w.bow && w.staff && !w.bowElement && !w.staffElement;
    const after = await H.waitFor(P, gear, infused, { label: 'one shard spent' });
    rec.ok('one Lava Shard spent on the Greatsword only', !!after, after);
    await shot('result');
    await page.locator('[data-shard-picker="ember"] [data-shell-foot] button.bt-chisel').tap();
    await wait(500);
    await page.touchscreen.tap(140, 240);
    await wait(700);
    for (const key of ['s', 'd', 'w', 'a']) {
      await page.keyboard.down(key); await wait(550); await page.keyboard.up(key); await wait(350);
    }
    const swings = await page.evaluate(swingPoses);
    rec.ok('Classic sword attacks in eight directions', swings === 8, swings);
    await page.reload();
    await join();
    const back = await H.waitFor(P, gear, infused, { timeout: 30000, label: 'restored weapon and shard count' });
    rec.ok('the infused weapon and remaining stack survived rejoining', !!back, back);
  } finally { await P.ctx.close(); }
}
