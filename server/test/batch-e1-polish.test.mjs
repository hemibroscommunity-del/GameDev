/* ═══ v2.3.7390: BATCH E1 POLISH VERIFICATION SUITE ═══
 *
 * Covers the five Batch E1 improvements:
 *   E2  Blacksmith anvil forged-iron art + faster hammering cadence
 *   E3  Consistent compact gathering minigame dial & reel footprint
 *   E4  NPC & player trait retention (capacities, facing fallback, retry)
 *   E5  Portrait file-system style Highscores folder browser
 *   E9  Mobile phone heat & battery thermal saver + powerPreference
 *
 * Run: node server/test/batch-e1-polish.test.mjs */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gatherLayout } from '../../src/game/gatherLayout.js';
import { traitFacing } from '../../src/rendering/traits/traitFacing.js';
import {
  THERMAL_IDLE_MS,
  THERMAL_THROTTLE_MS,
  THERMAL_PHONE_60_MS,
  thermalPowerPreference,
  isThermalCalm,
  makeThermalSaver,
} from '../../src/game/thermalSaver.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail))); }
}

/* ── E2: Blacksmith anvil cadence ── */
{
  const src = read('src/rendering/forgePose.js');
  const stepMatch = src.match(/Math\.floor\(now\s*\/\s*(\d+)\)/);
  const stepMs = stepMatch ? Number(stepMatch[1]) : 999;
  check('E2a forge hammer strike cadence is snappy (<= 65 ms/step)', stepMs > 0 && stepMs <= 65, stepMs);
  check('E2b forge anvil asset and shape exist on disk',
    readFileSync(join(ROOT, 'public/sprites/fx/smith-anvil.webp')).length > 1000
    && readFileSync(join(ROOT, 'public/sprites/fx/smith-anvil.p256.png')).length > 500
    && readFileSync(join(ROOT, 'public/world/shapes/fx/smith-anvil.png')).length > 100);
}

/* ── E3: Gathering minigame dial scale ── */
{
  const phone = gatherLayout(
    { player: { x: 195, y: 360 }, camera: { x: 0, y: 0 }, _worldScaleX: 1, _worldScaleY: 1 },
    { left: 0, top: 0, width: 390, height: 844, vw: 390, vh: 844 },
    200,
  );
  const tablet = gatherLayout(
    { player: { x: 384, y: 400 }, camera: { x: 0, y: 0 }, _worldScaleX: 1.25, _worldScaleY: 1.25 },
    { left: 0, top: 0, width: 768, height: 1024, vw: 768, vh: 1024 },
    200,
  );
  check('E3a dial size capped cleanly (<= 104 px) and placed below character boots',
    !!phone && !!tablet && phone.size <= 104 && tablet.size <= 104 && phone.y >= 360 + 62, { phone, tablet });
  const instr = read('src/ui/GatherInstrument.jsx');
  check('E3b fishing reel body radius scaled down to match other tools (<= 33)',
    /r="32"/.test(instr) && !/r="38"/.test(instr));
}

/* ── E4: Trait retention & facing fallback ── */
{
  const gearSrc = read('src/rendering/newBroGearSheets.js');
  const printCap = Number((gearSrc.match(/PRINT_CAP\s*=\s*(\d+)/) || [])[1] || 0);
  check('E4a patterned shirt print cache holds all town NPCs (>= 120)', printCap >= 120, printCap);

  const lookSrc = read('src/rendering/newBroLook.js');
  const lookCap = Number((lookSrc.match(/LOOK_CAP\s*=\s*(\d+)/) || [])[1] || 0);
  check('E4b recolored body look cache raised (>= 16)', lookCap >= 16, lookCap);

  for (const cat of ['hatColorCatalog', 'hairColorCatalog', 'eyewearColorCatalog', 'eyeStyleColorCatalog', 'shirtColorCatalog', 'facialHairColorCatalog']) {
    const s = read(`src/rendering/traits/${cat}.js`);
    const cap = Number((s.match(/_CACHE_CAP\s*=\s*(\d+)/) || [])[1] || 0);
    check(`E4c ${cat} cache >= 48 with quiet partial-dir retry`, cap >= 48 && /_retryAt/.test(s), cap);
  }

  /* Facing fallback crosses any of the other 4 directions (never missing a hat) */
  const live = { width: 64, source: { destroyed: false, width: 64, height: 64, resource: { width: 64, height: 64 } } };
  const baseEntry = {
    category: 'headwear',
    tex: { north: live },
    startedDirs: { southwest: true, north: true },
    meta: { anchors: { southwest: [0.5, 0.5], north: [0.5, 0.5] } },
  };
  const picked = traitFacing(baseEntry, null, 'southwest');
  check('E4d traitFacing falls back across non-adjacent loaded direction instead of dropping hat',
    !!picked && !!picked.borrowed && picked.tex && picked.tex.southwest === live, picked);
}

/* ── E5: Portrait file-system Highscores ── */
{
  const tiles = read('src/ui/mobile/dash/RankTiles.jsx');
  const css = read('src/ui/mobile/dash/rankTiles.css');
  check('E5a RankPicker renders file-system folder rail + horizontal file list',
    tiles.includes('bt-ranks-fs') && tiles.includes('rk-fs-folders') && tiles.includes('rk-fs-files')
    && tiles.includes('data-rank-group={g.id}') && tiles.includes('data-dir-box={active.id}')
    && tiles.includes('data-dir-chip={id}'));
  check('E5b Standings shows folder breadcrumb and folder icon button',
    tiles.includes('rk-crumb') && tiles.includes('rk-folder-icon') && css.includes('.rk-fs-folders'));
}

/* ── E9: Mobile thermal & battery saver ── */
{
  check('E9a powerPreference uses default on phones and high-performance on desktops',
    thermalPowerPreference(true) === 'default' && thermalPowerPreference(false) === 'high-performance');

  const pixiSrc = read('src/rendering/pixiApp.js');
  check('E9b pixiApp.js wires thermalPowerPreference(phoneScreen())',
    pixiSrc.includes('thermalPowerPreference(phoneScreen())'));

  const baseS = {
    __introLiftedAt: 1000,
    _zoneLoading: false,
    _netHold: false,
    _uiBusy: false,
    _ride: null,
    autoAttack: false,
    _aiming: false,
    _shieldUp: false,
    _extraction: null,
    _whirlWindup: null,
    _lungeIFramesUntil: 0,
    _dying: false,
    stickX: 0,
    stickY: 0,
    player: { vx: 0, vy: 0, z: 0 },
    keys: {},
    _lastInputAt: 1000,
    _dmgFromMonster: null,
  };

  check('E9c isThermalCalm false before idle threshold, true after, false on movement/combat',
    !isThermalCalm(baseS, 1000 + THERMAL_IDLE_MS - 100)
    && isThermalCalm(baseS, 1000 + THERMAL_IDLE_MS + 100)
    && !isThermalCalm({ ...baseS, stickX: 0.4 }, 1000 + THERMAL_IDLE_MS + 100)
    && !isThermalCalm({ ...baseS, stickY: -0.4 }, 1000 + THERMAL_IDLE_MS + 100)
    && !isThermalCalm({ ...baseS, autoAttack: true }, 1000 + THERMAL_IDLE_MS + 100)
    && !isThermalCalm({ ...baseS, _dmgFromMonster: { at: 1000 + THERMAL_IDLE_MS } }, 1000 + THERMAL_IDLE_MS + 500));

  /* Hidden tab skips 100% of frames on any device */
  let hidden = true;
  const hiddenSaver = makeThermalSaver({ phone: false, isHidden: () => hidden });
  check('E9d hidden tab skips draws unconditionally',
    hiddenSaver.shouldSkip(16, baseS, null, 20000) === true && hiddenSaver.read().mode === 'hidden');
  hidden = false;
  check('E9e visible desktop never throttles',
    hiddenSaver.shouldSkip(32, baseS, { refresh: 8.33, every: 1 }, 20000) === false && hiddenSaver.read().mode === 'full');

  /* Phone calm idle throttles ~60Hz -> ~30Hz and wakes on frame 0 */
  const saver = makeThermalSaver({ phone: true, isHidden: () => false });
  const idleNow = 1000 + THERMAL_IDLE_MS + 500;
  const f1 = saver.shouldSkip(0, baseS, { refresh: 16.67, every: 1 }, idleNow);
  const f2 = saver.shouldSkip(16.67, baseS, { refresh: 16.67, every: 1 }, idleNow + 16);
  const f3 = saver.shouldSkip(33.34, baseS, { refresh: 16.67, every: 1 }, idleNow + 33);
  check('E9f phone calm idle draws every ~31ms (~30 FPS)',
    f1 === false && f2 === true && f3 === false && saver.read().mode === 'idle' && saver.throttled() === true);

  /* Instant 0ms wake on input/movement */
  const wake = saver.shouldSkip(40, { ...baseS, _lastInputAt: idleNow + 40 }, { refresh: 16.67, every: 1 }, idleNow + 40);
  check('E9g phone wakes immediately on input with zero skipped frame',
    wake === false && saver.read().mode === 'full' && saver.throttled() === false);

  /* Phone blocking panel open throttles to ~30 FPS even right after a tap */
  const panelS = { ...baseS, _uiBusy: true, _lastInputAt: 50000 };
  const p1 = saver.shouldSkip(100, panelS, { refresh: 16.67, every: 1 }, 50000);
  const p2 = saver.shouldSkip(100 + THERMAL_THROTTLE_MS - 10, panelS, { refresh: 16.67, every: 1 }, 50020);
  const p3 = saver.shouldSkip(100 + THERMAL_THROTTLE_MS + 2, panelS, { refresh: 16.67, every: 1 }, 50033);
  check('E9h phone blocking panel throttles world draw to ~30 FPS',
    p1 === false && p2 === true && p3 === false && saver.read().mode === 'panel');

  /* Phone 120Hz active play caps at ~60 FPS on foot, leaves skateboard riding to framePacer */
  const hiSaver = makeThermalSaver({ phone: true, isHidden: () => false });
  const activeS = { ...baseS, _lastInputAt: 50000 };
  const h1 = hiSaver.shouldSkip(0, activeS, { refresh: 8.33, every: 1 }, 50000);
  const h2 = hiSaver.shouldSkip(8.33, activeS, { refresh: 8.33, every: 1 }, 50008);
  const h3 = hiSaver.shouldSkip(16.67, activeS, { refresh: 8.33, every: 1 }, 50017);
  check('E9i 120Hz phone active play caps at ~60 FPS on foot',
    h1 === false && h2 === true && h3 === false && hiSaver.read().mode === 'cap60' && THERMAL_PHONE_60_MS === 15);
  const rideSkip = hiSaver.shouldSkip(25, { ...activeS, _ride: { on: true } }, { refresh: 8.33, every: 1 }, 50025);
  check('E9j skateboard riding passes straight to framePacer (mp-steadypace safe)',
    rideSkip === false && hiSaver.read().mode === 'full');
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall batch-e1-polish checks passed');
