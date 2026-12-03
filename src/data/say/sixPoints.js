/* v2.3.6982: six points a level, one pot (card PTS PR 3; docs/specs/six-points.md
   (a); the rules src/game/sixPoints.js).  The pot is one: said as one line, "6
   points: Character or Melee", never two numbers to add up.  {w} the weapon's
   word on the screen that says it (the Points tab: Melee, Bow, Magic). */
export const SAY = Object.freeze({
  'sixPoints.head': '{n} points: Character or {w}',
  'sixPoints.headOne': '1 point: Character or {w}',
  /* the level-up banner, after "Melee Level": what the level put in the pot */
  'sixPoints.gain': '+{n} points',
  'sixPoints.gainOne': '+1 point',
});
