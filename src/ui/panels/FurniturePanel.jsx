// v2.3.7471. The room, ownership, designs and quote arrive in farm_state.
// The preview is local. Placing anything waits for a fresh worker echo.
import React from 'react';
import { say } from '../../game/say.js';
import { SAY } from '../../data/say/farmhouse.js';
import { farmBus } from '../mobile/farmBus.js';
import { Cottage, Piece } from './FarmhouseArt.jsx';
import './Farmhouse.css';

const names = {
  stool: say(SAY, 'farmhouse.stool'),
  table: say(SAY, 'farmhouse.table'),
  fern: say(SAY, 'farmhouse.fern'),
  bed: say(SAY, 'farmhouse.bed'),
  shelf: say(SAY, 'farmhouse.shelf'),
  clock: say(SAY, 'farmhouse.clock'),
};
const timberNames = {
  wood_pine_log: say(SAY, 'farmhouse.pine'),
  wood_softwood: say(SAY, 'farmhouse.softwood'),
  wood_hardwood: say(SAY, 'farmhouse.hardwood'),
  wood_cedar_wood: say(SAY, 'farmhouse.cedar'),
  wood_maple_wood: say(SAY, 'farmhouse.maple'),
};
const places = [say(SAY, 'farmhouse.place0'), say(SAY, 'farmhouse.place1'), say(SAY, 'farmhouse.place2'), say(SAY, 'farmhouse.place3'), say(SAY, 'farmhouse.place4'), say(SAY, 'farmhouse.place5')];
const errors = {
  wood: say(SAY, 'farmhouse.errWood'),
  occupied: say(SAY, 'farmhouse.errOccupied'),
  fight: say(SAY, 'farmhouse.errFight'),
  home: say(SAY, 'farmhouse.errHome'),
  design: say(SAY, 'farmhouse.errDesign'),
  dead: say(SAY, 'farmhouse.errDead'),
  newer: say(SAY, 'farmhouse.errNewer'),
  timeout: say(SAY, 'farmhouse.errTimeout'),
  offline: say(SAY, 'farmhouse.offline'),
  off: say(SAY, 'farmhouse.errOff'),
};

export function FurniturePanel({ stateRef, rpgState, setShowFurniture }) {
  React.useSyncExternalStore(farmBus.subscribe, farmBus.getSnapshot);
  const S = stateRef.current;
  const count = S?._serverCaps?.furnish;
  const open = S?._serverCaps?.farm && count >= 1;
  const pending = !!farmBus.pending;
  const [requested, setRequested] = React.useState(false);
  const [selected, select] = React.useState(null);
  const [target, aim] = React.useState(null);
  const [timber, setTimber] = React.useState('wood_pine_log');
  const [replyTo, setReplyTo] = React.useState(null);
  React.useEffect(() => {
    if (!open || requested || pending) return;
    farmBus.open(S);
    setRequested(true);
  }, [S, requested, pending, open]);

  const close = () => setShowFurniture(false);
  const last = farmBus.last;
  const house = open && requested && farmBus.pending?.op !== 'open' && farmBus.house;
  const error = last?.err && (errors[last.err] || say(SAY, 'farmhouse.errGeneric'));
  function room() {
    if (!house) return <div className="fh-loading" role="status">
      {pending || (open && !requested) ? say(SAY, 'farmhouse.opening') : error || errors.off}
      {open && !pending && requested && <button type="button" onClick={() => setRequested(false)}>{say(SAY, 'farmhouse.retry')}</button>}
    </div>;
    const { slots, timber: woods } = house;
    const designs = house.designs.slice(0, count);
    const first = slots.indexOf(null);
    const choice = designs.find(d => d.id === selected) || designs.find(d => !slots.includes(d.id)) || designs[0];
    const source = slots.indexOf(choice.id);
    const owned = source !== -1;
    const slot = target ?? (owned ? source : first);
    const swap = owned && slot !== source && !!slots[slot];
    const inv = rpgState?.inventory;
    const have = k => Math.max(0, Math.floor(Number(inv?.[k]) || 0));
    const ready = !pending && slot >= 0 && (owned ? slot !== source : !slots[slot] && have(timber) >= choice.cost);
    const choose = id => {
      const own = slots.indexOf(id);
      select(id);
      aim(own !== -1 ? own : slot >= 0 && !slots[slot] ? slot : first);
      setReplyTo(null);
    };
    function pick(i) {
      if (!owned && slots[i]) choose(slots[i]);
      else { aim(i); setReplyTo(null); }
    }
    function confirm() {
      if (!ready) return;
      const sent = farmBus.furnish(S, choice.id, slot, owned ? null : timber);
      if (sent) { select(choice.id); aim(slot); }
      setReplyTo(sent ? choice.id : 'offline');
    }
    const said = replyTo === 'offline' ? say(SAY, 'farmhouse.offline') : replyTo && !pending &&
      (error || (last?.did?.piece === replyTo && last.did.n && (last.did.op === 'furnish' ? say(SAY, 'farmhouse.buildDone') : say(SAY, 'farmhouse.saved'))));
    const tip = owned
      ? slot === source ? say(SAY, 'farmhouse.moveTip') : say(SAY, 'farmhouse.swapTip')
      : have(timber) < choice.cost ? say(SAY, 'farmhouse.short') : say(SAY, 'farmhouse.tip');
    return <>
      <div className="fh-scene">
        <Cottage/>
        {slots.map((item,i) => {
          const id = i === slot ? choice.id : i === source ? slots[slot] : item;
          const preview = item !== id;
          return <button key={i} type="button" className="fh-place" disabled={pending}
            aria-label={places[i] + ' · ' + (names[item] || say(SAY, 'farmhouse.empty'))}
            aria-pressed={i === slot} onClick={() => pick(i)}
            style={{ left: (20 + 30*(i%3))+'%', top: (i<3 ? 43 : 78)+'%' }}>
            {id ? <span className={preview ? 'fh-ghost' : ''}><Piece id={id}/></span> : <b aria-hidden="true">+</b>}
          </button>;
        })}
      </div>
      <div className="fh-notice" aria-live="polite">{said || (pending ? say(SAY, 'farmhouse.saving') : tip)}</div>
      <div className="fh-recipes">
        {designs.map(d => <button type="button" key={d.id} disabled={pending}
          onClick={() => choose(d.id)} aria-pressed={choice.id === d.id}>
          <Piece id={d.id}/><span>{names[d.id]}<small>{slots.includes(d.id) ? say(SAY, 'farmhouse.placed') : say(SAY, 'farmhouse.price', { n: d.cost })}</small></span>
        </button>)}
      </div>
      <div className="fh-bottom">
        {owned ? <div><strong>{names[choice.id]}</strong><small>{places[slot]}</small></div>
          : <select aria-label={say(SAY, 'farmhouse.chooseWood')} value={timber} disabled={pending}
              onChange={e => { setTimber(e.target.value); setReplyTo(null); }}>
              {woods.map(w => <option key={w} value={w}>{say(SAY, 'farmhouse.held', { name: timberNames[w], n: have(w) })}</option>)}
            </select>}
        <button type="button" disabled={!ready} onClick={confirm}>
          {owned ? swap ? say(SAY, 'farmhouse.swap') : say(SAY, 'farmhouse.move') : say(SAY, 'farmhouse.build', { n: choice.cost })}
        </button>
      </div>
    </>;
  }

  return <div className="bt-inspect" onClick={close}>
    <section className="bt-inspect-card bt-farmhouse" role="dialog" aria-modal="true" aria-label={say(SAY, 'farmhouse.title')}
      onClick={e => e.stopPropagation()}>
      <header>{say(SAY, 'farmhouse.title')} {house && <small>{say(SAY, 'farmhouse.progress', { n: house.slots.filter(Boolean).length, total: house.slots.length })}</small>}</header>
      <button type="button" className="bt-inspect-close" aria-label={say(SAY, 'farmhouse.close')} onClick={close}>×</button>
      {room()}
    </section>
  </div>;
}
