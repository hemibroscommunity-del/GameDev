/* ═══ THE ATTACK BUTTON'S FACE AT A RESOURCE (v2.3.6952, card OG part 32) ═══
 *
 * The owner, 2026-12-02 (an iPhone): "Fix attack button's contextual resource
 * gathering icon and button depression depending on status of harvested
 * resource. Tree cutting showed depressed button without pushing it yet and
 * switched to sword icon though I was wielding staff".
 *
 * Reproduced on main (mp-gatherbtn, a staff in hand at a tree): walking up,
 * the tree cut down and walking away were right (the staff's face); two were
 * not, both in the controller's art (game.css .bt-rjoy-base[data-pad]):
 *   - at the tree, no thumb on it: any picture that is not a weapon's (the
 *     axe) was drawn on the EMPTY well (socket.png, v2.3.6640: a deliberate
 *     choice for the steel set), a dark pit that reads as a button pressed in;
 *   - from the press to the end of the chop: the picture key is 'none' (the
 *     cue's mini tool is the picture), and padSkin.js PAD_ATTACK_ICONS gives
 *     'none' the SWORD's face, whatever was in hand.
 * The slot in hand stayed 'staff' throughout (the reading's fact 1b).
 *
 * THE RULE, the orchestrator's four rows:
 *   1. a resource in reach, alive, the tool held: the skill's tool picture on
 *      the RAISED face of the weapon in hand, its own glyph capped (game.css
 *      .bt-pad-cap), never pressed until a thumb is on it;
 *   2. the thumb down, cutting: pressed, as any press; while the chop runs the
 *      face stays the weapon in hand's, capped (the cue is the picture);
 *   3. the resource cut down (not alive, or waiting to come back) or out of
 *      reach: the weapon in hand's own face (a staff the staff, a bow the bow);
 *   4. never the sword while a staff or bow is wielded, before, during or after.
 * The node's own state is asked here too (alive, respawnAt): the scan that
 * finds it already skips one that is down, and this holds the face to it
 * whatever finds the node next.
 *
 * `?toolface=0` is the old look for one phone: the empty well and the sword
 * while cutting (`on` false: no data-rtool, no data-rweapon, the old CSS).
 *
 * No imports: node tests it (tools/guards/gather-face.test.mjs).  BroTown's
 * resolver only reads it and stamps what it says, on a change.
 */

/** The controller's face for a slot in hand (padSkin.js PAD_ATTACK_ICONS'
 *  three faces): a bow the bow's, a staff the staff's, else the sword's. */
export const FACE_OF_SLOT = Object.freeze({ melee: 'sword', ranged: 'bow', staff: 'staff' });
export function weaponFaceOf(slot) {
  return Object.prototype.hasOwnProperty.call(FACE_OF_SLOT, slot) ? FACE_OF_SLOT[slot] : 'sword';
}

/** Is a node there to be worked now: alive, and not waiting to come back. */
export function nodeUp(node, now) {
  if (!node || node.alive === false) return false;
  return !(node.respawnAt && now < node.respawnAt);
}

/** The pressed look: a thumb on the button, and nothing else (the empty well
 *  was a pressed look with no thumb). */
export function facePressed(thumb) {
  return thumb === true ? '1' : null;
}

/**
 * The button's face this frame.
 *   on       the rule's switch (`?toolface=0` false)
 *   ex       a harvest is running on the button (S._extraction, Attack's)
 *   harvest  the resolver's gate for a harvest here (a node in reach, the tool
 *            held, no monster near, no lock: _harvestCtx)
 *   node     the node in reach (S._nearNode), `now` the clock
 *   skill    its skill's picture (woodcutting, mining, fishing, cooking)
 *   act      the tap's act picture here (a door, a bed, the farm's), or null
 *   weapon   the weapon in hand's picture (controlSkin weaponDiscIcon)
 *   slot     the slot in hand (melee, ranged, staff)
 *   thumb    a thumb on the button
 * { ricon, weapon, tool, pressed }: data-ricon as before; data-rweapon the
 * face of the weapon in hand and data-rtool '1' when a tool is the picture or
 * the chop runs (both null with the rule off); data-pressed.
 */
export function gatherFace(o) {
  const i = o || {};
  const at = i.harvest === true && nodeUp(i.node, i.now || 0) && !!i.skill;   /* a running chop wins below (ex first) */
  const ricon = i.ex ? 'none' : at ? String(i.skill) : i.act ? String(i.act) : (i.weapon ? String(i.weapon) : 'melee');
  const on = i.on !== false;
  return {
    ricon,
    weapon: on ? weaponFaceOf(i.slot) : null,
    tool: on && (i.ex || at) ? '1' : null,
    pressed: facePressed(i.thumb === true),
  };
}

let _last = null;
/** Stamp data-rweapon and data-rtool on the disc (.bt-rjoy-base), each only
 *  when it changes (the drawing law: an attribute write is a style
 *  invalidation even with the same string).  True when anything was written. */
export function gatherFaceStamp(el, face) {
  _last = face || null;
  if (!el || typeof el.getAttribute !== 'function' || !face) return false;
  let wrote = false;
  const put = (k, v) => {
    if (el.getAttribute(k) === v) return;
    if (v == null) el.removeAttribute(k); else el.setAttribute(k, v);
    wrote = true;
  };
  put('data-rweapon', face.weapon);
  put('data-rtool', face.tool);
  return wrote;
}

/* the probe: mp-gatherbtn reads the rule's last answer beside the page's look */
if (typeof window !== 'undefined') {
  window.__btGatherFace = function () { return _last ? Object.assign({}, _last) : null; };
}
