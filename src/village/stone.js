// The two carvings of dark, polished stone at the temple: Nandi in the court (nandi.js) and the Shivling inside (linga.js).
// Their meshes carry the shape and a relief map everything finer than that (scripts/realism/stonework.py makes both);
// the shader here adds what the years have done: a polish from oil, dust in the hollows, bright soft places where hands rest.
import * as THREE from 'three';
import { weathered } from '../joinery.js';
import { shared, extend, hashGLSL } from '../shared.js';

const f3 = v => v.toFixed(3);
/** A carving, or a part of one. Instead of colours the corners carry their own place on it, so that the shader knows hump from hoof. */
export function carving(r, buffer) {
  const g = new THREE.BufferGeometry(), at = new Float32Array(new Int16Array(buffer, r.position, r.vertices * 3)).map(v => v / 32767 * r.size), n8 = new Int8Array(buffer, r.normal, r.vertices * 4), n = new Float32Array(r.vertices * 3);
  for (let i = 0; i < r.vertices; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = n8[i * 4 + k] / 127;
  g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(new Uint16Array(buffer, r.uv, r.vertices * 2)).map(v => v / 65535), 2));
  g.setAttribute('color', new THREE.BufferAttribute(at.slice(), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, r.index, r.indices), 1)); return g;
}
/** GLSL: 1 at a place on the carving, fading out over so many metres along each axis. */
export const about = (at, reach) => { const from = `(vHere-vec3(${at.map(f3)}))/vec3(${reach.map(f3)})`; return `exp(-dot(${from},${from}))`; };
/** The part every relief map needs: where on the carving we are, and which way it faces there. In the shader `even` takes the relief away, `grit` adds grain. */
export function relieved(material, name, relief) {
  material.normalMap = relief; material.name = name; material.userData.own = true;
  return extend(material, 'relief', {}, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color;varying vec3 vHere;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHere=color;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere;')
      .replace('#include <map_fragment>', 'vec3 cut=texture2D(normalMap,vNormalMapUv).rgb;vec2 grit=vec2(0.);float even=0.;\n#include <map_fragment>')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3((cut.xy*2.-1.)*(1.-even)+grit,0.);mapN.z=sqrt(max(.04,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cut.b;reflectedLight.indirectSpecular*=cut.b*cut.b*smoothstep(.04,.40,cut.b);reflectedLight.directDiffuse*=mix(.70,1.,cut.b);reflectedLight.directSpecular*=smoothstep(.02,.70,cut.b);\n#include <aomap_fragment>');
  });
}
/**
 * Dark stone, polished, all in GLSL: `start` may name things for the other two, `touch` says from 0 to 1 where hands have rubbed it a little paler and smoother, `paint` lays
 * things on it (it may change `body`, and sets `powder` where that is dull, `film` where water stands, `even` where the relief ends).
 */
export function polished(name, relief, { start = '', touch, paint = '', uniforms = {}, outdoors = null }) {
  const m = relieved(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), name, relief); m.userData.afar = new THREE.Color(.036, .035, .033);          // one colour is enough for its reflection in the river
  extend(m, `polished ${name}`, { uWet: shared.uWet, ...uniforms }, shader => {
    if (!outdoors) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uWet;${hashGLSL}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${Object.keys(uniforms).map(k => `uniform float ${k};`).join('')}`)
      .replace('#include <map_fragment>', `float hollow=1.-smoothstep(.25,.80,cut.b),proud=smoothstep(.66,.90,cut.b),powder=0.,film=0.;
        vec2 flat1=vec2(vHere.x+vHere.y*.62,vHere.z-vHere.y*.47);float cloud=vnoise(flat1*9.)*.6+vnoise(flat1.yx*23.+5.)*.4,seen=smoothstep(.0022,.0006,fwidth(flat1.x)+fwidth(flat1.y)),speck=mix(.5,vnoise(flat1*420.)*.55+vnoise(flat1.yx*230.+3.)*.45,seen);
        ${start}
        float worn=clamp(clamp(${touch},0.,1.)*(.55+.6*cloud),0.,1.)*proud;
        vec3 body=mix(vec3(.021,.0205,.0205),vec3(.040,.038,.036),cloud)*(.76+.48*speck);
        body=mix(body,vec3(.112,.102,.088)*(.85+.3*speck),worn*.62);body=mix(body,vec3(.052,.046,.037)*(.7+.6*cloud),hollow*.50);
        ${paint}
        diffuseColor.rgb=body*mix(.18,1.,smoothstep(.03,.36,cut.b));even=max(even,.28*worn);grit=(vec2(speck,vnoise(flat1.yx*390.+9.))-.5)*.05*seen*(1.-worn)*(1.-film);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.335+.13*(cloud-.5),.235,worn);roughnessFactor=mix(roughnessFactor,.82,max(hollow*.75,powder));roughnessFactor*=1.-.45*uWet;roughnessFactor+=.05*(speck-.5);roughnessFactor=mix(roughnessFactor,.11,film);');
  });
  return outdoors ? weathered(m, name, outdoors) : m;
}
