// By the fire: how many of the catch to grill and what goes on them is the visitor's own choice, the rest stay in the bucket to swap,
// and a fish is eaten bite by bite, down to the bones.
import assert from 'node:assert/strict';
import * as THREE from 'three';

const button = () => Object.assign(new EventTarget(), { textContent: '', setAttribute() {} });
globalThis.document = { getElementById: button, body: { classList: { add() {}, remove() {} } } };
const { makeCookout } = await import('../src/cookout.js');
const { hearth } = await import('../src/places.js');
const { believe } = await import('../src/company/wire.js');
const { SALT, CHILLI, PLAIN, EVERYTHING, lasts } = await import('../src/seasoning.js');

/** A visitor at the fire with so many fish in the bucket, everything they see on the buttons, and the time that passes. */
function evening(fish) {
  const V = (...at) => new THREE.Vector3(...at), root = new THREE.Group(), kept = [], bucket = new THREE.Group(), gone = []; root.position.set(hearth.x + 3, 0, hearth.z); bucket.visible = true; bucket.position.copy(root.position);
  const caught = (species = 5, length = 30) => ({ species, length, scale: length / 106, position: V(), quaternion: new THREE.Quaternion(), vigour: 1, bend: 0, left: 0, right: 0, bites: 0 }); for (let i = 0; i < fish; i++) kept.push(Object.assign(caught(5, 28 + i), { pool: {} }));
  const avatar = { root, skin: new THREE.MeshBasicMaterial(), palm: V(), walk() {}, grip() {}, feel(now) { seen.face = now; }, angle() {}, mouth: into => into.set(root.position.x, 1, root.position.z) };
  const pail = { root: bucket, kept, carried: false, carry(on) { this.carried = on; }, set(x, y, z) { this.carried = false; bucket.position.set(x, y, z); }, take(body) { kept.splice(kept.indexOf(body), 1); return body; } };
  const seen = { label: '', other: '', note: '', said: '', n: 0, most: 0, change: null, mix: null, face: null }; let hand = null;
  const pad = { short: false, claim(who) { hand = who; }, leave() { hand = null; seen.mix = null; }, say(text) { seen.said = text; }, label(text) { seen.label = text; }, offer(text) { seen.other = text; }, note(text) { seen.note = text; }, count(n, most = 0, change = null) { Object.assign(seen, { n, most, change }); }, season(mix, take = null) { Object.assign(seen, { mix, take }); }, pick() { seen.take(seen.mix ^ CHILLI); }, ring() {}, mark() {}, root: { style: { setProperty() {} }, querySelector: () => ({ textContent: seen.other }) } };
  let fishing = 0; const fire = { level: 1, burning: true, tend() {}, light() {}, feed() {}, wisp() {}, heatOn: (p, x, y, z) => Math.max(0, x * (hearth.x - p.x) + z * (hearth.z - p.z)) * 3.4 };
  const cookout = makeCookout({ scene: new THREE.Scene(), avatar, fire, pail, pad, stream: { add: caught, remove: body => gone.push(body) }, camera: new THREE.PerspectiveCamera(), controls: Object.assign(new EventTarget(), { target: V() }), walking: { set() {}, pending: false, goTo(to, arrive) { if (to) { root.position.set(to.x, 0, to.z); arrive(); } return true; } }, fish: () => fishing++ });
  const run = seconds => { for (let t = 0; t < seconds; t += 1 / 30) cookout.update(1 / 30); }, until = (phase, most = 60) => { for (let t = 0; cookout.phase !== phase; t += 1 / 30) { assert(t < most, `${phase} comes within ${most} seconds, not ${cookout.phase}: ${seen.said}`); cookout.update(1 / 30); } };
  return { cookout, seen, kept, gone, run, until, get hand() { return hand; }, get fishing() { return fishing; }, press() { cookout.press(true); cookout.press(false); }, other() { cookout.other(); },
    /** As many as are chosen go on the fire, with this on them. */
    grill(mix = seen.mix) { this.press(); assert.equal(cookout.phase, 'season'); run(.5); if (mix !== null) seen.take(mix); this.press(); },
    /** Turns and eats as the buttons say, until nothing is left on the skewers. */
    supper() { for (let t = 0; cookout.state.served.length && t < 300; t += .5) { if (cookout.phase === 'grill' && /^Eat|now the other|turn them/i.test(`${seen.label} ${seen.said}`) && (/^Eat/.test(seen.label) || /turn them/i.test(seen.said))) this.press(); run(.5); if (cookout.phase === 'turn') { until('grill'); run(.1); } } assert.equal(cookout.state.served.length, 0, 'everything on the fire is eaten'); } };
}

// Five in the bucket, two for the fire: three are left to trade, and stay.
{ const e = evening(5); e.cookout.start(); e.until('choose'); assert.equal(e.kept.length, 5, 'nothing goes on a skewer unasked'); assert.deepEqual([e.seen.label, e.seen.n, e.seen.most, e.seen.note], ['Grill 1', 1, 5, '4 left to trade']); e.run(1); assert.match(e.seen.said, /5 fish in the bucket\. How many/);
  e.seen.change(2); assert.deepEqual([e.seen.label, e.seen.n, e.seen.note], ['Grill 2', 2, '3 left to trade']); assert.equal(believe({ visible: true, seated: false, bench: 0, offset: 0, x: 1, y: 1, z: 2, angle: .5, walking: false, act: e.cookout.tell().act }).act.phase, 'sit', 'friends of any version understand it');
  e.grill(); e.until('grill'); assert.equal(e.cookout.state.served.length, 2); assert.equal(e.kept.length, 3); assert.equal(e.seen.n, 0, 'no − and + while it grills'); e.supper(); assert.equal(e.gone.length, 2); assert.equal(e.kept.length, 3, 'the rest are untouched');
  // After the meal it asks again, and has kept the last answer. What the fish tasted like can be read first, and a hasty press grills nothing.
  assert.equal(e.cookout.phase, 'choose'); assert.equal(e.seen.n, 2); const { t } = e.cookout.state; if (t < .5) { e.press(); assert.equal(e.cookout.phase, 'choose'); } e.run(4); assert.match(e.seen.said, /3 more in the bucket/);
  e.other(); assert.equal(e.cookout.phase, 'sit'); e.run(1); assert.equal(e.kept.length, 3); assert.match(e.seen.said, /The 3 fish stay in the bucket\. Swap them/); assert.equal(e.seen.other, 'Grill fish'); e.press(); e.until('sit'); assert.equal(e.kept.length, 3, 'wood on the fire puts no fish on it');
  e.run(1); e.other(); assert.equal(e.cookout.phase, 'choose'); e.cookout.cancel(); assert.equal(e.kept.length, 3, 'whoever walks off takes them along'); }
// All of them, and the key that counts up and begins again.
{ const e = evening(3); e.cookout.start(); e.until('choose'); for (const n of [2, 3, 1, 2, 3]) { assert(e.hand.more()); assert.equal(e.seen.n, n); } assert.equal(e.seen.label, 'Grill all 3'); assert.equal(e.seen.note, 'none left to trade'); e.run(1); e.grill(); e.until('grill'); assert.equal(e.cookout.state.served.length, 3); assert.equal(e.hand.more(), false); e.supper(); assert.equal(e.cookout.phase, 'sit'); e.run(1); assert.equal(e.seen.other, 'Go fishing'); e.other(); assert.equal(e.fishing, 1); }
// A single fish may be kept as well; an empty bucket is not asked about.
{ const e = evening(1); e.cookout.start(); e.until('choose'); assert.equal(e.seen.label, 'Grill it'); e.run(1); assert.match(e.seen.said, /Grill it, or keep it/); e.other(); e.run(1); assert.equal(e.kept.length, 1); assert.match(e.seen.said, /The fish stays/); }
{ const e = evening(0); e.cookout.start(); e.until('sit'); e.run(1); assert.equal(e.seen.other, 'Go fishing'); }
// With some on the fire already there is only room for so many more, and walking off in between loses none.
{ const e = evening(4); e.cookout.start(); e.until('choose'); e.seen.change(3); e.run(1); e.grill(PLAIN); e.run(3.2); e.cookout.cancel(); const up = e.cookout.state.served.length, left = e.kept.length; assert(up >= 1 && up < 3); assert.equal(up + left, 4, 'none is lost half way');
  for (let i = 0; i < 2; i++) e.kept.push({ ...e.kept[0], position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), pool: {} }); e.cookout.start(); e.until('choose'); assert.equal(e.seen.most, Math.min(left + 2, 5 - up)); e.seen.change(e.seen.most); assert.equal(/all/.test(e.seen.label), e.kept.length === e.seen.most, 'all means the whole bucket'); e.run(1); assert.match(e.seen.said, /on the fire already/); e.seen.change(1); e.grill(); e.until('grill'); assert.equal(e.cookout.state.served.length, up + 1, 'what was asked for before is forgotten'); }
// A friend can hand a fish to somebody who is still counting their own.
{ const e = evening(2); e.cookout.start(); e.until('choose'); assert(e.cookout.receive({ kind: 4, length: 25, left: .9, right: .9, at: [hearth.x, .3, hearth.z] }, 'Mio')); e.until('choose'); assert.equal(e.kept.length, 2); }
// What goes on it: salt to begin with, as many as one likes together, or nothing. It is on the fish, in the words, and on the way to friends.
{ const e = evening(3); e.cookout.start(); e.until('choose'); e.run(1); e.press(); assert.deepEqual([e.cookout.phase, e.seen.mix, e.seen.label, e.seen.other, e.seen.note], ['season', SALT, 'Season it', 'Skip', '']); assert.equal(e.kept.length, 3, 'nothing is taken out yet'); assert.equal(e.cookout.tell().act.phase, 'sit', 'friends of any version understand it');
  e.press(); assert.equal(e.cookout.phase, 'season', 'a double click does not choose'); e.run(.5); assert(e.hand.more(), 'the key for what is close by takes one'); assert.equal(e.seen.mix, SALT | CHILLI); e.seen.take(PLAIN); assert.deepEqual([e.seen.label, e.seen.other], ['Plain', '']); e.seen.take(SALT | CHILLI | 32); assert.deepEqual([e.seen.label, e.seen.other], ['Season it', 'Skip']);
  e.press(); assert.equal(e.seen.mix, null, 'the panel is put away'); assert.match(e.seen.said, /^Yamame, 28 cm\. Salt, chilli and lemon, and on to the skewer\.$/);
  let strewn = 0; for (let t = 0; e.cookout.phase === 'skewer' && t < 20; t += 1 / 30) { e.run(1 / 30); const now = e.cookout.tell().supper?.fish.find(f => f.at === 1); if (now) assert.equal(now.mix, SALT | CHILLI | 32); strewn = t; } assert(strewn > 2 + lasts(SALT | CHILLI | 32) - .3 && strewn < 9, `quick enough: ${strewn.toFixed(1)} s`);
  e.supper(); assert.match(e.seen.said, /^Yamame with salt, chilli and lemon, .+[.!]$/); assert.equal(e.gone[0].bites, 6, 'nothing but the bones was left');
  // The answer is remembered; skipping it leaves this one plain and does not forget it.
  e.until('choose'); e.run(4); e.press(); assert.equal(e.seen.mix, SALT | CHILLI | 32); e.run(.5); e.other(); assert.match(e.seen.said, /Plain, and on to the skewer/); e.supper(); assert.match(e.seen.said, /^Plain Yamame, /); e.until('choose'); e.run(4); e.press(); assert.equal(e.seen.mix, SALT | CHILLI | 32); e.cookout.cancel(); assert.equal(e.kept.length, 1); assert.equal(e.seen.mix, null); }
// Bite by bite: the lips open for each, the fish is smaller after it, and there is chewing in between. Who is in a hurry gets the next bite sooner.
{ const meal = rush => { const e = evening(1); e.cookout.start(); e.until('choose'); e.run(1); e.grill(EVERYTHING); for (let t = 0; e.cookout.phase !== 'eat' && t < 90; t += .5) { if (e.cookout.phase === 'grill' && (/^Eat/.test(e.seen.label) || /turn them/i.test(e.seen.said))) e.press(); e.run(.5); if (e.cookout.phase === 'turn') { e.until('grill'); e.run(.1); } } const { mine } = e.cookout.state, at = []; let open = 0, chewed = 0, bites = 0, t = 0;
    for (; e.cookout.phase === 'eat' && t < 90; t += 1 / 30) { e.run(1 / 30); if (rush && Math.round(t * 30) % 15 === 0 && e.cookout.phase === 'eat') e.press(); if (e.cookout.phase !== 'eat') break; const f = e.seen.face; assert(Object.values(f).every(v => typeof v !== 'number' || Number.isFinite(v))); assert(mine.body.position.toArray().every(Number.isFinite)); if (mine.body.bites > bites) { assert(open > .6, 'the mouth was open for it'); assert.equal(mine.body.bites, bites + 1); bites++; at.push(t); open = 0; } open = Math.max(open * .9, f.jaw); if (f.press > .3) chewed += 1 / 30; } return { at, chewed, t, bites }; };
  const slow = meal(false), fast = meal(true); assert.equal(slow.bites, 6); assert.equal(fast.bites, 6); assert(slow.chewed > 9, 'most of a meal is chewing'); assert(fast.t < slow.t * .65, 'hurried'); const gaps = slow.at.slice(1).map((t, i) => t - slow.at[i]); assert(Math.min(...gaps) > 2.5 && Math.max(...gaps) - Math.min(...gaps) > .6, 'never the same twice'); }
console.log('By the fire: as many as one likes go on the skewers, seasoned as one likes and eaten bite by bite; the rest stay in the bucket to trade.');
