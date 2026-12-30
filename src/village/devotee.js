// The visitor at the temple. Whatever they do goes through the same rules as for everybody else (puja.js): the bell is
// counted and swung, the lamp burns the temple's oil, flowers fade, and the leaf lamp goes down the river with the others.
import * as THREE from 'three';
import { walkHeight } from '../navigation.js';
import { clamp, smooth } from './random.js';
import { inCourt, inTemple, onGhat, sites, toLocal, shrine } from './plan.js';
import { places } from './spots.js';
import { guestOf, greet } from './guest.js';
import { has, put } from './market.js';
import { ring, lightLamp, offer, offerJal, floatLamp, keeper, prayer, RACK } from './puja.js';
import { leafLamp, handful, propMaterials, thing } from './props.js';
import { TAKES } from './attire.js';
import { PLACES } from './shrine.js';
import { glide } from '../springs.js';
import { fist, WRIST } from '../tackle.js';
import { build } from '../performance.js';

const { lerp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), first = p => p.name.split(' ')[0];
const LONG = { ring: 2.6, light: 2.7, offer: 10.2, jal: 7.6, pray: 8.4, float: 4.4, shoesOff: TAKES.shoesOff, shoesOn: TAKES.shoesOn }, NAMES = { ring: 'Ring the bell', light: 'Light a lamp', offer: 'Offer flowers', jal: 'Offer jal', pray: 'Pray', float: 'Float a lamp' };
const AT = { ring: ['ghanta', ['bell']], light: ['diyo', ['lamp']], offer: ['mandir', ['kneel']], jal: ['mandir', ['jal']], pray: ['mandir', ['kneel']], float: ['ghat', ['float', 'draw']] };
/** When the bell sounds, the lamp burns, the flowers lie there, the water runs into the pot, the leaf floats: seconds into it. Friends hear and see it then as well (company/friend.js). */
export const MOMENT = { ring: .75, light: 1.7, offer: 3.1, jal: 2.3, pray: 4.6, float: 2 };
/** Before the god one goes down on both knees: seconds until they are on the floor, and seconds to get up again. */
const DOWN = 1.6, RISE = 1.5, low = kind => kind === 'offer' || kind === 'pray';
/** Up the stairs of the temple nobody goes with shoes on. */
export const inside = kind => low(kind) || kind === 'jal'; const atShoes = kind => kind === 'shoesOff' || kind === 'shoesOn';
/** What can be gathered nearby when there is no garland in the bag. */
const GATHERED = ['a handful of fallen cherry petals', 'a few meadow flowers', 'three red maple leaves', 'a bel leaf from the keeper’s bowl'], LOOKS = ['petals', 'meadow', 'maple', 'bel'];

/** A hand whose fingers point along `f` and whose palm faces `n`. */
export const facing = (s, f, n, into) => into.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().copy(n).multiplyScalar(-s), V().copy(f).negate(), V().crossVectors(V().copy(n).multiplyScalar(-s), V().copy(f).negate())));
/** How the hands are held, each time right and left: hanging, giving, palm to palm, or round a vessel, upright and tipped. */
export const PALMS = [
  [-1, 1].map(s => facing(s, V(0, -1, .08).normalize(), V(-s, 0, 0), new THREE.Quaternion())),
  [-1, 1].map(s => facing(s, V(-s * .25, .05, .967).normalize(), V(0, .998, -.05).normalize(), new THREE.Quaternion())),
  [-1, 1].map(s => facing(s, V(0, .97, .243).normalize(), V(-s, 0, 0), new THREE.Quaternion())),
  [-1, 1].map(s => facing(s, V(0, .10, .995).normalize(), V(-s, 0, 0), new THREE.Quaternion())),
  [-1, 1].map(s => facing(s, V(0, -.42, .907).normalize(), V(-s, 0, 0), new THREE.Quaternion())),
], [HANG, GIVE, UP, ROUND, TIPPED] = PALMS;
/** The lota over the copper pot: how far it is lifted, how far tipped, and when the hands come together, `t` seconds into it. */
export const jal = t => ({ up: smooth(.45, 1.5, t) * (1 - smooth(4.4, 5.2, t)), tip: smooth(1.6, 2.4, t) * (1 - smooth(3.9, 4.5, t)), join: smooth(5.2, 5.8, t) * (1 - smooth(LONG.jal - .7, LONG.jal - .1, t)) });
/** Puts the lota between two hands that are `t` seconds into it, and says what runs out of it, for `temple.poured` (mandir.js). */
export function tipped(lota, root, right, left, t) {
  const { tip } = jal(t), size = smooth(.2, .5, t) * (1 - smooth(5.0, 5.3, t)); lota.visible = size > .01; if (!lota.visible) return null; root.updateWorldMatrix(true, false); root.localToWorld(lota.position.addVectors(right, left).multiplyScalar(.5).add(V(0, .012 - .02 * tip, .105 - .02 * tip)));
  lota.rotation.set(1.32 * tip, root.rotation.y, 0, 'YXZ'); lota.scale.setScalar(size); lota.updateMatrix(); return tip > .62 ? { lip: V(0, .046, .05).applyMatrix4(lota.matrix), pours: Math.min(1, (tip - .62) * 5) } : null;
}
/** Everything about the body here that follows what is being done. */
export const DEVOUT = ['kneel', 'lean', 'twist', 'tilt', 'nod', 'look', 'sway', 'brace', 'both'];

/** What the visitor's hands do to the temple. Plain rules, so they can be tested without a picture. Returns the line that is said. */
export function devote(w, kind) {
  const g = guestOf(w), k = w.mandir, mine = g.temple ??= {}, q = keeper(w), here = q?.doing && !q.moving && q.at === 'mandir' ? q : null, h = w.now.hour; mine.day = w.now.day;
  if (kind === 'ring') { ring(w, 'visitor', 'big'); mine.rung = w.t; mine.late = h > 22 || h < 4.4; return mine.late ? 'The whole valley heard that. A dog answers.' : k.rung % 7 === 0 ? 'Seven sounds of the bell. Somebody on the steps nods.' : ''; }
  if (kind === 'light') {
    if (k.rack >= RACK) return 'Every little lamp on the stand is burning already.'; let own = false; if (has(w.market, 'mandir', 'goods') < .02 && (g.bag.goods ?? 0) > .05) { const kg = Math.min(.3, g.bag.goods); g.bag.goods -= kg; if (g.bag.goods < .01) delete g.bag.goods; put(w.market, 'mandir', 'goods', kg); own = true; }
    if (!lightLamp(w, 'visitor')) return `The oil jar is empty. ${q ? `${first(q)} would be glad of some from the store.` : 'The store has some.'}`; mine.lamp = w.t; if (q) greet(w, q.id, .02); return own ? `You fill the jar with your own oil. ${q ? `${first(q)} will notice.` : ''}` : k.rack > 1 ? `Your lamp burns beside ${k.rack - 1} others.` : 'One small light on the stand, and it is yours.';
  }
  if (kind === 'offer') {
    const kg = Math.min(.12, g.bag.flower ?? 0); mine.offered = w.t; if (q) greet(w, q.id, .03); if (kg > .02) { g.bag.flower -= kg; if (g.bag.flower < .01) delete g.bag.flower; offer(w, 'flower', kg); return 'Your marigolds lie before the god, with everyone else’s.'; }
    offer(w, 'petals', .05); return `You lay down ${GATHERED[w.now.season]}. It counts as much as a garland.`;
  }
  if (kind === 'jal') { const low = k.water; offerJal(w, 'visitor'); mine.jal = w.t; if (q) greet(w, q.id, .03); return low < .35 ? 'The pot was almost empty. Now the drops fall close behind one another again.' : k.jal.n % 5 === 0 ? 'Water, copper, stone. It has sounded like this for as long as anybody here remembers.' : 'It runs into the copper pot. From there it reaches the stone a drop at a time, all day long.'; }
  if (kind === 'float') { floatLamp(w, 'visitor'); mine.floated = w.t; return w.festival?.kind === 'tihar' ? 'It turns by the steps once, then it follows the others down the river.' : 'It turns by the steps once, and then the river has it.'; }
  mine.prayed = w.t; k.came++; k.today++; if (here) { greet(w, here.id, .04); mine.tika = w.t; return `${first(here)} presses rice and red powder to your forehead. It itches a little.`; } if (k.aarti) return 'The lamps go round, and nobody speaks.';
  const ask = q && prayer(w, q); return ask?.for === 'rain' ? 'It is quiet. You catch yourself asking for rain, for the fields.' : k.water > .5 ? 'It is quiet. A drop falls on the stone, and then another.' : 'It is quiet. Bronze, brick, and the river below.';
}

export function makeDevotee({ world, village, avatar, attire, walking, say, begin, tools, ready, camera, controls, sound = () => {}, still = () => false, others = () => [], muted = () => false }) {
  const T = village.temple, group = document.createElement('span'), buttons = {}; group.id = 'temple-tools'; group.hidden = true; tools.insertBefore(group, tools.querySelector('#walk-status'));
  for (const kind in NAMES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = NAMES[kind]; b.dataset.temple = kind; b.addEventListener('click', () => ask(kind)); group.append(b); buttons[kind] = b; }
  const wrists = [V(), V()], want = [V(), V()], hands = [new THREE.Quaternion(), new THREE.Quaternion()], spot0 = V(), a = V(), rest = s => V(s * .23, .92, .07), cup = leafLamp(), lota = thing('lota'); cup.visible = lota.visible = false; T.root.parent.add(lota); let wants = null, asked = -9, clock = 0, beside = false;
  // The right hand closed round the bell rope, thumb up; `GRASP` is where the middle of its grip is, seen from the wrist.
  const UPRIGHT = new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2), GRASP = WRIST(-1).applyQuaternion(UPRIGHT).negate(), closed = new THREE.Mesh(fist(-1, .0135), avatar.skin), palm = V(); closed.quaternion.copy(UPRIGHT); closed.castShadow = !build.lite; closed.visible = false; closed.name = 'hand on the rope'; avatar.root.add(closed);
  // Three handfuls take turns, so that what was laid down before stays lying while the next is brought.
  const brought = [0, 1, 2].map(() => { const m = new THREE.Mesh(handful('petals'), propMaterials().material); m.name = 'offering'; m.visible = false; m.userData.laid = -1e9; return m; }), eye = { p: V(), t: V(), v: V(), w: V(), side: 1 }, b = V(), b2 = V(), a4 = new THREE.Quaternion(); let steer = false, turnOf = 0;
  let act = null, going = null, shown = null, since = 0, turnSum = 0, last = null; const now = { kneel: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, sway: 0, brace: 0, both: 0, step: 0 };
  const floor = (x, z) => { avatar.root.localToWorld(a.set(x, 0, z)); return walkHeight(a.x, a.z) - avatar.root.position.y; };
  const taken = s => village.crowd.actors.some(q => q.here && Math.hypot(q.x - s.x, q.z - s.z) < .62) || others().some(o => Math.hypot(o.x - s.x, o.z - s.z) < .62);
  /** Walk to the right place, then do it. A second press on the bell pulls again. Whoever kneels stays down for the next prayer, and gets up first for anything else. */
  function ask(kind) {
    if (act?.kind === 'ring' && kind === 'ring') { if (act.t > .9) { act.t = .55; act.done = false; } return; } if (act && !act.done) return; const down = act && now.both > .5; if (down && !low(kind)) { act.next = kind; act.t = Math.max(act.t, LONG[act.kind] - RISE); return; }
    if (inside(kind) ? !attire.bare : attire.bare) { toStand(inside(kind) ? 'shoesOff' : 'shoesOn', () => ask(kind)); return; }
    const [id, tags] = AT[kind], p = avatar.root.position, free = places()[id].spots.filter(s => tags.includes(s.tag) && !taken(s)); if (!low(kind)) free.sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z));
    if (!free.length) { say(kind === 'ring' ? 'Somebody is at the bell. Wait a moment.' : kind === 'light' ? 'Others are at the lamps. Wait a moment.' : low(kind) ? 'Others are kneeling at the door. Wait a moment.' : kind === 'jal' ? 'Somebody is at the stone. Wait a moment.' : 'There is no room just now. Wait a moment.'); return; } if (!walking.enabled) begin(); const s = down ? act.spot : free[0], start = () => { going = null; if (down) act = { kind, t: DOWN, done: false, spot: s, item: null }; else commence(kind, s); };
    if (down || Math.hypot(s.x - p.x, s.z - p.z) < .2) start(); else if (walking.goTo(s, start)) { going = kind; say(''); } else say('Come a little closer first.');
  }
  function commence(kind, s, then = null) { act = { kind, t: 0, done: false, spot: s, item: null, then }; avatar.root.parent.add(cup, ...brought); spot0.copy(avatar.root.position); wrists.forEach((w, i) => { w.copy(rest(i ? 1 : -1)); hands[i].copy(HANG[i]); }); for (const key in now) now[key] = 0; if (low(kind) || kind === 'jal') lookFrom(s, kind); }
  /** To the shoe stand, out of the shoes or into them, and `then` whatever they came for; without that, on to where they were going. */
  function toStand(kind, then = null) {
    const s = attire.stand(taken); if (!s) { walking.goTo(null); say('Somebody is at the shoe stand. Wait a moment.'); return; } if (!walking.enabled) begin();
    if (walking.detour(s, () => { going = null; attire.begin(kind); commence(kind, s, then); })) { if (!act) going = kind; say(kind === 'shoesOff' ? 'Shoes off first. The stand is beside the temple.' : 'Your shoes are still on the stand.'); } else say('Come a little closer first.');
  }
  /** `over` when it has come to its end by itself; otherwise nothing that was to follow does. */
  function stop(over = false) { const next = act?.next; if (!over) walking.drop(); if (act?.item && !act.done) act.item.visible = false; if (act && atShoes(act.kind)) attire.settle(); act = shown = null; steer = false; T.held.length = 0; T.poured = T.big.guest = null; closed.visible = false; cup.visible = lota.visible = false; avatar.grip(false); return next; }
  // ── Under the eaves ──
  // From behind and above, the roof hides whoever kneels at the door. So the camera comes down to the head of the stairs, on the side
  // it is on already unless somebody stands in the way there, and looks in between the two middle posts. A hand on the picture stops it.
  const view = (x, y, z, into) => T.root.localToWorld(into.set(x, PLACES.sill[1] + y, z));
  const hidden = (s, side) => { view(side * 1.3, 0, 5, a); return village.crowd.actors.some(q => { if (!q.here) return false; const dx = s.x - a.x, dz = s.z - a.z, k = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz)); return k < .86 && Math.hypot(a.x + dx * k - q.x, a.z + dz * k - q.z) < .42; }); };
  // The jal is seen from the other side of the door, over the shoulder: the pot, the drops and the stone. Whoever prays there is not to be in the picture.
  const DOORWAY = [[.78, 1.52, 3.1], [.30, 1.70, 3.2], [.40, 1.62, 1.78]]; let door = DOORWAY[0];
  const blocked = ([x, , z]) => village.crowd.actors.some(q => { if (!q.here) return false; const l = toLocal(sites.mandir, q.x, q.z), k = clamp(1 - l.z / z); return l.z > .9 && l.z < z + .3 && Math.hypot(l.x - x * (1 - k), l.z - z * (1 - k)) < .42; });
  function lookFrom(s, kind) { if (!camera) return; if (kind === 'jal') door = DOORWAY.find(d => !blocked(d)) ?? DOORWAY[2]; eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); const side = Math.sign(toLocal(sites.mandir, camera.position.x, camera.position.z).x) || 1; eye.side = hidden(s, side) && !hidden(s, -side) ? -side : side; steer = true; }
  function look(dt) {
    if (!steer || still()) return; const l = toLocal(sites.mandir, act.spot.x, act.spot.z), tall = camera.aspect < .8, far = clamp((tall ? 1.2 : 1) * .52 / Math.tan(camera.fov * Math.PI / 360), .85, 1.2);
    if (act.kind === 'jal') { const back = smooth(LONG.jal - 1.6, LONG.jal - .2, act.t); view(-.10, 1.08, .12, b); view(door[0], door[1], door[2], a).sub(b).multiplyScalar(far).add(b); b.lerp(view(l.x, 1.05, l.z, b2), back); }
    else { view(l.x * .7, .62, 1.95, b); view(l.x * .5 + eye.side * 1.2, 1.40, 4.8, a).sub(b).multiplyScalar(far).add(b); }
    glide(eye.p, eye.v, a, 1.9, dt); glide(eye.t, eye.w, b, 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  controls?.addEventListener('start', () => { steer = false; });
  /** Once round with the god on the right hand, or the other way. */
  function round(p) { const l = toLocal(sites.mandir, p.x, p.z), far = Math.max(Math.abs(l.x), Math.abs(l.z)); if (far > shrine.tiers[0][0] + 1.2 || far < 1.2) { last = null; turnSum = 0; return; } const at = Math.atan2(l.x, l.z); if (last !== null) turnSum += Math.atan2(Math.sin(at - last), Math.cos(at - last)); last = at; if (Math.abs(turnSum) < Math.PI * 1.94) return; const right = turnSum < 0; turnSum = 0; const g = guestOf(world), q = keeper(world); (g.temple ??= {}).round = right ? world.t : undefined; if (q && right) greet(world, q.id, .03); say(right ? 'Once round, with the god on your right hand, as it should be.' : 'Someone on the steps smiles, and draws a circle in the air the other way round.'); }
  const mark = new THREE.Mesh(new THREE.CircleGeometry(.0085, 10).scale(.8, 1.5, 1), new THREE.MeshStandardMaterial({ color: '#b3201c', roughness: .95, side: THREE.DoubleSide })); mark.visible = false; avatar.brow(mark);
  return {
    ask, stop: () => stop(), group,
    /** For steps from `from` to `to`: does the temple begin there for somebody with shoes on, or the world for somebody without? Then they are led to the stand first. */
    threshold(from, to) { if (!walking.enabled || act) return false; const kind = attire.bare ? inCourt(from.x, from.z, .3) && !inCourt(to.x, to.z, .3) && 'shoesOn' : inTemple(to.x, to.z) && !inTemple(from.x, from.z) && 'shoesOff'; if (!kind) return false; wants = kind; return true; },
    /** Whoever still has their shoes on the stand fetches them, and `then` goes on. False if they are wearing them. */
    fetch(then) { if (!attire.bare) return false; toStand('shoesOn', then); return true; },
    /** What the place where somebody stands is for, if anything. */
    here(p) { let best = null; if (!group.hidden) for (const kind of ['ring', 'light', 'pray', 'jal', 'float']) if (!buttons[kind].hidden) for (const s of places()[AT[kind][0]].spots) { const far = Math.hypot(s.x - p.x, s.z - p.z); if (AT[kind][1].includes(s.tag) && far < 1.8 && (!best || far < best.far) && !taken(s)) best = { far, words: NAMES[kind], act: () => ask(kind) }; }
      if (!group.hidden) for (const s of places().shoes.spots) { const far = Math.hypot(s.x - p.x, s.z - p.z), kind = attire.bare ? 'shoesOn' : 'shoesOff'; if (s.tag === 'pair' && far < 1.2 && (!best || far < best.far) && !taken(s)) best = { far, words: attire.bare ? 'Put your shoes on' : 'Take your shoes off', act: () => toStand(kind) }; } return best; },
    /** What friends need to see the same: goals, not positions (company/wire.js). */
    tell: () => act && shown ? { as: 'temple', phase: atShoes(act.kind) ? 'shoes' : act.kind, t: act.t, want: DEVOUT.map(name => now[name]), open: [...want[0].toArray(), ...want[1].toArray()], ...shown } : null,
    get busy() { return !!act; }, get going() { return going; },
    /** After walking has set the body for this frame. */
    update(dt) {
      clock += dt; if (going && !walking.pending) going = null; if (wants) { const kind = wants; wants = null; if (!act && !going && clock - asked > 1) { asked = clock; toStand(kind); } } world.left.jal = going === 'jal' || act?.kind === 'jal' || beside;
      const p = avatar.root.position, on = ready() && avatar.root.visible; if ((since += dt) > .2) {
        since = 0; if (!act) attire.square(avatar.root.visible); const [stone] = places().mandir.spots.filter(s => s.tag === 'jal'); beside = others().some(o => Math.hypot(o.x - stone.x, o.z - stone.z) < .6); const court = on && inCourt(p.x, p.z, .8), steps = on && onGhat(p.x, p.z), dusk = world.now.hour > 17 || world.now.hour < 5; group.hidden = !court && !steps; document.body.classList.toggle('at-temple', !group.hidden); for (const k in buttons) buttons[k].hidden = k === 'float' ? !dusk : !court; if (on) round(p); else last = null; const t = guestOf(world).temple?.tika; mark.visible = t !== undefined && world.t >= t && world.t - t < 600; for (const m of brought) if (m !== act?.item) m.visible = world.t >= m.userData.laid && world.t - m.userData.laid < 600;
      }
      if (!act) return; if (!(on || atShoes(act.kind) && walking.enabled && avatar.root.visible) || Math.hypot(p.x - spot0.x, p.z - spot0.z) > .08) { stop(); return; }
      if (inside(act.kind) || atShoes(act.kind)) { const near = Math.min(1, dt * 6), x = (act.spot.x - p.x) * near, z = (act.spot.z - p.z) * near; p.x += x; p.z += z; spot0.x += x; spot0.z += z; }      // the last hand's breadth
      act.t += dt; const { kind, t, spot } = act, L = LONG[kind], k = smooth(0, .7, t) * (1 - smooth(L - .6, L, t)), root = avatar.root; root.rotation.y += Math.atan2(Math.sin(spot.turn - root.rotation.y), Math.cos(spot.turn - root.rotation.y)) * Math.min(1, dt * 9); root.updateWorldMatrix(true, false);
      const was = low(kind) ? { ...now } : null; Object.assign(now, { kneel: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, sway: 0, brace: 0, both: 0 }); want.forEach((w, i) => w.copy(rest(i ? 1 : -1))); let open = [HANG[0], HANG[1]], bare = false; T.held.length = 0; cup.visible = false; const say1 = line => { if (line) say(line); };
      if (kind === 'ring') { const e = T.big.end; if (e) { T.root.localToWorld(a.lerpVectors(T.big.neck, e, .42)); root.worldToLocal(a); want[0].lerp(a.sub(GRASP), k); } now.nod = -.12 * k; now.lean = .10 * k; now.twist = .12 * k; if (!act.done && t > MOMENT.ring) { act.done = true; const line = devote(world, kind); say1(muted() ? 'The bell swings, but nature sounds are off. The leaf button at the top turns them on.' : line); } act.near ||= wrists[0].distanceTo(a) < .07; bare = k > .55 && act.near; }
      else if (kind === 'light') { want[0].lerp(V(-.12, 1.12 + .06 * k, .47), k); want[1].lerp(V(.08, 1.08, .36), k * .8); open = [GIVE[0], GIVE[1]]; now.lean = .18 * k; now.nod = .16 * k; if (!act.done && t > .3) { root.localToWorld(a.set(-.10, 1.19 + .06 * k, .60)); T.held.push(a.clone()); } if (!act.done && t > MOMENT.light) { act.done = true; say1(devote(world, kind)); } }
      else if (atShoes(kind)) { const held = attire.pose(kind, t, now, want); open = PALMS[held.palm]; act.firm = held.firm; }
      else if (kind === 'jal') {
        // Over the rim of the pot with both hands, and tipped until it is empty; then palm to palm.
        const { up, tip, join } = jal(t); view(0, 1.49, 0, a); root.worldToLocal(a); const far = clamp(a.z - .17, .3, .60), high = Math.min(a.y + .13, 1.80); now.lean = .05 + .13 * up; now.nod = lerp(.10, -.02, up) + .20 * tip + .16 * join; now.look = 0;
        for (const i of [0, 1]) { const s = i ? 1 : -1; want[i].lerp(b.set(s * .078, lerp(1.06, high, up) - .02 * tip, lerp(.27, far, up)), k * (1 - join)).lerp(b.set(s * .028, 1.27, .29), join); } open = join > .02 || t > 5.1 ? UP : tip > .3 ? TIPPED : ROUND; act.firm = Math.max(k * (1 - smooth(4.9, 5.4, t)), join);
        if (!act.done && t > MOMENT.jal) { act.done = true; sound('drip', .8); say1(devote(world, kind)); }
      }
      else if (kind === 'float') { const down = smooth(.4, 1.4, t) * (1 - smooth(L - 1.1, L - .1, t)); now.kneel = .62 * down; now.lean = .62 * down + .1 * k; now.nod = .12 * k; const y = 1.02 - .52 * down; want[0].lerp(V(-.09, y, .44 + .10 * down), k); want[1].lerp(V(.09, y, .44 + .10 * down), k); open = GIVE; if (!act.done) { root.localToWorld(cup.position.set(0, y + .035, .60 + .10 * down)); cup.visible = k > .3; if (cup.visible) T.held.push(cup.position.clone().setY(cup.position.y + .035)); if (t > MOMENT.float) { act.done = true; cup.visible = false; say1(devote(world, kind)); } } }
      else {
        // Down on one knee, then on both; what was brought is laid on the sill; palm to palm, and a deep bow. Then up again the same way.
        const up = L - RISE, lays = kind === 'offer', reach = lays ? smooth(2.0, 2.9, t) * (1 - smooth(3.3, 4.0, t)) : 0, gives = lays ? smooth(.2, .9, t) * (1 - smooth(3.3, 3.8, t)) : 0, from = lays ? 3.7 : .7, joined = smooth(from, from + .8, t) * (1 - smooth(up, up + .9, t)), bow = smooth(from + 1.2, from + 2.3, t) * (1 - smooth(up - 1.6, up - .6, t));
        now.kneel = smooth(.2, .95, t) * (1 - smooth(up + .65, L - .05, t)); now.both = smooth(.8, DOWN, t) * (1 - smooth(up, up + .75, t)); const sinks = .58 * smooth(0, 1, now.kneel) + .11 * smooth(0, 1, now.both), back = .12 * smooth(0, 1, now.both), on = now.kneel * (1 - now.both);
        now.lean = .20 * on + .05 * joined + .52 * bow + .62 * reach; now.nod = .10 * now.kneel + .30 * bow + .26 * reach;
        for (const i of [0, 1]) { const q = i ? 1 : -1; want[i].y -= sinks * .75; want[i].z += .16 * now.both; want[i].lerp(a.set(q * .085 - eye.side * .12 * reach, 1.12 - sinks - .30 * reach, .40 - back + .14 * reach), gives).lerp(a.set(q * .028, 1.27 - sinks - .20 * bow, .29 - back + .20 * bow), joined); }
        open = joined > .02 || t > 3.8 ? UP : lays ? GIVE : UP; act.firm = Math.max(gives, joined);
        if (lays && !act.item) { const own = guestOf(world).bag.flower ?? 0, m = act.item = brought[turnOf++ % 3]; m.geometry = handful(own > .02 ? 'marigolds' : LOOKS[world.now.season]); m.userData.laid = -1e9; m.visible = false; m.rotation.y = root.rotation.y + turnOf; }
        if (!act.done && t > MOMENT[kind]) { act.done = true; if (lays) act.item.userData.laid = world.t; say1(devote(world, kind)); }
        const eager = 1 - Math.exp(-dt * 12); for (const key of ['lean', 'nod']) now[key] = was[key] + (now[key] - was[key]) * eager;
      }
      wrists.forEach((w, i) => w.lerp(want[i], 1 - Math.exp(-dt * 11))); const firm = act.firm ?? clamp(k * 1.3), follow = inside(kind) || atShoes(kind) ? 1 - Math.exp(-dt * 12) : 1; if (kind === 'jal') T.poured = tipped(lota, root, wrists[0], wrists[1], t); for (const i of [0, 1]) hands[i].slerp(a4.copy(HANG[i]).slerp(open[i], firm), follow);
      if (act.item) { const m = act.item, l = toLocal(sites.mandir, spot.x, spot.z), laid = smooth(2.5, MOMENT.offer, t); m.visible = t > .45; view(l.x * .62 + eye.side * .17 + (turnOf % 3 - 1) * .10, .078, 1.66, b); m.position.copy(root.localToWorld(a.addVectors(wrists[0], wrists[1]).multiplyScalar(.5).add(b2.set(0, .035, .11)))).lerp(b, laid); m.scale.setScalar(smooth(.4, .8, t)); }
      const short = avatar.angle(now, wrists, kind === 'float' ? (x, z) => Math.min(.06, floor(x, z)) : floor, hands, 0); avatar.grip([bare, false]);
      // The rope goes where the hand really is, also when the arm is too short for where it wants to be.
      closed.visible = bare; closed.position.copy(wrists[0]).add(short[0]).add(GRASP); T.big.guest = bare ? root.localToWorld(palm.copy(closed.position)) : null; shown = { palm: Math.max(0, PALMS.findIndex(p => p[0] === open[0])), firm, bare }; if (inside(kind)) look(dt); if (t >= L) { const { then } = act, next = stop(true); if (then) then(); else if (atShoes(kind)) walking.resume(); if (next) ask(next); }
    },
  };
}
