/* ═══ v2.3.6985: EACH STAT'S PARTNER ON ITS CARD (card PTS PR 6) ═══
 *
 * The owner, 2026-12-02: "each allocable skill should have a reason why it
 * could be the most preferred ... It could reach full synergy potential with
 * certain items equipped or combinations of things and remain somewhat
 * underpowered until then though."  The design: docs/specs/six-points.md (b)
 * and (g) 5: the Points window's row for each stat says its partner and
 * whether you have it.
 *
 * On Bro · Power's cards (Menus3Power.jsx), under the stat's points: "Full ·
 * chest armour" (gold) when the character has it, "4/5 · chest armour"
 * (muted) when not; the line under the cards, for the card last touched, says
 * it whole ("4/5 now: full with chest armour on.").  The answer is the page's
 * own copy of the worker's rule (data/partners.js partnerHas: the gear worn,
 * the weapon's rung, hardness and gems, the mana blocks, a meal, a pet out),
 * so the card turns gold the moment the thing is put on.
 *
 * Shown only while the worker says caps.partners (isPartnersEnabled): an older
 * worker, or `partners: false`, rolls every stat at full strength, and a card
 * that said "4/5" there would be the page telling a number the wire does not
 * pay (rule 19).  Words: src/data/say/partners.js; nothing loads, nothing is
 * sent. */
import React from 'react';
import { isPartnersEnabled, partnerHas } from '@/data/partners.js';
import { SAY } from '@/data/say/partners.js';
import { say } from '@/game/say.js';

/* the 13, each key written out (the say guard reads them) */
const SHORT = {
  dmg: () => say(SAY, 'partners.dmg'), luck: () => say(SAY, 'partners.luck'), special: () => say(SAY, 'partners.special'),
  elem: () => say(SAY, 'partners.elem'), aspd: () => say(SAY, 'partners.aspd'), range: () => say(SAY, 'partners.range'),
  hp: () => say(SAY, 'partners.hp'), def: () => say(SAY, 'partners.def'), dodge: () => say(SAY, 'partners.dodge'),
  eres: () => say(SAY, 'partners.eres'), stam: () => say(SAY, 'partners.stam'), mana: () => say(SAY, 'partners.mana'),
  move: () => say(SAY, 'partners.move'),
};
const LONG = {
  dmg: () => say(SAY, 'partners.dmgLong'), luck: () => say(SAY, 'partners.luckLong'), special: () => say(SAY, 'partners.specialLong'),
  elem: () => say(SAY, 'partners.elemLong'), aspd: () => say(SAY, 'partners.aspdLong'), range: () => say(SAY, 'partners.rangeLong'),
  hp: () => say(SAY, 'partners.hpLong'), def: () => say(SAY, 'partners.defLong'), dodge: () => say(SAY, 'partners.dodgeLong'),
  eres: () => say(SAY, 'partners.eresLong'), stam: () => say(SAY, 'partners.stamLong'), mana: () => say(SAY, 'partners.manaLong'),
  move: () => say(SAY, 'partners.moveLong'),
};

/** The partner's answer for a card: null when nothing is shown (no cap, a
 *  stat with no partner), else { has, what, whole }. */
export function partnerOf(R, lane, stat) {
  if (!isPartnersEnabled() || !R || !R.prog3 || !SHORT[stat]) return null;
  const has = partnerHas(R, stat, lane === 'body' ? null : lane);
  return { has, what: SHORT[stat](), whole: LONG[stat]() };
}

/** The card's line, under its points. */
export function PartnerLine({ R, lane, stat }) {
  const p = partnerOf(R, lane, stat);
  if (!p) return null;
  return (
    <span className={'m3-partner' + (p.has ? ' is-full' : ' is-part')} data-m3-partner={p.has ? 'full' : 'part'}
      aria-label={p.has ? say(SAY, 'partners.fullAria', { what: p.what }) : say(SAY, 'partners.partAria', { what: p.what })}>
      {p.has ? say(SAY, 'partners.full', { what: p.what }) : say(SAY, 'partners.part', { what: p.what })}
    </span>
  );
}

/** The line under the cards, for the card last touched: the partner whole. */
export function PartnerFocus({ R, lane, stat }) {
  const p = partnerOf(R, lane, stat);
  if (!p) return null;
  return (
    <span className={'m3-partner-focus' + (p.has ? ' is-full' : ' is-part')} data-m3-partner-focus={p.has ? 'full' : 'part'}>
      {p.has ? say(SAY, 'partners.focusFull', { what: p.whole }) : say(SAY, 'partners.focusPart', { what: p.whole })}
    </span>
  );
}
