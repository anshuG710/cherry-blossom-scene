// Talking with the visitor: whoever is spoken to stops, turns round and stays until goodbye, and then goes on as before.
import assert from 'node:assert/strict';
import { createWorld, startFire } from '../src/village/world.js';
import { attend, answer, part, PATIENCE } from '../src/village/visit.js';
import { ease, speaking } from '../src/village/chatter.js';
import { sayHello, busyWith } from '../src/village/talk.js';
import { isChild } from '../src/village/people.js';

const RATE = 24, FRAME = .5 / RATE, by = (w, id) => w.people.find(p => p.id === id), far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
/** Seconds as somebody watches them pass. */
const watch = (w, seconds, each = () => {}) => { for (let i = Math.round(seconds * RATE); i > 0; i--) { w.advance(FRAME); each(); } };
const until = (w, seconds, done) => { for (let i = Math.round(seconds * RATE); i > 0; i--) { if (done()) return true; w.advance(FRAME); } return done(); };
const morning = (seed, hour = 9.5) => { const w = createWorld(seed); w.climate.pinned = 'clear'; w.advance(1440 + hour * 60 - w.t); return w; };
const walkers = w => w.people.filter(p => p.moving && !p.hidden && !p.away && p.path.length > 3);

{ // Somebody on their way stops, stays through several questions and long silences, and walks on to where they were going.
  let met = 0; for (const seed of [2, 5, 9]) {
    const w = morning(seed); until(w, 60, () => walkers(w).length > 0); const p = walkers(w)[0]; assert(p, 'somebody is on their way'); const plan = p.plan, goal = [p.toX, p.toZ], left = p.left;
    assert(attend(w, p)); answer(w, p, sayHello(w, p, 0)); watch(w, 2.2); const at = { x: p.x, z: p.z }; assert(!p.moving && p.pose === 'stand', `${p.id} stands`); assert.match(busyWith(w, p), /word with you/);
    for (let i = 1; i < 5; i++) { answer(w, p, sayHello(w, p, i)); watch(w, 16, () => { assert(far(p, at) < 1e-6 && !p.moving && p.talk === 'guest' && !p.chat && ease(w, p) === null, `${p.id} stays and listens`); }); }
    assert.equal(p.plan, plan, 'the plan waits'); assert.equal(p.left, left); const last = part(w, p); assert(last && speaking(w, p)?.to === 'guest', 'a last word'); assert(p.visit, 'said standing still'); w.advance(FRAME); assert(far(p, at) < 1e-6);
    assert(until(w, 12, () => !p.visit), 'then they are free'); assert.deepEqual([p.toX, p.toZ], goal); assert(until(w, 12, () => far(p, at) > 1), `${p.id} goes on`); assert.equal(p.talk, null); met++;
  } assert.equal(met, 3);
}
{ // Work is laid down and taken up again; whoever sits stays seated; nobody loses their spot.
  const w = morning(4, 10), busy = w.people.filter(p => p.doing && !p.hidden && !p.away && p.plan.kind === 'work' && !['stand', 'sit', 'fish', 'talk'].includes(p.pose)), sat = w.people.filter(p => p.doing && !p.hidden && p.pose === 'sit'); assert(busy.length > 3, `${busy.length} at work`);
  let asked = 0; for (const p of [...busy, ...sat]) { if (!p.doing || p.hidden || asked > 9 && p.pose !== 'sit') continue; asked++; const pose = p.pose, spot = p.spot, left = p.left, plan = p.plan; assert(attend(w, p)); answer(w, p, 'Hello.'); watch(w, 6); assert(['stand', 'sit', 'floor', 'fish'].includes(p.pose), p.pose); if (pose === 'sit') assert.equal(p.pose, 'sit'); assert(p.doing && p.spot === spot && p.left === left && p.plan === plan); part(w, p); assert(until(w, 9, () => !p.visit)); if (p.plan === plan && p.left === left) assert.equal(p.pose, pose, `${p.id} is back at it`); } assert(asked > 4, `${asked} asked`);
}
{ // They do not stand there dumb: a silence is filled, but not for ever, and nothing is said twice.
  const w = morning(6), p = walkers(w)[0] ?? w.people.find(p => p.doing && !p.hidden && p.plan.kind === 'work'), said = []; attend(w, p); answer(w, p, sayHello(w, p, 0)); let last = p.say; watch(w, 50, () => { if (p.say !== last) { last = p.say; said.push(last.text); } }); assert.equal(said.length, 2, said.join(' / ')); assert.equal(new Set(said).size, 2);
  // Forgotten by the visitor, they say so and go; the visitor's next word would have kept them.
  const from = w.t; assert(until(w, PATIENCE * 2 + 20, () => !p.visit), 'nobody waits for ever'); assert(w.t - from > PATIENCE * .3); assert(p.say.to === 'guest');
}
{ // Looked up at, but not spoken to: they go on without a goodbye. A second hello during the goodbye keeps them.
  const w = morning(7), p = w.people.find(p => p.doing && !p.hidden && !p.away && p.plan.kind === 'work'); attend(w, p); assert.equal(part(w, p), null); assert.equal(p.visit, null);
  attend(w, p); answer(w, p, 'Hello.'); assert(part(w, p)); assert.equal(part(w, p), null, 'one goodbye is enough'); attend(w, p); answer(w, p, 'Hello again.'); watch(w, 15); assert(p.visit && !p.visit.going);
}
{ // Talks among villagers go on without whoever turns to the visitor, and nobody else falls into talk with them.
  const w = morning(3, 10); assert(until(w, 90, () => w.talks.some(k => !k.over && k.who.length > 1 && !k.deal))); const k = w.talks.find(k => !k.over && k.who.length > 1 && !k.deal), p = by(w, k.who[0]); attend(w, p); assert(!k.who.includes(p.id) && !p.chat); answer(w, p, 'Hello.'); watch(w, 40, () => { assert(!p.chat); for (const t of w.talks) assert(t.over || !t.who.includes(p.id)); });
}
{ // Some things cannot wait: the fire bell, and sleep.
  const w = morning(8), p = by(w, 'umemaeda'), crew = w.people.find(q => { startFire(w, 'hall', true); return q.plan?.kind === 'alarm' || !q.away && !q.hidden; }); w.advance(3); const brigade = w.people.filter(q => q.plan?.kind === 'alarm'); assert(brigade.length > 2); assert.equal(attend(w, brigade[0]), false); assert(crew && p);
  const calm = morning(8), q = calm.people.find(q => q.id === brigade[0].id); q.away = false; if (attend(calm, q)) { answer(calm, q, 'Hello.'); watch(calm, 4); startFire(calm, 'hall', true); calm.advance(3); assert.equal(q.visit, null, 'the bell comes first'); assert.equal(q.plan?.kind, 'alarm'); }
  const night = morning(8, 23.8), asleep = night.people.find(q => q.plan?.kind === 'sleep' && q.doing); assert(asleep); assert.equal(attend(night, asleep), false);
}
{ // The hour bell makes people outdoors stop and look up at the hill, but not away from the visitor. Called while they look up, they turn round and go on afterwards as if nothing had been.
  let kept = 0, called = 0; for (const seed of [2, 4, 5]) {
    const w = morning(seed, 11.97), about = () => w.people.filter(p => !p.hidden && !p.inside && !p.away && p.plan && p.plan.kind !== 'alarm'), guests = about().filter(p => p.n % 2 && attend(w, p)); for (const p of guests) answer(w, p, 'Hello.');
    watch(w, 8, () => { for (const p of guests) if (p.visit) { assert(!p.hark?.on && (!p.say || p.say.to === 'guest'), `${p.id} stays with the visitor`); } }); assert.equal(w.bell.toll?.kind, 'noon'); kept += guests.filter(p => p.visit).length;
    const up = w.people.filter(p => p.hark?.on && !p.visit).map(p => ({ p, pose: p.hark.pose, was: p.hark.was })); for (const { p } of up) { assert(attend(w, p)); assert.equal(p.hark, null); answer(w, p, 'Hello.'); called++; }
    watch(w, 4); for (const { p, pose, was } of up) { assert(p.visit && p.pose !== 'pray', `${p.id} has put their hands down`); if (was && p.doing) assert.equal(p.visit.pose, pose, 'the work they had before the bell'); part(w, p); } assert(until(w, 9, () => up.every(u => !u.p.visit)), 'and they go on');
  } assert(kept > 5 && called > 2, `${kept} stayed, ${called} called away`);
}
{ // Whoever leaves a line for a talk gets back into it, and the line moves on meanwhile. The village as a whole does not notice.
  let seen = 0; for (const seed of [1, 4]) { const w = createWorld(seed); w.climate.pinned = 'clear'; w.advance(1440 * 3 + 60 * 9 - w.t); if (!until(w, 240, () => w.people.some(p => p.queue?.there))) continue; const p = w.people.find(p => p.queue?.there), list = p.queue.list; attend(w, p); answer(w, p, 'Hello.'); watch(w, 3); assert(!list.includes(p.id)); part(w, p); until(w, 9, () => !p.visit); watch(w, 90); assert(p.queue || p.doing || p.moving || p.plan !== null || p.pause > 0); seen++; } assert(seen > 0, 'somebody stood in line');
}
{ // Half the village stopped again and again through a whole day: everybody still eats, works and gets home.
  // The whole village through the whole day: who was hungriest at one given minute is a matter of luck.
  const table = v => { const last = {}, ate = new Set(); let n = 0, full = 0, hungry = 0; return { look() { n++; for (const p of v.people) { const { food } = p.needs; full += food / v.people.length; hungry += food < .2; if (food > (last[p.id] ?? 1) + .1) ate.add(p.id); last[p.id] = food; } }, get full() { return full / n; }, get hungry() { return hungry / n; }, ate }; };
  const w = morning(5, 6), fed = table(w); let talks = 0; for (let m = 0; m < 1440; m += 5) { for (const p of w.people) if (!p.visit && (p.n + m / 5) % 9 === 0 && attend(w, p)) { answer(w, p, sayHello(w, p, m)); talks++; } w.advance(3); for (const p of w.people) if (p.visit) part(w, p); w.advance(2); for (const p of w.people) assert(Number.isFinite(p.x + p.z) && (!p.visit || !p.away), p.id); fed.look(); }
  assert(talks > 400, `${talks} conversations`); const alone = morning(5, 6), usual = table(alone); for (let m = 0; m < 1440; m += 5) { alone.advance(5); usual.look(); }
  assert.equal(fed.ate.size, w.people.length, 'everybody has eaten'); assert(fed.full > usual.full - .03, `nobody starves for being polite (${fed.full}, ${usual.full})`); assert(fed.hungry < usual.hungry + .8, `${fed.hungry} hungry at a time, ${usual.hungry} otherwise`); const back = createWorld(5, JSON.parse(JSON.stringify(w.save()))); assert(back.people.every(p => !p.visit)); assert(w.people.some(isChild)); assert(w.sums().mood > .5);
}
{ // A keeper on the ladder answers and climbs on. Up in the loft they stay for a talk, and the bell does not wait for them.
  const w = morning(3, 6), p = by(w, 'seijitokita'); assert(until(w, 240, () => p.climb > 0), 'on the way up'); assert.equal(attend(w, p), false); answer(w, p, 'Good morning!'); assert(!p.visit); assert(until(w, 30, () => p.aloft != null && !p.climb), 'and arrives in the loft');
  assert(until(w, 90, () => p.pose === 'toll' || p.doing && p.aloft != null)); assert(attend(w, p)); answer(w, p, 'Good morning.'); const at = { x: p.x, z: p.z }, loft = p.aloft, before = w.bell.toll?.t ?? -1; assert(until(w, 90, () => { if (p.visit) answer(w, p, 'And then?'); return (w.bell.toll?.t ?? -1) > before; }), 'the hour is rung all the same');
  assert(p.visit && p.aloft === loft && far(p, at) < 1e-6); part(w, p); assert(until(w, 12, () => !p.visit)); assert(until(w, 400, () => p.aloft == null), 'and comes down again');
}
console.log('Visitor: people stop, stay, fill a silence, say goodbye and go on as before; hour bell, fire bell, sleep and lines verified.');
