// Things that stand on the ground keep a little of the sky from it. One soft dark patch under each, all the patches of a
// yard in a single draw and gone with the yard when it is far away: it costs next to nothing, so phones get it too.
import * as THREE from 'three';
import { boxOf } from './objects.js';
import { ground } from '../landscape.js';

let material = null;
const patchMaterial = () => material ??= Object.assign(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'attribute float dark;varying vec2 vUv;varying float vDark;void main(){vUv=uv;vDark=dark;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 vUv;varying float vDark;void main(){vec2 q=vUv*2.-1.;float d=length(q),a=smoothstep(1.,.12,d);gl_FragColor=vec4(.016,.012,.009,a*a*vDark);}',
}), { name: 'contact' });
const C = new THREE.Vector3(), A = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
/** `things`: { name, matrix, base } as the scans are placed. `rests`: { x, z, ax, az, bx, bz, dark } for what is built, not scanned. */
export function contactShadows(things, rests = []) {
  const quads = [];
  for (const t of things) {
    if (t.base < -5) continue; const [x0, y0, z0, x1, y1, z1] = boxOf(t.name), e = t.matrix.elements, half = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
    C.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(t.matrix); let low = C.y; for (let k = 0; k < 3; k++) { A[k].set(e[k * 4], e[k * 4 + 2]).multiplyScalar(half[k]); low -= Math.abs(e[k * 4 + 1]) * half[k]; }
    const gap = low - ground(C.x, C.z); if (gap > .16) continue; const [a, b] = [...A].sort((p, q) => q.lengthSq() - p.lengthSq()), tall = C.y - low;
    quads.push({ x: C.x, z: C.z, ax: a.x, az: a.y, bx: b.x, bz: b.y, grow: 1.32, dark: Math.min(.6, .10 + tall * 2.4) * (1 - Math.max(0, gap) / .16) });
  }
  for (const r of rests) quads.push({ grow: 1.12, ...r });
  if (!quads.length) return null; const n = quads.length, position = new Float32Array(n * 12), uv = new Float32Array(n * 8), dark = new Float32Array(n * 4), index = new (n > 16000 ? Uint32Array : Uint16Array)(n * 6);
  quads.forEach((q, i) => {
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], k) => { const la = Math.hypot(q.ax, q.az) || 1, lb = Math.hypot(q.bx, q.bz) || 1, ga = q.grow + .07 / la, gb = q.grow + .07 / lb, x = q.x + u * q.ax * ga + v * q.bx * gb, z = q.z + u * q.az * ga + v * q.bz * gb; position.set([x, ground(x, z) + .018, z], i * 12 + k * 3); uv.set([u * .5 + .5, v * .5 + .5], i * 8 + k * 2); dark[i * 4 + k] = q.dark; });
    const flip = q.ax * q.bz - q.az * q.bx > 0; index.set(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], i * 6); for (let k = 0; k < 6; k++) index[i * 6 + k] += i * 4;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('dark', new THREE.BufferAttribute(dark, 1)); g.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(g, patchMaterial()); mesh.name = 'contact'; mesh.renderOrder = 1; mesh.userData.still = true; return mesh;
}
