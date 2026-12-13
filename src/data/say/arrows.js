/* v2.3.7201: the bow's arrows' words (src/game/arrows.js, src/game/arrowsFx.js; card ARW PR 2).
   say.js makes "tap" "click" on a computer (deskWords). */
export const SAY = Object.freeze({
  /* the bow at 0, once a running-out */
  'arrows.dry': 'No arrows: tap a log in your bag, then Details, to carve 100',
  /* a carve's receipt, over your head */
  'arrows.carved': '+{n} Arrows',
  /* a carve the worker refused */
  'arrows.refusedNoLog': 'No log to carve',
  'arrows.refusedBadLog': 'That cannot be carved into arrows',
  'arrows.refusedOff': 'Carving arrows is closed right now',
  /* a log's item card */
  'arrows.carveButton': 'Carve arrows',
  'arrows.logInfo': 'Carve it into 100 arrows, or light a campfire to cook at',
});
