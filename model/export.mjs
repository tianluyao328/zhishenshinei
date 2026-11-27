import {spawn} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';
const out=path.resolve('model');const port=9914,profile='/tmp/qc-export-'+Date.now();
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--no-sandbox','--hide-scrollbars','--remote-debugging-port='+port,'--user-data-dir='+profile,'--window-size=1200,800','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0,pend=new Map();
for(let i=0;i<40;i++){try{const r=await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'});const j=await r.json();ws=new WebSocket(j.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});break;}catch{await sleep(250);}}
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result);return;}if(m.method==='Runtime.exceptionThrown')console.log('[exception]',m.params.exceptionDetails.text,m.params.exceptionDetails.exception?.description||'');if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.log('[console]',m.params.args.map(a=>a.value||a.description||'').join(' '));};
await send('Runtime.enable');await send('Page.enable');await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out,eventsEnabled:true});
await send('Page.navigate',{url:'http://127.0.0.1:9910/model/render.html?export=1'});
for(let i=0;i<160;i++){await sleep(500);const r=await send('Runtime.evaluate',{expression:'JSON.stringify({ready:window.__EXPORT_READY__||false,err:window.__EXPORT_ERROR__||null,loading:document.querySelector("#loading")?.textContent})',returnByValue:true});console.log(r.result.value);if(r.result.value.includes('"ready":true')||r.result.value.includes('"err":"'))break;}
await sleep(1500);
const files=fs.readdirSync(out).filter(f=>f.endsWith('.glb'));console.log('glb files',files);
chrome.kill('SIGKILL');process.exit(0);
