/* 青川 3D 城市沙盘 — dependency-free WebGL renderer.
   A floating circular diorama: roads, river, districts, six indicator towers,
   chapter arcs, traffic, weather and bloom. All geometry is generated at runtime. */
(function(){
'use strict';
const TAU=Math.PI*2,RADIUS=180;
/* One authored shot per chapter. The camera sits outside each landmark,
   looking back across it into the city — foreground monument, background skyline. */
const SITES=[
  {key:'gov',x:-118,z:-108,y:30,az:.83,el:.50,dist:154,fov:42,rain:0,lit:.62,mood:1.02},
  {key:'fiscal',x:-128,z:64,y:28,az:2.03,el:.50,dist:158,fov:40,rain:0,lit:.58,mood:.98},
  {key:'debt',x:118,z:-96,y:32,az:-.89,el:.42,dist:154,fov:44,rain:0,lit:.54,mood:1.08},
  {key:'industry',x:122,z:82,y:24,az:4.12,el:.46,dist:158,fov:42,rain:0,lit:.78,mood:1.10},
  {key:'home',x:2,z:142,y:38,az:3.16,el:.52,dist:154,fov:42,rain:0,lit:.66,mood:1.02},
  {key:'risk',x:-14,z:-150,y:30,az:.09,el:.38,dist:146,fov:46,rain:1,lit:.34,mood:.84},
  {key:'port',x:148,z:2,y:22,az:4.70,el:.44,dist:160,fov:43,rain:0,lit:.60,mood:1.04},
  {key:'reform',x:0,z:0,y:24,az:2.55,el:.55,dist:240,fov:38,rain:0,lit:.72,mood:1.14}
];
const METRIC_COLORS=[
  [1.00,0.78,0.44],[0.30,0.86,0.76],[1.00,0.58,0.68],
  [0.45,0.68,1.00],[0.60,0.88,0.50],[0.72,0.60,1.00]
];
const DISTRICT_WIN={
  gov:[.72,1.00,.90],finance:[.50,.94,.98],industry:[1.00,.70,.38],home:[1.00,.80,.52]
};
const DISTRICT_TINT={
  gov:[.042,.062,.068],finance:[.038,.058,.068],industry:[.062,.054,.046],home:[.066,.050,.044]
};
const GROUND_POSITIONS={
  gov:[-118,30,-108],industry:[122,26,82],home:[2,44,142],finance:[0,58,-2]
};

let gl=null,canvas=null,W=1,H=1,DPR=1,quality={dpr:1,bloom:true,bloomScale:.34,particles:1};
let reduced=false,sandbox=false,running=false,frame=0,last=0,time=0,cssW=1,cssH=1;
let programs={},bufs={},fbos={},meshes={},uni={};
let ctxLost=false,initialized=false,errorText='';
let palette={a:[.30,.45,.38],a2:[.74,.80,.75],warm:[.94,.89,.80],fog:[.84,.85,.81],skyTop:[.91,.925,.895],skyBottom:[.83,.85,.81]};
let palTarget={...palette};
let state={chapter:1,scene:0,tab:'play',phase:0,shock:false,metrics:[50,50,50,50,50,50],selection:null};
let cam={az:.83,el:.50,dist:154,fov:42,dragAz:0,dragEl:0,zoom:1,px:0,py:0,scroll:0,shift:0,target:[-118,30,-108]};
let pulse=1,flash=0,rainCur=0,litCur=.62,moodCur=1;
let revealCur=300,revealTarget=300,revealSpeed=220;
let anchors={};
let anchorEls=[];

/* ---------- small math ---------- */
function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
function damp(cur,target,dt,speed){return cur+(target-cur)*(1-Math.exp(-dt*(speed||3)));}
function hex(h){h=String(h||'#46c4a1').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');const n=parseInt(h,16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function mat4(){const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}
function perspective(out,fovy,aspect,near,far){const f=1/Math.tan(fovy/2);out.fill(0);out[0]=f/aspect;out[5]=f;out[10]=(far+near)/(near-far);out[11]=-1;out[14]=2*far*near/(near-far);return out;}
function lookAt(out,eye,center,up){
  let zx=eye[0]-center[0],zy=eye[1]-center[1],zz=eye[2]-center[2];
  let l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;
  let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;
  l=Math.hypot(xx,xy,xz)||1;xx/=l;xy/=l;xz/=l;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  out[0]=xx;out[1]=yx;out[2]=zx;out[3]=0;
  out[4]=xy;out[5]=yy;out[6]=zy;out[7]=0;
  out[8]=xz;out[9]=yz;out[10]=zz;out[11]=0;
  out[12]=-(xx*eye[0]+xy*eye[1]+xz*eye[2]);
  out[13]=-(yx*eye[0]+yy*eye[1]+yz*eye[2]);
  out[14]=-(zx*eye[0]+zy*eye[1]+zz*eye[2]);
  out[15]=1;return out;
}
function mul(out,a,b){
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    out[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];
  }
  return out;
}
function project(vp,x,y,z){
  const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
  const cx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12];
  const cy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13];
  const cz=vp[2]*x+vp[6]*y+vp[10]*z+vp[14];
  if(w<=0.0001)return {x:0,y:0,visible:false};
  const nx=cx/w,ny=cy/w,nz=cz/w;
  return {x:(nx*.5+.5)*cssW,y:(1-(ny*.5+.5))*cssH,z:nz,visible:nz>-1&&nz<1};
}
function riverX(z){return 30+14*Math.sin(z*.038)+4*Math.sin(z*.11+1.2);}
function rng(seed){let t=seed>>>0;return function(){t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296;};}

/* ---------- gl helpers ---------- */
function compile(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'shader');
  return s;
}
function program(vsSrc,fsSrc){
  const p=gl.createProgram();
  gl.attachShader(p,compile(gl.VERTEX_SHADER,vsSrc));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fsSrc));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'program');
  const u={},a={},nu=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<nu;i++){const inf=gl.getActiveUniform(p,i);u[inf.name]=gl.getUniformLocation(p,inf.name);}
  const na=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);
  for(let i=0;i<na;i++){const inf=gl.getActiveAttrib(p,i);a[inf.name]=gl.getAttribLocation(p,inf.name);}
  return {p,u,a};
}
function buffer(data,usage){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage||gl.STATIC_DRAW);return b;}
let MAX_ATTRIBS=8;function resetAttribs(){for(let i=0;i<MAX_ATTRIBS;i++)gl.disableVertexAttribArray(i);}
function attrib(prog,name,size,stride,offset){const loc=prog.a[name];if(loc===undefined||loc<0)return;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,offset);}
function tex(w,h,filter){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter||gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter||gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return t;
}
function target(w,h,depth){
  const fbo=gl.createFramebuffer(),texture=tex(w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  let depthBuf=null;
  if(depth){depthBuf=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuf);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuf);}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {fbo,tex:texture,w,h,depth:depthBuf};
}
function destroyTarget(t){if(!t)return;if(t.depth)gl.deleteRenderbuffer(t.depth);gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fbo);}
function makeFBOs(){
  destroyTarget(fbos.scene);destroyTarget(fbos.b0);destroyTarget(fbos.b1);
  fbos.scene=target(W,H,true);
  const bw=Math.max(2,Math.floor(W*(quality.bloom?quality.bloomScale:.22))),bh=Math.max(2,Math.floor(H*(quality.bloom?quality.bloomScale:.22)));
  fbos.b0=target(bw,bh,false);fbos.b1=target(bw,bh,false);
}

/* ---------- shaders ---------- */
function createPrograms(){
  programs.sky=program(`
    attribute vec2 aUv;varying vec2 vUv;
    void main(){vUv=aUv;gl_Position=vec4(aUv*2.0-1.0,0.999,1.0);}`,
  `precision highp float;
   varying vec2 vUv;uniform float uTime,uAspect,uAz;uniform vec3 uAccent,uTop,uBottom,uWarm;
   float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float v=0.0,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(13.1,7.7);a*=.5;}return v;}
   void main(){
     vec2 uv=vUv;vec2 p=(uv-.5)*vec2(uAspect,1.0);
     vec3 col=mix(uBottom,uTop,smoothstep(0.0,1.0,uv.y));
     
     vec2 sp=(uv-vec2(.78,.78))*vec2(uAspect,1.0);
     col+=uWarm*exp(-length(sp)*2.6)*.20;
     col+=vec3(.99,.94,.84)*(1.0-smoothstep(.10,.13,length(sp)))*.85;
     col+=vec3(1.0,.96,.88)*exp(-length(sp)*8.0)*.16;
     col+=uAccent*exp(-abs(uv.y-.43)*28.0)*.035;
     col+=vec3(.55,.50,.42)*exp(-abs(uv.y-.10)*50.0)*.015;
     gl_FragColor=vec4(col,1.0);
   }`);
  programs.plain=program(`
    attribute vec3 aPos;uniform mat4 uViewProj;varying vec3 vW;
    void main(){vW=aPos;gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec3 vW;uniform vec3 uAccent,uFog,uWarm;uniform float uTime;
   float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
   void main(){
     float r=length(vW.xz);
     vec3 col=mix(vec3(.55,.60,.54),vec3(.66,.70,.64),1.0-smoothstep(180.0,900.0,r));
     col+=uWarm*exp(-abs(r-220.0)/75.0)*.008;
     col=mix(col,uFog,1.0-smoothstep(240.0,900.0,r));
     gl_FragColor=vec4(col,1.0);
   }`);
  programs.ground=program(`
    attribute vec3 aPos;uniform mat4 uViewProj;varying vec3 vW;
    void main(){vW=aPos;gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec3 vW;uniform float uTime,uChapter,uRain,uMood;uniform vec3 uAccent,uAccent2,uWarm,uVoid;
   float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
   void main(){
     vec2 p=vW.xz;float r=length(p);float a=atan(p.y,p.x)/6.2831853+.5;
     vec3 col=vec3(.938,.902,.825);
     
     float grid=(1.0-smoothstep(.465,.497,max(abs(fract(p.x/7.0)-.5),abs(fract(p.y/7.0)-.5))))*(1.0-smoothstep(64.0,174.0,r));
     col+=vec3(.55,.45,.34)*grid*.22;
     vec2 q=abs(mod(p+14.0,28.0)-14.0);
     float road=1.0-smoothstep(2.6,3.8,min(q.x,q.y));
     float ring=max(1.0-smoothstep(2.4,3.6,abs(r-72.0)),1.0-smoothstep(2.8,4.2,abs(r-140.0)));
     road=max(road,ring);
     col=mix(col,vec3(.66,.59,.49),road*.94);
     float lane=(1.0-smoothstep(0.0,.10,abs(fract(p.x/5.0)-.5)))*step(abs(q.y),2.8)+
                (1.0-smoothstep(0.0,.10,abs(fract(p.y/5.0)-.5)))*step(abs(q.x),2.8);
     col+=uAccent*lane*road*.35;
     col+=uWarm*ring*.055;
     float rx=30.0+14.0*sin(p.y*.038)+4.0*sin(p.y*.11+1.2);
     float bank=exp(-abs(p.x-rx)*.50);
     col+=uAccent*bank*.05;
     float contour=1.0-smoothstep(0.0,.035,abs(fract(r/12.0)-.5));
     col+=vec3(.66,.50,.36)*contour*.08*(1.0-smoothstep(60.0,168.0,r));
     float plaza=1.0-smoothstep(23.0,25.0,r);
     col=mix(col,vec3(.975,.945,.88),plaza*.8);
     col+=uAccent*(1.0-smoothstep(0.0,.05,abs(r-24.0)))*.22;
     col+=uAccent*(1.0-smoothstep(0.0,.04,abs(r-15.0)))*.14;
     float sweep=exp(-abs(mod(atan(p.y,p.x)-uTime*.35+3.14159,6.28318)-3.14159)*5.0)*(1.0-smoothstep(20.0,172.0,r));
     col+=uAccent*sweep*.010;
     float tick=1.0-smoothstep(0.0,.018,abs(fract(a*144.0+.5)-.5));
     float major=1.0-smoothstep(0.0,.028,abs(fract(a*36.0+.5)-.5));
     col+=uAccent*(tick*.10+major*.32)*smoothstep(166.0,176.0,r);
     float rim=smoothstep(174.0,177.0,r)*(1.0-smoothstep(177.4,179.4,r));
     col+=mix(vec3(.40,.34,.26),uAccent,.28)*rim*.9;
     col=mix(uVoid,col,(1.0-smoothstep(176.0,181.0,r)));
     gl_FragColor=vec4(col,1.0);
   }`);

  programs.river=program(`
    attribute vec3 aPos;attribute vec2 aUV;uniform mat4 uViewProj;varying vec3 vW;varying vec2 vUv;
    void main(){vW=aPos;vUv=aUV;gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec3 vW;varying vec2 vUv;uniform float uTime;uniform vec3 uAccent,uAccent2,uFog;
   void main(){
     float rr=length(vW.xz);
     if(rr>178.5)discard;
     float flow=sin(vUv.y*24.0-uTime*.55+sin(vUv.y*5.0+vUv.x*3.0)*1.2);
     float fine=sin(vUv.y*62.0-uTime*.8+vUv.x*4.0);
     vec3 col=mix(vec3(.62,.74,.75),uAccent*.75,.38);
     col+=vec3(.95,.93,.86)*smoothstep(.55,1.0,flow)*.045;
     col+=uAccent*smoothstep(.78,1.0,fine)*.035;
     float edge=min(vUv.x,1.0-vUv.x);
     col+=vec3(.98,.95,.88)*exp(-edge*16.0)*.16;
     col*=1.0-smoothstep(168.0,178.0,rr);
     gl_FragColor=vec4(col,1.0);
   }`);

  programs.skirt=program(`
    attribute vec3 aPos;attribute vec3 aNormal;attribute vec2 aUV;uniform mat4 uViewProj;varying vec3 vN;varying vec2 vUv;varying vec3 vW;
    void main(){vW=aPos;vN=aNormal;vUv=aUV;gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec3 vN;varying vec2 vUv;varying vec3 vW;uniform float uTime;uniform vec3 uAccent,uAccent2;
   void main(){
     vec3 col=vec3(.70,.65,.56);
     float strip=pow(abs(sin(vUv.x*6.28318*18.0)),18.0);
     col-=vec3(.06,.05,.04)*strip*(1.0-vUv.y);
     col+=vec3(.06,.05,.04)*(1.0-smoothstep(0.0,.08,vUv.y));
     col-=vec3(.045,.04,.032)*smoothstep(.94,1.0,vUv.y);
     col+=uAccent*.025;
     gl_FragColor=vec4(col,1.0);
   }`);

  programs.building=program(`
    attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;attribute vec3 aWin;attribute vec2 aUV;attribute vec4 aMeta;
    uniform mat4 uViewProj;uniform vec3 uCamPos;varying vec3 vW;varying vec3 vN;varying vec3 vC;varying vec3 vWin;varying vec2 vUv;varying vec4 vMeta;varying float vDist;
    void main(){vW=aPos;vN=aNormal;vC=aColor;vWin=aWin;vUv=aUV;vMeta=aMeta;vDist=length(aPos-uCamPos);gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec3 vW;varying vec3 vN;varying vec3 vC;varying vec3 vWin;varying vec2 vUv;varying vec4 vMeta;varying float vDist;
   uniform vec3 uCamPos,uLight,uAccent,uAccent2,uFog,uWarm;uniform float uTime,uLit,uMood,uRain,uReveal;
   float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
   void main(){
     if(vW.y>uReveal)discard;
     vec3 n=normalize(vN);
     float flags=vMeta.w;
     float seed=hash21(vec2(vMeta.x,1.7));
     vec3 cream=vec3(.948,.918,.852);
     vec3 ink=vec3(.17,.20,.18);
     vec3 base=cream;
     if(flags<.5){
       base=mix(cream,vec3(.90,.85,.77),seed*.45);
       float t=hash21(vec2(seed,9.1));
       if(t<.15)base=mix(cream,vec3(.58,.68,.56),.82);
       else if(t<.27)base=mix(cream,vec3(.81,.54,.44),.78);
       else if(t<.35)base=mix(cream,vec3(.54,.66,.72),.76);
       else if(t<.41)base=mix(cream,vec3(.86,.70,.47),.70);
       if(vMeta.y>.5){
         float rr=hash21(vec2(seed,4.7));
         vec3 roof=rr<.18?vec3(.73,.44,.34):rr<.36?vec3(.53,.63,.50):rr<.50?vec3(.81,.61,.33):rr<.60?vec3(.47,.60,.66):mix(base,cream,.35);
         base=mix(base,roof,.92);
         base=mix(base,uAccent,step(.90,seed)*.20);
         float e=min(min(vUv.x,1.0-vUv.x),min(vUv.y,1.0-vUv.y));
         base=mix(base,ink,(1.0-smoothstep(0.0,.08,e))*.28);
       }else{
         float ny=vUv.y/max(vMeta.z,1.0);
         float ex=min(vUv.x,1.0-vUv.x);float ey=min(ny,1.0-ny);
         base=mix(base,ink,(1.0-smoothstep(0.0,.012,min(ex,ey*.5)))*.52);
         float plinth=1.0-smoothstep(0.0,.018,vUv.y);
         base=mix(base,ink,plinth*.18);
       }
     }else if(flags<1.5){ base=mix(vec3(.60,.70,.55),vC*2.0,.3); }
     else if(flags<2.5){ base=vec3(.72,.68,.60); }
     else if(flags<3.5){ base=mix(cream,uAccent,.78); }
     else { base=mix(cream,vC*2.2+.15,.55); }
     float tone=n.y>.5?1.0:(abs(n.x)>.5?.93:.865);
     if(n.y<-.5)tone=.72;
     vec3 col=base*tone;
     col=mix(col,uFog,clamp((vDist-160.0)*.0014,0.0,.42));
     if(uReveal<250.0){float edge=1.0-smoothstep(0.0,1.2,abs(vW.y-uReveal));col+=uAccent*edge*.32;}
     gl_FragColor=vec4(col,1.0);
   }`);

  programs.shadow=program(`
    attribute vec3 aPos;attribute vec2 aUV;attribute float aAlpha;uniform mat4 uViewProj;varying vec2 vUv;varying float vA;
    void main(){vUv=aUV;vA=aAlpha;gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec2 vUv;varying float vA;
   void main(){
     float sx=1.0-smoothstep(.34,.5,abs(vUv.x-.5));
     float sy=1.0-smoothstep(.34,.5,abs(vUv.y-.5));
     gl_FragColor=vec4(.19,.175,.145,vA*sx*sy*.92);
   }`);

  programs.ring=program(`
    attribute vec3 aPos;attribute vec2 aUV;uniform mat4 uViewProj;varying vec2 vUv;
    void main(){vUv=aUV;gl_Position=uViewProj*vec4(aPos,1.0);}`,
  `precision highp float;
   varying vec2 vUv;uniform float uChapter,uTime;uniform vec3 uAccent;
   void main(){
     float seg=floor(vUv.x*8.0),local=fract(vUv.x*8.0);
     float arc=step(.055,local)*step(local,.945);
     float lit=1.0-step(.5,abs(seg-(uChapter-1.0)));
     float radial=smoothstep(0.0,.35,vUv.y)*(1.0-smoothstep(.72,1.0,vUv.y));
     vec3 col=mix(uAccent*.10,uAccent*1.4,lit)+vec3(.5,.9,.82)*lit*.12;
     float shimmer=.85+.15*sin(uTime*1.4+seg*1.7);
     gl_FragColor=vec4(col*arc*radial*shimmer,arc*radial*mix(.22,.85,lit));
   }`);

  programs.beacon=program(`
    attribute vec3 aPos;attribute float aIndex;attribute vec3 aColor;
    uniform mat4 uViewProj;uniform float uMetrics[6];varying float vY;varying vec3 vC;
    void main(){
      float m=uMetrics[0];
      if(aIndex>.5)m=uMetrics[1];if(aIndex>1.5)m=uMetrics[2];if(aIndex>2.5)m=uMetrics[3];if(aIndex>3.5)m=uMetrics[4];if(aIndex>4.5)m=uMetrics[5];
      float h=4.5+m*.54;
      vY=aPos.y;vC=aColor;
      gl_Position=uViewProj*vec4(aPos.x,aPos.y*h,aPos.z,1.0);
    }`,
  `precision highp float;
   varying float vY;varying vec3 vC;uniform float uTime;
   void main(){
     float a=(.10+.68*pow(vY,2.2))*(.72+.28*sin(vY*42.0-uTime*2.0));
     float cap=smoothstep(.94,1.0,vY);
     vec3 col=vC*(.55+1.8*cap)+vec3(1.0)*cap*.35;
     gl_FragColor=vec4(col*a,a);
   }`);

  programs.beam=program(`
    attribute vec3 aAnchor;attribute float aSide;attribute float aT;attribute vec2 aSize;
    uniform mat4 uViewProj;uniform vec3 uRight;varying float vT;varying float vSide;
    void main(){
      vec3 p=aAnchor+uRight*aSide*aSize.x*(.20+.80*aT)+vec3(0.0,aSize.y*aT,0.0);
      vT=aT;vSide=aSide;
      gl_Position=uViewProj*vec4(p,1.0);
    }`,
  `precision highp float;
   varying float vT;varying float vSide;
   uniform float uTime,uStrength;uniform vec3 uColor;
   void main(){
     float edge=1.0-abs(vSide);
     float a=pow(1.0-vT,1.6)*smoothstep(0.0,.04,vT)*edge*.52*uStrength;
     a*=.72+.28*sin(vT*26.0-uTime*2.4);
     gl_FragColor=vec4(uColor,a);
   }`);

  programs.points=program(`
    attribute vec3 aStart;attribute vec3 aDir;attribute float aPhase;attribute float aSpeed;attribute vec3 aColor;
    uniform mat4 uViewProj;uniform float uTime,uDpr;varying vec3 vC;varying float vA;
    void main(){
      float t=fract(aPhase+uTime*aSpeed);
      vec3 p=aStart+aDir*(t*180.0-90.0);
      vec4 vp=uViewProj*vec4(p,1.0);
      gl_Position=vp;
      gl_PointSize=clamp(250.0/max(1.0,-vp.z)*uDpr,1.0,7.0);
      vC=aColor;vA=.45+.55*t;
    }`,
  `precision highp float;
   varying vec3 vC;varying float vA;
   void main(){
     float d=length(gl_PointCoord-.5);
     float a=(1.0-smoothstep(.02,.5,d))*vA*.85;
     gl_FragColor=vec4(vC*a,a);
   }`);

  programs.dust=program(`
    attribute vec3 aPos;attribute float aSeed;attribute vec3 aColor;
    uniform mat4 uViewProj;uniform float uTime,uDpr;varying vec3 vC;varying float vA;
    void main(){
      vec3 p=aPos+vec3(sin(uTime*.11+aSeed*6.28)*2.4,sin(uTime*.17+aSeed*12.0)*1.5,cos(uTime*.09+aSeed*9.0)*2.2);
      vec4 vp=uViewProj*vec4(p,1.0);gl_Position=vp;
      gl_PointSize=clamp((80.0+aSeed*240.0)/max(1.0,-vp.z)*uDpr,1.0,5.0);
      vC=aColor;vA=.10+aSeed*.32;
    }`,
  `precision highp float;
   varying vec3 vC;varying float vA;
   void main(){
     float d=length(gl_PointCoord-.5);
     float a=(1.0-smoothstep(.0,.5,d))*vA;
     gl_FragColor=vec4(vC*a,a);
   }`);

  programs.rain=program(`
    attribute vec3 aPos;attribute float aSeed;attribute float aTail;
    uniform mat4 uViewProj;uniform float uTime,uRain;varying float vA;
    void main(){
      float y=mod(aPos.y-uTime*(20.0+aSeed*26.0),70.0);
      vec3 p=vec3(aPos.x+(70.0-y)*.16,y-aTail*(1.3+aSeed*1.4),aPos.z);
      gl_Position=uViewProj*vec4(p,1.0);
      vA=uRain*smoothstep(0.0,8.0,y)*(1.0-smoothstep(58.0,70.0,y));
    }`,
  `precision highp float;
   varying float vA;uniform vec3 uAccent;
   void main(){gl_FragColor=vec4(uAccent*.55,vA*.30);}`);

  programs.orbit=program(`
    attribute float aAngle;attribute float aY;attribute float aRadius;attribute float aRing;
    uniform mat4 uViewProj;uniform float uTime;varying float vA;varying float vRing;
    void main(){
      float spin=uTime*(aRing<.5?.045:-.03);
      float ang=aAngle*6.28318+spin;
      vec3 p=vec3(cos(ang)*aRadius,aY+sin(ang*3.0+aRing*2.0)*.7,sin(ang)*aRadius);
      vA=aAngle;vRing=aRing;
      gl_Position=uViewProj*vec4(p,1.0);
    }`,
  `precision highp float;
   varying float vA;varying float vRing;uniform vec3 uAccent,uAccent2;uniform float uTime;
   void main(){
     float dash=step(.52,fract(vA*90.0+vRing*13.0));
     float a=dash*(.20+.08*sin(uTime*.8+vA*20.0))*(1.0-vRing*.25);
     gl_FragColor=vec4(mix(uAccent,uAccent2,.4),a);
   }`);

  programs.glow=program(`
    attribute vec2 aUv;uniform mat4 uViewProj;uniform vec3 uCenter;uniform vec2 uSize;
    varying vec2 vUv;
    void main(){vUv=aUv;vec3 p=uCenter+vec3((aUv.x-.5)*uSize.x,0.0,(aUv.y-.5)*uSize.y);gl_Position=uViewProj*vec4(p,1.0);}`,
  `precision highp float;
   varying vec2 vUv;uniform vec3 uAccent;
   void main(){float d=length(vUv-.5)*2.0;float a=pow(max(0.0,1.0-d),2.2)*.72;gl_FragColor=vec4(uAccent*a,a);}`);

  programs.bright=program(`
    attribute vec2 aUv;varying vec2 vUv;void main(){vUv=aUv;gl_Position=vec4(aUv*2.0-1.0,0.0,1.0);}`,
  `precision highp float;
   varying vec2 vUv;uniform sampler2D uTex;
   void main(){vec3 c=texture2D(uTex,vUv).rgb;float l=max(max(c.r,c.g),c.b);c*=smoothstep(.68,1.0,l);gl_FragColor=vec4(c,1.0);}`);

  programs.blur=program(`
    attribute vec2 aUv;varying vec2 vUv;void main(){vUv=aUv;gl_Position=vec4(aUv*2.0-1.0,0.0,1.0);}`,
  `precision highp float;
   varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uDir;
   void main(){
     vec3 c=texture2D(uTex,vUv).rgb*.227027;
     c+=texture2D(uTex,vUv+uDir*1.3846).rgb*.316216;
     c+=texture2D(uTex,vUv-uDir*1.3846).rgb*.316216;
     c+=texture2D(uTex,vUv+uDir*3.2308).rgb*.070270;
     c+=texture2D(uTex,vUv-uDir*3.2308).rgb*.070270;
     gl_FragColor=vec4(c,1.0);
   }`);

  programs.composite=program(`
    attribute vec2 aUv;varying vec2 vUv;void main(){vUv=aUv;gl_Position=vec4(aUv*2.0-1.0,0.0,1.0);}`,
  `precision highp float;
   varying vec2 vUv;uniform sampler2D uScene,uBloom;uniform vec2 uRes;uniform float uTime,uFlash,uRain;
   float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
   void main(){
     vec2 uv=vUv;
     vec3 sharp=texture2D(uScene,uv).rgb;
     float blur=smoothstep(.26,.86,abs(uv.y-.5))*smoothstep(.0,.35,length(uv-.5));
     vec2 off=vec2(1.0/uRes.x,1.0/uRes.y)*2.2*blur;
     vec3 soft=texture2D(uScene,uv+off).rgb+texture2D(uScene,uv-off).rgb+texture2D(uScene,uv+vec2(off.x,-off.y)).rgb+texture2D(uScene,uv+vec2(-off.x,off.y)).rgb;
     soft*=.25;
     vec3 col=mix(sharp,soft,.20+blur*.48);
     vec3 bloom=texture2D(uBloom,uv).rgb;
     col+=bloom*.12;
     col=pow(clamp(col,0.0,1.0),vec3(.985,1.0,1.015));
     float vig=1.0-smoothstep(.28,1.34,length((uv-.5)*vec2(1.04,1.0)));
     col*=.93+.07*vig;
     col+=vec3(1.0,.97,.90)*uFlash*.06;
     float grain=hash21(uv*uRes+fract(uTime)*91.7);
     col+=(grain-.5)*.005;
     gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
   }`);

  uni.sky=programs.sky.u;uni.plain=programs.plain.u;uni.ground=programs.ground.u;uni.river=programs.river.u;uni.skirt=programs.skirt.u;
  uni.building=programs.building.u;uni.shadow=programs.shadow.u;uni.ring=programs.ring.u;uni.beacon=programs.beacon.u;uni.beam=programs.beam.u;
  uni.points=programs.points.u;uni.dust=programs.dust.u;uni.rain=programs.rain.u;uni.orbit=programs.orbit.u;uni.glow=programs.glow.u;
  uni.bright=programs.bright.u;uni.blur=programs.blur.u;uni.composite=programs.composite.u;
}

/* ---------- geometry ---------- */
function pushFace(geo,verts,normal,uvs,color,win,meta){
  const [p0,p1,p2,p3]=verts;
  const tris=[[p0,p1,p2],[p0,p2,p3]];
  const uvsTris=[[uvs[0],uvs[1],uvs[2]],[uvs[0],uvs[2],uvs[3]]];
  for(let t=0;t<2;t++){
    for(let i=0;i<3;i++){
      const p=tris[t][i],uv=uvsTris[t][i];
      geo.pos.push(p[0],p[1],p[2]);
      geo.norm.push(normal[0],normal[1],normal[2]);
      geo.col.push(color[0],color[1],color[2]);
      geo.win.push(win[0],win[1],win[2]);
      geo.uv.push(uv[0],uv[1]);
      geo.meta.push(meta[0],meta[1],meta[2],meta[3]);
    }
  }
}
function box(geo,x,z,w,d,h,y,color,win,seed,flags){
  y+=((Math.abs(seed)*.618)%1)*.014;
  const hw=w/2,hd=d/2,y0=y,y1=y+h,floors=Math.max(1,Math.round(h/3.0));
  const meta=(f)=>[seed,f,floors,flags||0];
  // top
  pushFace(geo,
    [[x-hw,y1,z-hd],[x-hw,y1,z+hd],[x+hw,y1,z+hd],[x+hw,y1,z-hd]],
    [0,1,0],[[0,0],[0,1],[1,1],[1,0]],color,win,meta(1));
  // +x
  pushFace(geo,
    [[x+hw,y0,z+hd],[x+hw,y0,z-hd],[x+hw,y1,z-hd],[x+hw,y1,z+hd]],
    [1,0,0],[[0,0],[1,0],[1,floors],[0,floors]],color,win,meta(0));
  // -x
  pushFace(geo,
    [[x-hw,y0,z-hd],[x-hw,y0,z+hd],[x-hw,y1,z+hd],[x-hw,y1,z-hd]],
    [-1,0,0],[[0,0],[1,0],[1,floors],[0,floors]],color,win,meta(0));
  // +z
  pushFace(geo,
    [[x-hw,y0,z+hd],[x+hw,y0,z+hd],[x+hw,y1,z+hd],[x-hw,y1,z+hd]],
    [0,0,1],[[0,0],[1,0],[1,floors],[0,floors]],color,win,meta(0));
  // -z
  pushFace(geo,
    [[x+hw,y0,z-hd],[x-hw,y0,z-hd],[x-hw,y1,z-hd],[x+hw,y1,z-hd]],
    [0,0,-1],[[0,0],[1,0],[1,floors],[0,floors]],color,win,meta(0));
}
function addBuilding(geo,x,z,w,d,h,district,seed,opts){
  opts=opts||{};
  const tint=DISTRICT_TINT[district]||DISTRICT_TINT.finance;
  const jitter=.82+((seed*37)%100)/100*.36;
  const base=[tint[0]*jitter,tint[1]*jitter,tint[2]*jitter];
  const win=DISTRICT_WIN[district]||DISTRICT_WIN.finance;
  box(geo,x,z,w,d,h,0,base,win,seed,0);
  if(opts.setback&&h>18){
    const topW=w*(opts.topScale||.62),topD=d*(opts.topScale||.62),topH=h*(opts.topH||.22);
    box(geo,x,z,topW,topD,topH,h,base,win,seed+2.1,0);
  }
  if(opts.crown){
    box(geo,x,z,w*.35,d*.35,4.5,h+(opts.setback?h*(opts.topH||.22):0),base.map(v=>v*1.2),win,seed+3.3,3);
  }
  if(geo.shadows)geo.shadows.push({x,z,w,d,h});
}

function addCivic(geo,x,z){
  const base=[.052,.074,.072],stone=[.075,.09,.085],win=DISTRICT_WIN.gov;
  box(geo,x,z,60,44,2,0,base,win,401,0);
  box(geo,x,z,50,36,2,2,base,win,402,0);
  box(geo,x,z,40,28,2,4,base,win,403,0);
  box(geo,x,z,34,18,9,6,stone,win,404,0);
  for(let k=-4;k<=4;k++){
    box(geo,x+k*3.6,z+9.5,1.3,1.3,19,8,stone,win,410+k,4);
    box(geo,x+k*3.6,z-9.5,1.3,1.3,19,8,stone,win,420+k,4);
  }
  box(geo,x,z,38,25,2.4,27,stone,win,430,0);
  box(geo,x,z,12,12,22,6,base,win,431,0);
  box(geo,x,z,7,7,5,28,base,win,432,3);
  for(let k=-2;k<=2;k++)box(geo,x+k*2.2,z+5.1,.22,.22,14,12,[.9,.68,.32],[1,.85,.55],470+k,3);
  box(geo,x-24,z-2,9,16,13,6,base,win,433,0);
  box(geo,x+24,z-2,9,16,13,6,base,win,434,0);
  box(geo,x,z+20,26,2,.8,7,[.9,.65,.3],[1,.8,.5],435,3);
  box(geo,x,z-20,26,2,.8,7,[.9,.65,.3],[1,.8,.5],436,3);
  for(let k=-4;k<=4;k++){
    box(geo,x+k*4.2,z+15.2,.28,.28,18,9,[.9,.68,.32],[1,.85,.55],440+k,3);
    box(geo,x+k*4.2,z-15.2,.28,.28,18,9,[.9,.68,.32],[1,.85,.55],450+k,3);
  }
  box(geo,x,z,46,13,.35,30.2,[.95,.72,.36],[1,.88,.6],460,3);
}
function addTreasury(geo,x,z){
  const base=[.065,.052,.032],gold=[.24,.15,.05],win=[1.0,.80,.44];
  for(let k=0;k<4;k++)box(geo,x,z,64-k*8,54-k*8,2.2,2.2*k,base,win,501+k,0);
  box(geo,x,z,14,14,58,8,base,win,520,0);
  box(geo,x,z,8,8,8,66,base,win,521,3);
  for(let k=0;k<7;k++)box(geo,x,z,30-k*1.8,7,.9,14+k*7,gold,[1,.8,.4],530+k,3);
  for(let k=-3;k<=3;k++)box(geo,x+k*7,z+2,1.1,1.1,28,8,gold,[1,.8,.4],540+k,3);
  for(let k=0;k<6;k++)box(geo,x-24+k*8,z-20,5,5,.2,8.6,gold,[1,.8,.4],550+k,3);
}
function addCrane(geo,x,z,h,jib,idx){
  const steel=[.035,.045,.05],red=[.65,.10,.05];
  box(geo,x,z,2.2,2.2,h,0,steel,[.3,.5,.5],600+idx,4);
  box(geo,x+jib/2-2,z,jib,1.6,1.6,h-2,steel,[.3,.5,.5],610+idx,4);
  box(geo,x-jib*.28,z,jib*.45,1.5,1.5,h-2,steel,[.3,.5,.5],620+idx,4);
  box(geo,x,z,3,3,2,h,steel,[.3,.5,.5],630+idx,4);
  box(geo,x+jib-3,z,1.2,1.2,1.2,h+1,red,[1,.3,.15],640+idx,3);
  box(geo,x,z,1.2,1.2,3,h+2,red,[1,.3,.15],650+idx,3);
  for(let k=1;k<4;k++)box(geo,x+jib*k/4,z,0.18,0.18,h*.55,h*.45,steel,[.1,.2,.2],660+idx*4+k,4);
}
function addDebt(geo,x,z){
  const base=[.06,.048,.045],win=DISTRICT_WIN.industry,steel=[.045,.04,.04];
  box(geo,x-18,z,14,14,24,0,base,win,701,0);
  box(geo,x-13,z+1,10,10,20,24,base,win,702,0);
  box(geo,x-17,z,6,6,16,44,base,win,703,0);
  box(geo,x+6,z-8,16,16,30,0,base,win,704,0);
  box(geo,x+11,z-5,11,11,22,30,base,win,705,0);
  box(geo,x+6,z+12,12,12,14,0,base,win,706,0);
  addCrane(geo,x+26,z-18,58,36,710);
  addCrane(geo,x-30,z+16,46,30,711);
  addCrane(geo,x+18,z+20,40,26,712);
  box(geo,x+2,z-30,78,7,2.2,15,steel,[.3,.5,.5],720,4);
  box(geo,x-24,z-30,6,6,30,0,steel,[.3,.5,.5],721,4);
  box(geo,x+34,z-30,6,6,30,0,steel,[.3,.5,.5],722,4);
  for(let k=0;k<5;k++)box(geo,x-20+k*10,z+26,1.2,.5,.22,.3,base,win,730+k,4);
}
function addIndustry(geo,x,z){
  const base=[.055,.05,.042],steel=[.04,.04,.042],fire=[.9,.32,.08],win=DISTRICT_WIN.industry;
  for(let k=0;k<3;k++){
    const ox=x+(k-1)*20;
    box(geo,ox,z,17,26,10,0,base,win,801+k,0);
    for(let j=0;j<4;j++)box(geo,ox-6+j*4,z-8,3.4,8,2.2,10,base,win,810+k*4+j,0);
  }
  for(let k=0;k<4;k++)box(geo,x-24+k*16,z-20,2.8,2.8,38+k%2*8,0,steel,win,830+k,0);
  box(geo,x+10,z+10,8,8,7,0,fire,[1,.5,.15],840,3);
  for(let k=0;k<3;k++)box(geo,x-16+k*12,z+18,1.1,1.1,22,0,steel,win,850+k,4);
  box(geo,x,z+24,46,1.2,1.2,20,steel,win,860,4);
}
function addHousing(geo,x,z){
  const base=[.07,.052,.042],win=DISTRICT_WIN.home,steel=[.045,.05,.05];
  const hs=[38,48,58,44,34];
  for(let k=0;k<5;k++){
    const ox=x+(k-2)*12;
    box(geo,ox,z,9,9,hs[k],0,base,win,901+k,0);
    box(geo,ox,z,5,5,4,hs[k],base,win,910+k,3);
  }
  box(geo,x,z,44,3.2,3.4,31,steel,win,920,4);
  box(geo,x,z+16,84,1.4,1.4,17,steel,[.3,.5,.5],921,4);
  for(let k=0;k<5;k++)box(geo,x-36+k*18,z+16,1.6,1.6,17,0,steel,win,930+k,4);
  for(let k=0;k<8;k++)box(geo,x-28+k*8,z-9,2.5,2.5,.25,hs[k%5]*.4,base,win,940+k,4);
}
function addRisk(geo,x,z){
  const base=[.055,.045,.05],win=DISTRICT_WIN.industry,red=[.9,.16,.06],steel=[.045,.04,.04];
  box(geo,x-20,z,14,14,18,0,base,win,1001,0);
  box(geo,x-15,z+2,11,11,14,18,base,win,1002,0);
  box(geo,x-19,z+4,7,7,10,32,base,win,1003,0);
  box(geo,x+8,z-6,15,15,28,0,base,win,1004,0);
  box(geo,x+14,z-4,10,10,18,28,base,win,1005,0);
  box(geo,x+18,z-1,7,7,10,46,base,win,1006,0);
  for(let k=0;k<6;k++)box(geo,x-30+k*12,z+22,6,4,.8,0,base,win,1010+k,4);
  box(geo,x-6,z-22,1.5,1.5,3.2,0,red,[1,.3,.15],1020,3);
  box(geo,x+22,z-18,1.5,1.5,3.2,0,red,[1,.3,.15],1021,3);
  box(geo,x-30,z-4,16,2,2,8,steel,[.3,.5,.5],1022,4);
}
function addPort(geo,x,z){
  const win=DISTRICT_WIN.finance;
  const cols=[[.10,.20,.22],[.22,.13,.06],[.12,.16,.10],[.18,.10,.08]];
  for(let k=0;k<24;k++){
    const bx=x-26+(k%6)*9,bz=z-16+Math.floor(k/6)*9;
    const hi=2+Math.floor((k*7)%3);
    for(let n=0;n<hi;n++)box(geo,bx,bz,6,3,2.4,.5+n*2.5,cols[k%4],win,1100+k*3+n,4);
  }
  addCrane(geo,x+30,z-12,64,42,1130);
  addCrane(geo,x+34,z+2,58,38,1131);
  addCrane(geo,x+28,z+16,54,34,1132);
  box(geo,x+12,z+34,56,14,4,.4,[.05,.08,.09],win,1140,4);
  box(geo,x+30,z+34,8,8,12,4.4,[.06,.07,.07],win,1141,0);
  for(let k=0;k<10;k++)box(geo,x-8+k*5,z+34,3.6,9,2.2,4.4,[.16,.10,.06],win,1150+k,4);
}
function addReform(geo){
  const base=[.05,.065,.05],win=DISTRICT_WIN.gov,gold=[.16,.14,.06];
  for(let k=0;k<12;k++){
    const a=k/12*TAU;
    box(geo,Math.cos(a)*34,Math.sin(a)*34,1.2,1.2,9,0,base,win,1200+k,3);
  }
  box(geo,0,0,2.2,2.2,30,58,base,win,1220,3);
  box(geo,0,0,5,5,1.4,88,gold,[1,.85,.5],1221,3);
}

function buildCity(){
  const geo={pos:[],norm:[],col:[],win:[],uv:[],meta:[],shadows:[]};
  const rand=rng(9182);
  const landmarks=[
    {x:-42,z:-42,r:24},{x:44,z:-30,r:20},{x:10,z:48,r:17},{x:0,z:-2,r:15},
    ...SITES.map((v,i)=>({x:v.x,z:v.z,r:i===7?34:i===6?46:i===3?42:40}))
  ];
  const heights={gov:()=>7+rand()*15,finance:()=>13+rand()*30,industry:()=>5+rand()*11,home:()=>10+rand()*19};
  const nearLandmark=(x,z)=>landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<l.r+8);
  for(let i=-6;i<=5;i++)for(let j=-6;j<=5;j++){
    const cx=i*28+14,cz=j*28+14,r=Math.hypot(cx,cz);
    if(r>174)continue;
    if(Math.abs(cx-riverX(cz))<9)continue;
    if(r<27)continue;
    if(nearLandmark(cx,cz))continue;
    const district=cx>18&&cz<-4?'industry':cz>14?'home':cx<-12&&cz<-8?'gov':'finance';
    const lots=[[-5.6,-5.6],[5.6,-5.6],[-5.6,5.6],[5.6,5.6]];
    const count=3+Math.floor(rand()*2);
    for(let k=0;k<count;k++){
      const lot=lots[k%4];
      const x=cx+lot[0]+(rand()-.5)*2.2,z=cz+lot[1]+(rand()-.5)*2.2;
      if(Math.hypot(x,z)>174)continue;
      if(Math.abs(x-riverX(z))<6.2)continue;
      const w=4.2+rand()*3.6,d=4.2+rand()*3.6;
      let h=heights[district]();
      if(r>96)h*=.56;
      const seed=rand()*1000;
      addBuilding(geo,x,z,w,d,h,district,seed,{setback:h>22,topScale:.58+rand()*.16,topH:.18+rand()*.16,crown:district==='finance'&&h>32&&rand()>.55});
    }
  }
  // landmark complexes
  addBuilding(geo,-42,-42,25,16,9,'gov',11.2,{setback:false});
  addBuilding(geo,-42,-42,10,10,29,'gov',12.5,{setback:true,topScale:.66,topH:.12,crown:true});
  addBuilding(geo,-54,-38,7,9,18,'gov',14.1,{setback:true});
  addBuilding(geo,-30,-48,7,9,20,'gov',15.3,{setback:true});
  addBuilding(geo,44,-30,19,12,8,'industry',33.4,{setback:false});
  addBuilding(geo,44,-30,2.6,2.6,33,'industry',35.1,{setback:false});
  addBuilding(geo,52,-34,2.4,2.4,29,'industry',36.2,{setback:false});
  addBuilding(geo,36,-26,8,8,13,'industry',37.6,{setback:true});
  addBuilding(geo,10,48,13,13,44,'home',51.2,{setback:true,topScale:.60,topH:.16,crown:true});
  addBuilding(geo,21,55,7,8,22,'home',52.8,{setback:true});
  addBuilding(geo,0,58,7,7,18,'home',53.9,{setback:false});
  addBuilding(geo,0,-2,11,11,54,'finance',71.4,{setback:true,topScale:.58,topH:.20,crown:true});
  addBuilding(geo,-13,4,7,7,31,'finance',72.7,{setback:true});
  addBuilding(geo,14,4,7,7,35,'finance',73.9,{setback:true});
  addBuilding(geo,-4,14,6,6,26,'finance',75.2,{setback:true});
  // eight chapter set pieces on the outer ring
  addCivic(geo,-118,-108);
  addTreasury(geo,-128,64);
  addDebt(geo,118,-96);
  addIndustry(geo,122,82);
  addHousing(geo,2,142);
  addRisk(geo,-14,-150);
  addPort(geo,148,2);
  addReform(geo);
  // pavilions around central plaza
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2+.78;
    addBuilding(geo,Math.cos(a)*20,Math.sin(a)*20,4,4,5,'gov',90+k,{setback:false});
  }
  // bridges across the canal
  for(const z of [-56,-28,0,28,56]){
    const rx=riverX(z);
    box(geo,rx,z,24,5.4,.9,0,[.026,.036,.036],[0,0,0],z+100,2);
  }
  // outer district ring: low-rise fabric that makes the disc feel inhabited
  for(let k=0;k<74;k++){
    const a=k/74*TAU+(rand()-.5)*.045,rad=81+rand()*8;
    const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    if(Math.abs(x-riverX(z))<6.5)continue;
    if(landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<l.r))continue;
    const district=x>18&&z<-4?'industry':z>14?'home':x<-12&&z<-8?'gov':'finance';
    const h=district==='home'?7+rand()*13:district==='industry'?4+rand()*8:district==='gov'?5+rand()*10:8+rand()*16;
    addBuilding(geo,x,z,3.8+rand()*2.6,3.8+rand()*2.6,h,district,rand()*1000,{setback:h>17&&rand()>.5,topScale:.6,topH:.2});
  }
  // trees
  for(let k=0;k<150;k++){
    const a=rand()*TAU,rad=24+rand()*146,x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    if(Math.abs(x-riverX(z))<6)continue;
    if(Math.abs(((x+14)%28+28)%28-14)<3.4)continue;
    if(Math.abs(((z+14)%28+28)%28-14)<3.4)continue;
    if(landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<l.r))continue;
    const h=1.6+rand()*2.8;
    box(geo,x,z,1.0+rand()*.8,1.0+rand()*.8,h,.05,[.025,.046,.025],[.1,.3,.15],rand()*100,1);
  }
  // distant ring skyline, outside the disc? small dark towers on the rim
  for(let k=0;k<44;k++){
    const a=k/44*TAU+.04,rad=170+rand()*4;
    const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    if(Math.abs(x-riverX(z))<6)continue;
    const h=3+rand()*11;
    box(geo,x,z,1.4+rand()*1.2,1.4+rand()*1.2,h,.02,[.018,.026,.025],[.25,.4,.35],rand()*100,1);
  }
  // valley city: a second ring of lit towers on the plain below the plateau
  for(let k=0;k<190;k++){
    const a=rand()*TAU,rad=214+rand()*82;
    const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    const h=(k%13===0?46:7)+rand()*(k%13===0?32:26);
    const warm=rand()<.6;
    const win=warm?DISTRICT_WIN.home:DISTRICT_WIN.finance;
    box(geo,x,z,3.6+rand()*6,3.6+rand()*6,h,-14,[.020,.030,.030],win,rand()*5000,0);
  }
  // soft cast shadows on the model base
  geo.shadows.push({x:-118,z:-108,w:64,d:48,h:30},{x:-128,z:64,w:60,d:44,h:26},{x:118,z:-96,w:70,d:50,h:30},{x:122,z:82,w:60,d:50,h:24},{x:2,z:142,w:60,d:32,h:34},{x:-14,z:-150,w:58,d:46,h:26},{x:148,z:2,w:82,d:62,h:20},{x:0,z:0,w:46,d:46,h:22});
  const sh=[];
  for(const q of geo.shadows){
    const ox=-q.h*.22,oz=-q.h*.11,w=q.w+q.h*.18+3,d=q.d+q.h*.10+3,x=q.x+ox,z=q.z+oz,y=.026;
    const alpha=Math.min(.48,.24+q.h*.004);
    const P=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],U=[[0,0],[1,0],[1,1],[0,1]];
    for(const tri of [[0,1,2],[0,2,3]])for(const k of tri){sh.push(...P[k],...U[k],alpha);}
  }
  bufs.shadows=buffer(sh);
  meshes.shadows={buffer:bufs.shadows,stride:24,count:sh.length/6,prog:programs.shadow};
  // store buffers
  const stride=18;
  const data=new Float32Array(geo.pos.length/3*stride);
  for(let i=0,j=0;i<geo.pos.length/3;i++,j+=stride){
    data[j]=geo.pos[i*3];data[j+1]=geo.pos[i*3+1];data[j+2]=geo.pos[i*3+2];
    data[j+3]=geo.norm[i*3];data[j+4]=geo.norm[i*3+1];data[j+5]=geo.norm[i*3+2];
    data[j+6]=geo.col[i*3];data[j+7]=geo.col[i*3+1];data[j+8]=geo.col[i*3+2];
    data[j+9]=geo.win[i*3];data[j+10]=geo.win[i*3+1];data[j+11]=geo.win[i*3+2];
    data[j+12]=geo.uv[i*2];data[j+13]=geo.uv[i*2+1];
    data[j+14]=geo.meta[i*4];data[j+15]=geo.meta[i*4+1];data[j+16]=geo.meta[i*4+2];data[j+17]=geo.meta[i*4+3];
  }
  bufs.buildings=buffer(data);
  meshes.buildings={buffer:bufs.buildings,stride:18*4,normal:3*4,color:6*4,win:9*4,uv:12*4,meta:14*4,count:data.length/18,prog:programs.building};
}
function buildGround(){
  const data=[],seg=220;
  for(let i=0;i<seg;i++){
    const a0=i/seg*TAU,a1=(i+1)/seg*TAU;
    data.push(0,0,0,Math.cos(a0)*(RADIUS+3),0,Math.sin(a0)*(RADIUS+3),Math.cos(a1)*(RADIUS+3),0,Math.sin(a1)*(RADIUS+3));
  }
  bufs.ground=buffer(data);
  meshes.ground={buffer:bufs.ground,stride:12,count:seg*3,prog:programs.ground};
}
function buildPlain(){
  const data=[],seg=180,R=900;
  for(let i=0;i<seg;i++){
    const a0=i/seg*TAU,a1=(i+1)/seg*TAU;
    data.push(0,-14.5,0,Math.cos(a0)*R,-14.5,Math.sin(a0)*R,Math.cos(a1)*R,-14.5,Math.sin(a1)*R);
  }
  bufs.plain=buffer(data);
  meshes.plain={buffer:bufs.plain,stride:12,count:seg*3,prog:programs.plain};
}
function drawPlain(vp,t){
  resetAttribs();const p=programs.plain;gl.useProgram(p.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,bufs.plain);attrib(p,'aPos',3,12,0);
  gl.uniformMatrix4fv(uni.plain.uViewProj,false,vp);gl.uniform1f(uni.plain.uTime,t);
  gl.uniform3fv(uni.plain.uAccent,palette.a);gl.uniform3fv(uni.plain.uFog,palette.fog);gl.uniform3fv(uni.plain.uWarm,palette.warm);
  gl.drawArrays(gl.TRIANGLES,0,meshes.plain.count);
}
function buildRiver(){
  const pos=[],uv=[],seg=220;
  for(let i=0;i<seg;i++){
    const t0=i/seg,t1=(i+1)/seg;
    const z0=-222+t0*444,z1=-222+t1*444;
    const x0=riverX(z0),x1=riverX(z1);
    const dx=riverX(z0+.5)-riverX(z0-.5),l=Math.hypot(1,dx);
    const nx=1/l,nz=-dx/l,hw=7.2;
    const P=[[x0-nx*hw,.14,z0-nz*hw],[x0+nx*hw,.14,z0+nz*hw],[x1+nx*hw,.14,z1+nz*hw],[x1-nx*hw,.14,z1-nz*hw]];
    const U=[[0,t0*10],[1,t0*10],[1,t1*10],[0,t1*10]];
    for(const tri of [[0,1,2],[0,2,3]])for(const k of tri){pos.push(...P[k]);uv.push(...U[k]);}
  }
  const inter=new Float32Array(pos.length/3*5);
  for(let i=0,j=0,k=0;i<pos.length/3;i++,j+=5,k+=3){inter[j]=pos[k];inter[j+1]=pos[k+1];inter[j+2]=pos[k+2];inter[j+3]=uv[i*2];inter[j+4]=uv[i*2+1];}
  bufs.river=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufs.river);gl.bufferData(gl.ARRAY_BUFFER,inter,gl.STATIC_DRAW);
  meshes.river={buffer:bufs.river,stride:20,count:inter.length/5,pos:0,uv:12,prog:programs.river};
}
function buildWater(){
  const pos=[],uv=[],pools=[
    {x:148,z:2,w:82,d:64},{x:-14,z:-150,w:62,d:44},{x:118,z:-96,w:34,d:26}
  ];
  for(const q of pools){
    const x0=q.x-q.w/2,x1=q.x+q.w/2,z0=q.z-q.d/2,z1=q.z+q.d/2,y=.32;
    const P=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],U=[[0,0],[1,0],[1,1],[0,1]];
    for(const tri of [[0,1,2],[0,2,3]])for(const k of tri){pos.push(...P[k]);uv.push(...U[k]);}
  }
  const inter=new Float32Array(pos.length/3*5);
  for(let i=0,j=0,k=0;i<pos.length/3;i++,j+=5,k+=3){inter[j]=pos[k];inter[j+1]=pos[k+1];inter[j+2]=pos[k+2];inter[j+3]=uv[i*2];inter[j+4]=uv[i*2+1];}
  bufs.water=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufs.water);gl.bufferData(gl.ARRAY_BUFFER,inter,gl.STATIC_DRAW);
  meshes.water={buffer:bufs.water,stride:20,count:inter.length/5,prog:programs.river};
}
function drawWater(vp,t){
  resetAttribs();const p=programs.river;gl.useProgram(p.p);const m=meshes.water;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,20,0);attrib(p,'aUV',2,20,12);
  gl.uniformMatrix4fv(uni.river.uViewProj,false,vp);gl.uniform1f(uni.river.uTime,t);
  gl.uniform3fv(uni.river.uAccent,palette.a);gl.uniform3fv(uni.river.uAccent2,palette.a2);gl.uniform3fv(uni.river.uFog,palette.fog);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
}
function buildSkirt(){
  const pos=[],norm=[],uv=[],seg=160;
  for(let i=0;i<seg;i++){
    const a0=i/seg*TAU,a1=(i+1)/seg*TAU;
    const x0=Math.cos(a0)*RADIUS,z0=Math.sin(a0)*RADIUS,x1=Math.cos(a1)*RADIUS,z1=Math.sin(a1)*RADIUS;
    const n0=[Math.cos(a0),0,Math.sin(a0)],n1=[Math.cos(a1),0,Math.sin(a1)];
    const P=[[x0,0,z0],[x0,-14,z0],[x1,-14,z1],[x1,0,z1]];
    const N=[n0,n0,n1,n1],U=[[i/seg,0],[i/seg,1],[(i+1)/seg,1],[(i+1)/seg,0]];
    for(const tri of [[0,1,2],[0,2,3]])for(const k of tri){pos.push(...P[k]);norm.push(...N[k]);uv.push(...U[k]);}
  }
  const inter=new Float32Array(pos.length/3*8);
  for(let i=0,j=0;i<pos.length/3;i++,j+=8){
    inter[j]=pos[i*3];inter[j+1]=pos[i*3+1];inter[j+2]=pos[i*3+2];
    inter[j+3]=norm[i*3];inter[j+4]=norm[i*3+1];inter[j+5]=norm[i*3+2];
    inter[j+6]=uv[i*2];inter[j+7]=uv[i*2+1];
  }
  bufs.skirt=buffer(inter);
  meshes.skirt={buffer:bufs.skirt,stride:32,normal:12,uv:24,count:inter.length/8,prog:programs.skirt};
}
function buildRing(){
  const pos=[],uv=[],seg=256;
  for(let i=0;i<seg;i++){
    const a0=i/seg*TAU,a1=(i+1)/seg*TAU;
    const r0=173.8,r1=178.2;
    const P=[[Math.cos(a0)*r0,.12,Math.sin(a0)*r0],[Math.cos(a0)*r1,.12,Math.sin(a0)*r1],[Math.cos(a1)*r1,.12,Math.sin(a1)*r1],[Math.cos(a1)*r0,.12,Math.sin(a1)*r0]];
    const U=[[i/seg,0],[i/seg,1],[(i+1)/seg,1],[(i+1)/seg,0]];
    for(const tri of [[0,1,2],[0,2,3]])for(const k of tri){pos.push(...P[k]);uv.push(...U[k]);}
  }
  const inter=new Float32Array(pos.length/3*5);
  for(let i=0,j=0;i<pos.length/3;i++,j+=5){inter[j]=pos[i*3];inter[j+1]=pos[i*3+1];inter[j+2]=pos[i*3+2];inter[j+3]=uv[i*2];inter[j+4]=uv[i*2+1];}
  bufs.ring=buffer(inter);
  meshes.ring={buffer:bufs.ring,stride:20,uv:12,count:inter.length/5,prog:programs.ring};
}
function buildBeacons(){
  const pos=[],idx=[],col=[];
  const angles=[15,75,135,195,255,315];
  for(let k=0;k<6;k++){
    const a=angles[k]*Math.PI/180,r=166;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,c=METRIC_COLORS[k];
    const hw=.45;
    const P=[[x-hw,0,z-hw],[x-hw,0,z+hw],[x+hw,0,z+hw],[x+hw,0,z-hw],[x-hw,1,z-hw],[x-hw,1,z+hw],[x+hw,1,z+hw],[x+hw,1,z-hw]];
    const faces=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    for(const f of faces)for(const tri of [[0,1,2],[0,2,3]])for(const j of tri){const p=P[f[j]];pos.push(...p);idx.push(k);col.push(...c);}
  }
  const inter=new Float32Array(pos.length/3*7);
  for(let i=0,j=0;i<pos.length/3;i++,j+=7){
    inter[j]=pos[i*3];inter[j+1]=pos[i*3+1];inter[j+2]=pos[i*3+2];
    inter[j+3]=idx[i];inter[j+4]=col[i*3];inter[j+5]=col[i*3+1];inter[j+6]=col[i*3+2];
  }
  bufs.beacons=buffer(inter);
  meshes.beacons={buffer:bufs.beacons,stride:28,index:12,color:16,count:inter.length/7,prog:programs.beacon};
}
function buildBeams(){
  const pos=[],side=[],t=[],size=[];
  const beams=SITES.map((v,i)=>({p:[v.x,i===7?62:(i===0?30:20),v.z],w:i===7?14:i===2||i===6?10:7.5,h:i===7?145:i===2?100:84}));
  beams.forEach(b=>{
    for(const tri of [[0,1,2],[0,2,3]]){
      for(const j of tri){
        const s=j===0||j===3?-1:1;
        const tt=j<2?0:1;
        pos.push(...b.p);side.push(s);t.push(tt);size.push(b.w,b.h);
      }
    }
  });
  const inter=new Float32Array(pos.length/3*7);
  for(let i=0,j=0;i<pos.length/3;i++,j+=7){
    inter[j]=pos[i*3];inter[j+1]=pos[i*3+1];inter[j+2]=pos[i*3+2];
    inter[j+3]=side[i];inter[j+4]=t[i];inter[j+5]=size[i*2];inter[j+6]=size[i*2+1];
  }
  bufs.beams=buffer(inter);
  meshes.beams={buffer:bufs.beams,stride:28,side:12,t:16,size:20,count:inter.length/7,prog:programs.beam};
}
function buildParticles(){
  const rand=rng(5511),N=Math.floor(240*quality.particles);
  const pos=[],dir=[],phase=[],speed=[],col=[];
  for(let k=0;k<N;k++){
    const axis=rand()<.5?0:1,road=(Math.floor(rand()*12)-6)*28;
    if(axis===0){pos.push(road,.55,0);dir.push(1,0,0);}
    else{pos.push(0,.55,road);dir.push(0,0,1);}
    phase.push(rand());speed.push(.045+rand()*.085);
    if(rand()<.55)col.push(1.0,.83,.58);else col.push(1.0,.34,.24);
  }
  const inter=new Float32Array(N*11);
  for(let i=0,j=0;i<N;i++,j+=11){
    inter[j]=pos[i*3];inter[j+1]=pos[i*3+1];inter[j+2]=pos[i*3+2];
    inter[j+3]=dir[i*3];inter[j+4]=dir[i*3+1];inter[j+5]=dir[i*3+2];
    inter[j+6]=phase[i];inter[j+7]=speed[i];
    inter[j+8]=col[i*3];inter[j+9]=col[i*3+1];inter[j+10]=col[i*3+2];
  }
  bufs.points=buffer(inter);
  meshes.points={buffer:bufs.points,stride:44,dir:12,phase:24,speed:28,color:32,count:N,prog:programs.points,mode:gl.POINTS};
}
function buildDust(){
  const rand=rng(7788),N=Math.floor(150*quality.particles);
  const pos=[],seed=[],col=[];
  for(let k=0;k<N;k++){
    const a=rand()*TAU,r=25+rand()*180;
    pos.push(Math.cos(a)*r,4+rand()*55,Math.sin(a)*r);
    seed.push(rand());
    if(rand()<.5)col.push(.55,.95,.85);else col.push(1.0,.72,.36);
  }
  const inter=new Float32Array(N*7);
  for(let i=0,j=0;i<N;i++,j+=7){inter[j]=pos[i*3];inter[j+1]=pos[i*3+1];inter[j+2]=pos[i*3+2];inter[j+3]=seed[i];inter[j+4]=col[i*3];inter[j+5]=col[i*3+1];inter[j+6]=col[i*3+2];}
  bufs.dust=buffer(inter);
  meshes.dust={buffer:bufs.dust,stride:28,seed:12,color:16,count:N,prog:programs.dust,mode:gl.POINTS};
}
function buildRain(){
  const rand=rng(9922),N=Math.floor(620*quality.particles);
  const p2=[],s2=[],t2=[];
  for(let k=0;k<N;k++){
    const a=rand()*TAU,r=rand()*108,x=Math.cos(a)*r,z=Math.sin(a)*r,y=rand()*70,seedVal=rand();
    p2.push(x,y,z);s2.push(seedVal);t2.push(0);
    p2.push(x,y,z);s2.push(seedVal);t2.push(1);
  }
  const inter=new Float32Array(N*2*5);
  for(let i=0,j=0;i<N*2;i++,j+=5){inter[j]=p2[i*3];inter[j+1]=p2[i*3+1];inter[j+2]=p2[i*3+2];inter[j+3]=s2[i];inter[j+4]=t2[i];}
  bufs.rain=buffer(inter);
  meshes.rain={buffer:bufs.rain,stride:20,seed:12,tail:16,count:N*2,prog:programs.rain,mode:gl.LINES};
}
function buildOrbit(){
  const data=[],seg=200;
  for(let ring=0;ring<2;ring++){
    for(let i=0;i<seg;i++){
      const a0=i/seg,a1=(i+1)/seg;
      data.push(a0,ring===0?82:104,ring===0?148:188,ring);
      data.push(a1,ring===0?82:104,ring===0?148:188,ring);
    }
  }
  bufs.orbit=buffer(data);
  meshes.orbit={buffer:bufs.orbit,stride:16,count:data.length/4,prog:programs.orbit,mode:gl.LINES,attrs:[['aAngle',1,0],['aY',1,4],['aRadius',1,8],['aRing',1,12]]};
}
function buildGlow(){
  const data=[0,0,1,0,1,1,0,0,1,1,0,1];
  bufs.glow=buffer(data);
  meshes.glow={buffer:bufs.glow,stride:8,uvOnly:0,count:6,prog:programs.glow};
}
function buildQuad(){
  const data=[0,0,1,0,1,1,0,0,1,1,0,1];
  bufs.quad=buffer(data);
}

/* ---------- init / resize ---------- */
function pickQuality(){
  const mobile=matchMedia('(max-width: 760px)').matches;
  const cores=navigator.hardwareConcurrency||4;
  let dpr=Math.min(window.devicePixelRatio||1,mobile?1.5:1.75);
  if(cores<=4)dpr=Math.min(dpr,1.25);
  return {dpr,bloom:true,bloomScale:mobile?.28:.34,particles:mobile?.55:1};
}
function init(canvasEl){
  if(initialized)return true;
  canvas=canvasEl;if(!canvas)return false;
  reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  quality=pickQuality();if(reduced){quality.dpr=1;quality.bloom=false;quality.particles=.25;}
  try{gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'});}catch(e){gl=null;}
  if(!gl){document.body.classList.add('no-webgl');return false;}
  try{
    MAX_ATTRIBS=gl.getParameter(gl.MAX_VERTEX_ATTRIBS)||8;
    createPrograms();
    buildGround();buildPlain();buildRiver();buildWater();buildSkirt();buildRing();buildBeacons();buildBeams();buildOrbit();buildParticles();buildDust();buildRain();buildGlow();buildQuad();
    buildCity();
    resize();
    bindEvents();
    initialized=true;
    document.body.classList.add('has-webgl');
    if(reduced)renderOnce();
    else start();
    return true;
  }catch(e){
    errorText=String(e&&e.stack||e);console.error('[City3D]',errorText);
    document.body.classList.add('no-webgl');
    return false;
  }
}
function resize(){
  if(!gl)return;
  const rect=canvas.getBoundingClientRect();
  cssW=Math.max(1,rect.width);cssH=Math.max(1,rect.height);
  const dpr=quality.dpr;
  const w=Math.max(2,Math.round(cssW*dpr)),h=Math.max(2,Math.round(cssH*dpr));
  if(w===W&&h===H&&fbos.scene)return;
  W=w;H=h;DPR=dpr;
  canvas.width=W;canvas.height=H;
  makeFBOs();
  if(reduced)renderOnce();
}

/* ---------- camera / interaction ---------- */
function bindEvents(){
  window.addEventListener('resize',()=>{resize();},{passive:true});
  if(window.ResizeObserver){new ResizeObserver(()=>resize()).observe(canvas);}
  window.addEventListener('pointermove',onPointer,{passive:true});
  window.addEventListener('pointerdown',onDown,{passive:true});
  window.addEventListener('pointerup',onUp,{passive:true});
  window.addEventListener('pointercancel',onUp,{passive:true});
  window.addEventListener('wheel',onWheel,{passive:false});
  window.addEventListener('scroll',()=>{cam.scroll=Math.min(2.2,(window.scrollY||0)/Math.max(1,window.innerHeight));},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){running=false;cancelAnimationFrame(frame);}else if(!reduced&&initialized&&!running){running=true;last=performance.now();frame=requestAnimationFrame(tick);}});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ctxLost=true;running=false;cancelAnimationFrame(frame);},{passive:false});
  canvas.addEventListener('webglcontextrestored',()=>{ctxLost=false;initialized=false;init(canvas);},{passive:true});
  initAnchorEls();
}
function onPointer(e){
  cam.px=(e.clientX/window.innerWidth-.5)*2;cam.py=(e.clientY/window.innerHeight-.5)*2;
  if(sandbox&&drag.active){
    cam.dragAz=(e.clientX-drag.x)*.006;
    cam.dragEl=-(e.clientY-drag.y)*.004;
    if(reduced)renderOnce();
  }
}
const drag={active:false,x:0,y:0};
function onDown(e){
  if(!sandbox||e.button!==0)return;
  if(e.target.closest('button,a,input,select,summary,[role=button]'))return;
  drag.active=true;drag.x=e.clientX;drag.y=e.clientY;cam.dragAz=0;cam.dragEl=0;
  document.body.classList.add('is-dragging-city');
}
function onUp(){if(!drag.active)return;drag.active=false;document.body.classList.remove('is-dragging-city');}
function onWheel(e){
  if(!sandbox)return;
  e.preventDefault();
  cam.zoom=clamp(cam.zoom+(e.deltaY>0?.05:-.05),.72,1.34);
  if(reduced)renderOnce();
}

function updateCamera(dt){
  const shot=sandbox?null:SITES[clamp(state.chapter-1,0,7)];
  const aspect=W/H;
  const mobile=aspect<.9;
  const fit=aspect<.75?1.22:aspect<1.05?1.10:aspect<1.3?1.03:1;
  const auto=reduced?0:Math.sin(time*.055)*.035;
  const tx=sandbox?0:shot.x, tz=sandbox?0:shot.z, ty=sandbox?16:shot.y;
  cam.target[0]=damp(cam.target[0],tx,dt,1.8);
  cam.target[1]=damp(cam.target[1],ty,dt,1.8);
  cam.target[2]=damp(cam.target[2],tz,dt,1.8);
  const azT=(sandbox?2.55:shot.az)+auto+cam.px*.055+cam.dragAz+state.scene*.006;
  const elT=clamp((sandbox?.62:shot.el)+cam.py*.022+cam.dragEl-cam.scroll*.014,.08,.98);
  const distT=((sandbox?560:shot.dist*fit+(mobile?28:0))+cam.scroll*7)*cam.zoom;
  const fovT=sandbox?42:shot.fov+(mobile?5:0);
  cam.az=damp(cam.az,azT,dt,2.0);
  cam.el=damp(cam.el,elT,dt,2.0);
  cam.dist=damp(cam.dist,distT,dt,1.7);
  cam.fov=damp(cam.fov||48,fovT,dt,1.8);
  cam.shift=damp(cam.shift,sandbox?0:(aspect>1.25?.28:aspect>1.05?.10:0),dt,1.6);
  const ce=Math.cos(cam.el),se=Math.sin(cam.el);
  cam.eye=[cam.target[0]+Math.sin(cam.az)*ce*cam.dist,cam.target[1]+se*cam.dist,cam.target[2]+Math.cos(cam.az)*ce*cam.dist];
  cam.targetV=[cam.target[0],cam.target[1],cam.target[2]];
}

function updatePalette(dt){
  const k=1-Math.exp(-dt*2.4);
  for(const key of ['a','a2','warm','fog','skyTop','skyBottom']){
    for(let i=0;i<3;i++)palette[key][i]+=(palTarget[key][i]-palette[key][i])*k;
  }
  rainCur+=((state.shock?1:SITES[clamp(state.chapter-1,0,7)].rain)-rainCur)*Math.min(1,dt*1.5);
  litCur+=((SITES[clamp(state.chapter-1,0,7)].lit+.10*(state.phase>=2?1:0))-litCur)*Math.min(1,dt*1.4);
  moodCur+=((SITES[clamp(state.chapter-1,0,7)].mood)-moodCur)*Math.min(1,dt*1.2);
  pulse=Math.max(0,pulse-dt*.8);
  flash=Math.max(0,flash-dt*1.6);
}

/* ---------- render ---------- */
function renderOnce(){
  if(!gl||ctxLost||!fbos.scene)return;
  updateCamera(1);
  updatePalette(.3);
  drawScene(time);
}
function start(){
  if(running)return;running=true;last=performance.now();
  frame=requestAnimationFrame(tick);
}
function tick(now){
  if(!running)return;
  frame=requestAnimationFrame(tick);
  if(document.hidden||ctxLost)return;
  const raw=Math.max(.001,Math.min(.30,(now-last)/1000));last=now;const dt=Math.min(.05,raw);time+=dt;
  if(revealCur<revealTarget)revealCur=Math.min(revealTarget,revealCur+revealSpeed*raw);
  updateCamera(dt);updatePalette(dt);
  drawScene(time);
}
function drawScene(t){
  if(!fbos.scene)return;
  drawWorld(fbos.scene,t);
  postProcess(t);
  if(sandbox)updateAnchorPositions(cam.vp);
}

function drawWorld(fbo,t){
  const vp=mat4(),view=mat4(),proj=perspective(mat4(),(cam.fov||48)*Math.PI/180,Math.max(.2,W/H),.4,1400);
  proj[8]=-cam.shift;
  lookAt(view,cam.eye,[cam.target[0],cam.target[1],cam.target[2]],[0,1,0]);
  mul(vp,proj,view);
  cam.vp=vp;
  const rightVec=[-Math.cos(cam.az),0,Math.sin(cam.az)];
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.fbo);
  gl.viewport(0,0,W,H);
  gl.clearColor(.002,.006,.006,1);gl.clearDepth(1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);
  drawSky(t);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  drawPlain(vp,t);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  drawGlow(vp);
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  drawGround(vp,t);drawRiver(vp,t);drawWater(vp,t);drawSkirt(vp,t);
  if(revealCur>240)drawShadows(vp);
  drawBuildings(vp,t);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
  drawRing(vp,t);drawBeacons(vp,t);drawOrbit(vp,t);drawBeams(vp,t,rightVec);drawParticles(vp,t);drawDust(vp,t);drawRain(vp,t);
  gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
}

function drawSky(t){resetAttribs();
  const p=programs.sky;gl.useProgram(p.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,bufs.quad);attrib(p,'aUv',2,8,0);
  gl.uniform1f(uni.sky.uTime,t);gl.uniform1f(uni.sky.uAspect,W/H);gl.uniform1f(uni.sky.uAz,cam.az);
  gl.uniform3fv(uni.sky.uAccent,palette.a);gl.uniform3fv(uni.sky.uTop,palette.skyTop);gl.uniform3fv(uni.sky.uBottom,palette.skyBottom);gl.uniform3fv(uni.sky.uWarm,palette.warm);
  gl.drawArrays(gl.TRIANGLES,0,6);
}
function drawOrbit(vp,t){resetAttribs();
  const p=programs.orbit;gl.useProgram(p.p);const m=meshes.orbit;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
  attrib(p,'aAngle',1,m.stride,0);attrib(p,'aY',1,m.stride,4);attrib(p,'aRadius',1,m.stride,8);attrib(p,'aRing',1,m.stride,12);
  gl.uniformMatrix4fv(uni.orbit.uViewProj,false,vp);gl.uniform1f(uni.orbit.uTime,t);
  gl.uniform3fv(uni.orbit.uAccent,palette.a);gl.uniform3fv(uni.orbit.uAccent2,palette.a2);
  gl.drawArrays(gl.LINES,0,m.count);
}
function drawGlow(vp){resetAttribs();
  const p=programs.glow;gl.useProgram(p.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,bufs.glow);attrib(p,'aUv',2,8,0);
  gl.uniformMatrix4fv(uni.glow.uViewProj,false,vp);
  gl.uniform3f(uni.glow.uCenter,0,-14.38,0);gl.uniform2f(uni.glow.uSize,760,760);gl.uniform3f(uni.glow.uAccent,.27,.28,.24);
  gl.drawArrays(gl.TRIANGLES,0,6);
}
function drawGround(vp,t){resetAttribs();
  const p=programs.ground;gl.useProgram(p.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,bufs.ground);attrib(p,'aPos',3,12,0);
  gl.uniformMatrix4fv(uni.ground.uViewProj,false,vp);
  gl.uniform1f(uni.ground.uTime,t);gl.uniform1f(uni.ground.uChapter,state.chapter);gl.uniform1f(uni.ground.uRain,rainCur);gl.uniform1f(uni.ground.uMood,moodCur);
  gl.uniform3fv(uni.ground.uAccent,palette.a);gl.uniform3fv(uni.ground.uAccent2,palette.a2);gl.uniform3fv(uni.ground.uWarm,palette.warm);gl.uniform3fv(uni.ground.uVoid,palette.fog);
  gl.drawArrays(gl.TRIANGLES,0,6);
}
function drawRiver(vp,t){resetAttribs();
  const p=programs.river;gl.useProgram(p.p);const m=meshes.river;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aUV',2,m.stride,12);
  gl.uniformMatrix4fv(uni.river.uViewProj,false,vp);gl.uniform1f(uni.river.uTime,t);
  gl.uniform3fv(uni.river.uAccent,palette.a);gl.uniform3fv(uni.river.uAccent2,palette.a2);gl.uniform3fv(uni.river.uFog,palette.fog);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
}
function drawSkirt(vp,t){resetAttribs();
  const p=programs.skirt;gl.useProgram(p.p);const m=meshes.skirt;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aNormal',3,m.stride,12);attrib(p,'aUV',2,m.stride,24);
  gl.uniformMatrix4fv(uni.skirt.uViewProj,false,vp);gl.uniform1f(uni.skirt.uTime,t);
  gl.uniform3fv(uni.skirt.uAccent,palette.a);gl.uniform3fv(uni.skirt.uAccent2,palette.a2);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
}
function drawBuildings(vp,t){resetAttribs();
  const p=programs.building;gl.useProgram(p.p);const m=meshes.buildings;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
  attrib(p,'aPos',3,m.stride,0);attrib(p,'aNormal',3,m.stride,12);attrib(p,'aColor',3,m.stride,24);attrib(p,'aWin',3,m.stride,36);attrib(p,'aUV',2,m.stride,48);attrib(p,'aMeta',4,m.stride,56);
  gl.uniformMatrix4fv(uni.building.uViewProj,false,vp);
  gl.uniform3f(uni.building.uCamPos,cam.eye[0],cam.eye[1],cam.eye[2]);gl.uniform3f(uni.building.uLight,.42,.78,.44);
  gl.uniform3fv(uni.building.uAccent,palette.a);gl.uniform3fv(uni.building.uAccent2,palette.a2);gl.uniform3fv(uni.building.uFog,palette.fog);
  gl.uniform1f(uni.building.uTime,t);gl.uniform1f(uni.building.uLit,litCur);gl.uniform1f(uni.building.uMood,moodCur);gl.uniform1f(uni.building.uRain,rainCur);gl.uniform1f(uni.building.uReveal,revealCur);gl.uniform3fv(uni.building.uWarm,palette.warm);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
}
function drawShadows(vp){
  resetAttribs();const p=programs.shadow;gl.useProgram(p.p);const m=meshes.shadows;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aUV',2,m.stride,12);attrib(p,'aAlpha',1,m.stride,20);
  gl.uniformMatrix4fv(uni.shadow.uViewProj,false,vp);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
  gl.disable(gl.BLEND);gl.depthMask(true);
}
function drawRing(vp,t){resetAttribs();
  const p=programs.ring;gl.useProgram(p.p);const m=meshes.ring;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aUV',2,m.stride,12);
  gl.uniformMatrix4fv(uni.ring.uViewProj,false,vp);gl.uniform1f(uni.ring.uChapter,state.chapter);gl.uniform1f(uni.ring.uTime,t);gl.uniform3fv(uni.ring.uAccent,palette.a);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
}
function drawBeacons(vp,t){resetAttribs();
  const p=programs.beacon;gl.useProgram(p.p);const m=meshes.beacons;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aIndex',1,m.stride,12);attrib(p,'aColor',3,m.stride,16);
  gl.uniformMatrix4fv(uni.beacon.uViewProj,false,vp);gl.uniform1fv(uni.beacon['uMetrics[0]'],state.metrics);gl.uniform1f(uni.beacon.uTime,t);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
}
function drawBeams(vp,t,right){resetAttribs();
  const p=programs.beam;gl.useProgram(p.p);const m=meshes.beams;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aAnchor',3,m.stride,0);attrib(p,'aSide',1,m.stride,12);attrib(p,'aT',1,m.stride,16);attrib(p,'aSize',2,m.stride,20);
  gl.uniformMatrix4fv(uni.beam.uViewProj,false,vp);gl.uniform3f(uni.beam.uRight,right[0],right[1],right[2]);
  gl.uniform1f(uni.beam.uTime,t);
  const current=clamp(state.chapter-1,0,7);
  for(let k=0;k<8;k++){
    gl.uniform1f(uni.beam.uStrength,k===current?.55:.06);
    gl.uniform3fv(uni.beam.uColor,k===current?palette.a:palette.a2);
    gl.drawArrays(gl.TRIANGLES,k*6,6);
  }
}
function drawParticles(vp,t){resetAttribs();
  const p=programs.points;gl.useProgram(p.p);const m=meshes.points;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aStart',3,m.stride,0);attrib(p,'aDir',3,m.stride,12);attrib(p,'aPhase',1,m.stride,24);attrib(p,'aSpeed',1,m.stride,28);attrib(p,'aColor',3,m.stride,32);
  gl.uniformMatrix4fv(uni.points.uViewProj,false,vp);gl.uniform1f(uni.points.uTime,t);gl.uniform1f(uni.points.uDpr,DPR);
  gl.drawArrays(gl.POINTS,0,m.count);
}
function drawDust(vp,t){resetAttribs();
  const p=programs.dust;gl.useProgram(p.p);const m=meshes.dust;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aSeed',1,m.stride,12);attrib(p,'aColor',3,m.stride,16);
  gl.uniformMatrix4fv(uni.dust.uViewProj,false,vp);gl.uniform1f(uni.dust.uTime,t);gl.uniform1f(uni.dust.uDpr,DPR);
  gl.drawArrays(gl.POINTS,0,m.count);
}
function drawRain(vp,t){resetAttribs();
  if(rainCur<.02)return;
  const p=programs.rain;gl.useProgram(p.p);const m=meshes.rain;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);attrib(p,'aPos',3,m.stride,0);attrib(p,'aSeed',1,m.stride,12);attrib(p,'aTail',1,m.stride,16);
  gl.uniformMatrix4fv(uni.rain.uViewProj,false,vp);gl.uniform1f(uni.rain.uTime,t);gl.uniform1f(uni.rain.uRain,rainCur);gl.uniform3fv(uni.rain.uAccent,palette.a);
  gl.drawArrays(gl.LINES,0,m.count);
}
function postProcess(t){
  // bright pass
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbos.b0.fbo);gl.viewport(0,0,fbos.b0.w,fbos.b0.h);
  resetAttribs();gl.useProgram(programs.bright.p);gl.bindBuffer(gl.ARRAY_BUFFER,bufs.quad);attrib(programs.bright,'aUv',2,8,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fbos.scene.tex);gl.uniform1i(uni.bright.uTex,0);
  gl.drawArrays(gl.TRIANGLES,0,6);
  // blur h
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbos.b1.fbo);gl.viewport(0,0,fbos.b1.w,fbos.b1.h);
  resetAttribs();gl.useProgram(programs.blur.p);gl.bindBuffer(gl.ARRAY_BUFFER,bufs.quad);attrib(programs.blur,'aUv',2,8,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fbos.b0.tex);gl.uniform1i(uni.blur.uTex,0);
  gl.uniform2f(uni.blur.uDir,1.4/fbos.b0.w,0);gl.drawArrays(gl.TRIANGLES,0,6);
  // blur v
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbos.b0.fbo);gl.viewport(0,0,fbos.b0.w,fbos.b0.h);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fbos.b1.tex);gl.uniform2f(uni.blur.uDir,0,1.4/fbos.b1.h);gl.drawArrays(gl.TRIANGLES,0,6);
  // composite
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
  resetAttribs();gl.useProgram(programs.composite.p);gl.bindBuffer(gl.ARRAY_BUFFER,bufs.quad);attrib(programs.composite,'aUv',2,8,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fbos.scene.tex);gl.uniform1i(uni.composite.uScene,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,fbos.b0.tex);gl.uniform1i(uni.composite.uBloom,1);
  gl.uniform2f(uni.composite.uRes,W,H);gl.uniform1f(uni.composite.uTime,t);gl.uniform1f(uni.composite.uFlash,flash);gl.uniform1f(uni.composite.uRain,rainCur);
  gl.drawArrays(gl.TRIANGLES,0,6);
}

/* ---------- anchors ---------- */
function initAnchorEls(){anchorEls=[...document.querySelectorAll('[data-city-anchor]')];}
function updateAnchorPositions(vp){
  if(!anchorEls.length)initAnchorEls();
  for(const el of anchorEls){
    const a=anchors[el.dataset.cityAnchor];
    if(!a)continue;
    const p=project(vp,a[0],a[1],a[2]);
    el.style.transform=`translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) translate(-50%,-50%)`;
    el.classList.toggle('anchor-hidden',!p.visible||p.x<-40||p.y<-40||p.x>cssW+40||p.y>cssH+40);
  }
}

/* ---------- public API ---------- */
function setAccent(theme){
  const c=theme&&theme.accent?hex(theme.accent):[.30,.45,.38];
  const warm=theme&&theme.warm?hex(theme.warm):[.96,.90,.80];
  const a=[c[0]*.88,c[1]*.88,c[2]*.88];
  palTarget.a=a;
  palTarget.a2=[Math.min(1,a[0]*.35+.64),Math.min(1,a[1]*.35+.65),Math.min(1,a[2]*.35+.63)];
  palTarget.warm=[Math.min(1,warm[0]*.55+.42),Math.min(1,warm[1]*.55+.38),Math.min(1,warm[2]*.55+.32)];
  palTarget.fog=[.84+a[0]*.02,.81+a[1]*.02,.74+a[2]*.02];
  palTarget.skyTop=[.90+a[0]*.012,.875+a[1]*.012,.825+a[2]*.012];
  palTarget.skyBottom=[.815+a[0]*.02,.78+a[1]*.02,.72+a[2]*.02];
}
function update(data){
  data=data||{};
  const chapter=clamp(data.chapter||1,1,8);
  const changed=chapter!==state.chapter;
  state.chapter=chapter;state.scene=data.scene||0;state.tab=data.tab||'play';
  state.phase=data.phase||0;state.shock=!!data.shock;state.selection=data.selection;
  if(Array.isArray(data.metrics)&&data.metrics.length===6)state.metrics=data.metrics.map(v=>clamp(Number(v)||50,0,100));
  if(data.theme)setAccent(data.theme);
  if(changed&&!reduced){
    pulse=1;flash=.25;
    if(!sandbox&&initialized)startBuild(1.55);
  }
  if(reduced)renderOnce();
}
function setSandbox(on){
  sandbox=!!on;
  if(!sandbox){cam.dragAz=0;cam.dragEl=0;cam.zoom=1;drag.active=false;document.body.classList.remove('is-dragging-city');}
  if(reduced)renderOnce();
}
function startBuild(duration){
  if(!initialized||reduced||ctxLost)return;
  revealCur=-18;revealTarget=300;revealSpeed=320/(duration||1.4);
  const shot=sandbox?null:SITES[clamp(state.chapter-1,0,7)];
  if(shot){
    cam.target=[shot.x,shot.y-10,shot.z];
    cam.az=shot.az+.42;cam.el=shot.el+.10;cam.dist=shot.dist*1.55;cam.fov=shot.fov+4;
  }
  flash=.18;
}
function replay(){
  if(!initialized||reduced||sandbox||ctxLost)return;
  startBuild(1.5);
}
function pulseOnce(){pulse=1;flash=.25;if(reduced)renderOnce();}
function getError(){return errorText;}
function supported(){return !!gl&&!ctxLost&&initialized;}

anchors={gov:GROUND_POSITIONS.gov,industry:GROUND_POSITIONS.industry,home:GROUND_POSITIONS.home,finance:GROUND_POSITIONS.finance};
window.CityScene={init,update,setSandbox,pulse:pulseOnce,replay,startBuild,supported,getError,resize,_debug:{get cam(){return cam},get palette(){return palette},get state(){return state},get fbos(){return fbos},get gl(){return gl},get meshes(){return meshes},get bufs(){return bufs},settle(){revealCur=300;revealTarget=300;const shot=sandbox?null:SITES[clamp(state.chapter-1,0,7)];if(shot){cam.target=[shot.x,shot.y,shot.z];cam.az=shot.az;cam.el=shot.el;cam.dist=shot.dist;cam.fov=shot.fov;}if(reduced)renderOnce();}},
  get anchors(){return anchors;},
  get ready(){return supported();}
};
})();
