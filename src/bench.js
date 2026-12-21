import * as THREE from 'three';
import { timber, turned, sweep, kit, buildingMaterials, between } from './joinery.js';

/** A cast-iron and cedar garden bench, its slats worn smooth. */
export function makeBench(scene, ground, place = { x: -6.1, z: -4.5, angle: -.18 }) {
  const bench = new THREE.Group(), k = kit();
  bench.position.set(place.x, ground(place.x, place.z), place.z); bench.rotation.y = place.angle;
  const board = (w, h, d, x, y, z, tilt = 0) => k.add('pale', timber(w, h, d, { wood: 'hinoki', bevel: .012, tone: between(.72, 1.08) }), x, y, z, 0, tilt);
  for (let i = 0; i < 5; i++) board(3.25, .04, .112, 0, .483 - .012 * Math.sin(i / 4 * Math.PI), -.33 + i * .125);
  for (let i = 0; i < 5; i++) board(3.25, .098, .032, 0, .665 + i * .122, -.425 - i * .019, -.15);
  const bar = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]], iron = (points, w = .032, h = .012) => k.add('iron', sweep(bar(w, h), new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))).getPoints(18)));
  for (const side of [-1, 0, 1]) {
    const x = side * 1.32;
    iron([[x, .02, .30], [x, .17, .20], [x, .35, .18], [x, .455, .24]]);                                   // front leg
    iron([[x, .02, -.54], [x, .20, -.41], [x, .42, -.375], [x, .66, -.45], [x, .92, -.49], [x, 1.22, -.55]]); // back leg and upright in one sweep
    iron([[x, .455, .24], [x, .444, 0], [x, .448, -.37]]); iron([[x, .19, .19], [x, .27, -.08], [x, .20, -.40]], .02, .01);
    if (!side) continue;
    iron([[x, .46, .22], [x, .58, .25], [x, .69, .20], [x, .71, 0], [x, .705, -.22], [x, .69, -.46]], .03, .012);
    k.add('iron', turned([[0, -.03], [.042, -.03], [.042, .03], [0, .03]], 14), x, .68, .21, 0, 0, Math.PI / 2);
    k.add('pale', timber(.08, .032, .60, { wood: 'hinoki', bevel: .014, tone: .9 }), x, .735, -.12);
  }
  // Every fastener shows, as they do on a bench that has been re-slatted a few times.
  for (const x of [-1.32, 0, 1.32]) { for (let i = 0; i < 5; i++) k.add('iron', turned([[.013, 0], [.011, .006], [0, .008]], 8), x, .503 - .012 * Math.sin(i / 4 * Math.PI), -.33 + i * .125); for (let i = 0; i < 5; i++) k.add('iron', turned([[.013, 0], [.011, .006], [0, .008]], 8), x, .665 + i * .122, -.408 - i * .019, 0, Math.PI / 2); }
  // Feet follow the gently sloping bank without floating or leaning the seat.
  const world = new THREE.Vector3();
  for (const x of [-1.32, 0, 1.32]) for (const z of [-.54, .30]) {
    world.set(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), bench.rotation.y).add(bench.position);
    const foot = ground(world.x, world.z) - bench.position.y;
    k.add('stone', turned([[0, .035], [.13, .03], [.15, .01], [.15, -.3]], 9, between(.85, 1.05)), x, Math.min(0, foot), z);
    if (foot < 0) k.add('iron', timber(.06, -foot + .06, .03, { bevel: .002 }), x, foot / 2 + .02, z);
  }
  const iron2 = new THREE.MeshStandardMaterial({ color: '#23302b', metalness: .55, roughness: .52, vertexColors: true });
  k.build(bench, { ...buildingMaterials(), iron: iron2 }); scene.add(bench);
  return bench;
}
