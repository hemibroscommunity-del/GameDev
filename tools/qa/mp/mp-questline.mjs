/* THE WHOLE QUEST LINE, START TO FINISH, THROUGH THE ONLY DOORS A PLAYER HAS.
 * v2.3.1707.
 *
 * v2.3.3525: THE LINE IS THE TOUR -- Mayor Bro's first quest alone, then the
 * whole town at once (Farmer Bro, Blacksmith Bro, Woodworker Bro, Diego, Lil
 * Bro and Beastmaster Bro), and back to the Mayor (ARC, below; server/src/
 * data.js QUEST_REWARDS tut_1's header).  Each step is accepted and handed in
 * by walking up to ITS giver, in the order the tour suggests; after the first
 * every townsperson wears his quest pin, over his head, on the minimap and on
 * the world map; a hand-in whose giver has no next step of his own checks
 * the road leads to the next one and the quest card names him; the counted
 * steps (the farm, the forge, the Cookhouse, the race, traps) are seeded by
 * count, as the collected ones by item.
 *
 * Owner: "do headless testing to start the quest flow from start to finish."
 * Judges play today, so the question this file answers is the blunt one — can
 * one character get from a fresh spawn to the end of every chain Mayor Bro
 * offers, using nothing a player cannot do?
 *
 * It matters MORE than it did yesterday, because v2.3.1704 removed the Quests
 * pane's Turn In button (owner: "it's getting messed up"). The walk-up
 * dialogue is now the ONLY route to a reward in the game. Nothing else in the
 * suite walks the entire chain through it: mp-tutorial drives the accept and
 * the refusal, mp-questprox drives the latch, mp-questlegs drives one reward.
 * If the dialogue turn-in broke, every one of those could stay green while the
 * game became uncompletable.
 *
 * SO EVERY ACCEPT AND EVERY TURN-IN HERE IS A REAL TAP on the real dialogue,
 * opened by walking up to him. The XP-skill chooser is a real tap too — the
 * worker refuses an XP-paying turn-in that does not name a skill (v2.3.1669),
 * so it is part of the flow, not decoration.  (v2.3.3335: the first quest
 * pays no XP, so it has no chooser and no claim panel -- his last line's
 * "Claim reward" pays it, the auto reward.)
 *
 * WHAT IS SEEDED, AND WHY — stated plainly rather than buried:
 *   • OBJECTIVE ITEMS are granted through the operator endpoint. Killing four
 *     snowmen, six blue slimes, five mummies and six fire goblins across four
 *     zones would make this a combat test that takes twenty minutes and fails
 *     on a bad spawn roll. Combat, gathering and travel each have their own
 *     scenarios (mp-townlock, mp-harvest, mp-hubspawn); this one owns the
 *     QUEST FLOW, and seeding the objective is what keeps it about that.
 *   • ONE REAL ROUND TRIP is walked anyway — town → World View → Frost Ridge
 *     → back — because "go to the zone and come back to hand it in" is the
 *     shape of every step, and a chain that cannot be walked is not a chain.
 *     (v2.3.2990: the Wheel is the world and you start in its Brotown, so the
 *     trip is out of its safe commons onto Frost Ridge's land and back; the
 *     old World View's walk stays, for a run with `?trial=off`.)
 *     The remaining steps hand in from town, which is where the giver is.
 *
 * Read from the WORKER at every checkpoint. The client's own _quests map is
 * written optimistically on accept, so asking it whether a quest advanced
 * proves nothing — that exact mistake is why the v2.3.1683 sword grant shipped
 * looking verified (see mp-townlock).
 */
import * as H from './harness.mjs';
/* v2.3.3335: which steps pay XP (and so put the skill chooser on the claim
   panel) is the worker's own table's to say, not this file's */
import { QUEST_REWARDS } from '../../../server/src/data.js';
export const lane = 'full';

/* ═══ v2.3.3525: THE TOUR, GIVER TO GIVER ═══
   The owner: "Mayor bro would hand off the quest to the next person", then
   "Maybe mayor bro is the only quest available for the first quest then after
   completing that other NPCs begin having quest icons appear above their
   head" -- the line is the TOUR (server/src/data.js QUEST_REWARDS tut_1's
   header): the Mayor's slimes, then the town in the order the tour suggests
   (QUEST_TOUR: Farmer Bro's carrots, Blacksmith Bro's ore and forge,
   Woodworker Bro's logs and bench (and his softwood swap), Diego's cooked
   fish, Farmer Bro's Zoom Juice, Lil Bro's race, Beastmaster Bro's traps), and
   back to the Mayor for the snowmen and the lands after.  `npc` is who you
   walk up to; the objective is seeded
   as before (see the header) -- `give` an item, `count` what the worker counts
   (beds watered, a piece forged, a dish cooked, a race won, traps made and
   sprung) through the operator's /dev/questcount: the farm, the forge, the
   Cookhouse and the race each have their own scenario.  `trade` the weapon
   the claim's chooser swaps (wood_2). */
/* v2.3.3533: the snowmen after Blacksmith Bro's ore and Diego's fish (the
   owner: "SIMPLICITY and INTELLIGIBILITY" -- ten quests and a six-minute carrot
   stood between a reviewer and them): QUEST_TOUR is the Mayor, Blacksmith
   Bro's ore and forge, Diego's fish, the Mayor's snowmen, then the rest of the
   town.  The Mayor's lands (tut_3, tut_4) follow his snowmen here, as he offers
   each at the hand-in before (`next`), and the road then leads to the first
   town step still on offer, Farmer Bro's carrots. */
/* v2.3.3924: FARMING BEFORE THE SNOWMEN (the owner: "I wanna make sure the
   first play of the game includes an experience with farming"): Diego's fish,
   then Farmer Bro's carrots, then the Mayor's snowmen and his lands; the road
   then leads to the first town step still on offer, Woodworker Bro's logs.
   Each hand-off is checked below as before: Diego to Farmer Bro, Farmer Bro
   to the Mayor, the Mayor's lands to the Woodworker. */
const ARC = [
  { id: 'tut_1', npc: 'mayor_bro', title: 'Into the Blue', give: { invKey: 'slime-remnants', count: 4 } },
  { id: 'smith_1', npc: 'blacksmith_bro', title: 'Heavy Metal', give: { invKey: 'ore_copper_ore', count: 5 } },
  { id: 'smith_2', npc: 'blacksmith_bro', count: 1 },
  { id: 'fish_1', npc: 'shopkeeper_bro', title: 'Something Fishy', give: { invKey: 'cooked_fish_minnow', count: 2 } },
  { id: 'farm_1', npc: 'farmer_bro', title: 'Carrot Comeback', count: 3 },
  { id: 'tut_2', npc: 'mayor_bro', title: 'Cold Reception', give: { invKey: 'snowman', count: 4 } },
  { id: 'tut_3', npc: 'mayor_bro', give: { invKey: 'skeleton-remnants', count: 5 } },
  { id: 'tut_4', npc: 'mayor_bro', give: { invKey: 'fire-goblin-remnants', count: 6 } },
  { id: 'wood_1', npc: 'woodworker_bro', title: 'Knock on Wood', give: { invKey: 'wood_pine_log', count: 5 } },
  { id: 'wood_2', npc: 'woodworker_bro', count: 1, trade: 'bow' },
  { id: 'farm_2', npc: 'farmer_bro', title: 'Zoom Juice', count: 1 },
  { id: 'race_1', npc: 'lil_bro', title: 'Race Day', count: 1 },
  { id: 'beast_1', npc: 'beastmaster_bro', title: 'Box Traps', count: 3 },
  { id: 'beast_2', npc: 'beastmaster_bro', count: 3 },
];
/* each giver's name, for the road's answer (the minimap probe names him) */
const NAME_OF = { mayor_bro: 'Mayor Bro', farmer_bro: 'Farmer Bro', blacksmith_bro: 'Blacksmith Bro',
  woodworker_bro: 'Woodworker Bro', shopkeeper_bro: 'Diego', lil_bro: 'Lil Bro', beastmaster_bro: 'Beastmaster Bro' };
/* the six who offer their first quest once the Mayor's first is in */
const TOWN = ['Farmer Bro', 'Blacksmith Bro', 'Woodworker Bro', 'Diego', 'Lil Bro', 'Beastmaster Bro'];

export async function run({ browser, wsPort, webPort, rec }) {
  /* v2.3.2990: the game as a player gets it -- the Wheel is the world, and a
     fresh character starts in its Brotown, where its own Mayor Bro gives
     and takes every quest here (src/game/wheelHome.js) */
  const P = await H.newPlayer(browser, { name: 'Pilgrim', wsPort, webPort, world: 'wheel' });
  await H.enterWorld(P);
  const arrived = await H.waitFor(P, (S) => ({ z: S.currentZone, loading: !!S._zoneLoading }),
    (v) => (v.z === 'wheel' || v.z === 'worldview') && !v.loading, { timeout: 120000, label: 'start in the Wheel' }).catch(() => null);
  rec.ok('a fresh character starts in the Wheel\'s Brotown, not today\'s town', !!arrived, arrived);
  await P.page.waitForTimeout(1500);
  const myId = await H.readState(P, (S) => S.myId);

  /* ═══ v2.3.1746: WATCH EVERY BANNER THE WHOLE LINE RAISES ═══
     Owner: "right now it says 'danger iron graves were added to your bag'
     for reward completion which is not the message I want.  It's not a
     danger for iron greaves or the torso."
     The quest_reward_stashed notice was firing the LEVEL-UP banner with
     kind:'warning' — the red zone-gate treatment, headline "⚠️ DANGER" —
     over the good news that a quest had paid out.  Recorded across the
     whole run rather than sampled at the end, because the banner lives a
     couple of seconds and the armour lands mid-arc (tut_4 and life_2). */
  await P.page.evaluate(() => {
    window.__lineBanners = [];
    const seen = new WeakSet();
    const scan = () => {
      document.querySelectorAll('.bt-quest-banner').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        window.__lineBanners.push({
          src: 'quest',
          kind: el.getAttribute('data-quest-banner'),
          text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim(),
        });
      });
    };
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    scan();

    /* The level-up banner is caught at the SETTER, not in the DOM.  The
       first cut of this check scanned for a div whose text was "⚠️ DANGER"
       and passed cleanly against the very code it was written to catch —
       a green assertion that proves nothing is worse than no assertion, so
       it is replaced rather than supplemented.  The setter is the exact
       thing the bug misused (`_setLevelUpMsg({kind:'warning'})` for a quest
       payout), it cannot be missed by a render race, and wrapping it leaves
       the real banner working. */
    const _origLvl = window._setLevelUpMsg;
    window.__lvlCalls = [];
    Object.defineProperty(window, '_setLevelUpMsg', {
      configurable: true,
      get() { return this.__lvlWrapped || _origLvl; },
      set(fn) {
        this.__lvlWrapped = function (m) {
          try {
            window.__lvlCalls.push({ kind: m && m.kind, text: (m && m.text) || '' });
          } catch (e) { /* never break the game's own banner */ }
          return fn ? fn(m) : undefined;
        };
      },
    });
    /* re-arm through the setter so the component's next assignment wraps */
    window._setLevelUpMsg = _origLvl;

    /* ═══ v2.3.1765: THE QUEST BANNER IS CAUGHT AT ITS SETTER TOO ═══
       The DOM scan above cannot see every banner, and the way it misses one
       is not a race — it is structural.  All three banners render from the
       SAME conditional div, so when the one-deep queue promotes a waiting
       notice in the very tick the previous one expires (BroTown.jsx ~5601,
       which is exactly what `queue: true` schedules), React reconciles the
       node in place: same element, new data-quest-banner, new text.  The
       WeakSet has already seen that element, so the promoted banner — the
       stashed-armour reward, every time — is silently dropped from the
       record while being perfectly visible on screen.
       That is what "lost one run in three" in the v2.3.1761 note really was;
       the poll added there treated a blind spot as slowness, so it turned a
       flake into a hang and then a failure.  Recording at the setter is the
       same argument this file already makes for _setLevelUpMsg directly
       above: catch the call, not the pixels. */
    const _origQm = window._setQuestMsg;
    window.__questCalls = [];
    Object.defineProperty(window, '_setQuestMsg', {
      configurable: true,
      get() { return this.__qmWrapped || _origQm; },
      set(fn) {
        this.__qmWrapped = function (m) {
          try {
            if (m) window.__questCalls.push({ src: 'quest', kind: m.kind,
              text: [m.title, m.sub, m.text].filter(Boolean).join(' '),
              queued: !!m.queue });
          } catch (e) { /* never break the game's own banner */ }
          return fn ? fn(m) : undefined;
        };
      },
    });
    window._setQuestMsg = _origQm;
  });

  const srv = () => H.adminPlayer(wsPort, myId).then((a) => (a && a.rpg) || null).catch(() => null);
  /* ═══ v2.3.1827: TWO SURFACES, NOT ONE CARD ═══
     v2.3.1820 split the quest card at the owner's ask — Mayor Bro talks in
     his own window (.bt-npcdlg, sequential chunks behind Next) and the offer
     is a second panel (.bt-qoffer) showing the items he hands over.  This
     file used to find one `.bt-inspect-card`; that class is still all over
     the UI on OTHER panels, so the selector did not error, it just never
     matched — and this scenario went red on every step while the flow
     underneath it was working perfectly.  Verified before changing a line:
     walking up opens his window with his line and a Next button.
     The dialogue-walking itself lives in the harness, because four
     scenarios drive it and four private copies is how they drift. */
  const open = () => H.npcDialogueOpen(P);
  const cardText = () => P.page.evaluate(() => {
    const c = document.querySelector('.bt-qoffer') || document.querySelector('.bt-npcdlg');
    return c ? (c.innerText || '') : '';
  });
  const close = () => H.closeNpcDialogue(P);

  /* v2.3.2195: the walk-up moved to the harness (H.approachNpc) — the note
     above finally became literal when the quest panel's Accept was removed and
     two more scenarios had to walk up to him.  Same three steps, same reasons;
     they are just written down once now.
     v2.3.3525: up to whichever townsperson gives the step (the tour) */
  /* v2.3.3533: HIS window, not a neighbour's.  The harness steps away 420 px
     east of a townsperson before walking up, and with the snowmen fifth the
     Mayor has an offer by Lil Bro's turn (his "Welcome Home", after tut_4):
     the step away from Lil Bro stood beside the Mayor, whose window opened and
     stayed up over Lil Bro's ("Welcome! Visit three buildings to learn the
     town.", race_1's claim never reached).  Stood at the one walked up to,
     away from the Mayor, a window that is not his is put away, and his own
     opens as you stand there (a giver's window opens on proximity). */
  const dlgName = () => P.page.evaluate(() => {
    const n = document.querySelector('.bt-npcdlg-name');
    return n ? (n.innerText || '').trim().toLowerCase() : null;
  });
  const approach = async (npc) => {
    const id = npc || 'mayor_bro';
    const name = (NAME_OF[id] || id).toLowerCase();
    let open = await H.approachNpc(P, id);
    for (let i = 0; open && i < 3; i++) {
      const who = await dlgName();
      if (who === null || who === name) return open;   /* his, or the offer panel (no name) */
      await H.closeNpcDialogue(P);
      /* v2.3.3583: and tap him -- his window no longer opens as you stand
         there (a townsperson talks on a tap only: BroTown NPC_PROX_OPENS) */
      await H.talkToNpc(P, id);
      await P.page.waitForTimeout(1100);
      open = await H.npcDialogueOpen(P);
    }
    if (!open) console.log('  missed quest conversation', id, await P.page.evaluate(() => {
      const S = window._gameState?.current;
      return { near: S?._nearNpc?.id, busy: !!S?._uiBusy, zone: S?.currentZone,
        panel: document.querySelector('[data-building-panel]')?.getAttribute('data-building-panel'),
        tap: window.__btNpcTap, prompt: document.querySelector('.bt-interact-prompt')?.textContent };
    }));
    return open;
  };

  /* ── the line starts here ── */
  const start = await srv();
  rec.ok('a fresh character has no quest history on the worker',
    !!start && Object.keys(start._quests || {}).length === 0, start && start._quests);

  let walked = null;
  for (const step of ARC) {
    const who = NAME_OF[step.npc] || step.npc;
    /* ── ACCEPT, by walking up and tapping ── */
    rec.ok(`${step.id}: walking up to ${who} opens his dialogue`, await approach(step.npc));
    /* Talk him out first: his lines come in chunks now, and the offer panel
       (which is what carries the title and the Accept) is behind them. */
    const landed = await H.advanceNpcDialogue(P);
    rec.ok(`${step.id}: his lines lead to the offer panel`, landed === 'offer', { landed });
    if (step.title) {
      rec.ok(`${step.id}: ...offering the right quest`,
        (await cardText()).includes(step.title), (await cardText()).slice(0, 120));
    }
    const accepted = await H.confirmQuestOffer(P);
    rec.ok(`${step.id}: the offer panel offers Accept`, accepted);
    await P.page.waitForTimeout(1800);
    const afterAccept = await srv();
    rec.ok(`${step.id}: the WORKER records it active (not just the client)`,
      !!afterAccept && (afterAccept._quests || {})[step.id] === 'active',
      afterAccept && afterAccept._quests);

    /* tut_1's accept is also the moment the game arms you — the town gate
       will not let an unarmed character leave (v2.3.1676), so this is a
       prerequisite for the round trip below, not a side note. */
    if (step.id === 'tut_1') {
      /* v2.3.7440. All three weapons now arrive on acceptance. The two new
         panels intercept the next click on the Mayor until a player leaves them. */
      const stash = (afterAccept?.weaponStash || []).map(w => w?.type);
      rec.ok('accepting the first quest gives all three weapons in the bag',
        ['greatsword', 'bow', 'staff'].every(type => stash.includes(type))
        && !afterAccept?.weapon, { stash, worn: afterAccept?.weapon });
      /* wsClient puts the grant in the bag and syncs the empty arm back. */
      const shields = await H.waitFor(P, S => (S.rpg?.shieldStash || []).map(s => s?.name),
        names => names.includes('Pine Shield'), { timeout: 10000, label: 'starter shield in the bag' });
      rec.ok('tut_1: the player receives exactly one Pine Shield in the bag',
        shields.filter(name => name === 'Pine Shield').length === 1, shields);
      const page = P.page;
      await page.locator('[data-gesture-tut-skip]').click({ timeout: 10000 });
      await page.locator('[data-gesture-tut]').waitFor({ state: 'hidden', timeout: 5000 });
      const later = page.locator('[data-starter-pet-later]');
      await later.waitFor({ state: 'visible', timeout: 10000 });
      const kinds = await page.locator('[data-starter-pet-opt]').evaluateAll(opts =>
        opts.map(o => o.getAttribute('data-starter-pet-opt')));
      rec.ok('tut_1: skipping the gesture lesson offers eight distinct starter pets',
        kinds.length === 8 && kinds.every(Boolean) && new Set(kinds).size === 8, kinds);
      await later.click({ timeout: 5000 });
      await page.locator('[data-starter-pet-modal]').waitFor({ state: 'hidden', timeout: 5000 });
      /* Equip it the way the bag does, so the rest of the run is armed. */
      await close();
      await P.page.evaluate(() => {
        const S = window._gameState && window._gameState.current;
        const R = S && S.rpg;
        if (!R || !S.channel) return;
        const idx = (R.weaponStash || []).findIndex((w) => w && w.type === 'greatsword');
        if (idx >= 0) S.channel.send({ type: 'equip_request', payload: { stashIdx: idx, slot: 'weapon' } });
      });
      await P.page.waitForTimeout(1500);

      /* ── THE ROUND TRIP.  Done once, on the first step, because every step
            has this shape and a chain you cannot walk is not a chain. ── */
      /* v2.3.2990: in the Wheel the quest's land is its spoke, past the safe
         commons -- walked out to and back from, at a pace the worker takes
         (its anti-teleport cap is 500 px/s + 80), as there is no door */
      const inWheel = await H.readState(P, (S) => S.currentZone === 'wheel' || S.currentZone === 'worldview');
      if (inWheel) {
        const { WHEEL_SPAWNS, WHEEL_CENTRE, WHEEL_SAFE_R } = await import(H.REPO + '/server/src/wheelspawns.js');
        const home = await P.page.evaluate(() => { const S = window._gameState.current; return { x: S.player.x, y: S.player.y }; });
        const [ax, ay] = WHEEL_SPAWNS.frost.anchor, [cx, cy] = WHEEL_CENTRE;
        const ux = (ax - cx) / Math.hypot(ax - cx, ay - cy), uy = (ay - cy) / Math.hypot(ax - cx, ay - cy);
        /* just past the safe ground on Frost Ridge's spoke, short of its snowmen */
        const out = { x: cx + ux * (WHEEL_SAFE_R + 80), y: cy + uy * (WHEEL_SAFE_R + 80) };
        await H.hopTo(P, out.x, out.y, { tries: 120 });
        await P.page.waitForTimeout(800);
        const there = await P.page.evaluate(() => {
          const S = window._gameState.current, T = window.__btWorldTrial;
          const h = T && T.here ? T.here(S.player.x, S.player.y) : null;
          return { x: Math.round(S.player.x), y: Math.round(S.player.y), region: h ? h.region : null, zone: S.currentZone };
        });
        const rOut = Math.hypot(there.x - cx, there.y - cy);
        const outOk = rOut > WHEEL_SAFE_R && there.zone === 'wheel';
        rec.ok(`an armed character can leave Brotown's safe commons for Frost Ridge's land (${Math.round(rOut)} px from the middle, ${there.region || '?'})`,
          outOk, there);
        await H.hopTo(P, home.x, home.y, { tries: 120 });
        await P.page.waitForTimeout(800);
        const back = await H.readState(P, (S) => ({ x: Math.round(S.player.x), y: Math.round(S.player.y), zone: S.currentZone }));
        const backOk = Math.hypot(back.x - home.x, back.y - home.y) < 40 && back.zone === 'wheel';
        rec.ok('...and walk back into Brotown to hand it in', backOk, back);
        walked = { wheel: true, out: outOk, back: backOk, there, home: back };
      }
      const marks = inWheel ? null : await P.page.evaluate(() => {
        const f = window._gameFns;
        if (!f || !f.TOWN_EXITS || !f.WORLDVIEW_EXITS) return null;
        return {
          out: f.TOWN_EXITS.find((e) => e.zoneId === 'worldview'),
          frost: f.WORLDVIEW_EXITS.find((e) => e.zoneId === 'frost'),
          home: f.WORLDVIEW_EXITS.find((e) => e.zoneId === 'town'),
        };
      });
      const stand = (tx, ty) => P.page.evaluate(({ x, y }) => {
        const S = window._gameState && window._gameState.current;
        if (!S || !S.player) return false;
        S.player.x = x * 32 + 16; S.player.y = y * 32 + 16;
        return true;
      }, { x: tx, y: ty });
      const travel = async (tx, ty, zoneId) => {
        for (let i = 0; i < 8; i++) {
          await stand(tx, ty);
          const got = await H.waitFor(P, (S) => S.currentZone, (z) => z === zoneId,
            { timeout: 6000, label: 'reach ' + zoneId }).catch(() => null);
          if (got === zoneId) return true;
        }
        return (await H.readState(P, (S) => S.currentZone)) === zoneId;
      };
      if (marks) {
        const toWorld = await travel(marks.out.tx, marks.out.ty, 'worldview');
        rec.ok('an armed character can leave town for the World View', toWorld);
        const toFrost = await travel(marks.frost.tx, marks.frost.ty, 'frost');
        rec.ok('...and walk on to the quest zone', toFrost,
          await H.readState(P, (S) => S.currentZone));
        /* ═══ v2.3.1732: COME HOME THE WAY THE GAME LETS YOU COME HOME ═══
           This leg used to be a wait with its failure thrown away:

             await H.waitFor(..., z => z === 'worldview', ...).catch(() => {});
             const backHome = await travel(marks.home.tx, marks.home.ty, 'town');

           Nothing in there moved the player out of Frost Ridge.  The wait just
           waited, and when it timed out the `.catch(() => {})` ate the reason,
           so `travel` then spent 8 attempts × 6s standing on a WORLDVIEW tile
           coordinate while the character was still in the spoke — 48 seconds
           of nothing, ending in `backHome: false`.  That is the flake that
           failed PR #399 on a tree that passed locally and went green on an
           identical re-run, and a blocking gate that red-greens at random
           teaches everyone to ignore red.

           WHY IT EVER PASSED IS THE PART WORTH WRITING DOWN, because it is
           not what it looks like.  The obvious guess — that frost happens to
           have a return marker near the borrowed coordinate — is wrong, and I
           checked instead of assuming.  Frost Ridge is 32×32 and, entered by
           the World View's 'nw' trail-head, its map holds exactly TWO tile-9
           markers, at (29,28) and (30,28).  Tile (24,28) is a 6.  Standing
           there triggers nothing, ever, on any machine.

           What actually got the character home was DYING.  Instrumenting the
           old loop shows it plainly: parked motionless at (24,28) with three
           snowmen in the zone, hp goes 118 → 90 → 49 → 7 → 0 across the
           attempts, and the death handler respawns you in TOWN
           (monsterCombat.js / gameEvents.js / BroTown.jsx all do it).  So
           `backHome` was true because a monster killed the tester.  That is a
           race against a spawn roll and a runner's speed, which is exactly
           why it is green here and red on PR #399's CI box — and it meant the
           assertion "...and get back to town to hand it in" was quietly
           certifying a corpse teleport, not a walk.

           The mechanic it should have used: a SPOKE HAS NO EXIT TABLE.
           zoneTransitions builds exits only for the two hubs (TOWN_EXITS,
           WORLDVIEW_EXITS); you leave a spoke by standing within RETURN_R
           (2 tiles, manhattan) of a tile whose value is 9 in that zone's OWN
           walkability map — and that map is rebuilt per entry, so it can only
           be read, never hard-coded.

           So: read the marker out of S.map, in the zone we are actually
           standing in, and walk to it.  The test cannot drift from the
           mechanic because it is reading the mechanic's own data. */
        const spokeReturn = () => P.page.evaluate(() => {
          const S = window._gameState && window._gameState.current;
          if (!S || !S.map || !S.player) return null;
          const px = Math.floor(S.player.x / 32), py = Math.floor(S.player.y / 32);
          let best = null;
          for (let y = 0; y < S.map.length; y++) {
            const row = S.map[y];
            if (!row) continue;
            for (let x = 0; x < row.length; x++) {
              if (row[x] !== 9) continue;
              const d = Math.abs(x - px) + Math.abs(y - py);
              if (!best || d < best.d) best = { tx: x, ty: y, d };
            }
          }
          return { zone: S.currentZone, px, py, marker: best };
        });
        /* Stand on the nearest return marker until the zone flips.  Re-read
           it every attempt rather than caching: the client can reposition the
           player on arrival/respawn, and a stale target would retry a tile
           that is no longer near a 9. */
        const leaveSpoke = async (hubId) => {
          let seen = null;
          for (let i = 0; i < 6; i++) {
            seen = await spokeReturn();
            if (!seen || seen.zone === hubId) break;
            if (!seen.marker) break; /* no 9 in this map at all — report it, do not spin */
            await stand(seen.marker.tx, seen.marker.ty);
            /* Swallowed on purpose, and this one is safe where the old one was
               not: the loop's own return value is the verdict, and `seen`
               carries the marker + position into the assertion detail, so a
               failure says WHERE it was standing instead of going quiet. */
            const got = await H.waitFor(P, (S) => S.currentZone, (z) => z === hubId,
              { timeout: 5000, label: 'ride the return marker back to ' + hubId }).catch(() => null);
            if (got === hubId) return { ok: true, seen };
          }
          return { ok: (await H.readState(P, (S) => S.currentZone)) === hubId, seen };
        };
        /* Asserted as its own step so this leg fails loudly and specifically.
           Before, a stuck character in frost cascaded into a wrong-zone
           `travel` and a confusing `backHome: false` forty seconds later.
           And it stays honest about the old accident: if a snowman kills the
           tester mid-leg, the respawn lands in TOWN, the loop finds no 9 in
           the town map, and this fails with `zone: "town"` in the detail
           rather than being rewarded for the corpse teleport. */
        const left = await leaveSpoke('worldview');
        rec.ok("...and the spoke's own return marker walks you back to the World View",
          left.ok, left.seen);
        const backHome = await travel(marks.home.tx, marks.home.ty, 'town');
        rec.ok('...and get back to town to hand it in', backHome,
          await H.readState(P, (S) => S.currentZone));
        walked = { toWorld, toFrost, backFromSpoke: left.ok, backHome };
      }
      await P.page.waitForTimeout(1200);
    }

    /* ── the objective (see the header: seeded on purpose) ── */
    if (step.give) await H.grant(wsPort, myId, 'item', step.give);
    /* v2.3.3525: or what the worker counts (the farm, the forge, the
       Cookhouse, the race, traps) -- each its own scenario's to play */
    if (step.count) {
      const set = await H.devOp(wsPort, 'questcount', myId, { quest: step.id, n: step.count });
      rec.ok(`${step.id}: the worker's count for it is seeded (${step.count})`, !!set && set.ok === true, set);
    }
    await P.page.waitForTimeout(1600);

    /* ── TURN IN, through the dialogue — the only door left ── */
    rec.ok(`${step.id}: walking back up opens the dialogue again`, await approach(step.npc));
    if (step.trade) {
      /* v2.3.3525: Woodworker Bro's softwood swap -- the claim panel asks
         which pine weapon he takes (QuestPanel's TradeChooser), and the
         claim stays grey until one is picked */
      const landedT = await H.advanceNpcDialogue(P);
      rec.ok(`${step.id}: ...his lines lead to the claim panel with the swap`, landedT === 'offer', { landedT });
      rec.ok(`${step.id}: ...which waits for the weapon to swap`, await H.questOfferBlocked(P));
      const pickedT = await P.page.evaluate((t) => {
        const b = document.querySelector('[data-trade="' + t + '"]');
        if (!b || b.disabled) return false;
        b.click();
        return true;
      }, step.trade);
      rec.ok(`${step.id}: the pine ${step.trade} could be picked`, pickedT);
      await P.page.waitForTimeout(300);
      const _turnedT = await H.clickSel(P, 'button.bt-quest-turnin').then(() => true).catch(() => false);
      rec.ok(`${step.id}: the turn-in button could be clicked`, _turnedT);
    } else if (!(QUEST_REWARDS[step.id].xp > 0)) {
      /* v2.3.3335: a quest that pays no XP has nothing to choose (tut_1 --
         the owner: "Makes no sense to have to choose xp in something you've
         never used yet"), so it is the AUTO REWARD: his last line's "Claim
         reward" pays at once and he goes straight on to his next quest, with
         no claim panel and no skill chooser.  A real tap, as the panel's is. */
      /* v2.3.3533: what he showed, kept for the record -- a claim that fails
         said only "undefined" (his line, its button, and the phone's own count
         of the objective, which the line goes by: questProgress) */
      const _saw = await P.page.evaluate((qid) => {
        const S = window._gameState && window._gameState.current;
        const b = document.querySelector('.bt-npcdlg-next');
        const t = document.querySelector('.bt-npcdlg-text');
        return { button: b ? (b.innerText || '').trim() : null, line: t ? (t.innerText || '').replace(/\s+/g, ' ').slice(0, 120) : null,
          count: S && S.rpg && S.rpg._questKills ? S.rpg._questKills[qid] : null, state: S && S.rpg && S.rpg._quests ? S.rpg._quests[qid] : null };
      }, step.id);
      const _tapped = await H.claimOnLastLine(P);
      rec.ok(`${step.id}: nothing to choose, so his last line's "Claim reward" pays it at once`, _tapped, _saw);
      const _noPanel = await P.page.evaluate(() => !document.querySelector('.bt-quest-turnin, [data-xp-skill]'));
      rec.ok(`${step.id}: ...with no claim window and no skill to choose`, _noPanel,
        await cardText().then((t) => t.slice(0, 200)));
    } else {
      const landedBack = await H.advanceNpcDialogue(P);
      rec.ok(`${step.id}: ...and his lines lead to the claim panel`,
        landedBack === 'offer', { landedBack });
      const ready = await cardText();
      rec.ok(`${step.id}: ...which carries the turn-in`,
        /Claim Reward|Choose a skill/i.test(ready), ready.slice(0, 200));
      /* The worker refuses an XP-paying turn-in with no named skill
         (v2.3.1669), so pick one when the chooser is on the card.
         v2.3.1827: scoped to the panel and ASSERTED.  The old call was a
         page-wide text search swallowed by `.catch(() => {})` — "Melee" also
         matches the dashboard behind the scrim, so on a miss the confirm
         stayed aria-disabled and the failure surfaced one assertion later as
         "the turn-in button could be clicked: false", which reads like a
         broken button rather than an unchosen skill. */
      if (/Choose/i.test(ready)) {
        const picked = await H.chooseQuestSkill(P, 'Melee');
        rec.ok(`${step.id}: the XP skill could be chosen`, picked);
        rec.ok(`${step.id}: ...which un-blocks the claim`, !(await H.questOfferBlocked(P)));
      }
      /* v2.3.1765: by CLASS, not by caption.  This click used to look for the
         words "Turn In" and swallow a miss — so when v2.3.1764 reworded the
         button to "Redeem Reward" the hand-in silently stopped happening and
         this scenario reported it eight assertions later as the WORKER failing
         to mark the quest turned in.  The miss is no longer swallowed either:
         a turn-in that cannot be clicked must fail HERE, where it happened. */
      const _turned = await H.clickSel(P, 'button.bt-quest-turnin').then(() => true).catch(() => false);
      rec.ok(`${step.id}: the turn-in button could be clicked`, _turned);
    }
    await P.page.waitForTimeout(2200);

    const done = await srv();
    const turnedIn = done?._quests?.[step.id] === 'turnedIn';
    rec.ok(`${step.id}: the WORKER marked it turned in`, turnedIn, done && done._quests);
    /* v2.3.7440. The first hand-in unlocks every other giver. Keep its
       failure and stop before thirteen unreachable steps bury the cause. */
    if (step.id === 'tut_1' && !turnedIn) return;

    /* ═══ v2.3.3525: HANDED ON -- THE ROAD LEADS TO THE NEXT GIVER ═══
       The tour's next step is usually someone else's: his window closes,
       the pinned quest card says who is next and the minimap's gold road
       leads to him (questRoute.js tourOffer, in the tour's suggested order).
       Only a giver whose own next step is the one suggested (the smith, the
       woodworker, the Beastmaster's two, the Mayor's lands) keeps talking,
       as v2.3.1713 has him do. */
    const nextStep = ARC[ARC.indexOf(step) + 1] || null;
    const nextId = nextStep ? nextStep.id : null;
    if (nextStep && nextStep.npc !== step.npc) {
      await P.page.waitForTimeout(2600);
      await H.leaveNpc(P, step.npc).catch(() => {});
      if (step.id === 'tut_1') {
        /* ═══ v2.3.3525: THE WHOLE TOWN, AT ONCE ═══
           The Mayor's first quest in, every one of the six offers his first
           at once: the pin over each head, on the minimap and on the world
           map (src/game/questPins.js), and the card counts the others */
        const heads = await H.waitFor(P, (S) => {
          const out = {};
          for (const n of (S.npcs || [])) if (n && n.name) out[n.name] = n._questMarker || null;
          return out;
        }, (v) => v && TOWN.every((n) => v[n] === '❗'), { timeout: 12000, label: 'the town\'s pins' }).catch(() => null);
        rec.ok('the Mayor\'s first quest in, all six townsfolk wear the gold "!" at once', !!heads, heads);
        rec.ok('...and the Mayor none (his snowmen wait for the ore, the fish and the carrots)', !!heads && !heads['Mayor Bro'], heads);
        const mini = await H.waitFor(P, () => {
          const m = window.__btMinimap;
          return m && Array.isArray(m.questPins) ? m.questPins.map((q) => ({ name: q.name, state: q.state, art: q.art })) : null;
        }, (v) => Array.isArray(v) && v.length >= 1, { timeout: 8000, label: 'the minimap\'s pins' }).catch(() => null);
        rec.ok('...on the minimap too: the quest pin of every one the box shows, in the owner\'s picture',
          Array.isArray(mini) && mini.length >= 1 && mini.every((q) => q.state === 'offer' && TOWN.includes(q.name) && q.art), mini);
        /* v2.3.6790 (card UI3 PR 10): the owner, 2026-11-27, "Maybe just keep
           quests in quest area for now. Leave only character hud in top left
           corner": with the character HUD up no quest card is drawn in the
           world, so its "5 more" is gone with it (?questline=1 brings the line
           back: mp-charhud 4); the six are on the minimap and the world map */
        const more = await H.readState(P, () => ({ hud: !!document.querySelector('[data-charhud-box]'), card: !!document.querySelector('[data-quest-hud]') }));
        rec.ok('...and the character HUD alone in the top left: no quest card drawn in the world', !!more && more.hud && !more.card, more);
        await P.page.evaluate(() => { if (window.__btWorldMapOpen) window.__btWorldMapOpen(true); });
        const big = await H.waitFor(P, () => {
          const m = window.__btWorldMap;
          return m && m.open && m.more && Array.isArray(m.more.pins) ? m.more.pins.map((q) => q.name + ':' + q.state) : null;
        }, (v) => Array.isArray(v) && TOWN.every((n) => v.includes(n + ':offer')), { timeout: 12000, label: 'the world map\'s pins' }).catch(() => null);
        rec.ok('...and on the world map, all six', !!big, big);
        const keyPin = await H.readState(P, () => !!document.querySelector('[data-world-map-key="pin"]'));
        rec.ok('...its key saying "has a quest"', keyPin);
        await P.page.evaluate(() => { if (window.__btWorldMapOpen) window.__btWorldMapOpen(false); });
        await P.page.waitForTimeout(600);
      }
      /* v2.3.6790: the road and the minimap lead on; no quest card in the
         world to say "Next" (the HUD alone in the top left) */
      const road = await H.waitFor(P, () => {
        const m = window.__btMinimap, c = document.querySelector('[data-quest-hud]');
        return { npc: m && m.quest ? m.quest.npc : null, card: !!c };
      }, (v) => v && v.npc === NAME_OF[nextStep.npc] && !v.card, { timeout: 12000, label: 'the road to ' + nextStep.npc }).catch(() => null);
      rec.ok(`${step.id}: handed on -- the road leads to ${NAME_OF[nextStep.npc]} (next: ${nextStep.title || nextId}), and no quest card drawn in the world`,
        !!road, road);
      continue;
    }

    /* ═══ v2.3.1713: THE DIALOGUE SURVIVES THE HAND-IN ═══
       Owner: "make it so that turning in the quest after completion launches
       the quest dialog window (same behavior as when you first begin a
       quest)."  turnInQuest used to end on setQuestPanel(null) while
       acceptQuest kept its card up and merely flipped the status — so a
       hand-in dropped the player back to a blank screen standing right in
       front of the giver, and his next quest stayed unoffered until they had
       walked 110px away and back, because the proximity opener's latch is
       still armed from this same visit.
       Every quest in ARC is Mayor Bro's and he has more beyond life_2, so
       there is always a next one to show — no last-step special case.
       Asserted BEFORE the close() below, which would hide the thing under
       test.  "Offers Accept" is the honest witness rather than the title: a
       card that merely failed to close would still carry the OLD quest's
       Turn In, and would pass a bare "is it open" check. */
    rec.ok(`${step.id}: the dialogue stays open through the hand-in`,
      await open(), await cardText().then((t) => t.slice(0, 200)));
    /* The honest witness is still "is he offering rather than collecting":
       a panel that merely failed to close would keep the OLD quest's Claim
       and would pass a bare is-it-open check.  Talk through whatever he says
       about the next one first — he speaks before he offers now. */
    const nextLanded = await H.advanceNpcDialogue(P);
    const afterTurnIn = await cardText();
    rec.ok(`${step.id}: ...already offering his next quest, with no walk-away`,
      nextLanded === 'offer' && /Accept Quest/i.test(afterTurnIn)
      && !/Claim Reward/i.test(afterTurnIn),
      { nextLanded, text: afterTurnIn.slice(0, 200) });

    await close();
  }

  /* ── what the line actually paid out ── */
  const end = await srv();
  const q = (end && end._quests) || {};
  rec.ok('every quest in the line is turned in',
    ARC.every((s) => q[s.id] === 'turnedIn'), q);
  /* ═══ v2.3.3525: WHAT THE TOUR'S HANDS PAID ═══ */
  const inv = (end && end.inventory) || {};
  rec.ok('the tour handed over each trade\'s tool -- the pickaxe (the smith), the axe (the woodworker), the rod (Diego)',
    ['mining_pickaxe', 'woodcutting_axe', 'fishing_pole'].every((k) => (inv[k] || 0) >= 1), inv);
  rec.ok('...five copper bars for five copper ore, five hardened pine for five pine logs, ten cooked clownfish for two cooked fish',
    (inv.bar_copper || 0) >= 5 && (inv.hardened_pine || 0) >= 5 && (inv.cooked_fish_clownfish || 0) >= 10, inv);
  const allW = [end && end.weapon, end && end.rangedWeapon, end && end.staffWeapon].concat((end && end.weaponStash) || []).filter(Boolean);
  rec.ok('...and Woodworker Bro swapped the pine bow for a SOFTWOOD one, the pine staff kept',
    allW.some((w) => w.type === 'bow' && w.gearBase === 'ww_softwood' && /Softwood Bow/.test(w.name || ''))
      && !allW.some((w) => w.type === 'bow' && w.gearBase === 'ww_pine')
      && allW.some((w) => w.type === 'staff' && w.gearBase === 'ww_pine'),
    allW.map((w) => [w.type, w.gearBase, w.name]));
  rec.ok('...and the retired life-skill quests were never offered (their errands are the tour\'s now)',
    !q.life_1 && !q.life_2, { life_1: q.life_1, life_2: q.life_2 });
  /* ── the two armour rewards ──
     Read from the CLIENT's bag, and that is correct rather than a shortcut:
     there is deliberately NO server-side armour stash.  Handoff rule 1
     forbids adding a field to the rpg blob, so v2.3.1695 has the worker
     announce the piece with `quest_reward_stashed` and the client hold it in
     armorStash/legsStash until the player equips it — at which point
     stats_update tells the worker what is worn.  Asking the worker for the
     BAG therefore reads empty on a working game, which is exactly what the
     first cut of this file did.  So: check the bag on the client, then equip
     and check the WORKER, which is the half that decides damage. */
  const bags = await H.readState(P, (S) => ({
    legs: (S.rpg.legsStash || []).map((a) => a && a.name),
    chest: (S.rpg.armorStash || []).map((a) => a && a.name),
  }));
  /* v2.3.1692: tut_4 pays the LEGS. */
  /* v2.3.1758: copper is tier one (owner: "copper to be the first armor in the
     game ... this should replace the iron armor"); "Iron" is reserved for the
     tier above. */
  rec.ok('the fire-goblin quest paid the Copper Greaves into the bag',
    bags.legs.includes('Copper Greaves'), bags);
  /* v2.3.1704: one pair of legs, never a second.  v2.3.3525: the mining
     quest that paid the Copper Torso (life_2) is retired -- its ore is the
     smith's errand now, paid in bars you forge your own piece from. */
  rec.ok('...one pair of legs, never a second',
    bags.legs.filter(Boolean).length === 1, bags);

  /* ── v2.3.1746: and neither piece was announced as a hazard ── */
  /* v2.3.1761: WAIT for the reward banner rather than sampling once.
     The armour notice is raised from the worker's quest_reward_stashed, which
     lands a beat after the turn-in the loop above already moved past — so a
     single read is a race, and it lost one run in three here (the assertion
     below went red with an otherwise identical, correct banner list).  Polls
     until both reward notices are in or the budget runs out; a genuine
     regression still fails, it just takes 8s to say so. */
  const lineBanners = await (async () => {
    const read = () => P.page.evaluate(() => (window.__questCalls || []).slice());
    let seen = await read();
    for (let i = 0; i < 16 && seen.filter((b) => b.kind === 'reward').length < 1; i++) {   /* v2.3.3525: the greaves alone (the torso's quest is retired) */
      await P.page.waitForTimeout(500);
      seen = await read();
    }
    return seen;
  })();
  /* v2.3.1765: the setter record is the one the assertions read (see the note
     on __questCalls).  The DOM record stays, as the guard that the banners it
     counts are really being PAINTED — a setter-only check would pass against a
     component that never renders the div at all. */
  const domBanners = await P.page.evaluate(() => (window.__lineBanners || []).slice());
  rec.ok('banners reach the SCREEN, not just the setter (guard)',
    /* v2.3.3030: the owner's mockup reads QUEST COMPLETE! */
    domBanners.some((b) => b.kind === 'completed' && /QUEST COMPLETE/.test(b.text)),
    domBanners.map((b) => b.kind));
  const lvlCalls = await P.page.evaluate(() => (window.__lvlCalls || []).slice());
  /* Guard: "no warnings were raised" is vacuously true if the hook was never
     wired, so prove the hook first.  Proved with a PROBE rather than by
     assuming the run produces traffic — the first version of this guard
     asserted `lvlCalls.length > 0` on the theory that the line levels you up
     repeatedly, and it went red on correct code because nothing in this
     particular run routes a level through that banner. */
  const probed = await P.page.evaluate(() => {
    const before = (window.__lvlCalls || []).length;
    if (typeof window._setLevelUpMsg === 'function') window._setLevelUpMsg({ kind: '__probe' });
    return (window.__lvlCalls || []).length > before;
  });
  rec.ok('the level-up banner hook is live (guard: a silent hook proves nothing)',
    probed, lvlCalls);
  rec.ok('no quest reward was ever announced as a DANGER',
    !lvlCalls.some((c) => c.kind === 'warning'), lvlCalls);
  rec.ok('the stashed armour was announced as a QUEST REWARD instead',
    lineBanners.some((b) => b.src === 'quest' && b.kind === 'reward'
      && /Copper (Greaves|Torso)/.test(b.text)), /* v2.3.1758: tier one is copper */
    lineBanners.filter((b) => b.src === 'quest').map((b) => b.kind + ':' + b.text));
  /* the celebration itself still fires on every hand-in — a queue bug that
     let the reward notice swallow it would be invisible otherwise */
  rec.ok('every hand-in still raised its own QUEST COMPLETED! banner',
    lineBanners.filter((b) => b.src === 'quest' && b.kind === 'completed').length >= ARC.length,
    lineBanners.filter((b) => b.src === 'quest').map((b) => b.kind));

  /* Equip both, the way the bag does, and confirm the WORKER holds them —
     armour that only exists on the client mitigates nothing (v2.3.1701). */
  await P.page.evaluate(() => {
    const bus = window._itemDetailBus;
    const S = window._gameState && window._gameState.current;
    if (!bus || !S) return;
    const legs = (S.rpg.legsStash || [])[0];
    if (legs) bus.open({ kind: 'stashLegs', armor: legs, index: 0 });
  });
  await P.page.waitForTimeout(500);
  await H.clickText(P, 'Equip').catch(() => {});
  await P.page.waitForTimeout(1800);
  const wornSrv = await srv();
  rec.ok('equipping the greaves reaches the WORKER (so they reduce damage)',
    !!wornSrv && wornSrv.legsArmor && wornSrv.legsArmor.name === 'Copper Greaves',
    wornSrv && wornSrv.legsArmor);
  /* And the character actually wears them — the v2.3.1703 derived layer. */
  const layer = await P.page.evaluate(() => {
    const g = window._gameFns && window._gameFns.getEquip;
    return g ? { legs: g('legs'), chest: g('chest') } : null;
  });
  /* v2.3.1758: the layer id carries the METAL, so this pins the colour too —
     a tier-one piece rendering as 'steelgreaves' would mean the material never
     reached the renderer. */
  rec.ok('...and they show on the character, in copper',
    !!layer && layer.legs === 'coppergreaves', layer);

  rec.ok('all three primary weapons were handed over across the line',
    !!end && ['greatsword', 'bow', 'staff'].every((t) =>
      (end.weaponStash || []).some((w) => w && w.type === t) || (end.weapon && end.weapon.type === t)),
    { stash: (end && end.weaponStash || []).map((w) => w && w.type), worn: end && end.weapon && end.weapon.type });
  rec.ok('and the line paid real gold', !!end && (end.coins || 0) > 0, end && end.coins);
  if (walked) rec.ok('the round trip walked cleanly in both directions',
    walked.wheel ? walked.out && walked.back : walked.toWorld && walked.toFrost && walked.backFromSpoke && walked.backHome, walked);

  await P.ctx.close().catch(() => {});
}
