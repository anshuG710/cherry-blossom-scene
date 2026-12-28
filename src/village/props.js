// Things people hold, wear and push. One small mesh each, all in one material, drawn as many times as they are in use.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, pipe, round, strand, paint, sweep } from './build.js';
import { extend, shared } from '../shared.js';
import { shapeOf, objectMaterial, place } from './objects.js';

// Things that exist as scans: which one, and how it sits in the hand (or under it).
const SCANS = { hammer: ['hammer', 0, 0, 0], saw: ['saw', 0, 0, 0], broom: ['broom', 0, 0, 0], hoe: ['hoe', 0, 0, 0, 0, 1.45], can: ['can', 0, -.21, .02, Math.PI / 2], pail: ['bucket', 0, -.47, 0, 0, .85], basket: ['basket', 0, -.34, 0, 0, 1.6], stool: ['stool', 0, 0, 0, 0, [.75, .7, .75]], crate: ['trough', 0, -.02, 0, 0, [.62, .55, .86]], churn: ['churn', 0, -.50, 0, 0, 1.7], cup: ['cup', 0, 0, 0], wheelchair: ['wheelchair', 0, 0, .06] };

const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
const stick = (h, r = .016, c = '#a07b52') => pipe(r, h, c, 7), wood = '#8a6544', iron = '#4a4f55', straw = '#d2b67c';
const ring = (r, tube, c, x, y, z, ry = 0, rx = 0) => at(paint(new THREE.TorusGeometry(r, tube, 6, 22), c), x, y, z, rx, ry);
const cone = (r, h, c, sides = 26) => round([[r, 0], [r * .55, h * .42], [.012, h], [0, h]], c, sides);
const MAKE = {
  // Worn: rest pose, metres above the feet of a figure 1.99 tall.
  straw: () => [at(cone(.255, .15, straw), 0, 1.925, -.01), at(cone(.248, .13, '#8f7848'), 0, 1.921, -.01)],
  cap: () => [round([[.118, 1.905], [.122, 1.935], [.108, 1.985], [.06, 2.018], [0, 2.026]], '#ffffff', 20), at(round([[0, 0], [.098, 0], [.095, .012], [0, .016]], '#e8e8e8', 18), 0, 1.905, .095, .12)],
  towel: () => [round([[.112, 1.885], [.119, 1.895], [.118, 1.925], [.110, 1.932]], '#e9e6da', 20), at(box(.05, .03, .02, '#e9e6da'), .02, 1.905, -.128, 0, .3, .5), at(box(.05, .028, .018, '#dcd8ca'), -.03, 1.895, -.128, 0, -.3, -.5)],
  helmet: () => [round([[.135, 1.90], [.128, 1.925], [.124, 1.97], [.085, 2.035], [0, 2.055]], '#e9ebec', 20), at(box(.27, .012, .06, '#e2e4e5'), 0, 1.905, .13, .1), at(box(.05, .06, .012, '#b1281c'), 0, 1.97, .124, -.25)],
  glasses: () => [ring(.0185, .0016, '#25211f', -.033, 1.852, .106), ring(.0185, .0016, '#25211f', .033, 1.852, .106), at(box(.028, .003, .003, '#25211f'), 0, 1.855, .110), ...[-1, 1].map(s => at(box(.003, .004, .105, '#25211f'), s * .056 + s * .022, 1.856, .052, 0, s * .22))],
  satchel: () => [at(box(.27, .31, .13, '#ffffff', .02), 0, 1.36, -.205), at(box(.272, .20, .015, '#e6e6e6', .02), 0, 1.42, -.275), ...[-1, 1].map(s => strand([[s * .10, 1.50, -.15], [s * .105, 1.63, -.05], [s * .11, 1.52, .115], [s * .12, 1.34, .12], [s * .12, 1.22, -.06]], .013, '#d8d8d8'))],
  creel: () => [round([[.13, 1.12], [.17, 1.45], [.18, 1.46], [.17, 1.46], [.125, 1.14], [0, 1.13]], '#a98a56', 14).translate(0, 0, -.26), ...[-1, 1].map(s => strand([[s * .10, 1.45, -.15], [s * .105, 1.63, -.05], [s * .11, 1.48, .115], [s * .12, 1.25, -.10]], .010, '#6b5636'))],
  // Held along +y from the working end.
  hoe: () => [stick(1.4), at(box(.17, .012, .20, iron), 0, .02, .09, -.3), at(pipe(.026, .09, iron), 0, 0, 0)],
  fork: () => [stick(1.5).translate(0, .28, 0), at(box(.2, .02, .02, iron), 0, .30, 0), ...[-.09, -.03, .03, .09].map(x => at(pipe(.0065, .3, iron, 5), x, 0, 0))],
  sickle: () => [stick(.62, .015).translate(0, -.05, 0), at(paint(new THREE.TorusGeometry(.17, .011, 4, 14, 2.1).scale(1, 1, .35), '#8b9298'), .15, -.10, 0, 0, 0, 1.2)],
  broom: () => [stick(1.5, .014, '#b79a62').translate(0, .2, 0), round([[.03, .36], [.05, .28], [.13, 0], [.11, .01], [0, .05]], '#8d7443', 12)],
  hammer: () => [stick(.34, .015, wood).translate(0, .02, 0), at(box(.05, .055, .14, iron), 0, 0, 0)],
  saw: () => [at(box(.012, .5, .085, '#b4babd', 0), 0, .22, 0), at(box(.026, .24, .032, '#b69a68'), 0, .58, 0)],
  ladle: () => [stick(.36, .008, wood), round([[0, -.03], [.03, -.024], [.036, 0], [.030, -.002], [0, -.02]], wood, 12)],
  rod: () => [round([[.013, 0], [.010, .9], [.004, 2.5], [0, 2.9]], '#9c7a3f', 6), strand([[0, 2.88, 0], [0, 2.86, -.4], [0, 2.75, -1.15], [0, 2.5, -1.62]], .0022, '#d8d8d8', 3)],
  nozzle: () => [round([[.035, -.12], [.035, .10], [.022, .16], [.018, .46], [.026, .50], [0, .50]], '#b98a3a', 12), at(paint(new THREE.TorusGeometry(.055, .009, 5, 16), '#b1281c'), 0, .05, 0, Math.PI / 2)],
  umbrella: () => { const ribs = 16, p = [], n = [], idx = [], R = .56; for (let j = 0; j <= 5; j++) for (let i = 0; i <= ribs; i++) { const a = i / ribs * Math.PI * 2, f = j / 5; p.push(Math.sin(a) * R * f, 1.02 - .20 * f ** 1.8 - .012 * (i % 2) * f, Math.cos(a) * R * f); } for (let j = 0; j < 5; j++) for (let i = 0; i < ribs; i++) { const a = j * (ribs + 1) + i, b = a + ribs + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.setIndex(idx); g.computeVertexNormals(); return [paint(g, '#ffffff', 0), stick(1.05, .007, '#3a3a3a').translate(0, -.02, 0), at(pipe(.013, .1, '#5b3d28'), 0, -.06, 0)]; },
  cane: () => [stick(.86, .011, '#5f4027'), at(paint(new THREE.TorusGeometry(.035, .011, 6, 12, Math.PI), '#5f4027'), 0, .86, .035, 0, Math.PI / 2)],
  // Hung from the hand.
  pail: () => [round([[.10, -.30], [.135, -.04], [.142, -.04], [.135, -.045], [.098, -.29], [0, -.285]], '#aab1b5', 16), at(paint(new THREE.TorusGeometry(.135, .004, 4, 16, Math.PI), '#70777c'), 0, -.05, 0), round([[0, -.075], [.128, -.072]], '#f4f1e8', 14)],
  can: () => [round([[.10, -.30], [.10, -.08], [.06, -.06], [0, -.06]], '#5d8a72', 14), at(paint(new THREE.TorusGeometry(.10, .009, 5, 14, Math.PI), '#4f7a64'), 0, -.09, 0), strand([[.09, -.26, 0], [.24, -.14, 0], [.33, -.02, 0]], .014, '#5d8a72', 6), at(round([[.012, 0], [.045, .03], [0, .034]], '#b98a3a', 10), .33, -.03, 0, 0, 0, -.75)],
  churn: () => [round([[.12, -.52], [.13, -.24], [.075, -.13], [.075, -.06], [.09, -.05], [.09, -.02], [0, -.01]], '#c2c8cb', 16), at(paint(new THREE.TorusGeometry(.07, .007, 5, 12, Math.PI), '#8f979b'), 0, -.03, 0)],
  bag: () => [at(box(.30, .28, .12, '#cdb98f', .03), 0, -.30, 0), at(paint(new THREE.TorusGeometry(.08, .007, 4, 12, Math.PI), '#a8946a'), 0, -.16, 0), at(round([[0, 0], [.035, .06], [.022, .18], [0, .2]], '#6f9a4a', 7), .06, -.18, .01, 0, 0, -.3), at(round([[0, 0], [.028, .02], [.022, .14], [0, .16]], '#efeadd', 7), -.05, -.19, .02, 0, 0, .25)],
  basket: () => [round([[.13, -.32], [.19, -.14], [.20, -.13], [.185, -.14], [.125, -.31], [0, -.30]], '#ab8a54', 16), at(paint(new THREE.TorusGeometry(.17, .008, 5, 18, Math.PI).scale(1, .85, 1), '#7f6338'), 0, -.14, 0)],
  lantern: () => [round([[.055, -.30], [.075, -.24], [.075, -.12], [.055, -.06]], '#ffffff', 14), at(pipe(.045, .02, '#33261e'), 0, -.32, 0), at(pipe(.045, .02, '#33261e'), 0, -.07, 0), strand([[0, -.05, 0], [0, 0, 0]], .004)],
  // Carried in front, from the middle of the body.
  crate: () => { const out = [at(box(.56, .02, .36, '#a78457'), 0, 0, 0)]; for (const s of [-1, 1]) for (const y of [.06, .15]) out.push(at(box(.56, .07, .015, '#b08c5e'), 0, y, s * .175), at(box(.015, .07, .35, '#a07d52'), s * .275, y, 0)); return out; },
  heap: () => Array.from({ length: 17 }, (_, i) => at(round([[0, -.045], [.04, -.03], [.052, 0], [.04, .035], [0, .047]], '#ffffff', 8), Math.cos(i * 2.4) * Math.sqrt(i / 17) * .22, .13 + .05 * (1 - i / 17) + (i % 3) * .008, Math.sin(i * 2.4) * Math.sqrt(i / 17) * .13)),
  logs: () => Array.from({ length: 6 }, (_, i) => at(round([[.045, -.42], [.05, .42], [0, .42]], i % 2 ? '#7d6147' : '#6d543d', 8), [.0, .1, -.1, .05, -.05, 0][i], [0, 0, 0, .085, .085, .165][i], 0, Math.PI / 2)),
  sheet: () => { const g = new THREE.PlaneGeometry(.62, .7, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 14) * .02); g.computeVertexNormals(); return [paint(g.translate(0, -.36, 0), '#ffffff', 0)]; },
  book: () => [at(box(.17, .012, .24, '#f3efe2', 0), -.085, 0, 0, 0, 0, .22), at(box(.17, .012, .24, '#f3efe2', 0), .085, 0, 0, 0, 0, -.22), at(box(.36, .006, .25, '#54697a', 0), 0, -.022, 0)],
  cup: () => [round([[.026, 0], [.034, .02], [.036, .07], [.031, .07], [.028, .02], [0, .02]], '#6e8f8a', 12)],
  stool: () => [at(box(.34, .035, .26, wood), 0, .29, 0), ...[-1, 1].flatMap(a => [-1, 1].map(b => at(box(.035, .28, .035, wood), a * .13, .14, b * .09)))],
  cart: () => { const out = [at(box(.80, .035, 1.15, '#94704a'), 0, .56, .95)]; for (const s of [-1, 1]) { out.push(at(box(.03, .24, 1.15, '#8b6844'), s * .40, .70, .95), ring(.33, .022, '#26272a', s * .50, .35, 1.0, Math.PI / 2), at(paint(sweep([[-.02, -.02], [.02, -.02], [.02, .02], [-.02, .02]], [[s * .33, .60, .45], [s * .29, .82, .12], [s * .27, .95, -.02]]), wood)), at(box(.02, .62, .02, '#8f959a'), s * .50, .35, 1.0), at(box(.02, .02, .62, '#8f959a'), s * .50, .35, 1.0)); } out.push(at(box(.80, .24, .03, '#8b6844'), 0, .70, 1.52), at(box(1.0, .03, .03, iron), 0, .35, 1.0), at(box(.56, .03, .03, wood), 0, .95, -.02)); return out; },
  load: () => [at(round([[.36, 0], [.34, .10], [.20, .26], [0, .30]], '#ffffff', 12).scale(1, 1, 1.45), 0, .60, .95)],
  wheelchair: () => { const out = [at(box(.42, .05, .42, '#2f3f55'), 0, .46, .02), at(box(.42, .46, .04, '#2f3f55'), 0, .74, -.21, -.12), at(box(.34, .02, .16, iron), 0, .10, .52)]; for (const s of [-1, 1]) { out.push(ring(.295, .017, '#1f2022', s * .27, .30, -.05, Math.PI / 2), ring(.255, .007, '#b9bfc4', s * .30, .30, -.05, Math.PI / 2), ring(.075, .018, '#1f2022', s * .22, .085, .36, Math.PI / 2), strand([[s * .22, .96, -.32], [s * .22, .92, -.24], [s * .22, .46, -.20], [s * .22, .44, .24], [s * .20, .12, .48]], .011, '#aab0b5', 6), at(box(.035, .03, .28, '#22252a'), s * .24, .68, .0)); for (let i = 0; i < 6; i++) out.push(at(box(.004, .56, .004, '#c9ced2', 0), s * .27, 0, 0, i / 6 * Math.PI).translate(0, .30, -.05)); } return out; },
};
let material = null, glow = null;
export function propMaterials() { if (material) return { material, glow }; material = extend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide }), 'props', { uWet: shared.uWet }, shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.35,uWet*.7);'); }); glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, emissive: '#ff9d48', emissiveIntensity: 0 }); return { material, glow }; }
/** A cupboard of props: `put(name, matrix, colour)` each frame between `begin` and `end`. */
export function makeProps(parent, max = 40, shadow = true) {
  const kinds = {}, m = propMaterials(), white = new THREE.Color(1, 1, 1);
  for (const name in MAKE) { const scan = SCANS[name], parts = (scan ? [] : MAKE[name]()).map(g => { for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(key)) g.deleteAttribute(key); return g.index ? g : g; }), plain = parts.map(g => g.index ? g.toNonIndexed() : g), g = scan ? shapeOf(scan[0]).clone().applyMatrix4(place(scan[1], scan[2], scan[3], scan[4] ?? 0, scan[5] ?? 1)) : mergeGeometries(plain), mesh = new THREE.InstancedMesh(g, scan ? objectMaterial(true) : name === 'lantern' ? m.glow : m.material, max); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); mesh.name = `held ${name}`; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(mesh); kinds[name] = { mesh, n: 0 }; }
  return { kinds, begin() { for (const k in kinds) kinds[k].n = 0; }, put(name, matrix, color = white) { const k = kinds[name]; if (!k || k.n >= max) return; k.mesh.setMatrixAt(k.n, matrix); k.mesh.setColorAt(k.n++, color); }, end() { for (const k in kinds) { const { mesh, n } = kinds[k]; mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } } } };
}
