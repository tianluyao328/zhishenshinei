import * as THREE from 'three';
import { createRiverCurve, LANDMARKS, CAMERA_VIEWS } from './valley/layout.js';
import { loadValleyTextures } from './valley/textures.js';
import { loadHunyuanProps } from './valley/hunyuan.js';
import { buildAtmosphere } from './valley/atmosphere.js';
import { buildTerrain } from './valley/terrain.js';
import { buildArchitecture } from './valley/architecture.js';
import { buildEvolution, CHAPTER_ERAS, CHAPTER_LANDMARKS } from './valley/evolution.js';
import { buildNature } from './valley/nature.js';
import { buildWaterAndEffects } from './valley/water.js';

/* ============================================================================
   Qingchuan Unified A1 3D World — All 8 Chapters / 27 Scenes
   Combines the perfected 1-2 river valley with dynamically growing Chapters 1-8
   districts, 4 live Hunyuan 3D 3.1 hero props + 5 hot-swap slots, CC0 rocks,
   painterly foliage, GTAO, and golden-hour / dusk atmosphere.
   ============================================================================ */

const emphasis = [0xcf874a, 0x76dcd0, 0xc3ccb0];

const mapEffects = [
  [
    ['临江保持生产，清河自行净水。', '维持生产', '下游自行净水', '来水压力延续'],
    ['税收留在临江，净水支出继续落在清河。', '税收留在上游', '需要追加处理', '居民承担水质代价'],
  ],
  [
    ['两县投入治理，新增处理设施和监测点。', '加装处理设施', '启动联合监测', '两县先投入治理'],
    ['监测点已沿河启用，企业与两县共同分担支出。', '企业分担治理', '监测与成本共担', '流域居民受益'],
  ],
  [
    ['高排放企业暂停生产，来水迅速改善。', '高排放设备关停', '来水好转', '水质改善'],
    ['来水更清洁，厂区就业和税收仍承压。', '就业与税收承压', '净水压力减轻', '水质好转，就业承压'],
  ],
];

export async function createRiverScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.8, 1300);
  const riverCurve = createRiverCurve();

  const atmosphere = buildAtmosphere(scene, camera);
  const [textures, hyProps] = await Promise.all([loadValleyTextures(), loadHunyuanProps()]);

  const terrain = buildTerrain(textures);
  scene.add(terrain.group);

  const arch = buildArchitecture(textures, riverCurve, hyProps);
  scene.add(arch.group);

  const evolution = buildEvolution(textures, hyProps);
  scene.add(evolution.group);

  const nature = await buildNature(textures, atmosphere.sunDirUniform);
  scene.add(nature.group);

  const waterSys = buildWaterAndEffects(
    riverCurve,
    arch.chimneyTips,
    atmosphere.sunDirUniform,
    atmosphere.sunColUniform
  );
  scene.add(waterSys.group);

  const stage = document.getElementById('river-stage');
  const stageEyebrow = stage.querySelector('.river-title span');
  const stageHeading = stage.querySelector('.river-title strong');
  const pinLayer = document.getElementById('river-pins');
  const focus = document.getElementById('river-focus');
  const readout = document.getElementById('river-readout');
  const projected = new THREE.Vector3();
  const mouse = new THREE.Vector2();
  const picker = new THREE.Raycaster();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const targetFlowColor = new THREE.Color(0xe6f0df);

  let activeChapter = 1;
  let activeSceneId = '1-2';
  let phase = 0;
  let choice = null;
  let impact = 0;
  let selected = null;
  let revision = 0;
  let width = 1;
  let height = 1;
  let frame = null;
  let activeRenderer = null;
  let pins = [];

  const pinObserver = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      const pin = pins.find(item => item.button === target);
      if (pin && contentRect.width) pin.half = target.offsetWidth * 0.5;
    }
  });

  function rebuildPins(isWatershed, chapterNum) {
    pinObserver.disconnect();
    pinLayer.innerHTML = '';
    const source = isWatershed
      ? Object.entries(LANDMARKS).map(([id, info]) => ({ id, ...info }))
      : (CHAPTER_LANDMARKS[chapterNum] || CHAPTER_LANDMARKS[1]);

    pins = source.map(info => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'river-pin';
      button.dataset.place = info.id;
      const caption = document.createElement('span');
      caption.className = 'pin-caption';
      caption.textContent = info.name;
      const note = document.createElement('span');
      note.className = 'pin-note';
      button.append(caption, note);
      button.addEventListener('click', () => select(info.id));
      button.hidden = true;
      pinLayer.append(button);
      pinObserver.observe(button);
      return {
        id: info.id,
        name: info.name,
        description: info.desc,
        position: info.pos.clone(),
        radius: info.radius,
        button,
        note,
        half: 0,
      };
    });
  }

  function describe() {
    const isWatershed = activeSceneId === '1-2';
    const effect = isWatershed && phase ? mapEffects[choice][phase - 1] : null;
    const annotations = effect ? { plant: effect[1], works: effect[2], homes: effect[3] } : {};
    for (const pin of pins) {
      pin.note.textContent = annotations[pin.id] || '';
      pin.button.setAttribute('aria-pressed', String(pin.id === selected));
    }
    const pin = pins.find(item => item.id === selected);
    const era = CHAPTER_ERAS[activeChapter] || CHAPTER_ERAS[1];
    if (pin) {
      focus.textContent = pin.name;
      readout.textContent = [annotations[pin.id], pin.description].filter(Boolean).join('。');
    } else if (isWatershed) {
      focus.textContent = phase === 2 ? '长期结果' : phase === 1 ? '当期结果' : '从临江到清河';
      readout.textContent = effect?.[0] || '沿河点选化工园、街区和净水厂，或拖动旋转观察河谷。';
    } else {
      focus.textContent = `青川演进 · ${era.label}`;
      readout.textContent = '点选地图地标查看本章机制背景，或切换「全景 / 暮色」自由漫游。';
    }
  }

  function select(id) {
    selected = selected === id ? null : id;
    describe();
  }

  function applySceneContext(chapterNum, sceneId, record) {
    const chChanged = chapterNum !== activeChapter;
    const scChanged = sceneId !== activeSceneId;
    activeChapter = chapterNum || 1;
    activeSceneId = sceneId || '1-2';
    const isWatershed = activeSceneId === '1-2';
    const era = CHAPTER_ERAS[activeChapter] || CHAPTER_ERAS[1];

    evolution.setChapter(activeChapter);
    if (stageEyebrow) stageEyebrow.textContent = isWatershed ? '青川流域' : `CHAPTER 0${activeChapter} · ${era.label}`;
    if (stageHeading) stageHeading.textContent = isWatershed ? '一条河，两本账' : era.title;

    // Show watershed-specific detail buttons on 1-2; show clean focus/overview controls on all chapters
    for (const btn of document.querySelectorAll('[data-river-view="plant"], [data-river-view="downstream"], #river-boundary')) {
      btn.hidden = !isWatershed;
    }
    if (!isWatershed) {
      arch.policy.countyBoundary.visible = false;
      const bKey = document.getElementById('river-boundary-key');
      if (bKey) bKey.hidden = true;
    }

    if (chChanged || scChanged || pins.length === 0) {
      selected = null;
      rebuildPins(isWatershed, activeChapter);
      if (activeRenderer) activeRenderer.shadowMap.needsUpdate = true;
      revision++;
    }

    // Apply 1-2 watershed policy visuals or neutral clean valley for other scenes
    if (isWatershed) {
      showResult(record);
    } else {
      phase = 0;
      choice = null;
      arch.setPolicyVisuals(0, null);
      waterSys.survey.visible = false;
      impact = activeChapter >= 4 ? -0.35 : 0.0;
      targetFlowColor.setHex(0xe6f0df);
      describe();
    }
  }

  function showResult(record) {
    if (activeSceneId !== '1-2') {
      describe();
      return;
    }
    const nextPhase = record?.phase || 0;
    const nextChoice = record?.choice ?? null;
    if (phase === nextPhase && choice === nextChoice) return;
    phase = nextPhase;
    choice = nextChoice;
    revision++;
    selected = null;
    arch.setPolicyVisuals(phase, choice);
    waterSys.survey.visible = phase === 2 && choice === 1;
    impact = phase ? [phase === 2 ? 1.0 : 0.72, phase === 2 ? -0.72 : -0.28, -0.9][choice] : 0;
    targetFlowColor.setHex(phase ? emphasis[choice] : 0xe6f0df);
    if (activeRenderer) activeRenderer.shadowMap.needsUpdate = true;
    describe();
  }

  applySceneContext(1, '1-2', null);

  return {
    scene,
    camera,
    reflect(renderer, time) {
      activeRenderer = renderer;
      if (atmosphere.key.shadow.map && width >= 720) {
        waterSys.reflect(renderer, scene, camera, time, revision, [arch.policy.countyBoundary]);
      } else {
        waterSys.waterMat.uniforms.uMirrorReady.value = 0;
      }
    },
    draw(renderer) {
      activeRenderer = renderer;
      atmosphere.renderWithPost(renderer);
    },
    setMood(mode) {
      atmosphere.applyMood(mode, activeRenderer);
      arch.setMood(mode);
      evolution.setMood(mode);
      revision++;
    },
    getMood() {
      return atmosphere.getMood();
    },
    setChapterScene(chapterNum, sceneId, record) {
      applySceneContext(chapterNum, sceneId, record);
    },
    bookmark(name) {
      if (name === 'chapter') {
        if (activeSceneId === '1-2') {
          const v = CAMERA_VIEWS.valley;
          const t = new THREE.Vector3(...v.at);
          return { target: t, position: t.clone().add(new THREE.Vector3(...v.offset)) };
        }
        const era = CHAPTER_ERAS[activeChapter] || CHAPTER_ERAS[1];
        const t = new THREE.Vector3(...era.view.at);
        return { target: t, position: t.clone().add(new THREE.Vector3(...era.view.offset)) };
      }
      if (name === 'valley' && activeSceneId !== '1-2') {
        const era = CHAPTER_ERAS[activeChapter >= 7 ? 8 : activeChapter] || CHAPTER_ERAS[1];
        const t = new THREE.Vector3(...era.view.at);
        return { target: t, position: t.clone().add(new THREE.Vector3(...era.view.offset)) };
      }
      const view = CAMERA_VIEWS[name];
      if (!view) return null;
      const target = new THREE.Vector3(...view.at);
      return { target, position: target.clone().add(new THREE.Vector3(...view.offset)) };
    },
    setBoundary(enabled) {
      arch.policy.countyBoundary.visible = enabled;
      document.getElementById('river-boundary-key').hidden = !enabled;
    },
    setLabels(enabled) {
      stage.hidden = !enabled;
      pinLayer.hidden = !enabled;
      frame = null;
    },
    resize(w, h, sandbox, dpr = Math.min(devicePixelRatio || 1, 1.75)) {
      width = w;
      height = h;
      frame = sandbox ? null : stage.getBoundingClientRect();
      camera.aspect = w / h;
      const occupied = frame?.height || h;
      camera.fov = THREE.MathUtils.radToDeg(
        Math.atan(Math.tan(THREE.MathUtils.degToRad(20.0)) * h / occupied)
      ) * 2;
      if (frame && frame.width > 10 && frame.height > 10) {
        camera.setViewOffset(w, h, (w - frame.left - frame.right) * 0.5, (h - frame.top - frame.bottom) * 0.5, w, h);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      atmosphere.resize(w, h, dpr);
    },
    pick(x, y) {
      if (!frame || x < frame.left || x > frame.right || y < frame.top || y > frame.bottom) return;
      mouse.set((x * 2) / width - 1, 1 - (y * 2) / height);
      picker.setFromCamera(mouse, camera);
      const hit = pins
        .filter(pin => !pin.button.hidden && picker.ray.distanceToPoint(pin.position) < pin.radius)
        .sort((a, b) => a.position.distanceTo(camera.position) - b.position.distanceTo(camera.position))[0];
      if (hit) select(hit.id);
    },
    showResult,
    render(time, dt) {
      const rm = reduced.matches;
      if (!rm) {
        waterSys.waterMat.uniforms.uTime.value = time;
        waterSys.currentMat.uniforms.uTime.value = time;
        waterSys.smokeMat.uniforms.uTime.value = time;
      }
      const activity = activeSceneId === '1-2' && phase ? [1, phase === 2 ? 0.25 : 0.65, 0][choice] : 0.72;
      waterSys.smokeMat.uniforms.uActivity.value = rm
        ? activity
        : THREE.MathUtils.damp(waterSys.smokeMat.uniforms.uActivity.value, activity, 3.5, dt);
      waterSys.waterMat.uniforms.uImpact.value = rm
        ? impact
        : THREE.MathUtils.damp(waterSys.waterMat.uniforms.uImpact.value, impact, 3.0, dt);
      waterSys.currentMat.uniforms.uColor.value.lerp(targetFlowColor, Math.min(1, 4 * dt));
      waterSys.currentMat.uniforms.uStrength.value = activeSceneId === '1-2' && phase ? 0.80 : 0.20;

      terrain.update(time, rm);
      arch.update(time, dt, rm);
      evolution.update(time, dt, rm);
      nature.update(time, rm);
      atmosphere.update(time, rm);

      if (!frame) return;
      camera.updateMatrixWorld();
      const drawn = [];
      for (const pin of pins) {
        projected.copy(pin.position).project(camera);
        const x = (projected.x * 0.5 + 0.5) * width;
        const y = (0.5 - projected.y * 0.5) * height;
        const detail = ['bridge', 'outfall', 'intake'].includes(pin.id);
        const visible =
          projected.z > -1 && projected.z < 1 &&
          x > frame.left + 30 && x < frame.right - 30 &&
          y > frame.top + 74 && y < frame.bottom - 34 &&
          (!detail || camera.position.distanceTo(pin.position) < 135) &&
          !drawn.some(pt => Math.abs(pt[0] - x) < 92 && Math.abs(pt[1] - y) < 44);
        pin.button.hidden = !visible;
        if (visible) {
          drawn.push([x, y]);
          const labelX = THREE.MathUtils.clamp(x, frame.left + pin.half + 8, frame.right - pin.half - 8);
          pin.button.style.setProperty('--pin-x', Math.round(labelX) + 'px');
          pin.button.style.setProperty('--pin-y', Math.round(y) + 'px');
          pin.button.style.setProperty('--pin-shift', Math.round(labelX - x) + 'px');
        }
      }
    },
  };
}
