// Grudge Bowl: the 1,000-battle showdown. A cinematic fight between team mascots, driven by the simulation.
// This file owns the clock and the playback controls. The other parts are:
//   cine-timeline.js  events, hits and health bars, counted from the 1,000 battles
//   cine-choreo.js    key poses, footsteps and contact points      cine-rig.js   skeleton posing and IK
//   cine-arena.js     venue, crowd and lighting cues               cine-fx.js    impacts, abilities, confetti
//   cine-cam.js       shot list and cameras                        cine-hud.js   on-screen graphics
//   cine-audio.js     sound effects and score                      show3d.js     puts each 3D frame together
//   show2d.js         flat drawing used when WebGL is not available
{
const $=i=>document.getElementById(i);
const W=960,H=540;

/* ---------- mascots: original cartoon characters, one per team ---------- */
const M={
 bears:{k:"animal",fur:"#4a2f1b",snout:"#b48a5e",ear:"round",name:"the Bear"},
 packers:{k:"cheese",fur:"#f2c230",name:"the Cheesehead"},
 cowboys:{k:"human",skin:"#e0b48c",hat:"cowboy",name:"the Wrangler"},
 eagles:{k:"bird",fur:"#3d2a1a",head:"#f4f4f4",beak:"#f2b705",name:"the Eagle"},
 steelers:{k:"robot",fur:"#8a939f",name:"the Steel Bot"},
 ravens:{k:"bird",fur:"#151024",head:"#2a2147",beak:"#3d3d45",name:"the Raven"},
 chiefs:{k:"animal",fur:"#8f949c",snout:"#d9dbe0",ear:"point",name:"the Wolf"},
 raiders:{k:"human",skin:"#d9a77f",hat:"pirate",name:"the Pirate"},
 broncos:{k:"horse",fur:"#9a5a2b",snout:"#c88b5e",mane:"#2b1a0e",name:"the Stallion"},
 "49ers":{k:"human",skin:"#e3b892",hat:"miner",beard:"#8a6a3c",name:"the Prospector"},
 seahawks:{k:"bird",fur:"#22344f",head:"#2e4a6e",beak:"#1b1b1b",face:"#e9eef5",name:"the Hawk"},
 patriots:{k:"human",skin:"#e6bb95",hat:"tricorn",name:"the Minuteman"},
 jets:{k:"human",skin:"#d8a983",hat:"pilot",name:"the Ace Pilot"},
 giants:{k:"human",skin:"#d39b72",hat:"none",beard:"#3b2414",big:1.15,name:"the Giant"},
 browns:{k:"animal",fur:"#7a4b22",snout:"#c79a6a",ear:"flop",name:"the Dawg"},
 bengals:{k:"animal",fur:"#f07a1a",snout:"#fff1dc",ear:"round",stripes:1,name:"the Tiger"},
 lions:{k:"animal",fur:"#d9a441",snout:"#f2dcb0",ear:"round",mane:"#8a5a1c",name:"the Lion"},
 vikings:{k:"human",skin:"#e8bc97",hat:"viking",beard:"#e6b93a",name:"the Viking"},
 bills:{k:"animal",fur:"#4b3020",snout:"#7a5640",ear:"round",horns:1,mane:"#2a1a10",name:"the Buffalo"},
 cardinals:{k:"bird",fur:"#a3182f",head:"#c21f3a",beak:"#f08a24",face:"#1a1214",name:"the Redbird"},
 falcons:{k:"bird",fur:"#2b2e36",head:"#1d2026",beak:"#3a3d45",face:"#efe6d6",name:"the Falcon"},
 panthers:{k:"animal",fur:"#1b1d24",snout:"#2c2f38",ear:"round",name:"the Panther"},
 texans:{k:"animal",fur:"#8a4a26",snout:"#d8b48e",ear:"flop",horns:1,name:"the Longhorn"},
 colts:{k:"horse",fur:"#c9ccd1",snout:"#8d9096",mane:"#f2f3f5",name:"the Colt"},
 jaguars:{k:"animal",fur:"#d69a3a",snout:"#f3e2c0",ear:"round",name:"the Jaguar"},
 rams:{k:"animal",fur:"#d9cdb8",snout:"#8a7a68",ear:"flop",horns:1,name:"the Ram"},
 chargers:{k:"human",skin:"#cfa07a",hat:"none",name:"the Thunderbolt"},
 dolphins:{k:"animal",fur:"#4f8fa3",snout:"#cfe3e6",ear:"none",name:"the Dolphin"},
 saints:{k:"human",skin:"#8d5a3b",hat:"none",name:"the Paladin"},
 buccaneers:{k:"human",skin:"#b97c55",hat:"pirate",name:"the Corsair"},
 titans:{k:"human",skin:"#c98f66",hat:"none",beard:"#4a4a52",name:"the Titan"},
 commanders:{k:"human",skin:"#d9a77f",hat:"none",name:"the Commander"}
};
const mascot=t=>M[t[0]]||{k:"animal",fur:"#777",snout:"#bbb",ear:"round",name:"the Mascot"};

let cv,ctx,raf=0,t=0,last=0,playing=false,speed=1,TL=null,TOT=1,data=null,inited=false,use3d=false,HK=1;

/* ---------- load a new set of 1,000 battles ---------- */
function load(sims,colors,A,B){
 init();TL=GB.cineTL.build(sims);TOT=TL.TOT;t=0;
 if(GB.cineArena&&GB.cineArena.lightCols)colors=GB.cineArena.lightCols([A,B]).map(c=>"#"+c.getHexString());   // the same team colors as the arena lights
 data={sims,colors,T:[A,B],M:[mascot(A),mascot(B)],Wn:TL.champ};
 $("bsScrub").max=String(TOT);chapters();
 if(GB.cfg.get("reduced")){t=TOT-.01;playing=false;frame();ui()}else play();
}
function init(){
 if(inited)return;inited=true;
 cv=$("bsCv");ctx=cv.getContext("2d");
 try{use3d=!!(GB.show3d&&GB.show3d.create(cv.parentElement,cv,()=>{if(!playing&&TL)frame()}))}catch(e){use3d=false}
 cv.parentElement.classList.toggle("is3d",use3d);
 new ResizeObserver(fit).observe(cv);fit();
 const ar=$("bsArena");if(ar){ar.value=GB.cfg.get("arena");ar.onchange=()=>{GB.cfg.set("arena",ar.value);if(!playing)frame()}}
 GB.cfg.on(k=>{if((k==="quality"||k==="arena")&&use3d){GB.show3d.rebuild();if(!playing&&TL)setTimeout(()=>frame(),0)}});
 $("bsPlay").onclick=()=>playing?pause():(t>=TOT-.02&&(t=0),play());
 $("bsRestart").onclick=()=>{seek(0);play()};
 $("bsSpeed").onclick=()=>{speed=speed===1?2:speed===2?.5:1;$("bsSpeed").textContent=`Speed ${speed}x`};
 $("bsScrub").oninput=e=>seek(+e.target.value);
}
// jump buttons for the parts of the show, placed under the scrub bar
function chapters(){
 let box=$("bsChap");if(!box){box=document.createElement("div");box.id="bsChap";box.className="bsch";box.setAttribute("role","group");box.setAttribute("aria-label","Jump to a part of the showdown");$("bsScrub").closest("label").after(box);
  box.onclick=e=>{const b=e.target.closest("button");if(b){seek(+b.dataset.t);if(!playing)play()}}}
 const at=(k,r)=>{const e=TL.ev.find(x=>x.k===k&&(r===undefined||x.r===r));return e?e.t0+.001:0};
 box.replaceChildren(...[["Opening",0],["Tale of the tape",at("tape")],["Round 1",at("round",0)],["Round 2",at("round",1)],["Round 3",at("round",2)],["Decider",at("deciderIn")],["Replay",at("replay")],["Winner",at("winner")],["Results",at("stats")]].map(([n,v])=>{const b=document.createElement("button");b.className="ghost";b.type="button";b.textContent=n;b.dataset.t=v;return b}));
}
function seek(v){t=Math.max(0,Math.min(TOT,v));GB.cineAudio&&GB.cineAudio.seek(t);frame();ui()}
function fit(){const w=cv.clientWidth||W,k=Math.min(2.5,Math.max(1,w*(devicePixelRatio||1)/W)),cw=Math.round(W*k);if(cv.width!==cw){cv.width=cw;cv.height=Math.round(H*k);if(TL&&!playing)frame()}HK=cv.width/W}
function play(){playing=true;last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);ui();if(GB.audio&&GB.audio.ensure())GB.audio.crowd(true);GB.cineAudio&&GB.cineAudio.seek(t)}
function pause(){playing=false;cancelAnimationFrame(raf);raf=0;ui();GB.audio&&GB.audio.crowd(false)}
function stop(){if(inited)pause()}
function ui(){$("bsPlay").textContent=playing?"Pause":t>=TOT-.02?"Watch again":"Play";$("bsScrub").value=String(t);
 const box=$("bsChap");if(box){let on=null;for(const b of box.children){if(+b.dataset.t<=t+.01)on=b}for(const b of box.children)b.toggleAttribute("aria-current",b===on)}}
let uiT=0;
function loop(now){
 const ms=last?now-last:16,dt=Math.min(.1,ms/1000)*speed;last=now;
 const t0=t;t=Math.min(TOT,t+dt);frame(ms);
 if(GB.cineAudio&&TL){const e=TL.at(t),s=TL.s(t);GB.cineAudio.tick(t0,t,speed,e,e.k==="x"&&(e.mv==="ability"||e.final)&&s>e.s0+e.at-1.4&&s<e.s0+e.at)}
 $("bsScrub").value=String(t);if(now-uiT>250){uiT=now;ui()}
 if(t>=TOT){pause();return}
 raf=requestAnimationFrame(loop);
}

/* ---------- drawing: every frame is worked out from the clock alone ---------- */
function frame(ms=16){
 if(!TL)return;
 const c=ctx,e=TL.at(t),s=TL.s(t),calm=GB.cfg.get("reduced");
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.setTransform(HK,0,0,HK,0,0);
 if(use3d)GB.show3d.render({TL,e,t,s,data,ms,calm});
 else GB.show2d.draw(c,data,e.k==="replay"?e.x:e,s,t);
 GB.cineHud.draw(c,data,TL,e,t,s,{calm});
}
GB.show={load,stop,_dbg:()=>({EV:TL&&TL.ev,TL,TOT,data,t,playing,speed,use3d,seek,play,pause})};
}
