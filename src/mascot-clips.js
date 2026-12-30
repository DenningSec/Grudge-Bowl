// mascot-clips.js: entrance, idle, signature ability, hit reactions and victory for each of the 32 mascots.
// Original motion written for Grudge Bowl. Every clip is a pure function of time, so scrubbing and replays are exact.
//  GB.mascotClips(id, rig) -> {name:{dur, sample(t,out), contact?, travel?, loop?, mood(t), fist(t)}}
// A key pose says where hips, spine, hands and feet are, in units of the character's own leg and arm length, and
// two-bone IK solves the joints. One line of keys therefore fits a 1.8 m bird and a 3 m giant, and feet stay planted.
"use strict";
(function(){
const TH=window.THREE;if(!TH)return;const GB=window.GB=window.GB||{};
// h=hips offset x,y,z and pitch,yaw,roll | s=spine | n=head | l,r=hands from the base of the neck (o=elbow out, w=wrist)
// a,b=left,right foot offset (p=heel lift, w=turn out) | cf=1 feet hang from the hips | tum,spin=whole body | fl,fr=fists
const F="hx,hy,hz,hp,hw,hr,sp,sw,sr,np,nw,nr,lx,ly,lz,lo,lw,rx,ry,rz,ro,rw,ax,ay,az,ap,aw,bx,by,bz,bp,bw,cf,tum,spin,fl,fr".split(","),I={},N=F.length;F.forEach((k,i)=>I[k]=i);
const V=(x,y,z)=>new TH.Vector3(x||0,y||0,z||0),Q=()=>new TH.Quaternion(),X=V(1),Y=V(0,1),Z=V(0,0,1),PI=Math.PI;
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t)},sin=Math.sin,cos=Math.cos;

// ---------- solver ----------
const NM=["hips","spine","chest","neck","head","clavL","clavR","shL","shR","elL","elR","wrL","wrR","hipL","hipR","knL","knR","anL","anR","toeL","toeR"];
function measure(R){const P={},J=R.joints,rs=R.rest;const at=n=>{if(P[n])return P[n];const p=J[n].parent;return P[n]=p&&rs[p.name]?at(p.name).clone().add(rs[n]):rs[n].clone()};NM.forEach(at);
 return{P,lu:P.hipL.distanceTo(P.knL),ld:P.knL.distanceTo(P.anL),au:P.shL.distanceTo(P.elL),ad:P.elL.distanceTo(P.wrL),leg:P.hipL.distanceTo(P.knL)+P.knL.distanceTo(P.anL),arm:P.shL.distanceTo(P.elL)+P.elL.distanceTo(P.wrL)}}
const q1=Q(),q2=Q(),q3=Q(),m4=new TH.Matrix4(),va=V(),vb=V(),vc=V(),vd=V(),vx=V(),vy=V(),vz=V();
const e3=(q,p,w,r)=>{q.setFromAxisAngle(Y,w);if(p)q.multiply(q1.setFromAxisAngle(X,p));if(r)q.multiply(q1.setFromAxisAngle(Z,r));return q};
function ik(S,T,P,a,b,sg,Qu,Ql){vd.copy(T).sub(S);let d=vd.length();if(d<1e-5){vd.set(0,-1,0);d=1e-5}vd.multiplyScalar(1/d);const D=cl(d,Math.abs(a-b)+.02*(a+b),(a+b)*.9985),ca=cl((a*a+D*D-b*b)/(2*a*D),-1,1),sa=Math.sqrt(1-ca*ca);
 vc.copy(P).addScaledVector(vd,-P.dot(vd));if(vc.lengthSq()<1e-6)vc.set(0,0,1).addScaledVector(vd,-vd.z);vc.normalize();va.copy(vd).multiplyScalar(ca).addScaledVector(vc,sa);vb.copy(vd).multiplyScalar(D).addScaledVector(va,-a).normalize();
 vx.crossVectors(vc,va);if(vx.lengthSq()<1e-8)vx.crossVectors(vc,vd);vx.normalize();if(sg<0)vx.negate();
 vy.copy(va).negate();vz.crossVectors(vx,vy);Qu.setFromRotationMatrix(m4.makeBasis(vx,vy,vz));vy.copy(vb).negate();vz.crossVectors(vx,vy);Ql.setFromRotationMatrix(m4.makeBasis(vx,vy,vz))}
const B=Q(),QH=Q(),QS=Q(),QC=Q(),QF=Q(),QU=Q(),QL=Q(),QA=Q(),PH=V(),PS=V(),PC=V(),C0=V(),S=V(),T=V(),P=V(),W=V(),SP=Q(),CH=Q(),TQ={};NM.forEach(n=>TQ[n]=Q());
function solve(M,p,out){
 const R=M.P,g=k=>p[I[k]],q=TQ,leg=M.leg,arm=M.arm;
 B.setFromAxisAngle(Y,g("spin")).multiply(q1.setFromAxisAngle(X,g("tum")));e3(QH,g("hp"),g("hw"),g("hr"));QH.premultiply(B);q.hips.copy(QH);
 PH.copy(R.hips);PH.x+=g("hx")*leg;PH.y+=g("hy")*leg;PH.z+=g("hz")*leg;const cf=g("cf"),ft=[];
 for(const s of"LR"){const a=s==="L"?"a":"b",o=V(g(a+"x")*leg,g(a+"y")*leg,g(a+"z")*leg).add(R["an"+s]);ft.push(o);
  if(cf<1){S.copy(R["hip"+s]).sub(R.hips).applyQuaternion(QH).add(PH);const h=Math.hypot(S.x-o.x,S.z-o.z),mx=leg*.994,my=o.y+Math.sqrt(Math.max(.05*leg*leg,mx*mx-h*h));if(S.y>my)PH.y-=(S.y-my)*(1-cf)}}
 QS.copy(QH).multiply(e3(q2,g("sp")*.45,g("sw")*.45,g("sr")*.45));q.spine.copy(q2);PS.copy(R.spine).sub(R.hips).applyQuaternion(QH).add(PH);
 QC.copy(QS).multiply(e3(q2,g("sp")*.55,g("sw")*.55,g("sr")*.55));q.chest.copy(q2);PC.copy(R.chest).sub(R.spine).applyQuaternion(QS).add(PS);
 e3(q.neck,g("np")*.4,g("nw")*.4,g("nr")*.4);e3(q.head,g("np")*.6,g("nw")*.6,g("nr")*.6);
 QF.copy(B).multiply(q2.setFromAxisAngle(Y,g("hw")*.5)).multiply(q2.setFromAxisAngle(X,g("hp")+g("sp"))).multiply(q2.setFromAxisAngle(Z,g("hr")+g("sr")));
 C0.copy(R.shL).add(R.shR).multiplyScalar(.5).sub(R.chest).applyQuaternion(QC).add(PC);let i=0;
 for(const s of"LR"){const l=s==="L",k=l?1:-1,h=l?"l":"r";
  T.set(g(h+"x"),g(h+"y"),g(h+"z")).multiplyScalar(arm).applyQuaternion(QF).add(C0);
  // the collar bone follows a raised or reaching arm
  const up=cl((g(h+"y")+.25)*.5,0,.48),fw=cl((g(h+"z")-.35)*.35,0,.25);e3(q["clav"+s],0,-k*fw,k*up);CH.copy(QC).multiply(q["clav"+s]);
  S.copy(R["sh"+s]).sub(R["clav"+s]).applyQuaternion(CH).add(W.copy(R["clav"+s]).sub(R.chest).applyQuaternion(QC)).add(PC);
  const o=g(h+"o");P.set(k*(.3+.7*o),-1+.9*o,-.4+.1*o).applyQuaternion(QF);ik(S,T,P,M.au,M.ad,-1,QU,QL);
  q["sh"+s].copy(q2.copy(CH).invert()).multiply(QU);q["el"+s].copy(q2.copy(QU).invert()).multiply(QL);q["wr"+s].setFromAxisAngle(X,g(h+"w")-.1)}
 for(const s of"LR"){const l=s==="L",k=l?1:-1,a=l?"a":"b",fy=g(a+"w")*k+g("spin")*0,o=ft[i++];
  S.copy(R["hip"+s]).sub(R.hips).applyQuaternion(QH).add(PH);
  if(cf>0){W.copy(o).sub(R.hips).applyQuaternion(B).add(PH);o.lerp(W,cf)}
  P.set(sin(fy)*.7+k*.14,0,cos(fy)*.7+.3);if(cf>0)P.lerp(W.set(k*.2,.1,1).applyQuaternion(QH),cf);ik(S,o,P,M.lu,M.ld,1,QU,QL);
  q["hip"+s].copy(q2.copy(QH).invert()).multiply(QU);q["kn"+s].copy(q2.copy(QU).invert()).multiply(QL);const pt=g(a+"p");
  e3(QA,pt,fy);if(cf>0)QA.slerp(q3.copy(QL).multiply(q2.setFromAxisAngle(X,pt)),cf);q["an"+s].copy(q2.copy(QL).invert()).multiply(QA);q["toe"+s].setFromAxisAngle(X,-Math.max(0,pt)*.7*(1-cf))}
 PH.sub(R.hips);if(out.hips.set)out.hips.set(PH.x,PH.y,PH.z);else{out.hips[0]=PH.x;out.hips[1]=PH.y;out.hips[2]=PH.z}
 for(const n of NM){const o=out.q[n];if(!o)out.q[n]=q[n].clone();else if(o.copy)o.copy(q[n]);else{o[0]=q[n].x;o[1]=q[n].y;o[2]=q[n].z;o[3]=q[n].w}}
 return out}

// ---------- shared pose vocabulary ----------
const S0={hy:-.03,lx:.36,ly:-.93,lz:.08,lo:.25,rx:-.36,ry:-.93,rz:.08,ro:.25,ax:.05,bx:-.05,aw:.18,bw:.18,fl:.25,fr:.25};
const POSE={stand:{},
 wide:{hy:-.10,ax:.16,bx:-.16,aw:.35,bw:.35},
 low:{hy:-.26,hp:.16,sp:.28,np:-.3,ax:.2,bx:-.2,az:.18,bz:-.2,aw:.35,bw:.45,lx:.5,ly:-.62,lz:.42,rx:-.5,ry:-.66,rz:.36,lo:.6,ro:.6},
 guard:{hy:-.12,hw:-.25,sp:.12,ax:.08,az:.2,bx:-.12,bz:-.22,bw:.6,lx:.2,ly:-.12,lz:.55,lo:.35,rx:-.2,ry:-.2,rz:.38,ro:.35,fl:1,fr:1,nw:.2},
 crouch:{hy:-.46,hp:.35,sp:.4,np:-.45,ax:.18,bx:-.18,az:.12,bz:-.2,bp:.5,aw:.4,bw:.4,lx:.42,ly:-.85,lz:.45,rx:-.42,ry:-.85,rz:.45,lo:.5,ro:.5},
 roar:{hy:-.14,hp:-.05,sp:-.16,np:-.12,ax:.18,bx:-.18,az:.1,bz:-.1,lx:.72,ly:-.45,lz:.25,rx:-.72,ry:-.45,rz:.25,lo:.8,ro:.8,fl:.55,fr:.55},
 inhale:{hy:-.06,sp:-.28,np:-.3,lx:.55,ly:-.6,lz:-.22,rx:-.55,ry:-.6,rz:-.22,lo:.5,ro:.5,fl:.8,fr:.8},
 flex:{hy:-.07,ax:.13,bx:-.13,lx:.60,ly:.40,lz:.06,rx:-.60,ry:.40,rz:.06,lo:1,ro:1,fl:1,fr:1,sp:-.05},
 flexdown:{hy:-.16,ax:.15,bx:-.15,sp:.2,lx:.26,ly:-.52,lz:.42,rx:-.26,ry:-.52,rz:.42,lo:1,ro:1,fl:1,fr:1,np:-.2},
 armsup:{hy:-.02,ax:.12,bx:-.12,lx:.66,ly:.72,lz:.05,rx:-.66,ry:.72,rz:.05,lo:.6,ro:.6,sp:-.08,np:-.15},
 hipsH:{ax:.1,bx:-.1,lx:.42,ly:-.6,lz:.05,rx:-.42,ry:-.6,rz:.05,lo:1,ro:1,sp:-.06,fl:.7,fr:.7},
 crossed:{ax:.12,bx:-.12,lx:-.1,ly:-.34,lz:.36,rx:.1,ry:-.42,rz:.32,lo:.75,ro:.75,sp:-.06,fl:.6,fr:.6},
 ram:{hy:-.24,hp:.45,sp:.45,np:-.2,hw:.1,az:.35,bz:-.4,bp:.7,lx:.3,ly:-.6,lz:-.35,rx:-.3,ry:-.6,rz:-.35,lo:.3,ro:.3,fl:1,fr:1},
 slam:{hy:-.5,hp:.5,sp:.55,np:-.5,ax:.22,bx:-.22,az:.08,bz:-.12,aw:.5,bw:.5,lx:.24,ly:-.88,lz:.52,rx:-.24,ry:-.88,rz:.52,lo:.3,ro:.3,fl:1,fr:1},
 over:{hy:.0,sp:-.32,np:-.1,ax:.14,bx:-.14,az:.12,bz:-.12,lx:.2,ly:.9,lz:-.22,rx:-.2,ry:.9,rz:-.22,lo:.4,ro:.4,fl:1,fr:1},
 push:{hy:-.2,hz:.18,hp:.14,sp:.18,np:-.1,az:.46,bz:-.42,bp:.35,lx:.12,ly:-.06,lz:.92,rx:-.12,ry:-.06,rz:.92,lo:.4,ro:.4,fl:0,fr:0},
 gather:{hy:-.24,hz:-.08,hw:-.45,sp:.12,sw:-.35,az:.3,bz:-.3,lx:-.05,ly:-.45,lz:.42,rx:-.34,ry:-.5,rz:.1,lo:.5,ro:.6,fl:.3,fr:.3,nw:.6},
 throwB:{hy:-.14,hz:-.14,hw:-.7,sw:-.45,sp:-.1,az:.35,bz:-.25,lx:.3,ly:.0,lz:.8,rx:-.55,ry:.42,rz:-.35,ro:.9,fr:.8,nw:.8,lo:.4},
 throwF:{hy:-.2,hz:.2,hw:.45,sw:.4,sp:.35,az:.5,bz:-.4,bp:.9,lx:.4,ly:-.6,lz:-.2,rx:.05,ry:-.15,rz:.85,ro:.3,fr:.1,nw:-.6},
 airUp:{cf:1,sp:.1,ax:.05,ay:.32,az:.18,bx:-.05,by:.12,bz:-.2,ap:.5,bp:.8,lx:.9,ly:.1,lz:-.2,rx:-.9,ry:.1,rz:-.2,lo:.9,ro:.9,fl:0,fr:0},
 airDn:{cf:1,tum:.35,sp:.12,np:-.45,ay:.08,by:.1,az:-.1,bz:-.18,ap:1.1,bp:1.1,lx:.9,ly:-.28,lz:-.12,rx:-.9,ry:-.28,rz:-.12,lo:.9,ro:.9,fl:0,fr:0},
 dive:{cf:1,tum:.95,sp:.1,np:-.75,ap:1.2,bp:1.2,lx:.5,ly:-.8,lz:-.3,rx:-.5,ry:-.8,rz:-.3,lo:.4,ro:.4},
 tuck:{cf:1,hp:.2,sp:.7,np:.5,ay:.55,az:.35,by:.55,bz:.35,ap:.6,bp:.6,lx:.2,ly:-.75,lz:.5,rx:-.2,ry:-.75,rz:.5,lo:.5,ro:.5},
 land:{hy:-.4,hp:.3,sp:.35,np:-.35,ax:.2,bx:-.2,az:.15,bz:-.12,aw:.45,bw:.45,lx:.7,ly:-.6,lz:.2,rx:-.7,ry:-.6,rz:.2,lo:.7,ro:.7},
 kneel:{hy:-.52,hz:-.05,hp:.1,sp:.3,np:-.1,az:.32,bz:-.42,bp:1.0,ax:.08,bx:-.08,lx:.25,ly:-.62,lz:.35,rx:-.25,ry:-.98,rz:.35,fr:1,fl:.6},
 point:{hy:-.08,hw:-.3,sw:-.15,ax:.1,bx:-.12,az:.12,bz:-.12,rx:-.18,ry:-.05,rz:.96,ro:.3,fr:.75,lx:.42,ly:-.6,lz:.05,lo:1,fl:.7,nw:.3},
 fistR:{ax:.1,bx:-.1,rx:-.3,ry:.95,rz:.08,fr:1,lx:.42,ly:-.6,lz:.05,lo:1,fl:1,sp:-.08,np:-.15,sr:.06},
 fistL:{ax:.1,bx:-.1,lx:.3,ly:.95,lz:.08,fl:1,rx:-.42,ry:-.6,rz:.05,ro:1,fr:1,sp:-.08,np:-.15,sr:-.06},
 salute:{ax:-.01,bx:.01,sp:-.07,rx:-.37,ry:.5,rz:.16,ro:1,fr:0,rw:.1,lx:.27,ly:-.97,lz:.02,lo:.1,fl:.4,aw:.3,bw:.3},
 hatTip:{ax:.05,bx:-.1,bz:-.08,hr:.05,sp:.12,np:.25,rx:-.17,ry:.46,rz:.34,ro:.9,fr:.45,lx:.42,ly:-.6,lz:.02,lo:1,fl:.7},
 bow:{hp:.55,sp:.45,np:.1,az:.25,bz:-.2,rx:-.85,ry:-.15,rz:.1,ro:.8,lx:.0,ly:-.5,lz:.35,lo:.6,fr:0,fl:.4,hy:-.12},
 brood:{hy:-.06,sp:.22,np:.18,lx:.12,ly:-.42,lz:.3,rx:-.12,ry:-.42,rz:.3,lo:.35,ro:.35,ax:-.0,bx:.0,fl:.6,fr:.6},
 wings:{hy:-.1,ax:.12,bx:-.12,sp:-.12,np:-.1,lx:1.1,ly:.35,lz:-.08,rx:-1.1,ry:.35,rz:-.08,lo:.8,ro:.8,fl:0,fr:0},
 wingsDn:{hy:-.16,ax:.12,bx:-.12,sp:.12,np:-.1,lx:1.0,ly:-.45,lz:.15,rx:-1.0,ry:-.45,rz:.15,lo:.8,ro:.8,fl:0,fr:0},
 slashR:{hy:-.24,hz:.1,hw:.5,sw:.5,sp:.3,az:.4,bz:-.35,bp:.6,rx:.45,ry:-.5,rz:.6,ro:.4,lx:.6,ly:-.35,lz:-.2,lo:.7,fl:.35,fr:.35,nw:-.6},
 slashL:{hy:-.24,hz:.16,hw:-.5,sw:-.5,sp:.3,az:.2,bz:-.4,bp:.5,lx:-.45,ly:-.5,lz:.6,lo:.4,rx:-.6,ry:-.35,rz:-.2,ro:.7,fl:.35,fr:.35,nw:.6},
 raiseR:{hy:-.16,hw:-.5,sw:-.4,sp:-.12,az:.3,bz:-.3,rx:-.7,ry:.6,rz:-.1,ro:.9,lx:.35,ly:-.3,lz:.5,lo:.5,fl:.35,fr:.35,nw:.6},
 raiseL:{hy:-.16,hw:.5,sw:.4,sp:-.12,az:.3,bz:-.3,lx:.7,ly:.6,lz:-.1,lo:.9,rx:-.35,ry:-.3,rz:.5,ro:.5,fl:.35,fr:.35,nw:-.6},
 howl:{hy:-.08,sp:-.28,np:-.75,ax:.12,bx:-.12,lx:.6,ly:-.75,lz:-.2,rx:-.6,ry:-.75,rz:-.2,lo:.5,ro:.5,fl:.5,fr:.5},
 trumpet:{hy:-.06,sp:-.18,np:-.2,rx:-.1,ry:-.08,rz:.6,ro:.6,lx:.1,ly:-.11,lz:.5,lo:.8,fl:.9,fr:.9,az:.15,bz:-.12},
 beamOut:{hy:-.22,hz:.02,sp:-.14,np:-.06,ax:.2,bx:-.2,az:.18,bz:-.2,lx:.62,ly:-.5,lz:-.2,rx:-.62,ry:-.5,rz:-.2,lo:.7,ro:.7,fl:1,fr:1},
 clapA:{hy:-.05,lx:.32,ly:-.1,lz:.55,rx:-.32,ry:-.1,rz:.55,lo:.7,ro:.7,fl:0,fr:0},clapB:{hy:-.1,lx:.05,ly:-.1,lz:.58,rx:-.05,ry:-.1,rz:.58,lo:.7,ro:.7,fl:0,fr:0},
 chestL:{hy:-.1,ax:.18,bx:-.18,sp:-.12,lx:.02,ly:-.36,lz:.3,lo:1,rx:-.62,ry:-.05,rz:.3,ro:1,fl:1,fr:1,np:-.15,sw:.08},chestR:{hy:-.1,ax:.18,bx:-.18,sp:-.12,rx:-.02,ry:-.36,rz:.3,ro:1,lx:.62,ly:-.05,lz:.3,lo:1,fl:1,fr:1,np:-.15,sw:-.08},
 kneeL:{hy:-.02,ay:.42,az:.28,ap:.3,rx:-.25,ry:-.3,rz:.45,lx:.35,ly:-.75,lz:-.25,ro:.4,lo:.4,sp:.06,fl:1,fr:1},kneeR:{hy:-.02,by:.42,bz:.28,bp:.3,lx:.25,ly:-.3,lz:.45,rx:-.35,ry:-.75,rz:-.25,ro:.4,lo:.4,sp:.06,fl:1,fr:1},
 belly:{hy:-.06,ax:.12,bx:-.12,sp:-.16,np:-.2,lx:.18,ly:-.58,lz:.4,rx:-.18,ry:-.58,rz:.4,lo:.8,ro:.8,fl:0,fr:0},
 rear:{cf:1,hy:.18,hp:-.25,sp:-.2,np:.2,ay:.55,az:.4,ap:.9,by:.0,bz:-.1,lx:.35,ly:-.1,lz:.6,rx:-.35,ry:.1,rz:.5,lo:.5,ro:.5,fl:1,fr:1}};
const vec=(o,base)=>{const v=new Float32Array(base||N);for(const k in o)v[I[k]]=o[k];return v};
const ZERO=vec(S0);
const pose=(n,o,st)=>{const v=n==="="?new Float32Array(st):vec(POSE[n]||{},n==="stand"?ZERO:ZERO);if(!POSE[n]&&n!=="=")throw new Error("pose "+n);for(const k in o||{})v[I[k]]=o[k];return v};
const MIR={l:"r",r:"l",a:"b",b:"a"},NEG=new Set(["hx","hw","hr","sw","sr","nw","nr","spin","lx","rx","ax","bx"]);
const mirror=v=>{const o=new Float32Array(N);F.forEach((k,i)=>{let m=k;if(/^[lrab][xyzopw]$/.test(k))m=MIR[k[0]]+k[1];else if(k==="fl")m="fr";else if(k==="fr")m="fl";o[I[m]]=NEG.has(k)?-v[i]:v[i]});return o};

// key track: monotone cubic through the keys, so holds stay still and moves have soft ends
function track(keys,st,loop){const K=keys.map(([t,n,o])=>({t,v:n[0]==="~"?mirror(pose(n.slice(1),o,st)):pose(n,o,st)})),n=K.length;
 K.forEach((k,i)=>{k.m=new Float32Array(N);const a=K[i-1]||(loop?K[n-2]:null),b=K[i+1]||(loop?K[1]:null);if(!a||!b)return;const h0=i?k.t-a.t:K[n-1].t-a.t,h1=i<n-1?b.t-k.t:b.t;for(let j=0;j<N;j++){const d0=(k.v[j]-a.v[j])/h0,d1=(b.v[j]-k.v[j])/h1;k.m[j]=d0*d1<=0?0:2*d0*d1/(d0+d1)}});
 return(t,o)=>{let i=0;while(i<n-2&&t>K[i+1].t)i++;const a=K[i],b=K[Math.min(i+1,n-1)];if(a===b||t<=a.t){o.set(a.v);return o}if(t>=b.t){o.set(b.v);return o}const h=b.t-a.t,u=(t-a.t)/h,u2=u*u,u3=u2*u;for(let j=0;j<N;j++)o[j]=(2*u3-3*u2+1)*a.v[j]+(u3-2*u2+u)*h*a.m[j]+(3*u2-2*u3)*b.v[j]+(u3-u2)*h*b.m[j];return o}}

// ---------- locomotion, written on top of the keys ----------
// speed in m/s; the planted foot moves back at exactly that speed, so it does not slide while the show moves the root
function gait(M,p,t,w,g){if(w<=0)return;const v=g.speed/M.leg,st=g.stance||.6,T=g.T||Math.min(1.1,1.25/Math.max(.6,v)+(g.run?.12:.3)),len=v*T*st;
 const add=(k,x)=>p[I[k]]+=x*w,set=(k,x)=>p[I[k]]+=(x-p[I[k]])*w;const ph=t/T;
 for(const s of[0,1]){const u=((ph+s*.5)%1+1)%1,a=s?"b":"a";let z,y,pt;if(u<st){z=len*(.5-u/st);y=0;pt=u>st*.7?(u/st-.7)*2.1:-.18*(1-u/st*5>0?1-u/st*5:0)}else{const k=(u-st)/(1-st);z=-len/2+len*sm(k);y=sin(k*PI)*(g.lift||.14)+(g.run?.1*sin(k*PI):0);pt=.63*(1-k)*(1-k)-.18*sm(k)}
  set(a+"z",z);set(a+"y",y);set(a+"p",pt);set(a+"x",(s?-1:1)*(g.width||.02))}
 const sw=sin(ph*2*PI+PI*.5*(1-st)*2),b=cos(ph*4*PI);add("hy",-(g.drop||.05)+.022*b*(g.run?-1.6:1));set("hw",-.16*sw*(g.hip||1));add("hr",.05*sin(ph*2*PI)*(g.roll||1));add("sw",.3*sw*(g.shoulder||1));add("sr",-.05*sin(ph*2*PI)*(g.roll||1));add("sp",(g.lean||.04));add("nw",-.1*sw);
 const A=g.arm===undefined?.38:g.arm;if(A){add("lz",A*sw);add("ly",Math.abs(A*sw)*.35+(g.run?.3:0));add("rz",-A*sw);add("ry",Math.abs(A*sw)*.35+(g.run?.3:0));if(g.run){set("fl",1);set("fr",1)}}}

// ---------- the 32 characters ----------
// st stance | br breath [rate, depth, sway, tail of quirk fn] | en entrance [travel, gait, keys] | ab ability | vi victory | hit reaction family
const W0={speed:1.78};
const C={
bengals:{st:["low",{hy:-.2,sp:.24}],br:[.5,.018,.10],q:(t,p,D)=>{p[I.fl]=.35+.25*sin(t*4*PI/D*2);p[I.fr]=.35+.25*sin(t*4*PI/D*2+1)},hit:"snap",
 en:["charge",{speed:6,run:1,lean:.35,lift:.2,arm:.5},[[0,"low"],[2.2,"low"],[2.7,"crouch",{az:.4,bz:-.4}],[3.4,"low"],[3.8,"inhale"],[4.1,"roar",{sp:.15,np:-.3}],[4.8,"roar",{sp:.15,np:-.3}],[5.5,"low"]]],
 ab:["Stripe Storm","slash",["#fb4f14","#ffffff"],[[0,"low"],[.45,"raiseR"],[.7,"slashR"],[.95,"raiseL",{hz:.1}],[1.15,"slashL"],[1.3,"raiseR",{ry:.95,hy:-.05}],[1.45,"slashR",{hy:-.34}],[1.8,"slashR",{hy:-.3}],[2.5,"low"]]],
 vi:[4,[[0,"low"],[.7,"inhale"],[1.1,"roar",{sp:-.1,np:-.35}],[1.9,"roar",{sp:-.12,np:-.4}],[2.5,"raiseR",{hy:-.08}],[2.75,"slashR",{hy:-.15}],[3.2,"~slashR",{hy:-.15}],[4,"low"]]]},
lions:{st:["stand",{hy:-.03,sp:-.08,np:.02,ax:.1,bx:-.1,lx:.45,ly:-.86,rx:-.45,ry:-.86,lo:.5,ro:.5,fl:.6,fr:.6}],br:[.28,.022,.03],hit:"proud",
 en:["walk",{speed:1.78,arm:.3,shoulder:1.2,lean:-.04},[[0,"stand"],[2.9,"stand"],[3.3,"hipsH"],[3.8,"inhale"],[4.05,"roar"],[4.8,"roar",{np:-.2}],[5.5,"stand"]]],
 ab:["Pride Roar","roar",["#0076b6","#d8b04a"],[[0,"stand"],[.8,"inhale",{hy:-.12,sp:-.36}],[1.05,"inhale",{hy:-.14,sp:-.4}],[1.2,"push",{lx:.75,rx:-.75,ly:-.4,ry:-.4,lz:.3,rz:.3,sp:.3,np:-.35}],[1.95,"push",{lx:.8,rx:-.8,ly:-.4,ry:-.4,lz:.3,rz:.3,sp:.34,np:-.4}],[2.6,"stand"]]],
 vi:[5,[[0,"hipsH"],[.9,"hipsH",{np:-.12}],[1.4,"fistR"],[2.2,"fistR",{ry:.99}],[2.8,"inhale"],[3.1,"roar",{np:-.35}],[4.1,"roar",{np:-.4}],[5,"hipsH"]]]},
panthers:{st:["low",{hy:-.3,az:.28,bz:-.26,sp:.34,np:-.38,lx:.42,rx:-.42,ly:-.72,ry:-.76}],br:[.36,.014,.16],q:(t,p,D)=>{p[I.nw]+=.3*sin(t*2*PI/D)},hit:"slip",
 en:["walk",{speed:1.78,arm:.15,lift:.1,shoulder:1.6,hip:1.5,width:-.04,drop:.12},[[0,"low"],[2.9,"low"],[3.35,"crouch"],[3.85,"crouch",{np:-.5}],[4.1,"roar",{hy:-.2,sp:.1,np:-.3}],[4.8,"roar",{hy:-.2,sp:.1,np:-.3}],[5.5,"low"]]],
 ab:["Midnight Pounce","slash",["#0085ca","#101820"],[[0,"low"],[.55,"crouch",{hy:-.52}],[.8,"crouch",{hy:-.54}],[1.05,"airUp",{hy:.35,sp:.25,lx:.5,ly:.6,lz:.3,rx:-.5,ry:.6,rz:.3,fl:.35,fr:.35}],[1.3,"airDn",{hy:.3,lx:.4,ly:.3,lz:.6,rx:-.4,ry:.3,rz:.6,fl:.35,fr:.35}],[1.45,"slam",{fl:.4,fr:.4,hy:-.36}],[1.85,"crouch"],[2.6,"low"]]],
 vi:[5,[[0,"low"],[.8,"low",{nw:.6,hw:.3}],[1.6,"low",{nw:-.6,hw:-.3}],[2.2,"crouch"],[2.6,"raiseR",{hy:-.05,ry:.95}],[3.6,"raiseR",{hy:-.05,ry:.9,np:-.3}],[4.2,"crouch"],[5,"low"]]]},
jaguars:{st:["guard",{hy:-.16,lx:.34,rx:-.34,ly:-.3,ry:-.3,fl:.35,fr:.35,lo:.6,ro:.6}],br:[1.1,.03,.07],hit:"snap",
 en:["charge",{speed:6,run:1,lean:.3,lift:.24,arm:.55},[[0,"stand"],[2.2,"stand"],[2.7,"land"],[3.1,"tuck",{hy:.6,spin:0}],[3.4,"land"],[3.9,"inhale"],[4.1,"roar",{hr:.1}],[4.8,"roar",{hr:-.1}],[5.5,"guard"]]],
 ab:["Canopy Cyclone","claw",["#006778","#d7a22a"],[[0,"guard"],[.45,"gather",{fl:.35,fr:.35}],[.75,"slashR",{spin:1.5,hz:0,az:0,bz:0,cf:1,hy:.1}],[1.0,"slashR",{spin:4.4,cf:1,hy:.22,hz:0,az:0,bz:0,lx:.9,ly:0}],[1.3,"slashR",{spin:6.283,hz:.05,ry:.2,rx:-.4}],[1.45,"slashR",{spin:6.283}],[1.8,"slashR",{spin:6.283,hy:-.2}],[2.5,"guard",{spin:6.283}]]],
 vi:[4,[[0,"guard"],[.5,"kneeL",{ly:.3,ry:-.2}],[1,"kneeR",{ry:.3,ly:-.2}],[1.5,"kneeL",{ly:.3,ry:-.2}],[2,"kneeR",{ry:.3,ly:-.2}],[2.5,"roar"],[3.3,"roar",{np:-.3}],[4,"guard"]]]},
bears:{st:["wide",{hy:-.12,sp:.12,lx:.55,ly:-.78,lz:.2,rx:-.55,ry:-.78,rz:.2,lo:.6,ro:.6,fl:.5,fr:.5}],br:[.3,.028,.09],hit:"absorb",
 en:["charge",{speed:6,run:1,lean:.42,lift:.16,arm:.6,roll:2.2,T:.62},[[0,"wide"],[2.2,"wide"],[2.7,"slam",{hy:-.42}],[3.2,"slam",{hy:-.4}],[3.85,"over",{hy:-.02}],[4.1,"roar",{ly:.2,ry:.2}],[4.8,"roar",{ly:.25,ry:.25,np:-.3}],[5.5,"wide"]]],
 ab:["Grindstone Slam","slam",["#c83803","#8a6a4a"],[[0,"wide"],[.7,"over",{hy:.02}],[1.15,"over",{hy:.04,sp:-.42,ap:.4,bp:.4}],[1.45,"slam",{hy:-.56}],[1.9,"slam",{hy:-.52}],[2.7,"wide"]]],
 vi:[3.6,[[0,"chestL"],[.3,"chestR"],[.6,"chestL"],[.9,"chestR"],[1.2,"chestL"],[1.6,"armsup",{fl:1,fr:1}],[2.6,"armsup",{fl:1,fr:1,np:-.35}],[3.2,"wide"],[3.6,"chestL"]]]},
chiefs:{st:["low",{hy:-.14,hp:.08,sp:.16,lx:.42,ly:-.76,lz:.25,rx:-.42,ry:-.8,rz:.18,np:-.18}],br:[.6,.018,.08],q:(t,p,D)=>{p[I.nr]+=.16*sm(sin(t*2*PI/D)*3-1.6)},hit:"snap",
 en:["charge",{speed:6,run:1,lean:.32,lift:.24,arm:.5},[[0,"stand"],[2.2,"stand"],[2.7,"land"],[3.4,"low"],[3.8,"howl",{np:-.2}],[4.1,"howl"],[4.8,"howl",{np:-.85}],[5.5,"low"]]],
 ab:["Arrowhead Howl","sonic",["#e31837","#ffb81c"],[[0,"low"],[.7,"crouch",{sp:.5}],[1.0,"inhale",{sp:-.35}],[1.2,"howl",{np:-.25,sp:.05,hz:.15,az:.35,bz:-.3}],[1.95,"howl",{np:-.35,sp:.08,hz:.18,az:.35,bz:-.3}],[2.6,"low"]]],
 vi:[4.5,[[0,"low"],[.8,"crouch"],[1.3,"howl"],[3.2,"howl",{np:-.9,sp:-.34}],[3.8,"low"],[4.5,"low"]]]},
browns:{st:["low",{hy:-.18,sp:.3,np:-.3,lx:.52,ly:-.68,lz:.25,rx:-.52,ry:-.68,rz:.25,lo:.85,ro:.85,fl:1,fr:1,az:.1,bz:-.1}],br:[1.6,.02,.05],hit:"absorb",
 en:["charge",{speed:6,run:1,lean:.45,lift:.16,arm:.6,T:.5},[[0,"low"],[2.2,"low"],[2.7,"land"],[3.1,"flexdown",{nr:.4}],[3.3,"flexdown",{nr:-.4}],[3.5,"flexdown",{nr:.4}],[3.8,"inhale"],[4.1,"flexdown",{hy:-.22}],[4.8,"flexdown",{hy:-.2}],[5.5,"low"]]],
 ab:["Bonecrusher Toss","proj",["#ff3c00","#e6cfa8"],[[0,"low"],[.7,"throwB"],[.95,"throwB",{ry:.6,rz:-.45}],[1.12,"throwF"],[1.45,"throwF",{hy:-.26}],[2.4,"low"]]],
 vi:[3.2,[[0,"flexdown"],[.4,"flexdown",{hy:-.05,ap:.5,bp:.5}],[.8,"flexdown"],[1.2,"flexdown",{hy:-.05,ap:.5,bp:.5}],[1.6,"flexdown"],[2.0,"howl",{np:-.4}],[2.7,"howl",{np:-.5}],[3.2,"flexdown"]]]},
dolphins:{st:["guard",{hy:-.16,hw:-.5,ax:.1,az:.3,bz:-.3,lx:.55,ly:-.35,lz:.35,rx:-.45,ry:-.55,rz:-.1,lo:.6,ro:.6,fl:.1,fr:.1,nw:.45}],br:[.45,.03,.14],hit:"flow",
 en:["drop",null,[[0,"dive",{hy:6}],[1.2,"dive",{hy:6}],[1.6,"tuck",{hy:3,tum:3.3}],[1.95,"airUp",{hy:.4,tum:6.283}],[2.05,"land",{tum:6.283,hy:-.48}],[2.7,"land",{tum:6.283}],[3.3,"hipsH",{tum:6.283}],[3.9,"wings",{tum:6.283}],[4.8,"wings",{tum:6.283,hr:.08}],[5.5,"guard",{tum:6.283}]]],
 ab:["Breaker Dive","dive",["#008e97","#fc4c02"],[[0,"guard"],[.45,"crouch"],[.8,"armsup",{cf:1,hy:.7,ap:1,bp:1}],[1.1,"dive",{hy:.85,tum:1.3,lx:.1,ly:.95,lz:.1,rx:-.1,ry:.95,rz:.1}],[1.45,"dive",{hy:.15,tum:1.5,lx:.1,ly:.95,lz:.1,rx:-.1,ry:.95,rz:.1}],[1.75,"tuck",{hy:-.2,tum:4.6}],[2.05,"land",{tum:6.283}],[2.7,"guard",{tum:6.283}]]],
 vi:[3.6,[[0,"guard"],[.5,"crouch"],[.85,"tuck",{hy:.7,tum:-2.6}],[1.1,"tuck",{hy:.65,tum:-4.6}],[1.4,"land",{tum:-6.283}],[2,"wings",{tum:-6.283}],[2.9,"wings",{tum:-6.283,hr:.1}],[3.6,"guard",{tum:-6.283}]]]},
broncos:{st:["stand",{hy:-.05,sp:.06,ax:.1,bx:-.1,lx:.42,ly:-.82,lz:.15,rx:-.42,ry:-.82,rz:.15,fl:1,fr:1,lo:.6,ro:.6}],br:[.4,.022,.05],q:(t,p,D)=>{const u=(t/D*2)%2,k=u<1?0:sm(sin((u-1)*PI*3)*1.4);p[I.by]+=.10*k;p[I.bz]+=.14*sin((u-1)*PI*6)*(u>1?1:0)*k;p[I.np]+=.12*k},hit:"absorb",
 en:["charge",{speed:6,run:1,lean:.28,lift:.3,arm:.5},[[0,"stand"],[2.2,"stand"],[2.7,"land"],[3.4,"stand"],[3.8,"rear",{hy:.0}],[4.1,"rear"],[4.6,"rear",{hy:.1}],[4.85,"land"],[5.5,"stand"]]],
 ab:["Mile High Stampede","charge",["#fb4f14","#0a2343"],[[0,"stand"],[.4,"crouch",{np:-.2}],[.6,"ram"],[1.35,"ram",{hp:.55}],[1.45,"ram",{hp:.6,hz:.15}],[1.75,"land"],[2.6,"stand"]],{speed:6,run:1,lift:.28,arm:0,lean:0},.55,1.4],
 vi:[3.8,[[0,"stand"],[.5,"crouch"],[.8,"rear"],[1.3,"rear",{ay:.35,by:.4,bz:.35}],[1.7,"land"],[2.1,"fistR"],[3.1,"fistR",{np:-.3}],[3.8,"stand"]]]},
colts:{st:["guard",{hy:-.08,sp:.06,lx:.3,ly:-.45,lz:.4,rx:-.3,ry:-.5,rz:.3,fl:.8,fr:.8}],br:[1.5,.02,.04],q:(t,p,D)=>{const w=t*2*PI/D*3;p[I.ay]+=.09*Math.max(0,sin(w));p[I.ap]+=.4*Math.max(0,sin(w));p[I.by]+=.09*Math.max(0,-sin(w));p[I.bp]+=.4*Math.max(0,-sin(w))},hit:"slip",
 en:["charge",{speed:6,run:1,lean:.22,lift:.34,arm:.7},[[0,"stand"],[2.2,"stand"],[2.7,"land",{hy:-.25}],[3.0,"kneeL"],[3.25,"kneeR"],[3.5,"kneeL"],[3.75,"stand"],[4.05,"armsup",{fl:1,fr:1}],[4.8,"armsup",{fl:1,fr:1}],[5.5,"guard"]]],
 ab:["Horseshoe Blitz","dash",["#003a8c","#ffffff"],[[0,"guard"],[.45,"kneel",{sp:.55,np:-.5}],[.62,"kneel",{sp:.6,np:-.5,hy:-.45}],[.75,"ram",{hy:-.12,hp:.3}],[1.3,"ram",{hy:-.12,hp:.3}],[1.45,"~throwF",{fl:1,fr:1}],[1.75,"~throwF",{fl:1,fr:1}],[2.5,"guard"]],{speed:7,run:1,lift:.36,arm:.7,lean:.1},.72,1.38],
 vi:[3.2,[[0,"kneeL"],[.4,"kneeR"],[.8,"kneeL"],[1.2,"kneeR"],[1.6,"fistR"],[2.4,"fistR"],[2.8,"kneeR"],[3.2,"kneeL"]]]},
bills:{st:["wide",{hy:-.16,sp:.34,np:-.1,lx:.6,ly:-.72,lz:.3,rx:-.6,ry:-.72,rz:.3,lo:.8,ro:.8,fl:1,fr:1}],br:[.34,.032,.07],q:(t,p,D)=>{p[I.np]+=.16*sm(sin(t*2*PI/D)*4-2.8)},hit:"absorb",
 en:["charge",{speed:6,run:1,lean:.55,lift:.14,arm:.45,roll:2,T:.56},[[0,"wide"],[2.2,"wide"],[2.7,"ram",{hz:-.1}],[3.3,"wide"],[3.8,"wide",{np:.5,sp:.45}],[4.1,"roar",{np:-.4}],[4.8,"roar",{np:-.45}],[5.5,"wide"]]],
 ab:["Lake Effect Stampede","charge",["#00338d","#dff2ff"],[[0,"wide"],[.35,"wide",{np:.5,by:.12}],[.6,"ram",{np:.35,sp:.6}],[1.35,"ram",{np:.4,sp:.65}],[1.45,"ram",{np:-.5,sp:.3,hy:-.15}],[1.8,"wide",{np:-.4}],[2.7,"wide"]],{speed:6,run:1,lift:.14,arm:0,lean:0,roll:2,T:.56},.55,1.4],
 vi:[3.6,[[0,"wide"],[.4,"wide",{np:.45}],[.8,"wide",{np:-.45}],[1.2,"wide",{np:.45}],[1.7,"flex"],[2.6,"flex",{hr:.08}],[3.1,"flex",{hr:-.08}],[3.6,"wide"]]]},
texans:{st:["hipsH",{hy:-.05,sp:-.02,ax:.16,bx:-.16,fl:.5,fr:.5}],br:[.3,.022,.06],hit:"proud",
 en:["walk",{speed:1.78,arm:.25,lean:.02,roll:1.8,width:.08,hip:1.3},[[0,"stand"],[2.9,"hipsH"],[3.6,"hipsH",{np:.2}],[3.95,"flex",{ly:.05,ry:.05}],[4.8,"flex",{np:-.3}],[5.5,"hipsH"]]],
 ab:["Bayou Gore","charge",["#c41230","#03202f"],[[0,"hipsH"],[.35,"crouch",{np:.2}],[.6,"ram",{np:.3}],[1.33,"ram",{np:.35}],[1.45,"ram",{np:-.65,sp:.15,hy:-.1}],[1.85,"wide",{np:-.5}],[2.7,"hipsH"]],{speed:6,run:1,lift:.2,arm:0,lean:0},.55,1.4],
 vi:[4,[[0,"hipsH"],[.6,"~fistR",{fl:.5}],[1.4,"~fistR",{fl:.5,hr:.08}],[2.0,"fistR",{fr:.5,hr:-.08}],[2.8,"fistR",{fr:.5}],[3.3,"bow",{hp:.2,sp:.2}],[4,"hipsH"]]]},
rams:{st:["wide",{hy:-.1,sp:.16,lx:.5,ly:-.72,lz:.28,rx:-.5,ry:-.72,rz:.28,fl:1,fr:1,lo:.7,ro:.7}],br:[.42,.022,.04],q:(t,p,D)=>{const w=t*2*PI/D;p[I.nr]+=.2*sin(w);p[I.np]+=.1*sin(2*w)},hit:"absorb",
 en:["charge",{speed:6,run:1,lean:.5,lift:.2,arm:.4},[[0,"wide"],[2.2,"wide"],[2.7,"ram",{np:.3}],[3.3,"wide"],[3.7,"wide",{np:-.4}],[3.95,"wide",{np:.5,sp:.5,hy:-.2}],[4.2,"flexdown",{np:-.5}],[4.8,"flex",{np:-.15}],[5.5,"wide"]]],
 ab:["Battering Ram","dash",["#003594","#ffa300"],[[0,"wide"],[.4,"crouch",{np:-.5,sp:.1}],[.6,"ram",{np:.5}],[1.25,"ram",{np:-.4,sp:.2}],[1.45,"ram",{np:.7,sp:.75,hz:.2}],[1.8,"ram",{np:.4,hz:.1}],[2.6,"wide"]],{speed:6,run:1,lift:.2,arm:0,lean:0},.55,1.36],
 vi:[3.6,[[0,"wide"],[.5,"wide",{np:-.4,sp:-.1}],[.8,"wide",{np:.5,sp:.45}],[1.2,"wide",{np:-.4,sp:-.1}],[1.5,"wide",{np:.5,sp:.45}],[2.1,"armsup",{fl:1,fr:1}],[3,"armsup",{fl:1,fr:1}],[3.6,"wide"]]]},
eagles:{st:["hipsH",{hy:-.06,sp:-.1,ly:-.68,ry:-.68,lx:.52,rx:-.52}],br:[.3,.02,.03],q:(t,p,D)=>{const u=t/D*4%1,i=Math.floor(t/D*4);p[I.nw]+=[.35,-.1,-.4,.1][i]*sm(u*6)*sm((1-u)*6)},hit:"flutter",
 en:["fly",null,[[0,"airUp",{hy:4.6}],[2.05,"airDn",{hy:.8}],[2.4,"airUp",{hy:.35}],[2.6,"land"],[3.2,"hipsH"],[3.8,"wingsDn"],[4.05,"wings"],[4.8,"wings",{np:-.2}],[5.5,"hipsH"]],1],
 ab:["Broad Street Dive","dive",["#a5acaf","#004c54"],[[0,"hipsH"],[.4,"crouch"],[.75,"wings",{cf:1,hy:.6,ap:1,bp:1,ly:.7,ry:.7}],[1.1,"dive",{hy:.85,tum:1.2}],[1.45,"airUp",{hy:.2,ay:.5,az:.6,by:.45,bz:.55,sp:-.1,tum:-.35,ly:.5,ry:.5}],[1.75,"land"],[2.6,"hipsH"]]],
 vi:[3.2,[[0,"wingsDn"],[.4,"wings",{ly:.7,ry:.7}],[.8,"wingsDn"],[1.2,"wings",{ly:.7,ry:.7}],[1.7,"wings",{np:-.35}],[2.6,"wings",{np:-.35,hr:.05}],[3.2,"wingsDn"]]]},
ravens:{st:["brood",{hy:-.08}],br:[.24,.018,.08],q:(t,p,D)=>{p[I.nr]+=.35*sm(sin(t*2*PI/D)*4-2.6);p[I.nw]+=.25*sin(t*2*PI/D)},hit:"flutter",
 en:["fly",null,[[0,"airUp",{hy:4.6}],[2.05,"airUp",{hy:.7}],[2.6,"land",{hy:-.5}],[3.3,"kneel"],[3.8,"brood"],[4.1,"wings",{sp:.1,np:.1}],[4.8,"wings",{sp:.05}],[5.5,"brood"]],1],
 ab:["Nevermore Murder","swarm",["#241773","#0b0b14"],[[0,"brood"],[.8,"brood",{hy:-.2,sp:.45,np:.3}],[1.0,"brood",{hy:-.22,sp:.5,np:.3}],[1.15,"wings",{hy:-.08,hz:.1,ly:.5,ry:.5,sp:-.2}],[1.45,"push",{lx:.55,rx:-.55,ly:.1,ry:.1,lz:.75,rz:.75}],[1.95,"push",{lx:.6,rx:-.6,ly:.15,ry:.15,lz:.72,rz:.72}],[2.7,"brood"]]],
 vi:[5,[[0,"brood"],[1.2,"brood",{np:-.2}],[2,"wings",{np:-.3}],[3,"wings",{np:-.35,hr:.05}],[3.8,"bow"],[4.3,"bow"],[5,"brood"]]]},
seahawks:{st:["guard",{hy:-.12,lx:.42,ly:-.4,lz:.35,rx:-.42,ry:-.45,rz:.2,lo:.7,ro:.7,fl:.5,fr:.5}],br:[.7,.022,.07],hit:"flutter",
 en:["fly",null,[[0,"airDn",{hy:4.6}],[1.7,"dive",{hy:1.6,tum:.8}],[2.3,"airUp",{hy:.5,tum:-.2}],[2.6,"land"],[3.3,"guard"],[3.85,"inhale"],[4.1,"wings",{sp:.05,np:-.3}],[4.8,"wings",{sp:.05,np:-.3}],[5.5,"guard"]],1],
 ab:["Puget Plunge","dive",["#69be28","#002244"],[[0,"guard"],[.4,"crouch"],[.75,"airUp",{hy:.7,ly:.5,ry:.5}],[1.05,"dive",{hy:.9,tum:1.5}],[1.45,"airUp",{hy:.15,ay:.35,az:.65,by:.4,bz:.6,tum:-.5}],[1.75,"land"],[2.6,"guard"]]],
 vi:[3.4,[[0,"guard"],[.5,"crouch"],[.8,"airUp",{hy:.5,spin:2}],[1.1,"airUp",{hy:.45,spin:4.6}],[1.4,"land",{spin:6.283}],[1.9,"fistL",{spin:6.283}],[2.8,"fistL",{spin:6.283}],[3.4,"guard",{spin:6.283}]]]},
falcons:{st:["guard",{hy:-.18,hw:-.45,sp:.2,lx:.3,ly:-.6,lz:.3,rx:-.38,ry:-.62,rz:-.12,fl:.6,fr:.6,nw:.4}],br:[.55,.014,.03],q:(t,p,D)=>{const u=t/D*5%1,i=Math.floor(t/D*5);p[I.nw]+=[.25,-.2,.1,-.3,.15][i]*sm(u*9)*sm((1-u)*9);p[I.nr]+=[.1,-.15,.2,0,-.1][i]*sm(u*9)*sm((1-u)*9)},hit:"flutter",
 en:["drop",null,[[0,"dive",{hy:6,tum:1.6}],[1.2,"dive",{hy:6,tum:1.6}],[1.85,"dive",{hy:.9,tum:1.4}],[2.0,"airUp",{hy:.1}],[2.08,"kneel",{hy:-.56}],[3.0,"kneel"],[3.7,"guard"],[4.0,"wings"],[4.8,"wings",{np:-.25}],[5.5,"guard"]]],
 ab:["Terminal Stoop","dive",["#a71930","#a5acaf"],[[0,"guard"],[.35,"crouch"],[.7,"wings",{cf:1,hy:.8,ap:1,bp:1}],[1.0,"dive",{hy:1.1,tum:1.9}],[1.3,"dive",{hy:.6,tum:1.5}],[1.45,"dive",{hy:.2,tum:.6,az:.6,bz:.55,ay:.3,by:.3}],[1.75,"kneel"],[2.6,"guard"]]],
 vi:[3.6,[[0,"guard"],[.5,"wings",{ly:.5,ry:.5}],[.9,"wingsDn"],[1.3,"point",{rx:-.3,ry:.85,rz:.2}],[2.4,"point",{rx:-.3,ry:.9,rz:.15,np:-.3}],[3,"wingsDn"],[3.6,"guard"]]]},
cardinals:{st:["guard",{hy:-.1}],br:[1.4,.02,.05],q:(t,p,D)=>{const w=t*2*PI/D*4;p[I.hy]+=.02*sin(w*2);p[I.hx]+=.05*sin(w);p[I.ap]+=.2;p[I.bp]+=.3;p[I.hr]+=.03*sin(w);p[I.ly]+=.04*sin(w*2);p[I.ry]+=.04*sin(w*2+1)},hit:"snap",
 en:["fly",null,[[0,"airUp",{hy:4.6}],[2.1,"airUp",{hy:.6}],[2.6,"land"],[3.0,"guard"],[3.2,"guard",{lz:.95,hw:.2}],[3.35,"guard"],[3.5,"guard",{rz:.95,rx:0,hw:.4,sw:.3}],[3.8,"guard"],[4.05,"armsup",{fl:1,fr:1}],[4.8,"armsup",{fl:1,fr:1}],[5.5,"guard"]],1],
 ab:["Redline Rush","dash",["#97233f","#ffb612"],[[0,"guard"],[.35,"crouch",{lx:.2,ly:-.2,lz:.4,rx:-.2,ry:-.2,rz:.4,fl:1,fr:1}],[.7,"guard",{sp:.3,hy:-.16}],[1.1,"guard",{lz:.97,ly:-.05,hw:.1,sw:-.2,fl:1}],[1.25,"guard",{rz:.6,rx:-.35,ry:-.35,hw:-.5,sw:-.3}],[1.45,"guard",{rx:.05,ry:.0,rz:.98,hw:.5,sw:.45,hz:.2,az:.45,bz:-.4,bp:.8}],[1.75,"guard",{rx:.05,ry:.0,rz:.9,hw:.5,sw:.45,hz:.2,az:.45,bz:-.4,bp:.8}],[2.4,"guard"]],{speed:6,run:1,lift:.16,arm:0,lean:0},.5,1.05],
 vi:[3.2,[[0,"guard"],[.3,"guard",{lz:.95}],[.5,"guard",{rz:.95,hw:.3}],[.7,"guard",{lz:.95}],[1,"armsup",{fl:1,fr:1}],[2.3,"armsup",{fl:1,fr:1,np:-.3}],[2.7,"flex"],[3.2,"guard"]]]},
cowboys:{st:["hipsH",{hy:-.05,hx:.04,hr:.06,sr:-.05,ax:.14,bx:-.1,bz:.1,fl:.55,fr:.55,bw:.45}],br:[.28,.016,.05],hit:"proud",
 en:["walk",{speed:1.78,arm:.2,roll:1.8,hip:1.4,width:.05,lean:-.03},[[0,"stand",{lx:.42,rx:-.42,ly:-.85,ry:-.85}],[2.9,"hipsH"],[3.4,"hatTip"],[3.8,"hatTip",{np:.32}],[4.1,"point",{ry:.05}],[4.8,"point",{ry:.05,np:-.05}],[5.5,"hipsH"]]],
 ab:["Lone Star Lasso","lasso",["#c9a468","#869397"],[[0,"hipsH"],[.35,"fistR",{fr:1,ly:-.6}],[1.0,"fistR",{fr:1}],[1.12,"throwF",{fr:1}],[1.45,"throwF",{fr:1,rx:-.1,ry:-.05,rz:.95}],[1.8,"gather",{rx:-.3,ry:-.4,rz:.3,lx:-.1,ly:-.35,lz:.5,fl:1,fr:1,sp:-.2,hz:-.15}],[2.6,"hipsH"]],0,0,0,(t,p)=>{const w=sm(t/.3)*sm((1.08-t)/.12),a=t*15;p[I.rx]+=.24*cos(a)*w;p[I.rz]+=.24*sin(a)*w;p[I.hr]+=.03*sin(a)*w}],
 vi:[4.4,[[0,"hipsH"],[.5,"point",{lx:.18,ly:-.05,lz:.95,lo:.3,fl:.75}],[1.1,"point",{lx:.3,ly:-.4,lz:.4,lo:.4,rx:-.3,ry:-.4,rz:.4,fl:.75}],[1.7,"point",{lx:.18,ly:-.05,lz:.95,lo:.3,fl:.75}],[2.4,"hatTip"],[2.9,"fistR",{fr:.6}],[3.6,"fistR",{fr:.6,rx:-.5}],[4.4,"hipsH"]]]},
vikings:{st:["wide",{hy:-.08,lx:.5,ly:-.68,lz:.18,rx:-.5,ry:-.68,rz:.18,lo:.8,ro:.8,fl:1,fr:1}],br:[.32,.028,.04],hit:"absorb",
 en:["walk",{speed:1.78,arm:.34,roll:1.8,lean:.05,width:.07},[[0,"wide"],[2.9,"wide"],[3.4,"chestR"],[3.65,"chestL"],[3.9,"inhale"],[4.1,"armsup",{fl:1,fr:1,np:-.3}],[4.8,"armsup",{fl:1,fr:1,np:-.35}],[5.5,"wide"]]],
 ab:["Skald's Axe","proj",["#4f2683","#ffc62f"],[[0,"wide"],[.6,"over",{lx:.1,rx:-.1}],[.95,"over",{lx:.1,rx:-.1,sp:-.42,hz:-.1}],[1.12,"throwF",{lx:.1,ly:-.2,lz:.8,lo:.4,hw:.1,sw:.1,nw:-.1}],[1.45,"throwF",{lx:.15,ly:-.5,lz:.7,lo:.4,hw:.1,sw:.1,nw:-.1}],[2.5,"wide"]]],
 vi:[4,[[0,"wide"],[.5,"clapB",{ly:.6,ry:.6,lx:.1,rx:-.1}],[.9,"clapA",{ly:.75,ry:.75,lx:.6,rx:-.6}],[1.5,"clapB",{ly:.75,ry:.75}],[1.9,"clapA",{ly:.75,ry:.75,lx:.6,rx:-.6}],[2.5,"clapB",{ly:.75,ry:.75}],[2.9,"flex"],[3.5,"flex",{np:-.3}],[4,"wide"]]]},
jets:{st:["stand",{hy:-.04,hr:.05,sr:-.04,bx:-.12,bw:.4,lx:.42,ly:-.6,lz:.03,lo:1,fl:.7,rx:-.34,ry:-.92,fr:.3}],br:[.4,.016,.04],hit:"slip",
 en:["fly",null,[[0,"airDn",{hy:4.6,ly:-.7,ry:-.7,lx:.5,rx:-.5}],[1.9,"airDn",{hy:1.2,tum:.2}],[2.3,"stand",{cf:1,hy:.4,ap:.8,bp:.8}],[2.6,"land",{hy:-.25}],[3.2,"stand"],[3.7,"salute"],[4.4,"salute"],[4.9,"fistR"],[5.5,"stand"]],0],
 ab:["Afterburner","dash",["#125740","#ffb050"],[[0,"stand"],[.45,"crouch",{lz:-.2,rz:-.2}],[.65,"dive",{hy:.3,tum:1.0,rx:-.15,ry:.95,rz:.1,fr:1}],[1.35,"dive",{hy:.3,tum:1.25,rx:-.15,ry:.97,rz:.1,fr:1}],[1.45,"dive",{hy:.25,tum:1.1,rx:-.1,ry:.97,rz:.15,fr:1}],[1.8,"tuck",{hy:.3,tum:.2}],[2.1,"land"],[2.7,"stand"]]],
 vi:[4,[[0,"stand"],[.5,"fistR"],[.8,"fistR",{ry:.6}],[1.1,"fistR"],[1.4,"fistR",{ry:.6}],[1.7,"fistR"],[2.4,"salute"],[3.3,"salute"],[4,"stand"]]]},
raiders:{st:["crossed",{hy:-.05,ax:.14,bx:-.12,hr:.04}],br:[.26,.018,.09],hit:"proud",
 en:["walk",{speed:1.78,arm:.24,roll:2.2,hip:1.3,lean:-.02},[[0,"stand"],[2.9,"hipsH"],[3.5,"hatTip",{sp:.25,np:.35}],[3.95,"wings",{lx:.95,rx:-.95,ly:0,ry:0,sp:-.15}],[4.8,"wings",{lx:.95,rx:-.95,ly:.05,ry:.05,sp:-.2,np:-.2}],[5.5,"crossed"]]],
 ab:["Black Hole Broadside","proj",["#a5acaf","#ff8a20"],[[0,"crossed"],[.5,"~point",{ly:.75,lz:.4}],[.95,"~point",{ly:.8,lz:.35,sp:-.1}],[1.12,"~point",{ly:-.05,lz:.98,sp:.2,hy:-.15}],[1.3,"~point",{ly:.1,lz:.9,sp:-.05,hz:-.08}],[1.8,"~point",{ly:0,lz:.95}],[2.6,"crossed"]]],
 vi:[4,[[0,"hipsH"],[.35,"kneeL",{lx:.42,ly:-.6,lz:.05,rx:-.4,ry:.4,rz:.1}],[.7,"hipsH"],[1.05,"kneeR",{lx:.42,ly:-.6,lz:.05,rx:-.4,ry:.4,rz:.1}],[1.4,"hipsH"],[1.75,"kneeL",{lx:.42,ly:-.6,lz:.05,rx:-.4,ry:.5,rz:.1}],[2.1,"bow"],[2.7,"bow"],[3.3,"fistR",{fr:.6}],[4,"hipsH"]]]},
packers:{st:["belly",{hy:-.05,ly:-.62,ry:-.62}],br:[.36,.026,.07],hit:"wobble",
 en:["walk",{speed:1.78,arm:.36,roll:2.4,lean:-.05,width:.08},[[0,"stand"],[2.9,"stand"],[3.3,"clapB"],[3.5,"clapA"],[3.7,"clapB"],[4.0,"armsup"],[4.8,"armsup",{hr:.06}],[5.5,"belly"]]],
 ab:["Big Wheel Bowl","proj",["#ffb612","#203731"],[[0,"belly"],[.6,"gather",{fl:0,fr:0}],[.92,"gather",{hw:-.8,rx:-.5,ry:-.6,rz:-.45,hy:-.3,sp:.35}],[1.12,"throwF",{ry:-.5,rz:.75,hy:-.36,sp:.5}],[1.45,"throwF",{ry:.1,rz:.8,hy:-.28}],[2.5,"belly"]]],
 vi:[3.6,[[0,"belly"],[.4,"belly",{hy:-.12}],[.7,"belly"],[1,"belly",{hy:-.12}],[1.4,"crouch"],[1.75,"armsup",{cf:1,hy:.45,ay:.2,by:.2,az:-.2,bz:-.2}],[2.1,"land"],[2.7,"armsup"],[3.6,"belly"]]]},
giants:{st:["wide",{hy:-.07,sp:.14,np:.1,lx:.5,ly:-.84,lz:.12,rx:-.5,ry:-.84,rz:.12,fl:.5,fr:.5}],br:[.2,.03,.05],hit:"absorb",
 en:["walk",{speed:1.78,arm:.3,roll:2.4,lift:.2,T:1.15,lean:.04,stance:.64},[[0,"wide"],[2.9,"wide"],[3.5,"wide",{np:.35,sp:.25}],[4.0,"flex"],[4.8,"flex",{np:-.2}],[5.5,"wide"]]],
 ab:["Skyscraper Stomp","quake",["#0b2265","#a71930"],[[0,"wide"],[.7,"wide",{by:.5,bz:.25,hr:-.1,hx:.1,lx:.8,ly:-.2,rx:-.8,ry:-.2,hy:-.02}],[1.15,"wide",{by:.62,bz:.3,hr:-.12,hx:.12,lx:.85,ly:0,rx:-.85,ry:0,hy:0}],[1.45,"land",{hy:-.32,bz:.2}],[1.95,"land",{hy:-.28,bz:.2}],[2.8,"wide"]]],
 vi:[5,[[0,"wide"],[.9,"flex"],[1.9,"flex",{sr:.12,nw:.5}],[2.8,"flex",{sr:-.12,nw:-.5}],[3.6,"flexdown"],[4.2,"flexdown"],[5,"wide"]]]},
"49ers":{st:["stand",{hy:-.12,hr:.05,sp:.16,np:-.12,ax:.12,bx:-.1,lx:.42,ly:-.58,lz:.08,lo:1,fl:.6,rx:-.34,ry:-.72,rz:.3,fr:.8}],br:[.5,.018,.08],hit:"wobble",
 en:["walk",{speed:1.78,arm:.36,roll:2.6,hip:1.4,lean:.1,T:.72,lift:.16},[[0,"stand",{hy:-.1}],[2.9,"stand",{hy:-.1}],[3.3,"hatTip"],[3.6,"kneeL"],[3.8,"kneeR"],[4.05,"fistR",{fr:.9}],[4.8,"fistR",{fr:.9,np:-.3}],[5.5,"stand",{hy:-.1,sp:.14}]]],
 ab:["Motherlode","proj",["#b3995d","#aa0000"],[[0,"stand"],[.45,"slam",{hy:-.4}],[.75,"over",{lx:.1,rx:-.1}],[.95,"over",{lx:.1,rx:-.1,sp:-.4}],[1.12,"throwF",{lx:0,ly:-.4,lz:.75,hw:.1,sw:.1,nw:0}],[1.45,"slam",{hy:-.3}],[2.5,"stand",{hy:-.12,sp:.16}]]],
 vi:[3.2,[[0,"hipsH"],[.4,"kneeL",{lx:.42,ly:-.6,lz:.05,rx:-.42,ry:-.6,rz:.05,lo:1,ro:1}],[.8,"hipsH",{hy:-.12}],[1.2,"kneeR",{lx:.42,ly:-.6,lz:.05,rx:-.42,ry:-.6,rz:.05,lo:1,ro:1}],[1.6,"hipsH",{hy:-.12}],[2,"clapB",{ly:.4,ry:.4}],[2.3,"armsup"],[2.8,"armsup"],[3.2,"hipsH"]]]},
patriots:{st:["stand",{hy:-.02,sp:-.07,ax:-.0,bx:.0,aw:.28,bw:.28,lx:.1,ly:-.55,lz:-.3,lo:.7,rx:-.32,ry:-.94,rz:.04,fl:.7,fr:.4}],br:[.26,.014,.02],hit:"proud",
 en:["walk",{speed:1.78,arm:.5,roll:.4,hip:.6,lift:.2,lean:-.03,stance:.58,T:.9},[[0,"stand"],[2.9,"stand"],[3.3,"salute"],[3.8,"salute"],[4.1,"point",{rx:-.62,ry:.12,rz:.62}],[4.8,"point",{rx:-.66,ry:.16,rz:.6}],[5.5,"stand",{sp:-.07}]]],
 ab:["Midnight Volley","smoke",["#c60c30","#002244"],[[0,"stand"],[.5,"kneel",{lx:.1,ly:-.1,lz:.75,rx:-.15,ry:-.12,rz:.35,ro:.7,lo:.3,fr:.9}],[1.05,"kneel",{lx:.1,ly:-.05,lz:.78,rx:-.15,ry:-.08,rz:.38,ro:.7,lo:.3,fr:.9}],[1.15,"kneel",{lx:.1,ly:.08,lz:.7,rx:-.15,ry:0,rz:.28,ro:.8,lo:.3,fr:1,sp:.12}],[1.6,"kneel",{lx:.1,ly:-.05,lz:.76,rx:-.15,ry:-.08,rz:.36,ro:.7,lo:.3,fr:.9}],[2.6,"stand",{sp:-.07}]]],
 vi:[4,[[0,"trumpet",{ry:.02,ly:.02,lx:-.25,rx:-.4,lz:.35,rz:.3}],[.5,"kneeL",{ly:.02,lx:-.25,rx:-.4,ry:.02,lz:.35,rz:.3}],[1,"trumpet",{ry:.02,ly:.02,lx:-.25,rx:-.4,lz:.35,rz:.3}],[1.5,"kneeR",{ly:.02,lx:-.25,rx:-.4,ry:.02,lz:.35,rz:.3}],[2,"trumpet",{ry:.02,ly:.02,lx:-.25,rx:-.4,lz:.35,rz:.3}],[2.5,"salute"],[3.4,"salute"],[4,"trumpet",{ry:.02,ly:.02,lx:-.25,rx:-.4,lz:.35,rz:.3}]]]},
saints:{st:["stand",{hy:-.04,sp:-.08,ax:.08,bx:-.08,lx:.4,ly:-.62,lz:.06,lo:1,fl:.8,rx:-.42,ry:-.86,rz:.1,fr:.8}],br:[.32,.016,.05],hit:"proud",
 en:["walk",{speed:1.78,arm:.32,roll:1.4,hip:1.7,shoulder:1.4,lean:-.04},[[0,"stand"],[2.9,"stand"],[3.4,"bow",{hp:.25,sp:.2}],[3.8,"trumpet",{sp:.1}],[4.1,"trumpet",{sp:-.25,np:-.3,ry:-.26,ly:-.29}],[4.8,"trumpet",{sp:-.28,np:-.35,ry:-.28,ly:-.31}],[5.5,"stand",{sp:-.08}]]],
 ab:["Hallelujah Blast","sonic",["#d3bc8d","#fff2c0"],[[0,"stand"],[.7,"trumpet",{sp:-.32,np:-.35,ry:-.28,ly:-.31,hy:0}],[1.0,"trumpet",{sp:-.36,np:-.35,ry:-.3,ly:-.33,hy:.0}],[1.15,"trumpet",{sp:.2,np:-.05,hz:.15,az:.4,bz:-.35,hy:-.18}],[1.95,"trumpet",{sp:.16,np:-.08,hz:.15,az:.4,bz:-.35,hy:-.16}],[2.7,"stand",{sp:-.08}]]],
 vi:[3.6,[[0,"trumpet",{hr:.08,hx:.06}],[.45,"trumpet",{hr:-.08,hx:-.06,ry:-.02,ly:-.05}],[.9,"trumpet",{hr:.08,hx:.06}],[1.35,"trumpet",{hr:-.08,hx:-.06,ry:-.02,ly:-.05}],[1.8,"trumpet",{sp:-.3,np:-.3,ry:-.28,ly:-.31}],[2.5,"trumpet",{sp:-.32,np:-.35,ry:-.3,ly:-.33}],[3,"fistR"],[3.6,"trumpet",{hr:.08,hx:.06}]]]},
buccaneers:{st:["hipsH",{hy:-.05,hr:-.07,sr:.07,hx:-.05,ax:.1,bx:-.14,az:.1,rx:-.3,ry:-.8,rz:.25,ro:.4,fr:1}],br:[.42,.018,.08],hit:"slip",
 en:["walk",{speed:1.78,arm:.36,hip:1.9,roll:1.4,lean:0},[[0,"stand"],[2.9,"hipsH"],[3.4,"bow"],[3.75,"bow"],[4.1,"fistR",{fr:.9}],[4.8,"fistR",{fr:.9,np:-.25}],[5.5,"hipsH"]]],
 ab:["Grapnel Swing","lasso",["#d50a0a","#ff7900"],[[0,"hipsH"],[.35,"raiseR",{fr:1}],[.95,"raiseR",{fr:1}],[1.12,"throwF",{fr:.6}],[1.45,"throwF",{fr:1,rz:.96,ry:0}],[1.8,"gather",{rx:-.3,ry:-.4,rz:.2,lx:-.1,ly:-.3,lz:.5,fl:1,fr:1,sp:-.25,hz:-.2}],[2.6,"hipsH"]],0,0,0,(t,p)=>{const w=sm(t/.3)*sm((1.05-t)/.12),a=t*14;p[I.ry]+=.22*cos(a)*w;p[I.rz]+=.3*sin(a)*w}],
 vi:[4,[[0,"hipsH"],[.5,"fistR",{fr:.9}],[1.2,"wings",{ly:.2,ry:.2,spin:0}],[1.6,"wings",{ly:.2,ry:.2,spin:3.14,ap:.4,bp:.4}],[2.0,"wings",{ly:.2,ry:.2,spin:6.283}],[2.6,"bow",{spin:6.283}],[3.2,"bow",{spin:6.283}],[4,"hipsH",{spin:6.283}]]]},
titans:{st:["wide",{hy:-.05,sp:-.08,lx:.55,ly:-.78,lz:.1,rx:-.55,ry:-.78,rz:.1,lo:.6,ro:.6,fl:1,fr:1}],br:[.22,.022,.02],hit:"stone",
 en:["drop",null,[[0,"armsup",{cf:1,hy:6}],[1.2,"armsup",{cf:1,hy:6}],[1.95,"land",{cf:1,hy:.4}],[2.05,"kneel",{hy:-.58}],[3.1,"kneel"],[3.7,"wide"],[4.05,"flex",{ly:.3,ry:.3}],[4.8,"flex",{ly:.32,ry:.32,np:-.2}],[5.5,"wide"]]],
 ab:["Olympus Falls","slam",["#4b92db","#eaffff"],[[0,"wide"],[.6,"crouch"],[.95,"over",{cf:1,hy:.55,ay:.25,by:.25,az:-.2,bz:-.2}],[1.2,"over",{cf:1,hy:.55,sp:-.45,ay:.3,by:.3,az:-.25,bz:-.25}],[1.45,"slam",{hy:-.55}],[2.0,"slam",{hy:-.52}],[2.9,"wide"]]],
 vi:[5,[[0,"wide"],[1,"flex"],[2,"flex",{np:-.2}],[2.8,"fistR"],[3.9,"fistR",{np:-.3}],[5,"wide"]]]},
commanders:{st:["stand",{hy:-.02,sp:-.08,ax:.07,bx:-.07,lx:.12,ly:-.6,lz:-.28,rx:-.12,ry:-.6,rz:-.28,lo:.6,ro:.6,fl:.7,fr:.7}],br:[.24,.014,.02],hit:"proud",
 en:["walk",{speed:1.78,arm:.3,roll:.6,hip:.6,lean:-.04,T:.95},[[0,"stand"],[2.9,"stand"],[3.3,"salute"],[3.8,"salute"],[4.05,"point",{ry:.12}],[4.8,"point",{ry:.12,sp:.08}],[5.5,"stand",{sp:-.08}]]],
 ab:["Order of Battle","smoke",["#5a1414","#ffb612"],[[0,"stand"],[.5,"fistR",{fr:0}],[.95,"fistR",{fr:0,sp:-.15}],[1.15,"point",{hz:.12,az:.35,bz:-.35,sp:.18,hy:-.18}],[1.9,"point",{hz:.12,az:.35,bz:-.35,sp:.2,hy:-.18}],[2.6,"stand",{sp:-.08}]]],
 vi:[4.4,[[0,"stand"],[.6,"salute"],[2,"salute"],[2.5,"stand",{sp:-.08}],[2.9,"fistR"],[3.2,"fistR",{ry:.6}],[3.5,"fistR"],[4.4,"stand"]]]},
chargers:{st:["guard",{hy:-.13,hw:-.4,lx:.45,ly:-.4,lz:.3,rx:-.5,ry:-.5,rz:.05,lo:.7,ro:.7,fl:0,fr:0,nw:.4}],br:[.9,.02,.05],q:(t,p,D)=>{const n=k=>sin(t*2*PI/D*k);const j=.012*n(47)*n(3)+.01*n(61)*n(5);p[I.lx]+=j*2;p[I.ry]+=j*2;p[I.nr]+=j*1.5;p[I.fl]+=.3+.3*n(9);p[I.fr]+=.3+.3*n(11)},hit:"snap",
 en:["drop",null,[[0,"armsup",{cf:1,hy:6}],[1.2,"armsup",{cf:1,hy:6}],[1.95,"tuck",{hy:.4}],[2.05,"kneel",{hy:-.56}],[2.9,"kneel"],[3.6,"guard"],[3.95,"~fistR",{fl:.6}],[4.4,"fistR",{fr:.6}],[4.8,"beamOut",{hy:-.12}],[5.5,"guard"]]],
 ab:["Bolt From The Blue","beam",["#0080c6","#ffc20e"],[[0,"guard"],[.5,"over",{fl:0,fr:0}],[.95,"over",{fl:0,fr:0,hy:.02,ap:.4,bp:.4}],[1.12,"push"],[1.45,"push"],[1.95,"push",{hz:.12}],[2.6,"guard"]]],
 vi:[3.4,[[0,"guard"],[.45,"fistR",{fr:.6}],[.9,"~fistR",{fl:.6}],[1.35,"fistR",{fr:.6}],[1.8,"beamOut",{hy:-.1,np:-.3}],[2.7,"armsup"],[3.4,"guard"]]]},
steelers:{st:["wide",{hy:-.08,lx:.6,ly:-.78,lz:.14,rx:-.6,ry:-.78,rz:.14,lo:.8,ro:.8,fl:.7,fr:.7}],br:[.5,.012,0],q:(t,p,D)=>{const st=x=>{const u=x%1;return Math.floor(x)+sm(u*5)};const k=st(t/D*4)*PI/2;p[I.nw]+=.4*sin(k);p[I.sw]+=.1*sin(k)},hit:"clank",
 en:["walk",{speed:1.78,arm:.24,roll:1.6,lift:.17,stance:.66,T:.9,width:.06},[[0,"wide"],[2.9,"wide"],[3.25,"flex",{ly:-.2,ry:-.2}],[3.4,"flex",{ly:-.2,ry:-.2}],[3.85,"beamOut"],[4.05,"flex"],[4.8,"flex"],[5.5,"wide"]]],
 ab:["Blast Furnace","beam",["#ffb612","#ff6a10"],[[0,"wide"],[.5,"crouch",{sp:.3,np:-.2}],[.98,"crouch",{sp:.35,np:-.2}],[1.12,"beamOut"],[2.0,"beamOut",{sp:-.1}],[2.7,"wide"]]],
 vi:[4,[[0,"wide"],[.3,"flex"],[.9,"flex"],[1.2,"~fistR"],[1.7,"~fistR"],[2,"fistR"],[2.5,"fistR"],[2.8,"flex"],[3.5,"flex"],[4,"wide"]]]}
};
// ---------- impact reactions: [spine pitch, twist, roll, head pitch, head twist, hips back, knees, arms out, wobble, duration] ----------
const HIT={snap:[-.2,.35,.08,-.35,.55,-.08,.06,.15,10,.55],slip:[.12,.5,.22,.1,.4,-.05,.16,.1,7,.55],proud:[-.12,.2,.03,-.2,.35,-.05,.03,.05,6,.5],absorb:[-.08,.14,.04,-.12,.2,-.04,.08,.1,5,.6],flutter:[-.22,.25,.12,-.3,.5,-.1,.08,.7,13,.65],flow:[-.3,.2,.2,-.2,.3,-.1,.12,.4,6,.7],wobble:[-.18,.3,.2,-.3,.4,-.07,.1,.5,9,.75],stone:[-.05,.08,.02,-.08,.12,-.03,.03,.02,4,.5],clank:[-.1,.25,.0,-.12,.6,-.04,.04,.2,22,.6]};
function hits(M,c,st){const h=HIT[c.hit||"snap"],mk=(k,dur)=>({dur,sample(t,out){const p=new Float32Array(st),u=Math.max(0,t),a=u<.07?sm(u/.07):Math.exp(-(u-.07)*(k>1?3.2:6.5))*sm((dur-u)/.15),w=a*k,j=cos(Math.max(0,u-.07)*h[8]);
  p[I.sp]+=h[0]*w*(k>1&&u>.3?j:1);p[I.sw]+=h[1]*w;p[I.sr]+=h[2]*w*j;p[I.np]+=h[3]*w*j;p[I.nw]+=h[4]*w;p[I.nr]+=h[2]*w*j;p[I.hz]+=h[5]*w;p[I.hy]-=h[6]*w;p[I.lx]+=h[7]*w;p[I.rx]-=h[7]*w;p[I.ly]+=h[7]*w*.7;p[I.ry]+=h[7]*w*.7;p[I.hw]+=h[1]*.4*w;p[I.bz]-=(k>1?.2:0)*sm(u/.18)*sm((dur-u)/.35);p[I.by]+=(k>1?.06:0)*sin(PI*cl(u/.18,0,1));return solve(M,p,out)},mood:()=>["hurt",1]});return{hitLight:mk(1,h[9]),hitHeavy:mk(1.75,h[9]+.55)}}

GB.mascotAbility=id=>{const a=C[id]&&C[id].ab;return a?{name:a[0],kind:a[1],colors:a[2],contact:1.45}:null};
GB.mascotClips=(id,R)=>{const c=C[id];if(!c)return{};const M=measure(R),st=pose(c.st[0],c.st[1]),p=new Float32Array(N),fist=tr=>t=>{const q=tr(t,new Float32Array(N));return[cl(q[I.fl],0,1),cl(q[I.fr],0,1)]};
 const br=(t,p,D,k=1)=>{const n=Math.max(1,Math.round(c.br[0]*D)),w=t*2*PI/D*n;p[I.sp]-=c.br[1]*1.6*sin(w)*k;p[I.hy]+=c.br[1]*.5*sin(w-.5)*k-.005;p[I.ly]+=c.br[1]*sin(w)*k;p[I.ry]+=c.br[1]*sin(w)*k;p[I.np]+=c.br[1]*1.1*sin(w-.7)*k;const s=t*2*PI/D;p[I.hx]+=c.br[2]*.35*sin(s)*k;p[I.hr]+=c.br[2]*.22*sin(s)*k;p[I.sr]-=c.br[2]*.3*sin(s-.3)*k;p[I.hw]+=c.br[2]*.3*sin(s+1)*k};
 const bas=k=>k.map(([t,n,o])=>[t,n,o]);const home=k=>{const l=k[k.length-1];l[1]="=";l[2]=Object.assign({},l[2]&&l[2].spin?{spin:l[2].spin}:0,l[2]&&l[2].tum?{tum:l[2].tum}:0);return k};
 const D=c.br[0]>1?4:c.br[0]<.27?8:6,out={idle:{dur:D,loop:true,sample(t,o){t=((t%D)+D)%D;p.set(st);br(t,p,D);c.q&&c.q(t,p,D);return solve(M,p,o)},mood:()=>["neutral",1],fist:t=>{const q=new Float32Array(st);c.q&&c.q(t%D,q,D);return[cl(q[I.fl],0,1),cl(q[I.fr],0,1)]}}};
 // entrance: arrives with the show's root motion, then a hero moment on the roar cue at 4 s
 const [tv,g,ek,flap]=c.en,E=track(home(bas(ek)),st),t1=tv==="walk"?2.55:2.25;
 out.entrance={dur:5.5,travel:tv,sample(t,o){t=cl(t,0,5.5);E(t,p);if(g)gait(M,p,t,sm((t1+.25-t)/.3),g);
   if(flap){const w=sm((2.5-t)/.3),a=t*13;p[I.ly]+=.55*sin(a)*w;p[I.ry]+=.55*sin(a)*w;p[I.lz]-=.12*cos(a)*w;p[I.rz]-=.12*cos(a)*w;p[I.hy]-=.05*sin(a)*w}
   br(t,p,5.5,sm((t-2.7)/.5));if(t>3.95&&t<5)p[I.nr]+=.02*sin(t*41)*sm((t-3.95)/.1)*sm((5-t)/.2);return solve(M,p,o)},mood:t=>t>3.85&&t<5?["roar",1]:["angry",1],fist:fist(E)};
 const A=c.ab,at=track([[0,"=",{}]].concat(home(bas(A[3])).slice(1)),st),ad=A[3][A[3].length-1][0];
 out.ability={dur:ad,contact:1.45,sample(t,o){t=cl(t,0,ad);at(t,p);if(A[4])gait(M,p,t,sm((t-A[5])/.12)*sm((A[6]-t)/.1),A[4]);if(A[7])A[7](t,p);if(t<1.12&&t>.5){const w=.008*sm((t-.5)/.4);p[I.ly]+=w*sin(t*55);p[I.ry]+=w*sin(t*61+1)}return solve(M,p,o)},mood:t=>t>1.0&&t<1.9?["roar",1]:["angry",1],fist:fist(at)};
 const v=c.vi,vt=track(bas(v[1]),st,true);out.victory={dur:v[0],loop:true,sample(t,o){t=((t%v[0])+v[0])%v[0];vt(t,p);br(t,p,v[0],.7);return solve(M,p,o)},mood:t=>["win",1],fist:fist(vt)};
 Object.assign(out,hits(M,c,st));
 for(const k of["entrance","idle","ability","victory"]){const q=out[k],f=q.sample;q.sample=(t,o)=>{const u=q.loop?((t%q.dur)+q.dur)%q.dur:t;R._clipFist=q.fist(u);return f(t,o)}}
 return out};
GB.mascotClips.ids=Object.keys(C);GB.mascotClips.POSE=POSE;
})();
