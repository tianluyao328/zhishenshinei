import * as THREE from 'three';
import { WATER_Y, terrainHeight, riverAtX } from './layout.js';

/* ============================================================================
   Evolving Qingchuan City (Chapters 1 -> 8 Unified A1 3D World)
   Builds modular era districts around the core river valley so the city
   visibly grows from a 1994 county town into a modern industrial & port city
   as the player progresses through 《置身事内》.
   Supports zero-friction hot-swapping for the 5 upcoming Hunyuan 3D GLBs:
   bus, excavator, ev, containership, tricycle.
   ============================================================================ */

export const CHAPTER_ERAS = {
  1: { label: '1994 · 沿江县城',   title: '谁来做决定',   view: { at: [4, 11, -24],   offset: [-24, 34, 118] } },
  2: { label: '土地与财政',        title: '钱从哪里来',   view: { at: [-8, 8, 36],    offset: [-28, 38, 86] } },
  3: { label: '基建与城投',        title: '借来的未来',   view: { at: [58, 12, 42],   offset: [-38, 36, 84] } },
  4: { label: '产业与新能源',      title: '产业怎样长大', view: { at: [-12, 14, -64], offset: [20, 32, 94] } },
  5: { label: '高密城市化',        title: '城市为了谁',   view: { at: [72, 14, -18],  offset: [-42, 36, 94] } },
  6: { label: '金融与信用传导',    title: '风险如何传染', view: { at: [72, 16, 2],    offset: [-54, 38, 96] } },
  7: { label: '外贸与集装箱大港',  title: '内外如何相连', view: { at: [92, 11, 38],   offset: [-48, 32, 82] } },
  8: { label: '置身事内 · 全景',   title: '带着条件判断', view: { at: [24, 15, -4],   offset: [-22, 52, 192] } },
};

export const CHAPTER_LANDMARKS = {
  1: [
    { id: 'civic', name: '青川政务中枢', pos: new THREE.Vector3(12, 16, -36), radius: 13, desc: '条块协调与审批统筹的县级中枢，连接各职能部门与基层。' },
    { id: 'plant', name: '临江化工园',   pos: new THREE.Vector3(-56, 15, -43), radius: 14, desc: '上游工业税源与招商重点，也带来跨县环境外部性。' },
    { id: 'homes', name: '清河老街',     pos: new THREE.Vector3(46, 14, -23),  radius: 14, desc: '老城区居民与商户集中地，直接承受公共服务与治理结果。' },
  ],
  2: [
    { id: 'land',   name: '开发新区地块', pos: new THREE.Vector3(-16, 10, 54), radius: 14, desc: '工业用地低价招商换长期税基，商住用地高价出让补前期投入。' },
    { id: 'school', name: '县乡公共服务', pos: new THREE.Vector3(0, 11, 56),   radius: 12, desc: '基层教育与医疗支出刚性强，依赖上下级转移支付保障。' },
    { id: 'civic',  name: '财政统筹中心', pos: new THREE.Vector3(12, 16, -36), radius: 13, desc: '分税制后，地方需要在事权、财力与激励之间重新平衡。' },
  ],
  3: [
    { id: 'lgfv',    name: '城投基建新区', pos: new THREE.Vector3(64, 24, 48), radius: 16, desc: '平台公司以土地和未来收益融资修路建城，也积累刚性到期本息。' },
    { id: 'viaduct', name: '新区高架主干道', pos: new THREE.Vector3(42, 12, 58), radius: 12, desc: '基础设施社会收益高，但自身收费难覆盖短期债务本息。' },
    { id: 'works',   name: '清河净水厂',   pos: new THREE.Vector3(26, 9, 35),  radius: 12, desc: '老城区公用设施与新区开发共同竞争有限的财政资金。' },
  ],
  4: [
    { id: 'techpark', name: '青川高新产业园', pos: new THREE.Vector3(-12, 16, -64), radius: 16, desc: '政府引导基金与配套设施推动产业升级，关键在于退补后的真实竞争力。' },
    { id: 'solar',    name: '光伏与风电基地', pos: new THREE.Vector3(-14, 26, -84), radius: 16, desc: '规模经济与学习曲线压低成本，但过度补贴与盲目扩产会引发产能过剩。' },
    { id: 'plant',    name: '传统化工老厂',   pos: new THREE.Vector3(-56, 15, -43), radius: 14, desc: '传统高耗能产业与新兴绿色制造并存，转型需要就业与财税缓冲。' },
  ],
  5: [
    { id: 'highrise', name: '东岸高层新城', pos: new THREE.Vector3(84, 34, -20), radius: 18, desc: '商品房集聚与高房价抬高居住成本，人口流入需要同步匹配户籍与公共服务。' },
    { id: 'homes',    name: '清河老街片区', pos: new THREE.Vector3(46, 14, -23), radius: 14, desc: '一河之隔的新旧对照：土地资本化收益与居民生活压力同框呈现。' },
    { id: 'civic',    name: '公共服务配置', pos: new THREE.Vector3(12, 16, -36), radius: 13, desc: '让土地、资金与公共服务跟着人的流动走，是城市化的核心考题。' },
  ],
  6: [
    { id: 'finance',  name: '青川金融中枢', pos: new THREE.Vector3(90, 38, 12),  radius: 16, desc: '银行信贷连接房企、城投平台与居民按揭，资产价格下跌会沿杠杆链条放大。' },
    { id: 'highrise', name: '居民按揭楼盘', pos: new THREE.Vector3(84, 34, -20), radius: 16, desc: '房价是账面资产，月供是刚性现金流出，高杠杆下净资产最先承压。' },
    { id: 'lgfv',     name: '平台在建工程', pos: new THREE.Vector3(64, 24, 46),  radius: 15, desc: '土地回款转弱时，短债长投的项目面临续贷与流动性挤压。' },
  ],
  7: [
    { id: 'port',     name: '青川外贸集装箱港', pos: new THREE.Vector3(102, 22, 42), radius: 18, desc: '强劲制造能力通过港口连接全球市场，也带来贸易顺差与外部摩擦。' },
    { id: 'ship',     name: '远洋集装箱货轮',   pos: new THREE.Vector3(114, 10, 38), radius: 14, desc: '国内高储蓄、高投资与外部需求失衡互为镜像，扩大内需需提高居民收入份额。' },
    { id: 'techpark', name: '出口制造基地',     pos: new THREE.Vector3(-12, 16, -64), radius: 15, desc: '产业链完整带来出口竞争力，也要求更均衡的国内消费市场承接。' },
  ],
  8: [
    { id: 'civic',    name: '青川政务中枢',   pos: new THREE.Vector3(12, 16, -36),  radius: 14, desc: '理解中国经济，要从地方政府所处的约束条件、信息结构与激励出发。' },
    { id: 'techpark', name: '产业升级高地',   pos: new THREE.Vector3(-12, 16, -64), radius: 15, desc: '从追赶型投资转向创新驱动，需要更清晰的市场边界与退出机制。' },
    { id: 'highrise', name: '现代城市生活',   pos: new THREE.Vector3(84, 34, -20),  radius: 16, desc: '发展最终落脚于普通人的就业、住房、服务与可预期机会。' },
    { id: 'port',     name: '内外相连大港',   pos: new THREE.Vector3(102, 22, 42),  radius: 16, desc: '带着条件做判断，在现实约束中寻找更稳健的平衡。' },
  ],
};

export function buildEvolution(tex, hyProps = {}) {
  const root = new THREE.Group();
  root.name = 'QingchuanEvolution';

  const mats = {
    cream: new THREE.MeshStandardMaterial({
      color: 0xf6eedb, map: tex.plasterDiff || tex.concreteDiff,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.85,
    }),
    creamWarm: new THREE.MeshStandardMaterial({
      color: 0xeadcc0, map: tex.plasterDiff || tex.concreteDiff,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.86,
    }),
    stone: new THREE.MeshStandardMaterial({
      color: 0xa69b84, map: tex.stoneDiff, normalMap: tex.stoneNorm,
      normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.9,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xd7cfc0, map: tex.paverDiff || tex.concreteDiff,
      normalMap: tex.paverNorm || null, normalScale: new THREE.Vector2(0.58, 0.58), roughness: 0.86,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      color: 0xb0aca2, map: tex.asphaltDiff || tex.roadDiff,
      normalMap: tex.asphaltNorm || null, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.88,
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      color: 0x898476, map: tex.plasterDiff || null,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.9,
    }),
    facadeModernCream: new THREE.MeshStandardMaterial({
      color: 0xffffff, map: tex.facadeModernCream,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.28, 0.28), roughness: 0.76,
    }),
    facadeModernWarm: new THREE.MeshStandardMaterial({
      color: 0xffffff, map: tex.facadeModernWarm,
      normalMap: tex.plasterNorm || null, normalScale: new THREE.Vector2(0.28, 0.28), roughness: 0.78,
    }),
    facadeGlass: new THREE.MeshStandardMaterial({
      color: 0xffffff, map: tex.facadeGlass, roughness: 0.20, metalness: 0.52,
    }),
    roofTeal: new THREE.MeshStandardMaterial({ color: 0x3f6458, roughness: 0.74 }),
    roofRed: new THREE.MeshStandardMaterial({
      color: 0xb65439, map: tex.tileDiff, normalMap: tex.tileNorm,
      normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.8,
    }),
    glassModern: new THREE.MeshStandardMaterial({ color: 0x457082, roughness: 0.18, metalness: 0.55 }),
    glassDark: new THREE.MeshStandardMaterial({ color: 0x26383a, roughness: 0.24, metalness: 0.35 }),
    solarBlue: new THREE.MeshStandardMaterial({ color: 0x1f4568, roughness: 0.16, metalness: 0.6 }),
    craneOrange: new THREE.MeshStandardMaterial({ color: 0xd97432, roughness: 0.58, metalness: 0.25 }),
    craneYellow: new THREE.MeshStandardMaterial({ color: 0xe3b23c, roughness: 0.56, metalness: 0.2 }),
    gantryRed: new THREE.MeshStandardMaterial({ color: 0xc24936, roughness: 0.52, metalness: 0.3 }),
    whiteClean: new THREE.MeshStandardMaterial({ color: 0xf4f2ea, map: tex.plasterDiff || null, roughness: 0.68 }),
    safetyNet: new THREE.MeshStandardMaterial({ color: 0x498470, map: tex.plasterDiff || null, roughness: 0.92 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x3f4744, roughness: 0.55, metalness: 0.45 }),
    flagRed: new THREE.MeshStandardMaterial({ color: 0xc83e2b, roughness: 0.75, side: THREE.DoubleSide }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd4ad62, roughness: 0.38, metalness: 0.65 }),
    windowWarm: new THREE.MeshStandardMaterial({
      color: 0xffe4aa, emissive: new THREE.Color(0xffb554), emissiveIntensity: 0.35, roughness: 0.3,
    }),
    containers: [
      new THREE.MeshStandardMaterial({ color: 0xb84f3b, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0x3b6d7c, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0x4d7a59, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0xcf9442, roughness: 0.68 }),
    ],
  };

  function placeProp(parent, template, x, y, z, rotY = 0, scale = 1.0) {
    if (!template) return;
    const p = template.clone();
    p.position.set(x, y, z);
    p.rotation.y = rotY;
    p.scale.setScalar(scale);
    parent.add(p);
  }

  function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, h, mat, x, y, z, seg = 14) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // Animated groups updated in frame loop
  const craneJibs = [];
  const windRotors = [];
  const animatedVehicles = [];

  // ==========================================================================
  // ERA 1 (Always visible): 青川政务中枢 (Municipal Hall) + 农用三轮车
  // ==========================================================================
  const era1 = new THREE.Group();
  root.add(era1);

  const civicX = 12, civicZ = -36;
  const civicY = terrainHeight(civicX, civicZ);
  const civic = new THREE.Group();
  civic.position.set(civicX, civicY, civicZ);
  civic.rotation.y = -0.15;
  era1.add(civic);

  // Heavy stone plaza plinth grounding cleanly into hillside
  box(civic, 24, 5.2, 16, mats.stone, 0, -2.5, 0);
  box(civic, 24.4, 0.25, 16.4, mats.concrete, 0, 0.15, 0);
  // Symmetrical 1990s County Government Hall with grand colonnade & pitched teal roof
  box(civic, 18, 7.6, 8.6, mats.cream, 0, 4.0, -2.2);
  box(civic, 18.6, 0.45, 9.2, mats.concrete, 0, 8.0, -2.2);
  box(civic, 8.4, 2.2, 6.2, mats.creamWarm, 0, 9.2, -2.2);
  box(civic, 19.2, 0.9, 9.6, mats.roofTeal, 0, 8.5, -2.2);
  // Front stone columns + grand portico + crimson emblem star
  for (let i = -3; i <= 3; i++) {
    cyl(civic, 0.28, 0.34, 6.8, mats.whiteClean, i * 2.1, 3.6, 2.8, 10);
  }
  box(civic, 14.5, 0.95, 2.2, mats.creamWarm, 0, 7.3, 2.4);
  box(civic, 1.1, 1.1, 0.22, mats.flagRed, 0, 7.35, 3.55);
  // Front windows
  for (let row = 0; row < 2; row++) {
    for (let i = -3; i <= 3; i++) {
      if (row === 0 && i === 0) continue;
      box(civic, 1.2, 1.35, 0.16, (row + i) % 3 === 0 ? mats.windowWarm : mats.glassDark, i * 2.2, 2.5 + row * 2.7, 2.15, 0, 0, 0, false);
    }
  }
  // Flagpole with red banner in forecourt + grand entry steps + real 3D Poly Haven lamps & benches!
  for (let st = 0; st < 3; st++) {
    box(civic, 11.5 + st * 1.1, 0.26, 2.2 + st * 0.55, mats.stone, 0, 0.35 + (2 - st) * 0.24, 3.2 + st * 0.3);
  }
  cyl(civic, 0.08, 0.12, 10.5, mats.whiteClean, 0, 5.4, 6.2, 8);
  box(civic, 2.4, 1.4, 0.08, mats.flagRed, 1.25, 9.8, 6.2);
  placeProp(civic, hyProps.streetLamp, -9.8, 0.25, 6.5, 0, 0.92);
  placeProp(civic, hyProps.streetLamp, 9.8, 0.25, 6.5, Math.PI, 0.92);
  placeProp(civic, hyProps.bench, -6.2, 0.25, 6.4, 0, 0.9);
  placeProp(civic, hyProps.bench, 6.2, 0.25, 6.4, 0, 0.9);

  // Charming 1990s Rural Farm Tricycle parked beside the foreground farmhouse!
  const triX = -43.5, triZ = 22.8;
  const tricycle = new THREE.Group();
  tricycle.position.set(triX, terrainHeight(triX, triZ), triZ);
  tricycle.rotation.y = 0.65;
  if (hyProps.tricycle) {
    tricycle.add(hyProps.tricycle);
  } else {
    box(tricycle, 1.3, 0.55, 1.6, mats.roofTeal, 0, 0.65, -0.4);
    box(tricycle, 0.7, 0.75, 0.7, mats.roofTeal, 0, 0.72, 0.85);
    box(tricycle, 1.0, 0.45, 1.2, mats.creamWarm, 0, 1.05, -0.4);
    cyl(tricycle, 0.32, 0.32, 0.18, mats.steelDark, -0.68, 0.32, -0.45, 10).rotation.z = Math.PI / 2;
    cyl(tricycle, 0.32, 0.32, 0.18, mats.steelDark, 0.68, 0.32, -0.45, 10).rotation.z = Math.PI / 2;
    cyl(tricycle, 0.30, 0.30, 0.18, mats.steelDark, 0, 0.30, 1.15, 10).rotation.z = Math.PI / 2;
  }
  era1.add(tricycle);

  // ==========================================================================
  // ERA 2 (Ch 2+): 土地财政开发地块 + 工业标准厂房 + 县乡学校 (Clear of farmland!)
  // ==========================================================================
  const era2 = new THREE.Group();
  era2.visible = false;
  root.add(era2);

  const lX = -8, lZ = 55, lY = terrainHeight(lX, lZ);
  const landZone = new THREE.Group();
  landZone.position.set(lX, lY, lZ);
  landZone.rotation.y = 0.14;
  era2.add(landZone);

  box(landZone, 36, 4.4, 22, mats.stone, 0, -2.2, 0);
  box(landZone, 36.4, 0.25, 22.4, mats.concrete, 0, 0.12, 0);
  // Standard low-price industrial park factory shed (warm plaster + steel ribs + roller dock)
  box(landZone, 14, 4.8, 9.4, mats.cream, -9.0, 2.5, -2.2);
  box(landZone, 14.4, 0.55, 9.8, mats.roofTeal, -9.0, 5.15, -2.2);
  box(landZone, 10.5, 1.1, 3.6, mats.creamWarm, -9.0, 5.9, -2.2); // Clerestory roof monitor
  box(landZone, 10.8, 0.25, 3.9, mats.roofTeal, -9.0, 6.5, -2.2);
  for (let i = -3; i <= 3; i++) {
    box(landZone, 0.22, 4.9, 9.6, mats.concrete, -9.0 + i * 2.1, 2.5, -2.2);
  }
  for (let i = -2; i <= 2; i++) {
    box(landZone, 1.5, 1.25, 0.16, mats.glassDark, -9.0 + i * 2.4, 3.4, 2.55, 0, 0, 0, false);
  }
  box(landZone, 2.8, 2.2, 0.18, mats.steelDark, -12.6, 1.25, 2.56, 0, 0, 0, false); // Roller loading bay
  box(landZone, 3.2, 0.22, 1.2, mats.roofTeal, -12.6, 2.5, 3.0);
  // County Township Primary School + small athletic track (公共服务可视化!)
  box(landZone, 12.6, 6.2, 5.4, mats.creamWarm, 8.8, 3.2, -4.5);
  box(landZone, 13.2, 0.5, 6.0, mats.roofRed, 8.8, 6.5, -4.5);
  box(landZone, 3.4, 2.2, 0.4, mats.cream, 8.8, 1.2, -1.65); // School entrance portico
  for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) {
    box(landZone, 1.4, 1.15, 0.14, mats.windowWarm, 8.8 + i * 2.2, 2.1 + r * 2.4, -1.75, 0, 0, 0, false);
  }
  // Terracotta school running track oval in front of school + flagpole
  box(landZone, 11.0, 0.14, 6.4, mats.roofRed, 8.8, 0.24, 4.4, 0, 0, 0, false);
  box(landZone, 7.8, 0.16, 3.9, mats.safetyNet, 8.8, 0.26, 4.4, 0, 0, 0, false);
  cyl(landZone, 0.05, 0.07, 5.2, mats.whiteClean, 2.4, 2.7, 4.4, 6);
  box(landZone, 1.2, 0.72, 0.05, mats.flagRed, 3.0, 4.8, 4.4);
  // Golden boundary marker stakes & red ribbon fence for land auction plot
  for (const [bx, bz] of [[-17.4, -10.5], [17.4, -10.5], [-17.4, 10.5], [17.4, 10.5]]) {
    cyl(landZone, 0.18, 0.18, 2.0, mats.craneYellow, bx, 1.1, bz, 8);
  }
  box(landZone, 15.0, 0.14, 0.14, mats.flagRed, -9.8, 1.45, 10.5, 0, 0, 0, false);

  // ==========================================================================
  // ERA 3 (Ch 3+): 城投大基建新区 (Tower Cranes, Viaduct, Excavators)
  // ==========================================================================
  const era3 = new THREE.Group();
  era3.visible = false;
  root.add(era3);

  const cX = 64, cZ = 48, cY = terrainHeight(cX, cZ);
  const lgfv = new THREE.Group();
  lgfv.position.set(cX, cY, cZ);
  lgfv.rotation.y = -0.22;
  era3.add(lgfv);

  box(lgfv, 34, 5.2, 24, mats.stone, 0, -2.6, 0);
  box(lgfv, 34.4, 0.26, 24.4, mats.concrete, 0, 0.14, 0);

  // Detailed under-construction LGFV concrete skeletons (exposed slabs, columns, safety-net scaffolding!)
  function makeUnderConstructionTower(parent, x, z, w, d, floors, netFloors) {
    const flH = 2.25;
    const totalH = floors * flH;
    // Recessed dark core interior
    box(parent, w - 1.4, totalH - 0.5, d - 1.4, mats.concreteDark, x, totalH * 0.5, z);
    // Floor slabs & corner/perimeter concrete columns
    for (let fl = 1; fl <= floors; fl++) {
      box(parent, w, 0.26, d, mats.concrete, x, fl * flH, z);
    }
    for (const sx of [-0.46, 0, 0.46]) for (const sz of [-0.46, 0.46]) {
      box(parent, 0.46, totalH + 0.9, 0.46, mats.concrete, x + sx * w, (totalH + 0.9) * 0.5, z + sz * d);
    }
    // Iconic Chinese teal construction safety netting wrapped around active upper floors with horizontal scaffold poles
    const netH = netFloors * flH;
    const netBase = (floors - netFloors) * flH + 0.2;
    box(parent, w + 0.45, netH, d + 0.45, mats.safetyNet, x, netBase + netH * 0.5, z);
    for (let s = 0; s <= netFloors; s++) {
      box(parent, w + 0.62, 0.12, d + 0.62, mats.craneYellow, x, netBase + s * flH, z, 0, 0, 0, false);
    }
    // Rooftop steel rebar stubs
    for (let i = -2; i <= 2; i++) {
      box(parent, 0.1, 1.4, 0.1, mats.steelDark, x + i * 1.6, totalH + 0.8, z);
    }
  }
  makeUnderConstructionTower(lgfv, -7.8, -2.5, 10.6, 8.4, 6, 3);
  makeUnderConstructionTower(lgfv, 7.6, 2.8, 9.0, 7.6, 4, 2);

  // 2 Crisp Steel-Truss Tower Cranes (工地塔吊 — rotating jibs!)
  function makeTowerCrane(parent, x, z, h, mat) {
    const tc = new THREE.Group();
    tc.position.set(x, 0.2, z);
    parent.add(tc);
    box(tc, 2.4, 1.2, 2.4, mats.concreteDark, 0, 0.6, 0);
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.45, 0.45]) {
      box(tc, 0.14, h, 0.14, mat, sx, h * 0.5, sz);
    }
    for (let y = 2; y < h; y += 2.2) {
      box(tc, 1.0, 0.10, 1.0, mat, 0, y, 0);
    }
    const jib = new THREE.Group();
    jib.position.set(0, h, 0);
    tc.add(jib);
    box(jib, 1.6, 1.4, 1.4, mats.whiteClean, 0.6, 0.7, 0);
    box(jib, 16.5, 0.55, 0.55, mat, 5.0, 1.2, 0);
    box(jib, 2.4, 1.1, 1.2, mats.concreteDark, -4.4, 1.1, 0);
    box(jib, 0.12, 4.2, 0.12, mat, 0, 3.2, 0);
    box(jib, 0.06, 6.5, 0.06, mats.steelDark, 9.5, -2.2, 0);
    box(jib, 0.65, 0.65, 0.65, mats.craneYellow, 9.5, -5.5, 0);
    craneJibs.push({ mesh: jib, baseRot: x * 0.2, speed: 0.16 + (h % 3) * 0.04 });
  }
  makeTowerCrane(lgfv, -1.5, -5.5, 20.5, mats.craneOrange);
  makeTowerCrane(lgfv, 10.5, -4.2, 16.5, mats.craneYellow);

  // Elevated Concrete New-District Viaduct Road (real PBR asphalt + Poly Haven 3D streetlamps!)
  const vX = 42, vZ = 58, vY = terrainHeight(vX, vZ);
  const viaduct = new THREE.Group();
  viaduct.position.set(vX, vY, vZ);
  viaduct.rotation.y = 0.08;
  era3.add(viaduct);
  box(viaduct, 38, 0.9, 5.4, mats.concrete, 0, 4.8, 0);
  box(viaduct, 38, 0.2, 4.4, mats.asphalt, 0, 5.32, 0);
  // Concrete crash parapets + dashed center divider + real 3D Poly Haven streetlamps
  box(viaduct, 38, 0.65, 0.35, mats.cream, 0, 5.55, -2.55);
  box(viaduct, 38, 0.65, 0.35, mats.cream, 0, 5.55, 2.55);
  for (let x = -15; x <= 15; x += 6) {
    box(viaduct, 2.2, 0.06, 0.16, mats.whiteClean, x, 5.44, 0, 0, 0, 0, false);
    box(viaduct, 1.4, 0.9, 4.2, mats.concrete, x, 4.0, 0);
    cyl(viaduct, 0.65, 0.78, 7.2, mats.concrete, x, 0.6, 0, 10);
    if (Math.abs(x) <= 12) {
      if (hyProps.streetLamp) {
        placeProp(viaduct, hyProps.streetLamp, x, 5.85, -2.52, Math.PI * 0.5, 0.85);
      } else {
        cyl(viaduct, 0.07, 0.09, 3.6, mats.steelDark, x, 7.2, -2.5, 6);
        box(viaduct, 0.35, 0.16, 0.8, mats.windowWarm, x, 8.95, -2.15, 0, 0, 0, false);
      }
    }
  }

  // Real 3D concrete road barriers & industrial drums framing the excavator construction zone!
  placeProp(lgfv, hyProps.roadBarrier, -1.2, 0.25, 11.4, 0.05, 1.0);
  placeProp(lgfv, hyProps.roadBarrier, 10.6, 0.25, 11.2, -0.15, 1.0);
  placeProp(lgfv, hyProps.barrel, 10.2, 0.25, 9.2, 0.4, 1.0);
  placeProp(lgfv, hyProps.barrel, 11.1, 0.25, 9.6, 1.2, 1.0);

  // Yellow Tracked Construction Excavator parked cleanly in foreground workyard beside earth pile!
  const exc = new THREE.Group();
  exc.position.set(5.6, 0.25, 11.4);
  exc.rotation.y = -2.15;
  if (hyProps.excavator) {
    exc.add(hyProps.excavator);
  } else {
    box(exc, 2.6, 0.55, 1.8, mats.steelDark, 0, 0.3, 0);
    box(exc, 2.2, 1.35, 1.6, mats.craneYellow, -0.1, 1.25, 0);
    box(exc, 1.1, 0.8, 0.85, mats.glassDark, 0.55, 1.5, 0.35);
    box(exc, 2.8, 0.38, 0.35, mats.craneYellow, 1.9, 2.3, 0, 0, 0, 0.58);
    box(exc, 2.0, 0.32, 0.30, mats.craneYellow, 3.2, 1.8, 0, 0, 0, -0.75);
    box(exc, 0.9, 0.75, 0.9, mats.steelDark, 3.8, 0.85, 0);
  }
  lgfv.add(exc);
  // Small excavated earth mound in front of excavator bucket
  const mound = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.15, 9), mats.stone);
  mound.scale.set(1.2, 1.0, 0.85);
  mound.position.set(2.4, 0.55, 13.0);
  mound.castShadow = true;
  mound.receiveShadow = true;
  lgfv.add(mound);

  // ==========================================================================
  // ERA 4 (Ch 4+): 现代产业科技园 + 光伏阵列 + 转动风力发电机
  // ==========================================================================
  const era4 = new THREE.Group();
  era4.visible = false;
  root.add(era4);

  const tX = -12, tZ = -64, tY = terrainHeight(tX, tZ);
  const techPark = new THREE.Group();
  techPark.position.set(tX, tY, tZ);
  techPark.rotation.y = 0.08;
  era4.add(techPark);

  box(techPark, 40, 5.6, 22, mats.stone, 0, -2.8, 0);
  box(techPark, 40.4, 0.26, 22.4, mats.concrete, 0, 0.14, 0);
  // Modern Semiconductor / Display Panel Fab Hall (京东方 style architectural louvers & glass atrium)
  box(techPark, 21, 7.0, 12.0, mats.cream, -6.5, 3.6, -1.5);
  box(techPark, 21.5, 0.55, 12.5, mats.roofTeal, -6.5, 7.25, -1.5);
  box(techPark, 17.5, 3.2, 0.24, mats.glassModern, -6.5, 4.1, 4.55, 0, 0, 0, false);
  for (let i = -4; i <= 4; i++) {
    box(techPark, 0.24, 7.2, 0.45, mats.concrete, -6.5 + i * 2.2, 3.6, 4.65);
  }
  // Entrance glass canopy + warm atrium glow
  box(techPark, 5.6, 0.22, 2.8, mats.glassModern, -6.5, 2.4, 5.9);
  box(techPark, 3.6, 2.1, 0.18, mats.windowWarm, -6.5, 1.25, 4.58, 0, 0, 0, false);
  // Rooftop cleanroom exhaust ducts & scrubbers
  for (let i = -2; i <= 2; i++) {
    box(techPark, 2.2, 1.4, 2.8, mats.concrete, -6.5 + i * 3.6, 8.1, -1.8);
    cyl(techPark, 0.35, 0.35, 2.2, mats.steelDark, -6.5 + i * 3.6, 8.8, -4.4, 8);
  }

  // Shimmering Deep-Blue Solar Photovoltaic Panel Arrays on clean raised stone bed
  box(techPark, 13.8, 0.35, 14.5, mats.concreteDark, 11.4, 0.28, -0.5);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const sx = 6.8 + col * 3.0;
      const sz = -5.0 + row * 4.4;
      cyl(techPark, 0.1, 0.12, 1.4, mats.steelDark, sx, 0.85, sz, 6);
      box(techPark, 2.5, 0.10, 2.0, mats.solarBlue, sx, 1.6, sz, 0.42, 0, 0);
      box(techPark, 2.56, 0.06, 2.06, mats.whiteClean, sx, 1.55, sz, 0.42, 0, 0, false);
    }
  }

  // 3 Tall Graceful White Wind Turbines spinning on the North Mountain Ridge!
  for (const [wx, wz] of [[-28, -86], [-8, -90], [14, -86]]) {
    const wy = terrainHeight(wx, wz);
    const wt = new THREE.Group();
    wt.position.set(wx, wy, wz);
    wt.rotation.y = 0.22;
    era4.add(wt);

    cyl(wt, 0.42, 0.92, 19.5, mats.whiteClean, 0, 9.6, 0, 12);
    box(wt, 1.1, 1.1, 2.6, mats.whiteClean, 0, 19.5, 0.4);
    const rotor = new THREE.Group();
    rotor.position.set(0, 19.5, 1.75);
    wt.add(rotor);
    cyl(rotor, 0.35, 0.45, 0.8, mats.whiteClean, 0, 0, 0, 10).rotation.x = Math.PI / 2;
    for (let b = 0; b < 3; b++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (b / 3) * Math.PI * 2;
      box(bladeWrap, 0.48, 8.2, 0.14, mats.whiteClean, 0, 4.2, 0);
      rotor.add(bladeWrap);
    }
    windRotors.push({ mesh: rotor, speed: 1.05 + (wx * 0.01) });
  }

  // ==========================================================================
  // ERA 5 (Ch 5+): 东岸高密度现代高层住宅新城 + 现代新能源公交车
  // ==========================================================================
  const era5 = new THREE.Group();
  era5.visible = false;
  root.add(era5);

  const hX = 86, hZ = -20, hY = terrainHeight(hX, hZ);
  const highriseZone = new THREE.Group();
  highriseZone.position.set(hX, hY, hZ);
  highriseZone.rotation.y = -0.18;
  era5.add(highriseZone);

  box(highriseZone, 34, 6.2, 28, mats.stone, 0, -3.1, 0);
  box(highriseZone, 34.4, 0.28, 28.4, mats.concrete, 0, 0.15, 0);

  const towerSpecs = [
    { x: -10, z: -6,  w: 8.5, d: 7.2, h: 25.5, mat: mats.facadeModernCream, trim: mats.cream },
    { x: 2,   z: -8,  w: 9.2, d: 7.5, h: 31.0, mat: mats.facadeModernWarm,  trim: mats.creamWarm },
    { x: 12,  z: -2,  w: 8.2, d: 7.0, h: 27.5, mat: mats.facadeModernCream, trim: mats.cream },
    { x: -8,  z: 7,   w: 8.8, d: 7.0, h: 22.0, mat: mats.facadeModernWarm,  trim: mats.creamWarm },
    { x: 6,   z: 8,   w: 8.4, d: 7.2, h: 26.0, mat: mats.facadeModernCream, trim: mats.cream },
  ];
  for (let ti = 0; ti < towerSpecs.length; ti++) {
    const t = towerSpecs[ti];
    // Ground-floor commercial retail podium + warm lit shopfront + awning
    box(highriseZone, t.w + 0.6, 3.0, t.d + 0.6, mats.stone, t.x, 1.7, t.z);
    box(highriseZone, t.w - 0.8, 1.8, 0.18, mats.windowWarm, t.x, 1.45, t.z + t.d * 0.5 + 0.34, 0, 0, 0, false);
    box(highriseZone, t.w + 0.8, 0.25, 1.0, mats.roofTeal, t.x, 2.75, t.z + t.d * 0.5 + 0.5);
    // Main residential tower shaft wrapped in crisp architectural PBR window/AC/mullion facade
    const shaftH = t.h - 2.8;
    const shaft = box(highriseZone, t.w, shaftH, t.d, t.mat, t.x, 3.0 + shaftH * 0.5, t.z);
    // Roof parapet coping, mechanical penthouse & elevator overrun
    box(highriseZone, t.w + 0.55, 0.65, t.d + 0.55, t.trim, t.x, t.h + 0.5, t.z);
    box(highriseZone, t.w * 0.52, 2.4, t.d * 0.52, mats.concreteDark, t.x, t.h + 1.6, t.z);
    box(highriseZone, t.w * 0.56, 0.25, t.d * 0.56, t.trim, t.x, t.h + 2.85, t.z);
    // Real protruding 3D floor balconies + dark glass balustrades + glowing dusk accent panes!
    const floors = Math.floor(shaftH / 3.2);
    for (let fl = 0; fl < floors; fl++) {
      const fy = 3.2 + fl * 3.2;
      // Floor slab cornice band
      box(highriseZone, t.w + 0.28, 0.20, t.d + 0.28, t.trim, t.x, fy, t.z);
      // Protruding 3D south-facing balconies with glass balustrades
      for (const side of [-0.24, 0.24]) {
        const bx = t.x + side * t.w;
        box(highriseZone, t.w * 0.34, 0.16, 0.85, t.trim, bx, fy + 0.08, t.z + t.d * 0.5 + 0.42);
        box(highriseZone, t.w * 0.32, 0.72, 0.08, mats.glassModern, bx, fy + 0.52, t.z + t.d * 0.5 + 0.82, 0, 0, 0, false);
        box(highriseZone, t.w * 0.34, 0.06, 0.12, mats.steelDark, bx, fy + 0.90, t.z + t.d * 0.5 + 0.82);
      }
      // Subtle warm dusk interior windows (only lit at dusk so daytime shows crisp mullions!)
      if ((fl + ti) % 2 === 0) {
        const wx = t.x + (((fl * 3 + ti) % 3) - 1) * (t.w * 0.26);
        const glow = box(highriseZone, 1.35, 1.05, 0.06, mats.windowWarm, wx, fy + 1.55, t.z + t.d * 0.5 + 0.04, 0, 0, 0, false);
        glow.userData.duskOnly = true;
        glow.visible = false;
      }
    }
    void shaft;
  }

  // Paved East New-Town Boulevard (real PBR asphalt + paver sidewalks + crosswalk + Poly Haven 3D lamps & benches!)
  const blvd = new THREE.Group();
  blvd.position.set(0, 0.2, 16.4);
  highriseZone.add(blvd);
  box(blvd, 36.0, 0.32, 5.0, mats.asphalt, 0, -0.04, 0);
  box(blvd, 36.4, 0.24, 1.6, mats.concrete, 0, 0.10, -3.2); // North sidewalk
  box(blvd, 36.4, 0.24, 1.1, mats.concrete, 0, 0.10, 3.0);  // South sidewalk
  for (let rx = -14; rx <= 14; rx += 4.5) {
    box(blvd, 2.0, 0.04, 0.14, mats.whiteClean, rx, 0.14, 0, 0, 0, 0, false);
  }
  // Crisp zebra crosswalk beside the bus stop
  for (let cz = -1.9; cz <= 1.9; cz += 0.62) {
    box(blvd, 2.1, 0.035, 0.30, mats.whiteClean, -11.5, 0.14, cz, 0, 0, 0, false);
  }
  // Modern Bus Stop Shelter + real 3D Poly Haven streetlamps & waiting bench
  box(blvd, 4.4, 0.16, 1.5, mats.roofTeal, -6.0, 2.55, -3.2);
  box(blvd, 4.0, 2.1, 0.12, mats.glassModern, -6.0, 1.4, -3.75, 0, 0, 0, false);
  box(blvd, 0.14, 2.4, 0.14, mats.steelDark, -7.9, 1.3, -3.7);
  box(blvd, 0.14, 2.4, 0.14, mats.steelDark, -4.1, 1.3, -3.7);
  placeProp(blvd, hyProps.bench, -6.0, 0.22, -3.25, 0, 0.85);
  placeProp(blvd, hyProps.streetLamp, -14.5, 0.22, -3.2, Math.PI * 0.5, 0.95);
  placeProp(blvd, hyProps.streetLamp, 2.0, 0.22, -3.2, Math.PI * 0.5, 0.95);
  placeProp(blvd, hyProps.streetLamp, 14.5, 0.22, -3.2, Math.PI * 0.5, 0.95);

  // Modern Electric City Bus (Hunyuan 3D) cruising cleanly along the paved East Boulevard!
  const evBus = new THREE.Group();
  evBus.position.set(0, 0.24, 0.9);
  evBus.rotation.y = Math.PI * 0.5;
  if (hyProps.ev) {
    evBus.add(hyProps.ev);
  } else {
    box(evBus, 1.6, 1.85, 5.4, mats.whiteClean, 0, 1.15, 0);
    box(evBus, 1.64, 0.55, 5.44, mats.safetyNet, 0, 0.65, 0);
    box(evBus, 1.64, 0.68, 4.7, mats.glassModern, 0, 1.5, 0.12);
    box(evBus, 1.1, 0.3, 3.2, mats.whiteClean, 0, 2.2, -0.3);
  }
  blvd.add(evBus);
  animatedVehicles.push({ mesh: evBus, axis: 'x', base: 0, span: 22, speed: 0.26 });

  // ==========================================================================
  // ERA 6 (Ch 6+): 青川金融中枢大厦 (Glass-and-Brass Financial Center)
  // ==========================================================================
  const era6 = new THREE.Group();
  era6.visible = false;
  root.add(era6);

  const fX = 90, fZ = 12, fY = terrainHeight(fX, fZ);
  const fin = new THREE.Group();
  fin.position.set(fX, fY, fZ);
  fin.rotation.y = -0.35;
  era6.add(fin);

  box(fin, 18, 5.2, 16, mats.stone, 0, -2.6, 0);
  box(fin, 18.4, 0.3, 16.4, mats.concrete, 0, 0.15, 0);
  // Stepped stone podium + 34m glass-and-brass Financial Tower with reflective curtain wall
  box(fin, 14, 5.2, 12, mats.cream, 0, 2.8, 0);
  box(fin, 9.6, 30.0, 8.6, mats.facadeGlass, 0, 18.0, 0);
  // Subtle warm interior office bands visible in dusk
  for (const fy of [9.5, 15.2, 21.0, 26.8]) {
    box(fin, 9.7, 0.65, 8.7, mats.windowWarm, 0, fy, 0, 0, 0, 0, false);
  }
  // Vertical & horizontal warm brass architectural fins
  for (let i = -2; i <= 2; i++) {
    box(fin, 0.34, 31.0, 9.1, mats.brass, i * 2.1, 18.2, 0);
    box(fin, 10.1, 0.32, 9.1, mats.brass, 0, 6.5 + (i + 2) * 5.8, 0);
  }
  // Dignified architectural penthouse crown + plaza streetlamps & benches
  box(fin, 10.2, 1.0, 9.2, mats.brass, 0, 33.4, 0);
  box(fin, 7.6, 2.4, 6.6, mats.glassDark, 0, 34.8, 0);
  box(fin, 8.0, 0.45, 7.0, mats.brass, 0, 36.1, 0);
  cyl(fin, 0.08, 0.16, 4.2, mats.brass, 0, 38.2, 0, 8);
  placeProp(fin, hyProps.streetLamp, -7.8, 0.3, 7.2, 0, 0.95);
  placeProp(fin, hyProps.streetLamp, 7.8, 0.3, 7.2, Math.PI, 0.95);
  placeProp(fin, hyProps.bench, 0, 0.3, 7.0, 0, 0.9);

  // ==========================================================================
  // ERA 7 (Ch 7+): 青川外贸集装箱大港 (Steel Truss Gantry Cranes, Containers & Ship!)
  // ==========================================================================
  const era7 = new THREE.Group();
  era7.visible = false;
  root.add(era7);

  const rPort = riverAtX(104);
  const pX = 104, pZ = rPort.z + rPort.hw + 8.5;
  const port = new THREE.Group();
  port.position.set(pX, 2.2, pZ);
  port.rotation.y = -0.45;
  era7.add(port);

  // Heavy deep-water concrete container wharf + yellow quay safety line, bollards & Poly Haven 3D port props!
  box(port, 44, 4.6, 21, mats.stone, 0, -2.3, 0);
  box(port, 44.4, 0.3, 21.4, mats.concrete, 0, 0.14, 0);
  box(port, 43.2, 0.06, 0.35, mats.craneYellow, 0, 0.31, -9.8, 0, 0, 0, false);
  for (let bx = -18; bx <= 18; bx += 6) {
    cyl(port, 0.22, 0.26, 0.65, mats.steelDark, bx, 0.52, -10.1, 8);
  }
  placeProp(port, hyProps.roadBarrier, -19.5, 0.3, 8.8, 0, 1.05);
  placeProp(port, hyProps.roadBarrier, 19.5, 0.3, 8.8, 0, 1.05);
  placeProp(port, hyProps.barrel, -19.5, 0.3, 3.2, 0.3, 1.05);
  placeProp(port, hyProps.barrel, -18.5, 0.3, 2.4, 1.1, 1.05);
  placeProp(port, hyProps.streetLamp, -20.0, 0.3, -1.5, Math.PI * 0.5, 1.0);
  placeProp(port, hyProps.streetLamp, 20.0, 0.3, -1.5, -Math.PI * 0.5, 1.0);

  // 3 Towering Red-and-White Steel A-Frame Port Container Gantry Cranes (集装箱岸桥龙门吊)
  for (const gx of [-13, 0, 13]) {
    const gc = new THREE.Group();
    gc.position.set(gx, 0.25, -6.4);
    port.add(gc);
    // 4 tapered gantry legs + lower sill beams & mid cross-braces
    for (const lx of [-2.2, 2.2]) {
      box(gc, 0.48, 0.55, 5.6, mats.gantryRed, lx, 0.45, 0);
      for (const lz of [-2.4, 2.4]) {
        box(gc, 0.42, 14.2, 0.42, mats.gantryRed, lx, 7.2, lz);
      }
      // Mid-height portal girder & upper A-frame apex
      box(gc, 0.38, 0.45, 5.2, mats.gantryRed, lx, 6.2, 0);
      box(gc, 0.34, 4.4, 0.34, mats.gantryRed, lx, 15.8, -1.1, 0.45, 0, 0);
      box(gc, 0.34, 4.4, 0.34, mats.gantryRed, lx, 15.8, 1.1, -0.45, 0, 0);
    }
    // Cross beams connecting left/right portals
    box(gc, 4.8, 0.45, 0.45, mats.gantryRed, 0, 6.2, -2.4);
    box(gc, 4.8, 0.45, 0.45, mats.gantryRed, 0, 6.2, 2.4);
    box(gc, 4.8, 0.45, 0.45, mats.gantryRed, 0, 17.6, 0);
    // Sleek twin cantilevered marine boom girders reaching out over the container ship
    for (const lx of [-1.45, 1.45]) {
      box(gc, 0.42, 0.65, 20.5, mats.whiteClean, lx, 11.4, -4.4);
    }
    box(gc, 3.3, 0.3, 20.5, mats.gantryRed, 0, 11.8, -4.4);
    // Upper machinery house on boom
    box(gc, 3.6, 1.8, 4.4, mats.cream, 0, 12.8, 1.8);
    // Diagonal steel stay rods from A-frame apex to outer marine boom & rear counter-boom
    for (const lx of [-1.6, 1.6]) {
      box(gc, 0.14, 0.14, 14.0, mats.steelDark, lx, 14.6, -6.2, -0.44, 0, 0);
      box(gc, 0.14, 0.14, 8.2, mats.steelDark, lx, 14.6, 3.0, 0.72, 0, 0);
    }
    // Yellow operator trolley + hanging cables + container spreader over ship
    box(gc, 2.1, 1.1, 1.6, mats.craneYellow, 0, 10.5, -8.8);
    box(gc, 0.08, 3.6, 0.08, mats.steelDark, -0.7, 8.4, -8.8);
    box(gc, 0.08, 3.6, 0.08, mats.steelDark, 0.7, 8.4, -8.8);
    box(gc, 2.2, 0.35, 1.4, mats.craneYellow, 0, 6.6, -8.8);
  }

  // Colorful stacked corrugated shipping container yard
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 2; row++) {
      const stacks = 1 + ((col * 3 + row) % 3);
      for (let st = 0; st < stacks; st++) {
        const mat = mats.containers[(col + row * 2 + st) % mats.containers.length];
        box(port, 4.6, 1.45, 1.85, mat, -14.5 + col * 5.6, 0.95 + st * 1.48, 2.8 + row * 3.4);
      }
    }
  }

  // Ocean-Going Container Ship moored cleanly alongside the deep-water gantry berth!
  const ship = new THREE.Group();
  ship.position.set(2.0, -2.05, -18.4);
  ship.rotation.y = Math.PI * 0.5;
  if (hyProps.containership) {
    ship.add(hyProps.containership);
  } else {
    const hullDark = new THREE.MeshStandardMaterial({ color: 0x2d3b42, roughness: 0.65 });
    box(ship, 5.2, 2.2, 22.0, hullDark, 0, 1.2, 0);
    box(ship, 5.0, 0.85, 21.6, mats.gantryRed, 0, 0.25, 0);
    box(ship, 4.6, 5.4, 3.6, mats.whiteClean, 0, 4.8, -8.2);
    box(ship, 5.4, 1.2, 1.8, mats.glassDark, 0, 6.8, -7.6);
    for (let cz = -4.5; cz <= 6.5; cz += 3.6) {
      for (let cx of [-1.2, 1.2]) {
        for (let ch = 0; ch < 2; ch++) {
          box(ship, 2.0, 1.35, 3.2, mats.containers[Math.abs(Math.round(cz + cx + ch)) % 4], cx, 2.95 + ch * 1.38, cz);
        }
      }
    }
  }
  port.add(ship);

  const eraGroups = [
    { minCh: 1, group: era1 },
    { minCh: 2, group: era2 },
    { minCh: 3, group: era3 },
    { minCh: 4, group: era4 },
    { minCh: 5, group: era5 },
    { minCh: 6, group: era6 },
    { minCh: 7, group: era7 },
  ];

  return {
    group: root,
    setChapter(chapterNum) {
      for (const { minCh, group } of eraGroups) {
        group.visible = chapterNum >= minCh;
      }
    },
    setMood(mode) {
      mats.windowWarm.emissiveIntensity = mode === 'dusk' ? 1.9 : 0.35;
      highriseZone.traverse(o => {
        if (o.userData?.duskOnly) o.visible = mode === 'dusk';
      });
    },
    update(time, dt, reduceMotion) {
      if (reduceMotion) return;
      for (const c of craneJibs) {
        c.mesh.rotation.y = c.baseRot + Math.sin(time * c.speed) * 0.55;
      }
      for (const w of windRotors) {
        w.mesh.rotation.z -= dt * w.speed;
      }
      for (const v of animatedVehicles) {
        const s = Math.sin(time * v.speed);
        const dir = Math.cos(time * v.speed) >= 0 ? 1 : -1;
        if (v.axis === 'x') {
          v.mesh.position.x = v.base + s * v.span * 0.5;
          v.mesh.position.z = dir > 0 ? 1.05 : -1.05;
          v.mesh.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        } else {
          v.mesh.position.z = v.baseZ + s * v.span * 0.5;
          v.mesh.rotation.y = dir > 0 ? 0.22 : Math.PI + 0.22;
        }
      }
    },
  };
}
