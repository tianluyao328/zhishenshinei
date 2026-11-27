import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8');
const fail = msg => { console.error('FAIL:', msg); process.exit(1); };
const has = (s, label) => { if (!html.includes(s)) fail(label || s); };
for (const s of ['id="open-nav"','id="open-lab"','id="open-learn"','id="open-sandbox"','id="civ-nav"','id="civ-cut"','id="civ-sandbox"','class="civ-sheet"','@media(max-width:900px)']) has(s);
if (!fs.existsSync('index-legacy.html')) fail('legacy build missing');
if (!fs.existsSync('civ/chapter.js') || !fs.existsSync('civ/scene.js')) fail('civ sources missing');
if (/<script[^>]+src=/.test(html)) fail('external script remains');
if (/<link[^>]+href="(?!data:)/.test(html)) fail('external link remains');
if (/type="importmap"/.test(html)) fail('importmap remains');
for (const [id, file] of [
  ['valley-rocks', 'civ/assets/rocks.glb'],
  ['hy-barge', 'civ/assets/hunyuan/opt/barge.glb'],
  ['hy-truck', 'civ/assets/hunyuan/opt/truck.glb'],
  ['hy-crane', 'civ/assets/hunyuan/opt/crane.glb'],
  ['hy-sampan', 'civ/assets/hunyuan/opt/sampan.glb'],
  ['tex-brick-diff', 'civ/assets/tex/brick-diff.jpg'],
  ['tex-stone-diff', 'civ/assets/tex/stone-diff.jpg'],
]) {
  const asset = html.match(new RegExp(`id="${id}">([A-Za-z0-9+/=]+)</script>`))?.[1];
  if (!asset || !Buffer.from(asset, 'base64').equals(fs.readFileSync(file))) fail(`offline scene asset missing or stale: ${id}`);
}
const scenes = [...html.matchAll(/S\('(\d+-\d+)'/g)].map(m => m[1]);
const uniqueScenes = [...new Set(scenes)];
if (uniqueScenes.length !== 27) fail(`expected 27 scenes, got ${uniqueScenes.length}`);
const chapters = [...html.matchAll(/\{n:(\d+),title:/g)].map(m => +m[1]);
if (chapters.length !== 8) fail(`expected 8 chapters, got ${chapters.length}`);
const labs = ['governance','fiscal','debt','industry','housing','risk','balance','reform'];
for (const l of labs) if (!html.includes(l + ':{title:')) fail(`lab missing: ${l}`);
if (!html.includes('const CHAPTERS=') || !html.includes('const LABS=')) fail('content/engine missing');
const size = (fs.statSync('index.html').size / 1024 / 1024).toFixed(2);
console.log(`PASS · Civ A1 版 · 8 章 / 27 情境 / 8 实验 / 沙盘 / 移动端 / 单文件离线 · ${size} MB · legacy 保留`);
