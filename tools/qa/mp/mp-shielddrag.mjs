/* v2.3.7432. The sword may acquire the slime behind you while the one in
 * front swells. Block must keep the direction the thumb chose.
 *
 * Use opposing stand-ins (mp-locknear) for a repeatable change of lock, then
 * a Verdant Wilds blue slime (mp-slimeshove) for a real worker verdict.
 * Run: node tools/qa/mp/run.mjs shielddrag
 */
import * as H from './harness.mjs';
export const lane = 'full';

const guard = S => ({
  up: !!S._shieldUp, angle: S._shieldAngle, manual: S._shieldManualAngle,
  target: S.lockedTarget?.id, raised: S.shieldActive, attacking: !!(S.autoAttack || S.isSwinging),
});
const points = (a, b) => Number.isFinite(a) && Math.cos(a - b) > 0.99;
const aimed = (g, angle) => g.up && !g.attacking && points(g.angle, angle) && points(g.manual, angle);

async function equip(P, wsPort, me) {
  await H.devOp(wsPort, 'quests', me);
  await H.devOp(wsPort, 'kit', me, { what: 'weapons' });
  await H.devOp(wsPort, 'kit', me, { what: 'shield' });
  await H.waitFor(P, S => S.rpg?.shieldStash?.some(q => q?.gid) &&
    (S.rpg.weapon?.type === 'greatsword' || S.rpg.weaponStash?.some(w => w?.type === 'greatsword')),
  v => v === true, { label: 'shield and sword in the bag' });
  await H.equipWeapon(P, 'greatsword', 'weapon', 'melee');
  await P.page.evaluate(() => {
    const S = window._gameState.current, R = S.rpg;
    const i = R.shieldStash.findIndex(q => q?.gid);
    if (R.shield) R.shieldStash.push(R.shield);
    R.shield = R.shieldStash.splice(i, 1)[0];
    S.channel.send({ type: 'shield_wear', payload: { gid: R.shield.gid } });
  });
  await H.waitFor(P, S => !!S.rpg?.shield && S.rpg.activeSlot === 'melee' && !!S.rpg.weapon,
    v => v === true, { label: 'shield and sword equipped' });
}

async function exerciseGestures(P, finger, wsPort, me, rec) {
  await P.page.evaluate(() => {
    const S = window._gameState.current;
    for (const [id, dx] of [['qa-front', 80], ['qa-rear', -125]]) {
      const x = S.player.x + dx, y = S.player.y;
      S.monsters.push({ id, x, y, renderX: x, renderY: y, level: 1, alive: true, hp: 50, maxHp: 50,
        curHp: 50, arch: 'slime', type: 'slime', variant: 'blueSlime', zone: S.currentZone });
    }
  });
  await H.waitFor(P, guard, g => g.target === 'qa-front', { label: 'the front slime targeted' });
  await finger.start();
  await finger.end();
  const first = await H.readState(P, guard);
  rec.ok('A tap raises the guard and auto-aims at the near slime',
    first.up && first.manual == null && Math.cos(first.angle) > 0.8, first);

  await finger.start();
  const held = await H.readState(P, guard);
  await finger.move(48, 0);
  await P.page.evaluate(() => {
    const S = window._gameState.current, m = S.monsters.find(q => q.id === 'qa-front');
    m.curHp = m.hp = 0;
    window.__btDispatch({ type: 'monster_ability', payload: { monsterId: m.id, zone: S.currentZone,
      ability: 'burst', phase: 'swell', ms: 1600, radius: 110, ax: m.x, ay: m.y } });
  });
  const turned = await H.waitFor(P, guard, g => g.target === 'qa-rear', { label: 'lock switched to the rear slime' });
  rec.ok('The lock switches behind you while your thumb holds Block toward the swelling slime',
    held.up && aimed(turned, 0) && turned.raised === first.raised, { held, turned });
  await finger.end();
  await P.page.waitForTimeout(450);
  const released = await H.readState(P, guard);
  const worker = await H.serverPlayer(wsPort, me);
  rec.ok('After lift both the phone and the worker still guard the front',
    aimed(released, 0) && released.target === 'qa-rear' && worker?.blocking && points(worker.ba, 0),
    { released, server: { blocking: worker?.blocking, angle: worker?.ba } });

  await finger.start();
  await finger.move(0, -48);
  const north = await H.readState(P, guard);
  await finger.cancel();
  const restored = await H.readState(P, guard);
  rec.ok('A second drag steers the same guard and cancellation restores its previous direction',
    aimed(north, -Math.PI / 2) && aimed(restored, 0) && restored.raised === first.raised, { north, restored });

  await finger.start();
  await finger.move(-36, -36);
  const diagonal = await H.readState(P, guard);
  await finger.move(2, 2);
  await finger.end();
  await P.page.waitForTimeout(350);
  const auto = await H.readState(P, guard);
  rec.ok('Returning to center restores auto-aim at the rear slime without lowering the guard',
    aimed(diagonal, -3 * Math.PI / 4) && auto.up && auto.manual == null && Math.cos(auto.angle) < -0.8, { diagonal, auto });
  await finger.start();
  await finger.end();
  const down = await H.readState(P, guard);
  rec.ok('A second tap lowers Block', !down.up && down.manual == null, down);
  await P.page.evaluate(() => {
    const S = window._gameState.current;
    S.monsters = S.monsters.filter(m => m.id !== 'qa-front' && m.id !== 'qa-rear');
  });
}

async function liveBurst(P, finger, wsPort, me, events, rec) {
  // Choose a live slime from the arrival snapshot, then reacquire after it chases.
  const nearest = () => H.readState(P, S => {
    const p = S.player;
    const slimes = S.monsters.filter(m => m.home === 'verdant' && m.variant === 'blueSlime'
      && m.alive && m.curHp > 0 && !(m._burstUntil > Date.now()));
    return slimes.map(m => ({ id: m.id, x: m.x, y: m.y, d: Math.hypot(m.x - p.x, m.y - p.y) }))
      .sort((a, b) => a.d - b.d)[0] || null;
  });
  await H.devOp(wsPort, 'vitals', me, { heal: true });
  const first = await nearest();
  rec.ok('A real blue slime in the Verdant Wilds', !!first, first);
  if (!first) return;
  // The helper's default travel speed can outrun a starter's worker-side
  // movement budget. Walk inside that budget and check both endpoints.
  const approach = m => H.glideTo(P, m.x, m.y + 55, { speed: 260 });
  await approach(first);
  const tries = [];
  for (let n = 0; n < 8; n++) {
    const m = await nearest();
    if (!m) break;
    const info = { id: m.id, phoneGap: Math.round(m.d) };
    tries.push(info);
    if (m.d > 90 || m.d < 14) { await approach(m); continue; }
    await H.devOp(wsPort, 'vitals', me, { heal: true });
    await finger.start();
    const pos = await H.serverPlayer(wsPort, me);
    if (!pos || pos.dead || pos.zone !== 'wheel') { await finger.cancel(); break; }
    const angle = Math.atan2(m.y - pos.y, m.x - pos.x);
    await finger.move(42 * Math.cos(angle), 42 * Math.sin(angle));
    await finger.end();
    const aim = await H.readState(P, guard);
    // Wait for the actual block angle before starting the fuse, even when
    // the page is slow. Retry positioning only, never a failed block.
    let server;
    for (let i = 0; i < 20; i++) {
      server = await H.serverPlayer(wsPort, me);
      if (server?.blocking && points(server.ba, angle)) break;
      await P.page.waitForTimeout(100);
    }
    if (!aimed(aim, angle) || !server?.blocking || !points(server.ba, angle)) {
      rec.ok('The directed guard reached the worker before the kill', false, { aim, angle, ba: server?.ba, blocking: server?.blocking });
      return;
    }
    const live = await nearest();
    if (!live || live.id !== m.id) continue;
    const dx = live.x - server.x, dy = live.y - server.y;
    info.workerGap = Math.round(Math.hypot(dx, dy));
    if (info.workerGap >= 90 || info.workerGap < 10 || Math.cos(Math.atan2(dy, dx) - angle) < 0.9) {
      await approach(live);
      continue;
    }
    events.length = 0;
    const hurt = await H.devOp(wsPort, 'hurt', me, { id: m.id, dmg: 1000000 });
    if (!hurt.ok) { info.refusal = hurt.error; continue; }
    // Confirm actual Pixi draw commands under the actors, independent of
    // character style. The same marker must clear once the blast goes off.
    const ground = await P.page.evaluate(async mid => {
      const S = window._gameState.current;
      const world = window._pixiRenderer.app.stage.children.find(c => c.label === 'world');
      const layer = world.children.find(c => c.label === 'telegraphs');
      const stop = performance.now() + 2500;
      while (performance.now() < stop) {
        const z = S._telegraphZones?.find(z => z.geo?.mid === mid && z.geo.shape === 'burst');
        if (z && layer?.visible && layer.alpha > 0) {
          for (const gfx of layer.children) {
            if (!gfx.visible || !gfx.context?.instructions) continue;
            const paths = gfx.context.instructions.filter(i => i.data?.path?.instructions?.some(p =>
              p.action === 'circle' && p.data[0] === z.x && p.data[1] === z.y && p.data[2] === z.r));
            if (paths.some(i => i.action === 'fill') && paths.some(i => i.action === 'stroke')) {
              return { x: z.x, y: z.y, radius: z.r, duration: z.duration };
            }
          }
        }
        await new Promise(resolve => setTimeout(resolve, 35));
      }
      return null;
    }, m.id);
    // Blocked events omit the ability. Match a real hit from this slime on
    // this player between its swell and execution, both from the worker.
    const phase = name => events.findIndex(e => e.monsterId === m.id && e.phase === name);
    for (let i = 0; i < 80 && phase('execute') < 0; i++) await P.page.waitForTimeout(100);
    const start = phase('swell'), end = phase('execute');
    if (start < 0 || end <= start) {
      rec.ok('The worker sent both stages of the real blast', false, { info, events: events.slice(-8) });
      return;
    }
    const swell = events[start];
    rec.ok('The ground lights up at the real slime blast location, size and fuse',
      !!ground && ground.x === swell.ax && ground.y === swell.ay &&
      ground.radius === swell.radius && ground.duration === swell.ms, { ground, swell });
    // Sticky goo can tick as a separate 'sting' from the dying slime.
    // The worker reports the blast immediately before 'execute'. Keep
    // unblocked blasts in the sample so a failed guard still fails here.
    const hit = events.slice(start + 1, end).findLast(e => e.monsterId === m.id &&
      e.targetId === me && (e.ability === 'burst' || e.ability == null));
    if (!hit) { info.blast = events[end]; continue; } // a rock can intercept the blast
    const cleared = await P.page.waitForFunction(mid =>
      !window._gameState.current._telegraphZones?.some(z => z.geo?.mid === mid && z.geo.shape === 'burst'),
      m.id, { timeout: 1500 }).then(() => true, () => false);
    rec.ok('The warning clears on detonation', cleared);
    rec.ok('The worker confirms Block against the blue slime explosion, with zero damage and no knockback',
      hit.blocked === true && hit.dmgTaken === 0 && !hit.kb, { info, aim, swell: events[start], hit });
    return;
  }
  rec.ok('A real slime blast reached the player', false, tries);
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Aimblock', wsPort, webPort, world: 'wheel', touch: true,
    viewport: { width: 430, height: 932 }, dpr: 1, lookDefault: true, query: 'manual=default&menus3=1&wheelwhole' });
  const errors = [], events = [];
  P.page.on('pageerror', e => errors.push(e.message));
  P.page.on('websocket', ws => ws.on('framereceived', ({ payload }) => {
    if (typeof payload !== 'string' || !/monster_attack|monster_ability/.test(payload)) return;
    const msg = JSON.parse(payload);
    for (const e of msg.events || [msg]) {
      if (e.type === 'monster_attack' || (e.type === 'monster_ability' && e.payload.ability === 'burst')) events.push(e.payload);
    }
  }));
  const stop = H.keepAlive(P);
  try {
    await H.enterWorld(P, 180000);
    const me = await H.waitFor(P, S => S.currentZone === 'wheel' && !S._zoneLoading && S.myId,
      v => typeof v === 'string' && !!v, { timeout: 120000, label: 'in world' });
    await H.pastWelcome(P);
    await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, [data-coach-card], *:has(> [data-coach-dismiss]) {visibility:hidden!important}' });
    await equip(P, wsPort, me);
    const cdp = await P.ctx.newCDPSession(P.page);
    let origin;
    const touch = (type, dx = 0, dy = 0) => cdp.send('Input.dispatchTouchEvent', { type,
      touchPoints: type === 'touchStart' || type === 'touchMove' ? [{ id: 7, x: origin.x + dx, y: origin.y + dy }] : [] });
    const finger = {
      start: async () => {
        const button = P.page.locator('[data-shield]');
        await button.waitFor({ state: 'visible', timeout: 10000 });
        const r = await button.boundingBox();
        origin = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        await touch('touchStart');
      },
      move: (dx, dy) => touch('touchMove', dx, dy),
      end: () => touch('touchEnd'),
      cancel: () => touch('touchCancel'),
    };
    await exerciseGestures(P, finger, wsPort, me, rec);
    await liveBurst(P, finger, wsPort, me, events, rec);
    rec.ok('No page errors', !errors.length, errors.slice(0, 4));
  } finally {
    stop();
    await P.ctx.close();
  }
}
