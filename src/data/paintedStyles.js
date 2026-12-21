import { wardrobe } from './wardrobe.js';
// Picker labels and persistent appearance IDs for the painted Bro.
export const eyeStyles = [
  { id: 'fierce', name: 'Fierce' },
  { id: 'happy', name: 'Happy' },
  { id: 'wink', name: 'Wink' },
  { id: 'feline', name: 'Wildcat' },
  { id: 'storm', name: 'Storm' },
  { id: 'starlit', name: 'Starlight' },
  ...wardrobe.eyes,
];
export const beardStyles = [
  { id: 'handlebar', name: 'Handlebar' },
  { id: 'walrus', name: 'Walrus' },
  { id: 'van-dyke', name: 'Van Dyke' },
  { id: 'boxed', name: 'Short Box' },
  { id: 'chops', name: 'Mutton Chops' },
  { id: 'forked', name: 'Forked' },
  { id: 'sage', name: 'Sage' },
  { id: 'braided', name: 'Braided' },
  ...wardrobe.beards,
];
export const shirtStyles = [
  { id: 'ranger', name: 'Ranger' },
  { id: 'royal', name: 'Royal' },
  { id: 'sailor', name: 'Sailor' },
  { id: 'smith', name: 'Smith' },
  { id: 'duelist', name: 'Duelist' },
  { id: 'arena', name: 'Arena' },
  { id: 'outlaw', name: 'Outlaw' },
  { id: 'runic', name: 'Runic' },
  // v2.3.7430: These three fabrics share the tee's directional fits and dyes.
  { id: 'chef', name: 'Chef' },
  { id: 'bolt', name: 'Bolt' },
  { id: 'overalls', name: 'Overalls' },
  ...wardrobe.shirts,
];
