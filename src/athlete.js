// athlete.js: football players as skinned meshes. Original code written for Grudge Bowl.
// Each player is ONE SkinnedMesh on a 16-bone skeleton, drawn with ONE physically based material per
// team. Shapes are sculpted from anatomical lathe profiles. Materials come from a procedurally painted
// kit atlas: albedo + tangent-space normal map (knit jersey, twill pants, ribbed socks, painted shell,
// pebbled gloves) + ORM map (R clearcoat mask, G roughness, B metalness).
// Two levels of detail share the skeleton, so the renderer can swap them by screen size.
"use strict";
(function(){
const TH=window.THREE;if(!TH)return;
const GB=window.GB=window.GB||{};
const RC=GB.rc,TAU=Math.PI*2;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=s=>{const a=Math.sin(s*12.9898)*43758.5453;return a-Math.floor(a)};
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new TH.Matrix4().compose(new TH.Vector3(x,y,z),new TH.Quaternion().setFromEuler(new TH.Euler(rx,ry,rz)),new TH.Vector3(sx,sy,sz));
const FONT=s=>`900 ${Math.round(s)}px 'Arial Black','Chakra Petch',Impact,sans-serif`;

// Roles by slot in game.P: 0 QB, 1 C, 2-5 OL, 6 TE, 7 WR1, 8 WR2, 9 SL, 10 RB, 11-12 DT, 13-14 DE, 15-17 LB, 18-19 CB, 20-21 S
const ROLE=["QB","OL","OL","OL","OL","OL","TE","WR","WR","WR","RB","DL","DL","DE","DE","LB","LB","LB","CB","CB","S","S"];
// [girth, height, limb thickness]
const BUILD={QB:[1,1.02,1],OL:[1.34,1.03,1.25],TE:[1.15,1.04,1.1],WR:[.9,1.03,.92],RB:[1.06,.95,1.08],DL:[1.32,1.02,1.25],DE:[1.18,1.05,1.12],LB:[1.12,1,1.08],CB:[.9,1,.92],S:[.97,1.01,.98]};
const SKIN=["#f1c7a5","#d9a27b","#b97c55","#8d5a3b","#6a4129","#4a2c1c"];
const BONES=["body","spine","chest","head","shL","elL","handL","shR","elR","handR","hipL","knL","anL","hipR","knR","anR"];
const BI={};BONES.forEach((b,i)=>BI[b]=i);

// ---------- skeleton (same joint layout as the animation system expects) ----------
function skeleton(role){
 const [gth]=BUILD[role],b={};
 const bone=(name,parent,x=0,y=0,z=0)=>{const o=new TH.Bone();o.name=name;o.position.set(x,y,z);if(parent)parent.add(o);b[name]=o;return o};
 bone("body",null,0,1,0);bone("spine",b.body,0,.14,0);bone("chest",b.spine);bone("head",b.chest,0,.8,0);
 for(const [s,n] of[[1,"L"],[-1,"R"]]){bone("sh"+n,b.chest,s*.43*gth,.6,0);bone("el"+n,b["sh"+n],0,-.38,0);bone("hand"+n,b["el"+n],0,-.32,0);
  bone("hip"+n,b.body,s*.16*gth,0,0);bone("kn"+n,b["hip"+n],0,-.48,0);bone("an"+n,b["kn"+n],0,-.46,0)}
 return b;
}

// ---------- shape generators (with analytic normals and 0..1 UVs) ----------
// smooth radius profile through control points [[y,r],...] (top to bottom)
function profile(pts,n){const out=[];for(let i=0;i<n;i++){const t=i/(n-1)*(pts.length-1),k=Math.min(pts.length-2,Math.floor(t)),f=t-k;
 const p0=pts[Math.max(0,k-1)],p1=pts[k],p2=pts[k+1],p3=pts[Math.min(pts.length-1,k+2)];
 const cr=(a,b,c,d)=>.5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f*f+(-a+3*b-3*c+d)*f*f*f);
 out.push([cr(p0[0],p1[0],p2[0],p3[0]),Math.max(0,cr(p0[1],p1[1],p2[1],p3[1]))])}return out}
function lathe(prof,seg,t0=0,t1=TAU,v0=1,v1=0){
 const pos=[],nor=[],uv=[],idx=[],rows=prof.length;
 for(let j=0;j<rows;j++){const [y,r]=prof[j],a=prof[Math.max(0,j-1)],b=prof[Math.min(rows-1,j+1)],dr=(b[1]-a[1])/((b[0]-a[0])||-1e-4);
  for(let i=0;i<=seg;i++){const t=t0+(t1-t0)*i/seg,s=Math.sin(t),c=Math.cos(t);pos.push(s*r,y,c*r);
   const nx=s,ny=-dr,nz=c,l=Math.hypot(nx,ny,nz);nor.push(nx/l,ny/l,nz/l);uv.push(i/seg,v0+(v1-v0)*j/(rows-1))}}
 for(let j=0;j<rows-1;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+1,c=a+seg+1,d=c+1;idx.push(a,c,b,b,c,d)}
 return geo(pos,nor,uv,idx);
}
// sphere with azimuth 0 facing +z; keep(dir) can cut openings (helmet face hole)
function sphere(r,ws,hs,keep,flip){
 const pos=[],nor=[],uv=[],idx=[],dirs=[];
 for(let j=0;j<=hs;j++){const p=j/hs*Math.PI;for(let i=0;i<=ws;i++){const a=i/ws*TAU,x=Math.sin(a)*Math.sin(p),y=Math.cos(p),z=Math.cos(a)*Math.sin(p);
  pos.push(x*r,y*r,z*r);nor.push(flip?-x:x,flip?-y:y,flip?-z:z);uv.push(i/ws,1-j/hs);dirs.push([x,y,z])}}
 for(let j=0;j<hs;j++)for(let i=0;i<ws;i++){const a=j*(ws+1)+i,b=a+1,c=a+ws+1,d=c+1;
  if(keep){const m=[a,b,c,d].map(k=>dirs[k]),cx=(m[0][0]+m[3][0])/2,cy=(m[0][1]+m[3][1])/2,cz=(m[0][2]+m[3][2])/2;if(!keep(cx,cy,cz))continue}
  if(flip)idx.push(a,b,c,b,d,c);else idx.push(a,c,b,b,c,d)}
 return geo(pos,nor,uv,idx);
}
function tube(path,r,seg,rs){// path: array of Vector3; constant radius
 const pos=[],nor=[],uv=[],idx=[],n=path.length,up=new TH.Vector3(0,1,0),T=new TH.Vector3(),N=new TH.Vector3(),B=new TH.Vector3();
 for(let j=0;j<n;j++){T.subVectors(path[Math.min(n-1,j+1)],path[Math.max(0,j-1)]).normalize();N.crossVectors(T,up);if(N.lengthSq()<1e-6)N.set(1,0,0);N.normalize();B.crossVectors(T,N);
  for(let i=0;i<=rs;i++){const a=i/rs*TAU,cx=Math.cos(a),sy=Math.sin(a),nx=N.x*cx+B.x*sy,ny=N.y*cx+B.y*sy,nz=N.z*cx+B.z*sy;pos.push(path[j].x+nx*r,path[j].y+ny*r,path[j].z+nz*r);nor.push(nx,ny,nz);uv.push(i/rs,j/(n-1))}}
 for(let j=0;j<n-1;j++)for(let i=0;i<rs;i++){const a=j*(rs+1)+i,b=a+1,c=a+rs+1,d=c+1;idx.push(a,b,c,b,d,c)}
 return geo(pos,nor,uv,idx);
}
function box(w,h,d){const g=new TH.BoxGeometry(w,h,d);return g}
function geo(pos,nor,uv,idx){const g=new TH.BufferGeometry();g.setAttribute("position",new TH.Float32BufferAttribute(pos,3));g.setAttribute("normal",new TH.Float32BufferAttribute(nor,3));g.setAttribute("uv",new TH.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}

// ---------- kit atlas layout (pixels in a 1024 square; scaled to the tier's texture size) ----------
const A={jersey:[0,0,512,384],nums:[0,384,512,384],pants:[0,768,512,256],sleeve:[512,0,512,256],helmet:[512,256,256,256],pads:[768,256,256,256],
 skin:[512,512,256,256],face:[768,512,256,256],socks:[512,768,256,256],decal:[768,768,128,128],glove:[896,768,128,64],cleat:[896,832,128,64],
 mask:[768,896,64,64],dark:[832,896,64,64],stripe:[896,896,64,64],visor:[960,896,64,64],trim:[768,960,64,64]};
const NUMC=[4,3];// number cells: 4 x 3 of 128 px
const rectUV=(r,u,v)=>[(r[0]+u*r[2])/1024,1-(r[1]+(1-v)*r[3])/1024];
// how each region reads in the ORM map: [clearcoat, roughness, metalness]
const ORM={jersey:[0,.74,0],nums:[0,.6,0],pants:[0,.46,0],sleeve:[0,.72,0],helmet:[1,.3,.06],pads:[0,.62,0],skin:[0,.52,0],face:[0,.5,0],socks:[0,.86,0],
 decal:[1,.28,0],glove:[0,.5,0],cleat:[.4,.35,0],mask:[0,.3,.95],dark:[0,.6,0],stripe:[1,.3,.05],visor:[1,.04,.2],trim:[0,.55,0]};

// ---------- body parts: [region, bone, geometry builder, matrix, options] ----------
function parts(role,lod,visor){
 const [g,ht,lm]=BUILD[role],S=lod?10:22,Rw=lod?6:12,P=[];
 const add=(region,bone,geom,m,o={})=>P.push({region,bone,geom,m,o});
 // pelvis/pants
 add("pants","body",lathe(profile([[.17,.255],[.12,.275],[.03,.29],[-.06,.275],[-.13,.2]],Rw),S),M4(0,.02,0,0,0,0,g,1,g*.74));
 add("dark","body",lathe(profile([[.2,.262],[.18,.266],[.16,.262]],3),S),M4(0,0,0,0,0,0,g,1,g*.74));
 // torso: a V-tapered lathe split so the number panels front and back get their own UVs
 const tp=[[.7,.24],[.62,.33],[.5,.37],[.38,.35],[.24,.3],[.1,.265],[-.02,.262]];
 const torsoM=M4(0,0,0,0,0,0,g,1,g*.66),dense=profile(tp,80);
 const rAt=y=>{for(let i=0;i<dense.length-1;i++){const a=dense[i],b=dense[i+1];if(y<=a[0]&&y>=b[0]){const f=(a[0]-y)/((a[0]-b[0])||1);return a[1]+(b[1]-a[1])*f}}return y>dense[0][0]?dense[0][1]:dense[dense.length-1][1]};
 const range=(y0,y1,n)=>Array.from({length:n},(_,i)=>{const y=y0+(y1-y0)*i/(n-1);return[y,rAt(y)]});
 const hiY=.52,loY=.2,R2=lod?3:6,top=range(.7,hiY,R2),mid=range(hiY,loY,R2+1),bot=range(loY,-.02,R2);
 const vOf=y=>(y-(-.02))/(.72);
 const seg=(pr,t0,t1,n,region,o)=>{const gg=lathe(pr,n,t0,t1,vOf(pr[0][0]),vOf(pr[pr.length-1][0]));
  // u spans the full circumference so the jersey painting wraps continuously
  const uv=gg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,(t0+(t1-t0)*uv.getX(i))/TAU);add(region,"chest",gg,torsoM,o)};
 const w=.62,n2=lod?3:6;
 seg(top,0,TAU,S*2,"jersey");seg(bot,0,TAU,S*2,"jersey");
 seg(mid,w,Math.PI-w,n2*2,"jersey");seg(mid,Math.PI+w,TAU-w,n2*2,"jersey");
 for(const c of[0,Math.PI]){const gg=lathe(mid,n2*2,c-w,c+w,1,0);add("nums","chest",gg,torsoM,{num:true,flipU:false})}
 // shoulder pads: shell + raised caps over each shoulder
 add("pads","chest",sphere(.5,S,lod?6:12,(x,y)=>y>-.4),M4(0,.6,0,0,0,0,.86*g,.34,.56*g));
 for(const s of[-1,1])add("pads","chest",sphere(.17,lod?8:14,lod?5:8,(x,y)=>y>-.25),M4(s*.34*g,.64,0,0,0,s*-.45,1.1*g,.6,1.15*g));
 // neck
 add("skin","chest",lathe(profile([[.84,.1],[.74,.115],[.66,.14]],4),S),M4());
 // helmet: shell with a face opening, liner, jaw guards, stripe, mask and chin strap
 const hs=M4(0,.15,0,0,0,0,1,1.02,1.12),open=(x,y,z)=>y>-.72&&!(z>.3&&y<.4);
 add("helmet","head",sphere(.26,lod?12:28,lod?8:20,open),hs);
 add("dark","head",sphere(.248,lod?10:20,lod?6:12,open,true),hs);
 add("stripe","head",tube(Array.from({length:lod?8:16},(_,i)=>{const a=-.1+i/(lod?7:15)*Math.PI*1.08;return new TH.Vector3(0,.15+Math.sin(a)*.268*1.02,Math.cos(a)*.268*1.12)}),.032,lod?4:6,lod?6:8).applyMatrix4(new TH.Matrix4()),M4());
 for(const s of[-1,1]){const d=new TH.CircleGeometry(.085,lod?10:20);add("decal","head",d,M4(s*.262,.18,-.02,0,s*Math.PI/2,0),{circle:true})}
 add("face","head",sphere(.165,lod?10:18,lod?8:14),M4(0,.07,.1,0,0,0,.92,1.05,1));
 if(!lod){
  const bars=[];for(const [y,r] of[[.03,.25],[.1,.255],[-.035,.225]]){const pts=[];for(let i=0;i<=14;i++){const a=-1.25+i/14*2.5;pts.push(new TH.Vector3(Math.sin(a)*r,y,Math.cos(a)*r*1.12))}bars.push(tube(pts,.016,lod?4:6,6))}
  for(const x of[-.11,0,.11])bars.push(tube([new TH.Vector3(x,.13,.27*(x?1:1.02)),new TH.Vector3(x*.9,.0,.285),new TH.Vector3(x*.7,-.07,.245)],.014,2,5));
  for(const b of bars)add("mask","head",b,M4(0,.08,.02));
  add("dark","head",sphere(.06,8,6),M4(0,-.07,.21,0,0,0,1.1,.6,.9));
 }else add("mask","head",tube(Array.from({length:7},(_,i)=>{const a=-1.2+i/6*2.4;return new TH.Vector3(Math.sin(a)*.25,.08,Math.cos(a)*.28)}),.03,6,4),M4(0,.06,.02));
 if(visor)add("visor","head",sphere(.24,lod?8:16,6,(x,y,z)=>z>.45&&y>.0&&y<.38),M4(0,.13,.03,0,0,0,1,1,1.12));
 // arms: sleeve, biceps, forearm, glove with thumb
 for(const [s,n] of[[1,"L"],[-1,"R"]]){
  add("sleeve","sh"+n,lathe(profile([[.08,.12],[0,.155],[-.12,.15],[-.2,.13]],Rw),S),M4(0,-.04,0,0,0,0,lm,1,lm),{flipU:s<0});
  add("skin","sh"+n,lathe(profile([[-.08,.105],[-.18,.112],[-.27,.1],[-.36,.084],[-.42,.074]],Rw),S),M4(0,0,0,0,0,0,lm,1,lm));
  add("skin","el"+n,lathe(profile([[.04,.08],[-.06,.092],[-.16,.078],[-.27,.06],[-.31,.054]],Rw),S),M4(0,0,0,0,0,0,lm,1,lm));
  add("dark","el"+n,lathe(profile([[-.18,.07],[-.24,.066],[-.28,.06]],3),S),M4(0,0,0,0,0,0,lm*1.04,1,lm*1.04));
  add("glove","hand"+n,lathe(profile([[.03,.05],[0,.075],[-.06,.08],[-.12,.068],[-.16,.03]],lod?4:7),lod?8:12),M4(0,0,0,0,0,0,1,1,.62));
  if(!lod)add("glove","hand"+n,lathe(profile([[0,.03],[-.05,.028],[-.09,.02]],4),8),M4(-s*.0,-.0,.07,-.6,0,s*.5));
  // legs: thigh (pants), knee pad, calf (sock), cleat
  add("pants","hip"+n,lathe(profile([[.04,.15],[-.08,.165],[-.24,.15],[-.4,.12],[-.5,.105]],Rw),S),M4(0,0,0,0,0,0,lm,1,lm),{flipU:s<0});
  add("pants","kn"+n,sphere(.12,lod?8:12,lod?6:8),M4(0,0,.02,0,0,0,lm*.95,.9,lm*.95));
  add("socks","kn"+n,lathe(profile([[-.02,.1],[-.1,.11],[-.2,.095],[-.34,.068],[-.44,.06]],Rw),S),M4(0,0,0,0,0,0,lm,1,lm));
  add("cleat","an"+n,lathe(profile([[.06,.0],[.05,.07],[-.0,.08],[-.04,.075],[-.05,.0]],5),lod?6:12),M4(0,.0,.05,0,0,0,.95,1,1.65));
  add("dark","an"+n,box(.14,.022,.27),M4(0,-.045,.05));
 }
 return P;
}

// ---------- build (or fetch from cache) the base geometry for a role/LOD/visor variant ----------
function baseGeometry(role,lod,visor){
 return RC.cache.geo(`ath|${role}|${lod}|${visor?1:0}`,()=>{
  const b=skeleton(role),root=new TH.Object3D();root.add(b.body);root.updateMatrixWorld(true);
  const pos=[],nor=[],uv=[],si=[],sw=[],idx=[],skinF=[],numF=[];const nm=new TH.Matrix3();let base=0;
  for(const p of parts(role,lod,visor)){
   const gg=p.geom.index?p.geom:p.geom;const M=new TH.Matrix4().multiplyMatrices(b[p.bone].matrixWorld,p.m);nm.getNormalMatrix(M);
   const P=gg.attributes.position,N=gg.attributes.normal,UV=gg.attributes.uv,v=new TH.Vector3(),n=new TH.Vector3(),r=A[p.region];
   for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(M);n.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();pos.push(v.x,v.y,v.z);nor.push(n.x,n.y,n.z);
    let u=UV?UV.getX(i):.5,w=UV?UV.getY(i):.5;if(p.o.flipU)u=1-u;
    if(p.o.num){uv.push(u,w)}else{const [a,c]=rectUV(r,cl(u,0,1)*.98+.01,cl(w,0,1)*.98+.01);uv.push(a,c)}
    si.push(BI[p.bone],0,0,0);sw.push(1,0,0,0);skinF.push(p.region==="skin"||p.region==="face"?1:0);numF.push(p.o.num?1:0)}
   const I=gg.index?gg.index.array:[...Array(P.count).keys()];
   // keep winding consistent if the part matrix mirrors
   const flip=M.determinant()<0;for(let k=0;k<I.length;k+=3){if(flip)idx.push(base+I[k],base+I[k+2],base+I[k+1]);else idx.push(base+I[k],base+I[k+1],base+I[k+2])}
   base+=P.count;gg.dispose();
  }
  const out=new TH.BufferGeometry();
  out.setAttribute("position",new TH.Float32BufferAttribute(pos,3));out.setAttribute("normal",new TH.Float32BufferAttribute(nor,3));
  out.setAttribute("uv",new TH.Float32BufferAttribute(uv,2));out.setAttribute("skinIndex",new TH.Uint16BufferAttribute(si,4));out.setAttribute("skinWeight",new TH.Float32BufferAttribute(sw,4));
  out.setIndex(idx);out.computeBoundingSphere();out.boundingSphere.radius*=1.6;
  out.userData.skinF=skinF;out.userData.numF=numF;out.userData.bind=BONES.map(n=>b[n].matrixWorld.clone());
  return out;
 });
}
// per player: shares positions/normals/skin weights with the base, owns its UVs (number cell) and colours (skin tone)
function playerGeometry(role,lod,visor,cell,skinHex){
 const key=`athp|${role}|${lod}|${visor?1:0}|${cell}|${skinHex}`;
 return RC.cache.geo(key,()=>{
  const b=baseGeometry(role,lod,visor),g=new TH.BufferGeometry();
  for(const k of["position","normal","skinIndex","skinWeight"])g.setAttribute(k,b.attributes[k]);g.setIndex(b.index);
  const uv=b.attributes.uv.array.slice(),nf=b.userData.numF,sf=b.userData.skinF,col=new Float32Array(nf.length*3),sc=new TH.Color(skinHex);
  const cx=cell%NUMC[0],cy=Math.floor(cell/NUMC[0]),r=[A.nums[0]+cx*128,A.nums[1]+cy*128,128,128];
  for(let i=0;i<nf.length;i++){if(nf[i]){const [a,c]=rectUV(r,.06+uv[i*2]*.88,.06+uv[i*2+1]*.88);uv[i*2]=a;uv[i*2+1]=c}
   if(sf[i]){col[i*3]=sc.r;col[i*3+1]=sc.g;col[i*3+2]=sc.b}else col[i*3]=col[i*3+1]=col[i*3+2]=1}
  g.setAttribute("uv",new TH.Float32BufferAttribute(uv,2));g.setAttribute("color",new TH.Float32BufferAttribute(col,3));
  g.boundingSphere=b.boundingSphere;g.userData.base=b;
  return g;
 });
}

// ---------- kit atlas painting ----------
function lum(h){const c=new TH.Color(h);return .2126*c.r+.7152*c.g+.0722*c.b}
function shade(h,f){const c=new TH.Color(h);if(f<0)c.multiplyScalar(1+f);else c.lerp(new TH.Color(1,1,1),f);return"#"+c.getHexString()}
function paintAtlas(k,N){
 const c=RC.canvas(N,N),x=c.getContext("2d"),s=N/1024;x.scale(s,s);
 const R=(r,col)=>{x.fillStyle=col;x.fillRect(r[0],r[1],r[2],r[3])};
 // jersey: body colour, darker side panels, collar trim, hem; fabric tone variation
 const J=A.jersey;R(J,k.jersey);
 x.fillStyle=shade(k.jersey,-.2);for(const u of[.25,.75]){x.fillRect(J[0]+u*J[2]-30,J[1],60,J[3])}
 x.fillStyle=k.trim;x.fillRect(J[0],J[1],J[2],18);x.fillStyle=k.away?k.pc:k.sc;x.fillRect(J[0],J[1]+18,J[2],7);
 x.fillStyle=shade(k.jersey,-.12);x.fillRect(J[0],J[1]+J[3]-14,J[2],14);
 for(let i=0;i<2500;i++){x.fillStyle=`rgba(${rnd(i)<.5?"0,0,0":"255,255,255"},.035)`;x.fillRect(J[0]+rnd(i*2)*J[2],J[1]+rnd(i*5)*J[3],2,2)}
 // number cells start as jersey colour; numbers are painted when assigned
 R(A.nums,k.jersey);
 // sleeves: stripes near the cuff
 const SL=A.sleeve;R(SL,k.jersey);x.fillStyle=k.trim;x.fillRect(SL[0],SL[1]+SL[3]*.62,SL[2],22);x.fillStyle=k.away?k.pc:k.sc;x.fillRect(SL[0],SL[1]+SL[3]*.62+30,SL[2],12);
 x.fillStyle=k.trim;x.fillRect(SL[0],SL[1]+SL[3]-16,SL[2],16);
 // pants: outer stripes (u = .25 is the outside of either leg)
 const PA=A.pants;R(PA,k.pants);const ps=k.away?k.sc:k.pc;x.fillStyle=ps;x.fillRect(PA[0]+PA[2]*.25-16,PA[1],32,PA[3]);x.fillStyle=k.trim===ps?"#ffffff":k.trim;x.fillRect(PA[0]+PA[2]*.25-26,PA[1],6,PA[3]);x.fillRect(PA[0]+PA[2]*.25+20,PA[1],6,PA[3]);
 // pelvis piece reuses the pants region; belt is dark
 R(A.helmet,k.helmet);R(A.pads,shade(k.jersey,-.06));
 // skin: near-white base so per-player vertex colour sets the tone; subtle pores/variation
 R(A.skin,"#ffffff");for(let i=0;i<1400;i++){x.fillStyle=`rgba(120,80,60,${.04+rnd(i*3)*.05})`;x.fillRect(A.skin[0]+rnd(i)*256,A.skin[1]+rnd(i*7)*256,2,2)}
 // face: brows, eyes, eye black; u=0/1 is the front (+z), v=1 is the top
 const F=A.face;R(F,"#ffffff");const fx=u=>F[0]+u*256,fy=v=>F[1]+(1-v)*256;
 for(const u of[.06,.94]){x.fillStyle="#2a1a12";x.beginPath();x.ellipse(fx(u),fy(.6),12,5,0,0,TAU);x.fill();
  x.fillStyle="#f4efe8";x.beginPath();x.ellipse(fx(u),fy(.53),11,6,0,0,TAU);x.fill();x.fillStyle="#2b1d14";x.beginPath();x.arc(fx(u),fy(.53),5,0,TAU);x.fill();
  x.fillStyle="rgba(10,10,10,.85)";x.fillRect(fx(u)-11,fy(.46),22,6)}
 x.fillStyle="#d9a8a0";x.fillRect(F[0],fy(.3),14,5);x.fillRect(F[0]+242,fy(.3),14,5);
 // socks: team colour with hoops
 const SO=A.socks;R(SO,k.socks);x.fillStyle="#ffffff";x.fillRect(SO[0],SO[1]+40,256,16);x.fillRect(SO[0],SO[1]+66,256,10);x.fillStyle=shade(k.socks,-.3);x.fillRect(SO[0],SO[1]+SO[3]-50,256,50);
 // decal: original team badge (first letter of the nickname in a ring)
 const D=A.decal;R(D,k.helmet);x.save();x.translate(D[0]+64,D[1]+64);x.fillStyle=k.sc;x.beginPath();x.arc(0,0,60,0,TAU);x.fill();x.fillStyle=k.pc;x.beginPath();x.arc(0,0,50,0,TAU);x.fill();
 x.fillStyle="#fff";x.font=FONT(70);x.textAlign="center";x.textBaseline="middle";x.fillText((GB.nick?GB.nick(k.t)[0]:"G"),0,4);x.restore();
 R(A.glove,k.glove);x.fillStyle=shade(k.glove,-.25);x.fillRect(A.glove[0],A.glove[1]+40,128,24);
 R(A.cleat,"#121316");x.fillStyle=k.away?k.sc:k.pc;x.fillRect(A.cleat[0],A.cleat[1]+20,128,10);
 R(A.mask,"#c9cfd6");R(A.dark,"#101114");R(A.stripe,k.sc);R(A.visor,"#151a22");R(A.trim,k.trim);
 return c;
}
function paintNumber(k,cell,num){
 const N=k.atlas.N,x=k.atlas.cx,s=N/1024,cx=cell%NUMC[0],cy=Math.floor(cell/NUMC[0]),px=(A.nums[0]+cx*128)*s,py=(A.nums[1]+cy*128)*s,w=128*s;
 x.save();x.setTransform(1,0,0,1,0,0);x.fillStyle=k.jersey;x.fillRect(px,py,w,w);
 const t=String(num),size=w*(t.length>1?.78:.9);x.font=FONT(size);x.textAlign="center";x.textBaseline="middle";x.lineJoin="round";
 x.lineWidth=size*.13;x.strokeStyle=k.trim;x.strokeText(t,px+w/2,py+w*.54);x.fillStyle=k.num;x.fillText(t,px+w/2,py+w*.54);x.restore();
 k.atlas.map.needsUpdate=true;
}
// normal + ORM atlases share the layout and depend only on the tier size (cached for every team)
function detailAtlases(N){
 return RC.cache.tex("athDetail|"+N,()=>{
  const nc=RC.canvas(N,N),nx=nc.getContext("2d"),s=N/1024;nx.fillStyle="rgb(128,128,255)";nx.fillRect(0,0,N,N);
  const tile=(r,src,rep)=>{const p=nx.createPattern(src,"repeat");nx.save();nx.beginPath();nx.rect(r[0]*s,r[1]*s,r[2]*s,r[3]*s);nx.clip();nx.translate(r[0]*s,r[1]*s);nx.scale(s*rep,s*rep);nx.fillStyle=p;nx.fillRect(0,0,r[2]/rep,r[3]/rep);nx.restore()};
  const knit=RC.pbr.knit(256),twill=RC.pbr.twill(256),paint=RC.pbr.paint(256);
  for(const r of["jersey","sleeve","nums"])tile(A[r],knit.normal,.35);tile(A.pads,twill.normal,.5);
  tile(A.pants,twill.normal,.6);tile(A.helmet,paint.normal,1);tile(A.stripe,paint.normal,1);tile(A.decal,paint.normal,1);
  // ribbed socks and pebbled gloves drawn directly
  const rib=RC.canvas(64,64),rx=rib.getContext("2d"),img=rx.createImageData(64,64);for(let j=0;j<64;j++)for(let i=0;i<64;i++){const o=(j*64+i)*4,v=Math.sin(i/64*TAU*8);img.data[o]=128+v*70;img.data[o+1]=128;img.data[o+2]=235;img.data[o+3]=255}rx.putImageData(img,0,0);tile(A.socks,rib,1);
  const peb=new Float32Array(64*64);for(let j=0;j<64;j++)for(let i=0;i<64;i++)peb[j*64+i]=RC.vnoise(i/3,j/3,21,4);tile(A.glove,RC.normalFromHeight(peb,64,64,.25),1);tile(A.cleat,RC.normalFromHeight(peb,64,64,1),1);
  const skn=new Float32Array(128*128);for(let j=0;j<128;j++)for(let i=0;i<128;i++)skn[j*128+i]=RC.fbm(i/128*16,j/128*16,16,9,3)*.6;const skN=RC.normalFromHeight(skn,128,128,.35);tile(A.skin,skN,1);tile(A.face,skN,1);
  // ORM
  const oc=RC.canvas(N,N),ox=oc.getContext("2d");
  for(const k in A){const [c,r,m]=ORM[k];ox.fillStyle=`rgb(${c*255|0},${r*255|0},${m*255|0})`;ox.fillRect(A[k][0]*s,A[k][1]*s,A[k][2]*s,A[k][3]*s)}
  // roughness variation: scuffs on the helmet, sheen bands in the knit
  ox.globalCompositeOperation="lighter";for(let i=0;i<400;i++){const r=A.helmet;ox.fillStyle="rgba(0,40,0,.5)";ox.fillRect((r[0]+rnd(i)*r[2])*s,(r[1]+rnd(i*3)*r[3])*s,(2+rnd(i*5)*14)*s,1.5*s)}
  ox.globalCompositeOperation="source-over";
  const nT=RC.texOf(nc,{}),oT=RC.texOf(oc,{});nT.userData.gbCached=oT.userData.gbCached=true;
  return{normal:nT,orm:oT,dispose(){nT.dispose();oT.dispose()}};
 });
}

// ---------- team material (one per kit) ----------
function kitMaterial(k,tier){
 if(k.mat)return k.mat;
 const N=tier.tex>=1024?1024:tier.tex>=512?1024:512,c=paintAtlas(k,N);
 const map=RC.texOf(c,{srgb:true});k.atlas={N,c,cx:c.getContext("2d"),map,cells:{},next:0};
 const det=detailAtlases(N);
 const o={map,normalMap:det.normal,normalScale:new TH.Vector2(.9,.9),roughnessMap:det.orm,metalnessMap:det.orm,roughness:1,metalness:1,
  vertexColors:true,envMapIntensity:1.15};
 // high tier: clearcoat lacquer on helmets (masked by the ORM red channel); lower tiers use the cheaper standard model
 const m=tier.coat?new TH.MeshPhysicalMaterial({...o,clearcoat:1,clearcoatMap:det.orm,clearcoatRoughness:.08}):new TH.MeshStandardMaterial(o);
 k.mat=m;return m;
}
function numberCell(k,num){const a=k.atlas;if(a.cells[num]!==undefined)return a.cells[num];const cell=a.next++%(NUMC[0]*NUMC[1]);
 for(const n in a.cells)if(a.cells[n]===cell)delete a.cells[n];a.cells[num]=cell;paintNumber(k,cell,num);return cell}
function disposeKit(k){if(k&&k.mat){k.mat.dispose();k.atlas.map.dispose();k.mat=null}}
function tint(k,colr,amt){if(k&&k.mat){k.mat.emissive.set(colr);k.mat.emissiveIntensity=amt}}

// ---------- rig: bones + one skinned mesh ----------
function rig(slot){
 const role=ROLE[slot],[gth,ht]=BUILD[role];
 const root=new TH.Object3D(),scale=new TH.Object3D();root.add(scale);scale.scale.setScalar(1.3*ht);
 const b=skeleton(role);scale.add(b.body);
 const r={slot,role,root,scaleNode:scale,...b,lod:-1,visor:["QB","WR","CB"].includes(role)&&slot%2===0};
 // sockets used for the ball
 r.ball=new TH.Object3D();r.ball.position.set(-.36*gth,.36,.2);r.ball.rotation.set(-.5,0,.25);b.chest.add(r.ball);
 r.handBall=new TH.Object3D();r.handBall.position.set(0,-.06,.06);b.handR.add(r.handBall);
 const g0=baseGeometry(role,0,r.visor),mesh=new TH.SkinnedMesh(g0,null);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=true;
 scale.add(mesh);root.updateMatrixWorld(true);
 const bones=BONES.map(n=>b[n]);
 // bind inverses from the rest pose, in mesh space
 const inv=g0.userData.bind.map(m=>m.clone().invert());
 mesh.bind(new TH.Skeleton(bones,inv),new TH.Matrix4());
 r.mesh=mesh;r.bones=bones;
 return r;
}
function dress(r,k,num,skinIdx,lod,tier){
 const m=kitMaterial(k,tier),cell=numberCell(k,num),g=playerGeometry(r.role,lod,r.visor,cell,SKIN[skinIdx%SKIN.length]);
 r.mesh.geometry=g;r.mesh.material=m;r.lod=lod;r.cell=cell;
}
// ---------- asset authoring: builds the original sideline-athlete model + animation clips for export as GLB ----------
function authorAsset(){
 const role="LB",b=skeleton(role),root=new TH.Object3D();root.name="gb_athlete";const scale=new TH.Object3D();scale.name="rig";scale.scale.setScalar(1.3);root.add(scale);scale.add(b.body);
 const g0=baseGeometry(role,1,false),g=new TH.BufferGeometry();for(const k of["position","normal","skinIndex","skinWeight"])g.setAttribute(k,g0.attributes[k].clone());g.setIndex(g0.index.clone());
 // number cell 0, neutral mid skin tone in the vertex colours (the game re-tints per team through the kit material)
 const pg=playerGeometry(role,1,false,0,SKIN[2]);g.setAttribute("uv",pg.attributes.uv.clone());g.setAttribute("color",pg.attributes.color.clone());
 const mesh=new TH.SkinnedMesh(g,new TH.MeshStandardMaterial({color:0xffffff,roughness:.7,vertexColors:true,name:"kit_atlas"}));mesh.name="athlete_mesh";scale.add(mesh);
 root.updateMatrixWorld(true);mesh.bind(new TH.Skeleton(BONES.map(n=>b[n]),g0.userData.bind.map(m=>m.clone().invert())),new TH.Matrix4());
 const Q=(x,y,z)=>new TH.Quaternion().setFromEuler(new TH.Euler(x,y,z)).toArray();
 const clip=(name,dur,n,f)=>{const times=[...Array(n+1).keys()].map(i=>i/n*dur),tr={};
  for(const t of times){const p=f(t/dur*TAU);for(const k in p){(tr[k]=tr[k]||[]).push(...p[k])}}
  return new TH.AnimationClip(name,dur,Object.entries(tr).map(([k,v])=>k.endsWith(".position")?new TH.VectorKeyframeTrack(k,times,v):new TH.QuaternionKeyframeTrack(k,times,v)))};
 const idle=clip("idle",2.4,16,a=>({"body.position":[Math.sin(a)*.03,1-.01*(1+Math.cos(2*a)),0],"spine.quaternion":Q(.04+.02*Math.sin(2*a),.05*Math.sin(a),0),"head.quaternion":Q(.05,.25*Math.sin(a),0),
  "shL.quaternion":Q(-.1,0,.18+.03*Math.sin(2*a)),"shR.quaternion":Q(-.1,0,-.18-.03*Math.sin(2*a)),"elL.quaternion":Q(-.4,0,0),"elR.quaternion":Q(-.4,0,0),
  "hipL.quaternion":Q(-.05,0,.06),"hipR.quaternion":Q(-.05,0,-.06),"knL.quaternion":Q(.08,0,0),"knR.quaternion":Q(.08,0,0)}));
 const cheer=clip("cheer",.9,12,a=>{const u=.5+.5*Math.sin(a);return{"body.position":[0,1+.08*Math.max(0,Math.sin(a)),0],"spine.quaternion":Q(-.12,0,0),"head.quaternion":Q(-.25,0,0),
  "shL.quaternion":Q(-2.6-.3*u,0,.35),"shR.quaternion":Q(-2.6-.3*u,0,-.35),"elL.quaternion":Q(-.3*u,0,0),"elR.quaternion":Q(-.3*u,0,0),
  "hipL.quaternion":Q(0,0,.08),"hipR.quaternion":Q(0,0,-.08),"knL.quaternion":Q(.1*u,0,0),"knR.quaternion":Q(.1*u,0,0)}});
 return{root,clips:[idle,cheer]};
}
GB.athlete={authorAsset,ROLE,BUILD,SKIN,BONES,rig,dress,kitMaterial,disposeKit,tint,baseGeometry,skeleton,
 stats:()=>{const g=baseGeometry("OL",0,false),l=baseGeometry("OL",1,false);return{hiTris:g.index.count/3,loTris:l.index.count/3,hiVerts:g.attributes.position.count,loVerts:l.attributes.position.count}}};
})();
