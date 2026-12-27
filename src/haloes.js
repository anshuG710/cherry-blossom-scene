import * as THREE from 'three';

/** The soft glow around lanterns, all of them in one draw. Each lamp may bring its own `color` and `glow` (radius in metres). */
export function haloCards(lamps, name = 'haloes') {
  const position = [], corner = [], tint = [], index = [];
  lamps.forEach(({ x, y, z, color = [1, .77, .47], glow = .825 }, i) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { position.push(x, y, z); corner.push(a, b); tint.push(...color, glow); }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ name, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { shine: { value: 0 } },
    vertexShader: 'attribute vec2 corner;attribute vec4 tint;varying vec2 at;varying vec3 glow;void main(){at=corner;glow=tint.rgb;vec4 p=viewMatrix*vec4(position,1.);p.xy+=corner*tint.w;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float shine;varying vec2 at;varying vec3 glow;void main(){float r=length(at);gl_FragColor=vec4(glow,shine*exp(-r*r*7.)*pow(max(0.,1.-r),2.));}' }));
  mesh.renderOrder = 4; mesh.frustumCulled = false; mesh.visible = false; return mesh;   // after the river, or the water would paint over them
}
