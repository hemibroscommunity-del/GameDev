/* v2.3.6985 (card PTS PR 6): each stat's partner, as the Points window says
   it (docs/specs/six-points.md (b); src/data/partners.js).  A card's line is
   short (two cards a row on an upright phone); the line under the cards, when
   a card is touched, says it whole.  Stamina's is "a shield" (the shield
   fighter's stat, PTS part 5's recommendation): should the owner link it to
   the sprint instead, only these words change. */
export const SAY = Object.freeze({
  /* the card's line: "Full · chest armour" / "4/5 · chest armour" */
  'partners.full': 'Full · {what}',
  'partners.part': '4/5 · {what}',
  'partners.fullAria': 'Full strength: {what}',
  'partners.partAria': 'Four fifths: {what} for full',
  /* the line under the cards, for the card last touched */
  'partners.focusFull': 'Full, with {what}.',
  'partners.focusPart': '4/5 now: full with {what}.',
  /* the 13 partners, short (a card's line) */
  'partners.dmg': 'weapon of your level',
  'partners.luck': 'hardened weapon',
  'partners.special': '6 mana blocks',
  'partners.elem': 'gem in the weapon',
  'partners.aspd': 'storm gem',
  'partners.range': 'wind gem',
  'partners.hp': 'a meal eaten',
  'partners.def': 'chest armour',
  'partners.dodge': 'no shield',
  'partners.eres': 'a pet out',
  'partners.stam': 'a shield',
  'partners.mana': 'an amulet',
  'partners.move': 'greaves',
  /* ...and whole (the focus line), each a thing to have */
  'partners.dmgLong': 'a weapon of your level (the best your skill can wear)',
  'partners.luckLong': 'a hardened weapon (the Blacksmith, H1 or more)',
  'partners.specialLong': 'a mana bar of 6 blocks (Magic levels and Max Mana points)',
  'partners.elemLong': 'a gem in this weapon (any)',
  'partners.aspdLong': 'a storm gem in this weapon',
  'partners.rangeLong': 'a wind gem in this weapon',
  'partners.hpLong': 'a meal eaten (while its effect runs)',
  'partners.defLong': 'chest armour on',
  'partners.dodgeLong': 'a free off hand (no shield)',
  'partners.eresLong': 'a pet out with you',
  'partners.stamLong': 'a shield',
  'partners.manaLong': 'an amulet (any)',
  'partners.moveLong': 'greaves (leg armour)',
});
