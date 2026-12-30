// cine-cam.js: the showdown's camera direction. A shot list is cut to the event timeline, and each shot is a
// formula of the clock that follows smoothed fighter positions, so the camera never lags, jumps or drifts when
// the show is paused, scrubbed or replayed. Fight shots stay on one side of the fighters so left stays left.
{
const TH=window.THREE,GB=window.GB;
if(TH){
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,f)=>a+(b-a)*f,sm=f=>{f=cl(f,0,1);return f*f*(3-2*f)},V=()=>new TH.Vector3();
function create(TL,CH,rigs){
 const shots=[],T=s=>TL.t2(s),H=Math.max(rigs[0].height,rigs[1].height),hk=H/2.6;
 const add=(t0,type,o={})=>{shots.push({t0,type,...o})};
 for(const e of TL.ev){const t=e.t0,s=e.s0;
  if(e.k==="open")add(t,"crane",{e});
  else if(e.k==="introA"||e.k==="introB"){add(t,"lead",{e,i:e.i});add(t+2.35,"hero",{e,i:e.i,blend:.7});add(t+3.75,"close",{e,i:e.i});add(t+5.05,"stand",{e,i:e.i})}
  else if(e.k==="face"){add(t,"duo",{e});add(t+1.95,"ots",{e,i:1});add(t+3.15,"ots",{e,i:0})}
  else if(e.k==="tape")add(t,"tape",{e});
  else if(e.k==="round"){add(t,"arc",{e,r:e.r})}
  else if(e.k==="deciderIn")add(t,"rise",{e});
  else if(e.k==="x"){
   const ab=CH.fx.find(q=>q.k==="ability"&&q.s0>=s&&q.s0<s+e.sd),v=(e.kx+e.r*2)%4;
   const first=e.kx===0;
   if(!first&&v===1&&!ab&&e.type!=="clash")add(t,"shoulder",{e,i:e.chip&&e.chip.s<e.at?1-e.a:e.a});
   if(first)add(t,"side",{e,v,blend:.9});else if(v===1&&!ab&&e.type!=="clash")add(T(s+.95),"side",{e,v,blend:.6});else add(t,"side",{e,v,blend:.8});
   if(ab){add(T(ab.s0+.12),"cast",{e,i:ab.a,fin:e.final});add(T(ab.rel-.06),"flight",{e,i:ab.a,ab})}
   if(e.last&&e.type!=="clash")add(T(s+e.at+.03),"drop",{e,i:1-e.a,blend:.55});
   else if(e.down&&ab)add(T(s+e.at+.75),"side",{e,v,blend:.9});
  }else if(e.k==="rend"){if(e.w>=0)add(t+.35,"victor",{e,i:e.w});else add(t+.35,"wide",{e})}
  else if(e.k==="replay")add(t,e.x.type==="clash"?"replayW":"replay",{e});
  else if(e.k==="winner"){add(t,"champ",{e,i:e.draw?-1:e.w})}
  else if(e.k==="cele"){add(t,"party",{e,i:e.draw?-1:e.w})}
  else if(e.k==="stats")add(t,"stats",{e});
 }
 shots.sort((a,b)=>a.t0-b.t0);shots.forEach((q,k)=>{q.t1=k+1<shots.length?shots[k+1].t0:TL.TOT});
 // smoothed positions: an average over a short window of story time, inside the current take
 const o={},A=V(),B=V(),C=V(),U=V(),N=V(),W=V(),cuts=[-1,...CH.tr[0].k.concat(CH.tr[1].k).filter(k=>k.cut&&!k.soft).map(k=>k.s)].sort((a,b)=>a-b);
 const take=s=>{let lo=0,hi=TL.S;for(const c of cuts){if(c<=s+1e-4)lo=Math.max(lo,c);else{hi=c-1e-3;break}}return[lo,hi]};
 const at=(i,s,out,win=.42)=>{const [lo,hi]=take(s);out.set(0,0,0);for(let k=-3;k<=3;k++){CH.world(i,cl(s+k*win/3,lo,hi),o);out.x+=o.x;out.z+=o.z}out.multiplyScalar(1/7);return out};
 const UP=GB.cineRig.I.up,upOf=(i,s)=>{const K=CH.tr[i];return Math.max(0,K.ch(K.idx(s),s,UP,"p","m"))*rigs[i].leg};
 const yawOf=(i,s)=>CH.world(i,s,o).yaw;
 function shot(q,t,s,P,L,calm){
  let f=cl((t-q.t0)/(q.t1-q.t0),0,1),fov=36,roll=0;const m=calm?.5:f,e=q.e,z=sm(f);
  at(0,s,A);at(1,s,B);C.copy(A).add(B).multiplyScalar(.5);U.copy(B).sub(A);const sep=Math.max(.6,U.length());if(sep<30)U.multiplyScalar(1/sep);else U.set(1,0,0);N.set(-U.z,0,U.x);if(N.z<0)N.negate();
  const subj=q.i>=0?(q.i?B:A):C,oth=q.i>=0?(q.i?A:B):C,h=q.i>=0?rigs[q.i].height:H,dir=q.i?-1:1;   // dir: +1 when facing right
  switch(q.type){
   case"crane":{const a=lerp(-1.15,.22,sm(m)),r=lerp(25,12.4,sm(m));P.set(Math.sin(a)*r,lerp(13.5,2.6,sm(m)),Math.cos(a)*r);L.set(0,lerp(3.6,3.0,m),0);fov=lerp(52,44,m);break}
   case"lead":{const y=yawOf(q.i,s),fx=Math.sin(y),fz=Math.cos(y),d=lerp(4.6,3.9,m)*hk;P.set(subj.x+dir*d,.85+.25*m,subj.z+lerp(2.5,1.5,m)*hk);L.set(subj.x,h*.55+upOf(q.i,s)*.92,subj.z);P.y+=upOf(q.i,s)*.25;fov=40;break}
   case"hero":{const a=(q.i?.32:-.32)*(1-m*.6);P.set(subj.x-dir*-1.1+Math.sin(a)*.8,lerp(.75,1.05,m),subj.z+4.3*hk);L.set(subj.x+dir*.2,h*.56,subj.z);fov=37;break}
   case"close":P.set(subj.x+dir*lerp(.95,.7,m)*hk,h*.8,subj.z+lerp(2.35,2.05,m)*hk);L.set(subj.x+dir*.12,h*.8,subj.z);fov=33;break;
   case"stand":P.set(subj.x+dir*lerp(1.5,1.1,m),lerp(.95,1.15,m),subj.z+lerp(4.7,5.2,m)*hk);L.set(subj.x+dir*.85,h*.52,subj.z);fov=38;break;
   case"duo":P.set(lerp(.9,.15,sm(m)),lerp(1.9,1.45,m),lerp(8.6,5.6,sm(m))*hk);L.set(0,H*.6,0);fov=36;break;
   case"ots":{const near=oth,k=q.i?-1:1;P.copy(near).addScaledVector(U,k*lerp(1.0,.85,m)*hk).addScaledVector(N,lerp(2.2,1.95,m)*hk);P.y=h*.84;L.copy(subj).lerp(near,.24);L.y=h*.74;fov=33;break}
   case"tape":P.set(0,1.75,lerp(9.4,8.7,m)*hk);L.set(0,H*.53,0);fov=36;break;
   case"arc":{const a=lerp(q.r%2?-.95:.95,q.r%2?-.16:.16,sm(m)),r=lerp(11.4,8.8,sm(m));P.set(C.x+Math.sin(a)*r,lerp(4.6,2.0,sm(m)),C.z+Math.cos(a)*r);L.set(C.x,H*.5,C.z);fov=38;break}
   case"rise":{const a=lerp(-.9,.12,sm(m)),r=lerp(6.4,9.4,sm(m));P.set(C.x+Math.sin(a)*r,lerp(.6,2.3,sm(m)),C.z+Math.cos(a)*r);L.set(C.x,lerp(H*.62,H*.48,m),C.z);fov=40;break}
   case"side":{const a=[lerp(-.2,.1,m),lerp(.24,.02,m),lerp(.12,-.2,m),lerp(-.05,.28,m)][q.v],d=(Math.max(2.4,sep)*1.02+[3.9,3.5,3.3,3.9][q.v])*hk;W.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(U,Math.sin(a));P.copy(C).addScaledVector(W,d);P.y=[1.65,1.45,.95,2.1][q.v]*hk;L.set(C.x,H*[.5,.5,.53,.46][q.v],C.z);fov=38;break}
   case"shoulder":P.copy(subj).addScaledVector(U,-dir*lerp(1.75,1.55,m)*hk).addScaledVector(N,lerp(1.25,1.5,m)*hk);P.y=h*.86;L.copy(oth).lerp(subj,.12);L.y=(q.i?rigs[0]:rigs[1]).height*.6;fov=42;break;
   case"cast":P.copy(subj).addScaledVector(U,dir*lerp(2.9,2.5,m)*hk).addScaledVector(N,lerp(3.6,3.1,m)*hk);P.y=lerp(.9,1.1,m)*hk;L.set(subj.x,h*.6,subj.z);fov=42;break;
   case"flight":{const a=-dir*lerp(.42,.05,m),d=(sep*.98+4.1)*hk;W.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(U,Math.sin(a));P.copy(C).addScaledVector(W,d);P.y=1.45*hk;L.set(C.x,H*.5,C.z);fov=39;break}
   case"drop":{const a=dir*lerp(.15,-.35,m);W.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(U,Math.sin(a));C.lerp(subj,.12);P.copy(C).addScaledVector(W,Math.max(lerp(6.6,5.8,m)*hk,sep*.95+3.4*hk));P.y=lerp(1.2,.95,m)*hk;L.set(C.x,H*.42,C.z);fov=39;break}
   case"victor":{const a=(q.i?-1:1)*lerp(.15,.5,m);P.set(subj.x+Math.sin(a)*4.9*hk,.95,subj.z+Math.cos(a)*4.9*hk);L.set(subj.x+dir*.35,h*.56,subj.z);fov=39;break}
   case"wide":P.set(lerp(-1,1,m),3,9.5);L.set(0,1,0);fov=40;break;
   case"replay":{ // low behind the attacker, sweeping round to the front of the hit, from the far side of the live angle
    const w=q.e.x.a,X=w?B:A,Y=w?A:B,dr=w?-1:1,a=lerp(-1.05,.3,sm(m));P.copy(X).lerp(Y,.55);C.copy(P);const wide=Math.max(0,sep-2.6)*.8;W.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(U,Math.sin(a)*dr);P.addScaledVector(W,lerp(4.8,5.2,m)*hk+wide);P.y=lerp(1.9,.8,sm(m))*hk;L.set(C.x,H*.52,C.z);fov=lerp(42,38,m);break}
   case"replayW":{const a=lerp(-.8,.6,sm(m));W.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(U,Math.sin(a));P.copy(C).addScaledVector(W,5.6*hk);P.y=1.1;L.set(C.x,H*.55,C.z);fov=38;break}
   case"champ":P.set(subj.x*.4+lerp(-.9,.3,m),lerp(.65,1.15,m),lerp(6.6,4.9,sm(m))*(q.i<0?1.25:1)*hk);L.set(subj.x*(q.i<0?0:1),h*.62,0);fov=39;break;
   case"party":{const a=lerp(.38,-.38,sm(m));P.set(Math.sin(a)*5.9*hk,lerp(1.1,1.9,m),.4+Math.cos(a)*5.9*hk*(q.i<0?1.2:1));L.set(0,h*.58,.2);fov=39;break}
   case"stats":{const a=lerp(-.5,.5,m);P.set(Math.sin(a)*13.2,lerp(3.4,4.6,m),Math.cos(a)*13.2);L.set(0,2.6,0);fov=44;break}
  }
  return{fov,roll};
 }
 const p2=V(),l2=V(),n1=V(),R={p:V(),l:V(),fov:36,type:""};
 // shocks: impacts strong enough to nudge the camera, as [story time, size]
 const shocks=CH.fx.filter(q=>q.k==="impact"&&q.tier>1).map(q=>[q.s,[0,0,.018,.03,.045][q.tier]]);
 function view(t,s,calm){
  let i=0;for(let k=0;k<shots.length;k++)if(shots[k].t0<=t)i=k;const q=shots[i];let r=shot(q,t,s,R.p,R.l,calm);R.fov=r.fov;R.type=q.type;R.cut=t-q.t0;
  if(q.blend&&i&&!calm&&t-q.t0<q.blend){const u=sm((t-q.t0)/q.blend),r2=shot(shots[i-1],t,s,p2,l2,calm);R.p.lerp(p2,1-u);R.l.lerp(l2,1-u);R.fov=lerp(r2.fov,R.fov,u)}
  // the camera operator's breathing, and a small damped nudge on heavy hits only
  if(!calm){const k=R.p.distanceTo(R.l)*.0016;R.l.x+=Math.sin(t*.9)*k*1.6;R.l.y+=Math.sin(t*1.27+1)*k*1.2;
   for(const [a,z] of shocks){const u=s-a;if(u>0&&u<.5){const w=Math.exp(-u*9)*z;R.p.y+=Math.sin(u*52)*w;R.l.y+=Math.sin(u*52+.6)*w*1.2;R.l.x+=Math.cos(u*41)*w*.7}}}
  R.p.y=Math.max(.35,R.p.y);const rr=Math.hypot(R.p.x,R.p.z);if(rr>13.4&&R.p.y<6){R.p.x*=13.4/rr;R.p.z*=13.4/rr}
  return R;
 }
 return{view,shots,at};
}
GB.cineCam={create};
}
}
