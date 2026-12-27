// An afternoon at the river: the visitor walks to the bank, takes the rod from its rest, casts, waits for a koi, plays it,
// lifts it out with both hands and lets it go. The rules of the catch are in angling.js, everything held or thrown in tackle.js.
import * as THREE from 'three';
import { ground, riverX, riverWidth } from './landscape.js';
import { bridge, canWalk, clearWalk, walkingPath } from './navigation.js';
import { postRows, bareRow, lanternRows, secondTree } from './places.js';
import { makeTackle, WATER } from './tackle.js';
import { VARIETIES, weigh, visit, fishingPhase, hooks, newFight, fight, NIBBLE } from './angling.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0);
const edge = (x, z) => Math.abs(x - riverX(z)) - riverWidth(z);
/** Bank or river bed, whichever a boot finds there. */
const footing = (x, z) => { const s = Math.abs(x - riverX(z)) / riverWidth(z); return s < 1 ? .22 - 1.18 * (1 - s ** 2.6) : ground(x, z); };
const surface = (x, z) => edge(x, z) < 0 ? WATER + .004 : ground(x, z) + .03;
const STAND = .80, STRIDE = .40, LINE = .85;                   // metres from the water; a step towards it; line hanging from the tip

/** The best place to cast from on this side of the river: close by, but clear of lantern strings, bridge, trees and stones. */
export function fishingSpot(from, stones = []) {
  const side = Math.sign(from.x - riverX(from.z)) || 1, found = [];
  for (let z = -34; z <= 30; z += .1) {
    if ( Math.abs(z - bridge.z) < 4.2 || postRows.some(post => Math.abs(post - z) < 1.15 && !bareRow(post))) continue;
    const slopeX = .186 * Math.cos(z * .031 + .4) + .1782 * Math.cos(z * .081), slopeW = .036 * Math.cos(z * .024 + 1), n = V(side, 0, -side * slopeX - slopeW).normalize(), x = riverX(z) + side * (riverWidth(z) + STAND * Math.hypot(1, slopeX));
    const stand = V(x, 0, z), at = (out, across) => V(x - n.x * out - n.z * across, 0, z - n.z * out + n.x * across); if (!canWalk(x, z)) continue;
    if (stones.some(s => { const dx = s.x - x, dz = s.z - z, out = -(dx * n.x + dz * n.z), across = -dx * n.z + dz * n.x; return out > -.3 && out < 6 && Math.abs(across) < s.r + .45 + out * .12; })) continue;
    const views = [-1, 1].filter(across => canWalk(at(-2.6, across * .9).x, at(-2.6, across * .9).z)); if (!views.length) continue;
    const strung = z < 3.1 || z > 13.5, crown = Math.min(Math.hypot(x + 2, z + 3), Math.hypot(x - secondTree.x, z - secondTree.z));
    // Under a string of lanterns: none before the face, none between the camera and the float.
    const clear = off => Math.min(...lanternRows.map(row => Math.abs(row - z - side * off))), lamps = strung ? 16 + 30 * Math.max(0, .32 - clear(0)) + 40 * Math.max(0, .36 - clear((views.includes(1) ? 1 : -1) * .56)) : 0;
    found.push({ stand, out: n.negate(), views, cost: Math.hypot(x - from.x, z - from.z) + lamps + Math.max(0, 6 - crown) * 5 + (views.includes(1) ? 0 : 6) });
  }
  return found.sort((a, b) => a.cost - b.cost).find(({ stand }) => clearWalk(from, stand) || walkingPath(from, stand).length) ?? null;
}

export function makeFishing({ scene, avatar, ecosystem, river, walking, camera, controls, stones = [], sound = () => {}, begin = () => {}, still = () => false }) {
  const button = document.getElementById('fish-toggle'), status = document.getElementById('activity-status'), touch = matchMedia('(pointer: coarse)').matches, say = text => { if (status.textContent !== text) status.textContent = text; };
  const pad = document.createElement('div'); pad.className = 'fishing-pad'; pad.hidden = true;
  pad.innerHTML = '<p id="fish-distance"></p><button id="fish-action" type="button"><span>Cast</span></button><meter aria-label="Line tension" min="0" max="1.2" low=".55" high=".9" optimum=".4" value="0"></meter>'; status.insertAdjacentElement('afterend', pad);
  const action = pad.querySelector('button'), label = action.firstChild, meter = pad.querySelector('meter'), far = pad.querySelector('p'), buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* not every browser */ } };
  const tackle = makeTackle(scene, avatar);

  let phase = 'idle', t = 0, seconds = 0, pull = false, spot = null, koi = null, plan = null, bait = 0, duel = null, caught = 0, best = 0, first = true, hands = 'rod', turned = 0, clicked = 0, steer = false, camSide = 1, lineLength = LINE, hooked = false, lineShown = true, dip = 0, dipSpeed = 0, dripping = 0, swing = 0, nibbled = -1, taken = 0, lastRun = false;
  const S = V(), E = V(), out = V(), across = V(), laidGrip = V(), laidAim = V(), target = V(), hook = V(), M = V(), a = V(), b = V(), c = V(), goal = V(), drift = V(), toward = V(), q = new THREE.Quaternion(), away = { yaw: 0, stand: 0 };
  const bob = { p: V(), last: V() }, swim = { p: V(), heading: 0, pitch: 0, roll: 0, vigour: 1, speed: 0 }, eye = { p: V(), v: V(), t: V(), w: V() };
  // Every part of the pose is a well-damped spring, so one movement flows into the next. `quick` is how eagerly they follow.
  const names = ['gx', 'gy', 'gz', 'ax', 'ay', 'az', 'kneel', 'lean', 'twist', 'tilt', 'look', 'nod', 'brace', 'sway', 'reeling', 'step'], want = {}, now = {}, rate = {}, STILL = { gx: -.13, gy: 1.0, gz: .24, ax: .06, ay: .46, az: .88, kneel: 0, lean: .05, twist: .06, tilt: 0, look: 0, nod: .20, brace: 0, sway: 0, reeling: 0, step: 0 };
  for (const name of names) { now[name] = want[name] = STILL[name]; rate[name] = 0; } let quick = 5; const open = [V(), V()], openWant = [V(), V()];
  const spring = (object, speeds, key, to, w, dt) => { const f = Math.exp(-w * dt), d = object[key] - to, n = (speeds[key] + w * d) * dt; object[key] = to + (d + n) * f; speeds[key] = (speeds[key] - w * n) * f; };
  const glide = (p, v, to, w, dt) => { for (const k of ['x', 'y', 'z']) spring(p, v, k, to[k], w, dt); };
  const local = (point, into) => avatar.root.worldToLocal(into.copy(point)), world = (x, y, z, into) => avatar.root.localToWorld(into.set(x, y, z)), angleTo = point => { local(point, c); return Math.atan2(c.x, c.z); };
  const floor = (x, z) => { world(x, 0, z, c); return footing(c.x, c.z) - avatar.root.position.y; };

  const labels = { walk: '…', take: '…', ready: 'Cast', cast: '…', wait: 'Strike', fight: 'Hold to reel', land: '…', hold: 'Let it go', free: '…', haul: '…' };
  function enter(next) { phase = next; t = 0; label.textContent = labels[next] ?? ''; action.classList.toggle('busy', label.textContent === '…'); pad.classList.toggle('fighting', next === 'fight'); if (next !== 'fight') { meter.value = 0; pad.style.setProperty('--strain', 0); far.textContent = ''; } }
  const rest = (over = {}) => Object.assign(want, STILL, over);

  // ── Start and stop ──
  function start() {
    begin(); spot = fishingSpot(avatar.root.position, stones); if (!spot) { say('Walk to a clear stretch of the riverbank, then choose Fish.'); return; }
    S.copy(spot.stand); S.y = ground(S.x, S.z); out.copy(spot.out); across.set(out.z, 0, -out.x); E.copy(S).addScaledVector(out, STRIDE); E.y = footing(E.x, E.z);
    away.yaw = Math.atan2(out.x, out.z); camSide = spot.views.includes(1) ? 1 : -1;
    // The rod waits beside that place: butt on the bank, its weight in a forked stick at the water's edge.
    const right = .36; laidGrip.copy(E).addScaledVector(across, -right).addScaledVector(out, .10); laidGrip.y = E.y + .165; laidAim.copy(out).multiplyScalar(.915).setY(.403).addScaledVector(across, -.05).normalize();
    a.copy(laidGrip).addScaledVector(laidAim, .66); const bottom = footing(a.x, a.z); const tall = clamp((a.y - bottom + .14) / .62, .8, 1.8); tackle.rest.position.set(a.x, a.y - .455 * tall, a.z); tackle.rest.rotation.y = away.yaw; tackle.rest.scale.set(1, tall, 1);
    tackle.show(true); tackle.hold(false); hands = 'open'; hooked = false; lineShown = true; first = true; lineLength = LINE; bob.p.copy(laidGrip).addScaledVector(laidAim, 3).setY(WATER + .5); bob.last.copy(bob.p); steer = false; dip = dipSpeed = 0;
    for (const name of names) rate[name] = 0;
    button.textContent = 'Put rod away'; button.setAttribute('aria-pressed', 'true'); pad.hidden = false; document.body.classList.add('angling'); enter('walk'); say('The rod is waiting by the water.');
    if (Math.hypot(S.x - avatar.root.position.x, S.z - avatar.root.position.z) < .3) arrive(); else if (!walking.goTo({ x: S.x, z: S.z }, arrive)) cancel('Walk to a clear stretch of the riverbank, then choose Fish.');
  }
  function arrive() {
    walking.set(false); enter('take'); say(''); rest({ gx: -.36, gy: .17, gz: .1 }); for (const name of names) now[name] = STILL[name];
    away.from = avatar.root.position.clone(); away.turn = avatar.root.rotation.y; for (const i of [0, 1]) open[i].set(i ? .275 : -.275, .80, .06); eyeFrom(); steer = true;
  }
  function eyeFrom() { eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); }
  /** Everything away again. The koi, if there is one, finds its own way home. */
  function cancel(message = '') {
    if (phase !== 'idle') { status.textContent = message; tackle.show(false); if (phase !== 'walk') { avatar.root.position.copy(S); avatar.walk(0, false); } else if (walking.pending) walking.goTo(null); if (koi) leave(0); }
    else if (message) status.textContent = message;
    phase = 'idle'; pull = steer = false; pad.hidden = true; pad.classList.remove('fighting'); button.textContent = 'Fish'; button.setAttribute('aria-pressed', 'false'); document.body.classList.remove('angling');
  }

  // ── The koi ──
  function invite() { if (!koi) { koi = ecosystem.lure(target); if (!koi) return; swim.p.copy(koi.position); swim.heading = koi.heading; swim.pitch = swim.roll = 0; } koi.leaving = 0; swim.vigour = 1; }
  function leave(full) { if (!koi) return; koi.leaving = 1e-3; koi.full = full; }
  const inside = p => { const w = riverWidth(p.z) - .45, x = riverX(p.z); p.x = clamp(p.x, x - w, x + w); };
  /** Swim towards a point; nearby, slow down, hang in the current and face `facing`. */
  function swimTo(to, speed, dt, facing = null) {
    a.subVectors(to, swim.p); const flat = Math.hypot(a.x, a.z), close = facing === null ? 0 : 1 - rise(flat, .15, .9); let turn = Math.atan2(a.x, a.z); if (facing !== null) { const d = Math.atan2(Math.sin(facing - turn), Math.cos(facing - turn)); turn += d * close; }
    const off = Math.atan2(Math.sin(turn - swim.heading), Math.cos(turn - swim.heading)); swim.heading += clamp(off, -1, 1) * Math.min(1, dt * 3.4); const go = Math.min(speed, flat * 2.4) * (close > .3 ? 1 : Math.max(.15, Math.cos(off))); swim.speed += (go - swim.speed) * Math.min(1, dt * 4);
    if (close > .3) swim.p.addScaledVector(a.setY(0).normalize(), swim.speed * dt); else { swim.p.x += Math.sin(swim.heading) * swim.speed * dt; swim.p.z += Math.cos(swim.heading) * swim.speed * dt; }
    swim.p.y += (to.y - swim.p.y) * Math.min(1, dt * 1.8); inside(swim.p); swim.vigour += (.35 + Math.min(1.6, swim.speed * 1.1) - swim.vigour) * Math.min(1, dt * 4); swim.pitch += (0 - swim.pitch) * Math.min(1, dt * 4); swim.roll += (0 - swim.roll) * Math.min(1, dt * 4);
    return flat;
  }
  const place = () => koi.place(swim.p, swim.heading, swim.pitch, swim.roll, swim.vigour);
  const mouthOf = into => into.set(Math.sin(swim.heading) * Math.cos(swim.pitch), Math.sin(swim.pitch), Math.cos(swim.heading) * Math.cos(swim.pitch)).multiplyScalar(.47 * koi.scale).add(swim.p);

  // ── The hand on the line ──
  function press(down) {
    if (phase === 'idle' || !down) { pull = false; return; }
    if (phase === 'ready') cast(); else if (phase === 'wait') strike(); else if (phase === 'hold' && t > .6) free(); else if (phase === 'fight') pull = true;
  }
  function cast() {
    enter('cast'); say('Casting…'); steer = true; eyeFrom(); swing = 0; hooked = false; lineShown = true; far.textContent = ''; target.copy(S).addScaledVector(out, 4.5 + Math.random() * .5).addScaledVector(across, .15 + (Math.random() - .5) * .7); target.y = WATER;
  }
  function strike() {
    quick = 20; rest({ gy: 1.12, gz: .18, ax: 0, ay: .86, az: .42, lean: -.10, brace: .35 }); sound('swish', .4);
    if (koi && hooks(bait, plan)) { hooked = true; pull = true; mouthOf(M); a.subVectors(M, S).setY(0); duel = newFight(lerp(.8, 1.05, clamp((koi.scale - .54) / .36, 0, 1)), Math.max(2.6, a.length() - .15)); swing = Math.atan2(a.dot(across), a.dot(out)); taken = 0; enter('fight'); far.textContent = ''; say(touch ? 'Hooked! Hold to reel, let go when it runs.' : 'Hooked! Hold the button or Space to reel, let go when it runs.'); river.stir(M.x, M.z, .9); tackle.splash(M.x, WATER, M.z, 14, .8, .14); sound('splash', .5); buzz([60, 40, 90]); return; }
    if (koi && bait > plan.arrive) { leave(0); say('Too soon! The koi felt the line and turned away. Wait until the float goes under.'); buzz(30); } else say('You reel in. The koi had not found the bait yet.');
    haul();
  }
  function haul() { lineLength = tackle.tip.distanceTo(tackle.float.position); bob.p.copy(tackle.float.position); bob.last.copy(bob.p); enter('haul'); }
  function free() { enter('free'); say('Back into the river, gently…'); sound('splash', .18); }

  // ── One moment of each part ──
  const parts = {
    walk() { if (!walking.pending) cancel(); },
    // Down on one knee at the water's edge, take the rod off its rest, and back up on to the bank.
    take(dt) {
      quick = 6; const k = rise(t, 0, .55), turn = Math.atan2(Math.sin(away.yaw - away.turn), Math.cos(away.yaw - away.turn)); S.y = ground(S.x, S.z); avatar.root.rotation.y = away.turn + turn * k; away.k = 1 - k;
      if (t < 1.15) { rest({ kneel: 1, step: 1, lean: .42, twist: -.12, tilt: -.16, look: -.5, nod: .5 }); laid(1); openWant[0].copy(tackle.wrists[0]); openWant[1].set(.19, now.kneel > .5 ? .56 : .75, .30); }
      else { if (hands === 'open') { tackle.hold(true); hands = 'rod'; sound('click', .7); } rest({}); quick = 4.6; if (t > 2.05) { away.k = 0; ready(); } }
    },
    ready() { quick = 4.6; rest({ sway: Math.sin(seconds * .8) * .01, look: Math.sin(seconds * .31) * .25, nod: .10 }); if (first && t > .1) { first = false; cast(); } },
    cast(dt) {
      if (t < .56) { quick = 9; rest({ gx: -.21, gy: 1.27, gz: .06, ax: -.24, ay: .93, az: -.34, twist: -.26, lean: -.09, brace: .3, sway: -.04, nod: 0 }); }
      else if (t < 1.0) { if (!swing) { swing = 1; sound('swish', 1); } quick = 19; rest({ gx: -.09, gy: 1.10, gz: .42, ax: .02, ay: .40, az: .92, twist: .14, lean: .14, sway: .03, nod: .05 }); }
      else { quick = 5; rest({}); }
      // The line runs out as the rod comes over; from there the float flies on by itself.
      if (swing === 1 && t > .56 && now.ay < .80 && now.az > .25) { swing = 2; away.air = t; away.time = .80; a.subVectors(target, bob.p).multiplyScalar(1 / away.time); a.y = (target.y + .04 - bob.p.y) / away.time + 4.9 * away.time; away.v = a.clone(); }
      if (swing === 2) {
        away.v.y -= 9.8 * dt; bob.p.addScaledVector(away.v, dt); bob.last.copy(bob.p); turned -= dt * 26;
        if (t - away.air >= away.time || bob.p.y < WATER) { bob.p.copy(target); river.stir(target.x, target.z, .75); tackle.splash(target.x, WATER, target.z, 12, .62, .05); sound('plop', .8); enter('wait'); invite(); plan = visit(Math.random, away.eager ?? 1); bait = 0; nibbled = -1; dip = .10; dipSpeed = -.6; say(touch ? 'Watch the float. When it goes under, tap Strike.' : 'Watch the float. When it goes under, press Strike or Space.'); }
      }
    },
    wait(dt) {
      quick = 4.2; const slack = 1 - Math.exp(-t * .11); target.z += dt * .05 * Math.exp(-t * .11); inside(target);
      const state = koi ? fishingPhase(bait, plan) : 'waiting'; rest({ look: angleTo(target) * .7, nod: .20, sway: Math.sin(seconds * .8) * .008, lean: state === 'nibble' ? .12 : .06 });
      hook.set(target.x, -.20, target.z + slack * .12); if (state === 'bite') { taken += dt; hook.x -= out.z * -taken * .25; hook.addScaledVector(out, taken * .22); hook.y = -.36; } else taken = 0;
      if (koi) {
        // It noses up from downstream, facing the current as fish do, and hangs there making up its mind.
        const nose = state === 'nibble' ? .0 : state === 'bite' ? 0 : .20 + .05 * Math.sin(seconds * 1.3), reach = .47 * koi.scale + nose, circling = bait < plan.arrive; if (circling) goal.copy(target).addScaledVector(across, 1.7 * Math.sin(seconds * .33)).setZ(target.z + 1.9).setY(-.30); else goal.set(hook.x + Math.sin(seconds * .9) * .03, -.20 - reach * .1, hook.z + reach);
        const gap = swimTo(goal, circling ? 1.9 : state === 'bite' ? 1.2 : .8, dt, circling ? null : Math.PI); place(); if (bait < plan.arrive ? gap < 3.4 || bait < plan.arrive - .3 : bait > plan.arrive + 1.4 || gap < .22) bait += dt; else if (t > 16) bait += dt;
        if (state === 'nibble') { const which = plan.nibbles.findIndex(n => bait >= n && bait < n + NIBBLE); if (which !== nibbled) { nibbled = which; dipSpeed -= .9; river.stir(target.x, target.z, .22); buzz(18); say('Something is nibbling… not yet.'); } }
        if (state === 'bite') { if (nibbled !== 99) { nibbled = 99; dipSpeed -= 1.6; river.stir(target.x, target.z, .6); sound('plop', .5); buzz([90, 50, 90]); say('It is under — strike now!'); } }
        if (state === 'missed') { leave(0); say('It let go of the bait. Cast again when you like.'); haul(); return; }
      }
      const under = state === 'bite' ? -.42 : state === 'nibble' ? -.045 - .03 * Math.sin(bait * 31) : 0; pad.classList.toggle('bite', state === 'bite');
      dipSpeed += ((under - dip) * 170 - dipSpeed * 11) * dt; dip += dipSpeed * dt;
    },
    fight(dt) {
      const before = duel.distance, end = fight(duel, dt, pull), spent = 1 - duel.stamina; pad.classList.remove('bite');
      // It swings from side to side on the line; ever closer to the surface as it tires.
      const wide = duel.side * (.18 + .55 * duel.force) * rise(duel.distance, .6, 2.6); swing += (wide - swing) * Math.min(1, dt * (.5 + 1.3 * duel.force)); const level = M.y; M.copy(S).addScaledVector(out, .15 + Math.cos(swing) * duel.distance).addScaledVector(across, Math.sin(swing) * duel.distance).setY(level); inside(M);
      const running = duel.run && !(pull && duel.stamina < .25), face = running ? Math.atan2(out.x, out.z) + duel.side * 1.15 : Math.atan2(tackle.tip.x - swim.p.x, tackle.tip.z - swim.p.z) + Math.sin(seconds * 3.1) * .35 * duel.force;
      const off = Math.atan2(Math.sin(face - swim.heading), Math.cos(face - swim.heading)); swim.heading += off * Math.min(1, dt * (2.2 + 3 * duel.force)); const deep = lerp(-.42, WATER - .10, rise(spent + .35 * (1 - duel.distance / duel.start), .25, .95)) - .10 * duel.force; M.y += (deep - M.y) * Math.min(1, dt * 1.6);
      swim.vigour += ((running ? 2.1 : .9) * (.45 + .55 * duel.stamina) + .3 - swim.vigour) * Math.min(1, dt * 5); swim.roll += ((M.y > -.05 ? Math.sin(seconds * 6.5) * .55 * duel.force : 0) - swim.roll) * Math.min(1, dt * 6); swim.pitch = 0; mouthOf(a).sub(swim.p); swim.p.copy(M).sub(a); place();
      if ((taken -= dt) < 0 && M.y > -.12 && (running || duel.tension > .7)) { taken = .28 + Math.random() * .7; const s = .35 + .5 * duel.force; a.copy(swim.p).addScaledVector(b.set(Math.sin(swim.heading), 0, Math.cos(swim.heading)), -.35 * koi.scale); river.stir(a.x, a.z, s * 1.2); tackle.splash(a.x, WATER, a.z, Math.round(8 + 14 * s), .55 + .6 * s, .13); sound('splash', s * .7); }
      if (duel.run !== lastRun) { lastRun = duel.run; if (duel.run) { river.stir(M.x, M.z, .5); buzz(35); } }
      const side = clamp(-angleTo(M), -1, 1), load = duel.tension; quick = 6; rest({ gx: -.11 + side * .05, gy: 1.06 + load * .05, gz: .21, ax: side * .52, ay: .84 - Math.max(0, load - .6) * .35, az: .56, lean: -.05 - load * .13, twist: -side * .30, look: -side * .8, nod: .22, brace: clamp(load * .95, 0, 1), sway: side * .03 + Math.sin(seconds * 13) * .004 * load, reeling: pull ? 1 : 0 });
      // The drum follows the line: in with the crank, out with a purr when the koi takes some.
      turned += pull ? dt * (6.5 + 3 * (1 - load)) : -(duel.distance - before) * 22;
      meter.value = Math.min(1.2, load); pad.style.setProperty('--strain', clamp(load / 1.1, 0, 1).toFixed(3)); far.textContent = `${Math.max(0, duel.distance - .8).toFixed(1)} m`; pad.classList.toggle('danger', load > .9); if (load > .9 && seconds - (away.warned ?? 0) > .35) { away.warned = seconds; buzz(25); }
      if (duel.time > 2.2) say(load > .9 ? 'Too tight! Let go and give it line.' : duel.run && duel.stamina > .2 ? 'It is running. Let it go.' : pull ? 'Reeling in…' : 'It is resting. Reel now!');
      if (!end) return; pull = false; pad.classList.remove('danger');
      if (end === 'landed') { caught++; away.record = caught > 1 && koi.length > best; best = Math.max(best, koi.length); enter('land'); say('It is tired now. Reach down with both hands…'); return; }
      hooked = false; leave(20); buzz(end === 'snapped' ? [120] : [40]); if (end === 'snapped') { sound('snap'); lineShown = false; } river.stir(M.x, M.z, .9); tackle.splash(M.x, WATER, M.z, 16, .8, .16); sound('splash', .6);
      say(end === 'snapped' ? 'The line snapped! When it runs, let go and give it line.' : 'The hook slipped out. Keep the line a little tight.'); haul();
    },
    // Rod on its rest, both hands under the fish, and up.
    land(dt) {
      quick = 5.5; const water = WATER - avatar.root.position.y, side = -camSide; rest({ kneel: 1, step: 1, lean: t < .8 ? .55 : .98, brace: t < .8 ? .3 : 1, twist: 0, tilt: t < .85 ? -.12 : 0, look: t < .7 ? -.35 : 0, nod: .62 }); laid(1);
      const lift = rise(t, 1.65, 2.6); world(0, lerp(water - .05, .60, lift), lerp(.59, .52, lift), goal); swim.p.lerp(goal, Math.min(1, dt * (t < 1.6 ? 3.2 : 14))); const face = away.yaw + side * Math.PI / 2, off = Math.atan2(Math.sin(face - swim.heading), Math.cos(face - swim.heading)); swim.heading += off * Math.min(1, dt * 3.4); swim.roll += (Math.sin(seconds * 9) * .12 * (1 - lift) - swim.roll) * Math.min(1, dt * 6); swim.vigour += ((lift > .1 ? 1.5 : .8) - swim.vigour) * Math.min(1, dt * 5); mouthOf(M); place();
      if (t > .85 && hands === 'rod') { hands = 'open'; for (const i of [0, 1]) open[i].copy(tackle.wrists[i]); tackle.hold(false); sound('click', .6); } cradle(t < 1.45 ? -.06 : 0);
      if (t > 1.6) { want.lean = .16; want.brace = 0; want.nod = .45; } if (t > 1.72 && taken !== -9) { taken = -9; river.stir(swim.p.x, swim.p.z, 1); tackle.splash(swim.p.x, WATER, swim.p.z, 34, .85, .24); sound('splash', .9); sound('flap', .7); buzz(60); }
      if (t > 2.75) { enter('hold'); dripping = 2.6; hooked = false; lineLength = 1.35; bob.p.copy(tackle.float.position); bob.last.copy(bob.p); const kilos = weigh(koi.length); say(`${VARIETIES[koi.kind]} · ${koi.length} cm · ${kilos.toFixed(1)} kg${away.record ? ' · your biggest yet!' : ''}`); }
    },
    hold(dt) {
      quick = 5; const kick = Math.max(0, Math.sin(seconds * 1.9)) ** 14 + Math.max(0, Math.sin(seconds * 1.13 + 2)) ** 20; rest({ kneel: 1, step: 1, lean: .16, nod: .42, look: 0, sway: Math.sin(seconds * 21) * .010 * kick }); laid(1);
      world(Math.sin(seconds * 21) * .012 * kick, .60 + Math.sin(seconds * 1.4) * .008 + .02 * kick, .52, goal); swim.p.lerp(goal, Math.min(1, dt * 16)); swim.vigour += (.28 + 1.25 * kick - swim.vigour) * Math.min(1, dt * 9); swim.roll = Math.sin(seconds * 17) * .10 * kick - .10; swim.pitch = Math.sin(seconds * 1.1) * .03; place(); cradle(0);
      if (kick > .6 && !away.flap) { away.flap = true; sound('flap', .45); buzz(20); } else if (kick < .2) away.flap = false;
      if (dripping > 0) { const n = dripping; dripping -= dt; if (Math.floor(n * 16) !== Math.floor(dripping * 16)) tackle.drip(a.copy(swim.p).add(b.set(Math.sin(swim.heading), 0, Math.cos(swim.heading)).multiplyScalar((Math.random() - .5) * .7 * koi.scale)).setY(swim.p.y - .09)); }
      if (t > 11) free();
    },
    free(dt) {
      quick = 5; const water = WATER - avatar.root.position.y;
      if (t < 1.15) { rest({ kneel: 1, step: 1, lean: .98, brace: 1, nod: .62 }); laid(1); world(0, lerp(.60, water - .07, rise(t, 0, .85)), lerp(.52, .68, rise(t, 0, .85)), goal); swim.p.lerp(goal, Math.min(1, dt * 12)); swim.vigour += (.8 - swim.vigour) * Math.min(1, dt * 3); swim.roll *= 1 - Math.min(1, dt * 4); place(); cradle(0); return; }
      if (koi && !koi.leaving) { leave(75); swim.speed = .9; river.stir(swim.p.x, swim.p.z, .8); tackle.splash(swim.p.x, WATER, swim.p.z, 10, .5, .16); sound('splash', .32); say(`Off it goes, unharmed. ${caught === 1 ? 'Your first koi' : `${caught} koi so far, the biggest ${best} cm`}.`); }
      if (t < 2.35) { rest({ kneel: 1, step: 1, lean: .42, twist: -.12, tilt: -.16, look: t < 1.75 ? .1 : -.4, nod: .4 }); laid(1); openWant[0].copy(t < 1.6 ? open[0] : tackle.wrists[0]); openWant[1].set(.19, .56, .30); }
      else { if (hands === 'open') { tackle.hold(true); hands = 'rod'; sound('click', .7); } quick = 4.6; rest({}); lineLength += (LINE - lineLength) * Math.min(1, dt * 2); if (t > 3.3) ready(); }
    },
    haul(dt) { quick = 6; rest({ ay: .62, az: .72, reeling: 1, look: angleTo(bob.p) * .5 }); if (t > .3) { const more = Math.min(lineLength - LINE, dt * 4.6); if (more > 0) { lineLength -= more; turned += more * 9; } } if (bob.p.y < WATER + .08 && edge(bob.p.x, bob.p.z) < 0 && Math.floor(seconds * 6) !== Math.floor((seconds - dt) * 6)) river.stir(bob.p.x, bob.p.z, .24); if (t > 1.0 && lineLength <= LINE + .01) ready(); },
  };
  function ready() { enter('ready'); hooked = false; lineShown = true; lineLength = LINE; }
  /** The rod's place on the rest, seen from wherever the visitor has got to. */
  function laid(k) { local(laidGrip, a); b.copy(laidAim).applyAxisAngle(UP, -avatar.root.rotation.y); want.gx = a.x; want.gy = a.y; want.gz = a.z; want.ax = b.x; want.ay = b.y; want.az = b.z; if (hands === 'open') for (const name of names.slice(0, 6)) { now[name] = want[name]; rate[name] = 0; } }
  /** Both palms under the koi, a hand's width either side of its middle. */
  function cradle(lower) { local(swim.p, a); for (const i of [0, 1]) openWant[i].set(a.x + (i ? 1 : -1) * .19 * koi.scale, a.y - .105 * koi.scale - .035 + lower, a.z - .125); }

  function frame(dt, scenery) {
    seconds += dt; t += dt; parts[phase](dt); if (phase === 'idle') return;
    if (phase !== 'walk') {
      for (const name of names) spring(now, rate, name, want[name], quick, dt); const k = clamp(now.step, 0, 1); a.lerpVectors(S, E, k); if (away.k) a.lerp(away.from, away.k); a.y = lerp(ground(S.x, S.z), E.y, k); if (away.k) a.y = lerp(a.y, away.from.y, away.k); avatar.root.position.copy(a);
    } else laid(1);
    // Rod, then line, then the arms that hold them.
    const taut = phase === 'fight' ? duel.tension : phase === 'haul' ? .16 : phase === 'land' ? .06 : 0; if (phase === 'fight' || phase === 'land' && t < 1.6) toward.copy(M); else toward.copy(tackle.float.position);
    if (tackle.pose(dt, a.set(now.gx, now.gy, now.gz), b.set(now.ax, now.ay, now.az), toward, taut, now.reeling, turned) === undefined) avatar.root.updateWorldMatrix(true, false);
    const teeth = Math.floor(turned / .55); if (teeth !== clicked) { if (seconds - (away.tick ?? 0) > .045) { away.tick = seconds; sound('click', turned > (away.turned ?? 0) ? .55 : .9); } clicked = teeth; } away.turned = turned;
    float(dt, scenery);
    if (phase === 'walk') return;
    if (hands === 'open') { for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * 9)); avatar.angle(now, open, floor, true, STRIDE); } else tackle.follow(avatar.angle(now, tackle.wrists, floor, false, STRIDE));
  }
  function float(dt, { wind }) {
    const f = tackle.float; drift.set(wind.x * .35, 0, wind.z * .35); let spare = 0, end = null;
    if (phase === 'wait') {
      f.position.set(target.x, WATER + dip + Math.sin(seconds * 2.3) * .008 + Math.sin(seconds * 3.7 + 1) * .005, target.z); const lying = 1.35 * Math.exp(-t * 3.4) * Math.cos(t * 6.5); a.subVectors(tackle.tip, f.position).setY(0).normalize(); q.setFromUnitVectors(UP, b.copy(UP).addScaledVector(a, .10 + lying + Math.min(.5, -dip) * -.7).addScaledVector(across, Math.sin(seconds * 1.7) * .05).normalize()); f.quaternion.slerp(q, Math.min(1, dt * 14)); spare = .42 * Math.exp(-Math.max(0, -dip) * 7); end = hook; bob.p.copy(f.position); bob.last.copy(bob.p);
    } else if (hooked && (phase === 'fight' || phase === 'land')) { a.subVectors(tackle.tip, M); const long = a.length(); a.multiplyScalar(1 / long); f.position.copy(M).addScaledVector(a, .42); q.setFromUnitVectors(UP, a); f.quaternion.slerp(q, Math.min(1, dt * 16)); spare = phase === 'land' ? .25 : .10 * (1 - clamp(duel.tension * 2.5, 0, 1)); end = M; if (phase === 'land' && t > 1.7) f.position.y = Math.max(f.position.y, WATER); }
    else if (phase === 'cast' && swing === 2) { a.copy(away.v).normalize(); q.setFromUnitVectors(UP, a.negate()); f.quaternion.slerp(q, Math.min(1, dt * 12)); f.position.copy(bob.p); spare = .5; }
    else {
      // A weight on a string: it swings with every movement of the tip, is dragged through the water, and settles.
      const n = 2, h = dt / n; for (let i = 0; i < n; i++) { a.subVectors(bob.p, bob.last).multiplyScalar(Math.exp(-h * 1.1)); bob.last.copy(bob.p); bob.p.add(a); bob.p.y -= 9.8 * h * h; bob.p.addScaledVector(drift, h * h * .5); a.subVectors(bob.p, tackle.tip); const far = a.length(); if (far > lineLength) bob.p.copy(tackle.tip).addScaledVector(a, lineLength / far); bob.p.y = Math.max(bob.p.y, surface(bob.p.x, bob.p.z)); }
      f.position.copy(bob.p); a.subVectors(tackle.tip, bob.p).normalize(); q.setFromUnitVectors(UP, a); f.quaternion.slerp(q, Math.min(1, dt * 14)); spare = Math.max(0, lineLength - tackle.tip.distanceTo(bob.p)); end = b.copy(bob.p).addScaledVector(a, -.42); if (end.y < WATER && edge(end.x, end.z) >= 0) end.y = surface(end.x, end.z); end = end.clone();
    }
    a.copy(UP).applyQuaternion(f.quaternion).multiplyScalar(.02).add(f.position); tackle.string(a, spare, end, drift, surface, lineShown);
  }

  // ── Where to look from ──
  function look(dt) {
    if (!steer || still() || phase === 'walk') return; const tall = camera.aspect < .8, near = phase === 'land' && t > .9 || phase === 'hold' || phase === 'free' && t < 1.9;
    if (near) { a.copy(E).addScaledVector(out, tall ? 1.95 : 1.55).addScaledVector(across, camSide * (tall ? 1.10 : 1.25)); a.y = E.y + (tall ? 1.20 : 1.0); b.copy(E).addScaledVector(out, .30); b.y = E.y + (tall ? .80 : .66); }
    else {
      const lean = phase === 'wait' ? (koi && bait > plan.arrive ? 1.0 : .55) : phase === 'fight' ? (tall ? -.35 : .2) : 0, side = tall ? .66 : 1.05; a.copy(S).addScaledVector(out, -2.6 + lean).addScaledVector(across, camSide * (side + lean * .12)); a.y = S.y + 2.12 - lean * .12; b.copy(S).addScaledVector(out, 2.3 + lean).addScaledVector(across, camSide * (tall ? .10 : 0)); b.y = S.y + (tall ? .62 : .60) - lean * .35;
      if (phase === 'fight') { b.addScaledVector(across, Math.sin(swing) * duel.distance * .22 - camSide * (tall ? .22 : .1)); b.y += tall ? .34 : .22; }
    }
    glide(eye.p, eye.v, a, near ? 2.6 : 1.9, dt); glide(eye.t, eye.w, b, near ? 2.6 : 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  controls.addEventListener('start', () => { steer = false; });

  // ── Buttons and keys ──
  button.addEventListener('click', () => { if (!avatar.root.visible) return; if (phase === 'idle') start(); else cancel('Rod put away.'); });
  let finger = null, pulse = 0; const release = () => { finger = null; press(false); };
  action.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); action.focus({ preventScroll: true }); finger = e.pointerId; try { action.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } press(true); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) action.addEventListener(name, e => { if (finger === e.pointerId) release(); });
  action.addEventListener('contextmenu', e => e.preventDefault());
  // Screen readers and the Enter key click without a pointer: each click is one short pull.
  action.addEventListener('click', e => { if (e.detail) return; press(true); clearTimeout(pulse); pulse = setTimeout(() => press(false), 550); });
  const mine = e => e.code === 'Space' && phase !== 'idle' && !document.querySelector('dialog[open]') && (document.activeElement === action || !document.activeElement?.matches('input,textarea,select,button,a,[contenteditable=true]'));
  window.addEventListener('keydown', e => { if (!mine(e)) return; e.preventDefault(); if (!e.repeat) press(true); }); window.addEventListener('keyup', e => { if (!mine(e)) return; e.preventDefault(); press(false); }); window.addEventListener('blur', release);

  return {
    get active() { return phase !== 'idle'; }, get busy() { return !['idle', 'ready'].includes(phase); }, get phase() { return phase; }, get state() { return { phase, t, bait, plan, duel, koi, steer, now, hands, S, E, out }; }, tackle, cancel, start, press,
    /** `scenery`: wind in metres a second, ambient and sun colours, night 0 to 1, and how eagerly the koi feed. */
    update(dt, scenery) {
      if (!dt) return; away.eager = scenery.eager;
      if (phase !== 'idle') { frame(dt, scenery); if (phase !== 'idle') { look(dt); tackle.light(scenery.ambient, scenery.sun, scenery.night); tackle.drops(dt, (x, z) => river.stir(x, z, .10)); } }
      if (koi?.leaving) {
        koi.leaving += dt; const home = goal.copy(koi.home()), flat = swimTo(home, Math.min(2.4, .8 + koi.leaving * .5 + (koi.leaving > 6 ? 1 : 0)), dt); if (swim.p.y > -.05) swim.p.y -= dt * .35; place();
        if (flat < .3 || koi.leaving > 25) { koi.farewell(koi.full); koi = null; }
      }
    },
  };
}
