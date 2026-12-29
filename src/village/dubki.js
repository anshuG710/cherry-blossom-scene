// Dubki: the visitor's own bath at the temple steps. First a cloth round the body, out of the clothes under it, and those folded on the
// steps (attire.js); afterwards dry, and into them again. In between: down the steps and in up to the chest, palms together towards the morning side,
// three times right under, and then both hands full of river held up to the light. The camera stands in the water beside them and
// goes under whenever they do. After that they may go under as often and for as long as they like, swim off, or walk out again.
import * as THREE from 'three';
import { walkHeight } from '../navigation.js';
import { ground, riverX, riverWidth, waterAt, bedAt } from '../landscape.js';
import { glide } from '../springs.js';
import { clamp, smooth } from './random.js';
import { bath, ghat, onGhat } from './plan.js';
import { places } from './spots.js';
import { guestOf, greet } from './guest.js';
import { calmWater } from './puja.js';
import { DEVOUT, PALMS, facing } from './devotee.js';
import { TAKES } from './attire.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), EAST = Math.PI / 2, lerp = THREE.MathUtils.lerp;
/** Seconds: when each dip begins and how long it stays under, when the hands are filled, and when the whole of it is over. */
export const RITE = { dips: [1.7, 5.4, 9.1], under: 1.55, pours: 13.2, long: 19.6 };
const WADE = .82, BREATH = 11, SINKS = .69;       // metres a second through water; seconds one can stay under; how far the knees bring one down
const FLAT = [-1, 1].map(s => facing(s, V(-s * .22, -.04, .97).normalize(), V(0, -1, -.04).normalize(), new THREE.Quaternion())), [HANG, GIVE, UP] = PALMS;

/** What the river says afterwards. Plain rules, so they can be tested without a picture. */
export function bathed(w) {
  const g = guestOf(w), k = w.mandir, mine = g.temple ??= {}, before = mine.bathed, c = w.climate, h = w.now.hour, beside = w.people.filter(p => ['dubki', 'splash'].includes(p.pose) && p.doing); mine.bathed = w.t; k.bathed = (k.bathed ?? 0) + 1; for (const p of beside) greet(w, p.id, .03);
  if (c.temperature < 7) return 'So cold that every single worry has let go of you.'; if (beside.length) return `Three times under. ${beside[0].name.split(' ')[0]} laughs beside you, with water in their eyes as well.`;
  if (before !== undefined && w.t - before < 1440) return 'Again. The river does not mind.'; if (h < 9) return 'Three times under, and the day begins again from the start.'; if (h > 19 || h < 4) return 'Three times under, with the lamps of the temple all in pieces on the water.'; return 'Three times under. Whatever you came with, the river has taken along.';
}

/** `swims()` is whether they have swum off from here (dive.js); their clothes wait for them meanwhile. `fetch(then)` gets their shoes from the temple first, if they are still there. `ready()` is whether the visitor is up and free; `others()` where friends stand. */
export function makeDubki({ world, village, avatar, attire, walking, camera, controls, input, pad, river, under, sound, group, begin, ready, swims = () => false, fetch = () => false, calm = () => false, others = () => [] }) {
  const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Take a dip'; button.dataset.temple = 'dip'; button.addEventListener('click', () => { if (phase) leave(); else ask(); }); group.append(button);
  const eye = { p: V(), t: V(), v: V(), w: V() }, goal = V(), aim = V(), a = V(), wrists = [V(), V()], want = [V(), V()], hands = [new THREE.Quaternion(), new THREE.Quaternion()], q = new THREE.Quaternion(), now = Object.fromEntries([...DEVOUT, 'step'].map(k => [k, 0]));
  let phase = '', t = 0, spot = null, deep = 0, sink = 0, wish = 0, holding = false, breath = 0, pace = 0, stepped = 0, was = false, wet = 0, swing = 0, tilt = 0, lens = 0, since = 9, said = false, palm = 2, firm = 0, going = false, drops = 0, place = null, damp = 0, off = false, round = false;
  const lowest = (x, z) => Math.abs(x - riverX(z)) < riverWidth(z) ? bedAt(x, z) : ground(x, z), depth = p => waterAt(p.z) - p.y, head = V();
  const taken = s => village.crowd.actors.some(o => o.here && Math.hypot(o.x - s.x, o.z - s.z) < .7) || others().some(o => Math.hypot(o.x - s.x, o.z - s.z) < .7);
  function words() { pad.label(phase !== 'stand' ? '…' : wish ? 'Come up' : 'Go under'); pad.offer(phase === 'out' || phase === 'dress' ? '' : 'Get out'); }
  const owner = { press(down) { if (phase !== 'stand') return; holding = down; wish = down ? 1 : 0; breath = 0; words(); }, holds: () => phase === 'stand', other: () => leave() };

  function ask() {
    if (phase || going) return; const c = world.climate; if (!calmWater(world)) { pad.say(c.storm >= .4 ? 'Not with lightning about.' : (c.high ?? 0) >= .3 ? 'The river is high and strong today. Nobody goes in.' : c.snowfall >= .1 ? 'Snow is falling into the river. Another day.' : 'The rain has the river to itself just now.'); return; }
    const free = places().ghat.spots.filter(s => s.tag === 'dip' || s.tag === 'bathe').sort((x, y) => (y.tag === 'dip') - (x.tag === 'dip')).find(s => !taken(s)); if (!free) { pad.say('There is no room in the water just now. Wait a moment.'); return; } if (fetch(ask)) return;
    place = attire.steps(); if (!place || others().some(o => Math.hypot(o.x - place.x, o.z - place.z) < .6)) { pad.say('There is no room on the steps for your clothes just now. Wait a moment.'); return; } if (!walking.enabled) begin(); spot = free;
    const start = () => { going = false; if (!ready()) return; enter(); }, p = avatar.root.position; if (Math.hypot(p.x - place.x, p.z - place.z) < .2) start(); else if (walking.goTo(place, start)) { going = true; pad.say(''); } else pad.say('Come down to the steps first.');
  }
  function enter(from = 'undress') {
    phase = from; t = pace = 0; round = false; if (from === 'undress') attire.begin(from); deep = sink = wish = 0; holding = said = false; was = false; stepped = 0; firm = 0; palm = 2; eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); swing = tilt = 0; lens = 0; wrists.forEach((w, i) => { w.set((i ? 1 : -1) * .23, .92, .07); hands[i].copy(HANG[i]); });
    controls.enabled = false; document.body.classList.add('bathing'); pad.claim(owner); words(); button.textContent = 'Get out'; pad.say(from === 'undress' ? 'Your clothes stay here on the steps.' : 'Your clothes are where you left them.');
  }
  function leave() { if (!phase || phase === 'out' || phase === 'dress') return; if (phase === 'undress') { if (!avatar.wearing.cloth) { done(false); return; } attire.settle(); clothe(); return; } phase = 'out'; t = 0; wish = 0; holding = round = false; words(); pad.say(''); }
  /** Up on the dry steps again, before their own clothes. */
  function clothe() { phase = 'dress'; t = wet > 0 ? 0 : TAKES.towel; attire.begin('dress'); pace = swing = tilt = 0; words(); pad.say(t ? '' : 'The towel first.'); }
  /** Something else has begun, or they stand on dry stone again. */
  function done(back) { if (!phase) return; phase = ''; if (!off) attire.restore('robes'); document.body.classList.remove('bathing'); pad.leave(owner); button.textContent = 'Take a dip'; const p = avatar.root.position; if (!onGhat(p.x, p.z)) p.set(bath.dry, walkHeight(bath.dry, p.z), p.z); controls.enabled = true; controls.target.set(p.x, p.y + 1.1, p.z); controls.settle(); if (back) pad.say('Dry again, and warm all through.'); }
  /** Through the water or up the steps to (x, z), at the pace the water allows. True once there. */
  function wade(x, z, dt) {
    const p = avatar.root.position, left = Math.hypot(x - p.x, z - p.z), d = Math.max(0, depth(p)), v = WADE * lerp(1.35, .8, clamp(d / .8)); pace += ((left > .25 ? 1 : left * 4) - pace) * (1 - Math.exp(-dt * 5)); const go = Math.min(left, Math.max(.05, v * pace) * dt), dx = left > 1e-4 ? (x - p.x) / left : 0, dz = left > 1e-4 ? (z - p.z) / left : 0; p.x += dx * go; p.z += dz * go; p.y += (walkHeight(p.x, p.z) - p.y) * (1 - Math.exp(-dt * 10));
    if (left > .1) turnTo(Math.atan2(dx, dz), dt, 4.5); stepped += go; avatar.walk(stepped * .62, clamp(pace * .62), 0);
    if (d > .06 && Math.floor(stepped / .42) !== Math.floor((stepped - go) / .42)) { river.stir(p.x, p.z, .6); sound('plop', .25 + .3 * clamp(d)); village.crowd.bathers.spray.splash(p.x + dx * .2, waterAt(p.z) + .01, p.z + dz * .2, 5, .4, .14); } return left < .03;
  }
  const turnTo = (to, dt, quick) => { const r = avatar.root.rotation; r.y += Math.atan2(Math.sin(to - r.y), Math.cos(to - r.y)) * (1 - Math.exp(-dt * quick)); };
  /** Between the folded clothes and the place in the water, by way of the foot of the steps so that the wall beside them stays clear. */
  const way = out => { const x = avatar.root.position.x, corner = bath.dry - .35; if (out ? x > corner - .02 : x < corner + .02) round = true; const to = !round ? { x: corner, z: spot.z } : out ? place : spot; return [to.x, to.z]; };
  /** Out of the clothes, or into them again: the same seconds as everybody else's, seen from behind. */
  function change(dt) {
    t += dt; const p = avatar.root.position, near = 1 - Math.exp(-dt * 6); p.x += (place.x - p.x) * near; p.z += (place.z - p.z) * near; p.y += (walkHeight(p.x, p.z) - p.y) * near; turnTo(place.turn, dt, 7); avatar.root.updateWorldMatrix(true, false);
    const held = attire.pose(phase, t, now, want), k = 1 - Math.exp(-dt * 11); for (const i of [0, 1]) { wrists[i].lerp(want[i], k); hands[i].slerp(q.copy(HANG[i]).slerp(PALMS[held.palm][i], held.firm), k); } palm = held.palm; firm = held.firm; avatar.angle(now, wrists, floor, hands, 0); avatar.grip(false);
    if (phase === 'dress') wet = 0; if (!held.over) return false; attire.hide(); return true;
  }
  function body(dt) {
    const p = avatar.root.position, root = avatar.root, level = depth(p); t += dt; since += dt; root.rotation.y += Math.atan2(Math.sin(EAST - root.rotation.y), Math.cos(EAST - root.rotation.y)) * (1 - Math.exp(-dt * 4));
    let pour = 0, fill = 0, wipe = clamp(1 - Math.abs(since - .95) / .55);
    if (phase === 'rite') { wish = RITE.dips.some(s => t > s && t < s + RITE.under) ? 1 : 0; const u = t - RITE.pours; fill = smooth(0, .9, u) * (1 - smooth(4.9, 5.9, u)); pour = smooth(1.3, 2.6, u) * (1 - smooth(4.6, 5.8, u)); if (!said && u > .2) { said = true; pad.say(bathed(world)); } if (t > RITE.long) { phase = 'stand'; t = 0; words(); } }
    else if (wish && (breath += dt) > BREATH) { wish = 0; holding = false; pad.loose(); words(); pad.say('Air!'); }
    // Down quickly and up a little slower, as one does.
    sink += ((wish - deep) * 62 - sink * 13.5) * dt; deep = clamp(deep + sink * dt); const u = smooth(0, 1, deep), joined = phase === 'rite' ? Math.max(1 - Math.max(fill, wipe), u) * smooth(.1, 1, t) : u, low = SINKS * u;
    Object.assign(now, { kneel: deep, both: deep, lean: .05 + 1.02 * u + .16 * fill * (1 - pour) - .06 * pour, nod: .06 + .16 * joined + .52 * u - .34 * pour + .10 * wipe, twist: 0, tilt: 0, look: 0, sway: Math.sin(shifts += dt * .9) * .012 * (1 - u), brace: 0 });
    for (const i of [0, 1]) { const s = i ? 1 : -1, float = Math.sin(shifts * 1.4 + i * 1.7) * .012; want[i].set(s * .36, Math.max(.80, level + .02) + float, .20).lerp(a.set(s * .042, 1.69, .18), wipe * (1 - fill)).lerp(a.set(s * .075, lerp(Math.max(.86, level - .06), 1.74, pour), lerp(.42, .36, pour)), fill).lerp(a.set(s * .028, 1.27 - low - .30 * u, .29 + .22 * u), joined); }
    palm = joined > .3 ? 2 : fill > .3 ? 1 : 0; firm = Math.max(joined, fill, .85); const open = palm === 2 ? UP : palm === 1 ? GIVE : wipe > .3 ? UP : FLAT, k = 1 - Math.exp(-dt * (6 + 8 * u)); for (const i of [0, 1]) { wrists[i].lerp(want[i], k); hands[i].slerp(q.copy(open[i]), k); }
    root.updateWorldMatrix(true, false); avatar.angle(now, wrists, floor, hands, 0); avatar.grip(false); const spray = village.crowd.bathers.spray;
    if (pour > .4 && (drops -= dt) < 0) { drops = .022; root.localToWorld(a.set((Math.random() - .5) * .14, lerp(level, 1.72, pour) - .03 - Math.random() * .08, .47 + Math.random() * .08)); spray.drip(a); if (Math.random() < .12) river.stir(a.x, a.z, .25); }
    if (since < 2.4 && !was && (drops -= dt) < 0) { drops = .03 + since * .03; root.localToWorld(a.set((Math.random() - .5) * .3, 1.70 - Math.random() * .5 - low, (Math.random() - .3) * .24)); spray.drip(a); }
  }
  let shifts = 0; const floor = (x, z) => { avatar.root.localToWorld(a.set(x, 0, z)); return walkHeight(a.x, a.z) - avatar.root.position.y; };
  /** The head passes the surface: rings, drops, the sound of it, and the breath that goes up. */
  function surface() {
    avatar.mouth(head); const top = waterAt(head.z), beneath = head.y + .02 < top; if (beneath === was) return; was = beneath; wet = 1; river.stir(head.x, head.z, beneath ? 1.6 : 2.2); village.crowd.bathers.spray.splash(head.x, top + .01, head.z, beneath ? 20 : 34, beneath ? .7 : 1, .17);
    sound('splash', beneath ? .5 : .75); if (beneath) { under.breathe(head.x, top - .10, head.z, 46, .34); sound('bubbles', .8); } else since = 0;
  }
  /** Beside them, low over the river; on the steps behind them, with the river beyond. `lens` is how far the camera has followed them down. */
  function look(dt) {
    if (phase === 'undress' || phase === 'dress') {
      const p = avatar.root.position, wide = camera.aspect < .8 ? 1.3 : 1, side = Math.cos(place.turn) > 0 ? 1 : -1; swing = clamp(swing + input.look.yaw, -1.2, 1.2); tilt = clamp(tilt + input.look.pitch, -.4, .7); const angle = place.turn + Math.PI - side * .62 + swing; goal.set(p.x + Math.sin(angle) * 3.3 * wide, 0, p.z + Math.cos(angle) * 3.3 * wide); goal.y = Math.max(p.y + 1.55 + tilt * 1.2, lowest(goal.x, goal.z) + .4, waterAt(goal.z) + .3); aim.set(p.x, p.y + .84, p.z);
      glide(eye.p, eye.v, goal, calm() ? 30 : 1.9, dt); glide(eye.t, eye.w, aim, calm() ? 30 : 2.4, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target); return;
    }
    const p = avatar.root.position, top = waterAt(p.z), wide = camera.aspect < .8 ? 1.35 : 1; lens += ((phase === 'rite' || phase === 'stand' ? smooth(.2, .9, deep) : 0) - lens) * (1 - Math.exp(-dt * 5.5)); swing = clamp(swing + input.look.yaw, -1.5, 1.35); tilt = clamp(tilt + input.look.pitch, -.4, .7);
    const out = phase === 'out', angle = (out ? -1.15 : -.50) + swing, far = (phase === 'in' ? 3.0 : out ? 4.6 : 2.75) * wide; goal.set(p.x + Math.sin(angle) * far, 0, p.z + Math.cos(angle) * far); const bed = lowest(goal.x, goal.z); goal.y = Math.max(bed + .16, out ? p.y + 2.0 : lerp(top + (phase === 'in' ? .95 : .40) + tilt * 1.2, top - .36, lens)); if (lens < .3) goal.y = Math.max(goal.y, top + .10); aim.set(p.x + (phase === 'in' ? 0 : .12), out ? p.y + 1.1 : lerp(p.y + 1.40, p.y + .56, lens), p.z);
    glide(eye.p, eye.v, goal, calm() ? 30 : phase === 'in' ? 1.7 : out ? 1.9 : 3.4, dt); if (phase === 'rite' || phase === 'stand') eye.p.y = lerp(eye.p.y, goal.y, 1 - Math.exp(-dt * 9)); else eye.p.y = Math.max(eye.p.y, waterAt(eye.p.z) + .28, lowest(eye.p.x, eye.p.z) + .3); glide(eye.t, eye.w, aim, calm() ? 30 : phase === 'in' ? 2.2 : 4.5, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  for (const name of ['cancel', 'tap', 'jump']) input.when(name, down => { if (!phase) return false; if (name === 'cancel') leave(); else if (name === 'tap') pad.tap(); return true; }, 12);
  return {
    ask, leave, group, get on() { return !!phase; }, get phase() { return phase; }, get deep() { return deep; }, get going() { return going; }, quit() { going = false; done(false); },
    /** Letting go of the ground to swim off: the clothes stay on the steps, and after the swim they are the way home. */
    swimOff() { off = attire.changed && ['in', 'rite', 'stand', 'out'].includes(phase); },
    /** Where the river is entered from, if somebody stands on the steps. */
    here(p) { return !phase && onGhat(p.x, p.z) && p.x < ghat.last + 1.5 ? { far: 1.2, words: 'Take a dip', act: ask } : null; },
    tell: () => phase && phase !== 'in' && !(phase === 'out' && deep < .05) ? { as: 'temple', phase: phase === 'undress' || phase === 'dress' ? 'change' : 'dip', t: Math.min(t, 60), want: DEVOUT.map(name => now[name]), open: [...want[0].toArray(), ...want[1].toArray()], palm, firm, bare: false } : null,
    /** `picture` is false while somebody else holds the camera. */
    update(dt, picture = true) {
      if (going && !walking.pending) going = false; damp += ((phase === 'dress' ? 0 : wet > 0 ? .4 + .6 * clamp(wet) : 0) - damp) * (1 - Math.exp(-dt * (phase === 'dress' ? 1 : 3))); avatar.soak(damp); if (off && !swims()) { off = false; if (ready()) { wet = 1; enter('out'); } else attire.restore('robes'); } if (!phase) { wet = Math.max(0, wet - dt / 95); return; } if (!ready()) { done(false); return; }
      const p = avatar.root.position; if (phase === 'undress') { if (change(dt)) { phase = 'in'; t = pace = 0; round = false; pad.say('The first step is the coldest.'); words(); } } else if (phase === 'dress') { if (change(dt)) { done(true); return; } } else if (phase === 'in') { t += dt; if (wade(...way(false), dt) && round) { phase = 'rite'; t = 0; pad.say('Palms together.'); words(); } } else if (phase === 'out') { if (deep > .05) body(dt); else if (wade(...way(true), dt) && round) clothe(); } else { if (input.move.far > .3 && phase === 'stand' && !wish) leave(); body(dt); }
      if (depth(p) > .5) wet = Math.max(wet, .5); surface(); if (picture) look(dt);
    },
  };
}
