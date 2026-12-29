// Taking things off and putting them on, as it is seen. The simulation knows two facts about everybody (wardrobe.js): which place on the
// stand has their shoes, and where on the river steps their clothes lie. Here those turn into seconds: the cloth is wound round over the
// clothes first and unrolls downwards, only then do the clothes come off from under it, and afterwards the same goes backwards. There is no
// moment in between with neither on.
import * as THREE from 'three';
import { sites, shoePlace, court, toWorld } from './plan.js';
import { places } from './spots.js';
import { ground } from '../landscape.js';
import { footHeight } from '../navigation.js';
import { bathingCloth } from './wardrobe.js';

/** Colours of the cloths people bathe in: undyed cotton and checked gamchhas, and everything the weaver has for the long ones. */
const DYES = { dhoti: ['#e6dcc4', '#ddd0b2', '#b4532f', '#e2d9c8', '#a8642c'], wrap: ['#8a3038', '#a55a2c', '#55683c', '#3e5c70', '#74405e', '#b08434', '#9c4a3c'] };
export const clothFor = (p, i) => { const kind = bathingCloth(p); return kind && { kind, color: DYES[kind][i % DYES[kind].length] }; };
const toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

/** How thick one folded garment is. */
export const LAYER = .042;
/** Seconds, after the simulation has moved a pair or a pile: until it leaves the hands (or the stone), and until it is on. */
export const HAND = { stand: 1.05, lay: 1.15, lift: .5, lace: 1.5 };
/** Moves what a body wears on by `dt`: `a.wind` 0…1 how far the cloth is wound round, `a.gone` 0…1 how much of the clothes is off, `a.bare` feet. */
export function change(a, dt) {
  const p = a.p, out = p.robe !== undefined, shod = p.shoes === undefined; if (a.wore === undefined || a.fresh) { a.wore = out; a.paired = shod; a.robeT = a.shoeT = 9; a.wind = a.gone = out ? 1 : 0; }
  if (out !== a.wore) { a.wore = out; a.robeT = 0; } else a.robeT += dt; if (shod !== a.paired) { a.paired = shod; a.shoeT = 0; } else a.shoeT += dt; if (out) a.robeAt = p.robe; if (!shod) a.pairAt = p.shoes;
  const lifting = a.base === 'dress' && !out && a.robeT < HAND.lift + .45, wound = out || a.gone > 0 || lifting || a.base === 'undress' && a.since > 1.1; a.wind = toward(a.wind, wound ? 1 : 0, dt / .9); a.gone = toward(a.gone, out && a.wind >= 1 || lifting ? 1 : 0, dt / .65);
  a.bare = !shod || out || a.gone > .5 || a.base === 'shoesOn' && a.shoeT < HAND.lace ? 1 : 0;
  // What is in the hands just now does not lie there as well.
  a.holds = a.base === 'shoesOff' && !shod && a.shoeT < HAND.stand || a.base === 'shoesOn' && shod && a.shoeT < HAND.lace ? 'pair' : a.base === 'undress' && out && a.robeT < HAND.lay || lifting && a.robeT > HAND.lift ? 'clothes' : null;
}
/** Is this body still about to pick its folded clothes up, though they count as worn already? */
export const reaching = a => a.base === 'dress' && a.p.robe === undefined && a.robeT < HAND.lift;

// ── Where it lies ────────────────────────────────────────────────────────────
const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), base = ground(sites.mandir.x, sites.mandir.z) + court.rise, spots = [], folds = [];
/** In the valley: place `i` on the stand, and the stone where clothes from ghat spot `i` lie. */
export const standAt = i => spots[i] ??= (() => { const { x, y, z } = shoePlace(i), p = toWorld(sites.mandir, x, z); return { x: p.x, y: base + y, z: p.z, turn: sites.mandir.angle + Math.PI + ((i * 7) % 5 - 2) * .035 }; })();
export const foldAt = i => folds[i] ??= (() => { const t = places().ghat.spots[i], { x, z } = t.lies; return { x, y: footHeight(x, z) + .004, z, turn: t.turn + ((i * 5) % 3 - 1) * .12 }; })();
const at = (p, turn, size = 1, dy = 0, tall = size) => M.compose(v.set(p.x, p.y + dy, p.z), q.setFromAxisAngle(up, turn), s.set(size, tall, size));
/** One pair of shoes on its shelf. */
export const setPair = (props, i, color, size = 1) => { const p = standAt(i); props.put('pair', at(p, p.turn, size), color); };
/** Folded clothes: trousers below, shirt on top, coat or hat last; slippers beside them. */
export const setClothes = (props, i, { legs, top, over, shoes }) => { const p = foldAt(i); let y = 0; for (const c of [legs, top, over]) if (c) { props.put('folded', at(p, p.turn, 1, y), c); y += LAYER; } if (shoes) { const c = Math.cos(p.turn), n = Math.sin(p.turn); v.set(p.x + c * .27, p.y, p.z - n * .27); props.put('pair', M.compose(v, q.setFromAxisAngle(up, p.turn + Math.PI), s.set(.95, .95, .95)), shoes); } };
