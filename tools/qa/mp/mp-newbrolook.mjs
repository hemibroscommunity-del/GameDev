/* ═══ v2.3.7165: ?newbro=1, THE NEW BRO IN A PLAYER'S LOOK (card ART) ═══
 *
 * The owner: "this is the mannequin that can be recolored and used with
 * other art traits right?", then of the first try: "Black character idle
 * east and southwest has eyes getting recolored. Also spot on south and
 * southwest boot when jogging identified for recoloring when it should
 * just be black outline of boot".  src/rendering/newBroLook.js puts a
 * player's skin, trousers and boots on his sheets by their palettes (the
 * roles: tools/art/figure-render/newbro-roles.py; the maths and the cap:
 * tools/guards/newbro-look.test.mjs).  On an upright phone opened with
 * ?newbro=1, in BroTown, dressed in the darkest skin, black trousers and red
 * boots (the look that showed the owner's two faults):
 *   1. your look's sheets of his are made behind the loading screen: in the
 *      world, the look is held with its fifteen sheets (his run, standing
 *      and getting hit, five facings), and what they hold (MB) is said;
 *   2. running and standing in each of the five facings, and getting hit
 *      (facing up, the way he last walked), the frame drawn is his IN YOUR
 *      LOOK (its mark), and
 *      darker than his own colours' same frame (the skin, trousers and
 *      boots it changed);
 *   3. swinging (the greatsword in hand, facing you), his body is drawn in
 *      your look (newBroSwingFx.js);
 *   4. townsfolk walk in his own colours (never recoloured: their twenty-odd
 *      looks would hold 40 MB): no frame of his in a look on anyone but you;
 *   5. the menus' figure (characterPortrait.js) is drawn in the look: darker
 *      than his own colours' in each facing;
 *   6. pictures of it all for the owner in test-results/newbrolook/
 *      (run-, stand-, hit-, swing-, menu- and menu-own-<dir>.png).
 */
import fs from 'node:fs';
import path from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';

const WALK = [['south', ['s']], ['southwest', ['s', 'a']], ['east', ['d']], ['northeast', ['w', 'd']], ['north', ['w']]];
const OUT = path.resolve('test-results/newbrolook');
const LOOK = { skin: 'ebony', pants: 'black', shoes: 'red' };
const TARGETS = { skin: [82, 56, 39], pants: [46, 46, 52], shoes: [182, 56, 44] };   /* playerSkins.js's catalogs */
const KEY = [TARGETS.skin, TARGETS.pants, TARGETS.shoes].map((t) => t.join(',')).join('|');   /* newBroLookKey's */
const INIT = `try { localStorage.setItem('bt-skin', '${LOOK.skin}'); localStorage.setItem('bt-pants', '${LOOK.pants}'); localStorage.setItem('bt-shoes', '${LOOK.shoes}'); } catch (e) {}`;
const DIRS = ['south', 'southwest', 'east', 'northeast', 'north'];

const body = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw(), b = d && d._spriteBody, t = b && b.visible && b.texture;
  return d ? { pose: d._animPose, dir: d._animDir, frame: d._animFrame != null ? d._animFrame : 0, his: (t && t._btNewBro) || null, look: (t && t._btNewBroLook) || null } : null;
});
const lumOf = (P, pose, dir, f) => P.page.evaluate((a) => (window.__btNewBroLookLum ? window.__btNewBroLookLum(...a) : null), [KEY, pose, dir, f]);
/* every visible sprite drawing a frame of his: in a look or his own colours */
const census = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer, st = R && R.app && R.app.stage, out = { look: [], own: 0 };
  const walk = (n) => {
    if (!n || n.visible === false) return;
    const t = n.texture;
    if (t && t._btNewBro) { if (t._btNewBroLook) out.look.push(t._btNewBroLook); else out.own++; }
    for (const c of (n.children || [])) walk(c);
  };
  walk(st);
  return out;
});
async function shoot(P, file) {
  const at = await P.page.evaluate(() => {
    const R = window._pixiRenderer, d = R && R.playerDisplayRaw && R.playerDisplayRaw();
    const c = document.querySelector('canvas');
    if (!d || !c) return null;
    const r = c.getBoundingClientRect();
    const k = r.width / (R.app && R.app.screen ? R.app.screen.width : r.width);
    const b = d._spriteBody && d._spriteBody.visible ? d._spriteBody.getBounds() : null;
    if (b && b.width > 0) return { x: r.left + (b.x + b.width / 2) * k, y: r.top + (b.y + b.height / 2) * k };
    const g = d.getGlobalPosition();
    return { x: r.left + g.x * k, y: r.top + g.y * k - 35 };
  }).catch(() => null);
  const vp = P.page.viewportSize();
  const cx = at ? at.x : vp.width / 2, cy = at ? at.y : vp.height / 2;
  await P.page.screenshot({ path: path.join(OUT, file), clip: { x: Math.max(0, cx - 75), y: Math.max(0, cy - 75), width: 150, height: 150 } }).catch(() => {});
}
const keysUp = (P, keys) => P.page.evaluate((ks) => { for (const k of ks) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase() })); }, keys).catch(() => {});

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Newlook', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, dpr: 2, query: 'newbro=1', init: INIT });
  try {
    await H.enterWorld(P, 240000);
    const inW = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
    rec.ok('in the world (guard)', !!inW, inW);
    if (!inW) return;
    const held0 = await P.page.evaluate(() => (window.__btNewBroLooks ? window.__btNewBroLooks() : null));
    await P.page.waitForTimeout(7000);   /* the WELCOME banner gone */
    fs.mkdirSync(OUT, { recursive: true });
    const mine = held0 && held0.find((l) => l.key === KEY);
    rec.ok(`1. your look's sheets of his made behind the loading screen (${mine ? mine.sheets + ' sheets, ' + mine.mb + ' MB' : 'none'})`, !!mine && mine.sheets === 15, held0);
    const seen = [];
    for (const [dir, keys] of WALK) {
      for (const k of keys) await P.page.keyboard.down(k);
      await P.page.waitForTimeout(900);
      const run = await body(P);
      await shoot(P, `run-${dir}.png`);
      const runLum = run ? await lumOf(P, 'jog', run.dir, run.frame) : null;
      await keysUp(P, keys);
      for (const k of keys) await P.page.keyboard.up(k);
      await P.page.waitForTimeout(900);
      const stand = await body(P);
      await shoot(P, `stand-${dir}.png`);
      const standLum = stand ? await lumOf(P, 'stand', stand.dir, 0) : null;
      seen.push({ dir, run, stand, runLum, standLum });
    }
    /* getting hit facing you, the clock held mid-flinch (as mp-newbro 9) */
    const T = await P.page.evaluate(() => { window.__nbNow = window.__nbNow || Date.now; const T = window.__nbNow.call(Date); window._gameState.current._hitFlash = T; return T; });
    await P.page.evaluate((t) => { Date.now = () => t; }, T + 100);
    await P.page.waitForTimeout(450);
    const hit = await body(P);
    await shoot(P, 'hit-north.png');
    const hitLum = hit ? await lumOf(P, 'hit', hit.dir, hit.frame) : null;
    await P.page.evaluate(() => { Date.now = window.__nbNow; });
    await P.page.waitForTimeout(400);
    const crowd = await census(P);
    /* the swing, facing you (mp-newbro 11's way): a greatsword in hand, the clock held on frame 3 */
    const myId = await H.readState(P, (S) => S.myId).catch(() => null);
    let inBag = [];
    for (let i = 0; i < 4 && myId && !inBag.includes('greatsword'); i++) {
      await H.devOp(wsPort, 'kit', myId, { what: 'weapons' }).catch(() => null);
      for (let j = 0; j < 40 && !(inBag = await H.readState(P, (S) => ((S.rpg && S.rpg.weaponStash) || []).map((w) => w && w.type)).catch(() => [])).includes('greatsword'); j++) await P.page.waitForTimeout(250);
    }
    await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null);
    let inHand = await H.waitFor(P, (S) => (S.rpg && S.rpg.weapon ? S.rpg.weapon.type : null), (v) => v === 'greatsword', { timeout: 30000, label: 'a greatsword in hand' }).catch(() => null);
    if (inHand !== 'greatsword') {
      inHand = await P.page.evaluate(() => {
        const S = window._gameState.current, R = S.rpg, w = (R.weaponStash || []).find((x) => x && x.type === 'greatsword');
        if (!w) return null;
        R.weapon = Object.assign({}, w); R.activeSlot = 'melee'; S._userCycledSlot = true;
        return R.weapon.type;
      });
    }
    await P.page.keyboard.down('s');
    await P.page.waitForTimeout(400);
    await keysUp(P, ['s']);
    await P.page.keyboard.up('s');
    await P.page.waitForTimeout(900);
    const T2 = await P.page.evaluate(() => {
      const T = window.__nbNow.call(Date), S = window._gameState.current;
      window.__btNewBroSwing = null;
      S._aimAngle = Math.PI / 2; S.isSwinging = true; S.swingTimer = T;
      return T;
    });
    const swings = [];
    for (const i of [1, 3, 5]) {
      await P.page.evaluate((t) => { Date.now = () => t; }, T2 + Math.round((i + 0.5) * 300 / 8));
      await P.page.waitForTimeout(450);
      swings.push(await P.page.evaluate(() => (window.__btNewBroSwing ? { ...window.__btNewBroSwing } : null)));
      await shoot(P, `swing-south-${i}.png`);
    }
    await P.page.evaluate(() => { Date.now = window.__nbNow; const S = window._gameState.current; S._aimAngle = null; S.isSwinging = false; });
    /* the menus' figure, in the look and in his own colours, each facing */
    const menu = [];
    for (const dir of DIRS) {
      const one = async (o, file) => {
        const m = await P.page.evaluate(async (opts) => {
          const f = window.__btPortraitFigure ? await window.__btPortraitFigure(opts) : null;
          if (!f || !f.url) return null;
          const im = new Image();
          await new Promise((res) => { im.onload = res; im.onerror = res; im.src = f.url; });
          const c = document.createElement('canvas');
          c.width = im.width; c.height = im.height;
          const x = c.getContext('2d');
          x.drawImage(im, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height).data;
          let n = 0, sum = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
          return { url: f.url, newBro: f.newBro, lum: n ? +(sum / n).toFixed(1) : null };
        }, { ...o, dir }).catch((e) => ({ err: String(e) }));
        if (m && m.url) fs.writeFileSync(path.join(OUT, file), Buffer.from(m.url.split(',')[1], 'base64'));
        return m ? { newBro: m.newBro, lum: m.lum, err: m.err } : null;
      };
      menu.push({ dir, look: await one(LOOK, `menu-${dir}.png`), own: await one({ skin: 'default', pants: 'default', shoes: 'default' }, `menu-own-${dir}.png`) });
    }

    const darker = (l) => !!(l && l.look && l.own && l.look.n === l.own.n && l.look.lum < 0.8 * l.own.lum);
    const inLook = (f) => !!(f && f.look === KEY && f.his);
    rec.ok(`2. running, his frame in your look, darker than his own (${seen.map((s) => s.dir + ' ' + (s.runLum && s.runLum.look ? s.runLum.look.lum + '/' + s.runLum.own.lum : '-')).join(', ')})`,
      seen.every((s) => s.run && s.run.pose === 'jog' && inLook(s.run) && darker(s.runLum)), seen.map((s) => [s.dir, s.run, s.runLum]));
    rec.ok(`2. standing, his frame in your look, darker than his own (${seen.map((s) => s.dir + ' ' + (s.standLum && s.standLum.look ? s.standLum.look.lum + '/' + s.standLum.own.lum : '-')).join(', ')})`,
      seen.every((s) => s.stand && s.stand.pose === 'stand' && inLook(s.stand) && darker(s.standLum)), seen.map((s) => [s.dir, s.stand, s.standLum]));
    rec.ok(`2. getting hit, his frame in your look (${hit && hit.pose}/${hitLum && hitLum.look ? hitLum.look.lum + '/' + hitLum.own.lum : '-'})`, !!hit && hit.pose === 'hit' && inLook(hit) && darker(hitLum), { hit, hitLum });
    rec.ok(`3. a greatsword in hand (guard): ${inHand || 'none'}`, inHand === 'greatsword', { inBag });
    rec.ok(`3. swinging, his body in your look (${swings.map((w) => (w ? w.frame + (w.look ? '' : ' own') : 'none')).join(', ')})`, swings.every((w) => w && w.body && w.look), swings);
    rec.ok(`4. townsfolk in his own colours: ${crowd.own} of his frames drawn so, ${crowd.look.length} in a look (yours alone)`, crowd.look.every((k) => k === KEY) && crowd.look.length <= 1, crowd);
    rec.ok(`5. the menus' figure in your look, darker than his own (${menu.map((m) => m.dir + ' ' + (m.look && m.look.lum) + '/' + (m.own && m.own.lum)).join(', ')})`,
      menu.every((m) => m.look && m.own && m.look.newBro === true && m.look.lum < 0.85 * m.own.lum), menu);
    rec.ok(`6. pictures in ${OUT}`, DIRS.every((d) => ['run', 'stand', 'menu', 'menu-own'].every((k) => fs.existsSync(path.join(OUT, `${k}-${d}.png`)))));
  } finally { await P.ctx.close().catch(() => {}); }
}
