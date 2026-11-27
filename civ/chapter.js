/* 青川 · Civ chapter state: all 8 chapters / 27 scenes */
(function () {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const STORE = 'qingchuan-civ-v1';
  const icons = ['财','活','生','韧','态','机'];
  const classes = ['gold','prod','food','science','eco','culture'];
  const pad = n => String(n).padStart(2, '0');
  let state = {version: 1, chapter: 1, scene: 1, records: {}, labs: {}, quizzes: {}};
  try {
    const raw = JSON.parse(localStorage.getItem(STORE));
    if (raw && raw.version === 1) {
      state.chapter = Math.min(8, Math.max(1, Math.trunc(Number(raw.chapter)) || 1));
      state.scene = Math.min(CHAPTERS[state.chapter - 1].scenes.length - 1, Math.max(0, Math.trunc(Number(raw.scene)) || 0));
      if (raw.records && typeof raw.records === 'object') state.records = raw.records;
      if (raw.labs && typeof raw.labs === 'object') state.labs = raw.labs;
      if (raw.quizzes && typeof raw.quizzes === 'object') state.quizzes = raw.quizzes;
    }
  } catch (e) {}
  const cNow = () => CHAPTERS[state.chapter - 1];
  const sNow = () => cNow().scenes[state.scene];
  const recNow = () => state.records[sNow().id];
  let selection = null;

  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }
  function valuesFor() {
    const c = cNow(), s = sNow(), r = recNow();
    if (r) return outcome(c, s.options[r.choice], r.phase, false);
    if (selection !== null) return outcome(c, s.options[selection], 1, false);
    return [50, 50, 50, 50, 50, 50];
  }
  function yields(vals) {
    $('#yields').innerHTML = M.map((m, i) => `<div class="yield" title="${esc(m[1])}：${esc(m[2])}"><span class="hexicon ${classes[i]}">${icons[i]}</span><b>${vals[i]}</b></div>`).join('');
  }

  function render() {
    const c = cNow(), s = sNow(), r = recNow();
    const selected = r ? r.choice : selection;
    document.body.dataset.scene = s.id;
    document.body.classList.add('river-ready');
    $('#open-sandbox').textContent = '沉浸查看';
    $('#ch-kicker').textContent = `CHAPTER ${pad(c.n)} / 08 · ${c.short}`;
    $('#ch-turn').textContent = `第 ${pad(c.n)} 章`;
    $('#ch-role').innerHTML = '你的角色 / ' + esc(s.role);
    $('#ch-title').innerHTML = esc(s.title).replace(/\n/g, '<br>');
    $('#ch-brief').textContent = s.brief;
    $('#ch-facts').innerHTML = s.facts.map(f => `<span class="ch-fact">${esc(f)}</span>`).join('');
    const years = [1994, 1998, 2004, 2010, 2014, 2017, 2020, 2024];
    $('#civmarker').innerHTML = `<i></i>第 ${pad(c.n)} 章 · ${esc(c.short)} / ${years[c.n - 1] || 1994} · 青川<i></i>`;
    $('#city-chapter').textContent = c.short;
    $('#civ-scenes').innerHTML = c.scenes.map((sc, i) => `<button class="civ-scene ${i === state.scene ? 'active' : ''} ${state.records[sc.id] ? 'done' : ''}" data-scene="${i}" title="${esc(sc.title.replace(/\n/g, ' '))}" aria-label="第${i + 1}节 ${esc(sc.title.replace(/\n/g, ' '))}">${i + 1}</button>`).join('');
    $('#policies').innerHTML = s.options.map((o, i) => `<button type="button" class="policy ${selected === i ? 'sel' : ''}" data-i="${i}" aria-pressed="${selected === i}"><span class="seal">${'ABC'[i]}</span><span><b>${esc(o.name)}</b><small>${esc(o.action)}</small></span></button>`).join('');
    const btn = $('#execute');
    if (r) { btn.disabled = false; btn.textContent = '回看你的结果 →'; }
    else if (selection !== null) { btn.disabled = false; btn.textContent = '执行这个决策 →'; }
    else { btn.disabled = true; btn.textContent = '先选择一个方案'; }
    yields(valuesFor());
    window.CIV_VIEW = {chapter: c.n, sceneId: s.id, record: r};
    window.CivCity?.setView(window.CIV_VIEW);
  }

  function renderNav() {
    $('#civ-nav-list').innerHTML = CHAPTERS.map(ch => `<section class="nav-ch">
      <div class="nav-ch-head"><b>${pad(ch.n)}</b><div><span>${esc(ch.short)}</span><em>${esc(ch.title.replace('总结：', ''))}</em></div><small>${ch.scenes.length} 个情境</small></div>
      <div class="nav-scenes">${ch.scenes.map((sc, i) => `<button class="nav-scene ${ch.n === state.chapter && i === state.scene ? 'active' : ''} ${state.records[sc.id] ? 'done' : ''}" data-ch="${ch.n}" data-sc="${i}"><b>${esc(sc.id)}</b><span>${esc(sc.title.replace(/\n/g, ' '))}</span><small>${state.records[sc.id] ? (state.records[sc.id].phase === 2 ? '已看长期' : '已选当期') : '未进入'}</small></button>`).join('')}</div>
    </section>`).join('');
  }

  function select(i) {
    const restoreFocus = document.activeElement?.dataset.i === String(i);
    if (recNow()) { delete state.records[sNow().id]; save(); }
    selection = i;
    $('#report').hidden = true;
    render();
    if (restoreFocus) $(`.policy[data-i="${i}"]`).focus({preventScroll: true});
  }

  let cutTimer = 0;
  function showChapterCut(c) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = $('#civ-cut');
    $('#cut-num').textContent = pad(c.n);
    $('#cut-kicker').textContent = `CHAPTER ${pad(c.n)} / 08 · ${c.part}`;
    $('#cut-title').textContent = c.short;
    $('#cut-sub').textContent = c.title.replace('总结：', '');
    el.hidden = false;
    el.classList.remove('show');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
    clearTimeout(cutTimer);
    cutTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.hidden = true; }, 340);
    }, 1250);
  }

  function setScene(ch, sc) {
    const oldChapter = state.chapter;
    state.chapter = Math.min(8, Math.max(1, Number(ch) || 1));
    state.scene = Math.max(0, Math.min(cNow().scenes.length - 1, Number(sc) || 0));
    selection = null;
    save(); render();
    if (state.chapter !== oldChapter) showChapterCut(cNow());
    $('#civ-nav').hidden = true;
    $('#report').hidden = true;
    $('#lab-view').hidden = true;
    $('#learn-view').hidden = true;
    if (!$('#civ-sandbox').hidden) closeSandbox();
    document.querySelector('.chapter-panel').scrollTop = 0;
  }

  function showReport() {
    const c = cNow(), s = sNow(), r = recNow();
    const ph = r.phase;
    const o = s.options[r.choice];
    const vals = outcome(c, o, ph, false), delta = effect(c, o, ph, false);
    $('#rep-eyebrow').textContent = ph === 2 ? 'THE LONG VIEW / 长期回看' : 'DECISION REPORT / 当期反馈';
    $('#rep-title').textContent = o.name;
    $('#rep-phase').textContent = ph === 2 ? '第二幕 · 长期结果' : '第一幕 · 当期结果';
    $('#rep-story').textContent = ph === 2 ? o.future : o.immediate;
    $('#rep-who').textContent = o.who;
    $('#rep-metrics').innerHTML = M.map((m, i) => `<div class="rep-metric"><span>${esc(m[1])}</span><b>${vals[i]}</b><em class="${delta[i] >= 0 ? 'pos' : 'neg'}">${delta[i] > 0 ? '+' : ''}${delta[i]}</em><i style="width:${Math.max(0, Math.min(100, vals[i]))}%"></i></div>`).join('');
    $('#rep-advance').textContent = ph === 2 ? '下一个情境 →' : '让时间向前走 →';
    $('#report').setAttribute('aria-modal', String(!document.body.classList.contains('river-ready')));
    $('#report').hidden = false;
  }

  function execute() {
    const r = recNow();
    if (r) { showReport(); return; }
    if (selection === null) return;
    state.records[sNow().id] = {choice: selection, phase: 1};
    selection = null;
    save(); render(); showReport();
  }

  function advance() {
    const r = recNow();
    if (!r) return;
    if (r.phase === 1) {
      r.phase = 2;
      save(); render(); showReport();
    } else {
      $('#report').hidden = true;
      nextScene();
    }
  }

  function nextScene() {
    const c = cNow();
    if (state.scene < c.scenes.length - 1) setScene(c.n, state.scene + 1);
    else if (c.n < 8) setScene(c.n + 1, 0);
    else { $('#report').hidden = true; }
  }

  function reset() {
    delete state.records[sNow().id];
    selection = null; save(); $('#report').hidden = true; render();
  }

  function openNav() { renderNav(); $('#civ-nav').hidden = false; }
  function closeNav() { $('#civ-nav').hidden = true; }

  $('#policies').addEventListener('click', e => { const el = e.target.closest('.policy'); if (el) select(+el.dataset.i); });
  $('#execute').addEventListener('click', execute);
  $('#rep-advance').addEventListener('click', advance);
  $('#rep-reset').addEventListener('click', reset);
  $('#rep-close').addEventListener('click', () => { $('#report').hidden = true; });
  $('#civ-scenes').addEventListener('click', e => { const el = e.target.closest('.civ-scene'); if (el) setScene(cNow().n, +el.dataset.scene); });
  $('#civ-nav-list').addEventListener('click', e => { const el = e.target.closest('.nav-scene'); if (el) setScene(+el.dataset.ch, +el.dataset.sc); });
  $('#open-nav').addEventListener('click', openNav);
  $('#open-river').addEventListener('click', () => setScene(1, 1));
  $('#close-nav').addEventListener('click', closeNav);
  $('#civ-nav').addEventListener('click', e => { if (e.target === $('#civ-nav')) closeNav(); });

  /* ---------- labs ---------- */
  function labValues() {
    const type = cNow().lab, cfg = LABS[type];
    if (!state.labs[type]) state.labs[type] = Object.fromEntries(cfg.inputs.map(([k,,,,d]) => [k, d]));
    return state.labs[type];
  }
  function fmt(n) { return Number(n).toLocaleString('zh-CN', {maximumFractionDigits: 1}); }
  function renderLabResults() {
    const cfg = LABS[cNow().lab], v = labValues(), r = cfg.calc(v);
    const max = Math.max(1, ...r.bars.map(b => Math.abs(b.value)));
    $('#lab-results').innerHTML = `<div class="lab-cards">${r.cards.map(a => `<div class="lab-card ${a.bad ? 'bad' : ''}"><div class="lv">${esc(a.label)}</div><div class="lb">${fmt(a.value)}</div><div class="lu">${esc(a.unit)}</div><div class="ln">${esc(a.note)}</div></div>`).join('')}</div>
      <div class="lab-bars">${r.bars.map(b => `<div class="lab-bar-row"><span>${esc(b.name)}</span><div class="lab-bar-bed"><i style="width:${Math.abs(b.value) / max * 100}%;background:${b.value < 0 ? '#aa6250' : b.color}"></i></div><span>${fmt(b.value)}</span></div>`).join('')}</div>
      <p class="lab-text">${esc(r.text)}</p>`;
    for (const [k,,,,,unit] of cfg.inputs) {
      const out = document.getElementById('lab-out-' + k);
      if (out) out.innerHTML = `${fmt(v[k])}<small>${esc(unit)}</small>`;
    }
  }
  function openLab() {
    const cfg = LABS[cNow().lab], v = labValues();
    $('#lab-kicker').textContent = `MECHANISM LAB / 第 ${cNow().n} 个实验`;
    $('#lab-title').textContent = cfg.title;
    $('#lab-intro').textContent = cfg.intro;
    $('#lab-formula').innerHTML = '<b>公开公式：</b>' + esc(cfg.formula);
    $('#lab-limit').innerHTML = '<b>适用边界：</b>' + esc(cfg.limit);
    $('#lab-controls').innerHTML = cfg.inputs.map(([k,label,min,max,,unit]) => `<div class="lab-control"><label for="lab-${k}"><span>${esc(label)}</span><output id="lab-out-${k}" for="lab-${k}">${fmt(v[k])}<small>${esc(unit)}</small></output></label><input id="lab-${k}" data-lab-key="${k}" type="range" min="${min}" max="${max}" step="${max > 1000 ? 500 : 1}" value="${v[k]}"><div class="lab-ends"><span>${min}</span><span>${max}</span></div></div>`).join('');
    $('#lab-view').hidden = false;
    renderLabResults();
  }
  function closeLab() { $('#lab-view').hidden = true; }

  /* ---------- learn ---------- */
  function openLearn() {
    const c = cNow(), pick = state.quizzes[c.n], q = c.quiz;
    $('#learn-kicker').textContent = `FIELD NOTES / 第 ${pad(c.n)} 章`;
    $('#learn-title').textContent = c.short;
    $('#learn-body').innerHTML = `<p class="learn-summary">${esc(c.summary)}</p>
      <div class="learn-grid">${c.scenes.map(s => `<article class="learn-note"><h3>${esc(s.id)} · ${esc(s.title.replace(/\n/g, ' '))}</h3><p>${esc(s.insight)}</p><p style="margin-top:6px;color:#6f7b6c">${esc(s.transfer)}</p></article>`).join('')}</div>
      <section class="learn-quiz"><div class="eyebrow" style="font:8px/1 'SF Mono',monospace;letter-spacing:.16em;color:#8b6b3e;margin-bottom:7px">CHECK YOUR UNDERSTANDING / 试着解释</div><h3>${esc(q.q)}</h3>
        ${q.a.map((a, i) => `<button class="learn-answer ${pick === i ? (i === q.correct ? 'right' : 'wrong') : ''}" data-quiz="${i}">${'ABC'[i]} · ${esc(a)}</button>`).join('')}
        ${pick !== undefined ? `<p class="learn-feedback"><b>${pick === q.correct ? '✓ 抓住了这个区别。' : '再检查一下推理。'}</b> ${esc(pick === q.correct ? q.why : '可以回看上面的章节精华，或到机制实验中改变条件，再选择一次。')}</p>` : ''}
      </section>
      <p class="civ-sheet-intro" style="margin:14px 0 0;font-size:9px;color:#7b7f6d">来源：兰小欢《置身事内：中国政府与经济发展》（2021）· 原书章节：${esc(c.title)} · 游戏数值为教学简化。</p>`;
    $('#learn-view').hidden = false;
  }
  function closeLearn() { $('#learn-view').hidden = true; }

  /* ---------- sandbox ---------- */
  function renderSandbox() {
    const c = cNow(), vals = valuesFor();
    $('#sb-civ-title').textContent = c.short;
    $('#sb-civ-metrics').innerHTML = M.map((m, i) => `<div class="sb-civ-metric"><span>${esc(m[1])}</span><b>${vals[i]}</b><i style="width:${vals[i]}%"></i></div>`).join('');
  }
  function openSandbox() {
    if (!window.CivCity) return;
    closeLab(); closeLearn();
    $('#report').hidden = true; $('#civ-nav').hidden = true;
    document.body.classList.add('civ-sandbox-mode');
    $('#civ-sandbox').hidden = false;
    $('.sb-civ-hint').textContent = sNow().id === '1-2' ? '左键旋转 · 右键平移 · 滚轮放大指针位置' : '拖动旋转 · 滚轮缩放 · 点击右上角退出';
    window.CivCity?.setSandbox(true);
    renderSandbox();
  }
  function closeSandbox() {
    document.body.classList.remove('civ-sandbox-mode');
    $('#civ-sandbox').hidden = true;
    window.CivCity?.setSandbox(false);
    setRotation(false);
  }
  let rotating = false;
  function setRotation(enabled) {
    rotating = enabled;
    if (window.CivCity) window.CivCity.setAutoRotate(rotating);
    $('#sb-rotate').textContent = rotating ? '停止旋转' : '自动旋转';
  }
  $('#sb-rotate').addEventListener('click', () => setRotation(!rotating));
  $('#sb-close').addEventListener('click', closeSandbox);

  $('#open-lab').addEventListener('click', () => { closeSandbox(); openLab(); });
  $('#open-learn').addEventListener('click', () => { closeSandbox(); openLearn(); });
  $('#open-sandbox').addEventListener('click', openSandbox);
  $('#lab-close').addEventListener('click', closeLab);
  $('#learn-close').addEventListener('click', closeLearn);
  $('#lab-view').addEventListener('click', e => { if (e.target === $('#lab-view')) closeLab(); });
  $('#learn-view').addEventListener('click', e => { if (e.target === $('#learn-view')) closeLearn(); });
  $('#lab-controls').addEventListener('input', e => {
    const el = e.target.closest('input[data-lab-key]');
    if (!el) return;
    const v = labValues();
    v[el.dataset.labKey] = Number(el.value);
    save(); renderLabResults();
  });
  $('#learn-body').addEventListener('click', e => {
    const el = e.target.closest('[data-quiz]');
    if (!el) return;
    state.quizzes[cNow().n] = +el.dataset.quiz;
    save(); openLearn();
  });

  render();
})();
