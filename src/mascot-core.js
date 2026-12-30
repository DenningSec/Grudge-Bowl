// mascot-core.js: loads, draws and rigs the 32 Grudge Bowl mascot fighters. Original code written for Grudge Bowl.
//  GB.mascots.load(id)            -> Promise<true|false>   decodes one mascot (only when a team is picked)
//  GB.mascots.make(team,idx)      -> {root,joints,height,clips,face,blink,look,fist,post,sockets,meta} or null
// Every joint is at identity in the rest pose (arms down, legs straight, facing +Z, left = +X, metres, feet at y=0),
// so one pose fits every body. Shapes, textures, skeletons (mascots/*.glb), characters (mascot-meta) and
// animation clips (mascot-clips.js) are separate files; see pipeline/README.md.
"use strict";
(function(){
const TH=window.THREE;if(!TH)return;const GB=window.GB=window.GB||{};
const V3=TH.Vector3,Q=TH.Quaternion;
const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};

// ---------- GLB (quantized geometry, WebP textures) ----------
async function parse(buf){
 const dv=new DataView(buf);if(dv.getUint32(0,true)!==0x46546C67)throw new Error("not a GLB");
 const jl=dv.getUint32(12,true),js=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),base=28+jl;
 const acc=i=>{const a=js.accessors[i],v=js.bufferViews[a.bufferView],n=NC[a.type],T=CT[a.componentType],st=v.byteStride||n*T.BYTES_PER_ELEMENT,off=base+(v.byteOffset||0)+(a.byteOffset||0),k=st/T.BYTES_PER_ELEMENT;
  const arr=new T(buf.slice(off,off+st*a.count));if(k===n)return new TH.BufferAttribute(arr,n,!!a.normalized);
  return new TH.InterleavedBufferAttribute(new TH.InterleavedBuffer(arr,k),n,0,!!a.normalized)};
 const images=await Promise.all(js.images.map(async im=>{const v=js.bufferViews[im.bufferView];return createImageBitmap(new Blob([new Uint8Array(buf,base+v.byteOffset,v.byteLength)],{type:im.mimeType}),{premultiplyAlpha:"none",colorSpaceConversion:"none"})}));
 const prims=js.meshes[0].primitives.map(p=>{const g=new TH.BufferGeometry(),A=p.attributes;
  g.setAttribute("position",acc(A.POSITION));g.setAttribute("normal",acc(A.NORMAL));g.setAttribute("uv",acc(A.TEXCOORD_0));g.setAttribute("skinIndex",acc(A.JOINTS_0));g.setAttribute("skinWeight",acc(A.WEIGHTS_0));
  if(A._COMB!==undefined){const cb=acc(A._COMB);cb.normalized=true;g.setAttribute("aComb",cb);const k=acc(A._KIND);k.normalized=false;g.setAttribute("aKind",k)}g.setIndex(acc(p.indices));return g});
 const sk=js.skins[0],ib=acc(sk.inverseBindMatrices).array;
 return{js,images,prims,nodes:js.nodes,inv:sk.joints.map((_,k)=>new TH.Matrix4().fromArray(ib,k*16)),nj:sk.joints.length,meta:js.extras.meta};
}

// ---------- compact pack (pipeline/pack.py): triangles walked edge by edge, predicted vertices, gzip ----------
async function gunzip(u8){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())}
async function unpack(u8){
 const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),hl=dv.getUint32(4,true),gl=dv.getUint32(8,true),h=JSON.parse(new TextDecoder().decode(u8.subarray(12,12+hl)));
 let o=12+hl+gl;const ims=h.images.map(n=>{const b=new Blob([u8.subarray(o,o+n)],{type:"image/webp"});o+=n;return createImageBitmap(b,{premultiplyAlpha:"none",colorSpaceConversion:"none"})});
 const b=await gunzip(u8.subarray(12+hl,12+hl+gl)),images=await Promise.all(ims);let p=0;
 const u1=n=>{const a=b.subarray(p,p+n);p+=n;return a},u2=n=>{const a=u1(n),c=u1(n),r=new Uint16Array(n);for(let i=0;i<n;i++)r[i]=a[i]|c[i]<<8;return r};
 const prims=h.prims.map((q,pi)=>{
  const nv=q.v,nt=q.t,ops=u1(nt),refs=u2(q.r),ix=nv>65535?new Uint32Array(nt*3):new Uint16Array(nt*3),A=new Int32Array(nv),B=new Int32Array(nv),C=new Int32Array(nv),f=new Int32Array(96);
  let hd=0,cnt=0,r=0;const push=(x,y,z)=>{const k=(hd++&31)*3;f[k]=x;f[k+1]=y;f[k+2]=z};
  for(let t=0;t<nt;t++){const op=ops[t];let x,y,z;
   if(op===255){const T=[0,0,0];for(let k=0;k<3;k++){const d=refs[r++];if(d)T[k]=cnt-d;else{A[cnt]=B[cnt]=C[cnt]=cnt-1;T[k]=cnt++}}[x,y,z]=T;push(x,y,z);push(y,z,x);push(z,x,y)}
   else{const k=((hd-1-(op>>1))&31)*3;y=f[k];x=f[k+1];if(op&1)z=cnt-1-refs[r++];else{A[cnt]=x;B[cnt]=y;C[cnt]=f[k+2];z=cnt++}push(y,z,x);push(z,x,y)}
   ix[t*3]=x;ix[t*3+1]=y;ix[t*3+2]=z}
  const uz=v=>v&1?-(v+1>>1):v>>1,para=()=>{const d=u2(nv),v=new Int32Array(nv);for(let i=0;i<nv;i++)v[i]=uz(d[i])+(A[i]<0?0:v[A[i]]+v[B[i]]-v[C[i]]);return v},near=avg=>{const d=u1(nv),v=new Uint8Array(nv);for(let i=0;i<nv;i++)v[i]=uz(d[i])+(A[i]<0?0:avg?v[A[i]]+v[B[i]]>>1:v[A[i]]);return v};
  const g=new TH.BufferGeometry(),pos=new Int16Array(nv*4),uv=new Uint16Array(nv*2),nr=new Int8Array(nv*4),S=1<<16-h.pb;
  for(let k=0;k<3;k++){const v=para();for(let i=0;i<nv;i++)pos[i*4+k]=Math.min(32767,v[i]*S-32768)}
  for(let k=0;k<2;k++){const v=para(),m=65535/((1<<h.ub)-1);for(let i=0;i<nv;i++)uv[i*2+k]=v[i]*m}
  const oct=(X,Y,c,out)=>{for(let i=0;i<nv;i++){let x=(X[i]-c)/(c-1),y=(Y[i]-c)/(c-1),z=1-Math.abs(x)-Math.abs(y);if(z<0){const t=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(x))*(y<0?-1:1);x=t}const l=127/Math.hypot(x,y,z);out[i*4]=x*l;out[i*4+1]=y*l;out[i*4+2]=z*l}};
  oct(near(1),near(1),64,nr);const ji=new Uint8Array(nv*4),jw=new Uint8Array(nv*4),bA=(a,n,s,z)=>{const I=new TH.InterleavedBuffer(a,s);return new TH.InterleavedBufferAttribute(I,n,0,z)};
  if(!pi){const J=[near(),near(),near(),near()],W=[near(),near(),near()];for(let i=0;i<nv;i++){let s=31,e=255,b=0;for(let k=0;k<4;k++){const w=k<3?W[k][i]:s;s-=w;const j=J[k][i],v=Math.round(w*255/31);ji[i*4+k]=j===255?0:j;jw[i*4+k]=v;e-=v;if(v>jw[i*4+b])b=k}jw[i*4+b]+=e}
   const cb=new Int8Array(nv*4),X=near(),Y=near(),L=near(),K=near(),T=near(),kd=new Uint8Array(nv*4);oct(X,Y,16,cb);for(let i=0;i<nv;i++){cb[i*4+3]=L[i];kd[i*4]=K[i];kd[i*4+1]=T[i]*255/31}
   g.setAttribute("aComb",new TH.BufferAttribute(cb,4,true));g.setAttribute("aKind",new TH.BufferAttribute(kd,4))}
  else{const J=near();for(let i=0;i<nv;i++){ji[i*4]=J[i];jw[i*4]=255}}
  g.setAttribute("position",bA(pos,3,4,true));g.setAttribute("normal",bA(nr,3,4,true));g.setAttribute("uv",new TH.BufferAttribute(uv,2,true));g.setAttribute("skinIndex",new TH.BufferAttribute(ji,4));g.setAttribute("skinWeight",new TH.BufferAttribute(jw,4,true));g.setIndex(new TH.BufferAttribute(ix,1));return g});
 const nj=h.names.length,ib=new Float32Array(b.slice(p,p+nj*64).buffer),nodes=h.names.map((n,i)=>({name:n,translation:h.rest[i],children:[]}));h.parents.forEach((q,i)=>{if(q>=0)nodes[q].children.push(i)});
 return{images,prims,nodes,nj,inv:nodes.map((_,k)=>new TH.Matrix4().fromArray(ib,k*16)),meta:h.meta}}

// ---------- shared detail texture: R leather cells, G knit, B strands, A pores ----------
let DT=null;
function detailTex(){if(DT)return DT;const S=256,d=new Uint8Array(S*S*4);let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const pt=n=>Array.from({length:n*n},(_,i)=>[(i%n+R())/n,(Math.floor(i/n)+R())/n]);
 const wor=(P,n,u,v)=>{let a=9,b=9;const ci=Math.floor(u*n),cj=Math.floor(v*n);for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const ii=(ci+i+n)%n,jj=(cj+j+n)%n,p=P[jj*n+ii];let dx=Math.abs(p[0]-u),dy=Math.abs(p[1]-v);dx=Math.min(dx,1-dx);dy=Math.min(dy,1-dy);const q=Math.hypot(dx,dy)*n;if(q<a){b=a;a=q}else if(q<b)b=q}return[a,b]};
 const P1=pt(22),P2=pt(40);const st=new Float32Array(S*S);for(let k=0;k<2600;k++){let x=R()*S,y=R()*S;const l=20+R()*40,h=R();for(let i=0;i<l;i++){st[((y+i|0)%S)*S+((x+Math.sin(i*.12+h*6)*1.5+S|0)%S)]=h}}
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const u=i/S,v=j/S,o=(j*S+i)*4,a=wor(P1,22,u,v),b=wor(P2,40,u,v);
  d[o]=255*Math.min(1,(a[1]-a[0])*1.7);const kx=(i%8)/8,ky=((j+(Math.floor(i/8)%2)*4)%8)/8;d[o+1]=255*Math.max(0,1-Math.hypot((kx-.5)*1.5,(ky-.5)*2)*1.25);d[o+2]=255*st[j*S+i];d[o+3]=255*Math.min(1,b[0]*1.25)}
 DT=new TH.DataTexture(d,S,S,TH.RGBAFormat);DT.wrapS=DT.wrapT=TH.RepeatWrapping;DT.generateMipmaps=true;DT.minFilter=TH.LinearMipmapLinearFilter;DT.magFilter=TH.LinearFilter;DT.anisotropy=4;DT.needsUpdate=true;return DT}

// ---------- materials ----------
// cheaper lighting: one environment lookup for rough parts, a second only for metal and gloss, and a short highlight formula
const LITE=`#include <lights_physical_pars_fragment>
void RE_LiteD(const in IncidentLight l,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){vec3 i=saturate(dot(g.normal,l.direction))*l.color;r.directDiffuse+=i*RECIPROCAL_PI*m.diffuseColor;
 {vec3 h=normalize(l.direction+g.viewDir);float a=m.roughness*m.roughness,a2=a*a,n=saturate(dot(g.normal,h)),k=saturate(dot(l.direction,h)),d=n*n*(a2-1.)+1.;r.directSpecular+=i*m.specularColor*(a2/(d*d*max(.1,k*k)*(m.roughness+.5)*4.*PI));}}
void RE_LiteS(const in vec3 radiance,const in vec3 irr,const in vec3 cc,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){r.indirectSpecular+=radiance*EnvironmentBRDF(g.normal,g.viewDir,m.specularColor,m.specularF90,m.roughness);r.indirectDiffuse+=m.diffuseColor*irr*(RECIPROCAL_PI*.95);}
#undef RE_Direct
#undef RE_IndirectSpecular
#define RE_Direct RE_LiteD
#define RE_IndirectSpecular RE_LiteS`,LITEM=`
#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_CUBE_UV)
 iblIrradiance+=getIBLIrradiance(geometry.normal);if(SPEC)radiance+=getIBLRadiance(geometry.viewDir,geometry.normal,material.roughness);else radiance+=iblIrradiance*RECIPROCAL_PI;
#endif`;
const lite=(f,spec)=>f.replace("#include <lights_physical_pars_fragment>",LITE).replace("#include <lights_fragment_maps>",LITEM.replace("SPEC",spec));
const VS_P="attribute vec4 aComb;attribute vec4 aKind;varying float vKind;varying float vTip;varying float vFur;varying vec3 vRest;varying vec3 vRN;\n";
// far: the version for full-body shots and for Low, without the fine weave, leather and pore bumps that only a close-up shows
function surface(maps,far,flat){
 const m=new TH[far?"MeshStandardMaterial":"MeshPhysicalMaterial"]({map:maps[0],normalMap:flat?null:maps[1],roughnessMap:maps[2],metalnessMap:maps[2],roughness:1,metalness:1,side:TH.DoubleSide,envMapIntensity:.9});
 m.normalScale=new TH.Vector2(1,1);
 m.onBeforeCompile=s=>{s.uniforms.uDet={value:detailTex()};
  s.vertexShader=VS_P+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvKind=aKind.x;vTip=aKind.y/255.;vFur=max(aComb.w,0.);vRest=(bindMatrix*vec4(position,1.)).xyz;vRN=normal;");
  s.fragmentShader="varying float vKind;varying float vTip;varying float vFur;varying vec3 vRest;varying vec3 vRN;uniform sampler2D uDet;float gK;float gAO;bool isK(float k){return abs(gK-k)<.5;}\n"+
   "vec4 tri3(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=(w.x+w.y+w.z);return texture2D(uDet,p.zy)*w.x+texture2D(uDet,p.xz)*w.y+texture2D(uDet,p.xy)*w.z;}\n"+
   "vec3 bumpN(vec3 N,vec3 P,float h){vec3 sx=dFdx(P),sy=dFdy(P);vec3 r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1);vec2 dh=vec2(dFdx(h),dFdy(h));vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*N-g);}\n"+
   (far?lite(s.fragmentShader,"metalnessFactor>.04||material.roughness<.45"):s.fragmentShader)
   .replace("#include <map_fragment>","#include <map_fragment>\ngK=floor(vKind+.5);bool blade=vTip>0.001;if((isK(1.)||isK(5.))&&vFur<.001&&vTip>0.)diffuseColor.rgb*=mix(.55,1.3,vTip);")
   .replace("#include <roughnessmap_fragment>","float roughnessFactor=roughness;vec4 texelRoughness=texture2D(roughnessMap,vUv);roughnessFactor*=texelRoughness.g;gAO=texelRoughness.r;")
   .replace("#include <metalnessmap_fragment>","float metalnessFactor=metalness*texture2D(metalnessMap,vUv).b;float gGlow=0.;if(isK(12.)){gGlow=metalnessFactor;metalnessFactor=0.;}")
   .replace("#include <normal_fragment_maps>",far?"#include <normal_fragment_maps>":`#include <normal_fragment_maps>
    {vec3 rn=normalize(vRN);float h=0.;vec3 P=-vViewPosition;
     if(isK(2.)){h=tri3(vRest*9.5,rn).g*.0011;}
     else if(isK(3.)||isK(9.)){h=tri3(vRest*(isK(3.)?5.5:3.),rn).r*(isK(3.)?.0009:.00012);}
     else if(isK(0.)||isK(12.)){h=tri3(vRest*11.,rn).a*.00035;}
     else if(isK(8.)){h=tri3(vRest*26.,rn).g*.0006;}
     else if(isK(1.)||isK(5.)){h=tri3(vRest*7.,rn).b*.0009;}
     else if(isK(4.)){h=tri3(vRest*2.2,rn).r*.00015;}
     else if(isK(6.)){h=tri3(vRest*vec3(4.,4.,4.),rn).b*.0005;}
     float dist=length(vViewPosition);normal=bumpN(normal,P,h*smoothstep(9.,2.,dist));}`)
   .replace("#include <aomap_fragment>",`{float ao=gAO;float nv=saturate(dot(geometry.normal,geometry.viewDir));
     reflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=mix(1.,ao,.55);reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directSpecular*=mix(1.,ao,.7);
     float rim=pow(1.-nv,3.);vec3 lit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
     if(isK(1.)||isK(5.))reflectedLight.directDiffuse+=lit*rim*1.6+diffuseColor.rgb*rim*.05*ao;
     if(isK(0.)){reflectedLight.directDiffuse+=lit*vec3(.32,.07,.03)*(rim+.35);}
     if(isK(2.)||isK(8.))reflectedLight.directDiffuse+=lit*rim*.7;
     if(isK(12.)){totalEmissiveRadiance+=vec3(.3,.75,1.)*gGlow*1.5;reflectedLight.directDiffuse+=lit*vec3(.1,.2,.4)*(rim*.6+.12);}
     if(isK(10.))totalEmissiveRadiance+=diffuseColor.rgb*3.2;}`)};
 m.customProgramCacheKey=()=>"gbmascot2"+(far?"f":"n");return m}
function shellMat(map,orm,scale){
 const m=new TH.MeshStandardMaterial({map,roughness:.85,metalness:0,envMapIntensity:.7});m.alphaToCoverage=true;m.blending=TH.CustomBlending;m.blendSrc=TH.OneFactor;m.blendDst=TH.ZeroFactor;m.blendSrcAlpha=TH.ZeroFactor;m.blendDstAlpha=TH.OneFactor;
 m.onBeforeCompile=s=>{s.uniforms.uSc={value:scale};s.uniforms.uORM={value:orm};
  s.vertexShader="attribute vec4 aComb;attribute float aLayer;varying float vL;varying float vFur;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n{vL=aLayer;vFur=max(aComb.w,0.);float L=vFur*.12;vec3 o=normal*aLayer*.6+aComb.xyz*aLayer*aLayer*1.25+vec3(0.,-.18,0.)*aLayer*aLayer;transformed+=o*L/bindScale();}")
   .replace("void main() {","float bindScale(){return length(bindMatrix[0].xyz);}\nvoid main() {");
  s.fragmentShader="float gA=1.;varying float vL;varying float vFur;uniform float uSc;uniform sampler2D uORM;float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n"+lite(s.fragmentShader,"false")
   .replace("#include <map_fragment>",`#include <map_fragment>
    if(vFur<.02)discard;{vec2 fw=fwidth(vUv*uSc);float lod=exp2(max(0.,ceil(log2(max(fw.x,fw.y)*1.7))));vec2 g=vUv*uSc/lod;g+=.55*vec2(sin(g.y*.83+1.7*sin(g.x*.31)),sin(g.x*.71+1.9*sin(g.y*.27)));g.x+=.5*mod(floor(g.y),2.);vec2 c=floor(g),f=fract(g)-.5;float r=h2(c),r2=h2(c+7.7);vec2 o=(vec2(r2,h2(c+3.1))-.5)*.75;float len=.45+.55*r;float d=length(f-o)*2.;float wd=1.5*(1.-vL/len);float aw=max(fwidth(d),.0001);gA=clamp((wd-d)/aw+.5,0.,1.);if(vL>len||gA<.12)discard;float sh=smoothstep(.02,.14,vFur);diffuseColor.rgb*=mix(mix(.86,.6,sh),mix(1.02,1.04,sh),vL)*(.8+.4*r2);}`)
   .replace("#include <dithering_fragment>","#include <dithering_fragment>\ngl_FragColor.a=gA;")
   .replace("#include <aomap_fragment>",`{float ao=texture2D(uORM,vUv).r*mix(.55,1.,vL);float nv=saturate(dot(geometry.normal,geometry.viewDir)),rim=pow(1.-nv,3.);reflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=mix(1.,ao,.6);reflectedLight.directSpecular*=.25;reflectedLight.indirectSpecular*=.3*ao;reflectedLight.directDiffuse+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*rim*1.4;}`)};
 m.customProgramCacheKey=()=>"gbshell2";return m}
function eyeTex(e){
 const S=256,c=document.createElement("canvas");c.width=c.height=S;const x=c.getContext("2d"),C=S/2;const R=(a)=>a*C; // radius 1 = 112 degrees from the front
 x.fillStyle=e.sclera||"#efe9e0";x.fillRect(0,0,S,S);const g0=x.createRadialGradient(C,C,R(.3),C,C,R(.75));g0.addColorStop(0,"rgba(120,40,30,0)");g0.addColorStop(1,e.edge||"rgba(110,40,30,.75)");x.fillStyle=g0;x.fillRect(0,0,S,S);
 const ir=R(e.size||.3);let s=5;const rn=()=>(s=(s*16807)%2147483647)/2147483647;
 x.save();x.beginPath();x.arc(C,C,ir,0,7);x.clip();const g=x.createRadialGradient(C,C,ir*.15,C,C,ir);g.addColorStop(0,e.inner||"#ffe9a0");g.addColorStop(.55,e.iris||"#e2a21c");g.addColorStop(.88,e.outer||"#7a3f08");g.addColorStop(1,"#0c0805");x.fillStyle=g;x.fillRect(0,0,S,S);
 for(let i=0;i<170;i++){const a=rn()*6.283,l=.35+rn()*.6;x.strokeStyle=rn()<.5?"rgba(255,245,200,.22)":"rgba(30,12,0,.28)";x.lineWidth=.8+rn();x.beginPath();x.moveTo(C+Math.cos(a)*ir*.25,C+Math.sin(a)*ir*.25);x.lineTo(C+Math.cos(a)*ir*l,C+Math.sin(a)*ir*l);x.stroke()}x.restore();
 x.fillStyle="#050304";x.beginPath();if(e.pupil==="slit")x.ellipse(C,C,ir*.17,ir*.72,0,0,7);else if(e.pupil==="bar")x.ellipse(C,C,ir*.72,ir*.24,0,0,7);else x.arc(C,C,ir*(e.ps||.42),0,7);x.fill();
 const t=new TH.CanvasTexture(c);t.encoding=TH.sRGBEncoding;t.anisotropy=4;return t}
function eyeMat(e){const t=eyeTex(e);const o={map:t,roughness:.22,metalness:0,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.3,emissive:new TH.Color(1,1,1),emissiveMap:t,emissiveIntensity:e.glow||.12};return new TH.MeshPhysicalMaterial(o)}

// ---------- registry ----------
const DATA=GB.mascotData=GB.mascotData||{},READY={},WAIT={};
const dir=(()=>{const s=document.currentScript&&document.currentScript.src||"";return s.slice(0,s.lastIndexOf("/")+1)})();
function script(src){return new Promise(r=>{const s=document.createElement("script");s.src=src;s.onload=()=>r(true);s.onerror=()=>r(false);document.head.appendChild(s)})}
// base64 text stays as delivered; decoded characters are kept for the last four asked for, then freed
const RECENT=[];
function keep(id){const i=RECENT.indexOf(id);if(i>=0)RECENT.splice(i,1);RECENT.push(id);while(RECENT.length>4){const o=RECENT.shift(),A=READY[o];delete READY[o];WAIT[o]=null;if(!A)continue;for(const g of A.prims)g.dispose();for(const k in A.lod)A.lod[k].dispose();if(A.shell)A.shell.dispose();for(const m of A.images)m.close&&m.close()}}
function load(id){if(READY[id])keep(id);return WAIT[id]||(WAIT[id]=(async()=>{try{
  if(!DATA[id])await script(dir+"mascots/"+id+".js");if(!DATA[id]){WAIT[id]=null;return false}
  let d=DATA[id];if(typeof d==="string"){const bin=atob(d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);d=u}
  d=d instanceof Uint8Array?d:new Uint8Array(d);READY[id]=await(d[0]===71&&d[1]===66?unpack(d):parse(d.buffer));keep(id);return true}catch(e){console.warn("Mascot "+id+" could not be loaded:",e);WAIT[id]=null;return false}})())}

// size of the skull and of the torso in metres, measured once on the sculpt, so that punches land on the surface
function measureDims(A,D){
 const g=A.prims[0],p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,k=g.attributes.aKind,ix=n=>A.nodes.findIndex(q=>q.name===n),H=ix("head"),v=new V3();
 const W={};const at=i=>{if(W[i])return W[i];const n=A.nodes[i],q=A.nodes.findIndex(m=>m.children&&m.children.includes(i)),o=new V3().fromArray(n.translation);return W[i]=q<0?o:o.add(at(q))};
 const h=at(H),c=at(ix("chest")),nk=at(ix("neck")),R=[],Z=[],y0=c.y+(nk.y-c.y)*.45;
 for(let i=0;i<p.count;i+=2){if(k.getY(i)>0)continue;v.fromBufferAttribute(p,i).applyMatrix4(D);const j=si.getX(i),q=si.getY(i),w=(j===H?sw.getX(i):0)+(q===H?sw.getY(i):0);if(w>.6)R.push(Math.hypot(v.x-h.x,v.z-h.z-.03));if(Math.abs(v.y-y0)<.05&&Math.abs(v.x)<.1&&v.z>c.z)Z.push(v.z-c.z)}
 R.sort((a,b)=>a-b);Z.sort((a,b)=>a-b);return{headR:Math.min(.32,Math.max(.12,R[R.length*.7|0]||.15)),chestR:Math.min(.5,Math.max(.12,Z[Z.length*.8|0]||.2))}}
// Low quality: fewer locks and feathers (a lock shares one texture coordinate, so whole locks go), nothing else changes
// asked for before it was decoded (first visit, or freed since): the show uses its stand-in, then swaps once this one is ready
function late(id){if(DATA[id])load(id).then(ok=>ok&&setTimeout(()=>{const S=GB.show3d&&GB.show3d.state&&GB.show3d.state();if(S&&S.key&&S.key.split("|").includes(id)&&S.rigs&&S.rigs.some(g=>g.r&&g.r.setFace)){S.key="";S.onReady&&S.onReady()}},0))}
const FAR=.8;
// full-body shots draw a lighter index list over the same vertices: the flattest edges are collapsed first, locks and feathers included, so none go missing
function lodGeo(A,max){const L=A.lod=A.lod||{},g=A.prims[0];if(g.index.count/3<=max)return g;if(L[max])return L[max];const P=g.attributes.position,N=g.attributes.position.count,J=g.attributes.skinIndex,x=new Float32Array(N*3);for(let i=0;i<N;i++){x[i*3]=P.getX(i);x[i*3+1]=P.getY(i);x[i*3+2]=P.getZ(i)}
 const G=new Int32Array(N),H=new Map();for(let i=0;i<N;i++){const k=((x[i*3]*32767+32768|0)*65536+(x[i*3+1]*32767+32768|0))*65536+(x[i*3+2]*32767+32768|0),h=H.get(k);if(h===undefined){H.set(k,i);G[i]=i}else G[i]=h}
 let ix=Array.from(g.index.array);const Q=new Float64Array(N*10);
 const nr=(a,b,c,o)=>{const ux=x[b*3]-x[a*3],uy=x[b*3+1]-x[a*3+1],uz=x[b*3+2]-x[a*3+2],vx=x[c*3]-x[a*3],vy=x[c*3+1]-x[a*3+1],vz=x[c*3+2]-x[a*3+2];o[0]=uy*vz-uz*vy;o[1]=uz*vx-ux*vz;o[2]=ux*vy-uy*vx;return o};
 const n=[0,0,0],m=[0,0,0];for(let i=0;i<ix.length;i+=3){nr(ix[i],ix[i+1],ix[i+2],n);const l=Math.hypot(...n)||1e-12,a=n[0]/l,b=n[1]/l,c=n[2]/l,v=ix[i]*3,d=-(a*x[v]+b*x[v+1]+c*x[v+2]),q=[a*a,a*b,a*c,a*d,b*b,b*c,b*d,c*c,c*d,d*d];for(let k=0;k<3;k++)for(let e=0;e<10;e++)Q[G[ix[i+k]]*10+e]+=q[e]*l}
 // an open edge gets a wall at right angles to its surface, so hems and lock outlines hold
 const E=new Map();for(let i=0;i<ix.length;i+=3)for(let e=0;e<3;e++){const a=G[ix[i+e]],b=G[ix[i+(e+1)%3]],k=a<b?a*N+b:b*N+a;E.set(k,E.has(k)?-1:i*3+e)}
 for(const q of E.values()){if(q<0)continue;const i=q/3|0,e=q%3,a=ix[i+e],b=ix[i+(e+1)%3];nr(ix[i],ix[i+1],ix[i+2],n);const X=x[b*3]-x[a*3],Y=x[b*3+1]-x[a*3+1],Z=x[b*3+2]-x[a*3+2],l2=X*X+Y*Y+Z*Z;let A1=n[1]*Z-n[2]*Y,B1=n[2]*X-n[0]*Z,C1=n[0]*Y-n[1]*X;const l=Math.hypot(A1,B1,C1)||1e-12;A1/=l;B1/=l;C1/=l;const d=-(A1*x[a*3]+B1*x[a*3+1]+C1*x[a*3+2]),t=[A1*A1,A1*B1,A1*C1,A1*d,B1*B1,B1*C1,B1*d,C1*C1,C1*d,d*d];for(const v of[a,b])for(let f=0;f<10;f++)Q[G[v]*10+f]+=t[f]*l2*2}
 const err=(a,b)=>{const X=x[b*3],Y=x[b*3+1],Z=x[b*3+2],o=a*10;return Q[o]*X*X+2*Q[o+1]*X*Y+2*Q[o+2]*X*Z+2*Q[o+3]*X+Q[o+4]*Y*Y+2*Q[o+5]*Y*Z+2*Q[o+6]*Y+Q[o+7]*Z*Z+2*Q[o+8]*Z+Q[o+9]};
 for(let pass=0;pass<18&&ix.length/3>max;pass++){const nt=ix.length/3,st=new Int32Array(N+1);for(const v of ix)st[G[v]+1]++;for(let i=0;i<N;i++)st[i+1]+=st[i];const at=st.slice(),ad=new Int32Array(ix.length);for(let i=0;i<ix.length;i++)ad[at[G[ix[i]]]++]=i/3|0;
  const C=[];for(let v=0;v<N;v++){if(st[v]===st[v+1])continue;let best=1e9,bt=-1;const cnt=new Map();for(let k=st[v];k<st[v+1];k++)for(let e=0;e<3;e++){const u=G[ix[ad[k]*3+e]];if(u!==v)cnt.set(u,(cnt.get(u)||0)+1)}
   let edge=0;for(const c of cnt.values())if(c!==2)edge++;for(const [u,c] of cnt){if(edge&&c===2)continue;const w=(err(v,u)+1e-12)*(J.getX(u)===J.getX(v)?1:4);if(w<best){best=w;bt=u}}if(bt>=0&&(!edge||edge===2))C.push([best,v,bt])}
  C.sort((a,b)=>a[0]-b[0]);const lock=new Uint8Array(N),to=new Int32Array(N).fill(-1);let left=nt;const lim=C.length*.45;
  for(let c=0;c<lim&&left>max;c++){const [,v,u]=C[c];if(lock[v]||lock[u])continue;let ok=true,gone=0;const mp=new Map();
   for(let k=st[v];k<st[v+1];k++){const t=ad[k]*3;let a=-1,b=-1;for(let e=0;e<3;e++){const w=ix[t+e];if(G[w]===v)a=w;else if(G[w]===u)b=w}if(b>=0){if(mp.has(a)&&mp.get(a)!==b)ok=false;mp.set(a,b);gone++}}
   for(let k=st[v];k<st[v+1]&&ok;k++){const t=ad[k]*3;let a=-1,has=false;for(let e=0;e<3;e++){if(G[ix[t+e]]===v)a=ix[t+e];else if(G[ix[t+e]]===u)has=true}if(has)continue;if(!mp.has(a)){ok=false;break}
    nr(ix[t],ix[t+1],ix[t+2],n);const q=[ix[t],ix[t+1],ix[t+2]].map(w=>G[w]===v?u:w);nr(q[0],q[1],q[2],m);if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]<.35*Math.hypot(...n)*Math.hypot(...m)||Math.hypot(...m)<1e-10)ok=false}
   if(!ok)continue;for(const [a,b] of mp)to[a]=b;for(let e=0;e<10;e++)Q[u*10+e]+=Q[v*10+e];for(let k=st[v];k<st[v+1];k++)for(let e=0;e<3;e++)lock[G[ix[ad[k]*3+e]]]=1;left-=gone}
  const o=[];for(let i=0;i<ix.length;i+=3){const a=to[ix[i]]<0?ix[i]:to[ix[i]],b=to[ix[i+1]]<0?ix[i+1]:to[ix[i+1]],c=to[ix[i+2]]<0?ix[i+2]:to[ix[i+2]];if(G[a]!==G[b]&&G[b]!==G[c]&&G[a]!==G[c])o.push(a,b,c)}if(o.length===ix.length)break;ix=o}
 const r=new TH.BufferGeometry();for(const q in g.attributes)r.setAttribute(q,g.attributes[q]);r.setIndex(ix);return L[max]=r}
function make(team,idx=0,opt={}){
 const id=Array.isArray(team)?team[0]:team,A=READY[id];if(!A){late(id);return null}const q=opt.quality||(GB.cfg?GB.cfg.quality():"high");
 const root=new TH.Group();root.name="mascot-"+id;const joints={},bones=[],rest={};
 for(let i=0;i<A.nj;i++){const n=A.nodes[i],b=new TH.Bone();b.name=n.name;b.position.fromArray(n.translation);bones.push(b);joints[n.name]=b;rest[n.name]=b.position.clone()}
 for(let i=0;i<A.nj;i++)for(const c of A.nodes[i].children||[])bones[i].add(bones[c]);root.add(bones[0]);root.updateMatrixWorld(true);
 const skel=new TH.Skeleton(bones,A.inv);const T=A.images.map((im,i)=>{const t=new TH.Texture(im);t.flipY=false;t.encoding=i?TH.LinearEncoding:TH.sRGBEncoding;t.anisotropy={high:4,medium:2,low:1}[q]||4;t.needsUpdate=true;return t});
 // inverse bind matrices already contain the quantization scale; the shell shader reads that scale from bindMatrix
 const near=q==="low"?null:surface(T),far=surface(T,true,q==="low"),mats=[near||far,eyeMat(A.meta.eye||{})];const meshes=[];
 const D=A.inv[0].clone();// A-pose root is not rotated: D = T(p0)*inv0
 const P0=new V3().fromArray(A.meta.bindRoot||A.nodes[0].translation);D.premultiply(new TH.Matrix4().makeTranslation(P0.x,P0.y,P0.z));const Di=D.clone().invert();
 for(let k=0;k<A.prims.length;k++){const m=new TH.SkinnedMesh(k===0&&q==="low"?lodGeo(A,28000):A.prims[k],mats[k]);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=k===0;meshes.push(m);root.add(m)}
 // depth first, so each pixel is lit once however many layers of cloth, armor and hair lie behind it
 const pre=new TH.SkinnedMesh(meshes[0].geometry,new TH.MeshBasicMaterial({colorWrite:false,side:TH.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2}));pre.frustumCulled=false;pre.renderOrder=-1;meshes.push(pre);root.add(pre);
 let shell=null;
 let layers={high:11,medium:6,low:0}[q];
 if(layers&&A.meta.fur!==0){let g=A.shell;if(!g){const s=A.prims[0],cb=s.attributes.aComb,ix=s.index.array,o=[];for(let i=0;i<ix.length;i+=3)if(cb.getW(ix[i])>.02||cb.getW(ix[i+1])>.02||cb.getW(ix[i+2])>.02)o.push(ix[i],ix[i+1],ix[i+2]);
   if(o.length){g=new TH.InstancedBufferGeometry();for(const n of["position","normal","uv","skinIndex","skinWeight","aComb"])g.setAttribute(n,s.attributes[n]);g.setIndex(o);A.shell=g}}
  if(g){layers=Math.max(4,Math.min(layers,Math.floor((158000-A.prims[0].index.count/3-A.prims.reduce((n,p)=>n+p.index.count/3,0))/(g.index.count/3))));const G=g.clone();for(const n in g.attributes)G.setAttribute(n,g.attributes[n]);const l=new Float32Array(layers);const few=Math.min(3,layers);for(let i=0;i<few;i++)l[i]=(i+1)/few;for(let i=few,k=0;i<layers;i++,k++)l[i]=(k+.5)/(layers-few);G.setAttribute("aLayer",new TH.InstancedBufferAttribute(l,1));G.instanceCount=layers;
   const f=new TH.SkinnedMesh(G,shellMat(T[0],T[2],A.meta.furScale||760));f.frustumCulled=false;f.castShadow=false;f.receiveShadow=true;meshes.push(f);root.add(f);shell=[G,layers,few]}}
 // bindMatrix = dequantization, so shaders can use metres; the skeleton then removes it again
 for(const m of meshes)m.bind(new TH.Skeleton(bones,skel.boneInverses.map(b=>b.clone().multiply(Di))),D);
 for(const m of meshes)m.material.addEventListener("dispose",()=>m.skeleton.dispose());if(near){const go=()=>{near.removeEventListener("dispose",go);far.removeEventListener("dispose",go);near.dispose();far.dispose();meshes[0].skeleton.dispose()};near.addEventListener("dispose",go);far.addEventListener("dispose",go)}
 for(const m of meshes)m.bindMatrixInverse.identity();for(const m of meshes)m.bindMode="detached";for(const m of meshes)m.updateMatrixWorld=function(f){TH.Object3D.prototype.updateMatrixWorld.call(this,f);this.bindMatrixInverse.copy(this.matrixWorld).invert()};
 // full-body shots use the lighter surface and three fur layers; a close-up brings everything back
 {const b=meshes[0],full=b.geometry,lod=lodGeo(A,q==="low"?12000:15000),ps=new V3(),up=b.updateMatrixWorld,H=A.meta.height||2;b.updateMatrixWorld=function(f){up.call(this,f);let k=opt.far?0:9;const S=!opt.far&&GB.show3d&&GB.show3d.state&&GB.show3d.state();if(S&&S.cam){ps.setFromMatrixPosition(J0.matrixWorld);k=H/(2*Math.max(.1,ps.distanceTo(S.cam.position))*Math.tan(S.cam.fov*Math.PI/360))}
  const n=k>(q==="low"?1.1:FAR);R.near=n;b.geometry=pre.geometry=n?full:lod;if(near)b.material=n?near:far;if(shell)shell[0].instanceCount=n?shell[1]:shell[2]}}
 const J0=bones[0];
 const R={root,joints,rest,meshes,mats:near?[...mats,far]:mats,id,meta:A.meta,height:A.meta.height||2,_fist:{L:.35,R:.35},_blink:0,_look:[0,0],_mood:["neutral",1]};
 const dm=A.dim||(A.dim=measureDims(A,D));R.headR=dm.headR;R.chestR=dm.chestR;
 R.clips=(GB.mascotClips&&GB.mascotClips(id,R))||{};if(GB.mascotAbility)A.meta.ability=GB.mascotAbility(id)||A.meta.ability;
 rig(R);return R;
}
// ---------- face, hands and secondary motion ----------
const eu=new TH.Euler(),qa=new Q(),qb=new Q(),va=new V3();
const MOOD={// brow, browIn (up +), upper lid (closed +), lower lid, lip corner (up +), snarl, jaw (open +)
 neutral:[0,0,.12,0,0,0,0],angry:[-.35,-1,.3,.35,-.2,.75,.25],hurt:[.3,.8,.85,.8,-.7,.6,.55],dizzy:[.6,.3,.5,-.1,-.5,0,.75],win:[.6,.5,.05,.35,1,.25,.6],roar:[-.5,-1,.1,.4,.3,1,1.25]};
function rig(R){
 const J=R.joints,rs=R.rest,f=R.meta.face||{};const S=R.meta.headScale||.12;
 R.face=(m,a=1)=>{R._mood=[m,a]};R.blink=v=>{R._blink=v};R.look=(y,p)=>{R._look=[y,p]};R.fist=(s,v)=>{R._fist[s]=v};
 R.sockets={};for(const [n,j,p] of[["handL","wrL",[0,-.09,.03]],["handR","wrR",[0,-.09,.03]],["chest","chest",[0,.12,.2]],["mouth","head",[0,0,.2]],["eyes","head",[0,.1,.15]],["back","chest",[0,.1,-.2]]]){const o=new TH.Object3D();o.position.fromArray(p);J[j].add(o);R.sockets[n]=o}
 R.sockets.eyes.position.set(0,rs.eyeL.y,rs.eyeL.z);if(R.meta.mouth)R.sockets.mouth.position.fromArray(R.meta.mouth);
 // each finger closes in its own plane: the hinge axis comes from the bone direction and the palm it folds into
 const FK=[["a",1.12,.4],["b",1.45,.6],["c",.9,.75]],curl={};for(const s of["L","R"]){const x=s==="L"?1:-1,K=i=>rs["f"+i+"a"+s],dir=i=>rs["f"+i+"b"+s].clone().add(rs["f"+i+"c"+s]).normalize(),ac=K(2).clone().sub(K(5)).normalize(),n=K(3).clone().add(K(4)).normalize().cross(ac).normalize();if(n.x*x>0)n.negate();
  const A=curl[s]={n};for(let i=2;i<6;i++)A[i]=dir(i).cross(n).normalize();A[1]=dir(1).cross(n.clone().multiplyScalar(.95).addScaledVector(ac,-1)).normalize()}
 R.post=(t=0)=>{
  const n=MOOD.neutral,m=MOOD[R._mood[0]]||n,a=R._mood[1],v=n.map((x,i)=>x+(m[i]-x)*a),b=R._blink;
  for(const s of["L","R"]){const x=s==="L"?1:-1;
   J["brow"+s].position.copy(rs["brow"+s]).add(va.set(0,v[0]*S*.16,0));J["browIn"+s].position.copy(rs["browIn"+s]).add(va.set(-x*S*.05*Math.max(0,-v[1]),v[1]*S*.13,S*.02*Math.max(0,-v[1])));
   const yw=(f.yaw||0)*x*Math.PI/180,tl=(f.tilt||0)*x*Math.PI/180;// lids roll around the tilted eye axis
   const ax=va.set(Math.cos(tl)*Math.cos(yw),Math.sin(tl),-Math.cos(tl)*Math.sin(yw)).normalize();
   const up=Math.max(v[2],b),lo=Math.max(v[3],b*.6);
   J["lidU"+s].quaternion.setFromAxisAngle(ax,(up-.12)*(f.lidU||.85));J["lidD"+s].quaternion.setFromAxisAngle(ax,-lo*(f.lidD||.4));
   J["lip"+s].position.copy(rs["lip"+s]).add(va.set(x*S*.05*Math.max(0,v[4]),v[4]*S*.1,-S*.06*Math.max(0,v[4])));
   J["snarl"+s].position.copy(rs["snarl"+s]).add(va.set(0,v[5]*S*.085,-S*.02*v[5]));
   J["eye"+s].rotation.set(-R._look[1],R._look[0],0);
   const e=J["ear"+s];eu.set(-.25*(m===MOOD.angry||m===MOOD.hurt?a:0)+.05*Math.sin(t*2.1+x),0,-x*.12*(m===MOOD.hurt||m===MOOD.dizzy?a:0));e.quaternion.setFromEuler(eu);
   // fingers: curl towards the palm, which faces the thigh in the rest pose
   const k=R._clipFist?R._clipFist[x>0?0:1]:R._fist[s];for(let i=1;i<6;i++){const ax=curl[s][i];for(const [q,g,h] of FK){const o=J["f"+i+q+s];o.quaternion.setFromAxisAngle(ax,(i===1?h:g)*k);if(q==="a"&&i>1)o.quaternion.premultiply(qa.setFromAxisAngle(curl[s].n,x*(3.2-i)*.07*(1-k)))}}
   // forearm twist follows the wrist
   qa.copy(J["wr"+s].quaternion);const w=Math.atan2(qa.y,qa.w);J["elT"+s].quaternion.set(0,Math.sin(w*.5),0,Math.cos(w*.5));
  }
  R._clipFist=null;
  eu.set((v[6]-(f.shut||0)*(1-Math.min(1,v[6]*2)))*(f.jaw||.3),0,0);J.jaw.quaternion.setFromEuler(eu);
  // soft parts swing against the body: a pure function of the pose and the time, so scrubbing is exact
  J.chest.updateWorldMatrix(true,false);
  if(R.soft)R.soft(R,t);
  const w=.5+.5*Math.sin(t*1.7);
  // a horse's tail hangs from the hips instead of standing out like a board when the body leans
 const hu=va.set(0,1,0).applyQuaternion(J.hips.quaternion),hang=R.id==="broncos"||R.id==="colts"?-TH.MathUtils.clamp(Math.atan2(hu.z,hu.y),-.3,1.2)*.26:0;
  for(let i=1;i<5;i++)J["tail"+i].rotation.set(hang+.05*Math.sin(t*1.3-i*.7),.16*Math.sin(t*1.9-i*.8)*(R.meta.wag||1),0);
  const lean=J.spine.rotation.x+J.chest.rotation.x+J.hips.rotation.x,pull=TH.MathUtils.clamp(lean,-.6,1.2);
  for(const c of"ABCD")for(let i=1;i<4;i++){const o=J["soft"+c+i];o.rotation.set((i===1?(c<"C"?-pull*.7:-pull*.35):-pull*.1)+.05*Math.sin(t*2.3-i*.9+c.charCodeAt(0)),0,.035*Math.sin(t*1.7-i*.8+c.charCodeAt(0)*2))}
 };
 R.post(0);
}
function dispose(R){for(const m of R.meshes)if(m.geometry.isInstancedBufferGeometry)m.geometry.dispose();for(const m of R.mats){for(const k of["map","normalMap","roughnessMap","emissiveMap"])if(m[k])m[k].dispose();m.dispose()}}
// start decoding when a matchup is being picked, so the fighters are ready when the show starts
function prefetch(){for(const k of["selA","selB"]){const e=document.getElementById(k);if(e&&e.value)load(e.value)}}
document.addEventListener("change",e=>{if(e.target&&/^sel[AB]$/.test(e.target.id))prefetch()});document.addEventListener("pointerover",e=>{if(e.target&&e.target.id==="run")prefetch()});document.addEventListener("focusin",e=>{if(e.target&&e.target.id==="run")prefetch()});
GB.mascots={load,prefetch,make,dispose,ready:id=>!!READY[id],parse,_READY:READY,MOOD};
})();
