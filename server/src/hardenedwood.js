/* ═══ v2.3.3139: HARDENED WOOD -- LOGS INTO WHAT HARDENS A BOW ═══
 *
 * The owner, after hardening was put on metal bars (hardening.js): "Maybe 5
 * logs of the raw material can make one 'hardened (name) wood' raw material
 * so it mirrors the same structure.  Also for the number required and gold
 * too".
 *
 * So the Woodworker gets smelting's shape (smelting.js): five logs of one tree
 * become one HARDENED WOOD of that tree, paying Woodworking XP the way a bar
 * pays Smithing XP, each wood gated at its own Woodworking level, five apart
 * like the ores' and the bars' ("levels of 5").  And a bow or a staff is
 * hardened with its OWN wood's hardened wood -- a pine bow with Hardened Pine
 * Wood -- as a sword is with its metal's bars: the attempt at H(n) takes n of
 * them and the same doubling gold (hardening.js hardenMaterialFor).
 *
 * SERVER-SETTLED (rule 20).  The client sends
 * `make_hardened_wood { key, count }` and does NOT touch its own bag: the
 * worker takes the logs out of ITS copy, pays the hardened wood and the XP,
 * saves, answers `hardened_wood_result`, and the player_state that follows
 * carries the totals.
 *
 * ONE KEY, OWN-PROPERTY.  RECIPES is looked up with hasOwnProperty, so
 * '__proto__' / 'constructor' resolve to nothing (TRAPS #6).
 *
 * THE KEYS ARE NOT `wood_`.  Every `wood_` key is a LOG to the rest of the
 * game: the campfire burns one (cooking.js), the bag files it with the logs,
 * the shop prices it as one.  A hardened wood is `hardened_<tier>`, so none
 * of those can take it for a log.
 *
 * COUNT.  "All" is one message: count is clamped to [1, MAX_PER_REQUEST] and
 * then to what the logs on hand pay for.
 *
 * DEPLOY ORDER (rule 19).  caps.hardenedwood gates the Woodworker's Harden
 * tab, and with caps.hardenmats it is what puts a bow's hardening on hardened
 * wood.  KILL SWITCH: `hardenedwood: false` in liveflags refuses every make
 * and un-advertises the cap, with no deploy -- and bows and staffs go back to
 * hardening for gold alone (hardening.js), so nothing asks for a material
 * that can no longer be made.  Logs and hardened wood held are untouched.
 *
 * v2.3.3981: ONE LOG MAKES ONE HARDENED WOOD.  The owner: "I just want 5 raw
 * to turn into 5 processed.  So still wood to hardened wood but only require
 * 5 instead of 25."  A bow or a staff still takes five hardened wood, so it is
 * five logs now.  RECIPES is one log a piece, each piece's XP the old one's
 * divided by five (80 to 240), so Woodworking levels at the same pace per log
 * cut; FIVE is the old five-to-one, laid back over it by `onetoone: false`
 * (smelting.js _oneToOneOff, the same switch the bars, Diego's prices and the
 * daily smelt quest follow).  The worker settles from _hardenedWoodRecipe. */

import { bagGive, bagTake } from './bag.js'; /* v2.3.4810: the bag door */
import { xpMake } from './xp.js';   /* v2.3.5289: experience and levels' door (card R PR 10) */
import { forgeResource } from '../../src/data/forgeMaterials.js'; /* v2.3.7387: explicit maple wood alternate past Lv 20 */

const hw = (log, minLvl, xp, tier, title, tail = '') => ({ log, logCost: 1, minLvl, xp, tier, name: 'Hardened ' + title + tail });

export const HARDENED_WOOD = {
  /* hardened invKey -> recipe.  `log` is the exact key gathering.js
     _harvestInvKey mints for the tree (or wood_<tier.wood> for upper tiers);
     `tier` the WOODWORKING_TIERS key whose bows and staffs it crafts and
     hardens, in that table's order -- HARDEN_WOOD_BY_TIER (hardening.js) is
     read off it.  v2.3.7387 (Batch D2): all 20 wood tiers in WOODWORKING_TIERS
     have a hardened wood version, escalating +40 XP per tier (+200 in FIVE);
     tiers past Maple (minLvl > 20) can also use wood_maple_wood explicitly via
     forgeResource while deeper trees are not yet in the world. */
  /* v2.3.3981: one log a piece (the header); the XP a fifth of the old */
  RECIPES: {
    hardened_pine:         hw('wood_pine_log',     1,  80,  'pine',         'Pine',         ' Wood'),
    hardened_softwood:     hw('wood_softwood',     5,  120, 'softwood',     'Softwood'),
    hardened_hardwood:     hw('wood_hardwood',     10, 160, 'hardwood',     'Hardwood'),
    hardened_cedar:        hw('wood_cedar_wood',   15, 200, 'cedar',        'Cedar',        ' Wood'),
    hardened_maple:        hw('wood_maple_wood',   20, 240, 'maple',        'Maple',        ' Wood'),
    hardened_ironbark:     hw('wood_ironbark',     26, 280, 'ironbark',     'Ironbark'),
    hardened_crystalwood:  hw('wood_crystal_wood', 31, 320, 'crystalwood',  'Crystal',      ' Wood'),
    hardened_elder:        hw('wood_elder_wood',   36, 360, 'elder',        'Elder',        ' Wood'),
    hardened_spiritwood:   hw('wood_spirit_wood',  41, 400, 'spiritwood',   'Spirit',       ' Wood'),
    hardened_dragonwood:   hw('wood_dragon_wood',  46, 440, 'dragonwood',   'Dragonwood'),
    hardened_shadowthorn:  hw('wood_shadowthorn',  51, 480, 'shadowthorn',  'Shadowthorn'),
    hardened_bloodoak:     hw('wood_bloodoak',     56, 520, 'bloodoak',     'Bloodoak'),
    hardened_runewood:     hw('wood_runewood',     61, 560, 'runewood',     'Runewood'),
    hardened_sunbark:      hw('wood_sunbark',      66, 600, 'sunbark',      'Sunbark'),
    hardened_demonwood:    hw('wood_demonwood',    71, 640, 'demonwood',    'Demonwood'),
    hardened_ghostwood:    hw('wood_ghostwood',    76, 680, 'ghostwood',    'Ghostwood'),
    hardened_starwood:     hw('wood_starwood',     81, 720, 'starwood',     'Starwood'),
    hardened_worldtree:    hw('wood_worldtree',    86, 760, 'worldtree',    'Worldtree'),
    hardened_voidtimber:   hw('wood_void_timber',  91, 800, 'voidtimber',   'Void',         ' Timber'),
    hardened_worldbreaker: hw('wood_voidwood',     96, 840, 'worldbreaker', 'Worldbreaker', ' Wood'),
  },
  /* v2.3.3981: the rows `onetoone: false` lays over RECIPES -- the old
     five-to-one, as they were until v2.3.3981 (the game's
     HARDENED_WOOD_FIVE, mirror-audit) */
  FIVE: {
    hardened_pine:         { logCost: 5, xp: 400 },
    hardened_softwood:     { logCost: 5, xp: 600 },
    hardened_hardwood:     { logCost: 5, xp: 800 },
    hardened_cedar:        { logCost: 5, xp: 1000 },
    hardened_maple:        { logCost: 5, xp: 1200 },
    hardened_ironbark:     { logCost: 5, xp: 1400 },
    hardened_crystalwood:  { logCost: 5, xp: 1600 },
    hardened_elder:        { logCost: 5, xp: 1800 },
    hardened_spiritwood:   { logCost: 5, xp: 2000 },
    hardened_dragonwood:   { logCost: 5, xp: 2200 },
    hardened_shadowthorn:  { logCost: 5, xp: 2400 },
    hardened_bloodoak:     { logCost: 5, xp: 2600 },
    hardened_runewood:     { logCost: 5, xp: 2800 },
    hardened_sunbark:      { logCost: 5, xp: 3000 },
    hardened_demonwood:    { logCost: 5, xp: 3200 },
    hardened_ghostwood:    { logCost: 5, xp: 3400 },
    hardened_starwood:     { logCost: 5, xp: 3600 },
    hardened_worldtree:    { logCost: 5, xp: 3800 },
    hardened_voidtimber:   { logCost: 5, xp: 4000 },
    hardened_worldbreaker: { logCost: 5, xp: 4200 },
  },
  MAX_PER_REQUEST: 50,
};

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

export const hardenedWoodMethods = {
  /* The kill switch, read the smelting way (smelting.js _smeltOff). */
  _hardenedWoodOff() {
    const f = this._liveFlags;
    return !!(f && typeof f === 'object' && has(f, 'hardenedwood') && !f.hardenedwood);
  },

  /* v2.3.3981: the recipe a make is settled from -- one log a piece, or the
     old five with `onetoone: false` (smelting.js _oneToOneOff).  null for a
     key that is not the table's own. */
  _hardenedWoodRecipe(key) {
    if (!has(HARDENED_WOOD.RECIPES, key)) return null;
    const r = HARDENED_WOOD.RECIPES[key];
    return this._oneToOneOff() ? { ...r, ...HARDENED_WOOD.FIVE[key] } : r;
  },

  _handleMakeHardenedWood(session, payload) {
    if (!session || !session.id) return null;
    const ws = this._wsBySessionId(session.id);
    const reply = (p) => { if (ws) { try { this._send(ws, { type: 'hardened_wood_result', payload: p }); } catch (e) { /* the make is saved */ } } };
    const key = payload && typeof payload.key === 'string' ? payload.key : '';
    const material = payload ? payload.material : undefined;
    if (this._hardenedWoodOff()) { reply({ error: 'off', key }); return null; }
    const ps = this.playerState[session.id];
    if (!ps || ps.dying || ps.dead || ps.disconnected) return null;
    const r = this._hardenedWoodRecipe(key);   /* v2.3.3981 */
    if (!r) { reply({ error: 'bad-key' }); return null; }

    const ls = ps.lifeSkills && typeof ps.lifeSkills === 'object' ? ps.lifeSkills : null;
    const lvl = (ls && has(ls, 'woodworking') && ls.woodworking && ls.woodworking.level) || 1;
    if (lvl < r.minLvl) { reply({ error: 'skill', key, need: r.minLvl }); return null; }

    const logKey = forgeResource(r, material, this._armorForgeFullOn());
    if (!logKey) { reply({ error: 'bad-key', key }); return null; }

    if (!ps.inventory || typeof ps.inventory !== 'object') ps.inventory = {};
    const held = has(ps.inventory, logKey) ? Math.max(0, Math.floor(Number(ps.inventory[logKey]) || 0)) : 0;
    let want = Math.floor(Number(payload && payload.count) || 1);
    if (!(want >= 1)) want = 1;
    const count = Math.min(want, HARDENED_WOOD.MAX_PER_REQUEST, Math.floor(held / r.logCost));
    if (count < 1) { reply({ error: 'no-logs', key, need: r.logCost, have: held }); return null; }

    bagTake(ps.inventory, logKey, count * r.logCost, 'hardwood_logs'); /* v2.3.4810: the bag door */
    bagGive(ps.inventory, key, count, 'hardwood_made');

    /* Per piece, not one lump: the level curve is per level, as smelting's. */
    const fromLevel = lvl;
    let leveled = false, newLevel = lvl;
    try {
      if (!ps.lifeSkills || typeof ps.lifeSkills !== 'object') ps.lifeSkills = {};
      if (!ps.lifeSkills.woodworking || typeof ps.lifeSkills.woodworking !== 'object') xpMake(ps.lifeSkills, 'woodworking', 1, 'wood_ready');   /* v2.3.5289: the experience door */
      for (let i = 0; i < count; i++) {
        const res = this._addLifeSkillXp(ps, 'woodworking', r.xp);
        if (res && res.leveled) leveled = true;
        if (res && res.newLevel) newLevel = res.newLevel;
      }
    } catch (e) { /* the wood is made; an XP fault must not undo it */ }

    this._saveRpg(session.id, ps);
    const result = { key, count, xp: r.xp * count, leveled, fromLevel, newLevel, have: ps.inventory[key] };
    reply(result);
    if (ws) this._sendPlayerState(ws, session.id);
    return result;
  },
};
