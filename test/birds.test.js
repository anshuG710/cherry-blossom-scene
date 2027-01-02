// The birds without a screen: a year's comings and goings, half an hour on the wing, somebody running through a flock, somebody
// sitting still, and every song sung once into an audio stand-in that refuses what the real one would.
import assert from 'node:assert/strict';
import { makeLife, census, berth, calm, HABITS } from '../src/birds/life.js';
import { makePerches, lie, over, river } from '../src/birds/perches.js';
import { kinds, NAMES } from '../src/birds/kinds.js';
import { natureSounds } from '../src/ambience.js';
import { make, ctx, count } from './audio.js';

const { hypot } = Math, dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, dt = 1 / 30;
for (const name of NAMES) assert(HABITS[name] && kinds[name], `${name} has a body and habits`);

// Who is there: swallows from April to September, redstarts in the cold half of the year, geese only passing through, owls by night.
const day = (day, more = {}) => census({ day, ...more }), MAY = 40, OCTOBER = 195, JANUARY = 290;
assert(day(MAY).tsubame > .9 && day(OCTOBER).tsubame === 0 && day(JANUARY).tsubame === 0); assert(day(MAY).jobitaki === 0 && day(JANUARY).jobitaki > .9); assert(day(8).magan > 0 && day(OCTOBER).magan > 0 && day(MAY).magan === 0 && day(JANUARY).magan === 0);
assert(day(MAY).fukurou === 0 && day(MAY, { dark: 1 }).fukurou === 1 && day(MAY, { dark: 1 }).karasu === 0); assert(day(MAY, { storm: 1, rain: 1 }).tancho === 0, 'cranes sit out a storm somewhere else');
// Trust grows with keeping still, and more for somebody who sits.
assert(calm(0) === 0 && calm(30, true) > calm(30) && calm(120) > .7); for (const h of Object.values(HABITS)) assert(berth(h, { pace: 4 }) > berth(h, {}) && berth(h, { quiet: 90, sitting: true }) < berth(h, {}) * .3);

function valley(seed, { stones = true, lite = false } = {}) {
  const rand = dice(seed), groups = makePerches({ stones: stones ? [{ x: 12, y: .8, z: -5, inWater: true }, { x: 6, y: .7, z: 22, inWater: true }] : [], rand });
  for (let g = 0; g < 14; g++) { const x = -2 + Math.cos(g * .45) * 4, z = -3 + Math.sin(g * .45) * 4, y = 4 + g % 4; groups.push({ kind: 'branch', x, y, z, spots: Array.from({ length: 20 }, () => ({ x: x + rand() * 2 - 1, y: y + rand() * .6, z: z + rand() * 2 - 1, yaw: rand() * 6 })) }); }
  const heard = {}, life = makeLife({ groups, lie, over, river, rand, lite, on: { sound: name => heard[name] = (heard[name] ?? 0) + 1, stir: () => heard.stir = (heard.stir ?? 0) + 1 } });
  return { groups, life, heard, env: { day: MAY, dark: 0, rain: 0, storm: 0, cold: 0, wild: {}, blossom: 1, eye: { x: 24.4, y: 3.2, z: 26 }, ahead: { x: -.5, y: 0, z: -.86 }, visitor: null, threats: [] } };
}
/** Every number finite, nobody faster than a bird can fly, nobody through a roof or under the ground. */
function watch({ life, env }, minutes, seen = () => {}) {
  const was = new Map(); for (let i = 0; i < minutes * 1800; i++) { life.step(dt, env);
    for (const b of life.birds) { if (!b.here) { was.delete(b); continue; } for (const k in b) if (typeof b[k] === 'number') assert(Number.isFinite(b[k]), `${b.name}.${k} is ${b[k]} (${b.state})`);
      const p = was.get(b), v = p ? hypot(b.x - p.x, b.y - p.y, b.z - p.z) / dt : 0; assert(v < 26, `a ${b.name} at ${v.toFixed(0)} m/s, ${p?.state} → ${b.state}`); if (b.state === 'soar' || b.state === 'ring' || b.state === 'wedge') assert(b.y > over(b.x, b.z) + 1, `a ${b.name} flies over the roofs`);
      if (b.state === 'sit') assert(b.y > lie(b.x, b.z) - .3, `a ${b.name} sits on something`); was.set(b, { x: b.x, y: b.y, z: b.z, state: b.state }); }
    seen(life.birds, i * dt); }
}
const kindsSeen = new Set(); let sung = 0, asked = 0;
for (const [when, more, minutes] of [[MAY, {}, 6], [OCTOBER, {}, 6], [JANUARY, { cold: 1, blossom: 0 }, 5], [MAY, { dark: 1 }, 2], [MAY, { rain: 1, storm: .9 }, 1]]) {
  const v = valley(when + 3); Object.assign(v.env, { day: when, ...more }); watch(v, minutes, birds => { for (const b of birds) if (b.here) kindsSeen.add(b.name); });
  if (!more.dark && !more.rain) for (const song of ['sparrow', 'dove', 'tit', 'whiteeye', 'wagtail', 'kite']) { asked++; const b = v.life.singer(song, { x: 0, y: 2, z: 0 }); if (b) { sung++; assert(b.here && HABITS[b.name].song === song); } }
  const here = new Set(v.life.birds.filter(b => b.here).map(b => b.name)); assert.equal(here.has('tsubame'), when === MAY && !more.dark, `swallows on day ${when}`); assert.equal(here.has('fukurou'), !!more.dark && !more.rain, 'the owl comes with the dark');
}
assert.equal(kindsSeen.size, NAMES.length, `all kinds are seen in a year (${NAMES.filter(n => !kindsSeen.has(n))} missing)`); assert(sung > asked * .7, `a song has a singer (${sung} of ${asked})`);

// Cranes on the ground, pacing and dancing, give each other room.
{ const v = valley(5), T = v.life.troop, cranes = v.life.birds.filter(b => b.name === 'tancho'), stood = new Map(); T.until = 0; let near = 9, danced = 0, down = 0; for (let i = 0; i < 1800 * 5; i++) { if (T.mode === 'field') T.until = 1e9; v.life.step(dt, v.env); if (T.dance) danced += dt; for (const b of cranes) stood.set(b, b.here && b.state === 'sit' ? (stood.get(b) ?? 0) + dt : 0); const on = cranes.filter(b => stood.get(b) > 3); down += on.length * dt; on.forEach((a, k) => { for (let j = 0; j < k; j++) near = Math.min(near, hypot(a.x - on[j].x, a.z - on[j].z)); }); }
  assert(down > 600 && danced > 20, `cranes in the field for ${down.toFixed(0)} bird-seconds, dancing for ${danced.toFixed(0)} s`); assert(near > .8, `two cranes only ${near.toFixed(2)} m apart`); }

// The cranes on the wing, on phones (four of them) and in the full valley: round the cherry, down and up again. Never still in the air, no jumps
// in place, speed, heading or wings, beats and glides in turn, whether the pictures come quickly or slowly.
for (const [lite, rate, seed] of [[true, 60, 7], [false, 60, 19], [true, 22, 42]]) {
  const step = 1 / rate, v = valley(seed, { lite }), cranes = v.life.birds.filter(b => b.name === 'tancho'), was = new Map(), turn = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let round = 0, sky = 0, glide = 0, landed = 0, rose = 0; assert.equal(cranes.length, lite ? 4 : 7);
  for (let i = 0; i < rate * 60 * 7; i++) { v.life.step(step, v.env); if (v.life.troop.mode === 'field') v.life.troop.until = Math.min(v.life.troop.until, v.life.clock + 60);
    for (const b of cranes) { const p = was.get(b), q = { x: b.x, y: b.y, z: b.z, yaw: b.yaw, roll: b.roll, pitch: b.pitch, flap: b.flap, state: b.state, up: b.state === 'ring' || b.state === 'air' && b.path.u > 0, last: b.path ? b.path.land ? 'down' : 'up' : null }; was.set(b, q); if (!p) continue;
      if (b.state === 'sit' && p.last === 'down') landed++; if (b.state === 'ring' && p.last === 'up') rose++; if (!q.up || !p.up) continue;
      q.v = hypot(b.x - p.x, b.z - p.z) / step; q.w = (b.y - p.y) / step; const say = `crane ${b.n} at ${(i * step).toFixed(1)} s, ${b.state}`;
      assert(hypot(q.v, q.w) < 11, `${say}: ${q.v.toFixed(1)} m/s`); assert(turn(b.yaw - p.yaw) / step < 2 && turn(b.roll - p.roll) / step < 2 && Math.abs(b.pitch - p.pitch) / step < 1.5, `${say}: turns in one go`); assert(Math.abs(b.flap - p.flap) / step < 9, `${say}: a wing jumps`);
      if (p.v !== undefined) assert(Math.abs(q.v - p.v) / step < 9 && Math.abs(q.w - p.w) / step < 14, `${say}: from ${p.v.toFixed(2)} to ${q.v.toFixed(2)} m/s`);
      if (b.path && b.path.s > 6 && b.path.long - b.path.s > 6) assert(b.y > over(b.x, b.z) + .2, `${say}: through a roof`);
      if (b.state === 'ring' && p.state === 'ring') { assert(q.v > 6, `${say}: stands still in the air (${q.v.toFixed(1)} m/s)`); sky += step; if (b.work < .25) glide += step; round += turn(Math.atan2(b.z + 3, b.x + 2) - Math.atan2(p.z + 3, p.x + 2)) / (2 * Math.PI); const r = hypot(b.x + 2, b.z + 3); assert(r > 13 && (i * step < 60 ? r < 36 : true), `${say}: ${r.toFixed(0)} m from the cherry`); } } }
  assert(sky / round < 24, `a round takes ${(sky / round).toFixed(0)} s`); assert(glide > sky * .2 && glide < sky * .6, `gliding ${(glide / sky * 100).toFixed(0)}% of the time`); assert(landed >= cranes.length && rose >= cranes.length, `${landed} landings, ${rose} take-offs`);
  if (!lite) console.log(`Cranes: ${round.toFixed(0)} rounds of the cherry, ${(sky / round).toFixed(0)} s each, gliding ${(glide / sky * 100).toFixed(0)}% of the way, ${landed} smooth landings.`);
}

// Somebody runs at a flock on the ground: gone within seconds. The same place with somebody sitting still: they come back, and nearer.
{ const v = valley(11); let flock; for (let i = 0; i < 9000 && !flock; i++) { v.life.step(dt, v.env); const b = v.life.birds.find(b => b.name === 'suzume' && b.here && b.state === 'sit' && b.group.kind === 'ground'); if (b) flock = b; } assert(flock, 'sparrows on the ground'); const x = flock.x, z = flock.z;
  v.env.visitor = { x: x + 9, z, y: lie(x, z), pace: 4.5, quiet: 0, sitting: false }; const near = () => v.life.birds.filter(b => b.here && b.state === 'sit' && b.y < lie(b.x, b.z) + .6 && hypot(b.x - x, b.z - z) < 2.4).length; assert(near() > 0);
  for (let i = 0; i < 60; i++) { v.env.visitor.x = Math.max(x, v.env.visitor.x - 4.5 * dt); v.life.step(dt, v.env); } assert.equal(near(), 0, 'nobody waits to be stepped on'); }
{ const guests = (sitting, seed) => { const v = valley(seed), at = { x: -6.1, z: -4.5 }; Object.assign(v.env, { visitor: { ...at, y: lie(at.x, at.z), pace: sitting ? 0 : .8, quiet: 0, sitting } }); let sum = 0; for (let i = 0; i < 1800 * 4; i++) { if (sitting) v.env.visitor.quiet += dt; v.life.step(dt, v.env); if (i > 1800) for (const b of v.life.birds) if (b.here && b.state === 'sit' && hypot(b.x - at.x, b.z - at.z) < 5) sum += dt; } return sum; };
  let still = 0, restless = 0; for (const seed of [21, 22, 23]) { still += guests(true, seed); restless += guests(false, seed); } assert(still > restless * 1.5, `keeping still is worth it (${still.toFixed(0)} s of company, ${restless.toFixed(0)} s otherwise)`); console.log(`Company within five metres, in nine minutes: ${still.toFixed(0)} bird-seconds sitting still, ${restless.toFixed(0)} pacing about.`); }

// Every voice once, near and far, and the wings.
{ const N = natureSounds(ctx, make()), names = new Set(['warbler', 'chak', ...Object.values(HABITS).map(h => h.song).filter(Boolean)]); let at = 1; for (const name of names) { assert(N.songs[name], `${name} has a voice`); for (const far of [0, .5, 1]) for (let i = 0; i < 6; i++) N.songs[name](at += 3, { pan: far - .5, far }); } for (const much of [.1, 1, 6]) N.flurry(at += 1, { pan: 0, far: .3 }, much);
  for (const date of [MAY, JANUARY]) for (let i = 0; i < 400; i++) N.tick(at += .5, { date, day: .4, singer: (song, long) => i % 3 ? { pan: 0, far: .4 } : null }); }
console.log(`Birds: ${NAMES.length} kinds, all of them seen, ${sung} of ${asked} songs with a singer in sight, ${count.made} parts of sound, none out of range.`);
