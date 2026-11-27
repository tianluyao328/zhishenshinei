import {spawn} from 'node:child_process';import fs from 'node:fs';
const port=9916,profile='/tmp/qc-preview-'+Date.now();
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--no-sandbox','--hide-scrollbars','--force-device-scale-factor=1','--remote-debugging-port='+port,'--user-data-dir='+profile,'--window-size=1440,900','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0,pend=new Map();
for(let i=0;i<40;i++){try{const r=await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'});const j=await r.json();ws=new WebSocket(j.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});break;}catch{await sleep(250);}}
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result);return;}if(m.method==='Runtime.exceptionThrown')console.log('[exception]',m.params.exceptionDetails.text);};
await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,mobile:false,deviceScaleFactor:1});
await send('Page.navigate',{url:'http://127.0.0.1:9910/model/preview.html'});await sleep(1800);
const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('model/renders/page-mock-01.png',Buffer.from(s.data,'base64'));console.log('shot');
chrome.kill('SIGKILL');process.exit(0);
