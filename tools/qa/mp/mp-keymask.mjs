/* ═══ v2.3.7420: THE LOGIN KEY, MASKED UNTIL REVEALED, PLAYED (card ACC PR 1; screen 132) ═══
 *
 * The Account page showed the eight-word Login Key in plain view; anyone
 * looking at the phone, or a screenshot, had the character.  Now:
 *
 *   1. UPRIGHT (390 x 844, touch): More -> Settings -> Account: the page's
 *      TEXT holds none of the eight words (nor any field's value), the eight
 *      cells are drawn masked, the first thing to focus is Reveal and never
 *      Log out, Log out sits below the key and looks nothing like Reveal; a
 *      tap on Reveal shows the eight words, numbered 1 to 8 in order; Hide
 *      masks them again; Reveal, then Back and Account again: masked again
 *      (the page was left); Reveal, then the band folded: masked;
 *      Reveal, then the app going to the background (visibilitychange):
 *      masked; Copy writes the whole key while masked and the page still
 *      shows none of it;
 *   2. SIDEWAYS (844 x 390, the same character turned on its side): the same, start to end.
 *
 * The key is read from storage (bt_passphrase), as every phone test does,
 * never from the page.  Pictures: tools/qa/out/keymask-*.png. */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');
const NEW_KEY = /^[a-z]{3,5}(?:-[a-z]{3,5}){7}$/;

const keyOf = (P) => P.page.evaluate(() => { try { return localStorage.getItem('bt_passphrase'); } catch (e) { return null; } });
/* what a reader of the page could take the key from: every text node AND every field's value */
const leak = (P, words) => P.page.evaluate((ws) => {
  const text = (document.body.innerText || '') + ' ' + (document.body.textContent || '');
  const vals = Array.from(document.querySelectorAll('input, textarea')).map((e) => e.value || '').join(' ');
  const all = (text + ' ' + vals).toLowerCase();
  return ws.filter((w) => new RegExp('(^|[^a-z])' + w + '([^a-z]|$)').test(all));
}, words);
const cells = (P) => P.page.evaluate(() => Array.from(document.querySelectorAll('[data-bt="account-keycard-words"] li')).map((li) => (li.textContent || '').trim()));
const flag = (P) => P.page.evaluate(() => { const o = document.querySelector('[data-bt="account-keycard-words"]'); return o ? o.getAttribute('data-keyshown') : null; });
const box = (P, sel) => P.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null; }, sel);
async function tap(P, sel) {
  await P.page.evaluate((s) => { const el = document.querySelector(s); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, sel).catch(() => {});
  await P.page.waitForTimeout(200);
  const b = await box(P, sel);
  if (!b) return false;
  await P.page.touchscreen.tap(b.x + b.w / 2, b.y + b.h / 2);
  await P.page.waitForTimeout(500);
  return true;
}
async function shot(P, name) {
  try { mkdirSync(OUT, { recursive: true }); await P.page.screenshot({ path: path.join(OUT, 'keymask-' + name + '.png') }); } catch (e) { /* a picture only */ }
}
async function inWorld(P, rec, who) {
  await H.enterWorld(P);
  const w = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'in the world' }).catch(() => null);
  rec.ok(`${who}: in the world (BroTown)`, !!w, w);
  if (!w) return false;
  await P.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, [data-coach-card], [data-coach-ring] { visibility: hidden !important; }' }).catch(() => {});
  await P.page.waitForTimeout(1500);
  return true;
}
/* the worker hands a new character its eight words once it is in; wait for them */
async function theKey(P) {
  for (let i = 0; i < 120; i++) {
    const k = await keyOf(P);
    if (k && NEW_KEY.test(k)) return k;
    await P.page.waitForTimeout(750);
  }
  return await keyOf(P);
}
const openAccount = (P) => H.dashOpen(P, 'account');

async function play(P, rec, who, joined) {
  if (!joined && !(await inWorld(P, rec, who))) return;
  const key = await theKey(P);
  const words = key ? key.split('-') : [];
  rec.ok(`${who}: the character has an eight-word Login Key (guard)`, !!key && NEW_KEY.test(key) && new Set(words).size >= 2, { words: words.length });
  if (!(key && NEW_KEY.test(key))) return;

  await openAccount(P);
  await P.page.waitForSelector('[data-bt="account-keycard-words"]', { timeout: 15000 }).catch(() => {});
  rec.ok(`${who}: Account opens with the key card, eight cells`, (await cells(P)).length === 8, await cells(P));
  const l0 = await leak(P, words);
  rec.ok(`${who}: no key word is in the page's text or any field`, l0.length === 0, l0);
  rec.ok(`${who}: the cells are masked (numbered, no word) and the page says it is masked`, (await flag(P)) === '0' && (await cells(P)).every((t, i) => t.startsWith(String(i + 1)) && !/[a-z]/i.test(t)), await cells(P));
  await shot(P, who + '-masked');

  /* the first control the page offers is Reveal; Log out is below the key and not alike */
  const order = await P.page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('[data-bt="account-keycard-reveal"], [data-account-door], [data-bt="account-keycard"] button'));
    const rv = document.querySelector('[data-bt="account-keycard-reveal"]'), door = document.querySelector('[data-account-door]');
    if (!rv || !door) return null;
    const first = els.find((e) => e.getBoundingClientRect().width > 0);
    return { firstIsReveal: first === rv, doorAfterReveal: !!(rv.compareDocumentPosition(door) & Node.DOCUMENT_POSITION_FOLLOWING), doorBelow: door.getBoundingClientRect().top > rv.getBoundingClientRect().bottom, sameClass: rv.className === door.className, active: document.activeElement === door };
  });
  rec.ok(`${who}: Reveal comes first, Log out after the key and unlike it, never focused`, !!order && order.firstIsReveal && order.doorAfterReveal && order.doorBelow && !order.sameClass && !order.active, order);

  /* Copy works while masked and shows nothing */
  await P.page.evaluate(() => { try { window.__copied = null; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); } catch (e) { /* none */ } });
  await tap(P, '[data-bt="account-keycard"] button.button-secondary');
  const copied = await P.page.evaluate(() => window.__copied);
  rec.ok(`${who}: Copy still copies the whole key while it is masked, and the page still shows none`, copied === key && (await leak(P, words)).length === 0, { copied: copied === key });

  /* Reveal: the eight words, numbered, in order */
  await tap(P, '[data-bt="account-keycard-reveal"]');
  const c1 = await cells(P);
  rec.ok(`${who}: Reveal shows the eight words, numbered 1 to 8 in order`, (await flag(P)) === '1' && c1.length === 8 && c1.every((t, i) => t === String(i + 1) + words[i]), c1);
  await shot(P, who + '-revealed');
  await tap(P, '[data-bt="account-keycard-reveal"]');
  rec.ok(`${who}: Hide masks them again`, (await flag(P)) === '0' && (await leak(P, words)).length === 0, await cells(P));

  /* leaving the page and coming back */
  await tap(P, '[data-bt="account-keycard-reveal"]');
  rec.ok(`${who}: (revealed again before leaving)`, (await flag(P)) === '1', null);
  await H.dashOpen(P, 'more');
  await P.page.waitForTimeout(600);
  rec.ok(`${who}: leaving the page: no word is left in the page`, (await leak(P, words)).length === 0, await leak(P, words));
  await openAccount(P);
  await P.page.waitForSelector('[data-bt="account-keycard-words"]', { timeout: 15000 }).catch(() => {});
  rec.ok(`${who}: back on Account: masked again`, (await flag(P)) === '0' && (await leak(P, words)).length === 0, await cells(P));

  /* the app going to the background */
  await tap(P, '[data-bt="account-keycard-reveal"]');
  const was = await flag(P);
  await P.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await P.page.waitForTimeout(400);
  const bg = await flag(P);
  await P.page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
  rec.ok(`${who}: the app to the background masks it`, was === '1' && bg === '0' && (await leak(P, words)).length === 0, { was, bg });

  /* the band folded (the page stays up under it) */
  await tap(P, '[data-bt="account-keycard-reveal"]');
  const was2 = await flag(P);
  await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
  await P.page.waitForTimeout(600);
  const gone = await flag(P);   /* null: the page unmounted; '0': masked while up */
  rec.ok(`${who}: closing the band masks it (or takes the page away)`, was2 === '1' && gone !== '1' && (await leak(P, words)).length === 0, { was2, gone });
}

export async function run({ browser, wsPort, webPort, rec }) {
  /* one character, turned on its side after the upright pass (a second join would wait on the worker's
     key again, and the box is shared) */
  const P = await H.newPlayer(browser, { name: 'Keymask', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true });
  try {
    await play(P, rec, 'upright');
    await H.dashOpen(P, 'more').catch(() => {});
    await P.page.setViewportSize({ width: 844, height: 390 });
    await P.page.waitForTimeout(2500);
    await play(P, rec, 'sideways', true);
  } finally { await P.page.context().close().catch(() => {}); }
}
