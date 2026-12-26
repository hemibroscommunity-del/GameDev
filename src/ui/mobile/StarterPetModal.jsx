/* ═══ v2.3.7386: STARTER PET PICKER MODAL ═══
 * Lets each character choose any Lv 1 pet from the 8 starter elements
 * (flora, flame, water, frost, wind, stone, storm, venom).
 * Authoritatively minted by server/src/petbook.js _handlePetStarterClaim
 * and immediately set active so it follows the player and fetches loot.
 * Mounted lazily via lazyBusPanel in GameApp.jsx (z-index 9320). */
import React, { useEffect, useRef, useState } from 'react';
import { starterPetBus } from './starterPetBus.js';
import { COL } from './dash/common.js';
import { PetPortrait } from '@/ui/petPortrait.jsx';
import { STARTER_PET_KINDS, PET_KINDS, petKindName, petWardView } from '@/data/trapping.js';
import { landLook } from '@/data/wheelLands.js';
import { starterPetAvailable, sendPetStarterClaim } from '@/game/petBook.js';
import { BT_AUDIO } from '@/data/index.js';
import { SAY } from '@/data/say/starterPet.js';
import { say } from '@/game/say.js';

function elementLabel(el) {
  switch (el) {
    case 'flora': return say(SAY, 'starterPet.elFlora');
    case 'flame': return say(SAY, 'starterPet.elFlame');
    case 'water': return say(SAY, 'starterPet.elWater');
    case 'frost': return say(SAY, 'starterPet.elFrost');
    case 'wind':  return say(SAY, 'starterPet.elWind');
    case 'stone': return say(SAY, 'starterPet.elStone');
    case 'storm': return say(SAY, 'starterPet.elStorm');
    case 'venom': return say(SAY, 'starterPet.elVenom');
    default: return '';
  }
}

export const StarterPetModal = () => {
  const [, bump] = useState(0);
  const [selected, setSelected] = useState(STARTER_PET_KINDS[0]);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const busySince = useRef(0);

  useEffect(() => starterPetBus.subscribe(() => bump((v) => (v + 1) % 1e9)), []);
  const open = starterPetBus.isOpen();

  useEffect(() => {
    if (!open) { setBusy(false); setErrMsg(''); busySince.current = 0; return undefined; }
    setBusy(false);
    setErrMsg('');
    busySince.current = 0;
    const id = setInterval(() => {
      const S = starterPetBus.state();
      if (S && S._petBook && S._petBook.starterClaimed === true) {
        setBusy(false);
        setErrMsg('');
        busySince.current = 0;
        starterPetBus.close();
      } else if (busySince.current && (
        (S && S._petBook && S._petBook.lastError && S._petBook.at >= busySince.current)
        || Date.now() - busySince.current > 5000
      )) {
        setBusy(false);
        setErrMsg(say(SAY, 'starterPet.retry'));
        busySince.current = 0;
      } else {
        bump((v) => (v + 1) % 1e9);
      }
    }, 200);
    return () => clearInterval(id);
  }, [open]);

  if (!open) return null;

  const S = starterPetBus.state();
  const canClaim = starterPetAvailable(S);
  const pickedInfo = selected && PET_KINDS[selected] ? PET_KINDS[selected] : null;
  const pickedName = selected ? petKindName(selected, 1) : '';
  const pickedWard = selected ? petWardView({ kind: selected, lv: 1, stage: 1 }, 1) : null;

  const close = () => {
    try { BT_AUDIO.uiTick('ui-close', 0.5); } catch (_e) {}
    starterPetBus.close();
  };

  const confirm = () => {
    if (!selected || busy || !canClaim) return;
    setErrMsg('');
    if (sendPetStarterClaim(S, selected)) {
      busySince.current = Date.now();
      setBusy(true);
    } else {
      setErrMsg(say(SAY, 'starterPet.retry'));
    }
  };

  return (
    <div
      data-starter-pet-modal=""
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9320,
        background: 'rgba(4,9,12,0.66)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '12px 12px',
        fontFamily: 'Source Sans 3, system-ui, sans-serif',
        touchAction: 'none',
        pointerEvents: 'auto',
      }}
    >
      <div
        data-starter-pet-card=""
        style={{
          position: 'relative',
          width: 'min(95vw, 396px)',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: COL.bg,
          border: `1px solid ${COL.borderStrong}`,
          borderRadius: 16,
          padding: '14px 14px 14px',
          color: COL.text,
          boxShadow: '0 20px 48px rgba(3,8,10,0.55)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{
              fontSize: 10.5, fontWeight: 800, color: COL.accent,
              letterSpacing: '0.14em', textTransform: 'uppercase',
            }}>{say(SAY, 'starterPet.kicker')}</div>
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2, marginTop: 2 }}>
              {say(SAY, 'starterPet.title')}
            </div>
          </div>
          <button
            type="button"
            data-starter-pet-close=""
            data-esc=""
            aria-label={say(SAY, 'starterPet.close')}
            onClick={(e) => { e.stopPropagation(); close(); }}
            style={{
              width: 36, height: 36, borderRadius: 8,
              background: 'transparent', border: 'none',
              color: COL.muted, fontSize: 15, fontFamily: 'inherit',
              cursor: 'pointer', touchAction: 'manipulation', flexShrink: 0,
            }}
          >✕</button>
        </div>

        <div style={{ fontSize: 12.5, color: COL.text2, lineHeight: 1.38, marginTop: 4 }}>
          {say(SAY, 'starterPet.subtitle')}
        </div>

        <div
          data-starter-pet-grid=""
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 6,
            marginTop: 10,
          }}
        >
          {STARTER_PET_KINDS.map((kind) => {
            const info = PET_KINDS[kind];
            const look = landLook(info.home);
            const active = selected === kind;
            const accent = (look && look.color) || COL.accent;
            return (
              <button
                key={kind}
                type="button"
                data-starter-pet-opt={kind}
                aria-pressed={active ? 'true' : 'false'}
                onClick={(e) => { e.stopPropagation(); setSelected(kind); }}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  padding: '6px 4px 6px',
                  borderRadius: 11,
                  background: active ? COL.accentFill : COL.wellSoft,
                  border: active ? `2px solid ${COL.focus}` : `1px solid ${COL.border}`,
                  borderTop: `3px solid ${accent}`,
                  color: COL.text,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                  minWidth: 0,
                }}
              >
                <div style={{ width: 46, height: 46, display: 'grid', placeItems: 'center' }}>
                  <PetPortrait pet={{ kind, stage: 1 }} size={44} />
                </div>
                <div style={{
                  fontSize: 11.5, fontWeight: 800, lineHeight: 1.15, marginTop: 2,
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%',
                }}>{petKindName(kind, 1)}</div>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3,
                  marginTop: 2, fontSize: 10, fontWeight: 700, color: COL.text2,
                }}>
                  {look && look.icon ? (
                    <img src={look.icon} alt="" draggable={false} style={{ width: 12, height: 12, flexShrink: 0 }} />
                  ) : null}
                  <span>{elementLabel(info.el)}</span>
                </div>
              </button>
            );
          })}
        </div>

        {pickedInfo && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            marginTop: 10, padding: '8px 10px',
            background: COL.well, borderRadius: 11,
            border: `1px solid ${COL.border}`,
          }}>
            <div style={{
              width: 44, height: 44, borderRadius: 9, background: COL.slot,
              display: 'grid', placeItems: 'center', flexShrink: 0,
            }}>
              <PetPortrait pet={{ kind: selected, stage: 1 }} size={40} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, fontWeight: 800 }}>{pickedName}</span>
                <span style={{
                  padding: '1px 6px', borderRadius: 999, fontSize: 10.5, fontWeight: 800,
                  background: COL.accentFill, color: COL.accent,
                }}>{say(SAY, 'starterPet.levelBadge')}</span>
                <span style={{ fontSize: 11, color: COL.text2 }}>{elementLabel(pickedInfo.el)}</span>
              </div>
              <div style={{ fontSize: 11.5, color: '#7EE0A8', marginTop: 2 }}>
                {pickedWard ? pickedWard.words : ''}
              </div>
              <div style={{ fontSize: 11, color: COL.muted, marginTop: 1 }}>
                {say(SAY, 'starterPet.fetchNote')}
              </div>
            </div>
          </div>
        )}

        {errMsg ? (
          <div data-starter-pet-err="" style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#F08C86', textAlign: 'center' }}>
            {errMsg}
          </div>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <button
            type="button"
            data-starter-pet-later=""
            onClick={(e) => { e.stopPropagation(); close(); }}
            style={{
              minHeight: 44, padding: '0 14px', borderRadius: 10,
              background: COL.raised, border: `1px solid ${COL.borderStrong}`,
              color: COL.text2, fontSize: 13, fontWeight: 700,
              fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation',
            }}
          >{say(SAY, 'starterPet.later')}</button>
          <button
            type="button"
            data-starter-pet-confirm=""
            disabled={!selected || busy || !canClaim}
            onClick={(e) => { e.stopPropagation(); confirm(); }}
            style={{
              minHeight: 44, flex: 1, padding: '0 14px', borderRadius: 10,
              background: selected && canClaim && !busy ? 'linear-gradient(180deg,#E2B765,#D2A14D)' : '#1A292F',
              border: selected && canClaim && !busy ? '1px solid #EAC675' : `1px solid ${COL.border}`,
              color: selected && canClaim && !busy ? COL.onAccent : COL.muted,
              fontSize: 14, fontWeight: 800,
              fontFamily: 'inherit', cursor: selected && canClaim && !busy ? 'pointer' : 'default',
              touchAction: 'manipulation',
            }}
          >{busy ? say(SAY, 'starterPet.claiming') : (pickedName ? say(SAY, 'starterPet.pick', { name: pickedName }) : say(SAY, 'starterPet.pickEmpty'))}</button>
        </div>
      </div>
    </div>
  );
};

export default StarterPetModal;
