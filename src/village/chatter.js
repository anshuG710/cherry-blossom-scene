// Who speaks and who listens. Two people in talk take turns: a sentence or two, a breath of silence, the other one's answer. The
// listener nods along and murmurs now and then, and sometimes both laugh. Each sentence is a row of syllables that mouth and voice share.
import { clamp } from './random.js';

const { sin, cos, max, min, hypot, exp, PI, atan2 } = Math, between = (a, b) => a + (b - a) * Math.random();
/** a i u e o: how far the jaw drops, how round the lips go, how wide they are drawn. */
export const VOWEL = [[.62, 0, .10], [.20, 0, .55], [.18, .75, 0], [.40, 0, .30], [.46, .60, 0]];
/** A sentence of `n` syllables: { beats: [start, length, vowel, stress], long }. Quick or slow by nature, slower towards its end. */
export function sentence(n, rate = 1) {
  const beats = []; let t = 0; for (let i = 0; i < n; i++) { const end = i > n - 3 ? 1.35 : 1, l = between(.09, .17) * end / rate; beats.push([t, l, Math.floor(Math.random() * 5), i % 4 === 0 || Math.random() < .2 ? 1 : .65]); t += l + (i < n - 1 && Math.random() < .13 ? between(.14, .34) : .02); } return { beats, long: t };
}
/** Say something: the mouth follows, and whoever listens to `a.said` can sound it. */
export function say(a, n, more = {}) { const s = sentence(n, .92 + a.luck * .25 + (a.kid ? .1 : 0)); a.saying = { ...s, ...more, t: 0, i: 0 }; a.said = (a.said ?? 0) + 1; return s.long; }
export function laugh(a, long) { a.laughing = { t: 0, long, rate: 4.6 + a.luck * 1.2 }; a.laughed = (a.laughed ?? 0) + 1; }
/** Mouth and breath of whoever is speaking or laughing, into the face values of this frame. */
export function speakUp(a, dt) {
  const s = a.saying; if (s) { s.t += dt; while (s.i < s.beats.length - 1 && s.t >= s.beats[s.i + 1][0]) s.i++; const [at, l, v, stress] = s.beats[s.i], u = (s.t - at) / l, open = u < 0 || u > 1.25 ? 0 : sin(min(1, u / 1.25) * PI) ** .7 * stress, [jaw, round, wide] = VOWEL[v]; a.jaw = max(a.jaw, open * jaw * .85 + .03); a.round = max(a.round, round * open); a.smile = max(a.smile, wide * open * .6 + (s.glad ?? 0) * .3); a.speak = max(a.speak, .6 + .4 * open); a.brow = max(a.brow, stress === 1 ? open * .5 : 0); if (s.t > s.long + .1) a.saying = null; }
  const h = a.laughing; if (h) { h.t += dt; const g = min(1, h.t / .3) * clamp((h.long - h.t) / .7), shake = max(0, sin(h.t * h.rate * 2 * PI)); a.jaw = max(a.jaw, g * (.30 + .28 * shake)); a.smile = max(a.smile, g); a.cheek = max(a.cheek, g * .8); a.closed = max(a.closed, g * .45); a.giggle = g; a.shake = shake * g; if (h.t > h.long) { a.laughing = null; a.giggle = 0; } } else a.giggle = 0;
}

export function makeChatter() {
  const pairs = new Map();
  /** One turn after another for every pair in talk. */
  function update(dt, actors, of) {
    for (const [key, c] of pairs) c.alive = false;
    for (const a of actors) {
      a.talk = a.talkWith = null; if (!a.here || !a.p.talk || a.p.moving) continue; const b = of(a.p.talk); if (!b?.here || b.p.talk !== a.p.id || b.p.moving) continue; a.talkWith = b; if (a.p.id > b.p.id) continue;
      const key = a.p.id + b.p.id; let c = pairs.get(key); if (!c) pairs.set(key, c = { who: a, left: between(.4, 1.6), mode: 'gap', turns: 0 }); c.alive = true; const close = hypot(a.x - b.x, a.z - b.z) < 2.6 && !a.trail.length && !b.trail.length, ear = c.who === a ? b : a; c.left -= dt;
      if (!close) { c.mode = 'gap'; c.left = .5; continue; }
      if (c.mode === 'say' && !c.murmured && c.left < c.long * .55 && c.long > 2.4) { c.murmured = true; if (Math.random() < .6) say(ear, 1 + Math.floor(Math.random() * 2), { quiet: true }); }
      if (c.left <= 0) {
        const glad = (a.mood + b.mood) / 2; if (c.mode === 'say') { c.mode = 'gap'; c.left = between(.12, .65); if (Math.random() < .06 + glad * .16 + (a.kid || b.kid ? .12 : 0)) { c.mode = 'laugh'; c.left = between(1.3, 2.9); laugh(c.who, c.left * between(.6, 1)); laugh(ear, c.left * between(.7, 1.1)); } if (Math.random() < .84) c.who = ear; }
        else { const n = Math.floor(between(3, 9) + (Math.random() < .4 ? between(4, 14) : 0)); c.mode = 'say'; c.long = c.left = say(c.who, n, { glad }) + .1; c.murmured = false; c.turns++; }
      }
      a.talk = b.talk = c;
    }
    // A class is spoken to, and children at play call and laugh.
    for (const a of actors) { const p = a.p, loud = a.here && !a.talk && !p.moving && p.doing && (p.pose === 'teach' ? 1 : p.pose === 'play' && a.kid ? 2 : 0); if (!loud || a.saying || a.laughing) continue; a.hush = (a.hush ?? between(0, 3)) - dt; if (a.hush > 0) continue; if (loud === 2 && Math.random() < .5) laugh(a, between(1, 1.8)); else say(a, Math.floor(loud === 2 ? between(2, 5) : between(6, 17)), { glad: loud === 2 ? 1 : .5 }); a.hush = loud === 2 ? between(1.5, 6) : between(.6, 2.6); }
    for (const [key, c] of pairs) if (!c.alive) pairs.delete(key);
  }
  return { update };
}
/** Where two who talk should stand: near enough to hear, an arm's length and a bit apart. Fills a.shift and a.facing. */
export function meet(a, dt, open) {
  const b = a.talkWith; if (!b || a.sits || a.wants || a.p.wheels && b.sits) { a.facing = null; return; } const px = a.p.x, pz = a.p.z, qx = b.sits || b.p.wheels ? b.x : b.p.x, qz = b.sits || b.p.wheels ? b.z : b.p.z, dx = qx - px, dz = qz - pz, d = hypot(dx, dz) || .01, good = 1.05 + (a.luck + b.luck) * .16 + (b.sits ? .1 : 0) + (a.p.wheels || b.p.wheels ? .25 : 0);
  let go = (d - good) * (b.sits || b.p.wheels ? 1 : .5); go = clamp(go, -.5, 1.05); const tx = dx / d * go, tz = dz / d * go; if (!open || open(px + tx, pz + tz)) { a.shift.x += clamp(tx - a.shift.x, -dt * .7, dt * .7); a.shift.z += clamp(tz - a.shift.z, -dt * .7, dt * .7); }
  // Not quite face to face: most people stand a little turned away from each other.
  a.facing = atan2(b.x - a.x, b.z - a.z) + (a.p.id < b.p.id ? 1 : -1) * (.10 + .18 * ((a.luck + b.luck) % 1));
}
