/* v2.3.6938: the zero-scroll Codex's words (card OG part 18: dash/CodexGrid.jsx; its rules
   src/game/codexGrid.js, codexBook.js; dash/codexFolk.js; docs/specs/player-words.md).  The
   monsters' names, lands and drops stay in their data tables (src/data/monsterCodex.js,
   codexDrops.js), the townsfolk's in gameDisplay.js NPC_DATA; words today's Codex already
   says (a page not yet open, "???") are read from monsterCodex.js's table. */
export const SAY = Object.freeze({
  /* the four folder tabs (the wireframe's Monsters | NPCs | Gather | Items; the game calls its
     NPCs townsfolk) */
  'codexGrid.tabMonsters': 'Monsters',
  'codexGrid.tabFolk': 'Townsfolk',
  'codexGrid.tabGather': 'Gather',
  'codexGrid.tabItems': 'Items',
  'codexGrid.tabsAria': 'Codex categories',
  /* the pagers */
  'codexGrid.prevPage': 'Previous page',
  'codexGrid.nextPage': 'Next page',
  'codexGrid.back': '‹ Back',
  /* v2.3.6939 (card OG part 19): Back when it returns to the quest card you came from (the wireframe's "‹ Quest") */
  'codexGrid.backQuest': '‹ Quest',
  /* a monster's card */
  'codexGrid.kills': 'Kills {n}',
  'codexGrid.lootTable': 'Loot table',
  'codexGrid.fullPage': 'Drops ›',
  'codexGrid.fullPageAria': 'Open its full page: what it does, its fight, where it lives and its story',
  /* a gathering's card */
  'codexGrid.skillMining': 'Mining',
  'codexGrid.skillWoodcutting': 'Woodcutting',
  'codexGrid.skillFishing': 'Fishing',
  'codexGrid.needs': '{skill} Lv {n}',
  'codexGrid.xp': 'XP {n}',
  'codexGrid.yield': 'Yield',
  'codexGrid.lv': 'Lv {n}',
  'codexGrid.lvShort': 'Lv{n}',
  'codexGrid.everyHarvest': 'Every harvest',
  'codexGrid.kindOre': 'Ore',
  'codexGrid.kindWood': 'Wood',
  'codexGrid.kindFish': 'Fish',
  /* a townsperson's card */
  'codexGrid.services': 'Services',
  'codexGrid.questsActions': 'Quests & actions',
  'codexGrid.shop': 'Shop',
  'codexGrid.quests': 'Quests',
  'codexGrid.questsAria': 'Open the Quests tab',
  'codexGrid.noQuests': 'No quests to give',
  /* the buildings a townsperson stands at (public/tools/world/plan.js's names; codex-grid.test
     holds them to it) */
  'codexGrid.placeStore': 'General Store',
  'codexGrid.placeGambling': 'Gambling Den',
  'codexGrid.placeBlacksmith': 'Blacksmith',
  'codexGrid.placeTownhall': 'Town Hall',
  'codexGrid.placeWoodworker': 'Woodworker',
  'codexGrid.placeFeedseed': 'Feed & Seed',
  'codexGrid.placeBank': 'Bank',
  'codexGrid.placeSaloon': 'Tavern',   /* v2.3.7061: the owner's Tavern, not the plan's Saloon (wheelBuildingDoors.js PLAYER_PLACE_NAMES) */
  'codexGrid.placeCookhouse': 'Cookhouse',
  'codexGrid.placeGemcutter': 'Gem Works',
  'codexGrid.placePost': 'Post Office & Telegraph',
  'codexGrid.placeLandoffice': 'Land Office',
  'codexGrid.placeHotel': 'Hotel',
  'codexGrid.placeGuildhall': 'Guild Hall',
  'codexGrid.placeSheriff': "Sheriff's Office",
  'codexGrid.placeAuction': 'Auction House',
  'codexGrid.placeTown': 'BroTown',
  /* an item's card */
  'codexGrid.droppedBy': 'Dropped by / source',
  'codexGrid.noSource': 'Not dropped by anything in the Codex',
});
