import assert from 'node:assert/strict';
import { herd, makeDeer, stepDeer, takeCover } from '../src/herd.js';
import { canWalk, walkingPath } from '../src/navigation.js';
import { shelterPlaces, shelterPosts, outOfShelter, intoShelter, underRoof, straw } from '../src/places.js';
import { ground, riverX, riverWidth } from '../src/landscape.js';

for (const s of shelterPlaces) {
  const at = outOfShelter(s, 1.2, -.4), back = intoShelter(s, at.x, at.z);
  assert.ok(Math.abs(back.x - 1.2) + Math.abs(back.z + .4) < 1e-9, 'The two ways of measuring a shelter agree.');
  assert.ok(Math.abs(s.x - riverX(s.z)) > riverWidth(s.z) + 4, 'Shelters stand on dry land.');
  for (const x of [-shelterPosts.x, 0, shelterPosts.x]) { const p = outOfShelter(s, x, -shelterPosts.z); assert.equal(canWalk(p.x, p.z), false, 'The back wall is solid.'); }
  const front = outOfShelter(s, 0, 4), inside = outOfShelter(s, 0, .2);
  assert.ok(walkingPath(front, inside).length > 0 && straw(inside.x, inside.z) > 0, 'Visitors can step in from the front, onto straw.');
  for (const x of [-2, 0, 2]) for (const z of [-1, 1]) { const p = outOfShelter(s, x, z); assert.ok(Math.abs(ground(p.x, p.z) - ground(s.x, s.z)) < .6, 'The floor is level enough to stand under the roof.'); }
}

// When: only at true night and in real rain, without dithering at the edge of either.
assert.equal(takeCover(false, 0, 0), false); assert.equal(takeCover(false, .6, 0), false, 'Blue hour is still for grazing.');
assert.equal(takeCover(false, 1, 0), true); assert.equal(takeCover(false, 0, 1), true);
assert.equal(takeCover(true, .75, 0), true); assert.equal(takeCover(true, 0, .25), true); assert.equal(takeCover(true, 0, 0), false);

const seeded = seed => () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }, dt = .05;
const spine = d => [-.6, -.2, .2, .6, .9].map(t => [d.x + Math.sin(d.angle) * t * d.size, d.z + Math.cos(d.angle) * t * d.size]);
const between = (a, b) => Math.min(...spine(a).flatMap(p => spine(b).map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))));
const nearGround = d => [0, .2].some(r => [0, 1, 2, 3, 4, 5, 6, 7].some(k => canWalk(d.x + Math.cos(k * .7854) * r, d.z + Math.sin(k * .7854) * r)));
for (let seed = 1; seed <= 10; seed++) {
  const random = seeded(seed * 7919), deer = herd.map((_, i) => makeDeer(i, random));
  const live = (seconds, cover, haste) => { for (let t = 0; t < seconds; t += dt) for (const d of deer) { stepDeer(d, dt, cover, haste, deer); assert.ok(nearGround(d), `Deer keep out of walls and water (seed ${seed}: ${d.x}, ${d.z}).`); } };
  const resting = when => {
    for (const d of deer) {
      assert.ok(spine(d).every(([x, z]) => underRoof(x, z)), `Every deer is under the roof from nose to tail ${when} (seed ${seed}).`);
      assert.ok(d.pace < .05 && !d.path.length, 'and stands still there.');
    }
    deer.forEach((a, i) => deer.slice(0, i).forEach(b => assert.ok(between(a, b) > .45, 'Nobody stands in anybody else.')));
  };
  const outside = when => assert.ok(deer.every(d => !underRoof(d.x, d.z) && Math.hypot(d.x - d.home.x, d.z - d.home.z) < 6), `Everyone is back in the pasture ${when} (seed ${seed}).`);
  live(60, false, 0); outside('by day');
  live(40, true, .3); resting('at night'); live(30, true, .3); resting('later that night');
  live(35, false, .3); outside('in the morning');
  live(22, true, 1); resting('soon after the rain begins');
  live(1 + seed, false, .3); live(25, true, 1); resting('when the rain comes back at once');
  live(35, false, .3); outside('after the rain');
}
console.log('Deer take shelter at night and in the rain, and return to their pasture.');
