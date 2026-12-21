/* v2.3.7431: spend one shard from the bag, only after an explicit choice.
   The three slots are independent of the weapon in hand. The server owns
   the item, the count and the effect. An answer never edits a local weapon. */
import React, { useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WindowShell, useShellMode } from '@/ui/kit/WindowShell.jsx';
import { shellSize } from '@/game/shellLayout.js';
import { applyWeaponShard, canUseWeaponShard, canUseShardLesson, weaponShardReady, weaponGemBus, weaponGemReasonText, WEAPON_GEM_WAIT_MS } from '@/game/weaponGem.js';
import { shardByKey, shardIconPath, shardWeaponElement, SHARD_GEM_ELEMENT, shardCrackChance } from '@/data/shards.js';
import { gemElementName } from '@/data/gems.js';
import { weaponGemEffect, weaponGemBeats } from '@/data/weaponGems.js';
import { weaponDisplayName, wpnIconSrc } from '../sheet/equipModel.js';
import { kindWord } from '@/game/itemInspect.js';
import { COL } from './common.js';
import { say } from '@/game/say.js';
import { SAY } from '@/data/say/itemDetail.js';

const slots = [['weapon', 'sword'], ['rangedWeapon', 'bow'], ['staffWeapon', 'staff']];
const same = (w, pick) => weaponShardReady(w) && w.gid === pick.gid;

/** v2.3.5097: the two Blacksmith layouts share this entrance. Keep the
    confirmation open until dismissed even after the worker spent the credit. */
export function FirstShardLesson({ S }) {
  const [open, setOpen] = useState(false);
  const stateRef = useRef(S);
  stateRef.current = S;
  if (!open && !canUseShardLesson(S)) return null;
  return <>
    <button type="button" data-shard-lesson="" className="bt-chisel bt-chisel--brass"
      style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 44, marginBottom: 8 }}
      onClick={() => setOpen(true)}>
      <img src={shardIconPath('shard_verdant')} alt="" width={30} height={30} />
      {say(SAY, 'itemDetail.shardLesson')}
    </button>
    {open && createPortal(<ShardWeaponPicker stateRef={stateRef} itemKey="shard_verdant" lesson
      onClose={() => setOpen(false)} />, document.body)}
  </>;
}

export function ShardWeaponPicker({ stateRef, itemKey, onClose, lesson = false }) {
  const { mode, w, h } = useShellMode(true, false);
  const size = shellSize(mode, w, h, 342);
  const [pick, setPick] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [, redraw] = useReducer(n => n + 1, 0);
  const sent = useRef(null);
  const shell = useRef(null);
  useEffect(() => { shell.current?.focus({ preventScroll: true }); }, []);
  const land = lesson ? 'lesson' : itemKey.slice(6);
  const shard = shardByKey(itemKey);
  const element = shardWeaponElement(itemKey.slice(6));
  const S = stateRef?.current;
  const R = S?.rpg;
  const count = lesson ? Number(canUseShardLesson(S)) : R?.inventory?.[itemKey] || 0;
  const caps = S?._serverCaps || {};
  const pending = weaponGemBus.pending();

  useEffect(() => weaponGemBus.subscribe(() => {
    const ask = sent.current;
    const answer = weaponGemBus.get();
    if (ask && answer && answer !== ask.previous && answer.shard === land && answer.slot === ask.slot && answer.gid === ask.gid) {
      sent.current = null;
      if (answer.ok) {
        setDone(true);
        setError('');
      } else {
        setPick(null);
        setError(weaponGemReasonText(answer.reason));
      }
    }
    redraw();
  }), [land]);
  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => {
      if (sent.current) setError(say(SAY, 'itemDetail.shardTimeout'));
      redraw();
    }, Math.max(0, pending.at + WEAPON_GEM_WAIT_MS - Date.now()) + 50);
    return () => clearTimeout(timer);
  }, [pending]);

  if (!element || !shard) return null;
  const weak = caps.elemup && weaponGemBeats(element);
  const problem = !canUseWeaponShard(S) ? say(SAY, 'itemDetail.shardUnavailable')
    : count < 1 ? weaponGemReasonText('no_shard')
      : pick && !same(R?.[pick.slot], pick) ? weaponGemReasonText('changed') : '';
  const busy = !!pending || !!sent.current;
  function confirm() {
    if (done || !pick || sent.current || weaponGemBus.pending()) return;
    const live = stateRef.current;
    if (!same(live?.rpg?.[pick.slot], pick)) {
      setPick(null);
      setError(weaponGemReasonText('changed'));
      return;
    }
    if (!canUseWeaponShard(live) || (lesson ? !canUseShardLesson(live) : !(live.rpg.inventory?.[itemKey] > 0))) { redraw(); return; }
    sent.current = { slot: pick.slot, gid: pick.gid, previous: weaponGemBus.get() };
    if (!applyWeaponShard(live, pick.slot, land)) {
      sent.current = null;
      setError(say(SAY, 'itemDetail.shardUnavailable'));
    }
  }
  const info = <>
    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <img src={shardIconPath(itemKey)} alt="" draggable={false} width={46} height={46} />
      <div><b style={{ color: shard.color, fontSize: 16 }}>{say(SAY, 'itemDetail.shardEffect', { element: gemElementName(element) })}</b>
        <div>{weaponGemEffect(element, !!caps.monsterhold, caps)}</div></div>
    </div>
    {weak && <div style={{ padding: '7px 10px', background: COL.well, borderRadius: 7 }}>
      <b style={{ color: COL.focus }}>{say(SAY, 'itemDetail.shardDamage')}</b>
      <div>{say(SAY, 'itemDetail.shardWeak', { element: gemElementName(weak) })}</div>
    </div>}
    {!done && <div style={{ color: COL.text2 }}>
      <b style={{ color: COL.text }}>{lesson ? say(SAY, 'itemDetail.lessonCost') : say(SAY, 'itemDetail.shardCost', { count })}</b>
      <div>{say(SAY, lesson ? 'itemDetail.lessonSpent' : 'itemDetail.shardSpent')}</div>
      {caps.shardcrack && SHARD_GEM_ELEMENT[land] && <div style={{ marginTop: 5 }}>
        {say(SAY, 'itemDetail.shardAlternative', { chance: shardCrackChance(R?.lifeSkills?.gemCutting?.level), element: gemElementName(element) })}
      </div>}
    </div>}
  </>;
  const choices = done ? (
    <strong role="status" data-shard-applied={pick.slot} style={{ color: '#90E4B3' }}>
      {say(SAY, 'itemDetail.shardApplied', { weapon: pick.name, element: gemElementName(element) })}
    </strong>
  ) : <>
    <strong>{say(SAY, 'itemDetail.shardChoose')}</strong>
    {slots.map(([slot, kind]) => {
      const weapon = R?.[slot];
      const allowed = weaponShardReady(weapon);
      const selected = pick?.slot === slot && same(weapon, pick);
      const name = weapon ? weaponDisplayName(weapon) : kindWord(kind);
      const reason = !weapon ? say(SAY, 'itemDetail.shardEmpty') : allowed ? say(SAY, 'itemDetail.shardReady')
        : !weapon.element1 && !weapon.element2 ? say(SAY, 'itemDetail.shardSync')
        : say(SAY, caps.gemExtract ? 'itemDetail.shardFull' : 'itemDetail.shardAlready', { element: gemElementName(weapon.element1 || weapon.element2) });
      const gid = weapon?.gid || null;
      return <button key={slot} type="button" data-shard-slot={slot} aria-pressed={selected}
        disabled={busy || !allowed || count < 1 || !canUseWeaponShard(S)}
        onClick={() => { setPick({ slot, gid, name, kind }); setError(''); }}
        style={{ display: 'flex', gap: 9, alignItems: 'center', textAlign: 'left', font: 'inherit',
          minHeight: 48, padding: '4px 9px', borderRadius: 7, cursor: allowed ? 'pointer' : 'default',
          color: allowed ? COL.text : COL.text2, background: selected ? COL.accentFill : COL.wellSoft,
          border: '1px solid ' + (selected ? COL.focus : allowed ? COL.borderStrong : COL.border) }}>
        <img src={wpnIconSrc(R, weapon || { type: kind })} alt="" draggable={false} width={34} height={34}
          style={{ objectFit: 'contain', opacity: allowed ? 1 : 0.45 }} />
        <span style={{ flex: 1, minWidth: 0 }}><b>{name}</b>
          <span style={{ display: 'block', color: selected ? COL.focus : COL.text2, fontSize: 12 }}>{reason}</span></span>
        {selected && <b aria-hidden="true" style={{ color: COL.focus }}>✓</b>}
      </button>;
    })}
    {(error || problem) && <div role="alert" style={{ color: '#FFB4A8' }}>{error || problem}</div>}
  </>;
  const foot = <>
    {!done && !sent.current && <button type="button" className="bt-chisel" onClick={onClose}>{say(SAY, 'itemDetail.shardCancel')}</button>}
    {done || (sent.current && !pending) ?
      <button type="button" className="bt-chisel" style={{ flex: 1 }} onClick={onClose}>{say(SAY, 'itemDetail.shardDone')}</button> :
      <button type="button" className="bt-chisel bt-chisel--brass" data-shard-confirm="" style={{ flex: 1 }}
        disabled={busy || !!problem || !pick} onClick={confirm}>
        {busy ? say(SAY, 'itemDetail.shardPending') : pick ? say(SAY, 'itemDetail.shardOn', { weapon: kindWord(pick.kind) }) : say(SAY, 'itemDetail.applyShard')}
      </button>}
  </>;
  return <div className="bt-noselect" style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center',
    zIndex: lesson ? 9500 : 50, background: 'rgba(4,7,9,.52)', pointerEvents: 'auto' }} onClick={onClose}>
    <WindowShell mode={mode} shellRef={shell} tabIndex={-1} title={lesson ? say(SAY, 'itemDetail.shardLesson') : shard.label} onClose={onClose} data-shard-picker={land}
      onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
      a={info} b={choices} foot={foot}
      style={{ position: 'relative', width: size.w, maxHeight: size.maxH, background: COL.bgStrong, color: COL.text,
        border: '1px solid ' + COL.borderStrong, borderRadius: 12, fontFamily: 'Source Sans 3, sans-serif',
        boxShadow: '0 14px 30px rgba(4,7,9,.38)', fontSize: 13, lineHeight: 1.3 }} />
  </div>;
}
