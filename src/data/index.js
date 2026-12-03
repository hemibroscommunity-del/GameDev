/* ═══ DATA BARREL — re-exports all game data modules ═══ */
export * from './constants.js';
export * from './zones.js';
export * from './elements.js';
export * from './buildings.js';
export * from './lifeSkills.js';
export * from './effects.js';
export * from './items.js';
export * from './gameSystems.js';
export * from './joinGate.js';   /* v2.3.2388: why Enter Bro Town is refusing */
export * from './prog3.js'; /* v2.3.1660: trained-skill combat rebuild mirror */
export * from './abilities.js'; /* v2.3.1733: stamina abilities + milestone ladder mirror */
export * from './shards.js';
/* v2.3.7041 (card TRE part 3, merging main's line A, 12-03): the bow's and staff's reach (card PTS PR 10)
   reach BroTown through the barrel -- an import line fewer there, BroTown's statements being at their
   line (four-lines); named, so a star export elsewhere can never shadow them */
export { rangedBasePx, bowReachPx, staffReachPx } from './rangedReach.js';
