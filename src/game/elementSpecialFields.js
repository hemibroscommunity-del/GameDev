/* v2.3.7152: short-lived cosmetic records for tactical skills. Kept outside
 * game state so they cannot become a save, snapshot, or damage authority.
 * Both ends carry the real cast radius; no neutral cast allocates a record. */
const fields = new WeakMap();
const keys = new Set(['flame', 'frost', 'water', 'venom', 'stone', 'flora', 'storm', 'wind', 'dark', 'light']);
export function rememberElementField(S, kind, elem, x, y, radius, t0, count = 16) {
  if (!keys.has(elem) || !['pushback', 'heal'].includes(kind) || !Number.isFinite(x + y + radius + t0) || !(radius > 0)) return;
  let list = fields.get(S);
  if (!list) fields.set(S, list = []);
  if (list.length >= 8) list.shift();
  list.push({ kind, elem, x, y, radius: Math.min(600, radius), t0, count: Math.min(16, Math.max(1, count)), zone: S.currentZone });
}
export function elementFields(S, now) {
  const list = fields.get(S);
  if (!list) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].zone !== S.currentZone || now - list[i].t0 >= fieldDuration(list[i])) list.splice(i, 1);
  }
  if (!list.length) { fields.delete(S); return null; }
  return list;
}
export function fieldDuration(f) { return f.kind === 'heal' ? 650 : 460; }
export function clearElementFields(S) { fields.delete(S); }
