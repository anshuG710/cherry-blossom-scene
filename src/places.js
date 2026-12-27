export const secondTree = { x: 9, z: -37 };
export const benchPlaces = [
  { x: -6.1, z: -4.5, angle: -.18, name: 'Blossom bench' },
  { x: secondTree.x + 1, z: secondTree.z + 2.6, angle: -1.1, name: 'Riverside bench' },
];
export const hutPlaces = [
  {x:-30,z:-29,angle:.2}, {x:-39,z:-43,angle:.4}, {x:-24,z:-55,angle:-.2},
  {x:26,z:-22,angle:-.5}, {x:31,z:-39,angle:-.3}, {x:22,z:-57,angle:-.6},
];
// Vermilion gate on the west bank, facing down the valley (pillars ±span along the gate's local z axis),
// and the pagoda on the far-left slope in front of the wooded ridges.
export const torii = { x: -7, z: 13, span: 1.95, angle: Math.PI / 2 };
/** A spot by the gate: `along` metres to the side, `front` metres before it, as seen from the south. */
const byGate = (along, front) => ({ x: torii.x + along * Math.sin(torii.angle) - front * Math.cos(torii.angle), z: torii.z + along * Math.cos(torii.angle) + front * Math.sin(torii.angle) });
export const torches = [byGate(-3.15, .75), byGate(3.15, .75)];
export const pagoda = { x: -36, z: -60 };
