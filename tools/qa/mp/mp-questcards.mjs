/* ═══ THE QUESTS TAB AS A RAIL AND ONE CARD (v2.3.6937, card OG part 17) ═══
 *
 * The owner, 2026-12-01, with their wireframe: "Modify the structures of
 * quest and codex to be like this wireframe mockup."  Plays the tab on an
 * upright iPhone (390 x 844), in today's band:
 *   1. the four folder tabs Active | Daily | Open | Done; the rail's tile of
 *      the quest taken with its "0/4"; the card whole with no scrolling:
 *      the face, the name, "giver · place", the star, what to do with its
 *      count, the reward chips, Gold Road and Codex; nothing under 13 px;
 *   2. the star tracks it (the tile wears it; the note says what it does);
 *   3. the face's bubble says the giver's line, its x shuts it;
 *   4. Done with nothing handed in: "No quests here"; Open: the offers or the line;
 *   5. Codex opens the Codex tab;
 *   6. sideways (844 x 390) it still draws, no page errors.
 * `?questcards=0` is today's pages (mp-questpages plays them).
 * v2.3.6951 (card OG part 31): the owner, 2026-12-02, "They don't realize which one they're on": the
 * tab row is gone; ONE list, each entry the giver's picture with its kind's word ("Active", "Daily",
 * "Untaken", "Done"), the card's top saying the same.  Part 1 reads the list (no tabs; the kinds in
 * order; tut_1 first, "Active", its "0/4"), part 4 taps an entry of each other kind there is.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const lane = 'full';

const PHONE = { width: 390, height: 844 };

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'Cards', wsPort, webPort, viewport: PHONE, touch: true, dpr: 2, world: 'wheel', query: 'ui2=0' });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 300)));
  const stopAlive = H.keepAlive(P);
  try {
    await body({ P, wsPort, rec, OUT });
  } finally {
    stopAlive();
    rec.ok(`7. no page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3));
    await P.ctx.close().catch(() => {});
  }
}

async function openQuests(P) {
  await H.unfoldBand(P).catch(() => {});
  const ok = await H.openDest(P, 'Quests').then(() => true).catch(() => false);
  if (!ok || !(await P.page.waitForSelector('[data-quests-page]', { timeout: 5000 }).then(() => true).catch(() => false))) {
    await P.page.evaluate(() => { const b = window.__broDashPanelBus; if (b) b.open('quests'); });
    await P.page.waitForSelector('[data-quests-page]', { timeout: 6000 }).catch(() => {});
  }
}

const look = (P) => P.page.evaluate(() => {
  const root = document.querySelector('[data-quests-page]');
  if (!root) return null;
  const rb = root.getBoundingClientRect();
  const card = root.querySelector('[data-quest-card]');
  const cb = card ? card.getBoundingClientRect() : null;
  const inside = (sel) => { const e = root.querySelector(sel); if (!e || !cb) return null; const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= cb.top - 1 && r.bottom <= cb.bottom + 1; };
  const small = [];
  for (const el of root.querySelectorAll('*')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < 13) small.push({ t: el.textContent.trim().slice(0, 30), px });
  }
  const txt = (sel) => { const e = root.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
  return {
    mode: root.dataset.questsPage, view: root.dataset.questView, open: root.dataset.questOpen,
    root: { b: Math.round(rb.bottom), h: Math.round(rb.height), ch: root.clientHeight, sh: root.scrollHeight }, vh: innerHeight,
    card: card ? { id: card.dataset.questCard, ch: card.clientHeight, sh: card.scrollHeight, h: Math.round(cb.height) } : null,
    tabs: [...root.querySelectorAll('[data-quest-tab]')].map((e) => ({ id: e.dataset.questTab, word: e.textContent.trim(), lit: e.getAttribute('aria-selected') })),
    tiles: [...root.querySelectorAll('[data-quest-rail] button')].map((e) => ({ id: e.dataset.questRow || e.dataset.questOfferRow || e.dataset.questDoneRow || (e.dataset.questKind === 'daily' ? 'daily' : undefined), kind: e.dataset.questKind || null, word: ((e.querySelector('[data-quest-word]') || {}).textContent || '').trim() || null, w: Math.round(e.getBoundingClientRect().width), badge: (e.querySelector('[data-quest-badge]') || {}).textContent || null, star: !!e.querySelector('[data-quest-tile-star]') })),
    seen: Object.fromEntries(['[data-quest-face]', '[data-journal-title]', '[data-quest-card-sub]', '[data-quest-track]', '[data-journal-now]', '[data-journal-count]', '[data-journal="reward"]', '[data-quest-road]', '[data-quest-codex]'].map((s) => [s, inside(s)])),
    title: txt('[data-journal-title]'), sub: txt('[data-quest-card-sub]'), now: txt('[data-journal-now]'), count: txt('[data-journal-count]'),
    chips: [...root.querySelectorAll('[data-quest-chip]')].map((e) => e.textContent.trim()),
    kindTop: txt('[data-quest-card-kind]'), none: txt('[data-quest-card-none]'), note: txt('[data-quest-track-note]'), speech: txt('[data-quest-speech]'),
    small, txt: root.innerText || '',
  };
});

async function body({ P, wsPort, rec, OUT }) {
  const shot = (name) => P.page.screenshot({ path: join(OUT, `questcards-${name}.png`) }).catch(() => {});
  const tapEl = async (sel) => { await P.page.locator(sel).first().click(); await P.page.waitForTimeout(500); };
  await H.enterWorld(P);
  const inWorld = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
    { timeout: 120000, label: 'into the world' }).catch(() => null);
  rec.ok('in the world\'s BroTown (guard)', !!inWorld, inWorld);
  if (!inWorld) return;
  await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, [data-coach-card], [data-coach-ring] { visibility: hidden !important; }' }).catch(() => {});
  const me = await H.readState(P, (S) => S.myId);

  const accept = (q) => P.page.evaluate((qid) => { const S = window._gameState.current; if (S && S.channel) S.channel.send({ type: 'quest_accept', payload: { questId: qid } }); }, q);
  await accept('tut_1');
  let q = await H.waitFor(P, (S) => ((S.rpg && S.rpg._quests) || {}).tut_1 || null, (v) => v === 'active', { timeout: 15000, label: 'tut_1 active' }).catch(() => null);
  if (q !== 'active') {
    await H.devOp(wsPort, 'testmode', me, { on: true }).catch(() => {});
    await accept('tut_1');
    q = await H.waitFor(P, (S) => ((S.rpg && S.rpg._quests) || {}).tut_1 || null, (v) => v === 'active', { timeout: 15000, label: 'tut_1 active' }).catch(() => null);
  }
  rec.ok(`1. Into the Blue taken (tut_1 ${q}) (guard)`, q === 'active');
  if (q !== 'active') return;
  await P.page.evaluate(() => window.__btTrackedQuest && window.__btTrackedQuest.set(null));

  /* ── 1. the tab ── */
  await openQuests(P);
  await P.page.waitForSelector('[data-quests-page="cards"] [data-quest-card="tut_1"]', { timeout: 8000 }).catch(() => {});
  let L = await look(P);
  /* v2.3.6951: no tab row; the one list, a word beside each giver, the kinds in the list's order */
  const ORDER = ['active', 'daily', 'open', 'done'];
  const WORD = { active: 'Active', daily: 'Daily', open: 'Untaken', done: 'Done' };
  const inOrder = (ts) => ts.every((t, i) => i === 0 || ORDER.indexOf(ts[i - 1].kind) <= ORDER.indexOf(t.kind));
  rec.ok(`1. no tabs (${L && L.tabs.length}); the list: ${L && L.tiles.map((t) => t.word + ' ' + t.id + (t.badge ? ' ' + t.badge : '')).join(', ')}`,
    !!L && L.mode === 'cards' && L.tabs.length === 0 && L.tiles.length >= 1 && L.tiles.every((t) => ORDER.includes(t.kind) && t.word === WORD[t.kind]) && inOrder(L.tiles),
    L && { mode: L.mode, tabs: L.tabs, tiles: L.tiles });
  rec.ok(`1. the quest taken leads it: ${L && L.tiles[0] && L.tiles[0].word + ' ' + L.tiles[0].id + ' ' + L.tiles[0].badge} (${L && L.tiles[0] && L.tiles[0].w} px wide); the card's top says "${L && L.kindTop}"`,
    !!L && L.tiles[0].id === 'tut_1' && L.tiles[0].kind === 'active' && L.tiles[0].badge === '0/4' && /^active$/i.test(L.kindTop || ''), L && { tile: L.tiles[0], kindTop: L.kindTop });
  rec.ok(`1. the card whole, no scrolling (card ${L && L.card && L.card.sh + '/' + L.card.ch}, band ${L && L.root.sh + '/' + L.root.ch}, bottom ${L && L.root.b}/${L && L.vh})`,
    !!L && !!L.card && L.card.sh <= L.card.ch + 1 && L.root.sh <= L.root.ch + 1 && L.root.b <= L.vh + 1, L && { card: L.card, root: L.root });
  rec.ok(`1. all of it seen at once: "${L && L.title}", "${L && L.sub}", "${L && L.now}" ${L && L.count}, chips ${L && L.chips.join(' | ')}`,
    !!L && Object.values(L.seen).every((v) => v === true) && L.title === 'Into the Blue' && /^Mayor Bro · Earth Forest/.test(L.sub || '') && /Slime Remains/.test(L.now || '') && L.count === '0/4' && L.chips.length >= 1 && /25 gold/i.test(L.chips[0]),
    L && L.seen);
  rec.ok(`1. readable: nothing under 13 px (${L && L.small.length}); plain words, never "Wheel" or "remnants"`, !!L && L.small.length === 0 && !/Wheel|remnant/i.test(L.txt), L && L.small.slice(0, 4));
  await shot('01-active');

  /* ── 2. Track ── */
  await tapEl('[data-quest-track]');
  L = await look(P);
  const tr = await P.page.evaluate(() => window.__btTrackedQuest && window.__btTrackedQuest.get());
  rec.ok(`2. the star tracks it (tracked ${tr}; the tile's star ${L && L.tiles[0] && L.tiles[0].star}; "${L && L.note}")`, tr === 'tut_1' && !!L && L.tiles[0].star && !!L.note, { tr, note: L && L.note });

  /* ── 3. the giver's line ── */
  await tapEl('[data-quest-face]');
  L = await look(P);
  rec.ok(`3. the face says the giver's line: "${L && (L.speech || '').slice(0, 60)}"`, !!L && /^Mayor Bro:/.test(L.speech || '') && (L.speech || '').length > 15, L && L.speech);
  await shot('02-speech');
  await tapEl('[data-quest-speech] [data-esc]');
  L = await look(P);
  rec.ok('3. its x shuts it', !!L && !L.speech);

  /* ── 4. the other kinds, from the list (v2.3.6951: no tabs) ── */
  L = await look(P);
  rec.ok(`4. nothing handed in: no Done entry (${L && L.tiles.filter((t) => t.kind === 'done').length})`, !!L && !L.tiles.some((t) => t.kind === 'done'), L && L.tiles);
  for (const k of ['open', 'daily']) {
    if (!L || !L.tiles.some((t) => t.kind === k)) { rec.ok(`4. no ${WORD[k]} entry to tap (none in the list)`, true); continue; }
    await tapEl(`[data-quest-rail] [data-quest-kind="${k}"]`);
    const K = await look(P);
    rec.ok(`4. ${WORD[k]}: its card, its top saying "${K && K.kindTop}" (view ${K && K.view})`, !!K && K.view === k && !!K.card && new RegExp('^' + WORD[k] + '$', 'i').test(K.kindTop || ''), K && { view: K.view, card: K.card, kindTop: K.kindTop });
    await shot('03-' + k);
  }
  await tapEl('[data-quest-row="tut_1"]');

  /* ── 5. Codex ── */
  await tapEl('[data-quest-codex]');
  const cx = await P.page.evaluate(() => !document.querySelector('[data-quests-page]'));
  rec.ok('5. Codex leaves Quests for the Codex tab', cx);
  /* v2.3.6939 (card OG part 19): ON the quest's thing (Slime Remains: three monsters drop it, so its
     item card), and "‹ Quest" back to this quest's card */
  await P.page.waitForSelector('[data-codex-grid="items"] [data-cx-card="slime-remnants"]', { timeout: 8000 }).catch(() => {});
  const on = await P.page.evaluate(() => {
    const c = document.querySelector('[data-cx-card]'), b = document.querySelector('[data-cx-back]'), g = document.querySelector('[data-codex-grid]');
    return { tab: g && g.dataset.codexGrid, card: c && c.dataset.cxCard, back: b && b.dataset.cxBack, word: b && b.textContent.trim() };
  });
  rec.ok(`5. the Codex opens on the quest's item (${on.tab} ${on.card}), Back reading "${on.word}"`, on.tab === 'items' && on.card === 'slime-remnants' && on.back === 'quest' && /Quest/.test(on.word || ''), on);
  await shot('04-codex');
  await tapEl('[data-cx-back="quest"]');
  const home = await P.page.waitForSelector('[data-quests-page="cards"] [data-quest-card="tut_1"]', { timeout: 6000 }).then(() => true).catch(() => false);
  rec.ok('5. "‹ Quest" comes back to the quest\'s card', home);

  /* ── 6. sideways ── */
  await P.page.setViewportSize({ width: 844, height: 390 });
  await P.page.waitForTimeout(800);
  await openQuests(P);
  await P.page.waitForSelector('[data-quests-page="cards"]', { timeout: 6000 }).catch(() => {});
  L = await look(P);
  rec.ok(`6. sideways it still draws (card ${L && L.card && L.card.id}, band ${L && L.root.h} px; ${L && L.tiles.length} in the list)`, !!L && L.mode === 'cards' && !!L.card && L.tiles.length >= 1, L && { card: L.card, root: L.root });
  await shot('05-sideways');

  /* the owner's picture (v2.3.6951): three quests in hand, as on their screenshot of 2026-12-02 (a
     picture only, nothing asserted: the givers may hold them back) */
  await P.page.setViewportSize(PHONE);
  await H.devOp(wsPort, 'testmode', me, { on: true }).catch(() => {});
  for (const extra of ['farm_1', 'smith_1', 'fish_1']) { await accept(extra); await P.page.waitForTimeout(600); }
  await openQuests(P);
  await P.page.waitForTimeout(1500);
  await shot('07-words-three');

  /* ── 8. v2.3.6951: `?questwords=0` gives the four tabs back, as they were ── */
  const u = new URL(P.page.url()); u.searchParams.set('questwords', '0');
  await P.page.goto(u.toString(), { waitUntil: 'domcontentloaded' });
  await H.enterWorld(P);   /* the login door again, the same character (mp-bakekeep's way) */
  await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: 'back in the world' }).catch(() => null);
  await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, [data-coach-card], [data-coach-ring] { visibility: hidden !important; }' }).catch(() => {});
  await openQuests(P);
  await P.page.waitForSelector('[data-quests-page="cards"] [data-quest-tab]', { timeout: 8000 }).catch(() => {});
  /* the tab a fresh page opens on is the old page's own choice (made before the journal may have
     arrived): only that one is lit is asserted; then Active, for the owner's picture */
  await tapEl('[data-quest-tab="active"]').catch(() => {});
  L = await look(P);
  rec.ok(`8. ?questwords=0: the tabs ${L && L.tabs.map((t) => t.word + (t.lit === 'true' ? '*' : '')).join(' | ')}, no words in the rail (${L && L.tiles.length} tiles)`,
    !!L && L.tabs.map((t) => t.word).join('|') === 'Active|Daily|Untaken|Done' && L.tabs[0].lit === 'true' && L.tiles.length >= 1 && L.tiles.every((t) => !t.word), L && { tabs: L.tabs, tiles: L.tiles });
  await shot('06-tabs');
}
