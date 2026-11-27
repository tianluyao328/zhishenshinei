import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------------------------------------------------------------
   青川 · 01 政务中枢
   A daylight architectural maquette, modelled first, rendered
   offline at supersonic size. No textures from the web.
   --------------------------------------------------------------- */
const VIEW = new URLSearchParams(location.search).get('view') || 'hero';
const W = innerWidth, H = innerHeight;
const DEG = Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rng=(seed)=>{let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
const R = rng(20261018);

/* palette */
const C = {
  paper:0xf3ecdf, cream:0xf6efe2, chalk:0xe9dfcf, stone:0xddd2c0,
  sand:0xe0cfb6, sage:0x8fa286, sageDeep:0x647964, green:0x6e886c,
  terra:0xb56a54, rust:0x9f5543, ochre:0xc48f4b, brass:0xb58a54,
  blue:0x92aab0, deepBlue:0x445b60, glass:0x37545a, asphalt:0x918e84,
  sidewalk:0xd8cebd, water:0x9abdc0, table:0x7c8874, wall:0xe4dccf,
  white:0xfaf7f0, dark:0x35423b, ink:0x2c3832, skin:0xc79d7c,
};

/* materials */
const paperMap = (()=>{
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
  g.fillStyle='#f7f2e8';g.fillRect(0,0,512,512);
  const id=g.getImageData(0,0,512,512);for(let i=0;i<id.data.length;i+=4){const n=(Math.random()-.5)*9;id.data[i]+=n;id.data[i+1]+=n*.9;id.data[i+2]+=n*.75;}
  g.putImageData(id,0,0);
  g.globalAlpha=.12;for(let i=0;i<170;i++){g.strokeStyle=Math.random()>.5?'#cbbfae':'#fffdf6';g.lineWidth=.5+Math.random();g.beginPath();const x=Math.random()*512,y=Math.random()*512;g.moveTo(x,y);g.lineTo(x+8+Math.random()*34,y+(Math.random()-.5)*4);g.stroke();}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
})();
const pavingMap = (()=>{
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
  g.fillStyle='#eee5d6';g.fillRect(0,0,512,512);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=234+Math.floor(R()*12);g.fillStyle=`rgb(${v},${v-8},${v-20})`;g.fillRect(x*64+1,y*64+1,62,62);}
  g.strokeStyle='rgba(137,124,103,.34)';g.lineWidth=1;for(let i=0;i<=8;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,512);g.stroke();g.beginPath();g.moveTo(0,i*64);g.lineTo(512,i*64);g.stroke();}
  g.globalAlpha=.16;for(let i=0;i<400;i++){g.fillStyle=Math.random()>.5?'#8f8878':'#fffdf5';g.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*2,1+Math.random()*2);}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
})();
const facadeMaps = {};
function facadeTile(kind, variant=0){
  const key=kind+'-'+variant;if(facadeMaps[key])return facadeMaps[key];
  const c=document.createElement('canvas');c.width=256;c.height=256;const g=c.getContext('2d');
  g.fillStyle='#f2ecdf';g.fillRect(0,0,256,256);
  // wall grain
  const id=g.getImageData(0,0,256,256);for(let i=0;i<id.data.length;i+=4){const n=(Math.random()-.5)*6;id.data[i]+=n;id.data[i+1]+=n*.9;id.data[i+2]+=n*.75;}g.putImageData(id,0,0);
  // floor line
  g.fillStyle='rgba(148,135,116,.20)';g.fillRect(0,246,256,10);
  if(kind==='office'){
    const x0=34,x1=222,y0=34,y1=224;
    g.fillStyle='#304849';g.fillRect(x0,y0,x1-x0,y1-y0);
    const grad=g.createLinearGradient(0,y0,0,y1);grad.addColorStop(0,'rgba(198,219,216,.38)');grad.addColorStop(.55,'rgba(67,93,94,.20)');grad.addColorStop(1,'rgba(18,31,32,.20)');g.fillStyle=grad;g.fillRect(x0,y0,x1-x0,y1-y0);
    g.strokeStyle='#eee5d7';g.lineWidth=3;g.strokeRect(x0,y0,x1-x0,y1-y0);
    g.fillStyle='#ebe2d3';g.fillRect(124,y0,4,y1-y0);g.fillRect(x0,126,x1-x0,4);
    g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x0+12,y0+10,24,y1-y0-20);
    g.fillStyle='rgba(56,69,67,.30)';g.fillRect(x0+5,y1+2,x1-x0-10,4);
  } else if(kind==='residential'){
    const x0=58,x1=198,y0=46,y1=206;
    g.fillStyle='#344b4c';g.fillRect(x0,y0,x1-x0,y1-y0);
    const grad=g.createLinearGradient(0,y0,0,y1);grad.addColorStop(0,'rgba(218,224,213,.45)');grad.addColorStop(1,'rgba(70,86,84,.22)');g.fillStyle=grad;g.fillRect(x0,y0,x1-x0,y1-y0);
    g.strokeStyle='#ede5d8';g.lineWidth=4;g.strokeRect(x0,y0,x1-x0,y1-y0);
    g.fillStyle='#ede4d5';g.fillRect(126,y0,4,y1-y0);
    g.fillStyle='rgba(235,226,211,.70)';g.fillRect(x0-8,y1+2,x1-x0+16,10);
    g.fillStyle='rgba(95,80,64,.18)';g.fillRect(x0-8,y1+12,x1-x0+16,10);
    g.fillStyle='rgba(215,196,166,.35)';g.fillRect(x0+12,y0+10,28,90);
  } else if(kind==='stone'){
    const x0=48,x1=208,y0=24,y1=222;
    g.fillStyle='#324a4c';g.fillRect(x0,y0,x1-x0,y1-y0);
    const grad=g.createLinearGradient(0,y0,0,y1);grad.addColorStop(0,'rgba(200,216,211,.35)');grad.addColorStop(1,'rgba(57,73,73,.18)');g.fillStyle=grad;g.fillRect(x0,y0,x1-x0,y1-y0);
    g.strokeStyle='#e7dccb';g.lineWidth=8;g.strokeRect(x0,y0,x1-x0,y1-y0);
    g.fillStyle='#e7dccb';g.fillRect(124,y0,6,y1-y0);
    g.fillStyle='rgba(80,65,48,.12)';g.fillRect(x0+4,y1+4,x1-x0-8,6);
  } else {
    g.fillStyle='#d9cebd';g.fillRect(0,0,256,256);
    g.fillStyle='#2f484b';g.fillRect(16,24,224,214);
    g.strokeStyle='rgba(238,229,214,.8)';g.lineWidth=3;for(let x=16;x<=240;x+=28){g.beginPath();g.moveTo(x,24);g.lineTo(x,238);g.stroke();}
    g.strokeStyle='rgba(238,229,214,.55)';for(let y=70;y<238;y+=54){g.beginPath();g.moveTo(16,y);g.lineTo(240,y);g.stroke();}
  }
  g.globalAlpha=.12;for(let i=0;i<70;i++){g.fillStyle=Math.random()>.5?'#6b5a45':'#fffaf0';g.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*2,1+Math.random()*2);}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;facadeMaps[key]=t;return t;
}
const M=(color,opts={})=>new THREE.MeshStandardMaterial({color,roughness:opts.rough??.84,metalness:opts.metal??0,flatShading:opts.flat??false,transparent:opts.transparent??false,opacity:opts.opacity??1,side:opts.side??THREE.FrontSide});
const mat={};
mat.paper=M(C.paper);mat.cream=M(C.cream);mat.chalk=M(C.chalk);mat.stone=M(C.stone,{rough:.9});mat.sand=M(C.sand);
mat.sage=M(C.sage,{rough:.92});mat.green=M(C.green,{rough:.86,flat:true});mat.terra=M(C.terra,{rough:.82});mat.ochre=M(C.ochre,{rough:.82});
mat.brass=M(C.brass,{rough:.38,metal:.78});mat.glass=M(C.glass,{rough:.26,metal:.12});mat.deepGlass=M(C.deepBlue,{rough:.22,metal:.15});
mat.asphalt=M(C.asphalt,{rough:1});mat.sidewalk=M(C.sidewalk,{rough:.94});mat.water=new THREE.MeshPhysicalMaterial({color:0x6f9ea3,roughness:.16,metalness:0,transparent:true,opacity:.96,clearcoat:.4,clearcoatRoughness:.16,side:THREE.DoubleSide});
mat.wood=M(0x9b7a58,{rough:.8});mat.white=M(C.white);mat.dark=M(C.dark);mat.ink=M(C.ink);
mat.skin=M(C.skin,{rough:.85});

function add(parent,geo,material,x=0,y=0,z=0,cast=true,receive=true){
  const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=receive;parent.add(m);return m;
}
function box(parent,w,h,d,material,x,y,z,cast=true,receive=true){return add(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z,cast,receive);}
function rbox(parent,w,h,d,material,x,y,z,radius=.5,cast=true,receive=true){return add(parent,new RoundedBoxGeometry(w,h,d,2,radius),material,x,y,z,cast,receive);}
function cyl(parent,rt,rb,h,material,x,y,z,seg=16,cast=true){return add(parent,new THREE.CylinderGeometry(rt,rb,h,seg),material,x,y,z,cast,true);}
function plane(parent,w,d,material,x,y,z,receive=true){const g=new THREE.PlaneGeometry(w,d);const m=new THREE.Mesh(g,material);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=receive;parent.add(m);return m;}

const scene=new THREE.Scene();
scene.background=new THREE.Color(0xe4dccf);
scene.fog=new THREE.FogExp2(0xdcd4c7,.00072);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setSize(W,H);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,8000);

/* world lights */
const hemi=new THREE.HemisphereLight(0xe0e8e0,0x9f8a73,.30);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe6c2,3.7);sun.position.set(-520,760,470);sun.target.position.set(0,0,0);sun.castShadow=true;
sun.shadow.mapSize.set(4096,4096);sun.shadow.camera.left=-720;sun.shadow.camera.right=720;sun.shadow.camera.top=540;sun.shadow.camera.bottom=-540;sun.shadow.camera.near=80;sun.shadow.camera.far=1900;
sun.shadow.bias=-.00025;sun.shadow.normalBias=.55;sun.shadow.radius=3;scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight(0xd7e5e7,.24);fill.position.set(520,380,-420);scene.add(fill);
scene.add(new THREE.AmbientLight(0xfff7ea,.08));

/* studio: a deep paper table under a seamless warm cyclorama */
const tableMat=M(0x7c8874,{rough:.98});tableMat.map=paperMap;tableMat.map.repeat.set(11,11);
const table=plane(scene,5200,5200,tableMat,0,0,0);table.receiveShadow=true;table.name='__studioTable';
const skyGeo=new THREE.SphereGeometry(6200,40,24);
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{top:{value:new THREE.Color(0xf0e9dd)},bottom:{value:new THREE.Color(0xcfc3b1)}},vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`varying vec3 vP;uniform vec3 top;uniform vec3 bottom;void main(){float h=normalize(vP).y;float t=smoothstep(-.08,.72,h);vec3 c=mix(bottom,top,t);gl_FragColor=vec4(c,1.0);}`});
const skyMesh=new THREE.Mesh(skyGeo,skyMat);skyMesh.name='__studioSky';scene.add(skyMesh);

/* model base */
const base=new THREE.Group();scene.add(base);
const baseMat=M(C.cream,{rough:.9});baseMat.map=paperMap;baseMat.map.repeat.set(4,3);
rbox(base,1280,24,900,baseMat,0,12,0,5,true,true);
const rimMat=M(C.terra,{rough:.8});
box(base,1280,2.2,5,rimMat,0,24.4,448);box(base,1280,2.2,5,rimMat,0,24.4,-448);box(base,5,2.2,892,rimMat,-638,24.4,0);box(base,5,2.2,892,rimMat,638,24.4,0);
const edgeMat=M(0xcbbda9,{rough:.9});
box(base,1268,2,890,edgeMat,0,24.02,0,false,true);
// plaque
const plaqueCanvas=document.createElement('canvas');plaqueCanvas.width=1024;plaqueCanvas.height=160;const pg=plaqueCanvas.getContext('2d');
pg.fillStyle='#b28a56';pg.fillRect(0,0,1024,160);pg.fillStyle='#e7d4b4';pg.fillRect(8,8,1008,144);pg.fillStyle='#4c4438';pg.font='500 46px "Times New Roman",serif';pg.letterSpacing='8px';pg.fillText('QINGCHUAN / CIVIC CENTRE 01',45,92);pg.font='20px "Times New Roman",serif';pg.letterSpacing='5px';pg.fillStyle='#8b7b63';pg.fillText('URBAN MODEL · 1:500 · DAYLIGHT STUDY',48,128);
const plaqueTex=new THREE.CanvasTexture(plaqueCanvas);plaqueTex.colorSpace=THREE.SRGBColorSpace;plaqueTex.anisotropy=8;
const plaqueMat=new THREE.MeshStandardMaterial({map:plaqueTex,roughness:.5,metalness:.2});
const plaque=new THREE.Mesh(new THREE.PlaneGeometry(150,23.4),plaqueMat);plaque.position.set(0,9,450.2);plaque.castShadow=false;base.add(plaque);

/* ground / roads / blocks */
const groundY=25.2;
const pavingMat=M(0xeee4d5,{rough:.94});pavingMat.map=pavingMap;pavingMat.map.repeat.set(2,2);
const roadMat=M(C.asphalt,{rough:1});const walkMat=M(C.sidewalk,{rough:.96});
const laneMat=M(0xf1e8d9,{rough:.85});const curbMat=M(0xc8bba8,{rough:.9});
function sidewalk(parent,x,z,w,d,y=groundY){box(parent,w,.34,d,walkMat,x,y,z,false,true);}
function road(parent,x,z,w,d){box(parent,w,.18,d,roadMat,x,groundY-.02,z,false,true);}
function lane(parent,x,z,w,d,rot=0){const m=box(parent,w,.022,d,laneMat,x,groundY+.10,z,false,false);m.rotation.y=rot;}
// city ground slab
plane(scene,1240,860,pavingMat,0,groundY-.02,0,true);
// boulevard
road(scene,0,300,1240,44);
sidewalk(scene,0,278,1240,9);sidewalk(scene,0,322,1240,9);
for(let x=-600;x<620;x+=38){lane(scene,x,300,18,.7);}
for(let x=-596;x<620;x+=11){box(scene,5,.025,.34,laneMat,x,groundY+.13,280,false,false);box(scene,5,.025,.34,laneMat,x,groundY+.13,320,false,false);}
// crosswalks
for(const x of [-210,0,210])for(let i=0;i<9;i++){box(scene,.65,.03,4.2,laneMat,x-4.6+i*1.15,groundY+.14,300,false,false);}
// north road
road(scene,0,-190,1240,34);sidewalk(scene,0,-211,1240,7);sidewalk(scene,0,-169,1240,7);
// side roads
for(const x of [-210,210]){road(scene,x,0,34,690);sidewalk(scene,x-21,0,7,690);sidewalk(scene,x+21,0,7,690);}
// plaza
const plazaMat=M(0xf1e8d8,{rough:.93});plazaMat.map=pavingMap;plazaMat.map.repeat.set(7,4);
plane(scene,300,150,plazaMat,0,groundY+.18,160,true);
box(scene,300,.5,150,curbMat,0,groundY+.04,160,false,true);
// -------------------------------------------------------------
// 01 / Civic Hall: a long public room under a floating roof,
// a council drum at the east end, a water court to the south.
// -------------------------------------------------------------
const civic=new THREE.Group();scene.add(civic);
const civicStone=M(0xf1e7d7,{rough:.9});
const civicTrim=M(0xe2d3bd,{rough:.88});
const civicGreen=M(0x8ba189,{rough:.9});
const civicCopper=M(0x7f9782,{rough:.4,metal:.25});
const baseY=groundY+10;
// plinth and public steps
rbox(civic,430,10,210,civicStone,0,groundY+5,0,3,true,true);
plane(civic,430,210,plazaMat,0,groundY+10.02,0,true);
for(let i=0;i<6;i++){const h=1.67*(i+1);box(civic,330,h,4.4,civicTrim,0,groundY+h/2,105+(5-i)*4.4,true,true);}
box(civic,338,10,4,civicTrim,0,groundY+5,131.5,true,true);
for(const x of [-168,168])box(civic,7,10,32,civicStone,x,groundY+5,120,true,true);
// stone end cores + glass public room
for(const x of [-86,86]){
  box(civic,22,26,100,civicStone,x,baseY+13,-10,true,true);
  for(let z=-52;z<42;z+=10){box(civic,22.4,3,.6,mat.deepGlass,x,baseY+8,z,false,false);box(civic,22.4,3,.6,mat.deepGlass,x,baseY+17,z,false,false);}
}
box(civic,150,26,66,mat.glass,0,baseY+13,-10,true,true);
for(let x=-66;x<=66;x+=7.3)box(civic,.55,26,1,mat.brass,x,baseY+13,23.3,true,true);
for(let y=3;y<26;y+=5.4)box(civic,150,.35,.9,civicTrim,0,baseY+y,23.3,false,false);
for(const x of [-34,0,34]){box(civic,12,9,.5,mat.deepGlass,x,baseY+4.5,23.5,false,false);box(civic,13,1.2,.6,mat.brass,x,baseY+9.6,23.5,true,true);}
// floating roof
box(civic,292,2.4,112,civicTrim,0,baseY+28.2,-4,true,true);
box(civic,288,1.1,108,mat.brass,0,baseY+27,-4,true,true);
box(civic,296,.7,116,civicStone,0,baseY+29.6,-4,true,true);
box(civic,296,.3,116,civicTrim,0,baseY+30.0,-4,true,true);
box(civic,250,.18,20,mat.deepGlass,0,baseY+30.1,-18,true,true);
box(civic,164,.5,48,civicGreen,0,baseY+30.25,-32,true,true);
for(let i=0;i<5;i++)box(civic,10,1.1,8,civicGreen,-72+i*36,baseY+30.8,28,true,true);
for(let i=0;i<4;i++)box(civic,18,.25,6,mat.deepGlass,-54+i*36,baseY+30.6,28,true,true);
// colonnade
for(let i=0;i<10;i++){const x=-74+i*16.4;cyl(civic,1.5,1.7,25,mat.cream,x,baseY+12.5,38,14,true);cyl(civic,2.2,2.2,1.1,civicTrim,x,baseY+.55,38,14,true);box(civic,3.8,.9,3.8,mat.brass,x,baseY+25.4,38,true,true);}
// entrance canopy
box(civic,164,1.3,17,mat.brass,0,baseY+24.5,51,true,true);
box(civic,166,.4,1.2,civicTrim,0,baseY+25.3,59,true,true);
for(const x of [-62,62])cyl(civic,.42,.52,24,mat.brass,x,baseY+12,53,8,true);
// council drum at the east end
const drum=new THREE.Group();drum.position.set(172,baseY,-8);civic.add(drum);
cyl(drum,29,30,3,civicTrim,0,1.5,0,40,true);
cyl(drum,26,26,24,mat.glass,0,15,0,40,true);
for(let a=0;a<22;a++){const ang=a/22*Math.PI*2;box(drum,.4,24,.7,civicTrim,Math.cos(ang)*26.2,15,Math.sin(ang)*26.2,true,true);}
for(let a=0;a<14;a++){const ang=a/14*Math.PI*2;const x=Math.cos(ang)*33,z=Math.sin(ang)*33;cyl(drum,.4,.52,23,mat.cream,x,11.5,z,8,true);box(drum,2.2,.7,2.2,mat.brass,x,23.4,z,true,true);}
cyl(drum,27.5,27.5,1.5,mat.brass,0,27.8,0,40,true);
const dome=new THREE.Mesh(new THREE.SphereGeometry(27.5,48,14,0,Math.PI*2,0,Math.PI/2),civicCopper);dome.scale.y=.34;dome.position.y=28.4;dome.castShadow=true;drum.add(dome);
cyl(drum,3.4,4.2,1.2,mat.brass,0,39.6,0,18,true);
for(let i=0;i<4;i++){const h=1.6*(i+1);box(drum,44-i*3,h,3.6,civicTrim,0,h/2,34-i*3.4,true,true);}
// west wing with a green roof terrace
box(civic,64,22,92,civicStone,-158,baseY+11,-14,true,true);
box(civic,68,1.2,96,civicTrim,-158,baseY+22.6,-14,true,true);
box(civic,58,.8,84,civicGreen,-158,baseY+23.4,-14,true,true);
for(let z=-52;z<34;z+=11)box(civic,1,13,3.4,mat.deepGlass,-190.2,baseY+9,z,false,false);
for(const [tx,tz] of [[-168,8],[-142,20],[-164,-26],[-138,-36]]){cyl(civic,.45,.55,3,mat.wood,tx,baseY+24.5,tz,7,true);const f=new THREE.Mesh(new THREE.IcosahedronGeometry(3.4,1),M(0x7b9272,{rough:.9,flat:true}));f.position.set(tx,baseY+28,tz);f.castShadow=true;civic.add(f);}
// water court / plaza pool
box(civic,176,1.2,42,civicTrim,0,groundY+1.1,170,true,true);
box(civic,164,.5,30,M(0x5d8285,{rough:.4}),0,groundY+1.3,170,false,true);
box(civic,162,.55,28,mat.water,0,groundY+1.55,170,false,true);
for(const x of [-44,0,44])cyl(civic,.3,.4,1.8,mat.brass,x,groundY+2.1,170,10,true);
for(const x of [-84,84])box(civic,2.4,2,36,civicTrim,x,groundY+1.25,170,true,true);
// flags and planters
for(const [i,x] of [-60,0,60].entries()){cyl(civic,.17,.21,26,mat.brass,x,groundY+12.5,132,10,true);const f=box(civic,8.2,5.2,.12,i===1?civicGreen:mat.terra,x+4.3,groundY+22.4,132,true,false);f.rotation.y=.08;}
for(const x of [-158,158])for(const z of [112,210]){box(civic,14,2,14,mat.stone,x,groundY+1.2,z,true,true);box(civic,10,1.2,10,civicGreen,x,groundY+2.7,z,true,true);}

/* low city helpers */
const buildingGroup=new THREE.Group();scene.add(buildingGroup);
function facadeMat(kind,color,w,h,variant=0){
  const t=facadeTile(kind,variant).clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(Math.max(1,Math.round(w/4)),Math.max(1,Math.round(h/3.35)));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  return new THREE.MeshStandardMaterial({map:t,color,roughness:.82,metalness:0});
}
function addRoof(parent,w,d,h,color,variant=0){
  box(parent,w+.8,.7,d+.8,M(color,{rough:.9}),0,h+.35,0,true,true);
  const pm=M(0xe5d9c8,{rough:.9});
  box(parent,w+.4,1.1,.5,pm,0,h+.95,d/2+.1,true,true);box(parent,w+.4,1.1,.5,pm,0,h+.95,-d/2-.1,true,true);
  box(parent,.5,1.1,d+.4,pm,w/2+.1,h+.95,0,true,true);box(parent,.5,1.1,d+.4,pm,-w/2-.1,h+.95,0,true,true);
  if(variant%3===0){box(parent,w*.36,2,Math.min(8,d*.28),M(0xd9d3c7,{rough:.95}),-w*.18,h+1.6,-d*.16,true,true);box(parent,w*.22,1.3,Math.min(5,d*.22),M(0xdfd9cc,{rough:.95}),w*.2,h+1.2,d*.15,true,true);}
  if(variant%4===0){for(let i=0;i<3;i++)box(parent,w*.16,.16,5,mat.deepGlass,-w*.25+i*w*.2,h+1.1,-d*.25,true,true);}
  if(variant%5===0){box(parent,w*.45,.14,d*.3,M(0x86a083,{rough:.95}),w*.08,h+.95,0,true,true);}
}
function addGroundFloor(g,w,d,kind){
  const gh=4.6;
  box(g,w,gh,d,kind==='residential'?M(0xd9cbb7,{rough:.9}):mat.glass,0,gh/2,0,true,true);
  const frame=M(0xefe5d6,{rough:.85});
  for(let x=-w/2+2;x<=w/2-2;x+=4.2)box(g,.22,gh-.5,.28,frame,x,gh/2+.2,d/2+.13,false,false);
  box(g,w,.35,.4,frame,0,gh-.1,d/2+.14,true,true);
  box(g,3.2,3.2,.3,mat.deepGlass,-w/2+4,1.8,d/2+.20,false,false);
  box(g,3.8,.25,.6,mat.brass,-w/2+4,3.5,d/2+.26,true,true);
  if(kind!=='residential'){const aw=box(g,Math.min(w*.45,14),.25,2.4,[mat.terra,mat.ochre,mat.sage][Math.floor(R()*3)],w*.12,gh-.4,d/2+1.3,true,true);aw.rotation.x=-.12;}
}
function addBalconies(g,w,d,h,kind){
  if(kind!=='residential')return;
  const bm=M(0xe7dccb,{rough:.9});const rail=M(0xb39167,{rough:.6,metal:.25});
  for(let y=7.4;y<h-4;y+=5.8){
    const bw=Math.min(w*.64,11);const bz=d/2+.8;
    box(g,bw,.28,1.6,bm,0,y,bz,true,true);
    for(const xx of [-bw/2+.3,bw/2-.3])box(g,.16,1.05,1.35,rail,xx,y+.67,bz+.05,true,true);
    for(let x=-bw/2+1;x<=bw/2-1;x+=1.6)box(g,.08,.95,.08,rail,x,y+.63,bz+.8,true,true);
    box(g,bw,.1,.1,rail,0,y+1.12,bz+.8,true,true);
  }
}
function makeBuilding({x,z,w,d,h,rot=0,kind='office',wall=0xf2ebde,roof=C.sage,variant=0,setback=false,balcony=false}){
  const g=new THREE.Group();g.position.set(x,groundY,z);g.rotation.y=rot;buildingGroup.add(g);
  box(g,w+3.2,.7,d+3.2,walkMat,0,.35,0,false,true);
  box(g,w+2.2,1.1,d+2.2,curbMat,0,.55,0,true,true);
  addGroundFloor(g,w,d,kind);
  const bh=h-4.6;
  const body=M(wall,{rough:.90});
  box(g,w,bh,d,body,0,4.6+bh/2,0,true,true);
  // clean ribbon windows: a paper model of a building, not a texture
  const ribbon=M(0x3e575b,{rough:.45});
  const startY=4.6+3.2;
  for(let y=startY;y<h-2.2;y+=4.4){
    box(g,w+.18,.85,.5,ribbon,0,y,d/2+.06,false,false);
    box(g,w+.18,.85,.5,ribbon,0,y,-d/2-.06,false,false);
    box(g,.5,.85,d+.18,ribbon,w/2+.06,y,0,false,false);
    box(g,.5,.85,d+.18,ribbon,-w/2-.06,y,0,false,false);
    if(variant%3===0)box(g,w*.16,bh-2, .35,ribbon,-w*.26,4.6+bh/2, d/2+.08,false,false);
  }
  // string course and roof
  box(g,w+1.1,.6,d+1.1,civicTrim,0,h-.35,0,true,true);
  addRoof(g,w,d,h,roof,variant);
  return g;
}

/* low city grain, not a tower forest */
// low city intentionally absent in the 01 model study; the civic forum and landscape carry the composition.

/* park */
const park=new THREE.Group();scene.add(park);
const lawnMat=M(0xaebb9f,{rough:1});plane(park,150,230,lawnMat,-558,groundY+.2,170,true);
const pathMat=M(0xe6dac7,{rough:1});
plane(park,18,220,pathMat,-520,groundY+.25,170,true);plane(park,130,16,pathMat,-558,groundY+.26,212,true);plane(park,130,14,pathMat,-558,groundY+.26,112,true);
// small pavilion
const pg2=new THREE.Group();pg2.position.set(-586,groundY,166);park.add(pg2);
for(const [x,z] of [[-5,-5],[5,-5],[-5,5],[5,5]])cyl(pg2,.22,.25,5,mat.cream,x,2.5,z,10,true);
box(pg2,14,.5,14,mat.cream,0,5.1,0,true,true);box(pg2,16,.3,16,mat.brass,0,5.45,0,true,true);
/* river */
const river=new THREE.Group();scene.add(river);
const water=plane(river,92,820,mat.water,475,groundY+.34,0,false);
const bankMat=M(0xd6c9b6,{rough:.94});
box(river,8,1.8,820,bankMat,425,groundY+.9,0,true,true);box(river,8,1.8,820,bankMat,525,groundY+.9,0,true,true);
box(river,92,.8,820,M(0x7f9d9f,{rough:.4}),475,groundY+.08,0,false,true);
for(const z of [96,-222]){
  box(river,116,2.6,13,curbMat,475,groundY+2.2,z,true,true);
  for(let x=421;x<=529;x+=8){box(river,7,.9,.5,bankMat,x,groundY+3.8,z+6.4,true,true);box(river,7,.9,.5,bankMat,x,groundY+3.8,z-6.4,true,true);}
  for(const x of [425,475,525])box(river,5,2.2,2,bankMat,x,groundY+1.1,z,true,true);
}
// boats
for(const [x,z,rot] of [[487,50,.1],[465,-120,-.06],[501,-300,.2]]){
  const b=new THREE.Group();b.position.set(x,groundY+.6,z);b.rotation.y=rot;river.add(b);
  rbox(b,3.5,.9,14,mat.cream,0,.6,0,.3,true,true);box(b,2.6,1.4,5,mat.white,0,1.6,-1,true,true);box(b,2.8,.4,5.4,mat.deepGlass,0,2.1,-1,true,true);
}
// river promenade trees etc handled below
/* trees */
const treeGroup=new THREE.Group();scene.add(treeGroup);
const foliageGeo=new THREE.IcosahedronGeometry(2.25,1);const trunkGeo=new THREE.CylinderGeometry(.22,.32,3.2,7);
const foliageMat=new THREE.MeshStandardMaterial({color:0x7f9578,roughness:.9,flatShading:true,vertexColors:false});
const trunkMat=M(0x8d6f52,{rough:.9});
const treeCount=230;const fol=new THREE.InstancedMesh(foliageGeo,foliageMat,treeCount);const tr=new THREE.InstancedMesh(trunkGeo,trunkMat,treeCount);
fol.castShadow=true;fol.receiveShadow=true;tr.castShadow=true;tr.receiveShadow=true;
const dummy=new THREE.Object3D();
const positions=[];
// street trees along boulevard
for(let x=-600;x<620;x+=24){positions.push([x,groundY+(Math.abs(x)<190?0:0),271,1]);positions.push([x,groundY,329,1]);}
// plaza trees
for(const x of [-132,-112,112,132])for(const z of [100,180,222])positions.push([x,groundY,z,.9]);
// park trees
for(let i=0;i<100;i++){const x=-620+R()*135,z=80+R()*220;if(Math.abs(x+558)<10&&Math.abs(z-212)<20)continue;positions.push([x,groundY,z,.85+R()*.5]);}
// river promenade
for(let z=-400;z<420;z+=24)positions.push([550,groundY,z,.9]);
// north green
for(let i=0;i<40;i++)positions.push([-520+R()*1000,groundY,-360+R()*40,.8]);
for(let i=0;i<25;i++)positions.push([-150+R()*300,groundY,90+R()*145,1.05]);
const colors=[0x7e9578,0x8ca081,0x728a6b,0x94a487,0x809b7d];
for(let i=0;i<treeCount;i++){
  const p=positions[i%positions.length];const s=.75+R()*.55;dummy.position.set(p[0]+(i>positions.length?(R()-.5)*8:0),p[1]+1.6*s,p[2]+(i>positions.length?(R()-.5)*8:0));dummy.rotation.y=R()*6.28;dummy.scale.setScalar(s);dummy.updateMatrix();tr.setMatrixAt(i,dummy.matrix);
  dummy.position.y=p[1]+(3.2+2.0)*s;dummy.scale.setScalar(s*(.9+R()*.25));dummy.updateMatrix();fol.setMatrixAt(i,dummy.matrix);fol.setColorAt(i,new THREE.Color(colors[i%colors.length]));
}
treeGroup.add(fol,tr);
/* street furniture */
const furniture=new THREE.Group();scene.add(furniture);
const lampMat=M(0xd7c8ae,{rough:.6,metal:.2});const lampGlow=M(0xffe9bd,{rough:.5,emissive:0xffd9a0,emissiveIntensity:.28});
function lamp(x,z,rot=0){const g=new THREE.Group();g.position.set(x,groundY,z);g.rotation.y=rot;furniture.add(g);cyl(g,.11,.17,8.2,mat.dark,0,4.1,0,8,true);box(g,.12,2.7,.12,mat.dark,1.2,7.5,0,true,true);box(g,.9,.25,.4,lampGlow,2.2,8.4,0,false,false);}
for(let x=-560;x<620;x+=52){lamp(x,276,.2);lamp(x,324,Math.PI+.2);}
for(const [x,z] of [[-140,120],[140,120],[-140,220],[140,220],[0,250]])lamp(x,z,0);
function bench(x,z,rot=0){const g=new THREE.Group();g.position.set(x,groundY+.4,z);g.rotation.y=rot;furniture.add(g);for(let i=0;i<4;i++)box(g,2.4,.12,.22,mat.wood,0,.6,i*.18-.27,true,true);box(g,2.4,.55,.16,mat.dark,0,.48,-.36,true,true);for(const xx of [-.9,.9])box(g,.12,.6,.5,mat.dark,xx,.3,0,true,true);}
for(const [x,z,r] of [[-70,120,0],[70,120,0],[-70,210,0],[70,210,0],[-170,260,Math.PI/2],[170,260,-Math.PI/2]])bench(x,z,r);
/* people */
const people=new THREE.Group();scene.add(people);
const bodyGeo=new THREE.CapsuleGeometry(.22,.8,3,6);const headGeo=new THREE.SphereGeometry(.19,8,6);
const bodyMat=new THREE.MeshStandardMaterial({color:0x7c8e83,roughness:.85,vertexColors:false});const headMat=new THREE.MeshStandardMaterial({color:0xc79d7c,roughness:.85});
const pCount=150;const pBodies=new THREE.InstancedMesh(bodyGeo,bodyMat,pCount);const pHeads=new THREE.InstancedMesh(headGeo,headMat,pCount);pBodies.castShadow=true;pBodies.receiveShadow=true;pHeads.castShadow=true;
const pcols=[0x53685b,0x877f70,0x9e6f5c,0x647b83,0xbec2b2,0xb29877,0x7b6d62,0x889a8d];
function personPositions(){const arr=[];for(let i=0;i<58;i++){const x=-140+R()*280,z=98+R()*130;if(z>145&&z<180&&Math.abs(x)<56)continue;arr.push([x,z]);}for(let i=0;i<24;i++)arr.push([-600+R()*1200,268+R()*64]);for(let i=0;i<15;i++)arr.push([-610+R()*110,80+R()*220]);for(let i=0;i<14;i++)arr.push([-500+R()*1000,-190+R()*30]);for(let i=0;i<9;i++)arr.push([470+R()*120,-360+R()*700]);return arr;}
const ppos=personPositions();
for(let i=0;i<pCount;i++){const [x,z]=ppos[i%ppos.length];const s=.88+R()*.28;dummy.position.set(x,groundY+.64*s,z);dummy.rotation.y=R()*6.28;dummy.scale.setScalar(s);dummy.updateMatrix();pBodies.setMatrixAt(i,dummy.matrix);pBodies.setColorAt(i,new THREE.Color(pcols[i%pcols.length]));dummy.position.y=groundY+1.42*s;dummy.scale.setScalar(s);dummy.updateMatrix();pHeads.setMatrixAt(i,dummy.matrix);}
people.add(pBodies,pHeads);
/* cars */
const traffic=new THREE.Group();scene.add(traffic);
const carCols=[0xd9d3c5,0xc7826d,0x78909b,0xe0bb7c,0x556a61,0xf1e9db];
function car(x,z,rot,scale=1,color=0xd9d3c5){
  const g=new THREE.Group();g.position.set(x,groundY+.25,z);g.rotation.y=rot;g.scale.setScalar(scale);traffic.add(g);
  rbox(g,4.1,.85,1.8,M(color,{rough:.6,metal:.05}),0,.45,0,.25,true,true);
  rbox(g,2.2,.72,1.65,mat.deepGlass,-.1,.98,0,.25,true,true);
  for(const [wx,wz] of [[-1.25,.85],[1.25,.85],[-1.25,-.85],[1.25,-.85]]){const wheel=cyl(g,.34,.34,.24,mat.dark,wx,.26,wz,10,true);wheel.rotation.z=Math.PI/2;}
}
for(let x=-560;x<600;x+=86)car(x,292,.02,1,carCols[Math.abs(Math.floor(x/86))%carCols.length]);
for(let x=-520;x<600;x+=104)car(x,308,Math.PI+.02,1,carCols[(Math.abs(Math.floor(x/104))+2)%carCols.length]);
car(-26,330,Math.PI,1.5,0xcbb89d); // bus
for(let z=-150;z<200;z+=70)car(-210,z,.5,1,carCols[(Math.abs(Math.floor(z/70))+3)%carCols.length]);
for(let z=-130;z<190;z+=80)car(210,z,-.5,1,carCols[(Math.abs(Math.floor(z/80))+1)%carCols.length]);
/* cranes on horizon? construction crane is there */

/* ink linework: makes the render feel like a drawn model, not a game */
const inkLine=new THREE.LineBasicMaterial({color:0x314238,transparent:true,opacity:.20,depthWrite:false});
const inkStrong=new THREE.LineBasicMaterial({color:0x2b3b31,transparent:true,opacity:.28,depthWrite:false});
function addInkEdges(root,mat=inkLine){
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!o.geometry||!o.geometry.attributes.position)return;
    const eg=new THREE.EdgesGeometry(o.geometry,28);
    if(!eg.attributes.position||eg.attributes.position.count>40000)return;
    const l=new THREE.LineSegments(eg,mat);l.position.copy(o.position);l.rotation.copy(o.rotation);l.scale.copy(o.scale);o.parent.add(l);
  });
}
addInkEdges(civic,inkStrong);addInkEdges(buildingGroup,inkLine);

/* camera views */
const views={
  hero:{p:[710,560,710],t:[0,18,10],size:760},
  detail:{p:[470,380,470],t:[0,20,0],size:430},
  wide:{p:[980,800,980],t:[0,10,0],size:1120},
  page:{p:[820,640,820],t:[0,18,12],size:820}
};
const v=views[VIEW]||views.hero;const aspect=W/H;
camera.left=-v.size*aspect/2;camera.right=v.size*aspect/2;camera.top=v.size/2;camera.bottom=-v.size/2;camera.position.set(...v.p);camera.lookAt(new THREE.Vector3(...v.t));camera.updateProjectionMatrix();
const sunTarget=new THREE.Vector3(...v.t);sun.target.position.copy(sunTarget);sun.target.updateMatrixWorld();

/* post */
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const ssao=new SSAOPass(scene,camera,W,H);ssao.kernelRadius=10;ssao.minDistance=.0015;ssao.maxDistance=.2;composer.addPass(ssao);
composer.addPass(new OutputPass());

function render(){
  composer.render();
  requestAnimationFrame(()=>{requestAnimationFrame(()=>{document.querySelector('#loading')?.classList.add('hide');window.__READY__=true;});});
}
const EXPORT = new URLSearchParams(location.search).get('export')==='1';
function exportModel(){
  const expScene=new THREE.Scene();
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(o.name==='__studioTable'||o.name==='__studioSky')return;
    if(o.material&&o.material.isShaderMaterial)return;
    if(o.isInstancedMesh){
      const parts=[];const mtx=new THREE.Matrix4();
      for(let i=0;i<o.count;i++){
        const g=o.geometry.clone();o.getMatrixAt(i,mtx);g.applyMatrix4(mtx);parts.push(g);
      }
      if(!parts.length)return;
      const merged=mergeGeometries(parts,false);const c2=new THREE.Mesh(merged,o.material);
      c2.matrix.copy(o.matrixWorld);c2.matrixAutoUpdate=false;expScene.add(c2);
      return;
    }
    const c=o.clone();
    c.matrix.copy(o.matrixWorld);c.matrixAutoUpdate=false;
    expScene.add(c);
  });
  const exporter=new GLTFExporter();
  exporter.parse(expScene,(glb)=>{
    const blob=new Blob([glb],{type:'model/gltf-binary'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='civic-forum.glb';document.body.appendChild(a);a.click();
    document.querySelector('#loading').textContent='MODEL EXPORTED';
    window.__EXPORT_READY__=true;
  },(err)=>{console.error(err);document.querySelector('#loading').textContent='EXPORT ERROR';window.__EXPORT_ERROR__=String(err);},{binary:true,onlyVisible:true});
}
if(EXPORT){document.querySelector('#loading').textContent='EXPORTING MODEL';setTimeout(exportModel,800);}
else{render();}
window.addEventListener('resize',()=>{if(!EXPORT)location.reload();});
