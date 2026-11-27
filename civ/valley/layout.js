import * as THREE from 'three';

/* ============================================================================
   Qingchuan River Valley (A1 Warm Painterly Miniature Diorama)
   Single source of truth for river geometry, terrain heights, flat architectural
   pads, terrace geometry, exclusion zones, landmark anchors, and camera views.
   ============================================================================ */

export const WATER_Y = 0.0;

// Deterministic PRNG so the whole valley layout is 100% reproducible
export function createRng(seed = 1994) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Smooth 2D value noise + FBM for natural ridges and hill relief
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2(x, z, octaves = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

/* ----------------------------------------------------------------------------
   River centerline: winds from upper-back valley (-Z) through upstream plant
   (-X, -Z) -> sweeping right-ward past the central arch bridge -> curving
   between Old Street (+X, -Z) and Water Plant (+X, +Z) -> exiting foreground right.
   Parameterized by x for fast terrain queries, plus a smooth CatmullRomCurve3
   for water ribbons, current flow, and cargo barge path.
   ---------------------------------------------------------------------------- */

const RIVER_CTRL = [
  [-220, -145, 16],
  [-150, -96, 15],
  [-98, -55, 13.5],
  [-62, -26, 13.0],   // Upstream Linjiang Chemical Plant bends here
  [-30, -8, 12.2],    // Outfall & county boundary stretch
  [0, 3, 12.5],       // Central multi-arch bridge crossing
  [30, 10, 13.5],     // Between Old Street (north) and Water Plant (south)
  [66, 22, 15.0],     // Downstream river bend
  [118, 48, 17.5],
  [185, 86, 21.0],
  [260, 128, 25.0],
];

export function riverAtX(x) {
  if (x <= RIVER_CTRL[0][0]) return { z: RIVER_CTRL[0][1], hw: RIVER_CTRL[0][2], slope: 0.65 };
  const last = RIVER_CTRL[RIVER_CTRL.length - 1];
  if (x >= last[0]) return { z: last[1], hw: last[2], slope: 0.55 };
  for (let i = 0; i < RIVER_CTRL.length - 1; i++) {
    const a = RIVER_CTRL[i], b = RIVER_CTRL[i + 1];
    if (x >= a[0] && x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      const st = t * t * (3 - 2 * t);
      const z = a[1] + (b[1] - a[1]) * st;
      const hw = a[2] + (b[2] - a[2]) * st;
      const dzdx = (b[1] - a[1]) / (b[0] - a[0]);
      return { z, hw, slope: dzdx };
    }
  }
  return { z: 0, hw: 13, slope: 0.3 };
}

// Signed perpendicular-ish distance to river channel (0 = center, < hw = water)
export function riverDistance(x, z) {
  const r = riverAtX(x);
  const inv = 1 / Math.hypot(1, r.slope);
  const signed = (z - r.z) * inv;
  return { signed, abs: Math.abs(signed), hw: r.hw, centerZ: r.z, slope: r.slope };
}

export function createRiverCurve() {
  return new THREE.CatmullRomCurve3(
    RIVER_CTRL.slice(2, 9).map(([x, z]) => new THREE.Vector3(x, WATER_Y + 0.08, z))
  );
}

/* ----------------------------------------------------------------------------
   Flat graded pads for architecture & stepped terraces
   ---------------------------------------------------------------------------- */

export const PADS = {
  // Upstream Linjiang Chemical Works (north/far bank, upper-left)
  plant:      { x: -56, z: -44, hx: 22, hz: 12.0, y: 2.5, blend: 12.0, rot: 0.36 },
  // Downstream Qinghe Old Street waterfront promenade (north/far bank, mid-right)
  oldStreet:  { x: 42,  z: -12, hx: 24, hz: 9.0,  y: 2.4, blend: 9.0,  rot: 0.22 },
  // Upper residential plateau behind Old Street (5-story 1990s blocks)
  residences: { x: 49,  z: -32, hx: 25, hz: 11.5, y: 5.0, blend: 15.0, rot: 0.20 },
  // Downstream Qinghe Water Treatment Plant (south/near bank, lower-right)
  waterPlant: { x: 26,  z: 35,  hx: 18, hz: 13.5, y: 2.3, blend: 10.0, rot: 0.22 },
  // Foreground left farmhouses
  farmUpper:  { x: -52, z: 20,  hx: 8.5, hz: 7.0, y: 5.2, blend: 9.0,  rot: 0.15 },
  farmLower:  { x: -37, z: 11,  hx: 7.5, hz: 6.0, y: 3.6, blend: 8.0,  rot: 0.12 },
};

export function padDistance(x, z, pad) {
  const dx = x - pad.x, dz = z - pad.z;
  const c = Math.cos(-(pad.rot || 0)), s = Math.sin(-(pad.rot || 0));
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const ox = Math.max(0, Math.abs(lx) - pad.hx);
  const oz = Math.max(0, Math.abs(lz) - pad.hz);
  return Math.hypot(ox, oz);
}

// Cleanly nested concentric stepped farmland terraces on foreground left
export const TERRACE_LEVELS = [
  { cx: -46, cz: 38, rx: 24, rz: 15.5, y: 2.8 },
  { cx: -48, cz: 39, rx: 18.5, rz: 11.8, y: 3.85 },
  { cx: -50, cz: 40, rx: 13.0, rz: 8.2, y: 4.9 },
];

export function terrainHeight(x, z) {
  const rd = riverDistance(x, z);

  // Base valley rise away from the river (gentle foreground, scenic mountains behind)
  const bankRatio = smoothstep(rd.hw - 1.2, rd.hw + 8.0, rd.abs);
  const valleyWall = Math.max(0, rd.abs - rd.hw - 5.5);

  const northBoost = z < rd.centerZ ? 0.62 : 0.36;
  const farMountain = smoothstep(-66, -175, z) * 18.0 * (0.58 + 0.55 * fbm2(x * 0.012 + 3.1, z * 0.012 - 1.4, 4));
  const leftRidge = smoothstep(-64, -145, x) * smoothstep(55, -45, z) * 16.0 * (0.55 + 0.6 * fbm2(x * 0.018, z * 0.018, 3));
  const rightRidge = smoothstep(82, 175, x) * smoothstep(25, -75, z) * 14.0 * (0.5 + 0.6 * fbm2(x * 0.016 + 7, z * 0.016, 3));

  const rollingHills = Math.pow(valleyWall * 0.020, 1.15) * 9.0 * northBoost
    + fbm2(x * 0.016 + 11.4, z * 0.016 + 4.2, 4) * (2.0 + valleyWall * 0.08);

  // River channel carving
  const channelFloor = -3.4 + 0.55 * smoothstep(0, rd.hw * 0.85, rd.abs);
  const rawLand = 2.0 + rollingHills + farMountain + leftRidge + rightRidge;

  let h = channelFloor * (1 - bankRatio) + rawLand * bankRatio;

  // Apply gentle terraced farmland steps on foreground-left (ordered outer -> inner)
  for (const t of TERRACE_LEVELS) {
    const d = Math.hypot((x - t.cx) / t.rx, (z - t.cz) / t.rz);
    const w = 1 - smoothstep(0.84, 1.14, d);
    if (w > 0 && rd.abs > rd.hw + 4.0) {
      h = h * (1 - w) + t.y * w;
    }
  }

  // Blend smoothly onto flat architectural pads (never override the river itself)
  if (rd.abs > rd.hw - 1.0) {
    const riverGuard = smoothstep(rd.hw - 1.0, rd.hw + 2.5, rd.abs);
    for (const pad of Object.values(PADS)) {
      const d = padDistance(x, z, pad);
      if (d < pad.blend) {
        const w = (1 - smoothstep(0, pad.blend, d)) * riverGuard;
        h = h * (1 - w) + pad.y * w;
      }
    }
  }

  return h;
}

// Compute surface normal numerically for slope-aware rock/tree placement
export function terrainNormal(x, z) {
  const eps = 0.8;
  const hx = terrainHeight(x + eps, z) - terrainHeight(x - eps, z);
  const hz = terrainHeight(x, z + eps) - terrainHeight(x, z - eps);
  return new THREE.Vector3(-hx, 2 * eps, -hz).normalize();
}

// Extra footprints for Chapters 1-8 evolving districts so trees/rocks sit cleanly around them
const EVOLUTION_EXCLUSIONS = [
  { x: 12,  z: -36, hx: 14, hz: 10 }, // Ch1 Civic Hall
  { x: -8,  z: 55,  hx: 20, hz: 13 }, // Ch2 Land & School (clear of farmland terraces)
  { x: 64,  z: 48,  hx: 19, hz: 15 }, // Ch3 LGFV Cranes
  { x: 42,  z: 58,  hx: 22, hz: 7  }, // Ch3 Viaduct
  { x: -12, z: -64, hx: 24, hz: 16 }, // Ch4 Tech Park & Solar
  { x: 86,  z: -16, hx: 22, hz: 22 }, // Ch5 High-Rise Towers + East Boulevard (clear of crosswalk!)
  { x: 90,  z: 12,  hx: 11, hz: 10 }, // Ch6 Financial Tower
  { x: 104, z: 62,  hx: 25, hz: 15 }, // Ch7 Container Port
];

// Check whether a point is inside any building pad, bridge corridor, river, terrace, or evolving district
export function isClearOfStructures(x, z, margin = 3.2) {
  const rd = riverDistance(x, z);
  if (rd.abs < rd.hw + margin) return false;
  if (terrainHeight(x, z) < 0.85) return false;
  for (const pad of Object.values(PADS)) {
    if (padDistance(x, z, pad) < margin) return false;
  }
  for (const ex of EVOLUTION_EXCLUSIONS) {
    if (Math.abs(x - ex.x) < ex.hx + margin && Math.abs(z - ex.z) < ex.hz + margin) return false;
  }
  // Bridge approach corridor
  const bridgeDist = Math.abs(x - 0.5 + (z - 3) * 0.25);
  if (bridgeDist < 7.5 + margin * 0.5 && z > -24 && z < 34) return false;
  // Terraced farmland interior
  const outer = TERRACE_LEVELS[0];
  if (Math.hypot((x - outer.cx) / (outer.rx + 2.0), (z - outer.cz) / (outer.rz + 2.0)) < 1.02) return false;
  return true;
}

// Bridge geometry constants (exact shared coordinates for deck, piers, approaches, vehicles)
export const BRIDGE = {
  start: new THREE.Vector3(-9.0, 3.0, 21.5),   // South/near bank landing
  end:   new THREE.Vector3(7.5,  3.0, -14.5),  // North/far bank landing (Old Street edge)
  width: 6.4,
  deckY: 4.5,
  arches: 4,
};

// Landmark world anchors for interactive pins & camera raycasting
export const LANDMARKS = {
  plant:   { name: '临江化工园',   pos: new THREE.Vector3(-56, 15.0, -43), radius: 14, desc: '工厂和岗位为临江提供收入，排放经过河道流向清河。' },
  outfall: { name: '化工园排水口', pos: new THREE.Vector3(-64, 4.0, -35),  radius: 7,  desc: '从这里沿水流向下游，可以跟踪跨县的影响。' },
  bridge:  { name: '两县通道',     pos: new THREE.Vector3(-1, 8.0, 3),     radius: 9,  desc: '桥梁连接两岸，县界分开了财政账本。' },
  homes:   { name: '清河老街',     pos: new THREE.Vector3(46, 14.0, -23),  radius: 14, desc: '居民用水来自下游，水质改善和就业压力可以同时发生。' },
  works:   { name: '清河净水厂',   pos: new THREE.Vector3(26, 8.5, 35),    radius: 13, desc: '下游净水厂承担来水处理的成本。' },
  intake:  { name: '取水口',       pos: new THREE.Vector3(26, 3.6, 19.5),  radius: 7,  desc: '水厂从这里取水。处理成本取决于上游来水。' },
};

// Camera bookmarks pitched gently forward so golden sky & layered misty mountains crown the frame!
export const CAMERA_VIEWS = {
  valley:     { at: [-2, 13.5, -24],   offset: [-20, 26, 128] },
  plant:      { at: [-53, 8.5, -40],   offset: [14, 21, 58] },
  downstream: { at: [32, 6.5, 3],      offset: [-26, 30, 74] },
};
