// The reading page: scrolling or page by page, places, highlights, bookmarks, find, contents and reading aloud
import { S, phone, onPhone, theme, mine, md, color, read, all, left, change, setting, saveMarks, count } from './data.js';
import { icon, sheet, closeSheet, toast, ask, hue, tint, lookSheet } from './ui.js';
const { esc, html, heads, day } = Lib, $ = id => document.getElementById(id), box = $('scroll');
let R = null; // the open article: { r, body, parts, W, pages, page }
export const isOpen = () => !!R;
const paged = () => R.paged; // as it is laid out now: the setting may just have changed
const COLORS = ['yellow', 'green', 'blue', 'pink'];
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- open and close ----
export function openArticle(r, target) {
  if (R) leave();
  const t = theme(r.theme), text = md(r), list = all(), next = list[list.indexOf(r) + 1], sources = (text.split(/^## Sources$/m)[1]?.match(/\]\(https?:/g) || []).length;
  $('art').innerHTML = `<header class="head"><p class="of">${esc(t?.title || '')} <span>${esc(r.day)} of ${t?.days.length || 7}</span></p><h1>${esc(r.title)}</h1><p class="sum">${esc(r.summary)}</p><p class="meta">${esc(r.minutes)} min read <i></i> ${esc(day(r.date))}${sources ? ` <i></i> ${sources} sources` : ''}</p></header>
  <div id="body" class="read">${html(text)}</div>
  <footer class="tail"><button class="wide" data-do="finish"></button><button class="wide plain" data-do="note">${icon('note')}<span>My note on this article</span></button>
  ${next ? `<a class="after" href="#r-${esc(next.id)}"><small>Next article</small><b>${esc(next.title)}</b><span>${esc(next.minutes)} min read</span></a>` : ''}</footer>`;
  $('reader').hidden = false; document.body.classList.add('reading');
  const body = $('body');
  R = { r, body, parts: [$('art').firstElementChild, ...body.children, $('art').lastElementChild], W: 1, pages: 1, page: 0, at: performance.now() };
  paint(); $('of').textContent = r.title;
  paintMarks(); layout(); finishButton(); ribbon();
  if (target?.offset !== undefined) goOffset(target.offset, target.len || 1); else if (target?.pos) goTo(target.pos); else if (mine(r.id).pos && !(mine(r.id).pos.p > .97)) goTo(mine(r.id).pos); else box.scrollTo(0, 0);
  bars(true); lastTop = box.scrollTop; progress();
  change(r.id, { at: Date.now() });
  phone('awake', S.set.awake);
  document.fonts?.ready.then(() => { if (R?.r === r) keep(layout); });
}
export function leave() {
  if (!R) return;
  save(); hush(); closeFind(); pick(false);
  R = null; $('reader').hidden = true; document.body.classList.remove('reading'); $('art').innerHTML = ''; phone('awake', false);
}

// ---- layout ----
function layout() {
  const s = S.set, m = s.mode === 'pages' ? Math.max(s.margin, (box.clientWidth - 680) / 2) : s.margin, rd = $('reader').style; R.paged = s.mode === 'pages';
  rd.setProperty('--m', m + 'px'); rd.setProperty('--lead', s.lead); R.body.style.fontSize = s.size + 'px';
  $('reader').classList.toggle('pages', paged()); $('reader').classList.toggle('even', s.justify);
  if (paged()) {
    R.W = box.getBoundingClientRect().width; rd.setProperty('--cw', (R.W - 2 * m) + 'px'); rd.setProperty('--ph', box.clientHeight + 'px');
    $('pad').style.left = '0px'; const wide = Math.max(...R.parts.map(e => { const q = e.getClientRects(); return q.length ? q[q.length - 1].right : 0; })) + box.scrollLeft;
    R.pages = Math.max(1, Math.ceil((wide - box.getBoundingClientRect().left - 2) / R.W)); $('pad').style.left = (R.pages * R.W - 1) + 'px';
  } else $('pad').style.left = '0px';
}
// Does something that moves the text, and comes back to the same words
// R.anchor: the place from before, while nobody has moved: so several changes in a row do not drift page by page
export function keep(act) { if (!R) return act(); const at = R.anchor || place(); act(); goTo(at); hold(at); progress(); }
const hold = at => { R.anchor = at; R.still = box.scrollTop; };
// The look of the page changed
export const refit = apply => keep(() => { apply(); paint(); layout(); });
const paint = () => { const t = theme(R.r.theme); $('reader').style.setProperty('--hue', hue(t)); $('reader').style.setProperty('--tint', tint(t)); };

// ---- places: the part of the article at the top, and how far into it ----
function place() {
  const b = box.getBoundingClientRect(), p = share(), edge = b.left + 4 + (paged() ? R.page * R.W - box.scrollLeft : 0); // edge: a page may still be turning
  for (let i = 0; i < R.parts.length; i++) {
    const q = [...R.parts[i].getClientRects()].filter(r => r.height > 0); if (!q.length) continue;
    const high = q.reduce((n, r) => n + r.height, 0);
    if (paged()) { let before = 0; for (const r of q) { if (r.right > edge) return { i, f: before / high, p }; before += r.height; } }
    else if (q.at(-1).bottom > b.top + 70) return { i, f: Math.max(0, Math.min(1, (b.top + 70 - q[0].top) / high)), p };
  }
  return { i: R.parts.length - 1, f: 0, p };
}
function goTo(pos, soft) {
  const e = R.parts[Math.min(pos.i, R.parts.length - 1)]; R.anchor = null; if (!e) return;
  const b = box.getBoundingClientRect(), q = [...e.getClientRects()].filter(r => r.height > 0); if (!q.length) return;
  const high = q.reduce((n, r) => n + r.height, 0);
  if (paged()) { let before = 0, on = q[0]; for (const r of q) { if (before / high <= pos.f + .001) on = r; before += r.height; } turnTo(Math.floor((on.left - b.left + box.scrollLeft + 2) / R.W), soft); }
  else box.scrollTo({ top: pos.i === 0 && pos.f < .02 ? 0 : box.scrollTop + q[0].top - b.top + pos.f * high - 70, behavior: soft ? 'smooth' : 'auto' });
}
const share = () => paged() ? (R.pages < 2 ? 1 : R.page / (R.pages - 1)) : Math.min(1, Math.max(0, box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight)));
function turnTo(n, soft) { R.page = Math.max(0, Math.min(R.pages - 1, n)); box.scrollTo({ left: R.page * R.W, behavior: soft ? 'smooth' : 'auto' }); progress(); later(); }
const save = () => { if (R) { clearTimeout(timer); change(R.r.id, { pos: { ...(R.anchor || place()), p: share() }, at: Date.now() }); } };
let timer; const later = () => { clearTimeout(timer); timer = setTimeout(save, 500); };

function progress() {
  if (!R) return;
  const p = share(), min = Math.max(1, Math.round(R.r.minutes * (1 - p))), rest = p > .985 ? 'The end' : `${min} min left`;
  $('line').style.transform = `scaleX(${p})`;
  $('foot').innerHTML = `<span>${paged() ? `${R.page + 1} of ${R.pages}` : `${Math.round(p * 100)}%`}</span><span>${rest}</span>`;
  $('where').textContent = paged() ? `Page ${R.page + 1} of ${R.pages}` : `${Math.round(p * 100)}%`; $('rest').textContent = rest;
  if (document.activeElement !== $('slide') || !sliding) $('slide').value = Math.round(p * 1000);
  $('slide').style.setProperty('--p', p * 100 + '%');
  // The end was reached for the first time
  if (p > .985 && mine(R.r.id).done === undefined && performance.now() - R.at > 4000) { change(R.r.id, { done: true, doneAt: Date.now() }); finishButton(); toast('Finished'); }
}
const finishButton = () => { const b = $('art').querySelector('[data-do=finish]'), on = !!mine(R.r.id).done; b.innerHTML = `${icon(on ? 'done' : 'check')}<span>${on ? 'Finished' : 'Mark as finished'}</span>`; b.classList.toggle('on', on); };

// ---- bars, taps and pages ----
let lastTop = 0, sliding = false, drag = null, moved = 0;
const bars = on => $('reader').classList.toggle('bare', !on), bare = () => $('reader').classList.contains('bare');
box.addEventListener('scroll', () => {
  if (!R || paged()) return;
  const t = box.scrollTop; if (Math.abs(t - R.still) > 3) R.anchor = null; progress(); later();
  if (sliding || S.speaking) { lastTop = t; return; }
  if (t > lastTop + 24) { if (t > 90) bars(false); lastTop = t; } else if (t < lastTop - 60 || t < 10) { bars(true); lastTop = t; }
}, { passive: true });
const turn = by => { R.anchor = null; if (R.page + by >= 0 && R.page + by < R.pages) { bars(false); turnTo(R.page + by, true); } };
box.addEventListener('touchstart', e => { touch(); if (R && paged() && e.touches.length === 1) drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, from: R.page * R.W, on: false }; }, { passive: true });
box.addEventListener('touchmove', e => {
  if (!drag || !getSelection().isCollapsed) return;
  const dx = e.touches[0].clientX - drag.x, dy = e.touches[0].clientY - drag.y;
  if (!drag.on && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) drag.on = true;
  if (drag.on) { if (e.cancelable) e.preventDefault(); drag.dx = dx; box.scrollLeft = drag.from - dx; }
}, { passive: false });
const drop = () => { if (drag?.on) { moved = Date.now(); R.anchor = null; const by = Math.abs(drag.dx) > 45 ? -Math.sign(drag.dx) : 0; if (by) bars(false); turnTo(R.page + by, true); } drag = null; };
box.addEventListener('touchend', drop); box.addEventListener('touchcancel', drop);
box.addEventListener('click', e => {
  if (!R || Date.now() - moved < 350 || Date.now() - picked < 350 || !getSelection().isCollapsed) return;
  const t = e.target, b = t.closest('button');
  if (b) { if (b.dataset.do === 'finish') { const on = !mine(R.r.id).done; change(R.r.id, { done: on, doneAt: on ? Date.now() : 0 }); finishButton(); } if (b.dataset.do === 'note') noteSheet(); return; }
  if (t.closest('a')) return;
  if (t.closest('summary')) { setTimeout(() => R && keep(layout), 30); return; }
  const m = t.closest('mark[data-h]'); if (m) return markSheet(m.dataset.h);
  const x = e.clientX / innerWidth;
  if (paged() && x < .27) return turn(-1); if (paged() && x > .73) return turn(1);
  const f = t.closest('.fig svg'); if (f) return zoom(f);
  bars(bare());
});
document.addEventListener('keydown', e => { if (!R || !$('sheet').hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowRight' && paged()) turn(1); if (e.key === 'ArrowLeft' && paged()) turn(-1); });
$('slide').addEventListener('input', () => { sliding = true; R.anchor = null; const p = $('slide').value / 1000; if (paged()) turnTo(Math.round(p * (R.pages - 1))); else box.scrollTop = p * (box.scrollHeight - box.clientHeight); progress(); });
$('slide').addEventListener('change', () => { sliding = false; save(); });
let sizeWait; addEventListener('resize', () => { if (!R || document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') return; const at = R.anchor ||= mine(R.r.id).pos || place(); clearTimeout(sizeWait); sizeWait = setTimeout(() => { if (R) { layout(); goTo(at); hold(at); progress(); } }, 120); });

$('reader').addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b || !R) return;
  ({ look: () => lookSheet(), contents: contentsSheet, bookmark, listen: () => S.speaking ? hush() : listen(), find: openFind,
    'find-': () => step(-1), 'find+': () => step(1), 'find0': closeFind,
    'say-': () => jumpSay(-1), 'say+': () => jumpSay(1), say: () => S.speaking.on ? pause() : resume(), rate: nextRate, say0: hush })[b.dataset.r]?.();
});

// ---- the words of the article: a place in them is a count of letters from its start ----
const nodes = () => { const w = document.createTreeWalker(R.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), out = []; while (w.nextNode()) out.push(w.currentNode); return out; };
const words = () => nodes().map(n => n.data).join('');
function offsetOf(node, off) { let sum = 0; if (node.nodeType === 3) { for (const n of nodes()) { if (n === node) return sum + off; sum += n.length; } return sum; } const r = document.createRange(); r.setStart(node, off); for (const n of nodes()) { if (r.comparePoint(n, 0) >= 0) return sum; sum += n.length; } return sum; }
function rangeOf(from, to) { let sum = 0; const r = document.createRange(); let begun = false; for (const n of nodes()) { if (!begun && from < sum + n.length) { r.setStart(n, from - sum); begun = true; } if (begun && to <= sum + n.length) { r.setEnd(n, to - sum); return r; } sum += n.length; } return begun ? r : null; }
const glow = (name, ranges) => { if (globalThis.CSS?.highlights && globalThis.Highlight) { if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges)); else CSS.highlights.delete(name); } };
function goOffset(from, len = 1) {
  const r = rangeOf(from, from + len); if (!r) return; R.anchor = null;
  const d = r.startContainer.parentElement.closest('details:not([open])'); if (d) { d.open = true; layout(); }
  const q = r.getClientRects()[0] || r.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (paged()) turnTo(Math.floor((q.left - b.left + box.scrollLeft + 2) / R.W)); else box.scrollTop += q.top - b.top - box.clientHeight * .28;
  lastTop = box.scrollTop; glow('flash', [r]); setTimeout(() => glow('flash', []), 1800);
}

// ---- highlights ----
const marks = () => S.marks[R.r.id] ||= [];
function paintMarks() {
  R.body.querySelectorAll('mark[data-h]').forEach(m => m.replaceWith(...m.childNodes)); R.body.normalize();
  const full = words();
  for (const h of marks()) {
    // The article may have been mended since: then the same words are looked up again
    if (full.slice(h.a, h.b) !== h.text) { const at = full.indexOf(h.text); if (at < 0) { h.lost = true; continue; } h.a = at; h.b = at + h.text.length; }
    delete h.lost; let sum = 0; const cut = [];
    for (const n of nodes()) { const a = Math.max(0, h.a - sum), b = Math.min(n.length, h.b - sum); if (b > a && /\S/.test(n.data.slice(a, b)) && !/^(UL|OL|TABLE|TBODY|TR|FIGURE)$/.test(n.parentElement.tagName) && n.parentElement !== R.body) cut.push([n, a, b]); sum += n.length; }
    for (const [n, a, b] of cut) { const m = document.createElement('mark'); m.dataset.h = h.id; m.className = h.color + (h.note ? ' noted' : ''); let x = n; if (b < x.length) x.splitText(b); if (a) x = x.splitText(a); x.replaceWith(m); m.append(x); }
  }
}
const repaint = () => { saveMarks(R.r.id); keep(paintMarks); };
let picked = 0, sel = null, pickWait;
function pick(on) { if ($('pick').hidden === !on) return; $('pick').hidden = !on; if (!on) { picked = Date.now(); sel = null; } }
document.addEventListener('selectionchange', () => { clearTimeout(pickWait); pickWait = setTimeout(() => {
  if (!R) return; const s = getSelection(), ok = !s.isCollapsed && R.body.contains(s.anchorNode) && R.body.contains(s.focusNode);
  if (ok) { const r = s.getRangeAt(0); let a = offsetOf(r.startContainer, r.startOffset), b = offsetOf(r.endContainer, r.endOffset); const t = words().slice(a, b), lead = t.length - t.trimStart().length; a += lead; b = a + t.trim().length; sel = b > a ? { a, b, text: t.trim() } : null; pick(!!sel); } else pick(false);
}, 120); });
function highlight(c) { if (!sel) return; const h = { id: id(), ...sel, color: c, at: Date.now() }; marks().push(h); marks().sort((x, y) => x.a - y.a); setting({ pen: c }); getSelection().removeAllRanges(); pick(false); repaint(); return h; }
$('pick').addEventListener('pointerdown', e => e.preventDefault());
$('pick').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !sel) return; const s = sel;
  if (b.dataset.c) highlight(b.dataset.c);
  if (b.dataset.do === 'note') { const h = highlight(S.set.pen || 'yellow'); markNote(h); }
  if (b.dataset.do === 'copy') { copy(s.text); getSelection().removeAllRanges(); }
  if (b.dataset.do === 'listen') { getSelection().removeAllRanges(); listen(s.a); }
});
const quote = t => `“${t}”\n\nFrom “${R.r.title}”`;
const copy = t => (navigator.clipboard?.writeText(t) || Promise.reject()).catch(() => { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }).then(() => toast('Copied'));
function markSheet(hid) {
  const h = marks().find(x => x.id === hid); if (!h) return;
  sheet(`<blockquote class="q ${h.color}">${esc(h.text)}</blockquote>${h.note ? `<p class="qn">${esc(h.note)}</p>` : ''}<div class="dots">${COLORS.map(c => `<button class="${c}${c === h.color ? ' on' : ''}" data-c="${c}" aria-label="${c}"></button>`).join('')}</div>
  <div class="menu"><button data-do="note">${icon('note')}${h.note ? 'Change the note' : 'Add a note'}</button><button data-do="copy">${icon('copy')}Copy</button>${onPhone ? `<button data-do="share">${icon('share')}Share</button>` : ''}<button data-do="drop">${icon('bin')}Remove highlight</button></div>`, b => {
    if (b.dataset.c) { h.color = b.dataset.c; repaint(); closeSheet(); }
    if (b.dataset.do === 'note') markNote(h);
    if (b.dataset.do === 'copy') { copy(h.text); closeSheet(); }
    if (b.dataset.do === 'share') { phone('share', quote(h.text) + (h.note ? `\n\n${h.note}` : '')); closeSheet(); }
    if (b.dataset.do === 'drop') { const list = marks(), i = list.indexOf(h); list.splice(i, 1); repaint(); closeSheet(); const rid = R.r.id; toast('Highlight removed', 'Undo', () => { S.marks[rid].splice(i, 0, h); saveMarks(rid); if (R?.r.id === rid) keep(paintMarks); }); }
  });
}
const markNote = h => ask('Note on the highlight', h.note, 'What do you think of this?', text => { h.note = text; repaint(); });
const noteSheet = () => { const rid = R.r.id; ask('My note on this article', mine(rid).note, 'What would you say about this in two minutes?', note => change(rid, { note })); };

// ---- bookmarks: a place, with its first words ----
const near = () => { const at = place(); return (mine(R.r.id).books || []).find(b => paged() ? pageOf(b) === R.page : b.i === at.i && Math.abs(b.f - at.f) < .5); };
const pageOf = b => { const e = R.parts[b.i]; if (!e) return -1; const q = [...e.getClientRects()].filter(r => r.height), high = q.reduce((n, r) => n + r.height, 0); let before = 0, on = q[0]; for (const r of q) { if (before / high <= b.f + .001) on = r; before += r.height; } return on ? Math.floor((on.left - box.getBoundingClientRect().left + box.scrollLeft + 2) / R.W) : -1; };
function ribbon() { const on = !!near(), b = $('reader').querySelector('[data-r=bookmark]'); b.innerHTML = icon(on ? 'bookmarked' : 'bookmark'); b.setAttribute('aria-pressed', on); }
function bookmark() {
  const old = near(), list = mine(R.r.id).books || [];
  if (old) { change(R.r.id, { books: list.filter(b => b !== old) }); toast('Bookmark removed'); }
  else { const at = place(), e = R.parts[at.i], text = (e.classList.contains('head') ? R.r.title : e.innerText || 'Picture').replace(/\s+/g, ' ').trim(), from = text.length > 140 ? text.indexOf(' ', Math.floor(text.length * at.f)) : 0; change(R.r.id, { books: [...list, { ...at, text: text.slice(at.f > .05 ? Math.max(0, from) : 0).trim().slice(0, 110), at: Date.now() }].sort((a, b) => a.i - b.i || a.f - b.f) }); toast('Bookmark added'); }
  ribbon();
}
let ribWait; box.addEventListener('scroll', () => { clearTimeout(ribWait); ribWait = setTimeout(() => R && ribbon(), 220); }, { passive: true });

// ---- contents ----
function contentsSheet() {
  const at = place().i, h = heads(md(R.r)).map(x => ({ ...x, i: R.parts.indexOf(document.getElementById(x.id)) })), now = h.filter(x => x.i <= at + 1).at(-1), m = mine(R.r.id), books = m.books || [];
  sheet(`<h2>Contents</h2><div class="toc">${h.map(x => `<button data-i="${x.i}"${x === now ? ' class="on"' : ''}>${esc(x.text)}</button>`).join('')}</div>
  ${books.length ? `<h3>Bookmarks</h3><div class="toc">${books.map((b, n) => `<button data-b="${n}">${icon('bookmarked')}<span>${esc(b.text)}</span></button>`).join('')}</div>` : ''}
  <div class="menu"><button data-do="find">${icon('search')}Find in this article</button><button data-do="note">${icon('note')}${m.note ? 'My note on this article' : 'Write a note on this article'}</button><button data-do="fav">${icon(m.star ? 'hearted' : 'heart')}${m.star ? 'Remove from favourites' : 'Add to favourites'}</button><button data-do="again">${icon('again')}Start from the beginning</button></div>`, b => {
    if (b.dataset.i) { closeSheet(); goTo({ i: +b.dataset.i, f: 0 }); bars(false); }
    if (b.dataset.b) { closeSheet(); goTo(books[+b.dataset.b]); bars(false); }
    if (b.dataset.do === 'find') { closeSheet(); openFind(); }
    if (b.dataset.do === 'note') noteSheet();
    if (b.dataset.do === 'fav') { change(R.r.id, { star: !m.star }); closeSheet(); toast(m.star ? 'Removed from favourites' : 'Added to favourites'); }
    if (b.dataset.do === 'again') { closeSheet(); goTo({ i: 0, f: 0 }); }
  });
}

// ---- find ----
let hits = [], hit = 0;
export function findFor(q) { openFind(); $('findq').blur(); $('findq').value = q; $('findq').dispatchEvent(new Event('input')); }
function openFind() { $('find').hidden = false; bars(true); $('findq').focus(); }
export function closeFind() { if ($('find').hidden) return false; $('find').hidden = true; $('findq').value = ''; $('findn').textContent = ''; $('findq').blur(); hits = []; glow('find', []); glow('here', []); return true; }
$('findq').addEventListener('input', () => {
  const q = $('findq').value.trim().toLowerCase(), full = words().toLowerCase(); hits = [];
  if (q.length > 1) for (let i = full.indexOf(q); i >= 0 && hits.length < 400; i = full.indexOf(q, i + q.length)) hits.push(i);
  glow('find', hits.slice(0, 200).map(i => rangeOf(i, i + q.length)).filter(Boolean)); hit = -1;
  if (hits.length) step(1); else { glow('here', []); $('findn').textContent = q.length > 1 ? 'None' : ''; }
});
function step(by) { if (!hits.length) return; hit = (hit + by + hits.length) % hits.length; const n = $('findq').value.trim().length; goOffset(hits[hit], n); glow('flash', []); glow('here', [rangeOf(hits[hit], hits[hit] + n)]); $('findn').textContent = `${hit + 1} of ${hits.length}`; }

// ---- a drawing by itself ----
function zoom(svg) { $('zoom').innerHTML = `<div>${svg.outerHTML}</div>`; $('zoom').hidden = false; $('zoom').className = ''; $('zoom').style.cssText = $('reader').style.cssText; }
$('zoom').addEventListener('click', () => { if ($('zoom').classList.toggle('big')) { const d = $('zoom'); d.scrollLeft = (d.scrollWidth - d.clientWidth) / 2; d.scrollTop = (d.scrollHeight - d.clientHeight) / 2; } else closeZoom(); });
export function closeZoom() { if ($('zoom').hidden) return false; $('zoom').hidden = true; $('zoom').innerHTML = ''; return true; }

// ---- reading aloud: the phone's own voice says one paragraph after another ----
const spoken = t => t.replace(/₹\s?([\d,.]+)(?=\s(?:note|coin|bill))/g, '$1 rupee').replace(/₹\s?([\d,.]+)(\s(?:lakh crore|lakh cr|lakh|crore|cr|billion|million))?/g, (_, n, u) => `${n}${(u || '').replace(/ cr$/, ' crore')} rupees`).replace(/₹/g, 'rupees ').replace(/\s+/g, ' ').trim();
function sayable() {
  const stop = document.getElementById('s-sources'), all = [...R.body.querySelectorAll('h2,h3,p,li,tr,figcaption,.facts>div,.vs>div')].filter(e => !e.closest('.qa') && !e.parentElement.closest('li,tr,figcaption') && !(stop && stop.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) && e !== stop);
  return all.map(e => ({ e, text: spoken([...e.childNodes].some(n => n.nodeType === 1 && /^(B|SPAN|TD|TH)$/.test(n.tagName) && getComputedStyle(n).display !== 'inline') ? [...e.children].map(c => c.textContent).join('. ') : e.textContent) })).filter(x => x.text);
}
function listen(offset) {
  const list = sayable(); let at = 0;
  if (offset !== undefined) at = list.findIndex(x => offsetOf(x.e, x.e.childNodes.length) > offset); else { const b = box.getBoundingClientRect(); at = list.findIndex(x => paged() ? x.e.getBoundingClientRect().right > b.left + 4 : x.e.getBoundingClientRect().bottom > b.top + 70); }
  S.speaking = { list, at: Math.max(0, at), on: false }; $('say').hidden = false; $('reader').classList.add('saying'); resume();
}
function resume() { const s = S.speaking; s.on = true; phone('speak', JSON.stringify(s.list.map(x => x.text)), s.at, S.set.rate); player(); }
function pause() { S.speaking.on = false; phone('hush'); player(); }
function hush() { if (!S.speaking) return; phone('hush'); S.speaking.list.forEach(x => x.e.classList.remove('now')); S.speaking = null; $('say').hidden = true; $('reader').classList.remove('saying'); $('reader').querySelector('[data-r=listen]').setAttribute('aria-pressed', false); }
const jumpSay = by => { const s = S.speaking; s.at = Math.max(0, Math.min(s.list.length - 1, s.at + by)); mark(); if (s.on) resume(); };
const nextRate = () => { const all = [.8, 1, 1.2, 1.5, 1.8]; setting({ rate: all[(all.indexOf(S.set.rate) + 1) % all.length] }); if (S.speaking.on) resume(); else player(); };
function player() { const s = S.speaking; $('say').querySelector('[data-r=say]').innerHTML = icon(s.on ? 'pause' : 'play'); $('say').querySelector('[data-r=say]').setAttribute('aria-label', s.on ? 'Pause' : 'Play'); $('say').querySelector('[data-r=rate]').textContent = S.set.rate + '×'; $('reader').querySelector('[data-r=listen]').setAttribute('aria-pressed', true); mark(); }
function mark() {
  const s = S.speaking; s.list.forEach((x, i) => x.e.classList.toggle('now', i === s.at)); touch(); R.anchor = null;
  const q = s.list[s.at].e.getClientRects()[0], b = box.getBoundingClientRect(); if (!q) return;
  if (paged()) { const n = Math.floor((q.left - b.left + box.scrollLeft + 2) / R.W); if (n !== R.page) turnTo(n, true); }
  else if (q.top < b.top + 80 || q.top > b.bottom - box.clientHeight * .4) box.scrollTo({ top: box.scrollTop + q.top - b.top - box.clientHeight * .25, behavior: 'smooth' });
}
export function heard(kind, value) {
  const s = S.speaking; if (!s) return;
  if (kind === 'block') { s.at = value; mark(); }
  if (kind === 'end') hush();
  if (kind === 'error') { s.on = false; player(); toast('The phone’s voice could not read this. Try again, or look at Text-to-speech in the phone’s Settings.'); }
  if (kind === 'stopped') { s.on = false; player(); }
  if (kind === 'fail') { hush(); toast('This phone has no English voice yet. Add one in Settings, under Text-to-speech.'); }
}

// ---- time: counted while the page is open and somebody reads ----
let lastTouch = Date.now(), secs = 0; const touch = () => lastTouch = Date.now();
addEventListener('pointerdown', touch, { passive: true }); box.addEventListener('scroll', touch, { passive: true });
setInterval(() => { if (!R || document.hidden || (Date.now() - lastTouch > 12e4 && !S.speaking?.on)) return; secs += 5; if (secs >= 15) { count(secs); secs = 0; } }, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (secs) { count(secs); secs = 0; } } else touch(); });
// Back, inside the reader: what is open closes first
export const back = () => closeZoom() || closeFind() || (!$('pick').hidden && (getSelection().removeAllRanges(), pick(false), true));
