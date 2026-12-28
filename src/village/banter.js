// The talk that the simulation holds (chatter.js), given to bodies: who has the word, whom everyone looks at, which way a ring of
// people faces. Lines are spoken on the same beats by lips (faces.js), hands (gestures.js) and voice (sounds.js).
import { inLine } from './faces.js';
import { beatsOf } from './speech.js';

const { atan2, hypot, random } = Math;
const LESSON = ['Now, who can tell me where the river begins?', 'Seven and eight make fifteen. And fifteen and six?', 'Look at the leaf. It has teeth along its edge, like a saw.', 'Write it once more, slowly, and look at the stroke in the middle.', 'Good. Again, all together, from the beginning.', 'The bell is bronze: copper, and a little tin to make it sing.'];
const SHOUT = ['Catch!', 'Over here!', 'Not fair!', 'Again, again!', 'You are it!', 'Wait for me!', 'I saw you!'];
export function makeBanter(world, of) {
  const host = { x: 0, y: 0, z: 0, size: .87, speed: 0, guest: true }, here = id => { const o = id && of(id); return o?.here && !o.p.hidden ? o : null; };
  /** Before anybody moves: `visitor` stands in the valley, or the camera listens from above. */
  return function banter(dt, actors, visitor, camera, clock) {
    const o = visitor ?? camera.position; host.x = o.x; host.z = o.z; host.y = visitor ? visitor.y : o.y - 1.6;
    for (const a of actors) {
      const p = a.p, s = p.say, says = inLine(world, p) >= 0, near = q => hypot(q.x - a.x, q.z - a.z) < 9 ? q : null; a.voice = says; a.talk = a.talkWith = a.facing = null;
      const k = p.chat ? world.talks.find(k => k.id === p.chat) : null, mate = p.talk === 'guest' ? host : here(p.talk), hail = s && world.t < s.until + .6 && s.to ? s.to === 'guest' ? host : here(s.to) : null;
      let who = says ? a : mate && mate !== host && inLine(world, mate.p) >= 0 ? mate : null; if (!who && k) for (const id of k.who) { const q = id !== p.id && here(id); if (q && inLine(world, q.p) >= 0) { who = q; break; } }
      a.talkWith = who && who !== a ? who : mate ?? (hail && near(hail)); if (a.talkWith) a.talk = { who, mode: who ? 'say' : 'gap' };
      if (a.greet < 1 && a.bows !== null && a.bows !== undefined) a.facing = a.bows;
      else if (a.talkWith && !p.moving && p.pose === 'stand') {
        let x = 0, z = 0, n = 0; if (k && k.who.length > 2 && !k.tale) { x = a.x; z = a.z; n = 1; for (const id of k.who) { const q = id !== p.id && here(id); if (q) { x += q.x; z += q.z; n++; } } } if (n < 2) { const q = mate ?? a.talkWith; x = q.x; z = q.z; n = 1; }
        // Not quite face to face: most people stand a little turned away from each other.
        const dx = x / n - a.x, dz = z / n - a.z; if (hypot(dx, dz) > .15) a.facing = atan2(dx, dz) + (n === 1 && mate !== host ? (a.row % 2 ? 1 : -1) * (.06 + .10 * a.luck) : 0);
      }
      // A class is spoken to, and children at play call out. The simulation does not keep these words; they live as long as they sound.
      const loud = !says && !p.moving && p.doing && (p.pose === 'teach' ? LESSON : p.pose === 'play' && a.kid ? SHOUT : null); if (a.aside && (clock > a.aside.end || !loud)) { a.aside = null; a.hush = loud === SHOUT ? 1.5 + random() * 5 : .8 + random() * 2.4; }
      if (loud && !a.aside && a.near < 40 && (a.hush = (a.hush ?? random() * 3) - dt) < 0) { const text = loud[Math.floor(random() * loud.length)]; a.aside = { text, from: clock, end: clock + beatsOf(text).long + .1, feel: loud === SHOUT ? 'glad' : 'calm' }; }
    }
  };
}
