/* Visual direction and transparent teaching-only assessment. No saved-state migration needed. */
const CHAPTER_THEMES = [
  {key:'coordination',accent:'#4d7462',rgb:'77,116,98',warm:'#f0e6d4',tempo:7,label:'协同',emotion:'让分散的力量，慢慢走向共识。',weights:[1,2,2,1,2,2],focus:'协同效果、公共生活与跨界代价'},
  {key:'tradeoff',accent:'#9b6b32',rgb:'155,107,50',warm:'#f3e6d1',tempo:7,label:'权衡',emotion:'今天的收入，和明天的承诺。',weights:[3,2,2,2,1,2],focus:'财力持续性与公共服务的平衡'},
  {key:'flow',accent:'#426f77',rgb:'66,111,119',warm:'#efe3d3',tempo:8,label:'流动',emotion:'借来的时间，需要未来的回响。',weights:[3,2,1,4,1,1],focus:'现金空间与长期偿债韧性'},
  {key:'growth',accent:'#5f6191',rgb:'95,97,145',warm:'#f0e5d6',tempo:6,label:'生长',emotion:'在试错中积累，在竞争中长大。',weights:[2,4,2,2,1,1],focus:'产业活力、持续投入与风险承受'},
  {key:'belonging',accent:'#9b6271',rgb:'155,98,113',warm:'#f4e5d9',tempo:9,label:'安居',emotion:'城市的温度，落在每个人的生活里。',weights:[1,2,4,2,1,4],focus:'居民生活与发展机会的可及性'},
  {key:'pressure',accent:'#9c4d41',rgb:'156,77,65',warm:'#f1e1d4',tempo:6,label:'承压',emotion:'看见脆弱的地方，才能留住缓冲。',weights:[2,1,2,5,1,2],focus:'偿债韧性与冲击中的生活保障'},
  {key:'connection',accent:'#436f8c',rgb:'67,111,140',warm:'#efe5d7',tempo:9,label:'联结',emotion:'每一次流动，都连接着别处的生活。',weights:[2,3,3,1,1,3],focus:'经济活力、居民购买力与机会分配'},
  {key:'transition',accent:'#61704e',rgb:'97,112,78',warm:'#f0e7d3',tempo:10,label:'转型',emotion:'方向之外，还要给改变留出时间。',weights:[2,2,3,2,1,3],focus:'生活改善、适应空间与机会分配'}
];
const GRADE_BANDS = [
  {grade:'S',min:90,label:'多方兼顾',headline:'发展，也留出了余地。',color:'#3f7a5f'},
  {grade:'A',min:80,label:'稳健推进',headline:'让改变，有了更稳的支点。',color:'#3f737b'},
  {grade:'B',min:65,label:'有得有失',headline:'前进的同时，记住这份代价。',color:'#5d6f9b'},
  {grade:'C',min:50,label:'代价突出',headline:'收益之外，压力正在显现。',color:'#946527'},
  {grade:'D',min:0,label:'明显承压',headline:'先找到最薄弱的那一环。',color:'#9a4a3f'}
];
function gradeFor(score){return GRADE_BANDS.find(g=>score>=g.min)||GRADE_BANDS[GRADE_BANDS.length-1];}
function assessDecision(c,s,r){
  if(!r||r.phase!==2)return null;
  const o=s.options[r.choice],theme=CHAPTER_THEMES[c.n-1],values=outcome(c,o,2,r.shock),delta=values.map(v=>v-50);
  const weighted=delta.reduce((n,v,i)=>n+v*theme.weights[i],0)/theme.weights.reduce((a,b)=>a+b,0);
  const worst=Math.min(...delta),penalty=Math.max(0,-worst-8)*1.5;
  const score=clamp(Math.round(65+weighted*3-penalty),0,100),band=gradeFor(score);
  const bestIndex=delta.indexOf(Math.max(...delta)),weakIndex=delta.indexOf(worst);
  const strength=delta[bestIndex]>0?`${M[bestIndex][1]}改善最明显（${signed(delta[bestIndex])}）。`:'这一情景下，没有指标高于初始基线。';
  const cost=worst<0?`${M[weakIndex][1]}是主要代价（${signed(worst)}），需要补上对应的缓冲。`:'没有指标低于基线，但执行成本和适用条件仍需核实。';
  return {score,...band,weighted,penalty,delta,bestIndex,weakIndex,strength,cost,summary:`${strength}${cost}`,focus:theme.focus};
}
function assessPortfolio(records,chapter=null){
  const chapters=chapter?[CHAPTERS[chapter-1]]:CHAPTERS;
  const rows=chapters.flatMap(c=>c.scenes.flatMap(s=>{const r=records[s.id],a=assessDecision(c,s,r);return a?[{c,s,r,a}]:[];}));
  if(!rows.length)return null;
  const total=chapters.reduce((n,c)=>n+c.scenes.length,0),score=Math.round(rows.reduce((n,x)=>n+x.a.score,0)/rows.length);
  const average=M.map((_,i)=>round(rows.reduce((n,x)=>n+x.a.delta[i],0)/rows.length,1));
  const bestIndex=average.indexOf(Math.max(...average)),weakIndex=average.indexOf(Math.min(...average));
  const weakest=rows.reduce((a,b)=>a.a.score<=b.a.score?a:b),strongest=rows.reduce((a,b)=>a.a.score>=b.a.score?a:b);
  const summary=(average[bestIndex]>0?`在已完成的情境中，你的选择平均更有利于${M[bestIndex][1]}。`:'在已完成的情境中，整体表现受到较多约束。')+(average[weakIndex]<0?`${M[weakIndex][1]}承担了较多代价，是下一轮应优先检查的方向。`:'各项指标的平均变化均未低于基线；仍要逐关核查被平均值掩盖的成本。');
  return {score,...gradeFor(score),rows,total,count:rows.length,complete:rows.length===total,average,bestIndex,weakIndex,weakest,strongest,summary};
}
