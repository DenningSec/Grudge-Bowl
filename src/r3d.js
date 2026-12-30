// Grudge Bowl 3D renderer for the arcade game (Three.js, WebGL).
// It only reads the game state that game.js already keeps (positions, velocities, ball, phase, score)
// plus the events game.js emits (throw, catch, tackle...). It never changes the rules.
// World axes: X = across the field (yards, 0 at the middle), Y = up, Z = 60 - yards downfield.
// The offense always attacks toward -Z, so the camera sits at +Z behind it.
{
const TH=window.THREE;
if(TH){
const FW=53.3,CY=FW/2;                       // field width, middle
const wx=y=>y-CY,wz=x=>60-x;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,hyp=Math.hypot;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const rnd=s=>{const a=Math.sin(s*12.9898)*43758.5453;return a-Math.floor(a)};
const TAU=Math.PI*2;
const QP={
 high:  {pr:2,   shadow:2048,crowd:15000,extras:true, field:4096},
 medium:{pr:1.25,shadow:1024,crowd:7000, extras:true, field:4096},
 low:   {pr:.85, shadow:0,   crowd:2600, extras:false,field:2048}
};

// ---------- small helpers ----------
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return[c,c.getContext("2d")]}
let maxAniso=1;
function ctex(c,o={}){
 const t=new TH.CanvasTexture(c);t.encoding=TH.sRGBEncoding;t.anisotropy=Math.min(maxAniso,o.aniso||4);
 if(o.rep){t.wrapS=t.wrapT=TH.RepeatWrapping}
 return t;
}
const hex=h=>new TH.Color(h);
const lum=h=>{const c=hex(h);return .2126*c.r+.7152*c.g+.0722*c.b};
function shade(h,f){const c=hex(h);if(f<0)c.multiplyScalar(1+f);else c.lerp(new TH.Color(1,1,1),f);return"#"+c.getHexString()}
// merge simple geometries (position, normal, uv) into one, so a group of parts costs one draw call
function merge(list){
 const pos=[],nor=[],uv=[];
 for(const [geo,m] of list){
  const gg=(geo.index?geo.toNonIndexed():geo.clone());if(m)gg.applyMatrix4(m);
  pos.push(...gg.attributes.position.array);nor.push(...gg.attributes.normal.array);
  if(gg.attributes.uv)uv.push(...gg.attributes.uv.array);else for(let i=0;i<gg.attributes.position.count;i++)uv.push(0,0);
  gg.dispose();if(gg!==geo)geo.dispose();
 }
 const out=new TH.BufferGeometry();
 out.setAttribute("position",new TH.Float32BufferAttribute(pos,3));out.setAttribute("normal",new TH.Float32BufferAttribute(nor,3));out.setAttribute("uv",new TH.Float32BufferAttribute(uv,2));
 return out;
}
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new TH.Matrix4().compose(new TH.Vector3(x,y,z),new TH.Quaternion().setFromEuler(new TH.Euler(rx,ry,rz)),new TH.Vector3(sx,sy,sz));
const FONT="900 {S}px 'Arial Black','Chakra Petch',Impact,sans-serif";
const font=s=>FONT.replace("{S}",Math.round(s));

// ---------- textures ----------
function noiseTile(n,seed,dark,light){
 const [c,x]=canvas(n,n);
 for(let i=0;i<n*n*.45;i++){const r=rnd(i*3.1+seed),q=rnd(i*7.7+seed*2);x.fillStyle=r<.5?dark:light;x.globalAlpha=.05+q*.1;
  const px=rnd(i+seed*5)*n,py=rnd(i*1.3+seed*9)*n;x.fillRect(px,py,1,2+q*3)}
 return c;
}
// u runs around the ball, v from tip to tip: four seams meet at the tips, one short row of laces sits on the top seam
function ballCanvas(){
 const [c,x]=canvas(256,256);const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,"#6b3412");g.addColorStop(.5,"#8f4b1f");g.addColorStop(1,"#6b3412");
 x.fillStyle=g;x.fillRect(0,0,256,256);
 for(let i=0;i<2600;i++){x.fillStyle=`rgba(0,0,0,${.06+rnd(i)*.1})`;x.fillRect(rnd(i*2)*256,rnd(i*3)*256,1.5,1.5)}
 x.strokeStyle="#3a1a08";x.lineWidth=2;for(const u of[0,64,128,192,256]){x.beginPath();x.moveTo(u,0);x.lineTo(u,256);x.stroke()}
 x.fillStyle="#f4f1e8";x.fillRect(126.5,84,3,88);for(let k=0;k<8;k++)x.fillRect(119,86+k*11.5,18,4);
 return c;
}
function ballShape(){ // pointed at both ends instead of round
 const g=new TH.SphereGeometry(1,32,24);g.rotateX(Math.PI/2);const p=g.attributes.position;
 for(let i=0;i<p.count;i++){const z=p.getZ(i),r=hyp(p.getX(i),p.getY(i)),k=r>1e-5?.15*Math.pow(1-z*z,.72)/r:0;p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,z*.2625)}
 g.computeVertexNormals();return g;
}

// ---------- PBR surfaces ----------
// leather ball: pebble grain normal map, lace ridges, satin roughness
function ballMaterial(map){
 const det=GB.rc.cache.tex("ballDet",()=>{const w=256,h=256,hf=new Float32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let v=GB.rc.vnoise(i/2.2,j/2.2,116,8)*.35;const l=j-86;
   if(l>=-2&&l<86){if(Math.abs(i-128)<2)v+=.4;if(i>=119&&i<137&&l>=0&&l%11.5<4)v+=.9}
   if([0,64,128,192,256].some(u=>Math.abs(i-u)<2))v-=.5;hf[j*w+i]=v}
  const t=GB.rc.texOf(GB.rc.normalFromHeight(hf,w,h,2.2),{});t.userData.gbCached=true;return t});
 return new TH.MeshStandardMaterial({map,normalMap:det,roughness:.58,metalness:0,envMapIntensity:.7});
}

// ---------- uniforms (reusable kits for every team) ----------
const SKIN=["#f1c7a5","#d9a27b","#b97c55","#8d5a3b","#6a4129","#4a2c1c"];
function kitFor(t,away){
 const pc=GB.col(t),sc=t[3]==="#000000"?"#a5acaf":t[3];
 const jersey=away?"#f2f3f5":pc;
 let num=away?(lum(pc)>.75?sc:pc):(Math.abs(lum(sc)-lum(pc))>.25?sc:"#ffffff");
 let trim=away?sc:(num==="#ffffff"?sc:"#ffffff");
 if(trim===jersey)trim=pc;
 const pants=away?pc:(lum(pc)<.35?"#e7e9ee":"#f4f5f7");
 return{t,away,pc,sc,jersey,num,trim,pants,helmet:pc,socks:pc,glove:away?"#f2f2f2":"#151515",mats:{},jerseys:{}};
}
// ---------- player rig: a 16-bone skeleton driving one skinned mesh (athlete.js) ----------
const ROLE=GB.athlete.ROLE;
function makeRig(slot){
 const r=(GB.players&&GB.players.ready()?GB.players:GB.athlete).rig(slot);
 r.pose=new Float32Array(NP);r.tgt=new Float32Array(NP);
 r.yaw=0;r.phase=rnd(slot)*TAU;r.os=null;r.x=null;r.z=0;r.leap=null;r.down=null;r.aura=0;
 return r;
}

// ---------- poses ----------
const PK=["lean","twist","side","head","crouch","bodyP","bodyR","lift","shL","abL","elL","shR","abR","elR","hipL","knL","hipR","knR","lgL","lgR","yawOff"];
const NP=PK.length,I={};PK.forEach((k,i)=>I[k]=i);
const SNAP={crouch:1,bodyP:1,bodyR:1,lift:1,yawOff:1};
function zero(T){T.fill(0)}
function mix(T,k,v,w){const i=I[k];T[i]=T[i]+(v-T[i])*w}
function setLegsFromCrouch(T){
 // auto ground contact: pelvis height follows the straighter (planted) leg
 const h=(a,b)=>.48*Math.cos(a)+.46*Math.cos(b-a)+.06;
 const hL=h(T[I.hipL],T[I.knL]),hR=h(T[I.hipR],T[I.knR]);
 T[I.crouch]=Math.max(T[I.crouch],1-Math.max(hL,hR));
}
function applyPose(r,P){
 if(r.applyPose)return r.applyPose(P,I);
 const s=r;
 s.body.position.y=1-P[I.crouch]+P[I.lift];
 s.body.rotation.set(P[I.bodyP],0,P[I.bodyR]);
 s.spine.rotation.set(P[I.lean],P[I.twist],P[I.side]);
 s.head.rotation.set(P[I.head],-P[I.twist]*.6,0);
 s.shL.rotation.set(-P[I.shL],0,P[I.abL]);s.shR.rotation.set(-P[I.shR],0,-P[I.abR]);
 s.elL.rotation.x=-P[I.elL];s.elR.rotation.x=-P[I.elR];
 s.hipL.rotation.set(-P[I.hipL],0,P[I.lgL]);s.hipR.rotation.set(-P[I.hipR],0,-P[I.lgR]);
 s.knL.rotation.x=P[I.knL];s.knR.rotation.x=P[I.knR];
 s.anL.rotation.x=cl(P[I.hipL]-P[I.knL]-P[I.bodyP],-1,1);s.anR.rotation.x=cl(P[I.hipR]-P[I.knR]-P[I.bodyP],-1,1);
}

// ---------- the renderer ----------
let R=null,H={};    // H = helper functions from game.js
function create(stage,before){
 let renderer;
 try{renderer=GB.rc.makeRenderer(stage,before);if(!renderer)return null}
 catch(e){console.warn("WebGL unavailable, using the 2D renderer",e);return null}
 maxAniso=renderer.capabilities.getMaxAnisotropy();
 const pipe=GB.rc.pipeline(renderer,{aoRadius:1.1,targetFps:58});pipe.setGrade("broadcast");pipe.setTier(GB.cfg.quality());
 R={renderer,pipe,el:renderer.domElement,stage,scene:null,cam:new TH.PerspectiveCamera(40,16/9,.5,1400),rigs:[],teamsKey:"",built:false,fx:[]};
 R.cam.position.set(0,14,90);
 const ro=new ResizeObserver(resize);ro.observe(stage);R.ro=ro;
 resize();
 return R;
}
function resize(){
 if(!R)return;const w=R.stage.clientWidth||960,h=R.stage.clientHeight||540;
 R.pipe.resize(w,h);R.cam.aspect=w/h;R.cam.updateProjectionMatrix();
}
function dispose(o){o.traverse(n=>{if(n.isSkinnedMesh&&n.skeleton)n.skeleton.dispose()});GB.rc.disposeTree(o,x=>x===_glow)}

function build(g){
 const qn=GB.cfg.quality(),q=QP[qn];R.q=q;R.tier=GB.rc.tierOf(qn);R.pipe.setTier(qn);
 if(R.scene){dispose(R.scene)}
 const S=new TH.Scene();R.scene=S;R.teamsKey=g.t[0][0]+"|"+g.t[1][0];
 R.renderer.shadowMap.enabled=R.tier.shadow>0;
 // the venue: field, stands, crowd, weather, sky, lights and reflections (stadium.js)
 if(R.st)GB.stadium.dispose(R.st);
 R.st=GB.stadium.build({scene:S,teams:g.t,renderer:R.renderer,tierName:qn,tier:R.tier});
 R.env=R.st.envMap;S.environment=R.env;R.key=R.st.key;R.lamps=R.st.lamps;R.pipe.setGrade(R.st.look.grade);
 buildSideline(S,g,q);
 buildMarkers(S);
 // players
 if(R.kits)R.kits.forEach(k=>(GB.players||GB.athlete).disposeKit(k));
 R.rigs=[];for(let i=0;i<22;i++){const r=makeRig(i);r.root.visible=false;S.add(r.root);R.rigs.push(r)}
 R.kits=[kitFor(g.t[0],false),kitFor(g.t[1],true)];
 // soft contact shadows under every player and the ball (one instanced draw)
 R.contact=GB.rc.contactShadows(170);S.add(R.contact.mesh);
 // ball
 const bt=ctex(ballCanvas());
 R.ballMesh=new TH.Mesh(ballShape(),ballMaterial(bt));R.ballMesh.castShadow=true;S.add(R.ballMesh);
 // particles for bursts and fire trails
 const pn=500;R.pPos=new Float32Array(pn*3);R.pCol=new Float32Array(pn*3);
 const pg=new TH.BufferGeometry();pg.setAttribute("position",new TH.BufferAttribute(R.pPos,3));pg.setAttribute("color",new TH.BufferAttribute(R.pCol,3));
 R.parts=new TH.Points(pg,new TH.PointsMaterial({size:.45,vertexColors:true,map:glowTex(),transparent:true,depthWrite:false,blending:TH.AdditiveBlending}));R.parts.frustumCulled=false;S.add(R.parts);
 R.built=true;R.lastPoss=g.poss;R.lastP=null;R.camInit=false;R.swing=0;
 R.ev=[];
}
let _glow=null;
function glowTex(){if(_glow)return _glow;const [c,x]=canvas(64,64);const gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.25,"rgba(255,255,255,.7)");gr.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=gr;x.fillRect(0,0,64,64);_glow=new TH.CanvasTexture(c);return _glow}

// rounded-rectangle path around the field, offset outward by d (shared with the showdown through GB.r3lib)
function rr(ax,az,rc,n=10){
 const pts=[];const corner=(cx,cz,a0)=>{for(let i=0;i<=n;i++){const a=a0+i/n*Math.PI/2;pts.push([cx+Math.cos(a)*rc,cz+Math.sin(a)*rc,Math.cos(a),Math.sin(a)])}};
 corner(ax-rc,az-rc,0);corner(-(ax-rc),az-rc,Math.PI/2);corner(-(ax-rc),-(az-rc),Math.PI);corner(ax-rc,-(az-rc),Math.PI*1.5);
 return pts;
}
function ribbon(path,d,y0,y1,dIn,uScale){
 // a band from (offset d, height y0) to (offset d+dIn, height y1) around the bowl
 const pos=[],nor=[],uv=[];let u=0;
 for(let i=0;i<path.length;i++){
  const a=path[i],b=path[(i+1)%path.length];
  const A0=[a[0]+a[2]*d,y0,a[1]+a[3]*d],A1=[a[0]+a[2]*(d+dIn),y1,a[1]+a[3]*(d+dIn)],B0=[b[0]+b[2]*d,y0,b[1]+b[3]*d],B1=[b[0]+b[2]*(d+dIn),y1,b[1]+b[3]*(d+dIn)];
  const len=hyp(B0[0]-A0[0],B0[2]-A0[2]),u2=u+len/uScale;
  const e1=[A1[0]-A0[0],A1[1]-A0[1],A1[2]-A0[2]],e2=[B0[0]-A0[0],0,B0[2]-A0[2]];
  let nx=e1[1]*e2[2]-e1[2]*e2[1],ny=e1[2]*e2[0]-e1[0]*e2[2],nz=e1[0]*e2[1]-e1[1]*e2[0];const nl=hyp(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
  // face the field (inward/up)
  if(nx*a[2]+nz*a[3]>0||ny<-.01){nx=-nx;ny=-ny;nz=-nz}
  pos.push(...A0,...B0,...A1,...A1,...B0,...B1);for(let k=0;k<6;k++)nor.push(nx,ny,nz);
  uv.push(u,0,u2,0,u,1,u,1,u2,0,u2,1);u=u2;
 }
 const geo=new TH.BufferGeometry();geo.setAttribute("position",new TH.Float32BufferAttribute(pos,3));geo.setAttribute("normal",new TH.Float32BufferAttribute(nor,3));geo.setAttribute("uv",new TH.Float32BufferAttribute(uv,2));
 return geo;
}
function buildSideline(S,g,q){
 // skinned, animated reserves from the GLB asset (procedural figures above stay if the asset is unavailable)
 R.side=[];
 if(GB.players&&GB.players.ready())Promise.resolve().then(()=>{if(R.scene!==S||!R.kits)return;const AX=GB.field.HW+10.4,n=q.extras?11:6;
  for(const side of[0,1]){const sx=side?1:-1;for(let i=0;i<n;i++){const e=GB.players.reserve(R.kits[side],R.tier,i,side);if(!e)continue;
   e.o.position.set(sx*(AX-1.2-rnd(i*7+side)*2.6),0,-24+(i+.5)/n*48+(rnd(i*3+side)-.5)*2);e.o.rotation.y=(sx>0?-Math.PI/2:Math.PI/2)+(rnd(i*5+side)-.5)*.8;R.st.root.add(e.o);R.side.push(e)}}});
 else GB.assets.get("athlete").then(res=>{
  if(!res||R.scene!==S)return;const src=res.scene,idle=res.animations.find(c=>c.name==="idle"),cheer=res.animations.find(c=>c.name==="cheer");
  const AX=GB.field.HW+10.4,n=q.extras?11:6;
  for(const side of[0,1]){const sx=side?1:-1;
   for(let i=0;i<n;i++){const o=GB.gltf.clone(src);o.traverse(c=>{if(c.isSkinnedMesh){c.material=GB.athlete.kitMaterial(R.kits[side],R.tier);c.castShadow=true;c.frustumCulled=false}});
    o.position.set(sx*(AX-1.2-rnd(i*7+side)*2.6),0,-24+(i+.5)/n*48+(rnd(i*3+side)-.5)*2);o.rotation.y=(sx>0?-Math.PI/2:Math.PI/2)+(rnd(i*5+side)-.5)*.8;
    const s=1+rnd(i*11)*.08;o.scale.setScalar(s);R.st.root.add(o);
    const mx=new TH.AnimationMixer(o),a=mx.clipAction(idle);a.time=rnd(i*13+side)*idle.duration;a.timeScale=.85+rnd(i*17)*.3;a.play();
    R.side.push({o,mx,side,idle:a,cheer:cheer?mx.clipAction(cheer):null,cheering:false})}}
 });
}
function buildMarkers(S){
 const lineM=c=>new TH.MeshBasicMaterial({color:c,transparent:true,opacity:.8,depthWrite:false,toneMapped:false});
 R.los=new TH.Mesh(new TH.PlaneGeometry(FW,.3),lineM(0x3b8bff));R.los.rotation.x=-Math.PI/2;R.los.position.y=.03;S.add(R.los);
 R.fd=new TH.Mesh(new TH.PlaneGeometry(FW,.3),lineM(0xffd400));R.fd.rotation.x=-Math.PI/2;R.fd.position.y=.03;S.add(R.fd);
 const ringM=c=>new TH.MeshBasicMaterial({color:c,transparent:true,opacity:.95,depthWrite:false,toneMapped:false,side:TH.DoubleSide});
 R.ctrlRing=new TH.Mesh(new TH.RingGeometry(1,1.25,48),ringM(0xffd400));R.ctrlRing.rotation.x=-Math.PI/2;S.add(R.ctrlRing);
 R.chev=new TH.Mesh(new TH.ConeGeometry(.32,.5,3),new TH.MeshBasicMaterial({color:0xffd400,toneMapped:false}));R.chev.rotation.x=Math.PI;S.add(R.chev);
 R.target=new TH.Mesh(new TH.RingGeometry(.7,.95,36),ringM(0xffffff));R.target.rotation.x=-Math.PI/2;S.add(R.target);
 R.recRings=[];for(let i=0;i<5;i++){const m=new TH.Mesh(new TH.RingGeometry(.85,1.05,36),ringM(0x3ddc84));m.rotation.x=-Math.PI/2;S.add(m);R.recRings.push(m)}
 R.pick=new TH.Mesh(new TH.ConeGeometry(.3,.5,4),new TH.MeshBasicMaterial({color:0x3ddc84,toneMapped:false}));R.pick.rotation.x=Math.PI;S.add(R.pick);
 R.shield=new TH.Mesh(new TH.SphereGeometry(1.8,24,16),new TH.MeshBasicMaterial({color:0xffd400,transparent:true,opacity:.16,depthWrite:false,blending:TH.AdditiveBlending}));S.add(R.shield);
}

// ---------- events from game.js ----------
const v_replay=()=>!!(R&&R.replaying);
function ev(type,d,g){
 if(!R||!R.built)return;
 const PL=R.curP||[],idx=p=>typeof p==="number"?p:PL.indexOf(p),pl=p=>typeof p==="number"?PL[p]:p,os=(p,type,dur,extra)=>{const i=idx(p);if(i<0)return;const r=R.rigs[i];r.os={type,t:0,dur,...extra}};
 const now=performance.now()/1000,real=!!(GB.anim&&R.rigs&&R.rigs[0]&&R.rigs[0].realistic);
 switch(type){
  case"throw":os(d.p,"throw",.55);break;
  case"pitch":os(d.p,"pitch",.45,{to:pl(d.to)});break;
  case"handoff":os(d.p,"handoff",.5,{to:pl(d.to)});os(d.to,"take",.4);break;
  case"catch":os(d.p,"catch",.4);break;
  case"int":os(d.p,"int",2.6);{const q=pl(d.p);if(q&&!v_replay())GB.stadium.event(R.st,"int",{side:q.side})}break;
  case"swat":os(d.p,"swat",.6);break;
  case"inc":if(d.p)os(d.p,"drop",1.4);break;
  case"tackle":if(!d.big)os(d.c,"fall",1.9,{dir:1,by:pl(d.d)});os(d.d,"tackle",1.8,{c:pl(d.c),big:!!d.big});break;
  case"broke":os(d.d,"stumble",.9);if(real)os(d.c,"stiff",.45,{d:pl(d.d)});break;
  case"late":if(real)os(d.h,"hit",.75,{c:pl(d.v)});else os(d.h,"shove",.45);break;
  case"shed":if(real){os(d.p,"shed",.5,{move:d.move});if(d.move==="bull")os(d.b,"stumble",.6);else{const a=pl(d.p),b=pl(d.b);os(d.b,"beaten",.55,{dir:a&&b&&a.y>b.y?-1:1})}}else{os(d.p,"shove",.35);if(d.move==="bull")os(d.b,"stumble",.6)}break;
  case"td":{const sc=pl(d.p);if(!sc)break;os(sc,"celebrate",3.4,{v:sc.num%4});
   for(const q of PL)if(q!==sc){if(q.side===sc.side&&hyp(q.x-sc.x,q.y-sc.y)<22)os(q,"cheer",2.6,{delay:rnd(q.num)*.5});else if(q.side!==sc.side)os(q,"dejected",3)}
   R.hype=1;R.wave=1;if(!v_replay())GB.stadium.event(R.st,"td",{side:sc.side,x:wx(sc.y),z:wz(sc.x)});break}
  case"special":{if(!v_replay())GB.stadium.event(R.st,"special",{side:d.side});R.fx.push({k:"wave",t:0,dur:1.1,x:d.x,y:d.y,col:d.col});R.aura[d.side]=1.2;if(d.type==="stun")R.frozen[1-d.side]=now+d.dur;if(d.backfire)R.frozen[d.side]=now+1.1;
   if(real&&!d.backfire){let best=null,bd=1e9;for(const q of PL)if(q.side===d.side){const e=hyp(q.x-d.x,q.y-d.y);if(e<bd){bd=e;best=q}}if(best)os(best,"power",.9)}R.hype=Math.max(R.hype,.6);break}
  case"bighit":R.fx.push({k:"hit",t:0,dur:.5,x:d.x,y:d.y});R.hype=Math.max(R.hype,.7);break;
  case"first":R.hype=Math.max(R.hype,.35);if(d.side!==undefined&&!v_replay())GB.stadium.event(R.st,"first",{side:d.side});break;
 }
}

// ---------- per-frame animation ----------
const tmpV=new TH.Vector3();
const W8=(t,dur,a=.08,b=.18)=>Math.min(ease(t/a),ease((dur-t)/b));
// lying on the ground then getting back up: returns [bodyP, crouch]
function downCurve(t,tDown,tUp,dur,dir){
 const fall=ease(t/tDown),up=ease((t-tUp)/(dur-tUp));const k=fall*(1-up);
 return[dir*1.45*k,.7*k];
}
function stance(T,r,p,g){
 const role=r.role,s=(k,v)=>T[I[k]]=v;
 if(role==="OL"||role==="DL"||role==="DE"){
  s("hipL",1.3);s("knL",1.8);s("hipR",1.05);s("knR",1.55);s("lgL",.3);s("lgR",.3);s("lean",1.05);s("head",-.95);
  if(r.slot===1){s("shL",1.0);s("shR",1.0);s("abL",.1);s("abR",.1)}
  else{s("shR",1.0);s("abR",.08);s("shL",.5);s("elL",1.2);s("abL",.25)}
 }else if(role==="QB"){s("hipL",.32);s("knL",.5);s("hipR",.28);s("knR",.45);s("lean",.22);s("shL",.8);s("elL",1.4);s("shR",.8);s("elR",1.4);s("abL",.1);s("abR",.1);s("lgL",.12);s("lgR",.12)}
 else if(role==="RB"){s("hipL",.85);s("knL",.95);s("hipR",.8);s("knR",.9);s("lean",.72);s("head",-.55);s("shL",.75);s("shR",.75);s("elL",.25);s("elR",.25);s("lgL",.18);s("lgR",.18)}
 else if(p.side===g.poss){s("hipL",.95);s("knL",1.0);s("hipR",.2);s("knR",.75);s("lean",.55);s("head",-.45);s("shL",.55);s("elL",.7);s("shR",.3);s("elR",.9);s("abL",.15);s("abR",.15)}
 else{s("hipL",.75);s("knL",1.05);s("hipR",.7);s("knR",1.0);s("lean",.55);s("head",-.45);s("shL",.45);s("shR",.45);s("elL",1.3);s("elR",1.3);s("abL",.25);s("abR",.25);s("lgL",.2);s("lgR",.2)}
}
function animRig(r,p,v,dt,now){
 const T=r.tgt,s=(k,val)=>T[I[k]]=val,m=(k,val,w)=>mix(T,k,val,w);zero(T);
 const sp=hyp(p.vx,p.vy),c=v.carrier,hasBall=c===p,live=v.phase==="live",off=p.side===v.poss;
 // facing (yaw): defenders in coverage watch the ball, linemen and the QB face downfield in pass protection
 let face=null;
 if(p.fly||p.dive>0){if(sp>.5)face=Math.atan2(p.vy,-p.vx)}
 else if(r.os&&["celebrate","cheer","int"].includes(r.os.type)&&r.os.t>.3)face=r.os.face??(r.os.face=Math.atan2((v.camY??CY)-p.y,-((v.camX??p.x-30)-p.x)));
 else{
  const cover=!off&&live&&(v.passMode||v.ball.st==="air")&&!v.runPlay;
  if(live&&p.eng&&p.lookAt)face=Math.atan2(p.lookAt.y-p.y,-(p.lookAt.x-p.x));
  else if(cover){const b=v.ballXY;face=Math.atan2(b.y-p.y,-(b.x-p.x))}
  else if(off&&live&&v.passMode&&(r.role==="OL"||p===c))face=Math.PI;
  else if(sp>.9)face=Math.atan2(p.vy,-p.vx);
  else if(v.phase==="pre"||v.phase==="select"||v.phase==="between")face=off?Math.PI:0;
 }
 if(face!==null){let d=face-r.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));r.yaw+=d*Math.min(1,dt*(p.fly?20:10))}
 const fwd=-p.vx*Math.cos(r.yaw)+p.vy*Math.sin(r.yaw),side=-(p.vx*Math.sin(r.yaw)+p.vy*Math.cos(r.yaw));
 const sprint=p.turbo&&sp>6,a=cl(sp/9,0,1);
 const back=fwd<-1&&-fwd>Math.abs(side),shuffle=!back&&Math.abs(side)>Math.abs(fwd)&&sp>1.2;
 r.phase+=sp*dt/(sprint?1.75:1.4)*Math.PI*(back?-1:1);
 const ph=r.phase;
 if(v.phase==="pre")stance(T,r,p,v);
 else if(sp<.6){
  const br=Math.sin(now*1.7+r.slot)*.025;
  if(live&&!off){s("hipL",.6);s("knL",.9);s("hipR",.55);s("knR",.85);s("lean",.42+br);s("head",-.3);s("shL",.45);s("shR",.45);s("elL",1.3);s("elR",1.3);s("abL",.2);s("abR",.2);s("lgL",.18);s("lgR",.18)}
  else{s("lean",.05+br);s("hipL",.08);s("knL",.14);s("hipR",.04);s("knR",.1);s("abL",.13);s("abR",.13);s("elL",.3);s("elR",.3);s("shL",.04+br);s("shR",.04-br);s("lgL",.07);s("lgR",.07)}
 }else if(back){
  const A=.42;s("hipL",.45+A*Math.sin(ph));s("hipR",.45-A*Math.sin(ph));s("knL",.8+.6*Math.max(0,Math.cos(ph+.35)));s("knR",.8+.6*Math.max(0,-Math.cos(ph+.35)));
  s("lean",.3);s("head",-.25);s("shL",.35-.3*Math.sin(ph));s("shR",.35+.3*Math.sin(ph));s("elL",1.5);s("elR",1.5);s("abL",.2);s("abR",.2);
 }else if(shuffle){
  const d=Math.sign(side);s("lgL",.22+.2*Math.sin(ph)*d);s("lgR",.22-.2*Math.sin(ph)*d);s("hipL",.5);s("hipR",.5);s("knL",.85);s("knR",.85);
  s("lean",.38);s("head",-.3);s("shL",.45);s("shR",.45);s("elL",1.3);s("elR",1.3);s("abL",.25);s("abR",.25);s("side",-.08*d);
 }else{
  const A=lerp(.35,sprint?1.0:.8,a),K=lerp(.5,sprint?1.9:1.5,a);
  s("hipL",.12+A*Math.sin(ph));s("hipR",.12-A*Math.sin(ph));
  s("knL",.25+K*Math.max(0,Math.cos(ph+.35)));s("knR",.25+K*Math.max(0,-Math.cos(ph+.35)));
  s("shL",.15-A*.95*Math.sin(ph));s("shR",.15+A*.95*Math.sin(ph));s("elL",1.35+(sprint?.25:0));s("elR",1.35+(sprint?.25:0));s("abL",.12);s("abR",.12);
  s("lean",.1+a*(sprint?.42:.24));s("twist",.14*a*Math.sin(ph));s("head",-T[I.lean]*.6);s("lift",.05*a*Math.abs(Math.cos(ph)));
  s("side",cl(-side*.03,-.15,.15));
 }
 // upper body: carrying the ball, the QB's ready position, blocking, reaching for a pass
 if(hasBall&&v.phase!=="pre"){
  if(v.passMode){m("shR",.45,1);m("abR",1.2,1);m("elR",1.95,1);m("shL",.9,1);m("abL",.1,1);m("elL",1.3,1);m("twist",-.2,1)}
  else{m("shR",.35,1);m("abR",.14,1);m("elR",2.15,1);m("twist",T[I.twist]*.4,1)}
 }
 if(live&&!hasBall&&!p.fly&&p.dive<=0){
  const engaged=p.blk>0||(off&&(r.role==="OL"||(v.runPlay&&r.role!=="QB"))&&v.near[r.slot]<1.6);
  if(engaged){m("lean",.55,.85);m("shL",1.5,1);m("shR",1.5,1);m("elL",.45,1);m("elR",.45,1);m("abL",.15,1);m("abR",.15,1);m("head",-.45,1)}
 }
 if(v.ball.st==="air"&&!v.ball.pitch){
  const b=v.ball,rem=b.T-b.t,d=hyp(p.x-b.tx,p.y-b.ty);
  if(rem<.4&&d<2.6&&!p.fly){const w=1-rem/.4,hi=d<1.4?.35:0;m("shL",1.55+hi,w);m("shR",1.55+hi,w);m("elL",.3,w);m("elR",.3,w);m("abL",.05,w);m("abR",.05,w);m("twist",0,w)}
 }
 // whole-body states from the game: flying after a big hit, diving, spinning, dazed, getting up
 let lying=false;
 if(p.fly){
  s("bodyR",p.fly.rot);s("bodyP",.4);s("lift",Math.max(0,p.fly.z)*.8+.3);s("abL",1.4+.4*Math.sin(now*20));s("abR",1.4+.4*Math.cos(now*18));s("elL",.6);s("elR",.6);s("hipL",.6);s("hipR",.3);s("knL",.9);s("knR",.6);lying=true;
  r.wasFly=true;
 }else if(r.wasFly){r.wasFly=false;r.down={t:0,dur:Math.max(.9,p.stun+.35),dir:-1}}
 if(p.dive>0){s("bodyP",1.35);s("lift",.45);s("crouch",.45);s("shL",2.9);s("shR",2.9);s("elL",.15);s("elR",.15);s("abL",.15);s("abR",.15);s("hipL",-.15);s("hipR",-.25);s("knL",.35);s("knR",.25);s("head",-1.0);s("lean",0);lying=true;r.wasDive=true}
 else if(r.wasDive){r.wasDive=false;r.down={t:0,dur:Math.max(.8,p.stun+.3),dir:1}}
 if(r.down){const d=r.down;d.t+=dt;const [bp,cr]=downCurve(d.t,.12,d.dur*.45,d.dur,d.dir);
  if(d.t>=d.dur)r.down=null;else{const w=1;m("bodyP",bp,w);s("crouch",Math.max(T[I.crouch],cr));m("hipL",1.2*cr/.7,w);m("knL",2*cr/.7,w);m("hipR",.4*cr/.7,w);m("knR",1.2*cr/.7,w);m("shL",.6,w*cr/.7);m("shR",.6,w*cr/.7);lying=true}}
 if(p.spin>0){s("yawOff",TAU*(1-p.spin/.45)*(r.slot%2?1:-1));m("abL",.85,1);m("abR",.85,1);m("elL",.8,1);m("elR",hasBall?2.15:.8,1)}
 // one-shot animations triggered by game events
 const o=r.os;
 if(o){
  o.t+=dt;const t=o.t,u=t/o.dur,w=W8(t,o.dur);
  switch(o.type){
   case"throw":{const rel=u<.16;m("shR",rel?.3:lerp(.3,1.65,ease((u-.16)/.4)),w);m("abR",rel?1.3:.35,w);m("elR",rel?2.0:.25,w);m("twist",rel?-.45:.45,w);m("lean",.32,w);m("shL",.55,w);m("abL",.45,w);m("elL",.8,w);break}
   case"pitch":m("shR",lerp(.2,1.3,ease(u*2)),w);m("elR",.15,w);m("abR",.3,w);m("shL",1.0,w);m("elL",.3,w);m("twist",.35,w);m("lean",.25,w);break;
   case"handoff":m("shL",1.1,w);m("shR",1.1,w);m("elL",.5,w);m("elR",.5,w);m("twist",.5,w);break;
   case"take":m("shL",.9,w);m("elL",1.6,w);m("shR",.5,w);m("elR",1.8,w);break;
   case"catch":if(u<.35){m("shL",1.5,w);m("shR",1.5,w);m("elL",.3,w);m("elR",.3,w)}else{m("shR",.35,w);m("elR",2.15,w);m("abR",.14,w)}break;
   case"int":if(t<.4){m("shL",1.6,w);m("shR",1.6,w);m("elL",.3,w);m("elR",.3,w)}else{m("shR",2.95,w);m("abR",.25,w);m("elR",.1,w);m("shL",.5,w);m("abL",.6,w);if(t>.6&&t<1.8)m("lift",.35*Math.abs(Math.sin((t-.6)*6)),w)}break;
   case"swat":m("shR",2.85,w);m("elR",.1,w);m("abR",.25,w);m("lift",.3*Math.sin(Math.PI*u),w);break;
   case"drop":m("shL",2.6,w);m("shR",2.6,w);m("abL",1.05,w);m("abR",1.05,w);m("elL",2.35,w);m("elR",2.35,w);m("head",.35,w);m("lean",.12,w);break;
   case"shove":m("shL",1.5,w);m("shR",1.5,w);m("elL",.1,w);m("elR",.1,w);m("lean",.45,w);break;
   case"stumble":m("lean",.25+.2*Math.sin(t*10),w);m("side",.25*Math.sin(t*6),w);m("abL",1.0,w);m("abR",.9,w);m("elL",.4,w);m("elR",.5,w);break;
   case"tackle":{const [bp,cr]=downCurve(t,.28,o.dur*.55,o.dur,1);m("bodyP",bp,1);s("crouch",Math.max(T[I.crouch],cr));if(t<.5){m("shL",1.9,1);m("shR",1.9,1);m("elL",.4,1);m("elR",.4,1);m("lift",.2*Math.sin(Math.PI*t/.5),1)}lying=bp>.2;break}
   case"fall":{const [bp,cr]=downCurve(t,.35,o.dur*.6,o.dur,o.dir||1);m("bodyP",bp,1);s("crouch",Math.max(T[I.crouch],cr));m("shL",1.4*cr/.7,1);m("elL",.6,1);lying=bp>.2;break}
   case"celebrate":{
    if(o.v===0){if(t<.55){m("shR",2.9,w);m("elR",.2,w)}else if(t<.8){m("shR",.6,w);m("elR",.2,w);m("lean",.5,w)}else{m("abL",1.5,w);m("abR",1.5,w);m("elL",2.1,w);m("elR",2.1,w);m("shL",.3,w);m("shR",.3,w);m("head",-.3,w)}}
    else if(o.v===1){m("lift",.6*Math.max(0,Math.sin(t*5.5)),w);m("shR",2.9,w);m("elR",.5+.4*Math.sin(t*11),w);m("shL",1.2,w);m("elL",1.6,w)}
    else if(o.v===2){m("abL",1.5,w);m("abR",1.5,w);m("elL",2.05,w);m("elR",2.05,w);m("shL",.3,w);m("shR",.3,w);m("lean",-.1,w);m("head",-.3,w);m("hipL",.35,w);m("knL",.55,w);m("hipR",.35,w);m("knR",.55,w);m("lgL",.25,w);m("lgR",.25,w)}
    else{const k=Math.sin(t*8);m("hipL",.2+1.1*Math.max(0,k),w);m("knL",.3+1.7*Math.max(0,k),w);m("hipR",.2+1.1*Math.max(0,-k),w);m("knR",.3+1.7*Math.max(0,-k),w);m("shL",.8+.8*k,w);m("shR",.8-.8*k,w);m("elL",1.6,w);m("elR",1.6,w)}
    break}
   case"cheer":{const tt=t-(o.delay||0);if(tt>0){const ww=w*ease(tt/.15);m("lift",.45*Math.max(0,Math.sin(tt*6)),ww);m("shL",2.8,ww);m("shR",2.8,ww);m("abL",.45,ww);m("abR",.45,ww);m("elL",.3,ww);m("elR",.3,ww)}break}
   case"dejected":{const ww=w*.85;m("shL",-.25,ww);m("shR",-.25,ww);m("abL",.6,ww);m("abR",.6,ww);m("elL",2.0,ww);m("elR",2.0,ww);m("head",.4,ww);m("lean",.12,ww);break}
  }
  if(t>=o.dur)r.os=null;
 }
 // dazed after a broken tackle or a hit (no fall)
 if(p.stun>0&&!p.fly&&!r.down&&!lying&&!(r.os&&r.os.type!=="stumble")&&!v.frozenSide[p.side]){m("lean",.25+.15*Math.sin(now*9+r.slot),.7);m("abL",.8,.7);m("abR",.7,.7)}
 if(!lying)setLegsFromCrouch(T);
 // blend toward the target pose; frozen players hold still
 const P=r.pose;
 if(v.frozenSide[p.side]&&p.stun>0&&!p.fly){/* hold */}
 else{const k=1-Math.exp(-dt*16),k2=1-Math.exp(-dt*28);
  for(let i=0;i<NP;i++)P[i]+=(T[i]-P[i])*(SNAP[PK[i]]?k2:k);
  if(p.fly)P[I.bodyR]=T[I.bodyR];
  if(p.spin>0)P[I.yawOff]=T[I.yawOff];else if(Math.abs(P[I.yawOff])>.01&&!p.spin)P[I.yawOff]=0;}
 applyPose(r,P);
}

// ---------- main render ----------
let lastT=0;
function render(v,dtReal){
 if(!R)return false;
 const dt=dtReal*(v.rate===undefined?1:v.rate); // replays run players and effects slower than the camera
 // The first build waits briefly for the fonts and player models. Building before they arrive meant building everything
 // three times, which more than doubled the wait for the first picture. After 4 s it goes ahead with whatever is there.
 if(!R.warm){
  if(R.warm===undefined){R.warm=false;const P=GB.players&&GB.players.load&&GB.players.load();
   Promise.race([Promise.all([GB.fontsReady,P]),new Promise(r=>setTimeout(r,4000))]).catch(()=>{}).then(()=>{if(R)R.warm=true})}
  return true;
 }
 const qn=GB.cfg.quality();
 const envKey=GB.stadium.resolve(v.t).key;
 if(!R.built||R.teamsKey!==v.t[0][0]+"|"+v.t[1][0]||R.qName!==qn||R.envKey!==envKey){R.envKey=envKey;R.qName=qn;build(v);R.aura=[0,0];R.frozen=[0,0];R.hype=0;R.wave=0;resize()}
 const now=performance.now()/1000;
 // frame-time based resolution scaling
 const ft=lastT?(performance.now()-lastT):16;lastT=performance.now();
 R.replaying=!!v.replay;
 const P=v.P,newPlay=P[0]!==R.lastP0;R.lastP0=P[0];R.curP=P;
 v.frozenSide=[R.frozen[0]>now,R.frozen[1]>now];
 // how close each player is to the nearest opponent (for blocking poses)
 v.near=[];for(let i=0;i<P.length;i++){let d=99;for(let j=0;j<P.length;j++)if(P[j].side!==P[i].side)d=Math.min(d,hyp(P[j].x-P[i].x,P[j].y-P[i].y));v.near[i]=d}
 // skeletal animation context: who is who, and where the ball was drawn last frame
 const actx={rigOf:q=>{const j=P.indexOf(q);return j>=0?R.rigs[j]:null},ballW:R.ballMesh&&R.ballMesh.visible&&v.ball&&v.ball.st==="air"?R.ballMesh.position:null};
 for(let i=0;i<22;i++){
  const r=R.rigs[i],p=P[i];if(!p){r.root.visible=false;continue}
  r.root.visible=true;
  const k=R.kits[p.side],key=p.side+"|"+p.num;
  // level of detail by projected size (with hysteresis), then dress with the team's kit
  const px=GB.rc.screenSize(R.cam,r.root.position,1.3,R.pipe.h||540),lod=r.sys?r.sys.lodFor(r,px,R.tier):(px/=R.tier.lod,r.lod===0?(px<52?1:0):(px>64?0:1));
  if(r.dress!==key||r.lod!==lod){(r.sys||GB.athlete).dress(r,k,p.num,Math.floor(rnd(p.num*3.3+p.side*17)*SKIN.length),lod,R.tier);r.dress=key}
  if(newPlay||r.x===null){r.x=p.x;r.y=p.y;r.leap=null;r.os=null;r.down=null;r.yaw=p.side===v.poss?Math.PI:0;r.pose.fill(0)}
  else if(hyp(p.x-r.x,p.y-r.y)>3&&!r.leap)r.leap={x0:r.x,y0:r.y,t:0};
  let lift=0;
  if(r.leap){r.leap.t+=dt;const u=Math.min(1,r.leap.t/.45);r.x=lerp(r.leap.x0,p.x,u);r.y=lerp(r.leap.y0,p.y,u);lift=Math.sin(Math.PI*u)*2.6;if(u>=1)r.leap=null}
  else{r.x=p.x;r.y=p.y}
  if(r.realistic&&GB.anim){if(newPlay)GB.anim.reset(r);GB.anim.update(r,p,v,dt,now,tmpP.set(wx(r.y),lift,wz(r.x)),actx)}
  else{animRig(r,p,v,dt,now);
  r.root.position.set(wx(r.y),lift,wz(r.x));r.root.rotation.y=r.yaw+r.pose[I.yawOff]}
 }
 // team tints: frozen (ice blue), slowed (frost), special aura (team color), red hot (orange)
 for(const s of[0,1]){
  R.aura[s]=Math.max(0,R.aura[s]-dt);
  let colr=null,amt=0;
  if(v.frozenSide[s]){colr="#4fc3ff";amt=.55+.15*Math.sin(now*12)}
  else if(v.fx.slow[s]>0){colr="#7fb2ff";amt=.28}
  else if(R.aura[s]>0){colr=GB.col(v.t[s])==="#1c1c1c"?"#ffd400":v.t[s][3]==="#000000"?"#ffd400":v.t[s][3];amt=R.aura[s]*.5*(.6+.4*Math.sin(now*20))}
  else if(v.hot[s]>0){colr="#ff6a00";amt=.12+.06*Math.sin(now*10)}
  const k=R.kits[s],tag=colr+amt.toFixed(2);
  if(k.tint!==tag){(GB.players||GB.athlete).tint(k,colr||"#000",colr?amt:0);k.tint=tag}
 }
 // ball
 const b=v.ball,bm=R.ballMesh;bm.visible=true;
 if(v.phase==="pre"){const cIdx=1,cr=P[cIdx];if(cr){bm.position.set(wx(cr.y),.16,wz(cr.x)-.55);bm.rotation.set(0,0,0)}}
 else if(b.st==="held"&&b.h){const i=P.indexOf(b.h),r=R.rigs[i];
  if(r){r.root.updateMatrixWorld(true);const inHand=(v.passMode&&b.h===v.carrier)||(r.os&&["throw","pitch","handoff","int","celebrate"].includes(r.os.type)&&(r.os.type!=="celebrate"||r.os.v!==2));
   const sock=inHand?r.handBall:r.ball;sock.getWorldPosition(bm.position);sock.getWorldQuaternion(bm.quaternion);if(inHand)bm.rotateX(Math.PI/2)}}
 else if(b.st==="air"){const f=cl(b.t/b.T,0,1),y=b.z+lerp(2.1,1.3,f);bm.position.set(wx(b.y),y,wz(b.x));
  const dist=hyp(b.tx-b.fx,b.ty-b.fy)||1,hmax=Math.min(7,dist*.18+1),slope=4*hmax*(1-2*f)/dist;
  tmpV.set(wx(b.y)+(b.ty-b.fy)/dist,y+slope,wz(b.x)-(b.tx-b.fx)/dist);bm.lookAt(tmpV);R.spinA=(R.spinA||0)+dt*30;bm.rotateZ(R.spinA)}
 else if(b.st==="dead"){bm.position.set(wx(b.y),.15,wz(b.x));bm.rotation.set(0,.6,0)}
 else bm.visible=false;
 v.ballW=bm.position;
 // field lines and markers
 const los=(v.phase==="live"||v.phase==="dead"||v.phase==="pre")?v.x0:10+v.ballOn;
 R.los.position.z=wz(los);R.fd.visible=v.first<100;R.fd.position.z=wz(10+v.first);
 const ctl=v.ctrl&&P.includes(v.ctrl)&&!v.replay&&!v.tdP?v.ctrl:null;
 R.ctrlRing.visible=R.chev.visible=!!ctl;
 if(ctl){const r=R.rigs[P.indexOf(ctl)];R.ctrlRing.position.set(r.root.position.x,.05,r.root.position.z);R.ctrlRing.scale.setScalar(1+.08*Math.sin(now*6));
  R.chev.position.set(r.root.position.x,3.35+.15*Math.sin(now*5)+r.root.position.y,r.root.position.z);R.chev.rotation.y+=dt*2}
 R.target.visible=b.st==="air"&&!b.pitch;if(R.target.visible){R.target.position.set(wx(b.ty),.05,wz(b.tx));R.target.scale.setScalar(1+.15*Math.sin(now*10))}
 const showRec=v.phase==="live"&&v.passMode&&v.carrier===v.ctrl&&!v.replay&&!v.runPlay;let ri=0;
 R.pick.visible=false;
 if(showRec)for(const p of P){if(p.side!==v.poss||p.id==="QB"||p.id==="C"||p.id.startsWith("OL")||p.fly)continue;
  const ring=R.recRings[ri++];if(!ring)break;let open=99;for(const d of P)if(d.side!==v.poss)open=Math.min(open,hyp(d.x-p.x,d.y-p.y));
  ring.visible=true;ring.material.color.set(open>4?0x3ddc84:open>2.2?0xffd400:0xff3d4d);ring.position.set(wx(p.y),.05,wz(p.x));
  if(p===v.pick){R.pick.visible=true;R.pick.material.color.copy(ring.material.color);R.pick.position.set(wx(p.y),3.3+.15*Math.sin(now*6),wz(p.x))}}
 for(;ri<R.recRings.length;ri++)R.recRings[ri].visible=false;
 // "can't be tackled" shield on the ball carrier
 const tank=v.carrier&&v.fx.tank[v.carrier.side]>0;R.shield.visible=!!tank;if(tank){const r=R.rigs[P.indexOf(v.carrier)];R.shield.position.set(r.root.position.x,1.4,r.root.position.z);R.shield.material.opacity=.12+.06*Math.sin(now*14)}
 // particles from game.js bursts
 const parts=v.parts||[],n=Math.min(parts.length,500);
 for(let i=0;i<n;i++){const q=parts[i],a=cl(q.life/q.max,0,1),c=hex(q.col);R.pPos.set([wx(q.y),.5+(1-a)*1.2+(q.sz||.3),wz(q.x)],i*3);R.pCol.set([c.r*a,c.g*a,c.b*a],i*3)}
 R.parts.geometry.setDrawRange(0,n);R.parts.geometry.attributes.position.needsUpdate=true;R.parts.geometry.attributes.color.needsUpdate=true;
 // special effect rings
 for(const f of R.fx){f.t+=dt;
  if(!f.mesh){f.mesh=new TH.Mesh(new TH.RingGeometry(.8,1.1,48),new TH.MeshBasicMaterial({color:f.col||0xffffff,transparent:true,depthWrite:false,blending:TH.AdditiveBlending,side:TH.DoubleSide,toneMapped:false}));f.mesh.rotation.x=-Math.PI/2;R.scene.add(f.mesh)}
  const u=f.t/f.dur;f.mesh.position.set(wx(f.y),.08,wz(f.x));f.mesh.scale.setScalar(f.k==="wave"?1+u*15:1+u*4);f.mesh.material.opacity=(1-u)*.9}
 R.fx=R.fx.filter(f=>{if(f.t<f.dur)return true;R.scene.remove(f.mesh);f.mesh.geometry.dispose();f.mesh.material.dispose();return false});
 // crowd, boards and atmosphere
 R.hype=Math.max(0,(R.hype||0)-dt*.22);R.wave=Math.max(0,(R.wave||0)-dt*.2);
 // sideline reserves: idle loop, cheer for the scoring team after a touchdown
 if(R.side&&R.side.length){const td=v.phase==="dead"&&v.res&&v.res.kind==="td"&&!GB.cfg.get("reduced");
  for(const s of R.side){const want=td&&s.side===v.poss&&(!!s.cheer||!!s.update);
   if(s.update){s.update(dt,want);continue}
   if(want!==s.cheering){s.cheering=want;if(want){s.cheer.reset().play();s.idle.crossFadeTo(s.cheer,.25,false)}else{s.idle.reset().play();s.cheer.crossFadeTo(s.idle,.4,false)}}
   s.mx.update(dt)}}
 // camera first, then everything in the stadium that depends on where it is (stadium.js, camera.js)
 v.venue=R.st.env.venue;const focus=GB.cam.update(R.cam,v,dtReal,{venue:v.venue,now});
 GB.stadium.setSun(R.st,focus);
 GB.stadium.update(R.st,v,dtReal,R.cam,{hype:Math.max(R.hype,v.msg?.25:0,v.phase==="intro"?.55:v.phase==="live"?.12:.04),wave:R.wave});
 // contact shadows: feet and body footprint, fading as a player leaves the ground
 const C=R.contact;C.begin();
 const flood=R.st.look.lamps>.7; // under floodlights every player throws several faint shadows, one per bank
 for(const r of R.rigs){if(!r.root.visible)continue;const h=r.root.position.y;
  if(flood)for(let k=0;k<3;k++){const a=.6+k*2.1,l=1.15;C.add(r.root.position.x+Math.sin(a)*l,.010,r.root.position.z+Math.cos(a)*l,.85,2.9,.17*cl(1-h/2.5,0,1),a)}
  for(const a of[r.anL,r.anR]){a.getWorldPosition(tmpV);const fa=cl(1-(tmpV.y-.05)/.6,0,1);C.add(tmpV.x,.012,tmpV.z,.55,.75,.55*fa,r.root.rotation.y)}
  r.body.getWorldPosition(tmpV);C.add(tmpV.x,.011,tmpV.z,1.5,1.2,.38*cl(1-h/2.5,0,1),r.root.rotation.y)}
 if(R.ballMesh.visible){const bp=R.ballMesh.position;C.add(bp.x,.013,bp.z,.5,.6,.5*cl(1-bp.y/3,0,1))}
 C.end();
 // forward-scatter haze around the four floodlight banks nearest the view direction
 if(R.lamps){R.cam.getWorldDirection(tmpV);const L=R.lamps.map(l=>({p:l,d:tmpP.copy(l).sub(R.cam.position).normalize().dot(tmpV)})).sort((a,b)=>b.d-a.d).slice(0,4);
  R.pipe.setLights(R.st.look.lamps>.5?L.map(l=>({p:l.p,k:90,a:.14})):[])}
 R.pipe.render(R.scene,R.cam,ft);
 return true;
}
function clear(){if(R&&R.built)R.pipe.clear()}
const tmpP=new TH.Vector3();
// world (yards) to the HUD canvas, for the debug overlay
function project(x,y,z,W,H){if(!R||!R.cam)return null;tmpP.set(wx(y),z,wz(x)).project(R.cam);if(tmpP.z>1||tmpP.z<-1)return null;return[(tmpP.x+1)/2*W,(1-tmpP.y)/2*H]}
GB.r3d={project,create:(stage,before)=>create(stage,before),render,ev:(t,d,v)=>ev(t,d,v),ok:()=>!!R,clear,resize,
 rebuild:()=>{if(R)R.built=false},st:()=>R&&R.st,cam:()=>R&&R.cam,scene:()=>R&&R.scene,canvas:()=>R&&R.el,stats:()=>R?{...R.pipe.stats,lod0:R.rigs.filter(r=>r.root.visible&&r.lod===0).length,lod1:R.rigs.filter(r=>r.root.visible&&r.lod===1).length,lod2:R.rigs.filter(r=>r.root.visible&&r.lod===2).length,athlete:(GB.players&&GB.players.ready()?GB.players:GB.athlete).stats()}:null};
// shared helpers for the mascot showdown renderer (show3d.js)
GB.r3lib={canvas,ctex,merge,M4,glowTex,rnd,ease,cl,lerp,hex,shade,noiseTile,font,rr,ribbon,setAniso:a=>{maxAniso=Math.max(maxAniso,a)}};
}
}
