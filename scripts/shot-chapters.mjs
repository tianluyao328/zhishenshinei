import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const outDir = path.join(ROOT, 'output');
fs.mkdirSync(outDir, { recursive: true });

const port = 9926;
const profile = '/tmp/qc-ch-' + Date.now();
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist',
  '--hide-scrollbars', '--force-device-scale-factor=1',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--window-size=1600,920', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0;
const pend = new Map();
const errors = [];

try {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
      const j = await r.json();
      ws = new WebSocket(j.webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      break;
    } catch { await sleep(250); }
  }
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p }));
  });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) {
      const p = pend.get(m.id); pend.delete(m.id);
      m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
      return;
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const txt = m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || '');
      console.error('[EXCEPTION]', txt); errors.push(txt);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      const txt = m.params.args.map(a => a.value || a.description || '').join(' ');
      console.error('[CONSOLE ERROR]', txt); errors.push(txt);
    }
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 920, mobile: false, deviceScaleFactor: 1.5 });
  await send('Page.navigate', { url: 'file://' + path.join(ROOT, 'index.html') });

  for (let i = 0; i < 50; i++) {
    await sleep(300);
    const r = await send('Runtime.evaluate', { expression: 'window.__READY__ === true', returnByValue: true });
    if (r.result.value) break;
  }
  await sleep(500);

  await send('Runtime.evaluate', { expression: '(() => { const c = document.getElementById("civ-cut"); if (c) c.style.display = "none"; })()' });

  async function gotoChapter(ch, sc, filename, dusk = false, sandbox = false) {
    const res = await send('Runtime.evaluate', {
      expression: `(() => {
        document.getElementById('open-nav')?.click();
        const btn = document.querySelector('.nav-scene[data-ch="${ch}"][data-sc="${sc}"]');
        if (!btn) throw new Error('Nav button not found: ${ch}-${sc}');
        btn.click();
        const cut = document.getElementById('civ-cut');
        if (cut) { cut.classList.remove('show'); cut.hidden = true; }
        window.CivCity.setRiverMood('${dusk ? 'dusk' : 'day'}');
        ${sandbox ? "document.getElementById('open-sandbox')?.click();" : "if (!document.getElementById('civ-sandbox').hidden) document.getElementById('sb-close')?.click();"}
        window.CivCity.focusRiver('chapter');
        return document.body.dataset.scene;
      })()`,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const msg = res.exceptionDetails.text + ' ' + (res.exceptionDetails.exception?.description || '');
      console.error('[EVAL ERROR]', msg);
      errors.push(msg);
    }
    await sleep(550);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, filename), Buffer.from(s.data, 'base64'));
    console.log('Saved', filename, 'scene=', res.result?.value);
  }

  await gotoChapter(1, 0, 'evo-ch01.png');
  await gotoChapter(2, 0, 'evo-ch02.png');
  await gotoChapter(3, 0, 'evo-ch03.png');
  await gotoChapter(4, 0, 'evo-ch04.png');
  await gotoChapter(5, 0, 'evo-ch05.png');
  await gotoChapter(6, 0, 'evo-ch06.png');
  await gotoChapter(7, 0, 'evo-ch07.png');
  await gotoChapter(8, 0, 'evo-ch08-dusk.png', true, true);

  console.log('Total errors:', errors.length);
} finally {
  chrome.kill('SIGKILL');
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.exit(errors.length ? 1 : 0);
