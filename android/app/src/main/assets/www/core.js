// Shared by the page and by the offline file: turns a read (Markdown) into HTML, and builds the offline copy.
globalThis.Lib = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Inline marks. Links open only if they are web addresses
  const inline = s => esc(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+(?:\([^\s)]*\)[^\s)]*)*)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*]+?)\*(?!\w)/g, '$1<i>$2</i>');
  const slug = s => 's-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

  // ```bars : line 1 the title, line 2 the unit, then "label | number" or "label | number | *" for the bar that matters
  function bars(lines) {
    const [title, unit, ...rest] = lines, rows = rest.map(l => l.split('|').map(x => x.trim())).filter(r => r[1] && isFinite(+r[1]));
    const top = Math.max(...rows.map(r => +r[1]), 1e-9);
    return `<figure class="bars"><figcaption><b>${inline(title)}</b><span>${inline(unit)}</span></figcaption>${rows.map(r =>
      `<div class="bar${r[2] ? ' hot' : ''}"><span>${esc(r[0])}</span><i style="width:${(Math.max(0, +r[1]) / top * 100).toFixed(1)}%"></i><b>${esc(r[1])}</b></div>`).join('')}</figure>`;
  }

  // Headings, paragraphs, lists, tables, bars, and "? question" with "= answer" lines
  function html(md) {
    const L = String(md || '').replace(/\r/g, '').split('\n'), out = [];
    let i = 0;
    const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      if (l.startsWith('```')) {
        const kind = l.slice(3).trim(), body = [];
        for (i++; i < L.length && !L[i].startsWith('```'); i++) body.push(L[i]);
        i++; out.push(kind === 'bars' ? bars(body) : `<pre>${esc(body.join('\n'))}</pre>`); continue;
      }
      const h = l.match(/^(#{2,4})\s+(.*)/);
      if (h) { out.push(`<h${h[1].length} id="${slug(h[2])}">${inline(h[2])}</h${h[1].length}>`); i++; continue; }
      if (l.startsWith('? ')) {
        const a = [];
        for (i++; i < L.length && L[i].startsWith('= '); i++) a.push(inline(L[i].slice(2)));
        out.push(`<details class="qa"><summary>${inline(l.slice(2))}</summary><p>${a.join('</p><p>')}</p></details>`); continue;
      }
      if (/^\s*\|/.test(l)) {
        const rows = [];
        for (; i < L.length && /^\s*\|/.test(L[i]); i++) if (!/^[\s|:-]+$/.test(L[i])) rows.push(cells(L[i]));
        const [head, ...body] = rows;
        out.push(`<table class="stack"><thead><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body.map(r =>
          `<tr>${r.map((c, k) => `<td data-l="${(head[k] || '').replace(/<[^>]+>/g, '')}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
      }
      const li = /^\s*(-|\d+\.)\s+(.*)/;
      if (li.test(l)) {
        const tag = /^\s*-/.test(l) ? 'ul' : 'ol', items = [];
        for (; i < L.length && li.test(L[i]) && /^\s*-/.test(L[i]) === (tag === 'ul'); i++) items.push(inline(L[i].match(li)[2]));
        out.push(`<${tag}>${items.map(t => `<li>${t}</li>`).join('')}</${tag}>`); continue;
      }
      const p = [];
      for (; i < L.length && L[i].trim() && !/^(#{2,4}\s|```|\? |\s*\||\s*(-|\d+\.)\s)/.test(L[i]); i++) p.push(L[i].trim());
      if (!p.length) p.push(L[i++].trim());
      out.push(`<p>${inline(p.join(' '))}</p>`);
    }
    return out.join('\n');
  }

  const heads = md => [...String(md || '').matchAll(/^## (.+)$/gm)].map(m => ({ text: m[1], id: slug(m[1]) }));
  const plain = md => String(md || '').replace(/```[^]*?```/g, ' ').replace(/\]\([^)]*\)/g, '').replace(/^[?=#|\s-]+/gm, '').replace(/[*[\]|]/g, '').replace(/\s+/g, ' ').trim();
  const day = iso => { const [y, m, d] = String(iso || '').split('-').map(Number); return y ? `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}` : ''; };

  // How a read looks, on the page and offline
  const READ = `.read{font:1em/1.68 Literata,Georgia,serif;max-width:40em;overflow-wrap:break-word}.read h2{font:700 1.5em/1.15 "Familjen Grotesk",system-ui,sans-serif;margin:2em 0 .5em}.read h3{font:700 1.14em/1.25 "Familjen Grotesk",system-ui,sans-serif;margin:1.7em 0 .3em}.read p,.read ul,.read ol{margin:.8em 0}.read li{margin:.35em 0}.read a{color:inherit;text-decoration-color:var(--hue);text-decoration-thickness:2px;text-underline-offset:3px}
.read table{border-collapse:collapse;width:100%;margin:1.2em 0;font:.9em/1.45 "Familjen Grotesk",system-ui,sans-serif}.read th,.read td{text-align:left;vertical-align:top;padding:.6em .8em .6em 0;border-bottom:1px solid var(--line)}
.bars{margin:1.6em 0;font:.9em/1.3 "Familjen Grotesk",system-ui,sans-serif}.bars figcaption b,.bars figcaption span{display:block}.bars figcaption{margin-bottom:.8em}.bars figcaption span{opacity:.75}.bar{display:grid;grid-template-columns:5em minmax(0,1fr) 3.4em;gap:.6em;align-items:center;margin:.3em 0}.bar i{height:1.25em;background:var(--soft)}.bar.hot i{background:var(--hue)}.bar b{font-variant-numeric:tabular-nums}
.qa{border-top:1px solid var(--line)}.qa summary{cursor:pointer;padding:.9em 0;font-weight:600}.qa p{margin:0 0 1em}
@media(max-width:600px){.read .stack thead{display:none}.read .stack tr{display:grid;padding:.6em 0;border-bottom:1px solid var(--line)}.read .stack td{border:0;padding:.15em 0}.read .stack td:not(:first-child)::before{content:attr(data-l) ": ";opacity:.7}.read .stack td:first-child{font-weight:700}}`;

  // One file that needs no internet: folders open and close with no script; the script only adds the search
  function offline(themes, reads, title = 'Knowledge library') {
    const n = reads.length, when = day(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10));
    const folders = themes.map(t => {
      const mine = reads.filter(r => r.theme === t.id).sort((a, b) => a.day - b.day);
      return mine.length ? `<details class="f" style="--hue:${esc(t.color)}"><summary><b>${esc(t.title)}</b><span>${mine.length} of 7 topics</span></summary>${mine.map(r =>
        `<details class="r" id="${esc(r.id)}"><summary><b>${esc(r.title)}</b><span>Day ${esc(r.day)}, ${esc(r.minutes)} min read</span></summary><div class="read">${html(r.md)}</div>${r.note ? `<p class="n"><b>My notes</b><br>${esc(r.note).replace(/\n/g, '<br>')}</p>` : ''}</details>`).join('')}</details>` : '';
    }).join('');
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#15171c);--ink:light-dark(#16181d,#eceef2);--line:light-dark(#d9dce3,#363a44);--soft:light-dark(#b9bec9,#565c69)}
*{box-sizing:border-box}body{margin:0 auto;max-width:46rem;padding:24px 16px 60px;background:var(--bg);color:var(--ink);font:17px/1.55 "Familjen Grotesk",system-ui,sans-serif}h1{font-size:2rem;line-height:1.05;margin:0 0 6px}
input{width:100%;font:inherit;font-size:16px;padding:12px;margin:14px 0;border:2px solid var(--ink);border-radius:4px;background:var(--bg);color:var(--ink)}
.f>summary,.r>summary{cursor:pointer;list-style-position:inside;padding:14px}.f>summary{background:var(--hue);color:#fff;font-size:1.15rem;margin-top:10px;border-radius:4px}.r{border-bottom:1px solid var(--line)}summary span{display:block;font-size:.9rem;opacity:.85}.r .read{padding:0 0 24px}.n{padding:14px;border:2px solid var(--hue)}[hidden]{display:none}
${READ}</style></head><body><h1>${esc(title)}</h1><div>${n} ${n === 1 ? 'topic' : 'topics'}, saved ${when}. Works with no internet.</div><input id="q" type="search" placeholder="Search every topic" aria-label="Search every topic">${folders}<p id="none" hidden>No topic has those words.</p>
<script>{const q=document.getElementById('q'),R=[...document.querySelectorAll('.r')].map(e=>[e,e.textContent.toLowerCase()]);q.oninput=()=>{const w=q.value.toLowerCase().trim().split(/\\s+/).filter(Boolean);let n=0;for(const [e,t] of R){const ok=w.every(x=>t.includes(x));e.hidden=!ok;n+=ok}for(const f of document.querySelectorAll('.f')){f.hidden=!f.querySelector('.r:not([hidden])');f.open=!!w.length&&!f.hidden}document.getElementById('none').hidden=!!n}}<\/script></body></html>`;
  }
  return { esc, html, heads, plain, day, offline, READ };
})();
