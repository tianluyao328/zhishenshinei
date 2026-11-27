import * as THREE from 'three';
import { WATER_Y, riverAtX } from './layout.js';

/* ============================================================================
   Luminous Jade River Water, Real-Time Planar Reflection, Policy Plume,
   Flowing Current Stream & Warm Rising Chimney Smoke Plumes
   ============================================================================ */

const waterVertex = `
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const waterFragment = `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform float uImpact;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform sampler2D uMirror;
  uniform mat4 uMirrorProjection;
  uniform float uMirrorReady;
  varying vec3 vWorld;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec2 p = vWorld.xz;
    vec2 flowA = p * vec2(0.11, 0.16) - vec2(uTime * 0.24, uTime * 0.08);
    vec2 flowB = p * vec2(0.24, 0.32) - vec2(uTime * 0.42, -uTime * 0.11);
    float n1 = noise(flowA);
    float n2 = noise(flowB);
    float n3 = noise(flowB * 2.1 + 17.3);

    float edge = min(vUv.y, 1.0 - vUv.y);
    float shallow = 1.0 - smoothstep(0.015, 0.22, edge);

    // Rich A1 jade-emerald & turquoise river depth palette
    vec3 deepJade   = vec3(0.032, 0.175, 0.185);
    vec3 midTeal    = vec3(0.075, 0.295, 0.275);
    vec3 shoreSand  = vec3(0.235, 0.275, 0.175);
    vec3 base = mix(deepJade, midTeal, n1 * 0.72 + n2 * 0.28);
    base = mix(base, shoreSand, shallow * 0.58);

    // Perturbed water surface normal
    vec2 rip = vec2(n2 - 0.5, n3 - 0.5);
    vec3 normal = normalize(vec3(rip.x * 0.22, 1.0, rip.y * 0.22));
    vec3 view = normalize(cameraPosition - vWorld);
    float fresnel = 0.10 + 0.65 * pow(1.0 - max(0.0, dot(normal, view)), 3.2);

    // Real-time planar reflection
    vec4 mPos = uMirrorProjection * vec4(vWorld, 1.0);
    vec2 mUv = clamp(0.5 + 0.5 * mPos.xy / mPos.w + rip * 0.008, 0.004, 0.996);
    vec3 refl = (
      texture2D(uMirror, mUv).rgb * 2.0 +
      texture2D(uMirror, mUv + vec2(0.0022, 0.0014)).rgb +
      texture2D(uMirror, mUv - vec2(0.0022, 0.0014)).rgb
    ) * 0.25;
    base = mix(base, refl * vec3(0.68, 0.80, 0.80), uMirrorReady * fresnel * (1.0 - shallow * 0.4));

    // Policy pollution plume fanning downstream from chemical outfall (x ≈ -42)
    float down = max(0.0, p.x + 44.0);
    float spread = min(0.48, 0.08 + down * 0.0085);
    float plume = 1.0 - smoothstep(spread * 0.4, spread * 1.35, abs(vUv.y - 0.22 - spread * 0.5 + (n1 - 0.5) * 0.14));
    float mask = smoothstep(-46.0, -39.0, p.x) * mix(plume, 0.56, smoothstep(20.0, 95.0, down));
    mask *= 0.62 + 0.38 * noise(flowA * 1.4);

    // Option A: murky warm amber-brown effluent; Option B/C: clear vibrant turquoise-jade
    base = mix(base, vec3(0.30, 0.165, 0.068), max(0.0, uImpact) * mask * 0.84);
    base = mix(base, vec3(0.075, 0.34, 0.32), max(0.0, -uImpact) * 0.36);

    // Golden afternoon sun specular glints + delicate painterly shoreline foam
    vec3 halfVec = normalize(view + uSunDir);
    float spec = pow(max(0.0, dot(normal, halfVec)), 54.0);
    float sparkle = pow(n3, 11.0) * (0.08 + spec * 0.45);
    float foam = exp(-pow((edge - 0.022 - rip.x * 0.012) * 58.0, 2.0)) * smoothstep(0.45, 0.78, n2) * 0.32;

    vec3 finalCol = base + (spec * 0.42 + sparkle) * uSunCol + foam * vec3(0.92, 0.90, 0.78);
    gl_FragColor = vec4(finalCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function buildWaterAndEffects(riverCurve, chimneyTips, sunDirUniform, sunColUniform) {
  const group = new THREE.Group();
  group.name = 'ValleyWater';

  // 1. Continuous curved river ribbon conforming exactly to riverAtX(x)
  const steps = 160;
  const xMin = -220, xMax = 240;
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = xMin + (xMax - xMin) * u;
    const r = riverAtX(x);
    const inv = 1 / Math.hypot(1, r.slope);
    // Slightly widen water mesh under banks so shoreline never shows gaps without poking through embankments
    const hw = r.hw + 1.2;
    const nx = -r.slope * inv, nz = inv;
    for (const side of [-1, 1]) {
      verts.push(x + nx * hw * side, WATER_Y, r.z + nz * hw * side);
      uvs.push(u, side < 0 ? 0 : 1);
    }
    if (i < steps) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wGeo.setIndex(idx);

  const waterMat = new THREE.ShaderMaterial({
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 },
      uImpact: { value: 0 },
      uSunDir: sunDirUniform,
      uSunCol: sunColUniform,
      uMirror: { value: null },
      uMirrorProjection: { value: new THREE.Matrix4() },
      uMirrorReady: { value: 0 },
    },
  });
  const surface = new THREE.Mesh(wGeo, waterMat);
  surface.renderOrder = 1;
  group.add(surface);

  // 2. Subtle Pedagogical Current Flow Stream along the river centerline
  const flowPos = [], flowUv = [], flowIdx = [];
  const fSteps = 90;
  for (let i = 0; i <= fSteps; i++) {
    const u = i / fSteps;
    const p = riverCurve.getPointAt(u);
    const t = riverCurve.getTangentAt(u);
    for (const s of [-1, 1]) {
      flowPos.push(p.x - t.z * 0.72 * s, WATER_Y + 0.10, p.z + t.x * 0.72 * s);
      flowUv.push(u, (s + 1) * 0.5);
    }
    if (i < fSteps) flowIdx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.Float32BufferAttribute(flowPos, 3));
  fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(flowUv, 2));
  fGeo.setIndex(flowIdx);

  const currentMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xe6f0df) },
      uStrength: { value: 0.28 },
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uStrength;
      uniform vec3 uColor;
      void main() {
        float dash = fract(vUv.x * 18.0 - uTime * 0.58);
        float body = smoothstep(0.0, 0.12, dash) * (1.0 - smoothstep(0.36, 0.56, dash));
        float edge = smoothstep(0.0, 0.30, vUv.y) * smoothstep(0.0, 0.30, 1.0 - vUv.y);
        float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.10, 1.0 - vUv.x);
        gl_FragColor = vec4(uColor, body * edge * ends * uStrength);
        #include <colorspace_fragment>
      }
    `,
  });
  const current = new THREE.Mesh(fGeo, currentMat);
  current.renderOrder = 2;
  group.add(current);

  // 3. Soft Painterly Rising Chimney Smoke Plumes (from both factory stacks)
  const tipA = chimneyTips[0] || new THREE.Vector3(-60, 25, -52);
  const tipB = chimneyTips[1] || new THREE.Vector3(-55, 22, -54);
  const smokeGeo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  smokeGeo.instanceCount = 22;
  const offsets = new Float32Array(22);
  for (let i = 0; i < 22; i++) offsets[i] = i / 22;
  smokeGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 1));

  const smokeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 1.0 },
      uActivity: { value: 1.0 },
      uTipA: { value: tipA },
      uTipB: { value: tipB },
    },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      uniform vec3 uTipA, uTipB;
      attribute float aOffset;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        vUv = uv;
        float side = step(0.5, aOffset);
        float life = fract(aOffset * 2.0 + uTime * 0.11);
        vec3 base = mix(uTipA, uTipB, side);
        vec3 pos = base + vec3(life * life * 16.0, life * 14.5, -life * 5.2 + sin(life * 7.5 + side * 3.1) * 1.1);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        mv.xy += position.xy * (2.6 + life * 11.5);
        vLife = life;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uActivity;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float puff = exp(-dot(p, p) * 3.2) * (1.0 - smoothstep(0.58, 1.0, length(p)));
        float fade = smoothstep(0.0, 0.18, vLife) * (1.0 - smoothstep(0.32, 1.0, vLife));
        // Warm golden sunlit smoke top
        vec3 col = mix(vec3(0.84, 0.80, 0.72), vec3(0.98, 0.92, 0.80), clamp(vUv.y, 0.0, 1.0));
        gl_FragColor = vec4(col, puff * fade * uActivity * 0.44);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const smoke = new THREE.Mesh(smokeGeo, smokeMat);
  smoke.frustumCulled = false;
  smoke.renderOrder = 3;
  group.add(smoke);

  // 4. Water Survey Rings (Option B long-term joint monitoring indicators)
  const survey = new THREE.Group();
  const ringGeo = new THREE.RingGeometry(1.9, 2.3, 28);
  const dotGeo = new THREE.CircleGeometry(0.48, 16);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x9cf0da, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false,
  });
  for (const u of [0.22, 0.50, 0.72]) {
    const p = riverCurve.getPointAt(u);
    for (const g of [ringGeo, dotGeo]) {
      const m = new THREE.Mesh(g, ringMat);
      m.position.set(p.x, WATER_Y + 0.14, p.z);
      m.rotation.x = -Math.PI / 2;
      survey.add(m);
    }
  }
  survey.visible = false;
  group.add(survey);

  // 5. Real-time planar reflection pass (efficiently throttled)
  const rt = new THREE.WebGLRenderTarget(1, 1);
  const mirrorCam = new THREE.PerspectiveCamera();
  const prevView = new THREE.Matrix4();
  const prevProj = new THREE.Matrix4();
  const ahead = new THREE.Vector3();
  const clipPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y + 0.06)];
  let lastDraw = -Infinity;
  let prevRev = -1;
  waterMat.uniforms.uMirror.value = rt.texture;

  const excluded = [surface, current, survey, smoke];

  function reflect(renderer, scene, camera, time, revision, extraExcluded = []) {
    camera.updateMatrixWorld();
    if (time - lastDraw < 0.11) return;
    if (prevRev === revision && prevView.equals(camera.matrixWorld) && prevProj.equals(camera.projectionMatrix)) return;
    if (lastDraw === -Infinity && renderer.extensions.has('EXT_color_buffer_float')) {
      rt.texture.type = THREE.HalfFloatType;
    }
    prevView.copy(camera.matrixWorld);
    prevProj.copy(camera.projectionMatrix);
    prevRev = revision;
    lastDraw = time;

    const w = Math.max(1, Math.min(innerWidth, innerWidth < 940 ? 280 : 640));
    const h = Math.max(1, Math.min(720, Math.round(w * innerHeight / innerWidth)));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);

    mirrorCam.position.copy(camera.position);
    mirrorCam.position.y = WATER_Y * 2 - mirrorCam.position.y;
    camera.getWorldDirection(ahead);
    ahead.y *= -1;
    mirrorCam.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    mirrorCam.up.y *= -1;
    mirrorCam.lookAt(ahead.add(mirrorCam.position));
    mirrorCam.updateMatrixWorld();
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    waterMat.uniforms.uMirrorProjection.value.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse);

    const allEx = [...excluded, ...extraExcluded];
    const vis = allEx.map(o => o.visible);
    const prevTarget = renderer.getRenderTarget();
    const prevClip = renderer.clippingPlanes;
    for (const o of allEx) o.visible = false;
    try {
      renderer.clippingPlanes = clipPlanes;
      renderer.setRenderTarget(rt);
      renderer.render(scene, mirrorCam);
      waterMat.uniforms.uMirrorReady.value = 1;
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.clippingPlanes = prevClip;
      allEx.forEach((o, i) => { o.visible = vis[i]; });
    }
  }

  return {
    group,
    waterMat,
    currentMat,
    smokeMat,
    survey,
    reflect,
  };
}
