// The smaller trades share the same hand height as the workbenches.
// Keep the room over the Bro's head for his name and quest star.
const edge = { width: 1.8, color: 0x342139 };
const { sin, PI, min, max } = Math;
const gold = 0xffbf42;
function water(hand, part) {
  const tub = part(hand, 45, -5);
  tub.poly([-16,-12, 16,-12, 12,4, -12,4]).fill(0xb95732).stroke(edge);
  tub.rect(-17, -13, 34, 5).fill(0xffb863).stroke(edge);
  for (let i = -1; i <= 1; i++) {
    const x = 8 * i;
    tub.poly([x,-13, x-7,-21, x,-19, x+6,-24, x+3,-14]).fill(i ? 0x77b947 : 0xb4dc53).stroke(edge);
  }
  const can = part(hand, 18, -43);
  can.circle(-4, -2, 8).stroke({ width: 3, color: 0xa2ced6 });
  can.poly([5,0, 19,-7, 22,-5, 7,5]).fill(0x8fbdce).stroke(edge);
  can.roundRect(-6, -9, 17, 16, 4).fill(0x4594a1).stroke(edge);
  can.rect(-4,-7,13,3).fill(0xb7f6ec);
  const drops = Array.from({ length: 4 }, () => part(hand, 0, 0).ellipse(0, 0, 1.4, 2.8).fill(0x73e7ff));
  return (t) => {
    const p = t % 6;
    can.rotation = .62 * max(0, min(1, 3*p, 3*(3-p)));
    drops.forEach((d, i) => {
      const u = (p*2.4 + i*.25) % 1;
      d.visible = p > .32 && p < 2.75;
      d.position.set(38 + u*(i+2), -35 + 10*u*u);
      d.alpha = 1-u*u;
    });
  };
}
export function handWork(job, hand, part) {
  if (job === 'water') return water(hand, part);
  const g = part(hand, 0, 0);
  let animate;
  if (job === 'map' || job === 'proclamation' || job === 'plans') {
    const paper = job === 'plans' ? 0x4178a4 : 0xf9cd78;
    g.roundRect(-16,-10,32,20,2).fill(paper).stroke(edge);
    for (const x of [-15, 15]) g.roundRect(x-2,-12,5,24,2).fill(0xffe7ad).stroke(edge);
    if (job === 'map') {
      g.moveTo(-10, 6).lineTo(-6,-4).lineTo(2,3).lineTo(9,-4).stroke({ width: 2, color: 0x88623c });
      g.circle(9,-4,3).fill(0xe74833);
    } else {
      for (let i=0; i<3; i++) g.rect(-9, -6+i*5, 18-i*3, 2).fill(job === 'plans' ? 0xe4ffff : 0x89563c);
      g.circle(8,5,3).fill(job === 'plans' ? gold : 0xbd302d);
    }
  } else if (job === 'post') {
    g.roundRect(-14,-10,28,19,2).fill(0xffedbc).stroke(edge);
    g.moveTo(-13,-9).lineTo(0,1).lineTo(13,-9).stroke(edge);
    g.circle(0,1,3.4).fill(0xd52734);
  } else if (job === 'play' || job === 'film') {
    const camera = job === 'film';
    g.roundRect(-14, -8, 28, 16, 4).fill(0x54345e).stroke(edge);
    g.roundRect(-9,-6,18,12,2).fill(camera ? 0x93cbda : 0x258b9c);
    g.circle(11,-3,2.1).fill(0xf58a56);
    g.circle(-11,1,2.1).fill(0xddecf5);
    if (camera) g.circle(0, 0, 6).fill(0x276695).stroke(edge);
    const blink = part(hand, 1, -2).circle(0,0,2.8).fill(0xd4ffff);
    animate = (p) => { blink.alpha = Math.pow(max(sin(7*p),0), 6); };
  } else if (job === 'flip' || job === 'count' || job === 'polish') {
    if (job === 'count') for (let i=0; i<4; i++) g.ellipse(-11, 7-i*3, 8, 3).fill(gold).stroke(edge);
    const prize = part(hand, 17, 0);
    if (job === 'polish') {
      prize.poly([-11,-2,-5,-9,6,-9,11,-2,0,9]).fill(0x9452e1).stroke(edge);
      prize.poly([-10,-2,-5,-8,5,-8,0,-2]).fill(0xe7c7ff);
      const shine = part(hand,17,0).poly([0,-9,2,-2,7,0,2,2,0,8,-2,2,-6,0,-2,-2]).fill(0xfffdcb);
      animate = (p) => { shine.x = 17 + 7*sin(p*3); shine.alpha = max(0, sin(4*p)); };
    } else {
      prize.circle(0,0,7).fill(gold).stroke(edge);
      prize.circle(0,0,4).stroke({ width: 1.6, color: 0xfff0a8 });
      animate = (p) => {
        const u = min(1,p % 1.75);
        prize.y = (job === 'flip' ? -120 : -26) * u * (1-u);
        prize.scale.y = 1 - .81 * Math.abs(sin(u*PI*4));
      };
    }
  } else if (job === 'shake') {
    g.poly([-8,-10,8,-10,5,10,-5,10]).fill(0xa9d9ed).stroke(edge);
    g.roundRect(-9,-13,18,6,3).fill(0xefb24c).stroke(edge);
    g.rect(-4,-5,3,12).fill(0xefffff);
    animate = (p) => { g.x = 6*sin(p*21); g.rotation = .4*sin(p*21); };
  } else {
    if (job === 'case') {
      g.roundRect(-6,-13,12,11,2).stroke({width:3,color:0x422a32});
      g.x = 23;
    }
    if (job === 'feed') for (let i=0; i<4; i++) g.circle(-9+6*i,-6,4).fill(0xdba95c).stroke(edge);
    g.roundRect(-15,-6,30,job === 'feed' ? 10 : 18,3).fill(job === 'case' ? 0x763c2c : 0xb86e35).stroke(edge);
    g.rect(-13,-4,26,4).fill(0xf0b666);
    if (job !== 'feed') g.rect(-2,-5,4,16).fill(gold);
  }
  return (t) => {
    const p=t % 7.2;
    hand.alpha = max(0,min(1,p*4,(4.6-p)*4));
    hand.y = (job === 'case' ? -28 : -42) + 2.6*sin(p*4) + (1-hand.alpha)*6;
    g.rotation = .10*sin(p*3);
    if (animate) animate(p);
  };
}
