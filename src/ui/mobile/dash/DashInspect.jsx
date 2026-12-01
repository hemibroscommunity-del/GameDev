/* ═══ v2.3.6926: ANOTHER PLAYER'S THREE PANELS, IN THE BAND (card OG part 5; `?dashinspect=0` today's pop-up) ═══
 *
 * The owner, 2026-12-01: "... "inspect" players just changes the dashboard
 * instead of a new overlay menu."  Drawn by the Gear tab (GearTab.jsx) in its
 * own three panels' sizes, in the one Bro tab's layout, while the store
 * (src/game/dashInspect.js dashInspectBus) shows a player:
 *   left    their Sword, Bow, Staff levels; Trade, Party, Duel, Add friend
 *           (the pop-up's own handlers, InspectPlayerPanel.jsx, called by
 *           name: nothing here sends anything); "..." (today's whole pop-up);
 *           "< Back to Bro" (data-esc);
 *   middle  their name and Lv, their bro full-body in what they wear (the
 *           portrait compositor with the look the world draws them from,
 *           characterPortrait.js portraitOptsFromPeer), and what fits of the
 *           pop-up's facts: title, clan, AP.  A worn piece's card here
 *           instead, read-only (the one item page's model: no action, no
 *           share of a total), with a ✕ (data-esc);
 *   right   "Equipped": the six the phone knows (profileFromPeer), each at
 *           its cell of Gear's nine; a cell it does not know is plain and
 *           takes no tap.
 * Your own gold, bag and points are not drawn while this shows.  No new art:
 * every picture is one the pop-up or Gear already shows. */
import React from 'react';
import { COL } from './common.js';
import { dashInspectBus, peerWeaponLevels, peerGearGrid } from '@/game/dashInspect.js';
import { profileFromPeer } from '../../panels/playerProfile.js';
import { profileItemSource } from '@/game/gearShowcase.js';
import { itemPageInput } from './itemPageOpen.js';
import { inspectItem } from '@/game/itemInspect.js';
import { drawCharacterPortrait, portraitOptsFromPeer, portraitHasSubject } from '@/rendering/characterPortrait.js';
import { cropWidth, cropShift } from '../sheet/CharacterView.jsx';
import { GEAR_CELLS } from './itemCategory.js';
import { BRO_WEAPONS } from '../sheet/broStats.js';   /* the three's words, the Bro page's */
import { SAY } from '@/data/say/dashInspect.js';
import { say } from '@/game/say.js';
import { wornMarks, wornLook } from '@/game/wornLook.js';   /* v2.3.6929: green for worn, as your own Equipped (card OG part 8) */

const FONT = 11;   /* the owner's floor */
const DIR = 'southwest';   /* Gear's bro faces the same way */
const btn = {
  fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
  boxSizing: 'border-box', minWidth: 0, minHeight: 0, color: COL.text, padding: '0 3px',
  borderRadius: 8, border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft,
  fontSize: FONT, fontWeight: 800, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
};
const stop = (fn) => (e) => { e.stopPropagation(); fn(e); };
const cellLabel = (id) => { const c = GEAR_CELLS.find((x) => x.id === id); return c ? c.label : id; };

/* the look the world draws them from, and what they wear (their gear, weapon, shield) */
function peerFigureOpts(o) {
  const c = o || {};
  const rd = c.rpgData && typeof c.rpgData === 'object' ? c.rpgData : null;
  const eq = c.equip && typeof c.equip === 'object' ? c.equip : {};
  const worn = (id) => (typeof id === 'string' && id && id !== 'none' ? id : null);
  /* as equipModel.js peerEquippedSlots: no weapon drawn until their blob says it is not Fists */
  const weapon = rd && typeof c.wpnType === 'string' && c.wpnType && rd.weapon !== 'Fists' ? { type: c.wpnType, gearBase: c.wpnMat } : null;
  /* the shirt as the world wears it on them (entityRenderer: their layered `equip.shirt`, else the old field) */
  const shirt = eq.shirt !== undefined ? eq.shirt : (c.shirt && c.shirt !== 'none' ? 'tshirt' : 'none');
  return Object.assign({}, portraitOptsFromPeer(c), {
    dir: DIR, shirt,
    gear: { chest: worn(eq.chest), legs: worn(eq.legs), shoulders: worn(eq.shoulders) },
    weapon, shield: !!(rd && typeof rd.shield === 'string' && rd.shield),
    scale: Math.round((typeof window !== 'undefined' && window.devicePixelRatio) || 1),
  });
}
/* what changes the drawing: their look, their gear, their hands */
function lookKey(o) {
  const c = o || {};
  const rd = c.rpgData && typeof c.rpgData === 'object' ? c.rpgData : {};
  const eq = c.equip && typeof c.equip === 'object' ? c.equip : {};
  return [c.skin, c.hair, c.hairColor, c.facialhair, c.headwear, c.hatColor, c.eyewear, c.shirt, c.shirtColor, c.pants, c.shoes,
    c.cape, c.species, eq.chest, eq.legs, eq.shoulders, eq.shirt, c.wpnType, c.wpnMat, rd.weapon, rd.shield].join('|');
}

/* their bro, full-body, in Gear's crop (CharacterView's window) */
const PeerFigure = ({ o, bw, bh }) => {
  const ref = React.useRef(null);
  const size = Math.max(24, Math.floor(Math.min(bh, bw / 0.52)));
  const key = lookKey(o);
  const can = portraitHasSubject(o);
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv || !can) return undefined;
    drawCharacterPortrait(cv, peerFigureOpts(o)).catch(() => { /* a missing sheet: a bare figure, never a throw */ });
    return undefined;
  }, [key, size, can]);
  return (
    <div data-inspect-figure={can ? 'body' : 'none'} data-size={size} style={{ flex: 'none', width: bw, height: bh, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' }}>
      {can ? (
        <div style={{ width: cropWidth(size), height: size, overflow: 'hidden', flex: 'none' }}>
          <canvas ref={ref} aria-hidden="true" style={{ width: size, height: size, display: 'block', marginLeft: -cropShift(size, DIR) }} />
        </div>
      ) : null}
    </div>
  );
};

/* a worn piece's card: the one item page's model, read-only */
const ItemCard = ({ profile, row, short }) => {
  let m = null;
  try {
    const got = itemPageInput(profileItemSource(profile, row, null));
    m = got ? inspectItem(got.input) : null;
  } catch (e) { m = null; }
  const art = (m && m.art) || row.iconSrc;
  const px = short ? 30 : 44;
  return (
    <div data-inspect-item={row.slot} style={{ height: '100%', display: 'flex', flexDirection: short ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: short ? 6 : 4, padding: '0 4px', minWidth: 0 }}>
      <span style={{ width: px, height: px, flex: 'none', borderRadius: 8, background: '#121B20', border: `1.5px solid ${COL.edgeWarm}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {art ? <img src={art} alt="" draggable={false} style={{ width: '88%', height: '88%', objectFit: 'contain', pointerEvents: 'none' }} /> : null}
      </span>
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: short ? 'flex-start' : 'center', gap: 2, textAlign: short ? 'left' : 'center' }}>
        <span data-inspect-item-name="" style={{ fontSize: 12, fontWeight: 800, color: COL.text, overflowWrap: 'anywhere' }}>{(m && m.name) || cellLabel(row.slot)}</span>
        {m && m.where ? <span style={{ fontSize: FONT, fontWeight: 700, color: COL.muted }}>{m.where}</span> : null}
      </span>
    </div>
  );
};

/**
 * `g` the Gear tab's geometry: { wide, short, sideW, sideH, broW, broH, t, gg, pp, padX, rg, cols, panel }.
 */
export function DashInspect({ g, S }) {
  const st = dashInspectBus.state;
  const view = dashInspectBus.view;
  if (st.id == null || !view || !view.ip) return null;
  const live = (S && S.others && Object.prototype.hasOwnProperty.call(S.others, st.id) && S.others[st.id]) || null;
  const profile = profileFromPeer(view.ip, live, view.rel);
  const o = live || view.ip;
  const { short, wide, sideW, sideH, broW, broH, t, gg, pp, padX, cols, panel } = g;
  const call = (name) => stop(() => { dashInspectBus.call(name); });
  const name = profile.name;
  const lvl = profile.characterLevel;
  const friend = !!(view.rel && view.rel.friend);
  const mate = !!(view.rel && view.rel.party);

  /* ═══ LEFT: their weapons, the actions, "...", Back ═══ */
  const chipH = short ? Math.max(22, Math.floor((sideH - 2 * pp - 2 - 3) / 2)) : 34;
  const chips = (
    <div data-inspect-chips="" style={{ flex: short ? '3 1 0' : 'none', display: 'flex', gap: 2, height: chipH, minWidth: 0 }}>
      {peerWeaponLevels(profile.combat).map((w0) => ({ ...w0, label: (BRO_WEAPONS.find((x) => x.cat === w0.cat) || {}).label || w0.cat })).map((w) => (
        <div key={w.cat} data-inspect-chip={w.cat} data-lv={w.lv == null ? '' : w.lv} role="img"
          aria-label={w.lv == null ? say(SAY, 'dashInspect.chipAriaNone', { weapon: w.label }) : say(SAY, 'dashInspect.chipAria', { weapon: w.label, n: w.lv })}
          style={{ flex: 1, minWidth: 0, height: chipH, boxSizing: 'border-box', borderRadius: 7, border: `1px solid ${COL.borderStrong}`, background: COL.wellSoft,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.05 }}>
          <span style={{ fontSize: FONT, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{w.label}</span>
          <span style={{ fontSize: FONT, fontWeight: 800, color: COL.accent, fontVariantNumeric: 'tabular-nums' }}>{w.lv == null ? say(SAY, 'dashInspect.lvNone') : say(SAY, 'dashInspect.lv', { n: w.lv })}</span>
        </div>
      ))}
    </div>
  );
  const actH = short ? chipH : 30;
  const acts = [
    view.partyCap ? (mate
      ? <span key="party" data-inspect-act="party" data-state="member" aria-disabled="true" style={{ ...btn, cursor: 'default', color: COL.muted, height: actH }}>{say(SAY, 'dashInspect.inParty')}</span>
      : <button key="party" type="button" data-inspect-act="party" data-state="invite" onClick={call('party')} style={{ ...btn, height: actH }}>{say(SAY, 'dashInspect.party')}</button>) : null,
    <button key="trade" type="button" data-inspect-act="trade" onClick={call('trade')} style={{ ...btn, height: actH }}>{say(SAY, 'dashInspect.trade')}</button>,
    <button key="duel" type="button" data-inspect-act="duel" onClick={call('duel')} style={{ ...btn, height: actH }}>{say(SAY, 'dashInspect.duel')}</button>,
    <button key="friend" type="button" data-inspect-act="friend" aria-pressed={friend ? 'true' : 'false'} onClick={call('friend')}
      style={{ ...btn, height: actH, ...(friend ? { borderColor: COL.accent, color: COL.accent } : null) }}>{say(SAY, friend ? 'dashInspect.friend' : 'dashInspect.addFriend')}</button>,
  ].filter(Boolean);
  const more = (
    <button key="more" type="button" data-inspect-act="more" aria-label={say(SAY, 'dashInspect.moreAria', { name })} onClick={call('more')}
      style={{ ...btn, flex: 'none', width: short ? 34 : 40, height: actH, fontSize: 14 }}>{say(SAY, 'dashInspect.more')}</button>
  );
  const back = (
    <button key="back" type="button" data-inspect-act="back" data-esc="" aria-label={say(SAY, 'dashInspect.backAria')}
      onClick={stop(() => dashInspectBus.go({ leave: 1 }))}
      style={{ ...btn, flex: 1, height: actH, borderColor: COL.accent }}>{'‹ ' + say(SAY, short ? 'dashInspect.backShort' : 'dashInspect.back')}</button>
  );
  const left = (
    <div data-inspect-pane="left" style={panel({ width: sideW, height: sideH, flex: 'none', padding: `${pp}px ${pp + padX}px`, gap: 3, justifyContent: short ? 'center' : 'flex-start' })}>
      {short ? (
        <>
          <div style={{ display: 'flex', gap: 3 }}>{chips}{more}<div style={{ flex: '2 1 0', display: 'flex', minWidth: 0 }}>{back}</div></div>
          <div style={{ display: 'flex', gap: 3 }}>{acts.map((a) => <div key={a.key} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>{a}</div>)}</div>
        </>
      ) : (
        <>
          {chips}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>{acts}</div>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', gap: 3 }}>{more}{back}</div>
        </>
      )}
    </div>
  );

  /* ═══ MIDDLE: name, Lv, the bro, the small facts; or a piece's card ═══ */
  const cardPad = short ? 2 : 3;
  const cw = Math.max(40, broW - 2 * cardPad - 2 - (short ? 2 : 4));
  const ch = Math.max(30, broH - 2 * cardPad - 2 - (short ? 0 : 5));
  const clan = profile.clan ? '[' + profile.clan.tag + ']' : '';
  const title = profile.equippedTitle ? profile.equippedTitle.text : '';
  const ap = profile.achievementPoints != null ? say(SAY, 'dashInspect.ap', { n: profile.achievementPoints }) : '';
  const facts = [title, clan, ap].filter(Boolean);
  const nameLine = (
    <div data-inspect-name={name} data-inspect-level={lvl == null ? '' : lvl} style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: short ? 'flex-start' : 'center', gap: 5, minWidth: 0 }}>
      <span style={{ minWidth: 0, fontSize: 13, fontWeight: 800, color: COL.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
      {lvl != null ? <span style={{ flex: 'none', fontSize: 12, fontWeight: 800, color: COL.accent, fontVariantNumeric: 'tabular-nums' }}>{say(SAY, 'dashInspect.lv', { n: lvl })}</span> : null}
    </div>
  );
  const factLine = facts.length ? (
    <div data-inspect-facts={facts.length} style={{ flex: 'none', fontSize: FONT, fontWeight: 700, color: COL.muted, textAlign: short ? 'left' : 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{facts.join(' · ')}</div>
  ) : null;
  const grid = peerGearGrid(profile.equipment, o && o.wpnType);
  const openRow = st.item ? (grid.find((c) => c.cell === st.item) || {}).row : null;
  let inner;
  if (openRow) {
    inner = <ItemCard profile={profile} row={openRow} short={short} />;
  } else if (short) {
    const fw = Math.max(28, Math.round(ch * 0.52) + 4);
    inner = (
      <div style={{ display: 'flex', gap: 6, height: '100%', alignItems: 'stretch' }}>
        <PeerFigure o={o} bw={fw} bh={ch} />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>{nameLine}{factLine}</div>
      </div>
    );
  } else {
    const nh = 16, fh = factLine ? 14 : 0;
    inner = (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {nameLine}
        <PeerFigure o={o} bw={cw} bh={Math.max(24, ch - nh - fh - 6)} />
        {factLine}
      </div>
    );
  }
  const mid = (
    <div data-inspect-pane="mid" data-gear-pane="bro" data-inspect-view={openRow ? 'item' : 'bro'} role="region" aria-label={say(SAY, 'dashInspect.region', { name })}
      style={panel({ width: broW, height: broH, flex: 'none', padding: cardPad, border: `1px solid ${COL.edgeWarm}`, background: COL.wellDeep })}>
      {openRow ? (
        <button type="button" data-inspect-item-close="" data-esc="" aria-label={say(SAY, 'dashInspect.closeItem')}
          onClick={stop(() => dashInspectBus.go({ itemBack: 1 }))}
          style={{ ...btn, position: 'absolute', top: 2, right: 2, zIndex: 3, width: 28, height: 28, padding: 0, fontSize: 15 }}>{'✕'}</button>
      ) : null}
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: short ? '0 1px' : '1px 2px 0' }}>{inner}</div>
    </div>
  );

  /* ═══ RIGHT: Equipped, their pieces at their cells ═══ */
  const right = (
    <div data-inspect-pane="right" style={panel({ width: sideW, height: sideH, flex: 'none', padding: `${pp}px ${pp + padX}px`, alignItems: 'center', justifyContent: short ? 'center' : 'flex-start' })}>
      {!short ? <div style={{ height: 20, flex: 'none', display: 'flex', alignItems: 'center', fontSize: 11.5, fontWeight: 800, color: COL.text }}>{say(SAY, 'dashInspect.equipped')}</div> : null}
      <div data-inspect-grid="" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${t}px)`, gridAutoRows: `${t}px`, gap: gg }}>
        {grid.map(({ cell, row }) => {
          const label = cellLabel(cell);
          const on = st.item === cell;
          if (!row) {
            return <div key={cell} data-inspect-cell={cell} data-known="0" aria-label={say(SAY, 'dashInspect.cellNone', { slot: label })} role="img"
              style={{ width: t, height: t, boxSizing: 'border-box', borderRadius: 8, background: COL.wellSoft, border: `1px solid ${COL.border}` }} />;
          }
          /* v2.3.6929 (card OG part 8): every piece the phone knows of them is worn: green, as your own slots
             (the phone knows no grade or hand for a peer's piece) */
          const wm = wornMarks({ worn: true });
          return (
            <button key={cell} type="button" data-inspect-cell={cell} data-known="1" aria-pressed={on} data-gear-worn={wornLook()}
              aria-label={say(SAY, 'dashInspect.cellAria', { slot: label, name: row.name || label })}
              onClick={stop(() => dashInspectBus.go({ item: cell }))}
              style={{ ...btn, width: t, height: t, padding: 0, background: wm.background || COL.slot || COL.wellSoft,
                ...(wm.border ? { border: `2px solid ${wm.border}` } : null),
                ...(on ? { boxShadow: '0 0 0 2px #8CC4FF' } : null) }}>
              <img src={row.iconSrc} alt="" draggable={false} style={{ width: '82%', height: '82%', objectFit: 'contain', pointerEvents: 'none' }} />
            </button>
          );
        })}
      </div>
    </div>
  );

  return wide ? (
    <div data-dash-inspect={st.id} style={{ flex: 'none', display: 'flex', gap: g.gap, justifyContent: 'center', alignItems: 'flex-start' }}>{left}{mid}{right}</div>
  ) : (
    <div data-dash-inspect={st.id} style={{ display: 'flex', flexDirection: 'column', gap: g.rg }}>
      <div style={{ flex: 'none', display: 'flex', gap: g.rg, justifyContent: 'center' }}>{left}{right}</div>
      {mid}
    </div>
  );
}
