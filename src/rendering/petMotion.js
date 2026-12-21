/* v2.3.7472. Layer gestures on the active pet's own walk. The renderer
 * restores the base frame, flip, scales and hop before each call. Only the
 * sprite moves, so its feet, collision checks and loot reach stay in sync.
 * now is performance.now(), the same clock BroTown gives petFetchStep. */
export function poseCompanion(d, fetch, id, now) {
  const s = d._sprite;
  if (d._companion !== id) {
    d._companion = id;
    d._greetingAt = now;
  }
  const dir = d._goesEast ? 1 : -1;
  const run = fetch?.phase;
  const touch = fetch?.touchAt == null ? Infinity : now - fetch.touchAt;
  let lean = 0, lift = 0, stretch = 1;
  if (touch >= 0 && touch < 320) {
    // Gather low, then bound into the next sprint.
    const t = touch / 320;
    const dip = Math.sin(Math.PI * Math.min(1, t * 4));
    const up = Math.max(0, (t - .25) / .75);
    lift = 11 * 4 * up * (1 - up);
    stretch = 1 - .16 * dip + .09 * Math.sin(2 * Math.PI * up);
    lean = dir * (.17 * dip - .13 * Math.sin(Math.PI * up));
  } else if (run) {
    const step = Math.sin(Math.PI * (now - fetch.t0) / (run === 'back' ? 234 : 202));
    if (run === 'go' && fetch.atPile) {
      lean = .18 * dir;
      stretch = .91 + .025 * step;
    } else {
      lift = step * step * (run === 'back' ? 5 : 3);
      lean = (d._side ? .115 : .045) * dir * (run === 'back' ? .55 : 1);
      stretch = .965 + .07 * step * step;
    }
  } else if (now - d._greetingAt < 550) {
    const t = Math.max(0, (now - d._greetingAt) / 550);
    lift = Math.abs(Math.sin(2 * Math.PI * t)) * (14 - 12 * t);
    lean = .16 * Math.sin(2 * Math.PI * t);
  } else {
    stretch = 1 + .018 * Math.sin(now / 430);
  }
  s.rotation = lean;
  s.scale.y *= stretch;
  s.scale.x /= stretch;
  s.y -= lift;
  d._shadow.scale.x *= 1 - lift * .018;
}
