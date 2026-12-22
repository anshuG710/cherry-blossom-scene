import * as THREE from 'three';
import { build } from './performance.js';
import assets from './assets/blender/geometry.json' with { type: 'json' };

const textures=new Map(),geometries=new Map();
export function assetGeometry(name){
  if(!geometries.has(name)){
    const geometry=new THREE.BufferGeometryLoader().parse(assets[name]);
    geometry.computeBoundingSphere();geometries.set(name,geometry);
  }
  return geometries.get(name);
}
export function surfaceTexture(name){
  if(!textures.has(name)){
    const texture=new THREE.TextureLoader().load(assets.textures[name]);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;
    if(name.endsWith('color'))texture.colorSpace=THREE.SRGBColorSpace;
    textures.set(name,texture);
  }
  return textures.get(name);
}
export function woodMaterial(color='#ae8963'){
  return new THREE.MeshStandardMaterial({color,map:surfaceTexture('wood-color'),
    bumpMap:surfaceTexture('wood-height'),bumpScale:.025,roughness:.79,
    roughnessMap:surfaceTexture('wood-height')});
}

// World coordinates keep microdetail continuous across merged banks and rocks.
export function groundDetail(material,scale=1.6,strength=.09){
  material.bumpMap=surfaceTexture('earth-height');material.bumpScale=strength;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 surfacePosition;')
      .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 surfacePoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          surfacePoint=instanceMatrix*surfacePoint;
        #endif
        surfacePosition=(modelMatrix*surfacePoint).xyz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 surfacePosition;')
      .replace('#include <normal_fragment_maps>',`vec2 detailUv=surfacePosition.xz*${scale.toFixed(3)};
        vec2 du=dFdx(detailUv),dv=dFdy(detailUv);
        float height=texture2D(bumpMap,detailUv).r;
        float hx=texture2D(bumpMap,detailUv+du).r-height;
        float hy=texture2D(bumpMap,detailUv+dv).r-height;
        normal=perturbNormalArb(-vViewPosition,normal,vec2(hx,hy)*bumpScale,faceDirection);`)
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.87+.2*texture2D(bumpMap,surfacePosition.xz*.17).r;');
  };
  material.customProgramCacheKey=()=>`ground-detail-${scale}`;
  return material;
}

// ── Photographed surfaces ────────────────────────────────────────────────────
// main.js registers the scans; the Node checks run without them and get plain colours.
let scans = null;
export function useScans(assets) { scans = assets; }
export const scanMap = (name, kind = 'color') => scans?.[kind]?.[name] ?? null;

/** Normal maps carry x and y in red and green, and roughness in blue. */
export function packedNormals(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*texture2D(normalMap,vNormalMapUv).b,.04,1.);')
    .replace('#include <normal_fragment_maps>', `
      vec3 mapN;mapN.xy=(texture2D(normalMap,vNormalMapUv).xy*2.-1.)*normalScale;mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));
      normal=normalize(tbn*mapN);`);
}
/** A PBR material from one of the scans. `size` is metres per repeat when the geometry's uvs are in metres. */
export function scan(name, { color = '#ffffff', size = 1, roughness = 1, normal = 1, metalness = 0, ...rest } = {}) {
  const map = scanMap(name), normalMap = scanMap(name, 'normal');
  if (!map) return new THREE.MeshStandardMaterial({ color, roughness: Math.min(1, roughness), metalness, ...rest });
  const material = build.lite ? new THREE.MeshLambertMaterial({ color, map: map.clone(), ...rest }) : new THREE.MeshStandardMaterial({ color, map: map.clone(), roughness, metalness, ...rest });
  material.map.repeat.set(1 / size, 1 / size);
  if (normalMap) {
    material.normalMap = normalMap.clone(); material.normalMap.repeat.copy(material.map.repeat); material.normalScale.setScalar(normal);
    material.onBeforeCompile = packedNormals; material.userData.shaderKey = 'scan';
    material.customProgramCacheKey = () => material.userData.shaderKey;
  }
  return material;
}

let grain = 0;
/** A box whose uvs are in metres with the wood grain (u) running along its longest side. */
export function beam(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), { position: p, normal: n, uv } = g.attributes, long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  const shift = (grain = (grain + .381966) % 1) * 3, get = [i => p.getX(i), i => p.getY(i), i => p.getZ(i)];
  for (let i = 0; i < p.count; i++) {
    const axis = Math.abs(n.getX(i)) > .5 ? 0 : Math.abs(n.getY(i)) > .5 ? 1 : 2, others = [0, 1, 2].filter(k => k !== axis);
    const along = others.includes(long) ? long : others[0], across = others.find(k => k !== along);
    uv.setXY(i, get[along](i) + shift, get[across](i) + shift * 1.7);
  }
  return g;
}
