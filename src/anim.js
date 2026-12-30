// Grudge Bowl animation system for the realistic player rigs (players.js). Original work.
// A pose is a set of named channels: joint angles, pelvis offsets and where each foot should stand.
// Base states (stances, running, blocking, tackling, lying, getting up, celebrating...) each produce a pose and a
// state machine cross-fades between them. One-shot layers (throws, catches, handoffs, rush moves) blend on top with
// body masks. Then the feet are planted on the turf by a footstep planner with two-bone inverse kinematics,
// hands are placed on the ball, the turf or the opponent's chest with arm IK, and nothing is allowed under the turf.
// Everything here reads the game's simulation. Nothing writes to it or draws from its random stream.
(()=>{
"use strict";
const GB=window.GB=window.GB||{},TH=window.THREE;if(!TH)return;
const PI=Math.PI,TAU=PI*2,hyp=Math.hypot,cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const CY=53.3/2,wx=y=>y-CY,wz=x=>60-x;
const hsh=(a,b=0)=>{let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x632be5ab,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;return(h>>>0)/4294967296};
const V3=TH.Vector3,Qt=TH.Quaternion,Eu=TH.Euler;

// ---------- pose channels ----------
// bx/by/bz pelvis pitch (forward +), yaw, roll; bh/bf/bs pelvis drop/forward/side offsets in yards; lift raises the whole body.
// s* spine, c* chest, n* neck, h* head (x = bend forward +). Per side (L/R): shf shoulder flex (arm forward +),
// sha abduction (out +), sht twist (external +), el elbow flex, fr forearm twist, wr wrist, gr finger curl,
// cv/cp collarbone raise/forward, hpf hip flex, hpa abduction, hpt twist (toes out +), kn knee flex,
// an ankle (toes down +), ar ankle roll, to toe bend (up +), fx/fz/fy where the foot stands (out, forward, toe-out yaw).
const MID=["bx","by","bz","bh","bf","bs","lift","sx","sy","sz","cx","cy","cz","nx","ny","hx","hy","hz"];
const SID=["shf","sha","sht","el","fr","wr","gr","cv","cp","hpf","hpa","hpt","kn","an","ar","to","fx","fz","fy"];
const CH=MID.slice();for(const s of SID)CH.push(s+"L",s+"R");
const NC=CH.length,X={};CH.forEach((k,i)=>X[k]=i);
const DEF=new Float32Array(NC);
{const d=(k,v)=>{if(X[k]!==undefined)DEF[X[k]]=v;else{DEF[X[k+"L"]]=v;DEF[X[k+"R"]]=v}};d("gr",.35);d("sha",.12);d("el",.25);d("fx",.15);d("fy",.12);d("kn",.08);d("hpf",.04)}
// write a partial pose: keys without L/R set both sides
function P(o,obj){for(const k in obj){const v=obj[k],i=X[k];if(i!==undefined)o[i]=v;else{o[X[k+"L"]]=v;o[X[k+"R"]]=v}}return o}
function A(o,obj){for(const k in obj){const v=obj[k],i=X[k];if(i!==undefined)o[i]+=v;else{o[X[k+"L"]]+=v;o[X[k+"R"]]+=v}}return o}
const NEG=new Set(["by","bz","bs","sy","sz","cy","cz","ny","hy","hz"]);
function mirror(o){for(const k of MID)if(NEG.has(k))o[X[k]]=-o[X[k]];for(const s of SID){const a=X[s+"L"],b=X[s+"R"],t=o[a];o[a]=o[b];o[b]=t}return o}
// body masks for layers
function mask(f){const m=new Float32Array(NC);CH.forEach((k,i)=>m[i]=f(k));return m}
const ARMS=/^(sh|el|fr|wr|gr|cv|cp)/;
const MK={
 arms:mask(k=>ARMS.test(k)?1:0),
 armR:mask(k=>ARMS.test(k)&&k.endsWith("R")?1:0),
 armL:mask(k=>ARMS.test(k)&&k.endsWith("L")?1:0),
 upper:mask(k=>ARMS.test(k)||/^[scnh][xyz]$/.test(k)?1:0),
 upperFeet:mask(k=>ARMS.test(k)||/^[scnh][xyz]$/.test(k)||/^f[xz]/.test(k)?1:0),
 full:mask(()=>1)};
const POOL=[];const buf=()=>POOL.pop()||new Float32Array(NC),rel=b=>POOL.push(b);

// ---------- per-rig setup ----------
const PAD={};// front and back of the shoulder pads, measured from the model, per body type (chest-bone space, metres)
function pads(r){
 if(PAD[r.role])return PAD[r.role];
 const res={front:.17,back:-.15,top:.14};
 try{const g=GB.players.composed(r.role,2),p=g.attributes.position,rg=g.attributes.region,{J}=GB.players.joints(r.role),M=GB.players.model,c=J[M.boneIndex.chest];
  let f=-1,b=1;for(let i=0;i<p.count;i++){const reg=rg?Math.round(rg.getX(i)):1;if(reg!==1&&reg!==12)continue;const y=p.getY(i)-c[1],x=p.getX(i)-c[0];if(y<.08||y>.22||Math.abs(x)>.12)continue;const z=p.getZ(i)-c[2];if(z>f)f=z;if(z<b)b=z}
  if(f>0)res.front=f;if(b<0)res.back=b}catch(e){}
 return PAD[r.role]=res}
function init(r){
 const s=r.scaleNode.scale.x,mp=n=>{const v=new V3();let b=r[n];while(b&&b!==r.scaleNode){v.add(b.position);b=b.parent}return v};
 const st={s,bodyRest:r.body.position.clone(),
  thigh:r.knL.position.length()*s,shin:r.anL.position.length()*s,upper:r.elL.position.length()*s,fore:r.handL.position.length()*s,
  ankleH:mp("anL").y*s,hipW:Math.abs(mp("hipL").x)*s,shW:Math.abs(mp("shL").x)*s,chestH:mp("chest").y*s,shH:mp("shL").y*s,toeL:mp("toeL").sub(mp("anL")).length()*s,
  pads:pads(r),o:new Float32Array(NC),B:[],ov:null,ovOld:null,os:null,ow:{},F:[foot(),foot()],G:{ph:0,mode:"step",last:0,next:0,chopT:0},
  vel:new V3(),pos:null,lift:0,fall:0,spd:0,acc:0,head:0,turn:0,ikW:0,drop:0,down:null,hands:[hand(),hand()],hs:[hand(),hand()],cur:{},yaw:r.yaw||0,phase:"",t:0,mc:0,mv:null,yawOff:0};
 r.A=st;r.root.userData.anim=st;return st}
function foot(){return{p:new V3(),yaw:0,pl:true,from:new V3(),fy:0,u:0,dur:.25,h:.06,ok:false,pitch:0}}
function hand(){return{w:0,T:new V3(),pole:new V3(),on:false}}

// ---------- forward kinematics ----------
const eu=new Eu(),qa=new Qt(),qb=new Qt();
function limb(r,b,x,y,z){const bone=r[b];eu.set(x,y,z,"XYZ");qa.setFromEuler(eu);qa.multiply(r.C[b]);const par=LP[b.slice(0,-1)];if(par){qb.copy(r.Ci[par+b.slice(-1)]);qa.premultiply(qb)}bone.quaternion.copy(qa)}
const LP={sh:null,el:"sh",hand:"el",hip:null,kn:"hip",an:"kn"};
function rotE(bone,x,y,z,ord){eu.set(x,y,z,ord||"XYZ");bone.quaternion.setFromEuler(eu)}
function fk(r,o,st){
 const s=st.s,g=k=>o[X[k]];
 r.body.position.set(st.bodyRest.x+g("bs")/s,st.bodyRest.y+g("bh")/s,st.bodyRest.z+g("bf")/s);
 rotE(r.body,g("bx"),g("by"),g("bz"),"YXZ");rotE(r.spine,g("sx"),g("sy"),g("sz"),"YXZ");rotE(r.chest,g("cx"),g("cy"),g("cz"),"YXZ");
 rotE(r.neck,g("nx"),g("ny"),0,"YXZ");rotE(r.head,g("hx"),g("hy"),g("hz"),"YXZ");
 for(const sd of"LR"){const sg=sd==="L"?1:-1,c=k=>o[X[k+sd]];
  rotE(r["clav"+sd],0,-c("cp")*sg,c("cv")*sg);
  limb(r,"sh"+sd,-c("shf"),c("sht")*sg,c("sha")*sg);
  limb(r,"el"+sd,-c("el"),c("fr")*sg,0);
  limb(r,"hand"+sd,c("wr"),0,0);
  const gr=c("gr");rotE(r["fing"+sd],gr,0,0);rotE(r["fingB"+sd],gr*1.2,0,0);rotE(r["thumb"+sd],.15+gr*.25,0,0);
  limb(r,"hip"+sd,-c("hpf"),c("hpt")*sg,c("hpa")*sg);
  limb(r,"kn"+sd,c("kn"),0,0);
  limb(r,"an"+sd,c("an"),0,c("ar")*sg);
  rotE(r["toe"+sd],-c("to"),0,0)}}

// ---------- inverse kinematics ----------
const vA=new V3(),vB=new V3(),vC=new V3(),vT=new V3(),v1=new V3(),v2=new V3(),v3=new V3(),v4=new V3(),qd=new Qt(),qP=new Qt(),qT=new Qt();
const wp=(b,o)=>o.setFromMatrixPosition(b.matrixWorld);
function rotWorld(bone,q){bone.parent.getWorldQuaternion(qP);qT.copy(qP).invert().multiply(q).multiply(qP);bone.quaternion.premultiply(qT);bone.updateMatrixWorld(true)}
// two-bone IK: hinge the middle joint to the right length, swing the chain onto the target, then twist it toward the pole
function ik2(r,up,mid,end,T,pole,l1,l2,hinge,w){
 if(w<=.001)return;
 wp(end,vC);vT.copy(vC).lerp(T,cl(w,0,1));wp(up,vA);
 const d=cl(vA.distanceTo(vT),Math.abs(l1-l2)+.02,(l1+l2)*.999),ck=(l1*l1+l2*l2-d*d)/(2*l1*l2);
 hinge(PI-Math.acos(cl(ck,-1,1)));up.updateMatrixWorld(true);
 wp(end,vC);v1.subVectors(vC,vA).normalize();v2.subVectors(vT,vA).normalize();qd.setFromUnitVectors(v1,v2);rotWorld(up,qd);
 wp(mid,vB);v3.subVectors(vB,vA);v3.addScaledVector(v2,-v3.dot(v2));v4.subVectors(pole,vA);v4.addScaledVector(v2,-v4.dot(v2));
 const bend=v3.length();// a nearly straight limb has no reliable bend direction: twist it less
 if(bend>1e-4&&v4.lengthSq()>1e-6){v3.normalize();v4.normalize();let a=Math.acos(cl(v3.dot(v4),-1,1));v1.crossVectors(v3,v4);if(v1.dot(v2)<0)a=-a;a*=cl(bend/(.12*l1),0,1);qd.setFromAxisAngle(v2,a);rotWorld(up,qd)}}
function legIK(r,st,sd,T,pole,w){const g=r.A.o;ik2(r,r["hip"+sd],r["kn"+sd],r["an"+sd],T,pole,st.thigh,st.shin,f=>limb(r,"kn"+sd,f,0,0),w)}
function armIK(r,st,sd,T,pole,w){const o=st.o,sg=sd==="L"?1:-1,L=st.upper+st.fore;wp(r["sh"+sd],vA);const d=vA.distanceTo(T);if(d>L*1.2)w*=cl(1-(d-L*1.2)/(L*.5),0,1);ik2(r,r["sh"+sd],r["el"+sd],r["hand"+sd],T,pole,st.upper,st.fore,f=>limb(r,"el"+sd,-f,o[X["fr"+sd]]*sg,0),w)}
// set a bone's world orientation (rest frames are world aligned, so this is just yaw, pitch, roll)
function setWorldRot(bone,yaw,pitch,roll,w){eu.set(pitch,yaw,roll,"YXZ");qa.setFromEuler(eu);bone.parent.getWorldQuaternion(qP);qb.copy(qP).invert().multiply(qa);if(w>=1)bone.quaternion.copy(qb);else bone.quaternion.slerp(qb,w);bone.updateMatrixWorld(true)}

// ---------- local frame helpers (root space, yards: x = the player's left, z = forward) ----------
const tv=new V3();
function toWorld(st,x,y,z,out){const c=Math.cos(st.yawW),s=Math.sin(st.yawW);return out.set(st.root.x+x*c+z*s,st.root.y+y,st.root.z-x*s+z*c)}
function fwdOf(y,out){return out.set(Math.sin(y),0,Math.cos(y))}
// a hand path through keyframed points in root space (Catmull-Rom), returned in world space
const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t2+(3*b-a-3*c+d)*t3)};
function path(st,K,t,out){let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const k0=K[Math.max(0,i-1)][1],k1=K[i][1],k2=K[i+1][1],k3=K[Math.min(K.length-1,i+2)][1],u=cl((t-K[i][0])/(K[i+1][0]-K[i][0]),0,1);
 return toWorld(st,cr(k0[0],k1[0],k2[0],k3[0],u),cr(k0[1],k1[1],k2[1],k3[1],u),cr(k0[2],k1[2],k2[2],k3[2],u),out)}
function handPath(st,h,K,t,pole,w){path(st,K,t,h.T);toWorld(st,pole[0],pole[1],pole[2],h.pole);h.w=w}
// right-handed throw: ball hand from the hold to behind the ear, over the top, then across the body
const THROW_R=[[0,[-.14,1.3,.22]],[.06,[-.32,1.72,-.1]],[.12,[-.2,1.9,.25]],[.17,[-.05,1.75,.5]],[.3,[.18,1.05,.42]],[.55,[.12,1.15,.3]]];
const THROW_L=[[0,[.1,1.32,.24]],[.06,[.28,1.5,.45]],[.14,[.38,1.25,.2]],[.3,[.32,1.05,-.05]],[.55,[.22,1.1,.1]]];
const PITCH=[[0,[-.2,1.0,.15]],[.1,[-.35,.85,-.05]],[.22,[-.05,1.0,.5]],[.45,[.05,1.15,.45]]];

// ---------- the stance for each position ----------
function stance(o,r,p,v,st){
 const id=p.id||"",role=r.role,off=p.side===v.poss,H=st.hands;
 const down=(sd,x,z,y=.1)=>{const h=H[sd==="L"?0:1];toWorld(st,x,y,z,h.T);toWorld(st,sd==="L"?.5:-.5,.5,.1,h.pole);h.w=1};
 if(id==="C"){P(o,{bx:1.28,bh:-.5,cx:-.05,nx:-.4,hx:-.55,fx:.27,fzL:.02,fzR:-.06,fy:.22,shfL:.9,shaL:.3,elL:1.4,grL:.6,shfR:1.5,elR:.1,grR:.6,hpf:1.7,kn:1.9});
  {const h=H[1];h.T.set(wx(p.y)-.03,.3,wz(p.x)-.55);toWorld(st,-.5,.5,.1,h.pole);h.w=1}}
 else if(role==="OL"||(id==="TE"&&off)){const hi=id==="TE"?.05:0;P(o,{bx:1.32,bh:-.4+hi,sx:.1,cx:-.05,nx:-.45,hx:-.55,fx:.29,fzL:-.02,fzR:-.3,fyL:.18,fyR:.28,shfL:.85,shaL:.3,elL:1.35,grL:.7,shfR:1.5,elR:.1,grR:.8,hpf:1.7,kn:1.9});down("R",-.2,.6)}
 else if(role==="DL"){P(o,{bx:1.32,bh:-.5,cx:-.05,nx:-.45,hx:-.6,fx:.28,fzL:-.08,fzR:-.2,fy:.2,shf:1.5,el:.1,gr:.8,hpf:1.7,kn:1.8});down("L",.21,.62);down("R",-.21,.62)}
 else if(role==="DE"){P(o,{bx:1.3,bh:-.38,sx:.08,cx:-.05,nx:-.4,hx:-.55,fx:.25,fzL:0,fzR:-.38,fyL:.15,fyR:.3,shfL:.6,shaL:.4,elL:1.5,grL:.5,shfR:1.5,elR:.1,grR:.8,hpf:1.6,kn:1.9});if(p.y>CY){mirror(o);down("L",.18,.58)}else down("R",-.18,.58)}
 else if(role==="QB")P(o,{bx:.28,bh:-.12,cx:.02,hx:-.25,fx:.2,fzL:.07,fzR:-.08,fy:.2,shf:.8,sha:.15,sht:-.25,el:1.7,gr:.05,hpf:.4,kn:.6});
 else if(role==="RB"){P(o,{bx:.62,bh:-.2,hx:-.55,fx:.22,fzL:.02,fzR:-.05,fy:.18,shf:.45,sha:.12,el:.4,gr:.4,hpf:.8,kn:1.0});for(const sd of"LR"){const h=H[sd==="L"?0:1];toWorld(st,sd==="L"?.15:-.15,.66,.24,h.T);toWorld(st,sd==="L"?.6:-.6,.9,-.1,h.pole);h.w=.85}}
 else if(role==="WR"||id==="TE")P(o,{bx:.55,bh:-.17,hx:-.5,fx:.14,fzL:.24,fzR:-.26,fyL:.05,fyR:.2,shfL:-.3,elL:1.1,shfR:.65,elR:1.25,sha:.1,gr:.6,hpfL:.9,knL:.9,hpfR:.4,knR:.7});
 else if(role==="CB")P(o,{bx:.55,bh:-.26,hx:-.5,fx:.22,fzL:.12,fzR:-.16,fy:.15,shf:.75,sha:.2,el:1.35,gr:.55,hpf:.8,kn:1.0});
 else if(role==="LB")P(o,{bx:.5,bh:-.24,hx:-.48,fx:.26,fy:.18,shf:.55,sha:.22,el:1.45,gr:.5,hpf:.75,kn:.95});
 else P(o,{bx:.3,bh:-.12,hx:-.28,fx:.2,fzL:.06,fzR:-.1,fy:.15,shf:.3,sha:.15,el:.8,gr:.4,hpf:.4,kn:.5});
 st.cur.tol=.3;}

// ---------- locomotion: upper body follows the gait phase; legs come from the footstep planner ----------
function loco(o,r,p,v,st,c){
 const sp=st.spd,a=cl(sp/9,0,1),ph=st.G.ph*TAU,sprint=c.sprint,back=c.back,shuffle=c.shuffle;
 const A0=lerp(.25,sprint?1.05:.85,a),cs=Math.cos(ph);
 if(back){P(o,{bx:.42,bh:-.22,sx:.05,hx:-.45,shf:.5,sha:.22,el:1.45,gr:.5,fx:.17});A(o,{shfL:-.25*cs,shfR:.25*cs});}
 else if(shuffle){P(o,{bx:.42,bh:-.25,hx:-.45,shf:.55,sha:.25,el:1.4,gr:.5,fx:.22,bs:.04*c.sideSign});A(o,{bz:-.05*c.sideSign})}
 else{
  P(o,{bx:.06+a*(sprint?.36:.22)+cl(st.acc*.035,-.2,.35),bh:-.03-.05*a,sy:.12*a*cs,cy:.08*a*cs,el:lerp(.5,1.5,cl(sp/5,0,1))+(sprint?.15:0),sha:.13,gr:lerp(.35,.6,a),fx:lerp(.13,.09,a),fy:.08});
  A(o,{shfL:.12-A0*cs,shfR:.12+A0*cs,elL:.25*Math.max(0,-cs),elR:.25*Math.max(0,cs)});
  // lean into the turn and away from a sharp cut
  o[X.bz]+=cl(-st.turn*sp*.012,-.32,.32);
 }
 if(c.style==="pull")A(o,{bh:-.08,bx:.12});
 o[X.hx]=-(o[X.bx]+o[X.sx]+o[X.cx])*.75;// eyes level
 // pelvis bob: lowest at mid-stance of each foot
 const duty=st.G.duty||.5;o[X.bh]-=(.02+.025*a)*(1+Math.cos(2*TAU*(st.G.ph-duty/2)))/2;
 // leg hints for when the planner is off
 const lh=lerp(.25,.9,a);P(o,{hpfL:.25+lh*Math.sin(ph),hpfR:.25-lh*Math.sin(ph),knL:.3+lh*1.3*Math.max(0,Math.cos(ph+.4)),knR:.3+lh*1.3*Math.max(0,-Math.cos(ph+.4))});
 st.cur.gait="loco";}

// ---------- the athletic ready position and idle ----------
function ready(o,st,t,k){P(o,{bx:.42,bh:-.2,hx:-.35,fx:.25,fy:.16,shf:.55,sha:.22,el:1.4,gr:.5,hpf:.7,kn:.9,bs:.025*Math.sin(t*1.3+k)});o[X.cx]+=.02*Math.sin(t*1.9+k);st.cur.tol=.18}
function idle(o,st,t,k){
 const br=Math.sin(t*1.6+k);P(o,{bx:.04,bh:-.02,cx:.02*br,hx:.05+.05*Math.sin(t*.37+k),hy:.25*Math.sin(t*.21+k*3),fx:.15+.02*hsh(k,1),fy:.14,sha:.14+.02*br,el:.3,gr:.3,shf:.03,bs:.02*Math.sin(t*.4+k)});
 st.cur.tol=.22}

// ---------- engagements: pairs of players whose hands, leverage and footwork match ----------
// partner geometry comes from the partner's bones, so hands land on the opponent's chest plate.
const MOVE_SIDE={bull:0,speed:1,rip:1,swim:-1,spin:-1,club:1};
function engage(o,r,p,v,st,c,ctx){
 const e=c.eng,pr=e.pr,po=pr&&pr.A,role=e.role,pass=e.kind!=="run",H=st.hands;
 const dist=pr?hyp(pr.root.position.x-st.root.x,pr.root.position.z-st.root.z):1.05;
 // keep the two chests about 0.78 yd apart: each torso leans in by half of the spare distance
 const spare=cl((dist-.78)/2,-.05,.32),lean=Math.asin(cl((spare+.05)/.58,-.2,.95));
 const lev=e.lev||0,push=e.push||0,mc=st.mc,move=e.move||"bull",win=role==="d"?push>.6:push<.3;
 if(role==="b"){
  if(pass)P(o,{bx:lean*.9,bf:-.06,bh:-.22-(push>.6?.06:0),cx:-.06,hx:-.3,fx:.3,fzL:.02,fzR:-.18-(push>.6?.1:0),fy:.2,shf:1.25,sha:.12,el:.5,gr:.7});
  else P(o,{bx:lean+.1,bf:-.03,bh:-.28,cx:-.04,hx:-.45,fx:.27,fzL:.05,fzR:-.15,fy:.18,shf:1.3,sha:.1,el:.45,gr:.75});
 }else if(role==="h")P(o,{bx:lean+.05,bh:-.27,hx:-.4,fx:.28,fy:.2,shf:1.2,el:.6,gr:.7});
 else{
  P(o,{bx:lean+.08,bf:-.05,bh:-.27-lev*.06-(move==="bull"?.05:0),cx:-.02,hx:-.4,fx:.29,fzL:.08,fzR:-.2,fy:.2,shf:1.3,sha:.1,el:.45,gr:.7});
  if(!pass&&push<0)A(o,{bh:-.05,bx:.08});// a defender winning the run block plays lower
 }
 st.cur.tol=.12;st.cur.chop=st.spd>.25?4.2:1.4;
 if(!pr)return;
 // which side of the blocker the rusher is working, in the blocker's own frame (+ = the blocker's left)
 const B=role==="d"?pr:r,blk=B===r?st:po;
 let work=0;if(role!=="h"){const ms=MOVE_SIDE[move]||0;const outS=(e.d.y<CY?-1:1);const fac=Math.cos(blk.yawW)<0?1:-1;work=ms*outS*fac*-1||Math.sign(e.ang||0)}
 const ch=pr.chest,pd=po.pads,tgt=(x,y,z,out)=>{tv.set(x,y,z);return out.copy(tv.applyMatrix4(ch.matrixWorld))};
 const front=pd.front+.02,yN=.12;
 const L=H[0],R=H[1];
 const pole=(h,sd)=>{toWorld(st,sd==="L"?.55:-.55,.35,-.25,h.pole)};
 if(role==="b"||role==="d"&&move==="bull"||role==="d"&&!pass){
  tgt(.11,yN,front,L.T);tgt(-.11,yN,front,R.T);L.w=R.w=1;pole(L,"L");pole(R,"R");
  if(role==="b"&&work&&e.st!=="engaging"){// the rusher's work knocks the blocker's hand on that side
   const h=work>0?L:R;h.w=.55}}
 else if(role==="h"){const sdn=c.hSide||1;tgt(.18*sdn,yN,front*.6,L.T);tgt(.2*sdn,-.25,front*.4,R.T);L.w=R.w=.9;pole(L,"L");pole(R,"R")}
 else{// rush moves: the hand on the work side does the move, the other hand controls the chest
  const outH=work<0?L:R,inH=outH===L?R:L,ws=Math.sign(work)||1;
  tgt(-.08*ws,yN,front,inH.T);inH.w=1;pole(inH,inH===L?"L":"R");
  const cyc=(m,d)=>(m%d)/d;
  if(move==="speed"){const u=cyc(mc,.55);if(u<.35)wp(ws>0?pr.handL:pr.handR,outH.T);else tgt(.2*ws,yN+.08,front,outH.T);A(o,{bz:.18*ws*(inH===L?1:-1),sy:.25*(outH===R?-1:1),bh:-.05});}
  else if(move==="rip"){const u=sm(cyc(mc,.8)/.45);v1.set(.24*ws,-.3,front*.6);v2.set(.24*ws,.42,front*.1);tv.copy(v1).lerp(v2,u).applyMatrix4(ch.matrixWorld);outH.T.copy(tv);A(o,{sy:.3*(outH===R?-1:1),bh:-.06})}
  else if(move==="swim"){const u=cyc(mc,.9);const k=sm(u/.5);v1.set(.2*ws,.3,front+.05);v2.set(.14*ws,.72,.0);v3.set(.12*ws,.38,pd.back-.05);
   if(k<.5)tv.copy(v1).lerp(v2,k*2);else tv.copy(v2).lerp(v3,k*2-1);tv.applyMatrix4(ch.matrixWorld);outH.T.copy(tv);A(o,{sy:.35*(outH===R?-1:1),bx:-.08})}
  else if(move==="club"){const u=sm(cyc(mc,.7)/.25);v1.set(.6*ws,.35,front+.35);v2.set(.24*ws,.3,front*.5);tv.copy(v1).lerp(v2,u).applyMatrix4(ch.matrixWorld);outH.T.copy(tv);A(o,{sy:.2*(outH===R?-1:1)})}
  else{tgt(.13*ws,yN+.1,front,outH.T);A(o,{sy:.15*(outH===R?-1:1)})}
  outH.w=1;pole(outH,outH===L?"L":"R");
 }
}

// ---------- lying on the turf and getting up ----------
const PRONE={bx:1.5,bh:-.95,hx:-.55,hy:.5,shf:2.5,sha:.45,el:.7,gr:.3,hpf:-.05,kn:.25,an:.9,hpa:.08};
const SUPINE={bx:-1.45,bh:-.95,hx:.35,shf:.25,sha:.75,el:.5,gr:.3,hpf:.35,kn:.65,an:.4,hpa:.1};
const UP_P=[[0,PRONE],[.32,{bx:1.05,bh:-.74,hx:-.65,shf:1.05,sha:.18,el:.15,gr:.2,hpf:1.65,kn:2.25,an:.7}],[.62,{bx:.5,bh:-.5,hx:-.2,shf:.35,el:.6,hpfL:1.5,knL:1.6,anL:0,hpfR:.05,knR:1.5,anR:.6}],[1,{bx:.1,bh:-.05,hpf:.1,kn:.15,shf:.05,el:.3}]];
const UP_S=[[0,SUPINE],[.3,{bx:-.15,bh:-.86,hx:.2,hpf:1.45,kn:1.9,shf:-.45,sha:.3,el:.15}],[.55,{bx:.55,by:.4,bh:-.62,hpfL:1.4,knL:2,hpfR:.25,knR:1.7,anR:.9,shf:.6,el:.4}],[.75,{bx:.5,bh:-.5,hx:-.2,shf:.35,el:.6,hpfL:1.5,knL:1.6,hpfR:.05,knR:1.5,anR:.6}],[1,{bx:.1,bh:-.05,hpf:.1,kn:.15,shf:.05,el:.3}]];
function keys(o,K,u){let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const [t0,a]=K[i],[t1,b]=K[i+1],k=sm((u-t0)/(t1-t0));
 const ta=buf();ta.set(DEF);P(ta,a);const tb=buf();tb.set(DEF);P(tb,b);for(let j=0;j<NC;j++)o[j]=lerp(ta[j],tb[j],k);rel(ta);rel(tb)}
function lying(o,r,p,v,st,c){
 const d=st.down,lieEnd=d.lie,K=d.dir>0?UP_P:UP_S;
 if(d.t<0){// lead-in: the tackler wraps the ball carrier, the carrier is driven back
  if(d.wrap&&d.wrap.A){const cr=d.wrap,H=st.hands;P(o,{bx:.85,bh:-.32,hx:-.5,shf:1.6,sha:.3,el:.9,gr:.9,fx:.25,fzL:.15,fzR:-.25});
   wp(cr.body,v3);for(const [k,x] of[[0,.24],[1,-.24]]){const h=H[k];toWorld(st,x,0,.12,tv);h.T.set(v3.x+tv.x-st.root.x,v3.y+.05,v3.z+tv.z-st.root.z);toWorld(st,k?-.6:.6,.6,-.2,h.pole);h.w=1}}
  else P(o,d.dir>0?{bx:.5,bh:-.15,shf:1.2,sha:.5,el:.6}:{bx:-.35,bh:-.1,shf:.8,sha:.8,el:.5,hx:.3});
  st.cur.ik=1;return}
 if(d.t<lieEnd){P(o,d.dir>0?PRONE:SUPINE);o[X.hy]*=d.face||1;o[X.shf+0]+=0;
  // a little life: chest breathing, one arm pushing
  o[X.cx]+=.03*Math.sin(st.t*3);st.cur.snap=true;st.cur.ik=0;return}
 const u=cl((d.t-lieEnd)/d.up,0,1);keys(o,K,u);st.cur.snap=u<.75;st.cur.ik=sm((u-.6)/.4);
 if(d.dir>0&&u>.15&&u<.55){const H=st.hands;for(const sd of"LR"){const h=H[sd==="L"?0:1];toWorld(st,sd==="L"?.22:-.22,.08,.55,h.T);toWorld(st,sd==="L"?.6:-.6,.4,0,h.pole);h.w=sm((u-.15)/.12)*sm((.55-u)/.12)}}
}

// ---------- celebrations, cheering, dejection ----------
function celebrate(o,r,p,v,st,os){
 const t=os.t,vv=os.v,H=st.hands;let lift=0;
 if(vv===0){// spike: ball up, slam it down, then a double fist pump
  if(t<.45)P(o,{shfR:2.9,shaR:.2,elR:.3,cx:-.1,hx:-.3,bh:-.05});
  else if(t<.75){const k=sm((t-.45)/.2);P(o,{shfR:lerp(2.9,.2,k),elR:.2,bx:lerp(0,.55,k),bh:-.15*k,hx:-.2,grR:.1})}
  else{const k=Math.sin((t-.75)*9);P(o,{bx:.1,cx:-.15,hx:-.4,shf:.4+.25*k,sha:1.2,el:2.2,gr:1,bh:-.1})}}
 else if(vv===1){// jump and punch the air
  const ph=(t*1.9)%1;lift=t<2.6?.42*Math.max(0,Math.sin(ph*PI*1.6))*(1-ph*.2):0;P(o,{shfR:2.95,shaR:.1,elR:.25+.35*Math.sin(t*11),grR:1,shfL:1.1,elL:1.7,grL:1,hx:-.45,bh:lift>0?-.05:-.18*Math.max(0,Math.sin(ph*PI*2))})}
 else if(vv===2){// double biceps flex, turning to the crowd
  P(o,{sha:1.45,shf:.25,sht:.9,el:2.15,gr:1,cx:-.12,hx:-.3,bh:-.12,fx:.25,fy:.25,by:.3*Math.sin(t*1.5)})}
 else if(vv===3){// high-knee strut in place, arms pumping
  const k=Math.sin(t*8);lift=.0;P(o,{shfL:.6+.7*k,shfR:.6-.7*k,el:1.5,gr:1,bx:-.05,hx:-.2});st.cur.ik=.0;
  P(o,{hpfL:.25+1.25*Math.max(0,k),knL:.35+1.6*Math.max(0,k),hpfR:.25+1.25*Math.max(0,-k),knR:.35+1.6*Math.max(0,-k),anL:.5,anR:.5,bh:-.04});st.cur.snap=true}
 else{// airplane: arms out, banking side to side
  P(o,{sha:1.5,shf:.1,el:.15,gr:.1,bz:.25*Math.sin(t*2.6),bx:.2,hx:-.2,bh:-.1,by:.4*Math.sin(t*1.3)})}
 o[X.lift]=lift;}
function cheer(o,st,os){const tt=os.t-(os.delay||0);if(tt<=0)return idle(o,st,st.t,0);const ph=(tt*1.7)%1;o[X.lift]=.3*Math.max(0,Math.sin(ph*PI*1.5));P(o,{shf:2.75,sha:.45,el:.35,gr:1,hx:-.4,bh:o[X.lift]>0?-.03:-.15*Math.sin(ph*PI*2)})}
function dejected(o,r,st,os){const H=st.hands;P(o,{bx:.2,hx:.45,nx:.25,shf:1.3,sha:1.1,el:2.3,gr:.2,fx:.17});
 if((r.slot+(os.v||0))%2){// hands on the helmet
  for(const sd of"LR"){const h=H[sd==="L"?0:1];h.T.set(sd==="L"?.15:-.15,.05,0).applyMatrix4(r.head.matrixWorld);toWorld(st,sd==="L"?.6:-.6,1.6,-.1,h.pole);h.w=.9}}
 else{P(o,{shf:-.15,sha:.55,el:1.6,bx:.05,hx:.35});for(const sd of"LR"){const h=H[sd==="L"?0:1];toWorld(st,sd==="L"?.2:-.2,1.05,-.02,h.T);toWorld(st,sd==="L"?.6:-.6,1.1,-.3,h.pole);h.w=.85}}}

// ---------- one-shot layers ----------
// each returns the body mask it uses; poses are written into o, hand targets into st.hands
function oneShot(o,r,p,v,st,os,ctx){
 const t=os.t,u=t/os.dur,H=st.hands,L=H[0],R=H[1];
 switch(os.type){
  case"hike":{// the center snaps the ball back between his legs
   const k=sm(u/.6);toWorld(st,-.05,lerp(.25,.55,k),lerp(.55,-.15,k),R.T);toWorld(st,-.5,.6,.1,R.pole);R.w=1-sm((u-.7)/.3);P(o,{shfR:lerp(1.5,.2,k),elR:.2});return MK.armR}
  case"getsnap":P(o,{shf:1.0,sha:.2,el:1.3,gr:.2,cx:-.05});return MK.arms;
  case"throw":{// right-handed: cock, release over the top, follow through across the body (hand paths with arm IK)
   const f=sm((t-.06)/.25),c=sm(t/.06);handPath(st,R,THROW_R,t,[-.8,1.6,-.5],1-sm((t-.42)/.13));handPath(st,L,THROW_L,t,[.7,1.0,-.2],1-sm((t-.42)/.13));
   P(o,{sy:lerp(-.3*c,.35,f),cy:lerp(-.3*c,.3,f),bx:lerp(.1,.32,f),cx:.06*f,bh:-.05,bz:lerp(.08*c,-.06,f),grR:lerp(.6,.15,f),wrR:lerp(-.2,.7,f),hy:-.2*f});
   o[X.fzL]=.3;o[X.fzR]=-.2;st.cur.tol=.1;return MK.upperFeet}
  case"pitch":{// two-hand underhand toss to the side the back is running
   const sd=os.dir||-1,K=PITCH.map(([tt,p])=>[tt,[p[0]*-sd,p[1],p[2]]]);handPath(st,sd<0?R:L,K,t,[.7*sd,.6,-.3],1-sm((t-.35)/.1));
   const K2=K.map(([tt,p])=>[tt,[p[0]+.14*sd,p[1]+.02,p[2]]]);handPath(st,sd<0?L:R,K2,t,[-.7*sd,.6,-.3],1-sm((t-.35)/.1));
   const k=sm(u/.5);P(o,{sy:lerp(.3,-.25,k)*-sd,cy:lerp(.2,-.2,k)*-sd,bx:.3,bh:-.12});return MK.upper}
  case"handoff":{// the quarterback puts the ball into the back's belly
   const tr=os.to&&ctx.rigOf(os.to);if(tr&&tr.A){tv.set(0,.18,tr.A.pads.front+.06).applyMatrix4(tr.body.matrixWorld);R.T.copy(tv);toWorld(st,-.6,.5,-.2,R.pole);R.w=sm(u/.2)*(1-sm((u-.7)/.3));L.T.copy(tv);toWorld(st,.12,.05,0,v1);L.T.x+=v1.x-st.root.x;L.T.z+=v1.z-st.root.z;toWorld(st,.6,.5,-.2,L.pole);L.w=R.w*.7}
   P(o,{shfR:.9,elR:.5,shfL:.7,elL:1.4,sy:-.2,bx:.2,bh:-.08});return MK.upper}
  case"take":P(o,{shfL:1.45,shaL:.55,elL:1.85,grL:.7,shfR:.55,shaR:.1,elR:1.6,grR:.8,cx:.05});return MK.arms;
  case"catch":case"int":{if(t<.3){if(st.ballW){for(const [h,x] of[[L,.07],[R,-.07]]){h.T.copy(st.ballW);toWorld(st,x,0,0,tv);h.T.x+=tv.x-st.root.x;h.T.z+=tv.z-st.root.z;toWorld(st,x*8,.7,-.2,h.pole);h.w=1-sm((t-.15)/.15)}}
    P(o,{shf:1.5,sha:.1,el:.5,gr:.3})}else P(o,{shfR:.35,shaR:.14,elR:2.15,grR:.9,shfL:.6,elL:1.9,grL:.8});
   if(os.type==="int"&&t>.6&&t<1.8)P(o,{shfR:2.95,elR:.15,shaR:.2});return MK.arms}
  case"swat":{const k=Math.sin(PI*cl(u,0,1));P(o,{shfR:2.85,shaR:.3,elR:.1,grR:.1,shfL:1.2,elL:.8,cx:-.1,hx:-.5});o[X.lift]=.28*k;return MK.upper}
  case"drop":P(o,{shf:2.6,sha:1.05,el:2.35,hx:.35,cx:.1,gr:.2});return MK.upper;
  case"shove":P(o,{shf:1.45,sha:.15,el:.1,gr:.2,bx:.45,bh:-.12});return MK.upper;
  case"stiff":{const tr=os.d&&ctx.rigOf(os.d);if(tr&&tr.A){tv.set(0,.12,.08).applyMatrix4(tr.head.matrixWorld);L.T.copy(tv);toWorld(st,.6,.6,-.3,L.pole);L.w=Math.sin(PI*cl(u,0,1))}
   P(o,{shfL:1.6,shaL:.25,elL:.15,grL:.1,bz:.12,sy:.2});return MK.upper}
  case"stumble":{// missed tackle: lunge and grab at air, then catch the balance
   const k=Math.sin(PI*cl(u,0,1));P(o,{bx:.6*k+.1,bh:-.25*k,shf:1.7,sha:.35,el:.4,gr:.9,hx:-.6*k,bz:.15*Math.sin(t*8)});return MK.full}
  case"shed":{const m=os.move||"bull";
   if(m==="swim")P(o,{shfR:2.6,shaR:.5,elR:.5,shfL:.9,elL:1.2,bx:.55,bh:-.12,sy:-.3});
   else if(m==="rip")P(o,{shfL:2.3,shaL:.35,elL:1.2,shfR:.8,elR:1.4,bx:.6,bh:-.15,sy:.3});
   else if(m==="spin")P(o,{sha:1.0,el:.8,bx:.4,bh:-.15});
   else P(o,{shf:1.5,el:.1,gr:.2,bx:.55,bh:-.15});
   return MK.upper}
  case"beaten":P(o,{shf:1.2,sha:.6,el:.35,gr:.8,bx:.3,sy:(os.dir||1)*.45,hy:(os.dir||1)*.7});return MK.upper;
  case"hit":{const k=sm(u/.18),e=sm((u-.45)/.55);P(o,{bx:lerp(.75*k,.15,e),bh:lerp(-.28*k,-.05,e),sy:.35*k*(1-e),shfL:lerp(1.5,.3,e),shaL:.45,elL:.7,shfR:.6,elR:1.6,gr:.9,hx:-.5*(1-e)});return MK.upper}
  case"power":{// arcade special: gather, then burst open with a roar
   const k=sm(u/.3),e=sm((u-.3)/.2);P(o,{sha:lerp(.3,1.4,e),shf:lerp(1.1,.4,e),el:lerp(2.2,.5,e),gr:lerp(1,.1,e),cx:-.25*e,hx:-.5*e,bh:-.22*k*(1-e*.6),bx:.3*k*(1-e)});return MK.full}
 }
 return null}
const FULL_OS=new Set(["celebrate","cheer","dejected"]);

// ---------- deciding the state from the simulation ----------
function engOf(p,v,ctx){
 const E=p.eng;if(E&&E.b&&E.d){const role=E.b===p?"b":E.d===p?"d":"h",pp=role==="d"?E.b:E.d;
  return{E,role,partner:pp,pr:ctx.rigOf(pp),move:E.move,kind:E.kind,st:E.st,push:E.push,ang:E.ang,lev:E.lev,d:E.d,b:E.b}}
 // replays carry no engagement objects: pair a blocker with the nearest opponent he is touching
 if(v.replay&&p.blk>0&&v.phase==="live"){let best=null,bd=1.35;for(const q of v.P)if(q.side!==p.side&&q.blk>0){const d=hyp(q.x-p.x,q.y-p.y);if(d<bd){bd=d;best=q}}
  if(best){const off=p.side===v.poss,b=off?p:best,d=off?best:p;return{role:off?"b":"d",partner:best,pr:ctx.rigOf(best),move:"bull",kind:v.passMode?"pass":"run",st:"sustaining",push:.4,ang:0,lev:.3,d,b}}}
 return null}
function decide(r,p,v,st,ctx){
 const c=st.cur;c.gait="step";c.ik=1;c.tol=.2;c.chop=0;c.snap=false;c.sprint=false;c.back=false;c.shuffle=false;c.style="";c.eng=null;c.sideSign=0;
 const os=r.os,live=v.phase==="live",off=p.side===v.poss,hasBall=v.carrier===p;
 if(p.fly)return"fly";
 if(p.dive>0)return"dive";
 if(st.down)return"down";
 if(os&&FULL_OS.has(os.type))return os.type;
 if(v.phase==="pre")return"stance";
 if(live){const e=engOf(p,v,ctx);if(e&&e.pr&&e.pr.A){c.eng=e;if(e.role==="h")c.hSide=Math.sign((p.y-e.d.y)*(off?1:-1))||1;return"engage"}}
 if(p.spin>0)return"spin";
 const sp=st.spd;
 if(sp>(st.B.length&&st.B[st.B.length-1].n==="loco"?.55:.9)){
  const fwd=st.vFwd,side=st.vSide;
  c.back=fwd<-.8&&-fwd>Math.abs(side)*.8;c.shuffle=!c.back&&Math.abs(side)>Math.abs(fwd)*1.2&&sp<4.5;c.sideSign=Math.sign(side);
  c.sprint=!!p.turbo&&sp>6;c.style=p.asg&&p.asg.type==="pull"?"pull":"";return"loco"}
 if(live&&!off&&!hasBall||live&&off&&r.role==="OL")return"ready";
 return"idle"}

// ---------- the update ----------
const tmpQ=new Qt(),HIP=new V3(),pl=new V3(),RP=new V3(),HB=[hand(),hand()];
function update(r,p,v,dt,now,rootPos,ctx){
 const st=r.A||init(r);dt=Math.min(dt,.05);st.t+=dt;
 st.ballW=ctx.ballW;
 // double teams: the simulation can stack the second blocker almost on the first; keep their bodies apart (drawing only)
 {const E=p.eng;let ox=0,oz=0;
  const away=(q,share,min)=>{const dx=wx(p.y)-wx(q.y),dz=wz(p.x)-wz(q.x),d=hyp(dx,dz);if(d<min&&d>.01){const k=(min-d)*share/d;ox+=dx*k;oz+=dz*k}};
  if(E&&E.h&&E.b&&E.d){
   if(E.h===p){// second blocker: shoulder to shoulder with the first, angled in on the defender's hip
    const bx=wx(E.b.y),bz=wz(E.b.x),fx=wx(E.d.y)-bx,fz=wz(E.d.x)-bz,fl=hyp(fx,fz)||1,ux=fx/fl,uz=fz/fl;let sd=Math.sign((wx(p.y)-bx)*uz-(wz(p.x)-bz)*ux)||1;
    const tx=bx+(ux*.45+uz*sd*.72)*1,tz=bz+(uz*.45-ux*sd*.72)*1;ox=tx-wx(p.y);oz=tz-wz(p.x);const m=hyp(ox,oz);if(m>.5){ox*=.5/m;oz*=.5/m}}
   else if(E.b===p)away(E.h,.25,.85)}
  const ks=1-Math.exp(-dt*10);st.sep=st.sep||new V3();st.sep.x=lerp(st.sep.x,ox,ks);st.sep.z=lerp(st.sep.z,oz,ks);rootPos=RP.copy(rootPos).add(st.sep)}
 // root motion from the simulation (measured, so replays and engagements read right)
 if(!st.pos){st.pos=rootPos.clone();st.vel.set(0,0,0)}
 v1.subVectors(rootPos,st.pos).divideScalar(Math.max(dt,1e-3));v1.y=0;if(v1.length()>25)v1.set(0,0,0);
 const k=1-Math.exp(-dt*14),spPrev=st.spd;st.vel.lerp(v1,k);st.pos.copy(rootPos);st.spd=st.vel.length();
 st.acc=lerp(st.acc,(st.spd-spPrev)/Math.max(dt,1e-3),1-Math.exp(-dt*6));
 const hd=Math.atan2(st.vel.x,st.vel.z);st.turn=lerp(st.turn,st.spd>1.5?wrap(hd-st.head)/Math.max(dt,1e-3):0,1-Math.exp(-dt*8));st.head=hd;
 // frozen by a special: hold the pose
 if(v.frozenSide&&v.frozenSide[p.side]&&p.stun>0&&!p.fly){r.root.position.copy(rootPos);r.root.updateMatrixWorld(true);return}
 // facing
 faceUpdate(r,p,v,st,dt,ctx);
 st.vFwd=st.vel.x*Math.sin(st.yaw)+st.vel.z*Math.cos(st.yaw);st.vSide=st.vel.x*Math.cos(st.yaw)-st.vel.z*Math.sin(st.yaw);
 // events that start whole-body sequences
 const os=r.os;
 if(os&&os!==st.osRef){st.osRef=os;startOs(r,p,v,st,os,ctx)}
 if(os){os.t+=dt;if(os.t>=os.dur)r.os=null}
 if(p.fly){if(!st.wasFly){st.flyT=0;const va=Math.atan2(p.vy,-p.vx);st.flyDir=Math.cos(wrap(va-st.yaw))>0?1:-1}st.flyT+=dt;st.wasFly=true}else if(st.wasFly){st.wasFly=false;st.down={t:0,dir:st.flyDir||-1,lie:Math.max(.5,(p.stun||0)-.2),up:.9}}
 if(p.dive>0)st.wasDive=true;else if(st.wasDive){st.wasDive=false;if(!st.down)st.down={t:0,dir:1,lie:Math.max(.35,(p.stun||0)-.3),up:.85}}
 if(st.down){st.down.t+=dt;if(st.down.t>st.down.lie+st.down.up)st.down=null}
 // snap
 if(st.phase==="pre"&&v.phase==="live"){if(p.id==="C")r.os=st.osRef={type:"hike",t:0,dur:.35};else if(p.id==="QB")r.os=st.osRef={type:"getsnap",t:0,dur:.35}}
 st.phase=v.phase;
 // ---- base state machine with cross-fades ----
 for(const h of st.hands)h.w=0;
 st.root=rootPos;st.yawW=st.yaw+st.yawOff;
 const name=decide(r,p,v,st,ctx),B=st.B,top=B[B.length-1];
 if(!top||top.n!==name){const fade=FADE[name]||(top&&FADE_FROM[top.n])||.2;B.push({n:name,t:0,w:top?0:1,fade,o:buf()});if(B.length>3){rel(B[0].o);B.shift()}}
 const cur=B[B.length-1];cur.w=Math.min(1,cur.w+dt/cur.fade);for(const b of B)b.t+=dt;
 if(cur.w>=1)while(B.length>1){rel(B[0].o);B.shift()}
 // evaluate every active state; the newest one's bookkeeping (gait, ik weight, hands) wins
 const o=st.o,c=st.cur,H=st.hands;let ikW=0;
 for(let i=0;i<B.length;i++){const b=B[i];b.o.set(DEF);c.ik=1;c.snap=false;c.gait="step";c.tol=.2;c.chop=0;for(const h of H)h.w=0;
  evalState(b.n,b.o,r,p,v,st,ctx,b);
  const w=i===0?1:sm(b.w);
  if(i===0)o.set(b.o);else for(let j=0;j<NC;j++)o[j]+=(b.o[j]-o[j])*w;
  ikW=i===0?c.ik:lerp(ikW,c.ik,w);
  // hand targets blend like the poses
  if(!b.h)b.h=[hand(),hand()];
  for(let k=0;k<2;k++){const s=H[k],d=b.h[k];d.w=s.w;if(s.w>0){d.T.copy(s.T);d.pole.copy(s.pole)}
   if(i===0){HB[k].w=d.w;HB[k].T.copy(d.T);HB[k].pole.copy(d.pole)}
   else{const pw=HB[k].w;if(d.w>0&&pw>0){HB[k].T.lerp(d.T,w);HB[k].pole.lerp(d.pole,w)}else if(d.w>0){HB[k].T.copy(d.T);HB[k].pole.copy(d.pole)}HB[k].w=lerp(pw,d.w,w)}}}
 for(let k=0;k<2;k++){H[k].w=HB[k].w;H[k].T.copy(HB[k].T);H[k].pole.copy(HB[k].pole)}
 // continuous upper-body layers: ball carrying, the quarterback's two-hand hold, reaching for a pass
 layers(o,r,p,v,st,dt,ctx);
 // one-shot layer, with a short fade in and out
 if(r.os&&!FULL_OS.has(r.os.type)){const ob=buf();ob.set(o);const m=oneShot(ob,r,p,v,st,r.os,ctx);if(m){const w=Math.min(sm(r.os.t/.08),sm((r.os.dur-r.os.t)/.15));for(let j=0;j<NC;j++)o[j]+=(ob[j]-o[j])*w*m[j]}rel(ob)}
 // spin move: the yaw offset turns the whole body
 st.yawOff=p.spin>0?TAU*(1-p.spin/.45)*(r.slot%2?1:-1):0;
 // ---- pose the skeleton ----
 st.ikW=lerp(st.ikW,ikW,1-Math.exp(-dt*12));if(Math.abs(st.ikW-ikW)<.01)st.ikW=ikW;
 if(rootPos.y>.05)st.ikW=Math.min(st.ikW,.0);
 // jumps rise quickly and come down under gravity instead of snapping back to the turf
 {const lt=o[X.lift];st.lift=lt>st.lift?lerp(st.lift,lt,1-Math.exp(-dt*16)):Math.max(lt,st.lift-dt*(1.2+st.fall));st.fall=lt<st.lift?st.fall+dt*9:0;o[X.lift]=st.lift}
 const lift=o[X.lift];
 r.root.position.set(rootPos.x,rootPos.y+lift,rootPos.z);r.root.rotation.set(0,st.yaw+st.yawOff,0);st.yawW=st.yaw+st.yawOff;
 fk(r,o,st);r.root.updateMatrixWorld(true);
 // ---- feet: planner, pelvis height, leg IK, foot orientation ----
 if(st.ikW>.01){feet(r,st,o,dt,lift);legs(r,st,o,dt,lift)}else{for(const f of st.F)f.ok=false;st.drop=0}
 // ---- hands ----
 // hand weights and targets are smoothed so a hand never jumps when a layer takes it or lets it go
 const kh=1-Math.exp(-dt*14),kt=1-Math.exp(-dt*22);
 for(let i=0;i<2;i++){const h=H[i],s=st.hs[i];if(h.w>0){if(s.w<.05){s.T.copy(h.T);s.pole.copy(h.pole)}else{s.T.lerp(h.T,kt);s.pole.lerp(h.pole,kt)}}s.w=lerp(s.w,h.w,kh);if(s.w<.005)s.w=0;
  if(s.w>.01)armIK(r,st,i?"R":"L",s.T,s.pole,s.w)}
 if(st.qbHold>.05&&H[1].w<.01){// left hand on the ball held in the right
  r.handBall.getWorldPosition(vT);r.chest.getWorldQuaternion(tmpQ);v1.set(.07,0,0).applyQuaternion(tmpQ);vT.add(v1);toWorld(st,.6,.6,-.1,v2);armIK(r,st,"L",vT,v2,st.qbHold*.9)}
 // ---- nothing under the turf; lying bodies rest on it ----
 if(st.ikW<.99||st.cur.snap||lift>0)ground(r,st,st.cur.snap&&lift<=0);
}
const FADE={stance:.35,fly:.08,dive:.1,down:.3,engage:.14,loco:.16,spin:.06,celebrate:.25,cheer:.2,dejected:.35,ready:.25,idle:.35};
const FADE_FROM={stance:.14,down:.12,dive:.15};
function evalState(n,o,r,p,v,st,ctx,b){
 const c=st.cur;
 switch(n){
  case"stance":stance(o,r,p,v,st);break;
  case"loco":loco(o,r,p,v,st,c);break;
  case"ready":ready(o,st,st.t,r.slot);break;
  case"idle":idle(o,st,st.t,r.slot);break;
  case"engage":if(c.eng)engage(o,r,p,v,st,c,ctx);else ready(o,st,st.t,r.slot);break;
  case"spin":P(o,{bh:-.18,bx:.3,sha:.9,el:1.0,hpf:.45,kn:.8,gr:.6});c.ik=0;break;
  case"fly":{// late hit after the whistle (game.js knock): drawn as a hit that drives the carrier back and down, not a flip.
   // The sim's height and spin are only used as timing; the drawn body stays low and lands on its back.
   const tt=st.t,f=p.fly||{z:0,vr:1},ft=st.flyT||0,k=sm(ft/.45),rl=Math.sign(f.vr||1);
   const fd=st.flyDir||-1;P(o,{bx:fd>0?lerp(.45,1.25,k):lerp(-.35,-1.3,k),bz:rl*.22*Math.sin(Math.min(ft,.6)*5),lift:Math.min(.45,Math.max(0,f.z||0)*.3)*sm(ft/.12),bh:-.1*(1-k),
    sha:lerp(.6,1.5,k)+.25*Math.sin(tt*14),shf:lerp(1.2,1.6,k),el:.7,hpfL:lerp(.2,.8,k),hpfR:lerp(.5,.3,k),knL:lerp(.6,1.0,k),knR:lerp(.9,.5,k),hx:fd>0?-.4*k:.35*k,gr:.9});
   c.ik=0;c.snap=false;break}
  case"dive":P(o,{bx:1.42,bh:-.55,lift:.18*Math.min(1,p.dive/.3),shf:2.95,sha:.12,el:.12,gr:.6,hpf:-.12,kn:.3,an:.8,hx:-.95,nx:-.3});c.ik=0;c.snap=false;break;
  case"down":if(st.down)lying(o,r,p,v,st,c);else idle(o,st,st.t,r.slot);break;
  case"celebrate":if(r.os)celebrate(o,r,p,v,st,r.os);break;
  case"cheer":if(r.os)cheer(o,st,r.os);break;
  case"dejected":if(r.os)dejected(o,r,st,r.os);break;
 }}
// the ball, the hold, the reach
function layers(o,r,p,v,st,dt,ctx){
 const ow=st.ow,f=(k,on,rate=8)=>{ow[k]=lerp(ow[k]||0,on?1:0,1-Math.exp(-dt*rate));return ow[k]};
 const hasBall=v.carrier===p&&v.ball.st==="held",down=!!st.down||p.fly||p.dive>0,busy=r.os&&["throw","pitch","handoff","celebrate","int","catch","stiff","take"].includes(r.os.type);
 const qb=f("qb",hasBall&&v.passMode&&!down&&!busy,10);st.qbHold=qb;
 const carry=f("carry",hasBall&&!v.passMode&&!down&&!busy,10);
 if(carry>.01){const b=buf();b.set(o);P(b,{shfR:.42,shaR:.16,shtR:-.2,elR:2.15,grR:.95,frR:.3});for(let j=0;j<NC;j++)o[j]+=(b[j]-o[j])*carry*MK.armR[j];rel(b)}
 if(qb>.01){const b=buf();b.set(o);P(b,{shfR:.75,shaR:.35,shtR:-.1,elR:1.85,grR:.7,shfL:.8,shaL:.1,elL:1.7});for(let j=0;j<NC;j++)o[j]+=(b[j]-o[j])*qb*MK.arms[j];rel(b)}
 // a pass arriving: hands go to the ball, with a jump if a defender is there too
 const bl=v.ball;let reach=0;
 if(bl.st==="air"&&!bl.pitch&&!down&&st.ballW){const rem=bl.T-bl.t,d=hyp(p.x-bl.tx,p.y-bl.ty);if(rem<.45&&d<2.4)reach=(1-rem/.45)*(d<1.5?1:.5);
  if(reach>0&&!st.contest){let n=0;for(const q of v.P)if(q!==p&&hyp(q.x-bl.tx,q.y-bl.ty)<1.6)n++;st.contest=n>0?1:0}}
 else st.contest=0;
 const rw=f("reach",reach>0,14);
 if(rw>.01&&st.ballW){const H=st.hands;for(const [i,x] of[[0,.075],[1,-.075]]){const h=H[i];if(h.w>.5)continue;toWorld(st,x,0,0,tv);h.T.set(st.ballW.x+tv.x-st.root.x,st.ballW.y,st.ballW.z+tv.z-st.root.z);toWorld(st,x*7,.8,-.25,h.pole);h.w=Math.max(h.w,rw*reach)}
  if(st.contest&&st.ballW.y>2)o[X.lift]=Math.max(o[X.lift],.35*rw)}
}
function startOs(r,p,v,st,os,ctx){
 if(os.type==="tackle"&&os.big&&!(p.dive>0)){os.type="hit";os.dur=.75}// arcade big hit: the hitter drives through and stays up, the carrier flies
 else if(os.type==="tackle"){const c=os.c,cr=c&&ctx.rigOf(c);st.down={t:-.3,dir:1,lie:.55,up:.9,wrap:cr}}
 else if(os.type==="fall"){let dir=1;const by=os.by;if(by){const bvx=by.vx||0,bvy=by.vy||0,fw=bvy*Math.sin(st.yaw)+(-bvx)*Math.cos(st.yaw);dir=fw<0?-1:1}st.down={t:-.15,dir,lie:.6,up:.95}}
 else if(os.type==="pitch"&&os.to){const lx=(wx(os.to.y)-st.pos.x)*Math.cos(st.yaw)-(wz(os.to.x)-st.pos.z)*Math.sin(st.yaw);os.dir=lx>0?1:-1}
 else if(os.type==="celebrate")os.v=os.forceV!==undefined?os.forceV:(p.num||r.slot)%5;
}
// facing: the old rules, plus partners facing each other and the passer turning to the target
function faceUpdate(r,p,v,st,dt,ctx){
 const sp=st.spd,c=v.carrier,live=v.phase==="live",off=p.side===v.poss,os=r.os;let face=null,rate=10;
 const vel=Math.atan2(st.vel.x,st.vel.z);
 if(p.fly){if(sp>.5)face=st.flyDir>0?vel:vel+PI;rate=20}else if(p.dive>0){if(sp>.5)face=vel;rate=20}
 else if(st.down)face=null;
 else if(os&&["celebrate","cheer"].includes(os.type)&&os.t>.3)face=os.face??(os.face=Math.atan2((v.camY??CY)-p.y,-((v.camX??p.x-30)-p.x)));
 else if(os&&os.type==="throw"&&v.ball){const b=v.ball;face=Math.atan2(wx(b.ty)-st.pos.x,wz(b.tx)-st.pos.z);rate=18}
 else if(os&&os.type==="handoff"&&os.to){face=Math.atan2(wx(os.to.y)-st.pos.x,wz(os.to.x)-st.pos.z);rate=12}
 else{
  const e=live&&engOf(p,v,ctx);
  if(e&&e.partner){const q=e.partner;let a=Math.atan2(wx(q.y)-st.pos.x,wz(q.x)-st.pos.z);if(e.role==="d"&&p.lookAt){const b=Math.atan2(wx(p.lookAt.y)-st.pos.x,wz(p.lookAt.x)-st.pos.z);a+=wrap(b-a)*.3}face=a;rate=8}
  else{
   const cover=!off&&live&&(v.passMode||v.ball.st==="air")&&!v.runPlay;
   if(cover&&v.ballXY){const b=v.ballXY;face=Math.atan2(wx(b.y)-st.pos.x,wz(b.x)-st.pos.z)}
   else if(off&&live&&v.passMode&&(r.role==="OL"||p===c))face=PI;
   else if(sp>.9)face=vel;
   else if(v.phase==="pre"||v.phase==="select"||v.phase==="between")face=off?PI:0;
  }
 }
 if(face!==null){let d=wrap(face-st.yaw);st.yaw+=d*Math.min(1,dt*rate)}
 r.yaw=st.yaw}

// ---------- footstep planner ----------
// loco: a gait cycle whose stride matches the ground speed; each foot is locked to the turf while it is down
// and swings to where the body will be at mid-stance. step: feet stay planted and re-step only when the pose
// wants them somewhere else (stances, blocking footwork, turning in place).
function ideal(st,o,i,vel,lead,out){const sd=i?"R":"L",sg=i?-1:1;toWorld(st,o[X["fx"+sd]]*sg,0,o[X["fz"+sd]],out);if(lead)out.addScaledVector(vel,lead);out.y=st.ankleH;return st.yaw+o[X["fy"+sd]]*sg}
function feet(r,st,o,dt,lift){
 const F=st.F,G=st.G,c=st.cur,sp=st.spd;
 // (re)start: feet where the skeleton has them now
 for(let i=0;i<2;i++){const f=F[i];if(!f.ok){wp(i?r.anR:r.anL,f.p);f.p.y=st.ankleH;f.yaw=st.yaw+(i?-1:1)*.12;f.pl=true;f.ok=true;f.u=0}}
 if(c.gait==="loco"&&sp>.3){
  const back=c.back||c.shuffle,step=cl(.3+.17*sp,.35,1.75)*(back?.62:1),cad=Math.max(1.8,sp/step);
  if(G.mode!=="loco"){// pick the phase so the foot further behind lifts first
   const duty=lerp(.6,.36,cl((sp-1.5)/6,0,1));v1.subVectors(F[0].p,F[1].p);const lBehind=v1.dot(st.vel)<0;G.ph=lBehind?duty+.01:(duty+.51)%1;G.mode="loco";
   for(const f of F)if(!f.pl)f.pl=true}
  const duty=lerp(.6,.36,cl((sp-1.5)/6,0,1));G.duty=duty;G.ph=(G.ph+dt*cad*.5)%1;
  for(let i=0;i<2;i++){const f=F[i],q=(G.ph-i*.5+1)%1,contact=q<duty;
   if(contact){if(!f.pl){f.pl=true;f.p.y=st.ankleH;f.pitch=0}
    // heel rises late in the stance when running
    const hr=cl((sp-3)/5,0,1)*sm((q/duty-.55)/.45);f.pitch=.55*hr;f.p.y=st.ankleH+st.toeL*.55*Math.sin(f.pitch)}
   else{if(f.pl){f.pl=false;f.from.copy(f.p);f.fy=f.yaw}
    const u=(q-duty)/(1-duty),sw=(1-duty)*2/cad,tt=(1-u)*sw,yw=ideal(st,o,i,st.vel,tt+duty/cad,v2);
    const e=sm(u);f.p.x=lerp(f.from.x,v2.x,e);f.p.z=lerp(f.from.z,v2.z,e);
    const hgt=lerp(.07,.42,cl(sp/9,0,1))*(back?.5:1);f.p.y=st.ankleH+hgt*Math.pow(Math.sin(PI*Math.pow(u,.8)),1.2);
    f.yaw=f.fy+wrap(yw-f.fy)*e;f.pitch=lerp(.6,-.2,sm(u*1.4))*cl(sp/4,.3,1)}}
 }else{
  if(G.mode==="loco"){G.mode="step";G.next=0;for(const f of F)if(!f.pl){f.u=0;f.from.copy(f.p);f.fy=f.yaw;f.dur=.16;f.h=Math.max(.02,f.p.y-st.ankleH)}}
  G.chopT+=dt;
  // the swinging foot travels to its spot
  let swinging=-1;for(let i=0;i<2;i++){const f=F[i];if(f.pl)continue;swinging=i;
   f.u+=dt/f.dur;const yw=ideal(st,o,i,st.vel,(1-f.u)*f.dur,v2),e=sm(f.u);
   f.p.x=lerp(f.from.x,v2.x,e);f.p.z=lerp(f.from.z,v2.z,e);f.p.y=st.ankleH+f.h*Math.sin(PI*Math.min(1,f.u));f.yaw=f.fy+wrap(yw-f.fy)*e;f.pitch=.25*Math.sin(PI*Math.min(1,f.u));
   if(f.u>=1){f.pl=true;f.p.y=st.ankleH;f.pitch=0;G.last=i;G.chopT=0}}
  if(swinging<0){
   let best=-1,be=0;for(let i=0;i<2;i++){const f=F[i],yw=ideal(st,o,i,null,0,v2),e=hyp(f.p.x-v2.x,f.p.z-v2.z)+Math.abs(wrap(yw-f.yaw))*.25;
    wp(i?r.hipR:r.hipL,HIP);const reach=hyp(f.p.x-HIP.x,f.p.z-HIP.z);const over=reach>(st.thigh+st.shin)*.8;
    const sc=e+(over?1:0)+(G.last===i?-.02:0);if((e>c.tol||over)&&sc>be){be=sc;best=i}}
   if(best<0&&c.chop>0&&G.chopT>1/c.chop){best=G.last===0?1:0}
   if(best>=0){const f=F[best];ideal(st,o,best,null,0,v2);f.pl=false;f.u=0;f.from.copy(f.p);f.fy=f.yaw;const e=hyp(f.p.x-v2.x,f.p.z-v2.z);f.dur=cl(.13+e*.3,.13,.3);f.h=cl(.04+e*.12,.04,.14)}}
 }
 // lift (jumps): both feet leave the turf with the body
 if(lift>0)for(const f of F)f.p.y=Math.max(f.p.y,st.ankleH+lift*.9)}
function legs(r,st,o,dt,lift){
 const F=st.F,w=st.ikW;r.scaleNode.updateMatrixWorld(true);
 // lower the pelvis if a foot cannot be reached
 let drop=0;for(let i=0;i<2;i++){const f=F[i];wp(i?r.hipR:r.hipL,HIP);const reach=(st.thigh+st.shin)*.975,h=hyp(f.p.x-HIP.x,f.p.z-HIP.z),need=HIP.y-f.p.y,can=Math.sqrt(Math.max(0,reach*reach-h*h));if(need>can)drop=Math.max(drop,need-can)}
 drop=Math.min(drop,.45)*w;st.drop=drop>st.drop?drop:lerp(st.drop,drop,1-Math.exp(-dt*10));
 if(st.drop>.001){r.body.position.y-=st.drop/st.s;r.body.updateMatrixWorld(true)}
 for(let i=0;i<2;i++){const f=F[i],sd=i?"R":"L";
  fwdOf(f.yaw,v3);wp(r["hip"+sd],HIP);pl.copy(HIP).lerp(f.p,.5).addScaledVector(v3,.6);pl.x+=(i?-1:1)*Math.cos(st.yawW)*.06;pl.z-=(i?-1:1)*Math.sin(st.yawW)*.06;
  legIK(r,st,sd,f.p,pl,w);
  // foot flat on the turf (or pitched for push-off and swing); toes stay on the turf when the heel rises
  setWorldRot(r["an"+sd],f.yaw,f.pitch,0,w);
  if(f.pl&&f.pitch>0)r["toe"+sd].rotation.set(-f.pitch,0,0)}}
// raise the body if anything would go under the turf; lying bodies settle onto it
const GROUND=[["body",.16],["spine",.15],["chest",.17],["head",.14],["elL",.06],["elR",.06],["handL",.05],["handR",.05],["knL",.07],["knR",.07],["anL",.06],["anR",.06],["toeL",.03],["toeR",.03]];
function ground(r,st,settle){
 let m=9;for(const [n,rad] of GROUND){wp(r[n],v1);m=Math.min(m,v1.y-rad)}
 let dy=0;if(m<0)dy=-m;else if(settle)dy=-Math.min(m,.25);
 if(Math.abs(dy)>.001){r.root.position.y+=dy;r.root.updateMatrixWorld(true)}}

// ---------- events from the renderer (r3d.ev) ----------
// r3d sets r.os = {type, t, dur, ...}; update() picks it up. These helpers add the paired details.
function reset(r){const st=r.A;if(!st)return;for(const b of st.B)rel(b.o);st.B=[];st.down=null;st.pos=null;st.spd=0;st.acc=0;st.turn=0;for(const f of st.F)f.ok=false;st.G.mode="step";st.osRef=null;st.wasFly=st.wasDive=false;st.ow={};st.drop=0;st.ikW=1}
function stats(){return{channels:NC,states:STATES.length,poolFree:POOL.length}}
const STATES=["idle","ready","stance (2, 3 and 4 point by position)","walk","jog","sprint","backpedal","shuffle","plant and cut","pull","QB drop and hold","throw","pitch","handoff","take","catch","contested catch","interception","swat","drop","pass block","run block","double team","bull rush","speed rush","rip","swim","club","spin rush","shed","beaten","tackle","dive","big-hit flight","fall","lying","get up (front)","get up (back)","spin move","stiff arm","missed tackle","shove","celebrations (5)","cheer","dejected","arcade power-up","snap","receive snap"];
GB.anim={update,reset,stats,STATES,X,CH,P,DEF,version:"2"};
})();
