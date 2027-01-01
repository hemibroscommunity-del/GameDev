// Source-timed movement cells. Read only the stock entity pass and its exact clock.
export function motion(S, display, now, stride, previous, tracking=false) {
  const p=S.player, pose=display?._animPose;
  if (!p || !display?.visible || (!display._spriteBody?.visible&&!tracking) || !(S.rpg?.hp>0) ||
      ('hp' in p && !(p.hp>0)) || S._dying || (!tracking&&(S.isSwinging || S._swordSwinging)) ||
      S._bashPose || S._bashDash || S._shieldUp || S._blockPose || S._dodgeRoll ||
      S._ride?.on || S._jump || S._climb?.on || S._farmWork || S._firemaking ||
      S._extraction || display._jogAir || display._jumpLift>0 || !Number.isFinite(now)) return null;
  const moving=pose==='jog' && Math.hypot(p.vx,p.vy)>0;
  if (!moving && (pose!=='stand' || p.vx!==0 || p.vy!==0)) return null;
  const aimed=moving && S._facingSrc==='aim';
  if (moving && (!stride || stride.S!==S || stride.display!==display || stride.now!==now)) return null;
  const angle=aimed ? S._aimAngle : moving ? Math.atan2(p.vy,p.vx) : S._facingAngle;
  if (!Number.isFinite(angle)) return null;
  const heading=(Math.round(angle*8/Math.PI)%16+16)%16;
  const start=previous?.pose===pose ? previous.start : now;
  const elapsed=(now-start)*30/1000;
  if (elapsed<0) return null;
  let index=22;
  if (aimed) {
    if (!(stride.cycle>0) || !Number.isFinite(stride.cycle) || !Number.isFinite(stride.clock) ||
        stride.clock<0 || typeof stride.back!=='boolean') return null;
    const raw=Math.floor(stride.clock/stride.cycle*22)%22;
    index=stride.back ? 21-raw : raw;
  } else if (moving) {
    index=elapsed<4 ? 23+Math.floor(elapsed) : (3+Math.floor(elapsed))%22;
  } else if ((previous?.pose==='jog'||previous?.settling) && elapsed<5) {
    index=[7,26,25,24,23][Math.floor(elapsed)];
  }
  return {heading,index,pose,start,settling:!moving && index!==22};
}
