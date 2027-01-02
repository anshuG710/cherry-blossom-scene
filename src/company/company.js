// Everybody else who is in the valley right now: their characters, what they say, and doing things together – sitting down beside
// somebody, fishing from the same bank, sharing one fire and what is on it. bench-social.js carries the messages.
import * as THREE from 'three';
import { hearth } from '../places.js';
import { makeFriend } from './friend.js';
import './company.css';
import { makeBubbles } from './bubbles.js';
import { believe, believeGift, believeWords, worth, short, shorts, gestureOf, shirtOf, placeOn, beside, inShort, ONTHEWAY } from './wire.js';
import { seats } from './resting.js';
import { userOf } from './rooms.js';
import { mute } from './mute.js';

const MOST = 8, NEAR = 9;                                       // friends drawn at once; metres within which one listens to somebody
const V = () => new THREE.Vector3(), $ = id => document.getElementById(id), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tell = (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail }));

/** `me` answers for the visitor: `seat()` where they are on a bench, `shift(offset)`, `arrive()`, `goBench(bench, offset)`, `open(x, z)` whether one can stand there, `partner()` the face of a villager they are talking with. */
export function makeCompany({ scene, camera, avatar, benches, stream, river, ecosystem, fire, pail, walking, fishing, cookout, resting, devotee, ferry, ringing, wears, pours, dress, sound, say, me }) {
  const friends = new Map(), online = new Map(), bubbles = makeBubbles({ camera, onTag: id => join(id) }), own = V(), other = V(), heads = [], crowns = new Map();
  let myId = '', before = null, since = 0, clock = 0, speaking = null, listed = '', nextList = 0, fed = -99, offered = null;
  const people = $('chat-people'), context = { scene, benches, stream, river, ecosystem, dress, sound, wears, pours, steam: at => fire.wisp(at.x, at.y, at.z, .20, .95), onTemple: ringing, onFire(kind) { if (kind === 'stoke') { fire.feed(); fed = clock; } if (!fire.burning) fire.light(); } };

  /** News that nobody has to act on: gone again after a while, unless something else has been said since. */
  function note(text) { say(text); setTimeout(() => { if ($('activity-status').textContent === text) say(''); }, 5000); }

  // ── What the others are told ──
  const fishes = list => list.map(f => ({ ...f, left: short(f.left), right: short(f.right), phi: short(f.phi) }));
  function state() {
    const seat = me.seat(), root = avatar.root, cook = cookout.tell(), act = fishing.tell() ?? cook.act ?? devotee.tell(), rest = act ? null : ferry.rest() ?? resting.tell(), sails = ferry.tell(); root.getWorldPosition(own);
    if (act) { act.t = short(act.t); act.want = shorts(act.want); act.open = shorts(act.open); if (act.as === 'fish') { act.rods.other.target = shorts(act.rods.other.target); act.spot = shorts(act.spot); act.target = shorts(act.target); act.mouth = shorts(act.mouth); act.taut = short(act.taut); act.long = short(act.long); if (act.fish) { act.fish.heading = short(act.fish.heading); act.fish.roll = short(act.fish.roll); } } }
    const p = pail.root; return { ...seat, x: short(own.x), y: short(own.y - walking.air), z: short(own.z), angle: short(root.rotation.y), walking: walking.enabled, rest, act, wear: devotee.wear(), supper: cook.supper && { seat: cook.supper.seat, fish: fishes(cook.supper.fish) },
      pail: seat.visible && p.visible ? { at: shorts(p.position.toArray()), yaw: short(p.rotation.y), carried: pail.carried, fish: pail.kept.map(body => ({ kind: body.species, length: body.length })) } : null, fire: act?.as === 'cook' ? short(fire.level) : 0, ...(sails ? { boat: { at: shorts(sails.at), yaw: short(sails.yaw), poling: sails.poling } } : {}) };
  }

  // ── Who is there ──
  const here = () => [...friends.values()].filter(f => f.here), where = f => f.root.getWorldPosition(V());
  window.addEventListener('anshu:online', e => { myId = e.detail.id; document.body.classList.add('online'); me.arrive(); before = null; });
  window.addEventListener('anshu:offline', () => { document.body.classList.remove('online'); $('say-bar').hidden = true; });
  window.addEventListener('anshu:peer', e => { online.set(e.detail.id, e.detail.name); before = null; });
  window.addEventListener('anshu:peer-state', e => {
    const { id, name } = e.detail, next = believe(e.detail.state); online.set(id, name); if (!next) return; let friend = friends.get(id);
    if (!friend) { if (!next.visible || friends.size >= MOST) return; friend = makeFriend(id, name, context); friends.set(id, friend); if (!fishing.active && !cookout.active) note(`${name} is in the valley.`); }
    friend.news(next); makeRoom(id, next);
  });
  window.addEventListener('anshu:peer-left', e => { const id = e.detail, friend = friends.get(id); friend?.remove(); friends.delete(id); online.delete(id); bubbles.forget(id); if (speaking?.id === id) speaking = null; });
  /** Two who reached for the same place: whoever is there keeps it, and of two on their way the one whose name for the network comes later goes on to the next. */
  function makeRoom(id, theirs) {
    const act = theirs.act, first = id < myId; if (act?.as === 'cook' && cookout.active && !cookout.settled && act.seat === cookout.seat && (first || !ONTHEWAY.has(act.phase) && act.phase !== 'lift')) cookout.makeWay();
    if (act?.as === 'fish' && fishing.phase === 'walk' && (first || act.phase !== 'walk')) { const [x, z] = act.spot; if (flat({ x, z }, fishing.state.S) < 1.3) { fishing.cancel(); fishing.start({ x, z }); } }
    const mine = me.seat(); if (theirs.seated && mine.seated && mine.bench === theirs.bench && first && Math.abs(mine.offset - theirs.offset) < .5) { const free = placeOn(sitters(mine.bench)); if (free !== null) me.shift(free); }
  }
  const latest = f => f.latest, sitters = bench => [...friends.values()].map(latest).filter(s => s?.visible && s.seated && s.bench === bench).map(s => s.offset);
  const cooks = () => [...friends.values()].map(latest).filter(s => s?.visible).flatMap(s => s.act?.as === 'cook' ? [s.act.seat] : s.supper ? [s.supper.seat] : []);
  /** Everybody who is not on a bench. */
  const afoot = () => here().filter(f => f.mode !== 'bench');
  /** Where the others stand, sit or are about to fish. */
  const spots = () => here().map(f => { const s = latest(f); return s.act?.as === 'fish' ? { x: s.act.spot[0], z: s.act.spot[1] } : where(f); });

  // ── Together ──
  /** To where a friend is, and the same as they do: beside them on the bank, at their fire, on their bench, or in the grass. */
  function join(id) {
    const f = friends.get(id), s = f && latest(f); if (!s?.visible) return say(`${online.get(id) ?? 'Your friend'} is online, but not in the valley yet.`); me.arrive(); if (innerWidth < 700 && !$('chat-card').hidden) $('chat-close').click(); const at = where(f), name = f.name;
    // Out on the river there is no stepping in. But there is another boatman.
    if (s.boat) { if (ferry.on) return say(`${name} is out on the river as well. Steer towards them.`); say(`${name} is out on the river.`); return ferry.ask(); }
    if (s.act?.as === 'fish') { const near = { x: s.act.spot[0], z: s.act.spot[1] }; if (fishing.active && flat(fishing.state.S, near) < 3.2) return say(`You are fishing beside ${name} already.`); return fishing.start(near); }
    if (s.act?.as === 'cook') { if (cookout.active) return say(`You are at the fire with ${name} already.`); return cookout.start(); }
    if (s.seated) { const mine = me.seat(); if (mine.seated && mine.bench === s.bench) return say(`You are on the bench with ${name} already.`); const free = placeOn(sitters(s.bench)); return free === null ? say('That bench is full.') : me.goBench(s.bench, free); }
    if (s.rest) {
      const others = here().map(where), side = seats.filter(one => one.high > .2 && Math.abs(flat(one, at) - .75) < .4 && others.every(o => flat(o, one) > .5)).sort((a, b) => flat(a, at) - flat(b, at))[0]; if (s.rest.high > .2 && side) return resting.sit({ ...side, hang: false });
      const spot = beside({ x: s.x, z: s.z, angle: s.angle }, own, others, me.open); if (spot) return resting.sit({ ...spot, high: 0, hang: s.rest.hang, from: s.rest.hang ? { x: spot.x - Math.sin(s.angle) * .5, z: spot.z - Math.cos(s.angle) * .5 } : { x: spot.x, z: spot.z } }); return say(`There is no room beside ${name}.`);
    }
    me.up(); const spot = beside({ x: s.x, z: s.z, angle: s.angle }, own, here().map(where), me.open, 1.0); if (!spot || !walking.goTo(spot, () => { avatar.root.rotation.y = Math.atan2(at.x - avatar.root.position.x, at.z - avatar.root.position.z); })) say(`Walk a little closer to ${name} first.`);
  }
  /** The face of whoever is nearest by the fire, to look at between two bites; null if one eats alone. */
  const by = () => { let best = null, least = 3.4; const me = crowns.get('me'); if (me) for (const [id, at] of crowns) if (id !== 'me' && at.distanceTo(me) < least) { least = at.distanceTo(me); best = at; } return best; };
  /** All places at the fire are taken: there is still a log. */
  function byTheFire() { const others = here().map(where), log = seats.find(s => s.log && others.every(o => flat(o, s) > .5)); if (!log) return say('It is crowded round the fire. Try again in a while.'); say('Every place at the fire is taken, but there is room on a log.'); resting.sit({ ...log, hang: false }); }
  /** A friend at the fire with nothing to eat. */
  const guest = () => { const f = here().find(one => { const s = latest(one); return s.act?.as === 'cook' && s.act.phase === 'sit' && !s.supper; }); return f ? { id: f.id, name: f.name } : null; };
  function give(to, gift) { offered = { to, gift }; tell('anshu:give', { to, gift: { ...gift, left: short(gift.left), right: short(gift.right), at: shorts(gift.at) } }); }
  window.addEventListener('anshu:given', e => { const gift = believeGift(e.detail.gift), f = friends.get(e.detail.from); if (gift && f && flat({ x: gift.at[0], z: gift.at[2] }, hearth) < 3 && cookout.receive(gift, f.name)) tell('anshu:took', { to: f.id }); });
  window.addEventListener('anshu:taken', e => { const f = friends.get(e.detail.from); if (!f || offered?.to !== f.id) return; f.expect(offered.gift); offered = null; cookout.given(f.name); });

  // ── Talking ──
  window.addEventListener('anshu:said', e => {
    const text = believeWords(e.detail.text), mine = !!e.detail.own, id = mine ? 'me' : e.detail.id; if (!text || !mine && !online.has(id)) return; const long = bubbles.say(id, text, { own: mine, who: mine ? 'You' : online.get(id) });
    const figure = mine ? avatar : friends.get(id)?.avatar; figure?.act(gestureOf(text), Math.min(long, 1.8 + text.length * .06, 5)); speaking = { id, left: Math.min(long, 6) };
  });
  // Talk opens a line to write in, or first the chat, where one gives a name.
  const bar = $('say-bar'), input = $('say-input'), openBar = on => { bar.hidden = !on; $('talk-toggle').setAttribute('aria-pressed', String(on)); if (on) input.focus({ preventScroll: true }); else input.blur(); };
  $('talk-toggle').addEventListener('click', () => { if (document.body.classList.contains('online')) openBar(bar.hidden); else $('chat-open').click(); });
  bar.addEventListener('submit', e => { e.preventDefault(); const text = believeWords(input.value); if (text) tell('anshu:say', { text, done: () => { input.value = ''; }, sorry: why => say(why || 'That did not go out. Try again.') }); });
  input.addEventListener('keydown', e => { if (e.key === 'Escape') openBar(false); e.stopPropagation(); });

  /** The list in the chat: who is online, what they are doing, and a button to join them. */
  function list() {
    if (!people) return; const rows = [...online].map(([id, name]) => { const f = friends.get(id), s = f && latest(f); return { id, name, what: inShort(s), near: !!s?.visible }; }), now = JSON.stringify(rows); if (now === listed) return; listed = now; people.hidden = !rows.length;
    people.replaceChildren(...rows.map(({ id, name, what, near }) => { const row = document.createElement('li'), dot = document.createElement('i'), who = document.createElement('b'), doing = document.createElement('span'), go = document.createElement('button'); dot.style.background = shirtOf(id); who.textContent = name; doing.textContent = what; go.type = 'button'; go.textContent = 'Join'; go.setAttribute('aria-label', `Join ${name}`); go.disabled = !near; go.addEventListener('click', () => join(id)); row.append(dot, who, doing, go); if (userOf(id) !== userOf(myId)) { const hush = document.createElement('button'); hush.type = 'button'; hush.className = 'mute'; hush.textContent = 'Mute'; hush.setAttribute('aria-label', `Mute ${name}`); hush.addEventListener('click', () => mute(userOf(id))); row.append(hush); } return row; }));
  }
  // Hands and eyes that are needed for something else do not follow the talk.
  const keen = act => !act || act.as === 'fish' && ['ready', 'wait', 'hold', 'haul'].includes(act.phase) || act.as === 'cook' && ['grill', 'sit', 'eat', 'settle'].includes(act.phase);

  return {
    /** The key for it: open the line, or go on writing in it. */
    talk() { if (bar.hidden) $('talk-toggle').click(); else input.focus(); },
    friends, join, guest, by,
    /** Where friends lie on the river, for whoever steers another boat. */
    boats: () => here().map(latest).filter(s => s?.boat).map(({ boat: { at: [x, z] } }) => ({ x, z, r: 1.3 })),
    give, bubbles, byTheFire, cooks, spots, state,
    /** Would this step lead into a friend? Away from them one may always go. */
    inTheWay: (from, to) => afoot().some(f => { const p = f.root.position, d = Math.hypot(p.x - to.x, p.z - to.z); return d < .5 && d < Math.hypot(p.x - from.x, p.z - from.z); }),
    placeOn: bench => placeOn(sitters(bench)), get figures() { return here().map(f => f.avatar); }, get afoot() { return afoot().map(f => f.root); },
    /** `scenery` is the same as for fishing.js. */
    update(dt, time, scenery) {
      if (!dt) return; clock += dt; avatar.live(dt); camera.getWorldPosition(other); for (const f of friends.values()) f.update(dt, time, camera, scenery);
      heads.length = 0; crowns.clear(); const face = (id, figure, tag) => { const at = figure.mouth(V()); crowns.set(id, at); heads.push({ id, at: at.clone().setY(at.y + .33), tag }); };
      if (avatar.root.visible) face('me', avatar, false); for (const f of here()) { face(f.id, f.avatar, true); bubbles.name(f.id, f.name, inShort(f.state), shirtOf(f.id)); } bubbles.update(dt, heads);
      // Whoever speaks is looked at, and looks at whoever is nearest; those who sit together glance at each other now and then.
      if (speaking && (speaking.left -= dt) <= 0) speaking = null; const voice = speaking && crowns.get(speaking.id);
      for (const [id, at] of crowns) {
        const f = id === 'me' ? null : friends.get(id), figure = f ? f.avatar : avatar, busy = f ? !keen(f.state.act) : !keen(fishing.tell() ?? cookout.tell().act ?? devotee.tell()); let best = null, least = speaking?.id === id ? NEAR : 2.6; if (!busy) { if (voice && speaking.id !== id && voice.distanceTo(at) < NEAR) best = voice; else if (speaking?.id === id || Math.sin(time * .37 + at.x * 3) > .55) for (const [who, there] of crowns) if (who !== id && there.distanceTo(at) < least) { least = there.distanceTo(at); best = there; } if (id === 'me') best ??= me.partner?.() ?? null; } figure.attend(best);
      }
      // One fire for all: if it burns for a friend who tends it, it burns here too.
      let theirs = 0; for (const f of here()) if (f.mode === 'cook') { fire.tend(); theirs = Math.max(theirs, f.state.fire); } if (theirs > .3 && !fire.burning) fire.light(); if (theirs > fire.level + .35 && clock - fed > 9) { fed = clock; fire.feed(); }
      if ((nextList -= dt) < 0) { nextList = .5; list(); }
      if ((since += dt) < .1) return; const now = state(); if (friends.size || online.size ? worth(now, before, since) : since > .5) { before = now; since = 0; tell('anshu:scene-state', now); }
    },
  };
}
