// A grilled fish, mouthful by mouthful: when each bite falls, how big it is, how long it is chewed and where the eyes go meanwhile.
// All of it follows from the fish itself, so whoever eats it and every friend at the same fire work out the same meal, and only the
// time has to be told. The hands that carry it out are in skewers.js; where the teeth went, trout.js shows.
import { chewing } from './face.js';
import { CHILLI } from './seasoning.js';
import { GOLDEN, DARK, BURNT } from './roast.js';

const { min, max, sin, ceil, floor, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), rise = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Rises from a to b, stays, and is gone again between c and d. */
const span = (x, a, b, c, d) => rise(x, a, b) * (1 - rise(x, c, d)), part = x => x - floor(x), chance = (seed, n) => part(sin(seed * 127.1 + n * 311.7) * 43758.5453);

// ── Where the teeth go ───────────────────────────────────────────────────────
// Along the back from the shoulder to the tail, then, turned over, along the belly and home again. Two rows of bites side by side
// between head and tail, none as wide as the next. The shader reckons with the same few lines.
export const HEADWARD = .27, TAILWARD = -.35;                  // on a fish 1.06 long, as in trout.js: what lies between is eaten
const SPAN = HEADWARD - TAILWARD, WAVER = .040, WIDER = 1.16, DEEP = .10;
/** Where one mouthful ends and the next begins, of `n` in a row. */
const edge = (i, n, seed) => HEADWARD - SPAN * i / n + (i < .5 || i > n - .5 ? 0 : WAVER * sin(seed * 6.2832 + i * 2.4));
/** `uneaten(z, eaten)`: how far up, and how far down, there is still fish at this place. `eaten` is bites gone, the fish's own number, bites in all. */
export const UNEATEN = `
  float edge(float i,float n,float s){return ${HEADWARD}-${SPAN.toFixed(2)}*i/n+(i<.5||i>n-.5?0.:${WAVER.toFixed(3)}*sin(s*6.2832+i*2.4));}
  float carved(float z,float from,float to,float n,float s){float low=1.;for(int k=0;k<4;k++){float i=float(k);if(i>n-.5)break;if(i<from-.5||i>to-.5)continue;float a=edge(i,n,s),b=edge(i+1.,n,s),u=abs(z-(a+b)*.5)/((a-b)*.5*${WIDER});if(u<1.)low=min(low,.0065+.005*sin(s*40.+i*3.)+${DEEP.toFixed(2)}*(1.-pow(1.-u*u*u*u,.25)));}return low;}
  vec2 uneaten(float z,vec3 eaten){float up=ceil(eaten.z*.5),down=eaten.z-up;return vec2(carved(z,0.,min(eaten.x,up),up,eaten.y),-carved(z,down-max(0.,eaten.x-up),down,down,eaten.y+.37));}`;

/** A small fish is gone in five bites, a big one takes seven. */
export const mouthfuls = length => length < 22 ? 5 : length < 34 ? 6 : 7;
const TAKE = .45, NEARER = 1.25, RAISE = .62, SINK = .12;       // seconds: to the stick, up to the face, from the lap to the lips; from the bite to the first chew
/** The whole meal ahead of time. */
export function makeMeal({ kind, length, slot = 0, mix = 0 }) {
  const seed = part(kind * .1373 + length * .0731 + slot * .3917 + .11), count = mouthfuls(length), up = ceil(count / 2), hot = mix & CHILLI ? 1 : 0, bites = [], events = [], add = (at, kind, much = 1) => events.push({ at, kind, much });
  const puffs = [[NEARER + .15, .80]]; if (length > 26 || chance(seed, 1) > .45) puffs.push([NEARER + 1.22, .55]); let at = puffs.at(-1)[0] + puffs.at(-1)[1] + .62;
  for (let i = 0; i < count; i++) {
    const back = i < up, n = back ? up : count - up, k = back ? i : count - 1 - i, s = back ? seed : seed + .37, a = edge(k, n, s), b = edge(k + 1, n, s), size = (a - b) / (SPAN / count * 2);
    // A big mouthful takes longer, the last ones are only picked off the bones.
    const chew = 1.5 + 1.25 * size + .9 * chance(seed, i + 2) - (i === count - 1 ? .5 : 0), until = at + SINK + chew, heat = hot && i > 0 && (i % 2 || i === count - 1) ? .62 : 0, rest = .12 + .75 * chance(seed, i + 20) ** 2 + (i % 3 === 1 ? .35 : 0) + heat, looks = ['fish', 'fire', 'friend', 'friend', 'fire'];
    bites.push({ at, back, z: (a + b) / 2, size, chew, until, heat, pace: 7.5 + 1.9 * chance(seed, i + 40), look: i === 0 ? 'fish' : looks[floor(chance(seed, i + 60) * 5)], next: until + rest + RAISE }); at = until + rest + RAISE;
  }
  const last = bites[count - 1].until, wipe = last + .30 + bites[count - 1].heat, drop = wipe + 1.15, meal = { seed, count, bites, puffs, hot, wipe, drop, end: drop + .95, events };
  for (const [t, long] of puffs) add(t, 'blow', long);
  bites.forEach((b, i) => {
    add(b.at, 'bite', clamp(.45 + .5 * b.size)); for (let k = 0; ; k++) { const since = ((2 * k + .93) * PI - seed * 5) / b.pace; if (since > b.chew - .5) break; if (since > .2) add(b.at + SINK + since, 'chew', (.55 + .45 * chance(seed, i * 9 + k)) * (1 - .5 * since / b.chew)); }
    add(b.until - .12, 'swallow', clamp(.5 + .4 * b.size)); if (b.heat) add(b.until + .16, 'breath', min(1, .45 + .15 * i));
  });
  add(wipe + .30, 'wipe'); add(drop + .42, 'drop'); events.sort((p, q) => p.at - q.at); return meal;
}
/** Whoever is hungry goes on to the next bite: the moment to go to from `t`, never back. What is in the mouth is swallowed first. */
export function hurry(meal, t) {
  const first = meal.bites[0].at - RAISE; if (t < first) return max(t, first); const i = meal.bites.findLastIndex(b => t >= b.at); if (i < 0) return t; const b = meal.bites[i], swallow = b.until - .38; if (t < b.at + .95) return t; if (t < swallow) return swallow;
  return i < meal.count - 1 ? max(t, b.next - RAISE) : t;
}

/** How it tastes, from what the fire did to it: from 0 to 1 how good, and how far from it. */
export function taste({ left, right }) { const least = min(left, right), most = max(left, right), good = least >= GOLDEN * .9 && most <= DARK ? 1 : 0, off = clamp(max((most - DARK) / (BURNT - DARK), (.62 - least) / .30)); return { good: good * (1 - off), off, burnt: most > DARK }; }

/**
 * The meal at `t` seconds. `bites` are gone; `near` runs from 0, in the lap, over .62, before the lips, to 1, between the teeth;
 * `sink` is how deep they are in, `tug` how the piece comes off; `roll` 1 turns the belly to the mouth. `gaze` is what is looked at
 * and `heed` how much. The rest is the face, as face.js wants it.
 */
export function moment(meal, t, like = { good: 1, off: 0 }, m = {}) {
  const { bites } = meal; let i = -1; while (i + 1 < bites.length && t >= bites[i + 1].at) i++; const b = bites[i], next = bites[i + 1];
  Object.assign(m, { bites: i + 1, near: 0, sink: 0, tug: 0, roll: 0, gaze: 'fish', heed: 0, blow: 0, nod: 0, shake: 0, wipe: 0, across: 0, drop: 0, luck: meal.seed, jaw: 0, smile: 0, round: 0, brow: 0, cheek: 0, press: 0, swallow: 0, tilt: 0, closed: 0, squint: 0, target: bites[0] });
  if (!b) {
    // Up from the fire, and first of all it is hot.
    m.near = .62 * rise(t, TAKE, NEARER) + .38 * rise(t, next.at - .50, next.at - .03); m.jaw = rise(t, next.at - .36, next.at - .08);
    for (const [at, long] of meal.puffs) { const full = span(t, at - .34, at - .06, at, at + .12), out = span(t, at, at + .10, at + long - .16, at + long); m.cheek = max(m.cheek, 1.3 * full + .5 * out); m.round = max(m.round, out); m.jaw = max(m.jaw, .10 * full + .16 * out); m.blow = max(m.blow, out); m.brow = max(m.brow, .35 * full); m.nod += .05 * out - .05 * full; } return m;
  }
  const since = t - b.at, last = !next, away = rise(since, .30, .98); m.target = since > .7 && next ? next : b; m.roll = b.back ? next && !next.back ? rise(since, 1.15, 1.85) : 0 : 1;
  m.near = max(1 - away, next ? rise(t, next.at - RAISE, next.at - .04) : 0); m.sink = span(since, -.01, .06, .10, .30); m.tug = span(since, .06, .20, .26, .62);
  // The jaw shuts fast, and opens again just before the next bite.
  m.jaw = max(1 - rise(since, 0, .09), next ? (.72 + .28 * min(1, next.size)) * rise(t, next.at - .36, next.at - .06) : 0); m.nod = -.10 * m.tug + .06 * chewing(m, since - SINK, b.chew, b.pace); m.cheek *= 1.25 + .45 * sin((since - SINK) * b.pace * .5 + 1);
  const busy = rise(since, .9, 1.35) * (next ? 1 - rise(t, b.next - RAISE - .22, b.next - RAISE + .05) : 1 - rise(t, meal.wipe - .2, meal.wipe)); m.gaze = b.look; m.heed = busy;
  // What it is like: most of all the first time, later only now and then.
  const often = i === 0 ? 1 : i % 2 ? .45 : .75, felt = span(since, .55, .95, min(b.chew - .3, 2.3), b.chew + .2) * often;
  m.smile = .75 * felt * like.good + .10 * like.good - .80 * felt * like.off; m.brow = felt * (.45 * like.good - .55 * like.off); m.tilt = felt * like.off; m.closed = like.good * (i === 0 || i === 3 ? span(since, .85, 1.15, 1.9, 2.3) : 0); m.squint = max(.35 * felt * like.good, .8 * felt * like.off); m.nod += felt * (.05 * like.good * sin(since * 3.2) - .05 * like.off); m.shake = felt * like.off * .13 * sin(since * 8.5);
  if (b.heat) { const hot = span(t, b.until + .10, b.until + .22, b.until + .50, b.until + .72); m.jaw = max(m.jaw, .42 * hot); m.round = max(m.round, .45 * hot); m.brow = max(m.brow, .85 * hot); m.nod -= .07 * hot; m.smile *= 1 - hot; m.closed *= 1 - hot; }
  if (last) { m.wipe = span(t, meal.wipe, meal.wipe + .28, meal.wipe + .92, meal.wipe + 1.25); m.across = rise(t, meal.wipe + .28, meal.wipe + .90); m.press = max(m.press, m.wipe); m.drop = rise(t, meal.drop, meal.drop + .42); if (t > meal.drop - .15) { m.gaze = 'fire'; m.heed = 1; } m.smile = max(m.smile, .5 * like.good * rise(t, meal.wipe + .9, meal.wipe + 1.3)); }
  return m;
}
