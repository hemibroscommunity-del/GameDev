/* v2.3.7005: the words of a plot of the town (card FRM PR 5; docs/specs/player-words.md):
   the button, the words over it, the hold, the refusals the worker answers.
   src/game/townWork.js, src/ui/mobile/FarmBedPrompt.jsx, src/rendering/townPlots.js,
   src/game/farmTrip.js, src/game/farmFeedback.js */
export const SAY = Object.freeze({
  /* the button */
  'townPlot.fill': 'Fill in',
  'townPlot.needsShovel': '{step}: needs a shovel',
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
  'townPlot.err.taken': 'Someone farms that spot already',
  'townPlot.err.full': 'All your plots are dug: fill one in first',
  'townPlot.err.theirs': 'That plot is someone else\'s',
  'townPlot.err.shovel': 'You need a shovel: Farmer Bro gives one, the Feed & Seed sells one',
  'townPlot.err.growing': 'Harvest it before you fill it in',
  'townPlot.err.where': 'You cannot farm there',
  'townPlot.err.have': 'You already have a shovel',
});
