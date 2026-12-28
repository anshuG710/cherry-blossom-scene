// A rainbow stands where the last rain falls and the sun is out again: forty-two degrees around the shadow of one's own head.
// So it is always behind whoever looks at the sun, sinks as the sun climbs, and nobody ever comes nearer to it.
import * as THREE from 'three';
import { shared } from './shared.js';

const rad = THREE.MathUtils.degToRad, FAR = 58;                  // houses and trees stand before it, the hills behind the rain
/** `update` returns how much of it there is to see, 0 to 1. */
export function makeRainbow(scene) {
  const across = [38.6, 40, 41, 42.2, 43.4, 45, 49, 50.6, 52, 53.6, 55.4], round = 96, at = [], angle = [], index = [];
  for (let i = 0; i <= round; i++) for (const a of across) { const turn = i / round * Math.PI * 2; at.push(Math.sin(rad(a)) * Math.cos(turn) * FAR, Math.sin(rad(a)) * Math.sin(turn) * FAR, Math.cos(rad(a)) * FAR); angle.push(a); }
  for (let i = 0; i < round; i++) for (let k = 0; k < across.length - 1; k++) { const p = i * across.length + k, q = p + across.length; index.push(p, p + 1, q, q, p + 1, q + 1); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geometry.setAttribute('angle', new THREE.Float32BufferAttribute(angle, 1)); geometry.setIndex(index);
  const uniforms = { light: { value: new THREE.Color() }, uTime: shared.uTime };
  const material = new THREE.ShaderMaterial({ name: 'rainbow', uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute float angle;varying float vAngle;varying vec3 vWay;void main(){vAngle=angle;vec4 w=modelMatrix*vec4(position,1.);vWay=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying float vAngle;varying vec3 vWay;uniform vec3 light;uniform float uTime;
      // Red outside, violet inside; every colour overlaps its neighbours, so it stays pale as it is in the sky.
      vec3 bands(float t){vec3 q=vec3(t-.80,t-.50,t-.20);vec3 c=exp(-q*q*vec3(20.,17.,18.));c.r+=.16*exp(-pow((t-.02)*7.,2.));return c;}
      void main(){vec3 way=normalize(vWay);vec3 c=bands((vAngle-40.4)/2.0)*smoothstep(39.2,40.4,vAngle)*smoothstep(43.2,42.3,vAngle);
       c+=bands(1.-(vAngle-50.4)/3.2)*.30*smoothstep(49.2,50.6,vAngle)*smoothstep(54.6,53.4,vAngle);
       // Showers drift through: here it is bright, there it thins out. Towards the ground there is more rain to look through.
       float drift=.72+.28*sin(atan(way.x,-way.z)*5.+uTime*.05)*sin(way.y*9.-uTime*.03);
       gl_FragColor=vec4(c*light*drift*mix(1.,.55,smoothstep(.0,.6,way.y))*smoothstep(-.12,.02,way.y),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'rainbow'; mesh.frustumCulled = false; mesh.visible = false; mesh.layers.set(2); mesh.renderOrder = 6; scene.add(mesh);
  const anti = new THREE.Vector3(), ahead = new THREE.Vector3(), to = new THREE.Vector3(); let damp = 0, much = 0;
  return {
    mesh, get much() { return much; },
    /** Can one see it from here, looking where one looks now? */
    before(camera) { camera.getWorldDirection(to); return to.x * anti.x + to.z * anti.z > .35 * Math.hypot(anti.x, anti.z); },
    /** `rain`, `cover`: 0 to 1; `sun`: its light; `season`: rainbows hide at the end of November, and winter has none. */
    update(dt, camera, { rain, cover, night, sun, season = 1, direction }) {
      damp = rain > damp ? rain : damp * Math.exp(-dt / 95); const high = Math.asin(direction.y) / Math.PI * 180, s = THREE.MathUtils.smoothstep;
      much += (s(damp, .12, .55) * s(1 - cover, .25, .8) * (1 - s(high, 34, 41)) * s(high, 2, 6) * (1 - night) * season - much) * (1 - Math.exp(-dt / 5));
      mesh.visible = much > .01; if (!mesh.visible) return much;
      anti.copy(direction).negate(); mesh.position.copy(camera.position); mesh.quaternion.setFromUnitVectors(ahead.set(0, 0, 1), anti); uniforms.light.value.copy(sun).multiplyScalar(much); return much;
    },
  };
}
