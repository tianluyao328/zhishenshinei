import * as THREE from 'three';
import {
  WATER_Y, PADS, TERRACE_LEVELS, BRIDGE,
  riverDistance, terrainHeight, fbm2, smoothstep,
} from './layout.js';

/* ============================================================================
   V2 Sculpted Painterly Terrain with Drifting Cloud Shadows, Real Normal Grain,
   Layered Misty Mountains, Concentric Stone Terraces & Curbed Valley Roads
   ============================================================================ */

export function buildTerrain(tex) {
  const group = new THREE.Group();
  group.name = 'ValleyTerrain';
  const cloudTimeUniform = { value: 0 };

  // 1. Main high-detail valley mesh (expanded eastward so Ch 6-8 skyline & port have lush distant hills)
  const sizeX = 500, sizeZ = 340;
  const segX = 240, segZ = 185;
  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const cTmp = new THREE.Color();
  const cMeadow = new THREE.Color(0x6d8446);
  const cSunGrass = new THREE.Color(0x9ba652);
  const cDeepValley = new THREE.Color(0x45633c);
  const cBankGravel = new THREE.Color(0xa69470);
  const cWetShore = new THREE.Color(0x4f5640);
  const cRock = new THREE.Color(0x8a826c);
  const cFarMountain = new THREE.Color(0x4f7165);
  const cApron = new THREE.Color(0x9e947e);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 40;
    const z = pos.getZ(i) - 34;
    pos.setX(i, x);
    pos.setZ(i, z);
    const y = terrainHeight(x, z);
    pos.setY(i, y);
    // World-scale tiling UV for subtle micro-normal grain
    uvAttr.setXY(i, x * 0.085, z * 0.085);
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = nrm.getY(i);
    const rd = riverDistance(x, z);

    const n1 = fbm2(x * 0.035 + 2.3, z * 0.035 - 5.1, 3);
    const n2 = fbm2(x * 0.09 - 4.7, z * 0.09 + 1.8, 2);

    cTmp.copy(cMeadow).lerp(cSunGrass, smoothstep(0.30, 0.72, n1) * 0.78);
    cTmp.lerp(cDeepValley, smoothstep(0.28, 0.76, n2) * 0.45);

    const highMask = smoothstep(14, 42, y);
    cTmp.lerp(cFarMountain, highMask * 0.55);

    const slopeMask = smoothstep(0.84, 0.56, ny);
    cTmp.lerp(cRock, slopeMask * 0.88);

    const nearWater = 1 - smoothstep(0.15, 2.3, y);
    const wetBed = 1 - smoothstep(-1.2, 0.45, y);
    cTmp.lerp(cBankGravel, nearWater * 0.72);
    cTmp.lerp(cWetShore, wetBed * 0.85);

    const inTown = smoothstep(29, 21, Math.hypot(x - PADS.oldStreet.x, z - PADS.oldStreet.z))
      + smoothstep(29, 22, Math.hypot(x - PADS.plant.x, z - PADS.plant.z));
    cTmp.lerp(cApron, Math.min(0.65, inTown * 0.48) * smoothstep(rd.hw, rd.hw + 3, rd.abs));

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: tex.grassDiff || null,
    normalMap: tex.grassNorm || tex.stoneNorm,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 0.91,
    metalness: 0.0,
  });

  // Painterly micro-brushwork, real grass/earth PBR relief, rock strata variation, wet shore & DRIFTING CLOUD SHADOWS!
  terrainMat.onBeforeCompile = shader => {
    shader.uniforms.uCloudTime = cloudTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNrm;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNrm = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uCloudTime;
        varying vec3 vWorldPos;
        varying vec3 vWorldNrm;
        float tHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tNoise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f*f*(3.0-2.0*f);
          return mix(mix(tHash(i), tHash(i+vec2(1,0)), f.x), mix(tHash(i+vec2(0,1)), tHash(i+vec2(1,1)), f.x), f.y);
        }`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv * 1.45 );
        // Blend real organic Poly Haven grass micro-detail cleanly without washing out painterly valley colors
        vec3 detailNorm = clamp(sampledDiffuseColor.rgb * 1.85, 0.58, 1.38);
        diffuseColor.rgb *= mix(vec3(1.0), detailNorm, 0.52);
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float brush = tNoise(vWorldPos.xz * 0.22) * 0.58 + tNoise(vWorldPos.xz * 0.68) * 0.42;
        float rockFbm = tNoise(vWorldPos.xz * 0.18 + vWorldPos.y * 0.14) * 0.65 + tNoise(vWorldPos.xz * 0.52) * 0.35;
        float rockiness = smoothstep(0.84, 0.56, vWorldNrm.y);
        diffuseColor.rgb *= mix(0.86 + brush * 0.26, 0.80 + rockFbm * 0.34, rockiness);
        // Subtle damp darkening right at waterline
        float wet = 1.0 - smoothstep(-0.3, 0.82, vWorldPos.y);
        diffuseColor.rgb *= (1.0 - wet * 0.24);
        // Drifting painterly cloud shadows sweeping lazily across the valley!
        vec2 cp = vWorldPos.xz * 0.011 + vec2(uCloudTime * 0.018, uCloudTime * 0.008);
        float cMask = tNoise(cp) * 0.65 + tNoise(cp * 2.15 + 3.4) * 0.35;
        float cloudShade = smoothstep(0.54, 0.82, cMask);
        diffuseColor.rgb *= (1.0 - cloudShade * 0.17);`);
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // 2. Layered Misty Mountain Backdrop Ridges (framing the golden sky across the full valley)
  const ridgeConfigs = [
    { z: -180, span: 780, xOff: 60, baseY: 2,  amp: 42, freq: 0.011, seed: 1.2, col: 0x567b6c },
    { z: -250, span: 980, xOff: 70, baseY: 6,  amp: 64, freq: 0.009, seed: 4.8, col: 0x72968e },
    { z: -335, span: 1180, xOff: 80, baseY: 10, amp: 86, freq: 0.007, seed: 8.5, col: 0x9cb6ae },
  ];
  for (const rc of ridgeConfigs) {
    const rGeo = new THREE.PlaneGeometry(rc.span, 96, 120, 14);
    rGeo.rotateX(-Math.PI / 2);
    const rp = rGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const rx = rp.getX(i) + rc.xOff;
      const rz = rp.getZ(i);
      const env = 1 - Math.abs(rz) / 48;
      const valleyDip = 1 - 0.52 * Math.exp(-Math.pow((rx + 18) / 72, 2));
      const h = rc.baseY + env * valleyDip * rc.amp * (0.38 + 0.82 * fbm2(rx * rc.freq + rc.seed, (rz + rc.z) * 0.01, 4));
      rp.setX(i, rx);
      rp.setY(i, Math.max(-4, h));
      rp.setZ(i, rz + rc.z);
    }
    rGeo.computeVertexNormals();
    const rMat = new THREE.MeshStandardMaterial({
      color: rc.col,
      roughness: 0.96,
      metalness: 0.0,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.receiveShadow = false;
    group.add(rMesh);
  }

  // 3. Clean Concentric Dry-Stone Terraced Farmland Plots + Bamboo Trellises
  const stoneWallMat = new THREE.MeshStandardMaterial({
    color: 0xaea188,
    map: tex.stoneDiff,
    normalMap: tex.stoneNorm,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.88,
  });
  const cropMat = new THREE.MeshStandardMaterial({
    color: 0xdce4b8,
    map: tex.cropMap,
    roughness: 0.92,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xc2b79e, roughness: 0.85 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xa28c56, roughness: 0.88 });

  for (let idx = 0; idx < TERRACE_LEVELS.length; idx++) {
    const t = TERRACE_LEVELS[idx];
    const segs = 36;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const wobble = 1 + 0.04 * Math.sin(a * 3 + idx * 0.7);
      const px = t.cx + Math.cos(a) * t.rx * wobble;
      const pz = t.cz + Math.sin(a) * t.rz * wobble;
      pts.push(new THREE.Vector2(px, pz));
    }

    const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p.x, -p.y)));
    const bedGeo = new THREE.ShapeGeometry(shape, 1);
    bedGeo.rotateX(-Math.PI / 2);
    const uv = bedGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.14, uv.getY(i) * 0.14);
    }
    const bed = new THREE.Mesh(bedGeo, cropMat);
    bed.position.y = t.y + 0.10 + idx * 0.02;
    bed.receiveShadow = true;
    group.add(bed);

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = a.distanceTo(b);
      if (len < 0.25) continue;
      const mx = (a.x + b.x) * 0.5, mz = (a.y + b.y) * 0.5;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 1.35, 0.55), stoneWallMat);
      segMesh.position.set(mx, t.y - 0.50, mz);
      segMesh.rotation.y = -ang;
      segMesh.castShadow = true;
      segMesh.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.20, 0.15, 0.68), capMat);
      cap.position.set(mx, t.y + 0.18, mz);
      cap.rotation.y = -ang;
      cap.receiveShadow = true;
      group.add(segMesh, cap);
    }

    // Small rustic bamboo bean-trellis A-frames on the sunlit terrace plots
    if (idx < 2) {
      for (let k = 0; k < 4; k++) {
        const a = -0.5 + k * 0.42;
        const tx = t.cx + Math.cos(a) * (t.rx - 2.6);
        const tz = t.cz + Math.sin(a) * (t.rz - 2.2);
        const frame = new THREE.Group();
        frame.position.set(tx, t.y + 0.12, tz);
        frame.rotation.y = a + 1.2;
        const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.8, 5);
        for (const s of [-0.55, 0.55]) {
          for (const zOff of [-0.8, 0.8]) {
            const p = new THREE.Mesh(poleGeo, bambooMat);
            p.position.set(s * 0.45, 0.8, zOff);
            p.rotation.z = s * 0.35;
            p.castShadow = true;
            frame.add(p);
          }
        }
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 5), bambooMat);
        topBar.rotation.x = Math.PI / 2;
        topBar.position.set(0, 1.55, 0);
        frame.add(topBar);
        group.add(frame);
      }
    }
  }

  // 4. Scenic PBR Asphalt Roads with Raised Stone Curbs, Painted Lane Lines & Cobble Village Lanes
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xbcb8ae,
    map: tex.asphaltDiff || tex.roadDiff,
    normalMap: tex.asphaltNorm || tex.stoneNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
  });
  const laneMarkMat = new THREE.MeshStandardMaterial({ color: 0xe9e1cb, roughness: 0.8 });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xd0c6b2,
    map: tex.paverDiff || tex.stoneDiff,
    normalMap: tex.paverNorm || tex.stoneNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.86,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0xcab693,
    map: tex.paverDiff || tex.stoneDiff,
    normalMap: tex.paverNorm || tex.stoneNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.92,
  });

  function addRibbonRoad(controlPoints, width, mat, yOffset = 0.15, withCurbs = false) {
    const curve = new THREE.CatmullRomCurve3(controlPoints.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const steps = 68;
    const verts = [], uvs = [], idx = [];
    const curbVerts = [], curbUvs = [], curbIdx = [];
    const lenTotal = curve.getLength();

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = curve.getPointAt(u);
      const tang = curve.getTangentAt(u);
      const nx = -tang.z, nz = tang.x;
      for (const side of [-1, 1]) {
        const vx = p.x + nx * width * 0.5 * side;
        const vz = p.z + nz * width * 0.5 * side;
        const vy = Math.max(WATER_Y + 0.65, terrainHeight(vx, vz) + yOffset);
        verts.push(vx, vy, vz);
        uvs.push(side < 0 ? 0 : 1, (u * lenTotal) / 8);
      }
      if (i < steps) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
      if (withCurbs) {
        for (const side of [-1, 1]) {
          const innerR = width * 0.5;
          const outerR = width * 0.5 + 0.55;
          const ix = p.x + nx * innerR * side, iz = p.z + nz * innerR * side;
          const ox = p.x + nx * outerR * side, oz = p.z + nz * outerR * side;
          const iy = Math.max(WATER_Y + 0.65, terrainHeight(ix, iz) + yOffset + 0.13);
          const oy = Math.max(WATER_Y + 0.65, terrainHeight(ox, oz) + yOffset - 0.14);
          curbVerts.push(ix, iy, iz, ox, oy, oz);
          curbUvs.push(0, (u * lenTotal) / 3, 1, (u * lenTotal) / 3);
        }
        if (i < steps) {
          for (let s = 0; s < 2; s++) {
            const k = i * 4 + s * 2;
            curbIdx.push(k, k + 1, k + 4, k + 1, k + 5, k + 4);
          }
        }
        // Subtle painted center dash marks along paved county roads
        if (i % 3 === 1 && i < steps - 1) {
          const py = Math.max(WATER_Y + 0.65, terrainHeight(p.x, p.z) + yOffset + 0.045);
          const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 1.55), laneMarkMat);
          dash.position.set(p.x, py, p.z);
          dash.rotation.y = Math.atan2(tang.x, tang.z);
          dash.receiveShadow = true;
          group.add(dash);
        }
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(idx);
    rGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(rGeo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);

    if (withCurbs) {
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
      cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
      cGeo.setIndex(curbIdx);
      cGeo.computeVertexNormals();
      const cMesh = new THREE.Mesh(cGeo, curbMat);
      cMesh.receiveShadow = true;
      group.add(cMesh);
    }
  }

  addRibbonRoad([
    [-64, 23], [-42, 21], [-20, 21], [BRIDGE.start.x, BRIDGE.start.z],
    [2, 26], [16, 29], [36, 48],
  ], 3.6, roadMat, 0.15, true);

  addRibbonRoad([
    [-38, -42], [-18, -28], [-2, -20], [BRIDGE.end.x, BRIDGE.end.z],
    [22, -13], [46, -12], [68, -8],
  ], 3.6, roadMat, 0.15, true);

  addRibbonRoad([
    [-54, 24], [-34, 23], [-20, 26], [-11, 22],
  ], 1.8, dirtMat, 0.16, false);

  return {
    group,
    update(time, reduceMotion) {
      if (!reduceMotion) cloudTimeUniform.value = time;
    },
  };
}
