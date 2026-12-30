// Out on the river. The boatman waits at the pier. For one fish, whichever it is, they take the visitor round the river: up under
// the bridge to the pool below the weir and down again past the pier, by themselves or wherever the visitor points. Anywhere on the
// way she can lie still, and then fishing.js goes on as on the bank, with the boat in its place. The way she takes is in course.js.
import * as THREE from 'three';
import { fare, isKoi, VARIETIES } from './angling.js';
import { PIER, bridge } from './navigation.js';
import { riverX, riverWidth, waterAt } from './landscape.js';
import { calmWater } from './village/puja.js';
import { DECK, PLACES, SEAT } from './boat.js';
import { MOOR, POST, OFF, STAND, RANGE, afloat, pole, heading, round, settle, anchorage, underBridge, wrap } from './course.js';
import { PAIL } from './pail.js';
import { spring, glide } from './springs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0), EAST = Math.PI / 2;
const NAMES = ['kneel', 'lean', 'twist', 'tilt', 'look', 'nod', 'brace', 'sway'], UPRIGHT = { kneel: 0, lean: .04, twist: 0, tilt: 0, look: 0, nod: .10, brace: 0, sway: 0 }, BENT = { kneel: .45, lean: 1.12, nod: .10 };
/** Where the tub stands on the pier, and where one stands to put it there. */
const TUB = { x: 7.0, z: STAND.z - .20, yaw: EAST }, BY = { x: TUB.x - PAIL.before, z: TUB.z, face: EAST };
/** Places in the boat: before the tub, before the seat, on the seat. */
const FORE = { x: PLACES.tub.x, z: PLACES.tub.z - PAIL.before, face: 0, in: true }, UPON = { x: 0, z: PLACES.thwart + .36, face: 0, in: true }, SITS = { x: 0, z: PLACES.thwart, face: 0, in: true };
const RIDING = new Set(['off', 'ride', 'home']), PACE = 1.55;

/** `ready()` is whether the visitor is up and free; `others()` where friends lie with their boats; `still()` while somebody else holds the camera. */
export function makeFerry({ world, boat, avatar, walking, camera, controls, input, pad, pail, stream, river, fishing, stones = [], sound = () => {}, begin = () => {}, ready = () => true, still = () => false, calm = () => false, others = () => [], advice = () => '', before = () => {}, after = () => {} }) {
  const button = document.getElementById('boat-toggle'), a = V(), b = V(), c = V(), q = new THREE.Quaternion(), eye = { p: V(), v: V(), t: V(), w: V() }, was = V(), at = V(), face = { from: 0, now: 0 }, ring = V(POST.x, PIER + .17, POST.z);
  let phase = '', going = false, s = afloat(), goal = null, tour = true, spot = null, stowed = false, seated = 0, stepped = 0, lens = 0, own = 0, greeted = false, fish = null, holder = null, storm = false, asked = 0;
  const now = { ...UPRIGHT, step: 0, both: 0 }, want = { ...UPRIGHT }, rate = {}, open = [V(), V()], openWant = [V(), V()], held = { from: V(), turned: new THREE.Quaternion() };
  const hang = into => { for (const i of [0, 1]) into[i].set(i ? .275 : -.275, .80, .06); }, local = (point, into) => avatar.root.worldToLocal(into.copy(point)), flat = () => 0, rocks = () => { const more = others(); return more.length ? [...stones, ...more] : stones; };
  const say = text => pad.say(text), lines = { told: new Set() }, once = (key, text) => { if (lines.told.has(key)) return; lines.told.add(key); say(text); };

  // ── The body ──
  let here = { ...STAND, face: 0, in: false };
  /** Where a place is in the valley just now, and which way one looks there. */
  function find(place, into) { if (place.in) boat.at(place.x, place.z, into); else into.set(place.x, PIER, place.z); return place.face + (place.in ? boat.root.rotation.y : 0); }
  function put(place) { here = { ...place }; avatar.root.rotation.set(0, find(here, avatar.root.position), 0); }
  const rest = (over = {}) => Object.assign(want, UPRIGHT, over);
  function ease(dt, quick = 7, palms = [true, true]) {
    for (const name of NAMES) spring(now, rate, name, want[name], quick, dt); for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * 10)); avatar.root.updateWorldMatrix(true, false);
    const short = avatar.angle(now, open, flat, palms, 0); if (pail.carried) for (const i of [0, 1]) avatar.palms[i].copy(open[i]).add(short[i]);
  }
  function upright() { for (const name of NAMES) { now[name] = UPRIGHT[name]; rate[name] = 0; } if (pail.carried) for (const i of [0, 1]) open[i].copy(avatar.palms[i]); else hang(open); hang(openWant); }

  // ── One movement after the other ──
  // Each is [seconds, frame(k from 0 to 1, dt), begin()], or a list of such; `then` follows when all are done.
  let script = [], since = 0, fresh = true, then = null;
  function act(steps, next = null) { script = steps.flatMap(one => typeof one[0] === 'number' ? [one] : one); since = 0; fresh = true; then = next; }
  function play(dt) {
    while (script.length) {
      const list = script, [long, frame, start] = list[0]; if (fresh) { fresh = false; start?.(); if (script !== list) continue; } since += dt; frame?.(clamp(since / long, 0, 1), dt); if (script !== list || since < long) return;
      list.shift(); dt = 0; since = 0; fresh = true; if (!list.length) { const next = then; then = null; next?.(); }
    }
  }
  /** A few steps, on the pier, in the boat, or over the side from one to the other. */
  function go(long, to) {
    let from, turn; return [long, (k, dt) => { const e = rise(k, 0, 1), over = !!from.in !== !!to.in, f0 = find(from, a), f1 = find(to, b); turn ??= wrap(f1 - f0); was.copy(avatar.root.position); avatar.root.position.lerpVectors(a, b, e); if (over) avatar.root.position.y = lerp(a.y, b.y, rise(k, .25, .75)) + .12 * Math.sin(Math.PI * k);
      const far = Math.hypot(avatar.root.position.x - was.x, avatar.root.position.z - was.z); avatar.root.rotation.set(0, f0 + turn * rise(k, 0, over ? .8 : .6), 0); stepped += Math.min(.1, far) * .62; const pace = clamp(Math.hypot(b.x - a.x, b.z - a.z) / long * .62, 0, .7) * Math.sin(Math.PI * clamp(k, .02, .98)); avatar.walk(stepped, pace, 0); if (k >= 1) here = { ...to }; }, () => { from = { ...here }; }];
  }
  /** Down with the tub at `to`, or up with it from there. */
  const grasp = to => { const yaw = to.yaw + (to.in ? boat.root.rotation.y : 0); if (to.in) boat.at(to.x, to.z, c); else c.set(to.x, PIER, to.z); pail.grips([a, b], c, yaw); local(a, openWant[0]); local(b, openWant[1]); };
  const stand = () => { avatar.root.rotation.set(0, find(here, avatar.root.position), 0); };
  const lift = from => [[.70, (_, dt) => { stand(); rest(BENT); grasp(from); ease(dt); }, upright], [.60, (_, dt) => { stand(); rest({ lean: -.05 }); for (const i of [0, 1]) openWant[i].set(i ? .416 : -.416, 1.07, .38); ease(dt, 7, [false, false]); }, () => { stowed = false; pail.carry(true); sound('wood', .5); sound('splash', .1); }]];
  const drop = to => [[.70, (_, dt) => { stand(); rest(BENT); grasp(to); ease(dt, 7, [false, false]); }, upright], [.50, (_, dt) => { stand(); rest(); hang(openWant); ease(dt); }, () => { const yaw = to.yaw + (to.in ? boat.root.rotation.y : 0); pail.set(c.x, c.y, c.z, yaw); stowed = !!to.in; sound('wood', .6); sound('splash', .12); }]];
  const STOWED = { ...PLACES.tub, yaw: 0, in: true };
  const seat = (long, down) => [long, k => { const e = down ? k : 1 - k; seated = e; here = { ...UPON, z: lerp(UPON.z, SITS.z, rise(e, .1, 1)) }; stand(); avatar.lounge(e, { high: SEAT, style: 0 }, flat); }];

  // ── On the pier ──
  const words = () => {
    const riding = phase === 'ride', back = phase === 'home'; pad.label(phase === 'ask' ? 'Give a fish' : riding || back ? 'Fish here' : '…'); pad.offer(phase === 'ask' ? 'Not now' : riding ? 'Back to the pier' : back ? 'Ashore at once' : '');
    button.textContent = !phase ? 'Boat' : 'Go ashore'; button.setAttribute('aria-pressed', String(!!phase)); document.body.classList.toggle('boating', !!phase); document.body.classList.toggle('angling', ['ask', 'pay', 'board', 'ashore'].includes(phase) || phase === 'fish');
  };
  const owner = { press(down) { if (!down) return; if (phase === 'ask') pay(); else fishHere(); }, holds: () => false, other() { if (phase === 'ask') decline(); else if (phase === 'ride') homeward(); else if (phase === 'home') land(); } };

  /** Down to the pier, tub in hand, to ask the boatman. */
  function ask() {
    if (phase || going) return; const w = world.climate; if (crowded()) { say('Another boat lies at the pier. One moment.'); return; }
    if (!calmWater(world)) { say(w.storm >= .4 ? 'No boat goes out with lightning about.' : (w.high ?? 0) >= .3 ? 'The river is too high for the boat today.' : w.snowfall >= .1 ? 'The boat stays at the pier while it snows.' : 'The boatman waits for the rain to pass.'); return; }
    if (!pail.kept.length) { boat.boatman.act('shake', 1.4); say('The boatman takes people round the river for one fish, any fish. Catch one first: rods are waiting on the bank.'); return; }
    if (!walking.enabled) begin(); const p = avatar.root.position; if (Math.hypot(pail.root.position.x - TUB.x, pail.root.position.z - TUB.z) > 1.6 && !pail.carried) { avatar.load = true; avatar.walk(0, false); pail.carry(true); }
    const to = pail.carried ? BY : STAND; if (Math.hypot(p.x - to.x, p.z - to.z) < .25) { arrive(); return; }
    if (walking.goTo({ x: to.x, z: to.z }, arrive)) { going = true; say('Off to the pier, with a fish for the boatman.'); } else { set0(); say('Come down to the pier first.'); }
  }
  /** The tub is put down wherever they are. */
  function set0() { if (!pail.carried) return; const r = avatar.root; r.localToWorld(a.set(0, 0, PAIL.before)); pail.set(a.x, r.position.y, a.z, r.rotation.y); }
  const toBoatman = () => { const p = boat.boatman.root.getWorldPosition(a); return Math.atan2(p.x - STAND.x, p.z - STAND.z); };
  function arrive() {
    going = false; if (!ready() || crowded()) { set0(); return; } if (gone) moored(); before(); walking.set(false); input.onFoot = false; phase = 'ask'; storm = false; lines.told.clear(); s = afloat(); here = { x: avatar.root.position.x, z: avatar.root.position.z, face: avatar.root.rotation.y, in: false }; stowed = false; seated = 0; pad.claim(owner); words(); pad.label('…'); pad.offer(''); free0(); boat.crew({ sit: false, face: facing() });
    asked = 0; act([...pail.carried ? [go(.5, { ...BY, in: false }), drop({ ...TUB, in: false })] : [], go(.6, { ...STAND, face: toBoatman(), in: false })], () => { asked = 1; words(); boat.boatman.act('talk', 2.2); say('“One fish, and I take you round the river. You may fish from the boat as well.”'); });
  }
  /** Which way the boatman turns to look at the visitor, seen from the boat. */
  function facing() { const p = boat.boatman.root.getWorldPosition(a); return wrap(Math.atan2(avatar.root.position.x - p.x, avatar.root.position.z - p.z) - boat.root.rotation.y); }
  function decline() { boat.boatman.act('nod', 1.2); finish('Another time, then.'); }

  // ── One fish ──
  const across = new THREE.Quaternion(), lie = (body, yaw) => body.quaternion.slerp(across.setFromAxisAngle(UP, yaw + EAST), .2), under = (body, into, low = 0) => { local(body.position, c); for (const i of [0, 1]) into[i].set(c.x + (i ? 1 : -1) * Math.max(.07, .19 * body.scale), c.y - .105 * body.scale - .035 + low, c.z - .125); };
  function pay() {
    if (phase !== 'ask' || !asked) return; fish = fare(pail.kept); if (!fish) return; phase = 'pay'; words(); say(''); const body = fish, creel = body.length < 36, face0 = toBoatman(), toTub = Math.atan2(TUB.x - STAND.x, TUB.z - STAND.z), chest = () => { avatar.root.updateWorldMatrix(true, false); return avatar.root.localToWorld(b.set(0, 1.12, .40)); }, between = () => { boat.boatman.root.getWorldPosition(a); return b.set(lerp(STAND.x, a.x, .5), PIER + .92, lerp(STAND.z, a.z, .5)); }, wide = Math.max(.07, .19 * body.scale);
    act([go(.35, { ...STAND, face: toTub, in: false }),
      [.70, (_, dt) => { stand(); rest({ kneel: .30, lean: .95, nod: .35 }); under(body, openWant, .10); ease(dt); }, () => { upright(); boat.crew({ face: facing() }); }],
      // Out of the water, and up before the chest.
      [.80, (k, dt) => { stand(); rest({ lean: .06, nod: .35 }); body.position.lerpVectors(held.from, chest(), rise(k, 0, 1)); lie(body, avatar.root.rotation.y); under(body, openWant); ease(dt, 6); for (const i of [0, 1]) open[i].copy(openWant[i]); }, () => { pail.take(body); body.pool = null; body.bend = 0; body.vigour = 1.2; held.from.copy(body.position); sound('splash', .35); sound('flap', .3); }],
      [.50, (k, dt) => { here.face = toTub + wrap(face0 - toTub) * rise(k, 0, 1); stand(); rest({ nod: .30 }); body.position.copy(chest()); lie(body, avatar.root.rotation.y); under(body, openWant); ease(dt); for (const i of [0, 1]) open[i].copy(openWant[i]); boat.reach(rise(k, .2, 1), between(), wide); }],
      [.75, (k, dt) => { stand(); rest({ lean: .20, nod: .30 }); body.position.lerpVectors(held.from, between(), rise(k, 0, .9)); under(body, openWant); ease(dt); for (const i of [0, 1]) open[i].copy(openWant[i]); boat.reach(1, body.position, wide); }, () => { held.from.copy(body.position); }],
      // Theirs now: a fish of a decent size goes into the creel, a big one into the keepnet over the side, and a koi back into the river.
      [.70, (k, dt) => { stand(); rest(); hang(openWant); ease(dt, 6); boat.at(.30, -1.50, c, .95); body.position.lerpVectors(held.from, c, rise(k, 0, 1)); lie(body, boat.root.rotation.y); boat.reach(1, body.position, wide); if (k > .3) boat.crew({ face: creel ? .75 : -EAST * .8 }); }, () => { held.from.copy(body.position); holder = 'boatman'; boat.boatman.act('nod', 1.4); say(isKoi(body.species) ? '“A koi! That one brings more luck in the river than in my basket.”' : `“${VARIETIES[body.species]}, ${body.length} centimetres. That will do.”`); }],
      [.80, (k, dt) => { stand(); rest(); ease(dt, 6); if (creel) boat.at(.30, -1.36, c, DECK + .10); else boat.at(-1.05, -1.45, c, -.45); body.position.lerpVectors(held.from, c, rise(k, 0, 1)); boat.bend(rise(k, 0, .7)); boat.reach(1 - rise(k, .55, 1), body.position, wide); }, () => { held.from.copy(body.position); }],
      [.25, (_, dt) => { stand(); rest(); ease(dt, 6); boat.bend(0); }, () => { stream.remove(body); fish = holder = null; boat.reach(0); if (creel) sound('flap', .3); else { boat.at(-1.05, -1.45, c, 0); river.stir(c.x, c.z, .9); sound('splash', .5); } }]], board);
  }
  function board() {
    phase = 'board'; words(); say('“Step in, and mind the edge.”'); boat.crew({ face: 0 });
    act([go(.45, { ...BY, in: false }), lift({ ...TUB, in: false }), go(1.7, FORE), drop(STOWED), go(.7, UPON), seat(1.0, true)], () => { phase = 'off'; boat.tie(null); input.onFoot = true; controls.maxDistance = 16; words(); tour = true; goal = null; boat.crew({ poling: true }); lens = 0; say(input.device === 'touch' ? 'Sit back, or use the joystick to say where to go.' : input.device === 'gamepad' ? 'Sit back, or steer with the left stick.' : 'Sit back, or steer with W, A, S and D.'); });
  }

  // ── On the river ──
  /** She lies still where the lines fly free, and the visitor gets up to fish. */
  function fishHere() {
    if (phase !== 'ride' && phase !== 'home' || script.length) return; spot = anchorage(s, rocks()); if (!spot) { say('Not here. A little farther on there is more room.'); return; } phase = 'anchor'; words(); goal = null; const hint = advice(spot.x, spot.z); say(['“Here is a good place.”', hint].filter(Boolean).join(' '));
  }
  function cast() {
    boat.crew({ poling: false, sit: true }); act([seat(.9, false)], () => {
      const y = boat.root.rotation.y, out = V(-Math.cos(y), 0, Math.sin(y)), stand0 = boat.at(PLACES.angler.x, PLACES.angler.z, V()), tub = boat.at(PLACES.tub.x, PLACES.tub.z, V()); phase = 'fish'; words(); pad.leave(owner); fishing.start(null, { ...boat.berth, stand: stand0, out, views: [1], tub: { x: tub.x, y: tub.y, z: tub.z, yaw: y }, words: 'Row on', leave: () => fishing.cancel() });
    });
  }
  /** The rods are away again, and they sit down. */
  function rowOn() {
    phase = 'ride'; tour = true; here = { ...PLACES.angler, face: -EAST, in: true }; stowed = true; walking.set(false); input.onFoot = true; controls.maxDistance = 16; pad.claim(owner); words(); lens = 0; free0(); boat.crew({ poling: true, sit: false }); act([go(.7, UPON), seat(.9, true)]); if (storm) homeward();
  }
  function homeward() { if (phase !== 'ride') return; phase = 'home'; goal = null; words(); if (!storm) say('Back to the pier.'); }
  function dock() {
    phase = 'ashore'; words(); boat.tie(ring); boat.crew({ poling: false, sit: false }); lens = 0;
    input.onFoot = false; free0(); act([seat(.9, false), go(.7, FORE), lift(STOWED), go(1.8, { ...BY, in: false }), drop({ ...TUB, in: false })], () => { boat.boatman.act('wave', 1.6); finish(storm ? 'Safe on land. The boatman ties her up well.' : 'Back on the pier. The boatman lifts a hand.'); });
  }
  /** Straight back onto the pier, without the way there. */
  function land(message = 'Back on the pier.') { quit(); finish0(); say(message); }
  function finish0() { walking.set(true); }
  function finish(message) { const p = avatar.root.position, y = avatar.root.rotation.y; phase = ''; script = []; then = null; pad.leave(owner); words(); controls.enabled = true; p.y = PIER; avatar.root.rotation.set(0, y, 0); finish0(); after(); boat.crew({ poling: false, sit: true }); say(message); }
  /** Something else has begun. The visitor stands on the pier, the tub beside them, and the boat lies where she belongs. */
  function quit() {
    going = false; if (!phase) return; const out = phase !== 'ask'; if (fishing.active) fishing.cancel(); script = []; then = null; if (fish) { if (holder) stream.remove(fish); else pail.put(fish); fish = holder = null; } boat.reach(0); boat.bend(0); phase = ''; pad.leave(owner); words(); controls.enabled = true; controls.maxDistance = 85; input.onFoot = walking.enabled; s = afloat(); boat.lie(s.x, s.z, s.yaw); boat.tie(ring); boat.crew({ poling: false, sit: true, face: 0 });
    if (pail.carried || stowed || out && pail.root.visible) pail.set(TUB.x, PIER, TUB.z, TUB.yaw); stowed = false; if (out) { avatar.root.position.set(BY.x, PIER, BY.z); avatar.root.rotation.set(0, BY.face, 0); } avatar.walk(0, false); after();
  }

  // ── How she is steered ──
  const forward = V(), right = V(), push = { x: 0, z: 0 };
  function sail(dt) {
    const move = input.move, near = rocks(), steered = move.far > .05 && !still(); push.x = push.z = 0;
    if (phase === 'off') { if (settle(s, OFF, dt)) { phase = 'ride'; words(); } }
    else if (phase === 'anchor') { if (settle(s, spot, dt)) { spot = null; phase = 'cast'; cast(); } }
    else if (phase === 'dock') { if (goal ? settle(s, OFF, dt) : settle(s, MOOR, dt, .85)) { if (goal) goal = null; else dock(); } }
    else if (phase === 'ride' || phase === 'home') {
      if (steered) { if (phase === 'home') { phase = 'ride'; words(); } tour = false; goal = null; camera.getWorldDirection(forward); forward.y = 0; forward.normalize(); right.crossVectors(forward, UP); push.x = forward.x * move.y + right.x * move.x; push.z = forward.z * move.y + right.z * move.x; }
      else if (still()) { /* The boatman holds her while somebody takes a picture. */ }
      else if (phase === 'home') { if (Math.abs(s.z - OFF.z) < 3.2) { phase = 'dock'; goal = OFF; words(); } else Object.assign(push, heading(s, OFF.z, near)); }
      else if (goal) { const dx = goal.x - s.x, dz = goal.z - s.z, d = Math.hypot(dx, dz); if (d < .9) goal = null; else if (Math.abs(dz) > 4) Object.assign(push, heading(s, goal.z, near)); else { push.x = dx / d * Math.min(1, d * .6); push.z = dz / d * Math.min(1, d * .6); } }
      else if (tour) Object.assign(push, round(s, near));
      if (phase !== 'dock') pole(s, push, dt, near, steered ? 2.1 : PACE);
    }
    const busy = phase !== 'cast' && phase !== 'fish' && (Math.abs(s.v) > .22 || Math.abs(s.spin) > .10 || push.x || push.z || ['off', 'anchor', 'dock'].includes(phase)); if (RIDING.has(phase) || phase === 'anchor' || phase === 'dock') boat.crew({ poling: busy, sit: false });
  }
  function sights() {
    if (phase !== 'ride' || !tour) return; if (underBridge(s.z) > .25) once('bridge', '“Mind your head.”'); else if (s.z < RANGE.from + 6) once('weir', '“That is as far as she goes. Hear the weir?”'); else if (Math.abs(s.z + 27) < 3 && s.way < 0) once('ghat', 'The steps of the temple come down to the water.'); else if (s.z > RANGE.to - 6) once('end', '“Here the river leaves the valley, and we turn.”');
  }

  // ── More boats than one ──
  // Friends have a boatman of their own, but there is one place at the pier. While somebody else lies there she is not to be seen,
  // and when they have cast off she comes up from the end of the valley and ties up again.
  let gone = '', nearest = 99;
  const crowded = () => others().some(o => Math.hypot(o.x - MOOR.x, o.z - MOOR.z) < 3.4);
  function moored() { gone = ''; s = afloat(); boat.show(true); boat.tie(ring); boat.crew({ poling: false, sit: true, face: 0 }); }
  function giveWay(dt) {
    const last = nearest, near = rocks(); nearest = others().reduce((d, o) => Math.min(d, Math.hypot(o.x - MOOR.x, o.z - MOOR.z)), 99);
    if (!gone) { if (nearest < 3.4) { gone = 'out'; boat.show(false); } return; }
    // Where a friend got out a moment ago, she lies again at once.
    if (last < 3.4 && nearest > 6) return moored();
    if (gone === 'out') { const z = RANGE.to; if (nearest < 9 || others().some(o => o.z > z - 7)) return; gone = 'up'; s = afloat({ x: riverX(z), z, yaw: Math.PI }); boat.show(true); boat.tie(null); boat.crew({ poling: true, sit: false, face: 0 }); }
    else if (gone === 'up') { const wait = nearest < 9 && s.z < OFF.z + 8; if (Math.abs(s.z - OFF.z) > 3.2) pole(s, wait ? { x: 0, z: 0 } : heading(s, OFF.z, near), dt, near, PACE); else gone = 'turn'; boat.crew({ poling: !wait }); }
    else if (nearest < 5) { gone = 'out'; boat.show(false); }
    else if (gone === 'turn') { if (settle(s, OFF, dt)) gone = 'in'; }
    else if (settle(s, MOOR, dt, .85)) moored();
  }

  // ── The camera ──
  let guided = true, dip = 0; function free0() { eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); guided = true; own = 0; }
  controls.addEventListener('start', () => { if (phase && phase !== 'fish') { own = 3.5; if (RIDING.has(phase) || phase === 'anchor' || phase === 'dock') guided = false; } });
  /** Behind the boat and a little to the left of her, so that the boatman does not hide the passenger; between the posts of the bridge straight behind. */
  function behind(into, aim) { const y = boat.root.rotation.y, by = y - .44 * (1 - low(boat.root.position.z)), tall = camera.aspect < .8, far = tall ? 7.2 : 5.8; aim.copy(boat.root.position); aim.x += Math.sin(y) * .5; aim.z += Math.cos(y) * .5; aim.y += 1.05; into.set(aim.x - Math.sin(by) * far, aim.y + (tall ? 2.2 : 1.7), aim.z - Math.cos(by) * far); }
  const low = z => 1 - rise(Math.abs(z - bridge.z), bridge.halfWidth + .7, bridge.halfWidth + 4.6);
  function look(dt) {
    if (still() || phase === 'fish') return; const tall = camera.aspect < .8, riding = RIDING.has(phase) || phase === 'anchor' || phase === 'dock' || phase === 'cast'; camera.position.y += dip; dip = 0; controls.enabled = riding; lens += dt; own = Math.max(0, own - dt);
    if (riding && !guided) {
      // The visitor looks where they like; the camera goes along with the boat, and after a while it comes back behind her.
      a.copy(boat.root.position); a.y = waterAt(a.z); b.subVectors(a, at); if (b.lengthSq() < 4) { camera.position.add(b); controls.target.add(b); } behind(a, c); controls.target.lerp(c, 1 - Math.exp(-dt * 2.4));
      const arm = b.subVectors(camera.position, controls.target), turn = wrap(Math.atan2(a.x - c.x, a.z - c.z) - Math.atan2(arm.x, arm.z)); if (!own && Math.abs(s.v) > .3 && (Math.abs(turn) < 2.2 || !input.move.far)) { arm.applyAxisAngle(UP, turn * (1 - Math.exp(-dt * (input.move.far ? .55 : .9)))); camera.position.copy(controls.target).add(arm); }
    } else {
      if (riding) { behind(a, b); if (lens > 3.6 || camera.position.distanceTo(a) < .3 && lens > 1) guided = false; }
      // At last a little closer to the visitor, still from over the water: the boatman stands on the other side.
      else if (phase === 'ashore' && script.length <= 2) { b.set(BY.x, PIER + 1.1, BY.z); a.set(b.x + 3.0, b.y + 1.9, b.z + 4.7); }
      else sideView(a, b, tall);
      glide(eye.p, eye.v, a, calm() ? 30 : riding ? 1.5 : 1.7, dt); glide(eye.t, eye.w, b, calm() ? 30 : 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t);
    }
    // Under the bridge everybody ducks, the camera as well.
    if (riding) { const duck = low(camera.position.z) * (Math.abs(camera.position.x - riverX(camera.position.z)) < riverWidth(camera.position.z) + 2 ? 1 : 0), top = waterAt(bridge.z) + 1.62; if (duck > 0 && camera.position.y > top) { dip = (camera.position.y - top) * duck; camera.position.y -= dip; } }
    camera.lookAt(controls.target); at.copy(boat.root.position); at.y = waterAt(at.z);
  }
  /** From over the water, with both of them in the picture. */
  function sideView(into, aim, tall) { aim.set(6.55, 1.15, 40.45); into.set(tall ? 10.9 : 9.7, tall ? 2.9 : 2.25, tall ? 46.6 : 44.6); }

  // ── Keys and buttons ──
  button.addEventListener('click', () => { if (!avatar.root.visible) return; if (!phase) ask(); else if (phase === 'ask') decline(); else if (phase === 'fish') { fishing.cancel(); storm = false; rowOn(); homeward(); } else if (phase === 'ride') homeward(); else if (phase === 'home' || phase === 'dock') land(); });
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), level = new THREE.Plane(UP, 0);
  for (const name of ['cancel', 'tap', 'jump']) input.when(name, down => {
    if (!phase) return false; if (name === 'cancel') { if (phase === 'ask') decline(); else if (phase === 'fish') fishing.cancel(); else if (phase === 'ride') homeward(); else if (phase === 'home') land(); }
    // A tap on the water sends her there.
    else if (name === 'tap' && phase === 'fish') return false; else if (name === 'tap' && (phase === 'ride' || phase === 'home') && down.ms < 500) { mouse.set(down.x / innerWidth * 2 - 1, 1 - down.y / innerHeight * 2); ray.setFromCamera(mouse, camera); level.constant = -waterAt(s.z); if (ray.ray.intersectPlane(level, a) && Math.abs(a.x - riverX(a.z)) < riverWidth(a.z) + .5) { if (phase === 'home') { phase = 'ride'; words(); } goal = { x: a.x, z: clamp(a.z, RANGE.from, RANGE.to) }; tour = false; } }
    return true;
  }, 12);

  boat.show(true); boat.lie(s.x, s.z, s.yaw); boat.crew({ poling: false, sit: true }); boat.tie(ring); words();
  return {
    boat, ask, quit, land, get on() { return !!phase; }, get phase() { return phase; }, get going() { return going; }, get course() { return s; }, get tour() { return tour; },
    /** Fishing has been chosen while they are out: she lies still first. False on land. */
    fish() { if (!phase) return false; fishHere(); return true; },
    here: p => !phase && !going && Math.hypot(p.x - STAND.x, p.z - STAND.z) < 2.6 && p.z < STAND.z + .4 ? { far: Math.hypot(p.x - STAND.x, p.z - STAND.z) - .8, words: 'Take the boat', act: ask } : null,
    /** For friends (company/wire.js): where she lies, and how the passenger sits. */
    tell: () => phase && (stowed || here.in) ? { at: [s.x, s.z], yaw: s.yaw, poling: ['off', 'ride', 'home', 'anchor', 'dock'].includes(phase) && (Math.abs(s.v) > .2 || Math.abs(s.spin) > .1) } : null, rest: () => phase && phase !== 'fish' && seated > .5 ? { high: SEAT, hang: false, style: 0 } : null,
    /** `picture` is false while somebody else holds the camera. */
    update(dt, time, picture = true) {
      if (going && !walking.pending) { going = false; set0(); } const p = avatar.root.position;
      if (!phase) {
        // Tied up. Whoever comes near is looked at, and greeted once in a while.
        giveWay(dt); if (gone === 'out' || camera.position.distanceTo(boat.root.position) > 70) return; boat.lie(s.x, s.z, s.yaw, s.v); const near = avatar.root.visible ? Math.hypot(p.x - boat.root.position.x, p.z - boat.root.position.z) : 99; boat.boatman.attend(near < 8 ? a.copy(p).setY(p.y + 1.7) : null); if (near < 4.6 && !greeted) { greeted = true; boat.boatman.act('wave', 1.8); } else if (near > 14) greeted = false; boat.update(dt, time); return;
      }
      if (['off', 'ride', 'home', 'anchor', 'dock'].includes(phase)) sail(dt); boat.lie(s.x, s.z, s.yaw, s.v); boat.boatman.attend(['ask', 'pay', 'board', 'ashore'].includes(phase) ? a.copy(p).setY(p.y + 1.7) : null); boat.update(dt, time);
      if (stowed) { boat.at(PLACES.tub.x, PLACES.tub.z, pail.root.position); pail.root.rotation.set(0, boat.root.rotation.y, 0); }
      if (!storm && ['ride', 'fish', 'anchor'].includes(phase) && !calmWater(world)) { storm = true; if (phase === 'fish') { fishing.cancel(); rowOn(); } else { phase = 'ride'; homeward(); } say('“The weather is turning. We go back.”'); }
      if (phase === 'fish') { if (!fishing.active) rowOn(); else return; }
      if (script.length) play(dt); else if (phase === 'ask') { if (input.move.far > .3) { decline(); return; } stand(); rest(); hang(openWant); ease(dt, 6); } else if (seated > .5) { stand(); avatar.lounge(1, { high: SEAT, style: 0 }, flat); }
      sights(); if (phase && picture) look(dt);
    },
  };
}
