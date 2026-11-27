import {spawn} from 'node:child_process';import fs from 'node:fs';
const port=9910,profile='/tmp/qc-model-'+Date.now();
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--no-sandbox','--hide-scrollbars','--force-device-scale-factor=1','--remote-debugging-port=9912','--user-data-dir='+profile,'--window-size=1800,1012','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,id=0,pend=new Map();
for(let i=0;i<40;i++){try{const r=await fetch('http://127.0.0.1:9912/json/new?about:blank',{method:'PUT'});const j=await r.json();ws=new WebSocket(j.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});break;}catch{await sleep(250);}}
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result);return;}if(m.method==='Runtime.exceptionThrown')console.log('[exception]',m.params.exceptionDetails.text,m.params.exceptionDetails.exception?.description||'');if(m.method==='Runtime.consoleAPICalled')console.log('[console]',m.params.type,m.params.args.map(a=>a.value||a.description||'').join(' '));};
await send('Runtime.enable');await send('Page.enable');await send('Page.navigate',{url:'http://127.0.0.1:'+port+'/model/render.html'});
for(let i=0;i<80;i++){await sleep(500);const r=await send('Runtime.evaluate',{expression:'window.__READY__===true',returnByValue:true});if(r.result.value)break;}
const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('output/shots/model-preview.png',Buffer.from(s.data,'base64'));console.log('shot');
chrome.kill('SIGKILL');process.exit(0);
