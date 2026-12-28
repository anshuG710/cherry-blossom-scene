// How a visit begins: on today's date, in the first good light; and how it goes on when somebody picks another season. What the village looks like then (which field is water and
// which straw, how much wood is stacked, whether snow lies) was lived through beforehand, one entry for each day of its
// year, by scripts/village/bake-year.mjs. Living through it in the browser would keep every visitor waiting.
import { openingOn } from './calendar.js';

/** The village on the date of `today`, as something createWorld() takes up. `page`: that morning, as baked. `kept`: what a
 *  visitor's browser remembers. `hour`: the hour the village is about to be lived on to, if not this first one. */
export function openVillage(page, today, kept = null, hour = null) {
  const { lead, era, minutes } = openingOn(today, hour), known = new Map((Array.isArray(kept?.people) ? kept.people : []).map(p => [p?.id, p])), t = page.t;
  // The first morning is a clear one; snow and wet ground stay as the days before have left them.
  Object.assign(page.climate, { front: 'clear', until: t + minutes + 1440 * 1.1, pinned: null, rain: 0, snowfall: 0, cloud: .15, mist: 0, wind: .35, storm: 0, flash: 0 });
  for (const p of page.people) { const was = known.get(p.id); if (was) for (const key of ['learned', 'walked']) if (was[key] > p[key]) p[key] = was[key]; }
  if (kept?.bonds && typeof kept.bonds === 'object') for (const [pair, bond] of Object.entries(kept.bonds)) if (Number.isFinite(bond)) page.bonds[pair] = Math.max(bond, page.bonds[pair] ?? 0);
  // What the visitor still carries, who knows their face, and whom they owe a favour.
  const own = {}; for (const part of ['bag', 'met', 'owes']) own[part] = Object.fromEntries(Object.entries(kept?.guest?.[part] ?? {}).filter(([, n]) => Number.isFinite(n) && n > 0)); page.guest = own;
  return { ...page, lead, era, seed: (page.seed + (today.getFullYear() * 372 + today.getMonth() * 31 + today.getDate()) * 7919) >>> 0 };
}
/** What lasts from one visit to the next: who has become friends with whom, what people have learned, how far they have walked, and
 *  how the visitor stands with them. */
export const memoryOf = w => ({ v: 4, bonds: w.bonds, guest: { bag: w.guest?.bag, met: w.guest?.met, owes: w.guest?.owes }, people: w.people.map(({ id, learned, walked }) => ({ id, learned, walked })) });
