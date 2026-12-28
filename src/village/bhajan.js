// What one hears at the Shiva temple. Bronze rings long and beats slowly against itself; the hand bell and the conch belong
// to the evening service; the drum, the cymbals, the hands and the voices keep the clock that the bodies keep (bells.js).
import { BEAT, BAR, DRUM, CYMBAL, SCALE, verse } from './bells.js';
import { court, spout, sites, toWorld } from './plan.js';
import { ground } from '../landscape.js';
import { smooth } from './random.js';

/** `kit`: the raw material of sounds.js. */
export function templeSounds({ ctx, tone, wash, gain, noise, hold, slide, from, after, tail, vowels, make, rand, between }) {
  const M = sites.mandir, floor = ground(M.x, M.z) + court.rise, bar = { song: -1, court: -1 }; let was = false, blow = 0;
  /** Partials of a cast bell: hum, prime, the minor third that makes it a bell, fifth, octave, and what dies at once. Two of them a hair apart, so it beats. */
  const CAST = [[.5, .55, 9.5], [.502, .38, 8.6], [1, .9, 6.6], [1.004, .5, 6], [1.19, .42, 4.4], [1.5, .24, 3.2], [2, .75, 4.6], [2.51, .3, 3.0], [2.98, .32, 2.4], [4.16, .24, 1.2], [5.43, .2, .4], [6.8, .14, .22]];
  function bronze(to, at, f, force, long, loud, echo = 0) {
    const out = gain(1, to); if (echo) out.connect(gain(echo, tail)); const bright = Math.min(1, .35 + force * .8);
    for (const [k, a, l] of CAST) { const high = k > 2 ? bright : 1, L = l * long; tone(out, at, [[0, f * k, 0], [.003, f * k, a * high], [.05 + L * .05, f * k, a * high * .62], [L * .4, f * k, a * high * .16], [L, f * k, 0]], { loud: loud * (.25 + .75 * force) }); }
    wash(out, at, [[0, 3800, 1], [.012, 2400, .5], [.05, 1300, 0]], { q: .7, loud: loud * .5 * force });
  }
  Object.assign(make, {
    ghanta(to, at, force = .5, echo = .1, much = 1) { bronze(to, at, 372, force, 1, .17 * much, echo); },
    ghanti(to, at, force = .5, echo = 0, much = 1) { bronze(to, at, 1046, force, .34, .10 * much); },
    /** The little ones under the eaves: hardly more than a glint. */
    eave(to, at) { for (let i = 0, t = 0, n = 1 + Math.floor(rand() * 4); i < n; i++, t += between(.09, .4)) { const f = between(2500, 3500); for (const [k, a, l] of [[1, 1, 1.5], [2.76, .4, .6], [5.2, .16, .2]]) tone(to, at + t, [[0, f * k, 0], [.002, f * k, a], [l * .2, f * k, a * .3], [l, f * k, 0]], { loud: .02 }); } },
    /** One breath on the conch: it speaks a little flat, finds the note, and leans over it at the end. */
    conch(to, at, long = 3.2) { const f = 294; tone(to, at, [[0, f * .82, 0], [.16, f * .95, .55], [.5, f, .9], [long * .8, f * 1.012, 1], [long * .94, f * 1.03, .6], [long, f * .9, 0]], { loud: .5, type: 'sawtooth', formants: [[f, 5, 1], [f * 2, 6, .5], [1150, 4, .34], [2300, 5, .10]] }); wash(to, at, [[0, 700, 0], [.08, 1200, .7], [.3, 900, .25], [long * .9, 900, .22], [long, 700, 0]], { q: 1.2, loud: .05 }); },
    /** The drum of the hills. The left skin is loaded with paste and gives under the palm; the right one rings. */
    madal(to, at, side, k = 1) { if (side === 'left') { tone(to, at, [[0, 168, 0], [.004, 150, 1], [.06, 112, .75], [.34, 96, 0]], { loud: .60 * k }); tone(to, at, [[0, 236, 0], [.004, 226, .3], [.09, 216, 0]], { loud: .5 * k }); } else { tone(to, at, [[0, 420, 0], [.002, 402, 1], [.05, 394, .4], [.2, 392, 0]], { loud: .30 * k }); tone(to, at, [[0, 818, 0], [.002, 800, .4], [.07, 790, 0]], { loud: .24 * k }); } wash(to, at, [[0, 1900, 1], [.008, 1100, .5], [.03, 500, 0]], { loud: .20 * k }); },
    /** A pair of small cymbals: they hiss as they meet and sing as they part. */
    jhyali(to, at, k = 1) { for (const [f, a, l] of [[2110, .5, .8], [3170, .7, .6], [4630, .6, .4], [6240, .5, .28]]) tone(to, at, [[0, f, 0], [.002, f, a], [l * .3, f * 1.002, a * .3], [l, f, 0]], { loud: .035 * k }); wash(to, at, [[0, 7200, 1], [.03, 6400, .5], [.24, 5600, 0]], { type: 'highpass', loud: .10 * k }); },
    palms(to, at, k = 1) { wash(to, at, [[0, 1300, 1], [.010, 1750, .7], [.05, 900, 0]], { q: 1.1, loud: .26 * k }); },
    /** One sung note: `f` in hertz, slid into from a little below, with a slow tremble once it is held. */
    sung(to, at, f, l, vowel, k = 1) { const v = vowels[vowel], up = 1 + Math.max(0, f - 150) / 1500; tone(to, at, [[0, f * .965, 0], [.05, f, .8], ...(l > .5 ? [[l * .4, f * 1.006, 1], [l * .6, f * .994, .95], [l * .8, f * 1.006, .85]] : [[l * .6, f, 1]]), [l, f * .99, 0]], { loud: .34 * k, type: 'sawtooth', formants: [[v[0] * up, 6, 1], [v[1] * up, 9, .42], [2750 * up, 10, .12]] }); },
  });
  const voice = q => 112 + Math.min(105, Math.max(0, (1.80 - q.height) * 520)) + (q.age < 13 ? 130 : 0), HOME = 146.8;
  /** The octave of the tune somebody is at ease in. */
  const octave = q => voice(q) > 175 ? HOME * 2 : HOME;
  /** Give `write(bar, when)` every bar of the clock a fifth of a second before it begins. */
  function bars(key, clock, write) { const n = Math.floor((clock + .22) / BAR), wait = n * BAR - clock; if (n === bar[key]) return; const late = bar[key] < 0 && wait < -.05; bar[key] = n; if (!late && wait > -.05) write(n, ctx.currentTime + Math.max(.01, wait)); }

  return {
    tick({ village, world, crowd, ear, music }, play) {
      // Up close the bell drowns out everything else, as bronze does; across the valley it is one sound among many. A song that plays does not hush it.
      const T = village.temple, k = world.mandir, clock = village.crowd.clock, far = Math.hypot(M.x - ear.x, M.z - ear.z), at = ctx.currentTime + .03; for (const e of T.events.splice(0)) play(e.name, e.x, e.y, e.z, e.name === 'ghanta' ? 230 : 60, e.name === 'ghanta' ? 8 : 2, e.force, .16 * 8 / (8 + far), (e.name === 'ghanta' ? 1.8 + 3.4 * smooth(34, 9, Math.hypot(e.x - ear.x, e.z - ear.z)) : 1.8) * (music ? 2.6 : 1));
      if (far > 230) { was = k.aarti; return; }
      // The conch opens the service, three breaths, and once more at its end.
      const door = toWorld(M, 0, 1.4); if (k.aarti !== was) { if (k.aarti) blow = 3; else if (k.held === world.now.day) blow = 1; was = k.aarti; } if (blow && (T.breath === undefined || ctx.currentTime > T.breath)) { blow--; T.breath = ctx.currentTime + 4.3; play('conch', door.x, floor + 2.3, door.z, 170, 3.4); }
      const doing = pose => crowd.filter(a => a.p.pose === pose && a.p.doing && !a.p.moving && !a.p.hidden && !a.p.away);
      // The keeper's hand bell, shaken for as long as the lamps are swung.
      const lamps = doing('aarti')[0], hand = lamps && far < 80 ? hold('handbell', lamps.x, lamps.y + 1.3, lamps.z, 80, () => ({ stop() {} })) : null; if (hand) { slide(hand.level.gain, 1.6, .1); for (const t of [0, .062]) for (const [r, a, l] of [[1, 1, .55], [2.7, .5, .25], [5.3, .22, .1]]) tone(hand.level, at + t, [[0, 1960 * r, 0], [.002, 1960 * r, a], [l * .25, 1960 * r, a * .3], [l, 1960 * r, 0]], { loud: .12 * between(.6, 1) }); }
      // In the court: hands on every other beat, and one verse over and over from those who know it.
      const hands = doing('clapping'); if (hands.length && far < 90) { const h = hold('court', door.x, floor + 1.4, door.z, 90, () => ({ stop() {} })); if (h) { slide(h.level.gain, 2.2, .1); bars('court', clock, (n, when) => { const many = Math.min(5, hands.length); for (let b = 0; b < 8; b += 2) for (let i = 0; i < many; i++) make.palms(h.level, when + b * BEAT + rand() * .035, 1.5 / Math.sqrt(many)); choir(h.level, hands, n, when, 1.1, true); }); } } else bar.court = -1;
      // In the rest shelter afterwards: whoever has the drum, whoever has the cymbals, the leader and the answer.
      const drum = doing('madal')[0], brass = doing('jhyali')[0], sing = doing('singing'), lot = [...sing, ...(drum ? [drum] : []), ...(brass ? [brass] : [])]; if (lot.length > 1 && far < 110) { const h = hold('song', lot.reduce((a, q) => a + q.x, 0) / lot.length, lot[0].y + .9, lot.reduce((a, q) => a + q.z, 0) / lot.length, 110, () => ({ stop() {} })); if (h) { slide(h.level.gain, 2.6, .1); bars('song', clock, (n, when) => { if (drum) for (const [b, side, loud] of DRUM) make.madal(h.level, when + b * BEAT, side, .5 * loud * between(.85, 1.05)); if (brass) for (const [b, loud] of CYMBAL) make.jhyali(h.level, when + b * BEAT, .75 * loud); if (sing.length) for (const b of [0, 4]) for (let i = 0; i < Math.min(4, sing.length); i++) make.palms(h.level, when + b * BEAT + rand() * .03, .5); choir(h.level, lot, n, when, 1, false); }); } } else bar.song = -1;
      const wind = world.climate.wind; if (far < 45 && after('eave', 3.2 - 2.4 * Math.min(1, wind)) && rand() < .25 + wind) { const a = rand() * 6.28; play('eave', M.x + Math.cos(a) * 3.6, floor + 4.2 + rand() * 3, M.z + Math.sin(a) * 3.6, 45, 1); }
      const run = hold('spout', spout.x, floor + .6, spout.z, 22, to => { const a = noise(to, 'bandpass', 1700, .6, .30), b = noise(to, 'bandpass', 520, .8, .34), c = noise(to, 'highpass', 4200, .5, .10); return { stop() { a.s.stop(); b.s.stop(); c.s.stop(); } }; }); if (run) { slide(run.level.gain, .30); if (after('drip', .34)) make.plop(run.level, at, .3); }
    },
  };
  /** One bar of the tune, from at most four voices. A verse is two bars long, so half of it is written each time. */
  function choir(to, who, n, when, loud, together) {
    const v = verse(n), half = n % 2, lead = who.reduce((a, q) => (q.p.job === 'priest' ? 9 : q.p.age / 100) > (a.p.job === 'priest' ? 9 : a.p.age / 100) ? q : a), voices = together || v.all ? [lead, ...who.filter(q => q !== lead)].slice(0, 4) : [lead];
    for (const q of voices) for (const [b, l, step, vowel] of v.notes) if (Math.floor(b / 8) === half) make.sung(to, when + (b % 8) * BEAT + (q === lead ? 0 : rand() * .05), octave(q.p) * 2 ** (SCALE[step] / 12) * between(.996, 1.004), l * BEAT * .96, vowel, loud * (voices.length > 1 ? .62 : 1));
  }
}
