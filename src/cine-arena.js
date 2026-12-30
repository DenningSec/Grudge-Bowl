// cine-arena.js: the showdown venue. Builds the floor, stands, animated spectators, rigging, light beams,
// tunnels, haze and video screens for the three arena themes, and drives all of them from the show's clock.
{
const TH=window.THREE,GB=window.GB;
if(TH&&GB.r3lib){
const L=GB.r3lib,{canvas,ctex,glowTex,rnd,cl,lerp,shade,font}=L,TAU=Math.PI*2;
const sm=f=>{f=cl(f,0,1);return f*f*(3-2*f)};
const second=t=>t[3]==="#000000"?"#a5acaf":t[3];
// a team color bright enough to work as a light
function lightCol(t){const c=new TH.Color(GB.col(t)),h={};c.getHSL(h);if(h.l<.24||h.s<.12){const d=new TH.Color(second(t)),g={};d.getHSL(g);if(g.s>.25||h.s<.12)c.copy(d);c.getHSL(h)}return c.setHSL(h.h,Math.min(1,h.s*1.15),cl(h.l,.5,.66))}
// two teams with near-identical lights get their second color on one side
function lightCols(T){const a=lightCol(T[0]),b=lightCol(T[1]);if(Math.abs(a.r-b.r)+Math.abs(a.g-b.g)+Math.abs(a.b-b.b)<.45){const c=new TH.Color(second(T[1])),h={};c.getHSL(h);b.setHSL(h.h,h.s,cl(h.l,.5,.75));if(Math.abs(a.r-b.r)+Math.abs(a.g-b.g)+Math.abs(a.b-b.b)<.45)b.set("#cfe0ff")}return[a,b]}

// ---------- floor, ribbon and screens ----------
function floorTex(theme,teams){
 const n=1024,[c,x]=canvas(n,n),C=n/2,pc=teams.map(GB.col),sc=teams.map(second);
 const g=x.createRadialGradient(C,C,60,C,C,C);if(theme==="underground"){g.addColorStop(0,"#1a1024");g.addColorStop(1,"#07040d")}else{g.addColorStop(0,"#262c3a");g.addColorStop(1,"#0d1220")}x.fillStyle=g;x.fillRect(0,0,n,n);
 for(const s of[0,1]){x.save();x.beginPath();x.arc(C,C,480,s?-Math.PI/2:Math.PI/2,s?Math.PI/2:Math.PI*1.5);x.closePath();x.clip();
  const q=x.createLinearGradient(s?n:0,0,C,0);q.addColorStop(0,pc[s]);q.addColorStop(.75,shade(pc[s],-.55));q.addColorStop(1,shade(pc[s],-.75));x.globalAlpha=.9;x.fillStyle=q;x.fillRect(0,0,n,n);
  x.globalAlpha=.1;x.strokeStyle="#fff";x.lineWidth=3;for(let k=0;k<9;k++){x.beginPath();x.arc(C,C,190+k*32,0,TAU);x.stroke()}x.restore()}
 // worn canvas: scuffs and a fine weave so reflections break up
 for(let k=0;k<420;k++){const a=rnd(k)*TAU,r=Math.sqrt(rnd(k*3.1))*450,l=8+rnd(k*7)*46,b=rnd(k*5)*TAU;x.strokeStyle=k%3?"rgba(0,0,0,.13)":"rgba(255,255,255,.05)";x.lineWidth=1+rnd(k*9)*3;x.beginPath();x.moveTo(C+Math.cos(a)*r,C+Math.sin(a)*r);x.lineTo(C+Math.cos(a)*r+Math.cos(b)*l,C+Math.sin(a)*r+Math.sin(b)*l);x.stroke()}
 x.strokeStyle="rgba(255,255,255,.85)";x.lineWidth=7;x.beginPath();x.arc(C,C,478,0,TAU);x.stroke();
 x.strokeStyle=theme==="underground"?"#3df0ff":"rgba(255,255,255,.35)";x.lineWidth=3;x.beginPath();x.arc(C,C,456,0,TAU);x.stroke();
 x.strokeStyle="rgba(255,255,255,.5)";x.lineWidth=5;x.beginPath();x.moveTo(C,40);x.lineTo(C,C-150);x.moveTo(C,C+150);x.lineTo(C,n-40);x.stroke();
 // yard-line ticks, a nod to the gridiron
 for(let k=-9;k<=9;k++){if(!k)continue;for(const y of[C-372,C+372]){const px=C+k*30;if(Math.hypot(px-C,y-C)>450)continue;x.fillStyle="rgba(255,255,255,.4)";x.fillRect(px-2,y-10,4,20)}}
 // center mark
 x.save();x.translate(C,C);x.beginPath();x.arc(0,0,148,0,TAU);x.fillStyle="#0a0f1c";x.fill();x.lineWidth=8;x.strokeStyle="#fff";x.stroke();
 for(const s of[0,1]){x.beginPath();x.arc(0,0,134,s?-Math.PI/2+.06:Math.PI/2+.06,s?Math.PI/2-.06:Math.PI*1.5-.06);x.lineWidth=12;x.strokeStyle=lightCols(teams)[s].getStyle();x.stroke()}
 x.fillStyle="#fff";x.font=font(116);x.textAlign="center";x.textBaseline="middle";x.fillText("GB",0,0);x.font=font(20);x.fillStyle="rgba(255,255,255,.75)";x.fillText("GRUDGE BOWL",0,74);x.restore();
 for(const s of[0,1]){x.save();x.translate(s?C+318:C-318,C);x.rotate(s?Math.PI/2:-Math.PI/2);const w=GB.nick(teams[s]).toUpperCase();x.font=font(w.length>8?64:80);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.globalAlpha=.92;x.fillText(w,0,0);x.restore()}
 return ctex(c,{aniso:8});
}
function ribbonTex(teams){
 const [c,x]=canvas(2048,64),lc=lightCols(teams).map(q=>q.getStyle());x.fillStyle="#04070f";x.fillRect(0,0,2048,64);
 const it=[["GRUDGE BOWL SHOWDOWN","#10203f"],[GB.nick(teams[0]).toUpperCase(),lc[0]],["1,000 BATTLES","#10203f"],[GB.nick(teams[1]).toUpperCase(),lc[1]]];
 let px=0;x.textBaseline="middle";x.font=font(36);const wid=it.map(s=>x.measureText(s[0]).width+90),sum=wid.reduce((a,b)=>a+b),rep=Math.max(1,Math.round(2048/sum)),k=2048/(sum*rep);
 for(let r=0;r<rep;r++)it.forEach(([s,b],i)=>{const w=wid[i]*k;x.fillStyle=b;x.fillRect(px,4,w-6,56);x.fillStyle="#fff";x.textAlign="center";x.fillText(s,px+w/2-3,34,w-24);px+=w});
 const t=ctex(c,{rep:true});t.wrapS=TH.RepeatWrapping;return t;
}

// ---------- spectators: one merged low-poly person per level of detail, animated on the GPU ----------
function person(hi,lite){
 const P=[],N=[],A=[],Ix=[];                                   // A: 0 shirt, 1 skin, 2 hair, 3 trousers; second value is the arm side
 const put=(g,part,arm,m)=>{if(m)g.applyMatrix4(m);const p=g.attributes.position,n=g.attributes.normal,b=P.length/3;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));A.push(part,arm)}
  const ix=g.index;if(ix)for(let i=0;i<ix.count;i++)Ix.push(b+ix.getX(i));else for(let i=0;i<p.count;i++)Ix.push(b+i);g.dispose()};
 const T=(x,y,z,sx=1,sy=1,sz=1,rx=0,rz=0)=>new TH.Matrix4().compose(new TH.Vector3(x,y,z),new TH.Quaternion().setFromEuler(new TH.Euler(rx,0,rz)),new TH.Vector3(sx,sy,sz));
 const seg=hi?7:5;
 if(lite){put(new TH.CylinderGeometry(.22,.14,.56,4,1,true),0,0,T(0,.96,0,1,1,.62));put(new TH.OctahedronGeometry(.125),1,0,T(0,1.4,.01,.9,1.15,1));put(new TH.ConeGeometry(.13,.13,4,1,true),2,0,T(0,1.5,-.01));
  for(const s of[-1,1])put(new TH.CylinderGeometry(.05,.035,.56,3,1,true),1,s,T(s*.23,.9,0));put(new TH.CylinderGeometry(.15,.12,.7,4,1,true),3,0,T(0,.36,0,1,1,.7))}
 else{
 put(new TH.CylinderGeometry(.2,.15,.5,seg,1,true),0,0,T(0,.93,0,1,1,.62));                     // torso
 put(new TH.SphereGeometry(.2,seg,hi?3:2,0,TAU,0,Math.PI/2),0,0,T(0,1.18,0,1,.42,.62));          // shoulders
 put(new TH.SphereGeometry(.105,hi?7:5,hi?5:3),1,0,T(0,1.4,.01,.92,1.15,1));                     // head
 put(new TH.SphereGeometry(.115,hi?7:5,hi?3:2,0,TAU,0,Math.PI*.52),2,0,T(0,1.42,-.015,1,1.12,1.05)); // hair or cap
 for(const s of[-1,1]){put(new TH.CylinderGeometry(.05,.045,.3,hi?5:3,1,true),0,s,T(s*.23,1.03,0,1,1,1));put(new TH.CylinderGeometry(.04,.035,.3,hi?5:3,1,!hi),1,s,T(s*.23,.76,.02));
  if(hi)put(new TH.CylinderGeometry(.075,.06,.7,5,1,true),3,0,T(s*.09,.36,0))}
 if(!hi)put(new TH.CylinderGeometry(.15,.12,.7,4,1,true),3,0,T(0,.36,0,1,1,.7));
 }
 const g=new TH.BufferGeometry();g.setAttribute("position",new TH.Float32BufferAttribute(P,3));g.setAttribute("normal",new TH.Float32BufferAttribute(N,3));g.setAttribute("aPart",new TH.Float32BufferAttribute(A,2));g.setIndex(Ix);return g;
}
const CROWD_V=`
uniform float uT;uniform vec2 uCheer;uniform float uHouse;uniform float uWave;attribute vec2 aPart;attribute vec2 aFan;varying vec3 vC;varying float vLit;
float h1(float n){return fract(sin(n*91.3458)*47453.5453);}
vec3 skin(float h){return h<.2?vec3(.86,.62,.48):h<.4?vec3(.74,.5,.36):h<.6?vec3(.55,.34,.23):h<.8?vec3(.38,.22,.15):vec3(.24,.14,.1);}
vec3 hair(float h){return h<.4?vec3(.05,.035,.03):h<.65?vec3(.16,.09,.05):h<.8?vec3(.4,.27,.13):vec3(.5);}
void main(){
 float id=aFan.x,side=aFan.y;                                       // side: 0 left team's fan, 1 right team's, .5 neutral
 float ch=side<.25?uCheer.x:side>.75?uCheer.y:(uCheer.x+uCheer.y)*.45;
 float eager=h1(id+3.);float up=smoothstep(eager*.75,eager*.75+.25,ch);      // how far this fan is out of the seat
 float beat=sin(uT*(5.5+2.5*h1(id))+id*6.283);
 vec3 p=position,n=normal;
 if(aPart.y!=0.){                                                   // arms swing up from the shoulder
  float a=mix(.18+.12*sin(uT*1.3+id*9.),2.55+.35*beat+.3*h1(id+7.),up*step(.25,h1(id+11.+aPart.y)));float s=sin(a),c=cos(a);vec2 sh=vec2(aPart.y*.21,1.16);vec2 q=p.xy-sh;float k=aPart.y;
  p.xy=sh+vec2(c*q.x-k*s*q.y,k*s*q.x+c*q.y);n.xy=vec2(c*n.x-k*s*n.y,k*s*n.x+c*n.y);p.z+=.12*(1.-up);}
 float lean=.06*sin(uT*.9+id*20.)+.05*up*beat;p.x+=lean*max(0.,p.y-.6);
 p.y*=mix(.8,1.,max(up,step(.72,h1(id+5.))));p.y+=max(0.,beat)*.13*up;
 vec4 w=instanceMatrix*vec4(p,1.);vec3 wn=normalize(mat3(instanceMatrix)*n);
 vec3 shirt=instanceColor;vC=aPart.x<.5?shirt:aPart.x<1.5?skin(h1(id+1.)):aPart.x<2.5?(h1(id+4.)<.3?shirt*.8:hair(h1(id+2.))):vec3(.05,.06,.1);
 vec3 toC=normalize(vec3(-w.x,7.,-w.z));float key=max(0.,dot(wn,toC));float top=max(0.,wn.y);
 vLit=(.10+.55*key+.25*top)*uHouse+.045+.10*key*min(1.,length(uCheer));
 gl_Position=projectionMatrix*modelViewMatrix*w;}`;
const CROWD_F=`varying vec3 vC;varying float vLit;uniform vec3 uTint;void main(){gl_FragColor=vec4(vC*vLit*uTint,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`;
function crowd(slots,teams,U,hi,lite){
 const g=person(hi,lite),m=new TH.ShaderMaterial({vertexShader:CROWD_V,fragmentShader:CROWD_F,uniforms:U});
 const im=new TH.InstancedMesh(g,m,slots.length),mt=new TH.Matrix4(),q=new TH.Quaternion(),e=new TH.Euler(),c=new TH.Color(),fan=new Float32Array(slots.length*2);
 im.setColorAt(0,c);const pc=teams.map(GB.col),sc=teams.map(second),nt=["#2b313d","#c9ccd2","#3a4660","#4d2c2c","#20242c","#7d8088"];
 slots.forEach(([x,y,z,sd],i)=>{const r=rnd(sd*9.1+2),h=.93+rnd(sd*5.3)*.14;q.setFromEuler(e.set(0,Math.atan2(-x,-z)+(rnd(sd*2.7)-.5)*.35,0));mt.compose(new TH.Vector3(x,y,z),q,new TH.Vector3(h,h,h));im.setMatrixAt(i,mt);
  const home=(x<0?0:1),mine=rnd(sd*3.3)<.86?home:1-home;let side=.5;if(r<.5){c.set(pc[mine]);side=mine}else if(r<.72){c.set(sc[mine]);side=mine}else c.set(nt[Math.floor(rnd(sd*7.7)*nt.length)]);
  c.multiplyScalar(.75+rnd(sd*4.1)*.5);im.setColorAt(i,c);fan[i*2]=rnd(sd*1.7);fan[i*2+1]=side});
 g.setAttribute("aFan",new TH.InstancedBufferAttribute(fan,2));im.frustumCulled=false;return im;
}

// ---------- soft light shafts: additive cones that fade at their edges and along their length ----------
const BEAM_V=`varying vec3 vN,vV;varying float vH;void main(){vH=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`;
const BEAM_F=`varying vec3 vN,vV;varying float vH;uniform vec3 uC;uniform float uA,uT;
void main(){float f=abs(dot(normalize(vN),normalize(vV)));float a=pow(f,2.4)*pow(vH,1.7);a*=1.8;a*=.86+.14*sin(vH*9.-uT*.7);gl_FragColor=vec4(uC*a*uA,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`;
let beamG=null;
function beamGeo(){if(!beamG){beamG=new TH.CylinderGeometry(.16,1,1,28,1,true);beamG.translate(0,-.5,0);beamG.userData.gbCached=true}return beamG}
function beam(col,len,rad){const m=new TH.Mesh(beamGeo(),new TH.ShaderMaterial({vertexShader:BEAM_V,fragmentShader:BEAM_F,uniforms:{uC:{value:new TH.Color(col)},uA:{value:.2},uT:{value:0}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,side:TH.FrontSide}));m.scale.set(rad,len,rad);m.renderOrder=5;return m}
// soft cloud sprite texture for haze and smoke
let puffT=null;
function puffTex(){if(puffT)return puffT;const n=128,[c,x]=canvas(n,n),im=x.createImageData(n,n),f=GB.rc.fbm;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const dx=i/n-.5,dy=j/n-.5,r=Math.hypot(dx,dy)*2,v=f(i/n*5,j/n*5,5,21,4),a=cl((1-r)*1.5,0,1)*cl((v-.28)*2.1,0,1);const o=(j*n+i)*4;im.data[o]=im.data[o+1]=im.data[o+2]=255;im.data[o+3]=a*255}x.putImageData(im,0,0);puffT=new TH.CanvasTexture(c);puffT.userData.gbCached=true;return puffT}
// camera-facing cloud cards in one draw call; per-card position, size, spin, opacity and tint
function puffs(max,blend){
 const g=new TH.InstancedBufferGeometry(),b=new TH.PlaneGeometry(1,1);g.index=b.index;g.setAttribute("position",b.attributes.position);g.setAttribute("uv",b.attributes.uv);
 const a=new TH.InstancedBufferAttribute(new Float32Array(max*4),4),d=new TH.InstancedBufferAttribute(new Float32Array(max*4),4),r=new TH.InstancedBufferAttribute(new Float32Array(max),1);a.setUsage(TH.DynamicDrawUsage);d.setUsage(TH.DynamicDrawUsage);g.setAttribute("aP",a);g.setAttribute("aD",d);g.setAttribute("aR",r);
 const m=new TH.ShaderMaterial({uniforms:{map:{value:puffTex()}},transparent:true,depthWrite:false,blending:blend||TH.NormalBlending,
  vertexShader:`attribute vec4 aP,aD;attribute float aR;varying vec2 vU;varying vec4 vD;void main(){vU=uv;vD=aD;vec4 m=modelViewMatrix*vec4(aP.xyz,1.);float c=cos(aR),s=sin(aR);vec2 q=mat2(c,s,-s,c)*position.xy;m.xy+=q*aP.w;vD.a*=smoothstep(.6,3.,-m.z);gl_Position=projectionMatrix*m;}`,
  fragmentShader:`uniform sampler2D map;varying vec2 vU;varying vec4 vD;void main(){float a=texture2D(map,vU).a*vD.a;gl_FragColor=vec4(vD.rgb,a);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`});
 const o=new TH.Mesh(g,m);o.frustumCulled=false;o.renderOrder=6;let n=0;g.instanceCount=0;
 return{mesh:o,begin(){n=0},add(x,y,z,s,rot,al,c){if(n>=max||al<=.004)return;a.setXYZW(n,x,y,z,s);d.setXYZW(n,c.r,c.g,c.b,al);r.setX(n,rot);n++},end(){g.instanceCount=n;a.needsUpdate=d.needsUpdate=r.needsUpdate=true}};
}

// ---------- build ----------
function build(renderer,theme,teams,q){
 const S=new TH.Scene(),A={scene:S,theme,teams,q},ug=theme==="underground",st=theme==="stadium",hiQ=q==="high",loQ=q==="low";
 const lc=lightCols(teams);A.cols=lc;const fogC=ug?0x0d0616:st?0x060c1a:0x05070e;
 S.fog=new TH.FogExp2(fogC,st?.008:.013);S.background=new TH.Color(fogC);
 S.environment=GB.rc.environment(renderer,{sky:[st?"#020615":"#05060b","#"+new TH.Color(fogC).getHexString()],ground:st?"#173a22":"#0c0f18",bowl:"#0a0d18",
  banks:[{color:"#fff6e8",intensity:3,count:8,height:16,radius:26,w:9,h:3},{color:ug?"#ff2bd6":"#8fb4ff",intensity:1.5,count:4,height:9,radius:28,w:12,h:2,off:.4}]});
 const mesh=(g,m,x=0,y=0,z=0,p=S)=>{const o=new TH.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
 // surfaces far from the camera use plain diffuse shading; only the platform, rig and screens' frames near the fight reflect
 const dif=({roughness,metalness,...o})=>new TH.MeshLambertMaterial(o),
  std=o=>new TH.MeshStandardMaterial(o),basic=o=>new TH.MeshBasicMaterial({toneMapped:false,...o});
 A.glow=[];                                    // self-lit parts that follow the lighting cues: [material, base color, group]
 const lit=(col,grp,k=1)=>{const m=basic({color:col});A.glow.push([m,new TH.Color(col).multiplyScalar(k),grp]);return m};
 // platform
 const pm=std({color:ug?0x1a0f26:0x151b2b,roughness:.45,metalness:.55});
 const plat=mesh(new TH.CylinderGeometry(7.3,7.8,.55,48),pm,0,-.285);plat.receiveShadow=true;
 const top=mesh(new TH.CircleGeometry(7.1,96),new (hiQ?TH.MeshPhysicalMaterial:TH.MeshStandardMaterial)({map:floorTex(theme,teams),color:0xb8b8b8,normalMap:GB.rc.texOf(GB.rc.pbr.paint(256).normal,{rep:true}),normalScale:new TH.Vector2(.18,.18),roughness:.62,metalness:0,...(hiQ?{clearcoat:.3,clearcoatRoughness:.35}:{roughness:.55})}),0,.004);top.rotation.x=-Math.PI/2;top.receiveShadow=true;
 for(const s of[0,1]){const h=mesh(new TH.TorusGeometry(7.16,.045,6,64,Math.PI),lit(lc[s],s,1.3),0,.01);h.rotation.set(-Math.PI/2,0,s?-Math.PI/2:Math.PI/2)}
 // lower ring of lights on the platform skirt
 {const n=48,im=new TH.InstancedMesh(new TH.BoxGeometry(.34,.07,.03),lit(ug?0x1de9ff:0xfff2d8,2),n),m=new TH.Matrix4();for(let k=0;k<n;k++){const a=k/n*TAU;m.makeRotationY(Math.PI/2-a);m.setPosition(Math.cos(a)*7.62,-.3,Math.sin(a)*7.62);im.setMatrixAt(k,m)}S.add(im)}
 // surrounding floor
 let gm;if(st){const [c,x]=canvas(512,512);for(let k=0;k<8;k++){x.fillStyle=k%2?"#235f38":"#1b5030";x.fillRect(k*64,0,64,512)}x.fillStyle=x.createPattern(L.noiseTile(128,5,"#0b2414","#8fd59a"),"repeat");x.fillRect(0,0,512,512);x.fillStyle="rgba(255,255,255,.75)";for(let k=0;k<8;k++)x.fillRect(k*64-2,0,4,512);const t=ctex(c,{rep:true});t.repeat.set(4,4);gm=dif({map:t})}
 else gm=dif({color:ug?0x120a18:0x0a0d16,roughness:.38,metalness:.35});
 const ground=mesh(new TH.CircleGeometry(80,64),gm,0,-.56);ground.rotation.x=-Math.PI/2;
 // stands: one stepped surface, open at both tunnels
 const rows=ug?7:st?17:15,R0=ug?14.5:16.2,rise=.56,prof=[];const wallY=.95;
 prof.push(new TH.Vector2(R0-.5,-.56),new TH.Vector2(R0-.5,wallY));for(let r=0;r<rows;r++){const y=wallY-.25+r*rise,x=R0-.5+r*.98;prof.push(new TH.Vector2(x+.02,y),new TH.Vector2(x+.98,y));prof.push(new TH.Vector2(x+.98,y+rise))}
 const gapA=.2,sm1=dif({color:ug?0x1a1420:0x111728,roughness:.9,side:TH.DoubleSide});
 for(const h of[0,1])mesh(new TH.LatheGeometry(prof,64,h?Math.PI/2+gapA:-Math.PI/2+gapA,Math.PI-gapA*2),sm1);
 // fans
 const near=[],far=[];let sd=1;const want=loQ?.4:q==="medium"?.62:.92;
 for(let r=0;r<rows;r++){const rad=R0+r*.98,y=wallY-.25+r*rise,n=Math.floor(TAU*rad/.66);
  for(let k=0;k<n;k++){sd++;const a=(k+(r%2)*.5)/n*TAU;if(Math.abs(Math.sin(a))<Math.sin(gapA+.05))continue;const sec=(a/TAU*28)%1;if(sec<.07||rnd(sd*1.37)>want)continue;(r<(loQ?0:3)?near:far).push([Math.cos(a)*(rad+(rnd(sd)-.5)*.12),y,Math.sin(a)*(rad+(rnd(sd)-.5)*.12),sd])}}
 A.U={uT:{value:0},uCheer:{value:new TH.Vector2()},uHouse:{value:1},uWave:{value:0},uTint:{value:new TH.Color(ug?0xd9b6ff:st?0xdfe8ff:0xfff0e0)}};
 if(near.length)S.add(crowd(near,teams,A.U,true));S.add(crowd(far,teams,A.U,false,loQ));A.fans=near.length+far.length;
 // phone lights in the stands
 {const all=near.concat(far),n=Math.min(260,all.length),pos=new Float32Array(n*3),ph=new Float32Array(n);for(let i=0;i<n;i++){const s=all[Math.floor(rnd(i*3.3)*all.length)];pos.set([s[0]*.985,s[1]+1.35,s[2]*.985],i*3);ph[i]=rnd(i*8.1)}
  const g=new TH.BufferGeometry();g.setAttribute("position",new TH.BufferAttribute(pos,3));g.setAttribute("ph",new TH.BufferAttribute(ph,1));A.PU={uT:A.U.uT,uA:{value:1}};
  const p=new TH.Points(g,new TH.ShaderMaterial({uniforms:A.PU,transparent:true,depthWrite:false,blending:TH.AdditiveBlending,vertexShader:`attribute float ph;uniform float uT,uA;varying float a;void main(){a=uA*smoothstep(.55,1.,sin(uT*(.25+ph*.35)+ph*50.));vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(70./-m.z,1.5,7.);gl_Position=projectionMatrix*m;}`,fragmentShader:`varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.85,.93,1.)*a*max(0.,1.-d),1.);}`}));p.frustumCulled=false;S.add(p)}
 // ribbon board on the wall in front of the first row
 A.rib=ribbonTex(teams);A.rib.repeat.set(-6,1);const rm=basic({map:A.rib,side:TH.BackSide});A.glow.push([rm,new TH.Color(1,1,1),2]);
 for(const h of[0,1])mesh(new TH.CylinderGeometry(R0-.52,R0-.52,.8,64,1,true,h?Math.PI/2+gapA:-Math.PI/2+gapA,Math.PI-gapA*2),rm,0,.42);
 // tunnels: lit portal frames, walkway strips and a dark interior
 for(const s of[0,1]){const k=s?1:-1,g=new TH.Group();g.position.set(k*(R0-.2),0,0);g.rotation.y=k*-Math.PI/2;S.add(g);
  const dark=dif({color:0x141a28,roughness:.6,metalness:.4});for(const e of[-1,1])mesh(new TH.BoxGeometry(1.1,5.2,1.6),dark,e*3.05,2,-.2,g);mesh(new TH.BoxGeometry(7.2,1.5,1.6),dark,0,5.1,-.2,g);
  mesh(new TH.PlaneGeometry(5,5),basic({color:0x020308}),0,2,-.7,g);
  const fr=lit(lc[s],s,1.5);for(const e of[-1,1])mesh(new TH.BoxGeometry(.1,4.9,.08),fr,e*2.46,1.9,.64,g);mesh(new TH.BoxGeometry(5.02,.1,.08),fr,0,4.32,.64,g);
  const [c,x]=canvas(1024,192);x.fillStyle=GB.col(teams[s]);x.fillRect(0,0,1024,192);x.fillStyle=second(teams[s]);x.fillRect(0,176,1024,16);x.font=font(120);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.fillText(GB.nick(teams[s]).toUpperCase(),512,92,960);const nm=basic({map:ctex(c)});A.glow.push([nm,new TH.Color(.9,.9,.9),s]);mesh(new TH.PlaneGeometry(6.4,1.2),nm,0,5.12,.62,g);
  for(const e of[-1,1]){const w=mesh(new TH.BoxGeometry(R0-8,.05,.07),fr,k*(R0+7.6)/2,-.52,e*1.9)}
  const ramp=mesh(new TH.BoxGeometry(R0-7.4,.5,3.6),pm,k*(R0+7.2)/2,-.27);ramp.receiveShadow=true}
 // overhead
 A.beams=[];const by=st?17:13.2,br=st?12:8.6;
 if(!st){for(const [r,y] of[[br,by+.35],[br,by+1.25]])mesh(new TH.TorusGeometry(r,.07,6,56),dif({color:0x39404e,metalness:.8,roughness:.4}),0,y).rotation.x=Math.PI/2;
  {const n=56,im=new TH.InstancedMesh(new TH.CylinderGeometry(.03,.03,1.28,5),dif({color:0x39404e,metalness:.8,roughness:.4}),n),m=new TH.Matrix4(),e=new TH.Euler();for(let k=0;k<n;k++){const a=(k+.5)/n*TAU;m.makeRotationFromEuler(e.set(0,-a,0));m.multiply(new TH.Matrix4().makeRotationX(k%2?.78:-.78));m.setPosition(Math.cos(a)*br,by+.8,Math.sin(a)*br);im.setMatrixAt(k,m)}S.add(im)}
  mesh(new TH.CylinderGeometry(44,44,30,48,1,true),dif({color:0x080a12,side:TH.BackSide,roughness:1}),0,12);mesh(new TH.CircleGeometry(44,48),basic({color:0x030409,side:TH.DoubleSide}),0,26).rotation.x=Math.PI/2;
  {const n=14,im=new TH.InstancedMesh(new TH.BoxGeometry(.5,.6,80),dif({color:0x141824,roughness:.8}),n),m=new TH.Matrix4();for(let k=0;k<n;k++){m.makeTranslation((k-6.5)*5.4,23.5,0);im.setMatrixAt(k,m)}S.add(im)}
 }else{
  const n=700,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd(i)*TAU,e=.15+rnd(i*3)*1.25;pos.set([Math.cos(a)*Math.cos(e)*300,Math.sin(e)*300,Math.sin(a)*Math.cos(e)*300],i*3)}
  const sg=new TH.BufferGeometry();sg.setAttribute("position",new TH.BufferAttribute(pos,3));S.add(new TH.Points(sg,new TH.PointsMaterial({color:0xaec2ea,size:1.4,sizeAttenuation:false,fog:false})));
  for(const [x,z] of[[-27,-24],[27,-24],[-27,24],[27,24]]){mesh(new TH.CylinderGeometry(.35,.7,30,8),dif({color:0x2a3142,metalness:.6,roughness:.5}),x,15,z);const lb=mesh(new TH.BoxGeometry(6,3.4,.5),lit(0xfff8e6,3,1.4),x,30,z);lb.lookAt(0,0,0)}}
 // moving-head beams on the rig
 {const n=loQ?6:10,cans=new TH.InstancedMesh(new TH.CylinderGeometry(.2,.26,.6,10),dif({color:0x11141c,metalness:.6,roughness:.4}),n),m=new TH.Matrix4();
  for(let k=0;k<n;k++){const a=(k+.5)/n*TAU,x=Math.cos(a)*br,z=Math.sin(a)*br,s=x<0?0:1;const b=beam(0xffffff,by+1,2.1);b.position.set(x,by,z);S.add(b);m.makeTranslation(x,by+.1,z);cans.setMatrixAt(k,m);A.beams.push({m:b,x,z,a,side:s,k})}if(!st)S.add(cans)}
 // tunnel follow spots, only used in the entrances and for the champion
 A.spot=beam(0xffffff,16,1.5);A.spot.position.set(0,15,3);S.add(A.spot);
 // video screens
 const [bc]=canvas(1024,512);A.board={c:bc,t:ctex(bc)};const bm=basic({map:A.board.t});A.glow.push([bm,new TH.Color(.92,.92,.92),2]);
 if(!st){A.cube=new TH.Group();A.cube.position.y=10.6;S.add(A.cube);for(let k=0;k<4;k++){const a=k*Math.PI/2,o=mesh(new TH.PlaneGeometry(5.2,2.6),bm,Math.sin(a)*2.66,0,Math.cos(a)*2.66,A.cube);o.rotation.y=a}mesh(new TH.BoxGeometry(5.3,2.8,5.3),dif({color:0x07090f,metalness:.6,roughness:.4}),0,0,0,A.cube)}
 for(const s of(st?[-1]:[-1,1])){const o=mesh(new TH.PlaneGeometry(st?16:11,st?8:5.5),bm,0,st?20:19.6,s*(st?33:29.5));if(s>0)o.rotation.y=Math.PI;mesh(new TH.BoxGeometry(st?16.6:11.5,st?8.6:6,.4),dif({color:0x07090f,metalness:.5,roughness:.5}),0,st?20:19.6,s*(st?33.3:29.8))}
 if(ug){ // brick club walls, pipes and neon
  const [c,x]=canvas(512,256);x.fillStyle="#2a1613";x.fillRect(0,0,512,256);for(let r=0;r<8;r++)for(let k=0;k<9;k++){x.fillStyle=shade("#5a2a20",(rnd(r*31+k)-.5)*.35);x.fillRect(k*64-(r%2)*32+2,r*32+2,60,28)}const t=ctex(c,{rep:true});t.wrapS=t.wrapT=TH.RepeatWrapping;t.repeat.set(12,5);
  mesh(new TH.CylinderGeometry(23.5,23.5,24,40,1,true),dif({map:t,side:TH.BackSide}),0,12);
  const neon=(txt,col,px,y,z,ry)=>{const [c2,k]=canvas(512,128);k.font=font(70);k.textAlign="center";k.textBaseline="middle";k.shadowColor=col;k.shadowBlur=24;k.fillStyle=col;k.fillText(txt,256,64);k.shadowBlur=0;k.fillStyle="#fff";k.globalAlpha=.65;k.fillText(txt,256,64);const m=basic({map:ctex(c2),transparent:true,depthWrite:false});A.glow.push([m,new TH.Color(1.1,1.1,1.1),2]);mesh(new TH.PlaneGeometry(8,2),m,px,y,z).rotation.y=ry};
  neon("GRUDGE BOWL","#ff2bd6",-9,8,-20.6,.42);neon("1,000 BATTLES","#1de9ff",9,8,-20.6,-.42);neon("ARCADE","#ffe14d",0,8.4,22.6,Math.PI)}
 // lights
 A.hemi=new TH.HemisphereLight(ug?0xa070ff:0x8fa9dd,0x0c0c14,.3);S.add(A.hemi);
 A.key=new TH.SpotLight(0xfff4e4,2.8,60,.5,.6,1);A.key.position.set(3,19,10);S.add(A.key,A.key.target);
 if(!loQ){A.key.castShadow=true;A.key.shadow.mapSize.setScalar(hiQ?2048:1024);A.key.shadow.bias=-.0003;A.key.shadow.normalBias=.02;A.key.shadow.camera.near=8;A.key.shadow.camera.far=36;A.key.shadow.radius=3}
 A.fill=new TH.DirectionalLight(0xbcd2ff,.5);A.fill.position.set(-8,9,18);S.add(A.fill);
 A.rims=lc.map((c,s)=>{const l=new TH.SpotLight(ug?(s?0x1de9ff:0xff2bd6):c.clone().lerp(new TH.Color(1,1,1),.22),4,40,.75,.7,1);l.position.set((s?1:-1)*9,6.5,-7);l.target.position.set((s?1:-1)*1,1.4,0);S.add(l,l.target);return l});
 A.point=new TH.PointLight(0xffffff,0,14,2);S.add(A.point);                 // carried by abilities, so their glow really lights the scene
 // haze and dust
 A.haze=puffs(loQ?14:30);S.add(A.haze.mesh);
 {const n=loQ?90:260,pos=new Float32Array(n*3);for(let i=0;i<n;i++)pos.set([(rnd(i*1.1)-.5)*22,rnd(i*2.3)*9,(rnd(i*3.7)-.5)*22],i*3);const g=new TH.BufferGeometry();g.setAttribute("position",new TH.BufferAttribute(pos,3));
  A.dustU={uT:A.U.uT,uA:{value:.5}};const p=new TH.Points(g,new TH.ShaderMaterial({uniforms:A.dustU,transparent:true,depthWrite:false,blending:TH.AdditiveBlending,vertexShader:`uniform float uT,uA;varying float a;void main(){vec3 p=position;p.y=mod(p.y+uT*.09+sin(uT*.2+p.x)*.2,9.);p.x+=sin(uT*.13+p.z*2.)*.6;p.z+=cos(uT*.11+p.x)*.5;vec4 m=modelViewMatrix*vec4(p,1.);a=uA*smoothstep(1.,3.5,-m.z)*(.4+.6*fract(position.x*7.3));gl_PointSize=clamp(26./-m.z,1.,5.);gl_Position=projectionMatrix*m;}`,fragmentShader:`varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.95,.86)*a*max(0.,1.-d)*.55,1.);}`}));p.frustumCulled=false;S.add(p)}
 return A;
}

// ---------- lighting cues. Each event has a look; looks cross-fade, so nothing strobes ----------
const LOOK={ // key, house (crowd), fill, rims, beams, signs, spot
 open:{key:1,house:1,fill:.8,rim:.9,beam:1,sign:1,spot:0},introA:{key:.42,house:.34,fill:.45,rim:1.1,beam:.55,sign:1,spot:1},face:{key:.7,house:.4,fill:.35,rim:1.5,beam:.7,sign:.9,spot:0},
 tape:{key:.8,house:.22,fill:.7,rim:1.2,beam:.6,sign:.8,spot:0},round:{key:.95,house:.55,fill:.7,rim:1,beam:1,sign:1,spot:0},x:{key:1,house:.36,fill:.72,rim:1.1,beam:.8,sign:1,spot:0},rend:{key:.95,house:.6,fill:.7,rim:1.1,beam:1,sign:1,spot:0},
 deciderIn:{key:.6,house:.35,fill:.5,rim:1.4,beam:.7,sign:.8,spot:0},replay:{key:.95,house:.4,fill:.65,rim:1.3,beam:.55,sign:.7,spot:0},winner:{key:.85,house:.7,fill:.8,rim:1.3,beam:1.1,sign:1,spot:1},cele:{key:1,house:1,fill:.9,rim:1.3,beam:1.2,sign:1,spot:.7},stats:{key:.75,house:.8,fill:.7,rim:1,beam:.9,sign:.8,spot:.4}};
LOOK.introB=LOOK.introA;
const _q=new TH.Quaternion(),_u=new TH.Vector3(0,-1,0),_v=new TH.Vector3(),_c=new TH.Color(),_w=new TH.Color(1,1,1);
// st: {t (screen time), e, prev, side pulses [a,b], cheer [a,b], focus Vector3, champ}
function update(A,st){
 const t=st.t,e=st.e,b=LOOK[e.k]||LOOK.x,a=st.prev?LOOK[st.prev.k]||LOOK.x:null,u=a?sm((t-e.t0)/.9):1,g=k=>a?lerp(a[k],b[k],u):b[k];
 // power-up: the banks come on one after another in the opening
 const on=k=>e.k==="open"?sm((t-e.t0-1.1-k*.34)/.42):1,all=(on(1)+on(3)+on(5)+on(7))/4;
 A.U.uT.value=t;A.U.uCheer.value.set(st.cheer[0],st.cheer[1]);A.U.uHouse.value=g("house")*(.06+.94*all);A.PU.uA.value=1.2-.8*A.U.uHouse.value;
 A.hemi.intensity=(A.theme==="stadium"?.42:.3)*(.12+.88*all);A.key.intensity=(A.theme==="stadium"?2.5:2.9)*g("key")*on(5);A.fill.intensity=.55*g("fill")*on(4);
 A.key.target.position.set(st.focus.x,0,st.focus.z);A.key.position.set(st.focus.x+3,19,st.focus.z+10);
 A.rims.forEach((l,k)=>{l.intensity=(2.7*g("rim")+3.2*st.pulse[k])*on(2+k)});
 for(const [m,c,grp] of A.glow)m.color.copy(c).multiplyScalar(g("sign")*(grp===3?on(6):grp===2?on(0):on(2+grp))*(grp<2?1+.55*st.pulse[grp]:1));
 const solo=e.k==="introA"?0:e.k==="introB"?1:(e.k==="winner"||e.k==="cele"||e.k==="stats")&&!e.draw?e.w:-1;
 A.beams.forEach((o,k)=>{const sw=Math.sin(t*.33+k*1.9)*.5,aim=e.k==="open"||e.k==="round"||e.k==="rend"||e.k==="cele"?1:.45;
  _v.set(st.focus.x*.6+Math.cos(o.a+2.6+sw)*4.6*aim,0,st.focus.z*.6+Math.sin(o.a+2.6+sw)*4.6*aim).sub(o.m.position).normalize();o.m.quaternion.setFromUnitVectors(_u,_v);
  const sd=solo>=0?solo:o.side,U=o.m.material.uniforms;U.uC.value.copy(A.cols[sd]).lerp(_w,k%2?.62:.15);U.uA.value=(.1+.1*st.pulse[sd])*g("beam")*on(k*.7);U.uT.value=t});
 const sp=A.spot.material.uniforms;_v.set(st.spot.x,0,st.spot.z).sub(A.spot.position).normalize();A.spot.quaternion.setFromUnitVectors(_u,_v);sp.uA.value=.2*g("spot");sp.uC.value.set(0xfff3df);A.spot.visible=sp.uA.value>.004;
 A.rib.offset.x=(t*.012)%1;if(A.cube)A.cube.rotation.y=t*.06;
 A.dustU.uA.value=.6*(.2+.8*all);
 // low haze drifting around the platform, brighter where a team's light catches it
 const H=A.haze,n=A.q==="low"?14:30;H.begin();for(let k=0;k<n;k++){const an=k*2.399+t*.018*(k%2?1:-1),r=8.2+rnd(k*3.1)*5.5,x=Math.cos(an)*r,z=Math.sin(an)*r*1.0;_c.copy(A.cols[x<0?0:1]).lerp(_w,.35).multiplyScalar(.2+.25*st.pulse[x<0?0:1]+.1*g("rim"));H.add(x,.15+rnd(k)*.9,z,5+rnd(k*7)*3.5,k*1.3+t*.03,(.16+.05*Math.sin(t*.3+k))*(.3+.7*all),_c)}H.end();
}

// ---------- video board content ----------
function board(A,key,draw){if(A.boardKey===key)return;A.boardKey=key;const x=A.board.c.getContext("2d");x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;draw(x);A.board.t.needsUpdate=true}
GB.cineArena={build,update,board,puffs,beam,lightCols,second,sm};
}
}
