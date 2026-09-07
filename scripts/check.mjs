import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync('app/content.js','utf8')+'\n'+fs.readFileSync('app/engine.js','utf8')+'\nglobalThis.exposed={CHAPTERS,QUOTES,LABS,validateState,defaultState,effect,outcome};',ctx);
const {CHAPTERS,QUOTES,LABS,validateState,effect,outcome}=ctx.exposed;
const sources=JSON.parse(fs.readFileSync('app/sources.json','utf8'));
const bookPath='source/book-extracted.json';
const book=fs.existsSync(bookPath)?JSON.parse(fs.readFileSync(bookPath,'utf8')):null;
const expected=Object.entries(sources).filter(([,s])=>/^第[一二三四五六七八九十]+节/.test(s.title)).map(([i])=>Number(i));
const scenes=CHAPTERS.flatMap(c=>c.scenes);
assert.equal(CHAPTERS.length,8);assert.equal(scenes.length,27);
assert.deepEqual([...scenes.map(s=>s.source)].sort((a,b)=>a-b),expected.sort((a,b)=>a-b));
let branches=0,configs=0;
for(const c of CHAPTERS){assert.ok(LABS[c.lab]);assert.ok(c.quiz.a[c.quiz.correct]);for(const s of c.scenes){assert.ok(sources[s.source]&&QUOTES[s.source],`Missing source: ${s.id}`);if(book)assert.ok(book[s.source].text.includes(QUOTES[s.source]),`Quote mismatch: ${s.id}`);assert.equal(s.options.length,3);assert.equal(s.chain.length,4);for(const o of s.options){assert.ok(o.when&&o.who&&o.immediate&&o.future);for(const phase of [1,2])for(const shock of [false,true]){const values=outcome(c,o,phase,shock);assert.equal(values.length,6);assert.ok(values.every(v=>Number.isFinite(v)&&v>=0&&v<=100));branches++;}assert.ok(o.now.every(Number.isFinite));assert.ok(o.later.every(Number.isFinite));}}
const lab=LABS[c.lab];const defaults=Object.fromEntries(lab.inputs.map(([k,,,,d])=>[k,d]));const combinations=lab.inputs.reduce((acc,[k,,min,max])=>acc.flatMap(v=>[{...v,[k]:min},{...v,[k]:max}]),[{}]);
for(const v of [defaults,...combinations]){const r=lab.calc(v);assert.ok(r.text);assert.ok(r.cards.every(c=>Number.isFinite(c.value)));assert.ok(r.bars.every(b=>Number.isFinite(b.value)));configs++;}}
const d1=LABS.debt.calc({debt:500,rate:6,term:5,use:65});const d2=LABS.debt.calc({debt:500,rate:6,term:15,use:65});assert.ok(d1.cards[1].value>d2.cards[1].value);assert.equal(d1.cards[0].value,d2.cards[0].value);
const h1=LABS.housing.calc({income:22000,price:300,down:30,drop:0});const h2=LABS.housing.calc({income:22000,price:300,down:30,drop:50});assert.equal(h1.cards[0].value,h2.cards[0].value);assert.ok(h1.cards[2].value>0);assert.ok(h2.cards[2].value<0);
const r=LABS.risk.calc({down:20,fall:20,cut:15});assert.equal(r.cards[0].value,0);assert.equal(r.cards[1].value,100);assert.ok(r.cards[2].value>200);
for(const saving of [10,35,50]){const b=LABS.balance.calc({share:60,saving,investment:40});assert.ok(Math.abs(b.bars.reduce((n,b)=>n+b.value,0)-100)<1e-9);}
const norm=validateState({version:1,chapter:999,scene:-12,tab:'<script>',records:{'1-1':{choice:2,phase:2,shock:true},'1-2':{choice:99,phase:2},evil:{choice:0,phase:2}},bookmarks:['1-1','1-1','<img src=x>'],labs:{housing:{income:Infinity,drop:999}}});assert.equal(norm.chapter,8);assert.equal(norm.scene,0);assert.equal(norm.tab,'play');assert.equal(Object.keys(norm.records).length,1);assert.equal(norm.bookmarks.length,1);assert.equal(norm.labs.housing.drop,50);assert.equal(norm.labs.housing.income,22000);assert.throws(()=>validateState({version:99}));
const html=fs.readFileSync('index.html','utf8');assert.ok(!html.includes('INLINE_'));assert.ok(!/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i.test(html));
console.log(`PASS: 8 chapters / 27 source sections / ${book?'27 excerpts verified against local book':'27 excerpt references checked; full-text verification skipped (local book not included)'} / ${branches} decision-phase-condition cases / ${configs} lab configurations / debt, mortgage, leverage and accounting invariants / import validation / offline HTML.`);
