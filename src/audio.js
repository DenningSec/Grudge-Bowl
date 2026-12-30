// Grudge Bowl sound: every sound is synthesized in the browser (no audio files), so it is all original.
// Buses: master -> (effects, crowd). Volumes and mute come from GB.cfg.
{
let ac=null,master,fxBus,crowdBus,crowdGain,noiseBuf=null,crowdOn=false,crowdNodes=[];
const cfg=k=>GB.cfg.get(k);
function ensure(){
 if(ac)return ac.state==="suspended"?(ac.resume().catch(()=>{}),ac):ac;
 try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return null}
 master=ac.createGain();fxBus=ac.createGain();crowdBus=ac.createGain();
 const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;
 fxBus.connect(master);crowdBus.connect(master);master.connect(comp);comp.connect(ac.destination);
 const n=ac.sampleRate*3;noiseBuf=ac.createBuffer(1,n,ac.sampleRate);const d=noiseBuf.getChannelData(0);
 let b0=0,b1=0,b2=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b0=.997*b0+w*.029;b1=.985*b1+w*.032;b2=.95*b2+w*.048;d[i]=(b0+b1+b2+w*.02)*.9}
 levels();return ac;
}
function levels(){
 if(!ac)return;const t=ac.currentTime,m=cfg("muted")?0:cfg("master");
 master.gain.setTargetAtTime(m,t,.05);fxBus.gain.setTargetAtTime(cfg("sfx"),t,.05);crowdBus.gain.setTargetAtTime(cfg("crowd"),t,.05);
}
GB.cfg.on(k=>{if(["muted","master","sfx","crowd"].includes(k))levels()});
const now=()=>ac.currentTime;
function env(g,t,a,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dec)}
function osc(type,f,t,dur,peak,f2,dest=fxBus){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);env(g,t,.005,peak,dur);o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.05);return o}
function noise(t,dur,peak,ftype,f,q=1,f2,dest=fxBus,a=.004){const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;s.loop=true;fl.type=ftype;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+dur);fl.Q.value=q;env(g,t,a,peak,dur);s.connect(fl);fl.connect(g);g.connect(dest);s.start(t,Math.random()*2);s.stop(t+dur+a+.05)}
const S={
 whistle(t){for(const f of[2750,3010]){const o=ac.createOscillator(),g=ac.createGain(),lfo=ac.createOscillator(),lg=ac.createGain();o.frequency.value=f;lfo.frequency.value=32;lg.gain.value=90;lfo.connect(lg);lg.connect(o.frequency);env(g,t,.01,.05,.42);o.connect(g);g.connect(fxBus);o.start(t);lfo.start(t);o.stop(t+.5);lfo.stop(t+.5)}},
 snap(t){osc("sine",160,t,.09,.35,60);noise(t,.05,.25,"highpass",2500)},
 throw(t){noise(t,.28,.22,"bandpass",500,2,2400)},
 spin(t){noise(t,.3,.18,"bandpass",900,3,250)},
 catch(t){noise(t,.06,.5,"lowpass",900);osc("sine",240,t,.07,.25,140)},
 thud(t){osc("sine",110,t,.18,.5,45);noise(t,.12,.35,"lowpass",420)},
 hit(t){osc("sine",130,t,.3,.7,38);noise(t,.18,.55,"lowpass",700);noise(t,.07,.3,"highpass",3000)},
 special(t){osc("sawtooth",90,t,.6,.12,900);osc("sine",55,t,.7,.5,30);noise(t,.6,.15,"bandpass",300,1,3000)},
 td(t){const ch=[262,330,392,523];ch.forEach((f,i)=>{const o=osc("sawtooth",f,t+i*.05,1.3,.07);});osc("sine",65,t,1.2,.35)},
 // mascot show sounds
 punch(t){osc("sine",180,t,.16,.6,60);noise(t,.1,.5,"lowpass",1200)},
 kick(t){osc("sine",120,t,.22,.7,40);noise(t,.15,.45,"bandpass",600,1.2)},
 heavy(t){osc("sine",80,t,.5,.9,28);noise(t,.35,.6,"lowpass",500);noise(t,.08,.35,"highpass",2500)},
 clang(t){for(const f of[523,1310,2480])osc("triangle",f,t,.6,.12,f*.98)},
 slosh(t){noise(t,.5,.35,"bandpass",700,.8,250);osc("sine",300,t,.15,.15,150)},
 swoosh(t){noise(t,.22,.2,"bandpass",400,3,2000)},
 bell(t){for(const [f,a] of[[220,.35],[440,.15],[663,.1],[880,.06]])osc("sine",f,t,2.2,a,f*.995)},
 orb(t){osc("square",200,t,.5,.08,1400);osc("sine",60,t+.45,.5,.6,25);noise(t+.45,.3,.4,"lowpass",900)},
 stinger(t){[196,247,294,392].forEach((f,i)=>osc("sawtooth",f,t,1.0,.06));osc("sine",49,t,1,.4)},
 fanfare(t){[392,523,659,784,1047].forEach((f,i)=>osc("square",f,t+i*.12,.35,.06));[523,659,784].forEach(f=>osc("sawtooth",f,t+.62,1.2,.05))},
 boom(t){osc("sine",70,t,1.0,.8,24);noise(t,.8,.5,"lowpass",300)},
 step(t){noise(t,.035,.12,"highpass",1800+Math.random()*900)}
};
function sfx(name){if(cfg("muted"))return;if(!ensure()||!S[name])return;try{S[name](now()+.005)}catch(e){}}
// crowd: looping filtered noise with a slow swell; reactions push the level up for a few seconds
function crowd(on){
 if(on===crowdOn)return;crowdOn=on;
 if(!on){for(const n of crowdNodes)try{n.stop()}catch(e){}crowdNodes=[];return}
 if(!ensure())return;
 const t=now();crowdGain=ac.createGain();crowdGain.gain.value=.25;crowdGain.connect(crowdBus);
 for(const [f,q,v] of[[350,.7,.5],[900,.9,.35],[2200,1.2,.12]]){const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();
  s.buffer=noiseBuf;s.loop=true;fl.type="bandpass";fl.frequency.value=f;fl.Q.value=q;g.gain.value=v;l.frequency.value=.07+Math.random()*.1;lg.gain.value=v*.35;l.connect(lg);lg.connect(g.gain);
  s.connect(fl);fl.connect(g);g.connect(crowdGain);s.start(t,Math.random()*2);l.start(t);crowdNodes.push(s,l)}
}
function swell(level,hold){if(!crowdGain||!ac)return;const t=now();crowdGain.gain.cancelScheduledValues(t);crowdGain.gain.setTargetAtTime(level,t,.15);crowdGain.gain.setTargetAtTime(.25,t+hold,.9)}
function ev(type){
 if(!ac||cfg("muted"))return;
 if(type==="td")swell(1.6,3);
 else if(type==="int")swell(1.1,1.6);
 else if(type==="bighit"||type==="late")swell(.9,1);
 else if(type==="first")swell(.7,1.2);
 else if(type==="special")swell(.8,1.2);
 else if(type==="snap")swell(.4,.8);
}
GB.audio={ensure,sfx,ev,crowd,swell,levels};
}
