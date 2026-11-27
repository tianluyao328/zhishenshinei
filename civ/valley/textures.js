import * as THREE from 'three';

/* ============================================================================
   A1 V2 Painterly & PBR Texture Generator + Offline Asset Loader
   Adds hand-painted reed/grass clumps and authentic 1990s county signboards
   alongside leaf tufts, weeping willow fronds, crops, and procedural PMREM IBL.
   ============================================================================ */

function loadEmbeddedOrFileTexture(id, url, isColor = true, repeatX = 1, repeatY = 1) {
  const loader = new THREE.TextureLoader();
  const el = document.getElementById(id);
  const src = el && el.textContent.trim()
    ? 'data:image/jpeg;base64,' + el.textContent.trim()
    : url;
  return new Promise(resolve => {
    loader.load(
      src,
      tex => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

// Painterly multi-leaf cluster card (Ghibli / Tiny Glade soft-brushed silhouette)
function makeBroadleafCardTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.clearRect(0, 0, size, size);

  let s = 4123;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

  for (let i = 0; i < 46; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.64) * 78;
    const x = 128 + Math.cos(ang) * rad;
    const y = 128 + Math.sin(ang) * rad;
    const rx = 16 + rand() * 20;
    const ry = 10 + rand() * 14;
    const rot = ang + (rand() - 0.5) * 1.1;
    const shade = 0.60 + rand() * 0.24;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = `rgb(${Math.round(158 * shade)},${Math.round(188 * shade)},${Math.round(146 * shade)})`;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  for (let i = 0; i < 60; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.72) * 86;
    const x = 128 + Math.cos(ang) * rad;
    const y = 128 + Math.sin(ang) * rad;
    const rx = 13 + rand() * 17;
    const ry = 8 + rand() * 11;
    const rot = ang + (rand() - 0.5) * 1.3;
    const l = 0.78 + rand() * 0.22;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = `rgb(${Math.round(220 * l)},${Math.round(236 * l)},${Math.round(194 * l)})`;
    g.beginPath();
    g.moveTo(-rx, 0);
    g.quadraticCurveTo(0, -ry * 1.25, rx, 0);
    g.quadraticCurveTo(0, ry * 1.25, -rx, 0);
    g.fill();
    g.restore();
  }

  for (let i = 0; i < 28; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = rand() * 60;
    const x = 128 + Math.cos(ang) * rad;
    const y = 114 + Math.sin(ang) * rad;
    const rx = 9 + rand() * 11;
    const ry = 6 + rand() * 8;
    g.save();
    g.translate(x, y);
    g.rotate(rand() * Math.PI);
    g.fillStyle = 'rgba(255, 255, 228, 0.92)';
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Delicate cascading willow fronds alpha-cutout card
function makeWillowFrondTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  let s = 9187;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

  const strands = 15;
  for (let i = 0; i < strands; i++) {
    const startX = 24 + (i / (strands - 1)) * 208 + (rand() - 0.5) * 10;
    const len = 155 + rand() * 85;
    const sway = (rand() - 0.5) * 28;
    g.strokeStyle = 'rgba(175, 200, 145, 0.9)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(startX, 12);
    g.quadraticCurveTo(startX + sway * 0.5, len * 0.55, startX + sway, 12 + len);
    g.stroke();

    const leaves = 18;
    for (let j = 0; j < leaves; j++) {
      const t = j / leaves;
      const lx = startX + sway * t * t;
      const ly = 16 + t * len;
      const side = j % 2 === 0 ? 1 : -1;
      const l = 0.72 + (1 - t) * 0.28;
      g.save();
      g.translate(lx + side * 4.5, ly);
      g.rotate(side * (0.45 + rand() * 0.25));
      g.fillStyle = `rgb(${Math.round(215 * l)},${Math.round(238 * l)},${Math.round(170 * l)})`;
      g.beginPath();
      g.ellipse(0, 0, 3.8, 12.5, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Hand-painted riverbank reed & tall meadow grass clump alpha-cutout card
function makeReedClumpTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  let s = 5509;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

  const blades = 26;
  for (let i = 0; i < blades; i++) {
    const bx = 46 + (i / (blades - 1)) * 164 + (rand() - 0.5) * 14;
    const h = 115 + rand() * 115;
    const bend = (bx - 128) * 0.42 + (rand() - 0.5) * 44;
    const w = 5.5 + rand() * 4.5;

    const grad = g.createLinearGradient(bx, 254, bx + bend, 254 - h);
    grad.addColorStop(0, '#5a6e39');
    grad.addColorStop(0.6, '#9cb058');
    grad.addColorStop(1, '#dce092');
    g.fillStyle = grad;

    g.beginPath();
    g.moveTo(bx - w * 0.5, 256);
    g.quadraticCurveTo(bx + bend * 0.45 - w * 0.25, 256 - h * 0.55, bx + bend, 256 - h);
    g.quadraticCurveTo(bx + bend * 0.45 + w * 0.35, 256 - h * 0.55, bx + w * 0.5, 256);
    g.closePath();
    g.fill();

    // Soft golden reed seed plume on tallest stalks
    if (h > 190 && i % 3 === 0) {
      g.fillStyle = 'rgba(232, 212, 152, 0.92)';
      g.beginPath();
      g.ellipse(bx + bend, 256 - h + 10, 5.5, 16, bend * 0.004, 0, Math.PI * 2);
      g.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Painterly vegetable terrace crop rows texture
function makeCropTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5c4d35';
  g.fillRect(0, 0, 256, 256);

  let s = 3001;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    g.fillStyle = '#473c28';
    g.fillRect(0, y, 256, 5);
    const palette = r % 3 === 0 ? [126, 152, 74] : r % 3 === 1 ? [94, 132, 64] : [148, 158, 72];
    for (let x = 4; x < 256; x += 11) {
      const jitter = (rand() - 0.5) * 26;
      g.fillStyle = `rgb(${Math.round(palette[0] + jitter)},${Math.round(palette[1] + jitter)},${Math.round(palette[2] + jitter * 0.6)})`;
      g.beginPath();
      g.ellipse(x + rand() * 4, y + rowH * 0.55 + (rand() - 0.5) * 4, 6 + rand() * 4, 7 + rand() * 3, rand(), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(224, 232, 148, 0.35)';
      g.beginPath();
      g.ellipse(x - 1, y + rowH * 0.45, 3, 3, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Authentic 1990s Chinese enamel signboard canvas generator
function makeSignTexture(text, bg = '#ece4d0', fg = '#9d2f24', border = '#8c3a2b') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = border;
  g.lineWidth = 5;
  g.strokeRect(5, 5, 246, 54);
  g.fillStyle = fg;
  g.font = 'bold 31px "Songti SC", "Noto Serif SC", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Soft radial ground contact AO decal texture
function makeContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  grd.addColorStop(0, 'rgba(18, 28, 24, 0.56)');
  grd.addColorStop(0.55, 'rgba(20, 32, 26, 0.25)');
  grd.addColorStop(1, 'rgba(20, 32, 26, 0.0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Build a warm golden-hour procedural PMREM environment map (100% offline, instant!)
export function createGoldenEnvMap(renderer, mode = 'day') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const isDusk = mode === 'dusk';
  const skyGeo = new THREE.SphereGeometry(40, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uZenith:  { value: new THREE.Color(isDusk ? 0x2a4a63 : 0x5d8fa6) },
      uHorizon: { value: new THREE.Color(isDusk ? 0xd99b66 : 0xebd7b2) },
      uGround:  { value: new THREE.Color(isDusk ? 0x2b362b : 0x566449) },
      uSunDir:  { value: new THREE.Vector3(-0.78, isDusk ? 0.24 : 0.38, 0.42).normalize() },
      uSunCol:  { value: new THREE.Color(isDusk ? 0xffb26b : 0xffe4aa) },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 uZenith, uHorizon, uGround, uSunDir, uSunCol;
      void main() {
        vec3 d = normalize(vPos);
        vec3 col = d.y >= 0.0
          ? mix(uHorizon, uZenith, pow(d.y, 0.58))
          : mix(uHorizon * 0.72, uGround, smoothstep(0.0, -0.45, d.y));
        float sun = pow(max(dot(d, uSunDir), 0.0), 10.0);
        col += uSunCol * sun * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

// High-detail procedural architectural facade PBR textures (512x512, 0 KB HTML overhead!)
function makeModernFacadeTexture(baseHex = '#ece5d4', trimHex = '#cfc4ae') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 512, 512);

  // Subtle architectural precast concrete panel joints & vertical rain weathering
  let s = 8821;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512, y = rand() * 512;
    g.fillStyle = rand() > 0.5 ? 'rgba(90,82,68,0.055)' : 'rgba(255,250,238,0.05)';
    g.fillRect(x, y, 3 + rand() * 14, 6 + rand() * 34);
  }
  const cols = 4, rows = 4;
  const cw = 512 / cols, ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // Horizontal floor slab band + underside shadow
    g.fillStyle = trimHex;
    g.fillRect(0, r * ch, 512, 10);
    g.fillStyle = 'rgba(32,38,34,0.22)';
    g.fillRect(0, r * ch + 10, 512, 5);
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 14;
      const wy = r * ch + 22;
      const ww = cw - 28;
      const wh = ch - 36;
      // Recessed window reveal shadow
      g.fillStyle = 'rgba(28,34,32,0.42)';
      g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      // Window glass (alternating warm interior & sky-reflecting teal glass)
      const lit = ((r * 7 + col * 5) % 5) === 0;
      const grd = g.createLinearGradient(wx, wy, wx, wy + wh);
      if (lit) {
        grd.addColorStop(0, '#f4d396');
        grd.addColorStop(1, '#c99754');
      } else {
        grd.addColorStop(0, '#365866');
        grd.addColorStop(0.55, '#2a4550');
        grd.addColorStop(1, '#4c6d75');
      }
      g.fillStyle = grd;
      g.fillRect(wx, wy, ww, wh);
      // Interior subtle curtain / blind fold
      if (!lit && (r + col) % 2 === 0) {
        g.fillStyle = 'rgba(235, 224, 198, 0.22)';
        g.fillRect(wx + 2, wy + 2, ww * 0.28, wh - 4);
      }
      // Crisp aluminum mullions & sill
      g.strokeStyle = '#d4d0c4';
      g.lineWidth = 3;
      g.strokeRect(wx, wy, ww, wh);
      g.beginPath();
      g.moveTo(wx + ww * 0.5, wy); g.lineTo(wx + ww * 0.5, wy + wh);
      g.moveTo(wx, wy + wh * 0.65); g.lineTo(wx + ww, wy + wh * 0.65);
      g.stroke();
      g.fillStyle = '#b9b09c';
      g.fillRect(wx - 4, wy + wh, ww + 8, 6);
      // Small AC outdoor unit louver box beside every second window
      if ((r + col) % 2 === 1) {
        g.fillStyle = '#c8c3b4';
        g.fillRect(wx + ww - 22, wy + wh - 18, 20, 16);
        g.fillStyle = '#4e5552';
        g.beginPath();
        g.arc(wx + ww - 14, wy + wh - 10, 5.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeGlassCurtainTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#3d687b');
  bg.addColorStop(0.5, '#2b4f60');
  bg.addColorStop(1, '#396070');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);

  const cols = 6, rows = 6;
  const cw = 512 / cols, ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // Spandrel metallic slab band
    g.fillStyle = '#203640';
    g.fillRect(0, r * ch, 512, 18);
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 4, y = r * ch + 20, w = cw - 8, h = ch - 24;
      const lit = ((r * 3 + col * 5) % 4) === 0;
      const pane = g.createLinearGradient(x, y, x + w, y + h);
      if (lit) {
        pane.addColorStop(0, '#c8b482');
        pane.addColorStop(1, '#6f7e79');
      } else {
        pane.addColorStop(0, '#5a8899');
        pane.addColorStop(0.5, '#345a6b');
        pane.addColorStop(1, '#264352');
      }
      g.fillStyle = pane;
      g.fillRect(x, y, w, h);
      // Diagonal sky specular reflection streak
      g.fillStyle = 'rgba(235, 244, 245, 0.10)';
      g.beginPath();
      g.moveTo(x, y); g.lineTo(x + w * 0.55, y); g.lineTo(x, y + h * 0.65); g.closePath();
      g.fill();
    }
    // Horizontal brass/steel mullion line
    g.fillStyle = '#b99c62';
    g.fillRect(0, r * ch + 18, 512, 2.5);
  }
  for (let col = 0; col <= cols; col++) {
    g.fillStyle = '#b99c62';
    g.fillRect(col * cw - 1.5, 0, 3, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export async function loadValleyTextures() {
  const [
    brickDiff, brickNorm, stoneDiff, stoneNorm, concreteDiff, tileDiff, tileNorm, roadDiff,
    asphaltDiff, asphaltNorm, grassDiff, grassNorm, paverDiff, paverNorm, plasterDiff, plasterNorm,
  ] = await Promise.all([
    loadEmbeddedOrFileTexture('tex-brick-diff', './assets/tex/brick-diff.jpg', true, 2, 2),
    loadEmbeddedOrFileTexture('tex-brick-norm', './assets/tex/brick-nor_gl.jpg', false, 2, 2),
    loadEmbeddedOrFileTexture('tex-stone-diff', './assets/tex/stone-diff.jpg', true, 2, 2),
    loadEmbeddedOrFileTexture('tex-stone-norm', './assets/tex/stone-nor_gl.jpg', false, 2, 2),
    loadEmbeddedOrFileTexture('tex-concrete-diff', './assets/tex/concrete-diff.jpg', true, 2, 2),
    loadEmbeddedOrFileTexture('tex-tile-diff', './assets/tex/tile-diff.jpg', true, 3, 2),
    loadEmbeddedOrFileTexture('tex-tile-norm', './assets/tex/tile-nor_gl.jpg', false, 3, 2),
    loadEmbeddedOrFileTexture('tex-road-diff', './assets/tex/road-diff.jpg', true, 1, 8),
    loadEmbeddedOrFileTexture('tex-asphalt-diff', './assets/tex/asphalt-diff.jpg', true, 1, 10),
    loadEmbeddedOrFileTexture('tex-asphalt-norm', './assets/tex/asphalt-nor_gl.jpg', false, 1, 10),
    loadEmbeddedOrFileTexture('tex-grass-diff', './assets/tex/grass-diff.jpg', true, 1, 1),
    loadEmbeddedOrFileTexture('tex-grass-norm', './assets/tex/grass-nor_gl.jpg', false, 1, 1),
    loadEmbeddedOrFileTexture('tex-paver-diff', './assets/tex/paver-diff.jpg', true, 4, 4),
    loadEmbeddedOrFileTexture('tex-paver-norm', './assets/tex/paver-nor_gl.jpg', false, 4, 4),
    loadEmbeddedOrFileTexture('tex-plaster-diff', './assets/tex/plaster-diff.jpg', true, 2, 2),
    loadEmbeddedOrFileTexture('tex-plaster-norm', './assets/tex/plaster-nor_gl.jpg', false, 2, 2),
  ]);

  return {
    brickDiff, brickNorm,
    stoneDiff, stoneNorm,
    concreteDiff,
    tileDiff, tileNorm,
    roadDiff,
    asphaltDiff, asphaltNorm,
    grassDiff, grassNorm,
    paverDiff, paverNorm,
    plasterDiff, plasterNorm,
    facadeModernCream: makeModernFacadeTexture('#f0e8d6', '#d6cbb4'),
    facadeModernWarm:  makeModernFacadeTexture('#d8c8ab', '#bba888'),
    facadeGlass:       makeGlassCurtainTexture(),
    leafCard: makeBroadleafCardTexture(),
    willowCard: makeWillowFrondTexture(),
    reedCard: makeReedClumpTexture(),
    cropMap: makeCropTexture(),
    contactShadow: makeContactShadowTexture(),
    signFactory: makeSignTexture('临江化工总厂', '#f2e8d2', '#9b2d22', '#8f3b2a'),
    shopSigns: [
      makeSignTexture('清河供销社', '#243c32', '#f2deaa', '#c9a35f'),
      makeSignTexture('临江茶馆', '#8b3a2b', '#f8ebcc', '#d4ae6a'),
      makeSignTexture('老街面馆', '#f0e4c8', '#2a3d33', '#7a5a3a'),
      makeSignTexture('百货副食', '#2d4754', '#f4e6c4', '#b89b64'),
    ],
  };
}
