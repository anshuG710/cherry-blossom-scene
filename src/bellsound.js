// The voice of the hour bell, and its way through the valley. No recording: one stroke is computed from how a bonshō
// rings, and what the land, the air, the roofs and the distance do to it is worked out for wherever you stand.
//
// The Japanese name three parts of the sound. Atari, the stroke: a soft wooden thud and a crowd of high partials that are
// gone within a second. Oshi, the push: the octave and the tenth above the hum, which carry over the fields for some ten
// seconds. Okuri, the sending off: the hum alone, for the better part of a minute, slowly swelling and fading, because
// no cast bell is quite round and its lowest note is really two, a fraction of a hertz apart.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** The hum, in hertz, as measured on a temple bell of this size. */
export const HUM = 127.9;
/** Every partial: times the hum, how loud, seconds until it has fallen by 60 dB, and how far apart its two halves are (Hz). */
export const PARTIALS = [
  [1, .62, 43, .4], [2.003, 1, 13.5, .5], [2.514, .66, 9.5, .9], [3.12, .30, 6.4, 1.1], [3.78, .30, 4.8, .8], [4.57, .28, 3.5, 1.4], [5.41, .20, 2.6, 1.7], [6.28, .19, 2.0, 1.2],
  [7.27, .14, 1.5, 2.1], [8.31, .12, 1.15, 2.6], [9.44, .10, .85, 2.2], [10.7, .08, .65, 3.1], [12.2, .065, .48, 2.8], [14.1, .05, .36, 3.6], [17.3, .035, .26, 4.2], [21.2, .025, .19, 5],
];
/** How long a computed stroke is. The hum has then sunk under the sound of the river. */
export const LASTS = 28;
const SOUND = 343, RATE = 16000;

/** One stroke of the bell, worked out a slice at a time. Peak 1. */
export function* castStroke(ctx, seconds = LASTS, rate = RATE) {
  const n = Math.floor(seconds * rate), buffer = ctx.createBuffer(1, n, rate), data = buffer.getChannelData(0), rand = dice(1656);
  for (const [times, loud, dies, split] of PARTIALS) {
    // Each partial is two slightly different ones, the second weaker: together they beat.
    for (const [f, amp] of [[HUM * times, loud], [HUM * times + split, loud * .5]]) {
      const turn = TAU * f / rate, fall = Math.exp(-6.9078 / (dies * rate)), c = Math.cos(turn) * fall, s = Math.sin(turn) * fall, from = rand() * TAU, last = Math.min(n, Math.ceil(dies * rate * 1.25)), soft = 1 - Math.exp(-1 / (rate * (.0025 + .004 / Math.sqrt(times))));
      let x = Math.cos(from) * amp, y = Math.sin(from) * amp, rise = 0;
      for (let i = 0; i < last; i++) { const t = x * c - y * s; y = x * s + y * c; x = t; rise += (1 - rise) * soft; data[i] += y * rise; if (i % 60000 === 59999) yield; }
      yield;
    }
  }
  // The log's own knock against the lotus: dull, and over at once.
  { let low = 0, slow = 0; for (let i = 0, end = Math.min(n, rate * .16 | 0); i < end; i++) { const t = i / rate; low += (rand() * 2 - 1 - low) * .22; slow += (low - slow) * .05; data[i] += (low - slow) * 1.5 * Math.exp(-t * 46) * (1 - Math.exp(-t * 420)); } }
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(data[i])); const fade = Math.floor(rate * Math.min(6, seconds * .3));
  for (let i = 0; i < n; i++) data[i] *= (n - i < fade ? smooth(0, fade, n - i) : 1) / top;
  return buffer;
}

/** What the valley sends back: a few separate echoes off the hillsides, then a long dark tail out of the woods. */
export function* valley(ctx, seconds = 5) {
  const rate = ctx.sampleRate, n = Math.floor(rate * seconds), buffer = ctx.createBuffer(2, n, rate), rand = dice(224), fall = 6.9078 / (seconds * .92);
  for (let ear = 0; ear < 2; ear++) {
    const data = buffer.getChannelData(ear); let low = 0;
    for (let i = 0; i < n; i++) { const t = i / rate, dark = .34 * Math.exp(-t * 1.5) + .035; low += (rand() * 2 - 1 - low) * dark; data[i] = low / Math.sqrt(dark) * Math.exp(-t * fall) * smooth(.02, .5, t) * .5 * smooth(seconds, seconds - .4, t); if (i % 30000 === 29999) yield; }
    // Across the river, the far slopes, Fuji's foot: later, wider, duller, and to one side.
    for (const [at, loud, wide, side, dull] of [[.36, 1, .05, -.5, .3], [.71, .8, .08, .6, .2], [1.18, .62, .13, -.2, .14], [1.86, .42, .2, .4, .09]]) {
      if (at + wide * 2 > seconds) continue; const from = Math.floor(at * rate), wideN = Math.floor(wide * 2 * rate), gain = loud * (ear ? 1 + side * .6 : 1 - side * .6); let l = 0;
      for (let i = 0; i < wideN; i++) { l += (rand() * 2 - 1 - l) * dull; data[from + i] += l / Math.sqrt(dull) * gain * Math.sin(Math.PI * i / wideN) ** 2; } yield;
    }
  }
  return buffer;
}

/** What an edge takes from a sound that has to bend round it, in dB. `n`: Fresnel number, below 0 while there is still a line of sight. */
export const bend = n => n <= -.3 ? 0 : n <= 0 ? 4.8 * (1 + n / .3) ** 2 : Math.min(24, 10 * Math.log10(3 + 20 * n));
const LOW = SOUND / 160, HIGH = SOUND / 900;                  // wavelengths of the hum and of the stroke's edge, in metres
/** An edge `over` metres above the straight line, `a` metres from the ear and `b` from the bell. */
const edge = (over, a, b, wave) => bend(Math.sign(over) * over * over * (1 / Math.max(1, a) + 1 / Math.max(1, b)) / wave);

/**
 * What stands between an ear and the bell, in dB lost by the low and by the high part of the sound: the worst brow of the
 * land on the way, and the worst house, round which the sound may come over the roof or past the walls.
 * `height(x, z)` is the land, `roofs` a list of [x, z, reach, height].
 */
export function shade(ear, bell, height, roofs = []) {
  const dx = bell.x - ear.x, dz = bell.z - ear.z, far = Math.hypot(dx, dz) || 1, rise = bell.y - ear.y; let low = 0, high = 0, roofLow = 0, roofHigh = 0;
  if (height) for (let i = 1; i < 40; i++) {
    const t = (i / 40) ** 1.25, a = far * t, b = far - a; if (b < 9) break; const over = height(ear.x + dx * t, ear.z + dz * t) - (ear.y + rise * t); if (over < -30) continue;
    low = Math.max(low, edge(over, a, b, LOW)); high = Math.max(high, edge(over, a, b, HIGH));
  }
  for (const [x, z, reach, tall] of roofs) {
    const along = ((x - ear.x) * dx + (z - ear.z) * dz) / far; if (along < 0 || along > 90 || along > far) continue;
    const wall = reach * .62, beside = wall - Math.abs((x - ear.x) * dz - (z - ear.z) * dx) / far; if (beside < -8) continue;
    const over = (height ? height(x, z) : 0) + tall * .82 - (ear.y + rise * along / far), least = Math.min(over, beside); if (over < -8 || along < wall * .7 && beside > 0) continue;
    roofLow = Math.max(roofLow, edge(least, along, far - along, LOW)); roofHigh = Math.max(roofHigh, edge(least, along, far - along, HIGH));
  }
  // Land and house together: the lesser of the two counts half.
  const both = (p, q) => Math.max(p, q) + Math.min(p, q) * .5; return { low: both(low, roofLow), high: both(high, roofHigh) };
}

/**
 * The bell on an audio context. Stroke → how hard it was struck → air → what stands in the way → its place in the valley;
 * and beside that way the echo, which hardly fades with distance and so takes over the farther you are. All of it ends in `out`.
 * `later` works off generators between frames; `fine` is for machines that can afford head-related panning and a long echo.
 */
export function hourBell(ctx, out, { at, fine = true, later = work => { while (!work.next().done); } } = {}) {
  const db = v => 10 ** (-v / 20), gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .4; if (to) b.connect(to); return b; };
  const roof = gain(1, out), door = filter('lowpass', 20000, roof), place = ctx.createPanner(), level = gain(1, place), shelf = filter('highshelf', 520, level), air = filter('lowpass', 9000, shelf), bus = gain(1, air); place.connect(door);
  place.panningModel = fine ? 'HRTF' : 'equalpower'; place.distanceModel = 'inverse'; place.refDistance = 45; place.rolloffFactor = 1; place.maxDistance = 4000;
  if (place.positionX) { place.positionX.value = at.x; place.positionY.value = at.y; place.positionZ.value = at.z; } else place.setPosition(at.x, at.y, at.z);
  let stroke = null, echo = null, busy = 0, clock = 0, land = null, heard = { distance: 250, low: 0, high: 0, indoor: false };
  const send = gain(0); let wet = null;
  later((function* () { stroke = yield* castStroke(ctx); })());
  if (ctx.createConvolver) later((function* () { const buffer = yield* valley(ctx, fine ? 5.2 : 2.6); echo = ctx.createConvolver(); echo.buffer = buffer; wet = gain(1, door); send.connect(echo); echo.connect(wet); bus.connect(send); })());

  const bell = {
    /** Strokes still sounding. */
    get ringing() { return ctx.currentTime < busy; }, get ready() { return !!stroke; }, get heard() { return heard; },
    /** The land and the roofs the sound has to come over. */
    set land(v) { land = v; },
    /** Where the ear is now. `volume` 0–1 is the bell's own loudness; `indoor` a roof overhead; `snow` 0–1 swallows the echo; `gust` the wind that carries it. */
    hear(ear, { volume = .8, indoor = false, snow = 0, gust = 0 } = {}, ease = .18) {
      const now = ctx.currentTime, d = Math.hypot(ear.x - at.x, ear.y - at.y, ear.z - at.z), { low, high } = shade(ear, at, land?.height, indoor ? [] : land?.roofs), set = (p, v) => ease ? p.setTargetAtTime(v, now, ease) : p.setValueAtTime(v, now);
      heard = { distance: d, low, high, indoor }; clock += .125;
      // Over a few hundred metres the wind makes a bell come and go.
      const carried = 1 + .16 * Math.min(1, gust) * smooth(60, 260, d) * (Math.sin(clock * .9) * .6 + Math.sin(clock * 2.3 + 1) * .4);
      set(bus.gain, volume * volume * 2); set(air.frequency, 6500 / (1 + d / 75)); set(shelf.gain, -(high - low)); set(level.gain, db(low) * carried);
      set(send.gain, .17 / (1 + d / 200) * (1 - snow * .55)); set(door.frequency, indoor ? 620 : 20000); set(roof.gain, indoor ? .42 : 1);
    },
    /** One stroke. `soft` 0–1 is how hard: a gentle one is not only quieter but duller. It is heard when the sound has got here. */
    strike(soft = 1) {
      if (!stroke) return 0; const wait = heard.distance / SOUND, now = ctx.currentTime + .005 + wait, hit = filter('lowpass', 500 + 3600 * soft ** 1.5 * (.85 + Math.random() * .3)), force = gain(soft * (.93 + Math.random() * .1)), source = ctx.createBufferSource();
      source.buffer = stroke; source.connect(hit); hit.connect(force); force.connect(bus); source.start(now); busy = Math.max(busy, now + LASTS + 5); source.onended = () => { source.disconnect(); hit.disconnect(); force.disconnect(); }; return wait;
    },
  };
  return bell;
}
