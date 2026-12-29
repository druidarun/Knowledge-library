// Turns an article (Markdown) into HTML. The app uses it, and so do tools/build.mjs and tools/look.py.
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

  // ---- drawn pictures ----
  // An illustration is SVG of a small, safe kind: only these shapes, these attributes and these colors. Anything else is not shown
  const INK = { hue: 'var(--hue)', tint: 'var(--tint)', ink: 'var(--ink)', bg: 'var(--bg)', soft: 'var(--soft)', line: 'var(--line)', mute: 'var(--mute)', none: 'none', white: '#fff', night: '#2b3350', gold: '#e3a72f', clay: '#c0603c', leaf: '#3f9563', sky: '#7cb8dc', sand: '#ecd8ab', wood: '#8a5a3a', skin: '#c98d62', red: '#d2433f', steel: '#8e9bad' };
  const TAGS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text']);
  const ATTR = { viewBox: 1, x: 1, y: 1, x1: 1, y1: 1, x2: 1, y2: 1, width: 1, height: 1, rx: 1, ry: 1, cx: 1, cy: 1, r: 1, points: 1, 'stroke-width': 1, 'stroke-dasharray': 1, opacity: 1, 'fill-opacity': 1, 'stroke-opacity': 1, 'font-size': 1, d: 2, transform: 3, 'font-weight': 4, 'text-anchor': 4, 'stroke-linecap': 4, 'stroke-linejoin': 4, fill: 5, stroke: 5, arrow: 6 };
  const OK = { 1: /^[-\d.,\s]+$/, 2: /^[-\d.,\sMmLlHhVvCcSsQqTtAaZz]+$/, 3: /^(\s*(translate|rotate|scale)\([-\d.,\s]+\)\s*)+$/, 4: /^(400|600|700|800|start|middle|end|round|butt|square|bevel|miter)$/, 6: /^(end|both)$/ };
  let count = 0;
  function draw(src) {
    const tips = new Set(), wrong = [], texts = [], open = [], n = ++count; let out = '', at = 0, box = [0, 0, 0, 0];
    const say = t => wrong.push(t), token = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z][\w-]*="[^"<>]*")*)\s*(\/?)>|([^<]+)/y;
    while (at < src.length) {
      token.lastIndex = at; const m = token.exec(src);
      if (!m) { say(`cannot be read near "${src.slice(at, at + 40)}"`); break; }
      at = token.lastIndex; const [, end, tag, attrs, self, text] = m;
      if (text !== undefined) { if (open.at(-1) === 'text') { out += esc(text.replace(/&amp;/g, '&')); texts.at(-1).text += text; } else if (text.trim()) say(`words outside <text>: "${text.trim().slice(0, 30)}"`); continue; }
      if (!TAGS.has(tag)) { say(`<${tag}> is not allowed`); continue; }
      if (end) { if ((open.pop() || '').replace(':moved', '') !== tag) say(`</${tag}> closes nothing`); out += `</${tag}>`; continue; }
      const a = {}; let put = '';
      for (const [, k, v] of attrs.matchAll(/([a-zA-Z][\w-]*)="([^"]*)"/g)) {
        const kind = ATTR[k]; a[k] = v;
        if (!kind) { say(`the attribute ${k} is not allowed`); continue; }
        if (kind === 5) { if (!Object.hasOwn(INK, v)) say(`${k}="${v}": take a color name of the list`); else put += ` ${k}="${INK[v]}"`; }
        else if (!OK[kind].test(v)) say(`${k}="${v.slice(0, 30)}" is not allowed`);
        else if (kind === 6) { const c = Object.hasOwn(INK, attrs.match(/stroke="([^"]*)"/)?.[1]) ? attrs.match(/stroke="([^"]*)"/)[1] : 'ink'; tips.add(c); put += ` marker-end="url(#ar${n}${c})"${v === 'both' ? ` marker-start="url(#ar${n}${c})"` : ''}`; }
        else put += ` ${k}="${v}"`;
      }
      if (tag === 'svg') {
        if (out) say('one <svg> only'); box = (a.viewBox || '').split(/[\s,]+/).map(Number);
        if (box.length !== 4 || box[0] || box[1] || box[2] !== 360 || !(box[3] >= 120 && box[3] <= 440)) say('viewBox is "0 0 360 H", with H from 120 to 440');
        put += ' role="img"';
      } else if (!open.length) say('all shapes stand inside <svg>');
      if (tag === 'text') { if (open.includes('g:moved')) say('no <text> inside a group with transform'); if (!a.fill) put += ' fill="var(--ink)"'; texts.push({ x: +a.x, y: +a.y, z: +(a['font-size'] || 14), end: a['text-anchor'] || 'start', bold: +a['font-weight'] >= 600, text: '' }); if (!a['font-size']) put += ' font-size="14"'; if (a.transform) say('no transform on <text>'); }
      out += `<${tag}${put}>`;
      if (self) out += `</${tag}>`; else open.push(tag === 'g' && a.transform ? 'g:moved' : tag);
    }
    if (open.length) say('a tag is not closed');
    // Rough places of the words: none leaves the picture, none lies on another
    const boxes = texts.map(t => { const w = [...t.text.trim()].length * t.z * (t.bold ? .57 : .53), x = t.end === 'middle' ? t.x - w / 2 : t.end === 'end' ? t.x - w : t.x; return { ...t, x0: x, x1: x + w, y0: t.y - t.z * .78, y1: t.y + t.z * .2 }; });
    boxes.forEach((b, i) => {
      if (b.z < 12) say(`"${b.text.slice(0, 24)}": letters of 12 or more`);
      if (b.x0 < 2 || b.x1 > 358 || b.y0 < 0 || b.y1 > box[3]) say(`"${b.text.slice(0, 30)}" leaves the picture (it is about ${Math.round(b.x1 - b.x0)} wide)`);
      boxes.slice(i + 1).forEach(c => { if (Math.min(b.x1, c.x1) - Math.max(b.x0, c.x0) > 2 && Math.min(b.y1, c.y1) - Math.max(b.y0, c.y0) > 2) say(`"${b.text.slice(0, 24)}" and "${c.text.slice(0, 24)}" overlap`); });
    });
    const defs = [...tips].map(c => `<marker id="ar${n}${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK[c]}"/></marker>`).join('');
    return { svg: out.replace(/^<svg[^>]*>/, m => m + (defs && `<defs>${defs}</defs>`)), wrong };
  }

  // ---- blocks: ```name, then lines ----
  const cut = l => l.split('|').map(x => x.trim());
  const cap = (t, sub) => t ? `<figcaption><b>${inline(t)}</b>${sub ? `<span>${inline(sub)}</span>` : ''}</figcaption>` : '';
  const BLOCKS = {
    bars,
    svg: ([title, ...rest]) => { const { svg, wrong } = draw(rest.join('\n').trim()); return wrong.length ? '' : `<figure class="fig">${svg.replace('role="img"', `role="img" aria-label="${esc(title)}"`)}${cap(title)}</figure>`; },
    short: L => `<aside class="short"><b>In one minute</b><ul>${L.map(l => `<li>${inline(l.replace(/^- /, ''))}</li>`).join('')}</ul></aside>`,
    idea: L => `<p class="idea">${inline(L.join(' '))}</p>`,
    facts: L => `<div class="facts">${L.map(cut).map(([n, t]) => `<div><b>${inline(n)}</b><span>${inline(t)}</span></div>`).join('')}</div>`,
    timeline: ([title, ...L]) => `<figure class="time">${cap(title)}<ol>${L.map(cut).map(([when, what, hot]) => `<li${hot ? ' class="hot"' : ''}><b>${inline(when)}</b><span>${inline(what)}</span></li>`).join('')}</ol></figure>`,
    flow: ([title, ...L]) => { const back = L.find(l => l.startsWith('@')), steps = L.filter(l => l !== back).map(cut); return `<figure class="flow${back ? ' loop' : ''}">${cap(title)}<ol>${steps.map(([a, b]) => `<li><b>${inline(a)}</b>${b ? `<span>${inline(b)}</span>` : ''}</li>`).join('')}</ol>${back ? `<p>↺ ${inline(back.slice(1).trim())}</p>` : ''}</figure>`; },
    compare: ([title, head, ...L]) => { const h = cut(head || '|'); return `<figure class="vs">${cap(title)}<div class="vh"><b>${inline(h[0])}</b><b>${inline(h[1])}</b></div>${L.map(cut).map(r => `<div><span>${inline(r[0])}</span><span>${inline(r[1])}</span></div>`).join('')}</figure>`; },
  };
  // What is wrong with the blocks of an article, for tools/build.mjs
  function check(md) {
    const bad = [], kinds = [];
    for (const [, name, body] of String(md).matchAll(/^```([^\n]*)\n([^]*?)\n```$/gm)) {
      const L = body.split('\n').filter(l => l.trim()), say = t => bad.push(`the ${name} block "${(L[0] || '').slice(0, 40)}": ${t}`); kinds.push(name);
      if (!Object.hasOwn(BLOCKS, name)) { bad.push(`there is no block "${name}"`); continue; }
      if (name === 'svg') { if (L[0]?.startsWith('<')) say('its first line is its caption, in words'); draw(L.slice(1).join('\n').trim()).wrong.forEach(say); }
      const rows = name === 'facts' ? L : ['timeline', 'flow', 'compare'].includes(name) ? L.slice(1) : [], [least, most] = { facts: [2, 4], timeline: [3, 10], flow: [3, 8], compare: [3, 8], short: [3, 4] }[name] || [0, 99];
      const many = name === 'short' ? L.length : rows.length; if (many < least || many > most) say(`${least} to ${most} lines`);
      for (const r of rows) { if (name !== 'flow' && cut(r).length < 2) say(`"${r.slice(0, 30)}" needs a |`); if (name === 'facts' && [...cut(r)[0]].length > 14) say(`"${cut(r)[0]}" is too long for a big number: 14 letters`); }
    }
    return { bad, kinds };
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
        i++; out.push(Object.hasOwn(BLOCKS, kind) ? BLOCKS[kind](body.filter(l => l.trim())) : `<pre>${esc(body.join('\n'))}</pre>`); continue;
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

  // How an article looks. --face, --ui, --lead: the reader's font, the font of the app, the space between lines
  const READ = `.read{font-family:var(--face,Georgia,serif);line-height:var(--lead,1.62);overflow-wrap:break-word;font-kerning:normal}
.read h2{font-weight:700;font-size:1.42em;line-height:1.2;margin:1.9em 0 .5em;letter-spacing:-.005em}.read h3{font-weight:700;font-size:1.12em;line-height:1.3;margin:1.6em 0 .3em}
.read p{margin:0 0 .95em}.read ul,.read ol{margin:0 0 1em;padding-left:1.35em}.read li{margin:.4em 0}.read a{color:inherit;text-decoration-color:var(--hue);text-decoration-thickness:1px;text-underline-offset:.18em}
.read figure,.read .short,.read .facts{margin:1.7em 0;line-height:1.45}.read figcaption,.short,.facts,.time ol,.flow,.vs>div,.bars,.read table{font-family:var(--ui,system-ui,sans-serif)}
.read figcaption{font-size:.84em;line-height:1.42}.read figcaption b{display:block;font-size:1.12em;line-height:1.3}.read figcaption span{display:block;color:var(--mute);margin-top:.15em}
.read table{border-collapse:collapse;width:100%;margin:1.5em 0;font-size:.86em;line-height:1.45}.read th,.read td{text-align:left;vertical-align:top;padding:.65em .8em .65em 0;border-bottom:1px solid var(--line)}.read th{color:var(--mute);font-weight:600}
.fig svg{display:block;width:100%;height:auto;border-radius:10px;font-family:var(--ui,system-ui,sans-serif);background:var(--tint)}.fig figcaption{margin-top:.7em;color:var(--mute)}.fig figcaption b{font-weight:400;font-size:1em;line-height:1.42}
.bars{font-size:.88em}.bars figcaption{font-size:1em;margin-bottom:.9em}.bar{display:grid;grid-template-columns:5.4em minmax(0,1fr) minmax(3em,max-content);gap:.7em;align-items:center;margin:.42em 0;line-height:1.25}.bar i{height:1.15em;background:var(--soft);border-radius:0 3px 3px 0}.bar.hot i{background:var(--hue)}.bar b{white-space:nowrap;font-variant-numeric:tabular-nums}
.short{background:var(--tint);border-radius:10px;padding:1.1em 1.2em;font-size:.93em}.short>b{font-size:1.05em}.short ul{padding-left:1.05em;margin:.5em 0 0}.short li{margin:.5em 0}
.read .idea{font-size:1.32em;line-height:1.32;font-weight:600;font-style:italic;margin:1.5em 0;padding:.85em 0;border-top:1px solid var(--soft);border-bottom:1px solid var(--soft);color:var(--hue);text-align:left}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.facts div{background:var(--tint);padding:.95em .95em 1em;border-radius:8px}.facts div:nth-child(odd):last-child{grid-column:1/-1}.facts b{display:block;text-wrap:balance;font-size:1.45em;line-height:1.12;color:var(--hue);letter-spacing:-.01em}.facts span{display:block;font-size:.84em;line-height:1.38;margin-top:.4em}
.time ol,.flow ol{list-style:none;padding:0;margin:.9em 0 0;font-size:.92em}.read .time ol{margin-left:7px}.time li{position:relative;margin:0!important;padding:0 0 1.15em 1.5em;border-left:2px solid var(--soft);line-height:1.42}.time li:last-child{padding-bottom:0;border-color:transparent}.time li::before{content:"";position:absolute;left:-7px;top:.3em;width:8px;height:8px;border-radius:50%;background:var(--bg);border:2px solid var(--hue)}.time li.hot::before{background:var(--hue)}.time li b,.time li span{display:block}.time li b{color:var(--hue)}
.flow li{position:relative;margin:0 0 1.75em!important;padding:.8em 1em;background:var(--tint);border-radius:8px;line-height:1.42}.flow li:last-child{margin-bottom:0!important}.flow li:not(:last-child)::after{content:"";position:absolute;left:calc(50% - 8px);bottom:-1.2em;border:8px solid transparent;border-top:10px solid var(--hue);border-bottom:0}.flow li b,.flow li span{display:block}.flow>p{margin:.9em 0 0;font-weight:700;font-size:.92em;color:var(--hue)}
.vs>div{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:4px;font-size:.88em;line-height:1.42}.vs>div>*{min-width:0;padding:.7em .85em;background:var(--tint);border-radius:4px}.vs .vh{margin-top:.8em}.vs .vh b{background:var(--hue);color:var(--bg)}
.qa{border-top:1px solid var(--line)}.qa summary{cursor:pointer;padding:.9em 0;font-weight:700;line-height:1.4}.qa p{margin:0 0 1em}
@media(max-width:600px){.read .stack thead{display:none}.read .stack tr{display:block;padding:.7em 0;border-bottom:1px solid var(--line)}.read .stack td{display:block;border:0;padding:.15em 0}.read .stack td:not(:first-child)::before{content:attr(data-l) ": ";color:var(--mute)}.read .stack td:first-child{font-weight:700}}`;

  // The opening drawing of an article alone, as its picture in a list: it fills its box
  const art = md => { const m = String(md || '').match(/^```svg\n[^\n]*\n([^]*?)\n```/m), d = m && draw(m[1].trim()); return d && !d.wrong.length ? d.svg.replace('role="img"', 'aria-hidden="true" preserveAspectRatio="xMidYMid slice"') : ''; };
  return { esc, html, heads, plain, day, art, check, READ };
})();
