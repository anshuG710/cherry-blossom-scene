// Helpers for the light build (phones and slow machines): gather everything that stands still into a few meshes,
// show the river a simplified world, and put a soft shadow under whoever moves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leafGLSL, leafUniforms, leafEnd } from './shared.js';

const MIRROR = 3;                                              // the layer the river's camera looks at
const white = new THREE.Color(1, 1, 1);

/** One geometry per call to a common layout: position, normal, uv, colour, indexed. */
function plain(geometry, matrix, tint) {
  const g = new THREE.BufferGeometry(), n = geometry.attributes.position.count, copy = (name, size) => { const from = geometry.attributes[name], out = new Float32Array(n * size); if (from) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = from.getComponent(i, k); else out.fill(name === 'color' ? 1 : 0); return out; };
  g.setAttribute('position', new THREE.BufferAttribute(copy('position', 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(copy('normal', 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(copy('uv', 2), 2));
  const color = copy('color', 3); for (let i = 0; i < n; i++) { color[i * 3] *= tint.r; color[i * 3 + 1] *= tint.g; color[i * 3 + 2] *= tint.b; } g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(geometry.index ? Array.from(geometry.index.array) : Array.from({ length: n }, (_, i) => i)); return g.applyMatrix4(matrix);
}

/** The same shape with everything smaller than `cell` metres left out: for far away, and for a rippled reflection. */
export function thin(geometry, cell) {
  const names = ['position', 'normal', 'uv', 'color'], from = names.map(name => geometry.attributes[name]), [p, n, uv, c] = from, corners = new Map(), kept = new Map(), out = names.map(() => []), index = [];
  const home = new Int32Array(p.count), to = new Int32Array(p.count).fill(-1);                 // which corner stands for the whole cell
  for (let i = 0; i < p.count; i++) { const key = `${Math.round(p.getX(i) / cell)},${Math.round(p.getY(i) / cell)},${Math.round(p.getZ(i) / cell)}`; if (!corners.has(key)) corners.set(key, i); home[i] = corners.get(key); }
  const place = i => {
    if (to[i] >= 0) return to[i]; const key = `${home[i]},${Math.round(n.getX(i) * 3)},${Math.round(n.getY(i) * 3)},${Math.round(n.getZ(i) * 3)},${Math.round(uv.getX(i) * 3)},${Math.round(uv.getY(i) * 3)},${Math.round(c.getX(i) * 12)},${Math.round(c.getY(i) * 12)}`;
    if (!kept.has(key)) { kept.set(key, out[0].length / 3); from.forEach((a, k) => { const at = k ? i : home[i]; for (let j = 0; j < a.itemSize; j++) out[k].push(a.getComponent(at, j)); }); }
    return to[i] = kept.get(key);
  };
  const g = geometry.index; for (let i = 0; i < g.count; i += 3) { const a = g.getX(i), b = g.getX(i + 1), d = g.getX(i + 2); if (home[a] !== home[b] && home[b] !== home[d] && home[a] !== home[d]) index.push(place(a), place(b), place(d)); }
  const small = new THREE.BufferGeometry(); names.forEach((name, k) => small.setAttribute(name, new THREE.Float32BufferAttribute(out[k], from[k].itemSize))); small.setIndex(index); return small;
}
// The near bank, the slope with the pagoda, and the eastern huts: what is far off or out of sight then costs little or nothing.
const quarter = g => { g.computeBoundingSphere(); const { center: { x, z }, radius } = g.boundingSphere; return radius > 24 || z > -22 ? 'near' : x < 0 ? 'west' : 'east'; };

/** Draw every still, building-like mesh in as few calls as possible. `common` says which material takes over from which. */
export function gatherStill(scene, common) {
  scene.updateMatrixWorld(true); const piles = new Map(), done = [], at = new THREE.Matrix4(), tint = new THREE.Color();
  const walk = object => {
    if (object.userData.moves || !object.visible) return;
    if (object.isMesh && object.userData.still) {
      const old = object.material, material = common(old), color = material === old ? white : tint.copy(old.color).clone();
      const add = g => { const key = `${material.uuid} ${quarter(g)}`; if (!piles.has(key)) piles.set(key, { material, parts: [] }); piles.get(key).parts.push(g); };
      if (object.isInstancedMesh) for (let i = 0; i < object.count; i++) { object.getMatrixAt(i, at); at.premultiply(object.matrixWorld); const c = color.clone(); if (object.instanceColor) c.multiply(tint.fromArray(object.instanceColor.array, i * 3)); add(plain(object.geometry, at, c)); }
      else add(plain(object.geometry, object.matrixWorld, color));
      done.push(object);
    }
    for (const child of object.children) walk(child);
  };
  walk(scene); for (const object of done) if (object.userData.walkSurface) object.visible = false; else { object.removeFromParent(); object.geometry.dispose(); }   // walkers still aim at the hidden deck
  // Splitting a small pile saves nothing and costs a call.
  const weight = new Map(); for (const { material, parts } of piles.values()) weight.set(material, parts.reduce((n, g) => n + g.index.count / 3, weight.get(material) ?? 0));
  const whole = new Map(); for (const pile of piles.values()) { const key = weight.get(pile.material) < 9000 ? pile.material : pile; if (whole.has(key)) whole.get(key).parts.push(...pile.parts); else whole.set(key, pile); }
  return [...whole.values()].map(({ material, parts }) => { const mesh = new THREE.Mesh(mergeGeometries(parts), material); parts.forEach(g => g.dispose()); mesh.geometry.computeBoundingSphere(); mesh.userData.far = thin(mesh.geometry, .11); mesh.userData.far.boundingSphere = mesh.geometry.boundingSphere; mesh.userData.near = mesh.geometry; mesh.name = `still ${material.name || material.type}`; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; });
}
/** From here on nobody can tell the plain version from the full one. */
export function settleStill(meshes, eye) { for (const { userData, geometry } of meshes) { const { center, radius } = geometry.boundingSphere; userData.away = eye.distanceTo(center) - radius > (userData.away ? 44 : 48); } for (const mesh of meshes) mesh.geometry = mesh.userData.away ? mesh.userData.far : mesh.userData.near; }
/** Small moving things made of many parts: one mesh per material. */
export function fuse(group) {
  group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert(), piles = new Map();
  group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) { if (!piles.has(o.material)) piles.set(o.material, []); piles.get(o.material).push(o); } });
  for (const [material, list] of piles) { if (list.length < 2) continue; const parts = list.map(o => plain(o.geometry, new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld), white)), mesh = new THREE.Mesh(mergeGeometries(parts), material); mesh.name = list[0].name; mesh.castShadow = list.some(o => o.castShadow); group.add(mesh); list.forEach(o => o.removeFromParent()); }
}

// ── What the river sees ──────────────────────────────────────────────────────
const vertexShader = `${leafGLSL()}attribute vec3 color;uniform vec3 tint;varying vec2 vMap;varying vec3 vTint;
void main(){vec4 w=modelMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelMatrix)*normal);leafLight(w.xyz,n,vec3(0.),vec3(.8),shadeAt(w.xyz+n*.12));vMap=uv;vTint=tint*TINTED;gl_Position=projectionMatrix*viewMatrix*w;}`;
const fragmentShader = `uniform sampler2D map;uniform vec3 glow;uniform float size;varying vec2 vMap;varying vec3 vTint;varying vec3 vLight;varying vec3 vAdd;
void main(){vec3 c=vTint;
#ifdef PICTURE
c*=texture2D(map,vMap*size,2.5).rgb;
#endif
gl_FragColor=vec4(c*vLight+vAdd+glow,1.);${leafEnd}}`;
function simple(material, geometry, flat) {
  const map = flat ? null : material.map, tinted = !!geometry.attributes.color;
  const m = new THREE.ShaderMaterial({ name: 'in the river', vertexShader, fragmentShader, side: material.side, defines: { TINTED: tinted ? 'color' : 'vec3(1.)', ...(map ? { PICTURE: 1 } : {}) },
    uniforms: { ...leafUniforms(), tint: { value: flat ?? material.color }, glow: { value: new THREE.Color(0, 0, 0) }, map: { value: map }, size: { value: map ? map.repeat.x : 1 } } });
  m.userData.of = material; return m;
}
/** `asIs` are drawn with their own materials, `plainly` [mesh, flat colour or null] with one cheap shader. */
export function mirrorWorld({ asIs, plainly, trees }) {
  for (const object of asIs) object.layers.enable(MIRROR);
  const swaps = plainly.map(([mesh, flat]) => { mesh.layers.enable(MIRROR); return { mesh, own: mesh.material, simple: simple(mesh.material, mesh.geometry, flat) }; });
  return {
    layer: MIRROR,
    prepare() { for (const tree of trees) tree.mirror(true); for (const s of swaps) { const from = s.own; if (from.emissive) s.simple.uniforms.glow.value.copy(from.emissive).multiplyScalar(from.emissiveIntensity); s.mesh.material = s.simple; if (s.mesh.userData.far) { s.shape = s.mesh.geometry; s.mesh.geometry = s.mesh.userData.far; } } },
    finish() { for (const tree of trees) tree.mirror(false); for (const s of swaps) { s.mesh.material = s.own; if (s.shape) s.mesh.geometry = s.shape; } },
  };
}

let blot = null;
/** The sun's shadow map is drawn once and kept, so moving feet bring their own small shadow along. */
export function footShadow(parent, wide, long = wide) {
  if (!blot) {
    const S = 48, data = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.min(1, Math.hypot(x - S / 2 + .5, y - S / 2 + .5) / (S / 2)); data[(y * S + x) * 4 + 3] = 255 * (1 - r * r * (3 - 2 * r)) ** 1.4; }
    const map = new THREE.DataTexture(data, S, S); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    blot = new THREE.MeshBasicMaterial({ map, color: '#0c1208', transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); blot.fog = false; blot.userData.noHaze = true;
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), blot); mesh.position.y = .05; mesh.name = 'foot shadow'; mesh.layers.set(2); parent.add(mesh); return mesh;
}
