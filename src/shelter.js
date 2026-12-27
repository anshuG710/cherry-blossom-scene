import * as THREE from 'three';
import { ground } from './landscape.js';
import { shelterPlaces, shelterPosts, outOfShelter, straw } from './places.js';
import { build } from './performance.js';
import { thatch } from './farmhouse.js';
import { timber, turned, sweep, kit, buildingMaterials, between } from './joinery.js';

// Where the deer go at night and in the rain (herd.js): a small thatched roof on log posts, boarded at the back, open at
// the front and at both ends, with straw on the floor and a paper lantern under the beam.
const EAVE = 2.12, RISE = 3.72, SPAN = 2.1, LONG = 2.85, THICK = .30, PLATE = 2.36;
const log = (r, length, tone) => turned([[0, 0], [r, 0], [r * .96, length * .5], [r * .88, length], [0, length]], 10, tone);
/** A round pole from one point to another. */
const pole = (a, b, r) => { const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from); return log(r, way.length(), between(.8, 1.1)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...a); };

function shelter(place, base) {
  const k = kit(), { x: X, z: Z } = shelterPosts, floor = (x, z) => { const p = outOfShelter(place, x, z); return ground(p.x, p.z) - base; };
  for (const x of [-X, X]) for (const z of [-Z, Z]) {
    const y = floor(x, z); k.add('stone', turned([[0, -.3], [.21, -.3], [.22, .02], [.16, .1], [0, .11]], 9, .95), x, y, z); k.add('wood', log(.095, PLATE - y - .06), x, y + .08, z);
    k.add('wood', pole([x, PLATE - .62, z], [x - Math.sign(x) * .55, PLATE, z], .04)); k.add('wood', pole([x, PLATE - .62, z], [x, PLATE + .08, z - Math.sign(z) * .55], .04));
  }
  // Plates along the eaves, ties across them, and the ridge on its short posts.
  for (const z of [-Z, Z]) k.add('wood', pole([-LONG + .2, PLATE, z], [LONG - .2, PLATE, z], .075));
  for (const x of [-X, 0, X]) { k.add('wood', pole([x, PLATE + .12, -Z - .3], [x, PLATE + .12, Z + .3], .07)); k.add('wood', log(.06, RISE - PLATE - .42), x, PLATE + .12, 0); }
  k.add('wood', pole([-LONG + .15, RISE - .3, 0], [LONG - .15, RISE - .3, 0], .065));
  for (let i = 0, n = build.lite ? 6 : 9; i <= n; i++) for (const s of [-1, 1]) { const x = (i / n * 2 - 1) * (LONG - .22); k.add('bamboo', pole([x, EAVE - .1, s * (SPAN - .14)], [x, RISE - .22, s * .03], .034)); }
  for (const t of [.25, .5, .75]) for (const s of [-1, 1]) { const z = SPAN * (1 - t), y = EAVE + (RISE - EAVE) * t - .15; k.add('bamboo', pole([-LONG + .1, y, s * z], [LONG - .1, y, s * z], .022)); }
  k.add('thatch', thatch({ rise: RISE, eave: EAVE, span: SPAN, long: LONG, thick: THICK, bulge: .07 }).rotateY(Math.PI / 2));
  // Ridge: a rounded cap of thatch held down by crossed sticks.
  const cap = []; for (let i = 0; i <= 8; i++) { const a = -.25 + (Math.PI + .5) * i / 8; cap.push([-Math.cos(a) * .34, Math.sin(a) * .21]); }
  k.add('thatch', sweep([...cap, [.2, -.2], [-.2, -.2]].reverse(), Array.from({ length: 7 }, (_, i) => [-LONG - .1 + i * (LONG * 2 + .2) / 6, RISE + .02 + .02 * Math.sin(i * 2.3), 0]), { tone: .82 }));
  for (let i = 0; i < 5; i++) { const x = -LONG + .5 + i * (LONG * 2 - 1) / 4; for (const s of [-1, 1]) k.add('wood', pole([x + s * .04, RISE - .17, -s * .42], [x + s * .04, RISE + .44, s * .26], .032)); }
  // The back wall: weathered boards nailed across the posts, higher than a deer's shoulder.
  const wall = (floor(-X, -Z) + floor(X, -Z) + floor(0, -Z)) / 3; k.add('wood', log(.07, PLATE - floor(0, -Z)), 0, floor(0, -Z), -Z);
  for (let i = 0; i < 7; i++) { const y = .16 + i * .215; for (const s of [-1, 1]) k.add('grey', timber(X - .02 + between(0, .05), .195, .028, { tone: between(.45, .72) }).rotateZ(between(-.006, .006)), s * X / 2, y + wall, -Z + .11 + between(0, .012)); }
  // Straw, trodden flat: it follows the ground and thins out towards the edge.
  const bed = new THREE.PlaneGeometry(4.7, 2.8, 26, 16).rotateX(-Math.PI / 2), p = bed.attributes.position, uv = bed.attributes.uv, tone = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = outOfShelter(place, x, z), deep = straw(q.x, q.z), lump = .018 * Math.sin(x * 7 + z * 3) * Math.sin(z * 9 - x * 2); p.setY(i, floor(x, z) + (deep ? deep + lump * deep * 20 : -.06)); uv.setXY(i, x * .8, z * .8); tone.fill(1.05 + lump * 9, i * 3, i * 3 + 3); }
  bed.setAttribute('color', new THREE.BufferAttribute(tone, 3)); bed.computeVertexNormals(); k.add('thatch', bed);
  const stalks = [], corners = []; for (let i = 0, n = build.lite ? 90 : 320; i < n; i++) {
    const x = between(-2.35, 2.35), z = between(-1.2, 1.45), q = outOfShelter(place, x, z), a = between(0, 6.28), l = between(.09, .2), y = floor(x, z) + straw(q.x, q.z) + between(.006, .03), dx = Math.cos(a) * l, dz = Math.sin(a) * l, w = .005, first = stalks.length / 3;
    stalks.push(x - dx - dz / l * w, y, z - dz + dx / l * w, x - dx + dz / l * w, y, z - dz - dx / l * w, x + dx, y + between(-.01, .05), z + dz); corners.push(first, first + 1, first + 2);
  }
  const loose = new THREE.BufferGeometry(); loose.setAttribute('position', new THREE.Float32BufferAttribute(stalks, 3)); loose.setAttribute('normal', new THREE.Float32BufferAttribute(stalks.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); loose.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(stalks.length / 3 * 2), 2)); loose.setIndex(corners); k.add('straw', loose);
  // Paper lantern on the front plate.
  const ribs = []; for (let i = 0; i <= 14; i++) { const t = i / 14; ribs.push([.02 + .125 * Math.sin(Math.PI * (.12 + .76 * t)) ** .7 + (i % 2 ? .005 : 0), t * .36]); }
  const hang = PLATE - .56; k.add('lamp', turned(ribs, 16, 1), 0, hang, Z); k.add('black', turned([[0, -.03], [.075, -.03], [.08, .02], [0, .025]], 12), 0, hang, Z); k.add('black', turned([[0, .34], [.08, .345], [.075, .385], [0, .39]], 12), 0, hang, Z); k.add('rope', log(.008, .16), 0, hang + .38, Z);
  return k;
}

export function makeShelters(scene) {
  const lamp = new THREE.MeshStandardMaterial({ color: '#efe1c6', roughness: .85, emissive: '#ff9c46', emissiveIntensity: .05, vertexColors: true });
  const materials = { ...buildingMaterials(), lamp, straw: new THREE.MeshStandardMaterial({ color: '#b79a5c', roughness: 1, vertexColors: true, side: THREE.DoubleSide }) }, lamps = [];
  for (const place of shelterPlaces) {
    const base = ground(place.x, place.z), root = new THREE.Group(); root.name = 'deer shelter'; root.position.set(place.x, base, place.z); root.rotation.y = place.angle;
    shelter(place, base).build(root, materials); scene.add(root);
    const at = outOfShelter(place, 0, shelterPosts.z); lamps.push({ ...at, y: base + PLATE - .4, power: 1.1, reach: 6, tall: 1.7, color: [1, .62, .30] });
  }
  return { lamps, update(day, time) { lamp.emissiveIntensity = .05 + THREE.MathUtils.smoothstep(day, .56, .88) * 2 * (1 + Math.sin(time * 2.9) * .025); } };
}
