// How the controls feel, kept on this device. Whatever is read back is checked first: a stored number out of range or a key
// that no longer exists must never leave somebody unable to walk.
import { ACTIONS, SLOTS, bindable, share } from './bindings.js';

const KEEP = 'safe-place-controls';
/**
 * `look`: 'drag' – the pointer turns the camera only with a button held; 'walk' – also without one, for as long as a walking
 * key is down; 'free' – always while on foot, with the pointer captured. The three sensitivities are factors, `smoothing`
 * goes from none to a long glide, and `deadzone` is the part of a gamepad stick's way that counts as rest.
 * `hinted`: the word about touchpads that fall silent has been said once.
 */
export const DEFAULTS = { look: 'walk', pointer: 1, touch: 1, turn: 1, smoothing: .3, deadzone: .15, invert: false, hinted: false };
export const LOOKS = ['drag', 'walk', 'free'], LIMITS = { pointer: [.2, 3], touch: [.2, 3], turn: [.2, 3], smoothing: [0, 1], deadzone: [.02, .5] };
const usual = () => Object.fromEntries(Object.entries(ACTIONS).map(([action, { keys }]) => [action, [...keys]]));

export function checked(raw) {
  const values = { ...DEFAULTS }, keys = usual(); if (!raw || typeof raw !== 'object') return { values, keys };
  if (LOOKS.includes(raw.look)) values.look = raw.look; for (const name of ['invert', 'hinted']) if (typeof raw[name] === 'boolean') values[name] = raw[name];
  for (const [name, [least, most]] of Object.entries(LIMITS)) if (Number.isFinite(raw[name])) values[name] = Math.min(most, Math.max(least, raw[name]));
  for (const action of Object.keys(ACTIONS)) if (Array.isArray(raw.keys?.[action])) keys[action] = raw.keys[action].filter(code => typeof code === 'string' && bindable(code)).slice(0, SLOTS);
  return { values, keys };
}

/** `store` is localStorage, or anything like it; without one, settings last as long as the visit. */
export function makeSettings(store = null) {
  let raw = null; try { raw = JSON.parse(store?.getItem(KEEP) ?? 'null'); } catch { /* a private window, or something unreadable */ }
  let { values, keys } = checked(raw), map; const heard = new Set();
  const redraw = () => { map = new Map(); for (const [action, codes] of Object.entries(keys)) for (const code of codes) map.set(code, [...map.get(code) ?? [], action]); };
  function changed(name) { redraw(); try { store?.setItem(KEEP, JSON.stringify({ ...values, keys })); } catch { /* nothing is kept then */ } for (const fn of heard) fn(name); }
  redraw(); const NONE = [];
  const settings = {
    /** The actions behind a key, in the order they are asked. */
    actions: code => map.get(code) ?? NONE, keys: action => keys[action] ?? NONE,
    set(name, value) { const next = checked({ ...values, keys, [name]: value }).values[name]; if (next === undefined || next === values[name]) return; values[name] = next; changed(name); },
    /** Put `code` in one of the two places of an action. Returns the action that had to give the key up, if any. */
    bind(action, slot, code) {
      if (!ACTIONS[action] || slot >= SLOTS || code && !bindable(code)) return null; let lost = null;
      if (code) for (const other of Object.keys(keys)) if (!share(action, other) && keys[other].includes(code)) { keys[other] = keys[other].filter(c => c !== code); lost = other; }
      const next = keys[action].filter((c, i) => c !== code && i !== slot); if (code) next.splice(slot, 0, code); keys[action] = next; changed('keys'); return lost;
    },
    reset() { ({ values, keys } = checked(null)); changed('all'); },
    onChange(fn) { heard.add(fn); return () => heard.delete(fn); },
  };
  for (const name of Object.keys(DEFAULTS)) Object.defineProperty(settings, name, { enumerable: true, get: () => values[name] });
  return settings;
}
