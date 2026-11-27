import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const outDir = path.join(ROOT, 'output');
fs.mkdirSync(outDir, { recursive: true });

const port = 9924;
const profile = '/tmp/qc-a1-' + Date.now();
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new',
  '--no-sandbox',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--remote-debugging-port=' + port,
  '--user-data-dir=' + profile,
  '--window-size=1600,920',
  'about:blank',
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
    } catch {
      await sleep(250);
    }
  }
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id;
    pend.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
  });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) {
      const p = pend.get(m.id);
      pend.delete(m.id);
      m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
      return;
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const txt = m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || '');
      console.error('[EXCEPTION]', txt);
      errors.push(txt);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      const txt = m.params.args.map(a => a.value || a.description || '').join(' ');
      console.error('[CONSOLE ERROR]', txt);
      errors.push(txt);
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
  await sleep(600);

  async function snap(filename) {
    await sleep(350);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const full = path.join(outDir, filename);
    fs.writeFileSync(full, Buffer.from(s.data, 'base64'));
    console.log('Saved', filename);
  }

  // 1. Main Panoramic Overview (Golden Afternoon)
  await snap('a1-overview.png');

  // 2. Upstream Chemical Works Close-up
  await send('Runtime.evaluate', { expression: "window.CivCity.focusRiver('plant')" });
  await snap('a1-plant.png');

  // 3. Downstream Old Street, Multi-Arch Bridge & Water Plant Close-up
  await send('Runtime.evaluate', { expression: "window.CivCity.focusRiver('downstream')" });
  await snap('a1-downstream.png');

  // 4. Policy A (Self-governance, Long-term): amber plume + downstream expansion
  await send('Runtime.evaluate', {
    expression: `
      window.CivCity.focusRiver('valley');
      document.querySelector('.policy[data-i="0"]')?.click();
      document.getElementById('execute')?.click();
      document.getElementById('rep-advance')?.click();
    `,
  });
  await sleep(600);
  await snap('a1-policy-a.png');

  // 5. Policy B (Joint Watershed Governance, Long-term) + County Boundary
  await send('Runtime.evaluate', {
    expression: `
      document.getElementById('rep-reset')?.click();
      document.querySelector('.policy[data-i="1"]')?.click();
      document.getElementById('execute')?.click();
      document.getElementById('rep-advance')?.click();
      document.getElementById('river-boundary')?.click();
    `,
  });
  await sleep(600);
  await snap('a1-policy-b.png');

  // 5. Immersive Sandbox + Warm Dusk Mood!
  await send('Runtime.evaluate', {
    expression: `
      document.getElementById('rep-close')?.click();
      document.getElementById('river-boundary')?.click();
      window.CivCity.setRiverMood('dusk');
      document.getElementById('open-sandbox')?.click();
      window.CivCity.focusRiver('valley');
    `,
  });
  await snap('a1-dusk.png');

  console.log('Total errors:', errors.length);
} finally {
  chrome.kill('SIGKILL');
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.exit(errors.length ? 1 : 0);
