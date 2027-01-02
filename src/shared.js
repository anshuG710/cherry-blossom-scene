import * as THREE from 'three';
import { build } from './performance.js';
import { gradeUniforms } from './film.js';
import { shaped, SHAPED, weir, HELD, DAM } from './landscape.js';
import { trailGLSL } from './bellhill.js';
import { bellLodge } from './places.js';

/** A one-pixel picture, to stand in until the real one is there. */
function dot4(...rgba) { const map = new THREE.DataTexture(new Uint8Array(rgba), 1, 1); map.needsUpdate = true; return map; }
// Uniforms every shader in the valley reads by reference: update once, seen everywhere.
export const shared = {
  uTime: { value: 0 }, uWind: { value: .55 }, uWet: { value: 0 }, uRain: { value: 0 }, uPetals: { value: 1 },
  uSight: { value: new THREE.Vector4(0, 0, 0, 0) },                                  // where the walking visitor's head is, and how far blossoms part
  uPress: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) },   // people pressing the grass down: x, z, strength
  uSunDir: { value: new THREE.Vector3(-.4, .3, -.8).normalize() }, uSunColor: { value: new THREE.Color(1, 1, 1) },
  uHaze: { value: new THREE.Color('#b9c4d6') }, uGlow: { value: new THREE.Color('#ffd9b0') },
  uAir: { value: new THREE.Vector4(.0016, .0, .16, 1) },      // haze density, mist density, mist falloff, glow amount
  uLampMap: { value: null }, uLamps: { value: 0 },             // every lantern in the valley, painted into one map
  uStir: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uStirred: { value: 0 },   // rings on river and pond (river.js)
  uNoise: { value: null },                                      // light build: the value noise below, baked once
  uFlood: { value: new THREE.Vector2() },                       // how far the river has risen, and how high its banks are still wet from it (metres)
  uDeep: { value: new THREE.Vector4(.05, .16, .14, -1e4) }, uSilt: { value: new THREE.Vector4(.17, 1, 0, 0) },   // under water: its glow and where its surface is; what a metre of it takes away, and how strongly the sun comes through (under.js)
  uFire: { value: new THREE.Vector4() },                       // the open fire by the river: x y z and strength
  uRing: { value: new THREE.Vector4(0, 0, 0, .52) },           // the ring of stones around it: x, ground, z, radius
  uBodies: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) },   // whoever stands in its light, as rounded rods: two ends each, the first with the radius
  uUplight: { value: [0, 1, 2].map(() => new THREE.Vector4()) },     // lamps that light the old cherry from below, x y z and strength; the full build gives the first a real light
  uSun: { value: new THREE.Color() }, uSky: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) },   // light build: sunlight, and skylight as nine numbers
  uView: { value: 900 },                                       // light build: how many pixels tall the picture is
  uClose: { value: new THREE.Vector4(0, -1e4, 0, 0) },          // the camera, and how near blossom turns from pictures into flowers (closeup.js)
  uShade: { value: null }, uShadeAt: { value: new THREE.Matrix4() },                                           // the sun's shadow map, for whoever looks it up by hand
  uBlock: { value: dot4(0, 0, 255, 255) },                                    // the nearest and farthest shadow caster in each neighbourhood (shade.js)
  uFog: { value: null }, uFogGrid: { value: new THREE.Vector4(1, 1, 1, 1) }, uFogReach: { value: new THREE.Vector4(.6, 120, 1, 0) }, uFogView: { value: new THREE.Matrix4() },   // the fog in front of the camera (air.js)
  uLampArea: { value: new THREE.Vector3() },
  uDrift: { value: new THREE.Vector3() }, uFallen: { value: new THREE.Vector3() },   // how far the wind has carried the air, and the rain, so far
  uEnv: { value: null }, uEnvLow: { value: new THREE.Color(0, 0, 0) },   // light build: the whole sky as one small round picture with softer and softer copies, and the ground's colour
  uYear: { value: new THREE.Vector4(1, 0, 0, 0) },                               // what plants show of it: cherry flowers left, high summer, withered, leaf colour
  uFlora: { value: 1 },                                                          // meadow flowers open now
  uSeason: { value: new THREE.Vector4(1, .3, 0, 0) },                             // the year: blossom, green, autumn colour, snow lying (village/calendar.js)
  uHomeMap: { value: dot4(0, 0, 0, 255) }, uHomeLit: { value: new Float32Array(32) },   // which building a spot belongs to, and how brightly each is lit inside
  uOpen: { value: dot4(255, 255, 255, 255) },                                     // how much of the sky each spot sees, at three heights
  ...gradeUniforms,
};

// The same moving wind field as weather.js, for vertex shaders.
// The year on leaves and grass. At the first of April, when a visit begins, all of this changes nothing.
export const seasonGLSL = `
uniform vec4 uYear;uniform vec4 uSeason;
vec3 grassNow(vec3 c,float luck){float l=dot(c,vec3(.3,.6,.1));c=mix(c,c*vec3(.70,.90,.72),uYear.y);float dry=smoothstep(luck*.55,luck*.55+.45,uYear.z);return mix(c,vec3(2.05,1.50,.80)*l,dry*.88);}
vec3 leafNow(vec3 c,float luck){float l=dot(c,vec3(.3,.6,.1));c=mix(c,c*vec3(.74,.90,.74),uYear.y);vec3 turned=luck<.45?mix(vec3(3.0,1.25,.20),vec3(3.1,.62,.16),luck/.45):mix(vec3(2.6,1.75,.30),vec3(1.7,1.0,.42),(luck-.45)/.55);c=mix(c,turned*l,smoothstep(luck*.4,luck*.4+.6,uYear.w));return mix(c,vec3(1.12,.98,.86)*l*.85,uYear.z);}
`;
/** Light that a thing gives off or lets through in answer to the sun, and only where the sun really reaches it. `body` may use `lit` (0 in shadow). */
export const sunlit = body => `#if NUM_DIR_LIGHTS>0
{float lit=1.;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
DirectionalLightShadow sunShadow=directionalLightShadows[0];lit=receiveShadow?getShadow(directionalShadowMap[0],sunShadow.shadowMapSize,sunShadow.shadowIntensity,sunShadow.shadowBias,sunShadow.shadowRadius,vDirectionalShadowCoord[0]):1.;
#endif
${body}}
#endif
`;
export const windGLSL = `
uniform float uTime;uniform float uWind;
vec3 windAt(vec2 p){float angle=uTime*.23+sin(uTime*.17)*.65;float gust=uWind*(.75+.25*sin(uTime*1.1+p.x*.13+p.y*.09));
 float swirl=sin(p.x*.16-p.y*.12+uTime*.7)*.32;return vec3(cos(angle+swirl)*gust,sin(uTime*1.3+p.x*.3+p.y*.2)*gust*.13,sin(angle+swirl)*gust);}
`;
/** Whatever hangs in the air is carried by all the wind so far, added up moment by moment: wind times time would fling it about whenever the wind turns. */
export function blow(dt, wind) {
  const drift = shared.uDrift.value, fallen = shared.uFallen.value, x = wind.x * .34, y = wind.y * .34 - 1, z = wind.z * .34, k = dt / Math.hypot(x, y, z);
  drift.x += wind.x * dt; drift.y += wind.y * dt; drift.z += wind.z * dt; fallen.x += x * k; fallen.y += y * k; fallen.z += z * k;
}
export const hashGLSL = `
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float slope21(vec2 i,vec2 f){vec2 g=hash22(i)*2.-1.;return dot(g,f);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);return clamp(.5+.92*mix(mix(slope21(i,f),slope21(i+vec2(1,0),f-vec2(1,0)),u.x),mix(slope21(i+vec2(0,1),f-vec2(0,1)),slope21(i+1.,f-1.),u.x),u.y),0.,1.);}
`;

// Aerial perspective: land dissolves into the colour of the sky behind it, warmer toward the sun. Close by, mist and
// dust come from the marched fog of air.js; past its reach, and in the river's mirror, from the plain formula.
export const hazeGLSL = `
uniform vec3 uHaze;uniform vec3 uGlow;uniform vec4 uAir;uniform vec3 uSunDir;uniform sampler2D uFog;uniform vec4 uFogGrid;uniform vec4 uFogReach;uniform mat4 uFogView;
#ifndef TONE_MAPPING
uniform vec4 uFrame;
#endif
// The marched fog between the eye and a point: light it adds (rgb), what is left of the view (a).
vec4 fogSlice(vec2 at,float k){return textureLod(uFog,(vec2(mod(k,uFogGrid.z),floor(k/uFogGrid.z+.001))+at)/uFogGrid.zw,0.);}
vec4 fogAt(vec3 look,float d){
 #if defined(QUICK_FOG)||defined(CORNER_FOG)
 vec4 q=uFogView*vec4(cameraPosition+look,1.);vec2 at=q.xy/max(q.w,.0001)*.5+.5;
 #else
 vec2 at=gl_FragCoord.xy*uFrame.xy;
 #endif
 vec2 low=.5/uFogGrid.xy;at=clamp(at,low,1.-low);
 float last=uFogGrid.z*uFogGrid.w-1.,k=clamp(log(max(d,.01)/uFogReach.x)*uFogReach.z-1.,-1.,last),i=max(floor(k),0.);
 #ifdef QUICK_FOG
 return fogSlice(at,floor(max(k,0.)+.5));                       // leaves and blades work this out per corner: one look is enough
 #endif
 return k<0.?mix(vec4(0.,0.,0.,1.),fogSlice(at,0.),clamp(d/(uFogReach.x*exp(1./uFogReach.z)),0.,1.)):mix(fogSlice(at,i),fogSlice(at,min(i+1.,last)),k-i);
}
// With the eye under water it is the water that lies between: it takes the light away within metres and glows itself, most from above and towards the sun.
uniform vec4 uDeep,uSilt;
bool isUnder(){return cameraPosition.y<uDeep.w;}
vec4 waterHaze(vec3 look){
 float d=length(look);vec3 dir=look/max(d,.001);float clear=exp(-d*uSilt.x),up=dir.y*.5+.5,low=max(0.,uDeep.w-cameraPosition.y-dir.y*min(d,3.)*.5);
 vec3 bent=normalize(uSunDir+vec3(0.,1.1,0.));float sun=pow(clamp(dot(dir,bent)*.5+.5,0.,1.),9.)*uSilt.y;
 return vec4(uDeep.rgb*(.34+.90*up*up+1.5*sun)*exp(-low*.32)*(1.-clear),clear);
}
/** What the air adds on the way to a point (rgb), and how much of the point still shows through (a). */
vec4 hazeAt(vec3 look){
 if(isUnder())return waterHaze(look);
 float d=length(look);vec3 dir=look/max(d,.001);
 float facing=pow(clamp(dot(dir,uSunDir)*.5+.5,0.,1.),7.),near=min(d,uFogReach.y)*uFogReach.w;
 vec3 air=mix(uHaze,uGlow,facing*uAir.w);float clear=exp(-pow(d*uAir.x,1.18)),rest=d-near;
 if(rest>.01){float rise=clamp(dir.y*rest*uAir.z,-20.,20.),shape=abs(rise)>.01?(1.-exp(-rise))/rise:1.;
  clear*=exp(-min(uAir.y*exp(-uAir.z*max(cameraPosition.y+dir.y*near-1.,-2.))*rest*shape,12.));}
 vec4 sum=vec4(air*(1.-clear),clear);
 if(uFogReach.w>.5){vec4 fog=fogAt(look,d);sum=vec4(sum.rgb*fog.a+fog.rgb,sum.a*fog.a);}
 return sum;
}
vec3 applyHaze(vec3 c,vec3 look){vec4 h=hazeAt(look);return c*h.a+h.rgb;}
`;
// Lantern light without a light source per lantern: a plan of the valley holds the warmth each one spills around
// it (colour in rgb, lamp height in a). Its slope tells which way the light comes from.
const LAMPS = { size: 256, span: 128, x: -64, z: -84 }; shared.uLampArea.value.set(LAMPS.x, LAMPS.z, LAMPS.span);
/** Lamps marked `afterDark` keep their own hours, and those marked `feast` theirs: the function that comes back sets how far each kind is lit, 0 to 1. */
export function paintLamps(lamps) {
  const { size: S, span, x: x0, z: z0 } = LAMPS, k = S / span, out = new Uint16Array(S * S * 4), half = THREE.DataUtils.toHalfFloat;
  const gather = list => { const sum = new Float32Array(S * S * 4), heights = new Float32Array(S * S); for (const lamp of list) {
    const { x, y, z, power = 1, reach = 7, tall = 2.2, color = [1, .62, .30] } = lamp, X = (x - x0) * k, Z = (z - z0) * k, r = reach * k;
    for (let j = Math.max(0, Math.floor(Z - r)); j <= Math.min(S - 1, Z + r); j++) for (let i = Math.max(0, Math.floor(X - r)); i <= Math.min(S - 1, X + r); i++) {
      const d2 = ((i + .5 - X) ** 2 + (j + .5 - Z) ** 2) / (k * k), edge = 1 - d2 / (reach * reach); if (edge <= 0) continue;
      const e = power * edge * edge / (1 + d2 / (tall * tall)) ** 1.5, n = (j * S + i) * 4; for (let c = 0; c < 3; c++) sum[n + c] += e * color[c]; sum[n + 3] += e; heights[n >> 2] += e * y;
    }
  } return { sum, heights }; };
  const always = gather(lamps.filter(lamp => !lamp.afterDark && !lamp.feast)), late = gather(lamps.filter(lamp => lamp.afterDark)), rare = gather(lamps.filter(lamp => lamp.feast)), touched = [];
  const mix = (n, lit, feast) => { const at = n * 4, all = always.sum[at + 3] + late.sum[at + 3] * lit + rare.sum[at + 3] * feast; for (let c = 0; c < 3; c++) out[at + c] = half(always.sum[at + c] + late.sum[at + c] * lit + rare.sum[at + c] * feast); out[at + 3] = half(all ? (always.heights[n] + late.heights[n] * lit + rare.heights[n] * feast) / all : 0); };
  let now = 0, then = 0; for (let n = 0; n < S * S; n++) { mix(n, 0, 0); if (late.sum[n * 4 + 3] || rare.sum[n * 4 + 3]) touched.push(n); }
  const map = new THREE.DataTexture(out, S, S, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; shared.uLampMap.value = map;
  return (lit, feast = 0) => { lit = Math.round(lit * 32) / 32; feast = Math.round(feast * 16) / 16; if (lit === now && feast === then) return; now = lit; then = feast; for (const n of touched) mix(n, lit, feast); map.needsUpdate = true; };
}
// Firelight: strength over distance squared from a glow the size of a flame, soft shadows of the people, the logs and the
// ring of stones around it, and what the lit ground throws back up. Matte light here, `fireShine` is its gleam on smooth or wet things.
const upliftGLSL = first => `uniform vec4 uUplight[3],uFire,uRing,uBodies[10];
const vec3 FIRELIGHT=vec3(1.,.50,.205);
float fireOpen(vec3 p,vec3 d){
 float open=1.,dd=dot(d,d);
 for(int i=0;i<${build.lite ? 3 : 5};i++){vec4 A=uBodies[i*2];if(A.w<=0.)continue;vec3 e=uBodies[i*2+1].xyz-A.xyz,o=p-A.xyz;float ee=max(dot(e,e),1e-5),own=length(o-e*clamp(dot(o,e)/ee,0.,1.));if(own<A.w*1.12)continue;
  float b=dot(d,e),c=dot(d,o),f=dot(e,o),den=dd*ee-b*b,s=den>1e-6?clamp((b*f-c*ee)/den,0.,1.):0.,t=clamp((b*s+f)/ee,0.,1.);s=clamp((b*t-c)/dd,0.,1.);
  float gap=length(o+d*s-e*t),soft=.02+.17*s;open*=mix(1.,smoothstep(A.w-soft,A.w+soft,gap),smoothstep(A.w*1.12,A.w*1.7,own));}
 vec2 q=p.xz-uRing.xz;float r=length(q);if(r>uRing.w-.04){float over=p.y+d.y*(1.-uRing.w/r)-uRing.y;open*=mix(1.,smoothstep(.015,.15,over-.035*cos(atan(q.y,q.x)*12.)),smoothstep(uRing.w-.04,uRing.w+.20,r));}
 return open;}
vec3 fireOn(vec3 p,vec3 n){vec3 way=uFire.xyz-p;float r2=dot(way,way);if(r2>225.)return vec3(0.);float r=sqrt(r2),edge=1.-r2/225.,e=uFire.w*edge*edge/(.34+r2);
 float open=fireOpen(p,way),facing=dot(n,way/r);return FIRELIGHT*e*(max(0.,(facing+.18)/1.18)*open+.10*(1.-n.y*.6)*mix(.5,1.,open));}
vec3 fireShine(vec3 p,vec3 n,vec3 v,float rough){if(uFire.w<.01)return vec3(0.);vec3 way=uFire.xyz-p;float r2=dot(way,way);if(r2>196.)return vec3(0.);float r=sqrt(r2);vec3 l=way/r;float nl=dot(n,l);if(nl<=0.)return vec3(0.);
 vec3 h=normalize(l+v);float a=clamp(rough*rough+.05/r,.02,1.),nh=max(dot(n,h),0.),k=nh*nh*(a*a-1.)+1.,f=.04+.96*pow(1.-max(dot(h,v),0.),5.);return FIRELIGHT*uFire.w/(.34+r2)*nl*min(12.,a*a/(k*k))*f*.25/max(.1,mix(nl*max(dot(n,v),.05),1.,a))*fireOpen(p,way);}
vec3 uplift(vec3 p,vec3 n){vec3 sum=vec3(0.);if(uFire.w>.001)sum+=fireOn(p,n);if(uUplight[1].w>.01)for(int i=${first};i<3;i++){vec3 up=uUplight[i].xyz-p;float d=length(up);if(d<30.){float open=1.-pow(d/30.,4.);sum+=vec3(1.,.66,.52)*uUplight[i].w*open*open*pow(max(d,.9),-1.45)*max(0.,dot(n,up/d)*.62+.38)*.38*(i==0?1.:smoothstep(.2,3.,-up.y));}}return sum;}`;
const lampLiteGLSL = () => `
uniform sampler2D uLampMap;uniform float uLamps;
${upliftGLSL(0)}
vec3 lampLight(vec3 p,vec3 n){
 vec3 sum=uplift(p,n);
 vec2 q=(p.xz-vec2(${LAMPS.x.toFixed(1)},${LAMPS.z.toFixed(1)}))/${LAMPS.span.toFixed(1)};if(q.x<.004||q.y<.004||q.x>.996||q.y>.996)return sum;
 vec4 c=texture2D(uLampMap,q);float above=c.a-p.y,low=max(0.,-above),high=max(0.,above-2.6);
 return sum+c.rgb*(.55+.35*n.y)*exp(-low*low*.16-high*high*.1)*uLamps;}
`;
const lampGLSL = () => `
uniform sampler2D uLampMap;uniform float uLamps;
${upliftGLSL(1)}
vec3 lampLight(vec3 p,vec3 n){
 vec3 sum=uplift(p,n);vec2 q=(p.xz-vec2(${LAMPS.x.toFixed(1)},${LAMPS.z.toFixed(1)}))/${LAMPS.span.toFixed(1)};if(q.x<.004||q.y<.004||q.x>.996||q.y>.996)return sum;
 vec4 c=texture2D(uLampMap,q);if(c.r<.0005)return sum;
 float gx=texture2D(uLampMap,q+vec2(.006,0.)).r-texture2D(uLampMap,q-vec2(.006,0.)).r,gz=texture2D(uLampMap,q+vec2(0.,.006)).r-texture2D(uLampMap,q-vec2(0.,.006)).r;
 float above=c.a-p.y;vec3 way=normalize(vec3(gx,c.r*(.35+.35*clamp(above,-1.,1.)),gz)+1e-5);
 return sum+c.rgb*(.25+.75*clamp(dot(n,way)*.6+.4,0.,1.))*exp(-pow(max(0.,-above),2.)*.16-pow(max(0.,above-2.6),2.)*.1)*uLamps;}
`;
// ── Noise from a picture ────────────────────────────────────────────────────
// Four scales of gradient noise in one tile, each of which repeats seamlessly: r every 64 cells, g 128, b 32, a 16.
// The fog reads it in every build; the light build uses it wherever the full one computes its noise.
const NOISE = /float slope21[^\n]*\nfloat vnoise\(vec2 p\)\{[^\n]*\n/;
export function bakeNoise() {
  const S = 256, data = new Uint8Array(S * S * 4), f = t => t * t * t * (t * (t * 6 - 15) + 10); let seed = 9127;
  [64, 128, 32, 16].forEach((cells, channel) => {
    const gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells), k = S / cells;
    for (let i = 0; i < gx.length; i++) { seed = (1664525 * seed + 1013904223) >>> 0; const a = seed / 4294967296 * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    const slope = (x, y, dx, dy) => { const n = (y % cells) * cells + x % cells; return gx[n] * dx + gy[n] * dy; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = (x + .5) / k, Y = (y + .5) / k, i = Math.floor(X), j = Math.floor(Y), s = X - i, t = Y - j, u = f(s), v = f(t);
      const n = (slope(i, j, s, t) * (1 - u) + slope(i + 1, j, s - 1, t) * u) * (1 - v) + (slope(i, j + 1, s, t - 1) * (1 - u) + slope(i + 1, j + 1, s - 1, t - 1) * u) * v;
      data[(y * S + x) * 4 + channel] = Math.max(0, Math.min(255, 127.5 + n * 205));
    }
  });
  const map = new THREE.DataTexture(data, S, S); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return shared.uNoise.value = map;
}
/** Swap the computed noise in a piece of GLSL for the baked one. */
export const bakedNoise = glsl => glsl.replace(NOISE, 'uniform sampler2D uNoise;float vnoise(vec2 p){return texture2D(uNoise,p/64.).r;}\n');

// ── Light from the photographed sky ──────────────────────────────────────────
// How much of the sky a spot can see, measured once from every direction (scripts/realism/bake-open.cjs): skylight is
// dim under the cherry, beneath eaves and between houses. r at the ground, g four metres up, b height of the roof or
// crown overhead (16 m = 1). What light the ground and walls throw back keeps even a closed-in corner from going black.
const openGLSL = `
uniform sampler2D uOpen;
float openAt(vec3 p,vec3 n){vec2 q=(p.xz+n.xz*.55+vec2(64.,76.))/128.;if(q.x<.0||q.y<.0||q.x>1.||q.y>1.)return 1.;vec3 c=textureLod(uOpen,q,0.).rgb;float y=p.y+max(n.y,-.2)*.4,top=c.b*16.;
 float seen=mix(mix(c.r,c.g,smoothstep(1.4,4.,y)),1.,max(smoothstep(4.,13.,y),top>.5?smoothstep(top-.8,top-.15,y):0.));vec2 rim=min(q,1.-q);return mix(1.,.3+.7*seen,smoothstep(0.,.05,min(rim.x,rim.y)));}
`;
// Lamplight inside the houses: the map says whose floor this is (r) and how far it is indoors (g), the list how bright it is there. The lodge of the bell keepers, far off the map, has 18 metres square of its own below it.
const homeGLSL = `
uniform highp sampler2D uHomeMap;uniform float uHomeLit[32];
vec4 homeAt(vec3 p){vec2 q=(p.xz-vec2(${bellLodge.x.toFixed(2)},${bellLodge.z.toFixed(2)})+9.)*4.;if(min(q.x,q.y)>0.&&max(q.x,q.y)<72.)return texelFetch(uHomeMap,ivec2(q)+ivec2(0,512),0);q=(p.xz+vec2(64.,76.))/128.;if(q.x<0.||q.y<0.||q.x>=1.||q.y>=1.)return vec4(0.);return texelFetch(uHomeMap,ivec2(q*512.),0);}
float homeLit(vec4 h){return h.r>0.?uHomeLit[int(h.r*255.+.5)]:0.;}
`;
// The light build has no filtered cube of the sky; one small fisheye picture of it with soft copies does the same work.
const envGLSL = `
uniform sampler2D uEnv;uniform vec3 uEnvLow;
vec3 envAt(vec3 d,float rough){return mix(textureLod(uEnv,.5+d.xz/(1.+max(d.y,0.))*.46,rough*5.).rgb,uEnvLow,smoothstep(.02+rough*.3,-.18-rough*.3,d.y));}
`;
/** Light build: baked noise, and the sky's reflection in every physically shaded surface. */
export function lighten(shader) {
  let f = shader.fragmentShader;
  if (NOISE.test(f)) { shader.uniforms.uNoise = shared.uNoise; f = f.replace('uniform sampler2D uNoise;', ''); f = bakedNoise(f); }
  f = f.replace('#include <lights_lambert_fragment>', 'diffuseColor.rgb+=.03;\n#include <lights_lambert_fragment>');   // the pale sheen every rough surface has
  if (f.includes('#include <lights_physical_fragment>')) f = f.replace('#include <common>', `#include <common>\n${envGLSL}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    {vec3 round=irradiance*RECIPROCAL_PI;                        // the roughest surfaces mirror nothing but the light from all around
     if(material.roughness<.96)round=envAt(inverseTransformDirection(normalize(mix(reflect(-geometryViewDir,normal),normal,material.roughness*material.roughness)),viewMatrix),material.roughness);
     reflectedLight.indirectSpecular+=round*EnvironmentBRDF(normal,geometryViewDir,material.specularColor,material.specularF90,material.roughness);}`);
  shader.fragmentShader = f;
}
/** Matte surfaces. Where nobody would see a highlight (petals, far hills, under water) `plain` spares phones the full shading. */
export function matte({ roughness, metalness, plain = false, ...rest }) {
  return build.lite && plain ? new THREE.MeshLambertMaterial(rest) : new THREE.MeshStandardMaterial({ roughness: roughness ?? 1, metalness: metalness ?? 0, ...rest });
}
// Leaves, petals and blades are far smaller than the light that falls on them, so the light build works their light out
// once per corner. What is left for each pixel is one look at a picture.
export const lightGLSL = () => `
#define QUICK_FOG
uniform vec3 uSun;uniform vec3 uSky[9];uniform highp sampler2D uShade;uniform mat4 uShadeAt;varying vec3 vLight;varying vec3 vAdd;
${hazeGLSL}${lampLiteGLSL()}
#include <packing>
const float SHEEN=.03;                                          // what even a rough surface throws back uncoloured
vec3 skyAt(vec3 n){return max(vec3(0.),uSky[0]*.282095+(uSky[1]*n.y+uSky[2]*n.z+uSky[3]*n.x)*.325735+(uSky[4]*n.x*n.y+uSky[5]*n.y*n.z+uSky[7]*n.x*n.z)*.273137+uSky[6]*(.236544*n.z*n.z-.078848)+uSky[8]*.136569*(n.x*n.x-n.y*n.y));}
float shadeTap(vec2 q,float z){return step(z,unpackRGBAToDepth(texture2D(uShade,q)));}
float shadeAt(vec3 p){vec4 c=uShadeAt*vec4(p,1.);vec3 q=c.xyz/c.w;if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.)return 1.;q.z-=.0012;
 return .25*(shadeTap(q.xy+vec2(-.0011,.0004),q.z)+shadeTap(q.xy+vec2(.0011,-.0004),q.z)+shadeTap(q.xy+vec2(.0004,.0011),q.z)+shadeTap(q.xy+vec2(-.0004,-.0011),q.z));}
`;
export const leafGLSL = () => `${lightGLSL()}${openGLSL}
/** Light on a thin surface at p facing n. through: what glows through it; open: how much sky it sees; lit: sunlight that gets there. */
void leafLight(vec3 p,vec3 n,vec3 through,vec3 open,float lit){
 vec3 look=p-cameraPosition;float facing=dot(n,uSunDir);
 float soft=max(0.,(facing+.35)/1.35)*.82,glow=max(0.,.35-facing*.65)*(.45+.9*pow(max(0.,dot(normalize(look),uSunDir)),4.));
 vec3 sky=skyAt(n)*open,c=uSun*.31831*(soft+through*glow)*lit+sky;if(uLamps+uFire.w>.001)c+=lampLight(p,n);
 vec4 air=hazeAt(look);vLight=c*air.a;vAdd=air.rgb+(uSun*.31831*soft*lit+sky)*air.a*SHEEN;}
`;
export const leafUniforms = () => pick([...hazeUniforms, 'uYear', 'uSeason', 'uFlora', 'uLampMap', 'uLamps', 'uUplight', 'uFire', 'uRing', 'uBodies', 'uSun', 'uSky', 'uShade', 'uShadeAt', 'uTime', 'uWind', 'uWet', 'uNoise', 'uOpen']);
export const leafEnd = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** The haze for a shader that may have named some of its uniforms already. */
const hazeOnce = source => (source.includes('uniform vec3 uSunDir;') ? hazeGLSL.replace('uniform vec3 uSunDir;', '') : hazeGLSL).replace('uniform vec4 uDeep,uSilt;', source.includes('uniform vec4 uDeep;') ? 'uniform vec4 uSilt;' : 'uniform vec4 uDeep,uSilt;');
const hazeUniforms = ['uHaze', 'uGlow', 'uAir', 'uSunDir', 'uFog', 'uFogGrid', 'uFogReach', 'uFogView', 'uGradeLow', 'uGradeHigh', 'uFrame', 'uDeep', 'uSilt'];
const patched = new WeakSet();

/** Add uniforms and source edits to a built-in material without losing earlier edits. */
export function extend(material, key, uniforms, edit) {
  const before = material.onBeforeCompile, previous = material.userData.shaderKey ?? '';
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    for (const [name, uniform] of Object.entries(uniforms)) shader.uniforms[name] = uniform;
    edit(shader);
  };
  material.userData.shaderKey = `${previous}|${key}`;
  material.customProgramCacheKey = () => material.userData.shaderKey;
  return material;
}
const pick = names => Object.fromEntries(names.map(name => [name, shared[name]]));

/** Give every fog-aware material under `root` the shared atmosphere. Safe to call again for late arrivals. */
export function addAtmosphere(root) {
  root.traverse(object => {
    for (const material of object.material ? [object.material].flat() : []) {
      if (patched.has(material) || material.isShaderMaterial || material.fog === false || material.userData.noHaze) continue;
      patched.add(material);
      if (material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && !material.userData.shaderKey)
        material.userData.shaderKey = material.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? material.customProgramCacheKey() : material.onBeforeCompile.toString();
      const lit = material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial;
      if (lit) extend(material, 'lamps', pick(build.lite ? ['uNoise', 'uSeason', 'uLampMap', 'uLamps', 'uUplight', 'uFire', 'uRing', 'uBodies', 'uBlock', 'uOpen', 'uHomeMap', 'uHomeLit', 'uEnv', 'uEnvLow'] : ['uNoise', 'uSeason', 'uLampMap', 'uLamps', 'uUplight', 'uFire', 'uRing', 'uBodies', 'uBlock', 'uOpen', 'uHomeMap', 'uHomeLit']), shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${/uniform vec4 uYear;uniform vec4 uSeason;|uniform vec4 uSeason;/.test(shader.fragmentShader) ? '' : 'uniform vec4 uSeason;'}${/uniform sampler2D uNoise;/.test(shader.fragmentShader) ? '' : 'uniform sampler2D uNoise;'}${build.lite ? lampLiteGLSL() : lampGLSL()}${openGLSL}${homeGLSL}`)
          .replace(/#include <lights_(physical|lambert|phong)_fragment>/, chunk => material.userData.bare ? chunk : `if(uSeason.w>.004){vec3 at=cameraPosition+(vec4(vHaze,0.)*viewMatrix).xyz,up=inverseTransformDirection(normal,viewMatrix);float seen=smoothstep(.55,.85,openAt(at+vec3(0.,.05,0.),up));vec4 n=texture2D(uNoise,at.xz*.021+at.y*.013);
            float lying=smoothstep(.34,.80,up.y+(n.g-.5)*.55)*smoothstep(n.r*.42,n.r*.42+.22,uSeason.w*1.15)*seen*(1.-homeAt(at).g*step(at.y-homeAt(at).b*16.,3.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90)*(.92+.12*n.b),lying);${material.isMeshStandardMaterial ? 'roughnessFactor=mix(roughnessFactor,.72,lying);metalnessFactor*=1.-lying;' : ''}}
            ${chunk}`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            {vec3 lie=inverseTransformDirection(normal,viewMatrix),at=cameraPosition+(vec4(vHaze,0.)*viewMatrix).xyz;float seen=openAt(at,lie);vec4 room=homeAt(at+lie*.38);seen=max(seen,.86*room.g*step(-.7,at.y-room.b*16.)*smoothstep(3.6,2.7,at.y-room.b*16.));reflectedLight.indirectDiffuse*=seen;reflectedLight.indirectSpecular*=mix(.3,1.,seen);}`)
          .replace('#include <opaque_fragment>', `if(uLamps+uFire.w>.001){vec3 spot3=(vec4(vHaze,0.)*viewMatrix).xyz,face3=inverseTransformDirection(normal,viewMatrix);outgoingLight+=diffuseColor.rgb*lampLight(cameraPosition+spot3,face3);${material.isMeshStandardMaterial ? 'outgoingLight+=fireShine(cameraPosition+spot3,face3,-normalize(spot3),roughnessFactor);' : ''}}
            {vec3 spot=cameraPosition+(vec4(vHaze,0.)*viewMatrix).xyz;vec4 home=homeAt(spot${material.userData.homeGlow ? '' : '+inverseTransformDirection(normal,viewMatrix)*.38'});float lamp=homeLit(home);float under=home.g*smoothstep(3.6,2.7,spot.y-home.b*16.)*step(-.7,spot.y-home.b*16.);vec3 bounce=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;outgoingLight+=(mix(bounce*vec3(.86,.68,.50),dot(bounce,vec3(.3,.6,.1))*vec3(.92,.73,.55),.65)-bounce)*under;   // indoors the light has come off wood and plaster, not straight from the sky
            
            ${material.userData.homeGlow ? 'outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.34)*(lamp*1.15);' : `if(home.g*lamp>.001){float low=spot.y-home.b*16.;outgoingLight+=diffuseColor.rgb*vec3(1.,.70,.43)*lamp*home.g*(.34+.3*max(0.,inverseTransformDirection(normal,viewMatrix).y))*smoothstep(3.4,2.4,low)*smoothstep(-.6,.1,low);}`}}
            #include <opaque_fragment>`);
      });
      extend(material, 'haze', pick(hazeUniforms), shader => {
        // Air changes slowly across a wall or a meadow: phones work it out at the corners of each triangle.
        const corners = build.lite && lit && !material.userData.fineHaze && !shader.vertexShader.includes('hazeAt(');
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaze;' + (corners ? '\n#define CORNER_FOG\nvarying vec4 vAir;' + hazeOnce(shader.vertexShader) : ''))
          .replace('#include <fog_vertex>', 'vHaze=mvPosition.xyz;' + (corners ? 'vAir=hazeAt((vec4(vHaze,0.)*viewMatrix).xyz);' : ''));
        if (corners) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vAir;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaze;' + hazeOnce(shader.fragmentShader))
          .replace('#include <tonemapping_fragment>', (corners ? 'gl_FragColor.rgb=gl_FragColor.rgb*vAir.a+vAir.rgb;' : 'gl_FragColor.rgb=applyHaze(gl_FragColor.rgb,(vec4(vHaze,0.)*viewMatrix).xyz);') + '\n#include <tonemapping_fragment>')
          .replace('#include <fog_fragment>', '');
        if (build.lite && lit) lighten(shader);
      });
      material.needsUpdate = true;
    }
  });
}
/** Haze plus shared uniforms for hand-written ShaderMaterials (use applyHaze yourself). */
export const hazeFor = () => pick(hazeUniforms);

// Thin leaves and petals: light wraps around them and glows through from behind.
export function translucent(material, amount, tint = '#ffffff') {
  const uniforms = { uThrough: { value: new THREE.Color(tint).multiplyScalar(amount) } };
  return extend(material, 'translucent', uniforms, shader => {
    const chunk = material.isMeshLambertMaterial ? 'lights_lambert_pars_fragment' : 'lights_physical_pars_fragment';
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uThrough;')
      .replace(`#include <${chunk}>`, THREE.ShaderChunk[chunk].replace(
        'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        `float facingSun=dot(geometryNormal,directLight.direction);
         vec3 soft=directLight.color*(max(0.,(facingSun+.35)/1.35)*.82);
         float through=max(0.,.35-facingSun*.65)*(.45+.9*pow(max(0.,dot(-geometryViewDir,directLight.direction)),4.));
         reflectedLight.directDiffuse += (soft+directLight.color*uThrough*through) * BRDF_Lambert( material.diffuseColor );`));
  });
}

// The valley floor of landscape.js in GLSL, so blades and pebbles can place themselves on the GPU. Every material that
// uses it needs `terrain` among its uniforms: the terraces people cut into the slope.
export const terrain = { uFlood: shared.uFlood, uShaped: { get value() { return shapedMap ??= makeShapedMap(); } } };
let shapedMap = null;
function makeShapedMap() {
  const half = new Uint16Array(shaped.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(shaped[i]);
  const map = new THREE.DataTexture(half, SHAPED.size, SHAPED.size, THREE.RedFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; return map;
}
export const valleyGLSL = `${trailGLSL}
float riverX(float z){return 5.+6.*sin(z*.031+.4)+2.2*sin(z*.081);}
float riverSlope(float z){return .186*cos(z*.031+.4)+.1782*cos(z*.081);}
float riverWidth(float z){return 3.6+1.5*(sin(z*.024+1.)+1.);}
float bankAt(vec2 p){return abs(p.x-riverX(p.y))-riverWidth(p.y);}
float rolling(vec2 p){return sin(p.x*.21+sin(p.y*.13))*cos(p.y*.19)+.45*sin(p.x*.63+p.y*.37)+.18*cos(p.x*1.4-p.y*.87);}
uniform highp sampler2D uShaped;
float groundAt(vec2 p){vec2 q=(p-vec2(${SHAPED.x}.,${SHAPED.z}.))/${SHAPED.span}.;float made=q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.?textureLod(uShaped,q,0.).r:0.;
 float bank=bankAt(p),rise=min(1.,max(0.,bank)*.35),wild=1.25+rolling(p)*.52+max(0.,-p.y-22.)*.033;
 if(p.y<${DAM[0].toFixed(2)}){float u=smoothstep(${(-DAM[0]).toFixed(2)},${(-DAM[1]).toFixed(2)},-p.y),a=wild-${HELD.toFixed(3)},b=.35-max(0.,bank-6.)*.17;float floorAt=.22+mix(rise*wild,${HELD.toFixed(3)}+rise*.5*(a+b+sqrt((a-b)*(a-b)+.08)),u);return p.y<${SHAPED.z}.?uplandAt(p,floorAt,bank):floorAt+made;}
 return .22+rise*wild+made;}
uniform vec2 uFlood;
float lowWater(float z){return z<${(weir.z + .2).toFixed(2)}?${weir.up.toFixed(3)}:${weir.down.toFixed(3)};}
float risen(float z,float by){return z<${(weir.z + .2).toFixed(2)}?by*.45:by;}
float waterAt(float z){return lowWater(z)+risen(z,uFlood.x);}
vec3 groundNormal(vec2 p){float h=groundAt(p);return normalize(vec3(h-groundAt(p+vec2(.3,0.)),.3,h-groundAt(p+vec2(0.,.3))));}
`;
// Painted ground plan (see land.js): r grass, g bare earth, b fallen petals. Covers x -64..64, z -76..52.
export const layoutGLSL = `
uniform sampler2D uLayout;
vec4 layoutAt(vec2 p){vec2 q=(p+vec2(64.,76.))/128.;return texture2D(uLayout,clamp(q,.002,.998));}
// Past the plan there is only grass, the bus road going on down the valley (roadX in village/plan.js), and up the valley the trail to the bell.
vec4 beyondPlan(vec2 p){if(p.y<0.){vec2 t=trodden(p);return vec4(t.y,t.x,0.,1.);}
 float road=smoothstep(2.1,1.1,abs(p.x-41.6+5.5*sin((p.y-50.)*.035)))*smoothstep(38.,42.,p.y);return vec4(1.-road,road,0.,1.);}
`;
export const layout = { uLayout: { value: null }, ...terrain };
