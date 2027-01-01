// Not linked into release until the preloader and shared caster can commit together.
import { createPort } from './port.mjs';
import { currentLook } from './appearance.mjs';
export function bronzeClient(options) {
  return createPort({...options, look:currentLook});
}
