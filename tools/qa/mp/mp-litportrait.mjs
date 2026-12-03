/* ═══ v2.3.6967: THE PORTRAITS LIT, LOOKED AT (card LIT, PR 8) ═══
 *
 * The owner, 2026-12-02, on an iPhone: "the lit effect also needs to apply
 * to the portraits" (docs/design/owner-2026-12-02-lit-bro/IMG_3501.png: the
 * head beside the bars and the Bro button, both flat).
 *
 * An upright phone (390 x 844 at 3x) in the world's BroTown, three times:
 * as shipped, `?lit=0` and `?litportrait=0`; the head beside the bars read
 * off the page (its picture's own pixels) each time:
 *   1. the HUD's head is the compositor's picture (guard);
 *   2. lit, it differs from `?lit=0`'s, its lightened pixels up and to the
 *      left of its darkened ones (the sun's side and the shade's);
 *   3. `?litportrait=0` is `?lit=0`'s picture exactly;
 *   4. the owner's look (a red monkey, a white afro, One Eye, checked
 *      shoes) drawn flat and lit (__btLitPortraitAB), the head and the
 *      whole figure: the same rule; the picture for the owner, large;
 *   5. the Bro window's figure (3x on a phone) lit; the probe's worst ms;
 *   6. no page errors.
 * Pictures: tools/qa/mp/out/litportrait-{hud-lit,hud-flat,owner}.png.
 * Run after `npm run build`.
 */
import * as H from './harness.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { viewport: { width: 390, height: 844 }, dpr: 3 };
/* the owner's look (IMG_3501.png; LIT part 7's reading: One Eye and checked
   shoes, the two that make the world's look program refuse his body) */
const OWNER = { skin: 'red', species: 'monkey', hair: 'afro', hairColor: [228, 228, 234], shirt: 'none', eyeStyle: 'one-eye', shoesPattern: 'check:3' };

async function enter(P) {
  await H.enterWorld(P);
  return H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }),
    (v) => v.zone === 'wheel' && !v.loading, { timeout: 120000, label: 'in the Wheel' }).catch(() => null);
}

/* the HUD head's picture, once it is the compositor's (a PNG data URL) */
async function hudHead(P) {
  const t0 = Date.now();
  let src = '';
  while (Date.now() - t0 < 30000) {
    src = await P.page.evaluate(() => {
      const im = document.querySelector('[data-hudframe-head="1"], [data-hudframe-face="1"] img, .bt-charhud__face img, .bt-hudart__disc img');
      return im ? im.src : '';
    });
    if (/^data:image\/png/.test(src)) break;
    await P.page.waitForTimeout(500);
  }
  await P.page.waitForTimeout(1500);   /* a look's late store (the newest regen wins) */
  return P.page.evaluate(() => {
    const im = document.querySelector('[data-hudframe-head="1"], [data-hudframe-face="1"] img, .bt-charhud__face img, .bt-hudart__disc img');
    return im ? im.src : '';
  });
}

/* a data URL's pixels, read in the page */
const pixels = (P, url) => P.page.evaluate(async (u) => {
  const im = new Image();
  await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; });
  const cv = document.createElement('canvas');
  cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  const ctx = cv.getContext('2d');
  ctx.drawImage(im, 0, 0);
  const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
  cv.width = cv.height = 0;
  return { w: im.naturalWidth, h: im.naturalHeight, d: Array.from(d) };
}, url);

/* lit against flat: how many pixels changed, and where the lightened and
   the darkened ones lie (their middles) */
function ab(lit, flat) {
  if (!lit || !flat || lit.w !== flat.w || lit.h !== flat.h) return null;
  let solid = 0, up = 0, down = 0, ux = 0, uy = 0, dx = 0, dy = 0;
  for (let y = 0; y < lit.h; y++) for (let x = 0; x < lit.w; x++) {
    const i = (y * lit.w + x) * 4;
    if (flat.d[i + 3] < 128) continue;
    solid++;
    const L = (a) => 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
    const e = L(lit.d) - L(flat.d);
    if (e > 2) { up++; ux += x; uy += y; } else if (e < -2) { down++; dx += x; dy += y; }
  }
  return { solid, up, down, upAt: up ? [+(ux / up).toFixed(1), +(uy / up).toFixed(1)] : null, downAt: down ? [+(dx / down).toFixed(1), +(dy / down).toFixed(1)] : null };
}
/* the lightened pixels further toward the sun (up and to the left: the
   screen's (-0.55, -0.45), litShape.js LIT.SUN) than the darkened ones; not
   each axis alone (a head-and-shoulders crop's lit shoulders lie low) */
const toSun = (p) => -0.55 * p[0] - 0.45 * p[1];
const sunSide = (r) => !!(r && r.up > 20 && r.down > 20 && toSun(r.upAt) > toSun(r.downAt) + 4);
const same = (a, b) => !!(a && b && a.w === b.w && a.h === b.h && a.d.every((v, i) => v === b.d[i]));

/* v2.3.7126 (card LIT, PR 24): + the Mayor's dialogue head, lit (step 6) */
export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const errors = [];
  const heads = {};
  /* v2.3.7126: BT_QA_LIT_ONLY=flat,off runs those pages alone (this box's loading screen can miss the harness's wait) */
  const ONLY = (process.env.BT_QA_LIT_ONLY || '').split(',').filter(Boolean);
  for (const [kind, query] of [['lit', ''], ['flat', 'lit=0'], ['off', 'litportrait=0']]) {
    if (ONLY.length && !ONLY.includes(kind)) continue;
    const P = await H.newPlayer(browser, { name: 'Litface' + kind, wsPort, webPort, world: 'wheel', query, touch: true, ...PHONE });
    P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
    try {
      const inW = await enter(P);
      rec.ok(`${kind}: in the Wheel (guard)`, !!inW, inW);
      if (!inW) continue;
      const src = await hudHead(P);
      rec.ok(`${kind}: the HUD's head is the compositor's picture (guard)`, /^data:image\/png/.test(src), src.slice(0, 40));
      heads[kind] = src ? await pixels(P, src) : null;
      if (src) writeFileSync(join(OUT, `litportrait-hud-${kind}.png`), Buffer.from(src.split(',')[1], 'base64'));
      const probe = await P.page.evaluate(() => (window.__btLitPortrait ? window.__btLitPortrait() : null));
      rec.ok(`${kind}: the probe says ${kind === 'lit' ? 'lit' : 'flat'}`, !!probe && probe.on === (kind === 'lit') && (kind === 'lit' ? probe.draws > 0 : probe.draws === 0), probe);
      /* 6. v2.3.7126 (card LIT, PR 24): the Mayor's head in his dialogue, lit as the portraits are (rendering/litHead.js:
         a picture of its own, a blob address), the picture as before with `?lit=0` and `?litportrait=0` */
      {
        const open = await H.approachNpc(P, 'mayor_bro').catch(() => false);
        await P.page.waitForTimeout(1500);
        const dh = await P.page.evaluate(() => {
          const im = document.querySelector('.bt-npcdlg-img--head');
          if (!im) return null;
          const b = im.getBoundingClientRect();
          return { src: String(im.src).slice(0, 60), lit: im.getAttribute('data-lit-head'), shown: getComputedStyle(im).visibility, done: im.complete && im.naturalWidth > 0,
            box: { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }, probe: window.__btLitHead ? window.__btLitHead() : null };
        });
        console.log('    ' + kind + ': the Mayor\'s dialogue head ' + JSON.stringify(dh));
        rec.ok(`${kind}: the Mayor's dialogue open, his head shown (guard)`, !!(open && dh && dh.done && dh.shown === 'visible'), { open, dh });
        if (kind === 'lit') rec.ok('lit: the Mayor\'s head is its lit picture (a blob), made once, in one go under 12 ms', !!(dh && /^blob:/.test(dh.src) && dh.lit === '1' && dh.probe && dh.probe.made >= 1 && dh.probe.worstMs < 12), dh);
        else rec.ok(`${kind}: the Mayor's head is the picture as before, nothing made`, !!(dh && !/^blob:/.test(dh.src) && dh.probe && dh.probe.made === 0), dh);
        if (dh && dh.box && dh.box.width > 4) await P.page.screenshot({ path: join(OUT, `litportrait-npchead-${kind}.png`), clip: dh.box }).catch(() => {});
        await H.closeNpcDialogue(P).catch(() => {});
      }
      if (kind !== 'lit') continue;

      /* 4. the owner's look, flat and lit, the same instant */
      const AB = await P.page.evaluate((o) => window.__btLitPortraitAB(o, true), OWNER);
      const of = AB && AB.flat ? await pixels(P, AB.flat) : null, ol = AB && AB.lit ? await pixels(P, AB.lit) : null;
      const r4 = ab(ol, of);
      rec.ok('the owner\'s look (a red monkey, a white afro, One Eye, checked shoes): lit on the sun\'s side, shaded on the other', sunSide(r4), r4);
      if (AB && AB.flat && AB.lit) {
        /* the picture for the owner: flat | lit, 5x, crisp */
        const png = await P.page.evaluate(async ({ a, b }) => {
          const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
          const [fa, la] = await Promise.all([load(a), load(b)]);
          const k = 5, w = fa.naturalWidth * k, pad = 24, top = 56;
          const cv = document.createElement('canvas');
          cv.width = w * 2 + pad * 3; cv.height = w + top + pad;
          const c = cv.getContext('2d');
          c.fillStyle = '#1b2230'; c.fillRect(0, 0, cv.width, cv.height);
          c.imageSmoothingEnabled = false;
          c.drawImage(fa, pad, top, w, w); c.drawImage(la, pad * 2 + w, top, w, w);
          c.fillStyle = '#e8e8ee'; c.font = 'bold 30px sans-serif';
          c.fillText('flat (?lit=0)', pad, 38); c.fillText('lit (as shipped)', pad * 2 + w, 38);
          const u = cv.toDataURL('image/png'); cv.width = cv.height = 0; return u;
        }, { a: AB.flat, b: AB.lit });
        writeFileSync(join(OUT, 'litportrait-owner.png'), Buffer.from(png.split(',')[1], 'base64'));
      }

      /* 4b. the owner's whole figure (the shoes), flat and lit */
      const FB = await P.page.evaluate((o) => window.__btLitPortraitAB(o, false), OWNER);
      const ff = FB && FB.flat ? await pixels(P, FB.flat) : null, fl = FB && FB.lit ? await pixels(P, FB.lit) : null;
      const r4b = ab(fl, ff);
      rec.ok('the owner\'s whole figure (One Eye, checked shoes): lit on the sun\'s side, shaded on the other', sunSide(r4b), r4b);
      if (FB && FB.flat && FB.lit) {
        writeFileSync(join(OUT, 'litportrait-owner-figure-flat.png'), Buffer.from(FB.flat.split(',')[1], 'base64'));
        writeFileSync(join(OUT, 'litportrait-owner-figure-lit.png'), Buffer.from(FB.lit.split(',')[1], 'base64'));
      }

      /* 5. the Bro window's figure (3x on a phone) */
      await H.openDest(P, 'Character').catch(() => false);
      await P.page.waitForTimeout(6000);
      const p5 = await P.page.evaluate(() => window.__btLitPortrait());
      rec.ok(`the Bro window's figure lit too (a figure ${p5.last ? p5.last.w : '?'} px wide); its light's steps ${p5.last ? JSON.stringify(p5.last.ms) : '?'} ms; in play the worst step ${p5.worstMs} ms (${JSON.stringify(p5.worst)}), ${p5.over} over 12; out of play (behind a loading screen) the worst ${p5.worstAway} ms`,
        !!p5.last && p5.last.w >= 512 && p5.draws >= 2, p5);
      rec.ok('in play, no step of a portrait\'s light holds the page over 12 ms', p5.over === 0, p5.worst);
      await P.page.screenshot({ path: join(OUT, 'litportrait-bro-window.png') }).catch(() => {});
    } finally {
      await P.ctx.close().catch(() => {});
    }
  }
  /* 2. and 3. the HUD's head across the three */
  const r2 = ab(heads.lit, heads.flat);
  rec.ok('the HUD\'s head lit differs from ?lit=0\'s: lightened up and to the left of the darkened', sunSide(r2), r2);
  rec.ok('?litportrait=0 is ?lit=0\'s picture exactly', same(heads.off, heads.flat), heads.off && heads.flat ? ab(heads.off, heads.flat) : null);
  rec.ok('no page errors', errors.length === 0, errors.slice(0, 6));
}
