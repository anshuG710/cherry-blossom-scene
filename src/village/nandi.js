// Nandi, the bull before the temple: one block of dark stone, sculpted and measured in scripts/realism/build-nandi.py.
// The mesh carries the shape, a relief map everything finer than that, and the shader what three hundred years have done to it:
// a polish from oil, dust in the hollows, and bright soft places where hands have rested.
import * as THREE from 'three';
import table from '../assets/real/nandi.json' with { type: 'json' };
import { weathered } from '../joinery.js';
import { shared, extend, hashGLSL } from '../shared.js';
import { build } from '../performance.js';

let buffer = null, relief = null, stone = null;
export function useNandi(data) { buffer = data.nandi; relief = data.nandiRelief; }
/** Where a string of marigolds comes to lie on him, in his own metres: x to his left, y up from his slab, z the way he looks. */
export const GARLAND = table.garland;
/** How far the slab reaches down below y 0. */
export const SLAB = .1;
/** His shape. Instead of colours the corners carry their own place on the sculpture, so the shader knows hump from hoof. */
export function nandiShape() {
  const r = table[build.lite ? 'far' : 'near'], g = new THREE.BufferGeometry(), at = new Float32Array(new Int16Array(buffer, r.position, r.vertices * 3)).map(v => v / 32767 * r.size), n8 = new Int8Array(buffer, r.normal, r.vertices * 4), n = new Float32Array(r.vertices * 3);
  for (let i = 0; i < r.vertices; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = n8[i * 4 + k] / 127;
  g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(new Uint16Array(buffer, r.uv, r.vertices * 2)).map(v => v / 65535), 2));
  g.setAttribute('color', new THREE.BufferAttribute(at.slice(), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, r.index, r.indices), 1)); return g;
}
const near = ([x, y, z], [a, b, c]) => { const f = v => v.toFixed(3); return `exp(-dot((vHere-vec3(${f(x)},${f(y)},${f(z)}))/vec3(${f(a)},${f(b)},${f(c)}),(vHere-vec3(${f(x)},${f(y)},${f(z)}))/vec3(${f(a)},${f(b)},${f(c)})))`; };
/** Dark stone, polished. Hands have rubbed muzzle, forehead, hump and back a little paler and smoother than the rest. */
export function nandiStone() {
  if (stone) return stone; const [bx, by, bz] = table.brow.map(v => v.toFixed(3)), m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, normalMap: relief }); m.name = 'nandi'; m.userData.own = true; m.userData.afar = new THREE.Color(.036, .035, .033);          // one colour is enough for his reflection in the river
 
  extend(m, 'nandi', { uWet: shared.uWet }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color;varying vec3 vHere;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHere=color;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere;')
      .replace('#include <map_fragment>', `vec3 cut=texture2D(normalMap,vNormalMapUv).rgb;float hollow=1.-smoothstep(.25,.80,cut.b),proud=smoothstep(.66,.90,cut.b);
        vec2 flat1=vec2(vHere.x+vHere.y*.62,vHere.z-vHere.y*.47);float cloud=vnoise(flat1*9.)*.6+vnoise(flat1.yx*23.+5.)*.4,seen=smoothstep(.0022,.0006,fwidth(flat1.x)+fwidth(flat1.y)),speck=mix(.5,vnoise(flat1*420.)*.55+vnoise(flat1.yx*230.+3.)*.45,seen);
        float hands=clamp(${near([0, .70, .735], [.10, .085, .085])}+${near([0, .845, .575], [.085, .075, .085])}+${near([0, .745, .055], [.10, .085, .12])}+.85*${near([0, .50, -.30], [.16, .07, .40])}+.6*${near([.208, .31, .47], [.07, .06, .07])},0.,1.)*(.55+.6*cloud);
        float worn=clamp(hands,0.,1.)*proud;
        vec3 body=mix(vec3(.021,.0205,.0205),vec3(.040,.038,.036),cloud)*(.76+.48*speck);
        body=mix(body,vec3(.112,.102,.088)*(.85+.3*speck),worn*.62);body=mix(body,vec3(.052,.046,.037)*(.7+.6*cloud),hollow*.50);
        vec3 fromBrow=(vHere-vec3(${bx},${by},${bz}))*vec3(1.15,.80,.80);float powder=smoothstep(.030,.012,length(fromBrow)+(vnoise(flat1*95.)-.5)*.017);body=mix(body,vec3(.235,.017,.010)*(.70+.6*speck),powder*.85);
        diffuseColor.rgb=body*mix(.18,1.,smoothstep(.03,.36,cut.b));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.335+.13*(cloud-.5),.235,worn);roughnessFactor=mix(roughnessFactor,.82,max(hollow*.75,powder));roughnessFactor*=1.-.45*uWet;roughnessFactor+=.05*(speck-.5);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(cut.xy*2.-1.,0.);mapN.xy*=1.-.28*worn;mapN.xy+=(vec2(speck,vnoise(flat1.yx*390.+9.))-.5)*.05*seen*(1.-worn);mapN.z=sqrt(max(.04,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cut.b;reflectedLight.indirectSpecular*=cut.b*cut.b*smoothstep(.04,.40,cut.b);reflectedLight.directDiffuse*=mix(.70,1.,cut.b);reflectedLight.directSpecular*=smoothstep(.02,.70,cut.b);');
  });
  return stone = weathered(m, 'nandi', { dirt: .10, streak: .16, foot: .22, tint: '#4d5038' });
}
