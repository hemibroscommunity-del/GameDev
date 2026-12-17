/* ═══ v2.3.7380: THE CREATOR'S TOUCH FLOOR (card TCH, PR 1) ═══
 *
 * The owner, 2026-12-16, of the menu review: "I want you to begin building
 * this out".  The review (docs/design/ui-review-2026-12-15, screens 02, 06,
 * 07, 10 to 13) measured the creator's small targets: 22 px ink cells on
 * every touch screen, a 22 px Default, five 28 px shoe patterns, the name's
 * die inside the name field's box, the editor's Flip over the chest.  The
 * floor is src/game/touchFloor.js; this file holds the creator to it by the
 * MEASURED box on six screens, and holds what must not move:
 *
 *   1  the name: the die (44+) has its own column -- the field's box ends
 *      where the die's begins, so a long name cannot run under it; Back
 *      under ENTER, at its floor;
 *   2  Skin, Shirt, Pants: the ink cells at the floor (36 upright, 32
 *      sideways, 44 on a tablet), round, a whole row of them showing, the
 *      rest a flick away; the drawing card's picture still a picture;
 *   3  Eyes (and any colour tab): Default a row at the floor;
 *   4  Shoes: five equal pattern cells, Plain first, at the floor both ways
 *      (three a row upright; v2.3.7380's audit: five across were 28 wide);
 *   5  the editor (tattoos, shirt, pants): Flip where the owner's mockup
 *      draws it, over the frame's foot, and the body zones' tap boxes ending
 *      above it (reaching up to stay 44 tall, never into the face's) --
 *      Flip's box shares no point with a zone's, and is 44 square; the
 *      sixteen drawing colours round, as the card's;
 *   6  NOTHING ELSE MOVED: the character's stage is the same height on every
 *      tab, every tab keeps a whole row of options, nothing past the
 *      picker's edge, ENTER on the screen.
 *   7  `?touchfloor=0` (the switch table): the ink cells are 22 px squares
 *      again, the zones reach Flip again, Back is its old 34 px box -- the
 *      off-ramp works.
 *
 * Plants (each must turn its own check red):
 *   P1 the ink cell back at 22 px                      -> 2
 *   P2 the die back inside the field (padding, not a column) -> 1
 *   P3 the zones' cut gone (.bt-zone-frame--low's rule) -> 5
 *   P4 the palette's cap removed (all 16 rows shown, the picture squeezed)
 *                                                       -> 2's picture, 6
 */
import * as H from './harness.mjs';
import { touchView, shortOf, overlapArea } from '../../../src/game/touchFloor.js';

export const lane = 'full';

const SCREENS = [
  { w: 390, h: 844, tag: '390x844 upright' },
  { w: 390, h: 664, tag: '390x664 upright, Safari bars showing' },
  { w: 320, h: 568, tag: '320x568 upright (SE 1st)' },
  { w: 844, h: 390, tag: '844x390 sideways' },
  { w: 667, h: 375, tag: '667x375 sideways (SE)' },
  { w: 820, h: 1180, tag: '820x1180 tablet' },
];

async function openCreator(P) {
  await P.page.waitForFunction(() => !!(document.querySelector('input.bt-cc-name')
    || document.querySelector('[data-tut="login-create"]')), null, { timeout: 30000 });
  await H.uncoverDoor(P.page);
  if (await P.page.$('[data-tut="login-create"]')) {
    await P.page.click('[data-tut="login-create"]');
    await P.page.waitForSelector('input.bt-cc-name', { timeout: 30000 });
  }
  await P.page.waitForTimeout(1200);
}

const pickTab = (P, re) => P.page.evaluate((src) => {
  const rx = new RegExp(src, 'i');
  const b = [...document.querySelectorAll('button.bt-cc-tab')].find((x) => rx.test((x.innerText || '').trim()));
  if (b) b.click();
  return !!b;
}, re);

/* The name plate: the die, the field, Back.  The field's CONTENT box (its box
   less its padding and border) is where typed text can be drawn: it must end
   at or before the die's left edge. */
const nameState = (P) => P.page.evaluate(() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const inp = document.querySelector('input.bt-cc-name');
  const die = document.querySelector('.bt-cc-namewrap .bt-cc-btn');
  const back = document.querySelector('.bt-cc-back');
  const enter = document.querySelector('button.bt-cc-play');
  const cs = getComputedStyle(inp);
  const ir = inp.getBoundingClientRect();
  const textRight = ir.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
  /* the die's centre: under it is the die (nothing drawn over it) */
  const dr = die.getBoundingClientRect();
  const t = document.elementFromPoint(dr.left + dr.width / 2, dr.top + dr.height / 2);
  const er = enter.getBoundingClientRect();
  return { input: R(inp), die: R(die), back: R(back), enter: R(enter), textRight,
    dieOnTop: !!t && (t === die || die.contains(t)),
    enterOn: er.top >= -0.5 && er.bottom <= innerHeight + 0.5 };
});

/* One tab: the ink cells, Default, the patterns, the stage, the options. */
const tabState = (P) => P.page.evaluate(() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().height > 0;
  const out = {};
  /* the stage's own box, as mp-ccink reads it: the canvas inside it zooms to
     the face on Eyes by design, the stage does not move */
  const stage = document.querySelector('.bt-cc-stage');
  out.stageH = stage ? stage.offsetHeight : null;
  const pal = document.querySelector('.bt-cc-ink-pal');
  if (shown(pal)) {
    const pr = pal.getBoundingClientRect();
    const chips = [...pal.querySelectorAll('.bt-cc-ink-chip')];
    const boxes = chips.map(R);
    const top0 = boxes[0].y;
    out.ink = {
      n: chips.length, cell: boxes[0], perRow: boxes.filter((b) => Math.abs(b.y - top0) < 2).length,
      whole: boxes.filter((b) => b.y >= pr.top - 1 && b.y + b.h <= pr.bottom + 1 && b.x >= pr.left - 1 && b.x + b.w <= pr.right + 1).length,
      scrolls: pal.scrollHeight > pal.clientHeight + 1 || pal.scrollWidth > pal.clientWidth + 1,
      round: parseFloat(getComputedStyle(chips[1]).borderTopLeftRadius) >= boxes[1].w / 2 - 1,
      smallest: boxes.reduce((m, b) => Math.min(m, b.w, b.h), 1e9),
    };
  }
  const def = document.querySelector('.bt-cc-defcolor');
  if (shown(def)) out.def = R(def);
  const pats = [...document.querySelectorAll('.bt-cc-ink-pats>button')];
  if (pats.length) {
    out.pats = pats.map(R);
    out.patsPlainFirst = !pats[0].querySelector('canvas') ? false : (pats[0].title || '').toLowerCase().indexOf('plain') >= 0;
    out.patsOneRow = out.pats.every((b) => Math.abs(b.y - out.pats[0].y) < 2);
  }
  const pane = document.querySelector('.bt-cc-ink-pane');
  if (shown(pane)) out.pane = R(pane);
  /* the options: a whole row; nothing in the panel past its edge */
  const panel = document.querySelector('.bt-cc-panel');
  const pr = panel.getBoundingClientRect();
  out.past = [...panel.children].filter((c) => {
    if (!shown(c)) return false;
    const r = c.getBoundingClientRect();
    return r.bottom > pr.bottom + 0.5 || r.right > pr.right + 0.5 || r.top < pr.top - 0.5 || r.left < pr.left - 0.5;
  }).map((c) => String(c.className).split(' ')[0] || c.tagName);
  const strip = document.querySelector('.bt-cc-strip');
  if (strip) {
    const sr = strip.getBoundingClientRect();
    const tiles = [...strip.children].map((t) => t.getBoundingClientRect());
    const top0 = tiles.length ? tiles[0].top : 0;
    const perRow = tiles.filter((r) => Math.abs(r.top - top0) < 2).length;
    const whole = tiles.filter((r) => r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1).length;
    out.rowWhole = whole >= Math.min(tiles.length, perRow);
  }
  return out;
});

/* The editor's zone picker: the Flip button against every body zone. */
const flipState = (P) => P.page.evaluate(() => {
  const R = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const flip = document.querySelector('.bt-zone-flip');
  if (!flip) return null;
  const zones = [...document.querySelectorAll('.bt-zone-frame')].filter((z) => !z.hidden).map((z) => ({ key: z.getAttribute('data-zone-btn'), box: R(z) }));
  const fr = flip.getBoundingClientRect();
  const t = document.elementFromPoint(fr.left + fr.width / 2, fr.top + fr.height / 2);
  /* the label under the figure: still under the button, not under it */
  const lab = document.querySelector('.bt-zone-label');
  /* Done: on the screen, or the editor's panel scrolls to it (its pan-y,
     game.css .bt-paint) -- the name moving down must not strand it */
  const done = [...document.querySelectorAll('button')].find((x) => /^done$/i.test((x.innerText || '').trim()));
  /* the editor's sixteen: round, as the card's (v2.3.7380's audit) */
  const pal = [...document.querySelectorAll('.bt-paint-pal>button')];
  const palRound = pal.length === 16 && pal.every((b) => parseFloat(getComputedStyle(b).borderTopLeftRadius) >= b.getBoundingClientRect().width / 2 - 1);
  const palCell = pal.length ? Math.round(pal[1].getBoundingClientRect().width * 10) / 10 : null;
  const panel = document.querySelector('.bt-paint');
  const dr = done ? done.getBoundingClientRect() : null;
  return { flip: R(flip), zones, onTop: !!t && (t === flip || flip.contains(t)), palRound, palCell,
    label: lab ? R(lab) : null, vh: innerHeight,
    done: dr ? { y: Math.round(dr.top), b: Math.round(dr.bottom) } : null,
    reach: !!dr && (dr.bottom <= innerHeight + 0.5 || (!!panel && panel.scrollHeight > panel.clientHeight + 1)) };
});

const closeEditor = (P) => P.page.evaluate(() => {
  const d = [...document.querySelectorAll('button')].find((x) => /^done$/i.test((x.innerText || '').trim()));
  if (d) d.click();
  return !!d;
});

const r1 = (b) => b ? `${Math.round(b.w)}x${Math.round(b.h)}` : 'none';

export async function run({ browser, wsPort, webPort, rec }) {
  const table = [];
  for (const S of SCREENS) {
    const view = touchView({ w: S.w, h: S.h, coarse: true });
    const P = await H.newPlayer(browser, { name: 'Touch' + S.w, wsPort, webPort,
      viewport: { width: S.w, height: S.h }, touch: true, dpr: 2, world: 'wheel' });
    await openCreator(P);
    const row = { size: S.tag, view };

    /* ── 1: the name, the die, Back ── */
    await P.page.fill('input.bt-cc-name', 'WWWWWWWWWWWWWWWWWWWW');
    await P.page.evaluate(() => { try { document.activeElement && document.activeElement.blur(); } catch (e) { /* */ } });
    await P.page.waitForTimeout(300);
    const N = await nameState(P);
    row.die = r1(N.die); row.back = r1(N.back);
    const dieShort = shortOf('creator.nameDie', view, N.die);
    rec.ok(`${S.tag}: the die is ${r1(N.die)}, its own column: the name field's box ends at x ${Math.round(N.input.x + N.input.w)}, the die starts at ${Math.round(N.die.x)} (shared ${Math.round(overlapArea(N.input, N.die))} px)`,
      !dieShort && overlapArea(N.input, N.die) === 0 && N.dieOnTop, N);
    rec.ok(`${S.tag}: a 20-letter name is drawn left of the die (its text ends by x ${Math.round(N.textRight)}, the die at ${Math.round(N.die.x)})`,
      N.textRight <= N.die.x + 0.5, N);
    const backShort = shortOf('creator.back', view, N.back);
    rec.ok(`${S.tag}: Back under ENTER is ${r1(N.back)} (floor ${backShort ? backShort.need : 'met'}), ENTER on the screen`,
      !backShort && N.back.y >= N.enter.y + N.enter.h - 0.5 && N.enterOn, N);

    /* ── 2, 3, 4, 6: the tabs ── */
    const stages = [];
    const tabs = [['Skin', '^skin'], ['Eyes', '^eyes'], ['Shirt', 'shirt'], ['Pants', 'pants'], ['Shoes', 'shoes'], ['Hair', '^hair'], ['Hats', 'hat']];
    for (const [lab, re] of tabs) {
      await pickTab(P, re);
      await P.page.waitForTimeout(300);
      /* a shirt on, a hair style picked: the second option, so the colour pad
         and the drawing card have something to show (as mp-cclandscape) */
      if (lab === 'Shirt' || lab === 'Hair' || lab === 'Hats') {
        await P.page.evaluate(() => { const t = document.querySelectorAll('.bt-cc-strip>*'); if (t[1]) t[1].click(); });
        await P.page.waitForTimeout(350);
      }
      const T = await tabState(P);
      stages.push(T.stageH);
      rec.ok(`${S.tag} ${lab}: a whole row of options, nothing past the picker's edge${T.past.length ? ' -- past: ' + T.past.join(',') : ''}`,
        T.rowWhole !== false && T.past.length === 0, T);
      if (T.ink) {
        const short = shortOf('creator.inkCell', view, T.ink.cell);
        row['ink' + lab] = `${r1(T.ink.cell)} x${T.ink.perRow}, ${T.ink.whole} whole, pane ${r1(T.pane)}`;
        /* four a row at 390x844 (the review's ask); elsewhere at least two
           whole, and every one not whole a flick away */
        const four = !(S.w === 390 && S.h === 844) || T.ink.perRow === 4;
        rec.ok(`${S.tag} ${lab}: ink cells ${r1(T.ink.cell)} (floor ${short ? short.need : 'met'}), round, ${T.ink.perRow} a row, ${T.ink.whole} of ${T.ink.n} whole${T.ink.scrolls ? ', the rest a flick away' : ''}`,
          !short && T.ink.round && four && T.ink.whole >= 2
            && (T.ink.whole === T.ink.n || T.ink.scrolls), T.ink);
        rec.ok(`${S.tag} ${lab}: the drawing card's picture is still a picture (${r1(T.pane)}, 56 at least each way)`,
          !!T.pane && T.pane.w >= 56 && T.pane.h >= 56, T.pane);
      }
      if (T.def) {
        const short = shortOf('creator.default', view, T.def);
        row['def' + lab] = r1(T.def);
        rec.ok(`${S.tag} ${lab}: Default is ${r1(T.def)} (floor ${short ? short.need : 'met'})`, !short, T.def);
      }
      if (T.pats) {
        const shorts = T.pats.map((b) => shortOf('creator.pattern', view, b)).filter(Boolean);
        const ws = T.pats.map((b) => Math.round(b.w));
        row.pats = T.pats.map(r1).join(' ');
        rec.ok(`${S.tag} Shoes: five equal pattern cells (${row.pats}), Plain first, at the floor both ways${shorts.length ? ' -- short: ' + JSON.stringify(shorts[0]) : ''}`,
          T.pats.length === 5 && !shorts.length && Math.max(...ws) - Math.min(...ws) <= 1 && Math.min(...ws) >= 20 && T.patsPlainFirst, T.pats);
      }
    }
    const sMin = Math.min(...stages), sMax = Math.max(...stages);
    row.stage = `${sMin}-${sMax}`;
    rec.ok(`${S.tag}: the character's stage is the same height on every tab (${sMin} to ${sMax})`, sMax - sMin < 0.5, stages);

    /* ── 5: the editor's Flip, on the three canvases that have zones ── */
    for (const [lab, re] of [['Skin', '^skin'], ['Shirt', 'shirt'], ['Pants', 'pants']]) {
      await pickTab(P, re);
      await P.page.waitForTimeout(300);
      await P.page.evaluate(() => { const b = document.querySelector('.bt-cc-ink-pane'); if (b) b.click(); });
      await P.page.waitForTimeout(1200);
      /* shirt and pants open on their Pattern page, which has no zones: the
         Drawing page (as states.mjs's creator-paint-designs) */
      await P.page.evaluate(() => {
        const b = [...document.querySelectorAll('.bt-paint-tabs .bt-cc-tab')].find((x) => /draw/i.test(x.textContent || ''));
        if (b) b.click();
      });
      await P.page.waitForTimeout(900);
      const F = await flipState(P);
      if (!F) { rec.ok(`${S.tag} ${lab} editor: the Flip button is there`, false); await closeEditor(P); continue; }
      const hits = F.zones.filter((z) => overlapArea(z.box, F.flip) > 0).map((z) => `${z.key} ${Math.round(overlapArea(z.box, F.flip))} px`);
      const short = shortOf('paint.flip', view, F.flip);
      row['flip' + lab] = `${r1(F.flip)}${hits.length ? ' over ' + hits.join(',') : ' clear'}`;
      rec.ok(`${S.tag} ${lab} editor: Flip ${r1(F.flip)} shares no point with a body zone${hits.length ? ' -- over ' + hits.join(', ') : ''}, and a tap on it lands on it`,
        !short && hits.length === 0 && F.onTop, F);
      row['pal' + lab] = F.palCell;
      row['zones' + lab] = F.zones.map((z) => `${z.key} ${r1(z.box)}`).join(',');
      /* each zone a 44 px target too (mp-ccink's floor) -- save on a 320
         phone, where the picture is 103 px and face, chest and Flip cannot
         stack at 44 each: the chest's box sits between the two, shorter */
      rec.ok(`${S.tag} ${lab} editor: every zone's box is 44 x 44 at least (${row['zones' + lab]})${S.w === 320 ? ' -- not held at 320' : ''}`,
        S.w === 320 || F.zones.every((z) => z.box.w >= 43.5 && z.box.h >= 43.5), F.zones);
      rec.ok(`${S.tag} ${lab} editor: the sixteen drawing colours are round, as the card's (${F.palCell} px)`, F.palRound, F.palCell);
      row['done' + lab] = F.done ? `${F.done.y}-${F.done.b}/${F.vh}` : 'none';
      rec.ok(`${S.tag} ${lab} editor: Done on the screen or a scroll away (${row['done' + lab]})`, F.reach, F.done);
      if (F.label) rec.ok(`${S.tag} ${lab} editor: the zone's name is under Flip, not under it (label top ${Math.round(F.label.y)}, Flip bottom ${Math.round(F.flip.y + F.flip.h)})`,
        F.label.y >= F.flip.y + F.flip.h - 0.5, F);
      await closeEditor(P);
      await P.page.waitForTimeout(700);
    }
    table.push(row);
    await P.ctx.close();
  }
  console.log('    ' + table.map((t) => JSON.stringify(t)).join('\n    '));

  /* ── 7: ?touchfloor=0, the creator as it was ── */
  {
    const P = await H.newPlayer(browser, { name: 'TouchOff', wsPort, webPort,
      viewport: { width: 390, height: 844 }, touch: true, dpr: 2, world: 'wheel', query: 'touchfloor=0' });
    await openCreator(P);
    const N = await nameState(P);
    rec.ok(`?touchfloor=0: Back is its old 34 px box (${r1(N.back)})`, !!N.back && Math.round(N.back.h) === 34, N.back);
    await pickTab(P, '^skin');
    await P.page.waitForTimeout(400);
    const T = await tabState(P);
    rec.ok(`?touchfloor=0: the ink cells are the old 22 px squares (${T.ink ? r1(T.ink.cell) : 'none'}, round ${T.ink && T.ink.round})`,
      !!T.ink && Math.round(T.ink.cell.w) === 22 && !T.ink.round, T.ink);
    await P.page.evaluate(() => { const b = document.querySelector('.bt-cc-ink-pane'); if (b) b.click(); });
    await P.page.waitForTimeout(1500);
    const F = await flipState(P);
    const hits = F ? F.zones.filter((z) => overlapArea(z.box, F.flip) > 0).length : 0;
    rec.ok(`?touchfloor=0: the zones reach Flip again (it meets ${hits} zone)`, !!F && hits > 0, F);
    await P.ctx.close();
  }
}
