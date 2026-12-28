// Supper by the river: the visitor carries the pail to the fire, lights it, puts the catch on bamboo skewers around the
// flames, turns them once and eats. How a fish browns is decided in roast.js by the heat that reaches each of its flanks from the fire of hearth.js.
import * as THREE from 'three';
import { build } from './performance.js';
import { ground } from './landscape.js';
import { hearth, byHearth } from './places.js';
import { walkHeight } from './navigation.js';
import { fist, WRIST } from './tackle.js';
import { PAIL } from './pail.js';
import { VARIETIES } from './angling.js';
import { newRoast, roast, turnOver, advice, verdict } from './roast.js';
import { spring, glide } from './springs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0);
const NEAR = .98, RING = .375, STICK = .54, WAVE = .040;       // metres from knee to fire, fire to skewer; a skewer's length; how far the fish is waved on it
const SLOTS = [48, 25, 71, 2, 94].map(d => d * Math.PI / 180);  // from the kneeling visitor's side of the fire, round towards the camera

export function makeCookout({ scene, avatar, fire, pail, stream, pad, walking, camera, controls, sound = () => {}, begin = () => {}, still = () => false, fish = () => {} }) {
  const button = document.getElementById('fire-toggle'), { say } = pad;
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0030, .0036, STICK, 6), new THREE.MeshStandardMaterial({ color: '#b08d50', roughness: .7 }), SLOTS.length); sticks.name = 'skewers'; sticks.frustumCulled = false; sticks.castShadow = !build.lite; sticks.visible = false; scene.add(sticks);
  const fingers = new THREE.Mesh(fist(-1, .0075), avatar.skin); fingers.visible = false; fingers.castShadow = !build.lite; scene.add(fingers);
  let phase = 'idle', t = 0, seconds = 0, quick = 5, steer = false, spin = 0, eaten = 0, bitten = 0, mine = null, next = null, puff = 0, told = '', asked = false, fed = false, low = false, raining = 0;
  const served = [], warm = { left: 0, right: 0 }, face = V(Math.sin(hearth.yaw), 0, Math.cos(hearth.yaw)), left = V(face.z, 0, -face.x), S = V(), a = V(), b = V(), c = V(), d = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = V(1, 1, 1);
  const eye = { p: V(), v: V(), t: V(), w: V() }, from = V(), turning = { from: 0, off: 0 };
  { const p = byHearth(0, -NEAR); S.set(p.x, ground(p.x, p.z), p.z); } const pot = byHearth(.60, -NEAR + .12);
  const STILL = { kneel: 1, lean: .16, twist: 0, tilt: 0, look: 0, nod: .26, brace: 0, sway: 0, step: 0 }, names = Object.keys(STILL), want = { ...STILL }, now = {}, rate = {}, open = [V(), V()], openWant = [V(), V()];
  const local = (point, into) => avatar.root.worldToLocal(into.copy(point)), world = (x, y, z, into) => avatar.root.localToWorld(into.set(x, y, z)), floor = (x, z) => { world(x, 0, z, c); return ground(c.x, c.z) - avatar.root.position.y; };
  const rest = (over = {}) => Object.assign(want, STILL, over), idle = () => { openWant[0].set(-.17, .50, .34); openWant[1].set(.17, .60, .36); };
  const labels = { fetch: '…', lift: '…', carry: '…', settle: '…', light: '…', skewer: '…', grill: 'Turn', turn: '…', eat: '…', stoke: '…', sit: 'Add wood' };
  function enter(to) { phase = to; t = 0; if (labels[to]) pad.label(labels[to]); if (to !== 'sit') pad.offer(''); if (to !== 'grill') { pad.ring(0); pad.note(''); } pad.mark('cooking', to === 'grill'); }

  // ── Coming and going ──
  function start() {
    begin(); button.textContent = pad.short ? 'Stop' : 'Leave fire'; button.setAttribute('aria-pressed', 'true'); document.body.classList.add('angling'); pad.claim(hand); steer = false; asked = false;
    if (pail.root.visible && Math.hypot(pail.root.position.x - hearth.x, pail.root.position.z - hearth.z) > 2.2) {
      const p = pail.root.position, dx = avatar.root.position.x - p.x, dz = avatar.root.position.z - p.z, far = Math.hypot(dx, dz) || 1;
      if (far < 1.1) return lift(); enter('fetch'); say('First the bucket…'); if (walking.goTo({ x: p.x + dx / far * .62, z: p.z + dz / far * .62 }, lift)) return;
    }
    carry();
  }
  function lift() {
    still0(); enter('lift'); from.copy(avatar.root.position); turning.from = avatar.root.rotation.y; b.subVectors(pail.root.position, avatar.root.position); turning.off = Math.atan2(b.x, b.z) - .9; for (const name of names) now[name] = name === 'kneel' ? 0 : STILL[name]; hang(); say('');
  }
  function carry() {
    enter('carry'); say(pail.root.visible && pail.kept.length ? 'Off to the fire with the catch.' : 'Off to the fire.');
    if (Math.hypot(S.x - avatar.root.position.x, S.z - avatar.root.position.z) < .3) arrive(); else if (!walking.goTo({ x: S.x, z: S.z }, arrive)) cancel('Walk a little closer to the fire first.');
  }
  const still0 = () => { for (const name of names) rate[name] = 0; }, hang = () => { for (const i of [0, 1]) open[i].set(i ? .275 : -.275, .80, .06); };
  function arrive() {
    walking.set(false); from.copy(avatar.root.position); turning.from = avatar.root.rotation.y; turning.off = hearth.yaw; still0(); for (const name of names) now[name] = name === 'kneel' ? 0 : STILL[name]; hang(); if (pail.carried) open[1].copy(avatar.palm);
    enter('settle'); say(''); eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); steer = true;
  }
  /** Up and away. What is on the skewers stays there; the fire burns on for a while. */
  function cancel(message = '') {
    if (phase !== 'idle') {
      if (pail.carried) { world(.42, 0, .10, a); pail.set(a.x, walkHeight(a.x, a.z), a.z, avatar.root.rotation.y); } if (next) plant(next, 1); if (mine) finish(); fingers.visible = false; avatar.grip(false); avatar.walk(0, false);
      if (['fetch', 'carry'].includes(phase) && walking.pending) walking.goTo(null); pad.leave(hand); say(message); button.textContent = 'Fire'; button.setAttribute('aria-pressed', 'false'); document.body.classList.remove('angling');
    } else if (message) say(message);
    phase = 'idle'; next = mine = null; steer = false;
  }

  // ── Fish and skewers ──
  /** Where a skewer stands: `k` 0 in both hands, 1 planted by the fire. */
  function plant(item, k) {
    const angle = SLOTS[item.slot], p = byHearth(Math.sin(angle) * RING, -Math.cos(angle) * RING), inward = a.set(hearth.x - p.x, 0, hearth.z - p.z).normalize(), axis = b.copy(UP).addScaledVector(inward, .30).normalize();
    // The flank that faces the fire is the one that browns.
    const x = c.copy(inward).addScaledVector(axis, -inward.dot(axis)).normalize().applyAxisAngle(axis, item.phi), y = d.crossVectors(axis, x); m.makeBasis(x, y, axis); q.setFromRotationMatrix(m);
    const high = STICK - .06 - .47 * item.body.scale - .012; a.set(p.x, ground(p.x, p.z), p.z).addScaledVector(axis, high); if (k >= 1) { item.body.position.copy(a); item.body.quaternion.copy(q); } else { item.body.position.lerpVectors(item.at, a, k); item.body.position.y += Math.sin(k * Math.PI) * .10; item.body.quaternion.slerpQuaternions(item.held, q, k); }
  }
  function hold(item) { item.body.quaternion.copy(item.held); item.body.position.copy(item.at); }
  function drawSticks() {
    sticks.visible = served.some(item => item.stick); if (!sticks.visible) return;
    for (let i = 0; i < SLOTS.length; i++) { const item = served[i]; if (!item?.stick) { sticks.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; } a.set(0, 0, 1).applyQuaternion(item.body.quaternion); q.setFromUnitVectors(UP, a); a.multiplyScalar(.47 * item.body.scale + .012 - STICK / 2 + (item.push ?? 0)).add(item.body.position); sticks.setMatrixAt(i, m.compose(a, q, one)); }
    sticks.instanceMatrix.needsUpdate = true;
  }
  const waiting = () => served.filter(item => item !== mine), done = item => Math.min(item.roast.left, item.roast.right);
  function finish() { const i = served.indexOf(mine); if (i >= 0) served.splice(i, 1); stream.remove(mine.body); mine = null; fingers.visible = false; avatar.grip(false); }

  // ── The button ──
  const hand = {
    holds: () => false,
    press(down) {
      if (!down) return;
      if (phase === 'sit' && t > .5) stoke();
      else if (phase === 'grill') { if (served.every(item => ['ready', 'late'].includes(advice(item.roast)) && Math.min(item.roast.left, item.roast.right) > .7) || eaten) eat(); else turnAll(); }
    },
    other() { if (phase === 'sit') fish(); else if (phase === 'grill') { const what = pad.root.querySelector('#fish-other').textContent; if (what === 'Turn') turnAll(); else if (what === 'Add wood') stoke(); else eat(); } },
  };
  function turnAll() { enter('turn'); spin = 0; for (const item of served) { item.was = item.phi; turnOver(item.roast); } sound('wood', .4); }
  function eat() { mine = waiting().sort((x, y) => done(y) - done(x))[0]; if (!mine) return; enter('eat'); bitten = 0; mine.start = mine.body.position.clone(); mine.turned = mine.body.quaternion.clone(); say(''); }
  function stoke() { enter('stoke'); fed = false; say(''); }
  const after = () => { if (served.length) { enter('grill'); told = ''; } else { enter('sit'); } };

  const parts = {
    fetch() { if (!walking.pending) cancel(); }, carry() { if (!walking.pending) cancel(); },
    lift(dt) {
      quick = 7; const k = rise(t, 0, .45), off = Math.atan2(Math.sin(turning.off - turning.from), Math.cos(turning.off - turning.from)); avatar.root.rotation.y = turning.from + off * k; avatar.root.position.copy(from);
      if (t < .85) { rest({ kneel: .45, lean: .62, twist: .30, nod: .4, look: .4 }); openWant[0].set(-.24, .62, .22); local(a.copy(pail.root.position).add(b.set(0, PAIL.bar + .07, 0)), openWant[1]); }
      else { if (!pail.carried) { sound('wood', .5); avatar.walk(0, false); avatar.load = true; avatar.walk(0, false); pail.carry(true); } carry(); return; }
    },
    settle(dt) {
      quick = 5.5; const k = rise(t, 0, .5), off = Math.atan2(Math.sin(turning.off - turning.from), Math.cos(turning.off - turning.from)); avatar.root.rotation.y = turning.from + off * k; avatar.root.position.lerpVectors(from, S, k);
      rest({ lean: t < 1 ? .45 : .2, twist: t < 1 ? .25 : 0, look: t < 1 ? .3 : 0 }); idle();
      if (pail.carried) { const y = ground(pot.x, pot.z); a.set(pot.x, y, pot.z); local(b.copy(a).add(c.set(0, PAIL.bar + .07, 0)), openWant[1]); if (t > .75) { pail.set(a.x, y, a.z, hearth.yaw); sound('wood', .6); sound('splash', .12); } }
      if (t > 1.5) fire.level < .35 ? enter('light') : prepare();
    },
    // A match under the kindling; the flames do the rest.
    light() {
      quick = 5; rest({ lean: t < 2.0 ? .66 : .22, nod: t < 2.0 ? .45 : .30, sway: t < .8 ? Math.sin(seconds * 24) * .003 : 0 }); idle(); if (t < 1.9) { openWant[0].set(-.07, .26, .66); openWant[1].set(.10, .30, .60); }
      if (t > .55 && !asked) { asked = true; sound('match'); say('Lighting the fire…'); } if (t > 1.25 && !fire.burning) fire.light(); if (t > 3.0) { asked = false; prepare(); }
    },
    skewer(dt) {
      const item = next, s = item.body.scale; quick = 6; idle();
      if (t < .55) { rest({ lean: .46, twist: .55, look: .35, nod: .5 }); local(pail.root.position, a); openWant[1].set(a.x - .02, PAIL.water + .12 + a.y, a.z); openWant[0].set(a.x - .20, PAIL.rim + .16 + a.y, a.z + .06); return; }
      if (item.body.pool) { pail.take(item.body); item.body.pool = null; item.at0 = item.body.position.clone(); item.held0 = item.body.quaternion.clone(); item.bend0 = item.body.bend; sound('splash', .35); sound('flap', .3); }
      // Between both hands in front of the chest: belly down, head to the left, while the stick goes through.
      const k = rise(t, .55, 1.0); world(.02, .66, .44, a); item.at ??= V(); item.held ??= new THREE.Quaternion(); q.setFromRotationMatrix(m.makeBasis(b.copy(face).negate(), UP, left)); item.at.lerpVectors(item.at0, a, k); item.held.slerpQuaternions(item.held0, q, k); item.body.bend = k < 1 ? lerp(item.bend0, 0, k) || .0001 : -WAVE * rise(t, 1.0, 1.25); item.body.vigour = 1 - k;
      if (t > 1.0) { if (!item.stick) { item.stick = true; sound('bite'); } item.push = -.40 * (1 - rise(t, 1.0, 1.25)); }
      rest({ lean: t < 1.35 ? .20 : .58, twist: t < .9 ? .25 : t < 1.35 ? 0 : -SLOTS[item.slot] * -.35, nod: .5, look: t < 1.35 ? 0 : SLOTS[item.slot] * .3 });
      if (t < 1.35) hold(item); else plant(item, rise(t, 1.35, 1.85)); local(item.body.position, a); b.set(0, 0, 1).applyQuaternion(item.body.quaternion); if (t < 1.9) { openWant[1].set(a.x + .10, a.y - .02, a.z - .10); openWant[0].set(a.x - .13, a.y - .04, a.z - .08); if (t > 1.45) { openWant[0].set(a.x - .06, a.y - .16, a.z - .11); openWant[1].set(a.x + .09, a.y - .12, a.z - .13); } }
      if (t > 1.9 && !item.planted) { item.planted = true; sound('wood', .35); sound('sizzle', .6); plant(item, 1); } if (t > 2.05) { next = null; prepare(); }
    },
    grill(dt) {
      quick = 4; rest({ lean: .18 + .02 * Math.sin(seconds * .7), look: .12 * Math.sin(seconds * .23), nod: .32 }); idle(); const hints = served.map(item => advice(item.roast)), most = Math.max(...served.map(item => item.roast[item.roast.facing])), ready = hints.every(h => h === 'ready' || h === 'late') && served.every(item => done(item) > .7);
      pad.label(eaten ? 'Eat another' : ready ? 'Eat' : 'Turn'); const cold = low = fire.level < (low ? .48 : .34); pad.offer(cold ? 'Add wood' : eaten || ready ? 'Turn' : served.some(item => done(item) > .3) ? 'Eat now' : ''); pad.ring(most / 2, 0); pad.root.style.setProperty('--done', most.toFixed(3)); pad.note(most < .8 ? 'pale' : most < 1.45 ? 'golden' : most < 1.7 ? 'dark!' : 'burnt');
      const news = cold ? 'cold' : hints.includes('late') ? 'late' : ready ? 'ready' : hints.every(h => h === 'turn' || h === 'ready') ? 'turn' : 'wait';
      if (news !== told) { told = news; say(news === 'cold' ? 'The fire is burning low. It needs wood.' : news === 'late' ? 'It is getting too dark! Turn them or take one.' : news === 'ready' ? 'Golden on both sides. Supper is ready!' : news === 'turn' ? 'Golden! Turn them over.' : served.some(item => done(item) > .3 || item.roast.right > .5) ? 'Now the other side…' : raining > .4 ? 'The rain keeps the fire small. This will take a while.' : 'The skin is still pale. Let it sizzle.'); }
    },
    turn(dt) {
      quick = 6; rest({ lean: .56, nod: .4 }); idle(); const n = served.length, i = Math.min(n - 1, Math.floor(t / .30)), item = served[i]; local(item.body.position, a); openWant[0].set(a.x - .03, Math.max(.16, a.y - .22), a.z - .12); if (n > 1) { local(served[Math.min(n - 1, i + 1)].body.position, b); openWant[1].set(b.x + .02, Math.max(.16, b.y - .22), b.z - .12); }
      served.forEach((one, j) => { one.phi = one.was + Math.PI * rise(t, .15 + j * .30, .55 + j * .30); }); if (Math.floor(t / .30) !== Math.floor((t - dt) / .30) && i < n) sound('sizzle', 1); if (t > .75 + n * .30) { for (const one of served) one.phi = one.was + Math.PI; after(); }
    },
    eat(dt) {
      quick = 5.5; const s = mine.body.scale, BITES = 4, first = 1.25, each = 1.15, bite = clamp(Math.floor((t - first) / each) + 1, 0, BITES), since = (t - first) - (bite - 1) * each, close = t < .5 ? 0 : t < first ? rise(t, .5, first) : bite >= BITES && since > .3 ? 1 - rise(since, .4, 1.0) : 1 - .55 * Math.sin(clamp(since / each, 0, 1) * Math.PI) ** 2;
      idle(); openWant[1].set(.16, .50, .36); if (bite > bitten) { bitten = bite; mine.body.bites = bite; sound('bite'); }
      // Held level before the lips, back towards the mouth, the stick in the right hand.
      avatar.mouth(a); const along = c.copy(left).multiplyScalar(.93).addScaledVector(UP, .30).addScaledVector(face, .12).normalize(), back = d.copy(face).multiplyScalar(-.90).addScaledVector(UP, .42), side = b.crossVectors(back, along).normalize(); back.crossVectors(along, side); q.setFromRotationMatrix(m.makeBasis(side, back, along)); mine.near ??= new THREE.Quaternion(); mine.near.copy(q);
      const z = (.150 - .125 * Math.min(BITES - 1, t < first ? 0 : since > .5 ? bite : bite - 1)) * s; b.set(0, .055 * s, z).applyQuaternion(mine.near); a.sub(b).addScaledVector(face, .16 * (1 - close)).addScaledVector(UP, -.17 * (1 - close)); mine.goal ??= mine.start.clone(); mine.goal.lerp(a, 1 - Math.exp(-dt * 11));
      const reach = rise(t, .45, 1.05); if (t < .45) { mine.body.position.copy(mine.start); mine.goal.copy(mine.start); } else { mine.body.position.copy(mine.goal); mine.body.quaternion.slerpQuaternions(mine.turned, mine.near, reach); }
      rest({ lean: t < .45 ? .58 : .10, nod: t < .45 ? .4 : t < first ? .1 : .16 + .05 * Math.sin(seconds * 9) * (since > .15 && since < .95 ? 1 : 0), look: 0 });
      // The fist sits on the bare end of the stick.
      a.set(0, 0, 1).applyQuaternion(mine.body.quaternion); b.copy(mine.body.position).addScaledVector(a, -(STICK - .47 * s - .075)); d.copy(UP).multiplyScalar(-1).addScaledVector(face, -.35); d.addScaledVector(a, -d.dot(a)).normalize(); c.crossVectors(d, a); fingers.quaternion.setFromRotationMatrix(m.makeBasis(c, d, a)); fingers.position.copy(b); local(a.copy(WRIST(-1)).applyQuaternion(fingers.quaternion).add(b), openWant[0]);
      const grip = t > .40; if (grip !== fingers.visible) { fingers.visible = grip; avatar.grip(grip ? [true, false] : false); }
      if (bite >= BITES && since > 1.15) { say(`${VARIETIES[mine.body.species]}, ${verdict(mine.roast)}`.replace(/([^.!])$/, '$1.')); eaten++; finish(); after(); }
    },
    // A log from the pile behind, laid on with the right hand.
    stoke() {
      quick = 6; idle(); const reach = t < .55; rest(reach ? { lean: .30, twist: -.45, look: -.5, nod: .4 } : { lean: t < 1.35 ? .60 : .15, nod: .36 }); if (reach) openWant[0].set(-.42, .34, .10); else if (t < 1.35) openWant[0].set(-.05, .42, .58);
      if (t > .95 && !fed) { fed = true; const cold = !fire.burning; fire.feed(); if (cold) fire.light(); sound('wood', 1); say(cold ? 'A few twigs, and it catches again.' : 'A fresh log. It hisses, then the flames take hold.'); }
      if (t > 1.8) { asked = true; after(); }
    },
    sit() { quick = 4; rest({ lean: .10, look: .16 * Math.sin(seconds * .21), nod: .18 }); idle(); openWant[0].z += .22 * rise(fire.level, .2, .6); openWant[1].z += .20 * rise(fire.level, .2, .6); openWant[0].y += .14; openWant[1].y += .06; if (t > .6 || eaten) pad.offer('Go fishing'); if (!asked) { asked = true; if (!eaten) say(pail.root.visible ? 'The bucket is empty. Warm your hands, or go and catch some supper.' : 'Warm your hands, or go and catch some supper.'); } },
  };
  /** The next fish out of the pail, or on to the grilling. */
  function prepare() {
    if (served.length < SLOTS.length && pail.kept.length && Math.hypot(pail.root.position.x - hearth.x, pail.root.position.z - hearth.z) < 2.2) { const body = pail.kept[0], used = served.map(item => item.slot); next = { body, slot: [0, 1, 2, 3, 4].find(i => !used.includes(i)), phi: 0, roast: newRoast(body.length) }; next.phi = served.length && served[0].roast.facing === 'right' ? Math.PI : 0; if (next.phi) next.roast.facing = 'right'; served.push(next); eaten = 0; enter('skewer'); say(`${VARIETIES[body.species]}, ${body.length} cm. A pinch of salt, and on to the skewer.`); return; }
    if (served.length) { enter('grill'); told = ''; } else enter('sit');
  }

  function frame(dt) {
    seconds += dt; t += dt; parts[phase](dt); if (phase === 'idle' || phase === 'fetch' || phase === 'carry') return;
    for (const name of names) spring(now, rate, name, want[name], quick, dt); for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * (i || phase !== 'eat' ? 8 : 26)));
    avatar.root.updateWorldMatrix(true, false); if (pail.carried) avatar.palm.copy(open[1]); const holding = phase === 'eat' && fingers.visible; avatar.angle(now, open, floor, [!holding, !pail.carried], 0);
  }
  function look(dt) {
    if (!steer || still()) return; const tall = camera.aspect < .8, near = phase === 'eat'; const at = (l, f, y, into) => { const p = byHearth(l, f); return into.set(p.x, S.y + y, p.z); };
    if (near) { at(tall ? .98 : .92, tall ? .10 : .02, tall ? 1.18 : 1.10, a); at(.04, tall ? -.72 : -.66, tall ? .80 : .82, b); } else { at(tall ? 1.95 : 1.66, tall ? .16 : -.02, tall ? 1.42 : 1.10, a); at(.10, tall ? -.36 : -.38, tall ? .55 : .48, b); }
    a.sub(b).multiplyScalar(.60 / Math.tan(camera.fov * Math.PI / 360) * (near ? 1.06 : 1.0)).add(b);                  // a longer lens stands farther back
    glide(eye.p, eye.v, a, 1.9, dt); glide(eye.t, eye.w, b, 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  controls.addEventListener('start', () => { steer = false; });
  button.addEventListener('click', () => { if (!avatar.root.visible) return; if (phase === 'idle') start(); else cancel('The fire burns on for a while.'); });

  return {
    get active() { return phase !== 'idle'; }, get busy() { return !['idle', 'sit'].includes(phase); }, get phase() { return phase; }, get state() { return { phase, t, served, mine, eaten, now, S }; }, start, cancel, press: on => hand.press(on), other: () => hand.other(),
    update(dt, rain = 0) {
      if (!dt) return; raining = rain; if (phase !== 'idle') { frame(dt); look(dt); fire.tend(); }
      // The fire goes on cooking while nobody looks.
      const share = (eaten || phase === 'eat' ? .10 : 1) * (phase === 'turn' ? .6 : 1); puff -= dt;
      for (const item of served) {
        if (item === next && !item.planted || item === mine) continue; plant(item, 1); a.set(1, 0, 0).applyQuaternion(item.body.quaternion); const p = item.body.position;
        warm.left = fire.heatOn(p, a.x, a.y, a.z) * share; warm.right = fire.heatOn(p, -a.x, -a.y, -a.z) * share; roast(item.roast, dt, warm);
        if (puff < 0 && item.roast.steam > .1 && Math.random() < .5) fire.wisp(p.x, p.y + .06, p.z, .16 + .30 * item.roast.steam, item.roast[item.roast.facing] > 1.45 ? .35 : .95);
      } if (puff < 0) { puff = .22; if (served.some(item => item.roast.steam > .15) && Math.random() < .28) { const far = camera.position.distanceTo(a.set(hearth.x, S.y + .4, hearth.z)); sound('sizzle', 1 / (1 + (far / 5) ** 2)); } }
      for (const item of served) { item.body.left = item.roast.right; item.body.right = item.roast.left; if (item.stick) item.body.vigour = 0; }
      drawSticks();
    },
  };
}
