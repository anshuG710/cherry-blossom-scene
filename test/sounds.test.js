// The village by ear, without a browser: a stand-in for Web Audio that is as strict as the real one, carried round the
// valley for a market day and an evening at the temple. Whatever the real one would refuse, this one refuses too.
import assert from 'node:assert/strict';
import { createWorld, startFire } from '../src/village/world.js';
import { villageSounds } from '../src/village/sounds.js';
import { sites, plaza } from '../src/village/plan.js';
import { ground } from '../src/landscape.js';

const real = (v, what) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${what}: ${v} is not a number a sound can have`); return v; };
class Param { constructor(v = 0) { this.v = v; } get value() { return this.v; } set value(v) { this.v = real(v, 'value'); }
  setValueAtTime(v, t) { this.v = real(v, 'set'); real(t, 'time'); assert(t >= 0); return this; } linearRampToValueAtTime(v, t) { this.v = real(v, 'ramp'); real(t, 'time'); return this; }
  exponentialRampToValueAtTime(v, t) { assert(real(v, 'curve') > 0, 'a curve never reaches nothing'); real(t, 'time'); this.v = v; return this; } setTargetAtTime(v, t, c) { this.v = real(v, 'target'); real(t, 'time'); assert(real(c, 'ease') >= 0); return this; } cancelScheduledValues() { return this; } }
let open = 0, made = 0; class Node { constructor() { for (const k of ['gain', 'frequency', 'Q', 'detune', 'pan', 'delayTime', 'playbackRate', 'positionX', 'positionY', 'positionZ']) this[k] = new Param(1); made++; }
  connect(to) { assert(to instanceof Node || to instanceof Param, 'joined to something that can hear it'); return to; } disconnect() {} start(t = 0) { assert(!this.on, 'started once'); real(t, 'start'); this.on = true; open++; } stop(t = 0) { assert(this.on, 'stopped after it started'); real(t, 'stop'); if (!this.off) open--; this.off = true; } }
const make = () => new Node(), listener = Object.fromEntries(['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'].map(k => [k, new Param()]));
const ctx = { currentTime: 0, sampleRate: 8000, listener, createGain: make, createBiquadFilter: make, createPanner: make, createStereoPanner: make, createOscillator: make, createBufferSource: make, createDelay: make, createBuffer: (n, l) => ({ getChannelData: () => new Float32Array(l) }) };

const world = createWorld(5), S = villageSounds(ctx, make(), make(), { fine: false }), at = s => ({ x: s.x, y: ground(s.x, s.z), z: s.z }), M = sites.mandir, beast = (x, z) => ({ x, y: ground(x, z), z });
const crowd = { clock: 0, actors: world.people.map(p => ({ p, x: p.x, y: 0, z: p.z, speed: 1 })) }, village = { crowd, temple: { events: [] }, anglers: { events: [] }, wheel: { position: { x: -14, y: 1, z: 20 } }, waterworks: { state: { x: -18, y: 1, z: 34, roar: .6, hall: { x: -16, y: 1, z: 28 } } },
  beasts: { cows: [beast(0, 30)], calves: [beast(2, 30)], goats: [beast(4, 30)], hens: [beast(6, 30)], ducks: [beast(8, 30)], dog: beast(10, 30), fox: null, cats: [beast(12, 30)] }, life: { bus: { here: false, x: 40, y: 0, z: 40, speed: 0, back: false }, smoke: { burn: 0 } } };
const places = { mill: village.wheel.position, station: village.waterworks.state.hall, square: at(plaza), temple: at(M), tea: at({ x: 46, z: 24 }), far: { x: 0, y: 40, z: -400 } }, ears = Object.values(places), heard = new Set(), camera = { position: { x: 0, y: 0, z: 0 }, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
/** `minutes` of village life, the listener moving on every quarter of an hour. */
function listen(minutes, only = null) { for (let i = 0; i < minutes * 4; i++) { world.advance(.25); ctx.currentTime += .5; crowd.clock += .5; for (const a of crowd.actors) { a.x = a.p.x; a.z = a.p.z; a.y = ground(a.x, a.z); } const e = only ?? ears[Math.floor(i / 60) % ears.length]; Object.assign(camera.position, { x: e.x + 3, y: e.y + 1.6, z: e.z + 3 }); const b = world.bus; Object.assign(village.life.bus, { here: b.at !== 'away', speed: b.at === 'home' ? 0 : 5, back: i % 40 < 10 }); if (i % 97 === 0) village.temple.events.push({ name: i % 2 ? 'ghanta' : 'ghanti', x: M.x, y: 3, z: M.z, force: .5 }); S.tick({ camera, world, village, wet: i % 200 < 50 ? .8 : 0 }); for (const k in S.steady) heard.add(k); } }

world.climate.pinned = 'clear'; world.advance(1440 * 3 + 60 * 6 - world.t); listen(60 * 7); for (const k of ['mill', 'weir', 'station', 'chatter', 'spout']) assert(heard.has(k), `${k} is heard on a market morning (${[...heard]})`);
// Each of them sits where it is, whatever its parts are called.
for (const k in S.steady) assert(S.steady[k].seat.place instanceof Node && S.steady[k].level instanceof Node, `${k} has a place of its own`);
world.advance(1440 * 3 + 60 * 17.4 - world.t); listen(160, places.temple); for (const k of ['handbell', 'court']) assert(heard.has(k), `${k} is heard in the evening (${[...heard]})`);
// Fire, thunder, and then nothing at all: whoever walks away leaves no sound running.
startFire(world, 'hall', false); village.life.smoke.burn = .6; listen(6, at(sites.hall)); assert(heard.has('fire')); for (const away of [60, 900]) S.thunder({ away, strength: 1 }); village.life.smoke.burn = 0; listen(12, places.far); assert.deepEqual(Object.keys(S.steady), [], 'far away it is quiet');
// Whoever stands at the temple bell hears it above everything else, also while a song plays; and it never has to wait for a free channel.
const told = [], strike = S.make.ghanta; S.make.ghanta = (to, when, force, echo, much) => { told.push(much); strike(to, when, force, echo, much); };
const bellAt = (away, music) => { ctx.currentTime += 60; Object.assign(camera.position, { x: M.x - away, y: 3, z: M.z }); village.temple.events.push({ name: 'ghanta', x: M.x, y: 3, z: M.z, force: .8 }); told.length = 0; S.tick({ camera, world, village: { ...village, crowd: { clock: 0, actors: [] } }, wet: 0, music }); assert.equal(told.length, 1, 'one blow, one note'); return told[0]; };
const near = bellAt(5), song = bellAt(5, true), valley = bellAt(60); assert(near > 5 && song > near * 2 && valley < near / 2, `bell ${near.toFixed(2)} near, ${song.toFixed(2)} under a song, ${valley.toFixed(2)} from afar`);
ctx.currentTime += 60; while (S.from(M.x, 3, M.z, 100, 30)); assert(S.from(M.x, 3, M.z, 230, 8), 'the big bell is heard even when every channel is busy');
console.log(`Village by ear: ${heard.size} lasting sounds (${[...heard].sort().join(', ')}), ${made} parts, none of them out of range.`);
