// The birds in the scene: life.js decides, feathers.js draws, and this file tells them about the valley – the wind in the
// branch they sit on, who is coming, where the light and the season stand – and the valley about them.
import { aviary } from './feathers.js';
import { makeLife, calm } from './life.js';
import { makePerches, lie, over, river } from './perches.js';
import { blobMesh } from '../village/beasts.js';
import { sampleWind } from '../weather.js';
import { shared } from '../shared.js';
import * as THREE from 'three';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** `trees`, `stones`: see perches.js. `on`: { stir(x, z, strength), sound(name, { pan, far }, much) }. */
export function makeBirds(scene, { map, trees, stones, bare, grass, on = {}, lite = false, rand = Math.random }) {
  let ear = null; const life = makeLife({ groups: makePerches({ trees, stones, bare, grass, lite, rand }), lie, over, river, crowns: trees.map(({ tree, place: p }) => ({ x: p.x, z: p.z, y: p.y + tree.centre[1] * p.scale, r: Math.max(tree.size[0], tree.size[2]) * .5 * p.scale, top: p.y + (tree.low[1] + tree.size[1]) * p.scale })), lite, rand, on: { stir: on.stir, sound: (name, at, much) => ear && on.sound?.(name, placed(at), much) } }), birds = [...life.birds].sort((a, b) => b.kind.big - a.kind.big), room = aviary(birds.length, map), blobs = blobMesh(lite ? 24 : 40), shown = { all: 0, big: 0 };
  room.mesh.castShadow = !lite; room.mesh.receiveShadow = !lite; if (lite) room.mesh.layers.set(2); scene.add(room.mesh, blobs); blobs.name = 'bird shadows';
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), .5), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(), ahead = new THREE.Vector3(), wind = {}, drawn = { x: 0, y: 0, z: 0 }, me = { x: 0, y: 0, z: 0, quiet: 0, sitting: false, pace: 0, there: false }, threats = [];

  /** How far the wood under a bird has swung: what the vertex shader does to the branch (cherry.js: `sway`). */
  function swung(s, time, strength, out) {
    sampleWind(time, s.x, s.z, strength, wind); const flat = Math.hypot(wind.x, wind.z) + .02, slow = Math.sin(time * 1.15 + s.phase * 6.283), quick = Math.sin(time * 3.1 + s.phase * 23 + s.y * .9), k = (.62 + .38 * slow) * .42, g = .035 * flat, near = shared.uClose.value;
    let x = wind.x * k - wind.z * slow * .13 + quick * g, y = wind.y * k + .55 * Math.sin(time * 2.6 + s.phase * 31) * g, z = wind.z * k + wind.x * slow * .13 + Math.cos(time * 2.8 + s.phase * 17) * g; y -= (x * x + z * z) * .35;
    const f = s.flex * (.12 + .88 * smooth(.2, near.w * 2 + 1, Math.hypot(s.x - near.x, s.y - near.y, s.z - near.z))); out.x = x * f; out.y = y * f; out.z = z * f;
  }
  /** Where the ear has it: { pan -1 to 1, far 0 to 1 }. */
  function placed(b) { const e = ear.matrixWorld.elements, dx = b.x - ear.position.x, dy = b.y - ear.position.y, dz = b.z - ear.position.z, d = Math.hypot(dx, dy, dz) || 1; return { pan: (dx * e[0] + dy * e[1] + dz * e[2]) / d * .9, far: 1 - Math.exp(-d / (b.kind?.big ? 60 : 24)) }; }
  return { life, birds, mesh: room.mesh, shown, triangles: room.triangles,
    /** 0 to 1: how far they have got used to whoever is sitting there. */
    get trust() { return me.there ? calm(me.quiet, me.sitting) : 0; },
    /** `now`: { day (since 4 April), dark, rain, storm, temperature, wild, blossom, wind, time }; `visitor`: { x, y, z, sitting } or null; `people`, `dog`, `cats` of the village. */
    update(dt, camera, now, visitor, { people = [], dog = null, cats = [] } = {}) {
      if (visitor) { const pace = me.there && dt > 0 ? Math.min(6, Math.hypot(visitor.x - me.x, visitor.z - me.z) / dt) : 0; me.pace += (pace - me.pace) * Math.min(1, dt * 6); me.quiet = !me.there ? 0 : me.pace < .12 ? me.quiet + dt : Math.max(0, me.quiet - dt * (4 + me.pace * 14)); me.x = visitor.x; me.y = visitor.y ?? 0; me.z = visitor.z; me.sitting = !!visitor.sitting; me.there = true; } else me.there = false;
      threats.length = 0; for (const p of people) if (p.here !== false && !p.away && !p.hidden && !p.inside) threats.push({ x: p.x, y: p.y, z: p.z, fright: p.moving === false ? .28 : .55 }); if (dog) threats.push({ x: dog.x, y: dog.y, z: dog.z, fright: 1.1 }); for (const c of cats) threats.push({ x: c.x, y: c.y, z: c.z, fright: .9 });
      ear = camera; camera.getWorldDirection(ahead); life.step(dt, { ...now, cold: 1 - smooth(1, 11, now.temperature ?? 12), eye: camera.position, ahead, visitor: me.there ? me : null, threats });
      frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let n = 0, spots = 0; const far = lite ? 46 : 80, e = camera.position; shown.big = 0;
      for (const b of birds) {
        if (!b.here) continue; const d = Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z); if (!b.kind.big) { ball.center.set(b.x, b.y, b.z); if (d > far || !frustum.intersectsSphere(ball)) continue; }
        // Tiny against the sky they would shimmer: far away they are drawn a little larger.
        b.size = 1 + (b.kind.big ? .25 : .7) * smooth(18, far, d); const s = b.spot?.flex ? b.spot : null, held = s ? 1 - b.fly : 0; if (held > .02) { swung(s, now.time, now.wind, drawn); const { x, y, z } = b; b.x += drawn.x * held; b.y += drawn.y * held; b.z += drawn.z * held; room.put(n++, b); b.x = x; b.y = y; b.z = z; } else room.put(n++, b); if (b.kind.big) shown.big = n;
        if (d < 34 && b.fly < .6 && spots < blobs.instanceMatrix.count && (b.group?.r || b.group?.kind === 'shore' || b.group?.kind === 'field')) { const floor = lie(b.x, b.z), lift = Math.max(0, b.y - b.kind.stand - floor), k = b.kind.long * .62 * Math.max(0, 1 - lift * 2.2); if (k > 0) blobs.setMatrixAt(spots++, M.compose(v.set(b.x, floor + .012, b.z), q.setFromAxisAngle(up, b.yaw), one.set(k * .8, 1, k))); }
      }
      shown.all = n; room.show(n); blobs.count = spots; blobs.visible = spots > 0; blobs.instanceMatrix.needsUpdate = true;
    },
    /** The river shows the large ones only: a sparrow would be less than a ripple. */
    mirror(on) { room.mesh.count = on ? shown.big : shown.all; room.mesh.visible = room.mesh.count > 0; },
    /** Somebody to sing this for so many seconds: its bill opens. Where the ear has it, or null when nobody is about. */
    sing(song, long = 1.6) { const b = ear && life.singer(song, ear.position); if (!b) return null; b.sing = long; b.preen = 0; return placed(b); } };
}
