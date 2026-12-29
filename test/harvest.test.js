// The harvest: every stalk falls in front of somebody's sickle, all of it in time, and whoever asks for the season sees it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld } from '../src/village/world.js';
import { paddies, plots } from '../src/village/plan.js';
import { BUNDLES, LANES, STOOKS, atRack, hanging, placeIn, stook, stookAt, turnOf } from '../src/village/harvest.js';
import { openVillage } from '../src/village/opening.js';
import { makeSeasons } from '../src/village/seasons.js';
import { makeHours } from '../src/village/hours.js';
import { openingOn } from '../src/village/calendar.js';

const baked = day => JSON.parse(readFileSync(new URL(`../src/assets/real/year/day-${String(day).padStart(2, '0')}.bin`, import.meta.url), 'utf8'));
const within = (p, q, room = .4) => Math.abs(q.x - p.x) < p.w / 2 + room && Math.abs(q.z - p.z) < p.d / 2 + room;

{ // Whoever cuts stands right at the line between what is cut and what is not.
  const [p] = paddies; for (let lane = 0; lane < LANES.paddy; lane++) for (let done = .02; done < 1; done += .03) { const at = placeIn(p, 'paddy', lane, done, 'reap'); assert(within(p, at), 'in the field'); let near = 9; for (let x = -p.w / 2 + .1; x < p.w / 2; x += .25) for (let z = -p.d / 2 + .1; z < p.d / 2; z += .25) { const t = turnOf(p, x, z); if (t.lane === lane && Math.abs(t.order - done) < .035) near = Math.min(near, Math.hypot(p.x + x - at.x, p.z + z - at.z)); } assert(near < 1.3, `lane ${lane}, ${done.toFixed(2)}: the sickle reaches (${near.toFixed(2)} m)`); }
  const seen = new Set(); for (let x = -p.w / 2 + .05; x < p.w / 2; x += .2) for (let z = -p.d / 2 + .05; z < p.d / 2; z += .2) { const t = turnOf(p, x, z); assert(t.order >= 0 && t.order <= 1); seen.add(t.lane); } assert.equal(seen.size, LANES.paddy);
  for (let i = 0; i < BUNDLES; i++) assert(within(p, atRack(p, i))); for (let l = 0; l < LANES.paddy; l++) for (let k = 0; k < STOOKS; k++) assert(within(p, stookAt(p, l, k))); }

// ── The harvest itself, from the morning the first field is ripe ─────────────
const w = createWorld(7, baked(15)), cut = new Map(), stages = new Map(paddies.map(p => [p.id, new Set()])), reapers = new Set(), poses = new Set(); let far = 0, checks = 0, crowd = 0; const share = new Map(); let before = new Set();
while (w.now.day < 24) { const hands = new Set(before); w.advance(1); let out = 0; before = new Set(); for (const p of w.people) if (p.row) { before.add(p.row.at); hands.add(p.row.at); } for (const p of w.people) { const act = p.plan?.steps?.[p.plan.i]?.act; if (!p.doing || p.hidden || !p.row || !['reap', 'thresh'].includes(act)) continue; const field = paddies.find(f => f.id === p.row.at); if (!field) continue; out++; reapers.add(p.id); poses.add(p.pose); if (!p.moving) { checks++; if (!within(field, p, 1.2)) far++; } }
  crowd = Math.max(crowd, out);
  for (const p of paddies) { const f = w.land.fields[p.id]; stages.get(p.id).add(f.stage); const done = f.stage === 'ripe' ? f.work ?? 0 : null, was = share.get(p.id); if (done !== null && was !== undefined && done > was) assert(hands.has(p.id), `${p.id}: nothing falls by itself`); share.set(p.id, done ?? 0); if (f.stage === 'racked' && !cut.has(p.id)) cut.set(p.id, w.now.day + w.now.hour / 24); for (let l = 0; l < LANES.paddy; l++) for (let k = 0; k < STOOKS; k++) { const s = stook(f, l, k); assert(s >= 0 && s <= 1); } assert(hanging(f) >= 0 && hanging(f) <= BUNDLES); } }
assert.equal(cut.size, paddies.length, `every paddy is cut (${cut.size} of ${paddies.length})`); for (const p of paddies) assert(!['ripe', 'racked'].includes(w.land.fields[p.id].stage), `${p.id} is threshed and carried in (${w.land.fields[p.id].stage})`);
assert(reapers.size >= 12 && crowd >= 5, `many hands (${reapers.size}, ${crowd} at once)`); assert(far <= checks * .01, `they work where they stand (${far} of ${checks})`); for (const pose of ['scythe', 'bind', 'rack']) assert(poses.has(pose), `somebody does ${pose}`); assert(Math.max(...cut.values()) < 19, 'cut before the weather turns'); assert(plots.length > 0);

{ // The sixth button: straight to the harvest, with somebody at it.
  const real = new Date(2026, 11, 28), v = createWorld(undefined, openVillage(baked(openingOn(real).day), real)), hours = makeHours(v, () => {}); let told = ''; const seasons = makeSeasons({ world: v, hours, load: async day => baked(day), veil: async (change, name) => { told = name; change(); }, today: () => real });
  for (const hour of [9, 13, 23, 3]) { v.advance((((hour - v.now.hour) % 24 + 24) % 24) * 60); assert(await seasons.choose('harvest')); assert.equal(told, 'harvest'); assert.equal(seasons.chosen, 'harvest'); assert(v.now.hour > 7.9 && v.now.hour < 17, `by day (${v.now.hour.toFixed(1)})`); assert(v.climate.rain < .5, 'and dry'); const ripe = () => paddies.filter(p => v.land.fields[p.id].stage === 'ripe').length; assert(ripe() >= 2, `the rice is ripe (${ripe()})`); let busy = 0; for (let i = 0; i < 90; i++) { v.advance(1); busy = Math.max(busy, v.people.filter(p => p.doing && /^paddy/.test(p.at ?? '')).length); } assert(busy >= 2, `and ${busy} are out cutting`); } }
console.log(`Harvest: ${reapers.size} people cut, bound and hung ${paddies.length} paddies, up to ${crowd} at once, the last on day ${Math.max(...cut.values()).toFixed(1)}; nothing fell by itself.`);
