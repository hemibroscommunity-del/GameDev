/* v2.3.7005: the words of a plot of the town (card FRM PR 5; docs/specs/player-words.md):
   the button, the words over it, the hold, the refusals the worker answers.
   src/game/townWork.js, src/ui/mobile/FarmBedPrompt.jsx, src/rendering/townPlots.js,
   src/game/farmTrip.js, src/game/farmFeedback.js */
export const SAY = Object.freeze({
  /* the button */
  'townPlot.fill': 'Fill in',
  /* v2.3.7300 (card PRM; the menu review's 150): short, over the controller (was "{step}: needs a shovel",
     157 px across the weapon wells; only Dig ever needs it: game/townPlots.js) */
  'townPlot.needsShovel': 'Need a shovel',
  /* over the plot */
  'townPlot.yours': 'Your plot ({k} of {n})',
  'townPlot.growing': 'Growing',
  'townPlot.growingFor': 'Growing: {time}',
  'townPlot.nothingYet': 'Nothing to do yet',
  'townPlot.noSeeds': 'No seeds: the Feed & Seed sells them',
  'townPlot.noCompost': 'No compost: the Feed & Seed sells it',
  'townPlot.tryAgain': 'Try again',
  /* the farmer's moves, the first time */
  'townPlot.tools': 'Getting your tools…',
  /* the worker's refusals (server/src/farmspots.js, farm.js) */
  'townPlot.errTaken': 'Someone farms that spot already',
  'townPlot.errFull': 'All your plots are dug: fill one in first',
  'townPlot.errTheirs': 'That plot is someone else\'s',
  'townPlot.errShovel': 'You need a shovel: Farmer Bro gives one, the Feed & Seed sells one',
  'townPlot.errGrowing': 'Harvest it before you fill it in',
  'townPlot.errWhere': 'You cannot farm there',
  'townPlot.errHave': 'You already have a shovel',
});
