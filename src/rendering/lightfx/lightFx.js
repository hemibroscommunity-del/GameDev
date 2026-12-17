/* ═══ v2.3.2710: LIGHT AND SHINE, BEHIND A SWITCH ═══
 *
 * Owner: "subtle shadowing to make things pop, adding material-specific
 * textures or shine" -- then "go ahead, build 1 and 2": shadows cast by each
 * map's own sun (shadows.js) and metal that catches the light (glint.js).
 *
 * ON FOR EVERYONE (v2.3.2711).  It shipped behind a switch that was off,
 * because the last shadow this game had was removed as "worse than nothing"
 * and the owner wanted to see it first; they did, and said "Push it to main
 * with the switch on".  The switch stays, per device, for anyone who wants it
 * off (and for a phone that turns out not to cope):
 *
 *     ?lightfx=0   turn it off on this device (remembered)
 *     ?lightfx=1   turn it back on
 *
 * When it is off, update() is one boolean read per frame.  Turning it on at
 * runtime (window.__btLightFx.set(true)) takes effect on the next frame, which
 * is how the QA pictures take a before and an after of the same moment.
 */
import { ShadowSystem, shadowSystemCount, shadeSelfTest } from './shadows.js';   /* v2.3.5236: + the shade's self-test (card O PR 14b) */
import { GlintSystem, sheenOn, sheenLive, shineKnobOn } from './glint.js';   /* v2.3.5229: sheenLive, the switch and the lanes' knob */
import { laneKnob, onKnob, seeKnob } from '@/game/drawLanes.js';   /* v2.3.5229: the shadows are a knob of the lanes (card O PR 9) */
import { collectCasters, SELF_STAND_IN_FIELDS, SELF_STAND_IN_SETS } from './casters.js';
import { Sprite } from 'pixi.js';
import { zoneLight, sunLeft, WHEEL_SUN, wheelLandLight } from './zoneLight.js';
import { dayPhase, lightingAt, zoneHasSky } from '@/game/timeOfDay.js';   /* v2.3.2717: the sun sets */
import { isWheelTrialZone } from '@/game/worldTrial.js';   /* v2.3.3000: the Wheel's one sun */
import { wheelHere } from '@/game/wheelTrial.js';
import { swValue } from '../../game/switches.js';   /* v2.3.5232 (card O PR 12): through the page's one reader */

const KEY = 'bt-lightfx';
let _on = null;

/** Is the light-and-shine switch on?  Read once, then cached.  ON unless
 *  this device has turned it off (v2.3.2711) -- so a storage that cannot be
 *  read (private mode) gets the game as it ships, not the old flat look. */
export function lightFxOn() {
  if (_on !== null) return _on;
  let v = null;
  try {
    const w = swValue('lightfx');   /* v2.3.5232 (card O PR 12): through the page's one reader */
    const m = /^(1|0|on|off)\b/.exec(w || '');   /* the old pattern's, on the value: `=0.5` is `0`, as before (the gatekeeper's sitting 26) */
    if (m) {
      v = (m[1] === '1' || m[1] === 'on') ? '1' : '0';
      localStorage.setItem(KEY, v);
    } else {
      v = localStorage.getItem(KEY);
    }
  } catch (e) { v = null; }
  _on = v !== '0';
  return _on;
}

/* v2.3.3339: `persist` false -- for this page only (the speed test, which
   puts it back: a page that dies mid-test must not leave the device without
   its shadows) */
export function setLightFx(on, persist = true) {
  _on = !!on;
  if (!persist) return;
  try { localStorage.setItem(KEY, _on ? '1' : '0'); } catch (e) { /* the switch still flips for this page */ }
}

/* ═══ v2.3.5229: THE SHADOWS ARE A KNOB OF THE LANES (card O PR 9) ═══
   The light and the shadows are the chip axis's rung after the shine
   (drawLanes.js AXES; docs/LANES.md): a phone whose frames still wait on the
   graphics chip with its metal plain draws no shadows.  Read through
   laneKnob('shadows'), told on a move (onKnob); the device's own switch
   (lightFxOn: `?lightfx=0`, the Speed test's step) still wins.  Off, update()
   clears the shadows ONCE (`_wasOn`, as the switch always did) and each
   frame after is one boolean read; on again, they are cast the next frame.
   One change a rung, never one a frame (TRAPS §218). */
let _shadowKnob = null;
/** The lanes' shadows knob is 'on' (the lane's row at the governor's rung). */
export function shadowsKnobOn() {
  if (_shadowKnob === null) {
    try { _shadowKnob = laneKnob('shadows') === 'on'; } catch (e) { _shadowKnob = true; }
    onKnob('shadows', (v) => { _shadowKnob = v === 'on'; });
  }
  return _shadowKnob;
}
/** The light and the shadows drawn now: this device's switch and the lanes' knob. */
export function lightFxLive() {
  return lightFxOn() && shadowsKnobOn();
}
/* v2.3.5229 (the gatekeeper's sitting 17, a low): A PASS THAT DRAWS NOTHING
   HERE IS NO RUNG.  The governor steps only what changes the screen
   (drawLanes.js knobSeen, as the crowd's): with this device's own switch
   off (`?lightfx=0`, `?sheen=0`), the shadows' or the shine's step changes
   nothing drawn and is passed, down and up.  The shine is decided here
   (sheenLive's light is handed to the glint in update()), so both are said
   here; glint.js cannot ask lightFxOn (it is imported by this file) */
seeKnob('shadows', (v) => (lightFxOn() ? v : 'off'));
seeKnob('shine', (v) => (lightFxOn() && sheenOn() ? v : 'off'));

export class LightFx {
  /* v2.3.3458: `renderer` -- the shadows' pieces are drawn before the frame
     with it (shadows.js _prepass) */
  constructor(layers, worldContainer, renderer = null) {
    this.shadows = layers && layers.shadows ? new ShadowSystem(layers.shadows, worldContainer, renderer) : null;
    /* v2.3.5236 (card O PR 14b; the gatekeeper's sitting 20, a low): the
       shade's self-test, behind the loading screen -- only where the light
       is on (`?lightfx=0` draws no shadow: its program is not built for it) */
    if (this.shadows && renderer && lightFxOn()) { try { shadeSelfTest(renderer); } catch (e) { /* drawn as today */ } }
    this.glint = new GlintSystem();
    this._wasOn = false;
    this.lastMs = 0;
    this.zone = null;
    this.sheenSun = null;   /* v2.3.2864: QA override of the sheen's sun direction */
    /* v2.3.3000: the Wheel's light as it eases from land to land, and the
       light used last frame (the probe's) */
    this._wl = null;
    this._wlT = 0;
    this.light = null;
  }

  /* ═══ v2.3.3000: THE WHEEL'S LIGHT ═══
     The Wheel's one sun (zoneLight.js WHEEL_SUN) in the shade of the land you
     stand in, eased over about a second as you cross into another -- the
     shadow layer has one filter and so one colour a frame, and a border
     crossed in a step would flick every shadow on screen at once.  `region`
     is the worker's answer for the cell under you (wheelHere), null for a
     moment on the way in: the commons' shade until then. */
  _wheelLight(S, now) {
    const P = S && S.player;
    const here = P ? wheelHere(P.x, P.y) : null;
    const want = wheelLandLight(here && here.region);
    const tr = (want.color >> 16) & 255, tg = (want.color >> 8) & 255, tb = want.color & 255;
    let w = this._wl;
    if (!w) {
      w = this._wl = { lx: WHEEL_SUN.lx, ly: WHEEL_SUN.ly, alpha: want.alpha, color: want.color, r: tr, g: tg, b: tb, region: here ? here.region : null };
      this._wlT = now;
      return w;
    }
    const dt = Math.max(0, Math.min(250, now - this._wlT));
    this._wlT = now;
    const k = 1 - Math.exp(-dt / 350);
    w.alpha += (want.alpha - w.alpha) * k;
    w.r += (tr - w.r) * k; w.g += (tg - w.g) * k; w.b += (tb - w.b) * k;
    w.color = (Math.round(w.r) << 16) | (Math.round(w.g) << 8) | Math.round(w.b);
    w.region = here ? here.region : w.region;
    return w;
  }

  clear() {
    if (this.shadows) this.shadows.clear();
    this.glint.clear();
  }

  /* v2.3.3152: the renderer is going -- clear() is a zone change's; this also
     takes the shadow system out of the module's list (shadows.js destroy) */
  destroy() {
    if (this.shadows) { try { this.shadows.destroy(); } catch (e) { /* gone */ } this.shadows = null; }
    this.glint.clear();
  }

  update(S, now, er, fx) {
    this._fx = fx || null;
    if (!lightFxLive() || !S) {   /* v2.3.5229: the lanes' knob too */
      if (this._wasOn) { this.clear(); this._wasOn = false; }
      this.lastMs = 0;
      /* v2.3.3142: a graded piece still wears its grade with the light
         effects off (glint.js GRADE_LOOK) -- only those pieces are filtered */
      if (S) { try { this.glint.update(S, now, er, fx, S.currentZone || 'town', null, true); } catch (e) { /* a look never stops a frame */ } }
      return;
    }
    this._wasOn = true;
    const t0 = performance.now();
    const zone = S.currentZone || 'town';
    this.zone = zone;
    if (this.shadows) {
      /* v2.3.3000: the Wheel (and the trial's 'worldview' when it is the
         Wheel) has its one sun; the old World View's vista stays unlit, as
         it always was */
      let light = isWheelTrialZone(zone) ? this._wheelLight(S, now) : zoneLight(zone);
      /* v2.3.2717: the sun these shadows are cast by sets with the time of
         day (game/timeOfDay.js).  Under an open sky the shadow fades out
         through dusk and back in at dawn -- a sun shadow at midnight, under a
         lantern, is a shadow of something that is not there. */
      if (light && zoneHasSky(zone, S)) {
        const sun = 1 - lightingAt(dayPhase(now)).lamp;
        if (sun < 0.02) {
          light = null;
        } else {
          /* v2.3.7193: reuse scratch daytime light object instead of Object.assign({}, ...) at 60 Hz */
          const dl = this._dayLight || (this._dayLight = { lx: 0, ly: 0, alpha: 0, color: 0, region: null });
          dl.lx = light.lx; dl.ly = light.ly; dl.color = light.color;
          dl.region = light.region || null;
          dl.alpha = light.alpha * sun;
          light = dl;
        }
      }
      this.light = light;
      this.shadows.update(light ? collectCasters(S, er, fx, zone) : null, light, sunLeft(S), now);
    }
    this.glint.update(S, now, er, fx, zone, sheenLive() ? this._sheenLight(S, zone, now) : null);   /* v2.3.5229: the lanes' knob too */
    this.lastMs = performance.now() - t0;
  }

  /* v2.3.2864: the light the permanent sheen is lit by -- from the side the
     zone's sun is on (the opposite of where its shadows fall), dimmer at
     night and in a zone's deep gloom but never gone: metal still catches the
     moon.  A zone with no sun gets a sheen with no direction. */
  _sheenLight(S, zone, now) {
    const o = this._sheenOut || (this._sheenOut = { k: 0, sx: 0, sy: 0 });   /* one object, every frame */
    /* v2.3.3000: the Wheel's metal shines from its one sun's side */
    const L = isWheelTrialZone(zone) ? WHEEL_SUN : zoneLight(zone);
    let k = 0.6 + 0.4 * sunLeft(S);
    if (L && zoneHasSky(zone, S)) k *= 0.5 + 0.5 * (1 - lightingAt(dayPhase(now)).lamp);
    o.k = k;
    if (this.sheenSun) {                /* QA: a sun from a fixed side, to prove the shine follows it */
      o.sx = this.sheenSun[0]; o.sy = this.sheenSun[1];
    } else {
      const n = L ? Math.hypot(L.lx, L.ly) : 0;
      o.sx = n ? -L.lx / n : 0; o.sy = n ? -L.ly / n : 0;
    }
    return o;
  }

  /* QA probe, house style (__btLayerOrder, __btCharRecord). */
  probe() {
    const sh = this.shadows;
    const layer = sh && sh.layer;
    return {
      on: lightFxOn(),
      /* v2.3.5229: what is drawn now, the lanes' knobs with the switches */
      live: lightFxLive(),
      zone: this.zone,
      /* v2.3.3000: the light used last frame -- the Wheel's eased one there */
      light: this.light ? { lx: this.light.lx, ly: this.light.ly, alpha: +(+this.light.alpha).toFixed(3), color: this.light.color, region: this.light.region || null } : zoneLight(this.zone),
      /* v2.3.3458: `filtered` -- the layer drawn through its one pass, the
         filter's or the pre-pass's shade (`prepass` says which) */
      shadows: sh ? { ...sh.stats, keys: sh.stats.keys.slice(),
        filtered: !!(layer && layer.filters && layer.filters.length) || !!(sh.shade && sh.shade.visible), pool: sh.pools[0].length + sh.pools[1].length + sh.pools[2].length, pools: [sh.pools[0].length, sh.pools[1].length, sh.pools[2].length],   /* v2.3.4991: the pieces in three pools, one a program */
        systems: shadowSystemCount() } : null,   /* v2.3.3152: + systems, the module's (mp-sceneleak) */
      glint: { ...this.glint.probeStats(), force: this.glint.force, sheenOn: sheenOn(), sheenLive: sheenLive(), shineKnob: shineKnobOn() },
      ms: +this.lastMs.toFixed(3),
      /* the stand-in names casters.js reads off the effects renderer that are
         no longer there -- a rename over there would otherwise turn a swing's
         shadow into the frozen HOLD without anything failing */
      missingStandIns: this._fx
        ? SELF_STAND_IN_FIELDS.filter((k) => !(this._fx[k] instanceof Sprite))
          .concat(SELF_STAND_IN_SETS.filter((k) => !this._fx[k] || typeof this._fx[k] !== 'object'))
        : null,
    };
  }
}
