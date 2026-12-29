// Toki no Kane, the bell of the hours. Up on its hill it tells the valley the time: one stroke at one o'clock, twelve at
// noon. This is its timetable and the hand that swings the beam, without a sound or a picture: the simulation asks which
// hours are struck, the ringer spreads the strokes over real seconds, and bellsound.js and belltower.js only follow it.
import { clamp } from './random.js';

/** How the bell is rung. All of it can be changed while the village lives; the Tune panel does, and remembers it. */
export const RINGING = {
  ring: 'hours',     // 'hours': every full hour. 'signals': only morning, noon and evening. 'off': never
  quiet: true,       // quiet nights: nothing is struck before `first` or after `last`
  first: 6,          // the first hour that is struck, 5–9
  last: 20,          // the last one, 17–22
  gap: 6,            // seconds between two strokes, 3–9
  volume: .8,        // 0–1, on top of the volume of nature
};
const MODES = ['hours', 'signals', 'off'], number = (v, low, high, or) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, low, high) : or;
/** Whatever was stored or typed in, made into a timetable that works. */
export const timetable = (raw, or = RINGING) => ({
  ring: MODES.includes(raw?.ring) ? raw.ring : or.ring, quiet: typeof raw?.quiet === 'boolean' ? raw.quiet : or.quiet, first: Math.round(number(raw?.first, 5, 9, or.first)), last: Math.round(number(raw?.last, 17, 22, or.last)),
  gap: number(raw?.gap, 3, 9, or.gap), volume: number(raw?.volume, 0, 1, or.volume),
});

/** One at one o'clock, twelve at noon, and one again. */
export const strikesOf = hour => (Math.round(hour) % 24 + 11) % 12 + 1;
/** The three bells the day hangs on, by their hour. The evening one never comes later than the last bell of the day. */
export function signals(b) {
  if (b.ring === 'off') return { morning: null, noon: null, evening: null };
  return { morning: b.quiet ? b.first : 6, noon: 12, evening: b.quiet ? Math.min(18, b.last) : 18 };
}
/** What is struck at a full hour, or null. `soft` is how much of its strength the beam is given: little while it is dark. */
export function tollAt(hour, b) {
  const h = (Math.round(hour) % 24 + 24) % 24, s = signals(b), kind = Object.keys(s).find(k => s[k] === h) ?? 'hour'; if (b.ring === 'off' || (b.ring === 'signals' && kind === 'hour') || (b.quiet && (h < b.first || h > b.last))) return null;
  return { hour: h, strikes: strikesOf(h), kind, soft: softness(h) };
}
export const softness = h => h < 5 || h > 21 ? .3 : h < 6 || h > 20 ? .45 : h < 7 || h > 19 ? .65 : 1;
/** The next bell after `hour`: the toll, and in how many hours. */
export function nextToll(hour, b) { for (let i = 1; i <= 24; i++) { const at = Math.floor(hour + 1e-6) + i, toll = tollAt(at, b); if (toll) return { ...toll, wait: at - hour }; } return null; }
/** Seconds before stroke `i` of `n`. The old ringers began slowly and drew the strokes together towards the last. */
export const pauseBefore = (i, n, gap) => i === 0 ? DRAW + .4 : gap * (n < 3 ? 1 : 1.12 - .24 * (i - 1) / (n - 2));
/** The beam is drawn back for this long before it is let go. */
export const DRAW = 1.7;
/** The beam on its ropes: how far its near end is from the bell's axis at rest, at the stroke, and how much further back it is drawn. */
export const BEAM = { rest: .62, touch: .565, back: .5 };
/** Where the beam is, `next` seconds before the coming stroke and `since` seconds after the last: drawn back, let go, and rebounding. The tower and the keeper at its rope both go by this. */
export function beamAt(next, since) {
  const { rest, touch, back } = BEAM; if (next < DRAW) { const t = 1 - next / DRAW; return t < .74 ? rest + back * (1 - Math.cos(Math.PI * t / .74)) / 2 : touch + (rest + back - touch) * Math.cos(Math.PI / 2 * (t - .74) / .26); }
  if (!(since < 9)) return rest; return rest + (since < .02 ? touch - rest : Math.abs(Math.sin(since * 2.1)) * .22 * Math.exp(-since * .55) - (rest - touch) * Math.exp(-since * 6));
}
/** Until when, in hours, the bell is busy after a full hour: other bells wait for it. */
export function doneBy(hour, b, minutes = .5) { const toll = tollAt(hour, b); if (!toll) return hour; let s = 0; for (let i = 0; i < toll.strikes; i++) s += pauseBefore(i, toll.strikes, b.gap); return hour + (s + 4) * minutes / 60; }

/** How long the memory of a toll is good for, in village minutes: after that the clock has been moved, and nobody rings. */
const STALE = 3, LONGEST = 60;
/**
 * The ringer: watches the village clock and turns a full hour into strokes, in real seconds. `tick` returns the stroke that
 * falls in this moment, or null. Hours that fly by while time is skipped are not made up for.
 */
export function makeRinger(world) {
  let toll = null, done = 0, wait = Infinity, seen = world.bell.toll?.n ?? 0, since = 1e3;
  const start = t => { toll = t; done = 0; wait = pauseBefore(0, t.strikes, world.bell.gap); }, stop = () => { toll = null; wait = Infinity; };
  return {
    /** Seconds until the next stroke and since the last one: what the beam and the bell are drawn from. */
    get next() { return wait; }, get since() { return since; }, get toll() { return toll; }, get done() { return done; }, stop,
    /** Strike the present hour because somebody asked for it, whatever the timetable says. */
    ask(hour = world.now.hour) { const h = Math.floor(hour + 1e-6) % 24; start({ hour: h, strikes: strikesOf(h), kind: 'hour', soft: softness(h), asked: true }); return toll; },
    tick(dt, skipping = false) { const stroke = this.strike(dt, skipping); world.bell.swing = { next: wait, since }; return stroke; },
    strike(dt, skipping) {
      since += dt; const last = world.bell.toll; if (last && last.n !== seen) { seen = last.n; if (!skipping && world.t - last.t < STALE && world.t >= last.t) start(last); }
      if (toll && !toll.asked && (skipping || world.hold !== null || world.t < toll.t || world.t - toll.t > LONGEST || !tollAt(toll.hour, world.bell))) stop();
      if (!toll || (wait -= dt) > 0) return null;
      const stroke = { n: done, of: toll.strikes, soft: toll.soft, kind: toll.kind, hour: toll.hour }; done++; since = 0; if (done >= toll.strikes) stop(); else wait = pauseBefore(done, toll.strikes, world.bell.gap); return stroke;
    },
  };
}
