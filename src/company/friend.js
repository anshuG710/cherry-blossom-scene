// Another visitor in the valley: walks, sits, fishes, cooks and eats on this screen as they do on their own. Their page tells which
// goals rod, arms and knees are following (wire.js); the same springs, rod, pail and skewers turn those into the same movement here.
import * as THREE from 'three';
import { ground } from '../landscape.js';
import { walkHeight } from '../navigation.js';
import { atFire, seatYaw } from '../places.js';
import { makeListener } from '../listener.js';
import { makeTackle } from '../tackle.js';
import { waterBy } from '../waters.js';
import { makePail, PAIL } from '../pail.js';
import { makeSkewers, BITES, NEAR } from '../skewers.js';
import { ANGLE, STRIDE, LINE, layRod, layLine, footing } from '../fishing.js';
import { KNEEL } from '../cookout.js';
import { isKoi } from '../angling.js';
import { DEVOUT, PALMS, MOMENT, tipped } from '../village/devotee.js';
import { thing } from '../village/props.js';
import { spring } from '../springs.js';
import { ONTHEWAY, shirtOf } from './wire.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0);
const LATE = .32;                                              // seconds behind, so that two reports always lie around the moment shown
const SPEED = 3.2;                                             // metres a second at which walking.js takes its steps
const swing = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
/** Where the fish is held in these phases, and the rod lies on its rest. */
const LAID = { take: [0, 1.15], land: [0, 99], hold: [0, 99], keep: [0, 99], free: [0, 2.35] };

export function makeFriend(id, name, { scene, benches, stream, river, ecosystem, dress = () => {}, sound = () => {}, onFire = () => {}, onTemple = () => {}, wears = () => {}, pours = () => {} }) {
  const avatar = makeListener(scene, { shirt: shirtOf(id) }), root = avatar.root; dress(root);
  let tackle = null, pail = null, skewers = null, mode = 'away', reports = [], state = null, clock = 0, first = true;
  const now = {}, rate = {}, open = [V(), V()], openWant = [V(), V()], a = V(), b = V(), c = V(), start = V();
  let phase = '', t = 0, seconds = 0, turnFrom = 0, stride = 0, bench = { on: null, seconds: 0 }, sat = 0, laidBack = null, lounging = null, heard = null, done = '', off = '', lota = null, pouring = false; const turned = new THREE.Quaternion();
  const line = { S: V(), E: V(), out: V(0, 0, 1), across: V(1, 0, 0), grip: V(), aim: V(0, .4, .9), target: V(), hook: V(), M: V(), drift: V(), toward: V(), bob: { p: V(), last: V() }, dip: 0, sink: 0, long: LINE, water: null, brim: 0, turned: 0, flying: 0, thrown: 0, v: V(), hands: 'open', spot: '' };
  const catchOf = { fish: null, body: null, koi: null, p: V(), heading: 0, roll: 0, leaving: 0, wet: false }, served = []; let gift = null, stolen = 0;
  const far = () => ears ? root.getWorldPosition(c).distanceTo(ears.position) : 0, hear = (kind, much = 1) => { if (first) return; const k = much / (1 + (far() / 5) ** 2); if (k > .03) sound(kind, k); }; let ears = null;
  const local = (point, into) => root.worldToLocal(into.copy(point)), world = (x, y, z, into) => root.localToWorld(into.set(x, y, z));

  // ── What they tell ──
  /** A new report from their page, already checked by wire.js. */
  function news(next) {
    const last = reports.at(-1), at = Math.max(clock, (last?.at ?? -1) + .04);
    // After a while of standing still the last word is old: they set off from there only now.
    if (last && at - last.at > .5) reports.push({ at: at - .25, state: last.state }); reports.push({ at, state: next }); if (reports.length > 24) reports.splice(0, reports.length - 24);
  }
  const way = { x: 0, z: 0, angle: 0, speed: 0 };
  /** Where they are a third of a second ago, and what they were doing. */
  function recall() {
    const when = first ? clock : clock - LATE; while (reports.length > 1 && reports[1].at <= when) reports.shift(); const [p, q] = reports; if (!p || p.at > when && !first) return state; const k = q ? clamp((when - p.at) / Math.max(.04, q.at - p.at), 0, 1) : 0, s = p.state, n = q?.state ?? s;
    if (Math.hypot(n.x - s.x, n.z - s.z) > 5) { way.x = s.x; way.z = s.z; way.angle = s.angle; way.speed = 0; } else { way.x = lerp(s.x, n.x, k); way.z = lerp(s.z, n.z, k); way.angle = swing(s.angle, n.angle, k); way.speed = q ? Math.hypot(n.x - s.x, n.z - s.z) / Math.max(.04, q.at - p.at) : 0; }
    return s;
  }

  // ── Things in their hands ──
  function rod() { if (!tackle) { tackle = makeTackle(scene, avatar); dress(tackle.gear); dress(tackle.own); } return tackle; }
  function bucket(told) {
    if (!told) { if (pail?.root.visible) { pail.carry(false); pail.root.visible = false; for (const body of pail.kept.splice(0)) stream.remove(body); } return; }
    if (!pail) { pail = makePail(scene, avatar, stream); dress(pail.root); }
    if (told.carried) { if (!pail.carried && mode === 'walk') { avatar.load = true; avatar.walk(stride, false); pail.root.visible = true; pail.carry(true); hear('wood', .5); } }
    else { const p = pail.root.position, shift = Math.hypot(p.x - told.at[0], p.z - told.at[2]) > .02; if (pail.carried || shift || !pail.root.visible) { if (pail.carried) hear('wood', .5); pail.set(...told.at, told.yaw); } }
    // As many fish swim in it as they say; one that is just being taken out or put in is not counted twice.
    const wants = told.fish.length; if (stolen > 0) return; const kept = pail.kept;
    if (kept.length < wants) {
      const f = told.fish[kept.length], caught = catchOf.body && !catchOf.leaving && !state.act?.fish; let body = catchOf.body; if (caught) catchOf.body = catchOf.fish = null; else { body = stream.add(f.kind, f.length); body.position.copy(pail.root.position); body.position.y += .15; } pail.put(body); if (caught) { hear('splash', .45); hear('plop', .7); }
    }
    else if (kept.length > wants) stream.remove(pail.take(kept.at(-1)));
  }

  // ── A fish on the line and in the hands ──
  function release(off = false) { if (!catchOf.fish) return; if (off) { catchOf.leaving = 1e-3; return; } if (catchOf.body) stream.remove(catchOf.body); catchOf.koi?.farewell(); catchOf.fish = catchOf.body = catchOf.koi = null; catchOf.leaving = 0; }
  function hooked(told) {
    if (catchOf.fish && catchOf.fish.kind === told.kind && catchOf.fish.length === told.length && !catchOf.leaving) return; release(); catchOf.fish = told; catchOf.heading = told.heading; catchOf.roll = 0; catchOf.wet = false; catchOf.fresh = true;
    if (isKoi(told.kind)) { catchOf.koi = ecosystem.lend(told.kind, told.length, dress); catchOf.scale = catchOf.koi.scale; } else { catchOf.body = stream.add(told.kind, told.length); catchOf.scale = catchOf.body.scale; }
  }
  const m = new THREE.Matrix4(), tip = new THREE.Quaternion(), long = V(0, 0, 1), none = V();
  function drawCatch(vigour, pitch = 0) {
    const { heading, roll, p } = catchOf; if (catchOf.koi) { catchOf.koi.place(p, heading, pitch, roll, vigour); return; }
    a.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)); catchOf.body.position.copy(p); catchOf.body.quaternion.setFromRotationMatrix(m.lookAt(a, none, UP)).multiply(tip.setFromAxisAngle(long, roll)); catchOf.body.vigour = vigour;
  }
  /** Both palms under it, a hand's width either side of its middle. */
  function cradle(lower) { local(catchOf.p, a); for (const i of [0, 1]) openWant[i].set(a.x + (i ? 1 : -1) * Math.max(.070, .19 * catchOf.scale), a.y - .105 * catchOf.scale - .035 + lower, a.z - .125); }
  function stirred(x, z, much, drops = 0) { river.stir(x, z, much); if (drops) tackle.splash(x, line.brim, z, drops, .7, .13); }

  // ── By the water ──
  function settleBy(act) {
    const key = act.spot.join(); if (line.spot === key && tackle.own.visible) return; line.spot = key; const [x, z, yaw] = act.spot; line.S.set(x, ground(x, z), z); line.water = waterBy(x, z); line.brim = line.water.level(x, z); tackle.level(line.brim); line.out.set(Math.sin(yaw), 0, Math.cos(yaw)); line.across.set(line.out.z, 0, -line.out.x); line.E.copy(line.S).addScaledVector(line.out, STRIDE); line.E.y = footing(line.E.x, line.E.z);
    layRod(tackle, line.E, line.out, line.across, line.grip, line.aim); tackle.show(true); tackle.hold(false); if (pail?.carried) avatar.grip([false, true]); line.hands = 'open'; line.long = LINE; line.flying = 0; line.bob.p.copy(line.grip).addScaledVector(line.aim, 3).setY(line.brim + .5); line.bob.last.copy(line.bob.p);
  }
  function laid() { local(line.grip, a); b.copy(line.aim).applyAxisAngle(UP, -root.rotation.y); now.gx = a.x; now.gy = a.y; now.gz = a.z; now.ax = b.x; now.ay = b.y; now.az = b.z; }
  function angling(act, dt, scenery) {
    rod(); settleBy(act); const { S, E, across, target, M, bob, hook, drift, toward } = line, strolling = act.phase === 'walk';
    target.set(act.target[0], line.brim, act.target[1]); const hands = strolling || act.open2 ? 'open' : 'rod'; if (hands !== line.hands) { if (hands === 'open') for (const i of [0, 1]) open[i].copy(tackle.wrists[i]); line.hands = hands; tackle.hold(hands === 'rod'); if (pail?.carried) avatar.grip([false, true]); if (!first) hear('click', .7); }
    const span = LAID[act.phase], down = strolling || span && t >= span[0] && t < span[1];
    if (!strolling) {
      ANGLE.forEach((key, i) => { spring(now, rate, key, act.want[i], act.quick, dt); }); if (down && hands === 'open') { laid(); for (const key of ANGLE.slice(0, 6)) rate[key] = 0; }
      const k = clamp(now.step, 0, 1), come = rise(seconds, 0, .55); a.lerpVectors(S, E, k); a.y = lerp(ground(S.x, S.z), E.y, k); root.position.lerpVectors(start, a, come); root.rotation.set(0, swing(turnFrom, act.spot[2], come), 0); root.updateWorldMatrix(true, false);
    } else { for (const key of ANGLE) now[key] ??= 0; laid(); }

    // The throw: the line runs out as the rod comes over; from there the float flies on by itself.
    if (act.phase === 'cast' && !line.thrown && t > .56 && now.ay < .80 && now.az > .25) { line.thrown = 1; line.flying = .80; line.v.subVectors(target, bob.p).multiplyScalar(1 / .80); line.v.y = (line.brim + .04 - bob.p.y) / .80 + 4.9 * .80; hear('swish'); }
    if (line.flying > 0) { line.flying -= dt; line.v.y -= 9.8 * dt; bob.p.addScaledVector(line.v, dt); bob.last.copy(bob.p); line.turned -= dt * 26; if (line.flying <= 0 || bob.p.y < line.brim) { line.flying = 0; bob.p.copy(target); bob.last.copy(bob.p); stirred(target.x, target.z, .75, 12); hear('plop', .8); line.dip = .10; line.sink = -.6; } }
    const aloft = line.flying > 0; if (act.phase === 'haul') { line.long = Math.max(LINE, line.long - (t > .3 ? dt * 4.6 : 0)); if (line.long > LINE) line.turned += dt * 30; } else if (!aloft && act.phase !== 'cast') line.long += (act.long - line.long) * Math.min(1, dt * 3);
    line.sink += ((act.dip - line.dip) * 170 - line.sink * 11) * dt; line.dip += line.sink * dt; hook.set(target.x, -.20 + .4 * act.dip, target.z + .1);

    // The fish: at the end of the line, then between the hands.
    const told = act.fish; if (told) hooked(told); else if (catchOf.fish && !catchOf.leaving) { release(true); if (act.phase === 'free') { stirred(catchOf.p.x, catchOf.p.z, .8, 10); hear('splash', .32); } }
    for (const i of [0, 1]) openWant[i].fromArray(act.open, i * 3);
    if (told) {
      catchOf.heading += Math.atan2(Math.sin(told.heading - catchOf.heading), Math.cos(told.heading - catchOf.heading)) * Math.min(1, dt * 6); catchOf.roll += (told.roll - catchOf.roll) * Math.min(1, dt * 6); const water = line.brim - root.position.y; let grasp = null, firm = 14;
      if (act.phase === 'fight') { a.fromArray(act.mouth); if (catchOf.fresh || M.distanceTo(a) > 3) { M.copy(a); catchOf.fresh = false; } else M.lerp(a, 1 - Math.exp(-dt * 7)); catchOf.p.copy(M).addScaledVector(b.set(Math.sin(catchOf.heading), 0, Math.cos(catchOf.heading)), -.47 * catchOf.scale); if ((catchOf.next = (catchOf.next ?? .3) - dt) < 0 && M.y > -.12) { catchOf.next = .35 + Math.random() * .7; const s = .3 + .6 * act.taut; a.copy(catchOf.p).addScaledVector(b, -.35 * catchOf.scale); stirred(a.x, a.z, s * 1.2, Math.round(6 + 12 * s)); hear('splash', s * .7); } drawCatch(1.2 + act.taut); }
      else if (act.phase === 'land') { const up = rise(t, 1.65, 2.6); grasp = world(0, lerp(water - .05, .60, up), lerp(.59, .52, up), a); firm = t < 1.6 ? 3.2 : 14; if (t > 1.72 && !catchOf.wet) { catchOf.wet = true; stirred(catchOf.p.x, catchOf.p.z, 1, 34); hear('splash', .9); hear('flap', .7); } }
      else if (act.phase === 'hold') grasp = world(0, .60 + Math.sin(seconds * 1.4) * .008, .52, a);
      else if (act.phase === 'keep' && pail) { local(pail.root.position, c); const k = rise(t, .05, .75), low = rise(t, .75, 1.15); grasp = world(lerp(0, c.x, k), lerp(.60, c.y + PAIL.rim + .20, k) - low * .20, lerp(.52, c.z, k), a); }
      else if (act.phase === 'free') { const k = rise(t, 0, .85); grasp = world(0, lerp(.60, water - .07, k), lerp(.52, .68, k), a); }
      if (grasp) { catchOf.p.lerp(grasp, first || catchOf.fresh && act.phase !== 'land' || catchOf.p.distanceTo(grasp) > 6 ? 1 : Math.min(1, dt * firm)); catchOf.fresh = false; drawCatch(.5 + .8 * Math.max(0, Math.sin(seconds * 1.9)) ** 8, 0); M.set(Math.sin(catchOf.heading), 0, Math.cos(catchOf.heading)).multiplyScalar(.47 * catchOf.scale).add(catchOf.p); if (hands === 'open') cradle(act.phase === 'land' && t < 1.45 ? -.06 : 0); }
    }

    const taut = act.phase === 'fight' ? act.taut : act.phase === 'haul' ? .16 : act.phase === 'land' ? .06 : 0; toward.copy(act.hooked && ['fight', 'land'].includes(act.phase) ? M : tackle.float.position); if (act.pull) line.turned += dt * 7.5;
    tackle.pose(dt, a.set(now.gx, now.gy, now.gz), b.set(now.ax, now.ay, now.az), toward, taut, strolling ? 0 : now.reeling, line.turned);
    drift.set(scenery.wind.x * .35, 0, scenery.wind.z * .35); layLine(tackle, bob, { water: line.water, brim: line.brim, phase: aloft ? 'cast' : act.phase, t: aloft ? 0 : t, seconds, target, dip: line.dip, hook, hooked: act.hooked && !!told, mouth: M, tension: act.taut, flying: aloft, v: line.v, long: line.long, across, shown: true }, dt, drift);
    tackle.light(scenery.ambient, scenery.sun, scenery.night); tackle.drops(dt, (x, z) => river.stir(x, z, .10)); if (strolling) return;
    const floor = (x, z) => { world(x, 0, z, c); return footing(c.x, c.z) - root.position.y; };
    if (hands === 'open') { for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * 9)); avatar.free = false; avatar.angle(now, open, floor, true, STRIDE); } else tackle.follow(avatar.angle(now, tackle.wrists, floor, false, STRIDE));
  }
  /** Let go in the shallows it swims off downstream and is gone. */
  function swimOff(dt) { if (!catchOf.leaving) return; catchOf.leaving += dt; const { p } = catchOf; p.x += Math.sin(catchOf.heading) * dt * 1.4; p.z += Math.cos(catchOf.heading) * dt * 1.4; p.y -= dt * .28; catchOf.heading = swing(catchOf.heading, 0, Math.min(1, dt * 1.6)); drawCatch(1.4); if (catchOf.leaving > 4) release(); }

  // ── By the fire ──
  function cooking(act, dt) {
    if (!skewers) { skewers = makeSkewers(scene, avatar); dress(skewers.sticks); dress(skewers.fingers); }
    KNEEL.forEach((key, i) => { spring(now, rate, key, act.want[i], act.quick, dt); }); for (const i of [0, 1]) openWant[i].fromArray(act.open, i * 3);
    const come = rise(seconds, 0, .55); if (act.phase === 'lift') { root.position.set(way.x, walkHeight(way.x, way.z), way.z); root.rotation.set(0, way.angle, 0); } else { const p = atFire(act.seat, 0, -NEAR); a.set(p.x, ground(p.x, p.z), p.z); root.position.lerpVectors(start, a, come); root.rotation.set(0, swing(turnFrom, seatYaw(act.seat), come), 0); } root.updateWorldMatrix(true, false);
    const mine = act.phase === 'eat' ? served.find(item => item.hand === 2) : null; if (mine) { const bite = skewers.bitesAt(t); if (bite > mine.body.bites) { mine.body.bites = Math.min(BITES, bite); hear('bite'); } local(skewers.lips(mine, t, dt), openWant[0]); } else if (skewers.holding) skewers.letGo();
    for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * (i || !mine ? 8 : 26))); if (pail?.carried) avatar.palm.copy(open[1]);
    avatar.free = act.phase === 'sit' || act.phase === 'grill'; avatar.angle(now, open, (x, z) => { world(x, 0, z, c); return ground(c.x, c.z) - root.position.y; }, [!skewers.holding, !pail?.carried], 0);
  }
  // ── At the temple ──
  const palms = [0, 1].map(() => PALMS[0][0].clone());
  /** Shoes, clothes and the bathing cloth as they are on their own screen; what they took off lies here as well. */
  function attired(wear) { const now = wear ? `${wear.shoes}${wear.robes}${wear.cloth}` : ''; if (now === off) return; off = now; avatar.wear({ cloth: !!wear?.cloth, barefoot: !!wear?.shoes }, first); wears(id, wear, root.position); }
  /** The water they bring, from their hands into the pot. */
  function vessel(act) {
    if (act?.phase !== 'jal') { if (lota) lota.visible = false; if (pouring) pours(null); pouring = false; return; }
    if (!lota) { lota = thing('lota'); scene.add(lota); dress(lota); } const stream = tipped(lota, root, open[0], open[1], t); if (stream || pouring) pours(stream); pouring = !!stream;
  }
  function devout(act, dt) {
    if (act.phase !== done && t > MOMENT[act.phase]) { done = act.phase; if (!first) onTemple(act.phase); }
    DEVOUT.forEach((key, i) => { spring(now, rate, key, act.want[i], 9, dt); }); a.set(way.x, walkHeight(way.x, way.z), way.z); root.position.lerp(a, 1 - Math.exp(-dt * 10)); root.rotation.set(0, swing(root.rotation.y, way.angle, 1 - Math.exp(-dt * 10)), 0); root.updateWorldMatrix(true, false);
    for (const i of [0, 1]) { open[i].lerp(openWant[i].fromArray(act.open, i * 3), 1 - Math.exp(-dt * 11)); palms[i].slerp(turned.copy(PALMS[0][i]).slerp(PALMS[act.palm][i], act.firm), 1 - Math.exp(-dt * 11)); }
    avatar.angle(now, open, act.phase === 'float' ? (x, z) => Math.min(.06, floorOf(x, z)) : floorOf, palms, 0); avatar.grip([act.bare, !!pail?.carried]); vessel(act);
  }
  /** The skewers they have planted stay by the fire, also while they are away. */
  function supper(told, act, dt) {
    const list = told?.fish ?? [], key = f => `${f.slot}/${f.kind}/${f.length}`;
    for (let i = served.length - 1; i >= 0; i--) if (!list.some(f => key(f) === served[i].key)) { stream.remove(served[i].body); served.splice(i, 1); }
    for (const f of list) {
      let item = served.find(one => one.key === key(f));
      if (!item) {
        // Out of their pail; until the hand is in the water it still swims there.
        if (f.at === 1 && act?.phase === 'skewer' && t < .55) continue; if (!skewers) { skewers = makeSkewers(scene, avatar); dress(skewers.sticks); dress(skewers.fingers); }
        const i = f.at === 1 ? pail?.kept.findIndex(body => body.species === f.kind && body.length === f.length) ?? -1 : -1, body = i >= 0 ? pail.take(pail.kept[i]) : stream.add(f.kind, f.length); if (i >= 0) { body.pool = null; stolen = 1; hear('splash', .35); }
        item = { key: key(f), body, seat: told.seat, slot: f.slot, phi: f.phi, hand: f.at }; body.vigour = 0; served.push(item); if (f.at !== 1) { item.stick = item.planted = true; skewers.plant(item, 1); body.bend = -.040; body.left = f.left; body.right = f.right; }
        if (f.at === 2 && gift && gift.kind === f.kind && gift.length === f.length) { item.from = V().fromArray(gift.at); gift = null; }
      }
      if (f.at === 0 && item.hand === 1 && !item.planted) { item.stick = item.planted = true; item.push = 0; hear('sizzle', .5); } item.hand = f.at; item.seat = told.seat; item.phi += (f.phi - item.phi) * (1 - Math.exp(-dt * 5)); const k = Math.min(1, dt * 1.5); item.body.left += (f.left - item.body.left) * k; item.body.right += (f.right - item.body.right) * k;
      if (f.at === 1 && act?.phase === 'skewer') skewers.thread(item, t); else if (f.at !== 2 || act?.phase !== 'eat') { skewers.plant(item, 1); item.start = null; }
    }
    skewers?.draw(served);
  }

  // ── From one thing to the next ──
  function put(where) { if (root.parent !== where) where.add(root); }
  /** Whatever was in the hands is laid down, and the pose begins anew from here. */
  function change(to, act) {
    const was = mode; mode = to; if (was === 'fish' && to !== 'fish' && to !== 'walk' || tackle?.own.visible && !(act?.as === 'fish')) { tackle.show(false); line.spot = ''; release(); if (pail?.carried) avatar.grip([false, true]); }
    if (was === 'cook') { avatar.free = false; if (skewers?.holding) skewers.letGo(); }
    if (was === 'bench') { root.getWorldPosition(a); turnFrom = root.rotation.y + (bench.on?.rotation.y ?? 0); put(scene); root.position.copy(a); root.rotation.set(0, turnFrom, 0); }
    start.copy(root.position); turnFrom = root.rotation.y; seconds = 0; laidBack = null;
    if (to === 'fish' || to === 'cook') { const names = to === 'fish' ? ANGLE : KNEEL; for (const key of names) rate[key] = 0; names.forEach((key, i) => { now[key] = first ? act.want[i] : ['kneel', 'step', 'brace', 'reeling', 'twist', 'sway', 'tilt'].includes(key) ? 0 : act.want[i]; }); for (const i of [0, 1]) if (first) open[i].fromArray(act.open, i * 3); else open[i].set(i ? .275 : -.275, .80, .06); if (pail?.carried) open[1].copy(avatar.palm); if (first) seconds = 9; }
    if (was === 'temple') { done = ''; avatar.grip([false, !!pail?.carried]); }
    if (to === 'temple') for (const key of DEVOUT) { now[key] = first ? act.want[DEVOUT.indexOf(key)] : 0; rate[key] = 0; }
    if (to === 'temple') for (const i of [0, 1]) { open[i].set(i ? .23 : -.23, .92, .07); palms[i].copy(PALMS[0][i]); now.step = 0; }
    if (to === 'rest') sat = first ? 1 : 0; if (to === 'walk' && was === 'away') { root.position.set(way.x, walkHeight(way.x, way.z), way.z); root.rotation.set(0, way.angle, 0); }
  }
  const floorOf = (x, z) => { world(x, 0, z, c); return walkHeight(c.x, c.z) - root.position.y; };
  const modeOf = s => !s.visible ? 'away' : s.seated ? 'bench' : s.act && !ONTHEWAY.has(s.act.phase) ? s.act.as : s.rest ? 'rest' : 'walk';

  return {
    id, name, avatar, root, get state() { return state; }, get mode() { return mode; }, get here() { return mode !== 'away'; }, news,
    /** The last word they sent, for decisions that should not wait. */
    get latest() { return reports.at(-1)?.state ?? state; },
    /** A fish handed over at the fire is about to turn up in their hand. */
    expect(g) { gift = g; },
    /** A little above their head, in the valley. */
    crown: into => { avatar.mouth(into); into.y += .33; return into; },
    /** `eye` is the camera; `scenery` as for fishing.js. */
    update(dt, time, eye, scenery) {
      ears = eye; clock += dt; if (!reports.length || !dt) return; const s = recall(); if (!s) return; state = s; const act = s.act, to = modeOf(s); seconds += dt; stolen = Math.max(0, stolen - dt);
      if (first) stolen = 0; const step = act ? `${act.as}/${act.phase}` : ''; if (step !== phase) { phase = step; t = act?.t ?? 0; line.thrown = 0; if (act?.phase === 'haul' && tackle) { line.long = tackle.tip.distanceTo(tackle.float.position); line.bob.p.copy(tackle.float.position); line.bob.last.copy(line.bob.p); } if (act?.phase === 'stoke' || act?.phase === 'light') laidBack = act.phase; } else { t += dt; if (act && act !== heard && Math.abs(act.t - t) > .5) { if (act.t < t) done = ''; t = act.t; } } heard = act;
      // Up again from the bench or the ground before they walk off.
      if (mode === 'bench' && to !== 'bench' && to !== 'away' && bench.seconds > 0) { bench.seconds = Math.min(bench.seconds, 2.7) - dt * 3.6; if (bench.seconds > 0) { avatar.live(dt); avatar.update(bench.seconds); return; } }
      if (mode === 'rest' && to !== 'rest' && to !== 'away' && sat > 0) { sat = Math.max(0, sat - dt * 2.4); avatar.live(dt); avatar.lounge(sat, lounging, floorOf); if (sat > 0) return; }
      if (to !== 'temple') vessel(null); attired(to === 'away' ? null : s.wear); if (to !== mode) change(to, act); root.visible = to !== 'away'; if (to === 'away') { bucket(null); supper(null, null, dt); if (tackle?.own.visible) tackle.show(false); first = true; return; }
      avatar.live(dt); bucket(s.pail);
      if (to === 'bench') { const seat = benches[s.bench]; if (bench.on !== seat || root.parent !== seat) { if (!first) bench.seconds = .4; else bench.seconds = 10; bench.on = seat; seat.add(root); root.position.set(s.offset, 0, 0); root.rotation.set(0, 0, 0); } bench.seconds += dt; avatar.update(bench.seconds, true); root.position.x += (s.offset - root.position.x) * Math.min(1, dt * 4); }
      else if (to === 'rest') {
        sat = Math.min(1, sat + dt / 1.2); lounging = s.rest; const k = rise(sat, 0, .8); a.set(way.x, walkHeight(way.x, way.z), way.z); if (first) root.position.copy(a); else root.position.lerpVectors(start, a, k); root.rotation.set(0, first ? way.angle : swing(turnFrom, way.angle, k), 0); avatar.lounge(sat, s.rest, floorOf);
      } else if (to === 'walk') {
        a.set(way.x, 0, way.z); const off = Math.hypot(a.x - root.position.x, a.z - root.position.z), near = off > 5 || first ? 1 : 1 - Math.exp(-dt * 12); root.position.x += (a.x - root.position.x) * near; root.position.z += (a.z - root.position.z) * near; root.position.y = walkHeight(root.position.x, root.position.z); root.rotation.set(0, swing(root.rotation.y, way.angle, 1 - Math.exp(-dt * 14)), 0);
        const pace = Math.max(way.speed, off > .12 ? off * 4 : 0), moving = pace > .35; if (moving) stride += dt * clamp(pace / SPEED, .35, 1.25); avatar.walk(stride, moving);
        if (act?.as === 'fish') angling(act, dt, scenery);
      } else if (to === 'fish') angling(act, dt, scenery); else if (to === 'cook') cooking(act, dt); else if (to === 'temple') devout(act, dt);
      if (laidBack && t > (laidBack === 'light' ? 1.25 : .95)) { onFire(laidBack); laidBack = null; } swimOff(dt); supper(s.supper, act, dt); pail?.update(dt, time); first = false;
    },
    /** Gone home: everything of theirs with them. */
    remove() {
      vessel(null); attired(null); lota?.removeFromParent(); release(); for (const item of served.splice(0)) stream.remove(item.body); if (pail) for (const body of pail.kept.splice(0)) stream.remove(body); skewers?.remove();
      for (const group of [root, tackle?.own, pail?.root]) if (group) { group.removeFromParent(); group.traverse(o => { o.geometry?.dispose(); if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
    },
  };
}
