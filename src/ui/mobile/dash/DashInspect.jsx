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
 * v2.3.6933 (card OG part 13): with the worker's `sheet` cap the band asks ONCE an
 * open for their sheet (playerSheet.js askSheet; never a poll) and, when it
 * comes: their ELO, ATK and DEF on Info (their BEST style's, the word of its
 * weapon beside it; read-only), an "Info | Skills" pair of tabs (their ten life
 * skills as the one Bro tab's picture tiles, the level on each, read-only),
 * their weapon levels from it, and ALL NINE worn cells from it (a tap: the
 * piece's card, read-only, what the sheet gives: never a share of a total).  A
 * refusal, no cap or no answer: the panels exactly as before.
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
import { askSheet, sheetPeer, subscribeSheet } from '@/game/playerSheet.js';   /* v2.3.6933: their sheet (card OG part 13) */
import { peerRow, peerSheetFor, sheetNum, sheetGearGrid, sheetCombat, sheetLifeWho } from '@/game/sheetDraw.js';
import { SAY as SHEET } from '@/data/say/sheetDraw.js';
import { lifeTiles } from '@/game/lifeProfile.js';
import { skillTileFit } from '@/game/oneBro.js';
import { wpnIconSrc, weaponDisplayName } from '../sheet/equipModel.js';
import { armorIconFor } from '@/rendering/gearVariants.js';
import { CAPE_CATALOG } from '@/rendering/traits/capeCatalog.js';
import { gemCutKey, gemIcon, gemElementName } from '@/data/gems.js';
import { assetUrl } from '@/game/assetUrl.js';
import { QUALITY_LABEL, qualityInk } from './common.js';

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

/* ── v2.3.6933 (card OG part 13): what their sheet draws ── */
const ATK_EDGE = '#9A643B', ATK_FILL = 'rgba(154, 100, 59, 0.38)', ATK_INK = '#F0B47A';   /* OneBroCard's, the attack disc's ember */
const DEF_EDGE = '#5D93D2', DEF_FILL = 'rgba(93, 147, 210, 0.24)', DEF_INK = '#9CC2EE';   /* ...and the Info blue */
const TILE_EDGE = 'rgba(139, 150, 149, 0.55)';   /* the bag's normal item, as the one Bro tab's skill tiles */
/* a sheet piece's picture and words, as your own Gear's cells draw them (gearCells.js, equipModel.js) */
function sheetPieceLook(cell, p) {
  if (!p) return null;
  if (cell === 'sword' || cell === 'bow' || cell === 'staff') return { icon: wpnIconSrc(null, p), name: weaponDisplayName(p) };
  if (cell === 'chest' || cell === 'legs') return { icon: armorIconFor(cell, p.mat), name: p.name || cellLabel(cell) };
  if (cell === 'shield') return { icon: '/icons/items/shield.webp', name: p.name || cellLabel(cell) };
  if (cell === 'amulet') return { icon: '/icons/items/amulet.webp', name: p.name || cellLabel(cell) };
  if (cell === 'cape') {
    const c = CAPE_CATALOG.find((x) => x.id === p.id);
    return { icon: assetUrl(`/icons/items/cape-${p.id}.webp`), name: (c && c.name) || cellLabel(cell) };
  }
  const els = Array.isArray(p.els) ? p.els : [];
  return els.length ? { icon: gemIcon(gemCutKey(els[0])), name: els.map((e) => gemElementName(e) + ' Gem').join(' + ') } : null;
}
/* a piece's card from the sheet: its picture, its name, where it is worn, its grade and tier (no action, no share
   of a total) */
const SheetItemCard = ({ cell, piece, short }) => {
  const look = sheetPieceLook(cell, piece) || { icon: null, name: cellLabel(cell) };
  const px = short ? 30 : 44;
  const q = piece && !piece.unrevealed && piece.quality && QUALITY_LABEL[piece.quality] ? piece.quality : null;
  return (
    <div data-inspect-item={cell} data-inspect-from="sheet" style={{ height: '100%', display: 'flex', flexDirection: short ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: short ? 6 : 4, padding: '0 4px', minWidth: 0 }}>
      <span style={{ width: px, height: px, flex: 'none', borderRadius: 8, background: '#121B20', border: `1.5px solid ${COL.edgeWarm}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {look.icon ? <img src={look.icon} alt="" draggable={false} style={{ width: '88%', height: '88%', objectFit: 'contain', pointerEvents: 'none' }} /> : null}
      </span>
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: short ? 'flex-start' : 'center', gap: 2, textAlign: short ? 'left' : 'center' }}>
        <span data-inspect-item-name="" style={{ fontSize: 12, fontWeight: 800, color: COL.text, overflowWrap: 'anywhere' }}>{look.name}</span>
        {q ? <span data-inspect-item-grade={q} style={{ fontSize: FONT, fontWeight: 800, ...(qualityInk(q) || { color: COL.muted }) }}>{QUALITY_LABEL[q]}</span> : null}
        <span style={{ fontSize: FONT, fontWeight: 700, color: COL.muted }}>{cellLabel(cell)}</span>
      </span>
    </div>
  );
};
/* their ELO (and which weapon it is), then ATK | DEF: read-only */
const PeerSheetRow = ({ row, short }) => {
  const weapon = (BRO_WEAPONS.find((x) => x.cat === row.cat) || {}).label || row.cat;
  const box = (kind, n, edge, fill, ink) => (
    <span key={kind} data-sheet-peer={kind} data-n={n} style={{ flex: 1, minWidth: 0, height: short ? 18 : 18, boxSizing: 'border-box', borderRadius: 7, border: `1px solid ${edge}`, background: fill,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, fontSize: FONT, fontWeight: 900, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden' }}>
      <span style={{ color: ink }}>{say(SHEET, kind === 'atk' ? 'sheetDraw.atk' : 'sheetDraw.def')}</span>
      <span style={{ color: COL.text, fontVariantNumeric: 'tabular-nums' }}>{sheetNum(n)}</span>
    </span>
  );
  return (
    <div data-sheet-peer-row={row.style} role="img" aria-label={say(SHEET, 'sheetDraw.peerAria', { weapon, elo: sheetNum(row.elo), atk: sheetNum(row.atk), def: sheetNum(row.def) })}
      style={{ flex: 'none', display: 'flex', flexDirection: short ? 'row' : 'column', gap: 3, minWidth: 0 }}>
      <div data-sheet-peer="elo" data-n={row.elo} style={{ flex: short ? '1 1 0' : 'none', height: 14, display: 'flex', alignItems: 'center', justifyContent: short ? 'flex-start' : 'center', gap: 4, minWidth: 0, fontSize: FONT, fontWeight: 900, whiteSpace: 'nowrap' }}>
        <span style={{ color: COL.accent }}>{say(SHEET, 'sheetDraw.elo')}</span>
        <span style={{ color: COL.text, fontVariantNumeric: 'tabular-nums' }}>{sheetNum(row.elo)}</span>
        <span data-sheet-peer-weapon={row.cat} style={{ color: COL.muted, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{weapon}</span>
      </div>
      <div style={{ flex: short ? '1.4 1 0' : 'none', display: 'flex', gap: 3, minWidth: 0 }}>
        {box('atk', row.atk, ATK_EDGE, ATK_FILL, ATK_INK)}
        {box('def', row.def, DEF_EDGE, DEF_FILL, DEF_INK)}
      </div>
    </div>
  );
};
/* their ten life skills: the one Bro tab's picture tiles, the level on each, read-only (the sheet has levels only) */
const PeerSkills = ({ who, w, h }) => {
  const tiles = lifeTiles(null, who, null);
  let gap = 3, fit = skillTileFit(w, h, tiles.length, gap);
  if (fit.tile < 30) { gap = 2; fit = skillTileFit(w, h, tiles.length, gap); }
  const small = fit.tile < 34;
  const badge = small ? { bottom: 1, right: 1, minWidth: 11, height: 11, padding: '0 2px', fontSize: 9, borderRadius: 5 } : { bottom: 2 };
  return (
    <div data-inspect-life="" data-onebro-cols={fit.cols} style={{ height: '100%', display: 'grid', gridTemplateColumns: `repeat(${fit.cols}, ${fit.tile}px)`, gridAutoRows: `${fit.tile}px`, gap, justifyContent: 'center', alignContent: 'center' }}>
      {tiles.map((t) => (
        <div key={t.key} role="img" data-inspect-skill={t.key} data-life-lv={t.level == null ? '' : t.level} title={t.name}
          aria-label={say(SHEET, 'sheetDraw.skillAria', { name: t.name, n: t.level == null ? '-' : t.level })}
          style={{ position: 'relative', width: fit.tile, height: fit.tile, boxSizing: 'border-box', borderRadius: 6, border: `1px solid ${TILE_EDGE}`, background: COL.tile, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src={t.art} alt="" draggable={false} style={{ flex: 'none', width: '130%', height: '130%', objectFit: 'contain', pointerEvents: 'none' }} />
          <span className="bt-item-qty" style={badge}>{t.level == null ? '-' : t.level}</span>
        </div>
      ))}
    </div>
  );
};
/* the band's own redraw when a sheet arrives (subscribeSheet: a change, never a clock) */
function useSheetTick() {
  const [, tick] = React.useReducer((n) => (n + 1) % 1000000, 0);
  React.useEffect(() => subscribeSheet(() => tick()), []);
}

/**
 * `g` the Gear tab's geometry: { wide, short, sideW, sideH, broW, broH, t, gg, pp, padX, rg, cols, panel }.
 */
export function DashInspect({ g, S }) {
  const st = dashInspectBus.state;
  const view = dashInspectBus.view;
  /* v2.3.6933: ask ONCE an open (a new player shown); the tab is Info at each */
  useSheetTick();
  const [tab, setTab] = React.useState('info');
  const shownId = st.id == null || !view || !view.ip ? null : st.id;
  React.useEffect(() => {
    setTab('info');
    if (shownId != null) { try { askSheet(S, String(shownId)); } catch (e) { /* the panels stay as they are */ } }
  }, [shownId]);
  if (st.id == null || !view || !view.ip) return null;
  const sp = peerSheetFor(sheetPeer(), st.id);   /* null: a refusal, no cap, no answer yet: today's panels */
  const prow = peerRow(sp, st.id);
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
      {peerWeaponLevels(sheetCombat(sp) || profile.combat).map((w0) => ({ ...w0, label: (BRO_WEAPONS.find((x) => x.cat === w0.cat) || {}).label || w0.cat })).map((w) => (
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
  const sgrid = sp ? sheetGearGrid(sp.worn) : null;   /* v2.3.6933: all nine, from their sheet */
  const openPiece = sgrid && st.item ? (sgrid.find((c) => c.cell === st.item) || {}).piece || null : null;
  const openRow = !sgrid && st.item ? (grid.find((c) => c.cell === st.item) || {}).row : null;
  const who = sp ? sheetLifeWho(sp) : null;
  const tabOn = !!who && tab === 'skills';
  const tabsH = who ? (short ? 16 : 18) : 0;
  let inner;
  if (openPiece) {
    inner = <SheetItemCard cell={st.item} piece={openPiece} short={short} />;
  } else if (openRow) {
    inner = <ItemCard profile={profile} row={openRow} short={short} />;
  } else if (tabOn) {
    inner = <PeerSkills who={who} w={cw} h={Math.max(20, ch - tabsH - 3)} />;
  } else if (short && prow) {
    /* v2.3.6933: sideways, their ELO | ATK | DEF in the facts' place under the name */
    const fw = Math.max(28, Math.round((ch - tabsH) * 0.52) + 4);
    inner = (
      <div style={{ display: 'flex', gap: 6, height: '100%', alignItems: 'stretch' }}>
        <PeerFigure o={o} bw={fw} bh={Math.max(24, ch - tabsH - 3)} />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>{nameLine}<PeerSheetRow row={prow} short /></div>
      </div>
    );
  } else if (prow) {
    /* v2.3.6933: upright, the name, their ELO and ATK | DEF, the bro (the small facts give way to the numbers:
       "..." still has them) */
    const nh = 16, rh = 14 + 18 + 3;
    inner = (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {nameLine}
        <PeerSheetRow row={prow} />
        <PeerFigure o={o} bw={cw} bh={Math.max(24, ch - tabsH - nh - rh - 9)} />
      </div>
    );
  } else if (short) {
    const fw = Math.max(28, Math.round((ch - tabsH) * 0.52) + 4);
    inner = (
      <div style={{ display: 'flex', gap: 6, height: '100%', alignItems: 'stretch' }}>
        <PeerFigure o={o} bw={fw} bh={Math.max(24, ch - tabsH)} />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>{nameLine}{factLine}</div>
      </div>
    );
  } else {
    const nh = 16, fh = factLine ? 14 : 0;
    inner = (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {nameLine}
        <PeerFigure o={o} bw={cw} bh={Math.max(24, ch - tabsH - nh - fh - 6)} />
        {factLine}
      </div>
    );
  }
  const mid = (
    <div data-inspect-pane="mid" data-gear-pane="bro" data-inspect-view={openRow || openPiece ? 'item' : tabOn ? 'skills' : 'bro'} data-inspect-sheet={sp ? (prow ? prow.style : 'none') : ''} role="region" aria-label={say(SAY, 'dashInspect.region', { name })}
      style={panel({ width: broW, height: broH, flex: 'none', padding: cardPad, border: `1px solid ${COL.edgeWarm}`, background: COL.wellDeep })}>
      {openRow || openPiece ? (
        <button type="button" data-inspect-item-close="" data-esc="" aria-label={say(SAY, 'dashInspect.closeItem')}
          onClick={stop(() => dashInspectBus.go({ itemBack: 1 }))}
          style={{ ...btn, position: 'absolute', top: 2, right: 2, zIndex: 3, width: 28, height: 28, padding: 0, fontSize: 15 }}>{'✕'}</button>
      ) : null}
      {who && !openPiece ? (
        <div role="tablist" data-inspect-tabs="" style={{ flex: 'none', display: 'flex', gap: 3, height: tabsH }}>
          {['info', 'skills'].map((id) => {
            const on = (id === 'skills') === tabOn;
            return (
              <button key={id} type="button" role="tab" aria-selected={on} data-inspect-tab={id}
                onClick={stop(() => setTab(id))}
                style={{ ...btn, flex: 1, height: tabsH, borderRadius: '7px 7px 0 0', border: `1px solid ${on ? COL.edgeWarm : COL.border}`, borderBottomColor: on ? 'transparent' : COL.border,
                  background: on ? COL.wellSoft : 'transparent', color: on ? COL.accent : COL.muted, lineHeight: 1 }}>
                {say(SHEET, id === 'skills' ? 'sheetDraw.skills' : 'sheetDraw.info')}
              </button>
            );
          })}
        </div>
      ) : null}
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: short ? '0 1px' : '1px 2px 0' }}>{inner}</div>
    </div>
  );

  /* ═══ RIGHT: Equipped, their pieces at their cells ═══ */
  const right = (
    <div data-inspect-pane="right" style={panel({ width: sideW, height: sideH, flex: 'none', padding: `${pp}px ${pp + padX}px`, alignItems: 'center', justifyContent: short ? 'center' : 'flex-start' })}>
      {!short ? <div style={{ height: 20, flex: 'none', display: 'flex', alignItems: 'center', fontSize: 11.5, fontWeight: 800, color: COL.text }}>{say(SAY, 'dashInspect.equipped')}</div> : null}
      <div data-inspect-grid="" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${t}px)`, gridAutoRows: `${t}px`, gap: gg }}>
        {(sgrid ? sgrid.map(({ cell, piece }) => {
          /* v2.3.6933: all nine from their sheet; an empty cell plain, as before */
          const look = sheetPieceLook(cell, piece);
          return { cell, row: look ? { slot: cell, iconSrc: look.icon, name: look.name } : null };
        }) : grid).map(({ cell, row }) => {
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
