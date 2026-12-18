/* =====================================================================
   마음 레시피 — 하프톤 3D 음료 컵 (WebGL, 외부 라이브러리 없음)
   - Cup3D.mount(canvas, {drink:'choco', theme:'night'})
   - 회전은 자동으로만 돌아감 (사용자가 돌릴 수 없음)
   ===================================================================== */
(function(){
'use strict';

/* ---------- 작은 행렬 도구 ---------- */
const M={
  id(){ return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; },
  mul(a,b){ const o=new Array(16); for(let c=0;c<4;c++) for(let r=0;r<4;r++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+r]*b[c*4+k]; o[c*4+r]=s; } return o; },
  persp(fov,asp,n,f){ const t=1/Math.tan(fov/2), nf=1/(n-f); return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]; },
  look(e,c,u){
    let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]]; let l=Math.hypot(...z); z=z.map(v=>v/l);
    let x=[u[1]*z[2]-u[2]*z[1],u[2]*z[0]-u[0]*z[2],u[0]*z[1]-u[1]*z[0]]; l=Math.hypot(...x); x=x.map(v=>v/l);
    const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1];
  },
  t(x,y,z){ const m=M.id(); m[12]=x; m[13]=y; m[14]=z; return m; },
  s(x,y,z){ return [x,0,0,0, 0,y===undefined?x:y,0,0, 0,0,z===undefined?x:z,0, 0,0,0,1]; },
  rx(a){ const c=Math.cos(a),s=Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; },
  ry(a){ const c=Math.cos(a),s=Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  rz(a){ const c=Math.cos(a),s=Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; },
  chain(...ms){ return ms.reduce((a,b)=>M.mul(a,b)); },
  nrm(m){ // 균등 스케일 가정이 아닌 경우도 대비 : 역전치 3x3
    const a=m[0],b=m[1],c=m[2],d=m[4],e=m[5],f=m[6],g=m[8],h=m[9],i=m[10];
    const A=e*i-f*h,B=-(d*i-f*g),C=d*h-e*g, det=a*A+b*B+c*C||1;
    return [A/det,B/det,C/det, -(b*i-c*h)/det,(a*i-c*g)/det,-(a*h-b*g)/det, (b*f-c*e)/det,-(a*f-c*d)/det,(a*e-b*d)/det];
  }
};
const hex=h=>{ h=h.replace('#',''); return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; };

/* ---------- 모양 만들기 ---------- */
// 회전체 : profile = [[r,y],…] 아래→위
function lathe(profile,seg){
  seg=seg||64; const P=[],N=[],I=[];
  for(let k=0;k<profile.length-1;k++){
    const [r0,y0]=profile[k],[r1,y1]=profile[k+1];
    let nx=(y1-y0), ny=-(r1-r0); const l=Math.hypot(nx,ny)||1; nx/=l; ny/=l;
    // 이웃 구간과 법선을 섞어서 둥글게
    const nb=(j)=>{ const a=profile[j],b=profile[j+1]; if(!a||!b) return null; let x=b[1]-a[1],y=-(b[0]-a[0]); const q=Math.hypot(x,y)||1; return [x/q,y/q]; };
    const pv=nb(k-1), nv=nb(k+1);
    const sm=(o,w)=>{ if(!o) return [nx,ny]; const d=o[0]*nx+o[1]*ny; if(d<.5) return [nx,ny]; let x=nx+o[0]*w,y=ny+o[1]*w; const q=Math.hypot(x,y)||1; return [x/q,y/q]; };
    const n0=sm(pv,1), n1=sm(nv,1);
    const base=P.length/3;
    for(let s=0;s<=seg;s++){
      const a=s/seg*Math.PI*2, c=Math.cos(a), si=Math.sin(a);
      P.push(r0*c,y0,r0*si, r1*c,y1,r1*si);
      N.push(n0[0]*c,n0[1],n0[0]*si, n1[0]*c,n1[1],n1[0]*si);
    }
    for(let s=0;s<seg;s++){ const i=base+s*2; I.push(i,i+1,i+2, i+1,i+3,i+2); }
  }
  return {P,N,I};
}
const sphereProf=(r,n)=>{ const p=[]; n=n||14; for(let i=0;i<=n;i++){ const a=-Math.PI/2+i/n*Math.PI; p.push([Math.max(1e-4,Math.cos(a)*r),Math.sin(a)*r]); } return p; };
// 모서리 둥근 원기둥 (마시멜로)
function pillProf(r,h,b){ const p=[[0,-h/2]]; for(let i=0;i<=5;i++){ const a=-Math.PI/2+i/5*Math.PI/2; p.push([r-b+Math.cos(a)*b,-h/2+b+Math.sin(a)*b]); } for(let i=0;i<=5;i++){ const a=i/5*Math.PI/2; p.push([r-b+Math.cos(a)*b,h/2-b+Math.sin(a)*b]); } p.push([0,h/2]); return p; }
// 모서리 둥근 상자 (얼음)
function box(sx,sy,sz){
  const P=[],N=[],I=[];
  const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  F.forEach(n=>{
    const u=n[0]?[0,1,0]:[1,0,0], v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
    const b=P.length/3;
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,c])=>{
      P.push((n[0]+u[0]*a+v[0]*c)*sx,(n[1]+u[1]*a+v[1]*c)*sy,(n[2]+u[2]*a+v[2]*c)*sz);
      N.push(n[0],n[1],n[2]);
    });
    I.push(b,b+1,b+2,b,b+2,b+3);
  });
  return {P,N,I};
}

/* ---------- 셰이더 ---------- */
const VS=`
attribute vec3 aP; attribute vec3 aN;
uniform mat4 uM; uniform mat4 uV; uniform mat4 uPr; uniform mat3 uNm; uniform float uGrow;
varying vec3 vN; varying vec3 vV; varying vec3 vO; varying vec3 vON;
void main(){
  vec3 p = aP + aN*uGrow;
  vec4 w = uM*vec4(p,1.0); vec4 mv = uV*w;
  vN = normalize(mat3(uV)*(uNm*aN)); vV = -mv.xyz; vO = aP; vON = aN;
  gl_Position = uPr*mv;
}`;
const COMMON=`
precision highp float;
varying vec3 vN; varying vec3 vV; varying vec3 vO; varying vec3 vON;
uniform float uDot; uniform vec3 uLine;
float dots(float r, float ang){
  vec2 p = gl_FragCoord.xy/uDot; float c_=cos(ang), s_=sin(ang); p = vec2(c_*p.x-s_*p.y, s_*p.x+c_*p.y);
  vec2 c = fract(p)-0.5;
  return (1.0-smoothstep(r-0.09,r+0.09,length(c)))*smoothstep(0.02,0.1,r);
}
`;
// 불투명 하프톤 (토핑·액체)
const HT_FS=COMMON+`
uniform vec3 uBase; uniform vec3 uInk; uniform float uDensity;
uniform float uLiquid; uniform float uLevel; uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform vec4 uStops; uniform vec3 uTop; uniform float uBot;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  vec3 base = uBase;
  if(uLiquid > 0.5){
    float t = clamp((vO.y-uBot)/max(0.001,uLevel-uBot),0.0,1.0);
    base = mix(uC0,uC1,smoothstep(uStops.x-0.12,uStops.x+0.12,t));
    base = mix(base,uC2,smoothstep(uStops.y-0.12,uStops.y+0.12,t));
    base = mix(base,uC3,smoothstep(uStops.z-0.12,uStops.z+0.12,t));
    if(vON.y > 0.8 && vO.y > uLevel-0.02) base = uTop;
  }
  vec3 L = normalize(vec3(-0.5,0.8,0.55));
  float l = clamp(dot(n,L)*0.5+0.5,0.0,1.0);
  float d = dots((1.0-l)*0.82*uDensity, 0.785);
  vec3 shade = mix(base*0.38, uInk, 0.35);
  vec3 col = mix(base*(0.86+0.24*l), shade, d*0.9);
  float fr = 1.0-abs(dot(n,v));
  col = mix(col, shade, smoothstep(0.7,0.95,fr)*0.6);
  float sp = pow(max(dot(reflect(-L,n),v),0.0),30.0);
  col = mix(col, vec3(1.0), step(0.45,sp)*0.85);
  gl_FragColor = vec4(col,1.0);
}`;
// 유리 : 가장자리 선 + 하프톤 점 + 반사 띠
const GL_FS=COMMON+`
uniform vec3 uTint; uniform float uA;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  float fr = 1.0-abs(dot(n,v));
  float rim = smoothstep(0.78,0.95,fr);
  float gr = smoothstep(0.45,1.0,fr)*0.42; float d = dots(gr, 0.0)*step(0.05,gr);
  float band  = smoothstep(0.52,0.54,n.x)*(1.0-smoothstep(0.585,0.6,n.x));
  float band2 = smoothstep(-0.66,-0.64,n.x)*(1.0-smoothstep(-0.59,-0.57,n.x));
  vec3 col = mix(uTint, uLine, d);
  float a = uA + d*0.3;
  col = mix(col, uLine, rim); a = max(a, rim*0.95);
  float hl = max(band*0.8, band2*0.55);
  col = mix(col, vec3(1.0), hl); a = max(a, hl*0.5);
  gl_FragColor = vec4(col*a, a);
}`;
const GLOW_FS=COMMON+`
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec4 uStops; uniform float uLevel; uniform float uBot; uniform float uPulse;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  float t = clamp((vO.y-uBot)/max(0.001,uLevel-uBot),0.0,1.0);
  vec3 base = mix(uC0,uC1,smoothstep(uStops.x-0.15,uStops.x+0.15,t));
  base = mix(base,uC2,smoothstep(uStops.y-0.15,uStops.y+0.15,t));
  base = mix(base,uC3,smoothstep(uStops.z-0.15,uStops.z+0.15,t));
  float fr = 1.0-abs(dot(n,v));
  float core = pow(1.0-fr,2.2) * (1.0-abs(t-0.45)*1.4);
  vec3 col = base + vec3(1.0,0.86,0.6)*max(core,0.0)*(0.55+0.25*uPulse);
  col = mix(col, vec3(0.95,0.9,1.0), smoothstep(0.6,0.95,fr)*0.6);
  float d = dots(0.16+fr*0.22, 0.785);
  col = mix(col, vec3(1.0), d*0.35);
  float a = 0.2 + fr*0.42 + max(core,0.0)*0.12;
  gl_FragColor = vec4(col*a, a);
}`;
const FLAT_FS=COMMON+`uniform float uA; void main(){ gl_FragColor = vec4(uLine*uA, uA); }`;

/* ---------- 음료 레시피 ---------- */
// 색 : c0(바닥)→c3(위), stops 0~1, top=윗면
const DRINKS={
  choco:{name:'마시멜로 핫초코', level:.55, c:['#3A2014','#5A3220','#6E3F28','#7A4A30'], s:[.3,.6,.9], top:'#8A5A3A', top2:'marshmallow'},
  capp:{name:'카푸치노', level:.45, c:['#2E1A10','#4E3020','#8A6248','#C9A688'], s:[.35,.7,.92], top:'#EADBC6', top2:'foam'},
  berry:{name:'딸기 라떼', level:.6, c:['#C8344E','#E2708A','#F2C4CE','#FBEFF0'], s:[.22,.5,.82], top:'#FFF7F6', top2:'berry'},
  affo:{name:'아포가토', level:-.35, c:['#24140C','#3A2214','#4A2C1A','#5A3622'], s:[.3,.6,.9], top:'#6A4128', top2:'scoop'},
  earl:{name:'얼그레이 밀크티', level:.62, c:['#8A6448','#B08A68','#CBAE8E','#DCC3A6'], s:[.3,.6,.9], top:'#E4D0B6', top2:'ice'},
  grapefruit:{name:'자몽에이드', level:.66, c:['#B8343A','#DE5A4C','#F08B6C','#F7B79A'], s:[.22,.52,.84], top:'#FBD3BE', top2:'grapefruit'},
  drip:{name:'핸드드립 커피', level:.5, c:['#1E0F08','#2E180C','#3E2212','#4E2C18'], s:[.3,.6,.9], top:'#5C3820', top2:'crema'},
  house:{name:'하우스 블렌드', level:.62, c:['#231D46','#463A86','#8E7CC9','#E9DCF5'], s:[.28,.55,.85], top:'#F4ECFF', top2:'glow'},
  empty:{name:'빈 잔', level:null},
  mini:{name:'재료 3가지', level:-.45, c:['#3A2214','#E8B4BE','#C9A688','#D8C0A2'], s:[.3,.6,.85], top:'#DCC6A8', top2:''},
  pour:{name:'재료 추가', level:.1, c:['#3A2214','#E8B4BE','#C9A688','#D8C0A2'], s:[.3,.6,.85], top:'#DCC6A8', top2:'stream'}
};

/* 유리잔 모양 */
const BOT=-1.35, TOP=1.35;
const glassR=y=>.80+(y-BOT)/(TOP-BOT)*.22;          // 바깥 반지름
const innerR=y=>glassR(y)-.07;
const GLASS_OUT=(()=>{ const p=[]; for(let i=0;i<=16;i++){ const y=BOT+i/16*(TOP-BOT); p.push([glassR(y),y]); } return p; })();
const GLASS_IN=(()=>{ const p=[]; for(let i=16;i>=0;i--){ const y=BOT+.22+i/16*(TOP-.02-(BOT+.22)); p.push([innerR(y),y]); } p.push([0,BOT+.22]); return p.reverse(); })();
const BASE=[[0,BOT],[glassR(BOT)-.02,BOT],[glassR(BOT),BOT+.03],[glassR(BOT+.22)-.04,BOT+.22],[0,BOT+.22]];
const RIM=(()=>{ const p=[]; const y=TOP, r0=innerR(TOP-.02), r1=glassR(TOP); for(let i=0;i<=8;i++){ const a=Math.PI-i/8*Math.PI; p.push([(r0+r1)/2+Math.cos(a)*(r1-r0)/2*1.15, y+Math.sin(a)*.035]); } return p; })();
const LIQ_BOT=BOT+.24;
function liquidProf(level){ const p=[[0,LIQ_BOT],[innerR(LIQ_BOT)-.06,LIQ_BOT],[innerR(LIQ_BOT+.06)-.01,LIQ_BOT+.06]]; for(let i=1;i<=10;i++){ const y=LIQ_BOT+.06+i/10*(level-LIQ_BOT-.06); p.push([innerR(y)-.01,y]); } p.push([0,level]); return p; }

/* ---------- 렌더러 ---------- */
function mount(canvas,opt){
  opt=opt||{};
  const gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opt.capture});
  if(!gl) return null;
  const THEMES={
    night:{line:'#E9D9B8', edge:'#120D0A', ink:'#120C08', tint:'#2A2A36', glassA:.05, ring:'#D9BC88'},
    day:{line:'#3E3832', edge:'#2A231D', ink:'#2A1C12', tint:'#FFFFFF', glassA:.10, ring:'#B08A55'}
  };
  let TH=THEMES[opt.theme||'night'];

  function prog(fs){
    const sh=(t,s)=>{ const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,VS)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p);
    const U={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(p,i); U[a.name]=gl.getUniformLocation(p,a.name); }
    return {p,U,aP:gl.getAttribLocation(p,'aP'),aN:gl.getAttribLocation(p,'aN')};
  }
  const HT=prog(HT_FS), GLS=prog(GL_FS), FLAT=prog(FLAT_FS), GLW=prog(GLOW_FS);
  function buf(g){ const pb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,pb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.P),gl.STATIC_DRAW);
    const nb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,nb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.N),gl.STATIC_DRAW);
    const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.I),gl.STATIC_DRAW);
    return {pb,nb,ib,n:g.I.length}; }
  const G={
    gout:buf(lathe(GLASS_OUT,72)), gin:buf(lathe(GLASS_IN,72)), base:buf(lathe(BASE,72)), rim:buf(lathe(RIM,72)),
    sph:buf(lathe(sphereProf(1,16),40)), pill:buf(lathe(pillProf(1,1.1,.32),32)), cube:buf(box(1,1,1)),
    cyl:buf(lathe([[0,-1],[1,-1],[1,1],[0,1]],24)),
    cubeEdge:(()=>{ const P=[],c=[-1,1]; for(const a of c) for(const b of c){ P.push(-1,a,b, 1,a,b, a,-1,b, a,1,b, a,b,-1, a,b,1); }
      const pb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,pb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW); return {pb,n:P.length/3,edge:true}; })(),
    foam:buf(lathe((()=>{ const p=[]; for(let i=0;i<=12;i++){ const a=i/12*Math.PI/2; p.push([Math.max(1e-4,Math.cos(a)),Math.sin(a)*.42]); } return [[0,0]].concat(p); })(),64)),
    swirl:buf(lathe((()=>{ const p=[[0,0]]; for(let i=0;i<=40;i++){ const t=i/40; p.push([(1-t)*.62+.035*Math.sin(t*Math.PI*5),t*.7]); } p.push([0,.78]); return p; })(),48)),
    liq:{}
  };
  function liqBuf(level){ const k=level.toFixed(3); if(!G.liq[k]) G.liq[k]=buf(lathe(liquidProf(level),64)); return G.liq[k]; }

  let V,PR,DPR=1,W=1,H=1;
  function bind(P,b){ gl.bindBuffer(gl.ARRAY_BUFFER,b.pb); gl.enableVertexAttribArray(P.aP); gl.vertexAttribPointer(P.aP,3,gl.FLOAT,false,0,0);
    if(b.edge){ if(P.aN>=0){ gl.disableVertexAttribArray(P.aN); gl.vertexAttrib3f(P.aN,0,1,0); } return; }
    gl.bindBuffer(gl.ARRAY_BUFFER,b.nb); if(P.aN>=0){ gl.enableVertexAttribArray(P.aN); gl.vertexAttribPointer(P.aN,3,gl.FLOAT,false,0,0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.ib); }
  function common(P,m,grow){
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.U.uM,false,m); gl.uniformMatrix4fv(P.U.uV,false,V); gl.uniformMatrix4fv(P.U.uPr,false,PR);
    gl.uniformMatrix3fv(P.U.uNm,false,M.nrm(m)); gl.uniform1f(P.U.uGrow,grow||0);
    gl.uniform1f(P.U.uDot,(opt.dot||4.2)*DPR); gl.uniform3fv(P.U.uLine,hex(TH.line));
  }
  // 외곽선 (뒷면을 살짝 부풀려 그림)
  function outline(b,m,w,col){ common(FLAT,m,w||.025); gl.uniform1f(FLAT.U.uA,1); gl.uniform3fv(FLAT.U.uLine,hex(col||TH.edge)); bind(FLAT,b); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0); gl.cullFace(gl.BACK); }
  function solid(b,m,color,o){
    o=o||{}; if(o.line!==false) outline(b,m,o.lw);
    common(HT,m,0); bind(HT,b);
    gl.uniform3fv(HT.U.uBase,hex(color)); gl.uniform3fv(HT.U.uInk,hex(o.ink||TH.ink)); gl.uniform1f(HT.U.uDensity,o.density||1);
    gl.uniform1f(HT.U.uLiquid,0);
    gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0);
  }
  function liquid(m,d,level){
    const b=liqBuf(level);
    common(HT,m,0); bind(HT,b);
    gl.uniform3fv(HT.U.uBase,hex(d.c[0])); gl.uniform3fv(HT.U.uInk,hex(TH.ink)); gl.uniform1f(HT.U.uDensity,1.05);
    gl.uniform1f(HT.U.uLiquid,1); gl.uniform1f(HT.U.uLevel,level); gl.uniform1f(HT.U.uBot,LIQ_BOT);
    ['uC0','uC1','uC2','uC3'].forEach((k,i)=>gl.uniform3fv(HT.U[k],hex(d.c[i])));
    gl.uniform4f(HT.U.uStops,d.s[0],d.s[1],d.s[2],0); gl.uniform3fv(HT.U.uTop,hex(d.top));
    gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0);
  }
  function glass(b,m,a){ common(GLS,m,0); bind(GLS,b); gl.uniform3fv(GLS.U.uTint,hex(TH.tint)); gl.uniform1f(GLS.U.uA,a===undefined?TH.glassA:a);
    gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0); }

  /* 궤도 고리 (금색 점선) */
  const ringBuf=(()=>{ const P=[]; const n=160; for(let i=0;i<n;i++){ if(i%4===3) continue; const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2; P.push(Math.cos(a),0,Math.sin(a), Math.cos(b),0,Math.sin(b)); }
    const pb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,pb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW); return {pb,n:P.length/3}; })();
  const ringFull=(()=>{ const P=[]; const n=96; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2; P.push(Math.cos(a),0,Math.sin(a), Math.cos(b),0,Math.sin(b)); }
    const pb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,pb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW); return {pb,n:P.length/3}; })();
  function ring(m,a){ common(FLAT,m,0); gl.uniform3fv(FLAT.U.uLine,hex(TH.ring)); gl.uniform1f(FLAT.U.uA,a);
    gl.bindBuffer(gl.ARRAY_BUFFER,ringBuf.pb); gl.enableVertexAttribArray(FLAT.aP); gl.vertexAttribPointer(FLAT.aP,3,gl.FLOAT,false,0,0);
    if(FLAT.aN>=0){ gl.disableVertexAttribArray(FLAT.aN); gl.vertexAttrib3f(FLAT.aN,0,1,0); }
    gl.drawArrays(gl.LINES,0,ringBuf.n); }

  /* 토핑 */
  const rnd=(i)=>{ const x=Math.sin(i*127.1+11.7)*43758.5453; return x-Math.floor(x); };
  function toppings(S,d,level,t){
    const lv=level, rr=innerR(lv)-.03;
    ICE.length=0;
    if(d.top2==='marshmallow'){
      const spots=[[-.3,.12,.2],[.3,-.16,-.5],[.02,-.36,1.2],[.06,.12,.6]];
      spots.forEach(([x,z,r],i)=>{ const up=i===3?.26:0;
        const m=M.chain(S,M.t(x,lv+.1+up,z),M.ry(r),M.rx((rnd(i)-.5)*.8),M.rz((rnd(i+9)-.5)*.6),M.s(.28,.25,.28));
        solid(G.pill,m,i%3===1?'#F6D9DE':'#FBF3EA',{ink:'#9C7D72',density:.8,lw:.06}); });
    }
    if(d.top2==='foam'){
      solid(G.foam,M.chain(S,M.t(0,lv-.02,0),M.s(rr+.02,1,rr+.02)),'#EADBC6',{ink:'#8A6248',density:.7,lw:.02});
      // 시나몬 가루 하트 대신 코코아 점
      for(let i=0;i<9;i++){ const a=i*2.4, r=.12+rnd(i)*.4; solid(G.sph,M.chain(S,M.t(Math.cos(a)*r,lv+.42*Math.sqrt(1-(r/rr)**2)-.03,Math.sin(a)*r),M.s(.035)),'#6E4630',{line:false,density:.4}); }
    }
    if(d.top2==='berry' || d.top2==='ice' || d.top2==='grapefruit'){
      const n=d.top2==='berry'?3:4;
      for(let i=0;i<n;i++){ const a=i/n*Math.PI*2+.4, r=.34;
        const m=M.chain(S,M.t(Math.cos(a)*r,lv-.02+rnd(i)*.08,Math.sin(a)*r),M.ry(a+rnd(i)),M.rx(.3+rnd(i+3)*.4),M.s(.2));
        ICE.push(m); }
      if(d.top2==='berry') [[-.25,.2],[.05,-.32],[-.38,-.18]].forEach(([x,z],i)=>{
        solid(G.sph,M.chain(S,M.t(x,lv+.04,z),M.ry(i*2),M.rz(.5),M.s(.13,.15,.11)),'#D8283F',{ink:'#5A0E18',lw:.06});
        solid(G.sph,M.chain(S,M.t(x+.02,lv+.17,z),M.s(.07,.03,.07)),'#4F8A3A',{ink:'#1E3A12',line:false}); });
      // 빨대
      const sm=M.chain(S,M.t(.3,TOP-.35,.1),M.rz(-.2),M.s(.065,1.0,.065));
      solid(G.cyl,sm,d.top2==='berry'?'#F4E9DC':(d.top2==='grapefruit'?'#F6E4DA':'#E9DCC4'),{ink:'#6A5A48',density:.6,lw:.02});
      if(d.top2==='grapefruit'){ // 잔 테두리에 꽂은 자몽 슬라이스
        const R0=innerR(TOP)+.03, base=M.chain(S,M.ry(-.7),M.t(R0,TOP-.08,0),M.rx(Math.PI/2));
        solid(G.cyl,M.mul(base,M.s(.46,.04,.46)),'#F2B45E',{ink:'#7A4A1A',density:.6,lw:.02});          // 껍질
        solid(G.cyl,M.mul(base,M.s(.43,.055,.43)),'#FBEADB',{ink:'#C99A80',density:.4,line:false});     // 흰 속껍질
        solid(G.cyl,M.mul(base,M.s(.385,.07,.385)),'#EE6F5E',{ink:'#7A1E18',density:.75,line:false});    // 과육
        for(let i=0;i<10;i++){ const a=i/10*Math.PI*2;                                                   // 과육 칸막이
          solid(G.cube,M.chain(base,M.ry(a),M.t(.19,0,0),M.s(.19,.075,.009)),'#FDE3D6',{line:false,density:.3}); }
        solid(G.cyl,M.mul(base,M.s(.05,.078,.05)),'#FDE3D6',{line:false,density:.3});
      }
      if(d.top2==='ice'){ // 얼그레이 찻잎
        solid(G.sph,M.chain(S,M.t(-.2,lv+.04,.15),M.ry(.6),M.s(.2,.03,.09)),'#556B3A',{ink:'#1E2A12',lw:.015});
      }
    }
    if(d.top2==='scoop'){
      solid(G.sph,M.chain(S,M.t(0,lv+.32,0),M.s(.5,.44,.5)),'#F6EEDD',{ink:'#9A8466',density:.75,lw:.03});
      // 에스프레소가 흘러내린 자국
      solid(G.foam,M.chain(S,M.t(0,lv+.52,0),M.s(.42,.55,.42)),'#4A2A18',{line:false,density:.9});
      solid(G.pill,M.chain(S,M.t(.12,lv+.8,-.05),M.rz(.5),M.s(.09,.06,.06)),'#2A170C',{lw:.06});
    }
    if(d.top2==='crema'){
      solid(G.foam,M.chain(S,M.t(0,lv-.015,0),M.s(rr+.01,.08,rr+.01)),'#A6764A',{ink:'#3A2212',density:.7,line:false});
      const per=dripPer(), p=(t%per)/per;
      if(p<.55){ const k=p/.55, y=2.35-(2.35-lv)*k*k;
        solid(G.sph,M.chain(M.t(0,y,0),M.s(.1,.135,.1)),'#9A6238',{ink:'#2A160A',lw:.06,density:.7}); }
    }
    if(d.top2==='cream'){
      solid(G.swirl,M.chain(S,M.t(0,lv-.03,0),M.ry(t*.0),M.s(rr*1.02,1,rr*1.02)),'#FFF6EA',{ink:'#B79C82',density:.75,lw:.03});
      const cs=['#E8B4BE','#B9D3E2','#F2D6A2','#C9A688'];
      for(let i=0;i<10;i++){ const a=i*2.1, r=.15+rnd(i)*.4, y=lv+.05+(1-r/.62)*.6;
        solid(G.cyl,M.chain(S,M.t(Math.cos(a)*r,y,Math.sin(a)*r),M.ry(a),M.rz(1.2+rnd(i)),M.s(.025,.07,.025)),cs[i%4],{line:false,density:.4}); }
    }
    if(d.top2==='stream'){
      // 위에서 부어지는 줄기 (회전과 상관없이 가운데)
    }
  }

  const ICE=[];
  const dripPer=()=>opt.loop? opt.loop/Math.max(1,Math.round(opt.loop/1.25)) : 1.25;
  let drink=opt.drink||'choco', t0=performance.now(), raf=0, running=false, tt=0;
  const reduce=window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size(){
    DPR=opt.dpr||Math.min(window.devicePixelRatio||1,2);
    const r=canvas.getBoundingClientRect(); const cw=opt.w||r.width, ch=opt.h||r.height;
    if(cw<4||ch<4){ W=Math.max(1,canvas.width); H=Math.max(1,canvas.height); return; }
    W=Math.round(cw*DPR); H=Math.round(ch*DPR);
    if(canvas.width!==W||canvas.height!==H){ canvas.width=W; canvas.height=H; }
  }
  function draw(t){
    size(); tt=t;
    gl.viewport(0,0,W,H); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const asp=W/H, zoom=opt.zoom||1;
    PR=M.persp(.52,asp,.1,50);
    const camY=1.25, dist=(asp<1? 8.6/Math.max(.62,asp)*.82 : 8.6)/zoom;
    V=M.look([0,camY,dist],[0,(opt.cy||0)+.05,0],[0,1,0]);
    let sp=(opt.speed||1)*(reduce?.35:1);
    let spin=t*.55*sp, bob=Math.sin(t*.8*sp)*.05, tilt=Math.sin(t*.45*sp)*.08;
    if(opt.loop){ const w=Math.PI*2/opt.loop; spin=t*w; bob=Math.sin(t*w*2)*.05; tilt=Math.sin(t*w)*.08; sp=w/.55; }
    const S=M.chain(M.t(0,bob,0),M.rz(tilt*.6),M.rx(tilt*.5),M.ry(spin));
    const d=(typeof drink==='object'&&drink)? drink : (DRINKS[drink]||DRINKS.choco);

    // 고리 (뒤쪽 먼저 그려도 깊이로 정리됨)
    if(opt.rings!==false){
      gl.depthMask(false);
      ring(M.chain(M.ry(opt.loop? t*Math.PI*2/opt.loop : t*.12*sp),M.rx(.32),M.rz(-.18),M.s(1.95)),.75);
      ring(M.chain(M.ry(opt.loop? -t*Math.PI*2/opt.loop : -t*.18*sp),M.rx(-.22),M.rz(.42),M.s(1.62,1,1.62)),.5);
      gl.depthMask(true);
    }
    // 받침 그림자
    common(FLAT,M.chain(M.t(0,BOT-.02+bob,0),M.s(1.25,.001,1.25)),0);
    // 불투명 : 액체·토핑·외곽선
    if(d.level!=null){ const lv=d.level; if(d.top2!=='glow') liquid(S,d,lv); toppings(S,d,lv,t); }
    if(d.top2==='stream'){
      // 가늘어지며 흔들리는 액체 줄기 (왼쪽 위에서 곡선으로 떨어짐)
      const sc=d.streamC||'#DCC6A8', bot=d.level, H=3.2, N=36, ph=t*2*Math.PI/1.6;
      const P=f=>{ const u=1-f; return [-.42*u*u + .02*f*Math.sin(ph*2+f*9), bot+H*u]; };
      for(let i=0;i<N;i++){
        const f0=i/N, f1=(i+1)/N, [x0,y0]=P(f0), [x1,y1]=P(f1), f=(f0+f1)/2;
        const len=Math.hypot(x1-x0,y1-y0), ang=Math.atan2(x0-x1,y0-y1);
        const r=(.085-.05*Math.pow(f,.7))*(1+.16*Math.sin(ph*3-f*22));
        solid(G.cyl,M.chain(M.t((x0+x1)/2,(y0+y1)/2,0),M.rz(-ang),M.s(r,len*.62,r)),sc,{line:false,density:.45});
      }
      // 떨어지는 자리의 물결과 튀는 방울
      const w=.5+.5*Math.sin(ph*3);
      solid(G.sph,M.chain(M.t(0,bot+.015,0),M.s(.15+.04*w,.03,.15+.04*w)),sc,{line:false,density:.4});
      for(let k=0;k<6;k++){
        const p=(t/1.6*2+k/6)%1, a=k*1.047+.4, rr=.1+.22*p;
        solid(G.sph,M.chain(M.t(Math.cos(a)*rr,bot+.03+.22*Math.sin(Math.PI*p),Math.sin(a)*rr),M.s(.028*(1-p*.6))),sc,{line:false,density:.5});
      }
    }
    // 유리 (투명)
    gl.depthMask(false);
    // 얼음 (반투명)
    ICE.forEach(m=>{ common(GLS,m,0); bind(GLS,G.cube); gl.uniform3fv(GLS.U.uTint,hex('#E6F2F7')); gl.uniform1f(GLS.U.uA,.3);
      gl.uniform3fv(GLS.U.uLine,hex('#FFFFFF'));
      gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES,G.cube.n,gl.UNSIGNED_SHORT,0); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES,G.cube.n,gl.UNSIGNED_SHORT,0);
      common(FLAT,m,0); bind(FLAT,G.cubeEdge); gl.uniform3fv(FLAT.U.uLine,hex('#F4FAFC')); gl.uniform1f(FLAT.U.uA,.75); gl.drawArrays(gl.LINES,0,G.cubeEdge.n); });
    if(d.top2==='glow'){
      const lv=d.level, b=liqBuf(lv), per=opt.loop||5, pulse=Math.sin(t/per*Math.PI*2*(opt.loop?Math.max(1,Math.round(opt.loop/5)):1))*.5+.5;
      common(GLW,S,0); bind(GLW,b);
      ['uC0','uC1','uC2','uC3'].forEach((k,i)=>gl.uniform3fv(GLW.U[k],hex(d.c[i])));
      gl.uniform4f(GLW.U.uStops,d.s[0],d.s[1],d.s[2],0); gl.uniform1f(GLW.U.uLevel,lv); gl.uniform1f(GLW.U.uBot,LIQ_BOT); gl.uniform1f(GLW.U.uPulse,pulse);
      gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0);
      // 안에서 번지는 빛
      gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.DEPTH_TEST);
      const inv=M.rx(-Math.atan2(camY,dist)), cy=(LIQ_BOT+lv)/2-.05;
      Array.from({length:12},(_,i)=>{ const k=i/11; return [.72-k*.64, .028+k*k*.09, k<.45?'#8E7CC9':(k<.75?'#D9C6F5':'#FFE9C2')]; }).forEach(([r,a,c])=>{
        const m=M.chain(M.t(0,cy+bob,0),inv,M.s(r*(1+pulse*.08),r*(1+pulse*.08),.001)); common(FLAT,m,0); bind(FLAT,G.sph); gl.uniform3fv(FLAT.U.uLine,hex(c)); gl.uniform1f(FLAT.U.uA,a); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0); });
      gl.enable(gl.DEPTH_TEST);
      // 떠오르는 빛 알갱이
      const mq=opt.loop? Math.round(.25*opt.loop)/opt.loop : .25;
      for(let i=0;i<14;i++){ const ph=(t*mq+i/14)%1, a=i*2.39996, r=.15+rnd(i)*.5;
        const y=LIQ_BOT+.1+ph*(lv-LIQ_BOT+.25), sz=.035*Math.sin(ph*Math.PI)*(i%4===0?1.6:1), al=Math.sin(ph*Math.PI);
        const m=M.chain(M.t(0,bob,0),M.ry(spin),M.t(Math.cos(a)*r,y,Math.sin(a)*r),M.ry(-spin),inv,M.s(sz,sz,.001)); common(FLAT,m,0); bind(FLAT,G.sph);
        gl.uniform3fv(FLAT.U.uLine,hex(i%3?'#FFF1D0':'#D9CCFF')); gl.uniform1f(FLAT.U.uA,al*.9); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0); }
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    }
    if(d.top2==='crema'){ // 물방울이 떨어진 자리의 물결
      const per=dripPer(), p=(t%per)/per;
      if(p>=.55){ const k=(p-.55)/.45;
        [[0,1],[.25,.6]].forEach(([dl,w])=>{ const kk=k-dl; if(kk<=0) return;
          const r=.06+kk*.62*w; common(FLAT,M.chain(S,M.t(0,d.level+.045,0),M.s(r,1,r)),0); gl.uniform3fv(FLAT.U.uLine,hex(TH===THEMES.day?'#E8D2B0':'#E9D9B8')); gl.uniform1f(FLAT.U.uA,Math.min(1,(1-kk)*1.4));
          gl.bindBuffer(gl.ARRAY_BUFFER,ringFull.pb); gl.enableVertexAttribArray(FLAT.aP); gl.vertexAttribPointer(FLAT.aP,3,gl.FLOAT,false,0,0);
          if(FLAT.aN>=0){ gl.disableVertexAttribArray(FLAT.aN); gl.vertexAttrib3f(FLAT.aN,0,1,0); }
          gl.drawArrays(gl.LINES,0,ringFull.n); });
      }
    }
    if(d.top2==='grapefruit'){ // 올라오는 탄산 방울
      const lv=d.level, inv=M.rx(-Math.atan2(camY,dist)), mq=opt.loop? Math.round(.6*opt.loop)/opt.loop : .6;
      gl.disable(gl.DEPTH_TEST);
      for(let i=0;i<22;i++){ const ph=(t*mq*(1+(i%3)*.25)+rnd(i+40))%1, a=i*2.39996, r=.1+rnd(i)*.5;
        const y=LIQ_BOT+.08+ph*(lv-LIQ_BOT-.1), sz=(.022+rnd(i+7)*.03)*(.6+ph*.6), al=Math.min(1,(1-ph)*4)*Math.min(1,ph*6);
        const m=M.chain(M.t(0,bob,0),M.ry(spin),M.t(Math.cos(a)*r,y,Math.sin(a)*r),M.ry(-spin),inv);
        common(FLAT,M.mul(m,M.s(sz,sz,.001)),0); bind(FLAT,G.sph); gl.uniform3fv(FLAT.U.uLine,hex('#FFF1EA')); gl.uniform1f(FLAT.U.uA,al*.85); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0);
        common(FLAT,M.mul(m,M.s(sz*.6,sz*.6,.001)),0); bind(FLAT,G.sph); gl.uniform3fv(FLAT.U.uLine,hex('#F4907A')); gl.uniform1f(FLAT.U.uA,al*.5); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0); }
      gl.enable(gl.DEPTH_TEST);
    }
    glass(G.base,S,TH.glassA+.12); glass(G.gin,S); glass(G.gout,S); glass(G.rim,S,.5);
    // 반짝이 파티클 (재료가 닿는 곳)
    if(d.top2==='stream'){
      const L=opt.loop||0, per=L? L/Math.max(1,Math.round(L/1.6)) : 1.6;
      gl.blendFunc(gl.ONE, TH===THEMES.day? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
      const inv=M.chain(M.rx(-Math.atan2(camY,dist)));
      for(let i=0;i<12;i++){
        const ph=((t/per)+i/12)%1, a=i*2.39996+Math.floor(t/per+i/12)*1.3;
        const r=.1+ph*.55, y=d.level+.04+Math.sin(ph*Math.PI)*.26;
        const sz=Math.sin(ph*Math.PI)*(i%3===0?.11:.065), al=Math.sin(ph*Math.PI);
        if(sz<.004) continue;
        const day=TH===THEMES.day; const col=day?(i%2?'#B9853C':'#D6A659'):(i%3===0?'#FFF4D6':(i%3===1?'#F2D6A2':'#FFFFFF'));
        const base=M.chain(M.t(Math.cos(a)*r,y,Math.sin(a)*r),inv,M.rz(ph*2.4+i));
        [M.s(sz,sz*.13,.01),M.s(sz*.13,sz,.01)].forEach(sm=>{ const m=M.mul(base,sm); common(FLAT,m,0); bind(FLAT,G.sph); gl.uniform3fv(FLAT.U.uLine,hex(col)); gl.uniform1f(FLAT.U.uA,al*.95); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0); });
        { const h=M.mul(base,M.s(sz*.7,sz*.7,.01)); common(FLAT,h,0); bind(FLAT,G.sph); gl.uniform3fv(FLAT.U.uLine,hex('#F2D6A2')); gl.uniform1f(FLAT.U.uA,al*.18); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0); }
        const g=M.mul(base,M.s(sz*.22,sz*.22,.01)); common(FLAT,g,0); bind(FLAT,G.sph); gl.uniform3fv(FLAT.U.uLine,hex('#FFFFFF')); gl.uniform1f(FLAT.U.uA,al); gl.drawElements(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0);
      }
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.depthMask(true);
  }
  function loop(now){ if(!running) return; draw((now-t0)/1000); raf=requestAnimationFrame(loop); }
  const api={
    set(n){ if(typeof n==='object'&&n) drink=n; else if(DRINKS[n]) drink=n; },
    get drink(){ return drink; },
    theme(n){ if(THEMES[n]) TH=THEMES[n]; },
    start(){ if(running) return; running=true; t0=performance.now()-tt*1000; raf=requestAnimationFrame(loop); },
    get canvas(){ return canvas; },
    stop(){ running=false; cancelAnimationFrame(raf); },
    renderAt(t){ draw(t); }
  };
  if(opt.auto!==false) api.start();
  return api;
}
window.Cup3D={mount,DRINKS};
})();