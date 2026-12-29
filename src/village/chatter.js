// People talking. A conversation is a small thing of its own: who stands in it, whose turn it is, what is still to be said
// about the matter at hand. A behaviour tree picks what comes next (greet, finish the subject, make up, tell news, invite,
// ask back, small talk, part), topics.js finds the words in the state of the world. Talking has consequences: news travels,
// friends grow closer, somebody brings soup, two neighbours agree on tea and then really go. All plain numbers, no view.
import { clamp, dice } from './random.js';
import { beatsOf } from './speech.js';
import { isChild, kin, PEOPLE, COUPLES } from './people.js';
import { bondOf, pair, warm, amount, pack, spare, owe } from './barter.js';
import { newsFor, smallTalk, ownMatters, invites, disputes, witness, learn, calls, first, larder } from './topics.js';
import { TALES, taleOf } from './tales.js';
import { canWalk, onBridge } from '../navigation.js';
import { GOODS } from './market.js';

const SECOND = .5;                                                     // village minutes in a second
export const newChat = () => ({ luck: { seed: 4711 }, n: 0, facts: {}, said: {}, met: {}, rests: {}, cross: {}, meets: [], tale: null, tellers: 0, lost: 0, scan: 0 });
const chance = new WeakMap(), toss = w => { let d = chance.get(w); if (!d || d.state !== w.chat.luck) chance.set(w, d = dice(w.chat.luck)); return d; };

// ── How well people know each other ──────────────────────────────────────────
/** Where everybody starts: family closest, then colleagues and classmates, then those with the same tastes. */
export function kindred(bonds = {}) {
  for (const a of PEOPLE) for (const b of PEOPLE) if (a.id < b.id) { const k = pair(a.id, b.id); if (k in bonds) continue; const couple = COUPLES.some(c => c.includes(a.id) && c.includes(b.id)), like = a.likes.filter(x => b.likes.includes(x)).length, young = isChild(a) && isChild(b), craft = a.job === b.job && !young; if (couple) bonds[k] = .84; else if (a.home === b.home) bonds[k] = .66; else if (young || craft || like > 1) bonds[k] = .3 + (young ? .10 : 0) + (craft ? .08 : 0) + like * .03; } return bonds;
}
/** A word for it. */
export function tieOf(w, a, b) { const k = kin(a, b); if (k !== 'friend') return k; const v = bondOf(w, a.id, b.id); return w.chat.cross[pair(a.id, b.id)] ? 'not on speaking terms' : v > .7 ? 'close friend' : v > .46 ? 'friend' : v > .34 ? 'good neighbour' : 'neighbour'; }

// ── Who has time to talk ─────────────────────────────────────────────────────
const CALM = new Set(['social', 'event', 'stroll', 'rest', 'eat', 'worship']), HUSH = new Set(['sleep', 'fish', 'dance', 'exercise', 'pray', 'ring', 'offer', 'wash', 'dubki', 'undress', 'dress', 'shoesOff', 'shoesOn', 'jal', 'pour', 'scoop', 'bless', 'aarti', 'clapping', 'singing', 'madal', 'jhyali', 'read', 'desk', 'teach', 'hose', 'milk', 'toll', 'rung', 'kindle']);
/** 'open' can turn round and stop for a talk, 'busy' talks over the work, 'play' shouts, null is not to be disturbed. */
export function ease(w, p) {
  if (p.away || p.hidden || p.visit || p.plan?.kind === 'alarm' || p.plan?.kind === 'sleep') return null; if (p.halt > w.t) return 'open'; if (p.queue?.there && !p.path.length) return 'open'; if (!p.doing || !p.plan || p.moving || HUSH.has(p.pose) && !(p.pose === 'fish' && !p.moving)) return null; if (p.at === 'mandir' && w.mandir.aarti) return null;
  if (p.pose === 'fish') return p.plan.kind === 'work' ? null : 'busy'; if (p.pose === 'play') return 'play'; return CALM.has(p.plan.kind) ? 'open' : 'busy';
}
const REACH = { open: 3.1, busy: 3.3, play: 5 };
const together = (p, q) => p.inside === q.inside && (!p.inside || p.at === q.at);

// ── One conversation ─────────────────────────────────────────────────────────
const by = (w, id) => w.people.find(p => p.id === id), TAG = /^\[(\w+)?(?:,(\w+))?\]/;
/** "[mood,hands]words" → its parts; without a mood the sentence itself decides. */
const FEELS = new Set(['glad', 'warm', 'laugh', 'sad', 'worry', 'cross', 'awe', 'sly', 'calm', 'think', 'ask']);
export function read(line) { const m = TAG.exec(line), text = m ? line.slice(m[0].length) : line, felt = FEELS.has(m?.[1]), feel = felt ? m[1] : /\?$/.test(text) ? 'ask' : /!$/.test(text) ? 'glad' : 'calm'; return { text, feel, hands: m?.[2] ?? (m && !felt ? m[1] : { laugh: 'laugh', ask: 'ask', think: 'think', cross: 'chop', sad: 'low', sly: 'shrug', awe: 'wide' }[feel] ?? 'beat') }; }
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
/** Somebody opens their mouth. `to` is an id, or 'all'. */
export function speak(w, p, line, to = null, gap = 0, k = null) {
  const { text, feel, hands } = read(line), tongue = isChild(p) ? 1.08 : p.age > 74 ? .84 : 1, long = beatsOf(text).long / tongue, from = w.t + gap; p.say = { text, feel, hands, to, from, until: from + long * SECOND, tongue, k }; w.chat.said[hash(text)] = w.t; p.voiced = (p.voiced ?? 0) + 1; return p.say;
}
export const speaking = (w, p) => p.say && w.t >= p.say.from && w.t < p.say.until ? p.say : null;
function view(w, k, a, b) {
  const key = pair(a.id, b.id), d = toss(w), c = { w, a, b, k, now: w.now, pair: key, bond: bondOf(w, a.id, b.id), kidA: isChild(a), kidB: isChild(b), cross: w.chat.cross[key], tie: (x, y) => bondOf(w, x.id, y.id), chance: d.next,
    /** The wording that has not been heard for longest. */
    one: (...lines) => { let best = null, old = Infinity; for (const l of lines) { if (l === undefined) continue; const t = (w.chat.said[hash(read(l).text)] ?? -9e5 - d.next() * 1e4); if (t < old) { old = t; best = l; } } return best; },
    closer: by => { warm(w, a.id, b.id, by); }, quarrel: why => { w.chat.cross[key] = { t: w.t, why }; warm(w, a.id, b.id, -.05); k.parting = 'cross'; } }; return c;
}
const HELLO = h => h < 10.5 ? ['Good morning', 'Ohayō', 'Morning'] : h < 17.5 ? ['Hello', 'Konnichiwa', 'Good day'] : ['Good evening', 'Konbanwa'];
export function greeting(w, a, b, d = toss(w)) { const nepal = a.home === 'adhikari' || (b?.home === 'adhikari' && d.next() < .6), list = HELLO(w.now.hour), word = nepal ? 'Namaste' : list[Math.floor(d.next() * list.length)], name = b ? calls(a, b) : null, hands = nepal ? 'namaste' : a.age > 55 || (b && b.age - a.age > 25) ? 'bow' : isChild(a) ? 'wave' : 'nod'; return `[glad,${hands}]${word}${name && d.next() < .75 ? `, ${name}` : ''}${isChild(a) ? '!' : '.'}`; }

// The tree. A node looks at the talk and answers whether it found something to say.
const any = (...nodes) => c => nodes.some(n => n(c)), all = (...nodes) => c => nodes.every(n => n(c)), when = test => c => !!test(c), never = n => c => (n(c), false);
// Somebody standing by has an opinion too.
const ASIDE = { laugh: ['[laugh]Stop it, both of you.', '[laugh]That is exactly how it was.', '[laugh]I must tell that at home.'], worry: ['[worry]That is not good.', '[think]Hm. Not good at all.'], sad: ['[sad]That is how it goes.', '[warm]It will get better.'], warm: ['[warm]You two.', '[warm,nod]That is well said.'], calm: ['[calm,nod]So it is.', '[think]I had not thought of that.', '[ask]Is that so?', '[calm,nod]My father used to say the same.'], glad: ['[glad]I am coming too!', '[glad]Good. Good.', '[sly]And nobody tells me anything.'] };
const push = (c, topic) => { const { k, w } = c; topic.lines = topic.lines.filter(l => l[1]); if (!topic.lines.length) return false; k.lines = topic.lines.map(([i, t]) => [i === 0 ? c.a.id : i === 1 ? c.b.id : i, t]); if (k.who.length > 2 && c.chance() < .5) { const x = k.who.filter(id => id !== c.a.id && id !== c.b.id), id = x[Math.floor(c.chance() * x.length)], feel = read(k.lines.at(-1)[1]).feel; k.lines.push([id, c.one(...(ASIDE[feel] ?? ASIDE.calm)), k.lines.at(-1)[0]]); } k.done = topic.done; k.fact = topic.fact; k.key = topic.key; k.subjects++; warmed(w, topic.key); const chat = w.chat, pk = `${c.pair}|${topic.key}`; chat.rests[pk] = w.t + (topic.every ?? 1) * 1440; if (topic.village) chat.rests[topic.key] = w.t + topic.village * 1440; if (topic.fact) learn(c.b, topic.fact, w); return next(c); };
/** The next line of the subject they are on. */
function next(c) {
  const { k, w } = c, l = k.lines.shift(); if (!l) return false; let p = by(w, l[0]); if (!p || !k.who.includes(p.id)) { k.lines = []; k.done = null; return false; } const others = k.who.filter(id => id !== p.id), to = l[2] ?? (p.id === c.a.id ? c.b.id : p.id === c.b.id ? c.a.id : others[0]);
  // Nobody answers with the very sentence they have just used on somebody else.
  if (p.say && w.t - p.say.until < 20 && p.say.text === read(l[1]).text) l[1] = c.one(...(ASIDE[read(l[1]).feel] ?? ASIDE.calm));
  const s = speak(w, p, l[1], to, 0, k.id); k.turn = p.id; k.last = p.id; k.until = s.until; k.turns++; heard(w, k, p, s); if (!k.lines.length && k.done) { const done = k.done; k.done = null; done(); w.chat.settled = (w.chat.settled ?? 0) + 1; } return true;
}
/** What a sentence does to the people in it. */
function heard(w, k, p, s) {
  const good = { laugh: 1.7, warm: 1.5, glad: 1.2, sly: 1.1, awe: 1.1, cross: -.8, sad: .9 }[s.feel] ?? 1; for (const id of k.who) { const q = by(w, id); q.talk = id === p.id ? (s.to && s.to !== 'all' ? s.to : k.who.find(x => x !== id)) : p.id; q.needs.company = clamp(q.needs.company + .008); if (s.feel === 'laugh' || s.feel === 'glad') q.needs.fun = clamp(q.needs.fun + .003); q.mood = clamp(q.mood + .0007 * good); if (id !== p.id) { const like = 1 + .25 * p.likes.filter(x => q.likes.includes(x)).length; warm(w, p.id, id, .0011 * good * like / Math.max(1, k.who.length - 1)); if (k.fact) learn(q, k.fact, w); } }
}
/** A subject that half the valley has just been over is stale for a while: the third remark on the blossom waits until evening. */
const sort = key => key.split(':')[0] === 'own' || key.split(':')[0] === 'pair' ? null : key.split(':')[0], warmth = (w, key) => { const x = w.chat.heat?.[sort(key)]; return x ? x[0] * .5 ** ((w.t - x[1]) / 150) * .9 : 0; }, warmed = (w, key) => { const k = sort(key); if (k && k !== 'thanks' && k !== 'sorry') (w.chat.heat ??= {})[k] = [warmth(w, key) / .9 + 1, w.t]; };
const pickFrom = (...finders) => c => { const { w, k } = c, chat = w.chat, d = toss(w); let best = null, top = 0; for (const f of finders) for (const x of f(c)) { if ((chat.rests[`${c.pair}|${x.key}`] ?? 0) > w.t || (chat.rests[x.key] ?? 0) > w.t) continue; const s = x.score + d.next() * 1.4 - warmth(w, x.key); if (s > top) { top = s; best = x; } } return best ? push(c, best) : false; };
const hail = c => { const { w, a, b, k } = c, day = w.now.day; if (w.chat.met[c.pair] === day || k.greeted) return false; w.chat.met[c.pair] = k.greeted = day; w.chat.met[c.pair] = day; const kinship = a.home === b.home; k.lines = [[a.id, kinship ? c.one('[warm,nod]There you are.', `[glad,nod]${w.now.hour < 11 ? 'Good morning' : 'Hello'}, you.`) : greeting(w, a, b)], [b.id, kinship ? c.one('[warm,nod]Here I am.', '[glad]Mm. Hello.') : greeting(w, b, a)]]; k.done = null; k.fact = null; k.key = 'hello'; return next(c); };
const part = c => { const { w, a, b, k } = c, d = toss(w); if (k.parting === 'done') return false; const cross = k.parting === 'cross'; k.parting = 'done'; if (a.home === b.home && !cross) { k.over = true; return true; } k.lines = cross ? [[a.id, c.one('[cross]I think I will go now.', '[cross]Good day.')]] : [[a.id, c.one('[calm]Well. I must get on.', `[warm]Good to see you, ${calls(a, b)}.`, '[calm]I will not keep you.', w.now.hour > 19 ? '[warm]Sleep well.' : '[glad]Until later.', c.kidA ? '[glad,wave]Bye!' : undefined)], [b.id, c.one(w.now.hour > 19 ? '[warm]Good night.' : '[glad]See you.', '[warm]Take care of yourself.', '[calm]Greetings at home.', '[calm,nod]Until next time.', '[glad]It was good to talk.', c.kidB ? '[glad,wave]Bye-bye!' : undefined)]]; k.done = () => { k.over = true; }; return next(c); };
const lull = c => { c.k.quiet++; c.k.next = c.w.t + 1.2 + toss(c.w).next() * 2.4; if (c.k.quiet > 2) c.k.parting ??= 'soon'; return true; };
const TREE = any(
  all(when(c => c.k.lines.length), next),
  all(when(c => c.k.parting), part),
  all(when(c => !c.k.turns && c.k.manner !== 'play'), hail),
  all(when(c => c.cross), pickFrom(c => smallTalk(c).filter(x => x.key === 'sorry'))),
  all(when(c => c.k.subjects >= c.k.enough), c => { c.k.parting = 'soon'; return part(c); }),
  all(when(c => c.k.manner === 'play'), pickFrom(smallTalk)),
  all(when(c => c.k.manner === 'busy'), pickFrom(newsFor, disputes, smallTalk, ownMatters)),
  pickFrom(newsFor, invites, disputes, ownMatters, smallTalk),
  // Nothing to say, but the other one may.
  c => { if (c.k.swapped) return false; c.k.swapped = true; [c.a, c.b] = [c.b, c.a]; c.kidA = isChild(c.a); c.kidB = isChild(c.b); return pickFrom(newsFor, invites, ownMatters, smallTalk)(c); },
  lull,
);
function begin(w, who, manner) { const d = toss(w), k = { id: ++w.chat.n, who, manner, lines: [], done: null, fact: null, key: '', turn: null, last: who[1], until: 0, next: w.t + d.next() * .8, turns: 0, subjects: 0, quiet: 0, since: w.t, greeted: 0, parting: null, enough: manner === 'open' ? 3 + Math.floor(d.next() * 4) : manner === 'halt' ? 1 + Math.floor(d.next() * 2) : 1 + Math.floor(d.next() * 2) }; w.talks.push(k); for (const id of who) { const p = by(w, id); p.chat = k.id; p.talk = who.find(x => x !== id); } return k; }
function end(w, k) { const pause = k.manner === 'open' ? 16 : 9; for (const a of k.who) { const p = by(w, a); if (p.chat === k.id) { p.chat = 0; p.talk = null; } for (const b of k.who) if (a < b) w.chat.rests[pair(a, b)] = w.t + pause + toss(w).next() * pause; } k.over = true; }
/** Takes somebody out of the talk they are in, because the visitor has spoken to them. A story ends with its teller. */
export function quit(w, p) { const k = p.chat && w.talks.find(k => k.id === p.chat); p.chat = 0; p.halt = 0; if (!k) return; k.who = k.who.filter(id => id !== p.id); k.lines = k.lines.filter(l => k.who.includes(l[0])); if (k.who.length < 2 || k.tale && taleOf(k.tale).by === p.id) end(w, k); }
const PARTING = ['[warm,wave]Until later!', '[calm,wave]I must go.', '[glad,wave]We will finish this another time.', '[calm,wave]Duty calls.', '[warm,wave]Look after yourselves.', '[glad,wave]I am off, then.'], leaving = (w, p) => isChild(p) ? (toss(w).next() < .5 ? '[glad,wave]Bye!' : '[glad,wave]Catch me if you can!') : PARTING[Math.floor(toss(w).next() * PARTING.length)];
function carry(w, k) {
  if (k.tale) return telling(w, k); if (w.t < k.until) return true; if (k.turn) { k.turn = null; k.next = Math.max(k.next, k.until + (k.lines.length ? .10 + toss(w).next() * .22 : .5 + toss(w).next() * (k.manner === 'open' ? 1.6 : 5))); }
  // Whoever has walked off is out of it; the rest go on.
  const gone = k.who.filter(id => { const p = by(w, id), o = k.who.map(x => by(w, x)).filter(x => x !== p); return !ease(w, p) || !o.some(q => together(p, q) && Math.hypot(p.x - q.x, p.z - q.z) < REACH[k.manner] + 1.4 || false); });
  if (gone.length) { for (const id of gone) { const p = by(w, id); if (k.turns > 3 && !p.hidden && !p.away && p.moving && k.parting !== 'done' && !speaking(w, p)) speak(w, p, leaving(w, p), null); if (p.chat === k.id) { p.chat = 0; p.talk = null; } } k.who = k.who.filter(id => !gone.includes(id)); k.lines = k.lines.filter(l => k.who.includes(l[0])); if (k.who.length < 2) { end(w, k); return false; } }
  if (k.over) { end(w, k); return false; } if (w.t < k.next) return true;
  // Whoever did not bring up the last subject goes next, more often than not; the shy leave it to others.
  const d = toss(w); let a = by(w, k.asker ?? k.who[0]); if (!k.lines.length) { const rest = k.who.filter(id => id !== k.asker).map(id => by(w, id)); if (k.subjects && d.next() < .68) a = rest[Math.floor(d.next() * rest.length)]; if (!k.who.includes(a?.id)) a = by(w, k.who[0]); k.asker = a.id; const others = k.who.filter(id => id !== a.id); k.other = others[Math.floor(d.next() * others.length)]; k.swapped = false; } else { a = by(w, k.asker); if (!k.who.includes(k.other)) k.other = k.who.find(id => id !== a.id); }
  const b = by(w, k.other); TREE(view(w, k, a, b)); return true;
}
/** People standing near each other with nothing pressing fall into talk, others join them, and neighbours at work pass the time. */
export function mingle(w) {
  const d = toss(w), free = []; for (const p of w.people) { const e = ease(w, p); if (e) free.push([p, e]); else if (!p.chat && !p.visit) p.talk = null; }
  for (const [p, e] of free) if (!p.chat && d.chance((e === 'open' ? .5 : e === 'play' ? .16 : .10) * (.6 + .7 * (1 - p.needs.company)) * (p.likes.includes('talk') ? 1.3 : 1))) {
    let best = null, top = 0; for (const [q, f] of free) { if (q === p || !together(p, q)) continue; const far = Math.hypot(p.x - q.x, p.z - q.z); if (far > Math.min(REACH[e], REACH[f]) || far < .2 || (w.chat.rests[pair(p.id, q.id)] ?? 0) > w.t) continue; const cross = w.chat.cross[pair(p.id, q.id)]; if (cross && w.t - cross.t < 60 * 9) continue; if (q.chat) { const k = w.talks.find(k => k.id === q.chat); if (!k || k.tale || k.deal || k.who.length > 3 || e !== 'open' || k.manner !== 'open' || k.parting || k.who.some(id => { const o = by(w, id); return Math.hypot(p.x - o.x, p.z - o.z) > 3.6; })) continue; } const s = bondOf(w, p.id, q.id) + .5 - far * .12 + (q.chat ? -.1 : .1); if (s > top) { top = s; best = [q, f]; } }
    if (!best) continue; const [q, f] = best; if (q.chat) { const k = w.talks.find(k => k.id === q.chat); k.who.push(p.id); k.enough += 1; p.chat = k.id; p.talk = q.id; if (w.chat.met[pair(p.id, q.id)] !== w.now.day && !k.lines.length) { w.chat.met[pair(p.id, q.id)] = w.now.day; k.lines.push([p.id, greeting(w, p, q), q.id], [q.id, greeting(w, q, p), p.id]); k.asker = p.id; k.other = q.id; k.done = null; k.fact = null; } } else begin(w, [p.id, q.id], e === 'play' || f === 'play' ? 'play' : e === 'busy' || f === 'busy' ? 'busy' : 'open');
  }
  // A cold is passed on along with the news.
  for (const k of w.talks) for (const a of k.who) { const p = by(w, a); if (p.sick > .3) for (const b of k.who) { const q = by(w, b); if (q !== p && q.sick < .05 && w.dice.chance(.0012 * p.sick)) { q.sick = .5; w.note(q, `Caught a cold, probably from ${first(p)}.`); } } }
}
/** People who meet on the way: a nod, a word, and now and then they stop. */
function passing(w) {
  const out = w.people.filter(p => p.moving && !p.hidden && !p.away && !p.inside && !p.halt && !p.visit && p.plan?.kind !== 'alarm' && !p.chat); if (out.length < 1) return; const day = w.now.day, d = toss(w), seen = w.chat.seen ??= {};
  for (const p of out) for (const q of w.people) {
    if (p.chat) break; if (q === p || q.hidden || q.away || q.inside || q.chat || q.visit || q.plan?.kind === 'alarm' || HUSH.has(q.pose) && !q.moving) continue; if (q.moving && q.id < p.id) continue; const dx = q.x - p.x, dz = q.z - p.z, far = Math.hypot(dx, dz); if (far > 3.4 || far < .4 || Math.sin(p.turn) * dx + Math.cos(p.turn) * dz < far * .2) continue; if (q.moving && Math.sin(p.turn) * Math.sin(q.turn) + Math.cos(p.turn) * Math.cos(q.turn) > .2 && w.chat.met[pair(p.id, q.id)] === day) continue;
    const key = pair(p.id, q.id); if (p.home === q.home && w.chat.met[key] === day || (seen[key] ?? -999) > w.t - 170 || w.chat.cross[key]) continue; seen[key] = w.t; if (speaking(w, p) || speaking(w, q)) continue; const firstTime = w.chat.met[key] !== day, bond = bondOf(w, p.id, q.id); if (!firstTime && d.next() > .3 + bond * .4) continue; w.chat.met[key] = day; w.chat.hails = (w.chat.hails ?? 0) + 1;
    // With time on their hands and something in common they stop altogether.
    const easy = x => x.moving ? x.plan && ['social', 'stroll', 'event', 'rest', 'errand', 'work', 'play'].includes(x.plan.kind) && !(x.carry?.kg > 9) && x.needs.food > .3 && x.path.length > 1 && canWalk(x.x, x.z) && !onBridge(x.x, x.z) && !x.leg?.through : ease(w, x) === 'open'; if (easy(p) && easy(q) && far < 2.7 && d.next() < (.10 + .5 * bond) * (1.5 - p.needs.company - q.needs.company * .4) * (newsFor(view(w, { lines: [] }, p, q)).length ? 1.5 : .9)) { const stay = 9 + d.next() * 7; for (const x of [p, q]) if (x.moving) { x.halt = w.t + stay; x.moving = false; x.vx = x.vz = 0; x.pose = 'stand'; } w.chat.stops = (w.chat.stops ?? 0) + 1; const k = begin(w, [p.id, q.id], 'open'); k.halt = true; k.enough = 1 + Math.floor(d.next() * 2); k.next = w.t; w.chat.met[key] = firstTime ? 0 : day; continue; }
    const hi = greeting(w, p, q); speak(w, p, hi, q.id); speak(w, q, greeting(w, q, p), p.id, .45 + d.next() * .3); warm(w, p.id, q.id, .002); p.needs.company = clamp(p.needs.company + .012); q.needs.company = clamp(q.needs.company + .012); break;
  }
}

// ── Over the counter ─────────────────────────────────────────────────────────
const kilo = (g, kg) => amount(g, Math.max(g === 'egg' ? .06 : .3, kg));
/** The words of a swap: both names of the goods, both offers, and where they meet. `d` is the deal of barter.js. */
function bargain(w, p, q, d) {
  const m = w.market, c = view(w, {}, p, q), lot = Math.max(.3, Math.min(2, (GOODS[d.want]?.target ?? 9) < 10 ? .5 : 1)), what = kilo(d.want, lot), give = d.give && d.give !== d.want ? d.give : null, at = rate => give ? kilo(give, lot * m.worth[d.want] * rate / m.worth[give]) : null, name = GOODS[d.want]?.name ?? 'that', out = [];
  if (!give) return [[p.id, c.one(`[ask,palm]I am short of ${name}, and my basket is empty.`, `[sad,palm]Could you spare some ${name}? I have nothing with me today.`)], [q.id, d.friend > .45 ? '[warm]Take it. You will bring something another day.' : '[think]Then you owe me one. I will remember it.'], [p.id, '[warm,heart]So will I.']];
  out.push([p.id, c.one(`[ask,point]What do you want for ${what}?`, `[ask,palm]I have ${GOODS[give]?.name ?? 'something'}. What is ${what} worth to you?`)]); out.push([q.id, c.one(`[calm,give]${cap(at(d.ask))}.`, `[sly,give]For you? ${cap(at(d.ask))}.`)]);
  if (d.rounds > 1) { out.push([p.id, c.one(`[laugh,no]${cap(at(d.ask))}! I would give ${at(d.bid)}.`, `[cross,no]That is robbery. ${cap(at(d.bid))}.`)]); out.push([q.id, c.one('[laugh,no]Then I might as well feed it to the goat.', '[sad,wide]Do you know how early I got up for that?', '[sly,no]You did not say that. The wind said that.')]); } if (d.rounds > 2) { out.push([p.id, c.one('[sly]The stall next door is quite friendly today.', '[think]It is a little small, though.')]); out.push([q.id, c.one('[laugh]Then go! …Wait. Come back.', '[cross]It is not small. It is concentrated.')]); }
  if (d.rounds === 1) out.push([p.id, d.friend > .5 ? c.one('[warm,nod]Done. And thank you.', '[glad,nod]You are too good to me.') : c.one('[calm,nod]That is fair.', '[glad,nod]Done.')]); else { out.push([p.id, c.one(`[think,give]${cap(at(d.rate))}, then. And we stay friends.`, `[calm,give]Let us meet in the middle: ${at(d.rate)}.`)]); out.push([q.id, c.one('[laugh,nod]Done!', '[calm,nod]Agreed. You drive me to the poorhouse.', '[glad,nod]Done. Take a good one.')]); } return out;
}
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
/** Buyer and keeper talk the price over. Returns the talk, whose `over` says that they have agreed. */
export function overCounter(w, p, q, d) { for (const x of [p, q]) if (x.chat) { const k = w.talks.find(k => k.id === x.chat); if (k && !k.deal) { k.who = k.who.filter(id => id !== x.id); if (k.who.length < 2) end(w, k); x.chat = 0; } } const busy = q.chat || q.visit; if (busy) return null; const k = begin(w, [p.id, q.id], 'open'); k.deal = true; k.enough = 0; k.lines = bargain(w, p, q, d); k.asker = p.id; k.other = q.id; k.next = w.t; k.done = () => { k.over = true; }; w.chat.met[pair(p.id, q.id)] = w.now.day; w.chat.deals = (w.chat.deals ?? 0) + 1; return k; }

// ── A story in the evening ───────────────────────────────────────────────────
export const STORY = [17.3, 19];
/** Which story is told tonight, by whom and where; null on other evenings. Every second evening, unless something else is on. */
export function tonight(w) { const { now } = w, chat = w.chat; if (now.day % 2 === 0 || w.festival) return null; const list = TALES.filter(t => { const p = by(w, t.by); return !p.away && p.sick < .3 && p.health > .45; }); if (!list.length) return null; const t = list[Math.floor(now.day / 2) % list.length]; return { ...t, day: now.day, on: now.hour > STORY[0] && now.hour < STORY[1], told: chat.tale?.day === now.day && chat.tale.over }; }
function story(w) {
  const t = tonight(w); if (!t || !t.on || t.told || w.talks.some(k => k.tale)) return; const teller = by(w, t.by); if (!(teller.doing && teller.at === t.at && teller.plan?.label === 'telling a story' && !teller.visit)) return; const ears = w.people.filter(q => q !== teller && q.doing && q.at === t.at && !q.hidden && ease(w, q) === 'open' && Math.hypot(q.x - teller.x, q.z - teller.z) < 9); if (ears.length < 2) return;
  for (const q of [teller, ...ears]) if (q.chat) { const k = w.talks.find(k => k.id === q.chat); if (k) end(w, k); } const k = begin(w, [teller.id, ...ears.map(q => q.id)], 'open'); k.tale = t.key; k.at = -1; k.lines = [[teller.id, `[warm]Come closer. Tonight: ${t.title}.`]]; w.chat.tale = { key: t.key, day: w.now.day, ears: ears.length, over: false };
}
function telling(w, k) {
  if (k.over) return false; if (w.t < k.until) return true; const t = taleOf(k.tale), teller = by(w, t.by), d = toss(w); if (!(teller.doing && teller.at === t.at)) { end(w, k); return false; } if (k.turn) { k.turn = null; k.next = k.until + (k.lines.length ? .35 : .9 + d.next() * .8); }
  for (const q of w.people) if (q !== teller && q.at === t.at && q.doing && !q.chat && ease(w, q) === 'open') { k.who.push(q.id); q.chat = k.id; } k.who = k.who.filter(id => { const p = by(w, id); if (p === teller || p.doing && p.at === t.at) return true; if (p.chat === k.id) { p.chat = 0; p.talk = null; } return false; });
  // The last pair of ears has gone home. Told far enough it counts; otherwise it is begun again when somebody comes.
  if (k.who.length < 2) { const far = k.at > t.lines.length * .6; if (far) { w.chat.tale.over = true; w.note(teller, `Told most of ${t.title}. Then everyone had to go home.`); } speak(w, teller, far ? '[sly]And how it ends, they will have to ask me tomorrow.' : '[calm]Well. It will keep.', null); end(w, k); return false; }
  if (w.t < k.next) return true;
  if (!k.lines.length) { k.at++; const said = t.lines[k.at]; if (said) { k.lines.push([teller.id, said]); const ask = t.ask[k.at], ears = k.who.filter(id => id !== teller.id).map(id => by(w, id)), who = ears.filter(isChild).sort(() => d.next() - .5)[0] ?? ears[Math.floor(d.next() * ears.length)]; if (ask && who) { k.lines.push([who.id, ask]); if (t.reply[k.at]) k.lines.push([teller.id, t.reply[k.at]]); } } else { const key = `tale:${t.key}`; w.chat.facts[key] = { kind: 'tale', tale: t.key, t: w.t, till: w.t + 60 * 72, src: [...k.who] }; for (const id of k.who) { const q = by(w, id); (q.knows ??= {})[key] = w.t; q.needs.fun = clamp(q.needs.fun + .25); q.needs.company = clamp(q.needs.company + .2); q.mood = clamp(q.mood + .02); if (q !== teller) warm(w, q.id, teller.id, .02); } w.chat.tale.over = true; w.chat.told = (w.chat.told ?? 0) + 1; w.note(teller, `Told ${k.who.length - 1} people about ${t.title}.`); end(w, k); return false; } }
  const [id, line] = k.lines.shift(), p = by(w, id), s = speak(w, p, line, id === teller.id ? 'all' : teller.id, 0, k.id); k.turn = id; k.until = s.until; k.turns++; for (const x of k.who) { const q = by(w, x); q.talk = x === id ? (id === teller.id ? k.who[1 + k.turns % Math.max(1, k.who.length - 1)] : teller.id) : id; } return true;
}

// ── The visitor ──────────────────────────────────────────────────────────────
/** Something said to the visitor: heard by everybody near, and seen on the lips. */
export function toGuest(w, p, line, gap = 0) { const k = p.chat && w.talks.find(k => k.id === p.chat); if (k && !k.tale) k.next = Math.max(k.next, w.t + 3); const s = speak(w, p, line, 'guest', gap); p.talk = 'guest'; p.guestAt = w.t; return s; }

// ── Every moment, and every minute ───────────────────────────────────────────
export function tickChat(w) {
  if (w.talks.length) w.talks = w.talks.filter(k => carry(w, k)); if (w.t - w.chat.scan > .4 || w.t < w.chat.scan) { w.chat.scan = w.t; passing(w); } for (const p of w.people) { if (p.halt && (p.halt < w.t || !p.chat || p.plan?.kind === 'alarm')) p.halt = 0; if (p.talk === 'guest' && w.t - (p.say?.until ?? 0) > 1.5 && !p.chat && !p.visit) p.talk = null; }
}
const LESSONS = ['[ask,point]Who can tell me where the river begins?', '[tell]And that is why the rice stands in water.', '[calm,count]Seven, fourteen, twenty-one. And then?', '[glad]Very nearly! Once more, from the top.', '[tell,wide]The whole valley was once the bottom of a lake.', '[calm,point]Copy that down. Neatly, please.', '[laugh]No. A frog is not a very small duck.', '[think]What would happen if there were no bees?', '[ask]What did the rain jar say this morning?', '[warm,nod]That is a better question than mine.', '[calm]Hands up. One at a time.', '[tell,size]A year of a tree is about as thick as that.', '[awe,up]Every light in this room comes out of that river.', '[sly]I can see you, even when I am writing.'];
export function minuteChat(w) {
  for (const p of w.people) if (p.pose === 'teach' && p.doing && !speaking(w, p) && toss(w).chance(.22)) { const d = toss(w), n = Math.floor(d.next() * LESSONS.length), l = LESSONS[n], old = w.chat.said[hash(read(l).text)]; if (old === undefined || w.t - old > 900) speak(w, p, l, 'all', d.next() * .5); }
  const m = w.minuteAt, chat = w.chat; if (m % 10 === 0) witness(w); mingle(w); story(w);
  if (m % 60 === 0) { for (const k in chat.said) if (w.t - chat.said[k] > 1440 * 5) delete chat.said[k]; for (const k in chat.rests) if (chat.rests[k] < w.t) delete chat.rests[k]; for (const k in chat.seen ?? {}) if (w.t - chat.seen[k] > 200) delete chat.seen[k]; chat.meets = chat.meets.filter(q => q.day * 24 + q.hour + 3 > w.now.day * 24 + w.now.hour); for (const p of w.people) if (p.heed) for (const k in p.heed) if (w.t - p.heed[k] > 1440 * 1.5) delete p.heed[k]; }
}
/** Ties that nobody looks after loosen a little; quarrels nobody mends are forgotten in the end. */
export function dayChat(w) { for (const k in w.bonds) { const [a, b] = k.split('+'), home = by(w, a)?.home === by(w, b)?.home, floor = home ? .6 : .32; if (w.bonds[k] > floor) w.bonds[k] -= (w.bonds[k] - floor) * .012; } for (const k in w.chat.cross) if (w.t - w.chat.cross[k].t > 1440 * 5) delete w.chat.cross[k]; for (const k in w.chat.met) if (w.chat.met[k] < w.now.day) delete w.chat.met[k]; }

// ── Because somebody said so ─────────────────────────────────────────────────
const step = (at, tag, min, more = {}) => ({ at, tag, min, ...more });
/** Plans that come out of conversations: soup for the ill, a basket for an empty house, an agreed hour, a story. */
export function errands(w, p, { h, bad, child, shift, off, H, front, wish }) {
  const out = [], home = w.homeOf(p), heed = p.heed ?? {}, chat = w.chat, now = w.now, work = shift && !off ? -1.6 : 0, only = label => !w.people.some(q => q !== p && q.home === p.home && q.plan?.label === label), left = key => { const f = heed[key]; return f !== undefined && w.t - f < 1500; };
  for (const m of chat.meets) if (m.day === now.day && m.who.includes(p.id) && !m.went[p.id] && h > m.hour - .35 && h < m.hour + .9 && bad < .5) { const host = m.host === p.home; out.push(wish(7 + work * .4, host && m.kind === 'dinner' ? 'having company at supper' : m.label, m.kind === 'dinner' ? 'eat' : m.kind === 'play' ? 'play' : 'social', m.kind === 'tea' && w.cups >= 1 ? step('tea', 'buyer', 2, { act: 'cup' }) : [], step(m.at, m.tag, m.kind === 'dinner' ? 55 : 48, { act: m.kind === 'dinner' ? 'dine' : m.kind === 'fish' ? 'fish' : m.kind === 'tea' && w.cups >= 1 ? 'chiya' : undefined, meet: m.id, host: m.host, need: { company: .010, fun: .006 } }))); }
  if (!child && h > 8 && h < 19.4 && bad < .6) for (const key in heed) { const [what, id] = key.split(':'); if (!left(key)) continue; if (what === 'sick') { const q = by(w, id), label = `bringing soup to ${first(q ?? p)}`; if (!q || q.away || q.sick < .2 || q.home === p.home || (chat.care?.[id] ?? -9) + .9 > now.day + h / 24 || larder(w, home) < 1.6 || w.people.some(o => o !== p && o.plan?.label === label)) continue; out.push(wish(6.4 + 2 * bondOf(w, p.id, id) + work * .5, label, 'errand', step(H, front, 8, { act: 'broth' }), step(w.homeOf(q).place, w.homeOf(q).place === 'store' ? 'buyer' : 'door', 9, { act: 'soup', arg: id, pose: 'talk', need: { company: .004 } }), step(H, front, 2, { act: 'putAway' }))); }
    else if (what === 'short') { const to = w.homes.find(x => x.id === id), label = `a basket for the ${to.name}s`; if (!chat.facts[`short:${id}`] || !only(label) || spare(w, home).reduce((a, x) => a + x.kg * w.market.worth[x.good], 0) < 2) continue; out.push(wish(6.8 + work * .5, label, 'errand', step(H, front, 6, { act: 'pack', limit: 9, most: 5 }), step(to.place, to.place === 'store' ? 'buyer' : 'door', 6, { act: 'gift', arg: id }), step(H, front, 2, { act: 'putAway' }))); }
    else if (what === 'silt' && w.works.plant.silt > .3 && p.age < 70 && !p.wheels && h < 16 && w.people.filter(o => o !== p && o.plan?.label === 'helping to clear the canal').length < 3) out.push(wish(5.4 + work * .7, 'helping to clear the canal', 'work', step(w.dice.chance(.6) ? 'intake' : 'forebay', 'silt', 60, { act: 'desilt', pose: 'fork', need: { company: .002 }, heed: key }))); }
  // A friend on a bench over there is a better reason to go out than the bench.
  if (bad < .4 && !work && h > 8 && h < 21.4) { let pal = null, best = .46; for (const q of w.people) if (q !== p && q.home !== p.home && q.doing && q.at && /^(seat|plaza|tea|bridge|hall|blossoms|torii|pati|pethi)/.test(q.at) && CALM.has(q.plan?.kind) && isChild(q) === child && !w.chat.cross[pair(p.id, q.id)] && w.people.filter(o => o.at === q.at && o.doing).length < 5) { const s = bondOf(w, p.id, q.id) - Math.hypot(p.x - q.x, p.z - q.z) * .003; if (s > best) { best = s; pal = q; } } if (pal) out.push(wish(.8 + (1 - p.needs.company) * 3.6 + best * 1.6, `keeping ${first(pal)} company`, 'social', step(pal.at, pal.at === 'tea' ? 'cup' : 'any', 24, { need: { company: .007, fun: .004 } }))); }
  // The story hour. Children do not need to be asked twice.
  const t = tonight(w); if (t && !t.told && bad < .5 && h > STORY[0] - 1.4 && h < STORY[1] - .5) { if (t.by === p.id) out.push(wish(8.6, 'telling a story', 'social', step(t.at, t.at === 'pati' ? 'sing' : 'table', 170, { act: 'tale', need: { company: .004, fun: .003 } }))); else if (h > STORY[0] - .3 && (child || p.needs.fun < .75 || p.needs.company < .6) && w.people.filter(o => o !== p && o.plan?.label === 'listening to a story').length < 7) out.push(wish((child ? 7.6 : 3.4) + (1 - p.needs.fun) * 2 - (p.wheels && t.at === 'pati' ? 9 : 0), 'listening to a story', 'social', step(t.at, t.at === 'pati' ? 'listen' : 'table', 90, { act: 'tale', need: { company: .005, fun: .005 } }))); }
  return out;
}
/** What those plans do when somebody gets there. */
export const KIND = {
  // On the mats until the story is out, or until it is clear that there will be none.
  tale: { each: w => { const t = w.chat.tale; return t?.day === w.now.day ? t.over : w.now.hour > STORY[1]; } },
  broth: { done(w, p) { const m = w.market.stock[p.home] ?? {}; for (const [g, kg] of [['veg', .25], ['rice', .15]]) m[g] = Math.max(0, (m[g] ?? 0) - kg); w.market.eaten.veg = (w.market.eaten.veg ?? 0) + .25; w.market.eaten.rice = (w.market.eaten.rice ?? 0) + .15; p.soup = true; } },
  soup: { each(w, p, s) { if (!s.said && p.soup) { s.said = true; speak(w, p, `[warm,give]It is only me, ${calls(p, by(w, s.arg))}. I brought some soup.`); } }, done(w, p, s) { const q = by(w, s.arg); (w.chat.care ??= {})[s.arg] = w.now.day + w.now.hour / 24; if (!q || !p.soup) return; p.soup = false; delete p.heed?.[`sick:${s.arg}`]; q.sick = Math.max(0, q.sick - .12); q.health = clamp(q.health + .012); q.needs.food = clamp(q.needs.food + .4); q.needs.company = clamp(q.needs.company + .25); q.mood = clamp(q.mood + .04); (q.thanks ??= {})[p.id] = { what: 'soup', t: w.t }; for (const id of w.homeOf(q).members) warm(w, p.id, id, id === q.id ? .05 : .02); w.note(q, `${first(p)} came by with soup.`); w.note(p, `Took some soup to ${first(q)}.`); w.chat.soups = (w.chat.soups ?? 0) + 1; } },
  gift: { each(w, p, s) { if (!s.said) { s.said = true; speak(w, p, '[sly]There. They will find it.'); } }, done(w, p, s) { const m = w.market, b = m.stock['bag:' + p.id] ?? {}, to = w.homes.find(h => h.id === s.arg); let rice = 0; const gave = {}; for (const g in b) { rice += b[g] * m.worth[g]; gave[g] = b[g]; m.stock[s.arg][g] = (m.stock[s.arg][g] ?? 0) + b[g]; b[g] = 0; } p.carry = null; delete p.heed?.[`short:${s.arg}`]; if (rice < .05) return; owe(w, s.arg, p.home, rice * .5); for (const id of to.members) { warm(w, p.id, id, .04); if (!isChild(by(w, id))) (by(w, id).thanks ??= {})[p.id] = { what: 'rice', t: w.t }; } w.note(p, `Left a basket at the ${to.name}s’ door.`); w.chat.gifts = (w.chat.gifts ?? 0) + 1; } },
};
/** A step of a meeting has come to its end. */
export function metUp(w, p, s) { const m = w.chat.meets.find(q => q.id === s.meet); if (!m) return; m.went[p.id] = w.t; const other = m.who.find(id => id !== p.id); if (m.went[other] && w.t - m.went[other] < 90) { warm(w, p.id, other, .05); w.chat.kept = (w.chat.kept ?? 0) + 1; const q = by(w, other); w.note(p, `${{ dinner: m.host === p.home ? `Had ${first(q)} over for supper.` : `Ate at the ${w.homes.find(h => h.id === m.host)?.name}s’.`, tea: `Had tea with ${first(q)}.`, fish: `Went fishing with ${first(q)}.`, talk: `Sat with ${first(q)} for a while.`, play: `Played with ${first(q)}.` }[m.kind]}`); if (m.kind === 'dinner') { const guest = m.host === p.home ? q : p, host = guest === p ? q : p; (guest.thanks ??= {})[host.id] = { what: 'dinner', t: w.t }; } } }
