/* v2.3.7240: full-width standings and the All Ranks picker. RanksDrum
   owns the navigation, the worker data, value formatting and inspection. */
import React from 'react';
import { medalOf } from '@/game/ranksPage.js';
import { rankTileFit, standingsFit } from '@/game/ranksDrum.js';
import { say } from '@/game/say.js';
import { SAY } from '@/data/say/ranksDrum.js';
import { SAY as LB } from '@/data/say/leaderboard.js';
import { LB_ART, useBoardFaces } from './BoardRow.jsx';
import './rankTiles.css';

function panelVars(fit) {
  return {
    '--rk-inset': fit.inset + 'px', '--rk-gap': fit.gap + 'px',
    '--rk-header': fit.header + 'px', '--rk-font': fit.font + 'px',
    '--rk-face': fit.face + 'px', '--rk-foot': fit.footer + 'px',
    '--rk-slots': fit.slots,
  };
}

export function RankPicker({ room, groups, group, current, byId, Icon, groupWord, shortWord, step }) {
  const active = groups.find((g) => g.id === group) || groups[0];
  const fit = rankTileFit(room, active.boards.length);
  return (
    <div className="bt-ranks bt-ranks-picker" data-drum-dir="" style={panelVars(fit)}
      data-compact={fit.compact} data-beside={fit.beside}>
      <div className="rk-tabs" role="group" aria-label={say(SAY, 'ranksDrum.dirOpen')}>
        {groups.map((g) => (
          <button key={g.id} type="button" aria-pressed={g.id === active.id} data-rank-group={g.id}
            onClick={() => step({ type: 'group', group: g.id })}>{groupWord(g.id)}</button>
        ))}
        <button type="button" className="rk-close rk-button" data-esc="" data-dir-close=""
          aria-label={say(SAY, 'ranksDrum.close')} onClick={() => step({ type: 'close' })}>✕</button>
      </div>
      <div className="rk-tiles" data-dir-box={active.id} style={{
        gridTemplateColumns: 'repeat(' + fit.cols + ', minmax(0, 1fr))',
        gridTemplateRows: 'repeat(' + fit.rows + ', minmax(0, 1fr))',
      }}>
        {active.boards.map((id) => {
          const b = byId(id);
          return (
            <button key={id} type="button" className="rk-tile" data-dir-chip={id}
              aria-pressed={id === current} title={b.full || b.label} aria-label={b.full || b.label}
              onClick={() => step({ type: 'board', board: id })}>
              <Icon icon={b.icon} art={b.art} px={fit.icon} />
              <span className="rk-label">{shortWord(b)}</span>
              {id === current ? <span data-dir-here="" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Portrait({ src, name }) {
  return <span className="rk-face" data-board-face={src ? 'bust' : 'initial'} aria-hidden="true">
    {src ? <img alt="" src={src} draggable={false} /> : String(name).trim().slice(0, 1).toUpperCase()}
  </span>;
}

function You() {
  return <span className="rk-you">{say(LB, 'leaderboard.you')}</span>;
}

function Place({ row, rank, mine, value, src, onTap, showFace }) {
  const gone = !!row.gone;
  const name = row.name || row.id || row.pid || say(LB, 'leaderboard.unnamed');
  return (
    <button type="button" className="rk-place" data-drum-row={rank} data-drum-mine={mine ? '1' : undefined}
      disabled={gone} data-drum-gone={gone ? '1' : undefined} onClick={onTap}
      aria-label={gone ? say(LB, 'leaderboard.deletedRow', { name }) : undefined}>
      <span className="rk-rank" data-drum-rank="" data-medal={gone ? null : medalOf(rank)}>{rank}</span>
      {showFace ? <Portrait src={src} name={name} /> : null}
      <span className="rk-player">
        <span data-drum-name="" className="rk-label">{name}</span>
        {mine ? <You /> : null}
      </span>
      <span data-drum-value="" className="rk-score">{value}</span>
      <span className="rk-arrow" aria-hidden="true" />
    </button>
  );
}

function PageControls({ page, pages, onPage, find, rank, score, portrait, cueWord }) {
  const jump = find && find.go === 'find';
  return (
    <div className="rk-controls">
      <div className="rk-pager" data-drum-pager="">
        <button type="button" data-drum-prev="" aria-label={say(SAY, 'ranksDrum.prev')}
          disabled={page === 1} onClick={() => onPage(page - 1, pages)}>‹</button>
        <span data-drum-page={page}>{say(SAY, 'ranksDrum.page', { n: page, of: pages })}</span>
        <button type="button" data-drum-next="" aria-label={say(SAY, 'ranksDrum.next')}
          disabled={page === pages} onClick={() => onPage(page + 1, pages)}>›</button>
      </div>
      {jump ? (
        <button type="button" className="rk-jump" data-drum-you={rank} data-drum-find="find"
          aria-label={say(SAY, 'ranksDrum.jump', { rank, value: score })} onClick={() => onPage(find.to, pages)}>
          <Portrait src={portrait} name="" />
          <You />
          <span data-drum-you-rank="">#{rank}</span>
          <span data-drum-you-score="">{score}</span>
          {cueWord ? <span className="rk-label rk-gap" data-drum-cue="gap">{cueWord}</span> : null}
        </button>
      ) : page > 1 ? (
        <button className="rk-button rk-top" type="button" data-drum-find="top"
          onClick={() => onPage(1, pages)}>{say(SAY, 'ranksDrum.topFive')}</button>
      ) : null}
      {!rank ? <span className="rk-label rk-unranked" data-drum-you-none="">{say(LB, 'leaderboard.notRanked')}</span> : null}
    </div>
  );
}

export function Standings({ room, board, Icon, title, fish, nextFish, page, pages, total, first, rows, valueOf,
  me, portrait, find, cueWord, onPage, onPick, tapRow, empty, toast }) {
  const fit = standingsFit(room, total);
  /* Only the visible peers need a render. Our live portrait is already
     available, including on record boards without a look. */
  const faces = useBoardFaces(rows.map((r, i) => (!fit.showFaces || first + i === me.rank || r.gone ? null : r)));
  const controls = pages > 1 ? (
    <PageControls page={page} pages={pages} onPage={onPage} find={find} rank={me.rank}
      score={me.row ? valueOf(me.row) : null} portrait={portrait} cueWord={cueWord} />
  ) : null;
  return (
    <div className="bt-ranks" data-drum-centre="" data-wide={fit.wide} data-compact={fit.compact}
      data-narrow={fit.narrow} style={panelVars(fit)}>
      <div className="rk-head">
        <div className="rk-title">
          {board.id === 'power' ? <img src={LB_ART('crown')} alt="" draggable={false} />
            : <Icon icon={board.icon} art={board.art} px={fit.compact ? 20 : 24} />}
          {fish ? (
            <button className="rk-label" type="button" data-drum-fish={fish}
              aria-label={say(SAY, 'ranksDrum.fishNext')} onClick={nextFish}>{title} ›</button>
          ) : <span className="rk-label" data-drum-head-line="">{title}</span>}
        </div>
        {fit.wide ? controls : null}
        <button type="button" className="rk-button rk-all" data-drum-dir-open="" onClick={onPick}>
          <span className="rk-grid-icon" aria-hidden="true" />{say(SAY, 'ranksDrum.dirTitle')}
        </button>
      </div>
      <div className="rk-list" data-drum-rows={page}>
        {!rows.length ? <span data-drum-empty="" role="status">{empty}</span> : null}
        {rows.map((r, i) => {
          const rank = first + i;
          const mine = rank === me.rank;
          return <Place key={rank} row={r} rank={rank} mine={mine} showFace={fit.showFaces} src={mine ? portrait : faces[i]}
            value={valueOf(r)} onTap={() => tapRow(r)} />;
        })}
      </div>
      {!fit.wide ? controls : null}
      {toast ? <div className="rk-toast" data-drum-toast="" role="status">{say(SAY, 'ranksDrum.thatsYou')}</div> : null}
    </div>
  );
}
