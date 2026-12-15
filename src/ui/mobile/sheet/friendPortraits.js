/* v2.3.1323 (ChatGPT Friends round): head-and-shoulders portraits for
   friend rows — "actual character portrait; use the initial only as a
   fallback".  Peers in S.others carry their full cosmetic set (the
   entity renderer draws them from it), so the same portraitDataUrl
   pipeline that renders YOUR Hero bust renders theirs.

   In-memory cache keyed by friend id; regenerated only when the
   cosmetic signature changes (a friend swapping hats mid-session
   updates on the next render pass).  Session-scoped by design — data
   URLs are too heavy for localStorage, so OFFLINE friends (no peer
   entry) fall back to the initial disc, which the spec allows. */
import { portraitDataUrl, portraitOptsFromPeer } from '../../../rendering/characterPortrait.js';   /* v2.3.2690: + the shared recipe */

const _CAP = 48;
const cache = Object.create(null); /* fid -> { key, url, pending, at } */
const _now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
function _evictIfOver() {
  const keys = Object.keys(cache);
  if (keys.length <= _CAP) return;
  let oldest = keys[0], minAt = cache[oldest].at || 0;
  for (let i = 1; i < keys.length; i++) {
    const at = cache[keys[i]].at || 0;
    if (at < minAt) { minAt = at; oldest = keys[i]; }
  }
  delete cache[oldest];
}

export function friendPortrait(fid, peer, onReady) {
  const c = cache[fid];
  if (c) c.at = _now();
  if (!peer) return (c && c.url) || null;
  /* ═══ v2.3.2690: THE SHARED RECIPE, AND THE KEY IS WHAT IT DRAWS ═══
     This tile kept its own hand-written copy of "somebody else's portrait"
     after InspectPlayerPanel's was extracted (portraitOptsFromPeer,
     v2.3.2193), and the copy is the shape that recipe's note warns about: it
     never learned the face or arm tattoo (or the cape), and an absent drawing
     is filled from THIS device's own -- so every friend wore your face
     tattoo.  One recipe now, and the cache key is the recipe's own output,
     so a field added there is in the key the same day. */
  const opts = portraitOptsFromPeer(peer);
  const key = JSON.stringify(opts);
  if (c && (c.key === key || c.pending === key)) return c.url || null;
  cache[fid] = { ...(c || {}), pending: key, at: _now() };
  _evictIfOver();
  portraitDataUrl(opts, true).then(url => {
    if (url) { cache[fid] = { key, url, at: _now() }; _evictIfOver(); if (onReady) onReady(); }
    else if (cache[fid]) cache[fid].pending = null;
  }).catch(() => { if (cache[fid]) cache[fid].pending = null; });
  return (c && c.url) || null;
}
