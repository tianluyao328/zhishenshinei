import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const outDir = path.join(ROOT, 'output');
fs.mkdirSync(outDir, { recursive: true });

const port = 9928;
const profile = '/tmp/qc-p5-' + Date.now();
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 920, mobile: false, deviceScaleFactor: 1.25 });
  await send('Page.navigate', { url: 'file://' + path.join(ROOT, 'index.html') });

  for (let i = 0; i < 60; i++) {
    await sleep(350);
    const r = await send('Runtime.evaluate', { expression: 'window.__READY__ === true', returnByValue: true });
    if (r.result.value) break;
  }
  await sleep(500);

  // Switch to Chapter 7 so ALL 9 Hunyuan props (including excavator, ev, containership) are visible!
  await send('Runtime.evaluate', {
    expression: `(() => {
      const c = document.getElementById('civ-cut');
      if (c) c.style.display = 'none';
      document.getElementById('open-nav')?.click();
      document.querySelector('.nav-scene[data-ch="7"][data-sc="0"]')?.click();
      document.getElementById('open-sandbox')?.click();
    })()`,
  });
  await sleep(600);

  const shots = [
    // [filename, camPos, targetPos]
    ['prop-1-bus.png',           [-18, 16, 26],   [-1, 5.5, 3]],
    ['prop-2-tricycle.png',      [-56, 13, 35],   [-43.5, 4.2, 22.8]],
    ['prop-3-excavator.png',     [56, 17, 78],    [68, 5.2, 57]],
    ['prop-4-ev.png',            [62, 18, 16],    [82, 5.0, -4]],
    ['prop-5-containership.png', [66, 21, 58],    [108, 4.5, 42]],
  ];

  for (const [file, pos, tgt] of shots) {
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.CivCity.setCamera?.(${JSON.stringify(pos)}, ${JSON.stringify(tgt)});
      })()`,
    });
    await sleep(400);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, file), Buffer.from(s.data, 'base64'));
    console.log('Saved', file);
  }
  console.log('Total errors:', errors.length);
} finally {
  chrome.kill('SIGKILL');
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.exit(errors.length ? 1 : 0);
