import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createGoldenEnvMap } from './textures.js';

/* ============================================================================
   A1 Cinematic Golden-Hour Atmosphere, Sky Dome, Dual Moods (暖阳 / 暮色),
   Procedural PMREM IBL & Subtle Painterly Post-Processing Pipeline
   ============================================================================ */

const A1GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWarmth: { value: 0.08 },
    uVignette: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uWarmth;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 c = texel.rgb;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // Subtle warm amber highlights + cool slate-teal shadows (Tiny Glade painterly split-tone)
      vec3 shadowTint = vec3(0.94, 0.99, 1.04);
      vec3 highTint   = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.45, 1.0 - uWarmth * 0.55);
      c *= mix(shadowTint, highTint, smoothstep(0.12, 0.82, luma));
      // Gentle filmic contrast & saturation polish
      vec3 gray = vec3(dot(c, vec3(0.299, 0.587, 0.114)));
      c = mix(gray, c, 1.08);
      // Soft atmospheric corner vignette
      vec2 d = (vUv - 0.5) * vec2(1.15, 1.0);
      float vig = 1.0 - smoothstep(0.38, 0.88, length(d)) * uVignette;
      gl_FragColor = vec4(c * vig, texel.a);
    }
  `,
};

const MOODS = {
  day: {
    bg: 0xc9d8cd,
    fog: 0xbecfc3,
    fogDensity: 0.00235,
    skyZenith: 0x4c829b,
    skyMid: 0xaac8c2,
    skyHorizon: 0xf7e1b2,
    sunCol: 0xffe4aa,
    sunIntensity: 3.45,
    // Front-left golden afternoon sun: illuminates front facades of factory, residences, bridge & foliage!
    sunPos: [-140, 82, 68],
    hemiSky: 0xd8ecf5,
    hemiGround: 0x6f6c52,
    hemiIntensity: 1.08,
    fillCol: 0x99c2d6,
    fillIntensity: 0.58,
    bloomStrength: 0.20,
    bloomThreshold: 0.88,
    warmth: 0.09,
    vignette: 0.20,
    exposure: 1.09,
  },
  dusk: {
    bg: 0x8ea0a3,
    fog: 0x9c998d,
    fogDensity: 0.00275,
    skyZenith: 0x26425d,
    skyMid: 0x768f99,
    skyHorizon: 0xf2aa6c,
    sunCol: 0xffb36c,
    sunIntensity: 3.15,
    sunPos: [-155, 48, 56],
    hemiSky: 0x94b2d0,
    hemiGround: 0x4f4439,
    hemiIntensity: 0.78,
    fillCol: 0x6d93b5,
    fillIntensity: 0.55,
    bloomStrength: 0.34,
    bloomThreshold: 0.78,
    warmth: 0.15,
    vignette: 0.28,
    exposure: 1.04,
  },
};

export function buildAtmosphere(scene, camera) {
  const sunDirUniform = { value: new THREE.Vector3(-140, 82, 68).normalize() };
  const sunColUniform = { value: new THREE.Color(MOODS.day.sunCol) };

  // 1. Painterly Sky Dome with Golden Sun Glow & Soft Wispy Clouds
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uZenith:  { value: new THREE.Color(MOODS.day.skyZenith) },
      uMid:     { value: new THREE.Color(MOODS.day.skyMid) },
      uHorizon: { value: new THREE.Color(MOODS.day.skyHorizon) },
      uSunDir:  sunDirUniform,
      uSunCol:  sunColUniform,
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uZenith, uMid, uHorizon, uSunDir, uSunCol;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float el = max(d.y, 0.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, el));
        col = mix(col, uZenith, smoothstep(0.18, 0.72, el));

        // Golden afternoon sun halo pouring from upper-left
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += uSunCol * (pow(sunDot, 5.0) * 0.26 + pow(sunDot, 42.0) * 0.55);

        // Soft hand-painted horizon cloud bands
        vec2 cp = d.xz / (el + 0.14) * vec2(1.1, 1.9);
        float c = n2(cp) + 0.48 * n2(cp * 2.1 + 3.2) + 0.22 * n2(cp * 4.3);
        float cloud = smoothstep(0.76, 1.15, c) * smoothstep(0.05, 0.22, el) * 0.55;
        vec3 cloudCol = mix(vec3(0.98, 0.94, 0.85), uSunCol, 0.35);
        col = mix(col, cloudCol, cloud);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 36, 20), skyMat);
  sky.renderOrder = -100;
  scene.add(sky);

  // 2. Three-Point Cinematic Valley Lighting
  const hemi = new THREE.HemisphereLight(MOODS.day.hemiSky, MOODS.day.hemiGround, MOODS.day.hemiIntensity);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(MOODS.day.sunCol, MOODS.day.sunIntensity);
  key.position.set(...MOODS.day.sunPos);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -125, right: 125, top: 105, bottom: -105, near: 20, far: 380 });
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.08;
  key.shadow.radius = 2.6;
  scene.add(key);

  const fill = new THREE.DirectionalLight(MOODS.day.fillCol, MOODS.day.fillIntensity);
  fill.position.set(110, 68, 85);
  scene.add(fill);

  scene.background = new THREE.Color(MOODS.day.bg);
  scene.fog = new THREE.FogExp2(MOODS.day.fog, MOODS.day.fogDensity);

  // 2b. Flock of 7 Soaring White Valley Egrets circling gracefully above the river!
  const birdsGroup = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xfaf5e6, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.9, 0.32);
  wingGeo.translate(0.45, 0, 0);
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const bird = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, birdMat);
    const wR = new THREE.Mesh(wingGeo, birdMat);
    wR.scale.x = -1;
    bird.add(wL, wR);
    birdsGroup.add(bird);
    birds.push({
      mesh: bird, wL, wR,
      cx: -14 + (i % 3) * 24,
      cz: -14 + Math.floor(i / 3) * 14,
      rx: 22 + (i % 4) * 9,
      rz: 14 + (i % 3) * 6,
      y: 26 + (i % 4) * 4.5,
      speed: 0.14 + (i % 3) * 0.03,
      phase: i * 1.15,
    });
  }
  scene.add(birdsGroup);

  // 3. Lazy-initialized Post-Processing EffectComposer + GTAO Ambient Occlusion + PMREM IBL
  let composer = null;
  let gtaoPass = null;
  let bloomPass = null;
  let gradePass = null;
  const envCache = {};
  let currentMood = 'day';

  function ensureComposer(renderer) {
    if (composer) return composer;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    gtaoPass = new GTAOPass(scene, camera, innerWidth, innerHeight);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = 0.52;
    gtaoPass.updateGtaoMaterial({
      radius: 1.9,
      distanceExponent: 1.5,
      thickness: 1.4,
      scale: 1.0,
      samples: 12,
      distanceFallOff: 1.0,
    });
    gtaoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 8 });
    // Textbook rendering fix: skip alpha-blended transparent planes (smoke, foam, wakes, AO decals) in GTAO depth/normal pass
    const origGtaoRender = gtaoPass.render.bind(gtaoPass);
    gtaoPass.render = function (r, writeBuf, readBuf, delta, mask) {
      const hidden = [];
      scene.traverse(obj => {
        if (obj.visible && obj.isMesh && obj.material && (obj.material.transparent || obj.material.alphaTest > 0)) {
          obj.visible = false;
          hidden.push(obj);
        }
      });
      try {
        origGtaoRender(r, writeBuf, readBuf, delta, mask);
      } finally {
        for (const obj of hidden) obj.visible = true;
      }
    };
    composer.addPass(gtaoPass);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(innerWidth, innerHeight),
      MOODS[currentMood].bloomStrength,
      0.55,
      MOODS[currentMood].bloomThreshold
    );
    composer.addPass(bloomPass);
    gradePass = new ShaderPass(A1GradeShader);
    gradePass.uniforms.uWarmth.value = MOODS[currentMood].warmth;
    gradePass.uniforms.uVignette.value = MOODS[currentMood].vignette;
    composer.addPass(gradePass);
    composer.addPass(new OutputPass());
    return composer;
  }

  function applyMood(mode, renderer) {
    const m = MOODS[mode] || MOODS.day;
    currentMood = mode;
    scene.background.setHex(m.bg);
    scene.fog.color.setHex(m.fog);
    scene.fog.density = m.fogDensity;

    skyMat.uniforms.uZenith.value.setHex(m.skyZenith);
    skyMat.uniforms.uMid.value.setHex(m.skyMid);
    skyMat.uniforms.uHorizon.value.setHex(m.skyHorizon);
    sunColUniform.value.setHex(m.sunCol);
    sunDirUniform.value.set(...m.sunPos).normalize();

    key.color.setHex(m.sunCol);
    key.intensity = m.sunIntensity;
    key.position.set(...m.sunPos);
    hemi.color.setHex(m.hemiSky);
    hemi.groundColor.setHex(m.hemiGround);
    hemi.intensity = m.hemiIntensity;
    fill.color.setHex(m.fillCol);
    fill.intensity = m.fillIntensity;

    if (renderer) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = m.exposure;
      renderer.shadowMap.needsUpdate = true;
      if (!envCache[mode]) envCache[mode] = createGoldenEnvMap(renderer, mode);
      scene.environment = envCache[mode];
      scene.environmentIntensity = mode === 'dusk' ? 0.55 : 0.65;
    }
    if (bloomPass) {
      bloomPass.strength = m.bloomStrength;
      bloomPass.threshold = m.bloomThreshold;
    }
    if (gradePass) {
      gradePass.uniforms.uWarmth.value = m.warmth;
      gradePass.uniforms.uVignette.value = m.vignette;
    }
  }

  return {
    key,
    sunDirUniform,
    sunColUniform,
    applyMood,
    getMood: () => currentMood,
    resize(w, h, dpr) {
      if (!composer) return;
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      if (gtaoPass) gtaoPass.setSize(w, h);
      bloomPass.setSize(w, h);
    },
    update(time, reduceMotion) {
      for (const b of birds) {
        const t = reduceMotion ? b.phase : time * b.speed + b.phase;
        const x = b.cx + Math.cos(t) * b.rx;
        const z = b.cz + Math.sin(t) * b.rz;
        const dx = -Math.sin(t) * b.rx;
        const dz = Math.cos(t) * b.rz;
        b.mesh.position.set(x, b.y + Math.sin(t * 2.2) * 0.9, z);
        b.mesh.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin((reduceMotion ? 0 : time * 5.8) + b.phase * 3.0) * 0.52;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;
      }
    },
    renderWithPost(renderer) {
      if (!scene.environment) applyMood(currentMood, renderer);
      const comp = ensureComposer(renderer);
      comp.render();
    },
  };
}
