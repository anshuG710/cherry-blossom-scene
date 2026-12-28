// Which keys are down, one by one. An action goes on until the last key that stands for it is up, so letting go of an arrow
// never stops somebody who still holds W.
//
// A key must not stay down for good when its release never reaches the page: another window comes to the front, somebody
// starts to type, or macOS keeps every keyup to itself while Cmd is held. So everything is let go on any of these, and a key
// that is in truth still down reports back with its next repeat. And a key tapped so briefly that it is up again before the next
// frame looks still counts for that one frame (`swept`).
import { HELD, bindable, codeOf, isModifier } from './bindings.js';

/** `free(code)`: does this key belong to the scene now, or to a field or button? `fire(action, down, detail)` says whether anybody took it. */
export function watchKeyboard({ win, settings, free, fire, heard = () => {} }) {
  const held = new Map(), brief = new Map(); let learn = null;
  const stop = event => { if (event.cancelable !== false) event.preventDefault(); };
  function lift(code, detail) { const actions = held.get(code); if (!actions) return false; held.delete(code); let used = false; for (const action of actions) used = fire(action, false, { source: code, ...detail }) || used; return used || actions.some(action => HELD.has(action)); }
  /** Both Shift keys at once can lose a release on Windows; every other event still tells the truth about them. */
  function agree(event) { if (event.shiftKey === false) for (const code of ['ShiftLeft', 'ShiftRight']) if (held.has(code)) lift(code, { at: event.timeStamp, lost: true }); }

  win.addEventListener('keydown', event => {
    const code = codeOf(event); heard(code, true, event.timeStamp);
    if (learn) { stop(event); event.stopImmediatePropagation?.(); if (event.repeat || isModifier(code) && !bindable(code)) return; const done = learn; learn = null; done(code); return; }
    if (!isModifier(code)) agree(event);
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;            // a shortcut of the browser, or an accent
    if (code === 'Escape') { if (!event.repeat && free(code) && fire('cancel', true, { source: code, at: event.timeStamp })) stop(event); return; }
    const actions = settings.actions(code); if (!actions.length || !free(code)) return;
    const known = held.has(code); held.set(code, actions); if (!known) brief.set(code, actions); let used = known && !actions.some(action => HELD.has(action));
    for (const action of actions) { if (!HELD.has(action) && (known || event.repeat)) continue; if (fire(action, true, { source: code, at: event.timeStamp, repeat: known || event.repeat })) { used = true; break; } }
    if (used) stop(event); else if (!known && !actions.some(action => HELD.has(action))) held.delete(code);               // nobody wanted it: the page may have it
  }, { capture: true });
  win.addEventListener('keyup', event => {
    const code = codeOf(event); heard(code, false, event.timeStamp); if (/^(Meta|OS)/.test(code)) { api.release(); return; }
    if (lift(code, { at: event.timeStamp })) stop(event); agree(event);
  }, { capture: true });

  const api = {
    agree, get size() { return held.size; },
    on(action) { for (const keys of [held, brief]) for (const actions of keys.values()) if (actions.includes(action)) return true; return false; },
    /** A frame has seen what there was to see. */
    swept() { brief.clear(); },
    release() { brief.clear(); for (const code of [...held.keys()]) lift(code, { at: performance.now(), lost: true }); },
    /** The next key pressed goes to `done` and does nothing else. Returns a way to give up waiting. */
    learn(done) { api.release(); learn = done; return () => { if (learn === done) learn = null; }; },
  };
  return api;
}
