import { shirtStyles } from '../../data/paintedStyles.js';
export { shirtStyles };
// All outfits share the tee's pose-specific silhouette. Only these eight
// creator IDs have a fabric map. No remote appearance string becomes a URL.
const names = new Set(shirtStyles.map(s => s.id));
export const shirtStyle = id => names.has(id) ? id : null;

// An explicit gear slot controls visibility. Older peers only send the look.
export function wornShirt(slot, id) {
  const worn = slot === undefined ? id : slot;
  return worn && worn !== 'none' ? shirtStyle(id) || 'tshirt' : 'none';
}
