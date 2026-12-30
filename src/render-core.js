// render-core.js: the shared Grudge Bowl rendering pipeline, used by the football game (r3d.js)
// and the mascot showdown (show3d.js). Original code written for Grudge Bowl.
//
//  scene ──► HDR target (half float, MSAA, depth texture) ──► ambient occlusion (half res)
//        └──────────────► composite: AO, atmospheric haze, exposure, ACES filmic tone map,
//                         colour grade, vignette, dither ──► FXAA (when MSAA is unavailable) ──► screen
//
// Also here: quality tiers, adaptive render resolution, a texture/geometry/material cache,
// procedural PBR texture generation (albedo, normal, roughness/metal maps), HDR environment
// maps for reflections, instanced contact shadows and screen-size level-of-detail helpers.
"use strict";
(function(){
const TH=window.THREE;if(!TH)return;
const GB=window.GB=window.GB||{};
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));

// ---------- quality tiers (shared by both 3D views) ----------
// scale: internal render scale ceiling, msaa: samples in the HDR target, ao: screen-space AO,
// shadow: shadow map size, aniso: texture filtering, tex: procedural texture resolution, lod: LOD bias
const TIER={
 high:  {pr:2,   msaa:4,ao:true, aoQ:12,shadow:2048,soft:true, aniso:8,tex:1024,lod:1,   fxaa:false,minScale:.5,coat:true},
 medium:{pr:1.25,msaa:2,ao:true, aoQ:6, shadow:1024,soft:true, aniso:4,tex:512, lod:.75, fxaa:false,minScale:.5},
 low:   {pr:.85, msaa:0,ao:false,aoQ:0, shadow:0,   soft:false,aniso:2,tex:256, lod:.45, fxaa:false,minScale:.5,direct:true}
};

// ---------- cache: textures, geometries and materials that survive scene rebuilds ----------
const store=new Map();
function cached(kind,key,make){
 const k=kind+":"+key;let e=store.get(k);
 if(!e){const v=make();if(v&&v.userData)v.userData.gbCached=true;e={v,used:0,kind};store.set(k,e)}
 e.used=performance.now();return e.v;
}
const cache={
 tex:(k,f)=>cached("tex",k,f),geo:(k,f)=>cached("geo",k,f),mat:(k,f)=>cached("mat",k,f),
 has:(kind,k)=>store.has(kind+":"+k),
 isCached:o=>!!(o&&o.userData&&o.userData.gbCached),
 // drop anything not used in the last `age` ms (called after a rebuild)
 trim(age=120000){const now=performance.now();for(const [k,e] of store)if(now-e.used>age){e.v.dispose&&e.v.dispose();store.delete(k)}},
 stats(){const s={tex:0,geo:0,mat:0};for(const e of store.values())s[e.kind]++;return s}
};
// dispose a scene graph but leave cached resources alone
function disposeTree(root,keep){root.traverse(n=>{
 if(n.geometry&&!cache.isCached(n.geometry)&&!(keep&&keep(n.geometry)))n.geometry.dispose();
 const ms=Array.isArray(n.material)?n.material:n.material?[n.material]:[];
 for(const m of ms){if(cache.isCached(m)||(keep&&keep(m)))continue;for(const k in m){const t=m[k];if(t&&t.isTexture&&!cache.isCached(t)&&!(keep&&keep(t)))t.dispose()}m.dispose()}})}

// ---------- seeded noise for procedural textures ----------
function hash2(x,y,s){let h=(x*374761393+y*668265263+s*1442695041)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967295}
// tileable value noise: period p cells
function vnoise(x,y,p,s){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
 const m=a=>((a%p)+p)%p,a=hash2(m(xi),m(yi),s),b=hash2(m(xi+1),m(yi),s),c=hash2(m(xi),m(yi+1),s),d=hash2(m(xi+1),m(yi+1),s);
 return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,y,p,s,oct=4){let t=0,a=.5,f=1,n=0;for(let o=0;o<oct;o++){t+=a*vnoise(x*f,y*f,p*f,s+o*17);n+=a;a*=.5;f*=2}return t/n}

// ---------- height field -> tangent-space normal map (Sobel), canvas out ----------
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
function normalFromHeight(hf,w,h,strength,wrap=true){
 const c=canvas(w,h),x=c.getContext("2d"),img=x.createImageData(w,h),d=img.data;
 const H=(i,j)=>{if(wrap){i=(i+w)%w;j=(j+h)%h}else{i=cl(i,0,w-1);j=cl(j,0,h-1)}return hf[j*w+i]};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const dx=(H(i+1,j-1)+2*H(i+1,j)+H(i+1,j+1))-(H(i-1,j-1)+2*H(i-1,j)+H(i-1,j+1));
  const dy=(H(i-1,j+1)+2*H(i,j+1)+H(i+1,j+1))-(H(i-1,j-1)+2*H(i,j-1)+H(i+1,j-1));
  let nx=-dx*strength,ny=dy*strength,nz=1;const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
  const o=(j*w+i)*4;d[o]=(nx*.5+.5)*255;d[o+1]=(ny*.5+.5)*255;d[o+2]=(nz*.5+.5)*255;d[o+3]=255}
 x.putImageData(img,0,0);return c;
}
// height field read back from a greyscale canvas (red channel)
function heightFromCanvas(c){const x=c.getContext("2d"),d=x.getImageData(0,0,c.width,c.height).data,hf=new Float32Array(c.width*c.height);for(let i=0;i<hf.length;i++)hf[i]=d[i*4]/255;return hf}
function texOf(c,o={}){const t=new TH.CanvasTexture(c);t.encoding=o.srgb?TH.sRGBEncoding:TH.LinearEncoding;
 if(o.rep){t.wrapS=t.wrapT=TH.RepeatWrapping}t.anisotropy=o.aniso||RC.aniso||4;t.generateMipmaps=true;t.minFilter=TH.LinearMipmapLinearFilter;return t}

// ---------- procedural PBR material sets ----------
// Each set returns {map, normalMap, orm} canvases; orm packs R = clearcoat/occlusion mask, G = roughness, B = metalness
// (the glTF convention three.js reads: roughness from G, metalness from B).
const pbr={
 // synthetic turf: blade clumps, thatch and rubber infill; tiles seamlessly
 turf(n=512,seed=3){
  return cache.tex("turf"+n+"|"+seed,()=>{
   const hf=new Float32Array(n*n),alb=canvas(n,n),ax=alb.getContext("2d"),img=ax.createImageData(n,n),d=img.data,rough=new Float32Array(n*n);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n,v=j/n;
    const clump=fbm(u*16,v*16,16,seed,3),fine=vnoise(u*n/2.2,v*n/2.2,n/2.2|0||1,seed+9),blade=Math.pow(Math.abs(Math.sin((u*n/3.1+fine*2.4)*Math.PI)),.35);
    const h=clump*.45+blade*.4+fine*.15;hf[j*n+i]=h;
    const infill=h<.38;const o=(j*n+i)*4;
    if(infill){d[o]=46;d[o+1]=40;d[o+2]=34}
    else{const g=.62+h*.5;d[o]=(34+clump*20)*g;d[o+1]=(92+clump*46)*g;d[o+2]=(44+clump*14)*g}
    d[o+3]=255;rough[j*n+i]=infill?.97:.82-blade*.18}
   ax.putImageData(img,0,0);
   return{map:alb,normal:normalFromHeight(hf,n,n,3.2),rough:packORM(rough,n,n,0,0)};
  });
 },
 // knit mesh fabric (jersey body): interlocking loops and a fine weave
 knit(n=256,seed=5){
  return cache.tex("knit"+n,()=>{const hf=new Float32Array(n*n),r=new Float32Array(n*n),cell=n/32;
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const cx=(i%cell)/cell-.5,cy=(j%cell)/cell-.5,row=Math.floor(j/cell)%2;
    const loop=Math.exp(-((cx+(row?.25:-.25))**2*10+cy*cy*5)),hole=Math.exp(-(cx*cx+cy*cy)*60)*.9;
    hf[j*n+i]=cl(loop*.8-hole+vnoise(i/3,j/3,n/3|0,seed)*.15,0,1);r[j*n+i]=.78+hf[j*n+i]*.08}
   return{normal:normalFromHeight(hf,n,n,.8),hf,rough:r}});
 },
 // stretch twill (pants): diagonal ribs with a satin sheen
 twill(n=256,seed=7){
  return cache.tex("twill"+n,()=>{const hf=new Float32Array(n*n),r=new Float32Array(n*n);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const t=(i+j)/(n/48);hf[j*n+i]=.5+.5*Math.sin(t*Math.PI*2)*(.7+.3*vnoise(i/4,j/4,n/4|0,seed));r[j*n+i]=.5+hf[j*n+i]*.12}
   return{normal:normalFromHeight(hf,n,n,.7),hf,rough:r}});
 },
 // fur: directional strands with clumping, for mascots
 fur(n=512,seed=11){
  return cache.tex("fur"+n+"|"+seed,()=>{const hf=new Float32Array(n*n);const cx=canvas(n,n),x=cx.getContext("2d");
   x.fillStyle="#808080";x.fillRect(0,0,n,n);
   for(let k=0;k<n*n/36;k++){const px=hash2(k,1,seed)*n,py=hash2(k,2,seed)*n,a=1.35+(hash2(k,3,seed)-.5)*.5+(fbm(px/n*4,py/n*4,4,seed,2)-.5)*1.2,l=n*(.02+hash2(k,4,seed)*.03),b=60+hash2(k,5,seed)*170;
    x.strokeStyle=`rgb(${b},${b},${b})`;x.lineWidth=n/300+.6;x.beginPath();
    for(const dx of[0,n,-n])for(const dy of[0,n,-n]){x.moveTo(px+dx,py+dy);x.quadraticCurveTo(px+dx+Math.cos(a)*l*.5+l*.12,py+dy+Math.sin(a)*l*.5,px+dx+Math.cos(a)*l,py+dy+Math.sin(a)*l)}x.stroke()}
   const h2=heightFromCanvas(cx);for(let i=0;i<h2.length;i++)hf[i]=h2[i];
   const r=new Float32Array(n*n);for(let i=0;i<r.length;i++)r[i]=.72+(1-hf[i])*.22;
   return{normal:normalFromHeight(hf,n,n,2.6),hf,rough:r}});
 },
 // brushed/scuffed paint: low-frequency orange peel + micro scratches (helmets, metal props)
 paint(n=256,seed=13){
  return cache.tex("paint"+n,()=>{const hf=new Float32Array(n*n),r=new Float32Array(n*n);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const peel=fbm(i/n*24,j/n*24,24,seed,3);hf[j*n+i]=peel*.35;r[j*n+i]=.14+peel*.08}
   for(let k=0;k<n/2;k++){const x0=hash2(k,7,seed)*n,y0=hash2(k,8,seed)*n,a=hash2(k,9,seed)*Math.PI,L=n*(.02+hash2(k,10,seed)*.08);
    for(let s=0;s<L;s++){const i=(x0+Math.cos(a)*s)|0,j=(y0+Math.sin(a)*s)|0;if(i<0||j<0||i>=n||j>=n)continue;hf[j*n+i]-=.25;r[j*n+i]=.45}}
   return{normal:normalFromHeight(hf,n,n,1.1),hf,rough:r}});
 }
};
// roughness + metalness (+ optional mask in R) into an ORM canvas
function packORM(rough,w,h,metal,mask){const c=canvas(w,h),x=c.getContext("2d"),img=x.createImageData(w,h),d=img.data;
 for(let i=0;i<w*h;i++){d[i*4]=(typeof mask==="number"?mask:mask[i])*255;d[i*4+1]=rough[i]*255;d[i*4+2]=(typeof metal==="number"?metal:metal[i])*255;d[i*4+3]=255}
 x.putImageData(img,0,0);return c}

// ---------- HDR environment for reflections (PMREM from a tiny emissive scene) ----------
// spec: {sky:[top,horizon], ground, banks:[{color,intensity,count,height,radius,w,h}], seed}
function environment(renderer,spec){
 const key="env|"+JSON.stringify(spec);
 return cache.tex(key,()=>{
  const es=new TH.Scene(),pm=new TH.PMREMGenerator(renderer);
  const skyG=new TH.SphereGeometry(60,32,16),col=[];const top=new TH.Color(spec.sky[0]),hor=new TH.Color(spec.sky[1]),gnd=new TH.Color(spec.ground);
  const p=skyG.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/60,c=y>0?hor.clone().lerp(top,Math.pow(y,.6)):hor.clone().lerp(gnd,Math.min(1,-y*4));col.push(c.r,c.g,c.b)}
  skyG.setAttribute("color",new TH.Float32BufferAttribute(col,3));
  es.add(new TH.Mesh(skyG,new TH.MeshBasicMaterial({vertexColors:true,side:TH.BackSide})));
  // seating bowl band: dark with sparse warm points
  if(spec.bowl){const bg=new TH.CylinderGeometry(48,40,14,48,1,true);const m=new TH.Mesh(bg,new TH.MeshBasicMaterial({color:new TH.Color(spec.bowl).multiplyScalar(1),side:TH.BackSide}));m.position.y=4;es.add(m)}
  for(const b of spec.banks||[]){for(let i=0;i<b.count;i++){const a=(i+.5)/b.count*Math.PI*2+(b.off||0);
   const q=new TH.Mesh(new TH.PlaneGeometry(b.w,b.h),new TH.MeshBasicMaterial({color:new TH.Color(b.color).multiplyScalar(b.intensity),side:TH.DoubleSide}));
   q.position.set(Math.cos(a)*b.radius,b.height,Math.sin(a)*b.radius);q.lookAt(0,b.height*.25,0);es.add(q)}}
  const t=pm.fromScene(es,.02,.1,100).texture;pm.dispose();
  es.traverse(n=>{if(n.geometry)n.geometry.dispose();if(n.material)n.material.dispose()});
  return t;
 });
}

// ---------- contact shadows: soft dark ellipses under feet and bodies (one instanced draw) ----------
function blobTex(){return cache.tex("blob",()=>{const c=canvas(64,64),x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,"rgba(0,0,0,1)");g.addColorStop(.45,"rgba(0,0,0,.55)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,64,64);const t=new TH.CanvasTexture(c);return t})}
function contactShadows(max){
 const geo=new TH.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
 const mat=new TH.MeshBasicMaterial({map:blobTex(),transparent:true,depthWrite:false,color:0x000000,opacity:1,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});
 // per-instance opacity through instanceColor (red channel)
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <color_fragment>","#ifdef USE_INSTANCING_COLOR\n diffuseColor.a*=vColor.r;\n#endif").replace("vec4 diffuseColor = vec4( diffuse, opacity );","vec4 diffuseColor = vec4( diffuse, opacity );")};
 const im=new TH.InstancedMesh(geo,mat,max);im.instanceColor=new TH.InstancedBufferAttribute(new Float32Array(max*3),3);im.frustumCulled=false;im.renderOrder=-1;im.count=0;
 const m=new TH.Matrix4(),q=new TH.Quaternion(),s=new TH.Vector3(),pv=new TH.Vector3(),c=new TH.Color();let n=0;
 return{mesh:im,begin(){n=0},add(x,y,z,sx,sz,a,yaw=0){if(n>=max||a<=.01)return;q.setFromAxisAngle(TH.Object3D.DEFAULT_UP,yaw);m.compose(pv.set(x,y,z),q,s.set(sx,1,sz));im.setMatrixAt(n,m);c.setRGB(cl(a,0,1),0,0);im.setColorAt(n,c);n++},
  end(){im.count=n;im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true}};
}

// ---------- level of detail: projected size in pixels of a sphere of radius r at world position p ----------
const _v=new TH.Vector3();
function screenSize(cam,p,r,heightPx){const d=_v.copy(p).sub(cam.position).length();return d<=0?1e9:r/(d*Math.tan(cam.fov*Math.PI/360))*heightPx*.5}

// ---------- full-screen shaders ----------
const VS="varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
// scalable ambient obscurance from the depth buffer; normals rebuilt from depth derivatives
const AO_FS=`
precision highp float;varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uProjInv;uniform vec2 uRes;uniform float uRadius,uPow,uNear,uFar,uBias;uniform int uN;
vec3 viewPos(vec2 uv){float z=texture2D(tDepth,uv).x;vec4 p=uProjInv*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
float h12(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){float z=texture2D(tDepth,vUv).x;if(z>=.99999){gl_FragColor=vec4(1.);return;}
 vec3 P=viewPos(vUv);vec3 N=normalize(cross(dFdx(P),dFdy(P)));
 float screenR=uRadius*0.5/(-P.z)/uProjInv[1][1];
 float ang=h12(gl_FragCoord.xy)*6.2831,occ=0.;
 for(int i=0;i<16;i++){if(i>=uN)break;float t=(float(i)+.5)/float(uN);float a=ang+float(i)*2.39996;vec2 off=vec2(cos(a),sin(a))*screenR*t;
  vec3 S=viewPos(vUv+off);vec3 v=S-P;float vv=dot(v,v);float vn=dot(v,N);
  occ+=max(0.,vn-uBias*(-P.z)*.02)/(vv+.01*uRadius*uRadius)*max(0.,1.-vv/(uRadius*uRadius*4.));}
 float ao=clamp(1.-2.*occ*uRadius*.5/float(uN),0.,1.);gl_FragColor=vec4(pow(ao,uPow),0.,0.,1.);}`;
// composite: AO (depth-aware 3x3), haze, exposure, ACES, grade, vignette, dither
const COMP_FS=`
precision highp float;varying vec2 vUv;uniform sampler2D tColor,tDepth,tAO;uniform vec2 uRes,uAORes;uniform float uAO,uExposure,uNear,uFar,uSat,uContrast,uVig,uTime,uHaze,uHazeStart,uFlare,uSkyHaze;
uniform vec3 uLift,uGamma,uGain,uWB,uHazeCol;uniform vec4 uLights[4];uniform int uHasDepth,uHasAO;
float lin(float z){float n=uNear,f=uFar;return 2.*n*f/(f+n-(z*2.-1.)*(f-n));}
// ACES filmic (Stephen Hill's RRT+ODT fit, the same curve three.js uses, so exposure matches)
vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
vec3 aces(vec3 c){const mat3 I=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));
 const mat3 O=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));return clamp(O*rrt(I*(c/.6)),0.,1.);}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec3 col=texture2D(tColor,vUv).rgb;float d=1e4;
 if(uHasDepth==1){float z=texture2D(tDepth,vUv).x;d=z>=.99999?1e4:lin(z);}
 if(uHasAO==1){float s=0.,w=0.;vec2 px=1./uAORes;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j))*px;float zz=lin(texture2D(tDepth,vUv+o).x);float ww=1./(1.+abs(zz-d)*8./max(d,1.));s+=texture2D(tAO,vUv+o).r*ww;w+=ww;}
  float ao=s/w;col*=mix(1.,ao,uAO);}
 // atmospheric in-scatter: distance haze plus forward scatter around bright light banks
 float hz=1.-exp(-max(0.,d-uHazeStart)*uHaze);if(d>9e3)hz*=uSkyHaze;vec3 hc=uHazeCol;
 for(int i=0;i<4;i++){vec4 L=uLights[i];if(L.w<=0.)continue;vec2 dv=(vUv-L.xy)*vec2(uRes.x/uRes.y,1.);float g=exp(-dot(dv,dv)*L.z);hc+=uHazeCol*g*L.w*8.;}
 col=mix(col,hc,clamp(hz,0.,1.)*(uHasDepth==1?1.:0.));
 col*=uExposure*uWB;
 col=aces(col);
 // lift / gamma / gain, then contrast around mid grey and saturation
 col=pow(max(col*uGain+uLift*(1.-col),0.),1./uGamma);
 col=(col-.18)*uContrast+.18;col=max(col,0.);
 float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,uSat);
 vec2 q=vUv-.5;col*=1.-uVig*dot(q,q)*1.6;
 col=toSRGB(clamp(col,0.,1.));
 col+=(fract(sin(dot(gl_FragCoord.xy+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
 gl_FragColor=vec4(col,1.);}`;
// FXAA (luma-based edge search, single pass), used when the HDR target has no MSAA
const FXAA_FS=`
precision highp float;varying vec2 vUv;uniform sampler2D tIn;uniform vec2 uRes;
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec2 px=1./uRes;vec3 cM=texture2D(tIn,vUv).rgb;
 float lM=lu(cM),lN=lu(texture2D(tIn,vUv+vec2(0.,-px.y)).rgb),lS=lu(texture2D(tIn,vUv+vec2(0.,px.y)).rgb),lW=lu(texture2D(tIn,vUv+vec2(-px.x,0.)).rgb),lE=lu(texture2D(tIn,vUv+vec2(px.x,0.)).rgb);
 float mn=min(lM,min(min(lN,lS),min(lW,lE))),mx=max(lM,max(max(lN,lS),max(lW,lE)));
 if(mx-mn<max(.0312,mx*.125)){gl_FragColor=vec4(cM,1.);return;}
 float lNW=lu(texture2D(tIn,vUv-px).rgb),lSE=lu(texture2D(tIn,vUv+px).rgb),lNE=lu(texture2D(tIn,vUv+vec2(px.x,-px.y)).rgb),lSW=lu(texture2D(tIn,vUv+vec2(-px.x,px.y)).rgb);
 vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));
 float red=max((lNW+lNE+lSW+lSE)*.03125,.0078125),rcp=1./(min(abs(dir.x),abs(dir.y))+red);
 dir=clamp(dir*rcp,-8.,8.)*px;
 vec3 a=.5*(texture2D(tIn,vUv+dir*(1./3.-.5)).rgb+texture2D(tIn,vUv+dir*(2./3.-.5)).rgb);
 vec3 b=a*.5+.25*(texture2D(tIn,vUv-dir*.5).rgb+texture2D(tIn,vUv+dir*.5).rgb);
 float lb=lu(b);gl_FragColor=vec4((lb<mn||lb>mx)?a:b,1.);}`;

// colour grades (shared look, tuned per venue)
const GRADE={
 broadcast:{exposure:.93,sat:1.05,contrast:1.06,lift:[.006,.008,.014],gamma:[1,1,1.02],gain:[1.02,1,.98],wb:[1.02,1,.97],vig:.32,haze:[.03,.04,.07],hazeD:.0028,hazeStart:35,ao:.85},
 arena:    {exposure:.97,sat:1.1,contrast:1.1,lift:[.01,.008,.022],gamma:[1,1,1.03],gain:[1.04,1,.96],wb:[1.03,1,.96],vig:.42,haze:[.025,.022,.045],hazeD:.004,hazeStart:14,ao:.9},
 underground:{exposure:1.08,sat:1.15,contrast:1.12,lift:[.02,.006,.03],gamma:[1,1,1],gain:[1.03,.98,1.02],wb:[1,.98,1.04],vig:.5,haze:[.035,.015,.045],hazeD:.005,hazeStart:12,ao:.9},
 stadium:  {exposure:1.0,sat:1.1,contrast:1.08,lift:[.01,.012,.02],gamma:[1,1,1.02],gain:[1.02,1,.97],wb:[1.02,1,.97],vig:.36,haze:[.02,.03,.05],hazeD:.003,hazeStart:16,ao:.85}
};

// ---------- the pipeline ----------
function makeRenderer(box,before,cls="gl3d"){
 const test=document.createElement("canvas");const gl2=!!test.getContext("webgl2");if(!gl2&&!test.getContext("webgl"))return null;
 const r=new TH.WebGLRenderer({antialias:true,powerPreference:"high-performance",stencil:false,depth:true});
 r.outputEncoding=TH.sRGBEncoding;r.shadowMap.type=TH.PCFSoftShadowMap;
 RC.aniso=Math.max(RC.aniso||1,r.capabilities.getMaxAnisotropy());
 const el=r.domElement;el.className=cls;el.setAttribute("aria-hidden","true");box.insertBefore(el,before);
 return r;
}
function pipeline(renderer,opt={}){
 const gl2=renderer.capabilities.isWebGL2;
 const P={renderer,tierName:null,tier:null,scale:1,ftEMA:16,acc:0,w:2,h:2,pr:1,grade:GRADE.broadcast,aoRadius:opt.aoRadius||1.2,lights:[],stats:{},post:true,
  frame:0,cpuMs:0};
 const quad=new TH.Mesh(new TH.PlaneGeometry(2,2)),qs=new TH.Scene(),qc=new TH.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;qs.add(quad);
 const U={tColor:{value:null},tDepth:{value:null},tAO:{value:null},uRes:{value:new TH.Vector2()},uAORes:{value:new TH.Vector2()},uAO:{value:.85},uExposure:{value:1},uNear:{value:.5},uFar:{value:1000},
  uSat:{value:1},uContrast:{value:1},uVig:{value:.3},uTime:{value:0},uHaze:{value:0},uHazeStart:{value:20},uFlare:{value:0},uSkyHaze:{value:1},uLift:{value:new TH.Vector3()},uGamma:{value:new TH.Vector3(1,1,1)},uGain:{value:new TH.Vector3(1,1,1)},
  uWB:{value:new TH.Vector3(1,1,1)},uHazeCol:{value:new TH.Vector3()},uLights:{value:[0,1,2,3].map(()=>new TH.Vector4())},uHasDepth:{value:1},uHasAO:{value:1}};
 const comp=new TH.ShaderMaterial({vertexShader:VS,fragmentShader:COMP_FS,uniforms:U,depthTest:false,depthWrite:false,toneMapped:false});
 const AU={tDepth:{value:null},uProjInv:{value:new TH.Matrix4()},uRes:{value:new TH.Vector2()},uRadius:{value:1},uPow:{value:1.4},uNear:{value:.5},uFar:{value:1000},uBias:{value:.6},uN:{value:8}};
 const aoMat=new TH.ShaderMaterial({vertexShader:VS,fragmentShader:AO_FS,uniforms:AU,depthTest:false,depthWrite:false,extensions:{derivatives:true}});
 const FU={tIn:{value:null},uRes:{value:new TH.Vector2()}};
 const fxaa=new TH.ShaderMaterial({vertexShader:VS,fragmentShader:FXAA_FS,uniforms:FU,depthTest:false,depthWrite:false});
 let hdr=null,aoRT=null,ldr=null;
 const floatOK=gl2||!!renderer.extensions.get("OES_texture_half_float");
 function alloc(){
  for(const t of[hdr,aoRT,ldr])if(t){if(t.depthTexture)t.depthTexture.dispose();t.dispose()}
  const w=Math.max(2,Math.round(P.w*P.pr*P.scale)),h=Math.max(2,Math.round(P.h*P.pr*P.scale));P.rw=w;P.rh=h;
  const dt=new TH.DepthTexture(w,h);dt.type=gl2?TH.UnsignedIntType:TH.UnsignedShortType;
  hdr=new TH.WebGLRenderTarget(w,h,{type:floatOK?TH.HalfFloatType:TH.UnsignedByteType,depthTexture:dt,samples:gl2?P.tier.msaa:0,minFilter:TH.LinearFilter,magFilter:TH.LinearFilter,stencilBuffer:false});
  if(P.tier.ao){aoRT=new TH.WebGLRenderTarget(Math.max(2,w>>1),Math.max(2,h>>1),{minFilter:TH.LinearFilter,magFilter:TH.LinearFilter,depthBuffer:false})}else aoRT=null;
  const needFX=P.tier.fxaa||!gl2||!P.tier.msaa;
  ldr=needFX?new TH.WebGLRenderTarget(Math.round(P.w*P.pr),Math.round(P.h*P.pr),{minFilter:TH.LinearFilter,magFilter:TH.LinearFilter,depthBuffer:false}):null;
 }
 P.setTier=function(name){const t=TIER[name]||TIER.medium;P.tierName=name;P.tier=t;P.scale=Math.min(P.scale,1);
  renderer.shadowMap.enabled=t.shadow>0;P.post=floatOK&&!t.direct;renderer.toneMapping=P.post?TH.NoToneMapping:TH.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  AU.uN.value=t.aoQ;if(!P.post){for(const x of[hdr,aoRT,ldr])if(x){if(x.depthTexture)x.depthTexture.dispose();x.dispose()}hdr=aoRT=ldr=null}P.resize(P.w,P.h,true)};
 P.resize=function(w,h,force){const pr=Math.min(devicePixelRatio||1,P.tier?P.tier.pr:1);
  if(!force&&w===P.w&&h===P.h&&pr===P.pr)return;P.w=w;P.h=h;P.pr=pr;
  renderer.setPixelRatio(P.post?pr:pr*P.scale);renderer.setSize(w,h,false);if(P.post&&P.tier)alloc()};
 P.setGrade=function(name){P.grade=GRADE[name]||GRADE.broadcast};
 // light banks for forward scatter: world positions projected each frame
 P.setLights=function(list){P.lights=list||[]};
 const tv=new TH.Vector3();
 // adaptive resolution: keep the frame under budget by scaling the internal render size
 function adapt(dtMs){
  P.ftEMA+=(cl(dtMs,4,120)-P.ftEMA)*.06;P.acc+=dtMs;
  if(P.acc<1000||!P.tier)return;P.acc=0;
  if(RC.adaptive===false||(GB.cfg&&GB.cfg.get("adaptive")===false)){if(P.scale!==1){P.scale=1;if(P.post)alloc();else renderer.setPixelRatio(P.pr)}return}
  const budget=1000/(opt.targetFps||58);let s=P.scale;
  if(P.ftEMA>budget*1.25)s=Math.max(P.tier.minScale,s-.1);else if(P.ftEMA<budget*.85)s=Math.min(1,s+.05);
  if(Math.abs(s-P.scale)>.001){P.scale=s;if(P.post)alloc();else renderer.setPixelRatio(P.pr*P.scale)}
 }
 P.render=function(scene,cam,dtMs){
  const t0=performance.now();P.frame++;
  if(dtMs!==undefined)adapt(dtMs);
  if(!P.post){renderer.toneMappingExposure=P.grade.exposure*(P.exposureMul||1);renderer.setRenderTarget(null);renderer.render(scene,cam);P.collect(t0);return}
  renderer.setRenderTarget(hdr);renderer.clear();renderer.render(scene,cam);
  const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
  // ambient occlusion
  if(aoRT){AU.tDepth.value=hdr.depthTexture;AU.uProjInv.value.copy(cam.projectionMatrixInverse);AU.uRes.value.set(aoRT.width,aoRT.height);AU.uRadius.value=P.aoRadius;AU.uNear.value=cam.near;AU.uFar.value=cam.far;
   quad.material=aoMat;renderer.setRenderTarget(aoRT);renderer.render(qs,qc)}
  // composite
  const g=P.grade;U.tColor.value=hdr.texture;U.tDepth.value=hdr.depthTexture;U.tAO.value=aoRT?aoRT.texture:null;U.uHasAO.value=aoRT?1:0;
  U.uRes.value.set(hdr.width,hdr.height);U.uAORes.value.set(aoRT?aoRT.width:1,aoRT?aoRT.height:1);U.uNear.value=cam.near;U.uFar.value=cam.far;U.uAO.value=g.ao;
  U.uExposure.value=g.exposure*(P.exposureMul||1);U.uSat.value=g.sat;U.uContrast.value=g.contrast;U.uVig.value=g.vig;U.uTime.value=(P.frame%64);
  U.uLift.value.set(...g.lift);U.uGamma.value.set(...g.gamma);U.uGain.value.set(...g.gain);U.uWB.value.set(...g.wb);U.uHazeCol.value.set(...g.haze);U.uHaze.value=g.hazeD;U.uHazeStart.value=g.hazeStart;U.uSkyHaze.value=g.sky===undefined?1:g.sky;
  for(let i=0;i<4;i++){const L=P.lights[i],v=U.uLights.value[i];if(!L){v.set(0,0,0,0);continue}tv.copy(L.p).project(cam);
   v.set(tv.x*.5+.5,tv.y*.5+.5,L.k||60,tv.z<1&&Math.abs(tv.x)<1.4&&Math.abs(tv.y)<1.4?(L.a||.25):0)}
  quad.material=comp;renderer.setRenderTarget(ldr);renderer.render(qs,qc);
  if(ldr){FU.tIn.value=ldr.texture;FU.uRes.value.set(ldr.width,ldr.height);quad.material=fxaa;renderer.setRenderTarget(null);renderer.render(qs,qc)}
  P.stats.calls=calls;P.stats.tris=tris;P.collect(t0);
 };
 P.collect=function(t0){P.cpuMs+=((performance.now()-t0)-P.cpuMs)*.05;const i=renderer.info;
  if(!P.post){P.stats.calls=i.render.calls;P.stats.tris=i.render.triangles}
  P.stats.scale=+P.scale.toFixed(2);P.stats.rw=P.post?P.rw:renderer.domElement.width;P.stats.rh=P.post?P.rh:renderer.domElement.height;P.stats.ft=+P.ftEMA.toFixed(1);P.stats.tex=i.memory.textures;P.stats.geo=i.memory.geometries;P.stats.progs=i.programs?i.programs.length:0;
  P.stats.tier=P.tierName;P.stats.msaa=gl2&&P.tier?P.tier.msaa:0;P.stats.ao=!!aoRT;P.stats.fxaa=!!ldr;P.stats.cache=cache.stats()};
 P.clear=function(){renderer.setRenderTarget(null);renderer.setClearColor(0x050a16);renderer.clear()};
 return P;
}

const RC={TIER,GRADE,cache,disposeTree,pbr,packORM,normalFromHeight,heightFromCanvas,texOf,canvas,fbm,vnoise,hash2,environment,contactShadows,screenSize,makeRenderer,pipeline,
 tierOf:name=>TIER[name]||TIER.medium};
GB.rc=RC;
})();
