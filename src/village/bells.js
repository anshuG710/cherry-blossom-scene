// How a hanging bell moves and when it sounds. A bell and the tongue inside it are two pendulums on one hook. Whoever rings
// pulls only the tongue; the note comes when the tongue meets the rim, as loud as they meet. Plain numbers, no graphics.
const G = 9.81, STEP = 1 / 240;

/** `body` and `tongue`: how far below the hook their weight sits, in metres. `gap`: how far the tongue swings before it touches, in radians. `share`: its weight against the bell's. */
export function hangBell({ body = .42, tongue = .47, gap = .36, share = .14, drag = .55, spring = .32 } = {}) {
  const s = { at: 0, turn: 0, tip: 0, spin: 0, left: 0, quiet: 0 };
  return {
    state: s, gap,
    /** A pull at the rope: `strength` 1 is a grown-up who means it. The arm follows through for a fifth of a second. */
    pull(strength = 1) { s.left = .2; s.force = 15 * strength * Math.sqrt(.47 / tongue); },
    /** Moves both on by `dt` seconds and returns how hard the rim was struck, once for each stroke. `wind` leans on the bell. */
    swing(dt, wind = 0) {
      const strokes = []; for (let left = Math.min(dt, .1); left > 1e-6; left -= STEP) {
        const h = Math.min(STEP, left), arm = s.left > 0 ? s.force : 0; s.left -= h; s.quiet -= h;
        s.turn += h * (-G / body * Math.sin(s.at) - drag * s.turn + wind); s.spin += h * (-G / tongue * Math.sin(s.tip) - drag * 1.4 * s.spin + arm); s.at += h * s.turn; s.tip += h * s.spin;
        const off = s.tip - s.at; if (Math.abs(off) < gap) continue; const side = Math.sign(off), meet = (s.spin - s.turn) * side; s.tip = s.at + side * gap; if (meet <= 0) continue;
        // They meet: what the tongue loses the bell gains, and a third of the speed comes back.
        const blow = (1 + spring) * meet / (1 + share); s.spin -= side * blow; s.turn += side * blow * share; if (meet > .18 && s.quiet < 0) { strokes.push(meet); s.quiet = .09; }
      }
      return strokes;
    },
    get still() { return Math.abs(s.at) + Math.abs(s.turn) + Math.abs(s.tip) + Math.abs(s.spin) < .004 && s.left <= 0; },
  };
}
/** The songs of the evening keep this time: eight beats to a bar. Drum, cymbals, hands and voices all count from the same clock. */
export const BEAT = .30, BAR = BEAT * 8;
/** Which hand strikes the drum on which beat: the deep skin on the left, the bright one on the right. */
export const DRUM = [[0, 'left', 1], [1, 'left', .5], [2, 'right', .9], [3, 'right', .6], [4, 'right', 1], [5, 'right', .45], [6, 'left', .8], [7, 'right', .7]];
export const CYMBAL = [[0, 1], [2, .55], [4, .9], [6, .55]];
/** What is sung. Each verse is two bars: one voice alone, then everybody the same. [beat, how long, step of the scale, vowel]. */
export const SCALE = [0, 2, 4, 7, 9, 12, 14, 16], VERSES = [
  [[0, 2, 2, 0], [2, 1, 1, 1], [3, 1, 2, 0], [4, 2, 3, 3], [6, 2, 2, 0], [8, 1, 1, 1], [9, 1, 2, 3], [10, 2, 1, 0], [12, 3.6, 0, 4]],
  [[0, 1, 0, 3], [1, 1, 1, 0], [2, 2, 2, 0], [4, 1, 3, 1], [5, 1, 4, 3], [6, 2, 3, 0], [8, 2, 2, 4], [10, 1, 3, 1], [11, 1, 2, 0], [12, 3.6, 1, 0]],
  [[0, 2, 4, 0], [2, 1, 5, 1], [3, 1, 4, 3], [4, 3, 3, 0], [7, 1, 2, 1], [8, 1, 3, 3], [9, 1, 4, 0], [10, 1, 3, 1], [11, 1, 2, 3], [12, 3.6, 2, 0]],
  [[0, 1, 3, 0], [1, 1, 2, 1], [2, 1, 1, 3], [3, 1, 0, 0], [4, 2, 1, 4], [6, 2, 2, 1], [8, 2, 1, 0], [10, 1, 0, 3], [11, 1, 1, 1], [12, 3.6, 0, 0]],
];
/** The verse that begins with bar `bar`, counted in twos: who has it, and the notes. The same verse comes back answered. */
export function verse(bar) { const k = Math.floor(bar / 2), n = Math.floor(k / 2); return { all: k % 2 === 1, notes: VERSES[[0, 1, 0, 2, 3, 1, 2, 0][n % 8]] }; }
/** How wide a singer's mouth is at `clock` seconds, 0 to 1. `lead` sings both halves, the others only answer. */
export function singingMouth(clock, lead) { const at = clock / BEAT, bar = Math.floor(at / 8), from = Math.floor(bar / 2) * 16, v = verse(bar); if (!v.all && !lead) return 0; const b = at - from, n = v.notes.find(([t, l]) => b >= t && b < t + l); if (!n) return 0; const u = (b - n[0]) / n[1]; return Math.min(1, u * 7) * Math.min(1, (1 - u) * 5) * [.95, .35, .5, .6, .65][n[3]]; }
