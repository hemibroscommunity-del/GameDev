import assert from 'node:assert/strict';
import { startImpact, swingElapsed, impactWeight, reactionElapsed, readImpact } from '../../src/game/impactFeel.js';

const player = Object.freeze({ swingTimer: 1000 });
const target = () => Object.freeze({ _hitAnimStart: 1120, _hitAnimEnd: 1520, curHp: 32, x: 40, y: 8 });
const a = target(), b = target(), c = target();
const sword = { mine: true, weapon: 'sword', heavy: true };
startImpact(player, a, 0, sword, 1120);
startImpact(player, b, -Math.PI / 2, { ...sword, perfect: true }, 1140);
startImpact(player, c, 0, { ...sword, mine: false }, 1120);
assert.equal(readImpact(c,1120),null);
assert.equal(swingElapsed(player,118),118);
assert.equal(swingElapsed(player,186),120);
assert(swingElapsed(player,193)>120, 'cleave does not restart the hold');
assert.equal(swingElapsed(player,300),300);
assert.equal(swingElapsed({ swingTimer: 1200 },150),150);
assert.equal(readImpact(a,1120).white,true);
assert.equal(readImpact(a,1150).white,false);
assert.equal(reactionElapsed(a,1188),0);
assert(readImpact(a,1212).dx>3.5);
assert.equal(readImpact(a,1212).dy,0);
assert(readImpact(b,1230).dy < -4);
assert(readImpact(a,1280).dx<2);
assert.equal(readImpact(a,1340),null);
assert(reactionElapsed(a,1340)<220, 'pose still catches up after the skid');
assert.equal(reactionElapsed(a,1520),400);
assert.equal(readImpact(a,1520),null);
assert.equal(impactWeight({weapon:'arrow'}),18);
assert.equal(impactWeight({weapon:'splash'}),0);
assert(impactWeight({weapon:'bolt',light:true})<impactWeight({weapon:'bolt'}));
assert(impactWeight({weapon:'bolt'})<impactWeight(sword));
for (const w of ['arrow','bolt','sword']) {
  const m=target(), strike={crit:false};
  startImpact(player,m,.2,{weapon:w,mine:true,strike},1120);
  const first=readImpact(m,1120).hold;
  const times=[];
  for(let ms=0;ms<=400;ms++){
    if(ms===46)strike.crit=true;
    const p=readImpact(m,1120+ms);
    if(p)assert.equal(p.hold,first);
    times.push(reactionElapsed(m,1120+ms));
  }
  assert(times.every((v,i)=>v>=0&&v<=400&&(!i||v>=times[i-1])));
  assert.equal(times[400],400);
}
console.log('PASS visual hitstop, independent targets, flash duration, directional recoil, no rewind, original end times');
