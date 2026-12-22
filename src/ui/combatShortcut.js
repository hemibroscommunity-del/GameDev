// v2.3.6655: Read the live fight on lift. A swipe claims at most one
// action. In particular a refused close Special never turns into a dash.
import { abilityStatus, castAbility, maybeSwordDash } from '../game/abilities.js';
import { latchTo, sightView, twoButtonsLive } from '../game/latch.js';
import { specialAttack } from '../game/playerActions.js';
import { strokeTarget, skillTarget } from '../game/targetSkill.js';
import { updateTargeting } from '../game/targeting.js';

export function combatShortcut(S, gesture, angle) {
  if (!S) return false;
  const view = sightView(S, S._viewW, S._viewH);
  const pick = strokeTarget(S, gesture, angle, view);
  if (!pick || S._bashDash || S._whirlWindup || S._playerStunUntil > Date.now()) return false;
  const { kind, target } = pick;
  if (kind === 'special') {
    const before = S._lastSwipe;
    specialAttack(S);
    return S._lastSwipe !== before;
  }
  if (kind === 'sworddash') return maybeSwordDash(S, target);
  if (kind === 'bash') return castAbility(S, kind, target);

  // Whirlwind needs a combat lock. When it opens a fight the two-button
  // controller can acquire one just like Charge, without starting auto.
  const st = abilityStatus(S, kind);
  if (!st.visible || !st.equipped || st.cdLeft > 0 || !st.afford) return false;
  if (!S.lockedTarget) {
    if (twoButtonsLive()) latchTo(S, 'active', target.id);
    updateTargeting(S);
  }
  return !!skillTarget(S, kind) && castAbility(S, kind);
}
