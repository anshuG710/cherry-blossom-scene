// The visitor's own shoes and clothes. The same manners hold for them as for everybody in the valley (wardrobe.js): nobody goes up to the
// god with shoes on, and nobody bathes in what they walked here in. Where their things lie is kept in `w.left`, beside those of the people
// who live here, so the stand and the steps show them with all the others, and nobody else is given that place.
import * as THREE from 'three';
import { smooth } from './random.js';
import { inTemple, inCourt } from './plan.js';
import { places } from './spots.js';
import { freePlace, ownPlace, aside } from './wardrobe.js';
import { standAt, foldAt, LAYER } from './changing.js';
import { thing } from './props.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, { sin, cos, PI, max, min } = Math;
/** What visitors come in: the shirt is their own, trousers and shoes are those of the figure (creatures.js). */
const coloursOf = shirt => ({ legs: new THREE.Color('#3c4960'), top: new THREE.Color(shirt ?? '#c4baa8'), shoes: new THREE.Color('#dfd7c9') });
/** Seconds each of it takes (and how much of `dress` is for the towel), and the moments that count: the pair leaves the feet and stands on its shelf; the clothes come off, lie there, are taken up, are on again. */
export const TAKES = { shoesOff: 3.7, shoesOn: 3.7, undress: 5.0, dress: 7.6, towel: 3.0 };
const AT = { slip: 1.5, stand: 2.75, take: .8, lace: 2.55, wind: .45, fold: 2.15, lay: 3.15, towel: TAKES.towel - .1, lift: 3.75, clad: 4.7 };

/** Notes for the village what another visitor has taken off: `wear` is { shoes, robes } or null for somebody who has gone. */
export function leftBy(world, village, id, wear, at, shirt) {
  const { shoes, robes } = world.left, all = places().ghat.spots; village.crowd.guests[id] ??= coloursOf(shirt);
  if (!wear?.shoes) delete shoes[id]; else if (shoes[id] === undefined) shoes[id] = freePlace(world, at);
  if (!wear?.robes) delete robes[id]; else if (robes[id] === undefined) { const i = robeFor(world, all); if (i >= 0) robes[id] = i; }
}
/** The steps keep one place for visitors. If somebody has it already, any other that is free. */
const robeFor = (w, all) => { const free = tag => all.findIndex((s, i) => s.tag === tag && ownPlace(w, {}, i)), i = free('guestrobe'); return i < 0 ? free('robe') : i; };

export function makeAttire({ world, village, avatar, shirt }) {
  const { left } = world, id = 'visitor', colours = village.crowd.guests[id] = coloursOf(shirt), ghat = () => places().ghat.spots;
  const pair = thing('pair', colours.shoes), pile = new THREE.Group(), towel = thing('gamcha'), here = V(), a = V(), b = V(), SLOT = V(); [colours.legs, colours.top].forEach((c, i) => { const m = thing('folded', c); m.position.y = i * LAYER; pile.add(m); });
  const held = [pair, pile, towel]; for (const m of held) m.visible = false; village.temple.root.parent.add(...held); let place = 0, spot = -1;
  const bare = () => left.shoes[id] !== undefined, changed = () => left.robes[id] !== undefined, hide = () => { for (const m of held) m.visible = false; };
  const local = (p, into) => avatar.root.worldToLocal(into.copy(p));
  /** Something in both hands or one: `x, y, z` in the visitor's own space. */
  const show = (m, x, y, z, turn = 0, tilt = 0) => { m.visible = true; avatar.root.localToWorld(m.position.set(x, y, z)); m.rotation.set(tilt, avatar.root.rotation.y + turn, 0, 'YXZ'); };
  /** Slippers wait on the ground beside the clothes while those are in the hands. */
  const wait = () => { const p = foldAt(spot); pair.visible = true; pair.position.set(p.x + cos(p.turn) * .27, p.y, p.z - sin(p.turn) * .27); pair.rotation.set(0, p.turn + PI, 0); };
  return {
    get bare() { return bare(); }, get changed() { return changed(); }, hide,
    /** Where to go for it: in front of one's own pair, or of the most room; and for the river to a free place on the steps. */
    stand(taken) { const p = avatar.root.position, free = places().shoes.spots.filter(s => s.tag === 'pair' && !taken(s)), far = s => bare() ? aside(left.shoes[id], s) : Math.hypot(s.x - p.x, s.z - p.z); return free.sort((s, t) => far(s) - far(t))[0] ?? null; },
    /** Is there room for one's clothes on the steps, and where? */
    steps() { spot = changed() ? left.robes[id] : robeFor(world, ghat()); return ghat()[spot] ?? null; },
    /** What others are told, or null while everything is on. */
    tell: () => bare() || changed() || avatar.wearing.cloth ? { shoes: bare(), robes: changed(), cloth: avatar.wearing.cloth } : null,
    /** Everything on again without ceremony, because they are somewhere else already. */
    restore(what = 'all') { if (what !== 'robes') delete left.shoes[id]; if (what !== 'shoes') delete left.robes[id]; hide(); avatar.wear({ cloth: changed(), barefoot: bare() }); },
    /** Broken off in the middle: what has not been put away yet is on again. */
    settle() { hide(); avatar.wear({ barefoot: bare() }); },
    /** However they came to be where they are now, by foot, by bench or by a leap in time: a pair on the stand means its owner is in there. */
    square(seen) { avatar.root.getWorldPosition(here); if (bare() ? !seen || !inCourt(here.x, here.z, 1) : seen && inTemple(here.x, here.z)) { if (bare()) delete left.shoes[id]; else left.shoes[id] = freePlace(world, here); avatar.wear({ barefoot: bare() }); } },
    /** Begin one of `TAKES`. */
    begin(kind) { hide(); if (kind === 'shoesOff') place = freePlace(world, avatar.root.position); else if (kind === 'shoesOn') place = left.shoes[id] ?? 0; },
    /** The body `t` seconds into it: fills `now` and the two wrists `want` as avatar.angle wants them, and says how the hands are held. The village hears of it at the moment it happens. */
    pose(kind, t, now, want) {
      Object.assign(now, { kneel: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, sway: 0, brace: 0, both: 0 }); let palm = 0, firm = .8; hide(); const each = f => { for (const i of [0, 1]) f(want[i], i ? 1 : -1, i); };
      if (kind === 'shoesOff' || kind === 'shoesOn') {
        const off = kind === 'shoesOff', down = off ? smooth(.1, .9, t) * (1 - smooth(1.8, 2.5, t)) : smooth(1.1, 1.8, t) * (1 - smooth(2.85, 3.55, t)), reach = off ? smooth(1.95, 2.6, t) * (1 - smooth(2.95, 3.6, t)) : smooth(.05, .7, t) * (1 - smooth(.95, 1.5, t)); local(standAt(place), SLOT); const deep = max(0, min(1, (1.02 - SLOT.y) / .8));
        now.kneel = max(.72 * down, .55 * deep * reach); now.lean = max(.80 * down, (.28 + .42 * deep) * reach); now.nod = .22 * down + .16 * reach; now.twist = -SLOT.x * .5 * reach; const w = sin(t * 9) * .025 * down;
        each((v, s) => { v.set(s * .23, .92, .07).lerp(a.set(.135 + s * .055, .20, .31 + w * s), down).lerp(a.set(s < 0 ? max(-.55, min(.45, SLOT.x)) : .16, s < 0 ? SLOT.y + .11 : lerp(.95, .62, deep), s < 0 ? min(.62, SLOT.z - .06) : .24), reach); }); firm = .85 * max(down, reach); palm = 0;
        if (off) { if (t > AT.slip) avatar.wear({ barefoot: true }); if (t > AT.stand && !bare()) left.shoes[id] = place; } else { if (t > AT.take) delete left.shoes[id]; if (t > AT.lace) avatar.wear({ barefoot: false }); }
        const carried = off ? t > AT.slip && t < AT.stand : t > AT.take && t < AT.lace; if (carried) { const k = reach, v = want[0]; a.set(v.x + .02 * (1 - k), v.y - .10, v.z + .06); show(pair, lerp(a.x, SLOT.x, k * k), max(.02, lerp(a.y, SLOT.y, k * k)), lerp(a.z, SLOT.z, k * k), PI); }
      } else if (kind === 'undress') {
        // Round the body with the cloth, slip out of what is under it, fold it, and lay it by the wall.
        const wind = smooth(.2, .6, t) * (1 - smooth(1.5, 1.9, t)), tug = smooth(1.6, 1.9, t) * (1 - smooth(2.1, 2.4, t)), w = t * 5.4, fold = smooth(1.95, 2.3, t) * (1 - smooth(3.3, 3.9, t)), down = smooth(2.45, 3.05, t) * (1 - smooth(3.3, 4.1, t));
        now.kneel = .86 * down; now.lean = .06 + .72 * down; now.nod = .16 + .12 * down; now.twist = .24 * sin(w) * wind;
        each((v, s, i) => { v.set(s * .23, .92, .07).lerp(a.set(s * (.17 + .09 * cos(w + i * PI)), 1.27, .20 + .13 * sin(w + i * PI)), wind).lerp(a.set(s * .20, lerp(1.32, .92, smooth(1.6, 2.2, t)), .20), tug).lerp(a.set(s * .115, lerp(1.0, .17, down), lerp(.32, .40, down)), fold); }); palm = fold > .3 ? 1 : 0; firm = max(fold, .7);
        if (t > AT.wind) avatar.wear({ cloth: true }); if (t > AT.lay && !changed() && spot >= 0) left.robes[id] = spot; if (!changed() && spot >= 0 && avatar.wearing.feet) wait(); if (t > AT.fold && !changed()) show(pile, 0, (want[0].y + want[1].y) / 2 + .02, (want[0].z + want[1].z) / 2 + .10);
      } else {
        // The towel over hair and arms; then the clothes, on again under the cloth; the cloth comes off last.
        const hair = smooth(.2, .7, t) * (1 - smooth(1.7, 2.1, t)), rub = smooth(1.8, 2.2, t) * (1 - smooth(2.7, 3.1, t)), r = sin(t * 13), go = .5 + .5 * sin(t * 7), down = smooth(3.1, 3.7, t) * (1 - smooth(3.9, 4.5, t)), holds = smooth(3.0, 3.4, t) * (1 - smooth(4.5, 4.9, t)), pull = smooth(4.6, 5.0, t) * (1 - smooth(6.6, 7.3, t));
        now.kneel = .86 * down; now.lean = .05 + .16 * hair + .72 * down; now.nod = .16 + .30 * hair + .10 * down; now.twist = .05 * r * hair + .10 * sin(t * 5) * pull;
        each((v, s) => { v.set(s * .23, .92, .07).lerp(a.set(s * .10 + r * .016, 1.76 + r * s * .02, .10), hair).lerp(s > 0 ? a.set(.21, 1.10, .33) : a.set(.13, lerp(1.10, 1.36, go), lerp(.36, .16, go)), rub).lerp(a.set(s * .115, lerp(1.0, .17, down), lerp(.32, .40, down)), holds).lerp(a.set(s * (.07 + .02 * sin(t * 5)), lerp(1.36, .96, smooth(4.8, 6.4, t)), .22), pull); }); palm = holds > .3 ? 1 : 0; firm = max(.6, holds);
        if (t < AT.towel) { if (hair > .3) { show(towel, r * .016, 1.90, .045, 0, -.10); towel.scale.set(.8, .62, 1); } else { const k = rub; show(towel, lerp(0, .16, k), lerp(1.06, lerp(1.10, 1.36, go) + .02, k), lerp(.34, lerp(.38, .18, go), k), .5 * k); towel.scale.set(lerp(.9, .45, k), lerp(.9, .6, k), 1); } }
        if (t > AT.lift) { delete left.robes[id]; if (spot >= 0 && avatar.wearing.feet) wait(); if (t < AT.clad) show(pile, 0, (want[0].y + want[1].y) / 2 + .02, (want[0].z + want[1].z) / 2 + .10); } if (t > AT.clad) avatar.wear({ cloth: false, barefoot: bare() });
      }
      return { palm, firm, over: t >= TAKES[kind] };
    },
  };
}
