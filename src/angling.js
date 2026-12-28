// The play of fishing without its pictures: when a koi bites, how it fights, and what breaks a line.
export const VARIETIES = ['Kohaku', 'Sanke', 'Yamabuki Ogon', 'Asagi', 'Ayu', 'Yamame', 'Iwana', 'Pond carp'];
/** Four varieties of koi, then the fish of a clear stream: sweetfish, cherry trout and char. Only these fit in a pail, or belong over a fire. */
export const KOI = 4, isKoi = kind => kind < KOI, LENGTHS = { 4: [22, 30], 5: [26, 38], 6: [29, 42], 7: [34, 56] };
/** Weight in kilograms of a well-fed fish of this many centimetres. */
export const weigh = (cm, kind = 0) => (isKoi(kind) ? 1.6e-5 : kind === 7 ? 1.4e-5 : kind === 4 ? 8.4e-6 : 1.08e-5) * cm ** 3;
export const inWords = kilos => kilos < 1 ? `${Math.round(kilos * 100) * 10} g` : `${kilos.toFixed(1)} kg`;
/** What swims up to the bait: a fish for the pail most of the time, and always at first; about every fourth is a koi (null: ecosystem.js picks which). */
export function nextFish(cast, random = Math.random) {
  if (cast > 1 && random() < .27) return null; const kind = KOI + Math.min(2, Math.floor(random() * 3)), [least, most] = LENGTHS[kind];
  return { kind, length: Math.round(least + (most - least) * (random() + random()) / 2) };
}
export const PAILFUL = 5;                                      // as many as have room to swim

/** One visit to the bait, in seconds after the float has settled: it arrives, tastes the bait a few times, then takes it. */
export function visit(random = Math.random, eager = 1) {
  const nibbles = [], arrive = (1.6 + random() * 3.6) / eager; let t = arrive + 2.0;
  for (let n = Math.floor(random() * 3.4); n > 0; n--) { nibbles.push(t); t += 1.0 + random() * 1.5; }
  return { arrive, nibbles, bite: t, hold: 2.4 };
}
export const NIBBLE = .42, EARLY = .3;                          // a nibble's length; how much too soon still counts
export function fishingPhase(time, plan) {
  if (time >= plan.bite + plan.hold) return 'missed';
  if (time >= plan.bite) return 'bite';
  return plan.nibbles.some(t => time >= t && time < t + NIBBLE) ? 'nibble' : 'waiting';
}
export const hooks = (time, plan) => time >= plan.bite - EARLY && time < plan.bite + plan.hold;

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
