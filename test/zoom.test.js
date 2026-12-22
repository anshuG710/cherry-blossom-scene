import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeZoom } from '../src/zoom.js';
import { makeSolids } from '../src/solids.js';

globalThis.innerWidth = 400; globalThis.innerHeight = 800;
/** A page with a camera 60 m from home and one flower a third of the way there, a little off to the side. */
function page() {
  const canvas = new EventTarget(), camera = new THREE.PerspectiveCamera(60, .5, .2, 1000), controls = new THREE.EventDispatcher(); camera.position.set(0, 10, 60); controls.target = new THREE.Vector3(0, 6, 0); controls.maxDistance = 85; controls.enableRotate = true;
  const look = () => { camera.lookAt(controls.target); camera.updateMatrixWorld(); }; look();
  const flower = new THREE.Vector3(2, 9, 20), home = { target: controls.target.clone(), far: camera.position.distanceTo(controls.target) }, picks = [];
  const zoom = makeZoom({ camera, controls, canvas, home: () => home, ready: () => true, pick: ({ ray }) => { picks.push(1); return ray.distanceToPoint(flower) < 1 ? { point: flower.clone(), near: .25 } : null; } });
  const run = seconds => { for (let t = 0; t < seconds; t += 1 / 60) { zoom.update(1 / 60); look(); } };
  const spot = () => { const p = flower.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
  const send = (type, values) => canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), values));
  return { camera, controls, flower, home, picks, zoom, run, spot, send };
}

{ // Scrolling on a flower ends right before it, with the flower near the middle of the picture; scrolling back ends at home.
  const { camera, controls, flower, home, zoom, run, spot, send } = page(), [clientX, clientY] = spot();
  for (let i = 0; i < 40; i++) { send('wheel', { clientX, clientY, deltaY: -100, deltaMode: 0 }); run(.05); } run(1);
  assert.ok(Math.abs(camera.position.distanceTo(flower) - .25) < .01, `stopped ${camera.position.distanceTo(flower)} m from the flower`);
  assert.ok(Math.abs(controls.target.distanceTo(camera.position) - .25) < .08, 'turning now happens around the flower'); assert.equal(zoom.closeness, 1);
  const [x, y] = spot(); assert.ok(Math.abs(x - 200) < 90 && Math.abs(y - 400) < 130, `the flower sits at ${x}, ${y}`);
  for (let i = 0; i < 60; i++) { send('wheel', { clientX: 200, clientY: 400, deltaY: 100, deltaMode: 0 }); run(.05); } run(1);
  assert.ok(controls.target.distanceTo(home.target) < .01, 'back to looking at the valley'); assert.ok(camera.position.distanceTo(controls.target) <= 85.01);
}
{ // Two fingers do the same, keep to one flower over several pinches, and hand turning back to one finger afterwards.
  const { camera, controls, flower, run, spot, send } = page(), [x, y] = spot(), finger = (type, pointerId, clientX, clientY) => send(type, { pointerId, clientX, clientY, pointerType: 'touch' });
  for (let n = 0; n < 6; n++) {
    finger('pointerdown', 1, x, y - 30); finger('pointerdown', 2, x, y + 30); assert.equal(controls.enableRotate, false);
    for (let g = 30; g <= 130; g += 10) { finger('pointermove', 1, x, y - g); finger('pointermove', 2, x, y + g); run(.03); }
    finger('pointerup', 1, x, y - 130); finger('pointerup', 2, x, y + 130); run(.4); assert.equal(controls.enableRotate, true);
  }
  assert.ok(Math.abs(camera.position.distanceTo(flower) - .25) < .01, `pinching stopped ${camera.position.distanceTo(flower)} m from the flower`);
}
{ // Zooming at the open sky never leaves the valley.
  const { camera, home, run, send } = page(); for (let i = 0; i < 200; i++) { send('wheel', { clientX: 200, clientY: 20, deltaY: -100, deltaMode: 0 }); run(.05); }
  assert.ok(camera.position.distanceTo(home.target) < 90, `drifted ${camera.position.distanceTo(home.target)} m away`);
}
{ // The boxed search finds what three.js finds by trying every triangle.
  const solids = makeSolids(), meshes = [new THREE.TorusKnotGeometry(3, .8, 160, 24), new THREE.SphereGeometry(2, 40, 30).toNonIndexed(), new THREE.BoxGeometry(4, 1, 2)].map((geometry, i) => { const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()); mesh.position.set(i * 4 - 4, i - 1, -i * 2); mesh.rotation.set(i, 1, .4); mesh.scale.setScalar(1 + i * .3); mesh.updateMatrixWorld(); new THREE.Group().add(mesh); return mesh; });
  solids.add(...meshes); let hits = 0;
  for (let i = 0; i < 300; i++) {
    const caster = new THREE.Raycaster(new THREE.Vector3(0, 2, 20), new THREE.Vector3(Math.sin(i * 1.7) * .3, Math.cos(i * 2.3) * .2, -1).normalize(), 0, 120), slow = caster.intersectObjects(meshes, false)[0], quick = solids.cast(caster.ray);
    assert.equal(!!quick, !!slow); if (slow) { hits++; assert.ok(Math.abs(slow.distance - quick.distance) < 1e-4); assert.equal(quick.object, slow.object); }
  }
  assert.ok(hits > 60);
}
console.log('Zoom: scroll, pinch, open sky and target finding verified.');
