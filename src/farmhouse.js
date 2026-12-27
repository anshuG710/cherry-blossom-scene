import * as THREE from 'three';
import { timber, slab, turned, sweep, shoji, lattice, kit, between, chance } from './joinery.js';

// A small gassho-zukuri farmhouse: steep thatch like hands in prayer, its gable full of paper windows.
const RISE = 6.75, EAVE = 1.72, SPAN = 3.35, LONG = 3.35, THICK = .46;
const swell = (a, b) => .035 * Math.sin(a * 2.1 + b * 1.3) + .025 * Math.sin(a * 5.3 - b * 3.7) + .014 * Math.sin(a * 11 + b * 9);

/** Thatch laid thick over the rafters: outer slope, cut eaves and verges, underside. The ridge runs along z. */
export function thatch({ rise = RISE, eave = EAVE, span = SPAN, long = LONG, thick = THICK, bulge = .16 } = {}) {
  const position = [], uv = [], color = [], index = [], rows = 18, cols = 16;
  const outer = t => [span * (1 - t) ** .96, eave + (rise - eave) * t + bulge * Math.sin(Math.PI * t)], slope = Math.hypot(span, rise - eave);
  const n = [(rise - eave) / slope, span / slope];
  const grid = (point, U, V, uvs, tone, flip) => { const first = position.length / 3; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = i / U, b = j / V; position.push(...point(a, b)); uv.push(...uvs(a, b)); const c = tone(a, b); color.push(c, c, c * .97); } for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const p = first + j * (U + 1) + i, q = p + U + 1; flip ? index.push(p, q, p + 1, p + 1, q, q + 1) : index.push(p, p + 1, q, p + 1, q + 1, q); } };
  for (const s of [-1, 1]) {
    const face = (a, b, lift) => { const [x, y] = outer(b), z = (a * 2 - 1) * (long + .1 * b), w = swell(z, b * slope) * (lift ? 1 : .3), round = lift ? -.05 * (Math.abs(a * 2 - 1) ** 14 + (1 - b) ** 16) : 0; const d = (lift ? thick * .5 : -thick * .5) + w + round; return [s * (x + n[0] * d * (1 - b * .5)), y + n[1] * d, z]; };
    grid((a, b) => face(a, b, true), cols, rows, (a, b) => [(a * 2 - 1) * long, b * slope], (a, b) => .72 + .3 * b + .16 * Math.sin(a * 23 + b * 7) * Math.sin(b * 31), s < 0);
    grid((a, b) => face(a, b * .98, false), 4, 4, (a, b) => [(a * 2 - 1) * long, b * slope], () => .38, s > 0);
    grid((a, b) => { const p = face(a, 0, true), q = face(a, 0, false); return p.map((v, i) => v + (q[i] - v) * b); }, cols, 3, (a, b) => [(a * 2 - 1) * long * 1.6, b * .35], (a, b) => .95 - .5 * b, s > 0);
    for (const e of [0, 1]) grid((a, b) => { const p = face(e, b, true), q = face(e, b, false); return p.map((v, i) => v + (q[i] - v) * a); }, 3, rows, (a, b) => [a * .5, b * slope * .6], a => .9 - .4 * a, (e === 0) === (s > 0));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

export function farmhouse() {
  const k = kit(), X = 2.42, Z = 2.5, F = .58, TOP = 2.45, post = (x, z, w = .16) => k.add('wood', timber(w, TOP - .3, w), x, (TOP + .3) / 2, z);
  k.add('stone', slab(X * 2 + .75, .62, Z * 2 + .7, .92), 0, .12, 0);
  k.add('plaster', slab(X * 2 - .06, TOP - F + .1, Z * 2 - .06, .86), 0, (TOP + F) / 2, 0);
  for (const z of [-Z, Z]) { for (const x of [-X, -.78, .78, X]) post(x, z); for (const y of [F, 1.62, TOP - .05]) k.add('wood', timber(X * 2 + .2, .14, .14), 0, y, z); }
  for (const x of [-X, X]) { for (const z of [-.85, .85]) post(x, z); for (const y of [F, TOP - .05]) k.add('wood', timber(.14, .14, Z * 2 + .2), x, y, 0); k.add('cladding', slab(.05, .95, Z * 2 - .1), x + Math.sign(x) * .03, F + .5, 0); k.add('wood', timber(.08, .07, Z * 2), x + Math.sign(x) * .05, F + 1.0, 0); lattice(k, x + Math.sign(x) * .07, F + 1.06, 0, 1.3, .62, { ry: Math.sign(x) * Math.PI / 2 }); }
  // Front: sliding lattice doors between two paper windows, and a narrow bench-like veranda.
  lattice(k, -.36, F + .03, Z + .06, .74, 1.62, { gap: .07 }); lattice(k, .36, F + .03, Z + .10, .74, 1.62, { gap: .07 });
  for (const s of [-1, 1]) { for (const q of [0, 1]) shoji(k, s * 1.6 + (q - .5) * .7, F + .62, Z + .06 + q * .035, .74, .98, { columns: 3, rows: 4, board: .02 }); k.add('cladding', slab(1.45, .55, .04), s * 1.6, F + .32, Z + .04); for (let i = 0; i < 3; i++) k.add('grey', timber(1.55, .035, .13), s * 1.62, F - .02, Z + .2 + i * .135); for (const dx of [-.65, .65]) k.add('wood', timber(.08, .5, .08), s * 1.62 + dx, .32, Z + .46); }
  k.add('stone', slab(1.35, .24, .5, 1.05), 0, .34, Z + .42);
  // Gables: weathered boards cut to the slope, tiers of windows, exposed ties.
  const width = y => X * Math.max(0, 1 - (y - TOP) / (RISE - TOP - .25)) + .05;
  for (const s of [-1, 1]) {
    const z = s * (Z - .02); for (let x = -X + .02; x <= X; x += .2) { const h = (RISE - TOP - .25) * (1 - Math.abs(x) / (X + .05)); if (h > .12) k.add('wood', timber(.19, h, .03, { tone: between(.75, 1.2) }), x, TOP + h / 2, z); }
    for (const [y, tie] of [[TOP + .06, 1], [TOP + 1.45, 1], [TOP + 2.65, 1]]) k.add('wood', timber(width(y) * 2 + .1, .15, .13), 0, y, z + s * .06);
    for (const [y, h, n] of [[TOP + .24, 1.0, 2], [TOP + 1.62, .82, 1]]) for (let i = 0; i < n * 2; i++) shoji(k, (i - n + .5) * .62, y, z + s * .05, .6, h, { columns: 3, rows: 4, board: .02, ry: s > 0 ? 0 : Math.PI });
    // Rafters show their ends beneath the verge.
    for (const x of [-1, 1]) k.add('wood', sweep([[-.06, -.07], [.06, -.07], [.06, .07], [-.06, .07]], [[x * (SPAN - .5), EAVE + .12, z + s * .62], [x * .08, RISE - .5, z + s * .62]], { tone: .85 }));
  }
  k.add('thatch', thatch());
  // Ridge: a rounded thatch cap pinned by crossed logs and tied with straw rope.
  const cap = []; for (let i = 0; i <= 10; i++) { const a = -.25 + (Math.PI + .5) * i / 10; cap.push([-Math.cos(a) * .52, Math.sin(a) * .34]); }
  k.add('thatch', sweep([...cap, [.3, -.3], [-.3, -.3]].reverse(), Array.from({ length: 7 }, (_, i) => [0, RISE + .02 + .03 * Math.sin(i * 2.1), -LONG - .16 + i * (LONG * 2 + .32) / 6]), { tone: .82, tile: 1 }));
  for (let i = 0; i < 6; i++) { const z = -LONG + .45 + i * (LONG * 2 - .9) / 5; for (const s of [-1, 1]) k.add('wood', turned([[0, -.75], [.055, -.75], [.05, .75], [0, .75]], 7), 0, RISE + .18, z + s * .06, 0, 0, s * .72); k.add('rope', new THREE.TorusGeometry(.06, .03, 5, 9).toNonIndexed().setIndex([...Array(5 * 9 * 6).keys()]), 0, RISE + .24, z); }
  for (const s of [-1, 1]) k.add('bamboo', turned([[0, -LONG - .1], [.045, -LONG - .1], [.04, LONG + .1], [0, LONG + .1]], 7), s * .42, RISE + .12, 0, 0, Math.PI / 2);
  // A little of life: firewood stacked against the wall.
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9 - row % 2; i++) k.add('wood', turned([[0, -.2], [.062, -.2], [.066, .2], [0, .2]], 7, between(.9, 1.7)), X + .32, .5 + row * .115, -1.9 + i * .13 + (row % 2) * .065 + between(-.01, .01), 0, 0, Math.PI / 2);
  return k;
}
