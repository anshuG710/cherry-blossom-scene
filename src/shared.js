import * as THREE from 'three';

// Uniforms every shader in the valley reads by reference: update once, seen everywhere.
export const shared = {
  uTime: { value: 0 }, uWind: { value: .55 }, uWet: { value: 0 }, uRain: { value: 0 }, uPetals: { value: 1 },
  uPress: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) },   // people pressing the grass down: x, z, strength
  uSunDir: { value: new THREE.Vector3(-.4, .3, -.8).normalize() }, uSunColor: { value: new THREE.Color(1, 1, 1) },
  uHaze: { value: new THREE.Color('#b9c4d6') }, uGlow: { value: new THREE.Color('#ffd9b0') },
  uAir: { value: new THREE.Vector4(.0016, .0, .16, 1) },      // haze density, mist density, mist falloff, glow amount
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
