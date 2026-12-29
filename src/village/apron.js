// A shop apron as they are worn in the valley: heavy cotton from the waist to below the knees, a wide band wound round the hips
// and tied in front. It is one sheet with folds that hang straight, sewn onto the rest pose of the body; the thighs carry it.
import * as THREE from 'three';
import { smooth } from './random.js';
const TOP = 1.105, LOW = .60, WIDE = .228, { sin, cos, sqrt, PI, round } = Math;
/** Needle and thread: `sheet` sews one piece of cloth on, `done` hands over the garment. `hang(x, y, z)` says which four bones a point hangs on, and by how much of 255 each. */
export function tailor(hang) {
  const position = [], normal = [], paint = [], bone = [], weight = [], index = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const sheet = (cols, rows, at, tone) => { // `at(u, v)` gives a point; normals come from its neighbours
    const first = position.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, p = at(u, v), e = .004; a.set(...at(u + e, v)).sub(b.set(...at(u - e, v))); n.set(...at(u, v - e)).sub(b.set(...at(u, v + e))); a.cross(n).normalize(); position.push(...p); normal.push(a.x, a.y, a.z); paint.push(tone, tone, tone, 110);
      const [on, by] = hang(...p); bone.push(...on); weight.push(...by);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const o = first + j * (cols + 1) + i, d = o + cols + 1; index.push(o, d, o + 1, o + 1, d, d + 1); }
  };
  return { sheet, done() {
    const g = new THREE.BufferGeometry(), put = (name, list, size, whole) => g.setAttribute(name, new THREE.BufferAttribute(list, size, whole));
    put('position', new Float32Array(position), 3); put('normal', new Float32Array(normal), 3); put('paint', new Uint8Array(paint), 4, true); put('joint4', new Uint8Array(bone), 4); put('weight4', new Uint8Array(weight), 4, true);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
  } };
}
export function sewApron() {
  // Hips above, thighs below; between the legs each of them pulls by half.
  const { sheet, done } = tailor((x, y) => { const legs = round(243 * smooth(1.085, .84, y)), chest = round((255 - legs) * .4 * smooth(1.07, 1.2, y)), right = round(legs * smooth(-.10, .10, x)); return [[0, 1, 4, 5], [255 - legs - chest, chest, legs - right, right]]; });
  sheet(26, 9, (u, v) => { const x = (u * 2 - 1) * (.163 + .014 * v), hang = v * v * (3 - 2 * v), fold = hang * (.0065 * sin(x * 58 + .9) + .003 * sin(x * 131 + 2)); return [x, TOP + (LOW - TOP) * v, (.134 - .012 * sin(v * 2.4)) * sqrt(1 - (x / WIDE) ** 2) + fold]; }, 255);
  sheet(30, 1, (u, v) => { const t = (u * 2 - 1) * PI; return [.193 * sin(t), 1.133 - .05 * v, cos(t) * (cos(t) > 0 ? .141 : .146)]; }, 0);
  sheet(7, 4, (u, v) => { const t = u * PI * 2, r = sin(PI * (.04 + .92 * v)); return [.021 * r * sin(t), 1.108 + .020 * cos(PI * v), .143 + .013 * r * cos(t)]; }, 0);
  for (const s of [-1, 1]) sheet(2, 4, (u, v) => [s * (.006 + .030 * v) + (u - .5) * .023, 1.102 - (.135 + .02 * s) * v, .149 - .006 * v + .003 * sin(v * 5 + s) + .002 * sin(u * PI)], 0);
  return done();
}
