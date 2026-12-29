// The village clock and the light in the sky are the same thing here. Left alone, the sun follows the clock; picking an
// hour runs the village forward to it, chores and all, and then holds the light there until time is let go again.
import { clamp, smooth } from './random.js';
import { sunTimes } from './calendar.js';

const MINUTES = .5;                                                   // village minutes in a second
/** Hour of the day → where that is on the sky's 0–1 timeline. `dawn` 0–1 carries the last of the night into the golden morning. */
export function lightAt(hour, turn) {
  const { rise, set } = sunTimes(turn), long = set - rise, marks = [[rise - 1.7, .95], [rise - .95, .84], [rise + .05, .84], [rise + .051, 0], [rise + long * .19, .29], [rise + long * .34, .41], [set - long * .25, .53], [set - long * .11, .63], [set - .1, .72], [set + .55, .81], [set + 1.0, .86], [set + 1.9, .95], [set + 2.6, 1]];
  const dawn = clamp((hour - rise + .95) / 1); if (dawn > 0 && dawn < 1) return { day: .84 - .30 * smooth(0, 1, dawn), dawn };
  if (hour <= marks[0][0]) return { day: 1 - .05 * smooth(rise - 3, rise - 1.7, hour), dawn: 0 }; let i = 0; while (i < marks.length - 2 && hour > marks[i + 1][0]) i++; const [a, x] = marks[i], [b, y] = marks[i + 1]; return { day: x + (y - x) * clamp((hour - a) / (b - a)), dawn: 0 };
}
/** The other way round: which hour gives the light of `day`. */
export function hourOf(day, turn) {
  const { rise, set } = sunTimes(turn); let best = rise + 1, least = 9; for (let h = rise + .1; h < set + 5; h += .05) { const d = Math.abs(lightAt(h, turn).day - day); if (d < least - 1e-6) { least = d; best = h; } }
  return best % 24;
}
/** `show(day, dawn)` puts the light on. */
export function makeHours(world, show, { flowing = true } = {}) {
  let trip = null, shown = -9, held = null; const state = { flowing, get travelling() { return !!trip; } }, listeners = [];
  const say = () => listeners.forEach(f => f(state));
  function release() { if (world.hold === null) return; const t = world.t, hour = (t / 60) % 24, wait = ((world.hold - hour) % 24 + 24) % 24; world.hold = null; world.jump(wait * 60); }
  const api = {
    state, onChange: f => listeners.push(f),
    /** Let the sun follow the village again. */
    flow() { release(); trip = null; held = null; state.flowing = true; shown = -9; say(); },
    /** Run forward to the light of `day` and stay there. */
    travel(day) { release(); held = day; const hour = hourOf(day, world.now.turn), minutes = (((hour - world.now.hour) % 24 + 24) % 24) * 60; trip = { minutes, done: 0, at: 0, length: 1.4 + minutes / 1440 * 4.2, hour }; state.flowing = true; say(); },
    /** Hold the light of `day` at once: the slider under somebody's finger. */
    hold(day) { trip = null; held = day; state.flowing = false; world.hold = hourOf(day, world.now.turn); shown = day; say(); },
    /** So many days further on, at the same hour. */
    skip(days) { release(); held = null; trip = { minutes: days * 1440, done: 0, at: 0, length: 2.5 + days * .7, hour: null }; state.flowing = true; say(); },
    /** Which hour has the light of this moment on another day of the year. */
    hourAt(turn) { return held === null ? (world.now.hour + (world.t - world.now.t) / 60 + 24) % 24 : hourOf(held, turn); },
    /** The village has just been moved to another day, at `hour`: the light somebody chose stays (unless they were `moved` to another hour as well), or the clock goes on from there. */
    landed(hour, moved = false) { trip = null; shown = -9; if (moved && held !== null) held = lightAt(hour, world.now.turn).day; if (held !== null) { state.flowing = false; world.hold = hour; show(held, 0); } say(); },
    update(dt) {
      if (trip) { trip.at += dt; const u = clamp(trip.at / trip.length), e = u * u * (3 - 2 * u), goal = trip.minutes * e; world.advance(Math.max(0, goal - trip.done)); trip.done = goal; if (u >= 1) { const { hour } = trip; trip = null; if (hour !== null) { state.flowing = false; world.hold = hour; } say(); } }
      else world.advance(dt * MINUTES);
      if (!state.flowing && !trip) return; const now = world.now, hour = now.hour + (world.t - now.t) / 60, { day, dawn } = lightAt(hour, now.turn), key = day + dawn * 3; if (Math.abs(key - shown) > (trip ? .004 : .0006)) { shown = key; show(day, dawn); }
    },
  };
  return api;
}
