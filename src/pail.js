// The angler's pail (te-oke): sixteen staves of cypress held by two hoops, a bar through the two tall staves to carry it by,
// and river water in which the catch goes round and round until it is grilled or let go.
import * as THREE from 'three';
import { build } from './performance.js';
import { shared, extend } from './shared.js';
import { fuse, footShadow } from './lite.js';
import { timber, turned, buildingMaterials } from './joinery.js';
import { fist, WRIST } from './tackle.js';
import { PAILFUL } from './angling.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, UP = V(0, 1, 0);
const FOOT = .178, RIM = .212, HIGH = .275, TALL = .47, BAR = .432, LEVEL = .205;       // metres
export const PAIL = { rim: HIGH, bar: BAR, water: LEVEL };

export function makePail(scene, avatar, stream) {
  const root = new THREE.Group(); root.name = 'pail'; root.visible = false; scene.add(root); const m = buildingMaterials(), body = new THREE.Group(); root.add(body);
  const mesh = (g, material, parent = body) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const o = new THREE.Mesh(g, material); o.castShadow = !build.lite; o.receiveShadow = true; parent.add(o); return o; };
  const staves = 16, wide = 2 * Math.PI * RIM / staves * 1.02;
  for (let i = 0; i < staves; i++) {
    const a = i / staves * Math.PI * 2, tall = i % (staves / 2) === 0 ? TALL : HIGH, g = timber(wide, tall, .016, { wood: 'hinoki', bevel: .003, tone: 1.25 + .28 * Math.sin(i * 2.4) }).translate(0, tall / 2, 0), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = Math.min(1, p.getY(k) / HIGH); p.setX(k, p.getX(k) * lerp(FOOT / RIM, 1, t) * (p.getY(k) > HIGH + .01 ? .80 : 1)); p.setZ(k, p.getZ(k) + lerp(FOOT, RIM, p.getY(k) / HIGH)); } g.rotateY(a); g.computeVertexNormals(); mesh(g, m.pale);
  }
  for (const [y, r] of [[.055, .0085], [.205, .0085], [.222, .0070]]) mesh(new THREE.TorusGeometry(lerp(FOOT, RIM, y / HIGH) + .010, r, build.lite ? 5 : 8, build.lite ? 22 : 40).rotateX(Math.PI / 2).scale(1, 1.5, 1).translate(0, y, 0), m.bamboo);
  mesh(turned([[0, -.235], [.011, -.235], [.0125, -.12], [.0135, 0], [.0125, .12], [.011, .235], [0, .235]].map(([r, y]) => [r, y]), 9, 1.2).rotateX(Math.PI / 2).translate(0, BAR, 0), m.pale); body.children.at(-1).name = 'bar';
  mesh(new THREE.CircleGeometry(FOOT, 20).rotateX(-Math.PI / 2).translate(0, .02, 0), m.wood); body.rotation.y = 0; if (build.lite) fuse(body);
  const water = new THREE.Mesh(new THREE.CircleGeometry(lerp(FOOT, RIM, LEVEL / HIGH) - .008, 28).rotateX(-Math.PI / 2), extend(new THREE.MeshStandardMaterial({ color: '#16302c', roughness: .04, metalness: .02, transparent: true, opacity: .42, depthWrite: false }), 'pail water', { uTime: shared.uTime }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool=position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;uniform float uTime;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 q=vPool*46.;normal=normalize(normal+.10*vec3(sin(q.x+uTime*2.1+sin(q.y*.7)),0.,cos(q.y*1.2-uTime*1.7+sin(q.x*.8))));}');
  })); water.position.y = LEVEL; water.renderOrder = 4; water.name = 'pail water'; root.add(water);
  if (build.lite) footShadow(root, .62); const hand = new THREE.Mesh(fist(1, .0135), avatar.skin); hand.position.y = BAR; hand.visible = false; hand.castShadow = !build.lite; root.add(hand);

  const kept = [], a = V(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), was = V(), swing = { x: 0, z: 0, vx: 0, vz: 0 }; let carried = false, stir = 0;
  return {
    root, kept, get room() { return PAILFUL - kept.length; }, get carried() { return carried; },
    /** Down on the ground, with the bar pointing the way `yaw` does. */
    set(x, y, z, yaw) { this.carry(false); root.position.set(x, y, z); root.rotation.set(0, yaw, 0); root.visible = true; },
    carry(on) { if (on === carried) return; carried = avatar.load = on; hand.visible = on; avatar.grip(on ? [false, true] : false); if (on) { was.copy(root.position); swing.x = swing.z = swing.vx = swing.vz = 0; } else root.rotation.set(0, root.rotation.y, 0); },
    put(body) { body.pool = { angle: Math.random() * 6.28, reach: .080 + .022 * (kept.length % 3), deep: .165 - .026 * kept.length, pace: .5 + .35 * Math.random(), join: 0 }; body.from = body.position.clone(); body.turned = body.quaternion.clone(); kept.push(body); stir = 1; },
    take(body) { const i = kept.indexOf(body); if (i >= 0) kept.splice(i, 1); stir = 1; return body; },
    /** Where the left hand has to be to lift it, seen from the pail. */
    get handle() { return a.set(0, BAR, 0).add(WRIST(1)); },
    update(dt, time) {
      if (!root.visible) return; stir = Math.max(0, stir - dt * .7);
      if (carried) {
        avatar.root.updateWorldMatrix(true, false); const yaw = avatar.root.rotation.y; a.copy(avatar.palm).sub(WRIST(1)); a.y -= BAR; avatar.root.localToWorld(a); root.position.copy(a);
        // It swings a little against every change of pace.
        const ax = dt ? (a.x - was.x) / dt : 0, az = dt ? (a.z - was.z) / dt : 0; for (const [k, v, drive] of [['z', 'vz', ax], ['x', 'vx', -az]]) { swing[v] += (drive * .10 - swing[k] * 38 - swing[v] * 3.2) * dt; swing[k] += swing[v] * dt; } was.copy(a); root.rotation.set(0, yaw, 0); q.setFromEuler(new THREE.Euler(THREE.MathUtils.clamp(swing.x, -.12, .12), 0, THREE.MathUtils.clamp(swing.z, -.12, .12))); root.quaternion.premultiply(q); a.set(0, BAR, 0).applyQuaternion(root.quaternion); root.position.x -= a.x; root.position.z -= a.z;
      }
      for (const body of kept) {
        const p = body.pool; p.join = Math.min(1, p.join + dt * 1.7); p.angle -= dt * p.pace * (1 + 2.2 * stir); const k = p.join * p.join * (3 - 2 * p.join);
        a.set(Math.cos(p.angle) * p.reach, p.deep + .006 * Math.sin(time * 1.3 + p.angle), Math.sin(p.angle) * p.reach).applyQuaternion(root.quaternion).add(root.position); turn.setFromAxisAngle(UP, Math.PI - p.angle).premultiply(root.quaternion);
        body.position.lerpVectors(body.from, a, k); body.quaternion.slerpQuaternions(body.turned, turn, k); body.bend = body.scale / p.reach * k; body.vigour = .8 + stir;
      }
    },
  };
}
