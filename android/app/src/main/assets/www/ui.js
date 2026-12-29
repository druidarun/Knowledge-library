// The parts that every screen shares: page colors, icons, the sheet from below, short messages and the reading settings
import { S, phone, onPhone, setting, color } from './data.js';
const $ = id => document.getElementById(id), { esc } = Lib;

// ---- page colors ----
export const PAGES = {
  white: { name: 'White', bg: '#ffffff', ink: '#1c1c1e', mute: '#5f6066', line: '#e5e5e9', soft: '#b9bac2', card: '#f5f5f7' },
  warm: { name: 'Warm white', bg: '#fbf5e9', ink: '#33291f', mute: '#74654f', line: '#e8ddc7', soft: '#c6b695', card: '#f4ead7' },
  sepia: { name: 'Sepia', bg: '#efe0c4', ink: '#3b2a18', mute: '#6b5638', line: '#d9c6a0', soft: '#b59d70', card: '#e6d4b2' },
  grey: { name: 'Grey', bg: '#414347', ink: '#ececec', mute: '#bcbdc1', line: '#5a5c61', soft: '#85878d', card: '#4c4e53', dark: true },
  dark: { name: 'Dark', bg: '#1b1a19', ink: '#e2ded7', mute: '#a8a29a', line: '#35322f', soft: '#625d57', card: '#262422', dark: true },
  black: { name: 'Black', bg: '#000000', ink: '#cfccc6', mute: '#96928b', line: '#2a2927', soft: '#55524d', card: '#141312', dark: true },
};
export const FACES = { gelasio: ['Gelasio', 'Gelasio, Georgia, serif'], lora: ['Lora', 'Lora, Georgia, serif'], bitter: ['Bitter', 'Bitter, Rockwell, serif'], source: ['Source Sans', 'Source, system-ui, sans-serif'] };
const page = () => PAGES[S.set.auto && S.night ? S.set.dusk : S.set.theme] || PAGES.warm;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, f) => '#' + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * f).toString(16).padStart(2, '0')).join('');
const light = h => { const c = rgb(h).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
// A volume's color, moved toward the ink until it reads well on this page
export function hue(t) { const p = page(); let c = color(t); for (let i = 0; i < 12 && contrast(c, p.bg) < 5; i++) c = mix(c, p.dark ? '#ffffff' : p.ink, .12); return c; }
// The ground of its boxes and drawings: the page's card, by night with a little of that color
export const tint = t => page().dark ? mix(page().card, hue(t), .08) : page().card;
export const tone = t => `--hue:${hue(t)};--tint:${tint(t)};--own:${color(t)}`;
export function applyLook() {
  const p = page(), r = document.documentElement;
  for (const k of ['bg', 'ink', 'mute', 'line', 'soft', 'card']) r.style.setProperty('--' + k, p[k]);
  r.style.setProperty('--now', mix(p.bg, '#f0b95a', p.dark ? .26 : .3)); r.style.setProperty('--hue', p.ink); r.style.setProperty('--tint', p.card); r.style.setProperty('--face', (FACES[S.set.font] || FACES.gelasio)[1]);
  r.style.colorScheme = p.dark ? 'dark' : 'light'; r.classList.toggle('dark', !!p.dark);
  phone('look', p.bg, !p.dark); phone('brightness', S.set.bright);
}

// ---- icons: 24 by 24, drawn with lines ----
const I = {
  home: '<path d="M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z"/>', library: '<path d="M5 4v16M9.5 4v16M13.5 5l5 14.5M3 20h18"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  personal: '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.5 20c.6-4.300 3.600-6.500 7.500-6.500s6.900 2.200 7.500 6.500"/>',
  saved: '<path d="M6 4h12v16l-6-4.5L6 20z"/>', bookmark: '<path d="M6.5 4h11v16L12 15.8 6.5 20z"/>', bookmarked: '<path fill="currentColor" d="M6.5 4h11v16L12 15.8 6.5 20z"/>', back: '<path d="M19 12H5M11 5.5L4.5 12l6.5 6.5"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>', listen: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>',
  contents: '<path d="M8.5 6H20M8.5 12H20M8.5 18H20M4 6h.5M4 12h.5M4 18h.5"/>', check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.3l2.5 2.5 4.8-5.3"/>', done: '<circle cx="12" cy="12" r="8.5" fill="currentColor"/><path stroke="var(--bg)" d="M8.5 12.3l2.5 2.5 4.8-5.3"/>',
  note: '<path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z"/><path d="M14.5 6.5l3 3"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5a1.5 1.5 0 0 0-1.5-1H6A1.5 1.5 0 0 0 4.5 6v8a1.5 1.5 0 0 0 1 1.5"/>',
  share: '<path d="M12 15V4M8 7.5L12 3.5l4 4M5 12.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6.5"/>', bin: '<path d="M4.5 6.5h15M9 6.5V4.5h6v2M6.5 6.5l1 13h9l1-13"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  next: '<path d="M9 5.5l6.5 6.5L9 18.5"/>', play: '<path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/>', pause: '<path fill="currentColor" d="M7 5.5h3v13H7zM14 5.5h3v13h-3z"/>', prior: '<path fill="currentColor" d="M18 6v12l-8.5-6z"/><path d="M6.5 6v12"/>', after: '<path fill="currentColor" d="M6 6v12l8.5-6z"/><path d="M17.5 6v12"/>',
  heart: '<path d="M12 19.5C6 15.5 4 12.5 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3c0 3.2-2 6.2-8 10.2z"/>', hearted: '<path fill="currentColor" d="M12 19.5C6 15.5 4 12.5 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3c0 3.2-2 6.2-8 10.2z"/>', again: '<path d="M5 12a7 7 0 1 0 2.3-5.2"/><path d="M7.5 3v4h4"/>',
  sun: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>', pen: '<path d="M8 13.5L16.5 5l3 3L11 16.5 7.5 17z"/><path d="M4 20.5h16"/>',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

// ---- the sheet that comes from below ----
let onTap = null, onShut = null, came = null;
export function sheet(inside, tap, shut) {
  if (!$('sheet').hidden) closeSheet(); else came = document.activeElement;
  onTap = tap; $('toast').hidden = true; onShut = shut || null; $('sheetin').innerHTML = inside; $('sheet').hidden = false; $('sheetin').scrollTop = 0; $('panel').style.transform = ''; $('panel').focus({ preventScroll: true });
}
export function closeSheet() { if ($('sheet').hidden) return false; const f = onShut; onTap = onShut = null; $('sheet').hidden = true; f?.(); $('sheetin').innerHTML = ''; came?.focus?.({ preventScroll: true }); return true; }
$('sheet').addEventListener('click', e => { if (e.target === $('sheet') || e.target.closest('#shut')) return closeSheet(); const b = e.target.closest('button'); if (b) onTap?.(b); });
let from = null; const grab = $('grab');
grab.addEventListener('touchstart', e => from = e.touches[0].clientY, { passive: true });
grab.addEventListener('touchmove', e => { if (from !== null) $('panel').style.transform = `translateY(${Math.max(0, e.touches[0].clientY - from)}px)`; }, { passive: true });
grab.addEventListener('touchend', e => { const far = e.changedTouches[0].clientY - from > 70; from = null; $('panel').style.transform = ''; if (far) closeSheet(); });

// Asks for a text. It is kept when the sheet closes, however it closes
export function ask(title, value, hint, done) {
  let kept = value || ''; const keep = () => { const t = $('asked')?.value.trim() ?? kept; if (t !== kept) { kept = t; done(t); } };
  sheet(`<h2>${esc(title)}</h2><textarea id="asked" rows="6" placeholder="${esc(hint)}">${esc(value || '')}</textarea><button class="wide strong" data-do="ok">Done</button>`, b => { if (b.dataset.do === 'ok') closeSheet(); }, () => { keep(); document.removeEventListener('visibilitychange', keep); });
  document.addEventListener('visibilitychange', keep); $('asked').focus();
}

let gone; export function toast(text, label, act) {
  clearTimeout(gone); $('toast').innerHTML = `<span>${esc(text)}</span>${label ? `<button>${esc(label)}</button>` : ''}`; $('toast').hidden = false;
  const b = $('toast').querySelector('button'); if (b) b.onclick = () => { $('toast').hidden = true; act(); }; gone = setTimeout(() => $('toast').hidden = true, label ? 6000 : 2600);
}
addEventListener('storefull', () => toast('This phone is full, so that could not be saved.'));

// ---- the reading settings ----
export const hooks = { look: apply => apply(), drawn: () => {} };
const SIZE = [14, 30], LEADS = [[1.45, 'Close'], [1.62, 'Normal'], [1.85, 'Open']], MARGINS = [[14, 'Narrow'], [24, 'Normal'], [38, 'Wide']];
const choice = (name, list, now) => `<div class="seg" role="group">${list.map(([v, t]) => `<button data-set="${name}" data-v="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;
const paper = (id, name, now) => { const p = PAGES[id]; return `<button class="paper" data-set="${name}" data-v="${id}" aria-pressed="${id === now}"><i style="background:${p.bg};color:${p.ink}">Aa</i><span>${p.name}</span></button>`; };
export function lookSheet(sample) {
  const s = S.set, at = $('sheet').hidden ? 0 : $('sheetin').scrollTop;
  const inside = `${sample ? `<p class="sample" style="font-size:${s.size}px;line-height:${s.lead};text-align:${s.justify ? 'justify' : 'left'}">Money is a promise that strangers agree to keep. This is how your articles will look.</p>` : ''}
  <h3>Page</h3><div class="papers">${Object.keys(PAGES).map(k => paper(k, 'theme', s.theme)).join('')}</div>
  <label class="switch"><span>Follow my phone’s dark mode</span><input type="checkbox" data-on="auto"${s.auto ? ' checked' : ''}><i></i></label>
  ${s.auto ? `<h3>Page in dark mode</h3><div class="papers">${['grey', 'dark', 'black', 'sepia'].map(k => paper(k, 'dusk', s.dusk)).join('')}</div>` : ''}
  <h3>Font</h3><div class="faces">${Object.entries(FACES).map(([k, [n, f]]) => `<button data-set="font" data-v="${k}" aria-pressed="${k === s.font}" style="font-family:${f}">${n}</button>`).join('')}</div>
  <h3>Text size</h3><div class="size"><button data-size="-1" aria-label="Smaller text" style="font-size:15px">A</button><input type="range" min="${SIZE[0]}" max="${SIZE[1]}" value="${s.size}" data-range="size" aria-label="Text size" style="--p:${(s.size - SIZE[0]) / (SIZE[1] - SIZE[0]) * 100}%"><button data-size="1" aria-label="Larger text" style="font-size:25px">A</button></div>
  <h3>Turning</h3>${choice('mode', [['scroll', 'Scroll'], ['pages', 'Pages']], s.mode)}
  <h3>Line spacing</h3>${choice('lead', LEADS, s.lead)}<h3>Margins</h3>${choice('margin', MARGINS, s.margin)}<h3>Alignment</h3>${choice('justify', [[false, 'Left'], [true, 'Justified']], s.justify)}
  ${onPhone ? `<h3>Brightness</h3><div class="size"><span>${icon('sun')}</span><input type="range" min="2" max="100" value="${s.bright < 0 ? 50 : Math.round(s.bright * 100)}" data-range="bright" aria-label="Brightness" style="--p:${s.bright < 0 ? 50 : s.bright * 100}%"><button data-set="bright" data-v="-1" class="word" aria-pressed="${s.bright < 0}">Auto</button></div>` : ''}`;
  const change = more => { setting(more); hooks.look(applyLook); if (sample) hooks.drawn(); };
  const draw = () => { lookSheet(sample); };
  if (at || !$('sheet').hidden && $('sheetin').dataset.look) { $('sheetin').innerHTML = inside; $('sheetin').scrollTop = at; } else sheet(inside, null, () => delete $('sheetin').dataset.look);
  $('sheetin').dataset.look = '1';
  onTap = b => {
    if (b.dataset.size) { change({ size: Math.max(SIZE[0], Math.min(SIZE[1], s.size + +b.dataset.size)) }); draw(); }
    if (b.dataset.set) { const v = b.dataset.v; change({ [b.dataset.set]: v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v }); draw(); }
  };
  $('sheetin').querySelectorAll('[data-on]').forEach(x => x.onchange = () => { change({ [x.dataset.on]: x.checked }); draw(); });
  $('sheetin').querySelectorAll('[data-range]').forEach(x => {
    x.oninput = () => { x.style.setProperty('--p', (x.value - x.min) / (x.max - x.min) * 100 + '%'); if (x.dataset.range === 'bright') { S.set.bright = x.value / 100; phone('brightness', S.set.bright); $('sheetin').querySelector('.word').setAttribute('aria-pressed', false); } else { const p = $('sheetin').querySelector('.sample'); if (p) p.style.fontSize = x.value + 'px'; } };
    x.onchange = () => change(x.dataset.range === 'bright' ? { bright: x.value / 100 } : { size: +x.value });
  });
}
