// The captured pointer (Pointer Lock): the mouse or the touchpad turns the camera without a button and without ever reaching
// the edge of the screen. Browsers may say no – inside some frames, on phones, for a moment after Esc – and some answer with a
// promise, others only with an event. Whoever asks need not care: `changed(on, refused)` is called once for each answer.
const PATIENCE = 3;                                            // after so many refusals in a row the browser means it

export function makeLock({ canvas, doc, changed = () => {} }) {
  const supported = typeof canvas.requestPointerLock === 'function'; let waiting = false, no = 0;
  const refuse = () => { if (!waiting) return; waiting = false; no++; changed(false, true); };
  doc.addEventListener('pointerlockchange', () => { waiting = false; if (lock.on) no = 0; changed(lock.on, false); });
  doc.addEventListener('pointerlockerror', refuse);
  const lock = {
    supported, get on() { return supported && doc.pointerLockElement === canvas; },
    /** The last answer was no: look around without the capture until there is a better one. */
    get refused() { return !supported || no > 0; }, get hopeless() { return !supported || no >= PATIENCE; },
    /** Only from within a click or a key press: browsers ignore anything else. */
    ask() { if (lock.on || waiting || lock.hopeless) return; waiting = true; try { canvas.requestPointerLock()?.catch?.(refuse); } catch { refuse(); } },
    leave() { if (lock.on) doc.exitPointerLock(); },
  };
  return lock;
}
