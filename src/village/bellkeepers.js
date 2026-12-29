// The Tokitas keep the bell of the hours. Seiji has the watch from the first stroke of the day until one o'clock, Nagi the
// one after that, and whoever has it climbs the stairs in good time, goes up the ladder into the loft and stands at the rope
// when the hour is full. Between two bells there is a terrace to sweep, a lunch box and a view. At dusk both of them go
// round the tower with a burning taper and light the diyas. The hours never wait for them: when nobody is there, because of
// a storm or a cold, the clockwork in the tower swings the beam by itself, as it does every night.
import { clamp } from './random.js';
import { onHill, offHill, stairs, terrace, trail, inTower, diyas, lampStops } from '../bellhill.js';
import { sunTimes } from './calendar.js';
import { signals, tollAt, doneBy } from './hourbell.js';
import { ACTS } from './jobs.js';

const step = (at, tag, min, more = {}) => ({ at, tag, min, ...more }), AT = 'belltower';
/** Whose hours are whose: from the first one they ring to the last. In the dead of night the bed wins. */
const WATCH = { seijitokita: [5, 13], nagitokita: [14, 22] };
export const morningWatch = p => p.id === 'seijitokita';
/** Up before the birds: an hour on the mat after lunch belongs to it. */
export const siesta = p => morningWatch(p) && p.needs.rest < .62;
/** Everything that is done up in the loft, or at least under its roof. */
export const ROOFED = new Set(['inside', 'ladder', 'rope', 'lookout', 'mat']);
const DOOR = offHill(0, 3.2), LOFT = new Set(['rope', 'lookout', 'mat']), able = p => p && !p.away && p.sick < .4;

/** Who is at the rope for a full hour: the one whose watch it is. When they are ill the other takes the three great bells, and the clockwork the rest. */
export function ringerFor(w, hour) {
  const own = w.people.find(p => WATCH[p.id] && hour >= WATCH[p.id][0] && hour <= WATCH[p.id][1]); if (!own || able(own)) return own ?? null;
  return Object.values(signals(w.bell)).includes(hour) ? w.people.find(p => WATCH[p.id] && p !== own && able(p)) ?? null : null;
}
/** The next bell that is this keeper's to ring: its hour, and in how many minutes. */
function nextOf(w, p) {
  const h = w.now.hour, from = Math.floor(h + 1e-6) + 1; for (let i = 0; i < 24; i++) { const toll = tollAt(from + i, w.bell); if (toll && ringerFor(w, toll.hour) === p) return { hour: toll.hour, wait: (from + i - h) * 60 }; } return null;
}
/** Is somebody on the way in or out? Then the door of the tower stands open. */
export const atDoor = w => w.people.some(p => p.job === 'bell' && p.aloft == null && p.moving && Math.hypot(p.x - DOOR.x, p.z - DOOR.z) < 2.6 && (inTower(p.x, p.z) || p.path.slice(0, 3).some(q => inTower(q.x, q.z))));
/** Is anybody's hand on the rope? */
export const atRope = w => w.people.some(p => p.pose === 'toll' && p.doing);
/** Is the bell being rung just now, by this one? Until when, in minutes. */
function ringing(w, p) { const h = Math.floor(w.now.hour + 1e-6), toll = w.hold === null && w.bell.toll; if (!toll || toll.hour !== h || w.t - toll.t > 59 || ringerFor(w, h) !== p) return 0; return Math.max(0, (doneBy(h, w.bell) - w.now.hour) * 60); }

const CLIMB = .55;
export const onStairs = p => { if (p.z > trail.to + 2) return false; const { side, front } = onHill(p.x, p.z); return Math.abs(side) < stairs.half + .2 && front > terrace.half && front < stairs.to; };
/** How much slower somebody goes where they are: the stairs are steep, and there are nearly two hundred of them. */
export const uphill = p => onStairs(p) ? CLIMB : 1;
const upThere = p => { const { side, front } = onHill(p.x, p.z); return Math.max(Math.abs(side), Math.abs(front)) < terrace.half; };
/** Minutes it takes to be on the terrace, roughly. Snow costs time. */
function climbing(w, p) {
  if (upThere(p)) return 0; const PACE = 2.7 * (1 - w.climate.snow * .3); if (onStairs(p)) return (onHill(p.x, p.z).front - terrace.half) / (PACE * CLIMB);
  return (Math.hypot(p.x - trail.foot.x, p.z - trail.foot.z) * 1.25 + (stairs.to - terrace.half) / CLIMB) / PACE;
}
/** Minutes to be at the rope: from the loft, from the terrace, or from down there with a little to spare. */
const lead = (w, p) => p.aloft != null ? 6 : upThere(p) ? 16 : climbing(w, p) + 26;

// ── The diyas ────────────────────────────────────────────────────────────────
/** Minutes until a lamp that is filled now runs out of oil. Each gets enough for about midnight, no two alike, so they go out one by one. */
const oil = (w, i) => (23.4 + (i * 37 % 50) * .038 - w.now.hour - (w.now.hour < 12 ? 24 : 0)) * 60, LAST = 20.5;
/** `until`: for each lamp the minute at which it goes out. `seen`: the hour it was when somebody last looked, so that a clock that was moved is noticed. */
export const newDiyas = () => ({ until: diyas.map(() => 0), seen: null });
export const burning = (w, i) => w.diyas.until[i] > w.t;
/** From when on the lamps are lit: they should all burn when the sun has gone. */
const dusk = w => sunTimes(w.now.turn).set - .95, wet = w => w.climate.rain > .25 || w.climate.storm > .4;
/** Once a minute: rain gets into the lamps. And whoever turns the clock to an evening finds it as an evening is, not with everybody still on the stairs. */
export function tickDiyas(w) {
  const d = w.diyas, h = w.now.hour, leap = d.seen === null || Math.abs((h - d.seen + 36) % 24 - 12) > .3; d.seen = h;
  if (leap) { diyas.forEach((_, i) => { const left = oil(w, i); d.until[i] = left > 0 && (h < 12 || h > dusk(w) + 1) && !wet(w) ? w.t + left : 0; }); }
  if (w.climate.rain > .3) d.until.forEach((t, i) => { if (t > w.t) d.until[i] = t - w.climate.rain * (12 + i * 29 % 50); });
}
/** The stops that still have a dark lamp and nobody on the way to them. */
function dark(w, p) { const taken = new Set(w.people.flatMap(q => q !== p && q.plan?.duty === 'lamps' ? q.plan.steps.slice(q.plan.i).map(s => s.stop) : [])); return lampStops.flatMap((s, i) => !taken.has(i) && s.lamps.some(l => !burning(w, l)) ? [i] : []); }
const lampTime = (w, p, ahead = 0) => !wet(w) && w.now.hour + ahead / 60 >= dusk(w) && w.now.hour < (morningWatch(p) ? 19.8 : LAST);
ACTS.kindle = { each(w, p, s) { if (!s.near) { s.near = true; return false; } const lamps = lampStops[s.stop].lamps; while (s.lit < lamps.length && burning(w, lamps[s.lit])) s.lit++; if (s.lit < lamps.length) { w.diyas.until[lamps[s.lit]] = w.t + oil(w, lamps[s.lit]); s.lit++; } return s.lit >= lamps.length; } };

// ── The way to the rope ──────────────────────────────────────────────────────
/** Between terrace and loft there is a door and a ladder. Whatever step comes next, these come before it; null when there is nothing to climb. */
export function byLadder(p, s) {
  if (s.at === AT && s.tag === 'ladder') return null; const up = s.at === AT && LOFT.has(s.tag);
  if (up && p.aloft == null) return [...(inTower(p.x, p.z) ? [] : [step(AT, 'inside', 1)]), step(AT, 'ladder', 3, { act: 'rungs', climb: 1 })];
  return !up && p.aloft != null ? [step(AT, 'ladder', 3, { act: 'rungs', climb: -1 })] : null;
}
/** Setting off for a step up there. The ladder itself takes a body from one floor to the other. */
export function mount(p, s, spot) { delete p.climb; if (s.tag !== 'ladder') return; p.climb = s.climb; if (s.climb > 0) { p.x = spot.x; p.z = spot.z; p.aloft = spot.aloft; } }
ACTS.rungs = { done(w, p, s) { delete p.climb; if (s.climb < 0) { delete p.aloft; const foot = offHill(0, 2); p.x = foot.x; p.z = foot.z; p.hidden = true; } } };
/** At the rope until the last stroke has been struck. A clock that is moved lets go of it. */
ACTS.toll = { each(w, p, s) { const gone = ((w.now.hour - s.hour + 36) % 24 - 12) * 60; return !tollAt(s.hour, w.bell) || gone < -20 || gone >= (doneBy(s.hour, w.bell) - s.hour) * 60; } };

/** When the one watch relieves the other, and when all the lamps are burning, two people sit on the edge of the plinth for a while. */
function together(w, p, wait) {
  const q = w.people.find(q => WATCH[q.id] && q !== p), free = Math.min(wait, nextOf(w, q)?.wait ?? Infinity, morningWatch(p) || morningWatch(q) ? (20 - w.now.hour) * 60 : Infinity) - 18; if (!able(q) || p.needs.company > .94 || free < 5 || free > 60 || !['climb', 'watch', 'lamps'].includes(q.plan?.duty) || q.aloft != null && !q.climb) return null;
  return watch(w.diyas.until[0] > w.t ? 'sitting among the lamps' : w.now.hour < 15 ? 'handing over the watch' : 'talking on the steps of the bell tower', step(AT, 'pair', Math.min(24, free), { need: { company: .014, fun: .005 } }));
}
const ring = hour => ({ label: 'ringing the bell of the hours', kind: 'work', duty: 'ring', steps: [step(AT, 'rope', 90, { act: 'toll', hour })] });
const climb = label => ({ label, kind: 'work', duty: 'climb', steps: [step(AT, 'head', 1)] }), watch = (label, ...steps) => ({ label, kind: 'work', duty: 'watch', steps });
/** What a keeper has to do for the bell and the lamps right now, or null when their time is their own. */
export function bellDuty(w, p) {
  if (p.job !== 'bell' || !able(p)) return null; const up = upThere(p), loft = p.aloft != null, storm = w.climate.storm > .5, now = ringing(w, p); if (!up && storm) return null;
  const due = nextOf(w, p), wait = due?.wait ?? Infinity; if (now > 3 && up) return ring(Math.floor(w.now.hour + 1e-6)); if (wait <= lead(w, p)) return up ? ring(due.hour) : wait > climbing(w, p) + 2 ? climb('climbing up to the bell') : wait > 20 ? climb('late for the bell') : null;
  // A lunch box from home, in the loft where there is a mat and no wind.
  if (up && !storm && wait > (loft ? 24 : 40) && (p.needs.food < .42 || loft && p.needs.food < .66)) return { ...watch('eating a lunch box under the bell', step(AT, 'mat', 14, { act: 'eat', need: { rest: .002 } })), kind: 'eat' };
  if (!storm && lampTime(w, p, climbing(w, p))) {
    const left = dark(w, p); if (left.length && !up) return climb('going up to light the lamps'); const n = Math.floor((wait - (loft ? 24 : 17)) / 4.3);
    if (left.length && n > 0) { // From where they stand to the nearest dark lamp, and on round the tower: one with the sun, the other against it.
      const way = morningWatch(p) ? -1 : 1, near = left.reduce((a, i) => { const d = Math.hypot(lampStops[i].x - p.x, lampStops[i].z - p.z); return d < a[1] ? [i, d] : a; }, [left[0], Infinity])[0], from = left.indexOf(near), round = left.map((_, k) => left[((from + way * k) % left.length + left.length) % left.length]);
      return { label: 'lighting the diyas round the bell tower', kind: 'work', duty: 'lamps', steps: round.slice(0, Math.min(n, 5)).map(i => step(AT, `diya${i}`, lampStops[i].lamps.length + 2, { act: 'kindle', stop: i, lit: 0, need: { fun: .008, company: .008 } })) };
    }
  }
  if (!up) return null; const both = !storm && together(w, p, wait); if (both) return both; if (wait > 150 && !(lampTime(w, p, 60) && dark(w, p).length)) return null;
  // On watch.
  if (storm) return watch('waiting out the storm in the tower', step(AT, 'inside', clamp(wait - 14, 4, 30))); if (wait < (loft ? 34 : 27)) return watch('looking out over the valley', step(AT, 'lookout', Math.max(1, Math.ceil(wait) - (loft ? 6 : 15)), { need: { fun: .005, company: .002, rest: .0012 } }));
  const long = clamp(wait - (loft ? 26 : 18), 2, 26), n = w.dice.next(), need = { need: { fun: .007, company: .002, rest: .002 } };
  return p.needs.rest < .45 || n < .4 ? watch('resting on the steps of the bell tower', step(AT, 'sit', long, need)) : n < .72 ? watch('sweeping the terrace', step(AT, 'sweep', long)) : watch('looking out over the valley', step(AT, 'look', Math.min(16, long), need));
}
/** Has the time come to leave everything and go up, or to put the broom away and take the rope? */
export function calledUp(w, p) {
  if (p.job !== 'bell' || !p.plan || p.carry || !able(p) || p.climb || ['alarm', 'health'].includes(p.plan.kind)) return false; const { duty } = p.plan; if (duty === 'ring') return false; const up = upThere(p); if (w.climate.storm > .5 && !up) return false;
  if ((nextOf(w, p)?.wait ?? Infinity) <= (duty && up && p.aloft == null ? 13 : lead(w, p))) return duty !== 'climb'; return !duty && !p.plan.kept && lampTime(w, p, climbing(w, p)) && dark(w, p).length > 0;
}
/** Is it too late to go down into the village before the next bell? Then only what can be done at home is worth beginning. */
export function staysNear(w, p) { if (p.job !== 'bell' || !able(p) || upThere(p)) return false; return (nextOf(w, p)?.wait ?? Infinity) - lead(w, p) < 95 || lampTime(w, p, climbing(w, p) + 150) && dark(w, p).length > 0; }   // down to the shop and back up takes two and a half hours
/** When a keeper gets up: the first watch long before its bell, with time for breakfast and the stairs. */
export const keeperUp = (w, p) => morningWatch(p) ? Math.min(5.6, (signals(w.bell).morning ?? 7) - 1.8) : 7.4;
