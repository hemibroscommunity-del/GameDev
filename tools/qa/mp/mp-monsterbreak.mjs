/* v2.3.6227. A painted creature on the default phone, killed by the
   local worker (monster_hit + monster_kill). Sample the display clock
   in steps so a slow software renderer cannot skip the entire flight. */
import * as H from './harness.mjs';
import { WHEEL_SPAWNS } from '../../../server/src/wheelspawns.js';
import { MONSTER_MATTER } from '../../../src/game/monsterMatter.js';

export const lane = 'full';

// The test worker's hurt lever reports damage over time. A teammate's
// ordinary sword contact takes another path through the event handler.
async function peerHit(id) {
  const S = window._gameState.current;
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
  const now = Date.now, start = now(), ratios = [];
  try {
    Date.now = () => start;
    window.__btDispatch({ type: 'monster_hit', payload: {
      attackerId: 'qa-team', monsterId: id, zone: S.currentZone, dmg: 1, hpPct: .9, slot: 'melee',
    } });
    for (const ms of [0, 72, 510]) {
      Date.now = () => start + ms;
      await tick(); await tick();
      const body = window.__btMonsterSprite(id);
      ratios.push(Math.abs(body.sx / body.sy));
    }
    return ratios;
  } finally { Date.now = now; }
}

async function lethal(P, wsPort, me, id, quiet = false) {
  const { page } = P;
  await page.evaluate(({ id, quiet }) => {
    const m = window._gameState.current.monsters.find(m => m.id === id);
    // Split siblings use this flag to suppress duplicate effects.
    if (quiet) m._quietDeath = true;
    window.__qaBreakNow = Date.now;
    const start = Date.now();
    Date.now = () => start;
  }, { id, quiet });
  try {
    const kill = await H.devOp(wsPort, 'hurt', me, { id, dmg: 1e6 });
    if (kill.hp !== 0) throw new Error('Worker did not kill target ' + JSON.stringify(kill));
    await page.waitForFunction(id => window._gameState.current.monsters.some(m => m.id === id && !m.alive), id);
    return await page.evaluate(async id => {
      const start = Date.now(), frames = [];
      const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
      for (const ms of [0, 100, 180, 290, 430, 670, 950, 1500, 2500]) {
        Date.now = () => start + ms;
        await tick(); await tick();
        const body = window.__btMonsterSprite(id);
        frames.push({ ms, drawn: !!body, breakup: body?.breakup ?? null });
      }
      return frames;
    }, id);
  } finally {
    await page.evaluate(() => { Date.now = window.__qaBreakNow; delete window.__qaBreakNow; });
  }
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Breakbro', wsPort, webPort, world: 'wheel',
    viewport: { width: 430, height: 932 }, touch: true, dpr: 1 });
  const errors = [];
  P.page.on('pageerror', e => errors.push(e.message));
  P.page.on('console', msg => { if (/app\.render threw/.test(msg.text())) errors.push(msg.text()); });
  let stop;
  try {
    const { myId } = await H.enterWorld(P, 240000);
    stop = H.keepAlive(P);
    await H.waitFor(P, S => S.currentZone === 'wheel' && !S._zoneLoading, v => v === true, { timeout: 90000 });
    await H.devOp(wsPort, 'vitals', myId, { god: true, godMinutes: 8 });
    await H.devOp(wsPort, 'quests', myId, {});
    // All four Mistwood species wear painted sheets, independent of Mayor jobs.
    const [x, y] = WHEEL_SPAWNS.mist.points.reduce((a, b) => a[2] <= b[2] ? a : b);
    await H.glideTo(P, x, y + 70);
    const target = await H.waitFor(P, S => {
      const m = S.monsters.find(m => m.home === 'mist' && m.alive && m._paintedLook && !m._spawnFxAt &&
        Math.hypot(m.x - S.player.x, m.y - S.player.y) < 180 && window.__btMonsterSprite(m.id)?.visible);
      return m && { id: m.id, look: m._paintedLook };
    }, v => !!v?.look, { timeout: 30000, label: 'a living painted monster in reach' });
    const kind = MONSTER_MATTER[target.look].kind;
    rec.ok('a live painted creature on the phone', !!kind, target);

    const [load, release, rest] = await P.page.evaluate(peerHit, target.id);
    rec.ok('a teammate’s sword compresses the body, springs back and resets',
      load > 1.04 && release < .98 && Math.abs(rest - 1) < .005, { load, release, rest });

    const frames = await lethal(P, wsPort, myId, target.id);
    const flight = frames.map(f => f.breakup).filter(Boolean);
    rec.ok('its own material separates into moving pieces',
      flight.length >= 3 && flight.every(f => f.kind === kind) &&
      flight.some((f, i) => i && f.parts >= 2 && f.age > flight[i - 1].age &&
        f.travel > 10 && f.travel > flight[i - 1].travel + 2),
      frames);
    rec.ok('the display and its pieces are released', !frames.at(-1).drawn, frames.at(-1));

    const fresh = await P.page.waitForFunction(({ id, look }) => {
      const m = window._gameState.current.monsters.find(m => m.id === id);
      const body = window.__btMonsterSprite(id);
      return m?.alive && m._paintedLook === look && !m._spawnFxAt && body?.visible && body.texAlive && body;
    }, target, { timeout: 40000 }).then(handle => handle.jsonValue());
    rec.ok('the worker respawned the same species with a clean body', !fresh.breakup, fresh);
    const silent = await lethal(P, wsPort, myId, target.id, true);
    rec.ok('a quiet removal starts no second animation', silent.every(f => !f.breakup) && !silent.at(-1).drawn, silent);
    rec.ok('no page or render errors', errors.length === 0, errors);
  } finally {
    stop?.();
    await P.ctx.close();
  }
}
