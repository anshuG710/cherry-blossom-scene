import * as THREE from 'three';
import { build } from './performance.js';
import { shared, hazeGLSL, hazeFor, windGLSL } from './shared.js';

// Pollen and dust adrift in the air around the visitor. A mote is only visible while the sun is on it, so they sparkle
// inside the beams between the branches and vanish in the shade; looking towards the sun they are at their brightest.
// The cloud is a box that wraps around wherever the camera looks, and all of its motion happens on the GPU.
export function makeMotes(scene, tier) {
  const count = build.lite ? 320 : [500, 900, 1800][tier], seeds = new Float32Array(count * 4); let s = 90127;
  for (let i = 0; i < seeds.length; i++) { s = (1664525 * s + 1013904223) >>> 0; seeds[i] = s / 4294967296; }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); geometry.setAttribute('seed4', new THREE.BufferAttribute(seeds, 4));
  const amount = { value: 0 }, centre = { value: new THREE.Vector3() };
  const material = new THREE.ShaderMaterial({ name: 'motes', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...hazeFor(), uTime: shared.uTime, uWind: shared.uWind, uSun: shared.uSun, uShade: shared.uShade, uShadeAt: shared.uShadeAt, uView: shared.uView, amount, centre },
    vertexShader: `#define QUICK_FOG
      attribute vec4 seed4;uniform vec3 centre,uSun;uniform float amount,uView;uniform highp sampler2D uShade;uniform mat4 uShadeAt;varying vec3 vGlow;${windGLSL}${hazeGLSL}
      #include <packing>
      void main(){
        vec3 box=vec3(20.,8.,20.),p=seed4.xyz*box;float t=uTime*(.35+seed4.w*.4);
        p+=vec3(sin(t+seed4.y*40.)*.55+sin(t*.37+seed4.z*17.)*1.1,sin(t*.71+seed4.x*50.)*.45-uTime*.02,cos(t*.83+seed4.z*40.)*.55+cos(t*.31+seed4.x*13.)*1.1)+windAt(centre.xz*.2)*vec3(1.,.4,1.)*uTime*.12;
        p=mod(p-centre+box*.5,box)-box*.5+centre;vec3 look=p-cameraPosition;float d=length(look);
        vec4 c=uShadeAt*vec4(p,1.);vec3 q=c.xyz/c.w;float lit=q.x>.01&&q.y>.01&&q.x<.99&&q.y<.99&&q.z<1.?step(q.z-.0008,unpackRGBAToDepth(textureLod(uShade,q.xy,0.))):1.;
        float mu=dot(look/max(d,.01),uSunDir),ahead=.16+1.1*pow(max(mu*.5+.5,0.),9.),edge=smoothstep(10.,6.5,d)*smoothstep(.35,1.1,d);
        // A mote is smaller than a pixel until it drifts close; then it swells into a soft disc, as through a lens.
        float width=.0052*(.6+seed4.w)*uView/max(d,.2),drawn=clamp(width,1.6,9.),flicker=.55+.45*sin(uTime*(.8+seed4.x*1.7)+seed4.y*40.);
        vGlow=uSun*lit*ahead*edge*flicker*amount*min(1.,width*width/(drawn*drawn))*min(1.,9./(drawn*drawn));
        gl_PointSize=drawn+1.;gl_Position=dot(vGlow,vec3(1.))>.004?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 vGlow;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vGlow*smoothstep(1.,.25,r),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const points = new THREE.Points(geometry, material); points.name = 'motes'; points.frustumCulled = false; points.layers.set(2); points.renderOrder = 6; scene.add(points);
  return { points, amount, update(camera, target) {
    centre.value.copy(camera.position); const far = camera.position.distanceTo(target); if (far > .01) centre.value.lerp(target, Math.min(5.5, far) / far); centre.value.y = Math.max(centre.value.y, 3); points.visible = amount.value > .01;
  } };
}
