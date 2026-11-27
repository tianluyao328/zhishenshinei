#!/usr/bin/env python3
"""Build a single-file, fully offline Civ-style edition of 置身事内 (A1 Diorama)."""
import base64
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / 'civ' / 'index.html'
CONTENT = ROOT / 'app' / 'content.js'
ENGINE = ROOT / 'app' / 'engine.js'
CHAPTER = ROOT / 'civ' / 'chapter.js'
SCENE = ROOT / 'civ' / 'scene.js'
RIVER_STYLE = ROOT / 'civ' / 'river.css'
ASSETS = [
    ('valley-rocks', ROOT / 'civ' / 'assets' / 'rocks.glb'),
    ('hy-barge', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'barge.glb'),
    ('hy-truck', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'truck.glb'),
    ('hy-crane', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'crane.glb'),
    ('hy-sampan', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'sampan.glb'),
    ('tex-brick-diff', ROOT / 'civ' / 'assets' / 'tex' / 'brick-diff.jpg'),
    ('tex-brick-norm', ROOT / 'civ' / 'assets' / 'tex' / 'brick-nor_gl.jpg'),
    ('tex-stone-diff', ROOT / 'civ' / 'assets' / 'tex' / 'stone-diff.jpg'),
    ('tex-stone-norm', ROOT / 'civ' / 'assets' / 'tex' / 'stone-nor_gl.jpg'),
    ('tex-concrete-diff', ROOT / 'civ' / 'assets' / 'tex' / 'concrete-diff.jpg'),
    ('tex-tile-diff', ROOT / 'civ' / 'assets' / 'tex' / 'tile-diff.jpg'),
    ('tex-tile-norm', ROOT / 'civ' / 'assets' / 'tex' / 'tile-nor_gl.jpg'),
    ('tex-road-diff', ROOT / 'civ' / 'assets' / 'tex' / 'road-diff.jpg'),
    ('tex-asphalt-diff', ROOT / 'civ' / 'assets' / 'tex' / 'asphalt-diff.jpg'),
    ('tex-asphalt-norm', ROOT / 'civ' / 'assets' / 'tex' / 'asphalt-nor_gl.jpg'),
    ('tex-grass-diff', ROOT / 'civ' / 'assets' / 'tex' / 'grass-diff.jpg'),
    ('tex-grass-norm', ROOT / 'civ' / 'assets' / 'tex' / 'grass-nor_gl.jpg'),
    ('tex-paver-diff', ROOT / 'civ' / 'assets' / 'tex' / 'paver-diff.jpg'),
    ('tex-paver-norm', ROOT / 'civ' / 'assets' / 'tex' / 'paver-nor_gl.jpg'),
    ('tex-plaster-diff', ROOT / 'civ' / 'assets' / 'tex' / 'plaster-diff.jpg'),
    ('tex-plaster-norm', ROOT / 'civ' / 'assets' / 'tex' / 'plaster-nor_gl.jpg'),
    ('ph-tree-broad', ROOT / 'civ' / 'assets' / 'ph' / 'tree_broadleaf.glb'),
    ('ph-tree-conifer', ROOT / 'civ' / 'assets' / 'ph' / 'tree_conifer.glb'),
    ('ph-shrub-a', ROOT / 'civ' / 'assets' / 'ph' / 'shrub_a.glb'),
    ('ph-shrub-b', ROOT / 'civ' / 'assets' / 'ph' / 'shrub_b.glb'),
    ('ph-street-lamp', ROOT / 'civ' / 'assets' / 'ph' / 'street_lamp.glb'),
    ('ph-road-barrier', ROOT / 'civ' / 'assets' / 'ph' / 'road_barrier.glb'),
    ('ph-bench', ROOT / 'civ' / 'assets' / 'ph' / 'bench.glb'),
    ('ph-barrel', ROOT / 'civ' / 'assets' / 'ph' / 'barrel.glb'),
]
OPTIONAL_HUNYUAN = [
    ('hy-bus', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'bus.glb'),
    ('hy-excavator', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'excavator.glb'),
    ('hy-ev', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'ev.glb'),
    ('hy-containership', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'containership.glb'),
    ('hy-tricycle', ROOT / 'civ' / 'assets' / 'hunyuan' / 'opt' / 'tricycle.glb'),
]
ESBUILD = ROOT / 'node_modules' / '.bin' / 'esbuild'
THREE_LINK = ROOT / 'node_modules' / 'three'
THREE_REAL = ROOT / 'model' / 'node_modules' / 'three'
OUT = ROOT / 'index.html'

if not THREE_LINK.exists():
    THREE_LINK.symlink_to(THREE_REAL, target_is_directory=True)

bundle = subprocess.run([
    str(ESBUILD), str(SCENE), '--bundle', '--format=esm', '--minify',
    '--log-level=warning',
], cwd=ROOT, check=True, stdout=subprocess.PIPE, encoding='utf-8').stdout

html = HTML.read_text(encoding='utf-8')
html = re.sub(r'<script type="importmap">.*?</script>', '', html, count=1, flags=re.S)

def safe_js(source: str) -> str:
    return source.replace('</script', '<\\/script')

content = safe_js(CONTENT.read_text(encoding='utf-8'))
engine = safe_js(ENGINE.read_text(encoding='utf-8'))
chapter = safe_js(CHAPTER.read_text(encoding='utf-8'))
scene = safe_js(bundle)

html = html.replace('<script src="../app/content.js"></script>', '<script>\n' + content + '\n</script>')
html = html.replace('<script src="../app/engine.js"></script>', '<script>\n' + engine + '\n</script>')
html = html.replace('<script src="./chapter.js"></script>', '<script>\n' + chapter + '\n</script>')
html = html.replace('<script type="module" src="./scene.js"></script>', '<script type="module">\n' + scene + '\n</script>')
html = html.replace('<link rel="stylesheet" href="./river.css">', '<style>\n' + RIVER_STYLE.read_text(encoding='utf-8') + '\n</style>')

embedded_tags = []
for ident, asset in ASSETS + [(i, p) for i, p in OPTIONAL_HUNYUAN if p.exists()]:
    encoded = base64.b64encode(asset.read_bytes()).decode('ascii')
    embedded_tags.append(f'<script type="application/octet-stream" id="{ident}">{encoded}</script>')
html = html.replace('</body>', '\n'.join(embedded_tags) + '\n</body>')

for token in ('src="../app/', 'src="./chapter.js"', 'src="./scene.js"', 'src="/model/'):
    assert token not in html, token
assert not re.search(r'<(?:script|link|img)[^>]+(?:src|href)="(?!data:)', html), 'external resource remains'

OUT.write_text(html, encoding='utf-8')
print(f'wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size/1024/1024:.2f} MB)')
