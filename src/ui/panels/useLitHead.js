/* ═══ v2.3.7126 (card LIT, PR 24): A TOWNSPERSON'S HEAD IN A WINDOW, LIT ═══
 * The talking windows' heads (NpcDialogue.jsx, the shopkeeper's, Ace's, the
 * quest's done card) shown lit, as the player's own portrait is: the address
 * an <img> shows for a head (`url`, npcArtUrl's) -> { src, hidden }.  While
 * its lit picture is made (rendering/litHead.js) the head is hidden, never
 * shown flat and then lit; past HEAD_WAIT_MS, or where the portraits are flat
 * (`?litportrait=0`, `?lit=0`), the head as before. */
import { createElement, useEffect, useState } from 'react';
import { litHeadUrl, litHeadsOn, HEAD_WAIT_MS } from '@/rendering/litHead.js';

export function useLitHead(url) {
  const want = !!url && litHeadsOn();
  const [st, set] = useState({ url: null, lit: null, waited: false });
  useEffect(() => {
    if (!want) return undefined;
    let alive = true;
    const t = setTimeout(() => { if (alive) set((s) => (s.url === url && s.lit ? s : { url, lit: null, waited: true })); }, HEAD_WAIT_MS);
    litHeadUrl(url).then((u) => { clearTimeout(t); if (alive) set({ url, lit: u, waited: true }); });
    return () => { alive = false; clearTimeout(t); };
  }, [url, want]);
  if (!want) return { src: url, hidden: false };
  if (st.url === url && st.lit) return { src: st.lit, hidden: false };
  return { src: url, hidden: !(st.url === url && st.waited) };
}

/** An <img> of a townsperson's head, lit: `src` the head's address (npcArtUrl's), the rest the <img>'s own props
 *  (a style merged, hidden while its lit picture is made). */
export function LitHeadImg(props) {
  const { src, style, ...rest } = props;
  const h = useLitHead(src);
  return createElement('img', { ...rest, src: h.src, 'data-lit-head': h.src && h.src !== src ? '1' : '0',
    style: h.hidden ? { ...(style || {}), visibility: 'hidden' } : style });
}
