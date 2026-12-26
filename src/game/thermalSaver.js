/* ═══ v2.3.7390: MOBILE THERMAL & BATTERY SAVER ═══
 *
 * Cuts sustained smartphone heat and battery burn without dulling combat or
 * movement feel:
 *   1. WebGL powerPreference: 'default' on phones (avoids pinning mobile GPUs
 *      at maximum clock/wattage) and 'high-performance' on computers.
 *   2. Hidden tab sleep: skips WebGL frame work completely while backgrounded.
 *   3. Menu / calm idle 30 FPS throttle on phones: while a blocking menu is
 *      open (S._uiBusy) or the player stands calm & idle for >= 6 s, halves
 *      world draw cadence (~30 FPS) and wakes on frame 0 upon any input,
 *      motion, combat, gathering, or damage.
 *   4. 90/120/144 Hz phone 60 FPS ceiling: keeps high-refresh smartphones at a
 *      cool steady ~60 FPS on foot instead of burning 2x GPU wattage until the
 *      phone overheats.
 *
 * Zero imports, zero module-level mutable state: node tests it directly and
 * state-ledger stays clean. */

export const THERMAL_IDLE_MS = 6000;
export const THERMAL_THROTTLE_MS = 31;
export const THERMAL_PHONE_60_MS = 15;
export const THERMAL_FAST_REFRESH_MS = 12;

/** WebGL context powerPreference: 'default' on phones to prevent peak-clock heat,
 *  'high-performance' on desktops/laptops. */
export function thermalPowerPreference(phone) {
  return phone ? 'default' : 'high-performance';
}

function anyKeyDown(keys) {
  if (!keys || typeof keys !== 'object') return false;
  for (const k in keys) if (keys[k]) return true;
  return false;
}

/** True when the local player is completely calm and idle in the world (no
 *  recent input, no movement/jump, no combat/gather/shield/ride). Pure. */
export function isThermalCalm(S, nowWallMs) {
  if (!S || S._zoneLoading || !S.__introLiftedAt || S._netHold) return false;
  if (S._ride || S.autoAttack || S._aiming || S._shieldUp || S._extraction || S._whirlWindup || S._whirlFx || S._dying) return false;
  if (Math.abs(S.stickX || 0) >= 0.05 || Math.abs(S.stickY || 0) >= 0.05) return false;
  const p = S.player;
  if (p && (Math.abs(p.vx || 0) >= 0.05 || Math.abs(p.vy || 0) >= 0.05 || (p.z || 0) > 0.01)) return false;
  if (anyKeyDown(S.keys)) return false;
  if (S._dmgFromMonster) return false;
  const now = typeof nowWallMs === 'number' ? nowWallMs : Date.now();
  const lastIn = S._lastInputAt || 0;
  return lastIn > 0 && (now - lastIn) >= THERMAL_IDLE_MS;
}

function defaultPageHidden() {
  return typeof document !== 'undefined' && (!!document.hidden || document.visibilityState === 'hidden');
}

/** Per-session thermal saver instance (no module-level mutable state). */
export function makeThermalSaver(opts) {
  const o = opts || {};
  const phone = !!o.phone;
  const bench = !!o.bench;
  const enabled = o.enabled !== false;
  const isHidden = typeof o.isHidden === 'function' ? o.isHidden : defaultPageHidden;

  let lastDrawRaf = -1;
  let mode = 'full';
  let skipped = 0;
  let drawn = 0;

  function shouldSkip(rafTs, S, pace, nowWallMs) {
    if (isHidden()) {
      mode = 'hidden';
      skipped++;
      return true;
    }
    if (!enabled || !phone || bench || !S || S._zoneLoading || !S.__introLiftedAt) {
      mode = 'full';
      lastDrawRaf = rafTs;
      drawn++;
      return false;
    }
    let minMs = 0;
    if (S._uiBusy) {
      mode = 'panel';
      minMs = THERMAL_THROTTLE_MS;
    } else if (isThermalCalm(S, nowWallMs)) {
      mode = 'idle';
      minMs = THERMAL_THROTTLE_MS;
    } else if (pace && pace.refresh > 0 && pace.refresh < THERMAL_FAST_REFRESH_MS && (pace.every || 1) === 1 && !S._ride) {
      mode = 'cap60';
      minMs = THERMAL_PHONE_60_MS;
    } else {
      mode = 'full';
    }
    if (minMs > 0 && lastDrawRaf >= 0) {
      const dt = rafTs - lastDrawRaf;
      if (dt >= 0 && dt < minMs) {
        skipped++;
        return true;
      }
    }
    lastDrawRaf = rafTs;
    drawn++;
    return false;
  }

  return {
    shouldSkip,
    throttled: () => mode !== 'full',
    get saving() { return mode !== 'full'; },
    read: () => ({ phone, enabled, bench, mode, skipped, drawn }),
  };
}
