// Mouse, touchpad, pen and fingers on the scene. Each pointer keeps a state of its own, and none of them knows anything about
// keys: a finger on the joystick, a held W and a drag never wait for one another.
//
// The listeners only add up what happened. What it means – turning, zooming, picking what lies under a tap – is worked out
// once per frame (`take`), so a mouse that reports a thousand times a second costs no more than one that reports sixty.
import { makeLock } from './lock.js';
import { notched } from './touchpad.js';

const TAP = 7, QUICK = 350, EDGE = 26, GLIDE = 420;             // pixels a tap may wander; ms a click may last while captured; the rim that keeps turning, and how fast

/**
 * `ask`: onFoot() – is somebody walking about; striding() – is a walking key down; pans() – may a drag slide the picture.
 * `heard(event, moved)` sees every pointer event on the page; `pressed(event)` is told at once when the scene is touched.
 */
export function watchPointers({ canvas, win, doc, settings, ask, heard = () => {}, pressed = () => {}, locked = () => {} }) {
  const down = new Map(), look = { x: 0, y: 0 }, slide = { x: 0, y: 0 }, hover = { x: 0, y: 0, over: false, moved: false }; let at = null, wheel = null, pinch = null, gap = 0, taps = [], first = false, steering = false;
  const lock = makeLock({ canvas, doc, changed(on, refused) { at = null; first = on; if (on) down.clear(); locked(on, refused); } });
  const fingers = () => [...down.values()].filter(p => p.touch).slice(0, 2), feel = p => p.touch ? settings.touch : settings.pointer;
  const apart = ([a, b]) => Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), between = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const centre = () => ({ x: win.innerWidth / 2, y: win.innerHeight / 2 });

  canvas.addEventListener('pointerdown', event => {
    const { pointerId: id, clientX: x, clientY: y } = event, touch = event.pointerType === 'touch'; try { canvas.setPointerCapture?.(id); } catch { /* a made-up pointer, or one that has gone */ }
    const p = { x, y, from: { x, y }, far: 0, touch, type: event.pointerType || 'mouse', button: event.button ?? 0, at: event.timeStamp, paired: false, pans: ask.pans() && (event.button === 2 || event.ctrlKey || event.metaKey || event.shiftKey) };
    down.set(id, p); const two = fingers(); if (touch && two.length === 2 && two.includes(p)) { for (const f of two) f.paired = true; gap = apart(two); pinch = { ...between(two), grow: 1, fresh: true }; } pressed(event);
  });
  win.addEventListener('pointermove', event => {
    const p = down.get(event.pointerId), { clientX: x, clientY: y } = event; heard(event, true); if (lock.on) return;                 // captured: mousemove below tells more
    if (!p) return hovering(event);
    if (!p.touch && event.buttons === 0) { lift(event, true); return; }                                                               // the button came up where the page could not see it
    const dx = x - p.x, dy = y - p.y, two = p.touch ? fingers() : []; const before = two.length === 2 ? between(two) : null; p.x = x; p.y = y; p.far = Math.max(p.far, Math.hypot(x - p.from.x, y - p.from.y)); at = p.touch ? at : { x, y };
    if (before) { if (!two.includes(p)) return; const now = apart(two), mid = between(two); pinch ??= { ...mid, grow: 1, fresh: false }; pinch.grow *= now / gap; gap = now; if (ask.pans()) { slide.x += mid.x - before.x; slide.y += mid.y - before.y; } return; }
    const to = p.pans ? slide : look, k = p.pans ? 1 : feel(p); to.x += dx * k; to.y += dy * k;
  }, { passive: true });
  /** No button down: the camera turns if whoever is walking has asked for that. */
  function hovering(event) {
    const { clientX: x, clientY: y } = event, last = at, mouse = (event.pointerType || 'mouse') === 'mouse'; if (!mouse) return; at = { x, y }; hover.over = event.target === canvas; hover.x = x; hover.y = y; hover.moved = true;
    // Somebody who walks steers wherever the pointer lies: it still rests on the Walk button they have just clicked.
    steering = (hover.over || ask.striding()) && !event.buttons && roams(); if (!last || !steering) return; look.x += (x - last.x) * settings.pointer; look.y += (y - last.y) * settings.pointer;
  }
  const freely = () => settings.look === 'free' && ask.onFoot() && !lock.on && lock.refused, roams = () => settings.look !== 'drag' && ask.striding() || freely();
  // Only this event is sure to carry the movement of a captured pointer in every browser.
  doc.addEventListener('mousemove', event => {
    if (!lock.on) return; const { movementX: x = 0, movementY: y = 0 } = event, far = Math.hypot(x, y); if (first) { first = false; return; }
    if (far > Math.max(400, win.innerWidth * .6)) return;                                                                              // some systems report a leap across the screen now and then
    look.x += x * settings.pointer; look.y += y * settings.pointer; for (const p of down.values()) p.far += far; hover.moved = true;
  }, { passive: true });

  function lift(event, lost = false) {
    const p = down.get(event.pointerId); if (!p) return; down.delete(event.pointerId); const two = fingers(); if (two.length === 2) gap = apart(two); if (lost || p.paired || p.button) return;
    if (lock.on) { const long = event.timeStamp - p.at; if (long < QUICK && p.far < TAP * 4) taps.push({ ...centre(), ms: long, type: 'mouse' }); return; }
    if (Math.max(p.far, Math.hypot(event.clientX - p.from.x, event.clientY - p.from.y)) > TAP) return;
    // A click that asks for the pointer does nothing else, as long as there is hope of getting it.
    if (!p.touch && settings.look === 'free' && ask.onFoot() && !lock.hopeless) { const again = lock.refused; lock.ask(); if (!again) return; }
    taps.push({ x: event.clientX, y: event.clientY, ms: event.timeStamp - p.at, type: p.type });
  }
  win.addEventListener('pointerup', event => { heard(event, false); lift(event); });
  win.addEventListener('pointercancel', event => lift(event, true)); canvas.addEventListener('lostpointercapture', event => lift(event, true));
  doc.addEventListener('pointerout', event => { if (!event.relatedTarget && (event.pointerType || 'mouse') === 'mouse') { at = null; hover.over = false; hover.moved = true; } });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  /** A list under the pointer keeps its wheel. */
  const scrolls = e => { for (; e?.parentElement; e = e.parentElement) if ((e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) && /auto|scroll/.test(win.getComputedStyle(e).overflow)) return true; return false; };
  // Up and down brings things closer. Two fingers sideways on a touchpad turn whoever is on foot.
  win.addEventListener('wheel', event => {
    if (event.target !== canvas && (!ask.striding() || scrolls(event.target))) return; event.preventDefault(); heard(event, false);
    let { deltaX: x = 0, deltaY: y = 0 } = event; const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 400 : 1; if (event.shiftKey && !y && notched(event)) { y = x; x = 0; }       // Shift, for running, lays a mouse wheel on its side
    if (Math.abs(x) > Math.abs(y) && ask.onFoot()) { look.x -= x * unit * settings.pointer; return; }
    const step = y * unit * (event.ctrlKey ? 5 : 1), here = lock.on ? centre() : { x: event.clientX, y: event.clientY };
    wheel = { ...here, step: (wheel?.step ?? 0) + Math.min(.7, Math.max(-.7, -step * .0024)) };
  }, { passive: false });
  if (canvas.style) canvas.style.touchAction = 'none';

  return {
    lock, hover, get down() { return down.size; }, get pinching() { return fingers().length === 2; },
    release() { down.clear(); at = null; steering = false; wheel = pinch = null; taps = []; gap = 0; look.x = look.y = slide.x = slide.y = 0; },
    /** Everything since the last frame, in pixels, and a clean sheet. */
    take(dt) {
      // Without the capture the pointer stops at the rim of the window; the view does not have to. Only a pointer that was
      // steered there counts, not one that has been lying there all along.
      if (!roams() || lock.on) steering = false;
      if (at && hover.over && steering && !down.size) { const w = win.innerWidth, h = win.innerHeight, push = (p, far) => p < EDGE ? p / EDGE - 1 : p > far - EDGE ? 1 - (far - p) / EDGE : 0; look.x += push(at.x, w) * GLIDE * dt * settings.pointer; look.y += push(at.y, h) * GLIDE * .5 * dt * settings.pointer; }
      const now = { x: look.x, y: look.y, slide: slide.x || slide.y ? { ...slide } : null, wheel, pinch, taps }; look.x = look.y = slide.x = slide.y = 0; wheel = pinch = null; if (taps.length) taps = []; return now;
    },
  };
}
