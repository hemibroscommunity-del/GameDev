/* v2.3.7540: land art only, preserving old hub, water and Studio routes. */
const PAINTED_LANDS = /^(?:frost|ember|sky|hollows|thunder|tidal|mist|verdant)-[1-4]$/;
export function groundMaterialPaintEnabled(search, liveArt) {
  return !!liveArt && !/(^|[?&])materialpaint=(0|off|false)(&|$)/.test(search);
}
export function groundMaterialPaintId(enabled, id) {
  return enabled && (PAINTED_LANDS.test(id) || id.startsWith('border-') || id === 'lava' || id === 'gravel');
}
export function groundMaterialAddress(enabled, id, version, legacy) {
  return groundMaterialPaintId(enabled, id) && (version === 'A' || version === 'B')
    ? `/material-preview/world/ground/${id}-${version}.png?v=7540` : legacy;
}
