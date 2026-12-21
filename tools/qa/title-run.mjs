// Exercise the shared title and loading-screen motion without a browser or DOM.
// From the repo root run node tools/qa/title-run.mjs
import assert from 'node:assert/strict';
import { drawRunner, runnerFeet, roadTexturePosition } from '../../src/rendering/titleRun.js';

const close = (a,b) => Math.abs(a-b)<1e-6;

// Capture the projected pivots and cuff tips from the actual atlas draws.
// Track the canvas transform so moving a grip off its wrist fails this test.
function frame(time,outfit=0) {
  const stack=[], pose={};
  let m=[1,0,0,1,0,0];
  const point=(x,y)=>({ x:m[4]+m[0]*x+m[2]*y, y:m[5]+m[1]*x+m[3]*y });
  const g={
    save(){stack.push(m);},
    restore(){m=stack.pop();},
    translate(x,y){
      const p=point(x,y);
      m=[...m.slice(0,4),p.x,p.y];
    },
    rotate(angle){
      const [a,b,c,d,x,y]=m, s=Math.sin(angle), h=Math.cos(angle);
      m=[a*h+c*s,b*h+d*s,c*h-a*s,d*h-b*s,x,y];
    },
    scale(x,y){
      const [a,b,c,d,e,f]=m;
      m=[a*x,b*x,c*y,d*y,e,f];
    },
    createLinearGradient(){return {addColorStop(){}};},
    beginPath(){}, closePath(){}, arc(){}, moveTo(){}, lineTo(){}, clip(){},
    bezierCurveTo(){}, quadraticCurveTo(){}, fill(){}, stroke(){},
    drawImage(sheet,x,y,w,h,dx,dy){
      assert.ok(m.every(Number.isFinite),'finite projection');
      const origin=point(0,0), side=origin.x<400 ? 'L' : 'R';
      if (sheet==='heads') {
        assert.equal(x/288+4*y/268,outfit);
        pose.head=origin;
      } else if (x===0 && y===368) {
        pose.handL=origin;
        pose.tip=point(dx+8,dy+7);
      } else if (x===436) pose.handR=origin;
      else if (x===261) pose['wrist'+side]=point(0,dy+h);
      else if (x===360) pose['knee'+side]=origin;
      else if (x===665 && y===548) pose['boot'+side]=origin;
      else if (x===0 && y===0) pose.chest=origin;
    },
  };
  drawRunner(g,'metal','heads',time,outfit);
  assert.equal(stack.length,0);
  assert.deepEqual(m,[1,0,0,1,0,0]);
  return pose;
}

const frames=1000, duration=2/3;
const start=frame(0), half=frame(duration/2);
assert.deepEqual(frame(16),start);
for (let i=0;i<12;i++) assert.deepEqual(frame(0,i),start);
assert.ok(start.handR.y+70<start.handL.y && half.handL.y+70<half.handR.y,
  'the arm opposite the landing foot drives forward');
assert.ok(frame(.12*duration).chest.y>frame(.4*duration).chest.y+20,
  'compress under load and rise in flight');
console.log('ok  All twelve outfits share the stride and both arms counter the legs');

let previous=start;
for (let i=0;i<=frames;i++) {
  const time=i/frames*duration, pose=frame(time), feet=runnerFeet(time);
  assert.ok(feet[0].side===-1 && feet[1].side===1 && close(Math.abs(feet[1].phase-feet[0].phase),.5));
  assert.ok(!feet.every(f=>f.planted),'no double support in a run');
  for (const f of feet) {
    const side=f.side===-1 ? 'L' : 'R';
    const hand=pose['hand'+side], wrist=pose['wrist'+side], boot=pose['boot'+side];
    assert.ok(close(wrist.x,hand.x) && close(wrist.y,hand.y),'hand attached to forearm');
    assert.ok(close(boot.x,f.x) && boot.y<=f.y-f.lift+.001 && boot.y>=f.y-f.lift-22.001,
      'boot and sole follow the shadow');
    if (f.planted) {
      assert.ok(close(f.lift,0) && close(f.y,528+212*f.scale) && close(boot.y,f.y));
      assert.ok(close((f.x-400)/f.scale,53*f.side),'no lateral slip');
      assert.ok(close(960-960/f.scale,100-1200*f.phase*duration),'ground speed at contact');
    } else assert.ok(f.lift>=0);
  }
  assert.equal(Object.keys(pose).length,11);
  for (const [part,p] of Object.entries(pose)) {
    const last=previous[part];
    assert.ok(p.x>0 && p.x<800 && p.y>0 && p.y<800,part+' in frame');
    assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<2,part+' continuous at sample '+i);
  }
  previous=pose;
}
for (const phase of [.37,.87]) {
  assert.ok(runnerFeet(phase*duration).every(f=>f.lift>0),'both feet airborne between strikes');
}
console.log('ok  Two grounded steps, two flights, connected wrists and continuous joints over 1,000 samples');

// A correct stride can still look backwards if the stones travel towards
// the viewer. Follow the same stone from heel strike through toe-off.
for (let step=0;step<48;step++) {
  const start=step/3;
  const atStrike=runnerFeet(start + 1e-8)[step%2];
  const stone=roadTexturePosition(atStrike.scale,start + 1e-8);
  for (let tick=1;tick<48;tick++) {
    const time=start+tick/240, f=runnerFeet(time)[step%2];
    assert.ok(f.planted && f.y<atStrike.y,'boot recedes toward the horizon');
    const diff=roadTexturePosition(f.scale,time)-stone;
    assert.ok(close(diff,Math.round(diff)),'planted boot stays on the same stone');
  }
}
assert.ok(close(roadTexturePosition(1,0),roadTexturePosition(1,16)));
console.log('ok  Road and boots stay together for 48 footfalls and across the 16-second seam');
