import React, { useEffect, useState } from 'react';
import { deskWideActive } from '../../deskWide.js';   /* v2.3.3687 */
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { COL, panelStyle, getState } from './common.js';
import { bestGuildRank } from './GuildPanel.jsx';   /* v2.3.3066: the guild line from the real ranks */
import { panelVw } from '../playViewport.js'; /* v2.3.2173: the sheet's width, not the shell's */
/* v2.3.1641: live status lines for the three destinations re-homed here. */
import { readyQuestCount } from '../sheet/questModel.js';
import { getFriendRows } from '../sheet/friendsModel.js';
import { friendsSrv } from '../sheet/friendsSync.js';
import { hasUnseenLevelUps } from '../sheet/skillsModel.js';
/* v2.3.2038: the Login Key tile's status line reads the real credential. */
import { getBtPassphrase } from '@/networking/index.js';
import { CODEX_KINDS, CODEX_TIERS } from '@/data/monsterCodex.js';   /* v2.3.3209 */
import { codexCounts, codexFreshCount } from '@/game/monsterCodex.js';   /* v2.3.3209 */
import { clanPartyOn } from '@/game/alliance.js';   /* v2.3.3481: the Clan tile's tooltip, once clans are parties */
import { achvLive, achvSummary } from '@/game/achievements.js';   /* v2.3.3527: Journey's tile becomes Achievements */
import { ACHV_MEDAL_SRC } from '@/data/achievements.js';   /* v2.3.3527: its medal, the owner's */
import { openWorldMap } from '../../WorldMapOverlay.jsx';   /* v2.3.4172: More -> Map opens the World map */
import { notifUnread } from '../notifBus.js';               /* v2.3.4172: the bell's count, on its tile */
import { SAY } from '@/data/say/morePanel.js';   /* v2.3.6344: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { spinOnMore } from '@/game/topBar.js';   /* v2.3.6930: the spin's tile, with no top bar (card OG part 9) */
import { loginSpinBus } from '@/game/loginSpinWheel.js';
import { OWNER_ICON } from '@/data/ownerIcons.js';
import { ui2FrameOn } from '../ui2Frame.js';
import { oneBroWanted } from '@/game/oneBro.js';   /* v2.3.6924: Bro's other doors, More's tiles (card OG part 3) */
import { openFarmInfo } from './OneBroCard.jsx';

// v2.3.1224: swapped to the UI Bible icon set (docs/UI-BIBLE.md Part 4,
// sliced by tools/process_icon_sheets.py); every tile has a real icon.
// Falls back to glyph if the image fails.
/* v2.3.1291 (ChatGPT round-3 §1): More owns genuinely SECONDARY
   systems only — six tiles.  MoreCompact renders this same list 3x2 —
   one roster, no drift.
   v2.3.1299 (round-6): per-tile iconScale (the journey asset carries
   more padding and rendered visibly smaller) and iconFilter (the
   settings gear needed a touch more contrast on the dark tile). */
/* v2.3.1641 (owner: "add skills, quests, and friends to more panel"):
   QUESTS, FRIENDS and LIFE SKILLS join.  They are not secondary systems —
   they are here because the nav rail shrank to Dashboard / Bag / More
   across v2.3.1638-1639 and these three lost their only entry point.
   Quests and Friends in particular were unreachable, not merely demoted.

   'Life Skills', not 'Skills'.  That collision is exactly why COMBAT
   could not be called Skills back at v2.3.1636: one word pointed at two
   different panels.  With the combat parents on the dashboard and the
   cooking/fishing/mining tree in here, spelling it out costs one word and
   removes the ambiguity for good. */
export const TILES = [
  { id: 'quests',      src: '/icons/ui/panel-quests.webp?v=2.3.1224',      label: say(SAY, 'morePanel.labelQuests'),   glyph: '📜', group: 'Progress',  iconScale: 1 },
  { id: 'skills',      src: '/icons/ui/nav-lifeskills.webp?v=2.3.1331',    label: say(SAY, 'morePanel.labelSkills'), glyph: '⛏', group: 'Progress', iconScale: 1 },
  { id: 'journey',     src: '/icons/ui/journey.webp?v=2.3.1224',           label: say(SAY, 'morePanel.labelJourney'),  glyph: '🛤', group: 'Progress',  iconScale: 1.18 },
  /* v2.3.3773: Journey is a page again -- the Character page's records,
     moved here (JourneyPanel.jsx) -- and its tile stands beside Achievements
     rather than giving way to it (the grid's note below). */
  /* ═══ v2.3.3527: JOURNEY'S PLACE BECOMES ACHIEVEMENTS ═══
     The owner's decision 6 ("Go recommended on everything", server
     achievements.js): the always-empty Journey tile -- nothing in the game or
     the server writes its log -- is the Achievements page against a worker
     that grants them (caps.achievements); without the cap it stays Journey
     exactly as it was.  Its picture is the owner's medal from their badge
     sheets (tools/ui/cut-achievement-badges.py), framed at 0.72 of its square
     as its neighbours' pictures are, so iconScale 1.  `soft` is how
     the label is DRAWN: "Achievements" is about 66 px of 11 px type, wider
     than a six-across tile's ~56 (v2.3.2173's "the labels are getting cut
     off"), so a soft hyphen lets it break "Achieve-" / "ments" on two lines
     where it has to, and only there (sideways the tile is wide enough). */
  { id: 'achievements', src: ACHV_MEDAL_SRC,                               label: say(SAY, 'morePanel.labelAchievements'), soft: say(SAY, 'morePanel.softAchievements'), glyph: '🏆', group: 'Progress', iconScale: 1 },
  { id: 'encyclopedia', src: '/icons/ui/panel-encyclopedia.webp?v=2.3.1224', label: say(SAY, 'morePanel.labelCodex'),  glyph: '📚', group: 'Progress',  iconScale: 1 },
  /* v2.3.4393: the Leaderboards' tile is gone -- they have a button of their
     own on the dashboard's row (BottomDashboard RAIL_ORDER: the owner's "make
     room for a new 'leaderboards' button on the dashboard"), as Quests and the
     Codex left when they got theirs (v2.3.4172). */
  /* v2.3.4172: "Social", the owner's word for More's friends row (the page is
     your friends and their messages; the party is its Party tile beside it) */
  { id: 'social',      src: '/icons/ui/nav-friends.webp?v=2.3.1224',      label: say(SAY, 'morePanel.labelSocial'),   glyph: '👥', group: 'Community', iconScale: 1 },
  { id: 'clan',        src: '/icons/ui/panel-clan.webp?v=2.3.1224',        label: say(SAY, 'morePanel.labelClan'),     glyph: '🛡', group: 'Community', iconScale: 1 },
  { id: 'guild',       src: '/icons/ui/panel-guild.webp?v=2.3.1224',       label: say(SAY, 'morePanel.labelGuild'),    glyph: '⚒', group: 'Community', iconScale: 1 },
  { id: 'settings',    src: '/icons/ui/panel-settings.webp?v=2.3.1224',    label: say(SAY, 'morePanel.labelSettings'), glyph: '⚙', group: 'System',    iconScale: 1, iconFilter: 'brightness(1.18) contrast(1.05)' },
  /* v2.3.2038 (owner: "is the character key retrievable once inside the
     game?").  It WAS -- More -> Settings -> Account has been wired through
     the panel registry since v2.3.1291 and a headless walk reaches it -- but
     three taps deep, behind a gear, under a row whose first word is
     "Account".  For the one string that is the ONLY way back to a character
     (no email recovery) that is too far to find while you still have the
     phone that holds it.  Promoted to a top-level tile.

     'Login Key', not 'Account'.  Nobody who is about to wipe a browser goes
     looking for an account page; they go looking for the key, which is also
     what the card, the login door and the owner all call it.  The panel
     header was renamed to match (BottomDashboard PANELS) so what you tapped
     and what opens carry the same name.

     It costs no row: the grid is 5 across and the roster was nine, so this
     lands in the empty tenth cell and nothing above it moves. */
  /* v2.3.4172: "Account" -- Log out / Switch character first, then the Login
     Key (the owner's review: "Switch character / logout: More → Account") */
  { id: 'account',     src: '/icons/ui/panel-account.webp?v=2.3.2038',     label: say(SAY, 'morePanel.labelAccount'),  glyph: '🔑', group: 'System',    iconScale: 1 },
  /* ═══ v2.3.4172: THE OWNER'S MORE: MAP, NOTIFICATIONS, FEEDBACK, ABOUT ═══
     His list: "More: map, social features, settings, account, character
     switching", and from the review "The notification bell could also move to
     More, retaining an unread badge".  Map opens the World map (the minimap's,
     WorldMapOverlay); Notifications is what the bell held; Feedback and About
     were rows inside Settings and get tiles of their own (the brief's list).
     The bell and About are drawn, not pictures (`svg`): nothing to load. */
  { id: 'map',         src: '/icons/ui/nav-map.webp?v=2.3.1224',          label: say(SAY, 'morePanel.labelMap'),      glyph: '🗺', group: 'World',     iconScale: 1 },
  { id: 'notifications', svg: 'bell',                                     label: say(SAY, 'morePanel.labelNotifications'), soft: say(SAY, 'morePanel.softNotifications'), glyph: '🔔', group: 'System', iconScale: 1 },
  { id: 'feedback',    src: '/icons/ui/panel-feedback.webp?v=2.3.1232',   label: say(SAY, 'morePanel.labelFeedback'), glyph: '📝', group: 'System',    iconScale: 1 },
  /* v2.3.6930 (card OG part 9; the owner, 2026-12-01: "remove the whole top bar and move its controls into
     More"): the bar's Free daily spin, a tile only while a spin is ready (game/topBar.js spinOnMore), its
     picture the bar's button's (preloaded, loginSpinPreload.js); a tap opens the wheel as the button did */
  { id: 'spin',        src: OWNER_ICON.prizeWheel.src,                           label: say(SAY, 'morePanel.labelSpin'),     glyph: '🎡', group: 'System',    iconScale: 1 },
  { id: 'about',       svg: 'about',                                      label: say(SAY, 'morePanel.labelAbout'),    glyph: 'ℹ', group: 'System',    iconScale: 1 },
  /* v2.3.3120: the Pets page (docs/PET-TRAPPING-PLAN.md: "More -> Pets, with
     the paw-print icon"), beside Life Skills, whose Trapping it belongs to */
  /* v2.3.3526: the owner's sheet's orange paw ("Go recommended on everything":
     the review page's card 11, "Sheet's is clearer"; tools/ui/cut-owner-icons.py)
     -- the brown one was muddy at 30 px on the dark tile */
  { id: 'pets',        src: '/icons/ui/pets-paw.webp?v=2.3.3526',          label: say(SAY, 'morePanel.labelPets'),     glyph: '🐾', group: 'Progress',  iconScale: 1 },
  /* v2.3.6924 (card OG part 3): the one Bro tab's Homestead door (the Bro page's: what is ready, in a popup) */
  { id: 'homestead',   src: '/icons/ui/bldg-farm.webp',                    label: say(SAY, 'morePanel.labelHomestead'), glyph: '🏡', group: 'Progress', iconScale: 1 },
];

/* v2.3.1299 (round-6): one short LIVE status line per destination —
   expanded More is an informative hub now, not the same six icons with
   more whitespace.  Every line reads real state; nothing invented
   (Journey is the travel LOG — neither achievements nor story, which
   also answers round-6's naming question; the Clan/Guild lines carry
   the player-clans vs profession-guilds distinction). */
function statusFor(id, S) {
  const R = S?.rpg || {};
  switch (id) {
    /* v2.3.3773: Journey is the Character page's old records tab
       (JourneyPanel.jsx), so its line is two of those records, read where
       the page reads them (the worker's kill count first) */
    case 'journey': {
      const cs = R._compStats || {};
      const kills = Number(R.svKills ?? cs.monstersKilled ?? cs.kills ?? 0) || 0;
      const duels = Number(cs.duelsWon ?? 0) || 0;
      return say(SAY, 'morePanel.journey', { kills: say(SAY, 'morePanel.journeyKills', { n: kills, kills: kills.toLocaleString() }),
        duels: say(SAY, 'morePanel.journeyDuels', { n: duels, duels }) });
    }
    /* v2.3.3527: the worker's count (game/achievements.js), real state as
       every line here */
    case 'achievements': {
      const sum = achvSummary(S);
      return say(SAY, 'morePanel.achievements', { earned: sum.earned, total: sum.total });
    }
    case 'encyclopedia': {
      /* v2.3.3209: the monster codex -- the monsters met and the pages with
         something new on them (game/monsterCodex.js; the old count read a
         list nothing wrote) */
      const met = CODEX_KINDS.filter((k) => codexCounts(S, k)[0] >= CODEX_TIERS.page).length;
      const fresh = codexFreshCount(S);
      if (fresh > 0) return say(SAY, 'morePanel.codexFresh', { fresh });
      return met > 0 ? say(SAY, 'morePanel.codexMet', { met, total: CODEX_KINDS.length }) : say(SAY, 'morePanel.codexNone');
    }
    /* v2.3.1641: same rule as every line above — real state only. */
    case 'quests': {
      const ready = readyQuestCount(S);
      return ready > 0 ? say(SAY, 'morePanel.questsReady', { ready }) : say(SAY, 'morePanel.questsNone');
    }
    case 'skills':
      return say(SAY, hasUnseenLevelUps(R) ? 'morePanel.skillsNew' : 'morePanel.skillsNone');
    case 'social': {
      try {
        const actionable = friendsSrv.requestsIn().length + friendsSrv.unreadTotal();
        if (actionable > 0) return say(SAY, 'morePanel.socialWaiting', { count: actionable });
        const rows = getFriendRows(S);
        const online = rows.filter(r => r.online).length;
        if (online > 0) return say(SAY, 'morePanel.socialOnline', { count: online });
        return rows.length > 0 ? say(SAY, 'morePanel.socialFriends', { n: rows.length }) : say(SAY, 'morePanel.socialNone');
      } catch (_e) { return say(SAY, 'morePanel.socialNone'); }
    }
    case 'clan': {
      /* v2.3.3481: the 2026-10-19 UI review -- once clans are parties
         (caps.clanparty, v2.3.3321) S._clanData is empty for everyone, so
         this said "Not joined · player clans" even to a player in a party.
         The page it opens shows the party (ClanPanel's PartyNowPage), so the
         tooltip reads the same thing: the party the worker last sent. */
      if (clanPartyOn(S)) {
        const p = S && S._party && S._party.state === 'open' ? S._party : null;
        const n = p && Array.isArray(p.members) ? p.members.length : 0;
        return p ? say(SAY, 'morePanel.clanParty', { n }) : say(SAY, 'morePanel.clanNoParty');   /* v2.3.4217: the owner: "clans are parties now" meant nothing to players */
      }
      const c = S?._clanData;
      return c && (c.name || c.tag) ? (c.name || c.tag) : say(SAY, 'morePanel.clanNone');
    }
    case 'guild': {
      /* v2.3.3066: every player is in every skill guild, ranked by the skill's
         level; `R.guild` / `S._guild`, read here before, is set by nothing, so
         this said "Not joined" to everyone (dash/GuildPanel.jsx) */
      const best = bestGuildRank(R);
      return best ? say(SAY, 'morePanel.guildRank', { rank: best.rank.title, guild: best.guild.name }) : say(SAY, 'morePanel.guildNone');
    }
    /* v2.3.3120: real state, like every line above */
    case 'pets': {
      const n = S && S._petBook && Array.isArray(S._petBook.list) ? S._petBook.list.length : 0;
      return n > 0 ? say(SAY, 'morePanel.pets', { n }) : say(SAY, 'morePanel.petsNone');
    }
    case 'settings': return say(SAY, 'morePanel.settings');   /* v2.3.2820: + volume sliders and the About page */
    /* v2.3.2038: real state, like every line above -- a guest tab genuinely
       has no key, and saying "save it somewhere safe" there would be a lie. */
    /* v2.3.4172 */
    case 'map': return say(SAY, 'morePanel.map');
    case 'notifications': {
      const n = notifUnread(S);
      return n > 0 ? say(SAY, 'morePanel.notifNew', { count: n }) : say(SAY, 'morePanel.notifNone');
    }
    case 'feedback': return say(SAY, 'morePanel.feedback');
    case 'about': return say(SAY, 'morePanel.about');
    case 'spin': return say(SAY, 'morePanel.spin');
    case 'account': {
      try { return getBtPassphrase() ? say(SAY, 'morePanel.accountKey') : say(SAY, 'morePanel.accountGuest'); }
      catch (_e) { return say(SAY, 'morePanel.accountKey'); }
    }
    default: return '';
  }
}

const secHdr = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '.10em',
  textTransform: 'uppercase',
  color: COL.muted,
  /* round-6 spacing: heading -> cards ~8px */
  padding: '0 4px 8px',
};

const cardBase = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  background: COL.wellSoft,
  border: `1px solid ${COL.tileBor}`,
  borderRadius: 10,
  color: COL.text,
  fontFamily: 'Source Sans 3, sans-serif',
  cursor: 'pointer',
  touchAction: 'manipulation',
  minWidth: 0,
  textAlign: 'left',
  padding: '10px 10px',
};

/* v2.3.4172: the two tiles with no picture on disk are drawn (inline SVG,
   as the old bell was: nothing to load on first use) */
const SVG_ICON = {
  bell: (
    <>
      <path d="M10 2.6a4.6 4.6 0 0 0-4.6 4.6v2.5L4.1 12.4a.7.7 0 0 0 .6 1.05h10.6a.7.7 0 0 0 .6-1.05L14.6 9.7V7.2A4.6 4.6 0 0 0 10 2.6Z"
        fill="#2B3F46" stroke="#D8AA58" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8.2 15.2a1.9 1.9 0 0 0 3.6 0" fill="none" stroke="#D8AA58" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  about: (
    <>
      <circle cx="10" cy="10" r="7.6" fill="#2B3F46" stroke="#D8AA58" strokeWidth="1.4" />
      <circle cx="10" cy="6.3" r="1.15" fill="#F4F0E7" />
      <path d="M10 9v5.4" stroke="#F4F0E7" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
};
const Icon = ({ t, px, fit }) => t.svg ? (
  <svg width={fit ? '100%' : px} height={fit ? '100%' : px} viewBox="0 0 20 20" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>{SVG_ICON[t.svg]}</svg>
) : t.src ? (
  <img src={t.src} alt="" draggable={false}
    style={{
      width: fit ? '100%' : Math.round(px * (t.iconScale || 1)),
      height: fit ? '100%' : Math.round(px * (t.iconScale || 1)),
      objectFit: 'contain', flex: 'none',
      filter: t.iconFilter || 'none',
    }} />
) : <span style={{ fontSize: px - 6, flex: 'none' }}>{t.glyph}</span>;

/* v2.3.3215: the Codex has its own button on the dashboard's row now, and its
   tile here opens that same screen, lighting that button -- not a drill under
   More.  Its page is laid out for a destination's own height (all nine cards
   at once, the tabs pinned over a stage that fits under them), and a drill's
   "◂ CODEX" header would take 32 px of it. */
const OWN_BUTTON = new Set(['encyclopedia']);
/* v2.3.6924: the one Bro tab's doors on More (`?onebro=0` the eleven) */
const ONE_BRO_MORE = (() => { try { return oneBroWanted(); } catch (e) { return false; } })();
/* v2.3.4172: Map is the World map over the game (the minimap's), so the
   dashboard steps aside for it; where there is no world map (an old land, no
   overlay mounted) it opens the Map page as it always could */
const open = (id, S) => {
  if (id === 'spin') { loginSpinBus.open(); return; }   /* v2.3.6930: the wheel, as the bar's button opened it */
  if (id === 'homestead') { openFarmInfo(S); return; }   /* v2.3.6924 */
  if (id === 'map') {
    dashboardPanelBus.toBar();
    if (!openWorldMap()) dashboardPanelBus.open('map');
    return;
  }
  return OWN_BUTTON.has(id) ? dashboardPanelBus.open(id) : dashboardPanelBus.push(id);
};
const tile = (id) => TILES.find(t => t.id === id);
/* v2.3.3526 (the owner, of the 2026-10-19 review's leftovers: "Go recommended
   on everything" -- rename More's Clan tile to Party): once clans are parties
   (caps.clanparty, v2.3.3321) the page it opens is your party, so the tile
   says so.  Under the kill switch (`clanparty: false`) clans are clans again
   and it says Clan, as the page does.  The id stays 'clan' (TRAPS §29: tests
   and the panel registry key on it). */
const labelFor = (t, S) => (t.id === 'clan' && clanPartyOn(S) ? say(SAY, 'morePanel.labelParty') : t.label);

/* v2.3.1299 (ChatGPT round-6, owner-approved): expanded More = a
   STATUS HUB.  Progress: three status cards; Community: two wider
   cards that explain membership; Settings: ONE full-width horizontal
   card (its lonely three-column "System" row was the dead space that
   pushed the gear under the fold).  Tight vertical rhythm (8px heading
   gap, 16px between groups) + real bottom padding so the last card
   scrolls fully above the fade. */
export const MorePanel = () => {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force(v => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const S = getState();
  /* v2.3.3481: the 2026-10-19 UI review -- sideways the grid is two across in
     rows of their own height (v2.3.2173), and six rows of 54 px tiles needed
     ~350 px of the ~313-322 the side column has: the sixth row's label (Login
     Key) sat in the scroller's clip and fade, against "every choice on one
     screen".  There each tile's picture is 24 px and its padding 2 px (~44 px
     a tile, ~290 px for all six rows); the same eleven tiles, order and
     words, and upright is untouched (six across, rows that fill the band). */
  const narrow = panelVw() < 260;
  /* v2.3.3687: on a computer playing wide (deskWide.js) the column is an
     upright phone wide and the window tall: six across in rows that stretch
     to fill it (1fr) made two rows of tiles a third of the screen tall each.
     There it is two across, the rows sharing the column's height -- tiles
     about as wide as they are tall, the owner's "Every menu needs to look
     like it fits the space" */
  const desk = deskWideActive();
  /* v2.3.7243: reserve a wider first row for the two long names. Five across
     below it, whether or not a spin is available. Keep the side columns. */
  const portrait = ONE_BRO_MORE && !narrow && !desk;
  const spin = spinOnMore(S, ui2FrameOn(), loginSpinBus.get()) ? ['spin'] : [];
  const places = ['map', 'social', 'clan', 'guild', 'pets', 'journey', 'settings', 'account', 'feedback', 'about'];
  const first = [...spin, ...(ONE_BRO_MORE ? ['achievements', 'homestead'] : [])];
  const ids = portrait ? [...first, 'notifications', ...places]
    : [...first, ...places.slice(0, 8), 'notifications', ...places.slice(8)];
  const spans = spin.length ? [4, 6, 6, 4] : [7, 7, 6];

  return (
    <div style={{ ...panelStyle, overflowY: 'auto' }}>
      {/* v2.3.1645 (owner: "for the More shrink down the icons so I can
          see all the choices in a smaller format for the space"): ONE
          compact grid of every destination, five across, instead of the
          v2.3.1299 status-hub layout.

          What that layout spent its height on: three section headings, a
          two-line live status line under every tile, and three different
          card shapes (3-up, 2-up, one full-width).  It was designed for a
          sheet about five times taller than the 93px an expanded panel
          gets since v2.3.1638, and at this size it was a scroll with two
          or three choices visible at a time — which is the opposite of
          what a "More" menu is for.

          The status lines are what actually goes: statusFor() is kept and
          still exported through the tooltip, so nothing that computed
          live state was thrown away, but a two-line caption per tile
          cannot coexist with seeing all nine at once.  Grouping goes too
          — headings cost a row each and the icons carry the distinction
          well enough at this count. */}
      {/* v2.3.1648 (owner: "the slots and info displayed currently don't meet
          a minimum size where users who can't see at smaller sizes struggle
          with it"): the band grew a third row at v2.3.1647 and this grid
          kept its v2.3.1645 sizes, so it drew two rows of 20px icons and
          left ~50px of the panel blank underneath.  The rows now STRETCH to
          fill the panel (gridAutoRows 1fr) and the icon goes 20 -> 30 with
          an 11px label — using the height the band already paid for rather
          than staying compact inside it. */}
      <div style={{
        display: 'grid',
        /* v2.3.2173 (owner: "the labels are getting cut off"): five
           columns in the skinny landscape column left ~38px per cell and
           the labels died ("Qu…", "Se…", "Lo…").  Two columns there —
           every word renders whole in a ~96px cell, ten items make five
           rows in the height the sideways pane has anyway.  Portrait
           keeps its five-across one-screen grid (v2.3.1648). */
        /* v2.3.3120: six across -- Pets made eleven, and a third row of one
           would have shrunk every tile to fit it (the rows stretch, 1fr) */
        gridTemplateColumns: narrow || desk ? 'repeat(2, 1fr)' : (portrait ? 'repeat(20, minmax(0, 1fr))' : 'repeat(6, 1fr)'),
        gridAutoRows: narrow ? undefined : 'minmax(0, 1fr)',
        containerType: portrait ? 'size' : undefined,
        gap: desk ? 6 : 4,
        height: narrow ? undefined : '100%', boxSizing: 'border-box',
      }}>
        {/* v2.3.3527: Journey's place is Achievements against a worker that
            grants them (the tile's note in TILES).  v2.3.3773: and Journey has
            a tile of its own beside it, the Character page's records (the
            owner: "I also think I want 'journey' to be put as its own icon in
            the more/other apps menus").  Twelve tiles: two full rows of six
            upright, six rows of two sideways and on a computer, so the
            eleventh tile's row is filled rather than a row added. */}
        {/* ═══ v2.3.4172: TWELVE TILES, THE OWNER'S MORE ═══
            Quests, Codex, Life Skills and Achievements left: Quests and the
            Codex have their own buttons, Life Skills and Achievements are
            pages under Bro (the owner's five buttons).  In came Map, Notifications
            (the bell), Feedback and About (rows of Settings until now): the
            owner's list, "map, social features, settings, account".  Pets,
            the Guild and Journey stay, having no other door.  Twelve: two
            full rows of six upright, six rows of two sideways and on a
            computer, as before. */}
        {/* v2.3.4393: eleven -- the Leaderboards left for their own button on
            the row.  Six and five upright (the twelfth cell empty at the
            end, the tiles the size they were); sideways and on a computer
            five rows of two and one more. */}
        {/* v2.3.6924 (card OG part 3): under the one Bro tab, Bro's doors the tab has no room for come here:
            Achievements (its Titles on its rows) and Homestead; Clan and Pets were here.  Thirteen: seven
            across upright (moreCols), the rows as tall as before. */}
        {ids.map((id, index) => {
          const t = tile(id);
          if (!t) return null;
          /* v2.3.4172: the bell's unread count rides its tile, as on the More
             button (the owner: "retaining an unread badge") */
          const badge = id === 'notifications' ? notifUnread(S) : (id === 'spin' ? 1 : 0);
          return (
            <button key={id} className="bt-more-card"
              /* v2.3.2038: a hook that is the destination ID, not the label.
                 TRAPS §29 -- labels are owner-facing copy and get rewritten
                 (this very change renames one), and a selector keyed to a
                 renamed label does not fail loudly, it quietly finds nothing
                 and asserts nothing. */
              data-more-tile={id} aria-label={labelFor(t, S)}
              onPointerUp={(e) => { e.stopPropagation(); open(id, S); }}
              title={say(SAY, 'morePanel.tileTitle', { label: labelFor(t, S), status: statusFor(id, S) })}
              style={{
                ...cardBase,
                flexDirection: 'column', gap: desk ? 6 : 2, padding: narrow ? '2px 2px' : (desk ? '8px 8px' : '4px 2px'),
                justifyContent: 'center',
                minWidth: 0,
                ...(portrait ? {
                  gridColumn: 'span ' + (spans[index] || 4), padding: '1px', minHeight: 0,
                  background: badge ? 'linear-gradient(#51432b,#322b22)' : 'linear-gradient(#273e54,#182c40)',
                  borderColor: badge ? '#daa952' : '#425971', borderRadius: 8,
                } : null),
                position: 'relative',   /* v2.3.4172: the unread badge's corner */
              }}>
              {portrait ? (
                <span style={{ display: 'grid', placeItems: 'center', height: 'clamp(15px,16cqh,34px)', aspectRatio: '1' }}>
                  <Icon t={t} px={28} fit />
                </span>
              ) : <Icon t={t} px={narrow ? 24 : (desk ? 52 : 30)} />}
              {badge > 0 ? (
                <span data-more-badge={badge} aria-hidden="true" style={{
                  position: 'absolute', top: 3, right: 3,
                  minWidth: 14, height: 14, padding: '0 3px', borderRadius: 7,
                  background: COL.accent, color: COL.onAccent,
                  fontSize: 11, fontWeight: 900, lineHeight: '14px', textAlign: 'center',
                  fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
                }}>{badge > 99 ? '99+' : badge}</span>
              ) : null}
              <span style={{
                fontSize: desk ? 14 : portrait ? 'clamp(10px, 3.1cqw, 13px)' : 11, fontWeight: 700, color: COL.text,
                lineHeight: 1.1, textAlign: 'center',
                maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                /* v2.3.3527: a label with a soft hyphen breaks there, onto a
                   second line, rather than lose its end to an ellipsis */
                ...(t.soft && !desk && !portrait ? { whiteSpace: 'normal', textOverflow: 'clip' } : null),
              }}>{portrait && id === 'notifications' ? say(SAY, 'morePanel.alerts') : (!desk && !portrait && t.soft) || labelFor(t, S)}</span>
              {/* v2.3.3687: a computer's tile has the room for the line the
                  tile's title carries (statusFor) */}
              {desk ? (
                <span data-more-status={id} style={{
                  fontSize: 11.5, fontWeight: 600, color: COL.text2, lineHeight: 1.25, textAlign: 'center',
                  maxWidth: '100%', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                }}>{statusFor(id, S)}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};
