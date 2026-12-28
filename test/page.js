// A page made of nothing but event targets, for driving the real input modules without a browser.
import { makeInput } from '../src/input/input.js';
import { makeSettings } from '../src/input/settings.js';

export function makePage({ settings = makeSettings(), lock = null, width = 1000, height = 800 } = {}) {
  const win = Object.assign(new EventTarget(), { innerWidth: width, innerHeight: height }), doc = Object.assign(new EventTarget(), { hidden: false, focused: true, dialog: null, pointerLockElement: null, hasFocus: () => doc.focused, querySelector: () => doc.dialog, body: { classList: { toggle() {} } } }); doc.activeElement = doc.body;
  const element = (tag, more = {}) => Object.assign(new EventTarget(), { style: {}, dataset: {}, matches: list => list.split(',').some(one => one.trim() === tag || one === ':focus-visible' && more.ring), blur() { doc.activeElement = doc.body; }, getBoundingClientRect: () => ({ left: 0, top: 600, width: 100, height: 100 }), ...more });
  const canvas = element('canvas'), pad = element('div'), knob = { style: {} }, pads = [], nav = { getGamepads: () => pads }; let now = 1000;
  if (lock) { canvas.requestPointerLock = () => lock(doc, canvas); doc.exitPointerLock = () => { doc.pointerLockElement = null; doc.dispatchEvent(new Event('pointerlockchange')); }; }
  const input = makeInput({ canvas, win, doc, nav, settings, joystick: pad, knob });
  /** Sent the way a browser does it: first to where it happened, then up to the window. */
  function send(target, type, values = {}) {
    let stopped = false; for (const at of new Set([target, doc, win])) { const event = Object.assign(new Event(type, { cancelable: true })); for (const [k, v] of Object.entries({ timeStamp: now, target, preventDefault() { stopped = true; }, ...values })) Object.defineProperty(event, k, { value: v }); at.dispatchEvent(event); } return stopped;
  }
  const pointer = (type, x, y, more = {}) => send(more.on ?? canvas, `pointer${type}`, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 0, shiftKey: false, clientX: x, clientY: y, ...more }), key = (type, code, more = {}) => send(win, `key${type}`, { code, key: '', repeat: false, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...more });
  return {
    input, settings, win, doc, canvas, pad, pads, element, send, pointer, key, wait: ms => { now += ms; }, get now() { return now; },
    down: (code, more) => key('down', code, more), up: (code, more) => key('up', code, more), finger: (type, id, x, y, on) => pointer(type, x, y, { pointerId: id, pointerType: 'touch', buttons: type === 'up' ? 0 : 1, on }),
    focus(at, ring = false) { doc.activeElement = at ?? doc.body; if (at) { at.ring = ring; const event = new Event('focusin'); Object.defineProperty(event, 'target', { value: { ...at, matches: list => ring && list === ':focus-visible' } }); doc.dispatchEvent(event); } },
    /** Frames of `dt` seconds. Returns how far the view was turned in them. */
    run(seconds, dt = 1 / 60, each = () => {}) { let yaw = 0, pitch = 0; for (let i = Math.round(seconds / dt); i > 0; i--) { now += dt * 1000; each(); input.update(dt); yaw += input.look.yaw; pitch += input.look.pitch; } return { yaw, pitch }; },
  };
}
