// The river: it rises with the rain and falls again, and people bathe at the temple steps while it is safe to.
import assert from 'node:assert/strict';
import { Color } from 'three';
import { makeSpate } from '../src/spate.js';
import { createWorld } from '../src/village/world.js';
import { newClimate, tickClimate } from '../src/village/climate.js';
import { places } from '../src/village/spots.js';
import { bathes, calmWater } from '../src/village/puja.js';
import { route } from '../src/village/minds.js';
import { DRIES, soaked } from '../src/village/bathers.js';
import { bath, FLOOD, flood, ghat, ghatHeight, lowWater, onBath, waterAt, weir } from '../src/village/plan.js';
import { bedAt, riverWidth, riverX } from '../src/landscape.js';
import { canWalk, onPier, walkHeight } from '../src/navigation.js';

{ // How high it stands is one number, and everything that floats, swims or wades asks for the same one.
  for (let z = -60; z < 60; z += 3) { flood.rise = 0; const low = waterAt(z); assert.equal(low, lowWater(z)); flood.rise = FLOOD; const up = waterAt(z) - low; assert(up > 0 && up <= FLOOD + 1e-9, `it rises at ${z}`); if (z > weir.z + 1) assert(Math.abs(up - FLOOD) < 1e-9); }
  flood.rise = FLOOD; for (let z = -20; z < 50; z += 4) for (const side of [-1, 1]) { const x = riverX(z) + side * (riverWidth(z) + 2.6); if (canWalk(x, z) && !onPier(x, z)) assert(walkHeight(x, z) > waterAt(z), `the paths stay dry at ${x.toFixed(0)}, ${z}`); } flood.rise = 0;
  for (let z = -40; z < 50; z += 5) assert(bedAt(riverX(z), z) < waterAt(z) - .6, 'and there is room to dive'); }
{ // Rain fills it within the hour; it takes the rest of the day to run off.
  const w = createWorld(7), wait = minutes => { for (let i = 0; i < minutes; i++) w.advance(1); return w.climate.high; }; w.climate.pinned = 'clear'; wait(600); const before = w.climate.high; w.climate.pinned = 'storm'; const soon = wait(12), later = wait(80); assert(before < .05 && soon > before && later > soon && later > .6, `it rises (${before.toFixed(2)}, ${soon.toFixed(2)}, ${later.toFixed(2)})`);
  w.climate.pinned = 'clear'; const falling = [60, 60, 60, 120, 240].map(wait); falling.reduce((a, b) => (assert(b <= a + 1e-9, 'it falls'), b), 1); assert(falling[0] > .3 && falling.at(-1) < .1, `slowly (${falling.map(v => v.toFixed(2)).join(' ')})`); assert(Number.isFinite(newClimate().high)); assert.equal(typeof tickClimate, 'function'); }

{ // The picture keeps up at any frame rate: a small step at a time is still a step.
  const river = { uniforms: { deep: { value: new Color() }, thick: { value: .5 } } }, spate = makeSpate(river); spate.light(0);
  for (const dt of [1 / 144, 1 / 60, 1 / 10]) { spate.set(0); assert.equal(flood.rise, 0); let last = 0; for (let t = 0; t < 40; t += dt) { spate.update(dt, .05); assert(flood.rise >= last - 1e-12); last = flood.rise; } assert(Math.abs(last - FLOOD * .05) < 1e-4, `it rises at ${(1 / dt).toFixed(0)} frames a second (${last.toFixed(4)})`); for (let t = 0; t < 40; t += dt) spate.update(dt, 0); assert.equal(flood.rise, 0, 'and goes all the way down'); } }

// ── The bathing place ────────────────────────────────────────────────────────
const spots = places().ghat.spots, wet = spots.filter(s => s.bath); assert(wet.length >= 4, 'there is room for a few');
for (const s of wet) { assert(onBath(s.x, s.z)); const deep = waterAt(s.z) - ghatHeight(s.x, s.z); assert(deep > .5 && deep < 1.4, `one stands in it to the waist or the shoulders (${deep.toFixed(2)})`); for (const t of wet) if (t !== s) assert(Math.hypot(s.x - t.x, s.z - t.z) > .7, 'and not on one another');
  const out = route({ x: s.x, z: s.z, at: 'ghat', spot: spots.indexOf(s), path: [] }, 'mandir', places().mandir.spots[0]).path; assert(out.length && !onBath(out[0].x, out[0].z) && out[0].x > bath.from, 'out by the steps they came down'); }
assert(ghat.foot < ghat.last && ghatHeight(ghat.foot, ghat.z) < waterAt(ghat.z), 'the steps go on under the water');

// ── Thirty-two days ──────────────────────────────────────────────────────────
const w = createWorld(7), days = new Set(), who = new Set(), children = new Set(); let minutes = 0, cold = 40, high = 0, longest = 0; const since = new Map();
for (let i = 0; i < 1440 * 32; i++) { w.advance(1); for (const p of w.people) { const inside = !p.hidden && !p.away && onBath(p.x, p.z), bathing = inside && p.doing && (p.pose === 'dubki' || p.pose === 'splash');
  if (!p.hidden && !p.away && !inside && !canWalk(p.x, p.z)) assert(Math.abs(p.x - riverX(p.z)) > riverWidth(p.z) - .4, `${p.name} keeps to the bathing place`);
  if (inside) since.set(p.id, (since.get(p.id) ?? 0) + 1); else since.delete(p.id); longest = Math.max(longest, since.get(p.id) ?? 0);
  if (!bathing) continue; minutes++; days.add(w.now.day); who.add(p.id); if (p.age < 13) children.add(p.id); cold = Math.min(cold, w.climate.temperature); high = Math.max(high, w.climate.high); assert(!p.wheels && p.age > 6, `${p.name} can stand there`); } }
assert(days.size >= 8 && who.size >= 8, `people bathe (${who.size} people on ${days.size} days)`); assert(children.size >= 1, 'children splash about'); assert(longest < 60, `everybody gets out again (${longest} minutes at most)`); assert(cold > 1, `nobody goes in when it freezes (${cold.toFixed(0)}°)`); assert(high < .4, `or when the river is high (${high.toFixed(2)})`);
{ const p = w.people.find(p => p.age > 25 && p.age < 60 && !p.wheels && !p.cane), c = w.climate; Object.assign(c, { rain: 0, storm: 0, snowfall: 0, high: 0, temperature: 24 }); Object.assign(p, { sick: 0, health: 1, bathed: -1 }); assert(calmWater(w) && bathes(w, p)); for (const bad of [{ rain: 2 }, { storm: 1 }, { high: .6 }, { snowfall: 1 }]) { const was = { ...c }; Object.assign(c, bad); assert(!bathes(w, p), `not with ${Object.keys(bad)}`); Object.assign(c, was); } c.temperature = -3; assert(!bathes(w, p), 'not in frost'); c.temperature = 24; p.bathed = w.now.day; assert(!bathes(w, p), 'once a day is enough');
  assert.equal(soaked({}, 100), 0); assert(soaked({ dipped: 100 }, 101) > .95 && soaked({ dipped: 100 }, 100 + DRIES + 1) === 0, 'clothes dry'); }
console.log(`River: rises with the rain and falls again; ${who.size} people bathed on ${days.size} days, ${minutes} minutes in all, never in cold, storm or high water.`);
