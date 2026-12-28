// What stands close enough to do something with: a neighbour, a bench, the fire, the water. One key, one button of a gamepad
// or one button on the screen does it, so nobody has to stop, or aim, or take a finger off the joystick.
import { keyName } from './input/bindings.js';
import { pressable } from './input/stick.js';

/** `at()` is where the visitor stands, or null while they are busy; each offer answers { far, words, act } or null, and the nearest is made. */
export function makeNearby({ input, at, offers }) {
  const button = document.getElementById('act-button'), jump = document.getElementById('jump-button'), cap = button.querySelector('kbd'), words = button.querySelector('span'); let due = 0, offer = null;
  const ask = () => { const p = at(); offer = p && offers.map(find => find(p)).filter(Boolean).sort((a, b) => a.far - b.far)[0] || null; };
  function show() {
    button.hidden = !offer; if (!offer) return; const key = input.device === 'gamepad' ? 'X' : input.device === 'touch' ? '' : keyName(input.settings.keys('interact')[0]);
    if (words.textContent !== offer.words) words.textContent = offer.words; if (cap.textContent !== key) { cap.textContent = key; cap.hidden = !key; }
  }
  input.when('interact', down => { if (!down) return false; ask(); const now = offer; if (!now) return false; offer = null; due = 0; show(); now.act(); return true; });
  pressable(button, () => input.press('interact')); pressable(jump, () => input.press('jump'));
  return { get offer() { return offer; }, update(dt) { if ((due -= dt) > 0) return; due = .15; ask(); show(); } };
}
