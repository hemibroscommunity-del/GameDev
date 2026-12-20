/* ═══ v2.3.3407: THE SCREENS THE UI REVIEW VISITS, IN ORDER ═══
 *
 * Each state is one picture per view (capture.mjs).  `run(ctx)` gets the
 * screen there and returns nothing on success; a thrown error, or a returned
 * string, is the reason it was SKIPPED -- written into the bundle, never a
 * stop: a review with one screen missing is still a review.
 *
 *   id      the file name (NN-id.jpg), kebab-case
 *   group   the section it is listed under
 *   title   what it is, in a few words
 *   about   one or two sentences for whoever reads the picture (ChatGPT):
 *           what the screen is for, what is on it, how the player got there
 *   views   (optional) only in these views
 *   pre     (optional) true for the screens before the world (the door and
 *           the creator): run before enterWorld
 *   settle  (optional) ms to wait after run() before the picture (default 900)
 *
 * The order matters: a state may rely on what an earlier one did (the quest
 * accepted, the tools granted).  Everything opened is closed by the runner's
 * closeAll() before the next state, unless `keep` is set.
 */
import * as H from '../mp/harness.mjs';

/* ── small helpers every state uses (ctx carries P and the worker) ── */
const evalIn = (P, fn, arg) => P.page.evaluate(fn, arg);
const wait = (P, ms) => P.page.waitForTimeout(ms);
/* v2.3.7260: a state that steps into the former look (`ui2=0`) and back returns
   to the RUN's look (capture.mjs LOOK): the new frame under `--look=new`, the
   game's default (no `ui2=`) otherwise -- it set `ui2=1` here, which pinned every
   later screen of a default run to the new frame */
function backToLook(u, look) {
  if (look === 'new') u.searchParams.set('ui2', '1');
  else u.searchParams.delete('ui2');
}
/* v2.3.7260: and a state that wants the former look asks it through here: the
   game's default IS the former look, so a default run changes nothing (and
   reloads nothing: reEnter below) */
function formerLook(u, look) {
  if (look === 'new') formerLook(u, P.look);
  else u.searchParams.delete('ui2');
}
/* ═══ v2.3.7260: A RELOAD WALKS BACK INTO THE WORLD ═══
   A state that changes a switch reloads the page, and since v2.3.2447 nobody
   walks in by themselves: the reload lands on the login door ("Continue",
   "Create character"), and the review photographed that door for every state
   after the first reload (the 2026-12-15 trial: 61 onward).  This goes to the
   new address only when it differs from the page's, then takes the door as the
   same device coming back (harness enterWorld: Continue, its row) and waits
   for the world and its arrival banners, as the run's first entry does. */
async function reEnter(P, u) {
  const to = u.toString();
  if (to === P.page.url()) return;
  await P.page.goto(to, { waitUntil: 'domcontentloaded' });
  await H.enterWorld(P, 240000);
  await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }),
    (v) => v.zone === 'wheel' && !v.loading, { timeout: 150000, label: 'back in the world' }).catch(() => {});
  await clickText(P, /skip tutorial/i).catch(() => {});
  await bannersGone(P).catch(() => {});
}
const busRaw = (P, method, id) => evalIn(P, ([m, i]) => {
  const b = window.__broDashPanelBus;
  if (!b || typeof b[m] !== 'function') return 'no dashboard bus';
  b[m](i);
  return null;
}, [method, id]);
/* v2.3.7260 (card UIR): A PAGE OPENS AS A PLAYER OPENS IT, UNFOLDED.
   The review folds the band between screens (capture.mjs closeAll), and a
   page opened through the bus from outside the page stayed folded: the
   review photographed the Bro, Codex, More, Ranks and Settings pages squeezed
   under the button row at the foot of the screen.  A player never sees that:
   a real tap on the row's button, or on the HUD's portrait, from a folded
   band opens the page unfolded (both checked by hand, 2026-12-15).  So a
   page opens from the bar by a real press: its own button on the row where
   it has one, else the More button to unfold the band first (Bro's page
   too: the row's Bro is the band at rest); then the bus names the exact
   page (open is idempotent, and drills keep the band as it is). */
async function pressOpen(P, id) {
  await busRaw(P, 'toBar');
  await wait(P, 250);
  const shown = (sel) => evalIn(P, (s0) => Array.from(document.querySelectorAll(s0)).some((x) => {
    const r = x.getBoundingClientRect();
    return r.width > 8 && r.height > 8 && r.top >= 0 && r.bottom <= innerHeight;
  }), sel).catch(() => false);
  const own = '[data-nav="' + id + '"]';
  let sel = null;
  if (await shown(own)) sel = own;
  else if (await shown('[data-nav="more"]')) sel = '[data-nav="more"]';   /* (not the portrait: a coach card's scrim can sit over it) */
  /* a state's one-shot ask of Bro's page (heroSectionBus: the card, the
     Equipment window) is taken by the page that renders next, so the press
     would spend it on More: asked again after it, for the page it was for
     (else Bro opened on Points, the test character's points waiting) */
  const ask = await evalIn(P, () => { const h = window.__btHeroSection; return h && h.peek ? h.peek() : null; }).catch(() => null);
  if (sel) { await tapSel(P, sel).catch(() => {}); await wait(P, 500); }
  if (ask) await evalIn(P, (a) => { const h = window.__btHeroSection; if (h && !h.peek()) h.request(a.section, a.cat || undefined); }, ask).catch(() => {});
  return busRaw(P, 'open', id);
}
const bus = (P, method, id) => (method === 'open' ? pressOpen(P, id) : busRaw(P, method, id));
/* v2.3.6695 (card UI2-feats): a push with its entry's `sel` (a medal's id, a tree layer's path), as the pages do */
const busGoRaw = (P, a) => evalIn(P, (x) => {
  const b = window.__broDashPanelBus;
  if (!b || typeof b.go !== 'function') return 'no dashboard bus';
  b.open('hero');
  b.go(x);
  return null;
}, a);
/* v2.3.7260: ...from Bro's page opened as a player opens it (pressOpen) */
const busGo = async (P, a) => {
  const e = await pressOpen(P, 'hero');
  if (e) return e;
  return busGoRaw(P, a);
};
/* A real press where a player's finger (a phone) or mouse (a computer) would
   go: the game's tabs, rows and bag tiles answer pointer events, not a
   synthetic click.  P.view is set by the runner. */
export async function tapAt(P, x, y) {
  if (P.view && P.view.touch) await P.page.touchscreen.tap(x, y);
  else await P.page.mouse.click(x, y);
}

/* Press the control whose words match `re`: a real button first, else the
   smallest element showing those words that looks pressable (a pointer
   cursor) -- the game's tabs and rows are not all <button>s.  `scope` narrows
   the search (a CSS selector).  Scrolled into view, then pressed for real. */
const clickText = async (P, re, scope = null) => {
  const at = await evalIn(P, ([src, flags, sc]) => {
    const rx = new RegExp(src, flags);
    const root = sc ? Array.from(document.querySelectorAll(sc)) : [document.body];
    const vis = (b) => {
      const r = b.getBoundingClientRect();
      if (r.width < 3 || r.height < 3) return false;
      const cs = getComputedStyle(b);
      return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.pointerEvents !== 'none';
    };
    const words = (b) => (b.innerText || b.getAttribute('aria-label') || b.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
    const pool = [];
    for (const r0 of root) for (const b of r0.querySelectorAll('*')) pool.push(b);
    const buttons = pool.filter((b) => b.matches('button, [role="button"], [role="tab"], a[href]') && vis(b) && rx.test(words(b)));
    let pick = buttons[0] || null;
    if (!pick) {
      const any = pool.filter((b) => vis(b) && rx.test(words(b)) && getComputedStyle(b).cursor === 'pointer');
      const area = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; };
      any.sort((p1, p2) => area(p1) - area(p2));
      pick = any[0] || null;
    }
    if (!pick) return null;
    pick.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = pick.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, [re.source, re.flags, scope]);
  if (!at) return 'no control matching ' + re.source;
  await tapAt(P, at.x, at.y);
  return null;
};
/* the middle of the first visible element matching `sel`, pressed for real */
const tapSel = async (P, sel) => {
  const at = await evalIn(P, (s0) => {
    const el = Array.from(document.querySelectorAll(s0)).find((x) => {
      const r = x.getBoundingClientRect();
      return r.width > 8 && r.height > 8 && r.top >= 0 && r.bottom <= innerHeight;
    });
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel);
  if (!at) return 'nothing to press at ' + sel;
  await tapAt(P, at.x, at.y);
  return null;
};
const has = (P, sel) => evalIn(P, (s) => !!document.querySelector(s), sel);
/* where the dashboard's pages are: the band upright and on a computer, and
   sideways its own column (.bt-dashboard is display:none sideways --
   BottomDashboard's .bt-land-sheet) */
const DASH = '.bt-dashboard, .bt-land-sheet';
/* The dashboard band folded to its button row, as a new player has it: its fold
   chip pressed, as a player presses it, when it is open.  The bag's page opens
   the band, and left open it sat under every screen after it. */
/* v2.3.3460: the chip that SHOWS -- sideways the band's own chip is still in
   the page, hidden, and v2.3.3407 pressed it: "nothing to press at
   [data-dash-fold]", the sideways band-open picture never taken */
const foldChip = (P) => evalIn(P, () => {
  const shown = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 2 && r.height > 2 && cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const b = document.querySelector('[data-dash-fold]');
  if (shown(b)) return { sel: '[data-dash-fold]', v: b.getAttribute('data-dash-fold') };
  const l = document.querySelector('[data-land-fold]');
  if (shown(l)) return { sel: '[data-land-fold]', v: l.getAttribute('data-land-fold') };
  return null;
});
export async function foldBand(P) {
  const st = await foldChip(P);
  if (!st || st.v === 'min') return false;
  await tapSel(P, st.sel).catch(() => {});
  await wait(P, 700);
  return true;
}
/* ...and unfolded: the band's chip (upright, a computer), or sideways the
   column's own chip, ▴ (BottomDashboard's `data-land-fold`: sideways the rest
   state IS folded, and the chip opens the dashboard column) */
async function unfoldBand(P) {
  const st = await foldChip(P);
  if (!st) return 'no dashboard fold chip';
  if (st.v === 'min') { const e = await tapSel(P, st.sel); if (e) return e; await wait(P, 900); }
  return null;
}
/* v2.3.3481 (the 2026-10-19 UI review): the bag a PLAYER sees -- upright and
   on a computer the band at rest, unfolded (four across, BAG_VIEW_COLS);
   sideways the dashboard column.  open('bag') was the retired expanded bag
   page, which no button opens (v2.3.1654) and which fits five across at 390
   px: the review read its five columns as the game's bag. */
async function openBag(P, view) {
  /* v2.3.4152: only the old side column (?oneband=0) has the dashboard page;
     the one band, the default, is the band at rest on every view */
  if (view.id === 'landscape' && await evalIn(P, () => document.documentElement.getAttribute('data-orient') === 'landscape')) return bus(P, 'open', 'dashboard');
  await evalIn(P, () => { if (window.__broDashPanelBus) window.__broDashPanelBus.toBar(); });
  return unfoldBand(P);
}
/* v2.3.4151: the Gear tab is the band at rest (sideways the dashboard
   column): openBag's way, with nothing picked and no filter, so each Gear
   state starts from the same tab */
async function gearReset(P) {
  await evalIn(P, () => {
    const g = window.__btGearTab;
    if (!g) return;
    g.bus.afterChange(); g.bus.clearFilter(); g.bus.setMenu(false); if (g.bus.setMore) g.bus.setMore(false);
  });
}
async function openGear(P, view) {
  await gearReset(P);
  const e = await openBag(P, view);
  if (e) return e;
  await wait(P, 700);
  if (!(await has(P, '[data-gear-tab]'))) return 'no Gear tab on screen';
  return null;
}
/* v2.3.7260: a bag square by its key, brought into the bag's view first, as a
   thumb scrolls to it (tapSel presses only what shows); on a miss, the keys
   the bag has, so the report says why */
async function tapBagKey(P, sel) {
  await evalIn(P, (s0) => { const t = document.querySelector(s0); if (t) t.scrollIntoView({ block: 'nearest' }); }, sel).catch(() => {});
  await wait(P, 300);
  const e = await tapSel(P, sel);
  if (!e) return null;
  const keys = await evalIn(P, () => Array.from(document.querySelectorAll('[data-gear-bag] [data-bag-key]')).map((x) => x.getAttribute('data-bag-key')).slice(0, 12).join(' ')).catch(() => '');
  return e + ' (the bag has: ' + (keys || 'nothing') + ')';
}
/* v2.3.7260: the Test panel shut by its ✕, brought into view first: a box read
   low in the panel scrolls the ✕ off the top, tapSel pressed nothing, and the
   panel lay over every screen after it (Pets, in a 2026-12-15 trial) */
async function devClose(P) {
  await evalIn(P, () => { const x = document.querySelector('[data-dev-close]'); if (x) x.scrollIntoView({ block: 'nearest' }); }).catch(() => {});
  await wait(P, 200);
  const e = await tapSel(P, '[data-dev-close]').catch(() => 'no');
  if (e) await evalIn(P, () => { const x = document.querySelector('[data-dev-close]'); if (x) x.click(); }).catch(() => {});
  await wait(P, 400);
}
/* the test kit's three weapons (a spare greatsword in the bag beside the one in
   hand) and its shield, for the compare picture */
async function gearKit(P, wsPort, myId) {
  if (!wsPort || !myId) return;
  await H.devOp(wsPort, 'kit', myId, { what: 'weapons' }).catch(() => {});
  await wait(P, 1200);
}
const S_ = (P, fn) => H.readState(P, fn);

/* Stand somewhere in the Wheel by walking there in hops the worker accepts
   (harness hopTo), with your BOOTS at (x, bootsY). */
export async function standAt(P, x, bootsY) {
  for (let k = 0; k < 4; k++) {
    const dy = await evalIn(P, () => {
      const S = window._gameState.current;
      const g = window.__btPlayerGround ? window.__btPlayerGround() : null;
      return g ? g.y - S.player.y : 0;
    });
    await H.hopTo(P, x, bootsY - dy, { step: 100, gap: 260, tries: 90 });
    await wait(P, 700);
    const g = await evalIn(P, () => (window.__btPlayerGround ? window.__btPlayerGround() : null));
    if (!g || Math.hypot(g.x - x, g.y - bootsY) < 14) return true;
  }
  return false;
}

async function nearestNode(P, type, skip = []) {
  return evalIn(P, ([t, sk]) => {
    const S = window._gameState.current, p = S.player;
    let best = null, d = Infinity;
    for (const n of S.gatherNodes || []) {
      if (n.nodeType !== t || !n.alive || (n.gatherLvl || 1) !== 1 || sk.includes(n.id)) continue;
      const dd = Math.hypot(n.x - p.x, n.y - p.y);
      if (dd < d) { d = dd; best = { id: n.id, x: n.x, y: n.y }; }
    }
    return best;
  }, [type, skip]);
}

async function doorOf(P, id) {
  const doors = await evalIn(P, () => (window.__btWheelTownDoors ? window.__btWheelTownDoors.doors() : []));
  return doors.find((d) => d.id === id) || null;
}

/* the dashboard's page by its id, opened as the rail opens it */
const dash = (id, title, about, extra) => Object.assign({
  id: 'dash-' + id, group: 'Dashboard', title, about,
  run: async ({ P }) => { const e = await bus(P, 'open', id); if (e) return e; },
}, extra || {});
/* a page under More (drilled, with its back button) */
const more = (id, title, about) => ({
  id: 'more-' + id, group: 'Dashboard: More', title, about,
  run: async ({ P }) => {
    const e = await bus(P, 'open', 'more');
    if (e) return e;
    await wait(P, 300);
    await bus(P, 'push', id);
  },
});
/* a building's window, as its door opens it (the room behind it loads first) */
const building = (panel, title, about, extra) => Object.assign({
  id: 'building-' + panel, group: 'Buildings (BroTown)', title, about, settle: 1600,
  run: async ({ P }) => {
    const ok = await evalIn(P, (p) => { if (!window.__btBuildingWindow) return false; window.__btBuildingWindow.open(p); return true; }, panel);
    if (!ok) return 'no building-window probe';
    /* the room picture behind the menu, if it has one */
    await evalIn(P, async () => {
      for (let i = 0; i < 40; i++) {
        const im = document.querySelector('[data-room] img, .bt-room img, img[src*="/world/interiors/"]');
        if (!im || (im.complete && im.naturalWidth > 0)) return;
        await new Promise((r) => setTimeout(r, 150));
      }
    }).catch(() => {});
  },
}, extra || {});

/* v2.3.3460: the arrival's banners out of the pictures -- the QUEST REWARD
   the setup's armour raises waits its turn behind the welcome plate, and
   v2.3.3407's "BroTown, nothing open" wore it.  BroTown publishes when the
   banner on screen, or the last one queued, will be gone. */
async function bannersGone(P, maxMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const busy = await evalIn(P, () => {
      const until = typeof window.__btQuestMsgUntil === 'function' ? window.__btQuestMsgUntil() : 0;
      return until > Date.now() || !!document.querySelector('[data-quest-banner]');
    });
    if (!busy) return true;
    await wait(P, 300);
  }
  return false;
}

/* v2.3.3768: a stand-in party of four for the party chip's pictures: `open`
   true opens its list as a tap does (the device's choice), false leaves it
   folded, null takes the party away and forgets the choice */
const partyStub = (P, open) => evalIn(P, (o) => {
  const S = window._gameState && window._gameState.current;
  if (!S || !window._uiPanels) return 'no state';
  try { if (o) localStorage.setItem('bt_party_list', 'open'); else localStorage.removeItem('bt_party_list'); } catch (e) { /* private mode */ }
  window.dispatchEvent(new Event('bt-party-list'));
  if (o === null) { window._uiPanels.party(null); return null; }
  const z = S.currentZone;
  window._uiPanels.party({ id: 'party_demo', leader: S.myId, max: 4, members: [
    { id: S.myId, name: (S.rpg && S.rpg.name) || 'You', level: (S.rpg && S.rpg.level) || 1, hp: 90, maxHp: 100, zone: z },
    { id: 'bp_demo1', name: 'Rival Bro', level: 7, hp: 80, maxHp: 100, zone: z },
    { id: 'bp_demo2', name: 'Sandy', level: 5, hp: 45, maxHp: 100, zone: z },
    { id: 'bp_demo3', name: 'Moss', level: 4, hp: 15, maxHp: 100, zone: z },
  ] });
  return null;
}, open);

/* v2.3.3460: your sparring clones are the ids the worker's spar_state named
   (game/spar.js S._spar.ids), there once a tick has put them in S.others --
   v2.3.3407 looked for a `.spar` flag no player entry carries, and aimed with
   a _gameFns.sparAim that does not exist, so its fight was never aimed */
async function sparCloneId(P, timeout = 9000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const id = await evalIn(P, () => {
      const S = window._gameState.current;
      const ids = S && S._spar && S._spar.ids ? Array.from(S._spar.ids) : [];
      return ids.find((k) => S.others && S.others[k]) || null;
    });
    if (id) return id;
    await wait(P, 400);
  }
  return null;
}

/* v2.3.3481: a sword in your hand and a shield on your arm, as a player arms
   (the 2026-10-19 UI review, p11/spar-fight #1).  The Reviewer never put on
   the sword and shield tut_1 gives (both phone views' controls read "Weapon:
   Fists"), and with no weapon in hand the Special button stays away
   (SpecialButton.jsx specialButtonLive), with no shield on the arm the Shield
   button (shieldToggle.js shieldButtonLive) -- the fight's two buttons the
   screen is about.  The quest's own pieces when the bag holds them (a full
   run accepts tut_1 at quest-accepted), else the test panel's kit (a
   `--only` retake).  The sword through the game's own equip_request
   (harness equipWeapon); the shield the bag's way (ItemDetailPopup
   onEquipStashShield: off the stash onto the arm, and the worker told which,
   as shieldWear.js syncShieldWorn tells it). */
/* v2.3.4800: the timing bar's review pictures (v2.3.4590) are gone
   with the bar: readiness is on the blade now (docs/specs/sword-feel.md) */
async function armForFight(P, wsPort, myId) {
  let r = await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null);
  if (!r || !r.ok) {
    await H.devOp(wsPort, 'kit', myId, { what: 'weapons' }).catch(() => {});
    for (let i = 0; i < 24 && !(r && r.ok); i++) {
      await wait(P, 250);
      r = await H.equipWeapon(P, 'greatsword', 'weapon', 'melee').catch(() => null);
    }
  }
  const onArm = () => evalIn(P, () => {
    const S = window._gameState.current, R = S && S.rpg;
    if (!R) return false;
    if (R.shield) return true;
    if (!Array.isArray(R.shieldStash) || !R.shieldStash.length) return false;
    const sh = R.shieldStash.shift();
    R.shield = sh;
    if (S.channel && S._serverCaps && S._serverCaps.shieldwear) {
      const payload = (typeof sh.gid === 'string' && sh.gid) ? { gid: sh.gid }
        : { sig: [sh.name || '', sh.gearBase || '', sh.tierMult == null ? '' : sh.tierMult, sh.tier || ''].join('|') };
      try { S.channel.send({ type: 'shield_wear', payload }); } catch (e) { /* the next change reports it */ }
    }
    return true;
  });
  if (!(await onArm())) {
    await H.devOp(wsPort, 'kit', myId, { what: 'shield' }).catch(() => {});
    for (let i = 0; i < 24 && !(await onArm()); i++) await wait(P, 250);
  }
}

/* v2.3.6692 (card UI2-ranks): Ranks under the new dashboard, to a group and (optionally) one of its boards */
async function rankTo(P, group, board) {
  const e = await bus(P, 'open', 'leaderboard');
  if (e) return e;
  await wait(P, 500);
  const e1 = await tapSel(P, '[data-ranks-ui2="landing"] [data-rank-tile="' + group + '"]');
  if (e1) return 'no ' + group + ' door (' + e1 + ')';
  await wait(P, 500);
  if (!board) return null;
  const e2 = await tapSel(P, '[data-rank-tile="' + board + '"]');
  if (e2) return 'no ' + board + ' board (' + e2 + ')';
  await wait(P, 900);
  return null;
}

export const STATES = [
  /* ═══ BEFORE THE WORLD ═══ */
  {
    id: 'login-door', group: 'Before the game', pre: true, title: 'The login door',
    about: 'The first screen of the game: create a new character, or continue with a Login Key on a device that already has one.',
    run: async ({ P }) => {
      await P.page.waitForFunction(() => !!(document.querySelector('[data-tut="login-create"]') || document.querySelector('input.bt-cc-name')),
        null, { timeout: 45000, polling: 250 });
      await wait(P, 1500);
    },
  },
  {
    id: 'creator', group: 'Before the game', pre: true, title: 'Character creator',
    about: 'Making a new character: the bro on the left, the Trait Picker on the right (a wide Bro type button over tabs for hair, hats, skin, eyes, eyewear, beard, clothes), the name field and ENTER BRO TOWN.',
    run: async ({ P }) => {
      if (await has(P, '[data-tut="login-create"]')) {
        await H.uncoverDoor(P.page);
        await P.page.click('[data-tut="login-create"]');
      }
      await P.page.waitForSelector('input.bt-cc-name', { timeout: 30000 });
      await wait(P, 1800);
    },
  },
  /* v2.3.3526: 'hair' joins the list -- the creator opens on Skin now (the
     owner's "Go recommended"), so the opening shot no longer shows Hair.
     v2.3.3589: and 'species', a tab of its own (the owner: "Yes make species
     it's own button"); the creator opens on it, and Skin is the skin tones. */
  /* v2.3.3777: the 'species' tab reads "Bro type" (v2.3.3772, the owner:
     "Change species to bro type"); its id stays, as UI-DESIGN-NOTES and the
     review's packets key on it, and the tab is found by either word */
  ...['species', 'hair', 'hat', 'skin', 'eyes', 'eyewear', 'beard', 'shirt', 'pants', 'shoes'].map((t) => ({
    id: 'creator-tab-' + t, group: 'Before the game', pre: true, keep: true, title: 'Creator: ' + (t === 'species' ? 'Bro type' : t) + ' tab',
    about: 'The character creator with the "' + (t === 'species' ? 'Bro type' : t) + '" tab of the Trait Picker open.',
    run: async ({ P }) => {
      const r = await evalIn(P, (tt) => {
        const tabs = Array.from(document.querySelectorAll('button.bt-cc-tab'));
        const want = { species: /^(bro type|species)/i, hair: /^hair/i, hat: /hat/i, skin: /^skin/i, eyes: /^eyes/i, eyewear: /eyewear/i, beard: /beard/i, shirt: /shirt/i, pants: /pants/i, shoes: /shoes/i }[tt];
        const b = tabs.find((x) => want.test((x.innerText || x.getAttribute('aria-label') || '').trim()));
        if (!b) return 'no tab ' + tt + ' (have: ' + tabs.map((x) => (x.innerText || '').trim()).join(', ') + ')';
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        b.click();
        return null;
      }, t);
      if (r) return r;
      await wait(P, 700);
    },
  })),
  {
    id: 'creator-paint', group: 'Before the game', pre: true, title: 'Creator: the drawing editor',
    about: 'The editor the creator opens to draw on the character -- here a tattoo, from the Skin tab (the Shirt and Pants tabs open it for a worn shirt or trousers): canvas, brushes, colours, Done.',
    run: async ({ P }) => {
      await evalIn(P, () => {
        const b = Array.from(document.querySelectorAll('button.bt-cc-tab')).find((x) => /^skin/i.test((x.innerText || '').trim()));
        if (b) b.click();
      });
      await wait(P, 700);
      const ok = await evalIn(P, () => {
        const b = document.querySelector('.bt-cc-ink button');
        if (!b) return false;
        b.click();
        return true;
      });
      if (!ok) return 'no drawing card on the Skin tab';
      await wait(P, 1800);
    },
    after: async ({ P }) => {
      /* back to the creator: the editor's own Done */
      await evalIn(P, () => {
        const d = Array.from(document.querySelectorAll('button')).find((x) => /^done$/i.test((x.innerText || '').trim()));
        if (d) d.click();
      });
      await wait(P, 900);
    },
  },

  /* v2.3.4167: the drawing editor with MORE THAN ONE ready-made design on a
     canvas -- the owner's two flames on the pants -- the second held, so the
     Select row shows its Copy button and the layer row its Delete.  Undone on
     the way out, so the rest of the review's bro wears plain trousers. */
  {
    id: 'creator-paint-designs', group: 'Before the game', pre: true, title: 'Creator: two designs on the pants',
    about: 'The Pants editor with two ready-made Flame designs placed on the trousers, the second still held: Keep shape, Copy, Place and Cancel in the Select row; the layer row (To back, Back, Forward, To front, Delete) says "Layer 2 of 2 \u00b7 design".',
    run: async ({ P }) => {
      await evalIn(P, () => {
        const b = Array.from(document.querySelectorAll('button.bt-cc-tab')).find((x) => /pants/i.test((x.innerText || '').trim()));
        if (b) b.click();
      });
      await wait(P, 800);
      const ok = await evalIn(P, () => {
        const b = document.querySelector('.bt-cc-ink button');
        if (!b) return false;
        b.click();
        return true;
      });
      if (!ok) return 'no drawing card on the Pants tab';
      await wait(P, 1600);
      await evalIn(P, () => {
        const b = Array.from(document.querySelectorAll('.bt-paint-tabs .bt-cc-tab')).find((x) => /draw/i.test(x.textContent || ''));
        if (b) b.click();
      });
      await wait(P, 1600);
      for (let n = 0; n < 2; n++) {
        const opened = await evalIn(P, () => {
          const b = Array.from(document.querySelectorAll('.bt-paint-note button')).find((x) => /designs/i.test(x.textContent || ''));
          if (!b) return false;
          b.click();
          return true;
        });
        if (!opened) return 'no Designs button in the Pants editor';
        await wait(P, 700);
        const picked = await evalIn(P, () => {
          const s = Array.from(document.querySelectorAll('.bt-modal-scrim'));
          const g = s[s.length - 1];
          const t = g && Array.from(g.querySelectorAll('button')).find((b) => b.querySelector('canvas') && (b.textContent || '').trim() === 'Flame');
          if (!t) return false;
          t.click();
          return true;
        });
        if (!picked) return 'no Flame in the design gallery';
        await wait(P, 1000);
      }
    },
    after: async ({ P }) => {
      /* both flames off again (one Undo each), then the editor's own Done */
      for (let n = 0; n < 2; n++) {
        await evalIn(P, () => {
          const u = Array.from(document.querySelectorAll('.bt-paint button')).find((x) => /^undo$/i.test((x.innerText || '').trim()));
          if (u) u.click();
        });
        await wait(P, 500);
      }
      await evalIn(P, () => {
        const d = Array.from(document.querySelectorAll('button')).find((x) => /^done$/i.test((x.innerText || '').trim()));
        if (d) d.click();
      });
      await wait(P, 900);
    },
  },

  /* ═══ ARRIVING ═══ */
  {
    id: 'welcome', group: 'Arriving in BroTown', title: 'Welcome, first seconds in the world',
    /* v2.3.3481: no coach card -- none is shown over the welcome plate, and the
       review plays as a player who skipped the tutorial (capture.mjs) */
    about: 'A brand-new character just arrived in BroTown: the welcome plate (with Skip tutorial) over the world with the dashboard folded.  The review then plays on as a player who pressed Skip tutorial, so no tutorial coach card is in the screens after this one.',
    settle: 400,
    run: async ({ P }) => {
      for (let i = 0; i < 40; i++) {
        if (await has(P, '[data-quest-banner="welcome"]')) break;
        await wait(P, 250);
      }
    },
    after: async ({ P }) => {
      /* the review is of the game, not of the tutorial: skip it, as a player can */
      await clickText(P, /skip tutorial/i).catch(() => {});
      await evalIn(P, () => { try { localStorage.setItem('bt_tutorial_skipped', '1'); } catch (e) { /* */ } });
      await wait(P, 1200);
      await bannersGone(P);
    },
  },
  {
    id: 'hud', group: 'The world (HUD)', title: 'BroTown, nothing open',
    aboutDefault: 'The resting game screen in the town square, as a player has it (v2.3.6920 on: no top bar): at the top left your round portrait in its steel frame with the HP, MP and energy bars running out to its right (a tap on the portrait opens Bro; your name and level are the plate under your bro); at the top right the minimap with its name plate ("BroTown", "safe") and the alerts bell under it with its count; the townsfolk with their name plates and quest marks; the controls (the stick, the weapon slots, the jump and attack buttons); and the dashboard band at the foot: its button row (the fold chip, Bro, Points, Quests, Ranks, Codex, More) and, unfolded, the Bro tab at rest (the bag and your gold at the left, your bro with Info and Skills in the middle, the nine worn slots and the pet bar at the right).',
    about: 'The resting game screen in the town square: top bar (only the log-out door since v2.3.4183: the coins are in the Gear tab\'s header and the achievement points on the Bro card, a gain said as a "+12 gold" / "+5 AP" word under the bar; since v2.3.4113 nothing in its centre: the place and "safe" are on the minimap\'s name plate), the quest card just under the top bar (since v2.3.4163 no player frame: your HP and energy show over your bro\'s head and on the dashboard), the minimap with its name plate, the dashboard folded to its button row, and on a phone the controls appearing when touched (on a computer, the keyboard keys strip).',
    run: async ({ P }) => { await wait(P, 600); },
  },
  /* v2.3.6781 (card UI3, PR 2): the character HUD, top left -- the face, the
     name, "Lv N" and the gold bar of the weapon whose next level raises it;
     (v2.3.6790: no quest line under it, the HUD alone in the corner).  Its own row a layout: upright,
     sideways (compact, 176 x 48) and a computer. */
  { id: 'charhud', look: 'new', group: 'The world (HUD)', title: 'The character HUD, top left (upright)', views: ['portrait'],
    about: 'Top left under the top bar, opposite the minimap: your face (the dashboard\'s own portrait), your name and "Lv N" (the combat level) beside it, and under them a gold XP bar labelled with the weapon whose next level raises your combat level (its picture and its word, "45 / 120" in the bar). Nothing else always there (v2.3.6790, the owner: "Leave only character hud in top left corner"): no quest tracker over the world (the quests are on the Quests page; ?questline=1 brings the one line back), and the status chips and the party chip, when they show, right under the HUD. A tap anywhere on the HUD opens Bro. 184 x 52. No health or energy (the owner took those off the game screen, v2.3.4163). ?hud=0 gives back the old top left.',
    run: async ({ P }) => { await wait(P, 600); } },
  { id: 'charhud-side', look: 'new', group: 'The world (HUD)', title: 'The character HUD, top left (sideways)', views: ['landscape'],
    about: 'The same HUD on a phone held sideways: compact, 176 x 48, the face drawn 40 in its 44 px tap box; the status chips under it and the party chip beside it (no quest line: v2.3.6790), clear of the minimap.',
    run: async ({ P }) => { await wait(P, 600); } },
  { id: 'charhud-desk', look: 'new', group: 'The world (HUD)', title: 'The character HUD, top left (a computer)', views: ['desktop'],
    about: 'The same HUD on a computer playing wide (184 x 52): a click on it opens Bro and never swings; its tooltip says "Click to open Bro".',
    run: async ({ P }) => { await wait(P, 600); } },
  /* tag 6787 (card UI3, PR 8): the same HUD in the owner's pictures of
     2026-11-26 (on by default; ?hudart=0 the panel above) */
  { id: 'hudart', look: 'new', group: 'The world (HUD)', title: 'The character HUD in the owner\'s pictures (upright)', views: ['portrait'],
    about: 'Top left under the top bar, opposite the minimap, the owner\'s pictures: your face in a steel ring, your COMBAT level in the gold badge hanging under it, and to its right one steel bar: the weapon in your hand in its small ring, the green fill its progress to its next level, its LEVEL in the pill at the bar\'s right end; your name above the bar and "45 / 120" in it. A tap on the face opens Bro, on the bar that weapon\'s page. 184 x 52 under ?bighud=0 (bigger by default on a phone since tag 6847: bighud).',
    run: async ({ P }) => { await wait(P, 600); } },
  { id: 'hudart-side', look: 'new', group: 'The world (HUD)', title: 'The character HUD in the owner\'s pictures (sideways)', views: ['landscape'],
    about: 'The same on a phone held sideways, every piece at 92 % (169 x 48); the quest line and the status chips under it, the party chip beside it, clear of the minimap. Since tag 6847 these sizes are ?bighud=0\'s (bighud below is the default on a phone).',
    run: async ({ P }) => { await wait(P, 600); } },
  /* tag 6847 (card UI4): the owner, 2026-11-28, "Attack button and HUD need to
     be about twice as big" (game/bigHud.js; ?bighud=0 today's sizes) */
  { id: 'bighud', look: 'new', group: 'The world (HUD)', title: 'The HUD and Attack, bigger (upright)', views: ['portrait'],
    about: 'On a phone upright the character HUD (the face ring, the badge, the name, the weapon\'s bar) is drawn bigger, as wide as the room left of the minimap holds (at 390 wide 241 x 68, 1.31 times today\'s 184 x 52), and the controller\'s Attack button grows from its well as far as it stays clear of Jump or Block, the top row and the band (at 390 wide 71 px, 1.20 times today\'s 59), its touch box with it. Twice did not fit either way at 390: the owner\'s call (docs/UI-DESIGN-NOTES.md). ?bighud=0 gives today\'s sizes.',
    run: async ({ P }) => { await wait(P, 600); } },
  { id: 'bighud-side', look: 'new', group: 'The world (HUD)', title: 'The HUD and Attack, bigger (sideways)', views: ['landscape'],
    about: 'The same held sideways: the HUD at twice today\'s sideways size where the room over the stick\'s lobe holds it, the party chip beside it, the status chips under it; Attack as far as its neighbours allow. ?bighud=0 gives today\'s.',
    run: async ({ P }) => { await wait(P, 600); } },
  /* v2.3.6786 (card UI3, PR 7): the gold on the top bar, between BroTown and
     the daily spin (ZoneHeader.jsx, game/topGold.js).  Every layout. */
  { id: 'topbar-gold', look: 'new', group: 'The world (HUD)', title: 'The top bar: your gold, between BroTown and the daily spin',
    about: 'The top bar in the world: LOGOUT at the left, the BroTown logo centred on the screen, and to its right your gold (a coin and the number, as Gear says it: "9,999", "12.4K", "2.55M") just left of the free daily spin\'s button. The gold keeps its place when the spin\'s button is not shown; it takes no tap. `?topgold=0` takes it off the bar.',
    run: async ({ P }) => { await wait(P, 600); } },
  /* v2.3.3974: the top bar's place chip in its other two states (staged with
     window.__btPlaceHold: the chip and its window only, the worker never
     told), its window, and (until v2.3.4163) the player frame top-left.  v2.3.4113: the chip
     left the top bar; the minimap's name plate says it and takes the tap */
  {
    id: 'hud-pvp', group: 'The world (HUD)', title: 'No man\'s land on the minimap',
    aboutDefault: 'In No man\'s land the minimap\'s name plate says "No man\'s land 1" in red under the land\'s name. Nothing is said or played on the way in; the plate and the red line along the band show it, and a tap on the plate says who can attack you.',
    about: 'In No man\'s land the minimap\'s name plate says "No man\'s land 1" in red under the land\'s name (the top bar\'s centre is clear since v2.3.4113: the owner, "Remove name of town and "safe" or other designation from top bar"). Nothing is said or played on the way in; the plate and the red line along the band show it, and a tap on the plate says who can attack you.',
    run: async ({ P }) => { await evalIn(P, () => { window.__btPlaceHold = { nml: 1, red: 0 }; }); await wait(P, 700); },
    after: async ({ P }) => { await evalIn(P, () => { window.__btPlaceHold = null; }).catch(() => {}); await wait(P, 400); },
  },
  {
    id: 'nml-popup', group: 'The world (HUD)', title: 'The minimap plate\'s window (No man\'s land)',
    about: 'A tap on the minimap\'s name plate in No man\'s land: who can attack you here and exactly what a player kill would take ("your 2,550 gold and the 12 things in your bag"), the Bank to keep things safe, then the rules.',
    run: async ({ P }) => {
      await evalIn(P, () => { window.__btPlaceHold = { nml: 1, red: 0 }; });
      /* v2.3.7260: waited for, not timed (TRAPS §200: this box draws a few frames a second; a full run's
         600 ms found no plate to press and 700 more no window) */
      await P.page.waitForSelector('[data-plate-tap]', { timeout: 8000 }).catch(() => {});
      await wait(P, 300);
      await evalIn(P, () => { const b = document.querySelector('[data-plate-tap]'); if (b) b.click(); });
      await P.page.waitForSelector('[data-place-lead]', { timeout: 6000 }).catch(() => {});
      if (!(await has(P, '[data-place-lead]'))) return 'the plate\'s window did not open';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btInfoPopup) window.__btInfoPopup.close(); window.__btPlaceHold = null; }).catch(() => {}); await wait(P, 400); },
  },
  {
    id: 'hud-outlaw', group: 'The world (HUD)', title: 'Outlaw, on the minimap',
    about: 'While you carry the red skull (you attacked a player first) the minimap\'s name plate says "Outlaw · 18 min" in red; a tap on it says the minutes left and that a player kill now takes everything, worn gear too.',
    run: async ({ P }) => { await evalIn(P, () => { window.__btPlaceHold = { nml: 1, red: 18 }; }); await wait(P, 700); },
    after: async ({ P }) => { await evalIn(P, () => { window.__btPlaceHold = null; }).catch(() => {}); await wait(P, 400); },
  },
  {
    id: 'hud-band', group: 'The world (HUD)', title: 'BroTown, dashboard band open',
    about: 'The same screen with the dashboard band unfolded: the bag, what you have equipped and your combat skills at a glance (since v2.3.4152 the same band on every screen, sideways and on a computer too, its slots counted from the room it has).',
    run: async ({ P }) => unfoldBand(P),
    after: async ({ P }) => {
      /* folded again, as a new player has it: the screens of the world after
         this one show the world, and the dashboard's pages open the same way
         either way (its fold chip, as a player taps it) */
      await foldBand(P);
    },
  },
  {
    /* v2.3.3769: on a computer the dashboard's column folded to its strip --
       in the top bar's grey, an arrow at its middle (v2.3.3793: no OPEN) */
    id: 'hud-folded', group: 'The world (HUD)', title: 'BroTown, dashboard closed',
    /* v2.3.4152: the one band is the default -- every view folds the band to its button row */
    about: 'The same screen with the dashboard closed: on every screen (upright, sideways, a computer) the band folds to its button row and the world takes the room; OPEN, or I on a computer, brings it back. (The old side column, ?oneband=0, folds to a strip at the edge.)',
    run: async ({ P }) => { await foldBand(P); await wait(P, 400); },
  },
  {
    id: 'hud-controls', group: 'The world (HUD)', title: 'Controls in use',
    about: 'Walking with the left stick (a phone) or WASD (a computer): the movement stick and the contextual right button show while you play.',
    views: ['portrait', 'landscape', 'tablet'],
    run: async ({ P, view }) => {
      /* away from Mayor Bro first: walking into him opens his dialogue */
      await H.leaveNpc(P, 'mayor_bro').catch(() => {});
      await wait(P, 600);
      /* a real touch on the left half, held, while the picture is taken */
      const vp = view.viewport;
      const cdp = await P.ctx.newCDPSession(P.page);
      const x = Math.round(vp.width * 0.18), y = Math.round(vp.height * (view.id === 'landscape' ? 0.45 : 0.66));   /* v2.3.4152: sideways the world is above the band (a third of 390) */
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 41 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 26, y: y - 10, id: 41 }] });
      await wait(P, 700);
      return { release: async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); } };
    },
  },
  /* v2.3.4130: the weapon pill with all three weapons held, the bow in hand
     (written on the page: the picture, not the worker's say) */
  {
    id: 'hud-weapons', group: 'The world (HUD)', title: 'The weapon pill: three weapons, the bow in hand',
    about: 'The weapon pill centred at the foot of the world (the owner: "Put it centered bottom of screen area"): sword, bow and staff in three wells, the one in hand ringed in glowing gold in colour, the others grey. A tap or click on a grey well takes that weapon; on a computer the wells wear 1, 2 and 3.',
    run: async ({ P }) => {
      await evalIn(P, () => {
        const R = window._gameState.current.rpg;
        R.rangedWeapon = R.rangedWeapon || { type: 'bow', tier: 'common', gearBase: 'ww_pine', name: 'Pine Bow', quality: 'normal' };
        R.staffWeapon = R.staffWeapon || { type: 'staff', tier: 'common', gearBase: 'ww_pine', name: 'Pine Staff', quality: 'normal' };
        R.activeSlot = 'ranged';
      });
      await wait(P, 900);
    },
  },
  {
    id: 'near-mayor', group: 'The world (HUD)', title: 'Next to Mayor Bro',
    about: 'Walking up to a character with a quest to give: the ! badge over his head and the name plates.  A step closer and his dialogue opens by itself (a tap on him, or E on a computer, opens it too).',
    run: async ({ P }) => {
      await H.leaveNpc(P, 'mayor_bro').catch(() => {});
      /* close enough to talk, not on top of him (the proximity opener would open the dialogue) */
      await evalIn(P, () => {
        const S = window._gameState.current;
        const m = (S.npcs || []).find((n) => /mayor/i.test(n.name || n.id || ''));
        if (m) { S.player.x = m.x + 70; S.player.y = m.y + 60; }
      });
      await wait(P, 1200);
    },
  },
  {
    id: 'mayor-dialogue', group: 'Talking to characters', title: 'Mayor Bro talking',
    about: "Mayor Bro's dialogue: his portrait, his lines, and Next.  This is how every quest giver talks.",
    run: async ({ P }) => {
      const open = await H.approachNpc(P, 'mayor_bro').catch(() => false);
      if (!open) {
        /* a second tap (a phone) or click (a computer) on him -- v2.3.4105:
           never E or the right stick's tap, which never talk now */
        await H.talkToNpc(P, 'mayor_bro').catch(() => false);
        await wait(P, 900);
      }
      if (!(await H.npcDialogueOpen(P))) return 'the dialogue did not open';
    },
    keep: true,
  },
  {
    id: 'quest-offer', group: 'Talking to characters', title: 'A quest offered',
    about: 'The quest offer at the end of the dialogue: what the quest asks, its rewards, Accept.',
    keep: true,
    run: async ({ P }) => {
      await H.advanceNpcDialogue(P, { max: 14 }).catch(() => {});
      await wait(P, 700);
      if (!(await has(P, '.bt-qoffer'))) return 'no quest offer showed';
    },
  },
  {
    id: 'quest-accepted', group: 'Talking to characters', title: 'Quest accepted',
    about: 'After Accept: the QUEST ACCEPTED banner, and the quest pinned on screen with its objective.',
    settle: 500,
    run: async ({ P }) => {
      const r = await H.confirmQuestOffer(P).catch((e) => String(e));
      if (typeof r === 'string' && /error|timeout/i.test(r)) return r;
    },
    after: async ({ P }) => { await H.closeNpcDialogue(P).catch(() => {}); await H.leaveNpc(P, 'mayor_bro').catch(() => {}); },
  },
  /* v2.3.3925: the big arrow the first time a weapon is handed over (ui/guideArrow.js) */
  {
    id: 'guide-arrow', group: 'Talking to characters', title: 'The big arrow, the first weapon',
    about: 'Just after the first quest hands over the sword and shield: a big gold arrow points at where to go to wear them (the fold handle, the Gear button or the weapon\'s tile), with a short line beside it.',
    settle: 600,
    run: async ({ P }) => {
      for (let i = 0; i < 40; i++) {
        if (await has(P, '[data-guide-arrow]')) return undefined;
        await wait(P, 250);
      }
      return 'no arrow showed (the sword and shield not in the bag, or already worn)';
    },
    /* v2.3.7260: and then no more arrows.  The weapon lesson stays up to a
       minute (guideArrow.js WEAPON_MS) and the CLOSE and points lessons follow
       it, so "Tap to open" stood on every Bro page after this one.  The switch
       is read off the address live (switches.js pageAddress), so the run's own
       `?guidearrow=0` puts it away without a reload, and every later reload
       (which copies the address) keeps it */
    after: async ({ P }) => {
      await evalIn(P, () => {
        const u = new URL(location.href); u.searchParams.set('guidearrow', '0');
        history.replaceState(history.state, '', u.toString());
      }).catch(() => {});
      await wait(P, 400);
    },
  },
  /* v2.3.6953 (card OG part 33): a quest's tasks done -- the card that stays 8 s with the giver's face, the Quests button flashing (ui/panels/QuestDonePop.jsx) */
  {
    id: 'quest-ready-card', group: 'Talking to characters', title: 'A quest\'s tasks done: the card',
    about: 'The moment every task of a quest is done (the owner, 2026-12-02: "quest completion messages appear briefly on the screen then disappear and it\'s not effective"): a card at the top of the screen for 8 s, "QUEST COMPLETE", the quest\'s name and "Return to <giver>" beside the giver\'s face, while the Quests button flashes (sideways at rest the chip that opens the dashboard); a tap puts it away. The two gold words over your bro\'s head stay. ?questdone=0: the words alone, as before.',
    settle: 400,
    run: async ({ P, wsPort, myId }) => {
      await H.grant(wsPort, myId, 'item', { invKey: 'slime-remnants', count: 4 }).catch(() => {});
      for (let i = 0; i < 40; i++) {
        if (await has(P, '[data-quest-done]')) return undefined;
        await wait(P, 250);
      }
      return 'no card showed (Into the Blue not in hand, or its remains not granted)';
    },
  },

  /* ═══ THE DASHBOARD ═══ */
  /* v2.3.3773: two tabs, Equipment and Points (Journey is More's page).
     v2.3.4172: the Character page is Bro, ONE card -- the owner's drawing:
     you, the weapon's combat stats, the doors (sheet/BroCard.jsx) -- with
     Points and Equipment as windows over it, Life Skills and Achievements as
     pages under it: each its own screen here, dash-bro-* */
  /* v2.3.6600 (card BRO): the Bro tab is three pages (sheet/BroPages.jsx; the rules
     src/game/broPages.js), each whole with no scroller: the Overview (dash-bro), Combat
     (dash-bro-combat, dash-bro-bow) and Progress (dash-bro-progress).  `?bropages=0` is the card of
     before. */
  {
    id: 'dash-bro', group: 'Dashboard', title: 'Bro: the Overview',
    about: 'The Bro tab opens on its Overview, a showcase of your character with no scroll: three page marks (Overview lit, Combat, Progress); your portrait, name, title ("No title equipped") and "LV N" (no XP bar), a gold "N points" chip while points wait; Combat overview (DPS, Damage, Defense of the weapon in hand, Gear worn n/6; a tap: Details); Weapon mastery (Sword, Bow, Staff with their levels, "Equipped" on the one in hand; a tap: its combat stats); and one Your progress row (achievements n/33, lifetime kills, achievement points; a tap: Progress). 600 px and wider the three pages stand side by side.',
    run: async ({ P }) => {
      await evalIn(P, () => { if (window.__btHeroSection) window.__btHeroSection.request('Card'); });
      const e = await bus(P, 'open', 'hero');
      if (e) return e;
      await wait(P, 900);
      await evalIn(P, () => { const c = window.__btBroCard; if (c && c.to) c.to({ to: 'overview' }); });
      await wait(P, 300);
      if (!(await has(P, '[data-bro-page="Card"] [data-bro-card="pages"] [data-bro-pg="overview"]'))) return 'the Overview is not up';
    },
  },
  {
    id: 'dash-bro-combat', group: 'Dashboard', title: 'Bro: Combat stats',
    about: 'The Combat page, from the Overview\'s Details: "‹ Overview" (the back chip) and the page marks, the Sword | Bow | Staff picker on the weapon in hand, then all thirteen stats at once in small cells, the label over its number: Offense (Damage, DPS, Attack speed, Range, Crit chance, Crit damage, Special damage, Element power, with the weapon\'s XP or "No sword equipped" beside the heading), Survivability (Defense, Armor, Dodge, Resist) and Mobility (Move speed). A cell is a tap to its explainer.',
    run: async ({ P }) => {
      await evalIn(P, () => { if (window.__btHeroSection) window.__btHeroSection.request('Card'); });
      const e = await bus(P, 'open', 'hero');
      if (e) return e;
      await wait(P, 900);
      await evalIn(P, () => { const c = window.__btBroCard; if (c && c.to) c.to({ to: 'overview' }); });
      await wait(P, 300);
      const t = await tapSel(P, '[data-bro-details]');
      if (t) return t;
      await wait(P, 400);
      if (!(await has(P, '[data-bro-pg="combat"]'))) return 'Combat did not open';
    },
  },
  {
    /* v2.3.4172: a combat-skill tile tapped; v2.3.6600: the Overview's Bow tile, Combat on the bow */
    id: 'dash-bro-bow', group: 'Dashboard', title: 'Bro: the Bow\'s combat stats',
    about: 'The Combat page opened from the Overview\'s Bow tile: the picker on Bow, and the thirteen stats as the bow would fight (its damage, swings a second, reach in tiles, the Bow lane\'s crit, special and elemental power; the shared five the same under every weapon), "No bow equipped" and dashes when there is none.',
    run: async ({ P }) => {
      await evalIn(P, () => { if (window.__btHeroSection) window.__btHeroSection.request('Card'); });
      const e = await bus(P, 'open', 'hero');
      if (e) return e;
      await wait(P, 900);
      await evalIn(P, () => { const c = window.__btBroCard; if (c && c.to) c.to({ to: 'overview' }); });
      await wait(P, 300);
      const t = await tapSel(P, '[data-bro-skill="bow"]');
      if (t) return t;
      await wait(P, 400);
      if (!(await has(P, '[data-bro-pg="combat"][data-bro-weapon="bow"]'))) return 'the Bow was not picked';
    },
  },
  {
    id: 'dash-bro-progress', group: 'Dashboard', title: 'Bro: Progress',
    about: 'The Progress page, from the Overview\'s progress row: the back chip and marks, the three counters (achievements n/33, lifetime kills, achievement points; a tap: Achievements) over the achievements bar, then every door of the Bro tab as tiles two across: Life Skills, Titles, Homestead, Pet, Party or Clan, Points (gold and glowing while points wait), Achievements, Equipment.',
    run: async ({ P }) => {
      await evalIn(P, () => { if (window.__btHeroSection) window.__btHeroSection.request('Card'); });
      const e = await bus(P, 'open', 'hero');
      if (e) return e;
      await wait(P, 900);
      await evalIn(P, () => { const c = window.__btBroCard; if (c && c.to) c.to({ to: 'overview' }); });
      await wait(P, 300);
      const t = await tapSel(P, '[data-bro-progress]');
      if (t) {
        /* v2.3.7260: 600 px and wider the three pages stand side by side (sideways, a tablet): Progress is
           already on screen beside the Overview, with no row to press -- the picture is taken as it is */
        const shown = await evalIn(P, () => { const g = document.querySelector('[data-bro-pg="progress"]'); if (!g) return false; const r = g.getBoundingClientRect(); return r.width > 40 && r.height > 20 && r.left < innerWidth && r.top < innerHeight; });
        if (!shown) return t;
        return;
      }
      await wait(P, 400);
      if (!(await has(P, '[data-bro-pg="progress"]'))) return 'Progress did not open';
    },
  },
  {
    id: 'dash-bro-equipment', group: 'Dashboard', title: 'Bro: Equipment (a window, reached by name)',
    about: 'The Equipment window over the Bro card: equipment slots, the figure, your stats as pills and families, under a title row with a close back to the card. Since the Gear tab the card\'s Equipment door opens Gear; this window is reached only by name (the roads that ask for it).',
    run: async ({ P }) => {
      await evalIn(P, () => { if (window.__btHeroSection) window.__btHeroSection.request('Overview'); });
      const e = await bus(P, 'open', 'hero');
      if (e) return e;
      await wait(P, 900);
      if (!(await has(P, '[data-bro-popup="Overview"]'))) return 'the Equipment window did not open';
    },
  },
  {
    id: 'dash-bro-points', group: 'Dashboard', title: 'Bro: Points in the dashboard',
    about: 'Four tabs show the weapon and Body stats. The demo occupies the same space as the grid, keeping the payment source and Apply visible.',
    run: async ({ P }) => {
      if (await has(P, '[data-points-nav]')) {
        await unfoldBand(P);
        const e = await tapSel(P, '[data-points-nav]');
        if (e) return e;
        await wait(P, 600);
        if (!(await has(P, '[data-point-training]'))) return 'the Points dashboard did not open';
        return;
      }
      await evalIn(P, () => { if (window.__btHeroSection) window.__btHeroSection.request('Card'); });
      await bus(P, 'open', 'hero');
      /* v2.3.3481 (the 2026-10-19 UI review): the computer's picture showed
         the Equipment tab.  Opening from the folded band is two renders and a
         220 ms rise, and 500 ms on the software-drawn 2880 x 1800 page measured
         the tab mid-rise, so the press landed on the bars under it.  Wait the
         rise out, press the tab by its id (its words are the owner's copy),
         and check it took: a miss is SKIPPED, never the wrong picture. */
      await wait(P, 900);
      /* v2.3.6600 (card BRO): with no point waiting the Points door is on the Progress page */
      await evalIn(P, () => { const c = window.__btBroCard; if (c && c.to && !document.querySelector('[data-section="Build"]')) c.to({ to: 'progress' }); });
      await wait(P, 300);
      const e = await tapSel(P, '[data-section="Build"]');
      if (e) return e;
      await wait(P, 400);
      if (!(await has(P, '[data-bro-popup="Build"]'))) return 'the Points window did not open';
    },
  },
  /* v2.3.4049: the Hemi Bro portrait's two screens (v2.3.3999) went with its
     default: it is off unless `?hemiface=1` (docs/specs/hemi-portrait.md) */
  /* v2.3.3944: the quest journal (dash/QuestsPanel.jsx): it opens on the
     quest you are on (a run has taken Into the Blue at quest-accepted) */
  /* v2.3.6620 (card QP): the Quests tab in pages (dash/QuestPages.jsx; `?questpages=0` the old page).
     v2.3.6691 (card UI2-quests): under the new dashboard Quests is the landing and a quest's own page
     (dash/QuestsLanding.jsx, QuestPage.jsx); today's pages only under ?ui2=0 (mp-questpages plays them),
     so the four states that showed them are the new pages' (a run has taken Into the Blue at quest-accepted) */
  {
    id: 'ui2-quest-landing', look: 'new', group: 'Dashboard', title: 'Quests: your quests as rows',
    about: 'The Menu\'s Quests tile (v2.3.6691, card UI2-quests): under the one header (‹ Menu, Quests, Close) your quests in hand as rows -- the giver\'s face, the quest\'s name, its count ("0/4") where it counts, a green "Ready" once it can be handed in, the gold star on the one you track (first) -- scrolling inside their zone; under them the doors Daily (when the game shows it today), Completed (n) and On offer (n). No tabs, no page marks, no picker. Nothing in hand: the game\'s own line and the same doors. Sideways the doors sit at the rows\' end. Under ?ui2=0 today\'s pages.',
    run: async ({ P }) => {
      const e = await bus(P, 'open', 'quests');
      if (e) return e;
      await wait(P, 600);
      if (!(await has(P, '[data-quests-ui2="landing"]'))) return 'the landing did not open';
    },
  },
  {
    id: 'ui2-quest-page', look: 'new', group: 'Dashboard', title: 'Quests: a quest\'s journey up to now',
    about: 'A row of the landing opens the quest\'s own page (header "Quest"): the giver\'s face, the name and its state; the steps behind you, each with its green tick (and what the giver handed over), scrolling inside their zone; then NOW, framed in gold and never behind a scroll: the thing\'s picture, what to do, its count and bar, and the place; then one quiet line, "The adventure continues". No step still to come, no hand-in until it is ready, no "Then:", no count of steps, no percent. At the bottom Track (☆/★, at once), Show on map (only where the game can show the road) and the Rewards door. Sideways the name and the steps stand on the left, NOW and its actions beside them.',
    run: async ({ P }) => {
      await bus(P, 'open', 'quests');
      await wait(P, 600);
      if (!(await has(P, '[data-quest-row]'))) return 'no quest in hand';
      await evalIn(P, () => { const b = document.querySelector('[data-quest-row]'); if (b) b.click(); });
      await wait(P, 600);
      if (!(await has(P, '[data-quest-ui2-page]'))) return 'the quest\'s page did not open';
    },
  },
  {
    id: 'ui2-quest-rewards', look: 'new', group: 'Dashboard', title: 'Quests: a quest\'s Rewards',
    about: 'The quest page\'s Rewards door (header "Rewards", ‹ Quest): the quest\'s name and its completion rewards as the game\'s tiles (the gold, the XP, the achievement points, the items with their pictures). Back returns to the quest. No Story door: the game has no story text for a quest.',
    run: async ({ P }) => {
      await bus(P, 'open', 'quests');
      await wait(P, 600);
      await evalIn(P, () => { const b = document.querySelector('[data-quest-row]'); if (b) b.click(); });
      await wait(P, 600);
      if (!(await has(P, '[data-quest-door="rewards"]'))) return 'no Rewards door';
      await evalIn(P, () => { const b = document.querySelector('[data-quest-door="rewards"]'); if (b) b.click(); });
      await wait(P, 500);
      if (!(await has(P, '[data-quest-ui2-rewards]'))) return 'Rewards did not open';
    },
  },
  {
    id: 'ui2-quest-road', look: 'new', group: 'Dashboard', title: 'Quests: a quest opened from the world',
    about: 'A quest opened by name, as the pinned quest card in the world opens it ("Open quest"): that quest\'s own page (as from the landing), its header\'s Back saying "World" (it closes the dashboard again). Completed and On offer open the same page: a done quest shows its whole history, the hand-in done and the journal\'s "Next: ..." line (no Track, no map); an offer shows the talk to its giver as NOW.',
    run: async ({ P }) => {
      await bus(P, 'open', 'quests');
      await wait(P, 600);
      const qid = await evalIn(P, () => { const el = document.querySelector('[data-quest-row]'); return el ? el.getAttribute('data-quest-row') : null; });
      if (!qid) return 'no quest to open';
      await bus(P, 'open', 'bag');
      await wait(P, 300);
      const ok = await evalIn(P, (q) => { if (!window.__btQuestDetail) return false; window.__btQuestDetail.open(q); return true; }, qid);
      if (!ok) return 'no quest-detail probe';
      await wait(P, 600);
      if (!(await has(P, `[data-quest-ui2-page="${qid}"]`))) return 'the quest\'s page did not open';
    },
  },
  /* v2.3.4172: Life Skills are a page under Bro (the card's Life Skills row;
     the bus puts 'skills' there, its back chip returning to the card) */
  Object.assign(dash('skills', 'Bro: Life Skills', 'The Life Skills page, under Bro (the card\'s Life Skills row opens it; back returns to the card): your life skills (mining, woodcutting, fishing, cooking, farming...) and their levels.'), { id: 'dash-bro-skills' }),
  {
    id: 'dash-bro-skill-detail', group: 'Dashboard', title: 'Bro: a life skill in detail',
    about: 'One life skill opened: what it unlocks at each level, the XP it pays, each hit\'s odds.  Under the new frame (v2.3.6694) these lines are the skill\'s How it works page (Mining): each hit and the next level\'s, full and less XP, the benefit, where it is found, how it is earned, as facts in one container.',
    /* v2.3.3481: the 2026-10-19 UI review -- the laptop's picture was the
       ten-skill list, not the detail: the press went in while the band was
       still unfolding (the last view of a run on a box drawing a few frames a
       second) and landed on empty band, and the state said it had worked.  So
       it checks for the detail's "‹ All skills", presses once more if it is
       not there, and skips the picture if it still is not. */
    run: async ({ P }) => {
      await bus(P, 'open', 'skills');
      await wait(P, 600);
      /* v2.3.6694 (card UI2-life): under the new frame the detail's lines are a skill's "How it works"
         (sheet/SkillHow.jsx); the in-panel detail below is today's page, under ?ui2=0 */
      if (await has(P, '[data-life-page]')) {
        for (const sel of ['[data-life-door="mining"]', '[data-life-how-door]']) { const e = await tapSel(P, sel); if (e) return e; await wait(P, 600); }
        if (!(await has(P, '[data-life-how="mining"]'))) return 'How it works did not open';
        return;
      }
      const backSel = DASH.split(',').map((s) => s.trim() + ' button').join(', ');
      for (let k = 0; k < 2; k++) {
        const e = await clickText(P, /^(mining|woodcutting|fishing)\b/i, DASH);
        if (e) return e;
        await wait(P, 500);
        const open = await evalIn(P, (s) => Array.from(document.querySelectorAll(s)).some((b) => /all skills/i.test(b.innerText || '')), backSel);
        if (open) return;
      }
      return 'the skill detail did not open';
    },
  },
  /* v2.3.6693 (card UI2-codex): the Codex under the new dashboard */
  dash('encyclopedia', 'Codex', 'v2.3.6938 (card OG part 18, the owner\'s wireframe v9.5), under the former look (the default): the zero-scroll Codex. Five folder tabs (Monsters, Bestiary, Townsfolk, Gather, Items); on the left six picture tiles two by three (a monster\'s kills or "???", a spare slot dashed) and the pager "1 / 2"; on the right one card: the monster\'s picture, name, "Lv 1-40 · land · type", More, its element and kills, and its LOOT TABLE four chips two by two with a small pager past four. Nothing scrolls. `?cxgrid=0`: today\'s nine cards. Under the new frame (?ui2=1): The Codex (v2.3.6693): the kinds in one row at the top (Monsters chosen; Items, Resources, Townsfolk, Lands with their honest "Not in the Codex yet", Pets with its door to the pet journal), and under them a card for each kind of monster, three across: its picture first and largest, its name, its element and land, your kills, NEW; one not met a shape, "???" and "Not met yet". Sideways the kinds a column at the left and the cards one row. `?ui2=0`: today\'s tabs and grid.'),
  {
    id: 'dash-codex-monster', group: 'Dashboard', title: 'Codex: a monster',
    aboutDefault: 'The zero-scroll Codex\'s Monsters tab with every monster met (the owner\'s lever): six picture tiles two by three on the left with each one\'s kills, the pager under them; the second tile pressed, its card on the right -- its name, its land and levels, and its drops as rows (each its picture, name and chance: Every kill, or a percent), a Drops door at its top.',
    about: "A monster's showcase (v2.3.6693; the header its name, Back Codex): the monster large in its idle strip on the left, four doors on the right each with its summary (Combat: its special; Loot: its count of drops; Habitat: its land and levels; Story: its elder form), its essentials flat under them (levels, element, type, your kills, Strength By level). `?ui2=0`: today's page with its Drops, Info and Locations tabs.",
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'codex', myId, { all: true, n: 3 }).catch(() => {});
      await wait(P, 800);
      await bus(P, 'open', 'encyclopedia');
      await wait(P, 800);
      /* v2.3.7260: the default look's Codex is the zero-scroll grid (card OG part 18): a monster's tile on the
         Monsters tab, its second (the first is chosen as the tab opens); a press on the words "snowman" took
         one of its DROPS, the Items tab */
      if (P.look !== 'new' && await has(P, '[data-cx-tile]')) {
        await tapSel(P, '[data-cx-tab="monsters"]').catch(() => {});
        await wait(P, 400);
        const t = await evalIn(P, () => { const all = Array.from(document.querySelectorAll('[data-cx-tile]')); return all.length > 1 ? all[1].getAttribute('data-cx-tile') : null; });
        if (!t) return 'no second monster tile';
        return tapSel(P, '[data-cx-tile="' + t + '"]');
      }
      const ok = !(await clickText(P, /snowman|slime|goblin|mummy/i, DASH));
      if (!ok) return 'no monster card to open';
    },
  },
  {
    id: 'dash-codex-bestiary', group: 'Dashboard', title: 'Codex Bestiary',
    about: 'The first field guide entry shows the creature, its element and weakness, how to spot its attack and how to respond.',
    run: async ({ P }) => {
      const err = await bus(P, 'open', 'encyclopedia');
      if (err) return err;
      await wait(P, 600);
      const open = await tapSel(P, '[data-cx-tab="bestiary"], [data-bestiary-open]');
      if (open) return open;
      await wait(P, 400);
      return tapSel(P, '[data-bestiary-card="M000"]');
    },
  },
  /* v2.3.6938 (card OG part 18): the other three tabs of the zero-scroll Codex */
  { id: 'dash-codex-grid-folk', group: 'Dashboard', title: 'Codex: Townsfolk',
    about: 'The zero-scroll Codex\'s Townsfolk tab (v2.3.6938): six portraits two by three, a green dot on a quest giver, the pager; the card their name, "role · building", one of their lines, SERVICES (the building they keep, Diego\'s shop) and QUESTS & ACTIONS (Quests opens the Quests tab).',
    run: async ({ P }) => { const e = await bus(P, 'open', 'encyclopedia'); if (e) return e; await wait(P, 600); return tapSel(P, '[data-cx-tab="folk"]'); } },
  { id: 'dash-codex-grid-gather', group: 'Dashboard', title: 'Codex: Gather',
    about: 'The zero-scroll Codex\'s Gather tab (v2.3.6938): each grown tier of mining, woodcutting and fishing, its picture and "Lv N" (the level it asks); the card "Mining Lv 5 · Ore", the XP a harvest starts from, and its YIELD (a tap opens the item).',
    run: async ({ P }) => { const e = await bus(P, 'open', 'encyclopedia'); if (e) return e; await wait(P, 600); return tapSel(P, '[data-cx-tab="gather"]'); } },
  { id: 'dash-codex-grid-item', group: 'Dashboard', title: 'Codex: an item and its sources',
    about: 'The zero-scroll Codex (v2.3.6938): a met monster\'s loot chip opened (the Iron Great Sword): the Items tab with it chosen, its kind and line, DROPPED BY / SOURCE four monsters two by two with the small pager, and Back in the header to the monster.',
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'codex', myId, { all: true, n: 3 }).catch(() => {});
      await wait(P, 800);
      const e = await bus(P, 'open', 'encyclopedia'); if (e) return e;
      await wait(P, 800);
      const n = await tapSel(P, '[data-cx-chip-pager] button:last-of-type'); if (n) return n;   /* the sword is on the loot's second page */
      await wait(P, 400);
      return tapSel(P, '[data-cx-drop="iron_greatsword"]');
    } },
  dash('more', 'Menu (More under ?ui2=0)', 'v2.3.6681 (card UI2-frame): the Menu\'s root, the directory -- eight equal tiles four by two (Bro, Quests, Social, Ranks, Codex, Homestead, Map, Settings), each its picture and one word, under the one header (\u2039 Gear, Menu, Close); v2.3.6784 (card UI3-menus): each picture the largest the tile holds, 58 px upright and 35 sideways (src/game/menuTile.js), on a tile of 2 px padding, every word in the header\'s type. Under ?ui2=0 the old More page: its fifteen tiles.', {
    titleDefault: 'More',
    aboutDefault: 'The row\'s More button: the game\'s other pages as tiles in three rows filling the band -- Daily spin, Achievements, Homestead, Alerts; Map, Social, Party, Guild, Pets; Journey, Settings, Account, Feedback, About -- each its picture and one word, gold-edged with a count where something waits (the daily spin, the alerts). A tile opens its page with a back button to More.',
  }),
  /* v2.3.6681 (card UI2-frame): the new frame's own screens */
  { id: 'dash-frame-closed', look: 'new', group: 'Dashboard', title: 'The dashboard closed: Gear and Menu', about: 'The band closed: the slim row keeps two buttons, Gear and Menu (a count on Menu while points wait); the handle on its edge.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'close' }); }); } },
  { id: 'dash-frame-gear', look: 'new', group: 'Dashboard', title: 'Gear\'s root under the one header', about: 'Gear: the header [Close] Gear [Menu \u203a] over today\'s Gear tab (the bag, your bro, the three weapons).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'rest' }); }); } },
  { id: 'dash-frame-social', look: 'new', group: 'Dashboard', title: 'Social\'s hub', about: 'The Menu\'s Social tile: three equal tiles, Friends (today\'s Social page), Party (Clan under its kill switch) and Guilds; Back says Menu.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'socialHub' }); }); } },
  { id: 'dash-frame-settings', look: 'new', group: 'Dashboard', title: 'Settings\' hub', about: 'The Menu\'s Settings tile: six equal tiles, Settings (today\'s page), Notifications, Account, Feedback, About and Journey (until Bro\'s Feats gives it a home).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'settingsHub' }); }); } },
  { id: 'dash-frame-homestead', look: 'new', group: 'Dashboard', title: 'Homestead', about: 'The Menu\'s Homestead tile: the farm\'s picture and what the Bro row says today (plots ready to harvest, and that the farm is reached from the Feed & Seed); nothing to manage from here.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'homestead' }); }); } },
  /* v2.3.6683 (card UI2-bro): Bro's landing and its two frame pages */
  /* v2.3.6782 (card UI3-bro): Bro and Character are ONE page for yourself */
  { id: 'ui2-bro-landing', look: 'new', group: 'Dashboard', title: 'Bro: one page, six doors and the strip', about: 'The Menu\'s Bro tile (v2.3.6782, the owner 2026-11-26: "turn the Bro menu into a unified character management dashboard"): six equal tiles, three by two (one row sideways) -- Combat, Equipment, Life Skills / Feats, Pets, Journey -- each its picture and one word, under the one header (\u2039 Menu, Bro, Close); under them (beside them sideways) ONE flat strip: AP, Quests done, Clan (or Party), Guilds and your title, each its label and value and a door with its chevron (no raised face). No portrait, no name, no combat level, no weapon doors (the HUD has who you are; Combat has the weapons). A value on its way is a placeholder, never 0. On the narrowest sideways page Quests, Clan, Guilds and the title are their pictures\' doors. Under ?ui2=0 today\'s three pages. Since v2.3.6843 (card UI4 PR 4) this is ?v17bro=0\'s Bro (ui4-bro is the default).',
    /* v2.3.6843 (card UI4 PR 4): V17's Bro is the default (ui4-bro); this is ?v17bro=0's, cleared after (it is remembered) */
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17bro', '0');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2500);
      await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); });
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17bro', '1');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6843 (card UI4 PR 4, the owner's V17:55): Bro leads with the three weapons (sheet/BroV17.jsx; ?v17bro=0 the six tiles) */
  { id: 'ui4-bro', look: 'new', group: 'Dashboard', title: 'Bro: the three weapons first (V17)', about: 'The Menu\'s Bro tile with ?v17bro on (the default; v2.3.6843, the owner\'s V17: "Bro presents recognizable Sword/Bow/Staff artwork, levels/progress and available points first, then Character stats and Pets, with active weapon damage and health afterward"): Sword, Bow and Staff first, each the game\'s picture, its level, its XP bar, its state in words (In hand, framed; Worn; Not worn) and its points ONLY while it has some (no plus at zero); one tap opens that weapon\'s page. Under them the Shared Attributes door (its points by the same rule) and Pets, and quieter, flat, the held weapon\'s DPS and Max HP. Then ONE quiet strip: Equipment, Life Skills, Feats, Journey, AP, Quests, Clan, Guilds, whole entries only, a "more" control (1/2) where the width does not hold them all. Sideways ONE row; on a computer the weapons, the doors and the facts in one row and the strip whole. No portrait, name or combat level (the HUD has them).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); }); } },
  /* v2.3.6920 (card OG PR 1): THE FORMER DASHBOARD, the game's default (src/game/switches.js FORMER_LOOK); the
     harness pins the review to the new frame (ui2=1), so this state takes it off and puts it back */
  { id: 'former-look', look: 'new', group: 'Dashboard', title: 'The former dashboard: the default since card OG', about: 'What a phone with nothing remembered plays since v2.3.6920 (the owner, 2026-11-29: "I just want to restore the original dashboard (3 panel and shorter) with the navigation buttons on top"; "Only revert the menu style to what you showed but keep new features like controller etc"): the old dashboard frame -- the row of Close, Gear, Bro, Quests, Codex, More and Ranks on top of the band, Gear in three panels (the bag, one card, Equipped), the shorter band -- and with it the old menus; the controller, the big sizes and the HUD as before. ?ui2=1 (remembered) brings back the new frame and the new menus.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look);
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      await unfoldBand(P);
    },
    after: async ({ P }) => {
      await foldBand(P).catch(() => {});
      const u = new URL(P.page.url()); backToLook(u, P.look);
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.7117 (card OG part 43): a phone on its side with the band open -- the two side panels (src/game/sidePanels.js) */
  { id: 'side-panels', group: 'Dashboard', title: 'Sideways, the band open: the two side panels', views: ['landscape'],
    about: 'A phone on its side with the band open (the owner, 2026-12-11, with two mockups: "Make landscape look like this"): the world\'s two bars hold a panel each. Left: the Info | Skills pill, the bro on a soft blue glow, his HP, MP and EN bars, ELO, Attack and Defense a row each (its picture, its word, its number), a thin line, the three weapons\' pictures and levels. Right: "Quest" with its scroll and the bell, then the quest you follow with its giver\'s face ("Talk to Mayor Bro" for a new bro). The world has no HUD over it (its bars are the left panel\'s) and no coach card for Mayor Bro. The band: "Inventory" (the bag\'s picture, All Items, the coins) and "Equipped" share its width, nine squares each, over the five buttons, the fold at their right. `?sidepanels=0`: the band of three panels, the HUD on the world.',
    run: async ({ P }) => {
      await unfoldBand(P);
      await evalIn(P, () => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
      await wait(P, 1500);
      if (!(await has(P, '[data-side-panel="left"]'))) return 'no side panels (a narrow phone, or ?sidepanels=0)';
    } },
  { id: 'side-panels-item', group: 'Dashboard', title: 'Sideways, the band open: a bag item picked', views: ['landscape'],
    about: 'The same with a bag item tapped (the owner\'s second mockup): the five buttons\' row is the item\'s bar -- its picture and name with its stars, up to three of its stats against what you wear ("Defense 9 → 12", the new number green when it is more, red when less), Equip (or the item\'s own main action, with "⋯" for the rest) and the ✕ that puts it down. The bro stays in the left panel; the picked square wears the blue ring.',
    run: async ({ P }) => {
      await unfoldBand(P);
      await evalIn(P, () => { try { window.__broDashPanelBus.open('dashboard'); } catch (e) { /* none */ } });
      await wait(P, 1500);
      const ok = await evalIn(P, () => {
        const tiles = Array.from(document.querySelectorAll('[data-gear-bag] [data-bag-key]'));
        const t = tiles.find((el) => /^stash/.test(el.getAttribute('data-bag-key'))) || tiles[0];
        if (!t) return false;
        t.click();
        return true;
      });
      await wait(P, 800);
      if (!ok) return 'nothing in the bag to pick';
      if (!(await has(P, '[data-gear-bar="1"]'))) return 'no item bar (a narrow phone, or ?sidepanels=0)';
    },
    after: async ({ P }) => { await evalIn(P, () => { const x = document.querySelector('[data-gear-bar="1"] [data-gear-card-close]'); if (x) x.click(); }).catch(() => {}); } },
  /* v2.3.6924 (card OG part 3): ONE BRO TAB under the former look -- Info (the bro, three chips) and Skills (the ten) */
  ...[['one-bro', 'info', 'The one Bro tab: Info', 'Gear and Bro as ONE tab, "Bro" (the owner, 2026-12-01: "I really like the system prototyped here where "bro" is consolidated into one menu"): the row Close, Bro, Quests, Ranks, Codex, More; the bag at the left, Equipped at the right with a Pet bar under the nine, and the middle card on Info: the bro wearing his gear, his name and Lv, and beneath him three chips, Sword, Bow and Staff, each Lv N and a thin XP bar. On the bro (v2.3.6935, card OG part 15), once the worker sends your sheet: ELO (the Ranks trophy) top left, ATK (a blade) bottom left, DEF (a shield) bottom right, each its picture and number, all three of the weapon in your hand; his name and Lv over him. ?onebro=0 the two tabs. Since v2.3.7116 (card OG part 42, the owner\'s showcase mockups) Info and Skills are one gold pill and Info is the bro, large, on a soft blue glow with a shadow at his feet, ELO, ATK and DEF a column at his left (each its word over a large number; a tap on ATK or DEF lights what feeds it), then the three weapons, each its picture large (35 px on a phone) with its level on a tag at its corner (no heading, the owner: "Skip adding the "weapon levels" text to just enlargen the 3 primary weapon skill icons"; no name); `?broshow=0` the card before.'],
    ['one-bro-skills', 'skills', 'The one Bro tab: Skills', 'The middle card\'s Skills half of the pill (v2.3.7116, card OG part 42, the owner\'s showcase mockup): a list of doors, Character (your face), Sword, Bow and Staff (each Lv N), Life skills, a thin line between two, each a tap to its page in the card (upright; sideways the five are squares in one row). `?broshow=0`: the ten life skills as picture tiles (v2.3.6928).'],
    /* v2.3.7116 (card OG part 42): Character's page, what left Info */
    ['one-bro-character', 'skills', 'The one Bro tab: Character', 'Skills, Character (v2.3.7116, the owner\'s showcase mockup: "Move detailed attributes and point allocation into Skills"): your combat level, the body\'s stats (Defense, Armor, Dodge, Resist, Move speed) and Points for the shared lane. ELO, ATK and DEF are on Info, at the bro\'s left.', null, 'character'],
    /* v2.3.6929 (card OG part 8): green for worn; v2.3.6935 (card OG part 15): the owner chose the green ground,
       the one look (`?wornlook` gone), and a tap on ATK lights what feeds it */
    ['one-bro-worn', 'info', 'The one Bro tab: worn slots filled green', 'The owner, 2026-12-01: the bag\'s next row peeks under the third, cut off and shaded (no empty strip); the nine Equipped slots centred between the title and the Pet bar; every slot that holds an item has the game\'s green behind the item ("I like green background better"), its grade border and the hand\'s gold as before; empty slots plain.'],
    ['one-bro-lit', 'info', 'The one Bro tab: ATK lit', 'A tap on the ATK badge on the bro (v2.3.6935, card OG part 15: "highlight the items and points contributing to that stat instead of taking to points allocation screen"): the weapon in hand wears a gold ring and glow outside its green, its damage on a small tag under it, every other slot dimmed; the three chips under the bro give way to the lit points (each spent point that adds to ATK, its picture and +n; a tap opens Points at that lane). A second tap or a tap anywhere else puts it out.', 'atk']].map(([id, tab, title, about, lit, door]) => ({
    id, group: 'Dashboard', title, about,
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look);
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      await unfoldBand(P);
      await evalIn(P, (t) => { const b = document.querySelector('[data-onebro-tab="' + t + '"]'); if (b) b.click(); }, tab);
      await wait(P, 600);
      if (!(await has(P, '[data-onebro-card="' + tab + '"]'))) return 'the one Bro tab is not on ' + tab;
      if (door) {   /* v2.3.7116: a door of the showcase's Skills list */
        await evalIn(P, (d) => { const b = document.querySelector('[data-onebro-door="' + d + '"]'); if (b) b.click(); }, door);
        await wait(P, 600);
        if (!(await has(P, '[data-onebro-page="' + door + '"]'))) return 'no ' + door + ' page (?broshow=0?)';
      }
      if (lit) {
        /* v2.3.7260: the badges wait on the worker's sheet: in a long run it came after the 600 ms */
        await P.page.waitForSelector('button[data-stat-badge="' + lit + '"]', { timeout: 15000 }).catch(() => {});
        /* v2.3.7260: the badge a player can press (a button; a read-only one is a span), pressed for real */
        const tb = await tapSel(P, 'button[data-stat-badge="' + lit + '"]');
        if (tb) return tb;
        await P.page.waitForSelector('[data-stat-points="' + lit + '"]', { timeout: 5000 }).catch(() => {});
        if (!(await has(P, '[data-stat-points="' + lit + '"]'))) return 'nothing lit (no sheet yet?)';
      }
    },
    after: async ({ P }) => {
      await evalIn(P, () => { const b = document.querySelector('[data-onebro-back]'); if (b) b.click(); }).catch(() => {});
      await evalIn(P, () => { const b = document.querySelector('[data-onebro-tab="info"]'); if (b) b.click(); }).catch(() => {});
      await foldBand(P).catch(() => {});
      const u = new URL(P.page.url()); backToLook(u, P.look);
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } })),
  /* v2.3.6923 (card OG PR 2): THE HUD AS THE OWNER LAID IT OUT under the former look: the face alone, the
     name and the HP, MP and EN bars under it, the gear at the top bar's left end, the bell under the minimap
     (its window open: each display's Show / Hide).  The harness pins the review to the new frame (ui2=1), so
     this state takes it off and puts it back */
  { id: 'og-hud', trial: '?topbar=1', group: 'The world (HUD)', title: 'The HUD, the gear and the bell under the former look', about: 'Since v2.3.6923 (the owner, 2026-11-29: "Keep hud but move settings to top left bar. Move stat resource bars below hud. Move player name below hud. Instead of to right of it. Move weapon xp bar somewhere else. Make on screen displays like party count, quests, fully removable by tapping (can bring back in alerts button notification bell - put it below minimap)"): the face ring and its level badge at the top left, the name and the HP, MP and EN bars under it; the weapon\'s XP shows in the top bar\'s middle while you earn; a gear at the top bar\'s left end opens Settings; the party chip and the quest tracker wear a small x that hides them on this phone; the bell under the minimap (open here) brings them back and opens all notifications. ?hudbelow=0, ?topgear=0 and ?tapaway=0 each give back what was.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look); u.searchParams.set('topbar', '1');   /* v2.3.6930: the bar and this HUD are ?topbar=1's */
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      await P.page.waitForFunction(() => !!document.querySelector('[data-alerts-bell]'), null, { timeout: 20000 }).catch(() => {});
      await P.page.evaluate(() => { const b = document.querySelector('[data-alerts-bell]'); if (b) b.click(); }).catch(() => {});
      await wait(P, 600);
    },
    after: async ({ P }) => {
      await P.page.evaluate(() => { const b = document.querySelector('[data-bell-close]'); if (b) b.click(); }).catch(() => {});
      const u = new URL(P.page.url()); backToLook(u, P.look); u.searchParams.delete('topbar');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6937 (card OG part 17): the Quests tab as the owner's wireframe of 2026-12-01 draws it (dash/QuestCards.jsx; ?questcards=0 today's pages) */
  { id: 'og-quest-cards', group: 'Dashboard', title: 'Quests: one list (a word beside each giver) and one card', about: 'Since v2.3.6951 (the owner, 2026-12-02: "They don\'t realize which one they\'re on"): no tab row; ONE list on the left, every quest in it (in hand, the tracked one first; the daily rewards as one entry; untaken; done, dimmed), each the giver\'s picture with its kind\'s word beside it (Active gold, Daily blue, Untaken lavender, Done green) and its name under the word; the card\'s top says the same word (?questwords=0: the four tabs). Since v2.3.6937 (the owner, 2026-12-01, with their wireframe: "Modify the structures of quest and codex to be like this wireframe mockup."): the Quests tab in today\'s band is four folder tabs (Active | Daily | Untaken | Done); on the left a 60 px rail of quest tiles (the thing\'s picture, a gold star on the one you track, a corner badge: the count "0/4", a green tick once it can be handed in, "!" for one on offer); on the right ONE card: the giver\'s face (a tap shows their line in a bubble), the quest\'s name, "giver · place", the star (Track); what to do with its count and bar ("Ready! Return to <giver>" once it is all there); the reward chips; Gold Road (the world map\'s gold road, only where the map can show it) and Codex (the Codex tab). The card never scrolls on an upright phone. Daily is today\'s daily rewards card; an empty tab says "No quests here". ?questcards=0 gives back today\'s pages.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look);
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      const e = await bus(P, 'open', 'quests');
      if (e) return e;
      await wait(P, 800);
      if (!(await has(P, '[data-quests-page="cards"]'))) return 'the rail and card did not open';
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); backToLook(u, P.look);
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6940 (card OG part 20): Ranks as the owner's wireframe v9.8 draws it (dash/RanksDrum.jsx; ?ranksdrum=0 today's page) */
  { id: 'og-ranks-drum', group: 'Dashboard', title: 'Ranks and your place', about: 'A full-width board with five places per page, medal shields and a highlighted personal row. A shortcut appears when your place is on another page.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look);
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      const e = await bus(P, 'open', 'leaderboard');
      if (e) return e;
      await wait(P, 1200);
      if (!(await has(P, '[data-lb-page="drum"]'))) return 'the drum did not open';
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); backToLook(u, P.look);
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'og-ranks-dir', group: 'Dashboard', title: 'All Ranks', about: 'One group at a time with large icons. Skills has ten buttons in two rows. A tap opens its board and the close button returns to the previous page.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look);
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      const e = await bus(P, 'open', 'leaderboard');
      if (e) return e;
      await wait(P, 1200);
      if (!(await has(P, '[data-lb-page="drum"]'))) return 'the drum did not open';
      const opened = await tapSel(P, '[data-drum-dir-open]');
      if (opened) return opened;
      await wait(P, 300);
      return tapSel(P, '[data-rank-group="skills"]');
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); backToLook(u, P.look);
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6930 (card OG part 9): no top bar; the owner's framed HUD; your name plate under your bro; the spin on More */
  { id: 'hud-frame', group: 'The world (HUD)', title: 'Round Bro portrait and three gauges', about: 'The compact steel case shows HP, MP and EN with centred numbers, resource icons and a gold portrait ring. The name and level stay under your bro. A tap opens Bro.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); formerLook(u, P.look); u.searchParams.delete('topbar');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 3000);
      await P.page.waitForFunction(() => !!document.querySelector('[data-hudframe]'), null, { timeout: 20000 }).catch(() => {});
      await wait(P, 600);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); backToLook(u, P.look);
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6860 (card MN step 1, `?menus3`): the owner's new menus' shell -- the dock on the band's resting row, the gear by the minimap */
  { id: 'menus3-dock', look: 'new', group: 'Dashboard', title: 'The new menus: the dock and the gear', about: 'The owner\'s new menus, step 1 (docs/design/menus3/): the band\'s resting row is the dock -- Bro, World, People -- where yesterday\'s Gear and Menu sat; each opens its first section (the Bag, the Quests, the Roster), today\'s screen in today\'s band until its step rebuilds it. A round gear left of the minimap opens Settings. Sideways the three buttons sit compact in the middle of the row, the corners under the stick and the Attack cluster left empty. Upright the fight controls step aside while a menu is open; a tap on the world, a swipe down on the header, Esc, the X and a hit outside a safe place close it. ?menus3=0 (remembered) is yesterday\'s game.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2500);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6869 (card MN step 12, `?menus3`): Settings in the new panel, the rail of five */
  { id: 'menus3-settings', look: 'new', group: 'Dashboard', title: 'The new menus: Settings', about: 'The owner\'s new menus, step 12 (docs/design/menus3/): the gear left of the minimap opens the new panel on Settings, always on Sound. A rail of five under the title: Sound (the switch, Music and Effects sliders 44 tall), Screen (the landscape menu side, the controls lesson, full screen in iPhone Safari), Alerts (silence them, chat on screen, the chat and news lines), Account (today\'s Account: Log out or Switch Bro, the Login Key, continue a character; Restart under it), Help (Feedback, About). Each writes what today\'s Settings writes.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('hud.gear'); });
      await wait(P, 1500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6872 (card MN step 13, `?menus3`): the Counter, in Make, at the Blacksmith */
  { id: 'menus3-counter', look: 'new', group: 'Dashboard', title: 'The new menus: the Counter, the Blacksmith', about: 'The owner\'s new menus, step 13 (docs/design/menus3/): the Blacksmith\'s door and keeper open the new panel as the Counter, in Make. Its header says "Blacksmith · Make" with the gold and the X. Under it the Smithing level, today\'s tabs on a rail (Smelt, Forge, Armor, Upgrade, Amulet when you hold gold for it, Salvage), and each tab\'s real recipes as rows with today\'s costs, locks and chips. A tap selects a recipe (no quick-tap); the foot shows the whole order\'s costs, the one quantity picker (minus, plus, Max, capped at what the materials allow) and one commit. A number over one sends today\'s request one after another; a refusal is said and stops the rest. Salvage is today\'s tab.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window._uiPanels.building('forge'); });
      await wait(P, 2500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6873 (card MN step 13b, `?menus3`): the Counter, in Make, at the Counter, Woodworker */
  { id: 'menus3-woodworker', look: 'new', group: 'Dashboard', title: 'The new menus: the Counter, the Woodworker', about: 'The owner\'s new menus, step 13b (docs/design/menus3/): the Woodworker\'s door and keeper open the new panel as the Counter, in Make, "Woodworker · Make" with the gold. Under it the Woodworking level and today\'s tabs on a rail (Bow, Staff, Hardened, Upgrade, Traps, each on today\'s cap) with today\'s rows, costs, locks and chips. A tap selects; the foot is the whole order, the one quantity picker and one commit. A bow or a staff is today\'s request one after another; the hardened wood and the traps are today\'s one counted request; a hardening is one at a time.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window._uiPanels.building('woodwork'); });
      await wait(P, 2500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6873 (card MN step 13b, `?menus3`): the Counter, in Make, at the Counter, Cookhouse */
  { id: 'menus3-cookhouse', look: 'new', group: 'Dashboard', title: 'The new menus: the Counter, the Cookhouse', about: 'The owner\'s new menus, step 13b (docs/design/menus3/): the Cookhouse\'s door and keeper open the new panel as the Counter, in Make, "Cookhouse · Make" with the gold. Under it the Cooking level, today\'s lines (what it cooks, where raw fish are cooked, the meals\' rule) and the recipes the worker cooks, each with its tier, what the dish does, how many you carry and its herbs have / need. A tap selects; the one quantity picker; one commit cooks them one after another, each the worker\'s. The Eat list is gone (the owner\'s document): a cooked fish is eaten from the bag.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window._uiPanels.building('cook'); });
      await wait(P, 2500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6877 (card MN step 13c, `?menus3`): the Counter, in Make, at the Gem Works */
  { id: 'menus3-gemcut', look: 'new', group: 'Dashboard', title: 'The new menus: the Counter, the Gem Works (Cut gems)', about: 'The owner\'s new menus, step 13c (docs/design/menus3/): the Gem Cutter\'s door opens the new panel as the Counter, in Make, "Gem Works · Make" with the gold, on Cut gems. Under it the Gem Cutting level and its chance a shard, today\'s two tabs on a rail, today\'s lines, and today\'s sections: Shards (a land\'s shards, its chance), Raw gems (three into one), the Rare Gem (cut into the gem you pick) and Your gems. A tap selects a row; the foot carries its cost, the one quantity picker (minus, plus, Max) and one commit: a crack is today\'s one counted ask, a combine one ask after another. A crack plays today\'s reveal under its row.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window._uiPanels.building('gemcut'); });
      await wait(P, 2500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6877 (card MN step 13c, `?menus3`): the Counter, in Make, at the Gem Works */
  { id: 'menus3-gemset', look: 'new', group: 'Dashboard', title: 'The new menus: the Counter, the Gem Works (Set gems)', about: 'The owner\'s new menus, step 13c: the Enchanter\'s door opens the Counter on Set gems, its own tab. The Enchanting level, today\'s lines (the 400 XP a made gem pays), and a section for each weapon (its name, rarity, gems, slots, what each gem does), the amulet and the shield, with a row for each gem it can take: a set is one at a time (no picker: a slot fills, a gem is replaced); Take out with its gold; a refusal under what it was about.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window._uiPanels.building('enchant'); });
      await wait(P, 2500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6861 (card MN step 4, `?menus3`): Bro · Bag in the new panel, and its Item page */
  { id: 'menus3-bag', look: 'new', group: 'Dashboard', title: 'The new menus: Bro, the Bag', about: 'The owner\'s new menus, step 4 (docs/design/menus3/): the Bro button opens the new panel on the Bag, always. Bro\'s tabs Bag, Gear, Power, Skills on a dark strip, the chosen one filled gold (v2.3.6878, the owner\'s look on their iPhone). The Bag\'s flat filter row (All, Weapons, Armor, Use, Mats, Pets; the bag\'s count, or the weapon bag\'s fill, said once under it) over a grid three across, a tile its picture at 48 straight on it, its name on up to two lines and its count in the corner. Upright the panel is 48% of the screen above the dock, the fight controls hidden and the world\'s view moved up; sideways and on a computer a right drawer 40% wide with the fight controls left of it.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.bro'); });
      await wait(P, 1200);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6878 (the owner's look, 2026-11-29: "gear isn't really a filter like the other buttons in the ribbon"): Bro · Gear, its own tab */
  { id: 'menus3-gear', look: 'new', group: 'Dashboard', title: 'The new menus: Bro, Gear', about: 'Bro\'s Gear tab (the second of Bag, Gear, Power, Skills; it was the Bag\'s filter row\'s "Gear (9)"): the nine slots, each what is worn, and the pet out with you. A slot opens its page, what is worn and what in the bag fits, each with Equip.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.bro'); });
      await wait(P, 1000);
      await evalIn(P, () => { const t = document.querySelector('[data-menus3-tab="gear"]'); if (t) t.click(); });
      await wait(P, 1000);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-item', look: 'new', group: 'Dashboard', title: 'The new menus: the one Item page', about: 'The owner\'s new menus, step 4: a tile of the Bag opens the one Item page inside the panel -- the item\'s picture, name and grade, its facts, the game\'s own actions (Equip, Eat, Drink, Light fire, Reveal, Claim, Pin, Drop, Inspect a fish), the lead one full width at the foot, and what is done at a town counter greyed with where. Back (top left) goes one page and gives the grid back with its filter and scroll.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.bro'); });
      await wait(P, 1200);
      await evalIn(P, () => { const t = document.querySelector('[data-m3-tile]'); if (t) t.click(); });
      await wait(P, 1000);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6863 (card MN step 7, `?menus3`): World, the Quests in the new panel, and a quest's page */
  /* v2.3.6868 (card MN step 9, `?menus3`): World · Feats in the new panel */
  { id: 'menus3-feats', look: 'new', group: 'Dashboard', title: 'The new menus: World, the Feats', about: 'The owner\'s new menus, step 9 (docs/design/menus3/): World\'s Feats tab opens the new panel on Feats. At the top the AP line: the worker\'s total, how many medals of how many, its split (medals; quests, guilds and the arena together) where the parts add up; a press opens where the AP came from; Ranks opens today\'s leaderboards. Then the rail Medals | Titles | Records: the four tiers\' medals as rows (a drawn medal, Earned, its progress or Not yet), every earned title with Equip (Remove on the worn one), the counters the game keeps with the accuracy of the three weapons. No claim and no dot: the game has no feat reward to claim.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.world'); });
      await wait(P, 800);
      await evalIn(P, () => { try { const t = document.querySelector('[data-menus3-tab="feats"]'); if (t) t.click(); } catch (e) { /* shut */ } });
      await wait(P, 1200);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-quests', look: 'new', group: 'Dashboard', title: 'The new menus: World, the Quests', about: 'The owner\'s new menus, step 7 (docs/design/menus3/): the World button opens the new panel on Quests, always. At the top the Today strip, only what the game has today: the free daily spin (lit while it waits; Spin opens the wheel as the top bar does), the login streak with its freezes and the Gambling Den\'s spin, the farm\'s three orders (read; delivered at Feed & Seed); a place\'s words open under it. Then the rail Active | On offer | Done (no Daily: the daily quests are off) over the rows: the giver\'s face, the name, its count, Ready, the star of the tracked one (first), and Map where the game can show the place.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.world'); });
      await wait(P, 1200);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-quest', look: 'new', group: 'Dashboard', title: 'The new menus: a quest\'s page', about: 'The owner\'s new menus, step 7: a quest\'s row opens its page inside the panel, Back top left -- the steps behind you, NOW (what to do, its count and bar, its place), The adventure continues, and nothing still to come; Track, Show on map (the map opens over the panel, which is still there when it closes) and the Rewards door; under it the quest\'s links (the monster in the Codex, the item\'s page, its place on the map), today\'s pages until the new Codex, the panel back on the quest when their Back leaves.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.world'); });
      await wait(P, 1200);
      await evalIn(P, () => { const t = document.querySelector('[data-m3-quest]'); if (t) t.click(); });
      await wait(P, 1000);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6867 (card MN step 8, `?menus3`): World, the Codex in the new panel, and a monster's page */
  { id: 'menus3-codex', look: 'new', group: 'Dashboard', title: 'The new menus: World, the Codex', about: 'The owner\'s new menus, step 8 (docs/design/menus3/): World\'s Codex tab (and the NEW MONSTER card) opens the Codex in the new panel. Today\'s Codex is what it holds: the six kinds on a rail of pills (Monsters, Items, Resources, Townsfolk, Lands, Pets; Monsters chosen), how many are met, and the monsters as tiles four across (the picture, the name, the land; a monster not met dimmed as ???, NEW in the corner). A kind with no pages yet says so; Pets has its door to the pet journal.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.panel('world', 'codex'); });
      await wait(P, 1200);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-cxmonster', look: 'new', group: 'Dashboard', title: 'The new menus: a monster\'s Codex page', about: 'The owner\'s new menus, step 8: a monster\'s tile opens its page inside the panel, Back top left: today\'s showcase (the monster in its idle strip, its essentials) and its four doors, Combat, Loot, Habitat and Story, each a page of the panel; a drop on Loot opens its item\'s page (Drops from, Found from). A quest\'s links open the same pages over the quest, Back the quest.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.panel('world', 'codex'); });
      await wait(P, 1200);
      await evalIn(P, () => { const t = document.querySelector('[data-m3-cx]'); if (t) t.click(); });
      await wait(P, 1500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6865 (card MN step 6, `?menus3`): Bro · Skills in the new panel, and a skill's page with its guild */
  { id: 'menus3-skills', look: 'new', group: 'Dashboard', title: 'The new menus: Bro, the Skills', about: 'The owner\'s new menus, step 6 (docs/design/menus3/): Bro\'s Skills tab (and L on a computer) opens the ten life skills in the new panel, three across as the wireframe draws them: each its picture, name, level and a thin XP bar, the brass dot of a level-up not yet looked at; Total level over them; a guild whose quest is done and waits for its reward is a row over the grid with its Claim (today\'s request).',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.panel('bro', 'skills'); });
      await wait(P, 1200);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-skill', look: 'new', group: 'Dashboard', title: 'The new menus: a skill\'s page and its guild', about: 'The owner\'s new menus, step 6: a skill opens its page in the panel, Back top left and the skill\'s name: its level and the XP to the next, the next and latest unlock and All unlocks (the whole ladder, a page with Back); its guild inline as today\'s guild window tells it (the guildmaster, the rank and the way to the next, the guild quest with its reward and its one Claim, the ranks with their AP, the guildmaster\'s line, the titles earned); How it works (today\'s lines).',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.panel('bro', 'skills'); });
      await wait(P, 1200);
      await evalIn(P, () => { const t = document.querySelector('[data-m3-skill="fishing"]'); if (t) t.click(); });
      await wait(P, 1000);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6862 (card MN step 5, `?menus3`): Bro · Power in the new panel, a draft staged */
  { id: 'menus3-power', look: 'new', group: 'Dashboard', title: 'The new menus: Bro, Power', about: 'The owner\'s new menus, step 5 (docs/design/menus3/): the face, the weapon bar and the Power tab open the new panel on Power. The overall level and XP at the top (and the free Reset, quiet, two taps); four lanes (Sword, Bow, Staff with their levels and XP; Body, the shared upgrades), a gold dot where points wait; the kinds of point told apart (the weapon\'s, the shared, a spare that buys anything); the lane\'s real upgrades as cards two across, a tap stages a point (its number now -> after), a minus beside it takes one back; the footer\'s stats line (DPS, or Max HP for the body: it opens the lane\'s real numbers, DPS its breakdown), the arrow that clears the draft and ONE "Apply N points". Nothing is sent before Apply.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('hud.face'); });
      await wait(P, 1200);
      await evalIn(P, () => { const t = document.querySelector('[data-m3-stage]'); if (t) t.click(); });
      await wait(P, 600);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6985 (card PTS PR 6): each stat's partner on its Power card (Menus3Partner.jsx) */
  { id: 'menus3-partners', look: 'new', group: 'Dashboard', title: 'The new menus: Bro, Power, each stat\'s partner', about: 'Card PTS PR 6 (docs/specs/six-points.md (b), (g) 5): on Bro · Power every card says, under its points, the stat\'s partner and whether you have it: "Full · no shield" in gold when you do, "4/5 · chest armour" muted when not (without its partner a stat buys four fifths). The Body lane here, a Defense point staged: the line under the cards says it whole ("4/5 now: full with chest armour on."). Shown only while the worker says caps.partners.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('hud.face'); });
      await wait(P, 1200);
      await evalIn(P, () => { const l = document.querySelector('[data-m3-lane="body"]'); if (l) l.click(); });
      await wait(P, 800);
      await evalIn(P, () => { const t = document.querySelector('[data-m3-stage="def"]'); if (t) t.click(); });
      await wait(P, 600);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6864 (card MN step 10, `?menus3`): People, the Roster in the new panel, and the one Player page */
  { id: 'menus3-roster', look: 'new', group: 'Dashboard', title: 'The new menus: People, the Roster', about: 'The owner\'s new menus, step 10 (docs/design/menus3/): the People button opens the new panel on Roster, always (its tabs Roster, Chat, Ranks; Chat and Ranks still today\'s). Pinned at the top the party bar: alone ONE slim "No party" line with Create (the game has no create request: a party starts when someone you invite says yes, so Create lights Nearby and says so); in a party its members (the leader first, then you), Invite and Leave (two taps), and an Alliance line only when the party is one or wears its former clan\'s tag. Under it the segments Nearby, Friends, Requests, Blocked with their real counts; a row is the player\'s drawn disc, name and what the phone knows, with one action (Invite, Message, Unblock); Friends has Add friend with the invite link. The old top-left player list is gone under ?menus3: its doors open Roster on Nearby.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.people'); });
      await wait(P, 1200);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-player', look: 'new', group: 'Dashboard', title: 'The new menus: the one Player page', about: 'The owner\'s new menus, step 10: a Roster row (or a party member) opens the one Player page inside the panel, Back top left and the player\'s name -- their drawn disc, level and where (only what the phone already has: the full remote page stays off), In your party, Friend, the Hemi Bro count; then today\'s actions two across, each the request today\'s player card sends: Message (today\'s chat box on the whisper lane aimed at them; the panel comes back when it shuts), Invite to party, Remove from party (the leader, two taps), Trade, Duel, Add or Remove friend, Player card (today\'s card and its Inspect card), Mute, Block or Unblock, Report (its four reasons). The Chat and Ranks steps open it by one call.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.people'); });
      await wait(P, 1200);
      /* the first row's page (a capture alone has nobody near: then the Roster shows its honest empty Nearby) */
      await evalIn(P, () => { const r = document.querySelector('[data-m3-player-row]'); if (r) r.click(); });
      await wait(P, 1000);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6870 (card MN step 11, `?menus3`): People · Chat and People · Ranks in the new panel */
  { id: 'menus3-chat', look: 'new', group: 'Dashboard', title: 'The new menus: People, Chat', about: 'The owner\'s new menus, step 11 (docs/design/menus3/): ONE chat box for a phone and a computer, People · Chat in the panel (the chat lines on the play screen, a tap on your own bro and the Chat tab open it). Its channels are the game\'s real lanes: All (the log whole, as the play screen\'s lines), Area, Party (in a party) and Whispers only where the worker carries them, News (the game\'s own lines, read only, opening it marks them seen; Show on screen for the play screen\'s feed). The log newest at the foot; a player\'s name opens their Player page. The composer: the Emotes smiley (today\'s picker; the panel comes back when it shuts), the box, the microphone where the browser has speech, Send: every line through the game\'s one sender. Whispers adds the whisper\'s name box and the friends\' threads (moved from the Social page), each its own page with Back. The People button\'s dot says why: a friend\'s message, then news.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('hud.chatLines'); });
      await wait(P, 1500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  { id: 'menus3-ranks', look: 'new', group: 'Dashboard', title: 'The new menus: People, Ranks', about: 'The owner\'s new menus, step 11: People · Ranks in the panel, today\'s boards: a rail of the kinds the game keeps (Combat, Life Skills, Feats: the records, the spin, the flip and the fish, are Feats\' own), the kind\'s boards as a second rail (the stat boards at the end of Combat\'s), and today\'s standings under them (your row marked, pinned at the foot when out of view; the record boards\' choices). A row opens that player\'s one Player page (Message, Add friend, the row\'s own card), your own row Bro · Power.',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '1');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!(window.__btMenus3 && document.querySelector('[data-menus3-dock]')), null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2000);
      await evalIn(P, () => { window.__btMenus3.go('dock.people'); setTimeout(() => { const t = document.querySelector('[data-menus3-tab="ranks"]'); if (t) t.click(); }, 400); });
      await wait(P, 1500);
    },
    after: async ({ P }) => {
      await evalIn(P, () => { try { const x = document.querySelector('[data-menus3-x]'); if (x) x.click(); } catch (e) { /* shut */ } });
      const u = new URL(P.page.url()); u.searchParams.set('menus3', '0');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6842 (card UI4, PR 3): a computer's open band, V17's 840 block (game/v17Wide.js; ?v17wide=0 the 480 one) */
  { id: 'v17wide-bro', look: 'new', group: 'Dashboard', title: 'A computer\'s open band, 840 wide (V17)', views: ['desktop'], about: 'On a computer (or a tablet) the open band\'s block -- the header row, the open page and the resting columns -- is 840 px wide and centred, as the owner\'s V17 handoff draws it (2026-11-27: "840 x 243 centered"; "use extra horizontal space for additional entries, not larger art, text or gameplay view"). The band\'s height (243), the header (52), the world above it and the camera are the same as before; the words and pictures keep their phone sizes, and the pages that lay out from their box (the Menu\'s tiles, Bro\'s doors, Gear\'s bag) use the room for more in a row. A phone is unchanged (its band is its own width). ?v17wide=0 (remembered) gives the 480 px block of 2026-11-05 ("Simply make the container areas smaller"): the owner\'s choice (card UI4, Q9).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); }); } },
  { id: 'ui2-bro-combat', look: 'new', group: 'Dashboard', title: 'Bro: Combat, the hub', about: 'Bro\'s Combat door (v2.3.6685, card UI2-combat; v2.3.6783, card UI3-combat): four doors under the header (\u2039 Bro, Combat, Menu, Close) -- Sword, Bow, Staff in a row, each its picture as large as the room leaves (48 px upright), its level large (24 px), a thin XP bar, and "n points" in gold ONLY while there are points to spend (at 0 nothing drawn; the door glows while points wait); Shared Attributes under them, its count by the same rule. Sideways one row of four, each its picture beside its name, count and level. Since v2.3.6844 (card UI4 PR 5) this is ?v17combat=0\'s (ui4-combat-* are the default).',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17combat', '0');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2500);
      await evalIn(P, (ids) => { const b = window.__broDashPanelBus; b.open('more'); for (const id of ids) b.go({ type: 'push', id }); }, ['hero', 'broCombat']);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17combat', '1');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6684 (card UI2-bro PR 2): Character, the passport, and its Titles.  v2.3.6782 (card UI3-bro): Character is
     ANOTHER player's page (Ranks' tap, step 9); Titles is the strip's title entry's */
  { id: 'ui2-bro-character', look: 'new', group: 'Dashboard', title: 'Bro: another player\'s Character', about: 'Another player\'s Character (v2.3.6782: yours is the one Bro page; nothing opens theirs until Ranks\' tap, step 9): their face large, their name in a compact label, the title, Sword, Bow and Staff levels, Clan, Guilds, AP and Quests ("Not shared": their phone\'s count); no Equip, no Journey (your phone\'s own records), none of the owner\'s marks. Sideways one row.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broCharacter', who: { name: 'Sunburn', portrait: '/icons/ui/panel-self.webp' } }); }); } },
  { id: 'ui2-bro-titles', look: 'new', group: 'Dashboard', title: 'Bro: Titles (from the strip)', about: 'The Bro strip\'s title entry (v2.3.6782; the passport\'s door until then): your title at the top with how many you have earned; the titles you have earned (a title is the name of an achievement you have earned), the one you wear marked "Equipped"; Equip and Remove title in the row of actions, each in its place, off with its reason beside it; the pressed one spins until the server answers, and says "Not confirmed yet" if no answer came.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broTitles' }); }); } },
  /* v2.3.6685 (card UI2-combat): a weapon's page */
  { id: 'ui2-combat-weapon', look: 'new', group: 'Dashboard', title: 'Combat: a weapon\'s page (Sword)', about: 'The hub\'s Sword door (\u2039 Combat, Sword, Menu, Close), the ONE template Bow and Staff share (v2.3.6783, card UI3-combat): row 1 the level and its XP (now / needed) over a thin bar, with the one line a level gives ("Each Sword level gives 3 Sword points") where it fits; row 2 the summary strip, DPS the sunk stat ("120.5 DPS \u203a": a tap opens its tree) then Damage, Attack speed, Crit chance and Range as facts in one container; row 3 the full-width line, "Attributes" and "n Sword points to spend" (gold while there are points, muted at 0), then the six (Range, Power, Speed, Luck, Special, Element) three by two, each a gold "+" while points wait: a tap opens today\'s preview. At 375 x 667 the line folds onto the level row. Sideways one row, the four facts one door, All stats, on a narrow phone. Since v2.3.6844 (card UI4 PR 5) this is ?v17combat=0\'s (ui4-combat-* are the default).',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17combat', '0');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2500);
      await evalIn(P, (ids) => { const b = window.__broDashPanelBus; b.open('more'); for (const id of ids) b.go({ type: 'push', id }); }, ['hero', 'broCombat', 'broSword']);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17combat', '1');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6686 (card UI2-combat PR 2): the stat tree (a layer a page) and the Shared page */
  { id: 'ui2-combat-tree', look: 'new', group: 'Dashboard', title: 'Combat: Sword DPS, the stat tree\'s first layer', about: 'The Sword page\'s DPS tapped (\u2039 Sword, DPS, Menu, Close): the headline "Sword DPS" with its number, one line saying how its rows join (damage a swing \u00f7 seconds a swing \u00f7 the display scale), and its three rows: Damage a swing and Seconds a swing raised (each opens its own layer), Display scale sunk (a game rule).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broCombat' }); b.go({ type: 'push', id: 'broSword' }); b.go({ type: 'push', id: 'broTree0', sel: 'sword|' }); }); } },
  { id: 'ui2-combat-tree-deep', look: 'new', group: 'Dashboard', title: 'Combat: the stat tree, a hit\'s base', about: 'Three layers down from Sword DPS (Damage a swing, Average hit, Least hit, then Hit base): the line "(Weapon base + level damage) \u00d7 Power \u00d7 tier \u00d7 grade" and its five reasons, each naming its source: the worn sword (a door to its card), the Sword level, the Power points placed, the tier and grade of the weapon.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broCombat' }); b.go({ type: 'push', id: 'broSword' }); b.go({ type: 'push', id: 'broTree0', sel: 'sword|' }); b.go({ type: 'push', id: 'broTree1', sel: 'sword|perSwing' }); b.go({ type: 'push', id: 'broTree2', sel: 'sword|perSwing/avg' }); b.go({ type: 'push', id: 'broTree3', sel: 'sword|perSwing/avg/least' }); b.go({ type: 'push', id: 'broTree4', sel: 'sword|perSwing/avg/least/hitBase' }); }); } },
  { id: 'ui2-combat-shared', look: 'new', group: 'Dashboard', title: 'Combat: Shared Attributes', about: 'The hub\'s Shared door (\u2039 Combat, Shared Attributes, Menu, Close), the weapon page\'s template (v2.3.6783): the strip, Max HP the sunk stat (a tap explains it) and Defense a fact in its container; the full-width line, "Attributes" and "n shared points to spend" (gold while there are points); the seven (Max HP, Defense, Max Mana, Stamina, Dodge, Move speed, Resist), four and three, each a gold "+" while points wait; a tap opens the preview on its Shared tab. No effective-health number. Since v2.3.6844 (card UI4 PR 5) this is ?v17combat=0\'s (ui4-combat-* are the default).',
    run: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17combat', '0');
      await reEnter(P, u);
      await P.page.waitForFunction(() => !!window.__broDashPanelBus, null, { timeout: 60000 }).catch(() => {});
      await wait(P, 2500);
      await evalIn(P, (ids) => { const b = window.__broDashPanelBus; b.open('more'); for (const id of ids) b.go({ type: 'push', id }); }, ['hero', 'broCombat', 'broShared']);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url()); u.searchParams.set('v17combat', '1');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    } },
  /* v2.3.6844 (card UI4 PR 5, the owner's V17:55; the owner 02:10 UTC 2026-11-28: "Too confusing for first time player and doesn't use visuals first"): the hub, a weapon's page and Shared under ?v17combat (the default; =0 the ui2-* states above) */
  { id: 'ui4-combat-hub', look: 'new', group: 'Dashboard', title: 'Combat: the hub, Bro\'s own tiles (V17)', about: 'The Combat hub with ?v17combat on (the default; v2.3.6844): Sword, Bow and Staff as Bro\'s own level tiles (the kit\'s Ui2LevelTile: the game\'s picture, Lv, the XP bar, the state in words: In hand, framed; Worn; Not worn; the points ONLY while there are some), and the Shared Attributes door showing what it opens: the seven upgrades\' own pictures after its name (as many as its width holds, none rather than one or two) and its points. V17 draws no Combat hub (its Bro is the hub): whether this page stays is flagged for the owner.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broCombat' }); }); } },
  { id: 'ui4-combat-weapon', look: 'new', group: 'Dashboard', title: 'Combat: a weapon\'s page, the upgrades first (V17)', about: 'The Sword\'s page with ?v17combat on (the default; v2.3.6844, V17:55 "Tap weapon to see actionable upgrades and available points first, then level/progress and actual weapon damage"): the line "Attributes" with the Sword points to spend, then the six -- Range, Power, Speed, Luck, Special, Element -- each the game\'s picture over its name over what is placed, a "+" cue on each only while there are points (none at zero: a tap still explains); then, under them (to their right sideways), the level and its XP, and DPS (its tap opens the seven-page stat tree) with Damage, Attack speed, Crit chance and Range where the row holds them, else one "All stats" door. A tap on an attribute opens today\'s preview: the real before and after, the stepper, and Spend in the commit role (V17\'s gold).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broCombat' }); b.go({ type: 'push', id: 'broSword' }); }); } },
  { id: 'ui4-combat-shared', look: 'new', group: 'Dashboard', title: 'Combat: Shared Attributes, the upgrades first (V17)', about: 'The Shared page with ?v17combat on (the default; v2.3.6844, V17:55 "upgrade choices and available points first, supporting current strength below in portrait or to the right in landscape"): the line "Attributes" with the shared points to spend, then the seven -- Max HP, Defense, Max Mana, Stamina, Dodge, Move speed, Resist -- each the game\'s picture over its name (never the bare tiles that cut words at 320 and 360 wide), then Max HP (its tap explains it), Defense, and where the row holds it the game\'s rule: "+3 each level of your best weapon" (flag Q1: V17 says three a weapon level; the worker gives them by the best weapon\'s level).',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broCombat' }); b.go({ type: 'push', id: 'broShared' }); }); } },
  /* v2.3.6687: the one item page (card UI2-gear PR 1): Gear's worn sword, its Details */
  { id: 'dash-item-page', group: 'Dashboard', look: 'new', title: 'The one item page', about: 'Gear\'s worn sword, its summary\'s Details pressed (v2.3.6688): the one item page on Gear\'s stack under the header [\u2039 Gear] Sword [Menu] [\u2715]; the picture in its grade\'s outline with its stars, the name, the grade\'s word and "Worn"; the facts three across (Damage, DPS, Attack speed, Range, Hardness...); Unequip full width at the foot with Pin beside it.',
    run: async ({ P }) => {
      await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'rest' }); });
      await wait(P, 400);
      const e = await tapSel(P, '[data-gear-cell="sword"] [role="button"]');   /* v2.3.6688: the worn sword's summary, then its Details */
      if (e) return e;
      await wait(P, 400);
      return tapSel(P, '[data-gear-summary] [data-gear-details]');
    } },
  /* v2.3.6688: Gear's two panels (card UI2-gear PR 2): management, a look from the bag, a look from the worn cells */
  { id: 'dash-gear-panels', group: 'Dashboard', look: 'new', title: 'Gear: two panels', about: 'Gear under the frame: Inventory left (the storage grid, the filter and the coins in its label row), Equipped right (the nine cells in a body\'s shape: the weapons down the left, Cape, Chest and Legs on the figure\'s line, Shield, Amulet and Gem down the right); no middle column, no bars. v2.3.6784 (card UI3-menus): the label rows 24 px (their words 11 px caps), the gold a recessed pill, the bag\'s squares the kit\'s socket (the worn cells\'), the bag in WHOLE rows (three wherever 44 px squares allow; the scroll snaps to a row: src/game/gearGeometry.js). Tag 6698 (card UI2-equipgreen): the Equipped panel on a pale green ground (gearPanels.css --u2-gp-equip-ground), its label in the kit\'s dark ink, a worn picture 94% of its slot as a bag square\'s; ?equiplook=0 the dark well and 72%.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'rest' }); const g = window.__btGearTab; if (g) g.bus.reset(); }); } },
  { id: 'dash-gear-look-bag', group: 'Dashboard', look: 'new', title: 'Gear: a look from the bag', about: 'A bag square tapped: the Inventory stays left, the square pushed in; the Equipped panel\'s place is its summary (a piece you could wear: your DPS or Damage cut now and if equipped, the change, Details and Equip).',
    run: async ({ P }) => {
      await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'rest' }); const g = window.__btGearTab; if (g) g.bus.reset(); });
      await wait(P, 400);
      return tapSel(P, '[data-gear-bag] [data-bag-key^="stash"], [data-gear-bag] [data-bag-key]');
    } },
  { id: 'dash-gear-look-worn', group: 'Dashboard', look: 'new', title: 'Gear: a look from what you wear', about: 'The worn sword tapped: Equipped stays right, the cell pushed in; the Inventory\'s place is its summary ("Worn", its DPS on you, Details and Unequip).',
    run: async ({ P }) => {
      await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'rest' }); const g = window.__btGearTab; if (g) g.bus.reset(); });
      await wait(P, 400);
      return tapSel(P, '[data-gear-cell="sword"] [role="button"]');
    } },
  /* v2.3.6845 (card UI4 PR 6, `?v17gear`): a look at a thing with no action to wear it (a material): Details keeps its
     half of the row, in the place it has beside an Equip (V17:57 "fixed buttons") */
  { id: 'dash-gear-look-thing', group: 'Dashboard', look: 'new', title: 'Gear: a look at a thing you cannot wear', about: 'A material or a fish tapped in the bag: the Equipped panel becomes its summary (its name, how many, what it does), Details in the left half of the button row where it stands beside Equip for a piece you could wear (the right half its own action, or empty): the buttons never move (V17:57). The reason an action is off sits above the buttons.',
    run: async ({ P }) => {
      await evalIn(P, () => { const b = window.__broDashPanelBus; if (b && b.go) b.go({ type: 'rest' }); const g = window.__btGearTab; if (g) g.bus.reset(); });
      await wait(P, 400);
      return tapSel(P, '[data-gear-bag] [data-bag-key*="ore"], [data-gear-bag] [data-bag-key*="fish"], [data-gear-bag] [data-bag-key]');
    } },
  /* v2.3.6689: Bro's Equipment door, a showcase (card UI2-gear PR 3) */
  { id: 'ui2-bro-equipment', look: 'new', group: 'Dashboard', title: 'Bro: Equipment, the showcase', about: 'Bro\'s Equipment door (\u2039 Bro, Equipment, Menu, Close): your figure with Manage Gear under it, and beside it the nine worn cells in Gear\'s body shape (the weapons down the left, Cape, Chest and Legs in the middle, Shield, Amulet and Gem down the right); no bag. A worn cell opens the one item page; Manage Gear opens Gear\'s two panels. Sideways the figure, the cells in one row and the button in one line. Tag 6698: a worn picture 94% of its slot (as Gear\'s); its own ground, not Gear\'s green.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('more'); b.go({ type: 'push', id: 'hero' }); b.go({ type: 'push', id: 'broEquip' }); }); } },
  /* v2.3.4393: the Leaderboards have a button of their own on the row
     ("Ranks"); v2.3.5501 (card LB): the new look after the owner's mockups --
     "RANKS" between laurels, the pills on the sheet's bars, the podium, the
     table */
  /* v2.3.6692 (card UI2-ranks): under the new dashboard Ranks is three group doors, a group's boards and a
     board's standings (dash/RanksLanding.jsx, RankStandings.jsx); today's Ranks page (its tabs, its picker)
     only under ?ui2=0, which mp-ranksstyle, mp-boards and mp-boardslook play, so the four states that showed
     it are the new pages' */
  {
    id: 'ui2-ranks-landing', look: 'new', group: 'Dashboard', title: 'Ranks: Combat, Life Skills, Feats',
    about: 'The Menu\'s Ranks tile (v2.3.6692, card UI2-ranks; the owner\'s specification part 7, "Mirror character inspection categories"): under the one header (‹ Menu, Leaderboards, Close) three equal doors, Combat, Life Skills and Feats, each with the picture of Bro\'s door of that name. No Equipment (the game keeps no gear board). Sideways one row.',
    run: async ({ P }) => {
      const e = await bus(P, 'open', 'leaderboard');
      if (e) return e;
      await wait(P, 600);
      if (!(await has(P, '[data-ranks-ui2="landing"]'))) return 'the landing did not open';
    },
  },
  {
    id: 'ui2-ranks-group', look: 'new', group: 'Dashboard', title: 'Ranks: Combat\'s boards',
    about: 'Ranks, Combat (header "Combat", ‹ Leaderboards): its boards as doors, each the board\'s picture and word -- Overall, Sword, Bow, Staff, Combat level -- and one door, Points placed, to the eight stat boards. Upright five across; sideways one row.',
    run: async ({ P }) => {
      const e = await rankTo(P, 'combat');
      if (e) return e;
    },
  },
  {
    id: 'ui2-ranks-board', look: 'new', group: 'Dashboard', title: 'Ranks: Woodcutting, your row',
    about: 'Life Skills, Woodcutting (header "Woodcutting", ‹ Life Skills): the heads Rank, Player, Level; one row a player, at least 44 px each, every row the same surface -- 1, 2 and 3 told by the game\'s gold, silver and bronze medal only, no bars, no gradients, no laurels -- the face, the name and the one value; no level beside the name (part 7: "No unrelated combat level"). Your own row edged in brass with "You" by the name wherever it stands, and pinned at the foot only while the real one is out of view. Off the board: "Not ranked on this board" at the foot. Each row opens that player.',
    run: async ({ P }) => {
      const e = await rankTo(P, 'life', 'woodcutting');
      if (e) return e;
    },
  },
  {
    id: 'ui2-ranks-spin', look: 'new', group: 'Dashboard', title: 'Ranks: Daily spin',
    about: 'Feats, Daily spin: Biggest wins and Biggest losses on the board\'s top line (the choice kept on Back), then the biggest pots taken from the daily spin, one row a player: the medal or place, the face, the name, the gold. A deleted character\'s row is flat and quiet, "Deleted character", and opens nothing.',
    run: async ({ P }) => {
      const e = await rankTo(P, 'feats', 'spin');
      if (e) return e;
    },
  },
  {
    id: 'ui2-ranks-points', look: 'new', group: 'Dashboard', title: 'Ranks: Points placed',
    about: 'Combat, Points placed (header "Points placed", ‹ Combat): the eight stat boards as doors (Defense ... Damage), each its stat\'s own picture and word, as many as the worker ranks. Under ?ui2=0 today\'s Ranks page keeps its picker (mp-ranksstyle plays it).',
    run: async ({ P }) => {
      const e = await rankTo(P, 'combat');
      if (e) return e;
      const e2 = await tapSel(P, '[data-rank-tile="points"]');
      if (e2) return 'no Points placed door (' + e2 + ')';
      await wait(P, 600);
    },
  },
  /* v2.3.3736: a rare window whose script cannot come (src/ui/lazyPanel.js):
     a tab left open across a deploy is answered with the page itself.  The
     Settings page's script answered so here; its own state, next, opens it
     with the script back (a fresh try) */
  {
    id: 'lazy-cantopen', group: 'Dashboard: More', title: 'A window that could not open',
    about: '"Couldn\'t open this": a window whose code could not be loaded (a game left open across an update), with Reload and Close, over the game, which plays on.',
    run: async ({ P }) => {
      await P.page.route(/\/assets\/SettingsPanel-[^/]+\.js/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html></html>' }));
      const e = await bus(P, 'open', 'more');
      if (e) return e;
      await wait(P, 300);
      await bus(P, 'push', 'settings');
      const up = await P.page.waitForSelector('[data-lazy-cantopen]', { timeout: 10000 }).then(() => true).catch(() => false);
      if (!up) return 'no "Couldn\'t open this" card (was the Settings page\'s script already loaded?)';
    },
    after: async ({ P }) => {
      await P.page.unroute(/\/assets\/SettingsPanel-[^/]+\.js/).catch(() => {});
      await evalIn(P, () => { const b = document.querySelector('[data-lazy-cantopen] button[data-esc]'); if (b) b.click(); });
      await wait(P, 300);
    },
  },
  more('settings', 'Settings', 'Settings: sound, graphics, controls and the rest.'),
  more('pets', 'Pets', 'Your pets: the ones you caught, the one out with you, the journal of kinds.'),
  more('social', 'Social', 'Social: your friends list and messages.'),
  /* v2.3.3527: Journey's tile is Achievements while the server grants them
     (the review's own worker does); the Journey page stays the fallback.
     Two common ones are earned first by the owner's lever (/dev/achv: no
     points, a common one a chat line and no banner, so nothing covers the
     page) and one worn as the title, so the picture has earned rows, a title
     and the locked super-rares together -- a new character's page is 23
     locked rows */
  /* v2.3.4172: a page under Bro (moved from More; the card's Achievements
     row and AP open it, and the bus puts 'achievements' there) */
  /* v2.3.6695 (card UI2-feats): under the new dashboard the page id `achievements` is FEATS (sheet/FeatsPage.jsx;
     the owner 2026-11-25: "Feats is the approved replacement for Accomplishments"); today's Achievements page
     only under ?ui2=0, which mp-achievements plays, so this state shows Feats, as Ranks' did (v2.3.6692) */
  {
    id: 'dash-bro-achievements', group: 'Dashboard', title: 'Bro: Feats',
    titleDefault: 'Bro: Achievements',
    aboutDefault: 'The Achievements page (a tile on More, a door on Bro\'s Progress): the back chip and ACHIEVEMENTS, your achievement points and "n/33", the title line ("No title yet: tap one you have"), the tier tabs (All, Common, Rare, Super-rare), then one row an achievement -- its picture, name, what it asks, its AP and the day it was earned; the test character has two (First Blood, Blooded).',
    about: 'Bro\'s Feats tile (v2.3.6695, card UI2-feats): under the one header (\u2039 Bro, Feats, Close) your achievement points LARGE, the worker\'s total, sunk (the kit\'s stat), a door to where they came from; under it four equal raised doors two by two: Achievements ("2 of 33"), Titles (the title you wear), Quest History, Lifetime Records. Sideways one row, AP first. When the points cannot be split honestly (a row lit by the owner\'s test lever pays nothing) the line "Where these came from is not known" and no door. Under ?ui2=0 today\'s Achievements page.',
    run: async ({ P, wsPort, myId }) => {
      for (const id of ['first_blood', 'combat_10']) await H.devOp(wsPort, 'achv', myId, { id }).catch(() => {});
      await wait(P, 600);
      const e = await bus(P, 'open', 'achievements');
      if (e) return e;
      /* v2.3.7260: Feats is the new frame's; the default look opens today's Achievements page */
      if (P.look !== 'new') { await wait(P, 900); return; }
      await P.page.waitForSelector('[data-feats-page]', { timeout: 8000 }).catch(() => {});
      if (!(await has(P, '[data-feats-page]'))) return 'Feats did not open';
    },
  },
  {
    id: 'ui2-feats-tiers', look: 'new', group: 'Dashboard', title: 'Feats: the medals by tier',
    about: 'Feats, Achievements (header "Medals", \u2039 Feats): the game\'s four tiers, each its own -- Common, Rare, Arena, Super-rare (never Gold, Silver, Bronze; the arena not under Rare) -- as raised tiles: the tier\'s latest earned badge ringed in its colour (grey, blue, orange, prismatic), or its first badge muted with a lock when none is earned; "n of N" and the points earned of the points possible, by each row\'s own points. Each opens its gallery.',
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'achv', myId, { id: 'first_blood' }).catch(() => {});
      await wait(P, 600);
      const e = await busGo(P, { type: 'push', id: 'featsMedals' });
      if (e) return e;
      await P.page.waitForSelector('[data-feats-tiers]', { timeout: 8000 }).catch(() => {});
    },
  },
  {
    id: 'ui2-feats-gallery', look: 'new', group: 'Dashboard', title: 'Feats: a tier\'s badges',
    about: 'A tier\'s gallery (here Common, header "Common", \u2039 Medals): its badges in the table\'s order, two rows upright and one sideways, each a raised tile 44 px or more; earned ones full, the rest muted with a lock mark and "Not earned" for a screen reader. Each opens its medal\'s page.',
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'achv', myId, { id: 'first_blood' }).catch(() => {});
      await wait(P, 600);
      const e = await busGo(P, { type: 'push', id: 'featsCommon' });
      if (e) return e;
      await P.page.waitForSelector('[data-feats-gallery]', { timeout: 8000 }).catch(() => {});
    },
  },
  {
    id: 'ui2-feats-medal', look: 'new', group: 'Dashboard', title: 'Feats: one medal',
    about: 'A medal\'s page (here Veteran, not earned; header "Achievement"): the badge large (muted, "Not earned") and its name beside the kit\'s facts in one flat container: its tier, its AP, "Not earned yet" or the day it was earned, its requirement word for word, how far along you are where the game has a hint ("Your best: Lv 12") and nothing where it has none; an earned one of yours adds "Title: <name>", a door to Titles.',
    run: async ({ P }) => {
      const e = await busGo(P, { type: 'push', id: 'featsMedal', sel: 'combat_50' });
      if (e) return e;
      await P.page.waitForSelector('[data-feats-medal]', { timeout: 8000 }).catch(() => {});
    },
  },
  {
    id: 'ui2-feats-ap', look: 'new', group: 'Dashboard', title: 'Feats: where your AP came from',
    about: 'AP\'s tree, one layer at a time (the stat tree\'s own page, header "Achievement points"): your total, the line that says how its rows add up, and its rows: From achievements (a door to its tiers, then each tier\'s medals, each a door to its page) and From quests, guild rungs and the arena (one row: the game keeps those three as one total).',
    run: async ({ P }) => {
      const e = await busGo(P, { type: 'push', id: 'featsAp0', sel: { path: [] } });
      if (e) return e;
      await P.page.waitForSelector('[data-ap-tree]', { timeout: 8000 }).catch(() => {});
    },
  },
  {
    id: 'ui2-feats-quests', look: 'new', group: 'Dashboard', title: 'Feats: Quest History',
    about: 'Feats, Quest History: the Quests pages\' own Completed list, called as it is -- the AP your hand-ins paid, added, then each quest handed in with its +5; a row opens that quest\'s page. None yet: "No quests handed in yet" and how to.',
    run: async ({ P }) => {
      const e = await busGo(P, { type: 'push', id: 'featsQuests' });
      if (e) return e;
      await P.page.waitForSelector('[data-feats-quests]', { timeout: 8000 }).catch(() => {});
    },
  },
  /* v2.3.3773: Journey is its own page under More, the Character page's old records tab moved here */
  more('journey', 'Journey', 'Your journey: kills, deaths, lifetime gold and XP, duels won and the deepest zone (the Character page\'s old third tab).'),
  /* v2.3.4172: Account -- Log out / Switch character, then the Login Key.  v2.3.7420 (card ACC): one row first, Reveal, Copy, Log out at its end; the key masked */
  more('account', 'Account', 'Your account: one row first, Reveal key, Copy and, set apart at its end, Log out (or Switch character, with more than one bro on the device); then your Login Key, its eight words masked until Reveal: how to carry this character to another device.'),
  /* v2.3.4172: what the bell in the world's corner held, with a few lines in it */
  Object.assign(more('notifications', 'Notifications', 'Notifications: world chat and the game\'s news, newest first (the bell that was in the world\'s corner), with Show on screen.'), {
    run: async ({ P }) => {
      await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        if (!S) return;
        S.chatLog = S.chatLog || [];
        const now = Date.now();
        [['Sandy', 'anyone up for the frost dungeon?'], ['Moss', 'selling pine logs at the market'], ['', 'Rival Bro reached level 10!'], ['Rival Bro', 'gg everyone']]
          .forEach(([name, text], i) => S.chatLog.push({ name, text, ts: now + i, color: name ? '#8FD3FF' : undefined }));
        try { window.__broChatLogBus && window.__broChatLogBus.bump(); } catch (e) { /* no bus */ }
      });
      const e = await bus(P, 'open', 'more');
      if (e) return e;
      await wait(P, 300);
      await bus(P, 'push', 'notifications');
    },
  }),
  more('about', 'About & privacy', 'About the game, privacy, rules and credits.'),
  more('feedback', 'Feedback', 'Sending feedback to the developer.'),
  {
    id: 'dash-bag', group: 'Dashboard', title: 'Bag',
    about: 'The bag: everything you carry, filtered by kind; a tap on an item opens its card.',
    run: async ({ P, view }) => {
      const e = await openBag(P, view);
      if (e) return e;
      await wait(P, 600);
    },
  },
  {
    /* v2.3.4151: a bag tap no longer opens the card (the Gear tab shows the
       item in its middle panel); the card is where Sell and Drop go on to.
       v2.3.4191: the Gear tab has no Sell any more (the owner: "Just remove
       the 'sell' option for now"), so the card's sell sheet is opened the
       way the Gear tab's Drop opens its own sheet: itemDetailBus with a flow */
    id: 'item-card', group: 'Dashboard', title: 'An item card',
    about: 'The item card on its sell sheet, in the window shell (v2.3.7340, card SHL): the pin, the item\'s name and the ✕ on top; the picture, its numbers and (sideways) how many on the left; the Auction House\'s price (a 44 px field) and its terms; Put it up / Back pinned at the foot, 44 px. Upright one column beside its tile; sideways two columns in the middle of the screen; typing the price on a touch screen, one bar at the top. The Gear tab offers no Sell (v2.3.4191); the card keeps its own.',
    run: async ({ P, view }) => {
      const e0 = await openGear(P, view);
      if (e0) return e0;
      const ok = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        const inv = (S && S.rpg && S.rpg.inventory) || {};
        const key = Object.keys(inv).find((k) => (inv[k] || 0) > 0);
        if (!key || !window._itemDetailBus) return false;
        window._itemDetailBus.open({ kind: 'inventory', key, count: inv[key], flow: 'sell' });
        return true;
      });
      if (!ok) return 'no bag item to open the card on';
      await wait(P, 600);
      if (!(await has(P, '[data-item-card]'))) return 'the item card did not open';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window._itemDetailBus) window._itemDetailBus.close(); }); await gearReset(P); },
    after: async ({ P }) => { await gearReset(P); },
  },
  /* ═══ v2.3.4151: THE GEAR TAB (src/ui/mobile/dash/GearTab.jsx) ═══ */
  {
    id: 'gear-tab', group: 'Dashboard', title: 'The Gear tab',
    about: 'The resting dashboard as the owner\'s second mockup and notes (v2.3.4151, A4 v2.3.4191): the bag ("All Items" with a funnel and a chevron, the coins beside it -- the coin picture with the amount as a count badge, as on a bag slot -- three square slots a row and three rows in view, the rest by scrolling) | ONE card, no tabs, which never scrolls: "<name> Lv N" on top, your bro full-body in the middle wearing what is equipped (the Character page\'s own figure, facing southwest), the HP, MP and EN bars below (stamina is the game\'s energy: one bar) -- no skill tiles (they are on the Bro page) and no headshot | "Equipped" over Sword, Bow, Staff / Chest, Legs, Cape / Shield, Amulet, Gem, its cells the bag\'s squares\' size (the weapon in hand gold). In the sideways one band the three sit in one short row (the figure at the card\'s left, the name and bars beside it); a computer switches weapons with its keys 1 2 3 (no weapon bar in the tab).',
    run: async ({ P, view, wsPort, myId }) => {
      await gearKit(P, wsPort, myId);
      const e = await openGear(P, view);
      if (e) return e;
    },
  },
  {
    id: 'gear-slot-selected', group: 'Dashboard', title: 'Gear tab: a slot tapped',
    about: 'The Sword slot tapped: its bright blue ring (3 px, a dark gap and a glow, unlike a rare piece\'s thin edge), the bag filtered to swords (the pill reads "Swords" with an × beside it that clears it), and the card, wearing the same blue, showing the sword: its framed picture beside its name in its grade\'s colour, the grade\'s stars under it (one white for normal, two blue rare, three orange elite, four gold godly), "Hardness N/5" as a number line of five marks, its numbers as four large pills two to a row (each its picture: DMG, DPS, SPD, RNG), and one gold button, Unequip, at the card\'s foot.',
    run: async ({ P, view }) => {
      const e = await openGear(P, view);
      if (e) return e;
      return tapSel(P, '[data-gear-cell="sword"]');
    },
    after: async ({ P }) => { await gearReset(P); },
  },
  {
    id: 'gear-compare', group: 'Dashboard', title: 'Gear tab: a bag weapon compared',
    about: 'With the bag filtered to swords, a spare sword in the bag tapped: its blue ring, and the card (wearing the same blue) showing it -- its framed picture, its name in its grade\'s colour, its stars and "Hardness N/5" (no "Copper · Greatsword" subtitle), then its numbers as large pills two to a row, each with the change against the sword in its slot inside it (a green ▲ +N, a red ▼ -N, or "--" for the same), ONE gold button at its foot (Equip) with a "⋯" beside it for the rest (Drop, Pin, Inspect where they apply); the name always whole (smaller rather than cut) -- no Sell in the Gear tab. Tapping it again, or the bag\'s empty space, brings the overview back.',
    run: async ({ P, view }) => {
      const e = await openGear(P, view);
      if (e) return e;
      const e1 = await tapSel(P, '[data-gear-cell="sword"]');
      if (e1) return e1;
      await wait(P, 500);
      return tapSel(P, '[data-gear-bag] [data-bag-key^="stashWeapon-"]');
    },
    after: async ({ P }) => { await gearReset(P); },
  },
  /* v2.3.4191: the item card's "⋯" and a material's card */
  {
    id: 'gear-more', group: 'Dashboard', title: 'Gear tab: the card\'s "⋯" open',
    about: 'A material in the bag picked, then the card\'s "⋯" (at its foot) tapped: a list over the card, never beside it, of what the piece can do besides its gold button -- Pin, Drop, Inspect where it has them, never Sell -- with a ✕ (Esc) that shuts it and keeps the pick.  A piece you can wear has no "⋯" (v2.3.4191, the owner): its gold Equip alone.',
    run: async ({ P, view }) => {
      const e = await openGear(P, view);
      if (e) return e;
      const e1 = await tapBagKey(P, '[data-gear-bag] [data-bag-key^="i-"]');
      if (e1) return e1;
      await wait(P, 500);
      return tapSel(P, '[data-gear-pane="bro"] [data-gear-act="more"]');
    },
    after: async ({ P }) => { await gearReset(P); },
  },
  {
    id: 'gear-material', group: 'Dashboard', title: 'Gear tab: a material picked',
    about: 'A stack in the bag (an ore, a fish, a log) picked: the card shows its framed picture, its name, one white star, "Qty N", and at most two lines of what it is for ("Smelt 1 into a Copper Bar at the Blacksmith"); its main action gold at the foot where it has one (Light fire, Eat, Drink), and Drop and Pin behind "⋯".',
    run: async ({ P, view }) => {
      const e = await openGear(P, view);
      if (e) return e;
      return tapBagKey(P, '[data-gear-bag] [data-bag-key^="i-"]');
    },
    after: async ({ P }) => { await gearReset(P); },
  },
  {
    id: 'gear-filter-open', group: 'Dashboard', title: 'Gear tab: the filter menu',
    about: 'The filter pill tapped: a menu drops down over the bag panel only (the other two panels stay put), its rows in groups (Weapons: Swords, Bows, Staffs; Armour: Chest, Legs, Capes, Shields, Amulets; Gems & shards, Ore & bars, Wood, Crops & seeds, Fish, Food & drinks, Potions, Quest items, Other), each with its count, a group you hold nothing of greyed; its ✕ (Esc) closes it.',
    run: async ({ P, view }) => {
      const e = await openGear(P, view);
      if (e) return e;
      return tapSel(P, '[data-gear-filter]');
    },
    after: async ({ P }) => { await gearReset(P); },
  },
  {
    id: 'gear-filter-empty', group: 'Dashboard', title: 'Gear tab: a filter with nothing in it',
    about: 'Potions picked from the menu with none in the bag: never a mysterious empty bag -- "No potions in your bag" and a Show all button; the pill reads "Filter: Potions" with its ×.',
    run: async ({ P, view }) => {
      const e = await openGear(P, view);
      if (e) return e;
      await evalIn(P, () => { const g = window.__btGearTab; if (g) g.bus.pickFilter('potion'); });
    },
    after: async ({ P }) => { await gearReset(P); },
  },
  /* v2.3.4036: the rare fish (server fishlog.js): two albino trout put in the
     bag as catches by the owner's lever (/dev/fish give), one opened and
     Inspected -- the weigh-in card over the world -- then Ranks' Biggest fish
     tab, on the trout, with that weigh-in on it */
  {
    id: 'fish-weigh', group: 'Dashboard', title: 'A fish weighed (the weigh-in card)',
    about: 'Inspect on a fish in the bag: the server weighs one catch of it, and this card says the weight, your best of that kind, a place on its board and how many more you have to weigh, with Records for the boards.',
    run: async ({ P, view, wsPort, myId }) => {
      const g = await H.devOp(wsPort, 'fish', myId, { give: 'fish_trout_albino', n: 2 }).catch(() => null);
      if (!g || !g.ok) return 'the /dev/fish lever said ' + JSON.stringify(g);
      const e0 = await openBag(P, view);
      if (e0) return e0;
      await wait(P, 800);
      /* v2.3.4151: the Gear tab's bag shows nine and scrolls the rest: bring
         the fish into its view first, as a thumb would */
      await evalIn(P, () => { const t = document.querySelector('[data-bag-key="i-fish_trout_albino"]'); if (t) t.scrollIntoView({ block: 'nearest' }); });
      await wait(P, 300);
      const e = await tapBagKey(P, '[data-bag-key="i-fish_trout_albino"]');
      if (e) return e;
      await wait(P, 600);
      /* v2.3.7260: under the default look a fish's card keeps Inspect behind its "⋯" (gear-more) */
      if (!(await has(P, '[data-fish-inspect]'))) { await tapSel(P, '[data-gear-act="more"]').catch(() => {}); await wait(P, 500); }
      const e2 = await tapSel(P, '[data-fish-inspect]');
      if (e2) return e2;
      await P.page.waitForSelector('[data-fish-weigh="weighed"]', { timeout: 8000 }).catch(() => {});
      if (!(await has(P, '[data-fish-weigh="weighed"]'))) return 'no weigh-in card';
    },
    after: async ({ P }) => {
      await evalIn(P, () => { const b = document.querySelector('[data-fish-weigh-close]'); if (b) b.click(); });
      await wait(P, 200);
    },
  },
  {
    id: 'fish-board', group: 'Dashboard', title: 'Leaderboards: Biggest fish',
    about: 'Leaderboards, Records, Biggest fish: the ten heaviest of each kind of fish weighed, one row a player, the face, the name and level, and the kilos (an albino or a large one says so).',
    run: async ({ P }) => {
      /* v2.3.4393: the Leaderboards' own button on the row, no drill under More */
      const e = await bus(P, 'open', 'leaderboard');
      if (e) return e;
      await wait(P, 500);
      /* v2.3.7260: the default look's Ranks (the drum, card OG part 20): All Ranks, then its Biggest fish chip */
      if (P.look !== 'new') {
        await wait(P, 700);
        const d = await tapSel(P, '[data-drum-dir-open]');
        if (d) return 'no All Ranks button (' + d + ')';
        await wait(P, 400);
        const g = await tapSel(P, '[data-rank-group="fun"]');   /* one group at a time: Biggest fish is Fun's */
        if (g) return 'no Fun group (' + g + ')';
        await wait(P, 400);
        const c = await tapSel(P, '[data-dir-chip="fish"]');
        if (c) return 'no Biggest fish chip (' + c + ')';
        await wait(P, 1200);
        return;
      }
      const e2 = await rankTo(P, 'feats', 'fish');   /* v2.3.6692: Ranks under the new dashboard, Feats */
      if (e2) return 'no Biggest fish board (' + e2 + ')';
      await tapSel(P, '[data-rank-fish="trout"]');
      await P.page.waitForSelector('[data-rank-board="fish"] [data-rank-row]', { timeout: 6000 }).catch(() => {});
    },
  },

  /* v2.3.4012: a mystery piece waiting in the bag (game/revealBag.js): its
     "?" tile and its card's Reveal button -- the piece put in the bag by the
     test lever through the pickup's own credit (/dev/revealbag) */
  {
    id: 'bag-unrevealed', group: 'Dashboard', title: 'A mystery piece in the bag',
    about: 'A rare-or-better drop waiting in the bag as a "?": its silhouette on the rare-blue edge, and its card with Reveal and Equip.',
    run: async ({ P, view, wsPort, myId }) => {
      if (!wsPort || !myId) return 'no test lever here';
      await H.devOp(wsPort, 'revealbag', myId, { grade: 'elite', give: 'armor' }).catch(() => null);
      await wait(P, 800);
      const e0 = await openBag(P, view);
      if (e0) return e0;
      await wait(P, 700);
      const e = await tapSel(P, '[data-unrevealed]');
      if (e) return e;
      await wait(P, 600);
      if (!(await has(P, '[data-reveal]'))) return 'the card shows no Reveal button';
    },
  },

  /* ═══ BUILDINGS ═══ */
  {
    id: 'near-door', group: 'Buildings (BroTown)', title: 'At a building\'s door',
    about: 'Standing at the foot of a building\'s steps: the Enter button over the name on its sign (a phone) -- E does the same on a computer.',
    run: async ({ P }) => {
      const d = await doorOf(P, 'bank');
      if (!d) return 'no doors known yet';
      await standAt(P, d.x, d.y + 30);
      await wait(P, 1000);
      if (!(await has(P, 'button.bt-interact-prompt'))) return 'no Enter button showed';
    },
  },
  /* v2.3.7005 (card FRM PR 5): a plot of the town -- the dig square and the
     Dig button on open grass, a shovel in the bag (game/townWork.js) */
  {
    id: 'town-plot', group: 'Buildings (BroTown)', title: 'Digging a plot in town',
    about: 'Standing on open grass in BroTown with a shovel in the bag: a faint square on the ground just in front of you where a plot can go, and the Dig button (E on a computer). On a plot of yours the same button takes its next step (Plant, Water, Fertilize, Harvest), with Fill in beside it on one not planted.',
    settle: 1500,
    run: async ({ P }) => {
      const cell = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        const cells = window.__btDigCells ? window.__btDigCells(2400) : [];
        if (!S || !S.rpg || !cells.length) return null;
        S.rpg.inventory = Object.assign({}, S.rpg.inventory, { farming_shovel: 1 });   /* the picture's shovel (the page's copy only) */
        return cells[0];
      });
      if (!cell) return 'no open cell named (window.__btDigCells)';
      await standAt(P, cell.x, cell.y - 40);
      await wait(P, 1200);
      if (!(await has(P, '[data-farm-step="dig"]'))) return 'no Dig button showed';
    },
  },
  /* v2.3.7006 (card FRM, the proof): the farm button's other two faces in
     town -- with no shovel, and on a plot of yours just dug (UI-DESIGN-NOTES
     "Digging and working a plot in town") */
  {
    id: 'town-plot-noshovel', group: 'Buildings (BroTown)', title: 'Digging in town with no shovel',
    about: 'On open grass in BroTown with no shovel in the bag: no square on the ground, and the farm\'s button says "Need a shovel" (v2.3.7300, card PRM: short, over the controller, not on it); a press says where to get one (Farmer Bro gives one, the Feed & Seed sells one).',
    settle: 1500,
    run: async ({ P }) => {
      const cell = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        const cells = window.__btDigCells ? window.__btDigCells(2400) : [];
        if (!S || !S.rpg || !cells.length) return null;
        const inv = Object.assign({}, S.rpg.inventory);
        delete inv.farming_shovel;   /* the picture's empty hand (the page's copy only; town-plot gives it back) */
        S.rpg.inventory = inv;
        return cells[0];
      });
      if (!cell) return 'no open cell named (window.__btDigCells)';
      await standAt(P, cell.x, cell.y - 40);
      await wait(P, 1200);
      if (!(await has(P, '[data-farm-step="dig"][data-town-why="shovel"]'))) return 'no "Need a shovel" button showed';
    },
  },
  {
    id: 'town-plot-mine', group: 'Buildings (BroTown)', title: 'A plot of yours in town, just dug',
    about: 'A plot you have just dug in BroTown: dug soil with "Your plot (1 of 6)" and "Needs Planting" over it, and the farm\'s button on its next step, Plant (the seed picker with more than one kind of seed), with Fill in beside it to give the plot back to grass.',
    settle: 1500,
    run: async ({ P, wsPort, myId }) => {
      if (!wsPort || !myId) return 'no worker to dig with';
      /* a real dig: the worker's shovel and seed, the button pressed; the
         first step in a session waits behind "Getting your tools..." */
      await H.grant(wsPort, myId, 'item', { invKey: 'farming_shovel', count: 1 }).catch(() => {});
      await H.grant(wsPort, myId, 'item', { invKey: 'seed_carrot', count: 1 }).catch(() => {});
      await wait(P, 1200);
      const cell = await evalIn(P, () => {
        const cells = window.__btDigCells ? window.__btDigCells(2400) : [];
        return cells.length ? cells[cells.length - 1] : null;   /* away from town-plot's cell */
      });
      if (!cell) return 'no open cell named (window.__btDigCells)';
      await standAt(P, cell.x, cell.y - 40);
      await wait(P, 1200);
      if (!(await has(P, '[data-farm-step="dig"]'))) return 'no Dig button showed';
      await P.page.click('[data-farm-step="dig"]').catch(() => {});
      for (let k = 0; k < 40 && !(await has(P, '[data-farm-step="fill"]')); k++) await wait(P, 500);
      if (!(await has(P, '[data-farm-step="fill"]'))) return 'the dig did not come back (no Fill in)';
    },
    /* the plot given back, so the screens after it see the grass as it was */
    after: async ({ P }) => {
      await P.page.click('[data-farm-step="fill"]').catch(() => {});
      await wait(P, 1500);
    },
  },
  building('forge', 'Blacksmith (forge)', 'The Blacksmith: smithing weapons and armour, hardening, smelting and salvage, its room behind the menu.'),
  building('woodwork', 'Woodworker', 'The Woodworker: bows, staffs, traps and hardened wood.'),
  /* v2.3.3516: the crack and the combine (ShardCrackPanel.jsx) -- seeded with
     shards of every land and raw gems so the picture shows rows, not the
     empty tab (the test panel's own two buttons) */
  (() => {
    const b = building('gemcut', 'Gem Works: cut gems', 'The Gem Works on its Cut gems tab: shards to gems -- a row a land to crack its shards for raw gems, three raw gems combined into an elemental gem, the Rare Gem cut into any.');
    const open = b.run;
    b.run = async (ctx) => {
      if (ctx.wsPort && ctx.myId) {
        await H.devOp(ctx.wsPort, 'kit', ctx.myId, { what: 'shards', count: 12 }).catch(() => {});
        await H.devOp(ctx.wsPort, 'kit', ctx.myId, { what: 'gems', raw: true, count: 4 }).catch(() => {});
        await wait(ctx.P, 800);
      }
      return open(ctx);
    };
    return b;
  })(),
  building('enchant', 'Gem Works: set gems', 'The Gem Works on its Set gems tab (the enchanter).'),
  building('cook', 'Cookhouse', 'The Cookhouse: recipes to cook from what you carry.'),
  building('gamble', 'Gambling Den', 'The Gambling Den: the free daily spin and the games.'),
  {
    id: 'daily-rewards', group: 'Buildings (BroTown)', title: 'Daily rewards',
    about: 'The Daily Rewards window (from the Gambling Den, or the "Daily rewards" card on the Quests page): the login streak and the free daily spin.',
    settle: 1200,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => { if (!window.__btDailyRewards) return false; window.__btDailyRewards.open('today'); return true; });
      if (!ok) return 'no daily-rewards probe';
    },
  },
  {
    id: 'login-spin', group: 'Buildings (BroTown)', title: 'Free daily spin (login wheel)',
    about: 'The login wheel: the green FREE DAILY SPIN plate, the wheel with its gold amounts (100 about half of it, a thin 10K), the fixed pointer at the top and one big SPIN button.  It opens by itself once the loading screen and a new character\'s first steps are over, once a day per account; this picture opens it by hand.',
    settle: 1500,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => { if (!window.__btLoginSpinBus) return false; window.__btLoginSpinBus.open(); return true; });
      if (!ok) return 'no login-spin probe';
    },
  },
  /* v2.3.3460: no 'daily-season' -- the daily quests and the season were put
     away in v2.3.3400, the window has no Season tab, and the picture was the
     Today page again (found by the design notes' research) */
  building('farm', 'Feed & Seed', 'The Feed & Seed: visit your farm, buy seeds, the order board.'),
  building('farmhome', 'Land Office', 'The Land Office: the trip to your own farm.'),
  /* v2.3.3785: the Bank is a vault (server/src/bank.js) -- seeded with a few
     things in the bag, so the picture shows tiles to put in, not "Your bag is
     empty" (moving them needs the door; the window shows them anywhere) */
  (() => {
    const b = building('bank', 'Bank', 'The Bank\'s vault: your gold and the vault\'s, put in and taken out by 10, 100, All or a typed amount; the vault (48 kinds) and your bag, a tap moving an item, a stack asking how many.');
    const open = b.run;
    b.run = async (ctx) => {
      if (ctx.wsPort && ctx.myId) {
        await H.grant(ctx.wsPort, ctx.myId, 'item', { invKey: 'wood_oak', count: 12 }).catch(() => {});
        await H.grant(ctx.wsPort, ctx.myId, 'item', { invKey: 'fish_minnow', count: 3 }).catch(() => {});
        await wait(ctx.P, 800);
      }
      return open(ctx);
    };
    return b;
  })(),
  building('exchange', 'General Store (market)', 'The General Store\'s Marketplace: an order book where players post buy and sell orders for kinds of gear, with a way to the Auction House at its top.'),
  building('auctionhouse', 'Auction House', 'The Auction House: its clerk behind the counter and its one button, Market, which opens the players\' listings and bids.'),
  building('party', 'Saloon', 'The Saloon: your party and finding one.'),
  building('post', 'Post Office', 'The Post Office: your mail and friends\' messages.'),
  building('sheriff', "Sheriff's Office", "The Sheriff's Office: the player list (duels start from a player's card) and the arena sign-up."),
  building('guildhall', 'Guild Hall', 'The Guild Hall: a row saying clans are parties now (made in the Saloon), and the skill guilds.'),
  /* v2.3.3899: the board opens from the square's noticeboard now, not the Town Hall's door (game/wheelNoticeboard.js); the window and its ids are the same */
  building('townhall', 'Town Board', 'The town board (v2.3.3766; on the square\'s noticeboard since v2.3.3899, the Town Hall\'s door opens nothing): the board of everything to do in the world, under eight headings (v2.3.3801: the owner\'s review\'s), a line under every tile, the leaderboard, the world map, the Codex and Journey at its foot.'),
  /* v2.3.3766: a page of the board -- the arena's, with its two pins */
  building('townhall', 'Town Board: a page', 'A page of the town board (v2.3.3766): what the arena is, where it is, and the Red pin and Blue pin buttons.', {
    id: 'building-townhall-page',
    run: async ({ P }) => {
      const ok = await evalIn(P, (p) => { if (!window.__btBuildingWindow) return false; window.__btBuildingWindow.open(p); return true; }, 'townhall');
      if (!ok) return 'no building-window probe';
      for (let i = 0; i < 30; i++) {
        const hit = await evalIn(P, () => { const t = document.querySelector('[data-board-tile="arena"]'); if (t) { t.click(); return true; } return false; });
        if (hit) break;
        await wait(P, 200);
      }
    },
  }),
  /* v2.3.3801: a page with no one place -- Town Quests', with its one action, "Open Quests" */
  building('townhall', 'Town Board: a page with one action', 'A page of the town board with no one place (v2.3.3801): Town Quests -- what they are, look for the gold "!", and one button, Open Quests, in place of the pins.', {
    id: 'building-townhall-action',
    run: async ({ P }) => {
      const ok = await evalIn(P, (p) => { if (!window.__btBuildingWindow) return false; window.__btBuildingWindow.open(p); return true; }, 'townhall');
      if (!ok) return 'no building-window probe';
      for (let i = 0; i < 30; i++) {
        const hit = await evalIn(P, () => { const t = document.querySelector('[data-board-tile="townquests"]'); if (t) { t.click(); return true; } return false; });
        if (hit) break;
        await wait(P, 200);
      }
    },
  }),
  building('hotel', 'Hotel', 'The Hotel (v2.3.3539): a free rest -- full health, stamina and mana, and Well Rested, +10% combat XP for 30 minutes -- paid by the server.'),
  building('arena', 'Gladiator Arena', 'The arena window (from the Sheriff\'s Office).'),
  {
    id: 'shop-diego', group: 'Buildings (BroTown)', title: "Diego's shop",
    about: "Diego, the shopkeeper standing outside the General Store: his shop window, buying and selling.",
    settle: 1200,
    run: async ({ P }) => { await evalIn(P, () => { if (window.__broShopBus) window.__broShopBus.setOpen(true); }); },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__broShopBus) window.__broShopBus.setOpen(false); }); },
  },
  {
    id: 'ace-flip', group: 'Buildings (BroTown)', title: "Ace's coin flip",
    about: "Ace, outside the Gambling Den: his coin flip game.",
    run: async ({ P }) => { await evalIn(P, () => { if (window.__btAceFlipBus) { window.__btAceFlipBus.setStake(0); window.__btAceFlipBus.setOpen(true); } }); },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btAceFlipBus) window.__btAceFlipBus.setOpen(false); }); },
  },

  /* ═══ OVERLAYS ═══ */
  {
    id: 'world-map', group: 'Maps and chat', title: 'World map',
    about: 'The world map (a tap on the minimap; on a phone a FRAME in the middle of the play area, the game dimmed round it, v2.3.7101): the Wheel, its eight lands, where you are, the quest\'s road, zoom buttons and the compass, and the key bottom left -- its marks little pictures of what they mark (a house, a tent, two peaks, an arch, a flag; zoomed in a horned head for a monster, a fish, a tree, a rock with metal, a person), drawn the same on the map.',
    settle: 1600,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => { if (!window.__btWorldMapOpen) return false; window.__btWorldMapOpen(true); return true; });
      if (!ok) return 'no world-map probe';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btWorldMapOpen) window.__btWorldMapOpen(false); }); },
  },
  {
    id: 'world-map-pin', group: 'Maps and chat', title: 'World map, your pins',
    about: 'The world map with both your pins up (a tap on open ground drops one, blue then red; a tap on one lifts it): the blue and the red pin on the map, a dashed line from you to each in its colour, "Remove blue" and "Remove red" in the map\'s header (v2.3.7400: never on the map; +, − and ◎ alone on its right edge), "your pins" in the key; the minimap shows them too, with a solid line to each (v2.3.3879, v2.3.4045).',
    settle: 1600,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        if (!window.__btMapPin || !window.__btWorldMapOpen || !S || !S.player) return false;
        window.__btMapPin.set(S.player.x - 260, S.player.y - 180, 'blue');
        window.__btMapPin.set(S.player.x + 300, S.player.y + 120, 'red');
        window.__btWorldMapOpen(true);
        return true;
      });
      if (!ok) return 'no map-pin probe';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btWorldMapOpen) window.__btWorldMapOpen(false); if (window.__btMapPin) window.__btMapPin.clear(); }); },
  },
  /* v2.3.4045: the pins' three cards (ui/PinCards.jsx) */
  {
    id: 'map-pin-replace', group: 'Maps and chat', title: 'World map, replace which pin?',
    about: 'Both pins are up and you tap open ground on the world map: the map\'s header asks "Replace which pin?" and its chips become Blue, Red and Cancel (v2.3.7400; a card over the map until then, v2.3.4045), and a white ghost pin stands where you tapped.',
    settle: 1600,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        if (!window.__btMapPin || !window.__btWorldMapOpen || !S || !S.player) return false;
        window.__btMapPin.set(S.player.x - 260, S.player.y - 180, 'blue');
        window.__btMapPin.set(S.player.x + 300, S.player.y + 120, 'red');
        window.__btWorldMapOpen(true);
        return true;
      });
      if (!ok) return 'no map-pin probe';
      await P.page.waitForTimeout(1200);
      /* a tap on open ground, a little below the middle (clear of the pins and the key) */
      const tapped = await evalIn(P, () => {
        const cv = document.querySelector('[data-world-map-canvas]');
        if (!cv) return false;
        const r = cv.getBoundingClientRect(), x = r.left + r.width * 0.62, y = r.top + r.height * 0.42;
        const ev = (t) => cv.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 9, isPrimary: true, button: 0, clientX: x, clientY: y }));
        ev('pointerdown'); ev('pointerup');
        return true;
      });
      if (!tapped) return 'no world-map canvas';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btWorldMapOpen) window.__btWorldMapOpen(false); if (window.__btMapPin) window.__btMapPin.clear(); }); },
  },
  {
    id: 'map-pin-arrive', group: 'Maps and chat', title: 'You reached a pin',
    about: 'Walking up to one of your pins (within about 160 game px), out of a fight and with no other card up: a small card beside or under the minimap, "You reached the blue pin. Remove it?" with Remove and Keep (and a ✕, which keeps it). Keep leaves the pin up and it never asks again (v2.3.4045).',
    settle: 900,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        if (!window.__btMapPin || !S || !S.player) return false;
        window.__btMapPin.set(S.player.x + 90, S.player.y - 40, 'blue');
        return window.__btMapPin.open('arrive', 'blue');
      });
      if (!ok) return 'no map-pin probe';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btMapPin) window.__btMapPin.clear(); }); },
  },
  {
    id: 'map-pin-remove', group: 'Maps and chat', title: 'Remove a pin (from the minimap)',
    about: 'A tap on one of your pins on the minimap: instead of opening the world map, a small card beside or under the minimap asks "Remove the red pin?" with Remove and Cancel (and a ✕). A tap anywhere else on the minimap still opens the map (v2.3.4045).',
    settle: 900,
    run: async ({ P }) => {
      const ok = await evalIn(P, () => {
        const S = window._gameState && window._gameState.current;
        if (!window.__btMapPin || !S || !S.player) return false;
        window.__btMapPin.set(S.player.x + 600, S.player.y - 300, 'red');
        return window.__btMapPin.open('remove', 'red');
      });
      if (!ok) return 'no map-pin probe';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btMapPin) window.__btMapPin.clear(); }); },
  },
  {
    id: 'chat', group: 'Maps and chat', title: 'Chat',
    about: 'Writing in the chat.  On a phone a tap on your own bro opens the chat box high over him, its tail pointing down at him (no Send button: the keyboard\'s own key sends; the smiley opens the emotes, the mic types by voice); on a computer C opens the chat bar at the top (All / Area / Whisper, the line and Send).',
    /* v2.3.3460: each the way its player opens it -- a phone's tap on your
       own bro raises the box over his head (chatBubbleBus, as BroTown's
       self-tap does, the band folded to its bar first), C on a computer the
       chat bar.  v2.3.3407 opened the computer's bar on the phones too: found
       by the design notes' research */
    run: async ({ P, view }) => {
      if (view.touch) {
        const ok = await evalIn(P, () => {
          const b = window.__broDashPanelBus;
          if (b && b.state && b.state.mode !== 'bar') b.toBar();
          if (!window.__broChatBubbleBus) return false;
          window.__broChatBubbleBus.setOpen(true);
          return true;
        });
        if (!ok) return 'no chat box bus';
      } else {
        await evalIn(P, () => { if (window._uiPanels) window._uiPanels.chatOpen(true); });
      }
    },
  },
  {
    id: 'player-list', group: 'Other players', title: 'Player list',
    about: 'Everyone in the game: the list a party or a duel starts from.',
    run: async ({ P }) => { await evalIn(P, () => { if (window.__broLegacyUI) window.__broLegacyUI.playersOpen(); }); },
  },
  /* v2.3.3460: the card a tap on another player opens -- the review had none:
     a sparring clone of you (the test panel's, standing still) is the player */
  {
    id: 'player-card', group: 'Other players', title: 'Another player\'s card',
    about: 'What a tap on another player opens: their portrait (a tap on it opens their Inspect card), name and level, the buttons to party, trade, add a friend and duel, and Mute, Block and Report.  The player here is a sparring clone of you from the test panel, standing still.',
    settle: 1500,
    run: async ({ P, wsPort, myId }) => {
      const r = await H.devOp(wsPort, 'spar', myId, { add: 'sword', skill: 'dummy' }).catch((e) => ({ error: String(e) }));
      if (r && r.ok === false) return 'no clone: ' + (r.error || JSON.stringify(r));
      const id = await sparCloneId(P);
      if (!id) return 'no clone came';
      await wait(P, 800);
      const ok = await evalIn(P, (cid) => !!(window.__broInspectPlayer && window.__broInspectPlayer(cid)), id);
      if (!ok) return 'the card did not open';
      /* v2.3.6926 (card OG part 5): the tap shows them in the band; the card is its "..." */
      await wait(P, 700);
      await evalIn(P, () => { const b = document.querySelector('[data-dash-inspect] [data-inspect-act="more"]'); if (b) b.click(); });
    },
    after: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'spar', myId, { clear: true }).catch(() => {});
      await wait(P, 1000);
    },
  },
  /* v2.3.6926 (card OG part 5): what a tap on another player shows now: their panels in the band */
  {
    id: 'dash-inspect', group: 'Other players', title: 'Another player, in the dashboard',
    about: 'What a tap on another player (or inspect from Friends) shows: no window over the world, the band shows THEIR three panels in the Bro tab\'s place (the owner, 2026-12-01: ""inspect" players just changes the dashboard instead of a new overlay menu").  Left: their Sword, Bow and Staff levels, Party, Trade, Duel and Add friend, "..." (the whole player card: clan, mute, block, report) and Back to Bro.  Middle: their name, Lv and full-body bro, their title, clan and AP where they fit.  Right: Equipped, the pieces the phone knows of them at their cells, the rest plain.  With the worker\'s sheet of a real player (v2.3.6933, card OG part 13): their ELO, ATK and DEF of their best weapon under the name, an Info | Skills pair of tabs (their ten life skills, the level on each), and all nine of their cells.  The player here is a sparring clone of you (no sheet: the panels as before).  ?dashinspect=0 the card instead.',
    settle: 1500,
    run: async ({ P, wsPort, myId }) => {
      const r = await H.devOp(wsPort, 'spar', myId, { add: 'sword', skill: 'dummy' }).catch((e) => ({ error: String(e) }));
      if (r && r.ok === false) return 'no clone: ' + (r.error || JSON.stringify(r));
      const id = await sparCloneId(P);
      if (!id) return 'no clone came';
      await wait(P, 800);
      const ok = await evalIn(P, (cid) => !!(window.__broInspectPlayer && window.__broInspectPlayer(cid)), id);
      if (!ok) return 'the player was not shown';
      await wait(P, 700);
      if (!(await has(P, '[data-dash-inspect]'))) return 'the band did not show them (the new frame, or ?dashinspect=0)';
    },
    after: async ({ P, wsPort, myId }) => {
      await evalIn(P, () => { const b = document.querySelector('[data-dash-inspect] [data-inspect-act="back"]'); if (b) b.click(); }).catch(() => {});
      await H.devOp(wsPort, 'spar', myId, { clear: true }).catch(() => {});
      await wait(P, 1000);
    },
  },
  /* v2.3.4988: the window a TAP on another player opens out of town (the
     review had none): a stand-in player, held by the QA handle */
  {
    id: 'nml-ask-tap', group: 'Other players', title: 'A tap on a player in No man\'s land',
    about: 'Out of town (No man\'s land begins just outside BroTown) a tap on another player opens this small window at the top instead of the player card: "Attack <name>?" with their level, the red skull and its (i), and Attack, Party, Trade and Ignore (Trade since v2.3.4988: the owner, "add trading to the character menu when you tap another player"). Shown with a stand-in player.',
    run: async ({ P }) => {
      await evalIn(P, () => { window.__btPlaceHold = { nml: 1, red: 0 }; if (window.__btNmlAsk && window.__btNmlAsk.hold) window.__btNmlAsk.hold({ name: 'Rival Bro', lv: 3 }); });
      await wait(P, 700);
      if (!(await has(P, '[data-nml-ask]'))) return 'the window did not open (no __btNmlAsk.hold, or no worker trade)';
    },
    after: async ({ P }) => { await evalIn(P, () => { if (window.__btNmlAsk && window.__btNmlAsk.hold) window.__btNmlAsk.hold(null); window.__btPlaceHold = null; }).catch(() => {}); await wait(P, 400); },
  },
  /* v2.3.3768: the party strip folds to a chip (PartyHUD.jsx, game/partyChip.js):
     a party of four drawn from a stand-in roster (you, the leader, and three
     friends, one of them low), folded as it is by default and opened as a tap
     opens it.  View state only: the worker knows no such party. */
  {
    id: 'party-hud', group: 'Other players', title: 'In a party: the chip',
    about: 'In a party of four (shown with stand-in friends): the party chip at the top left -- the party mark, 4/4 and a pip a friend, coloured as their health bar (one friend low, in red).  A tap opens the list.',
    run: async ({ P }) => { await partyStub(P, false); },
    after: async ({ P }) => { await partyStub(P, null); },
  },
  {
    id: 'party-hud-open', group: 'Other players', title: 'In a party: the list opened',
    about: 'The same party with its list opened by a tap: each member\'s name, level and health bar, the leader\'s crown, a kick (two taps) on each friend for the leader, and ✖ to leave (two taps).  A tap on its head folds it back to the chip.',
    run: async ({ P }) => { await partyStub(P, true); },
    after: async ({ P }) => { await partyStub(P, null); },
  },
  {
    id: 'inspect-self', group: 'Other players', title: 'An Inspect card (your own)',
    about: 'The Inspect card, a player\'s profile (level, achievement points, the title they chose and their rarest achievement, the three combat levels, what they wear, kills), here your own -- the one way to show it without a second player.  For another player it opens from the portrait on their card, with Invite to Party, Trade and Duel at its foot; nothing in the game opens your own yet (where its button goes is the owner\'s call).',
    run: async ({ P }) => { await evalIn(P, () => { if (window.__broInspectSelf) window.__broInspectSelf(); }); },
  },
  {
    id: 'trade-request', group: 'Other players', title: 'A trade request',
    about: 'Another player asking to trade with you (shown with a stand-in player): the trade drawer over the dashboard, "Open trade" or "Decline". Opened, the trade is a drawer joined to the top of your bag.',
    /* v2.3.3460: the drawer today's worker raises (trade2_invite ->
       TradeWindowPanel's invite stub).  v2.3.3407 showed IncomingTradePanel,
       the one-way gift card kept only for an old worker -- found by the
       design notes' research: a screen no player sees */
    run: async ({ P }) => { await evalIn(P, () => window._uiPanels.trade2({ invite: true, from: 'bp_demo', fromName: 'Rival Bro', ts: Date.now() })); },
  },
  {
    id: 'duel-request', group: 'Other players', title: 'A duel challenge',
    about: 'Another player challenging you to a duel (shown with a stand-in player): Accept or Decline.  A challenge from a player\'s card carries no stake, so there is no wager line.',
    /* v2.3.3460: no wager -- the one sender (InspectPlayerPanel) sends 0, so
       v2.3.3407's 500 drew a line no player sees */
    run: async ({ P }) => { await evalIn(P, () => window._uiPanels.duelRequest({ fromId: 'bp_demo', fromName: 'Rival Bro', wager: 0 })); },
  },

  /* ═══ LIFE SKILLS ═══ */
  {
    id: 'harvest-near', group: 'Harvesting (life skills)', title: 'At a tree, with an axe',
    about: 'Standing at a resource you hold the tool for: its name over it, and on a phone the right button showing the tool (a word -- WAIT, then CHOP, PUMP, REEL or FLIP -- comes only once the harvest has started).  A tap (phone), E or a click (computer) starts the harvest.',
    run: async (ctx) => {
      const { P } = ctx;
      const node = await nearestNode(P, 'tree', ctx.used || []);
      if (!node) return 'no tree near';
      (ctx.used = ctx.used || []).push(node.id);
      ctx.node = node;
      /* v2.3.3481: the 2026-10-19 UI review read "Pine Log over empty grass,
         no tree": 130 px NORTH of the node stood the bro behind the trunk,
         under the crown, and a tree whose crown covers you is drawn see-through
         (0.42, tierTrees.js behindTree) -- a green pine on green grass all but
         gone in a JPEG.  In front of the trunk instead, as a player walking up
         from the south stands: the woodcutter's own side of it, inside the reach
         the next screen chops from (a tier-1 tree's reach box, BroTown
         nodeReachDist), the boots south of its foot. */
      await H.hopTo(P, node.x - 60, node.y + 10);
      await wait(P, 1500);
    },
  },
  {
    id: 'harvest-windup', group: 'Harvesting (life skills)', title: 'Chopping: the hits land',
    about: 'The harvest under way: the character chops, each hit a number off the tree, the green bar over the tree counting its HP down ("7/10"), the button\'s ring filling.',
    settle: 300,
    run: async (ctx) => {
      const { P } = ctx;
      await evalIn(P, () => { const S = window._gameState.current; if (S._interactNow) S._interactNow(); });
      const ok = await P.page.waitForFunction(() => {
        const ex = window._gameState.current._extraction;
        return !!(ex && ex.hits && ex.hits.shown >= 2);
      }, null, { timeout: 25000, polling: 100 }).then(() => true).catch(() => false);
      if (!ok) return 'the hits did not start';
    },
    keep: true,
  },
  {
    id: 'harvest-ready', group: 'Harvesting (life skills)', title: 'Chopping: the gesture',
    about: 'The tree is down to 0 and the game asks for the gesture: on a phone, chop side to side on the right button (the axe and arrows show how); on a computer, drag the mouse side to side or hold E (the line over the button says so).',
    run: async ({ P }) => {
      const ok = await P.page.waitForFunction(() => {
        const ex = window._gameState.current._extraction;
        return !!(ex && ex.status === 'ready');
      }, null, { timeout: 60000, polling: 150 }).then(() => true).catch(() => false);
      if (!ok) return 'the window never opened';
      await wait(P, 700);
    },
    after: async ({ P }) => {
      /* finish it the computer's way (E held) or walk off: either ends it */
      await evalIn(P, () => { const S = window._gameState.current; if (S._harvestKeys) S._harvestKeys.down(); });
      await wait(P, 2500);
      await evalIn(P, () => { const S = window._gameState.current; if (S._harvestKeys) S._harvestKeys.up(); S._extraction = null; });
    },
  },
  /* v2.3.6958 (card OG part 37): a catch's weight on the fish card, in the quest card's form (ui/panels/FishCatchPop.jsx; mp-fishcard) */
  {
    id: 'fish-card', group: 'Harvesting (life skills)', title: 'A fish caught: its weight on the card',
    about: 'A fish caught: the server weighs it at the catch, and a card in the quest card\'s form says it over your bro. An ordinary catch is one short line ("Minnow · 0.12 kg") for 4 s; your personal best of that fish is the big card for 8 s: "NEW PERSONAL BEST", the fish and its weight, "Your heaviest Minnow yet!" (the first of a kind is always one). An albino or a large one says so in its name. A tap puts it away; a new catch replaces it. ?fishcard=0: only an albino\'s or a large one\'s floating words, as before.',
    settle: 300,
    run: async ({ P, wsPort, myId }) => {
      await H.grant(wsPort, myId, 'item', { invKey: 'fishing_pole', count: 1 }).catch(() => {});
      const spot = await evalIn(P, () => {
        const S = window._gameState.current, p = S.player;
        let best = null, d = Infinity;
        for (const n of S.gatherNodes || []) {
          if (n.nodeType !== 'fishSpot' || (n.gatherLvl || 1) !== 1) continue;
          const dd = Math.hypot(n.x - p.x, n.y - p.y);
          if (dd < d) { d = dd; best = { id: n.id, x: n.x, y: n.y }; }
        }
        return best;
      });
      if (!spot) return 'no first-tier fish spot in the world';
      await H.hopTo(P, spot.x + 52, spot.y - 43);
      await wait(P, 800);
      for (let i = 0; i < 4; i++) {
        await evalIn(P, (id) => { const S = window._gameState.current; S.channel.send({ type: 'node_strike', payload: { id, zone: 'wheel', accuracy: 'good' } }); }, spot.id);
        for (let k = 0; k < 24; k++) {
          if (await has(P, '[data-fish-card]')) return undefined;
          await wait(P, 250);
        }
      }
      return 'no fish card showed (no catch, or the worker does not weigh at the catch)';
    },
  },

  /* ═══ A FIGHT ═══ */
  {
    id: 'spar-fight', group: 'Fighting', title: 'A fight (sparring clone)',
    about: 'Fighting: your target\'s HP bar and name plate, damage numbers, and on a phone the shield, special and attack buttons that come up in a fight.  The opponent is a sparring clone from the test panel.',
    settle: 2500,
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 30 }).catch(() => {});
      await armForFight(P, wsPort, myId);   /* v2.3.3481: so Special and Shield can come up */
      const r = await H.devOp(wsPort, 'spar', myId, { add: 'sword', skill: 'easy' }).catch((e) => ({ error: String(e) }));
      if (r && r.ok === false) return 'no clone: ' + (r.error || JSON.stringify(r));
      await wait(P, 3000);
      /* aim at it, as a tap does (game/spar.js sparAim's own lock) */
      const id = await sparCloneId(P);
      if (!id) return 'no clone came';
      await evalIn(P, (cid) => {
        const S = window._gameState.current;
        const o = S.others && S.others[cid];
        if (o) S.lockedTarget = { type: 'player', id: cid, ref: o, spar: true };
        /* v2.3.3481: and hold Attack, as a thumb on the button does, so the
           blows land in the picture: the clone's HP bar shows only once it is
           hurt, and the numbers only with a blow (the review's picture had
           neither -- the bro never swung) */
        S.autoAttack = true;
      }, id);
    },
    after: async ({ P, wsPort, myId }) => {
      await evalIn(P, () => { const S = window._gameState.current; if (S) S.autoAttack = false; }).catch(() => {});   /* v2.3.3481 */
      await H.devOp(wsPort, 'spar', myId, { clear: true }).catch(() => {});
      await wait(P, 1000);
    },
  },
  /* v2.3.3973: the lock you chose wears a thin pulsing reticle (the owner:
     "Thin the reticle when you lock on target so it's just a thin larger line
     that grows and shrinks while on target"), at Frost Ridge's first snowmen */
  {
    id: 'lock-reticle', group: 'Fighting', title: 'A monster you locked on',
    about: 'A snowman you clicked or tapped to lock on: four thin orange corner lines round it, slowly growing and shrinking, with the orange chip over its head.  With a sword in hand and no lock, the same lines, softer, come up on a monster as soon as it is inside your swing\'s reach.',
    settle: 1500,
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 30 }).catch(() => {});
      const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
      const at = WHEEL_SPAWNS.frost && WHEEL_SPAWNS.frost.points[0];
      if (!at) return 'no Frost Ridge spawn';
      await H.hopTo(P, at[0] + 150, at[1] + 220, { tries: 260 });
      await wait(P, 2500);
      const ok = await evalIn(P, () => {
        const S = window._gameState.current, p = S.player;
        const m = (S.monsters || []).filter((q) => q && q.alive !== false && (q.curHp == null || q.curHp > 0))
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (!m) return false;
        S.lockedTarget = { type: 'monster', id: m.id, ref: m, src: 'tap' };   /* as a click or a tap locks it */
        return true;
      });
      if (!ok) return 'no monster near';
    },
    after: async ({ P }) => { await evalIn(P, () => { const S = window._gameState.current; if (S) S.lockedTarget = null; }).catch(() => {}); await wait(P, 300); },
  },
  /* ═══ v2.3.6543: THE TWO BUTTONS (card CT PR 4; `?manual=5`, a trial) ═══
     The page put on the trial the way `?manual=5` does at load
     (window.__btManual.set: the worker is not asked), a sword and a shield in
     hand; touch only, so the phone views.  First at rest in BroTown, nothing
     in sight; then at Frost Ridge's first snowmen, the body turned toward one
     by a real thumb on the left stick (a short push: the turn, not the walk),
     the sight line drawn and Block and the specials come.  Put back on
     today's combat after. */
  /* v2.3.6640 (card PAD; game/padSkin.js, panels/PadHousings.jsx): the touch
     controls as one game controller, the owner's mockup of 2026-11-25;
     v2.3.6641 (part 3): one shell seated on the band */
  {
    id: 'pad-controller', group: 'Fighting', title: 'The controller: one shell on the band, every control in its well',
    about: 'The touch controls as one housing seated on the dashboard (the owner\'s redesign, 2026-11-25; since v2.3.6941 the owner\'s black leather plate and buttons of 2026-12-02, `?padart=0` the steel): the stick\'s lobe at the left, three weapon wells on the rail, the right lobe with a row of three small wells (the skateboard or Charge, the middle well, Special) over the big left button (Jump; the shield in a fight, Jump then the middle well) and Attack. A control the game hides leaves its well empty. `?padskin=0` gives the old look.',
    views: ['portrait', 'landscape'],
    settle: 1200,
    run: async ({ P }) => {
      await wait(P, 600);
      const ok = await evalIn(P, () => !!document.querySelector('[data-padhousing="shell"]') && !!document.querySelector('.bt-pad'));
      return ok ? undefined : 'no controller drawn';
    },
  },
  {
    id: 'two-buttons', group: 'Fighting', title: 'The two buttons, nothing in sight',
    about: 'The two-button trial (`?manual=5`) with no monster in sight: on the right only the Attack button (raised, a bevel) and Jump, laid out for a right thumb (v2.3.6549: Attack low by the edge, Jump on the arc beside it). Block comes when a monster is in your sight (or hits you), Charge with a sword when one is in sight but too far, and the specials only once one is in reach.',
    views: ['portrait', 'landscape'],
    settle: 1200,
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 30 }).catch(() => {});
      await evalIn(P, () => { window.__btManual.set(5); });
      await armForFight(P, wsPort, myId);
      await wait(P, 900);
      const m = await evalIn(P, () => window.__btManual.mode());
      if (m !== 5) return 'the page is not on the two buttons (mode ' + m + ')';
    },
  },
  {
    id: 'two-buttons-sighted', group: 'Fighting', title: 'The two buttons, a monster in sight',
    about: 'The two-button trial with a snowman in your sight (within the sword\'s 440 px, in front of you) but too far for the sword: Block has come up on its own spot of the thumb\'s arc, and Charge (the sword with speed lines) beside it: a press dashes your bro to the snowman. Special stays away until the snowman is in reach (v2.3.6549). They go about half a second after it leaves your sight.',
    views: ['portrait', 'landscape'],
    settle: 1200,
    run: async ({ P, wsPort, myId, view }) => {
      await evalIn(P, () => { window.__btManual.set(5); });
      const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
      const at = WHEEL_SPAWNS.frost && WHEEL_SPAWNS.frost.points[0];
      if (!at) return 'no Frost Ridge spawn';
      await H.hopTo(P, at[0] + 150, at[1] + 220, { tries: 260 });
      await wait(P, 2500);
      const a = await evalIn(P, () => {
        const S = window._gameState.current, p = S.player;
        const m = (S.monsters || []).filter((q) => q && q.alive !== false && (q.curHp == null || q.curHp > 0))
          .sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
        return m ? Math.atan2(m.y - p.y, m.x - p.x) : null;
      });
      if (a == null) return 'no monster near';
      /* a short push on the left stick toward it: the TURN (game/stickZones.js) */
      const vp = view.viewport;
      const cdp = await P.ctx.newCDPSession(P.page);
      const x = Math.round(vp.width * 0.18), y = Math.round(vp.height * (view.id === 'landscape' ? 0.45 : 0.66));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 42 }] });
      await wait(P, 80);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(x + 10 * Math.cos(a)), y: Math.round(y + 10 * Math.sin(a)), id: 42 }] });
      await wait(P, 700);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
      const seen = await P.page.waitForFunction(() => { const S = window._gameState.current; return S && S._sightPhase === 'sighted'; }, null, { timeout: 8000, polling: 150 }).then(() => true).catch(() => false);
      if (!seen) return 'no monster came into sight';
    },
    after: async ({ P }) => { await evalIn(P, () => { window.__btManual.set(4); const S = window._gameState.current; if (S) S.lockedTarget = null; }).catch(() => {}); await wait(P, 300); },
  },
  /* v2.3.6549 (card CT part 16): a monster IN REACH: the specials come, Charge
     goes, Block stays on its spot (the sighted scene, then a hop beside the
     snowman) */
  {
    id: 'two-buttons-reach', group: 'Fighting', title: 'The two buttons, a monster in reach',
    about: 'The two-button trial with a snowman in the sword\'s reach (where a swing would connect): Special has come up on the thumb\'s arc above Attack, Block stays where it was, and Charge has gone (you are already there). Whirlwind joins them once a monster is locked. Every button keeps its own spot whatever else comes or goes.',
    views: ['portrait', 'landscape'],
    settle: 1200,
    run: async (ctx) => {
      const sighted = STATES.find((x) => x.id === 'two-buttons-sighted');
      const why = await sighted.run(ctx);
      if (typeof why === 'string') return why;
      const { P } = ctx;
      const m = await evalIn(P, () => {
        const S = window._gameState.current, p = S.player;
        const q = (S.monsters || []).filter((x) => x && x.alive !== false && (x.curHp == null || x.curHp > 0))
          .sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
        return q ? { x: q.x, y: q.y, a: Math.atan2(q.y - p.y, q.x - p.x) } : null;
      });
      if (!m) return 'no monster near';
      await H.hopTo(P, Math.round(m.x - 60 * Math.cos(m.a)), Math.round(m.y - 60 * Math.sin(m.a)), { tries: 260 });
      const near = await P.page.waitForFunction(() => { const S = window._gameState.current; return S && S._thumbPhase === 'reach'; }, null, { timeout: 8000, polling: 150 }).then(() => true).catch(() => false);
      if (!near) return 'no monster came into reach';
    },
    after: async ({ P }) => { await evalIn(P, () => { window.__btManual.set(4); const S = window._gameState.current; if (S) S.lockedTarget = null; }).catch(() => {}); await wait(P, 300); },
  },
  /* v2.3.6548 (card CT part 15, tap and hold): the ring filling round Attack
     while a finger holds it on a locked monster (`?autohold=3000` for the
     picture, so the fill is about a third round at the capture) */
  {
    id: 'two-buttons-hold', group: 'Fighting', title: 'The two buttons, Attack held: the ring filling',
    about: 'The two-button trial with a monster locked by a tap and Attack held down: a gold ring fills round the button (600 ms by default; here slowed to 3 s for the picture). When it is full auto-attack is on and the button is pressed in and lit; a lift before that was just a tap (one attack, the lock kept).',
    views: ['portrait', 'landscape'],
    settle: 200,
    run: async (ctx) => {
      const sighted = STATES.find((x) => x.id === 'two-buttons-sighted');
      const why = await sighted.run(ctx);
      if (typeof why === 'string') return why;
      const { P } = ctx;
      await evalIn(P, () => { const u = new URL(location.href); u.searchParams.set('autohold', '3000'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); });
      const c = await evalIn(P, () => { const el = document.querySelector('.bt-rjoy-base'); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
      if (!c) return 'no Attack button';
      const cdp = await P.ctx.newCDPSession(P.page);
      const tap = async (ms) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y, id: 43 }] }); await wait(P, ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); };
      await tap(100);   /* the tap: locked */
      await wait(P, 500);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y, id: 43 }] });
      await wait(P, 900);
      return { release: async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); } };
    },
    after: async ({ P }) => { await evalIn(P, () => { const u = new URL(location.href); u.searchParams.delete('autohold'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); window.__btManual.set(4); const S = window._gameState.current; if (S) S.lockedTarget = null; }).catch(() => {}); await wait(P, 300); },
  },
  /* v2.3.6550 (card CT part 17, the button under the thing; game/contextButton.js,
     panels/ContextButton.jsx): in the two buttons a brass button stands under
     the one nearest thing to do -- CHOP under a pine with the axe held, TALK
     under a townsperson -- and Attack keeps its sword */
  {
    id: 'two-buttons-ctx-tree', group: 'Fighting', title: 'The two buttons, beside a tree: CHOP under it (?ctxharvest=1)',
    about: 'The two-button trial beside a pine with the axe in the bag: a brass CHOP button (the axe\'s picture and the word) stands just under the tree, and the Attack button keeps its sword (the owner: "Attack button always stays attack"). A tap on CHOP starts the chop; during it the same button wears the beat (CHOP), and the strokes are made on it. The same at an ore vein (MINE), a fishing spot (FISH) and a campfire (COOK). ?ctxbuttons=0 gives the old Attack, which turned into the harvest button.',
    views: ['portrait', 'landscape'],
    settle: 800,
    run: async ({ P, wsPort, myId }) => {
      /* v2.3.6922 (card OG): the button under a node is `?ctxharvest=1`'s now (read at each ask) */
      await evalIn(P, () => { const u = new URL(location.href); u.searchParams.set('ctxharvest', '1'); history.replaceState(history.state, '', u.toString()); });
      await evalIn(P, () => { window.__btManual.set(5); });
      await H.leaveNpc(P, 'mayor_bro').catch(() => {});
      await H.grant(wsPort, myId, 'item', { invKey: 'woodcutting_axe', count: 1 }).catch(() => {});
      await wait(P, 800);
      const t = await evalIn(P, () => {
        const S = window._gameState.current, p = S.player;
        const n = (S.gatherNodes || []).filter((q) => q && q.nodeType === 'tree' && q.alive !== false)
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        return n ? { x: n.x, y: n.y } : null;
      });
      if (!t) return 'no tree near';
      for (const dx of [34, -34]) {
        await H.hopTo(P, Math.round(t.x + dx), Math.round(t.y), { tries: 40 });
        await wait(P, 900);
        if (await evalIn(P, () => { const b = document.querySelector('.bt-ctx-btn'); return !!b && b.getAttribute('data-show') === '1'; })) return undefined;
      }
      return 'no CHOP button beside the tree';
    },
    after: async ({ P }) => { await evalIn(P, () => { window.__btManual.set(4); const u = new URL(location.href); u.searchParams.delete('ctxharvest'); history.replaceState(history.state, '', u.toString()); }).catch(() => {}); await wait(P, 400); },   /* v2.3.6922: and ctxharvest dropped */
  },
  {
    /* v2.3.6552 (card CT part 19): TALK is the owner's pill, the picture alone;
       v2.3.6553 (part 21): below his name tag and quest line */
    id: 'two-buttons-ctx-talk', group: 'Fighting', title: 'The two buttons, beside a townsperson: the talk pill below his name tag',
    about: 'The two-button trial standing beside Mayor Bro (within 120 px): the owner\'s talk pill (a small dark slate pill with a gold rim and a cream speech bubble with three dots, about 44 x 30, no word; v2.3.6552, the owner: "Your talk button is intrusive use the left icon I attached here instead") stands below everything written under him (v2.3.6553, the owner: "Talk icon below npc"): under his name tag and, when it shows, his "1 quest available" line, about 6 px under the lowest, centred on him and never over either, in a clear 48 px touch box. Nothing opens by itself; a tap on it talks to him, exactly as a tap on him does (which still works). Only the nearest one thing gets a button; CHOP, MINE, FISH and COOK keep the brass word button.',
    views: ['portrait', 'landscape'],
    settle: 800,
    run: async ({ P }) => {
      await evalIn(P, () => { window.__btManual.set(5); });
      await H.leaveNpc(P, 'mayor_bro').catch(() => {});
      await evalIn(P, () => {
        const S = window._gameState.current;
        const m = (S.npcs || []).find((n) => /mayor/i.test(n.name || n.id || ''));
        if (m) { S.player.x = m.x + 60; S.player.y = m.y + 40; }
      });
      await wait(P, 1200);
    },
    after: async ({ P }) => { await evalIn(P, () => { window.__btManual.set(4); }).catch(() => {}); await wait(P, 400); },
  },
  {
    /* v2.3.3817: the death card, staged (a real death's is mp-deathcard's),
       then let go */
    id: 'death-card', group: 'Fighting', title: 'You died (the death card)',
    about: 'The card over the scene for the five seconds between a death and coming back: "You died", what killed you, and "Back in BroTown in N" counting down. It never takes a tap or a click. Once you are back, one line in the chat says what happened.',
    run: async ({ P }) => {
      await evalIn(P, () => {
        const S = window._gameState.current;
        /* restaged every 4 s, so the picture reads as a real death's does
           ("in 5", "in 4"), whenever the shot is taken */
        const stage = () => { const S = window._gameState.current; if (S) S._deathCard = { at: Date.now(), ms: 5000, killer: 'Blue Slime', pvp: false, keptBag: false, lost: null }; };
        stage();
        clearInterval(window.__uiDeathStage);
        window.__uiDeathStage = setInterval(stage, 4000);
      });
      await wait(P, 700);
    },
    after: async ({ P }) => { await evalIn(P, () => { clearInterval(window.__uiDeathStage); const S = window._gameState.current; if (S) S._deathCard = null; }).catch(() => {}); await wait(P, 400); },
  },
  /* v2.3.5093: THE OWNER'S CARD, THE ECONOMY (src/ui/panels/EconCard.jsx; the
     grand plan's step 10.4, card E PR 12): a box of the Test panel, the
     owner's own.  The panel is opened the owner's way (a long press on the
     top bar's centre) and keyed with the QA worker's admin key, as
     H.warpToZone does; then "Show the economy" reads the day's book */
  {
    id: 'dev-econ-card', group: 'The owner\'s Test panel', title: 'The owner\'s card: the economy',
    about: 'The owner\'s Test panel, its economy box: the five numbers (those nothing counts yet say so), then each day of the book: gold and items the game made and destroyed, and the room\'s own counts.',
    run: async ({ P }) => {
      const up = () => evalIn(P, () => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
      if (!(await up())) {
        await evalIn(P, async () => {
          const el = Array.from(document.querySelectorAll('[data-dev-door]')).find((d) => { const q = d.getBoundingClientRect(); return q.width > 4 && q.height > 4; }) || document.querySelector('.bt-zone-header__title');   /* v2.3.7260: the default look has no top bar: the door shown (the HUD's frame) is the hold (devDoor.js) */
          if (!el) return;
          const r = el.getBoundingClientRect();
          const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch' };
          el.dispatchEvent(new PointerEvent('pointerdown', o));
          await new Promise((res) => setTimeout(res, 1500));
          el.dispatchEvent(new PointerEvent('pointerup', o));
        });
        for (let i = 0; i < 40 && !(await up()); i++) await wait(P, 250);
        if (!(await up())) return 'the Test panel did not open';
      }
      await evalIn(P, (k) => {
        const inp = document.querySelector('input[type="password"]');
        if (!inp) return;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, k);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const b = Array.from(document.querySelectorAll('button')).find((n) => (n.textContent || '').indexOf('Save key') >= 0);
        if (b) b.click();
      }, H.ADMIN_KEY);
      await wait(P, 1200);
      /* the box is far down the panel: brought into view first */
      const there = await evalIn(P, () => { const b = document.querySelector('[data-econ-load]'); if (b) b.scrollIntoView({ block: 'center' }); return !!b; });
      if (!there) return 'the Test panel has no economy box (the key not taken?)';
      await wait(P, 300);
      const e = await tapSel(P, '[data-econ-load]');
      if (e) return 'no Show the economy button (' + e + ')';
      await P.page.waitForSelector('[data-econ-card]', { timeout: 8000 }).catch(() => {});
      await evalIn(P, () => { const c = document.querySelector('[data-econ-card]'); if (c) c.scrollIntoView({ block: 'start' }); });
      await wait(P, 400);
    },
    after: async ({ P }) => { await devClose(P); },
  },
  /* v2.3.6001: THE USAGE METER (src/ui/panels/UsageMeter.jsx; card CS PR 2):
     a box of the Test panel, opened and keyed as the economy box above, then
     "Show usage" reads GET /dev/usage */
  {
    id: 'dev-usage-meter', group: 'The owner\'s Test panel', title: 'The usage meter',
    about: 'The owner\'s Test panel, its Usage box: today\'s rows written with the estimate against the free and paid plans (or "Too early"), Cloudflare\'s page named as the truth, today and since the server started (rows written, read, messages, the biggest kinds), and the six cost switches each with its rows.',
    run: async ({ P }) => {
      const up = () => evalIn(P, () => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
      if (!(await up())) {
        await evalIn(P, async () => {
          const el = Array.from(document.querySelectorAll('[data-dev-door]')).find((d) => { const q = d.getBoundingClientRect(); return q.width > 4 && q.height > 4; }) || document.querySelector('.bt-zone-header__title');   /* v2.3.7260: the default look has no top bar: the door shown (the HUD's frame) is the hold (devDoor.js) */
          if (!el) return;
          const r = el.getBoundingClientRect();
          const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch' };
          el.dispatchEvent(new PointerEvent('pointerdown', o));
          await new Promise((res) => setTimeout(res, 1500));
          el.dispatchEvent(new PointerEvent('pointerup', o));
        });
        for (let i = 0; i < 40 && !(await up()); i++) await wait(P, 250);
        if (!(await up())) return 'the Test panel did not open';
      }
      await evalIn(P, (k) => {
        const inp = document.querySelector('input[type="password"]');
        if (!inp) return;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, k);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const b = Array.from(document.querySelectorAll('button')).find((n) => (n.textContent || '').indexOf('Save key') >= 0);
        if (b) b.click();
      }, H.ADMIN_KEY);
      await wait(P, 1200);
      /* the box is far down the panel: brought into view first */
      const there = await evalIn(P, () => { const b = document.querySelector('[data-usage-load]'); if (b) b.scrollIntoView({ block: 'center' }); return !!b; });
      if (!there) return 'the Test panel has no usage box (the key not taken?)';
      await wait(P, 300);
      const e = await tapSel(P, '[data-usage-load]');
      if (e) return 'no Show usage button (' + e + ')';
      await P.page.waitForSelector('[data-usage-card]', { timeout: 8000 }).catch(() => {});
      await evalIn(P, () => { const c = document.querySelector('[data-usage-card]'); if (c) c.scrollIntoView({ block: 'start' }); });
      await wait(P, 400);
    },
    after: async ({ P }) => { await devClose(P); },
  },
  /* v2.3.5602: the Test panel's "Set a switch" row (card OPS PR 3), opened
     and keyed as the economy box above, then newersave picked, off, and the
     first tap of Set: the confirm in the message line, nothing sent */
  {
    id: 'dev-set-switch', group: 'The owner\'s Test panel', title: 'The Test panel sets a switch',
    about: 'The owner\'s Test panel, its "Set a switch" row: the usual switches as chips, a name, on/off or a number, and Set, which asks once with what it will do before it sends.',
    run: async ({ P }) => {
      const up = () => evalIn(P, () => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
      if (!(await up())) {
        await evalIn(P, async () => {
          const el = Array.from(document.querySelectorAll('[data-dev-door]')).find((d) => { const q = d.getBoundingClientRect(); return q.width > 4 && q.height > 4; }) || document.querySelector('.bt-zone-header__title');   /* v2.3.7260: the default look has no top bar: the door shown (the HUD's frame) is the hold (devDoor.js) */
          if (!el) return;
          const r = el.getBoundingClientRect();
          const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch' };
          el.dispatchEvent(new PointerEvent('pointerdown', o));
          await new Promise((res) => setTimeout(res, 1500));
          el.dispatchEvent(new PointerEvent('pointerup', o));
        });
        for (let i = 0; i < 40 && !(await up()); i++) await wait(P, 250);
        if (!(await up())) return 'the Test panel did not open';
      }
      await evalIn(P, (k) => {
        const inp = document.querySelector('input[type="password"]');
        if (!inp) return;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, k);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const b = Array.from(document.querySelectorAll('button')).find((n) => (n.textContent || '').indexOf('Save key') >= 0);
        if (b) b.click();
      }, H.ADMIN_KEY);
      await wait(P, 1200);
      const there = await evalIn(P, () => { const b = document.querySelector('[data-setswitch]'); if (b) b.scrollIntoView({ block: 'center' }); return !!b; });
      if (!there) return 'the Test panel has no Set a switch row (the key not taken?)';
      await wait(P, 300);
      let e = await tapSel(P, '[data-setswitch-pick="newersave"]');
      if (e) return 'no newersave chip (' + e + ')';
      await wait(P, 200);
      e = await tapSel(P, '[data-setswitch-value="off"]');
      if (e) return 'no off choice (' + e + ')';
      await wait(P, 200);
      e = await tapSel(P, '[data-setswitch-set]');
      if (e) return 'no Set button (' + e + ')';
      await wait(P, 400);
    },
    after: async ({ P }) => { await devClose(P); },
  },
  /* v2.3.5611: the Test panel renames (card OPS PR 12), opened and keyed as
     above, then the Character section's Rename my character: a name typed,
     the Staff word chip on, Rename tapped once (it asks; nothing sent) */
  {
    id: 'dev-rename', group: 'The owner\'s Test panel', title: 'The Test panel renames a character',
    about: 'The owner\'s Test panel, the Character section\'s "Rename my character": a new name, the Staff word chip (a name only the owner may take), and Rename, which asks once with what it will do before it sends.',
    run: async ({ P }) => {
      const up = () => evalIn(P, () => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
      if (!(await up())) {
        await evalIn(P, async () => {
          const el = Array.from(document.querySelectorAll('[data-dev-door]')).find((d) => { const q = d.getBoundingClientRect(); return q.width > 4 && q.height > 4; }) || document.querySelector('.bt-zone-header__title');   /* v2.3.7260: the default look has no top bar: the door shown (the HUD's frame) is the hold (devDoor.js) */
          if (!el) return;
          const r = el.getBoundingClientRect();
          const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch' };
          el.dispatchEvent(new PointerEvent('pointerdown', o));
          await new Promise((res) => setTimeout(res, 1500));
          el.dispatchEvent(new PointerEvent('pointerup', o));
        });
        for (let i = 0; i < 40 && !(await up()); i++) await wait(P, 250);
        if (!(await up())) return 'the Test panel did not open';
      }
      await evalIn(P, (k) => {
        const inp = document.querySelector('input[type="password"]');
        if (!inp) return;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, k);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const b = Array.from(document.querySelectorAll('button')).find((n) => (n.textContent || '').indexOf('Save key') >= 0);
        if (b) b.click();
      }, H.ADMIN_KEY);
      await wait(P, 1200);
      const there = await evalIn(P, () => { const b = document.querySelector('[data-rename-open]'); if (b) b.scrollIntoView({ block: 'center' }); return !!b; });
      if (!there) return 'the Test panel has no Rename my character (the key not taken?)';
      await wait(P, 300);
      let e = await tapSel(P, '[data-rename-open]');
      if (e) return 'no Rename my character (' + e + ')';
      await wait(P, 300);
      await evalIn(P, () => {
        const inp = document.querySelector('[data-rename-name]');
        if (!inp) return;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, 'Owner');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await wait(P, 200);
      e = await tapSel(P, '[data-rename-force]');
      if (e) return 'no Staff word chip (' + e + ')';
      await wait(P, 200);
      e = await tapSel(P, '[data-rename-go]');
      if (e) return 'no Rename button (' + e + ')';
      await wait(P, 400);
    },
    after: async ({ P }) => { await tapSel(P, '[data-rename-close]').catch(() => {}); await devClose(P); },
  },
  /* v2.3.5603: the Test panel's feedback rows (card OPS PR 4), opened and
     keyed as above, then "Show the newest posts": the board's posts, each
     with its Take down, and the Sweep under them; nothing taken down */
  {
    id: 'dev-feedback-owner', group: 'The owner\'s Test panel', title: 'The Test panel looks after the feedback board',
    about: 'The owner\'s Test panel, its feedback rows: the board\'s newest posts, each with a Take down that asks once more, and Sweep the feedback board.',
    run: async ({ P }) => {
      const up = () => evalIn(P, () => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
      if (!(await up())) {
        await evalIn(P, async () => {
          const el = Array.from(document.querySelectorAll('[data-dev-door]')).find((d) => { const q = d.getBoundingClientRect(); return q.width > 4 && q.height > 4; }) || document.querySelector('.bt-zone-header__title');   /* v2.3.7260: the default look has no top bar: the door shown (the HUD's frame) is the hold (devDoor.js) */
          if (!el) return;
          const r = el.getBoundingClientRect();
          const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch' };
          el.dispatchEvent(new PointerEvent('pointerdown', o));
          await new Promise((res) => setTimeout(res, 1500));
          el.dispatchEvent(new PointerEvent('pointerup', o));
        });
        for (let i = 0; i < 40 && !(await up()); i++) await wait(P, 250);
        if (!(await up())) return 'the Test panel did not open';
      }
      await evalIn(P, (k) => {
        const inp = document.querySelector('input[type="password"]');
        if (!inp) return;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, k);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const b = Array.from(document.querySelectorAll('button')).find((n) => (n.textContent || '').indexOf('Save key') >= 0);
        if (b) b.click();
      }, H.ADMIN_KEY);
      await wait(P, 1200);
      const there = await evalIn(P, () => { const b = document.querySelector('[data-fb-owner]'); if (b) b.scrollIntoView({ block: 'center' }); return !!b; });
      if (!there) return 'the Test panel has no feedback rows (the key not taken?)';
      await wait(P, 300);
      const e = await tapSel(P, '[data-fb-show]');
      if (e) return 'no Show the newest posts button (' + e + ')';
      await wait(P, 1200);
      await evalIn(P, () => { const b = document.querySelector('[data-fb-owner]'); if (b) b.scrollIntoView({ block: 'start' }); });
      await wait(P, 300);
    },
    after: async ({ P }) => { await devClose(P); },
  },
  /* v2.3.6693 (card UI2-codex): a monster's Loot, and a drop's one item page */
  { id: 'dash-codex-loot', look: 'new', group: 'Dashboard', title: 'Codex: a monster\'s Loot', about: 'The Mummy\'s Loot door: one plain row a drop (its picture, its name, its type, ONE chance: the table\'s percent or Every kill, gold with its amount, a gear piece "rolls a grade"), each a flat door with its chevron; under them the roll\'s true words once ("One roll a kill: at most one of the drops with a chance") and the four grades with their shares. No dice, no roll range, no bar.',
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'codex', myId, { all: true, n: 3 }).catch(() => {});
      await wait(P, 800);
      await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('encyclopedia'); b.go({ type: 'push', id: 'codexMonster', sel: 'mumling' }); b.go({ type: 'push', id: 'codexLoot', sel: 'mumling' }); });
      await wait(P, 900);
    } },
  { id: 'dash-codex-item', look: 'new', group: 'Dashboard', title: 'Codex: a drop\'s item page', about: 'A drop of the Loot (the Iron Greatsword): THE SAME item page Gear opens, read-only ("In the Codex": no action), its facts "Drops from Mummy 0.2%" and that it rolls its grade as it drops, and its door Found from (every monster that drops it, with its land; one not met is "???").',
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'codex', myId, { all: true, n: 3 }).catch(() => {});
      await wait(P, 800);
      await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('encyclopedia'); b.go({ type: 'push', id: 'codexMonster', sel: 'mumling' }); b.go({ type: 'push', id: 'codexLoot', sel: 'mumling' }); });
      await wait(P, 900);
      /* v2.3.7260: the drop's row brought into view first, as a thumb would (tapSel presses only what shows) */
      await evalIn(P, () => { const r = document.querySelector('[data-codex-loot] [data-cx-drop="irongreatsword"]'); if (r) r.scrollIntoView({ block: 'center' }); });
      await wait(P, 300);
      return tapSel(P, '[data-codex-loot] [data-cx-drop="irongreatsword"]');
    } },
  /* v2.3.6696 (card UI2-pets): Pets under the new dashboard (before the kit's row, which must stay last);
     the empty state is more-pets (the landing, before these seed two pets) */
  { id: 'dash-pets-companion', group: 'Dashboard', title: 'Pets: the companion',
    titleDefault: 'Pets: with two pets',
    aboutDefault: 'The Pets page with two pets caught (a frost pet at level 20 out with you, an ember one at 35): "2/30 in your collection" and the one out with you, the Pet House\'s room and its More room button (its price), then each pet a card -- its picture, name, level and "With you" on the one out, its XP -- on one page that scrolls. More, Pets with no pets is its empty state.',
    about: 'Bro\'s Pets door under the new dashboard (v2.3.6696): the pet out with you large on the left (a tap opens its page), its name and its kind, Golden and Big over two doors, Owned ("2 of 30") and All ("2 of 18 caught"), and its level, XP and ward flat under them; its XP bar under its name; one action, Put away. With none out: "No pet out with you" and the doors; with no pets: how to catch one. `?ui2=0`: today\'s one scrolling page.',
    run: async ({ P, wsPort, myId }) => {
      await H.devOp(wsPort, 'trapping', myId, { level: 30, pet: { home: 'frost', level: 20 } }).catch(() => {});
      await H.devOp(wsPort, 'trapping', myId, { pet: { home: 'ember', level: 35 } }).catch(() => {});
      await H.devOp(wsPort, 'trapping', myId, { level: 30 }).catch(() => {});
      await wait(P, 900);
      const e = await bus(P, 'open', 'pets');
      if (e) return e;
    } },
  { id: 'dash-pets-owned', look: 'new', group: 'Dashboard', title: 'Pets: Owned', about: 'Owned: the Pet House\'s More room at the top (its price; asked once, the kit\'s confirmation; at 120 "as many as it can"), then a card a pet, three across: its picture, its name, the level it works at (held under your Trapping level: "Lv 30 (35)"), Golden and Big, "With you" on the one out. A card opens the pet\'s page.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('pets'); b.go({ type: 'push', id: 'petsOwned' }); }); } },
  { id: 'dash-pets-one', look: 'new', group: 'Dashboard', title: 'Pets: a pet\'s page', about: 'One pet (the header its name, Back Owned): the pet large, its kind and badges, its level, XP and ward ("when out" on one not out), the held note when it works under its own level; the row of actions: Take out or Put away, Rename (both at once), Release (asked once, for good), Sell where the store sells pets (off on the pet out, "Put it away to trade or sell it").',
    run: async ({ P }) => {
      const id = await evalIn(P, () => { const b = window._gameState.current._petBook; return b && b.list.length ? b.list[b.list.length - 1].id : null; });
      if (!id) return 'no pet to open';
      await evalIn(P, (pid) => { const b = window.__broDashPanelBus; b.open('pets'); b.go({ type: 'push', id: 'petsOwned' }); b.go({ type: 'push', id: 'petsOne', sel: pid }); }, id);
    } },
  /* v2.3.6696, the mend of sitting 72: the Release question is a state of its own (the kit's dialog in the actions' zone) */
  { id: 'dash-pets-release', look: 'new', group: 'Dashboard', title: 'Pets: Release asks first', about: 'A pet\'s page after Release: the row of actions gives way to the kit\'s question, "Release <name> for good?", with Release in red (Enter) and Keep (Esc); nothing is sent until Release is pressed again, and Keep gives the row back. The pet stays.',
    run: async ({ P }) => {
      const id = await evalIn(P, () => { const b = window._gameState.current._petBook; return b && b.list.length ? b.list[b.list.length - 1].id : null; });
      if (!id) return 'no pet to open';
      await evalIn(P, (pid) => { const b = window.__broDashPanelBus; b.open('pets'); b.go({ type: 'push', id: 'petsOwned' }); b.go({ type: 'push', id: 'petsOne', sel: pid }); }, id);
      await wait(P, 400);
      await evalIn(P, () => { const b = document.querySelector('[data-pets-one] [data-u2-action="release"] button'); if (b) b.click(); });
    } },
  { id: 'dash-pets-all', look: 'new', group: 'Dashboard', title: 'Pets: All (the journal)', about: 'All: the pet journal, the Codex\'s Pets door\'s page too: the two stages as its kinds (Levels 1-20, Levels 21-40), nine cards each: a caught one its picture, name, land, catches and biggest, golden on its picture; an uncaught one its shape, "Not tried" or "Not caught"; "2 of 18 caught". A card opens its monster\'s page in the Codex.',
    run: async ({ P }) => { await evalIn(P, () => { const b = window.__broDashPanelBus; b.open('pets'); b.go({ type: 'push', id: 'petsAll' }); }); } },
  /* v2.3.6694 (card UI2-life): Life Skills under the new frame -- the landing (PANELS skills, every road
     in), a skill's page, its All unlocks (dash-bro-skill-detail is its How it works); today's page only
     under ?ui2=0 (mp-ui2life plays it) */
  {
    id: 'ui2-life-landing', look: 'new', group: 'Dashboard', title: 'Life Skills: the total and the ten',
    about: 'Bro\'s Life Skills door (v2.3.6694, card UI2-life; the owner 2026-11-26: "Enlarge the icons and cards to occupy the unused vertical space. Put level indicators inside the cards instead of having badges protrude from them. Match the rest of the game\'s typography"): under the one header (\u2039 Bro, Life Skills, Menu, Close) "Total level", the sum of the ten levels, sunk with its number large; under it the ten as raised doors filling the rest of the page, five by two (one row of eleven sideways, the total the first cell), the gather row over the craft row: each its picture, its name (on two lines at its joint where a fifth of the phone is too narrow), "Lv N" and a thin XP bar inside the face, and the brass dot inside its edge on a level-up not yet looked at. No label of what kind of player you are, no radar. Under ?ui2=0 today\'s page.',
    run: async ({ P }) => {
      const e = await bus(P, 'open', 'skills');
      if (e) return e;
      await wait(P, 600);
      if (!(await has(P, '[data-life-page]'))) return 'the landing did not open';
    },
  },
  {
    id: 'ui2-life-skill', look: 'new', group: 'Dashboard', title: 'Life Skills: a skill\'s page (Fishing)',
    about: 'The landing\'s Fishing door (header "Fishing", \u2039 Life Skills): its level and XP bar (now / the worker\'s need, and what is left to the next level), then one flat container of facts -- the next unlock ("Lv 5: Clownfish"), the latest one, and its guild\'s line (Angler\'s Circle: your rank), a door with its chevron to Guilds -- beside two raised doors, All unlocks (n) and How it works. Sideways one row; the latest unlock is All unlocks\' there.',
    run: async ({ P }) => {
      const e = await bus(P, 'open', 'skills');
      if (e) return e;
      await wait(P, 600);
      const t = await tapSel(P, '[data-life-door="fishing"]');
      if (t) return t;
      await wait(P, 600);
      if (!(await has(P, '[data-life-skill="fishing"]'))) return 'Fishing\'s page did not open';
    },
  },
  {
    id: 'ui2-life-unlocks', look: 'new', group: 'Dashboard', title: 'Life Skills: All unlocks (Fishing)',
    about: 'Fishing\'s All unlocks door (header "All unlocks", \u2039 Fishing): every rung of its real ladder, one row each -- its level, its name, and Got, Next or Later by a word and a mark (never colour alone) -- the one Life Skills page that scrolls, opened with the next rung in view. Trapping and Enchanting unlock nothing by level: the kit\'s empty state with how the skill is earned.',
    run: async ({ P }) => {
      const e = await bus(P, 'open', 'skills');
      if (e) return e;
      await wait(P, 600);
      for (const sel of ['[data-life-door="fishing"]', '[data-life-all]']) { const t = await tapSel(P, sel); if (t) return t; await wait(P, 600); }
      if (!(await has(P, '[data-life-unlocks="fishing"]'))) return 'All unlocks did not open';
    },
  },
  /* v2.3.6680: the new dashboard kit's page (card UI2): last, since it loads the page again with
     ?uikit=1 (the kit lies over the game; the world goes on under it), and `after` loads it back */
  {
    id: 'ui2-kit', look: 'new', group: 'The new dashboard (in build)', title: 'The new dashboard kit (?uikit=1)',
    /* v2.3.6780 (card UI3-kit): its about brought up to date (the three weights, the owner's palette, ?ui2look=0) */
    about: 'Not a screen a player meets yet: the new dashboard\'s kit on a page of its own, each piece in every state and two samples (the Bro landing, the Character page with your real data), each inside a box the size of the band on this screen. Since 2026-11-26 it wears the owner\'s palette (base #14232F, navigation #223D53, recessed #0E1D29, line #4B6275, text #F1F0E9, gold #EAC474) and shows the three weights side by side: raised only for a door or an action, a stat sunk with a large number (a chevron only when it opens), facts flat in one container. Its header links ?ui2look=0, the look before, to compare.',
    run: async ({ P }) => {
      const u = new URL(P.page.url());
      u.searchParams.set('uikit', '1');
      await reEnter(P, u);
      const up = await P.page.waitForFunction(() => window.__btUiKit && window.__btUiKit.ready, null, { timeout: 60000 }).then(() => true, () => false);
      if (!up) return 'the kit\'s page did not come up';
      await wait(P, 800);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url());
      u.searchParams.delete('uikit');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    },
  },  /* v2.3.6840 (card UI4 PR 1, the owner's V17): the nine roles, and the five pieces V17 names that the kit
     lacked, each a plate of ?uikit=1 in today's look (no screen uses them yet); like ui2-kit, last */
  ...[
    ['roles', 'The kit\'s nine roles (?uikit=1)', 'The nine roles of the owner\'s V17 (a fact, a stat you inspect, a way to go, the chosen one, adjust, commit, danger, disabled, an item slot), each drawn by a kit piece made with that role, in V17\'s look (v2.3.6841; ui4-look-before has the day before\'s).'],
    ['tab', 'The kit\'s tab (?uikit=1)', 'A real tab row (Active, Daily, Completed): the chosen one pushed in and its word always written; not yet used by a screen.'],
    ['stepper', 'The kit\'s stepper (?uikit=1)', 'The trade window\'s quantity stepper as a kit piece: one fewer, the number with what you have, one more, each end off at its end; not yet used by a screen.'],
    ['inspect', 'The kit\'s stat you inspect (?uikit=1)', 'A stat that always opens (its chevron, or the word Details), beside a stat that does not.'],
    ['compare', 'The kit\'s comparison (?uikit=1)', 'Before, after, and the difference signed and in words (better, worse, no change); the colour only repeats them.'],
    ['overlay', 'The kit\'s overlay (?uikit=1)', 'A town window\'s frame as a kit piece: its header and close fixed, its body scrolling under them, at a sample size; no window uses it yet.'],
    /* v2.3.6843 (card UI4 PR 4): Bro's two new pieces */
    ['leveltile', 'The kit\'s level tile (?uikit=1)', 'A weapon\'s door (Bro\'s Sword, Bow, Staff): its picture, level and XP bar, its state in words (In hand, framed; Worn; Not worn), its points drawn only while it has some.'],
    ['strip', 'The kit\'s quiet strip (?uikit=1)', 'A row of entries that never cuts a word at its edge: whole entries only, and a more control (1/3) that turns to the next where they do not all fit.'],
  ].map(([plate, title, about]) => ({
    id: 'ui4-kit-' + plate, look: 'new', group: 'The new dashboard (in build)', title, about,
    run: async ({ P }) => {
      const u = new URL(P.page.url());
      u.searchParams.set('uikit', '1');
      await reEnter(P, u);
      const up = await P.page.waitForFunction(() => window.__btUiKit && window.__btUiKit.ready, null, { timeout: 60000 }).then(() => true, () => false);
      if (!up) return 'the kit\'s page did not come up';
      const at = await P.page.evaluate((id) => { const el = document.querySelector('[data-u2-plate="' + id + '"]'); if (!el) return false; el.scrollIntoView({ block: 'start' }); return true; }, plate);
      if (!at) return 'the plate ' + plate + ' is not on the kit\'s page';
      await wait(P, 800);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url());
      u.searchParams.delete('uikit');
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    },
  })),
  /* v2.3.6841 (card UI4 PR 2): the nine roles in the look of the day before V17 (?v17look=0), beside
     ui4-kit-roles in V17's, so the owner compares; the switch is cleared after (it is remembered) */
  {
    id: 'ui4-look-before', look: 'new', group: 'The new dashboard (in build)', title: 'The kit\'s nine roles before V17 (?uikit=1&v17look=0)',
    about: 'The same plate as ui4-kit-roles in the look of the day before the owner\'s V17: five light action faces, the chosen one pushed in, gold stat numbers and chevrons.',
    run: async ({ P }) => {
      const u = new URL(P.page.url());
      u.searchParams.set('uikit', '1');
      u.searchParams.set('v17look', '0');
      await reEnter(P, u);
      const up = await P.page.waitForFunction(() => window.__btUiKit && window.__btUiKit.ready, null, { timeout: 60000 }).then(() => true, () => false);
      if (!up) return 'the kit\'s page did not come up';
      const at = await P.page.evaluate(() => { const el = document.querySelector('[data-u2-plate="roles"]'); if (!el) return false; el.scrollIntoView({ block: 'start' }); return true; });
      if (!at) return 'the plate roles is not on the kit\'s page';
      await wait(P, 800);
    },
    after: async ({ P }) => {
      const u = new URL(P.page.url());
      u.searchParams.delete('uikit');
      u.searchParams.set('v17look', '1');   /* clears the remembered =0 */
      await reEnter(P, u).catch(() => {});
      await wait(P, 1500);
    },
  },
];
