/* ═══ v2.3.6697: THE DASHBOARD'S PULL HANDLE IS GONE (card UI2-grip) ═══
 *
 * The owner, 2026-11-26, after trying the new controller on their iPhone:
 * "New controller looks good but remove the pull handle on the dashboard.  It
 * has an open button making pull handle redundant.  Also pull handle implies
 * stretching when dashboard is really just minimized or expanded".
 *
 * Upright, at 390 x 844 and 430 x 932, with the controller on (the default)
 * and the new frame on (the default) and off (`?ui2=0`), folded and open:
 *   1. no element matches .bt-band-grip, and a tap where the tab stood (the
 *      band's top-edge centre, 8 px above it) reaches what is under it, not
 *      the fold: the hit wears no [data-dash-fold], and the tap changes
 *      neither the fold nor the dashboard;
 *   2. the row's own control folds and unfolds (under the frame Gear and
 *      Close, under ?ui2=0 OPEN / CLOSE), and with a page open its Close
 *      closes the page and folds; exactly one control wears [data-dash-fold];
 *   3. `?bandgrip=1` draws today's handle, it alone wears the hook, and the
 *      same point hits it (so the point in 1 is where the tab stood);
 *   4. no page errors;
 *   5. v2.3.6949 (card OG part 29; the owner, 2026-12-02: "Use arrow in place
 *      of "open" button on dashboard. Flip it to face down for "close""):
 *      under the game's default look (`ui2=0`) the OPEN / CLOSE chip is the owner's arrow,
 *      its picture loaded (warmed on the loading screen), pointing up
 *      folded and turned top to bottom open (the img's computed transform),
 *      no word on it, its box at least 44 px; `?foldarrow=0` the words.
 *      BT_SHOTS_DIR=dir saves the 390 px band folded and open (the owner's
 *      picture: docs/shots/).
 *      v2.3.6954 (card OG part 34; the owner, 2026-12-02: "Swap out arrows
 *      for expanded minimize icons of plus and minus"): by default the chip
 *      is the owner's PLUS folded and MINUS open (two files, neither turned),
 *      upright AND sideways (844 x 390); `?plusminus=0` the arrow as above.
 *      BT_FOLDARROW_ONLY=1 runs step 5 alone.
 *
 *   node tools/qa/mp/run.mjs bandgrip
 */
import * as H from './harness.mjs';
export const lane = 'full';

const SIZES = [{ width: 390, height: 844 }, { width: 430, height: 932 }];

const read = (P) => P.page.evaluate(() => {
  const folds = Array.from(document.querySelectorAll('[data-dash-fold]'));
  const b = window.__broDashPanelBus;
  const fr = document.querySelector('[data-dash-frame]');
  return {
    grips: document.querySelectorAll('.bt-band-grip').length,
    folds: folds.length,
    fold: folds[0] ? folds[0].getAttribute('data-dash-fold') : null,
    wearer: folds[0] ? (folds[0].className.includes('bt-band-grip') ? 'grip' : folds[0].getAttribute('data-dash-ctl') || (folds[0].hasAttribute('data-dash-close') ? 'chip' : folds[0].tagName)) : null,
    mode: b ? b.state.mode : null,
    frame: fr ? fr.getAttribute('data-dash-frame') : null,
  };
});

/* where the tab stood: the band's top-edge centre, 8 px above it; what the
   page puts there, and whether it (or a parent) is the fold */
const probe = (P) => P.page.evaluate(() => {
  const d = document.querySelector('.bt-dashboard');
  if (!d) return null;
  const r = d.getBoundingClientRect();
  const x = Math.round(r.left + r.width / 2);
  const y = Math.round(r.top - 8);
  const el = document.elementFromPoint(x, y);
  const name = (e) => !e ? null : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  return {
    x, y, hit: name(el),
    fold: !!(el && el.closest('[data-dash-fold]')),
    grip: !!(el && el.closest('.bt-band-grip')),
    inBand: !!(el && el.closest('.bt-dashboard')),
  };
});

async function tapFold(P, sel) {
  const loc = P.page.locator(sel).first();
  await loc.waitFor({ state: 'visible', timeout: 6000 });
  await loc.tap({ force: true });
  await P.page.waitForTimeout(900);
}

async function oneSetup(browser, wsPort, webPort, rec, { label, query, ui2 }) {
  const P = await H.newPlayer(browser, { name: 'Grip' + label.replace(/[^a-z0-9]/gi, '').slice(0, 6), wsPort, webPort, viewport: SIZES[0], touch: true, world: 'wheel', query });
  const errs = [];
  P.page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 200)));
  try {
    await H.enterWorld(P);
    for (const vp of SIZES) {
      const at = `${label} ${vp.width}x${vp.height}`;
      await P.page.setViewportSize(vp);
      await P.page.waitForTimeout(1500);
      /* folded and open, each: no handle, and the tab's point is not the fold */
      for (const want of ['min', 'open']) {
        if (want === 'min') await H.foldBand(P); else await H.unfoldBand(P);
        const s = await read(P);
        const p = await probe(P);
        rec.ok(`1. ${at} ${want}: no .bt-band-grip, one control wears the fold, the tab's point is not the fold (hit ${p && p.hit})`,
          s.fold === want && s.grips === 0 && s.folds === 1 && p && !p.fold && !p.grip, { s, p });
        /* the tap itself: nothing about the band changes */
        await P.page.touchscreen.tap(p.x, p.y);
        await P.page.waitForTimeout(800);
        const s2 = await read(P);
        rec.ok(`1. ${at} ${want}: a tap there changes neither the fold nor the dashboard`,
          s2.fold === s.fold && s2.mode === s.mode && s2.frame === s.frame, { before: s, after: s2 });
      }
      /* 2. the row's control: folds and unfolds, and closes a page and folds */
      await H.unfoldBand(P);
      await tapFold(P, '[data-dash-fold="open"]');
      const f1 = await read(P);
      await tapFold(P, '[data-dash-fold="min"]');
      const f2 = await read(P);
      rec.ok(`2. ${at}: the row's control folds (${f1.fold}, ${f1.wearer}) and unfolds (${f2.fold}, ${f2.wearer})`,
        f1.fold === 'min' && f2.fold === 'open' && (ui2 ? f1.wearer === 'gear' && f2.wearer === 'close' : f1.wearer === 'chip' && f2.wearer === 'chip'), { f1, f2 });
      await H.dashOpen(P, 'quests');
      await P.page.waitForTimeout(700);
      const o = await read(P);
      await tapFold(P, '[data-dash-fold="open"]');
      const c = await read(P);
      rec.ok(`2. ${at}: with a page open (${o.mode}, ${o.frame}) its Close closes the page and folds (${c.mode}, ${c.frame}, ${c.fold})`,
        (ui2 ? o.frame === 'page' : o.mode === 'expanded') && c.fold === 'min' && (ui2 ? c.frame === 'closed' : c.mode === 'bar'), { o, c });
    }
    rec.ok(`4. ${label}: no page errors`, errs.length === 0, errs.slice(0, 5));
  } finally {
    await P.ctx.close().catch(() => {});
  }
}

async function gripBack(browser, wsPort, webPort, rec, { label, query }) {
  const P = await H.newPlayer(browser, { name: 'Grip' + label.replace(/[^a-z0-9]/gi, '').slice(0, 6), wsPort, webPort, viewport: SIZES[0], touch: true, world: 'wheel', query });
  const errs = [];
  P.page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 200)));
  try {
    await H.enterWorld(P);
    await H.unfoldBand(P);
    const s = await read(P);
    const p = await probe(P);
    rec.ok(`3. ${label}: the handle is drawn, it alone wears the fold, and the tab's point hits it (hit ${p && p.hit})`,
      s.grips === 1 && s.folds === 1 && s.wearer === 'grip' && s.fold === 'open' && p && p.grip, { s, p });
    await tapFold(P, '.bt-band-grip');
    const f1 = await read(P);
    await tapFold(P, '.bt-band-grip');
    const f2 = await read(P);
    rec.ok(`3. ${label}: a tap on the handle folds (${f1.fold}) and unfolds (${f2.fold}), as before`, f1.fold === 'min' && f2.fold === 'open', { f1, f2 });
    rec.ok(`4. ${label}: no page errors`, errs.length === 0, errs.slice(0, 5));
  } finally {
    await P.ctx.close().catch(() => {});
  }
}

/* 5. the owner's arrow on the chip (v2.3.6949) */
const chip = (P) => P.page.evaluate(() => {
  const c = document.querySelector('[data-dash-close]');
  if (!c) return null;
  const r = c.getBoundingClientRect();
  const img = c.querySelector('img');
  return {
    state: c.getAttribute('data-dash-close'), dir: c.getAttribute('data-fold-arrow'), face: c.getAttribute('data-fold-face'),
    text: (c.textContent || '').trim(), aria: c.getAttribute('aria-label'),
    w: Math.round(r.width), h: Math.round(r.height), ta: getComputedStyle(c).touchAction,
    tint: img ? getComputedStyle(img.parentElement, '::after').backgroundImage : null,
    img: img ? { src: img.getAttribute('src'), loaded: img.complete && img.naturalWidth > 0, turn: getComputedStyle(img).transform } : null,
  };
});
async function arrow(browser, wsPort, webPort, rec, { label, query, words, plusminus, viewport }) {
  const P = await H.newPlayer(browser, { name: 'Arrow' + label.replace(/[^a-z0-9]/gi, '').slice(0, 6), wsPort, webPort, viewport: viewport || SIZES[0], touch: true, world: 'wheel', query });
  const errs = [];
  P.page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 200)));
  const shots = process.env.BT_SHOTS_DIR;
  try {
    await H.enterWorld(P);
    for (const want of ['min', 'open']) {
      if (want === 'min') await H.foldBand(P); else await H.unfoldBand(P);
      await P.page.waitForTimeout(600);
      const c = await chip(P);
      if (plusminus) {
        /* v2.3.6954: the plus folded, the minus open, two files, neither turned */
        const pic = want === 'min' ? 'plus' : 'minus';
        rec.ok(`5. ${label} ${want}: the chip is the owner's ${pic}, loaded, not turned (${c && c.img && c.img.turn}), no word, ${c && c.w}x${c && c.h}`,
          !!c && c.state === want && c.dir === (want === 'min' ? 'up' : 'down') && c.face === pic && c.text === '' && !!c.aria
          && !!c.img && c.img.loaded && new RegExp('fold-' + pic + '\\.png(\\?|$)').test(c.img.src) && c.img.turn === 'none'
          /* sideways the band's row is 40 px tall and the chip is as tall as the buttons beside it (its box
             unchanged since the words): 40 there, 44 upright */
          && c.w >= 44 && c.h >= (viewport && viewport.width > viewport.height ? 40 : 44) && c.ta === 'manipulation', c);
        if (shots) await P.page.screenshot({ path: `${shots}/plusminus-${label.replace(/[^a-z0-9]/gi, '')}-${want === 'min' ? 'plus-folded' : 'minus-open'}.png` });
      } else if (words) {
        rec.ok(`5. ${label} ${want}: the chip reads its word (${c && c.text}), no picture`,
          !!c && c.state === want && c.text === (want === 'min' ? 'OPEN' : 'CLOSE') && !c.img && !c.dir, c);
      } else {
        rec.ok(`5. ${label} ${want}: the chip is the owner's arrow, loaded, ${want === 'min' ? 'up' : 'turned down'} (${c && c.img && c.img.turn}), no word, ${c && c.w}x${c && c.h}`,
          !!c && c.state === want && c.dir === (want === 'min' ? 'up' : 'down') && c.face === 'arrow' && c.text === '' && !!c.aria
          && !!c.img && c.img.loaded && /fold-arrow\.png(\?|$)/.test(c.img.src)
          && (want === 'min' ? c.img.turn === 'none' : /^matrix\(1, 0, 0, -1, 0, 0\)$/.test(c.img.turn))
          && c.tint.includes(want === 'min' ? 'rgb(101, 248, 138)' : 'rgb(255, 97, 91)')
          && c.w >= 44 && c.h >= (viewport && viewport.width > viewport.height ? 40 : 44) && c.ta === 'manipulation', c);
        if (shots) await P.page.screenshot({ path: `${shots}/foldarrow-${want === 'min' ? 'up-folded' : 'down-open'}.png` });
      }
    }
    await tapFold(P, '[data-dash-close="open"]');
    const f = await chip(P);
    rec.ok(`5. ${label}: a tap on it folds the band (${f && f.state})`, !!f && f.state === 'min', f);
    rec.ok(`4. ${label}: no page errors`, errs.length === 0, errs.slice(0, 5));
  } finally {
    await P.ctx.close().catch(() => {});
  }
}

export async function run({ browser, wsPort, webPort, rec }) {
  /* the game's default look (`ui2=0`: the harness plays the new frame unless a scenario names it) */
  await arrow(browser, wsPort, webPort, rec, { label: 'arrows', query: 'ui2=0' });   /* v2.3.6954 */
  await arrow(browser, wsPort, webPort, rec, { label: 'arrows sideways', query: 'ui2=0', viewport: { width: 844, height: 390 } });
  await arrow(browser, wsPort, webPort, rec, { label: 'plusminus=1', query: 'ui2=0&plusminus=1', plusminus: true });
  await arrow(browser, wsPort, webPort, rec, { label: 'foldarrow=0', query: 'ui2=0&foldarrow=0', words: true });
  if (process.env.BT_FOLDARROW_ONLY) return;
  await oneSetup(browser, wsPort, webPort, rec, { label: 'frame', query: '', ui2: true });
  await oneSetup(browser, wsPort, webPort, rec, { label: 'ui2=0', query: 'ui2=0', ui2: false });
  await gripBack(browser, wsPort, webPort, rec, { label: 'bandgrip=1', query: 'bandgrip=1' });
  await gripBack(browser, wsPort, webPort, rec, { label: 'bandgrip=1 ui2=0', query: 'bandgrip=1&ui2=0' });
}
