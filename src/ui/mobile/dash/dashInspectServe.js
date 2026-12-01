/* ═══ v2.3.6926: THE POP-UP SERVES THE BAND (card OG part 5; `?dashinspect=0` today's pop-up) ═══
 *
 * InspectPlayerPanel stays the ONE place a player's Trade, Party, Duel and
 * Add friend live (each exactly as the pop-up does it and refuses it).  With
 * the dashboard's way on it draws nothing over the world: this hook hands the
 * band (dash/DashInspect.jsx, through src/game/dashInspect.js's store) what
 * it shows and a ref to the pop-up's own handlers, kept current each draw.
 * It opens the band on Bro if it was folded or on another page, and ends the
 * view when the band is folded (Close) or another page opens (a tab, a
 * quest card...); the nav row's own taps end it too (NavRail.jsx). */
import { dashInspectBus } from '@/game/dashInspect.js';
import { dashboardPanelBus } from '../dashboardPanelBus.js';
import { dashMinBus } from '../dashMinBus.js';
import { playIsLandscape } from '../playViewport.js';

/** The band on Bro (the nav row's own Bro tap, NavRail.jsx v2.3.2158 / v2.3.3897). */
export function openBandOnBro() {
  try {
    dashMinBus.set(false);
    if (playIsLandscape()) dashboardPanelBus.open('dashboard');
    else dashboardPanelBus.toBar();
  } catch (e) { /* no band: the view waits for it */ }
}

/** A nav row tap (NavRail.jsx): the view ends before the tab does its own. */
export function leaveDashInspect() {
  if (dashInspectBus.state.id != null) dashInspectBus.go({ leave: 1 });
}

/**
 * `on`        the band shows this player (not your own card, the switch on);
 * `view`      { ip, rel: { friend, party }, partyCap } (drawn by the band);
 * `handlers`  the pop-up's own: party, trade, duel, friend, more, close.
 * `key`       what changes the band's drawing (the id, the two relations).
 */
export function useDashInspectServe(React, on, view, handlers, key) {
  const ref = React.useRef(handlers);
  ref.current = handlers;
  const id = on && view && view.ip ? String(view.ip.id) : null;
  React.useEffect(() => {
    if (!id) return undefined;
    openBandOnBro();
    return undefined;
  }, [id]);
  React.useEffect(() => {
    if (!on) return undefined;
    dashInspectBus.serve(view, ref);
    return undefined;
  }, [on, key]);
  React.useEffect(() => {
    if (!on) return undefined;
    const offMin = dashMinBus.subscribe((min) => { if (min) leaveDashInspect(); });
    const offPage = dashboardPanelBus.subscribe(() => {
      try {
        const st = dashboardPanelBus.state;
        if (st && st.mode === 'expanded' && dashboardPanelBus.root() !== 'dashboard') leaveDashInspect();
      } catch (e) { /* the band went */ }
    });
    return () => { offMin(); offPage(); dashInspectBus.unserve(ref); };
  }, [on]);
}
