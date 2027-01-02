// Visitors one does not want to hear. Kept in this browser only; nobody is told.
const KEY = 'safe-place-muted', MOST = 200, USER = /^[0-9a-f-]{36}$/;
const store = globalThis.localStorage, kept = new Set((() => { try { const list = JSON.parse(store.getItem(KEY)); return Array.isArray(list) ? list.filter(u => USER.test(u)).slice(-MOST) : []; } catch { return []; } })());
const changed = () => { try { store.setItem(KEY, JSON.stringify([...kept].slice(-MOST))); } catch { /* private window: until the page closes */ } globalThis.dispatchEvent?.(new Event('anshu:muted')); };

export const isMuted = user => kept.has(user), howManyMuted = () => kept.size;
export function mute(user) { if (!USER.test(user ?? '') || kept.has(user)) return; kept.add(user); changed(); }
export function unmuteAll() { if (!kept.size) return; kept.clear(); changed(); }
