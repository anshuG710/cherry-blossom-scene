import * as THREE from 'three';
import { build } from './performance.js';
import { shared } from './shared.js';

// Sun shadows the way the sun casts them: sharp where a post meets the ground, soft at the far end of the same shadow.
//
// Each pixel looks for whatever stands between it and the sun, measures how far away that is, and softens the edge by
// that much. Most pixels never get that far: a small map of the nearest and farthest shadow caster in every
// neighbourhood tells at a single look that a place is fully lit or fully shaded.
const CELLS = 128;                                             // neighbourhoods along each side of the shadow map
const WIDEST = .0072;                                          // the softest edge, as a share of the map's width (about half a metre each way)
const taps = tier => build.lite ? [7, 16] : tier === 2 ? [10, 22] : [8, 14];

// Computers turn the pattern from pixel to pixel and let neighbours share what they found. On a phone's larger pixels that
// shows as blocks and dots, so there every pixel uses the same, fuller pattern. Only the edges of shadows pay for it.
const turnGLSL = '6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))', shareGLSL = 'vec2 odd=mod(floor(gl_FragCoord.xy),2.)-.5;lit-=dFdx(lit)*odd.x;lit-=dFdy(lit)*odd.y;';

/** Replace three.js's shadow lookup. `light.shadow.radius` now says how fast an edge softens with distance. */
export function softShadowGLSL(tier) {
  const [search, soften] = taps(tier);
  return `uniform sampler2D uBlock;
float shadeDepth(sampler2D map,vec2 q){return unpackRGBAToDepth(texture2D(map,q));}
vec2 shadeDisc(float i,float count,float turn){float r=sqrt((i+.5)/count),a=i*2.39996323+turn;return vec2(cos(a),sin(a))*r;}
float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
 vec3 q=shadowCoord.xyz/shadowCoord.w,dx=dFdx(q),dy=dFdy(q);q.z+=shadowBias;float lit=1.;
 // A shadow thinner than a pixel has to spread over the whole pixel, or it breaks up into blocks.
 float step1=max(length(dx.xy),length(dy.xy)),least=clamp(step1*.75,.9/shadowMapSize.x,${WIDEST.toFixed(4)}*.8);
 if(q.x>.0&&q.x<1.&&q.y>.0&&q.y<1.&&q.z<1.){
  // How the surface itself leans in the shadow map, so a slope does not shade itself.
  float det=dx.x*dy.y-dx.y*dy.x;vec2 lean=abs(det)>1e-13?vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det:vec2(0.);lean=clamp(lean,-2.2,2.2);
  vec4 block=texture2D(uBlock,q.xy);float nearest=block.r+block.g/255.,farthest=block.b+block.a/255.,slack=(abs(lean.x)+abs(lean.y))*${WIDEST.toFixed(4)}+.0001;
  if(q.z+slack>nearest){
   if(q.z-slack>farthest)lit=0.;
   else{
    float turn=${build.lite ? '.4' : turnGLSL},sum=0.,found=0.;
    for(int i=0;i<${search};i++){vec2 o=shadeDisc(float(i),${search}.,turn)*${WIDEST.toFixed(4)};float z=shadeDepth(shadowMap,q.xy+o);if(z<q.z+dot(lean,o)){sum+=z;found+=1.;}}
    if(found>0.){
     float wide=clamp((q.z-sum/found)*shadowRadius,least,${WIDEST.toFixed(4)});lit=0.;
     for(int i=0;i<${soften};i++){vec2 o=shadeDisc(float(i),${soften}.,turn+1.7)*wide;lit+=step(q.z+dot(lean,o),shadeDepth(shadowMap,q.xy+o));}
     lit/=${soften}.;
    }
   }
  }
  vec2 rim=min(q.xy,1.-q.xy);lit=mix(1.,lit,smoothstep(0.,.03,min(rim.x,rim.y)));
 }
 ${build.lite ? '' : shareGLSL}
 return mix(1.,clamp(lit,0.,1.),shadowIntensity);
}
`;
}
export function installSoftShadows(tier) {
  const chunks = THREE.ShaderChunk, chunk = chunks.shadowmap_pars_fragment; if (chunk.includes('uBlock')) return;
  const from = chunk.indexOf('float getShadow('), to = chunk.indexOf('vec2 cubeToUV(', from);
  chunks.shadowmap_pars_fragment = chunk.slice(0, from) + softShadowGLSL(tier) + chunk.slice(to);
}

/** Keeps the map of nearest and farthest casters in step with the sun's shadow map. */
export function makeOccluders(renderer, sun) {
  const target = new THREE.WebGLRenderTarget(CELLS, CELLS, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const wide = new THREE.WebGLRenderTarget(CELLS, CELLS, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  shared.uBlock.value = wide.texture;
  const vertexShader = 'void main(){gl_Position=vec4(position.xy,0.,1.);}', split = 'vec2 split(float v){v=clamp(v,0.,1.)*255.;return vec2(floor(v)/255.,fract(v));}';
  const pass = (fragmentShader, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...(defines && { defines }), depthTest: false, depthWrite: false, toneMapped: false });
  const gather = pass(`#include <packing>\nuniform highp sampler2D map;${split}
    void main(){ivec2 at=ivec2(gl_FragCoord.xy)*CELL;float low=1.,high=0.;for(int y=0;y<CELL;y++)for(int x=0;x<CELL;x++){float z=unpackRGBAToDepth(texelFetch(map,at+ivec2(x,y),0));low=min(low,z);high=max(high,z);}
     // Round outwards, so a caster is never missed.
     gl_FragColor=vec4(split(low-.00002),split(high+.00002));}`, { map: { value: null } }, { CELL: 12 });
  const spread = pass(`uniform sampler2D map;void main(){vec4 best=vec4(0.);float low=2.,high=-1.;ivec2 at=ivec2(gl_FragCoord.xy);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec4 c=texelFetch(map,clamp(at+ivec2(x,y),ivec2(0),ivec2(${CELLS - 1})),0);float a=c.r+c.g/255.,b=c.b+c.a/255.;if(a<low){low=a;best.rg=c.rg;}if(b>high){high=b;best.ba=c.ba;}}gl_FragColor=best;}`, { map: { value: target.texture } });
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), gather), flat = new THREE.Camera(), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  return {
    /** Call after a frame that redrew the shadow map. */
    update() {
      const map = sun.shadow.map?.texture; if (!map) return; const cell = Math.round(sun.shadow.mapSize.x / CELLS);
      if (gather.defines.CELL !== cell) { gather.defines.CELL = cell; gather.needsUpdate = true; }
      const before = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, due = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      gather.uniforms.map.value = map; quad.material = gather; renderer.setRenderTarget(target); renderer.render(stage, flat);
      quad.material = spread; renderer.setRenderTarget(wide); renderer.render(stage, flat); renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = due;
    },
  };
}
