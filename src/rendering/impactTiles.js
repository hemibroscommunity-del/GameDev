/* v2.3.7175. Small shared sprite atlas. Generate it once on renderer setup,
   never draw to a canvas or upload a texture during a hit. */
import { Container, Sprite, Rectangle, Texture, Cache } from 'pixi.js';
import { keepAsImage } from './keepAsImage.js';
const C = 96;
function paint(g, name) {
  const tau = 2*Math.PI;
  function path(p, fill, stroke, width=2) {
    const shape = new Path2D(p);
    if (fill) { g.fillStyle=fill; g.fill(shape); }
    if (stroke) { g.strokeStyle=stroke; g.lineWidth=width; g.stroke(shape); }
  }
  function gradient(...colors) {
    const a = g.createLinearGradient(0,-44,0,44);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
    return a;
  }
  function halo(...colors) {
    const a=g.createRadialGradient(0,0,0,0,0,45);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
    g.fillStyle=a; g.fillRect(-45,-45,90,90);
  }
  g.lineJoin='round';g.lineCap='round';
  switch (name) {
    case 'liquid':
      path('M-43 4 Q-43 -12 -30 -18 C-40 -29 -14 -38 -4 -32 C5 -45 25 -33 24 -25 C44 -27 44 -8 39 -2 C52 10 34 24 26 23 C24 39 5 40 -8 34 C-24 41 -36 29 -34 17 Q-44 14 -43 4Z',gradient('#169dea','#0651a9','#18cbff'),'#b6ffff',3);
      path('M-34 -3 Q-16 -26 18 -21 M-24 17 Q-10 29 9 23 M19 19 L31 11',null,'#82f7ff',4);
      break;
    case 'surf':
      path('M-44 22 Q-28 25 -39 -9 Q-20 8 -22 -16 Q-18 -31 -11 -6 Q-2 8 -7 -33 Q-4 -46 7 -20 Q16 5 24 -24 Q38 -43 31 -9 Q25 9 43 1 Q37 22 44 26 Q6 48 -44 22Z',gradient('#fff','#3fe8ff','#078fe6','#043bb8'),'#bafaff',3);
      path('M-34 20 Q-16 36 -22 6 Q-12 27 1 20 Q17 22 26 0 Q22 26 35 19 Q14 38 -34 20Z','#84efff');
      path('M-18 -14 L-16 -6 M-3 -29 L2 -16 M28 -20 L26 -10',null,'white',4);
      break;
    case 'drop':
      path('M-3 -43 C10 -24 28 -3 27 15 C24 50 -30 52 -30 12 Q-30 -6 -3 -43Z',gradient('#deffff','#1ad9ff','#1750bc'),'#baedff',3);
      path('M-18 13 Q-17 0 -7 -10',null,'white',7);break;
    case 'fire':
      path('M-7 43 Q-45 31 -30 -14 Q-27 -3 -17 -3 Q-3 -20 -17 -45 Q16 -34 22 1 L32 -13 Q48 24 9 43Z',gradient('#ff360078','#fa390b','#ffba12','#fff8a0'));
      path('M-13 38 Q-23 27 -6 9 L-4 -18 Q17 -3 12 17 L21 9 Q24 32 5 41Z',gradient('#ff7d00','#ffdc3f','#ffffdc'));break;
    case 'ice':
      path('M-6 -44 L29 -12 L8 43 L-30 16Z',gradient('#ffffff','#39c5ff','#153fc5'),'#cdffff',3);
      path('M-6 -44 L-1 -9 L-30 16Z M-1 -9 L29 -12 L8 43Z','#dbfbff');
      path('M-1 -9 L-30 16 L8 43Z','#2b8df3');break;
    case 'rock':
      path('M-40 12 L-28 -27 L-3 -40 L31 -23 L41 9 L14 37 L-21 31Z',gradient('#e6b074','#986843','#372037'),'#381e21',5);
      path('M-28 -27 L-3 -40 L31 -23 L-4 -10Z','#ffe1a4');
      path('M-4 -10 L31 -23 L41 9 L14 37Z','#593637');break;
    case 'bubble':
      halo('#236a3f','#50a832','#b9ff2b','#dfffef','#70e80600');
      path('M-26 -9 Q-24 -21 -11 -23',null,'#ffffff',7);break;
    case 'petal':
      path('M-5 43 Q-45 16 -24 -24 L12 -42 L33 -19 Q30 18 -5 43Z',gradient('#ffffff','#ffcfe2','#ff83ae'),'#ffe8c8');
      path('M-5 40 Q-11 8 12 -38 L4 5Z','#ff9db3');break;
    case 'leaf':
      path('M-13 43 C-34 -8 -29 -34 29 -42 Q31 21 -13 43Z',gradient('#c8ff65','#43d335','#126622'),'#144e31',3);
      path('M-14 41 Q-8 17 22 -30 M-3 18 L-12 -7 M4 0 L17 -5',null,'#ecff93',4);break;
    case 'bolt':
      path('M-7 -42 L12 -20 L-7 -10 L9 8 L0 11 L11 42',null,'#7827e9',12);
      path('M-7 -42 L12 -20 L-7 -10 L9 8 L0 11 L11 42 M-7 -10 L-23 -2 L-18 13',null,'#f9eaff',4);break;
    case 'wisp':
      path('M-44 11 C-36 -37 16 -51 41 -2 C21 -26 -24 -17 -37 21 Q-41 30 -44 11Z',gradient('#ffffff','#deffff','#87b1ff00'));break;
    case 'void':halo('#090119','#0c0327','#301158','#bb73ff','#33106900');break;
    case 'chip':
      path('M0 -45 L14 -4 L0 42 L-14 0Z',gradient('#ffffff','#71f7ff','#b79bff','#4c17de'),'#f7faff');
      path('M0 -45 L14 -4 L0 42Z','#ffffffad');break;
    case 'ring':
      g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.arc(0,0,41,0,tau);g.stroke();break;
    case 'orbit':
      for (let i=0;i<3;i++) {
        g.rotate(tau/3);
        path('M-29 -29 Q-8 -49 21 -35 Q-7 -42 -24 -24Z','#f4fcff');
        path('M-35 -27 L-29 -37 L-23 -28 L-30 -19Z','#8aeaff','white',2);
      }break;
    case 'core': halo('#fff','#e0ffff','#6dd6ff','#825aff','#5b24dd70','#4500a500');break;
    case 'star': halo('#fff','#ffffff77','#ffffff00');
      path('M0 -45 Q2 -5 9 -4 L45 0 L9 4 Q2 5 0 45 Q-2 5 -9 4 L-45 0 L-9 -4 Q-2 -5 0 -45Z','#ffffff');break;
    case 'cloud':halo('#fff','#ffffffcf','#ffffff78','#ffffff00');break;
  }
}
const names = 'liquid surf drop fire ice rock bubble petal leaf bolt wisp void chip ring orbit core star cloud'.split(' ');
const cells = Object.create(null);
function warm() {
  if (cells.liquid || typeof document === 'undefined') return;
  const canvas=document.createElement('canvas');
  canvas.width=6*C; canvas.height=3*C;
  const g=canvas.getContext('2d');
  if (!g || typeof Path2D === 'undefined') return;
  names.forEach((name,i)=>{
    g.save();g.translate((i%6+.5)*C,(Math.floor(i/6)+.5)*C);
    paint(g,name);g.restore();
  });
  const source=Texture.from(canvas).source;
  keepAsImage(source,Cache);
  names.forEach((name,i)=>{
    cells[name]=new Texture({source,frame:new Rectangle(i%6*C,Math.floor(i/6)*C,C,C)});
  });
}
export class ImpactTiles {
  constructor(parent, cap, label) {
    warm();
    this.box=new Container();
    this.box.label=label;
    this.box.eventMode='none';
    parent.addChild(this.box);
    this.cap=cap;
    this.count=0;
    this.peak=0;
  }
  begin() { this.count=0; }
  draw(name,x,y,w,h,a,angle=0,tint=0xffffff) {
    if (!(a>.015 && w>0 && h>0) || !cells[name] || this.count>=this.cap) return;
    let sp=this.box.children[this.count++];
    if (!sp) {
      sp=new Sprite(cells[name]);
      sp.anchor.set(.5);
      this.box.addChild(sp);
    }
    sp.visible=true; sp.texture=cells[name]; sp.position.set(x,y);
    sp.scale.set(w/C,h/C);sp.rotation=angle;sp.alpha=Math.min(1,a);sp.tint=tint;
  }
  end() {
    for (let i=this.count;i<this.peak;i++) this.box.children[i].visible=false;
    this.peak=this.count;
    this.box.visible=!!this.count;
  }
  clear() { this.begin(); this.end(); }
}
