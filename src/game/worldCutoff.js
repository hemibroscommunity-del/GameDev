// v2.3.7531: keep unverified world sheets behind their loaders. Build switch only. No network, save, gameplay or player appearance switch.
export const WORLD_CUTOFF = import.meta.env?.VITE_WORLD35_ONLY === '1';
