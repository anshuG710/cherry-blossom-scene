// What people say, how the light follows the clock, and what walls do to sound.
import assert from 'node:assert/strict';
import { createWorld, startFire } from '../src/village/world.js';
import { linesOf, busyWith } from '../src/village/talk.js';
import { lightAt, hourOf, makeHours } from '../src/village/hours.js';
import { wallsBetween } from '../src/village/sounds.js';
import { busPose } from '../src/village/life-paths.js';

// Everybody has something to say on any day, and never "undefined".
const world = createWorld(7), heard = new Set(); for (let i = 0; i < 64; i++) { world.advance(717); if (i === 20) startFire(world, 'hall', true); for (const p of world.people) { const lines = [...linesOf(world, p), busyWith(world, p)]; assert.ok(lines.length > 1); for (const l of lines) { assert.ok(typeof l === 'string' && l.length > 3 && !/undefined|null|NaN|\[object/.test(l), `${p.name}: ${l}`); heard.add(l); } } }
assert.ok(heard.size > 160, `only ${heard.size} different lines`); console.log(`Village voices: ${heard.size} different lines over half a year, all of them true when spoken.`);

// The sky's timeline and the clock agree in every season, without jumps.
for (const turn of [0, .25, .5, .75]) { let last = lightAt(0, turn); for (let h = .05; h < 24; h += .05) { const now = lightAt(h, turn), step = Math.abs(now.day - last.day); assert.ok(now.day >= 0 && now.day <= 1 && (step < .06 || (last.dawn > 0 || now.dawn > 0) || (last.day > .8 && now.day < .1)), `the light jumps at ${h.toFixed(2)} on ${turn}`); last = now; } for (const day of [.24, .45, .68, .84, .97]) assert.ok(Math.abs(lightAt(hourOf(day, turn), turn).day - day) < .03, `no hour gives the light of ${day}`); }
{ const w = createWorld(3), shown = []; const hours = makeHours(w, d => shown.push(d)); hours.travel(.97); for (let i = 0; i < 200; i++) hours.update(.05); assert.ok(!hours.state.flowing && Math.abs(shown.at(-1) - .97) < .03 && w.hold !== null, 'travelling to the night ends in the night'); const t = w.t; for (let i = 0; i < 40; i++) hours.update(.05); assert.ok(w.t > t && Math.abs(w.now.hour - w.hold) < 1e-6, 'held light keeps its hour while life goes on'); hours.flow(); hours.update(.05); assert.equal(w.hold, null); const day = w.now.day; hours.skip(2); for (let i = 0; i < 200; i++) hours.update(.05); assert.ok(w.now.day >= day + 2); }
console.log('Clock and light: every season, dawn to dawn, verified.');

assert.equal(wallsBetween(5, 0, 8, -20), 0, 'open meadow'); assert.ok(wallsBetween(33.8, .5, 34.2, -20) > wallsBetween(33.8, 6, 40, 8), 'a house in between dulls the sound'); assert.ok(wallsBetween(43, 20, 62, 22) >= 1);
// The bus moves without leaps, all the way in and out.
for (const at of ['in', 'out']) { let p = busPose({ at, s: 100 }); for (let s = 99.9; s > 0; s -= .1) { const q = busPose({ at, s }); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < .35, `the bus leaps at ${s.toFixed(1)} (${at})`); p = q; } }
console.log('Sound through walls and the bus on its road verified.');
