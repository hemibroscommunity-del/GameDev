/* ═══ v2.3.6740: WHICH OF THE GAME'S REQUESTS CARRY A VERSION (card KEEP, PR 1) ═══
 *
 * The owner, 2026-11-26: "Keeping pictures a long time or indefinitely will
 * be a big boost how do I do that" -- "Yes do it".  A folder may be kept a
 * year (public/_headers, `immutable`) only once NOTHING asks for a file in it
 * without the version made from its bytes (the card's rule 2: else a changed
 * picture would be kept, old, for a year).  This is the count that rule reads.
 *
 * A phone (390 x 844, dpr 3, touch) in the world's BroTown makes ONE load
 * (recorded from the navigation: the page is reloaded once the listener is
 * on, mp-coldload's way) and ONE short tour:
 *   load     the loading screen, into BroTown, the ground quiet;
 *   land     a walk out to the Flame Fields' first spawn (the monsters' looks
 *            load as you walk: wheelMonsterArt.js);
 *   fight    swings at the nearest monster there;
 *   home     the walk back to where it arrived;
 *   windows  three windows opened and closed (gear, the bro's page, quests);
 *            v2.3.6743 (card KEEP PR 3b, the icons): and every window that
 *            shows item icons, with a bag the worker filled (fish, ore, bars,
 *            essences, hardened wood, seeds, dishes, a shard, the weapons
 *            kit): Gear and its bag, a shop (the General Store), the market
 *            (the Auction House), the Smithy, the Codex.  In each, no /icons
 *            picture may be missing (a 404, or an <img> whose file did not
 *            decode): an icon asked for at a built address with a wrong name
 *            shows as its glyph, and only this sees it.
 * Every request the browser makes for a file of tools/assets/shipped.json
 * (and the sprite bot's .webp twins) is read by tools/assets/versions.mjs
 * classify():
 *   table  its v= is the version made from the file's bytes (none today);
 *   hand   any other query: a hand-kept key (GEAR_VERSION, TRAIT_VER, a
 *          `?v=2.3.1224` written out), the ground's manifest date;
 *   bare   no query: the browser cannot tell a changed file from an old one.
 * A request for no file of the table (the build's own hashed scripts under
 * /assets/, the page, the server, a missing twin's 404) is counted apart.
 *
 * Requests from the page's workers are counted too: the context's own
 * request event (Playwright reports a dedicated worker's fetches there; the
 * ground's pictures, which only the ground worker asks for, are in the list).  A
 * picture asked for twice in one page and handed back from the page's memory
 * is not a request, and is not counted (it costs nothing either way).
 *
 * It is a CENSUS: it fails only when it could not take the count (no world,
 * the tour did not reach the fight, nothing recorded).  The counts are written
 * to docs/plan/census/KEEP-requests.md (KEEP_CENSUS_MD=0 writes none) and
 * tools/qa/mp/out/keepcensus.json (every request).  Later PRs of the card read
 * a folder's `bare` + `hand` falling to 0 here before its `_headers` block.
 *
 *   npm run build && node tools/qa/mp/run.mjs keepcensus
 *
 * v2.3.6747 (card KEEP part 8): AND A PHONE WITHOUT THE COLOUR-NUMBER TWINS
 * (the 'notwins' lane, the stage of that name).  The phone above reads the
 * 256-colour twins (p256.js): a hat's hair mask is asked for as its twin, so
 * the mask's own address (entityRenderer.js _loadHairMaskDir, then at the
 * hand key TRAIT_VER) was never asked here, and the census read 0 for a
 * folder whose loader still built a hand-keyed address (#2681's purpose
 * review).  So a second phone, `?p256=0` (the twins off: a device that draws
 * no colour numbers asks the same), wearing a hat that clips the hair
 * (MASK_HAT), loads into BroTown; every request it makes is counted with the
 * rest (the tables below are both phones'), and it FAILS if its hat's five
 * masks were not asked for as their own files (the lane proves its path).
 * `KEEP_CENSUS_LANE=notwins` runs that lane alone (no tour, no file
 * written): its /sprites/traits row is printed.
 *
 * Not measured here: what a SECOND load asks of the server.  This box's
 * static server (harness.mjs serveDist) keeps only /world/ground/ as the real
 * host does; the second-load count is honest only once it reads
 * public/_headers (a later part of the card).
 */
import * as H from './harness.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { versionTable, readRows, addressOf, classify, folderOf, KINDS, NONE } from '../../assets/versions.mjs';
import { essenceKey } from '../../../src/data/salvage.js';   /* v2.3.6743: a bag of built icons */
import { HARDENED_WOOD_RECIPES } from '../../../src/data/hardenedWood.js';
import { DISHES } from '../../../src/data/dishes.js';
import { FARM_CROP_ORDER } from '../../../src/data/farmCrops.js';

export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const FIGHT_MS = 15000;
const LOOKS_MS = 45000;
const REACH_PX = 400;
const SETTLE_MS = 4000;
/* the folders the card keeps (its "Stop after"), first in the table */
const KEPT_FIRST = ['/sprites', '/ui', '/sfx', '/icons', '/world/objects'];
const STAGES = ['load', 'land', 'fight', 'home', 'windows', 'notwins'];
/* v2.3.6747: the no-twins phone's hat: one whose meta.json says clipsHair, so
   its five hair masks are asked for (mp-longhairhat's) */
const MASK_HAT = 'cowboy-hat';
const MASKS_MS = 30000;
/* v2.3.6745 (card KEEP part 6): a SUB-FOLDER is a folder for rule 2 (the
   orchestrator's reading): a family under /sprites is kept by its own block
   ('/sprites/traits/*') when its own count is 0, without waiting for all of
   /sprites.  Each gets a row here, the folder whole and each folder in it
   (/sprites/traits/cape ...), with its requests for files not shipped (a
   bare ask for a file the build does not hold: safe under a year's keep,
   since the file, once added, is asked for at its version). */
const SUB_FOLDERS = ['/sprites/traits'];
const subFoldersOf = (address) => {
  const out = [];
  for (const s of SUB_FOLDERS) {
    if (!address.startsWith(s + '/')) continue;
    out.push(s);
    const kind = address.slice(s.length + 1).split('/')[0];
    if (kind && address.slice(s.length + 1).includes('/')) out.push(s + '/' + kind);
  }
  return out;
};

/* ═══ v2.3.6747: A KEPT FOLDER WITH ONE HAND OR BARE REQUEST IS A FAIL (the card's rule 3) ═══
   The folders public/_headers keeps a year that this card keeps (KEPT_FIRST,
   and the sub-folders' rows: /sprites/traits/*), each read against the count:
   its hand + bare must be 0.  The blocks before the card (the ground's, the
   placings') keep their own versions and are not this census's. */
function keptHoles(t) {
  let text = '';
  try { text = readFileSync(join(H.REPO, 'public', '_headers'), 'utf8'); } catch { /* no file: none kept */ }
  const kept = new Set([...text.matchAll(/^(\/[^\s*]+)\/\*$/gm)].map((m) => m[1]));
  const out = [];
  for (const [f, e] of [...t.byFolder].filter(([f]) => KEPT_FIRST.includes(f)).concat([...t.bySub])) {
    if (kept.has(f) && e.hand + e.bare > 0) out.push(`${f}: kept a year, ${e.hand} hand and ${e.bare} bare`);
  }
  return out;
}

/* the ground quiet: nothing in flight and no piece back for 5 s (mp-membudget's waitGroundQuiet) */
async function waitGroundQuiet(P, ms = 30000) {
  const t0 = Date.now();
  for (;;) {
    const q = await P.page.evaluate(() => {
      const w = window.__btWorldTrial && window.__btWorldTrial.stats;
      return w ? { loading: w.loading, quietMs: w.lastPieceAt ? Math.round(performance.now() - w.lastPieceAt) : null } : null;
    }).catch(() => null);
    if (!q || (q.loading === 0 && (q.quietMs == null || q.quietMs >= 5000)) || Date.now() - t0 >= ms) return Date.now() - t0;
    await P.page.waitForTimeout(500);
  }
}

/* the Wheel's monster looks (__btWheelArt) passing `ok`, at most `ms` (mp-membudget's waitLooks) */
async function waitLooks(P, ok, ms) {
  const t0 = Date.now();
  let a = null;
  while (Date.now() - t0 < ms) {
    a = await P.page.evaluate(() => (window.__btWheelArt ? window.__btWheelArt() : null)).catch(() => null);
    if (!a || ok(a)) return a;
    await P.page.waitForTimeout(500);
  }
  return a;
}

const near = (P) => P.page.evaluate(() => {
  const S = window._gameState.current;
  if (!S || !S.player) return null;
  let m = null, d = Infinity;
  for (const x of S.monsters || []) {
    if (!x || x.alive === false || x.dead) continue;
    const dd = Math.hypot(x.x - S.player.x, x.y - S.player.y);
    if (dd < d) { d = dd; m = { x: x.x, y: x.y, d: dd }; }
  }
  return { px: S.player.x, py: S.player.y, m };
});

/* a finger on an element: touchstart, then touchend (mp-membudget's tapSel) */
const tapSel = (P, sel, id, fx = 0.5, fy = 0.5) => P.page.evaluate(({ sel, id, fx, fy }) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  const b = el.getBoundingClientRect(), x = b.left + b.width * fx, y = b.top + b.height * fy;
  const mk = (t) => new TouchEvent(t, { bubbles: true, cancelable: true,
    touches: t === 'touchend' ? [] : [new Touch({ identifier: id, target: el, clientX: x, clientY: y })],
    changedTouches: [new Touch({ identifier: id, target: el, clientX: x, clientY: y })] });
  el.dispatchEvent(mk('touchstart'));
  el.dispatchEvent(mk('touchend'));
  return true;
}, { sel, id, fx, fy });

async function stepToward(P, dx, dy, ms) {
  const keys = [];
  if (dy < -12) keys.push('w'); else if (dy > 12) keys.push('s');
  if (dx < -12) keys.push('a'); else if (dx > 12) keys.push('d');
  for (const k of keys) await P.page.keyboard.down(k);
  await P.page.waitForTimeout(ms);
  for (const k of keys) await P.page.keyboard.up(k);
}

async function fight(P, ms) {
  const t0 = Date.now();
  let swings = 0;
  while (Date.now() - t0 < ms) {
    const s = await near(P).catch(() => null);
    if (!s || !s.m || s.m.d > 900) { await P.page.waitForTimeout(400); continue; }
    if (s.m.d > 70) await stepToward(P, s.m.x - s.px, s.m.y - s.py, Math.min(450, 60 + s.m.d * 1.2));
    else {
      if (await tapSel(P, '[data-joyzone="R"]', 52, 0.5, 0.4)) swings++;
      await P.page.waitForTimeout(220);
    }
  }
  return swings;
}

/* ── the count ── */
function tally(reqs, table, familyOf) {
  const blank = () => ({ n: 0, table: 0, hand: 0, bare: 0, files: new Set() });
  const byFolder = new Map(), byFamily = new Map(), none = new Map(), byStage = new Map();
  const handKeys = new Map(), elsewhere = new Map(), missing = new Map();
  const bySub = new Map();   /* v2.3.6745: the sub-folders' rows */
  const subOf = (f) => bySub.get(f) || (bySub.set(f, { ...blank(), missing: 0 }), bySub.get(f));
  for (const r of reqs) {
    /* another site (the fonts, the catalogue): not the game's to keep */
    if (!r.own) { elsewhere.set(r.host, (elsewhere.get(r.host) || 0) + 1); continue; }
    const c = classify(r.url, table);
    if (!c) continue;
    r.address = c.address; r.kind = c.kind;
    const st = byStage.get(r.stage) || Object.fromEntries([...KINDS, NONE].map((k) => [k, 0]));
    st[c.kind]++;
    byStage.set(r.stage, st);
    if (c.kind === NONE) {
      /* a file that does not ship, answered by the page's fallback (or a 404) */
      const f = folderOf(c.address);
      if (r.missing) { const d = c.address.replace(/[^/]+$/, '*'); missing.set(d, (missing.get(d) || 0) + 1); }
      if (r.missing) for (const s of subFoldersOf(c.address)) subOf(s).missing++;
      else none.set(f, (none.get(f) || 0) + 1);
      continue;
    }
    const f = folderOf(c.address);
    const e = byFolder.get(f) || blank();
    e.n++; e[c.kind]++; e.files.add(c.address);
    byFolder.set(f, e);
    for (const s of subFoldersOf(c.address)) { const g = subOf(s); g.n++; g[c.kind]++; g.files.add(c.address); }
    const fam = familyOf.get(c.address) || '(a sprite bot twin)';
    const g = byFamily.get(fam) || { ...blank(), folder: f };
    g.n++; g[c.kind]++; g.files.add(c.address);
    byFamily.set(fam, g);
    if (c.kind === 'hand') {
      /* v2.3.6741: the whole query (a stamped address a loader then joined
         its own key to reads 'v=<its own>?v=<key>': the card's PR 3) */
      const q = r.url.includes('?') ? r.url.slice(r.url.indexOf('?') + 1).split('#')[0] : '';
      /* the key's shape, its digits kept only when they name a release */
      const shape = q.replace(/(^|&)lane=[^&]*/, '').replace(new RegExp(`^v=${c.want}\\?`), 'v=<its own>?')
        .replace(/=[0-9a-f]{10}\b(?![.\d])/g, '=<10 hex>');
      const hk = `${f}  ?${shape}`;
      handKeys.set(hk, (handKeys.get(hk) || 0) + 1);
    }
  }
  return { byFolder, byFamily, none, byStage, handKeys, elsewhere, missing, bySub };
}

function markdown({ t, reqs, sha, when, swings, reach, masks }) {
  const order = (m) => [...m].sort((a, b) => {
    const ka = KEPT_FIRST.indexOf(a[0]), kb = KEPT_FIRST.indexOf(b[0]);
    if (ka !== kb) return (ka < 0 ? 99 : ka) - (kb < 0 ? 99 : kb);
    return b[1].n - a[1].n;
  });
  const sum = (k) => [...t.byFolder.values()].reduce((s, e) => s + e[k], 0);
  const L = [];
  L.push('# KEEP: which of the game\'s requests carry a version (the census, tag 6740)');
  L.push('');
  L.push(`Card KEEP PR 1 (\`docs/plan/cards/KEEP.md\`). Made by \`tools/qa/mp/mp-keepcensus.mjs\` on ${when}, the build of ${sha}, `
    + 'on the test box (a headless Chromium, a phone 390 x 844 at dpr 3, touch), against this repository\'s own worker and build. '
    + 'Not measured on a phone; the counts are the page\'s requests, which do not depend on the device.');
  L.push('');
  L.push('**The tour:** one load (from the navigation), into BroTown; a walk to the Flame Fields\' first spawn; '
    + `a fight there (${swings} swings, ${reach} px from the spot); home; three windows (gear, the bro's page, quests); with a bag the worker filled, the item icons' windows (Gear and its bag, the General Store, the Auction House, the Smithy, the Codex), each checked for a missing /icons picture. `
    + `Then (v2.3.6747, the stage \`notwins\`) a second phone without the colour-number twins (\`?p256=0\`), wearing the ${MASK_HAT} (a hat that clips the hair), loads into BroTown: its hat's hair masks asked for as their own files (${masks} of 5). Every table below counts both phones.`);
  L.push('');
  L.push('**The columns** (`tools/assets/versions.mjs classify`): **table** asks with `v=` equal to the first 10 characters of the file\'s '
    + 'SHA-256 in `tools/assets/shipped.json` (the version this card gives every file); **hand** with any other query (a hand-kept key: '
    + '`GEAR_VERSION`, `TRAIT_VER`, a `?v=2.3.1224` written out, a manifest\'s date); **bare** with none. '
    + 'A folder is kept a year only when its hand + bare is 0 (the card\'s rule 2). "Files" counts distinct addresses.');
  L.push('');
  L.push(`## By folder (${sum('n')} requests for ${[...t.byFolder.values()].reduce((s, e) => s + e.files.size, 0)} files of the table)`);
  L.push('');
  L.push('| folder | requests | files | table | hand | bare | kept by this card |');
  L.push('|---|---:|---:|---:|---:|---:|---|');
  for (const [f, e] of order(t.byFolder)) {
    L.push(`| \`${f}\` | ${e.n} | ${e.files.size} | ${e.table} | ${e.hand} | ${e.bare} | ${KEPT_FIRST.includes(f) ? 'yes' : 'only if easy'} |`);
  }
  L.push(`| **all** | **${sum('n')}** | | **${sum('table')}** | **${sum('hand')}** | **${sum('bare')}** | |`);
  L.push('');
  /* v2.3.6745: the sub-folders kept on their own (SUB_FOLDERS) */
  L.push('## By sub-folder (a family kept by its own block, v2.3.6745)');
  L.push('');
  L.push('A sub-folder is kept a year (its own `_headers` block, `' + SUB_FOLDERS[0] + '/*` or one folder in it) only when its own hand + bare is 0. '
    + '"Not shipped" counts the asks for a file the build does not hold (bare, the page\'s fallback answered): safe under a year\'s keep, since the file, once added, is asked for at its version.');
  L.push('');
  L.push('| sub-folder | requests | files | table | hand | bare | not shipped |');
  L.push('|---|---:|---:|---:|---:|---:|---:|');
  for (const [f, e] of [...t.bySub].sort((a, b) => (a[0] < b[0] ? -1 : 1))) L.push(`| \`${f}\` | ${e.n} | ${e.files.size} | ${e.table} | ${e.hand} | ${e.bare} | ${e.missing} |`);
  if (!t.bySub.size) L.push('| (none) | 0 | 0 | 0 | 0 | 0 | 0 |');
  L.push('');
  L.push('## By family (the ranking for PR 3: a family a PR, biggest first)');
  L.push('');
  L.push('The family is the file\'s row in `tools/assets/shipped.json` (`tools/assets/families.mjs`). Sorted by hand + bare.');
  L.push('');
  L.push('| family | folder | requests | files | table | hand | bare |');
  L.push('|---|---|---:|---:|---:|---:|---:|');
  for (const [fam, e] of [...t.byFamily].sort((a, b) => (b[1].hand + b[1].bare) - (a[1].hand + a[1].bare) || b[1].n - a[1].n)) {
    L.push(`| ${fam} | \`${e.folder}\` | ${e.n} | ${e.files.size} | ${e.table} | ${e.hand} | ${e.bare} |`);
  }
  L.push('');
  L.push('## By stage of the tour');
  L.push('');
  L.push('| stage | table | hand | bare | not a file of the table |');
  L.push('|---|---:|---:|---:|---:|');
  for (const s of STAGES) {
    const e = t.byStage.get(s) || {};
    L.push(`| ${s} | ${e.table || 0} | ${e.hand || 0} | ${e.bare || 0} | ${e[NONE] || 0} |`);
  }
  L.push('');
  L.push('## The hand-kept keys seen (the query\'s shape, by folder)');
  L.push('');
  L.push('A `<10 hex>` is a value the shape of this card\'s version that is not the file\'s own. '
    + '`v=<its own>?v=<key>` (v2.3.6741) is an address the build stamped (PR 2) to which a loader then joined its own hand key: '
    + 'that loader is the card\'s PR 3.');
  L.push('');
  L.push('| folder and query | requests |');
  L.push('|---|---:|');
  for (const [k, n] of [...t.handKeys].sort((a, b) => b[1] - a[1]).slice(0, 40)) L.push(`| \`${k.replace(/\|/g, '\\|')}\` | ${n} |`);
  if (t.handKeys.size > 40) L.push(`| (${t.handKeys.size - 40} more shapes) | |`);
  L.push('');
  L.push('## Requests for no file of the table');
  L.push('');
  L.push('The build\'s own scripts and styles (`/assets/`, already named by Vite with their hash and kept a year), the page, '
    + 'the world\'s code under `/tools/` (the ground worker\'s modules), the server\'s `/api/`.');
  L.push('');
  L.push('| folder | requests |');
  L.push('|---|---:|');
  for (const [f, n] of [...t.none].sort((a, b) => b[1] - a[1])) L.push(`| \`${f}\` | ${n} |`);
  L.push('');
  L.push('### Asked for, and not shipped');
  L.push('');
  L.push('Requests for a file that is not in the build: the page\'s fallback (`index.html`) or a 404 answered. '
    + 'A cost on every load, outside this card (its status file\'s Found).');
  L.push('');
  L.push('| folder | requests |');
  L.push('|---|---:|');
  for (const [d, n] of [...t.missing].sort((a, b) => b[1] - a[1])) L.push(`| \`${d}\` | ${n} |`);
  if (!t.missing.size) L.push('| (none) | 0 |');
  L.push('');
  L.push('### Other sites');
  L.push('');
  L.push('Not the game\'s files, not this card\'s (this box reaches no outside site, so they fail here).');
  L.push('');
  L.push('| host | requests |');
  L.push('|---|---:|');
  for (const [h, n] of [...t.elsewhere].sort((a, b) => b[1] - a[1])) L.push(`| ${h} | ${n} |`);
  if (!t.elsewhere.size) L.push('| (none) | 0 |');
  L.push('');
  L.push(`Every request: \`tools/qa/mp/out/keepcensus.json\` (not in the repository; ${reqs.length} rows).`);
  L.push('');
  return L.join('\n');
}

export async function run({ browser, wsPort, webPort, rec }) {
  const table = versionTable();
  const familyOf = new Map(readRows().map((r) => [addressOf(r.path), r.family]));
  const P = await H.newPlayer(browser, { name: 'keepcensus', wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel' });
  let stage = 'load';
  const reqs = [];
  const byReq = new Map();
  /* v2.3.6747: a context's every request, at the stage it was made (both phones) */
  const listen = (ctx) => {
    ctx.on('request', (q) => {
      const url = q.url();
      const m = /^https?:\/\/([^/]+)/i.exec(url);
      if (!m) return;
      const r = { url: url.slice(m[0].length) || '/', host: m[1], own: /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(m[1]), stage };   /* the build's server and the worker's */
      reqs.push(r);
      byReq.set(q, r);
    });
    /* a file that does not ship: harness.mjs serveDist answers it with index.html (as Pages does), or a 404 */
    ctx.on('response', (res) => {
      const r = byReq.get(res.request());
      if (!r) return;
      const type = String(res.headers()['content-type'] || '');
      r.status = res.status();
      r.missing = r.status === 404 || (/text\/html/.test(type) && !/^\/(?:index\.html)?(?:\?|$)/.test(r.url));
    });
  };
  /* ═══ v2.3.6747: THE PHONE WITHOUT THE TWINS (card KEEP part 8) ═══
     `?p256=0`, wearing MASK_HAT: one load into BroTown, and the hat's five
     hair masks asked for as their own files (the census's first phone asks
     for their twins).  Its requests join the count. */
  const noTwins = async () => {
    stage = 'notwins';
    const N = await H.newPlayer(browser, { name: 'keepcensus-nt', wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', query: 'p256=0',
      init: `try { localStorage.setItem('bt-headwear', ${JSON.stringify(MASK_HAT)}); } catch (e) {}` });
    try {
      listen(N.ctx);
      await N.page.reload({ waitUntil: 'domcontentloaded' });
      await H.enterWorld(N);
      const in2 = await H.waitFor(N, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 90000, label: 'the no-twins phone into the Wheel' }).catch(() => null);
      rec.ok('the phone without the colour-number twins (?p256=0) in the world\'s BroTown', !!in2, in2);
      const maskRe = new RegExp(`^/sprites/traits/headwear/${MASK_HAT}/hairmask/(east|north|northeast|south|southwest)\\.png(?:\\?|$)`);
      const asked = () => new Set(reqs.filter((r) => r.stage === 'notwins' && maskRe.test(r.url)).map((r) => maskRe.exec(r.url)[1]));
      const t0 = Date.now();
      while (in2 && asked().size < 5 && Date.now() - t0 < MASKS_MS) await N.page.waitForTimeout(500);
      await N.page.waitForTimeout(SETTLE_MS);
      /* the masks' twins only (the level-up burst asks for its own .p256 frames by name, twins on or off) */
      const twins = reqs.filter((r) => r.stage === 'notwins' && /\/hairmask\/[a-z]+\.p256\.png(?:\?|$)/.test(r.url)).length;
      const got = asked().size;
      rec.ok(`the no-twins phone asked for its hat's (${MASK_HAT}) five hair masks as their own files (${got} of 5; ${twins} mask twins asked)`, got === 5 && twins === 0,
        reqs.filter((r) => r.stage === 'notwins' && /hairmask/.test(r.url)).map((r) => r.url));
      return got;
    } finally {
      await N.ctx.close().catch(() => {});
    }
  };
  if (process.env.KEEP_CENSUS_LANE === 'notwins') {
    await P.ctx.close().catch(() => {});
    const masks = await noTwins();
    const t = tally(reqs, table, familyOf);
    console.log(`\n    the no-twins lane alone (${masks} of 5 masks); sub-folder   requests  table   hand   bare`);
    for (const [f, e] of [...t.bySub].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      console.log(`    ${f.padEnd(30)} ${String(e.n).padStart(9)} ${String(e.table).padStart(6)} ${String(e.hand).padStart(6)} ${String(e.bare).padStart(6)}`);
    }
    for (const r of reqs.filter((x) => /hairmask/.test(x.url))) console.log(`    ${r.kind || '?'}  ${r.url}`);
    const holes = keptHoles(t);
    rec.ok(`every folder kept a year reads 0 hand and 0 bare on the no-twins phone (the card's rule 3)`, holes.length === 0, holes);
    return;
  }
  listen(P.ctx);
  let stopAlive = false;
  let masks = 0;
  try {
    await P.page.reload({ waitUntil: 'domcontentloaded' });
    await H.enterWorld(P);
    const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
      { timeout: 90000, label: 'into the Wheel' }).catch(() => null);
    rec.ok('in the world\'s BroTown (guard)', !!ok, ok);
    if (!ok) return;
    const quiet = await waitGroundQuiet(P);
    console.log(`    the ground quiet after ${quiet} ms; ${reqs.length} requests so far`);
    const myId = await H.readState(P, (S) => S.myId);
    /* past the Mayor's gate and untouchable at the fight (mp-membudget's way, v2.3.3644/3656) */
    await H.devOp(wsPort, 'quests', myId).catch(() => null);
    await P.page.evaluate(() => {
      const keep = () => {
        const S = window._gameState && window._gameState.current, R = S && S.rpg;
        if (!R) return;
        if (!R._quests || typeof R._quests !== 'object') R._quests = {};
        if (!R._quests.tut_1) R._quests.tut_1 = true;
      };
      keep();
      window.__kcGateOpen = setInterval(keep, 100);
    });
    (async () => {
      while (!stopAlive) {
        await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 8 }).catch(() => null);
        await P.page.keyboard.press('Control').catch(() => {});
        for (let i = 0; i < 4 && !stopAlive; i++) await P.page.waitForTimeout(500).catch(() => {});
      }
    })();
    await P.page.waitForTimeout(1500);

    stage = 'land';
    const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
    const at = WHEEL_SPAWNS.ember.points[0];
    const home = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
    await H.glideTo(P, at[0], at[1] + 40);
    const looks = await waitLooks(P, (a) => a.ready > 0 && a.loading === 0, LOOKS_MS);
    const reach = await P.page.evaluate((a) => {
      const S = window._gameState.current;
      return Math.round(Math.hypot(S.player.x - a[0], S.player.y - a[1]));
    }, [at[0], at[1] + 40]);

    stage = 'fight';
    const swings = await fight(P, FIGHT_MS);
    rec.ok(`the tour reached the fight (${reach} px from the Flame Fields' spot, at most ${REACH_PX}; ${looks ? looks.ready : '?'} looks in; ${swings} swings)`,
      reach <= REACH_PX && swings > 0, { reach, swings, looks });

    stage = 'home';
    await H.glideTo(P, home.x, home.y);
    await waitGroundQuiet(P);

    stage = 'windows';
    const opened = [];
    for (const id of ['gear', 'hero', 'quests']) {
      const did = await H.dashOpen(P, id).then(() => true).catch(() => false);
      await P.page.waitForTimeout(SETTLE_MS);
      opened.push(`${id} ${did ? 'opened' : 'NOT opened'}`);
      await H.closeDest(P).catch(() => {});
      await P.page.waitForTimeout(800);
    }
    rec.ok(`three windows opened (${opened.join(', ')})`, opened.every((s) => / opened$/.test(s)), opened);

    /* v2.3.6743: the item icons' windows, each looked at for a missing icon */
    const grants = ['fish_trout', 'fish_salmon', 'ore_iron_ore', 'bar_copper', 'wood_cedar_wood',
      essenceKey('rare', 'iron'),
      Object.keys(HARDENED_WOOD_RECIPES)[0], Object.keys(DISHES)[0], 'seed_' + (FARM_CROP_ORDER[0] || 'carrot'), 'cooked_fish_trout'].filter(Boolean);
    for (const k of grants) await H.grant(wsPort, myId, 'item', { invKey: k, count: 2 }).catch(() => null);
    await H.devOp(wsPort, 'kit', myId, { what: 'weapons' }).catch(() => null);
    await P.page.waitForTimeout(1500);
    const broken = () => P.page.evaluate(() => [...document.querySelectorAll('img')]
      .filter((i) => /\/icons\//.test(i.currentSrc || i.src) && i.complete && i.naturalWidth === 0)
      .map((i) => (i.currentSrc || i.src).replace(/^https?:\/\/[^/]+/, '')));
    const shown = () => P.page.evaluate(() => [...document.querySelectorAll('img')]
      .filter((i) => /\/icons\//.test(i.currentSrc || i.src) && i.complete && i.naturalWidth > 0).length);
    const looked = [];
    const look = async (name, open, close) => {
      const did = await open().then(() => true).catch(() => false);
      await P.page.waitForTimeout(SETTLE_MS);
      const bad = did ? await broken().catch(() => ['?']) : [];
      const n = did ? await shown().catch(() => 0) : 0;
      looked.push({ name, did, shown: n, bad });
      await close().catch(() => {});
      await P.page.waitForTimeout(800);
    };
    const building = (id) => () => P.page.evaluate((b) => { window.__btBuildingWindow.open(b); }, id);
    const shut = () => P.page.evaluate(() => { window.__btBuildingWindow.open(null); });
    await look('gear (the bag)', () => H.dashOpen(P, 'gear'), () => H.closeDest(P));
    await look('shop (the General Store)', building('store'), shut);
    await look('market (the Auction House)', building('auctionhouse'), shut);
    await look('smithy', building('forge'), shut);
    await look('codex', () => H.dashOpen(P, 'encyclopedia'), () => H.closeDest(P));
    const icon404 = reqs.filter((r) => r.stage === 'windows' && /^\/icons\//.test(r.url) && r.missing).map((r) => r.url);
    for (const w of looked) console.log(`    ${w.name.padEnd(28)} ${w.did ? 'opened' : 'NOT opened'}  ${w.shown} icons shown, ${w.bad.length} missing`);
    rec.ok('the item icons\' windows opened (gear and its bag, a shop, the market, the smithy, the codex), each showing icons',
      looked.every((w) => w.did && w.shown > 0), looked.map((w) => [w.name, w.did, w.shown]));
    rec.ok('no /icons picture missing in them (no 404, no <img> that did not decode)',
      looked.every((w) => w.bad.length === 0) && icon404.length === 0, { bad: looked.filter((w) => w.bad.length), icon404 });
    await P.page.waitForTimeout(SETTLE_MS);
    stopAlive = true;
    /* the first phone closed first: what the second asks is its own */
    await P.ctx.close().catch(() => {});
    masks = await noTwins();

    /* ── the count ── */
    const t = tally(reqs, table, familyOf);
    const counted = [...t.byFolder.values()].reduce((s, e) => s + e.n, 0);
    rec.ok(`requests recorded (${reqs.length}; ${counted} for files of the table)`, counted > 0, { reqs: reqs.length });
    const holes = keptHoles(t);
    rec.ok(`every folder kept a year reads 0 hand and 0 bare, both phones (the card's rule 3)`, holes.length === 0, holes);
    console.log('\n    folder                requests  files  table   hand   bare');
    for (const [f, e] of [...t.byFolder].sort((a, b) => b[1].n - a[1].n)) {
      console.log(`    ${f.padEnd(20)} ${String(e.n).padStart(9)} ${String(e.files.size).padStart(6)} ${String(e.table).padStart(6)} ${String(e.hand).padStart(6)} ${String(e.bare).padStart(6)}`);
    }
    const OUT = join(H.REPO, 'tools/qa/mp/out');
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, 'keepcensus.json'), JSON.stringify({ swings, reach, reqs }, null, 1));
    if (process.env.KEEP_CENSUS_MD !== '0') {
      let sha = '?';
      try { sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: H.REPO, encoding: 'utf8' }).trim(); } catch { /* no git: '?' */ }
      const md = markdown({ t, reqs, sha, when: new Date().toISOString().slice(0, 10), swings, reach, masks });
      writeFileSync(join(H.REPO, 'docs/plan/census/KEEP-requests.md'), md);
      console.log('    written: docs/plan/census/KEEP-requests.md');
    }
  } finally {
    stopAlive = true;
    await P.ctx.close().catch(() => {});
  }
}
