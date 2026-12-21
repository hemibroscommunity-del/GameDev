// v2.3.7471. The house at the west end of the yard. One retained drawing.
// Its door matches the little golden window, blue paint and clay roof inside.
import { Graphics } from 'pixi.js';

export function farmCottage(door) {
  const g = new Graphics();
  g.label = 'farmhouse';
  g.position.set(door.x, door.y);
  g.eventMode = 'none';
  const ink = 0x482632;
  function board(x,y,w,h,col,r = 1) {
    g.roundRect(x,y,w,h,r).fill(col).stroke({color:ink,width:2});
  }
  function timber(ax,ay,bx,by,w,color) {
    g.moveTo(ax,ay).lineTo(bx,by).stroke({color,width:w,cap:'round'});
  }
  g.ellipse(0,-8,80,17).fill({ color:0x251425, alpha:.30 });
  board(26,-156,20,56,0x804034,3);
  board(23,-162,26,11,0xb56240,3);
  for (let j=0;j<4;j++) g.rect(26+(j%2)*8,-149+10*j,9,6).fill(0xbb7652);
  board(-63,-82,126,71,0xc37a38,4);
  for (let j=0;j<7;j++) {
    g.rect(-62,-79+9*j,124,7).fill(j%2 ? 0xedb156 : 0xf4bf68);
    timber(-55,-75+9*j,-43,-75+9*j,1.2,0xffda86);
  }
  board(-64,-21,128,12,0x71504a,3);
  for(let i=-3;i<=3;i++) g.roundRect(17*i-7,-19,14,7,1).fill(i%2 ? 0xb48464 : 0xa87250);
  for (const x of [-58,-21,21,58]) {
    board(x-4,-79,9,64,0x7a3e26);
    g.rect(x-3,-76,3,60).fill(0xcd7540);
  }
  board(-18,-61,36,51,0x592f2a,9);
  board(-14,-57,28,49,0x247071,8);
  for (let x=-8;x<=8;x+=8) timber(x,-51,x,-10,2,0x18535b);
  g.circle(0,-43,8).fill(0xffcf62).stroke({color:ink,width:2.5});
  g.circle(-2,-46,3).fill(0xffffb8);
  g.circle(9,-28,2.6).fill(0xffcf62);
  board(-22,-13,44,8,0xbd7134);
  board(-26,-7,52,8,0xf5ae59);
  for (const x of [-39,39]) {
    board(x-13,-57,26,26,0xf69031,4);
    g.rect(x-11,-55,22,17).fill(0xffe676);
    g.rect(x-9,-54,15,8).fill(0xfff5ad);
    timber(x,-56,x,-32,3,0x6f3526);
    timber(x-12,-43,x+12,-43,3,0x6f3526);
    board(x-15,-33,30,6,0xcc6931);
    for(let k=0;k<3;k++) {
      const u = x-9+9*k;
      g.circle(u,-34+(k%2)*2,5).fill(0x54812d);
      g.circle(u+1,-36+(k%2)*2,3).fill(k%2?0xffab36:0xf46464);
    }
  }
  g.poly([-76,-61,-49,-136,49,-136,76,-61]).fill(0x71302a).stroke({color:ink,width:4});
  for(let j=0;j<5;j++) {
    const half=46+5*j, y=-137+j*14;
    for(let i=0;i<9;i++){
      const x=(i-4)*2*half/8;
      g.roundRect(x-half/8,y,half/4+1,18,4).fill([0xa53730,0xc04732,0xda5830][(i*5+j*7)%3]).stroke({color:0x85312d,width:1.6});
      g.rect(x-half/8+2,y+1,half/4-3,3).fill(0xeb723a);
    }
  }
  board(-53,-142,106,10,0xed793d,4);
  for (const side of [-1,1]) {
    timber(52*side,-137,77*side,-66,8,ink);
    timber(52*side,-137,77*side,-66,4,0xe89342);
  }
  g.poly([-30,-66,0,-101,30,-66]).fill(0xffc26a).stroke({color:ink,width:3});
  for (const side of [-1,1]) {
    timber(0,-104,34*side,-65,10,ink);
    timber(0,-104,34*side,-65,5,0xb76231);
  }
  g.circle(0,-78,7).fill(0x456375).stroke({color:ink,width:2});
  return g;
}
