// Which of the seventy-two small seasons it is, under the title, and its name for a moment whenever the valley enters the next.
import { smallSeason, smallSeasons } from './village/smallseasons.js';
import { daysIn } from './village/calendar.js';

const SHOWN = 6.5, $ = id => document.getElementById(id);
/** What passes by at this time of the year, for the words of welcome. */
export function passing({ blossom, leaf, autumn, snow }, day, lying = 0) {
  if (blossom > .3) return 'A wandering petal.'; if (lying > .15) return 'Fresh snow, and no hurry.'; if (autumn > .25) return 'A falling leaf.';
  if (leaf > .3) return day < 95 ? 'New leaves.' : day < 158 ? 'Cicadas, far away.' : 'Crickets in the grass.'; return snow > .2 ? 'Bare branches, clear air.' : 'A pale sun.';
}
/** `quiet()`: is this a bad moment to be told anything? */
export function makeAlmanac({ world, quiet = () => false }) {
  const line = $('small-season'), whisper = $('whisper'); let now = null, left = 0, waiting = null, due = 0;
  const write = (at, s) => { at.replaceChildren(Object.assign(document.createElement('b'), { lang: 'ja', textContent: s.kanji }), Object.assign(document.createElement('span'), { textContent: s.words })); };
  // The writing brush's own letters, only the hundred and sixty that are needed. Until they are here, or without them, the system's do.
  const letters = () => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=Shippori+Mincho&display=swap&text=${encodeURIComponent([...new Set(smallSeasons.map(s => s.kanji).join(''))].join(''))}` }));
  return {
    get now() { return now; }, letters, /** Something else worth a moment: { kanji, words }. */ say(s) { waiting = s; },
    update(dt) {
      if (left > 0 && (left -= dt) <= 0) whisper.classList.remove('shown');
      if (waiting && !quiet()) { write(whisper, waiting); whisper.classList.add('shown'); left = SHOWN; waiting = null; }
      if ((due -= dt) > 0) return; due = .5; const s = smallSeason(world.now.turn); if (s === now) return;
      write(line, s); $('passing').textContent = passing(world.signs, daysIn(world.now.turn), world.climate.snow); if (now) waiting = s; now = s;
    },
  };
}
