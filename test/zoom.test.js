import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeZoom } from '../src/zoom.js';
import { makeSolids } from '../src/solids.js';
import { makeOrbit } from '../src/orbit.js';
import { makePage } from './page.js';

globalThis.innerWidth = 400; globalThis.innerHeight = 800;
/** A page with a camera 60 m from home and one flower a third of the way there, a little off to the side. */
function page() {
  const sheet = makePage({ width: 400, height: 800 }), { input } = sheet, camera = new THREE.PerspectiveCamera(60, .5, .2, 1000), controls = makeOrbit(camera); camera.position.set(0, 10, 60); controls.target.set(0, 6, 0); controls.maxDistance = 85;
  const look = () => { camera.lookAt(controls.target); camera.updateMatrixWorld(); }; look();
  const flower = new THREE.Vector3(2, 9, 20), home = { target: controls.target.clone(), far: camera.position.distanceTo(controls.target) }, picks = []; let walking = false;
  const zoom = makeZoom({ camera, controls, input, home: () => home, ready: () => true, leash: () => walking, pick: ({ ray }) => { picks.push(1); return ray.distanceToPoint(flower) < 1 ? { point: flower.clone(), near: .25 } : null; } });
  const run = seconds => { for (let t = 0; t < seconds; t += 1 / 60) { sheet.run(1 / 60); zoom.update(1 / 60); if (walking) zoom.follow(1 / 60); look(); } };
  const spot = () => { const p = flower.clone().project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
  const send = (type, values) => sheet.send(sheet.canvas, type, values);
  return { ...sheet, camera, controls, flower, home, picks, zoom, run, spot, send, walk(on) { walking = on; } };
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
  const { camera, input, flower, run, spot, finger } = page(), [x, y] = spot(); let turned = 0;
  for (let n = 0; n < 6; n++) {
    finger('down', 1, x, y - 30); finger('down', 2, x, y + 30); assert.equal(input.pinching, true);
    for (let g = 30; g <= 130; g += 10) { finger('move', 1, x, y - g); finger('move', 2, x, y + g); run(.03); turned += Math.abs(input.look.yaw) + Math.abs(input.look.pitch); }
    finger('up', 1, x, y - 130); finger('up', 2, x, y + 130); run(.4); assert.equal(input.pinching, false);
  }
  assert.ok(Math.abs(camera.position.distanceTo(flower) - .25) < .01, `pinching stopped ${camera.position.distanceTo(flower)} m from the flower`); assert.equal(turned, 0);
  finger('down', 1, x, y); finger('move', 1, x + 20, y); input.update(1 / 60); assert.ok(input.look.yaw < 0);
}
{ // Beside somebody walking the same scrolling brings the camera nearer to them or farther off, and there it stays.
  const { camera, controls, home, run, send, walk, key } = page(), far = () => camera.position.distanceTo(controls.target), scroll = (deltaY, n) => { for (let i = 0; i < n; i++) { send('wheel', { clientX: 200, clientY: 400, deltaY, deltaMode: 0 }); run(.05); } run(.8); };
  controls.maxDistance = 18; camera.position.set(0, 8, 5.6); home.far = 6; walk(true); run(.1); scroll(-100, 3); const near = far(); assert.ok(near < 3.2 && near > 1.89, `${near} m`); run(1); assert.ok(Math.abs(far() - near) < 1e-3, 'nothing pulls it back'); assert.ok(controls.target.distanceTo(home.target) < 1e-3); scroll(-100, 20); assert.ok(Math.abs(far() - 1.9) < .01); scroll(100, 30); assert.ok(Math.abs(far() - 18) < .01); key('down', 'Equal'); run(.5); key('up', 'Equal'); run(.5); assert.ok(far() < 9, 'the plus key does the same');
  // Off admiring a flower, then walking on: back behind them.
  walk(false); camera.position.set(3, 7, 1); controls.target.set(3.2, 7, .8); walk(true); run(2.5); assert.ok(controls.target.distanceTo(home.target) < .05 && far() > 3.9);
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
console.log('Zoom: scroll, pinch, walking, open sky and target finding verified.');
