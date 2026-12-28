"""Shows an article's pictures as a phone does: python3 tools/look.py <article id> -> look-<id>-1.png ... (light above, dark below). Needs playwright and Chrome."""
import sys, os, glob, shutil
from playwright.sync_api import sync_playwright
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); www = root + '/android/app/src/main/assets/www/'
aid = sys.argv[1]; md = open(f'{root}/content/reads/{aid}.md').read(); out = os.environ.get('LOOK_OUT', '/tmp')
chrome = next((c for c in map(shutil.which, ['google-chrome', 'chromium', 'chromium-browser']) if c), None)
VARS = {'light': '--bg:#fff;--ink:#16181d;--line:#d9dce3;--soft:#b9bec9;--mute:#565c69;--hue:#1f4fd8;--tint:#1f4fd822', 'dark': '--bg:#15171c;--ink:#eceef2;--line:#363a44;--soft:#565c69;--mute:#a9afbc;--hue:#8494ea;--tint:#8494ea22'}
shots = {}
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': chrome} if chrome else {}))
    for mode, v in VARS.items():
        g = b.new_page(viewport={'width': 390, 'height': 900}, device_scale_factor=2)
        g.set_content(f'<body style="margin:0;padding:16px;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui"><style>:root{{{v}}}*{{box-sizing:border-box}}</style><style id=c></style><div class=read id=r></div>')
        g.add_script_tag(path=www + 'core.js')
        g.evaluate('md=>{c.textContent=Lib.READ;r.innerHTML=Lib.html(md.replace(/^---\\n[^]*?\\n---\\n/,""))}', md)
        wide = g.evaluate('document.documentElement.scrollWidth')
        if wide > 390: print('TOO WIDE for a phone:', wide)
        files = []
        for i, e in enumerate(g.query_selector_all('.read figure, .read .short, .read .facts, .read .idea')):
            f = f'{out}/_{mode}{i}.png'; e.screenshot(path=f); files.append(f)
        shots[mode] = files
    b.close()
n = len(shots['light']); per = 5
for k in range(0, n, per):
    ims = [[Image.open(f).convert('RGB') for f in shots[m][k:k + per]] for m in ('light', 'dark')]
    hs = [max(i.height for i in row) for row in ims]; w = 740
    sheet = Image.new('RGB', (w * per, sum(hs) + 60), '#777')
    y = 20
    for row, h in zip(ims, hs):
        for j, im in enumerate(row): sheet.paste(im, (j * w + 10, y))
        y += h + 20
    sheet = sheet.resize((sheet.width // 2, sheet.height // 2)); name = f'{out}/look-{aid}-{k // per + 1}.png'; sheet.save(name); print(name)
