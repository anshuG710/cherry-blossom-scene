// Draws every bird in the valley in one go. The table holds each kind's points in three postures (shape.js); the shader
// mixes them and turns the joints: wings that beat from the shoulder and bend at the wrist, a head, a bill, a fan of a tail, legs.
import * as THREE from 'three';
import { extend } from '../shared.js';
import { build } from '../performance.js';
import { kinds, NAMES } from './kinds.js';
import { net, mould, POSES, DETAIL } from './shape.js';

const JOINTS = ['shoulder', 'wrist', 'tail', 'neck', 'head', 'jaw', 'hip', 'ankle'], ROWS = POSES.length * 2;
let made = null;
function moulds() {
  if (made) return made; const d = build.lite ? DETAIL.lite : DETAIL.full, points = net(d), width = points.count, high = NAMES.length * (ROWS + 1), data = new Float32Array(width * high * 4);
  NAMES.forEach((name, i) => POSES.forEach((pose, k) => {
    const m = mould(kinds[name], pose, d, points), s = kinds[name].scale, row = (i * (ROWS + 1) + k * 2) * width * 4; for (let j = 0; j < m.at.length; j++) data[row + j] = m.at[j] * s; data.set(m.normal, row + width * 4);
    JOINTS.forEach((joint, j) => { const q = m.joints[joint], at = ((i * (ROWS + 1) + ROWS) * width + k * JOINTS.length + j) * 4; for (let c = 0; c < 3; c++) data[at + c] = q[c] * s; data[at + 3] = q[3] ?? 0; });
  }));
  const map = new THREE.DataTexture(data, width, high, THREE.RGBAFormat, THREE.FloatType); map.minFilter = map.magFilter = THREE.NearestFilter; map.needsUpdate = true; return made = { points, map, triangles: points.index.length / 3 };
}
const rigGLSL = `
attribute vec4 part,bird,beat,gaze,gait;attribute float point;uniform highp sampler2D uMoulds;
vec4 grab(int x,int y){return texelFetch(uMoulds,ivec2(x,y),0);}
vec3 tiltBy(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 turnBy(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);}
vec3 rollBy(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z);}
void rig(out vec3 p,out vec3 n){
 int kind=int(bird.x+.5),id=int(point+.5),row=kind*${ROWS + 1},joints=row+${ROWS},what=int(part.x+.5);
 float fly=bird.y,feed=bird.z*(1.-fly),sit=1.-fly-feed,side=part.y,t=part.z,w=0.;bool wing=what==1||what==2;p=n=vec3(0.);
 #define JOINT(k) (grab(k,joints)*sit+grab(k+8,joints)*fly+grab(k+16,joints)*feed)
 vec4 P0=grab(id,row),P1=grab(id,row+2),P2=grab(id,row+4);vec3 N1=grab(id,row+3).xyz;
 float open=max(fly,gait.w);
 if(wing&&open>0.){                                   // the open wing beats; the closed one only lies there
  vec3 shoulder=grab(8,joints).xyz*vec3(side,1.,1.),wrist=grab(9,joints).xyz*vec3(side,1.,1.);float out1=abs(P1.x)-abs(wrist.x),arm=max(.001,abs(wrist.x-shoulder.x)),k=smoothstep(-.30,.22,out1/arm),along=clamp((abs(P1.x)-abs(shoulder.x))/arm,0.,3.);
  vec3 q=P1.xyz;q=turnBy(q-wrist,side*beat.z*1.15*k)+wrist;N1=turnBy(N1,side*beat.z*1.15*k);
  float hand=side*beat.y*k;q=rollBy(q-wrist,hand)+wrist;N1=rollBy(N1,hand);
  float twist=-beat.y*.28*min(1.,along);q=tiltBy(q-shoulder,twist)+shoulder;N1=tiltBy(N1,twist);
  q=turnBy(q-shoulder,side*beat.z*-.42)+shoulder;q=rollBy(q-shoulder,side*beat.x)+shoulder;N1=rollBy(N1,side*beat.x);
  float lean=JOINT(2).w-grab(10,joints).w;P1.xyz=tiltBy(q-shoulder,-lean)+JOINT(0).xyz*vec3(side,1.,1.);N1=tiltBy(N1,-lean);    // carried by the body, however that stands
  float shut=1.-open,rest=max(1e-4,sit+feed);fly=open;sit*=shut/rest;feed*=shut/rest;}
 p=P0.xyz*sit+P1.xyz*fly+P2.xyz*feed;w=P0.w*sit+P1.w*fly+P2.w*feed;n=normalize(grab(id,row+1).xyz*sit+N1*fly+grab(id,row+5).xyz*feed+vec3(0.,1e-5,0.));
 if(what==0)p+=n*w*bird.w*(1.-.45*part.w);else if(wing)p.xy*=1.+bird.w*.55*(1.-fly);if(wing){fly=bird.y;feed=bird.z*(1.-fly);sit=1.-fly-feed;}
 if(what==3){vec4 root=JOINT(2);vec3 up=vec3(0.,cos(root.w),-sin(root.w));float a=side*t*beat.w*.62,c=cos(a),s=sin(a);vec3 q=p-root.xyz;q=q*c+cross(up,q)*s*-1.+up*dot(up,q)*(1.-c);q=tiltBy(q,gaze.w);p=q+root.xyz;n=tiltBy(n,gaze.w);}
 if(part.w>0.&&!wing&&what!=5){vec4 head=JOINT(4),jaw=JOINT(5);
  if(what==4&&side<0.)p+=vec3(0.,-cos(jaw.w),sin(jaw.w))*w*tan(gaze.z*.75);
  float k=part.w*part.w*part.w;p=tiltBy(p-head.xyz,-gaze.y*k)+head.xyz;n=tiltBy(n,-gaze.y*k);p=turnBy(p-head.xyz,gaze.x*k)+head.xyz;n=turnBy(n,gaze.x*k);}
 vec3 hip=JOINT(6).xyz;
 if(what!=5){hip.x=0.;p=tiltBy(p-hip,gait.x)+hip;n=tiltBy(n,gait.x);}
 else if(gait.z>.001){hip.x*=side;vec3 ankle=JOINT(7).xyz*vec3(side,1.,1.);float a=gait.y+side*1.5708,lift=max(0.,cos(a))*gait.z*1.5,k=smoothstep(.92,1.08,t);p=mix(p,tiltBy(p-ankle,lift)+ankle,k);p=tiltBy(p-hip,-sin(a)*gait.z*.62-lift*.30)+hip;}
}`;
/** `map`: the painted plumage. */
export function birdMaterials(map) {
  const { map: table } = moulds(), uniforms = { uMoulds: { value: table }, uPlumage: { value: map } }, material = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }); material.userData.bare = true;
  extend(material, 'birds', uniforms, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${rigGLSL}varying vec2 vPlume;flat varying vec2 vCell;flat varying float vKind;varying float vPart;`)
      .replace('#include <beginnormal_vertex>', 'vec3 rigged,objectNormal;rig(rigged,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=rigged;vKind=bird.x;vCell=vec2(mod(bird.x+.01,4.),(bird.x+.01)/4.);vCell=floor(vCell);vPlume=uv;vPart=part.x;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPlume;flat varying vec2 vCell;flat varying float vKind;varying float vPart;uniform sampler2D uPlumage;float vane,gloss;
      vec3 plume(vec2 at){return texture2D(uPlumage,(vCell+clamp(at,.004,.996))*.25).rgb;}`)
      .replace('#include <color_fragment>', `{vec3 c=plume(vPlume);vane=step(.5,vPart)*step(vPart,3.5);if(vane>.5&&!gl_FrontFacing){vec3 low=plume(vec2(.565,.94));c=low*(.62+.42*c/(dot(c,vec3(.333))+.22));}diffuseColor.rgb=c;
        gloss=vPart>5.5?1.:vPart>3.5&&vPart<4.5?.45:0.;}`)
      .replace('#include <roughnessmap_fragment>', 'float shine=vKind>1.5&&vKind<2.5||vKind>5.5&&vKind<6.5||vKind>7.5&&vKind<8.5?1.:0.;float roughnessFactor=mix(mix(.86,.46,shine),.07,gloss);')
      .replace('#include <normal_fragment_maps>', 'if(vane>.5&&vPart>1.5)normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))*-1.);if(dot(normal,normalize(vViewPosition))<0.&&vane>.5)normal=-normal;')
      .replace('#include <opaque_fragment>', `{float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);outgoingLight+=(diffuseColor.rgb*pow(edge,3.)*.8+shine*vec3(.10,.16,.42)*pow(edge,2.)*(.35+vKind*.03))*reflectedLight.indirectDiffuse;}\n#include <opaque_fragment>`);
    // Light comes through a spread wing and lies soft on down.
    if (!build.lite) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      'float facing=dot(geometryNormal,directLight.direction);reflectedLight.directDiffuse+=(directLight.color*(max(0.,(facing+.22)/1.22)*.86)+directLight.color*vane*max(0.,-facing)*vec3(.66,.63,.58))*BRDF_Lambert(material.diffuseColor);'));
  });
  const depth = extend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), 'birds-depth', { uMoulds: uniforms.uMoulds }, shader => { shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${rigGLSL}`).replace('#include <begin_vertex>', 'vec3 transformed,turned;rig(transformed,turned);'); });
  return { material, depth };
}
/** Room for `max` birds. `put` writes one of them; the first `n` are drawn. */
export function aviary(max, map) {
  const { points, triangles } = moulds(), g = new THREE.BufferGeometry(), { material, depth } = birdMaterials(map), slots = {};
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.count * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(points.count * 3).fill(.577), 3)); g.setAttribute('uv', new THREE.BufferAttribute(points.uv, 2)); g.setAttribute('part', new THREE.BufferAttribute(points.part, 4)); g.setAttribute('point', new THREE.BufferAttribute(Float32Array.from({ length: points.count }, (_, i) => i), 1)); g.setIndex(new THREE.BufferAttribute(points.index, 1));
  for (const name of ['bird', 'beat', 'gaze', 'gait']) { slots[name] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, slots[name]); }
  const mesh = new THREE.InstancedMesh(g, material, max); mesh.name = 'birds'; mesh.customDepthMaterial = depth; mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.raycast = () => {};
  const body = new THREE.Object3D(); body.rotation.order = 'YXZ';
  return { mesh, triangles,
    /** `b`: a bird from life.js – where its body is, how it is turned, and what each joint does. */
    put(i, b) {
      body.position.set(b.x, b.y, b.z); body.rotation.set(-(b.pitch ?? 0), b.yaw, -(b.roll ?? 0)); body.scale.setScalar(b.size ?? 1); body.updateMatrix(); mesh.setMatrixAt(i, body.matrix);
      slots.bird.setXYZW(i, b.kind.i, b.fly, b.feed, b.fluff); slots.beat.setXYZW(i, b.flap, b.hand, b.sweep, b.fan); slots.gaze.setXYZW(i, b.look, b.nod, b.bill, b.wag); slots.gait.setXYZW(i, b.tip, b.step, b.stride, b.open);
    },
    show(n) { mesh.count = n; mesh.visible = n > 0; if (!n) return; mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true; for (const name in slots) { slots[name].clearUpdateRanges(); slots[name].addUpdateRange(0, n * 4); slots[name].needsUpdate = true; } } };
}
