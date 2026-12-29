// The play of fishing without its pictures: when a koi bites, how it fights, and what breaks a line.
export const VARIETIES = ['Kohaku', 'Sanke', 'Yamabuki Ogon', 'Asagi', 'Ayu', 'Yamame', 'Iwana', 'Pond carp'];
/** Four varieties of koi, then the fish of a clear stream: sweetfish, cherry trout and char, and carp. Only these belong over a fire; a koi may be kept, but nobody grills it. */
export const KOI = 4, isKoi = kind => kind < KOI, LENGTHS = { 4: [22, 30], 5: [26, 38], 6: [29, 42], 7: [34, 56] };
/** Weight in kilograms of a well-fed fish of this many centimetres. */
export const weigh = (cm, kind = 0) => (isKoi(kind) ? 1.6e-5 : kind === 7 ? 1.4e-5 : kind === 4 ? 8.4e-6 : 1.08e-5) * cm ** 3;
export const inWords = kilos => kilos < 1 ? `${Math.round(kilos * 100) * 10} g` : `${kilos.toFixed(1)} kg`;
/** What swims up to the bait: a fish for the fire most of the time, and always at first; about every fourth is a koi (null: ecosystem.js picks which). */
export function nextFish(cast, random = Math.random) {
  if (cast > 1 && random() < .27) return null; const kind = KOI + Math.min(2, Math.floor(random() * 3)), [least, most] = LENGTHS[kind];
  return { kind, length: Math.round(least + (most - least) * (random() + random()) / 2) };
}
// ── The tub ──
// Fish go round and round in it, nose to tail, in two layers; one longer than BIG is as deep as both of them. The stouter a fish,
// the farther its middle keeps from the wall (`reachOf`, metres); GAP is what each leaves free behind its tail, in centimetres.
export const PAILFUL = 5, BIG = 56, GAP = 3, reachOf = cm => Math.min(.26, .318 - .0009 * cm);
/** Where each of these fish swims: `at` in radians round the tub, `deep` 0 below, 1 above, .5 for a big one, `wide` the arc it takes. Null when there is no room for all of them. */
export function berths(lengths) {
  if (lengths.length > PAILFUL) return null; const used = [0, 0], found = [], round = Math.PI * 2;
  for (const i of lengths.map((_, i) => i).sort((a, b) => lengths[b] - lengths[a] || a - b)) {
    const wide = (lengths[i] + GAP) / 100 / reachOf(lengths[i]), big = lengths[i] > BIG, layer = used[1] < used[0] ? 1 : 0, from = big ? Math.max(...used) : used[layer]; if (from + wide > round) return null;
    found[i] = { at: from + wide / 2, wide, deep: big ? .5 : layer }; if (big) used[0] = used[1] = from + wide; else used[layer] = from + wide;
  }
  // What room is left over they share.
  const share = round / Math.max(...used, round / 1.6); for (const f of found) f.at *= share; return found;
}
export const fits = (kept, cm) => berths([...kept, cm]) !== null;
/** The boatman's fare is one fish, whichever it is. The smallest is offered first. */
export const fare = kept => kept.reduce((best, f) => !best || f.length < best.length ? f : best, null);

/** One visit to the bait, in seconds after the float has settled: it arrives, tastes the bait a few times, then takes it. */
export function visit(random = Math.random, eager = 1) {
  const nibbles = [], arrive = (1.6 + random() * 3.6) / eager; let t = arrive + 2.0;
  for (let n = Math.floor(random() * 3.4); n > 0; n--) { nibbles.push(t); t += 1.0 + random() * 1.5; }
  return { arrive, nibbles, bite: t, hold: 2.4 };
}
export const NIBBLE = .42, EARLY = .3;                          // a nibble's length; how much too soon still counts
// A rod that has been set stands in a forked stick with a bell at its tip, and nobody feels the line. So one has longer to
// strike; and more often than not the fish hooks itself against the rest, and then pulls and waits to be reeled in.
export const SETHOLD = 3.8, KEEPS = 20, ITSELF = .7;
export const setPlan = (plan, random = Math.random) => plan.holds !== undefined ? plan : { ...plan, hold: SETHOLD, holds: random() < ITSELF ? KEEPS : 0 };
const over = plan => plan.bite + plan.hold + (plan.holds ?? 0);
export function fishingPhase(time, plan) {
  if (time >= over(plan)) return 'missed';
  if (time >= plan.bite + plan.hold) return 'on';
  if (time >= plan.bite) return 'bite';
  return plan.nibbles.some(t => time >= t && time < t + NIBBLE) ? 'nibble' : 'waiting';
}
export const hooks = (time, plan) => time >= plan.bite - EARLY && time < over(plan);
/** Which of several rods to take up first: the fish that is gone soonest, then a rod whose bait is gone or that was never cast. -1 while all is quiet. */
export function calling(rods) {
  let first = -1, least = Infinity; rods.forEach(({ state, bait = 0, plan }, i) => { const left = state === 'bite' || state === 'on' ? over(plan) - bait : state === 'bare' ? 1e3 : state === 'dry' ? 2e3 : Infinity; if (left < least) { least = left; first = i; } }); return first;
}
/** What the sign over a rod says, and how loudly: 0 not at all, 1 for one's information, 2 now. */
export const SIGNS = { waiting: ['waiting', 0], nibble: ['Nibbling…', 1], bite: ['Strike!', 2], on: ['Reel!', 2], bare: ['Bait gone', 1], dry: ['not cast', 0], reel: ['Reel!', 2], run: ['Let go!', 2], tight: ['Too tight!', 2], busy: ['in hand', 0] };
/** The same for the line somebody is playing a fish on. */
export const signOf = duel => duel.tension > .9 ? 'tight' : duel.run && duel.stamina > .2 ? 'run' : 'reel';

/** `size` is about .62 for a small trout, .8 for a small koi and 1.05 for a big one; `distance` is metres of line in the water. */
export const newFight = (size = .9, distance = 4) => ({ size, distance, start: distance, stamina: 1, tension: .3, strain: 0, slack: 0, run: true, turn: 2, side: 1, force: .5, time: 0 });
/**
 * A moment of the fight. The koi runs, rests and slowly tires. Reeling while it runs strains the line; letting go gives it
 * line from the reel; no tension at all for too long lets it shake off the hook. Returns null, 'landed', 'snapped' or 'slipped'.
 */
export function fight(f, dt, pull, random = Math.random) {
  f.time += dt; f.turn -= dt;
  if (f.turn < 0) { f.run = !f.run; f.turn = f.run ? .6 + (.7 + random() * 1.3) * f.stamina : 1.2 + random() * 1.5 + (1 - f.stamina) * 1.4; if (random() < .62) f.side = -f.side; }
  f.force += ((f.run ? 1 : .28) * (.42 + .58 * f.stamina) * f.size - f.force) * Math.min(1, dt * 5);
  const want = pull ? f.force + .30 : f.force * .42;
  f.tension += (want - f.tension) * (1 - Math.exp(-dt * (want > f.tension ? 3.4 : 5.5)));
  f.distance = Math.min(f.start + 1.6, f.distance + dt * (pull ? f.force * .85 - .78 : f.force * (f.run ? .7 : .12)));
  f.stamina = Math.max(0, f.stamina - dt * (.014 + .046 * f.tension));
  f.strain = Math.max(0, f.strain + dt * (f.tension > .9 ? (f.time < 2.6 ? 0 : (f.tension - .9) * 4.6) : -.25));   // a moment's grace after the strike
  f.slack = f.tension < .17 && !pull ? f.slack + dt : 0;
  return f.strain >= 1 ? 'snapped' : f.slack > 4.5 ? 'slipped' : f.distance <= .8 ? 'landed' : null;
}
