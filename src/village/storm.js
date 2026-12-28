// Lightning over the hills: a branching bolt behind the ridges, the whole sky lit for a few beats, and thunder that
// arrives as late as the distance says it should.
import * as THREE from 'three';

export function makeStorm(scene) {
  const MOST = 420, position = new Float32Array(MOST * 12), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(Array.from({ length: MOST }, (_, i) => [i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2]).flat());
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 8.5, 12), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); material.userData.noHaze = true;
  const bolt = new THREE.Mesh(g, material); bolt.name = 'lightning'; bolt.frustumCulled = false; bolt.visible = false; bolt.layers.set(2); scene.add(bolt);
  const waiting = []; let age = 9, power = 0, n = 0; const beats = [0, .07, .16, .3];
  function limb(x, y, z, tx, ty, tz, wide, side, depth) {
    const steps = Math.max(5, Math.round(Math.hypot(tx - x, ty - y, tz - z) / 5)); let px = x, py = y, pz = z, ox = 0, oy = 0;
    for (let i = 1; i <= steps && n < MOST; i++) { const t = i / steps, still = i === steps ? 0 : 1; ox = ox * .72 + (Math.random() - .5) * 9 * still; oy = oy * .6 + (Math.random() - .5) * 3 * still; const qx = x + (tx - x) * t + side.x * ox, qz = z + (tz - z) * t + side.z * ox, qy = y + (ty - y) * t + oy, w = wide * (1 - t * .55); [[px, py, pz, -w], [px, py, pz, w], [qx, qy, qz, -w * .95], [qx, qy, qz, w * .95]].forEach(([a, b, c, s], k) => { position[n * 12 + k * 3] = a + side.x * s; position[n * 12 + k * 3 + 1] = b; position[n * 12 + k * 3 + 2] = c + side.z * s; }); n++;
      if (depth < 2 && Math.random() < .10) limb(qx, qy, qz, qx + side.x * (Math.random() - .5) * 90, qy - 20 - Math.random() * 50, qz + side.z * (Math.random() - .5) * 90, wide * .45, side, depth + 1); px = qx; py = qy; pz = qz; }
  }
  const api = {
    onThunder: null, light: 0,
    strike(strength, camera) {
      const view = camera.getWorldDirection(new THREE.Vector3()), away = 260 + Math.random() * 520, a = Math.atan2(view.x, view.z) + (Math.random() - .5) * 1.5, x = camera.position.x + Math.sin(a) * away, z = camera.position.z + Math.cos(a) * away, side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      n = 0; position.fill(0); limb(x + (Math.random() - .5) * 60, 210 + Math.random() * 60, z, x, 20, z, .55 + away * .0011, side, 0); g.attributes.position.needsUpdate = true; age = 0; power = strength; waiting.push({ in: away * 1.9 / 343, away, strength });
    },
    update(dt) {
      age += dt; let lit = 0; if (age < .9) for (const b of beats) if (age > b) lit = Math.max(lit, Math.exp(-(age - b) * 15) * (b ? .75 : 1)); lit *= power; api.light = lit < .01 ? 0 : lit; bolt.visible = api.light > 0; material.opacity = Math.min(1, lit * 1.5);
      for (let i = waiting.length - 1; i >= 0; i--) if ((waiting[i].in -= dt) <= 0) { api.onThunder?.(waiting[i]); waiting.splice(i, 1); }
    },
  };
  return api;
}
