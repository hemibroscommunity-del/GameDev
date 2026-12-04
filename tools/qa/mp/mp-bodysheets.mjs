/* ═══ v2.3.7120 (card LIT, PR 22): WHOSE ARE THE FULL-COLOUR BODY SHEETS? ═══
 *
 * LIT 17's flag 4: with the owner's look, lit, `__btLookMarks().copiesMB`
 * read 33.9 MB of full-colour body sheets held (playerSkins.js _bodySheets),
 * bare or armoured, while the bro is drawn from the colour numbers.  The
 * phone has about 8 MB of room.  This scenario names each sheet held (its key:
 * skin/trousers/boots/.../pose/facing), its MB, and whether any sprite on the
 * stage drew from it at any sample (`__btBodySheetsDrawn`): standing in
 * BroTown, walking the eight facings, then in iron plate and greaves.
 * Two looks: the owner's (a red monkey, One Eye, checked boots, the cowboy
 * hat) and the default.  `?lit=1` (the box's software chip stays flat by
 * default, TRAPS §225).  BT_QA_SHEETS_ONLY=owner|default takes one.
 * BT_QA_SHEETS_QUERY adds to both pages' address (an off-ramp's A/B).
 */
import * as H from './harness.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const OWNER = `try {
  localStorage.setItem('bt-species', 'monkey'); localStorage.setItem('bt-skin', 'red');
  localStorage.setItem('bt-hair', 'afro'); localStorage.setItem('bt-haircolor', 'default');
  localStorage.setItem('bt-shirt', 'none'); localStorage.setItem('bt-gear-v3-shirt', 'none');
  localStorage.setItem('bt-pants', 'blue'); localStorage.setItem('bt-shoes', 'blue');
  localStorage.setItem('bt-shoespat', 'check:9'); localStorage.setItem('bt-eyestyle', 'one-eye');
  localStorage.setItem('bt-headwear', 'cowboy-hat'); localStorage.setItem('bt-hatcolor', 'default');
} catch (e) {}`;
/* `key`: the start of the bro's own sheets' keys (skin/trousers/boots), to tell them from the townsfolk's */
const LOOKS = [{ name: 'owner', init: OWNER, key: 'red/blue/blue/' }, { name: 'default', init: null, key: 'default/default/default/' },
  /* v2.3.7123 (card LIT, PR 23): beside the townsfolk the numbers refuse (the Farmer's wtf eyes, the Beastmaster's
     sleepy ones): their sheets held and drawn, and their pictures by day, unlit and by night (litfolk-*.png) */
  { name: 'folk', init: null, key: 'default/default/default/', folk: ['farmer_bro', 'beastmaster_bro'] },
  /* v2.3.7124 (card LIT, PR 24): the owner fishing bare (the pose held, mp-fisharmour's fixture): his fish sheet held
     and drawn, and his picture by day, unlit and by night (litfish-*.png) */
  { name: 'fish', init: OWNER, key: 'red/blue/blue/', fish: true },
  /* v2.3.7125 (card LIT, PR 25): the owner picking up in armour (the freeze held): in a chest plate alone (his body and
     drawings), then plate and greaves (his body hidden: the head over the plates and its drawings); litpickup-*.png */
  { name: 'pickup', init: OWNER, key: 'red/blue/blue/', pickup: true }];

const sample = (P) => P.page.evaluate(() => (window.__btBodySheetsDrawn ? window.__btBodySheetsDrawn() : null));

/* v2.3.7123: where a townsperson stands on the page (CSS px), for a crop round him */
const npcAt = (P, id) => P.page.evaluate((who) => {
  const S = window._gameState && window._gameState.current;
  const cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
  const n = ((S && S.npcs) || []).find((q) => q && q.id === who);
  if (!S || !cv || !n || !S.camera) return null;
  const r = cv.getBoundingClientRect();
  return { x: r.left + (n.x - S.camera.x) * (S._worldScaleX || 1), y: r.top + (n.y - S.camera.y) * (S._worldScaleY || 1), k: S._worldScaleX || 1 };
}, id);
async function folkVisit(P, L, OUT, rec) {
  const tag = process.env.BT_QA_SHEETS_QUERY ? '-' + process.env.BT_QA_SHEETS_QUERY.replace(/[^a-z0-9]+/gi, '') : '';
  for (const id of L.folk) {
    /* beside him (below, so he faces the camera), never a tap: a tap opens his window over the world */
    const pos = await P.page.evaluate((who) => { const n = ((window._gameState.current.npcs) || []).find((q) => q && q.id === who); return n ? { x: n.x, y: n.y } : null; }, id);
    if (pos) await H.hopTo(P, pos.x + 60, pos.y + 50, { step: 100, gap: 260, tries: 80 }).catch(() => {});
    await H.closeNpcDialogue(P).catch(() => {});
    for (let i = 0; i < 8; i++) { await P.page.waitForTimeout(400); await sample(P); }
    const at = await npcAt(P, id);
    const shot = async (name) => {
      if (!at) return null;
      const clip = { x: Math.max(0, Math.round(at.x - 40)), y: Math.max(0, Math.round(at.y - 80)), width: 80, height: 90 };
      const buf = await P.page.screenshot({ clip });
      writeFileSync(join(OUT, 'litfolk-' + id + tag + '-' + name + '.png'), buf);
      return H.decodePng(buf);
    };
    const day = await shot('day');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(800);
    const flat = await shot('unlit');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.45, r: 260, a: 1 }] }));
    await P.page.waitForTimeout(800);
    await shot('night');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    /* his crop, lit by day against the same instant unlit: pixels a few levels apart, and his left half against his right */
    let n = 0, ch = 0, left = 0, right = 0;
    if (day && flat) {
      const L2 = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
      for (let y = 0; y < day.height; y++) for (let x = 0; x < day.width; x++) {
        const d = L2(day, x, y) - L2(flat, x, y); n++;
        if (Math.abs(d) < 3) continue;
        ch++; if (x < day.width / 2) left += d; else right += d;
      }
    }
    const ab = { n, changed: ch, share: n ? +(100 * ch / n).toFixed(1) : 0, left: Math.round(left), right: Math.round(right) };
    const rows = ((await sample(P)) || []).filter((x) => x.frames);
    const theirs = rows.filter((x) => x.key.indexOf(L.key) !== 0);
    const drawn = theirs.filter((x) => x.seen).map((x) => (x.marks ? 'drawings ' : 'COPY ') + x.key.split('|')[1] + ' ' + x.key.split('/').slice(0, 3).join('/'));
    console.log('    ' + id + ': at ' + JSON.stringify(at) + '; drawn from: ' + JSON.stringify(drawn) + '; lit against unlit ' + JSON.stringify(ab));
    if (!tag) rec.ok(L.name + ': ' + id + ' drawn lit, his drawings over the numbers (no full copy drawn)', drawn.some((d) => /^drawings /.test(d)) && !drawn.some((d) => /^COPY /.test(d)), drawn);
    else rec.ok(L.name + ': ' + id + ' (' + tag + ') drawn from his full copy, as before', drawn.some((d) => /^COPY /.test(d)), drawn);
  }
  const rows = ((await sample(P)) || []).filter((x) => x.frames);
  const sum = (f) => +rows.filter(f).reduce((a, x) => a + (x.mb || 0), 0).toFixed(2);
  const report = { folkCopiesMB: sum((x) => !x.marks && x.key.indexOf(L.key) !== 0), folkMarksMB: sum((x) => x.marks && x.key.indexOf(L.key) !== 0), allMB: sum(() => true) };
  console.log('    folk: ' + JSON.stringify(report));
  writeFileSync(join(OUT, 'bodysheets-folk' + tag + '.json'), JSON.stringify({ report, rows }, null, 1));
}

/* v2.3.7124: the owner fishing, bare: the pose held on the page (mp-fisharmour's fixture), the census and his crop */
async function fishVisit(P, L, OUT, rec) {
  const tag = process.env.BT_QA_SHEETS_QUERY ? '-' + process.env.BT_QA_SHEETS_QUERY.replace(/[^a-z0-9]+/gi, '') : '';
  await P.page.evaluate(() => {
    for (const sl of ['shirt', 'chest', 'legs']) window.__btGearSet(sl, 'none');
    window.__fishPin = () => {
      const s = window._gameState.current;
      if (!s || window.__fishPinOff) return;
      const now = Date.now();
      s._extraction = { nodeId: 'qa', nodeRef: { id: 'qa', x: s.player.x + 20, y: s.player.y, gatherLvl: 1, alive: true, nodeType: 'water' },
        skill: 'fishing', startedAt: now, windowOpensAt: now + 4000, windowClosesAt: now + 6000, status: 'waiting', swipeSamples: [] };
      requestAnimationFrame(window.__fishPin);
    };
    window.__fishPin();
  });
  for (let i = 0; i < 16; i++) { await P.page.waitForTimeout(400); await sample(P); }
  const at = await P.page.evaluate(() => {
    const S = window._gameState.current, cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    return { x: r.left + (S.player.x - S.camera.x) * (S._worldScaleX || 1), y: r.top + (S.player.y - S.camera.y) * (S._worldScaleY || 1) };
  });
  const shot = async (name) => {
    const clip = { x: Math.max(0, Math.round(at.x - 45)), y: Math.max(0, Math.round(at.y - 62)), width: 90, height: 100 };
    const buf = await P.page.screenshot({ clip });
    writeFileSync(join(OUT, 'litfish' + tag + '-' + name + '.png'), buf);
    return H.decodePng(buf);
  };
  const day = await shot('day');
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
  await P.page.waitForTimeout(800);
  const flat = await shot('unlit');
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.45, r: 260, a: 1 }] }));
  await P.page.waitForTimeout(800);
  await shot('night');
  await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
  let n = 0, ch = 0, left = 0, right = 0;
  const L2 = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  for (let y = 0; y < day.height; y++) for (let x = 0; x < day.width; x++) {
    const d = L2(day, x, y) - L2(flat, x, y); n++;
    if (Math.abs(d) < 3) continue;
    ch++; if (x < day.width / 2) left += d; else right += d;
  }
  const ab = { n, changed: ch, share: n ? +(100 * ch / n).toFixed(1) : 0, left: Math.round(left), right: Math.round(right) };
  /* how much of each fish sheet is drawn on (alpha > 0), to tell a sheet of drawings from a whole body */
  const fill = await P.page.evaluate(() => {
    const out = {};
    const rows = window.__btBodySheets ? window.__btBodySheets() : [];
    return rows.filter((x) => /\|fish\//.test(x.key)).map((x) => x.key.slice(-40) + ' ' + x.mb);
  });
  console.log('    fish sheets: ' + JSON.stringify(fill));
  const own = await P.page.evaluate(() => (window.__btSelfSprites ? (window.__btSelfSprites() || []).map((x) => x.name + ' ' + x.url.slice(-30) + (x.look ? ' (look)' : '')) : null));
  const rows = ((await sample(P)) || []).filter((x) => x.frames && /\|fish\//.test(x.key) && x.key.indexOf(L.key) === 0);
  const drawn = rows.filter((x) => x.seen).map((x) => (x.marks ? 'drawings ' : 'COPY ') + x.mb + ' MB');
  const held = rows.map((x) => (x.marks ? 'drawings ' : 'copy ') + x.mb + ' MB');
  console.log('    fish: the bro ' + JSON.stringify(own) + '; his fish sheets held ' + JSON.stringify(held) + ', drawn ' + JSON.stringify(drawn) + '; lit against unlit ' + JSON.stringify(ab));
  if (!tag) {
    rec.ok(L.name + ': fishing bare, lit: his drawings over the numbers\' fish frame, his fish copy neither drawn nor held', drawn.some((d) => /^drawings /.test(d)) && !held.some((h) => /^copy /.test(h)), { held, drawn });
    rec.ok(L.name + ': his crop changes under the sun', ab.share > 3, ab);
  } else rec.ok(L.name + ': (' + tag + ') fishing from his full-colour fish sheet, as before', drawn.some((d) => /^COPY /.test(d)), { held, drawn });
  await P.page.evaluate(() => { window.__fishPinOff = true; });
}

/* v2.3.7125: the owner picking up in armour, the freeze held on the page */
async function pickupVisit(P, L, OUT, rec) {
  const tag = process.env.BT_QA_SHEETS_QUERY ? '-' + process.env.BT_QA_SHEETS_QUERY.replace(/[^a-z0-9]+/gi, '') : '';
  for (const o of [{ key: 'plate', chest: 'ironplate', legs: 'none' }, { key: 'set', chest: 'ironplate', legs: 'irongreaves' }]) {
    await P.page.evaluate((o) => {
      window.__btGearSet('shirt', 'none'); window.__btGearSet('chest', o.chest); window.__btGearSet('legs', o.legs);
      window.__pickPinOff = false;
      window.__pickPin = () => { const s = window._gameState.current; if (!s || window.__pickPinOff) return; s._lootFreezeUntil = Date.now() + 1000; requestAnimationFrame(window.__pickPin); };
      window.__pickPin();
    }, o);
    for (let i = 0; i < 20; i++) { await P.page.waitForTimeout(400); await sample(P); }
    const own = await P.page.evaluate(() => (window.__btSelfSprites ? (window.__btSelfSprites() || []).map((x) => ({ name: x.name, url: x.url.slice(-34), look: x.look, alpha: x.alpha })) : []));
    const body = own.find((x) => x.name === '_spriteBody' || x.name === '_shadeRef');
    const head = own.find((x) => x.name === '_bodyHead');
    const marks = own.find((x) => x.name === '_lookMarks');
    const headMarks = own.find((x) => x.name === '_bodyHeadMarks' || x.name === 'bodyHeadMarks');
    const at = await P.page.evaluate(() => {
      const S = window._gameState.current, cv = document.querySelector('canvas.brotown-canvas') || document.querySelector('canvas');
      const r = cv.getBoundingClientRect();
      return { x: r.left + (S.player.x - S.camera.x) * (S._worldScaleX || 1), y: r.top + (S.player.y - S.camera.y) * (S._worldScaleY || 1) };
    });
    const shot = async (name) => {
      const buf = await P.page.screenshot({ clip: { x: Math.max(0, Math.round(at.x - 45)), y: Math.max(0, Math.round(at.y - 62)), width: 90, height: 100 } });
      writeFileSync(join(OUT, 'litpickup' + tag + '-' + o.key + '-' + name + '.png'), buf);
      return H.decodePng(buf);
    };
    const day = await shot('day');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 0, lamps: [] }));
    await P.page.waitForTimeout(800);
    const flat = await shot('unlit');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold({ sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.45, r: 260, a: 1 }] }));
    await P.page.waitForTimeout(800);
    await shot('night');
    await P.page.evaluate(() => window.__btLitHold && window.__btLitHold(null));
    let n = 0, ch = 0, left = 0, right = 0;
    const L2 = (img, x, y) => { const c = img.at(x, y); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
    for (let y = 0; y < day.height; y++) for (let x = 0; x < day.width; x++) {
      const d = L2(day, x, y) - L2(flat, x, y); n++;
      if (Math.abs(d) < 3) continue;
      ch++; if (x < day.width / 2) left += d; else right += d;
    }
    const ab = { share: n ? +(100 * ch / n).toFixed(1) : 0, left: Math.round(left), right: Math.round(right) };
    const heads = await P.page.evaluate(() => (window.__btHeadSheets ? window.__btHeadSheets() : null));
    console.log('    pickup ' + o.key + ': body ' + JSON.stringify(body) + ' marks ' + JSON.stringify(marks) + ' head ' + JSON.stringify(head) + ' headMarks ' + JSON.stringify(headMarks) + '; head sheets ' + JSON.stringify(heads) + '; lit against unlit ' + JSON.stringify(ab));
    if (!tag) {
      if (o.key === 'plate') rec.ok(L.name + ': picking up in a chest plate, his body from the numbers with his drawings over it', !!(body && body.look && marks && marks.alpha > 0), { body, marks });
      rec.ok(L.name + ': ' + o.key + ': the head over the plates from the numbers (bodyheads), his drawings over it', !!(head && head.look && headMarks && headMarks.alpha > 0), { head, headMarks });
      /* v2.3.7105: drawn in order, the drawings the very next thing after the head (never under it, never over a plate it went behind) */
      const hi = own.indexOf(head), mi = own.indexOf(headMarks);
      rec.ok(L.name + ': ' + o.key + ': the head\'s drawings drawn right after the head', hi >= 0 && mi === hi + 1, { order: own.map((x) => x.name) });
    } else rec.ok(L.name + ': ' + o.key + ' (' + tag + '): the head over the plates his full-colour copy, as before', !!(head && !head.look), head);
  }
  await P.page.evaluate(() => { window.__pickPinOff = true; });
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const only = process.env.BT_QA_SHEETS_ONLY || '';
  const extra = process.env.BT_QA_SHEETS_QUERY || '';
  for (const L of LOOKS) {
    if (only && only !== L.name) continue;
    const P = await H.newPlayer(browser, { name: 'Sheets' + L.name, wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel',
      query: 'lit=1' + (extra ? '&' + extra : ''), init: L.init });
    try {
      await H.enterWorld(P);
      const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 90000, label: 'into the world (' + L.name + ')' }).catch(() => null);
      rec.ok(L.name + ': in the world (guard)', !!ok, ok);
      if (!ok) continue;
      await P.page.waitForTimeout(8000);
      if (L.folk) { await folkVisit(P, L, OUT, rec); continue; }
      if (L.fish) { await fishVisit(P, L, OUT, rec); continue; }
      if (L.pickup) { await pickupVisit(P, L, OUT, rec); continue; }
      const stick = (x, y) => P.page.evaluate(([x, y]) => { const S = window._gameState.current; S.stickX = x; S.stickY = y; }, [x, y]);
      const walk = async () => {
        for (const [x, y] of [[0, 1], [0.7, 0.7], [1, 0], [0.7, -0.7], [0, -1], [-0.7, -0.7], [-1, 0], [-0.7, 0.7]]) {
          await stick(x, y);
          for (let i = 0; i < 4; i++) { await P.page.waitForTimeout(300); await sample(P); }
        }
        await stick(0, 0);
        for (let i = 0; i < 4; i++) { await P.page.waitForTimeout(400); await sample(P); }
      };
      for (let i = 0; i < 6; i++) { await sample(P); await P.page.waitForTimeout(500); }
      const bare = await sample(P);
      await walk();
      const walked = await sample(P);
      await P.page.evaluate(() => { window.__btGearSet('chest', 'ironplate'); window.__btGearSet('legs', 'irongreaves'); });
      await P.page.waitForTimeout(20000);   /* the armour's pass, re-run by the equip */
      await walk();
      const all = await sample(P);
      const lm = await P.page.evaluate(() => (window.__btLookMarks ? window.__btLookMarks() : null));
      const spared = await P.page.evaluate(() => (window.__btSheetsSpared ? window.__btSheetsSpared() : null));   /* v2.3.7120 */
      const sum = (list, f) => +list.filter(f).reduce((a, x) => a + (x.mb || 0), 0).toFixed(2);
      const rows = (all || []).filter((x) => x.frames);
      const report = {
        look: L.name, sheets: rows.length,
        mb: sum(rows, () => true), copiesMB: sum(rows, (x) => !x.marks), marksMB: sum(rows, (x) => x.marks),
        unseenCopiesMB: sum(rows, (x) => !x.marks && !x.seen), seenCopiesMB: sum(rows, (x) => !x.marks && x.seen),
        bareCopiesMB: sum((bare || []).filter((x) => x.frames && !x.marks), () => true),
        walkedCopiesMB: sum((walked || []).filter((x) => x.frames && !x.marks), () => true),
        lookMarks: lm && { copiesMB: lm.copiesMB, gpuMB: lm.gpuMB, lit: lm.lit }, spared,
        ownCopiesMB: sum(rows, (x) => !x.marks && x.key.indexOf(L.key) === 0), ownUnseenCopiesMB: sum(rows, (x) => !x.marks && !x.seen && x.key.indexOf(L.key) === 0),
      };
      console.log('    ' + L.name + ': ' + JSON.stringify(report));
      for (const x of rows.sort((a, b) => b.mb - a.mb)) console.log('      ' + (x.seen ? 'DRAWN ' : 'unseen') + ' ' + x.mb.toFixed(3) + ' MB  ' + x.frames + 'f  ' + x.key);
      writeFileSync(join(OUT, 'bodysheets-' + L.name + '.json'), JSON.stringify({ report, rows }, null, 1));
      rec.ok(L.name + ': the census read (a sheet list and the stage\'s sources)', rows.length > 0 || L.name === 'default', report);
    } finally {
      await P.ctx.close().catch(() => {});
    }
  }
}
