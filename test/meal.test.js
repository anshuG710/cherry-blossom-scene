// Seasoning and eating without a picture: how long the hands are busy, what is on the fish when, and a meal that never repeats itself
// yet is the same for everybody who watches it.
import assert from 'node:assert/strict';
import { SPICES, SHELF, PLAIN, SALT, CHILLI, EVERYTHING, chosen, inWords, lasts, strewing } from '../src/seasoning.js';
import { makeMeal, mouthfuls, moment, hurry, taste } from '../src/mouthfuls.js';
import { believe, believeGift } from '../src/company/wire.js';

// ── What goes on it ──
assert.equal(SHELF.length, 6); assert.equal(SHELF.reduce((sum, s) => sum + s.bit, 0), EVERYTHING); assert.deepEqual(new Set(SHELF), new Set(SPICES)); assert.equal(inWords(PLAIN), ''); assert.equal(inWords(CHILLI), 'chilli'); assert.equal(inWords(SALT | CHILLI), 'salt and chilli'); assert.equal(inWords(EVERYTHING), 'salt, chilli, black pepper, turmeric, garlic and lemon');
assert.equal(lasts(PLAIN), 0, 'a plain fish does not keep anybody waiting'); assert(lasts(SALT) < 2.5 && lasts(EVERYTHING) < 5.5, 'quick, even with all of it');
for (let mix = 1; mix <= EVERYTHING; mix++) {
  const hand = {}, seen = new Set(); let on = 0; for (let t = 0; t <= lasts(mix); t += .02) { strewing(mix, t, hand); for (const key of ['dip', 'along', 'sweep', 'other', 'press']) assert(hand[key] >= -1e-9 && hand[key] <= 1 + 1e-9, `${key} ${hand[key]}`); assert(Math.abs(hand.roll) <= 1 + 1e-9); assert.equal(hand.on & on, on, 'nothing that is on it falls off again'); assert.equal(hand.on & ~mix, 0, 'and nothing that was not asked for'); on = hand.on; if (hand.spice) seen.add(hand.spice.name); }
  assert.equal(on, mix); assert.equal(seen.size, chosen(mix).length, 'each has its turn');
}

// ── How it is eaten ──
assert.deepEqual([18, 25, 33, 40].map(mouthfuls), [5, 6, 6, 7]); const like = taste({ left: 1, right: 1 }); assert(like.good > .8 && like.off < .1); assert(taste({ left: .2, right: .2 }).off > .5); assert(taste({ left: 1.9, right: 1.9 }).off > .5); assert(taste({ left: 1.9, right: 1.9 }).burnt);
const fishes = []; for (const kind of [4, 5, 6]) for (const length of [18, 24, 30, 38]) for (const slot of [0, 3]) for (const mix of [0, SALT, CHILLI, EVERYTHING]) fishes.push({ kind, length, slot, mix });
const paces = new Set(); for (const fish of fishes) {
  const meal = makeMeal(fish), n = meal.bites.length, gaps = meal.bites.slice(1).map((b, i) => b.at - meal.bites[i].at); assert.deepEqual(makeMeal(fish), meal, 'friends see the very same meal'); assert.equal(n, mouthfuls(fish.length)); assert(meal.end > 18 && meal.end < 48, `${meal.end.toFixed(1)} s`);
  assert(meal.puffs.length && meal.puffs.every(([at, long]) => at + long < meal.bites[0].at), 'it is hot: blow on it first'); assert(meal.bites[0].chew > 1.2); assert(new Set(meal.bites.map(b => b.size.toFixed(2))).size > 1, 'big bites and small ones'); assert(Math.max(...gaps) - Math.min(...gaps) > .3); paces.add(gaps.map(g => g.toFixed(1)).join());
  assert.equal(meal.bites.some(b => b.heat), !!(fish.mix & CHILLI)); const kinds = kind => meal.events.filter(e => e.kind === kind); assert.equal(kinds('bite').length, n); assert.equal(kinds('swallow').length, n); assert.equal(kinds('breath').length > 0, !!(fish.mix & CHILLI)); assert.equal(kinds('wipe').length, 1); assert.equal(kinds('drop').length, 1); assert(meal.events.every((e, i, all) => e.at <= meal.end && (!i || e.at >= all[i - 1].at)), 'sounds in the order in which they are heard');
  const m = {}, gazes = new Set(); let bites = 0, jaw = 0; for (let t = 0; t < meal.end + 1; t += 1 / 60) { moment(meal, t, like, m); for (const [key, v] of Object.entries(m)) if (typeof v === 'number') assert(Number.isFinite(v), key); assert(m.bites >= bites && m.bites <= bites + 1); if (m.bites > bites) { assert(jaw > .6, 'the jaw was open'); assert(m.near > .9, 'and the fish at the lips'); } bites = m.bites; jaw = m.jaw; if (m.heed > .5) gazes.add(m.gaze); } assert.equal(bites, n); assert(gazes.size > 1, 'the eyes wander in between');
  for (const e of kinds('chew')) assert(meal.bites.some(b => e.at > b.at && e.at < b.until), 'nobody chews with an empty mouth'); for (const e of kinds('bite')) assert(meal.bites.some(b => Math.abs(b.at - e.at) < .02));
  let t = 0, presses = 0; for (let k = 0; t < meal.end && k < 9e3; k++) { t += 1 / 30; if (k % 12 === 0) { const to = hurry(meal, t); assert(to >= t, 'never back'); assert(moment(meal, to, like, m).bites <= moment(meal, t, like, {}).bites + 1, 'no bite is left out'); presses++; t = to; } } assert(presses > n);
}
assert(paces.size > fishes.length / 4, 'no two meals have the same beat');

// ── On the wire ──
const who = { visible: true, seated: false, bench: 0, offset: 0, x: 1, y: 1, z: 2, angle: .5, walking: false }, supper = f => believe({ ...who, supper: { seat: 0, fish: [{ kind: 5, length: 30, slot: 1, left: 1, right: 1, at: 1, ...f }] } }).supper.fish[0];
assert.equal(supper({ mix: 34, bites: 6 }).mix, 34); assert.equal(supper({ bites: 6 }).bites, 6); assert.equal(supper({}).mix, SALT, 'an older page only knew salt'); assert.equal(supper({ mix: 1e9 }).mix, EVERYTHING); assert.equal(supper({ mix: -3 }).mix, PLAIN); assert.equal(supper({ mix: 'x' }).mix, PLAIN); assert(supper({ bites: 1e9 }).bites < 10);
const gift = g => believeGift({ to: 'a', from: 'b', id: 1, kind: 5, length: 30, left: 1, right: 1, at: [0, 0, 0], ...g }); if (gift({})) { assert.equal(gift({ mix: 6 }).mix, 6); assert.equal(gift({}).mix, SALT); assert.equal(gift({ mix: 640 }).mix, EVERYTHING); }
console.log(`The meal: ${EVERYTHING} ways to season a fish, ${fishes.length} meals eaten to the bones, and friends see the same.`);
