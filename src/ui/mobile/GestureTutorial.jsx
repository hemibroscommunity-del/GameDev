/* ═══ v2.3.7386: BRIEF SKIPPABLE GESTURE COMBAT TUTORIAL ═══
 * Triggered once right after accepting Mayor Bro's first quest (tut_1),
 * and re-openable anytime from Settings. Four concise cards covering the
 * gesture-only mobile combat controls, with a prominent Skip button on
 * every step so experienced players can dismiss in one tap.
 * Mounted lazily via lazyBusPanel in GameApp.jsx (z-index 9310). */
import React, { useEffect, useState } from 'react';
import { gestureTutorialBus } from './gestureTutorialBus.js';
import { BT_AUDIO } from '@/data/index.js';
import { SAY } from '@/data/say/gestureTutorial.js';
import { say } from '@/game/say.js';

const COL = {
  dim:      'rgba(4,9,12,0.58)',
  card:     '#1E2E34',
  well:     '#111E23',
  border:   'rgba(229,237,233,0.20)',
  accent:   '#D8AA58',
  text:     '#F4F0E7',
  text2:    '#C9D3D0',
  muted:    '#8D9B98',
  btnSurf:  '#293B41',
  goldText: '#172126',
  goldBg:   'linear-gradient(180deg,#E2B765,#D2A14D)',
  goldEdge: '#EAC675',
};

const CARDS = [
  { id: 'move',   icon: '⇄', get title() { return say(SAY, 'gestureTutorial.moveTitle'); },   get body() { return say(SAY, 'gestureTutorial.moveBody'); } },
  { id: 'attack', icon: '⚔', get title() { return say(SAY, 'gestureTutorial.attackTitle'); }, get body() { return say(SAY, 'gestureTutorial.attackBody'); } },
  { id: 'shield', icon: '🛡', get title() { return say(SAY, 'gestureTutorial.shieldTitle'); }, get body() { return say(SAY, 'gestureTutorial.shieldBody'); } },
  { id: 'jump',   icon: '⤴', get title() { return say(SAY, 'gestureTutorial.jumpTitle'); },   get body() { return say(SAY, 'gestureTutorial.jumpBody'); } },
];

export const GESTURE_TUTORIAL_COUNT = CARDS.length;

export const GestureTutorial = () => {
  const [, bump] = useState(0);
  const [step, setStep] = useState(0);
  useEffect(() => gestureTutorialBus.subscribe(() => bump((v) => (v + 1) % 1e9)), []);
  const open = gestureTutorialBus.isOpen();
  useEffect(() => { if (open) setStep(0); }, [open]);

  if (!open) return null;

  const total = CARDS.length;
  const idx = Math.max(0, Math.min(step, total - 1));
  const cur = CARDS[idx];
  const isFirst = idx === 0;
  const isLast = idx === total - 1;

  const close = () => {
    try { BT_AUDIO.uiTick('ui-close', 0.5); } catch (_e) {}
    gestureTutorialBus.close();
  };

  const btnBase = {
    minHeight: 44,
    padding: '0 14px',
    borderRadius: 10,
    fontSize: 13,
    fontWeight: 700,
    fontFamily: 'Source Sans 3, system-ui, sans-serif',
    cursor: 'pointer',
    touchAction: 'manipulation',
  };

  return (
    <div
      data-gesture-tut=""
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9310,
        background: COL.dim,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
        fontFamily: 'Source Sans 3, system-ui, sans-serif',
        touchAction: 'none',
        pointerEvents: 'auto',
      }}
    >
      <div
        data-gesture-tut-card={cur.id}
        style={{
          position: 'relative',
          width: 'min(92vw, 356px)',
          background: COL.card,
          border: `1px solid ${COL.border}`,
          borderRadius: 16,
          padding: '18px 18px 16px',
          color: COL.text,
          boxShadow: '0 18px 42px rgba(3,8,10,0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{
            fontSize: 11, fontWeight: 800, color: COL.accent,
            letterSpacing: '0.14em', textTransform: 'uppercase',
          }}>{say(SAY, 'gestureTutorial.kicker')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              data-gesture-tut-skip=""
              onClick={(e) => { e.stopPropagation(); close(); }}
              style={{
                minHeight: 36, padding: '0 12px', borderRadius: 8,
                background: COL.well, border: `1px solid ${COL.border}`,
                color: COL.text2, fontSize: 12, fontWeight: 700,
                fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation',
              }}
            >{say(SAY, 'gestureTutorial.skip')}</button>
            <button
              type="button"
              data-gesture-tut-close=""
              data-esc=""
              aria-label={say(SAY, 'gestureTutorial.close')}
              onClick={(e) => { e.stopPropagation(); close(); }}
              style={{
                width: 36, height: 36, background: 'transparent', border: 'none',
                color: COL.muted, fontSize: 15, fontFamily: 'inherit',
                cursor: 'pointer', touchAction: 'manipulation',
              }}
            >✕</button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <div aria-hidden="true" style={{
            width: 38, height: 38, borderRadius: 10, flexShrink: 0,
            background: COL.well, border: '1px solid rgba(216,170,88,0.35)',
            display: 'grid', placeItems: 'center', fontSize: 18, color: COL.accent,
          }}>{cur.icon}</div>
          <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2, color: COL.text }}>{cur.title}</div>
        </div>

        <div style={{ fontSize: 13.5, color: COL.text2, marginTop: 10, lineHeight: 1.48 }}>
          {cur.body}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 14 }}>
          {CARDS.map((c, i) => (
            <span key={c.id} style={{
              width: i === idx ? 18 : 6, height: 6, borderRadius: 999,
              background: i === idx ? COL.accent : 'rgba(229,237,233,0.18)',
              transition: 'width 140ms ease',
            }} />
          ))}
          <span style={{ marginLeft: 'auto', fontSize: 11, color: COL.muted, fontVariantNumeric: 'tabular-nums' }}>
            {say(SAY, 'gestureTutorial.stepOf', { step: idx + 1, total })}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
          {!isFirst && (
            <button
              type="button"
              data-gesture-tut-back=""
              onClick={(e) => { e.stopPropagation(); setStep((s) => Math.max(0, s - 1)); }}
              style={{
                ...btnBase,
                background: COL.btnSurf,
                border: `1px solid ${COL.border}`,
                color: COL.text,
              }}
            >{say(SAY, 'gestureTutorial.back')}</button>
          )}
          <button
            type="button"
            data-gesture-tut-next=""
            onClick={(e) => {
              e.stopPropagation();
              if (isLast) close();
              else setStep((s) => Math.min(total - 1, s + 1));
            }}
            style={{
              ...btnBase,
              flex: 1,
              background: COL.goldBg,
              border: `1px solid ${COL.goldEdge}`,
              color: COL.goldText,
            }}
          >{say(SAY, isLast ? 'gestureTutorial.done' : 'gestureTutorial.next')}</button>
        </div>
      </div>
    </div>
  );
};

export default GestureTutorial;
