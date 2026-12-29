// The village's time. A day passes in 48 minutes and a year has 32 days, eight to a season, so a visitor can see a
// field go from water to straw in one sitting. The year opens in early April, with the cherries in full flower; a visit
// opens on today's date, wherever in the year that is.
import { clamp, smooth } from './random.js';

export const DAY = 1440, SEASON_DAYS = 8, YEAR_DAYS = 32, MINUTES_PER_SECOND = 1440 / (48 * 60);
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Where the eight days of each season lie in a real year: [village day, days since the fourth of April]. Summer comes in on
// the first of June, autumn on the first of September, winter on the first of December.
const MARKS = [[0, 0], [8, 58], [16, 150], [24, 241], [32, 365]];
const across = (v, from, to) => { let i = 1; while (i < MARKS.length - 1 && v >= MARKS[i][from]) i++; const a = MARKS[i - 1], b = MARKS[i]; return a[to] + (v - a[from]) * (b[to] - a[to]) / (b[from] - a[from]); };
const wrap = (v, n) => ((v % n) + n) % n;
/** How much of the real year since the fourth of April has gone by, 0–1: for the sun and the warmth, which keep its pace. */
const yearPart = turn => across(wrap(turn, 1) * YEAR_DAYS, 0, 1) / 365;

/** Days since the fourth of April that lie behind this moment of the year, 0 to 365. */
export const daysIn = turn => across(wrap(turn, 1) * YEAR_DAYS, 0, 1);

/** Everything about a moment, from minutes since the first midnight. `lead`: how far the date runs ahead of the village's
 *  own count of days, so that a morning can fall on any date. `era`: the real year in which the count began. */
export function moment(t, lead = 0, era = 2025) {
  const day = Math.floor(t / DAY), minute = t - day * DAY, hour = minute / 60, yearDay = ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS, season = Math.floor(yearDay / SEASON_DAYS);
  // A village day stands for a week of a real spring and two weeks of a real winter, so the date counts on within the day.
  const run = t / DAY + lead, date = new Date(Date.UTC(era + Math.floor(run / YEAR_DAYS), 3, 4 + Math.floor(across(wrap(run, YEAR_DAYS), 0, 1)))), month = date.getUTCMonth();
  return { t, day, minute, hour, year: Math.floor(day / YEAR_DAYS), yearDay, season, seasonName: SEASONS[Math.floor((month + 10) % 12 / 3)], seasonDay: yearDay % SEASON_DAYS, weekday: day % 4, rest: day % 4 === 3, date: `${date.getUTCDate()} ${MONTHS[month]}`, fullYear: date.getUTCFullYear(), turn: wrap(run, YEAR_DAYS) / YEAR_DAYS };
}
/** The hour of village day `day` when the light is at its best: three quarters of an hour after sunrise. */
export const goldenHour = day => sunTimes((day + .3) / YEAR_DAYS).rise + .73;
/** Which village day, with which `lead`, falls on the date of `today`. `minutes`: how far to live on from that day's golden
 *  morning to reach `hour`, if another hour is wanted. */
export function openingOn(today, hour = null) {
  const y = today.getFullYear(), midnight = Date.UTC(y, today.getMonth(), today.getDate()), era = midnight < Date.UTC(y, 3, 4) ? y - 1 : y, since = Math.min(364, (midnight - Date.UTC(era, 3, 4)) / 864e5);
  const goal = across(since + .02, 1, 0), golden = goldenHour(goal), at = hour === null ? .3 : (hour < golden ? hour + 24 : hour) / 24, day = clamp(Math.round(goal - at), 0, YEAR_DAYS - 1);
  const minutes = hour === null ? 0 : Math.round((((hour - goldenHour(day)) % 24 + 24) % 24) * 60); return { day, era, minutes, turn: goal / YEAR_DAYS, lead: goal - day - goldenHour(day) / 24 - minutes / DAY };
}
// The day on which each season looks most like itself: full blossom, high green rice, red maples, deep snow. Between summer and
// autumn lie the two days on which everybody cuts the rice.
const PEAK = { spring: [3, 10], summer: [6, 20], harvest: [8, 19], autumn: [10, 10], winter: [0, 20] };
/** That day in the year that puts it nearest to `today`. */
export function seasonDate(name, today) { const [month, date] = PEAK[name], y = today.getFullYear(); return [y - 1, y, y + 1].map(year => new Date(year, month, date)).sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0]; }
/** Hours of sunrise and sunset at 36° north, so winter days are short and people go home earlier. */
export function sunTimes(turn) { const half = 6.1 + 1.25 * Math.sin((yearPart(turn) + .036) * Math.PI * 2); return { rise: 11.75 - half, set: 11.75 + half }; }
/** Height of the sun as the sine of its altitude; below zero it is night. */
export function sunHeight(turn, hour) { const { rise, set } = sunTimes(turn), noon = Math.sin((54 + 23.4 * Math.sin((yearPart(turn) + .036) * Math.PI * 2)) * Math.PI / 180); return Math.sin((hour - rise) / (set - rise) * Math.PI) * noon * (hour > rise - 3 && hour < set + 3 ? 1 : -1) || 0; }

/** Mean temperature of the season, °C: coldest in early February, warmest in early August. */
export const seasonWarmth = turn => 13.5 + 11.5 * Math.sin((yearPart(turn) - .08) * Math.PI * 2);

/** How far each thing in the year has come, 0–1. Every plant, animal and shader reads these same curves. */
export function seasonSigns(turn) {
  const y = ((turn % 1) + 1) % 1, around = (centre, width) => { const d = Math.abs(((y - centre + 1.5) % 1) - .5); return clamp(1 - d / width); };
  return {
    // Cherry: open at the start, fallen by early May, red through November, bare by mid-December, swelling again in March.
    blossom: Math.max(1 - smooth(.10, .19, y), smooth(.955, .995, y)),
    leaf: smooth(.12, .24, y) * (1 - smooth(.66, .76, y)),
    autumn: smooth(.56, .68, y) * (1 - smooth(.70, .775, y)),
    green: smooth(-.06, .14, y) * (1 - smooth(.6, .78, y)) + smooth(.95, 1.06, y) * .35,
    snow: smooth(.77, .82, y) * (1 - smooth(.93, .985, y)),
    flowers: Math.max(around(.12, .22), around(.42, .16) * .55, around(.62, .1) * .45),
    warmth: .5 + .5 * Math.sin((y - .08) * Math.PI * 2),
  };
}
/** Festivals and customs, by day of the year. */
export const CUSTOMS = { 2: 'hanami', 5: 'yui', 13: 'bon', 21: 'harvest', 22: 'tihar', 26: 'newyear', 30: 'shivaratri' };
