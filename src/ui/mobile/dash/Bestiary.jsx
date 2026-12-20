/* The field guide describes variants. Defeats, discoveries and loot still
   belong to the Codex's monster families. Opening a guide page never marks
   a family seen and never requests a monster's combat sheets. */
import React, { useState } from 'react';
import { BESTIARY } from '@/data/bestiary.js';
import { CODEX_ELEMENTS } from '@/data/monsterCodex.js';
import { landLook } from '@/data/wheelLands.js';
import { codexLandName } from '@/game/codexView.js';
import { assetUrl } from '@/game/assetUrl.js';
import { SAY } from '@/data/say/codexPages.js';
import { SAY as GRID } from '@/data/say/codexGrid.js';
import { say } from '@/game/say.js';
import './bestiary.css';

function Portrait({ entry }) {
  const tile = Number(entry.id.slice(1));
  return <span className="bt-be-art" aria-hidden="true" style={{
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
      <Portrait entry={BESTIARY[0]} />
      <span>{say(SAY, 'codexPages.bestiary')}</span>
      <span className="bt-be-total">{BESTIARY.length}</span>
      <span aria-hidden="true">{'›'}</span>
    </button>
  );
}

function FieldPage({ entry }) {
  const [notes, setNotes] = useState(false);
  return (
    <article className="bt-be-page" data-bestiary-entry={entry.id} style={{ '--be-ink': landLook(entry.land).color }}>
      <div className="bt-be-specimen">
        <Portrait entry={entry} />
        <button type="button" className="bt-be-notes" data-bestiary-notes="" aria-pressed={notes}
          onClick={() => setNotes(!notes)}>{notes ? say(SAY, 'codexPages.bestiaryFight') : say(SAY, 'codexPages.bestiaryNotes')}</button>
      </div>
      <div className="bt-be-copy" data-bestiary-copy={notes ? 'notes' : 'combat'}>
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
      </div>
    </article>
  );
}

export function Bestiary({ onClose }) {
  const [land, setLand] = useState('');
  const [page, setPage] = useState(0);
  const [index, setIndex] = useState(null);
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
      {entry ? <FieldPage key={entry.id} entry={entry} /> : (
        <div className="bt-be-grid">
          {entries.slice(page * perPage, (page + 1) * perPage).map((e, i) => (
            <button type="button" key={e.id} style={{ '--be-ink': landLook(e.land).color }} data-bestiary-card={e.id}
              onClick={() => setIndex(page * perPage + i)}>
              <Portrait entry={e} />
              <span>{e.name}</span>
              <img src={CODEX_ELEMENTS[e.element].icon} alt={CODEX_ELEMENTS[e.element].name} draggable={false} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
