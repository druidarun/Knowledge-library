// Checks every article and writes content/index.json, the list that the app downloads. Run: node tools/build.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import '../android/app/src/main/assets/www/core.js';
const DIR = new URL('../content/', import.meta.url), APP = 4; // APP: the newest version of the app itself
const { themes } = JSON.parse(fs.readFileSync(new URL('themes.json', DIR), 'utf8')), wrong = [], reads = [], places = new Map();
themes.forEach(t => { if (!/^[a-z0-9-]+$/.test(t.id) || !/^#[0-9a-f]{6}$/i.test(t.color) || !t.title || !t.blurb || !(t.shelf === 'personal' ? t.days?.length : t.days?.length === 7)) wrong.push(`themes.json: ${t.id || '?'} needs id, color (#rrggbb), title, blurb and 7 days (a personal one: 1 day or more)`); });
for (const file of fs.readdirSync(new URL('reads/', DIR)).filter(f => f.endsWith('.md')).sort()) {
  const id = file.slice(0, -3), raw = fs.readFileSync(new URL('reads/' + file, DIR), 'utf8'), bad = text => wrong.push(`${file}: ${text}`);
  // Lines "name: value" between --- and ---, then the article
  const m = raw.match(/^---\n([^]*?)\n---\n/), head = Object.fromEntries((m?.[1] || '').split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  if (!m) { bad('needs its head between --- lines'); continue; }
  const md = raw.slice(m[0].length), text = Lib.plain(md), words = text.split(' ').length, t = themes.find(x => x.id === head.theme), day = +head.day;
  if (!/^[a-z0-9-]{3,60}$/.test(id)) bad('the file name takes small letters, digits and hyphens');
  if (!t) bad(`theme "${head.theme}" is not in themes.json`);
  if (!(day >= 1 && day <= 7)) bad('day is 1 to 7');
  if (!/^\d{4}-\d\d-\d\d$/.test(head.date || '')) bad('date is YYYY-MM-DD');
  if (!head.title || head.title.length > 90) bad('title: 1 to 90 letters');
  if (!head.summary || head.summary.length > 220) bad('summary: 1 to 220 letters');
  if (words < 1500) bad(`only ${words} words: an article has 2,500 or more, a recap 1,500`);
  if (day < 7 && words < 2300) bad(`only ${words} words: 2,500 or more`);
  for (const part of day < 7 ? ['## The big question', '## Where the experts disagree', '## Common misconceptions', '## Points worth raising in conversation', '## Test yourself', '## Sources'] : ['## Test yourself']) if (!md.includes(part)) bad(`"${part}" is missing`);
  if ((md.match(/^\? /gm) || []).length < 5) bad('Test yourself needs 5 lines "? question", each with "= answer" under it');
  if (day < 7 && (md.match(/\]\(https:\/\//g) || []).length < 5) bad('needs 5 or more links to sources');
  if (/<[a-z][^>]*>|^# /im.test(md.replace(/```[^]*?```/g, ''))) bad('no HTML and no "# " heading: they show as plain text');
  // Pictures: an article opens with a drawing, and shows its ideas as it goes
  const { bad: blocks, kinds } = Lib.check(md); blocks.forEach(bad);
  const drawn = kinds.filter(k => k === 'svg').length, others = new Set(kinds.filter(k => !['svg', 'idea', 'short'].includes(k)));
  if (!/^\s*```svg\n/.test(md)) bad('it opens with an svg drawing, before "## The big question"');
  if (!kinds.includes('short')) bad('the block "short" is missing');
  if (day < 7 && (drawn < 4 || others.size < 3)) bad(`has ${drawn} svg drawings and ${others.size} other kinds of block (${[...others].join(', ')}): 4 drawings and 3 kinds or more`);
  if (day === 7 && drawn < 2) bad('a recap has 2 svg drawings or more');
  const place = head.theme + ' ' + day; if (places.has(place)) bad(`${place} is taken by ${places.get(place)}`); places.set(place, file);
  // The app gets the article without its head
  reads.push({ id, theme: head.theme, day, title: head.title, summary: head.summary, date: head.date, minutes: Math.round(words / 170), rev: createHash('sha1').update(raw).digest('hex').slice(0, 10) });
}
if (wrong.length) { console.log('NOT written. Mend these:\n- ' + wrong.join('\n- ')); process.exit(1); }
fs.writeFileSync(new URL('index.json', DIR), JSON.stringify({ app: APP, updated: new Date().toISOString(), themes, reads }, null, 1) + '\n');
// The next place with no article, in the order of the themes
// Personal volumes are written on request, so the daily articles pass them by
const next = themes.filter(t => t.shelf !== 'personal').flatMap(t => t.days.map((title, i) => ({ theme: t.id, day: i + 1, title, of: t.title }))).find(x => !places.has(x.theme + ' ' + x.day));
console.log(`Good: ${reads.length} articles, index.json written.`);
console.log(next ? `Next: theme ${next.theme} (${next.of}), day ${next.day}: ${next.title}` : 'Next: every place is filled. Add a new theme of 7 days to content/themes.json, as GUIDE.md says.');
