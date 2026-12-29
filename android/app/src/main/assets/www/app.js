// The screens around the reading page: Home, Library, a volume, Search, Saved and Settings
import { S, APP, VERSION, phone, onPhone, theme, shelf, mine, md, read, inTheme, all, part, state, left, today, daysBack, streak, setting, sync, start, saveMarks } from './data.js';
import { icon, sheet, closeSheet, toast, applyLook, hue, tone, lookSheet, hooks } from './ui.js';
import * as Reader from './reader.js';
const { esc, day, plain } = Lib, $ = id => document.getElementById(id), view = $('view');
const flat = {}; // the words of each article, for the search
const text = r => { const k = r.id + S.texts[r.id].rev; return flat[k] ||= plain(md(r).replace(/^## Sources[^]*/m, '')); };

// ---- small parts ----
const picture = r => `<span class="pic" style="${tone(theme(r.theme))}">${Lib.art(md(r))}</span>`;
const line = p => `<span class="track"><i style="width:${Math.round(p * 100)}%"></i></span>`;
const meta = r => { const s = state(r); return s === 'done' ? `<span class="fin">${icon('done')}Finished</span>` : s === 'open' ? `${left(r)} min left` : `${esc(r.minutes)} min read`; };
const row = (r, plain) => `<a class="row" href="#r-${esc(r.id)}">${picture(r)}<span class="what">${plain === true ? '' : `<small>${esc(theme(r.theme)?.title || '')}</small>`}<b>${esc(r.title)}</b><span class="meta">${meta(r)}</span>${state(r) === 'open' ? line(part(r)) : ''}</span></a>`;
const head = (title, more = '') => `<header class="top"><h1>${title}</h1>${more}</header>`;
const gear = `<a class="round" href="#settings" aria-label="Settings">${icon('gear')}</a>`;
const empty = (name, title, words, more = '') => `<div class="empty">${icon(name)}<h2>${title}</h2><p>${words}</p>${more}</div>`;
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// The pattern of a volume, on its own page
const P = [
  '<circle cx="95" cy="38" r="16"/><circle cx="95" cy="38" r="30"/><circle cx="95" cy="38" r="44"/><circle cx="95" cy="38" r="58"/><circle cx="95" cy="38" r="72"/>',
  '<path d="M20 84V46a20 20 0 0 1 40 0v38M12 84V46a28 28 0 0 1 56 0v38M4 84V46a36 36 0 0 1 72 0v38M100 84V46a20 20 0 0 1 40 0M92 84V46a28 28 0 0 1 56 0M84 84V46a36 36 0 0 1 72 0"/>',
  '<path d="M60 84L-10 10M60 84L10-5M60 84L36-10M60 84V-10M60 84L84-10M60 84L110-5M60 84L130 10M60 84L130 36M60 84L-10 36M60 84L130 60M60 84L-10 60"/>',
  '<path d="M44 20h32v32H44zM52 28h16v16H52zM50 20V-5M60 20V-5M70 20V-5M50 52v40M60 52v40M70 52v40M44 26H-5M44 36H-5M44 46H-5M76 26h50M76 36h50M76 46h50"/>',
  '<path d="M-5 20C30 20 30 60 60 60S90 20 125 20M-5 32C30 32 30 72 60 72S90 32 125 32M-5 60C30 60 30 20 60 20s30 40 65 40M-5 72C30 72 30 32 60 32s30 40 65 40"/>',
  '<path d="M8 84V24M18 84V24M28 84V24M50 84V24M60 84V24M70 84V24M92 84V24M102 84V24M112 84V24M2 24h32M44 24h32M86 24h32M-5 14h130M-5 6h130"/>',
];
const pattern = t => { const n = S.index.themes.indexOf(t); return `<svg viewBox="0 0 120 84" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${P[(n < 0 ? 0 : n) % P.length]}</svg>`; };
const doneIn = t => inTheme(t.id).filter(r => state(r) === 'done').length;
// Books stand on shelves with their backs to the front, as many on a shelf as the screen takes
const spine = (t, i) => { const here = inTheme(t.id).length, d = doneIn(t), n = t.days.length; return `<a class="spine" href="#t-${esc(t.id)}" style="${tone(t)};--h:${[95, 88, 100, 91, 97, 86][i % 6]}%" aria-label="${esc(t.title)}, ${here} of ${n} articles here, ${d} finished"><b><i>${esc(t.title.replace(/^Jammu and Kashmir: /, 'J&K: '))}</i></b><span>${d === n ? icon('check') : here ? `${here}/${n}` : ''}</span></a>`; };
const shelves = list => { const n = innerWidth >= 600 ? 10 : list.length < 6 ? 5 : 6, out = []; for (let i = 0; i < list.length; i += n) out.push(`<div class="shelf" style="--n:${n}">${list.slice(i, i + n).map(spine).join('')}</div>`); return out.join(''); };

// ---- screens ----
let filter = 'all', kept = 'marks', query = '';
const screens = {
  home() {
    const list = all(), going = list.filter(r => state(r) === 'open').sort((a, b) => (mine(b.id).at || 0) - (mine(a.id).at || 0)), fresh = list.filter(r => state(r) === 'new'), newest = fresh.filter(r => theme(r.theme)?.shelf !== 'personal' || r === inTheme(r.theme).find(x => state(x) === 'new')).sort((a, b) => b.date.localeCompare(a.date) || b.day - a.day);
    const main = going[0] || fresh[0], rest = [...going.slice(1, 3), ...newest].filter(r => r !== main).slice(0, 4);
    const week = Array.from({ length: 7 }, (_, i) => daysBack(6 - i)), mins = week.map(d => Math.round((S.days[today(d)] || 0) / 60)), high = Math.max(10, ...mins), sum = mins.reduce((a, b) => a + b, 0), run = streak();
    return `${head('Knowledge Library', gear)}
    ${S.index.app > APP ? `<a class="news" href="https://github.com/druidarun/Knowledge-library/raw/main/apk/Knowledge-Library.apk"><b>A new version of the app is ready</b><span>Download it, then tap Update. Everything you saved stays.</span></a>` : ''}
    ${main ? `<a class="hero" href="#r-${esc(main.id)}">${picture(main)}<span class="in"><small>${going[0] ? 'Continue reading' : 'Read next'}</small><b>${esc(main.title)}</b><span class="sum">${esc(main.summary)}</span>${going[0] ? line(part(main)) : ''}<span class="meta"><span>${esc(theme(main.theme)?.title || '')}</span><span>${meta(main)}</span></span></span></a>` : list.length ? empty('done', 'You have read everything', 'The next article comes at 4 in the morning or 4 in the afternoon.') : empty('library', 'No articles yet', 'Connect to the internet once, and they will be kept on this phone.')}
    ${rest.length ? `<section><h2>${going.length > 1 ? 'Also waiting' : 'New for you'}</h2>${rest.map(r => row(r)).join('')}</section>` : ''}
    <section><h2>Volumes</h2>${shelves(shelf(''))}</section>
    ${shelf('personal').length ? `<section><h2>Personal</h2>${shelves(shelf('personal'))}</section>` : ''}
    ${sum ? `<section><h2>This week</h2><div class="week"><div class="days" role="img" aria-label="${sum} minutes of reading in 7 days">${week.map((d, i) => `<span${i === 6 ? ' class="on"' : ''}><i style="height:${mins[i] ? Math.max(6, mins[i] / high * 100) : 0}%"></i><em>${d.toLocaleDateString('en-IN', { weekday: 'narrow' })}</em></span>`).join('')}</div>
    <p><b>${sum}</b> ${sum === 1 ? 'minute' : 'minutes'} read</p><p><b>${run}</b> ${run === 1 ? 'day' : 'days'} in a row</p></div></section>` : ''}
    <p class="status"><span id="status">${esc(S.status)}</span><button data-go="sync">Check now</button></p>`;
  },
  library() {
    const kinds = [['all', 'All'], ['new', 'Unread'], ['open', 'Reading'], ['done', 'Finished']], list = all().filter(r => state(r) === filter);
    return `${head('Library')}<div class="chips" role="group" aria-label="Show">${kinds.map(([k, n]) => `<button data-filter="${k}" aria-pressed="${k === filter}">${n}${k === 'all' ? '' : ` <small>${all().filter(r => state(r) === k).length}</small>`}</button>`).join('')}</div>
    ${filter === 'all' ? `${shelves(shelf(''))}${shelf('personal').length ? `<section><h2>Personal</h2>${shelves(shelf('personal'))}</section>` : ''}<p class="hint">The number on a book is how many of its articles are here.</p>` : list.length ? list.map(r => row(r)).join('') : { new: empty('done', 'Nothing unread', 'New articles come at 4 in the morning and 4 in the afternoon.'), open: empty('library', 'Nothing in progress', 'An article you have started waits for you here.'), done: empty('check', 'Nothing finished yet', 'When you reach the end of an article, it is kept here.') }[filter]}`;
  },
  personal() {
    const list = shelf('personal'), here = list.flatMap(t => inTheme(t.id));
    return `${head('Personal')}${list.length ? `<p class="lead">Written at your request, apart from the daily articles. ${plural(here.length, 'article')} here, ${here.filter(r => state(r) === 'done').length} finished.</p>${shelves(list)}
    ${list.map(t => `<section><h2><a href="#t-${esc(t.id)}">${esc(t.title)}</a></h2>${inTheme(t.id).map(r => row(r, true)).join('') || '<p class="hint">Not written yet</p>'}</section>`).join('')}` : empty('personal', 'Nothing here yet', 'Articles that are written for you alone will stand on this shelf.')}`;
  },
  volume(id) {
    const t = theme(id); if (!t) return screens.library(); const here = inTheme(id), next = here.find(r => state(r) === 'open') || here.find(r => state(r) === 'new'), mins = here.reduce((n, r) => n + r.minutes, 0);
    return `<div style="${tone(t)}"><div class="vol">${pattern(t)}<button class="round" data-go="back" aria-label="Back">${icon('back')}</button><h1>${esc(t.title)}</h1><p>${esc(t.blurb)}</p><p class="nums">${here.length} of ${t.days.length} here${mins ? `, ${mins} min` : ''}${doneIn(t) ? `, ${doneIn(t)} finished` : ''}</p></div>
    ${next ? `<a class="wide strong" href="#r-${esc(next.id)}">${state(next) === 'open' ? 'Continue' : doneIn(t) ? 'Read the next one' : 'Start reading'}</a>` : ''}
    <ol class="chapters">${t.days.map((title, i) => { const r = here.find(x => x.day === i + 1); return `<li>${r ? `<a class="row" href="#r-${esc(r.id)}"><span class="no">${i + 1}</span><span class="what"><b>${esc(r.title)}</b><span class="meta">${meta(r)}</span>${state(r) === 'open' ? line(part(r)) : ''}</span>${picture(r)}</a>` : `<div class="row soon"><span class="no">${i + 1}</span><span class="what"><b>${esc(title)}</b><span class="meta">Not written yet</span></span></div>`}</li>`; }).join('')}</ol></div>`;
  },
  search() {
    return `<div class="top seek"><label class="field">${icon('search')}<input id="q" type="search" placeholder="Search every article" aria-label="Search every article" value="${esc(query)}" autocomplete="off" enterkeyhint="search"></label></div><div id="found">${found()}</div>`;
  },
  saved() {
    const list = all(), marks = list.flatMap(r => (S.marks[r.id] || []).map(h => ({ r, h }))), books = list.flatMap(r => (mine(r.id).books || []).map((b, n) => ({ r, b, n }))), notes = list.filter(r => mine(r.id).note), favs = list.filter(r => mine(r.id).star);
    const kinds = [['marks', 'Highlights', marks], ['books', 'Bookmarks', books], ['notes', 'Notes', notes], ['favs', 'Favourites', favs]], group = (r, inside) => `<section class="set"><h2 style="${tone(theme(r.theme))}">${esc(r.title)}</h2>${inside}</section>`, by = (rows, one) => list.filter(r => rows.some(x => x.r === r)).map(r => group(r, rows.filter(x => x.r === r).map(one).join(''))).join('');
    return `${head('Saved', marks.length + notes.length ? `<button class="round" data-go="share" aria-label="Share all highlights and notes">${icon('share')}</button>` : '')}<div class="chips" role="group" aria-label="Show">${kinds.map(([k, n, l]) => `<button data-shelf="${k}" aria-pressed="${k === kept}">${n} <small>${l.length}</small></button>`).join('')}</div>
    ${kept === 'marks' ? marks.length ? by(marks, ({ r, h }) => `<a class="q ${h.color}" href="#r-${esc(r.id)}" data-at="${h.a},${h.b - h.a}">${esc(h.text)}${h.note ? `<span>${esc(h.note)}</span>` : ''}</a>`) : empty('pen', 'No highlights yet', 'While you read, press and hold a word, then choose a colour.') : ''}
    ${kept === 'books' ? books.length ? by(books, ({ r, b, n }) => `<a class="book" href="#r-${esc(r.id)}" data-book="${n}">${icon('bookmarked')}<span>${esc(b.text)}<small>${Math.round((b.p || 0) * 100)}%</small></span></a>`) : empty('bookmark', 'No bookmarks yet', 'Tap the ribbon at the top of an article to keep your place.') : ''}
    ${kept === 'notes' ? notes.length ? notes.map(r => group(r, `<a class="q" href="#r-${esc(r.id)}">${esc(mine(r.id).note)}</a>`)).join('') : empty('note', 'No notes yet', 'At the end of an article you can write what you would say about it.') : ''}
    ${kept === 'favs' ? favs.length ? favs.map(r => row(r)).join('') : empty('heart', 'No favourites yet', 'Open the contents of an article, and add it to your favourites.') : ''}`;
  },
  settings() {
    const s = S.set, sw = (k, t, sub) => `<label class="switch"><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" data-on="${k}"${s[k] ? ' checked' : ''}><i></i></label>`;
    return `<header class="top"><button class="round" data-go="back" aria-label="Back">${icon('back')}</button><h1>Settings</h1></header>
    <section><h2>Reading</h2><button class="line" data-go="look"><span>Page, font and text size<small>Warm white, sepia, dark, and more</small></span>${icon('next')}</button>${onPhone ? sw('awake', 'Keep the screen on while I read') : ''}</section>
    <section><h2>Articles</h2><div class="line"><span>${plural(all().length, 'article')} on this phone<small id="status">${esc(S.status || 'They open without internet')}</small></span><button class="small" data-go="sync">Check now</button></div><p class="hint">A new one comes at about 4 in the morning and 4 in the afternoon. It downloads when you open the app.</p></section>
    <section><h2>My highlights and notes</h2><button class="line" data-go="share"><span>Share them as text<small>To keep a copy, or to send to yourself</small></span>${icon('share')}</button></section>
    <section><h2>About</h2><div class="line"><span>Knowledge Library<small>Version ${VERSION}</small></span></div></section>`;
  },
};
function found() {
  const q = query.trim(), low = q.toLowerCase(), list = all();
  if (q.length < 2) return `${S.set.recent?.length ? `<section><h2>Recent searches</h2><div class="chips wrap">${S.set.recent.map(x => `<button data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div></section>` : ''}<section><h2>Volumes</h2>${S.index.themes.map(t => `<a class="line" href="#t-${esc(t.id)}" style="${tone(t)}"><i class="dot"></i><span>${esc(t.title)}</span>${icon('next')}</a>`).join('')}</section>`;
  const hits = list.map(r => { const x = text(r), l = x.toLowerCase(), at = l.indexOf(low), n = at < 0 ? 0 : l.split(low).length - 1, inTitle = r.title.toLowerCase().includes(low); return { r, x, at, n, score: (inTitle ? 1000 : 0) + n }; }).filter(h => h.score).sort((a, b) => b.score - a.score);
  const planned = S.index.themes.flatMap(t => t.days.map((d, i) => ({ t, d, i }))).filter(x => x.d.toLowerCase().includes(low) && !inTheme(x.t.id).some(r => r.day === x.i + 1));
  const bold = s => { const i = s.toLowerCase().indexOf(low); return i < 0 ? esc(s) : esc(s.slice(0, i)) + `<mark>${esc(s.slice(i, i + q.length))}</mark>` + esc(s.slice(i + q.length)); };
  const cut = h => { if (h.at < 0) return esc(h.r.summary); let a = Math.max(0, h.at - 60), b = Math.min(h.x.length, h.at + q.length + 110); if (a) a = h.x.indexOf(' ', a) + 1; b = b < h.x.length ? h.x.lastIndexOf(' ', b) : b; return (a ? '… ' : '') + bold(h.x.slice(a, Math.max(b, h.at + q.length))) + ' …'; };
  if (!hits.length && !planned.length) return empty('search', 'Nothing found', `No article has “${esc(q)}”. Try one word, or a shorter one.`);
  return hits.map(h => `<a class="hit" href="#r-${esc(h.r.id)}" data-find="${h.at < 0 ? '' : esc(q)}" style="${tone(theme(h.r.theme))}"><b>${bold(h.r.title)}</b><p>${cut(h)}</p><small>${esc(theme(h.r.theme)?.title || '')}</small></a>`).join('') + (planned.length ? `<section><h2>Still to come</h2>${planned.map(x => `<a class="line" href="#t-${esc(x.t.id)}"><span>${bold(x.d)}<small>${esc(x.t.title)}</small></span></a>`).join('')}</section>` : '');
}

// ---- moving between the screens. The way back is a list: Home, then what was opened after it ----
const TABS = ['home', 'library', 'personal', 'search', 'saved'];
let way = ['home'], places = {}, shown = '', target;
const here = () => way.at(-1);
const name = h => /^(r-[a-z0-9-]+|t-[a-z0-9-]+|home|library|personal|search|saved|settings)$/.test(h) ? h : 'home';
function show() {
  const h = here(), reading = h.startsWith('r-') && read(h.slice(2)), under = reading ? way.at(-2) || 'home' : h.startsWith('r-') ? 'home' : h;
  if (shown && !Reader.isOpen()) places[shown] = scrollY;
  if (reading) { const go = target; target = undefined; Reader.openArticle(reading, go); if (go?.find) Reader.findFor(go.find); return; }
  if (Reader.isOpen()) Reader.leave();
  view.innerHTML = under.startsWith('t-') ? screens.volume(under.slice(2)) : screens[under](); shown = under;
  const tab = under.startsWith('t-') ? theme(under.slice(2))?.shelf === 'personal' ? 'personal' : 'library' : under === 'settings' ? 'home' : under; $('tabs').querySelectorAll('a').forEach(a => { if (a.hash === '#' + tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  fit(); scrollTo(0, places[under] || 0);
}
// A long title gets smaller letters until it fits the back of its book
const fit = () => view.querySelectorAll('.spine b').forEach(b => { const i = b.firstChild; let z = 20; do i.style.fontSize = z + 'px'; while ((i.offsetWidth > b.clientWidth - 8 || i.offsetHeight > b.clientHeight - 4) && --z > 11); });
document.fonts?.load('700 20px Gelasio').then(fit, () => {});
const again = () => { if (!Reader.isOpen() && shown && !(shown === 'search' && document.activeElement?.id === 'q')) { places[shown] = scrollY; show(); } };
let mine_ = false; // true: this change of the address is our own step back
addEventListener('hashchange', () => {
  const h = name(location.hash.slice(1)); if (mine_) { mine_ = false; return; } if (h === here()) return;
  if (TABS.includes(h)) { if (way.at(-1) !== h) places[h] = 0; way = h === 'home' ? ['home'] : ['home', h]; } else if (h.startsWith('r-') && here().startsWith('r-')) way[way.length - 1] = h; else { places[h] = 0; way.push(h); }
  closeSheet(); show();
});
// The phone's back key comes here. false: there is nothing to go back to, so the app closes
function back() {
  if (closeSheet()) return true; if (Reader.isOpen() && Reader.back()) return true;
  if (way.length < 2) return false; way.pop(); mine_ = true; location.replace('#' + here()); show(); return true;
}

// ---- taps ----
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#r-"]'); if (a) { const d = a.dataset; target = d.at ? { offset: +d.at.split(',')[0], len: +d.at.split(',')[1] } : d.find ? { find: d.find } : d.book ? { pos: mine(a.hash.slice(3)).books[+d.book] } : undefined; if (d.find) remember(); }
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go === 'back') back(); if (d.go === 'sync') look(true); if (d.go === 'look') lookSheet(true); if (d.go === 'share') shareAll();
  if (d.filter) { filter = d.filter; show(); } if (d.shelf) { kept = d.shelf; show(); } if (d.q) { query = d.q; show(); }
});
const remember = () => { const q = query.trim(); if (q.length > 1) setting({ recent: [q, ...(S.set.recent || []).filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 6) }); };
view.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; $('found').innerHTML = found(); } });
view.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') { remember(); e.target.blur(); } });
view.addEventListener('change', e => { const k = e.target.dataset.on; if (k) setting({ [k]: e.target.checked }); });
function shareAll() {
  const out = all().map(r => { const h = (S.marks[r.id] || []).map(x => `“${x.text}”${x.note ? `\n   My note: ${x.note}` : ''}`), n = mine(r.id).note; return h.length || n ? `${r.title}\n\n${[...h, n ? `My note on the article: ${n}` : ''].filter(Boolean).join('\n\n')}` : ''; }).filter(Boolean).join('\n\n----\n\n');
  if (!out) return toast('No highlights or notes to share yet'); if (onPhone) phone('share', out); else navigator.clipboard?.writeText(out).then(() => toast('Copied'));
}

// ---- start ----
const tell = () => { const p = $('status'); if (p) p.textContent = S.status; };
const look = async asked => { const n = await sync(asked, tell); if (n || asked) { again(); if (asked) toast(S.status); } };
hooks.look = apply => { if (Reader.isOpen()) Reader.refit(apply); else apply(); };
hooks.drawn = () => { if (!Reader.isOpen()) show(); };
globalThis.KL = { back, heard: Reader.heard, night: on => { S.night = on; if (S.set.auto) { hooks.look(applyLook); again(); } }, awake: () => look(false) };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { look(false); again(); } });
addEventListener('resize', () => { if (!Reader.isOpen() && view.querySelector('.shelf') && innerWidth !== wideAt) { wideAt = innerWidth; again(); } }); let wideAt = innerWidth;
addEventListener('online', () => look(false));
const css = document.createElement('style'); css.textContent = Lib.READ; document.head.prepend(css);
document.querySelectorAll('[data-i]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)));
$('leave').addEventListener('click', back);
await start(); applyLook();
{ const h = name(location.hash.slice(1)); if (h !== 'home') way = h.startsWith('t-') ? ['home', theme(h.slice(2))?.shelf === 'personal' ? 'personal' : 'library', h] : ['home', h]; }
show(); document.body.classList.add('ready'); look(false);
