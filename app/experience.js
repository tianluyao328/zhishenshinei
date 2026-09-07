const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
let countFrame=0;
function applyChapterTheme(c){
  const t=CHAPTER_THEMES[c.n-1],root=document.documentElement;
  for(const [k,v]of Object.entries({'--accent':t.accent,'--green':t.accent,'--tint-rgb':t.rgb,'--glow-a':t.light,'--glow-b':t.warm,'--map-hue':`${t.hue}deg`,'--chapter-tempo':`${t.tempo}s`}))root.style.setProperty(k,v);
  document.body.dataset.currentChapter=c.n;document.body.dataset.mood=t.key;
  const result=assessDecision(c,sNow(),state.records[sNow().id]);
  document.body.dataset.outcome=result?(result.score<50?'strained':result.score<65?'cautious':'settled'):'open';
}
function atmosphereHTML(c){const t=CHAPTER_THEMES[c.n-1];return `<div class="chapter-atmosphere"><span class="mood-token"><i aria-hidden="true"></i>${t.label}</span><p>${t.emotion}</p><span class="mood-wave" aria-hidden="true">${'<i></i>'.repeat(7)}</span></div>`;}
function cityMotionHTML(){return `<g class="city-motion" aria-hidden="true" pointer-events="none"><path class="city-stream stream-a" d="M226 118Q277 46 329 97"/><path class="city-stream stream-b" d="M436 157Q521 165 477 206"/><path class="city-stream stream-c" d="M357 294Q234 341 181 257"/><ellipse class="city-halo halo-government" cx="350" cy="140" rx="54" ry="25"/><ellipse class="city-halo halo-home" cx="413" cy="254" rx="66" ry="27"/><ellipse class="city-halo halo-factory" cx="174" cy="195" rx="53" ry="24"/><g class="growth-seed"><circle cx="188" cy="108" r="4"/><circle cx="198" cy="91" r="3"/><circle cx="202" cy="75" r="2"/></g></g>`;}
function gradeRingHTML(a,small=false){return `<div class="grade-orbit ${small?'small':''}" style="--grade:${a.color};--score:${a.score}" role="img" aria-label="模型评级 ${a.grade}，${a.label}，${a.score} 分"><svg viewBox="0 0 112 112" aria-hidden="true"><circle class="orbit-track" cx="56" cy="56" r="47"/><circle class="orbit-progress" cx="56" cy="56" r="47" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100-a.score}"/></svg><div><strong>${a.grade}</strong><span><b data-count-to="${a.score}">${a.score}</b> / 100</span></div></div>`;}
function ratingMethodHTML(c,a){const t=CHAPTER_THEMES[c.n-1];return `<details class="rating-method"><summary>为什么是这个评级？</summary><p>本章更看重：${t.focus}。权重按六项指标依次为 ${t.weights.join(' / ')}，可在下方指标中对照。</p><p>得分 = 65 + 3 × 加权平均变化 − 短板扣分，再四舍五入并限制在 0–100。加权变化为 ${round(a.weighted,2)}；任一指标跌幅超过 8 点的部分，每点扣 1.5 分，本次扣 ${round(a.penalty,1)} 分。</p><p>S ≥ 90；A ≥ 80；B ≥ 65；C ≥ 50；D &lt; 50。评级基于本次外部条件下的长期结果，属于教学规则，不是原书结论或现实政策排名。</p></details>`;}
function decisionAssessmentHTML(c,s,r){
  const a=assessDecision(c,s,r);
  if(!a)return `<div class="rating-pending"><span class="pending-orbit" aria-hidden="true"></span><div><b>结局，还需要一点时间。</b><p>推进到第二幕，揭晓最终评级、主要收获与需要补上的代价。</p></div><span class="pending-step">01 <i>→</i> 02</span></div>`;
  return `<section class="decision-assessment grade-${a.grade}" aria-label="本次决策评级与总结" style="--grade:${a.color}"><div class="assessment-main">${gradeRingHTML(a)}<div class="assessment-copy"><div class="eyebrow">YOUR OUTCOME / 本次决策评级</div><h3>${a.headline}</h3><span class="grade-label">${a.grade} · ${a.label}</span><p>${a.summary}</p></div></div><div class="assessment-take"><span>给下一次决策</span><p>${esc(s.transfer)}</p></div>${ratingMethodHTML(c,a)}</section>`;
}
function portfolioHTML(chapter=null,compact=false){
  const a=assessPortfolio(state.records,chapter);if(!a)return '';
  const label=chapter?(a.complete?'本章最终总结':'本章阶段总结'):(a.complete?'全书最终总结':'我的阶段总评');
  return `<section class="portfolio-assessment ${compact?'compact':''}" aria-label="${label}" style="--grade:${a.color}"><div class="portfolio-top">${gradeRingHTML(a,true)}<div><div class="eyebrow">${chapter?'CHAPTER REFLECTION':'YOUR BIG PICTURE'} / ${a.count} OF ${a.total}</div><h3>${label}</h3><span class="grade-label">${a.grade} · ${a.label} <em>${a.complete?'全部长期结果已揭晓':'仅依据已完成情境'}</em></span></div></div><p class="portfolio-summary">${a.summary}</p><div class="portfolio-insights"><div><span>值得保留的经验</span><b>${a.strongest.s.title.replace('\n','')}</b><p>${esc(a.strongest.s.insight)}</p></div><div><span>值得重新检验</span><b>${a.weakest.s.title.replace('\n','')}</b><p>${esc(a.weakest.s.transfer)}</p></div></div><p class="assessment-footnote">总评为 ${a.count} 个已完成情境得分的平均值，各情境独立计算；未完成关卡不计零分。自测与完成度单独记录。${chapter?'':'各章关注重点不同，总评用于个人复盘。'}</p><button class="text-button" data-open-scene="${a.weakest.s.id}">重新检验这一关 →</button></section>`;
}
function assessmentReportHTML(){const a=assessPortfolio(state.records);if(!a)return '';return `<article><small>MODEL REFLECTION / ${a.complete?'全书最终总结':'阶段总评'}</small><h2>${a.grade} · ${a.label} · ${a.score} / 100</h2><p>${a.summary}</p><p><b>值得保留：</b>${esc(a.strongest.s.insight)}</p><p><b>下一步检验：</b>${esc(a.weakest.s.transfer)}</p><p class="muted">仅平均 ${a.count} 个已完成情境的模型得分，未完成关卡不计分，各章权重不同。评级用于学习复盘，不代表真实政策效果。</p></article>`;}
function decisionRatingReportHTML(c,s,r){const a=assessDecision(c,s,r);if(!a)return '<p><b>结局评级：</b>第二幕尚未完成，暂不评级。</p>';return `<p><b>结局评级：</b>${a.grade} · ${a.label} · ${a.score} / 100<br><b>决策总结：</b>${a.summary}</p><small>评分 = 65 + 3 × 加权平均变化 − 短板扣分，取整限制在 0–100。六项权重 ${CHAPTER_THEMES[c.n-1].weights.join('/')}；加权变化 ${round(a.weighted,2)}；任一指标跌幅超过 8 点后，每超 1 点扣 1.5 分，本次扣 ${round(a.penalty,1)}。S ≥90 / A ≥80 / B ≥65 / C ≥50 / D &lt;50。教学规则，非原书结论。</small>`;}
function animateNumbers(scope=document){
  if(motionPreference.matches)return;
  const nodes=[...scope.querySelectorAll('[data-count-to]')].filter(el=>!el.dataset.counted);
  if(!nodes.length)return;
  for(const el of nodes)el.dataset.counted='true';
  const start=performance.now();
  function tick(now){const p=Math.min(1,(now-start)/850),ease=1-(1-p)**3;for(const el of nodes){if(el.isConnected){const target=Number(el.dataset.countTo),from=Number(el.dataset.countFrom||0);el.textContent=String(Math.round(from+(target-from)*ease));}}if(p<1)requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
}
function enhanceExperience(){
  cancelAnimationFrame(countFrame);
  countFrame=requestAnimationFrame(()=>animateNumbers($('#main')));
}
function animateLabBars(previous){
  if(motionPreference.matches)return;
  document.querySelectorAll('.bar-fill').forEach((el,i)=>{const end=el.style.width,start=previous[i]??'0%';if(start!==end)el.animate([{width:start},{width:end}],{duration:280,easing:'cubic-bezier(.2,.7,.2,1)'});});
}
document.addEventListener('pointerdown',e=>{
  const el=e.target.closest('button');
  if(!el||el.disabled||motionPreference.matches||e.button!==0)return;
  const rect=el.getBoundingClientRect(),ripple=document.createElement('span'),size=Math.max(rect.width,rect.height)*1.35;
  ripple.className='press-ripple';ripple.setAttribute('aria-hidden','true');
  ripple.style.cssText=`width:${size}px;height:${size}px;left:${e.clientX-rect.left}px;top:${e.clientY-rect.top}px`;
  el.appendChild(ripple);ripple.addEventListener('animationend',()=>ripple.remove(),{once:true});setTimeout(()=>ripple.remove(),800);
});
document.addEventListener('visibilitychange',()=>document.body.classList.toggle('motion-paused',document.hidden));
