import * as THREE from 'three';
import { build } from './performance.js';
import { shared, valleyGLSL } from './shared.js';

// Fog with a body: the space in front of the camera is cut into a grid of cells, far ones deeper than near ones. For
// every cell this works out how much mist, river steam and dust hangs there (drifting noise), and how much light it
// catches: sunlight where the shadow map says the sun gets through, skylight, lanterns and the lamp under the cherry.
// A second pass adds the cells up from the eye outwards. Every material then reads its fog from that one small picture
// (`hazeAt` in shared.js), so shafts of light fall correctly in front of, between and behind leaves, water and people.
const NEAR = .6, FAR = 120;

export function makeAir(renderer, tier) {
  const slices = build.lite ? 24 : 32, columns = build.lite ? 6 : 8, rows = slices / columns, looks = build.lite ? 2 : 4, cells = build.lite ? 3000 : tier === 2 ? 6400 : 4400;
  const options = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, scattered = new THREE.WebGLRenderTarget(1, 1, options), gathered = new THREE.WebGLRenderTarget(1, 1, options);
  const grid = shared.uFogGrid.value, reach = shared.uFogReach.value; grid.set(1, 1, columns, rows); reach.set(NEAR, FAR, slices / Math.log(FAR / NEAR), 0);
  shared.uFog.value = gathered.texture;
  const eye = { value: new THREE.Vector3() }, corner = { value: new THREE.Vector3() }, across = { value: new THREE.Vector3() }, upward = { value: new THREE.Vector3() };
  const drift = { value: new THREE.Vector2() }, dust = { value: 0 }, steam = { value: 0 }, lamp = { value: 1 };
  const vertexShader = 'void main(){gl_Position=vec4(position.xy,0.,1.);}', common = `
    #define SLICES ${slices}.
    uniform vec4 uFogGrid;uniform vec4 uFogReach;
    float sliceAt(float k){return uFogReach.x*exp(k/uFogReach.z);}                 // where slice k begins, in metres from the eye
    vec3 cellAt(){vec2 tile=floor(gl_FragCoord.xy/uFogGrid.xy);return vec3((gl_FragCoord.xy-tile*uFogGrid.xy)/uFogGrid.xy,tile.y*uFogGrid.z+tile.x);}`;
  const scatter = new THREE.ShaderMaterial({ name: 'light in the air', vertexShader, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uFogGrid: shared.uFogGrid, uFogReach: shared.uFogReach, uAir: shared.uAir, uHaze: shared.uHaze, uGlow: shared.uGlow, uSun: shared.uSun, uSunDir: shared.uSunDir, uNoise: shared.uNoise, uShade: shared.uShade, uShadeAt: shared.uShadeAt, uLampMap: shared.uLampMap, uLamps: shared.uLamps, uUplight: shared.uUplight, uLampArea: shared.uLampArea, eye, corner, across, upward, drift, dust, steam, lamp },
    fragmentShader: `${common}
      #include <packing>
      uniform vec4 uAir;uniform vec3 uHaze,uGlow,uSun,uSunDir;uniform sampler2D uNoise,uShade,uLampMap;uniform mat4 uShadeAt;uniform float uLamps;uniform vec4 uUplight;uniform vec3 uLampArea;
      uniform vec3 eye,corner,across,upward;uniform vec2 drift;uniform float dust,steam,lamp;${valleyGLSL}
      // Billows: slow large shapes bend the small ones, so the mist curls instead of sliding past like a picture.
      float billow(vec3 p){vec2 q=p.xz+drift;vec4 wide=texture2D(uNoise,(q*.55+p.y*vec2(1.3,-.9))*.0061);vec2 bend=(wide.ab-.5)*9.;vec4 fine=texture2D(uNoise,(q*1.25+bend+p.y*vec2(-1.7,1.1))*.0113);
       return wide.a*.42+wide.b*.20+fine.a*.24+fine.b*.14;}
      float sunAt(vec3 p){vec4 c=uShadeAt*vec4(p,1.);vec3 q=c.xyz/c.w;if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.)return 1.;float lit=step(q.z-.0008,unpackRGBAToDepth(texture2D(uShade,q.xy)));vec2 rim=min(q.xy,1.-q.xy);return mix(1.,lit,smoothstep(.01,.06,min(rim.x,rim.y)));}
      void main(){
        vec3 at=cellAt();if(at.z>=SLICES){gl_FragColor=vec4(0.);return;}
        vec3 dir=normalize(corner+across*at.x+upward*at.y);float from=at.z<.5?.05:sliceAt(at.z),to=sliceAt(at.z+1.);
        float mu=dot(dir,uSunDir),facing=pow(clamp(mu*.5+.5,0.,1.),7.),turn=fract(52.9829189*fract(dot(floor(at.xy*uFogGrid.xy),vec2(.06711056,.00583715))+at.z*.137));
        // Light leans forward through mist: strongest when looking towards the sun.
        float ahead=.0383/pow(max(1.5184-1.44*mu,.02),1.5),round=.0796;vec3 sum=vec3(0.);float thick=0.;
        for(int i=0;i<${looks};i++){
          float d=from*pow(to/from,(float(i)+turn)/${looks}.);vec3 p=eye+dir*d;
          float cloud=smoothstep(.34,.68,billow(p))*1.9+.06,height=exp(-uAir.z*max(p.y-1.,-2.));
          float mist=uAir.y*height*cloud;                                            // the weather's own mist
          mist+=steam*exp(-max(bankAt(p.xz),0.)*.30-max(p.y-.2,0.)*.85)*cloud;     // breath of the river on a cool morning
          float motes=dust*exp(-max(p.y-1.,0.)*.035)*(.55+.45*cloud),all=mist+motes,sun=uSun.r+uSun.g+uSun.b>.001?sunAt(p):1.;
          vec3 light=mix(uHaze,uGlow,facing*uAir.w*sun)*(.62+.38*sun)*mist+uHaze*motes*.55;
          light+=uSun*sun*(motes*(ahead+round*.35)+mist*(ahead*.10+round*.10));
          if(uLamps>.001){vec2 q=(p.xz-uLampArea.xy)/uLampArea.z;if(q.x>.004&&q.y>.004&&q.x<.996&&q.y<.996){vec4 c=texture2D(uLampMap,q);float off=p.y-c.a;light+=c.rgb*exp(-off*off*.22)*uLamps*lamp*all*1.9;}}
          if(uUplight.w>.01){vec3 way=p-uUplight.xyz;float r=length(way);light+=vec3(1.,.77,.62)*uUplight.w*exp(-r*.10)/(1.6+r*r)*smoothstep(-.1,.5,way.y/max(r,.01))*all*lamp*.9;}
          sum+=light;thick+=all;
        }
        gl_FragColor=vec4(sum,thick)/${looks}.;
      }` });
  const gather = new THREE.ShaderMaterial({ name: 'air added up', vertexShader, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uFogGrid: shared.uFogGrid, uFogReach: shared.uFogReach, map: { value: scattered.texture } },
    fragmentShader: `${common}uniform sampler2D map;
      void main(){
        vec3 at=cellAt();float clear=1.;vec3 sum=vec3(0.);vec2 size=1./(uFogGrid.xy*uFogGrid.zw),half2=.75/uFogGrid.xy,low=.5/uFogGrid.xy;
        for(float k=0.;k<SLICES;k++){
          if(k>at.z)break;vec2 tile=vec2(mod(k,uFogGrid.z),floor(k/uFogGrid.z));vec4 c=vec4(0.);
          for(int j=0;j<4;j++){vec2 o=vec2(j==0||j==3?1.:-1.,j<2?1.:-1.)*(j==0||j==2?half2:half2.yx*vec2(uFogGrid.y/uFogGrid.x,uFogGrid.x/uFogGrid.y));c+=textureLod(map,(tile+clamp(at.xy+o,low,1.-low))/uFogGrid.zw,0.);}
          c*=.25;float from=k<.5?0.:sliceAt(k),deep=c.a*(sliceAt(k+1.)-from),pass=exp(-deep);
          sum+=clear*(deep>1e-5?c.rgb/max(c.a,1e-7)*(1.-pass):vec3(0.));clear*=pass;
        }
        gl_FragColor=vec4(sum,clear);
      }` });
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), scatter), flat = new THREE.Camera(), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  let shape = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), view = new THREE.Matrix4();
  function size(aspect) {
    if (Math.abs(aspect - shape) < .01) return; shape = aspect; const w = Math.max(16, Math.round(Math.sqrt(cells * aspect))), h = Math.max(16, Math.round(cells / w));
    grid.x = w; grid.y = h; scattered.setSize(w * columns, h * rows); gathered.setSize(w * columns, h * rows);
  }
  return {
    scattered, gathered, drift, dust, steam, lamp,
    /** Keep the reflection out of it: the river's own camera sees the plain haze. */
    pause(on) { reach.w = on ? 0 : 1; },
    update(camera) {
      size(camera.aspect); camera.updateMatrixWorld(); reach.w = 1;
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom, e = camera.matrixWorld.elements; eye.value.setFromMatrixPosition(camera.matrixWorld);
      a.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect); b.set(e[4], e[5], e[6]).multiplyScalar(t);
      corner.value.set(-e[8], -e[9], -e[10]).sub(a).sub(b); across.value.copy(a).multiplyScalar(2); upward.value.copy(b).multiplyScalar(2);
      shared.uFogView.value.multiplyMatrices(camera.projectionMatrix, view.copy(camera.matrixWorld).invert());
      const before = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, due = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      quad.material = scatter; renderer.setRenderTarget(scattered); renderer.render(stage, flat);
      quad.material = gather; renderer.setRenderTarget(gathered); renderer.render(stage, flat); renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = due;
    },
  };
}
