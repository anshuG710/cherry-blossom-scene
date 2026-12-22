import * as THREE from 'three';
import { bridge, bridgeHeight } from './navigation.js';
import { ground } from './landscape.js';
import { timber, slab, turned, sweep, kit, buildingMaterials, between } from './joinery.js';

/** An arched timber footbridge: worn deck boards, curved rails between capped posts, log piers. */
export function makeBridge(scene) {
  const k = kit(), length = bridge.halfLength * 2, left = bridge.x - bridge.halfLength, count = Math.ceil(length / .24), W = bridge.halfWidth;
  const slopeAt = x => Math.atan2(bridgeHeight(x + .1) - bridgeHeight(x - .1), .2);
  for (let i = 0; i < count; i++) {
    const x = left + (i + .5) * length / count;
    k.add('deck', timber(length / count - .012, .06, W * 2 + between(-.03, .03), { bevel: .008, tone: between(.72, 1.12) }), x, bridgeHeight(x) - .03 + between(-.004, .004), bridge.z + between(-.012, .012), 0, 0, slopeAt(x));
    for (const side of [-1, 1]) k.add('iron', turned([[.016, 0], [.013, .007], [0, .009]], 6), x, bridgeHeight(x) + .001, bridge.z + side * (W - .3));
  }
  const arch = (z, lift, from = 0, to = 1, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const x = left + length * (from + (to - from) * i / n); return [x, bridgeHeight(x) + lift, z]; });
  const bar = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];
  for (const side of [-1, 1]) {
    const z = bridge.z + side * W;
    k.add('wood', sweep(bar(.09, .16), arch(bridge.z + side * (W - .22), -.22), { tile: 1.5, tone: .9 }));       // girders under the deck
    k.add('wood', sweep(bar(.05, .07), arch(z, .03), { tile: 1.5 }));                                            // kerb
    k.add('wood', sweep(bar(.028, .045), arch(z, .42, .01, .99), { tile: 1.5 })); k.add('wood', sweep([[-.05, -.03], [.05, -.03], [.06, .01], [.03, .035], [-.03, .035], [-.06, .01]], arch(z, .86, -.015, 1.015), { tile: 1.5, tone: 1.05 }));
    for (let i = 0; i <= 8; i++) {
      const x = left + i * length / 8, y = bridgeHeight(x), main = i % 4 === 0;
      k.add('wood', main ? turned([[.095, -.45], [.09, .98], [0, .985]], 14) : timber(.085, .98, .085), x, main ? y : y + .4, z);
      // Giboshi: the bronze onion caps that keep rain out of the main posts.
      if (main) k.add('bronze', turned([[.098, -.09], [.102, -.02], [.1, .0], [.075, .015], [.07, .05], [.1, .1], [.108, .15], [.085, .205], [.035, .25], [.012, .30], [0, .31]], 16), x, y + .98, z);
      if (i < 8) for (const f of [1 / 3, 2 / 3]) { const xx = x + f * length / 8; k.add('wood', timber(.045, .38, .045), xx, bridgeHeight(xx) + .22, z); }
    }
  }
  for (const f of [.24, .5, .76]) {                                                                              // piers and their cross-ties
    const x = left + length * f, h = bridgeHeight(x);
    for (const side of [-1, 1]) k.add('wood', turned([[.15, -1.4], [.14, h - .3], [0, h - .3]], 12), x, 0, bridge.z + side * (W - .28), 0, side * -.05);
    k.add('wood', timber(.16, .2, W * 2 + .3), x, h - .42, bridge.z); k.add('wood', timber(.09, .12, W * 2), x, h - .95, bridge.z);
  }
  for (const s of [-1, 1]) { const x = bridge.x + s * (bridge.halfLength + .1); k.add('stone', slab(1.1, 1.1, W * 2 + .7, .95), x, ground(x, bridge.z) - .44, bridge.z); }
  const shelf = buildingMaterials(), root = new THREE.Group(); root.name = 'bridge'; scene.add(root);
  const { deck } = k.build(root, { ...shelf, deck: shelf.grey, iron: shelf.black }); deck.userData.walkSurface = true;
  return deck;
}
