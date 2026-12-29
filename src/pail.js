// The angler's tub (tarai): twenty staves of cypress held by three hoops, wide enough for a koi as long as an arm, with a bar on
// either side to carry it by, before the belly and with both hands. In its river water the catch goes round and round until it is grilled or let go.
import * as THREE from 'three';
import { build } from './performance.js';
import { shared, extend } from './shared.js';
import { fuse, footShadow } from './lite.js';
import { timber, turned, buildingMaterials } from './joinery.js';
import { fist, WRIST } from './tackle.js';
import { PAILFUL, berths, fits, reachOf } from './angling.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, UP = V(0, 1, 0);
const FOOT = .318, RIM = .360, HIGH = .345, LEVEL = .262;                               // metres
const BAR = { x: .396, y: .292, z: -.075, long: .36 };                                  // the bars run fore and aft; hands take them a little behind the middle
/** `wide` from the middle to the outside, `beside` how far to the side of a kneeling angler or cook it stands, `before` how far in front of whoever bends down to lift it. */
export const PAIL = { rim: HIGH, water: LEVEL, wide: RIM, beside: .74, before: .66 };
/** Where the wrists have to be to hold it, seen from the tub: right hand, left hand. */
export const GRIPS = [-1, 1].map(s => V(s * BAR.x, BAR.y, BAR.z).add(WRIST(s)));

export function makePail(scene, avatar, stream) {
  const root = new THREE.Group(); root.name = 'pail'; root.visible = false; scene.add(root); const m = buildingMaterials(), body = new THREE.Group(); root.add(body);
  const mesh = (g, material, parent = body) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const o = new THREE.Mesh(g, material); o.castShadow = !build.lite; o.receiveShadow = true; parent.add(o); return o; };
  const staves = 20, wide = 2 * Math.PI * RIM / staves * 1.02, wall = y => lerp(FOOT, RIM, y / HIGH);
  for (let i = 0; i < staves; i++) {
    const g = timber(wide, HIGH, .018, { wood: 'hinoki', bevel: .003, tone: 1.25 + .28 * Math.sin(i * 2.4) }).translate(0, HIGH / 2, 0), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) * wall(y) / RIM); p.setZ(k, p.getZ(k) + wall(y)); } g.rotateY(i / staves * Math.PI * 2); g.computeVertexNormals(); mesh(g, m.pale);
  }
  for (const [y, r] of [[.060, .0095], [.216, .0095], [.236, .0078]]) mesh(new THREE.TorusGeometry(wall(y) + .011, r, build.lite ? 5 : 8, build.lite ? 28 : 56).rotateX(Math.PI / 2).scale(1, 1.5, 1).translate(0, y, 0), m.bamboo);
  for (const s of [-1, 1]) {
    const half = BAR.long / 2; mesh(turned([[0, -half], [.012, -half], [.0135, -half * .5], [.0142, 0], [.0135, half * .5], [.012, half], [0, half]], 9, 1.2).rotateX(Math.PI / 2).translate(s * BAR.x, BAR.y, 0), m.pale); body.children.at(-1).name = 'bar';
    // A cleat at either end holds it off the wall, so that there is room for the knuckles.
    for (const z of [-1, 1]) { const at = z * (half - .022), from = Math.sqrt(wall(BAR.y) ** 2 - at * at) - .004, long = BAR.x + .020 - from; mesh(timber(long, .050, .030, { wood: 'hinoki', bevel: .006, tone: 1.1 }).translate(s * (from + long / 2), BAR.y - .004, at), m.pale); }
  }
  mesh(new THREE.CircleGeometry(FOOT, 28).rotateX(-Math.PI / 2).translate(0, .02, 0), m.wood); if (build.lite) fuse(body);
  const water = new THREE.Mesh(new THREE.CircleGeometry(wall(LEVEL) - .009, 36).rotateX(-Math.PI / 2), extend(new THREE.MeshStandardMaterial({ color: '#16302c', roughness: .04, metalness: .02, transparent: true, opacity: .42, depthWrite: false }), 'pail water', { uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool=position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;uniform float uTime;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 q=vPool*46.;normal=normalize(normal+.10*vec3(sin(q.x+uTime*2.1+sin(q.y*.7)),0.,cos(q.y*1.2-uTime*1.7+sin(q.x*.8))));}');
  })); water.position.y = LEVEL; water.renderOrder = 4; water.name = 'pail water'; root.add(water);
  if (build.lite) footShadow(root, 1.05);
  const hands = [-1, 1].map(s => { const hand = new THREE.Mesh(fist(s, .0142), avatar.skin); hand.position.set(s * BAR.x, BAR.y, BAR.z); hand.visible = false; hand.castShadow = !build.lite; root.add(hand); return hand; });

  const kept = [], a = V(), b = V(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), tilt = new THREE.Euler(), was = V(), swing = { x: 0, z: 0, vx: 0, vz: 0 }; let carried = false, stir = 0, round = 0;
  /** Everybody finds their place anew whenever one comes or goes. */
  function settle() { const places = berths(kept.map(body => body.length)) ?? kept.map((_, i) => ({ at: i * 1.25, deep: i % 2 })); kept.forEach((body, i) => { body.pool.to = places[i].at; body.pool.deep = lerp(.082, .188, places[i].deep); if (!body.pool.join) body.pool.at = body.pool.to; }); }
  return {
    root, kept, get carried() { return carried; }, get full() { return kept.length >= PAILFUL; },
    /** Whether a fish of this length finds room beside those that are in it. */
    fits: cm => fits(kept.map(body => body.length), cm),
    /** Down on the ground; the bars point the way `yaw` does. */
    set(x, y, z, yaw) { this.carry(false); root.position.set(x, y, z); root.rotation.set(0, yaw, 0); root.visible = true; },
    carry(on) { if (on === carried) return; carried = avatar.load = on; for (const hand of hands) hand.visible = on; avatar.grip(on); if (on) { was.copy(root.position); swing.x = swing.z = swing.vx = swing.vz = 0; } else root.rotation.set(0, root.rotation.y, 0); },
    put(body) { body.pool = { at: 0, to: 0, reach: reachOf(body.length), deep: .1, join: 0 }; body.from = body.position.clone(); body.turned = body.quaternion.clone(); kept.push(body); settle(); stir = 1; },
    take(body) { const i = kept.indexOf(body); if (i >= 0) { kept.splice(i, 1); settle(); } stir = 1; return body; },
    /** Where to stand to pick it up: behind it, or before it, whichever `free` allows and is nearer to `p`. */
    beside(p, free = () => true) { const yaw = root.rotation.y, at = [-1, 1].map(s => ({ x: root.position.x + s * Math.sin(yaw) * PAIL.before, z: root.position.z + s * Math.cos(yaw) * PAIL.before, yaw: s < 0 ? yaw : yaw + Math.PI })).filter(o => free(o.x, o.z)); return at.sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z))[0] ?? null; },
    /** Where the wrists have to be, in the valley, to hold a tub that stands at `at` and is turned by `yaw`. */
    grips(into, at = root.position, yaw = root.rotation.y) { for (const i of [0, 1]) into[i].copy(GRIPS[i]).applyAxisAngle(UP, yaw).add(at); return into; },
    update(dt, time) {
      if (!root.visible) return; stir = Math.max(0, stir - dt * .7); round -= dt * .42 * (1 + 2.2 * stir);
      if (carried) {
        // It hangs between both hands: level with them, and turned as they are.
        avatar.root.updateWorldMatrix(true, false); const [right, left] = avatar.palms, lean = Math.atan2(left.y - right.y, left.x - right.x), yaw = avatar.root.rotation.y + Math.atan2(right.z - left.z, left.x - right.x); a.copy(right).add(left).multiplyScalar(.5); avatar.root.localToWorld(a); a.sub(b.copy(GRIPS[0]).add(GRIPS[1]).multiplyScalar(.5).applyAxisAngle(UP, yaw)); root.position.copy(a);
        // The water in it leans against every change of pace.
        const ax = dt ? (a.x - was.x) / dt : 0, az = dt ? (a.z - was.z) / dt : 0; for (const [k, v, drive] of [['z', 'vz', ax], ['x', 'vx', -az]]) { swing[v] += (drive * .045 - swing[k] * 38 - swing[v] * 3.2) * dt; swing[k] += swing[v] * dt; } was.copy(a); root.rotation.set(0, yaw, lean, 'YXZ'); q.setFromEuler(tilt.set(THREE.MathUtils.clamp(swing.x, -.05, .05), 0, THREE.MathUtils.clamp(swing.z, -.05, .05))); water.quaternion.copy(q);
      } else water.quaternion.identity();
      for (const body of kept) {
        const p = body.pool, angle = round + (p.at += (p.to - p.at) * Math.min(1, dt * 1.6)); p.join = Math.min(1, p.join + dt * 1.7); const k = p.join * p.join * (3 - 2 * p.join);
        a.set(Math.cos(angle) * p.reach, p.deep + .005 * Math.sin(time * 1.3 + p.at), Math.sin(angle) * p.reach).applyQuaternion(root.quaternion).add(root.position); turn.setFromAxisAngle(UP, Math.PI - angle).premultiply(root.quaternion);
        body.position.lerpVectors(body.from, a, k); body.quaternion.slerpQuaternions(body.turned, turn, k); body.bend = body.scale / p.reach * k; body.vigour = .8 + stir;
      }
    },
  };
}
