import * as THREE from 'three';
import { bridge, bridgeHeight } from './navigation.js';
import { ground } from './landscape.js';
import { timber, slab, turned, sweep, kit, buildingMaterials, between } from './joinery.js';
import { shared, extend, windGLSL } from './shared.js';
import { build } from './performance.js';

// The five colours of temple curtains and prayer flags, and a green and a plum between them.
const FIVE = ['#1c6fa8', '#e9e1cd', '#c93a24', '#2f8a4c', '#e6a51f'], WASH = ['#1b7f9c', '#d8452a', '#e8a41c', '#36955a', '#7c3f86', '#e3deca'];
const C = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
/** Give a piece one colour of its own, a little lighter or darker than the next. */
function dye(g, color, vary = .05) { const v = 1 + between(-vary, vary), a = g.attributes.color ?? new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3); C.set(color).multiplyScalar(v); for (let i = 0; i < a.count; i++) a.setXYZ(i, C.r, C.g, C.b); g.setAttribute('color', a); return g; }
/** A deck board painted from both ends: the colour is whole under the rails and walked off towards the middle. */
function board(w, h, d, color, tone) {
  const n = build.lite ? 6 : 12, g = new THREE.BoxGeometry(w, h, d, 1, 1, n), p = g.attributes.position, uv = g.attributes.uv, a = new Float32Array(p.count * 3), shift = between(0, 1), lane = Math.floor(between(0, 7.99)) * .112 + .068, luck = Array.from({ length: n + 1 }, () => between(-.10, .10)), paint = new THREE.Color(color), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), out = Math.abs(z) / (d / 2), j = Math.round((z / d + .5) * n), worn = THREE.MathUtils.smoothstep(out + luck[j], .42, .86);
    c.copy(WHITE).lerp(paint, worn * .92).multiplyScalar(tone * (1 - .12 * worn)); a.set([c.r, c.g, c.b], i * 3); uv.setXY(i, lane + (p.getX(i) / w + .5 + (Math.abs(p.getY(i)) < h * .4 ? .1 : 0)) * .09, z / 1.5 + shift);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

/** An arched timber footbridge, painted: worn deck boards, vermilion rails between gold-capped posts, log piers, cloth in five colours at every main post. */
export function makeBridge(scene) {
  const k = kit(), length = bridge.halfLength * 2, left = bridge.x - bridge.halfLength, count = Math.ceil(length / .24), W = bridge.halfWidth;
  const slopeAt = x => Math.atan2(bridgeHeight(x + .1) - bridgeHeight(x - .1), .2);
  for (let i = 0; i < count; i++) {
    const x = left + (i + .5) * length / count;
    k.add('deck', board(length / count - .012, .06, W * 2 + between(-.03, .03), WASH[Math.floor(i / 2) % WASH.length], between(.72, 1.08)), x, bridgeHeight(x) - .03 + between(-.004, .004), bridge.z + between(-.012, .012), 0, 0, slopeAt(x));
    for (const side of [-1, 1]) k.add('iron', turned([[.016, 0], [.013, .007], [0, .009]], 6), x, bridgeHeight(x) + .001, bridge.z + side * (W - .3));
  }
  const arch = (z, lift, from = 0, to = 1, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const x = left + length * (from + (to - from) * i / n); return [x, bridgeHeight(x) + lift, z]; });
  const bar = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]], ties = [];
  for (const side of [-1, 1]) {
    const z = bridge.z + side * W;
    k.add('vermilion', sweep(bar(.09, .16), arch(bridge.z + side * (W - .22), -.22), { tile: 1.5, tone: .92 }));  // girders under the deck
    // The kerb: long panels of blue and green, each framed in white and gold like the beams of a shrine.
    { const panels = 16, step = 1 / panels; for (let i = 0; i < panels; i++) { let at = i * step; for (const [share, color] of [[.05, '#e2a72a'], [.05, '#ece5d2'], [.80, ['#17657f', '#2c7d49', '#1f4f94', '#b8361f'][i % 4]], [.05, '#ece5d2'], [.05, '#e2a72a']]) { const to = at + share * step; k.add('painted', dye(sweep(bar(.052, .072), arch(z, .03, at, to, share > .5 ? 4 : 1), { tile: 1.5 }), color)); at = to; } } }
    k.add('painted', dye(sweep(bar(.028, .045), arch(z, .42, .01, .99), { tile: 1.5 }), '#17705f')); k.add('vermilion', sweep([[-.05, -.03], [.05, -.03], [.06, .01], [.03, .035], [-.03, .035], [-.06, .01]], arch(z, .86, -.015, 1.015), { tile: 1.5, tone: 1.05 }));
    for (const f of [-.015, 1.015]) { const x = left + length * f; k.add('gold', timber(.05, .085, .135, { tone: 1 }), x, bridgeHeight(x) + .862, z, 0, 0, slopeAt(Math.max(left + .1, Math.min(left + length - .1, x)))); }
    for (let i = 0; i <= 8; i++) {
      const x = left + i * length / 8, y = bridgeHeight(x), main = i % 4 === 0;
      k.add('vermilion', main ? turned([[.095, -.45], [.09, .98], [0, .985]], 14) : timber(.085, .98, .085), x, main ? y : y + .4, z);
      // Giboshi: the gilded onion caps that keep rain out of the main posts; under them rings of gold, white and blue.
      if (main) {
        k.add('gold', turned([[.098, -.09], [.102, -.02], [.1, .0], [.075, .015], [.07, .05], [.1, .1], [.108, .15], [.085, .205], [.035, .25], [.012, .30], [0, .31]], 16, 1), x, y + .98, z); const ring = (at, tall, color) => color ? k.add('painted', dye(turned([[.096, at], [.0985, at + .004], [.0985, at + tall], [.094, at + tall]], 16), color), x, y, z) : k.add('gold', turned([[.096, at], [.1, at + .004], [.1, at + tall], [.094, at + tall]], 16, 1), x, y, z);
        ring(.69, .025); ring(.60, .09, '#1b5f9c'); ring(.575, .025, '#ece5d2'); ring(.55, .025); ring(.13, .05); ties.push([x, y + .84, z, side]);
      } else { k.add('gold', timber(.098, .03, .098, { tone: 1 }), x, y + .70, z); k.add('gold', timber(.115, .035, .15, { tone: 1 }), x, y + .895, z, 0, 0, slopeAt(x)); }
      if (i < 8) for (const f of [1 / 4, 2 / 4, 3 / 4]) { const xx = x + f * length / 8, n = i * 3 + Math.round(f * 4); k.add('painted', dye(timber(.045, .38, .045), FIVE[n % 5]), xx, bridgeHeight(xx) + .22, z); k.add('painted', dye(timber(.03, .40, .03), FIVE[(n + 2) % 5]), xx, bridgeHeight(xx) + .64, z); }
    }
  }
  for (const f of [.24, .5, .76]) {                                                                              // piers and their cross-ties
    const x = left + length * f, h = bridgeHeight(x);
    for (const side of [-1, 1]) { const z = bridge.z + side * (W - .28); k.add('wood', turned([[.15, -1.4], [.145, .78], [0, .78]], 12), x, 0, z, 0, side * -.05); k.add('vermilion', turned([[.147, .74], [.14, h - .3], [0, h - .3]], 12), x, 0, z, 0, side * -.05); k.add('gold', turned([[.149, .78], [.152, .785], [.152, .83], [.148, .835]], 14, 1), x, 0, z, 0, side * -.05); }
    k.add('vermilion', timber(.16, .2, W * 2 + .3), x, h - .42, bridge.z); for (const side of [-1, 1]) k.add('gold', timber(.175, .215, .03, { tone: 1 }), x, h - .42, bridge.z + side * (W + .15)); if (h > 1.5) k.add('vermilion', timber(.09, .12, W * 2), x, h - .95, bridge.z);
  }
  for (const s of [-1, 1]) { const x = bridge.x + s * (bridge.halfLength + .1); k.add('stone', slab(1.1, 1.1, W * 2 + .7, .95), x, ground(x, bridge.z) - .44, bridge.z); }
  const shelf = buildingMaterials(), root = new THREE.Group(); root.name = 'bridge'; scene.add(root);
  const { deck } = k.build(root, { ...shelf, deck: shelf.grey, iron: shelf.black }); deck.userData.walkSurface = true;
  const cloth = streamers(ties), swags = garlands(bridge.z, W, left, length); root.add(cloth, swags);
  /** Marigolds are strung along the rails while they flower, from late spring until the frost. */
  return { deck, cloth, swags, update(yearDay) { swags.visible = yearDay >= 5 && yearDay < 25; } };
}

/** Strips of cloth knotted under each cap, blue, white, red, green and yellow: they hang still in calm air and stream when it blows. */
function streamers(ties) {
  const rows = build.lite ? 5 : 9, position = [], root = [], color = [], index = [], normal = [];
  for (const [x, y, z, side] of ties) FIVE.forEach((name, n) => {
    const a = side * Math.PI / 2 + (n - 2) * .42, base = position.length / 3, long = .52 + .13 * ((n * 7) % 5) / 4, cx = x + Math.cos(a) * .11, cz = z + Math.sin(a) * .11; C.set(name);
    for (let j = 0; j <= rows; j++) for (const s of [-1, 1]) { const t = j / rows; position.push(-Math.sin(a) * s * .026 * (1 + .35 * t), -t * long, Math.cos(a) * s * .026 * (1 + .35 * t)); normal.push(Math.cos(a), .15, Math.sin(a)); root.push(cx, y, cz, t + n * 10); color.push(C.r, C.g, C.b); }
    for (let j = 0; j < rows; j++) { const i = base + j * 2; index.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
  });
  const g = new THREE.BufferGeometry(); for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['tied', root, 4], ['color', color, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); g.setIndex(index);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }); extend(material, 'streamers', { uTime: shared.uTime, uWind: shared.uWind, uWet: shared.uWet }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 tied;uniform float uWet;${windGLSL}`).replace('#include <begin_vertex>', `float who=floor(tied.w/10.),t=tied.w-who*10.;vec3 blow=windAt(tied.xz)*(1.-.6*uWet);float hard=length(blow.xz),lift=min(1.25,hard*1.15)*t,drop=-position.y;
      vec3 way=vec3(blow.x,0.,blow.z)/max(hard,.05),flat3=vec3(position.x,0.,position.z);float wave=sin(uTime*(5.+who*.7)-t*7.+who*2.+tied.x)*(.02+.07*min(hard,1.4))*t;
      vec3 transformed=tied.xyz+flat3+way*sin(lift)*drop+vec3(0.,-cos(lift)*drop,0.)+vec3(-way.z,.35,way.x)*wave;`);
  });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'bridge streamers'; mesh.castShadow = !build.lite; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.moves = true; return mesh;
}
/** Marigold garlands looped from post to post under the handrail, orange and yellow turn about. */
function garlands(z0, W, left, length) {
  const many = build.lite ? 15 : 26, bays = 8, ball = new THREE.IcosahedronGeometry(.036, build.lite ? 0 : 1), mesh = new THREE.InstancedMesh(ball, new THREE.MeshStandardMaterial({ roughness: .9 }), many * bays * 2), at = new THREE.Object3D(); let n = 0;
  { const p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + .16 * Math.sin(p.getX(i) * 190 + p.getY(i) * 230) * Math.sin(p.getZ(i) * 210); p.setXYZ(i, p.getX(i) * f, p.getY(i) * .82 * f, p.getZ(i) * f); } ball.computeVertexNormals(); }
  for (const side of [-1, 1]) for (let b = 0; b < bays; b++) for (let i = 0; i < many; i++) { const t = (i + .5) / many, x = left + (b + t) * length / bays; at.position.set(x, bridgeHeight(x) + .80 - .30 * 4 * t * (1 - t), z0 + side * (W + .075)); at.rotation.set(i * 1.7, i * 2.3 + b, i); at.scale.setScalar(.86 + .28 * ((i * 7 + b) % 5) / 4); at.updateMatrix(); mesh.setMatrixAt(n, at.matrix); mesh.setColorAt(n++, C.set((i >> 1) % 2 ? '#f09a12' : (i + b) % 7 ? '#dd5a0c' : '#f3e6c4')); }
  mesh.name = 'marigolds on the bridge'; mesh.castShadow = !build.lite; mesh.receiveShadow = true; mesh.userData.moves = true; mesh.computeBoundingSphere(); return mesh;
}
