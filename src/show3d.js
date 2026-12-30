// Grudge Bowl mascot showdown in 3D (Three.js). cine-timeline.js builds the events from the 1,000 battles and
// show.js runs the clock. This file holds the built-in mascots and puts each frame together: it asks the
// choreography for both poses, solves them with IK, and updates the arena, effects and camera.
// It never changes any result, and the same moment on the clock always draws the same picture.
{
const TH=window.THREE;
if(TH&&GB.r3lib){
const L=GB.r3lib,{canvas,ctex,merge,M4,glowTex,rnd,ease,cl,lerp,hex,shade,font}=L;
const TAU=Math.PI*2,U=.5;   // one 2D body unit = half a meter

// ---------- per-mascot style: build, movement, entrance, victory move and signature-ability effect ----------
const XS={
 bears:{w:1.28,style:"heavy",ent:"charge",win:"flex",sp:"quake",tail:"stub"},
 packers:{w:1,style:"light",ent:"swagger",win:"jump",sp:"proj",proj:"cheese"},
 cowboys:{w:1,style:"swagger",ent:"swagger",win:"dance",sp:"lasso"},
 eagles:{w:.95,style:"light",ent:"fly",win:"flap",sp:"dive",bird:1},
 steelers:{w:1.22,style:"mech",ent:"rise",win:"flex",sp:"beam"},
 ravens:{w:.92,style:"light",ent:"fly",win:"flap",sp:"swarm",bird:1},
 chiefs:{w:1.05,style:"light",ent:"charge",win:"roar",sp:"sonic",tail:"bushy",teeth:1},
 raiders:{w:1,style:"swagger",ent:"swagger",win:"dance",sp:"proj",proj:"cannon"},
 broncos:{w:1.1,style:"heavy",ent:"charge",win:"roar",sp:"dash",tail:"horse"},
 "49ers":{w:1,style:"swagger",ent:"swagger",win:"dance",sp:"proj",proj:"nugget"},
 seahawks:{w:.95,style:"light",ent:"fly",win:"flap",sp:"dive",bird:1},
 patriots:{w:1,style:"swagger",ent:"swagger",win:"jump",sp:"smoke"},
 jets:{w:1,style:"light",ent:"swagger",win:"jump",sp:"dash",flame:1},
 giants:{w:1.3,style:"heavy",ent:"swagger",win:"flex",sp:"quake"},
 browns:{w:1.05,style:"light",ent:"charge",win:"roar",sp:"proj",proj:"bone",tail:"stub",teeth:1},
 bengals:{w:1.05,style:"light",ent:"charge",win:"roar",sp:"slash",tail:"long",teeth:1},
 lions:{w:1.15,style:"heavy",ent:"charge",win:"roar",sp:"sonic",tail:"tuft",teeth:1},
 vikings:{w:1.15,style:"heavy",ent:"swagger",win:"flex",sp:"proj",proj:"axe"},
 bills:{w:1.25,style:"heavy",ent:"charge",win:"roar",sp:"dash",tail:"tuft"},
 cardinals:{w:.95,style:"light",ent:"fly",win:"flap",sp:"dash",bird:1},
 falcons:{w:.95,style:"light",ent:"drop",win:"flap",sp:"dive",bird:1},
 panthers:{w:1.05,style:"light",ent:"charge",win:"roar",sp:"slash",tail:"long",teeth:1},
 texans:{w:1.25,style:"heavy",ent:"charge",win:"roar",sp:"dash",tail:"tuft"},
 colts:{w:1.05,style:"light",ent:"charge",win:"roar",sp:"dash",tail:"horse"},
 jaguars:{w:1.05,style:"light",ent:"charge",win:"roar",sp:"slash",tail:"long",teeth:1},
 rams:{w:1.2,style:"heavy",ent:"charge",win:"roar",sp:"dash",tail:"stub"},
 chargers:{w:1,style:"light",ent:"rise",win:"jump",sp:"beam"},
 dolphins:{w:1.05,style:"light",ent:"drop",win:"jump",sp:"dive"},
 saints:{w:1.1,style:"swagger",ent:"swagger",win:"dance",sp:"sonic"},
 buccaneers:{w:1.05,style:"swagger",ent:"swagger",win:"dance",sp:"proj",proj:"cannon"},
 titans:{w:1.25,style:"heavy",ent:"rise",win:"flex",sp:"quake"},
 commanders:{w:1.05,style:"swagger",ent:"swagger",win:"jump",sp:"smoke"}
};
const xs=t=>XS[t[0]]||{w:1,style:"light",ent:"swagger",win:"jump",sp:"proj",proj:"orb"};

// ---------- textures ----------
function furTex(base,stripes,feather){
 const [c,x]=canvas(256,256);x.fillStyle=base;x.fillRect(0,0,256,256);
 if(feather){for(let r=0;r<16;r++)for(let k=0;k<12;k++){const px=k*22+(r%2)*11,py=r*17;x.fillStyle=shade(base,(rnd(r*13+k)-.5)*.25);x.beginPath();x.ellipse(px,py,13,15,0,0,Math.PI);x.fill();x.strokeStyle=shade(base,-.35);x.lineWidth=1.2;x.beginPath();x.ellipse(px,py,13,15,0,0,Math.PI);x.stroke()}}
 else for(let i=0;i<5200;i++){const px=rnd(i)*256,py=rnd(i*2.1)*256,a=1.2+rnd(i*3.7)*.7,l=5+rnd(i*5.3)*8;x.strokeStyle=shade(base,(rnd(i*7.1)-.5)*.5);x.globalAlpha=.55;x.lineWidth=1.3;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}
 x.globalAlpha=1;
 if(stripes){x.fillStyle="#141010";for(let k=0;k<9;k++){const px=k*29+8;x.beginPath();x.moveTo(px,0);x.quadraticCurveTo(px+14,60,px-4,120);x.lineTo(px+6,120);x.quadraticCurveTo(px+22,60,px+9,0);x.fill()}}
 const t=ctex(c,{rep:true});t.wrapS=t.wrapT=TH.RepeatWrapping;t.userData.fur=feather?"feather":"fur";return t;
}
function jerseyTex(t,label,big){
 const pc=GB.col(t),sc=t[3]==="#000000"?"#a5acaf":t[3];
 const [c,x]=canvas(512,256);x.fillStyle=pc;x.fillRect(0,0,512,256);
 x.fillStyle=sc;x.fillRect(0,0,512,16);x.fillRect(0,222,512,12);x.fillStyle=shade(pc,-.25);for(const u of[0,256])x.fillRect(u-22,0,44,256);
 x.font=font(118);x.textAlign="center";x.textBaseline="middle";x.lineJoin="round";x.lineWidth=12;x.strokeStyle=sc;
 x.strokeText(big,384,128);x.fillStyle="#fff";x.fillText(big,384,128);
 x.font=font(54);x.lineWidth=8;x.strokeText(label,128,120);x.fillText(label,128,120);
 return ctex(c);
}

// ---------- mascot characters ----------
// PBR material factory: picks the surface model from the parameters and adds detail maps
// (fur/feather strand normals, knit fabric, painted-metal micro detail, clearcoat on glossy plastics)
const DET={};
function detail(kind){if(DET[kind])return DET[kind];const RC=GB.rc;let c;
 if(kind==="fur")c=RC.pbr.fur(512,11).normal;else if(kind==="feather"){const hf=new Float32Array(256*256);for(let j=0;j<256;j++)for(let i=0;i<256;i++){const r=Math.floor(j/17),px=(i+(r%2)*11)%22-11,py=j%17;hf[j*256+i]=Math.max(0,1-Math.hypot(px/13,(py-2)/15))*(.6+.4*py/17)}c=RC.normalFromHeight(hf,256,256,2)}
 else if(kind==="knit"){const k=RC.pbr.knit(256);c=RC.canvas(1024,512);const x=c.getContext("2d");x.fillStyle=x.createPattern(k.normal,"repeat");x.fillRect(0,0,1024,512)}
 else if(kind==="paint")c=RC.pbr.paint(256).normal;
 const t=RC.texOf(c,{rep:true});t.userData.gbCached=true;return DET[kind]=t}
const MAT=(o)=>{
 const fur=o.map&&o.map.userData&&o.map.userData.fur;
 if(fur){o.normalMap=detail(fur);o.normalScale=new TH.Vector2(fur==="fur"?.9:.6,fur==="fur"?.9:.6);return new TH.MeshStandardMaterial(o)}
 if(o.knit){delete o.knit;o.normalMap=detail("knit");o.normalScale=new TH.Vector2(.5,.5);o.sheen=.4;o.sheenRoughness=.6;o.sheenColor=new TH.Color(1,1,1);return new TH.MeshPhysicalMaterial(o)}
 if((o.metalness||0)>=.5){o.normalMap=detail("paint");o.normalScale=new TH.Vector2(.35,.35);return new TH.MeshStandardMaterial(o)}
 if(o.roughness!==undefined&&o.roughness<=.45&&!o.emissive&&!o.transparent){o.clearcoat=.8;o.clearcoatRoughness=.06;return new TH.MeshPhysicalMaterial(o)}
 return new TH.MeshStandardMaterial(o)};
const at=(m,x,y,z,rx)=>{m.position.set(x,y,z);if(rx!==undefined)m.rotation.x=rx;return m};
function makeMascot(t,m,idx){
 const sp=xs(t),big=m.big||1,bw=sp.w,pc=GB.col(t),sc=t[3]==="#000000"?"#a5acaf":t[3];
 const isAnimal=m.k==="animal"||m.k==="horse",isBird=m.k==="bird",isRobot=m.k==="robot",isHuman=m.k==="human"||m.k==="cheese";
 const furMat=isBird?MAT({map:furTex(m.fur,0,1),roughness:.8}):isRobot?MAT({color:m.fur,metalness:.85,roughness:.32}):isAnimal?MAT({map:furTex(m.fur,m.stripes),roughness:.92}):MAT({color:m.skin||"#e0b48c",roughness:.6});
 const headMat=isBird?MAT({map:furTex(m.head||m.fur,0,1),roughness:.8}):isAnimal?MAT({map:furTex(m.fur,m.stripes),roughness:.92}):furMat;
 const skin=MAT({color:m.skin||"#e0b48c",roughness:.6});
 const jersey=MAT({map:jerseyTex(t,GB.nick(t).toUpperCase().slice(0,6),GB.nick(t)[0].toUpperCase()),roughness:.72,knit:true});
 const pants=MAT({color:shade(sc,-.35),roughness:.7}),dark=MAT({color:"#141418",roughness:.5}),white=MAT({color:"#fafafa",roughness:.25}),ivory=MAT({color:"#efe6cf",roughness:.4});
 const glove=MAT({color:sc,roughness:.55}),teamM=MAT({color:pc,roughness:.5});
 const mk=(geo,mat,parent,x=0,y=0,z=0,cast=true)=>{const o=new TH.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=cast;parent.add(o);return o};
 const grp=(parent,x=0,y=0,z=0)=>{const o=new TH.Object3D();o.position.set(x,y,z);parent.add(o);return o};
 const root=new TH.Object3D(),scl=grp(root);scl.scale.setScalar(big);
 const tilt=grp(scl,0,.8,0),inner=grp(tilt,0,-.8,0);   // pivot for whole-body spins
 const body=grp(inner,0,1,0);
 const r={root,tilt,body,sp,m,t,idx,big,face:{}};
 // torso and hips
 mk(new TH.CylinderGeometry(.3*bw,.32*bw,.26,16),pants,body,0,.02,0);
 r.spine=grp(body,0,.12,0);r.chest=grp(r.spine);
 const torso=mk(new TH.CylinderGeometry(.42*bw,.34*bw,.72,20,1,false,Math.PI/2),jersey,r.chest,0,.34,0);torso.scale.z=.78;
 if(sp.style==="heavy"){const belly=mk(new TH.SphereGeometry(.36*bw,16,12),jersey,r.chest,0,.22,.1);belly.scale.set(1,.9,.8)}
 for(const s of[-1,1])mk(new TH.SphereGeometry(.17*bw,12,10),isRobot?furMat:jersey,r.chest,s*.42*bw,.66,0);
 r.neck=mk(new TH.CylinderGeometry(.13,.15,.18,10),isHuman?skin:furMat,r.chest,0,.76,0);
 r.head=grp(r.chest,0,.92+.36*.55,0);
 buildHead(r,m,sp,{furMat,headMat,skin,dark,white,ivory,teamM,glove,pc,sc});
 // arms
 for(const [s,n] of[[1,"L"],[-1,"R"]]){
  const sh=grp(r.chest,s*.47*bw,.64,0);r["sh"+n]=sh;
  mk(new TH.CapsuleGeometry(.13*bw,.08,4,10),isRobot?furMat:jersey,sh,0,-.06,0);
  mk(new TH.CapsuleGeometry(.11*bw,.24,4,10),isHuman?skin:furMat,sh,0,-.2,0);
  const el=grp(sh,0,-.38,0);r["el"+n]=el;
  mk(new TH.CapsuleGeometry(.105*bw,.24,4,10),isHuman?skin:furMat,el,0,-.18,0);
  const hand=grp(el,0,-.42,0);r["hand"+n]=hand;
  if(isRobot){mk(new TH.BoxGeometry(.24*bw,.24,.24),furMat,hand)}
  else if(isBird){mk(new TH.SphereGeometry(.12,10,8),furMat,hand);
   for(let k=0;k<4;k++){const f=mk(new TH.ConeGeometry(.07,.55,6),furMat,el,s*.02,-.15-k*.08,-.12-k*.04,false);f.rotation.set(-1.2-k*.12,0,0);f.scale.set(1,1,.35)}
   for(let k=0;k<3;k++){const f=mk(new TH.ConeGeometry(.06,.4,6),furMat,sh,0,-.15-k*.08,-.12,false);f.rotation.set(-1.3,0,0);f.scale.set(1,1,.35)}}
  else if(isAnimal){mk(new TH.SphereGeometry(.15*bw,12,10),furMat,hand).scale.set(1,.9,1.1);
   if(m.k!=="horse")for(const cx of[-.06,0,.06]){const cw=mk(new TH.ConeGeometry(.025,.09,6),ivory,hand,cx*bw,-.08,.12,false);cw.rotation.x=Math.PI*.7}}
  else{mk(new TH.SphereGeometry(.15*bw,12,10),glove,hand).scale.set(1,1.05,1.1)}
  // legs
  const hip=grp(body,s*.17*bw,0,0);r["hip"+n]=hip;
  mk(new TH.CapsuleGeometry(.15*bw,.24,4,10),pants,hip,0,-.24,0);
  const kn=grp(hip,0,-.5,0);r["kn"+n]=kn;
  mk(new TH.CapsuleGeometry(.13*bw,.26,4,10),isHuman?pants:isBird?MAT({color:m.beak||"#e5a600",roughness:.5}):furMat,kn,0,-.22,0);
  const an=grp(kn,0,-.5,0);r["an"+n]=an;
  if(isBird){for(const a of[-.45,0,.45]){const tl=mk(new TH.ConeGeometry(.04,.26,6),MAT({color:m.beak||"#e5a600"}),an,Math.sin(a)*.08,.03,.1,false);tl.rotation.set(Math.PI/2,0,-a)}}
  else if(m.k==="horse"){mk(new TH.CylinderGeometry(.13*bw,.15*bw,.12,12),dark,an,0,.05,0)}
  else if(isAnimal){const p=mk(new TH.SphereGeometry(.16*bw,12,8),furMat,an,0,.06,.08);p.scale.set(1,.6,1.4);for(const cx of[-.07,0,.07]){const cw=mk(new TH.ConeGeometry(.03,.1,6),ivory,an,cx,.05,.3,false);cw.rotation.x=Math.PI/2}}
  else if(isRobot){mk(new TH.BoxGeometry(.3*bw,.14,.42),furMat,an,0,.07,.08)}
  else{const b=mk(new TH.CapsuleGeometry(.12,.22,4,8),dark,an,0,.08,.08);b.rotation.x=Math.PI/2}
 }
 // tails and tail feathers
 const back=grp(body,0,.05,-.3*bw);
 if(isBird){for(let k=-2;k<=2;k++){const f=mk(new TH.ConeGeometry(.09,.75,6),furMat,back,k*.07,-.05,-.1,false);f.rotation.set(-2.1,k*.25,0);f.scale.set(1,1,.3)}}
 else if(sp.tail==="horse"){for(let k=0;k<5;k++){const f=mk(new TH.ConeGeometry(.06,.9,6),MAT({color:m.mane||"#2b1a0e",roughness:.9}),back,(k-2)*.03,-.25,-.15,false);f.rotation.set(-2.6+k*.06,0,(k-2)*.08)}}
 else if(sp.tail){const curve=new TH.CatmullRomCurve3([new TH.Vector3(0,0,0),new TH.Vector3(0,-.05,-.3),new TH.Vector3(0,.15,-.6),new TH.Vector3(0,.3,-.75)]);
  const len=sp.tail==="stub"?.25:1,tube=mk(new TH.TubeGeometry(curve,16,sp.tail==="bushy"?.09:.045,8),furMat,back,0,0,0,false);tube.scale.setScalar(len);
  if(sp.tail==="tuft"||sp.tail==="bushy")mk(new TH.SphereGeometry(sp.tail==="bushy"?.14:.1,10,8),MAT({color:m.mane||shade(m.fur,-.3),roughness:.9}),back,0,.3*len,-.75*len,false)}
 if(isRobot){const pl=mk(new TH.BoxGeometry(.6*bw,.4,.1),MAT({color:"#ffb612",metalness:.4,roughness:.4}),r.chest,0,.4,.29,false);
  for(const s of[-1,1])mk(new TH.SphereGeometry(.035,8,6),dark,r.chest,s*.22,.56,.31,false)}
 // props held during chair and cooler smashes
 r.prop={chair:makeChair(),cooler:makeCooler()};
 for(const k in r.prop){r.prop[k].visible=false;r.handR.add(r.prop[k])}
 r.pose=new Float32Array(16);r.tgt=new Float32Array(16);r.blink=rnd(idx*7)*3;
 root.traverse(o=>{if(o.isMesh)o.receiveShadow=false});
 return r;
}
function eyes(r,R,y,z,spread,iris,mats){
 for(const s of[-1,1]){const g=new TH.Object3D();g.position.set(s*spread*R,y*R,z*R);r.head.add(g);
  const w=new TH.Mesh(new TH.SphereGeometry(.2*R,14,10),iris?MAT({color:iris,roughness:.2}):mats.white);w.scale.set(1,1.15,.55);g.add(w);
  const p=new TH.Mesh(new TH.SphereGeometry(.09*R,10,8),mats.dark);p.position.set(0,0,.1*R);g.add(p);
  const hl=new TH.Mesh(new TH.SphereGeometry(.03*R,6,6),MAT({color:"#fff",emissive:"#fff",emissiveIntensity:.6}));hl.position.set(.04*R,.05*R,.15*R);g.add(hl);
  const b=new TH.Mesh(new TH.BoxGeometry(.42*R,.09*R,.1*R),mats.dark);b.position.set(s*spread*R*.95,(y+.27)*R,z*R+.02);b.rotation.z=s*-.38;r.head.add(b);
  r.face["eye"+s]=g;r.face["brow"+s]=b}
}
function buildHead(r,m,sp,mats){
 const R=.36,h=r.head,{furMat,headMat,skin,dark,white,ivory,teamM,pc,sc}=mats;
 const mk=(geo,mat,x=0,y=0,z=0,parent=h)=>{const o=new TH.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o};
 const mouth=(y,z,w=.5)=>{const o=mk(new TH.SphereGeometry(.2*R,12,8),MAT({color:"#3a0d0d",roughness:.6}),0,y*R,z*R);o.scale.set(w*2.2,.35,.5);r.face.mouth=o;return o};
 if(m.k==="animal"){
  const sk=mk(new TH.SphereGeometry(R,24,18),headMat);sk.scale.set(1,.95,1.02);
  const sn=mk(new TH.SphereGeometry(.55*R,16,12),MAT({color:m.snout,roughness:.85}),0,-.18*R,.72*R);sn.scale.set(1,.75,1.1);
  const no=mk(new TH.SphereGeometry(.17*R,12,8),MAT({color:"#111",roughness:.2}),0,-.05*R,1.28*R);no.scale.set(1.3,.85,1);
  mouth(-.42,1.02,.45);
  if(sp.teeth)for(const s of[-1,1]){const tt=mk(new TH.ConeGeometry(.045*R,.18*R,6),white,s*.14*R,-.5*R,1.08*R);tt.rotation.x=Math.PI}
  if(m.ear==="round")for(const s of[-1,1]){const e=mk(new TH.SphereGeometry(.3*R,12,10),headMat,s*.6*R,.72*R,-.05*R);e.scale.set(1,1,.45);const ei=mk(new TH.SphereGeometry(.18*R,10,8),MAT({color:m.snout}),s*.6*R,.72*R,.06*R);ei.scale.set(1,1,.3)}
  if(m.ear==="point")for(const s of[-1,1]){const e=mk(new TH.ConeGeometry(.24*R,.7*R,8),headMat,s*.5*R,.95*R,0);e.rotation.z=-s*.3;e.scale.z=.5}
  if(m.ear==="flop")for(const s of[-1,1]){const e=mk(new TH.SphereGeometry(.3*R,12,10),MAT({color:shade(m.fur,-.35),roughness:.9}),s*.92*R,.05*R,0);e.scale.set(.45,1.25,.7);e.rotation.z=s*.25}
  if(m.mane){const mm=MAT({map:furTex(m.mane),roughness:.95});const n=m.horns?8:16;for(let k=0;k<n;k++){const a=k/n*TAU;const c=mk(new TH.ConeGeometry(.22*R,.75*R,8),mm,Math.cos(a)*.9*R,Math.sin(a)*.9*R+(m.horns?.5*R:0),-.25*R);c.rotation.z=a-Math.PI/2;if(m.horns&&Math.sin(a)<-.2)c.visible=false}
   if(m.horns){const bd=mk(new TH.SphereGeometry(.4*R,10,8),mm,0,-.6*R,.7*R);bd.scale.set(1,1.2,.7)}}
  if(m.horns)for(const s of[-1,1]){const cv=new TH.CatmullRomCurve3([new TH.Vector3(s*.65*R,.35*R,0),new TH.Vector3(s*1.25*R,.45*R,.05*R),new TH.Vector3(s*1.5*R,.9*R,.15*R),new TH.Vector3(s*1.35*R,1.3*R,.2*R)]);mk(new TH.TubeGeometry(cv,16,.1*R,8),ivory)}
  eyes(r,R,.18,.78,.36,null,mats);
 }else if(m.k==="horse"){
  const sk=mk(new TH.SphereGeometry(R,24,18),headMat);sk.scale.set(.88,1.05,1);
  const mz=mk(new TH.SphereGeometry(.62*R,16,12),MAT({color:m.snout,roughness:.85}),0,-.28*R,.85*R);mz.scale.set(.85,.75,1.3);
  for(const s of[-1,1])mk(new TH.SphereGeometry(.08*R,8,6),dark,s*.2*R,-.25*R,1.62*R);
  mk(new TH.BoxGeometry(.18*R,.9*R,.1*R),white,0,.25*R,.93*R).rotation.x=-.35;
  mouth(-.62,1.2,.4);
  for(const s of[-1,1]){const e=mk(new TH.ConeGeometry(.16*R,.6*R,8),headMat,s*.42*R,1.0*R,-.1*R);e.rotation.z=-s*.2}
  const mm=MAT({color:m.mane,roughness:.95});for(let k=0;k<7;k++){const c=mk(new TH.ConeGeometry(.18*R,.7*R,6),mm,0,(1.0-k*.32)*R,(-.55-k*.08)*R);c.rotation.x=-1.3+k*.12}
  eyes(r,R,.22,.7,.45,null,mats);
 }else if(m.k==="bird"){
  const sk=mk(new TH.SphereGeometry(R,24,18),headMat);
  if(m.face){const f=mk(new TH.SphereGeometry(.75*R,16,12),MAT({color:m.face,roughness:.7}),0,0,.38*R);f.scale.set(1,1.05,.7)}
  const bk=mk(new TH.ConeGeometry(.3*R,1.05*R,12),MAT({color:m.beak,roughness:.35}),0,-.12*R,1.15*R);bk.rotation.x=Math.PI/2;bk.scale.set(1,1,.8);
  const hook=mk(new TH.ConeGeometry(.1*R,.35*R,8),MAT({color:m.beak,roughness:.35}),0,-.3*R,1.55*R);hook.rotation.x=Math.PI*.85;
  for(let k=0;k<5;k++){const c=mk(new TH.ConeGeometry(.12*R,.9*R,6),headMat,(k-2)*.12*R,.55*R,-.75*R);c.rotation.set(-1.0-Math.abs(k-2)*.15,0,(k-2)*.15);c.scale.z=.4}
  eyes(r,R,.2,.75,.42,"#ffc928",mats);
 }else if(m.k==="robot"){
  mk(new TH.BoxGeometry(1.75*R,1.55*R,1.55*R),furMat);
  const v=mk(new TH.BoxGeometry(1.35*R,.32*R,.12*R),MAT({color:"#ff2a2a",emissive:"#ff2a2a",emissiveIntensity:1.6}),0,.12*R,.8*R);r.face.visor=v;
  for(let k=0;k<4;k++)mk(new TH.BoxGeometry(.9*R,.05*R,.05*R),dark,0,(-.35-k*.1)*R,.79*R);
  mk(new TH.CylinderGeometry(.03,.03,.5*R,6),MAT({color:"#bbb",metalness:.8,roughness:.3}),0,1.0*R,0);
  mk(new TH.SphereGeometry(.09*R*1.6,10,8),MAT({color:"#ff2a2a",emissive:"#ff2a2a",emissiveIntensity:1.2}),0,1.28*R,0);
  for(const [bx,by] of[[-.75,.65],[.75,.65],[-.75,-.65],[.75,-.65]])mk(new TH.SphereGeometry(.07*R,8,6),dark,bx*R,by*R,.79*R);
  mk(new TH.BoxGeometry(1.8*R,.16*R,1.6*R),MAT({color:"#ffb612",metalness:.4,roughness:.4}),0,.62*R,0);
 }else{
  // people: the wrangler, pirate, prospector, minuteman, ace pilot, giant, viking and the cheesehead
  mk(new TH.SphereGeometry(R,24,18),skin).scale.set(.96,1.02,.98);
  mk(new TH.SphereGeometry(.17*R,10,8),MAT({color:shade(m.skin||"#e0b48c",-.12),roughness:.6}),0,-.02*R,1.0*R).scale.set(.9,1,1.1);
  for(const s of[-1,1])mk(new TH.SphereGeometry(.18*R,10,8),skin,s*.98*R,0,0).scale.set(.5,1,.8);
  mouth(-.45,.86,.42);
  eyes(r,R,.12,.8,.36,null,mats);
  if(m.beard){const bm=MAT({map:furTex(m.beard),roughness:.95});const b=mk(new TH.SphereGeometry(.72*R,16,12),bm,0,-.6*R,.35*R);b.scale.set(1.05,1.0,.75);
   const mu=mk(new TH.SphereGeometry(.2*R,10,8),bm,0,-.28*R,.92*R);mu.scale.set(2.2,.6,.6);
   if(m.hat==="viking")for(const s of[-1,1]){for(let k=0;k<3;k++){mk(new TH.SphereGeometry((.16-k*.03)*R,8,6),bm,s*.3*R,(-1.15-k*.22)*R,.45*R)}}}
  const hm=c=>MAT({color:c,roughness:.6});
  if(m.k==="cheese"){const sh=new TH.Shape();sh.moveTo(-1.3*R,0);sh.lineTo(1.3*R,0);sh.lineTo(-.7*R,1.5*R);sh.closePath();
   const g=new TH.ExtrudeGeometry(sh,{depth:1.6*R,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:2});g.translate(0,0,-.8*R);
   const w=mk(g,MAT({color:m.fur,roughness:.55}),0,.55*R,0);w.rotation.y=Math.PI/2;
   for(const [hx,hy,hr] of[[-.4,.4,.16],[.1,.25,.12],[.4,.2,.1],[-.6,.85,.12]]){const ho=mk(new TH.CylinderGeometry(hr*R,hr*R,.05,14),MAT({color:"#c9900a",roughness:.6}),.81*R,(.55+hy)*R,hx*R);ho.rotation.z=Math.PI/2;
    const h2=ho.clone();h2.position.x=-.81*R;h.add(h2)}}
  if(m.hat==="cowboy"){mk(new TH.CylinderGeometry(1.6*R,1.6*R,.05,28),hm("#e8e2d0"),0,.62*R,0).rotation.x=-.08;mk(new TH.CylinderGeometry(.68*R,.78*R,.75*R,20),hm("#e8e2d0"),0,1.0*R,0);mk(new TH.CylinderGeometry(.79*R,.79*R,.14*R,20),teamM,0,.72*R,0)}
  if(m.hat==="pirate"||m.hat==="tricorn"){const col=m.hat==="pirate"?"#111":"#1d2a52";mk(new TH.CylinderGeometry(.9*R,1.0*R,.5*R,20),hm(col),0,.85*R,0);
   for(let k=0;k<3;k++){const a=k/3*TAU+Math.PI/2;const b=mk(new TH.BoxGeometry(1.5*R,.4*R,.12*R),hm(col),Math.cos(a)*.7*R,.85*R,Math.sin(a)*.7*R);b.rotation.y=-a+Math.PI/2;b.rotation.x=-.4}
   mk(new TH.TorusGeometry(1.0*R,.04*R,6,24),hm(m.hat==="pirate"?"#d4a72c":"#f2f2f2"),0,.62*R,0).rotation.x=Math.PI/2;
   if(m.hat==="pirate"){const p=mk(new TH.CylinderGeometry(.2*R,.2*R,.05,14),dark,.36*R,.12*R,.88*R);p.rotation.x=Math.PI/2;mk(new TH.TorusGeometry(1.0*R,.025*R,4,24),dark,0,.25*R,0).rotation.set(Math.PI/2,0,-.35);r.face["eye1"].visible=false}
   else for(const s of[-1,1])mk(new TH.SphereGeometry(.28*R,10,8),hm("#f2f2f2"),s*.95*R,.2*R,-.2*R)}
  if(m.hat==="miner"){mk(new TH.SphereGeometry(1.05*R,20,12,0,TAU,0,Math.PI/2),MAT({color:"#c9a227",roughness:.4,metalness:.2}),0,.3*R,0);mk(new TH.CylinderGeometry(1.2*R,1.2*R,.04,24),MAT({color:"#c9a227",roughness:.4}),0,.3*R,0);
   const lamp=mk(new TH.CylinderGeometry(.18*R,.2*R,.25*R,12),MAT({color:"#fff7c0",emissive:"#fff1a0",emissiveIntensity:1.8}),0,.75*R,.95*R);lamp.rotation.x=Math.PI/2}
  if(m.hat==="pilot"){mk(new TH.SphereGeometry(1.04*R,20,12,0,TAU,0,Math.PI*.55),hm("#5a3a1e"),0,0,0);
   for(const s of[-1,1]){mk(new TH.TorusGeometry(.2*R,.05*R,8,16),MAT({color:"#333",metalness:.6,roughness:.3}),s*.3*R,.55*R,.85*R);const l=mk(new TH.SphereGeometry(.18*R,12,8),MAT({color:"#7fd3ff",roughness:.05,metalness:.3}),s*.3*R,.55*R,.86*R);l.scale.z=.4}
   mk(new TH.TorusGeometry(.95*R,.12*R,8,20),hm("#f4f4f4"),0,-.95*R,0).rotation.x=Math.PI/2}
  if(m.hat==="viking"){mk(new TH.SphereGeometry(1.05*R,20,12,0,TAU,0,Math.PI/2),MAT({color:"#9aa3b0",metalness:.8,roughness:.35}),0,.15*R,0);mk(new TH.BoxGeometry(.14*R,.6*R,.1*R),MAT({color:"#9aa3b0",metalness:.8,roughness:.35}),0,.1*R,1.0*R);
   for(const s of[-1,1]){const cv=new TH.CatmullRomCurve3([new TH.Vector3(s*.85*R,.55*R,0),new TH.Vector3(s*1.45*R,.8*R,0),new TH.Vector3(s*1.55*R,1.45*R,0)]);mk(new TH.TubeGeometry(cv,12,.13*R,8),ivory)}}
  if(m.hat==="none"){mk(new TH.SphereGeometry(1.03*R,20,12,0,TAU,0,Math.PI*.45),hm("#3b2414"),0,.05*R,-.05*R)}
 }
}
function makeChair(){
 const g=new TH.Group(),mt=MAT({color:"#aeb6c2",metalness:.8,roughness:.3});
 const seat=new TH.Mesh(new TH.BoxGeometry(.5,.05,.45),mt);seat.position.y=.45;g.add(seat);
 const back=new TH.Mesh(new TH.BoxGeometry(.5,.35,.04),mt);back.position.set(0,.8,-.21);g.add(back);
 for(const [x,z] of[[-.22,-.2],[.22,-.2],[-.22,.2],[.22,.2]]){const l=new TH.Mesh(new TH.CylinderGeometry(.02,.02,.9,6),mt);l.position.set(x,.45,z);l.rotation.x=z>0?.25:-.25;g.add(l)}
 g.scale.setScalar(1.4);g.position.set(0,-.2,.2);g.rotation.set(.4,0,0);return g;
}
function makeCooler(){
 const g=new TH.Group();const b=new TH.Mesh(new TH.CylinderGeometry(.3,.3,.55,18),MAT({color:"#ff8a1a",roughness:.45}));g.add(b);
 const l=new TH.Mesh(new TH.CylinderGeometry(.32,.32,.1,18),MAT({color:"#f4f4f4",roughness:.4}));l.position.y=.32;g.add(l);
 const h=new TH.Mesh(new TH.TorusGeometry(.2,.025,6,14,Math.PI),MAT({color:"#f4f4f4"}));h.position.y=.38;g.add(h);
 g.scale.setScalar(1.3);g.position.set(0,-.1,.3);return g;
}


// ---------- building a matchup ----------
let S3=null;
const V=(x=0,y=0,z=0)=>new TH.Vector3(x,y,z),sm=GB.cineArena.sm;
// the built-in mascots, described the way cine-rig.js expects a character
function legacy(t,m,i){const r=makeMascot(t,m,i);r.joints={hips:r.body,spine:r.spine,chest:r.chest,head:r.head,shL:r.shL,shR:r.shR,elL:r.elL,elR:r.elR,wrL:r.handL,wrR:r.handR,hipL:r.hipL,hipR:r.hipR,knL:r.knL,knR:r.knR,anL:r.anL,anR:r.anR};r.headR=.36*r.big;r.height=2.62*r.big;r.chestR=.37*r.sp.w*r.big;
 r.setFace=(mood,bl)=>{const fc=r.face,hurt=mood==="hurt",dz=mood==="dizzy",win=mood==="win"||mood==="roar";for(const s of[-1,1]){if(fc["eye"+s])fc["eye"+s].scale.y=hurt?.3:dz?.12:1-.92*bl;if(fc["brow"+s])fc["brow"+s].rotation.z=s*(hurt||dz?.3:mood==="win"?-.05:-.38)}
  if(fc.mouth)fc.mouth.scale.set(win?1.4:hurt?.9:1,mood==="roar"?1.3:win?.9:hurt?.8:.35,.5);if(fc.visor)fc.visor.material.emissiveIntensity=hurt?.5:dz?.15:1.6};return r}
const KIND={quake:"quake",slam:"quake",lasso:"lasso",dive:"dive",dash:"dash",charge:"dash",beam:"beam",swarm:"swarm",sonic:"sonic",roar:"sonic",slash:"slash",claw:"slash",smoke:"smoke",proj:"proj"};
function build(d,theme,q){
 disposeMatch();S3.arena=GB.cineArena.build(S3.renderer,theme,d.T,q);S3.scene=S3.arena.scene;
 S3.rigs=d.T.map((t,i)=>{let r=null;try{r=GB.mascots&&GB.mascots.make?GB.mascots.make(t,i):null}catch(err){console.warn("mascot",err)}if(!r)r=legacy(t,d.M[i],i);S3.scene.add(r.root);return GB.cineRig.wrap(r)});
 // new mascots load in the background; rebuild once when they arrive
 if(GB.mascots&&GB.mascots.load&&!S3.rigs.every(g=>g.r.setFace===undefined)){const k=S3.key;Promise.all(d.T.map(t=>GB.mascots.load(t[0]).catch(()=>null))).then(a=>{if(S3.key===k&&a.some(Boolean)&&!S3.tried[k]){S3.tried[k]=1;S3.key="";S3.onReady&&S3.onReady()}})}
 // optional user-provided GLB mascots (Settings > Custom 3D models); the built-in mascot stays as the fallback
 const now=S3.scene;S3.rigs.forEach((g,i)=>GB.assets&&GB.assets.get(i?"mascotAway":"mascotHome").then(res=>{if(!res||S3.scene!==now||!g.r.tilt)return;
  const o=GB.assets.fit(GB.gltf.clone(res.scene),2.7*g.r.big);o.traverse(c=>{if(c.isMesh){c.castShadow=true;c.frustumCulled=false}});g.r.tilt.children[0].add(o);g.r.body.visible=false;g.custom=true;
  if(res.animations.length){g.mx=new TH.AnimationMixer(o);const find=re=>res.animations.find(c=>re.test(c.name));g.mx.clipAction(find(/idle/i)||res.animations[0]).play()}S3.onReady&&S3.onReady()}));
 S3.props=[0,1].map(()=>{const p={chair:makeChair(),cooler:makeCooler()};for(const k in p){p[k].position.set(0,0,0);p[k].rotation.set(0,0,0);p[k].visible=false;p[k].traverse(o=>{if(o.isMesh)o.castShadow=true});S3.scene.add(p[k])}return p});
 S3.contact=GB.rc.contactShadows(12);S3.scene.add(S3.contact.mesh);
 S3.fx=GB.cineFx.create(S3.arena,q);S3.pipe.setTier(q);S3.pipe.setGrade(theme);S3.renderer.shadowMap.enabled=q!=="low";S3.TL=null;resize();
}
function disposeMatch(){if(S3.scene){S3.scene.traverse(o=>{if(o.isLight||o.isInstancedMesh)o.dispose&&o.dispose()});GB.rc.disposeTree(S3.scene,x=>x===glowTex()||x.userData&&x.userData.gbCached);S3.scene=null}}
// choreography for this timeline and these two bodies, plus the exact place where every hit lands
function stage(TL,d){
 S3.TL=TL;const info=d.T.map((t,i)=>{const x=xs(t),m=S3.rigs[i].r.meta||{},cl=S3.rigs[i].r.clips||{},ab=m.ability||{},tv=cl.entrance&&cl.entrance.travel;return{id:t[0],sp:KIND[ab.kind]||x.sp,proj:x.proj,flame:x.flame,ent:tv?{walk:"swagger",charge:"charge",fly:"fly",drop:"drop"}[tv]||"swagger":x.ent,win:x.win,style:m.style||x.style,ability:t[8][3][0]}});
 S3.info=info;info.point=point;const CH=S3.CH=GB.cineChoreo.choreograph(TL,S3.rigs,info);S3.cams=GB.cineCam.create(TL,CH,S3.rigs);S3.pa=new Float32Array(GB.cineRig.NF);
 for(const f of CH.fx){if(f.a===undefined)continue;const A=S3.rigs[f.a],D=S3.rigs[f.d];solveAt(f.s);
  f.dir=D.w.chest.clone().sub(A.w.chest).setY(0).normalize();
  if(f.k==="ability"){f.to=D.w.chest.clone().addScaledVector(f.dir,-D.chestR*.6);f.proj=info[f.a].proj;f.flame=info[f.a].flame;f.screen=f.a?-1:1;solveAt(f.rel);
   f.from=f.sp==="sonic"?A.w.head.clone().addScaledVector(f.dir,A.headR):f.sp==="quake"?A.root0.clone().setY(0):f.sp==="proj"||f.sp==="smoke"||f.sp==="lasso"?(f.a?A.w.wrL:A.w.wrR).clone():A.w.wrL.clone().lerp(A.w.wrR,.5);if(f.sp==="quake")f.to.y=0}
  else f.pos=point(f.part,f.a,f.d,V())}
 GB.cineAudio.load(TL,CH);
}
// where on the opponent a blow lands
function point(part,a,d,o){const D=S3.rigs[d],w=D.w,A=S3.rigs[a],dx=w.chest.x-A.w.chest.x,dz=w.chest.z-A.w.chest.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
 if(part==="mid")return o.copy(A.w.mid).lerp(w.mid,.5);
 if(part==="guard")return o.copy(w.wrL).lerp(w.wrR,.5).add(_g.set(-ux*.08,0,-uz*.08));
 if(part==="thigh"){const L=w.hips;return o.copy(L).lerp(Math.hypot(w.knL.x-A.w.hips.x,w.knL.z-A.w.hips.z)<Math.hypot(w.knR.x-A.w.hips.x,w.knR.z-A.w.hips.z)?w.knL:w.knR,.72).add(_g.set(-ux*.1,0,-uz*.1))}
 if(part==="chest")return o.copy(w.chest).add(_g.set(-ux*D.chestR,0,-uz*D.chestR));
 // a short fighter does not reach up to a giant's face: aim lower on the head, or at the chest
 const low=part==="crown"?0:w.head.y-(part==="chin"?D.headR*.5:0)-(A.w.mid.y+A.arm*.62);if(low>D.headR*.55)return o.copy(w.chest).add(_g.set(-ux*D.chestR,0,-uz*D.chestR));
 return o.copy(w.head).add(_g.set(-ux*D.headR*.9,(part==="chin"?-D.headR*.5:part==="crown"?D.headR*.8:0)-Math.max(0,low),-uz*D.headR*.9))}
const _g=V(),_ln=V(),_w={},_look=[V(),V()],_ft=[{L:{},R:{}},{L:{},R:{}}];
// ---------- both fighters at story time s ----------
function solveAt(s){
 const CH=S3.CH,{I}=GB.cineRig,act=[];
 for(const c of CH.con){const u=s-c.s;if(u<-c.in||u>c.hold+c.out)continue;act.push({c,w:u<0?sm(1+u/c.in):u<c.hold?1:1-sm((u-c.hold)/c.out)})}
 for(const i of[0,1]){CH.world(i,s,_w);const g=S3.rigs[i];(g.root0||(g.root0=V())).set(_w.x,0,_w.z);g.yaw0=_w.yaw}
 const one=(i,con)=>{let P0=null;
  // a blow that would fall a little short is carried by the hips: the body slides in over planted feet
  if(con){const g=S3.rigs[i];P0=_ln.copy(g.root0);for(const c of con){if(c.limb[0]!=="h")continue;const S=g.w["sh"+c.limb[4]];_g.copy(c.to).sub(S);const over=_g.length()-g.arm*.97;if(over>0){const h=Math.hypot(_g.x,_g.z)||1,k=Math.min(.16,over*_g.length()/h)*c.w/h;P0.x+=_g.x*k;P0.z+=_g.z*k}}}
  const g=S3.rigs[i],p=S3.pa,st=S3.info[i].style,o=S3.rigs[1-i];CH.tr[i].pose(s,p);
  // breathing and the small weight shifts of a fighter who is never quite still
  const b=p[I.gb],hv=st==="heavy"||st==="mech",ph=s*(hv?3.1:st==="light"?5.6:4.4)+i*1.7;
  p[I.hy]-=b*(hv?.012:.022)*(.5+.5*Math.sin(ph*2));p[I.hx]+=b*(hv?.028:.02)*Math.sin(ph);p[I.hr]+=b*.025*Math.sin(ph);p[I.lz]+=b*.03*Math.sin(ph+.8);p[I.ly]+=b*.025*Math.sin(ph*2+.5);p[I.rz]+=b*.02*Math.sin(ph+1.6);p[I.ry]+=b*.02*Math.sin(ph*2+1.1);
  const br=Math.sin(s*(hv?1.9:2.3)+i);p[I.sp]+=.016*br;p[I.ly]+=.008*br;p[I.ry]+=.008*br;
  const F=_ft[i];CH.foot(i,"L",s,F.L);CH.foot(i,"R",s,F.R);
  // walking: hips and arms answer the feet
  const lc=p[I.lc];if(lc>.01){const c=Math.cos(g.yaw0),n=Math.sin(g.yaw0),zf=f=>((f.x-g.root0.x)*n+(f.z-g.root0.z)*c)/g.leg,d=cl(zf(F.L)-zf(F.R),-1.3,1.3);
   p[I.hw]-=.24*d*Math.min(1,lc);p[I.sw]+=.42*d*Math.min(1,lc);p[I.lz]-=.42*d*lc*.75;p[I.rz]+=.42*d*lc*.75;p[I.ly]+=.1*Math.abs(d)*lc;p[I.ry]+=.1*Math.abs(d)*lc;const lift=(F.L.y-F.R.y)/g.leg;p[I.hx]-=.16*lift*lc;p[I.hr]-=.12*lift*lc;p[I.hy]+=.03*lc*(1-Math.min(1,Math.abs(d)))}
  _look[i].set(o.root0.x,o.height*.84,o.root0.z);
  GB.cineRig.solve(g,p,P0||g.root0,g.yaw0,F,Math.abs(o.root0.x-g.root0.x)<8?_look[i]:null,con);g.fl=p[I.fl];g.fr=p[I.fr];g.tum=p[I.tum];g.up=p[I.up]};
 const at=[act.filter(q=>q.c.a===0),act.filter(q=>q.c.a===1)],first=at[0].length?1:0;
 one(first);one(1-first);
 for(const i of[1-first,first])if(at[i].length){const con=at[i].map(({c,w})=>({limb:c.limb,to:point(c.part,c.a,c.d,V()),w}));one(i,con)}
}
const clipW=(u,d,a=.14,b=.22)=>u<0||u>d?0:Math.min(sm(u/a),sm((d-u)/b));
function clipsFor(i,e,s){ // a character's own animation, where it has one
 const c=S3.rigs[i].r.clips;if(!c)return null;const o=[],u=s-e.s0,add=(k,t,w,mask)=>{if(c[k]&&w>.001)o.push({clip:c[k],t:Math.max(0,t),w,mask})};
 if((e.k==="introA"&&i===0||e.k==="introB"&&i===1)&&c.entrance)add("entrance",Math.min(u,c.entrance.dur),1-sm((u-c.entrance.dur)/.35));
 if((e.k==="cele"||e.k==="stats")&&(e.w===i)&&c.victory)add("victory",(s-S3.TL.ev.find(q=>q.k==="cele").s0)%c.victory.dur,e.k==="cele"?sm(u/.3):1);
 for(const f of S3.CH.fx){if(f.k==="ability"&&f.a===i&&c.ability){const ct=c.ability.contact||c.ability.dur*.6,q=s-(f.s-ct);add("ability",q,clipW(q,c.ability.dur))}
  if(f.k==="impact"&&f.d===i&&f.tier<3){const k=f.tier>1?"hitHeavy":"hitLight";if(c[k]){const q=s-f.s;add(k,q,.55*clipW(q,Math.min(.8,c[k].dur),.05,.3),true)}}}
 return o.length?o:null;
}
// ---------- one frame ----------
const _p=V(),_q=new TH.Quaternion(),_e=new TH.Euler(),_kl=V(3,19,10),_f=V(),_sp=V();
function moodOf(i,e,s){
 if((e.k==="winner"||e.k==="cele"||e.k==="stats"||e.k==="rend")&&e.w>=0)return i===e.w?(e.k==="winner"&&s-e.s0>2?"roar":"win"):"dizzy";
 if(e.k==="introA"||e.k==="introB"){const u=s-e.s0;return u>3.85&&u<5.1?"roar":"angry"}
 for(const h of S3.TL.hits){const u=s-h.s;if(1-h.by===i&&h.kind!=="block"&&h.kind!=="whiff"&&u>=0&&u<(h.tier>1?1.6:.55))return h.kind==="ko"&&u>.7?"dizzy":"hurt"}
 for(const f of S3.CH.fx)if(f.k==="ability"&&f.a===i&&s>f.rel-.15&&s<f.s+.3)return"roar";return e.k==="tape"||e.k==="open"?"neutral":"angry"}
const bump=(u,a,d)=>u<0?0:u<a?sm(u/a):Math.exp(-(u-a)/d);
function baseCheer(e,i,s){switch(e.k){case"open":return .3;case"introA":return i===0?.85:.08;case"introB":return i===1?.85:.08;case"face":return .3;case"tape":return .2;case"round":return .55;case"deciderIn":return .5;case"rend":return e.w<0?.5:i===e.w?1:.05;case"replay":return .35;case"winner":case"cele":return e.draw?.6:i===e.w?1:.12;case"stats":return e.draw?.4:i===e.w?.75:.1}
 return .16+.3*cl((S3.TL.tally(e,s).hp[i]-S3.TL.tally(e,s).hp[1-i])/60,0,1)}
function render(st){ // st: {TL,e,t,s,data,ms (real frame time),calm}
 if(!S3)return false;
 const q=GB.cfg.quality(),theme=GB.cfg.get("arena")||"arena",d=st.data,key=d.T[0][0]+"|"+d.T[1][0]+"|"+theme+"|"+q;
 if(S3.key!==key){S3.key=key;build(d,theme,q)}
 if(S3.TL!==st.TL)stage(st.TL,d);
 const {TL,e,t,s}=st,CH=S3.CH,A=S3.arena,ei=TL.ev.indexOf(e),prev=TL.ev[ei-1];
 // what the fighters are doing: a replay shows the event it replays
 const act=e.k==="replay"?e.x:e;solveAt(s);
 S3.rigs.forEach((g,i)=>{const r=g.r,vis=Math.abs(g.root0.x)<30&&act.k!=="open";g.root.visible=vis;if(!vis)return;
  GB.cineRig.apply(g,clipsFor(i,act,s));
  if(g.custom){r.tilt.rotation.x=g.tum;r.tilt.position.y=.8+Math.max(0,g.up)*g.leg/r.big;if(g.mx)g.mx.setTime(t)}
  const mood=moodOf(i,act,s),bl=(t*.31+i*.43)%1<.035?1:0;
  if(r.setFace)r.setFace(mood,bl);else{r.face&&r.face(mood,1);r.blink&&r.blink(bl);if(r.fist){r.fist("L",g.fl);r.fist("R",g.fr)}}
  if(r.post)r.post(s)});
 // folding chair and cooler: held in the hands, then thrown clear after the hit
 for(const p of S3.props)for(const k in p)p[k].visible=false;
 for(const f of CH.fx){if(f.k!=="prop"||s<f.s0||s>f.s+1.5||!f.prop)continue;const o=S3.props[f.i][f.prop],g=S3.rigs[f.i];o.visible=true;const rel=f.s+.1,dr=f.i?-1:1;
  if(!f.at){solveAt(rel);f.at=hold(g,V(),f.prop,f.rot=new TH.Euler());solveAt(s)}
  if(s<rel){hold(g,o.position,f.prop,o.rotation)}
  else{const u=s-rel;o.position.set(f.at.x+dr*u*1.1,Math.max(.25,f.at.y+u*1.6-5.5*u*u),f.at.z+u*1.5);const uu=Math.min(u,.8);o.rotation.set(f.rot.x+uu*4,f.rot.y+uu*2,f.rot.z-dr*uu*5)}
  o.scale.setScalar(1.25*g.r.root.scale.x*Math.min(1.3,g.leg)*sm((s-f.s0)/.12)*(1-sm((s-f.s-1.2)/.3))+.001)}
 // light and crowd answer the hits
 const pulse=[0,0],cheer=[0,1].map(i=>{const b=baseCheer(act,i,s);return prev&&e.k!=="replay"?lerp(baseCheer(prev.k==="replay"?prev.x:prev,i,prev.s0+prev.sd),b,sm((t-e.t0)/.9)):b});
 for(const f of CH.fx){if(f.k!=="impact")continue;const u=s-f.s;if(u<0||u>5)continue;const k=(f.tier+1)/4;if(f.mv!=="clash")pulse[f.a]=Math.max(pulse[f.a],k*bump(u,.12,.45));cheer[f.a]=Math.max(cheer[f.a],Math.min(1,.45+.2*f.tier)*bump(u,.3,1.1))}
 for(const f of CH.fx)if(f.k==="ability"){const u=s-f.s0;if(u>0&&s<f.s+.2)pulse[f.a]=Math.max(pulse[f.a],.55*sm(u/1.2))}
 const both=S3.rigs.map(g=>g.root0),solo=act.k==="introA"?0:act.k==="introB"?1:(act.k==="winner"||act.k==="cele"||act.k==="stats")&&!act.draw?act.w:-1;
 if(solo>=0)_f.copy(S3.cams.at(solo,s,_p));else if(act.k==="open")_f.set(0,0,0);else _f.copy(both[0]).lerp(both[1],.5);
 GB.cineArena.update(A,{t,e:act===e?e:{...act,k:"replay",t0:e.t0},prev,pulse,cheer,focus:_f,spot:_f});
 board(A,TL,e,s,d);
 const cam=S3.cam,v=S3.cams.view(t,s,st.calm);cam.position.copy(v.p);cam.up.set(0,1,0);cam.lookAt(v.l);const fv=v.fov*(cam.aspect<1.5?1.12:1);if(Math.abs(cam.fov-fv)>.01){cam.fov=fv;cam.updateProjectionMatrix()}cam.updateMatrixWorld();
 const win=TL.ev.find(x=>x.k==="winner");
 S3.fx.update(s,CH.fx,{rig:S3.rigs,cam,height:S3.pipe.rh||540,at:(i,u,o)=>{CH.world(i,u,_w);return o.set(_w.x,0,_w.z)},solve:(i,u,j,o)=>{ // hands in the recent past, for trails
   const H=S3.hist||(S3.hist=new Map()),k=i+j+Math.round(u*90);let p=H.get(k);if(!p){if(H.size>4000)H.clear();solveAt(Math.round(u*90)/90);p=S3.rigs[i].w[j].clone();H.set(k,p);S3.dirty=true}return o.copy(p)},
  conf:e.k==="winner"||e.k==="cele"||e.k==="stats"?win.s0+(TL.draw?.5:1.7):null,champ:TL.champ});
 if(S3.dirty){S3.dirty=false;solveAt(s)}
 const C=S3.contact;C.begin();for(const g of S3.rigs){if(!g.root.visible)continue;for(const k of["anL","anR"]){const p=g.w[k],a=Math.max(0,1-(p.y-g.ank)/.7);C.add(p.x,.022,p.z,.5*g.leg,.6*g.leg,.6*a)}const h=g.w.hips,a=Math.max(0,1-Math.max(0,h.y-g.R.hips.y)/2);C.add(h.x,.02,h.z,1.5*g.leg,1.3*g.leg,.42*a);if(h.y<.5*g.leg)C.add(g.w.head.x,.021,g.w.head.z,.9*g.leg,.9*g.leg,.5)}C.end();
 S3.pipe.setLights([{p:_kl,k:40,a:.1}]);S3.pipe.render(S3.scene,cam,st.ms);
 return true;
}
// grip for the two-handed smash: centered between the hands, lying across them
function hold(g,o,kind,rot){const L=g.w.wrL,R=g.w.wrR,m=g.w.mid;o.copy(L).lerp(R,.5);_g.copy(o).sub(m).normalize();o.addScaledVector(_g,kind==="chair"?.05:.22);const pitch=Math.atan2(Math.hypot(_g.x,_g.z),_g.y);_q.setFromEuler(_e.set(pitch,g.yaw0,0,"YXZ"));rot.setFromQuaternion(_q);return o}
// ---------- video boards ----------
function board(A,TL,e,s,d){
 const q=TL.tally(e,s),r=e.k==="round"||e.k==="x"||e.k==="rend"?`ROUND ${e.r+1>3?"FINAL":e.r+1}`:e.k==="replay"?"REPLAY":e.k==="stats"||e.k==="cele"||e.k==="winner"?"FINAL":"GRUDGE BOWL",c=q.c.map(Math.round);
 GB.cineArena.board(A,[r,c,q.score].join("|"),x=>{x.fillStyle="#04070f";x.fillRect(0,0,1024,512);x.textAlign="center";x.textBaseline="middle";const hl=r!=="GRUDGE BOWL";
  for(const i of[0,1]){x.fillStyle=GB.col(d.T[i]);x.fillRect(i?516:0,0,508,512);const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,"rgba(0,0,0,.1)");g.addColorStop(1,"rgba(0,0,0,.62)");x.fillStyle=g;x.fillRect(i?516:0,0,508,512);
   x.fillStyle="#fff";x.font=font(84);x.fillText(GB.nick(d.T[i]).toUpperCase(),i?770:254,hl?176:250,460);if(hl){x.font=font(150);x.fillText(String(c[i]),i?770:254,318)}else{x.font=font(44);x.fillStyle="rgba(255,255,255,.8)";x.fillText(d.M[i].name.replace(/^the /i,"").toUpperCase(),i?770:254,340,460)}
   for(let k=0;k<3;k++){x.beginPath();x.arc((i?770:254)-60+k*60,452,17,0,TAU);x.fillStyle=q.score[i]>k?"#ffc861":"rgba(0,0,0,.5)";x.fill()}}
  x.fillStyle="#04070f";x.fillRect(332,0,360,92);x.fillStyle="#ffc861";x.fillRect(332,88,360,6);x.fillStyle="#fff";x.font=font(50);x.fillText(r,512,46,330)});
}
function resize(){if(!S3)return;const w=S3.box.clientWidth||960,h=S3.box.clientHeight||540;S3.pipe.resize(w,h);S3.cam.aspect=w/h;S3.cam.updateProjectionMatrix()}
function create(box,before,onReady){
 try{const tc=document.createElement("canvas");if(!(tc.getContext("webgl2")||tc.getContext("webgl")))return false;
  const renderer=GB.rc.makeRenderer(box,before);if(!renderer)return false;
  L.setAniso(renderer.capabilities.getMaxAnisotropy());
  const pipe=GB.rc.pipeline(renderer,{aoRadius:.45,targetFps:58});pipe.setTier(GB.cfg.quality());pipe.setGrade("arena");
  S3={renderer,pipe,el:renderer.domElement,box,cam:new TH.PerspectiveCamera(38,16/9,.1,900),tried:{},onReady};
  new ResizeObserver(resize).observe(box);resize();return true;
 }catch(err){console.warn("3D showdown unavailable",err);return false}
}
GB.show3d={create,render,solveAt,state:()=>S3,ok:()=>!!S3,rebuild:()=>{if(S3)S3.key=""},stats:()=>S3&&{...S3.pipe.stats,fans:S3.arena&&S3.arena.fans,points:S3.fx&&S3.fx.n}};
}
}
