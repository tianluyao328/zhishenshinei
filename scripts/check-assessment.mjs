import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const ctx=vm.createContext({});
vm.runInContext(['content','engine','assessment'].map(x=>fs.readFileSync(`app/${x}.js`,'utf8')).join('\n')+'\nglobalThis.api={CHAPTERS,CHAPTER_THEMES,assessDecision,assessPortfolio,gradeFor};',ctx);
const {CHAPTERS,CHAPTER_THEMES,assessDecision,assessPortfolio,gradeFor}=ctx.api;
assert.equal(new Set(CHAPTER_THEMES.map(x=>x.key)).size,8);
assert.equal(new Set(CHAPTER_THEMES.map(x=>x.accent)).size,8);
assert.ok(CHAPTER_THEMES.every(x=>x.weights.length===6&&x.weights.every(w=>w>0)));
assert.equal(gradeFor(90).grade,'S');assert.equal(gradeFor(89).grade,'A');
assert.equal(gradeFor(80).grade,'A');assert.equal(gradeFor(79).grade,'B');
assert.equal(gradeFor(65).grade,'B');assert.equal(gradeFor(64).grade,'C');
assert.equal(gradeFor(50).grade,'C');assert.equal(gradeFor(49).grade,'D');
let count=0;const reached=new Set(),records={};
for(const c of CHAPTERS)for(const s of c.scenes){
  assert.equal(assessDecision(c,s,null),null);
  assert.equal(assessDecision(c,s,{choice:0,phase:1,shock:true}),null);
  for(let choice=0;choice<3;choice++){
    const baseline=assessDecision(c,s,{choice,phase:2,shock:false});
    const stressed=assessDecision(c,s,{choice,phase:2,shock:true});
    assert.ok(stressed.score<=baseline.score,`Stress incorrectly improves ${s.id}/${choice}`);
    for(const a of [baseline,stressed]){assert.ok(Number.isInteger(a.score)&&a.score>=0&&a.score<=100);assert.ok(a.summary&&a.focus&&a.headline);reached.add(a.grade);count++;}
  }
  records[s.id]={choice:1,phase:2,shock:false};
}
assert.equal(reached.size,5);
assert.equal(assessPortfolio({}),null);
assert.equal(assessPortfolio({'1-1':{choice:1,phase:1,shock:false}}),null);
const single=assessPortfolio({'1-1':records['1-1'],'1-2':{choice:0,phase:1,shock:false}});
assert.equal(single.count,1);assert.equal(single.total,27);assert.equal(single.complete,false);
assert.equal(single.score,assessDecision(CHAPTERS[0],CHAPTERS[0].scenes[0],records['1-1']).score);
const before=JSON.stringify(records),all=assessPortfolio(records);
assert.equal(all.count,27);assert.equal(all.complete,true);assert.equal(JSON.stringify(records),before);
assert.equal(all.score,Math.round(all.rows.reduce((n,x)=>n+x.a.score,0)/27));
for(const c of CHAPTERS){const a=assessPortfolio(records,c.n);assert.equal(a.count,c.scenes.length);assert.equal(a.total,c.scenes.length);assert.equal(a.complete,true);}
records['1-1']={choice:0,phase:2,shock:true};assert.equal(assessPortfolio(records).count,27);
console.log(`PASS: ${count} final outcomes, all S–D bands, stress monotonicity, provisional exclusion, chapter weights, partial/full summaries, retry replacement and read-only calculation.`);
