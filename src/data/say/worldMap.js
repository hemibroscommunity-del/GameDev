/* v2.3.6346: the World map's words (src/ui/WorldMapOverlay.jsx; docs/specs/player-words.md, wave W1) */
export const SAY = Object.freeze({
  /* the minimap's button */
  'worldMap.open': 'Open the world map',
  'worldMap.openTitle': 'World map (M)',
  /* the map's head */
  'worldMap.world': 'BroTown',
  'worldMap.where': 'You are in {where}',
  'worldMap.finding': 'Finding you…',
  'worldMap.keyChip': 'Key',   /* v2.3.7101: the folded key in the phone's frame (a tap shows it, a tap on it folds it) */
  'worldMap.close': 'Close the map',
  /* its buttons */
  'worldMap.north': 'North is up',
  'worldMap.zoomIn': 'Zoom in',
  'worldMap.zoomOut': 'Zoom out',
  'worldMap.backToYou': 'Back to you',
  /* your pins */
  'worldMap.removeOne': 'Remove {pin}',
  'worldMap.removePin': 'Remove pin',
  /* v2.3.7400: the map's pin header (game/mapPinBar.js): each button's spoken label names its colour,
     and replacing a pin the header asks, with Blue, Red and Cancel */
  'worldMap.removeAria': 'Remove the {pin} pin',
  'worldMap.replaceAsk': 'Replace which pin?',
  'worldMap.pickAria': 'Move the {pin} pin here',
  'worldMap.cancel': 'Cancel',
  'worldMap.cancelAria': 'Cancel: keep both pins where they are',
  /* ...and sideways, where the buttons take the title's place and read only their colour, the row's label */
  'worldMap.removeLabel': 'Remove',
  /* the key */
  'worldMap.keyTown': 'town',
  'worldMap.keyCamp': 'camp',
  'worldMap.keyPass': 'pass',
  'worldMap.keyGate': 'gate',
  'worldMap.keyLandmark': 'landmark',
  'worldMap.keyRoad': 'road',
  'worldMap.keyRiver': 'river',
  'worldMap.keyQuest': 'quest',
  'worldMap.keyQuestPin': 'has a quest',
  'worldMap.keyPins': { one: 'your pin', other: 'your pins' },
  'worldMap.keyBro': 'bro',
  'worldMap.keyMonster': 'monster',
  'worldMap.keyOre': 'ore',
  'worldMap.keyTree': 'tree',
  'worldMap.keyFish': 'fish',
  'worldMap.zoomMore': 'Zoom in for more',
  /* the names drawn on the map */
  'worldMap.shut': 'shut',
  'worldMap.you': 'You',
  'worldMap.levels': 'Lv {lo}–{hi}',
  'worldMap.landLevels': '{element} · Lv {lo}–{hi}',
  'worldMap.gateTo': 'to {to} · Lv 80–100',
  'worldMap.commons': 'safe, no monsters',
  'worldMap.stageLevels': '{land} · Lv {lo}–{hi}',
  'worldMap.camp': 'camp · Lv {lv}',
  'worldMap.pass': 'pass · Lv {lv}',
  'worldMap.bridge': 'Bridge',
});
