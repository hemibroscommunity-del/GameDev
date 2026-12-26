/* ?paintedwild is a client art trial. The worker still owns the spawn,
 * position, warning, release, damage, drops and quests. This module only
 * chooses a drawing. One indexed page holds all actions for one heading.
 * Neither turning nor contact decodes a new strip on the render thread. */
import { PUFFER_PAGE, drawPuffer, leavePuffer } from './volleyPuffer.js';
import { Assets, Rectangle, Texture } from 'pixi.js';
import { destroyTextures } from './bulkTexDestroy.js';
import { loadSetLater } from './loadSetLater.js';
import { laterRounds } from './retryLooks.js';
import { fieldAim, sector } from '../game/fieldFacing.js';
import { queueWaterBlow } from './waterAttackFx.js';
import { queueStormZap } from './stormSparksFx.js';
import { reactionElapsed } from '../game/impactFeel.js';
import { PAINTED_WORLD } from '../game/paintedWorld.js';
import { swHas } from '../game/switches.js';
import { wheelLandAt } from '../data/zones.js';
import { fieldIndex } from '../data/fieldIdentity.js';
import { BESTIARY, CLOCKS } from '../data/fieldArt.js';

export const FIELD_ON = swHas('paintedwild') || PAINTED_WORLD;
const offset = { idle: 0, move: 4, attack: 12, hit: 19, death: 23, sword: 31,
  bow: 37, staff: 43, critical: 49, 'bow-critical': 55, 'staff-critical': 61, remains: 67 };
// Each heading is 648 KiB of indices. Six occupied headings plus a turn
// fit in 4.43 MiB even before the next collection. Never evict a live pose.
const MAX = 7;

// v2.3.6656. One small, shared, first-pose atlas covers cold or occupied
// heading slots. Each of the four Frost Ridge species has the same native
// AI, so falling through to the native sprite would show a false Snowman.
const guide = { url: '/sprites/bestiary/portraits.png', frames: [] };
function loadFieldGuide() {
  if (guide.loader) guide.loader.ensure();
  else requestPage(guide);
}
const pages = new Map();
let requests = 0, lastSweep = 0;
const metrics = { failures: 0, made: 0, retired: 0 };

const directions = { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast',
  S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' };

// Painted bodies bypass the native variant's attack hook. Bring back the
// water jets and electric discharge on ordinary attacks. Pattern impacts
// are drawn from the confirmed server beat, never from a local timer.
function releaseElement(S, m, shot, facing, x, y, now) {
  const at = m._shootAnimEnd;
  if (!at || now < at || m._wbFor === m._shootAnimStart || (m.element !== 'water' && m.element !== 'storm')) return;
  m._wbFor = m._shootAnimStart;
  if (now - at >= 180 || shot?.beat || m._stunUntil > m._shootAnimStart || m._burstUntil > 0) return;
  if (m.element === 'water') queueWaterBlow(S, m, directions[facing], x, y, at);
  else queueStormZap(S, m, x, y, at, 0);
}

// A held page cannot be recycled until the last display leaves. Slots
// count attempts, including retries, and release on timeout or zone exit.
function releaseSlot(page) {
  if (!page.loading) return;
  page.loading = false;
  requests--;
}
// Pixi removes the cached promise *after* awaiting it. A new visit to
// the same heading must not inherit a source that is being destroyed.
// Only these field pages own their URL aliases, including retry URLs.
const retiring = new Map();
function retire(url) {
  if (retiring.has(url)) return;
  const done = () => {
    Assets.resolver?.removeAlias(url);
    retiring.delete(url);
  };
  retiring.set(url, Assets.unload(url).then(done, done));
}

function forget(page) {
  if (page.refs > 0 || (page.loading && !page.obsolete) || pages.get(page.file) !== page) return;
  pages.delete(page.file);
  releaseSlot(page);
  destroyTextures(page.frames);
  page.frames.length = 0;
  if (page.tex) retire(page.url);
  page.tex = page.loader = null;
  metrics.retired++;
}

function requestPage(page) {
  const later = laterRounds('retrylooks');
  page.loader = loadSetLater({
    files: { tex: page.url }, into: page, timeoutMs: 8000,
    later: {
      due(key) { return later.due(key); },
      gaveUp(key, again) {
        releaseSlot(page);
        if (!page.obsolete) {
          metrics.failures++;
          later.gaveUp(key, again);
        }
      }
    },
    load: async url => {
      // v2.3.6656. Use the same timeout and retry path for the shared
      // portraits. Only streamed headings occupy an eviction slot.
      if (page !== guide) {
        page.loading = true;
        page.url = url;
        requests++;
        const previous = retiring.get(url);
        if (previous) await previous;
        if (!page.loading || page.url !== url) return null;
      }
      try {
        const tex = await Assets.load(url);
        if (page === guide) return tex?.width === 576 && tex.height === 576 ? tex : null;
        // A timed-out attempt may finish after a retry or a zone change.
        // Pixi may also reuse a still-pending URL for a newer page.
        const current = pages.get(page.file);
        if (current !== page || !page.loading || page.url !== url ||
            !tex || tex.destroyed || tex.source?.destroyed || tex.width !== 864 || tex.height !== 768) {
          if (tex && (current === page || current?.url !== url)) retire(url);
          return null;
        }
        return tex;
      } catch (error) {
        if (page === guide) throw error;
        const current = pages.get(page.file);
        if (current === page || current?.url !== url) Assets.resolver?.removeAlias(url);
        throw error;
      }
    },
    took() {
      if (page === guide) return;
      releaseSlot(page);
      page.loader = null;
      // clearField can run between the load resolving and this callback.
      if (pages.get(page.file) !== page) {
        if (pages.get(page.file)?.url !== page.url) retire(page.url);
        page.tex = null;
        return;
      }
      metrics.made++;
      if (page.obsolete && !page.refs) forget(page);
    },
  });
  page.loader.start();
}

function nearPage(file, now, turning = false) {
  let p = pages.get(file);
  if (p) {
    p.last = now;
    if (!p.tex && !p.loading && requests < 2) p.loader.ensure();
    return p.tex ? p : null;
  }
  if (requests >= 2) return null;
  // Reserve the last decode for a visible creature changing direction.
  // Otherwise a full set of occupied pages cannot release one to turn.
  if (pages.size >= (turning ? MAX : MAX - 1)) {
    let oldest;
    for (const old of pages.values()) {
      if (!old.loading && !old.refs && (!oldest || old.last < oldest.last)) oldest = old;
    }
    if (!oldest || (!turning && now - oldest.last < 300)) return null;
    forget(oldest);
  }
  p = { file, url: '/sprites/field/' + file, last: now, refs: 0, frames: [] };
  pages.set(file, p);
  requestPage(p);
  return null;
}

// The Mayor calls out individual species. While the matching job is
// active, keep its identity and native mechanics (including unwrapping).
export function fieldProfile(m, quests) {
  if (!m || m.boss) return null;
  const land = m.home || wheelLandAt('wheel', m.x, m.y);
  const slot = BESTIARY[fieldIndex(m, quests, land)];
  return slot && !slot.native ? slot : null;
}

function heading(a, dx, dy, last) {
  if (a.faces.ANY) return 'ANY';
  if (dx * dx + dy * dy < 0.015) return last || 'SW';
  return sector(dx, dy, last, 0.63);
}

function approachPage(a, m, dx, dy, now) {
  if (a.id === 'M026') return nearPage(PUFFER_PAGE, now);
  const shot = !a.faces.ANY && fieldAim(m, now);
  return nearPage(a.faces[shot ? shot.face : heading(a, dx, dy)], now);
}

// The visible actor keeps its current drawing until its next one arrives.
export function dropField(d) {
  if (d._wildPage && d._spriteBody && !d._spriteBody.destroyed) d._spriteBody.texture = Texture.EMPTY;
  leave(d);
}
function leave(d) {
  if (d._puffer) leavePuffer(d);
  // The hit glow borrows the body's frame. A hidden glow can outlive a
  // turn or a cull, and a death skips the normal glow update altogether.
  const glow = d._whirlGlow;
  if (d._wildPage && glow && !glow.destroyed && glow.texture?.source === d._wildPage.tex.source) {
    glow.visible = false;
    glow.texture = Texture.EMPTY;
  }
  if (d._wildPage && --d._wildPage.refs === 0 && d._wildPage.obsolete) forget(d._wildPage);
  d._wildX = d._wildY = null;
  d._wildPage = null;
  d._wildArt = null;
  d._wildFace = null;
  d._wildNext = null;
}
function bind(d, a, page, face) {
  if (!d._wildBound) {
    d.once('destroyed', () => leave(d));
    d._wildBound = true;
  }
  if (d._wildPage !== page) {
    leave(d);
    page.refs++;
    d._wildPage = page;
    d._wildArt = a;
    d._wildFace = face;
  }
}

// A ready painted creature can stand on its own while its legacy strips
// are still arriving. Respect the same quest and boss exclusions as draw.
export function fieldReady(S, m, d, now) {
  if (!m.alive || S.currentZone !== 'wheel' || !S.player) return false;
  const a = fieldProfile(m, S.rpg?._quests);
  if (!a) return false;
  if (d?._wildPage && d._wildArt === a) return true;
  const dx = S.player.x - (m.renderX ?? m.x), dy = S.player.y - (m.renderY ?? m.y);
  const radius = Math.max(1000, Math.hypot(S._viewW || 0, S._viewH || 0) / 2 + 400);
  if (dx * dx + dy * dy > radius * radius) return false;
  return !!approachPage(a, m, dx, dy, now) || !!guide.tex;
}

export function fieldTick(S, monsters, now, displays) {
  if (now - lastSweep < 220) return;
  lastSweep = now;
  for (const p of pages.values()) if (now - p.last > 3200) forget(p);
  if (S.currentZone !== 'wheel' || !S.player) return;
  // Begin with the Wheel's own loader, before it asks for individual headings.
  if (!guide.tex) loadFieldGuide();
  // Ask for just the facing toward the approach. Visible actors have priority.
  if (pages.size >= MAX - 2) return;
  for (const m of monsters) {
    if (requests >= 2) break;
    if (!m || !m.alive || displays?.get(m.id)?._wildPage) continue;
    const dx = S.player.x - m.x, dy = S.player.y - m.y;
    if (dx * dx + dy * dy > 1000 * 1000) continue;
    const a = fieldProfile(m, S.rpg?._quests);
    if (a) approachPage(a, m, dx, dy, now);
  }
}

export function fieldFrame(a, pose, elapsed, span) {
  if (pose === 'remains') return 67;
  const table = CLOCKS[a.times[pose]];
  const end = table[table.length - 1];
  let age = Math.max(0, elapsed);
  if (pose === 'move' || pose === 'idle') age %= end + Math.max(40, end - table[table.length - 2]);
  else if (pose === 'attack' && span > 0) {
    const release = a.id === 'M000' ? table[4] : table[3];
    age = age < span ? age * release / span : release + age - span;
  } else if (span > 0) age = age * (end + 40) / span;
  let i = table.length - 1;
  while (i && table[i] > age) i--;
  return offset[pose] + i;
}

function draw(d, a, pose, elapsed, span, flash) {
  const page = d._wildPage, body = d._spriteBody;
  const sheet = page || guide;
  const cell = page ? fieldFrame(a, pose, elapsed, span) : Number(a.id.slice(1));
  const cols = page ? 9 : 6;
  const tex = sheet.frames[cell] ||= new Texture({ source: sheet.tex.source,
    frame: new Rectangle((cell % cols) * 96, Math.floor(cell / cols) * 96, 96, 96) });
  if (body.texture !== tex) body.texture = tex;
  body.anchor.set(0.5, 1);
  // Leave space for the Bro, reticle and the neighbouring plate. The
  // original creature still owns the impact radius and contact position.
  const side = a.id === 'M000' ? a.size : Math.round(a.size * .81);
  body.scale.set(side / 96);
  body.y = d._size + (1 - a.y) * side;
  d._wildCrown = body.y - a.head * side - 5;
  body._btBaseTint = 0xffffff;
  body.tint = flash ? 0xffb398 : 0xffffff;
  body.visible = true;
  d._body.visible = false;
  d._wildPose = pose;
  d._wildFrame = cell;
  return true;
}

export function fieldDraw(S, m, d, now) {
  const a = d._spriteBody && S.currentZone === 'wheel' && S.player && fieldProfile(m, S.rpg?._quests);
  // A changed profile may not yet have a replacement picture. Remove the
  // stale sprite's reference before this page becomes eligible for eviction.
  if (d._wildArt && d._wildArt !== a) dropField(d);
  if (!a) {
    if (m._paintedLook) m._paintedLook = null;
    return false;
  }
  const x = m.renderX ?? m.x, y = m.renderY ?? m.y;
  const vx = x - (d._wildX ?? x), vy = y - (d._wildY ?? y);
  d._wildX = x;
  d._wildY = y;
  const moving = vx * vx + vy * vy > 0.015;
  const shot = fieldAim(m, now);
  const attacking = shot || (m._shootAnimEnd && m._shootAnimStart && now < m._shootAnimEnd + 360);
  const hit = m._hitAnimEnd && now < m._hitAnimEnd;
  const aim = attacking || (!moving && !d._wildFace);
  const face = shot && !a.faces.ANY ? shot.face : hit && d._wildFace ? d._wildFace : heading(a, aim ? S.player.x - x : vx, aim ? S.player.y - y : vy, d._wildFace);
  // Two successive movement samples for a turn. During an attack face
  // the target immediately. Keep drawing the old page while one arrives.
  if (!d._wildPage || attacking || face === d._wildFace ||
      (face === d._wildNext && now - d._wildSince >= 90)) {
    const p = nearPage(a.id === 'M026' ? PUFFER_PAGE : a.faces[face], now, !!d._wildPage);
    if (p) bind(d, a, p, face);
  }
  if (face !== d._wildNext) {
    d._wildNext = face;
    d._wildSince = now;
  }
  // The name and kill identity belong to the spawn, never to the sheet
  // that happened to finish downloading first. Keep a visible fallback
  // with the right name even if both images fail to load.
  if (!d._wildPage) {
    d._wildArt = a;
    if (!guide.tex) {
      loadFieldGuide();
      d._wildCrown = d._size - 69;
      m._paintedLook = null;
      return false;
    }
  } else d._wildPage.last = now;
  if (a.id !== 'M026') releaseElement(S, m, shot, face, x, y, now);
  if (d._wildDeath != null) d.alpha = 1;
  d._wildDeath = null;
  m._paintedLook = a.id;
  if (d._wildPage && a.id === 'M026') {
    d._wildFace = face;
    if (d._puffer?.fell) leavePuffer(d);
    return drawPuffer(m, d, now, face, moving);
  }
  let pose = moving ? 'move' : 'idle', elapsed = now + Number(a.id.slice(1)) * 79, span = 0;
  if (hit) {
    const w = m._paintedHit === m._hitAnimStart && m._paintedWeapon;
    const crit = m._paintedHit === m._hitAnimStart && m._paintedCrit;
    pose = w === 'arrow' ? (crit ? 'bow-critical' : 'bow') : w === 'bolt' ? (crit ? 'staff-critical' : 'staff')
      : crit ? 'critical' : w === 'sword' ? 'sword' : 'hit';
    elapsed = reactionElapsed(m, now);
    span = m._hitAnimEnd - m._hitAnimStart;
  } else if (attacking) {
    pose = 'attack';
    elapsed = now - (shot ? shot.start : m._shootAnimStart);
    span = shot ? shot.end - shot.start : m._shootAnimEnd - m._shootAnimStart;
  }
  draw(d, a, pose, elapsed, span, now - m._hitFlash < 72);
  // Two attacks can request their turns on the same tick. Until the
  // correct sheet arrives, aim the current windup toward the player.
  // draw resets both scale axes every tick, including after a hit.
  if (pose === 'attack' && d._wildFace && face !== d._wildFace &&
      ((face.includes('W') && d._wildFace.includes('E')) ||
       (face.includes('E') && d._wildFace.includes('W')))) {
    d._spriteBody.scale.x *= -1;
  }
  return true;
}

// Return true for the entire death, including its last frame. Never show
// the former enemy's burst or second body behind the painted one.
export function fieldDefeat(m, d, now, active) {
  if (!d || !d._wildArt || (!d._wildPage && !guide.tex)) return false;
  const a = d._wildArt;
  if (d._wildDeath == null) d._wildDeath = now;
  const ms = now - d._wildDeath;
  if (d._hpUi) d._hpUi.visible = false;
  if (d._emoji) d._emoji.visible = false;
  if (d._whirlGlow) d._whirlGlow.visible = false;
  if (d._dynGfx && d._dynKey) { d._dynGfx.clear(); d._dynKey = ''; }
  if (d.filters?.length) d.filters = null;
  // The starter sheet opens with 1.6 seconds of pressure. Only its
  // release and painted pool play here. A live fuse uses slimeRupture.
  const times = CLOCKS[a.times.death];
  const skip = a.id === 'M000' ? times[3] : 0;
  // A placeholder has no death frames. Fade it straight into the real pile.
  const puffer = a.id === 'M026' && d._wildPage;
  const end = puffer ? 740 : d._wildPage ? times.at(-1) - skip + 120 : 0;
  if (ms < end + 220 && !m._quietDeath) {
    d.visible = true;
    d.alpha = Math.max(0, Math.min(1, (end + 220 - ms) / 220));
    if (puffer) drawPuffer(m, d, now, d._wildFace || 'SW', false, ms);
    else draw(d, a, ms < end ? 'death' : 'remains', ms + skip, 0, false);
    active.add(m.id);
  } else {
    m._paintedFinished = true;
    d.visible = false;
  }
  return true;
}
export function clearField() {
  for (const p of pages.values()) { p.obsolete = true; forget(p); }
  lastSweep = 0;
}
if (FIELD_ON && typeof window !== 'undefined') {
  window.__btPainted = () => ({ ...metrics, max: MAX, pageBytes: pages.size * 864 * 768,
    resident: [...pages.values()].map(p => [p.file, p.refs, !!p.tex]) });
}
