import * as THREE from 'three';
import { timber, turned, sweep, kit, buildingMaterials, between } from './joinery.js';

/** A cast-iron and cedar garden bench, its slats worn smooth. */
export function makeBench(scene, ground, place = { x: -6.1, z: -4.5, angle: -.18 }) {
  const bench = new THREE.Group(), k = kit();
  bench.position.set(place.x, ground(place.x, place.z), place.z); bench.rotation.y = place.angle;
  const board = (w, h, d, x, y, z, tilt = 0) => k.add('pale', timber(w, h, d, { wood: 'hinoki', bevel: .012, tone: between(.72, 1.08) }), x, y, z, 0, tilt);
  for (let i = 0; i < 6; i++) board(3.25, .045, .135, 0, .868 - .012 * Math.sin(i / 5 * Math.PI), -.38 + i * .152);
  for (let i = 0; i < 5; i++) board(3.25, .115, .035, 0, 1.08 + i * .142, -.485 - i * .017, -.12);
  const bar = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]], iron = (points, w = .032, h = .012) => k.add('iron', sweep(bar(w, h), new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))).getPoints(18)));
  for (const side of [-1, 0, 1]) {
    const x = side * 1.32;
    iron([[x, .02, .50], [x, .30, .37], [x, .62, .36], [x, .835, .46]]);                                   // front leg
    iron([[x, .02, -.60], [x, .35, -.44], [x, .72, -.42], [x, 1.05, -.52], [x, 1.42, -.56], [x, 1.78, -.60]]); // back leg and upright in one sweep
    iron([[x, .835, .46], [x, .822, .1], [x, .828, -.42]]); iron([[x, .34, .36], [x, .46, 0], [x, .36, -.43]], .02, .01);
    if (!side) continue;
    iron([[x, .84, .44], [x, 1.02, .47], [x, 1.16, .40], [x, 1.185, .1], [x, 1.18, -.25], [x, 1.16, -.53]], .03, .012);
    k.add('iron', turned([[0, -.03], [.042, -.03], [.042, .03], [0, .03]], 14), x, 1.15, .43, 0, 0, Math.PI / 2);
    k.add('pale', timber(.09, .035, .74, { wood: 'hinoki', bevel: .014, tone: .9 }), x, 1.215, -.06);
  }
  // Every fastener shows, as they do on a bench that has been re-slatted a few times.
  for (const x of [-1.32, 0, 1.32]) { for (let i = 0; i < 6; i++) k.add('iron', turned([[.013, 0], [.011, .006], [0, .008]], 8), x, .892 - .012 * Math.sin(i / 5 * Math.PI), -.38 + i * .152); for (let i = 0; i < 5; i++) k.add('iron', turned([[.013, 0], [.011, .006], [0, .008]], 8), x, 1.08 + i * .142, -.466 - i * .017, 0, Math.PI / 2); }
  // Feet follow the gently sloping bank without floating or leaning the seat.
  const world = new THREE.Vector3();
  for (const x of [-1.32, 0, 1.32]) for (const z of [-.60, .50]) {
    world.set(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), bench.rotation.y).add(bench.position);
    const foot = ground(world.x, world.z) - bench.position.y;
    k.add('stone', turned([[0, .035], [.13, .03], [.15, .01], [.15, -.3]], 9, between(.85, 1.05)), x, Math.min(0, foot), z);
    if (foot < 0) k.add('iron', timber(.06, -foot + .06, .03, { bevel: .002 }), x, foot / 2 + .02, z);
  }
  const iron2 = new THREE.MeshStandardMaterial({ color: '#23302b', metalness: .55, roughness: .52, vertexColors: true });
  k.build(bench, { ...buildingMaterials(), iron: iron2 }); scene.add(bench);
  return bench;
}
