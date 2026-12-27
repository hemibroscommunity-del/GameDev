import React, { useEffect, useState } from 'react';
import { COL, panelStyle, getState } from './common.js';
import { PetPortrait } from '@/ui/petPortrait.jsx';
import { petDisplayName, petKindName, petEffectiveLevel, cleanPetName, PET_NAME, PET_BIG_AT, PET_KINDS, worldSafeText, petKindOfOld, petXpView, petTradeView, TRAP_WORDS, petWardView, petHousePrice, PET_HOUSE } from '@/data/trapping.js';
import { ELEM_ICON_SRC } from '@/game/elemHits.js';   /* v2.3.3123: the ward's element */
import { storePetsEnabled, storeListPet } from '@/ui/storeApi.js';   /* v2.3.3122: sell a pet at the auction house */
import { claimSell, releaseSell } from '@/game/storeAnswer.js';   /* v2.3.5882: a pet's listing, one tap at a time (TRAPS §265) */
import { petbookOn, petList, activePet, sendPetActive, sendPetName, sendPetRelease, pethouseOn, sendPetHouseBuy, starterPetAvailable } from '@/game/petBook.js';
import { starterPetBus } from '../starterPetBus.js';
import { trapLevel, petlevelsOn, petwardsOn } from '@/game/trapping.js';
import { landLook } from '@/data/wheelLands.js';
import { OWNER_ICON } from '@/data/ownerIcons.js';   /* v2.3.3481: the Pet House row's picture */
import { SAY } from '@/data/say/pets.js';   /* v2.3.6330: its words, in the one table (docs/specs/player-words.md, W1) */
import { say, sayPieces } from '@/game/say.js';   /* v2.3.6330: a plain row goes through deskWords (v2.3.3615: "tap" reads "click" on a computer) */
import { ui2FrameOn } from '../ui2Frame.js';
import { PetsPage, PetsSubPage } from './PetsPage.jsx';   /* v2.3.6696 (card UI2-pets): the pages under the new dashboard */
import { petsJournal, PET_STAGES } from '@/game/petPages.js';

/* ═══ v2.3.3120: THE PETS PAGE ═══
 * Plan: docs/PET-TRAPPING-PLAN.md -- "Name, set active and release from a
 * Pets page (More -> Pets, with the paw-print icon).  All of it is done by the
 * server and kept."  The farm's Pet House opens it too.
 *
 * What it shows is the worker's record (pets_state -> S._petBook): every pet,
 * the one out with you, each one's level -- the level it WORKS at, which is
 * never above your Trapping level ("a traded pet above your Trapping level
 * works at your Trapping level until you catch up") -- and the Big and Golden
 * badges.  Every button asks the worker (game/petBook.js); nothing changes
 * here until its answer does.  Release asks twice: it is for good.
 *
 * Against an old worker (no caps.petbook) it lists the old pets, read-only.
 * Its own clock: it re-reads the record a few times a second.
 *
 * v2.3.3121 (Phase 2): each pet's XP bar (caps.petlevels -- the worker pays the
 * pet out with you a tenth of your kills' combat XP, up to your Trapping
 * level), and THE JOURNAL: every kind at both stages, 18 in all, your tries,
 * your catches, golden ones and your biggest -- a kind you have not caught is
 * its shape alone.  All of it from the record's `journal`. */
const POLL_MS = 400;
const STAGE_WORDS = { 1: say(SAY, 'pets.stageLow'), 2: say(SAY, 'pets.stageHigh') };   /* v2.3.6330: no "tap" in them, so read once at load */

function XpBar({ view }) {
  return (
    <div data-pet-xp={view.capped ? 'cap' : view.xp + '/' + view.need} style={{ marginTop: 5 }}>
      <div style={{ height: 5, borderRadius: 3, background: COL.well, overflow: 'hidden' }}>
        <div style={{ width: Math.round(view.frac * 100) + '%', height: '100%', borderRadius: 3,
          background: view.capped ? 'rgba(216,170,88,.45)' : 'linear-gradient(90deg,#5FBF86,#7EE0A8)' }} />
      </div>
      <div style={{ fontSize: 10, color: COL.muted, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{view.words}</div>
    </div>
  );
}

/* v2.3.6696: a cell of the journal as src/game/petPages.js petsJournal reads it (the one reading) */
function JournalCell({ c }) {
  const look = landLook(PET_KINDS[c.kind].home);
  return (
    <div data-journal-cell={c.kind + '.' + c.stage} data-journal-caught={c.caught ? 1 : 0}
      style={{ background: c.caught ? COL.slot : COL.well, border: '1px solid ' + COL.border, borderTop: '3px solid ' + ((look && look.color) || COL.border),
        borderRadius: 10, padding: '6px 5px 6px', textAlign: 'center', minWidth: 0, opacity: c.tried || c.caught ? 1 : 0.72 }}>
      <div style={{ display: 'grid', placeItems: 'center', height: 40 }}>
        <PetPortrait pet={{ kind: c.kind, stage: c.stage }} size={40} shadow={!c.caught} />
      </div>
      <div style={{ fontSize: 11, fontWeight: 800, lineHeight: 1.15, marginTop: 2, color: c.caught ? COL.text : COL.text2,
        minHeight: 26, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.name}</div>
      <div style={{ fontSize: 9.5, color: COL.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.land}</div>
      <div style={{ fontSize: 10.5, fontWeight: 800, marginTop: 3, color: c.caught ? '#7EE0A8' : COL.muted, fontVariantNumeric: 'tabular-nums' }}>
        {c.caught ? say(SAY, 'pets.cellCaught', { count: c.n }) : say(SAY, c.tried ? 'pets.cellNotCaught' : 'pets.cellNotTried')}
      </div>
      <div style={{ fontSize: 10, color: COL.text2, fontVariantNumeric: 'tabular-nums' }}>{say(SAY, 'pets.cellTries', { tries: c.tries })}</div>
      {c.gold > 0 ? <div style={{ fontSize: 10, fontWeight: 800, color: '#EAC675' }}>{say(SAY, 'pets.cellGolden', { gold: c.gold })}</div> : null}
      {c.big > 0 ? <div data-journal-big={c.big / 100} style={{ fontSize: 10, color: COL.text2 }}>{say(SAY, 'pets.cellBiggest', { pct: c.big })}</div> : null}
    </div>
  );
}

function Badge({ children, color, bg }) {
  return <span style={{ padding: '1px 7px', borderRadius: 999, background: bg || COL.well, fontSize: 11, fontWeight: 800, color: color || COL.text2 }}>{children}</span>;
}
function Btn({ on, onClick, children, primary, danger, ...rest }) {
  return (
    <button disabled={!on} onClick={(e) => { e.stopPropagation(); if (on) onClick(); }} {...rest}
      style={{ minHeight: 40, padding: '0 12px', borderRadius: 10, fontSize: 13, fontWeight: 800, fontFamily: 'inherit',
        cursor: on ? 'pointer' : 'default', flex: '1 1 0',
        border: on ? (primary ? '1px solid #EAC675' : danger ? '1px solid rgba(216,99,93,.55)' : '1px solid ' + COL.borderStrong) : '1px solid ' + COL.border,
        background: on ? (primary ? 'linear-gradient(180deg,#E2B765,#D2A14D)' : danger ? 'rgba(216,99,93,.14)' : COL.raised) : '#1A292F',
        color: on ? (primary ? COL.onAccent : danger ? '#F0A8A3' : COL.text) : COL.muted }}>
      {children}
    </button>
  );
}

/* v2.3.6696 (card UI2-pets): the choice on the frame's own switch (as GearTabChoice): dash/PetsPage.jsx, or
   today's page below (`?ui2=0`), its state handed down; tools/guards/pets-mount.test.mjs follows the tree */
const PetsChoice = () => {
  const frameOn = (() => { try { return ui2FrameOn(); } catch (e) { return false; } })();
  if (frameOn) return <PetsPage getS={getState} />;
  return <PetsWas getS={getState} />;
};
export { PetsChoice as PetsPanel };
export const PetsFramePage = () => <PetsSubPage getS={getState} />;

const PetsWas = ({ getS }) => {
  const [, force] = useState(0);
  const [open, setOpen] = useState(null);       /* the pet whose actions show */
  const [renaming, setRenaming] = useState('');
  const [naming, setNaming] = useState(false);
  const [releaseAsk, setReleaseAsk] = useState(null);
  /* v2.3.3122: selling one (pet trading, Phase 3) */
  const [selling, setSelling] = useState(null);
  const [price, setPrice] = useState('');
  const [sellMsg, setSellMsg] = useState(null);
  const [sellBusy, setSellBusy] = useState(false);
  const [houseAsk, setHouseAsk] = useState(false);   /* v2.3.3123: "Buy 10 more places?" */
  useEffect(() => {
    let lastRev = -1;
    const id = setInterval(() => {
      const S = getS();
      /* v2.3.3123: + your gold, so More room lights up the moment you can pay */
      const rev = S ? ((S._petBookRev || 0) * 7 + ((S._trap && S._trap.rev) || 0)) + '|' + Math.floor(Number(S.rpg && S.rpg.coins) || 0) : '';
      if (rev !== lastRev) { lastRev = rev; force((v) => (v + 1) % 1e9); }
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);
  const S = getS();
  const live = petbookOn(S);
  const book = S && S._petBook;
  const list = petList(S);
  const out = activePet(S);
  const T = trapLevel(S);
  const cap = (book && book.cap) || 30;
  const unavailable = !!(book && book.unavailable);
  const levels = petlevelsOn(S);
  const wards = petwardsOn(S);   /* v2.3.3123 */
  const J = petsJournal(book);   /* v2.3.6696: the journal, read in one place (src/game/petPages.js) */

  return (
    <div data-pets-panel="1" style={{ ...panelStyle, padding: '8px 10px 12px', color: COL.text, fontFamily: "'Source Sans 3',sans-serif" }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <img src="/icons/ui/pets-paw.webp?v=2.3.3526" alt="" draggable={false} style={{ width: 26, height: 26, objectFit: 'contain' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>
            <span data-pets-count={list.length}>{list.length}{live ? '/' + cap : ''}</span>
            <span style={{ color: COL.muted, fontWeight: 700, marginLeft: 5 }}>{say(SAY, 'pets.countTail')}</span></div>
          <div style={{ fontSize: 12, color: COL.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {out ? say(SAY, 'pets.withYou', { name: worldSafeText(petDisplayName(out.kind ? out : { ...out, kind: petKindOfOld(out) })) }) : say(SAY, 'pets.noneOut')}{say(SAY, 'pets.trapping', { level: T })}
          </div>
        </div>
      </div>
      {/* ═══ v2.3.3481: WITH NO PETS, HOW TO CATCH ONE COMES FIRST (the 2026-10-19 UI review) ═══
          These words came after the Pet House's More room, and upright they
          began at the fold: a new player at 0/30 was offered room for pets
          before being told how to get one.  So with no pets (or the record
          not ready) they follow the count; with pets, More room still sits
          above the list, where a long list cannot push it down. */}
      {starterPetAvailable(S) ? (
        <div style={{ display: 'flex', marginBottom: 8 }}>
          <Btn on primary data-pets-starter-btn="" onClick={() => starterPetBus.open(S)}>{say(SAY, 'pets.chooseStarter')}</Btn>
        </div>
      ) : null}
      {unavailable ? (
        <div style={{ fontSize: 13, color: COL.text2, padding: 12, background: COL.well, borderRadius: 10 }}>{say(SAY, 'pets.notReady')}</div>
      ) : list.length === 0 ? (
        <div data-pets-empty="1" style={{ fontSize: 13, color: COL.text2, padding: 12, background: COL.well, borderRadius: 10, lineHeight: 1.45, marginBottom: 8 }}>
          {/* v2.3.6330: one row, its "tap" said "click" on a computer by say() (was deskWords on its first half) */}
          {sayPieces(SAY, 'pets.emptyHow', { trap: <b key="trap" style={{ color: COL.accent }}>{say(SAY, 'pets.trapButton')}</b> })}
        </div>
      ) : null}
      {/* ═══ v2.3.3123: MORE ROOM IN THE PET HOUSE (Phase 4) ═══
          The plan's "The Pet House holds more for gold": 10 more places at the
          price the worker charges (data/trapping.js petHousePrice, its rule),
          asked once before the gold goes; the worker refuses a stale size, so
          a double tap never buys twice. */}
      {live && book && !unavailable && pethouseOn(S) && (() => {
        const hp = petHousePrice(cap);
        const coins = Math.floor(Number(S && S.rpg && S.rpg.coins) || 0);
        if (!(hp > 0)) {
          return <div data-pet-house="full" style={{ fontSize: 11, color: COL.muted, marginBottom: 8 }}>{say(SAY, 'pets.houseFull', { max: PET_HOUSE.CAP_MAX })}</div>;
        }
        return (
          <div data-pet-house={cap} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, padding: '6px 10px', background: COL.well, borderRadius: 10 }}>
            {/* v2.3.3481: the owner's pet house leads the row (their icon pick 6) */}
            <img src={OWNER_ICON.petHouse.src} alt="" draggable={false} width={OWNER_ICON.petHouse.w} height={OWNER_ICON.petHouse.h}
              data-pet-house-icon="" style={{ width: OWNER_ICON.petHouse.w, height: OWNER_ICON.petHouse.h, objectFit: 'contain', flex: 'none' }}
              onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: COL.text2, lineHeight: 1.35 }}>
              {/* v2.3.3481: the 2026-10-19 UI review -- "10 more places" never
                  said what the places are for: the row says pets, in words
                  (no "+" or "·"), the price still the worker's rule */}
              {houseAsk
                ? <span>{sayPieces(SAY, 'pets.houseAsk', { step: PET_HOUSE.STEP,
                    price: <b key="price" style={{ color: '#EAC675' }}>{say(SAY, 'pets.housePrice', { gold: hp.toLocaleString() })}</b> })}</span>
                : <span>{sayPieces(SAY, 'pets.houseOffer', { step: PET_HOUSE.STEP,
                    price: <b key="price" style={{ color: '#EAC675' }}>{say(SAY, 'pets.housePrice', { gold: hp.toLocaleString() })}</b>,
                    have: coins < hp ? <span key="have" style={{ color: COL.muted }}>{say(SAY, 'pets.houseHave', { coins: coins.toLocaleString() })}</span> : null })}</span>}
            </div>
            {houseAsk ? (
              <>
                <Btn on={coins >= hp} primary data-pet-house-yes={cap} onClick={() => { sendPetHouseBuy(S, cap); setHouseAsk(false); }}>{say(SAY, 'pets.houseBuy')}</Btn>
                <Btn on onClick={() => setHouseAsk(false)}>{say(SAY, 'pets.houseKeep')}</Btn>
              </>
            ) : (
              <Btn on={coins >= hp} data-pet-house-buy={cap} onClick={() => { if (coins >= hp) setHouseAsk(true); }}>{say(SAY, 'pets.houseMore')}</Btn>
            )}
          </div>
        );
      })()}
      {sellMsg && sellMsg.ok && !selling ? (
        <div data-pet-listed="1" style={{ fontSize: 12, color: '#7EE0A8', padding: '6px 10px', background: COL.well, borderRadius: 10, marginBottom: 8 }}>
          {say(SAY, 'pets.listedNote', { text: sellMsg.text })}
        </div>
      ) : null}
      {!unavailable && list.length > 0 && list.map((p) => {
        const isOut = out && out.id === p.id;
        const kind = p.kind || petKindOfOld(p);
        const pp = p.kind ? p : { ...p, kind, lv: p.level };
        const lvShown = petEffectiveLevel(pp, T);
        const held = (pp.lv || 1) > lvShown;
        const big = Number(p.size) >= PET_BIG_AT;
        const isOpen = open === p.id;
        const clean = cleanPetName(renaming);
        return (
          <div key={p.id} data-pet-row={p.id} onClick={() => { setOpen(isOpen ? null : p.id); setNaming(false); setReleaseAsk(null); setRenaming(''); setSelling(null); setSellMsg(null); }}
            style={{ background: isOut ? COL.accentFill : COL.slot, border: '1px solid ' + (isOut ? COL.edgeWarm : COL.border), borderRadius: 12,
              padding: '8px 10px', marginBottom: 6, cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 48, height: 48, borderRadius: 10, background: COL.well, display: 'grid', placeItems: 'center', flex: 'none' }}>
                <PetPortrait pet={pp} size={44} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{worldSafeText(petDisplayName(pp))}</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
                  <Badge color={COL.accent}>{held ? say(SAY, 'pets.levelHeld', { lv: lvShown, own: pp.lv }) : say(SAY, 'pets.level', { lv: lvShown })}</Badge>
                  {p.name ? <Badge>{petKindName(kind, p.stage)}</Badge> : null}
                  {isOut ? <Badge color="#7EE0A8">{say(SAY, 'pets.badgeOut')}</Badge> : null}
                  {p.gold ? <Badge color="#EAC675" bg="rgba(234,198,117,.15)">{say(SAY, 'pets.badgeGolden')}</Badge> : null}
                  {big ? <Badge color="#7EE0A8" bg="rgba(126,224,168,.12)">{say(SAY, 'pets.badgeBig')}</Badge> : null}
                </div>
                {levels && live && p.kind ? <XpBar view={petXpView(pp, T)} /> : null}
                {/* v2.3.3123: THE LAND WARD -- what this pet softens, and how
                    much at the level it works at (the worker's rule,
                    data/trapping.js petWardView); only the pet out with you
                    wards, so the others say "when out" */}
                {wards && live && p.kind && (() => {
                  const wv = petWardView(pp, T);
                  if (!wv) return null;
                  const icon = ELEM_ICON_SRC['elem-' + wv.el];
                  return (
                    <div data-pet-ward={wv.pct} style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: 11,
                      color: isOut ? '#7EE0A8' : COL.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {icon ? <img src={icon} alt="" draggable={false} style={{ width: 14, height: 14, flex: 'none' }} /> : null}
                      <span>{wv.words}{isOut ? '' : say(SAY, 'pets.wardWhenOut')}</span>
                    </div>
                  );
                })()}
              </div>
              {/* v2.3.6699: the default dashboard opens this list from the
                 equipped pet bar. Put Rename right on the closed row. */}
              {live && !isOpen ? <button type="button" data-pet-rename={p.id}
                onClick={(e) => { e.stopPropagation(); setOpen(p.id); setReleaseAsk(null); setSelling(null); setNaming(true); setRenaming(p.name || ''); }}
                style={{ flex: 'none', minHeight: 44, padding: '0 10px', borderRadius: 10, fontSize: 13,
                  fontWeight: 800, fontFamily: 'inherit', color: COL.text, background: COL.raised,
                  border: '1px solid ' + COL.borderStrong }}>{say(SAY, 'pets.rename')}</button> : null}
            </div>
            {isOpen && live && (
              <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8 }}>
                {held && <div style={{ fontSize: 11, color: COL.muted, marginBottom: 6 }}>{say(SAY, 'pets.heldNote', { lv: lvShown, own: pp.lv })}</div>}
                {naming ? (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input data-pet-name-input={p.id} autoFocus value={renaming} maxLength={PET_NAME.MAX + 4}
                      placeholder={petKindName(kind, p.stage)} onChange={(e) => setRenaming(e.target.value)}
                      style={{ flex: 1, minWidth: 0, minHeight: 40, padding: '0 10px', borderRadius: 10, fontSize: 15, fontFamily: 'inherit',
                        background: COL.well, color: COL.text, border: '1px solid ' + (renaming && !clean ? COL.danger : COL.borderStrong) }} />
                    <Btn on={!!clean || (renaming === '' && !!p.name)} primary data-pet-name-save={p.id} onClick={() => { if ((clean || (renaming === '' && p.name)) && sendPetName(S, p.id, renaming === '' ? '' : clean)) { setNaming(false); setRenaming(''); } }}>{say(SAY, renaming === '' && p.name ? 'pets.nameReset' : 'pets.nameSave')}</Btn>
                  </div>
                ) : releaseAsk === p.id ? (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: '#F0A8A3', flex: '2 1 0' }}>{say(SAY, 'pets.releaseAsk', { name: worldSafeText(petDisplayName(pp)) })}</span>
                    <Btn on danger data-pet-release-yes={p.id} onClick={() => { sendPetRelease(S, p.id); setReleaseAsk(null); setOpen(null); }}>{say(SAY, 'pets.releaseYes')}</Btn>
                    <Btn on onClick={() => setReleaseAsk(null)}>{say(SAY, 'pets.releaseKeep')}</Btn>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Btn on primary={!isOut} data-pet-active={p.id} onClick={() => sendPetActive(S, isOut ? null : p.id)}>{say(SAY, isOut ? 'pets.putAway' : 'pets.takeOut')}</Btn>
                    <Btn on data-pet-rename={p.id} onClick={() => { setNaming(true); setRenaming(p.name || ''); }}>{say(SAY, 'pets.rename')}</Btn>
                    <Btn on danger data-pet-release={p.id} onClick={() => setReleaseAsk(p.id)}>{say(SAY, 'pets.release')}</Btn>
                  </div>
                )}
                {naming && renaming && !clean ? <div style={{ fontSize: 11, color: '#E59A94', marginTop: 4 }}>{say(SAY, 'pets.nameRule')}</div> : null}
                {/* ═══ v2.3.3122: TRADE AND SELL ═══
                    Whether this pet may change hands now, in words (the
                    worker's rule, data/trapping.js petTradeView), and -- when
                    it may -- putting it up at the auction house for a price.
                    The worker takes it out of the record and holds it in the
                    listing; it comes back if it does not sell.  Trading one
                    is in the trade window (its pet lane). */}
                {p.kind && (() => {
                  const tv = petTradeView(p, book && book.active, Date.now());
                  const sellOn = storePetsEnabled();
                  const pr = Math.floor(Number(price) || 0);
                  return (
                    <div data-pet-trade={tv.ok ? 'ok' : tv.why} style={{ marginTop: 8 }}>
                      <div style={{ fontSize: 11, color: tv.ok ? '#7EE0A8' : COL.muted }}>{tv.words}</div>
                      {tv.ok && sellOn && selling !== p.id && (
                        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                          <Btn on data-pet-sell={p.id} onClick={() => { setSelling(p.id); setPrice(''); setSellMsg(null); }}>{say(SAY, 'pets.sell')}</Btn>
                        </div>
                      )}
                      {tv.ok && sellOn && selling === p.id && (
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
                          <input data-pet-price={p.id} value={price} inputMode="numeric" pattern="[0-9]*" placeholder={say(SAY, 'pets.pricePlaceholder')}
                            onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))}
                            style={{ flex: 1, minWidth: 0, minHeight: 40, padding: '0 10px', borderRadius: 10, fontSize: 16, fontFamily: 'inherit',
                              background: COL.well, color: COL.text, border: '1px solid ' + COL.borderStrong }} />
                          <Btn on={pr >= 1 && !sellBusy} primary data-pet-list={p.id} onClick={async () => {
                            /* v2.3.5882 (card K3 PR 3): the store's one-tap lock, held
                               by the pet's id until the answer (TRAPS §265; as
                               ItemDetailPopup's sale).  sellBusy is a render away, so
                               two taps in one frame both sent; a second tap while the
                               listing is out now sends nothing.  Freed on every
                               answer, refusal or error */
                            const lk = 'pet:' + p.id;
                            if (!claimSell(lk, Date.now())) return;
                            setSellBusy(true);
                            let r = null;
                            try { r = await storeListPet(p.id, pr); } finally { releaseSell(lk); }
                            setSellBusy(false);
                            if (r && r.ok) { setSellMsg({ ok: true, text: say(SAY, 'pets.listedFor', { price: pr }) }); setSelling(null); setOpen(null); }
                            else setSellMsg({ ok: false, text: (r && r.reason && TRAP_WORDS[r.reason]) || (r && r.error) || say(SAY, 'pets.notListed') });
                          }}>{say(SAY, 'pets.listButton')}</Btn>
                        </div>
                      )}
                      {sellMsg && selling === p.id ? <div style={{ fontSize: 11, marginTop: 4, color: sellMsg.ok ? '#7EE0A8' : '#E59A94' }}>{sellMsg.text}</div> : null}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        );
      })}
      {live && list.length > 0 && (
        <div style={{ fontSize: 11, color: COL.muted, marginTop: 6, lineHeight: 1.4 }}>
          {say(SAY, 'pets.footNote', { ward: wards ? say(SAY, 'pets.footWard') : '' })}
        </div>
      )}
      {/* v2.3.3121: THE JOURNAL -- every kind at both stages */}
      {live && book && !unavailable && (
        <div data-pets-journal={J.caught} style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.10em', textTransform: 'uppercase', color: COL.muted }}>{say(SAY, 'pets.journalTitle')}</div>
            <div style={{ fontSize: 11, color: COL.text2, fontVariantNumeric: 'tabular-nums' }}>{J.words}</div>
          </div>
          {PET_STAGES.map((st) => (
            <div key={st} style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: COL.text2, margin: '2px 2px 4px' }}>{STAGE_WORDS[st]}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 5 }}>
                {J.cells[st].map((c) => <JournalCell key={c.kind + st} c={c} />)}
              </div>
            </div>
          ))}
          <div style={{ fontSize: 11, color: COL.muted, lineHeight: 1.4 }}>{say(SAY, 'pets.journalNote')}</div>
        </div>
      )}
    </div>
  );
};

export default PetsChoice;
