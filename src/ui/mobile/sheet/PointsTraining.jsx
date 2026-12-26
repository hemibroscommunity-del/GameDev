/* v2.3.6996: pick a category, then a stat, then see what a point does.
   Back preserves choices. Only the final Save sends allocations. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SAY } from '@/data/say/pointsTraining.js';
import { SAY as HERO } from '@/data/say/heroExpanded.js';
import { say } from '@/game/say.js';
import { act } from '@/game/actions.js';
import {
  PROG3, prog3ActiveCat, prog3AtkMeta, prog3BodyMeta, prog3CharLevel, prog3FreeBy,
  prog3PoolAny, prog3PoolBy, prog3PoolFor, prog3SharedSpendCat, prog3SkillLevel, prog3StatCap,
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
export function effectFor(st, preview, hit) {
  if (!preview) return null;
  const fmt = preview.pool ? Math.round : st.pct ? percent : number;
  const damage = hit && hit[0] !== hit[1];
  const values = damage ? hit : [fmt(preview.statNow), fmt(preview.statAfter)];
  return { label: damage ? say(SAY, 'pointsTraining.taken') : metric(st),
    now: String(values[0]), after: preview.capped ? null : String(values[1]) };
}

function StatChange({ effect }) {
  if (!effect) return null;
  return <span className="pt-change">
    {effect.now}{effect.after != null && <><span>→</span><strong>{effect.after}</strong></>}
  </span>;
}

function Category({ tab, R, onClick, planned, funds }) {
  const w = pointNames[tab];
  const sub = tab === 'shared' ? say(SAY, 'pointsTraining.every')
    : say(SAY, 'pointsTraining.level', { n: prog3SkillLevel(R, tab) });
  return <button type="button" data-point-tab={tab} data-prog3-lane={tab} className="pt-category"
    aria-label={[w, sub, say(SAY, 'pointsTraining.balance', { n: funds })].join(', ')}
    onClick={onClick} data-planned={planned} data-ready={funds > 0} data-funds={funds}>
    {icon(POINTS_ICONS[tab])}<strong>{w}</strong><small>{sub}</small>
    {planned ? <b aria-hidden="true">✓</b> : funds > 0 && <b aria-hidden="true">★</b>}
  </button>;
}

/* Show the next source before spending. Body shares eligible points with
   the weapon that earned them, so adjacent tabs must never be added up. */
function balanceHint(R, left, tab, source, row, total, staged) {
  if (row && Object.keys(row.sources).length > 1) return say(SAY, 'pointsTraining.mix');
  const [kind, name] = row ? Object.keys(row.sources)[0].split('.') : [source?.kind, source?.cat];
  const weapon = tab !== 'shared';
  if (kind === 'flex' && !weapon) return say(SAY, row ? 'pointsTraining.cost' : 'pointsTraining.from', { w: pointNames[name] });
  if (kind === 'any') return say(SAY, 'pointsTraining.anyStat');
  if (kind === 'shared') return say(SAY, 'pointsTraining.every');
  if (kind === 'flex') return say(SAY, 'pointsTraining.flexHere', { w: pointNames[tab] });
  if (kind === 'only') {
    const shared = prog3FreeBy(left, tab);
    if (shared) {
      // Spending the last weapon-only point can leave Body-eligible points.
      if (!prog3PoolBy(left, tab)) return say(SAY, 'pointsTraining.flexHere', { w: pointNames[tab] });
      return say(SAY, 'pointsTraining.split', { n: shared });
    }
    return say(SAY, 'pointsTraining.onlyHere', { w: pointNames[tab] });
  }
  if (total) return say(SAY, 'pointsTraining.otherTab', { w: pointNames[firstPointTab(left)] });
  if (staged) return say(SAY, 'pointsTraining.pending', { n: staged });
  const level = weapon ? prog3SkillLevel(R, tab) : prog3CharLevel(R);
  if (level >= PROG3.LEVEL_CAP) return say(SAY, 'pointsTraining.maxLevel');
  return weapon ? say(SAY, 'pointsTraining.earnWeapon', { w: pointNames[tab], n: level + 1 })
    : say(SAY, 'pointsTraining.earnBody', { n: level + 1 });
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
function Comparison({ prep, lanes, st, count, n, hit, preview, effect, replay, compact }) {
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
  // v2.3.6997: retain the native stage at the largest scale that fits.
  // One proposed fight, with both readings side by side, below the rail.
  if (compact) return <div className="pt-tracks st-scene" data-lanes="1">
    <div className="pt-arena" ref={stage} aria-hidden="true">{lanes[lanes.length - 1]}</div>
    <div className="st-compare">
      <span>{result.unit}</span>
      <strong>{result.values[0]}{lanes.length > 1 && <> → <em>{result.values[1]}</em></>}</strong>
      {prep.note && <small>{prep.note}</small>}
    </div>
  </div>;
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

export function TrainingDemo({ R, st, cat, count, n, hit, preview, effect, compact }) {
  const [replay, setReplay] = useState(0);
  const weapon = cat ? weaponForCat(R, cat) : getActiveWeapon(R);
  return <div className="pt-demo" data-points-demo="">
    <StatDemo key={[count, replay, cat, st.key].join('.')} once
      stat={st.key} iconSrc={st.iconSrc} weapon={weapon} shield={!!R.shield} rpg={R} cat={cat} n={n}
      renderComparison={(prep, lanes) => <Comparison compact={compact} prep={prep} lanes={lanes} st={st} count={count} n={n}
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
    <div><b>{row.cat ? pointNames[row.cat] : pointNames.shared} · {shortName(st)} +{row.n}</b>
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
  const [view, setView] = useState(() => requested === 'shared' || PROG3.SKILLS.includes(requested) ? 'stats' : 'home');
  const [overlay, setOverlay] = useState(null);
  const [changes, setChanges] = useState([]);
  const calm = pointsTipCalm(S);
  const demo = overlay === 'demo' && calm;
  const back = () => setOverlay(null);
  useLayoutEffect(() => {
    setHost(anchor.current.closest('.bt-dashboard, .bt-land-sheet') || anchor.current.parentElement);
  }, []);
  /* A first visit should teach where stats live. The fight is opt-in
     because it occupies their space, and combat always returns to them. */
  useEffect(() => {
    if (!calm && overlay === 'demo') back();
  }, [calm, overlay]);
  const weapons = ordered(prog3AtkMeta(), WEAPON_ORDER);
  const body = ordered(prog3BodyMeta(), BODY_ORDER);
  const cat = tab === 'shared' ? null : tab;
  const stats = cat ? weapons : body;
  const st = stats.find(s => s.key === selected[tab]) || stats[0];
  const target = { stat: st.key, cat };
  const count = pointCount(R, target);
  const plan = planPoints(R, changes);
  const { rows, left, costs } = plan || planPoints(R, []);
  // Body shares eligible points with the earning weapon. Use the unique
  // total when checking for remaining points on other tabs.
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
  const detail = view === 'detail';
  const home = view === 'home';
  const { preview, hit } = React.useMemo(() => detail ? ({
    preview: previewStatPoint(R, st.key, cat || held, n || 1),
    hit: st.key === 'def' && (n || !limit) ? slimeDamagePreview(R, n || 1) : null,
  }) : {}, [detail, R, R.prog3, R.weapon, R.rangedWeapon, R.staffWeapon, R.armor, cat, held, st.key, n, count, limit]);
  const effect = effectFor(st, preview, hit);
  const available = cat ? prog3PoolFor(left, cat) : bodyFunds;
  const needsReview = rows.length > 1 || new Set(costs).size > 1 || !row;
  const setDraft = next => {
    setNotice('');
    setChanges(next);
    if (!next.length && overlay === 'review') back();
  };
  const cell = s => {
    const amount = pointCount(R, { stat: s.key, cat });
    const id = tab + '.' + s.key;
    const extra = rows.find(r => r.id === id)?.n || 0;
    const label = say(SAY, 'pointsTraining.spent', { w: title(s), n: amount });
    return <button type="button" key={id} data-prog3-row={id}
      aria-label={extra ? label + ', ' + say(SAY, 'pointsTraining.pending', { n: extra }) : label}
      className="pt-cell" data-draft={extra > 0} onClick={() => {
        setNotice('');
        setSelected({ ...selected, [tab]: s.key });
        setView('detail');
      }}>
      {icon(s.iconSrc)}<span>{shortName(s)}</span>
      {(amount > 0 || extra > 0) && <small data-pts={amount}>
        {amount > 0 && amount}{extra > 0 && <strong> +{extra}</strong>}
      </small>}
    </button>;
  };

  const close = () => changes.length ? setOverlay('review') : onClose();
  const receipt = !plan ? say(SAY, 'pointsTraining.check') : saving ? say(SAY, 'pointsTraining.saving') : notice;
  const hint = balanceHint(R, left, tab, source, row, total, changes.length);
  const earn = prog3CharLevel(R) >= PROG3.LEVEL_CAP &&
    PROG3.SKILLS.every(c => prog3SkillLevel(R, c) >= PROG3.LEVEL_CAP)
    ? say(SAY, 'pointsTraining.maxLevel') : say(SAY, 'pointsTraining.earnMore');
  const guide = <button type="button" className="pt-guide" data-point-rules=""
    aria-label={say(SAY, 'pointsTraining.guide')} onClick={() => setOverlay('rules')}>
    <span aria-hidden="true">?</span>{!home && say(SAY, 'pointsTraining.guide')}
  </button>;
  const header = <header data-bro-popup-head="Build">
    {home ? guide : <button type="button" className="pt-back" data-esc=""
      onClick={() => { setView(detail ? 'stats' : 'home'); setNotice(''); }}
      aria-label={say(SAY, 'pointsTraining.edit')}>‹</button>}
    {home ? <h2>{say(SAY, 'pointsTraining.choose')}</h2> : <>
      <button type="button" data-point-tab={tab} data-prog3-lane={tab} aria-pressed="true"
        className="pt-heading" aria-label={say(SAY, 'pointsTraining.switch', { w: pointNames[tab] })}
        onClick={() => setView('home')}>
        {icon(POINTS_ICONS[tab])}{pointNames[tab]}
      </button>
      <strong data-point-available={available}>{say(SAY, 'pointsTraining.left', { n: available })}</strong>
    </>}
    <button type="button" className="pt-close" data-bro-popup-close="Build" data-esc={home ? '' : undefined}
      aria-label={say(SAY, 'pointsTraining.close')} onClick={close}>×</button>
  </header>;
  const confirm = !!changes.length && <button type="button" data-point-confirm="" className="pt-apply" disabled={saving}
    onClick={() => !detail || needsReview ? setOverlay('review') : apply()}>
    {say(SAY, !detail || needsReview ? 'pointsTraining.review' : 'pointsTraining.applyN', { n: changes.length })}
  </button>;
  const summary = home ? (total ? say(SAY, 'pointsTraining.ready', { n: total }) : earn)
    : available ? say(SAY, 'pointsTraining.chooseStat') : hint;
  const category = home && <div className="pt-options" data-point-choices="" data-prog3-band="lane">
    {[...PROG3.SKILLS, 'shared'].map(c => <Category key={c} tab={c} R={R}
      funds={c === 'shared' ? bodyFunds : prog3PoolFor(left, c)}
      planned={rows.some(r => (r.cat || 'shared') === c)}
      onClick={() => { setTab(c); setNotice(''); setView('stats'); }} />)}
  </div>;
  const cells = !home && !detail && <div className="pt-cells" data-point-stats={tab} data-prog3-band={cat ? 'lane' : 'shared'}
    data-cols={cat && stats.length <= 6 ? 3 : 4}>
    {stats.map(cell)}{!cat && guide}
  </div>;
  const showChange = (n > 0 || canAdd) && effect?.after != null;
  const lesson = st.key === 'dmg' ? say(SAY, 'pointsTraining.harder')
    : st.key === 'luck' ? say(SAY, 'pointsTraining.lucky') : st.hook || title(st);
  const focus = detail && <div className="pt-focus" data-point-detail={tab + '.' + st.key}>
    <div className="pt-lesson">
      {icon(st.iconSrc)}
      <div><h2>{shortName(st)}</h2><span>{lesson}</span></div>
    </div>
    <div className="pt-example" aria-live="polite">
      <span>{effect?.label || title(st)}</span>
      <div><small>{say(SAY, 'pointsTraining.before')}</small><b>{effect?.now}</b></div>
      {showChange && <><strong aria-hidden="true">→</strong>
        <div><small>{say(SAY, 'pointsTraining.with', { n: n || 1 })}</small><b>{effect.after}</b></div></>}
    </div>
    <small className="pt-source" role="status">{receipt ||
      (limit && !n ? say(SAY, 'pointsTraining.limit') : hint)}</small>
  </div>;
  const actions = <footer>
    <button type="button" className="pt-play" data-point-demo-toggle=""
      onClick={() => calm ? setOverlay('demo') : setNotice(say(SAY, 'pointsTraining.combat'))}>
      <span aria-hidden="true" className="pt-triangle" />{say(SAY, 'pointsTraining.demo')}
    </button>
    {n > 0 && <button type="button" data-point-minus="" aria-label={say(SAY, 'pointsTraining.less')}
      onClick={() => setDraft(removePoint(changes, target))}>{say(SAY, 'pointsTraining.undo')}</button>}
    {canAdd && <button type="button" data-point-plus=""
      aria-label={say(SAY, 'pointsTraining.more')} onClick={() => setDraft([...changes, target])}>
      {changes.length ? '+1' : say(SAY, 'pointsTraining.add')}
    </button>}
    {confirm}
  </footer>;
  const grid = <div className="pt-grid" data-prog3-grid="training" data-page={view}
    data-point-balance={total} data-body-available={bodyFunds}>
    {header}
    {home ? category : detail ? focus : cells}
    {detail ? actions : <footer>
      <span className="pt-hint" role="status">{receipt ||
        (changes.length ? say(SAY, 'pointsTraining.pending', { n: changes.length }) : summary)}</span>
      {confirm}
    </footer>}
  </div>;
  const demoPage = demo && <div className="pt-show">
    <header><b>{shortName(st)}</b><span>{say(SAY, 'pointsTraining.none')}</span>
      <button type="button" data-pt-hide="" data-esc="" onClick={back}>{say(SAY, 'pointsTraining.edit')}</button>
    </header>
    <TrainingDemo R={R} st={st} cat={cat} count={count} n={n || 1} hit={hit} preview={preview} effect={effect} />
  </div>;

  const review = overlay === 'review' && <div className="pt-sub" data-point-review-page="">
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
      {overlay === 'rules' ? <Rules S={S} R={R} canReset={!changes.length && !saving} back={back} />
        : overlay === 'review' ? review : demo ? demoPage : grid}
    </section>, host)}
  </>;
}
