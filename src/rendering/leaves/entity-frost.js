/* Frost monsters keep their server-facing history and temporary snow
   mound during the regional art trial. The aiming and release clocks
   remain shared with native snowmen in entityRenderer. */
import { SECTORS } from '../tables/render.js';
import { wheelStageTint } from '../../data/wheelStageLooks.js';
import { getPhaseFrame as getSnowmanPhaseFrame, phaseFrameCount as snowmanPhaseFrameCount } from '../snowmanSprites.js';

export function frostFacing(m, display) {
  const dx = m.x - (display._lastX != null ? display._lastX : m.x);
  const dy = m.y - (display._lastY != null ? display._lastY : m.y);
  const moving = dx * dx + dy * dy > 0.04;
  let facing = display._lastFacing || 'south';
  /* Same 2-consecutive-tick agreement filter as the variant
     render branch (v2.3.53).  Server-driven snowman ticks at
     ~100 ms; without this the adjacent-sector boundary wobble
     swapped the sprite every tick on diagonal motion. */
  if (moving) {
    const ang = Math.atan2(dy, dx);
    const sector = Math.round(ang / (Math.PI / 4));
    const candidate = SECTORS[((sector % 8) + 8) % 8];
    if (candidate !== facing) {
      const prevCandidate = display._lastCandidate;
      if (!display._lastFacing) {
        facing = candidate;
        display._lastFacing = candidate;
      } else if (prevCandidate === candidate) {
        facing = candidate;
        display._lastFacing = candidate;
      }
    }
    display._lastCandidate = candidate;
  }
  return facing;
}

export function burrowFrame(m, now) {
  /* ═══ v2.3.2221: THE BURROW OWNS THE BODY ═══
     Above the attack strip, the hit reaction and idle: while he is a
     mound of snow there is no body to recoil, no arm to throw with
     and no idle to breathe.  Self-clearing on expiry -- the server
     sends no "done" event and a tick delta cannot express a REMOVED
     field, so a client that misses the last transition has to be able
     to recover rather than hold the mound forever. */
  if (m._burPhase && now > (m._burUntil || 0) + 500) {
    m._burPhase = null; m._invulnerable = false;
  }
  const burFc = m._burPhase ? snowmanPhaseFrameCount(
    m._burPhase === 'dig' ? 'burrow' : m._burPhase) : 0;
  let burTex = null;
  if (m._burPhase && burFc > 0) {
    const _sheet = m._burPhase === 'dig' ? 'burrow' : m._burPhase;
    const _span = Math.max(1, (m._burUntil || 0) - (m._burFrom || 0));
    /* The PILE loops -- it is a travelling shape that lasts until he
       reaches you.  Dig and emerge are one-shots played once across
       their own window and held on the final pose. */
    const _looping = m._burPhase === 'pile';
    const _idx = _looping
      ? Math.floor((now - (m._burFrom || now)) / 90)
      : Math.floor(((now - (m._burFrom || now)) / _span) * burFc);
    burTex = getSnowmanPhaseFrame(_sheet, _idx, _looping);
  }
  return burTex;
}

export function showFrostFrame(m, display, size, now, frameTex, mirror) {
  const spriteBody = display._spriteBody;
  if (spriteBody.texture !== frameTex) spriteBody.texture = frameTex;
  const baseScale = 64 / 128;
  const sx = baseScale * (mirror ? -1 : 1);
  if (spriteBody.scale.x !== sx) spriteBody.scale.x = sx;
  if (spriteBody.scale.y !== baseScale) spriteBody.scale.y = baseScale;
  if (spriteBody.y !== size) spriteBody.y = size;
  const _hfN = m._hitFlash && (now - m._hitFlash) < 120; /* v2.3.2200: see variant branch */
  const _baseTintN = wheelStageTint(m, 0xffffff);   /* v2.3.3093: a Glacier Snowman's blue */
  const wantTintN = _hfN ? 0xff8080 : _baseTintN;
  if (spriteBody.tint !== wantTintN) spriteBody.tint = wantTintN;
  spriteBody._btBaseTint = _baseTintN;   /* v2.3.2929: see the variant branch */
  if (!spriteBody.visible) spriteBody.visible = true;
  if (display._body.visible) display._body.visible = false;
}
