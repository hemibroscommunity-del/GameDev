/* v2.3.6923: the words of the HUD laid out as the owner asked under the former
   look (card OG PR 2; src/game/ogHud.js): the top bar's gear, the x on each
   display, the bell under the minimap and its window (docs/specs/player-words.md).
   say() makes "Tap" "Click" on a computer. */
export const SAY = Object.freeze({
  /* (a) the gear at the top bar's left end */
  'ogHud.settings': 'Settings',
  /* (e) the x on a display */
  'ogHud.hide': 'Hide {what}',
  'ogHud.party': 'party',
  'ogHud.quests': 'quest tracker',
  /* (f) the bell and its window */
  'ogHud.bell': 'Alerts',
  'ogHud.bellUnread': 'Alerts: {n} new',
  'ogHud.title': 'Alerts',
  'ogHud.close': 'Close',
  'ogHud.onScreen': 'On screen',
  'ogHud.rowParty': 'Party',
  'ogHud.rowQuests': 'Quest tracker',
  'ogHud.rowChat': 'World chat',
  'ogHud.show': 'Show',
  'ogHud.hideBtn': 'Hide',
  'ogHud.shownNote': 'Shown when there is one',
  'ogHud.notifications': 'All notifications',
  'ogHud.notifNew': '{n} new',
  'ogHud.howHide': 'Tap the x on one to hide it',
  /* v2.3.7391: tiny +/- zoom toggle beneath the compass/minimap */
  'ogHud.zoomOut': 'Zoom out',
  'ogHud.zoomIn': 'Zoom in',
  'ogHud.view': 'View',
  'ogHud.viewChoice': 'World view',
  'ogHud.zoomClose': 'Close',
  'ogHud.zoomNormal': 'Normal',
  'ogHud.zoomWide': 'Wide',
});
