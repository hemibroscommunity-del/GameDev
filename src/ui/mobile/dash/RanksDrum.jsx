/* ═══ v2.3.6940: THE RANKS DRUM, THE OWNER'S WIREFRAME v9.8 (card OG part 20) ═══
 *
 * The owner, about 01:15 UTC 2026-12-02, with the wireframe "BroTown · v9.8
 * (Ranks Tap-to-Zoom Directory)" (docs/design/owner-2026-12-02-ranks/
 * WIREFRAME-v9.8.html): "Build high score mockup like this".  Under the former
 * look (the default) the Ranks tab is two views in the dashboard's height, and
 * nothing scrolls upright:
 *
 *   A  three columns (28% | 46% | 26%):
 *      LEFT    a drum of boards you drag (CSS transforms only; the drag
 *              writes the list's transform straight to its element, no
 *              React state a frame; flat rows since v2.3.6944) that settles
 *              one board on the gold crest;
 *              the group heads (CORE, FUN, STATS, SKILLS) and "⊞" open B;
 *      CENTRE  the board's head line, EXACTLY five rows (rank, name, value; the
 *              top three a medal dot; yours green, framed in gold) and the
 *              pager "‹ n/N ›" over the fifty rows the page fetches;
 *      RIGHT   YOUR RANK: your place, your score, the cue ("+12 to #6", "#1
 *              Leader!") and "Tap to Find" (your page) / "Tap for Top 5".
 *   B  the directory: every board a chip in its group's box; a tap jumps to
 *      it on the wheel, page 1, the crest pulsing.
 *
 * The rows are the page's own (RankStandings.jsx useSource: the same
 * /api/leaderboard/top through act(), and the spin's, the flip's and the
 * fish's asks; nothing new is asked).  A row's tap opens that player's sheet
 * (CharacterPage.jsx, from the row only: ranksPage.js ranksOpens) in this tab,
 * "‹ Ranks" back to the same board and page; your own row says "That's you!".
 * The rules are src/game/ranksDrum.js, the words src/data/say/ranksDrum.js.
 * Sideways the band is short: the tab keeps its least height and scrolls
 * inside (useRoom's ResizeObserver; nothing here measures the page).
 * `?ranksdrum=0` keeps today's page (RanksPage.jsx; LeaderboardPanel.jsx). */
import React, { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COL, panelStyle } from './common.js';
import { useSource } from './RankStandings.jsx';
import { CharacterPage, useRoom } from '../sheet/CharacterPage.jsx';
import { youRow, ranksOpens, medalOf } from '@/game/ranksPage.js';
import { drumGroups, drumGroupOf, drumItems, drumSnap, drumPages, drumSlice, drumFind, drumNum, drumCue, drumStart, drumStep, drumUnit, drumWarm } from '@/game/ranksDrum.js';
import { FISH_SPECIES } from '@/data/fishVariants.js';
import { SAY } from '@/data/say/ranksDrum.js';
import { SAY as SAY_LB } from '@/data/say/leaderboard.js';
import { say } from '@/game/say.js';
import { sw } from '@/game/switches.js';
import { portraitSrc } from '../sheet/portraitStore.js';
import { RankPicker, Standings } from './RankTiles.jsx';

const GOLD = '#F2C462';
const GOLD_LIT = '#FFE7A6';
const GOLD_RIM = '#D8AA58';
const MEDAL = { gold: '#F2C462', silver: '#C9D3DA', bronze: '#D08A4E' };
const MINE_TINT = 'rgba(88, 170, 96, 0.22)';
const SHADOW = '0 1px 2px rgba(0,0,0,.75)';

/* v2.3.6944 (card OG part 24): the wheel, flat.  The owner, about 04:09 UTC
   2026-12-02, upright on an iPhone: "The ranks aren't appearing right the
   category Column labels are too small".  Measured on a 390 x 844 phone (the
   drum 104 x 181 px), the 3D barrel drew the chosen board at 10.5 px, Melee
   9.5, Magic 7, Bow 3.7 and Level 0.5 (the turn's foreshortening and the fade
   mask), the heading "CORE" at 7.3, and with the list's first board chosen the
   top half of the column stood empty.  Now each item is a flat 26 px row:
   the chosen board 14.5 px in its gold pill, every other board 13.5 px (93%),
   a heading 11.5 px capitals; the far rows fade by opacity only.  The rows
   sit on whole slots (as many as the drum's height holds, its ResizeObserver),
   the crest on the third; at the list's two ends the view stops and the crest
   moves instead, so the column is never half blank; a row the band's edge
   would cut is not drawn.  The wheel is still flicked (the drag writes the
   list's place straight to its element, no React state a frame). */
const ITEM_H = 26;
const PX_SEL = 14.5;
const PX_ROW = 13.5;
const PX_HEAD = 11.5;
const ICON_SEL = 19;
const ICON_ROW = 17;
const FADE = [1, 0.86, 0.72, 0.6, 0.5];
/* the drum's room: how many whole rows, the spare split above and below, the crest's slot */
function drumFit(h, n) {
  const H = h > 0 ? h : 181;
  const k = Math.max(1, Math.floor(H / ITEM_H));
  return { H, k, pad: (H - k * ITEM_H) / 2, c: Math.max(0, Math.floor((k - 1) / 2)), n };
}
/* the list's place for a (float) item f on the crest: centred on the crest's slot, stopped
   at the two ends so no slot stands empty */
function drumTop(fit, f) {
  const lo = -fit.pad;
  const hi = Math.max(lo, fit.n * ITEM_H - fit.H + fit.pad);
  return Math.max(lo, Math.min(hi, f * ITEM_H - fit.c * ITEM_H - fit.pad));
}
const TAP_SLOP = 6;

/* the zoom (180 ms) and the crest's pulse; none where the phone asks for less motion */
const KEYFRAMES = '@keyframes rdZoom{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}'
  + '@keyframes rdPulse{0%{box-shadow:0 0 0 0 rgba(242,196,98,.9)}100%{box-shadow:0 0 0 9px rgba(242,196,98,0)}}'
  + '@media (prefers-reduced-motion: reduce){[data-rd-anim]{animation:none!important}}';

/* the words, each key written out (say.test rule 7) */
function groupWord(g) {
  return g === 'core' ? say(SAY, 'ranksDrum.core') : g === 'fun' ? say(SAY, 'ranksDrum.fun')
    : g === 'stats' ? say(SAY, 'ranksDrum.stats') : say(SAY, 'ranksDrum.skills');
}
function shortWord(b) {
  switch (b && b.id) {
    case 'power': return say(SAY, 'ranksDrum.sOverall');
    case 'melee': return say(SAY, 'ranksDrum.sMelee');
    case 'magic': return say(SAY, 'ranksDrum.sMagic');
    case 'bow': return say(SAY, 'ranksDrum.sBow');
    case 'combat': return say(SAY, 'ranksDrum.sLevel');
    case 'spin': return say(SAY, 'ranksDrum.sSpin');
    case 'kills': return say(SAY, 'ranksDrum.sKills');
    case 'flip': return say(SAY, 'ranksDrum.sFlip');
    case 'fish': return say(SAY, 'ranksDrum.sFish');
    case 'ap': return say(SAY, 'ranksDrum.sAp');
    case 'pts_dmg': return say(SAY, 'ranksDrum.sDamage');
    case 'pts_hp': return say(SAY, 'ranksDrum.sHp');
    case 'pts_def': return say(SAY, 'ranksDrum.sDef');
    case 'pts_mana': return say(SAY, 'ranksDrum.sMp');
    case 'pts_stam': return say(SAY, 'ranksDrum.sStam');
    case 'pts_dodge': return say(SAY, 'ranksDrum.sDodge');
    case 'pts_move': return say(SAY, 'ranksDrum.sMove');
    case 'pts_eres': return say(SAY, 'ranksDrum.sResist');
    case 'mining': return say(SAY, 'ranksDrum.sMining');
    case 'woodcutting': return say(SAY, 'ranksDrum.sWood');
    case 'fishing': return say(SAY, 'ranksDrum.sFishing');
    case 'farming': return say(SAY, 'ranksDrum.sFarming');
    case 'cooking': return say(SAY, 'ranksDrum.sCooking');
    case 'blacksmithing': return say(SAY, 'ranksDrum.sSmith');
    case 'woodworking': return say(SAY, 'ranksDrum.sWoodwork');
    case 'gemCutting': return say(SAY, 'ranksDrum.sGems');
    case 'trapping': return say(SAY, 'ranksDrum.sTrap');
    case 'enchanting': return say(SAY, 'ranksDrum.sEnchant');
    default: return (b && b.label) || '';
  }
}
/* a value as the wireframe writes it: "Lv 46", "9,850g", the rest as shown */
function shown(unit, v) {
  if (v == null || v === '' || v === '-') return v == null ? '' : v;
  if (unit === 'lv') return say(SAY, 'ranksDrum.lv', { n: v });
  if (unit === 'gold') return say(SAY, 'ranksDrum.gold', { n: v });
  return v;
}

/* ── LEFT: the drum ── */
function Drum({ items, sel, onPick, onDir, Icon, pulse }) {
  const rotor = useRef(null);
  const crest = useRef(null);
  const drag = useRef(null);
  const wheelAt = useRef(0);
  const [box, room] = useRoom();
  const fit = drumFit(room.h, items.length);
  const fitRef = useRef(fit);
  fitRef.current = fit;
  /* the list placed so item `f` (a float index) is on the crest: written to the elements,
     never to state.  A row the drum's edge would cut is hidden, and the far rows fade
     (a plain write to each item's style: no read of the page) */
  const turn = (f, anim) => {
    const el = rotor.current;
    if (!el) return;
    const F = fitRef.current;
    const top = drumTop(F, f);
    const tr = anim ? 'transform 180ms ease-out' : 'none';
    el.style.transition = tr;
    el.style.transform = `translateY(${-top}px)`;
    const kids = el.children;
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      const at = k.getAttribute('data-drum-i');
      if (at == null) continue;
      const y = Number(at) * ITEM_H - top;
      const whole = y >= -0.5 && y + ITEM_H <= F.H + 0.5;
      k.style.visibility = whole ? 'visible' : 'hidden';
      k.style.opacity = String(FADE[Math.min(FADE.length - 1, Math.round(Math.abs(Number(at) - f)))]);
    }
    const c = crest.current;
    if (c) { c.style.transition = tr; c.style.transform = `translateY(${f * ITEM_H}px)`; }
  };
  useLayoutEffect(() => { turn(sel, true); }, [sel, fit.H, items.length]);
  const settle = (k) => {
    const it = items[k];
    turn(k, true);
    if (it && !it.head && k !== sel) onPick(it.id);
  };
  const down = (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-drum-i]') : null;
    drag.current = { y: e.clientY, from: sel, at: sel, moved: false, item: t ? Number(t.getAttribute('data-drum-i')) : -1, id: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_e) { /* an old browser: the moves still come while over it */ }
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dy) < TAP_SLOP) return;
    d.moved = true;
    d.at = d.from - dy / ITEM_H;
    turn(Math.max(-0.6, Math.min(items.length - 0.4, d.at)), false);
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      const it = items[d.item];
      if (!it) return;
      if (it.head) { onDir(); return; }
      settle(d.item);
      return;
    }
    const k = drumSnap(items, d.at, d.at >= d.from ? 1 : -1);
    if (k >= 0) settle(k);
    else turn(sel, true);
  };
  const cancel = () => { drag.current = null; turn(sel, true); };
  /* a mouse's wheel on a computer: one board a notch (React's wheel is passive: nothing else scrolls here) */
  const onWheel = (e) => {
    const now = Date.now();
    if (now - wheelAt.current < 140 || !e.deltaY) return;
    wheelAt.current = now;
    const d = e.deltaY > 0 ? 1 : -1;
    const k = drumSnap(items, sel + d, d);
    if (k >= 0 && k !== sel) settle(k);
  };
  const top0 = drumTop(fit, sel);
  return (
    <div ref={box} data-drum="" role="listbox" aria-label={say(SAY, 'ranksDrum.wheelAria')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onWheel={onWheel}
      style={{
        position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', cursor: 'grab',
        /* the drag is this box's own: the page must not pan or zoom under it */
        touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none',
      }}>
      <div ref={rotor} data-drum-rotor="" style={{
        position: 'absolute', left: 0, right: 0, top: 0, height: items.length * ITEM_H,
        transform: `translateY(${-top0}px)`,
      }}>
        {/* the crest: the gold pill the chosen board sits in; it rides the list, so at the
            list's ends (where the view stops) it moves to the chosen board */}
        <div ref={crest} key={'crest' + pulse} data-drum-crest="" data-rd-anim="" aria-hidden="true" style={{
          position: 'absolute', left: 1, right: 1, top: 0, height: ITEM_H, borderRadius: 7, boxSizing: 'border-box',
          border: `1.5px solid ${GOLD_RIM}`, background: 'rgba(216,170,88,.16)', pointerEvents: 'none',
          transform: `translateY(${sel * ITEM_H}px)`,
          animation: pulse ? 'rdPulse 520ms ease-out 2' : 'none',
        }} />
        {items.map((it, i) => {
          const y = i * ITEM_H - top0;
          const on = i === sel;
          return (
            <div key={it.head ? 'h:' + it.head : it.id} data-drum-i={i} data-drum-head={it.head || undefined} data-drum-board={it.id || undefined}
              role={it.head ? 'presentation' : 'option'} aria-selected={it.head ? undefined : on}
              style={{
                position: 'absolute', left: 0, right: 0, top: i * ITEM_H, height: ITEM_H, display: 'flex', alignItems: 'center', gap: 5,
                padding: it.head ? '0 24px 0 6px' : '0 5px', boxSizing: 'border-box',
                visibility: y >= -0.5 && y + ITEM_H <= fit.H + 0.5 ? 'visible' : 'hidden',
                opacity: FADE[Math.min(FADE.length - 1, Math.abs(i - sel))],
                color: it.head ? GOLD_RIM : on ? GOLD_LIT : COL.text, textShadow: SHADOW,
                fontSize: it.head ? PX_HEAD : on ? PX_SEL : PX_ROW, fontWeight: it.head ? 900 : 800, letterSpacing: it.head ? '.1em' : 0,
                textTransform: it.head ? 'uppercase' : 'none', whiteSpace: 'nowrap', overflow: 'hidden',
              }}>
              {it.head ? <span data-drum-word="" style={{ flex: 1, borderBottom: `1px solid ${COL.divider}`, lineHeight: '16px' }}>{groupWord(it.head)}</span> : (
                <>
                  <Icon icon={it.b && it.b.icon} art={it.b && it.b.art} px={on ? ICON_SEL : ICON_ROW} dim={!on} />
                  <span data-drum-word="" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortWord(it.b)}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── CENTRE: one row ── */
function Row({ rank, row, value, mine, onTap }) {
  const gone = !!(row && row.gone);
  const name = (row && (row.name || row.id || row.pid)) || say(SAY_LB, 'leaderboard.unnamed');
  const medal = gone ? null : medalOf(rank);
  return (
    <button type="button" data-drum-row={rank} data-drum-mine={mine ? '1' : undefined} data-drum-gone={gone ? '1' : undefined}
      disabled={gone} onClick={onTap}
      aria-label={gone ? say(SAY_LB, 'leaderboard.deletedRow', { name }) : undefined}
      style={{
        position: 'relative', flex: '1 1 0', minHeight: 0, width: '100%', margin: 0, padding: '0 7px 0 0', boxSizing: 'border-box',
        display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', columnGap: 4, alignItems: 'center',
        borderRadius: 6, fontFamily: 'inherit', textAlign: 'left', cursor: gone ? 'default' : 'pointer', touchAction: 'manipulation',
        background: mine ? MINE_TINT : 'rgba(11, 22, 27, 0.45)', border: `1px solid ${mine ? GOLD_RIM : COL.divider}`,
        boxShadow: mine ? `inset 3px 0 0 ${GOLD}` : 'none', overflow: 'hidden',
      }}>
      <span data-drum-rank="" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%',
        fontSize: 10, fontWeight: 900, color: medal ? MEDAL[medal] : COL.text2, textShadow: SHADOW, fontVariantNumeric: 'tabular-nums' }}>
        {medal ? <span aria-hidden="true" style={{ position: 'absolute', width: 17, height: 17, borderRadius: '50%', border: `1.5px solid ${MEDAL[medal]}`, boxSizing: 'border-box', background: 'rgba(0,0,0,.25)' }} /> : null}
        <span style={{ position: 'relative' }}>{rank}</span>
      </span>
      <span data-drum-name="" style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        fontSize: 11.5, fontWeight: 800, color: gone ? COL.muted : COL.text, textShadow: SHADOW }}>{name}</span>
      <span data-drum-value="" style={{ whiteSpace: 'nowrap', fontSize: 11.5, fontWeight: 900, color: gone ? COL.muted : rank <= 3 ? GOLD_LIT : GOLD,
        textShadow: SHADOW, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </button>
  );
}

const pagerBtn = (on) => ({
  flex: 'none', width: 34, height: 23, margin: 0, padding: 0, borderRadius: 6, border: `1px solid ${on ? GOLD_RIM : COL.divider}`,
  background: 'rgba(11,22,27,.6)', color: on ? GOLD_LIT : COL.disabled, fontFamily: 'inherit', fontSize: 14, fontWeight: 900,
  cursor: on ? 'pointer' : 'default', touchAction: 'manipulation', opacity: on ? 1 : 0.5,
});

/* ── one board: the centre and YOUR RANK (keyed by the board: its hooks never change order) ── */
function BoardView({ board, group, parts, getS, page, onPage, onSheet, fishWant, tileRoom, onPick }) {
  const kind = board.kind || null;
  const [fish, setFish] = useState(() => (FISH_SPECIES.some((f) => f.id === fishWant) ? fishWant : (FISH_SPECIES[0] && FISH_SPECIES[0].id) || 'minnow'));
  /* RankStandings' sources read the board's id for the ask and hand the row to the value: the board's own here */
  const own = { useRows: () => parts.useRows(board.id), valueOf: (_b, r) => parts.valueOf(board, r), emptyOf: () => parts.emptyOf(board, false) };
  const src = useSource(kind, own, board.id, kind === 'fish' ? fish : kind ? 'wins' : null, getS);
  const key = kind ? 'pid' : 'id';
  const meId = parts.me.id;
  const unit = drumUnit(board.id);
  const rows = src.rows.slice(0, 50);
  const pages = drumPages(rows.length);
  const sl = drumSlice(rows, page);
  const me = youRow(rows, meId, key);
  const [toast, setToast] = useState(false);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => startTransition(() => setToast(false)), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const tapRow = (r) => {
    const o = ranksOpens({ kind: 'row', row: r, meId, key, board: { label: board.full || board.label, value: shown(unit, src.value(r)) } });
    if (!o) return;
    if (o.id === 'hero') { setToast(true); return; }
    if (o.id === 'broCharacter' && o.who) onSheet(o.who);
  };
  const fishName = (FISH_SPECIES.find((f) => f.id === fish) || {}).name || '';
  const boardWord = board.full || board.label;
  const head = kind === 'fish' ? null
    : unit === 'lv' && board.id !== 'combat' ? say(SAY, 'ranksDrum.headUnit', { group: groupWord(group), board: boardWord, unit: say(SAY, 'ranksDrum.unitLv') })
    : unit === 'gold' ? say(SAY, 'ranksDrum.headUnit', { group: groupWord(group), board: boardWord, unit: say(SAY, 'ranksDrum.unitGold') })
    : say(SAY, 'ranksDrum.head', { group: groupWord(group), board: boardWord });
  const headStyle = { flex: 'none', height: 16, lineHeight: '16px', fontSize: 8.5, fontWeight: 900, letterSpacing: '.1em', textTransform: 'uppercase',
    color: GOLD, textShadow: SHADOW, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const nextFish = () => {
    const i = FISH_SPECIES.findIndex((f) => f.id === fish);
    const n = FISH_SPECIES[(i + 1) % FISH_SPECIES.length];
    if (n) { setFish(n.id); onPage(1); }
  };
  /* YOUR RANK */
  const numOf = (r) => drumNum(src.value(r));
  const cue = drumCue(rows, me.rank, numOf);
  const find = drumFind(sl.page, me.rank);
  const top = me.rank >= 1 && me.rank <= 3;
  const cueWord = !cue ? null : cue.kind === 'leader' ? say(SAY, 'ranksDrum.leader')
    : unit === 'lv' ? say(SAY, 'ranksDrum.gapLv', { n: cue.n.toLocaleString('en-US'), to: cue.to })
    : unit === 'gold' ? say(SAY, 'ranksDrum.gapGold', { n: cue.n.toLocaleString('en-US'), to: cue.to })
    : say(SAY, 'ranksDrum.gap', { n: cue.n.toLocaleString('en-US'), to: cue.to });
  const waiting = src.waiting;
  if (tileRoom) {
    return <Standings room={tileRoom} board={board} groupLabel={group ? groupWord(group) : null} Icon={parts.Icon}
      title={kind === 'fish' ? say(SAY, 'ranksDrum.fishTitle', { fish: fishName })
        : board.id === 'combat' ? say(SAY_LB, 'leaderboard.combatLevelBoard') : boardWord}
      fish={kind === 'fish' ? fish : null} nextFish={nextFish}
      page={sl.page} first={sl.first} rows={sl.rows} pages={pages} total={rows.length}
      valueOf={(r) => shown(unit, src.value(r))} me={me} portrait={portraitSrc(getS())}
      find={find} cueWord={cueWord} onPage={onPage} onPick={onPick} tapRow={tapRow} toast={toast}
      empty={waiting ? say(SAY_LB, 'leaderboard.loading') : (src.state || src.empty)} />;
  }
  return (
    <>
      <div data-drum-centre="" style={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
        {kind === 'fish' ? (
          <button type="button" data-drum-fish={fish} aria-label={say(SAY, 'ranksDrum.fishNext')} onClick={nextFish}
            style={{ ...headStyle, margin: 0, padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', touchAction: 'manipulation' }}>
            {say(SAY, 'ranksDrum.head', { group: groupWord(group), board: say(SAY, 'ranksDrum.fishBoard', { fish: fishName }) })}
          </button>
        ) : <div data-drum-head-line="" style={headStyle}>{head}</div>}
        <div data-drum-rows={sl.page} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {rows.length === 0 ? (
            <div data-drum-empty="" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 6px',
              fontSize: 11.5, fontWeight: 700, color: COL.text2 }}>
              {waiting ? say(SAY_LB, 'leaderboard.loading') : (src.state || src.empty)}
            </div>
          ) : [0, 1, 2, 3, 4].map((j) => {
            const r = sl.rows[j];
            if (!r) return <div key={'spare' + j} aria-hidden="true" style={{ flex: '1 1 0', minHeight: 0, borderRadius: 6, border: `1px dashed ${COL.divider}`, opacity: 0.5 }} />;
            const rank = sl.first + j;
            return <Row key={(r[key] || '') + ':' + rank} rank={rank} row={r} value={shown(unit, src.value(r))} mine={!!meId && r[key] === meId} onTap={() => tapRow(r)} />;
          })}
        </div>
        <div data-drum-pager="" style={{ flex: 'none', height: 23, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <button type="button" data-drum-prev="" aria-label={say(SAY, 'ranksDrum.prev')} disabled={sl.page <= 1} onClick={() => onPage(sl.page - 1, pages)} style={pagerBtn(sl.page > 1)}>‹</button>
          <span data-drum-page={sl.page} style={{ fontSize: 10.5, fontWeight: 800, color: COL.text2, fontVariantNumeric: 'tabular-nums' }}>{say(SAY, 'ranksDrum.page', { n: sl.page, of: pages })}</span>
          <button type="button" data-drum-next="" aria-label={say(SAY, 'ranksDrum.next')} disabled={sl.page >= pages} onClick={() => onPage(sl.page + 1, pages)} style={pagerBtn(sl.page < pages)}>›</button>
        </div>
        {toast ? (
          <div data-drum-toast="" role="status" style={{ position: 'absolute', left: 4, right: 4, bottom: 30, padding: '6px 8px', borderRadius: 8,
            background: COL.bgStrong, border: `1px solid ${GOLD_RIM}`, color: GOLD_LIT, fontSize: 11, fontWeight: 800, textAlign: 'center', textShadow: SHADOW }}>
            {say(SAY, 'ranksDrum.thatsYou')}
          </div>
        ) : null}
      </div>
      <button type="button" data-drum-you={me.rank || 0} disabled={!find} onClick={() => { if (find) onPage(find.to, pages); }}
        style={{
          minWidth: 0, minHeight: 0, margin: 0, padding: '6px 4px', boxSizing: 'border-box', borderRadius: 10, fontFamily: 'inherit',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 3, textAlign: 'center',
          border: `1.5px solid ${GOLD_RIM}`, background: 'linear-gradient(180deg, rgba(216,170,88,.16), rgba(11,22,27,.85))',
          cursor: find ? 'pointer' : 'default', touchAction: 'manipulation', overflow: 'hidden',
        }}>
        <span style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: '.12em', textTransform: 'uppercase', color: COL.text2 }}>{say(SAY, 'ranksDrum.yourRank')}</span>
        <span data-drum-you-rank="" style={{ fontSize: 26, lineHeight: '28px', fontWeight: 900, color: top ? GOLD : COL.text, textShadow: SHADOW }}>{me.rank ? '#' + me.rank : '—'}</span>
        {me.rank ? (
          <span data-drum-you-score="" style={{ fontSize: 12, fontWeight: 900, color: GOLD_LIT, textShadow: SHADOW, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {shown(unit, src.value(me.row))}
          </span>
        ) : (
          <span data-drum-you-none="" style={{ fontSize: 10, fontWeight: 700, color: COL.text2, lineHeight: '12px' }}>
            {waiting ? say(SAY_LB, 'leaderboard.loading') : say(SAY_LB, 'leaderboard.notRanked')}
          </span>
        )}
        {cueWord ? (
          <span data-drum-cue={cue.kind} style={{ maxWidth: '100%', padding: '2px 6px', borderRadius: 999, boxSizing: 'border-box', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            fontSize: 9.5, fontWeight: 900, color: cue.kind === 'leader' ? '#1B1405' : GOLD_LIT, background: cue.kind === 'leader' ? GOLD : 'rgba(88,170,96,.3)',
            border: `1px solid ${cue.kind === 'leader' ? GOLD : 'rgba(120,200,120,.55)'}` }}>{cueWord}</span>
        ) : <span />}
        {find ? (
          <span data-drum-find={find.go} style={{ fontSize: 9.5, fontWeight: 800, color: GOLD, textTransform: 'uppercase', letterSpacing: '.04em' }}>
            {find.go === 'top' ? say(SAY, 'ranksDrum.top') : say(SAY, 'ranksDrum.find')}
          </span>
        ) : <span />}
      </button>
    </>
  );
}

/* ── VIEW B: the directory ── */
function Chip({ b, on, warm, Icon, onPick }) {
  return (
    <button type="button" data-dir-chip={b.id} aria-pressed={on} title={b.full || b.label} onClick={() => onPick(b.id)} style={{
      position: 'relative', minWidth: 0, minHeight: 0, margin: 0, padding: '0 3px', boxSizing: 'border-box', borderRadius: 6,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, fontFamily: 'inherit', cursor: 'pointer', touchAction: 'manipulation',
      fontSize: 9, fontWeight: 800, color: on ? GOLD_LIT : COL.text, textShadow: SHADOW, whiteSpace: 'nowrap', overflow: 'hidden',
      background: on ? 'rgba(216,170,88,.28)' : warm === 'warm' ? 'rgba(190,80,60,.20)' : warm === 'cool' ? 'rgba(70,120,190,.20)' : 'rgba(11,22,27,.55)',
      border: `1px solid ${on ? GOLD : COL.divider}`, boxShadow: on ? '0 0 6px rgba(242,196,98,.6)' : 'none',
    }}>
      <Icon icon={b.icon} art={b.art} px={12} />
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortWord(b)}</span>
      {on ? <span data-dir-here="" aria-hidden="true" style={{ position: 'absolute', top: 2, right: 2, width: 4, height: 4, borderRadius: '50%', background: GOLD }} /> : null}
    </button>
  );
}
function Box({ g, byId, cur, cols, Icon, onPick, style }) {
  return (
    <div data-dir-box={g.id} style={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 3, padding: 4, boxSizing: 'border-box',
      borderRadius: 8, border: `1px solid ${COL.border}`, background: 'rgba(11,22,27,.45)', ...style }}>
      <span style={{ flex: 'none', fontSize: 8.5, fontWeight: 900, letterSpacing: '.12em', textTransform: 'uppercase', color: GOLD_RIM }}>
        {say(SAY, 'ranksDrum.boxCount', { group: groupWord(g.id), n: g.boards.length })}
      </span>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: 'minmax(0, 1fr)', gap: 3 }}>
        {g.boards.map((id) => byId(id) ? (
          <Chip key={id} b={byId(id)} on={id === cur} Icon={Icon} onPick={onPick}
            warm={g.id === 'stats' ? (drumWarm(id) ? 'warm' : 'cool') : null} />
        ) : null)}
      </div>
    </div>
  );
}
function Directory({ groups, byId, cur, Icon, onPick, onClose }) {
  const g = (id) => groups.find((x) => x.id === id) || null;
  const core = g('core'), fun = g('fun'), stats = g('stats'), skills = g('skills');
  const curB = byId(cur);
  const rowsOf = (x, cols) => (x ? Math.ceil(x.boards.length / cols) : 0);
  const topRows = Math.max(1, rowsOf(core, 3), rowsOf(fun, 3));
  const lowRows = Math.max(1, rowsOf(stats, 3), rowsOf(skills, 2));
  return (
    <div data-drum-dir="" data-rd-anim="" style={{ position: 'absolute', inset: 0, zIndex: 5, display: 'flex', flexDirection: 'column', gap: 4, padding: 5,
      boxSizing: 'border-box', background: COL.bgStrong, borderRadius: 10, animation: 'rdZoom 180ms ease-out' }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, height: 24 }}>
        <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: '.12em', textTransform: 'uppercase', color: GOLD, textShadow: SHADOW }}>{say(SAY, 'ranksDrum.dirTitle')}</span>
        <span data-dir-here-line="" style={{ flex: 1, minWidth: 0, fontSize: 10, fontWeight: 700, color: COL.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {say(SAY, 'ranksDrum.here', { group: groupWord(drumGroups([cur])[0] ? drumGroups([cur])[0].id : 'fun'), board: curB ? shortWord(curB) : '' })}
        </span>
        <button type="button" data-esc="" data-dir-close="" aria-label={say(SAY, 'ranksDrum.close')} onClick={onClose} style={{
          position: 'relative', flex: 'none', width: 24, height: 24, margin: 0, padding: 0, borderRadius: 6, border: `1px solid ${COL.border}`,
          background: 'transparent', color: COL.text, fontFamily: 'inherit', fontSize: 13, fontWeight: 900, cursor: 'pointer', touchAction: 'manipulation',
        }}>✕<span aria-hidden="true" style={{ position: 'absolute', left: -10, right: -10, top: -10, bottom: -10 }} /></button>
      </div>
      {/* the two rows share the height by their rows of chips (and a head each), so every chip is as tall */}
      <div style={{ flex: `${topRows + 0.8} 1 0`, minHeight: 0, display: 'flex', gap: 4 }}>
        {core ? <Box g={core} byId={byId} cur={cur} cols={Math.min(3, core.boards.length)} Icon={Icon} onPick={onPick} style={{ flex: '55 1 0' }} /> : null}
        {fun ? <Box g={fun} byId={byId} cur={cur} cols={Math.min(3, fun.boards.length)} Icon={Icon} onPick={onPick} style={{ flex: '45 1 0' }} /> : null}
      </div>
      <div style={{ flex: `${lowRows + 0.8} 1 0`, minHeight: 0, display: 'flex', gap: 4 }}>
        {stats ? <Box g={stats} byId={byId} cur={cur} cols={3} Icon={Icon} onPick={onPick} style={{ flex: '56 1 0' }} /> : null}
        {skills ? <Box g={skills} byId={byId} cur={cur} cols={2} Icon={Icon} onPick={onPick} style={{ flex: '44 1 0' }} /> : null}
      </div>
    </div>
  );
}

/** THE TAB.  `boards` today's list's boards ({ id, label, full, icon|art, kind });
 *  `want` the board to open on; `onBoard` told each board opened (LeaderboardPanel
 *  keeps the last); `parts` LeaderboardPanel's (me, Icon, useRows, valueOf, emptyOf);
 *  `getS` the game's state; `fishWant` the weigh-in card's fish. */
export function RanksDrum({ boards, want, onBoard, parts, getS, fishWant }) {
  const ids = boards.map((b) => b.id);
  const sig = ids.join(',');
  const [st, setSt] = useState(() => drumStart(ids, want));
  const step = (ev) => setSt((s) => drumStep(s, ev, ids));
  useEffect(() => { step({ type: 'fit' }); }, [sig]);
  useEffect(() => { if (want && want !== st.board) step({ type: 'board', board: want }); }, [want]);
  useEffect(() => { if (st.board) onBoard(st.board); }, [st.board]);
  const [ref, room] = useRoom();
  const groups = drumGroups(ids);
  const byId = (id) => boards.find((b) => b.id === id) || null;
  const cur = byId(st.board);
  const side = room.short;
  const root = {
    ...panelStyle, position: 'relative', display: 'flex', flexDirection: 'column', padding: 5, boxSizing: 'border-box',
    WebkitMaskImage: 'none', maskImage: 'none',
    ...(side ? { overflowY: 'auto', touchAction: 'pan-y', overscrollBehavior: 'contain' } : { overflow: 'hidden' }),
  };
  if (!cur) return <div ref={ref} data-lb-page="drum" style={root}><div style={{ margin: 'auto', color: COL.text2, fontSize: 12 }}>{say(SAY_LB, 'leaderboard.loading')}</div></div>;
  if (st.view === 'sheet' && st.who) {
    return (
      <div ref={ref} data-lb-page="drum" data-drum-view="sheet" style={root}>
        <style>{KEYFRAMES}</style>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', height: 30 }}>
          <button type="button" data-drum-back="" onClick={() => step({ type: 'back' })} style={{
            height: 28, margin: 0, padding: '0 10px', borderRadius: 8, border: `1px solid ${GOLD_RIM}`, background: 'rgba(11,22,27,.6)',
            color: GOLD_LIT, fontFamily: 'inherit', fontSize: 12, fontWeight: 900, cursor: 'pointer', touchAction: 'manipulation',
          }}>{say(SAY, 'ranksDrum.back')}</button>
        </div>
        <div data-drum-sheet="" style={{ flex: 1, minHeight: side ? 160 : 0, display: 'flex' }}>
          <CharacterPage S={getS()} who={st.who} />
        </div>
      </div>
    );
  }
  /* v2.3.7240: a full-width board. The picker covers it without
     reloading it, so closing the picker keeps the page and fish. */
  if (!sw('ranktiles')) {
    const picking = st.view === 'dir';
    return (
      <div ref={ref} data-lb-page="drum" data-drum-view={st.view} data-drum-open={cur.id}
        data-rank-tiles="" style={{ ...root, padding: 0, minWidth: 0, overflow: 'hidden' }}>
        <div hidden={picking} style={{ position: 'absolute', inset: 0 }}>
          <BoardView key={cur.id} board={cur} group={drumGroupOf(cur.id)} parts={parts} getS={getS} page={st.page} fishWant={fishWant}
            onPage={(to, pages) => step({ type: 'page', to, pages: pages || 10 })}
            onSheet={(who) => step({ type: 'sheet', who })} tileRoom={room} onPick={() => step({ type: 'dir' })} />
        </div>
        {picking ? <RankPicker groups={groups} byId={byId} current={cur.id} group={st.group}
          room={room} Icon={parts.Icon} groupWord={groupWord} shortWord={shortWord} step={step} /> : null}
      </div>
    );
  }
  const items = drumItems(groups).map((it) => (it.id ? { ...it, b: byId(it.id) } : it));
  const sel = Math.max(0, items.findIndex((it) => it.id === st.board));
  const group = (items[sel] && items[sel].group) || 'fun';
  return (
    <div ref={ref} data-lb-page="drum" data-drum-view={st.view} data-drum-open={cur.id} data-drum-side={side ? 1 : 0} style={root}>
      <style>{KEYFRAMES}</style>
      <div style={{ flex: side ? '1 0 auto' : 1, minHeight: side ? 190 : 0, display: 'grid', gridTemplateColumns: '28fr 46fr 26fr', gap: 5 }}>
        <div data-drum-left="" style={{ position: 'relative', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Drum items={items} sel={sel} pulse={st.pulse} Icon={parts.Icon} onPick={(id) => step({ type: 'board', board: id })} onDir={() => step({ type: 'dir' })} />
          <button type="button" data-drum-dir-open="" aria-label={say(SAY, 'ranksDrum.dirOpen')} title={say(SAY, 'ranksDrum.dirOpen')} onClick={() => step({ type: 'dir' })} style={{
            position: 'absolute', top: 0, right: 0, zIndex: 2, width: 20, height: 20, margin: 0, padding: 0, borderRadius: 5, boxSizing: 'border-box',
            border: `1px solid ${GOLD_RIM}`, background: 'rgba(11,22,27,.8)', color: GOLD_LIT, fontFamily: 'inherit', fontSize: 12, lineHeight: '18px',
            cursor: 'pointer', touchAction: 'manipulation',
          }}>⊞<span aria-hidden="true" style={{ position: 'absolute', left: -8, right: -4, top: -4, bottom: -8 }} /></button>
        </div>
        <BoardView key={cur.id} board={cur} group={group} parts={parts} getS={getS} page={st.page} fishWant={fishWant}
          onPage={(to, pages) => step({ type: 'page', to, pages: pages || 10 })} onSheet={(who) => step({ type: 'sheet', who })} />
      </div>
      {st.view === 'dir' ? <Directory groups={groups} byId={byId} cur={cur.id} Icon={parts.Icon}
        onPick={(id) => step({ type: 'board', board: id })} onClose={() => step({ type: 'close' })} /> : null}
    </div>
  );
}
