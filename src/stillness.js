// Whoever lets go of everything and only looks gets the valley to themselves: after a while the buttons fade, and the eye rises and sinks a hand's breadth,
// four seconds in and six out. That is the slow breath people settle into when they are at rest, about six a minute. Any touch brings all of it back.
const AFTER = 20, IN = 4, OUT = 6, BUSY = 'dialog[open],.feature-card:not([hidden],dialog,#music-card),.dock [aria-expanded="true"]';   // the player may fade: the song goes on
const swell = x => .5 - .5 * Math.cos(Math.PI * x);
/** How full the breath is, 0 to 1, `t` seconds after it began. */
export function breath(t) { const at = t % (IN + OUT); return at < IN ? swell(at / IN) : swell(1 - (at - IN) / OUT); }
/** `busy()`: is there something going on that hands or eyes need the buttons for? `calm()`: should the picture itself keep still? */
export function makeStillness({ busy = () => false, calm = () => false, root = document }) {
  const body = root.body; let quiet = 0, held = 0, depth = 0, moved = false; const home = { x: 0, y: 0, z: 0 };
  const wake = () => { quiet = 0; if (held) { held = 0; body.classList.remove('still'); } };
  for (const name of ['pointerdown', 'wheel', 'keydown', 'touchstart', 'focusin']) root.addEventListener(name, wake, { capture: true, passive: true });
  // A browser reports a move as well when a button goes away under a pointer that rests: only a pointer that is elsewhere has moved.
  let x = null, y = null; root.addEventListener('pointermove', e => { if (e.screenX === x && e.screenY === y) return; x = e.screenX; y = e.screenY; wake(); }, { capture: true, passive: true });
  return {
    wake, get on() { return held > 0; }, get depth() { return depth; },
    update(dt) {
      if (busy()) wake(); else if ((quiet += dt) > AFTER && !held) { if (root.querySelector(BUSY) || root.activeElement?.matches?.('input:not([type=range]),textarea,select')) quiet = AFTER - 2; else { held = 1e-3; body.classList.add('still'); } }
      if (held) held += dt; depth += ((held ? 1 : 0) - depth) * (1 - Math.exp(-dt * (held ? .35 : 1.6)));
    },
    /** Right before a picture is drawn, and right after: nothing else in the valley ever learns that the eye moved. */
    lean(camera, target) {
      moved = !calm() && depth > .004; if (!moved) return; const p = camera.position, far = Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z) || 1, full = breath(Math.max(0, quiet - AFTER)) * depth, near = Math.min(.16, far * .008) * full / far;
      home.x = p.x; home.y = p.y; home.z = p.z; p.x += (target.x - p.x) * near; p.z += (target.z - p.z) * near; p.y += Math.min(.07, .010 + far * .0035) * full; camera.updateMatrixWorld();
    },
    back(camera) { if (!moved) return; moved = false; camera.position.set(home.x, home.y, home.z); camera.updateMatrixWorld(); },
  };
}
