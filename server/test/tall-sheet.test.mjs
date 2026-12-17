/* ═══ v2.3.7360: THE TALL READING SHEET ON A PHONE ON ITS SIDE (card SHT PR 1) ═══
 *
 * The owner, 2026-12-16: "I'm ok with allowing taller overlay on sideways
 * phone".  src/game/tallSheet.js is the rule (which pages, how tall, the hit
 * that folds it); src/ui/mobile/sheet/tallSheetWire.js asks it.  This suite
 * imports only the rule: nothing from server/src, nothing to deploy.
 *
 *   1. WHICH PAGES: the reading pages the card names are tall; the bag, gear,
 *      the resting row and Points never are, even opened from a reading page;
 *      a page nobody listed keeps the band; a page opened from a reading page
 *      stays tall; odd ids ('__proto__', '', numbers) keep the band;
 *   2. ONLY SIDEWAYS, ONLY OPEN, ONLY ON: upright, a tablet or a computer
 *      (side false), a shut band, `?tallsheet=0` (on false): 0, the band;
 *   3. HOW TALL: 70% of the visible height, never under 60%, never over 75%,
 *      on every phone height from 320 to 430; its top under the status frame
 *      where that leaves 60% or more; a frame so tall it would leave less
 *      still gets 60% (a page that can be read beats the frame's last rows);
 *      always taller than the band's third (the point of it);
 *   4. A HIT FOLDS IT: once for a new hit outside a safe place while it is up;
 *      never in a safe place, never with it shut, never for an old stamp. */
import {
  isReadingPage, pageWantsTall, tallSheetPx, tallHitStep,
  TALL_SHARE, TALL_MIN_SHARE, TALL_MAX_SHARE, TALL_HUD_GAP, TALL_TAP_PX,
} from '../../src/game/tallSheet.js';

let failures = 0, passes = 0;
function check(name, ok, detail) {
  if (ok) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}

/* ── 1. which pages ── */
const READING = ['encyclopedia', 'codexMonster', 'codexLoot', 'quests', 'questDetail', 'leaderboard', 'ranksBoard',
  'ranksGroup', 'skills', 'more', 'settings', 'social', 'clan', 'guild', 'achievements', 'featsRare', 'journey',
  'notifications', 'about', 'pets', 'petsOne', 'feedback', 'account', 'self', 'stats', 'lifeMining', 'questsDaily'];
for (const id of READING) {
  check(`1a ${id} is a reading page`, isReadingPage(id));
  check(`1a ${id} alone takes the tall sheet`, pageWantsTall(id, id));
}
const FIGHT = ['dashboard', 'bag', 'inventory', 'gear', 'hero', 't2'];
for (const id of FIGHT) {
  check(`1b ${id} keeps the band`, !isReadingPage(id) && !pageWantsTall(id, id));
  check(`1b ${id} keeps the band opened from the Codex`, !pageWantsTall(id, 'encyclopedia'));
  check(`1b ${id} keeps the band opened from More`, !pageWantsTall(id, 'more'));
}
check('1c a page nobody listed keeps the band', !pageWantsTall('map', 'map') && !pageWantsTall('somethingNew', 'bag'));
check('1d an item opened from the Codex stays tall (no jump mid-route)', pageWantsTall('item', 'encyclopedia'));
check('1d an item opened from the bag keeps the band', !pageWantsTall('item', 'bag'));
for (const odd of ['__proto__', 'constructor', '', null, undefined, 7, {}, 'codex', 'ranks', 'feats']) {
  check(`1e ${String(odd)} keeps the band`, !isReadingPage(odd) && !pageWantsTall(odd, odd));
}

/* ── 2. only sideways, open and on ── */
const base = { on: true, side: true, open: true, top: 'encyclopedia', root: 'encyclopedia', vh: 390, hudBottom: 0 };
check('2a sideways, open, a reading page: tall', tallSheetPx(base) > 0);
check('2b upright (or a tablet, a computer): the band', tallSheetPx({ ...base, side: false }) === 0);
check('2c `?tallsheet=0`: the band', tallSheetPx({ ...base, on: false }) === 0);
check('2d nothing open: the band', tallSheetPx({ ...base, open: false }) === 0);
check('2e the bag open: the band', tallSheetPx({ ...base, top: 'bag', root: 'bag' }) === 0);
check('2f Points (hero): the band', tallSheetPx({ ...base, top: 'hero', root: 'hero' }) === 0);
check('2g no height known: the band', tallSheetPx({ ...base, vh: 0 }) === 0);
check('2h no arguments: the band', tallSheetPx() === 0 && tallSheetPx(null) === 0);

/* ── 3. how tall ── */
for (let vh = 320; vh <= 430; vh += 5) {
  const h = tallSheetPx({ ...base, vh });
  const third = Math.round(vh / 3);
  check(`3a ${vh}: 70% with no frame known`, h === Math.round(vh * TALL_SHARE), { vh, h });
  check(`3b ${vh}: inside 60..75%`, h >= Math.round(vh * TALL_MIN_SHARE) && h <= Math.round(vh * TALL_MAX_SHARE), { vh, h });
  check(`3c ${vh}: taller than the band's third by more than a row of 44`, h - third > TALL_TAP_PX, { vh, h, third });
  /* the frame capped at about 84 px, 8 from the top (card HUDC): room for 70% */
  const capped = tallSheetPx({ ...base, vh, hudBottom: 92 });
  check(`3d ${vh}: a capped frame leaves the sheet its 70% or its foot's room`, capped === Math.max(Math.round(vh * TALL_MIN_SHARE), Math.min(Math.round(vh * TALL_SHARE), vh - 92 - TALL_HUD_GAP)), { vh, capped });
  check(`3e ${vh}: its top under the frame where 60% allows`, vh - capped >= 92 + TALL_HUD_GAP || capped === Math.round(vh * TALL_MIN_SHARE), { vh, capped });
  /* today's sideways frame, 132 px tall: the sheet stops under it, not under 60% */
  const today = tallSheetPx({ ...base, vh, hudBottom: 140 });
  check(`3f ${vh}: under today's frame, never below 60%`, today >= Math.round(vh * TALL_MIN_SHARE) && (vh - today >= 140 + TALL_HUD_GAP || today === Math.round(vh * TALL_MIN_SHARE)), { vh, today });
  const huge = tallSheetPx({ ...base, vh, hudBottom: vh - 20 });
  check(`3g ${vh}: a frame down the screen still leaves 60%`, huge === Math.round(vh * TALL_MIN_SHARE), { vh, huge });
}
check('3h the 844 x 390 phone: 273 px (the review\'s 82 px page becomes 225 under the 48 px row)', tallSheetPx(base) === 273);
check('3i the home indicator counts toward the frame\'s room', tallSheetPx({ ...base, hudBottom: 140, inset: 21 }) < tallSheetPx({ ...base, hudBottom: 140 }) || tallSheetPx({ ...base, hudBottom: 140, inset: 21 }) === Math.round(390 * TALL_MIN_SHARE));
check('3j 44 px Back and Close', TALL_TAP_PX === 44);

/* ── 4. a hit folds it ── */
check('4a a new hit outside a safe place, tall: folds', tallHitStep(100, 200, true, false).fold === true);
check('4a ...and moves the stamp', tallHitStep(100, 200, true, false).seen === 200);
check('4b a new hit in a safe place: stays', tallHitStep(100, 200, true, true).fold === false);
check('4c a new hit with the band (not tall): stays, the stamp moves', tallHitStep(100, 200, false, false).fold === false && tallHitStep(100, 200, false, false).seen === 200);
check('4d the same stamp again: nothing', tallHitStep(200, 200, true, false).fold === false && tallHitStep(200, 200, true, false).seen === 200);
check('4e an older stamp: nothing', tallHitStep(300, 200, true, false).fold === false && tallHitStep(300, 200, true, false).seen === 300);
check('4f no stamp yet: nothing', tallHitStep(0, undefined, true, false).fold === false);
let seen = 0, folds = 0;
for (const t of [10, 10, 10, 25, 25, 40]) { const r = tallHitStep(seen, t, true, false); seen = r.seen; if (r.fold) folds++; }
check('4g once a hit, never twice for one stamp', folds === 3, { folds });

console.log(`tall-sheet: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);
