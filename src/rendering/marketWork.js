// v2.3.7465. Workbench coordinates relative to the keeper's boots.
// One retained drawing per part. Only joints, alpha and position change
// while working. No personal animation sheets, ticker, colliders or loot.
import { Container, Graphics } from 'pixi.js';
import { folkBeatOf } from '../game/townsfolkWalk.js';
import { handWork } from './marketHandWork.js';

const { sin, cos, PI, min, max } = Math;
const ink = 0x352037, gold = 0xffc365;
const clamp = (t) => min(1, max(t, 0));
const arc = (t) => 4 * t * (1 - t);
function part(parent, x, y) {
  const g = parent.addChild(new Graphics());
  g.eventMode = 'none';
  g.position.set(x, y);
  return g;
}
function base(parent, x, w) {
  const g = part(parent, x, 0);
  g.ellipse(1, 2, w * .62, 5).fill({ color: 0x27182f, alpha: .35 });
  return g;
}
function grip(parent, x, y, color = 0x86452e) {
  const g = part(parent, x, y);
  g.roundRect(-5, -5, 10, 11, 3).fill(color).stroke({ width: 1.6, color: ink });
  g.roundRect(-3.8, -4, 7, 3, 1.5).fill(0xe9a363);
  return g;
}
function setLine(line, ax, ay, bx, by) {
  line.position.set(ax, ay);
  line.scale.x = Math.hypot(bx - ax, by - ay);
  line.rotation = Math.atan2(by - ay, bx - ax);
}
function flecks(root, n, hot) {
  const bits = Array.from({ length: n }, (_, i) =>
    part(root, 0, 0).ellipse(0, 0, 1.5, 3).fill(hot ? i % 2 ? 0xffdb55 : 0xfffadc : 0xffc673));
  return (x, y, t) => {
    for (let i = 0; i < n; i++) {
      const p = bits[i], u = clamp((t - .013 * i) / .42), vx = (i - (n - 1) / 2) * 15;
      p.position.set(x + vx * u, y - (35 + 25 * (i % 3)) * u + 70 * u * u);
      p.rotation = 2.3 * u + i;
      p.alpha = u > 0 ? 1 - u * u : 0;
    }
  };
}

// At rest the hammer's flat underside meets the glowing bar, y = -31.
// The gavel has a shorter stroke over a wooden block on the auction table.
function strike(bench, hand, forge) {
  const g = base(bench, -43, 43);
  g.poly([-16, 0, -14, -22, 14, -22, 16, 0, 0, 3]).fill(0x924727).stroke({ width: 2, color: ink });
  g.poly([-14, -19, 0, -17, 0, 1, -14, -1]).fill(0xba6934);
  g.rect(-15, -9, 30, 4).fill(0x4a3640);
  if (forge) {
    g.poly([-15,-17, -6,-22, -6,-25, -16,-26, -25,-32, 19,-32, 19,-26, 8,-26, 8,-21, 15,-17])
      .fill(0x475679).stroke({ width: 2, color: ink });
    g.poly([-23,-32, 18,-32, 17,-29, -18,-29]).fill(0xc6e7f9);
    g.rect(-6, -34, 28, 4).fill(0xc53118);
    g.rect(-5, -34, 16, 2.5).fill(0xffc539);
  } else {
    g.roundRect(-23, -30, 46, 12, 3).fill(0x945528).stroke({ width: 2, color: ink });
    g.rect(-20, -28, 40, 3).fill(0xeaa441);
    g.ellipse(0, -31, 13, 3).fill(0x4f251f).stroke({ width: 2, color: gold });
  }
  const tool = part(hand, -14, -42);
  tool.roundRect(-29, -2, 35, 4, 1).fill(0xd08031).stroke({ width: 1.6, color: ink });
  tool.roundRect(-36, -9, 14, 18, 2).fill(forge ? 0x7086a0 : 0x7d4121).stroke({ width: 2, color: ink });
  tool.rect(-35, -8, 12, 4).fill(forge ? 0xc2e5ff : 0xefbc56);
  tool.rect(-35, 4, 12, 4).fill(forge ? 0x3f4960 : 0xe6a546);
  grip(hand, -14, -42);
  const sparks = forge && flecks(hand, 6, true);
  return (t) => {
    const beat = forge ? .88 : .53;
    const time = t % (forge ? 4.66 : 6.7);
    const p = time < beat * (forge ? 3 : 2) ? time % beat / beat : 1;
    // Slow lift, accelerated downswing, two small rebounds.
    const lift = clamp((p - .04) / .46), fall = clamp((p - .50) / .20);
    tool.rotation = (forge ? 1.16 : .82) * (sin(lift * PI / 2) - fall ** 2)
      + .17 * Math.abs(sin(2 * PI * clamp((p - .70) / .30))) * (1 - p) * 3;
    if (sparks) sparks(-43, -33, p < .70 && time >= beat ? (p + .3) * beat : (p - .70) * beat);
  };
}

// Old Man Reel has moved from the river to the dry square. His own
// open livewell travels nowhere. The articulated rod, line and hooked
// trout meet at the same moving point, even on the rise out of the water.
function fish(bench, hand) {
  const g = base(bench, -57, 61);
  g.poly([-31,-21, 31,-21, 26,-1, 14,3, -13,3, -26,-1]).fill(0xa65829).stroke({ color: ink, width: 2 });
  for (let i = -2; i <= 2; i++) g.rect(i * 11 - 3, -17, 6, 16).fill(0xd68a39);
  g.ellipse(0, -22, 32, 12).fill(0xf2ad53).stroke({ color: ink, width: 2 });
  g.ellipse(0, -22, 28, 9).fill(0x1a546d);
  g.ellipse(1, -20, 26, 6.5).fill(0x209baf);
  g.moveTo(-28, -10).quadraticCurveTo(0, -2, 28, -10).stroke({ width: 4, color: 0x4a464a });
  g.moveTo(-27, -11).quadraticCurveTo(0, -3, 27, -11).stroke({ width: 1, color: 0xb5bec4 });
  g.ellipse(-15, -20, 6, 1).fill(0xa5fbff);
  const rod = part(hand, -14, -42);
  rod.moveTo(7, 5).quadraticCurveTo(-23, -33, -52, -36).stroke({ color: ink, width: 5 });
  rod.moveTo(7, 5).quadraticCurveTo(-23, -33, -52, -36).stroke({ color: 0xf2ba63, width: 2.5 });
  rod.circle(-7, -2, 4).fill(0x659eb3).stroke({ color: ink, width: 2 });
  grip(hand, -14, -42);
  const line = part(hand, 0, 0).rect(0, -.75, 1, 1.5).fill(0xffefcc);
  const ring = part(hand, -57, -22).ellipse(0, 0, 13, 4).stroke({ width: 1.8, color: 0xb1ffff });
  const hook = part(hand, 0, 0);
  hook.circle(0, 0, 4).fill(0xf84a2b).stroke({ color: ink, width: 1.3 });
  hook.rect(-3.4, -1, 6.8, 2.7).fill(0xfffbd3);
  const trout = part(hand, 0, 0);
  trout.poly([0,0, 5,5, 6,10, 2,16, 6,22, 0,20, -6,22, -2,16, -5,11, -5,6])
    .fill(0x45d9cd).stroke({ width: 1.6, color: 0x192f51 });
  trout.ellipse(2, 9, 2, 5).fill(0xf4e6ad);
  trout.circle(-1, 5, 1.6).fill(ink);
  return (t) => {
    const k = t % 6.4;
    const nibble = sin(18 * k) * arc(clamp((k - 2.55) / 1.25));
    const catchUp = clamp((k - 3.8) / .66), letGo = clamp((k - 5.16) / .47);
    const pull = sin(catchUp * PI / 2) - letGo * letGo;
    const x = -57 + 7 * sin(t * 2.3) + 10 * pull;
    const y = -22 + 1.8 * sin(4 * t) - 3.4 * nibble - 40 * pull;
    rod.rotation = .035 * sin(t * 2.7) - .085 * nibble + .47 * pull;
    const c = cos(rod.rotation), s = sin(rod.rotation);
    setLine(line, -14 - 52 * c + 36 * s, -42 - 52 * s - 36 * c, x, y);
    hook.position.set(x, y);
    trout.position.set(x, y + 3);
    trout.rotation = .38 * sin(20 * t);
    trout.scale.set(clamp(pull * 1.58));
    const ripple = (t * 1.25) % 1;
    ring.x = x;
    ring.scale.set(.3 + ripple);
    ring.alpha = (1 - ripple) * (1 - pull);
  };
}

function cook(bench, hand) {
  const g = base(bench, 44, 40);
  g.roundRect(-17, -23, 34, 23, 4).fill(0x4c4045).stroke({ color: ink, width: 2 });
  g.roundRect(-10, -16, 20, 11, 4).fill(0xd32d17);
  g.poly([-8,-5,-4,-12,-3,-9,2,-15,7,-6]).fill(0xffca36);
  g.roundRect(-21, -27, 42, 6, 2).fill(0x373441).stroke({ width: 1.6, color: ink });
  const fire = part(hand, 44, -27).poly([-14,0,-12,-10,-5,-5,1,-13,5,-6,9,-10,13,0]).fill(0xff7722);
  const pan = part(hand, 14, -42);
  pan.moveTo(-4, -1).lineTo(20, 4).stroke({ width: 5, color: ink });
  pan.ellipse(30, 6, 18, 5).fill(0x242638).stroke({ width: 2, color: 0x7b7d9f });
  pan.ellipse(30, 3, 18, 4).fill(0x322e38).stroke({ width: 1.7, color: 0xccdfd8 });
  grip(hand, 14, -42);
  const food = [0xe64225, 0xffdc64, 0x84cd28, 0xff8b30].map((color) =>
    part(hand, 0, 0).roundRect(-3, -2, 7, 5, 1).fill(color).stroke({ width: 1.2, color: ink }));
  return (t) => {
    const p = t % 2.84;
    pan.rotation = -.38 * arc(clamp((p - .8) / .57)) + .026 * sin(8 * t);
    fire.scale.y = .77 + .13 * sin(14 * t);
    for (let i = 0; i < food.length; i++) {
      const u = clamp((p - .95 - .041 * i) / .77);
      food[i].position.set(34 + 6.3 * i + (i - 1.5) * arc(u) * 3, -41 + 30 * sin(pan.rotation) - (16 + 6 * i) * arc(u));
      food[i].rotation = u * 2 * PI;
    }
  };
}

function saw(bench, hand) {
  const g = base(bench, -43, 45);
  g.rect(-17, -28, 7, 29).rect(11, -28, 7, 29).fill(0x924d2b).stroke({ width: 1.6, color: ink });
  g.roundRect(-23, -34, 50, 9, 2).fill(0xcb7e38).stroke({ width: 2, color: ink });
  g.rect(-22, -33, 48, 3).fill(0xffd281);
  const blade = part(hand, -14, -42);
  blade.poly([0,0, -48,-2, -49,6, -7,10]).fill(0xc0d2d7).stroke({ width: 2, color: ink });
  for (let i = 0; i < 9; i++) blade.poly([-9-4*i,7,-11-4*i,11,-13-4*i,7]).fill(0x637189);
  blade.roundRect(-8,-6,14,12,3).fill(0xad562c).stroke({ width: 1.8, color: ink });
  grip(hand, -14, -42);
  const chips = flecks(hand, 3, false);
  return (t) => {
    const p = t % 4.64;
    blade.x = -15 + (p < 3 ? 5 * sin(4 * PI * p) : 0);
    chips(-46, -33, p < 3 ? p % .5 : 1);
  };
}

const builders = { forge: (b, h) => strike(b, h, true), gavel: (b, h) => strike(b, h, false), fish, cook, saw };

/** Depth, hiding and disposal travel with the NPC. Put the work immediately
 * over the figure, safely UNDER his pin, name and chat. */
export function showMarketWork(display, npc, now, quiet, far) {
  const day = npc._folkDay;
  const job = day?.market && day.task;
  let tools = display._bench;
  if (far || !npc.alive) {
    if (tools) { tools.root.destroy({ children: true }); display._bench = null; }
    return;
  }
  if (!job) {
    if (tools) tools.root.visible = false;
    return;
  }
  const fig = display._folkLive ? display._folk : display._fig;
  const active = display._lifted && fig?.visible && (day.working || tools);
  if (!active) { if (tools) tools.root.visible = false; return; }
  if (!tools) {
    const root = new Container(), working = new Container();
    root.label = 'work_' + job;
    root.eventMode = 'none';
    root.interactiveChildren = false;
    const draw = builders[job] ? builders[job](root, working) : handWork(job, working, part);
    root.addChild(working);
    display.addChildAt(root, Math.max(display.children.indexOf(display._fig), display.children.indexOf(display._folk)) + 1);
    tools = display._bench = { root, working, draw, seed: folkBeatOf(npc.id) };
  }
  tools.root.visible = true;
  tools.working.visible = !quiet && !!day.working && !(display._folkLive && fig._animPose === 'jog');
  if (tools.working.visible) tools.draw((now + tools.seed) / 1000);
}
