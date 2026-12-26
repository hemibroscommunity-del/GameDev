/* v2.3.6997: two independent balances, one review, one explicit spend.
   Everything stays inside the current dashboard page, below its rail. */
import React, { useEffect, useRef, useState } from 'react';
import { PROG3, prog3ActiveCat, prog3AtkMeta, prog3BodyMeta, prog3PoolFor, prog3PoolShared } from '@/data/prog3.js';
import { SAY } from '@/data/say/pointsTraining.js';
import { say } from '@/game/say.js';
import { planPoints, pointCount, samePlan } from '@/game/pointDraft.js';
import { askPointReview } from '@/game/pointReview.js';
import { pointsTipCalm } from '@/game/pointsTips.js';
import { showPointsReset, requestPointsReset, POINTS_RESET_CONFIRM_MS } from '@/game/pointsReset.js';
import { effectFor, pointNames, TrainingDemo } from './PointsTraining.jsx';
import { STAT_BADGE_ICON } from '../dash/StatBadges.jsx';
import { POINTS_ICONS } from './statWindow.jsx';
import { previewPointRows, previewStatPoint } from './statPreview.js';
import { slimeDamagePreview } from './statSim.js';
import './splitTrays.css';

const icon = src => <img alt="" draggable={false} src={src} />;
const longName = st => st.key === 'move' ? say(SAY, 'pointsTraining.shortMove') : ['hp', 'mana'].includes(st.key) ? st.short : st.label;
const metrics = {
  dmg: say(SAY, 'pointsTraining.powerBonus'),
  aspd: say(SAY, 'pointsTraining.speedBonus'),
  stam: say(SAY, 'pointsTraining.maxStam'),
};
const ratingLabels = [say(SAY, 'pointsTraining.ratingElo'), say(SAY, 'pointsTraining.ratingAtk'), say(SAY, 'pointsTraining.ratingDef')];
const signed = n => n > 0 ? '+' + n : String(n);

function Tokens({ items, available, stats }) {
  const last = items.slice(-3);
  const slots = Math.min(3, available + last.length);
  return <span className="st-tokens" aria-hidden="true">
    {last.map(({ stat }, i) => <i key={i}>{icon(stats.find(s => s.key === stat).iconSrc)}</i>)}
    {Array.from({ length: slots - last.length }, (_, i) => <i className="st-coin" key={'c' + i}>+</i>)}
  </span>;
}

function Tray({ R, cat, stats, rows, left, changes, guide, choose, pick }) {
  const lane = cat || 'shared';
  const balance = cat ? prog3PoolFor(left, cat) : prog3PoolShared(left);
  const pending = changes.filter(c => c.cat === cat);
  const Heading = cat ? 'button' : 'div';
  const split = cat ? 3 : 4;
  return <section data-points-frame={lane} className={'st-panel ' + (cat ? 'st-weapon' : 'st-body')}>
    <Heading className="st-heading" {...(cat ? { type: 'button', onClick: choose,
      'aria-label': pointNames[cat] + ', ' + say(SAY, 'pointsTraining.chooseWeapon') } : {})}>
      <span className="st-medal">{icon(POINTS_ICONS[lane])}</span>
      <span className="st-name"><span>{pointNames[lane]}{cat && <b aria-hidden="true" />}</span>
        <small>{say(SAY, 'pointsTraining.remain', { n: balance })}</small>
      </span>
      <Tokens items={pending} available={balance} stats={stats} />
    </Heading>
    {[stats.slice(0, split), stats.slice(split)].map((line, i) => <div key={i} className="st-line">
      {line.map(st => {
        const count = pointCount(R, { cat, stat: st.key });
        const n = rows.find(r => r.cat === cat && r.stat === st.key)?.n || 0;
        const big = count + n > 99;
        return <button type="button" key={st.key} data-stat={st.key} data-plus={n || undefined}
          className="st-tile" aria-label={guide ? say(SAY, 'pointsTraining.show', { w: longName(st) }) :
            say(SAY, 'pointsTraining.access', { w: pointNames[lane], stat: longName(st), n: count, extra: n })}
          onClick={() => pick(st, cat)}>
          <span className="st-label"><span>{st.short}</span>{!!n && <b className="st-badge">+{n}</b>}</span>
          <span className="st-total" data-big={big || undefined}>{icon(st.iconSrc)}{count + n}</span>
        </button>;
      })}
    </div>)}
  </section>;
}

function Receipt({ cat, stats, rows }) {
  const items = rows.filter(r => r.cat === cat);
  return <section className={'st-panel st-summary ' + (cat ? 'st-weapon' : 'st-body')}>
    <div className="st-heading">{pointNames[cat || 'shared']}
      <small>{say(SAY, 'pointsTraining.count', { n: items.reduce((sum, row) => sum + row.n, 0) })}</small>
    </div>
    <div className="st-effects" data-compact={items.length >= 3 || undefined}>
      {!items.length && <span>{say(SAY, 'pointsTraining.untouched')}</span>}
      {items.map(row => {
        const st = stats.find(s => s.key === row.stat);
        const effect = effectFor(st, row.preview);
        const label = metrics[row.stat] || effect.label;
        const wide = effect.now.length + effect.after.length >= 9;
        const values = <strong>{effect.now} → <em>{effect.after}</em></strong>;
        return <div key={row.id} data-change={row.stat} data-wide={wide || undefined} className="st-effect">
          <div>{icon(st.iconSrc)}<span>{longName(st)}</span><b className="st-badge">+{row.n}</b></div>
          <div><span>{label}</span>{values}</div>
        </div>;
      })}
    </div>
  </section>;
}

function Ratings({ cat, delta }) {
  return <div className="st-ratings" data-ratings={cat} aria-live="polite">
    <span>{icon(POINTS_ICONS[cat])}{pointNames[cat]}</span>
    {['elo', 'atk', 'def'].map((key, i) => <span key={key} data-rating={key}>
      {icon(STAT_BADGE_ICON[key])}<b>{ratingLabels[i]}</b>
      <strong aria-label={delta ? undefined : say(SAY, 'pointsTraining.missing')}>{delta ? signed(delta[key]) : '—'}</strong>
    </span>)}
  </div>;
}

function Lesson({ R, lesson, replay, calm }) {
  const { st, cat, n } = lesson;
  const count = pointCount(R, { cat, stat: st.key });
  const { preview, hit } = React.useMemo(() => ({
    preview: previewStatPoint(R, st.key, cat || prog3ActiveCat(R), n),
    hit: st.key === 'def' ? slimeDamagePreview(R, n) : null,
  }), [R, R.prog3, R.weapon, R.rangedWeapon, R.staffWeapon, R.armor, st, cat, n, count]);
  const effect = effectFor(st, preview, hit);
  return <div className="st-panel st-lesson st-weapon">
    <div className="st-heading">{icon(st.iconSrc)}{pointNames[cat || 'shared']} {longName(st)}
      <small>{say(SAY, 'pointsTraining.with', { n })}</small><small>{say(SAY, 'pointsTraining.helpTitle')}</small></div>
    {calm ? <TrainingDemo compact key={replay} {...{ R, st, cat, count, n, hit, preview, effect }} />
      : <div className="st-muted">{say(SAY, 'pointsTraining.combat')}</div>}
    <div className="st-hook">{st.hook}</div>
  </div>;
}

export function SplitTrays({ S, R, requested, onClose }) {
  const [cat, setCat] = useState(() => PROG3.SKILLS.includes(requested) ? requested : prog3ActiveCat(R));
  const [changes, setChanges] = useState([]);
  const [review, setReview] = useState(null);
  const [guide, setGuide] = useState(false);
  const [lesson, setLesson] = useState(null);
  const [replay, setReplay] = useState(0);
  const [picker, setPicker] = useState(false);
  const [reset, setReset] = useState(false);
  const [notice, setNotice] = useState('');
  const [waiting, setWaiting] = useState(false);
  const busy = useRef(false);
  const readyAt = useRef(0);
  const plan = planPoints(R, changes);
  const { left, rows } = plan || planPoints(R, []);
  const total = changes.length;
  const weapons = prog3AtkMeta();
  const body = prog3BodyMeta();
  const editing = !guide && !review;
  const calm = pointsTipCalm(S);
  const back = () => { setGuide(false); setLesson(null); setPicker(false); setReset(false); setNotice(''); };
  const edit = () => { setReview(null); back(); };
  const close = () => {
    if (waiting) return;
    if (picker) setPicker(false);
    else if (guide) back();
    else onClose();
  };
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!reset) return;
    const timer = setTimeout(() => setReset(false), POINTS_RESET_CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [reset]);
  useEffect(() => {
    if (waiting || (plan && (!review || samePlan(review.plan, plan)))) return;
    setReview(null);
    if (!plan) setChanges([]);
    setNotice(say(SAY, 'pointsTraining.check'));
  }, [plan, review, waiting]);

  const choose = () => {
    if (waiting || reset) return;
    if (review) return setNotice(say(SAY, 'pointsTraining.editFirst'));
    if (changes.some(c => c.cat)) return setNotice(say(SAY, 'pointsTraining.locked', { w: pointNames[cat] }));
    setPicker(true);
  };
  const pick = (st, lane) => {
    if (waiting || reset) return;
    if (guide) {
      const n = rows.find(r => r.cat === lane && r.stat === st.key)?.n || 1;
      setNotice('');
      setLesson({ st, cat: lane, n });
      return;
    }
    if (total >= 100) return setNotice(say(SAY, 'pointsTraining.previewFirst'));
    const next = [...changes, { stat: st.key, cat: lane }];
    if (!planPoints(R, next)) {
      const funds = lane ? prog3PoolFor(left, lane) : prog3PoolShared(left);
      return setNotice(funds ? say(SAY, 'pointsTraining.limit') : lane ? say(SAY, 'pointsTraining.noWeapon', { w: pointNames[cat] }) : say(SAY, 'pointsTraining.noBody'));
    }
    setNotice('');
    setChanges(next);
  };
  const submit = async () => {
    if (busy.current || !total || (review && Date.now() < readyAt.current)) return;
    if (!S.channel || S.channel.isLive?.() === false) return setNotice(say(SAY, 'pointsTraining.offline'));
    if (!S.rpg?.prog3 || !samePlan(review?.plan || plan, planPoints(S.rpg, changes))) {
      edit();
      setNotice(say(SAY, 'pointsTraining.check'));
      return;
    }
    busy.current = true;
    setWaiting(true);
    setNotice('');
    const snapshot = review ? null : previewPointRows(R, plan.rows);
    const response = await askPointReview(cat, changes, review?.id);
    busy.current = false;
    setWaiting(false);
    if (response.status === 'ready') {
      readyAt.current = Date.now() + 350;
      setReview({ ...response, plan, rows: snapshot });
    } else if (response.status === 'spent') {
      setChanges([]);
      setReview(null);
      setNotice(say(SAY, 'pointsTraining.saved', { n: total }));
    } else {
      setReview(null);
      if (review && response.status === 'timeout') setChanges([]);
      setNotice(say(SAY, response.status === 'offline' ? 'pointsTraining.offline' : response.status === 'changed' ? 'pointsTraining.check' :
        review && response.status === 'timeout' ? 'pointsTraining.uncertain' : 'pointsTraining.retry'));
    }
  };
  const button = (action, content, key, disabled, label) => <button type="button"
    data-action={key} data-esc={key === 'back' || key === 'cancel' ? '' : undefined} aria-label={label} disabled={disabled || waiting} onClick={action}>{content}</button>;
  const trayProps = { R, rows, left, changes, guide, choose, pick };
  const viewing = review && !guide;
  return <div data-bro-popup="Build" data-point-training="split" role="dialog" aria-label={say(SAY, 'pointsTraining.points')} className="st-root">
    <div data-prog3-points="" className="st-page" data-guide={guide || undefined}>
      {viewing && <Ratings cat={cat} delta={review.delta} />}
      {notice && <div className="st-toast" role="status">{notice}</div>}
      {picker ? <div className="st-picker">
        {PROG3.SKILLS.map(k => <button type="button" key={k} data-weapon={k} aria-pressed={cat === k}
          onClick={() => { setCat(k); setPicker(false); }}>{icon(POINTS_ICONS[k])}{pointNames[k]}
          <small>{say(SAY, 'pointsTraining.remain', { n: prog3PoolFor(left, k) })}</small></button>)}
      </div> : lesson ? <Lesson {...{ R, lesson, replay, calm }} /> : <div className="st-trays">
        {viewing ? <>
          <Receipt cat={cat} stats={weapons} rows={review.rows} />
          <Receipt cat={null} stats={body} rows={review.rows} />
        </> : <>
          <Tray {...trayProps} cat={cat} stats={weapons} />
          <Tray {...trayProps} cat={null} stats={body} />
        </>}
      </div>}
      <div className="st-foot">
        {picker ? <><span>{say(SAY, 'pointsTraining.chooseWeapon')}</span>{button(() => setPicker(false), say(SAY, 'pointsTraining.cancel'), 'cancel')}</>
          : lesson ? <>
            {button(() => setLesson(null), '‹ ' + say(SAY, 'pointsTraining.all'), 'all')}
            {button(() => setReplay(v => v + 1), '↻ ' + say(SAY, 'pointsTraining.replay'), 'replay', !calm)}
            {button(back, say(SAY, 'pointsTraining.done'), 'back')}
          </> : reset ? <>
            <span>{say(SAY, 'pointsTraining.resetAsk')}</span>
            {button(back, say(SAY, 'pointsTraining.cancel'), 'cancel')}
            {button(() => {
              back();
              if (!requestPointsReset(S)) setNotice(say(SAY, 'pointsTraining.offline'));
            }, say(SAY, 'pointsTraining.return'), 'reset-all')}
          </> : guide ? <>
            <span>{say(SAY, 'pointsTraining.pick')}</span>
            {!total && showPointsReset(S) && button(() => setReset(true), say(SAY, 'pointsTraining.reset'), 'reset')}
            {button(back, say(SAY, 'pointsTraining.done'), 'back')}
          </> : <>
            {button(() => { setNotice(''); setGuide(true); }, <>{icon('/icons/ui/panel-encyclopedia.webp')}{say(SAY, 'pointsTraining.guide')}</>, 'guide')}
            {editing ? button(() => { setChanges(changes.slice(0, -1)); setNotice(''); },
              <><i>↶</i>{say(SAY, 'pointsTraining.undo')}</>, 'undo', !total) : button(edit, '‹ ' + say(SAY, 'pointsTraining.change'), 'edit')}
            {button(submit, waiting ? say(SAY, review ? 'pointsTraining.saving' : 'pointsTraining.wait') :
              review ? '✓ ' + say(SAY, 'pointsTraining.confirmN', { n: total }) : say(SAY, 'pointsTraining.previewN', { n: total }) + ' →',
            review ? 'confirm' : 'preview', !total || !plan)}
            <button type="button" data-esc="" data-bro-popup-close="Build" data-action="close" aria-label={say(SAY, 'pointsTraining.close')}
              disabled={waiting} onClick={close}>×</button>
          </>}
      </div>
    </div>
  </div>;
}
