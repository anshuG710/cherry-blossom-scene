// The room at the old inn where the visitor lives: reed mats and a strip of polished boards, paper screens towards the veranda,
// a low sofa, a table with tea on it, and the television. It is a small scene of its own, high above the valley where nobody
// looks, and no lamp of it costs the valley anything.
//
// Its light is worked out, not guessed. For every corner of every surface it is measured once how much of the window, of the lamps,
// of the television and of the open room it can see past everything that stands in between (`bake`). What each of them shines
// like just now is then a colour: daylight comes and goes behind the paper, and the walls flicker with whatever is on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { turned } from './joinery.js';
import { scanMap } from './materials.js';
import { build } from './performance.js';

export const HOME = { x: -18, y: 300, z: -18 };                  // where the room stands: over the house, far out of everybody's sight
/** Metres, seen from the sofa: x to the right, -z towards the television. */
export const ROOM = { left: -2.7, right: 2.7, front: -2.4, back: 3.2, high: 2.5, boards: -1.3 };
export const TV = { x: 0, y: 1.19, z: -2.12, w: 1.66, h: .934 };
export const SEAT = { x: -.05, z: .80, yaw: Math.PI, high: .40 };
const WINDOW = { z0: -1.55, z1: 2.13, y0: .34, y1: 1.80 }, LAMP = { x: .15, y: 2.03, z: .55, r: .21 }, ANDON = { x: 2.02, y: .42, z: -1.78, r: .15 };
const clamp = THREE.MathUtils.clamp, V = (x, y, z) => new THREE.Vector3(x, y, z);

// ── Shapes ───────────────────────────────────────────────────────────────────
/** A block with softened edges, cut finely enough for light and shadow to be kept in its corners. `puff` fills it like a cushion. */
function block(w, h, d, { r = .010, fine = .17, puff = 0 } = {}) {
  const half = [w / 2, h / 2, d / 2], b = Math.min(r, Math.min(...half) * .98), long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, position = [], normal = [], uv = [], index = [];
  const lines = k => { const e = half[k] - b, n = Math.max(1, Math.ceil(2 * e / fine)), mid = Array.from({ length: n + 1 }, (_, i) => -e + 2 * e * i / n); return b > .001 ? [-half[k], ...(b > .03 ? [-half[k] + b * .15, -half[k] + b * .45] : [-half[k] + b * .3]), ...mid, ...(b > .03 ? [half[k] - b * .45, half[k] - b * .15] : [half[k] - b * .3]), half[k]] : mid; };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, us = lines(u), vs = lines(v), base = position.length / 3, along = u === long || (a === long && half[u] > half[v]) ? u : v, across = along === u ? v : u;
    for (const p of us) for (const q of vs) {
      const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s * half[a]; c[u] = p; c[v] = q; let l = 0; const inner = c.map((x, k) => clamp(x, -(half[k] - b), half[k] - b)); for (let k = 0; k < 3; k++) { n[k] = c[k] - inner[k]; l += n[k] * n[k]; } l = Math.sqrt(l) || 1; if (b <= .001) { n[a] = s; l = 1; }
      const fat = puff * (1 - (p / half[u]) ** 2) * (1 - (q / half[v]) ** 2); for (let k = 0; k < 3; k++) { n[k] /= l; c[k] = b > .001 ? inner[k] + n[k] * b : c[k]; } c[a] += s * fat; if (puff) { n[u] += 2.4 * fat * p / half[u] ** 2; n[v] += 2.4 * fat * q / half[v] ** 2; const m = Math.hypot(...n); n.forEach((_, k) => { n[k] /= m; }); } position.push(...c); normal.push(...n); uv.push(c[across] + a * .37, c[along] + a * .61);
    }
    const m = vs.length; for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < m - 1; j++) { const o = base + i * m + j; s > 0 ? index.push(o, o + m, o + m + 1, o, o + m + 1, o + 1) : index.push(o, o + m + 1, o + m, o, o + 1, o + m + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
}
/** A wall, floor or ceiling facing `n`, as a net of small squares with its uvs in metres. */
function sheet(from, across, up, fine = .13) {
  const w = Math.hypot(...across), h = Math.hypot(...up), n = Math.ceil(w / fine), m = Math.ceil(h / fine), g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, uv = g.attributes.uv, a = V(...across), b = V(...up), o = V(...from), q = V(), face = V().crossVectors(a, b).normalize(), no = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const s = p.getX(i) + .5, t = p.getY(i) + .5; q.copy(o).addScaledVector(a, s).addScaledVector(b, t); p.setXYZ(i, q.x, q.y, q.z); no.setXYZ(i, face.x, face.y, face.z); uv.setXY(i, s * w, t * h); } return g;
}

// ── Pictures nobody has scanned: woven rush, cloth, paper, a scroll ──────────
function drawn(w, h, paint, repeat = true) {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping; return map;
}
const speckle = (seed = 5) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rush = () => drawn(512, 512, (c, w, h) => { const r = speckle(11); for (let y = 0; y < h; y += 4) { const light = 128 + r() * 26, green = 1 + (r() - .5) * .05; c.fillStyle = `rgb(${light + 38 | 0},${(light + 30) * green | 0},${light - 22 | 0})`; c.fillRect(0, y, w, 3); c.fillStyle = 'rgba(58,50,24,.42)'; c.fillRect(0, y + 3, w, 1); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(${r() > .5 ? '255,246,206' : '70,58,26'},${.05 + r() * .13})`; c.fillRect(r() * w, y, 20 + r() * 90, 3); } } for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(48,42,20,.10)'; c.fillRect(x, 0, 2, h); } });
const weave = (a, b, seed) => drawn(256, 256, (c, w, h) => { const r = speckle(seed); c.fillStyle = a; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const over = (x + y) / 4 % 2; c.fillStyle = over ? b : a; c.globalAlpha = .45 + r() * .5; c.fillRect(x, y, over ? 4 : 3, over ? 3 : 4); c.globalAlpha = .16; c.fillStyle = '#000'; c.fillRect(x, y + 3, 4, 1); } c.globalAlpha = 1; });
const washi = () => drawn(256, 256, (c, w, h) => { const r = speckle(31); c.fillStyle = '#efe7d6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.strokeStyle = `rgba(${r() > .5 ? '255,252,240' : '150,132,100'},${.05 + r() * .14})`; c.lineWidth = .5 + r(); const x = r() * w, y = r() * h, a = r() * 6.3, l = 6 + r() * 26; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .5 + r() * 6, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } });
const earth = () => drawn(256, 256, (c, w, h) => { const r = speckle(3); c.fillStyle = '#c9b48c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${r() > .55 ? '244,226,186' : '112,88,52'},${.05 + r() * .16})`; const s = .6 + r() * 1.6; c.fillRect(r() * w, r() * h, s * (1 + r() * 2), s); } });
/** Branches with their leaves: the shadow that moves on the paper when the sun is out. */
const twigs = () => drawn(512, 256, (c, w, h) => { const r = speckle(77); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#000'; const leaf = (x, y, a, s) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(s, 0, s, s * .34, 0, 0, 7); c.fill(); c.restore(); }; for (let k = 0; k < 5; k++) { let x = r() * w, y = -4, a = 1.2 + r() * .8; for (let i = 0; i < 26; i++) { const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 7; c.lineWidth = Math.max(.8, 5 - i * .18); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny; a += (r() - .5) * .5; if (i > 3) for (let n = 0; n < 3; n++) for (const o of [-w, 0, w]) leaf(x + o + r() * 8 - 4, y + r() * 8 - 4, r() * 6.3, 5 + r() * 5); } } });
/** Ink on paper: the mountain, a branch, and a red seal. */
const scroll = () => drawn(256, 640, (c, w, h) => { const r = speckle(19); c.fillStyle = '#5a6a58'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(214,196,140,${.05 + r() * .1})`; c.fillRect(r() * w, r() * h, 3, 3); } c.fillStyle = '#ece4d0'; c.fillRect(26, 92, w - 52, h - 176); c.save(); c.beginPath(); c.rect(26, 92, w - 52, h - 176); c.clip();
  for (let k = 0; k < 24; k++) { c.fillStyle = `rgba(70,84,92,${.02 + k * .0011})`; c.beginPath(); c.moveTo(20, 330); c.quadraticCurveTo(84, 300, 116, 214 + k * .8); c.lineTo(142, 212 + k * .8); c.quadraticCurveTo(176, 300, 240, 332); c.lineTo(240, 352 + k); c.lineTo(20, 352 + k); c.fill(); } c.fillStyle = '#f4eee0'; c.beginPath(); c.moveTo(106, 236); c.lineTo(117, 214); c.lineTo(142, 212); c.lineTo(156, 238); c.lineTo(146, 232); c.lineTo(136, 244); c.lineTo(126, 231); c.lineTo(116, 243); c.fill();
  c.strokeStyle = '#2b2522'; c.lineCap = 'round'; let x = 30, y = 468, a = -.35; for (let i = 0; i < 22; i++) { const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; c.lineWidth = 7 - i * .28; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny; a += (r() - .52) * .55; if (i > 4) for (let n = 0; n < 5; n++) { const bx = x + (r() - .5) * 44, by = y + (r() - .5) * 40; c.fillStyle = `rgba(${206 + r() * 30 | 0},${120 + r() * 46 | 0},${132 + r() * 30 | 0},.8)`; for (let p = 0; p < 5; p++) { c.beginPath(); c.ellipse(bx + Math.cos(p * 1.257) * 3, by + Math.sin(p * 1.257) * 3, 2.8, 2, p * 1.257, 0, 7); c.fill(); } } } c.fillStyle = '#b23a26'; c.fillRect(198, 500, 16, 16); c.restore(); }, false);
/** Sliding doors: gold mist over pale paper, and geese going home. */
const doors = () => drawn(512, 512, (c, w, h) => { const r = speckle(47); c.fillStyle = '#ddd3ba'; c.fillRect(0, 0, w, h); for (let k = 0; k < 15; k++) { const y = 90 + r() * 360, x = r() * w, l = 90 + r() * 170; for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(196,158,84,.035)'; for (const o of [-w, 0, w]) { c.beginPath(); c.ellipse(x + o, y, l + i * 6, 9 + i * 3, 0, 0, 7); c.fill(); } } } for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(176,136,60,${r() * .22})`; c.fillRect(r() * w, r() * h, 2, 2); } c.strokeStyle = 'rgba(60,56,52,.75)'; c.lineWidth = 3; c.lineCap = 'round'; for (const [x, y, s] of [[120, 130, 1], [160, 112, .9], [198, 122, .8], [232, 104, .75], [330, 170, .7]]) { c.beginPath(); c.moveTo(x - 15 * s, y - 6 * s); c.quadraticCurveTo(x - 6 * s, y - 8 * s, x, y); c.quadraticCurveTo(x + 6 * s, y - 9 * s, x + 16 * s, y - 4 * s); c.stroke(); } });

// ── What stands in the room ──────────────────────────────────────────────────
/** Everything there is, as [material, geometry] with the boxes that keep light away. Plain numbers, so it can be checked without a screen. */
export function furnish() {
  const parts = [], solid = [], put = (material, g, x = 0, y = 0, z = 0, { ry = 0, rz = 0, tone = 1, stops = true } = {}) => {
    if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); const n = g.attributes.position.count, tint = Array.isArray(tone) ? tone : [tone, tone, tone]; g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => tint[i % 3]), 3)); if (g.attributes.color) g.deleteAttribute('color');
    // Round things keep away less light than the box around them would: `stops` is their share of it.
    if (stops) { g.computeBoundingBox(); const { min, max } = g.boundingBox, k = stops === true ? 0 : (1 - stops) / 2, dx = (max.x - min.x) * k, dz = (max.z - min.z) * k; solid.push([min.x + dx, min.y + (k ? .01 : 0), min.z + dz, max.x - dx, max.y - (k ? .02 : 0), max.z - dz]); } parts.push([material, g]);
  };
  const { left: L, right: R, front: F, back: B, high: H, boards: E } = ROOM, w = R - L, d = B - F, tone = i => .86 + .28 * ((i * .618) % 1);
  // Boards in front of the television, then mats: rows of two, with a dark ribbon along each long side.
  for (let i = 0; i < 9; i++) { const z = F + (E - F) * (i + .5) / 9; put('floor', block(w, .02, (E - F) / 9 - .003, { r: .002, fine: .12 }), 0, -.010, z, { tone: tone(i), stops: false }); }
  for (let row = 0; row < 5; row++) { const z0 = E + row * .9, z1 = Math.min(B, z0 + .9); for (const [a, b] of row % 2 ? [[L, 0], [0, R]] : [[L, L + .9], [L + .9, R - .9], [R - .9, R]]) put('mat', sheet([a + .002, .001, z1 - .03], [b - a - .004, 0, 0], [0, 0, -(z1 - z0 - .06)], .12), 0, 0, 0, { tone: [.97 + .06 * ((row * 3 + a) % 1), 1, .96], stops: false }); for (const z of [z0 + .015, z1 - .015]) put('ribbon', sheet([L, .0022, z + .015], [w, 0, 0], [0, 0, -.03], .14), 0, 0, 0, { stops: false }); }
  // Walls of clay plaster between dark posts, a ceiling of boards on battens.
  put('plaster', sheet([L, 0, F], [w, 0, 0], [0, H, 0]), 0, 0, 0, { stops: false }); put('plaster', sheet([R, 0, F], [0, 0, d], [0, H, 0]), 0, 0, 0, { stops: false }); put('plaster', sheet([R, 0, B], [-w, 0, 0], [0, H, 0]), 0, 0, 0, { stops: false }); put('plaster', sheet([L, 0, B], [0, 0, -d], [0, H, 0]), 0, 0, 0, { stops: false });
  put('ceiling', sheet([L, H, F], [w, 0, 0], [0, 0, d], .16), 0, 0, 0, { stops: false }); for (let i = 0; i < 9; i++) put('wood', block(w, .035, .032, { r: .003, fine: .3 }), 0, H - .018, F + .3 + i * (d - .6) / 8, { stops: false });
  const post = (x, z) => put('wood', block(.115, H, .115, { r: .006, fine: .2 }), x, H / 2, z), rail = (y, h = .10, out = .035) => { for (const z of [F + out / 2, B - out / 2]) put('wood', block(w, h, out, { r: .004, fine: .2 }), 0, y, z, { stops: false }); for (const x of [L + out / 2, R - out / 2]) put('wood', block(out, h, d, { r: .004, fine: .2 }), x, y, (F + B) / 2, { stops: false }); };
  for (const x of [L + .04, R - .04]) for (const z of [F + .04, B - .04]) post(x, z); post(L + .03, WINDOW.z0 - .13); post(L + .03, WINDOW.z1 + .13); post(R - .03, -.95); post(R - .03, 1.05); rail(1.90, .11); rail(.045, .09, .02);
  // The screens towards the veranda: four frames with their lattice, plain boards at the foot.
  { const n = 4, one = (WINDOW.z1 - WINDOW.z0) / n, x = L + .045; for (let i = 0; i < n; i++) { const z = WINDOW.z0 + one * (i + .5), deep = x + (i % 2 ? .034 : 0); for (const s of [-1, 1]) put('wood', block(.028, 1.80, .036, { r: .003, fine: .2 }), deep, .93, z + s * (one / 2 - .012), { stops: false }); for (const y of [.045, .335, 1.82]) put('wood', block(.028, y < .1 ? .06 : .04, one, { r: .003, fine: .2 }), deep, y, z, { stops: false }); put('cedar', block(.012, .27, one - .06, { r: .002, fine: .14 }), deep, .19, z, { stops: false }); for (let k = 1; k < 4; k++) put('wood', block(.014, 1.46, .009, { r: 0, fine: .24 }), deep + .003, 1.07, z - one / 2 + one * k / 4, { stops: false }); for (let k = 1; k < 7; k++) put('wood', block(.012, .009, one - .05, { r: 0, fine: .24 }), deep + .003, .335 + 1.485 * k / 7, z, { stops: false }); put('paper', sheet([deep - .008, .35, z + one / 2 - .02], [0, 0, -(one - .04)], [0, 1.46, 0], .16), 0, 0, 0, { stops: false }); } }
  put('paper', sheet([L + .012, 1.99, WINDOW.z1], [0, 0, -(WINDOW.z1 - WINDOW.z0)], [0, .34, 0], .16), 0, 0, 0, { stops: false }); for (let k = 0; k <= 40; k++) put('wood', block(.012, .36, .012, { r: 0, fine: .3 }), L + .022, 2.16, WINDOW.z0 + (WINDOW.z1 - WINDOW.z0) * k / 40, { stops: false }); for (const y of [1.98, 2.35]) put('wood', block(.03, .03, WINDOW.z1 - WINDOW.z0, { r: .003, fine: .3 }), L + .02, y, (WINDOW.z0 + WINDOW.z1) / 2, { stops: false });
  // Papered doors on the other side; behind the sofa a chest and the way out, with a short curtain.
  for (const [i, z] of [-.44, .54].entries()) { const x = R - .035 - (i ? .03 : 0); put('doors', sheet([x - .012, .03, z - .48], [0, 0, .96], [0, 1.8, 0], .15), 0, 0, 0, { stops: false }); for (const s of [-1, 1]) put('lacquer', block(.03, 1.82, .026, { r: .003, fine: .24 }), x, .92, z + s * .48, { stops: false }); for (const y of [.02, 1.83]) put('lacquer', block(.03, .026, .97, { r: .003, fine: .24 }), x, y, z, { stops: false }); put('brass', turned([[0, 0], [.026, 0], [.03, .004], [.026, .006], [.018, .002], [0, .002]], 14, 1).rotateZ(Math.PI / 2), x - .012, .88, z + (i ? .40 : -.40), { stops: false }); }
  put('cedar', sheet([R - .9, 0, B - .014], [-1.0, 0, 0], [0, 1.85, 0], .15), 0, 0, 0, { tone: .55, stops: false }); for (const s of [-1, 1]) put('wood', block(.07, 1.9, .05, { r: .004, fine: .2 }), R - 1.4 + s * .53, .95, B - .02, { stops: false }); for (let i = 0; i < 3; i++) put('indigo', block(.325, .62, .008, { r: .003, fine: .1 }), R - 1.4 + (i - 1) * .335, 1.52, B - .06, { stops: false });
  put('cedar', block(1.25, .86, .42, { r: .008 }), -1.45, .43, B - .24, { tone: .8 }); for (let row = 0; row < 3; row++) for (const s of [-1, 1]) { put('cedar', block(.59, .25, .02, { r: .005, fine: .13 }), -1.45 + s * .305, .15 + row * .28, B - .455, { tone: .92 + .06 * s, stops: false }); put('iron', block(.09, .012, .018, { r: .004 }), -1.45 + s * .305, .17 + row * .28, B - .474, { stops: false }); }
  // The long low cabinet, and the television on it.
  put('cedar', block(2.7, .36, .38, { r: .007 }), 0, .29, F + .22, { tone: .92 }); put('cedar', block(2.78, .035, .43, { r: .006, fine: .11 }), 0, .485, F + .235, { tone: 1.05 }); for (const x of [-1.25, 1.25]) put('wood', block(.06, .11, .34, { r: .005 }), x, .055, F + .22); for (let i = 0; i < 4; i++) { put('cedar', block(.645, .30, .016, { r: .004, fine: .12 }), -1.0 + i * .667, .29, F + .415, { tone: tone(i + 3), stops: false }); put('iron', block(.10, .010, .014, { r: .003 }), -1.0 + i * .667, .37, F + .428, { stops: false }); }
  put('black', block(TV.w + .036, TV.h + .036, .035, { r: .006, fine: .3 }), TV.x, TV.y, TV.z - .02); put('black', block(.42, .012, .20, { r: .004 }), TV.x, .509, TV.z - .02); put('black', block(.09, .20, .03, { r: .004 }), TV.x, .60, TV.z - .03, { stops: false });
  // A vase with a branch, books, a small bowl.
  put('glaze', turned([[0, 0], [.055, 0], [.085, .06], [.092, .13], [.066, .22], [.034, .27], [.030, .31], [.042, .335], [.034, .33]], 28, 1), -1.16, .503, F + .20, { tone: [.42, .56, .58], stops: .6 }); put('glaze', turned([[0, 0], [.03, 0], [.07, .035], [.082, .06], [.076, .058], [.05, .03], [0, .02]], 24, 1), 1.05, .503, F + .20, { tone: [.86, .82, .74], stops: false });
  for (const [i, [t, h]] of [[.030, .20], [.022, .215], [.038, .19], [.026, .21], [.020, .185]].entries()) put('book', block(t, h, .15, { r: .002 }), 1.20 + [0, .030, .064, .100, .128][i], .503 + h / 2, F + .19, { tone: [[.62, .22, .18], [.86, .80, .66], [.20, .30, .42], [.72, .58, .26], [.34, .42, .30]][i], rz: i === 4 ? -.16 : 0, stops: i === 2 });
  // Scroll and clock.
  put('scroll', sheet([2.02 - .20, .98, F + .012], [.40, 0, 0], [0, .94, 0], .1), 0, 0, 0, { stops: false }); for (const y of [.975, 1.925]) put('wood', block(.46, .022, .022, { r: .01, fine: .12 }), 2.02, y, F + .02, { stops: false });
  put('wood', turned([[0, 0], [.135, 0], [.142, .012], [.136, .035], [.122, .034], [.118, .022], [0, .022]], 40, 1).rotateX(Math.PI / 2), -1.72, 1.52, F, { stops: false }); put('dial', turned([[0, 0], [.118, 0], [.118, .002], [0, .002]], 40, 1).rotateX(Math.PI / 2), -1.72, 1.52, F + .022, { stops: false }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; put('ink', block(i % 3 ? .005 : .008, i % 3 ? .014 : .024, .003, { r: 0 }).rotateZ(-a), -1.72 + Math.sin(a) * .098, 1.52 + Math.cos(a) * .098, F + .026, { stops: false }); }
  // The sofa: a low frame of oak, deep cushions, one of them well sat in.
  const sx = .35, sz = SEAT.z + .02; put('wood', block(2.04, .10, .80, { r: .012 }), sx, .15, sz, { tone: 1.5 }); for (const s of [-1, 1]) { put('wood', block(.075, .50, .80, { r: .018 }), sx + s * 1.02, .29, sz, { tone: 1.5 }); for (const z of [-.33, .33]) put('wood', block(.06, .12, .06, { r: .01 }), sx + s * .92, .06, sz + z, { tone: 1.4 }); }
  put('wood', block(2.0, .46, .05, { r: .012 }), sx, .43, sz + .40, { tone: 1.5 }); for (const s of [-1, 1]) { put('cloth', block(.955, .19, .70, { r: .055, fine: .10, puff: .018 }), sx + s * .482, .295, sz - .04, { stops: .9 }); put('cloth', block(.95, .44, .17, { r: .07, fine: .09, puff: .035 }).rotateX(.16), sx + s * .482, .60, sz + .225, { stops: .5 }); }
  put('ochre', block(.42, .42, .10, { r: .045, fine: .07, puff: .045 }).rotateX(.30), sx + .70, .585, sz + .06, { ry: .30, stops: .4 });
  // The table: tea, a bowl of tangerines and the remote control.
  put('cedar', block(1.16, .042, .56, { r: .014, fine: .10 }), .02, .365, -.42, { tone: 1.02 }); for (const x of [-.46, .50]) for (const z of [-.62, -.22]) put('wood', block(.052, .345, .052, { r: .008 }), x, .172, z); put('wood', block(.92, .03, .05, { r: .006 }), .02, .12, -.42, { stops: false });
  put('lacquer', block(.42, .014, .29, { r: .006, fine: .07 }), -.22, .393, -.40, { stops: false }); put('glaze', turned([[0, 0], [.040, 0], [.068, .025], [.076, .055], [.060, .092], [.034, .105], [.012, .108], [.014, .122], [0, .128]], 26, 1), -.31, .400, -.44, { tone: [.36, .28, .22], stops: .55 }); put('glaze', turned([[0, .0], [.012, 0], [.010, .05], [0, .052]], 10, 1).rotateZ(-.95), -.245, .435, -.44, { tone: [.36, .28, .22], stops: false }); { const g = new THREE.TorusGeometry(.055, .006, 8, 22, Math.PI); put('glaze', g, -.31, .485, -.44, { tone: [.20, .15, .11], stops: false }); }
  put('glaze', turned([[0, 0], [.022, 0], [.024, .008], [.034, .03], [.036, .062], [.033, .061], [.030, .03], [.030, .046], [0, .046]], 22, 1), -.11, .400, -.33, { tone: [.80, .78, .70], stops: false }); put('tea', turned([[0, 0], [.031, 0], [0, .0005]], 22, 1), -.11, .4475, -.33, { stops: false });
  put('wood', turned([[0, 0], [.055, 0], [.11, .032], [.135, .066], [.128, .066], [.10, .038], [.05, .012], [0, .010]], 30, 1), .33, .386, -.46, { tone: 1.7, stops: .5 }); for (const [x, y, z, s] of [[-.045, .042, .02, 1], [.04, .043, .03, .95], [.005, .044, -.05, 1.04], [.002, .098, .004, .98]]) { const g = new THREE.SphereGeometry(.037 * s, 20, 14); g.scale(1, .84, 1); put('peel', g, .33 + x, .386 + y, -.46 + z, { stops: false }); put('ink', new THREE.SphereGeometry(.004, 6, 5), .33 + x, .386 + y + .031 * s, -.46 + z, { tone: [.25, .45, .15], stops: false }); }
  put('black', block(.045, .014, .165, { r: .006, fine: .06 }), .10, .394, -.29, { ry: .5, stops: false });
  // A cushion for whoever likes the floor better.
  put('ochre', block(.58, .075, .58, { r: .034, fine: .08, puff: .030 }), 1.62, .055, .02, { ry: .22, tone: [.62, .72, .80], stops: .75 });
  // Lamps: a paper box under the ceiling and a standing one in the corner.
  put('lamp', block(LAMP.r * 2, .20, LAMP.r * 2, { r: 0, fine: .06 }), LAMP.x, LAMP.y, LAMP.z, { stops: false }); for (const x of [-1, 1]) for (const z of [-1, 1]) put('wood', block(.016, .225, .016, { r: 0 }), LAMP.x + x * LAMP.r, LAMP.y, LAMP.z + z * LAMP.r, { stops: false }); for (const y of [-.107, .107]) for (const s of [-1, 1]) { put('wood', block(LAMP.r * 2 + .02, .014, .016, { r: 0 }), LAMP.x, LAMP.y + y, LAMP.z + s * LAMP.r, { stops: false }); put('wood', block(.016, .014, LAMP.r * 2 + .02, { r: 0 }), LAMP.x + s * LAMP.r, LAMP.y + y, LAMP.z, { stops: false }); } put('black', block(.007, H - LAMP.y - .10, .007, { r: 0 }), LAMP.x, (H + LAMP.y + .10) / 2, LAMP.z, { stops: false });
  put('lamp', block(ANDON.r * 1.86, .56, ANDON.r * 1.86, { r: 0, fine: .07 }), ANDON.x, ANDON.y, ANDON.z, { stops: false }); for (const x of [-1, 1]) for (const z of [-1, 1]) put('wood', block(.018, .76, .018, { r: .002 }), ANDON.x + x * ANDON.r, .38, ANDON.z + z * ANDON.r, { stops: false }); for (const y of [.13, .42, .71]) for (const s of [-1, 1]) { put('wood', block(ANDON.r * 2, .014, .014, { r: 0 }), ANDON.x, y, ANDON.z + s * ANDON.r, { stops: false }); put('wood', block(.014, .014, ANDON.r * 2, { r: 0 }), ANDON.x + s * ANDON.r, y, ANDON.z, { stops: false }); } put('wood', block(.34, .03, .34, { r: .005 }), ANDON.x, .055, ANDON.z);
  // Whoever sits there keeps light away as well: back, lap and legs.
  solid.push([SEAT.x - .20, .42, SEAT.z - .12, SEAT.x + .20, 1.02, SEAT.z + .16], [SEAT.x - .10, 1.02, SEAT.z - .16, SEAT.x + .10, 1.30, SEAT.z + .08], [SEAT.x - .19, .42, SEAT.z - .50, SEAT.x + .19, .62, SEAT.z - .1], [SEAT.x - .19, .02, SEAT.z - .52, SEAT.x + .19, .5, SEAT.z - .38]);
  return { parts, solid };
}

// ── Light ────────────────────────────────────────────────────────────────────
/** Four numbers for each corner: how much of the window, the lamps, the television and the open room it sees. Goes on in small steps; every `yield` is a chance to do something else. */
export function* bake(parts, solid) {
  const boxes = Float32Array.from(solid.flat()), N = solid.length, RAYS = build.lite ? 20 : 34, REACH = 1.5, dirs = Array.from({ length: RAYS }, (_, i) => { const u = (i + .5) / RAYS, a = i * 2.39996323, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]; });
  /** How far a ray gets before it meets something, up to `most`. */
  const far = (x, y, z, dx, dy, dz, most) => { const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); for (let k = 0; k < N * 6; k += 6) { const ax = (boxes[k] - x) * ix, bx = (boxes[k + 3] - x) * ix, ay = (boxes[k + 1] - y) * iy, by = (boxes[k + 4] - y) * iy, az = (boxes[k + 2] - z) * iz, bz = (boxes[k + 5] - z) * iz, t0 = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)), t1 = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)); if (t1 > Math.max(t0, 0) && t0 < most) { if (t0 > 0) most = t0; else if (t1 > .02) return 0; } } return most; };
  // Points on each source with the area each stands for. The lamps are small balls of light: from any side one sees the same.
  const pane = [], glass = [], balls = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) pane.push([ROOM.left + .07, WINDOW.y0 + (WINDOW.y1 - WINDOW.y0) * (j + .5) / 3, WINDOW.z0 + (WINDOW.z1 - WINDOW.z0) * (i + .5) / 8]); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) glass.push([TV.x + TV.w * ((i + .5) / 4 - .5), TV.y + TV.h * ((j + .5) / 2 - .5), TV.z + .01]);
  for (const [l, much] of [[LAMP, 1], [ANDON, .34]]) for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) balls.push([l.x + a * l.r * .9, l.y + b * l.r * .6, l.z + c * l.r * .9, much * l.r * l.r * Math.PI / 5]);
  const paneArea = (WINDOW.y1 - WINDOW.y0) * (WINDOW.z1 - WINDOW.z0) / pane.length / Math.PI, glassArea = TV.w * TV.h / glass.length / Math.PI; let since = 0;
  for (const [, g] of parts) {
    const p = g.attributes.position, n = g.attributes.normal, lit = new Float32Array(p.count * 4), known = new Map();
    for (let i = 0; i < p.count; i++) {
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x = p.getX(i) + nx * .012, y = p.getY(i) + ny * .012, z = p.getZ(i) + nz * .012, key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)},${nx.toFixed(1)},${ny.toFixed(1)},${nz.toFixed(1)}`, before = known.get(key); if (before !== undefined) { for (let k = 0; k < 4; k++) lit[i * 4 + k] = lit[before * 4 + k]; continue; } known.set(key, i);
      const from = (points, area, ax, az, slot) => { let sum = 0; for (const s of points) { const dx = s[0] - x, dy = s[1] - y, dz = s[2] - z, q = dx * dx + dy * dy + dz * dz, r = Math.sqrt(q), in1 = (dx * nx + dy * ny + dz * nz) / r, out1 = ax || az ? -(dx * ax + dz * az) / r : 1; if (in1 <= 0 || out1 <= 0) continue; const much = in1 * out1 / Math.max(q, .03) * (area || s[3] / Math.PI); if (much > 1e-5 && far(x, y, z, dx / r, dy / r, dz / r, r - .05) >= r - .051) sum += much; } lit[i * 4 + slot] = sum; };
      from(pane, paneArea, 1, 0, 0); from(balls, 0, 0, 0, 1); from(glass, glassArea, 0, 1, 2);
      // The open room: rays all round, weighed by how far they get.
      const s = nz < 0 ? -1 : 1, a = -1 / (s + nz), b = nx * ny * a, t = [1 + s * nx * nx * a, s * b, -s * nx], v = [b, s + ny * ny * a, -ny]; let open = 0;
      for (const [u, w, h] of dirs) { const dx = t[0] * u + v[0] * w + nx * h, dy = t[1] * u + v[1] * w + ny * h, dz = t[2] * u + v[2] * w + nz * h; let most = REACH; if (dx < 0) most = Math.min(most, (ROOM.left - x) / dx); else if (dx > 0) most = Math.min(most, (ROOM.right - x) / dx); if (dy < 0) most = Math.min(most, -y / dy); else if (dy > 0) most = Math.min(most, (ROOM.high - y) / dy); if (dz < 0) most = Math.min(most, (ROOM.front - z) / dz); else if (dz > 0) most = Math.min(most, (ROOM.back - z) / dz); const got = Math.max(0, far(x, y, z, dx, dy, dz, Math.max(0, most))) / REACH; open += got * (2 - got); }
      lit[i * 4 + 3] = open / RAYS; if (++since % 24 === 0) yield;
    }
    g.setAttribute('lit', new THREE.BufferAttribute(lit, 4));
  }
}

const vertexShader = `attribute vec3 tint;attribute vec4 lit;varying vec3 vAt,vFace,vTint;varying vec4 vLit;varying vec2 vMap;
void main(){vAt=position;vFace=normal;vTint=tint;vLit=lit;vMap=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const num = v => v.toFixed(4);
/** What the picture throws into the room, and what every glossy thing gives back of it, of the window and of the lamps. */
const lightGLSL = `uniform sampler2D tv;uniform vec3 sky,lamp,eye;uniform float shine;
vec3 onAir(vec2 q,float soft){vec3 c=textureLod(tv,q,soft).rgb;return pow(c,vec3(2.2))*shine;}
float panel(vec2 q,vec2 a,vec2 b,float soft){vec2 k=smoothstep(a-soft,a+soft,q)*smoothstep(b+soft,b-soft,q);return k.x*k.y;}
vec3 mirrored(vec3 p,vec3 r,float rough){
 vec3 sum=vec3(0.);
 if(r.z<-.01){float t=(${num(TV.z)}-p.z)/r.z;vec2 q=(p+r*t).xy;float soft=rough*t*.55+.004;sum+=onAir(clamp((q-vec2(${num(TV.x)},${num(TV.y)}))/vec2(${num(TV.w)},${num(TV.h)})+.5,0.,1.),1.5+log2(1.+soft*90.))*panel(q,vec2(${num(TV.x - TV.w / 2)},${num(TV.y - TV.h / 2)}),vec2(${num(TV.x + TV.w / 2)},${num(TV.y + TV.h / 2)}),soft)*step(0.,t);}
 if(r.x<-.01){float t=(${num(ROOM.left + .05)}-p.x)/r.x;vec2 q=(p+r*t).zy;float soft=rough*t*.55+.01;float bars=mix(.72,1.,smoothstep(.0,.06,soft));sum+=sky*bars*panel(q,vec2(${num(WINDOW.z0)},${num(WINDOW.y0)}),vec2(${num(WINDOW.z1)},${num(WINDOW.y1)}),soft);}
 {vec3 to=vec3(${num(LAMP.x)},${num(LAMP.y)},${num(LAMP.z)})-p;float t=dot(to,r),d=length(to-r*t),soft=rough*t*.5+.01;sum+=lamp*smoothstep(${num(LAMP.r)}+soft,${num(LAMP.r)}-soft,d)*step(0.,t);}
 return sum;
}`;
const fragmentShader = `varying vec3 vAt,vFace,vTint;varying vec4 vLit;varying vec2 vMap;uniform sampler2D map;uniform sampler2D relief;uniform vec3 color;uniform vec2 size;uniform float rough,gloss,bumps;uniform vec3 bounce;
${lightGLSL}
void main(){
 vec3 N=normalize(gl_FrontFacing?vFace:-vFace),V=normalize(eye-vAt),base=color*vTint;vec2 q=vMap/size;
 #ifdef PICTURE
 base*=texture2D(map,q).rgb;
 #endif
 vec3 M=N;
 #ifdef RELIEF
 {vec3 dp=dFdx(vAt),dq=dFdy(vAt);vec2 a=dFdx(q),b=dFdy(q);vec3 T=dp*b.y-dq*a.y,B=dq*a.x-dp*b.x;float k=1./max(1e-9,sqrt(max(dot(T,T),dot(B,B))));vec2 n=(texture2D(relief,q).xy*2.-1.)*bumps;M=normalize(N+(T*n.x+B*n.y)*k*(dot(cross(dp,dq),N)<0.?-1.:1.));}
 #endif
 // Fine relief leans towards or away from each source.
 vec3 W=normalize(vec3(${num(ROOM.left)},1.1,clamp(vAt.z,${num(WINDOW.z0)},${num(WINDOW.z1)}))-vAt),L=normalize(vec3(${num(LAMP.x)},${num(LAMP.y)},${num(LAMP.z)})-vAt),S=normalize(vec3(clamp(vAt.x,-.7,.7),${num(TV.y)},${num(TV.z)})-vAt);
 #define LEAN(D) clamp((dot(M,D)+.25)/(max(dot(N,D),0.)+.25),.2,1.8)
 vec3 screen=onAir(vec2(clamp(.5+vAt.x*.12,.2,.8),clamp(.35+vAt.y*.1,.2,.8)),6.);
 vec3 light=sky*vLit.x*LEAN(W)+lamp*vLit.y*LEAN(L)+screen*vLit.z*LEAN(S);
 light+=(bounce+screen*.030)*vLit.w*(.72+.28*M.y);
 float F=.04+.96*pow(1.-max(dot(M,V),0.),5.);vec3 c=base*light+mirrored(vAt,reflect(-V,M),rough)*F*gloss*(.35+.65*vLit.w);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// Paper lets the day in: brighter where the sky is, with the shadow of a branch on it while the sun shines. After dark it is lit from this side.
const paperShader = `varying vec3 vAt,vFace,vTint;varying vec4 vLit;varying vec2 vMap;uniform sampler2D map;uniform sampler2D twigs;uniform vec3 bounce;uniform float sun,time,wind;
${lightGLSL}
void main(){
 vec3 paper=texture2D(map,vMap*2.2).rgb;vec2 q=vec2(vAt.z*.21,vAt.y*.42);float sway=sin(time*.9+vAt.z)*.006*wind+sin(time*2.3+vAt.y*3.)*.0025*wind;
 float leaf=textureLod(twigs,q+vec2(sway,sway*.6),2.).r*.6+textureLod(twigs,q*.8+vec2(.37+sway*1.5,.1),3.).r*.4,post=smoothstep(.05,.10,abs(fract(vAt.z/1.97+.31)-.5)*1.97);
 float shade=mix(1.,(.42+.58*smoothstep(.25,.95,leaf))*(.62+.38*post),sun)*mix(.80,1.12,smoothstep(.2,1.9,vAt.y));
 vec3 c=paper*sky*shade*1.7+paper*(lamp*vLit.y+onAir(vec2(.5),6.)*vLit.z+(bounce+onAir(vec2(.5),6.)*.03)*vLit.w)*.72;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const lampShader = `varying vec3 vAt,vFace,vTint;varying vec4 vLit;varying vec2 vMap;uniform sampler2D map;uniform vec3 bounce;
${lightGLSL}
void main(){vec3 paper=texture2D(map,vMap*3.).rgb;bool high=vAt.y>1.5;vec3 mid=high?vec3(${num(LAMP.x)},${num(LAMP.y - .03)},${num(LAMP.z)}):vec3(${num(ANDON.x)},${num(ANDON.y - .08)},${num(ANDON.z)});float d=length(vAt-mid);
 vec3 c=paper*lamp*(high?1.25:.95)*(.42+.95*exp(-d*d*(high?26.:22.)))+paper*(sky*vLit.x+onAir(vec2(.5),6.)*vLit.z+bounce*vLit.w)*.8;gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// The screen shows its picture as it is, without a film curve of its own; near by one sees what it is made of, and the window in its glass.
const screenShader = `varying vec3 vAt,vFace,vTint;varying vec4 vLit;varying vec2 vMap;uniform float grid;
${lightGLSL}
void main(){vec3 V=normalize(eye-vAt);vec2 q=vMap;vec3 c=texture2D(tv,q).rgb;
 vec2 dots=q*vec2(1280.,720.);float fine=1.-smoothstep(.18,.5,max(fwidth(dots.x),fwidth(dots.y)));if(fine>0.){vec2 f=fract(dots);vec3 stripe=vec3(smoothstep(.42,.3,abs(f.x-.17)),smoothstep(.42,.3,abs(f.x-.5)),smoothstep(.42,.3,abs(f.x-.83)))*(.75+.25*smoothstep(.5,.38,abs(f.y-.5)));c*=mix(vec3(1.),stripe*1.35,fine*.5*grid);}
 float F=.035+.9*pow(1.-max(V.z,0.),5.);vec3 glass=vec3(0.),r=reflect(-V,vec3(0.,0.,1.));if(r.x<-.01){float t=(${num(ROOM.left + .05)}-vAt.x)/r.x;vec2 w=(vAt+r*t).zy;vec2 k=fract((w-vec2(${num(WINDOW.z0)},.335))/vec2(.23,.212));glass+=sky*panel(w,vec2(${num(WINDOW.z0)},${num(WINDOW.y0)}),vec2(${num(WINDOW.z1)},${num(WINDOW.y1)}),.02)*(.6+.4*step(.06,k.x)*step(.05,k.y));}
 {vec3 to=vec3(${num(LAMP.x)},${num(LAMP.y)},${num(LAMP.z)})-vAt;float t=dot(to,r);vec3 o=abs(to-r*t);float out1=max(max(o.x,o.z)-${num(LAMP.r)},o.y-.10);glass+=lamp*.45*smoothstep(.03,-.03,out1);}
 c+=pow(max(glass*F,0.),vec3(.4545))*.55;gl_FragColor=vec4(c*(1.-.10*pow(1.-max(V.z,0.),2.)),1.);}`;

/** The room, dark and empty until `ready` has gone through; `prepare(ms)` works on it for that long at a time and says whether it is done. */
export function makeLivingRoom(renderer, picture) {
  const scene = new THREE.Scene(), root = new THREE.Group(); root.position.set(HOME.x, HOME.y, HOME.z); scene.add(root); scene.background = new THREE.Color('#050404');
  const look = { tv: { value: picture }, sky: { value: new THREE.Color(0, 0, 0) }, lamp: { value: new THREE.Color(0, 0, 0) }, bounce: { value: new THREE.Color(0, 0, 0) }, eye: { value: V(0, 0, 0) }, shine: { value: 1 }, sun: { value: 0 }, time: { value: 0 }, wind: { value: .5 } };
  const light = new THREE.HemisphereLight('#ffffff', '#ffffff', 0), day = new THREE.DirectionalLight('#ffffff', 0), bulb = new THREE.PointLight('#ffffff', 0, 0, 2), screenLight = new THREE.PointLight('#ffffff', 0, 0, 2); day.position.set(HOME.x - 4, HOME.y + 1.8, HOME.z + .6); day.target.position.set(HOME.x, HOME.y + .9, HOME.z + .6); bulb.position.set(LAMP.x, LAMP.y, LAMP.z); screenLight.position.set(TV.x, TV.y, TV.z + .3); scene.add(light, day, day.target); root.add(bulb, screenLight);
  const { parts, solid } = furnish(), work = bake(parts, solid); let done = false, hands = null, steam = null, meshes = [];
  const scanned = (name, size, color, more = {}) => { const map = scanMap(name), relief = scanMap(name, 'normal'); return { map, relief, size, color, ...more }; };
  // `color` is what a surface gives back of white light, on the average; the scanned boards are evened out to it (HINOKI, PLANKS: their own mean).
  const HINOKI = [.304, .177, .083], PLANKS = [.072, .052, .039], as = (want, own) => want.map((v, i) => v / own[i]);
  const kinds = () => ({
    floor: scanned('hinoki', [1.6, 1.6], as([.34, .215, .125], HINOKI), { rough: .10, gloss: 1, bumps: .10 }), wood: scanned('planks', [1.5, 1.5], as([.105, .073, .050], PLANKS), { rough: .45, gloss: .2, bumps: .4 }), cedar: scanned('hinoki', [1.6, 1.6], as([.30, .180, .100], HINOKI), { rough: .16, gloss: .8, bumps: .25 }), ceiling: scanned('hinoki', [1.6, 1.6], as([.42, .31, .205], HINOKI), { rough: .6, gloss: .15, bumps: .4 }),
    mat: { map: rush(), size: [.45, .45], color: [1.25, 1.22, 1.75], rough: .55, gloss: .28 }, ribbon: { color: [.030, .050, .036], rough: .8, gloss: .1 }, plaster: { map: earth(), size: [.7, .7], color: [1.02, 1.06, 1.35], rough: 1, gloss: 0 }, doors: { map: doors(), size: [.96, 1.8], color: [.92, .92, .92], rough: .7, gloss: .12 }, scroll: { map: scroll(), size: [.40, .94], color: [1, 1, 1], rough: .9, gloss: .05 },
    cloth: { map: weave('#7f8b78', '#97a28c', 3), size: [.10, .10], color: [1.25, 1.15, 1.2], rough: 1, gloss: 0 }, ochre: { map: weave('#a8743a', '#c08c4a', 8), size: [.09, .09], color: [1.1, 1.05, 1.2], rough: 1, gloss: 0 }, indigo: { map: weave('#2b3c60', '#354a74', 6), size: [.08, .08], color: [1.1, 1.1, 1.1], rough: 1, gloss: 0 },
    lacquer: { color: [.045, .010, .007], rough: .08, gloss: 1.2 }, black: { color: [.010, .010, .012], rough: .22, gloss: 1 }, iron: { color: [.020, .018, .016], rough: .4, gloss: .9 }, brass: { color: [.24, .14, .04], rough: .3, gloss: 3 }, glaze: { color: [.62, .60, .54], rough: .10, gloss: 1.3 }, book: { color: [.58, .54, .46], rough: .7, gloss: .15 }, dial: { color: [.76, .71, .60], rough: .5, gloss: .3 }, ink: { color: [.018, .016, .014], rough: .8, gloss: .1 }, peel: { color: [.72, .17, .015], rough: .38, gloss: .8 }, tea: { color: [.16, .18, .02], rough: .05, gloss: 1.2 },
  });
  function finish() {
    const piles = new Map(); for (const [name, g] of parts) { if (!piles.has(name)) piles.set(name, []); piles.get(name).push(g.index ? g : g); } const looks = kinds();
    for (const [name, list] of piles) {
      const g = list.length > 1 ? mergeGeometries(list.map(g => { for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'tint', 'lit'].includes(key)) g.deleteAttribute(key); return g; })) : list[0], k = looks[name]; let material;
      if (name === 'paper') material = new THREE.ShaderMaterial({ name, vertexShader, fragmentShader: paperShader, side: THREE.DoubleSide, uniforms: { ...look, map: { value: washi() }, twigs: { value: twigs() } } });
      else if (name === 'lamp') material = new THREE.ShaderMaterial({ name, vertexShader, fragmentShader: lampShader, uniforms: { ...look, map: { value: washi() } } });
      else material = new THREE.ShaderMaterial({ name: `room ${name}`, vertexShader, fragmentShader, side: THREE.DoubleSide, defines: { ...(k.map ? { PICTURE: 1 } : {}), ...(k.relief ? { RELIEF: 1 } : {}) }, uniforms: { ...look, map: { value: k.map ?? null }, relief: { value: k.relief ?? null }, color: { value: new THREE.Color().setRGB(...k.color) }, size: { value: new THREE.Vector2(...(k.size ?? [1, 1])) }, rough: { value: k.rough }, gloss: { value: k.gloss }, bumps: { value: k.bumps ?? 0 } } });
      const mesh = new THREE.Mesh(g, material); mesh.name = name; root.add(mesh); meshes.push(mesh);
    }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(TV.w, TV.h), new THREE.ShaderMaterial({ name: 'screen', toneMapped: false, uniforms: { ...look, grid: { value: build.lite ? 0 : 1 } }, fragmentShader: screenShader, vertexShader: `varying vec3 vAt,vFace,vTint;varying vec4 vLit;varying vec2 vMap;void main(){vAt=position+vec3(${num(TV.x)},${num(TV.y)},${num(TV.z)});vFace=normal;vTint=vec3(1.);vLit=vec4(1.);vMap=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}` })); glass.name = 'screen'; glass.position.set(TV.x, TV.y, TV.z); root.add(glass); meshes.push(glass);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.0045, 10), new THREE.MeshBasicMaterial({ color: '#39d06a', toneMapped: false })); dot.position.set(TV.x + TV.w / 2 - .05, TV.y - TV.h / 2 - .009, TV.z - .001); root.add(dot);
    // The hands of the clock, on the village's time, and what rises from the cup.
    const hand = (l, t) => { const m = new THREE.Mesh(new THREE.BoxGeometry(t, l, .003).translate(0, l * .42, 0), new THREE.MeshBasicMaterial({ color: '#1a1512' })); m.position.set(-1.72, 1.52, ROOM.front + .030); root.add(m); return m; }; hands = [hand(.066, .009), hand(.098, .006)];
    steam = new THREE.Mesh(new THREE.PlaneGeometry(.10, .26).translate(0, .13, 0), new THREE.ShaderMaterial({ name: 'steam', transparent: true, depthWrite: false, uniforms: { time: look.time, bounce: look.bounce, sky: look.sky, lamp: look.lamp }, vertexShader: 'varying vec2 vMap;void main(){vMap=uv;vec4 c=modelViewMatrix*vec4(0.,position.y,0.,1.);c.x+=position.x;gl_Position=projectionMatrix*c;}', fragmentShader: `varying vec2 vMap;uniform float time;uniform vec3 bounce,sky,lamp;float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(i.x+i.y*57.,i.x+1.+i.y*57.,i.x+i.y*57.+57.,i.x+i.y*57.+58.))*43758.55);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
      void main(){float y=vMap.y,x=(vMap.x-.5)*2.+(n1(vec2(y*2.6-time*.42,3.))-.5)*1.1*y;float wisp=n1(vec2(x*2.6+7.,y*3.2-time*.55))*n1(vec2(x*4.+1.,y*6.-time*.8));float a=wisp*exp(-x*x*(7.-4.*y))*smoothstep(0.,.10,y)*smoothstep(1.,.35,y);gl_FragColor=vec4((sky*.16+lamp*.05+bounce)*1.3+.02,a*.42);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); steam.position.set(-.11, .448, -.33); steam.renderOrder = 5; root.add(steam); done = true;
  }
  const mix = new THREE.Color();
  return {
    scene, root, look, get done() { return done; }, get meshes() { return meshes; },
    prepare(ms = 6) { if (done) return true; const until = performance.now() + ms; while (performance.now() < until) if (work.next().done) { finish(); return true; } return false; },
    /** `ambient` is the daylight outside, `sun` how plainly the sun falls on the paper, `lamp` 0 to 1, `seen` the colour of the whole picture. */
    update(dt, { ambient, direct, sun, lamp, hour, wind, seen, on, eye }) {
      look.time.value += dt; look.wind.value = wind; look.sun.value = sun; look.shine.value = 3.1 * on; look.eye.value.copy(eye).sub(root.position);
      look.sky.value.copy(ambient).multiplyScalar(1.05).add(mix.copy(direct).multiplyScalar(.17 * sun)); { const s = look.sky.value, l = s.r * .25 + s.g * .6 + s.b * .15; s.lerp(mix.setRGB(l, l, l), .30).multiply(mix.setRGB(1.06, .97, .82)); } look.lamp.value.set('#ffc188').multiplyScalar(9.5 * lamp);
      look.bounce.value.copy(look.sky.value).multiply(mix.set('#fff0d6')).multiplyScalar(.22).add(mix.copy(look.lamp.value).multiplyScalar(.020)); look.bounce.value.r += .0035; look.bounce.value.g += .003; look.bounce.value.b += .003;
      light.color.copy(look.bounce.value); light.groundColor.copy(look.bounce.value).multiplyScalar(.62); light.intensity = 3; day.color.copy(look.sky.value); day.intensity = .55; bulb.color.copy(look.lamp.value); bulb.intensity = .13; screenLight.color.copy(seen); screenLight.intensity = 3.1 * on * 1.15;
      if (hands) { hands[0].rotation.z = -hour / 12 * Math.PI * 2; hands[1].rotation.z = -hour * Math.PI * 2; }
    },
  };
}
