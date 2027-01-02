// What visitors tell each other about their characters, and how much of it is believed. Everybody can write to the shared room, so
// nothing that arrives is used as it is: every number is bounded, every word checked, and whatever is unknown is left out.
//
// A moving body is not sent picture by picture. The rod, the arms and the knees of fishing.js and cookout.js follow springs towards
// goals; only those goals travel, and the same springs on the other side make the same movement out of them.
import { SALT, EVERYTHING } from '../seasoning.js';

const num = (v, least, most, spare = 0) => Number.isFinite(v) ? Math.min(most, Math.max(least, v)) : spare;
const whole = (v, least, most) => Math.round(num(v, least, most, least)), list = v => Array.isArray(v) ? v : [];
const row = (v, n, reach) => Array.from({ length: n }, (_, i) => num(list(v)[i], -reach, reach)), flag = v => v === true;
export const short = v => Math.round(v * 1000) / 1000, shorts = a => a.map(short);

export const PHASES = { fish: ['walk', 'take', 'ready', 'cast', 'wait', 'fight', 'land', 'hold', 'keep', 'free', 'haul', 'set', 'watch', 'grab'], cook: ['fetch', 'lift', 'carry', 'settle', 'light', 'skewer', 'grill', 'turn', 'eat', 'stoke', 'sit'], temple: ['ring', 'light', 'offer', 'jal', 'pray', 'float', 'dip', 'shoes', 'change'] };
/** Phases in which somebody is still on their way there. */
export const ONTHEWAY = new Set(['walk', 'fetch', 'carry']);
export const GOALS = { fish: 16, cook: 9, temple: 9 }, FEW = 5;           // springs of a pose; fish in a tub or on skewers

// Whoever sends no seasoning has an older page, on which everybody took a pinch of salt.
const mixOf = f => f?.mix === undefined ? SALT : whole(f.mix, 0, EVERYTHING);
const KINDS = 7, fishOf = f => ({ kind: whole(f?.kind, 0, KINDS), length: whole(f?.length, 15, 110) });
/** Two rods: which of them is in the hands or was last, whether each has its line out, where the other one's float lies, and what goes on at the hooks (0 nothing, 1 a nibble, 2 a bite, 3 hooked). */
const pair = p => ({ mine: whole(p.mine, 0, 1), wet: flag(p.wet), sign: whole(p.sign, 0, 3), turn: num(p.turn, 0, 1.6), other: { wet: flag(p.other?.wet), sign: whole(p.other?.sign, 0, 3), target: row(p.other?.target, 2, 150) } });
function doing(a) {
  const as = a?.as; if (!Object.hasOwn(PHASES, as ?? '') || !PHASES[as].includes(a.phase)) return null;
  const out = { as, phase: a.phase, t: num(a.t, 0, 900), want: row(a.want, GOALS[as], 4), quick: num(a.quick, 1, 30, 5), open: row(a.open, 6, 4) };
  if (as === 'cook') return { ...out, seat: whole(a.seat, 0, 2), bare: flag(a.bare) };
  if (as === 'temple') return { ...out, palm: whole(a.palm, 0, 4), firm: num(a.firm, 0, 1), bare: flag(a.bare) };
  return { ...out, ...(a.rods ? { rods: pair(a.rods) } : {}), spot: row(a.spot, 3, 150), open2: flag(a.open2), target: row(a.target, 2, 150), dip: num(a.dip, -1, 0), hooked: flag(a.hooked), mouth: row(a.mouth, 3, 150), taut: num(a.taut, 0, 1.4), pull: flag(a.pull), long: num(a.long, 0, 8, .85), fish: a.fish ? { ...fishOf(a.fish), heading: num(a.fish.heading, -400, 400), roll: num(a.fish.roll, -4, 4) } : null };
}
const supper = s => s ? { seat: whole(s.seat, 0, 2), fish: list(s.fish).slice(0, FEW).map(f => ({ ...fishOf(f), slot: whole(f?.slot, 0, FEW - 1), left: num(f?.left, 0, 2), right: num(f?.right, 0, 2), phi: num(f?.phi, -200, 200), bites: whole(f?.bites, 0, 9), mix: mixOf(f), at: whole(f?.at, 0, 2) })) } : null;
/** The boatman's boat, for somebody who is out in it. */
const afloat = b => ({ at: row(b.at, 2, 150), yaw: num(b.yaw, -400, 400), poling: flag(b.poling) });
/** What they have taken off: shoes on the stand of the temple, clothes on the steps of the river, and whether they are in the bathing cloth. */
const attire = w => w ? { shoes: flag(w.shoes), robes: flag(w.robes), cloth: flag(w.cloth) } : null;
const bucket = p => p ? { at: row(p.at, 3, 150), yaw: num(p.yaw, -400, 400), carried: flag(p.carried), fish: list(p.fish).slice(0, FEW).map(fishOf) } : null;

/** Is this the state of a visitor at all? */
export function validVisitor(s) { return !!s && typeof s.visible === 'boolean' && typeof s.seated === 'boolean' && [0, 1].includes(s.bench) && [s.x, s.y, s.z, s.angle, s.offset].every(Number.isFinite) && Math.abs(s.x) < 150 && Math.abs(s.z) < 260 && s.y >= -1 && s.y < 70 && Math.abs(s.offset) <= 1; }
/** The same state with everything in it bounded, and nothing else. Older pages send only the first line of it. */
export function believe(s) {
  if (!validVisitor(s)) return null; const { visible, seated, bench, x, y, z, angle, offset } = s;
  return { visible, seated, bench, x, y, z, angle, offset, walking: flag(s.walking), rest: s.rest ? { high: num(s.rest.high, 0, .7), hang: flag(s.rest.hang), style: whole(s.rest.style, 0, 1) } : null, act: doing(s.act), wear: attire(s.wear), supper: supper(s.supper), pail: bucket(s.pail), fire: num(s.fire, 0, 1), ...(s.boat ? { boat: afloat(s.boat) } : {}) };
}
/** A grilled fish handed over at the fire. */
export const believeGift = g => g && Array.isArray(g.at) ? { ...fishOf(g), mix: mixOf(g), left: num(g.left, 0, 2), right: num(g.right, 0, 2), at: row(g.at, 3, 150) } : null;
/** What somebody calls themselves. Signs that turn the line round, or hide in it, are left out. */
export const believeName = name => (typeof name === 'string' ? name.replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\s]+/gu, ' ').trim().slice(0, 40) : '') || 'Visitor';
export const WORDS = 300, believeWords = text => typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, WORDS) : '';

const far = (a, b) => { let most = 0; for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i] - b[i])); return most; };
/** Is there news worth sending, `since` seconds after the last? A turn in what somebody does goes out at once, a sway of the hips never; without news a sign of life every two seconds. */
export function worth(now, before, since) {
  if (!before || since >= 2) return true; if (since < .12) return false; const a = now.act, b = before.act;
  if (now.visible !== before.visible || now.seated !== before.seated || now.walking !== before.walking || !now.rest !== !before.rest || !a !== !b || a && (a.phase !== b.phase || a.as !== b.as || a.open2 !== b.open2 || a.hooked !== b.hooked || a.dip !== b.dip || a.pull !== b.pull || a.bare !== b.bare || a.rods?.mine !== b.rods?.mine || a.rods?.wet !== b.rods?.wet || a.rods?.sign !== b.rods?.sign || a.rods?.other.wet !== b.rods?.other.wet || a.rods?.other.sign !== b.rods?.other.sign) || !now.boat !== !before.boat || now.boat?.poling !== before.boat?.poling) return true;
  if (['shoes', 'robes', 'cloth'].some(k => !!now.wear?.[k] !== !!before.wear?.[k])) return true;
  if ((now.pail?.fish.length ?? 0) !== (before.pail?.fish.length ?? 0) || (now.supper?.fish.length ?? 0) !== (before.supper?.fish.length ?? 0) || now.supper?.fish.some((f, i) => f.bites !== before.supper.fish[i].bites || f.at !== before.supper.fish[i].at)) return true;
  const way = Math.hypot(now.x - before.x, now.z - before.z), poses = a ? Math.max(far(a.want, b.want), far(a.open, b.open)) : 0;
  if (poses > .16) return true; if (since < .24) return false;
  return way > .04 || Math.abs(now.offset - before.offset) > .02 || Math.abs(now.angle - before.angle) > .08 || poses > .05 || !!a?.mouth && far(a.mouth, b.mouth) > .08 || since > 1 && !!now.supper;
}

// ── Words and gestures ───────────────────────────────────────────────────────
// What somebody writes, their character acts out. Everything else is told with the hands of someone talking.
const GESTURES = [
  ['namaste', /\b(namaste|namaskar\w*|pranam)\b|नमस्|🙏/iu], ['laugh', /\b(ha){2,}h?\b|\b(he){2,}\b|\blo+l\b|\b(lmao|rofl)\b|[😂🤣😆😄😹]/iu],
  ['cheer', /\b(yay+|hurra[yh]|hooray|woo+(hoo+)?|wow+|awesome|amazing|congrats|congratulations|caught|yes+!|delicious|yum+y?|mitho)\b|[🎉🥳🙌]/iu],
  ['bow', /\b(thanks?|thank you|thx|dhanyabad|dhanyavaa?d|shukriya|sorry|arigato\w*|konnichiwa)\b|धन्यवाद|[🙇]/iu],
  ['wave', /\b(hi+|hello+|hey+|hola|bye+|goodbye|good (morning|afternoon|evening|night)|see you|welcome)\b|👋/iu],
  ['nod', /^\W*(yes|yeah+|yep|ok(ay)?|sure|of course|ho|hajur|haa?n|right|true|agreed?)\b|👍/iu], ['shake', /^\W*(no+|nope|nah+|nahi+n?|hoina|never)\b|👎/iu],
];
export const gestureOf = text => GESTURES.find(([, words]) => words.test(text))?.[0] ?? 'talk';
/** How long words stay over somebody's head: time enough to read them twice, unhurried. */
export const linger = text => Math.min(14, 3.6 + text.length * .075);

// ── Who is who, and where there is room ──────────────────────────────────────
const SHIRTS = ['#7d93a8', '#a86f5f', '#7f9470', '#c39a4e', '#8d7aa3', '#5f8f8c', '#b5798e', '#6f7682'];
/** Everybody sees the same friend in the same colour. */
export function shirtOf(id) { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return SHIRTS[h % SHIRTS.length]; }
export const PLACES = [0, .85, -.85];                           // along a bench, from its middle
/** A free place on a bench: `taken` are the places of the others on it. */
export const placeOn = taken => PLACES.find(p => taken.every(o => Math.abs(o - p) > .55)) ?? null;
/** A spot beside somebody who sits on the ground, on whichever side there is room; `open(x, z)` says where one can sit. */
export function beside(friend, from, others, open, gap = .78) {
  const found = [1, -1, 2, -2].map(side => ({ x: friend.x + Math.cos(friend.angle) * gap * side, z: friend.z - Math.sin(friend.angle) * gap * side, side })).filter(p => open(p.x, p.z) && others.every(o => Math.hypot(o.x - p.x, o.z - p.z) > gap * .75));
  const best = found.sort((a, b) => Math.abs(a.side) - Math.abs(b.side) || Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
  // Turned in a little, as people sit who talk to each other.
  return best ? { x: best.x, z: best.z, yaw: friend.angle - Math.sign(best.side) * .22 } : null;
}
/** What somebody is up to, in words. */
export function inShort(s) {
  if (!s?.visible) return 'online'; const a = s.act;
  if (a?.as === 'fish') return a.phase === 'walk' ? 'on the way to the water' : a.phase === 'fight' ? 'fish on the line!' : a.phase === 'hold' || a.phase === 'land' ? 'has caught a fish' : s.boat ? 'fishing from the boat' : 'fishing';
  if (a?.as === 'cook') return ONTHEWAY.has(a.phase) || a.phase === 'lift' ? 'on the way to the fire' : a.phase === 'eat' ? 'eating' : a.phase === 'sit' ? 'by the fire' : 'cooking at the fire';
  if (a?.as === 'temple') return a.phase === 'ring' ? 'ringing the temple bell' : a.phase === 'dip' ? 'bathing in the river' : a.phase === 'change' ? 'at the river steps' : a.phase === 'jal' ? 'offering jal' : a.phase === 'pray' ? 'praying' : 'at the temple';
  return s.boat ? 'out in the boat' : s.seated ? 'on a bench' : s.rest ? 'sitting' : s.walking ? 'walking' : 'in the valley';
}
