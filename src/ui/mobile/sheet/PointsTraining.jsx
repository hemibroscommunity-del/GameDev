/* v2.3.7242: four tabs, two rows and a fixed action bar. The optional
   fight replaces only those two rows. Only Apply sends allocations. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SAY } from '@/data/say/pointsTraining.js';
import { SAY as HERO } from '@/data/say/heroExpanded.js';
import { say } from '@/game/say.js';
import { act } from '@/game/actions.js';
import {
  PROG3, prog3ActiveCat, prog3AtkMeta, prog3BodyMeta, prog3CharLevel, prog3FreeBy,
  prog3PoolAny, prog3PoolBy, prog3SharedSpendCat, prog3SkillLevel, prog3StatCap,
} from '@/data/prog3.js';
import { getActiveWeapon, weaponForCat } from '@/data/gameSystems.js';
import { firstPointTab, planPoints, pointCount, pointSource, removePoint, samePlan } from '@/game/pointDraft.js';
import { pointsTipCalm, pointsWaiting } from '@/game/pointsTips.js';
import { showPointsReset, requestPointsReset, POINTS_RESET_CONFIRM_MS } from '@/game/pointsReset.js';
import { slimeDamagePreview } from './statSim.js';
import { POINTS_ICONS } from './statWindow.jsx';
import { previewStatPoint } from './statPreview.js';
import { StatDemo } from './StatDemo.jsx';
import './pointsTraining.css';

export const pointNames = {
  sword: say(SAY, 'pointsTraining.sword'), bow: say(SAY, 'pointsTraining.bow'),
  staff: say(SAY, 'pointsTraining.staff'), shared: say(SAY, 'pointsTraining.body'),
  any: say(SAY, 'pointsTraining.any'),
};

function title(st) {
  if (st.key === 'luck') return say(SAY, 'pointsTraining.chance');
  if (st.key === 'move') return say(SAY, 'pointsTraining.move');
  return st.label;
}
const icon = src => <img src={src} alt="" draggable={false} />;
const number = n => Number(n.toFixed(2)).toLocaleString('en-US', { maximumFractionDigits: 2 });
const percent = n => number(n * 100) + '%';

function shortName(st) {
  if (st.key === 'move') return say(SAY, 'pointsTraining.step');
  if (st.key === 'stam') return say(SAY, 'pointsTraining.stam');
  if (['hp', 'def', 'mana'].includes(st.key)) return st.short;
  return st.label;
}

function metric(st) {
  switch (st.key) {
    case 'dmg': return say(SAY, 'pointsTraining.power');
    case 'aspd': return say(SAY, 'pointsTraining.attack');
    case 'dodge': return say(SAY, 'pointsTraining.dodge');
    case 'elem': return say(SAY, 'pointsTraining.elem');
    case 'eres': return say(SAY, 'pointsTraining.resist');
    case 'def': return say(SAY, 'pointsTraining.cut');
    default: return title(st);
  }
}

/* v2.3.7242: if the next defence point doesn't cross the slime's
   rounding threshold, keep the real percentage gain in the footer. */
function effectFor(st, preview, hit) {
  if (!preview) return null;
  const fmt = preview.pool ? Math.round : st.pct ? percent : number;
  const damage = hit && hit[0] !== hit[1];
  const values = damage ? hit : [fmt(preview.statNow), fmt(preview.statAfter)];
  return { label: damage ? say(SAY, 'pointsTraining.taken') : metric(st),
    now: String(values[0]), after: preview.capped ? null : String(values[1]) };
}

function StatChange({ effect }) {
  if (!effect) return null;
  const length = effect.now.length + (effect.after?.length || 0);
  return <span className="pt-change" data-length={length > 12 ? 'xl' : length > 9 ? 'lg' : length > 6 ? 'md' : 'sm'}>
    {effect.now}{effect.after != null && <><span>→</span><strong>{effect.after}</strong></>}
  </span>;
}

function Wallet({ before, only, flex, initialFlex }) {
  /* Keep both starting balances visible until Apply. Spending the last
     gold point on Body must never turn the remaining silver points gold. */
  if (initialFlex && before > initialFlex) return <b className="pt-split">
    <span>{only}</span><span>✦{flex}</span>
  </b>;
  const after = only + flex;
  const changed = before !== after;
  const showPair = changed && before < 10;
  return <b className="pt-wallet" data-flex={initialFlex > 0} data-count={showPair ? 3 : String(after).length}
    data-empty={!before}>{initialFlex > 0 && <i aria-hidden="true">✦</i>}
    <span>{showPair ? before + '→' + after : after}</span>
  </b>;
}

function PointTab({ tab, R, left, bodyFunds, active, onClick, planned }) {
  const w = pointNames[tab];
  if (tab === 'shared') return <button type="button" data-point-tab={tab} data-prog3-lane={tab}
    aria-pressed={active} aria-label={say(SAY, 'pointsTraining.bodyAvailable', { n: bodyFunds })}
    data-planned={planned} data-ready={bodyFunds > 0} onClick={onClick} className="pt-tab pt-body">
    {icon(POINTS_ICONS.shared)}
    <strong>{w}</strong>
    <b className="pt-wallet" data-empty={!bodyFunds} data-count={String(bodyFunds).length}
      data-body-available={bodyFunds}>{bodyFunds}</b>
    <small>{say(SAY, 'pointsTraining.every')}</small>
  </button>;
  const only = prog3PoolBy(left, tab);
  const flex = prog3FreeBy(left, tab);
  const initialFlex = prog3FreeBy(R, tab);
  const before = prog3PoolBy(R, tab) + initialFlex;
  const sub = say(SAY, 'pointsTraining.level', { n: prog3SkillLevel(R, tab) });
  const detail = only && flex ? say(SAY, 'pointsTraining.both', { n: only, f: flex })
    : say(SAY, flex ? 'pointsTraining.flexCount' : 'pointsTraining.sourceCount', { n: only + flex, w });
  return <button type="button" data-point-tab={tab} data-prog3-lane={tab}
    aria-pressed={active} aria-label={[w, sub, detail].join(', ')}
    data-planned={planned} data-wide={before >= 100 || (initialFlex > 0 && before > initialFlex) || (before < 10 && before !== only + flex)}
    onClick={onClick} className="pt-tab">
    {icon(POINTS_ICONS[tab])}<span><strong>{w}</strong><small>{sub}</small></span>
    <Wallet before={before} only={only} flex={flex} initialFlex={initialFlex} />
  </button>;
}

function sourceLabel(row, next) {
  const keys = row && Object.keys(row.sources);
  if (keys?.length > 1) return say(SAY, 'pointsTraining.mix');
  if (!keys && !next) return say(SAY, 'pointsTraining.none');
  const [kind, name] = keys ? keys[0].split('.') : [next.kind, next.cat || next.kind];
  return (kind === 'flex' ? '✦ ' : '') +
    say(SAY, kind === 'flex' ? 'pointsTraining.payFlex' : 'pointsTraining.cost', { w: pointNames[name] });
}

/* Use the actual fight's reference numbers, including the effects of
   equipped gear. A stat and its in-world result can have different units. */
function resultFor(st, prep, hit, preview, effect) {
  const verdict = prep.verdict2 || prep.verdict;
  const result = (unit, values) => ({ unit, values: values || [verdict.now, verdict.after] });
  if (hit && !(hit[0] === hit[1] && verdict?.after && verdict.now !== verdict.after)) return result(say(SAY, 'pointsTraining.hit'), hit);
  if (st.key === 'luck' && preview?.statNow2 != null) {
    return result(say(SAY, 'pointsTraining.extra'), [percent(preview.statNow2), percent(preview.statAfter2)]);
  }
  if (prep.kind === 'fight' && preview?.dpsNow != null) {
    return result(say(SAY, 'pointsTraining.rate'), [number(preview.dpsNow), number(preview.dpsAfter)]);
  }
  if (verdict) {
    if (prep.kind === 'defend') return result(say(SAY, 'pointsTraining.hits'));
    if (prep.kind === 'special') return result(say(SAY, 'pointsTraining.avg'));
    if (prep.kind === 'trek') return result(say(SAY, 'pointsTraining.cross'));
    if (prep.kind === 'burst') return result(say(SAY, 'pointsTraining.burst'));
    if (prep.kind === 'mana' && prep.verdict2) return result(say(SAY, 'pointsTraining.casts'));
    if (prep.kind === 'stamina') return result(say(SAY, prep.shield ? 'pointsTraining.guard' : 'pointsTraining.rolls'));
  }
  return result(shortName(st), [effect?.now, effect?.after]);
}

/* v2.3.7242: scale the whole native stage, not its individual actors.
   The scene's measured projectile paths, bars and animation frames stay
   in one coordinate space. Both lanes always use the same scale. */
function Comparison({ prep, lanes, st, count, n, hit, preview, effect, replay }) {
  const stage = useRef(null);
  const empty = !prep || prep.kind === 'empty';
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      const scale = Math.min(1, width / 312, height / 156);
      const parent = el.closest('.pt-tracks');
      parent.style.setProperty('--pt-scale', scale);
      parent.style.setProperty('--pt-span', Math.min(500, width / scale) + 'px');
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [empty]);
  if (empty) return <div className="pt-empty">{icon(st.iconSrc)}
    {prep?.note || say(SAY, 'pointsTraining.unavailable')}</div>;
  const result = resultFor(st, prep, hit, preview, effect);
  return <div className="pt-tracks" data-lanes={lanes.length}>
    {lanes.map((fight, i) => <div className="pt-track" key={i}>
      <span className="pt-phase">
        <strong>{i ? '+' + n : say(SAY, 'pointsTraining.before')}</strong>
        <small>{shortName(st)} {count + i * n}</small>
      </span>
      <div className="pt-arena" aria-hidden="true" ref={i ? null : stage}>{fight}</div>
      <span className="pt-result" data-long={String(result.values[i]).length > 4}>
        <strong>{result.values[i]}</strong><small>{result.unit}</small>
      </span>
    </div>)}
    {lanes.length === 2 && <button type="button" data-pt-replay="" aria-label={say(SAY, 'pointsTraining.replay')}
      onClick={replay}><span aria-hidden="true">↻</span></button>}
    {prep.note && <span className="pt-note">{prep.note}</span>}
  </div>;
}

function TrainingDemo({ R, st, cat, count, n, hit, preview, effect }) {
  const [replay, setReplay] = useState(0);
  const weapon = cat ? weaponForCat(R, cat) : getActiveWeapon(R);
  return <div className="pt-demo" data-points-demo="">
    <StatDemo key={[count, replay, cat, st.key].join('.')} once
      stat={st.key} iconSrc={st.iconSrc} weapon={weapon} shield={!!R.shield} rpg={R} cat={cat} n={n}
      renderComparison={(prep, lanes) => <Comparison prep={prep} lanes={lanes} st={st} count={count} n={n}
        hit={hit} preview={preview} effect={effect} replay={() => setReplay(v => v + 1)} />} />
  </div>;
}

function Rules({ S, R, canReset, back }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), POINTS_RESET_CONFIRM_MS);
    return () => clearTimeout(id);
  }, [armed]);
  const level = prog3CharLevel(R);
  return <div className="pt-sub">
    <header><b>{say(SAY, 'pointsTraining.earn')}</b>
      <button type="button" data-esc="" onClick={back}>{say(SAY, 'pointsTraining.edit')}</button></header>
    <div className="pt-rules">
      <div><i>+6</i><span><b>{say(SAY, 'pointsTraining.high')}</b> {say(SAY, 'pointsTraining.highBody')}</span></div>
      <div><i>+3</i><span><b>{say(SAY, 'pointsTraining.low')}</b> {say(SAY, 'pointsTraining.lowBody')}</span></div>
      <div><i>✦</i><span><b>{say(SAY, 'pointsTraining.flexKey')}</b> {say(SAY, 'pointsTraining.source')}</span></div>
      {prog3PoolAny(R) > 0 && <strong>{say(SAY, 'pointsTraining.anyCount', { n: prog3PoolAny(R) })}</strong>}
      <strong>{level < PROG3.LEVEL_CAP ? say(SAY, 'pointsTraining.goal', { n: level + 1 }) : say(SAY, 'pointsTraining.max')}</strong>
    </div>
    {canReset && showPointsReset(S) &&
      <button type="button" data-points-reset={armed ? 'armed' : 'idle'} onClick={() => {
        if (!armed) { setArmed(true); return; }
        setArmed(false);
        if (requestPointsReset(S)) back();
      }}>{say(HERO, armed ? 'heroExpanded.resetArmed' : 'heroExpanded.resetButton')}</button>}
  </div>;
}

/* The wire accepts one point at a time. Confirm against the live sheet,
   keep the draft out of it, and never retry unconfirmed sends automatically. */
function useApply(live, changes, plan, clear) {
  const [receipt, setReceipt] = useState(null);
  const [notice, setNotice] = useState('');
  const busy = useRef(false);
  useEffect(() => {
    if (!receipt) return;
    const finish = ok => {
      busy.current = false;
      setReceipt(null);
      setNotice(ok ? say(SAY, 'pointsTraining.saved', { n: receipt.n }) : say(SAY, 'pointsTraining.failed'));
    };
    if (receipt.rows.every(r => pointCount(live.rpg, r) >= r.before + r.n)) finish(true);
    else if (Date.now() >= receipt.until) finish(false);
  });
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  const apply = () => {
    if (!changes.length || busy.current) return;
    const ch = live?.channel;
    if (!ch || (ch.isLive && !ch.isLive())) {
      try { ch?.reconnectNow?.(); } catch { /* the next tap retries */ }
      setNotice(say(SAY, 'pointsTraining.offline'));
      return;
    }
    if (!live.rpg?.prog3 || !samePlan(plan, planPoints(live.rpg, changes))) {
      setNotice(say(SAY, 'pointsTraining.check'));
      return;
    }
    busy.current = true;
    const bodyCat = prog3SharedSpendCat(live.rpg);
    let sent = 0;
    try {
      for (const { stat, cat } of changes) {
        if (act('prog3_allocate', { stat, cat: cat || bodyCat }) === false) break;
        sent++;
      }
    } catch { /* a dropped socket may have delivered part of the draft */ }
    if (!sent) {
      busy.current = false;
      setNotice(say(SAY, 'pointsTraining.offline'));
      return;
    }
    setNotice('');
    setReceipt({ rows: plan.rows, n: changes.length, until: Date.now() + 5000 });
    clear();
  };
  return { apply, saving: !!receipt, notice, setNotice };
}

function ReviewRow({ R, row, stats, remove }) {
  const st = stats.find(s => s.key === row.stat);
  const cat = row.cat || prog3ActiveCat(R);
  const preview = previewStatPoint(R, row.stat, cat, row.n);
  const sources = Object.entries(row.sources).map(([key, n]) => {
    const [kind, name] = key.split('.');
    return say(SAY, kind === 'flex' ? 'pointsTraining.flexCount' : 'pointsTraining.sourceCount', { n, w: pointNames[name] });
  }).join(' + ');
  return <div className="pt-line" data-point-review={row.id}>
    {icon(st.iconSrc)}
    <div><b>{row.cat ? pointNames[row.cat] : pointNames.shared} · {title(st)} +{row.n}</b>
      <small>{sources}</small></div>
    <StatChange effect={effectFor(st, preview)} />
    <button type="button" onClick={remove} aria-label={say(SAY, 'pointsTraining.less')}>−</button>
  </div>;
}

/* Order only rows the connected worker actually supports. */
const BODY_ORDER = ['hp', 'def', 'dodge', 'eres', 'stam', 'mana', 'move'];
const WEAPON_ORDER = ['dmg', 'aspd', 'range', 'luck', 'special', 'elem', 'crit', 'critDmg'];
function ordered(rows, order) {
  return rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

export function PointsTraining({ R, S, requested, onClose }) {
  const anchor = useRef(null);
  const [host, setHost] = useState(null);
  const [tab, setTab] = useState(() => firstPointTab(R, requested));
  const [selected, setSelected] = useState({});
  const [view, setView] = useState('grid');
  const [changes, setChanges] = useState([]);
  const calm = pointsTipCalm(S);
  const demo = view === 'demo' && calm;
  const back = () => setView('grid');
  useLayoutEffect(() => {
    setHost(anchor.current.closest('.bt-dashboard, .bt-land-sheet') || anchor.current.parentElement);
  }, []);
  /* A first visit should teach where stats live. The fight is opt-in
     because it occupies their space, and combat always returns to them. */
  useEffect(() => {
    if (!calm && view === 'demo') setView('grid');
  }, [calm, view]);
  const weapons = ordered(prog3AtkMeta(), WEAPON_ORDER);
  const body = ordered(prog3BodyMeta(), BODY_ORDER);
  const cat = tab === 'shared' ? null : tab;
  const stats = cat ? weapons : body;
  const st = stats.find(s => s.key === selected[tab]) || stats[0];
  const target = { stat: st.key, cat };
  const count = pointCount(R, target);
  const plan = planPoints(R, changes);
  const { rows, left, costs } = plan || planPoints(R, []);
  // Body can use the same gold points as their earning weapons. Count
  // each point once in the footer, even when two tabs can spend it.
  const { shared, free, total } = pointsWaiting(left);
  const bodyFunds = shared + free + prog3PoolAny(left);
  const row = rows.find(r => r.stat === st.key && r.cat === cat);
  const n = row?.n || 0;
  const { apply, saving, notice, setNotice } = useApply(S, changes, plan, () => {
    setChanges([]);
    back();
  });
  const limit = count + n >= prog3StatCap(R, st.key);
  const source = pointSource(left, cat);
  const canAdd = !saving && !limit && !!plan && !!source;
  const held = prog3ActiveCat(R);
  /* The dashboard also refreshes while idle. Don't clone a full bag on
     every frame or run the fight simulation until Demo is requested. */
  const { preview, hit } = React.useMemo(() => ({
    preview: previewStatPoint(R, st.key, cat || held, n || 1),
    hit: st.key === 'def' && (n || !limit) ? slimeDamagePreview(R, n || 1) : null,
  }), [R, R.prog3, R.weapon, R.rangedWeapon, R.staffWeapon, R.armor, cat, held, st.key, n, count, limit]);
  const effect = effectFor(st, preview, hit);
  const needsReview = rows.length > 1 || new Set(costs).size > 1 || !row;
  const setDraft = next => {
    setNotice('');
    setChanges(next);
    if (!next.length && view === 'review') back();
  };
  const cell = s => {
    const amount = pointCount(R, { stat: s.key, cat });
    const id = tab + '.' + s.key;
    const extra = rows.find(r => r.id === id)?.n || 0;
    return <button type="button" key={id} data-prog3-row={id} aria-pressed={s === st}
      className="pt-cell" data-draft={extra > 0} onClick={() => {
        setNotice('');
        setSelected({ ...selected, [tab]: s.key });
      }}>
      <span className="pt-info">{icon(s.iconSrc)}<span>{shortName(s)}</span></span>
      <span data-pts={amount} data-large={extra > 0 && amount + extra >= 100}>
        {amount}{extra > 0 && <><span>→</span><strong>{amount + extra}</strong></>}
      </span>
    </button>;
  };
  const receipt = !plan ? say(SAY, 'pointsTraining.check') : saving ? say(SAY, 'pointsTraining.saving') : notice;
  const grid = <div className="pt-grid" data-prog3-grid="training">
    <header data-bro-popup-head="Build">
      <button type="button" className="pt-back" data-bro-popup-close="Build" data-esc={demo ? undefined : ''}
        onClick={() => changes.length ? setView('review') : onClose()} aria-label={say(SAY, 'pointsTraining.close')}>‹</button>
      {[...PROG3.SKILLS, 'shared'].map(c => <PointTab key={c} tab={c} R={R} left={left} bodyFunds={bodyFunds} active={tab === c}
        planned={rows.some(r => (r.cat || 'shared') === c)}
        onClick={() => { setTab(c); setNotice(''); back(); }} />)}
    </header>
    {demo ? <TrainingDemo R={R} st={st} cat={cat} count={count} n={n || 1} hit={hit} preview={preview} effect={effect} />
      : <div className="pt-cells" data-prog3-band={cat ? 'lane' : 'shared'} data-cols={cat && stats.length <= 6 ? 3 : 4}>
        {stats.map(cell)}
        {!cat && <button type="button" className="pt-guide" data-point-rules="" onClick={() => setView('rules')}>
          <span aria-hidden="true">?</span>{say(SAY, 'pointsTraining.guide')}
        </button>}
      </div>}
    <footer>
      <div className="pt-read" aria-live="polite">
        {receipt ? <b role="status">{receipt}</b> : <>
          <small>{effect?.label || title(st)}</small>
          <StatChange effect={effect} />
          <span className="pt-source">{limit && !n ? say(SAY, 'pointsTraining.limit') : sourceLabel(row, source)}</span>
        </>}
      </div>
      <button type="button" className="pt-play" data-point-demo-toggle="" aria-pressed={demo}
        data-pt-hide={demo ? '' : undefined} data-esc={demo ? '' : undefined}
        onClick={() => calm ? setView(demo ? 'grid' : 'demo') : setNotice(say(SAY, 'pointsTraining.combat'))}>
        <span aria-hidden="true" className={demo ? 'pt-squares' : 'pt-triangle'} />
        {say(SAY, demo ? 'pointsTraining.stats' : 'pointsTraining.demo')}
      </button>
      <button type="button" data-point-minus="" disabled={!n || saving} aria-label={say(SAY, 'pointsTraining.less')}
        onClick={() => setDraft(removePoint(changes, target))}>−</button>
      <button type="button" data-point-plus="" disabled={!canAdd}
        aria-label={say(SAY, 'pointsTraining.more')} onClick={() => setDraft([...changes, target])}>+1</button>
      <button type="button" data-point-confirm="" className="pt-apply" disabled={!changes.length || saving}
        onClick={() => needsReview ? setView('review') : apply()}>
        {changes.length ? say(SAY, needsReview ? 'pointsTraining.review' : 'pointsTraining.applyN', { n: changes.length })
          : say(SAY, 'pointsTraining.apply')}
        <small data-point-balance={total}>{say(SAY, 'pointsTraining.left', { n: total })}</small>
      </button>
    </footer>
  </div>;

  const review = <div className="pt-sub" data-point-review-page="">
    <header><b>{say(SAY, 'pointsTraining.changes')}</b>
      <button type="button" data-esc="" onClick={back}>{say(SAY, 'pointsTraining.edit')}</button></header>
    <div className="pt-list">{rows.map(r => <ReviewRow key={r.id} row={r} R={R} stats={r.cat ? weapons : body}
      remove={() => setDraft(removePoint(changes, r))} />)}</div>
    {receipt && <strong role="status">{receipt}</strong>}
    <footer>
      <button type="button" onClick={() => setDraft([])}>{say(SAY, 'pointsTraining.discard')}</button>
      <button type="button" data-pt-apply="" className="pt-apply" disabled={!plan || saving} onClick={apply}>
        {say(SAY, 'pointsTraining.applyN', { n: changes.length })}
      </button>
    </footer>
  </div>;

  return <><span hidden ref={anchor} />
    {host && createPortal(<section className="pt-dock" data-bro-popup="Build" data-point-training=""
      aria-label={say(SAY, 'pointsTraining.points')} onPointerDown={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}>
      {view === 'rules' ? <Rules S={S} R={R} canReset={!changes.length && !saving} back={back} />
        : view === 'review' ? review : grid}
    </section>, host)}
  </>;
}
