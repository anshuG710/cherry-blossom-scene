// The boatman's boat: a flat-bottomed punt of cedar planks, as they work rivers like this one, and the boatman in it. They stand in the
// stern and push her along with a bamboo pole that stays where it was put while the boat goes by; lying still she is held by the same
// pole, and they sit down. The boat of the visitor (ferry.js) and those of friends who are out on the river (company/friend.js) are both made here.
import * as THREE from 'three';
import { build } from './performance.js';
import { fuse } from './lite.js';
import { timber, sweep, turned, buildingMaterials } from './joinery.js';
import { makeListener } from './listener.js';
import { fist, WRIST } from './tackle.js';
import { bedAt, waterAt } from './landscape.js';
import { bridge } from './navigation.js';
import { HULL, wrap } from './course.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { lerp, smoothstep: rise } = THREE.MathUtils, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), UP = V(0, 1, 0);
/** Everything in metres from the water's surface amidships; +z is the bow, +x the left side. */
export const DECK = .075, SIDE = .37, SEAT = .30;
/** Boards to sit on, the boatman's place behind them, the passenger's, and where an angler stands. The tub goes before the angler's left hand. */
export const PLACES = { aft: -2.0, thwart: -.78, angler: { x: .13, z: .10 }, tub: { x: -.11, z: .84 } };
const REACH = .36;                                             // how far before a seat one stands
/** How wide she is at `z`, and how far her ends come up. */
const wide = z => HULL.beam * (1 - .36 * Math.abs(z / HULL.half) ** 2.6), lift = z => .16 * Math.max(0, Math.abs(z / HULL.half) - .45) ** 1.7 / .55 ** 1.7;

let shape = null;
/** The hull, once for all boats. */
function hull() {
  if (shape) return shape; const wood = [], pale = [], rows = build.lite ? 10 : 18, at = i => -HULL.half + HULL.half * 2 * i / rows, line = (x, y) => Array.from({ length: rows + 1 }, (_, i) => { const z = at(i); return [x(z), y(z), z]; });
  // Two broad strakes on either side, lapped, a rail on top and a chine below.
  const board = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];
  for (const s of [-1, 1]) {
    wood.push(sweep(board(.017, .140), line(z => s * (wide(z) - .043), z => .020 + lift(z)), { tone: .86, tile: 1.4 }), sweep(board(.017, .125), line(z => s * (wide(z) - .012), z => .235 + lift(z)), { tone: 1.0, tile: 1.4 }));
    pale.push(sweep(board(.034, .017), line(z => s * (wide(z) - .012), z => SIDE - .012 + lift(z)), { tone: .92, tile: 1.4 }));
    // Knees between floor and rail.
    for (const z of [-1.45, -.45, .45, 1.45]) wood.push(timber(.035, .30, .055, { tone: .9 }).rotateZ(s * -.10).translate(s * (wide(z) - .062), .21 + lift(z), z));
  }
  // The floor: boards lengthways, and below it the bottom that carries her.
  const boards = 7; for (let i = 0; i < boards; i++) { const x = (i - (boards - 1) / 2) * .186, reach = HULL.half * Math.min(.985, (Math.max(0, (1 - (Math.abs(x) + .10) / HULL.beam) / .36)) ** (1 / 2.6) || 0); if (reach > .4) wood.push(timber(.178, .022, reach * 2 - .06, { tone: 1.02 + .12 * Math.sin(i * 2.7) }).translate(x, DECK - .011, 0)); }
  { const n = rows, position = [], index = [], uv = []; for (let i = 0; i <= n; i++) { const z = at(i); for (const s of [-1, 1]) { position.push(s * (wide(z) - .05), -.115 + lift(z), z); uv.push(s * .5, z); } } for (let i = 0; i < n; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length).fill(.7), 3)); wood.push(g); }
  // Both ends are closed by a square board; a beam across the bow carries the ring for the rope.
  for (const s of [-1, 1]) { wood.push(timber(wide(HULL.half) * 2 - .03, .40, .036, { tone: .95 }).rotateX(s * .10).translate(0, .13 + lift(HULL.half), s * (HULL.half - .012))); pale.push(timber(wide(HULL.half) * 2 + .05, .032, .11, { tone: .95 }).translate(0, SIDE + .012 + lift(HULL.half), s * (HULL.half - .03))); }
  for (const [z, d] of [[PLACES.aft, .30], [PLACES.thwart, .25]]) { pale.push(timber(wide(z) * 2 - .07, .032, d, { tone: 1.02 }).translate(0, DECK + SEAT - .016, z)); for (const s of [-1, 1]) wood.push(timber(.04, SEAT - .03, d * .7, { tone: .85 }).translate(s * (wide(z) - .17), DECK + SEAT / 2 - .015, z)); }
  // The creel: the fares of the day.
  const creel = turned([[.10, 0], [.125, .05], [.13, .13], [.105, .20], [.095, .205], [.095, .19], [.112, .13], [.10, .03], [0, .025]], 16, 1.1).translate(.30, DECK, -1.36);
  return shape = { wood, pale, creel };
}
let hat = null;
/** A sedge hat, wide and low, with a band of cloth round the crown. */
const sedge = () => hat ??= turned([[.262, -.052], [.225, -.022], [.15, .036], [.075, .088], [.022, .116], [0, .120], [0, .104], [.07, .078], [.145, .026], [.222, -.032]], 28, 1.25);

const HANG = [-1, 1].map(s => V(s * .275, .80, .06)), LONG = 3.7, SHORT = V(-.78, 0, -1.62), STILL = { kneel: 0, lean: .04, twist: 0, tilt: 0, look: 0, nod: .10, brace: 0, sway: 0, step: 0, both: 0 };

/** `root` lies on the water with +z ahead. `follow(told)` moves her as company/wire.js tells it; the visitor's own is moved by ferry.js through `lie`. */
export function makeBoat(scene, { shirt = '#3d4a45', stir = () => {}, sound = () => {} } = {}) {
  const root = new THREE.Group(), body = new THREE.Group(), m = buildingMaterials(); root.name = 'boat'; root.userData.moves = true; root.visible = false; scene.add(root); root.add(body);
  const mesh = (g, material, parent) => { const o = new THREE.Mesh(g, material); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  { const { wood, pale, creel } = hull(); for (const g of wood) mesh(g, m.grey, body); for (const g of pale) mesh(g, m.pale, body); mesh(creel, m.bamboo, body); fuse(body); }
  const man = makeListener(root, { shirt }), own = man.root; own.visible = true; own.position.set(0, DECK, PLACES.aft + REACH); { const h = mesh(sedge(), m.bamboo, root); man.brow(h); h.position.y += .048; h.position.z -= .118; h.rotation.x = -.10; }
  // The pole, and the hands round it: thumbs up, wrists towards the body.
  const staff = new THREE.Group(); root.add(staff); mesh(turned([[0, 0], [.021, .005], [.0205, LONG * .33], [.0225, LONG * .33 + .012], [.0195, LONG * .33 + .03], [.019, LONG * .66], [.021, LONG * .66 + .012], [.018, LONG * .66 + .03], [.0165, LONG - .005], [0, LONG]], 9, 1.15).rotateX(Math.PI / 2), m.bamboo, staff);
  const fists = [-1, 1].map(s => { const o = mesh(fist(s, .0195), man.skin, staff); o.visible = false; return o; }), GRIPS = [.17, -.19];
  // Her rope: a metre of slack, stretched to wherever the post is.
  const line = mesh(sweep(Array.from({ length: 5 }, (_, i) => [Math.cos(i / 5 * 6.283) * .013, Math.sin(i / 5 * 6.283) * .013]), Array.from({ length: 9 }, (_, i) => [0, -.16 * Math.sin(Math.PI * i / 8), i / 8])), m.rope, root), post = V(); line.visible = false;
  if (build.lite) root.traverse(o => { if (o.isMesh && o.parent !== body) o.castShadow = false; });

  const a = V(), b = V(), c = V(), foot = V(-.9, -.8, -1.3), top = V(-.34, 1.36, -1.28), planted = V(), was = V(), hands = [V(), V()], goal = [V(), V()], dir = V(), basis = new THREE.Matrix4(), q = new THREE.Quaternion(), reach = { on: 0, at: V(), wide: .1 };
  let t = 0, push = false, left = 0, held = 0, sit = 1, wish = { poling: false, sit: true, face: 0 }, face = 0, speed = 0, clock = Math.random() * 9, wake = 0, stoop = 0, roll = 0, still = 0, stakes = true, bent = 0, port = 1;
  const p = { ...STILL }, floor = () => 0, ready = () => sit <= 0 && held > .97;
  const bed = (x, z) => { a.set(x, 0, z).applyMatrix4(root.matrixWorld); return clamp(bedAt(a.x, a.z) - .06 - root.position.y, -1.35, -.45); };

  /** Where the pole goes: stroke for stroke while they push, upright in the bed while she lies still. */
  function strokes(dt) {
    const at = own.position, k = 1 - Math.exp(-dt * 8);
    if (wish.poling && held > .8) {
      stakes = false; t += dt; if (push) { a.copy(planted); root.worldToLocal(a); foot.copy(a); if (a.z < at.z - 1.45 || a.z > at.z + 1.15 || Math.abs(a.x + .95) > .7 || t > 1.9) { push = false; t = 0; was.copy(foot); } }
      else { const u = Math.min(1, t / .85), s = rise(u, 0, 1); b.set(-1.12, 0, at.z + .22); b.y = bed(b.x, b.z); foot.lerpVectors(was, b, s); foot.y += Math.sin(Math.PI * u) * lerp(.72, .42, stoop); if (u >= 1) { push = true; t = 0; root.localToWorld(planted.copy(foot)); a.set(planted.x, 0, planted.z); if (root.visible) { stir(a.x, a.z, .34); sound('plop', .22); } } }
      const back = clamp((at.z + .22 - foot.z) / 1.6, 0, 1); b.set(lerp(-.36, -.31, back), lerp(1.40, 1.12, back) - .24 * stoop, at.z + lerp(.36, .27, back)); top.lerp(b, k);
    } else if (!wish.poling) {
      // Upright, right behind the boatman's shoulder, pushed into the bed.
      if (!stakes) { stakes = true; still = 0; was.copy(foot); } still += dt; const s = rise(still, 0, .9); b.set(-.80, 0, at.z - .02); b.y = bed(b.x, b.z) - .10; foot.lerpVectors(was, b, s); foot.y += Math.sin(Math.PI * s) * .35 * (still < .9 ? 1 : 0); c.set(-.70, 1.34, at.z + .10); top.lerp(c, 1 - Math.exp(-dt * 5));
    }
    dir.subVectors(top, foot).normalize(); a.set(0, 0, -1).addScaledVector(dir, dir.z); if (a.lengthSq() < .01) a.set(1, 0, 0); a.normalize(); b.crossVectors(a, dir); staff.position.copy(foot); staff.quaternion.setFromRotationMatrix(basis.makeBasis(b, a, dir)); const long = foot.distanceTo(top); fists[0].position.set(0, 0, long + GRIPS[0]); fists[1].position.set(0, 0, long + GRIPS[1]);
  }
  function boatman(dt) {
    const up = wish.poling || reach.on > .02 || !wish.sit; stoop += (rise(3.4 - Math.abs(own.position.z * Math.cos(root.rotation.y) + root.position.z - bridge.z), 0, 1.6) - stoop) * (1 - Math.exp(-dt * 3));
    if (up) sit = Math.max(0, sit - dt / 1.1); const grab = wish.poling && sit <= 0; held = clamp(held + (grab ? dt / .5 : -dt / .45)); if (!up && held <= 0) sit = Math.min(1, sit + dt / 1.3);
    face += wrap((wish.poling ? 0 : wish.face) - face) * (1 - Math.exp(-dt * 4)); own.rotation.y = face; own.position.z = PLACES.aft + REACH * (1 - rise(sit, .1, 1)); man.live(dt); strokes(dt); const grip = held > .6; if (fists[0].visible !== grip) { man.grip(grip); for (const f of fists) f.visible = grip; }
    if (sit > 0) { man.lounge(sit, { high: SEAT, style: 0 }, floor); return; }
    own.updateWorldMatrix(true, false); const back = push && wish.poling ? clamp((own.position.z + .22 - foot.z) / 1.6, 0, 1) : 0, h = rise(held, 0, 1), w = reach.on, s = 1 - Math.exp(-dt * 6);
    for (const i of [0, 1]) {
      goal[i].copy(HANG[i]); if (h > 0) { a.copy(WRIST(i ? 1 : -1)); a.z += foot.distanceTo(top) + GRIPS[i]; a.applyQuaternion(staff.quaternion).add(staff.position); a.sub(own.position).applyAxisAngle(UP, -face); goal[i].lerp(a, h); }
      if (w > 0) { a.copy(reach.at); own.worldToLocal(a); a.x += (i ? 1 : -1) * reach.wide; a.y -= .07; a.z -= .10; goal[i].lerp(a, w); } hands[i].lerp(goal[i], h > .5 ? 1 : 1 - Math.exp(-dt * 9));
    }
    // The weight goes into the pole and with it to the stern.
    const lean = lerp(.04, .10 + .22 * back, h) + .34 * stoop + .20 * w; p.lean += (lean - p.lean) * s; p.kneel += (.16 * h * back + .34 * stoop + bent * .4 - p.kneel) * s; p.brace += ((h * back) * .5 - p.brace) * s; p.twist += (lerp(0, -.20 - .22 * back, h) - p.twist) * s; p.nod += (.10 + .16 * w - .12 * stoop - p.nod) * s; p.look += (.18 * h - p.look) * s; p.sway = Math.sin(clock * 1.1) * .008;
    man.angle(p, hands, floor, w > .3 && [1, 1], 0);
  }

  const api = {
    root, boatman: man, get ready() { return ready(); }, get seated() { return sit >= 1; },
    /** The place of an angler, for fishing.js: boards for a floor, and the rods lean on the rail. */
    berth: { foot: () => root.position.y + DECK, edge: .43, dig: 0 },
    show(on) { root.visible = on; },
    /** She lies at `x`, `z` and points along `yaw`; `v` is how fast she goes. */
    lie(x, z, yaw, v = 0) { root.position.x = x; root.position.z = z; root.rotation.y = yaw; speed = v; },
    /** Made fast to a post at `at`, or cast off with null. */
    tie(at) { line.visible = !!at; if (at) post.copy(at); },
    /** What the boatman does: push her along, stand or sit, and look `face` radians to the left of ahead. */
    crew(over) { Object.assign(wish, over); },
    /** Both hands go out for something at `at` in the valley, `far` metres apart; `on` from 0 to 1. */
    reach(on, at = null, far = .1) { reach.on = on; if (at) reach.at.copy(at); reach.wide = far; },
    /** Down to the creel, 0 to 1. */
    bend(k) { bent = k; },
    /** A place in the boat, in the valley. */
    at: (x, z, into, y = DECK) => root.localToWorld(into.set(x, y, z)),
    follow(told, dt, first = false) {
      const [x, z] = told.at, r = root.rotation, k = first || Math.hypot(x - root.position.x, z - root.position.z) > 8 ? 1 : 1 - Math.exp(-dt * 5), x0 = root.position.x, z0 = root.position.z; root.position.x += (x - x0) * k; root.position.z += (z - z0) * k; r.y += wrap(told.yaw - r.y) * k; speed = dt && k < 1 ? Math.hypot(root.position.x - x0, root.position.z - z0) / dt : 0; wish.poling = !!told.poling; wish.sit = !told.poling;
    },
    /** `time` runs on; the river lifts her a little and she rolls when somebody pushes. */
    update(dt, time) {
      if (!root.visible) return; clock += dt; const r = root.rotation, heave = Math.sin(time * 1.13) * .010 + Math.sin(time * 1.9 + 1) * .005; root.position.y = waterAt(root.position.z) + heave; roll += ((push && wish.poling ? -.014 : 0) + Math.sin(time * .83) * .007 - roll) * (1 - Math.exp(-dt * 2)); r.set(Math.sin(time * .71 + .6) * .004, r.y, roll, 'YXZ'); root.updateMatrixWorld(true);
      if (line.visible) { line.position.set(wide(1.45) - .02, SIDE + .01 + lift(1.45), 1.45); line.scale.setScalar(1); line.lookAt(post); line.scale.z = root.localToWorld(a.copy(line.position)).distanceTo(post); }
      boatman(dt); const fast = Math.abs(speed); if (fast > .25 && (wake -= dt * fast) < 0) { wake = .5; const ahead = Math.sign(speed) || 1; port = -port; root.localToWorld(a.set(port * .55, 0, ahead * (HULL.half - .25))); stir(a.x, a.z, Math.min(.5, .16 + fast * .13)); }
    },
    remove() { root.removeFromParent(); own.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); },
  };
  return api;
}
