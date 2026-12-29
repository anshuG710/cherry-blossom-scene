// What people take off, where it lies meanwhile, and when they put it on again: shoes before the temple, outer clothes before the
// river. Nobody plans for it. Whatever somebody sets out to do, `manners` puts the stop at the shoe stand or on the steps in front of
// it, so a bell, a shower or a fire bell in between changes nothing: the way home still leads past one's own things.
//   p.shoes  the place on the stand where their pair is; undefined while it is on their feet
//   p.robe   the spot on the river steps where their clothes lie folded; undefined while they wear them
// Everything that is seen of it (pairs on the stand, clothes on the stone, bare feet, bathing cloth) is read off these two, and
// off `w.left` for visitors, so what lies there always belongs to somebody who is in there.
import { isChild } from './people.js';
import { inTemple, shoePlace, shoeStand, sites, toLocal } from './plan.js';
import { places } from './spots.js';

export const PAIRS = shoeStand.across * shoeStand.shelves;
const step = (at, tag, min, act) => ({ at, tag, min, act, pose: act, must: true }), INSIDE = new Set(['pray', 'round', 'altar', 'bless', 'kneel', 'jal']);
/** Does this step lead over the threshold? The court before it is for shoes, the gallery and the room of the god are not. */
export const goesIn = s => s?.at === 'mandir' && INSIDE.has(s.tag);
/** Men who bathe in a dhoti, or a gamchha round the hips. Everybody else winds a long cloth round the body, from the shoulders to below the knee. */
const DHOTI = new Set(['genzohara', 'takumihara', 'kenjimori', 'kojimaeda', 'daichiono', 'shunkato', 'goronishi', 'junnishi', 'isamuueda', 'masaendo', 'hirosato', 'benokafor', 'saburomaeda', 'tarohayashi', 'seijitokita', 'hariadhikari', 'bishaladhikari', 'tomasreyes']);
export const bathingCloth = p => isChild(p) ? null : DHOTI.has(p.id) ? 'dhoti' : 'wrap';
/** Children bathe as they are. */
export const changes = p => !isChild(p);

// ── Where things lie ─────────────────────────────────────────────────────────
/** Things visitors left: `shoes` and `robes`, by who they are. Not kept overnight; a visitor begins every visit dressed. */
export const newLeft = () => ({ shoes: {}, robes: {}, jal: false });
/** Every pair on the stand: which place, and whose. */
export const pairsOn = w => [...w.people.filter(p => p.shoes !== undefined).map(p => ({ i: p.shoes, who: p })), ...Object.entries(w.left.shoes).map(([who, i]) => ({ i, who }))];
/** All the clothes on the river steps. */
export const clothesOn = w => [...w.people.filter(p => p.robe !== undefined).map(p => ({ i: p.robe, who: p })), ...Object.entries(w.left.robes).map(([who, i]) => ({ i, who }))];
/** How far to the side place `i` of the stand is from somebody at (x, z). */
export const aside = (i, { x, z }) => Math.abs(shoePlace(i).x - toLocal(sites.mandir, x, z).x);
/** A free place for one more pair, right in front of whoever stands there, and rather at hand height than on the ground. */
export function freePlace(w, p) { const taken = new Set(pairsOn(w).map(q => q.i)); let best = PAIRS - 1, least = Infinity; for (let i = 0; i < PAIRS; i++) { const far = aside(i, p) + [.05, 0, .16][Math.floor(i / shoeStand.across)]; if (!taken.has(i) && far < least) { least = far; best = i; } } return best; }
/** May this person change here? By one's own clothes always, by somebody else's never. */
export const ownPlace = (w, p, i) => p.robe !== undefined ? p.robe === i : !clothesOn(w).some(q => q.i === i);

// ── What it takes ────────────────────────────────────────────────────────────
/** What has to be done before the next step of a plan, or null. */
export function manners(p, s) {
  if (s.must) return null; const hurry = p.plan?.kind === 'alarm';
  if (p.robe !== undefined) return s.act === 'dubki' ? null : [step('ghat', 'robe', hurry ? 1 : 5, 'dress')];
  if (p.shoes !== undefined) return goesIn(s) ? null : [step('shoes', 'pair', hurry ? 1 : 3, 'shoesOn')];
  if (goesIn(s)) return [step('shoes', 'pair', 3, 'shoesOff')]; if (s.act === 'dubki' && changes(p)) return [step('ghat', 'robe', 4, 'undress')]; return null;
}
/** They lie down, or are taken up, in the middle of the time it takes; the pose (rites.js) does the rest round that moment. */
const off = (w, p) => { p.shoes ??= freePlace(w, p); }, on = (w, p) => { delete p.shoes; }, bare = (w, p) => { p.robe ??= p.spot; }, clad = (w, p) => { delete p.robe; p.dried = w.t; };
export const WARDROBE = {
  shoesOff: { each(w, p) { if (p.left <= 1) off(w, p); }, done: off }, shoesOn: { each(w, p) { if (p.left <= 1) on(w, p); }, done: on },
  undress: { each(w, p) { if (p.left <= 1) bare(w, p); }, done: bare },
  dress: { each(w, p) { if (p.left <= 2) clad(w, p); }, done: clad },
};
/** After a village has been taken up again: whoever stands in the temple has shoes on the stand, and no two pairs share a place. */
export function sortOut(w) {
  const t = places(), pairs = new Set(Object.values(w.left.shoes)), robes = new Set(Object.values(w.left.robes));
  for (const p of w.people) {
    if (p.shoes !== undefined && (pairs.has(p.shoes) || !(p.shoes < PAIRS))) delete p.shoes; if (p.shoes === undefined && !p.away && !p.hidden && inTemple(p.x, p.z)) p.shoes = freePlace(w, p); if (p.shoes !== undefined) pairs.add(p.shoes);
    if (p.robe !== undefined && (robes.has(p.robe) || t.ghat.spots[p.robe]?.tag !== 'robe' || !changes(p))) delete p.robe; if (p.robe !== undefined) robes.add(p.robe);
  }
}
