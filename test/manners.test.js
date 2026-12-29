// Shoes stay outside the temple, clothes stay on the steps of the river, and the water over the stone never stops falling.
import assert from 'node:assert/strict';
import { createWorld } from '../src/village/world.js';
import { places } from '../src/village/spots.js';
import { isChild } from '../src/village/people.js';
import { sites, inTemple, inCourt, onGhat, onBath, toLocal, shoeStand, shoePlace, courtBoxes, bath } from '../src/village/plan.js';
import { PAIRS, pairsOn, clothesOn, bathingCloth, changes, freePlace, ownPlace, sortOut } from '../src/village/wardrobe.js';
import { TRICKLE, offerJal } from '../src/village/puja.js';
import { every, inAir } from '../src/village/dhara.js';
import { devote, inside, MOMENT } from '../src/village/devotee.js';
import { bathed } from '../src/village/dubki.js';
import { canWalk, walkingPath } from '../src/navigation.js';

{ // The stand is beside the temple, in its court, out of the way, and one can walk from it to the door and to the stone.
  const { shoes, mandir, ghat } = places(), stand = shoeStand, door = mandir.spots.find(s => s.tag === 'kneel'), stone = mandir.spots.find(s => s.tag === 'jal'); assert(courtBoxes.includes(shoeStand), 'nobody walks through it'); assert(PAIRS >= 20, 'there is room for a festival');
  for (let i = 0; i < PAIRS; i++) { const p = shoePlace(i); assert(Math.abs(p.x - stand.lx) < stand.w / 2 && Math.abs(p.z - stand.lz) < stand.d / 2 && p.y > .05 && p.y < 1.1, 'every place is on a shelf, within reach'); }
  const near = shoes.spots.filter(s => s.tag === 'pair'); assert(near.length >= 3); for (const s of near) { assert(canWalk(s.x, s.z) && inCourt(s.x, s.z) && !inTemple(s.x, s.z)); assert(walkingPath(s, door).length && walkingPath(s, stone).length, 'from the stand there is a way in'); }
  assert(canWalk(stone.x, stone.z) && inTemple(stone.x, stone.z)); const l = toLocal(sites.mandir, stone.x, stone.z); assert(Math.hypot(l.x, l.z) < .8 && Math.abs(l.x) > .2, 'within reach of the pot, and not in the way of those who look in');
  const robes = ghat.spots.filter(s => s.tag === 'robe' || s.tag === 'guestrobe'); assert.equal(robes.filter(s => s.tag === 'robe').length, ghat.spots.filter(s => s.tag === 'bathe').length, 'as many places for clothes as for bathers'); assert(robes.some(s => s.tag === 'guestrobe'), 'and one for visitors'); for (const s of robes) assert(canWalk(s.x, s.z) && onGhat(s.x, s.z) && s.x > bath.dry, 'on the dry steps'); }

{ // The drip: whatever is in the pot, a drop is always hanging or falling.
  for (const water of [TRICKLE, .4, 1]) { let none = 0, worst = 0; for (let t = 5; t < 65; t += .01) { none = inAir(t, water) ? 0 : none + .01; worst = Math.max(worst, none); } assert(worst < .12, `no pause anybody could see, with ${water} in the pot (${worst.toFixed(2)} s)`); }
  assert(every(1) < every(TRICKLE), 'a full pot drips faster'); }

{ // The visitor pours like everybody else, and only the temple itself asks for bare feet.
  const w = createWorld(3), k = w.mandir; k.water = .2; const line = devote(w, 'jal'); assert(k.water === 1 && k.jal.by === 'visitor' && typeof line === 'string' && line.length > 10, 'the pot is full again'); for (let i = 0; i < 1500; i++) w.advance(1); assert(k.water >= TRICKLE);
  assert(['jal', 'offer', 'pray'].every(inside) && !['ring', 'light', 'float'].some(inside)); assert(MOMENT.jal > 1);
  w.left.shoes.visitor = freePlace(w, places().shoes.spots[0]); assert(pairsOn(w).some(q => q.who === 'visitor')); assert.notEqual(freePlace(w, places().shoes.spots[0]), w.left.shoes.visitor, 'nobody else gets that place');
  const i = places().ghat.spots.findIndex(s => s.tag === 'robe'); w.left.robes.visitor = i; assert(!ownPlace(w, {}, i), 'nor lays their clothes on theirs'); assert(clothesOn(w).length >= 1); assert(typeof bathed(w) === 'string'); }

// ── Nine days, a minute at a time ────────────────────────────────────────────
const w = createWorld(7), k = w.mandir, dipped = new Set(), clad = new Set(), inThere = new Set(), wet = new Map(); let most = 0, poured = 0, before = 0, lowest = 1, atStand = 0, folded = 0, small = 0;
for (const p of w.people) { assert.equal(bathingCloth(p) === null, isChild(p), 'a dhoti or a wrap for every adult, and nothing of the kind for children'); assert.equal(changes(p), !isChild(p)); }
for (let i = 0; i < 1440 * 9; i++) {
  w.advance(1); const pairs = pairsOn(w), piles = clothesOn(w); most = Math.max(most, pairs.length); lowest = Math.min(lowest, k.water); if ((k.jal?.n ?? 0) > before) { poured += k.jal.n - before; before = k.jal.n; assert(k.water > .95, 'each offering fills the pot'); }
  assert.equal(new Set(pairs.map(q => q.i)).size, pairs.length, 'one place, one pair'); assert.equal(new Set(piles.map(q => q.i)).size, piles.length, 'nobody’s clothes lie on somebody else’s'); atStand += pairs.length; folded += piles.length;
  for (const p of w.people) {
    const here = !p.hidden && !p.away; if (here && inTemple(p.x, p.z)) { inThere.add(p.id); assert(p.shoes !== undefined, `${p.name} is in the temple with shoes on, on day ${w.now.day} at ${w.now.hour.toFixed(1)}`); }
    if (p.shoes !== undefined) assert(here && inCourt(p.x, p.z, .4), `${p.name} has walked off without their shoes, on day ${w.now.day} at ${w.now.hour.toFixed(1)} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    if (p.robe !== undefined) { assert(!isChild(p), 'children bathe as they are'); assert(here && onGhat(p.x, p.z) || onBath(p.x, p.z) || Math.hypot(p.x - 6, p.z + 31.4) < 6, `${p.name} has walked off in the bathing cloth`); wet.set(p.id, true); } else if (wet.delete(p.id)) clad.add(p.id);
    if (p.doing && p.pose === 'dubki') { if (isChild(p)) small++; else { dipped.add(p.id); assert(p.robe !== undefined, `${p.name} bathes in what they came in`); } }
  }
}
assert(inThere.size >= 10 && most >= 4, `people go in (${inThere.size}, up to ${most} pairs on the stand)`); assert(dipped.size > 5, `people bathe (${dipped.size})`); for (const id of dipped) assert(clad.has(id) || wet.has(id), 'and put their clothes on again'); assert(poured >= 9, `jal is offered every day (${poured} times)`); assert(lowest >= TRICKLE, 'and the pot is never empty');

{ // Taken up again in the middle of it, everything is still where it was, and nobody shares a place.
  const [a, b] = w.people.filter(p => !isChild(p) && p.shoes === undefined); a.shoes = b.shoes = 3; w.left.shoes.visitor = 4; sortOut(w); assert.equal(new Set(pairsOn(w).map(q => q.i)).size, pairsOn(w).length); assert(offerJal(w, 'visitor')); }
console.log(`Manners: ${inThere.size} people went into the temple barefoot, up to ${most} pairs on the stand; ${dipped.size} bathed in a cloth and dressed again, children as they are (${small} minutes); jal ${poured} times in nine days, and never a pause in the drip.`);
