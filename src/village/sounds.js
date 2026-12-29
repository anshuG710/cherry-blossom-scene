// What the village sounds like from where you stand. Every sound has a place: it is panned in three dimensions, loses
// its treble with distance and behind walls, and leaves an echo in the valley. Who hammers, moos, chats or rings the bell
// is read from the simulation; the sounds themselves are made here from oscillators and noise, with no recordings.
import { beatsOf } from './speech.js';
import { templeSounds } from './bhajan.js';
import { sites, plaza } from './plan.js';
import { ground } from '../landscape.js';
import { onBridge } from '../navigation.js';
import { clamp, smooth } from './random.js';
import { doneBy } from './hourbell.js';

const TAU = Math.PI * 2, rand = Math.random, between = (a, b) => a + (b - a) * rand(), hypot = Math.hypot;
export const BUILDINGS = Object.entries(sites).filter(([id]) => !['busstop', 'tower', 'temple', 'mandir'].includes(id)).map(([id, s]) => ({ id, x: s.x, z: s.z, c: Math.cos(s.angle), n: Math.sin(s.angle), w: s.w / 2, d: s.d / 2, r: hypot(s.w, s.d) / 2, open: s.open }));

/** How many buildings stand between two points; the one the sound comes from counts half, since doors and paper leak. */
export function wallsBetween(ax, az, bx, bz) {
  let walls = 0; const lx = bx - ax, lz = bz - az, l2 = lx * lx + lz * lz || 1; for (const b of BUILDINGS) {
    const t = clamp(((b.x - ax) * lx + (b.z - az) * lz) / l2); if (hypot(ax + lx * t - b.x, az + lz * t - b.z) > b.r) continue; const to = (x, z) => [(x - b.x) * b.c - (z - b.z) * b.n, (x - b.x) * b.n + (z - b.z) * b.c], [px, pz] = to(ax, az), [qx, qz] = to(bx, bz);
    let t0 = 0, t1 = 1, hit = true; for (const [p, q, h] of [[px, qx, b.w], [pz, qz, b.d]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) hit = false; continue; } let a = (-h - p) / d, e = (h - p) / d; if (a > e) [a, e] = [e, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, e); }
    if (!hit || t0 >= t1) continue; const inP = Math.abs(px) < b.w && Math.abs(pz) < b.d, inQ = Math.abs(qx) < b.w && Math.abs(qz) < b.d; walls += inP && inQ ? 0 : inP || inQ ? b.open ? .5 : .8 : 1;
  } return Math.min(3, walls);
}

/** Which chime is due, if any: the school's three, and the evening tune from the watchtower. Each waits until the hour bell has had its say. */
export function chimeAt(h, bell, rest) {
  for (const [kind, from] of [['school', 8.2], ['school', 12], ['school', 15], ['evening', 17]]) { if (kind === 'school' && rest) continue; const at = bell ? Math.max(from, doneBy(Math.floor(from), bell) + .02) : from; if (h > at && h < at + .2) return kind === 'evening' ? kind : `school ${Math.floor(from)}`; }
  return '';
}

/** `out` takes the dry sound, `hall` the echo. `fine` uses head-related panning; the light build pans plainly. */
export function villageSounds(ctx, out, hall, { fine = true, voices = 18 } = {}) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const hiss = (() => { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = rand() * 2 - 1; return b; })();
  const ear = { x: 0, y: 0, z: 0 }, bus = gain(1, out), tail = gain(1, hall);
  function channel() {
    const into = gain(1), dull = ctx.createBiquadFilter(), place = ctx.createPanner(), send = gain(.2, tail); dull.type = 'lowpass'; place.panningModel = fine ? 'HRTF' : 'equalpower'; place.distanceModel = 'inverse'; place.refDistance = 3; place.rolloffFactor = 1.15; place.maxDistance = 400; into.connect(dull); dull.connect(place); place.connect(bus); dull.connect(send); return { into, dull, place, send, until: 0 };
  }
  const pool = Array.from({ length: voices }, channel);
  function settle(c, x, y, z, at, ease = .01) {
    const d = hypot(x - ear.x, y - ear.y, z - ear.z), walls = wallsBetween(ear.x, ear.z, x, z), hear = 15000 / (1 + d / 26) / (1 + walls * 2.6), set = (p, v) => ease ? p.setTargetAtTime(v, at, ease) : p.setValueAtTime(v, at);
    if (c.place.positionX) { set(c.place.positionX, x); set(c.place.positionY, y); set(c.place.positionZ, z); } else c.place.setPosition(x, y, z); set(c.dull.frequency, Math.max(180, hear)); set(c.into.gain, Math.pow(.62, walls)); set(c.send.gain, .10 * Math.min(1, 9 / (d + 2)) + .10 * smooth(5, 60, d) * 6 / (6 + d * .12)); return d;
  }
  /** Borrow the channel that has been silent longest. Too far away, nothing is made at all. What carries across the valley, a big bell, gets a channel even when all are busy. */
  function from(x, y, z, reach, long) { const now = ctx.currentTime; if (hypot(x - ear.x, y - ear.y, z - ear.z) > reach) return null; let best = pool[0]; for (const c of pool) if (c.until < best.until) best = c; if (best.until > now && reach < 200) return null; best.until = now + long; settle(best, x, y, z, now, 0); return best.into; }

  // ── Raw material ──
  function tone(to, at, points, { loud = .2, type = 'sine', rough = 0, formants = null, detune = 0 } = {}) {
    const env = gain(0), osc = ctx.createOscillator(), end = points.at(-1)[0] + .04; let into = env; if (formants) { into = gain(1); for (const [f, q, g] of formants) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const a = gain(g, env); into.connect(b); b.connect(a); } }
    if (rough) { const am = gain(.62), lfo = ctx.createOscillator(), depth = gain(.38, am.gain); lfo.frequency.value = rough; lfo.connect(depth); am.connect(into); into = am; lfo.start(at); lfo.stop(at + end); }
    osc.type = type; osc.detune.value = detune; osc.connect(into); env.connect(to); env.gain.setValueAtTime(0, at); osc.frequency.setValueAtTime(points[0][1], at); for (const [t, f, a] of points) { env.gain.linearRampToValueAtTime(a * loud, at + t + .002); if (t) osc.frequency.exponentialRampToValueAtTime(f, at + t + .001); } osc.start(at); osc.stop(at + end); osc.onended = () => env.disconnect(); return end;
  }
  function wash(to, at, points, { type = 'bandpass', q = .8, loud = .2 } = {}) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, to), end = points.at(-1)[0] + .03; s.buffer = hiss; f.type = type; f.Q.value = q; s.connect(f); f.connect(g); g.gain.setValueAtTime(0, at); f.frequency.setValueAtTime(points[0][1], at); for (const [t, hz, a] of points) { g.gain.linearRampToValueAtTime(a * loud, at + t + .001); if (t) f.frequency.exponentialRampToValueAtTime(hz, at + t); } s.start(at, rand() * Math.max(.01, 1.9 - end), end + .05); s.onended = () => g.disconnect(); return end; }
  const ring = (to, at, f, parts, loud) => { for (const [k, a, l] of parts) tone(to, at, [[0, f * k, 0], [.002, f * k, a], [l * .25, f * k, a * .34], [l, f * k, 0]], { loud }); };
  const SOFT = [[1, 1, 1], [2, .3, .6], [3.01, .12, .4]], VOWELS = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840]];
  // How far a voice goes up and down in a mood, where it sits, and how rough it is.
  const TUNE = { glad: [1.5, 1.06, 0], warm: [1, .98, 0], laugh: [1.8, 1.10, 0], sad: [.45, .90, 0], worry: [.9, 1.03, 0], cross: [1.2, 1.02, 26], awe: [1.6, 1.08, 0], sly: [1.3, .93, 0], calm: [.8, 1, 0], think: [.6, .95, 0], ask: [1.2, 1.03, 0] };

  const make = {
    anvil(to, at) { const f = between(1240, 1330); ring(to, at, f, [[1, .5, .9], [2.32, .8, .6], [3.71, .5, .35], [5.2, .25, .2]], .16); wash(to, at, [[0, 3000, 1], [.03, 900, .2], [.06, 500, 0]], { loud: .3 }); },
    knock(to, at) { const f = between(250, 340); tone(to, at, [[0, f * 1.5, 0], [.002, f * 1.4, 1], [.035, f, .4], [.09, f * .9, 0]], { loud: .34 }); wash(to, at, [[0, 1900, 1], [.02, 1200, .2], [.04, 900, 0]], { loud: .28 }); },
    chop(to, at) { tone(to, at, [[0, 210, 0], [.003, 190, 1], [.05, 120, .5], [.14, 85, 0]], { loud: .55 }); wash(to, at, [[0, 2600, 1], [.03, 1300, .4], [.09, 700, 0]], { loud: .4 }); tone(to, at + .16, [[0, 520, 0], [.004, 480, .4], [.05, 430, 0]], { loud: .2 }); },
    saw(to, at) { for (let i = 0; i < 2; i++) wash(to, at + i * .44, [[0, 1500, 0], [.06, 2300, .8], [.28, 3300, 1], [.38, 2600, 0]], { q: 1.6, loud: i ? .10 : .16 }); },
    dig(to, at) { wash(to, at, [[0, 700, 0], [.02, 900, 1], [.10, 420, .5], [.24, 260, 0]], { q: .6, loud: .3 }); wash(to, at + .2, [[0, 2600, 0], [.05, 2200, .4], [.26, 1500, 0]], { loud: .10 }); },
    swish(to, at) { wash(to, at, [[0, 1900, 0], [.12, 3600, .8], [.30, 5200, .5], [.44, 3600, 0]], { q: .7, loud: .11 }); },
    pour(to, at) { for (let i = 0; i < 14; i++) { const f = between(700, 2200); tone(to, at + i * .11 + rand() * .06, [[0, f, 0], [.004, f, between(.3, 1)], [.04, f * 1.6, 0]], { loud: .045 }); } wash(to, at, [[0, 4200, 0], [.2, 5200, .5], [1.4, 4800, .5], [1.6, 4200, 0]], { loud: .05 }); },
    milk(to, at) { wash(to, at, [[0, 2600, 0], [.05, 3400, 1], [.22, 1800, 0]], { q: 2.2, loud: .09 }); tone(to, at + .04, [[0, 620, 0], [.02, 700, .4], [.14, 480, 0]], { loud: .03 }); },
    plop(to, at) { const f = between(420, 620); tone(to, at, [[0, f, 0], [.006, f * .8, 1], [.05, f * 1.9, .4], [.09, f * 2.2, 0]], { loud: .16 }); wash(to, at, [[0, 1800, .6], [.04, 1100, .2], [.12, 700, 0]], { loud: .08 }); },
    /** Legs through deep water; and a whole head going under. */
    wade(to, at) { wash(to, at, [[0, 700, 0], [.10, 1100, .8], [.30, 800, .5], [.55, 500, 0]], { q: .6, loud: .10 }); },
    under(to, at) { wash(to, at, [[0, 1300, 0], [.03, 1900, 1], [.12, 900, .7], [.5, 380, 0]], { q: .5, loud: .20 }); for (let i = 0; i < 7; i++) { const f = between(260, 620); tone(to, at + .22 + rand() * .7, [[0, f, 0], [.008, f, .7], [.06, f * 1.7, 0]], { loud: .05 }); } },
    splash(to, at) { wash(to, at, [[0, 1500, 0], [.02, 2600, 1], [.14, 1500, .5], [.45, 900, 0]], { q: .5, loud: .22 }); for (let i = 0; i < 5; i++) { const f = between(600, 1500); tone(to, at + .08 + rand() * .3, [[0, f, 0], [.004, f, .6], [.035, f * 1.6, 0]], { loud: .06 }); } },
    knife(to, at) { for (let i = 0; i < 5; i++) tone(to, at + i * .17, [[0, 480, 0], [.002, 430, .8], [.035, 360, 0]], { loud: .13 }); },
    clap(to, at) { for (const t of [0, .62]) wash(to, at + t, [[0, 1400, 1], [.012, 1900, .7], [.07, 1000, 0]], { q: 1.1, loud: .55 }); },
    moo(to, at, k = 1) { const f = 104 * k, l = between(1.5, 2.3); tone(to, at, [[0, f * .86, 0], [.18, f, .7], [l * .4, f * 1.28, 1], [l * .8, f * 1.16, .8], [l, f * .82, 0]], { loud: .5, type: 'sawtooth', formants: [[310 * k, 3, 1], [620 * k, 4, .6], [1900, 5, .10]] }); },
    bleat(to, at) { const f = between(330, 420), l = between(.5, .9); tone(to, at, [[0, f, 0], [.05, f * 1.12, 1], [l * .7, f * 1.04, .8], [l, f * .9, 0]], { loud: .34, type: 'sawtooth', rough: between(8, 11), formants: [[760, 4, 1], [1750, 5, .6], [2900, 6, .2]] }); },
    cluck(to, at) { let t = 0; for (let i = 0, n = 2 + Math.floor(rand() * 5); i < n; i++) { const f = between(420, 560), last = i === n - 1 && rand() < .4; tone(to, at + t, [[0, f, 0], [.012, f * 1.35, 1], [last ? .22 : .05, f * (last ? 1.7 : 1.1), .6], [last ? .34 : .09, f * .9, 0]], { loud: .17, type: 'sawtooth', formants: [[950, 5, 1], [2100, 6, .5]] }); t += between(.16, .42); } },
    crow(to, at) { let t = 0; for (const [l, a, b] of [[.18, 520, 700], [.14, 780, 860], [.26, 900, 960], [.95, 1010, 620]]) { tone(to, at + t, [[0, a, 0], [.03, a * 1.05, 1], [l * .7, (a + b) / 2, .9], [l, b, 0]], { loud: .32, type: 'sawtooth', rough: 38, formants: [[1150, 4, 1], [2400, 5, .6], [3600, 6, .2]] }); t += l + .03; } },
    quack(to, at) { let t = 0; for (let i = 0, n = 1 + Math.floor(rand() * 4); i < n; i++) { const f = between(230, 290); tone(to, at + t, [[0, f * 1.2, 0], [.015, f * 1.25, 1], [.10, f, .7], [.17, f * .8, 0]], { loud: .3, type: 'sawtooth', rough: 55, formants: [[1150, 5, 1], [2350, 6, .7]] }); t += between(.2, .3); } },
    bark(to, at) { for (let i = 0, n = 1 + Math.floor(rand() * 3), t = 0; i < n; i++, t += between(.28, .45)) { tone(to, at + t, [[0, 300, 0], [.015, 520, 1], [.07, 430, .8], [.15, 240, 0]], { loud: .5, type: 'sawtooth', rough: 70, formants: [[620, 3, 1], [1250, 4, .8], [2600, 5, .3]] }); wash(to, at + t, [[0, 900, 1], [.05, 700, .3], [.09, 500, 0]], { loud: .2 }); } },
    meow(to, at) { const l = between(.5, .9); tone(to, at, [[0, 480, 0], [.08, 690, .7], [l * .45, 820, 1], [l, 520, 0]], { loud: .16, type: 'sawtooth', formants: [[900, 4, 1], [1900, 6, .7], [3300, 7, .3]] }); },
    /** A few syllables without words: pitch, tempo and vowels of a voice, and the fall at the end of a sentence. */
    speak(to, at, { pitch = 190, n = 6, glad = .3, loud = .22 } = {}) { let t = 0; for (let i = 0; i < n; i++) { const l = between(.09, .19), v = VOWELS[Math.floor(rand() * 5)], k = 1 + (pitch - 150) / 900, f = pitch * (1.08 - .16 * i / n + (rand() - .5) * (.14 + glad * .28)), q = f * (1 + (rand() - .5) * .14); if (rand() < .42) wash(to, at + t, [[0, between(2400, 5200), 0], [.012, 4200, .5], [.04, 3000, 0]], { loud: loud * .28 }); tone(to, at + t + .02, [[0, f, 0], [.03, f, .8], [l * .7, q, 1], [l + .03, q * .97, 0]], { loud, type: 'sawtooth', formants: [[v[0] * k, 6, 1], [v[1] * k, 9, .45], [2700 * k, 9, .12]] }); t += l + (rand() < .14 ? between(.12, .3) : .015); } return t; },
    /** A line of talk without its words: every beat of it, from `skip` seconds in, with the tune of how it is meant. */
    /** As loud as the river when somebody talks a few steps away. */
    say(to, at, line, { pitch = 190, skip = 0, tongue = 1, feel = 'calm', loud = .23 } = {}) { loud *= 3;
      const [range, high, rough] = TUNE[feel] ?? TUNE.calm, all = line.long / tongue, k = 1 + (pitch - 150) / 900;
      for (const b of line.beats) { const t = b.at / tongue - skip, l = b.len / tongue; if (t < 0) continue; const u = b.at / line.long, raw = b.open / (.72 + .28 * b.stress), v = VOWELS[b.round > .9 ? 2 : b.round > .4 ? 4 : raw > .9 ? 0 : raw > .55 ? 3 : 1], end = line.ask ? smooth(.72, 1, u) * .42 : -.10 * smooth(.8, 1, u), f = pitch * high * (1.09 - .18 * u + end + (b.stress ? .10 : -.02) * range + (rand() - .5) * .10 * range);
        if (b.press) wash(to, at + t, [[0, 700, 0], [.008, 900, .5], [.025, 500, 0]], { loud: loud * .25 }); else if (rand() < .4) wash(to, at + t, [[0, between(2400, 5200), 0], [.012, 4200, .5], [.04, 3000, 0]], { loud: loud * .28 });
        tone(to, at + t + (b.press ? .014 : 0), [[0, f, 0], [.024, f, .8], [l * .7, f * (1 + (rand() - .5) * .10 * range), 1], [l, f * .97, 0]], { loud: loud * (b.stress ? 1.12 : .9), type: 'sawtooth', rough, formants: [[v[0] * k, 6, 1], [v[1] * k, 9, .45], [2750 * k, 9, .12]] }); }
      if (feel === 'laugh') make.laugh(to, at + Math.max(0, all - skip) + .05, pitch * 1.28); },
    /** Somebody behind a stall sings out what they have: the same few drawn-out notes every time, up and over. */
    call(to, at, pitch = 220, tune = 0) { let t = 0; for (const [k, l] of [[[1.18, .16], [1.5, .34], [1.34, .52]], [[1.34, .2], [1.34, .16], [1.68, .3], [1.26, .55]], [[1.5, .38], [1.12, .16], [1.5, .5]]][tune % 3]) { const v = VOWELS[(tune + Math.round(k * 7)) % 5], f = pitch * k; tone(to, at + t, [[0, f * .94, 0], [.05, f, .9], [l * .7, f * 1.02, 1], [l, f * .9, 0]], { loud: .66, type: 'sawtooth', formants: [[v[0], 6, 1], [v[1], 9, .5], [2800, 9, .14]] }); t += l + .03; } },
    /** Brass weights set down on a pan, or tea glasses on a tray. */
    clink(to, at, f = 2300) { for (let i = 0, n = 2 + Math.floor(rand() * 3), t = 0; i < n; i++, t += between(.07, .2)) ring(to, at + t, f * between(.92, 1.1), [[1, 1, .22], [2.7, .4, .10]], .055); },
    laugh(to, at, pitch = 330) { for (let i = 0, n = 3 + Math.floor(rand() * 4); i < n; i++) tone(to, at + i * .155, [[0, pitch * 1.25, 0], [.02, pitch * (1.35 - i * .05), 1], [.07, pitch * (1.1 - i * .05), .5], [.12, pitch, 0]], { loud: .50 * (1 - i * .09), type: 'sawtooth', formants: [[860, 5, 1], [1500, 7, .5], [2900, 8, .15]] }); },
    reel(to, at) { for (let i = 0; i < 9; i++) wash(to, at + i * .058, [[0, 3600, 1], [.006, 2600, .3], [.014, 2000, 0]], { q: 3, loud: .07 }); },
    step(to, at, { wood = 0, snow = 0, wet = 0 } = {}) { if (wood) tone(to, at, [[0, 150, 0], [.004, 135, 1], [.06, 90, 0]], { loud: .26 }); if (snow) for (let i = 0; i < 4; i++) wash(to, at + i * .03, [[0, 1700, 0], [.008, 2500, 1], [.035, 1500, 0]], { loud: .10 }); else wash(to, at, [[0, 1100, 0], [.02, wet ? 700 : 1500, 1], [.09, wet ? 380 : 800, .25], [.16, 600, 0]], { loud: wood ? .05 : .12 }); },
    drum(to, at, deep = true) { const f = deep ? 72 : 118; tone(to, at, [[0, f * 1.9, 0], [.004, f * 1.6, 1], [.07, f, .75], [deep ? .8 : .4, f * .93, 0]], { loud: deep ? 1.1 : .7 }); wash(to, at, [[0, 900, .8], [.03, 400, .1], [.05, 300, 0]], { loud: .35 }); },
    stick(to, at) { tone(to, at, [[0, 1150, 0], [.002, 1080, 1], [.045, 980, 0]], { loud: .24 }); },
    flute(to, at, f, l) { tone(to, at, [[0, f * .97, 0], [.05, f, .8], [l * .5, f * 1.004, 1], [l * .85, f, .7], [l, f * .995, 0]], { loud: .10 }); wash(to, at, [[0, f * 2, 0], [.04, f * 2.1, .6], [l * .8, f * 2, .3], [l, f * 2, 0]], { q: 5, loud: .03 }); },
    /** Four notes and four back, from the school's old loudspeaker. */
    chime(to, at) { const n = [659, 523, 587, 392, 0, 392, 587, 659, 523]; n.forEach((f, i) => f && ring(to, at + i * .72, f, [[1, 1, 1.5], [2, .28, .8], [2.76, .16, .5]], .24)); },
    /** Five o'clock, when children go home: a slow tune in the old five-note scale over the village loudspeakers. */
    evening(to, at) { const s = { a: 440, b: 493.9, d: 587.3, e: 659.3, g: 784, h: 392 }; let t = 0; for (const [k, l] of [['d', 1], ['e', 1], ['g', 2], ['e', 1], ['d', 1], ['b', 2], ['a', 1], ['b', 1], ['d', 1], ['e', 1], ['d', 3], ['b', 1], ['a', 1], ['h', 2], ['a', 1], ['b', 1], ['a', 3]]) { ring(to, at + t, s[k], [[1, 1, l * .62 + .8], [2, .22, .7], [3.98, .07, .3]], .20); t += l * .56; } },
    alarm(to, at) { for (let i = 0; i < 5; i++) ring(to, at + i * .34, 742, [[1, .8, .7], [1.52, .6, .5], [2.41, .7, .4], [3.9, .35, .2]], .30); },
    beep(to, at) { tone(to, at, [[0, 1180, 0], [.01, 1180, 1], [.34, 1180, 1], [.36, 1180, 0]], { loud: .10, type: 'triangle' }); },
    ding(to, at) { ring(to, at, 988, SOFT, .16); ring(to, at + .34, 784, SOFT, .16); },
  };
  /** Thunder: how far decides how much is crack and how much is roll. It fills the sky, so it goes to the ears and the valley direct. */
  function thunder({ away = 500, strength = 1 }) {
    const at = ctx.currentTime + .02, near = clamp(1 - away / 850), loud = strength * (.35 + .75 * near), s = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = gain(0), pan = ctx.createStereoPanner(), long = between(5, 9); s.buffer = hiss; s.loop = true; s.playbackRate.value = .22; low.type = 'lowpass'; low.Q.value = .4; s.connect(low); low.connect(g); g.connect(pan); pan.connect(out); pan.connect(gain(.55, hall)); pan.pan.value = between(-.6, .6);
    low.frequency.setValueAtTime(300 + 2600 * near * near, at); low.frequency.exponentialRampToValueAtTime(110, at + long); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud * 1.6, at + .05 + .5 * (1 - near)); let t = .6; while (t < long - .8) { g.gain.linearRampToValueAtTime(loud * between(.35, 1.5) * (1 - t / long), at + t); t += between(.16, .6); } g.gain.linearRampToValueAtTime(0, at + long); s.start(at, rand()); s.stop(at + long + .1); s.onended = () => pan.disconnect(); if (near > .45) for (let i = 0; i < 6; i++) wash(out, at + i * .03 + rand() * .05, [[0, 2400, 1], [.05, 1400, .5], [.22, 500, 0]], { loud: near * .5 });
  }

  // ── Things that keep going: the mill wheel, the bus, a fire, hoses, a kettle of voices at a feast ──
  const steady = {}; let beat = 0;
  /** What nobody asked for this time, or what is out of earshot, dies away and is then taken down. */
  function rest() { for (const name in steady) { const s = steady[name]; if (s.asked === beat) continue; s.level.gain.setTargetAtTime(0, ctx.currentTime, .5); if ((s.idle += .125) > 3) { s.stop(); s.seat.place.disconnect(); s.seat.send.disconnect(); delete steady[name]; } } }
  function hold(name, x, y, z, reach, build) { if (hypot(x - ear.x, y - ear.y, z - ear.z) > reach) return null; let s = steady[name]; if (!s) { const seat = channel(), level = gain(0, seat.into); s = steady[name] = { ...build(level), seat, level, idle: 0 }; } s.idle = 0; s.asked = beat; settle(s.seat, x, y, z, ctx.currentTime, .08); return s; }
  const noise = (to, type, f, q, v, rate = 1) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(v, to); s.buffer = hiss; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(0, rand()); return { s, b, g }; };
  const hum = (to, type, f, v) => { const o = ctx.createOscillator(), g = gain(v, to); o.type = type; o.frequency.value = f; o.connect(g); o.start(); return { o, g }; }, slide = (p, v, t = .15) => p.setTargetAtTime(v, ctx.currentTime, t);

  const due = {}, after = (key, wait) => { const now = ctx.currentTime; if (due[key] === undefined) { due[key] = now + rand() * wait; return false; } if (now < due[key]) return false; due[key] = now + wait * between(.85, 1.2); return true; };
  const WORK = { saw: ['saw', 1.05, 34], hoe: ['dig', 1.9, 26], fork: ['dig', 2.2, 26], scythe: ['swish', 1.5, 22], bind: ['swish', 2.3, 12], rack: ['swish', 2.8, 14], sweep: ['swish', 1.15, 22], water: ['pour', 1.7, 16], milk: ['milk', .62, 13], cook: ['knife', 2.6, 16], sow: ['dig', 3.2, 14], plant: ['step', 2.4, 14] };
  let bell = '', flying = 0; const voiced = {}, amused = {}, settled = {}; let heardAt = 0, heardT = 0;
  const temple = templeSounds({ ctx, tone, wash, gain, noise, hold, slide, from, after, tail, vowels: VOWELS, make, rand, between });
  /** Eight times a second. `state`: camera, world, village (the view), mist, rain. */
  function tick(state) {
    const { camera, world, village, wet = 0, music = false } = state, at = ctx.currentTime + .03, e = camera.matrixWorld.elements, p = camera.position, L = ctx.listener; beat++; ear.x = p.x; ear.y = p.y; ear.z = p.z;
    if (L.positionX) { const s = (q, v) => q.setTargetAtTime(v, ctx.currentTime, .05); s(L.positionX, p.x); s(L.positionY, p.y); s(L.positionZ, p.z); s(L.forwardX, -e[8]); s(L.forwardY, -e[9]); s(L.forwardZ, -e[10]); s(L.upX, e[4]); s(L.upY, e[5]); s(L.upZ, e[6]); } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
    const { now, works, climate, herd } = world, play = (name, x, y, z, reach, long, ...more) => { const to = from(x, y, z, reach, long); if (to) make[name](to, at, ...more); return to; }, snow = climate.snow > .25 ? 1 : 0, crowd = village.crowd.actors ?? [];
    // People: their work, their steps, their talk.
    const passed = ctx.currentTime - heardAt, rushing = passed > 0 && (world.t - heardT) / passed > 3; heardAt = ctx.currentTime; heardT = world.t;
    let walkers = 0; for (const a of crowd) {
      const q = a.p; if (q.away || q.hidden) continue; const x = a.x, z = a.z, d = hypot(x - ear.x, z - ear.z); if (d > 60) continue; const y = a.y + 1.1, child = q.age < 13, pitch = child ? 285 + (13 - q.age) * 7 : 112 + clamp((1.80 - q.height) * 520, 0, 105);
      // What they say, on the same beats that move their lips; and a laugh at the end of a joke, which is catching.
      const line = q.say, sec = line ? (world.t - line.from) * 2 : -1, long = line ? (line.until - line.from) * 2 : 0, talking = sec >= 0 && sec < long, far1 = line?.to === 'all' ? 26 : 18;
      if (talking && !rushing && voiced[q.id] !== line && long - sec > .25 && d < far1 && play('say', x, y + .5, z, far1, long - sec + (line.feel === 'laugh' ? 1.1 : .2), beatsOf(line.text), { pitch, skip: sec, tongue: line.tongue, feel: line.feel, loud: line.to === 'all' ? .30 : line.to === 'guest' ? .27 : .23 })) voiced[q.id] = line;
      const o = q.talk && q.talk !== 'guest' && !talking ? crowd.find(b => b.p.id === q.talk)?.p.say : null, since = o?.feel === 'laugh' ? (world.t - o.until) * 2 : -1; if (since > .1 && since < .9 && amused[q.id] !== o && !rushing) { amused[q.id] = o; if (q.mood > .5 && rand() < .75) play('laugh', x, y + .5, z, 18, 1.2, pitch * 1.3); }
      // A teacher before the class, children at play.
      const s = a.aside; if (s && voiced[q.id] !== s) { voiced[q.id] = s; const at = village.crowd.clock - s.from; if (at < .5) play('say', x, y + .4, z, q.pose === 'play' ? 36 : 24, s.end - s.from + .2, beatsOf(s.text), { pitch: q.pose === 'play' ? pitch * 1.2 : pitch, skip: at, feel: s.feel, loud: .22 }); if (q.pose === 'play' && rand() < .4) play('laugh', x, y, z, 36, 1.4, pitch * 1.2); }
      // A step sounds when a foot comes down, as long as the feet are drawn.
      if (a.speed > .25 && d < 13) { const trod = a.trod !== a.heardStep; a.heardStep = a.trod; if (walkers < 4 && !q.wheels) { walkers++; if (a.drawn ? trod : after(`step ${q.id}`, clamp(.62 - a.speed * .06, .28, .6))) play('step', x, a.y, z, 13, .2, { wood: onBridge(x, z) ? 1 : 0, snow, wet: wet > .4 }); } } if (q.moving) continue;
      if (q.doing) {
        if (q.pose === 'hammer') { if (after(`work ${q.id}`, q.at === 'workshop' ? .92 : .7) && Math.sin(ctx.currentTime * .35 + x) > -.55) play(q.at === 'workshop' && q.job === 'smith' ? 'anvil' : 'knock', x, y, z, 58, .5); } else if (q.at === 'woodyard' && ['stand', 'reach', 'hoe', 'chop'].includes(q.pose)) { if (after(`work ${q.id}`, 2.1)) play('chop', x, y, z, 60, .5); }
        else if (WORK[q.pose]) { const [name, wait, reach] = WORK[q.pose]; if (after(`work ${q.id}`, wait)) play(name, x, y, z, reach, wait, name === 'step' ? { wet: 1 } : undefined); } else if (q.pose === 'pray' && q.at !== 'mandir') { if (after(`work ${q.id}`, 7)) play('clap', x, y, z, 30, 1); }
        if (a.base === 'fish' && a.rod.turns > .4 && after(`work ${q.id}`, .52)) play('reel', x, y, z, 12, .5);
      }
      // At a stall: the clink of the weights when a swap is settled, and a cry when nobody comes.
      if (q.last && q.last.t !== settled[q.id]) { if (world.t - q.last.t < 3) play('clink', x, y, z, 18, .6); settled[q.id] = q.last.t; } if (q.tea > 0 && q.pose === 'sit' && after(`cup ${q.id}`, 11)) play('clink', x, y, z, 11, .5, 3100);
      if (q.plan?.label === 'selling at the market' && q.doing && !talking && !crowd.some(b => b.p.deal?.with === q.id) && after(`call ${q.id}`, 10)) play('call', x, y + .2, z, 46, 1.6, pitch * 1.15, q.n);
    }
    temple.tick({ village, world, crowd, ear, music }, play);
    for (const e of village.anglers.events.splice(0)) play(e.name, e.x, e.y, e.z, 24, .5);
    // Animals.
    const B = village.beasts, light = now.hour > 5 && now.hour < 18.6; B.cows.forEach((c, i) => { if (after(`cow ${i}`, c.of && c.of.full < .4 ? 16 : 55)) play('moo', c.x, c.y + 1.2, c.z, 110, 2.6, .94 + i * .05); }); (B.calves ?? []).forEach((c, i) => { if (after(`calf ${i}`, 34)) play('moo', c.x, c.y + .8, c.z, 70, 2.4, 1.5); }); B.goats.forEach((g, i) => { if (after(`goat ${i}`, light ? 26 : 90)) play('bleat', g.x, g.y + .6, g.z, 60, 1); });
    if (light) B.hens.forEach((h, i) => { if (i % 3 === 0 && after(`hen ${i}`, 13)) play('cluck', h.x, h.y + .3, h.z, 26, 1.6); }); if (now.hour > 4.6 && now.hour < 7.4 && after('rooster', 24)) play('crow', sites.coop.x, ground(sites.coop.x, sites.coop.z) + 1.4, sites.coop.z, 190, 2);
    B.ducks.forEach((d, i) => { if (i % 2 === 0 && after(`duck ${i}`, 15)) play('quack', d.x, d.y + .3, d.z, 45, 1.4); }); { const d = B.dog, bark = world.bus.at === 'in' && world.bus.s < 30 || (B.fox && !B.fox.away && hypot(B.fox.x - d.x, B.fox.z - d.z) < 25); if (after('dog', bark ? 3 : 70)) play('bark', d.x, d.y + .5, d.z, 80, 1.3); } B.cats.forEach((c, i) => { if (after(`cat ${i}`, 80)) play('meow', c.x, c.y + .25, c.z, 14, 1); });
    // Bells and chimes, by the village clock.
    const mast = [sites.tower.x, ground(sites.tower.x, sites.tower.z) + 8, sites.tower.z], school = [sites.school.x, ground(sites.school.x, sites.school.z) + 3.4, sites.school.z], h = now.hour, mark = chimeAt(h, world.bell, now.rest); if (mark !== bell) { bell = mark; if (mark) { const [x, y, z] = mark === 'evening' ? mast : school, to = from(x, y, z, 260, 14); if (to) make[mark === 'evening' ? 'evening' : 'chime'](to, at); } }
    if (world.fire?.known && now.t - world.fire.since < 40 && after('alarm', 2.6)) play('alarm', ...mast, 400, 2.4);
    // A dance on the square: drum, rim and flute, in the time the dancers keep.
    const feast = world.festival; if (feast?.kind === 'dance' && h > feast.from && h < feast.to && after('feast', 3.55)) { due.feast = ctx.currentTime + 3.6; const y = ground(plaza.x, plaza.z) + 1.4, to = from(plaza.x, y, plaza.z, 170, 3.6), pipe = from(plaza.x + 2, y, plaza.z + 1.5, 120, 3.6); if (to) { for (const [b, k] of [[0, 1], [1, 0], [1.5, 0], [2, 1], [3, 2], [3.5, 2], [4, 1], [5, 0], [5.5, 0], [6, 1], [7, 2]]) k === 2 ? make.stick(to, at + b * .45) : make.drum(to, at + b * .45, k === 1); } if (pipe) { const S = [880, 988, 1175, 1319, 1568]; let t = 0, i = 2; while (t < 3.2) { const l = [.45, .45, .9, .225][Math.floor(rand() * 4)]; i = clamp(i + Math.round(rand() * 3 - 1.5), 0, 4); make.flute(pipe, at + t, S[i], l * .95); t += l; } } }

    // Going on all the time.
    const W = village.wheel.position, mill = hold('mill', W.x, W.y, W.z, 60, to => { const a = noise(to, 'bandpass', 900, .5, .5), b = noise(to, 'lowpass', 260, .7, .6, .6), lfo = hum(gain(0), 'sine', .8, 1), beat = gain(.22, a.g.gain); lfo.g.connect(beat); return { a, lfo, stop() { a.s.stop(); b.s.stop(); lfo.o.stop(); } }; }); if (mill) { const turn = (.35 + works.flow * .5) * (1 - world.wild.debris * .6); slide(mill.level.gain, .10 + .22 * works.flow); slide(mill.lfo.o.frequency, turn * 20 / TAU); }
    // A market is a hum before it is anything else: many voices at once, too far to make out.
    const about = crowd.reduce((n, a) => n + (!a.p.away && !a.p.hidden && hypot(a.x - plaza.x, a.z - plaza.z) < 15 ? 1 : 0), 0), hum1 = about > 6 ? hold('chatter', plaza.x, ground(plaza.x, plaza.z) + 1.5, plaza.z, 60, to => { const parts = [[420, 4, .5, 3.1], [610, 5, .4, 4.3], [980, 6, .22, 3.7], [1500, 6, .12, 5.2]].map(([f, q, v, r]) => { const n = noise(to, 'bandpass', f, q, v), l = hum(gain(0), 'sine', r, 1); l.g.connect(gain(v * .8, n.g.gain)); return { n, l }; }); return { parts, stop() { for (const { n, l } of parts) { n.s.stop(); l.o.stop(); } } }; }) : null; if (hum1) slide(hum1.level.gain, .05 * clamp((about - 6) / 14), .6);
    // The weir: a broad roar with a deep floor, heard far off when the river is high. The station hums to the speed of its shaft.
    const S = village.waterworks.state, q = works.plant, falls = hold('weir', S.x, S.y, S.z, 130, to => { const a = noise(to, 'lowpass', 520, .4, .8, .8), b = noise(to, 'bandpass', 1300, .35, .5), c = noise(to, 'highpass', 3600, .4, .22); return { a, b, c, stop() { a.s.stop(); b.s.stop(); c.s.stop(); } }; }); if (falls) { slide(falls.level.gain, .10 + .42 * S.roar); slide(falls.a.g.gain, .5 + .5 * S.roar); }
    const spin = q.turns / 380, power = spin > .02 ? hold('station', S.hall.x, S.hall.y, S.hall.z, 34, to => { const a = hum(to, 'sawtooth', 50, .10), b = hum(to, 'triangle', 100, .22), c = hum(to, 'sine', 300, .05), w = noise(to, 'bandpass', 640, .8, .34), slap = gain(.5, w.g.gain), l = hum(gain(0), 'square', 6, 1); l.g.connect(slap); return { a, b, c, w, l, stop() { a.o.stop(); b.o.stop(); c.o.stop(); l.o.stop(); w.s.stop(); } }; }) : null; if (power) { slide(power.level.gain, (.10 + .22 * clamp(q.power / 14)) * spin); slide(power.a.o.frequency, 50 * spin); slide(power.b.o.frequency, 100 * spin); slide(power.c.o.frequency, 300 * spin); slide(power.l.o.frequency, .5 + 6 * spin); }
    if (mill && after('creak', 4.2)) { const to = from(W.x, W.y, W.z, 22, 1); if (to) tone(to, at, [[0, 190, 0], [.1, 240, .6], [.35, 205, .8], [.6, 260, 0]], { loud: .10, type: 'sawtooth', formants: [[700, 6, 1], [1500, 8, .5]] }); }
    // Cicadas in the old cherry on hot days: a rasp that swells and dies away.
    const heat = smooth(.27, .35, now.turn) * (1 - smooth(.50, .57, now.turn)) * smooth(20, 25, climate.temperature) * smooth(7, 9, h) * (1 - smooth(17.5, 19, h)) * (climate.rain > .1 ? 0 : 1), cicada = heat > .02 ? hold('cicada', -2, 7.5, -3, 90, to => { const a = noise(to, 'bandpass', 4300, 5, .5), b = noise(to, 'bandpass', 6100, 7, .3), am = gain(.5), l = hum(gain(0), 'square', 13, 1); l.g.connect(gain(.35, a.g.gain)); return { a, b, am, l, stop() { a.s.stop(); b.s.stop(); l.o.stop(); } }; }) : null; if (cicada) slide(cicada.level.gain, heat * (.10 + .22 * Math.max(0, Math.sin(ctx.currentTime * .42)) ** 2), .5);
    const bus1 = village.life.bus, moving = bus1.here && world.bus.at !== 'home', motor = moving ? hold('bus', bus1.x, bus1.y + .6, bus1.z, 150, to => { const a = hum(to, 'triangle', 180, .16), b = hum(to, 'sawtooth', 90, .03), t = noise(to, 'bandpass', 420, .6, .5); return { a, b, t, stop() { a.o.stop(); b.o.stop(); t.s.stop(); } }; }) : null;
    if (motor) { const v = bus1.speed; slide(motor.level.gain, .10 + clamp(v / 6) * .6); slide(motor.a.o.frequency, 120 + v * 95); slide(motor.b.o.frequency, 60 + v * 48); slide(motor.t.g.gain, clamp(v / 7) * .8); if (bus1.back && after('beep', .72)) { due.beep = ctx.currentTime + .72; play('beep', bus1.x, bus1.y + .8, bus1.z, 90, .4); } } const stopped = moving ? 'moving' : bus1.here ? 'home' : ''; if (stopped === 'home' && flying === 'moving') play('ding', bus1.x, bus1.y + 1, bus1.z, 50, 1.5); flying = stopped;
    const F = world.fire, burn = village.life.smoke.burn; if (F && burn > .02) { const s = sites[F.at], fire = hold('fire', s.x, ground(s.x, s.z) + 4, s.z, 160, to => { const a = noise(to, 'lowpass', 240, .5, 1, .5), b = noise(to, 'bandpass', 1500, .5, .22); return { a, b, stop() { a.s.stop(); b.s.stop(); } }; }); if (fire) { slide(fire.level.gain, burn * .9); if (after('crackle', .16)) { const to = from(s.x, ground(s.x, s.z) + 4, s.z, 70, .12); if (to) wash(to, at, [[0, between(1400, 5200), 1], [.012, 2200, .4], [.04, 900, 0]], { loud: burn * between(.3, 1.1) }); } } }
    if (F?.spray) { const s = sites[F.at], hose = hold('hose', s.x, ground(s.x, s.z) + 2, s.z + 4, 70, to => { const a = noise(to, 'highpass', 2600, .5, .35), b = noise(to, 'bandpass', 900, .5, .3); return { a, b, stop() { a.s.stop(); b.s.stop(); } }; }); if (hose) slide(hose.level.gain, .30 + F.spray * .10); }
    rest();
  }
  return { tick, make, thunder, from, ear, steady };
}
