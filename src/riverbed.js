// What lies and grows on the bed of the river: cobbles and boulders, long green water plants that lean with the current, and
// the coins people have thrown in from the temple steps. From above one sees it dimly through the water, from beneath up close.
import * as THREE from 'three';
import { riverX, riverWidth, lowWater, bedAt } from './landscape.js';
export { bedAt };
import { ghat, pier, weir } from './village/plan.js';
import { bridge } from './navigation.js';
import { shared, extend } from './shared.js';
import { build } from './performance.js';

let seed = 90731;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }, range = (a, b) => a + (b - a) * rand();
/** Where the river can be swum in: below the weir, down to where the valley ends. */
export const REACH = { from: weir.foot + 4.5, to: 104 };

// Light on its way down through the water loses its red first; ripples above gather it into a moving net.
export const sunkenGLSL = `
uniform sampler2D waves;uniform float uTime;uniform vec2 uFlood;
vec3 sunken(vec3 at){float depth=max(0.,${weir.down.toFixed(3)}+uFlood.x-at.y),under=step(cameraPosition.y,uDeep.w),mud=clamp(uFlood.x*2.8,0.,1.);vec3 look=normalize(at-cameraPosition);
 float slant=mix(clamp(1./max(.28,-look.y*.75+.25),1.,3.6),.45,under),web=1.-abs(texture2D(waves,at.xz*.36+uTime*vec2(.045,-.03)).b-.5)*2.,webB=1.-abs(texture2D(waves,at.xz*.47-uTime*vec2(.036,.045)).b-.5)*2.;
 return (1.+(2.2+4.*under)*pow(clamp(web*webB,0.,1.),9.)*exp(-depth*.7)*smoothstep(.02,.25,depth)*(1.-.85*mud))*exp(-mix(vec3(1.55,.62,.74),vec3(1.4,1.9,3.1),mud)*depth*slant*step(at.y,${weir.down.toFixed(3)}+uFlood.x));}
`;
/** A material for things that stay under water. */
function sunk(material, key, river, uniforms, vertex) {
  return extend(material, key, { waves: { value: river.waves }, uTime: shared.uTime, uFlood: shared.uFlood, uDeep: shared.uDeep, ...uniforms }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vBed;${vertex?.head ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex?.body ?? ''}`).replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 at=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nat=instanceMatrix*at;\n#endif\nvBed=(modelMatrix*at).xyz;}');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `uniform vec4 uDeep;\n#include <common>\nvarying vec3 vBed;${sunkenGLSL}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=sunken(vBed);');
  });
}

export function makeRiverbed(scene, river, assets, shapes) {
  const lite = build.lite, d = new THREE.Object3D(), color = new THREE.Color(), group = new THREE.Group(); group.name = 'under the river'; scene.add(group);
  const clear = (x, z, r) => !(Math.abs(z - ghat.z) < ghat.half + .5 && x > ghat.to - 1.9 - r) && !(Math.abs(z - pier.z) < pier.half + .2 && x > pier.from - .3);
  const add = mesh => { mesh.layers.set(2); mesh.receiveShadow = true; mesh.userData.moves = true; mesh.computeBoundingSphere?.(); mesh.frustumCulled = false; group.add(mesh); return mesh; };

  // ── Cobbles, in drifts, with a few boulders among them ──
  const count = lite ? 340 : 1150, piles = shapes.map(() => []);
  for (let i = 0; i < count; i++) {
    const z = rand() < .72 ? range(-44, 46) : range(46, REACH.to), s = range(-.90, .90), x = riverX(z) + s * riverWidth(z), big = rand() < .06, r = big ? range(.22, .46) : .045 + .17 * rand() ** 2.4; if (!clear(x, z, r)) continue;
    d.position.set(x, bedAt(x, z) - r * .28, z); d.rotation.set(range(-.25, .25), range(0, 6.28), range(-.25, .25)); d.scale.set(r * range(.9, 1.4), r * range(.55, .9), r * range(.9, 1.3)); d.updateMatrix(); piles[Math.floor(rand() * shapes.length)].push([d.matrix.clone(), rand()]);
  }
  const rock = sunk(new THREE.MeshStandardMaterial({ map: assets.color.rocks, normalMap: lite ? null : assets.normal.rocks, roughness: .85 }), 'sunken stones', river);
  piles.forEach((list, k) => { if (!list.length) return; const mesh = new THREE.InstancedMesh(shapes[k], rock, list.length); list.forEach(([m, luck], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, color.setRGB(.62 + .5 * luck, .66 + .42 * luck, .50 + .46 * luck)); }); mesh.name = 'stones under water'; add(mesh); });

  // ── Water plants: ribbons as long as an arm, in beds where the current is steady ──
  const tufts = lite ? 420 : 1700, blades = lite ? 4 : 7, steps = lite ? 5 : 8, position = [], part = [], index = [];
  for (let b = 0; b < blades; b++) { const a = b / blades * 6.283 + .4, out = .035 + .03 * (b % 3), long = .62 + .38 * ((b * 5) % blades) / blades, first = position.length / 3; for (let j = 0; j <= steps; j++) for (const s of [-1, 1]) { const t = j / steps, w = (.006 + .007 * ((b * 3) % 5) / 5) * (1 - .8 * t ** 3) * s; position.push(Math.cos(a) * out + Math.cos(a + 1.57) * w, t * long, Math.sin(a) * out + Math.sin(a + 1.57) * w); part.push(t, b / blades); } for (let j = 0; j < steps; j++) { const q = first + j * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); tuft.setAttribute('part', new THREE.Float32BufferAttribute(part, 2)); tuft.setIndex(index); { const up = new Float32Array(position.length); for (let i = 0; i < position.length; i += 3) { const l = Math.hypot(position[i], .05, position[i + 2]); up.set([position[i] / l * .5, .86, position[i + 2] / l * .5], i); } tuft.setAttribute('normal', new THREE.BufferAttribute(up, 3)); }
  const green = sunk(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'water plants', river, { flow: river.uniforms.flow }, { head: 'attribute vec2 part;uniform float flow,uTime;varying float vTall;', body: `
      // The root holds; the rest lies down the river, the more the higher it stands, and every wave of it runs from root to tip.
      {vec4 root=instanceMatrix*vec4(0.,0.,0.,1.);float t=part.x,own=root.x*1.7+part.y*6.3,surge=sin(flow*.9-root.z*.7+own-t*2.6)*.5+sin(flow*2.1+own*2.-t*4.2)*.22,high=position.y;
       float lie=(.62+.16*surge)*pow(t,1.25);transformed.y=high*cos(lie*1.25);vec3 down=vec3(surge*.16*t,0.,high*sin(lie*1.25));float c=instanceMatrix[0][0],s=instanceMatrix[0][2],l=max(.001,c*c+s*s);
       transformed.x+=(c*down.x+s*down.z)/l*sqrt(l);transformed.z+=(-s*down.x+c*down.z)/l*sqrt(l);vTall=t;}` });
  extend(green, 'tips', {}, shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;').replace('#include <common>', '#include <common>\nvarying float vTall;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.40,1.35,vTall);'); });
  const weeds = new THREE.InstancedMesh(tuft, green, tufts), beds = Array.from({ length: lite ? 16 : 34 }, () => { const z = range(-42, 74), s = (rand() < .5 ? -1 : 1) * range(.15, .72); return { x: riverX(z) + s * riverWidth(z), z, wide: range(.5, 1.25), long: range(1.2, 3.6) }; }); let n = 0;
  for (let i = 0; i < tufts; i++) { const b = beds[i % beds.length], a = range(0, 6.28), r = Math.sqrt(rand()), z = b.z + Math.sin(a) * r * b.long, x = b.x + Math.cos(a) * r * b.wide + riverX(z) - riverX(b.z); if (Math.abs(x - riverX(z)) > riverWidth(z) * .84 || !clear(x, z, .2) || Math.abs(z - bridge.z) < 2.4) continue; const y = bedAt(x, z), room = lowWater(z) - y, k = Math.min(1.1, room * 1.25) * range(.55, 1.05); d.position.set(x, y - .01, z); d.rotation.set(0, range(0, 6.28), 0); d.scale.set(range(.8, 1.3), k, range(.8, 1.3)); d.updateMatrix(); weeds.setMatrixAt(n, d.matrix); weeds.setColorAt(n++, color.setHSL(range(.20, .30), range(.45, .68), range(.24, .38))); }
  weeds.count = n; weeds.name = 'water plants'; add(weeds);

  // ── Coins before the steps: one for each wish ──
  const coin = new THREE.CylinderGeometry(.0125, .0125, .0022, lite ? 8 : 14), coins = new THREE.InstancedMesh(coin, sunk(new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: .55, roughness: .38 }), 'coins', river), lite ? 50 : 130);
  for (let i = 0; i < coins.count; i++) { const z = ghat.z + range(-1.9, 2.6), x = ghat.to - .25 - 2.9 * rand() ** 1.6; d.position.set(x, bedAt(x, z) + .006, z); d.rotation.set(range(-.35, .35), range(0, 6), range(-.35, .35)); d.scale.setScalar(range(.85, 1.25)); d.updateMatrix(); coins.setMatrixAt(i, d.matrix); coins.setColorAt(i, color.set(['#e0b24a', '#c98a4a', '#cfd3d2', '#b9773d'][i % 4])); }
  coins.name = 'coins'; add(coins);
  return { group, weeds, coins };
}
