// What goes on a fish before it goes on the fire: six things in little heaps on a board beside every place at the hearth, taken by
// the pinch. What somebody has chosen is one number, a bit for each, so that a fish can carry it through the pail, the shader
// (trout.js) and the wire. How long the hand is busy with it follows from that number alone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ground } from './landscape.js';
import { atFire, seatYaw, cookSeats } from './places.js';

/** In the order in which a hand takes them: what is wet or rubbed in first, what is only strewn on top of that. `by` is what the hand does with it. */
export const SPICES = [
  { name: 'lemon', bit: 32, tint: '#e8c93a', by: 'squeeze' }, { name: 'garlic', bit: 16, tint: '#e9dfc0', by: 'rub' }, { name: 'turmeric', bit: 8, tint: '#d9920f', by: 'rub' },
  { name: 'salt', bit: 1, tint: '#f4f1ea', by: 'strew' }, { name: 'chilli', bit: 2, tint: '#b3220f', by: 'strew' }, { name: 'black pepper', bit: 4, tint: '#2a2420', by: 'strew' },
];
/** The same six as they are offered, the most usual first. */
export const SHELF = ['salt', 'chilli', 'black pepper', 'turmeric', 'garlic', 'lemon'].map(name => SPICES.find(s => s.name === name));
export const PLAIN = 0, SALT = 1, CHILLI = 2, EVERYTHING = 63;
const { min, max, sin, PI } = Math, smooth = (x, a, b) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const chosen = mix => SPICES.filter(s => mix & s.bit);
/** 'salt, chilli and lemon'; nothing at all for a plain fish. */
export function inWords(mix) { const names = SHELF.filter(s => mix & s.bit).map(s => s.name), last = names.pop(); return names.length ? `${names.join(', ')} and ${last}` : last ?? ''; }

// ── The hand ─────────────────────────────────────────────────────────────────
const LAY = .30, OVER = .34, PAT = .62;                         // seconds: a flank turned up, the other one, and what is left in the palm patted on to that
const each = n => n < 2 ? .80 : n < 4 ? .68 : .58;
/** Seconds the seasoning takes; a plain fish is not kept waiting. */
export const lasts = mix => { const n = chosen(mix).length; return n ? LAY + n * each(n) + OVER + PAT : 0; };
/**
 * Where the hand has got to, `t` seconds after the fish was laid on the other palm. `spice` is what it holds, `dip` 1 while it is
 * at the board, `along` runs from head to tail, `roll` is how the fish lies: 1 one flank up, -1 the other. `on` is what lies on the
 * first flank already, `now` with `sweep` what is just falling, and `other` how much of all that the second flank has.
 */
export function strewing(mix, t, out = {}) {
  const list = chosen(mix), n = list.length, one = each(n), done = LAY + n * one, k = min(n - 1, Math.floor(max(0, t - LAY) / one)), u = max(0, t - LAY - k * one) / one; Object.assign(out, { spice: null, by: '', dip: 0, along: .5, roll: 0, on: mix, now: 0, sweep: 1, other: 1, press: 0 }); if (!n || t >= lasts(mix)) return out;
  out.roll = smooth(t, 0, LAY) - 2 * smooth(t, done, done + OVER) + smooth(t, lasts(mix) - .16, lasts(mix));
  if (t < done) { const s = list[k]; out.spice = s; out.by = s.by; out.dip = 1 - smooth(u, .24, .46); out.along = out.sweep = smooth(u, .44, .98); out.now = s.bit; out.on = list.slice(0, k + 1).reduce((sum, x) => sum + x.bit, 0); out.other = 0; out.press = s.by === 'rub' && u > .44 ? sin(min(1, (u - .44) / .52) * PI) : 0; }
  else { out.by = 'rub'; out.along = out.other = smooth(t, done + OVER * .8, done + OVER + PAT * .8); out.press = sin(out.along * PI); }
  return out;
}

// ── The board ────────────────────────────────────────────────────────────────
/** Where the board stands beside a kneeling cook, and each heap on it: in the cook's own space, right of the knees. */
export const BOARD = { x: -.49, y: .335, z: .17 }, heapAt = (spice, into) => { const i = SHELF.indexOf(spice); return into.set(BOARD.x + (i % 3 - 1) * .072, BOARD.y + .030, BOARD.z + (i < 3 ? .038 : -.038)); };
/** A stump with a board on it at every place round the fire, one draw for all three. */
export function makeBoards(scene, near) {
  const parts = [], m = new THREE.Matrix4(), tint = new THREE.Color(), at = new THREE.Vector3(), put = (g, color, x, y, z, k = 1) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); tint.set(color).multiplyScalar(k); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([tint.r, tint.g, tint.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.translate(x, y, z); parts.push(g); return g; };
  cookSeats.forEach((_, seat) => {
    const first = parts.length, p = atFire(seat, 0, -near), y = ground(p.x, p.z), w = atFire(seat, BOARD.x, -near + BOARD.z), low = ground(w.x, w.z) - y - .03, tall = BOARD.y - .018 - low;
    put(new THREE.CylinderGeometry(.088, .102, tall, 11), '#42382f', BOARD.x, low + tall / 2, BOARD.z); put(new THREE.BoxGeometry(.250, .018, .170), '#8a7356', BOARD.x, BOARD.y - .009, BOARD.z);
    for (const s of SHELF) {
      heapAt(s, at); put(new THREE.CylinderGeometry(.031, .023, .018, 12, 1), '#5a3b26', at.x, BOARD.y + .009, at.z);
      if (s.name === 'lemon') { put(new THREE.SphereGeometry(.025, 10, 5, 0, PI * 2, 0, PI / 2).rotateX(PI), s.tint, at.x, BOARD.y + .034, at.z); put(new THREE.CylinderGeometry(.0225, .0225, .002, 10), '#f3e7a0', at.x, BOARD.y + .034, at.z); }
      else if (s.name === 'garlic') for (let i = 0; i < 5; i++) put(new THREE.OctahedronGeometry(.010, 1).scale(.8, 1, .7), s.tint, at.x + sin(i * 2.5) * .013, BOARD.y + .022 + (i === 4 ? .008 : 0), at.z + Math.cos(i * 2.5) * .013 * (i === 4 ? 0 : 1), .9);
      else put(new THREE.ConeGeometry(.027, s.name === 'salt' ? .020 : .015, 10), s.tint, at.x, BOARD.y + .024, at.z, .9);
    }
    m.makeRotationY(seatYaw(seat)).setPosition(p.x, y, p.z); for (const g of parts.slice(first)) g.applyMatrix4(m);
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); for (const g of parts) g.dispose(); mesh.name = 'spices'; mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
