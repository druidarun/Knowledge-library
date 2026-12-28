'use strict';
{
// Where new articles come from. Everything that was downloaded stays on the phone
const FEED = 'https://raw.githubusercontent.com/druidarun/Knowledge-library/main/content/', APP = 2;
// Some networks block that address. Then the same files come by GitHub's other door
const DOOR = 'https://api.github.com/repos/druidarun/Knowledge-library/contents/content/';
const { esc, html, heads, plain, day, READ } = Lib, $ = id => document.getElementById(id), view = $('view');
$('readcss').textContent = READ;
let index = { themes: [], reads: [], updated: '' }, texts = {}, prog = {}, status = '', size = 1;
try { size = +localStorage.getItem('size') || 1; } catch {}

// ---- the store on the phone ----
const open = new Promise((ok, no) => { const r = indexedDB.open('library', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, act) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = act(t.objectStore('kv')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const get = key => run('readonly', s => s.get(key)), put = (key, value) => run('readwrite', s => s.put(value, key));
const everything = async prefix => { const range = IDBKeyRange.bound(prefix, prefix + '\uffff'), [keys, values] = await Promise.all([run('readonly', s => s.getAllKeys(range)), run('readonly', s => s.getAll(range))]); return Object.fromEntries(keys.map((k, i) => [k.slice(prefix.length), values[i]])); };

// ---- what there is ----
const right = x => x && Array.isArray(x.themes) && Array.isArray(x.reads) && x.themes.every(t => t.id && Array.isArray(t.days)) && x.reads.every(r => /^[a-z0-9-]+$/.test(r.id) && r.rev);
const theme = id => index.themes.find(t => t.id === id), p = id => prog[id] || {}, md = r => (texts[r.id]?.md || '').replace(/^---\n[^]*?\n---\n/, '');
const color = t => /^#[0-9a-f]{6}$/i.test(t?.color || '') ? t.color : '#1f4fd8';
// In the dark the color of a theme is lighter, so that links and bars stay clear
const hue = t => matchMedia('(prefers-color-scheme:dark)').matches ? '#' + [1, 3, 5].map(i => Math.round(parseInt(color(t).slice(i, i + 2), 16) * .55 + 255 * .45).toString(16).padStart(2, '0')).join('') : color(t);
const here = () => index.reads.filter(r => texts[r.id]);
const inTheme = id => here().filter(r => r.theme === id).sort((a, b) => a.day - b.day);
const all = () => index.themes.flatMap(t => inTheme(t.id));

// ---- screens ----
const item = r => `<li><a href="#r-${esc(r.id)}"><span class="d">Day ${esc(r.day)}</span><span><b>${esc(r.title)}</b><small>${esc(r.minutes)} min read, added ${esc(day(r.date))}</small></span><small>${p(r.id).star ? 'Starred ' : ''}${p(r.id).done ? 'Read' : ''}</small></a></li>`;
const plan = (t, title, i) => `<li><div><span class="d">Day ${i + 1}</span><span><b>${esc(title)}</b><small>Planned</small></span><span></span></div></li>`;
function home() {
  const shelves = []; for (let i = 0; i < index.themes.length; i += 6) shelves.push(index.themes.slice(i, i + 6));
  const next = all().find(r => !p(r.id).done), stars = all().filter(r => p(r.id).star);
  return shelves.map(row => `<nav class="shelf">${row.map(t => `<a class="spine" style="--c:${color(t)}" href="#t-${esc(t.id)}"><b>${esc(t.title)}</b><span>${inTheme(t.id).length}/${t.days.length}</span></a>`).join('')}</nav>`).join('') +
    (next ? `<a class="next" style="--c:${color(theme(next.theme))}" href="#r-${esc(next.id)}"><small>Next to read, ${esc(next.minutes)} min</small><b>${esc(next.title)}</b><span>${esc(next.summary)}</span></a>` : '') +
    (stars.length ? `<h2>Starred</h2><ul class="list">${stars.map(item).join('')}</ul>` : '') +
    `<p class="say" id="status">${esc(status)}</p>${index.app > APP ? '<p><a class="button" href="https://github.com/druidarun/Knowledge-library/raw/main/apk/Knowledge-Library.apk">Get the new version of the app</a></p>' : ''}<div class="row"><button data-do="sync">Check for new topics</button></div>`;
}
function folder(t) {
  const mine = inTheme(t.id);
  return `<div class="top" style="--c:${color(t)}"><h2>${esc(t.title)}</h2><p>${esc(t.blurb)}</p></div><ul class="list">${t.days.map((title, i) => { const r = mine.find(x => +x.day === i + 1); return r ? item(r) : plan(t, title, i); }).join('')}</ul>`;
}
function reader(r) {
  const t = theme(r.theme), list = all(), after = list[list.indexOf(r) + 1], text = md(r);
  return `<article style="--hue:${hue(t)};--tint:${hue(t)}22"><div class="top" style="--c:${color(t)}"><p><a href="#t-${esc(r.theme)}" style="color:#fff">${esc(t?.title || 'Theme')}</a>, day ${esc(r.day)}</p><h2 style="margin-top:10px">${esc(r.title)}</h2><p>${esc(r.summary)}</p></div>
  <nav class="contents">${heads(text).map(h => `<a href="#" data-jump="${h.id}">${esc(h.text)}</a>`).join('')}</nav>
  <div class="row"><button data-size="-1" aria-label="Smaller text">A−</button><button data-size="1" aria-label="Larger text">A+</button><button data-flag="star" aria-pressed="${!!p(r.id).star}">Star</button></div>
  <div id="body" class="read" style="font-size:${size}em">${html(text)}</div>
  <div class="row"><button data-flag="done" class="${p(r.id).done ? '' : 'main'}" aria-pressed="${!!p(r.id).done}">${p(r.id).done ? 'Read' : 'Mark as read'}</button></div>
  <label for="note">My notes</label><textarea id="note" placeholder="What would you say about this in two minutes?">${esc(p(r.id).note)}</textarea><p class="say" id="saved">Notes stay on this phone.</p>
  ${after ? `<a class="next" style="--c:${color(theme(after.theme))}" href="#r-${esc(after.id)}"><small>Next</small><b>${esc(after.title)}</b></a>` : ''}</article>`;
}
function found(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean), out = [];
  for (const r of all()) {
    const body = plain(md(r)), low = [r.title, r.summary, theme(r.theme)?.title, p(r.id).note, body].join(' ').toLowerCase();
    if (!words.every(w => low.includes(w))) continue;
    const at = Math.max(0, body.toLowerCase().indexOf(words[0])), from = Math.max(0, body.lastIndexOf(' ', Math.max(0, at - 60)));
    // Marks the words before the text is escaped: \u0001 and \u0002 stand for the tags
    let bit = body.slice(from, from + 190).trim();
    for (const w of words) if (w.length > 1) bit = bit.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '\u0001$&\u0002');
    out.push(`<li><a href="#r-${esc(r.id)}"><span class="d">Day ${esc(r.day)}</span><span><b>${esc(r.title)}</b><small>${from ? '… ' : ''}${esc(bit).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>')} …</small></span><span></span></a></li>`);
  }
  for (const t of index.themes) t.days.forEach((title, i) => { if (!inTheme(t.id).some(r => +r.day === i + 1) && words.every(w => (title + ' ' + t.title).toLowerCase().includes(w))) out.push(plan(t, title, i)); });
  return out.length ? `<ul class="list">${out.join('')}</ul>` : '<p class="say">No topic has those words. Try one word, or a shorter one.</p>';
}

const route = () => location.hash.slice(1), current = () => route().startsWith('r-') ? here().find(r => r.id === route().slice(2)) : null;
let shown = ''; const places = {};
// keep: new data came. An open article is then never drawn anew under a person who reads or types
function draw(keep) {
  const text = $('q').value.trim(), h = route(), r = current(), t = h.startsWith('t-') && theme(h.slice(2)), key = text ? 'q' : r ? h : t ? h : 'home';
  $('count').textContent = `${here().length} of ${index.themes.reduce((n, x) => n + x.days.length, 0)} topics here, ${here().filter(x => p(x.id).done).length} read`;
  if (keep && r && !text && key === shown) return;
  if (key !== shown) places[shown] = scrollY;
  view.innerHTML = text ? found(text) : r ? reader(r) : t ? folder(t) : home();
  if (key !== shown && !text) scrollTo(0, places[key] || 0);
  shown = key;
}

// ---- marks and notes ----
const change = async (id, more) => { prog[id] = { ...p(id), ...more }; await put('mine:' + id, prog[id]); };
let wait, pending = null;
const flush = () => { clearTimeout(wait); if (!pending) return; const [id, note] = pending; pending = null; change(id, { note }).then(() => { if ($('saved')) $('saved').textContent = 'Saved on this phone.'; }, () => { if ($('saved')) $('saved').textContent = 'That could not be saved. Is the phone’s storage full?'; }); };
view.addEventListener('input', e => { if (e.target.id !== 'note' || !current()) return; pending = [current().id, e.target.value]; $('saved').textContent = 'Saving'; clearTimeout(wait); wait = setTimeout(flush, 600); });
view.addEventListener('focusout', flush);
view.addEventListener('click', e => {
  const jump = e.target.closest('[data-jump]'); if (jump) { e.preventDefault(); $(jump.dataset.jump)?.scrollIntoView(); return; }
  const b = e.target.closest('button'), r = current(); if (!b) return;
  if (b.dataset.do === 'sync') sync(true);
  if (b.dataset.flag && r) { const f = b.dataset.flag, on = !p(r.id)[f]; change(r.id, { [f]: on }); b.setAttribute('aria-pressed', on); if (f === 'done') { b.textContent = on ? 'Read' : 'Mark as read'; b.className = on ? '' : 'main'; } draw(true); }
  if (b.dataset.size) { size = Math.min(1.6, Math.max(.8, +(size + .1 * b.dataset.size).toFixed(2))); $('body').style.fontSize = size + 'em'; try { localStorage.setItem('size', size); } catch {} }
});
$('q').addEventListener('input', () => draw());
addEventListener('hashchange', () => { flush(); $('q').value = ''; draw(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else sync(); });

// ---- new articles ----
const load = async (url, kind, head) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000); try { const r = await fetch(url, { cache: 'no-store', signal: stop.signal, headers: head || {} }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r[kind](); } finally { clearTimeout(t); } };
let door = false; // true: the first address failed, so the other one is asked at once
const fromFeed = async (path, mark, kind) => {
  if (!door) try { return await load(`${FEED}${path}?v=${encodeURIComponent(mark)}`, kind); } catch { door = true; }
  try { return await load(`${DOOR}${path}?ref=main`, kind, { Accept: 'application/vnd.github.raw+json' }); } catch (e) { door = false; throw e; }
};
const tell = text => { status = text; if ($('status')) $('status').textContent = text; };
let last = 0, busy = false;
async function sync(asked) {
  if (busy || (!asked && Date.now() - last < 15 * 6e4)) return;
  busy = true; tell('Looking for new topics');
  try {
    const fresh = await fromFeed('index.json', Date.now(), 'json');
    if (!right(fresh)) throw new Error('form');
    let came = 0, missed = 0;
    for (const r of fresh.reads) {
      if (texts[r.id]?.rev === r.rev) continue;
      try { const text = await fromFeed(`reads/${r.id}.md`, r.rev, 'text'); texts[r.id] = { rev: r.rev, md: text }; await put('text:' + r.id, texts[r.id]); came++; tell(`Downloading: ${came} new`); } catch { missed++; }
    }
    index = fresh; await put('index', fresh); last = Date.now();
    const now = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    tell(missed ? `${missed} new ${missed === 1 ? 'topic' : 'topics'} could not be downloaded yet. Try again with a better connection.` : came ? `${came} new ${came === 1 ? 'topic' : 'topics'} downloaded at ${now}.` : `Up to date at ${now}.`);
  } catch { tell('No connection to the library. Everything on this phone still opens.'); }
  busy = false; draw(true);
}

(async () => {
  // The articles that came inside the app, then those that were downloaded: the newer list counts
  const inside = await load('../index.json', 'json').catch(() => null);
  let kept = null, saved = {};
  try { [kept, saved, prog] = await Promise.all([get('index'), everything('text:'), everything('mine:')]); } catch { status = 'This phone could not open its saved topics.'; }
  if (right(inside)) { index = inside; for (const r of inside.reads) if (saved[r.id]?.rev !== r.rev) { const text = await load(`../reads/${r.id}.md`, 'text').catch(() => ''); if (text) texts[r.id] = { rev: r.rev, md: text }; } }
  if (right(kept) && kept.updated >= index.updated) index = kept;
  texts = { ...texts, ...saved };
  draw(); sync();
})();
}
