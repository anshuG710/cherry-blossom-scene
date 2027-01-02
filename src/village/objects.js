// Photoscanned things (scripts/realism/build-props.py): furniture, tools, baskets, barrels, boulders, firewood. They share one
// atlas and one material, so a yard full of them is one draw call; a lighter copy stands in from the middle distance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import table from '../assets/real/props.json' with { type: 'json' };
import { extend, shared, hashGLSL } from '../shared.js';
import { build } from '../performance.js';

let buffer = null, color = null, surface = null; const shapes = {}, materials = {};
export function useObjects(data) { buffer = data.props; color = data.objects; surface = data.objectSurface; }
export const known = name => name in table, boxOf = name => table[name].box, hullOf = name => table[name].hull, names = Object.keys(table);
/** Geometry of `name`; `far` picks the light copy. Position in metres, standing on y = 0 at its middle. */
export function shapeOf(name, far = build.lite) {
  if (far && !build.lite && table[name].near.indices < 600) far = false; const key = name + (far ? '-far' : ''); if (shapes[key]) return shapes[key]; const r = table[name][far ? 'far' : 'near'], g = new THREE.BufferGeometry(), n8 = new Int8Array(buffer, r.normal, r.vertices * 4), n = new Float32Array(r.vertices * 3), white = new Float32Array(r.vertices * 3).fill(1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(new Int16Array(buffer, r.position, r.vertices * 3)).map(v => v / 32767 * r.size), 3)); for (let i = 0; i < r.vertices; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = n8[i * 4 + k] / 127;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(new Uint16Array(buffer, r.uv, r.vertices * 2)).map(v => v / 65535), 2)); g.setAttribute('color', new THREE.BufferAttribute(white, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, r.index, r.indices), 1)); return shapes[key] = g;
}
/** The one material. `held` things are clean; what stands outdoors gathers damp and moss at the foot and dust or lichen on top. */
export function objectMaterial(held = false) {
  const key = held ? 'held' : 'standing'; if (materials[key]) return materials[key]; const m = new THREE.MeshStandardMaterial({ map: color, normalMap: surface, roughness: 1, metalness: 1, vertexColors: true, side: THREE.DoubleSide }); m.name = `scanned ${key}`;
  return materials[key] = extend(m, `scanned-${key}`, { uWet: shared.uWet, uSeason: shared.uSeason }, shader => {
    if (!held) shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float base;varying vec4 vAt;varying vec3 vUpward;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=vec4((modelMatrix*vec4(position,1.)).xyz,position.y-base);vUpward=mat3(modelMatrix)*normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${held ? '' : 'varying vec4 vAt;varying vec3 vUpward;'}uniform float uWet;uniform vec4 uSeason;${hashGLSL}`)
      .replace('#include <map_fragment>', 'vec4 scanC=texture2D(map,vMapUv),scanS=texture2D(normalMap,vNormalMapUv);float soiled=0.;diffuseColor.rgb*=scanC.rgb;')
      .replace('#include <color_fragment>', held ? '#include <color_fragment>\ndiffuseColor.rgb*=1.-.25*uWet;' : `#include <color_fragment>
        {float out1=smoothstep(.55,.0,vAt.w)*vColor.b,grime=vnoise(vAt.xz*7.+vAt.y*5.)*.6+vnoise(vAt.zy*19.+vAt.x*11.)*.4,moss=out1*smoothstep(.46,.72,grime)*clamp(.35+vUpward.y,0.,1.);
        diffuseColor.rgb*=1.-.30*smoothstep(.22,.0,vAt.w)*(.5+grime);
        // The ground climbs a little way up whatever stands in it: soil and dust in the pores, thickest where rain splashes it.
        float silt=vnoise(vAt.xz*31.+vAt.y*23.),creep=vColor.b>.5?smoothstep(.045,.004,vAt.w-.035*(grime-.45)-.018*(silt-.5)):0.;soiled=creep;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.112,.076)*(.62+.7*silt)*mix(1.,.55,uWet),creep*.9);diffuseColor.rgb*=1.-.22*smoothstep(.03,.0,vAt.w)*step(.5,vColor.b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.105,.030)*(.6+.8*grime),moss*.55*step(.5,vColor.b));diffuseColor.rgb*=1.-.32*uWet;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(scanS.b,.96,soiled),scanS.b*.45,uWet*.8);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=scanC.a*(1.-soiled);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(scanS.xy*2.-1.,0.);mapN.z=sqrt(max(.04,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=scanS.a;reflectedLight.indirectSpecular*=scanS.a;reflectedLight.directDiffuse*=mix(.75,1.,scanS.a);');
  });
}
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
/** Where to put one: position, turn about y, scale (number or [x,y,z]), extra tilt. */
export const place = (x, y, z, ry = 0, scale = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(scale) ? S.set(...scale) : S.setScalar(scale));
/** Merge a list of { name, matrix, base, tint } into one mesh per level. */
export function gather(list, far) {
  const parts = list.map(({ name, matrix, base, tint }) => { const g = shapeOf(name, far).clone().applyMatrix4(matrix), n = g.attributes.position.count; g.setAttribute('base', new THREE.BufferAttribute(new Float32Array(n).fill(base), 1)); const c = g.attributes.color; if (tint) for (let i = 0; i < n; i++) c.setXYZ(i, tint[0], tint[1], tint[2]); return g; });
  const merged = mergeGeometries(parts); parts.forEach(g => g.dispose()); return merged;
}
