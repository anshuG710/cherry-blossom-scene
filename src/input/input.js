// One place for everything a visitor does with their hands. Keyboard, mouse, touchpad, fingers and gamepads each keep a state
// of their own (keyboard.js, pointers.js, stick.js, gamepad.js); once per frame `update` adds them up into what the rest of the
// valley asks for: where to walk, how far to turn, what was tapped, what was pressed. Nobody else listens to the page for that.
//
//   input.move            x to the right, y ahead, together at most 1, and `far`, their length; `input.run`
//   input.look            how far to turn in this frame, in radians, whoever asked for it
//   input.when(name, fn)  presses, taps, zooming. Handlers are asked in order of `rank`; the first to return true has it
import { HELD, MOVES } from './bindings.js';
import { makeSettings } from './settings.js';
import { watchKeyboard } from './keyboard.js';
import { watchPointers } from './pointers.js';
import { watchStick } from './stick.js';
import { watchGamepads } from './gamepad.js';
import { watchTouchpad } from './touchpad.js';

const DRAG = Math.PI * 2 * .45;                                 // a drag from the top of the window to the bottom turns this far
const KEYS = { yaw: 2.0, pitch: 1.1 }, STICK = { yaw: 2.9, pitch: 1.7 }, ZOOM = 1.7;   // radians a second at most; how fast held keys and triggers bring things closer
const WRITING = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]';

export function makeInput({ canvas, win = window, doc = document, nav = globalThis.navigator, settings = makeSettings(), joystick = null, knob = null }) {
  const handlers = new Map(), takers = new Map(), move = { x: 0, y: 0, far: 0 }, look = { yaw: 0, pitch: 0, slide: null }; let run = false, hushed = false, shown = false, device = win.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keys', onFoot = false;

  // ── Who hears of what ──
  const NONE = [];
  function when(name, fn, rank = 0) { const list = [...handlers.get(name) ?? NONE, { fn, rank }].sort((a, b) => b.rank - a.rank); handlers.set(name, list); return () => handlers.set(name, handlers.get(name).filter(h => h.fn !== fn)); }
  /** Ask one after the other; whoever returns true has it. */
  function tell(name, ...what) { for (const { fn } of handlers.get(name) ?? NONE) if (fn(...what) === true) return fn; return null; }
  /** A press goes to whoever wants it, and its release to the same one, whatever has changed in between. */
  function fire(action, down, detail) {
    const key = `${detail.source}/${action}`; if (!down) { const fn = takers.get(key); takers.delete(key); fn?.(false, detail); return !!fn; }
    if (detail.source !== 'button') device = String(detail.source).startsWith('pad') ? 'gamepad' : 'keys'; if (HELD.has(action)) { if (MOVES[action] && !detail.repeat) hushed = false; return !MOVES[action] || api.available; }
    const fn = tell(action, true, detail); if (fn) takers.set(key, fn); return !!fn;
  }

  // ── Who the keyboard belongs to ──
  /** Somebody writes, chooses from a list, or has a dialog in front of them. */
  const typing = () => !!doc.activeElement?.matches?.(WRITING) || !!doc.querySelector?.('dialog[open]');
  // Buttons and sliders keep their keys for people who go from one to the next by keyboard. A slider or a button that was only
  // clicked does not: the visitor is back in the valley. Browsers show the focus ring for the former, but only at first.
  doc.addEventListener('focusin', event => { shown = !!event.target?.matches?.(':focus-visible'); }); win.addEventListener('pointerdown', event => { shown = false; device = event.pointerType === 'touch' ? 'touch' : 'keys'; }, { capture: true });
  function free(code) {
    if (typing()) return false; const at = doc.activeElement; if (!shown || !at?.matches || at === doc.body || at === canvas) return true;
    if (code === 'Space') return at.dataset?.play !== undefined || !at.matches('button,a,summary,input,[role=button],[role=switch]');
    return !(code.startsWith('Arrow') && at.matches('input[type=range],input[type=radio]'));
  }

  const touchpad = watchTouchpad({ playing: () => onFoot, suspect: () => tell('silent') });
  const keyboard = watchKeyboard({ win, settings, free, fire, heard: (code, down, at) => touchpad.key(code, down, at) }), striding = () => Object.keys(MOVES).some(keyboard.on);
  const pointers = watchPointers({
    canvas, win, doc, settings, ask: { onFoot: () => onFoot && api.capture(), striding: () => onFoot && !hushed && striding(), pans: () => api.pans() },
    heard(event, moved) { keyboard.agree(event); if (event.type === 'wheel') touchpad.wheel(event); else if (moved && (event.pointerType || 'mouse') === 'mouse') touchpad.move(event.timeStamp); },
    pressed(event) { tell('press', event); },
    locked(on, refused) { doc.body?.classList?.toggle('captured', on); tell('captured', on, refused); },
  });
  const stick = watchStick({ pad: joystick, knob, win, taken() { hushed = false; if (doc.activeElement?.matches?.(WRITING)) doc.activeElement.blur(); } });
  const pads = watchGamepads({ win, nav, doc, settings, fire });

  /** Nothing is held any more. Another window came to the front, or the page is gone from sight. */
  function release() { keyboard.release(); pointers.release(); stick.release(); touchpad.release(); tell('release'); }
  win.addEventListener('blur', release); doc.addEventListener('visibilitychange', () => { if (doc.hidden) { release(); pads.release(); } });

  // ── Free look: with the pointer captured where the browser allows it ──
  let usual = settings.look === 'free' ? 'walk' : settings.look;
  function freeLook(on = settings.look !== 'free') { if (!on && settings.look !== 'free') return; if (settings.look !== 'free') usual = settings.look; settings.set('look', on ? 'free' : usual); if (on) { if (onFoot) pointers.lock.ask(); } else pointers.lock.leave(); }
  when('freeLook', down => { if (!down || !onFoot && settings.look !== 'free') return false; freeLook(); return true; });

  const clip = v => Math.min(1, Math.max(-1, v)), pull = (more, less) => Number(keyboard.on(more)) - Number(keyboard.on(less));
  function update(dt) {
    const writing = typing(); if (writing && keyboard.size) keyboard.release(); if (pointers.lock.on && (!onFoot || writing || !api.capture())) pointers.lock.leave();
    const pad = pads.poll(dt, !writing && !doc.hidden && (doc.hasFocus?.() ?? true)); if (pad.active) device = 'gamepad';
    // Where to: every device has its say, and all of them together are no faster than one.
    let x = pull('right', 'left'), y = pull('forward', 'back'); { const far = Math.hypot(x, y); if (far > 1) { x /= far; y /= far; } } x = x + stick.x + pad.move.x; y = y + stick.y + pad.move.y;
    let far = Math.hypot(x, y); if (far > 1) { x /= far; y /= far; far = 1; } if (far < 1e-4) { hushed = false; x = y = far = 0; }
    if (hushed) x = y = far = 0; move.x = x; move.y = y; move.far = far; run = keyboard.on('run') || stick.run || pad.run;
    // How far to turn: pixels turn as far as they are long, keys and sticks as long as they are held.
    const seen = pointers.take(dt), k = DRAG / Math.max(1, win.innerHeight), up = settings.invert ? -1 : 1, turn = settings.turn * dt; look.slide = seen.slide;
    look.yaw = -seen.x * k - turn * (pull('lookRight', 'lookLeft') * KEYS.yaw + clip(pad.look.x) * STICK.yaw); look.pitch = -seen.y * k * up + turn * (pull('lookUp', 'lookDown') * KEYS.pitch - clip(pad.look.y) * STICK.pitch * up);
    if (seen.pinch) tell('pinch', seen.pinch); if (seen.wheel) tell('zoom', seen.wheel);
    const closer = pull('zoomIn', 'zoomOut') + pad.zoom; if (closer) tell('zoom', { x: win.innerWidth / 2, y: win.innerHeight / 2, step: closer * ZOOM * dt });
    keyboard.swept(); for (const tap of seen.taps) tell('tap', tap);
  }

  const api = {
    settings, move, look, when, update, release, typing, freeLook, touchpad, keyboard, hover: pointers.hover, lock: pointers.lock, stick,
    get run() { return run; }, get device() { return device; }, get gamepad() { return pads.name; }, get pinching() { return pointers.pinching; }, get dragging() { return pointers.down > 0; },
    /** Set by whoever owns the place: may walking keys be used at all, may a drag slide the picture, may the pointer be captured. */
    available: false, pans: () => false, capture: () => true,
    get onFoot() { return onFoot; }, set onFoot(on) { onFoot = on; if (!on) pointers.lock.leave(); else if (settings.look === 'free') pointers.lock.ask(); },
    /** Keys that are down already stop counting until they are pressed anew: the visitor has just been sent somewhere, or sat down. */
    hush() { hushed = true; move.x = move.y = move.far = 0; },
    /** A button on the page stands for a key. */
    press(action, at = performance.now()) { fire(action, true, { source: 'button', at }); fire(action, false, { source: 'button', at }); },
  };
  return api;
}
