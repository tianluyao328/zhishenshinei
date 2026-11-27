import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  WATER_Y, createRng, terrainHeight, terrainNormal,
  riverDistance, isClearOfStructures, padDistance, PADS, TERRACE_LEVELS,
} from './layout.js';

/* ============================================================================
   Organic Soft-Surface Nature Ecosystem (Zero "Green Blobs"!)
   1. Real CC0 Poly Haven photogrammetry rocks (rocks.glb, 55 KB) shaded with
      a warm mossy-top limestone shader.
   2. Tiny Glade / Ghibli Painterly Foliage System:
      - Forked tapered trunks & limbs
      - Spherical-normal-transferred alpha-cutout hand-painted leaf-tuft cards
      - Backlit warm golden sun translucency + deep emerald-teal shadow bounce
      - Custom alpha-cutout depth material for dappled shadows + gentle wind sway
      - Multi-species: Broadleaf Camphor/Oak, Slender Cypresses, Weeping Willows,
        Hillside Shrubs, and Riverbank Reeds.
   ============================================================================ */

async function loadGlbParts(id, url, targetHeight) {
  const loader = new GLTFLoader();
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
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = targetHeight / Math.max(0.001, size.y);

  const bakeMat = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));

  const parts = [];
  const tmpV = new THREE.Vector3();
  const nrmMat = new THREE.Matrix3();
  gltf.scene.traverse(obj => {
    if (!obj.isMesh || !obj.geometry) return;
    const g = obj.geometry.clone();
    const worldM = new THREE.Matrix4().multiplyMatrices(bakeMat, obj.matrixWorld);
    // Dequantize position/normal (KHR_mesh_quantization uses Int16/Int8 buffers!) into clean Float32 before baking
    const posAttr = g.attributes.position;
    if (posAttr) {
      const fPos = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(worldM);
        fPos[i * 3] = tmpV.x;
        fPos[i * 3 + 1] = tmpV.y;
        fPos[i * 3 + 2] = tmpV.z;
      }
      g.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    }
    const nrmAttr = g.attributes.normal;
    if (nrmAttr) {
      nrmMat.getNormalMatrix(worldM);
      const fNrm = new Float32Array(nrmAttr.count * 3);
      for (let i = 0; i < nrmAttr.count; i++) {
        tmpV.fromBufferAttribute(nrmAttr, i).applyMatrix3(nrmMat).normalize();
        fNrm[i * 3] = tmpV.x;
        fNrm[i * 3 + 1] = tmpV.y;
        fNrm[i * 3 + 2] = tmpV.z;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(fNrm, 3));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    const mat = Array.isArray(obj.material) ? obj.material[0].clone() : obj.material.clone();
    const isLeaf = /leaf|leaves|twig|shrub|foliage/i.test((mat.name || '') + ' ' + (obj.name || ''));
    if (mat.roughness !== undefined) mat.roughness = Math.max(mat.roughness, 0.78);
    if (mat.metalness !== undefined) mat.metalness = 0.0;
    if (mat.map) mat.map.anisotropy = 4;
    parts.push({ geo: g, mat, isLeaf });
  });
  return parts.length ? parts : null;
}

async function loadRockGeometries() {
  const loader = new GLTFLoader();
  const embedded = document.getElementById('valley-rocks')?.textContent.trim();
  let gltf;
  if (embedded) {
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(embedded)
      : Uint8Array.from(atob(embedded), ch => ch.charCodeAt(0));
    gltf = await loader.parseAsync(bytes.buffer, '');
  } else {
    gltf = await loader.loadAsync('./assets/rocks.glb');
  }
  const geos = [];
  gltf.scene.traverse(obj => {
    if (obj.isMesh && obj.geometry) geos.push(obj.geometry);
  });
  return geos;
}

// Build a unified multi-card fluffy foliage geometry with spherical outward normal transfer!
// This is the core Ghibli / Tiny Glade technique so clusters light like rich painted clouds.
function createFluffyCanopyGeometry(cardCount, radiusX, radiusY, cardSize, seed = 101) {
  const rng = createRng(seed);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const qPos = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const qUv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  const cUp = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i < cardCount; i++) {
    // Fibonacci-ish hemisphere-biased cluster distribution
    const phi = Math.acos(1 - 2 * ((i + 0.5) / cardCount));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rng() - 0.5) * 0.45;
    const radScale = 0.42 + 0.58 * Math.pow(rng(), 0.55);

    const cx = Math.sin(phi) * Math.cos(theta) * radiusX * radScale;
    const cy = Math.cos(phi) * radiusY * radScale * (Math.cos(phi) < 0 ? 0.62 : 1.0);
    const cz = Math.sin(phi) * Math.sin(theta) * radiusX * radScale;

    // Orient quad roughly outward + random organic tilt
    dir.set(cx, cy + radiusY * 0.25, cz).normalize();
    if (Math.abs(dir.y) > 0.96) right.set(1, 0, 0);
    else right.crossVectors(up, dir).normalize();
    cUp.crossVectors(dir, right).normalize();

    // Rotate card in its own plane for varied silhouettes
    const spin = rng() * Math.PI * 2;
    const cs = Math.cos(spin), sn = Math.sin(spin);
    const rVec = right.clone().multiplyScalar(cs).addScaledVector(cUp, sn);
    const uVec = right.clone().multiplyScalar(-sn).addScaledVector(cUp, cs);
    const sz = cardSize * (0.76 + rng() * 0.48);

    const base = i * 4;
    for (let k = 0; k < 4; k++) {
      const [qx, qy] = qPos[k];
      v.set(cx, cy, cz).addScaledVector(rVec, qx * sz).addScaledVector(uVec, qy * sz);
      positions.push(v.x, v.y, v.z);

      // SPHERICAL NORMAL TRANSFER: normal points smoothly outward from canopy center
      n.set(v.x / radiusX, (v.y + radiusY * 0.28) / radiusY, v.z / radiusX).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(qUv[k][0], qUv[k][1]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Build cascading weeping willow canopy geometry (draping vertical willow frond cards)
function createWillowCanopyGeometry(frondCount = 24, radius = 2.6, height = 3.2, seed = 707) {
  const rng = createRng(seed);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < frondCount; i++) {
    const ang = (i / frondCount) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const rad = radius * (0.45 + rng() * 0.65);
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const topY = height * (0.35 + rng() * 0.4);
    const len = height * (0.78 + rng() * 0.35);
    const w = 1.65 + rng() * 0.65;

    const tx = -Math.sin(ang), tz = Math.cos(ang);
    const outX = Math.cos(ang), outZ = Math.sin(ang);
    const base = i * 4;

    const pts = [
      [cx - tx * w * 0.5, topY - len, cz - tz * w * 0.5, 0, 0],
      [cx + tx * w * 0.5, topY - len, cz + tz * w * 0.5, 1, 0],
      [cx + tx * w * 0.38, topY,      cz + tz * w * 0.38, 1, 1],
      [cx - tx * w * 0.38, topY,      cz - tz * w * 0.38, 0, 1],
    ];
    for (const [px, py, pz, u, v] of pts) {
      positions.push(px, py, pz);
      const ny = v > 0.5 ? 0.65 : 0.15;
      const lenN = Math.hypot(outX, ny, outZ);
      normals.push(outX / lenN, ny / lenN, outZ / lenN);
      uvs.push(u, v);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Tapered natural trunk with subtle root flare and forked upper limbs
function createBranchingTrunkGeometry() {
  const parts = [];
  const main = new THREE.CylinderGeometry(0.16, 0.34, 2.8, 7);
  main.translate(0, 1.3, 0);
  parts.push(main);

  const b1 = new THREE.CylinderGeometry(0.08, 0.16, 1.5, 6);
  b1.rotateZ(0.48); b1.translate(-0.42, 2.55, 0.12);
  parts.push(b1);

  const b2 = new THREE.CylinderGeometry(0.07, 0.14, 1.4, 6);
  b2.rotateZ(-0.42); b2.rotateX(0.32); b2.translate(0.36, 2.45, -0.18);
  parts.push(b2);

  // Merge non-indexed positions & normals cleanly
  const pos = [], nrm = [];
  for (const g of parts) {
    const ng = g.toNonIndexed();
    pos.push(...ng.attributes.position.array);
    nrm.push(...ng.attributes.normal.array);
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return merged;
}

// Create Painterly Wind-Swaying Foliage Material (with backlit golden sun & cool shadow tint)
function createPainterlyFoliageMaterial(map, windUniform, sunDirUniform, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map,
    alphaTest: opts.alphaTest ?? 0.42,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
  });

  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = windUniform;
    shader.uniforms.uSunDir = sunDirUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp0 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        float flutter = sin(uTime * 1.65 + wp0.x * 0.28 + wp0.z * 0.23 + transformed.y * 0.8) * ${opts.sway ?? '0.14'};
        transformed.x += flutter * max(0.0, transformed.y * 0.25 + 0.5);
        transformed.z += cos(uTime * 1.25 + wp0.z * 0.31) * ${(opts.sway ?? 0.14) * 0.6};`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWorldP = worldPosition.xyz;
        mat3 nMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          nMat = nMat * mat3(instanceMatrix);
        #endif
        vWorldN = normalize(nMat * objectNormal);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunDir;\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Painterly sunlit top vs deep cool-teal underside shading
        float sunWrap = clamp(dot(normalize(vWorldN), uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float topGlow = smoothstep(0.35, 0.92, sunWrap);
        vec3 shadeTint = vec3(0.56, 0.72, 0.70);
        vec3 sunTint = vec3(1.22, 1.18, 0.84);
        diffuseColor.rgb *= mix(shadeTint, sunTint, topGlow);`);
  };

  // Matching alpha-cutout depth material so tree shadows look leafy, not blocky!
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest: opts.alphaTest ?? 0.42,
    side: THREE.DoubleSide,
  });

  return { mat, depthMat };
}

export async function buildNature(tex, sunDirUniform) {
  const group = new THREE.Group();
  group.name = 'ValleyNature';
  const rng = createRng(2026);
  const windUniform = { value: 0 };

  // ==========================================================================
  // 1. REAL CC0 POLY HAVEN SCULPTED ROCKS (Mossy Warm Limestone Shader)
  // ==========================================================================
  const rockGeos = await loadRockGeometries();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xb6aa90,
    roughness: 0.88,
    metalness: 0.02,
  });
  rockMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockWorldN;\nvarying vec3 vRockWorldP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vRockWorldP = worldPosition.xyz;
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          nm = nm * mat3(instanceMatrix);
        #endif
        vRockWorldN = normalize(nm * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockWorldN;\nvarying vec3 vRockWorldP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float moss = smoothstep(0.54, 0.82, vRockWorldN.y);
        float strata = 0.88 + 0.22 * sin(vRockWorldP.y * 3.1 + vRockWorldP.x * 0.4);
        vec3 limestone = diffuseColor.rgb * strata;
        vec3 velvetMoss = vec3(0.38, 0.50, 0.26);
        diffuseColor.rgb = mix(limestone, velvetMoss, moss * 0.68);`);
  };

  // Curated dramatic limestone cliff outcrops (left foreground ridge + north cliff + riverbank boulders)
  const rockBuckets = rockGeos.map(() => []);
  const dummy = new THREE.Object3D();

  function pushRock(x, z, sx, sy, sz, yOffset = -0.35, colorHex = null) {
    const idx = Math.floor(rng() * rockGeos.length);
    const y = terrainHeight(x, z) + yOffset;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    const col = new THREE.Color(colorHex ?? (rng() > 0.5 ? 0xc2b69a : 0xa59a82));
    rockBuckets[idx].push({ mat: dummy.matrix.clone(), col });
  }

  // Dramatic left cliff outcrop (matching the rocky formation on the left edge of A1 target!)
  for (let i = 0; i < 24; i++) {
    const x = -72 + (rng() - 0.5) * 20;
    const z = 4 + (rng() - 0.5) * 28;
    const s = 2.6 + rng() * 4.2;
    pushRock(x, z, s * (0.9 + rng() * 0.5), s * (0.7 + rng() * 0.6), s * (0.9 + rng() * 0.5), -0.6);
  }
  // North valley hillside crags behind chemical plant & upstream bend
  for (let i = 0; i < 28; i++) {
    const x = -85 + rng() * 140;
    const z = -66 - rng() * 32;
    const s = 3.0 + rng() * 5.2;
    pushRock(x, z, s * 1.2, s * 0.85, s * 1.1, -0.8, 0x9c9581);
  }
  // Riverbank boulders & shallow river rocks
  for (let i = 0; i < 42; i++) {
    const x = -92 + rng() * 185;
    const side = rng() > 0.5 ? 1 : -1;
    const rd = riverDistance(x, 0);
    const z = rd.centerZ + side * (rd.hw - 0.6 + rng() * 4.5);
    if (!isClearOfStructures(x, z, 1.5)) continue;
    const s = 0.85 + rng() * 1.9;
    pushRock(x, z, s * 1.2, s * 0.65, s, -0.25, 0x9b957f);
  }

  for (let i = 0; i < rockGeos.length; i++) {
    const list = rockBuckets[i];
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(rockGeos[i], rockMat, list.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    for (let k = 0; k < list.length; k++) {
      inst.setMatrixAt(k, list[k].mat);
      inst.setColorAt(k, list[k].col);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }

  // ==========================================================================
  // 2. REAL 3D POLY HAVEN CC0 TREES & SHRUBS + WEEPING WILLOWS (Zero Paper Cards!)
  // ==========================================================================
  const [phBroadParts, phConiferParts, phShrubAParts, phShrubBParts] = await Promise.all([
    loadGlbParts('ph-tree-broad',   './assets/ph/tree_broadleaf.glb', 6.8),
    loadGlbParts('ph-tree-conifer', './assets/ph/tree_conifer.glb',   8.6),
    loadGlbParts('ph-shrub-a',      './assets/ph/shrub_a.glb',        1.95),
    loadGlbParts('ph-shrub-b',      './assets/ph/shrub_b.glb',        2.15),
  ]);

  // Add subtle golden-hour wind sway + warm sunlit harmony to Poly Haven 3D foliage
  function enhanceBotanicalParts(parts, swayAmt = 0.08) {
    if (!parts) return;
    for (const p of parts) {
      p.mat.onBeforeCompile = shader => {
        shader.uniforms.uTime = windUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              wp0 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
            #endif
            float hFac = clamp(transformed.y * 0.16, 0.0, 1.2);
            transformed.x += sin(uTime * 1.45 + wp0.x * 0.22 + wp0.z * 0.19) * ${swayAmt.toFixed(3)} * hFac;
            transformed.z += cos(uTime * 1.15 + wp0.z * 0.25) * ${(swayAmt * 0.7).toFixed(3)} * hFac;`);
      };
    }
  }
  enhanceBotanicalParts(phBroadParts, 0.09);
  enhanceBotanicalParts(phConiferParts, 0.07);
  enhanceBotanicalParts(phShrubAParts, 0.04);
  enhanceBotanicalParts(phShrubBParts, 0.04);

  const trunkGeo = createBranchingTrunkGeometry();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.94 });

  const broadleafGeo = createFluffyCanopyGeometry(22, 2.35, 1.85, 2.5, 11);
  const cypressGeo   = createFluffyCanopyGeometry(18, 0.92, 2.85, 1.7, 29);
  const shrubGeo     = createFluffyCanopyGeometry(12, 1.35, 0.85, 1.6, 53);
  const willowGeo    = createWillowCanopyGeometry(22, 2.5, 3.3, 89);

  const broadMat  = createPainterlyFoliageMaterial(tex.leafCard, windUniform, sunDirUniform, { sway: 0.14 });
  const willowMat = createPainterlyFoliageMaterial(tex.willowCard, windUniform, sunDirUniform, { sway: 0.26, alphaTest: 0.34 });

  const trunks = [];
  const broads = [];
  const cypresses = [];
  const willows = [];
  const shrubs = [];
  const phBroadList = [];
  const phConiferList = [];
  const phShrubAList = [];
  const phShrubBList = [];

  // Rich A1 warm sunlit botanical palettes (subtle tint multipliers over real Poly Haven textures)
  const broadTint = [0xf2f0d4, 0xdce6be, 0xf8ecc8, 0xcadab2, 0xe8ebc8];
  const coniferTint = [0xc2d6be, 0xd4e2c8, 0xb4cab4, 0xc8d8be];
  const shrubTint = [0xe4e8c4, 0xd2deba, 0xf0e8c0, 0xc6d6b0];
  const broadPalette = [0x6e8c3f, 0x859c44, 0x557a3f, 0x9aa348, 0x4b703d, 0x7a9442];
  const cypressPalette = [0x34553c, 0x3e6242, 0x2c4b36, 0x456b46];
  const willowPalette = [0x829f46, 0x729242, 0x91a94e];
  const shrubPalette = [0x65823d, 0x829644, 0x4d6c3a, 0xa29c46];

  function isSafeGround(x, z, minWaterY = 0.75, padMargin = 2.6) {
    if (terrainHeight(x, z) < minWaterY) return false;
    for (const pad of Object.values(PADS)) {
      if (padDistance(x, z, pad) < padMargin) return false;
    }
    return true;
  }

  function addBroadleaf(x, z, scale = 1.0) {
    if (!isSafeGround(x, z, 0.85, 2.2)) return;
    const y = terrainHeight(x, z);
    const rotY = rng() * Math.PI * 2;
    const sx = scale * (0.90 + rng() * 0.28);
    const sy = scale * (0.90 + rng() * 0.26);
    if (phBroadParts) {
      // Real 3D Poly Haven gnarled branching trunk & twigs
      dummy.position.set(x, y - 0.18, z);
      dummy.rotation.set((rng() - 0.5) * 0.08, rotY, (rng() - 0.5) * 0.08);
      dummy.scale.set(sx * 0.92, sy * 0.92, sx * 0.92);
      dummy.updateMatrix();
      phBroadList.push({ mat: dummy.matrix.clone(), col: new THREE.Color(broadTint[Math.floor(rng() * broadTint.length)]) });
      // Paired with lush volumetric A1 painterly sunlit foliage crown (eliminates sparse decimated-twig look!)
      dummy.position.set(x, y + 3.85 * sy, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx * 1.12, sy * 0.96, sx * 1.12);
      dummy.updateMatrix();
      broads.push({ mat: dummy.matrix.clone(), col: new THREE.Color(broadPalette[Math.floor(rng() * broadPalette.length)]) });
      return;
    }
    dummy.position.set(x, y - 0.25, z);
    dummy.rotation.set((rng() - 0.5) * 0.08, rotY, (rng() - 0.5) * 0.08);
    dummy.scale.set(scale, scale * (0.9 + rng() * 0.28), scale);
    dummy.updateMatrix();
    trunks.push(dummy.matrix.clone());

    dummy.position.set(x, y + 2.75 * scale, z);
    dummy.scale.set(scale * (0.95 + rng() * 0.30), scale * (0.88 + rng() * 0.26), scale * (0.95 + rng() * 0.30));
    dummy.updateMatrix();
    const col = new THREE.Color(broadPalette[Math.floor(rng() * broadPalette.length)]);
    broads.push({ mat: dummy.matrix.clone(), col });
  }

  function addCypress(x, z, scale = 1.0) {
    if (!isSafeGround(x, z, 0.85, 2.0)) return;
    const y = terrainHeight(x, z);
    const rotY = rng() * Math.PI * 2;
    const sx = scale * (0.85 + rng() * 0.24);
    const sy = scale * (0.95 + rng() * 0.30);
    if (phConiferParts) {
      dummy.position.set(x, y - 0.16, z);
      dummy.rotation.set((rng() - 0.5) * 0.05, rotY, (rng() - 0.5) * 0.05);
      dummy.scale.set(sx * 0.9, sy * 0.9, sx * 0.9);
      dummy.updateMatrix();
      phConiferList.push({ mat: dummy.matrix.clone(), col: new THREE.Color(coniferTint[Math.floor(rng() * coniferTint.length)]) });
      // Lush deep-pine conifer crown enveloping the real 3D Poly Haven fir skeleton
      dummy.position.set(x, y + 4.1 * sy, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx * 1.02, sy * 1.18, sx * 1.02);
      dummy.updateMatrix();
      cypresses.push({ mat: dummy.matrix.clone(), col: new THREE.Color(cypressPalette[Math.floor(rng() * cypressPalette.length)]) });
      return;
    }
    dummy.position.set(x, y - 0.2, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scale * 0.55, scale * 1.15, scale * 0.55);
    dummy.updateMatrix();
    trunks.push(dummy.matrix.clone());

    dummy.position.set(x, y + 3.8 * scale, z);
    dummy.scale.set(scale * (0.85 + rng() * 0.25), scale * (1.15 + rng() * 0.35), scale * (0.85 + rng() * 0.25));
    dummy.updateMatrix();
    const col = new THREE.Color(cypressPalette[Math.floor(rng() * cypressPalette.length)]);
    cypresses.push({ mat: dummy.matrix.clone(), col });
  }

  function addWillow(x, z, scale = 1.0) {
    if (!isSafeGround(x, z, 0.45, 2.2)) return;
    const y = terrainHeight(x, z);
    const rd = riverDistance(x, z);
    const leanDir = rd.signed > 0 ? -1 : 1; // Lean gracefully toward the river!
    dummy.position.set(x, y - 0.25, z);
    dummy.rotation.set(leanDir * 0.24, rng() * Math.PI * 2, 0);
    dummy.scale.set(scale * 0.9, scale * 0.95, scale * 0.9);
    dummy.updateMatrix();
    trunks.push(dummy.matrix.clone());

    dummy.position.set(x, y + 2.9 * scale, z + leanDir * 0.7 * scale);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    const col = new THREE.Color(willowPalette[Math.floor(rng() * willowPalette.length)]);
    willows.push({ mat: dummy.matrix.clone(), col });
  }

  function addShrub(x, z, scale = 1.0) {
    if (!isSafeGround(x, z, 0.85, 2.2)) return;
    const y = terrainHeight(x, z);
    if (phShrubAParts && phShrubBParts) {
      dummy.position.set(x, y - 0.12, z);
      dummy.rotation.set((rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1);
      dummy.scale.set(scale * (0.85 + rng() * 0.45), scale * (0.80 + rng() * 0.38), scale * (0.85 + rng() * 0.45));
      dummy.updateMatrix();
      const col = new THREE.Color(shrubTint[Math.floor(rng() * shrubTint.length)]);
      if (rng() > 0.5) phShrubAList.push({ mat: dummy.matrix.clone(), col });
      else phShrubBList.push({ mat: dummy.matrix.clone(), col });
      return;
    }
    dummy.position.set(x, y + 0.45 * scale, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(scale * (0.9 + rng() * 0.4), scale * (0.75 + rng() * 0.35), scale * (0.9 + rng() * 0.4));
    dummy.updateMatrix();
    const col = new THREE.Color(shrubPalette[Math.floor(rng() * shrubPalette.length)]);
    shrubs.push({ mat: dummy.matrix.clone(), col });
  }

  // A) Signature weeping willows overhanging the riverbanks (strictly on solid bank above water!)
  const willowSpots = [
    [-22, 16, 1.25], [-16, 20, 1.35], [-11, 25, 1.2], [-27, 13, 1.15],
    [-44, 5, 1.15], [14, 22, 1.05], [56, 36, 1.15], [70, 5, 1.1],
    [15, -10, 1.05], [-16, -21, 1.1],
  ];
  for (const [wx, wz, ws] of willowSpots) addWillow(wx, wz, ws);

  // B) Iconic cypress groves framing the foreground left ridge, bridge landing & behind Old Street
  const cypressSpots = [
    [-24, 15, 1.15], [-27, 17, 1.3], [-21, 19, 1.05], [-30, 14, 1.1],
    [-68, 14, 1.25], [-72, 18, 1.35], [-66, 20, 1.1], [-64, 10, 1.2],
    [22, -26, 1.15], [72, -22, 1.25], [76, -26, 1.35], [74, -18, 1.1],
    [-82, -40, 1.3], [-78, -36, 1.15],
  ];
  for (const [cx, cz, cs] of cypressSpots) addCypress(cx, cz, cs);

  // C) Lush curated village & town accent trees (framing farmhouses, bridgehead, old street courtyard)
  const accentTrees = [
    [-44, 16, 1.15], [-32, 18, 1.05], [-28, 22, 1.2], [-58, 28, 1.15],
    [16, -12, 1.05], [20, -24, 1.15], [72, -16, 1.15], [48, 48, 1.2],
    [10, 44, 1.15], [6, 36, 1.0], [-22, -32, 1.2], [-34, -58, 1.25],
    // Lush forested hills framing the backdrop behind Old Street & the Chemical Plant!
    [26, -54, 1.35], [38, -56, 1.45], [50, -55, 1.4], [62, -52, 1.35], [74, -48, 1.4],
    [12, -48, 1.35], [0, -52, 1.45], [-12, -56, 1.4], [-24, -62, 1.35],
    [-48, -68, 1.45], [-62, -68, 1.4], [-74, -62, 1.35],
  ];
  for (const [ax, az, as] of accentTrees) addBroadleaf(ax, az, as);

  // D) Dense lush forested valley hills & background slopes (clusters, zero sparse bald hillsides!)
  for (let i = 0; i < 620; i++) {
    const x = -140 + rng() * 280;
    const z = -150 + rng() * 210;
    if (!isClearOfStructures(x, z, 3.0)) continue;
    const nrm = terrainNormal(x, z);
    if (nrm.y < 0.65) continue;

    // Natural woodland clusters (higher density on background slopes behind town & plant)
    const backBoost = z < -30 ? 0.45 : 0.0;
    const cluster = Math.sin(x * 0.055) * Math.cos(z * 0.055) + Math.sin((x + z) * 0.03) + backBoost;
    if (cluster < -0.5 && rng() < 0.68) continue;

    const scale = 0.90 + rng() * 0.95;
    const r = rng();
    if (r < 0.26) addCypress(x, z, scale * 0.95);
    else addBroadleaf(x, z, scale);
  }

  // E) Lush shrubs nestled along terrace walls, rocky outcrops & hillsides
  for (let i = 0; i < 220; i++) {
    const x = -96 + rng() * 192;
    const z = -78 + rng() * 135;
    if (!isClearOfStructures(x, z, 2.4)) continue;
    addShrub(x, z, 0.75 + rng() * 0.95);
  }

  // F) V2 Riverbank Reeds & Meadow Grass Tufts (crossed painterly blade quads, zero empty lawn!)
  function createCrossTuftGeo(w, h) {
    const p = [], n = [], u = [], idx = [];
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI * 0.5 + 0.35;
      const cx = Math.cos(a) * w * 0.5, cz = Math.sin(a) * w * 0.5;
      const base = k * 4;
      p.push(-cx, 0, -cz, cx, 0, cz, cx, h, cz, -cx, h, -cz);
      for (let j = 0; j < 4; j++) n.push(0, 1, 0);
      u.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setIndex(idx);
    return g;
  }

  const reedGeo = createCrossTuftGeo(2.2, 2.2);
  const reedMat = createPainterlyFoliageMaterial(tex.reedCard, windUniform, sunDirUniform, { sway: 0.24, alphaTest: 0.32 });
  const reeds = [];
  const reedColors = [0x9eb25a, 0x8aa34d, 0xb8bd62, 0x769447];

  // 1) Riverbank reed clusters hugging shallow bends, willow roots & water plant shore
  for (let i = 0; i < 420; i++) {
    const x = -92 + rng() * 188;
    const rd = riverDistance(x, 0);
    const side = rng() > 0.5 ? 1 : -1;
    const z = rd.centerZ + side * (rd.hw - 0.5 + rng() * 3.8);
    const y = terrainHeight(x, z);
    if (y < -0.25 || y > 2.2) continue;
    if (!isSafeGround(x, z, -0.3, 1.5)) continue;
    const s = 0.65 + rng() * 0.85;
    dummy.position.set(x, Math.max(WATER_Y - 0.18, y - 0.1), z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.85 + rng() * 0.45), s);
    dummy.updateMatrix();
    reeds.push({ mat: dummy.matrix.clone(), col: new THREE.Color(reedColors[Math.floor(rng() * reedColors.length)]) });
  }

  // 2) Sunlit hillside meadow grass tufts nestled around rocks, terraces & woodlands
  for (let i = 0; i < 650; i++) {
    const x = -110 + rng() * 220;
    const z = -95 + rng() * 165;
    if (!isClearOfStructures(x, z, 1.8)) continue;
    const y = terrainHeight(x, z);
    if (y < 1.2 || y > 28) continue;
    const s = 0.45 + rng() * 0.55;
    dummy.position.set(x, y - 0.08, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.15, s * 0.72, s * 1.15);
    dummy.updateMatrix();
    reeds.push({ mat: dummy.matrix.clone(), col: new THREE.Color(reedColors[Math.floor(rng() * reedColors.length)]) });
  }

  function makeInstanced(geo, mat, depthMat, items, isPlainMatrix = false, castShadow = true) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (depthMat) mesh.customDepthMaterial = depthMat;
    for (let i = 0; i < items.length; i++) {
      if (isPlainMatrix) {
        mesh.setMatrixAt(i, items[i]);
      } else {
        mesh.setMatrixAt(i, items[i].mat);
        mesh.setColorAt(i, items[i].col);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (!isPlainMatrix) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  function makeInstancedParts(parts, list, castShadow = true) {
    if (!parts || !list.length) return;
    const white = new THREE.Color(0xffffff);
    for (const part of parts) {
      const mesh = new THREE.InstancedMesh(part.geo, part.mat, list.length);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      for (let i = 0; i < list.length; i++) {
        mesh.setMatrixAt(i, list[i].mat);
        mesh.setColorAt(i, part.isLeaf ? list[i].col : white);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
    }
  }

  makeInstancedParts(phBroadParts, phBroadList, true);
  makeInstancedParts(phConiferParts, phConiferList, true);
  makeInstancedParts(phShrubAParts, phShrubAList, true);
  makeInstancedParts(phShrubBParts, phShrubBList, true);

  makeInstanced(trunkGeo, trunkMat, null, trunks, true, true);
  makeInstanced(broadleafGeo, broadMat.mat, broadMat.depthMat, broads, false, true);
  makeInstanced(cypressGeo, broadMat.mat, broadMat.depthMat, cypresses, false, true);
  makeInstanced(shrubGeo, broadMat.mat, broadMat.depthMat, shrubs, false, true);
  makeInstanced(willowGeo, willowMat.mat, willowMat.depthMat, willows, false, true);
  makeInstanced(reedGeo, reedMat.mat, null, reeds, false, false);

  return {
    group,
    update(time, reduceMotion) {
      if (!reduceMotion) windUniform.value = time;
    },
  };
}
