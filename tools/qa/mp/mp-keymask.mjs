/* ═══ v2.3.7420: THE LOGIN KEY, MASKED UNTIL REVEALED, PLAYED (card ACC PR 1; screen 132) ═══
 *
 * The Account page showed the eight-word Login Key in plain view; anyone
 * looking at the phone, or a screenshot, had the character.  Now the page
 * opens on one compact row, [Reveal key] [Copy] and, set apart at its far
 * end, Log out; the eight cells masked under it.
 *
 * THE FIRST VIEW, on every device and look, BEFORE anything scrolls (the
 * audit of #2673: sideways in the game's default look the page's window is
 * 50 px tall, and the first version left Reveal 43 px and Log out 192 px
 * below its fold, where Log out is the only way out of the world): Reveal
 * and Log out each fully inside the page's window and the screen, and on
 * top at their centres.  Nothing here scrolls before that is read: tap()
 * never scrolls, so a control out of sight is a red line, not a rescue.
 *
 *   1. THE GAME'S DEFAULT LOOK (`lookDefault`, what players get), touch:
 *      upright 390 x 844, the whole journey: no key word in the page's text
 *      or any field, eight masked cells, Reveal first and Log out after it,
 *      set apart and unlike it, never focused; Copy copies the whole key
 *      while masked; Reveal shows the words 1 to 8 in order; Hide masks;
 *      leaving the page and coming back: masked; the app to the background
 *      (visibilitychange): masked; the band folded: masked.  Then the same
 *      character sideways (844 x 390), the whole journey again, and on a
 *      tablet (820 x 1180): the first view and Reveal;
 *   2. THE NEW FRAME (`ui2=1`, the harness's default), touch: upright and
 *      sideways, the whole journey;
 *   3. A COMPUTER in the default look (`wide`): 1440 x 900 and 1366 x 768,
 *      the first view, Reveal, and Reveal's focus ring the game's brass;
 *   4. THE NEW MENUS (`menus3=1`): Settings, Account: the first view,
 *      upright and sideways (the drawer).
 *
 * ONE CHARACTER plays every pass: made in the default look, then brought
 * back in a fresh browser for each other look with its key and its device
 * (H.keyAndDevice: the same device, so the worker hands it no other key).
 *
 * THE KEY: read from storage (bt_passphrase), as every phone test does,
 * never from the page.  On a busy box the worker's first key_new to a new
 * character is often lost (the audit: 1 in 8 kept; this test's first run:
 * 1 in 4): it goes to a line the page replaces while it boots, and the worker
 * makes no other for that device within REMINT_MS (10 minutes,
 * server/src/loginkeys.js), so a rejoin inside that window gets nothing.  So:
 * no key after 60 s, the socket is dropped once; still none, the test waits
 * out the ten minutes and drops it again, and the rejoin is handed a key on
 * a settled line.  Every character runs H.keepAlive (a real keystroke
 * every 20 s) for its whole pass: two minutes without input puts a page out
 * on both sides (BroTown IDLE_LOGOUT_MS, the worker's IDLE_TIMEOUT_MS), and
 * the first run of this wait found no line left to drop.  Pictures:
 * tools/qa/out/keymask-*.png (the masked ones hold no word). */
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as H from './harness.mjs';
export const lane = 'full';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'tools', 'qa', 'out');
const NEW_KEY = /^[a-z]{3,5}(?:-[a-z]{3,5}){7}$/;
const REVEAL = '[data-bt="account-keycard-reveal"]';
const DOOR = '[data-account-door]';
const COPY = '[data-bt="account-keycard-copy"]';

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
/* where a control is: its box, whether it is wholly inside its scroller's window and the screen, and on top at its centre */
const where = (P, sel) => P.page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!(r.width > 0)) return null;
  const vw = window.innerWidth, vh = window.innerHeight;
  const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
  const top = (cx >= 0 && cy >= 0 && cx < vw && cy < vh) ? document.elementFromPoint(cx, cy) : null;
  let sc = el.parentElement;
  while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
  const sr = sc ? sc.getBoundingClientRect() : { top: 0, bottom: vh, left: 0, right: vw };
  return {
    x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom),
    onTop: !!top && (top === el || el.contains(top)),
    inView: r.top >= Math.max(0, sr.top) - 1 && r.bottom <= Math.min(vh, sr.bottom) + 1 && r.left >= -1 && r.right <= vw + 1,
    fold: Math.round(Math.min(vh, sr.bottom)), scrollTop: sc ? Math.round(sc.scrollTop) : 0,
  };
}, sel);
/* a tap where the control IS: never a scroll first (a control out of sight fails, it is not brought in) */
async function tap(P, sel) {
  const b = await where(P, sel);
  if (!b || !b.inView || !b.onTop) return false;
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  if (P.touch) await P.page.touchscreen.tap(x, y); else await P.page.mouse.click(x, y);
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
/* the live socket closed from outside the page (the game's own reconnect then rejoins) */
async function dropSocket(P) {
  const cdp = await P.page.context().newCDPSession(P.page);
  try {
    const { result: proto } = await cdp.send('Runtime.evaluate', { expression: 'WebSocket.prototype' });
    const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId });
    const { result } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function(){ const live = this.filter((w) => w.readyState === 1); live.forEach((w) => w.close()); return live.length; }', returnByValue: true });
    return result.value;
  } finally { await cdp.detach().catch(() => {}); }
}
/* the worker hands a new character its eight words once it is in; wait for them.  After 60 s without
   them the socket is dropped ONCE for a rejoin; after the worker's re-mint window (10 minutes from the
   join, loginkeys.js REMINT_MS) a second time, which is handed a new key (see the header) */
const REMINT_WAIT = 10 * 60000 + 30000;
async function theKey(P, who) {
  const t0 = Date.now();
  let drops = 0;
  while (Date.now() - t0 < REMINT_WAIT + 150000) {
    const k = await keyOf(P);
    if (k && NEW_KEY.test(k)) return k;
    if ((drops === 0 && Date.now() - t0 > 60000) || (drops === 1 && Date.now() - t0 > REMINT_WAIT)) {
      drops++;
      const n = await dropSocket(P).catch((e) => 'err ' + String(e).slice(0, 60));
      console.log(`  ${who}: no Login Key after ${Math.round((Date.now() - t0) / 1000)} s; socket dropped for a rejoin (${n}; drop ${drops})`);
    }
    await P.page.waitForTimeout(1000);
  }
  return await keyOf(P);
}
async function haveKey(P, rec, who) {
  const key = await theKey(P, who);
  const words = key ? key.split('-') : [];
  rec.ok(`${who}: the character has an eight-word Login Key (guard)`, !!key && NEW_KEY.test(key) && new Set(words).size >= 2, { words: words.length });
  return key && NEW_KEY.test(key) ? key : null;
}
/* the same character back in a new browser: its key once settled.  The comeback's join may be handed a
   NEW key for this device (the worker makes one when the device's last is over REMINT_MS old), and on a
   busy box it can come well after the world is up: so watch the stored key for 45 s, and once it
   changes give it 3 s to stand */
async function settledKey(P, rec, who) {
  const t0 = Date.now();
  const k0 = await keyOf(P);
  while (Date.now() - t0 < 45000) {
    if ((await keyOf(P)) !== k0) { await P.page.waitForTimeout(3000); break; }
    await P.page.waitForTimeout(1000);
  }
  const k = await keyOf(P);
  rec.ok(`${who}: the character came back with its eight-word Login Key (guard)`, !!k && NEW_KEY.test(k), { words: k ? k.split('-').length : 0, handedAnother: k !== k0 });
  return k && NEW_KEY.test(k) ? k : null;
}

/* THE FIRST VIEW: Account just opened, nothing scrolled: Reveal and Log out wholly in view and on top */
async function firstView(P, rec, who) {
  await P.page.waitForSelector(REVEAL, { timeout: 15000 }).catch(() => {});
  await P.page.waitForTimeout(700);
  const rv = await where(P, REVEAL), door = await where(P, DOOR), cp = await where(P, COPY);
  const at = (b) => (b ? `y ${b.y}-${b.b} (fold ${b.fold}${b.onTop ? '' : ', covered'})` : 'none');
  console.log(`  ${who}: first view: Reveal ${at(rv)}, Log out ${at(door)}`);
  rec.ok(`${who}: the first view holds Reveal and Log out, wholly in sight and on top, before any scroll`,
    !!rv && !!door && rv.inView && rv.onTop && door.inView && door.onTop && rv.scrollTop === 0 && door.scrollTop === 0,
    { reveal: rv && { y: rv.y, b: rv.b, fold: rv.fold, onTop: rv.onTop }, door: door && { y: door.y, b: door.b, fold: door.fold, onTop: door.onTop } });
  const apart = await P.page.evaluate(([r, d]) => {
    const rv = document.querySelector(r), door = document.querySelector(d);
    if (!rv || !door) return null;
    return { after: !!(rv.compareDocumentPosition(door) & Node.DOCUMENT_POSITION_FOLLOWING), sameClass: rv.className === door.className, focused: document.activeElement === door };
  }, [REVEAL, DOOR]);
  rec.ok(`${who}: Log out comes after Reveal, set apart at the row's end (a gap past Copy), unlike it, never focused`,
    !!apart && apart.after && !apart.sameClass && !apart.focused && !!cp && !!door && (door.y >= cp.b || door.x - cp.r >= 12), { apart, copyRight: cp && cp.r, doorX: door && door.x });
  return { rv, door };
}

/* the whole journey on one device */
async function play(P, rec, who, key0, open) {
  await open();
  const kNow = await keyOf(P);
  const key = kNow && NEW_KEY.test(kNow) ? kNow : key0;   /* the key as it stands now (a comeback may have been handed another) */
  const words = key.split('-');
  await P.page.waitForSelector('[data-bt="account-keycard-words"]', { timeout: 15000 }).catch(() => {});
  rec.ok(`${who}: Account opens with the key card, eight cells`, (await cells(P)).length === 8, await cells(P));
  await firstView(P, rec, who);
  const l0 = await leak(P, words);
  rec.ok(`${who}: no key word is in the page's text or any field`, l0.length === 0, l0);
  rec.ok(`${who}: the cells are masked (numbered, no word) and the page says it is masked`, (await flag(P)) === '0' && (await cells(P)).every((t, i) => t.startsWith(String(i + 1)) && !/[a-z]/i.test(t)), await cells(P));
  await shot(P, who + '-masked');

  /* Copy works while masked and shows nothing */
  await P.page.evaluate(() => { try { window.__copied = null; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); } catch (e) { /* none */ } });
  const tc = await tap(P, COPY);
  const copied = await P.page.evaluate(() => window.__copied);
  rec.ok(`${who}: Copy still copies the whole key while it is masked, and the page still shows none`, tc && copied === key && (await leak(P, words)).length === 0, { tapped: tc, copied: copied === key });

  /* Reveal: the eight words, numbered, in order */
  await tap(P, REVEAL);
  const c1 = await cells(P);
  rec.ok(`${who}: Reveal shows the eight words, numbered 1 to 8 in order`, (await flag(P)) === '1' && c1.length === 8 && c1.every((t, i) => t === String(i + 1) + words[i]), c1.length);
  await tap(P, REVEAL);
  rec.ok(`${who}: Hide masks them again`, (await flag(P)) === '0' && (await leak(P, words)).length === 0, await cells(P));

  /* leaving the page and coming back */
  await tap(P, REVEAL);
  rec.ok(`${who}: (revealed again before leaving)`, (await flag(P)) === '1', null);
  await H.dashOpen(P, 'more');
  await P.page.waitForTimeout(600);
  rec.ok(`${who}: leaving the page: no word is left in the page`, (await leak(P, words)).length === 0, (await leak(P, words)).length);
  await open();
  await P.page.waitForSelector('[data-bt="account-keycard-words"]', { timeout: 15000 }).catch(() => {});
  await P.page.waitForTimeout(500);
  rec.ok(`${who}: back on Account: masked again`, (await flag(P)) === '0' && (await leak(P, words)).length === 0, await cells(P));

  /* the app going to the background */
  await tap(P, REVEAL);
  const was = await flag(P);
  await P.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  const bgNow = await flag(P);   /* read at once: flushSync has painted the mask in the event itself */
  await P.page.waitForTimeout(400);
  const bg = await flag(P);
  await P.page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
  rec.ok(`${who}: the app to the background masks it (at once, in the event)`, was === '1' && bgNow === '0' && bg === '0' && (await leak(P, words)).length === 0, { was, bgNow, bg });

  /* the band folded (the page stays up under it) */
  await tap(P, REVEAL);
  const was2 = await flag(P);
  await P.page.evaluate(() => { try { window.__broDashPanelBus.toBar(); } catch (e) { /* none */ } });
  await P.page.waitForTimeout(600);
  const gone = await flag(P);   /* null: the page unmounted; '0': masked while up */
  rec.ok(`${who}: closing the band masks it (or takes the page away)`, was2 === '1' && gone !== '1' && (await leak(P, words)).length === 0, { was2, gone });
}

/* the first view on one more screen, then Reveal there */
async function glance(P, rec, who, key0, open) {
  await open();
  const kNow = await keyOf(P);
  const key = kNow && NEW_KEY.test(kNow) ? kNow : key0;
  const words = key.split('-');
  await firstView(P, rec, who);
  rec.ok(`${who}: masked at open, no word in the page`, (await flag(P)) === '0' && (await leak(P, words)).length === 0, await flag(P));
  await shot(P, who + '-masked');
  const t = await tap(P, REVEAL);
  rec.ok(`${who}: Reveal, tapped where it stands, shows the words`, t && (await flag(P)) === '1' && (await cells(P)).every((c, i) => c === String(i + 1) + words[i]), { tapped: t });
  await tap(P, REVEAL);
}

const bandAccount = (P) => async () => { await H.dashOpen(P, 'account'); };
const turn = async (P, w, h) => { await H.dashOpen(P, 'more').catch(() => {}); await P.page.setViewportSize({ width: w, height: h }); await P.page.waitForTimeout(2500); };

export async function run({ browser, wsPort, webPort, rec }) {
  let kd = null;   /* the one character's key and device, after the first pass */

  /* ── 1. the game's default look: upright, sideways, a tablet (the character made here, turned) ── */
  const D = await H.newPlayer(browser, { name: 'Keyplain', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true, lookDefault: true });
  D.touch = true;
  const stopD = H.keepAlive(D);
  try {
    if (await inWorld(D, rec, 'default')) {
      const key = await haveKey(D, rec, 'default');
      if (key) {
        kd = await H.keyAndDevice(D);
        await play(D, rec, 'default-up390', key, bandAccount(D));
        await turn(D, 844, 390);
        await play(D, rec, 'default-side844', key, bandAccount(D));
        await turn(D, 820, 1180);
        await glance(D, rec, 'default-tab820', key, bandAccount(D));
        kd = await H.keyAndDevice(D);
      }
    }
  } finally { stopD(); await D.page.context().close().catch(() => {}); }
  if (!kd || !NEW_KEY.test(kd.phrase || '')) return;   /* no key: nothing else can be read (its red line is above) */

  /* the same character, back in a fresh browser on the same device (its key and device), for each other look */

  /* ── 2. the new frame (ui2=1): upright, then sideways ── */
  const F = await H.newPlayer(browser, { name: 'Keyplain', wsPort, webPort, world: 'wheel', phrase: kd.phrase, device: kd.device, viewport: { width: 390, height: 844 }, touch: true });
  F.touch = true;
  const stopF = H.keepAlive(F);
  try {
    if (await inWorld(F, rec, 'frame')) {
      const key = await settledKey(F, rec, 'frame');
      if (key) {
        await play(F, rec, 'frame-up390', key, bandAccount(F));
        await turn(F, 844, 390);
        await play(F, rec, 'frame-side844', key, bandAccount(F));
        kd = await H.keyAndDevice(F);
      }
    }
  } finally { stopF(); await F.page.context().close().catch(() => {}); }

  /* ── 3. a computer, the default look: 1440 x 900, then 1366 x 768 ── */
  const C = await H.newPlayer(browser, { name: 'Keyplain', wsPort, webPort, world: 'wheel', phrase: kd.phrase, device: kd.device, viewport: { width: 1440, height: 900 }, wide: true, lookDefault: true });
  C.touch = false;
  const stopC = H.keepAlive(C);
  try {
    if (await inWorld(C, rec, 'desk')) {
      const key = await settledKey(C, rec, 'desk');
      if (key) {
        await glance(C, rec, 'desk1440', key, bandAccount(C));
        /* Reveal's focus ring: the game's brass, 2 px (the browser's own was 1 px near-black on slate).  Blurred
           first: glance's click left it focused the mouse's way, and focusing a focused control changes nothing */
        const ring = await C.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; el.blur(); el.focus({ focusVisible: true }); const cs = getComputedStyle(el); return { fv: el.matches(':focus-visible'), w: cs.outlineWidth, c: cs.outlineColor, st: cs.outlineStyle }; }, REVEAL);
        await shot(C, 'desk1440-reveal-focused');
        rec.ok('desk1440: Reveal focused shows the game\'s brass ring', !!ring && ring.fv && ring.w === '2px' && ring.st === 'solid' && ring.c === 'rgb(234, 198, 117)', ring);
        await C.page.evaluate(() => { try { document.activeElement && document.activeElement.blur(); } catch (e) { /* none */ } });
        await turn(C, 1366, 768);
        await glance(C, rec, 'lap1366', key, bandAccount(C));
        kd = await H.keyAndDevice(C);
      }
    }
  } finally { stopC(); await C.page.context().close().catch(() => {}); }

  /* ── 4. the new menus (menus3=1): Settings, Account, upright then sideways ── */
  const M = await H.newPlayer(browser, { name: 'Keyplain', wsPort, webPort, world: 'wheel', phrase: kd.phrase, device: kd.device, viewport: { width: 390, height: 844 }, touch: true, query: 'menus3=1' });
  M.touch = true;
  const stopM = H.keepAlive(M);
  const m3Account = async () => {
    if (!(await M.page.$('[data-m3-settings]'))) {
      await tap(M, '[data-menus3-gear]');
      await M.page.waitForFunction(() => !!document.querySelector('[data-m3-settings]'), null, { timeout: 15000 }).catch(() => {});
      await M.page.waitForTimeout(400);
    }
    await tap(M, '[data-m3-srail="account"]');
    await M.page.waitForTimeout(500);
  };
  try {
    if (await inWorld(M, rec, 'menus3')) {
      await M.page.waitForFunction(() => !!(window.__btMenus3 && window.__btMenus3.on()), null, { timeout: 30000 }).catch(() => {});
      const key = await settledKey(M, rec, 'menus3');
      if (key) {
        await glance(M, rec, 'menus3-up390', key, m3Account);
        await tap(M, '[data-menus3-x]');
        await M.page.setViewportSize({ width: 844, height: 390 });
        await M.page.waitForTimeout(2500);
        await glance(M, rec, 'menus3-side844', key, m3Account);
      }
    }
  } finally { stopM(); await M.page.context().close().catch(() => {}); }
}
