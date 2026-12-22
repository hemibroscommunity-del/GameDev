/* v2.3.7177: the gate marks a decision, not the damage boundary. Keep the
   directions on the timber. Show the action only within jumping distance
   and keep it out of the way of the actual jump. */
import { Container, Graphics, Text } from 'pixi.js';
import { TOWN_RAIL_WORDS as words } from '../data/wheelSignposts.js';

function type(text, fontSize, fill, ink) {
  const t = new Text({ text, style: {
    fontFamily: 'Georgia, serif', fontSize, fontWeight: 'bold', fill,
    stroke: { color: ink, width: 2 },
  } });
  t.anchor.set(0.5);
  return t;
}

export function fitRailSprite(pic, rail, north) {
  if (rail.arch) {
    const arch = new Container();
    arch.addChild(pic);
    arch._pic = pic;
    const name = type(north ? words.north : words.south, 24, 0xffe6a6, 0x49270e);
    name.y = -79;
    arch.addChild(name);
    return arch;
  }
  if (rail.vertical) {
    /* The receding sprite leans 15px over one 75px bay. Let the
       two gate leaves meet at a slight angle. Square the rest up. */
    const sign = rail.flip ? -1 : 1;
    const width = rail.gate ? 0.62 : 0.7;
    const lean = (rail.gate ? 12 : 0) - width * (rail.gate ? 21 : 15);
    pic.anchor.x = rail.gate ? 70 / 111 : 51 / 86;
    pic.skew.x = Math.atan(sign * lean / rail.span);
    pic.scale.set(sign * width, rail.span / (75 * Math.cos(pic.skew.x)));
  } else pic.scale.x = rail.scale;
  return pic;
}

/* The closed polygon is rectilinear. Only a vertical panel can cross
   the ray from our feet to the right. */
export function townSide(path, x, y) {
  let inside = false;
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    if ((path[i][1] > y) !== (path[j][1] > y) && path[i][0] > x) inside = !inside;
  }
  return inside;
}

export class RailGuide {
  constructor(front) {
    this.front = front;
    this.near = false;
  }

  update(S, boxes, path, dy) {
    const p = S?.player;
    if (!this.front || !p || !path) { this.clear(); return; }
    const x = p.x, y = p.y + dy;
    this.near = false;
    let show = false;
    for (const box of boxes) {
      if (!box.townRail) continue;
      const d = Math.max(box.x0 - x, x - box.x1, box.y0 - y, y - box.y1);
      if (d < 128) this.near = true;
      if (d <= 45) { show = true; break; }
    }
    if (!show || S._jump || S._dying || S._extraction || S._wheelSwim?.on ||
        (S._jumpLandAt && Date.now() - S._jumpLandAt < 590)) {
      this.hide();
      return;
    }
    const inside = townSide(path, x, y);
    if (this.badge && inside !== this.inside) this.hide();
    if (!this.badge) {
      this.inside = inside;
      const badge = new Container();
      badge.label = 'townBoundaryHint';
      badge._depthLast = true;
      badge.eventMode = 'none';
      const bg = new Graphics();
      bg.roundRect(-175, inside ? -69 : -43, 350, inside ? 69 : 43, 18)
        .fill({ color: 0x121f21, alpha: 0.94 }).stroke({ color: 0xd2a556, width: 2 });
      badge.addChild(bg);
      const action = type(inside ? words.leave : words.return, 24, 0xffe7a5, 0x131516);
      action.y = inside ? -47 : -22;
      badge.addChild(action);
      if (inside) {
        const next = type(words.warning, 21, 0xfff7e7, 0x131516);
        next.y = -20;
        badge.addChild(next);
      }
      this.badge = badge;
      this.front.addChild(badge);
    }
    this.badge.position.set(x, y - 211);
  }

  hide() {
    if (this.badge) this.badge.destroy({ children: true });
    this.badge = null;
  }

  clear() { this.hide(); this.near = false; }
}
