// Faces. The lips follow the beats of the line that is being said, the brows and the corners of the mouth follow how it is meant and
// how it is taken, and a laugh is catching. What comes out is a wish; crowd.js mixes it with what eating or yawning asks of a face.
import { clamp, smooth } from './random.js';
import { beatsOf, lipsAt, laughing } from './speech.js';
import { singingMouth } from './bells.js';

// What a mood does to a face: corners of the mouth, brows up or down, inner ends of the brows up (+) or down (-), eyes wide.
const MOOD = { glad: [.75, .25, 0, 1], warm: [.6, .1, .15, .95], laugh: [1, .35, 0, .62], sad: [-.65, .1, .9, .82], worry: [-.4, .45, .8, 1.06], cross: [-.75, -.85, -1, .84], awe: [-.12, 1.15, .1, 1.2], sly: [.6, .35, -.4, .7], calm: [.14, 0, 0, 1], think: [-.05, .3, -.2, .9], ask: [.16, .75, .15, 1.04] }, REST = [0, 0, 0, 1], LIPS = { open: 0, round: 0, beat: 0 };
const SECOND = .5;                                                     // village minutes
export const newFace = luck => ({ seed: 1 + Math.floor(luck * 1e6), open: 0, round: 0, smile: 0, lift: 0, tilt: 0, wide: 1, beat: 0, sound: false, feel: '', sec: 0, t: 0, nods: 0, dip: 0, lean: 0, shake: 0, ha: 0, mirth: 0, g: 0, hands: null, heard: null });
const roll = F => { F.seed = (F.seed * 48271) % 2147483647; return F.seed / 2147483647; };

/** Is this person saying something at this very moment? Seconds into the line, or -1. */
export const inLine = (w, p) => p.say && w.t >= p.say.from && w.t < p.say.until ? (w.t - p.say.from) / SECOND : -1;
/** One moment of a face. `mate` is whom they are talking to: an actor, or the visitor. */
export function express(a, w, clock, dt, mate) {
  const F = a.mien, p = a.p, s = p.say, fast = dt > 0 && (w.t - F.t) / dt > 3; F.t = w.t; const sec = fast ? -1 : inLine(w, p), on = sec >= 0, line = on ? beatsOf(s.text) : null; F.sound = on; F.sec = sec; if (on) lipsAt(line, sec * (s.tongue ?? 1), LIPS); else if (a.aside) lipsAt(beatsOf(a.aside.text), clock - a.aside.from, LIPS); else LIPS.open = LIPS.round = LIPS.beat = 0;
  // A laugh comes at the end of the line, and it is catching.
  const o = mate?.p?.say, late = s && !fast ? (w.t - s.until) / SECOND : -1, other = o && !fast ? (w.t - o.until) / SECOND : -1; let ha = 0, mirth = 0; const laugh = (u, k) => { if (u >= 0 && u <= 1) { ha = Math.max(ha, k * laughing(u)); mirth = Math.max(mirth, k * Math.sin(u * Math.PI) ** .5); } }; if (s?.feel === 'laugh') laugh(late / 1.3, 1); if (o?.feel === 'laugh' && p.mood > .5) laugh((other - .15) / 1.15, .7); F.ha = ha; F.mirth = mirth;
  let open = Math.max(LIPS.open, ha * .85, F.feel === 'awe' && !on ? .22 : 0), round = LIPS.round; if (p.doing && !p.moving && ['singing', 'madal', 'jhyali'].includes(p.pose)) { open = Math.max(open, singingMouth(clock, p.pose === 'madal') * .9); round = .5; } if (p.wail) open = 1;
  const quick = 1 - Math.exp(-dt * 26), slow = 1 - Math.exp(-dt * 5.5); F.open += (open - F.open) * quick; F.round += (round - F.round) * quick; F.beat += (LIPS.beat - F.beat) * (1 - Math.exp(-dt * 14));
  // How it is meant, how it is taken, and how they feel when nobody is talking.
  const mine = on || late >= 0 && late < 1.8 ? MOOD[s.feel] : a.aside ? MOOD[a.aside.feel] : null, theirs = !mine && o && w.t >= o.from + .5 && other < 1.4 ? MOOD[o.feel] : null, k = mine ? 1 : theirs ? (o.feel === 'cross' ? .8 : .6) : 1, M = mine ?? theirs ?? REST, base = clamp((p.mood - .58) * .5, -.3, .22) - p.sick * .5; F.feel = mine ? (a.aside && !on ? a.aside.feel : s.feel) : theirs ? o.feel : '';
  F.smile += (base + M[0] * k - F.smile) * slow; F.lift += (M[1] * k + F.beat * .35 - F.lift) * slow; F.tilt += (M[2] * k + p.sick * .5 - F.tilt) * slow; F.wide += (1 + (M[3] - 1) * k - F.wide) * slow;
  // Whoever has just been told something nods, unless it was a scolding; and the head has its part in how a thing is meant.
  F.nods = 0; if (theirs && o !== F.heard && other > -.25) { F.heard = o; if (o.feel !== 'cross' && roll(F) < .7) F.nods = roll(F) < .4 ? 2 : 1; }
  F.dip += ((F.feel === 'sad' ? .13 : F.feel === 'think' && on ? -.10 : F.feel === 'awe' ? -.05 : 0) - F.dip) * slow; F.lean += ((F.feel === 'ask' ? .13 : F.feel === 'worry' || F.feel === 'warm' ? .07 : F.feel === 'sly' ? -.10 : 0) * (a.luck > .5 ? 1 : -1) - F.lean) * slow; F.shake = on && (s.hands === 'no' || s.hands === 'shrug' && s.feel === 'cross') ? Math.sin(clock * 8.5) * .15 * smooth(0, .3, sec) : 0; return F;
}
