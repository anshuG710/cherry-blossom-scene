// A conversation with the visitor. Whoever is spoken to stops where they are, lays down what they are at, turns round and
// stays: the plan they had waits until goodbye has been said. They fill a silence themselves, and only leave of their own
// accord when the bell rings, or when nothing has been said to them for a long while. All plain numbers, no view.
import { canWalk } from '../navigation.js';
import { isChild } from './people.js';
import { quit, read, toGuest } from './chatter.js';
import { linesOf } from './talk.js';
import { unhark } from './bellcall.js';

/** Village minutes, two to a second: how long somebody waits for another word, and after how much silence they say something themselves. */
export const PATIENCE = 60, SILENCE = 5;
/** What becomes of a pose while its owner talks. Whoever sits stays seated and an angler keeps the rod; everybody else straightens up. */
const RESTS = { sit: 'sit', floor: 'floor', fish: 'fish', desk: 'sit', milk: 'sit', read: 'floor', singing: 'floor', madal: 'floor', jhyali: 'floor' };
const FAREWELL = ['[warm,wave]It was good to talk. Until next time.', '[glad,wave]Come by again.', '[calm,nod]Well then. Take care of yourself.', '[warm,wave]I had better get on. Until later!'], NIGHT = ['[warm,wave]Sleep well.', '[calm,nod]Good night. Mind the steps in the dark.'], KID = ['[glad,wave]Bye!', '[glad,wave]Bye-bye! Come and play next time.'];
const LEAVE = ['[calm,wave]I must get on. We will finish this another time.', '[warm,wave]Duty calls. Until later!'], KID_LEAVE = ['[glad,wave]I am off, then. Bye!'];
const ASKS = ['[warm]No hurry. I have a moment.', '[ask,palm]And you? How do you like the valley?', '[ask]Was there something you wanted to know?'], KID_ASKS = ['[ask]What are you thinking about?', '[ask]Do you want to know a secret? I have not got one.'];
const choose = (w, p, list) => list[(p.n + Math.floor(w.t)) % list.length];
/** Out loud, unless they are somewhere out of sight and hearing. */
const utter = (w, p, line, gap = 0) => { if (!p.hidden) toGuest(w, p, line, gap); return line; };

/** Ask somebody for a moment of their time. False if they have none: asleep, away, called to a fire, on the ladder of the bell tower, or before the god at the evening aarti. */
export function attend(w, p) {
  if (p.visit) { p.visit.going = false; return true; }
  if (p.away || p.climb || p.plan?.kind === 'alarm' || p.plan?.kind === 'sleep' && p.doing || p.at === 'mandir' && w.mandir.aarti) return false;
  quit(w, p); unhark(p); p.talk = 'guest'; p.visit = { since: w.t, idle: 0, quiet: 0, said: 0, alone: 0, going: false, pose: null, heard: new Set() }; return true;
}
/** Their answer to something the visitor said, `gap` minutes after it. */
export function answer(w, p, line, gap = 0) { const v = p.visit; if (v) { v.said++; v.idle = v.alone = 0; v.going = false; v.heard.add(read(line).text); } return utter(w, p, line, gap); }
/** Goodbye. The last word is said before the first step is taken; whoever was only looked at goes on without one. Returns what they say, or null. */
export function part(w, p, line = null) {
  const v = p.visit; if (!v || v.going) return null; if (!v.said) { free(p); return null; }
  v.going = true; return utter(w, p, line ?? choose(w, p, isChild(p) ? KID : w.now.hour > 19.5 || w.now.hour < 4 ? NIGHT : FAREWELL));
}
/** No time for goodbyes. */
export function excuse(w, p, line) { utter(w, p, line); free(p); }
/** Back to whatever it was. */
function free(p) { if (p.visit.pose) p.pose = p.visit.pose; p.visit = null; p.talk = null; }

/** Keeps somebody where they are, and says whether they stand yet: out of a doorway they first take the last few steps. */
export function hold(w, p) {
  const v = p.visit; if (v.pose === null && p.path.length > 1 && w.t - v.since < 1 && (p.leg?.through || !canWalk(p.x, p.z))) return false;
  v.pose ??= p.doing || !p.path.length ? p.pose : 'stand'; p.pose = RESTS[v.pose] ?? 'stand'; p.moving = false; p.vx = p.vz = 0; return true;
}
/** Something of their own to say, that the visitor has not heard yet. */
function remark(w, p) {
  const v = p.visit, own = v.alone % 2 ? null : linesOf(w, p).find(l => !v.heard.has(read(l).text)), line = own ?? choose(w, p, isChild(p) ? KID_ASKS : ASKS); v.alone++; v.heard.add(read(line).text); utter(w, p, line);
}
export function tickVisits(w, minutes) {
  for (const p of w.people) {
    const v = p.visit; if (!v) continue; v.idle += minutes; if (p.say?.to === 'guest' && w.t < p.say.until) { v.quiet = 0; continue; } if (v.going) { free(p); continue; } v.quiet += minutes;
    if (v.idle > PATIENCE) part(w, p, choose(w, p, isChild(p) ? KID_LEAVE : LEAVE)); else if (v.said && v.alone < 2 && v.quiet > SILENCE * (1 + v.alone)) remark(w, p);
  }
}
