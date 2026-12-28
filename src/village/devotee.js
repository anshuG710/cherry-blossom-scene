// The visitor at the temple. Whatever they do goes through the same rules as for everybody else (puja.js): the bell is
// counted and swung, the lamp burns the temple's oil, flowers fade, and the leaf lamp goes down the river with the others.
import * as THREE from 'three';
import { walkHeight } from '../navigation.js';
import { clamp, smooth } from './random.js';
import { inCourt, onGhat, sites, toLocal, shrine } from './plan.js';
import { places } from './spots.js';
import { guestOf, greet } from './guest.js';
import { has, put } from './market.js';
import { ring, lightLamp, offer, floatLamp, keeper, prayer, RACK } from './puja.js';
import { leafLamp } from './props.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), first = p => p.name.split(' ')[0];
const LONG = { ring: 2.6, light: 2.7, offer: 3.2, pray: 5.6, float: 4.4 }, NAMES = { ring: 'Ring the bell', light: 'Light a lamp', offer: 'Offer flowers', pray: 'Pray', float: 'Float a lamp' };
const AT = { ring: ['ghanta', ['bell']], light: ['diyo', ['lamp']], offer: ['mandir', ['pray', 'round']], pray: ['mandir', ['pray', 'round']], float: ['ghat', ['float', 'draw']] };
/** What can be gathered nearby when there is no garland in the bag. */
const GATHERED = ['a handful of fallen cherry petals', 'a few meadow flowers', 'three red maple leaves', 'a bel leaf from the keeper’s bowl'];

/** A hand whose fingers point along `f` and whose palm faces `n`. */
const facing = (s, f, n, into) => into.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().copy(n).multiplyScalar(-s), V().copy(f).negate(), V().crossVectors(V().copy(n).multiplyScalar(-s), V().copy(f).negate())));
/** How the hands are held, each time right and left: hanging, giving, or palm to palm. */
export const PALMS = [
  [-1, 1].map(s => facing(s, V(0, -1, .08).normalize(), V(-s, 0, 0), new THREE.Quaternion())),
  [-1, 1].map(s => facing(s, V(-s * .25, .05, .967).normalize(), V(0, .998, -.05).normalize(), new THREE.Quaternion())),
  [-1, 1].map(s => facing(s, V(0, .97, .243).normalize(), V(-s, 0, 0), new THREE.Quaternion())),
], [HANG, GIVE, UP] = PALMS;
/** Everything about the body here that follows what is being done. */
export const DEVOUT = ['kneel', 'lean', 'twist', 'tilt', 'nod', 'look', 'sway', 'brace'];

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
  if (kind === 'float') { floatLamp(w, 'visitor'); mine.floated = w.t; return w.festival?.kind === 'tihar' ? 'It turns by the steps once, then it follows the others down the river.' : 'It turns by the steps once, and then the river has it.'; }
  mine.prayed = w.t; k.came++; k.today++; if (here) { greet(w, here.id, .04); mine.tika = w.t; return `${first(here)} presses rice and red powder to your forehead. It itches a little.`; } if (k.aarti) return 'The lamps go round, and nobody speaks.';
  const ask = q && prayer(w, q); return ask?.for === 'rain' ? 'It is quiet. You catch yourself asking for rain, for the fields.' : k.water > .5 ? 'It is quiet. A drop falls on the stone, and then another.' : 'It is quiet. Bronze, brick, and the river below.';
}

export function makeDevotee({ world, village, avatar, walking, say, begin, tools, ready, others = () => [], muted = () => false }) {
  const T = village.temple, group = document.createElement('span'), buttons = {}; group.id = 'temple-tools'; group.hidden = true; tools.insertBefore(group, tools.querySelector('#walk-status'));
  for (const kind in NAMES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = NAMES[kind]; b.dataset.temple = kind; b.addEventListener('click', () => ask(kind)); group.append(b); buttons[kind] = b; }
  const wrists = [V(), V()], want = [V(), V()], hands = [new THREE.Quaternion(), new THREE.Quaternion()], spot0 = V(), a = V(), rest = s => V(s * .23, .92, .07), cup = leafLamp(); cup.visible = false; avatar.root.parent?.add(cup);
  let act = null, going = null, shown = null, since = 0, turnSum = 0, last = null; const now = { kneel: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, sway: 0, brace: 0, step: 0 };
  const floor = (x, z) => { avatar.root.localToWorld(a.set(x, 0, z)); return walkHeight(a.x, a.z) - avatar.root.position.y; };
  const taken = s => village.crowd.actors.some(q => q.here && Math.hypot(q.x - s.x, q.z - s.z) < .62) || others().some(o => Math.hypot(o.x - s.x, o.z - s.z) < .62);
  /** Walk to the right place, then do it. A second press on the bell pulls again. */
  function ask(kind) {
    if (act?.kind === 'ring' && kind === 'ring') { if (act.t > .9) { act.t = .55; act.done = false; } return; } if (act && !act.done) return;
    const [id, tags] = AT[kind], p = avatar.root.position, free = places()[id].spots.filter(s => tags.includes(s.tag) && !taken(s)).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z));
    if (!free.length) { say(kind === 'ring' ? 'Somebody is at the bell. Wait a moment.' : kind === 'light' ? 'Others are at the lamps. Wait a moment.' : 'There is no room just now. Wait a moment.'); return; } if (!walking.enabled) begin(); const s = free[0], start = () => { going = null; act = { kind, t: 0, done: false, spot: s }; spot0.copy(avatar.root.position); wrists.forEach((w, i) => w.copy(rest(i ? 1 : -1))); };
    if (Math.hypot(s.x - p.x, s.z - p.z) < .2) start(); else if (walking.goTo(s, start)) { going = kind; say(''); } else say('Come a little closer first.');
  }
  function stop() { act = shown = null; T.held.length = 0; cup.visible = false; avatar.grip(false); }
  /** Once round with the god on the right hand, or the other way. */
  function round(p) { const l = toLocal(sites.mandir, p.x, p.z), far = Math.max(Math.abs(l.x), Math.abs(l.z)); if (far > shrine.tiers[0][0] + 1.2 || far < 1.2) { last = null; turnSum = 0; return; } const at = Math.atan2(l.x, l.z); if (last !== null) turnSum += Math.atan2(Math.sin(at - last), Math.cos(at - last)); last = at; if (Math.abs(turnSum) < Math.PI * 1.94) return; const right = turnSum < 0; turnSum = 0; const g = guestOf(world), q = keeper(world); (g.temple ??= {}).round = right ? world.t : undefined; if (q && right) greet(world, q.id, .03); say(right ? 'Once round, with the god on your right hand, as it should be.' : 'Someone on the steps smiles, and draws a circle in the air the other way round.'); }
  const mark = new THREE.Mesh(new THREE.CircleGeometry(.0085, 10).scale(.8, 1.5, 1), new THREE.MeshStandardMaterial({ color: '#b3201c', roughness: .95, side: THREE.DoubleSide })); mark.visible = false; avatar.brow(mark);
  return {
    ask, stop, group,
    /** What the place where somebody stands is for, if anything. */
    here(p) { let best = null; if (!group.hidden) for (const kind of ['ring', 'light', 'pray', 'float']) if (!buttons[kind].hidden) for (const s of places()[AT[kind][0]].spots) { const far = Math.hypot(s.x - p.x, s.z - p.z); if (AT[kind][1].includes(s.tag) && far < 1.8 && (!best || far < best.far) && !taken(s)) best = { far, words: NAMES[kind], act: () => ask(kind) }; } return best; },
    /** What friends need to see the same: goals, not positions (company/wire.js). */
    tell: () => act && shown ? { as: 'temple', phase: act.kind, t: act.t, want: DEVOUT.map(name => now[name]), open: [...want[0].toArray(), ...want[1].toArray()], ...shown } : null,
    get busy() { return !!act; }, get going() { return going; },
    /** After walking has set the body for this frame. */
    update(dt) {
      if (going && !walking.pending) going = null;
      const p = avatar.root.position, on = ready() && avatar.root.visible; if ((since += dt) > .2) {
        since = 0; const court = on && inCourt(p.x, p.z, .8), steps = on && onGhat(p.x, p.z), dusk = world.now.hour > 17 || world.now.hour < 5; group.hidden = !court && !steps; document.body.classList.toggle('at-temple', !group.hidden); for (const k in buttons) buttons[k].hidden = k === 'float' ? !dusk : !court; if (on) round(p); else last = null; const t = guestOf(world).temple?.tika; mark.visible = t !== undefined && world.t >= t && world.t - t < 600;
      }
      if (!act) return; if (!on || Math.hypot(p.x - spot0.x, p.z - spot0.z) > .08) { stop(); return; }
      act.t += dt; const { kind, t, spot } = act, L = LONG[kind], k = smooth(0, .7, t) * (1 - smooth(L - .6, L, t)), root = avatar.root; root.rotation.y += Math.atan2(Math.sin(spot.turn - root.rotation.y), Math.cos(spot.turn - root.rotation.y)) * Math.min(1, dt * 9); root.updateWorldMatrix(true, false);
      Object.assign(now, { kneel: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, sway: 0, brace: 0 }); want.forEach((w, i) => w.copy(rest(i ? 1 : -1))); let open = [HANG[0], HANG[1]], fist = false; T.held.length = 0; cup.visible = false; const say1 = line => { if (line) say(line); };
      if (kind === 'ring') { const e = T.big.end; if (e) { T.root.localToWorld(a.lerpVectors(T.big.neck, e, .42)); root.worldToLocal(a); a.y -= .02; a.z -= .03; want[0].lerp(a, k); } now.nod = -.12 * k; now.lean = .10 * k; now.twist = .12 * k; T.big.guest = k > .6; if (!act.done && t > .75) { act.done = true; const line = devote(world, kind); say1(muted() ? 'The bell swings, but nature sounds are off. The leaf button at the top turns them on.' : line); } fist = k > .55; }
      else if (kind === 'light') { want[0].lerp(V(-.12, 1.12 + .06 * k, .47), k); want[1].lerp(V(.08, 1.08, .36), k * .8); open = [GIVE[0], GIVE[1]]; now.lean = .18 * k; now.nod = .16 * k; if (!act.done && t > .3) { root.localToWorld(a.set(-.10, 1.19 + .06 * k, .60)); T.held.push(a.clone()); } if (!act.done && t > 1.7) { act.done = true; say1(devote(world, kind)); } }
      else if (kind === 'offer') { want[0].lerp(V(-.085, 1.10 - .20 * smooth(.9, 1.6, t), .46), k); want[1].lerp(V(.085, 1.10 - .20 * smooth(.9, 1.6, t), .46), k); open = GIVE; now.lean = (.12 + .32 * smooth(.8, 1.6, t)) * k; now.nod = .22 * k; if (!act.done && t > 1.6) { act.done = true; say1(devote(world, kind)); } }
      else if (kind === 'float') { const down = smooth(.4, 1.4, t) * (1 - smooth(L - 1.1, L - .1, t)); now.kneel = .62 * down; now.lean = .62 * down + .1 * k; now.nod = .12 * k; const y = 1.02 - .52 * down; want[0].lerp(V(-.09, y, .44 + .10 * down), k); want[1].lerp(V(.09, y, .44 + .10 * down), k); open = GIVE; if (!act.done) { root.localToWorld(cup.position.set(0, y + .035, .60 + .10 * down)); cup.visible = k > .3; if (cup.visible) T.held.push(cup.position.clone().setY(cup.position.y + .035)); if (t > 2.0) { act.done = true; cup.visible = false; say1(devote(world, kind)); } } }
      else { const bow = smooth(1, 2, t) * (1 - smooth(3.6, 4.6, t)); want[0].lerp(V(-.028, 1.25 - .05 * bow, .27 + .11 * bow), k); want[1].lerp(V(.028, 1.25 - .05 * bow, .27 + .11 * bow), k); open = UP; now.lean = .05 * k + .26 * bow; now.nod = .10 * k + .34 * bow; if (!act.done && t > 3.4) { act.done = true; say1(devote(world, kind)); } }
      wrists.forEach((w, i) => w.lerp(want[i], 1 - Math.exp(-dt * 11))); for (const i of [0, 1]) hands[i].copy(HANG[i]).slerp(open[i], clamp(k * 1.3)); avatar.angle(now, wrists, kind === 'float' ? (x, z) => Math.min(.06, floor(x, z)) : floor, hands, 0); avatar.grip([fist, false]); shown = { palm: Math.max(0, PALMS.findIndex(p => p[0] === open[0])), firm: clamp(k * 1.3), bare: fist }; if (t >= L) stop();
    },
  };
}
