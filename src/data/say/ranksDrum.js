/* v2.3.6940: the Ranks drum's words (card OG part 20: dash/RanksDrum.jsx; its rules
   src/game/ranksDrum.js; docs/specs/player-words.md).  The boards' full names stay in
   leaderboard.js (today's list); these are the wireframe v9.8's: its four groups, the
   wheel's and the directory's short words, the pager, YOUR RANK and its cue. */
export const SAY = Object.freeze({
  /* the four groups (the wireframe's CORE, FUN, STATS, SKILLS; drawn in capitals) */
  'ranksDrum.core': 'Core',
  'ranksDrum.fun': 'Fun',
  'ranksDrum.stats': 'Stats',
  'ranksDrum.skills': 'Skills',
  /* the wheel */
  'ranksDrum.wheelAria': 'Boards: drag the wheel, or tap a board',
  'ranksDrum.dirOpen': 'All Leaderboards',
  /* the centre's head line: "CORE · OVERALL ELO", "SKILLS · MINING LV" */
  'ranksDrum.head': '{group} · {board}',
  'ranksDrum.headUnit': '{group} · {board} {unit}',
  'ranksDrum.unitLv': 'Lv',
  'ranksDrum.unitGold': 'gold',
  'ranksDrum.fishBoard': 'Biggest {fish} ›',
  'ranksDrum.fishNext': 'Show the next fish',
  /* a row's value */
  'ranksDrum.lv': 'Lv {n}',
  'ranksDrum.gold': '{n}g',
  /* the pager */
  'ranksDrum.page': '{n}/{of}',
  'ranksDrum.prev': 'Previous page',
  'ranksDrum.next': 'Next page',
  /* YOUR RANK */
  'ranksDrum.yourRank': 'Your rank',
  'ranksDrum.leader': '#1 Leader!',
  'ranksDrum.gap': '+{n} to #{to}',
  'ranksDrum.gapLv': '+{n} lv to #{to}',
  'ranksDrum.gapGold': '+{n}g to #{to}',
  'ranksDrum.find': 'Tap to Find',
  'ranksDrum.top': 'Tap for Top 5',
  'ranksDrum.thatsYou': 'That\'s you! Tap Bro to upgrade stats',
  /* another player's sheet */
  'ranksDrum.back': '‹ Ranks',
  /* the directory (View B) */
  'ranksDrum.dirTitle': 'All Ranks',
  'ranksDrum.fsRoot': 'Ranks',
  'ranksDrum.fsBrowse': 'Folders',
  'ranksDrum.topFive': 'Top 5',
  'ranksDrum.jump': 'Find my rank, #{rank}, {value}',
  'ranksDrum.fishTitle': 'Biggest {fish}',
  'ranksDrum.here': 'Here: {group} › {board}',
  'ranksDrum.close': 'Close',
  'ranksDrum.boxCount': '{group} {n}',
  /* the short words, the wheel's and the chips' */
  'ranksDrum.sOverall': 'Overall',
  'ranksDrum.sMelee': 'Melee',
  'ranksDrum.sMagic': 'Magic',
  'ranksDrum.sBow': 'Bow',
  'ranksDrum.sLevel': 'Level',
  'ranksDrum.sSpin': 'Spin $',
  'ranksDrum.sKills': 'Kills',
  'ranksDrum.sFlip': 'Flip $',
  'ranksDrum.sFish': 'Fish',
  'ranksDrum.sAp': 'AP',
  'ranksDrum.sDamage': 'Damage',
  'ranksDrum.sHp': 'HP',
  'ranksDrum.sDef': 'Def',
  'ranksDrum.sMp': 'MP',
  'ranksDrum.sStam': 'Stam',
  'ranksDrum.sDodge': 'Dodge',
  'ranksDrum.sMove': 'Move',
  'ranksDrum.sResist': 'Resist',
  'ranksDrum.sMining': 'Mining',
  'ranksDrum.sWood': 'Wood',
  'ranksDrum.sFishing': 'Fishing',
  'ranksDrum.sFarming': 'Farming',
  'ranksDrum.sCooking': 'Cooking',
  'ranksDrum.sSmith': 'Smith',
  'ranksDrum.sWoodwork': 'Woodwork',
  'ranksDrum.sGems': 'Gems',
  'ranksDrum.sTrap': 'Trap',
  'ranksDrum.sEnchant': 'Enchant',
});
