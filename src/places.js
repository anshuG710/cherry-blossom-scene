export const secondTree = { x: 9, z: -37 };
export const benchPlaces = [
  { x: -6.1, z: -4.5, angle: -.18, name: 'Blossom bench' },
  { x: secondTree.x + 1, z: secondTree.z + 2.6, angle: -1.1, name: 'Riverside bench' },
];
export const hutPlaces = [
  {x:-30,z:-29,angle:.2}, {x:-39,z:-43,angle:.4}, {x:-24,z:-55,angle:-.2},
  {x:26,z:-22,angle:-.5}, {x:31,z:-39,angle:-.3}, {x:22,z:-57,angle:-.6},
  {x:-36.4,z:-150,angle:1.42},                                  // up the valley by the trail to the bell: its keepers live there
];
// Vermilion gate on the west bank, facing down the valley (pillars ±span along the gate's local z axis),
// and the pagoda on the far-left slope in front of the wooded ridges.
export const torii = { x: -7, z: 13, span: 1.95, angle: Math.PI / 2 };
/** A spot by the gate: `along` metres to the side, `front` metres before it, as seen from the south. */
const byGate = (along, front) => ({ x: torii.x + along * Math.sin(torii.angle) - front * Math.cos(torii.angle), z: torii.z + along * Math.cos(torii.angle) + front * Math.sin(torii.angle) });
export const torches = [byGate(-3.15, .75), byGate(3.15, .75)];
/** The open fire where the catch is grilled: `yaw` is the way someone faces who kneels at it, with a log to sit on behind them. */
export const hearth = { x: -9.4, z: 8.6, yaw: Math.PI / 2 };
/** From the fire's own axes – `left` and `front` of whoever kneels there – to the valley. */
export const byHearth = (left, front) => ({ x: hearth.x + left * Math.cos(hearth.yaw) + front * Math.sin(hearth.yaw), z: hearth.z - left * Math.sin(hearth.yaw) + front * Math.cos(hearth.yaw) });
/** Three can kneel there together: one where the wood lies ready, one before the log to their left, one opposite. The fourth side stays open to look from. */
export const cookSeats = [0, -Math.PI / 2, Math.PI], seatYaw = seat => hearth.yaw - cookSeats[seat];
/** From the axes of whoever kneels in that place to the valley; for the first place the same as `byHearth`. */
export const atFire = (seat, left, front) => { const yaw = seatYaw(seat); return { x: hearth.x + left * Math.cos(yaw) + front * Math.sin(yaw), z: hearth.z - left * Math.sin(yaw) + front * Math.cos(yaw) }; };
export const pagoda = { x: -36, z: -60 };
/** The hill of the hour bell, upstream on the west bank: its flat top, how high that lies, and which way the tower looks (down the valley, to the village). */
export const bellHill = { x: -41, z: -226, top: 43, flat: 7.6, angle: .22 };
/** The keepers' house at its foot, the last one up the valley. */
export const bellLodge = hutPlaces[6];
const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The old road up the east bank. It swings out towards the river to pass before the door of the Nepali temple. */
export const eastRoad = z => { const x = 22 + Math.sin(z * .05) * 3; return x + (14.3 - x) * ease(-53, -45, z) * ease(-24.5, -30.6, z); };
/** Lantern posts stand on both banks at these heights along the river. */
export const postRows = Array.from({ length: 16 }, (_, k) => -40 + 4.6 * k);
/** No posts by the bridge or by the temple's steps, so no string of lanterns either. */
export const bareRow = z => Math.abs(z - 9) < 3.4 || Math.abs(z + 30.8) < 1;
/** Where along the river the paper lanterns hang: three between each pair of posts. */
export const lanternRows = postRows.flatMap((z, k) => k && !bareRow(z) && !bareRow(postRows[k - 1]) ? [.25, .5, .75].map(t => z - 4.6 * (1 - t)) : []);
// Open-sided shelters where the deer spend the night and wait out the rain, one on each bank. The front is local +z.
export const shelterPlaces = [{ x: -18, z: -2, angle: .7 }, { x: 29, z: -7.8, angle: -.7 }];
/** Half the distance between the posts, and half the ground the roof keeps dry. */
export const shelterPosts = { x: 2.3, z: 1.35 }, shelterRoof = { x: 2.7, z: 1.75 };
/** From the shelter's own axes to the valley, and back. */
export const outOfShelter = (s, x, z) => ({ x: s.x + x * Math.cos(s.angle) + z * Math.sin(s.angle), z: s.z - x * Math.sin(s.angle) + z * Math.cos(s.angle) });
export const intoShelter = (s, x, z) => ({ x: (x - s.x) * Math.cos(s.angle) - (z - s.z) * Math.sin(s.angle), z: (x - s.x) * Math.sin(s.angle) + (z - s.z) * Math.cos(s.angle) });
export const underRoof = (x, z, margin = 0) => shelterPlaces.some(s => { const p = intoShelter(s, x, z); return Math.abs(p.x) < shelterRoof.x + margin && Math.abs(p.z) < shelterRoof.z + margin; });
/** How deep the straw lies on a shelter's floor. */
export function straw(x, z) {
  for (const s of shelterPlaces) { const p = intoShelter(s, x, z), rim = Math.max(Math.abs(p.x) / 2.25, Math.abs(p.z) / 1.3); if (rim < 1) return .05 * Math.min(1, (1 - rim) * 5); }
  return 0;
}
