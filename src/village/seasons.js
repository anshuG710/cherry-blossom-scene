// Picking a season works like picking an hour: the valley goes there, fields, trees, snow and people alike, and keeps the hour
// it had. `today` is the season it really is. The village as it stands on that day is fetched, about 10 KB.
import { openingOn, seasonDate } from './calendar.js';
import { openVillage, memoryOf } from './opening.js';

// Snow comes and goes with the weather of the year; whoever asks for winter finds it lying, whatever that year was like.
const SNOW = .9;
// Rice is cut by day, once the dew is off it. Whoever asks for the harvest in the dark gets the next good hour for it.
const REAPING = [8.3, 15.6], MORNING = 9.4;
/** `load(day)` fetches a morning of the village's year; `veil(change)` hides the moment in which everything moves. */
export function makeSeasons({ world, hours, load, veil, today = () => new Date() }) {
  let chosen = 'today', named = world.now.seasonName, busy = false;
  return {
    get busy() { return busy; },
    /** What the picker shows. Once the valley has lived on into another season, that one. */
    get chosen() { if (!busy && world.now.seasonName !== named) chosen = named = world.now.seasonName; return chosen; },
    /** False if the season could not be fetched, or another is on its way. */
    async choose(name) {
      if (busy) return false; busy = true;
      try {
        const on = name === 'today' ? today() : seasonDate(name, today()), was = hours.hourAt(openingOn(on).turn), dark = name === 'harvest' && (was < REAPING[0] || was > REAPING[1]), hour = dark ? MORNING : was, { day, minutes } = openingOn(on, hour), page = await load(day);
        await veil(() => { if (!world.become(openVillage(page, on, memoryOf(world), hour))) throw new Error('that morning does not fit this village'); world.advance(minutes); if (name === 'winter') world.climate.snow = Math.max(world.climate.snow, SNOW); hours.landed(hour, dark); chosen = name; named = world.now.seasonName; }, name); return true;
      } catch (error) { console.error(error); return false; } finally { busy = false; }
    },
  };
}
