// cine-rig.js: poses a mascot skeleton from a small set of controls, with inverse kinematics.
//
// Works with any rig that follows the shared contract: metres, facing +Z, feet at y = 0, the character's left
// is +X, and at rest the arms hang down, the legs are straight and every joint rotation is identity.
// A pose says where the hips, spine, hands and feet should be, in units of the character's own leg and arm
// length, so one set of moves fits every body. Hands and feet are then placed with two-bone IK.
{
const TH=window.THREE,GB=window.GB;
if(TH){
const F=["hx","hy","hz","hp","hw","hr","sp","sw","sr","np","nw","nr","lx","ly","lz","lo","rx","ry","rz","ro",
 "ax","ay","az","ap","aw","bx","by","bz","bp","bw","wa","wb","fl","fr","tum","spin","lk","up","lc","gb","sk"];
// h = hips offset and pitch/yaw/roll, s = spine, n = head, l/r = hands (o = elbow out), a/b = left/right foot,
// wa/wb = foot is free of the ground, f = fist, tum/spin = whole-body tumble and turn, lk = look at the opponent,
// up = jump height, lc = walk coupling, gb = guard bounce, sk = feet skid with the body instead of stepping
const I={};F.forEach((k,i)=>I[k]=i);const NF=F.length;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const V=()=>new TH.Vector3(),Qn=()=>new TH.Quaternion();
const X=new TH.Vector3(1,0,0),Y=new TH.Vector3(0,1,0),Z=new TH.Vector3(0,0,1);
const NAMES=["hips","spine","chest","neck","head","jaw","clavL","clavR","shL","shR","elL","elR","wrL","wrR","hipL","hipR","knL","knR","anL","anR","toeL","toeR","tail"];

// vector pose from a plain object
const vec=o=>{const v=new Float32Array(NF);for(const k in o)if(k in I)v[I[k]]=o[k];return v};
// left/right mirror, used by the fighter on the right so both show their chest to the camera
const SW=[["lx","rx",-1],["ly","ry",1],["lz","rz",1],["lo","ro",1],["ax","bx",-1],["ay","by",1],["az","bz",1],["ap","bp",1],["aw","bw",-1],["wa","wb",1],["fl","fr",1]],NEG=["hx","hw","hr","sw","sr","nw","nr","spin"];
const mirror=v=>{const o=new Float32Array(v);for(const [a,b,s] of SW){o[I[a]]=s*v[I[b]];o[I[b]]=s*v[I[a]]}for(const k of NEG)o[I[k]]=-v[I[k]];return o};

// points on the skin of the trunk and the head, held by the bone that carries them: enough to know how low
// a body lies in any position. Hair, feathers, coats and tails hang on other bones or are marked, and stay out.
const DIR=[];for(let i=0;i<60;i++){const y=1-(i+.5)/30,k=Math.sqrt(1-y*y),a=i*2.39996;DIR.push([Math.cos(a)*k,y,Math.sin(a)*k])}
const CORE=["hips","spine","chest","neck","head"],skins=new WeakMap();
function skin(r,R){
 const {root,joints}=r,by={},own=new Map(),v=V(),c=V();for(const n of NAMES)if(joints[n])own.set(joints[n],n);
 let src=null;root.traverse(o=>{if(o.isSkinnedMesh&&!src)src=o});
 const hit=src&&src.geometry.attributes.position.array;if(hit&&skins.has(hit))return skins.get(hit);
 const put=n=>{if(n==="hipL"||n==="hipR")n="hips";if(n==="jaw")n="head";if(!CORE.includes(n))return;c.copy(v).sub(R[n]);(by[n]=by[n]||[]).push(c.x,c.y,c.z)};
 if(src){const g=src.geometry,p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,k=g.attributes.aKind,b=src.skeleton.bones,name=b.map(x=>own.get(x)),step=Math.max(1,p.count/9000|0);
  for(let i=0;i<p.count;i+=step){if(k&&k.getY(i)>0)continue;let m=0,w=sw.getX(i);if(sw.getY(i)>w){m=1;w=sw.getY(i)}if(sw.getZ(i)>w){m=2;w=sw.getZ(i)}if(sw.getW(i)>w)m=3;
   const n=name[m===0?si.getX(i):m===1?si.getY(i):m===2?si.getZ(i):si.getW(i)];if(!n)continue;v.fromBufferAttribute(p,i);src.boneTransform(i,v);v.applyMatrix4(src.matrixWorld);
   if((n==="hipL"||n==="hipR")&&v.y<R[n].y-.12)continue;put(n)}}
 else root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;let q=o;while(q&&!own.has(q))q=q.parent;if(!q)return;const n=own.get(q);if(!CORE.includes(n))return;
  const p=o.geometry.attributes.position,step=Math.max(1,p.count/300|0);for(let i=0;i<p.count;i+=step){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);put(n)}});
 const out=[];for(const n in by){const a=by[n],m=a.length/3;if(m<8)continue;const seen=new Set(),d=[];
  for(const [x,y,z] of DIR){d.length=0;for(let i=0;i<m;i++)d.push([a[i*3]*x+a[i*3+1]*y+a[i*3+2]*z,i]);d.sort((p,q)=>q[0]-p[0]);const i=d[Math.min(m-1,m*.015|0)][1];if(!seen.has(i)){seen.add(i);out.push([n,V().set(a[i*3],a[i*3+1],a[i*3+2])])}}}
 if(hit)skins.set(hit,out);return out}

function wrap(r){
 // measure the rest skeleton in root space
 const {root,joints}=r,p=root.position.clone(),q=root.quaternion.clone(),par=root.parent;
 if(par)par.remove(root);root.position.set(0,0,0);root.quaternion.identity();root.updateMatrixWorld(true);
 const R={};for(const n of NAMES)if(joints[n])R[n]=joints[n].getWorldPosition(V());
 const hp=joints.hips.parent,ps=hp?hp.getWorldScale(V()).y:1;
 const rig={r,root,j:joints,R,ps,restHips:joints.hips.position.clone(),legU:R.hipL.distanceTo(R.knL),legD:R.knL.distanceTo(R.anL),armU:R.shL.distanceTo(R.elL),armD:R.elL.distanceTo(R.wrL)};
 rig.leg=rig.legU+rig.legD;rig.arm=rig.armU+rig.armD;rig.ank=Math.max(0,R.anL.y);rig.head=R.head.clone();
 rig.height=r.height||R.head.y*1.17;rig.headR=r.headR||Math.max(.14,(rig.height-R.head.y)*.55);rig.chestR=r.chestR||rig.leg*.3;
 rig.hipW=Math.abs(R.hipL.x);
 rig.q={};for(const n of NAMES)rig.q[n]=Qn();
 rig.w={};for(const n of["hips","chest","neck","head","shL","shR","elL","elR","wrL","wrR","knL","knR","anL","anR","mid"])rig.w[n]=V();  // solved positions, world space
 rig.skin=skin(r,R);rig.hipOff=V();rig.pos=V();rig.yaw=0;
 if(par)par.add(root);root.position.copy(p);root.quaternion.copy(q);return rig;
}

const m4=new TH.Matrix4(),va=V(),vb=V(),vc=V(),vd=V(),vx=V(),vy=V(),vz=V(),q1=Qn(),q2=Qn(),q3=Qn();
// two-bone IK. S start, T target (moved into reach), P pole direction, sgn +1 for knees, -1 for elbows.
// Gives world rotations of both bones; the rest direction of both is -Y and the hinge is X.
function ik2(S,T,P,a,b,sgn,Qu,Ql,mid,end){
 vd.copy(T).sub(S);let d=vd.length();if(d<1e-5){vd.set(0,-1,0);d=1e-5}else vd.multiplyScalar(1/d);
 const D=cl(d,Math.abs(a-b)+.02*(a+b),(a+b)*.9985);
 const ca=cl((a*a+D*D-b*b)/(2*a*D),-1,1),sa=Math.sqrt(1-ca*ca);
 vc.copy(P).addScaledVector(vd,-P.dot(vd));if(vc.lengthSq()<1e-6){vc.set(0,0,1).addScaledVector(vd,-vd.z);if(vc.lengthSq()<1e-6)vc.set(1,0,0)}vc.normalize();
 va.copy(vd).multiplyScalar(ca).addScaledVector(vc,sa);           // upper bone direction
 mid.copy(S).addScaledVector(va,a);end.copy(S).addScaledVector(vd,D);
 vb.copy(end).sub(mid).normalize();                               // lower bone direction
 // hinge axis is the same for both bones
 vx.crossVectors(va,vc).multiplyScalar(-1);if(vx.lengthSq()<1e-8)vx.crossVectors(vd,vc).multiplyScalar(-1);vx.normalize();if(sgn<0)vx.negate();
 vy.copy(va).negate();vz.crossVectors(vx,vy);m4.makeBasis(vx,vy,vz);Qu.setFromRotationMatrix(m4);
 vy.copy(vb).negate();vz.crossVectors(vx,vy);m4.makeBasis(vx,vy,vz);Ql.setFromRotationMatrix(m4);
}
const e3=(q,p,w,r)=>{q.setFromAxisAngle(Y,w);if(p)q.multiply(q1.setFromAxisAngle(X,p));if(r)q.multiply(q1.setFromAxisAngle(Z,r));return q};

const sm=v=>{v=cl(v,0,1);return v*v*(3-2*v)};
const B=Qn(),QH=Qn(),QS=Qn(),QC=Qn(),QF=Qn(),QN=Qn(),QU=Qn(),QL=Qn(),QA=Qn(),QD=Qn(),PH=V(),PS=V(),PC=V(),PN=V(),N=V(),S=V(),T=V(),P=V(),M=V(),E=V(),W=V();
// p: pose vector. feet: planted ankles in world space {L:{x,y,z,yaw,pitch},R:...}. look: world point.
// con: contacts [{limb:"handL"|"handR"|"footL"|"footR",to:Vector3 (world),w}]
function solve(rig,p,pos,yaw,feet,look,con){
 const R=rig.R,leg=rig.leg,arm=rig.arm,g=k=>p[I[k]],w=rig.w,q=rig.q;
 rig.pos.copy(pos);rig.yaw=yaw;const cy=Math.cos(yaw),sy=Math.sin(yaw);
 const toL=(v,o)=>{const x=v.x-pos.x,z=v.z-pos.z;return o.set(cy*x-sy*z,v.y-pos.y,sy*x+cy*z)};
 const toW=(v,o)=>{const x=v.x,z=v.z;return o.set(cy*x+sy*z+pos.x,v.y+pos.y,-sy*x+cy*z+pos.z)};
 B.setFromAxisAngle(Y,g("spin")).multiply(q1.setFromAxisAngle(X,g("tum")));
 e3(QH,g("hp"),g("hw"),g("hr"));QH.premultiply(B);
 PH.copy(R.hips);PH.x+=g("hx")*leg;PH.y+=(g("hy")+g("up"))*leg;PH.z+=g("hz")*leg;
 // keep planted feet within reach by lowering the hips
 const fw={L:g("wa"),R:g("wb")},ft={};
 for(const s of["L","R"]){const f=feet&&feet[s];if(!f)continue;const o=ft[s]=toL(W.set(f.x,f.y+rig.ank,f.z),V());
  if(fw[s]<1){S.copy(R["hip"+s]).sub(R.hips).applyQuaternion(QH).add(PH);const h=Math.hypot(S.x-o.x,S.z-o.z),mx=leg*.992,my=o.y+Math.sqrt(Math.max(.05*leg*leg,mx*mx-h*h));if(S.y>my)PH.y-=(S.y-my)*(1-fw[s])}}
 // spine
 QS.copy(QH).multiply(e3(q2,g("sp")*.45,g("sw")*.45,g("sr")*.45));q.spine.copy(q2);
 PS.copy(R.spine||R.hips).sub(R.hips).applyQuaternion(QH).add(PH);
 QC.copy(QS).multiply(e3(q2,g("sp")*.55,g("sw")*.55,g("sr")*.55));q.chest.copy(q2);
 PC.copy(R.chest).sub(R.spine||R.hips).applyQuaternion(QS).add(PS);
 q.hips.copy(QH);
 // head: look at the opponent, on top of the posed angles
 let ny=g("nw"),np=g("np");
 if(look&&g("lk")>0){toL(look,W);W.sub(T.copy(R.head).sub(R.chest).applyQuaternion(QC).add(PC)).normalize().applyQuaternion(q2.copy(QC).invert());
  const lk=g("lk"),behind=cl((W.z+.55)/.5,0,1);ny+=cl(Math.atan2(W.x,W.z),-1.15,1.15)*lk*behind;np+=cl(-Math.asin(cl(W.y,-1,1)),-.7,.7)*lk*behind}
 ny=cl(ny,-1.35,1.35);np=cl(np,-1,1);const sn=rig.j.neck?.4:0;
 e3(q.neck,np*sn,ny*sn,g("nr")*sn);e3(q.head,np*(1-sn),ny*(1-sn),g("nr")*(1-sn));
 PN.copy(R.neck||R.head).sub(R.chest).applyQuaternion(QC).add(PC);QN.copy(QC).multiply(q.neck);
 w.head.copy(R.head).sub(R.neck||R.head).applyQuaternion(QN).add(PN);
 // on the back or tumbling: the skin of this very body decides the height, not the length of its legs
 let lie=0;const tm=-g("tum");
 if(tm>.2&&tm<2.2){const hy=g("hy");lie=sm((tm-.25)/.25)*sm((-hy-.42)/.26)*Math.min(g("wa"),g("wb"));QD.copy(QN).multiply(q.head);
  let low=9;for(const [n,c] of rig.skin){const h=n==="head";W.copy(c).applyQuaternion(h?QD:n==="neck"?QN:n==="chest"?QC:n==="spine"?QS:QH);const y=W.y+(h?w.head:n==="neck"?PN:n==="chest"?PC:n==="spine"?PS:PH).y;if(y<low)low=y}
  if(low<9){low+=pos.y;const k=sm((tm-.2)/.2),dy=(Math.max(0,hy+.8)*leg-low)*lie+Math.max(0,-low)*(1-lie)*k;for(const o of[PH,PS,PC,PN,w.head])o.y+=dy}}
 rig.hipOff.copy(PH).sub(R.hips);
 // arms: hand targets are measured from the base of the neck, in a frame that leans with the body but does not twist
 QF.copy(B).multiply(q2.setFromAxisAngle(X,g("hp")+g("sp"))).multiply(q2.setFromAxisAngle(Z,g("hr")+g("sr")));
 N.copy(R.shL).add(R.shR).multiplyScalar(.5).sub(R.chest).applyQuaternion(QC).add(PC);
 for(const s of["L","R"]){const l=s==="L",k=l?1:-1;
  T.set(g(l?"lx":"rx"),g(l?"ly":"ry"),g(l?"lz":"rz")).multiplyScalar(arm).applyQuaternion(QF).add(N);
  if(con)for(const c of con)if(c.limb==="hand"+s&&c.w>0)T.lerp(toL(c.to,W),c.w);
  if(lie>0)T.y+=Math.max(0,.07-pos.y-T.y)*lie;
  S.copy(R["sh"+s]).sub(R.chest).applyQuaternion(QC).add(PC);
  // let the shoulder girdle reach a little toward the hand
  W.copy(T).sub(S);const over=Math.max(0,W.length()/arm-.8);if(over>0)S.addScaledVector(W.normalize(),Math.min(.09,over*.4)*arm*(rig.j["clav"+s]?1:0));
  const o=g(l?"lo":"ro");P.set(k*(.3+.7*o),-1+.9*o,-.4+.1*o).applyQuaternion(QF);
  ik2(S,T,P,rig.armU,rig.armD,-1,QU,QL,M,E);
  if(rig.j["clav"+s])q["clav"+s].identity();
  q["sh"+s].copy(q2.copy(QC).invert()).multiply(QU);q["el"+s].copy(q2.copy(QU).invert()).multiply(QL);q["wr"+s].setFromAxisAngle(X,-.12);
  toW(S,w["sh"+s]);toW(M,w["el"+s]);toW(E,w["wr"+s]);
 }
 // legs
 for(const s of["L","R"]){const l=s==="L",k=l?1:-1,free=feet?fw[s]:1,f=feet&&feet[s];
  S.copy(R["hip"+s]).sub(R.hips).applyQuaternion(QH).add(PH);
  T.set(g(l?"ax":"bx")*leg,g(l?"ay":"by")*leg+rig.ank-R.hips.y,g(l?"az":"bz")*leg).applyQuaternion(B).add(PH);  // free foot, carried by the hips
  if(free<1&&ft[s])T.lerp(ft[s],1-free);
  if(con)for(const c of con)if(c.limb==="foot"+s&&c.w>0)T.lerp(toL(c.to,W),c.w);
  if(lie>0)T.y+=Math.max(0,.1-pos.y-T.y)*lie;
  const fy=f?f.yaw-yaw:g(l?"aw":"bw");
  P.set(Math.sin(fy)*.7+k*.12,0,Math.cos(fy)*.7+.3);W.set(k*.2,.1,1).applyQuaternion(QH);P.lerp(W,free);
  ik2(S,T,P,rig.legU,rig.legD,1,QU,QL,M,E);
  q["hip"+s].copy(q2.copy(QH).invert()).multiply(QU);q["kn"+s].copy(q2.copy(QU).invert()).multiply(QL);
  e3(QA,f?f.pitch:0,fy);q2.copy(QL).multiply(q3.setFromAxisAngle(X,g(l?"ap":"bp")));QA.slerp(q2,free);
  q["an"+s].copy(q2.copy(QL).invert()).multiply(QA);q["toe"+s].setFromAxisAngle(X,-Math.max(0,(f?f.pitch:0)*(1-free))*.7);
  toW(M,w["kn"+s]);toW(E,w["an"+s]);
 }
 toW(PH,w.hips);toW(N,w.mid);W.copy(PC).lerp(N,.45);toW(W,w.chest);toW(w.head,w.head);toW(PN,w.neck);
 return rig;
}
// write the solved pose to the joints, optionally blended with one of the character's own clips
const UPPER=new Set(["spine","chest","neck","head","clavL","clavR"]);
const cq=Qn(),ch=V(),OUT={hips:[0,0,0],q:{}};for(const n of NAMES)OUT.q[n]=Qn();
function sampleClip(clip,t){OUT.hips[0]=OUT.hips[1]=OUT.hips[2]=0;for(const n of NAMES)OUT.q[n].identity();clip.sample(t,OUT);return OUT}
function apply(rig,clips){
 const j=rig.j;ch.copy(rig.hipOff);
 if(clips)for(const c of clips){if(c.w<=0)continue;const o=sampleClip(c.clip,c.t);for(const n of NAMES)if(j[n]&&o.q[n]&&(!c.mask||UPPER.has(n))){const s=o.q[n];cq.set(s.x!==undefined?s.x:s[0],s.y!==undefined?s.y:s[1],s.z!==undefined?s.z:s[2],s.w!==undefined?s.w:s[3]);rig.q[n].slerp(cq,c.w)}if(!c.mask)ch.lerp(W.set(o.hips[0],o.hips[1],o.hips[2]),c.w)}
 for(const n of NAMES)if(j[n]&&n!=="jaw"&&n!=="tail")j[n].quaternion.copy(rig.q[n]);
 j.hips.position.copy(rig.restHips).addScaledVector(ch,1/rig.ps);
 rig.root.position.copy(rig.pos);rig.root.rotation.set(0,rig.yaw,0);
}
GB.cineRig={F,I,NF,NAMES,vec,mirror,wrap,solve,apply};
}
}
