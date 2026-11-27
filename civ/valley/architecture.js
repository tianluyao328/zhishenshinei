import * as THREE from 'three';
import { PADS, BRIDGE, WATER_Y, terrainHeight } from './layout.js';

/* ============================================================================
   V2 Hard-Surface Architectural Hero Assets (1990s Chinese River County)
   Museum-grade micro-detail: brick pilasters, enamel factory & shop signs,
   tank ladders & top railings, stepped matouqiang Old Street + warm lanterns,
   lived-in residential balconies (AC units, laundry, roof TV antennas & water
   towers), utility poles with sagging power lines, and courtyard village props.
   ============================================================================ */

export function buildArchitecture(tex, riverCurve, hyProps = {}) {
  const root = new THREE.Group();
  root.name = 'ValleyArchitecture';

  const mats = {
    brick: new THREE.MeshStandardMaterial({
      color: 0xc56e4d, map: tex.brickDiff, normalMap: tex.brickNorm,
      normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.85,
    }),
    brickDark: new THREE.MeshStandardMaterial({
      color: 0x994e35, map: tex.brickDiff, roughness: 0.88,
    }),
    chimneyBand: new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.78 }),
    cream: new THREE.MeshStandardMaterial({
      color: 0xfbf4e4, map: tex.plasterDiff || tex.concreteDiff,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.85,
    }),
    creamWarm: new THREE.MeshStandardMaterial({
      color: 0xf0e4cb, map: tex.plasterDiff || tex.concreteDiff,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.86,
    }),
    creamOchre: new THREE.MeshStandardMaterial({
      color: 0xe6d6b5, map: tex.plasterDiff || tex.concreteDiff,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.42, 0.42), roughness: 0.87,
    }),
    creamSage: new THREE.MeshStandardMaterial({ color: 0xe4e6d8, map: tex.plasterDiff || tex.concreteDiff, roughness: 0.87 }),
    plasterWhite: new THREE.MeshStandardMaterial({
      color: 0xf4eee0, map: tex.plasterDiff || null,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.85,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xdcd4c2, map: tex.paverDiff || tex.concreteDiff,
      normalMap: tex.paverNorm || null, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.86,
    }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x8f8a7c, roughness: 0.90 }),
    stone: new THREE.MeshStandardMaterial({
      color: 0xaba088, map: tex.stoneDiff, normalMap: tex.stoneNorm,
      normalScale: new THREE.Vector2(0.78, 0.78), roughness: 0.90,
    }),
    roofTileDark: new THREE.MeshStandardMaterial({
      color: 0x4b5657, map: tex.tileDiff, normalMap: tex.tileNorm,
      normalScale: new THREE.Vector2(0.88, 0.88), roughness: 0.78,
    }),
    roofTileRed: new THREE.MeshStandardMaterial({
      color: 0xbc5b3e, map: tex.tileDiff, normalMap: tex.tileNorm,
      normalScale: new THREE.Vector2(0.82, 0.82), roughness: 0.80,
    }),
    roofMetal: new THREE.MeshStandardMaterial({ color: 0x6f756b, roughness: 0.60, metalness: 0.28 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xcbc7bb, roughness: 0.44, metalness: 0.36 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x3e4642, roughness: 0.55, metalness: 0.45 }),
    tankCream: new THREE.MeshStandardMaterial({ color: 0xece3ce, roughness: 0.46, metalness: 0.22 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x734d33, roughness: 0.86 }),
    woodLight: new THREE.MeshStandardMaterial({ color: 0x9c744c, roughness: 0.88 }),
    hayGold: new THREE.MeshStandardMaterial({ color: 0xd0ae5c, roughness: 0.94 }),
    awningWarm: new THREE.MeshStandardMaterial({ color: 0xc97b49, roughness: 0.92 }),
    awningTeal: new THREE.MeshStandardMaterial({ color: 0x48756a, roughness: 0.92 }),
    awningBlue: new THREE.MeshStandardMaterial({ color: 0x496d88, roughness: 0.90 }),
    laundryRed: new THREE.MeshStandardMaterial({ color: 0xc95a4b, roughness: 0.9 }),
    laundryBlue: new THREE.MeshStandardMaterial({ color: 0x5c8ab0, roughness: 0.9 }),
    laundryWhite: new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.9 }),
    acWhite: new THREE.MeshStandardMaterial({ color: 0xebe8df, roughness: 0.65 }),
    glassDark: new THREE.MeshStandardMaterial({ color: 0x26383a, roughness: 0.24, metalness: 0.35 }),
    windowWarm: new THREE.MeshStandardMaterial({
      color: 0xffe2a8, emissive: new THREE.Color(0xffb454), emissiveIntensity: 0.35, roughness: 0.3,
    }),
    lanternGlow: new THREE.MeshStandardMaterial({
      color: 0xff7048, emissive: new THREE.Color(0xff6830), emissiveIntensity: 0.65, roughness: 0.35,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff3cf, emissive: new THREE.Color(0xffc970), emissiveIntensity: 0.5, roughness: 0.2,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      color: 0xa8a49c, map: tex.asphaltDiff || tex.roadDiff,
      normalMap: tex.asphaltNorm || null, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.88,
    }),
    roadLine: new THREE.MeshStandardMaterial({ color: 0xe9ddb8, roughness: 0.8 }),
    wireBlack: new THREE.MeshBasicMaterial({ color: 0x252c28 }),
    signFactory: new THREE.MeshStandardMaterial({ map: tex.signFactory, roughness: 0.55 }),
    shopSigns: tex.shopSigns.map(m => new THREE.MeshStandardMaterial({ map: m, roughness: 0.58 })),
    // Policy-reactive materials
    retrofitTeal: new THREE.MeshStandardMaterial({ color: 0x4a827d, roughness: 0.48, metalness: 0.25 }),
    stationWhite: new THREE.MeshStandardMaterial({ color: 0xf0ead9, roughness: 0.65 }),
    beaconTeal: new THREE.MeshStandardMaterial({
      color: 0x7df2d6, emissive: new THREE.Color(0x3ad6b4), emissiveIntensity: 1.6, toneMapped: false,
    }),
    warningRed: new THREE.MeshStandardMaterial({ color: 0xb84634, roughness: 0.72 }),
    expansionSteel: new THREE.MeshStandardMaterial({ color: 0x7f8b7d, roughness: 0.55, metalness: 0.35 }),
  };

  function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, h, mat, x, y, z, seg = 16, cast = true) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function pipe(parent, pts, radius, mat) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, pts.length * 6), radius, 8, false), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addGroundAO(parent, w, d, x, y, z, opacity = 0.48) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, opacity, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.04, z);
    parent.add(m);
  }

  // ==========================================================================
  // 1. UPSTREAM LINJIANG CHEMICAL WORKS (临江化工园 — V2 Micro-Detailed)
  // ==========================================================================
  const plant = new THREE.Group();
  plant.position.set(PADS.plant.x, PADS.plant.y, PADS.plant.z);
  plant.rotation.y = -PADS.plant.rot;
  root.add(plant);

  box(plant, 42, 4.4, 23, mats.stone, 0, -2.2, 0);
  box(plant, 42.6, 0.35, 23.6, mats.concrete, 0, 0.12, 0);
  addGroundAO(plant, 34, 19, 2, 0.28, -1, 0.46);

  // Perimeter wall + brick piers + red-brick plant gatehouse (门卫室)
  box(plant, 42, 1.0, 0.45, mats.concrete, 0, 0.72, -11.4);
  box(plant, 0.45, 1.0, 22.8, mats.concrete, -20.8, 0.72, 0);
  box(plant, 0.45, 1.0, 15.0, mats.concrete, 20.8, 0.72, -3.8);
  for (let x = -20; x <= 20; x += 5) box(plant, 0.65, 1.55, 0.65, mats.brickDark, x, 0.98, -11.4);
  // Gatehouse by east road exit
  box(plant, 3.2, 2.6, 3.0, mats.brick, 18.4, 1.5, 7.6);
  box(plant, 3.8, 0.24, 3.6, mats.concrete, 18.4, 2.9, 7.6);
  box(plant, 1.5, 1.0, 0.16, mats.windowWarm, 18.4, 1.65, 9.12, 0, 0, 0, false);

  // Cargo wharf with fenders, bollards, crane, stacked drums & wooden crates
  box(plant, 11.8, 4.2, 5.4, mats.stone, 7.5, -2.15, 13.8);
  box(plant, 12.2, 0.3, 5.7, mats.concrete, 7.5, 0.05, 13.8);
  for (let i = -4; i <= 4; i += 2) {
    cyl(plant, 0.36, 0.36, 0.35, mats.steelDark, 7.5 + i, -0.5, 16.6, 10);
    cyl(plant, 0.16, 0.20, 0.55, mats.steelDark, 7.5 + i, 0.42, 16.0, 8);
  }
  // Stacked shipping crates & industrial blue/red drums on wharf
  box(plant, 1.4, 1.1, 1.4, mats.woodLight, 3.5, 0.72, 13.2);
  box(plant, 1.1, 0.95, 1.1, mats.wood, 5.1, 0.65, 13.4, 0, 0.2, 0);
  box(plant, 0.95, 0.85, 0.95, mats.woodLight, 4.1, 1.65, 13.3, 0, -0.15, 0);
  for (let d = 0; d < 4; d++) {
    cyl(plant, 0.34, 0.34, 0.95, d % 2 === 0 ? mats.awningBlue : mats.brickDark, 14.5 + (d % 2) * 0.82, 0.68, 12.8 + Math.floor(d / 2) * 0.82, 10);
  }

  // Vintage dock jib crane (Hunyuan 3D sculpted hero prop with procedural fallback!)
  const crane = new THREE.Group();
  crane.position.set(11.2, 0.2, 13.5);
  plant.add(crane);
  if (hyProps.crane) {
    crane.add(hyProps.crane);
  } else {
    cyl(crane, 0.5, 0.72, 1.4, mats.steelDark, 0, 0.7, 0, 10);
    box(crane, 1.65, 1.55, 2.0, mats.brickDark, 0, 2.1, -0.2);
    box(crane, 1.2, 0.7, 0.14, mats.windowWarm, 0, 2.25, 0.82, 0, 0, 0, false);
    pipe(crane, [[0, 2.4, 0.5], [0, 6.4, 4.3]], 0.16, mats.steelDark);
    pipe(crane, [[0, 6.4, 4.3], [0, 3.1, 4.3]], 0.05, mats.steel);
  }
  // Parked 1990s blue Dongfeng truck right outside the chemical plant loading dock (zero extra bytes via clone!)
  if (hyProps.truck) {
    const yardTruck = hyProps.truck.clone();
    yardTruck.position.set(-1.5, 0.28, 7.6);
    yardTruck.rotation.y = Math.PI * 0.42;
    plant.add(yardTruck);
  }

  // Main Red-Brick Sawtooth Factory Hall with Architectural Brick Pilasters & Roof Vents
  const hallW = 20.0, hallH = 6.2, hallD = 11.6;
  const hallX = 2.0, hallZ = -1.6;
  box(plant, hallW, hallH, hallD, mats.brick, hallX, hallH * 0.5 + 0.25, hallZ);
  box(plant, hallW + 0.34, 1.15, hallD + 0.34, mats.stone, hallX, 0.75, hallZ);
  box(plant, hallW + 0.42, 0.30, hallD + 0.42, mats.concrete, hallX, hallH + 0.32, hallZ);

  // Structural brick pilasters along front facade dividing bays cleanly
  for (let i = 0; i <= 4; i++) {
    const px = hallX - hallW * 0.5 + i * (hallW / 4);
    box(plant, 0.52, hallH + 0.15, 0.36, mats.brickDark, px, hallH * 0.5 + 0.28, hallZ + hallD * 0.5 + 0.14);
  }
  // Authentic 1990s Enamel Factory Signboard 「临江化工总厂」 mounted proudly above main facade!
  box(plant, 6.8, 1.55, 0.18, mats.steelDark, hallX, hallH - 0.15, hallZ + hallD * 0.5 + 0.24);
  box(plant, 6.5, 1.35, 0.08, mats.signFactory, hallX, hallH - 0.15, hallZ + hallD * 0.5 + 0.34, 0, 0, 0, false);

  // 4 Sawtooth Roof Bays + Roof Exhaust Ventilator Cowls
  const bays = 4, bayW = hallW / bays, sawH = 3.0;
  const sawShape = new THREE.Shape();
  sawShape.moveTo(0, 0); sawShape.lineTo(bayW * 0.22, sawH); sawShape.lineTo(bayW, 0); sawShape.closePath();
  const sawGeo = new THREE.ExtrudeGeometry(sawShape, { depth: hallD - 0.2, bevelEnabled: false });
  sawGeo.translate(0, 0, -(hallD - 0.2) * 0.5);

  for (let i = 0; i < bays; i++) {
    const bx = hallX - hallW * 0.5 + i * bayW;
    const gable = new THREE.Mesh(sawGeo, mats.brick);
    gable.position.set(bx, hallH + 0.35, hallZ);
    gable.castShadow = true; gable.receiveShadow = true;
    plant.add(gable);
    const slopeLen = Math.hypot(bayW * 0.78, sawH) + 0.35;
    const slopeAng = Math.atan2(sawH, bayW * 0.78);
    box(plant, slopeLen, 0.22, hallD + 0.6, mats.roofTileDark,
      bx + bayW * 0.61, hallH + 0.35 + sawH * 0.52, hallZ, 0, 0, -slopeAng);
    const glassLen = Math.hypot(bayW * 0.22, sawH) * 0.85;
    const glassAng = Math.atan2(sawH, bayW * 0.22);
    box(plant, glassLen, 0.14, hallD - 1.0, mats.glassDark,
      bx + bayW * 0.11, hallH + 0.35 + sawH * 0.52, hallZ, 0, 0, glassAng);
    // Roof turbine exhaust vent on alternating sawtooth ridges
    if (i === 1 || i === 2) {
      cyl(plant, 0.28, 0.34, 0.9, mats.steel, bx + bayW * 0.35, hallH + sawH + 0.35, hallZ - 2.0, 10);
      cyl(plant, 0.48, 0.42, 0.28, mats.steelDark, bx + bayW * 0.35, hallH + sawH + 0.85, hallZ - 2.0, 10);
    }
  }

  // Recessed multi-pane industrial windows + sills + steel canopies
  for (let row = 0; row < 2; row++) {
    const wy = 2.6 + row * 2.25;
    for (let i = 0; i < 6; i++) {
      const wx = hallX - 7.8 + i * 3.1;
      if (row === 0 && (i === 1 || i === 4)) continue;
      if (row === 1 && (i === 2 || i === 3)) continue; // Clear space for factory signboard
      const isLit = (i + row) % 2 === 0;
      box(plant, 1.95, 1.45, 0.24, mats.concrete, wx, wy, hallZ + hallD * 0.5 + 0.04);
      box(plant, 2.15, 0.14, 0.36, mats.concrete, wx, wy - 0.74, hallZ + hallD * 0.5 + 0.14);
      box(plant, 1.65, 1.15, 0.12, isLit ? mats.windowWarm : mats.glassDark, wx, wy, hallZ + hallD * 0.5 + 0.12, 0, 0, 0, false);
      box(plant, 0.08, 1.2, 0.18, mats.steelDark, wx, wy, hallZ + hallD * 0.5 + 0.15, 0, 0, 0, false);
      box(plant, 1.7, 0.08, 0.18, mats.steelDark, wx, wy, hallZ + hallD * 0.5 + 0.15, 0, 0, 0, false);
    }
  }
  for (const dx of [hallX - 4.7, hallX + 4.6]) {
    box(plant, 3.2, 3.3, 0.35, mats.concrete, dx, 1.9, hallZ + hallD * 0.5 + 0.06);
    box(plant, 2.7, 2.9, 0.18, mats.steelDark, dx, 1.75, hallZ + hallD * 0.5 + 0.16);
    box(plant, 3.6, 0.18, 1.45, mats.roofMetal, dx, 3.75, hallZ + hallD * 0.5 + 0.76, 0.15, 0, 0);
  }

  // Side boiler annex
  box(plant, 6.2, 4.0, 7.6, mats.brickDark, hallX + 12.2, 2.25, hallZ - 1.5);
  box(plant, 6.6, 0.3, 8.0, mats.concrete, hallX + 12.2, 4.35, hallZ - 1.5);

  // Two Tall Tapered Banded Chimneys with Iron Tension Collars & Climbing Rungs
  const chimneyTopsWorld = [];
  const chimneySpecs = [
    { x: hallX - 7.8, z: hallZ - 7.2, h: 20.5, rBot: 1.45, rTop: 0.78 },
    { x: hallX - 3.0, z: hallZ - 7.6, h: 17.5, rBot: 1.25, rTop: 0.68 },
  ];
  for (const ch of chimneySpecs) {
    cyl(plant, ch.rBot * 1.28, ch.rBot * 1.42, 3.2, mats.stone, ch.x, 1.8, ch.z, 8);
    cyl(plant, ch.rTop, ch.rBot, ch.h, mats.brick, ch.x, ch.h * 0.5 + 2.4, ch.z, 16);
    for (const frac of [0.74, 0.87]) {
      const r = THREE.MathUtils.lerp(ch.rBot, ch.rTop, frac) + 0.04;
      cyl(plant, r * 0.98, r * 1.02, 1.45, mats.chimneyBand, ch.x, 2.4 + ch.h * frac, ch.z, 16);
    }
    // Iron tension bands along chimney height
    for (const frac of [0.28, 0.48, 0.65]) {
      const r = THREE.MathUtils.lerp(ch.rBot, ch.rTop, frac) + 0.06;
      cyl(plant, r, r, 0.14, mats.steelDark, ch.x, 2.4 + ch.h * frac, ch.z, 16);
    }
    cyl(plant, ch.rTop + 0.18, ch.rTop + 0.12, 0.45, mats.steelDark, ch.x, 2.4 + ch.h, ch.z, 16);
    const tip = new THREE.Object3D();
    tip.position.set(ch.x, 2.6 + ch.h, ch.z);
    plant.add(tip);
    chimneyTopsWorld.push(tip);
  }

  // Chemical Storage Tanks with Steel Ladders, Roof Safety Guardrails & Truss Pipe Bridges
  box(plant, 12.5, 0.7, 11.5, mats.concrete, -13.6, 0.55, 1.2);
  const tankSpecs = [
    { x: -16.8, z: 2.2, r: 2.3, h: 5.2 },
    { x: -12.0, z: 2.6, r: 2.1, h: 4.8 },
    { x: -14.2, z: -2.4, r: 1.9, h: 4.4 },
    { x: 15.2, z: -5.4, r: 1.75, h: 6.8 },
    { x: 18.6, z: -3.2, r: 1.65, h: 6.2 },
  ];
  for (const tk of tankSpecs) {
    cyl(plant, tk.r, tk.r, tk.h, mats.tankCream, tk.x, 0.85 + tk.h * 0.5, tk.z, 20);
    for (const f of [0.33, 0.68]) {
      cyl(plant, tk.r + 0.05, tk.r + 0.05, 0.14, mats.steel, tk.x, 0.85 + tk.h * f, tk.z, 20);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(tk.r + 0.08, 0.82, 20), mats.steel);
    roof.position.set(tk.x, 0.85 + tk.h + 0.40, tk.z);
    roof.castShadow = true;
    plant.add(roof);
    // Circular roof safety handrail ring + vertical steel maintenance ladder!
    const railRing = new THREE.Mesh(new THREE.TorusGeometry(tk.r - 0.15, 0.06, 6, 20), mats.steelDark);
    railRing.rotation.x = Math.PI / 2;
    railRing.position.set(tk.x, 0.85 + tk.h + 0.78, tk.z);
    plant.add(railRing);
    for (const sx of [-0.22, 0.22]) {
      box(plant, 0.07, tk.h + 0.8, 0.07, mats.steelDark, tk.x + sx, 0.85 + tk.h * 0.5 + 0.3, tk.z + tk.r + 0.14);
    }
    cyl(plant, 0.25, 0.25, 0.55, mats.steelDark, tk.x, 0.85 + tk.h + 0.9, tk.z, 8);
  }

  // Overhead Pipe Bridges with Diagonal Steel Truss Frames
  pipe(plant, [[-14.2, 5.5, -2.4], [-14.2, 7.2, -2.4], [-8.0, 7.2, -2.4]], 0.22, mats.steel);
  pipe(plant, [[-12.0, 5.8, 2.6], [-12.0, 6.8, 2.6], [-8.0, 6.8, 0.4]], 0.20, mats.steel);
  pipe(plant, [[15.2, 7.8, -5.4], [12.0, 7.8, -4.0], [11.5, 4.4, -3.2]], 0.18, mats.steel);
  for (const tx of [-10.8, -9.0]) {
    box(plant, 0.22, 7.0, 0.22, mats.steelDark, tx, 3.7, -2.4);
    box(plant, 0.22, 6.6, 0.22, mats.steelDark, tx, 3.5, 1.4);
    box(plant, 0.22, 0.22, 4.1, mats.steelDark, tx, 6.6, -0.5);
    box(plant, 0.12, 0.12, 4.3, mats.steelDark, tx, 5.4, -0.5, 0.42, 0, 0);
  }

  // Arched Outfall Culvert + Soft Radial Foam Splash
  const outfall = new THREE.Group();
  outfall.position.set(-5.8, -0.4, 11.8);
  plant.add(outfall);
  box(outfall, 4.6, 3.4, 2.0, mats.stone, 0, -0.5, 0);
  box(outfall, 2.1, 1.8, 2.4, mats.steelDark, 0, -0.85, 0.1);
  // Soft radial foamy discharge plume where effluent meets the river (shader, zero square edges)
  const foamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = exp(-r * r * 3.8) * (1.0 - smoothstep(0.45, 0.98, r));
        gl_FragColor = vec4(0.92, 0.96, 0.93, a * 0.58);
      }
    `,
  });
  const splash = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), foamMat);
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(0, -1.94, 2.5);
  outfall.add(splash);

  // Policy B Retrofit + Policy C Closure
  const plantRetrofit = new THREE.Group();
  plantRetrofit.visible = false;
  plant.add(plantRetrofit);
  cyl(plantRetrofit, 1.6, 1.6, 7.8, mats.retrofitTeal, 12.2, 4.1, 4.4, 18);
  cyl(plantRetrofit, 1.1, 1.1, 5.2, mats.stationWhite, 15.6, 2.8, 4.4, 16);
  pipe(plantRetrofit, [[12.2, 7.8, 4.4], [12.2, 8.6, 1.0], [10.0, 6.8, -1.0]], 0.28, mats.retrofitTeal);
  pipe(plantRetrofit, [[15.6, 5.2, 4.4], [12.2, 5.2, 4.4]], 0.24, mats.steel);
  box(plantRetrofit, 6.0, 0.4, 4.5, mats.concrete, 13.8, 0.35, 4.4);

  const plantClosure = new THREE.Group();
  plantClosure.visible = false;
  plant.add(plantClosure);
  for (const bx of [-3.5, 2.5, 8.5]) {
    box(plantClosure, 2.8, 0.45, 0.2, mats.warningRed, bx, 1.2, 10.6);
    box(plantClosure, 0.18, 1.4, 0.18, mats.steelDark, bx - 1.2, 0.7, 10.6);
    box(plantClosure, 0.18, 1.4, 0.18, mats.steelDark, bx + 1.2, 0.7, 10.6);
  }
  box(plantClosure, 3.0, 3.0, 0.25, mats.warningRed, hallX - 4.7, 1.8, hallZ + hallD * 0.5 + 0.28);
  box(plantClosure, 3.0, 3.0, 0.25, mats.warningRed, hallX + 4.6, 1.8, hallZ + hallD * 0.5 + 0.28);

  // ==========================================================================
  // 2. CENTRAL MULTI-ARCH STONE & CONCRETE BRIDGE (两县通道)
  // ==========================================================================
  const bridgeGroup = new THREE.Group();
  const bVec = BRIDGE.end.clone().sub(BRIDGE.start);
  const bLen = bVec.length();
  const bMid = BRIDGE.start.clone().add(BRIDGE.end).multiplyScalar(0.5);
  const bAngle = Math.atan2(bVec.x, bVec.z);
  bridgeGroup.position.set(bMid.x, 0, bMid.z);
  bridgeGroup.rotation.y = bAngle;
  root.add(bridgeGroup);

  const archSpan = bLen - 4.0, numArches = BRIDGE.arches, singleSpan = archSpan / numArches;
  const archRadius = singleSpan * 0.40, deckY = BRIDGE.deckY, springY = 0.75;

  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-bLen * 0.5, -2.5);
  spandrelShape.lineTo(-bLen * 0.5, deckY);
  spandrelShape.lineTo(bLen * 0.5, deckY);
  spandrelShape.lineTo(bLen * 0.5, -2.5);
  for (let i = numArches - 1; i >= 0; i--) {
    const cx = -archSpan * 0.5 + (i + 0.5) * singleSpan;
    spandrelShape.lineTo(cx + archRadius, -2.5);
    spandrelShape.lineTo(cx + archRadius, springY);
    spandrelShape.absarc(cx, springY, archRadius, 0, Math.PI, false);
    spandrelShape.lineTo(cx - archRadius, -2.5);
  }
  spandrelShape.closePath();

  const bridgeBodyGeo = new THREE.ExtrudeGeometry(spandrelShape, {
    depth: BRIDGE.width, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2,
  });
  bridgeBodyGeo.translate(0, 0, -BRIDGE.width * 0.5);
  bridgeBodyGeo.rotateY(Math.PI / 2);
  const bridgeBody = new THREE.Mesh(bridgeBodyGeo, mats.concrete);
  bridgeBody.castShadow = true; bridgeBody.receiveShadow = true;
  bridgeGroup.add(bridgeBody);

  for (let i = 0; i <= numArches; i++) {
    const pz = -archSpan * 0.5 + i * singleSpan;
    box(bridgeGroup, BRIDGE.width + 1.2, 3.6, 1.55, mats.stone, 0, 0.4, pz);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.9, 3.5, 4), mats.stone);
    nose.position.set(BRIDGE.width * 0.5 + 0.55, 0.35, pz); nose.rotation.y = Math.PI / 4;
    bridgeGroup.add(nose);
    const nose2 = nose.clone(); nose2.position.x = -(BRIDGE.width * 0.5 + 0.55);
    bridgeGroup.add(nose2);
  }

  box(bridgeGroup, BRIDGE.width - 1.1, 0.22, bLen + 2.0, mats.asphalt, 0, deckY + 0.08, 0);
  for (let z = -bLen * 0.44; z <= bLen * 0.44; z += 3.2) {
    box(bridgeGroup, 0.14, 0.04, 1.4, mats.roadLine, 0, deckY + 0.21, z, 0, 0, 0, false);
  }
  for (const sx of [-1, 1]) {
    const px = sx * (BRIDGE.width * 0.5 - 0.18);
    box(bridgeGroup, 0.72, 0.26, bLen + 2.0, mats.concrete, sx * (BRIDGE.width * 0.5 - 0.36), deckY + 0.16, 0);
    box(bridgeGroup, 0.34, 0.85, bLen + 1.6, mats.creamWarm, px, deckY + 0.65, 0);
    box(bridgeGroup, 0.44, 0.16, bLen + 1.8, mats.concrete, px, deckY + 1.12, 0);
    for (let z = -bLen * 0.38; z <= bLen * 0.38; z += bLen * 0.25) {
      if (hyProps.streetLamp) {
        const lamp = hyProps.streetLamp.clone();
        lamp.position.set(px, deckY + 1.12, z);
        lamp.rotation.y = sx > 0 ? Math.PI : 0;
        lamp.scale.setScalar(0.82);
        bridgeGroup.add(lamp);
      } else {
        cyl(bridgeGroup, 0.07, 0.10, 3.4, mats.steelDark, px, deckY + 2.6, z, 6);
        box(bridgeGroup, 0.9, 0.08, 0.08, mats.steelDark, px - sx * 0.42, deckY + 4.25, z);
        box(bridgeGroup, 0.34, 0.14, 0.22, mats.lampGlow, px - sx * 0.78, deckY + 4.16, z, 0, 0, 0, false);
      }
    }
  }

  // Animated 1990s Blue Truck, Cream Bus & River Cargo Barge
  const vehicles = [];
  function makeVehicle(bodyColor, len, h, isBus) {
    const v = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.52 });
    if (isBus) {
      box(v, 1.35, h, len, bMat, 0, h * 0.5 + 0.25, 0);
      box(v, 1.38, 0.45, len * 0.86, mats.glassDark, 0, h * 0.68 + 0.25, 0.1);
      box(v, 1.38, 0.18, len, mats.cream, 0, h + 0.3, 0);
    } else {
      box(v, 1.3, 1.05, 1.4, bMat, 0, 0.8, len * 0.3);
      box(v, 1.32, 0.42, 0.85, mats.glassDark, 0, 0.95, len * 0.38);
      box(v, 1.35, 0.65, len * 0.62, mats.wood, 0, 0.62, -len * 0.18);
    }
    for (const wz of [-len * 0.32, len * 0.32]) {
      for (const wx of [-0.66, 0.66]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10), mats.steelDark);
        wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, 0.26, wz); v.add(wheel);
      }
    }
    return v;
  }
  const truck = hyProps.truck ? hyProps.truck.clone() : makeVehicle(0x4b748a, 3.2, 1.3, false);
  const bus = hyProps.bus ? hyProps.bus.clone() : makeVehicle(0xeadcc0, 4.4, 1.55, true);
  bridgeGroup.add(truck, bus);
  vehicles.push({ mesh: truck, lane: -1.36, dir: 1, speed: 0.055, offset: 0.18 });
  vehicles.push({ mesh: bus, lane: 1.36, dir: -1, speed: 0.042, offset: 0.72 });

  const barge = new THREE.Group();
  if (hyProps.barge) {
    barge.add(hyProps.barge);
  } else {
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b3d3a, roughness: 0.75 });
    box(barge, 2.8, 0.85, 8.6, hullMat, 0, 0.32, 0);
    const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 1.9, 1.8, 4), hullMat);
    bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4;
    bow.scale.set(0.75, 1.0, 0.45); bow.position.set(0, 0.35, 5.1);
    barge.add(bow);
    box(barge, 2.2, 0.6, 4.4, mats.wood, 0, 0.82, 0.9);
    box(barge, 1.9, 0.55, 3.8, mats.stone, 0, 1.05, 0.9);
    box(barge, 2.1, 1.45, 2.1, mats.cream, 0, 1.45, -2.5);
    box(barge, 2.25, 0.18, 2.3, mats.roofTileRed, 0, 2.22, -2.5);
    box(barge, 1.7, 0.48, 2.16, mats.glassDark, 0, 1.65, -2.5);
  }
  // Animated V-shaped wake locked directly to the barge's local stern (-Z)!
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        // vUv.y = 1 at stern, 0 at trailing end
        float t = 1.0 - vUv.y;
        float spread = mix(0.16, 0.46, t);
        float d = abs(vUv.x - 0.5);
        float arm = exp(-pow((d - spread) * 14.0, 2.0));
        float churn = exp(-pow(d * 8.5, 2.0)) * (1.0 - t) * 0.50;
        float ripple = 0.72 + 0.28 * sin(t * 26.0 - uTime * 6.0);
        float fade = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.35, 1.0, t));
        float alpha = (arm * 0.72 + churn) * ripple * fade * 0.58;
        gl_FragColor = vec4(0.92, 0.96, 0.94, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const bargeWake = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 13.5), wakeMat);
  bargeWake.rotation.x = -Math.PI / 2;
  bargeWake.position.set(0, 0.09, -11.0);
  bargeWake.renderOrder = 2;
  barge.add(bargeWake);
  root.add(barge);

  const bargePose = { pos: new THREE.Vector3(), yaw: 0 };

  // ==========================================================================
  // 3. DOWNSTREAM QINGHE OLD STREET (Varied Courtyards, 马头墙, Signs & Lanterns!)
  // ==========================================================================
  const town = new THREE.Group();
  town.position.set(PADS.oldStreet.x, PADS.oldStreet.y, PADS.oldStreet.z);
  town.rotation.y = -PADS.oldStreet.rot;
  root.add(town);

  box(town, 50, 4.2, 16, mats.stone, 0, -2.1, 0);
  box(town, 50.4, 0.25, 16.4, mats.concrete, 0, 0.08, 0);
  for (const sx of [-19.5, 12.0]) {
    for (let st = 0; st < 6; st++) {
      box(town, 3.8, 0.36, 0.65, mats.stone, sx, -0.15 - st * 0.36, 8.3 + st * 0.55);
    }
  }
  for (let x = -23; x <= 23; x += 2.6) {
    if (Math.abs(x + 19.5) < 2.2 || Math.abs(x - 12.0) < 2.2) continue;
    box(town, 0.22, 0.85, 0.22, mats.concrete, x, 0.55, 7.8);
  }
  box(town, 48, 0.16, 0.28, mats.creamWarm, 0, 0.98, 7.8);
  // Quay stone mooring posts + small waterfront market stall umbrella + real 3D Poly Haven benches & streetlamps!
  for (const mx of [-22, -13, -3, 7, 17]) cyl(town, 0.24, 0.28, 0.7, mats.stone, mx, 0.4, 7.2, 8);
  if (hyProps.bench) {
    for (const bx of [-8.5, 4.5, 16.0]) {
      const b = hyProps.bench.clone();
      b.position.set(bx, 0.2, 6.2);
      town.add(b);
    }
  }
  if (hyProps.streetLamp) {
    for (const lx of [-16.5, -1.5, 13.5]) {
      const sl = hyProps.streetLamp.clone();
      sl.position.set(lx, 0.2, 7.1);
      sl.scale.setScalar(0.88);
      town.add(sl);
    }
  }
  if (hyProps.barrel) {
    for (const [bx, bz] of [[-2.0, 9.2], [-1.0, 9.5], [14.2, 7.5]]) {
      const bar = hyProps.barrel.clone();
      bar.position.set(bx, 0.2, bz);
      plant.add(bar);
    }
  }
  if (hyProps.roadBarrier) {
    const rb = hyProps.roadBarrier.clone();
    rb.position.set(6.5, 0.2, 10.6);
    rb.rotation.y = 0.06;
    plant.add(rb);
  }
  cyl(town, 0.06, 0.06, 2.2, mats.wood, -15.2, 1.1, 6.1, 6);
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.55, 8), mats.awningWarm);
  umb.position.set(-15.2, 2.25, 6.1); umb.castShadow = true; town.add(umb);

  const sampan = new THREE.Group();
  sampan.position.set(-14.0, -2.4, 10.2); sampan.rotation.y = 1.35;
  if (hyProps.sampan) {
    sampan.add(hyProps.sampan);
    // Second charming moored wupeng boat by the opposite upstream willow bank!
    const sampan2 = hyProps.sampan.clone();
    sampan2.position.set(-22.5, WATER_Y, 6.2);
    sampan2.rotation.y = 1.25;
    root.add(sampan2);
  } else {
    box(sampan, 1.2, 0.42, 4.2, mats.wood, 0, 0.15, 0);
    box(sampan, 1.0, 0.55, 1.4, mats.awningWarm, 0, 0.6, -0.2);
  }
  town.add(sampan);

  // Individually varied traditional courtyard houses with stepped 马头墙, wooden verandas, signs & warm lanterns!
  function makeOldShop(parent, cfg) {
    const { x, z, w, d, h, rotY = 0, awningMat, wallMat, hasMatou = false, signIdx = -1, lanterns = true } = cfg;
    const g = new THREE.Group();
    g.position.set(x, 0.2, z);
    g.rotation.y = rotY;
    parent.add(g);
    addGroundAO(g, w + 2.0, d + 2.0, 0, 0.02, 0, 0.42);

    box(g, w, h, d, wallMat, 0, h * 0.5, 0);
    box(g, w + 0.18, 0.65, d + 0.18, mats.stone, 0, 0.32, 0);

    // Timber shopfront + warm interior glow + sloped awning
    box(g, w * 0.74, 1.9, 0.24, mats.wood, 0, 1.15, d * 0.5 + 0.05);
    box(g, w * 0.56, 1.35, 0.14, mats.windowWarm, 0, 1.18, d * 0.5 + 0.13, 0, 0, 0, false);
    box(g, w * 0.86, 0.14, 1.3, awningMat, 0, 2.28, d * 0.5 + 0.64, 0.28, 0, 0);
    // Vintage Chinese shop signboard mounted cleanly above awning!
    if (signIdx >= 0) {
      box(g, 3.1, 0.78, 0.12, mats.wood, 0, 2.86, d * 0.5 + 0.16);
      box(g, 2.95, 0.64, 0.06, mats.shopSigns[signIdx % mats.shopSigns.length], 0, 2.86, d * 0.5 + 0.23, 0, 0, 0, false);
    }
    // Glowing warm red-amber lanterns hanging beneath the front eaves
    if (lanterns) {
      for (const lx of [-w * 0.34, w * 0.34]) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mats.lanternGlow);
        lan.scale.set(0.95, 1.25, 0.95);
        lan.position.set(lx, 2.08, d * 0.5 + 1.05);
        g.add(lan);
      }
    }

    // Upper floor timber windows + carved wooden balcony railing
    if (h > 3.9) {
      const nWin = Math.max(2, Math.floor(w / 2.2));
      for (let i = 0; i < nWin; i++) {
        const wx = -w * 0.32 + (nWin > 1 ? (i / (nWin - 1)) * w * 0.64 : 0);
        box(g, 0.95, 1.1, 0.2, mats.wood, wx, h - 1.15, d * 0.5 + 0.04);
        box(g, 0.72, 0.85, 0.12, i % 2 === 0 ? mats.windowWarm : mats.glassDark, wx, h - 1.15, d * 0.5 + 0.11, 0, 0, 0, false);
      }
      box(g, w * 0.78, 0.12, 0.45, mats.wood, 0, h - 1.85, d * 0.5 + 0.24);
      box(g, w * 0.78, 0.42, 0.08, mats.wood, 0, h - 1.58, d * 0.5 + 0.44);
    }

    // Clay-tiled gable roof + ridge cap
    const ridgeH = 1.85 + (w > 7 ? 0.35 : 0);
    const halfD = d * 0.5 + 0.72;
    const slopeLen = Math.hypot(halfD, ridgeH);
    const slopeAng = Math.atan2(ridgeH, halfD);
    const tri = new THREE.Shape();
    tri.moveTo(-d * 0.5, 0); tri.lineTo(0, ridgeH); tri.lineTo(d * 0.5, 0); tri.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false });
    gableGeo.translate(0, 0, -w * 0.5); gableGeo.rotateY(Math.PI / 2);
    const gm = new THREE.Mesh(gableGeo, wallMat);
    gm.position.y = h; gm.castShadow = true; gm.receiveShadow = true;
    g.add(gm);

    box(g, w + 1.1, 0.22, slopeLen, mats.roofTileDark, 0, h + ridgeH * 0.5, halfD * 0.5, slopeAng, 0, 0);
    box(g, w + 1.1, 0.22, slopeLen, mats.roofTileDark, 0, h + ridgeH * 0.5, -halfD * 0.5, -slopeAng, 0, 0);
    box(g, w + 1.25, 0.28, 0.36, mats.concreteDark, 0, h + ridgeH + 0.06, 0);

    // Traditional southern Chinese stepped white horse-head gable wall (马头墙)!
    if (hasMatou) {
      for (const side of [-1, 1]) {
        const mx = side * (w * 0.5 + 0.16);
        box(g, 0.34, h + 1.1, d + 0.4, mats.plasterWhite, mx, (h + 1.1) * 0.5, 0);
        box(g, 0.46, 0.18, d + 0.55, mats.roofTileDark, mx, h + 1.15, 0);
        box(g, 0.34, ridgeH + 0.5, d * 0.56, mats.plasterWhite, mx, h + (ridgeH + 0.5) * 0.5, 0);
        box(g, 0.46, 0.18, d * 0.62, mats.roofTileDark, mx, h + ridgeH + 0.55, 0);
      }
    }
  }

  const variedShops = [
    { x: -17.4, z: 2.3, w: 6.8, d: 5.2, h: 4.5, rotY: 0.03,  awningMat: mats.awningWarm, wallMat: mats.plasterWhite, hasMatou: true,  signIdx: 0 },
    { x: -10.0, z: 1.5, w: 6.2, d: 5.8, h: 3.6, rotY: -0.02, awningMat: mats.awningTeal, wallMat: mats.creamWarm,    hasMatou: false, signIdx: 1 },
    { x: -2.4,  z: 2.4, w: 7.8, d: 5.4, h: 5.1, rotY: 0.01,  awningMat: mats.awningWarm, wallMat: mats.plasterWhite, hasMatou: true,  signIdx: 2 },
    { x: 5.2,   z: 1.4, w: 5.8, d: 5.0, h: 3.8, rotY: 0.04,  awningMat: mats.awningBlue, wallMat: mats.creamOchre,   hasMatou: false, signIdx: 3 },
    { x: 11.8,  z: 2.2, w: 6.4, d: 5.6, h: 4.6, rotY: -0.03, awningMat: mats.awningTeal, wallMat: mats.cream,        hasMatou: true,  signIdx: 1 },
    { x: 19.0,  z: 1.3, w: 6.2, d: 5.2, h: 3.7, rotY: -0.05, awningMat: mats.awningWarm, wallMat: mats.creamWarm,    hasMatou: false, signIdx: -1 },
    // Rear courtyard wings enclosing authentic alleyway depth
    { x: -11.5, z: -5.4, w: 8.2, d: 4.6, h: 4.3, rotY: Math.PI, awningMat: mats.awningWarm, wallMat: mats.creamWarm, hasMatou: true, signIdx: -1, lanterns: false },
    { x: 3.8,   z: -5.6, w: 8.8, d: 4.8, h: 4.6, rotY: Math.PI, awningMat: mats.awningTeal, wallMat: mats.plasterWhite, hasMatou: false, signIdx: -1, lanterns: false },
  ];
  for (const cfg of variedShops) makeOldShop(town, cfg);

  // ==========================================================================
  // 4. UPPER TERRACE: 1990s 5-STORY RESIDENTIAL BLOCKS (Lived-in Soul!)
  // ==========================================================================
  const resGroup = new THREE.Group();
  resGroup.position.set(PADS.residences.x, PADS.residences.y, PADS.residences.z);
  resGroup.rotation.y = -PADS.residences.rot;
  root.add(resGroup);

  box(resGroup, 54, 4.2, 1.4, mats.stone, 0, -2.0, 12.2);

  const wallVariants = [mats.cream, mats.creamWarm, mats.creamOchre, mats.creamSage, mats.cream];
  const laundryMats = [mats.laundryRed, mats.laundryBlue, mats.laundryWhite];

  function makeResidentialBlock(parent, x, z, floors, baysX, rotY = 0, seed = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    parent.add(g);

    const bayW = 3.2, w = baysX * bayW + 1.2, d = 7.4, floorH = 2.65, h = floors * floorH;
    const wMat = wallVariants[seed % wallVariants.length];
    addGroundAO(g, w + 3.4, d + 3.4, 0, 0.05, 0, 0.50);

    box(g, w + 0.3, 1.4, d + 0.3, mats.stone, 0, 0.7, 0);
    box(g, w, h, d, wMat, 0, h * 0.5, 0);

    // Rooftop parapet, stairwell penthouse, steel lattice water tower, solar heater & Yagi TV antenna!
    box(g, w + 0.4, 0.75, d + 0.4, mats.concrete, 0, h + 0.32, 0);
    box(g, w - 0.6, 0.3, d - 0.6, mats.concreteDark, 0, h + 0.25, 0);
    box(g, 3.6, 2.2, 3.2, mats.creamWarm, 0, h + 1.2, -0.5);
    box(g, 3.9, 0.24, 3.5, mats.concrete, 0, h + 2.35, -0.5);

    // Elevated rooftop water tank on steel legs
    const tx = w * 0.28, tz = -1.2;
    for (const lx of [-0.55, 0.55]) for (const lz of [-0.55, 0.55]) {
      box(g, 0.1, 1.2, 0.1, mats.steelDark, tx + lx, h + 0.9, tz + lz);
    }
    cyl(g, 0.9, 0.9, 1.35, mats.tankCream, tx, h + 2.1, tz, 14);

    // Angled 1990s solar water heater panel on roof
    box(g, 2.1, 0.12, 1.5, mats.glassDark, -w * 0.25, h + 1.15, 0.8, 0.48, 0, 0);
    cyl(g, 0.22, 0.22, 2.0, mats.steel, -w * 0.25, h + 1.65, 0.15, 10).rotation.z = Math.PI / 2;

    // Classic 1990s rooftop Yagi TV antenna!
    const ax = -w * 0.32, az = -1.6;
    cyl(g, 0.04, 0.05, 3.4, mats.steelDark, ax, h + 2.0, az, 6);
    box(g, 1.5, 0.05, 0.05, mats.steel, ax, h + 3.4, az);
    box(g, 0.05, 0.05, 1.1, mats.steel, ax - 0.4, h + 3.4, az);
    box(g, 0.05, 0.05, 0.8, mats.steel, ax + 0.35, h + 3.4, az);

    // Ground-floor corner shop awning on front blocks
    if (seed <= 3) {
      box(g, 3.4, 0.14, 1.25, seed === 2 ? mats.awningBlue : mats.awningWarm, -w * 0.26, 2.35, d * 0.5 + 0.62, 0.26, 0, 0);
    }

    // Recessed 3D balconies with laundry, AC units & sun eyebrows
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * floorH + 1.45;
      box(g, w + 0.24, 0.16, d + 0.24, mats.concrete, 0, fl * floorH + 0.15, 0);
      for (let b = 0; b < baysX; b++) {
        const bx = -(baysX - 1) * bayW * 0.5 + b * bayW;
        const isBalcony = fl > 0 && (b % 2 === 0);
        const hash = fl * 7 + b * 13 + seed * 5;
        const lit = (hash % 5) === 0;
        if (isBalcony) {
          box(g, 2.35, 2.0, 0.32, mats.glassDark, bx, fy, d * 0.5 - 0.04, 0, 0, 0, false);
          if (lit) box(g, 1.3, 1.2, 0.12, mats.windowWarm, bx, fy + 0.15, d * 0.5 + 0.05, 0, 0, 0, false);
          box(g, 2.55, 0.18, 1.05, mats.concrete, bx, fl * floorH + 0.22, d * 0.5 + 0.45);
          box(g, 2.55, 0.85, 0.16, wMat, bx, fl * floorH + 0.68, d * 0.5 + 0.90);
          box(g, 2.6, 0.10, 0.20, mats.steelDark, bx, fl * floorH + 1.15, d * 0.5 + 0.90);
          box(g, 0.14, 2.2, 0.92, mats.creamWarm, bx - 1.22, fy, d * 0.5 + 0.44);
          box(g, 0.14, 2.2, 0.92, mats.creamWarm, bx + 1.22, fy, d * 0.5 + 0.44);
          // Lived-in tiny colorful laundry hanging in selected balconies!
          if (hash % 3 === 1) {
            box(g, 0.45, 0.62, 0.08, laundryMats[hash % 3], bx - 0.4, fy + 0.28, d * 0.5 + 0.62, 0, 0, 0, false);
            box(g, 0.40, 0.55, 0.08, laundryMats[(hash + 1) % 3], bx + 0.25, fy + 0.30, d * 0.5 + 0.62, 0, 0, 0, false);
          }
          // Small boxy white AC outdoor unit mounted on balcony flank
          if (hash % 4 === 2) {
            box(g, 0.62, 0.44, 0.28, mats.acWhite, bx + 0.72, fl * floorH + 0.58, d * 0.5 + 1.08);
          }
        } else {
          box(g, 1.75, 1.38, 0.22, mats.concrete, bx, fy + 0.1, d * 0.5 + 0.04);
          box(g, 1.48, 1.12, 0.12, lit ? mats.windowWarm : mats.glassDark, bx, fy + 0.1, d * 0.5 + 0.11, 0, 0, 0, false);
          box(g, 1.92, 0.14, 0.42, mats.concrete, bx, fy + 0.82, d * 0.5 + 0.22);
          if (fl > 0 && hash % 4 === 0) {
            box(g, 0.56, 0.40, 0.28, mats.acWhite, bx + 1.15, fy - 0.35, d * 0.5 + 0.18);
          }
        }
      }
    }
  }

  makeResidentialBlock(resGroup, -18, 2.0, 5, 4, 0.08, 1);
  makeResidentialBlock(resGroup, -3,  1.2, 5, 3, -0.04, 2);
  makeResidentialBlock(resGroup, 12,  1.8, 5, 4, 0.02, 3);
  makeResidentialBlock(resGroup, -10, -10.5, 4, 4, 0.05, 4);
  makeResidentialBlock(resGroup, 8,   -10.2, 5, 4, -0.06, 5);

  // ==========================================================================
  // 5. DOWNSTREAM QINGHE WATER TREATMENT PLANT (Safety Rails & Gatehouse!)
  // ==========================================================================
  const works = new THREE.Group();
  works.position.set(PADS.waterPlant.x, PADS.waterPlant.y, PADS.waterPlant.z);
  works.rotation.y = -PADS.waterPlant.rot;
  root.add(works);

  box(works, 34, 3.8, 25, mats.stone, 0, -1.9, 0);
  box(works, 34.4, 0.28, 25.4, mats.concrete, 0, 0.12, 0);
  box(works, 34.0, 1.5, 0.45, mats.creamWarm, 0, 0.95, 12.4);
  box(works, 34.0, 1.5, 0.45, mats.creamWarm, 0, 0.95, -12.4);
  box(works, 0.45, 1.5, 19.0, mats.creamWarm, -16.8, 0.95, -3.0);
  box(works, 0.45, 1.5, 25.0, mats.creamWarm, 16.8, 0.95, 0);
  // Compound entrance gatehouse + red-and-white lift barrier
  box(works, 2.6, 2.4, 2.4, mats.cream, -15.2, 1.4, 10.6);
  box(works, 2.9, 0.22, 2.7, mats.concrete, -15.2, 2.7, 10.6);
  box(works, 0.14, 0.14, 3.8, mats.warningRed, -16.8, 1.15, 8.6);

  const clarifierWaterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uClarity: { value: 1.0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uClarity;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float ring = sin(r * 24.0 - uTime * 1.4) * 0.5 + 0.5;
        float radialBaffle = smoothstep(0.92, 0.98, abs(sin(ang * 4.0))) * 0.08;
        vec3 cleanDeep = vec3(0.055, 0.42, 0.47);
        vec3 cleanBright = vec3(0.16, 0.72, 0.73);
        vec3 stressed = vec3(0.32, 0.46, 0.36);
        vec3 col = mix(cleanDeep, cleanBright, smoothstep(0.14, 0.88, r) * 0.76 + ring * 0.13);
        col = mix(stressed, col, uClarity);
        float weirRim = smoothstep(0.86, 0.96, r) * 0.28;
        gl_FragColor = vec4(col + weirRim - radialBaffle, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const scrapers = [];
  const basinSpecs = [
    { x: -7.6, z: -4.2, r: 5.1 },
    { x: 3.4,  z: -4.8, r: 4.8 },
    { x: -1.8, z: 5.4,  r: 5.0 },
  ];
  for (let i = 0; i < basinSpecs.length; i++) {
    const b = basinSpecs[i];
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, b.r + 0.65, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, b.r - 0.15, 0, Math.PI * 2, true);
    ringShape.holes.push(hole);
    const wallGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 1.45, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
    wallGeo.rotateX(-Math.PI / 2);
    const wall = new THREE.Mesh(wallGeo, mats.cream);
    wall.position.set(b.x, 0.22, b.z);
    wall.castShadow = true; wall.receiveShadow = true;
    works.add(wall);

    // Circular safety railing crowning the concrete basin rim!
    const basinRail = new THREE.Mesh(new THREE.TorusGeometry(b.r + 0.32, 0.055, 6, 32), mats.steelDark);
    basinRail.rotation.x = Math.PI / 2;
    basinRail.position.set(b.x, 2.25, b.z);
    works.add(basinRail);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(b.r - 0.08, 36), clarifierWaterMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(b.x, 1.25, b.z);
    works.add(disc);

    cyl(works, 0.75, 0.85, 1.65, mats.concrete, b.x, 1.1, b.z, 14);
    const scraper = new THREE.Group();
    scraper.position.set(b.x, 1.85, b.z);
    scraper.rotation.y = i * 2.1;
    box(scraper, b.r + 0.5, 0.20, 0.85, mats.steel, b.r * 0.5, 0, 0);
    box(scraper, b.r + 0.5, 0.08, 0.08, mats.steelDark, b.r * 0.5, 0.65, 0.4);
    box(scraper, b.r + 0.5, 0.08, 0.08, mats.steelDark, b.r * 0.5, 0.65, -0.4);
    for (let k = 0; k <= 4; k++) {
      const kx = (k / 4) * b.r;
      box(scraper, 0.08, 0.7, 0.08, mats.steelDark, kx, 0.35, 0.4);
      box(scraper, 0.08, 0.7, 0.08, mats.steelDark, kx, 0.35, -0.4);
    }
    cyl(scraper, 0.45, 0.45, 0.75, mats.retrofitTeal, 0, 0.42, 0, 12);
    works.add(scraper);
    scrapers.push(scraper);
  }

  box(works, 8.8, 4.4, 6.8, mats.cream, 11.2, 2.45, 4.8);
  box(works, 9.2, 0.32, 7.2, mats.concrete, 11.2, 4.72, 4.8);
  box(works, 3.8, 2.6, 3.4, mats.creamWarm, 10.6, 1.55, -2.5);
  box(works, 4.1, 0.25, 3.7, mats.concrete, 10.6, 2.9, -2.5);
  // Exterior pressure filter drums beside pump hall
  cyl(works, 0.75, 0.75, 2.8, mats.retrofitTeal, 13.8, 1.6, -2.4, 14);
  cyl(works, 0.75, 0.75, 2.8, mats.retrofitTeal, 13.8, 1.6, -4.4, 14);

  for (let i = 0; i < 3; i++) {
    box(works, 1.4, 1.1, 0.18, mats.glassDark, 8.6 + i * 2.5, 2.8, 8.22);
    box(works, 1.4, 1.1, 0.18, i === 1 ? mats.windowWarm : mats.glassDark, 8.6 + i * 2.5, 2.8, 1.38);
  }
  pipe(works, [[10.6, 1.2, -4.2], [10.6, 1.2, -12.6], [3.5, 1.0, -12.8], [3.5, 0.6, -15.8]], 0.28, mats.steel);
  pipe(works, [[-2.4, 1.0, -4.2], [7.2, 1.0, 2.0]], 0.24, mats.steel);
  pipe(works, [[3.4, 1.0, 5.4], [7.2, 1.0, 5.4]], 0.24, mats.steel);
  box(works, 4.4, 3.2, 3.6, mats.stone, 3.5, -1.5, -15.8);
  box(works, 4.6, 0.24, 3.8, mats.concrete, 3.5, 0.18, -15.8);
  cyl(works, 0.35, 0.35, 1.8, mats.steelDark, 3.5, 1.0, -15.8, 10);

  const worksExpansion = new THREE.Group();
  worksExpansion.visible = false;
  works.add(worksExpansion);
  cyl(worksExpansion, 1.35, 1.35, 4.6, mats.expansionSteel, -12.6, 2.5, 6.2, 16);
  cyl(worksExpansion, 1.35, 1.35, 4.6, mats.expansionSteel, -12.6, 2.5, 9.6, 16);
  box(worksExpansion, 4.2, 2.6, 5.2, mats.warningRed, -12.2, 1.5, 1.2);
  pipe(worksExpansion, [[-12.6, 4.2, 6.2], [-7.6, 2.2, 5.4]], 0.22, mats.steel);

  // ==========================================================================
  // 6. FOREGROUND VILLAGE FARMHOUSES + COURTYARD FENCES, HAYRICK & WELL
  // ==========================================================================
  function makeFarmhouse(x, z, rotY, scale = 1.0, withYard = false) {
    const g = new THREE.Group();
    const y = terrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    root.add(g);

    const w = 8.4, d = 5.6, h = 3.8;
    addGroundAO(g, w + 3.0, d + 3.0, 0, 0.05, 0, 0.44);
    box(g, w + 0.5, 2.8, d + 0.5, mats.stone, 0, -0.9, 0);
    box(g, w + 0.6, 0.22, d + 0.6, mats.concrete, 0, 0.52, 0);
    box(g, w, h, d, mats.creamWarm, 0, h * 0.5 + 0.5, 0);
    // Corner timber pilasters + horizontal eaves beam
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(g, 0.26, h + 0.1, 0.26, mats.wood, sx * (w * 0.5 - 0.05), h * 0.5 + 0.5, sz * (d * 0.5 - 0.05));
    }
    // Deep recessed wooden doorway + small sloped wooden porch awning & posts
    box(g, 1.55, 2.35, 0.28, mats.wood, -1.6, 1.7, d * 0.5 + 0.06);
    box(g, 1.15, 2.05, 0.14, mats.steelDark, -1.6, 1.65, d * 0.5 + 0.15);
    box(g, 2.4, 0.16, 1.35, mats.roofTileRed, -1.6, 3.05, d * 0.5 + 0.65, 0.24, 0, 0);
    cyl(g, 0.08, 0.09, 2.35, mats.wood, -2.6, 1.75, d * 0.5 + 1.15, 6);
    cyl(g, 0.08, 0.09, 2.35, mats.wood, -0.6, 1.75, d * 0.5 + 1.15, 6);
    // Multi-pane wooden window with shutters & stone sill
    box(g, 1.5, 1.3, 0.24, mats.wood, 1.8, 2.25, d * 0.5 + 0.06);
    box(g, 1.18, 0.98, 0.14, mats.windowWarm, 1.8, 2.25, d * 0.5 + 0.14, 0, 0, 0, false);
    box(g, 0.08, 1.0, 0.18, mats.wood, 1.8, 2.25, d * 0.5 + 0.17);
    box(g, 1.2, 0.08, 0.18, mats.wood, 1.8, 2.25, d * 0.5 + 0.17);
    box(g, 1.7, 0.16, 0.34, mats.stone, 1.8, 1.54, d * 0.5 + 0.14);
    if (withYard && hyProps.bench) {
      const fb = hyProps.bench.clone();
      fb.position.set(2.2, 0.2, d * 0.5 + 1.8);
      fb.scale.setScalar(0.85);
      g.add(fb);
    }
    box(g, 1.1, 1.0, 0.2, mats.wood, w * 0.5 + 0.05, 2.3, 0);
    box(g, 0.85, 0.78, 0.12, mats.windowWarm, w * 0.5 + 0.12, 2.3, 0, 0, 0, 0, false);

    const ridgeH = 2.4, halfD = d * 0.5 + 0.85;
    const slopeLen = Math.hypot(halfD, ridgeH), slopeAng = Math.atan2(ridgeH, halfD);
    const tri = new THREE.Shape();
    tri.moveTo(-d * 0.5, 0); tri.lineTo(0, ridgeH); tri.lineTo(d * 0.5, 0); tri.closePath();
    const gGeo = new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false });
    gGeo.translate(0, 0, -w * 0.5); gGeo.rotateY(Math.PI / 2);
    const gm = new THREE.Mesh(gGeo, mats.cream);
    gm.position.y = h + 0.4; gm.castShadow = true; gm.receiveShadow = true;
    g.add(gm);

    box(g, w + 1.3, 0.24, slopeLen, mats.roofTileRed, 0, h + 0.4 + ridgeH * 0.5, halfD * 0.5, slopeAng, 0, 0);
    box(g, w + 1.3, 0.24, slopeLen, mats.roofTileRed, 0, h + 0.4 + ridgeH * 0.5, -halfD * 0.5, -slopeAng, 0, 0);
    box(g, w + 1.45, 0.28, 0.34, mats.brickDark, 0, h + 0.4 + ridgeH + 0.06, 0);
    box(g, 0.85, 2.4, 0.85, mats.brick, -2.5, h + 2.2, -1.2);

    if (withYard) {
      // Woven rustic courtyard fence, golden hayrick, stacked firewood & stone well!
      for (let fx = -4.2; fx <= 4.2; fx += 1.4) box(g, 0.12, 1.1, 0.12, mats.wood, fx, 0.6, 5.4);
      box(g, 8.6, 0.10, 0.08, mats.woodLight, 0, 0.92, 5.4);
      box(g, 8.6, 0.10, 0.08, mats.woodLight, 0, 0.48, 5.4);
      // Golden hayrick dome beside barn
      cyl(g, 0.9, 1.35, 1.2, mats.hayGold, 5.6, 0.8, 1.4, 12);
      const hayTop = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.1, 12), mats.hayGold);
      hayTop.position.set(5.6, 1.85, 1.4); hayTop.castShadow = true; g.add(hayTop);
      // Stacked firewood under eaves
      box(g, 1.8, 0.75, 0.65, mats.wood, -5.0, 0.62, 0.4);
      // Little stone courtyard well
      cyl(g, 0.75, 0.82, 0.9, mats.stone, -3.4, 0.65, 4.1, 12);
    }
  }
  makeFarmhouse(PADS.farmUpper.x, PADS.farmUpper.z, 0.42, 1.0, true);
  makeFarmhouse(PADS.farmLower.x, PADS.farmLower.z, 0.26, 0.86, false);

  // ==========================================================================
  // 7. 1990s CONCRETE UTILITY POLES + GRACEFULLY SAGGING POWER LINES!
  // ==========================================================================
  function addPowerLine(coords) {
    const tipsL = [], tipsR = [];
    for (let i = 0; i < coords.length; i++) {
      const [px, pz] = coords[i];
      const py = terrainHeight(px, pz);
      const next = coords[Math.min(i + 1, coords.length - 1)];
      const prev = coords[Math.max(i - 1, 0)];
      const ang = Math.atan2(next[1] - prev[1], next[0] - prev[0]);

      const pole = new THREE.Group();
      pole.position.set(px, py, pz);
      pole.rotation.y = -ang;
      root.add(pole);

      cyl(pole, 0.11, 0.18, 6.2, mats.concrete, 0, 2.9, 0, 7);
      box(pole, 0.14, 0.14, 2.1, mats.steelDark, 0, 5.55, 0);
      for (const iz of [-0.85, 0.85]) {
        cyl(pole, 0.08, 0.08, 0.18, mats.plasterWhite, 0, 5.72, iz, 6, false);
      }
      pole.updateMatrixWorld(true);
      tipsL.push(new THREE.Vector3(0, 5.75, -0.85).applyMatrix4(pole.matrixWorld));
      tipsR.push(new THREE.Vector3(0, 5.75, 0.85).applyMatrix4(pole.matrixWorld));
    }
    // Draw natural catenary sagging black power wires between poles
    for (const tipSet of [tipsL, tipsR]) {
      for (let i = 0; i < tipSet.length - 1; i++) {
        const a = tipSet[i], b = tipSet[i + 1];
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y -= Math.min(1.4, a.distanceTo(b) * 0.055);
        const wireCurve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const wMesh = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 12, 0.045, 4, false), mats.wireBlack);
        root.add(wMesh);
      }
    }
  }
  // South bank village-to-bridge-to-water-plant utility line
  addPowerLine([[-58, 25.5], [-40, 23.5], [-21, 23.5], [-11, 24.5], [4, 28.5], [16, 31.5]]);
  // North bank factory-to-bridge-to-old-street utility line
  addPowerLine([[-36, -40], [-19, -26.5], [-2, -18.5], [13, -15.5], [30, -14.5]]);

  // ==========================================================================
  // 8. POLICY MONITORING STATIONS & GOLDEN COUNTY BOUNDARY RIBBON
  // ==========================================================================
  const monitoringStations = new THREE.Group();
  monitoringStations.visible = false;
  root.add(monitoringStations);

  const stationCoords = [[-34, -22], [-2, -15], [16, 19]];
  for (const [sx, sz] of stationCoords) {
    const st = new THREE.Group();
    st.position.set(sx, terrainHeight(sx, sz), sz);
    box(st, 2.2, 2.0, 2.2, mats.concrete, 0, -0.4, 0);
    box(st, 1.8, 1.9, 1.8, mats.stationWhite, 0, 1.35, 0);
    box(st, 2.1, 0.2, 2.1, mats.retrofitTeal, 0, 2.38, 0);
    box(st, 1.4, 0.1, 1.0, mats.glassDark, 0, 2.85, 0, 0.35, 0, 0);
    cyl(st, 0.08, 0.08, 3.6, mats.steel, 0.65, 3.5, -0.5, 8);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mats.beaconTeal);
    beacon.position.set(0.65, 5.4, -0.5);
    st.add(beacon);
    monitoringStations.add(st);
  }

  const countyBoundary = new THREE.Group();
  countyBoundary.visible = false;
  root.add(countyBoundary);

  const boundMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false,
  });
  for (let i = 0; i < 42; i++) {
    if (i % 2 === 1) continue;
    const z0 = -85 + i * 3.8, z1 = z0 + 2.4;
    const x0 = -24 + (z0 + 18) * 0.28, x1 = -24 + (z1 + 18) * 0.28;
    const y0 = Math.max(WATER_Y + 0.35, terrainHeight(x0, z0) + 0.55);
    const y1 = Math.max(WATER_Y + 0.35, terrainHeight(x1, z1) + 0.55);
    const segLen = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, segLen), boundMat);
    dash.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    dash.lookAt(x1, y1, z1);
    countyBoundary.add(dash);
  }

  root.updateMatrixWorld(true);
  const chimneyTips = chimneyTopsWorld.map(o => o.getWorldPosition(new THREE.Vector3()));

  return {
    group: root,
    chimneyTips,
    bargePose,
    policy: { plantRetrofit, plantClosure, worksExpansion, monitoringStations, countyBoundary },
    setMood(mode) {
      const dusk = mode === 'dusk';
      mats.windowWarm.emissiveIntensity = dusk ? 1.85 : 0.32;
      mats.lanternGlow.emissiveIntensity = dusk ? 2.25 : 0.55;
      mats.lampGlow.emissiveIntensity = dusk ? 2.4 : 0.45;
    },
    setPolicyVisuals(phase, choice) {
      const activeA = phase === 2 && choice === 0;
      const activeB = phase > 0 && choice === 1;
      const activeC = phase > 0 && choice === 2;
      plantRetrofit.visible = activeB;
      monitoringStations.visible = activeB;
      plantClosure.visible = activeC;
      worksExpansion.visible = activeA;
      clarifierWaterMat.uniforms.uClarity.value =
        phase === 0 ? 0.92 : choice === 0 ? (phase === 2 ? 0.28 : 0.52) : 1.0;
    },
    update(time, dt, reduceMotion) {
      if (reduceMotion) return;
      clarifierWaterMat.uniforms.uTime.value = time;
      wakeMat.uniforms.uTime.value = time;
      for (let i = 0; i < scrapers.length; i++) {
        scrapers[i].rotation.y += dt * (0.14 + i * 0.02);
      }
      for (const v of vehicles) {
        const u = (time * v.speed + v.offset) % 1;
        const z = THREE.MathUtils.lerp(-bLen * 0.44, bLen * 0.44, v.dir > 0 ? u : 1 - u);
        v.mesh.position.set(v.lane, deckY + 0.18, z);
        v.mesh.rotation.y = v.dir > 0 ? 0 : Math.PI;
      }
      if (riverCurve) {
        const u = (time * 0.014 + 0.44) % 1;
        const pos = riverCurve.getPointAt(u);
        const tang = riverCurve.getTangentAt(u);
        const yaw = Math.atan2(tang.x, tang.z);
        barge.position.set(pos.x, WATER_Y + Math.sin(time * 1.6) * 0.06, pos.z);
        barge.rotation.y = yaw;
        bargePose.pos.copy(barge.position);
        bargePose.yaw = yaw;
      }
      if (monitoringStations.visible) {
        mats.beaconTeal.emissiveIntensity = 1.1 + 0.8 * Math.sin(time * 3.4);
      }
    },
  };
}
