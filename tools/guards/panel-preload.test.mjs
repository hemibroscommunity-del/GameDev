/* v2.3.7196 (PERF). Test the real panel loader with a deferred module and
   control the gap between a render and its effect. mp-menuload checks the
   production bundles and both layouts. Removing the render-time snapshot
   loses the first redraw when a preload resolves in that gap. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../src/ui/lazyPanel.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
const makeLoader = new Function('React', 'sw', 'clientOffAtLoad', source + '\nreturn lazyPanel;');
const Screen = () => null;

function setup(eager = false) {
  let effect, requests = 0, redraws = 0, resolve;
  const pending = new Promise(done => { resolve = done; });
  const React = {
    Component: class {},
    createElement: (type, props, child) => ({ type, props, child }),
    useState: value => [value, () => { redraws++; }],
    useEffect: callback => { effect = callback; },
  };
  const lazyPanel = makeLoader(React, () => eager, () => false);
  const panel = lazyPanel(() => { requests++; return pending; }, 'Screen');
  return {
    panel, finish: () => resolve({ Screen }), mount: () => effect(),
    requests: () => requests, redraws: () => redraws,
  };
}

{
  const t = setup();
  assert.equal(t.requests(), 0, 'unused layouts fetch nothing');
  const warm = t.panel.preload();
  assert.equal(t.requests(), 1);
  assert.equal(t.panel({}), null);
  t.finish();
  await warm;
  const cleanup = t.mount();
  await Promise.resolve();
  assert.equal(t.redraws(), 1, 'a preload finishing between render and effect wakes the panel');
  const view = t.panel({ page: 'bag' });
  assert.equal(view.child.type, Screen);
  assert.equal(view.child.props.page, 'bag');
  assert.equal(t.requests(), 1);
  cleanup();
}

{
  const t = setup(true);
  assert.equal(t.requests(), 1, 'codelazy=0 starts immediately');
  const warm = t.panel.preload();
  assert.equal(t.panel({}), null);
  const cleanup = t.mount();
  cleanup();
  t.finish();
  await warm;
  assert.equal(t.requests(), 1, 'the eager load, preload and first open share a request');
  assert.equal(t.redraws(), 0, 'the dismissed panel stays dismissed');
  assert.equal(t.panel({}).child.type, Screen, 'a later open reuses the downloaded module');
}
console.log('PASS panel preload, render timing, dismissal, eager mode and reuse');
