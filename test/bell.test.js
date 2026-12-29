// The bell of the hours: that it strikes what the clock says and keeps still at night, that the village lives by it, and
// that its sound grows quieter with the way, behind roofs and hills, and as time passes. No browser is needed for any of it.
import assert from 'node:assert/strict';
import { createWorld } from '../src/village/world.js';
import { RINGING, timetable, strikesOf, tollAt, nextToll, signals, doneBy, makeRinger, DRAW, BEAM, beamAt } from '../src/village/hourbell.js';
import { chimeAt } from '../src/village/sounds.js';
import { castStroke, valley, shade, bend, hourBell, HUM, PARTIALS } from '../src/bellsound.js';
import { bellAt, hillAt, withHill, onHill, offHill, stairs, terrace, woodsAt, treads, loft, ropeGrip, inTower, clearOfTower, diyas, lampStops } from '../src/bellhill.js';
import { ringerFor, burning } from '../src/village/bellkeepers.js';
import { sunTimes } from '../src/village/calendar.js';
import { doorOf } from '../src/village/plan.js';
import { findPath } from '../src/village/paths.js';
import { canWalk, walkHeight, walkingPath } from '../src/navigation.js';
import { bellHill } from '../src/places.js';

{ // The timetable: the hour in strokes, twelve at most, and silence at night.
  const b = timetable(); assert.deepEqual(Array.from({ length: 24 }, (_, h) => strikesOf(h)), [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const struck = o => Array.from({ length: 24 }, (_, h) => h).filter(h => tollAt(h, timetable(o)));
  assert.deepEqual(struck(), Array.from({ length: 15 }, (_, i) => i + 6), 'from six in the morning to eight in the evening'); assert.deepEqual(struck({ ring: 'signals' }), [6, 12, 18]); assert.deepEqual(struck({ ring: 'off' }), []);
  assert.deepEqual(struck({ first: 8, last: 17 }), [8, 9, 10, 11, 12, 13, 14, 15, 16, 17]); assert.equal(struck({ quiet: false }).length, 24); assert.deepEqual(signals(timetable({ first: 8, last: 17 })), { morning: 8, noon: 12, evening: 17 });
  assert(tollAt(3, timetable({ quiet: false })).soft < .5 && tollAt(12, b).soft === 1, 'whoever wants the night hours gets them gently'); assert.equal(nextToll(20.5, b).hour, 6); assert.equal(Math.round(nextToll(20.5, b).wait * 10), 95); assert.equal(nextToll(9, timetable({ ring: 'off' })), null);
  // Whatever a browser may have stored, it is a timetable afterwards.
  for (const junk of [null, 7, 'x', {}, { ring: 'loud', first: 'soon', last: NaN, gap: 0, volume: -3, quiet: 'no' }, { first: 1, last: 40, gap: 99, volume: 9 }]) { const t = timetable(junk); assert(['hours', 'signals', 'off'].includes(t.ring) && typeof t.quiet === 'boolean' && t.first >= 5 && t.first <= 9 && t.last >= 17 && t.last <= 22 && t.gap >= 3 && t.gap <= 9 && t.volume >= 0 && t.volume <= 1, JSON.stringify([junk, t])); }
  assert.deepEqual(timetable(), { ...RINGING }); for (const gap of [3, 6, 9]) assert(doneBy(12, timetable({ gap })) < 13, 'noon is over before one o\'clock');
  // The school and the evening tune wait until the hour has been struck.
  for (const ring of ['hours', 'signals', 'off']) { const t = timetable({ ring }), heard = new Set(); for (let h = 0; h < 24; h += .01) { const c = chimeAt(h, t, false); if (c) { heard.add(c); assert(h > doneBy(Math.floor(h), t), `${c} at ${h.toFixed(2)} waits for the bell`); } } assert.deepEqual([...heard], ['school 8', 'school 12', 'school 15', 'evening']); }
}

/** Runs a world and its ringer side by side, as the browser does. */
function live(world, hours, { dt = .1, skipping = false } = {}) { const ringer = live.ringer?.world === world ? live.ringer.it : makeRinger(world); live.ringer = { world, it: ringer }; const out = []; for (let s = 0; s < hours * 120; s += dt) { world.advance(dt * .5); const stroke = ringer.tick(dt, skipping); if (stroke) out.push({ ...stroke, at: s, clock: world.t / 60 % 24 }); } return out; }
{ // The ringer: every stroke of the hour, evenly, and none that was missed or skipped.
  const world = createWorld(5); world.advance(1440 * 2 + 60 * 11.9 - world.t); let s = live(world, 1); assert.equal(s.length, 12); assert.deepEqual(s.map(x => x.n), Array.from({ length: 12 }, (_, i) => i)); assert(s.every(x => x.hour === 12 && x.kind === 'noon'));
  const gaps = s.slice(1).map((x, i) => x.at - s[i].at); assert(gaps.every(g => g > 5 && g < 7), `about six seconds apart: ${gaps.map(g => g.toFixed(1))}`); assert(s[0].clock > 12 && s[0].clock < 12.03); assert(gaps.at(-1) < gaps[0], 'drawn together towards the last');
  s = live(world, .3); assert.equal(s.length, 1, 'one at one o\'clock'); world.advance(60 * 5); assert.equal(live(world, .2).length, 0, 'hours that flew by are not made up for');
  world.advance(1440 * 2 + 60 * 20.9 - world.t); assert.equal(live(world, 8.9, { dt: .5 }).length, 0, 'not a sound between the last bell and the first'); assert.equal(live(world, .5).length, 6, 'and six to begin the day');
  // Turned off in the middle of the hour, it stops; asked for the hour, it answers even then.
  world.advance(1440 * 3 + 60 * 10.95 - world.t); live(world, .15); world.bell.ring = 'off'; assert.equal(live(world, 1).length, 0); live.ringer.it.ask(15); assert(live.ringer.it.next > DRAW, 'the beam has time to be drawn back'); assert.equal(live(world, .3).length, 3);
}

{ // The village hears it: out of bed in the morning, to the table at noon, home in the evening.
  const abed = p => p.plan?.kind === 'sleep' && p.doing, eats = p => p.plan?.kind === 'eat', child = p => p.age < 15 && ['play', 'stroll'].includes(p.plan?.kind);
  /** A day from midnight, the villagers counted at each of these hours. */
  const day = (o, hours) => { const w = createWorld(5); Object.assign(w.bell, timetable(o)); w.climate.pinned = 'clear'; const dawn = Math.ceil(w.t / 1440) * 1440; return hours.map(([h, f]) => { w.advance(dawn + h * 60 - w.t); return w.people.filter(p => !p.away && f(p)).length; }); };
  const listens = p => p.hark?.on, asked = [[6.7, abed], [12 + 2 / 60, listens], [12.3, eats], [12.6, eats], [18.3, child], [18.6, child]], rung = day({}, asked), still = day({ ring: 'off' }, asked), late = day({ first: 8 }, [[6.7, abed], [7.9, abed], [8.95, p => abed(p) && p.sick < .55]]);
  console.log(`  by the bell ${rung}, without it ${still}: asleep at 6:42, listening at 12:02, eating at 12:18 and 12:36, children out at 18:18 and 18:36; first bell at eight, asleep at 6:42, 7:54, 8:57: ${late}`);
  assert(rung[0] < 6, 'the morning bell gets them up'); assert(late[0] > 20 && late[1] > 20 && late[2] === 0, 'and a later one lets them sleep, and then gets everybody up, the children last'); assert(rung[2] + rung[3] > still[2] + still[3], 'the noon bell calls them to eat'); assert(rung[1] > 0 && still[1] === 0, 'some stop and look up'); assert(rung[4] + rung[5] <= still[4] + still[5], 'the evening bell sends the children home');
}

const context = (rate = 16000) => { const at = v => ({ value: v, setTargetAtTime(x) { assert(Number.isFinite(x), 'a number a sound can have'); this.value = x; }, setValueAtTime(x) { assert(Number.isFinite(x)); this.value = x; } }), made = [], node = kind => { const n = { kind, to: [], connect(x) { n.to.push(x); return x; }, disconnect() { n.to = []; }, start(t) { assert(Number.isFinite(t) && t >= 0 && !n.on); n.on = true; n.at = t; } }; for (const k of ['gain', 'frequency', 'Q', 'positionX', 'positionY', 'positionZ']) n[k] = at(0); made.push(n); return n; };
  return { made, currentTime: 0, sampleRate: rate, createBuffer: (c, l, r) => { const d = Array.from({ length: c }, () => new Float32Array(l)); return { length: l, sampleRate: r, getChannelData: i => d[i] }; }, createGain: () => node('gain'), createBiquadFilter: () => node('filter'), createPanner: () => node('panner'), createBufferSource: () => node('source'), createConvolver: () => node('echo') }; };
const drain = work => { let r; do r = work.next(); while (!r.done); return r.value; }, rms = (d, a, b) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
{ // One stroke: bronze, not a tone. The high partials go first, the hum lasts, and it beats.
  const rate = 16000, d = drain(castStroke(context())).getChannelData(0), level = (f, t, w = 1.5) => { let re = 0, im = 0; const n = w * rate, a = t * rate; for (let i = 0; i < n; i++) { const h = d[a + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); re += h * Math.cos(2 * Math.PI * f * i / rate); im += h * Math.sin(2 * Math.PI * f * i / rate); } return 20 * Math.log10(4 * Math.hypot(re, im) / n + 1e-12); };
  assert(d.every(v => Number.isFinite(v) && Math.abs(v) <= 1.0001)); assert(Math.abs(d.at(-1)) < 1e-3, 'it ends in silence, without a click');
  for (const [k] of PARTIALS.slice(0, 3)) assert(level(HUM * k, .2) > level(HUM * k * 1.12, .2) + 20, `a partial at ${(HUM * k).toFixed(0)} Hz`); assert(level(HUM * PARTIALS[1][0], 0) > level(HUM, 0), 'at the stroke the octave is louder than the hum'); assert(level(HUM, 8) > level(HUM * PARTIALS[1][0], 8) + 10, 'and later the hum alone is left');
  const fall = (k, a, b) => level(HUM * k, a) - level(HUM * k, b); assert(fall(PARTIALS[5][0], 0, 2) > 25 && fall(1, 0, 10) < 25, 'the higher, the sooner gone');
  const second = i => rms(d, i * rate / 4, (i + 1) * rate / 4), hum = Array.from({ length: 48 }, (_, i) => second(i + 40)); let swells = 0; for (let i = 1; i < 47; i++) if (hum[i] > hum[i - 1] && hum[i] > hum[i + 1]) swells++; assert(swells >= 3 && swells <= 8, `it comes and goes every few seconds (${swells} times in twelve)`);
  const e = drain(valley(context(8000), 5)); const L = e.getChannelData(0); assert(L.every(Number.isFinite)); assert(rms(L, 0, 160) < rms(L, 2700, 3400) * .5, 'the first echo has been to a hillside and back'); assert(rms(L, 35000, 39000) < rms(L, 4000, 8000) * .2, 'and the valley falls silent');
}
{ // What is in the way. An open view costs nothing, a house or a hill a lot, the treble most of all.
  const flat = () => 5, ear = { x: 43, y: 7, z: 12 }, far = Math.hypot(bellAt.x - ear.x, bellAt.z - ear.z), on = d => [ear.x + (bellAt.x - ear.x) * d / far, ear.z + (bellAt.z - ear.z) * d / far]; assert.deepEqual(shade(ear, bellAt, flat), { low: 0, high: 0 });
  const house = shade(ear, bellAt, flat, [[...on(9), 7, 8]]), away = shade(ear, bellAt, flat, [[...on(40), 7, 8]]), ridge = shade(ear, bellAt, (x, z) => Math.abs(z + 60) < 8 ? 45 : 5); assert(house.low > 6 && house.high > house.low + 4, `behind a house it is quieter and duller ${JSON.stringify(house)}`); assert(away.high < house.high / 2, 'farther from the wall it comes over the roof'); assert(ridge.high > 18);
  // Stepping out from behind the house there is no jump.
  let last = null; const [hx, hz] = on(9); for (let s = -14; s <= 14; s += .25) { const { high } = shade({ x: ear.x + s, y: 7, z: ear.z + s * .3 }, bellAt, flat, [[hx, hz, 7, 8]]); if (last !== null) assert(Math.abs(high - last) < 6, `no jump at ${s}: ${last.toFixed(1)} → ${high.toFixed(1)}`); last = high; } for (let n = -1, was = 0; n < 9; n += .01) { const v = bend(n); assert(v >= was - 1e-9 && v - was < 1.2); was = v; }
}
{ // Out in the valley: a place of its own, later and softer with the way, muffled indoors, and nothing left over.
  const ctx = context(8000), out = ctx.createGain(), bell = hourBell(ctx, out, { at: bellAt }); bell.land = { height: () => 5, roofs: [] }; const panner = ctx.made.find(n => n.kind === 'panner'); assert.deepEqual([panner.positionX.value, panner.positionY.value, panner.positionZ.value], [bellAt.x, bellAt.y, bellAt.z]); assert(panner.refDistance > 0 && panner.distanceModel === 'inverse');
  const reaches = (g => new Set((function walk(n, seen = []) { if (seen.includes(n)) return seen; seen.push(n); n.to.forEach(x => walk(x, seen)); return seen; })(g)))(panner); assert(reaches.has(out));
  const near = { x: bellAt.x, y: bellAt.y, z: bellAt.z + 20 }, plaza = { x: 43, y: 7, z: 12 }; bell.hear(near); assert(bell.strike() < .1); bell.hear(plaza); const wait = bell.strike(.5); assert(wait > .7 && wait < .8, 'sound needs three quarters of a second to the square'); assert(ctx.made.filter(n => n.kind === 'source' && n.on).length === 2 && bell.ringing);
  const tone = () => ctx.made.filter(n => n.kind === 'filter').map(n => n.frequency.value), open = tone(); bell.hear(plaza, { indoor: true }); assert(Math.min(...tone().filter((f, i) => f !== open[i])) < 1000, 'under a roof it is dull'); for (const n of ctx.made.filter(n => n.kind === 'source')) { n.onended(); assert.equal(n.to.length, 0); }
}
{ // The hill: a flat top for the tower, slopes one can climb by the stairs, and nothing changed beyond its foot.
  assert.equal(withHill(bellHill.x, bellHill.z, 5), bellHill.top); for (let a = 0; a < 6.28; a += .2) { assert.equal(hillAt(bellHill.x + Math.cos(a) * terrace.half, bellHill.z + Math.sin(a) * terrace.half), 1); assert.equal(withHill(bellHill.x + Math.cos(a) * 100, bellHill.z + Math.sin(a) * 100, 7), 7); }
  let last = bellHill.top; for (let f = stairs.from; f < stairs.to; f += .5) { const p = offHill(0, f), y = withHill(p.x, p.z, 5), back = onHill(p.x, p.z); assert(Math.abs(back.side) < 1e-9 && Math.abs(back.front - f) < 1e-9); assert(y <= last + 1e-6 && last - y < .75, `steps, not a cliff, at ${f}`); assert.equal(woodsAt(p.x, p.z), 0, 'no tree on the stairs'); last = y; } assert(last < 9, 'they come down to the valley');
}
{ // The way up: from the village to the terrace on foot, over ground and steps that nobody stumbles on, and nowhere through a wall.
  const top = offHill(0, 5.4), back = offHill(0, -5), door = doorOf('hut7'), legs = (a, path) => path.reduce((sum, q, i) => sum + Math.hypot(q.x - (path[i - 1] ?? a).x, q.z - (path[i - 1] ?? a).z), 0);
  for (const [a, b, name] of [[{ x: -7, z: 0 }, top, 'from the meadow'], [door, top, 'from the keepers\u2019 door'], [top, back, 'round the tower']]) for (const path of [walkingPath(a, b), findPath(a, b)]) {
    assert(path?.length, `there is a way ${name}`); const end = path.at(-1); assert(Math.hypot(end.x - b.x, end.z - b.z) < 1.2, `${name}: it gets there`); assert(legs(a, path) < 340); let at = a, last = walkHeight(a.x, a.z);
    for (const q of path) { const n = Math.ceil(Math.hypot(q.x - at.x, q.z - at.z) / .1); for (let i = 1; i <= n; i++) { const x = at.x + (q.x - at.x) * i / n, z = at.z + (q.z - at.z) * i / n, y = walkHeight(x, z); assert(Math.abs(y - last) < .24, `${name}: a step of ${(y - last).toFixed(2)} m at ${x.toFixed(1)}, ${z.toFixed(1)}`); last = y; } at = q; }
  }
  assert(Math.abs(walkHeight(top.x, top.z) - bellHill.top - terrace.tall) < .02, 'on the paving'); for (let i = 1; i < treads.length; i++) assert(treads[i - 1].y - treads[i].y < .3 && treads[i - 1].y >= treads[i].y, `tread ${i}`);
  for (const [side, front] of [[0, 0], [2.6, 0], [0, -2.6], [6.45, 0], [0, -7.5], [3, 12], [-2.2, 30], [9, 40]]) { const p = offHill(side, front); assert(!canWalk(p.x, p.z), `no way at ${side}, ${front}: tower, edge or slope`); }
}
{ // The beam and the hands on its rope: they move together, touch the bronze exactly at the stroke, and stay in reach of whoever stands there.
  assert.equal(beamAt(0, 99), BEAM.touch); assert.equal(beamAt(Infinity, Infinity), BEAM.rest); let last = beamAt(DRAW, 9), far = 0; for (let t = DRAW; t >= 0; t -= .01) { const x = beamAt(t, 9); assert(Math.abs(x - last) < .04 && x >= BEAM.touch - 1e-9); far = Math.max(far, x); last = x; const g = ropeGrip(x); assert(Math.hypot(loft.rope[0] - g.side, loft.rope[1] - g.front) < .8 && g.up > .9 && g.up < 1.3, 'in reach'); } assert(Math.abs(far - BEAM.rest - BEAM.back) < .01, 'drawn all the way back');
}
{ // The lamps: fifty of them, on the stones, each in reach of somebody who can stand there.
  assert.equal(diyas.length, 50); diyas.forEach((l, i) => { const s = lampStops[l.stop], d = Math.hypot(l.x - s.x, l.z - s.z); assert(s.lamps.includes(i) && d > .3 && d < .95, `lamp ${i} is ${d.toFixed(2)} m away`); assert(Math.max(Math.abs(l.side), Math.abs(l.front)) < terrace.half - .1); assert(diyas.every((o, k) => k === i || Math.hypot(o.x - l.x, o.z - l.z) > .3), 'none stands in another'); }); for (const s of lampStops) assert(canWalk(s.x, s.z), 'the keeper finds a place');
}
{ // Two keepers, one bell: somebody of theirs has the rope in hand for nearly every hour, dry evenings are lit, wet ones are not, and nobody rings from the ground.
  const w = createWorld(11), K = w.people.filter(p => p.job === 'bell'), lit = () => diyas.reduce((n, _, i) => n + burning(w, i), 0); assert.equal(K.length, 2); let tolls = 0, held = 0, dry = 0, wasWet = false, together = 0, saved = false; w.advance(1440 - w.t);
  for (let i = 0; i < 1440 * 6; i++) {
    w.advance(1); const h = w.now.hour, full = Math.abs(h - Math.round(h)) < .001, set = sunTimes(w.now.turn).set; for (const p of K) { assert(p.aloft === undefined || Math.abs(p.aloft - loft.y) < 1e-9 && inTower(p.x, p.z), 'aloft means in the loft'); if (['toll', 'rung'].includes(p.pose) && p.doing) assert(inTower(p.x, p.z)); if (p.pose === 'kindle' && p.doing) assert(Math.hypot(p.x - lampStops[p.plan.steps[p.plan.i].stop].x, p.z - lampStops[p.plan.steps[p.plan.i].stop].z) < .6); }
    if (full && tollAt(h, w.bell)) { tolls++; const r = ringerFor(w, Math.round(h)); if (r?.pose === 'toll' && r.doing && r.aloft) held++; else if (r) assert(w.climate.storm > .4 || w.climate.snow > .1 || r.sick > .2 || held > tolls - 6, 'a keeper who is not there has a reason'); }
    if (Math.abs(h - 12) < .001) assert.equal(lit(), 0, 'no lamp burns at noon'); if (Math.abs(h - set + 2) < .009) wasWet = false; if (w.climate.rain > .25 || w.climate.storm > .4) wasWet = true;
    if (Math.abs(h - set - 1.6) < .009 && !wasWet) { dry++; assert(lit() > 40, `${lit()} lamps an hour and a half after sunset, day ${w.now.day}`); }
    if (Math.abs(h - 3) < .001) assert.equal(lit(), 0, 'the oil lasts until about midnight');
    if (!saved && lit() > 20 && K.some(p => p.aloft)) { saved = true; const again = createWorld(11, JSON.parse(JSON.stringify(w.save()))); assert.deepEqual(diyas.map((_, i) => burning(again, i)), diyas.map((_, i) => burning(w, i)), 'the lamps are still burning after a visit'); for (const p of K) assert.equal(again.people.find(q => q.id === p.id).aloft, p.aloft, 'and whoever was in the loft is there'); }
  }
  assert(held >= tolls * .95, `${held} of ${tolls} hours rung by hand`); assert(dry >= 2 && saved, `there were dry evenings to look at: ${dry}, saved ${saved}`); for (const p of K) assert(p.mood > .6 && p.health > .8, `${p.name} lives well`);
  // Turned to an evening, the clock finds the lamps lit; turned to the morning, out.
  const v = createWorld(5); v.advance(1440 + 600 - v.t); v.jump(60 * 11); v.advance(1); assert.equal(diyas.filter((_, i) => burning(v, i)).length, v.climate.rain > .25 || v.climate.storm > .4 ? 0 : 50); v.jump(60 * 13); v.advance(1); assert.equal(diyas.filter((_, i) => burning(v, i)).length, 0);
}
{ // Whoever walks round the tower is looked at from outside it: wherever they stand and wherever the camera is, its arm ends before the wall.
  let cut = 0; for (let k = 0; k < 64; k++) for (const from of [[0, 4.6], [-4.6, 1], [4.5, -3], [1, -5], [0, 3.6], [0, 12]]) { const a = offHill(...from), t = k / 64 * Math.PI * 2, b = { x: a.x + Math.sin(t) * 5.6, z: a.z + Math.cos(t) * 5.6 }, u = clearOfTower(a, b); assert(u > 0 && u <= 1); if (u < 1) cut++; for (let q = 0; q <= 1; q += .05) assert(!inTower(a.x + (b.x - a.x) * u * q, a.z + (b.z - a.z) * u * q), `${from} ${k}`); }
  assert(cut > 40, `${cut} of 384 arms are shortened`); assert.equal(clearOfTower(offHill(0, 0), offHill(0, 20)), 1); }
console.log('Hour bell: strokes, quiet nights, a village that lives by it, bronze that fades, distance, roofs and hills, the way up, the keepers and their lamps verified.');
