// v2.3.6655: load the controller and the worker's capability switch in
// one client bundle, as on a phone. Capture the existing action transport.
export { setAbilitiesEnabled } from '../../../src/data/abilities.js';
export { setActionTransport } from '../../../src/game/actions.js';
export { setManualCombat } from '../../../src/game/manualCombat.js';
export { swordDown, swordMove, swordFrame, swordLift } from '../../../src/game/swordStick.js';
export { shieldDown, shieldMove, shieldLift } from '../../../src/game/shieldToggle.js';
export { strokeTarget } from '../../../src/game/targetSkill.js';
export { combatShortcut } from '../../../src/game/combatShortcut.js';
