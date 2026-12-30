import * as THREE from 'three';
import table from './assets/real/creatures.json' with { type: 'json' };
import { shared, extend, hashGLSL } from './shared.js';
import { sewBathCloth, hangsOn, bathed, slimmer } from './village/bathcloth.js';
import { MOULD, MOUTH, EYES } from './face.js';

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
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, r.index, r.indices), 1)); if (name === 'person') loosen(g, r.joints); else if (name === 'deer') supple(g, r.joints.length); return shapes[name] = g;
}
/** Skin slides over a haunch, it does not fold at a line: how much each spot follows trunk, neck and thighs is spread over a hand's breadth. The thin lower legs keep their joints. */
function supple(g, joints, rounds = 14) {
  const { position: p, skinIndex, skinWeight } = g.attributes, index = skinIndex.array, weight = skinWeight.array, n = p.count, same = new Map(), of = new Uint32Array(n), beside = [];
  for (let i = 0; i < n; i++) { const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; if (!same.has(key)) same.set(key, i); of[i] = same.get(key); }
  const t = g.index.array; for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { const a = of[t[i + k]], b = of[t[i + (k + 1) % 3]]; if (a !== b) { (beside[a] ??= new Set()).add(b); (beside[b] ??= new Set()).add(a); } }
  let now = new Float32Array(n * joints), next = new Float32Array(n * joints); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) now[i * joints + index[i * 4 + k]] += weight[i * 4 + k] / 255;
  const LOW = 7, HIGH = 10, held = Array.from({ length: n }, (_, i) => { let low = 0; for (let j = LOW; j <= HIGH; j++) low += now[i * joints + j]; return of[i] !== i || low > .02 || !beside[i]; });
  for (let round = 0; round < rounds; round++) { for (let i = 0; i < n; i++) { const own = i * joints; if (held[i]) { for (let j = 0; j < joints; j++) next[own + j] = now[own + j]; continue; } for (let j = 0; j < joints; j++) { let sum = 0; for (const b of beside[i]) sum += now[b * joints + j]; next[own + j] = now[own + j] * .4 + sum / beside[i].size * .6; } } [now, next] = [next, now]; }
  const bones = skinIndex.array = index.slice(), share = skinWeight.array = weight.slice();
  for (let i = 0; i < n; i++) { const own = of[i] * joints, best = Array.from({ length: joints }, (_, j) => j).sort((a, b) => now[own + b] - now[own + a]).slice(0, 4), all = best.reduce((sum, j) => sum + now[own + j], 0); let rest = 255; best.forEach((j, k) => { bones[i * 4 + k] = j; rest -= share[i * 4 + k] = Math.floor(now[own + j] / all * 255); }); share[i * 4] += rest; }
}
/** The arms were sculpted hanging down by the hips, so the insides of the sleeves hold on to them. Down there a sleeve belongs to its arm and the sweater to the trunk.
 *  And the cuffs, cut off wide, are gathered round the wrists. */
function loosen(g, joints) {
  const { position: p, paint, skinIndex, skinWeight } = g.attributes, index = skinIndex.array = skinIndex.array.slice(), weight = skinWeight.array = skinWeight.array.slice(), ARM = 10;
  for (let i = 0; i < p.count; i++) {
    if (Math.round(paint.getW(i) * 255) !== 90) continue; const x = p.getX(i), y = p.getY(i);
    if (Math.abs(x) > .2 && y < 1.04) { const [wx, wy, wz] = joints[x < 0 ? 14 : 15], [ex, ey, ez] = joints[x < 0 ? 12 : 13], t = (y - wy) / (ey - wy), ax = wx + (ex - wx) * t, az = wz + (ez - wz) * t, snug = 1 - .38 * THREE.MathUtils.smoothstep(1.036 - y, .004, .046); p.setX(i, ax + (x - ax) * snug); p.setZ(i, az + (p.getZ(i) - az) * snug); }
    const at = [0, 1, 2, 3].map(k => i * 4 + k); let arm = 0, all = 0; for (const k of at) { all += weight[k]; if (index[k] >= ARM) arm += weight[k]; }
    if (!arm || arm === all) continue; const s = p.getX(i) < 0 ? 0 : 1, high = joints[10 + s][1], low = joints[12 + s][1], down = THREE.MathUtils.smoothstep((high - p.getY(i)) / (high - low), .30, .62), sleeve = arm > all / 2; let sum = 0;
    for (const k of at) { if (index[k] >= ARM !== sleeve) weight[k] *= 1 - down; sum += weight[k]; } let rest = 255; for (const k of at) rest -= weight[k] = Math.floor(weight[k] / sum * 255); weight[at.reduce((a, b) => weight[b] > weight[a] ? b : a)] += rest;
  }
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

/** Skin, knitwear, denim and hair in one material; the paint's fourth channel says which is which. `userData.face` moves the face (face.js): jaw, smile, round lips and brows; where the eyes look, cheeks and narrowed eyes; how far the eyes are open, the brows aslant, and whether the lips stay shut whatever the jaw does. */
export function personMaterial(shirt) {
  const material = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), tint = shirt ? new THREE.Color(shirt) : new THREE.Color('#c4baa8'), soak = material.userData.soak = { value: 0 }, face = material.userData.face = { lips: { value: new THREE.Vector4() }, gaze: { value: new THREE.Vector4() }, eyes: { value: new THREE.Vector3() } };
  // For the river: how far the cloth is wound round, how much of the clothes is off, and bare feet (listener.js, `wear`).
  const dress = material.userData.dress = { uBath: { value: new THREE.Vector3() }, uCloth: { value: new THREE.Color('#a4552f') } };
  return extend(material, 'person', { uShirt: { value: tint }, uWet: shared.uWet, uSoak: soak, vLips: face.lips, vGaze: face.gaze, uEyes: face.eyes, ...dress }, shader => {
    carry(shader); const FACE = 'uniform vec4 vLips,vGaze;uniform vec3 uEyes;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${FACE}uniform vec3 uBath;varying float vArm;${slimmer}`).replace('vRest=rest;vPaint=paint;', `vRest=rest;vPaint=paint;vArm=0.;{vec3 formed=transformed;vec2 vSeated=vec2(0.,uEyes.y);${MOULD}transformed=formed;}
      #ifdef USE_SKINNING
      vArm=dot(skinWeight,step(vec4(9.5),skinIndex)*step(skinIndex,vec4(15.5)));
      if(uBath.x+uBath.z>0.){float sort=paint.a*255.,denim=step(118.,sort)*step(sort,160.),knit=step(70.,sort)*step(sort,100.)*step(.2,rest.y),trunk=1.-step(.3,vArm);
       transformed-=normal*(denim*(.018*uBath.x*smoothstep(.42,.6,rest.y)+.022*uBath.y*smoothstep(1.0,.5,rest.y))+knit*(.013*uBath.x*trunk+.010*uBath.y));if(knit>.5)transformed=slimmer(transformed,rest,vArm,uBath.y,.3);
       if(uBath.z>.5&&rest.y<.2){if(sort<30.)transformed.xz-=normal.xz*.016;else if(sort>69.&&sort<101.)transformed-=normal*.006;}}
      #endif
      `);
    // Folds at the shoulder are smaller than a speck of the shadow map: look a little further out, or they draw slits of shade on the wool.
    shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('directionalLightShadows[ i ].shadowNormalBias', '.13'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;varying vec4 vPaint;${FACE}uniform vec3 uShirt,uBath,uCloth;uniform float uWet;uniform float uSoak;varying float vArm;${hashGLSL}${bathed}
      // Hand-knitted: columns of small Vs, three plaited cables down the front and the back, ribs at the neck, the wrists and the hem. How far the wool stands out, in millimetres.
      float wool(vec3 p,out float fine){
       float x=abs(p.x),sleeve=step(.188,x),up=step(1.215,p.y);
       vec2 bone=mix(vec2(mix(.275,.262,(p.y-.925)/.29),mix(.038,-.018,(p.y-.925)/.29)),vec2(mix(.262,.185,(p.y-1.215)/.33),mix(-.018,-.01,(p.y-1.215)/.33)),up);
       float turn=sleeve>.5?atan(x-bone.x,p.z-bone.y)*6.:atan(p.x,p.z+.004)*16.;fine=max(fwidth(p.x)+fwidth(p.z),fwidth(p.y));
       vec2 q=vec2(fract(turn)-.5,p.y*118.);float leg=abs(q.x),loop=fract(q.y+leg*1.25);
       float h=(sin(loop*3.1416)*.55+.45)*smoothstep(.5,.36,leg)*smoothstep(.0,.10,leg)*1.5;
       float rib=max(max(step(1.555,p.y),sleeve*step(p.y,.985)),(1.-sleeve)*step(p.y,1.075));h=mix(h,(.5+.5*cos(turn*3.1416))*2.6+h*.35,rib);
       if(sleeve<.5){float c=(abs(turn)>25.13?50.27-abs(turn):abs(turn));c=(c<3.8?turn-(abs(turn)>25.13?sign(turn)*50.27:0.):c-7.6)/2.1;float ph=p.y*92.;
        float a=.42*cos(ph),front=sin(ph),one=smoothstep(.62,.0,abs(c-a))*(.70+.30*front),two=smoothstep(.62,.0,abs(c+a))*(.70-.30*front),edge=smoothstep(1.35,1.05,abs(c))*(1.-rib);
        h=mix(h,max(one,two)*5.2+h*.30,edge)-edge*smoothstep(.95,1.15,abs(c))*1.4;}
       return h;}`)
      .replace('#include <color_fragment>', `
        float kind=vPaint.a*255.;float isSkin=step(30.,kind)*step(kind,60.),isKnit=step(70.,kind)*step(kind,110.),isDenim=step(120.,kind)*step(kind,160.),isHair=step(180.,kind);
        vec3 base=pow(vPaint.rgb,vec3(2.2));
        // Bare feet, and in the river a cloth painted on wherever the clothes are off that the sewn one covers.
        if(uBath.y+uBath.z>0.){const vec3 usual=vec3(.6466,.3876,.2847);float low=step(vRest.y,.2),off=step(.001,uBath.y)*(isKnit+isDenim)*(1.-low*isKnit)*step(1.76-1.78*uBath.y,vRest.y),foot=step(.5,uBath.z)*low*max(isKnit,1.-step(30.,kind));
         if(off>.5){if(bathed(2.,vRest,vArm)>.5)base=uCloth*mix(.42,1.,woven(2.,vRest));else{isSkin=1.;base=usual;}isKnit=isDenim=0.;}
         if(foot>.5){isSkin=1.;isKnit=0.;float toe=abs(fract((abs(vRest.x)-.066)/.0205)-.5);base=usual*(1.-.38*smoothstep(.40,.48,toe)*step(.158,vRest.z)*step(.028,vRest.y));}}
        float torso=isKnit*step(.5,vRest.y);
        float around=atan(vRest.x,vRest.z+.001),step1=0.,stands=0.;
        if(torso>.5){stands=wool(vRest,step1);base=uShirt*mix(.98,.70+.13*stands-.008*stands*stands,smoothstep(.0075,.0028,step1)*.85+.15)*(.92+.16*vnoise(vRest.xy*14.));if(!gl_FrontFacing)base*=.30;}
        float fine=fwidth(vRest.y)+fwidth(vRest.x),twill=mix(.5,sin((vRest.x+vRest.y+vRest.z*.6)*2600.)*.5+.5,smoothstep(.0012,.0004,fine));
        if(isDenim>.5)base=mix(base,base*1.9+.02,.5*smoothstep(.35,.8,vnoise(vRest.xy*vec2(13.,5.)+vRest.z*8.))+.25*smoothstep(.06,.02,abs(vRest.y-.59)))*(.75+.4*twill);
        float strand=vnoise(vec2(around*46.,vRest.y*9.))*.6+vnoise(vec2(around*120.,vRest.y*16.))*.4;if(isHair>.5)base*=.55+1.1*strand;
        if(isSkin>.5){base*=.93+.12*vnoise(vRest.xy*160.);}
        // The mouth is drawn here, because the skin mesh is too coarse to hold a clean lip line; the eyes rest closed, unless there is something to look at.
        vec2 mouth=vec2(abs(vRest.x),vRest.y-1.7802);float front=step(.05,vRest.z)*step(1.70,vRest.y)*step(.1,isSkin+isHair),wetEye=0.;vec3 vSkin=pow(vec3(.82,.65,.565),vec3(2.2));vec4 vMood=vec4(uEyes.x);
        ${MOUTH.replace('jaw=vLips.x', 'jaw=vLips.x*(1.-uEyes.z)')}
        ${EYES}
        diffuseColor.rgb=base*(1.-.3*uWet*(1.-isSkin))*(1.-uSoak*(isSkin>.5?.06:.36));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix((isSkin>.5?.52:isHair>.5?.46:.93)*(1.-.45*uSoak),.08,wetEye);')
      .replace('#include <normal_fragment_maps>', `if(torso>.5){vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),rx=cross(py,normal),ry=cross(normal,px);float det=dot(px,rx),mm=.0011*smoothstep(.0075,.0025,step1),none;
         // Looked up a pixel further on, not differenced between neighbours: stitches stay round.
         normal=normalize(abs(det)*normal-sign(det)*mm*((wool(vRest+dFdx(vRest),none)-stands)*rx+(wool(vRest+dFdy(vRest),none)-stands)*ry));}
        if(isHair>.5)normal=normalize(normal+(vec3(strand,vnoise(vec2(around*90.,vRest.y*12.)),.5)-.5)*.7);`)
      // Light passes a little way through skin before it leaves again.
      .replace('#include <opaque_fragment>', 'if(isSkin>.5)outgoingLight+=diffuseColor.rgb*vec3(.34,.10,.05)*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,.02))*.35;\n#include <opaque_fragment>');
  });
}
let wrap = null;
/** What a visitor bathes in: one long cloth, wound round from under the arms to below the knee, on the same bones as the body and driven by the same `wear`. */
export function bathWrap(body) {
  if (!wrap) { const { position, skinIndex, skinWeight } = shape('person').attributes; wrap = sewBathCloth('wrap', hangsOn(position, skinIndex, skinWeight)); wrap.setAttribute('rest', wrap.attributes.position); wrap.setAttribute('skinIndex', wrap.attributes.joint4); wrap.setAttribute('skinWeight', wrap.attributes.weight4); wrap.deleteAttribute('joint4'); wrap.deleteAttribute('weight4'); }
  const { dress, soak } = body.material.userData, material = extend(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), 'bathcloth', { ...dress, uSoak: soak }, shader => {
    carry(shader); shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uBath;').replace('vRest=rest;', 'vRest=rest;transformed.xz*=1.-.115*uBath.y*smoothstep(1.26,1.39,rest.y);transformed.y=max(transformed.y,mix(1.40,.40,uBath.x));');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;varying vec4 vPaint;uniform vec3 uCloth;uniform float uSoak;${hashGLSL}`)
      .replace('#include <color_fragment>', `float fine=fwidth(vRest.y)+fwidth(vRest.x),weave=mix(.5,sin((vRest.x+vRest.z)*900.)*sin(vRest.y*900.)*.5+.5,smoothstep(.0045,.0012,fine));
        diffuseColor.rgb=uCloth*(.82+.18*weave)*(.86+.28*vnoise(vRest.xy*vec2(9.,6.)+vRest.z*7.))*mix(.42,1.,vPaint.r)*(1.-.42*uSoak);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.92-.42*uSoak;');
  });
  const mesh = new THREE.SkinnedMesh(wrap, material); mesh.name = 'bathing cloth'; mesh.bind(body.skeleton, body.bindMatrix); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; body.parent.add(mesh); return mesh;
}
