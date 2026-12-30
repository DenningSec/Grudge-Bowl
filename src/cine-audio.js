// cine-audio.js: sound for the showdown, all synthesized in the browser, so every sound is original.
// Impacts, footsteps, charges and crowd reactions are cued by the same timeline that drives the picture, and a
// simple drum, bass and pad score follows the scene. Volumes come from the game's settings.
{
let _sd=77;const rndA=()=>{_sd=(_sd*1103515245+12345)%2147483648;return _sd/2147483648};   // own noise source: never touches Math.random
const GB=window.GB;let ac=null,bus,mus,buf;
const cfg=(k,d)=>{const v=GB.cfg.get(k);return v===undefined?d:v};
function ensure(){const a=GB.audio&&GB.audio.ensure();if(!a)return null;if(ac!==a){ac=a;const comp=ac.createDynamicsCompressor();comp.threshold.value=-12;comp.ratio.value=5;comp.connect(ac.destination);bus=ac.createGain();mus=ac.createGain();bus.connect(comp);mus.connect(comp);
  const n=ac.sampleRate*2;buf=ac.createBuffer(1,n,ac.sampleRate);const d=buf.getChannelData(0);let l=0;for(let i=0;i<n;i++){const w=rndA()*2-1;l=.9*l+.1*w;d[i]=w*.35+l*1.4}levels()}return ac}
function levels(){if(!ac)return;const m=cfg("muted",false)?0:cfg("master",.8),t=ac.currentTime;bus.gain.setTargetAtTime(m*cfg("sfx",.9),t,.05);mus.gain.setTargetAtTime(m*cfg("music",.55)*.8,t,.05)}
GB.cfg.on(k=>{if(["muted","master","sfx","music"].includes(k))levels()});
const gain=(t,a,p,d,to)=>{const g=ac.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,p),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);g.connect(to||bus);return g};
function osc(ty,f,t,a,d,p,f2,to){const o=ac.createOscillator();o.type=ty;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+a+d);o.connect(gain(t,a,p,d,to));o.start(t);o.stop(t+a+d+.05)}
function nz(ty,f,q,t,a,d,p,f2,to){const s=ac.createBufferSource(),b=ac.createBiquadFilter();s.buffer=buf;s.loop=true;b.type=ty;b.Q.value=q;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);s.connect(b);b.connect(gain(t,a,p,d,to));s.start(t,rndA()*1.5);s.stop(t+a+d+.05)}
const S={
 step(t,v,l){nz("lowpass",l?300:520,.8,t,.004,.07,.3*v);osc("sine",l?70:95,t,.003,.06,.22*v,50)},
 whoosh(t,v){nz("bandpass",380,1.6,t,.09,.13,.3*v,1900)},
 hit(t,v){osc("sine",150-30*v,t,.002,.13+.16*v,.75*Math.min(1.1,v),42);nz("lowpass",900+500*v,.7,t,.002,.07+.05*v,.6*v,240);nz("highpass",2600,.7,t,.001,.03,.22*v);if(v>.95){osc("sine",62,t,.004,.7,.7,27);nz("lowpass",260,.6,t+.02,.02,.6,.4*v,70)}},
 block(t){nz("bandpass",850,2.2,t,.002,.07,.55,480);osc("triangle",210,t,.002,.08,.3,120)},
 bodyfall(t,v){osc("sine",85,t,.004,.28,.7*v+.15,34);nz("lowpass",380,.7,t,.004,.2,.5*v+.1,120);nz("bandpass",1400,1,t+.05,.03,.22,.08)},
 slam(t){osc("sine",70,t,.004,.8,.95,24);nz("lowpass",420,.7,t,.004,.5,.7,80)},
 clang(t){for(const [f,p] of[[412,.16],[1033,.12],[1717,.08],[2630,.05]])osc("triangle",f,t,.002,.55,p,f*.985);S.hit(t,.8)},
 slosh(t){S.hit(t,.7);nz("bandpass",900,.9,t+.02,.03,.5,.45,260);nz("highpass",2400,.6,t+.1,.05,.45,.1)},
 charge(t,v,l){const d=l?1.6:1.05;osc("sawtooth",70,t,d*.9,.15,.09,420);osc("sine",140,t,d*.9,.12,.16,840);nz("bandpass",300,3,t,d*.9,.12,.28,3000)},
 release(t){nz("bandpass",2400,1,t,.006,.34,.45,300);osc("sine",520,t,.004,.32,.3,70);osc("sawtooth",220,t,.004,.2,.1,60)},
 bell(t){for(const [f,p] of[[392,.24],[790,.13],[1180,.09],[1575,.05],[2360,.03]]){osc("sine",f,t,.002,1.7,p,f*.998);osc("sine",f,t+.22,.002,2.0,p*.8,f*.998)}},
 light(t,v){osc("square",58,t,.002,.07,.13,44);nz("highpass",1800,1,t,.001,.04,.12);nz("lowpass",240,.8,t,.01,.4,.28);osc("sine",118,t+.02,.05,.9,.03)},
 roar(t){for(const [f,p] of[[82,.2],[123,.12],[165,.09]]){osc("sawtooth",f*1.25,t,.12,.85,p*.7,f*.72)}nz("bandpass",420,1.4,t,.1,.9,.55,190)},
 heart(t){osc("sine",58,t,.01,.16,.75,38);osc("sine",52,t+.24,.01,.2,.55,34)},
 skid(t){nz("bandpass",1500,2,t,.03,.32,.3,500)},mech(t){for(let k=0;k<5;k++){osc("square",90+k*22,t+k*.26,.01,.12,.05,60);nz("bandpass",1900,5,t+k*.26,.005,.06,.18)}},
 sweep(t){nz("bandpass",300,1.2,t,.2,.22,.24,2600)},
 riser(t,v,l){nz("bandpass",200,2,t,l,.1,.32,4200);osc("sawtooth",55,t,l,.08,.07,220)},
 fanfare(t){const c=[[220,277,330],[247,294,370],[330,415,494]];c.forEach((h,i)=>h.forEach(f=>{for(const e of[-1.5,1.5])osc("sawtooth",f+e,t+i*.28,.02,i===2?2.2:.24,.055)}));osc("sine",55,t+.56,.01,1.8,.5,41)}};
// ----- cues in screen time -----
let Q=[],TL=null,li=0,bar=0;
const swell=(l,h)=>GB.audio&&GB.audio.swell&&GB.audio.swell(l,h);
function load(tl,ch){TL=tl;Q=[];const add=(t,f)=>Q.push({t,f}),t2=TL.t2;
 for(const q of ch.cues){const fn=S[q.k];if(!fn)continue;add(t2(q.s),(t,sp)=>fn(t,q.v,q.k==="step"?ch.big>1.12:q.k==="charge"&&q.v>1))}
 for(const e of TL.ev){const t=e.t0;
  if(e.k==="open"){for(let k=0;k<7;k++)add(t+1.1+k*.34,u=>S.light(u,1));add(t+2,()=>swell(.8,3));add(t+1.6,u=>S.riser(u,1,1.4))}
  if(e.k==="introA"||e.k==="introB"){add(t+.1,()=>swell(.9,2));add(t+3.95,()=>swell(1.5,1.4))}
  if(["introA","introB","tape","round","deciderIn","replay","winner"].includes(e.k))add(t-.2,u=>S.sweep(u));
  if(e.k==="round")add(t+1.8,()=>swell(1.1,1));if(e.k==="deciderIn")add(t+.6,u=>S.riser(u,1,2.2));
  if(e.k==="x"){for(const h of e.hits)add(t2(h.s)+.05,()=>swell(h.kind==="ko"?1.8:h.tier>1?1.3:h.tier===1?.8:.5,h.kind==="ko"?2.5:.7));if(e.chip&&e.chip.whiff)add(t2(e.s0+e.chip.sW)+.05,()=>swell(.6,.4))}
  if(e.k==="replay"){let a=e.t0,b=e.t1;const c=e.x.s0+e.x.at;for(let k=0;k<30;k++){const m=(a+b)/2;TL.s(m)<c?a=m:b=m}add(a,u=>{S.hit(u,1.2);S.slam(u)});add(a-1.3,u=>S.riser(u,1,1.25))}
  if(e.k==="winner"){add(t+(e.draw?.5:1.9),u=>S.fanfare(u));add(t+.2,()=>swell(1.9,4))}if(e.k==="cele")for(let k=0;k<3;k++)add(t+k*2,()=>swell(1.5,1.6));
 }
 Q.sort((a,b)=>a.t-b.t);
}
// ----- score: 112 beats a minute in A minor, denser as the scene heats up -----
const BPM=112,ST=60/BPM/4,ROOT=[55,55,43.65,49],CH=[[220,261.6,329.6],[220,261.6,329.6],[174.6,220,261.6],[196,246.9,293.7]];
const LEV={open:1,introA:2,introB:2,face:0,tape:1,round:3,x:4,rend:2,deciderIn:1,replay:0,winner:5,cele:5,stats:1};
function step(n,t,e,ab){const i=n%16,b=Math.floor(n/16),lv=ab?0:e.k==="x"&&e.final?4:LEV[e.k]||0,r=ROOT[b%4],to=mus;
 if(i===0&&lv!==4){for(const f of CH[b%4]){osc("triangle",f*(lv===5?1:.5),t,.35,1.7,lv===0?.05:.075,0,to)}osc("sine",r,t,.05,1.8,lv===0?.28:.2,0,to)}
 if(lv>=2&&(i===0||i===10||(lv>=4&&i===7)))osc("sine",125,t,.003,.2,.62,40,to);
 if(lv>=3&&(i===4||i===12)){nz("bandpass",1700,.8,t,.002,.13,.3,900,to);osc("triangle",190,t,.002,.08,.2,120,to)}
 if(lv>=4&&i%2===0)nz("highpass",7000,1,t,.001,i%4===2?.06:.025,.09,0,to);
 if(lv>=4&&[0,3,6,8,11,14].includes(i))osc("sawtooth",r*(i===14?1.5:1)*2,t,.005,.11,.1,0,to);
 if(lv===2&&i%4===0)nz("lowpass",180,1,t,.004,.2,.5,90,to);
 if(lv===5&&[0,3,6,10,12].includes(i))osc("square",CH[b%4][[0,1,2,2,1][[0,3,6,10,12].indexOf(i)]]*2,t,.008,.18,.045,0,to)}
// called each frame while playing
function tick(t0,t1,speed,e,ab){if(!ensure()||cfg("muted",false))return;const n=ac.currentTime+.02;while(li<Q.length&&Q[li].t<t1){if(Q[li].t>=t0)try{Q[li].f(n+Math.max(0,(Q[li].t-t0)/speed),speed)}catch(err){}li++}
 // the score is written a little ahead of the picture so its rhythm stays steady
 const a=Math.max(bar,Math.ceil(t1/ST)),z=Math.floor((t1+.1*speed)/ST);for(let k=a;k<=z;k++){try{step(k,n+(k*ST-t1)/speed,e,ab)}catch(err){}bar=k+1}}
function seek(t){li=0;while(li<Q.length&&Q[li].t<t)li++;bar=Math.ceil(t/ST)}
GB.cineAudio={load,tick,seek,levels,ensure,sounds:S};
}
