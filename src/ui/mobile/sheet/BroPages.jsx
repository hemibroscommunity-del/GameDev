import React from 'react';
import { BRO_WEAPONS } from './broStats.js';
import {
  BRO_PAGES, broMarks, broShownPages, broStatGroups, broOverviewNumbers, broAchvFill,
  broDoors, broTitleOpens, BRO_TAPS,
} from '@/game/broPages.js';
import { SAY } from '@/data/say/broPages.js';
import { SAY as CARD } from '@/data/say/broCard.js';   /* the doors' words, today's */
import { say } from '@/game/say.js';
import { sheetOwn, sheetLive, subscribeSheet } from '@/game/playerSheet.js';
import { ownRow, sheetNum, sheetRow, DRAW_STYLES, STYLE_CAT } from '@/game/sheetDraw.js';
import { SAY as SHEET } from '@/data/say/sheetDraw.js';
import { HERO_PILL_ICON } from './heroStatPills.js';
import './broPages.css';
import { NAV_KEYS } from '@/game/deskKeys.js';   /* L, worn by the Life Skills door on a computer */
import { compactCount } from '../../panels/playerProfile.js';

/* v2.3.7243: Overview and Combat share a live strength line. Weapon stats
 * follow the inspected skill. Survival always follows the character, even
 * with an empty hand. The wide layout still draws all three pages at once. */
const ICON_KILLS = '/icons/ui/hero/rec-kills.webp';

const stop = (fn) => (e) => { e.stopPropagation(); if (fn) fn(); };

/* the words for a page, a weapon, a group, a stat: one literal key a call (tools/guards/say.test's
   readers rule), looked up by the rules' ids */
const PAGE_WORD = { overview: () => say(SAY, 'broPages.overview'), combat: () => say(SAY, 'broPages.combat'), progress: () => say(SAY, 'broPages.progress') };
const WEAPON_WORD = { sword: () => say(SAY, 'broPages.sword'), bow: () => say(SAY, 'broPages.bow'), staff: () => say(SAY, 'broPages.staff') };
const GROUP_WORD = { offense: () => say(SAY, 'broPages.groupOffense'), survive: () => say(SAY, 'broPages.groupSurvive'), move: () => say(SAY, 'broPages.groupMove') };
const NUM_WORD = {
  dps: (d) => say(SAY, d ? 'broPages.numShortDps' : 'broPages.numDps'),
  damage: (d) => say(SAY, d ? 'broPages.numShortDamage' : 'broPages.numDamage'),
  def: (d) => say(SAY, d ? 'broPages.numShortDef' : 'broPages.numDef'),
  gear: (d) => say(SAY, d ? 'broPages.numShortGear' : 'broPages.numGear'),
};
const STAT_WORD = {
  damage: (d) => say(SAY, d ? 'broPages.shortDamage' : 'broPages.statDamage'),
  dps: (d) => say(SAY, d ? 'broPages.shortDps' : 'broPages.statDps'),
  aspd: (d) => say(SAY, d ? 'broPages.shortAspd' : 'broPages.statAspd'),
  range: (d) => say(SAY, d ? 'broPages.shortRange' : 'broPages.statRange'),
  crit: (d) => say(SAY, d ? 'broPages.shortCrit' : 'broPages.statCrit'),
  critDmg: (d) => say(SAY, d ? 'broPages.shortCritDmg' : 'broPages.statCritDmg'),
  special: (d) => say(SAY, d ? 'broPages.shortSpecial' : 'broPages.statSpecial'),
  elem: (d) => say(SAY, d ? 'broPages.shortElem' : 'broPages.statElem'),
  def: (d) => say(SAY, d ? 'broPages.shortDef' : 'broPages.statDef'),
  armor: (d) => say(SAY, d ? 'broPages.shortArmor' : 'broPages.statArmor'),
  dodge: (d) => say(SAY, d ? 'broPages.shortDodge' : 'broPages.statDodge'),
  eres: (d) => say(SAY, d ? 'broPages.shortEres' : 'broPages.statEres'),
  move: (d) => say(SAY, d ? 'broPages.shortMove' : 'broPages.statMove'),
};
const word = (map, id, dense) => (Object.prototype.hasOwnProperty.call(map, id) ? map[id](dense) : String(id));
const fmt = (v) => Math.max(0, Math.floor(Number(v) || 0)).toLocaleString('en-US');

function Marks({ bp, wide, move }) {
  const marks = broMarks(bp, wide);
  if (!marks.length) return null;
  return (
    <div className="bt-bro3-marks" role="tablist" aria-label={say(SAY, 'broPages.marks')}>
      {marks.map((m) => (
        <button key={m.page} type="button" role="tab" aria-selected={m.on} className={'bt-bro3-mark' + (m.on ? ' is-on' : '') + (m.back ? ' is-back' : '')}
          data-bro-mark={m.page} data-bro-progress={m.page === 'progress' ? '' : undefined} data-bro-back={m.back ? '' : undefined} aria-label={m.back ? say(SAY, 'broPages.back') : word(PAGE_WORD, m.page)}
          onClick={stop(() => move({ to: m.page }))}>
          {m.back ? <span aria-hidden="true">{'‹ '}</span> : null}{word(PAGE_WORD, m.page)}
        </button>
      ))}
    </div>
  );
}

function Ratings({ d, inspect, held, move, dense }) {
  const sheet = React.useSyncExternalStore(subscribeSheet, sheetOwn, sheetOwn);
  if (!sheetLive(d.S)) return null;
  const row = inspect ? sheetRow(sheet, DRAW_STYLES.find((style) => STYLE_CAT[style] === inspect))
    : ownRow(sheet, d.activeSlot, true);
  if (!row) return null;
  return (
    <div className="bt-power-line" data-bro-ratings={row.cat}>
      <span data-rating="elo"><i>{say(SHEET, 'sheetDraw.elo')}</i><b>{sheetNum(row.elo)}</b></span>
      <button type="button" data-rating="atk" onClick={stop(() => move({ to: 'combat', weapon: inspect || held }))}>
        <i>{dense ? say(SHEET, 'sheetDraw.atk') : say(SAY, 'broPages.attack')}</i><b>{sheetNum(row.atk)}</b>
      </button>
      <button type="button" data-rating="def" onClick={stop(() => move({ to: 'combat', survival: true }))}>
        <i>{dense ? say(SHEET, 'sheetDraw.def') : say(SAY, 'broPages.defense')}</i><b>{sheetNum(row.def)}</b>
      </button>
    </div>
  );
}

/* ── 1. OVERVIEW (mockup 01) ── */
function Overview({ d, n, held, statsHeld, skills, move, open, dense }) {
  const nums = broOverviewNumbers(statsHeld.rows, d.worn, d.slots);
  const gear = nums[3];
  return (
    <div className="bt-at-glance">
      <div className="bt-bro3-you">
        <img className="bt-bro3-face" src={d.portrait} alt="" draggable={false} />
        <span className="bt-bro3-who">
          <b className="bt-bro3-name" data-bro-name="">{d.name}</b>
          {dense ? null : (
            <button type="button" className={'bt-bro3-title' + (d.title ? '' : ' is-none')} data-bro-title={d.title ? d.title.id : 'none'}
              aria-label={d.title ? say(CARD, 'broCard.titleAria', { title: d.title.text }) : say(CARD, 'broCard.noTitleAria')}
              onClick={stop(() => open(broTitleOpens(d.apOn)))}>
              {d.title && d.title.iconSrc ? <img src={d.title.iconSrc} alt="" draggable={false} /> : null}
              <span>{d.title ? d.title.text : say(SAY, 'broPages.noTitle')}</span>
            </button>
          )}
        </span>
        <span className="bt-bro3-lvcol">
          <span className="bt-bro3-lv" data-bro-level={d.level}>{say(SAY, 'broPages.level', { level: d.level })}</span>
          {/* the Points door's light (v2.3.3004) on the page that opens first: the coach's "Tap
              Points" and the points' flight aim at data-section="Build" (guideArrow.js) */}
          {n > 0 ? (
            <button type="button" className="bt-bro3-ptchip is-live" data-section="Build" data-bro-pointschip={n} data-bro-spend={n}
              aria-label={say(SAY, 'broPages.pointsChipAria', { n })} onClick={stop(() => open(BRO_TAPS.pointsChip))}>
              <span className="bt-pts-glow" data-pts-glow="tab" aria-hidden="true" />
              <img src={d.icon.points} alt="" draggable={false} />{say(SAY, 'broPages.pointsChip', { n: fmt(n) })}
            </button>
          ) : null}
        </span>
        <button type="button" className="bt-worn" data-worn-count={gear.value} onClick={stop(() => open('gear'))}>
          <img src={d.icon.equip} alt="" draggable={false} />{word(NUM_WORD, 'gear', dense)} <b>{gear.value}</b>
        </button>
      </div>
      <div className="bt-loadout">
        <button type="button" className="bt-summary" data-bro-details="" aria-label={say(SAY, 'broPages.detailsAria')}
          onClick={stop(() => move({ to: 'combat', weapon: held }))}>
          {nums.slice(0, 3).map((x) => (
            <span key={x.key} data-bro-num={x.key} data-v={x.value}>
              <b>{x.value}</b><i>{word(NUM_WORD, x.key, dense)}</i>
            </span>
          ))}
        </button>
        <div className="bt-bro3-tiles" role="group" aria-label={say(SAY, 'broPages.mastery')}>
          {skills.map(({ s: sk, k, cat, xpAttrs }) => {
            const w = BRO_WEAPONS.find((x) => x.cat === cat) || BRO_WEAPONS[0];
            const on = cat === held;
            /* "Equipped" only with a weapon in that hand's slot (broStats' has: an empty slot is
               "No sword equipped" on the Combat page, never "Equipped" here) */
            const eq = on && statsHeld.has;
            return (
              <button key={sk.key} type="button" className={'bt-bro3-tile' + (on ? ' is-on' : '')} data-bro-skill={cat} data-lvl={k.lvl}
                data-bro-held={on ? '' : undefined} data-bro-equipped={eq ? '' : undefined} aria-label={say(SAY, 'broPages.tileAria', { weapon: w.label, lvl: k.lvl })}
                {...xpAttrs} onClick={stop(() => move({ to: 'combat', weapon: cat }))}>
                <img src={sk.iconSrc} alt="" draggable={false} />
                <b>{word(WEAPON_WORD, cat)}</b>
                <span>{say(SAY, 'broPages.lv', { lvl: k.lvl })}</span>
                {eq ? <small>{say(SAY, 'broPages.equipped')}</small> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* Offense and Survival have distinct sources. No weapon selection, level or XP in Survival. */
function Combat({ bp, statsHeld, statsPick, skills, move, explain, dense, pointsDoor }) {
  const survival = !!bp.survival;
  const { groups } = broStatGroups(survival ? statsHeld.rows : statsPick.rows);
  const w = BRO_WEAPONS.find((x) => x.cat === statsPick.cat) || BRO_WEAPONS[0];
  const k = skills.find((x) => x.cat === statsPick.cat)?.k;
  const xpWords = !k ? null : k.xp ? say(SAY, 'broPages.xp', { prog: fmt(k.xp.prog), thresh: fmt(k.xp.thresh) }) : say(SAY, 'broPages.xpMax');
  const group = (g) => (
    <div key={g.id} className="bt-attribute-group" data-bro-group={g.id} role="group" aria-label={word(GROUP_WORD, g.id)}>
      {g.rows.map((r) => (
        <button key={r.key} type="button" className="bt-attribute" data-bro-stat={r.key} data-v={r.value}
          onClick={stop(() => explain(r.info, r.value))}>
          {survival && !dense ? <img src={r.icon} alt="" draggable={false} /> : null}
          <i>{word(STAT_WORD, r.key, dense)}</i><b>{r.value}</b>
        </button>
      ))}
    </div>
  );
  return (
    <div className="bt-fight-stats">
      <div className="bt-combat-choices">
        <div className="bt-skill-choices" role="group" aria-label={say(SAY, 'broPages.mastery')}>
          {skills.map(({ s: sk, cat, k: skill }) => {
            const active = !survival && cat === bp.weapon;
            const fill = skill.xp ? Math.max(0, Math.min(1, skill.xp.prog / Math.max(1, skill.xp.thresh))) : 1;
            return (
              <button type="button" key={cat} data-bro-pick={cat} aria-pressed={active} onClick={stop(() => move({ weapon: cat }))}>
                <img src={sk.iconSrc} alt="" draggable={false} />
                <span>{word(WEAPON_WORD, cat)}<small>{say(SAY, 'broPages.lv', { lvl: skill.lvl })}</small></span>
                {!survival && !dense ? <i aria-hidden="true" style={{ width: Math.round(fill * 100) + '%' }} /> : null}
              </button>
            );
          })}
        </div>
        <button className="bt-survival" type="button" data-bro-survival="" aria-pressed={survival}
          onClick={stop(() => move({ to: 'combat', survival: true }))}>
          <img src={HERO_PILL_ICON.def} alt="" draggable={false} />{say(SAY, 'broPages.survival')}
        </button>
        {/* v2.3.6683 (card UI2-bro): under the new frame Combat is Points' road (Progress's Points door),
            its glow while points wait */}
        {pointsDoor ? (
          <button type="button" className={'bt-bro3-pick' + (pointsDoor.n > 0 ? ' is-live' : '')} data-bro-row="points" data-section="Build"
            data-bro-spend={pointsDoor.n} onClick={stop(pointsDoor.open)}
            aria-label={say(CARD, 'broCard.points') + ': ' + (pointsDoor.n > 0 ? say(CARD, 'broCard.pointsSub', { n: fmt(pointsDoor.n) }) : say(CARD, 'broCard.pointsSpent'))}>
            {pointsDoor.n > 0 ? <span className="bt-pts-glow" data-pts-glow="tab" aria-hidden="true" /> : null}
            <span>{say(CARD, 'broCard.points')}{pointsDoor.n > 0 ? ' ' + fmt(pointsDoor.n) : ''}</span>
          </button>
        ) : null}
      </div>
      {!dense ? (
        <div className="bt-fight-heading">
          {survival ? say(SAY, 'broPages.character') : word(GROUP_WORD, 'offense')}
          {survival ? null : statsPick.has
            ? <span data-bro-xpnum={k?.xp ? `${Math.round(k.xp.prog)}/${Math.round(k.xp.thresh)}` : 'max'}>{xpWords}</span>
            : <span data-bro-noweapon={statsPick.cat}>{say(SAY, 'broPages.noWeapon', { weapon: w.label.toLowerCase() })}</span>}
        </div>
      ) : null}
      <div className={'bt-attributes' + (survival ? ' is-body' : '')}>
        {survival ? groups.slice(1).map(group) : group(groups[0])}
      </div>
    </div>
  );
}

/* ── 3. PROGRESS (mockup 02) ── */
function Progress({ d, n, open, dense }) {
  const sum = d.sum;
  const fill = sum ? broAchvFill(sum.earned, sum.total) : 0;
  const sub = {
    skills: say(CARD, 'broCard.lifeSub', { total: fmt(d.lifeTotal) }),
    titles: say(CARD, 'broCard.titlesSub', { n: sum ? sum.earned : 0 }),
    homestead: d.plots > 0 ? say(CARD, 'broCard.plotsReady', { n: d.plots }) : say(CARD, 'broCard.nothingReady'),
    pet: d.pet ? d.pet.customName : say(CARD, 'broCard.noPet'),
    clan: d.clanWords,
    points: n > 0 ? say(CARD, 'broCard.pointsSub', { n: fmt(n) }) : say(CARD, 'broCard.pointsSpent'),
    achievements: sum ? say(CARD, 'broCard.achvSub', { earned: sum.earned, total: sum.total }) : '–',
    equipment: say(CARD, 'broCard.equipSub', { worn: d.worn, slots: d.slots }),
  };
  const title = {
    skills: say(CARD, 'broCard.lifeSkills'), titles: say(CARD, 'broCard.titles'), homestead: say(CARD, 'broCard.homestead'),
    pet: say(CARD, 'broCard.pet'), clan: say(CARD, d.party ? 'broCard.party' : 'broCard.clan'), points: say(CARD, 'broCard.points'),
    achievements: say(CARD, 'broCard.achievements'), equipment: say(CARD, 'broCard.equipment'),
  };
  const icon = { skills: d.icon.life, titles: d.icon.titles, homestead: d.icon.farm, pet: d.icon.pet, clan: d.icon.clan,
    points: d.icon.points, achievements: d.icon.achv, equipment: d.icon.equip };
  const counters = (
    <>
      <span className="bt-bro3-ctr" data-bro-ctr="achv"><img src={d.icon.achv} alt="" draggable={false} /><b data-bro-achv-tile={sum ? `${sum.earned}/${sum.total}` : ''}>{sum ? `${sum.earned}/${sum.total}` : '–'}</b>{dense ? null : <i>{say(SAY, 'broPages.achievements')}</i>}</span>
      <span className="bt-bro3-ctr" data-bro-ctr="kills" data-bro-kills={d.kills || 0}><img src={ICON_KILLS} alt="" draggable={false} /><b>{compactCount(d.kills || 0)}</b>{dense ? null : <i>{say(SAY, 'broPages.kills')}</i>}</span>
      <span className="bt-bro3-ctr" data-bro-ctr="ap" data-bro-ap={d.ap}><span className="bt-bro3-star" aria-hidden="true">{'★'}</span><b>{compactCount(d.ap)}</b>{dense ? null : <i>{say(SAY, 'broPages.ap')}</i>}</span>
    </>
  );
  return (
    <>
      {d.apOn ? (
        <button type="button" className="bt-bro3-well bt-bro3-ctrs" data-bro-counters=""
          aria-label={say(SAY, 'broPages.counterAria', { achv: sum ? say(SAY, 'broPages.achvOf', { earned: sum.earned, total: sum.total }) : '–', kills: fmt(d.kills), ap: fmt(d.ap) })}
          onClick={stop(() => open(BRO_TAPS.counters))}>
          <span className="bt-bro3-ctrrow">{counters}</span>
          <span className="bt-bro3-bar" aria-hidden="true"><span style={{ width: `${Math.round(fill * 1000) / 10}%` }} /></span>
        </button>
      ) : (
        <div className="bt-bro3-well bt-bro3-ctrs" data-bro-counters=""><span className="bt-bro3-ctrrow">{counters}</span></div>
      )}
      <div className="bt-bro3-doors">
        {broDoors(d.apOn).map((door) => {
          const live = door.id === 'points' && n > 0;
          const extra = door.id === 'points' ? { 'data-section': 'Build', 'data-bro-spend': n }
            : door.id === 'skills' ? { 'data-key': NAV_KEYS.skills, 'data-key-at': 'inline' }
            : door.id === 'equipment' ? { 'data-bro-gear': '' } : null;
          const nn = door.id === 'points' ? n : door.id === 'skills' ? d.lifeTotal : door.id === 'equipment' ? d.worn
            : door.id === 'homestead' ? d.plots : (door.id === 'achievements' || door.id === 'titles') ? (sum ? sum.earned : 0) : undefined;
          return (
            <button key={door.id} type="button" className={'bt-bro3-door' + (live ? ' is-live' : '')} data-bro-row={door.id}
              data-bro-row-n={nn} aria-label={title[door.id] + (sub[door.id] ? ': ' + sub[door.id] : '')}
              onClick={stop(() => open(door.opens))} {...extra}>
              {live ? <span className="bt-pts-glow" data-pts-glow="tab" aria-hidden="true" /> : null}
              <img src={icon[door.id]} alt="" draggable={false} />
              <span className="bt-bro3-doort"><b>{title[door.id]}</b>{dense ? null : <small>{sub[door.id]}</small>}</span>
              {door.id === 'skills' && d.lifeNew ? <span className="bt-bro2-dot" data-skills-dot="" aria-hidden="true" /> : null}
              {door.opens === 'farm' ? null : <i className="bt-bro3-chev" aria-hidden="true">{'›'}</i>}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** The pages.  Props (all read by BroCard, the way today's card reads them):
 *   d          you: { portrait, name, level, title, apOn, sum, ap, kills, pet, plots, worn, slots,
 *              lifeTotal, lifeNew, party, clanWords, icon }
 *   n          the points waiting;  held  the weapon in your hand (its cat)
 *   bp         the pages' state { page, weapon } (broPages.js);  move(a)  its one transition
 *   statsHeld  broWeaponStats for the weapon in hand;  statsPick  for the picked weapon
 *   skills     [{ s, k, cat, xpAttrs }] the three combat skills (xpAttrs: the XP landing's marks)
 *   open(word) a door's `opens` word acted on;  explain(info, value)  a stat's explainer
 *   wide, dense  the shape (broPagesLayout) */
export function BroPages(props) {
  const { bp, wide, dense, move, only } = props;
  /* v2.3.6683 (card UI2-bro): `only` one page under the new frame's header (Combat's door), no marks */
  const shown = only ? [only] : broShownPages(bp, wide);
  return (
    <>
      {shown.map((page) => (
        <section key={page} className="bt-bro3-page" data-bro-pg={page} data-bro-weapon={page === 'combat' && !bp.survival ? props.statsPick.cat : undefined}
          data-bro-has={page === 'combat' ? (props.statsPick.has ? 1 : 0) : undefined}>
          {only ? null : <Marks bp={bp} wide={wide} move={move} />}
          {page !== 'progress' ? <Ratings d={props.d} inspect={page === 'combat' && !bp.survival ? bp.weapon : null}
            held={props.held} move={move} dense={dense} /> : null}
          {page === BRO_PAGES[0] ? <Overview {...props} />
            : page === 'combat' ? <Combat {...props} />
            : <Progress {...props} />}
        </section>
      ))}
    </>
  );
}

export default BroPages;
