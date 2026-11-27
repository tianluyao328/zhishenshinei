import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/* ============================================================================
   Tencent Hunyuan 3D 3.1 Hero Asset Loader & Normalizer
   Loads the 4 existing GLBs (barge, truck, crane, sampan) PLUS automatically
   hot-swaps in the 5 upcoming web-generated GLBs (bus, excavator, ev,
   containership, tricycle) the moment they are added to civ/assets/hunyuan/.
   ============================================================================ */

const loader = new GLTFLoader();

async function loadOne(id, url) {
  const embedded = document.getElementById(id)?.textContent.trim();
  let gltf;
  try {
    if (embedded) {
      const bytes = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(embedded)
        : Uint8Array.from(atob(embedded), ch => ch.charCodeAt(0));
      gltf = await loader.parseAsync(bytes.buffer, '');
    } else if (location.protocol !== 'file:') {
      gltf = await loader.loadAsync(url);
    } else {
      return null;
    }
  } catch {
    return null;
  }
  return gltf.scene;
}

function normalizeModel(rawScene, { targetLength, targetHeight, yaw = 0, sinkY = 0 }) {
  const wrapper = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.add(rawScene);
  wrapper.add(pivot);

  rawScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawScene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  rawScene.position.set(-center.x, -box.min.y, -center.z);

  const scale = targetHeight
    ? targetHeight / Math.max(0.001, size.y)
    : targetLength / Math.max(0.001, size.x, size.z);

  pivot.scale.setScalar(scale);
  pivot.rotation.y = yaw;
  pivot.position.y = -sinkY;

  rawScene.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.roughness !== undefined) m.roughness = Math.max(m.roughness, 0.58);
        if (m.metalness !== undefined) m.metalness = Math.min(m.metalness, 0.45);
        if (m.map) m.map.anisotropy = 4;
      }
    }
  });

  return wrapper;
}

export async function loadHunyuanProps() {
  const [
    rawBarge, rawTruck, rawCrane, rawSampan,
    rawBus, rawExcavator, rawEv, rawContainerShip, rawTricycle,
    rawLamp, rawBarrier, rawBench, rawBarrel,
  ] = await Promise.all([
    loadOne('hy-barge',         './assets/hunyuan/opt/barge.glb'),
    loadOne('hy-truck',         './assets/hunyuan/opt/truck.glb'),
    loadOne('hy-crane',         './assets/hunyuan/opt/crane.glb'),
    loadOne('hy-sampan',        './assets/hunyuan/opt/sampan.glb'),
    loadOne('hy-bus',           './assets/hunyuan/opt/bus.glb'),
    loadOne('hy-excavator',     './assets/hunyuan/opt/excavator.glb'),
    loadOne('hy-ev',            './assets/hunyuan/opt/ev.glb'),
    loadOne('hy-containership', './assets/hunyuan/opt/containership.glb'),
    loadOne('hy-tricycle',      './assets/hunyuan/opt/tricycle.glb'),
    // Free CC0 Poly Haven architectural street props
    loadOne('ph-street-lamp',   './assets/ph/street_lamp.glb'),
    loadOne('ph-road-barrier',  './assets/ph/road_barrier.glb'),
    loadOne('ph-bench',         './assets/ph/bench.glb'),
    loadOne('ph-barrel',        './assets/ph/barrel.glb'),
  ]);

  let streetLamp = null;
  if (rawLamp) {
    // Mount the ornate Poly Haven cast-iron lantern head cleanly atop a tall tapered streetlamp post!
    streetLamp = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a312e, roughness: 0.52, metalness: 0.55 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.55, 8), ironMat);
    base.position.y = 0.275; base.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 3.3, 8), ironMat);
    pole.position.y = 1.95; pole.castShadow = true;
    const head = normalizeModel(rawLamp, { targetHeight: 1.45, yaw: 0, sinkY: 0 });
    head.position.set(0, 2.85, 0);
    head.traverse(o => {
      if (o.isMesh && o.material && /glass/i.test(o.material.name || '')) {
        o.material = new THREE.MeshStandardMaterial({
          color: 0xfff0c4,
          emissive: new THREE.Color(0xffc864),
          emissiveIntensity: 0.72,
          roughness: 0.25,
        });
      }
    });
    streetLamp.add(base, pole, head);
  }

  return {
    barge:         rawBarge         ? normalizeModel(rawBarge,         { targetLength: 11.4, yaw: Math.PI * 0.5, sinkY: 0.72 }) : null,
    truck:         rawTruck         ? normalizeModel(rawTruck,         { targetLength: 4.5,  yaw: 0,             sinkY: 0.02 }) : null,
    crane:         rawCrane         ? normalizeModel(rawCrane,         { targetHeight: 8.2,  yaw: Math.PI * 0.35, sinkY: 0.05 }) : null,
    sampan:        rawSampan        ? normalizeModel(rawSampan,        { targetLength: 5.6,  yaw: 0,             sinkY: 0.32 }) : null,
    // 5 web-generated Hunyuan 3D GLBs — calibrated scale, heading & waterline grounding
    bus:           rawBus           ? normalizeModel(rawBus,           { targetLength: 4.9,  yaw: 0,             sinkY: 0.02 }) : null,
    excavator:     rawExcavator     ? normalizeModel(rawExcavator,     { targetLength: 6.4,  yaw: 0,             sinkY: 0.04 }) : null,
    ev:            rawEv            ? normalizeModel(rawEv,            { targetLength: 6.0,  yaw: 0,             sinkY: 0.0 }) : null,
    containership: rawContainerShip ? normalizeModel(rawContainerShip, { targetLength: 26.0, yaw: Math.PI * 0.5, sinkY: 2.45 }) : null,
    tricycle:      rawTricycle      ? normalizeModel(rawTricycle,      { targetLength: 3.5,  yaw: 0,             sinkY: 0.02 }) : null,
    // Free CC0 Poly Haven 3D street & industrial props
    streetLamp,
    roadBarrier:   rawBarrier       ? normalizeModel(rawBarrier,       { targetLength: 2.5,  yaw: 0,             sinkY: 0.02 }) : null,
    bench:         rawBench         ? normalizeModel(rawBench,         { targetLength: 2.0,  yaw: 0,             sinkY: 0.02 }) : null,
    barrel:        rawBarrel        ? normalizeModel(rawBarrel,        { targetHeight: 1.05, yaw: 0,             sinkY: 0.01 }) : null,
  };
}
