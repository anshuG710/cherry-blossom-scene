// What the bell of the hours means to those who hear it. Six strokes in the morning get the village out of bed, twelve send
// it to lunch, and six in the evening call the children home and shut the shop. In between it only says how late it is.
// Whoever is outdoors when one of the three great bells begins stops for a breath and looks up at the hill.
import { clamp } from './random.js';
import { bellHill } from '../places.js';
import { isChild } from './people.js';
import { ACTS } from './jobs.js';
import { speak, speaking } from './chatter.js';
import { signals, DRAW } from './hourbell.js';
import { keeperUp } from './bellkeepers.js';

/** Who is needed when the others put down their tools: at the stove, by a sickbed, behind the counter, at the altar. */
const KEEPS = { noon: new Set(['cook', 'nurse', 'doctor', 'shop', 'tea', 'priest', 'bell']), evening: new Set(['nurse', 'doctor', 'priest', 'tea', 'bell']) };
/** Out of bed before any bell: the cows, the temple and the first bus do not wait. */
const EARLY = { herd: 4.8, priest: 4.8, driver: 6.1, student: 6.1 };
/** When somebody gets up. The young and the busy wait for the morning bell, the old are often awake before it; without a bell people wake by the light and by habit. */
export function risesAt(w, p) {
  if (p.job === 'bell') return keeperUp(w, p); const bell = signals(w.bell).morning, own = EARLY[p.job]; if (isChild(p)) return bell === null ? 6.6 : bell + .4; if (bell === null) return own ?? (p.age > 64 ? 5.4 : 6.1);
  return Math.min(own ?? 9, p.age > 64 ? Math.min(5.4, bell) : bell + .05);
}
/** Hours since one of the three bells, or null before it and on days without. */
export function sinceBell(w, kind, h = w.now.hour) { const at = signals(w.bell)[kind]; return at === null || h < at ? null : h - at; }

const LINES = {
  noon: ['[glad,up]There goes noon. Lunch!', '[laugh,up]My stomach heard that before my ears did.', '[calm,nod]Twelve. The rest can wait until I have eaten.', '[glad]There it goes. Twelve strokes, and then soup.'],
  evening: ['[warm,up]The evening bell. That is enough for one day.', '[calm,up]Listen. The hill says good night.', '[think,up]Already? I was only going to finish one more thing.'],
  child: ['[sad,wave]That is the evening bell. I have to go home!', '[glad,wave]The bell! Until tomorrow!', '[sad]Why does it never ring late?'],
  morning: ['[warm,up]There it is. Now the others will be up.', '[calm,up]Good morning, old bell.', '[glad]I am up before the bell again.'],
};
/** What can be put down at any minute: work that goes on by the minute, or mere waiting. A load is carried to its end, and nobody jumps off the bus. */
const loose = s => s && !['board', 'ride'].includes(s.act) && (!s.act || (ACTS[s.act]?.each && !ACTS[s.act].done)), lag = p => 4 + p.n * 7 % 11;
/** The first stroke of one of the great bells reaches the valley. */
export function hearBell(w, toll) {
  const { kind } = toll; if (kind === 'hour') return; let says = kind === 'morning' ? 1 : 2; const begins = w.t + DRAW * .5 + .5;
  for (const p of w.people) {
    const plan = p.plan, s = plan?.steps[plan.i]; if (p.away || plan?.kind === 'alarm') continue;
    if (kind === 'morning' && plan?.kind === 'sleep' && p.doing && p.sick < .55 && risesAt(w, p) < toll.hour + .1) p.left = Math.min(p.left, lag(p));
    if (kind !== 'morning' && plan?.kind === 'work' && !KEEPS[kind].has(p.job)) { p.knocks = w.t + lag(p) * .5; if (p.doing && loose(s)) p.left = Math.min(p.left, Math.ceil(lag(p) * .5)); }
    if (kind === 'evening' && isChild(p) && p.doing && plan && ['play', 'stroll'].includes(plan.kind)) p.left = Math.min(p.left, Math.ceil(lag(p) * .5));
    // Outdoors people stop where they are. The old ones and the priest fold their hands for it. Whoever is in conversation with the visitor stays with them.
    if (p.hidden || p.inside || p.visit || p.plan?.duty || w.climate.storm > .5) continue; const folds = p.age > 66 || p.job === 'priest';
    if (!p.chat && !(isChild(p) && p.n % 2)) p.hark = { from: begins + p.n * .37 % .8, until: begins + (folds ? 5 : 2.2) + p.n * .53 % 1.4, folds, on: false };
    const words = LINES[isChild(p) ? (kind === 'evening' ? 'child' : null) : kind]; if (says > 0 && words && !p.chat && !speaking(w, p) && (p.n + w.now.day) % 3 === 0) { says--; speak(w, p, words[(w.now.day * 3 + p.n) % words.length], 'all', begins - w.t + 1.4 + says * 3); }
  }
}
/** Work whose worker has heard the bell is over with the step they were at. */
export const knocksOff = (w, p) => p.knocks !== undefined && w.t >= p.knocks && w.t - p.knocks < 40 && !p.doing && !p.carry && p.plan?.kind === 'work';

const UPRIGHT = new Set(['stand', 'talk', 'hoe', 'fork', 'scythe', 'sweep', 'plant', 'sow', 'pick', 'rake', 'water', 'reach', 'hang', 'play']);
/** Is this body standing still for the bell? Turns it to the hill at the first stroke, and gives it back to what it was doing. */
export function harking(w, p) {
  const k = p.hark; if (!k) return false; const over = w.t > k.until || w.t < k.from - 9 || p.hidden || p.plan?.kind === 'alarm';
  if (!over && w.t >= k.from && !k.on) { if (p.doing ? !UPRIGHT.has(p.pose) : !p.moving) { p.hark = null; return false; } Object.assign(k, { on: true, pose: p.pose, turn: p.turn, was: p.doing }); p.moving = false; p.vx = p.vz = 0; p.turn = Math.atan2(bellHill.x - p.x, bellHill.z - p.z); p.pose = k.folds && !p.wheels ? 'pray' : 'stand'; }
  if (over) unhark(p); return !over && k.on;
}
/** Called away from the bell by the visitor: back to how they stood before it. */
export function unhark(p) { const k = p.hark; if (k?.on && p.doing === k.was) { p.pose = k.pose; p.turn = k.turn; } p.hark = null; }
