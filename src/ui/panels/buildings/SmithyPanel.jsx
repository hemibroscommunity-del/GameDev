import React from 'react';
import { benchStock, benchTiers, armorTiers } from '@/data/benchStock.js';
import { gearRoom } from '@/game/gearAdopt.js';
import { shieldIconFor } from '@/rendering/metalShield.js';
import { shieldSavingPct } from '@/data/blockByHit.js';
import { useCraftShell } from '@/ui/kit/WindowShell.jsx';
import {
  AMULET_TIERS, BLACKSMITH_TIERS, BT_AUDIO, LIFE_SKILL_XP, NUGGETS_PER_BAR,
  SMELT_RECIPES, smeltRecipe /* v2.3.3981: one ore a bar, with caps.onetoone */, WEAPON_STASH_MAX, gemExtractCost, /* v2.3.3524: getGearStatReq moved into data/forgeLadder.js forgeStatReq */
  ARMOR_FORGE_RECIPES, getArmorPieceDr, armorDefReq, getEquipReqLabel, /* v2.3.3092: bars into armor */
} from '@/data/index.js';
import { armorIconFor } from '@/rendering/gearVariants.js'; /* v2.3.3092: each metal's plate and greaves */
import { BAR_THUMBS, thumbFor } from '@/ui/mobile/dash/InventoryPanel.jsx';
import { metalIconPath, weaponMaterial } from '@/rendering/traits/materialTints.js';
import { pushDmgPopup } from '@/game/combatHelpers.js';
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: the forge's results heard */
import { celebrateLifeSkillLevel } from '@/game/levelCelebration.js';
import { startSmithing, SMITH_STRIKE_MS } from '@/game/smithing.js';
import { SALVAGE, GRADE_LABEL, armourMetal, weaponMetal, weaponSig, parseEssenceKey, essenceKey, essenceName, essenceIcon, gradeRank } from '@/data/salvage.js'; /* v2.3.3141 */
import { salvageBus, salvageReasonText } from '@/game/salvage.js'; /* v2.3.3141 */
import { isGearOnLevel } from '@/data/oneFormula.js'; /* v2.3.3544: armour asks your level */
import { hardenTierOf, hardenCost, hardenLevelFor } from '@/data/hardenCosts.js'; /* v2.3.3139: bars and a doubling gold ladder; v2.3.3524: the level that makes the tier */
import { forgeLevelFor, forgeOffered, forgeStatReq } from '@/data/forgeLadder.js'; /* v2.3.3524: the forge's ladder */
import { OWNER_ICON } from '@/data/ownerIcons.js'; /* v2.3.3524: the Upgrade tab's hammer */
import { amuletTabShown } from '@/game/forgeTabs.js'; /* v2.3.3535: the Amulet tab only with gold for it */
import { C, COIN, XP, Icon, Cost, Chip, Lock, Btn, Row } from './BenchParts.jsx'; /* v2.3.3667 */
import { act } from '@/game/actions.js';   /* v2.3.5190: the page's requests leave through the action door (card K PR 7) */
import { SAY } from '@/data/say/smithy.js';   /* v2.3.6328: its words, in the one table (docs/specs/player-words.md, W1) */
import { say, sayPieces } from '@/game/say.js';
import { assetUrl } from '../../../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

/* ═══ v2.3.2826: THE BLACKSMITH, REBUILT ═══
 *
 * Owner: "I hate the blacksmithing menu.  I almost want to Delete it and
 * start from scratch.  Nobody wants to read a novel to know how it works."
 *
 * So it was deleted (ForgePanel.jsx, 1,488 lines) and this replaces it.
 *
 * THE RULES THIS PANEL KEEPS
 *   - Pictures and numbers, not sentences.  Every cost is a chip: the thing's
 *     icon and HAVE/NEED, green when you have it, red when you don't.  A lock
 *     is a chip that names the one thing missing ("Smithing 6").
 *   - One job per tab: Smelt, Forge, Armor (v2.3.3092), Upgrade, Amulet,
 *     Salvage (v2.3.3141).  The
 *     old panel stacked all of them in one scroll with a paragraph above each.
 *   - Only what the WORKER settles.  The old panel also offered Reforge, the
 *     legacy "Harden" affix, shield forging and Salvage -- all four ran only
 *     in the browser (they wrote localStorage; the server has no handler for
 *     any of them), so the next player_state quietly undid them, or never
 *     knew they happened.  They are gone rather than restyled: a button that
 *     lies is worse than no button.  Server-settled and kept: smelt_bar,
 *     forge_weapon, harden_weapon (H0-H5), amulet_forge_request
 *     (smelt / craft / extract).
 *   - No local prediction.  Each press asks the worker and the panel waits
 *     for the player_state it answers with; `watch` below turns the change it
 *     sees into the popup ("Forged Copper Sword!"), or says so if nothing came
 *     back.  Nothing can be shown that the worker did not do.
 *   - The panel sits LOW (BroTown gives the forge card the bottom of the
 *     screen), so the smith is visible above it while he works
 *     (game/smithing.js).
 *
 * v2.3.3524: the owner's playtest notes -- "On blacksmith don't have two tabs
 * for sword and greatsword.  Only greatswords are in the game" (the Forge tab
 * forges greatswords, no switch), "'wood greatsword' is not an actual weapon
 * in the game" (against caps.forgeladder its rows start at copper, Smithing 1;
 * data/forgeLadder.js), "Make the upgrade tab icon different for smithing.
 * Like a hammer" and "Make the xp pill for smith items a different icon (one
 * that's more obviously 'xp')" -- the owner's star with "XP" on every XP pill,
 * the Forge rows' too, which showed none.
 *
 * Test hooks: data-smithy-tab, data-smelt-*, data-forge-row / data-forge-go,
 * data-armor-row / data-armor-go (v2.3.3092), data-harden-go, data-amulet-row,
 * data-salvage-row / data-salvage-go / data-essence-row / data-essence-go /
 * data-salvage-said (v2.3.3141). */

/* v2.3.3667: the bench's parts (C, Icon, Cost, Chip, Lock, Btn, Row, and the
   coin, XP star and item-picture version) are in BenchParts.jsx, shared with
   the Woodworker's window */
const GOLDBAR = '/icons/ui/cur-goldbar.webp';
const NUGGET = '/icons/ui/cur-nugget.webp';
const GEM = '/icons/ui/cur-gem.webp';

/* v2.3.6872: shared with the Counter's Make (menus3/Menus3Make.jsx): one copy */
export const weaponIcon = (type, tierKey) => {
  const base = type === 'greatsword' ? '/icons/items/great-sword.webp' : '/icons/items/sword.webp';
  return { src: assetUrl(metalIconPath(base, weaponMaterial(type, tierKey))), fallback: base };
};
export const TYPE_LABEL = { greatsword: say(SAY, 'smithy.typeGreatsword'), sword: say(SAY, 'smithy.typeSword') };

export function SmithyPanel({ rpgState, stateRef }) {
  const S = stateRef.current || {};
  const caps = S._serverCaps || {};
  const R = rpgState || {};
  const inv = R.inventory || {};
  const coins = R.coins || 0;
  const smith = (R.lifeSkills && R.lifeSkills.blacksmithing) || { level: 1, xp: 0 };
  const lvl = smith.level || 1;

  /* Each surface is drawn only against a worker that settles it (rule 19);
     read straight off S._serverCaps so the caps-audit can see every gate. */
  const SC = S._serverCaps || {};
  const tabs = [
    SC.smelting && { id: 'smelt', label: say(SAY, 'smithy.tabSmelt'), icon: BAR_THUMBS.bar_copper },
    /* v2.3.3526: the owner's pick (card 11, T121.1): an anvil -- the tab wore
       the copper great sword, an item's own picture */
    { id: 'forge', label: 'Forge', icon: '/icons/ui/tab-forge.webp?v=2.3.3526' },
    /* v2.3.3092: bars into armor (server armorforge.js) */
    (S._serverCaps && S._serverCaps.armorforge) && { id: 'armor', label: say(SAY, 'smithy.tabArmor'), icon: '/icons/items/chest-plate-copper.webp' },
    /* v2.3.3524: the hammer (the owner: "Make the upgrade tab icon different
       for smithing.  Like a hammer"), not the currency strip's gold gem */
    (S._serverCaps && (S._serverCaps.harden || S._serverCaps.gemExtract)) && { id: 'upgrade', label: say(SAY, 'smithy.tabUpgrade'), icon: OWNER_ICON.smithHammer.src },
    /* v2.3.3535: only to someone holding a nugget, a bar or an amulet
       (game/forgeTabs.js): a nugget is 1 kill in 10,000, so for nearly
       everyone it was a recipe they could never start */
    (S._serverCaps && S._serverCaps.amuletForge) && amuletTabShown(R) && { id: 'amulet', label: say(SAY, 'smithy.tabAmulet'), icon: '/icons/items/amulet.webp' },
    /* v2.3.3141: salvage for bars, and the grades' essences (server salvage.js) */
    (S._serverCaps && S._serverCaps.salvage) && { id: 'salvage', label: say(SAY, 'smithy.tabSalvage'), icon: essenceIcon('essence_rare_iron') },
  ].filter(Boolean);
  const [tabWant, setTabState] = React.useState(() => (S._smithyTab && tabs.some((t) => t.id === S._smithyTab)) ? S._smithyTab : tabs[0].id);
  const setTab = (id) => { S._smithyTab = id; setTabState(id); };
  /* v2.3.3535: a tab that is no longer listed (the Amulet tab, its gold
     gone) shows the first one, never a page with no tab lit */
  const tab = tabs.some((t) => t.id === tabWant) ? tabWant : tabs[0].id;

  /* ── what the worker did ──
     A press records what it expects to change; when the player_state that
     answers it lands and the thing HAS changed, say so.  3.5s of silence is
     a refusal (the worker drops a request it will not settle). */
  const pending = React.useRef(null);
  const [busy, setBusy] = React.useState(null);
  const lvlSeen = React.useRef(lvl);
  /* v2.3.6328: the popup was `say`, now the words table's reader's name */
  const popup = (text, color) => { try { const P = S.player; if (P) pushDmgPopup(S, P.x, P.y - 34, text, color || C.brass); } catch (e) { /* popup only */ } };
  React.useEffect(() => {
    const p = pending.current;
    if (p && p.sig() !== p.before) {
      pending.current = null; setBusy(null);
      if (p.done) popup(p.done);
      /* v2.3.3343: the anvil's ring -- collect() is a beep(), silent
         (SOUND-GAPS).  A smelt and the armor forge sound from their own
         receipts (wsClient smelt_result / forge_armor_result). */
      /* v2.3.3524: nor a hardening, which is heard from its own answer
         (gameEvents.js harden_result: hardenOk / hardenFail) -- it played
         both, the forge's ring over the win or the loss */
      if (p.kind !== 'smelt' && p.kind !== 'armor' && p.kind !== 'harden') cue('forge');
    }
    if (lvl > lvlSeen.current) {
      /* Smelting celebrates from its own receipt (wsClient smelt_result), and
         since v2.3.3092 the armor forge from its (forge_armor_result);
         everything else the panel does celebrates here. */
      if (!(p && (p.kind === 'smelt' || p.kind === 'armor'))) { try { celebrateLifeSkillLevel(S, 'blacksmithing', lvl, lvlSeen.current); } catch (e) { /* visual */ } }
    }
    lvlSeen.current = lvl;
  });
  React.useEffect(() => {
    if (!busy) return undefined;
    const t = setTimeout(() => {
      const p = pending.current;
      if (p && p.fail) { popup(p.fail, C.bad); cue('forgeFail'); }   /* v2.3.3343: the refusal heard */
      pending.current = null; setBusy(null);
    }, 3500);
    return () => clearTimeout(t);
  }, [busy]);
  const ask = (key, msg, { sig, done, fail, kind, workMs }) => {
    if (!S.channel || busy) return;
    try { act(msg.type === 'broadcast' ? msg.event : msg.type, msg.payload); } catch (e) { return; }   /* v2.3.5190: through the action door (actions.js): a broadcast's name is its event */
    pending.current = { key, sig, before: sig(), done, fail, kind };
    setBusy(key);
    startSmithing(S, workMs || SMITH_STRIKE_MS * 3, kind);
  };

  const need = LIFE_SKILL_XP(lvl);
  const pct = Math.max(0, Math.min(1, (smith.xp || 0) / need));

  const craftShell = useCraftShell();
  return (
    <div data-smithy="1" data-craft-shell={craftShell} style={{ margin: -20, background: C.sheet, borderRadius: 14, fontFamily: "'Source Sans 3',sans-serif",
      display: 'flex', flexDirection: 'column', maxHeight: '100%', textAlign: 'left' }}>
      {/* header: who you are at this bench */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 44px 10px 14px', flex: 'none' }}>
        <Icon src="/icons/ui/skill-blacksmithing.webp?v=2.3.1224" size={30} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '.10em', textTransform: 'uppercase', color: C.text }}>{say(SAY, 'smithy.title')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
            <span data-smithy-level={lvl} style={{ fontSize: 12, fontWeight: 800, color: C.brass }}>{say(SAY, 'smithy.level', { lvl })}</span>
            <div style={{ flex: 1, height: 6, borderRadius: 3, background: C.well, overflow: 'hidden' }}>
              <div style={{ width: `${pct * 100}%`, height: '100%', background: 'linear-gradient(90deg,#C9923E,#EAC675)' }} />
            </div>
          </div>
        </div>
      </div>
      {/* tabs */}
      <div data-craft-tabs="" style={{ display: 'flex', gap: 3, margin: '0 12px 10px', padding: 3, borderRadius: 10, background: C.well, flex: 'none' }}>
        {tabs.map((t) => (
          <button key={t.id} data-smithy-tab={t.id} data-on={tab === t.id ? '1' : '0'} onClick={() => setTab(t.id)}
            style={{ flex: 1, minHeight: 48, border: 'none', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
              background: tab === t.id ? C.raised : 'transparent', boxShadow: tab === t.id ? `inset 0 -2px 0 ${C.brass}` : 'none',
              color: tab === t.id ? C.text : C.mute, fontSize: 11, fontWeight: 800 }}>
            <Icon src={t.icon} size={22} />{t.label}
          </button>
        ))}
      </div>
      <div data-craft-list="" className="ls-scrollbody" style={{ overflowY: 'auto', touchAction: 'pan-y', flex: '1 1 auto', minHeight: 0, padding: '0 12px 12px' }}>
        {tab === 'smelt' && <SmeltTab {...{ S, inv, lvl, ask, busy }} />}
        {tab === 'forge' && <ForgeTab {...{ S, R, inv, coins, lvl, ask, busy }} />}
        {tab === 'armor' && <ArmorTab {...{ S, inv, lvl, ask, busy }} />}
        {tab === 'upgrade' && <UpgradeTab {...{ S, R, coins, lvl, caps, ask, busy }} />}
        {tab === 'amulet' && <AmuletTab {...{ S, R, coins, lvl, ask, busy }} />}
        {tab === 'salvage' && <SalvageTab {...{ S, R, inv }} />}
      </div>
    </div>
  );
}

/* ── Smelt: ore -> bars (server smelting.js) ── */
function SmeltTab({ S, inv, lvl, ask, busy }) {
  const full = !!(S._serverCaps && S._serverCaps.armorforgefull);
  const keys = Object.keys(SMELT_RECIPES).filter((k) => full || SMELT_RECIPES[k].minLvl <= 10);
  const shown = benchTiers(full, keys, lvl, (k) => SMELT_RECIPES[k].minLvl);
  return (
    <div data-smelt-section="1">
      {shown.map((key) => {
        /* v2.3.3981: one ore a bar against a worker that says so, five without */
        const r = smeltRecipe(key, !!(S._serverCaps && S._serverCaps.onetoone));
        const { resKey, order } = benchStock(full, inv, r, r.ore, r.oreCost);
        const ore = Math.floor(inv[resKey] || 0);
        const can = Math.floor(ore / r.oreCost);
        const locked = lvl < r.minLvl;
        const on = !locked && can > 0 && !busy;
        const go = (n) => ask('smelt', { type: 'smelt_bar', payload: { barKey: key, count: n, ...order } }, {
          kind: 'smelt', workMs: SMITH_STRIKE_MS * Math.min(6, 2 + n),
          sig: () => String((S.rpg && S.rpg.inventory && S.rpg.inventory[key]) || 0),
          fail: say(SAY, 'smithy.smeltFail'),
        });
        return (
          <Row key={key} data-smelt-row={key} icon={BAR_THUMBS[key]}
            title={<>{r.name} <span data-smelt-have={key} style={{ color: '#8D9B98', fontWeight: 700 }}>×{Math.floor(inv[key] || 0)}</span></>}
            action={
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Btn on={on} primary data-smelt-one={key} onClick={() => go(1)}>{locked ? say(SAY, 'smithy.locked') : say(SAY, 'smithy.smeltButton')}</Btn>
                {can > 1 && <Btn on={on} data-smelt-all={key} onClick={() => go(can)}>{say(SAY, 'smithy.smeltAll', { count: can })}</Btn>}
              </div>
            }>
            <Cost icon={thumbFor(resKey)} have={ore} need={r.oreCost} />
            {order.material && <Chip>{say(SAY, 'smithy.obsidianOre')}</Chip>}
            <Chip icon={XP} color="#9FD3F0">+{r.xp}</Chip>
            {locked && <Lock>{say(SAY, 'smithy.needSmithing', { lvl: r.minLvl })}</Lock>}
          </Row>
        );
      })}
    </div>
  );
}

/* ── Forge: melee weapons (server gear.js forge_weapon) ──
   v2.3.3524: GREATSWORDS ONLY -- the owner: "On blacksmith don't have two tabs
   for sword and greatsword.  Only greatswords are in the game" (the one-handed
   sword was a bamboo stick in every picture).  The worker still forges a sword
   for an older page, and a sword you hold still shows on the Holding line and
   salvages.  Against caps.forgeladder (data/forgeLadder.js, the worker's
   forgeladder.js) the rows start at COPPER, Smithing 1 -- the owner: "'wood
   greatsword' is not an actual weapon in the game.  Make the beginning weapon
   a copper greatsword (requiring smithing lvl 1)" -- each tier at its new
   level (iron 5, black steel 10, five more a tier), and the stat lock is what
   WEARING the blade asks (copper and iron nothing); against an older worker
   the old levels and lock, as that worker asks.  And each row says the XP it
   pays (it showed none: 800 / 1,200 / 1,600 for the barred metals). */
const WTYPE = 'greatsword';
function ForgeTab({ S, R, inv, coins, lvl, ask, busy }) {
  /* read straight off S._serverCaps so the caps audit sees the gate */
  const old = !(S._serverCaps && S._serverCaps.forgeladder);
  const keys = Object.keys(BLACKSMITH_TIERS).filter((k) => forgeOffered(k, old));
  /* Everything you can make now, plus the NEXT one you can't -- the goal.
     The old list ran ten levels ahead; a wall of locks is not information. */
  const full = !!(S._serverCaps && S._serverCaps.armorforgefull);
  const shown = benchTiers(full, keys, lvl, k => forgeLevelFor(k, old));
  const stashFull = !!R.weapon && (R.weaponStash || []).length >= WEAPON_STASH_MAX;
  const cur = R.weapon && (R.weapon.type === 'greatsword' || R.weapon.type === 'sword') ? R.weapon : null;
  return (
    <div>
      {cur && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.mute, margin: '0 2px 8px' }}>
          <Icon {...(() => { const ic = weaponIcon(cur.type, cur.gearBase); return { src: ic.src, fallback: ic.fallback }; })()} size={18} />
          <span>{sayPieces(SAY, 'smithy.holding', { name: <b key="name" style={{ color: C.sub }}>{cur.name}</b> })}</span>
          {stashFull && <Lock>{say(SAY, 'smithy.weaponBagFull')}</Lock>}
        </div>
      )}
      {shown.map((key) => {
        const bt = BLACKSMITH_TIERS[key];
        /* v2.3.3141: copper, iron and black steel are forged from bars (five a
           piece since v2.3.3525: `bars`) */
        const resNeed = bt.bar ? bt.bars : bt.oreCost;
        const { resKey, order } = benchStock(full, inv, bt, bt.bar ? bt.bar : bt.wood ? 'wood_' + bt.wood : 'ore_' + bt.oreName + '_ore', resNeed);
        const have = Math.floor(inv[resKey] || 0);
        const req = forgeStatReq(WTYPE, key, R, old);
        const meets = req.value === 0 || (req.prog3 ? req.met : (R[req.stat] || 0) >= req.value);
        const needLvl = forgeLevelFor(key, old);
        const skillOk = lvl >= needLvl;
        const ok = skillOk && meets && have >= resNeed && coins >= bt.goldCost && !stashFull;
        const ic = weaponIcon(WTYPE, key);
        const name = bt.label + ' ' + TYPE_LABEL[WTYPE];
        /* the worker pays a tier's `xp`, else 5 x its level (gear.js) -- every
           row carries its `xp` now but the old wood tier's 5 */
        const xp = bt.xp || (bt.minLvl || 1) * 5;
        return (
          <Row key={key} data-forge-row={key} icon={ic.src} iconFallback={ic.fallback} title={name}
            badge={bt.slots > 1 ? bt.slots + '◆' : null}
            action={<Btn on={ok && !busy} primary data-forge-go={key} onClick={() => ask('forge', {
              type: 'forge_weapon', payload: { weaponType: WTYPE, tierKey: key, isWoodwork: false, ...order },
            }, {
              kind: 'forge', workMs: SMITH_STRIKE_MS * 4,
              sig: () => { const w = S.rpg && S.rpg.weapon; return w ? w.gearBase + ':' + w.type + ':' + (S.rpg.weaponStash || []).length : ''; },
              done: say(SAY, 'smithy.forgedDone', { name }), fail: say(SAY, 'smithy.forgeFail'),
            })}>{say(SAY, 'smithy.forgeButton')}</Btn>}>
            {!skillOk && <Lock>{say(SAY, 'smithy.needSmithing', { lvl: needLvl })}</Lock>}
            {skillOk && !meets && <Lock>{req.label} {req.value}</Lock>}
            <Cost icon={bt.bar ? BAR_THUMBS[bt.bar] : thumbFor(resKey)} have={have} need={resNeed} />
            {order.material && <Chip>{say(SAY, 'smithy.obsidianOre')}</Chip>}
            <Cost icon={COIN} have={coins} need={bt.goldCost} />
            <span data-forge-xp={xp} style={{ display: 'contents' }}><Chip icon={XP} color="#9FD3F0">+{xp}</Chip></span>
          </Row>
        );
      })}
    </div>
  );
}

/* ── Armor: bars into a torso or greaves (server armorforge.js) ──
   v2.3.3092, the owner's "Yes" to "Should smelted bars make armour?".  Every
   piece of each metal you can make now, plus the next metal's -- the goal --
   as the Forge tab shows its next tier.  The piece lands in the BAG (the
   receipt's "BAG: Copper Torso", wsClient forge_armor_result), to be worn from
   there like any other; a chip says how much it stops and, for black steel,
   the Defense it asks before it can be worn. */
function ArmorTab({ S, inv, lvl, ask, busy }) {
  const full = !!(S._serverCaps && S._serverCaps.armorforgefull);
  const shown = armorTiers(full, ARMOR_FORGE_RECIPES, lvl);
  return (
    <div data-armor-section="1">
      {shown.map((key) => {
        const r = ARMOR_FORGE_RECIPES[key];
        const shield = r.slot === 'shield';
        const need = r.bars || r.oreCost;
        const { resKey, order } = benchStock(full, inv, r, r.bar || r.ore, need);
        const have = Math.floor(inv[resKey] || 0);
        const locked = lvl < r.minLvl;
        const room = gearRoom(S, r.slot);
        const on = !locked && room > 0 && have >= need && !busy;
        const legs = r.slot === 'legsArmor';
        const dr = shield ? 0 : Math.round(getArmorPieceDr(r, legs ? 'legs' : 'chest') * 1000) / 10;
        const def = shield ? (getEquipReqLabel(r, 'shield', S.rpg)?.req || 0) : armorDefReq(r);
        const icon = shield ? shieldIconFor(r) : armorIconFor(legs ? 'legs' : 'chest', r.mat);
        return (
          <Row key={key} data-armor-row={key} icon={icon} iconFallback={icon} title={r.name}
            action={<Btn on={on} primary data-armor-go={key} onClick={() => ask('armor', { type: 'forge_armor', payload: { recipe: key, ...order } }, {
              kind: 'armor', workMs: SMITH_STRIKE_MS * 4,
              sig: () => String((S.rpg && S.rpg.inventory && S.rpg.inventory[resKey]) || 0),
              fail: say(SAY, 'smithy.forgeFail'),
            })}>{locked ? say(SAY, 'smithy.locked') : say(SAY, 'smithy.forgeButton')}</Btn>}>
            {locked && <Lock>{say(SAY, 'smithy.needSmithing', { lvl: r.minLvl })}</Lock>}
            {!locked && !room && <Lock>{say(SAY, 'smithy.gearBagFull')}</Lock>}
            <Cost icon={r.bar ? BAR_THUMBS[resKey] : thumbFor(resKey)} have={have} need={need} />
            {order.material && <Chip>{say(SAY, 'smithy.obsidianOre')}</Chip>}
            <Chip icon="/icons/ui/stat-defense.webp" color="#CFE3D8">{shield ? say(SAY, 'smithy.blockSaving', { pct: shieldSavingPct(r) }) : '-' + dr + '%'}</Chip>
            <Chip icon={XP} color="#9FD3F0">+{r.xp}</Chip>
            {/* v2.3.3544: what wearing it asks -- your level (gear.js
                _gearOnLevel), or Defense points against an older worker */}
            {def > 0 && <Chip>{isGearOnLevel() ? say(SAY, 'smithy.wearLevel', { def }) : say(SAY, 'smithy.wearDefense', { def })}</Chip>}
          </Row>
        );
      })}
    </div>
  );
}

/* ── Upgrade: hardening H0-H5 (server hardening.js) + taking a gem out
   (server amulet.js op:'extract') ── */
const H_ODDS = [80, 20, 5, 1, 0.5];
/* The worker's access gate (hardening.js _weaponTierIndex): a weapon of
   material tier i (1-based in its own table) needs Smithing i x 5.  Mirrored
   so the lock is shown instead of a button the worker will refuse.
   v2.3.3139: the one copy is data/hardenCosts.js hardenTierOf, which also
   picks the bars the attempt takes.
   v2.3.3524: against caps.forgeladder the gate is the level that MAKES the
   weapon's tier (hardenCosts.js hardenLevelFor) -- the owner: "Hardening
   should only require the same smithing level as it takes to smithing that
   item tier": a copper greatsword Smithing 1, iron 5, black steel 10.  Against
   an older worker, i x 5 as before. */
function UpgradeTab({ S, R, coins, lvl, caps, ask, busy }) {
  const w = R.weapon;
  const rows = [];
  if (S._serverCaps && S._serverCaps.harden && w) {
    const h = typeof w.hardness === 'number' ? w.hardness : 0;
    const maxed = h >= 5;
    /* v2.3.3139: the owner's ladder -- 500 x 2^H gold and H+1 bars of the
       weapon's tier's metal -- against a worker that charges it
       (caps.hardenmats); else the old 500 x 4^H and no bars */
    const hc = hardenCost(w, h, !!(S._serverCaps && S._serverCaps.hardenmats), !!(S._serverCaps && S._serverCaps.hardenedwood), 'weapon');
    const cost = hc.gold;
    const haveMats = hc.material ? Math.floor(((R.inventory || {})[hc.material]) || 0) : 0;
    const matsOk = !hc.material || haveMats >= hc.amount;
    const ic = weaponIcon(w.type, w.gearBase);
    const needLvl = (S._serverCaps && S._serverCaps.forgeladder) ? hardenLevelFor(w, 'weapon') : hardenTierOf(w) * 5;
    const skillOk = lvl >= needLvl;
    rows.push(
      <Row key="harden" data-harden-row="1" icon={w.type === 'bow' ? '/icons/items/bow.webp' : w.type === 'staff' ? '/icons/items/staff.webp' : ic.src}
        iconFallback={ic.fallback} badge={say(SAY, 'smithy.hardenBadge', { h })} title={maxed ? say(SAY, 'smithy.hardenMaxTitle', { name: w.name }) : say(SAY, 'smithy.hardenStepTitle', { h, next: h + 1 })}
        action={!maxed && <Btn on={skillOk && coins >= cost && matsOk && !busy} primary data-harden-go="1" onClick={() => ask('harden', {
          type: 'broadcast', event: 'harden_weapon', payload: { slot: 'weapon' },
        }, {
          kind: 'harden', workMs: SMITH_STRIKE_MS * 3,
          /* harden_result (gameEvents) says win or lose; this only clears the busy state */
          sig: () => { const x = S.rpg && S.rpg.weapon; return x ? String(x.hardness || 0) + ':' + (x.temper || 0) + ':' + (S.rpg.coins || 0) + ':' + (hc.material ? ((S.rpg.inventory || {})[hc.material] || 0) : '') : ''; },
        })}>{say(SAY, 'smithy.hardenButton')}</Btn>}>
        {!maxed && !skillOk && <Lock>{say(SAY, 'smithy.needSmithing', { lvl: needLvl })}</Lock>}
        {!maxed && hc.material && <span data-harden-mat={hc.material} style={{ display: 'contents' }}><Cost icon={thumbFor(hc.material)} have={haveMats} need={hc.amount} /></span>}
        {!maxed && <Cost icon={COIN} have={coins} need={cost} />}
        {!maxed && <Chip color={H_ODDS[h] >= 20 ? C.good : '#E5B36A'}>{H_ODDS[h]}%</Chip>}
        {/* v2.3.3529: against caps.hardenkeep a failure keeps the level, the
            gold and bars still spent (the owner: "the worst that can happen is
            you just stay at hardening 2 and lose resources"); an older worker
            still drops it back, to H0 for its first 19 failures in a row */}
        {!maxed && h > 0 && <Chip color={C.mute}>{(S._serverCaps && S._serverCaps.hardenkeep) ? say(SAY, 'smithy.hardenFailKeeps', { h }) : say(SAY, 'smithy.hardenFailDrops')}</Chip>}
      </Row>,
    );
  }
  if (S._serverCaps && S._serverCaps.gemExtract) {
    const gemOf = (item, slot) => (slot === 'weapon' ? !!(item && (item.element1 || item.element2)) : !!(item && item.gem));
    const slots = [
      { slot: 'weapon', item: R.weapon, icon: R.weapon ? weaponIcon(R.weapon.type, R.weapon.gearBase) : null },
      { slot: 'amulet', item: R.amulet, icon: { src: '/icons/items/amulet.webp' } },
      { slot: 'shield', item: R.shield, icon: { src: shieldIconFor(R.shield) } },
    ];
    for (const s of slots) {
      if (!gemOf(s.item, s.slot)) continue;
      /* No tier tables, on purpose: the worker's _gemExtractCost mirrors the
         one-argument call (amulet.js), so this is the price it will charge. */
      const cost = gemExtractCost(s.item);
      rows.push(
        <Row key={'gem-' + s.slot} data-extract-row={s.slot} icon={(s.icon && s.icon.src) || GEM} iconFallback={s.icon && s.icon.fallback}
          badge="◆" title={say(SAY, s.item.shardLand ? (s.item.element2 ? 'smithy.extractMixed' : 'smithy.extractShard') : 'smithy.extractTitle', { name: s.item.name || s.slot })}
          action={<Btn on={coins >= cost && !busy} onClick={() => ask('extract-' + s.slot, {
            type: 'amulet_forge_request', payload: { op: 'extract', target: s.slot },
          }, {
            kind: 'extract', workMs: SMITH_STRIKE_MS * 2,
            sig: () => JSON.stringify([S.rpg && S.rpg[s.slot] && (S.rpg[s.slot].gem || S.rpg[s.slot].element1 || S.rpg[s.slot].element2), S.rpg && S.rpg.coins]),
            done: say(SAY, s.item.shardLand ? 'smithy.extractShardDone' : 'smithy.extractDone'), fail: say(SAY, 'smithy.extractFail'),
          })}>{say(SAY, 'smithy.extractButton')}</Btn>}>
          <Cost icon={COIN} have={coins} need={cost} />
        </Row>,
      );
    }
  }
  if (!rows.length) {
    return <div style={{ padding: '18px 8px', textAlign: 'center', color: C.mute, fontSize: 13 }}>{say(SAY, 'smithy.upgradeEmpty')}</div>;
  }
  return <div>{rows}</div>;
}

/* ── Amulet: gold nuggets -> gold bars -> amulets (server amulet.js) ── */
function AmuletTab({ S, R, coins, lvl, ask, busy }) {
  const nug = R.goldNuggets || 0;
  const bars = R.goldBars || 0;
  return (
    <div>
      <Row data-goldbar-row="1" icon={GOLDBAR} title={<>{say(SAY, 'smithy.goldBar')} <span style={{ color: '#8D9B98', fontWeight: 700 }}>×{bars}</span></>}
        action={<Btn on={nug >= NUGGETS_PER_BAR && !busy} onClick={() => ask('goldbar', {
          type: 'amulet_forge_request', payload: { op: 'smelt' },
        }, {
          kind: 'smelt', workMs: SMITH_STRIKE_MS * 2,
          sig: () => String((S.rpg && S.rpg.goldBars) || 0), done: say(SAY, 'smithy.goldBarDone'), fail: say(SAY, 'smithy.smeltFail'),
        })}>{say(SAY, 'smithy.smeltButton')}</Btn>}>
        <Cost icon={NUGGET} have={nug} need={NUGGETS_PER_BAR} />
      </Row>
      {Object.keys(AMULET_TIERS).map((key) => {
        const at = AMULET_TIERS[key];
        const skillOk = lvl >= at.minLvl;
        const ok = skillOk && bars >= at.bars && coins >= at.goldCost;
        const worn = R.amulet && R.amulet.tier === key;
        return (
          <Row key={key} data-amulet-row={key} icon={'/icons/items/amulet.webp'} title={say(SAY, 'smithy.amuletTitle', { tier: at.label, worn: worn ? say(SAY, 'smithy.amuletWornTail') : '' })}
            action={<Btn on={ok && !busy} primary onClick={() => ask('amulet', {
              type: 'amulet_forge_request', payload: { op: 'craft', tierKey: key },
            }, {
              kind: 'amulet', workMs: SMITH_STRIKE_MS * 4,
              sig: () => JSON.stringify([S.rpg && S.rpg.amulet && S.rpg.amulet.tier, S.rpg && S.rpg.goldBars]),
              done: say(SAY, 'smithy.amuletDone', { tier: at.label }), fail: say(SAY, 'smithy.amuletFail'),
            })}>{say(SAY, 'smithy.craftButton')}</Btn>}>
            {!skillOk && <Lock>{say(SAY, 'smithy.needSmithing', { lvl: at.minLvl })}</Lock>}
            <Cost icon={GOLDBAR} have={bars} need={at.bars} />
            <Cost icon={COIN} have={coins} need={at.goldCost} />
          </Row>
        );
      })}
    </div>
  );
}

/* ── Salvage: carried copper, iron and black steel back into bars, and the
   grades' essences (server salvage.js, v2.3.3141) ──
   The owner: "salvageable at the blacksmith for 50% of the bars it took to
   make them ... If you salvage them you get 2 bars back", and a Rare, Elite or
   Godly piece's "essence ... use it on whatever same tier armor or weapon you
   want".  Every piece you CARRY of a metal with bars -- torsos and greaves
   from the bag, swords and greatsword from the weapon bag -- with what it
   gives back; under it, each essence you hold and the pieces of its metal it
   would raise.  What you wear is never offered (take it off first).
   Salvaging and using an essence are TWO taps ("Sure?"): both are for good.
   The worker answers every press (smith_salvage_result / essence_result,
   game/salvage.js), so a refusal says why on the line at the top.
   The grade colours are the owner's for gear (rare blue, elite orange,
   godly prismatic), the essences' own. */
const GRADE_COLOR = { rare: '#5B99DE', elite: '#E8893A', godly: '#F0C45F' };
const PRISM = 'linear-gradient(90deg,#FF7A7A,#FFD166,#7CE38B,#5BC8F5,#C08BFF)';
function GradeChip({ grade, showNormal }) {
  if (!grade || (grade === 'normal' && !showNormal)) return null;
  if (grade === 'normal') {
    return <span data-grade="normal" style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999, background: C.well, fontSize: 12, fontWeight: 800, color: C.mute }}>{GRADE_LABEL.normal}</span>;
  }
  const godly = grade === 'godly';
  return (
    <span data-grade={grade} style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999, background: C.well,
      fontSize: 12, fontWeight: 800, color: godly ? 'transparent' : GRADE_COLOR[grade],
      ...(godly ? { backgroundImage: PRISM, WebkitBackgroundClip: 'text', backgroundClip: 'text' } : null) }}>{GRADE_LABEL[grade]}</span>
  );
}
const LEGS = 'legsStash';
/* Every piece the tab can name: carried armour (by id) and the weapon bag (by
   index and signature).  `metal` null = not a metal with bars. */
function carriedPieces(R) {
  const out = [];
  for (const field of ['armorStash', LEGS]) {
    const list = Array.isArray(R[field]) ? R[field] : [];
    list.forEach((p, i) => {
      if (!p || typeof p !== 'object' || p.unrevealed) return;   /* v2.3.4012: a "?" is revealed before it is salvaged (game/revealBag.js) */
      const metal = armourMetal(p);
      if (!metal) return;
      const legs = field === LEGS;
      out.push({ key: field + ':' + (p.gid || 'x' + i), field, gid: typeof p.gid === 'string' ? p.gid : null, metal, grade: p.quality || 'normal',
        name: p.name || (legs ? say(SAY, 'smithy.greavesName', { metal: SALVAGE.METALS[metal].name }) : say(SAY, 'smithy.torsoName', { metal: SALVAGE.METALS[metal].name })), icon: armorIconFor(legs ? 'legs' : 'chest', metal) });
    });
  }
  (Array.isArray(R.weaponStash) ? R.weaponStash : []).forEach((w, i) => {
    if (w && w.unrevealed) return;   /* v2.3.4012: as the armour above */
    const metal = weaponMetal(w);
    if (!metal) return;
    const ic = weaponIcon(w.type, w.gearBase);
    out.push({ key: 'weaponStash:' + i + ':' + weaponSig(w), field: 'weaponStash', idx: i, sig: weaponSig(w), shardLand: w.shardLand, metal, grade: w.quality || 'normal',
      name: say(SAY, 'smithy.weaponName', { metal: SALVAGE.METALS[metal].name, type: TYPE_LABEL[w.type] || say(SAY, 'smithy.typeSword'), hard: w.hardness ? say(SAY, 'smithy.weaponHardTail', { h: w.hardness }) : '' }), icon: ic.src, fallback: ic.fallback });
  });
  return out;
}
function refOf(p) { return p.field === 'weaponStash' ? { field: p.field, idx: p.idx, sig: p.sig } : { field: p.field, gid: p.gid }; }

/* v2.3.6872: the Counter's Make shows this very tab (menus3/Menus3Make.jsx) */
export function SalvageTab({ S, R, inv }) {
  const last = React.useSyncExternalStore(salvageBus.subscribe, salvageBus.get, salvageBus.get);
  const openedAt = React.useRef(Date.now());
  const [armed, setArmed] = React.useState(null);   /* the row waiting for its second tap */
  const [wait, setWait] = React.useState(null);     /* {key, at}: a press the worker has not answered yet */
  const armTimer = React.useRef(0);
  React.useEffect(() => () => clearTimeout(armTimer.current), []);
  React.useEffect(() => { if (wait && last && last.at >= wait.at) setWait(null); }, [last, wait]);
  React.useEffect(() => {
    if (!wait) return undefined;
    const t = setTimeout(() => setWait(null), 4000);
    return () => clearTimeout(t);
  }, [wait]);
  const press = (key, type, payload) => {
    if (wait || !S.channel) return;
    if (armed !== key) {
      setArmed(key);
      clearTimeout(armTimer.current);
      armTimer.current = setTimeout(() => setArmed(null), 3000);
      return;
    }
    setArmed(null);
    try { act(type, payload); } catch (e) { return; }   /* v2.3.5190: through the action door (actions.js) */
    setWait({ key, at: Date.now() });
    startSmithing(S, SMITH_STRIKE_MS * 2, 'salvage');
  };

  const pieces = carriedPieces(R);
  const essences = Object.keys(inv).filter((k) => parseEssenceKey(k) && Math.floor(inv[k] || 0) > 0)
    .sort((a, b) => { const x = parseEssenceKey(a), y = parseEssenceKey(b); return gradeRank(y.grade) - gradeRank(x.grade) || Object.keys(SALVAGE.METALS).indexOf(x.metal) - Object.keys(SALVAGE.METALS).indexOf(y.metal); });

  /* the last answer, said once at the top */
  let said = null;
  if (last && last.at >= openedAt.current) {
    if (!last.ok) said = { text: salvageReasonText(last.reason, last.kind), bad: true };
    else if (last.kind === 'salvage') said = { text: say(SAY, 'smithy.salvagedSaid', { name: last.name ? ' ' + last.name : '', bars: last.bars, what: SALVAGE.METALS[last.metal] ? say(SAY, 'smithy.salvagedMetalBars', { metal: SALVAGE.METALS[last.metal].name }) : say(SAY, 'smithy.salvagedBars'), essence: last.essence ? say(SAY, 'smithy.salvagedEssenceTail', { essence: essenceName(last.essence) }) : '' }) };
    else said = { text: say(SAY, 'smithy.gradeRaisedSaid', { grade: GRADE_LABEL[last.grade] || last.grade }) };
  }
  const btnLabel = (key, word) => (wait && wait.key === key ? '…' : armed === key ? say(SAY, 'smithy.confirmButton') : word);
  return (
    <div data-salvage-section="1">
      {said && (
        <div data-salvage-said={said.bad ? 'bad' : 'ok'} aria-live="polite" style={{ margin: '0 2px 8px', fontSize: 13, fontWeight: 700, color: said.bad ? '#E59A94' : C.good }}>{said.text}</div>
      )}
      <div style={{ fontSize: 12, color: C.mute, margin: '0 2px 8px', lineHeight: 1.4 }}>
        {sayPieces(SAY, 'smithy.salvageRule', {
          back: <b key="back" style={{ color: C.sub }}>{say(SAY, 'smithy.salvageRuleBack', { bars: SALVAGE.BARS, cost: SALVAGE.COST_BARS })}</b>,
          essence: <b key="essence" style={{ color: C.sub }}>{say(SAY, 'smithy.salvageRuleEssence')}</b>,
        })}
      </div>
      {pieces.length === 0 && (
        <div data-salvage-empty="1" style={{ padding: '14px 8px', textAlign: 'center', color: C.mute, fontSize: 13 }}>
          {say(SAY, 'smithy.salvageEmpty')}
        </div>
      )}
      {pieces.map((p) => {
        const legacy = p.field !== 'weaponStash' && !p.gid;
        const ess = SALVAGE.ESSENCE_GRADES.indexOf(p.grade) >= 0 ? essenceKey(p.grade, p.metal) : null;
        const on = !legacy && !wait;
        return (
          <Row key={p.key} data-salvage-row={p.key} icon={assetUrl(p.icon)} iconFallback={p.fallback || p.icon} title={p.name}
            action={<Btn on={on} primary={armed === p.key} data-salvage-go={p.key}
              onClick={() => press(p.key, 'smith_salvage', refOf(p))}>{btnLabel(p.key, say(SAY, 'smithy.salvageButton'))}</Btn>}>
            <GradeChip grade={p.grade} />
            {legacy ? <Lock>{say(SAY, 'smithy.salvageTooOld')}</Lock> : <Chip icon={BAR_THUMBS[SALVAGE.METALS[p.metal].bar]} color={C.good}>+{SALVAGE.BARS}</Chip>}
            {p.shardLand && <Lock>{say(SAY, 'smithy.shardSpent')}</Lock>}
            {!legacy && ess && <Chip icon={essenceIcon(ess)} color={C.good}>+1</Chip>}
          </Row>
        );
      })}
      {essences.length > 0 && (
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: C.mute, margin: '14px 2px 8px' }}>{say(SAY, 'smithy.essencesHeading')}</div>
      )}
      {essences.map((k) => {
        const e = parseEssenceKey(k);
        const targets = pieces.filter((p) => p.metal === e.metal && gradeRank(p.grade) < gradeRank(e.grade) && (p.field === 'weaponStash' || p.gid));
        return (
          <div key={k} data-essence={k} style={{ marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 2px 6px' }}>
              <Icon src={essenceIcon(k)} size={28} />
              <span style={{ fontSize: 13, fontWeight: 800, color: C.text }}>{essenceName(k)}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: C.mute }}>×{Math.floor(inv[k] || 0)}</span>
            </div>
            {targets.length === 0 && (
              <div style={{ fontSize: 12, color: C.mute, margin: '0 2px 8px 38px' }}>
                {say(SAY, 'smithy.essenceNoTarget', { metal: SALVAGE.METALS[e.metal].name.toLowerCase(), grade: GRADE_LABEL[e.grade] })}
              </div>
            )}
            {targets.map((p) => {
              const key = k + '>' + p.key;
              return (
                <Row key={key} data-essence-row={key} icon={assetUrl(p.icon)} iconFallback={p.fallback || p.icon} title={p.name}
                  action={<Btn on={!wait} primary={armed === key} data-essence-go={key}
                    onClick={() => press(key, 'essence_apply', { essence: k, ...refOf(p) })}>{btnLabel(key, say(SAY, 'smithy.useButton'))}</Btn>}>
                  <GradeChip grade={p.grade} showNormal />
                  <span style={{ fontSize: 12, color: C.mute }}>→</span>
                  <GradeChip grade={e.grade} />
                </Row>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
