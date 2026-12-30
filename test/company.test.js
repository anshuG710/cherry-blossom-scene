// Visitors together: what is believed of what others send, words and gestures, and places beside each other – on benches, in the
// grass, on the logs, at the fire and along the river.
import assert from 'node:assert/strict';
import { believe, believeGift, believeWords, validVisitor, worth, gestureOf, linger, placeOn, beside, inShort, shirtOf, PHASES, GOALS, PLACES, WORDS } from '../src/company/wire.js';
import { seats, seatNear, upFrom } from '../src/company/resting.js';
import { ANGLE, fishingSpot } from '../src/fishing.js';
import { KNEEL } from '../src/cookout.js';
import { DEVOUT, PALMS } from '../src/village/devotee.js';
import { atFire, cookSeats, hearth, benchPlaces } from '../src/places.js';
import { canWalk, walkingPath, clearWalk } from '../src/navigation.js';
import { pond } from '../src/village/plan.js';

const here = { visible: true, seated: false, bench: 0, offset: 0, x: 1, y: 1, z: 2, angle: .5, walking: false, rest: null, act: null, wear: null, supper: null, pail: null, fire: 0 }, apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fishing = (more = {}) => ({ as: 'fish', phase: 'wait', t: 3, want: Array(GOALS.fish).fill(.1), quick: 5, open: Array(6).fill(.2), spot: [1, 0, 2], open2: false, target: [3, 4], dip: 0, hooked: false, mouth: [0, 0, 0], taut: 0, pull: false, long: .85, fish: null, ...more });

// ── Nothing that arrives is trusted ──
assert.deepEqual(believe(here), here, 'a plain state arrives as it was sent'); assert.deepEqual(believe({ ...here, act: fishing() }).act, fishing(), 'an angler arrives as they were sent');
assert.equal(ANGLE.length, GOALS.fish); assert.equal(KNEEL.length, GOALS.cook); assert.equal(DEVOUT.length, GOALS.temple);
{ const act = believe({ ...here, act: { as: 'temple', phase: 'pray', t: 2, want: Array(GOALS.temple).fill(9), open: [], palm: 7, firm: 3, bare: 'yes' } }).act; assert(act.palm < PALMS.length && act.firm === 1 && act.bare === false && act.want.every(v => v <= 4)); assert.equal(believe({ ...here, act: { as: 'temple', phase: 'dance' } }).act, null); assert.equal(inShort({ ...here, act }), 'praying'); for (const phase of ['jal', 'shoes', 'change']) assert.equal(believe({ ...here, act: { ...act, phase } }).act.phase, phase); }
for (const junk of [null, 0, 'x', [], {}, { ...here, x: NaN }, { ...here, x: 1e9 }, { ...here, y: '1' }, { ...here, bench: 7 }, { ...here, offset: 3 }]) { assert(!validVisitor(junk)); assert.equal(believe(junk), null); }
assert(believe({ visible: true, seated: true, bench: 1, x: 0, y: 1, z: 0, angle: 0, offset: .85 }), 'pages from before this version are still understood');
{ const wild = believe({ ...here, html: '<img onerror=alert(1)>', act: fishing({ want: [NaN, 1e9, '7', null], open: 'abc', t: -5, quick: 1e9, target: [1e9], fish: { kind: 99, length: 1e6, heading: Infinity }, extra: 1 }), supper: { seat: 9, fish: Array(500).fill({ kind: -4, length: 'long', phi: NaN, at: 77 }) }, pail: { at: [1], fish: Array(500).fill(null) }, rest: { high: 99, style: 'x' }, fire: 50 });
  const numbers = o => Object.values(o).flatMap(v => typeof v === 'number' ? [v] : v && typeof v === 'object' ? numbers(v) : []); assert(numbers(wild).every(v => Number.isFinite(v) && Math.abs(v) <= 900), 'every number is bounded'); assert(!('html' in wild) && !('extra' in wild.act)); assert.equal(wild.act.want.length, GOALS.fish); assert(wild.supper.fish.length <= 5 && wild.pail.fish.length <= 5 && wild.supper.seat <= 2 && wild.fire === 1); }
for (const act of [{ as: 'fly' }, { as: '__proto__', phase: 'walk' }, { as: 'constructor', phase: 'x' }, { ...fishing(), phase: 'swim' }, { ...fishing(), phase: 'grill' }]) assert.equal(believe({ ...here, act }).act, null, `unknown deeds are left out: ${act.as} ${act.phase}`);
assert.equal(believeGift(null), null); assert.equal(believeGift({ kind: 1 }), null); assert.deepEqual(believeGift({ kind: 2, length: 30, left: 9, right: 1, at: [1, 2, 3] }), { kind: 2, length: 30, mix: 1, left: 2, right: 1, at: [1, 2, 3] });
assert.equal(believeWords(7), ''); assert.equal(believeWords('  hi \n\n there '), 'hi there'); assert.equal(believeWords('a'.repeat(9999)).length, WORDS);

// ── Only news is sent ──
{ const a = { ...here, act: fishing() }, sway = { ...here, act: fishing({ want: Array(GOALS.fish).fill(.11), t: 3.2 }) }; assert(!worth(sway, a, .5), 'a sway of the hips is no news'); assert(worth(sway, a, 2), 'a sign of life'); assert(worth({ ...a, act: fishing({ phase: 'fight' }) }, a, .13), 'a bite is'); assert(!worth({ ...a, act: fishing({ phase: 'fight' }) }, a, .05), 'never faster than eight times a second'); assert(worth({ ...here, x: 1.2 }, here, .25)); assert(!worth({ ...here }, here, 1.5));
  const barefoot = { ...here, wear: { shoes: true, robes: false, cloth: false } }; assert(worth(barefoot, here, .13), 'shoes on the stand are news'); assert(!worth(barefoot, barefoot, 1.5)); assert.deepEqual(believe(barefoot).wear, barefoot.wear); assert.deepEqual(believe({ ...here, wear: { shoes: 1, robes: 'yes', html: '<b>' } }).wear, { shoes: false, robes: false, cloth: false }, 'and nothing else about clothes is believed'); }

// ── Words and gestures ──
for (const [text, gesture] of [['Namaste!', 'namaste'], ['नमस्ते साथी', 'namaste'], ['hello everyone', 'wave'], ['👋', 'wave'], ['hahaha', 'laugh'], ['that is so funny 😂', 'laugh'], ['yay!', 'cheer'], ['I caught one', 'cheer'], ['thank you', 'bow'], ['yes, let us go', 'nod'], ['no thanks', 'bow'], ['nope', 'shake'], ['this is a nice place', 'talk'], ['Shall we walk to the shrine?', 'talk'], ['hiking', 'talk']]) assert.equal(gestureOf(text), gesture, text);
assert(linger('hi') >= 3.5 && linger('a'.repeat(300)) <= 14); assert.equal(shirtOf('abc'), shirtOf('abc')); assert.match(shirtOf(''), /^#[0-9a-f]{6}$/);
for (const [as, phases] of Object.entries(PHASES)) for (const phase of phases) assert.match(inShort({ ...here, act: { as, phase } }), /^[a-z ]+!?$/); assert.equal(inShort(null), 'online');

// ── Beside each other ──
assert.equal(placeOn([]), 0); assert.equal(placeOn([0]), PLACES[1]); assert.equal(placeOn([...PLACES]), null);
{ const friend = { x: 0, z: 0, angle: .4 }, one = beside(friend, { x: 3, z: 0 }, [], () => true), two = beside(friend, { x: 3, z: 0 }, [one], () => true); assert(Math.abs(apart(friend, one) - .78) < 1e-6); assert(apart(one, two) > .7, 'the third sits elsewhere'); assert.equal(beside(friend, friend, [], () => false), null); }
const from = { x: -5, z: 2 }, reach = to => clearWalk(from, to) || walkingPath(from, to).length > 0;
assert(seats.length >= 5); for (const s of seats) { const front = { x: s.from?.x ?? s.x, z: s.from?.z ?? s.z }; assert([s.x, s.z, s.yaw, s.high].every(Number.isFinite)); assert(reach(front), `the seat at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} can be reached`); }
for (const [i, s] of seats.entries()) for (const o of seats.slice(i + 1)) assert(apart(s, o) > .5, 'seats do not overlap');
{ const s = seats[0], found = seatNear({ x: s.from?.x ?? s.x, z: s.from?.z ?? s.z }, 0, []); assert(found, 'a log is found when one stands before it'); const other = seatNear({ x: s.from?.x ?? s.x, z: s.from?.z ?? s.z }, 0, [found]); assert(!other || apart(other, found) > .4, 'and not twice'); }

// Whoever gets up from a bench stands on free ground, from where the way leads on.
for (const bench of benchPlaces) for (const offset of [...PLACES, -.65]) { const p = upFrom(bench, offset); assert(canWalk(p.x, p.z), `up from the ${bench.name} at ${offset}`); assert(reach(p)); assert(apart(p, bench) < 2.1); }

// Three round one fire, on ground one can stand on, none in another's lap.
const cooks = cookSeats.map((_, seat) => atFire(seat, 0, -.98)); for (const [i, a] of cooks.entries()) { assert(canWalk(a.x, a.z) && reach(a), `place ${i} at the fire`); assert(Math.abs(apart(a, hearth) - .98) < 1e-6); for (const b of cooks.slice(i + 1)) assert(apart(a, b) > 1.2); }

// Friends along the bank, or round the pond: each beside the last, with room for the rods, all on the same side.
for (const start of [{ x: 2, z: 3 }, { x: 1, z: -14 }, { x: 24, z: 2 }, { x: pond.x + 7, z: pond.z, room: 3 }]) {
  const first = fishingSpot(start); assert(first, 'a place to fish'); const taken = [first.stand]; for (let i = 0; i < (start.room ?? 4) - 1; i++) { const next = fishingSpot(start, [], { near: taken.at(-1), free: (x, z) => taken.every(o => Math.hypot(o.x - x, o.z - z) >= 1.75) }); assert(next, `room for friend ${i + 2}`); assert(taken.every(o => apart(o, next.stand) >= 1.75), 'room for the rods'); assert(apart(taken.at(-1), next.stand) < 8, `beside each other: ${apart(taken.at(-1), next.stand).toFixed(1)} m`); taken.push(next.stand); }
}
console.log('company ok');
