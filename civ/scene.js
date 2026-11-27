import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRiverScene } from './river.js';

/* ============================================================================
   青川 · Unified A1 Warm Painterly Miniature 3D Engine (All 8 Chapters)
   Replaces the legacy hex split so every single chapter & scene lives inside
   one cohesive, growing 3D Qingchuan river valley & modern city.
   ============================================================================ */

const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.09;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
document.querySelector('#scene').appendChild(renderer.domElement);

const dummyCamera = new THREE.PerspectiveCamera(34, W / H, 0.8, 1300);
const controls = new OrbitControls(dummyCamera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = true;
controls.zoomToCursor = true;
controls.minDistance = 34;
controls.maxDistance = 380;
controls.minPolarAngle = 0.40;
controls.maxPolarAngle = 1.36;
controls.maxTargetRadius = 155;
controls.autoRotateSpeed = 0.5;
controls.cursor.set(0, 6, 0);

const loading = document.querySelector('#loading');
const intro = document.querySelector('#civ-intro');
const viewButtons = [...document.querySelectorAll('[data-river-view]')];
const boundaryButton = document.getElementById('river-boundary');
const moodButton = document.getElementById('river-mood');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let latestView = window.CIV_VIEW || { chapter: 1, sceneId: '1-2', record: null };
let world = null;
let lastChapter = null;
let lastSceneId = null;
let sandbox = document.body.classList.contains('civ-sandbox-mode');
let lastFrame = performance.now();
let cameraMove = null;
let press = null;

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, innerWidth < 940 ? 1.35 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  if (world) world.resize(innerWidth, innerHeight, sandbox, dpr);
}

function focusWorld(name, animate = true) {
  const next = world?.bookmark(name);
  if (!next) return;
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.riverView === name || (name === 'chapter' && button.dataset.riverView === 'valley')));
  }
  if (!animate || reduceMotion.matches) {
    cameraMove = null;
    world.camera.position.copy(next.position);
    controls.target.copy(next.target);
    controls.update();
    return;
  }
  cameraMove = {
    start: performance.now(),
    from: world.camera.position.clone(),
    at: controls.target.clone(),
    ...next,
  };
}

function applyView(view, animateCamera = true) {
  latestView = view;
  if (intro) intro.classList.add('hide');
  if (!world) return;

  const chapterChanged = view.chapter !== lastChapter || view.sceneId !== lastSceneId;
  world.setChapterScene(view.chapter, view.sceneId, view.record);
  world.setLabels(!sandbox);
  resize();
  if (chapterChanged) {
    focusWorld('chapter', animateCamera && lastChapter !== null);
    lastChapter = view.chapter;
    lastSceneId = view.sceneId;
  }
  renderer.shadowMap.needsUpdate = true;
}

window.CivCity = {
  setView(view) { applyView(view, true); },
  setSandbox(enabled) {
    if (sandbox === enabled) return;
    sandbox = enabled;
    if (!world) return;
    world.setLabels(!sandbox);
    resize();
  },
  setAutoRotate(enabled) { controls.autoRotate = enabled; controls.update(); },
  setRiverMood(mode) {
    if (!world) return;
    const next = mode || (world.getMood() === 'dusk' ? 'day' : 'dusk');
    world.setMood(next);
    if (moodButton) {
      moodButton.setAttribute('aria-pressed', String(next === 'dusk'));
      moodButton.textContent = next === 'dusk' ? '暖阳' : '暮色';
    }
  },
  focusRiver(name) { focusWorld(name, false); },
  setCamera(pos, tgt) {
    if (!world) return;
    cameraMove = null;
    world.camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(tgt[0], tgt[1], tgt[2]);
    controls.update();
  },
};

for (const button of viewButtons) {
  button.addEventListener('click', () => focusWorld(button.dataset.riverView));
}
if (boundaryButton) {
  boundaryButton.addEventListener('click', () => {
    const enabled = boundaryButton.getAttribute('aria-pressed') !== 'true';
    boundaryButton.setAttribute('aria-pressed', String(enabled));
    world?.setBoundary(enabled);
  });
}
if (moodButton) moodButton.addEventListener('click', () => window.CivCity.setRiverMood());

controls.addEventListener('start', () => { cameraMove = null; });
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.isPrimary && event.button === 0) press = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener('pointerup', event => {
  if (world && press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5) {
    world.pick(event.clientX, event.clientY);
  }
  press = null;
});
renderer.domElement.addEventListener('pointercancel', () => { press = null; });
window.addEventListener('resize', resize);

// Boot the unified A1 Qingchuan 3D World immediately
loading.textContent = '青川 / 正在载入三维世界';
loading.classList.remove('hide');
window.__READY__ = false;

createRiverScene().then(result => {
  world = result;
  controls.object = world.camera;
  applyView(latestView, false);
  renderer.shadowMap.needsUpdate = true;
}).catch(error => {
  loading.textContent = '三维场景载入失败 · 请刷新重试';
  setTimeout(() => loading.classList.add('hide'), 2500);
  console.error('青川三维场景加载失败', error);
});

function frame(t) {
  const dt = Math.max(0, Math.min(0.06, (t - lastFrame) / 1000));
  lastFrame = t;
  if (world) {
    if (cameraMove) {
      const progress = Math.min(1, Math.max(0, (t - cameraMove.start) / 760));
      const eased = progress * progress * (3 - 2 * progress);
      world.camera.position.lerpVectors(cameraMove.from, cameraMove.position, eased);
      controls.target.lerpVectors(cameraMove.at, cameraMove.target, eased);
      if (progress === 1) cameraMove = null;
    }
    controls.update(dt);
    world.render(t / 1000, dt);
    world.reflect(renderer, t / 1000);
    world.draw(renderer);
    if (!window.__READY__) {
      loading.classList.add('hide');
      window.__READY__ = true;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
