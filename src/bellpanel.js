import { RINGING, timetable, nextToll, signals } from './village/hourbell.js';

// The hour bell's corner of the Tune panel: when it rings, how loudly, and that it keeps still at night. What is chosen is
// remembered on this device. The timetable itself belongs to the village (`world.bell`), which lives by it.
const KEY = 'safe-place-bell', $ = id => document.getElementById(id), clock = h => `${Math.floor(h)}:00`;

/** Whatever was chosen the last time, put into the village's timetable. Safe to call where nothing can be stored. */
export function recallBell(world, storage = globalThis.localStorage) {
  try { Object.assign(world.bell, timetable(JSON.parse(storage.getItem(KEY) || 'null'), RINGING)); } catch { /* a private window, or nonsense: the usual hours */ }
}

/** `ringer` strikes the hour when asked; `visit()` takes the camera up to the tower; `wake()` lets sound begin. */
export function makeBellPanel({ world, ringer, ambience, visit, keep = true }) {
  const modes = [...document.querySelectorAll('[data-ring]')], b = world.bell, line = $('bell-next');
  const rows = { first: clock, last: clock, gap: v => `${v} s`, volume: v => v ? `${Math.round(v * 100)}%` : 'Silent' };
  /** In words: which bell comes next, or why none does. */
  function coming() {
    if (b.ring === 'off') return 'The bell is resting'; if (ringer.toll) return `Ringing ${ringer.toll.strikes === 1 ? 'one stroke' : `${ringer.toll.strikes} strokes`}`;
    if (world.hold !== null) return 'Rings again once time flows';
    const next = nextToll(world.now.hour, b); return next ? `Next at ${clock(next.hour)}, ${next.strikes} ${next.strikes === 1 ? 'stroke' : 'strokes'}` : '';
  }
  function show() {
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.ring === b.ring)); $('bell-quiet').setAttribute('aria-checked', String(b.quiet));
    for (const [name, words] of Object.entries(rows)) { const input = $(`bell-${name}`); input.value = b[name]; input.disabled = b.ring === 'off' || !b.quiet && (name === 'first' || name === 'last'); input.closest('label').classList.toggle('resting', input.disabled); $(`bell-${name}-value`).value = words(b[name]); input.style.setProperty('--value', `${(input.value - input.min) / (input.max - input.min) * 100}%`); }
    const s = signals(b); $('bell-signals').title = b.ring === 'off' ? '' : `At ${clock(s.morning)}, ${clock(s.noon)} and ${clock(s.evening)}`; tell();
  }
  const tell = () => { const words = coming(); if (line.value !== words) line.value = words; };
  function change(what) { Object.assign(b, timetable({ ...b, ...what }, b)); if (keep) try { const { toll, swing, ...kept } = b; localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* a private window keeps nothing */ } show(); }
  for (const button of modes) button.addEventListener('click', () => change({ ring: button.dataset.ring }));
  for (const name of Object.keys(rows)) $(`bell-${name}`).addEventListener('input', event => change({ [name]: +event.target.value }));
  $('bell-quiet').addEventListener('click', () => change({ quiet: !b.quiet }));
  $('bell-ask').addEventListener('click', () => { if (!ambience.on) ambience.on = true; ringer.ask(); tell(); }); $('bell-visit').addEventListener('click', visit);
  $('bell-ask').title = `One to twelve strokes, as many as the hour`; show(); setInterval(() => { if (!document.hidden) tell(); }, 1000);
  return { show, change, coming };
}
