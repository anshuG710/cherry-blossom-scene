// Building blocks for the village, on top of the carpentry in joinery.js: walls with real openings, gabled roofs in tile
// or tin, windows, ramps, and pieces painted in any colour. Everything is laid out in a site's own metres (y 0 is the
// ground, +z the front), in two weights: `c` is what makes a building from afar, `f` what one only sees from close by.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { timber, slab, turned, sweep, tiledSlope, soffit, ridge, kit, buildingMaterials, weathered, between, chance } from '../joinery.js';
import { scan } from '../materials.js';
import { build } from '../performance.js';
import { shared, extend } from '../shared.js';

const C = new THREE.Color();
/** Give a piece one colour of its own, a little different every time. */
export function paint(g, color, vary = .06) { const v = 1 + between(-vary, vary); C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r * v; a[i * 3 + 1] = C.g * v; a[i * 3 + 2] = C.b * v; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const box = (w, h, d, color, vary) => paint(slab(w, h, d), color, vary);
export const pipe = (r, h, color, sides = 8) => paint(turned([[0, 0], [r, 0], [r, h], [0, h]], sides), color);
export const round = (profile, color, sides = 12) => paint(turned(profile, sides), color);
export const strand = (points, r, color = '#1f1f1f', sides = 4) => paint(sweep(Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * 6.283) * r, Math.sin(i / sides * 6.283) * r]), points), color, 0);

let more = null;
export function villageMaterials() {
  if (more) return more; const base = buildingMaterials(), std = options => new THREE.MeshStandardMaterial({ vertexColors: true, ...options });
  more = {
    ...base, lit: base.paper,
    paint: weathered(std({ roughness: .66, side: THREE.DoubleSide }), 'painted', { dirt: .3, streak: .25, foot: .25, tint: '#5a5344' }),
    tin: weathered(std({ roughness: .58, metalness: .16, side: THREE.DoubleSide }), 'tin', { dirt: .5, streak: .5, foot: 0, tint: '#5c3a24' }),
    metal: std({ roughness: .42, metalness: .8 }),
    concrete: weathered(scan('masonry', { color: new THREE.Color(1.9, 1.9, 1.85), size: 3.4, normal: .35, vertexColors: true }), 'concrete', { dirt: .45, streak: .4, foot: .5, tint: '#4c4c3c' }),
    tatami: std({ roughness: .95 }),
    glass: std({ color: '#cfe0dc', roughness: .06, metalness: 0, transparent: true, opacity: .2, depthWrite: false }),
    solar: std({ roughness: .16, metalness: .35 }),
    soft: std({ roughness: .97, side: THREE.DoubleSide }),
    sign: std({ roughness: .7 }),
  };
  for (const [name, m] of Object.entries(more)) m.name ||= name; more.glass.userData.glass = true; more.sign.map = signSheet(); return more;
}

// ── Signs ────────────────────────────────────────────────────────────────────
const WORDS = ['よろづ屋', '診療所', '山里学校', '公民館', '消防団', 'バスのりば', '資源回収', '木工・鍛冶', '水車小屋', '郵便', '朝市', '飲める水', 'お知らせ', '火の用心', '給水塔', '米倉'];
function signSheet() {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 1024; g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 1024);
  g.textAlign = 'center'; g.textBaseline = 'middle'; WORDS.forEach((word, i) => { const x = (i % 2) * 256 + 128, y = Math.floor(i / 2) * 128 + 64; g.fillStyle = '#17120e'; let size = 74; do g.font = `600 ${size -= 4}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`; while (g.measureText(word).width > 236); g.fillText(word, x, y + 4); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}
/** A board with a word on it, painted `color`; the writing is dark on light, or the other way round where the board is dark. */
export function sign(word, w, h, color = '#d9c7a2') { const g = new THREE.PlaneGeometry(w, h), i = Math.max(0, WORDS.indexOf(word)), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / 8); return paint(g, color, 0); }

// ── Walls ────────────────────────────────────────────────────────────────────
/** A wall from one corner to the next with holes left for doors and windows: [from, to, sill, head] along its length. */
export function wall(k, [x0, z0], [x1, z1], y0, y1, { skin = 'plaster', base = null, baseTop = 0, holes = [], thick = .12, tone = 1, color = null } = {}) {
  const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, ry = Math.atan2(-dz, dx);
  const piece = (a, b, p, q, name) => { if (b - a < .01 || q - p < .01) return; const g = slab(b - a, q - p, thick, tone); k.add(name, color && name === 'paint' ? paint(g, color, .02) : g, x0 + dx * (a + b) / 2, (p + q) / 2, z0 + dz * (a + b) / 2, ry); };
  const rect = (a, b, p, q) => { if (base && p < baseTop) { piece(a, b, p, Math.min(q, baseTop), base); if (q > baseTop) piece(a, b, baseTop, q, skin); } else piece(a, b, p, q, skin); };
  let at = 0; for (const [a, b, sill = y0, head = y1] of [...holes].sort((p, q) => p[0] - q[0])) { rect(at, a, y0, y1); rect(a, b, y0, sill); rect(a, b, head, y1); at = b; } rect(at, l, y0, y1);
}
/** A window in a timber frame: glass, bars, and paper or a curtain drawn part of the way. */
export function windowIn(c, f, x, y, z, w, h, { ry = 0, bars = 2, rows = 2, shade = .5, wood = 'wood' } = {}) {
  const put = (k, name, g, dx, dy, dz) => { const co = Math.cos(ry), s = Math.sin(ry); k.add(name, g.rotateY(ry), x + dx * co + dz * s, y + dy, z - dx * s + dz * co); };
  for (const s of [-1, 1]) { put(c, wood, timber(.07, h + .14, .17), s * (w / 2 + .03), h / 2, 0); put(c, wood, timber(w + .14, .07, .18), 0, s < 0 ? -.03 : h + .03, 0); }
  put(c, 'glass', slab(w, h, .012), 0, h / 2, .02); if (shade > 0) put(c, 'lit', slab(w * shade, h, .01), -w * (1 - shade) / 2, h / 2, -.03);
  for (let i = 1; i < bars; i++) put(f, wood, timber(.028, h, .04, { bevel: .002 }), -w / 2 + w * i / bars, h / 2, .03); for (let j = 1; j < rows; j++) put(f, wood, timber(w, .024, .04, { bevel: .002 }), 0, h * j / rows, .03);
}

// ── Roofs ────────────────────────────────────────────────────────────────────
/** Ridge along x. `top` is the height of the walls, `rise` of the ridge above them. Gives back a way to lay things on the slope. */
export function gable(c, { w, d, top, rise, over = .75, end = .5, kind = 'tile', ends = 'plaster', x = 0, z = 0, sag = .04, color = '#7b8a86' }) {
  const Z = d / 2 + over, X = w / 2 + end, s = rise / (d / 2), H = t => top + .16 + rise - s * Z * t - sag * rise * Math.sin(Math.PI * t), slope = { half: () => X, at: t => [H(t), Z * t] }, put = (name, g) => c.add(name, g, x, 0, z);
  for (const turn of [0, Math.PI]) {
    if (kind === 'tile') { put('tile', tiledSlope({ ...slope, tile: .33, course: .37, detail: 4 }).rotateY(turn)); }
    else {
      const N = Math.round(X * 2 / .19), T = 4, position = [], color_ = [], uv = [], index = []; C.set(color);
      for (let j = 0; j <= T; j++) for (let i = 0; i <= N * 2; i++) { const t = j / T, px = -X + i / (N * 2) * X * 2, sheet = Math.floor((px + X) / .76), tone = .8 + .35 * (Math.sin(sheet * 12.9 + turn) * .5 + .5), rust = Math.max(0, Math.sin(sheet * 5.1 + turn * 2) - .55) * (.4 + t); position.push(px, H(t) + (i % 2 ? .016 : -.012), Z * t); uv.push(px, t); color_.push(C.r * tone + rust * .22, C.g * tone * (1 - rust * .5), C.b * tone * (1 - rust * .7)); }
      for (let j = 0; j < T; j++) for (let i = 0; i < N * 2; i++) { const a = j * (N * 2 + 1) + i, b = a + N * 2 + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(color_, 3)); g.setIndex(index); g.computeVertexNormals(); put('tin', g.rotateY(turn));
    }
    if (!build.lite) for (const g of soffit({ ...slope, from: .62, step: .55, rafter: .07 })) put('wood', g.rotateY(turn)); put('wood', timber(X * 2, .15, .05).translate(0, H(1) - .07, Z - .03).rotateY(turn));
  }
  if (kind === 'tile') put('tile', ridge([[-X - .05, H(0) + .02, 0], [0, H(0) - .02, 0], [X + .05, H(0) + .02, 0]], .15, .34)); else put('tin', paint(sweep([[-.22, -.1], [0, .05], [.22, -.1], [0, -.02]], [[-X, H(0) + .02, 0], [X, H(0) + .02, 0]]), color));
  for (const e of [-1, 1]) {
    for (const q of [-1, 1]) put('wood', sweep([[-.03, -.13], [.03, -.13], [.03, .07], [-.03, .07]], [[e * (X - .04), H(0) - .1, 0], [e * (X - .04), H(.5) - .1, q * Z * .5], [e * (X - .04), H(1) - .06, q * Z]], { tone: .85 }));
    const y1 = top + rise, px = e * w / 2; if (ends === 'boards') { for (let i = -Math.floor(d / 2 / .3); i <= d / 2 / .3; i++) { const h = rise * (1 - Math.abs(i * .3) / (d / 2)); if (h > .1) put('cladding', slab(.06, h, .3, between(.8, 1.2)).translate(px, top + h / 2, i * .3)); } }
    else { const tri = new THREE.BufferGeometry(), h = d / 2; tri.setAttribute('position', new THREE.Float32BufferAttribute([px, top, h * e, px, top, -h * e, px, y1, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d, 0, h, rise], 2)); tri.setIndex([0, 1, 2]); tri.computeVertexNormals(); put('plaster', tri); put('wood', timber(.1, rise * .92, .12).translate(px + e * .03, top + rise * .46, 0)); put('wood', timber(.1, .12, d * .56).translate(px + e * .03, top + rise * .44, 0)); }
  }
  /** Lay a piece on the slope: `u` metres along the ridge, `t` down it. */
  const lay = (k, name, g, u, t, front = true, lift = .1) => k.add(name, g.rotateX(Math.atan(s)).translate(x + u, H(t) + lift, z + Z * t).rotateY(front ? 0 : Math.PI));
  return { H, Z, X, lay, slope: s };
}
/** Panels in a frame; the sim counts their kilowatts, so their number follows `kw`. */
export function solarPanels(c, roof, kw, { front = true, u0 = -roof.X + 1, rows = 2 } = {}) { const n = Math.ceil(kw / .42 / rows); for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const u = u0 + i * 1.08, t = .3 + r * (1.72 / roof.Z) * .92; if (u > roof.X - .5 || t > .93) continue; roof.lay(c, 'metal', box(1.06, .035, 1.66, '#8b9094', .02), u, t, front, .13); roof.lay(c, 'solar', box(1.0, .012, 1.6, '#0d1a30', .15), u, t, front, .155); } }

// ── Common parts ─────────────────────────────────────────────────────────────
/** Stone footing, floor, corner posts, wall plates and a ceiling that keeps the light in. */
export function shell(c, { w, d, F, top, floor = 'pale', bays = 3, deep = 2, ceiling = true, footing = 'stone', post = .16 }) {
  c.add(footing, slab(w + .3, F + .5, d + .3, .9), 0, F / 2 - .27, 0); c.add(floor, floor === 'tatami' ? box(w - .1, .05, d - .1, '#a9a368') : slab(w - .1, .05, d - .1), 0, F, 0);
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) c.add('wood', timber(post, top - F + .1, post), -w / 2 + i * w / bays, (top + F) / 2, s * d / 2); for (let j = 1; j < deep; j++) for (const s of [-1, 1]) c.add('wood', timber(post, top - F + .1, post), s * w / 2, (top + F) / 2, -d / 2 + j * d / deep);
  for (const s of [-1, 1]) { c.add('wood', timber(w + .5, .2, .15), 0, top, s * d / 2); c.add('wood', timber(.15, .2, d + .4), s * w / 2, top - .02, 0); } if (ceiling) c.add('wood', slab(w, .04, d, .55), 0, top - .06, 0);
}
/** A gentle ramp with a rail, 1 in 10 or flatter, so everybody comes in by the front door. */
export function ramp(c, f, x, z, F, { wide = 1.5, long = Math.max(1.4, F * 9), rail = true } = {}) {
  const g = new THREE.BufferGeometry(), a = wide / 2, y = F + .02, p = [[-a, y, 0], [a, y, 0], [a, .02, long], [-a, .02, long], [-a, -.3, 0], [a, -.3, 0], [a, -.3, long], [-a, -.3, long]], quad = [[0, 3, 2, 1], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2]], position = [], uv = [], index = [];
  quad.forEach((q, n) => { q.forEach(i => { position.push(...p[i]); uv.push(p[i][0] + p[i][1] * (n ? 1 : 0), p[i][2]); }); index.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3); }); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); c.add('concrete', g, x, 0, z);
  if (rail && F > .12) for (const s of [-1, 1]) { f.add('metal', strand([[x + s * a, F + .85, z], [x + s * a, .87, z + long]], .02, '#9aa09c', 6)); for (const t of [0, .5, 1]) f.add('metal', pipe(.018, .86, '#9aa09c', 6), x + s * a, F * (1 - t), z + long * t); }
}
/** Shelves with things on them, each a small box or jar in its own colour. */
export function shelves(f, x, y, z, w, h, d, { ry = 0, rows = 4, colors = ['#a33f35', '#d9b65c', '#4a6b57', '#e2d8c3', '#395a7a', '#8a5a3c'], full = .85, wood = 'pale' } = {}) {
  const put = (name, g, dx, dy, dz) => { const c = Math.cos(ry), s = Math.sin(ry); f.add(name, g.rotateY(ry), x + dx * c + dz * s, y + dy, z - dx * s + dz * c); };
  for (const s of [-1, 1]) put(wood, timber(.035, h, d), s * w / 2, h / 2, 0); put(wood, slab(w, h, .02, .8), 0, h / 2, -d / 2);
  for (let r = 0; r <= rows; r++) { const yy = .04 + r * (h - .06) / rows; put(wood, timber(w, .028, d), 0, yy, 0); if (r === rows) break; let u = -w / 2 + .08; const kind = Math.floor(chance() * 3); while (u < w / 2 - .12) { const s = between(.09, .22), tall = Math.min((h / rows) * .72, between(.12, .3)); if (chance() < full) { const color = colors[Math.floor(chance() * colors.length)]; put('paint', kind === 1 ? round([[0, 0], [s * .42, 0], [s * .45, tall * .75], [s * .3, tall], [0, tall]], color, 8) : box(s * .88, tall, d * .6, color, .15), u + s / 2, yy + .015 + (kind === 1 ? 0 : tall / 2), between(-.02, .04)); } u += s; } }
}
export function table(k, x, y, z, w, h, d, { wood = 'pale', leg = .07 } = {}) { k.add(wood, timber(w, .05, d), x, y + h, z); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(wood, timber(leg, h, leg), x + a * (w / 2 - leg), y + h / 2, z + b * (d / 2 - leg)); }
export const crate = (k, x, y, z, w = .55, h = .28, d = .38, fill = null, ry = 0) => { const g = []; for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) { g.push(['pale', timber(w, h * .42, .018), 0, h * (.24 + i * .5), s * d / 2]); g.push(['pale', timber(.018, h * .42, d), s * w / 2, h * (.24 + i * .5), 0]); } } g.push(['pale', slab(w, .015, d), 0, .01, 0]); if (fill) for (let i = 0; i < 16; i++) g.push(['soft', round([[0, 0], [.055, .012], [.07, .055], [.05, .1], [0, .115]], fill, 7), (i % 5 - 2) * w * .19 + between(-.02, .02), h * .62 + (i > 9 ? .06 : 0), (Math.floor(i / 5) % 3 - 1) * d * .28]); const c = Math.cos(ry), s = Math.sin(ry); for (const [name, geo, a, b, e] of g) k.add(name, geo.rotateY(ry), x + a * c + e * s, y + b, z - a * s + e * c); };
export const pot = (k, x, y, z, r = .16, plant = '#4d6a35', bloom = null) => { k.add('paint', round([[0, 0], [r * .7, 0], [r, r * 1.5], [r * .9, r * 1.5], [r * .85, r * 1.3], [0, r * 1.3]], '#8a5139'), x, y, z); for (let i = 0; i < 11; i++) { const a = i * 2.4, l = between(.7, 1.5) * r * 1.6, g = new THREE.PlaneGeometry(r * .5, l); g.translate(0, l / 2, 0); k.add('soft', paint(g, i % 4 === 3 && bloom ? bloom : plant, .25), x + Math.sin(a) * r * .3, y + r * 1.25, z + Math.cos(a) * r * .3, a, between(.15, .7)); } };

// ── Bringing it to the ground ────────────────────────────────────────────────
/** Move a local pile of pieces to where it stands. `base` remembers its ground, so damp climbs walls from there. */
export function settle(from, to, matrix, y) { const piles = from.merge(); for (const name in piles) { const g = piles[name]; g.applyMatrix4(matrix); g.setAttribute('base', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(y), 1)); (to[name] ??= []).push(g); } }
export function raise(parent, piles, { name = '', shadow = true, still = true } = {}) { const materials = villageMaterials(), out = []; for (const key in piles) { const mesh = new THREE.Mesh(piles[key].length > 1 ? mergeGeometries(piles[key]) : piles[key][0], materials[key]); if (piles[key].length > 1) piles[key].forEach(g => g.dispose()); mesh.name = `${name} ${key}`; mesh.castShadow = shadow && key !== 'glass'; mesh.receiveShadow = true; mesh.userData.still = still; parent.add(mesh); out.push(mesh); } return out; }
export { THREE, timber, slab, turned, sweep, kit, between, chance, shared, extend };
