/* v2.3.7246. Exercise the painted target, including its hit testing. The probe is for
   checking the recognizer's anchor, never for choosing where to touch. */
export async function touchGather(P, skill, { sampleFace = false, realPress = false } = {}) {
  const surface = P.page.locator(`[data-gather-surface][data-ready="1"][data-skill="${skill}"]:visible`);
  await surface.waitFor({ timeout: 5000 });
  const box = await surface.evaluate((el, skill) => {
    const tool = el.querySelector(`.bt-gather-instrument[data-tool="${skill}"] > [data-part="${skill}"]`);
    if (!tool || !tool.getBoundingClientRect().width || getComputedStyle(tool).visibility !== 'visible')
      throw new Error(`${skill}: tool is missing or hidden`);
    const b = el.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const cue = window.__btHarvest()?.cue;
    const { player, camera, _worldScaleX, _worldScaleY } = window._gameState.current;
    const cv = document.querySelector('canvas.brotown-canvas').getBoundingClientRect();
    const playerX = cv.left + (player.x - camera.x) * (_worldScaleX || 1);
    const feetY = cv.top + (player.y + 52 - camera.y) * (_worldScaleY || 1);
    const deck = document.querySelector('.bt-pad-shell')?.getBoundingClientRect();
    const bottom = Math.min(cv.bottom, innerHeight, deck?.height ? deck.top : innerHeight);
    if (b.bottom > bottom + 1)
      throw new Error(`${skill}: gesture overlaps the controls: ${JSON.stringify({ b, bottom })}`);
    if (b.left < cv.left - 1 || b.right > cv.right + 1 || b.top < cv.top - 1 || b.bottom > cv.bottom + 1)
      throw new Error(`${skill}: gesture leaves the game column: ${JSON.stringify({ b, cv })}`);
    // Edge and short-screen layouts have to clamp the instrument. In the
    // middle of an open view it belongs immediately below the character.
    const centered = playerX - b.width / 2 > cv.left + 10 && playerX + b.width / 2 < cv.right - 10;
    const room = bottom - feetY;
    const hint = el.querySelector('.bt-gather-hint').getBoundingClientRect();
    if (hint.height > 0 && (hint.bottom > bottom + 1 || hint.left < cv.left - 1 || hint.right > cv.right + 1))
      throw new Error(`${skill}: instructions leave the play area: ${JSON.stringify({ bottom, hint })}`);
    if (centered && room >= b.height + 80 && (Math.abs(x - playerX) > 3 || b.top < feetY - 3 || b.top > feetY + 35))
      throw new Error(`${skill}: gesture must sit below the player: ${JSON.stringify({ b, playerX, feetY })}`);
    if (document.querySelector('.bt-rjoy-zone [data-cue],.bt-rjoy-zone .bt-gather-instrument,.bt-ctx-btn [data-cue]'))
      throw new Error(`${skill}: a second gesture is still on the button`);
    const disc = document.querySelector('.bt-rjoy-base')?.getBoundingClientRect();
    if (!cue || cue.on !== 'player' || Math.hypot(cue.x - x, cue.y - y) > 2)
      throw new Error(`${skill}: recognizer misses the HUD at ${x},${y}: ${JSON.stringify(cue)}`);
    if (Math.abs(b.width - b.height) > 1 || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight)
      throw new Error(`${skill}: clipped or distorted HUD: ${JSON.stringify(b)}`);
    if (disc?.width && ((room >= disc.width + 80 && b.width <= disc.width)
      || (b.left < disc.right && b.right > disc.left && b.top < disc.bottom && b.bottom > disc.top)))
      throw new Error(`${skill}: HUD must be larger than and clear of Attack: ${JSON.stringify({ b, disc })}`);
    const instrument = el.querySelector('.bt-gather-instrument');
    const visible = ['woodcutting', 'mining', 'fishing', 'cooking'].filter(part =>
      getComputedStyle(instrument.querySelector('[data-part="' + part + '"]')).display !== 'none');
    if (visible.length !== 1 || visible[0] !== skill)
      throw new Error(`${skill}: expected one tool, found ${visible}`);
    if (!el.contains(document.elementFromPoint(x, y))) throw new Error(`${skill}: HUD center is covered`);
    return { x, y, radius: b.width * 0.32, width: b.width };
  }, skill);

  /* Check real Chromium touch routing before the deterministic stroke. */
  const startX = box.x + (skill === 'fishing' ? box.radius : 0);
  if (realPress) {
    const cdp = await P.page.context().newCDPSession(P.page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y: box.y }] });
      const held = await P.page.evaluate(() => window.__btHarvest().pressed);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (!held || await P.page.evaluate(() => window.__btHarvest().pressed))
        throw new Error(`${skill}: a finger must take and release the gesture`);
    } finally {
      await cdp.detach();
    }
  }

  /* Keep the existing 16 ms sample clock in-page. Cross-process moves arrive
     too far apart on a slow renderer for the gesture's active-time clock. */
  return surface.evaluate(async (el, { skill, box, startX, sampleFace, realPress }) => {
    const { x: cx, y: cy, radius } = box;
    const S = window._gameState.current;
    const target = document.elementFromPoint(startX, cy);
    if (!el.contains(target)) throw new Error(`${skill}: gesture start is covered`);
    const fire = (type, x, y) => target.dispatchEvent(new PointerEvent(type, { pointerId: 9,
      clientX: x, clientY: y, pointerType: 'touch', bubbles: true, cancelable: true, isPrimary: true,
      buttons: type === 'pointerup' ? 0 : 1 }));
    fire('pointerdown', startX, cy);
    const t0 = performance.now();
    let step = 0, lastProg = 0, next = t0, mid = null;
    while (performance.now() - t0 < 12000) {
      while (performance.now() < next) { /* 16 ms */ }
      next += 16;
      let x = cx, y = cy;
      if (skill === 'fishing') {
        const a = step * Math.PI / 6;
        x += Math.cos(a) * radius;
        y += Math.sin(a) * radius;
      } else {
        const v = radius * (1 - Math.abs(step % 12 - 6) / 3);
        if (skill === 'woodcutting') x += v;
        else y += v;
      }
      if (step < 12 && !el.contains(document.elementFromPoint(x, y)))
        throw new Error(`${skill}: stroke is covered at ${x},${y}`);
      fire('pointermove', x, y);
      step++;
      if (realPress && step === 36) {
        /* Let the renderer paint the first part of the stroke. */
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const ring = el.querySelector('[data-part="progress"]');
        if (!(parseFloat(ring?.getAttribute('stroke-dasharray')) > 0))
          throw new Error(`${skill}: the visible meter did not advance`);
        next = performance.now() + 16;
      }
      if (sampleFace && step === 8) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        next = performance.now() + 16;
        const shown = (n) => { const cs = getComputedStyle(n); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.01; };
        mid = [...document.querySelectorAll('.bt-rjoy-base .bt-pad-face>img')].filter(shown)
          .map((i) => i.getAttribute('data-pic') + (i.hasAttribute('data-down') ? '-down' : ''));
      }
      const ex = S._extraction;
      if (ex) lastProg = ex.progress || 0;
      if (!ex || ex.status !== 'ready' || lastProg >= 1) break;
    }
    fire('pointerup', cx, cy);
    return { box, mid, moves: step, lastProg: +lastProg.toFixed(2), ms: Math.round(performance.now() - t0),
      after: S._extraction?.status || 'gone' };
  }, { skill, box, startX, sampleFace, realPress });
}
