import { villageSounds } from './village/sounds.js';
import { hourBell } from './bellsound.js';
import { bellAt } from './bellhill.js';
import { build } from './performance.js';
import { riverX, riverWidth } from './landscape.js';

// Everything you hear outdoors is computed here: no recordings, no downloads, no services.
// Water is thousands of ringing bubbles, rain is thousands of drops, birds are whistled note by note.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function dice(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function blank(ctx, seconds) { const n = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(2, n, ctx.sampleRate); return { buffer, n, L: buffer.getChannelData(0), R: buffer.getChannelData(1), rate: ctx.sampleRate }; }
function level(out, target) { let sum = 0; for (let i = 0; i < out.n; i++) sum += out.L[i] ** 2 + out.R[i] ** 2; const k = target / Math.sqrt(sum / out.n / 2 + 1e-12); for (let i = 0; i < out.n; i++) { out.L[i] *= k; out.R[i] *= k; } return out.buffer; }

/** Pink or brown noise whose end folds into its beginning. */
function* noise(ctx, seconds, brown, seed) {
  const out = blank(ctx, seconds), fold = Math.floor(out.rate * .7), rand = dice(seed);
  for (const data of [out.L, out.R]) {
    let a = 0, b = 0, c = 0, last = 0; const long = new Float32Array(out.n + fold);
    for (let i = 0; i < long.length; i++) { const w = rand() * 2 - 1; if (brown) { last = last * .997 + w * .06; long[i] = last; } else { a = .99765 * a + w * .0990460; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; long[i] = (a + b + c + w * .1848) * .2; } }
    yield; for (let i = 0; i < out.n; i++) data[i] = i < fold ? long[i] * Math.sqrt(i / fold) + long[out.n + i] * Math.sqrt(1 - i / fold) : long[i];
  }
  return level(out, .16);
}
/** A brook: each bubble rings at a pitch set by its size, rises slightly, and dies away. */
function* brook(ctx, seconds, seed) {
  const out = blank(ctx, seconds), rand = dice(seed), total = Math.floor(seconds * 330); let surge = 0;
  for (let k = 0; k < total; k++) {
    if (k % 40 === 0) yield; if (rand() < .02) surge = rand();
    const at = Math.floor((k + rand() * 40) / total * out.n), r = (.95 + 5.6 * rand() ** 2.6) * .001, f = 3 / r, damp = .13 / r + .0072 * r ** -1.5, rise = rand() < .35 ? rand() * .09 : .004;
    const pan = rand(), gl = Math.cos(pan * Math.PI / 2), gr = Math.sin(pan * Math.PI / 2), amp = (r * 1000) ** .9 * rand() ** 2.4 * (.35 + surge), length = Math.min(out.n - 1, Math.floor(6 / damp * out.rate)); let phase = 0;
    for (let i = 0; i < length; i++) { const t = i / out.rate, s = Math.sin(phase) * Math.exp(-damp * t) * amp * Math.min(1, i / 14); phase += TAU * f * (1 + rise * damp * t) / out.rate; const j = (at + i) % out.n; out.L[j] += s * gl; out.R[j] += s * gr; }
  }
  return level(out, .13);
}
/** Many tiny impacts: rain on leaves and ground when hard, foliage brushing against itself when soft. */
function* patter(ctx, seconds, seed, { rate, low, high, ring, soft, breath }) {
  const out = blank(ctx, seconds), rand = dice(seed), total = Math.floor(seconds * rate);
  for (let k = 0; k < total; k++) {
    if (k % 150 === 0) yield; const u = rand(), swell = breath ? .35 + .65 * (.5 + .5 * Math.sin(u * TAU * 3 + 1)) * (.5 + .5 * Math.sin(u * TAU * 7 + 4)) + .1 : 1, at = Math.floor(u * out.n), f = low * (high / low) ** rand(), amp = rand() ** (soft ? 2 : 6) * swell, damp = ring * (.6 + rand()), pan = rand(), gl = Math.cos(pan * Math.PI / 2) * amp, gr = Math.sin(pan * Math.PI / 2) * amp, length = Math.floor(5 / damp * out.rate), attack = soft ? length * .3 : 4, turn = TAU * f / out.rate, start = rand() * TAU; let grit = 0;
    for (let i = 0; i < length; i++) { if (soft) grit = grit * .3 + (rand() * 2 - 1); const s = (soft ? grit * Math.sin(start + turn * i) : Math.sin(start + turn * i)) * Math.exp(-damp * i / out.rate) * Math.min(1, i / attack), j = (at + i) % out.n; out.L[j] += s * gl; out.R[j] += s * gr; }
  }
  return level(out, .13);
}
/** Night insects, each a train of short pulses at its own pitch: field crickets, bell crickets, a tree cricket's tick. */
function* insects(ctx, seconds, seed) {
  const out = blank(ctx, seconds), rand = dice(seed);
  const pulse = (at, length, f, amp, pan, flutter = 0) => { const n = Math.floor(length * out.rate), from = Math.floor(at * out.rate), gl = Math.cos(pan * Math.PI / 2) * amp, gr = Math.sin(pan * Math.PI / 2) * amp; for (let i = 0; i < n; i++) { const u = i / n, t = i / out.rate, s = Math.sin(TAU * f * (t - .0009 * t / length)) * Math.sin(Math.PI * u) ** 1.4 * (flutter ? .55 + .45 * Math.sin(TAU * flutter * t) : 1), j = (from + i + out.n) % out.n; out.L[j] += s * gl; out.R[j] += s * gr; } };
  for (let c = 0; c < 7; c++) { const every = seconds / Math.round(seconds / (.40 + rand() * .22)), f = 3900 + rand() * 900, amp = .16 + .5 * rand() ** 3, pan = rand(), start = rand(), rest = rand() * seconds; for (let t = 0; t < seconds - .01; t += every) { if (Math.abs(t - rest) < 1.1 + c * .2) continue; yield; const at = start + t + (rand() - .5) * .02; for (let k = 0; k < 4; k++) pulse(at + k * .034, .021, f * (1 + k * .004), amp * (.7 + k * .1), pan); } }
  for (let c = 0; c < 3; c++) { const every = seconds / Math.round(seconds / (1.9 + rand() * .8)), f = 3350 + c * 310 + rand() * 90, amp = .13 + .12 * rand(), pan = .15 + .7 * rand(), start = rand() * 2; for (let t = 0; t < seconds - .01; t += every) for (let k = 0; k < 3; k++, yield) pulse(start + t + k * .40, .46, f, amp * [.6, 1, .8][k], pan, 26); }
  { const every = seconds / Math.round(seconds / .68); for (let t = 0; t < seconds - .01; t += every) pulse(t, .07, 5250, .10, .8); }
  return level(out, .07);
}
/** The valley's own echo: a soft, darkening tail off the woods and hillsides. */
function echo(ctx) {
  const out = blank(ctx, 2.8), rand = dice(77);
  for (const data of [out.L, out.R]) { let low = 0; for (let i = 0; i < out.n; i++) { const t = i / out.rate, dark = .55 * Math.exp(-t * 2.1) + .05; low += (rand() * 2 - 1 - low) * dark; data[i] = low * Math.exp(-t * 2.5) * step(.006, .05, t) * (rand() < .35 + t ? 1 : .2); } }
  return level(out, .02);
}

/** Builds the whole soundscape on any audio context, live or offline. */
export function natureSounds(ctx, destination, { later = work => { while (!work.next().done); } } = {}) {
  const rand = dice(20260403), gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const filter = (type, frequency, q, to) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = q; f.connect(to); return f; };
  const master = gain(1, destination), hall = ctx.createConvolver(), wet = gain(1.0, master); hall.connect(wet); hall.buffer = echo(ctx);
  const loops = {}, loop = (name, make, to, rate = 1) => later((function* () { const s = ctx.createBufferSource(); s.buffer = yield* make(); s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, rand() * 3); loops[name] = s; })());
  const spread = to => { const p = ctx.createStereoPanner(); p.connect(to); return p; };

  const riverPan = spread(master), riverGain = gain(0, riverPan), riverTone = filter('lowpass', 6000, .4, riverGain), body = gain(.30, riverTone), hiss = gain(.1, riverTone), bodyTone = filter('lowpass', 420, .5, body), hissTone = filter('bandpass', 2300, .5, hiss);
  loop('brook', () => brook(ctx, 11, 5), riverTone); loop('deep', () => brook(ctx, 7.3, 31), gain(.75, riverTone), .62);
  loop('low', () => noise(ctx, 6.1, true, 3), bodyTone); loop('high', () => noise(ctx, 5.3, false, 9), hissTone);
  const windGain = gain(0, master), windTone = filter('bandpass', 320, .55, windGain), howlGain = gain(0, master), howlTone = filter('bandpass', 620, 5, howlGain), leafGain = gain(0, master), leafTone = filter('highshelf', 5200, .5, leafGain);
  loop('air', () => noise(ctx, 7.9, false, 21), windTone); loop('howl', () => noise(ctx, 4.7, false, 23), howlTone);
  loop('leaves', () => patter(ctx, 9, 41, { rate: 900, low: 2100, high: 7600, ring: 70, soft: true, breath: true }), leafTone);
  const rainGain = gain(0, master), rainBed = filter('bandpass', 1500, .3, gain(.5, rainGain));
  loop('rain', () => patter(ctx, 8.6, 61, { rate: 2600, low: 1300, high: 9000, ring: 650 }), rainGain); loop('bed', () => noise(ctx, 6.7, false, 63), rainBed);
  loop('drips', () => brook(ctx, 9.4, 67), gain(.32, rainGain), 1.45);
  const nightGain = gain(0, master); loop('insects', () => insects(ctx, 13, 83), nightGain);
  const creatures = gain(1.35, master), sendHall = gain(1.25, hall);
  // The open fire has a place of its own: louder when near, and heard from where it is, whichever way one looks.
  const hearthAt = ctx.createPanner ? ctx.createPanner() : ctx.createGain(); if (ctx.createPanner) { hearthAt.panningModel = 'HRTF'; hearthAt.distanceModel = 'inverse'; hearthAt.refDistance = 1.6; hearthAt.rolloffFactor = 1.5; hearthAt.maxDistance = 60; } hearthAt.connect(master);
  const fireGain = gain(0, hearthAt), roarTone = filter('lowpass', 190, .6, gain(1.5, fireGain)), flutter = gain(.16, fireGain), flutterTone = filter('bandpass', 760, .45, flutter), glowGain = gain(0, hearthAt), glowTone = filter('highpass', 3400, .4, glowGain);
  loop('flames', () => noise(ctx, 6.9, true, 91), roarTone, .9); loop('tongues', () => noise(ctx, 5.9, false, 93), flutterTone); loop('embers', () => patter(ctx, 7.7, 97, { rate: 26, low: 1900, high: 8200, ring: 1500 }), glowTone);

  /** One whistled or cooed phrase: `points` are [seconds, hertz, loudness], glided through in order. */
  function voice(at, points, { pan = 0, far = .5, loud = .1, type = 'sine', overtone = 0, rough = 0, formant = 0 } = {}) {
    const end = points[points.length - 1][0] + .05, out = ctx.createGain(), place = ctx.createStereoPanner(), air = ctx.createBiquadFilter();
    air.type = 'lowpass'; air.frequency.value = 11000 * (1 - far * .72); place.pan.value = clamp(pan, -1, 1); out.connect(air); air.connect(place);
    const near = gain(loud * (1 - far * .75), creatures), away = gain(loud * (.35 + far * .9), sendHall); place.connect(near); place.connect(away);
    let target = out; if (formant) { target = ctx.createBiquadFilter(); target.type = 'bandpass'; target.frequency.value = formant; target.Q.value = 1.4; target.connect(out); }
    if (rough) { const am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(); am.gain.value = .6; depth.gain.value = .4; lfo.frequency.value = rough; lfo.connect(depth); depth.connect(am.gain); am.connect(target); target = am; lfo.start(at); lfo.stop(at + end); }
    out.gain.setValueAtTime(0, at); for (const [t, , a] of points) out.gain.linearRampToValueAtTime(a, at + t + .002);
    for (const [k, amount] of overtone ? [[1, 1], [2, overtone]] : [[1, 1]]) {
      const osc = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = amount; osc.type = type; osc.connect(g); g.connect(target);
      osc.frequency.setValueAtTime(points[0][1] * k, at); for (const [t, f] of points.slice(1)) osc.frequency.exponentialRampToValueAtTime(f * k, at + t + .001);
      osc.start(at); osc.stop(at + end); if (k === 1) osc.onended = () => { for (const node of [out, place, air, near, away]) node.disconnect(); };
    }
    return end;
  }
  const between = (a, b) => a + (b - a) * rand(), whole = (a, b) => Math.floor(between(a, b + 1));
  const songs = {
    // Uguisu, the bush warbler that announces spring: one long swelling whistle, then "ho-ke-kyo".
    warbler(at, o) { const f = between(1650, 2050), l = between(.85, 1.25); voice(at, [[0, f, 0], [l * .3, f, .12], [l * .8, f * 1.004, .75], [l, f * 1.002, .85], [l + .025, f, 0], [l + .06, f * 1.35, 0], [l + .09, f * 1.42, .8], [l + .15, f * 1.30, .7], [l + .17, f * 1.8, .1], [l + .205, f * 2.25, 1], [l + .265, f * 1.75, .7], [l + .285, f * 1.55, .2], [l + .31, f * 1.95, .95], [l + .39, f * 1.62, .8], [l + .54, f * 1.28, .5], [l + .60, f * 1.22, 0]], { ...o, loud: .10, overtone: .035 }); },
    // Great tit: a see-saw of two clear notes.
    tit(at, o) { const f = between(3700, 4300), p = [], n = whole(4, 7); for (let i = 0; i < n; i++) { const t = i * .30; p.push([t, f * 1.5, 0], [t + .02, f * 1.5, .8], [t + .085, f * 1.46, .7], [t + .10, f * 1.2, .05], [t + .115, f, .9], [t + .20, f * .985, .8], [t + .235, f * .98, 0]); } voice(at, p, { ...o, loud: .045 }); },
    // White-eye: a hurried, tumbling little song.
    whiteeye(at, o) { const p = []; let t = 0, f = between(3600, 4400); for (let i = whole(12, 22); i > 0; i--) { const l = between(.05, .11), a = between(.4, 1); f = clamp(f * between(.80, 1.26), 2900, 6200); const g = f * between(.78, 1.28); p.push([t, f, 0], [t + .012, f, a], [t + l * .7, g, a * .8], [t + l, g, 0]); t += l + between(.012, .05); } voice(at, p, { ...o, loud: .038 }); },
    // Tree sparrows under the eaves.
    sparrow(at, o) { let t = 0; for (let i = whole(1, 5); i > 0; i--) { const f = between(3300, 4300); voice(at + t, [[0, f * 1.3, 0], [.012, f * 1.45, .8], [.045, f * .95, 1], [.075, f * 1.18, .5], [.10, f * 1.05, 0]], { ...o, loud: .038, overtone: .22 }); t += between(.17, .42); } },
    // Turtle dove, deep in the trees: "de-de pop-po".
    dove(at, o) { for (let r = 0, n = whole(3, 5); r < n; r++) { const t = at + r * 1.52, f = 455; voice(t, [[0, f, 0], [.06, f * 1.05, .8], [.30, f * 1.02, .75], [.36, f, 0]], { ...o, loud: .085, rough: 27, overtone: .14 }); voice(t + .44, [[0, f * 1.02, 0], [.06, f * 1.1, .9], [.30, f * 1.05, .8], [.36, f, 0]], { ...o, loud: .085, rough: 27, overtone: .14 }); voice(t + .92, [[0, f * .88, 0], [.03, f * .92, 1], [.12, f * .88, .7], [.15, f * .86, 0], [.20, f * .84, 0], [.23, f * .88, .9], [.36, f * .82, .5], [.42, f * .8, 0]], { ...o, loud: .10, overtone: .10 }); } },
    // Crows going home over the hills at sunset.
    crow(at, o) { let t = 0; for (let i = whole(2, 3); i > 0; i--) { const f = between(470, 520); voice(at + t, [[0, f * .9, 0], [.04, f * 1.12, .9], [.20, f * 1.06, 1], [.36, f * .92, .6], [.46, f * .84, 0]], { ...o, far: 1, loud: .10, type: 'sawtooth', rough: 64, formant: 1250 }); t += between(.62, .85); } },
    // Kajika frogs whistling from the river stones after dark.
    frog(at, o) { const f = between(1750, 2150), p = [], n = whole(9, 16); for (let i = 0; i < n; i++) { const t = i * .074, k = f * (1 + .30 * i / n), a = Math.min(1, .25 + i / n * 1.2) * (i > n - 3 ? .6 : 1); p.push([t, k, 0], [t + .014, k * 1.02, a], [t + .044, k * .97, a * .7], [t + .060, k * .96, 0]); } voice(at, p, { ...o, loud: .035 }); },
    // A Ural owl far up the valley.
    owl(at, o) { const f = 365; for (const [t, l, a] of [[0, .42, .8], [.62, .30, .6], [1.02, .20, .7], [1.30, .62, 1]]) voice(at + t, [[0, f * .95, 0], [.06, f, a], [l * .7, f * 1.01, a * .9], [l, f * .93, 0]], { ...o, far: 1, loud: .12, overtone: .06 }); },
    // The black kite wheeling high up: "pii-hyoro-ro-ro", falling and shaking.
    kite(at, o) { const f = between(2500, 2800), p = [[0, f * .9, 0], [.10, f * 1.05, .8], [.62, f * 1.10, 1], [.74, f * .92, .5]]; let t = .80; for (let i = 0, n = whole(5, 9); i < n; i++) { const k = f * (.98 - i * .045), a = .9 - i * .075; p.push([t, k, a * .5], [t + .055, k * 1.10, a], [t + .11, k * .86, a * .4]); t += .135; } p.push([t + .06, f * .55, 0]); voice(at, p, { ...o, loud: .055, overtone: .10 }); },
    // Red-crowned cranes in duet: his one long rattling call, her two short ones in reply.
    crane(at, o) { let t = 0; for (let i = whole(2, 4); i > 0; i--) { const f = between(560, 620); voice(at + t, [[0, f * .72, 0], [.03, f, 1], [.30, f * 1.03, .9], [.46, f * .94, .5], [.54, f * .8, 0]], { ...o, loud: .10, type: 'sawtooth', rough: 38, formant: 1150 }); for (const q of [.56, .78]) voice(at + t + q, [[0, f * 1.10, 0], [.02, f * 1.42, .8], [.11, f * 1.36, .7], [.16, f * 1.1, 0]], { ...o, loud: .085, type: 'sawtooth', rough: 44, formant: 1500 }); t += between(1.12, 1.3); } },
    // White wagtail, in the dip of its flight: "chichin, chichin".
    wagtail(at, o) { let t = 0; for (let i = whole(1, 3); i > 0; i--) { const f = between(4300, 4900); for (const q of [0, .085]) voice(at + t + q, [[0, f * 1.25, 0], [.008, f * 1.3, 1], [.035, f, .8], [.055, f * .9, 0]], { ...o, loud: .036, overtone: .12 }); t += between(.34, .6); } },
    // Kingfisher: a thin blade of a whistle along the river.
    kingfisher(at, o) { let t = 0; for (let i = whole(1, 3); i > 0; i--) { const f = between(6300, 6900), l = between(.10, .20); voice(at + t, [[0, f * .97, 0], [.012, f, 1], [l, f * .99, .7], [l + .03, f * .93, 0]], { ...o, loud: .034 }); t += l + between(.05, .14); } },
    // Barn swallow: a chattering run that ends in a dry buzz, "tsuchi kutte mushi kutte kuchi shibui".
    swallow(at, o) { const p = []; let t = 0, f = 3400; for (let i = whole(10, 18); i > 0; i--) { const l = between(.035, .07); f = clamp(f * between(.8, 1.3), 2500, 5600); p.push([t, f, 0], [t + .008, f * 1.12, between(.5, 1)], [t + l, f * between(.75, 1.05), .3], [t + l + .008, f, 0]); t += l + between(.02, .055); } voice(at, p, { ...o, loud: .034 }); voice(at + t + .02, [[0, 2700, 0], [.03, 2750, .9], [.34, 2900, .8], [.42, 3300, 0]], { ...o, loud: .030, type: 'triangle', rough: 92 }); },
    // Geese talking to one another while they pass.
    goose(at, o) { let t = 0; for (let i = whole(6, 11); i > 0; i--) { const f = between(380, 520), hi = rand() < .4 ? 1.5 : 1; voice(at + t, [[0, f * hi * .8, 0], [.025, f * hi, 1], [.09, f * hi * 1.12, .8], [.15, f * hi * .84, 0]], { ...o, far: 1, loud: between(.03, .07), type: 'sawtooth', rough: 52, formant: 1050 }); t += between(.16, .55); } },
    // Daurian redstart on its post in winter: "hi, hi, katta-katta".
    redstart(at, o) { let t = 0; for (let i = whole(2, 4); i > 0; i--) { const f = between(5000, 5300); voice(at + t, [[0, f, 0], [.01, f, 1], [.06, f * .99, .8], [.085, f * .97, 0]], { ...o, loud: .034 }); t += between(.36, .7); } for (let i = 0; i < 4; i++, t += i % 2 ? .07 : .15) voice(at + t, [[0, 1500, 0], [.003, 1450, 1], [.016, 1100, .3], [.03, 900, 0]], { ...o, loud: .032, overtone: .5 }); },
    // What a bush warbler has to say before it has practised: a dry "chak, chak".
    chak(at, o) { let t = 0; for (let i = whole(2, 5); i > 0; i--) { voice(at + t, [[0, 3100, 0], [.004, 2900, 1], [.018, 2100, .35], [.032, 1800, 0]], { ...o, loud: .036, overtone: .4 }); t += between(.45, .9); } },
    // A carp turning at the surface.
    plop(at, o) { const f = between(300, 420); voice(at, [[0, f, 0], [.006, f, 1], [.05, f * 1.7, .5], [.11, f * 2.5, 0]], { ...o, far: .2, loud: .10 }); voice(at + .07, [[0, f * 2.1, 0], [.005, f * 2.1, .6], [.04, f * 3.1, .2], [.06, f * 3.4, 0]], { ...o, far: .2, loud: .06 }); },
    // The glass wind bell under the eaves.
    chime(at, o) { const f = between(2350, 2450) * [1, 1.125, 1.26][whole(0, 2)]; for (const [k, a, l] of [[1, 1, 1.7], [2.76, .35, .7], [5.4, .12, .25]]) voice(at, [[0, f * k, 0], [.003, f * k, a], [l * .3, f * k, a * .28], [l, f * k, 0]], { ...o, loud: .030 }); },
  };
  function footstep(at, soaked = 0) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); if (!loops.air) return; s.buffer = loops.air.buffer; f.type = 'bandpass'; f.frequency.value = between(900, 1700) * (1 - soaked * .4); f.Q.value = .5;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(between(.16, .24), at + .025); g.gain.exponentialRampToValueAtTime(.02, at + .12); g.gain.linearRampToValueAtTime(.07, at + .15); g.gain.exponentialRampToValueAtTime(.0008, at + .30); s.connect(f); f.connect(g); g.connect(creatures); s.start(at, rand() * 5, .32); s.onended = () => g.disconnect();
    voice(at, [[0, 105, 0], [.012, 98, .8], [.07, 62, 0]], { far: 0, loud: .10 });
  }
  /** A breath of noise through a moving filter: `points` are [seconds, hertz, loudness]. */
  function hush(at, type, q, points, to = creatures) {
    if (!loops.air) return; const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), end = points[points.length - 1][0]; s.buffer = loops.air.buffer; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(points[0][1], at); g.gain.setValueAtTime(0, at); for (const [t, hz, a] of points) { f.frequency.linearRampToValueAtTime(hz, at + t + .001); g.gain.linearRampToValueAtTime(a, at + t + .001); }
    s.connect(f); f.connect(g); g.connect(to); s.start(at, rand() * 5, end + .1); s.onended = () => g.disconnect();
  }
  /** Wings: a flock that takes off all at once. `much` 0 to 1. */
  function flurry(at, { pan = 0, far = .3 }, much) {
    const to = spread(creatures), quiet = 1 - far * .85; to.pan.value = clamp(pan, -1, 1); for (let i = 0, t = at, n = whole(9, 14); i < n; i++, t += between(.030, .046)) { const a = much * quiet * .55 * Math.sin((i + .7) / (n + .4) * Math.PI); hush(t, 'bandpass', .7, [[0, 1500, 0], [.008, 1900, a], [.032, 700, 0]], to); }
  }
  // Rod, reel and fish. `much` runs from 0 to 1.
  const tackle = {
    swish(at, much) { hush(at, 'bandpass', 1.6, [[0, 420, 0], [.12, 900, .25 * much], [.24, 2300, .95 * much], [.34, 1300, .35 * much], [.52, 500, 0]]); },
    plop(at, much) { songs.plop(at, { pan: 0 }); hush(at, 'highpass', .5, [[0, 1500, 0], [.008, 1500, .22 * much], [.10, 2600, .07 * much], [.26, 3200, 0]]); },
    splash(at, much) { hush(at, 'bandpass', .35, [[0, 700, 0], [.012, 1300, 1.05 * much], [.09, 1900, .75 * much], [.30, 2600, .28 * much], [.75, 3400, 0]]); for (let i = whole(2, 5); i > 0; i--) { const f = between(420, 1100), t = at + between(.04, .5); voice(t, [[0, f, 0], [.005, f, .8], [.035, f * 1.7, .3], [.06, f * 2.1, 0]], { far: .1, loud: .05 * much }); } },
    // Air on its way up past the ear, under water.
    bubbles(at, much) { for (let i = 0, n = whole(5, 10), t = at; i < n; i++, t += between(.035, .13)) { const f = between(260, 760); voice(t, [[0, f, 0], [.006, f, .9], [.05, f * 1.35, .4], [.085, f * 1.7, 0]], { far: 0, loud: .06 * much }); } },
    // Water running off somebody who has come up again.
    drip(at, much) { hush(at, 'highpass', .6, [[0, 1900, 0], [.05, 2400, .30 * much], [.5, 3200, .10 * much], [1.3, 3800, 0]]); for (let i = 0, t = at + .15; i < 7; i++, t += between(.05, .22)) { const f = between(900, 2100); voice(t, [[0, f, 0], [.003, f, .8], [.03, f * 1.5, 0]], { far: .1, loud: .03 * much }); } },
    // The pawl of a wooden reel falling into its ratchet.
    click(at, much) { const f = between(1500, 1700); voice(at, [[0, f, 0], [.001, f, 1], [.007, f * .7, .25], [.016, f * .5, 0]], { far: 0, loud: .05 * much, overtone: .5 }); hush(at, 'highpass', .7, [[0, 3600, 0], [.001, 3600, .16 * much], [.010, 3600, 0]]); },
    // The little bell at the tip of a rod that has been set.
    bell(at, much) { const f = between(2850, 3000); for (let i = 0, t = at, n = much > .8 ? 4 : much > .5 ? 3 : 1; i < n; i++, t += between(.085, .13)) for (const [k, a, l] of [[1, 1, .55], [2.42, .45, .26], [4.1, .18, .12]]) voice(t, [[0, f * k, 0], [.002, f * k, a], [l * .3, f * k, a * .3], [l, f * k, 0]], { far: .05, loud: (.030 + .035 * much) * (1 - i * .12) }); },
    snap(at) { hush(at, 'highpass', .7, [[0, 1800, 0], [.002, 1800, .75], [.03, 2600, .2], [.08, 3000, 0]]); voice(at, [[0, 1900, 0], [.002, 1700, 1], [.05, 620, .3], [.12, 340, 0]], { far: 0, loud: .09, overtone: .3 }); },
    // By the fire: a match, fat on the embers, teeth through a crisp skin.
    match(at) { hush(at, 'highpass', .6, [[0, 2600, 0], [.02, 3400, .30], [.16, 4200, .22], [.20, 1800, .55], [.45, 1200, .20], [.95, 800, 0]]); },
    sizzle(at, much) { hush(at, 'highpass', .8, [[0, 5200, 0], [.03, 6400, .13 * much], [.22, 5600, .07 * much], [.60, 7000, 0]]); },
    // Teeth through a crisp skin, and then the soft tear as the piece comes off; `much` is how big it was.
    bite(at, much = 1) { for (let i = 0, t = at, n = 2 + Math.round(much * 1.6); i < n; i++, t += between(.026, .06)) hush(t, 'bandpass', .9, [[0, 1900, 0], [.003, between(2000, 2700), (.42 - i * .08) * (.6 + .4 * much)], [.035, 1300, 0]]); hush(at + .16, 'bandpass', 1.1, [[0, 700, 0], [.05, 950, .10 * much], [.16, 600, 0]]); },
    // One closing of the jaw: a dull wet press, and what is left of the crunch in it.
    chew(at, much) { hush(at, 'lowpass', 1.3, [[0, 520, 0], [.022, 760, .30 * much], [.075, 430, .10 * much], [.12, 300, 0]]); hush(at + .012, 'bandpass', 1.4, [[0, 1700, 0], [.004, between(1500, 2400), .11 * much], [.028, 1100, 0]]); },
    swallow(at, much) { voice(at, [[0, 210, 0], [.03, 170, .8], [.09, 118, .5], [.15, 150, .25], [.19, 190, 0]], { far: 0, loud: .055 * much }); hush(at + .07, 'lowpass', 1.2, [[0, 380, 0], [.03, 520, .16 * much], [.09, 260, 0]]); },
    // Breath: blown over hot fish, let in quickly over a burning tongue, and the back of a hand across the lips.
    blow(at, much) { hush(at, 'bandpass', .8, [[0, 700, 0], [.10, 1250, .26 * much], [.42, 1450, .20 * much], [.70, 900, 0]]); hush(at, 'highpass', .6, [[0, 3600, 0], [.12, 4200, .05 * much], [.55, 4600, 0]]); },
    breath(at, much) { hush(at, 'bandpass', 1.5, [[0, 1500, 0], [.07, 2500, .20 * much], [.22, 3100, .15 * much], [.30, 2600, 0]]); hush(at + .42, 'bandpass', 1.0, [[0, 1100, 0], [.08, 1300, .15 * much], [.40, 800, 0]]); },
    wipe(at, much) { for (const [t, f] of [[0, 1500], [.30, 1150]]) hush(at + t, 'bandpass', .9, [[0, f, 0], [.07, f * 1.35, .11 * much], [.20, f, 0]]); },
    // Seasoning: grains on a wet skin, half a lemon wrung out over it, and a palm going to and fro.
    strew(at, much) { for (let i = 0, t = at + .03, n = whole(9, 15); i < n; i++, t += between(.012, .042)) hush(t, 'highpass', 1.1, [[0, 5200, 0], [.0008, between(4800, 7600), between(.05, .13) * much], [.007, 5200, 0]]); },
    squeeze(at, much) { hush(at, 'bandpass', 1.6, [[0, 600, 0], [.06, 1500, .20 * much], [.20, 900, .10 * much], [.34, 1900, 0]]); for (let i = 0, t = at + .12; i < 4; i++, t += between(.05, .12)) { const f = between(1100, 2000); voice(t, [[0, f, 0], [.003, f, .8], [.026, f * 1.5, 0]], { far: .1, loud: .022 * much }); } },
    rub(at, much) { for (let i = 0, t = at; i < 3; i++, t += .15) hush(t, 'bandpass', .9, [[0, 800, 0], [.05, i % 2 ? 1300 : 1050, .17 * much], [.13, 700, 0]]); },
    wood(at, much) { voice(at, [[0, 260, 0], [.002, 240, 1], [.03, 170, .35], [.09, 130, 0]], { far: 0, loud: .12 * much, overtone: .4 }); hush(at, 'bandpass', 1.2, [[0, 900, 0], [.002, 900, .30 * much], [.05, 500, 0]]); },
    flap(at, much) { for (let i = 0, t = at; i < 3; i++, t += between(.06, .10)) hush(t, 'lowpass', .8, [[0, 900, 0], [.006, 900, .8 * much], [.05, 380, 0]]); },
  };
  /** Wood bursting: a dry snap, now and then with a deep knock in the log and a patter of splinters after it. */
  function crack(at, strength) {
    const f = between(1100, 2600) * (1.25 - .5 * strength), a = .5 + 1.4 * strength; hush(at, 'bandpass', 1.3, [[0, f, 0], [.0008, f, a], [.007, f * .7, .30 * a], [.022, f * .45, 0]], hearthAt); hush(at, 'highpass', .7, [[0, 4200, 0], [.0006, 5200, .5 * a], [.004, 4200, 0]], hearthAt);
    if (strength > .35) { hush(at, 'lowpass', 1.1, [[0, 420, 0], [.002, 360, 1.5 * strength], [.05, 170, .3 * strength], [.10, 120, 0]], hearthAt); for (let i = whole(2, 6), t = at + .03; i > 0; i--, t += between(.015, .11)) { const h = between(2600, 7000), b = between(.12, .5) * strength; hush(t, 'bandpass', 2.4, [[0, h, 0], [.0007, h, b], [.006, h * .8, 0]], hearthAt); } }
  }
  const place = (node, x, y, z, at) => { if (node.positionX) { set(node.positionX, x, at, .05); set(node.positionY, y, at, .05); set(node.positionZ, z, at, .05); } else node.setPosition?.(x, y, z); };
  /** `flames` and `coals` 0 to about 1; the fire's place and the camera's position and axes. */
  function hearthSound(at, { flames, coals, spot, camera, gust = 0 }) {
    const quick = .06; set(fireGain.gain, Math.min(1.3, flames) * (.62 + .25 * Math.min(1, gust)), at, quick); set(roarTone.frequency, 120 + 120 * flames + 60 * gust, at, quick); set(flutter.gain, .05 + .16 * flames * flames, at, quick); set(glowGain.gain, .05 * coals + .045 * Math.min(1, flames), at, .5);
    place(hearthAt, spot.x, spot.y, spot.z, at); const e = camera.matrixWorld.elements, l = ctx.listener, p = camera.position; if (l.positionX) { for (const [k, v] of [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', -e[8]], ['forwardY', -e[9]], ['forwardZ', -e[10]], ['upX', e[4]], ['upY', e[5]], ['upZ', e[6]]]) set(l[k], v, at, .05); } else { l.setPosition?.(p.x, p.y, p.z); l.setOrientation?.(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
  }
  // Who sings when, and how long they rest between songs. The bush warbler finds its song again in February and drops it in August.
  const due = {}, spring = d => d > 300 || d < 135, casts = {
    warbler: s => [spring(s.date) ? s.light * (1 - s.rain) : 0, 11, 26], chak: s => [spring(s.date) ? 0 : s.light * (1 - s.rain), 16, 40], kite: s => [s.light * (1 - s.rain), 24, 60], swallow: s => [s.light * (1 - s.rain), 9, 22], wagtail: s => [s.light, 13, 32], kingfisher: s => [s.light * (1 - s.rain * .5), 30, 75], redstart: s => [s.light, 18, 44], tit: s => [s.light * (1 - s.rain), 8, 21], whiteeye: s => [s.light * (1 - s.rain) * (1 - s.dusk), 13, 34], sparrow: s => [s.light * (1 - s.rain * .7), 5, 15], dove: s => [s.light * (1 - s.rain), 28, 60],
    crow: s => [Math.max(s.dusk, .35 * s.light) * (1 - s.rain), 15, 34], frog: s => [s.night * (1 - s.rain * .5), 7, 19], owl: s => [s.night * (1 - s.rain), 26, 62], plop: s => [s.near * .8, 9, 26], chime: s => [step(.45, 1.5, s.wind) * s.home, 1.1, 5],
  };
  // Whoever is heard is somewhere to be seen, and moves its bill. Only these also call from the woods, where nobody sees them.
  const LONG = { warbler: 1.9, chak: 2, tit: 2, whiteeye: 1.6, sparrow: 1.4, dove: 5, crow: 1.9, owl: 2, kite: 2, crane: 3.6, wagtail: .9, kingfisher: .6, swallow: 1.6, goose: 2, redstart: 1.9 }, WOODS = new Set(['warbler', 'dove', 'crow', 'owl']), AS = { chak: 'warbler' };
  const set = (param, value, at, ease = .5) => param.setTargetAtTime(value, at, ease);
  /** `state` holds day, night, rain, mist, wind, gust, river, distance and bearing to the water, bearing of the view. */
  function tick(at, state) {
    const { warm = 1, night = 0, rain = 0, mist = 0, wind = .5, gust = 0, river = .8, day = .24, distance = 8, bearing = 0, yaw = 0, home = 0, date = 0, singer = null, flood = 0 } = state, close = 1 / (1 + (distance / 9) ** 1.7), blow = wind * .7 + Math.abs(gust) * .5;
    set(riverGain.gain, (.03 + .36 * close) * (.30 + .55 * Math.min(1.7, river)) * (1 + rain * .2 + flood * .8), at); set(riverPan.pan, bearing * .65 * step(1, 7, distance), at, .3); set(riverTone.frequency, 900 + 7500 * close, at); set(hiss.gain, .05 + .16 * river, at); if (loops.brook) set(loops.brook.playbackRate, .88 + .16 * river - .16 * flood, at, 1);
    set(windGain.gain, .06 + .30 * blow ** 1.4 * (1 - mist * .4), at, .7); set(windTone.frequency, 210 + 260 * blow, at, .8); set(howlGain.gain, .10 * step(1.0, 2.3, blow), at, .9); set(howlTone.frequency, 480 + 330 * blow, at, 1.2);
    set(leafGain.gain, .02 + .30 * step(.15, 1.9, blow), at, .45); set(rainGain.gain, rain * .52, at, .9); set(nightGain.gain, .85 * step(.12, .95, night) * warm * (1 - rain * .75) * (1 - mist * .25), at, 2); set(wet.gain, 1 + mist * .5, at, 2);
    const s = { light: (1 - step(.2, .65, night)) * (.25 + .75 * warm), night: step(.45, .95, night), rain, wind: blow, near: close, dusk: step(.60, .68, day) * (1 - step(.86, .93, day)), home, date };
    for (const name in casts) {
      const [chance, least, most] = casts[name](s); if (due[name] === undefined) due[name] = at + between(1.5, least + 5); if (at < due[name]) continue; due[name] = at + between(least, most); if (rand() > chance) continue;
      let from = { pan: name === 'plop' ? bearing * .7 : Math.sin(rand() * TAU - yaw) * .85, far: between(.25, .95) };
      if (singer && LONG[name]) { const heard = singer(AS[name] ?? name, LONG[name]); if (heard) from = heard; else if (WOODS.has(name) && rand() < .5) from.far = between(.75, 1); else { due[name] = at + between(3, 9); continue; } }
      songs[name](at + .05, from);
    }
  }
  return { tick, songs, flurry, footstep, tackle, crack, hearthSound, master, hall };
}

/** The live soundscape: silent until the first touch, quiet under music, asleep in a hidden tab. */
export function makeAmbience() {
  let ctx = null, nature = null, people = null, bell = null, land = null, shell = null, output = null, music = false, since = 1, listeners = [];
  const saved = (() => { try { return JSON.parse(localStorage.getItem('safe-place-nature') || 'null'); } catch { return null; } })(), quiet = new URLSearchParams(location.search).has('capture');
  let volume = clamp(Number.isFinite(saved?.volume) ? saved.volume : .55), on = saved?.on !== false && !quiet;
  const loud = () => on ? volume * volume * 1.5 * (music ? .30 : 1) : 0, settle = (ease = .5) => { if (ctx) output.gain.setTargetAtTime(loud(), ctx.currentTime, ease); };
  const store = () => { try { localStorage.setItem('safe-place-nature', JSON.stringify({ volume, on })); } catch {} for (const f of listeners) f(); };
  function start() {
    if (!on || ctx || quiet) { if (on && ctx && ctx.state !== 'running' && !document.hidden) ctx.resume(); return; }
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
    ctx = new Context({ latencyHint: 'playback' }); const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -14; guard.ratio.value = 5; guard.attack.value = .004; guard.connect(ctx.destination);
    output = ctx.createGain(); output.gain.value = 0; output.connect(guard);
    // The loops are computed a few milliseconds at a time, between frames, so nothing stutters.
    const queue = [], next = () => { const until = performance.now() + 5; while (queue.length && performance.now() < until) if (queue[0].next().done) queue.shift(); if (queue.length) setTimeout(next, 24); };
    // Walls: outdoors, wide open; under a roof the river, wind and rain come through dulled.
    shell = ctx.createBiquadFilter(); shell.type = 'lowpass'; shell.frequency.value = 20000; shell.Q.value = .3; shell.connect(output); bell = hourBell(ctx, output, { at: bellAt, fine: !build.lite, later: work => queue.push(work) }); bell.land = land; nature = natureSounds(ctx, shell, { later: work => queue.push(work) }); people = villageSounds(ctx, output, nature.hall, { fine: !build.lite, voices: build.lite ? 10 : 18 }); setTimeout(next, 60); settle(2.2);
  }
  for (const type of ['pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(type, start, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
  window.addEventListener('anshu:music-state', event => { music = !!event.detail.playing; settle(1.2); });
  return {
    get volume() { return volume; }, set volume(v) { volume = clamp(v); if (volume > 0) on = true; start(); settle(.08); store(); },
    get on() { return on; }, set on(v) { on = !!v; if (on && volume < .02) volume = .55; start(); if (ctx && on) ctx.resume(); settle(.25); store(); },
    /** Nature sounds are switched off, or turned down to nothing. */ get muted() { return !on || volume < .02; },
    get running() { return !!ctx && ctx.state === 'running'; }, onChange(f) { listeners.push(f); f(); },
    footstep(soaked) { if (nature && on && ctx.state === 'running') nature.footstep(ctx.currentTime + .01, soaked); },
    /** Lightning's other half, once it has travelled here. */
    thunder(bolt) { if (people && on && ctx.state === 'running') people.thunder(bolt); },
    /** The hills and roofs the hour bell has to come over: { height(x, z), roofs }. */
    set land(v) { land = v; if (bell) bell.land = v; },
    /** The hour bell is struck: `stroke` from hourbell.js. */
    toll(stroke) { if (bell && on && ctx.state === 'running') bell.strike(stroke.soft); },
    /** How the bell reaches the ear just now, for whoever wants to know. */
    get bell() { return bell; },
    tackle(kind, much = 1) { if (nature && on && ctx.state === 'running') nature.tackle[kind](ctx.currentTime + .005, much); },
    /** Something a bird did: `name` is a song, 'plop', or 'flutter' for wings; `from`: { pan, far }. */
    bird(name, from, much = 1) { if (!nature || !on || ctx.state !== 'running') return; const at = ctx.currentTime + .01; if (name === 'flutter') nature.flurry(at, from, much); else if (name === 'plop') nature.tackle.plop(at, much * (1 - from.far)); else nature.songs[name]?.(at, from); },
    crack(strength) { if (nature && on && ctx.state === 'running') nature.crack(ctx.currentTime + .005, strength); },
    update(dt, state) {
      // What rang while nobody could hear it is not made up for later.
      if (!nature || !on || ctx.state !== 'running') { state.village?.temple.events.splice(0); state.village?.anglers.events.splice(0); return; } if (state.fire) nature.hearthSound(ctx.currentTime, { ...state.fire, camera: state.camera, gust: state.gust });
      if ((since += dt) < .125) return; since = 0;
      const { camera } = state, e = camera.matrixWorld.elements, p = camera.position; let best = 1e9, bx = 0, bz = 0;
      for (let k = -4; k <= 4; k++) { const z = clamp(p.z + k * 4, -70, 45), x = riverX(z), w = riverWidth(z), dx = Math.sign(x - p.x) * Math.max(0, Math.abs(x - p.x) - w), d = Math.hypot(dx, z - p.z); if (d < best) { best = d; bx = dx; bz = z - p.z; } }
      const length = Math.hypot(bx, bz) || 1, home = 1 / (1 + (Math.hypot(p.x + 18, p.z + 17) / 11) ** 2);
      shell.frequency.setTargetAtTime(state.under ? 430 : state.indoor ? 1500 : 20000, ctx.currentTime, state.under ? .05 : .25); if (state.world) { people.tick({ ...state, music }); bell.hear(p, { volume: state.world.bell?.volume, indoor: state.indoor, snow: state.world.climate?.snow, gust: state.gust }); } nature.tick(ctx.currentTime, { ...state, distance: Math.hypot(best, Math.max(0, p.y - 1.5) * .8), bearing: (bx * e[0] + bz * e[2]) / length, yaw: Math.atan2(e[8], e[10]), home });
    },
  };
}
