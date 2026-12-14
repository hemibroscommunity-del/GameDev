/* v2.3.7241: keep the weapon source, the Body row and the decision in
   the band at once. A selection teaches, + drafts, only Apply spends. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SAY } from '@/data/say/pointsTraining.js';
import { SAY as HERO } from '@/data/say/heroExpanded.js';
import { say } from '@/game/say.js';
import { act } from '@/game/actions.js';
import {
  PROG3, prog3ActiveCat, prog3AtkMeta, prog3BodyMeta, prog3CharLevel, prog3FreeBy,
  prog3PoolAny, prog3PoolBy, prog3Shared, prog3SharedSpendCat, prog3SkillLevel, prog3StatCap,
} from '@/data/prog3.js';
import { getActiveWeapon, weaponForCat } from '@/data/gameSystems.js';
import { firstPointTab, planPoints, pointCount, pointSource, removePoint, samePlan } from '@/game/pointDraft.js';
import { pointsTipCalm } from '@/game/pointsTips.js';
import { showPointsReset, requestPointsReset, POINTS_RESET_CONFIRM_MS } from '@/game/pointsReset.js';
import { tutorialSkipped } from '@/ui/onboardingPace.js';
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

function StatChange({ preview, st }) {
  if (!preview) return null;
  const fmt = preview.pool ? Math.round : st.pct ? percent : number;
  return <span className="pt-change">{fmt(preview.statNow)}
    {!preview.capped && <strong> → {fmt(preview.statAfter)}</strong>}
  </span>;
}

function WeaponTab({ cat, R, active, onClick }) {
  const only = prog3PoolBy(R, cat), flex = prog3FreeBy(R, cat);
  const w = pointNames[cat];
  let sub = say(SAY, 'pointsTraining.level', { n: prog3SkillLevel(R, cat) });
  if (only && flex) sub = say(SAY, 'pointsTraining.both', { n: only, f: flex });
  else if (only || flex) sub = say(SAY, only ? 'pointsTraining.only' : 'pointsTraining.flex', { w });
  return <button type="button" data-point-tab={cat} data-prog3-lane={cat}
    aria-pressed={active} data-hundreds={only + flex >= 100} onClick={onClick} className="pt-weapon">
    <span>{icon(POINTS_ICONS[cat])}{w}<b data-empty={only + flex === 0}>{only + flex}</b></span>
    <small>{sub}</small>
  </button>;
}

/* The demo lives over the world without an input-blocking backdrop. Fit
   the two existing stages together above the actual controller. A short
   landscape screen can use the free area beside the dock. */
function TrainingDemo({ R, st, cat, n, preview, onClose, host }) {
  const ref = useRef(null);
  const [replay, setReplay] = useState(0);
  useLayoutEffect(() => {
    const panel = ref.current;
    const pad = document.querySelector('[data-padhousing="shell"]');
    const map = document.querySelector('[data-world-map-open]');
    const vital = document.querySelector('[data-hudframe]');
    const observer = new ResizeObserver(() => {
      const dock = host.getBoundingClientRect();
      const sideways = document.documentElement.classList.contains('bt-band-side-open');
      const side = dock.height > innerHeight * .7 && dock.width < innerWidth * .75;
      const left = side ? (dock.left < 10 ? dock.right : 0) : dock.left;
      const right = side ? (dock.left < 10 ? innerWidth : dock.left) : dock.right;
      const padTop = pad && pad.offsetHeight && getComputedStyle(pad).visibility !== 'hidden' ? pad.getBoundingClientRect().top : innerHeight;
      const bottom = side ? innerHeight - 8 : Math.min(dock.top, padTop) - 6;
      /* The map has a transparent hit target above normal HUD overlays.
         Keep Replay below that rect, even for the tallest two-lane stat. */
      const edge = el => el?.getBoundingClientRect().bottom || 0;
      const top = side || sideways ? 6 : Math.min(Math.max(edge(vital), edge(map)) + 7, bottom * .33);
      const scale = Math.min(1, (right - left - 12) / panel.offsetWidth, (bottom - top) / panel.offsetHeight);
      panel.style.left = (left + right) / 2 + 'px';
      panel.style.top = bottom + 'px';
      panel.style.transform = 'translate(-50%, -100%) scale(' + Math.max(.1, scale) + ')';
      panel.style.visibility = 'visible';
    });
    for (const el of [document.documentElement, host, panel, pad, map, vital]) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [host]);
  const w = cat ? weaponForCat(R, cat) : getActiveWeapon(R);
  return createPortal(<aside ref={ref} className="pt-demo" data-points-demo=""
    onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
    <header>{icon(st.iconSrc)}<b>{title(st)} {preview?.capped ? '' : '+' + n}</b>
      <button type="button" data-pt-replay="" onClick={() => setReplay(v => v + 1)}>↻ {say(SAY, 'pointsTraining.replay')}</button>
      <button type="button" data-pt-hide="" data-esc="" onClick={onClose} aria-label={say(SAY, 'pointsTraining.close')}>×</button>
    </header>
    <StatDemo key={pointCount(R, { stat: st.key, cat }) + '.' + replay + '.' + (cat || 'body') + '.' + st.key} once
      stat={st.key} iconSrc={st.iconSrc} weapon={w} shield={!!R.shield} rpg={R} cat={cat} n={n} />
    <footer>{(!cat || w) && st.hook}
      {preview && !preview.capped && preview.statNow2 != null &&
        <div>{say(SAY, 'pointsTraining.crit')} {percent(preview.statNow2)} → {percent(preview.statAfter2)}</div>}
      {cat && preview?.dpsNow != null && preview.dpsAfter != null && !preview.capped &&
        <div>{say(SAY, 'pointsTraining.dps')} {number(preview.dpsNow)} → {number(preview.dpsAfter)}</div>}
    </footer>
  </aside>, document.body);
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
      <div><b>+6 · {say(SAY, 'pointsTraining.high')}</b> {say(SAY, 'pointsTraining.highBody')}</div>
      <div><b>+3 · {say(SAY, 'pointsTraining.low')}</b> {say(SAY, 'pointsTraining.lowBody')}</div>
      <div>{say(SAY, 'pointsTraining.source')}</div>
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

const SEEN = 'bt_points_demo_seen';
function showFirstDemo(S) {
  if (!pointsTipCalm(S) || tutorialSkipped()) return false;
  try { return localStorage.getItem(SEEN) !== '1' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  catch { return false; }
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
  const sources = Object.keys(row.costs).map(k =>
    say(SAY, 'pointsTraining.sourceCount', { n: row.costs[k], w: pointNames[k] })).join(' + ');
  return <div className="pt-line" data-point-review={row.id}>
    {icon(st.iconSrc)}
    <div><b>{row.cat ? pointNames[row.cat] : pointNames.shared} · {title(st)} +{row.n}</b>
      <small>{sources}</small></div>
    <StatChange st={st} preview={preview} />
    <button type="button" onClick={remove} aria-label={say(SAY, 'pointsTraining.less')}>−</button>
  </div>;
}

export function PointsTraining({ R, S, requested, onClose }) {
  const anchor = useRef(null);
  const [host, setHost] = useState(null);
  const [tab, setTab] = useState(() => firstPointTab(R, requested));
  const [key, setKey] = useState(requested === 'shared' ? 'hp' : 'dmg');
  const [demo, setDemo] = useState(() => showFirstDemo(S));
  const [view, setView] = useState('grid');
  const [changes, setChanges] = useState([]);
  const calm = pointsTipCalm(S);
  useLayoutEffect(() => {
    setHost(anchor.current.closest('.bt-dashboard, .bt-land-sheet') || anchor.current.parentElement);
  }, []);
  useEffect(() => {
    if (!calm) setDemo(false);
    else if (demo && host) {
      try { localStorage.setItem(SEEN, '1'); } catch { /* storage unavailable */ }
    }
  }, [calm, demo, host]);
  const weapons = prog3AtkMeta(), body = prog3BodyMeta();
  const stats = weapons.concat(body);
  const st = stats.find(s => s.key === key) || weapons[0];
  const cat = weapons.includes(st) ? tab : null;
  const target = { stat: st.key, cat };
  const plan = planPoints(R, changes);
  const { rows, left, costs } = plan || planPoints(R, []);
  const row = rows.find(r => r.stat === st.key && r.cat === cat);
  const n = row?.n || 0;
  const { apply, saving, notice, setNotice } = useApply(S, changes, plan, () => {
    setChanges([]);
    setView('grid');
  });
  const limit = pointCount(R, target) + n >= prog3StatCap(R, st.key);
  const canAdd = !saving && !limit && !!plan && !!pointSource(left, cat);
  const bodySource = pointSource(left, null);
  const held = prog3ActiveCat(R);
  /* HeroExpanded refreshes even at rest. Avoid cloning a full bag on each
     refresh when the live character, held item and selected stat are unchanged. */
  const preview = React.useMemo(() => previewStatPoint(R, st.key, cat || held, n || 1),
    [R, R.prog3, R.weapon, R.rangedWeapon, R.staffWeapon, cat, held, st.key, n, pointCount(R, target)]);
  const needsReview = rows.length > 1 || new Set(costs).size > 1 || !row;
  const setDraft = next => {
    setNotice('');
    setChanges(next);
    if (!next.length) setView('grid');
  };
  const select = next => { setNotice(''); setKey(next); };
  const back = () => setView('grid');
  const cell = (s, weapon) => {
    const amount = pointCount(R, { stat: s.key, cat: weapon });
    const extra = rows.find(r => r.stat === s.key && r.cat === weapon)?.n || 0;
    const id = (weapon || 'shared') + '.' + s.key;
    return <button type="button" key={id} data-prog3-row={id} aria-pressed={s === st}
      className="pt-cell" data-draft={extra > 0} onClick={() => select(s.key)}>
      <small>{s.short || s.label}</small>{icon(s.iconSrc)}
      <span data-pts={amount} data-large={String(amount).length + String(extra).length > 4}>
        {amount}{extra > 0 && <b>+{extra}</b>}
      </span>
    </button>;
  };
  const receipt = !plan ? say(SAY, 'pointsTraining.check') : saving ? say(SAY, 'pointsTraining.saving') : notice;
  const grid = <div className="pt-grid" data-prog3-grid="training">
    <header data-bro-popup-head="Build">
      <button type="button" className="pt-back" data-bro-popup-close="Build" data-esc=""
        onClick={() => changes.length ? setView('review') : onClose()} aria-label={say(SAY, 'pointsTraining.close')}>‹</button>
      {PROG3.SKILLS.map(c => <WeaponTab key={c} cat={c} R={left} active={tab === c}
        onClick={() => { setTab(c); select(cat ? st.key : 'dmg'); }} />)}
      <button type="button" className="pt-play" data-point-demo-toggle="" aria-pressed={demo && calm}
        onClick={() => calm ? setDemo(!demo) : setNotice(say(SAY, 'pointsTraining.combat'))}>
        <span aria-hidden="true" />{say(SAY, 'pointsTraining.demo')}
      </button>
    </header>
    <div className="pt-cells" data-prog3-band="lane">{weapons.map(s => cell(s, tab))}</div>
    <button type="button" className="pt-body" data-point-rules="" onClick={() => setView('rules')}>
      {icon(POINTS_ICONS.shared)}<b>{pointNames.shared}{prog3Shared(left) > 0 && ' · ' + prog3Shared(left)}</b>
      <span>· {prog3PoolAny(left) ? say(SAY, 'pointsTraining.anyCount', { n: prog3PoolAny(left) }) : say(SAY, 'pointsTraining.every')}</span>
      <strong>{bodySource ? say(SAY, 'pointsTraining.cost', { w: pointNames[bodySource.cat || bodySource.kind] }) :
        say(SAY, 'pointsTraining.empty')}</strong><i>i</i>
    </button>
    <div className="pt-cells" data-prog3-band="shared">{body.map(s => cell(s, null))}</div>
    <footer>
      <div className="pt-read" aria-live="polite">
        {receipt ? <b>{receipt}</b> : <>
          <b>{title(st)} {n > 0 ? '+' + n : limit ? say(SAY, 'pointsTraining.limit') : '+1'}</b>
          {limit && !n ? null : <StatChange preview={preview} st={st} />}
        </>}
      </div>
      <button type="button" data-point-minus="" disabled={!n || saving} aria-label={say(SAY, 'pointsTraining.less')}
        onClick={() => setDraft(removePoint(changes, target))}>−</button>
      <button type="button" data-point-plus="" className="pt-plus" disabled={!canAdd}
        aria-label={say(SAY, 'pointsTraining.more')} onClick={() => setDraft([...changes, target])}>+1</button>
      <button type="button" data-point-confirm="" className="pt-gold" disabled={!changes.length || saving}
        onClick={() => needsReview ? setView('review') : apply()}>
        {changes.length ? say(SAY, needsReview ? 'pointsTraining.review' : 'pointsTraining.applyN', { n: changes.length })
          : say(SAY, 'pointsTraining.apply')}
      </button>
    </footer>
  </div>;

  const review = <div className="pt-sub" data-point-review-page="">
    <header><b>{say(SAY, 'pointsTraining.changes')}</b>
      <button type="button" data-esc="" onClick={back}>{say(SAY, 'pointsTraining.edit')}</button></header>
    <div className="pt-list">{rows.map(r => <ReviewRow key={r.id} row={r} R={R} stats={stats}
      remove={() => setDraft(removePoint(changes, r))} />)}</div>
    {receipt && <strong role="status">{receipt}</strong>}
    <footer>
      <button type="button" onClick={() => setDraft([])}>{say(SAY, 'pointsTraining.discard')}</button>
      <button type="button" data-pt-apply="" className="pt-gold" disabled={!plan || saving} onClick={apply}>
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
    {host && demo && calm && view === 'grid' &&
      <TrainingDemo host={host} R={R} st={st} cat={cat} n={n || 1} preview={preview} onClose={() => setDemo(false)} />}
  </>;
}
