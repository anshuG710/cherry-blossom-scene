// Paper lanterns over the square. They go up on the morning of a feast, are lit at dusk, and come down the next day.
import * as THREE from 'three';
import { paint, round, strand } from './build.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plaza } from './plan.js';
import { ground } from '../landscape.js';
import { extend } from '../shared.js';
import { build } from '../performance.js';

const ANGLES = [.25, 1.2, 2.05, 2.95, 3.9, 4.75, 5.6], FAR = 7.2, posts = ANGLES.map(a => { const x = plaza.x + Math.sin(a) * FAR, z = plaza.z + Math.cos(a) * FAR; return { x, z, y: ground(x, z) }; });
/** Light the lanterns throw on the ground, for the valley's lamp map. It counts only while `feast` is on. */
export const feastLamps = posts.map(p => ({ x: plaza.x + (p.x - plaza.x) * .6, z: plaza.z + (p.z - plaza.z) * .6, y: p.y + 3.1, power: .95, reach: 6.2, tall: 2.6, color: [1, .55, .24], feast: true }));

export function makeFeast(parent) {
  const root = new THREE.Group(); root.name = 'feast lanterns'; root.visible = false; parent.add(root); const { x, z } = plaza.tree, crown = ground(x, z) + 4.5, plain = [], paper = [], glow = { value: 0 };
  for (const p of posts) {
    const top = p.y + 3.7, at = t => [x + (p.x - x) * t, crown + (top - crown) * t - Math.sin(t * Math.PI) * .62, z + (p.z - z) * t]; plain.push(strand([[p.x, p.y - .1, p.z], [p.x, p.y + 1.8, p.z], [p.x, top + .1, p.z]], .035, '#8f8a4e', 6), strand(Array.from({ length: 9 }, (_, i) => at(i / 8)), .008, '#2a2622', 3));
    for (let i = 1; i <= 5; i++) { const [lx, ly, lz] = at(i / 5.6), red = (i + posts.indexOf(p)) % 2; paper.push(round([[0, 0], [.10, .012], [.155, .09], [.17, .19], [.155, .29], [.10, .37], [0, .38]], red ? '#e2432c' : '#fff1d6', build.lite ? 8 : 12).translate(lx, ly - .46, lz)); plain.push(round([[0, 0], [.085, 0], [.085, .035], [0, .035]], '#1c1917', 8).translate(lx, ly - .09, lz), round([[0, 0], [.085, 0], [.085, .035], [0, .035]], '#1c1917', 8).translate(lx, ly - .485, lz)); }
  }
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }); extend(skin, 'feast', { uPaperGlow: glow }, shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPaperGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor*vec3(1.,.78,.52)*uPaperGlow*(.65+.35*abs(normalize(vNormal).z));'); });
  for (const [list, material, name] of [[plain, wood, 'feast poles'], [paper, skin, 'feast paper']]) { const mesh = new THREE.Mesh(mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; })), material); mesh.name = name; mesh.castShadow = !build.lite; mesh.receiveShadow = true; root.add(mesh); }
  let lit = 0; return { root, get lit() { return lit; }, update(world, dark) { const on = !!world.festival && world.now.hour > 6.5 && world.now.hour < 23.2; root.visible = on; lit = on ? dark * Math.min(1, (world.works.lamps ?? 1) + .4) : 0; glow.value = lit * 2.1; } };
}
