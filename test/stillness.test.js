// Letting go of everything, the small seasons and the breath of the eye: none of it needs a browser.
import assert from 'node:assert/strict';
import { makeStillness, breath } from '../src/stillness.js';
import { smallSeason, smallSeasons } from '../src/village/smallseasons.js';
import { daysIn, seasonSigns } from '../src/village/calendar.js';
import { passing } from '../src/almanac.js';

// ── Seventy-two small seasons, one after another, all year long ──
assert.equal(smallSeasons.length, 72); assert.equal(new Set(smallSeasons.map(s => s.kanji)).size, 72); assert.deepEqual([...smallSeasons.map(s => s.number)].sort((a, b) => a - b), Array.from({ length: 72 }, (_, i) => i + 1));
smallSeasons.forEach((s, i) => { const next = smallSeasons[i + 1]?.from ?? smallSeasons[0].from + 365, long = next - s.from; assert.ok(long >= 3 && long <= 6, `${s.words} lasts ${long} days`); assert.ok(/^\p{Script=Han}+$/u.test(s.kanji) && s.romaji && s.words && s.words.length < 48, s.words); });
const turns = Array.from({ length: 4000 }, (_, i) => i / 4000), on = (month, day) => { const from = (Date.UTC(month > 3 ? 2025 : 2026, month - 1, day) - Date.UTC(2025, 3, 4)) / 864e5; return smallSeason(turns.reduce((a, b) => Math.abs(daysIn(b) - from - .5) < Math.abs(daysIn(a) - from - .5) ? b : a)).words; };
assert.equal(on(3, 27), 'The first cherry blossoms'); assert.equal(on(3, 31), 'Distant thunder'); assert.equal(on(12, 28), 'Deer shed their antlers'); assert.equal(on(1, 1), 'Wheat sprouts under the snow');
for (let turn = 0; turn < 1; turn += .001) assert.ok(smallSeason(turn));

// The words of welcome keep to the season: no petals in the snow.
const words = (month, day, snow = 0) => { const from = (Date.UTC(month > 3 ? 2025 : 2026, month - 1, day) - Date.UTC(2025, 3, 4)) / 864e5; return passing(seasonSigns(turns.reduce((a, b) => Math.abs(daysIn(b) - from) < Math.abs(daysIn(a) - from) ? b : a)), from, snow); };
assert.equal(words(4, 10), 'A wandering petal.'); assert.equal(words(6, 1), 'New leaves.'); assert.equal(words(8, 1), 'Cicadas, far away.'); assert.equal(words(9, 25), 'Crickets in the grass.'); assert.equal(words(11, 15), 'A falling leaf.'); assert.equal(words(12, 28, .6), 'Fresh snow, and no hurry.'); assert.equal(words(1, 10), 'Bare branches, clear air.');

// ── Four seconds in, six out, and no jolt anywhere ──
assert.equal(breath(0), 0); assert.ok(Math.abs(breath(4) - 1) < 1e-9); assert.ok(breath(9.999) < 1e-3); let fastest = 0; for (let t = 0; t < 20; t += .05) { assert.ok(breath(t) >= 0 && breath(t) <= 1); fastest = Math.max(fastest, Math.abs(breath(t + .05) - breath(t)) / .05); } assert.ok(fastest < .45, `the breath runs at ${fastest}`);

// ── The buttons go when nobody needs them, and come back at the first touch ──
function page() { const names = new Set(), ears = {}; let open = null; return { open(x) { open = x; }, stir(name, e = { screenX: Math.random(), screenY: 0 }) { ears[name]?.(e); }, names, activeElement: null, querySelector: () => open, addEventListener(name, fn) { ears[name] = fn; }, body: { classList: { add: n => names.add(n), remove: n => names.delete(n) } } }; }
const run = (still, seconds) => { for (let t = 0; t < seconds; t += .1) still.update(.1); }, eye = () => ({ position: { x: 0, y: 2, z: 10, set(x, y, z) { Object.assign(this, { x, y, z }); } }, updateMatrixWorld() {} }), aim = { x: 0, y: 1, z: 0 };
{ const root = page(), still = makeStillness({ root }); run(still, 19); assert.ok(!still.on); run(still, 2); assert.ok(still.on && root.names.has('still')); for (const touch of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin']) { root.stir(touch); assert.ok(!still.on && !root.names.has('still'), touch); run(still, 21); assert.ok(still.on); } }
{ const root = page(), still = makeStillness({ root }), here = { screenX: 40, screenY: 9 }; root.stir('pointermove', here); run(still, 21); assert.ok(still.on); root.stir('pointermove', { ...here }); assert.ok(still.on, 'a pointer that rests does not wake anybody'); root.stir('pointermove', { screenX: 41, screenY: 9 }); assert.ok(!still.on); }
{ const root = page(), still = makeStillness({ root }); root.open({}); run(still, 60); assert.ok(!still.on, 'an open card keeps the buttons'); root.open(null); run(still, 3); assert.ok(still.on); }
{ let busy = true; const root = page(), still = makeStillness({ root, busy: () => busy }); run(still, 60); assert.ok(!still.on); busy = false; run(still, 21); assert.ok(still.on); busy = true; run(still, .1); assert.ok(!still.on, 'a fish on the line brings the buttons back'); }
// The eye leans only while a picture is drawn: it never wanders off, however long one sits there.
{ const root = page(), still = makeStillness({ root }), camera = eye(); run(still, 40); let far = 0; for (let i = 0; i < 6000; i++) { still.update(1 / 60); still.lean(camera, aim); far = Math.max(far, Math.hypot(camera.position.x, camera.position.y - 2, camera.position.z - 10)); still.back(camera); } assert.deepEqual([camera.position.x, camera.position.y, camera.position.z], [0, 2, 10]); assert.ok(far > .02 && far < .2, `the eye moves ${far} m`); }
{ const root = page(), still = makeStillness({ root, calm: () => true }), camera = eye(); run(still, 40); still.lean(camera, aim); assert.equal(camera.position.y, 2, 'whoever asked for less motion gets none'); assert.ok(still.on); }
console.log('stillness: 72 small seasons in step, the breath is even, the buttons come and go');
