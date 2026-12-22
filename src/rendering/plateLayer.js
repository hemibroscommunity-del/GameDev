/* ═══ v2.3.4989: OTHER PLAYERS' NAME PLATES, DRAWN AFTER THE FIGURES (?platelayer=1) ═══
 *
 * Measured first (docs/specs/crowd-lanes.md "Name plates in a layer of their
 * own"): 50 players walking on the phone's screen, mp-crowdbots counting the
 * GL calls a frame, with every other player's name plate drawn as now and
 * then not drawn at all (BT_CROWD_HIDE=plates):
 *
 *   draw calls       205 -> 102
 *   program changes  187 -> 84
 *   texture binds    768 -> 499
 *
 * A plate (its box, a Graphics, and its text) is the last part of each
 * player's display, so the chip draws figure, plate, figure, plate...: every
 * plate breaks the figures' batch, and each of those breaks is a draw and,
 * mostly, a change of program, the dearest thing a phone's frame does.
 *
 * Here the plates are drawn AFTER the figures, all together, with Pixi's
 * RenderLayer: a plate stays where it is in the scene (its display's
 * `_uiLayer`, which every system places as before -- the build's counter-scale,
 * emoteFx's plate held still, the HP bar, the skull, the party badge) and is
 * only drawn at the layer's place in the order.  One RenderLayer at the end
 * of each of the two sorted world layers (`entities`, `gatherNodesFront`), so
 * a plate is always drawn by the layer of the render group its figure is in
 * (a change inside the plate marks that group); the depth pass leaves them
 * alone and sorts them last (depthSort.js `_depthLast`).
 *
 * What a player sees change: in its own layer, a plate is now over every
 * figure and prop there, never behind a figure standing in front of its
 * owner.  The players south of you (the front layer) keep theirs over them.
 * Off unless `?platelayer=1` until the owner has seen it; v2.3.4990: on for
 * everyone (owner, 2026-11-12: "Turn both switches on by default"),
 * `?platelayer=0` the off-ramp.
 *
 * A player drawn as one picture (peerImpostor.js) keeps its plate IN the
 * picture: not attached here while it is one (an attached plate is skipped by
 * the paint and, its figure not drawn, by the layer too).
 */
import { RenderLayer } from 'pixi.js';

import { crowdSwitchOn } from '../game/onePic.js';
import { pageAddress } from '../game/switches.js';   /* v2.3.5317: the page's one read of its address (card T) */

const _search = pageAddress();

/** The switch: ON (v2.3.4990, owner 2026-11-12: "Turn both switches on by
    default"; it was `?platelayer=1` only in v2.3.4989); `?platelayer=0`
    turns it off. */
export function plateLayerFromQuery(search) {
  return crowdSwitchOn(search, 'platelayer');
}

export class PlateLayers {
  constructor(layers) {
    this.on = plateLayerFromQuery(_search);
    this.rl = new Map();   /* world layer -> its plates' RenderLayer */
    this._stamp = 0;
    if (!this.on || !layers) return;
    for (const name of ['entities', 'gatherNodesFront']) {
      const L = layers[name];
      if (!L) continue;
      const r = new RenderLayer();
      r.label = 'plates_' + name;
      r._depthLast = true;
      L.addChild(r);
      this.rl.set(L, r);
      if (name === 'gatherNodesFront') this.front = r;
    }
    if (typeof window !== 'undefined') {
      window.__btPlateLayer = () => {
        let attached = 0;
        for (const r of this.rl.values()) attached += r.renderLayerChildren ? r.renderLayerChildren.length : 0;
        return { on: this.on, layers: this.rl.size, attached };
      };
      /* QA: the same scene both ways (mp-platelayer: a plate drawn by the
         layer and drawn in place are the same picture) */
      window.__btPlateLayerSet = (on) => {
        if (!on) {
          for (const r of this.rl.values()) {
            const kids = (r.renderLayerChildren || []).slice();
            for (const k of kids) this._place(k, null);
          }
          this.on = false;
        } else this.on = this.rl.size > 0;
        return this.on;
      };
    }
  }

  _place(ui, want, stamp) {
    if (want) ui._plateStamp = stamp;
    const was = ui.parentRenderLayer || null;
    if (was === want) return;
    if (was) was.detach(ui);
    if (want) want.attach(ui);
    /* Moving a local pill to the front changes two render groups.
       Pixi invalidates the destination layer, but the original batch
       can still draw the previous name until the next depth sort. */
    const home = ui.renderGroup || ui.parentRenderGroup;
    if (home && home !== (want || was).parentRenderGroup) home.structureDidChange = true;
  }

  /** After the depth pass (every figure in its final layer this frame):
      each other player's plate attached to the plates of the layer its
      figure is in, or to none (a picture, or a layer with no plates: the
      gesture layer a miner or angler is drawn in). */
  update(displays, isPicture, npcs, crossingPlate) {
    if (!this.on || !displays) return;
    const stamp = ++this._stamp;
    for (const d of displays.values()) {
      if (!d || d.destroyed) continue;
      const ui = d._uiLayer;
      if (!ui || ui.destroyed) continue;
      const want = (isPicture && isPicture(d)) ? null : (this.rl.get(d.parent) || null);
      this._place(ui, want, stamp);
    }
    /* v2.3.7128: Draw names after any counter in front of its keeper,
       leaving the figures, tap targets and player depth alone. */
    if (npcs) for (const d of npcs.values()) {
      if (!d?._stall || d.destroyed || d._stall.y <= d.y || !d._namePill || d._namePill.destroyed) continue;
      this._place(d._namePill, this.rl.get(d.parent) || null, stamp);
    }
    /* v2.3.7177: a rope should cover a boot but never cross the name
       below it. The usual sweep detaches the local pill on leaving. */
    if (crossingPlate && !crossingPlate.destroyed && this.front) this._place(crossingPlate, this.front, stamp);
    /* v2.3.4990 (on for everyone): a plate whose display left the players'
       list, or the scene, without being destroyed with its children (which
       detaches it: Pixi's removeChildren) is let go here, never drawn by a
       layer at the place it last stood (Pixi draws an attached piece by its
       last transform, and only warns when it has no parent at all) */
    for (const r of this.rl.values()) {
      const kids = r.renderLayerChildren;
      for (let i = kids.length - 1; i >= 0; i--) {
        const k = kids[i];
        if (k.destroyed) r.detach(k);
        else if (k._plateStamp !== stamp) this._place(k, null);
      }
    }
  }
}
