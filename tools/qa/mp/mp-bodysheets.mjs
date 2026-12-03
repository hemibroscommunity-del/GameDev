/* ═══ v2.3.7120 (card LIT, PR 19): WHOSE ARE THE FULL-COLOUR BODY SHEETS? ═══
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
const LOOKS = [{ name: 'owner', init: OWNER, key: 'red/blue/blue/' }, { name: 'default', init: null, key: 'default/default/default/' }];

const sample = (P) => P.page.evaluate(() => (window.__btBodySheetsDrawn ? window.__btBodySheetsDrawn() : null));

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
