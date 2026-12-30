// What a visitor can do, and which keys do it. Keys are named by where they sit on the board (`event.code`), so W, A, S and D
// are the same four fingers on every layout.

/** `reel` stands before `jump`: both live on Space, and whoever has a rod or a skewer in hand is asked first. */
export const ACTIONS = {
  forward: { name: 'Walk forward', keys: ['KeyW', 'ArrowUp'] },
  back: { name: 'Walk back', keys: ['KeyS', 'ArrowDown'] },
  left: { name: 'Walk left', keys: ['KeyA', 'ArrowLeft'] },
  right: { name: 'Walk right', keys: ['KeyD', 'ArrowRight'] },
  run: { name: 'Run', keys: ['ShiftLeft', 'ShiftRight'] },
  reel: { name: 'Fish and cook', keys: ['Space'] },
  rodOne: { name: 'First rod', keys: ['Digit1'] },
  rodTwo: { name: 'Second rod', keys: ['Digit2'] },
  jump: { name: 'Jump', keys: ['Space'] },
  interact: { name: 'Do what is close by', keys: ['KeyF'] },
  talk: { name: 'Talk to everybody here', keys: ['KeyT'] },
  lookLeft: { name: 'Look left', keys: ['KeyQ', 'KeyJ'] },
  lookRight: { name: 'Look right', keys: ['KeyE', 'KeyL'] },
  lookUp: { name: 'Look up', keys: ['KeyI'] },
  lookDown: { name: 'Look down', keys: ['KeyK'] },
  zoomIn: { name: 'Closer', keys: ['Equal', 'NumpadAdd'] },
  zoomOut: { name: 'Farther', keys: ['Minus', 'NumpadSubtract'] },
  freeLook: { name: 'Free look on or off', keys: ['KeyC'] },
  photo: { name: 'Photo mode', keys: ['KeyP'] },
};
/** Held for as long as they are wanted; everything else happens once per press. */
export const MOVES = { forward: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };
export const HELD = new Set([...Object.keys(MOVES), 'run', 'lookLeft', 'lookRight', 'lookUp', 'lookDown', 'zoomIn', 'zoomOut']);
export const SLOTS = 2;

/** Escape always leaves; the others belong to the browser or the system, which would act on them as well (Ctrl+W closes the page). */
const TAKEN = /^(Escape|Tab|Enter|NumpadEnter|F\d+|Meta.*|OS.*|Control.*|Alt.*|ContextMenu|CapsLock|Unidentified|)$/;
export const bindable = code => !TAKEN.test(code);
export const isModifier = code => /^(Shift|Control|Alt|Meta|OS|Fn|CapsLock)/.test(code);
/** Two actions on one key are fine only when they never happen at the same time. */
export const share = (a, b) => a === b || [a, b].sort().join() === 'jump,reel';

/** Some keyboards on phones, and very old browsers, send only the letter. */
const LETTERS = { ' ': 'Space', '=': 'Equal', '+': 'Equal', '-': 'Minus', Shift: 'ShiftLeft', Control: 'ControlLeft', Alt: 'AltLeft', Meta: 'MetaLeft' };
export function codeOf({ code, key = '' }) {
  if (code && code !== 'Unidentified') return code;
  return LETTERS[key] ?? (/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key);
}

const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', Equal: '+', Minus: '−', Backquote: '`', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', NumpadAdd: 'Num +', NumpadSubtract: 'Num −' };
let layout = null;
/** What is printed on the key in front of this visitor, where the browser can tell: Z, not W, on a French board. */
export async function learnLayout(nav = navigator) { try { layout = await nav.keyboard?.getLayoutMap?.() ?? null; } catch { /* the names of an English board will do */ } }
export function keyName(code) {
  if (!code) return ''; const printed = /^Key/.test(code) && layout?.get(code); if (printed) return printed.toUpperCase();
  return NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2');
}
