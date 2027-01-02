// Many bodies, few draw calls. Every creature owns one row of a float texture (its joints as 3×4 matrices, then its colours);
// each body part is one instanced mesh that looks its joints up there, so a pose costs the graphics card nothing extra.
import * as THREE from 'three';
import table from '../assets/real/village.json' with { type: 'json' };
import first from '../assets/real/creatures.json' with { type: 'json' };
import { extend } from '../shared.js';
import { sewApron } from './apron.js';
import { sewBathCloth, hangsOn } from './bathcloth.js';
import { humanize } from './anatomy.js';

let mine = null, theirs = null; const shapes = {}, CLAD = /^(person|skirt|coat|apron|hair)/;
export function useBodies(village, creatures) { mine = village; theirs = creatures; }
/** A shape made elsewhere (heads.js), for the troupe to wear under `name`. */
export function lend(name, geometry) { shapes[name] = geometry; }
export const joints = name => (table[name] ?? first[name]).joints;
export function body(name) {
  if (shapes[name]) return shapes[name]; if (name === 'apron') return shapes[name] = sewApron(); if (name === 'dhoti' || name === 'wrap') return shapes[name] = sewBathCloth(name, trunk()); const r = table[name] ?? first[name], buffer = table[name] ? mine : theirs, g = new THREE.InstancedBufferGeometry(), position = new Float32Array(new Int16Array(buffer, r.position, r.vertices * 3)).map(v => v / 32767 * r.size), normal = new Int8Array(buffer, r.normal, r.vertices * 4), n = new Float32Array(r.vertices * 3);
  for (let i = 0; i < r.vertices; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = normal[i * 4 + k] / 127;
  let part = { position, normal: n, paint: new Uint8Array(buffer, r.color, r.vertices * 4), bone: new Uint8Array(buffer, r.bone, r.vertices * 4), weight: new Uint8Array(buffer, r.weight, r.vertices * 4), index: new Uint16Array(buffer, r.index, r.indices) }; if (CLAD.test(name)) part = humanize(name, part);
  g.setAttribute('position', new THREE.BufferAttribute(part.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(part.normal, 3)); g.setAttribute('paint', new THREE.BufferAttribute(part.paint, 4, true)); g.setAttribute('joint4', new THREE.BufferAttribute(part.bone, 4)); g.setAttribute('weight4', new THREE.BufferAttribute(part.weight, 4, true)); g.setIndex(new THREE.BufferAttribute(part.index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return shapes[name] = g;
}
const trunk = () => { const { position, joint4, weight4 } = body('person-mid').attributes; return hangsOn(position, joint4, weight4); };
/** `count` joints each, `extra` further texels of looks per creature. */
export function troupe(count, capacity, extra = 6) {
  const width = count * 3 + extra, data = new Float32Array(width * capacity * 4), map = new THREE.DataTexture(data, width, capacity, THREE.RGBAFormat, THREE.FloatType); map.minFilter = map.magFilter = THREE.NearestFilter; map.needsUpdate = true;
  const uBones = { value: map }, group = new THREE.Group(), bodies = {}, head = `attribute vec4 paint,joint4,weight4;attribute float who;uniform highp sampler2D uBones;
    mat4 jointAt(float j,int row){int x=int(j+.5)*3;vec4 a=texelFetch(uBones,ivec2(x,row),0),b=texelFetch(uBones,ivec2(x+1,row),0),c=texelFetch(uBones,ivec2(x+2,row),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}`,
    bend = 'int row=int(who+.5);mat4 bent=jointAt(joint4.x,row)*weight4.x;if(weight4.y>0.)bent+=jointAt(joint4.y,row)*weight4.y;if(weight4.z>0.)bent+=jointAt(joint4.z,row)*weight4.z;if(weight4.w>0.)bent+=jointAt(joint4.w,row)*weight4.w;';
  const vertex = (shader, more = '', then = '', mould = '') => { shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${head}varying vec3 vRest;varying vec4 vPaint;${more}`).replace('#include <begin_vertex>', `${then}vec3 formed=position;${mould}vec3 transformed=(bent*vec4(formed,1.)).xyz;vRest=position;vPaint=paint;`); shader.vertexShader = shader.vertexShader.includes('#include <beginnormal_vertex>') ? shader.vertexShader.replace('#include <beginnormal_vertex>', `${bend}vec3 objectNormal=normalize(mat3(bent)*normal);`) : shader.vertexShader; };
  const depth = extend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'troupe-depth', { uBones }, shader => { shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${head}`).replace('#include <begin_vertex>', `${bend}vec3 transformed=(bent*vec4(position,1.)).xyz;`); });
  return { group, data, width, capacity, uBones, vertex, looks: count * 3,
    /** One body part: which mesh, in which material; `max` copies at once. */
    wear(name, material, { max = capacity, shadow = true, as = name } = {}) { const shape = body(name), g = new THREE.InstancedBufferGeometry(); for (const key in shape.attributes) g.setAttribute(key, shape.attributes[key]); g.setIndex(shape.index); g.boundingSphere = shape.boundingSphere; const who = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('who', who); g.instanceCount = 0; const mesh = new THREE.Mesh(g, material); mesh.name = as; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.customDepthMaterial = depth; mesh.visible = false; group.add(mesh); return bodies[as] = { mesh, who, g, max, n: 0 }; },
    begin() { for (const key in bodies) bodies[key].n = 0; },
    show(as, row) { const b = bodies[as]; if (b && b.n < b.max) b.who.array[b.n++] = row; },
    end() { for (const key in bodies) { const b = bodies[key]; b.g.instanceCount = b.n; b.mesh.visible = b.n > 0; if (b.n) { b.who.clearUpdateRanges(); b.who.addUpdateRange(0, b.n); b.who.needsUpdate = true; } } map.needsUpdate = true; },
    look(row, i, color, w = 0) { const o = (row * width + count * 3 + i) * 4; data[o] = color.r; data[o + 1] = color.g; data[o + 2] = color.b; data[o + 3] = w; } };
}
const q = new THREE.Quaternion(), S = new THREE.Matrix4(), M = new THREE.Matrix4(), B = new THREE.Matrix4();
/** Write joint `j` of `row`: rest point goes to `at`, turned by `turn` and stretched, then the whole body is placed by `root`. */
export function setJoint(t, row, j, root, at, turn, rest, sx = 1, sy = 1, sz = 1) { S.makeRotationFromQuaternion(turn); const e = S.elements; for (let i = 0; i < 3; i++) { e[i] *= sx; e[4 + i] *= sy; e[8 + i] *= sz; } B.makeTranslation(-rest.x, -rest.y, -rest.z); S.multiply(B); S.elements[12] += at.x; S.elements[13] += at.y; S.elements[14] += at.z; M.multiplyMatrices(root, S); const m = M.elements, o = (row * t.width + j * 3) * 4, d = t.data; for (let r = 0; r < 3; r++) { d[o + r * 4] = m[r]; d[o + r * 4 + 1] = m[4 + r]; d[o + r * 4 + 2] = m[8 + r]; d[o + r * 4 + 3] = m[12 + r]; } }
export function jointMatrix(t, row, j, out) { const o = (row * t.width + j * 3) * 4, d = t.data; return out.set(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], d[o + 11], 0, 0, 0, 1); }
