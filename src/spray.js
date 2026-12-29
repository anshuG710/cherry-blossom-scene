// Drops of water: thrown up by a float, a tail, a swimmer's head or a child's hands, or running off whatever is lifted out.
import * as THREE from 'three';
import { shared } from './shared.js';

/** `most` drops at once. `parent` is where they are drawn, in the valley's own metres. */
export function makeSpray(parent, most) {
  const p = new Float32Array(most * 3), v = new Float32Array(most * 3), size = new Float32Array(most), life = new Float32Array(most); let next = 0, live = 0;
  const mesh = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('size', new THREE.BufferAttribute(size, 1)), new THREE.ShaderMaterial({ name: 'drops', transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color() }, uView: shared.uView },
    vertexShader: 'attribute float size;uniform float uView;varying float fade;void main(){vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float px=size*projectionMatrix[1][1]*uView*.5/max(.1,-p.z);fade=min(1.,px/1.6);gl_PointSize=max(1.6,px);if(size<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
    fragmentShader: 'uniform vec3 tint;varying float fade;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;float lit=.55+1.1*smoothstep(.24,.0,length(q+vec2(.12,.14)))+.5*smoothstep(.3,.5,r);gl_FragColor=vec4(tint*lit,fade*smoothstep(.5,.38,r)*.85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'drops'; parent.add(mesh);
  const one = (x, y, z, vx, vy, vz, wide, long) => { const k = next = (next + 1) % most; p.set([x, y, z], k * 3); v.set([vx, vy, vz], k * 3); size[k] = wide; life[k] = long; live = Math.max(live, long + .1); };
  return {
    mesh,
    /** Throw up `count` drops from a point; `toward`, if there is one, is where they are flung: x and z, metres a second. */
    splash(x, y, z, count, force = 1, spread = .1, toward = null) { for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, out = Math.random() ** .6; one(x + Math.cos(a) * spread * out, y, z + Math.sin(a) * spread * out, Math.cos(a) * out * 1.1 * force + (toward?.x ?? 0) * (.5 + Math.random() * .7), (1.0 + Math.random() * 1.9) * force, Math.sin(a) * out * 1.1 * force + (toward?.z ?? 0) * (.5 + Math.random() * .7), .008 + .017 * Math.random() ** 2, 1.6); } },
    /** A single drop lets go. */
    drip(at) { one(at.x, at.y, at.z, 0, -.1, 0, .010, 1.2); },
    /** `brim` is how high the water stands where they fall; `landed(x, z)` hears of the bigger ones. */
    update(dt, brim, landed) {
      mesh.visible = live > 0; if (!mesh.visible) return; live -= dt;
      for (let k = 0; k < most; k++) { if (life[k] <= 0) continue; life[k] -= dt; const i = k * 3; v[i + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) p[i + j] += v[i + j] * dt; if (life[k] <= 0 || p[i + 1] < brim) { if (p[i + 1] < brim && size[k] > .02) landed?.(p[i], p[i + 2]); life[k] = 0; size[k] = 0; } }
      mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.size.needsUpdate = true;
    },
    clear() { life.fill(0); size.fill(0); live = 0; mesh.visible = false; },
    /** They take the colour of the hour. */
    light(ambient, sun) { mesh.material.uniforms.tint.value.setRGB(ambient.r * .8 + sun.r * .35, ambient.g * .8 + sun.g * .35, ambient.b * .8 + sun.b * .35); },
  };
}
