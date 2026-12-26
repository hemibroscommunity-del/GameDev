import { shieldIconFor } from '@/rendering/metalShield.js';
import React, { useEffect, useRef, useState } from 'react';
import { REMAINS_NAMES, remainsForKey } from '@/data/remains.js';   /* v2.3.3525: "remains", not "remnants" */
import { gearIdIcon, armorIconFor } from '@/rendering/gearVariants.js'; /* v2.3.1758: one armour art table */
import { weaponMaterial, metalIconPath } from '@/rendering/traits/materialTints.js'; /* v2.3.1760 */
import { COL, panelStyle, getState } from './common.js';
import { eatBus } from '../eatBus.js';
import { itemDetailBus } from './itemDetailBus.js';
import { isLocked as itemIsLocked } from './inventoryLocks.js';
import { reconcileGearStash } from '../../../rendering/gearCatalog.js';
import { getBagEntries } from './bagModel.js';
import { getEquippedSlots, getEquipContribs, GHOST_SRC } from '../sheet/equipModel.js';
import { dashTileSize, DASH_GAP, DASH_ROWS, BAG_HEADER_H } from '../sheet/sheetGeometry.js'; /* v2.3.1646 */ /* v2.3.1328: contribs */
import { bagFilterBus, CATEGORIES } from './bagFilterBus.js'; /* v2.3.1649 */
import { BagFilterChips } from './BagFilterChips.jsx'; /* v2.3.1652 */
import { unequipWeaponSlot, unequipShieldDirect, unequipArmorDirect, unequipGearDirect } from './equipActions.js'; /* v2.3.1330 */
import { getEquip } from '../../../rendering/gearCatalog.js';
import { playVw, panelVw } from '../playViewport.js';
import { SAY } from '@/data/say/inventoryDash.js';   /* v2.3.6349: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { assetUrl } from '@/game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

// Category filter chips.  "All" comes first so the player always opens
// the bag with everything visible.  v2.3.1231: UI Bible icons replace
// the legacy emoji glyphs (owner request); glyph kept as the
// image-failure fallback.
// v2.3.1312 (round-8): the owner's dedicated bag filter set replaces
// the borrowed nav/combat/skill art — Potion finally gets a real
// potion instead of the soak droplets.
/* v2.3.1652: the roster moved to bagFilterBus (see there); re-exported
   so every existing importer of InventoryPanel.CATEGORIES still works. */
export { CATEGORIES } from './bagFilterBus.js';
import { shopBus } from '../shopBus.js';   /* v2.3.2059: the bag is half the shop */
import { tradeBagBus } from '../tradeBagBus.js';   /* v2.3.2149: ...and half the trade */
import { lifeKindFor, lifeKindForGear } from './bagLife.js';   /* v2.3.2815: the bag's small motions */
import { DAILY_CHEST_ICON } from '@/rendering/chestPreload.js';   /* v2.3.2820 */
import { SALVAGE, essenceKey, essenceName, essenceIcon } from '@/data/salvage.js';   /* v2.3.3141: the essences */
import { FARM_ITEM_NAMES, farmLookFor, farmIconFor } from '@/data/farmCrops.js';   /* v2.3.3127: the farm's goods; v2.3.3281: their pictures */
import { HARDENED_WOOD_NAMES, isHardenedWoodKey, hardenedWoodIcon } from '@/data/hardenedWood.js';   /* v2.3.3139: hardened wood */
import { SMELT_RECIPES } from '@/data/items.js';   /* v2.3.7387: all 19 smelted bar display names */
import { DISH_NAMES, dishFor } from '@/data/dishes.js';   /* v2.3.3130: the Cookhouse's meals and brews */
import { TRAP_ICON_URL } from '@/rendering/controlsPreload.js';   /* v2.3.3120: the box trap's picture */
import { COOKED_FISH_ICONS, COOKED_FISH_ICON_DEFAULT } from '@/data/foodIcons.js';   /* v2.3.3260 */
import { setDropThumbs } from '@/game/dropLook.js';   /* v2.3.3473: a dropped item is drawn on the ground as its bag picture */
import { GEM_ELEMENTS, gemRawKey, gemCutKey, gemName, gemIcon, parseGemKey } from '@/data/gems.js';   /* v2.3.3516: gems are bag items */
import { shardByKey } from '@/data/shards.js';   /* v2.3.3861: only a shard the game has gets a picture */
import { fishPlainKey, fishArtStyle, fishVariantOf, FISH_VARIANT_NAMES } from '@/data/fishVariants.js';   /* v2.3.4036: the rare fish -- the species' picture, washed pale or badged L, and their names */
import { itemKind } from '../../reveal/identify.js';
import { shownUnrevealed } from '@/game/revealBag.js';   /* v2.3.4012: a mystery piece waits in the bag as a "?" */
import { UnrevealedMark } from '@/ui/reveal/UnrevealedMark.jsx';
import { AFTER_PAINT } from '../../afterPaint.js';   /* v2.3.6281: the first measure off the commit (card HB2 PR 2) */

// Light heuristic — classify an inventory key into one of the four
// category filters.  Items the heuristic doesn't recognise fall through
// to "crafting" since most pickup keys (wood_oak, fish_salmon, ore_iron,
// monster bones, etc.) are crafting materials.
export const classify = (key) => {
  const k = (key || '').toLowerCase();
  /* v2.3.3130: FOOD -- cooked fish and the Cookhouse's meals, the things you
     EAT (the farming plan's "a Food filter ... in the bag") -- files under the
     potions' chip, renamed Consumable (bagFilterBus.js says why it is not a
     chip of its own).  First, so a fish named like a weapon is still food.
     Mirrored by the store's tab (server store.js _stCategory). */
  if (/^cooked_fish_|^meal_/.test(k)) return 'potion';
  if (/sword|bow|staff|spear|axe|dagger|hammer|wand|gauntlet/.test(k)) return 'weapon';
  if (/helm|cuirass|armor|shield|robe|cape|boots|gloves|mail|plate/.test(k)) return 'armor';
  /* ═══ v2.3.2145: THE BOTTLE YOU JUST BOUGHT IS UNDER *POTIONS* ═══
     Owner, a second time: "fix the potion landing in the bag after buying it.
     That hasn't been fixed yet."

     It DOES land in the bag -- v2.3.2127 is on main and mp-potions taps the
     real Buy button and finds the key in rpg.inventory. What it does not do
     is land where you go looking for it. Every filter chip reads `cat`, `cat`
     is this function, and this function decided what a potion was by matching
     ENGLISH WORDS: potion, elixir, tonic, salve, brew, tincture. The shop
     sells a swiftDraught, a manaShard, staminaSalts and a whetstone. Not one
     of those words appears in any of those keys, so all four filed themselves
     under CRAFTING, and tapping Potions showed an empty bag right after
     buying a potion.

     The word-list stays for anything the game mints later that reads like a
     potion, but the shop's own consumables are matched by KEY first, off the
     same POTION_THUMBS table that already gives them their bottle art and
     already tells the popup which ones get a Drink button. That table has to
     list exactly these keys anyway, so it cannot drift: an item with a bottle
     picture and a Drink button now necessarily sorts as a potion too. */
  if (isPotionKey(k)) return 'potion';
  if (/potion|elixir|tonic|salve|brew|tincture|draught/.test(k)) return 'potion';
  return 'crafting';
};

// Per-key thumbnail asset overrides.  When present, ItemTile renders an
// <img> instead of the emoji glyph so the bag reflects what the player
// actually caught/crafted.  Currently only fish-08 is wired — map all
// fish_* inventory keys to its frame-0 thumbnail; expand once additional
// fish sprites are wired into the minigame.
/* v2.3.1325 (owner icon sheets): the whole bag catalog repainted in
   one consistent style — everything now lives under /icons/items/.
   The old per-type dirs (icons/wood, icons/cook, ...) keep their files
   for any legacy surface still pointing at them. */
/* v2.3.6743: the hand key ITEMS_V ('?v=2.3.4222', kept in lockstep in five
   files since v2.3.1710) is gone (card KEEP PR 3b).  A written-out icon
   below is stamped with its file's own version by the build
   (tools/assets/keepVersions.mjs); one BUILT from parts asks assetUrl, so a
   changed picture is a new address everywhere at once and the folder can be
   kept a year.  It stays for two lines only, the bow's and a shard's, whose
   TEXT server/test/owner-icons.test.mjs 8g and bag-icons.test.mjs 5c read (a
   server file is not this card's: keep-sfx.test.mjs LEFT lists them). */
const ITEMS_V = '?v=2.3.4222';
const WOOD_THUMB = '/icons/items/wood-log.webp';
const BURNT_DUST_THUMB = '/icons/items/burnt-dust.webp';
const SLIME_REMNANTS_THUMB = '/icons/items/remnants-slime.webp';
const SNOWMAN_REMNANTS_THUMB = '/icons/items/remnants-snowman.webp';
const FIRE_GOBLIN_REMNANTS_THUMB = '/icons/items/remnants-fire-goblin.webp';
const SKELETON_REMNANTS_THUMB = '/icons/items/remnants-skeleton.webp';
/* Per-tier fish thumbnails (raw + cooked).  Order matters in thumbFor:
   match longer prefixes first so e.g. fish_clownfish doesn't fall
   through to the generic fish_ branch. Add an entry per tier; the
   generic 'fish' / 'cooked_fish' fallbacks catch unmapped tiers. */
const FISH_THUMBS = {
  fish_clownfish: '/icons/items/fish-clownfish.webp',
  fish_trout: '/icons/items/fish-trout.webp', /* v2.3.1325: trout finally has its own art */
  /* v2.3.3094: the Wheel's levels 21-40 (tools/make_tier_art.py past20) */
  fish_salmon: '/icons/items/fish-salmon.webp',
  fish_pike: '/icons/items/fish-pike.webp',
};
/* v2.3.3260: the cooked fish's table lives in data/foodIcons.js, which the
   loading screen reads too (the quick-eat button shows them mid-fight) */
const COOKED_FISH_THUMBS = COOKED_FISH_ICONS;
const FISH_THUMB_DEFAULT = '/icons/items/fish-minnow.webp';
const COOKED_FISH_THUMB_DEFAULT = COOKED_FISH_ICON_DEFAULT;
export const ORE_THUMBS = {  /* v2.3.2822: exported for the Smelting rows */
  ore_copper_ore: '/icons/items/ore-copper.webp',
  /* v2.3.3012: the Wheel grows iron (levels 1-10) and black steel (11-20);
     each its own colours, gradient-mapped from the copper lump by
     tools/make_tier_art.py */
  ore_iron_ore: '/icons/items/ore-iron.webp',
  ore_black_steel_ore: '/icons/items/ore-black-steel.webp',
  /* v2.3.3094: and titanium (levels 21-30) and obsidian (31-40), the forge's
     next two metals */
  ore_titanium_ore: '/icons/items/ore-titanium.webp',
  ore_obsidian_ore: '/icons/items/ore-obsidian.webp',
};
/* v2.3.3012: and softwood and hardwood, the log recoloured the same way; the
   pine log (and any wood not listed) keeps the one log picture */
const WOOD_THUMBS = {
  wood_softwood: '/icons/items/wood-softwood.webp',
  wood_hardwood: '/icons/items/wood-hardwood.webp',
  wood_cedar_wood: '/icons/items/wood-cedar.webp',   /* v2.3.3094 */
  wood_maple_wood: '/icons/items/wood-maple.webp',
};
const ORE_THUMB_DEFAULT = '/icons/items/ore-copper.webp';
/* v2.3.2822: smelted bars (server smelting.js).  One painted grey ingot, the
   owner's, gradient-mapped per metal by tools/make_bar_icons.py -- a new metal
   is a line there and a line here. */
export const BAR_THUMBS = {
  bar_copper:       '/icons/items/bar-copper.webp',
  /* v2.3.3092: the armour forge's two other metals (the file names are the
     metal ids, as the armour's own icons are) */
  bar_iron:         '/icons/items/bar-iron.webp',
  bar_black_steel:  '/icons/items/bar-blacksteel.webp',
  /* v2.3.7387 (Batch D1): all upper-tier smelted bars */
  bar_titanium:     '/icons/items/bar-titanium.webp',
  bar_obsidian:     '/icons/items/bar-obsidian.webp',
  bar_mythril:      '/icons/items/bar-mythril.webp',
  bar_diamond:      '/icons/items/bar-diamond.webp',
  bar_abyssal:      '/icons/items/bar-abyssal.webp',
  bar_dragonbone:   '/icons/items/bar-dragonbone.webp',
  bar_shadowsteel:  '/icons/items/bar-shadowsteel.webp',
  bar_bloodstone:   '/icons/items/bar-bloodstone.webp',
  bar_runestone:    '/icons/items/bar-runestone.webp',
  bar_sunstone:     '/icons/items/bar-sunstone.webp',
  bar_demonite:     '/icons/items/bar-demonite.webp',
  bar_spiritforge:  '/icons/items/bar-spiritforge.webp',
  bar_starforged:   '/icons/items/bar-starforged.webp',
  bar_celestial:    '/icons/items/bar-celestial.webp',
  bar_antimatter:   '/icons/items/bar-antimatter.webp',
  bar_worldbreaker: '/icons/items/bar-worldbreaker.webp',
};
/* v2.3.1696 (owner: "the fishing pole sprite has some of the background that
   failed to get keyed out in the holes between the fishing line and the
   fishing pole").  Confirmed by counting: of 256x256, 51,876 px were already
   transparent and 1,188 opaque near-white ones remained — the enclosed gaps
   between the line and the rod, which a border-flood keyer can never reach
   because they don't touch the outside.  Re-keyed on NEAR-WHITE + NEAR-NEUTRAL
   wherever it sits, so coloured highlights (the red float) survive.
   Shipped as a PNG at the time because there was no webp ENCODER here —
   Chromium did the decoding, which is why this was fixable at all.
   v2.3.2068: there IS one now (Pillow is built with libwebp — see
   tools/webp_icons.py), so the re-keyed art is a LOSSLESS webp and this
   line no longer points at a .png.  The old un-keyed fishing-pole.webp it
   replaces was still being served to the quest card in data/gameSystems.js,
   so that card gets the fixed art too. */
const FISHING_POLE_THUMB = '/icons/items/fishing-pole.webp';
/* v2.3.1689 (owner: "use these sprites for the woodcutting axe and the
   pickaxe ... You currently just have a log thumbnail for the woodcutting
   axe").  The owner's two-tool sheet, split into one square icon each,
   background keyed out and box-downscaled to 192px.  Shipped as PNG because
   there was no webp encoder in the build; v2.3.2068 converted both to
   LOSSLESS webp (identical pixels, ~43% fewer bytes) now that there is one. */
const WOODCUTTING_AXE_THUMB = '/icons/items/woodcutting-axe.webp';
const MINING_PICKAXE_THUMB  = '/icons/items/mining-pickaxe.webp';
const RARE_GEM_THUMB        = '/icons/ui/cur-gem.webp'; /* v2.3.1924 */
/* ═══ v2.3.2055: THE POTIONS, AS REAL ART ═══
 * Owner-supplied. Three of the five map onto consumables that actually exist
 * (SHOP_ITEMS in server/src/data.js), and those are the three wired here:
 *   whetstone    -> the purple one with the flexing arm. It IS the damage
 *                   buff, so the art says what the item does without a word.
 *   manaShard    -> blue.
 *   staminaSalts -> gold.
 * v2.3.2062: the GREEN bottle is wired now -- it is the Swift Draught (owner:
 * "a speed potion that lets you run 1.5x speed 3 mins"). Its file is named
 * antidote because that is what the sheet called it; the art is simply a green
 * potion and there is still no antidote item in this game.
 * The RED one stays staged and unused: there is no health potion, and
 * inventing a consumable to justify art is a design change nobody asked for. */
const POTION_THUMBS = {
  whetstone:    '/icons/items/potion-fury.webp',
  /* v2.3.2062: the green bottle of the owner's set, unclaimed until now. */
  swiftdraught: '/icons/items/potion-antidote.webp',
  manashard:    '/icons/items/potion-mana.webp',
  staminasalts: '/icons/items/potion-stamina.webp',
  /* v2.3.3525: Zoom Juice, the stamina bottle in carrot orange
     (tools/make_tour_townsfolk.py) -- and so drinkable (isPotionKey) */
  zoomjuice:    '/icons/items/potion-zoom.webp',
  /* v2.3.2063: not a potion, but it sits on the same shelf and it had no art
     at all -- Shopkeeper Bro's staples drew two bare '◇' diamonds next to
     three painted bottles, which reads as a loading failure rather than as an
     item. The minnow's own thumb already existed for the COOKED FISH key;
     this is the same picture under the SHOP's spelling of it. */
  cookedminnow: '/icons/items/cooked-minnow.webp',
};
/* Elemental shards: one webp per zone, /icons/items/<key>.webp
   following the keys defined in src/data/shards.js (shard_meadow,
   shard_ember, ...).  thumbFor() takes the shard_ prefix branch
   below so any zone we add later just needs its shards.js entry and
   the webp dropped in (v2.3.3861: a key shards.js does not name gets
   no picture) -- no new code in the inventory panel. */
export const thumbFor = (key) => {
  /* v2.3.4036: an albino or large fish is drawn as its species (no new art) */
  const k = fishPlainKey((key || '').toLowerCase());
  /* v2.3.2104: FIRST. It matches no rule below and would fall to `null`, which
     is what sent it to the emoji fallback. */
  if (isTicketKey(k)) return GOLDEN_TICKET_THUMB;
  if (isChestKey(k)) return DAILY_CHEST_ICON;   /* v2.3.2820: the owner's chest art (chestPreload.js) */
  /* v2.3.2107: the owner's cape art, the same file the character sheet's cape
     slot uses -- one drawing of the garment, two places it appears. */
  if (isCapeItemKey(k)) return assetUrl(`/icons/items/${k.replace('cape_', 'cape-')}.webp`);
  /* v2.3.2055: FIRST, and lowercased-exact. The keys are camelCase
     ('manaShard', 'staminaSalts'), so they are matched on the lowered form --
     and above every prefix rule below, because 'whetstone' contains 'stone'
     and would otherwise be handed the ore picture. */
  if (POTION_THUMBS[k]) return POTION_THUMBS[k];
  if (COOKED_FISH_THUMBS[k])        return COOKED_FISH_THUMBS[k];
  if (k.startsWith('cooked_fish_')) return COOKED_FISH_THUMB_DEFAULT;
  if (k.startsWith('burnt_'))       return BURNT_DUST_THUMB;
  if (FISH_THUMBS[k])               return FISH_THUMBS[k];
  if (k.startsWith('fish_'))        return FISH_THUMB_DEFAULT;
  if (WOOD_THUMBS[k])               return WOOD_THUMBS[k];   /* v2.3.3012 */
  if (k.startsWith('wood_'))        return WOOD_THUMB;
  if (ORE_THUMBS[k])                return ORE_THUMBS[k];
  if (k.startsWith('ore_'))         return ORE_THUMB_DEFAULT;
  if (BAR_THUMBS[k])                return BAR_THUMBS[k];   /* v2.3.2822 */
  /* v2.3.3141: an essence (salvage.js) -- its grade's glowing orb with its
     metal's bar, tools/make_essence_icons.py */
  if (k.startsWith('essence_') && essenceIcon(k)) return essenceIcon(k);
  if (isHardenedWoodKey(k))         return hardenedWoodIcon(k);   /* v2.3.3139; the owner's since v2.3.3281 */
  /* v2.3.3281: the owner's bag icons (tools/ui/cut-bag-icons.py): a seed its
     packet, a crop as harvested, compost its sack (data/farmCrops.js), and
     each Cookhouse dish (data/dishes.js `icon`).  Their glyphs (iconFor) stay
     the fallback.  Exact keys, so no prefix rule above or below can claim one. */
  const farmPic = farmIconFor(k);
  if (farmPic)                      return farmPic;
  const dishPic = dishFor(k);
  if (dishPic && dishPic.icon)      return dishPic.icon;
  /* v2.3.3516: a gem, raw or elemental (data/gems.js) -- its element's own
     icon, already drawn in the gem's shape, until the owner's gem pictures
     (the gem plan's Phase 3).  Exact keys (parseGemKey): 'gem_stone' must
     never fall to the ore rule's 'stone'. */
  const gemPic = gemIcon(k);
  if (gemPic)                       return gemPic;
  /* v2.3.3861: a shard the game HAS (data/shards.js, one webp each), not any
     `shard_` key.  A Workshop kill minted `shard_dungeon:<run id>` until
     v2.3.3170 (docs/specs/dungeons.md) and older characters still carry it,
     as Diego's stock may: '/icons/items/shard_dungeon:...' is no file, so the
     bag, the shop, the bank and the trade window drew the browser's broken-
     picture box (the owner, on an older character, 2026-10-29: "items that
     looked like placeholder art").  Nothing here: the caller's glyph. */
  if (k.startsWith('shard_'))       return shardByKey(k) ? `/icons/items/${k}.webp${ITEMS_V}` : null;
  /* v2.3.1924: the rare gem monsters drop at 1-in-200 (server/src/data.js
     RARE_GEM_KEY).  It borrows the gem icon this panel ALREADY uses for its
     GEM stat row — one gem picture in the bag, not two that have to be told
     apart.  prettyName turns the key into "Rare Gem" with no table entry. */
  if (k === 'rare_gem')             return RARE_GEM_THUMB;
  /* v2.3.3120: the box trap -- TrapButton.jsx shows the same picture
     (v2.3.3281: the owner's, controlsPreload.js TRAP_ICON_URL) */
  if (k === 'trap_box')             return TRAP_ICON_URL;
  if (k === 'fishing_pole')         return FISHING_POLE_THUMB;
  /* v2.3.1689: the three gathering tools all have real art now.  These sit
     ABOVE no prefix rule on purpose — 'woodcutting_axe' does not match
     'wood_', but the next tool key might, and an exact match can't drift. */
  if (k === 'woodcutting_axe')      return WOODCUTTING_AXE_THUMB;
  if (k === 'mining_pickaxe')       return MINING_PICKAXE_THUMB;
  /* v2.3.7005: the shovel (farming anywhere in BroTown, card FRM) wears the
     farm's own dig picture, the spade the Dig button shows (no new art) */
  if (k === 'farming_shovel')       return '/ui/controls/farm-dig.webp?v=2.3.3526';
  if (k === 'slime-remnants')       return SLIME_REMNANTS_THUMB;
  if (k === 'fire-goblin-remnants') return FIRE_GOBLIN_REMNANTS_THUMB;
  if (k === 'skeleton-remnants')    return SKELETON_REMNANTS_THUMB;
  if (k === 'snowman')              return SNOWMAN_REMNANTS_THUMB;
  return remainsForKey(k)?.icon || null;
};
/* v2.3.3473: the renderer draws a dropped item from this same lookup
   (game/dropLook.js says why it is handed over rather than imported) */
setDropThumbs(thumbFor);

// Friendly icon for a key — looks up by simple pattern.  Falls back to
// a tier-coloured ◇.  We keep things lightweight: the bag is a dashboard
// glance tool, not a crafting deep-dive.
/* ═══ v2.3.2054: DISPLAY NAMES THAT ARE NOT THE KEY ═══
 * Owner, on the whetstone: "I'd rather it be called something else and look
 * more like a Potion."
 *
 * Names are otherwise DERIVED from the inventory key (prettyName), which is
 * why renaming one has to live somewhere. This is that somewhere -- the same
 * module that already owns the item's picture and its glyph, so the three
 * facts about how an item PRESENTS sit together.
 *
 * THE KEY STAYS 'whetstone'. It is in players' saved inventories and in the
 * server's own effect table (server/src/data.js: cost 35, effect dmgBuff), so
 * changing it would need a storage migration to avoid quietly deleting the
 * item out of every bag that holds one -- a lot of risk for a word. The key is
 * an identifier; this is the label. They are allowed to differ, and this map
 * is where anyone looking for the mismatch will find it explained. */
export const ITEM_NAMES = Object.assign(Object.create(null), {
  whetstone: 'Fury Tonic',
  swiftDraught: 'Swift Draught',   /* v2.3.2062 */
  /* v2.3.2055: the other two consumables read as keys in the bag otherwise
     ('ManaShard', 'StaminaSalts' out of prettyName).
     v2.3.2062: the BAG has called it a Draught since v2.3.2055 while the
     vendor's own shelf still said "Mana Shard" -- one item under two names,
     one screen apart. The vendor label now matches this one. */
  manaShard: 'Mana Draught',
  staminaSalts: 'Stamina Tonic',   /* v2.3.3132: brewed at the Cookhouse from carrots, no longer Diego's salts */
  zoomJuice: 'Zoom Juice',         /* v2.3.3525: three carrots at the Cookhouse, 25% faster for 5 minutes */
  daily_chest: 'Daily Chest',   /* v2.3.2820: the daily login reward (server dailychest.js) */
  bar_copper: 'Copper Bar',     /* v2.3.2822: prettyName would say "Bar Copper" (server smelting.js) */
  /* v2.3.3127: seeds, crops and compost (server farm.js) -- prettyName would
     say "Seed Carrot" and "Herb Firebloom" */
  ...FARM_ITEM_NAMES,
  /* v2.3.3130: the Cookhouse's dishes (data/dishes.js) -- prettyName would say
     "Meal Herb Bread" and "Brew Firebloom Tea" */
  ...DISH_NAMES,
  ...Object.fromEntries(Object.keys(SMELT_RECIPES).map((k) => [k, SMELT_RECIPES[k].name])),
  trap_box: 'Box Trap',         /* v2.3.3120: one log at the Woodworker (server trapping.js); prettyName would say "Trap Box" */
  /* v2.3.3525: a slain monster's REMAINS -- the owner: "change 'remnants' to
     'remains' since it's a more common term" (data/remains.js; the keys stay) */
  ...REMAINS_NAMES,
  /* v2.3.3139: hardened wood (server hardenedwood.js) -- prettyName would say
     "Hardened Pine"; the owner's "hardened (name) wood" */
  ...HARDENED_WOOD_NAMES,
  /* v2.3.4036: "Albino Trout", "Cooked Large Pike" (data/fishVariants.js) */
  ...FISH_VARIANT_NAMES,
});
/* v2.3.3141: the nine essences salvage leaves (data/salvage.js): "Rare Iron
   Essence", not "Essence Rare Iron" out of the key.  Written from the table,
   so a metal added there is named here without a line of its own. */
for (const g of SALVAGE.ESSENCE_GRADES) {
  for (const m of Object.keys(SALVAGE.METALS)) ITEM_NAMES[essenceKey(g, m)] = essenceName(essenceKey(g, m));
}
/* v2.3.3516: the gems (data/gems.js) -- "Raw Frost Gem" and "Frost Gem", not
   "Gem Raw Frost" out of the key; every screen that names an item from this
   table (the card, the shop, the auction house, the trade, Ace) says it */
for (const e of GEM_ELEMENTS) {
  ITEM_NAMES[gemRawKey(e)] = gemName(gemRawKey(e));
  ITEM_NAMES[gemCutKey(e)] = gemName(gemCutKey(e));
}

/* v2.3.2820: the daily chest -- opened from the bag, rolled by the worker. */
export const DAILY_CHEST_KEY = 'daily_chest';
export const isChestKey = (key) => key === DAILY_CHEST_KEY;

/* ═══ v2.3.2103: THE GOLDEN TICKET WAS INVISIBLE IN THIS BAG ═══
 * Owner, mid-event, looking at his own inventory: "Hold on I think people
 * might have gotten it? Is it this 1?"
 *
 * It was not, and the reason he had to ask is the bug. `goldticket_` appeared
 * in the client in exactly ONE file -- src/ui/panels/InventoryPanel.jsx, the
 * older full-screen inventory, where the Open button lives. THIS bag, the one
 * on the dashboard that players actually use, had no name for it, no icon,
 * and no way to open it. A ticket sitting in someone's bag right now reads as
 * an unnamed generic item, and the prize cannot be claimed from the screen
 * they are looking at.
 *
 * Matched by PREFIX, not by the one key: the ticket id is built as
 * `${TICKET_PREFIX}${capeId}` (server/src/eventcapes.js), so a second cape
 * would mint `goldticket_<something>` and a table keyed on the crimson one
 * would go quiet again on the day a new contest starts. */
export const TICKET_KEY_PREFIX = 'goldticket_';
export const isTicketKey = (key) => String(key || '').startsWith(TICKET_KEY_PREFIX);
/* v2.3.2104: the owner's artwork, keyed off its black ground and squared to
   the 256 tile by tools/import_ticket_icon.py. v2.3.2103 shipped an emoji
   glyph because no file existed -- honest as a placeholder and wrong as a
   destination, for the prize of a public contest. */
const GOLDEN_TICKET_THUMB = '/icons/items/golden-ticket.webp';
/* v2.3.2107: the cape the ticket opens into. Same prefix rule as the ticket
   and for the same reason -- the key is `cape_${capeId}` server-side, so a
   second cape must not need a second table entry to be visible. */
export const CAPE_ITEM_PREFIX = 'cape_';
export const isCapeItemKey = (key) => String(key || '').startsWith(CAPE_ITEM_PREFIX);

/* ═══ v2.3.2127: WHICH BAG ITEMS ARE DRINKABLE ═══
 * Owner: "Also work on putting a potions to inventory after buying." A staple
 * bought from Shopkeeper Bro is a bottle in the bag now (server: shop.js
 * _shopBuy), and the popup needs to know which keys get a Drink button.
 *
 * DERIVED from POTION_THUMBS rather than written out again. That map already
 * has to list exactly these keys to give them art, and it is already
 * lowercase-keyed for the same reason this is: the ids are camelCase
 * ('manaShard', 'staminaSalts'). A second hand-kept list would be a second
 * thing to forget on the day a bottle is added -- and the failure would be
 * silent, an item with a picture and no way to use it, which is precisely the
 * "bottle nobody can open" v2.3.2063 refused to sell.
 *
 * The SERVER's list is SHOP_ITEMS, and it is the authority: _handleDrinkRequest
 * gates on hasOwnProperty against it, so a key that is here and not there gets
 * a button that does nothing rather than a drink it should not have. The
 * mirror-audit suite already pins the client's vendor table against that same
 * server table, which is what keeps the two from drifting. */
export const isPotionKey = (key) => Object.prototype.hasOwnProperty.call(
  POTION_THUMBS, String(key || '').toLowerCase())
  /* v2.3.3130: ...and the Cookhouse's brews, drunk by the same potion_drink
     (the worker's _handleDrinkRequest takes DISHES brews too). */
  || !!((dishFor(key) || {}).slot === 'brew');

export const iconFor = (key) => {
  /* v2.3.2103: FIRST, above every pattern below. 'goldticket_crimson'
     contains no word any of them match, so it fell through to the generic
     tier diamond -- the prize of a public contest drawn as "unknown item".
     No art file exists for it, and a glyph that reads as a ticket is more
     honest than borrowing a coin's picture. */
  if (isTicketKey(key)) return '\uD83C\uDF9F';
  /* v2.3.2820: the daily chest.  A glyph until chest art is generated
     (UI-BIBLE icon prompts) -- the same honest placeholder the ticket had. */
  if (isChestKey(key)) return '\uD83C\uDF81';
  const k = (key || '').toLowerCase();
  /* v2.3.3127: the farm's goods, by exact key and above the herb pattern
     below, which would draw every herb the same leaf -- a seedling for a
     seed, each crop its own glyph, a worm for compost (data/farmCrops.js).
     Glyphs until crop art is made, the daily chest's honest placeholder. */
  const farmLook = farmLookFor(k);
  if (farmLook) return farmLook;
  /* v2.3.3130: a Cookhouse dish, its own glyph (data/dishes.js) -- a glyph
     until dish art is made, as the crops have. */
  const dish = dishFor(key);
  if (dish && dish.look) return dish.look;
  /* v2.3.3516: a gem -- above the ore rule, which 'gem_' and 'gem_stone'
     would match (a pickaxe for a gem) */
  if (parseGemKey(k)) return '\uD83D\uDC8E';
  /* v2.3.3861: a shard with no picture (thumbFor above: an old
     `shard_dungeon:<run id>`) is still a crystal, not the unknown '\u25C7' */
  if (k.startsWith('shard_')) return '\uD83D\uDC8E';
  /* v2.3.2052: the three town-shop consumables, by EXACT key and above every
     pattern below. They had no entry at all, so a whetstone in your bag drew
     the '◇' fallback -- and it did so before Shopkeeper Bro existed; putting
     them on his shelf is just what made it visible. The glyphs are the ones
     the old shop used in its own item names (SHOP_ITEMS_FOR_SALE), so nothing
     is being invented here, only reconnected.
     Exact matches, because 'whetstone' contains 'stone' and would otherwise
     be handed the pickaxe by the ore rule three lines down -- which is how it
     would have gone wrong quietly. */
  /* v2.3.2054: a potion, not a rock -- see ITEM_NAMES above. The potion
     pattern three lines down would not match 'whetstone', so it is named
     here explicitly rather than by renaming the key. */
  if (k === 'whetstone')  return '🧪';
  if (k === 'swiftdraught') return '🌿';   /* v2.3.2062 */
  if (k === 'antidote')   return '🍃';
  if (k === 'trap_basic') return '🪤';
  /* v2.3.2063: the shop's own spelling of it. SHOP_ITEMS calls it basicTrap
     and the granted inventory key is basic_trap -- both resolve here, because
     a shelf slot and a bag slot showing different pictures of one item is the
     kind of thing nobody reports and everybody notices. */
  if (k === 'basictrap' || k === 'basic_trap' || k === 'trap_box') return '🪤';   /* v2.3.3120: + the box trap */
  if (/sword/.test(k))   return '⚔';
  if (/bow/.test(k))     return '🏹';
  if (/staff|wand/.test(k)) return '🪄';
  if (/shield|armor|helm|plate|mail/.test(k)) return '🛡';
  if (/potion|elixir|tonic|salve/.test(k))    return '🧪';
  if (/wood|log|plank/.test(k))               return '🪵';
  if (/fish|salmon|cod|trout/.test(k))        return '🐟';
  if (k.startsWith('hardened_'))              return '\uD83E\uDEB5';   /* v2.3.3139: hardened wood is wood ('hardened_pine' has no 'wood' in it) */
  if (k.startsWith('bar_'))                   return '\uD83E\uDDF1';   /* v2.3.2822: above the ore rule, which 'bar_copper' would match */
  if (/ore|iron|copper|stone|gem/.test(k))    return '⛏';
  if (/herb|leaf|flower/.test(k))             return '🌿';
  if (/bone|skull|tooth/.test(k))             return '🦴';
  if (/coin|gold/.test(k))                    return '🪙';
  return '◇';
};

/* ═══ v2.3.2059: WHILE SHOPKEEPER BRO IS OPEN, THIS TILE IS A SELL BUTTON ═══
 *
 * Owner: "Your existing bag should become one half of the shop interface.
 * Don't open another inventory or cover it. ... Tap my inventory -> sell it.
 * Tap his inventory -> buy it."
 *
 * So the shop does not draw a second copy of your bag -- it borrows THIS one.
 * Two things change and only while the drawer is open:
 *   - the tap selects the item for sale instead of opening the item popup
 *   - a tiny gold quote appears in the slot: what Bro pays PER UNIT right
 *     now, with an arrow saying whether that is under or at the top price
 * Both revert the instant the drawer closes; nothing here is a permanent
 * change to the bag.
 *
 * THE NUMBER IS THE SERVER'S. It is read out of shopBus, which is only ever
 * written from a shop_state event. The client has no price table -- if it
 * had one, a slot could quietly promise a price that settlement then
 * disagreed with, and the whole point of a public pile with a decaying
 * offer is that the number you see is the number you get. */
const ShopQuoteBadge = ({ ikey }) => {
  const q = shopBus.quoteFor(ikey);
  if (!q || typeof q.buy !== 'number' || q.buy <= 0) return null;
  /* Under the top price means his pile is already deep -- the arrow is the
     one-glance version of "the more I have, the less I pay". */
  const soft = typeof q.base === 'number' && q.base > q.buy;
  return (
    <span data-shop-quote={ikey} style={{
      position: 'absolute', left: 2, bottom: 1,
      display: 'inline-flex', alignItems: 'center', gap: 1,
      padding: '0 3px', borderRadius: 3,
      background: 'rgba(9,14,17,.82)',
      color: soft ? '#B08A45' : '#EAC675',
      fontSize: 11, lineHeight: '13px', fontWeight: 700,
      fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
    }}>{say(SAY, 'inventoryDash.quoteGold', { buy: q.buy })}{soft ? '\u2193' : '\u2191'}</span>
  );
};

/* v2.3.4151: `onSelect` -- the Gear tab's bag (GearTab.jsx): a tap SELECTS
   the tile (its blue ring, `selected`) and the middle panel shows it, instead
   of opening the item card.  The shop's and the trade's taps still come first:
   while either window is open the bag is half of it, as before. */
export const ItemTile = ({ ikey, count, style: styleOverride, onSelect, selected, kit }) => {
  /* v2.3.1228: owner correction — the bag showed category colors
     (weapons blue, armor green) that read as fake rarity and clashed
     with the popup's honest grey.  Materials/keys carry no quality, so
     every plain inventory tile gets the quiet common edge (§11). */
  const color = 'rgba(139, 150, 149, 0.55)';
  /* v2.3.177 (F3): every tile opens the ItemDetailPopup -- cook /
     eat / lock all flow through the popup's action buttons now,
     so the inline tap handlers for fish are deprecated. The popup
     decides what actions are valid for the item. */
  const handleTap = (e) => {
    e.stopPropagation();
    /* v2.3.210: capture tile rect so the popup can anchor itself
       beside the tapped cell instead of centering on the viewport. */
    let anchor = null;
    try {
      const rect = e.currentTarget.getBoundingClientRect();
      anchor = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    } catch (_e) {}
    /* v2.3.2059: shopping mode -- see ShopQuoteBadge above. The popup is
       suppressed rather than layered over the drawer: two windows about the
       same item, one of them covering the bag the shop is built on top of,
       is exactly the "don't open another inventory" the owner ruled out. */
    if (shopBus.open) { shopBus.setSel(ikey, 'bag'); return; }
    /* v2.3.2149: a live trade takes the bag the same way the shop does.
       Owner: "change the player to player trade menu to be like the
       shopkeeper trade menu where it just attaches to the player bag."
       The popup is suppressed for the same reason it is for the shop: two
       windows about one item, one of them covering the bag the trade is
       built on, is the "don't open another inventory" that was ruled out. */
    if (tradeBagBus.open && tradeBagBus.tap(ikey)) return;
    if (onSelect) { onSelect(); return; }   /* v2.3.4151: the Gear tab */
    itemDetailBus.open({ kind: 'inventory', key: ikey, count: count || 0, anchor });
  };
  const locked = itemIsLocked(ikey);
  const shopSel = shopBus.open && shopBus.sel
    && shopBus.sel.side === 'bag' && shopBus.sel.key === ikey;
  /* v2.3.2149: how many of this stack are staged, so the tile can say so. */
  const tradeStaged = tradeBagBus.open ? tradeBagBus.countFor(ikey) : 0;
  /* v2.3.2815: how this item comes alive in the bag (bagLife.js) -- a potion
     sloshes, a fish flops, metal glints, a log lies still (null). */
  const life = lifeKindFor(ikey, classify(ikey));
  return (
    <div onPointerUp={handleTap} data-inv-key={ikey} data-bag-key={`i-${ikey}`} data-gear-sel={selected ? '1' : undefined}
      className={kit ? 'u2-slot' : undefined} data-grade={kit ? 'normal' : undefined} data-staged={kit && (shopSel || tradeStaged) ? '' : undefined} style={{
      width: '100%', aspectRatio: '1 / 1',
      ...(kit ? null : {   /* v2.3.6784: under `kit` the kit's socket draws the face (u2-slot), never this */
        background: (shopSel || tradeStaged) ? 'rgba(234,198,117,.16)' : COL.tile,
        border: (shopSel || tradeStaged) ? '1px solid #EAC675' : `1px solid ${color}`,
        borderRadius: 6,
      }),
      ...(selected ? { boxShadow: GEAR_SEL_RING } : null),   /* v2.3.4151: the Gear tab's tap */
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 18,
      position: 'relative',
      cursor: 'pointer',
      touchAction: 'manipulation',
      /* v2.3.162: caller can override sizing (e.g. drop aspectRatio so
         tiles fill non-square cells in the dashboard inventory preview). */
      ...(styleOverride || {}),
    }} title={ikey}>
      {(() => {
        const thumb = thumbFor(ikey);
        /* v2.3.3516: a raw gem and its elemental gem share the element's
           picture until the owner's gem art (the gem plan's Phase 3): the raw
           one is drawn smaller and dimmer, the crack tab's own way -- opacity
           and size only, the life animations move transform alone */
        const raw = !!(parseGemKey(ikey) || {}).raw;
        return thumb
          ? <img src={thumb} alt={ikey} draggable={false} className="bt-bag-art" data-life={life || undefined}
              style={{ width: raw ? '68%' : 'var(--bro-art, 94%)', height: raw ? '68%' : 'var(--bro-art, 94%)', objectFit: 'contain', imageRendering: 'auto', ...(raw ? { opacity: 0.78 } : null), ...fishArtStyle(ikey) }} />
          : <span className="bt-bag-art" data-life={life || undefined} style={{ display: 'inline-block' }}>{iconFor(ikey)}</span>;
      })()}
      {/* v2.3.2815: the glint and the arrival ring draw here (game.css) */}
      <span className="bt-bag-fx" aria-hidden="true" />
      {/* v2.3.4036: a large fish's "L", top-left (the anchor owns top-right) */}
      {fishVariantOf(ikey) === 'large' && <span className="bt-fish-large" data-fish-large="" aria-label={say(SAY, 'inventoryDash.large')}>{say(SAY, 'inventoryDash.largeMark')}</span>}
      {/* v2.3.1249: owner-approved — the big uncontained 15px count becomes
          a compact contained badge (bottom-right, bare number, 2-digit max;
          recipe in game.css .bt-item-qty).  Shared by the quick Bag preview
          and the full Inventory panel since both render this tile.  The
          anchor badge (top-right) is untouched and cannot collide. */}
      {count > 1 && (
        <span className="bt-item-qty">{count}</span>
      )}
      {/* v2.3.2059: bottom-LEFT on purpose -- .bt-item-qty owns bottom-right
          and the two must never overlap on a 56px slot. */}
      {shopBus.open && <ShopQuoteBadge ikey={ikey} />}
      {/* v2.3.2149: "2/6 staged" on the tile, so the bag itself shows what is
          in the offer -- the trade window no longer carries its own copy of
          your bag, so this is the only place that can say it. */}
      {tradeStaged > 0 && (
        <div data-trade-staged={tradeStaged} style={{
          position: 'absolute', left: 2, top: 2,
          padding: '0 4px', borderRadius: 999,
          background: 'rgba(216,170,88,.92)', color: '#1B1206',
          font: '800 9px/14px "Source Sans 3", sans-serif',
          fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
        }}>{tradeStaged}</div>
      )}
      {locked && (
        /* v2.3.177: anchor glyph in the upper-right corner of anchored
           tiles. Matches the popup's anchor-glyph styling.
           v2.3.1070: ⚓ replaces the old "L" -- an anchored item stays
           pinned to the bag instead of scrolling off with recency. */
        <span style={{
          position: 'absolute', top: 1, right: 1,
          width: 14, height: 14,
          background: 'rgba(9, 14, 17, 0.85)',
          border: '1px solid #f5c542',
          borderRadius: 3,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, lineHeight: 1, /* v2.3.1239: 10px font floor (was 9) */
        }}>⚓</span>
      )}
    </div>
  );
};

/* v2.3.1293 (ChatGPT round-3 §6): the selected filter survives leaving the
   destination — module-scoped, session-only.  Switching to Hero and back
   should not silently reset a Weapon filter to All.
   v2.3.1649: that state moved to bagFilterBus, because the chips that set
   it now live in the band's top row and this module is no longer the only
   thing that needs to read it.  The RULE is unchanged and the bus is
   module-scoped for exactly the same reason. */
/* v2.3.1326 (owner: "bag [gets] two tabs at top — one for items in
   inventory and another for equipped items; keeps the views cleaner"):
   the active tab survives leaving the destination, same as the filter. */
/* v2.3.1639: pinned — the tab bar that set this is gone (see the render).
   Kept as a constant rather than deleted so the 'equipped' branch below
   stays compiling and reviewable for whoever re-homes those stat cards. */
/* v2.3.1639: see the render — an empty bag draws empty slots now. */
const SHOW_EMPTY_PLACEHOLDER = false;

let _lastBagTab = 'items';

/* v2.3.1328: stat glyphs for the EQUIPPED TOTAL cells.
   v2.3.1329b (owner: "use icons that already exist"): the inline SVG
   line-drawings are replaced by the game's own hero stat icon set
   (icons/ui/hero — the same art the Hero panel uses) + the gem
   currency icon, so the widget grid speaks the game's established
   icon language. */
const STAT_ICON = {
  DMG:   '/icons/ui/hero/damage.webp?v=2.3.1323',
  DPS:   '/icons/ui/hero/dps.webp?v=2.3.1323',
  BLOCK: '/icons/ui/hero/defense.webp?v=2.3.1323',
  /* v2.3.1922: the plain heart (hp-heart.webp) — see VITAL_ICONS in
     sheet/VitalBar.jsx for why the ECG one had to go.  Swapped here too so
     HP is one mark across the game rather than two. */
  HP:    '/icons/ui/hero/hp-heart.webp?v=2.3.1922',
  GEM:   '/icons/ui/cur-gem.webp?v=2.3.1224',
  STAM:  '/icons/ui/hero/stamina.webp?v=2.3.1323',
};
const StatGlyph = ({ k, size }) => (
  <img src={STAT_ICON[k] || STAT_ICON.GEM} alt="" aria-hidden="true" draggable={false}
    style={{
      width: size || 14, height: size || 14, objectFit: 'contain',
      flex: 'none', userSelect: 'none', pointerEvents: 'none',
    }} />
);

export const InventoryPanel = () => {
  const [, force] = useState(0);
  /* v2.3.1649 (owner: "you can put all of the filter chips there to sort
     the inventory items"): the filter is LIVE again, driven by the chips
     that now live in the band's top row (BagFilterChips) through
     bagFilterBus.  The v2.3.1293 "survives leaving the destination" rule is
     unchanged — the bus is module-scoped, so it holds the choice exactly as
     the local _lastFilter did while the chips were retired. */
  const [filter, setFilter] = useState(bagFilterBus.get());
  useEffect(() => bagFilterBus.subscribe(setFilter), []);
  /* v2.3.1328b (owner: "don't display the stats of each item unless
     it's tapped"): which equipped card is selected — the right pane is
     a FIXED display window showing the aggregate when nothing is
     selected and the tapped item's contribution when one is.  Not
     module-persisted: selection is a transient inspection, cleared on
     tab switch. */
  const [eqSel, setEqSel] = useState(null);
  const [bagTab, setBagTabState] = useState(_lastBagTab);
  const setBagTab = (t) => { _lastBagTab = t; setBagTabState(t); setEqSel(null); };
  /* v2.3.1327 (owner device: "the last row gets cut off"): measure the
     tab's actual box and size rows to FIT — real phones' Safari chrome
     shrinks visualViewport below the rig's 844.
     v2.3.1328 (owner mockup): the measure now sizes the CARD ROW
     height for the 2-col x 3-row card grid (pad 6+6 + 2 gaps of 6 =
     24 vertical), clamped 36..78.  ResizeObserver, not a one-shot:
     the sheet ANIMATES open over 220ms, so a mount-time measure reads
     the mid-animation (small) height and sticks at the floor. */
  const eqBoxRef = useRef(null);
  const [eqCard, setEqCard] = useState(56);
  useEffect(() => {
    if (bagTab !== 'equipped') return;
    const measure = () => {
      const el = eqBoxRef.current;
      if (!el || !el.clientHeight) return;
      /* Budget: row padding 4+4 + 2 grid gaps of 6 + the widget
         pane's 2px border (its grid rows match the card rows, so its
         border-box is the row's tallest child) = 22 vertical.
         Floor 26 fits an SE-class box (~90px); below it the safety
         scroller takes over. */
      const t = Math.floor((el.clientHeight - 22) / 3);
      const clamped = Math.max(26, Math.min(78, t));
      setEqCard(prev => (Math.abs(prev - clamped) > 1 ? clamped : prev));
    };
    const obs = window.ResizeObserver ? new ResizeObserver(measure) : null;
    if (obs && eqBoxRef.current) obs.observe(eqBoxRef.current);
    /* v2.3.6281 (card HB2 PR 2; `?afterpaint`): the first measure from the observer (told on observe, after the
       browser's own layout), not here right after React put the window in, where the first read lays the whole page
       out (the band's mount measures: docs/plan/census/HB-holds.md rows 3, 5).  `?afterpaint=0`: here too. */
    if (!AFTER_PAINT || !obs || !eqBoxRef.current) measure();
    window.addEventListener('resize', measure);
    return () => {
      if (obs) obs.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [bagTab]);

  useEffect(() => {
    const id = setInterval(() => force(v => v + 1), 400);
    return () => clearInterval(id);
  }, []);

  const S = getState();
  /* v2.3.1350 (owner: "the inventory menu needs to have a second row —
     at least partially but hopefully the full row — visible"): the
     items tray sizes its grid ROWS to fit two full rows in whatever
     height the sheet actually has.  Real phones' Safari chrome shrinks
     visualViewport below the rig's 844, where the width-driven square
     tiles pushed row two half under the toolbar.  rowH = min(tile
     width, half the tray's free height): square tiles whenever they
     fit, slightly squat tiles on short viewports, two FULL rows
     always.  Same ResizeObserver pattern as the equipped tab's eqCard
     (the sheet ANIMATES open over 220ms — a mount-time measure would
     stick at the mid-animation height). */
  /* v2.3.1646: itemRowH and its ResizeObserver are RETIRED.  They
     existed to fit two rows into whatever height the sheet really had —
     necessary while the bag chose its own tile size, and the source of
     two bugs on the way here (a bail-out that outlived the empty-state it
     guarded, and a height budget that outlived the padding it reserved).
     The tile size is shared with the dashboard now (dashTileSize), so
     there is nothing left to measure and nothing left to drift. */
  const itemsBoxRef = useRef(null);

  /* v2.3.687: self-healing gear stash -- restore any orphaned steel piece
     (e.g. unequipped via the Equipment menu's toggle, which predates the
     stash) so it can always be re-equipped from the bag. */
  if (S?.rpg) {
    try {
      if (reconcileGearStash(S.rpg)) {
        localStorage.setItem('bt_rpg', JSON.stringify(S.rpg));
      }
    } catch (e) { /* reconcile is best-effort */ }
  }

  /* v2.3.1070: the bag (full panel) and the quick-bag preview now read the
     SAME ordered entry list, so they always match.  Unequipped Loadout gear
     rides in this list as stash entries -- taking an item off therefore drops
     it straight into both surfaces, newest-first (unless anchored). */
  const entries = getBagEntries(S?.rpg);
  const filtered = filter === 'all'
    ? entries
    : entries.filter(e => e.cat === filter);

  /* v2.3.1285 (nav-system spec §Bag Expanded): 6-col grid, GROWS by
     whole rows and scrolls — the bag has no real capacity (the old
     "N / 32" was display-only fiction, now retired).
     v2.3.1312 (round-8 §7): empty cells only COMPLETE the final row
     (min one row) — the old 4-row minimum padded a small bag with
     rows of dead cells that read as fake capacity. */
  /* v2.3.1646 (owner: "make the bag slots on bag view the same size as
     the slots on the dashboard view"): ONE tile size for both surfaces —
     dashTileSize, the same function the three dashboard panels use.
     The grid was repeat(6, 1fr) with a separately MEASURED row height,
     which made the bag's cells 54 wide by 36 tall: not the dashboard's
     size, and not even square.  Fixed columns of that shared size with
     the shared gap, and as many as fit — nine at 390w, so the bag also
     goes from 12 visible slots to 18. */
  const vwNow = panelVw();  /* v2.3.1715: the shell, not the window; v2.3.2157: the SHEET, when the landscape side sheet is the container */
  const TILE = dashTileSize(vwNow);
  /* panel padding 6+6 and tray padding 3+3 come off the usable width.
     v2.3.1649: the floor drops from 4 columns to 3 — at the new 64px tile a
     390px phone fits five, but a 320-class screen fits four and the old
     floor of 4 would have forced a horizontal overflow on anything
     narrower rather than simply showing fewer, bigger slots. */
  const COLS = Math.max(3, Math.floor((vwNow - 18 + DASH_GAP) / (TILE + DASH_GAP)));
  const shownItems = filtered;
  const usedTiles = shownItems.length;
  /* v2.3.1645 (owner: "without filters to make room for extra slots"):
     the floor is TWO rows, not one.  It was max(COLS, ...) — so an empty
     bag drew exactly six slots and left the rest of the tray blank no
     matter how much room the retired filter track gave back.  The row
     measurement above guarantees two rows fit; this is what actually puts
     slots in them. */
  /* v2.3.1649 (owner: "2 rows should be fully visible keeping the shading
     effect on the very bottom row to indicate scrolling is possible"): the
     floor is DASH_ROWS + 1.  Two rows is what the tray's height affords in
     full; the extra row is what the fade at the tray's bottom edge is
     FADING — without it a bag holding eight items showed a fade over blank
     tray, which reads as a rendering artifact rather than as "keep
     scrolling".  A partial third row of empty slots is the affordance. */
  /* v2.3.1704 (owner: "you can add two more rows of inventory space (it's
     just scrollable so it shouldn't change the look)"): +1 -> +3.

     TWO MORE ROWS, AND THE PANEL DOES NOT MOVE.  This number is the FLOOR on
     grid rows, not a height: the tray it lives in is `flex: 1; minHeight: 0;
     overflowY: auto` inside a band whose height the sheet geometry owns, so
     extra rows lengthen the SCROLL CONTENT and nothing else.  That is the
     owner's own reasoning quoted back — the look is unchanged because the
     rows arrive below the fold, behind the same 9px bottom fade that already
     says "keep scrolling".

     NOT A CAPACITY CHANGE, because there is no capacity to change: the bag
     has been uncapped since v2.3.1285 (the old "N / 32" was display-only
     fiction) and the server enforces no inventory slot limit either — it
     stores a plain key->count map.  What these cells are is ROOM TO PUT
     THINGS DOWN: the grid grows past the floor with real entries anyway
     (the Math.ceil term), so the floor only decides how many EMPTY wells a
     player sees waiting.  Two more rows of them is what was asked for.

     KEEP IN STEP WITH DashColumns' bagRows.  Since v2.3.1653/1654 the
     resting dashboard IS the bag and this expanded panel has no rail button
     left to open it; both floors were `DASH_ROWS + 1` and both move
     together, so the two surfaces cannot disagree if that button returns. */
  const totalCells = Math.max(COLS * (DASH_ROWS + 3), Math.ceil(usedTiles / COLS) * COLS);

  const R = (S && S.rpg) || {};
  const equipped = getEquippedSlots(R);
  const openPicker = (pickerSlot) => (anchor) => {
    const st = itemDetailBus.state;
    if (st && st.open && st.target && st.target.kind === 'loadout' && st.target.slot === pickerSlot) {
      itemDetailBus.close();
      return;
    }
    itemDetailBus.open({ kind: 'loadout', slot: pickerSlot, anchor, panel: null });
  };

  return (
    /* v2.3.1312 (round-8 §9): the PANEL no longer scrolls — equipped
       row + filter chips stay pinned while only the item tray scrolls
       (overflow moved off panelStyle onto the tray, and the bottom
       scroll-edge fade follows it there). */
    <div style={{ ...panelStyle, overflow: 'hidden', WebkitMaskImage: 'none', maskImage: 'none', display: 'flex', flexDirection: 'column',
      /* v2.3.1352 (owner: "there's more room between the toolbar
         container and the inventory window"): the Bag runs a tighter
         vertical budget than the shared panelStyle — top 8->6, bottom
         10->2 (the tray's own 18px fade is the bottom edge treatment;
         dead margin above the toolbar bought nothing).  Local override
         only: other panels keep panelStyle's padding. */
      /* v2.3.1643: the Bag's local override tightens with panelStyle.
         v2.3.1649: 4/2 -> 2/2 vertical.  The budget is exact now and every
         pixel is spoken for: the panel body is var(--cols-h) tall (the
         v2.3.1638 one-height rule), and TWO whole 64px rows plus the 9px
         edge fade need all but four of them. */
      padding: '2px 6px 2px' }}>

      {/* v2.3.1639 (owner: "remove 'items' and 'equipped' buttons since
          equipped is visible from the dashboard view").  The v2.3.1326
          segmented tabs are gone and the Bag is the item grid, full stop.
          The equipped block below still exists but bagTab is pinned to
          'items', so it never renders — the six worn slots live in the
          dashboard's middle panel now, one tap from anywhere, and a tab
          bar costing 42px of a 181px sheet to reach a second copy of them
          was the most expensive chrome on the screen.

          NOTE: the per-item stat CONTRIBUTION cards and the EQUIPPED
          TOTAL readout (getEquipContribs, v2.3.1328) only ever rendered
          in that tab.  The dashboard panel shows the slots, not the
          numbers, so those cards are currently unreachable. */}
      {bagTab === 'equipped' && (() => {
        const contribs = getEquipContribs(R);
        const wornCount = equipped.filter(sl => !sl.ghost).length;
        const compactCard = eqCard < 52; /* short viewports: tighter type */
        const selSlot = equipped.find(sl => sl.slot === eqSel && !sl.ghost) || null;
        const selCard = selSlot ? contribs.cards[selSlot.slot] : null;
        return (
        <div ref={eqBoxRef} style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}>
            <div style={{ display: 'flex', gap: 8, padding: '4px 2px', minWidth: 0 }}>
              {/* Equipment cards, fixed order Weapon/Shield/Chest/Legs/Cape/Amulet.
                  v2.3.1329: 64 -> 60% — the widget grid gets the width. */}
              <div style={{
                flex: '1 1 60%', minWidth: 0,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gridAutoRows: `${eqCard}px`,
                gap: 6,
              }}>
                {equipped.map(sl => {
                  const openModal = sl.pickerSlot ? openPicker(sl.pickerSlot)
                    : sl.slot === 'amulet' && R.amulet
                      ? (anchor) => itemDetailBus.open({ kind: 'amulet', amulet: R.amulet, anchor })
                      : undefined;
                  const selected = !sl.ghost && eqSel === sl.slot;
                  /* Occupied: first tap selects (window shows the item);
                     tap again for the modal.  Empty: picker directly. */
                  const onTap = sl.ghost ? openModal
                    : (anchor) => {
                        if (eqSel === sl.slot) { openModal && openModal(anchor); }
                        else setEqSel(sl.slot);
                      };
                  const rarityEdge = sl.quality === 'rare' ? '#5B99DE'
                    : sl.quality === 'elite' ? '#E8893A' : null;   /* v2.3.3142: elite orange */
                  const art = sl.iconSrc || GHOST_SRC[sl.slot];
                  return (
                    <div key={`eq-${sl.slot}`}
                      onPointerUp={onTap ? (e) => {
                        e.stopPropagation();
                        let anchor = null;
                        try {
                          const rect = e.currentTarget.getBoundingClientRect();
                          anchor = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
                        } catch (_e) {}
                        onTap(anchor);
                      } : undefined}
                      title={sl.label}
                      aria-pressed={selected}
                      style={{
                        position: 'relative', minWidth: 0,
                        display: 'flex', alignItems: 'center', gap: 7,
                        padding: '0 6px',
                        borderRadius: 9,
                        background: sl.ghost ? COL.wellSoft : COL.brassFill,
                        /* Restrained gold = equipped; dark neutral =
                           empty; the SELECTED card gets the 2px brass
                           inset ring (same accent language as the
                           active tab).  Rarity keeps its edge color. */
                        border: rarityEdge ? `2px solid ${rarityEdge}`
                          : sl.ghost ? `1px solid ${COL.tileBor}`
                          : selected ? `1px solid ${COL.brass}`
                          : '1px solid rgba(216,168,95,.55)',
                        boxShadow: selected ? `inset 0 0 0 2px ${COL.brass}`
                          : sl.ghost ? 'inset 0 2px 4px rgba(0,0,0,.30)'
                          : 'inset 0 0 6px rgba(245,199,70,0.18)',
                        cursor: onTap ? 'pointer' : 'default',
                        touchAction: 'none',
                      }}>
                      {art && (
                        <img src={art} alt="" aria-hidden="true" draggable={false}
                          style={{
                            /* 28 cap: WEAPON must never truncate at the
                               60% column — the name outranks art size. */
                            width: Math.min(eqCard - 12, 28), height: Math.min(eqCard - 12, 28),
                            flex: 'none', objectFit: 'contain',
                            imageRendering: 'pixelated',
                            opacity: sl.ghost ? 0.28 : (sl.iconSrc ? 1 : 0.95),
                            filter: sl.ghost ? 'grayscale(1)' : 'none',
                            userSelect: 'none', pointerEvents: 'none',
                          }} />
                      )}
                      {/* v2.3.1329b (owner: "not enough space — revert
                          the equipped item part"): cards stay QUIET —
                          art + slot label only.  Per-item stats live in
                          the display window on selection. */}
                      <span style={{
                        flex: 1, minWidth: 0,
                        fontSize: 11, fontWeight: 700, letterSpacing: '.03em',
                        color: sl.ghost ? COL.muted : COL.text2, lineHeight: 1.25,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>{sl.label.toUpperCase()}</span>
                      {/* v2.3.1336 (owner): the bracketed checkmark becomes a
                          simple green gradient dot. */}
                      {!sl.ghost && <span className="bt-worn-dot" aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>
              {/* The fixed display window: aggregate by default, the
                  selected item's contribution when a card is tapped.
                  Tapping it returns to the aggregate. */}
              <div
                onPointerUp={selCard || selSlot ? (e) => { e.stopPropagation(); setEqSel(null); } : undefined}
                style={{
                  /* v2.3.1329 (feedback): 36 -> 40% — the widget grid's
                     big values get the width. */
                  flex: '1 1 40%', minWidth: 0, maxWidth: '42%',
                  alignSelf: 'stretch',
                  position: 'relative',
                  background: COL.well,
                  border: `1px solid ${selSlot ? 'rgba(216,168,95,.45)' : COL.tileBor}`,
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,.3)',
                  borderRadius: 10,
                  padding: selSlot ? (compactCard ? '3px 7px' : '6px 9px') : '0 6px',
                  display: 'flex', flexDirection: 'column',
                  cursor: selSlot ? 'pointer' : 'default',
                }}>
                {selSlot && (
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, paddingBottom: 2, flex: 'none' }}>
                    <span style={{
                      flex: 1, minWidth: 0,
                      fontSize: 11, fontWeight: 800, letterSpacing: '.08em',
                      color: COL.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    }}>{(selCard && selCard.title) || selSlot.label.toUpperCase()}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: COL.muted, flex: 'none' }}>×</span>
                  </div>
                )}
                {selSlot ? (
                  /* Item view: art + this item's contribution rows. */
                  <>
                    {/* v2.3.1330: the art hides on short viewports —
                        the Unequip button needs its room. */}
                    {!compactCard && (
                      <div style={{ flex: 'none', display: 'flex', justifyContent: 'center', padding: '2px 0' }}>
                        <img src={selSlot.iconSrc || GHOST_SRC[selSlot.slot]} alt="" aria-hidden="true" draggable={false}
                          style={{
                            width: 40, height: 40,
                            objectFit: 'contain', imageRendering: 'pixelated',
                            userSelect: 'none', pointerEvents: 'none',
                          }} />
                      </div>
                    )}
                    {(selCard ? [selCard.primary, selCard.secondary].filter(Boolean) : []).map((row, i) => (
                      <div key={row.k + i} style={{
                        flex: 1, minHeight: 0, maxHeight: 44,
                        display: 'flex', alignItems: 'center', gap: 5,
                        borderTop: `1px solid ${COL.tileBor}`,
                      }}>
                        <span style={{ fontSize: compactCard ? 9 : 10, fontWeight: 700, letterSpacing: '.05em', color: COL.muted, flex: 'none' }}>{row.k}</span>
                        <span style={{
                          flex: 1, minWidth: 0, textAlign: 'right',
                          fontSize: compactCard ? 12 : 18, lineHeight: 1.05, fontWeight: 800, color: COL.text,
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        }}>{row.v}</span>
                      </div>
                    ))}
                    {!selCard && (
                      /* Cosmetic pieces contribute no stats — say so
                         with a quiet dash row, never fake zeros. */
                      <div style={{
                        flex: 1, minHeight: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        borderTop: `1px solid ${COL.tileBor}`,
                        fontSize: 16, fontWeight: 800, color: COL.muted,
                      }}>—</div>
                    )}
                    {/* v2.3.1330 (owner): one-tap Unequip at the pane's
                        bottom — no second tap through the modal.  Same
                        shared flows the modal runs (equipActions.js);
                        amulet/cape have no unequip flow, so no button.
                        stopPropagation: the pane's own tap handler
                        would otherwise just deselect. */}
                    {(() => {
                      const R2 = (getState() && getState().rpg) || {};
                      const doUnequip = selSlot.slot === 'weapon' ? () => unequipWeaponSlot(R2.activeSlot === 'ranged' ? 'ranged' : R2.activeSlot === 'staff' ? 'staff' : 'weapon')
                        : selSlot.slot === 'shield' ? unequipShieldDirect
                        : selSlot.slot === 'chest' ? (R2.armor ? unequipArmorDirect : (getEquip('chest') !== 'none' ? () => unequipGearDirect('chest') : null))
                        : selSlot.slot === 'legs' ? () => unequipGearDirect('legs')
                        : null;
                      if (!doUnequip) return null;
                      return (
                        <button
                          onPointerUp={(e) => {
                            e.stopPropagation();
                            doUnequip();
                            setEqSel(null); /* item gone -> back to the aggregate */
                            force(v => v + 1);
                          }}
                          className="bt-chisel bt-chisel--danger"
                          style={{
                            flex: 'none', minHeight: compactCard ? 34 : 42,
                            margin: '4px 0 2px',
                            fontFamily: 'inherit', fontSize: 13, fontWeight: 800,
                            letterSpacing: '.02em',
                          }}>{say(SAY, 'inventoryDash.unequip')}</button>
                      );
                    })()}
                  </>
                ) : (
                  /* v2.3.1329 (feedback): iOS-widget grid — 2 cols x 3
                     rows (DMG|DPS, BLOCK|HP, GEM|STAM), row heights
                     matched to the equipment rows so the two sides
                     share one rhythm.  Cells: small glyph+label line
                     over a BIG value; hairline dividers only (no
                     borders/gold — cells must not look tappable).
                     The x/6 count floats in the top-right corner. */
                  <>
                    <span aria-hidden="true" style={{
                      position: 'absolute', top: 3, right: 7,
                      fontSize: 11, fontWeight: 700, color: COL.muted,
                      fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
                    }}>{wornCount}/6</span>
                    <div style={{
                      flex: 'none',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gridTemplateRows: `${eqCard}px ${eqCard}px ${eqCard}px`,
                      gap: '6px 0',
                    }}>
                      {contribs.totals.map((row, i) => (
                        <div key={row.k} style={{
                          minWidth: 0, minHeight: 0,
                          display: 'flex', flexDirection: 'column',
                          alignItems: 'center', justifyContent: 'center', gap: compactCard ? 0 : 2,
                          borderLeft: i % 2 === 1 ? `1px solid ${COL.tileBor}` : 'none',
                          borderTop: i >= 2 ? `1px solid ${COL.tileBor}` : 'none',
                        }}>
                          {/* v2.3.1329b (owner): smaller label — the
                              hero-set icon carries the meaning, the
                              text is a whisper. */}
                          <span style={{ display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
                            <StatGlyph k={row.k} size={compactCard ? 11 : 14} />
                            <span style={{
                              fontSize: compactCard ? 7.5 : 8.5, fontWeight: 600,
                              letterSpacing: '.04em', color: COL.muted,
                              whiteSpace: 'nowrap',
                            }}>{row.k}</span>
                          </span>
                          <span style={{
                            maxWidth: '100%',
                            fontSize: compactCard ? 13 : 18, lineHeight: 1.05, fontWeight: 800,
                            color: COL.text, opacity: row.v === '—' ? 0.45 : 1,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          }}>{row.v}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {bagTab === 'items' && <>
      {/* Filter strip — labeled category chips (glyph + name).
          v2.3.1235: row scrolls horizontally (nowrap + pan-x) so chips
          never squash as categories grow; labels lifted to the 11px type
          floor; active state is the brass-soft TINT + brass hairline per
          the correction-pass palette (solid accent fills retired).
          v2.3.1236: owner feedback — "the inventory menu says 'bag'
          multiple times": the panel's own "BAG" label row is gone.
          v2.3.1240: the sheet header now says INVENTORY, distinguishing
          this deeper destination from the always-on quick Bag.  The
          "N / 32" counter it carried now sits at the right end of this
          row, OUTSIDE the scrollable chip strip so it never scrolls
          away; the freed row height goes to larger slot tiles below. */}
      {/* v2.3.1645 (owner: "let me see what the bag looks like without
          filters to make room for extra slots"): the All / Weapon / Armor
          / Potion / Crafting track is GONE.  It was ~46px of a 93px panel
          — half the sheet — spent narrowing a grid that only holds a
          couple of rows to begin with, and `filter` is pinned to 'all',
          so everything is in that grid anyway.
          The CATEGORIES roster and the filtering logic stay: the chips
          are what was cut, not the capability, so a taller sheet or a
          search field can bring it back without re-deriving any of it.
          v2.3.1317's recessed track and v2.3.1320's funnel glyphs go with
          them; git has both. */}

      {/* v2.3.1285: the fictional "N / 32" counter is retired with the
          display cap (nav-system plan §0.3); the bag has no real limit. */}

      {/* v2.3.1317 (owner screenshot): the free-floating empty state
          OVERFLOWED — since the sheet lost height to the equipped/filter
          headers, its flex box could shrink below its content, and the
          centered icon/text spilled UP over the Armor chip and clipped
          at the bottom under the toolbar.  It now lives INSIDE the same
          recessed tray the grid uses (overflow-y auto, minHeight 0), so
          tight sheets scroll it instead of overlapping neighbors — and
          the compacted content (icon 32, tight paddings) fits without
          scrolling on every current phone anyway.  (v2.3.1235 dropped
          the tray for empty state; the tray reads fine now that the
          headers above give the panel structure.) */}
      {/* v2.3.1639 (owner: "display inventory slots on dashboard and bag
          window views (remove empty bag message placeholder)").  The grid
          branch below ALREADY draws `totalCells - usedTiles` empty slots,
          so an empty bag renders as a full grid of empty squares — the
          same shape as a full one — the moment this stops short-circuiting
          to the placeholder.  That is the whole fix: an empty bag was the
          one state with a different layout, so the panel changed shape
          under you on your first pickup.
          The placeholder is kept behind the flag rather than deleted: it
          carries the per-filter copy ("No potion items yet.") that has no
          equivalent in a grid of blanks, and re-homing that is a separate
          call.  Flip to true to get it back. */}
      {SHOW_EMPTY_PLACEHOLDER && usedTiles === 0
        ? (
          <div style={{
            background: COL.well,
            border: `1px solid ${COL.tileBor}`,
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,.44), inset 0 1px 0 rgba(255,255,255,.035)',
            borderRadius: 10,
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            touchAction: 'pan-y',
            WebkitOverflowScrolling: 'touch',
            display: 'flex', flexDirection: 'column',
            padding: '10px 8px', color: COL.muted,
          }}>
            {/* v2.3.1321 (owner screenshot): margin:auto wrapper instead
                of justifyContent:center — centered flex content TALLER
                than a scrollable box clips at BOTH ends (the icon rode
                the tray's top edge, the text's last line vanished under
                the bottom).  margin:auto centers when it fits and
                top-aligns + scrolls when it doesn't. */}
            <div style={{ margin: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, textAlign: 'center' }}>
              {/* v2.3.1224: UI Bible satchel icon */}
              <img src="/icons/ui/nav-inventory.webp?v=2.3.1224" alt="" draggable={false}
                style={{ width: 32, height: 32, opacity: 0.4, filter: 'grayscale(1)', flex: 'none' }} />
              <div style={{ fontSize: 13, fontWeight: 700, color: COL.text2 }}>
                {filter === 'all' ? say(SAY, 'inventoryDash.bagEmpty') : say(SAY, 'inventoryDash.noneYet', { what: (CATEGORIES.find(c => c.id === filter)?.label || say(SAY, 'inventoryDash.matching')).toLowerCase() })}
              </div>
              {filter === 'all' && (
                /* v2.3.1321 (owner): maxWidth 220 forced a two-line wrap
                   whose second line clipped on device — at full tray
                   width the sentence fits ONE line on any modern phone
                   (~285px at 12px vs ~330px tray @390).  No nowrap: a
                   320px-class screen wraps instead of overflowing, and
                   the margin:auto wrapper keeps it visible either way. */
                <div style={{ fontSize: 12, color: COL.muted }}>
                  {say(SAY, 'inventoryDash.fillIt')}
                </div>
              )}
            </div>
          </div>
        )
        : (
          /* v2.3.1229: Lantern Slate recessed tray replaces the red leather
             here too (spec hard lock: leather removed EVERYWHERE — the
             v2.3.1227 sweep caught the preview grid but missed this one,
             owner-reported with a screenshot). */
          <>
          {/* v2.3.1652 (owner: "put the filters on their own header row
              above the inventory slots but spanning the whole width of the
              slot rows").  Its width is the grid's own width — COLS tiles
              and the gaps between them — so the header is exactly as wide
              as the rows it filters and each chip is one slot across.
              Both numbers come from the same COLS/TILE the grid uses, so
              they cannot drift on a viewport where COLS changes. */}
          <BagFilterChips
            width={COLS * TILE + (COLS - 1) * DASH_GAP}
            height={BAG_HEADER_H} />
          <div ref={itemsBoxRef} style={{
            marginTop: DASH_GAP,
            /* v2.3.1651 (owner: "remove the dark background behind the
               expanded bag pane slots").  The recessed tray — well fill,
               hairline and inset shadow — is gone; the slots sit straight
               on the panel.  It is the same call as v2.3.1650's on the nav
               group and the filter chips, and the same reasoning: every
               slot already draws its own well and border, so the tray was
               a darker box behind thirty darker boxes, and at two rows of
               64px tiles it read as a frame around a frame.
               The scroll fade below is now the ONLY edge treatment, which
               makes it easier to see rather than harder. */
            background: 'transparent',
            border: 'none',
            /* v2.3.1236: owner feedback — LARGER slots, same 32 capacity.
               32 is display-only (no server or pickup enforcement — see
               PR notes), but capacity is a game-balance call for the
               owner, so instead of a 5th row the tiles grow: tray
               padding 8→6 and grid gap 6→4 hand each of the 8 columns
               ~2.3px more width (tiles are square, so height follows),
               and the removed BAG label row absorbs the taller rows. */
            /* v2.3.1649: 6 -> 3.  See the panel padding above — the two
               full rows the owner asked for do not fit at 6, and inset
               padding is the cheapest of the three things competing for
               that height (the others being a row and the scroll cue). */
            padding: 3,
            flex: 1,
            minHeight: 0,
            /* v2.3.1285: overflow rows scroll inside the tray; the
               world never scrolls with panel content.  v2.3.1312: the
               bottom scroll-edge fade moved here from panelStyle (the
               panel is pinned now — only this tray scrolls). */
            overflowY: 'auto',
            touchAction: 'pan-y',
            WebkitOverflowScrolling: 'touch',
            /* v2.3.1643: the fade was 18px of a 93px panel — a fifth of
               the tray permanently dimmed.  10 still reads as "more
               below" without eating a whole item row.
               v2.3.1649 (owner: "keeping the shading effect on the very
               bottom row to indicate scrolling is possible"): 9px, and the
               height budget above now guarantees it falls BELOW row two
               rather than across it — the shading is on the partial third
               row, which is the row that is actually cut off. */
            WebkitMaskImage: 'linear-gradient(180deg, #000 calc(100% - 9px), transparent)',
            maskImage: 'linear-gradient(180deg, #000 calc(100% - 9px), transparent)',
          }}>
          <div style={{
            display: 'grid',
            /* v2.3.1285: 8 -> 6 columns — the same slot rhythm as the
               retired compact grid (Recent order is the shared bagModel
               sort). */
            gridTemplateColumns: `repeat(${COLS}, ${TILE}px)`,
            justifyContent: 'center',
            /* v2.3.1646: SQUARE rows at the shared size — no measurement,
               no first-frame fallback, and no way for the two surfaces to
               drift apart.  The v2.3.1350 itemRowH effect is retired with
               it (and with it the class of bug that had it bail out on an
               empty bag; see v2.3.1645). */
            gridAutoRows: `${TILE}px`,
            gap: DASH_GAP,
            /* v2.3.1312 (round-8 §7): scroll clearance — the last row
               must clear the edge fade at scroll end.  v2.3.1352:
               14 -> 10 (tighter budget; still holds the last row off
               the 18px fade at scroll end). */
            /* v2.3.1643: 10 -> 4.  Scroll clearance still holds the last
               row off the edge fade, which also shrinks below.
               v2.3.1649: 0 — the fade IS the bottom treatment now and the
               partial third row is meant to meet it. */
            paddingBottom: 0,
          }}>
            {(() => {
              /* v2.3.1350: with measured rows the tiles fill their row
                 instead of forcing 1:1 (squat-not-clipped on short
                 viewports; rowH is width-capped so they stay square
                 whenever the height allows). */
              /* v2.3.1646: the row IS the tile size now, so the tile just
                 fills its cell — square by construction. */
              const rowFit = { aspectRatio: 'auto', height: '100%' };
              return (<>
            {shownItems.map((e, i) => (
              <BagTile key={e.kind === 'item' ? `i-${e.key}` : `${e.kind}-${e.index}-${i}`} entry={e} style={rowFit} />
            ))}
            {/* Empty slots so the bag always reads as a full grid of squares.
                v2.3.1039: recessed dark fill + clearly-visible outline (the old
                COL.tileBor at .10 alpha vanished against the leather bg). */}
            {Array.from({ length: Math.max(0, totalCells - usedTiles) }).map((_, i) => (
              <div key={`empty-${i}`} aria-hidden="true" style={{
                width: '100%', aspectRatio: '1 / 1',
                background: 'rgba(0,0,0,0.28)',
                border: '1px solid rgba(238, 242, 235, 0.24)',
                borderRadius: 6,
                ...(rowFit || {}),
              }} />
            ))}
              </>);
            })()}
          </div>
          </div>
          </>
        )}
      </> /* v2.3.1326: end Items tab */}
    </div>
  );
};

/* v2.3.1070: dispatch a shared bag entry to the right tile so every bag
   surface renders identical tiles from one list.  v2.3.1350: `style`
   threads the measured row-fit override down to both tile kinds. */
/* v2.3.6784 (card UI3-menus, reading 4): `kit` (off unless given; Gear's two panels alone pass it): the square
   wears the kit's socket (u2-slot with the piece's data-grade), the worn cell's, every mark kept */
export const BagTile = ({ entry, style, onSelect, selected, kit = false }) => {
  if (!entry) return null;
  if (entry.kind === 'item') {
    return <ItemTile ikey={entry.key} count={entry.count} style={style} onSelect={onSelect} selected={selected} kit={kit} />;
  }
  return <StashTile kind={entry.kind} obj={entry.obj} index={entry.index} count={entry.count} style={style} onSelect={onSelect} selected={selected} kit={kit} />;
};

/* v2.3.4151: the Gear tab's blue ring -- "tapping on an item highlights it in
   blue to show active press" (the owner) -- OUTSIDE the tile's own edge, so a
   rare piece keeps its rarity border inside it.  The mana blue, no new hue. */
/* v2.3.4151: its colour one constant, so the Gear tab's middle card wears the
   SAME blue while something is picked (the owner: "connect the middle panel
   ... to whatever the active attention item is (blue outline)") */
/* v2.3.4191: the pick is UNMISTAKABLE beside a rare piece.  A rare edge is a
   2 px #5B99DE border, and the pick was a 2 px #4F8FDE ring: the same family,
   so in a bag of rare armour four squares looked picked.  Now the pick is a
   brighter sky blue, three px wide, set off from the square's own edge by a
   1 px dark gap, with the soft glow the card's outline wears; a rarity keeps
   its thin border.  The card's linked outline is the same blue. */
export const GEAR_SEL_BLUE = '#8CC4FF';
export const GEAR_SEL_TINT = 'rgba(140, 196, 255, 0.10)';
export const GEAR_SEL_RING = `0 0 0 1px rgba(8, 14, 18, 0.95), 0 0 0 4px ${GEAR_SEL_BLUE}, 0 0 12px 3px rgba(140, 196, 255, 0.6)`;

/* Stash tile for an unequipped weapon or shield.  Opens the popup
   with the stashWeapon / stashShield kind so the Equip action wires
   it back into the matching loadout slot. */
const StashTile = ({ kind, obj, index, count, style: styleOverride, onSelect, selected, kit }) => {
  /* v2.3.1070: anchored stash items show the same ⚓ badge as inventory
     tiles -- the popup anchors them under the matching index-based key. */
  const locked = itemIsLocked(`${kind}_${index}`);
  const handleTap = (e) => {
    e.stopPropagation();
    let anchor = null;
    try {
      const rect = e.currentTarget.getBoundingClientRect();
      anchor = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    } catch (_e) {}
    /* v2.3.3849: a live trade takes a WEAPON tile too, into the weapon lane
       (tradeBagBus.tapWeapon), as it takes an item tile into the offer.
       Armour and shields have no trade lane: their cards open as before. */
    /* v2.3.4012: ...but never a "?": it is revealed before it is traded
       (game/revealBag.js), so its card opens instead */
    if (kind === 'stashWeapon' && tradeBagBus.open && !shownUnrevealed(kind, index, obj) && tradeBagBus.tapWeapon(index, obj)) return;
    if (onSelect) { onSelect(); return; }   /* v2.3.4151: the Gear tab */
    if (kind === 'stashShield') {
      itemDetailBus.open({ kind: 'stashShield', shield: obj, index, anchor });
    } else if (kind === 'stashArmor') {
      /* v2.3.228: armor stash tile -> popup with Equip action. */
      itemDetailBus.open({ kind: 'stashArmor', armor: obj, index, anchor });
    } else if (kind === 'stashLegs') {
      /* v2.3.1701: the LEGS piece equips into R.legsArmor, not R.armor. */
      itemDetailBus.open({ kind: 'stashLegs', armor: obj, index, anchor });
    } else if (kind === 'stashGear') {
      /* v2.3.685: unequipped worn gear (steel chest/legs). */
      itemDetailBus.open({ kind: 'stashGear', gear: obj, index, anchor });
    } else {
      itemDetailBus.open({ kind: 'stashWeapon', wpn: obj, index, anchor });
    }
  };
  /* v2.3.1325 (owner icon sheets): stash tiles use the painted item
     set.  Greatsword and sword FINALLY split — they are distinct drop
     types but shared one icon since the stash existed; shields of every
     tier get art (was wood-only + 🛡 glyph). */
  /* v2.3.1758: armour thumbs resolve through gearVariants so a copper piece in
     the bag matches the copper piece on the character.  Before this the bag
     hard-coded the steel art per gearId/kind, which is exactly how a recoloured
     tier ends up looking like the tier it borrowed art from. */
  const thumb = kind === 'stashGear'
    ? (obj && gearIdIcon(obj.gearId) ? gearIdIcon(obj.gearId)
      : obj && obj.gearId === 'tshirt' ? '/icons/items/cloth-shirt.webp' : null)
    /* v2.3.1710: owner playtest — "The iron torso inventory icon is wrong.
       It's an emoji vest. It needs to be the real torso armour (looks
       similar armor style to the leg inventory icon)."  The comment this
       replaces ("no armor sprites yet") went stale in v2.3.1325: the owner's
       painted item set shipped chest-plate.webp — the exact torso twin of the
       greaves the stashLegs branch below already uses (same 256x256 canvas,
       same steel/blue-cloth/brass palette, same light).  Nothing had to be
       drawn; the glyph fallback simply outlived its reason, and the two
       halves of one armour set were rendering in two different visual
       languages one row apart.  gameSystems.js has ALSO been pointing the
       life_2 quest-reward preview at this same file since v2.3.1325, so the
       bag was the odd one out even against the quest that pays it. */
    : kind === 'stashArmor'
    ? armorIconFor('chest', obj && obj.mat)
    : kind === 'stashLegs'
    ? armorIconFor('legs', obj && obj.mat) /* v2.3.1701: legs have real art */
    : kind === 'stashShield'
    ? shieldIconFor(obj)
    : obj && obj.type === 'bow'        ? `/icons/items/bow.webp${ITEMS_V}`
    : obj && obj.type === 'staff'      ? '/icons/items/staff.webp'
    : obj && obj.type === 'greatsword'
      ? assetUrl(metalIconPath('/icons/items/great-sword.webp', weaponMaterial(obj.type, obj.gearBase))) /* v2.3.1760 */
    : assetUrl(metalIconPath('/icons/items/sword.webp', obj && weaponMaterial(obj.type, obj.gearBase)));
  /* v2.3.1228: edge from the item's REAL quality (weapons carry
     server-rolled quality; shields/armor have none -> common grey).
     Godly gets the conic ring class instead of a border color. */
  /* v2.3.4012: a piece still waiting to be revealed (or whose reveal is
     playing) is the reveal's own picture: its silhouette under a "?", on the
     rare-blue edge -- "rare or better" is all anyone knows yet, the pile's
     own promise (game/revealBag.js) */
  const hidden = shownUnrevealed(kind, index, obj);
  const sealedName = hidden ? itemKind(kind === 'stashLegs' ? 'legs' : kind === 'stashArmor' ? 'armor' : obj?.type) + ' ?' : '';
  const q = hidden ? 'rare' : (obj && obj.quality);
  const color = q === 'rare' ? '#5B99DE'
    : q === 'elite' ? '#E8893A'   /* v2.3.3142: orange, the owner's */
    : q === 'godly' ? 'transparent'
    : 'rgba(139, 150, 149, 0.55)';
  const edgeWidth = (q === 'rare' || q === 'elite' || q === 'godly') ? 2 : 1;
  const rarityClass = q === 'rare' ? 'ls-slot--rare'
    : q === 'elite' ? 'ls-slot--legendary'
    : q === 'godly' ? 'ls-slot--godly' : '';
  const fallbackGlyph = kind === 'stashShield' ? '\u{1F6E1}'
                      : kind === 'stashArmor'  ? '\u{1F9BA}'
                      : kind === 'stashLegs'   ? '\u{1F456}'
                      : kind === 'stashGear'   ? (obj && obj.slot === 'legs' ? '\u{1F456}' : '\u{1F9BA}')
                      :                          '⚔';
  return (
    /* v2.3.1796: a stash tile is, by definition, a piece of gear you own
       and are NOT wearing — which makes it the target the questline's
       "gear up" coach mark points at once the bag is open (QuestCoach.jsx
       takes the first match, and the mark retires the moment the sword
       and shield are on). */
    /* v2.3.3049: data-gear names what it is (a weapon's type, or 'shield')
       so the first quest's flashes (gearFlash.js) can light the sword and the
       shield, then the bow and the staff, and nothing else in the bag */
    <div onPointerUp={handleTap} className={kit ? 'u2-slot' : rarityClass} data-grade={kit ? (q === 'rare' || q === 'elite' || q === 'godly' ? q : 'normal') : undefined}
      data-tut="coach-gear" data-bag-key={`${kind}-${index}`} data-unrevealed={hidden ? '' : undefined}
      data-gear={kind === 'stashShield' ? 'shield' : kind === 'stashWeapon' ? String((obj && obj.type) || '') : undefined}
      data-gear-sel={selected ? '1' : undefined} style={{
      width: '100%', aspectRatio: '1 / 1',
      ...(kit ? null : { background: COL.tile, border: `${edgeWidth}px solid ${color}`, borderRadius: 6 }),   /* v2.3.6784: `kit`: the socket's */
      ...(selected ? { boxShadow: GEAR_SEL_RING } : null),   /* v2.3.4151 */
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative',
      cursor: 'pointer',
      touchAction: 'manipulation',
      /* v2.3.1350: row-fit override from the measured items grid. */
      ...(styleOverride || {}),
    }} title={sealedName || (obj && obj.name) || (kind === 'stashShield' ? say(SAY, 'inventoryDash.shield') : kind === 'stashArmor' ? say(SAY, 'inventoryDash.armor') : kind === 'stashLegs' ? say(SAY, 'inventoryDash.greaves') : say(SAY, 'inventoryDash.weapon'))}>
      {/* v2.3.2815: gear catches the light now and then (bagLife.js); a
          rare-or-better piece a little more often (data-life-q) */}
      {hidden && <span aria-hidden="true" style={{ position: 'absolute', inset: 1,
        background: 'radial-gradient(ellipse, #ebcd92 0%, #ab976e 41%, #62544044 72%, transparent 85%)',
        borderRadius: 'inherit', pointerEvents: 'none' }} />}
      {thumb
        ? <img src={thumb} alt="" draggable={false} className="bt-bag-art"
            data-life={hidden ? undefined : (lifeKindForGear(kind, obj) || undefined)} data-life-q={!hidden && q && q !== 'normal' ? '1' : undefined}
            style={{ width: 'var(--bro-art, 94%)', height: 'var(--bro-art, 94%)', objectFit: 'contain', imageRendering: 'auto', /* v2.3.4222: the new item art fills the slot */
              ...(hidden ? { filter: 'brightness(0) opacity(.88)' } : null) }} />
        : <span className="bt-bag-art" data-life={lifeKindForGear(kind, obj) || undefined}
            style={{ fontSize: 18, display: 'inline-block' }}>{fallbackGlyph}</span>}
      {hidden && <UnrevealedMark size={22} />}
      {/* v2.3.4233: identical spare armour shows as one cell with its count (GearTab groupSpare) */}
      {count > 1 && <span className="bt-item-qty" data-stash-count={count}>{count}</span>}
      <span className="bt-bag-fx" aria-hidden="true" />
      {locked && (
        <span style={{
          position: 'absolute', top: 1, right: 1,
          width: 14, height: 14,
          background: 'rgba(9, 14, 17, 0.85)',
          border: '1px solid #f5c542',
          borderRadius: 3,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, lineHeight: 1, /* v2.3.1239: 10px font floor (was 9) */
        }}>⚓</span>
      )}
    </div>
  );
};
