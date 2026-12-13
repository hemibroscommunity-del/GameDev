/* v2.3.7240: the round HUD and full-width Ranks, played in BroTown.
   Use a real character and real boards, with two deterministic responses
   for the three-player example and the jump to #18. No fixture in play. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';
const OUT = join(H.REPO, 'tools/qa/out');
const phone = { width: 390, height: 844 };

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Sunburn', wsPort, webPort, world: 'wheel',
    viewport: phone, touch: true, lookDefault: true });
  const { page } = P;
  /* Check the actual hit at the centre. Software WebGL can spend several
     seconds in one frame, so avoid a stability wait for every button. */
  const wait = (sel) => page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return !!el && el.getBoundingClientRect().width > 0;
  }, sel, { timeout: 60000, polling: 120 });
  const tap = async (sel) => {
    await wait(sel);
    await page.evaluate((s) => {
      const el = document.querySelector(s);
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!hit || !el.contains(hit)) throw new Error('covered control ' + s + ' by ' + hit?.outerHTML.slice(0, 160));
      el.click();
    }, sel);
  };
  const shot = async (name) => {
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, 'ringranks-' + name + '.png') });
  };
  const fits = async (what) => {
    const result = await page.evaluate(() => {
      const box = document.querySelector('[data-rank-tiles]');
      const b = box.getBoundingClientRect();
      const bad = [];
      for (const el of box.querySelectorAll('button,.rk-label,.rk-score,.rk-you,[data-lb-icon]')) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1
            || (el.matches('.rk-label,.rk-score') && el.scrollWidth > el.clientWidth + 1)) bad.push(el.textContent);
      }
      return { width: b.width, height: b.height, bad, inView: b.bottom <= innerHeight + 1 };
    });
    rec.ok(what + ' fits ' + result.width + ' x ' + result.height, result.inView && result.height > 0 && !result.bad.length, result);
  };
  let stop;
  try {
    await H.enterWorld(P, 180000);
    await H.waitFor(P, (S) => S.currentZone === 'wheel' && !S._zoneLoading, Boolean, { timeout: 180000, label: 'BroTown' });
    stop = H.keepAlive(P);
    await wait('[data-hud-ring]');
    await page.waitForTimeout(1800);
    await page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' });
    const hud = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const whole = q('[data-hudframe]').getBoundingClientRect();
      const face = q('[data-hudframe-face]').getBoundingClientRect();
      const mini = window.__btWheelMini;
      const im = q('[data-hudframe-head]');
      return { ready: im.naturalWidth > 0, round: face.height === face.width && getComputedStyle(q('[data-hudframe-face]')).borderRadius === '50%',
        clear: !mini || whole.right <= mini.left, width: whole.width,
        icons: [...document.querySelectorAll('[data-ring-icon]')].filter((i) => i.naturalWidth).map((i) => i.dataset.ringIcon),
        values: [...document.querySelectorAll('[data-hudframe-num]')].map((el) => el.textContent) };
    });
    rec.ok('round portrait, three loaded icons, current/max labels, clear of the map',
      hud.ready && hud.round && hud.clear && hud.icons.join() === 'hp,mana,stamina' && hud.values.length === 3 && hud.values.every((s) => s.includes('/')), hud);
    /* Simulate a mana change on the local player. Its fill should shrink
       but its label should remain centred on the full track. */
    await page.evaluate(() => {
      const { rpg } = window._gameState.current;
      rpg.mana = Math.round(rpg.maxMana * 0.3);
    });
    const moved = await page.waitForFunction(() => {
      const bar = document.querySelector('[data-hudframe-vital="mana"]');
      const num = bar.querySelector('[data-hudframe-num]');
      const track = bar.getBoundingClientRect();
      const fill = bar.querySelector('.bt-hudframe__fill').getBoundingClientRect();
      const label = num.getBoundingClientRect();
      const [cur, max] = num.textContent.split('/').map(Number);
      return cur / max < 0.6 && Math.abs(fill.width / track.width - cur / max) < 0.03 &&
        Math.abs(label.x + label.width / 2 - track.x - track.width / 2) < 1;
    }, null, { timeout: 20000 }).then(() => true, () => false);
    rec.ok('mana fill changes and the number stays centred', moved);
    const me = await H.readState(P, (S) => S.myId);
    const top = await fetch('http://127.0.0.1:' + wsPort + '/api/leaderboard/top?category=combat&limit=50').then((r) => r.json());
    const look = top.results.find((r) => r.id === me)?.look || {};
    const peer = (i) => ({ ...look, hr: ['afro', 'mohawk', 'long'][i % 3],
      hc: ['black', 'red', 'blonde'][i % 3], sk: ['tan', 'pale', 'deep'][i % 3] });
    const version = await H.readState(P, (S) => S._serverCaps.power);
    const power = ['Sunburn', 'Groovy Lats', 'Funky Tsunami'].map((name, i) => ({
      id: i === 0 ? me : 'bp_rr_hero' + i, name, look: peer(i), powerIndex: { v: version, power: i ? 141 : 3274 } }));
    const kills = Array.from({ length: 50 }, (_, i) => ({ id: i === 17 ? me : 'bp_rr_' + i,
      name: i === 17 ? 'Sunburn' : (['Groovy Lats', 'Funky Tsunami', 'Dusty Boots', 'Big Tuna', 'Moss Man'][i] || 'Player ' + (i + 1)),
      value: 3461 - i * 11, look: peer(i) }));
    for (const [category, results] of Object.entries({ power, kills })) {
      await page.route('**/api/leaderboard/top?category=' + category + '&*', (route) => route.fulfill({ json: { ok: true, category, results } }));
    }
    await H.unfoldBand(P);
    await H.dashOpen(P, 'leaderboard');
    await wait('[data-drum-row="3"]');
    await page.waitForTimeout(500);
    const full = await page.evaluate(() => document.querySelector('[data-drum-mine]')?.textContent || '');
    rec.ok('single page, your rank shown once', full.includes('3,274') && !(await page.locator('[data-drum-pager],[data-drum-you]').count()), full);
    await fits('three places');
    await shot('overall');
    await tap('[data-drum-dir-open]');
    for (const [group, n] of [['core', 5], ['stats', 8], ['fun', 5], ['skills', 10]]) {
      await tap('[data-rank-group="' + group + '"]');
      await wait('[data-dir-box="' + group + '"]');
      const count = await page.locator('[data-dir-chip]').count();
      rec.ok(group + ' shows only its boards', n === count, count);
      await fits(group);
    }
    await page.waitForTimeout(300);
    await shot('skills');
    await tap('[data-dir-chip="woodcutting"]');
    await wait('[data-drum-open="woodcutting"] [data-drum-head-line]');
    await tap('[data-drum-dir-open]');
    await wait('[data-dir-box="skills"] [data-dir-chip="woodcutting"][aria-pressed="true"]');
    await tap('[data-rank-group="fun"]');
    await tap('[data-dir-chip="kills"]');
    await wait('[data-drum-you="18"]');
    rec.ok('five rows and a jump to #18 with the gap to #17', await page.locator('[data-drum-row]').count() === 5
      && (await page.locator('[data-drum-cue]').textContent()).includes('+12 to #17'));
    await fits('pinned rank');
    await shot('find');
    await tap('[data-drum-find="find"]');
    await wait('[data-drum-row="18"][data-drum-mine]');
    rec.ok('jump finds page 4 without repeating my score', !(await page.locator('[data-drum-you]').count())
      && (await page.locator('[data-drum-page]').textContent()) === '4/10');
    await tap('[data-drum-row="17"]');
    await wait('[data-drum-sheet]');
    await tap('[data-drum-back]');
    await wait('[data-drum-open="kills"] [data-drum-row="18"]');
    await tap('[data-drum-find="top"]');
    await wait('[data-drum-row="1"]');
    await tap('[data-drum-next]');
    await wait('[data-drum-row="6"]');
    await tap('[data-drum-prev]');
    await wait('[data-drum-row="1"]');
    rec.ok('inspect, back, Top 5 and both page buttons', true);
    for (const [width, height] of [[320, 568], [430, 932], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(850);
      /* Switching orientation folds the dashboard and returns to Bro. */
      if (width > height) {
        await H.unfoldBand(P, { timeout: 30000 });
        await H.dashOpen(P, 'leaderboard', { timeout: 30000 });
        await wait('[data-drum-dir-open]');
        if (!await page.locator('[data-drum-open="kills"]').count()) {
          await tap('[data-drum-dir-open]');
          await tap('[data-rank-group="fun"]');
          await tap('[data-dir-chip="kills"]');
        }
      }
      await wait('[data-drum-you="18"]');
      await fits('standings at ' + width);
      await shot('list-' + width);
      await tap('[data-drum-dir-open]');
      await tap('[data-rank-group="skills"]');
      await fits('ten skills at ' + width);
      await shot('skills-' + width);
      await tap('[data-dir-close]');
      await wait('[data-drum-open="kills"] [data-drum-you="18"]');
    }
  } catch (err) {
    console.log(String(err).slice(0, 1100));
    await shot('error').catch(() => {});
    throw err;
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }
}
