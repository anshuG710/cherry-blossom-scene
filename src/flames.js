// Makes the gas of gas.js visible. The block of air over the fire is drawn as a stack of thin layers that always face the
// eye, far ones first. Each pixel of a layer looks up how rich and how hot the gas is there: soot glows with the colour a
// body of that temperature has and hides a little of what lies behind it, so thin tongues are clear and thick ones bright.
// Layers are cut off by whatever stands in front of them – logs, stones, a fish, a hand – without any trick.
import * as THREE from 'three';
import { build } from './performance.js';
import { shared, hazeFor, hazeGLSL } from './shared.js';
import { BANDS, swirlBytes } from './gas.js';

let swirl = null;
/** Swirling noise as a block that repeats, for flames and smoke alike. */
export function swirlMap() {
  if (swirl) return swirl; const { data, size } = swirlBytes(); swirl = new THREE.Data3DTexture(data, size, size, size); swirl.format = THREE.RGBAFormat; swirl.type = THREE.UnsignedByteType; swirl.minFilter = swirl.magFilter = THREE.LinearFilter; swirl.wrapS = swirl.wrapT = swirl.wrapR = THREE.RepeatWrapping; swirl.unpackAlignment = 1; swirl.needsUpdate = true; return swirl;
}
/** The colour of glowing soot or coal, by Wien's law: 1 at 1900 K, dimmer and redder below. `soft` below 1 is a film that sees more of the dark. */
export const glowGLSL = `
vec3 glowAt(float kelvin,float soft){return vec3(1.,.335,.052)*exp(14388.*(1./1900.-1./max(kelvin,500.))/vec3(.62,.545,.465)*soft);}
`;

const ROWS = 14, vertexShader = `uniform vec3 origin,low,high;uniform vec4 bands[${BANDS}];uniform float layers,ripple;varying vec3 at;varying float thick;flat varying float layer;varying float clear;
#define QUICK_FOG
${hazeGLSL}
void main(){
 vec3 half3=(high-low)*.5,mid=origin+(low+high)*.5,look=mid-cameraPosition,d=normalize(look+vec3(1e-4));
 // The layers stand upright unless one looks down on them: a flame is tall and thin, so fewer do.
 vec3 facing=normalize(vec3(d.x,d.y*smoothstep(.62,.9,abs(d.y)),d.z)),side=normalize(cross(facing,vec3(0.,1.,0.))),top=cross(side,facing);
 float deep=dot(abs(facing),half3),s=1.-(2.*float(gl_InstanceID)+1.)/layers;thick=2.*deep/layers/max(.35,dot(d,facing));layer=float(gl_InstanceID);
 vec3 p=mid+facing*s*deep+top*position.y*dot(abs(top),half3);
 // Each layer is cut to the outline of the flames, so that no work goes into empty air.
 float g=clamp((p.y-origin.y-low.y)/max(1e-3,high.y-low.y),0.,1.)*${(BANDS - 1).toFixed(1)};vec4 band=mix(bands[int(floor(g))],bands[int(ceil(g))],fract(g));
 vec2 off=p.xz-origin.xz-band.xy;float along=dot(off,side.xz),r=band.z>0.?band.z+ripple*smoothstep(0.,6.,g)+ripple*.4:0.,away2=max(0.,dot(off,off)-along*along);
 p+=side*(-along+position.x*sqrt(max(0.,r*r-away2)));at=p-origin;clear=hazeAt(look).a;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fragmentShader = `precision highp sampler3D;varying vec3 at;varying float thick;varying float clear;flat varying float layer;
uniform sampler3D gas,swirl;uniform vec3 origin,cells;uniform float uTime,cell,lag,bright,dense,layers;
${glowGLSL}
vec4 gasAt(vec3 p){return texture(gas,vec3(p.x/cell+cells.x*.5,p.y/cell+1.,p.z/cell+cells.z*.5)/cells);}
void main(){
 // Each pixel looks a little nearer or farther than its layer lies, another way in every picture: no layer shows as such.
 vec3 way=normalize(origin+at-cameraPosition);float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(layer*.5)*vec2(5.588,3.127)+5.588*floor(mod(uTime*60.,64.)),vec2(.06711056,.00583715))));n=mod(layer,2.)>.5?1.-n:n;vec3 p=at+way*(n-.5)*WIDE*thick;
 if(p.y<-.02)discard;vec4 g;float up=smoothstep(.0,.55,p.y),t=uTime;
 // Between two moments of the simulation the gas keeps rising. Folds finer than its grid ride along and grow on the way up.
 p.y-=mix(.7,2.4,up)*lag;
 #ifdef FINE
 vec4 fold=texture(swirl,vec3(p.x,p.y*.62-t*1.05,p.z)*1.9)-.5;p+=fold.xyz*vec3(1.,.7,1.)*mix(.055,.150,up);
 vec3 curl=texture(swirl,vec3(p.x,p.y*.55-t*1.55,p.z)*4.7+.37).xyz-.5;p+=curl*vec3(1.,.6,1.)*mix(.026,.062,up);
 #else
 vec4 fold=texture(swirl,vec3(p.x,p.y*.60-t*1.15,p.z)*2.7)-.5;p+=fold.xyz*vec3(1.,.7,1.)*mix(.050,.125,up);
 #endif
 g=gasAt(p);float torn=fold.w,rich=g.r+torn*mix(.05,.20,up)*smoothstep(.02,.15,g.r);
 float soot=smoothstep(.075,.30,rich);
 // The sheet where gas and air meet is hottest a little way in; its outermost skin has already cooled.
 float kelvin=mix(1240.,1960.,clamp(g.g*1.02+.10*soot-.05,0.,1.))-190.*(1.-soot)-130.*smoothstep(.25,.95,p.y);
 float a=1.-exp(-soot*dense*thick*(1.-.35*up));vec3 c=glowAt(kelvin,.62)*bright;
 // Down by the wood, where the gas still burns clean, a breath of blue.
 float clean=smoothstep(.03,.09,rich)*(1.-smoothstep(.10,.22,rich))*(1.-smoothstep(.03,.17,p.y))*smoothstep(.2,.45,g.g);
 float b=clean*thick*9.;c=(c*a+vec3(.05,.16,.62)*bright*.30*b)/max(a+b,1e-4);a=min(1.,a+b*.35);
 if(a<.002)discard;gl_FragColor=vec4(c*clear,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*SOLID*smoothstep(-.05,.45,max(gl_FragColor.r,gl_FragColor.g)));
}`;

/** `gas` from gas.js; `at` the middle of the ash. */
export function makeFlameVolume(scene, gas, at) {
  const bytes = new Uint8Array(gas.nx * gas.ny * gas.nz * 4), map = new THREE.Data3DTexture(bytes, gas.nx, gas.ny, gas.nz); map.format = THREE.RGBAFormat; map.type = THREE.UnsignedByteType; map.minFilter = map.magFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: ROWS + 1 }, (_, i) => { const y = i / ROWS * 2 - 1; return [-1, y, 0, 1, y, 0]; }).flat(), 3)); g.setIndex(Array.from({ length: ROWS }, (_, i) => { const o = i * 2; return [o, o + 1, o + 3, o, o + 3, o + 2]; }).flat()); g.instanceCount = 1;
  const uniforms = { ...hazeFor(), uTime: shared.uTime, gas: { value: map }, swirl: { value: swirlMap() }, origin: { value: new THREE.Vector3(...at) }, bands: { value: Array.from({ length: BANDS }, () => new THREE.Vector4()) }, ripple: { value: build.lite ? .035 : .055 }, low: { value: new THREE.Vector3() }, high: { value: new THREE.Vector3() }, cells: { value: new THREE.Vector3(gas.nx, gas.ny, gas.nz) }, cell: { value: gas.h }, lag: { value: 0 }, bright: { value: 1 }, dense: { value: 16 }, layers: { value: 24 } };
  const material = new THREE.ShaderMaterial({ name: 'flames', vertexShader, fragmentShader, uniforms, defines: { WIDE: build.lite ? '.6' : '.55', SOLID: build.lite ? '.78' : '.80', ...build.lite ? {} : { FINE: 1 } }, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide });
  // Layer 3 is what the river's mirror shows besides the land.
  const mesh = new THREE.Mesh(g, material); mesh.name = 'open fire'; mesh.layers.set(2); mesh.layers.enable(3); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh);
  return {
    mesh, uniforms,
    /** New gas from the simulation. */
    refresh() { gas.pack(bytes); map.needsUpdate = true; const { low, high } = gas.state; uniforms.low.value.fromArray(low); uniforms.high.value.fromArray(high); uniforms.bands.value.forEach((v, i) => v.fromArray(gas.state.bands, i * 4)); },
    /** `lag`: seconds since then; `far`: metres to the eye. Fewer layers do from afar. */
    update(lag, far, share = 1) { uniforms.lag.value = lag; const n = Math.round(Math.max(8, Math.min(1, 5 / Math.max(far, 1)) * (build.lite ? 16 : 32) * share)); g.instanceCount = uniforms.layers.value = n; mesh.visible = gas.state.power > 1e-4 && far < 160; },
  };
}
