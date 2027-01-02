import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scan, scanMap, packedNormals } from './materials.js';
import { shared, extend, hashGLSL } from './shared.js';
import { build } from './performance.js';

// Shared carpentry for the house, huts, gate, bridge, pagoda and benches: bevelled timber cut from
// scanned boards, tiled and thatched roofs built tile by tile, and a kit that merges it all by material.

let seed = 4177;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
const range = (a, b) => a + (b - a) * rand();
const shade = (g, tone) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tone), 3)); return g; };

// Where single boards lie in the scans, so a beam never shows the gap between two of them.
const PLANKS = [.0601, .1675, .2793, .3931, .5029, .6157, .729, .8408, .9507], HINOKI = Array.from({ length: 14 }, (_, i) => i / 13);
const cut = { planks: { gaps: PLANKS, length: 1.5 }, hinoki: { gaps: HINOKI, length: 1.6, sideways: true } };

/** A timber with softened edges. Grain runs along the longest side; `wood` picks the scan it is cut from. */
export function timber(w, h, d, { wood = 'planks', bevel = .008, tone = range(.8, 1.12) } = {}) {
  const half = [w / 2, h / 2, d / 2], long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, b = Math.min(bevel, Math.min(...half) * .45);
  const position = [], normal = [], uv = [], index = [], ids = {}, { gaps, length, sideways } = cut[wood], shift = rand();
  if (build.lite) {                                            // square-cut: a quarter of the triangles
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, along = u === long || a === long && half[u] > half[v] ? u : v, across = along === u ? v : u, board = Math.floor(rand() * (gaps.length - 1)), g0 = gaps[board] + .008, g1 = gaps[board + 1] - .008, first = position.length / 3;
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s * half[a]; c[u] = p * half[u]; c[v] = q * half[v]; n[a] = s; position.push(...c); normal.push(...n);
        const run = c[along] / length + shift + a * .37, wide = g0 + (g1 - g0) * (c[across] / (2 * half[across]) + .5); uv.push(...(sideways ? [run, wide] : [wide, run]));
      }
      s > 0 ? index.push(first, first + 1, first + 2, first, first + 2, first + 3) : index.push(first, first + 2, first + 1, first, first + 3, first + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return shade(g, tone);
  }
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, along = u === long || a === long && half[u] > half[v] ? u : v, across = along === u ? v : u;
    const board = Math.floor(rand() * (gaps.length - 1)), g0 = gaps[board] + .008, g1 = gaps[board + 1] - .008;
    for (const p of [-1, 1]) for (const q of [-1, 1]) {
      const c = [0, 0, 0]; c[a] = s * half[a]; c[u] = p * (half[u] - b); c[v] = q * (half[v] - b);
      const n = [0, 0, 0]; n[a] = s; const signs = [0, 0, 0]; signs[a] = s; signs[u] = p; signs[v] = q;
      ids[`${a}${signs}`] = position.length / 3; position.push(...c); normal.push(...n);
      const run = c[along] / length + shift + a * .37, wide = g0 + (g1 - g0) * (c[across] / (2 * half[across]) + .5);
      uv.push(...(sideways ? [run, wide] : [wide, run]));
    }
  }
  const at = (a, s) => ids[`${a}${s}`], tri = (i, j, k) => {
    const P = [i, j, k].map(n => new THREE.Vector3().fromArray(position, n * 3)), out = new THREE.Vector3().crossVectors(P[1].clone().sub(P[0]), P[2].clone().sub(P[0]));
    out.dot(P[0].add(P[1]).add(P[2])) > 0 ? index.push(i, j, k) : index.push(i, k, j);
  };
  const quad = (i, j, k, l) => { tri(i, j, k); tri(i, k, l); };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, id = (p, q) => { const t = [0, 0, 0]; t[a] = s; t[u] = p; t[v] = q; return at(a, t); };
    quad(id(-1, -1), id(1, -1), id(1, 1), id(-1, 1));
    if (a < 3) for (const p of [-1, 1]) { const one = q => { const t = [0, 0, 0]; t[a] = s; t[u] = p; t[v] = q; return t; }; quad(at(a, one(-1)), at(a, one(1)), at(u, one(1)), at(u, one(-1))); }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  return shade(g, tone);
}
/** Any flat slab with uvs in metres, for stone, plaster, cladding and paper. */
export function slab(w, h, d, tone = 1) {
  const g = new THREE.BoxGeometry(w, h, d), { position: p, normal: n, uv } = g.attributes, off = rand() * 7;
  for (let i = 0; i < p.count; i++) { const nx = Math.abs(n.getX(i)) > .5, ny = Math.abs(n.getY(i)) > .5; uv.setXY(i, (nx ? p.getZ(i) : p.getX(i)) + off, ny ? p.getZ(i) : p.getY(i) + off); }
  return shade(g, tone);
}
/** Turned pieces: posts, finials, lantern bodies. `profile` is [radius, height] pairs from the bottom. */
export function turned(profile, sides = 14, tone = range(.9, 1.08), smooth = true) {
  if (build.lite && sides > 6) sides = Math.max(5, Math.round(sides * .55));
  // Outlines may be given from either end; surfaces must face outward.
  let area = 0; profile.forEach(([r, y], i) => { const [r2, y2] = profile[(i + 1) % profile.length]; area += r * y2 - r2 * y; }); if (area < 0) profile = [...profile].reverse();
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), uv = g.attributes.uv, p = g.attributes.position;
  const widest = Math.max(...profile.map(q => q[0])), wraps = Math.max(1, Math.round(widest * 6.28 / .7));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * wraps, p.getY(i) / 1.2);
  if (smooth) return shade(g, tone);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); flat.setIndex([...Array(flat.attributes.position.count).keys()]); return shade(flat, tone);
}
/** Sweep a closed cross-section [[side, up], ...] along points in space, keeping "up" upright. */
export function sweep(section, points, { closed = true, tone = 1, tile = 1 } = {}) {
  const position = [], uv = [], index = [], up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), side = new THREE.Vector3(), lift = new THREE.Vector3(), n = section.length, m = closed ? n : n - 1;
  const pts = points.map(p => p.isVector3 ? p : new THREE.Vector3(...p)); let run = 0; const rows = [];
  pts.forEach((p, i) => {
    if (i) run += p.distanceTo(pts[i - 1]);
    t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)]).normalize(); lift.crossVectors(t, up); if (lift.lengthSq() > 1e-8) side.copy(lift).normalize(); else if (!i) side.set(1, 0, 0); lift.crossVectors(side, t);          // straight up there is no 'side': keep the last one
    rows.push(section.map(([a, b]) => p.clone().addScaledVector(side, a).addScaledVector(lift, b)).concat(run));
  });
  // Faces keep their own normals across the section and stay smooth along it.
  for (let k = 0; k < m; k++) {
    const first = position.length / 3, l = (k + 1) % n, wide = Math.hypot(section[k][0] - section[l][0], section[k][1] - section[l][1]);
    for (const row of rows) { const a = row[k], b = row[l]; position.push(a.x, a.y, a.z, b.x, b.y, b.z); uv.push(row[n] / tile, k * .37, row[n] / tile, k * .37 + wide / tile); }
    for (let i = 0; i < rows.length - 1; i++) { const a = first + i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  if (closed) for (const end of [0, rows.length - 1]) { const first = position.length / 3; for (let k = 0; k < n; k++) { const p = rows[end][k]; position.push(p.x, p.y, p.z); uv.push(section[k][0] / tile, section[k][1] / tile); } for (let k = 1; k < n - 1; k++) end ? index.push(first, first + k, first + k + 1) : index.push(first, first + k + 1, first + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return shade(g, tone);
}

/**
 * One slope of a tiled roof. `half(t)` is its half-width and `at(t)` its [height, distance] from ridge (t=0) to eave (t=1);
 * `lift(x, t)` turns the corners up. Every column is laid as courses of overlapping tiles with a round cover tile.
 */
export function tiledSlope({ half, at, lift = () => 0, tile = .27, course = .25, detail = 6, ends = true, cols }) {
  if (build.lite) { tile *= 1.25; course *= 1.45; detail = 3; ends = false; }
  const position = [], color = [], uv = [], index = [], wide = half(1), n = cols ?? Math.max(2, Math.round(wide * 2 / tile)), w = wide * 2 / n;
  let length = 0; for (let i = 0; i < 24; i++) { const a = at(i / 24), b = at((i + 1) / 24); length += Math.hypot(a[0] - b[0], a[1] - b[1]); }
  const courses = Math.max(3, Math.round(length / course)), up = new THREE.Vector3(), across = [];
  // Cross-section of a pan tile meeting a round cover tile.
  for (let i = 0; i <= detail; i++) { const s = i / detail; across.push([s, s < .58 ? -.016 * Math.sin(Math.PI * s / .58) : .048 * Math.max(0, Math.sin(Math.PI * (s - .58) / .42)) ** .8]); }
  const top = x => { if (Math.abs(x) <= half(0)) return 0; let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; half(m) < Math.abs(x) ? lo = m : hi = m; } return hi; };
  const frame = t => { const a = at(Math.max(0, t - .01)), b = at(Math.min(1, t + .01)), dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz); return [dz / l, -dy / l]; };
  const vertex = (x, t, h, tone, v) => { const [y, z] = at(t), [ny, nz] = frame(t); position.push(x, y + lift(x, t) + ny * h, z + nz * h); color.push(tone, tone, tone); uv.push(x, v); return position.length / 3 - 1; };
  for (let c = 0; c < n; c++) {
    const x0 = -wide + c * w, start = Math.max(top(x0 + w * .02), top(x0 + w * .98)); if (start > .985) continue;
    for (let k = Math.floor(start * courses); k < courses; k++) {
      const t0 = Math.max(start, k / courses), t1 = (k + 1) / courses; if (t1 - t0 < .002) continue;
      const tone = .78 + .42 * rand() * rand() + (rand() < .05 ? .25 : 0), tilt = (rand() - .5) * .006, all = [[t0, .006, tone * .72], [t0 + (t1 - t0) * .25, .012, tone], [t1, .032 + tilt, tone * 1.04], [t1, .0, tone * .22]], rows = build.lite ? [all[0], all[2], all[3]] : all, first = position.length / 3;
      for (const [t, h, light] of rows) for (const [s, bulge] of across) vertex(x0 + s * w, t, h + bulge, light, t * length);
      for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < detail; i++) { const a = first + r * (detail + 1) + i, b = a + detail + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    if (ends) {                                              // round end tiles along the eave
      const cx = x0 + w * .79, [y, z] = at(1), first = position.length / 3, r = Math.min(.062, w * .24), yy = y + lift(cx, 1) + .02;
      for (const [zz, rr, light] of [[-.05, r, .8], [.03, r, 1], [.034, r * .8, .6], [.028, r * .72, 1.1], [.028, 0, 1.1]]) for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 2; position.push(cx + Math.cos(a) * rr, yy + Math.sin(a) * rr, z + zz); color.push(light, light, light); uv.push(cx, i / 8); }
      for (let q = 0; q < 4; q++) for (let i = 0; i < 8; i++) { const a = first + q * 9 + i; index.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index);
  if (position.length) { const nz = at(1)[1] < at(0)[1]; if (nz) for (let i = 0; i < index.length; i += 3) { const t = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = t; } g.setIndex(index); }
  g.computeVertexNormals(); return g;
}
/** The timber soffit under a slope: boards and rafters that show from below. */
export function soffit({ half, at, lift = () => 0, from = .4, drop = .07, step = .32, rafter = .055, wood }) {
  const parts = [], wide = half(1) - .05, n = Math.round(wide * 2 / step);
  for (let i = 0; i <= n; i++) {
    const x = -wide + i * wide * 2 / n, a = Math.max(from, (() => { let lo = 0, hi = 1; if (half(0) >= Math.abs(x)) return 0; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; half(m) < Math.abs(x) ? lo = m : hi = m; } return hi; })()); if (a > .93) continue;
    const pts = [a, (a + .97) / 2, .97].map(t => { const [y, z] = at(t); return [x, y + lift(x, t) - drop - rafter / 2, z]; });
    parts.push(sweep([[-rafter / 2, -rafter / 2], [rafter / 2, -rafter / 2], [rafter / 2, rafter / 2], [-rafter / 2, rafter / 2]], pts, { tone: range(.75, 1.05) }));
  }
  const position = [], uv = [], index = [], S = 14, T = 5;
  for (let j = 0; j <= T; j++) for (let i = 0; i <= S; i++) { const t = from + (.985 - from) * j / T, h = half(t), x = (i / S * 2 - 1) * h, [y, z] = at(t); position.push(x, y + lift(x, t) - drop + .012, z); uv.push(x / 1.5, z / 1.5); }
  for (let j = 0; j < T; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i; index.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1); }
  if (at(1)[1] < at(0)[1]) index.reverse();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); parts.push(shade(g, .8));
  return parts;
}
// A ridge of stacked flat tiles under a round cap.
const RIDGE = (w, h) => [[-w, -.06], [-w, h * .22], [-w * .86, h * .24], [-w * .86, h * .48], [-w * .74, h * .5], [-w * .74, h * .72], [-w * .6, h * .74], [-w * .5, h * .92], [-w * .28, h * 1.06], [0, h * 1.1], [w * .28, h * 1.06], [w * .5, h * .92], [w * .6, h * .74], [w * .74, h * .72], [w * .74, h * .5], [w * .86, h * .48], [w * .86, h * .24], [w, h * .22], [w, -.06]].reverse();
const PLAIN_RIDGE = (w, h) => [[-w, -.06], [-w * .86, h * .48], [-w * .5, h * .92], [0, h * 1.1], [w * .5, h * .92], [w * .86, h * .48], [w, -.06]].reverse();
export const ridge = (points, w = .13, h = .3) => sweep((build.lite ? PLAIN_RIDGE : RIDGE)(w, h), points, { tone: .92 });

/**
 * Hip-and-gable (irimoya) roof. Returns geometry grouped as { tile, wood, plaster }.
 * x, z: half extents of the eaves; gable: half-length of the ridge; split: where the hips begin; sag: curve of the slope.
 */
export function irimoya({ x: X, z: Z, eave, rise, gable, split = .5, sag = .10, flare = .22, detail = 6, tile = .27, course = .25, soffits = true }) {
  const out = { tile: [], wood: [], plaster: [] };
  const height = t => eave + rise * (1 - t) - sag * rise * Math.sin(Math.PI * t) * 1.2, corner = (a, b) => { const q = Math.min(1, Math.abs(a) / b); return flare * q ** 5; };
  const gableZ = split * Z, wide = t => t <= split ? gable + .28 : gable + (X - gable) * (t - split) / (1 - split);
  const slopes = [
    { half: wide, at: t => [height(t), Z * t], lift: (x, t) => corner(x, X) * Math.max(0, (t - split) / (1 - split)) ** 2, turn: 0 }, null,
    { half: t => gableZ + (Z - gableZ) * t, at: t => [height(split + (1 - split) * t), gable + (X - gable) * t], lift: (x, t) => corner(x, Z) * t * t, turn: Math.PI / 2 }, null];
  slopes[1] = { ...slopes[0], turn: Math.PI }; slopes[3] = { ...slopes[2], turn: -Math.PI / 2 };
  slopes.forEach((slope, i) => {
    out.tile.push(tiledSlope({ ...slope, detail, tile, course }).rotateY(slope.turn));
    if (soffits) out.wood.push(...soffit({ ...slope, from: i < 2 ? split + .02 : .02 }).map(g => g.rotateY(slope.turn)));
    // Fascia behind the end tiles.
    const w = slope.half(1), pts = Array.from({ length: 13 }, (_, k) => { const x = (k / 6 - 1) * w, [y, z] = slope.at(1); return [x, y + slope.lift(x, 1) - .055, z - .02]; });
    out.wood.push(sweep([[-.02, -.05], [.02, -.05], [.02, .05], [-.02, .05]], pts, { tone: .8 }).rotateY(slope.turn));
  });
  out.tile.push(ridge([[-gable - .34, height(0) + .02, 0], [-gable * .5, height(0) - .01, 0], [0, height(0) - .02, 0], [gable * .5, height(0) - .01, 0], [gable + .34, height(0) + .02, 0]], .17, .42));
  for (const s of [-1, 1]) {
    out.tile.push(turned([[0, 0], [.2, .02], [.24, .16], [.17, .34], [.08, .48], [0, .52]], 7, .85).scale(.45, 1, 1).translate(s * (gable + .36), height(0) - .05, 0));
    for (const f of [-1, 1]) {
      const hip = Array.from({ length: 9 }, (_, i) => { const t = split + (1 - split) * i / 8, x = wide(t); return [s * x, height(t) + corner(x, X) * ((t - split) / (1 - split)) ** 2 + .02, f * Z * t]; });
      out.tile.push(ridge(hip, .1, .2));
      const verge = Array.from({ length: 7 }, (_, i) => { const t = split * i / 6; return [s * (gable + .2), height(t) + .02, f * Z * t]; }); out.tile.push(ridge(verge, .085, .15));
      const board = Array.from({ length: 7 }, (_, i) => { const t = split * 1.02 * i / 6; return [s * (gable + .24), height(t) - .15, f * Z * t]; }); out.wood.push(sweep([[-.025, -.12], [.025, -.12], [.025, .10], [-.025, .10]], board, { tone: .9 }));
    }
    // Gable: plaster behind a timber lattice.
    const tri = new THREE.BufferGeometry(), a = gableZ * .92, y0 = height(split) - .05, y1 = height(0) - .2;
    tri.setAttribute('position', new THREE.Float32BufferAttribute([s * (gable - .1), y0, a * s, s * (gable - .1), y0, -a * s, s * (gable - .1), y1, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, a * 2, 0, a, y1 - y0], 2)); tri.setIndex([0, 1, 2]); tri.computeVertexNormals(); out.plaster.push(shade(tri, .82));
    const tall = z => (y1 - y0) * (1 - Math.abs(z) / a);
    for (let z = -a + .3; z < a - .2; z += .24) out.wood.push(timber(.05, Math.max(.05, tall(z)), .05).translate(s * (gable - .06), y0 + tall(z) / 2, z));
    out.wood.push(timber(.09, .14, a * 2).translate(s * (gable - .03), y0 + .06, 0), timber(.06, .3, .22).translate(s * (gable + .27), y1 + .06, 0));
  }
  return out;
}

/** Paper screen in a fine timber grid. */
export function shoji(k, x, y, z, w, h, { columns = 4, rows = 6, board = .42, ry = 0 } = {}) {
  const place = (name, g, dx, dy, dz) => { const c = Math.cos(ry), s = Math.sin(ry); k.add(name, g.rotateY(ry), x + dx * c + dz * s, y + dy, z - dx * s + dz * c); };
  for (const side of [-1, 1]) place('wood', timber(.045, h, .04, { bevel: .003 }), side * (w / 2 - .022), h / 2, 0);
  for (const yy of [.025, h - .025, board]) place('wood', timber(w, .05, .04, { bevel: .003 }), 0, yy, 0);
  if (board > .1) place('wood', timber(w - .08, board - .05, .018), 0, board / 2, -.004);
  const y0 = board + .02, tall = h - .05 - y0;
  place('paper', slab(w - .08, tall, .006, range(.94, 1)), 0, y0 + tall / 2, -.012);
  for (let i = 1; i < columns; i++) place('wood', timber(.013, tall, .016, { bevel: .001 }), -w / 2 + i * w / columns, y0 + tall / 2, .002);
  for (let j = 1; j < rows; j++) place('wood', timber(w - .08, .013, .016, { bevel: .001 }), 0, y0 + j * tall / rows, .002);
}
/** Upright lattice, close-set, as on old town houses. */
export function lattice(k, x, y, z, w, h, { gap = .075, ry = 0, paper = true } = {}) {
  const place = (name, g, dx, dy, dz) => { const c = Math.cos(ry), s = Math.sin(ry); k.add(name, g.rotateY(ry), x + dx * c + dz * s, y + dy, z - dx * s + dz * c); };
  for (const side of [-1, 1]) place('wood', timber(.07, h, .08), side * (w / 2 - .035), h / 2, 0);
  for (const yy of [.03, h - .03]) place('wood', timber(w + .1, .07, .1), 0, yy, 0);
  place('wood', timber(w - .1, .035, .03), 0, h * .5, .012);
  for (let dx = -w / 2 + .11; dx < w / 2 - .09; dx += gap) place('wood', timber(.026, h - .08, .04, { bevel: .002 }), dx, h / 2, .02);
  if (paper) place('paper', slab(w - .1, h - .1, .006, .96), 0, h / 2, -.045);
}

/** Collect pieces by material name, then merge each pile into one mesh. */
export function kit() {
  const piles = new Map();
  const api = {
    add(name, geometry, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
      for (const g of [geometry].flat()) {
        if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z);
        if (!g.attributes.color) shade(g, 1); if (!piles.has(name)) piles.set(name, []); piles.get(name).push(g);
      }
      return api;
    },
    build(parent, materials, { shadow = true } = {}) {
      const meshes = {};
      for (const [name, parts] of piles) {
        const mesh = new THREE.Mesh(mergeGeometries(parts), materials[name]); parts.forEach(g => g.dispose());
        mesh.name = name; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.userData.still = true; parent.add(mesh); meshes[name] = mesh;
      }
      return meshes;
    },
    merge() { return Object.fromEntries([...piles].map(([name, parts]) => [name, mergeGeometries(parts)])); },
  };
  return api;
}

// Weather leaves its mark on everything that stands outside: rain streaks, damp feet, faded sun-side paint.
function aged(material, key, { dirt = .4, streak = .3, tint = '#4a4334', foot = .5, first = '', also = '', relief = '', more = {}, head = '', surface = null } = {}) {
  const [D, S, F] = build.lite ? ['uAge.x', 'uAge.y', 'uAge.z'] : [dirt, streak, foot].map(v => v.toFixed(2)); material.name ||= key;
  return extend(material, build.lite && !also ? 'aged' : `aged-${key}`, { uWet: shared.uWet, uDirt: { value: new THREE.Color(tint) }, uAge: { value: new THREE.Vector3(dirt, streak, foot) }, ...more }, shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float base;varying vec3 vPlace;varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace=position;vPlace.y-=base;vFace=normal;');   // pieces merged in world metres carry the height they stand on
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPlace;varying vec3 vFace;uniform float uWet;uniform vec3 uDirt;${build.lite ? 'uniform vec3 uAge;' : ''}${hashGLSL}${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float level=step(.95,abs(vFace.y));vec2 wall=level>.5?vPlace.xz:vec2(vPlace.x+vPlace.z*1.31,vPlace.y);float blot=vnoise(wall*1.7)*.6+vnoise(wall*6.3)*.4,run=vnoise(vec2(wall.x*9.,wall.y*.55))*vnoise(vec2(wall.x*2.3,3.))*(1.-level);${first}
        float grime=clamp(${D}*smoothstep(.45,.95,blot)+${S}*smoothstep(.28,.7,run)+${F}*smoothstep(1.1,.35,${build.lite ? 'uAge.z>0.?vPlace.y+blot*.3:9.' : 'vPlace.y+blot*.3'}),0.,.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*uDirt*2.2,grime);${also}diffuseColor.rgb*=1.-.35*uWet*max(.35,abs(vFace.y));`);
    if (surface) shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', surface.roughness).replace('#include <normal_fragment_maps>', surface.normal);
    if (relief) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec2 bump=vec2(0.);${relief}vec3 along=level>.5?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),vFace)+1e-5),up=level>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);normal=normalize(normal+(viewMatrix*vec4(along*bump.x+up*bump.y,0.)).xyz);}`);
  });
}
/** Old lime plaster, photographed (scripts/realism/build-walls.py) and laid on every wall in its own metres. The picture has depth:
 *  the eye is followed into the surface until it meets it, so cracks have walls and the broken edge of a patch stands forward. Where
 *  rain and frost have been at it longest, the skin has come away from the coat beneath: the second scan. On top lies what no two
 *  walls share: streaks under the eaves, hairline cracks, green at the foot. Phones get the same pictures, flat. */
function limeWall() {
  const color = scanMap('plaster'), relief = scanMap('plaster', 'normal'), old = scanMap('peel'), oldRelief = scanMap('peel', 'normal'), m = new THREE.MeshStandardMaterial({ color: '#d9d0bd', roughness: .95, vertexColors: true, side: THREE.DoubleSide });
  if (!color || !relief || !old || !oldRelief) return aged(m, 'plaster', { dirt: .3, streak: .45, foot: .5, tint: '#5c5038' });
  m.userData.own = true; const deep = !build.lite, steps = 10;
  // How much of the old coat shows: big soft islands, more of them low down, with the scan's own relief deciding the edge.
  const worn = 'float isle=vnoise(wuv*.33+vec2(3.7,9.1))*.62+vnoise(wuv*1.07+vec2(5.,2.))*.38,low=smoothstep(1.5,.1,wuv.y),want=clamp(isle*1.25+low*.36-.655,0.,1.)*(1.-level);';
  const height = q => `mix(texture2D(uPlasterN,(${q})/3.).a,texture2D(uPeelN,(${q})/1.7+.37).a*.9-.12,gone)`;
  return aged(m, 'plaster', { dirt: .34, streak: .6, foot: .45, tint: '#5a4c36', more: { uPlaster: { value: color }, uPlasterN: { value: relief }, uPeel: { value: old }, uPeelN: { value: oldRelief } },
    head: 'uniform sampler2D uPlaster,uPlasterN,uPeel,uPeelN;',
    first: `vec3 faceN=normalize(vFace),eyeW=normalize(vViewPosition*mat3(viewMatrix));if(dot(faceN,eyeW)<0.)faceN=-faceN;
      vec3 tanW=level>.5?vec3(1.,0.,0.):normalize(vec3(faceN.z,0.,-faceN.x)),bitW=level>.5?vec3(0.,0.,-faceN.y):vec3(0.,1.,0.);vec2 wuv=vec2(dot(vPlace,tanW),dot(vPlace,bitW));
      ${worn}float gone=smoothstep(.0,.16,want);
      ${deep ? `{vec3 v=vec3(dot(eyeW,tanW),dot(eyeW,bitW),max(dot(eyeW,faceN),.18));float far=smoothstep(.0009,.0002,fwidth(wuv.x)+fwidth(wuv.y));
        if(far>0.){vec2 slide=v.xy/v.z*mix(.014,.030,gone)*far,q=wuv;float layer=1.,dl=1./${steps}.,h=${height('q')},hp=h;
          for(int i=0;i<${steps};i++){if(h>=layer)break;q-=slide*dl;layer-=dl;hp=h;h=${height('q')};}
          float after=h-layer,before=hp-(layer+dl);q+=slide*dl*clamp(after/(after-before+1e-5),0.,1.);wuv=q;}}` : ''}
      vec2 uvA=wuv/3.,uvB=wuv/1.7+.37;vec4 cA=texture2D(uPlaster,uvA),sA=texture2D(uPlasterN,uvA),cB=texture2D(uPeel,uvB),sB=texture2D(uPeelN,uvB);
      float edge=clamp((want-.16+(sB.a-.5)*.22)*9.,0.,1.);gone=edge;
      vec3 skin=cA.rgb*vec3(1.55,1.85,2.35),coat=cB.rgb*vec3(1.55,1.60,1.66);skin=mix(skin,vec3(dot(skin,vec3(.3,.6,.1))),.30);skin*=mix(vec3(1.),skin*1.12,.75);          // lime is cooler than the wall it was photographed ondiffuseColor.rgb*=mix(skin,coat,gone);
      float lip=smoothstep(.0,.5,edge)*smoothstep(1.,.5,edge);diffuseColor.rgb*=1.-.45*lip;vec4 wallS=mix(sA,sB,gone);`,
    also: `float vein=abs(vnoise(wuv*.8+vec2(3.,11.))-.5),hair=smoothstep(.016,.003,vein)*smoothstep(.34,.56,vnoise(wuv*.31+5.))*(1.-level)*(1.-gone),damp=smoothstep(.8,.05,vPlace.y+blot*.4)*(1.-level);
      diffuseColor.rgb*=(.90+.20*vnoise(wuv*.9+17.))*(1.-.62*hair);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.58,.68,.42),damp*.55);`,
    surface: { roughness: 'float roughnessFactor=clamp(mix(wallS.b*1.25,wallS.b*.5,uWet*.7),.08,1.);', normal: 'vec2 lean=(wallS.xy*2.-1.)*vec2(1.,1.)*1.15;vec3 bentW=normalize(tanW*lean.x+bitW*lean.y+faceN*sqrt(max(.05,1.-dot(lean,lean))));normal=normalize((viewMatrix*vec4(bentW,0.)).xyz);' },
  });
}
let shelf = null;
/** The building materials, shared by everything made of them. */
export function buildingMaterials() {
  if (shelf) return shelf;
  const tinted = (r, g, b) => new THREE.Color(r, g, b), painted = (color, options) => {
    const map = scanMap('planks', 'normal'), m = new THREE.MeshStandardMaterial({ color, vertexColors: true, ...options });
    if (map) { m.normalMap = map; m.onBeforeCompile = packedNormals; m.userData.shaderKey = 'scan'; }
    return m;
  };
  const wood = (name, color, options = {}) => scan(name, { color, vertexColors: true, ...options });
  shelf = {
    wood: aged(wood('planks', tinted(1.25, 1.2, 1.15), { normal: 1.1 }), 'wood', { dirt: .25, streak: .12, foot: .35 }),
    pale: aged(wood('hinoki', tinted(.62, .60, .60), { normal: .8 }), 'pale', { dirt: .3, streak: .15, foot: .2, tint: '#4d4436' }),
    grey: aged(wood('planks', tinted(2.3, 2.45, 2.6), { normal: 1.2 }), 'grey', { dirt: .4, streak: .2, foot: .3 }),
    cladding: aged(scan('cladding', { color: tinted(4.6, 4.2, 3.9), size: 2, normal: 1.1, vertexColors: true }), 'clad', { dirt: .2, streak: .2, foot: .3, tint: '#6a5a48' }),
    // Lime plaster over an earth wall, as old as the house (limeWall, below).
    plaster: limeWall(),
    tile: aged(new THREE.MeshStandardMaterial({ color: '#474c55', roughness: .52, metalness: .06, vertexColors: true, side: THREE.DoubleSide }), 'tile', { dirt: .55, streak: .3, foot: 0, tint: '#63604a' }),
    thatch: aged(scan('thatch', { color: tinted(1.9, 1.7, 1.42), size: 1.7, normal: 1.4, vertexColors: true, side: THREE.DoubleSide }), 'thatch', { dirt: .55, streak: .5, foot: 0, tint: '#4c4a2c' }),
    stone: aged(scan('masonry', { color: tinted(1.25, 1.5, 1.7), size: 2.2, normal: 1.2, vertexColors: true }), 'stone', { dirt: .4, streak: .2, foot: .5, tint: '#41492c' }),
    lacquer: aged(painted('#94291a', { roughness: .72 }), 'lacquer', { dirt: .25, streak: .3, foot: .45, tint: '#4b2a22' }),
    black: aged(painted('#1d1a19', { roughness: .55 }), 'black', { dirt: .3, streak: .3, foot: .3, tint: '#6b6558' }),
    // Fresh paint for what is painted anew every spring: the bridge. Vermilion, whatever colour a piece brings itself, and leaf gold.
    vermilion: aged(painted('#c4391c', { roughness: .46 }), 'vermilion', { dirt: .16, streak: .2, foot: .22, tint: '#5e2a1c' }),
    painted: aged(painted('#ffffff', { roughness: .52 }), 'painted', { dirt: .18, streak: .22, foot: .15, tint: '#5a4a36' }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9a437', metalness: .82, roughness: .30, vertexColors: true }),
    bronze: new THREE.MeshStandardMaterial({ color: '#5d6a52', metalness: .75, roughness: .48, vertexColors: true }),
    bamboo: aged(new THREE.MeshStandardMaterial({ color: '#8f8a52', roughness: .5, vertexColors: true }), 'bamboo', { dirt: .5, streak: .3, foot: .4, tint: '#5a5233' }),
    paper: new THREE.MeshStandardMaterial({ color: '#e9dfca', roughness: .9, emissive: '#ffb25c', emissiveIntensity: 0, vertexColors: true }),
    dark: new THREE.MeshStandardMaterial({ color: '#0d0b0a', roughness: 1, vertexColors: true }),
    cloth: new THREE.MeshStandardMaterial({ color: '#26375a', roughness: .95, vertexColors: true, side: THREE.DoubleSide }),
    rope: new THREE.MeshStandardMaterial({ color: '#8f7d55', roughness: 1, vertexColors: true }),
  };
  return shelf;
}
/** Light build: which material takes over when still things are gathered: plain paint, plaster, metal and rope share one. */
export function commonMaterials() {
  const s = buildingMaterials(), boards = s.wood.clone(), paint = aged(new THREE.MeshStandardMaterial({ roughness: .62, vertexColors: true, side: THREE.DoubleSide }), 'paint', { dirt: .3, streak: .25, foot: 0, tint: '#4c4632' });
  Object.assign(boards, { onBeforeCompile: s.wood.onBeforeCompile, customProgramCacheKey: s.wood.customProgramCacheKey, name: 'boards' }); boards.color.set('#ffffff');
  return m => m.userData.own ? m : m === s.wood || m === s.grey ? boards : m.isMeshStandardMaterial && !m.map && m.emissive.getHex() === 0 ? paint : m;
}
export { range as between, rand as chance, aged as weathered };
