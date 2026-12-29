// Supper by the river: the visitor carries the pail to the fire, lights it, says how many of the catch to grill and what goes on them,
// seasons them by hand, puts them on bamboo skewers around the flames, turns them once and eats them to the bones. The rest stay in the
// pail, for later or for a swap in the village. How a fish browns is decided in roast.js by the heat that reaches each of its flanks from
// the fire of hearth.js; how it is eaten, in mouthfuls.js.
import * as THREE from 'three';
import { build } from './performance.js';
import { ground } from './landscape.js';
import { hearth, atFire, seatYaw } from './places.js';
import { walkHeight } from './navigation.js';
import { makeSkewers, mirrored, slotAngle, plainTime, BARE, NEAR, PLENTY } from './skewers.js';
import { hurry } from './mouthfuls.js';
import { makeBoards, inWords, PLAIN, SALT } from './seasoning.js';
import { PAIL } from './pail.js';
import { VARIETIES } from './angling.js';
import { newRoast, roast, turnOver, advice, verdict } from './roast.js';
import { spring, glide } from './springs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils;
const SWING = [0, 1.15, 0];                                    // how much farther round the camera goes for each place, so that nobody kneels before it

const STILL = { kneel: 1, lean: .16, twist: 0, tilt: 0, look: 0, nod: .26, brace: 0, sway: 0, step: 0 };
/** Everything about a kneeling cook's pose that follows a spring. */
export const KNEEL = Object.keys(STILL);

const article = (kind, mix) => mix && /^[AEIOU]/.test(VARIETIES[kind]) ? 'an' : 'a';
/** A fish by name and what was on it. */
export const named = (kind, mix) => mix ? `${VARIETIES[kind]} with ${inWords(mix)}` : `plain ${VARIETIES[kind]}`;

export function makeCookout({ scene, avatar, fire, pail, stream, pad, walking, camera, controls, sound = () => {}, begin = () => {}, still = () => false, fish = () => {}, taken = () => [], guest = () => null, by = () => null, dress = () => {}, give = () => {}, full = () => {} }) {
  const button = document.getElementById('fire-toggle'), { say } = pad;
  const skewers = makeSkewers(scene, avatar, { cue: (kind, much = 1) => kind === 'drop' ? embers() : sound(kind, much), steam: at => fire.wisp(at.x, at.y, at.z, .20, .95), dress });
  makeBoards(scene, NEAR);
  let phase = 'idle', t = 0, seconds = 0, quick = 5, steer = false, spin = 0, eaten = 0, mine = null, next = null, puff = 0, told = '', asked = false, fed = false, low = false, raining = 0, seat = 0, handed = 0, portion = 1, due = 0, meal = false, mix = SALT, onto = PLAIN;
  const served = [], warm = { left: 0, right: 0 }, S = V(), a = V(), b = V(), c = V();
  const eye = { p: V(), v: V(), t: V(), w: V() }, from = V(), turning = { from: 0, off: 0 };
  let pot = null;
  /** The place at the fire, and with it where the pail stands and which way one kneels. */
  function takePlace(i) { seat = i; const p = atFire(seat, 0, -NEAR); S.set(p.x, ground(p.x, p.z), p.z); pot = atFire(seat, .60, -NEAR + .12); for (const item of served) item.seat = seat; }
  takePlace(0);
  /** Back to where the own skewers stand if that place is still free, or else to the first that is. */
  function choose() { const busy = taken(), free = [0, 1, 2].filter(i => !busy.includes(i)); if (!free.length) return false; takePlace(served.length && free.includes(seat) ? seat : free[0]); return true; }
  const names = KNEEL, want = { ...STILL }, now = {}, rate = {}, open = [V(), V()], openWant = [V(), V()];
  const local = (point, into) => avatar.root.worldToLocal(into.copy(point)), world = (x, y, z, into) => avatar.root.localToWorld(into.set(x, y, z)), floor = (x, z) => { world(x, 0, z, c); return ground(c.x, c.z) - avatar.root.position.y; };
  const rest = (over = {}) => Object.assign(want, STILL, over), idle = () => { openWant[0].set(-.17, .50, .34); openWant[1].set(.17, .60, .36); };
  const labels = { fetch: '…', lift: '…', carry: '…', settle: '…', light: '…', choose: 'Grill', season: 'Season', skewer: '…', grill: 'Turn', turn: '…', eat: 'Next bite', stoke: '…', sit: 'Add wood' };
  function enter(to) { phase = to; t = 0; if (labels[to]) pad.label(labels[to]); pad.offer(''); if (to !== 'choose') pad.count(0); if (to !== 'season') pad.season(null); if (to !== 'grill') { pad.ring(0); pad.note(''); } pad.mark('cooking', to === 'grill'); }

  // ── Coming and going ──
  function start() {
    if (phase !== 'idle') return; if (!choose()) return full(); begin(); button.textContent = pad.short ? 'Stop' : 'Leave fire'; button.setAttribute('aria-pressed', 'true'); document.body.classList.add('angling'); pad.claim(hand); steer = false; asked = meal = false; due = 0;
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
    walking.set(false); from.copy(avatar.root.position); turning.from = avatar.root.rotation.y; turning.off = seatYaw(seat); still0(); for (const name of names) now[name] = name === 'kneel' ? 0 : STILL[name]; hang(); if (pail.carried) open[1].copy(avatar.palm);
    enter('settle'); say(''); eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); steer = true;
  }
  /** Up and away. What is on the skewers stays there; the fire burns on for a while. */
  function cancel(message = '') {
    if (phase !== 'idle') {
      if (pail.carried) { world(.42, 0, .10, a); pail.set(a.x, walkHeight(a.x, a.z), a.z, avatar.root.rotation.y); } if (next) next.body.strewn = null; if (next?.body.pool) { next.body.mix = PLAIN; served.splice(served.indexOf(next), 1); } else if (next) { skewers.plant(next, 1); next.stick = next.planted = true; next.push = 0; } if (mine) finish(); avatar.free = false; skewers.letGo(); avatar.walk(0, false);
      if (['fetch', 'carry'].includes(phase) && walking.pending) walking.goTo(null); pad.leave(hand); say(message); button.textContent = 'Fire'; button.setAttribute('aria-pressed', 'false'); document.body.classList.remove('angling');
    } else if (message) say(message);
    phase = 'idle'; next = mine = null; steer = false;
  }

  // ── Fish and skewers ──
  const waiting = () => served.filter(item => item !== mine && !item.given), done = item => Math.min(item.roast.left, item.roast.right);
  function finish() { const i = served.indexOf(mine); if (i >= 0) served.splice(i, 1); stream.remove(mine.body); mine = null; skewers.letGo(); }
  const cooked = item => done(item) > .7, toShare = () => waiting().length > 1 || eaten ? waiting().filter(item => item !== next && cooked(item)).sort((x, y) => done(y) - done(x))[0] : null; // the first one is the cook's own

  /** What is left goes into the fire. */
  function embers() { sound('sizzle', .8); sound('wood', .3); for (let i = 0; i < 3; i++) fire.wisp(hearth.x + (i - 1) * .06, ground(hearth.x, hearth.z) + .18, hearth.z, .30, .6); }

  // ── How many ──
  /** Fish that could go on the fire now: they swim in the pail beside it, and there is a place for a skewer. */
  const supply = () => Math.hypot(pail.root.position.x - hearth.x, pail.root.position.z - hearth.z) < 2.2 ? Math.min(pail.kept.length, PLENTY - served.length) : 0, helping = () => Math.min(portion, supply());
  /** Ask how many to grill, if there are any. The last answer is remembered. */
  function ask() { if (!supply()) return after(); enter('choose'); told = ''; count(); }
  function count() {
    const most = supply(), n = helping(), stay = pail.kept.length - n; pad.label(stay ? `Grill ${n}` : n === 1 ? 'Grill it' : `Grill all ${n}`); pad.offer('Keep to trade'); pad.note(stay ? `${stay} left to trade` : 'none left to trade');
    pad.count(n, most, to => { portion = to; count(); });
  }

  // ── What goes on them ──
  /** Asked once for all that go on the fire together; the last answer is remembered. */
  function flavour() { enter('season'); told = ''; taste(); }
  function taste() { const n = due; pad.label(!mix ? 'Plain' : n > 1 ? `Season ${n}` : 'Season it'); pad.offer(mix ? 'Skip' : ''); pad.note(''); pad.season(mix, to => { mix = to; taste(); }); }
  function strew(what) { onto = what; prepare(); }

  // ── The button ──
  const hand = {
    holds: () => false,
    press(down) {
      if (!down) return;
      if (phase === 'sit' && t > .5) stoke();
      else if (phase === 'choose') { if (t > .5) { due = helping(); flavour(); } }
      else if (phase === 'season') { if (t > .35) strew(mix); }
      else if (phase === 'eat') t = hurry(skewers.mealOf(mine), t);                                                        // too hungry to chew for long
      else if (phase === 'grill') { if (served.every(item => ['ready', 'late'].includes(advice(item.roast)) && Math.min(item.roast.left, item.roast.right) > .7) || eaten) eat(); else turnAll(); }
    },
    /** The key for what is close by counts up here, and begins again at one; among the seasonings it takes or leaves the one that is marked. */
    more() { if (phase === 'season') { pad.pick(); return true; } if (phase !== 'choose' || supply() < 2) return false; portion = helping() % supply() + 1; count(); return true; },
    other() { if (phase === 'sit') { meal = false; supply() ? ask() : fish(); } else if (phase === 'choose') { asked = false; after(); } else if (phase === 'season') { if (t > .35) strew(PLAIN); } else if (phase === 'grill') { const what = pad.root.querySelector('#fish-other').textContent; if (what === 'Turn') turnAll(); else if (what === 'Add wood') stoke(); else if (what === 'Share') share(); else eat(); } },
  };
  function turnAll() { enter('turn'); spin = 0; for (const item of served) { item.was = item.phi; turnOver(item.roast); } sound('wood', .4); }
  function eat() { mine = waiting().sort((x, y) => done(y) - done(x))[0]; if (!mine) return; enter('eat'); mine.start = null; say(''); }
  /** One of the own fish for a friend at the fire who has none. It leaves the fire once they have taken it. */
  function share() { const item = toShare(), who = guest(); if (!item || !who) return; item.given = true; handed = 4; say(`You hold out ${article(item.body.species, item.body.mix)} ${named(item.body.species, item.body.mix)} to ${who.name}…`); give(who.id, { kind: item.body.species, length: item.body.length, mix: item.body.mix, left: item.roast.left, right: item.roast.right, at: item.body.position.toArray() }); }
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
      if (pail.carried) { const y = ground(pot.x, pot.z); a.set(pot.x, y, pot.z); local(b.copy(a).add(c.set(0, PAIL.bar + .07, 0)), openWant[1]); if (t > .75) { pail.set(a.x, y, a.z, seatYaw(seat)); sound('wood', .6); sound('splash', .12); } }
      if (t > 1.5) fire.level < .35 ? enter('light') : ask();
    },
    // A match under the kindling; the flames do the rest.
    light() {
      quick = 5; rest({ lean: t < 2.0 ? .66 : .22, nod: t < 2.0 ? .45 : .30, sway: t < .8 ? Math.sin(seconds * 24) * .003 : 0 }); idle(); if (t < 1.9) { openWant[0].set(-.07, .26, .66); openWant[1].set(.10, .30, .60); }
      if (t > .55 && !asked) { asked = true; sound('match'); say('Lighting the fire…'); } if (t > 1.25 && !fire.burning) fire.light(); if (t > 3.0) { asked = false; ask(); }
    },
    season() {
      quick = 4; rest({ lean: .20, twist: -.20, look: -.26 + .10 * Math.sin(seconds * .31), nod: .34 }); idle(); avatar.feel({ open: .8, eyeY: .5 }); if (told) return; told = 'season'; say(`What goes on ${due > 1 ? 'them' : 'it'}? Take as many as you like, or nothing at all.`);
    },
    choose() {
      quick = 4; rest({ lean: .14, twist: .16, look: .18 + .10 * Math.sin(seconds * .27), nod: .26 }); idle(); if (told || meal && t < 3.5) return; told = 'choose'; const n = pail.kept.length;             // what the last one tasted like is read first
      say(served.length ? `${served.length === 1 ? 'One is' : `${served.length} are`} on the fire already. How many more?` : n === 1 ? `${meal ? 'One more' : 'One fish'} in the bucket. Grill it, or keep it to trade in the village?` : `${n} ${meal ? 'more' : 'fish'} in the bucket. How many go on the fire? The rest stay in the bucket to trade.`);
    },
    skewer(dt) {
      const item = next, u = plainTime(item, t); quick = 6; idle();
      if (t < .55) { rest({ lean: .46, twist: .55, look: .35, nod: .5 }); local(pail.root.position, a); openWant[1].set(a.x - .02, PAIL.water + .12 + a.y, a.z); openWant[0].set(a.x - .20, PAIL.rim + .16 + a.y, a.z + .06); return; }
      if (item.body.pool) { pail.take(item.body); item.body.pool = null; sound('splash', .35); sound('flap', .3); }
      if (u > 1.0 && !item.stick) sound('bite'); skewers.thread(item, u);
      rest({ lean: u < 1.35 ? .20 : .58, twist: u < .9 ? .25 : u < 1.35 ? 0 : slotAngle(item) * .35, nod: .5, look: u < 1.35 ? 0 : slotAngle(item) * .3 });
      local(item.body.position, a); if (u < 1.9) { openWant[1].set(a.x + .10, a.y - .02, a.z - .10); openWant[0].set(a.x - .13, a.y - .04, a.z - .08); if (u > 1.45) { openWant[0].set(a.x - .06, a.y - .16, a.z - .11); openWant[1].set(a.x + .09, a.y - .12, a.z - .13); } }
      const strewing = skewers.season(item, t, dt, openWant); if (strewing) { quick = 7; rest({ lean: .24 + .10 * strewing.dip, twist: -.30 * strewing.dip, look: -.32 * strewing.dip + .12 * (.5 - strewing.along), nod: .50 }); avatar.feel({ open: .8, eyeY: .6 }); }
      if (u > 1.9 && !item.planted) { item.planted = true; sound('wood', .35); sound('sizzle', .6); skewers.plant(item, 1); } if (u > 2.05) { next = null; prepare(); }
    },
    grill(dt) {
      quick = 4; rest({ lean: .18 + .02 * Math.sin(seconds * .7), look: .12 * Math.sin(seconds * .23), nod: .32 }); idle(); const hints = served.map(item => advice(item.roast)), most = Math.max(...served.map(item => item.roast[item.roast.facing])), ready = hints.every(h => h === 'ready' || h === 'late') && served.every(item => done(item) > .7);
      pad.label(eaten ? 'Eat another' : ready ? 'Eat' : 'Turn'); const cold = low = fire.level < (low ? .48 : .34); pad.offer(cold ? 'Add wood' : guest() && toShare() ? 'Share' : eaten || ready ? 'Turn' : served.some(item => done(item) > .3) ? 'Eat now' : ''); pad.ring(most / 2, 0); pad.root.style.setProperty('--done', most.toFixed(3)); pad.note(most < .8 ? 'pale' : most < 1.45 ? 'golden' : most < 1.7 ? 'dark!' : 'burnt');
      const news = cold ? 'cold' : hints.includes('late') ? 'late' : ready ? 'ready' : hints.every(h => h === 'turn' || h === 'ready') ? 'turn' : 'wait';
      if (news !== told) { told = news; say(news === 'cold' ? 'The fire is burning low. It needs wood.' : news === 'late' ? 'It is getting too dark! Turn them or take one.' : news === 'ready' ? 'Golden on both sides. Supper is ready!' : news === 'turn' ? 'Golden! Turn them over.' : served.some(item => done(item) > .3 || item.roast.right > .5) ? 'Now the other side…' : raining > .4 ? 'The rain keeps the fire small. This will take a while.' : 'The skin is still pale. Let it sizzle.'); }
    },
    turn(dt) {
      quick = 6; rest({ lean: .56, nod: .4 }); idle(); const n = served.length, i = Math.min(n - 1, Math.floor(t / .30)), item = served[i]; local(item.body.position, a); openWant[0].set(a.x - .03, Math.max(.16, a.y - .22), a.z - .12); if (n > 1) { local(served[Math.min(n - 1, i + 1)].body.position, b); openWant[1].set(b.x + .02, Math.max(.16, b.y - .22), b.z - .12); }
      served.forEach((one, j) => { one.phi = one.was + Math.PI * rise(t, .15 + j * .30, .55 + j * .30); }); if (Math.floor(t / .30) !== Math.floor((t - dt) / .30) && i < n) sound('sizzle', 1); if (t > .75 + n * .30) { for (const one of served) one.phi = one.was + Math.PI; after(); }
    },
    eat(dt) {
      idle(); openWant[1].set(.16, .50, .36); const k = skewers.feast(mine, t, dt, openWant); quick = k.near > .5 || k.tug > 0 ? 8 : 5; pad.label(k.bites < skewers.mealOf(mine).count ? 'Next bite' : '…');
      // Between two bites the eyes wander: to what is left, to the fire, to whoever sits near.
      const seen = k.gaze === 'friend' ? by() : null; let look = 0, nod = k.gaze === 'friend' && !seen || k.gaze === 'fire' ? .20 : .30; if (seen) { local(seen, a); look = clamp(Math.atan2(a.x, a.z), -1.1, 1.1); nod = clamp(Math.atan2(1.02 - a.y, Math.hypot(a.x, a.z)), -.3, .4); }
      rest({ lean: t < .45 ? .58 : .10 + .09 * k.near + .46 * k.drop * (t < skewers.mealOf(mine).drop + .7 ? 1 : 0), nod: (t < .45 ? .4 : lerp(.20, .12, k.near) + (nod - .20) * k.heed) + k.nod - .06 * k.tug, look: look * k.heed + k.shake, tilt: .05 * k.near + .03 * Math.sin(t * .8) * (1 - k.near) });
      if (t > skewers.mealOf(mine).end) { say(`${named(mine.body.species, mine.body.mix).replace(/^./, c => c.toUpperCase())}, ${verdict(mine.roast)}`.replace(/([^.!])$/, '$1.')); eaten++; meal = true; finish(); served.length ? after() : ask(); }
    },
    // A log from the pile behind, laid on with the right hand.
    stoke() {
      quick = 6; idle(); const reach = t < .55; rest(reach ? { lean: .30, twist: -.45, look: -.5, nod: .4 } : { lean: t < 1.35 ? .60 : .15, nod: .36 }); if (reach) openWant[0].set(-.42, .34, .10); else if (t < 1.35) openWant[0].set(-.05, .42, .58);
      if (t > .95 && !fed) { fed = true; const cold = !fire.burning; fire.feed(); if (cold) fire.light(); sound('wood', 1); say(cold ? 'A few twigs, and it catches again.' : 'A fresh log. It hisses, then the flames take hold.'); }
      if (t > 1.8) { asked = true; after(); }
    },
    sit() { quick = 4; rest({ lean: .10, look: .16 * Math.sin(seconds * .21), nod: .18 }); idle(); openWant[0].z += .22 * rise(fire.level, .2, .6); openWant[1].z += .20 * rise(fire.level, .2, .6); openWant[0].y += .14; openWant[1].y += .06; const some = supply(); if (t > .6 || eaten) pad.offer(some ? 'Grill fish' : 'Go fishing'); if (!asked) { asked = true; if (some) say(`${some === 1 ? 'The fish stays' : `The ${some} fish stay`} in the bucket. Swap ${some === 1 ? 'it' : 'them'} at a stall in the village, or grill ${some === 1 ? 'it' : 'some'} later.`); else if (!eaten) say(pail.root.visible ? 'The bucket is empty. Warm your hands, or go and catch some supper.' : 'Warm your hands, or go and catch some supper.'); } },
  };
  /** The next of those asked for out of the pail, or on to the grilling. */
  function prepare() {
    if (due > 0 && supply()) { due--; const body = pail.kept[0], used = served.map(item => item.slot); next = { body, seat, slot: [0, 1, 2, 3, 4].find(i => !used.includes(i)), phi: 0, roast: newRoast(body.length) }; next.phi = served.length && served[0].roast.facing === 'right' ? Math.PI : 0; if (next.phi) next.roast.facing = 'right'; served.push(next); eaten = 0; body.mix = onto; body.strewn = onto ? BARE : null; body.meal = null; enter('skewer'); const words = inWords(onto); say(`${VARIETIES[body.species]}, ${body.length} cm. ${words ? `${words[0].toUpperCase()}${words.slice(1)}` : 'Plain'}, and on to the skewer.`); return; }
    after();
  }

  function frame(dt) {
    seconds += dt; t += dt; parts[phase](dt); if (phase === 'idle' || phase === 'fetch' || phase === 'carry') return;
    for (const name of names) spring(now, rate, name, want[name], quick, dt); for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * (skewers.holding && !i ? 34 : phase === 'skewer' ? 13 : 8)));
    avatar.root.updateWorldMatrix(true, false); if (pail.carried) avatar.palm.copy(open[1]); avatar.free = ['sit', 'choose', 'season', 'grill'].includes(phase); avatar.angle(now, open, floor, [skewers.hands[0], !pail.carried && skewers.hands[1]], 0, skewers.hang);
  }
  function look(dt) {
    if (!steer || still()) return; const tall = camera.aspect < .8, near = ['season', 'skewer'].includes(phase), eating = phase === 'eat'; const at = (l, f, y, into, far = 0) => { l *= mirrored(seat); const c = Math.cos(far), s = Math.sin(far), p = atFire(seat, l * c - f * s, f * c + l * s); return into.set(p.x, S.y + y, p.z); };
    // While they eat one sits across from them, near enough to see it.
    if (eating) { at(seat === 1 ? .46 : .64, seat === 1 ? .12 : .02, seat === 1 ? 1.24 : 1.12, a); at(.02, -.82, tall ? .94 : camera.aspect > 1.9 ? 1.05 : 1.0, b); } else if (near) { at(tall ? .98 : seat === 2 ? .80 : .92, tall ? .10 : seat === 2 ? .20 : .02, tall ? 1.18 : 1.10, a, SWING[seat]); at(.04, tall ? -.72 : -.66, tall ? .80 : .82, b); } else { at(tall ? 1.95 : 1.66, tall ? .16 : -.02, tall ? 1.42 : 1.10, a, SWING[seat]); at(.10, tall ? -.36 : -.38, tall ? .55 : .48, b); }
    a.sub(b).multiplyScalar(.60 / Math.tan(camera.fov * Math.PI / 360) * (eating ? tall ? .96 : camera.aspect > 1.9 ? .86 : .76 : near ? tall ? 1.06 : .92 : 1.0)).add(b);                  // a longer lens stands farther back
    glide(eye.p, eye.v, a, 1.9, dt); glide(eye.t, eye.w, b, 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  controls.addEventListener('start', () => { steer = false; });
  button.addEventListener('click', () => { if (!avatar.root.visible) return; if (phase === 'idle') start(); else cancel('The fire burns on for a while.'); });

  return {
    get active() { return phase !== 'idle'; }, get busy() { return !['idle', 'sit'].includes(phase); }, get phase() { return phase; }, get state() { return { phase, t, served, mine, eaten, now, S }; }, start, cancel, press: on => hand.press(on), other: () => hand.other(),
    get seat() { return seat; }, get settled() { return !['idle', 'fetch', 'lift', 'carry'].includes(phase); },
    /** Somebody else has got to this place first: on to the next. */
    makeWay() { if (phase === 'idle' || this.settled) return; if (!choose()) { cancel(); return full(); } if (phase === 'carry') { walking.goTo(null); carry(); } },
    /** A fish from a friend's skewer, straight into the hand of someone who sits here without one. */
    receive(gift, name) {
      if (!['sit', 'choose', 'season'].includes(phase) || served.length) return false; due = 0; const body = Object.assign(stream.add(gift.kind, gift.length), { mix: gift.mix ?? SALT }), item = { body, seat, slot: 0, phi: 0, roast: newRoast(gift.length), stick: true, planted: true }; Object.assign(item.roast, { left: gift.left, right: gift.right }); body.left = gift.right; body.right = gift.left; body.vigour = 0; body.bend = -.040; skewers.plant(item, 1);
      served.push(item); eaten = 0; eat(); item.from = a.fromArray(gift.at).clone(); say(`${name} hands you ${article(gift.kind, body.mix)} ${named(gift.kind, body.mix)} from the fire. Enjoy it!`); return true;
    },
    /** They have taken it. */
    given(name) { const i = served.findIndex(item => item.given); if (i < 0) return; const [item] = served.splice(i, 1); stream.remove(item.body); handed = 0; sound('wood', .3); say(`${name} takes the ${VARIETIES[item.body.species]}. Enjoy your meal together!`); if (phase === 'grill' && !served.length) { asked = true; after(); } },
    /** What friends need to see the same: goals, not positions (company/wire.js). To them, whoever still counts fish or looks at the spices just sits there. */
    tell() { return { act: phase === 'idle' ? null : { as: 'cook', phase: phase === 'choose' || phase === 'season' ? 'sit' : phase, t, want: names.map(name => want[name]), quick, open: [...openWant[0].toArray(), ...openWant[1].toArray()], seat, bare: phase === 'eat' && skewers.holding }, supper: served.length ? { seat, fish: served.map(item => ({ kind: item.body.species, length: item.body.length, mix: item.body.mix, slot: item.slot, left: item.body.left, right: item.body.right, phi: phase === 'turn' ? item.was + Math.PI : item.phi, bites: item.body.bites, at: item === next && !item.planted ? 1 : item === mine ? 2 : 0 })) } : null }; },
    update(dt, rain = 0) {
      if (!dt) return; raining = rain; if (handed > 0 && (handed -= dt) <= 0) for (const item of served) item.given = false; if (phase !== 'idle') { frame(dt); look(dt); fire.tend(); }
      // The fire goes on cooking while nobody looks.
      const share = (eaten || phase === 'eat' ? .10 : 1) * (phase === 'turn' ? .6 : 1); puff -= dt;
      for (const item of served) {
        if (item === next && !item.planted || item === mine) continue; skewers.plant(item, 1); a.set(1, 0, 0).applyQuaternion(item.body.quaternion); const p = item.body.position;
        warm.left = fire.heatOn(p, a.x, a.y, a.z) * share; warm.right = fire.heatOn(p, -a.x, -a.y, -a.z) * share; roast(item.roast, dt, warm);
        if (puff < 0 && item.roast.steam > .1 && Math.random() < .5) fire.wisp(p.x, p.y + .06, p.z, .16 + .30 * item.roast.steam, item.roast[item.roast.facing] > 1.45 ? .35 : .95);
      } if (puff < 0) { puff = .22; if (served.some(item => item.roast.steam > .15) && Math.random() < .28) { const far = camera.position.distanceTo(a.set(hearth.x, S.y + .4, hearth.z)); sound('sizzle', 1 / (1 + (far / 5) ** 2)); } }
      for (const item of served) { item.body.left = item.roast.right; item.body.right = item.roast.left; if (item.stick) item.body.vigour = 0; }
      skewers.draw(served); skewers.crumbs.fall(dt);
    },
  };
}
