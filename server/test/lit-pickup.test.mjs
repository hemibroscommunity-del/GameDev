/* ═══ v2.3.7125: LIT 2D, PICKING UP IN ARMOUR AND THE HEAD OVER THE PLATES (card LIT, PR 25) ═══
 *
 * The owner's look (One Eye, checked boots) in armour: picking up, his body
 * was the full-colour copy (LIT 12 left the drawings off pickup under
 * armour), and the head drawn over the plates (picking up, a hit taken,
 * mining, a full set's jog: getPickupHeadFrame) was a full-colour copy too:
 * the numbers refuse an eye style's erase and a face drawing.  Now, while
 * lit, the pickup body takes his drawings over its numbers' frame (it is
 * never masked), and such a head is the numbers' own head with its drawings
 * alone laid over it.  The page's rules, read from its files (src/rendering/):
 * it imports nothing from server/src, deploys nothing.  The functions' own
 * texts run here with their inputs stood in where they decide.
 *
 *   §1 the pickup body under armour takes its drawings (`?litpickup=0`: not);
 *   §2 the head over the plates: the numbers' head and its drawings alone,
 *      only for a head the numbers refuse, only while lit; the copy otherwise;
 *   §3 the drawings alone baked for a head (the erase kept by the diff, the
 *      face's ink stamped after), by its key, on the worker and the page;
 *   §4 behind the loading screen once lit or flat is known, INSTEAD of the
 *      copy;
 *   §5 the overlay laid on the head it belongs to, hidden over any other;
 *   §6 its switch;
 *   §7 v2.3.7105: the drawings move WITH the head on the frame the head is
 *      lifted over the plates or tucked behind the body (sitting 82's debt:
 *      they sat under the lifted head for that frame): the real lift run on
 *      a display with Pixi v8's own child order (the server's CI installs
 *      no pixi.js: its childrenHelperMixin setChildIndex/addChildAt, kept).
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-25.md):
 *   D1 the head's drawings asked flat (`?lit=0` no longer today's picture):
 *   §2a;  D2 the head bake whole (a flat copy laid over the lit head): §3a;
 *   D3 the copy still baked beside the drawings: §4a;  D4 the overlay left
 *   over another head: §5;  D5 the lift without the follow (the debt): §7.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';   /* the renderer by its system, never its path */

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const SRC = new URL('../../src/', import.meta.url).pathname;
const SKINS = readFileSync(join(SRC, 'rendering/playerSkins.js'), 'utf8');
const RECOLOR = readFileSync(join(SRC, 'rendering/bodyRecolor.js'), 'utf8');
const SWITCHES = readFileSync(join(SRC, 'game/switches.js'), 'utf8');
const ER = [...readSystem('render').values()].join('\n');
function fnText(src, head) {
  const i = src.indexOf(head);
  if (i < 0) return '';
  const j = src.indexOf('\n}\n', i);
  return src.slice(i, j < 0 ? undefined : j + 2);
}

/* §1 the pickup body */
{
  const ok = fnText(ER, 'function _marksArmourOk(');
  const run = (o) => new Function('_bareOf', '_marksUnderArmour', '_pickupLit', 'lookArmourOn', ok + '\nreturn _marksArmourOk(C, L, P);'.replace('C', '"iron"').replace('L', '"iron"').replace('P', JSON.stringify(o.pose)))(
    (it) => !it || it === 'none', true, !o.off, () => true);
  check('§1 picking up in armour takes the drawings; `?litpickup=0` leaves it as LIT 12 did', run({ pose: 'pickup' }) === true && run({ pose: 'pickup', off: true }) === false && run({ pose: 'jog', off: true }) === true);
  check('§1b ...its switch read once', /const _pickupLit = !sw\('litpickup'\);/.test(ER));
}

/* §2 the head over the plates */
{
  const want = fnText(SKINS, 'function _headMarksWanted(');
  const runW = (o) => new Function('HEAD_MARKS', 'lookLitDrawing', '_headArtSeg', '_headLookFrames', want + '\nreturn _headMarksWanted("pickup", "south", null, B, A);'.replace('B', o.blank ? '{ id: 1 }' : 'null').replace('A', o.art ? '{}' : 'null'))(
    !o.off, () => !o.flat, (a) => (a ? '#hf1' : ''), () => (o.noHeads ? null : ['h']));
  check('§2a only lit, only for a head the numbers refuse (an erase, a face drawing), only where the numbers have the head (D1)',
    runW({ blank: true }) === true && runW({ art: true }) === true && runW({}) === false
    && runW({ blank: true, flat: true }) === false && runW({ blank: true, off: true }) === false && runW({ blank: true, noHeads: true }) === false);
  const get = fnText(SKINS, 'export function getHeadMarks(');
  check('§2b the numbers\' own head (no erase, no drawing) with the drawings\' frame of the same index; null while the sheet bakes',
    /const heads = _headLookFrames\(pose, dir, skinT, null, null\);/.test(get) && /if \(!Array\.isArray\(sheet\)\) return null;/.test(get)
    && /return \{ head: heads\[i\], marks: sheet\[i\] \};/.test(get) && /if \(pose !== 'pickup' && pose !== 'jog' && pose !== 'hit' && pose !== 'mine'\) return null;/.test(get), get);
  const lit = fnText(ER, 'export function headFrameLit(');
  check('§2c the head drawn: the numbers\' head when it serves, else getPickupHeadFrame as before',
    /return \(hm && hm\.head\) \|\| getPickupHeadFrame\(skinId, pantsId, shoesId, pose, dir, frameIdx, phase, eyeStyleId, art\);/.test(lit)
    && /const t = headFrameLit\(display, skinId, pantsId, shoesId, pose, dir, frameIdx, phase, eyeStyleId, art\);/.test(ER), lit);
}

/* §3 the bake */
{
  const bh = fnText(RECOLOR, 'export function bakeHeadFull(');
  check('§3a the head bake hands `marks` on to the recolour\'s drawings-alone (D2)', /const \{[^}]*\bmarks \} = j;/.test(bh) && /pose === 'mine', !!marks\);/.test(bh), bh.slice(0, 400));
  check('§3b by its key, on the worker and on the page', /marks: isMarksKey\(key\) \};/.test(SKINS) && /ds: HEAD_DS, marks: isMarksKey\(key\) \}\);/.test(SKINS));
  check('§3c its key carries MARKS_SEG before the pose (never the copy\'s key)',
    /\+ MARKS_SEG \+ '\|' \+ pose \+ '-' \+ dir \+ _headArtSeg\(a\);/.test(fnText(SKINS, 'function _headMarksSheet(')));
}

/* §4 behind the loading screen */
{
  const all = fnText(SKINS, 'export function preloadBodyAll(');
  check('§4a the pickup head: lit and refused, its drawings alone instead of the copy, once lit or flat is known (D3)',
    /if \(_headMarksWanted\('pickup', 'south', poseSkinTarget\(skinT, 'pickup'\), _hBlank, _hArt\)\) return _headMarksSheet\(/.test(all)
    && /whenMarksDecidable\(\)\.then\(_pickupHead, _pickupHead\)/.test(all)
    && all.indexOf('_headMarksWanted(') < all.indexOf('_buildPickupHeadSheet(headKey'), all.slice(-900));
  const jog = fnText(SKINS, 'function _preloadJogHeads(');
  check('§4b the jog, hit and mining heads the same',
    /if \(_headMarksWanted\(pose, dir, poseSkinTarget\(skinT, pose\), blank, a\)\) \{ tasks\.push\(_headMarksSheet\(skinId, pantsId, shoesId, pose, dir, blank, a\)\); continue; \}/.test(jog)
    && /return whenMarksDecidable\(\)\.then\(_preloadJogHeads, _preloadJogHeads\);/.test(SKINS), jog.slice(0, 300));
}

/* §5 the overlay */
{
  const show = fnText(ER, 'export function headShow(');
  check('§5 laid on the head it belongs to (its texture and shown), hidden over any other (D4)',
    /if \(!hm \|\| hd\.texture !== hm\.head \|\| !hm\.marks \|\| hm\.marks\.destroyed \|\| hd\.parent !== display\) \{/.test(show)
    && /const mine = !!\(g\._forTex && hd\.texture === g\._forTex && !g\._forTex\.destroyed && hd\.visible\);/.test(show)
    && /headShow\(display, hd\);/.test(ER), show.slice(0, 400));
}

/* §6 its switch */
check('§6 `?litpickup=0` (the switch table and the page\'s readers)', /const HEAD_MARKS = !sw\('litpickup'\);/.test(SKINS) && /'litpickup': '0',/.test(SWITCHES));

/* §7 the drawings follow the head's lift (v2.3.7105) */
{
  const LOOK = readFileSync(join(SRC, 'rendering/leaves/entity-look.js'), 'utf8');
  const ord = fnText(LOOK, 'export function _orderTraitsAndWeapon(');
  const a = ord.indexOf('const phead = display._bodyHead;'), b = ord.indexOf('const beard = display._facialHairSprite;');
  const lift = a >= 0 && b > a ? ord.slice(a, b) : '';
  const follow = fnText(LOOK, 'function _headMarksFollow(');
  /* Pixi v8's child order (scene/container/container-mixins/childrenHelperMixin.mjs):
     setChildIndex bounds-checks, then addChildAt takes the child out of its place
     and splices it in at the index */
  class Display {
    constructor() { this.children = []; }
    addChild(c) { c.parent = this; this.children.push(c); return c; }
    getChildIndex(c) { const i = this.children.indexOf(c); if (i === -1) throw new Error('not a child'); return i; }
    setChildIndex(c, index) {
      if (index < 0 || index >= this.children.length) throw new Error('out of bounds ' + index);
      const cur = this.getChildIndex(c);
      if (cur === index) return;
      this.children.splice(cur, 1); this.children.splice(index, 0, c);
    }
  }
  const run = (behind) => {
    const d = new Display();
    const mk = (label, visible = true) => d.addChild({ label, visible });
    d._spriteBody = mk('body'); d._bodyHead = mk('head'); d._bodyHeadMarks = mk('marks');
    d._gearShirt = mk('shirt', false); d._gearLegs = mk('legs'); d._gearChest = mk('chest'); d._gearShoulders = mk('shoulders', false);
    if (behind) { d.setChildIndex(d._bodyHead, 5); d.setChildIndex(d._bodyHeadMarks, 6); d._headBehindGear = true; }
    new Function('display', follow + '\n' + lift)(d);
    const ix = (s) => d.getChildIndex(s);
    return { head: ix(d._bodyHead), marks: ix(d._bodyHeadMarks), body: ix(d._spriteBody), chest: ix(d._gearChest) };
  };
  const up = run(false), down = run(true);
  check('§7a lifted over the plates, the drawings right over the head that frame (D5)', !!lift && up.head > up.chest && up.marks === up.head + 1, up);
  check('§7b tucked behind the body (jog east), the drawings go with it, under the body', !!lift && down.head < down.body && down.marks === down.head + 1, down);
  check('§7c on the move only (the follow sits inside both moves\' branches)',
    /display\.setChildIndex\(phead, bi\); _headMarksFollow\(display, phead\); \}/.test(lift) && /display\.setChildIndex\(phead, ref\); _headMarksFollow\(display, phead\); \}/.test(lift));
}

console.log(`\nlit-pickup: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
