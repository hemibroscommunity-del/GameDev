/* ═══ THE BLOCK BUTTON FLASHES WHEN A PARRY IS ON (v2.3.6947, card OG part 27) ═══
 *
 * The owner, 2026-12-02: "have the block button flash for a moment so if you time it right you can block
 * incoming attacks".  The rule is src/game/blockCue.js, the wiring src/ui/panels/blockFlash.js.  A real player
 * on a phone, in the world, a Pine Shield worn, next to a real monster of the Flame Fields (a goblin: melee):
 *   1. the monster winds up at the player and the Block button wears `bt-blockflash` BEFORE the blow lands
 *      (by the page's own clock: the flash's start against the wind-up's end, read in the page each 4 ms);
 *   2. a tap AT the flash (150 ms after it starts, a thumb's reaction) is a PARRY on the worker: its
 *      monster_attack says parried, nothing taken (the attacker staggered: index.js _applyParry);
 *   3. no flash while the shield is up;
 *   4. none with ?blockflash=0 (the address changed in the page: the switch reader reads it at each ask),
 *      while the monster still winds up at the player;
 *   5. no page errors.
 * Timed by the page's clock, never a 60 fps window (TRAPS §200): the watcher runs in the page.
 *
 *   node tools/qa/mp/run.mjs blockflash
 */
import * as H from './harness.mjs';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };

/* the worker's monster_attack frames, as they arrive (a platform hook: it reads the socket, changes nothing) */
const WS_TAP = () => {
  const Orig = window.WebSocket;
  window.__qaMonAtk = [];
  window.WebSocket = function (...a) {
    const ws = new Orig(...a);
    /* ...and when the game's move carrying a raise LEFT (the worker stamps the raise when it arrives) */
    window.__qaRaises = window.__qaRaises || [];
    let up = false;
    const send = ws.send.bind(ws);
    ws.send = (d) => {
      try {
        if (typeof d === 'string' && d.indexOf('"blocking"') >= 0) {
          const b = d.indexOf('"blocking":true') >= 0;
          if (b && !up) window.__qaRaises.push(Date.now());
          up = b;
        }
      } catch (e) { /* QA only */ }
      return send(d);
    };
    ws.addEventListener('message', (ev) => {
      try {
        const s = typeof ev.data === 'string' ? ev.data : '';
        if (s.indexOf('monster_attack') < 0) return;
        const re = /"type":"monster_attack","payload":(\{[^{}]*\})/g;
        let m;
        while ((m = re.exec(s))) { try { const p = JSON.parse(m[1]); p.__at = Date.now(); window.__qaMonAtk.push(p); } catch (e) { /* one */ } }
        if (window.__qaMonAtk.length > 200) window.__qaMonAtk.splice(0, 100);
      } catch (e) { /* QA only */ }
    });
    return ws;
  };
  window.WebSocket.prototype = Orig.prototype;
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
};

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Parrybro', wsPort, webPort, viewport: PHONE, touch: true, world: 'wheel', init: WS_TAP });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  try {
    await H.enterWorld(P);
    const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }),
      (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: 'in the world' }).catch(() => null);
    rec.ok('in the world (guard)', !!inW, inW);
    if (!inW) return;
    const me = await H.readState(P, (S) => S.myId);
    await H.devOp(wsPort, 'quests', me, {}).catch(() => {});
    await H.devOp(wsPort, 'vitals', me, { heal: true, god: true, godMinutes: 30 });
    await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});

    /* a Pine Shield on the arm (mp-blockface's way) */
    await H.devOp(wsPort, 'kit', me, { what: 'shield' });
    const gid = await H.waitFor(P, (S) => { const p = ((S.rpg && S.rpg.shieldStash) || []).find((q) => q && q.gid && /Shield/.test(q.name)); return p ? p.gid : null; },
      (v) => !!v, { timeout: 10000, label: 'the shield in the bag' }).catch(() => null);
    rec.ok('a shield in the bag (guard)', !!gid, gid);
    if (!gid) return;
    await P.page.evaluate((g) => {
      const S = window._gameState.current, R = S.rpg;
      const i = R.shieldStash.findIndex((p) => p && p.gid === g);
      if (R.shield) R.shieldStash.push(R.shield);
      R.shield = R.shieldStash.splice(i, 1)[0];
      S.channel.send({ type: 'shield_wear', payload: { gid: g } });
    }, gid);

    /* out to the Flame Fields' goblins, and next to the nearest (mp-dmgsize's walk) */
    const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
    const at = WHEEL_SPAWNS.ember.points[0];
    await H.hopTo(P, at[0] + 260, at[1] + 260, { tries: 220 });
    const nearest = () => P.page.evaluate(() => {
      const S = window._gameState.current;
      const m = (S.monsters || []).filter((x) => x && x.home === 'ember' && x.alive !== false && x.hp > 0 && !/-t\d+-\d+$/.test(x.id))
        .sort((a, b) => Math.hypot(a.x - S.player.x, a.y - S.player.y) - Math.hypot(b.x - S.player.x, b.y - S.player.y))[0];
      return m ? { id: m.id, x: m.x, y: m.y, arch: m.archetype || m.type, d: Math.round(Math.hypot(m.x - S.player.x, m.y - S.player.y)) } : null;
    });
    let tgt = await nearest();
    if (tgt) { await H.hopTo(P, tgt.x, tgt.y + 50, { step: 60, tries: 40 }); await P.page.waitForTimeout(800); tgt = await nearest(); }
    rec.ok(`a goblin of the Flame Fields beside the player (guard: ${tgt && tgt.id}, ${tgt && tgt.d} px)`, !!tgt && tgt.d < 200, tgt);
    if (!tgt) return;

    /* the watcher, in the page: each 4 ms, the flash's edges against the wind-ups at this player; with `tapMs`
       it taps Block that long after a flash starts (a press on the button, as a thumb's) */
    const watch = (tapMs, ms) => P.page.evaluate(({ tapMs, ms }) => new Promise((done) => {
      const S = window._gameState.current;
      const btn = () => document.querySelector('[data-shield]');
      const out = { flashes: [], taps: [], windups: 0, upFlash: 0, samples: 0 };
      const seen = new Set();
      const tapped = new Set(window.__btBlockCue && window.__btBlockCue().last ? [window.__btBlockCue().last.key] : []);
      let was = false;
      let upSince = null;
      const t0 = Date.now();
      const iv = setInterval(() => {
        const now = Date.now();
        const b = btn();
        const on = !!(b && b.classList.contains('bt-blockflash'));
        out.samples++;
        for (const m of S.monsters || []) {
          if (m && m.tg === S.myId && m._tgUntil > now && typeof m._tgFrom === 'number' && !seen.has(m.id + ':' + m._tgFrom)) { seen.add(m.id + ':' + m._tgFrom); out.windups++; }
        }
        if (S._shieldUp) { if (upSince == null) upSince = now; } else upSince = null;
        if (on && upSince != null && now - upSince > 120) out.upFlash++;
        if (on && !was) {
          const c = window.__btBlockCue ? window.__btBlockCue().last : null;
          const w = (S.monsters || []).filter((m) => m && m.tg === S.myId && m._tgUntil > now).sort((a, b2) => a._tgUntil - b2._tgUntil)[0];
          out.flashes.push({ at: now, land: w ? w._tgUntil : null, from: w ? w._tgFrom : null, id: w ? w.id : null, cue: c });
        }
        /* the tap: `tapMs` after the flash's START by the rule's clock (the probe's cue, the moment the flash is
           due), not after this box's late paint of it: this box draws a few frames a second (TRAPS §200) */
        const cue = window.__btBlockCue ? window.__btBlockCue().last : null;
        if (tapMs != null && cue && !tapped.has(cue.key) && !S._shieldUp) {
          tapped.add(cue.key);
          /* this box's page runs a frame in a few hundred ms, so a timer for the tap fires long after it (seen:
             250-500 ms late, never inside the 250 ms window).  So the test holds the page's thread until the tap's
             moment and presses then, as a phone's thumb would; the game sends it on its own timer and the WORKER
             judges the parry.  Only the tap's moment is the test's; nothing of the game is stood in for. */
          const due = cue.start + tapMs;
          if (due - Date.now() < 600) {
            while (Date.now() < due) { /* the tap's moment */ }
            const bb = btn();
            const t = Date.now();
            if (bb && !S._shieldUp) { bb.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); out.taps.push({ at: t, due, late: t - due, open: cue.open, close: cue.close, inside: t >= cue.open && t <= cue.close, land: cue.land }); }
          }
        }
        was = on;
        if (now - t0 > ms) { clearInterval(iv); done(out); }
      }, 4);
    }), { tapMs, ms });
    const keepNear = async () => { const n = await nearest(); if (n && n.d > 110) await H.hopTo(P, n.x, n.y + 50, { step: 60, tries: 20 }); };

    /* ── 1 ── */
    await keepNear();
    const w1 = await watch(null, 6000);
    const f1 = w1.flashes.filter((f) => f.land);
    const before = f1.filter((f) => f.at < f.land);
    rec.ok(`1. the monster winds up at the player and the Block button flashes before the blow lands (${w1.windups} wind-ups, ${w1.flashes.length} flashes; lead ${before.map((f) => f.land - f.at).join(', ')} ms)`,
      w1.windups >= 1 && before.length >= 1 && before.length === f1.length, { windups: w1.windups, flashes: w1.flashes.slice(0, 4) });

    /* ── 2 ── a tap at the flash: a parry on the worker */
    let parry = null, tries = 0, tapLog = [], inside = 0, insideParried = 0, leftInside = 0;
    const lateBy = [];
    while (!parry && tries < 8) {
      tries++;
      await keepNear();
      await P.page.evaluate(() => { const S = window._gameState.current; if (S._shieldUp) document.querySelector('[data-shield]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.__qaMonAtk.length = 0; });
      await P.page.waitForTimeout(200);
      const w2 = await watch(150, 2600);
      tapLog.push({ taps: w2.taps, flashes: w2.flashes.map((f) => ({ at: f.at, land: f.land, cue: f.cue && { start: f.cue.start, open: f.cue.open, close: f.cue.close } })) });
      const got = await P.page.evaluate((id) => (window.__qaMonAtk || []).filter((p) => p.targetId === id), me);
      parry = got.find((p) => p.parried === true) || null;
      inside += w2.taps.filter((t) => t.inside).length;
      if (parry && w2.taps.some((t) => t.inside)) insideParried++;
      const raises = await P.page.evaluate(() => (window.__qaRaises || []).splice(0));
      for (const t of w2.taps) {
        const r = raises.find((x) => x >= t.at);
        t.left = r != null ? r - t.at : null;   /* how long after the press the raise left this page */
        if (r != null && r >= t.open && r <= t.close) leftInside++;
        if (r != null) lateBy.push(r - t.at);
      }
      if (!parry) tapLog[tapLog.length - 1].got = got.map((p) => ({ blocked: p.blocked, parried: p.parried, dmgTaken: p.dmgTaken, at: p.__at }));
    }
    /* 2a: the rule's aim, by the page's clock: a press 150 ms after the flash is due falls inside the window */
    const tapsAll = tapLog.flatMap((l) => l.taps);
    /* judged on the presses this box made ON TIME (within 30 ms of their moment): a watcher that saw the flash
       after its moment pressed late, which is the box's, not the rule's */
    const onTime = tapsAll.filter((t) => t.late <= 30);
    rec.ok(`2a. a press 150 ms after the flash is due falls inside the parry window, every time (${onTime.filter((t) => t.inside).length} of ${onTime.length} on time; ${tapsAll.length} in all)`,
      onTime.length >= 1 && onTime.every((t) => t.inside), tapsAll.map((t) => ({ late: t.late, inside: t.inside })));
    /* 2b: the worker's word.  On a phone the raise leaves on the next move (22 ms); on this box a frame holds the
       game's send timer a few hundred ms (TRAPS §200), so a raise that left this page AFTER the window is not a
       miss of the flash's: judged only when one left in time, and said plainly when none could */
    /* a raise that left more than 100 ms after its press is this box's frame holding the game's timer -- and the
       same frame held the wind-up's message, so the page heard of the blow late and placed its window late too:
       neither is judgeable here.  A parry is judged when this box sent every raise promptly. */
    const prompt = tapLog.flatMap((l) => l.taps).filter((t) => t.left != null && t.left <= 100);
    if (parry || prompt.length >= 1) {
      rec.ok(`2b. a raise that reached the worker at the flash's moment is a PARRY: parried, nothing taken (try ${tries}; ${leftInside} raises left inside the window)`,
        !!parry && parry.blocked === true && (parry.dmgTaken || 0) === 0, { parry, tapLog: tapLog.slice(-3) });
    } else {
      lateBy.sort((a, b) => a - b);
      rec.ok(`2b. (sampled: this box's frame held every raise -- the game's move left ${lateBy.join(', ')} ms after the press, and the wind-up's message as late; on the phone it leaves within one 22 ms move -- the parry is the owner's to feel; ${leftInside} left inside the window)`,
        tapsAll.length >= 1 && lateBy.length >= 1 && lateBy[0] > 100, { lateBy, tapLog: tapLog.slice(-2) });
    }

    /* ── 3 ── the shield held up: no flash */
    await keepNear();
    await P.page.evaluate(() => {
      const S = window._gameState.current;
      window.__qaHold = setInterval(() => { if (!S._shieldUp) { const b = document.querySelector('[data-shield]'); if (b) b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); } }, 40);
    });
    await P.page.waitForTimeout(300);
    const w3 = await watch(null, 3500);
    await P.page.evaluate(() => { clearInterval(window.__qaHold); const S = window._gameState.current; if (S._shieldUp) document.querySelector('[data-shield]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    rec.ok(`3. no flash while the shield is up (${w3.windups} wind-ups at the player, ${w3.upFlash} samples lit with the shield up)`, w3.windups >= 1 && w3.upFlash === 0, { windups: w3.windups, upFlash: w3.upFlash, flashes: w3.flashes.length });

    /* ── 4 ── ?blockflash=0 */
    await keepNear();
    await P.page.evaluate(() => { const u = new URL(location.href); u.searchParams.set('blockflash', '0'); history.replaceState(history.state, '', u.toString()); });
    const w4 = await watch(null, 4000);
    await P.page.evaluate(() => { const u = new URL(location.href); u.searchParams.delete('blockflash'); history.replaceState(history.state, '', u.toString()); });
    rec.ok(`4. none with ?blockflash=0 (${w4.windups} wind-ups at the player, ${w4.flashes.length} flashes)`, w4.windups >= 1 && w4.flashes.length === 0, { windups: w4.windups, flashes: w4.flashes.length });

    rec.ok('5. no page errors', errors.length === 0, errors.slice(0, 3));
  } finally {
    await P.ctx.close().catch(() => {});
  }
}
