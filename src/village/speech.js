// The rhythm of a sentence. Nobody in the valley says real words out loud: a line is read off syllable by syllable, and the
// voice, the lips and the hands all follow the same beats. The words themselves stand in the subtitles.
import { clamp } from './random.js';

// How far the lips part for a vowel, and how much they round.
const SHAPE = { a: [1, 0], e: [.62, 0], i: [.40, 0], o: [.80, .8], u: [.45, 1], y: [.36, 0] }, plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const kept = new Map();
/** A line as beats, in seconds from its start: `{ at, len, open, round, press, stress }`, and how long it takes to say. `press` is a consonant that shuts the lips first. */
export function beatsOf(text) {
  const had = kept.get(text); if (had) return had; const beats = []; let t = .08;
  for (const raw of text.split(/\s+/)) {
    const word = plain(raw).replace(/[^a-z]/g, ''); if (!word) { t += .14; continue; } const parts = word.match(/[^aeiouy]*[aeiouy]+/g) ?? [word + 'e'];
    if (parts.length > 1 && /[^aeiouy]e$/.test(word)) parts.pop();                                   // the e nobody says, as in "rice"
    parts.forEach((part, i) => { const v = part.match(/[aeiouy]+/)?.[0] ?? 'e', [open, round] = SHAPE[v[0]], stress = i === 0 && word.length > 3 ? 1 : 0, len = .105 + .03 * Math.min(2, v.length - 1) + .035 * stress + .012 * Math.max(0, part.length - v.length - 1); beats.push({ at: t, len, open: open * (.72 + .28 * stress), round, press: /[mbp]/.test(part.slice(0, -v.length)), stress }); t += len + .012; });
    t += /[.!?…]/.test(raw.at(-1)) || /[.!?]”?$/.test(raw) ? .34 : /[,;:]$/.test(raw) ? .17 : .028;
  }
  const line = { beats, long: Math.max(.5, t - .16), ask: /\?”?$/.test(text), loud: /!”?$/.test(text) }; if (kept.size > 600) kept.delete(kept.keys().next().value); kept.set(text, line); return line;
}
/** The lips `s` seconds into a line: how far open, how round, and how strongly the hands should mark the beat. */
export function lipsAt(line, s, out = { open: 0, round: 0, beat: 0 }) {
  out.open = out.round = out.beat = 0; const list = line.beats; if (s < 0 || s > line.long || !list.length) return out; let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].at <= s) lo = m; else hi = m - 1; }
  const b = list[lo], u = (s - b.at) / b.len; if (u < 0 || u > 1.25) return out; const shut = b.press ? clamp((u - .12) * 6) : 1; out.open = b.open * Math.sin(clamp(u / 1.1) * Math.PI) ** .7 * shut; out.round = b.round; out.beat = b.stress * Math.sin(clamp(u) * Math.PI); return out;
}
/** Beats of a laugh, for a mouth without words. */
export const laughing = s => s < 0 || s > 1 ? 0 : (.45 + .55 * Math.abs(Math.sin(s * 20.3))) * Math.sin(clamp(s) * Math.PI) ** .5;
