import * as THREE from 'three';
import table from './assets/real/creatures.json' with { type: 'json' };
import { shared, extend, hashGLSL } from './shared.js';

// The sculpted deer and visitor (scripts/realism/build-creatures.py): one mesh each, bent by a handful of joints.
let buffer = null; const shapes = {};
export function useCreatures(data) { buffer = data; }

function shape(name) {
  if (shapes[name]) return shapes[name];
  const r = table[name], g = new THREE.BufferGeometry(), position = new Float32Array(new Int16Array(buffer, r.position, r.vertices * 3)).map(v => v / 32767 * r.size);
  g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('rest', g.attributes.position);
  const normal = new Int8Array(buffer, r.normal, r.vertices * 4), n = new Float32Array(r.vertices * 3); for (let i = 0; i < r.vertices; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = normal[i * 4 + k] / 127;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(buffer, r.color, r.vertices * 4), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buffer, r.bone, r.vertices * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buffer, r.weight, r.vertices * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, r.index, r.indices), 1)); return shapes[name] = g;
}
/** A skinned copy with its joints as direct children of `parent`, unless `chain` names a parent joint for each. */
export function creature(name, material, chain = []) {
  const joints = table[name].joints, bones = joints.map(() => new THREE.Bone()), root = new THREE.Group();
  bones.forEach((bone, i) => { const up = chain[i] ?? -1; bone.position.fromArray(joints[i]); if (up >= 0) { bone.position.sub(new THREE.Vector3().fromArray(joints[up])); bones[up].add(bone); } else root.add(bone); });
  root.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(shape(name), material); root.add(mesh); mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = name;
  return { root, mesh, bones, rest: joints.map(j => new THREE.Vector3().fromArray(j)) };
}
const carry = shader => { shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute vec4 paint;varying vec3 vRest;varying vec4 vPaint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;vPaint=paint;'); };

/** Sika deer in their spring coat: chestnut with rows of pale spots, white throat, belly and rump. */
export function deerCoat() {
  const material = new THREE.MeshStandardMaterial({ roughness: .92 });
  return extend(material, 'deer', { uWet: shared.uWet }, shader => {
    carry(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;varying vec4 vPaint;uniform float uWet;${hashGLSL}
      float near3(vec3 p,vec3 c,float r){return 1.-smoothstep(r*.55,r,length(p-c));}`)
      .replace('#include <color_fragment>', `
        vec3 q=vRest;float side=abs(q.x),hair=vnoise(vec2(q.z*34.+q.y*60.,q.y*90.-q.z*150.+side*80.))*.6+vnoise(vec2(q.z*90.,q.y*240.+side*150.))*.4,patchy=vnoise(q.zy*9.+q.x*4.);
        vec3 coat=mix(vec3(.180,.098,.050),vec3(.300,.182,.098),smoothstep(.60,1.02,q.y)*.55+patchy*.45);
        float onBody=smoothstep(-.60,-.50,q.z)*(1.-smoothstep(.40,.58,q.z))*smoothstep(.66,.74,q.y);
        coat=mix(coat,vec3(.070,.036,.020),smoothstep(.040,.008,side)*smoothstep(.96,1.0,q.y)*(1.-smoothstep(1.2,1.4,q.y)));   // dark line along the spine
        // Spots run in loose rows that follow the back.
        vec2 s=vec2(q.z*11.5+.35*sin(q.y*21.),(q.y-.07*cos(q.z*3.5))*13.5);vec2 id=floor(s);vec2 o=fract(s)-.5-(hash22(id+3.)-.5)*.55;float spot=smoothstep(.27,.17,length(o*vec2(.85,1.1)))*step(.24,hash21(id+9.))*onBody*smoothstep(.045,.085,side)*smoothstep(1.06,1.0,q.y);
        coat=mix(coat,vec3(.72,.62,.48),spot*.85);
        float belly=smoothstep(.735,.655,q.y+.05*patchy)*smoothstep(-.42,-.30,q.z)*(1.-smoothstep(.20,.34,q.z))*(1.-smoothstep(.10,.15,side));
        float inner=smoothstep(.095,.070,side)*smoothstep(.62,.5,q.y)*smoothstep(.36,.42,q.y),throat=smoothstep(.0,.05,(q.z-.47)-(q.y-1.)*.53)*(1.-smoothstep(1.33,1.38,q.y))*smoothstep(1.02,1.2,q.y);
        coat=mix(coat,vec3(.66,.58,.47),clamp(belly+inner*.5+throat*.75,0.,1.));
        float rump=smoothstep(-.505,-.545,q.z)*smoothstep(.72,.80,q.y)*(1.-smoothstep(.98,1.02,q.y));coat=mix(coat,vec3(.80,.76,.68),rump*.95);
        coat=mix(coat,vec3(.115,.072,.045),smoothstep(.34,.12,q.y)*.45);coat=mix(coat,vec3(.030,.024,.020),smoothstep(.062,.045,q.y));    // darker shins, black hooves
        // Face: pale muzzle and eye ring, black nose and eye, grey-pink inside the ears.
        coat=mix(coat,vec3(.13,.072,.042),near3(q,vec3(0.,1.44,.80),.075)*.55);coat=mix(coat,vec3(.60,.52,.42),smoothstep(.862,.885,q.z)*.8*step(1.2,q.y));
        coat=mix(coat,vec3(.55,.45,.34),near3(vec3(side,q.yz),vec3(.052,1.442,.785),.036)*.75);
        float eye=near3(vec3(side,q.yz),vec3(.060,1.446,.785),.0215),nose=smoothstep(.930,.938,q.z)*step(1.34,q.y);coat=mix(coat,vec3(.012,.008,.007),max(eye*1.0,nose));
        float ear=smoothstep(1.475,1.50,q.y)*step(q.z,.72)*step(.055,side);coat=mix(coat,mix(vec3(.42,.27,.21),vec3(.10,.055,.035),smoothstep(.17,.215,side)),ear*smoothstep(.655,.672,q.z)*.9);
        coat*=mix(.72+.55*hair,1.,max(eye,nose));diffuseColor.rgb=coat*(1.-.35*uWet);float wetEye=max(eye,nose*.6);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.55,uWet),.12,wetEye);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(vec3(vnoise(vRest.zy*vec2(70.,190.)),vnoise(vRest.zy*vec2(66.,170.)+7.),.5)-.5)*.34*(1.-wetEye));')
      .replace('#include <opaque_fragment>', 'float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=diffuseColor.rgb*reflectedLight.indirectDiffuse*rim*1.1;\n#include <opaque_fragment>');
  });
}

/** Skin, knitwear, denim and hair in one material; the paint's fourth channel says which is which. */
export function personMaterial(shirt) {
  const material = new THREE.MeshStandardMaterial({ roughness: .9 }), tint = shirt ? new THREE.Color(shirt) : new THREE.Color('#c4baa8');
  return extend(material, 'person', { uShirt: { value: tint }, uWet: shared.uWet }, shader => {
    carry(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;varying vec4 vPaint;uniform vec3 uShirt;uniform float uWet;${hashGLSL}`)
      .replace('#include <color_fragment>', `
        float kind=vPaint.a*255.;float isSkin=step(30.,kind)*step(kind,60.),isKnit=step(70.,kind)*step(kind,110.),isDenim=step(120.,kind)*step(kind,160.),isHair=step(180.,kind);
        vec3 base=pow(vPaint.rgb,vec3(2.2));float torso=isKnit*step(.5,vRest.y);
        float around=atan(vRest.x,vRest.z+.001);vec2 knit=vec2((abs(vRest.x)>.19?vRest.z*1.0+vRest.x*.4:vRest.x)*150.,vRest.y*120.);
        float stitch=abs(sin(knit.x+sin(knit.y*1.0)*.9))*.6+abs(sin(knit.y))*.4;
        if(torso>.5)base=uShirt*(.62+.5*stitch)*(.9+.2*vnoise(vRest.xy*14.));
        float fine=fwidth(vRest.y)+fwidth(vRest.x),twill=mix(.5,sin((vRest.x+vRest.y+vRest.z*.6)*820.)*.5+.5,smoothstep(.0045,.0015,fine));stitch=mix(.6,stitch,smoothstep(.016,.006,fine));
        if(isDenim>.5)base=mix(base,base*1.9+.02,.5*smoothstep(.35,.8,vnoise(vRest.xy*vec2(13.,5.)+vRest.z*8.))+.25*smoothstep(.06,.02,abs(vRest.y-.59)))*(.75+.4*twill);
        float strand=vnoise(vec2(around*46.,vRest.y*9.))*.6+vnoise(vec2(around*120.,vRest.y*16.))*.4;if(isHair>.5)base*=.55+1.1*strand;
        if(isSkin>.5){base*=.93+.12*vnoise(vRest.xy*160.);
          // The mouth is drawn here, because the skin mesh is too coarse to hold a clean lip line.
          vec2 mouth=vec2(abs(vRest.x),vRest.y-1.7802);float front=step(.07,vRest.z)*step(1.7,vRest.y),line=mouth.y-mouth.x*mouth.x*7.;
          base*=mix(vec3(1.),vec3(.88,.56,.56),front*.8*smoothstep(1.25,.75,length((mouth-vec2(0.,-.0006))/vec2(.0215,.0090))));
          base*=1.-.55*front*smoothstep(.0020,.0004,abs(line))*smoothstep(.0245,.0170,mouth.x);}
        diffuseColor.rgb=base*(1.-.3*uWet*(1.-isSkin));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=isSkin>.5?.52:isHair>.5?.46:.93;')
      .replace('#include <normal_fragment_maps>', `if(torso>.5)normal=normalize(normal+vec3(cos(knit.x+sin(knit.y)*.9),cos(knit.y),0.)*.16*smoothstep(.02,.004,fwidth(vRest.y)));
        if(isHair>.5)normal=normalize(normal+(vec3(strand,vnoise(vec2(around*90.,vRest.y*12.)),.5)-.5)*.7);`)
      // Light passes a little way through skin before it leaves again.
      .replace('#include <opaque_fragment>', 'if(isSkin>.5)outgoingLight+=diffuseColor.rgb*vec3(.34,.10,.05)*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,.02))*.35;\n#include <opaque_fragment>');
  });
}
