// Fishing from the pier and the banks. The rod is a spring with a tip that lags behind the hands; the line hangs, tightens and pulls it round; a
// float rides the water until something takes it. What the angler does (cast, wait, strike, play the fish, lift it out, look at it)
// and what the tackle does are one story told once here, so hands, rod, line and water always agree. What bites, and when, is known
// to the simulation (jobs.js): `p.catch` is brought up here, out of the shoal it swam in.
import * as THREE from 'three';
import { HIP, PELVIS, TRUNK, HEAD, HAND, CHEST, TOOL, lerp, sm, clamp, turnBy } from './skeleton.js';
import { play } from './motion.js';
import { POSES, LOADS, put as hand, shaft, stand, seated, lean, balance, span, noise, feet } from './poses.js';
import { waterBy } from '../waters.js';

const { sin, cos, max, min, abs, hypot, exp, sqrt, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ROD = 2.55, HOLD = .36, REEL = .27, rnd = (a, b) => a + (b - a) * Math.random(), up = V(0, 1, 0);
/** How each part is held: rod up from level, rod to the side, right fist from the hips (x y z), lean, turn, pull on the line, speed of change. */
const HELD = { ready: [.62, .05, -.06, .32, .42, .04, 0, .02, 7], wait: [.34, .04, -.05, .27, .42, .02, 0, .05, 5], nibble: [.24, .04, -.05, .28, .47, .12, 0, .10, 7], strike: [1.20, -.05, -.10, .46, .30, -.16, -.10, .85, 20], fight: [.92, -.04, -.08, .36, .36, -.14, -.05, .75, 6], reel: [.36, .03, -.05, .28, .42, .05, 0, .16, 6], land: [1.24, .02, -.13, .40, .34, -.08, -.04, .30, 5], admire: [1.05, -.25, -.20, .26, .30, .02, .04, 0, 5] };

export const newRod = () => ({ mode: 'ready', t: 0, long: 1.2, held: null, crank: 0, turns: 0, take: 0, goal: V(), tip: V(), speed: V(), end: V(), fall: V(), target: V(), from: V(), out: .9, caught: 0, fish: 0, pull: 0, live: false, wet: false, dip: 0, level: .19, had: -1, bite: null, prey: null });
/** Where the float is meant to land: ahead, far enough out to have water under it. */
function aim(a, r) { const way = a.yaw + rnd(-.18, .18), W = waterBy(a.x, a.z), out = rnd(3.2, 4.4); let far = 2; for (let d = 1.4; d < 8; d += .2) { const x = a.x + sin(way) * d, z = a.z + cos(way) * d; if (W.edge(x, z) < -.7) { far = d; if (d >= out) break; } else if (far > 2 && d > far + .3) break; } r.target.set(a.x + sin(way) * far, 0, a.z + cos(way) * far); r.water = W; r.level = r.target.y = W.level(r.target.x, r.target.z); }
const go = (r, mode, long) => { r.mode = mode; r.t = 0; r.long = long; };
/** The fish is where it belongs, in the basket or in the water. */
const drop = r => { if (r.prey) r.prey.shown = false; r.prey = r.bite = null; r.fish = 0; };
/** Rod down: another job, or nobody looking. */
export function layDown(r) { drop(r); if (r.mode === 'ready') return; go(r, 'ready', 1.6); r.held = null; r.take = 0; }

/** The next moment of the story. `on` is the water it happens in: ring(x, z, size) marks it, heard(name, at) is for the ears. */
export function think(a, dt, on) {
  const r = a.rod, ring = on.ring, got = a.p.catch; r.t += dt;
  if (r.mode === 'wait' && r.t > .6 && got && got.t !== r.had && on.now() - got.t < 14) { r.had = got.t; r.bite = got; go(r, 'nibble', rnd(.9, 1.5)); } const u = r.t / r.long;
  if (u >= 1) {
    if (r.mode === 'ready') { aim(a, r); r.from.copy(r.end); r.cast = false; go(r, 'cast', 1.55); }
    else if (r.mode === 'cast') go(r, 'wait', rnd(14, 34));
    else if (r.mode === 'wait') Math.random() < .5 ? go(r, 'nibble', rnd(1.4, 3.2)) : go(r, 'reel', rnd(3, 4.5));
    else if (r.mode === 'nibble') { go(r, 'strike', .55); ring(r.end.x, r.end.z, 1.1); on.heard('splash', r.end); }
    else if (r.mode === 'strike') { if (r.bite) { r.fish = r.bite.cm / 28; r.prey = on.lend(r); go(r, 'fight', 2.4 + r.bite.cm * .055); } else go(r, 'reel', rnd(3, 4)); }      // now and then they pull too soon
    else if (r.mode === 'fight') { ring(r.end.x, r.end.z, 1.8); on.heard('splash', r.end); go(r, 'land', 2.6); r.from.copy(r.end); }
    else if (r.mode === 'land') go(r, 'admire', rnd(3.4, 4.6)); else if (r.mode === 'admire') { if (r.bite?.back) { ring(r.goal.x, r.goal.z, 1.2); on.heard('splash', r.goal); } drop(r); go(r, 'ready', rnd(1.2, 2.4)); } else go(r, 'ready', rnd(1.2, 2.4));
  }
  const m = r.mode, t = r.t, w = [...(HELD[m] ?? HELD.wait)];
  if (m === 'cast') { const back = span(t, 0, .46, .50, .74), after = sm((t - .74) / .6); w[0] = lerp(lerp(.40, 2.15, back), .34, after); w[1] = -.10 * back; w[2] = lerp(-.05, -.21, back); w[3] = lerp(.38, .52, back) - after * .10; w[4] = lerp(.50, .10, back) - after * .08; w[5] = lerp(.14, -.13, back) * (1 - after * .8); w[6] = lerp(.10, -.30, back) * (1 - after * .8); w[7] = 0; w[8] = 19; }
  if (m === 'fight') { const s = sin(t * 2.1), v = sin(t * .83 + 1); w[0] += s * .20; w[1] += v * .22; w[3] += s * .06; w[4] -= s * .05; w[5] -= s * .07; w[6] += v * .08; w[7] = .62 + .28 * max(0, sin(t * 3.7) * sin(t * 1.3 + 2)) + .15 * s; }
  if (m === 'nibble') w[7] = .06 + .10 * max(0, sin(t * 7)); if (!r.held) r.held = w.slice(); const k = 1 - exp(-dt * w[8]); for (let i = 0; i < 8; i++) r.held[i] += (w[i] - r.held[i]) * k; if (abs(r.pull - r.held[7]) < 9) r.pull = r.held[7];
  r.turns += ((m === 'reel' ? 1 : m === 'fight' ? .85 * (sin(t * 2.1 + .8) < .3 ? 1 : .1) : 0) - r.turns) * (1 - exp(-dt * 6)); r.crank += r.turns * dt * 8.5; r.busy = (r.busy ?? 0) + ((m === 'reel' || m === 'fight' ? 1 : 0) - (r.busy ?? 0)) * (1 - exp(-dt * 5)); r.take = m === 'land' ? sm((t - 1.1) / .9) : m === 'admire' ? 1 - sm((t - r.long + 1) / .8) : 0;
}
/** Sitting on the edge or standing at the rail, both hands on the rod. */
export function fish(P, a) {
  const r = a.rod, h = r.held ?? HELD.ready, m = r.mode; if (a.seat) { play('sitdown', 9, P); P[HEAD + 1] = P[TRUNK + 1] = P[CHEST + 1] = 0; P[TRUNK] = -.02 + noise(a.t * .5, a.luck) * .015; P[CHEST] = .10; P[HEAD] = .05; P[PELVIS] = -.08; seated(P, a); } else { play('stand', a.t, P); P[HEAD + 1] = 0; feet(P, 1, .16, 0, .13, 0, .10, .05); feet(P, 0, -.16, 0, -.05, 0, .35, .1); P[HIP + 1] -= .045 + (m === 'fight' ? .05 : 0); P[HIP + 2] = .03 - (h[5] < 0 ? .06 : 0); }
  const s = noise(a.t * .7, a.luck) * .008; lean(P, h[5], h[5] * .5, -h[5] * .6, h[6], 0, 0); const x = P[HIP] + h[2], y = P[HIP + 1] + h[3] + s, z = P[HIP + 2] + h[4], c = cos(h[0]), dx = sin(h[1]) * c, dy = sin(h[0]), dz = cos(h[1]) * c, b = -HOLD;
  shaft(P, x + dx * b, y + dy * b, z + dz * b, dx, dy, dz, HOLD, .10, { thumbs: [1, 1] });
  if (r.busy > .01) { const q = r.crank, cx = x + dx * (REEL - HOLD) + .075, cy = y + dy * (REEL - HOLD) - .055 + sin(q) * .034, cz = z + dz * (REEL - HOLD) + cos(q) * .034; hand(P, 1, cx, cy, cz, { twist: .3, flex: .2, out: .75, curl: .72, thumb: .8, grip: 1, axis: [-.9, .1, .3] }, r.busy); }
  if (r.take > .01) { hand(P, 1, .17, P[HIP + 1] + .36, P[HIP + 2] + .38, { twist: .2, flex: .1, out: .6, curl: .62, thumb: .6, grip: 1, axis: [.1, .95, .2] }, r.take); }
  if (m === 'admire') { a.smile = max(a.smile, span(r.t, .1, .6, 2.6, r.long)); P[HEAD] += .12; P[HEAD + 1] += .30; } if (m === 'fight') { a.press = max(a.press, .8); a.brow = .5; } if (m === 'nibble') a.brow = .8; if (m === 'strike') a.jaw = max(a.jaw, .25);
  if (!a.seat) balance(P, .6); if (a.sits?.ledge) a.lay('creelbox', .52, 0, -.34, .3);
}
POSES.fish = fish;
/** On the way: over the right shoulder, tip behind. */
LOADS.rod = (P, a) => { const s = sin(a.phase * 4 * PI) * .006; shaft(P, -.25 - 0, 1.10 + s - .72 * .2, .24 + .69 * .2, 0, .72, -.69, .2, null); P[HAND[0] + 6] = .35; };

// ── The tackle itself ────────────────────────────────────────────────────────
const RINGS = 13, SIDES = 6, LINE = 26, p = V(), q = V(), d = V(), n = V(), b = V(), e1 = V(), e2 = V(), f = V(), base = V(), tip0 = V(), one = V(1, 1, 1), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
const lathe = (points, sides, color) => { const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides), c = new THREE.Color(color), all = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < all.length; i += 3) c.toArray(all, i); g.setAttribute('color', new THREE.BufferAttribute(all, 3)); return g; };
/** A silver-brown char, a hand and a half long, nose up. */
function fishShape() {
  const g = new THREE.SphereGeometry(1, 14, 12), v = g.attributes.position, c = new Float32Array(v.count * 3), dark = new THREE.Color('#5f6a4c'), pale = new THREE.Color('#dcdccb'), mix = new THREE.Color(); for (let i = 0; i < v.count; i++) { const y = v.getY(i), x = v.getX(i), z = v.getZ(i), tail = clamp((-y - .72) / .28), w = 1 - tail * .55; v.setXYZ(i, x * .017 * w * (1 - tail * .7), y * .115 - (tail > 0 ? tail * .022 : 0), z * .030 * (1 - .25 * max(0, y)) * (1 + tail * 1.5) + 0); mix.copy(pale).lerp(dark, clamp(z * .9 + .5)); mix.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g.translate(0, -.12, 0);
}
export function makeAnglers(parent, world, most = 3) {
  let water = null; const drawn = new Set(), out = new Set(), events = [];                                              // water: { schools, river }, once there are any
  const sets = [], rings = [], wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), thread = new THREE.LineBasicMaterial({ color: '#e9ece8', transparent: true, opacity: .55, depthWrite: false }); let used = 0;
  const shapes = { reel: lathe([[0, -.026], [.036, -.026], [.036, -.020], [.022, -.018], [.022, .018], [.036, .020], [.036, .026], [0, .026]], 16, '#6a4a30').rotateZ(PI / 2), crank: lathe([[0, 0], [.004, 0], [.004, .05], [.008, .052], [.008, .078], [0, .08]], 6, '#c9b27a').rotateZ(-PI / 2), float: lathe([[0, -.05], [.003, -.045], [.009, -.012], [.012, .004], [.008, .018], [.0025, .024], [.002, .070], [0, .072]], 8, '#d8432e'), fish: fishShape() };
  const make = (g, name) => { const m = new THREE.Mesh(g, wood); m.name = name; m.castShadow = true; m.frustumCulled = false; m.userData.moves = true; return m; };
  function newSet() {
    const group = new THREE.Group(), rod = new THREE.BufferGeometry(), index = [], color = [], cork = new THREE.Color('#b08a5a'), cane = new THREE.Color('#8a6a34'), wrap = new THREE.Color('#5a2a1e'); for (let i = 0; i < RINGS; i++) for (let k = 0; k < SIDES; k++) (i < 3 ? cork : i % 3 === 0 ? wrap : cane).toArray(color, color.length); for (let i = 0; i < RINGS - 1; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, c = i * SIDES + (k + 1) % SIDES; index.push(a, c, a + SIDES, c, c + SIDES, a + SIDES); }
    rod.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage)); rod.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage)); rod.setAttribute('color', new THREE.BufferAttribute(new Float32Array(color), 3)); rod.setIndex(index);
    const line = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE * 3), 3).setUsage(THREE.DynamicDrawUsage)); const s = { group, rod: make(rod, 'fishing rod'), reel: make(shapes.reel, 'fishing reel'), crank: make(shapes.crank, 'reel handle'), float: make(shapes.float, 'float'), fish: make(shapes.fish, 'catch'), line: new THREE.Line(line, thread) }; s.line.frustumCulled = false; s.line.name = 'fishing line'; group.name = 'tackle'; group.add(s.rod, s.reel, s.crank, s.float, s.fish, s.line); parent.add(group); return s;
  }
  function ring(x, z, size = 1) { if (water) { water.river.stir(x, z, size * .42); return; } let r = rings.find(r => r.t > 1); if (!r && rings.length < 8) { const mesh = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#dfe9ea', transparent: true, depthWrite: false, opacity: 0 })); mesh.name = 'ripple'; mesh.userData.moves = true; parent.add(mesh); rings.push(r = { mesh, t: 2 }); } if (r) { r.t = 0; r.size = size; r.mesh.position.set(x, waterBy(x, z).level(x, z) + .012, z); } }
  const heard = (name, at) => { if (events.length < 12) events.push({ name, x: at.x, y: at.y, z: at.z }); };
  /** Fly, float, sink or hang: where the end of the line is now. */
  function lineEnd(a, r, dt, S) {
    const m = r.mode, t = r.t, hang = (long, k = 60, c = 5) => { p.copy(r.tip); p.y -= long; f.subVectors(p, r.end).multiplyScalar(k); r.fall.addScaledVector(f, dt).multiplyScalar(exp(-c * dt)); r.end.addScaledVector(r.fall, dt); };
    if (m === 'ready' || m === 'cast' && t < .66) { r.wet = false; hang(.75); r.slack = 0; } else if (m === 'cast') { if (!r.cast) { r.cast = true; r.from.copy(r.end); } const u = min(1, (t - .66) / .78), l = 1 - (1 - u) ** 1.35; r.end.lerpVectors(r.from, r.target, l); r.end.y += sin(u * PI) * 1.1 * (1 - u * .4); r.slack = .10 + u * .25; if (u >= 1 && !r.wet) { r.wet = true; ring(r.end.x, r.end.z, .9); heard('plop', r.end); r.fall.set(0, 0, 0); r.dip = .05; } }
    else if (m === 'wait' || m === 'nibble') { r.wet = true; r.target.x += sin(a.t * .13 + a.luck * 7) * .006 * dt; r.target.z += r.water.drift * .3 * dt; r.level = r.target.y = r.water.level(r.target.x, r.target.z); if (m === 'nibble') { const bite = max(0, sin(t * 6.3)) ** 3 * (t > r.long - .5 ? 1 : .55); if (bite > .5 && r.dip < .02) ring(r.target.x, r.target.z, .45); r.dip += (bite * .075 - r.dip) * (1 - exp(-dt * 22)); if (t > r.long - .32) r.dip += dt * .5; } else r.dip *= exp(-dt * 3); r.end.set(r.target.x, r.level + .006 + sin(a.t * 1.9 + a.luck * 9) * .006 - r.dip, r.target.z); r.slack = m === 'nibble' ? .10 : .22; }
    else if (m === 'strike') { r.end.y += ((r.long > 0 ? r.level - .10 : r.level) - r.end.y) * (1 - exp(-dt * 12)); r.slack = 0; }
    else if (m === 'fight') { const u = min(1, t / r.long), out = lerp(1, .42, sm(u)), g = a.t * 1.6; p.set(lerp(a.x, r.target.x, out) + (sin(g) + .4 * sin(g * 2.3)) * .55 * out, r.level - .05 + .04 * sin(g * 3), lerp(a.z, r.target.z, out) + (cos(g * .83) + .4 * sin(g * 1.7)) * .55 * out); r.end.lerp(p, 1 - exp(-dt * 4)); r.slack = 0; if ((r.splash = (r.splash ?? 0) - dt) < 0) { ring(r.end.x, r.end.z, rnd(.5, 1.1)); r.splash = rnd(.35, .9); } }
    else if (m === 'reel') { const u = min(1, t / r.long); p.lerpVectors(r.target, base, u * .72); if (u < .85) { p.y = r.level + .01; r.end.lerp(p, 1 - exp(-dt * 6)); } else { r.wet = false; hang(.75, 26, 4); } r.slack = .04; }
    else { if (m === 'land' && t < .2) r.fall.multiplyScalar(.5); r.wet = false; hang(lerp(1.15, .95, sm(t)), 34, 3.2); if (r.take > 0 && S) { q.copy(S.palm[1]).applyMatrix4(a.root); q.y += .10; r.end.lerp(q, r.take); if (r.take > .9) r.fall.set(0, 0, 0); } r.slack = r.take * .3; }
  }
  const on = { ring, heard, now: () => world.t,
    /** The very fish that was swimming nearest goes on the hook. */
    lend(r) { if (!water) return null; const { id, kind, cm } = r.bite, from = water.schools.lend(id, r.target.x, r.target.z, 45), g = water.schools.guest(); return Object.assign(g, { kind, cm, shown: false, x: from?.x ?? r.end.x, y: from?.y ?? r.level - .4, z: from?.z ?? r.end.z + .6, h: from?.h ?? 0, vig: 1, roll: 0, pitch: 0 }); } };
  /** The hooked fish: pulling this way and that, then on the line, in the hand, and off to the basket or home. */
  function hooked(a, r, S, dt, s) {
    const g = r.prey, m = r.mode, t = r.t, air = m === 'land' || m === 'admire'; p.copy(r.end); if (m === 'admire') { const u = sm((t - r.long + .75) / .7); if (u > 0) { if (r.bite.back) { r.goal.copy(r.target).lerp(base, .45); r.goal.y = r.level; } else r.goal.set(a.sits ? .52 : .40, a.sits ? .10 : .95, a.sits ? -.30 : -.10).applyMatrix4(a.root); p.lerp(r.goal, u); p.y += sin(u * PI) * .22; } }
    if (!g) { if (!air) return; s.fish.visible = true; s.fish.position.copy(p); const wag = (1 - r.take * .8) * sin(a.t * 17) * .30; s.fish.rotation.set(wag * .5, a.yaw + PI / 2 + wag, wag * .6); s.fish.scale.setScalar(r.fish * 1.25); return; }
    const half = .44 * g.cm / 100, near = min(1, dt * (air ? 60 : 7)); if (!air) { const dx = p.x - g.x, dz = p.z - g.z; if (hypot(dx, dz) > .02) g.h += turnBy(Math.atan2(dx, dz) - g.h) * min(1, dt * 7); g.roll = sin(t * 13) * .4; g.pitch *= 1 - near; g.x += (p.x - sin(g.h) * half - g.x) * near; g.z += (p.z - cos(g.h) * half - g.z) * near; g.y += (r.level - lerp(.34, .07, min(1, t / r.long)) - g.y) * near; }
    else { g.pitch += (lerp(1.35, .1, r.take) - g.pitch) * min(1, dt * 7); g.h = a.yaw + PI / 2; g.roll = 0; g.vig = lerp(1, .5 + .5 * sin(t * 5) ** 2, r.take); g.x = p.x + sin(t * 17) * .008; g.y = p.y - half * (1 - r.take); g.z = p.z; } g.shown = true;
  }
  return {
    on, events, set water(w) { water = w; }, begin() { used = 0; drawn.clear(); }, end(dt) { for (const r of out) if (!drawn.has(r)) { layDown(r); out.delete(r); } for (let i = used; i < sets.length; i++) sets[i].group.visible = false; for (const r of rings) { r.t += dt / 1.5; r.mesh.visible = r.t < 1; if (r.t < 1) { r.mesh.scale.setScalar((.08 + r.t * .55) * r.size); r.mesh.material.opacity = .5 * (1 - r.t) ** 1.5; } } },
    /** Draw the rod of `a`, whose fist is where the solved body `S` has it. `how`: 'held', 'carried' or 'lying'. */
    draw(a, S, dt, how) {
      if (used >= most) return; const s = sets[used] ??= newSet(), r = a.rod; drawn.add(r); out.add(r); const P = a.P, c = cos(a.yaw), w = sin(a.yaw); used++; s.group.visible = true; const free = how !== 'held';
      if (how === 'lying') { base.set(-.46, .035, -1.25).applyMatrix4(a.root); d.set(0, .004, 1); } else { d.set(P[TOOL + 3], P[TOOL + 4], P[TOOL + 5]).normalize(); base.copy(S.palm[0]).addScaledVector(d, -(how === 'carried' ? .2 : HOLD)).applyMatrix4(a.root); }
      d.set(d.x * c + d.z * w, d.y, -d.x * w + d.z * c);
      // Taken up and laid down it slides through the hand; it is never in two places at once.
      if (r.how !== how) { r.mix = r.how && r.live ? 1 : 0; r.how = how; (r.base0 ??= V()).copy(r.base1 ?? base); (r.dir0 ??= V()).copy(r.dir1 ?? d); } if (r.mix > 0) { r.mix = max(0, r.mix - dt / .7); const u = sm(r.mix); base.lerp(r.base0, u); d.lerp(r.dir0, u).normalize(); } (r.base1 ??= V()).copy(base); (r.dir1 ??= V()).copy(d); tip0.copy(base).addScaledVector(d, ROD);
      // The tip is a weight on a spring, dragged along by the hands and pulled at by the line.
      if (!r.live || r.tip.distanceTo(tip0) > 2.4 || dt > .2) { r.live = true; r.tip.copy(tip0); r.speed.set(0, 0, 0); r.end.copy(tip0); r.end.y -= .7; r.fall.set(0, 0, 0); r.was = tip0.clone(); if (r.mode !== 'ready') { r.mode = 'ready'; r.t = 0; r.long = 1; r.fish = 0; } }
      const steps = max(1, Math.ceil(dt / .009)), h = dt / steps; n.subVectors(tip0, r.was).multiplyScalar(dt > 0 ? 1 / dt : 0); if (n.length() > 30) n.setLength(30); for (let i = 0; i < steps; i++) { q.copy(r.was).lerp(tip0, (i + 1) / steps); f.subVectors(q, r.tip).multiplyScalar(260); b.subVectors(n, r.speed).multiplyScalar(13); f.add(b); if (!free) { b.subVectors(r.end, r.tip).normalize(); f.addScaledVector(b, 260 * .95 * r.pull * (r.wet || r.mode === 'land' || r.mode === 'fight' || r.mode === 'strike' ? 1 : .06)); } r.speed.addScaledVector(f, h); r.tip.addScaledVector(r.speed, h); } r.was.copy(tip0);
      n.subVectors(r.tip, tip0); n.addScaledVector(d, -n.dot(d)); const off = min(n.length(), ROD * .62); if (off > 1e-5) n.normalize(); const pos = s.rod.geometry.attributes.position, nor = s.rod.geometry.attributes.normal, short = 1 - .55 * (off / ROD) ** 2; e1.copy(abs(d.y) < .9 ? up : one).addScaledVector(d, 0).cross(d).normalize(); e2.crossVectors(d, e1);
      const curve = (u, out) => out.copy(base).addScaledVector(d, u * ROD * (u < .3 ? 1 : lerp(1, short, (u - .3) / .7))).addScaledVector(n, off * (.10 * u + .90 * u ** 2.3)); for (let i = 0; i < RINGS; i++) { const u = i < 3 ? [0, .10, .19][i] : lerp(.192, 1, (i - 3) / (RINGS - 4)), rad = i < 3 ? .0125 : lerp(.0085, .0018, u); curve(u, p); for (let k = 0; k < SIDES; k++) { const g = k / SIDES * 2 * PI, x = cos(g), y = sin(g), o = i * SIDES + k; nor.setXYZ(o, e1.x * x + e2.x * y, e1.y * x + e2.y * y, e1.z * x + e2.z * y); pos.setXYZ(o, p.x + nor.getX(o) * rad, p.y + nor.getY(o) * rad, p.z + nor.getZ(o) * rad); } } pos.needsUpdate = nor.needsUpdate = true; curve(1, r.tip); r.top = r.top ?? V(); r.top.copy(r.tip);
      Q.setFromAxisAngle(up, a.yaw); q.copy(base).addScaledVector(d, REEL * a.size); q.y -= .045; s.reel.position.copy(q); s.reel.quaternion.copy(Q); s.crank.position.copy(q).add(p.set(.028, 0, 0).applyQuaternion(Q)); s.crank.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromAxisAngle(p.set(1, 0, 0), -r.crank)); s.crank.position.add(p.set(0, sin(r.crank) * .030, cos(r.crank) * .030).applyQuaternion(Q));
      s.float.visible = s.line.visible = !free; s.fish.visible = false; if (free) return; if (dt > 0) lineEnd(a, r, dt, S);
      s.float.position.copy(r.end); s.float.visible = r.mode !== 'fight' && r.mode !== 'strike' || r.end.y > r.level - .03; s.float.rotation.set(r.wet ? sin(a.t * 1.3) * .10 : 0, 0, r.wet ? cos(a.t * 1.7) * .12 : 0); if (r.bite && ['fight', 'land', 'admire'].includes(r.mode)) { hooked(a, r, S, dt, s); if (r.mode !== 'fight') s.float.position.y += .16; }
      const at = s.line.geometry.attributes.position, gap = r.top.distanceTo(r.end), sag = min(1.0, sqrt(gap) * r.slack * .55); for (let i = 0; i < LINE; i++) { if (i < 6) { curve(.12 + .88 * i / 6, p); p.y -= .014; } else { const u = (i - 6) / (LINE - 7); p.lerpVectors(r.top, r.end, u); p.y -= 4 * u * (1 - u) * sag; if (r.wet && p.y < r.level) p.y = max(p.y, r.level + .002 - (u > .97 ? .1 : 0)); } at.setXYZ(i, p.x, p.y, p.z); } at.needsUpdate = true;
    },
  };
}
