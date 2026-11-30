/* ═══ v2.3.6921: THE HUD, THE NAME AND THE BARS UNDER IT (card OG, PR 2; `?hudbelow=0` the HUD as it was) ═══
 *
 * The owner, 2026-11-29, shown the former dashboard: "Keep hud but ... Move
 * stat resource bars below hud. Move player name below hud. Instead of to
 * right of it. Move weapon xp bar somewhere else."
 *
 * CharacterHud.jsx draws this in place of HudArt.jsx under the former look
 * (src/game/ogHud.js hudBelowLive): the owner's face ring and the combat
 * level's badge as HudArt draws them (the same pictures, the same places),
 * and under them, at the same left, the name (one line) and the three bars
 * of the Gear card (HP, MP, EN: its numbers and its order, ogHud.js
 * ogVitals).  The weapon's bar is not here: its XP shows in the top bar's
 * middle while you earn (ZoneHeader.jsx, game/ogHud.js (d)).
 *
 * ONE BUTTON: the face (and the name and bars under it) opens Bro, as the
 * face did.  It acts on `click` only and stops the press, so a tap never
 * walks the bro and a computer's click never swings.
 *
 * NOTHING IS MEASURED: every place is the module's number times the group's
 * scale (ogHudScale: the face as big as HudArt's would be; sideways as tall as
 * the room over the stick allows), read from kept sizes only.  The bars are
 * drawn again only when what they show changes (ogVitalsKey: a memo), their
 * fills a transform, never animated (TRAPS section 42).
 */
import React, { useEffect } from 'react';
import { HUD_ART, hudArtUrl } from '@/game/hudArt.js';
import { OG_HUD, OG_HUD_H, ogBarTop, ogHudScale, ogHudStack, ogPartyLeft, ogVitals, ogVitalsKey } from '@/game/ogHud.js';
import { portraitSrc } from '@/ui/mobile/sheet/portraitStore.js';
import { VITAL_ICONS, VITAL_LABEL, VITAL_FILL } from '@/ui/mobile/sheet/VitalBar.jsx';
import { toDisplayHp } from '@/data/gameSystems.js';
import { dashboardPanelBus } from '@/ui/mobile/dashboardPanelBus.js';
import { SAY } from '@/data/say/charHud.js';
import { say } from '@/game/say.js';
import { bigHudOn } from '@/game/bigHud.js';
import { usePadWidth } from '@/ui/panels/padSpot.js';
import { canvasCssW, canvasCssH } from '@/game/renderRes.js';
import { playVw, winVh } from '@/ui/mobile/playViewport.js';
import { fineInput } from '@/game/deviceProfile.js';
import './hudArt.css';

const L = HUD_ART;
const px = (n, k) => Math.round(n * k * 100) / 100 + 'px';

/* the scale: the face as HudArt's (bigHud.js), sideways the room over the stick for THIS group */
function scaleNow() {
  const short = winVh() <= 480;   /* hudArt.css's own media query, max-height 480 */
  const big = bigHudOn() && !fineInput() ? (() => {
    const col = playVw();
    const cw = canvasCssW();
    const worldW = cw > 0 && cw < col ? cw : col;
    return ogHudScale({ worldW, worldL: Math.max(0, (col - worldW) / 2), short, worldH: canvasCssH(), on: true });
  })() : null;
  return { k: big ? big.k : (short ? 0.92 : 1), big: !!big, short };
}

/* QA only: what the HUD shows and where, for mp-oghud */
let _seen = null;
function publish(o) {
  _seen = o;
  try { if (typeof window !== 'undefined') window.__btOgHud = () => (_seen ? { ..._seen, vitals: _seen.vitals ? _seen.vitals.map((b) => ({ ...b })) : null } : null); } catch (e) { /* QA only */ }
}

/* one bar: its trough, its fill (a transform), its picture, its letters, its numbers */
const Bar = React.memo(function Bar({ kind, cur, max, frac, top, k }) {
  const h = Math.max(9, Math.round(OG_HUD.BAR_H * k));
  return (
    <span className="bt-ogbar" data-oghud-vital={kind} data-vital-cur={cur} data-vital-max={max}
      style={{ top: px(top, k), width: px(OG_HUD.W, k), height: h + 'px', borderRadius: h / 2 + 'px' }}>
      <span className="bt-ogbar__fill" style={{ background: VITAL_FILL[kind], transform: 'scaleX(' + frac + ')', borderRadius: h / 2 + 'px' }} />
      <span className="bt-ogbar__in" style={{ fontSize: Math.max(8, Math.round(9 * k * 10) / 10) + 'px', padding: '0 ' + Math.round(5 * k) + 'px 0 ' + Math.round(2 * k) + 'px' }}>
        <img src={VITAL_ICONS[kind]} alt="" draggable={false} style={{ width: h - 1, height: h - 1 }} />
        <span className="bt-ogbar__word">{VITAL_LABEL[kind]}</span>
        <span className="bt-ogbar__gap" />
        <span className="bt-ogbar__num">{cur}/{max}</span>
      </span>
    </span>
  );
});

const Bars = React.memo(function Bars({ vitals, k }) {
  if (!vitals) return null;
  return vitals.map((b, i) => <Bar key={b.kind} kind={b.kind} cur={b.cur} max={b.max} frac={b.frac} top={ogBarTop(i)} k={k} />);
}, (a, b) => a.k === b.k && a.vkey === b.vkey);

export default function HudBelow({ live, rpg, hud }) {
  useEffect(() => () => {
    _seen = null;
    try { if (typeof window !== 'undefined') delete window.__btOgHud; } catch (e) { /* QA only */ }
  }, []);
  /* redrawn when the world's width moves (a turn, a fold: told, never measured) */
  usePadWidth();
  const sc = scaleNow();
  const k = sc.k;
  const stackPx = ogHudStack(k);
  const partyLeft = sc.short ? ogPartyLeft(k) : null;
  useEffect(() => {
    /* the stack under the HUD (the status chips, the party chip) moves down
       under the bars; sideways the party chip and the status chips stand
       beside (game.css html[data-oghud="1"]): a write, never a read */
    let st = null;
    try { st = document.documentElement.style; } catch (e) { return undefined; }
    try { document.documentElement.setAttribute('data-oghud', '1'); } catch (e) { /* no page */ }
    st.setProperty('--bt-charhud-h', stackPx + 'px');
    if (partyLeft) st.setProperty('--bt-party-left', partyLeft + 'px'); else st.removeProperty('--bt-party-left');
    return () => {
      try { st.removeProperty('--bt-charhud-h'); st.removeProperty('--bt-party-left'); document.documentElement.removeAttribute('data-oghud'); } catch (e) { /* no page */ }
    };
  }, [stackPx, partyLeft]);

  const vitals = ogVitals(rpg, toDisplayHp);
  const vkey = ogVitalsKey(vitals);
  publish({ k, big: sc.big, w: Math.round(OG_HUD.W * k * 100) / 100, h: Math.round(OG_HUD_H * k * 100) / 100, stack: stackPx, partyLeft, name: hud.name, level: hud.ready ? hud.level : null, vitals });

  const openBro = (e) => {
    e.stopPropagation();
    try { dashboardPanelBus.open('hero'); } catch (e2) { /* the dashboard not mounted yet */ }
  };
  const stop = (e) => e.stopPropagation();
  const box = (x, y, w, h) => ({ left: px(x, k), top: px(y, k), width: px(w, k), height: px(h, k) });

  return (
    <div
      className={'bt-hudart bt-hudart--below' + (hud.ready ? '' : ' is-waiting')}
      style={{ '--ha-k': String(k), width: px(OG_HUD.W, k), height: px(OG_HUD_H, k) }}
      data-charhud-box="1"
      data-oghud="1"
      data-charhud-level={hud.ready ? hud.level : ''}
      role="button"
      title={say(SAY, 'charHud.open')}
      aria-label={say(SAY, 'charHud.aria', { name: hud.name, n: hud.ready ? hud.level : '' })}
      onPointerDown={stop}
      onMouseDown={stop}
      onClick={openBro}
    >
      <span className="bt-hudart__face" style={box(0, 0, L.face.size, L.h)} data-hudart-face="1">
        <span className="bt-hudart__disc" style={box((L.face.size - L.face.img) / 2, (L.face.size - L.face.img) / 2, L.face.img, L.face.img)}>
          <img src={portraitSrc(live)} alt="" draggable={false} />
        </span>
        <img className="bt-hudart__pic" style={box(0, 0, L.face.size, L.face.size)} src={hudArtUrl('face-ring')} alt="" draggable={false} />
        <span className="bt-hudart__badge" style={box(L.badge.x, L.badge.y, L.badge.w, L.badge.h)} data-hudart-badge="1"
          aria-label={hud.ready ? say(SAY, 'charHud.artLevel', { n: hud.level }) : undefined}>
          <img className="bt-hudart__pic" src={hudArtUrl('badge')} alt="" draggable={false} />
          <span className={'bt-hudart__num' + (hud.ready && hud.level >= 100 ? ' is-long' : '')} data-charhud-lv="1">{hud.ready ? hud.level : ''}</span>
        </span>
      </span>
      <span className="bt-hudart__name bt-ogname" data-charhud-name="1"
        style={{ ...box(0, OG_HUD.NAME_Y, OG_HUD.W, OG_HUD.NAME_H), fontSize: px(OG_HUD.NAME_SIZE, k), lineHeight: px(OG_HUD.NAME_H, k) }}>{hud.name}</span>
      <Bars vitals={vitals} vkey={vkey} k={k} />
    </div>
  );
}
