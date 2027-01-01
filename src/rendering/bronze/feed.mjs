import {events} from '../../data/bronze/keys.mjs'
// No URL switch, storage flag, new event or transport. Only a separately linked host may subscribe.
export let bronzeObserver = null;

export function subscribe(enabled, handlers) {
  if (enabled !== true || bronzeObserver) return null;
  function notify(name, ...args) {
    try { return handlers[name](...args); }
    catch {
      // Never let a visual failure interrupt authoritative state or a control.
      release();
      try { handlers.close(); } catch { /* stock */ }
    }
  }
  const subscriber = {
    message: (...args) => notify(events.message, ...args),
    sentSword: (...args) => notify(events.sentSword, ...args),
    intent: (...args) => notify(events.intent, ...args),
    pine: (...args) => notify(events.pine, ...args),
    stride: (...args) => notify(events.stride, ...args)
  };
  function release() {
    if (bronzeObserver === subscriber) bronzeObserver = null;
  }
  bronzeObserver = subscriber;
  return release;
}
