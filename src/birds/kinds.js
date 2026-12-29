// The birds of the valley, each measured from the living one. Lengths are metres, angles degrees; small birds are drawn a
// third larger than life, or nobody would find them. The painter (scripts/realism/paint-birds.py) keeps the same order.
//   trunk  length, half width, half depth        neck  length, thickness at the head's end       head  length, half height
//   bill   length, half depth at its root, droop (1 a hawk's hook)       wing  from shoulder to tip, breadth, arm's share, point (1 a swallow, 0 a sparrow, -1 fingers)
//   fold   how long the closed wing is            tail  length, fork (+) or wedge (-), streamers, width     leg  height of the body over its feet, thickness
//   drape  how far the arm's quills fall over the tail of a standing crane
//   sit, fly, feed   posture: tilt of the trunk, then the neck from shoulder to head, then the head
const D = Math.PI / 180;
export const NAMES = ['mejiro', 'suzume', 'tsubame', 'sekirei', 'uguisu', 'shijukara', 'kawasemi', 'kijibato', 'karasu', 'tobi', 'kosagi', 'tancho', 'magan', 'fukurou', 'jobitaki'];
const small = { sit: [44, [62, 58, 26], 0], fly: [2, [4, 6, 4], 0], feed: [-8, [-24, -34, -40], -46] };
const table = {
  mejiro:    { say: 'a white-eye',        trunk: [.058, .0185, .0195], neck: [.007, .0136], head: [.0225, .0128], bill: [.0110, .0026, .25], wing: [.088, .044, .42, .1], fold: .060, tail: [.044, .05, 0, .0085], leg: [.022, .0011], ...small },
  suzume:    { say: 'a tree sparrow',     trunk: [.070, .0245, .0255], neck: [.007, .0172], head: [.0265, .0155], bill: [.0105, .0050, .1], wing: [.108, .054, .42, 0], fold: .070, tail: [.056, .06, 0, .0095], leg: [.026, .0013], ...small },
  tsubame:   { say: 'a swallow',          trunk: [.068, .0185, .0195], neck: [.007, .0145], head: [.0245, .0130], bill: [.0070, .0030, .1], wing: [.168, .046, .25, 1], fold: .120, tail: [.052, .42, .075, .0080], leg: [.016, .0010], ...small, sit: [54, [66, 54, 22], 0] },
  sekirei:   { say: 'a wagtail',          trunk: [.072, .0195, .0205], neck: [.011, .0138], head: [.0245, .0132], bill: [.0140, .0026, 0], wing: [.122, .050, .40, .2], fold: .078, tail: [.092, .0, 0, .0080], leg: [.034, .0012], ...small, sit: [16, [52, 62, 30], 0] },
  uguisu:    { say: 'a bush warbler',     trunk: [.062, .0190, .0205], neck: [.009, .0136], head: [.0235, .0128], bill: [.0120, .0026, 0], wing: [.088, .046, .44, -.1], fold: .056, tail: [.064, -.12, 0, .0080], leg: [.028, .0013], ...small, sit: [28, [54, 52, 24], 0] },
  shijukara: { say: 'a tit',              trunk: [.062, .0215, .0225], neck: [.006, .0162], head: [.0250, .0146], bill: [.0090, .0034, .1], wing: [.098, .050, .43, 0], fold: .062, tail: [.062, .05, 0, .0085], leg: [.024, .0013], ...small },
  kawasemi:  { say: 'a kingfisher',       trunk: [.066, .0225, .0245], neck: [.008, .0195], head: [.0340, .0175], bill: [.0400, .0050, 0], wing: [.108, .054, .42, .15], fold: .066, tail: [.032, -.05, 0, .0095], leg: [.012, .0012], ...small, sit: [62, [70, 56, 22], 0] },
  kijibato:  { say: 'a turtle dove',      trunk: [.150, .0500, .0530], neck: [.040, .0215], head: [.0400, .0200], bill: [.0190, .0036, .25], wing: [.260, .110, .40, .1], fold: .175, tail: [.125, -.08, 0, .0190], leg: [.040, .0026], ...small, sit: [18, [44, 66, 40], -4], feed: [-10, [-30, -50, -60], -66] },
  karasu:    { say: 'a crow',             trunk: [.240, .0740, .0800], neck: [.055, .0450], head: [.0850, .0420], bill: [.0720, .0150, .4], wing: [.500, .200, .44, -.7], fold: .320, tail: [.195, -.10, 0, .0330], leg: [.105, .0060], ...small, sit: [30, [54, 58, 28], 0], feed: [-14, [-26, -40, -50], -56] },
  tobi:      { say: 'a black kite',       trunk: [.250, .0740, .0800], neck: [.045, .0420], head: [.0720, .0350], bill: [.0330, .0100, 1], wing: [.780, .220, .42, -.9], fold: .440, tail: [.290, .16, 0, .0420], leg: [.080, .0085], ...small, sit: [56, [66, 58, 24], 0], fly: [0, [2, 0, -6], -12] },
  kosagi:    { say: 'a little egret',     trunk: [.215, .0520, .0580], neck: [.300, .0125], head: [.0620, .0165], bill: [.0850, .0060, 0], wing: [.480, .190, .46, -.1], fold: .270, tail: [.100, 0, 0, .0200], leg: [.250, .0048],
    sit: [38, [22, 88, 128, 118, 76, 34], -8], fly: [2, [-34, 48, 158, 176, 60, 4], 0], feed: [6, [8, 14, 8, -14, -40, -54], -58] },
  tancho:    { say: 'a red-crowned crane', trunk: [.500, .1180, .1340], neck: [.560, .0200], head: [.1000, .0265], bill: [.1500, .0105, 0], wing: [1.120, .400, .52, -1], fold: .620, drape: .8, tail: [.130, 0, 0, .0360], leg: [.720, .0105],
    sit: [16, [52, 92, 98, 92, 76, 40], -6], fly: [1, [2, 4, 4, 2, 0, 0], -2], feed: [-6, [-28, -64, -76, -80, -80, -76], -74] },
  magan:     { say: 'a wild goose',       trunk: [.330, .0900, .0980], neck: [.170, .0310], head: [.0750, .0310], bill: [.0480, .0130, .1], wing: [.700, .200, .42, .1], fold: .400, tail: [.110, 0, 0, .0300], leg: [.130, .0080], ...small, sit: [12, [40, 86, 84, 40], -4], fly: [2, [2, 4, 4, 0], -2], feed: [-4, [-24, -58, -66, -60], -60] },
  fukurou:   { say: 'an owl',             trunk: [.250, .0960, .0980], neck: [.020, .0880], head: [.1080, .0900], bill: [.0220, .0110, 1], wing: [.480, .240, .44, -.5], fold: .300, tail: [.150, -.06, 0, .0330], leg: [.060, .0110], ...small, sit: [72, [80, 60, 20], 0], fly: [4, [4, 4, 0], -4] },
  jobitaki:  { say: 'a redstart',         trunk: [.064, .0195, .0210], neck: [.007, .0142], head: [.0240, .0134], bill: [.0105, .0028, 0], wing: [.098, .048, .42, .1], fold: .066, tail: [.060, .02, 0, .0085], leg: [.027, .0012], ...small, sit: [50, [66, 58, 26], 0] },
};
export const DRAWN = 1.34;
export const kinds = Object.fromEntries(NAMES.map((name, i) => {
  const k = table[name], big = k.trunk[0] > .14, scale = big ? 1 : DRAWN, pose = ([tilt, neck, head]) => ({ tilt: tilt * D, neck: neck.map(a => a * D), head: head * D });
  return [name, { ...k, name, i, big, scale, stand: k.leg[0] * scale, long: k.trunk[0] * scale, span: k.wing[0] * scale, sit: pose(k.sit), fly: pose(k.fly), feed: pose(k.feed) }];
}));
/** A bird at rest: where it is, and what each joint does. life.js moves it, feathers.js draws it. Angles in radians, the rest 0 to 1. */
export const still = kind => ({ kind: kinds[kind], x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, size: 1, fly: 0, feed: 0, fluff: 0, open: 0, flap: 0, hand: 0, sweep: 0, fan: 0, look: 0, nod: 0, bill: 0, wag: 0, tip: 0, step: 0, stride: 0 });
