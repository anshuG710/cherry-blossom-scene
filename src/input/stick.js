// The joystick on the screen, and buttons beside it. The stick belongs to the finger that took hold of it: another finger may
// turn the camera, tap a villager or press Jump meanwhile, and lifting that one does not let go of the stick.
const REACH = .32, REST = .12, RUN = 1.45, WALK = 1.2;           // of its width; how much of that is rest; pushed this far past the rim one runs, and until back here

/** `taken()` is told when the stick is grabbed. */
export function watchStick({ pad, knob, win, taken = () => {} }) {
  const stick = { x: 0, y: 0, run: false, get held() { return id !== null; }, release }; let id = null, cx = 0, cy = 0, reach = 1; if (!pad) return stick;
  function steer(event) {
    let x = (event.clientX - cx) / reach, y = (event.clientY - cy) / reach; const far = Math.hypot(x, y); stick.run = far > (stick.run ? WALK : RUN);
    const out = Math.min(far, stick.run ? 1.35 : 1) / (far || 1); if (knob) knob.style.transform = `translate(${x * out * reach}px,${y * out * reach}px)`; pad.classList?.toggle('running', stick.run);
    const pushed = far <= REST ? 0 : Math.min(1, (far - REST) / (1 - REST)) / far; stick.x = x * pushed; stick.y = -y * pushed;
  }
  function release() { id = null; stick.x = stick.y = 0; stick.run = false; if (knob) knob.style.transform = 'translate(0,0)'; pad.classList?.remove('running'); }
  pad.addEventListener('pointerdown', event => {
    event.preventDefault(); if (id !== null) return; id = event.pointerId; try { pad.setPointerCapture?.(id); } catch { /* a made-up pointer */ }
    // Measured once: asking for its place on every move would make the browser lay the page out again each time.
    const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; reach = r.width * REACH; taken(event); steer(event);
  });
  win.addEventListener('pointermove', event => { if (event.pointerId === id) steer(event); }, { passive: true });
  for (const name of ['pointerup', 'pointercancel']) win.addEventListener(name, event => { if (event.pointerId === id) release(); });
  pad.addEventListener('lostpointercapture', event => { if (event.pointerId === id) release(); }); pad.addEventListener('contextmenu', event => event.preventDefault());
  return stick;
}

/** A button that answers to any finger at once. Browsers send no click for a second finger while the first is on the joystick. */
export function pressable(button, act) {
  button?.addEventListener('pointerdown', event => { if (event.button) return; event.preventDefault(); act(event); });
  button?.addEventListener('click', event => { if (!event.detail) act(event); });                                                      // Enter, Space and screen readers
  button?.addEventListener('contextmenu', event => event.preventDefault());
}
