// Puts what people hold where their hands really are. A pose asks for things while it is being made: `use` a tool lying along the
// pose's own line, `hold` something in one hand, `lay` something down in front, `tip` a morsel at the end of the tool.
// When the bones are solved the things are placed from the solved palms, so nothing hovers beside a hand that fell short.
import * as THREE from 'three';
import { TOOL, HAND, GRIP, CURL } from './skeleton.js';
import { jointMatrix } from './troupe.js';
import { LAYER } from './changing.js';

/** The recording half: gives an actor the four words. */
export function handy(a) {
  a.things = []; a.use = (name, o) => { a.things.push({ how: 0, name, o }); }; a.hold = (i, name, o) => { a.things.push({ how: 1, name, i, o }); }; a.lay = (name, x, y, z, ry = 0, o) => { a.things.push({ how: 2, name, x, y, z, ry, o }); }; a.tip = (name, x, y, z) => { a.things.push({ how: 3, name, x, y, z }); }; return a;
}
const none = {}, V = () => new THREE.Vector3(), v = V(), w = V(), d = V(), one = V(), up = new THREE.Vector3(0, 1, 0), Zup = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4(), tint = new THREE.Color();
export function makeStage(props, crew) {
  /** How far the fists ended from where the pose wanted them: a tool goes with the fists. */
  const missed = (a, S, out) => { let n = 0; out.set(0, 0, 0); for (let i = 0; i < 2; i++) if (a.P[GRIP + i] > .6 && a.P[CURL + i] > .5) { const h = HAND[i]; out.x += S.palm[i].x - a.P[h]; out.y += S.palm[i].y - a.P[h + 1]; out.z += S.palm[i].z - a.P[h + 2]; n++; } return n ? out.multiplyScalar(1 / n) : out; };
  const put = (a, name, turn, size, color) => props.put(name, M.compose(v.applyMatrix4(a.root), q2.setFromAxisAngle(up, a.yaw).multiply(turn), one.copy(size)), color);
  const size = V(), sized = (a, o) => Array.isArray(o.scale) ? size.set(...o.scale) : size.setScalar(o.scale ?? 1);
  return (a, S, produce) => {
    for (const t of a.things) {
      const o = t.o ?? none, color = o.produce ? produce : o.tint ? o.tint.isColor ? o.tint : tint.set(o.tint) : undefined; sized(a, o);
      if (t.how === 0) {
        const P = a.P; missed(a, S, w); v.set(P[TOOL], P[TOOL + 1], P[TOOL + 2]).add(w); d.set(P[TOOL + 3], P[TOOL + 4], P[TOOL + 5]).normalize(); q.setFromUnitVectors(up, d); if (o.turn) q.multiply(q2.setFromAxisAngle(up, o.turn));
        if (o.pinch !== undefined) { const base = v.clone(), turn = q.clone(); for (const s of [-1, 1]) { v.copy(base); put(a, t.name, q.copy(turn).multiply(q2.setFromEuler(e.set(0, 0, s * o.pinch * 4))), size, color); } } else put(a, t.name, q, size, color);
      } else if (t.how === 1) {
        if (o.hang !== undefined || o.pour !== undefined) { v.copy(S.palm[t.i]); v.y -= o.hang ?? 0; q.setFromEuler(e.set(o.pour ?? 0, o.turn ?? 0, 0)); put(a, t.name, q, size, color); }
        else { q.copy(S.hand[t.i]).multiply(q2.setFromUnitVectors(up, Zup)); v.set(0, (o.up ?? 0) / a.size, 0).applyQuaternion(q).add(S.palm[t.i]); put(a, t.name, q, size, color); }
      } else if (t.name === 'clothes') { let n = 0; q.setFromEuler(e.set(0, t.ry, 0)); for (const c of [a.own.legs, a.own.top, a.own.over]) if (c) { v.set(t.x, t.y + n++ * LAYER / a.size, t.z); put(a, 'folded', q, size, c); }      // one's own, folded, the coat on top
      } else if (t.how === 2) { v.set(t.x, t.y, t.z); q.setFromEuler(e.set(o.tilt ?? 0, t.ry, 0)); put(a, t.name, q, size, color); }
      else { v.set(t.x, t.y, t.z).add(missed(a, S, w)); put(a, t.name, q.identity(), size); }
    }
  };
}
export { jointMatrix };
