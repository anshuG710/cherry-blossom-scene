// The rooms visitors meet in, and who may speak in which of them. The database keeps these rules (supabase/live-room.sql), not this
// page, because a page can be rewritten by whoever has it open:
//
//   valley:room                     who is here, and new chat messages. Nobody can speak in it.
//   visitor:<user>                  only that visitor can speak in it, every visitor can listen.
//   pair:<user>:<user>:<token>      two who share a bench. Nobody else can speak or listen.
//
// So who said something is known from the room it was said in, never from what the message claims.
const USER = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}', KEY = new RegExp(`^(${USER})/([0-9a-f]{8})$`), SHORT = /^[0-9a-f]{8}$/;
/** Visitors listened to at once, and open pages believed of one visitor. */
export const LISTEN = 24, PAGES = 2;
/** Milliseconds: between two looks round, before silence counts as gone, for somebody to say a first word, for a page to be listed, for somebody who reloads, between two signs of life, and between two greetings. */
const LOOK = 5000, SILENT = 150_000, PATIENCE = 10_000, LISTED = 5000, GRACE = 8000, ALIVE = 25_000, BREATH = 1000;

/** Eight hexadecimal characters: names one open page, or one shared bench. */
export const token = () => crypto.randomUUID().slice(0, 8);
export const isToken = v => typeof v === 'string' && SHORT.test(v);
/** One open page of one visitor, and back to the visitor; null for anything else. */
export const keyOf = (user, page) => `${user}/${page}`;
export const userOf = key => KEY.exec(key)?.[1] ?? null;
export const pairRoom = (a, b, shared) => `pair:${[a, b].sort().join(':')}:${shared}`;

/**
 * `hear(key, words)` something a visitor said in their own room, `left(key)` they are gone, `greet()` somebody may not know us yet,
 * `count(n)` visitors online, `written(row)` and `unwritten(id)` chat messages, `status(name, error)` of the room itself.
 */
export function makeRooms({ client, user, page = token(), muted = () => false, hear, left, greet, count = () => {}, written = () => {}, unwritten = () => {}, status = () => {}, clock = Date.now }) {
  const me = keyOf(user, page), voices = new Map(), passed = new Map(); let room = null, mine = null, looking = null, greeting = null, spoke = 0, greeted = 0, asking = false;
  const open = (topic, config = {}) => client.channel(topic, { config: { private: true, ...config } });
  const close = channel => Promise.resolve(client.removeChannel(channel)).catch(() => {});
  // The library hands out a room that is still being left once more, with its old listeners.
  const leaving = topic => client.getChannels().some(c => c.topic === `realtime:${topic}`);
  const speak = async (channel, words) => { if (channel?.state !== 'joined') return false; try { return await channel.send({ type: 'broadcast', event: 'say', payload: { ...words, page } }) === 'ok'; } catch { return false; } };
  /** Says hello soon, and never more than once a second however many ask. */
  function welcome() { greeting ??= setTimeout(() => { greeting = null; greeted = clock(); greet(); }, Math.max(250, greeted + BREATH - clock())); }

  /** Who is listed as being here: user → their pages. A list anybody can add to, so it only says whom to listen for. */
  function listed() {
    const there = new Map(); for (const key of Object.keys(room?.presenceState() ?? {})) { const [, who, where] = KEY.exec(key) ?? []; if (!who || key === me) continue; if (!there.has(who)) there.set(who, new Set()); there.get(who).add(where); }
    return there;
  }
  function heard(who, voice, words) {
    if (!words || typeof words !== 'object' || !isToken(words.page)) return; const key = keyOf(who, words.page), now = clock(); if (key === me || muted(who)) return;
    const seen = voice.pages.get(words.page); if (seen) seen.last = now; else { if (voice.pages.size >= PAGES) return; voice.pages.set(words.page, { first: now, last: now, listed: !!listed().get(who)?.has(words.page) }); welcome(); }
    if (words.ask === true) welcome(); hear(key, words);
  }
  function listenTo(who, channel = null) {
    if (!channel && leaving(`visitor:${who}`)) return; const voice = { channel: channel ?? open(`visitor:${who}`), pages: new Map(), since: clock(), gone: 0 }; voices.set(who, voice);
    voice.channel.on('broadcast', { event: 'say' }, ({ payload }) => { if (voices.get(who) === voice) heard(who, voice, payload); }).subscribe(now => { if (now === 'SUBSCRIBED') { asking = true; welcome(); } });
  }
  function drop(who, voice) { for (const p of voice.pages.keys()) left(keyOf(who, p)); voice.pages.clear(); voices.delete(who); close(voice.channel); }

  /** Lets go of those who left, and listens to those who came. */
  function look() {
    if (!room) return; const there = listed(), now = clock(); count(new Set([user, ...there.keys()]).size);
    const others = [...there.keys()].filter(who => who !== user && !muted(who)), full = others.length > LISTEN;
    for (const [who, voice] of voices) {
      const pages = there.get(who); for (const [p, seen] of voice.pages) if (pages?.has(p) && !muted(who) && now - seen.last <= SILENT) seen.listed = true; else if (muted(who) || seen.listed || now - seen.first > LISTED) { voice.pages.delete(p); left(keyOf(who, p)); }
      if (who === user) continue; voice.gone = pages ? 0 : voice.gone || now;
      // Somebody who is listed but never says a word makes room when others are waiting.
      const mute = full && !voice.pages.size && now - voice.since > PATIENCE; if (mute) passed.set(who, now);
      if (muted(who) || mute || voice.gone && now - voice.gone > GRACE) drop(who, voice);
    }
    for (const who of passed.keys()) if (!there.has(who)) passed.delete(who);
    for (const who of others.filter(who => !voices.has(who)).sort((a, b) => (passed.get(a) ?? 0) - (passed.get(b) ?? 0))) { if (voices.size > LISTEN) break; listenTo(who); }   // one of the voices is our own
    if (now - spoke > ALIVE) welcome();
  }

  return {
    me, user, look,
    get open() { return room?.state === 'joined'; },
    start() {
      if (room) return; mine = open(`visitor:${user}`, { broadcast: { self: false } }); listenTo(user, mine);                // our other pages speak here too
      room = open('valley:room', { presence: { key: me } });
      room.on('presence', { event: 'sync' }, look)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, change => written(change.new))
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages' }, change => unwritten(change.old.id))
        .subscribe((now, error) => { if (!room) return; if (now === 'SUBSCRIBED') room.track({ here: true }).catch(() => {}); status(now, error); look(); });
      looking = setInterval(look, LOOK);
    },
    /** To everybody, in our own room. False if it did not go out. Whoever has just begun to listen to somebody asks to be told who they are. */
    async say(words) { spoke = clock(); const ask = asking; asking = false; const out = await speak(mine, ask ? { ...words, ask } : words); asking ||= ask && !out; return out; },
    /** A room for two. `hear(key, words)` what the other one says in it, `broken()` if it cannot be entered. */
    pair(other, shared, { hear: listen, broken = () => {} }) {
      const channel = open(pairRoom(user, other, shared), { broadcast: { self: false } });
      channel.on('broadcast', { event: 'say' }, ({ payload }) => { if (payload && typeof payload === 'object' && isToken(payload.page)) listen(keyOf(other, payload.page), payload); }).subscribe(now => { if (now === 'CHANNEL_ERROR' || now === 'TIMED_OUT') broken(); });
      return { say: words => speak(channel, words), close: () => close(channel) };
    },
    async stop() {
      if (!room) return; clearInterval(looking); clearTimeout(greeting); greeting = null; const all = [room, ...[...voices.values()].map(v => v.channel)], own = room; room = mine = null; voices.clear(); passed.clear();
      if (own.state === 'joined') own.untrack().catch(() => {}); await Promise.all(all.map(close));
    },
  };
}
