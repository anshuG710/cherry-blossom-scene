// Many laptops switch the touchpad off while a key is down, so that a palm does not move the pointer in the middle of a word.
// The system does this before the browser hears of anything: no event arrives, and no page can get it back. What a page can
// do is need no held key (two taps on W and the visitor walks on, see input.js), notice the silence, say what it is, and tell
// people where to turn it off (see `advice`).
import { isModifier } from './bindings.js';

const LONG = 600, BEFORE = 300, AFTER = 1100, ENOUGH = 3;       // ms a key was held; how fresh the movement before and after it must be; how much makes a suspicion
const SURE = 1.5, MAYBE = 1;                                    // the pointer fell silent as the key went down; or it only woke up as the key came up

/** Whole notches come from a mouse wheel, not from two fingers. */
export const notched = ({ deltaX = 0, deltaY = 0, deltaMode = 0 }) => { const far = Math.abs(deltaY || deltaX); return !!deltaMode || !(deltaX && deltaY) && far >= 100 && far % 20 === 0; };

/** `playing()`: only walking keys count, not typing. `suspect()` is called once, when the pointer keeps falling silent under held keys. */
export function watchTouchpad({ playing = () => true, suspect = () => {} } = {}) {
  const keys = new Set(); let last = -1e9, hold = null, after = null, strikes = 0, weight = 0, both = false, told = false, mouse = false, trial = null;
  const pad = {
    get works() { return both; }, get strikes() { return strikes; },
    key(code, down, at) {
      if (isModifier(code)) return; const before = keys.size; if (down) keys.add(code); else keys.delete(code);
      if (!before && keys.size) { hold = { at, fresh: at - last < BEFORE, moves: 0, playing: playing() }; after = null; if (trial) trial.from = at; }
      if (before && !keys.size && hold) { if (trial?.from) { trial.held += at - trial.from; trial.from = 0; } if (hold.moves > 3) { both = true; strikes = 0; } else if (hold.playing && hold.moves < 2 && at - hold.at > LONG) { after = at; weight = hold.fresh ? SURE : MAYBE; } hold = null; }
    },
    move(at) {
      if (trial) { if (keys.size && at - trial.from > 150) trial.during++; else if (!keys.size) trial.alone++; }
      if (hold) { if (at - hold.at > 150) hold.moves++; }                                                                              // a moment's grace: what was under way still arrives
      else if (after !== null) { strikes += at - after < AFTER ? weight : 0; after = null; if (strikes >= ENOUGH && !both && !told && !mouse) { told = true; suspect(); } }
      last = at;
    },
    /** A mouse is never switched off by typing. */
    wheel(event) { const { deltaX = 0, deltaY = 0 } = event; if (notched(event)) mouse = true; else if (deltaX || Math.abs(deltaY) % 1 || Math.abs(deltaY) < 40) mouse = false; },
    release() { keys.clear(); hold = after = null; if (trial) trial.from = 0; },
    /** A test somebody runs on purpose: move the pointer, go on moving it and hold a key. `read(now)` gives 'both', 'silent' or null for not yet. */
    trial() { trial = { from: 0, held: 0, during: 0, alone: 0 }; return { get state() { return trial; }, stop() { trial = null; }, read(now) { if (!trial) return null; const held = trial.held + (trial.from ? now - trial.from : 0); return trial.during >= 8 ? 'both' : held > 2000 && trial.alone >= 8 && trial.during < 2 ? 'silent' : null; } }; },
  };
  return pad;
}

export function systemOf(nav = globalThis.navigator) {
  const name = `${nav?.userAgentData?.platform ?? ''} ${nav?.platform ?? ''} ${nav?.userAgent ?? ''}`;
  return /Android|iPhone|iPad/i.test(name) ? 'touch' : /CrOS|Chrome OS/i.test(name) ? 'chromeos' : /Win/i.test(name) ? 'windows' : /Mac/i.test(name) ? 'mac' : /Linux|X11/i.test(name) ? 'linux' : 'other';
}
/** Where each system keeps the switch. Windows: learn.microsoft.com, "Precision touchpad tuning"; Linux: libinput, "Disable-while-typing". */
export const advice = {
  windows: ['Open Windows Settings › Bluetooth & devices › Touchpad › Taps and set Touchpad sensitivity to “Most sensitive”. Then Windows no longer pauses the touchpad after key presses.', 'No such choice there? The maker of the laptop may have an app of its own: look for “PalmCheck” or “disable touchpad while typing”.'],
  linux: ['Turn off “Disable while typing” in the touchpad settings (KDE: System Settings › Touchpad).', 'On GNOME this command does it: gsettings set org.gnome.desktop.peripherals.touchpad disable-while-typing false'],
  mac: ['macOS leaves out touches it takes for a resting palm. Keep the palm off the trackpad and turn with one finger.'],
  chromeos: ['ChromeOS leaves out touches it takes for a resting palm. Keep the palm off the touchpad and turn with one finger.'],
  other: ['Look for “disable touchpad while typing” or “palm rejection” in the touchpad settings of your system.'],
};
