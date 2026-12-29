// Who lives here, near the work they do. Twelve households, forty-five people: farmers whose families never left, some who came back, and some
// who arrived from far away because a village that is losing people makes room for those who want to stay.
export const HOMES = [
  { id: 'mori', name: 'Mori', place: 'hut2' }, { id: 'ono', name: 'Ono', place: 'house' }, { id: 'hara', name: 'Hara', place: 'hut3' }, { id: 'kato', name: 'Kato', place: 'hut4' }, { id: 'nishi', name: 'Nishi', place: 'hut6' },
  { id: 'ueda', name: 'Ueda', place: 'homeE2' }, { id: 'endo', name: 'Endo', place: 'hut5' }, { id: 'sato', name: 'Sato', place: 'store' }, { id: 'okafor', name: 'Okafor', place: 'homeE1' }, { id: 'maeda', name: 'Maeda', place: 'hut1' },
  { id: 'adhikari', name: 'Adhikari', place: 'homeN' }, { id: 'tokita', name: 'Tokita', place: 'hut7', far: true },
];
// name, age, home, work, body [height, build], skin, hair, clothes [top, trousers], likes, one line about them
const P = (name, age, home, job, height, build, skin, hair, top, legs, likes, about, more = {}) => ({ id: name.toLowerCase().replace(/[^a-z]/g, ''), name, age, home, job, height, build, skin, hair, top, legs, likes, about, ...more });
const pale = '#d9ab8a', tan = '#c4906c', brown = '#a06c4a', deep = '#6b432d', black = '#1c1715', dark = '#33261e', grey = '#8d8883', white = '#d8d4cc';
export const PEOPLE = [
  P('Kenji Mori', 46, 'mori', 'rice', 1.72, 1.02, tan, black, '#3d5470', '#4a4a45', ['fish', 'talk'], 'Fourth generation on the same nine paddies.'),
  P('Yuki Mori', 43, 'mori', 'veg', 1.60, .97, pale, black, '#8a5a4e', '#4f5257', ['garden', 'talk'], 'Grows the kitchen fields and keeps the bees.'),
  P('Sora Mori', 11, 'mori', 'pupil', 1.42, .86, pale, black, '#c08a3a', '#3f4a5c', ['play', 'river'], 'Knows where every frog lives.'),
  P('Hana Mori', 7, 'mori', 'pupil', 1.21, .84, pale, black, '#c56a6a', '#4b4f66', ['play', 'blossom'], 'Has names for all the hens.'),
  P('Tomi Mori', 76, 'mori', 'elder', 1.49, .98, pale, white, '#6c6a78', '#55504a', ['garden', 'pray'], 'Saves the seed of nine kinds of bean.', { cane: true }),
  P('Daichi Ono', 38, 'ono', 'forest', 1.76, 1.08, tan, black, '#5c6b45', '#4d463c', ['walk', 'talk'], 'Cuts the coppice in turn, one slope every winter.'),
  P('Mei Ono', 36, 'ono', 'teacher', 1.61, .94, pale, black, '#b9b2a4', '#3d4450', ['blossom', 'talk'], 'Teaches the older class, mostly outdoors.'),
  P('Riku Ono', 9, 'ono', 'pupil', 1.32, .85, pale, dark, '#4c7f8c', '#5a5148', ['play', 'fish'], 'Wants to drive the bus.'),
  P('Genzo Hara', 81, 'hara', 'elder', 1.58, .96, tan, white, '#4a4f57', '#46423c', ['pray', 'talk'], 'Sweeps the pagoda steps every morning, as his father did.', { cane: true }),
  P('Sachi Hara', 78, 'hara', 'elder', 1.47, 1.0, pale, white, '#7d6a80', '#5c5650', ['garden', 'talk'], 'Teaches anyone who asks how to pickle.'),
  P('Takumi Hara', 52, 'hara', 'rice', 1.70, 1.05, tan, grey, '#5a6470', '#4c4a40', ['walk', 'fish'], 'Brought the ducks back to the paddies.'),
  P('Shun Kato', 41, 'kato', 'fisher', 1.73, 1.0, tan, black, '#40606a', '#3f4442', ['fish', 'river'], 'Fishes by hand line and counts what he leaves.'),
  P('Emi Kato', 39, 'kato', 'nurse', 1.62, .95, pale, black, '#d7dbd9', '#5b6a74', ['talk', 'blossom'], 'Nurse and pharmacist, and the first to be woken.'),
  P('Ren Kato', 13, 'kato', 'pupil', 1.55, .88, pale, black, '#566a9a', '#3a3d45', ['play', 'river'], 'Building a rain gauge for the school.'),
  P('Nao Kato', 6, 'kato', 'pupil', 1.15, .84, pale, dark, '#c9a24a', '#5a6270', ['play', 'blossom'], 'New at school and very serious about it.'),
  P('Goro Nishi', 58, 'nishi', 'carpenter', 1.68, 1.06, tan, grey, '#6e5a44', '#46433e', ['walk', 'talk'], 'Built the hall without a nail in the frame.'),
  P('Kiku Nishi', 56, 'nishi', 'cook', 1.55, 1.02, pale, dark, '#a88f86', '#57504c', ['garden', 'talk'], 'Cooks for the hall and will not be hurried.'),
  P('Jun Nishi', 24, 'nishi', 'smith', 1.75, .98, tan, black, '#59483f', '#33373d', ['river', 'fish'], 'Mends pumps, ploughs and the radio mast.'),
  P('Isamu Ueda', 63, 'ueda', 'carpenter', 1.66, 1.02, tan, grey, '#64583f', '#4a453a', ['walk', 'pray'], 'Can tell a tree’s age by knocking on it.'),
  P('Noriko Ueda', 60, 'ueda', 'water', 1.56, .98, pale, grey, '#4d6f7c', '#4d5054', ['walk', 'garden'], 'Keeps the spring, the tank and the sluices.'),
  P('Masa Endo', 67, 'endo', 'hall', 1.65, 1.04, tan, grey, '#6a5f6f', '#4b4844', ['talk', 'walk'], 'Runs the hall, the festivals and the fire drills.'),
  P('Chiyo Endo', 65, 'endo', 'cook', 1.53, 1.0, pale, grey, '#9c7a6c', '#5a544f', ['talk', 'blossom'], 'Ran the old inn’s kitchen, and still has its recipes.'),
  P('Leila Haddad', 31, 'endo', 'teacher', 1.66, .95, tan, dark, '#7e8f6e', '#4a4550', ['blossom', 'walk'], 'Came for a year, four years ago. Teaches the little ones.', { scarf: '#8d7f9a' }),
  P('Tomás Reyes', 34, 'endo', 'miller', 1.74, 1.0, brown, black, '#3f5a78', '#50493f', ['river', 'talk'], 'Looks after the mill, the turbine and the batteries.', { id: 'tomasreyes' }),
  P('Aya Endo', 8, 'endo', 'pupil', 1.27, .85, pale, black, '#b7728c', '#454a55', ['play', 'fish'], 'Lives with her grandparents while her mother is at sea.'),
  P('Hiro Sato', 49, 'sato', 'shop', 1.70, 1.06, pale, black, '#54604f', '#474440', ['talk', 'fish'], 'Knows what everyone has run out of.'),
  P('Rin Sato', 47, 'sato', 'shop', 1.60, .97, pale, black, '#a4585a', '#444750', ['talk', 'garden'], 'Shop, post and parcels. Laid out the ramps herself.', { wheels: true }),
  P('Kai Sato', 15, 'sato', 'student', 1.68, .92, pale, black, '#38424f', '#33363c', ['river', 'play'], 'Takes the bus to the high school in town.'),
  P('Amara Okafor', 44, 'okafor', 'doctor', 1.69, .98, deep, black, '#cfd4d2', '#3c4250', ['walk', 'talk'], 'The first doctor here in eleven years.'),
  P('Ben Okafor', 45, 'okafor', 'driver', 1.80, 1.05, deep, black, '#2f4b66', '#3b3d42', ['fish', 'talk'], 'Drives the bus and carries half the village’s shopping.'),
  P('Zola Okafor', 10, 'okafor', 'pupil', 1.40, .87, deep, black, '#d09a3e', '#4a5a6a', ['play', 'river'], 'Fastest runner in the school and mentions it.'),
  P('Ife Okafor', 5, 'okafor', 'pupil', 1.09, .85, deep, black, '#7da0a6', '#6a5a62', ['play', 'blossom'], 'Collects smooth stones.'),
  P('Saburo Maeda', 55, 'maeda', 'herd', 1.67, 1.1, tan, grey, '#5b5148', '#4b4a48', ['walk', 'talk'], 'Milks at five and is asleep by nine.'),
  P('Fuyu Maeda', 53, 'maeda', 'herd', 1.57, 1.0, pale, dark, '#7c8a94', '#4f4d4a', ['garden', 'talk'], 'Hens, goats and the hay.'),
  P('Koji Maeda', 27, 'maeda', 'rice', 1.74, .98, tan, black, '#a08a5a', '#3f4654', ['river', 'fish'], 'Left for the city and came back with a soil meter.'),
  P('Miu Maeda', 26, 'maeda', 'veg', 1.59, .93, pale, dark, '#6f8a5a', '#51525c', ['blossom', 'garden'], 'Orchard, honey and the market stall.'),
  P('Ume Maeda', 84, 'maeda', 'elder', 1.45, .95, pale, white, '#8b7689', '#5b5550', ['talk', 'blossom'], 'Remembers the flood, and both of the bridges before this one.', { wheels: true }),
  P('Hari Adhikari', 61, 'adhikari', 'priest', 1.65, 1.0, '#a9764f', grey, '#d8c39a', '#e6ddc8', ['pray', 'talk'], 'Came from the hills of Gorkha and keeps the lamps at the temple.'),
  P('Maya Adhikari', 57, 'adhikari', 'tea', 1.54, 1.02, '#a9764f', dark, '#8f2f3a', '#6a3a52', ['talk', 'garden'], 'Her tea has ginger in it, and she knows everybody’s news.'),
  P('Bishal Adhikari', 33, 'adhikari', 'weaver', 1.70, .98, '#9c6a46', black, '#4c6a58', '#4a4640', ['river', 'talk'], 'Weaves carrying baskets from the bamboo behind the reed bed.'),
  P('Sita Adhikari', 30, 'adhikari', 'veg', 1.58, .94, '#a9764f', black, '#b8453a', '#7a3a4a', ['garden', 'pray'], 'Grows marigolds between the vegetables and strings them into garlands.'),
  P('Asmi Adhikari', 8, 'adhikari', 'pupil', 1.26, .85, '#a9764f', black, '#d98a2c', '#7a4a6a', ['play', 'blossom'], 'Speaks three languages, often in one sentence.'),
  P('Taro Hayashi', 50, 'hara', 'waste', 1.69, 1.04, tan, black, '#6a7a4a', '#454a48', ['walk', 'garden'], 'Turns the village’s scraps into next year’s soil.'),
  P('Seiji Tokita', 58, 'tokita', 'bell', 1.67, 1.0, tan, grey, '#3a4a5c', '#45433f', ['walk', 'pray'], 'Rings the bell from the first stroke of the day until one o’clock.'),
  P('Nagi Tokita', 24, 'tokita', 'bell', 1.64, .94, pale, black, '#5a4a70', '#3c4048', ['talk', 'blossom'], 'Has the evening bells, and lights the diyas round the tower.'),
];
export const JOBS = {
  rice: 'rice farmer', veg: 'market gardener', herd: 'livestock keeper', fisher: 'river keeper and fisher', forest: 'forester', carpenter: 'carpenter', smith: 'smith and electrician', miller: 'miller and power keeper', shop: 'shopkeeper', cook: 'cook',
  doctor: 'doctor', nurse: 'nurse and pharmacist', teacher: 'teacher', driver: 'bus driver', waste: 'compost and recycling', water: 'water keeper', hall: 'hall coordinator', elder: 'retired', pupil: 'pupil', student: 'high-school student', priest: 'temple priest', tea: 'tea-stall keeper', weaver: 'bamboo weaver', bell: 'bell keeper',
};
// Work hours. The bell keepers have theirs from the bell (bellkeepers.js); these are for the house. What the work is worth, in shares of the storehouse, is in market.js.
export const HOURS = { rice: [7, 17], veg: [6.8, 16.5], herd: [5.2, 17.8], fisher: [6, 15.5], forest: [7.5, 16.2], carpenter: [8, 17], smith: [8.5, 17.2], miller: [8, 17], shop: [8.4, 18.2], cook: [9.4, 14.2], doctor: [8.5, 17], nurse: [8.4, 17.2], teacher: [8.2, 15.6], driver: [6.8, 17.6], waste: [7.8, 16], water: [8, 16], hall: [8.6, 17.4], pupil: [8.5, 15.1], student: [7.2, 17.2], elder: [8, 11.4], priest: [4.9, 19.8], tea: [6.6, 18.2], weaver: [8, 17], bell: [8.6, 16.4] };
export const VOLUNTEERS = ['kenjimori', 'daichiono', 'junnishi', 'shunkato', 'tomasreyes', 'takumihara', 'kojimaeda', 'benokafor'];
export const COUPLES = [['kenjimori', 'yukimori'], ['daichiono', 'meiono'], ['genzohara', 'sachihara'], ['shunkato', 'emikato'], ['goronishi', 'kikunishi'], ['isamuueda', 'norikoueda'], ['masaendo', 'chiyoendo'], ['hirosato', 'rinsato'], ['amaraokafor', 'benokafor'], ['saburomaeda', 'fuyumaeda'], ['hariadhikari', 'mayaadhikari'], ['bishaladhikari', 'sitaadhikari']];
export const isChild = p => p.age < 16;
const family = p => p.name.split(' ').pop();
/** What someone is to someone else, for the card about them. */
export function kin(a, b) {
  if (COUPLES.some(c => c.includes(a.id) && c.includes(b.id))) return 'partner'; if (a.home !== b.home) return 'friend'; if (family(a) !== family(b)) return 'housemate';
  const gap = b.age - a.age; return Math.abs(gap) < 16 ? 'sibling' : gap > 45 ? 'grandparent' : gap < -45 ? 'grandchild' : gap > 0 ? 'parent' : 'child';
}
