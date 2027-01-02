/* The guide is available before a fight. Species totals come from kill
   credits only. It draws one portrait atlas, never the combat sheets. */
import { WORLD_CUTOFF } from '@/game/worldCutoff.js';
import React, { useEffect, useState } from 'react';
import { BESTIARY } from '@/data/bestiary.js';
import { codexDropsFor } from '@/data/codexDrops.js';
import { codexFresh, codexSeen } from '@/game/monsterCodex.js';
import { chipPage } from '@/game/codexGrid.js';
import { CODEX_ELEMENTS } from '@/data/monsterCodex.js';
import { landLook } from '@/data/wheelLands.js';
import { codexLandName } from '@/game/codexView.js';
import { assetUrl } from '@/game/assetUrl.js';
import { SAY } from '@/data/say/codexPages.js';
import { SAY as GRID } from '@/data/say/codexGrid.js';
import { SAY as CX } from '@/data/say/monsterCodex.js';
import { say } from '@/game/say.js';
import './bestiary.css';

export function FieldPortrait({ entry, size }) {
  if (WORLD_CUTOFF) return (
    <span className="bt-be-art" aria-hidden="true" style={{
      width: size, display: 'inline-grid', placeItems: 'center', fontSize: 10,
    }}>{entry.id}</span>
  );
  const tile = Number(entry.id.slice(1));
  return <span className="bt-be-art" aria-hidden="true" style={{
    width: size,
    backgroundImage: 'url("' + assetUrl('/sprites/bestiary/portraits.png') + '")',
    backgroundPosition: (tile % 6) * 20 + '% ' + Math.floor(tile / 6) * 20 + '%',
  }} />;
}

function Element({ id }) {
  const element = CODEX_ELEMENTS[id];
  return <span className="bt-be-element"><img src={element.icon} alt="" draggable={false} />{element.name}</span>;
}

export function BestiaryDoor({ onClick }) {
  return (
    <button type="button" className="bt-be-door" data-bestiary-open="" onClick={onClick}>
      <FieldPortrait entry={BESTIARY[1]} />
      <span>{say(SAY, 'codexPages.bestiaryDoor')}</span>
      <span className="bt-be-total">{BESTIARY.length}</span>
      <span aria-hidden="true">{'›'}</span>
    </button>
  );
}

function FieldPage({ entry, S, drops, setDrops, onItem }) {
  const [notes, setNotes] = useState(false);
  const [page, setPage] = useState(0);
  const caps = S?._serverCaps;
  const kills = S?._codex?.f?.[entry.id] || 0;
  useEffect(() => { if (kills) codexSeen(S, entry.id); }, [S, entry.id, kills]);
  const loot = drops && chipPage(codexDropsFor(entry.id, {
    shared: !!caps?.killroll, crack: caps ? !!caps.shardcrack : true,
  }), page);
  return (
    <article className="bt-be-page" data-bestiary-entry={entry.id} style={{ '--be-ink': landLook(entry.land).color }}>
      <div className="bt-be-specimen">
        <FieldPortrait entry={entry} />
        {kills > 0 && <span className="bt-be-count" data-bestiary-kills={kills}>{'×'}{kills}</span>}
        {drops ? <div className="bt-be-pager">
          <button type="button" disabled={!loot.page} data-bestiary-loot-prev="" onClick={() => setPage(loot.page - 1)}
            aria-label={say(SAY, 'codexPages.bestiaryPreviousDrops')}>{'‹'}</button>
          <span aria-live="polite">{loot.page + 1}{'/'}{loot.pages}</span>
          <button type="button" disabled={loot.page + 1 >= loot.pages} data-bestiary-loot-next="" onClick={() => setPage(loot.page + 1)}
            aria-label={say(SAY, 'codexPages.bestiaryNextDrops')}>{'›'}</button>
        </div> : <button type="button" className="bt-be-notes" data-bestiary-notes="" aria-pressed={notes}
          onClick={() => setNotes(!notes)}>{notes ? say(SAY, 'codexPages.bestiaryFight') : say(SAY, 'codexPages.bestiaryNotes')}</button>}
        <button type="button" className="bt-be-drops" data-bestiary-drops="" aria-pressed={drops}
          onClick={() => { setPage(0); setNotes(false); setDrops(!drops); }}>
          {say(SAY, drops ? 'codexPages.bestiaryFight' : 'codexPages.bestiaryDrops')}
        </button>
      </div>
      {drops ? <div className="bt-be-loot" data-bestiary-copy="drops">
        {loot.slots.filter(Boolean).map(row => {
          const Row = onItem ? 'button' : 'div';
          return <Row key={row.id} className="bt-be-row" data-bestiary-drop={row.id}
            {...(onItem ? { type: 'button', onClick: () => onItem(entry.id, row.key) } : {})}>
            <img src={row.icon} alt="" draggable={false} />
            <span>{row.name}</span><strong>{row.pct}</strong>
          </Row>;
        })}
      </div> : <div className="bt-be-copy" data-bestiary-copy={notes ? 'notes' : 'combat'}>
        <div className="bt-be-match">
          <Element id={entry.element} />
          <span>{say(SAY, 'codexPages.bestiaryWeak')}</span>
          <Element id={entry.weakness} />
        </div>
        <div className="bt-be-combat">
          <h4>{entry.attack}{entry.id !== 'M000' && <span>{' · '}{say(SAY, 'codexPages.bestiaryLevel')}</span>}</h4>
          <p><b>{say(SAY, 'codexPages.bestiaryWatch')}</b>{' '}{entry.cue}</p>
          <p><b>{say(SAY, 'codexPages.bestiaryCounter')}</b>{' '}{entry.counter}</p>
        </div>
        <div className="bt-be-history">
          <h4>{codexLandName(entry.land)} <span>{'· '}{entry.type}</span></h4>
          <p>{entry.description}</p>
        </div>
      </div>}
    </article>
  );
}

export function Bestiary({ S, onClose, initialId, onItem, showDrops = false }) {
  const [land, setLand] = useState('');
  const [page, setPage] = useState(0);
  const [index, setIndex] = useState(() => {
    const i = BESTIARY.findIndex(e => e.id === initialId);
    return i < 0 ? null : i;
  });
  const [drops, setDrops] = useState(showDrops);
  const entries = land ? BESTIARY.filter(e => e.land === land) : BESTIARY;
  const entry = index === null ? null : entries[index];
  const perPage = 6;
  const pages = Math.ceil(entries.length / perPage);
  const at = entry ? index : page;
  const total = entry ? entries.length : pages;
  const step = n => entry ? setIndex(at + n) : setPage(at + n);
  const showIndex = () => { setPage(Math.floor(index / perPage)); setIndex(null); };
  return (
    <div className="bt-bestiary" data-bestiary="" aria-label={say(SAY, 'codexPages.bestiary')}>
      <div className="bt-be-bar">
        {entry ? <>
          <button type="button" data-bestiary-index="" onClick={showIndex}>{'‹ '}{say(SAY, 'codexPages.bestiaryList')}</button>
          <h3 aria-live="polite">{entry.name}</h3>
        </> : <>
          {onClose ? <button type="button" data-bestiary-close="" onClick={onClose}>{say(GRID, 'codexGrid.back')}</button> : null}
          <select aria-label={say(SAY, 'codexPages.bestiaryLand')} value={land} data-bestiary-land=""
            onChange={e => { setLand(e.target.value); setPage(0); }}>
            <option value="">{say(SAY, 'codexPages.bestiaryAll')}{' ('}{BESTIARY.length}{')'}</option>
            {[...new Set(BESTIARY.map(e => e.land))].map(id => <option key={id} value={id}>{codexLandName(id)}</option>)}
          </select>
        </>}
        <button type="button" className="bt-be-arrow" disabled={!at} onClick={() => step(-1)} data-bestiary-prev=""
          aria-label={entry ? say(SAY, 'codexPages.bestiaryPrev') : say(GRID, 'codexGrid.prevPage')}>{'‹'}</button>
        <span className="bt-be-position" aria-live="polite">{at + 1}{' / '}{total}</span>
        <button type="button" className="bt-be-arrow" disabled={at >= total - 1} onClick={() => step(1)} data-bestiary-next=""
          aria-label={entry ? say(SAY, 'codexPages.bestiaryNext') : say(GRID, 'codexGrid.nextPage')}>{'›'}</button>
      </div>
      {entry ? <FieldPage key={entry.id} entry={entry} S={S} drops={drops} setDrops={setDrops} onItem={onItem} /> : (
        <div className="bt-be-grid">
          {entries.slice(page * perPage, (page + 1) * perPage).map((e, i) => (
            <button type="button" key={e.id} style={{ '--be-ink': landLook(e.land).color }} data-bestiary-card={e.id}
              onClick={() => setIndex(page * perPage + i)}>
              <FieldPortrait entry={e} />
              <span>{e.name}</span>
              <img src={CODEX_ELEMENTS[e.element].icon} alt={CODEX_ELEMENTS[e.element].name} draggable={false} />
              {S?._codex?.f?.[e.id] > 0 && <span className="bt-be-count" data-bestiary-kills={S._codex.f[e.id]}>
                {codexFresh(S, e.id).length ? say(CX, 'monsterCodex.cardNew') : '×' + S._codex.f[e.id]}
              </span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
