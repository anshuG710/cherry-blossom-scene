import * as THREE from 'three';

// Uniforms every shader in the valley reads by reference: update once, seen everywhere.
export const shared = {
  uTime: { value: 0 }, uWind: { value: .55 }, uWet: { value: 0 }, uRain: { value: 0 }, uPetals: { value: 1 },
  uSight: { value: new THREE.Vector4(0, 0, 0, 0) },                                  // where the walking visitor's head is, and how far blossoms part
  uPress: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) },   // people pressing the grass down: x, z, strength
  uSunDir: { value: new THREE.Vector3(-.4, .3, -.8).normalize() }, uSunColor: { value: new THREE.Color(1, 1, 1) },
  uHaze: { value: new THREE.Color('#b9c4d6') }, uGlow: { value: new THREE.Color('#ffd9b0') },
  uAir: { value: new THREE.Vector4(.0016, .0, .16, 1) },      // haze density, mist density, mist falloff, glow amount
  uLampMap: { value: null }, uLamps: { value: 0 },             // every lantern in the valley, painted into one map
};

// The same moving wind field as weather.js, for vertex shaders.
export const windGLSL = `
uniform float uTime;uniform float uWind;
vec3 windAt(vec2 p){float angle=uTime*.23+sin(uTime*.17)*.65;float gust=uWind*(.75+.25*sin(uTime*1.1+p.x*.13+p.y*.09));
 float swirl=sin(p.x*.16-p.y*.12+uTime*.7)*.32;return vec3(cos(angle+swirl)*gust,sin(uTime*1.3+p.x*.3+p.y*.2)*gust*.13,sin(angle+swirl)*gust);}
`;
export const hashGLSL = `
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
`;

// Aerial perspective: land dissolves into the colour of the sky behind it, warmer toward the sun,
// with an optional low mist that pools over the river plain.
export const hazeGLSL = `
uniform vec3 uHaze;uniform vec3 uGlow;uniform vec4 uAir;uniform vec3 uSunDir;
vec3 applyHaze(vec3 c,vec3 toPoint){
 float d=length(toPoint);vec3 dir=toPoint/max(d,.001);
 float facing=pow(clamp(dot(dir,uSunDir)*.5+.5,0.,1.),7.);
 vec3 air=mix(uHaze,uGlow,facing*uAir.w);
 float clear=exp(-pow(d*uAir.x,1.18));
 float rise=clamp(dir.y*d*uAir.z,-20.,20.),shape=abs(rise)>.01?(1.-exp(-rise))/rise:1.;
 float mist=uAir.y*exp(-uAir.z*max(cameraPosition.y-1.,-2.))*d*shape;
 return mix(air,c,clear*exp(-min(mist,12.)));
}
`;
// Lantern light without a light source per lantern: a plan of the valley holds the warmth each one spills around
// it (colour in rgb, lamp height in a). Its slope tells which way the light comes from.
const LAMPS = { size: 256, span: 128, x: -64, z: -84 };
export function paintLamps(lamps) {
  const { size: S, span, x: x0, z: z0 } = LAMPS, k = S / span, sum = new Float32Array(S * S * 4), out = new Uint16Array(S * S * 4), half = THREE.DataUtils.toHalfFloat;
  for (const lamp of lamps) {
    const { x, y, z, power = 1, reach = 7, tall = 2.2, color = [1, .62, .30] } = lamp, X = (x - x0) * k, Z = (z - z0) * k, r = reach * k;
    for (let j = Math.max(0, Math.floor(Z - r)); j <= Math.min(S - 1, Z + r); j++) for (let i = Math.max(0, Math.floor(X - r)); i <= Math.min(S - 1, X + r); i++) {
      const d2 = ((i + .5 - X) ** 2 + (j + .5 - Z) ** 2) / (k * k), edge = 1 - d2 / (reach * reach); if (edge <= 0) continue;
      const e = power * edge * edge / (1 + d2 / (tall * tall)) ** 1.5, n = (j * S + i) * 4; for (let c = 0; c < 3; c++) sum[n + c] += e * color[c]; sum[n + 3] += e; out[n + 3] = 0; heights[n >> 2] = (heights[n >> 2] ?? 0) + e * y;
    }
  }
  for (let n = 0; n < S * S; n++) { for (let c = 0; c < 3; c++) out[n * 4 + c] = half(sum[n * 4 + c]); out[n * 4 + 3] = half(sum[n * 4 + 3] ? heights[n] / sum[n * 4 + 3] : 0); }
  const map = new THREE.DataTexture(out, S, S, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; shared.uLampMap.value = map; heights.length = 0; return map;
}
const heights = [];
const lampGLSL = `
uniform sampler2D uLampMap;uniform float uLamps;
vec3 lampLight(vec3 p,vec3 n){
 vec2 q=(p.xz-vec2(${LAMPS.x.toFixed(1)},${LAMPS.z.toFixed(1)}))/${LAMPS.span.toFixed(1)};if(q.x<.004||q.y<.004||q.x>.996||q.y>.996)return vec3(0.);
 vec4 c=texture2D(uLampMap,q);if(c.r<.0005)return vec3(0.);
 float gx=texture2D(uLampMap,q+vec2(.006,0.)).r-texture2D(uLampMap,q-vec2(.006,0.)).r,gz=texture2D(uLampMap,q+vec2(0.,.006)).r-texture2D(uLampMap,q-vec2(0.,.006)).r;
 float above=c.a-p.y;vec3 way=normalize(vec3(gx,c.r*(.35+.35*clamp(above,-1.,1.)),gz)+1e-5);
 return c.rgb*(.25+.75*clamp(dot(n,way)*.6+.4,0.,1.))*exp(-pow(max(0.,-above),2.)*.16-pow(max(0.,above-2.6),2.)*.1)*uLamps;}
`;
const hazeUniforms = ['uHaze', 'uGlow', 'uAir', 'uSunDir'];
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
      if (lit) extend(material, 'lamps', pick(['uLampMap', 'uLamps']), shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${lampGLSL}`)
          .replace('#include <opaque_fragment>', 'if(uLamps>.001)outgoingLight+=diffuseColor.rgb*lampLight(cameraPosition+(vec4(vHaze,0.)*viewMatrix).xyz,inverseTransformDirection(normal,viewMatrix));\n#include <opaque_fragment>');
      });
      extend(material, 'haze', pick(hazeUniforms), shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaze;')
          .replace('#include <fog_vertex>', 'vHaze=mvPosition.xyz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaze;' + (shader.fragmentShader.includes('uniform vec3 uSunDir;') ? hazeGLSL.replace('uniform vec3 uSunDir;', '') : hazeGLSL))
          .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=applyHaze(gl_FragColor.rgb,(vec4(vHaze,0.)*viewMatrix).xyz);\n#include <tonemapping_fragment>')
          .replace('#include <fog_fragment>', '');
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
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uThrough;')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        `float facingSun=dot(geometryNormal,directLight.direction);
         vec3 soft=directLight.color*(max(0.,(facingSun+.35)/1.35)*.82);
         float through=max(0.,.35-facingSun*.65)*(.45+.9*pow(max(0.,dot(-geometryViewDir,directLight.direction)),4.));
         reflectedLight.directDiffuse += (soft+directLight.color*uThrough*through) * BRDF_Lambert( material.diffuseColor );`));
  });
}

// The valley floor of landscape.js in GLSL, so blades and pebbles can place themselves on the GPU.
export const valleyGLSL = `
float riverX(float z){return 5.+6.*sin(z*.031+.4)+2.2*sin(z*.081);}
float riverSlope(float z){return .186*cos(z*.031+.4)+.1782*cos(z*.081);}
float riverWidth(float z){return 3.6+1.5*(sin(z*.024+1.)+1.);}
float bankAt(vec2 p){return abs(p.x-riverX(p.y))-riverWidth(p.y);}
float rolling(vec2 p){return sin(p.x*.21+sin(p.y*.13))*cos(p.y*.19)+.45*sin(p.x*.63+p.y*.37)+.18*cos(p.x*1.4-p.y*.87);}
float groundAt(vec2 p){return .22+min(1.,max(0.,bankAt(p))*.35)*(1.25+rolling(p)*.52+max(0.,-p.y-22.)*.033);}
vec3 groundNormal(vec2 p){float h=groundAt(p);return normalize(vec3(h-groundAt(p+vec2(.3,0.)),.3,h-groundAt(p+vec2(0.,.3))));}
`;
// Painted ground plan (see land.js): r grass, g bare earth, b fallen petals. Covers x -64..64, z -76..52.
export const layoutGLSL = `
uniform sampler2D uLayout;
vec4 layoutAt(vec2 p){vec2 q=(p+vec2(64.,76.))/128.;return texture2D(uLayout,clamp(q,.002,.998));}
`;
export const layout = { uLayout: { value: null } };
