// What the app knows and keeps: articles, places, highlights, notes and settings. Everything stays on the phone
export const APP = 4, VERSION = '3.1';
const FEED = 'https://raw.githubusercontent.com/druidarun/Knowledge-library/main/content/';
// Some networks block that address. Then the same files come by GitHub's other door
const DOOR = 'https://api.github.com/repos/druidarun/Knowledge-library/contents/content/';

export const S = {
  index: { themes: [], reads: [], updated: '' }, texts: {}, mine: {}, marks: {}, days: {}, status: '', busy: false, last: 0,
  // night: the phone itself is in dark mode. theme: the page by day; dusk: the page when "auto" follows the phone
  night: false,
  set: { theme: 'warm', auto: false, dusk: 'dark', font: 'gelasio', size: 19, lead: 1.62, margin: 24, justify: false, mode: 'scroll', awake: true, bright: -1, rate: 1, recent: [] },
};
// The phone's own side (MainActivity). In a browser there is none
export const phone = (name, ...a) => { try { return globalThis.Phone?.[name]?.(...a); } catch { return undefined; } };
export const onPhone = !!globalThis.Phone;

// ---- the store ----
const open = new Promise((ok, no) => { const r = indexedDB.open('library', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, act) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = act(t.objectStore('kv')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const get = key => run('readonly', s => s.get(key));
export const put = (key, value) => run('readwrite', s => s.put(value, key)).catch(() => globalThis.dispatchEvent(new Event('storefull')));
const everything = async prefix => { const range = IDBKeyRange.bound(prefix, prefix + '\uffff'), [keys, values] = await Promise.all([run('readonly', s => s.getAllKeys(range)), run('readonly', s => s.getAll(range))]); return Object.fromEntries(keys.map((k, i) => [k.slice(prefix.length), values[i]])); };

// ---- questions about it ----
const right = x => x && Array.isArray(x.themes) && Array.isArray(x.reads) && x.themes.every(t => t.id && Array.isArray(t.days)) && x.reads.every(r => /^[a-z0-9-]+$/.test(r.id) && r.rev);
export const theme = id => S.index.themes.find(t => t.id === id);
export const shelf = name => S.index.themes.filter(t => (t.shelf || '') === name);
export const mine = id => S.mine[id] || {};
export const md = r => (S.texts[r.id]?.md || '').replace(/^---\n[^]*?\n---\n/, '');
export const color = t => /^#[0-9a-f]{6}$/i.test(t?.color || '') ? t.color : '#1f4fd8';
const here = () => S.index.reads.filter(r => S.texts[r.id]);
export const read = id => here().find(r => r.id === id);
export const inTheme = id => here().filter(r => r.theme === id).sort((a, b) => a.day - b.day);
export const all = () => S.index.themes.flatMap(t => inTheme(t.id));
export const part = r => mine(r.id).done ? 1 : mine(r.id).pos?.p || 0;
export const state = r => mine(r.id).done ? 'done' : part(r) > .015 ? 'open' : 'new';
export const left = r => Math.max(1, Math.round(r.minutes * (1 - (mine(r.id).pos?.p || 0))));
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysBack = n => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
// Days in a row with a minute of reading or more, up to today, or to yesterday if today has none yet
export function streak() { let n = 0, i = (S.days[today()] || 0) >= 60 ? 0 : 1; while ((S.days[today(daysBack(i))] || 0) >= 60) { n++; i++; } return n; }

// ---- changes ----
export const change = (id, more) => { S.mine[id] = { ...mine(id), ...more }; return put('mine:' + id, S.mine[id]); };
export const setting = more => { Object.assign(S.set, more); return put('set', { ...S.set }); };
export const saveMarks = id => put('marks:' + id, S.marks[id]);
export function count(secs) { const d = today(); S.days[d] = (S.days[d] || 0) + secs; return put('days', { ...S.days }); }

// ---- new articles ----
const load = async (url, kind, head) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000); try { const r = await fetch(url, { cache: 'no-store', signal: stop.signal, headers: head || {} }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r[kind](); } finally { clearTimeout(t); } };
let door = false; // true: the first address failed, so the other one is asked at once
const fromFeed = async (path, mark, kind) => {
  if (!door) try { return await load(`${FEED}${path}?v=${encodeURIComponent(mark)}`, kind); } catch { door = true; }
  try { return await load(`${DOOR}${path}?ref=main`, kind, { Accept: 'application/vnd.github.raw+json' }); } catch (e) { door = false; throw e; }
};
export async function sync(asked, tell) {
  if (S.busy || (!asked && Date.now() - S.last < 15 * 6e4)) return 0;
  const say = text => { S.status = text; tell(); }; let came = 0, missed = 0;
  S.busy = true; say('Looking for new articles');
  try {
    const fresh = await fromFeed('index.json', Date.now(), 'json');
    if (!right(fresh)) throw new Error('form');
    for (const r of fresh.reads) {
      if (S.texts[r.id]?.rev === r.rev) continue;
      try { const text = await fromFeed(`reads/${r.id}.md`, r.rev, 'text'); S.texts[r.id] = { rev: r.rev, md: text }; await put('text:' + r.id, S.texts[r.id]); came++; say(`Downloading, ${came} so far`); } catch { missed++; }
    }
    S.index = fresh; await put('index', fresh); S.last = Date.now();
    const now = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    S.busy = false;
    say(missed ? `${missed} ${missed === 1 ? 'article' : 'articles'} could not be downloaded yet` : came ? `${came} new ${came === 1 ? 'article' : 'articles'} at ${now}` : `Up to date at ${now}`);
  } catch { S.busy = false; say('No connection. Everything on this phone still opens.'); }
  return came;
}

// The articles that came inside the app, then those that were downloaded: the newer list counts
export async function start() {
  const inside = await load('../index.json', 'json').catch(() => null);
  let kept = null, saved = {}, set = null;
  try { [kept, set, S.days, saved, S.mine, S.marks] = await Promise.all([get('index'), get('set'), get('days').then(x => x || {}), everything('text:'), everything('mine:'), everything('marks:')]); } catch { S.status = 'This phone could not open what it had saved.'; }
  if (set) Object.assign(S.set, set);
  S.night = !!phone('night');
  if (right(inside)) { S.index = inside; for (const r of inside.reads) if (saved[r.id]?.rev !== r.rev) { const text = await load(`../reads/${r.id}.md`, 'text').catch(() => ''); if (text) S.texts[r.id] = { rev: r.rev, md: text }; } }
  if (right(kept) && kept.updated >= S.index.updated) S.index = kept;
  S.texts = { ...S.texts, ...saved };
}
