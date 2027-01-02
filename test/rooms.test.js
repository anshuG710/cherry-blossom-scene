// The live rooms: who said something is known from the room it was said in, companions are among themselves, and whoever is muted,
// gone or silent is let go. The server here keeps the same rules as supabase/live-room.sql.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { readFileSync } from 'node:fs';
import { makeRooms, keyOf, userOf, pairRoom, token, isToken, LISTEN, PAGES } from '../src/company/rooms.js';
import { believeName } from '../src/company/wire.js';

mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); }, pass = async ms => { for (; ms > 0; ms -= 250) { mock.timers.tick(Math.min(ms, 250)); await settle(); } };
const person = n => `${String(n).padStart(8, '0')}-1111-4111-8111-${String(n).padStart(12, '0')}`, [A, B, C] = [1, 2, 3].map(person), page = n => String(n).padStart(8, '0');

// ── A server in a few lines ──
const channels = new Set(), two = topic => /^pair:([^:]+):([^:]+):[0-9a-f]{8}$/.exec(topic)?.slice(1) ?? [];
const mayListen = (user, topic) => topic === 'valley:room' || topic.startsWith('visitor:') || two(topic).includes(user), maySpeak = (user, topic) => topic === `visitor:${user}` || two(topic).includes(user);
const sync = () => { for (const c of channels) if (c.name === 'valley:room' && c.state === 'joined') for (const f of c.on_.sync) f(); };
function connect(user) {
  const mine = []; return {
    getChannels: () => mine,
    removeChannel: async c => { c.state = 'closed'; channels.delete(c); mine.splice(mine.indexOf(c), 1); if (c.listed) { c.listed = false; sync(); } return 'ok'; },
    channel(name, { config }) {
      const old = mine.find(c => c.name === name); if (old) return old; assert(config.private, 'every room is private');
      const c = { name, topic: `realtime:${name}`, state: 'closed', on_: { say: [], sync: [], row: [] }, listed: false,
        on(type, filter, f) { c.on_[type === 'broadcast' ? 'say' : type === 'presence' ? 'sync' : 'row'].push(f); return c; },
        subscribe(f) { queueMicrotask(() => { if (!mayListen(user, name)) { c.state = 'errored'; return f('CHANNEL_ERROR', new Error('Unauthorized')); } c.state = 'joined'; channels.add(c); f('SUBSCRIBED'); }); return c; },
        async send({ payload }) { if (maySpeak(user, name)) for (const o of channels) if (o !== c && o.name === name) for (const f of o.on_.say) f({ payload: structuredClone(payload) }); return 'ok'; },
        async track() { c.listed = true; c.key = config.presence.key; sync(); }, async untrack() { c.listed = false; sync(); },
        presenceState: () => Object.fromEntries([...channels].filter(o => o.listed).map(o => [o.key, [{}]])) };
      mine.push(c); return c;
    },
  };
}
const everybody = [], wordsOf = v => v.hellos;
function visit(user, where, { muted = new Set() } = {}) {
  const v = { user, muted, hellos: 0, heard: [], left: [], online: 0, client: connect(user) };
  v.rooms = makeRooms({ client: v.client, user, page: where, muted: who => muted.has(who), hear: (key, words) => v.heard.push([key, words]), left: key => v.left.push(key), greet: () => { v.hellos++; v.rooms.say({ kind: 'hello' }); }, count: n => { v.online = n; } });
  v.from = key => v.heard.filter(([k]) => k === key).map(([, w]) => w); v.rooms.start(); everybody.push(v); return v;
}
const home = async () => { for (const v of everybody.splice(0)) await v.rooms.stop(); assert.equal(channels.size, 0, 'nothing is left open'); };

// ── Names of pages and rooms ──
assert.equal(userOf(keyOf(A, page(1))), A); for (const junk of ['', A, `${A}/`, `${A}/xyz`, `x${A}/${page(1)}`, `${A}/${page(1)}\n`, null, 7]) assert.equal(userOf(junk), null);
assert(isToken(token()) && !isToken('12345678x') && !isToken(12345678)); assert.equal(pairRoom(A, B, 'abcdef12'), pairRoom(B, A, 'abcdef12'), 'both find the same room');
assert.equal(believeName('  Asha \n'), 'Asha'); assert.equal(believeName('a'.repeat(99)).length, 40); assert.equal(believeName('\u202eahsA'), 'ahsA', 'no line turned round'); for (const junk of [null, 7, '', ' \u200b ', {}]) assert.equal(believeName(junk), 'Visitor'); assert.equal(believeName('क्‍ष'), 'क्‍ष', 'joiners that letters need stay');

// ── Two meet, whoever came first, and one of them goes ──
{ const a = visit(A, page(1)); await pass(1000); const b = visit(B, page(2)); await pass(1500); assert(a.from(b.rooms.me).length && b.from(a.rooms.me).length, 'each hears the other say hello'); assert.equal(a.online, 2); assert.equal(a.from(a.rooms.me).length, 0);
  await a.rooms.say({ kind: 'state', n: 1 }); assert.equal(b.from(a.rooms.me).at(-1).n, 1); await b.rooms.stop(); await pass(6000); assert.deepEqual(a.left, [b.rooms.me]); assert.equal(a.online, 1);
  const again = visit(B, page(3)); await pass(1500); assert(a.from(again.rooms.me).length, 'and comes back with a new page'); await home(); }

// ── Nobody can speak for somebody else ──
{ const a = visit(A, page(1)), b = visit(B, page(2)), c = visit(C, page(3)); await pass(1500); const before = b.heard.length, forged = { type: 'broadcast', event: 'say', payload: { kind: 'state', page: page(1), from: a.rooms.me, user: A } };
  const into = c.client.getChannels().find(x => x.name === `visitor:${A}`); await into.send(forged); assert.equal(b.heard.length, before, 'the room of another stays silent');
  const own = c.client.getChannels().find(x => x.name === `visitor:${C}`); await own.send(forged); assert.equal(b.from(keyOf(C, page(1))).length, 1, 'and in their own room it is still them who speaks'); assert(!b.from(a.rooms.me).some(w => w.user));
  for (const junk of [null, 'x', 7, [], {}, { page: 7 }, { page: '../../..' }]) await own.send({ payload: junk }); assert.equal(b.from(keyOf(C, page(1))).length, 1); for (let n = 20; n < 40; n++) await own.send({ payload: { page: page(n) } }); const said = wordsOf(b); for (let n = 0; n < 50; n++) { await own.send({ payload: { page: page(1), ask: true } }); await pass(100); } assert(wordsOf(b) - said <= 6, 'asking again and again does not make anybody shout'); assert(new Set(b.heard.map(([k]) => k).filter(k => userOf(k) === C)).size <= PAGES, 'one visitor is not a crowd'); await home(); }

// ── Companions are among themselves ──
{ const a = visit(A, page(1)), b = visit(B, page(2)), c = visit(C, page(3)), shared = token(), got = { a: [], b: [], c: [] }; await pass(1000); let broken = 0;
  const ab = a.rooms.pair(B, shared, { hear: (k, w) => got.a.push([k, w.text]) }), ba = b.rooms.pair(A, shared, { hear: (k, w) => got.b.push([k, w.text]) }), spy = c.client.channel(pairRoom(A, B, shared), { config: { private: true } });
  assert.equal(await ab.say({ text: 'early' }), false, 'nothing goes out before the door is open'); spy.on('broadcast', {}, w => got.c.push(w)).subscribe(now => { if (now === 'CHANNEL_ERROR') broken++; }); await settle(); const heard = c.heard.length;
  assert(await ab.say({ text: 'only for you' })); assert(await ba.say({ text: 'thanks' })); await spy.send({ payload: { page: page(1), text: 'me too' } }); assert.deepEqual(got, { a: [[b.rooms.me, 'thanks']], b: [[a.rooms.me, 'only for you']], c: [] }); assert.equal(broken, 1); assert.equal(c.heard.length, heard);
  ab.close(); ba.close(); c.client.removeChannel(spy); await home(); }

// ── Muted: gone at once, and back when heard again ──
{ const a = visit(A, page(1)), b = visit(B, page(2)); await pass(1500); a.muted.add(B); a.rooms.look(); assert.deepEqual(a.left, [b.rooms.me]); const before = a.heard.length; await b.rooms.say({ kind: 'state' }); await pass(6000); assert.equal(a.heard.length, before); assert.equal(a.online, 2, 'they are still here'); a.muted.clear(); a.rooms.look(); await pass(2500); assert(a.heard.length > before, 'heard again within moments'); await home(); }

// ── A crowd that is listed but says nothing does not keep a real visitor out ──
{ const ghosts = Array.from({ length: LISTEN + 6 }, (_, i) => { const client = connect(person(100 + i)), room = client.channel('valley:room', { config: { private: true, presence: { key: keyOf(person(100 + i), page(1)) } } }); room.subscribe(() => room.track()); return { client, room }; });
  await settle(); const a = visit(A, page(1)); await pass(500); const open = () => a.client.getChannels().filter(c => c.name.startsWith('visitor:')).length; assert(open() <= LISTEN + 1, 'never more rooms than that'); const b = visit(B, page(2)); await pass(40_000); assert(a.from(b.rooms.me).length, 'heard in the end'); assert(open() <= LISTEN + 1);
  await pass(60_000); assert(!a.left.includes(b.rooms.me), 'and kept'); for (const { client, room } of ghosts) await client.removeChannel(room); await home(); }

// ── Two pages of one browser see each other; a page that falls silent is gone ──
{ const a = visit(A, page(1)), other = visit(A, page(2)); await pass(1500); assert(a.from(other.rooms.me).length && other.from(a.rooms.me).length); assert.equal(a.online, 1, 'one visitor all the same'); other.rooms.say = () => {}; const { client } = other; client.getChannels().find(c => c.name === `visitor:${A}`).send = async () => 'ok'; await pass(170_000); assert(a.left.includes(other.rooms.me)); await home(); }

// ── The rules in the database speak of the same rooms ──
const rules = readFileSync(new URL('../supabase/live-room.sql', import.meta.url), 'utf8'); for (const part of ["'valley:room'", "'visitor:' || (select auth.uid())::text", '^pair:[0-9a-f]{8}', 'to authenticated']) assert(rules.includes(part), part); assert(!/to (anon|public)\b/.test(rules));
console.log('rooms ok'); process.exit(0);
