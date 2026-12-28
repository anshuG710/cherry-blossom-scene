// Answers for the visitor: what is new, what a house could use, what somebody is busy with, and a word of welcome. All of it
// is looked up at that moment in what this person has heard, in their larder and in the work in front of them.
import { isChild, kin } from './people.js';
import { places } from './spots.js';
import { CUSTOMS, YEAR_DAYS } from './calendar.js';
import { SPECIES, REACHES } from './shoals.js';
import { wants, bondOf } from './barter.js';
import { guestOf, known } from './guest.js';
import { taleOf } from './tales.js';
import { greeting, tonight } from './chatter.js';

const first = p => p.name.split(' ')[0], cap = s => s.charAt(0).toUpperCase() + s.slice(1), LACK = { veg: 'vegetables', fruit: 'fruit', egg: 'eggs', milk: 'milk', fish: 'fish', soy: 'beans', honey: 'honey', rice: 'rice', goods: 'salt and oil', dried: 'dried fish', craft: 'a new basket', tools: 'tools', flower: 'garlands' }, FEAST = { hanami: 'the picnic under the blossom', bon: 'Obon', harvest: 'the harvest festival', newyear: 'the first visit of the year', tihar: 'Tihar', shivaratri: 'the night of Shiva' };
/** Everything this person has heard, freshest first, told to somebody from outside. */
export function tidings(w, p) {
  const who = id => { const q = w.people.find(x => x.id === id); return q === p ? 'I' : q ? first(q) : 'somebody'; }, house = id => w.homes.find(h => h.id === id)?.name ?? 'neighbours', at = id => (places()[id]?.name ?? 'the barn').replace(/^The /, 'the '), out = [];
  const TELL = {
    fish: f => `[glad,size]${who(f.who)} caught a ${SPECIES[f.id].name} of ${f.cm} centimetres, ${f.at === 'pier' ? 'off the pier' : `at ${REACHES[f.at]?.name ?? 'the river'}`}.`, shoal: f => `[calm,point]If you have a rod with you: the ${SPECIES[f.id].name} are at ${REACHES[f.at]?.name ?? 'the pool'}.`, deal: f => f.who === p.id && `[glad]I got ${f.got} from ${who(f.with)} for ${f.gave}. Do not tell anybody how.`,
    sick: f => f.who === p.id ? '[sad]I have a cold, that is what is new.' : `[worry]${who(f.who)} is in bed with a cold. We take turns with the soup.`, well: f => f.who === p.id ? '[glad]I am on my feet again!' : `[glad]${who(f.who)} is up and about again.`, short: f => p.home === f.home ? '[sad]To be honest, our jar is nearly empty. It happens.' : `[worry]The ${house(f.home)}s are short of food, I think. They would never say so.`,
    debt: f => p.home === f.from ? `[think]We still owe the ${house(f.to)}s a favour.` : null, stop: f => `[worry]The power station has stopped: ${f.why}. Go easy on the lamps.`, silt: () => '[calm]The canal is filling up with sand. Somebody will have to dig, and it will be everybody.', mend: f => `[think,point]${cap(at(f.at))} is losing boards. The Uedas know about it.`, ripe: () => '[glad,point]The rice is ripe! Look at the colour of it.', honey: () => '[glad]There is honey. A great deal of honey.',
    calf: f => `[glad]There is a calf in the barn. The name is ${f.name}.`, chicks: f => `[glad,count]${f.n === 1 ? 'A chick has' : `${f.n} chicks have`} hatched.`, fox: () => '[sad]The fox was in the hen house. One is missing.', stall: f => `[calm,point]The ${house(f.home)}s have ${f.goods.map(g => LACK[g] ?? g).join(' and ')} on their stall.`, feast: f => `[glad]Tomorrow is ${FEAST[f.what]}. You must stay for that.`, aarti: f => `[warm]There were ${f.n} of us at the lamps last night.`,
    guest: f => f.did === 'late' ? '[laugh]Somebody rang the temple bell in the middle of the night. We are all wondering who.' : `[sly]People say that a visitor ${{ bell: 'rang the bell at the temple', lamp: 'lit a lamp at the temple', flower: 'took flowers up to the temple', swap: `swapped with ${f.home ? `the ${house(f.home)}s` : 'Hiro'}` }[f.did]}. I wonder who that could be.`, tale: f => { const t = taleOf(f.tale); return `[tell]${t.by === p.id ? 'I told them' : f.src.includes(p.id) ? `${who(t.by)} told us` : `${who(t.by)} told the others`} about ${t.title}. ${cap(t.gist)}.`; }, rift: f => { const [a, b] = f.pair.split('+'); return a === p.id || b === p.id ? `[cross]${who(a === p.id ? b : a)} and I are not speaking at the moment.` : `[sad]${who(a)} and ${who(b)} have fallen out, over ${f.why}.`; },
  };
  for (const key in p.knows ?? {}) { const f = w.chat.facts[key], line = f && TELL[f.kind]?.(f); if (line) out.push([f.t + (f.who === p.id ? 200 : 0) + (['short', 'stop', 'sick', 'feast'].includes(f.kind) ? 500 : 0), line]); }
  const t = tonight(w); if (t && !t.told && w.now.hour < 18) out.push([w.t - 300, `[glad]There is a story tonight, at ${t.at === 'pati' ? 'the rest shelter by the temple' : 'the hall'}. ${t.by === p.id ? 'I am telling it' : `${who(t.by)} is telling it`}.`]);
  const soon = CUSTOMS[(w.now.yearDay + 1) % YEAR_DAYS]; if (soon && FEAST[soon]) out.push([w.t - 200, `[glad]Tomorrow is ${FEAST[soon]}!`]); return out.sort((a, b) => b[0] - a[0]).map(q => q[1]);
}
/** What would help, here and in the valley: things the visitor can really do something about. */
export function wishes(w, p) {
  const out = [], home = w.homeOf(p), lack = wants(w, home).slice(0, 2).map(x => LACK[x.good]).filter(Boolean), F = w.chat.facts; if (lack.length) out.push(`[think,palm]We are a little short of ${lack.join(' and ')}. If you have some to swap, you know where we are.`);
  for (const key in F) { const f = F[key]; if (f.kind === 'short' && f.home !== p.home) out.push(`[worry]The ${w.homes.find(h => h.id === f.home)?.name}s have very little left. A fish on their step would not be wrong.`); }
  if ((w.market.stock.mandir?.flower ?? 1) < .25 || w.mandir.flowers < .2) out.push('[calm,point]There are no flowers up at the temple. Sita sells marigolds.'); if (w.wild.litter > .25) out.push('[sad]Somebody should clear the river bank. Takumi cannot do it all alone.'); if (w.works.plant.silt > .4) out.push('[calm]The canal wants digging out. But that is our back, not yours.'); if (w.wild.fish < 62) out.push('[worry]Put the small ones back, if you go fishing. There are not so many this year.');
  const lonely = w.people.filter(q => q !== p && !q.away && q.needs.company < .28 && bondOf(w, p.id, q.id) > .3).sort((a, b) => a.needs.company - b.needs.company)[0]; if (lonely) out.push(`[warm]Say hello to ${first(lonely)}, if you pass by. ${lonely.age > 65 ? 'It is quiet in that house.' : 'I think it has been a long day over there.'}`);
  out.push(isChild(p) ? '[glad]We need one more for hide and seek!' : p.age > 65 ? '[warm]Need? Somebody to sit down for five minutes. That is all.' : '[calm]Nothing, thank you. Walk slowly, that is help enough.'); return out;
}
/** How they feel about the others, if one asks. No two of the family get the same words. */
const FEEL = {
  partner: n => [`[warm]${n} and I? We have stopped counting the years.`, `[laugh]${n} snores. I have got so used to it that I cannot sleep without.`, `[warm]I still look up when ${n} comes in. After all this time!`],
  child: n => [`[warm]${n} is the best thing that I ever did.`, `[laugh]${n} has my nose and nobody’s patience.`, `[warm]I worry about ${n}, and then ${n} worries that I worry.`, `[glad]Ask ${n} yourself! I am always the last to hear.`],
  parent: n => [`[calm]${n} worries too much. That is what they are for.`, `[warm]Everything I can do with my hands, I have from ${n}.`, `[laugh]${n} still asks whether I have eaten.`],
  sibling: n => [`[laugh]${n}? We share a roof and nothing else. No, that is a lie.`, `[sly]${n} still owes me something from last winter.`, `[warm]Nobody makes me laugh the way ${n} does.`],
  grandchild: n => [`[warm]${n} walks too fast for me. I have stopped asking for slower.`, `[glad]${n} asks me things that I have not thought about for fifty years.`], grandparent: n => [`[glad]${n} knows everything, but you have to wait for it.`, `[warm]${n} always has something in a pocket for me.`],
  friend: n => [`[warm]I can sit with ${n} for an hour, and neither of us has to say anything.`, `[glad]If the roof came off tonight, I would knock at ${n}’s door first.`, `[laugh]${n} and I have had the same argument since spring. We like it.`, `[warm]${n} remembers what one said. That is rare.`], other: n => [`[glad]I like ${n}. We always end up talking.`, `[calm]${n} is good company. Never in a hurry.`, `[think]${n} and I ought to see more of each other.`],
};
export function aboutOthers(w, p) {
  const out = [], used = new Set(), list = w.people.filter(q => q !== p).map(q => [q, bondOf(w, p.id, q.id)]).sort((a, b) => b[1] - a[1]); for (const key in w.chat.cross) { const [a, b] = key.split('+'); if (a === p.id || b === p.id) out.push(`[cross]Not with ${first(w.people.find(q => q.id === (a === p.id ? b : a)))}. It was over ${w.chat.cross[key].why}. I would rather not talk about it.`); }
  for (const [q, v] of list.slice(0, 5)) { const k = kin(p, q), kind = FEEL[k] && k !== 'friend' ? k : v > .5 ? 'friend' : 'other', lines = FEEL[kind](first(q)); let n = (p.n * 5 + q.n) % lines.length; for (let i = 0; i < lines.length && used.has(kind + n); i++) n = (n + 1) % lines.length; if (used.has(kind + n)) continue; used.add(kind + n); out.push(lines[n]); } return out;
}
/** What somebody calls out when the visitor comes up to them. The better they know them, the more there is to it. */
export function welcome(w, p) {
  const g = guestOf(w), k = known(w, p.id), again = (g.seen ??= {})[p.id] === w.now.day, hi = greeting(w, p, null), temple = g.temple ?? {}, fresh = t => t !== undefined && w.t >= t && w.t - t < 900; if (again) return k > .3 ? isChild(p) ? '[glad,wave]You again!' : '[warm,nod]Back again? Good.' : null; g.seen[p.id] = w.now.day;
  if (fresh(temple.rung) && temple.late && p.knows?.[`guest:bell:${w.now.day}`]) return '[laugh,nod]Ah, the bell ringer.'; if (k > .55) return `${hi} ${isChild(p) ? 'Are you coming to play?' : 'I was hoping you would come by.'}`; if (k > .3) return `${hi} Good to see you again.`; return hi;
}
