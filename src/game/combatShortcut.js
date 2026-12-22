// v2.3.6655: Read the live fight on lift. A swipe claims at most one
// action. In particular a refused close Special never turns into a dash.
import { abilityStatus, castAbility, maybeSwordDash } from './abilities.js';
import { latchTo, twoButtonsLive } from './latch.js';
import { specialAttack } from './playerActions.js';
import { strokeTarget, skillTarget } from './targetSkill.js';
import { updateTargeting } from './targeting.js';

export function combatShortcut(S, gesture, angle) {
  const pick = strokeTarget(S, gesture, angle);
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
