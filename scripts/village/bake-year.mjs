// Lives through one village year and writes down every morning of it, for src/village/opening.js.
//   node scripts/village/bake-year.mjs        → src/assets/real/year/day-NN.bin and the list of them, index.js
// What was lately talked about is left out: no visitor was there to hear it. They are plain JSON, named .bin so that every build takes them. One for each day: a visitor fetches only today's.
// Run it again after changing how the village lives. test/village.test.js notices when it no longer fits.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createWorld } from '../../src/village/world.js';
import { YEAR_DAYS, DAY, goldenHour } from '../../src/village/calendar.js';

const out = new URL('../../src/assets/real/year/', import.meta.url), name = day => `day-${String(day).padStart(2, '0')}.bin`; mkdirSync(out, { recursive: true });
const w = createWorld(20250404); let size = 0; const short = (key, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(3) : v;
for (let day = 0; day < YEAR_DAYS; day++) {
  const goal = day * DAY + Math.round(goldenHour(day) * 60); if (goal > w.t) w.advance(goal - w.t);
  if (w.fire) console.warn(`day ${day}: a fire is burning; it is out by the time anybody visits`);
  const page = JSON.parse(JSON.stringify(w.save(), short)); page.fire = null; page.news = page.news.slice(0, 8); for (const p of page.people) p.log = p.log.slice(0, 3); page.chat.said = {}; page.chat.rests = {}; const text = JSON.stringify(page); size += text.length; writeFileSync(new URL(name(day), out), text);
}
const days = Array.from({ length: YEAR_DAYS }, (_, day) => day); writeFileSync(new URL('index.js', out), `// Written by scripts/village/bake-year.mjs: where each morning of the village's year is kept.\n${days.map(d => `import d${d} from './${name(d)}';`).join('\n')}\n\nexport const mornings = [${days.map(d => `d${d}`).join(', ')}];\n`);
console.log(`${YEAR_DAYS} mornings, ${Math.round(size / 1000 / YEAR_DAYS)} KB each`);
