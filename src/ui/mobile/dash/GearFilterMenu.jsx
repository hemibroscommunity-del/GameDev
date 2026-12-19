/* ═══ v2.3.4151: GEAR'S FILTER MENU ("Show": All items, then the groups, each with its count) ═══
 * v2.3.6688 (card UI2-gear PR 2): out of GearTab.jsx into its own file, the same menu for today's Gear
 * (`?ui2=0`) and the two panels (GearPanels.jsx), down over the bag's panel only.  `box` is its place
 * inside that panel (left, right, top, bottom). */
import React from 'react';
import './gearFilter.css';
import { GEAR_FILTER_GROUPS, GEAR_FILTERS } from './itemCategory.js';
import { gearTabBus } from './gearTabBus.js';
import { WEAPON_STASH_MAX } from '../../../data/gameSystems.js';
import { SAY } from '@/data/say/gearPanels.js';   /* v2.3.6688: its words in the table */
import { say } from '@/game/say.js';

/* v2.3.7243: keep every filter, but show just one level in the bag column.
   The stash limit applies to weapons only. Counts are bag entries, not stack sizes. */
const materials = new Set(['gem', 'ore', 'wood', 'crops', 'fish']);
const single = GEAR_FILTER_GROUPS.filter((g) => g.rows.length === 1);
const sections = [
  ...GEAR_FILTER_GROUPS.filter((g) => g.rows.length > 1),
  { id: 'materials', label: say(SAY, 'gearPanels.materials'), rows: single.filter((g) => materials.has(g.id)).flatMap((g) => g.rows) },
  { id: 'supplies', label: say(SAY, 'gearPanels.supplies'), rows: single.filter((g) => !materials.has(g.id)).flatMap((g) => g.rows) },
];

export const GearFilterMenu = ({ fid, allEntries, counts, weaponsHeld, box }) => {
  const [section, show] = React.useState(null);
  const row = (id) => {
    const n = id === 'all' ? allEntries.length : counts[id] || 0;
    return (
      <button type="button" key={id} data-gear-filter-row={id} data-count={n} aria-pressed={fid === id}
        onClick={(e) => { e.stopPropagation(); gearTabBus.pickFilter(id); }}>
        <span>{id === 'all' ? say(SAY, 'gearPanels.allItems') : GEAR_FILTERS[id].pill}</span>
        <b>{n}</b>
      </button>
    );
  };
  return (
    <div data-gear-menu="" className="bt-bag-filter" style={box}>
      <div className="bt-filter-head">
        {section ? (
          <button type="button" aria-label={say(SAY, 'gearPanels.back')} data-gear-back=""
            onClick={(e) => { e.stopPropagation(); show(null); }}><span aria-hidden="true">‹</span><span>{section.label}</span></button>
        ) : <span>{say(SAY, 'gearPanels.show')}</span>}
        <button type="button" data-esc="" data-key="Esc" data-key-at="hang" aria-label={say(SAY, 'gearPanels.closeMenu')}
          onClick={(e) => { e.stopPropagation(); gearTabBus.setMenu(false); }}>{'✕'}</button>
      </div>
      <div key={section?.id || 'all'} className="bt-filter-rows">
        {section ? section.rows.map(row) : (
          <>
            {row('all')}
            {sections.map((group) => {
              const n = group.rows.reduce((total, id) => total + (counts[id] || 0), 0);
              return (
                <button type="button" key={group.id} data-gear-group={group.id} data-count={n} aria-pressed={group.rows.includes(fid)}
                  onClick={(e) => { e.stopPropagation(); show(group); }}>
                  <span>{group.label}</span><b>{n}</b><i aria-hidden="true">{'›'}</i>
                </button>
              );
            })}
          </>
        )}
      </div>
      {section?.id === 'weapons' ? (
        <span data-gear-fill="">{say(SAY, 'gearPanels.weaponsHeld', { held: weaponsHeld, max: WEAPON_STASH_MAX })}</span>
      ) : null}
    </div>
  );
};
