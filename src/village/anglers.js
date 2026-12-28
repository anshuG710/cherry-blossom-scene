// What a villager with a rod does to the water: the cast, a line that hangs and swings by its own weight, the float, the
// bite and the fish that comes out. When and what somebody catches is decided in jobs.js; here one sees it happen.
import * as THREE from 'three';
import { round, paint } from './build.js';
import { waterBy } from '../waters.js';
import { build } from '../performance.js';
import { clamp, smooth } from './random.js';

const { sin, cos, hypot, random, PI } = Math, N = 12, lerp = (a, b, t) => a + (b - a) * t, V = () => new THREE.Vector3();
export function makeAnglers(parent, world, crowd, schools, river) {
  const MOST = build.lite ? 4 : 8, floatG = round([[0, -.10], [.004, -.095], [.006, -.05], [.024, -.02], [.028, .005], [.020, .03], [.007, .045], [.005, .11], [0, .112]], '#ffffff', 10), c = floatG.attributes.color, p0 = floatG.attributes.position, tone = new THREE.Color(); for (let i = 0; i < c.count; i++) { tone.set(p0.getY(i) > .004 ? '#d8331d' : '#f1ead8'); c.setXYZ(i, tone.r, tone.g, tone.b); }
  const floats = new THREE.InstancedMesh(floatG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 }), MOST); floats.name = 'floats'; floats.frustumCulled = false; floats.count = 0; parent.add(floats);
  const thread = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MOST * N * 2 * 3), 3); at.setUsage(THREE.DynamicDrawUsage); thread.setAttribute('position', at); const lines = new THREE.LineSegments(thread, new THREE.LineBasicMaterial({ transparent: true, opacity: .62 })); lines.name = 'fishing lines'; lines.frustumCulled = false; parent.add(lines);
  const rods = new Map(), events = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), lean = V(), a = V(), hand = V();
  let used = 0, floatN = 0;
  const heard = (name, x, y, z) => { if (events.length < 12) events.push({ name, x, y, z }); };

  /** Where the float should land: straight ahead, far enough out to have water under it. */
  function aim(o) { const { x, z, yaw } = o.actor, side = (random() - .5) * .22; for (let d = 2.3; d < 8; d += .25) { const px = x + sin(yaw + side) * d, pz = z + cos(yaw + side) * d; if (o.water.edge(px, pz) < -.75) { const e = d + random() * .8, tx = x + sin(yaw + side) * e, tz = z + cos(yaw + side) * e; o.to.set(tx, o.water.level(tx, tz), tz); if (o.water.edge(tx, tz) > -.4) o.to.set(px, o.to.y, pz); return true; } } return false; }
  function begin(actor) { const o = { actor, x: actor.x, z: actor.z, water: waterBy(actor.x, actor.z), phase: 'cast', t: 0, to: V(), float: V(), from: V(), speed: V(), dip: 0, dipping: 0, next: 0, stay: 20, seen: actor.p.catch?.t ?? -1, rope: Array.from({ length: N }, V), was: Array.from({ length: N }, V), fresh: true, fish: null, prey: null }; return aim(o) ? o : null; }
  /** A string of weights: each keeps its distance to the next, all of them fall, both ends are held. */
  function swing(o, tip, end, long, dt, floor) {
    const { rope, was } = o; if (o.fresh || rope[0].distanceTo(tip) > 1.5) { for (let i = 0; i < N; i++) was[i].copy(rope[i].lerpVectors(tip, end, i / (N - 1))); o.fresh = false; }
    const h = Math.min(dt, .04), wind = world.climate.wind ?? 1; for (let i = 1; i < N - 1; i++) { a.subVectors(rope[i], was[i]).multiplyScalar(Math.exp(-h * 3.2)); was[i].copy(rope[i]); rope[i].add(a); rope[i].y -= 5.2 * h * h; rope[i].x += .10 * wind * h * h * sin(rope[i].z + performance.now() * .0007); }
    const piece = long / (N - 1); for (let k = 0; k < 7; k++) { rope[0].copy(tip); rope[N - 1].copy(end); for (let i = 1; i < N; i++) { a.subVectors(rope[i], rope[i - 1]); const l = a.length() || 1e-4, fix = (l - piece) / l, ends = i === 1 ? 0 : i === N - 1 ? 1 : .5; if (l < piece) continue; rope[i - 1].addScaledVector(a, fix * ends); rope[i].addScaledVector(a, -fix * (1 - ends)); } }
    for (let i = 1; i < N - 1; i++) if (rope[i].y < floor) rope[i].y = floor; for (let i = 1; i < N; i++) { at.setXYZ(used++, rope[i - 1].x, rope[i - 1].y, rope[i - 1].z); at.setXYZ(used++, rope[i].x, rope[i].y, rope[i].z); }
  }
  const next = (o, phase) => { o.phase = phase; o.t = 0; };
  const local = (o, x, y, z, into) => { const { actor } = o, s = actor.size; return into.set(actor.x + (x * cos(actor.yaw) + z * sin(actor.yaw)) * s, actor.y + y * s, actor.z + (z * cos(actor.yaw) - x * sin(actor.yaw)) * s); };

  const STEPS = {
    // Rod back over the shoulder, forward again, and the float flies out.
    cast(o, dt, tip) {
      const { actor } = o, t = o.t; actor.back = t < .55 ? smooth(0, .5, t) : 1 - smooth(.55, .80, t); actor.rod = 0; const flight = .72;
      if (t < .70) { o.float.lerp(a.copy(tip).setY(tip.y - .75), 1 - Math.exp(-dt * 9)); o.from.copy(o.float); o.long = 1; o.thrown = false; }
      else { if (!o.thrown) { o.thrown = true; o.from.copy(o.float); o.speed.subVectors(o.to, o.from).multiplyScalar(1 / flight); o.speed.y = (o.to.y - o.from.y) / flight + 4.9 * flight; } const s = t - .70; o.float.copy(o.from).addScaledVector(o.speed, s); o.float.y -= 4.9 * s * s; o.long = tip.distanceTo(o.float) * 1.12; if (s >= flight) { o.float.copy(o.to); river.stir(o.to.x, o.to.z, .45); heard('plop', o.to.x, o.to.y, o.to.z); o.stay = 22 + random() * 30; o.next = 3 + random() * 6; o.dip = .05; o.dipping = -.5; next(o, 'wait'); } }
    },
    wait(o, dt, tip) {
      const { actor } = o, p = actor.p; actor.back = 0; actor.rod = Math.max(0, (actor.rod ?? 0) - dt); o.to.z += o.water.drift * dt * .4; if (o.water === waterBy(0, 0)) o.water.inside(o.to, .5); o.to.y = o.water.level(o.to.x, o.to.z);
      if ((o.next -= dt) < 0) { o.next = 2.5 + random() * 8; if (random() < .4) { o.dipping -= .5; river.stir(o.to.x, o.to.z, .16); } } o.dipping += (-o.dip * 150 - o.dipping * 7) * Math.min(dt, .03); o.dip += o.dipping * Math.min(dt, .03); o.float.copy(o.to); o.float.y += o.dip + sin(o.t * 2.1 + actor.phase) * .007; o.long = tip.distanceTo(o.float) * 1.07;
      const got = p.catch; if (got && got.t !== o.seen) {
        o.seen = got.t; if (world.t - got.t < 6) { const from = schools.lend(got.id, o.to.x, o.to.z, 45); o.prey = schools.guest(); Object.assign(o.prey, { kind: got.kind, cm: got.cm, shown: true, x: from?.x ?? o.to.x, y: from?.y ?? o.to.y - .5, z: from?.z ?? o.to.z + .8, h: from?.h ?? 0, vig: 1, roll: 0, pitch: 0 }); o.back = got.back; o.hard = 1.6 + got.cm * .03; next(o, 'fight'); river.stir(o.to.x, o.to.z, .7); heard('splash', o.to.x, o.to.y, o.to.z); return; }
      }
      if (o.t > o.stay) next(o, 'lift');
    },
    // Up and out again, to try a hand's breadth further.
    lift(o, dt, tip) { const { actor } = o; actor.rod = lerp(actor.rod ?? 0, .7, 1 - Math.exp(-dt * 5)); o.float.lerp(a.copy(tip).setY(tip.y - .85), 1 - Math.exp(-dt * 4)); o.long = tip.distanceTo(o.float) * 1.01; if (o.t > 1.1) { actor.rod = 0; aim(o); next(o, 'cast'); } },
    fight(o, dt, tip) {
      const { actor, prey } = o, k = clamp(o.t / o.hard), wild = 1 - k * .7; actor.rod = lerp(actor.rod ?? 0, .42 + .14 * sin(o.t * 6), 1 - Math.exp(-dt * 6)); actor.back = 0;
      const tx = lerp(o.to.x, lerp(o.to.x, actor.x, .35), k) + sin(o.t * 2.9 + actor.phase) * .7 * wild, tz = lerp(o.to.z, lerp(o.to.z, actor.z, .35), k) + cos(o.t * 2.3) * .6 * wild, level = o.water.level(tx, tz); const dx = tx - prey.x, dz = tz - prey.z; if (hypot(dx, dz) > .02) prey.h += Math.atan2(sin(Math.atan2(dx, dz) - prey.h), cos(Math.atan2(dx, dz) - prey.h)) * Math.min(1, dt * 7); const s = Math.min(1, dt * 4.5); prey.x += dx * s; prey.z += dz * s; prey.y += (level - lerp(.38, .06, k) - prey.y) * s; prey.roll = sin(o.t * 13) * .5 * wild;
      const mouth = .44 * prey.cm / 100; o.hook ??= V(); o.hook.set(prey.x + sin(prey.h) * mouth, prey.y, prey.z + cos(prey.h) * mouth); o.float.lerpVectors(o.hook, tip, .16); o.long = tip.distanceTo(o.float) * 1.003; if ((o.next -= dt) < 0) { o.next = .35 + random() * .5; river.stir(prey.x, prey.z, .4 + .4 * wild); if (random() < .4) heard('splash', prey.x, level, prey.z); } if (k >= 1) { o.from.set(prey.x, prey.y, prey.z); river.stir(prey.x, prey.z, .9); heard('splash', prey.x, level, prey.z); next(o, 'land'); }
    },
    // It swings in on the line, into the hand.
    land(o, dt, tip) { const { actor, prey } = o, k = smooth(0, 1, o.t / .95); actor.rod = lerp(.42, .75, k); local(o, .16, actor.sits ? .82 : 1.12, .46, hand); a.lerpVectors(o.from, hand, k); a.y += sin(k * PI) * .35; prey.x = a.x; prey.y = a.y; prey.z = a.z; prey.pitch = lerp(prey.pitch, 1.25, Math.min(1, dt * 6)); prey.vig = 1; prey.roll = 0; o.float.set(a.x, a.y + .30, a.z).lerp(tip, .12); o.long = tip.distanceTo(o.float) * 1.01; if (o.t > .95) next(o, 'hold'); },
    hold(o, dt, tip) {
      const { actor, prey } = o, t = o.t; actor.rod = .5; local(o, .16, actor.sits ? .82 : 1.12, .46, hand); prey.x = hand.x + sin(t * 17) * .008; prey.y = hand.y; prey.z = hand.z; prey.pitch = lerp(prey.pitch, .1, Math.min(1, dt * 5)); prey.h = actor.yaw + PI / 2; prey.vig = .5 + .5 * sin(t * 5) ** 2; o.float.lerp(a.copy(tip).setY(tip.y - .8), Math.min(1, dt * 4)); o.long = .9;
      if (t > 1.5) { o.from.copy(hand); if (o.back) { local(o, .2, 0, 1.6, a); let d = 1.6; while (o.water.edge(a.x, a.z) > -.15 && d < 5) local(o, .2, 0, d += .2, a); o.speed.set(a.x, o.water.level(a.x, a.z), a.z); } else local(o, .48, .22, .05, o.speed); next(o, 'stow'); }
    },
    // Into the basket, or, if it is small or the fish are few, back where it came from.
    stow(o) { const { prey, actor } = o, long = o.back ? .55 : .5, k = clamp(o.t / long); actor.rod = .3; a.lerpVectors(o.from, o.speed, k); a.y += sin(k * PI) * (o.back ? .30 : .16); prey.x = a.x; prey.y = a.y; prey.z = a.z; prey.pitch = lerp(.1, -.9, k); if (k >= 1) { if (o.back) { river.stir(a.x, a.z, .7); heard('splash', a.x, a.y, a.z); } prey.shown = false; o.prey = null; aim(o); next(o, 'cast'); } },
  };

  function update(dt, camera) {
    used = floatN = 0; if (dt > 0) for (const actor of crowd.actors) {
      const p = actor.p, here = actor.seen && actor.clip === 'fish' && actor.tip && p.doing && !p.hidden && !p.away && actor.near < (build.lite ? 24 : 48); let o = rods.get(actor);
      if (!here || (o && hypot(o.x - actor.x, o.z - actor.z) > .6)) { if (o) { if (o.prey) o.prey.shown = false; actor.rod = actor.back = 0; rods.delete(actor); } if (!here) continue; o = null; }
      if (!o) { if (rods.size >= MOST) continue; o = begin(actor); if (!o) continue; o.t = -random() * 1.2; o.float.copy(actor.tip); o.float.y -= .75; rods.set(actor, o); }
      o.t += dt; if (o.t > 0) STEPS[o.phase](o, dt, actor.tip); else { o.float.copy(actor.tip); o.float.y -= .75; o.long = .8; }
      if (floatN >= MOST) continue; swing(o, actor.tip, o.float, Math.max(.3, o.long), dt, o.phase === 'fight' || o.phase === 'land' ? -9 : o.water.level(o.float.x, o.float.z) + .006);
      if (o.phase === 'wait') lean.set((actor.tip.x - o.float.x) * .06, 1, (actor.tip.z - o.float.z) * .06).normalize(); else lean.subVectors(o.rope[N - 2], o.float).normalize(); floats.setMatrixAt(floatN++, m.compose(o.float, q.setFromUnitVectors(up, lean), one));
    }
    floats.count = floatN; floats.visible = floatN > 0; if (floatN) floats.instanceMatrix.needsUpdate = true; thread.setDrawRange(0, used); lines.visible = used > 0; if (used) { at.needsUpdate = true; const s = river.uniforms.ambient.value; lines.material.color.setRGB(Math.min(1, s.r * .9 + .08), Math.min(1, s.g * .9 + .08), Math.min(1, s.b * .9 + .08)); }
  }
  return { update, events, rods };
}
