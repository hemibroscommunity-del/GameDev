// v2.3.7531: keep unverified world sheets behind their loaders. Build switch only. No network, save, gameplay or player appearance switch.
export const WORLD_CUTOFF = import.meta.env?.VITE_WORLD35_ONLY === '1';

// Menus also request portraits directly, outside the world page loader.
export function npcMarkerUrl(src) {
  const label = src.split('/').pop().split(/[.?]/)[0].replace(/-(head|walk.*)$/, '').replace(/[^a-z0-9-]/gi, '');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">' +
    '<rect width="128" height="128" fill="#29547a"/><text x="64" y="68" fill="white" text-anchor="middle" font-size="12">' +
    (label || 'NPC') + '</text></svg>';
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
