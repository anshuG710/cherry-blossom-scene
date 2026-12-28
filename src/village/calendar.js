// The village's time. A day passes in 48 minutes and a year has 32 days, eight to a season, so a visitor can see a
// field go from water to straw in one sitting. The year opens in early April, with the cherries in full flower.
import { clamp, smooth } from './random.js';

export const DAY = 1440, SEASON_DAYS = 8, YEAR_DAYS = 32, MINUTES_PER_SECOND = 1440 / (48 * 60);
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Everything about a moment, from minutes since the first midnight. */
export function moment(t) {
  const day = Math.floor(t / DAY), minute = t - day * DAY, hour = minute / 60, yearDay = ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS, season = Math.floor(yearDay / SEASON_DAYS);
  // Each village day stands for about eleven and a half days of the real year, counted from the fourth of April.
  const date = new Date(Date.UTC(2025, 3, 4 + Math.round(yearDay * 365 / YEAR_DAYS)));
  return { t, day, minute, hour, year: Math.floor(day / YEAR_DAYS), yearDay, season, seasonName: SEASONS[season], seasonDay: yearDay % SEASON_DAYS, weekday: day % 4, rest: day % 4 === 3, date: `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`, turn: (yearDay + minute / DAY) / YEAR_DAYS };
}
/** Hours of sunrise and sunset at 36° north, so winter days are short and people go home earlier. */
export function sunTimes(turn) { const half = 6.1 + 1.25 * Math.sin((turn + .036) * Math.PI * 2); return { rise: 11.75 - half, set: 11.75 + half }; }
/** Height of the sun as the sine of its altitude; below zero it is night. */
export function sunHeight(turn, hour) { const { rise, set } = sunTimes(turn), noon = Math.sin((54 + 23.4 * Math.sin((turn + .036) * Math.PI * 2)) * Math.PI / 180); return Math.sin((hour - rise) / (set - rise) * Math.PI) * noon * (hour > rise - 3 && hour < set + 3 ? 1 : -1) || 0; }

/** How far each thing in the year has come, 0–1. Every plant, animal and shader reads these same curves. */
export function seasonSigns(turn) {
  const y = ((turn % 1) + 1) % 1, around = (centre, width) => { const d = Math.abs(((y - centre + 1.5) % 1) - .5); return clamp(1 - d / width); };
  return {
    // Cherry: open at the start, fallen by day 5, in leaf by day 7, red in late autumn, bare in winter, swelling again at the end.
    blossom: Math.max(1 - smooth(.10, .19, y), smooth(.955, .995, y)),
    leaf: smooth(.12, .24, y) * (1 - smooth(.66, .76, y)),
    autumn: smooth(.54, .66, y) * (1 - smooth(.78, .9, y)),
    green: smooth(-.06, .14, y) * (1 - smooth(.6, .78, y)) + smooth(.95, 1.06, y) * .35,
    snow: smooth(.77, .82, y) * (1 - smooth(.93, .985, y)),
    flowers: Math.max(around(.12, .22), around(.42, .16) * .55, around(.62, .1) * .45),
    warmth: .5 + .5 * Math.sin((y - .08) * Math.PI * 2),
  };
}
/** Festivals and customs, by day of the year. */
export const CUSTOMS = { 2: 'hanami', 5: 'yui', 13: 'bon', 21: 'harvest', 22: 'tihar', 28: 'newyear', 30: 'shivaratri' };
