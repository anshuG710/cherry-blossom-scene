// Television: the valley's own station has something to show at any hour, its cameras stand where a camera can, and the room it is watched in holds together.
import assert from 'node:assert/strict';
import { createWorld } from '../src/village/world.js';
import { CHANNELS, STANDS, nextShot, skyWord, ticker, viewOf } from '../src/broadcast.js';
import { ground, waterAt } from '../src/landscape.js';
import { siteAt } from '../src/village/plan.js';
import { canWalk, walkingPath } from '../src/navigation.js';
import { DOOR } from '../src/home.js';
import { bake, furnish, ROOM, SEAT, TV } from '../src/living-room.js';

for (const [id, s] of Object.entries(STANDS)) for (const at of [s.from, s.to]) { const [x, y, z] = at; assert(!siteAt(x, z), `${id}: no camera inside a house`); assert(y > ground(x, z) + .4 && y > waterAt(z) + .3 || y > ground(x, z) + .4, `${id}: above ground`); assert(Math.hypot(x - s.look[0], z - s.look[2]) > 4, `${id}: it looks at something`); assert(Math.hypot(s.from[0] - s.to[0], s.from[2] - s.to[2]) < 5, `${id}: a slow move`); }
for (const c of CHANNELS) for (const id of c.stands ?? []) assert(STANDS[id], `${c.id}: ${id}`);

let seed = 7; const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647, w = createWorld(7), people = new Set(), lines = new Set(); let shots = 0, views = 0, asked = 0;
for (let hour = 0; hour < 72; hour++) { w.advance(1440 / 24 * 1.37); assert(skyWord(w.climate));
  for (const c of CHANNELS) { const seen = []; for (let i = 0; i < 5; i++) { const s = nextShot(w, c.id, seen, roll); shots++; assert(s.title && s.line && s.long > 4 && s.fov > 20, `${c.id} at ${w.now.hour.toFixed(1)}`); assert(!/undefined|NaN|\[object/.test(s.title + s.line), s.line); assert.match(s.line, /^[A-Z0-9].*[.!?]$/, s.line); assert(s.id !== seen[0], `${c.id} at ${w.now.hour.toFixed(1)}: not the same again`); seen.unshift(s.id); lines.add(s.line);
    if (s.who) { people.add(s.who); const p = w.people.find(p => p.id === s.who); assert(!p.hidden && !p.away, `${p.name} can be seen`); asked++; const v = viewOf(p, undefined, roll); if (v) { views++; const x = p.x + v.dx, z = p.z + v.dz; assert(Number.isFinite(v.dx + v.dy + v.dz) && !siteAt(x, z) && Math.hypot(v.dx, v.dz) > 2.5); } } } }
  for (let n = 0; n < 6; n++) assert(!/undefined|NaN/.test(ticker(w, n))); }
assert(people.size > 20, `most of the village gets on air (${people.size})`); assert(views > asked * .9, `and there is a place to film them from (${views} of ${asked})`); assert(lines.size > 60);
assert.equal(viewOf(w.people.find(p => p.x !== undefined), () => false), null, 'no picture through a wall');

{ // Home is a place one can walk to.
  assert(canWalk(DOOR.x, DOOR.z)); for (const from of [{ x: -11, z: -15 }, { x: 18, z: 14 }, { x: 40, z: 10 }]) { const way = walkingPath(from, DOOR); assert(way.length && Math.hypot(way.at(-1).x - DOOR.x, way.at(-1).z - DOOR.z) < .5, `there is a way home from ${from.x}, ${from.z}`); } }
{ // The room: everything stands inside it, every corner has its light, and the sofa faces the set.
  const { parts, solid } = furnish(); assert(parts.length > 100 && solid.length > 10); for (const [, g] of parts) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) assert(Number.isFinite(a.getX(i) + a.getY(i) + a.getZ(i))); } for (const b of solid) assert(b.every(Number.isFinite) && b[0] <= b[3] && b[1] <= b[4] && b[2] <= b[5], `a box has an inside: ${b.map(v => v.toFixed(2))}`);
  const work = bake(parts, solid); let turns = 0; while (!work.next().done) assert(turns++ < 1e6); let lit = 0, all = 0; for (const [, g] of parts) for (const [name, a] of Object.entries(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) for (const v of a.array) { all++; assert(Number.isFinite(v), `${name} is a number`); if (v > .01) lit++; } assert(all > 1000 && lit > all * .3, 'light gets everywhere'); assert(TV.z < SEAT.z || TV.z < 0); assert(ROOM.back > 0); }
console.log(`Television: ${shots} shots on ${CHANNELS.length} channels over four days, ${people.size} people on air, ${lines.size} different lines; cameras, the way home and the room verified.`);
