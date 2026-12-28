// Game controllers. Browsers send no events for sticks and buttons: they are read once a frame, and what changed since the
// last frame becomes the same presses and releases a key would make.
export const LAYOUT = { 0: ['reel', 'jump'], 1: ['cancel'], 2: ['interact'], 3: ['other'], 8: ['photo'], 9: ['walk'] }, RUNS = [4, 5], SPRINT = 10, CROSS = { 12: [0, 1], 13: [0, -1], 14: [-1, 0], 15: [1, 0] };
const FULL = .95;                                              // worn sticks no longer reach the rim

/** Nothing until `dead`, everything at the rim, evenly in between and the same in all directions. `bend` > 1 makes small movements finer. */
export function shape(x, y, dead, bend = 1) {
  const far = Math.hypot(x, y); if (!(far > dead)) return { x: 0, y: 0 }; const out = Math.min(1, (far - dead) / Math.max(.05, FULL - dead)) ** bend / far; return { x: x * out, y: y * out };
}

export function watchGamepads({ win, nav, doc, settings, fire }) {
  const pressed = new Map(), state = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, zoom: 0, run: false, name: '', active: false, poll, release }; let known = 0, wait = 0, sprint = false;
  win.addEventListener('gamepadconnected', () => { known = 1; wait = 0; }); win.addEventListener('gamepaddisconnected', () => { wait = 0; });
  const down = b => typeof b === 'object' ? b.pressed || b.value > .5 : b > .5, value = b => typeof b === 'object' ? b.value : b ?? 0;
  function lift(key, at) { const actions = pressed.get(key); pressed.delete(key); for (const action of actions) fire(action, false, { source: key, at }); }
  function release() { for (const key of [...pressed.keys()]) lift(key, performance.now()); sprint = false; rest(); }
  function rest() { state.move.x = state.move.y = state.look.x = state.look.y = state.zoom = 0; state.run = state.active = false; }
  /** `allowed`: this window is the one being played. */
  function poll(dt, allowed = true) {
    if (!nav?.getGamepads || !known && (wait -= dt) > 0) return state; wait = 1;                                                        // nobody plugged in: look only once a second
    let pads; try { pads = [...nav.getGamepads()].filter(p => p?.connected !== false && p); } catch { pads = []; } known = pads.length; if (!known || !allowed) { if (state.active || pressed.size) release(); state.name = pads[0]?.id ?? ''; return state; }
    rest(); state.name = pads[0].id; const seen = new Set(), at = performance.now();
    for (const p of pads) {
      const [lx = 0, ly = 0, rx = 0, ry = 0] = p.axes, usual = p.mapping === 'standard', dead = settings.deadzone, move = shape(lx, ly, dead), look = shape(rx, ry, dead, 1.6); state.move.x += move.x; state.move.y -= move.y; state.look.x += look.x; state.look.y += look.y;
      p.buttons.forEach((b, i) => {
        const on = down(b), key = `pad${p.index}:${i}`;
        if (usual && CROSS[i]) { if (on) { state.move.x += CROSS[i][0]; state.move.y += CROSS[i][1]; } return; } if (usual && (i === 6 || i === 7)) { const v = value(b); if (v > .08) state.zoom += i === 7 ? v : -v; return; }
        if (usual && RUNS.includes(i)) { state.run ||= on; return; } if (usual && i === SPRINT) { if (on) sprint = true; return; }
        const actions = LAYOUT[i]; if (!actions || !usual && i > 3) return; if (!on) return; seen.add(key); if (pressed.has(key)) return; pressed.set(key, actions); for (const action of actions) if (fire(action, true, { source: key, at })) break;
      });
    }
    for (const key of [...pressed.keys()]) if (!seen.has(key)) lift(key, at);
    const far = Math.hypot(state.move.x, state.move.y); if (far > 1) { state.move.x /= far; state.move.y /= far; } if (!far) sprint = false; state.run ||= sprint; state.active = far > 0 || state.look.x !== 0 || state.look.y !== 0 || state.zoom !== 0 || seen.size > 0;
    return state;
  }
  return state;
}
