// Faces one can look at from a step away. Within speaking distance a villager's sculpted head gives way to a photographed one:
// a real skin with its pores and lines, eyes that are spheres behind lids, brows and lashes, and hair that is strands and not a
// cap (scripts/realism/build-heads.py, from MakeHuman's CC0 assets). They ride on the same head joint, take the same skin and
// hair colours, and do what the old face did: speak, smile, blink and look about. Further off, and on phones, the old head stays.
import * as THREE from 'three';
import table from '../assets/real/heads.json' with { type: 'json' };
import { extend, shared, hashGLSL, sunlit, windGLSL } from '../shared.js';
import { lend } from './troupe.js';

let data = null, skin = null, strands = null, cloth = null;
export function useHeads(assets) { data = assets.heads ?? null; skin = assets.headSkin ?? null; strands = assets.hairStrands ?? null; cloth = assets.fabricKnit && assets.fabricLinen && assets.fabricDenim ? { knit: assets.fabricKnit, linen: assets.fabricLinen, denim: assets.fabricDenim } : null; }
/** Scanned weaves for what people wear (scripts/realism/build-fabrics.py), or null where they were not loaded. */
export const fabrics = () => cloth;
export const headsReady = () => !!(data && skin && strands);
const f32 = (Type, at, n, scale) => { const from = new Type(data, at, n), out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = from[i] * scale; return out; };
function shape(r, paint) {
  const n = r.vertices, g = new THREE.InstancedBufferGeometry(), normal4 = new Int8Array(data, r.normal, n * 4), normal = new Float32Array(n * 3), tag = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) normal[i * 3 + k] = normal4[i * 4 + k] / 127; paint(tag, i, normal4[i * 4 + 3]); }
  g.setAttribute('position', new THREE.BufferAttribute(f32(Int16Array, r.position, n * 3, r.size / 32767), 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(f32(Uint16Array, r.uv, n * 2, 1 / 65535), 2)); g.setAttribute('paint', new THREE.BufferAttribute(tag, 4));
  g.setAttribute('joint4', new THREE.BufferAttribute(new Uint8Array(data, r.bone, n * 4), 4)); g.setAttribute('weight4', new THREE.BufferAttribute(new Uint8Array(data, r.weight, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, r.index, r.indices), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
}
/** Give the troupe its heads and its hair to wear. Returns their names: { heads: [...], hair: [...] }. */
export function lendHeads() {
  for (const [name, r] of Object.entries(table.heads)) {
    const g = shape(r, (tag, i, part) => { tag[i * 4] = part; tag[i * 4 + 1] = r.tone[0]; tag[i * 4 + 2] = r.tone[1]; tag[i * 4 + 3] = r.tone[2]; });
    r.moves.forEach((at, m) => { const from = new Int8Array(data, at, r.vertices * 4), out = new Float32Array(r.vertices * 3); for (let i = 0; i < r.vertices; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = from[i * 4 + k] / 127 * r.reach[m]; g.setAttribute(`move${m}`, new THREE.BufferAttribute(out, 3)); });
    lend(`head-${name}`, g);
  }
  for (const [name, r] of Object.entries(table.hair)) lend(`hairdo-${name}`, shape(r, (tag, i, hang) => { tag[i * 4] = hang / 127; }));
  return { heads: Object.keys(table.heads).map(n => `head-${n}`), hair: Object.keys(table.hair).map(n => `hairdo-${n}`) };
}
const WOMEN = new Set(['bun', 'tail', 'bob', 'long']);
/** Which head and which hair somebody has: by their age, and by how they wore their hair before. `hat`: whether something sits on it. */
export function headFor(p, wear, n) {
  const girl = WOMEN.has(wear[0]) || wear[1] === 'skirt', age = p.age < 13 ? 'child' : `${p.age < 38 ? 'young' : p.age < 62 ? 'mid' : 'old'}-${girl ? 'f' : 'm'}`, hat = !!wear[2];
  const hair = girl ? { bob: n % 2 ? 'bob02' : 'bob01', long: 'long01', tail: 'ponytail01', bun: p.age > 58 ? 'bob01' : hat ? 'ponytail01' : 'braid01' }[wear[0]] ?? 'bob02' : hat || p.age > 55 ? 'short04' : ['short02', 'short01', 'short04'][n % 3];
  return { head: `head-${age}`, hair2: `hairdo-${hair}` };
}

/** Skin, eyes, brows and lashes in one material: the first number of `paint` says which, the other three what the photographed skin's own colour is. */
export function headMaterial(crew) {
  const L = crew.looks, m = new THREE.MeshStandardMaterial({ roughness: .5, side: THREE.DoubleSide, alphaToCoverage: true }); m.name = 'head';
  const share = 'varying vec2 vHeadUv;varying float vPart;flat varying vec3 vSkin,vHair,vTone;flat varying vec4 vFace;';
  return extend(m, 'head', { uBones: crew.uBones, uHeadSkin: { value: skin }, uWet: shared.uWet }, shader => {
    crew.vertex(shader, `${share}attribute vec3 move0,move1,move2,move3,move4;`,
      `vec4 l0=texelFetch(uBones,ivec2(${L},row),0),lips=texelFetch(uBones,ivec2(${L + 6},row),0),gaze=texelFetch(uBones,ivec2(${L + 7},row),0);vSkin=texelFetch(uBones,ivec2(${L + 2},row),0).rgb;vHair=texelFetch(uBones,ivec2(${L + 3},row),0).rgb;vTone=paint.yzw;vPart=paint.x;vFace=vec4(lips.xy,gaze.w,texelFetch(uBones,ivec2(${L + 8},row),0).z);
       vHeadUv=uv+(paint.x>.5&&paint.x<1.5?vec2(gaze.x,gaze.y)*vec2(.0075,.006):vec2(0.));`,
      `formed+=move0*clamp(lips.x,0.,1.)*.8+move1*clamp(lips.y,0.,1.)+move2*clamp(lips.z,0.,1.)+move3*(1.-smoothstep(.1,.8,l0.a))+move4*clamp(lips.w,-.4,1.);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${share}uniform sampler2D uHeadSkin;uniform float uWet;varying vec3 vRest;${hashGLSL}`)
      .replace('#include <color_fragment>', `vec4 photo=texture2D(uHeadSkin,vHeadUv);float isEye=step(.5,vPart)*step(vPart,1.5),isFur=step(1.5,vPart),isSkin=1.-step(.5,vPart),soak=vFace.w;
        if(isFur>.5&&photo.a<.06)discard;
        vec3 base=photo.rgb;float shine=dot(photo.rgb,vec3(.3,.6,.1));
        // The photographed skin keeps its lights and darks; its colour becomes this person's.
        if(isSkin>.5){vec3 tone=mix(vSkin,dot(vSkin,vec3(.3,.6,.1))*vec3(1.12,.98,.90),.30);base=tone*clamp(photo.rgb/vTone,.25,1.9)*(.96+.08*vnoise(vRest.xy*900.+vRest.z*700.))*(1.-.06*soak);}
        // Under the strands the scalp is dark with the roots of the hair, down to the hairline: high on the brow, low at the nape.
        if(isSkin>.5){float line=mix(1.775,mix(1.868,1.915,smoothstep(.0,.07,vRest.z)),smoothstep(-.065,-.015,vRest.z)),roots=smoothstep(line-.014,line+.030,vRest.y+(vnoise(vRest.xz*210.)-.5)*.022)*(.62+.38*vnoise(vRest.xz*1300.+vRest.y*800.));base=mix(base,vHair*(.34+.5*vnoise(vRest.xz*1900.+vRest.y*900.)),roots*.92);}
        if(isFur>.5)base=vHair*.55;
        if(isEye>.5)base=photo.rgb*vec3(.86,.84,.82);
        diffuseColor.rgb=base;diffuseColor.a=isFur>.5?clamp(photo.a*1.25,0.,1.):1.;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=isEye>.5?.06:isFur>.5?.6:mix(.42+.2*vnoise(vRest.xy*140.+vRest.z*90.)-.12*smoothstep(.45,.75,shine),.24,max(soak,uWet*.6));')
      // Pores and lines are in the photograph: what is darker there lies deeper.
      .replace('#include <normal_fragment_maps>', `if(isSkin>.5){float relief=shine*.0022+vnoise(vRest.xy*1500.+vRest.z*1100.)*.00012;vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition),r1=cross(dp2,normal),r2=cross(normal,dp1);float det=dot(dp1,r1);normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2));}`)
      .replace('#include <opaque_fragment>', `if(isSkin>.5)outgoingLight+=diffuseColor.rgb*vec3(.34,.10,.05)*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,.02))*.18;
        ${sunlit('if(isSkin>.5){float turn=dot(normal,directionalLights[0].direction);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.60,.16,.07)*smoothstep(-.45,.08,turn)*smoothstep(.6,.0,turn)*.12*lit;}')}
        #include <opaque_fragment>`);
  });
}
/** Hair as strands: many thin sheets with a picture of hair on them, lit along the strand, moved by the wind where it hangs free. */
export function hairMaterial(crew) {
  const L = crew.looks, m = new THREE.MeshStandardMaterial({ roughness: .62, side: THREE.DoubleSide, alphaToCoverage: true }); m.name = 'hair';
  const share = 'varying vec2 vHeadUv;varying float vHang;flat varying vec3 vHair;flat varying float vSoak;';
  return extend(m, 'hairdo', { uBones: crew.uBones, uStrands: { value: strands }, uWet: shared.uWet, uTime: shared.uTime, uWind: shared.uWind }, shader => {
    crew.vertex(shader, share + windGLSL, `vHair=texelFetch(uBones,ivec2(${L + 3},row),0).rgb;vSoak=texelFetch(uBones,ivec2(${L + 8},row),0).z;vHeadUv=uv;vHang=paint.x;`,
      `{vec3 at=(bent*vec4(position,1.)).xyz,air=windAt(at.xz);float free=paint.x*paint.x,beat=sin(uTime*(1.7+length(air.xz))+at.x*3.1+at.z*2.3+position.y*5.);formed.xz+=air.xz*free*(.018+.016*beat)*(1.-.7*vSoak);formed.y+=free*length(air.xz)*.006*beat;}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${share}uniform sampler2D uStrands;uniform float uWet;varying vec3 vRest;${hashGLSL}`)
      .replace('#include <color_fragment>', `vec4 strand=texture2D(uStrands,vHeadUv,-.8);if(strand.a<.05)discard;float wet=max(vSoak,uWet*.7);diffuseColor.rgb=vHair*(.30+1.25*strand.r)*(1.-.35*wet);diffuseColor.a=clamp(strand.a*1.5,0.,1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.58,.30,wet);')
      .replace('#include <opaque_fragment>', `${sunlit(`vec3 dpx=dFdx(vViewPosition),dpy=dFdy(vViewPosition);vec2 dux=dFdx(vHeadUv),duy=dFdy(vHeadUv);vec3 along=normalize(dpx*duy.x-dpy*dux.x+1e-6),half_=normalize(directionalLights[0].direction+normalize(vViewPosition));float across=dot(along,half_),band=pow(max(0.,1.-across*across),38.);outgoingLight+=directionalLights[0].color*(vHair*.5+.05)*band*.22*lit*(.4+strand.r)*max(0.,dot(normal,directionalLights[0].direction)*.6+.4);`)}
        #include <opaque_fragment>`);
  });
}
