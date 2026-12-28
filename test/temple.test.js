// The temple: bells that behave like bells, a day of worship that really happens, and gifts that go somewhere.
import assert from 'node:assert/strict';
import { hangBell, verse, singingMouth, BAR, BEAT, DRUM, CYMBAL, SCALE } from '../src/village/bells.js';
import { createWorld } from '../src/village/world.js';
import { devote, MOMENT } from '../src/village/devotee.js';
import { places } from '../src/village/spots.js';
import { guestOf, known } from '../src/village/guest.js';
import { keeper, faith, rounds, RACK } from '../src/village/puja.js';
import { sites, shrine, shrineOpen, toLocal, toWorld } from '../src/village/plan.js';
import { canWalk, walkingPath } from '../src/navigation.js';

{ // Two pendulums on one hook.
  const run = (bell, seconds, wind = 0) => { const hits = []; let far = 0; for (let i = 0; i < seconds * 60; i++) { hits.push(...bell.swing(1 / 60, wind)); far = Math.max(far, Math.abs(bell.state.at)); } return { hits, far }; };
  const big = hangBell(), rung = (big.pull(1), run(big, 3)); assert(rung.hits.length >= 1 && rung.hits.length <= 3, `one pull, one stroke or two (${rung.hits.length})`); assert(rung.far > .03 && rung.far < .4, `the bell sways, it does not fly (${rung.far.toFixed(2)})`); run(big, 40); assert(big.still, 'and comes to rest'); assert.equal(run(big, 5).hits.length, 0, 'a bell at rest is silent');
  const soft = hangBell(), gentle = (soft.pull(.75), run(soft, 3)); assert(Math.max(0, ...gentle.hits) < Math.max(...rung.hits), 'a harder pull is louder'); const shy = hangBell(); shy.pull(.2); assert.equal(run(shy, 4).hits.length, 0, 'a touch does not reach the rim'); assert.equal(run(hangBell(), 20, .05).hits.length, 0, 'wind alone does not ring it');
  const slow = hangBell(), steps = (slow.pull(1), [...Array(30)].flatMap(() => slow.swing(1 / 10))); assert(steps.length >= 1 && Math.abs(Math.max(...steps) - Math.max(...rung.hits)) < .35, 'the same on a slow machine'); }
{ // The songs: whole bars, notes that follow one another, and mouths that open for them.
  for (let bar = 0; bar < 32; bar++) { const v = verse(bar); let at = 0; for (const [b, l, step] of v.notes) { assert(b >= at && l > 0 && SCALE[step] !== undefined); at = b + l; } assert(at <= 16); } assert.notEqual(verse(0).all, verse(2).all, 'one sings, the others answer'); assert.deepEqual(verse(0).notes, verse(2).notes, 'with the same verse');
  for (const [b] of [...DRUM, ...CYMBAL]) assert(b >= 0 && b < 8); let open = 0, answer = 0; for (let t = 0; t < BAR * 8; t += BEAT / 4) { const a = singingMouth(t, true), b = singingMouth(t, false); assert(a >= 0 && a <= 1 && b <= 1); open += a > .2; answer += b > .2; } assert(open > answer * 1.6 && answer > 10, 'the leader sings twice as much'); }
{ // Going round keeps the god on the right, on ground one can walk.
  const way = rounds(1).map(p => toLocal(sites.mandir, p.x, p.z)); let sum = 0; for (let i = 0; i < 4; i++) { const a = way[i], b = way[(i + 1) % 4]; sum += Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z); } assert(sum > 6 || sum < -6); for (const p of rounds(1)) assert(canWalk(p.x, p.z), 'the gallery is open all round'); assert(!shrineOpen(0, 0), 'nobody walks through the god'); }

{ // Visitors pray and lay down flowers on their knees right before the door, not somewhere along the wall.
  const spots = places().mandir.spots, kneel = spots.filter(s => s.tag === 'kneel'), at = s => toLocal(sites.mandir, s.x, s.z), [best] = kneel; assert(Math.abs(at(best).x) < .01 && at(best).z - shrine.room < .8, 'the first place is in the middle, at the door'); assert(Math.cos(best.turn - sites.mandir.angle - Math.PI) > .999, 'facing the god');
  for (const s of kneel) { assert(s.kept && canWalk(s.x, s.z)); const p = at(s), a = s.turn - sites.mandir.angle, k = (p.z - shrine.room) / -Math.cos(a); assert(Math.abs(p.x + Math.sin(a) * k) < shrine.door, 'everyone who kneels looks in at the door'); }
  for (const s of spots) if (!s.kept && s.tag !== 'kneel') assert(Math.hypot(s.x - best.x, s.z - best.z) > .75, `the village leaves the middle free (${s.tag})`);
  for (const [x, z] of [[-1.85, 2.24], [1.85, 2.24], [-2.1, -2.1], [-4.2, 4.9], [0, 9]]) { const from = toWorld(sites.mandir, x, z); assert(walkingPath(from, best).length, `there is a way to the door from ${x}, ${z}`); } assert(MOMENT.offer > 2 && MOMENT.pray > 2, 'on their knees before the flowers lie there'); }

// ── Eight days, a minute at a time ───────────────────────────────────────────
const w = createWorld(7), k = w.mandir, m = w.market, seen = new Set(); let woken = 0, held = 0, most = 0, clapped = 0, sang = 0, alms = 0, early = 24, lowest = 1, atHome = null; w.climate.pinned = 'clear';
for (let d = 0; d < 8; d++) { let up = false, lit = false; const was = k.alms?.day; for (let i = 0; i < 1440; i++) {
  w.advance(1); for (const p of w.people) if (p.plan && p.doing) { seen.add(p.plan.label); assert(p.at !== 'mandir' || places().mandir.spots[p.spot]?.tag !== 'kneel', 'nobody from the village kneels in the visitor’s place'); } if (!up && k.woken === w.now.day) { up = true; woken++; early = Math.min(early, w.now.hour); } if (k.aarti && !lit) { lit = true; held++; assert(w.now.hour >= 17.9 && w.now.hour < 18.6, `the lamps are swung at dusk (${w.now.hour.toFixed(1)})`); assert(k.lamp > .9 && k.incense > .9); }
  most = Math.max(most, w.people.filter(p => p.at === 'mandir' && p.doing && !p.moving).length); clapped = Math.max(clapped, w.people.filter(p => p.pose === 'clapping').length); sang = Math.max(sang, w.people.filter(p => ['singing', 'madal', 'jhyali'].includes(p.pose) && p.doing).length); assert(k.rack <= RACK && k.flowers <= 1 && k.lamp <= 1); }
  if (k.alms && k.alms.day !== was) { alms++; atHome = k.alms; } }
assert(woken >= 7 && early > 4.5 && early < 7.5, `the god is woken before the village (${woken} days, ${early.toFixed(1)} h)`); assert(held >= 7, `there is aarti every evening (${held})`); assert(most >= 5, `people come (${most})`); assert(clapped >= 2 && sang >= 3, `and sing (${clapped}, ${sang})`); assert(k.rung > 60 && k.came > 40);
for (const label of ['waking the temple', 'morning prayers at the temple', 'holding the evening aarti']) assert(seen.has(label), `someone was ${label}`); assert(alms >= 1, 'what is offered is carried to whoever has least'); assert(w.homes.some(h => h.id === atHome.to) && Object.values(atHome.gave).some(kg => kg > 0));
assert(w.people.some(p => p.prayed !== undefined) && w.people.some(p => faith(p) === 0 && p.prayed === undefined), 'some pray, and nobody has to');

{ // The visitor's own hands follow the same rules.
  const v = createWorld(3), t = v.mandir, g = guestOf(v), stock = () => v.market.stock.mandir, total = good => Object.values(v.market.stock).reduce((a, s) => a + (s[good] ?? 0), 0) + (g.bag[good] ?? 0); v.climate.pinned = 'clear'; v.advance(1440 + 60 * 8 - v.t); const rung = t.rung; devote(v, 'ring'); assert.equal(t.rung, rung + 1); assert.equal(t.last.by, 'visitor');
  const rack = t.rack, oil = stock().goods; assert.match(devote(v, 'light'), /lamp|light/i); assert.equal(t.rack, rack + 1); assert(stock().goods < oil, 'a lamp burns oil'); stock().goods = 0; assert.match(devote(v, 'light'), /empty/); assert.equal(t.rack, rack + 1, 'no oil, no lamp'); g.bag.goods = .3; const all = total('goods'); assert.match(devote(v, 'light'), /your own oil/); assert(Math.abs(total('goods') - all) < .02 && !g.bag.goods, 'their oil is in the jar now');
  g.bag.flower = .2; t.flowers = .1; const flowers = total('flower'); devote(v, 'offer'); assert(Math.abs(total('flower') - flowers) < 1e-9 && t.flowers > .2, 'marigolds go from the bag to the god'); delete g.bag.flower; const goods = Object.keys(stock()).join(); assert.match(devote(v, 'offer'), /petals|flowers|leaves|leaf/); assert.equal(Object.keys(stock()).join(), goods, 'petals are not for trade');
  const q = keeper(v); let n = 0; while (!(q.doing && !q.moving && q.at === 'mandir') && n++ < 300) v.advance(1); const before = known(v, q.id), came = t.came; assert.match(devote(v, 'pray'), /forehead/); assert(known(v, q.id) > before && g.temple.tika === v.t && t.came === came + 1); const boats = t.afloat.length; devote(v, 'float'); assert.equal(t.afloat.length, Math.min(48, boats + 1));
  t.rack = RACK; assert.match(devote(v, 'light'), /already/); v.now.hour = 2; assert.match(devote(v, 'ring'), /valley/); assert.equal(v.save().mandir.rung, t.rung, 'and it is kept'); }
{ // Tihar: lamps at the doors, lamps on the river.
  const v = createWorld(7); v.climate.pinned = 'clear'; v.advance(1440 * 22 + 60 * 16 - v.t); let doors = 0, boats = 0; for (let i = 0; i < 300; i++) { v.advance(1); doors = Math.max(doors, Object.values(v.mandir.doors).filter(t => v.t - t < 600).length); boats = Math.max(boats, v.mandir.afloat.filter(b => v.t - b.t < 158).length); } assert(doors >= 6, `lamps stand before the doors (${doors})`); assert(boats >= 3, `and drift down the river (${boats})`); }
console.log(`Temple: bells, songs, ${held} evenings of aarti with up to ${most} people, alms, the visitor's own offerings and Tihar verified.`);
