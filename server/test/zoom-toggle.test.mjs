/* ═══ v2.3.7391: HUD +/- ZOOM TOGGLE (0.8 <-> 1.0) TESTS ═══
 *
 * Verifies:
 *   1. Live toggleViewZoom() flips cleanly between 1.0 and 0.8, persists to
 *      localStorage, and respects URL ?zoom= override on initial boot.
 *   2. worldViewport() reflects setViewOut / toggleViewZoom immediately.
 *   3. zoomBtnBox() places the tiny 30px +/- button cleanly beneath the
 *      minimap/compass and clear of the notification bell in portrait and
 *      landscape.
 *
 * Run: node server/test/zoom-toggle.test.mjs */
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VIEW_CAP } from '../../src/game/viewCap.js';
import { currentViewOut, setViewOut, toggleViewZoom, _resetRenderRes } from '../../src/game/renderRes.js';
import { bellBox, zoomBtnBox, ZOOM_BTN } from '../../src/game/ogHud.js';

let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail))); }
}

/* Mock localStorage & location */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.location = { search: '' };
globalThis.window = { location: globalThis.location, devicePixelRatio: 1 };

/* 1. Toggle & persistence */
_resetRenderRes();
check('1a starts at default zoom 1.0', currentViewOut() === VIEW_CAP.ZOOM_IN && currentViewOut() === 1);
const zOut = toggleViewZoom();
check('1b first toggle zooms out to 0.8 and saves', zOut === VIEW_CAP.ZOOM_OUT && zOut === 0.8 && store.get('bt_view_zoom') === '0.8');
_resetRenderRes();
check('1c reload restores saved 0.8 preference when no ?zoom= param', currentViewOut() === 0.8);
globalThis.location.search = '?zoom=0.95';
_resetRenderRes();
check('1d explicit ?zoom= URL param overrides saved preference', currentViewOut() === 0.95);
globalThis.location.search = '';
setViewOut(0.8);
const zIn = toggleViewZoom();
check('1e second toggle zooms back in to 1.0 and saves', zIn === 1 && store.get('bt_view_zoom') === '1');

/* 2. Live worldViewport() updates immediately */
{
  const here = dirname(fileURLToPath(import.meta.url));
  const src = join(here, '../../src');
  const url = (p) => pathToFileURL(join(src, p)).href;
  let code = readFileSync(join(src, 'game/worldViewport.js'), 'utf8');
  code = code.replace(/from '@\/([^']+)'/g, (_m, p) => `from '${url(p)}'`)
    .replace(/from '\.\/([^']+)'/g, (_m, p) => `from '${url('game/' + p)}'`);
  const dir = mkdtempSync(join(tmpdir(), 'zoomtoggle-'));
  const file = join(dir, 'worldViewport.mjs');
  writeFileSync(file, code);
  const { worldViewport } = await import(pathToFileURL(file).href);
  const cv = { width: 390, height: 806 };
  setViewOut(1);
  const vIn = worldViewport(cv, 'wheel');
  setViewOut(0.8);
  const vOut = worldViewport(cv, 'wheel');
  check('2a toggling 1.0 -> 0.8 zooms out viewport by 1/0.8 (+25% each axis)',
    Math.round(vIn.H) === 1024 && Math.round(vOut.H) === 1280 && vOut.W > vIn.W, { vIn, vOut });
}

/* 3. Placement beneath minimap/compass, clear of bell */
{
  const mini = { left: 260, top: 6, w: 122, h: 78 };
  const bell = bellBox(mini, null, false);
  const zb = zoomBtnBox(mini, null, false, bell);
  check('3a portrait zoom button sits beneath minimap, cleanly left of bell, vertically centered',
    !!zb && zb.size === ZOOM_BTN.SIZE && zb.left + zb.size + ZOOM_BTN.GAP === bell.left
    && zb.top === Math.round(bell.top + (bell.size - zb.size) / 2)
    && zb.left >= mini.left, { mini, bell, zb });

  const landMini = { left: 700, top: 6, w: 122, h: 78 };
  const landBell = bellBox(landMini, null, true);
  const landZb = zoomBtnBox(landMini, null, true, landBell);
  check('3b landscape zoom button sits cleanly left of sideways bell without overlap',
    !!landZb && landZb.left + landZb.size <= landBell.left - ZOOM_BTN.GAP, { landBell, landZb });

  check('3c null without minimap', zoomBtnBox(null, null, false, null) === null);
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall zoom-toggle checks passed');
