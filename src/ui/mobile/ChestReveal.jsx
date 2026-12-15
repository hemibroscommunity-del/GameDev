import { coinArtFor } from '@/game/coinArt.js';   /* v2.3.3734: the owner's coin piles */
import React, { useEffect, useRef, useState } from 'react';
import { COL, QUALITY_COLOR, QUALITY_LABEL, qualityInk, getState } from './dash/common.js';
import { thumbFor } from './dash/InventoryPanel.jsx';
import { armorIconFor } from '@/rendering/gearVariants.js';
import { DAILY_CHEST_STRIP, DAILY_CHEST_FRAMES } from '@/rendering/chestPreload.js';
import { BT_AUDIO } from '@/data/index.js';   /* v2.3.3045: the chest's sounds, on its own frames */
import { act } from '@/game/actions.js';   /* v2.3.5191: the page's requests leave through the action door (card K PR 7) */
import { SAY } from '@/data/say/chestReveal.js';   /* v2.3.6349: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';

/* ═══ v2.3.2820: THE DAILY CHEST'S CLAIM WINDOW ═══
 * Owner, with the chest art: "You can make the daily reward this chest that
 * you need to click the claim button to get it.  You can stack them.  It'll
 * reveal whatever the reward is coming out of it."
 *
 * ONE window, four beats, driven by the owner's 9-frame strip
 * (chestPreload.js): OFFER (the idle chest, how many are stacked, Claim /
 * Later) -> SHAKE (frames 0-2, while the worker rolls -- the wait is the
 * anticipation, not a spinner) -> OPEN (frames 3-8) -> REVEAL (the prize
 * rises out of the open chest, in its quality's colour when it has one, with
 * "Claim next" while more are stacked).
 *
 * Nothing here decides a prize: Claim sends `chest_open`, the worker takes
 * the chest, rolls, pays, and answers `chest_opened` (dailychest.js), which
 * wsClient hands to chestRevealBus.prize().  If no answer comes in 8s the
 * window says so and offers the chest again -- the chest is still in the bag,
 * because only the worker removes it.
 *
 * It opens by itself once per session after the intro lifts when a chest is
 * waiting (the daily reward's announcement -- no chat line, v2.3.2037), and
 * from the bag's Claim button.  "Later" keeps the stack for another time.
 *
 * v2.3.3140: NOT BY ITSELF ANY MORE -- the owner found it intrusive, and the
 * login pays no chest now (the day's reward is the Gambling Den's free spin,
 * DailySpin.jsx).  It opens only from the bag, for a chest still held. */
const listeners = new Set();
let _state = { open: false, claimNow: false, prize: null, seq: 0 };
const emit = () => { for (const fn of listeners) { try { fn(_state); } catch (e) { /* a dead listener must not eat the prize */ } } };
export const chestRevealBus = {
  get() { return _state; },
  /** Open the window; `claimNow` skips the offer (the bag's Claim button). */
  open(claimNow) { _state = { ..._state, open: true, claimNow: !!claimNow, seq: _state.seq + 1 }; emit(); },
  close() { _state = { ..._state, open: false, claimNow: false }; emit(); },
  /** The worker's answer (wsClient `chest_opened`). */
  prize(p) {
    _state = { ..._state, open: true, prize: p ? { ...p, at: Date.now() } : null };
    try { if (typeof window !== 'undefined') window.__btChestReveal = _state.prize; } catch (e) { /* probe only */ }
    emit();
  },
  /* Back-compat with the first cut's name. */
  show(p) { this.prize(p); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
/* v2.3.3140: QA handle -- the very call the bag's Open makes (ItemDetailPopup
   onOpenChest), now the window's only way open (mp-polish). */
try { if (typeof window !== 'undefined') window.__btChestOpen = (claimNow) => chestRevealBus.open(claimNow !== false); } catch (e) { /* probe only */ }

const FRAME_MS = 75;
const SHAKE_MIN_MS = 650;
const ANSWER_TIMEOUT_MS = 8000;

/* The one line that says what it is. */
export function prizeText(p) {
  if (!p) return '';
  if (p.kind === 'coins') return say(SAY, 'chestReveal.prizeCoins', { coins: p.coins || 0 });
  /* v2.3.3132: raw minnows to cook (server dailychest.js); a chest opened on
     an older worker still says what it gave. */
  if (p.kind === 'fish') return say(SAY, /^cooked/.test(p.invKey || '') ? 'chestReveal.prizeCookedFish' : 'chestReveal.prizeFishToCook', { count: p.count || 10 });
  if (p.kind === 'gem') return say(SAY, 'chestReveal.prizeGem');
  if (p.kind === 'armor' && p.piece) {
    const q = p.piece.quality && p.piece.quality !== 'normal' ? (QUALITY_LABEL[p.piece.quality] || p.piece.quality) + ' ' : '';
    return q + (p.piece.name || say(SAY, 'chestReveal.armour'));
  }
  return say(SAY, 'chestReveal.prizeOther');
}
function prizeIcon(p) {
  if (!p) return null;
  if (p.kind === 'coins') return coinArtFor(p.coins);   /* v2.3.3734: the pile for the prize */
  if (p.kind === 'fish') return thumbFor(p.invKey || 'fish_minnow');
  if (p.kind === 'gem') return thumbFor(p.invKey || 'rare_gem');
  if (p.kind === 'armor' && p.piece) return armorIconFor(p.piece.slot === 'legsArmor' ? 'legsArmor' : 'armor', p.piece.mat);
  return null;
}
/* Warm the prize icons lazily when the chest opens, releasing refs once settled. */
const _warm = [];
function warmPrizeIcons() {
  if (_warm.length || typeof Image === 'undefined') return;
  const urls = [thumbFor('fish_minnow'), thumbFor('rare_gem'),
    armorIconFor('armor', 'copper'), armorIconFor('legsArmor', 'copper'),
    armorIconFor('armor', 'iron'), armorIconFor('legsArmor', 'iron')];
  for (const u of urls) {
    if (!u) continue;
    const i = new Image();
    const idx = _warm.length;
    _warm.push(i);
    i.onload = i.onerror = () => { _warm[idx] = null; };
    i.src = u;
  }
}

const chestCount = () => {
  const S = getState();
  return (S && S.rpg && S.rpg.inventory && S.rpg.inventory.daily_chest) || 0;
};

const Frame = ({ frame, shaking }) => (
  <div data-chest-frame={frame} style={{
    width: 176, height: 176, margin: '0 auto',
    backgroundImage: `url(${DAILY_CHEST_STRIP})`,
    backgroundSize: `${DAILY_CHEST_FRAMES * 100}% 100%`,
    backgroundPosition: `${(frame / (DAILY_CHEST_FRAMES - 1)) * 100}% 0`,
    backgroundRepeat: 'no-repeat',
    animation: shaking ? 'btChestWobble .18s linear infinite' : 'btChestBob 2.4s ease-in-out infinite',
  }} />
);

export const ChestReveal = () => {
  const [bus, setBus] = useState(chestRevealBus.get());
  const [stage, setStage] = useState('closed');   /* offer | shaking | opening | reveal | error */
  const [frame, setFrame] = useState(0);
  const [, tick] = useState(0);
  const prizeRef = useRef(null);
  const shakeAtRef = useRef(0);
  const timers = useRef([]);
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.current.push(t); return t; };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  useEffect(() => chestRevealBus.subscribe(setBus), []);
  useEffect(() => () => clearTimers(), []);

  /* ═══ v2.3.3140: NO LOGIN OFFER ANY MORE ═══
     Owner, 2026-10-06: "Personally I find the login page with the chest
     intrusive ... You can remove the daily chest and just do the gambling
     spin like I said."  The window used to open by itself once per session
     after the intro whenever a chest waited in the bag.  The login pays no
     chest now (the day's reward is the free spin at the Gambling Den,
     server dailyrewards.js), and a chest still held from before is opened
     from the bag's Open button -- this window only ever opens on that tap.
     The once-a-second re-render stays: the stacked count reads off it. */
  /* v2.3.7182: only poll stacked chest count while the window is actually open */
  useEffect(() => {
    if (!bus.open) return undefined;
    warmPrizeIcons();
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      tick((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [bus.open]);

  const claim = () => {
    const S = getState();
    if (!S || !S.channel || chestCount() <= 0) return;
    clearTimers();
    prizeRef.current = null;
    shakeAtRef.current = Date.now();
    setStage('shaking');
    const opId = 'chest:' + (S.myId || 'me') + ':' + Date.now();
    try { act('chest_open', { invKey: 'daily_chest', opId }); } catch (e) { /* timeout below */ }   /* v2.3.5191: through the action door (actions.js) */
    later(() => { if (!prizeRef.current) setStage('error'); }, ANSWER_TIMEOUT_MS);
  };

  /* React to the bus: opening, and the worker's answer. */
  useEffect(() => {
    if (!bus.open) { clearTimers(); setStage('closed'); return; }
    if (stage === 'closed') {
      if (bus.claimNow) claim(); else setStage('offer');
    }
  }, [bus.open, bus.seq]);
  useEffect(() => {
    const p = bus.prize;
    if (!p || p === prizeRef.current) return;
    prizeRef.current = p;
    const wait = Math.max(0, SHAKE_MIN_MS - (Date.now() - shakeAtRef.current));
    later(() => {
      setStage('opening');
      for (let f = 3; f < DAILY_CHEST_FRAMES; f++) later(() => setFrame(f), (f - 3) * FRAME_MS);
      later(() => setStage('reveal'), (DAILY_CHEST_FRAMES - 3) * FRAME_MS + 60);
    }, wait);
  }, [bus.prize]);

  /* ═══ v2.3.3045: THE SOUNDS ON THE CHEST'S OWN FRAMES ═══
     Owner: "Daily chest not synced with noise."  The window had no sound of
     its own; the only one was the coin chime, played by the loot-credit path
     the moment the worker answered -- while the chest was still shaking shut,
     ~0.25-0.55 s before the lid moved and ~1 s before the coins rose (and a
     fish, gem or armour prize made no sound at all).  So the window plays
     them, on its frames: a wooden knock and a shimmer on frame 4, the lid
     lifting in its burst of light; then, as the prize rises out of it, the
     coins' chime for coins and the win sting for anything else.  All
     recordings already decoded at the loading gate (SFX_MANIFEST). */
  /* ONCE per opening, on the first frame AT OR PAST 4: a busy phone runs
     several of the frame timers before React draws, so frame 4 itself can be
     skipped (mp-polish caught the knock never playing under load) -- and if
     the whole opening was skipped, the reveal plays it first. */
  const lidRef = useRef(false);
  const playLid = (f) => {
    if (lidRef.current) return;
    lidRef.current = true;
    try {
      BT_AUDIO.play('wood-chop', { vol: 0.32, rate: 1.18 });
      BT_AUDIO.play('magic-cast', { vol: 0.22, rate: 1.12 });
    } catch (e) { /* a sound never breaks the window */ }
    if (typeof window !== 'undefined' && window.__btProbe) (window.__btChestSfx || (window.__btChestSfx = [])).push({ at: Date.now(), cue: 'lid', frame: f });
  };
  useEffect(() => { if (stage === 'offer' || stage === 'shaking') lidRef.current = false; }, [stage]);
  /* v2.3.5006: the win's marimba decoded while the chest shakes (no longer
     held decoded for good: data/sfxCache.js AHEAD) */
  useEffect(() => { if (stage === 'shaking') { try { BT_AUDIO.sfxAhead('flip'); } catch (e) { /* sound only */ } } }, [stage]);
  useEffect(() => {
    if (stage !== 'opening' || frame < 4) return;
    playLid(frame);
  }, [stage, frame]);
  useEffect(() => {
    if (stage !== 'reveal') return;
    playLid(frame);
    const pz = prizeRef.current;
    try {
      if (pz && pz.kind === 'coins') BT_AUDIO.play('coin-pickup', { vol: 0.5 });
      else BT_AUDIO.play('flip-win', { vol: 0.42 });
    } catch (e) { /* a sound never breaks the window */ }
    if (typeof window !== 'undefined' && window.__btProbe) (window.__btChestSfx || (window.__btChestSfx = [])).push({ at: Date.now(), cue: pz && pz.kind === 'coins' ? 'coins' : 'win' });
  }, [stage]);

  /* The shake loop: 0, 1, 2, 1 ... */
  useEffect(() => {
    if (stage !== 'shaking') return undefined;
    const seq = [0, 1, 2, 1];
    let i = 0;
    const id = setInterval(() => { setFrame(seq[i++ % seq.length]); }, 90);
    return () => clearInterval(id);
  }, [stage]);
  useEffect(() => { if (stage === 'offer' || stage === 'error') setFrame(0); }, [stage]);

  if (stage === 'closed' || !bus.open) return null;
  const n = chestCount();
  const p = prizeRef.current;
  const q = p && p.kind === 'armor' && p.piece ? p.piece.quality : null;
  const tone = (q && QUALITY_COLOR[q]) || COL.accent;
  const icon = prizeIcon(p);
  const close = () => chestRevealBus.close();

  return (
    <div data-chest-window={stage} onPointerDown={(e) => { if (e.target === e.currentTarget && stage !== 'shaking' && stage !== 'opening') close(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(8,12,14,.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <style>{'@keyframes btChestBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}'
        + '@keyframes btChestWobble{0%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}100%{transform:rotate(-2deg)}}'
        + '@keyframes btPrizeRise{0%{transform:translate(-50%,40px) scale(.3);opacity:0}60%{opacity:1}100%{transform:translate(-50%,-64px) scale(1);opacity:1}}'
        + '@keyframes btPrizeText{0%{opacity:0;transform:translateY(6px)}100%{opacity:1;transform:none}}'}</style>
      <div style={{
        width: 300, maxWidth: '100%', boxSizing: 'border-box', padding: '14px 16px 16px', borderRadius: 14,
        background: COL.bg, border: `2px solid ${stage === 'reveal' ? tone : COL.edgeWarm}`,
        boxShadow: `0 10px 34px rgba(0,0,0,.6)${stage === 'reveal' ? `, 0 0 26px ${tone}55` : ''}`,
        textAlign: 'center', fontFamily: 'Source Sans 3, sans-serif',
      }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: COL.accent }}>
          {say(SAY, 'chestReveal.title')}{n > 1 && stage !== 'reveal' ? ` ×${n}` : ''}
        </div>
        <div style={{ position: 'relative', marginTop: 4 }}>
          <Frame frame={frame} shaking={stage === 'shaking'} />
          {stage === 'reveal' && icon && (
            <img src={icon} alt="" draggable={false} data-chest-prize-icon="" style={{
              position: 'absolute', left: '50%', top: 64, width: 72, height: 72, objectFit: 'contain',
              filter: `drop-shadow(0 0 10px ${tone})`,
              animation: 'btPrizeRise .55s cubic-bezier(.2,.9,.3,1.2) forwards',
            }} />
          )}
        </div>
        {stage === 'reveal' ? (
          <div data-chest-reveal={p && p.kind} style={{ animation: 'btPrizeText .35s ease-out .25s both' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: tone, marginTop: 2, ...(q === 'godly' ? qualityInk('godly') : null) }}>{prizeText(p)}</div>
          </div>
        ) : (
          <div style={{ fontSize: 13, color: COL.text2, minHeight: 20, marginTop: 2 }}>
            {stage === 'offer' ? (n > 1 ? say(SAY, 'chestReveal.manyWaiting', { count: n }) : say(SAY, 'chestReveal.oneWaiting'))
              : stage === 'error' ? say(SAY, 'chestReveal.wouldNotOpen')
              : say(SAY, 'chestReveal.opening')}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          {(stage === 'offer' || stage === 'error') && (
            <>
              <button onClick={close} style={secondaryBtn}>{say(SAY, 'chestReveal.later')}</button>
              <button onClick={claim} data-chest-claim="" className="button-primary" disabled={n <= 0}
                style={{ flex: 1, minHeight: 44, fontSize: 14, touchAction: 'manipulation' }}>{say(SAY, 'chestReveal.claim')}</button>
            </>
          )}
          {stage === 'reveal' && (
            <>
              <button onClick={close} style={n > 0 ? secondaryBtn : { ...secondaryBtn, flex: 1 }} data-chest-done="">{say(SAY, 'chestReveal.done')}</button>
              {n > 0 && (
                <button onClick={claim} data-chest-claim="" className="button-primary"
                  style={{ flex: 1, minHeight: 44, fontSize: 14, touchAction: 'manipulation' }}>{say(SAY, 'chestReveal.claimNext', { count: n })}</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const secondaryBtn = {
  minHeight: 44, padding: '0 16px', borderRadius: 10, cursor: 'pointer', touchAction: 'manipulation',
  background: COL.raised, color: COL.text2, border: `1px solid ${COL.borderStrong}`,
  fontFamily: 'inherit', fontSize: 14, fontWeight: 700,
};
