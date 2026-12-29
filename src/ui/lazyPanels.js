/* v2.3.3717: the windows a player opens now and then, each its own small
   script, loaded the first time it is opened (v2.3.3736: the default; with
   the page, as before, under `?codelazy=0`) -- lazyPanel.js says how and why.  Only
   windows no fight uses; each module here is imported by nothing else that
   is in the main script, or vite would keep it there.
   v2.3.3736: the old windows name their own close (the third argument), for
   the "Couldn't open this" card when a window's script cannot come
   (lazyPanel.js): closed, the game is no longer "busy" behind it.  The
   buildings' windows sit in BroTown's card, whose backdrop closes it, and the
   dashboard's pages under its own back; neither needs one. */
import { lazyPanel, lazyBusPanel } from './lazyPanel.js';
import { shopBus } from './mobile/shopBus.js';
import { aceFlipBus } from './mobile/aceFlipBus.js';
import { controlsTutorialBus } from './mobile/controlsTutorialBus.js';
import { gestureTutorialBus } from './mobile/gestureTutorialBus.js';
import { starterPetBus } from './mobile/starterPetBus.js';
import { infoPopupBus } from './mobile/infoPopupBus.js';
import { spendConfirmBus } from './mobile/dash/spendConfirmBus.js';
import { dailyRewardsBus } from '../game/dailyRewards.js';

/* the old windows, BroTown.jsx */
export const LeaderboardPanel = lazyPanel(() => import('./panels/LeaderboardPanel.jsx'), 'LeaderboardPanel', (p) => p.setShowLeaderboard(false));
export const FeedbackPanel = lazyPanel(() => import('./panels/FeedbackPanel.jsx'), 'FeedbackPanel', (p) => p.setShowFeedback(false));
export const ClanPanel = lazyPanel(() => import('./panels/ClanPanel.jsx'), 'ClanPanel', (p) => p.setShowClanPanel(false));
export const PetHousePanel = lazyPanel(() => import('./panels/PetHousePanel.jsx'), 'PetHousePanel', (p) => p.setShowPetHouse(false));
export const FurniturePanel = lazyPanel(() => import('./panels/FurniturePanel.jsx'), 'FurniturePanel', (p) => p.setShowFurniture(false));
export const DungeonCreatorPanel = lazyPanel(() => import('./panels/DungeonCreatorPanel.jsx'), 'DungeonCreatorPanel', (p) => p.setShowDungeonCreator(false));
export const EncyclopediaPanel = lazyPanel(() => import('./panels/EncyclopediaPanel.jsx'), 'EncyclopediaPanel', (p) => p.setShowEncyclopedia(false));
export const StatScreenPanel = lazyPanel(() => import('./panels/StatScreenPanel.jsx'), 'StatScreenPanel', (p) => p.setShowStatScreen(false));
export const TradeWindowPanel = lazyPanel(() => import('./panels/TradeWindowPanel.jsx'), 'TradeWindowPanel', (p) => p.setTrade2(null));
/* v2.3.7199: character creator and rarely opened panels. Menus3Host handles the alternate dashboard. */
export const NameModal = lazyPanel(() => import('./panels/NameModal.jsx'), 'NameModal');
export const CharacterPicker = lazyPanel(() => import('./panels/CharacterPicker.jsx'), 'CharacterPicker', (p) => p.onClose && p.onClose());
export const InfoPanel = lazyPanel(() => import('./panels/InfoPanel.jsx'), 'InfoPanel', (p) => p.setShowInfo && p.setShowInfo(false));
export const GuildPanel = lazyPanel(() => import('./panels/GuildPanel.jsx'), 'GuildPanel', (p) => p.setShowGuildPanel(false));
export const SocialPanel = lazyPanel(() => import('./panels/SocialPanel.jsx'), 'SocialPanel', (p) => p.setShowSocialPanel(false));
export const SkillsPanel = lazyPanel(() => import('./panels/SkillsPanel.jsx'), 'SkillsPanel', (p) => p.setShowSkills(false));
export const QuestPanel = lazyPanel(() => import('./panels/QuestPanel.jsx'), 'QuestPanel', (p) => p.setQuestPanel(null));
export const InventoryPanel = lazyPanel(() => import('./panels/InventoryPanel.jsx'), 'InventoryPanel', (p) => p.setShowInventory(false));
export const TradePanel = lazyPanel(() => import('./panels/TradePanel.jsx'), 'TradePanel', (p) => p.setShowTrade(false));
export const IncomingTradePanel = lazyPanel(() => import('./panels/IncomingTradePanel.jsx'), 'IncomingTradePanel', (p) => p.setIncomingTrade(null));
export const PlayerListPanel = lazyPanel(() => import('./panels/PlayerListPanel.jsx'), 'PlayerListPanel', (p) => p.setShowPlayerList(false));
export const EmotePanel = lazyPanel(() => import('./panels/EmotePanel.jsx'), 'EmotePanel', (p) => p.onClose && p.onClose());
export const WheelHallPanel = lazyPanel(() => import('./panels/buildings/WheelHallPanel.jsx'), 'WheelHallPanel');
export const SaloonPanel = lazyPanel(() => import('./panels/buildings/WheelHallPanel.jsx'), 'SaloonPanel');
export const DuelRequestPanel = lazyPanel(() => import('./panels/DuelRequestPanel.jsx'), 'DuelRequestPanel', (p) => p.setDuelRequest(null));
export const ThreatIncomingPanel = lazyPanel(() => import('./panels/ThreatIncomingPanel.jsx'), 'ThreatIncomingPanel', (p) => p.setThreatIncoming(null));
export const ClanInviteCard = lazyPanel(() => import('./panels/ClanInviteCard.jsx'), 'ClanInviteCard', (p) => p.onDone && p.onDone());
/* a player's card and profile (PlayerProfilePanel.jsx comes with it) */
export const InspectPlayerPanel = lazyPanel(() => import('./panels/InspectPlayerPanel.jsx'), 'InspectPlayerPanel', (p) => p.setInspectPlayer(null));
/* the buildings' windows: the exchange, the gambling den (DailySpin.jsx with
   it), the arena's */
export const ExchangePanel = lazyPanel(() => import('./panels/buildings/ExchangePanel.jsx'), 'ExchangePanel');
export const GamblePanel = lazyPanel(() => import('./panels/buildings/GamblePanel.jsx'), 'GamblePanel');
export const PartyPanel = lazyPanel(() => import('./panels/buildings/PartyPanel.jsx'), 'PartyPanel');
/* ...and the town's other buildings, opened standing in them: the
   Blacksmith and the Woodworker (BenchParts.jsx shared), the Gem Works (the
   Gem Cutter, the Enchanter, the shard cracking), the cook, the farm (its
   feed and seeds), the auction house and its chat, the shop, the bank, the
   Land Office */
export const SmithyPanel = lazyPanel(() => import('./panels/buildings/SmithyPanel.jsx'), 'SmithyPanel');
export const WoodworkPanel = lazyPanel(() => import('./panels/buildings/WoodworkPanel.jsx'), 'WoodworkPanel');
export const GemWorksPanel = lazyPanel(() => import('./panels/buildings/GemWorksPanel.jsx'), 'GemWorksPanel');
export const CookPanel = lazyPanel(() => import('./panels/buildings/CookPanel.jsx'), 'CookPanel');
export const FarmPanel = lazyPanel(() => import('./panels/buildings/FarmPanel.jsx'), 'FarmPanel');
export const StorePanel = lazyPanel(() => import('./panels/buildings/StorePanel.jsx'), 'StorePanel');
export const VendorPanel = lazyPanel(() => import('./panels/buildings/VendorPanel.jsx'), 'VendorPanel');
export const BankPanel = lazyPanel(() => import('./panels/buildings/BankPanel.jsx'), 'BankPanel');
export const LandOfficePanel = lazyPanel(() => import('./panels/buildings/LandOfficePanel.jsx'), 'LandOfficePanel');

/* the dashboard's pages, BottomDashboard.jsx: the codex (MonsterCodex.jsx and
   its stage, CodexStage.jsx, with it), achievements, ranks, the clan,
   feedback, settings */
export const DashHeroExpanded = lazyPanel(() => import('./mobile/sheet/HeroExpanded.jsx'), 'HeroExpanded');
export const DashBroDoorPage = lazyPanel(() => import('./mobile/sheet/BroCard.jsx'), 'BroDoorPage');
export const DashAchievementsPanel = lazyPanel(() => import('./mobile/dash/AchievementsPanel.jsx'), 'AchievementsPanel');
export const DashAchievementsHead = lazyPanel(() => import('./mobile/dash/AchievementsPanel.jsx'), 'AchievementsHead', null, true);   /* v2.3.3736: quiet: its page says it */
export const DashEncyclopediaPanel = lazyPanel(() => import('./mobile/dash/EncyclopediaPanel.jsx'), 'EncyclopediaPanel');
/* v2.3.6693 (card UI2-codex): a monster's showcase and its doors, the frame's Codex pages (its stage with it) */
export const DashCodexDoorPage = lazyPanel(() => import('./mobile/dash/MonsterShowcase.jsx'), 'CodexDoorPage');
export const DashLeaderboardPanel = lazyPanel(() => import('./mobile/dash/LeaderboardPanel.jsx'), 'LeaderboardPanel');
export const DashClanPanel = lazyPanel(() => import('./mobile/dash/ClanPanel.jsx'), 'ClanPanel');
export const DashFeedbackPanel = lazyPanel(() => import('./mobile/dash/FeedbackPanel.jsx'), 'FeedbackPanel');
export const DashSettingsPanel = lazyPanel(() => import('./mobile/dash/SettingsPanel.jsx'), 'SettingsPanel');
/* v2.3.7192 (card PERF): remaining unopened dashboard pages, sheets and pickers (?codelazy=0 eager) */
export const DashPetsPanel = lazyPanel(() => import('./mobile/dash/PetsPanel.jsx'), 'PetsPanel');
export const DashPetsFramePage = lazyPanel(() => import('./mobile/dash/PetsPanel.jsx'), 'PetsFramePage');
export const DashQuestsPanel = lazyPanel(() => import('./mobile/dash/QuestsPanel.jsx'), 'QuestsPanel');
export const DashQuestDetailPanel = lazyPanel(() => import('./mobile/dash/QuestDetailPanel.jsx'), 'QuestDetailPanel');
export const DashQuestFramePage = lazyPanel(() => import('./mobile/dash/QuestPage.jsx'), 'QuestFramePage');
export const DashSocialPanel = lazyPanel(() => import('./mobile/dash/SocialPanel.jsx'), 'SocialPanel');
export const DashMorePanel = lazyPanel(() => import('./mobile/dash/MorePanel.jsx'), 'MorePanel');
export const DashGuildPanel = lazyPanel(() => import('./mobile/dash/GuildPanel.jsx'), 'GuildPanel');
export const DashStatsPanel = lazyPanel(() => import('./mobile/dash/StatsPanel.jsx'), 'StatsPanel');
export const DashLifeSkillsDoor = lazyPanel(() => import('./mobile/dash/SkillsPanel.jsx'), 'LifeSkillsDoor');
export const DashAboutPanel = lazyPanel(() => import('./mobile/dash/AboutPanel.jsx'), 'AboutPanel');
export const DashAccountPanel = lazyPanel(() => import('./mobile/dash/AccountPanel.jsx'), 'AccountPanel');
export const DashNotificationsPanel = lazyPanel(() => import('./mobile/dash/NotificationsPanel.jsx'), 'NotificationsPanel');
export const DashSelfPanel = lazyPanel(() => import('./mobile/dash/SelfPanel.jsx'), 'SelfPanel');
export const DashJourneyPanel = lazyPanel(() => import('./mobile/dash/JourneyPanel.jsx'), 'JourneyPanel');
export const DashMapPanel = lazyPanel(() => import('./mobile/dash/MapPanel.jsx'), 'MapPanel');
export const DashT2Panel = lazyPanel(() => import('./mobile/dash/T2Panel.jsx'), 'T2Panel');
export const DashInspectPanel = lazyPanel(() => import('./mobile/dash/DashInspect.jsx'), 'DashInspect');
export const DashSpendPointConfirm = lazyBusPanel(spendConfirmBus, (b) => b.state.open, () => import('./mobile/dash/SpendPointConfirm.jsx'), 'SpendPointConfirm');
/* v2.3.6869 (card MN step 12): the new menus' Settings, the rail of five (with today's Settings page's shared part, settingsParts.jsx) */
export const Menus3SettingsLazy = lazyPanel(() => import('./menus3/Menus3Settings.jsx'), 'Menus3Settings');
/* v2.3.6865 (card MN step 6): the new menus' Skills, the ten and a skill's page with its guild */
export const Menus3SkillsLazy = lazyPanel(() => import('./menus3/Menus3Skills.jsx'), 'Menus3Skills');
export const Menus3CounterLazy = lazyPanel(() => import('./menus3/Menus3Counter.jsx'), 'Menus3Counter');   /* v2.3.6872 (card MN step 13): the Counter, its own script */

/* the debug overlay (?dev=1 only) and infrequent bus-driven overlays, GameApp.jsx */
export const DebugOverlay = lazyPanel(() => import('../debug/DebugOverlay.jsx'), 'DebugOverlay');
export const ShopkeeperPanel = lazyBusPanel(shopBus, (b) => b.open, () => import('./panels/ShopkeeperPanel.jsx'), 'ShopkeeperPanel');
export const AceFlipPanel = lazyBusPanel(aceFlipBus, (b) => b.open, () => import('./panels/AceFlipPanel.jsx'), 'AceFlipPanel');
export const ControlsTutorial = lazyBusPanel(controlsTutorialBus, (b) => b.isOpen(), () => import('./mobile/ControlsTutorial.jsx'), 'ControlsTutorial');
export const GestureTutorial = lazyBusPanel(gestureTutorialBus, (b) => b.isOpen(), () => import('./mobile/GestureTutorial.jsx'), 'GestureTutorial');
export const StarterPetModal = lazyBusPanel(starterPetBus, (b) => b.isOpen(), () => import('./mobile/StarterPetModal.jsx'), 'StarterPetModal');
export const InfoPopup = lazyBusPanel(infoPopupBus, (b) => b.isOpen(), () => import('./mobile/InfoPopup.jsx'), 'InfoPopup');
export const DailyRewardsWindow = lazyBusPanel(dailyRewardsBus, (b) => b.win().open, () => import('./mobile/DailyRewardsWindow.jsx'), 'DailyRewardsWindow');

/* v2.3.6695 (card UI2-feats): Feats, the new dashboard's Achievements, in the same script (its landing drawn by
   sheet/BroCard.jsx's door, its deeper pages BottomDashboard's PANELS rows) */
export const DashFeatsPage = lazyPanel(() => import('./mobile/dash/AchievementsPanel.jsx'), 'FeatsPage');
export const DashFeatsPages = lazyPanel(() => import('./mobile/dash/AchievementsPanel.jsx'), 'FeatsPanels');
