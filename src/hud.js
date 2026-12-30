// hud.js: the broadcast graphics package. Score bug, turbo and special meters, callouts, touchdown banner,
// replay tag and wipe, opening titles, play-call header and final card. All of it is ordinary HTML laid over the
// 3D picture (styles are in index.html), so text stays sharp at any size. game.js calls update() once per frame with
// a plain object; only the parts that changed are touched.
"use strict";
{
const {nick,esc,col}=GB,$=i=>document.getElementById(i);
const lum=h=>{h=h.replace("#","");const v=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);return v[0]*.3+v[1]*.59+v[2]*.11};
const sec=t=>t[3]==="#000000"?"#a5acaf":t[3];
// CSS variables for a team: --c main color, --c2 trim, --fg readable text on the main color
const vars=t=>{const c=col(t);return`--c:${c};--c2:${sec(t)};--fg:${lum(c)>.55?"#0b0d12":"#fff"}`};
const BALL='<svg viewBox="0 0 20 12" aria-hidden="true"><ellipse cx="10" cy="6" rx="9" ry="5.2"/><path d="M6.5 6h7M8 4.6v2.8M10 4.6v2.8M12 4.6v2.8"/></svg>';
const clock=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
const Q=q=>q<5?["1st","2nd","3rd","4th"][q-1]:"OT";
let el=null,E={},cache={},act={},crestURL="",lastMsg=null,callT=0,tdOn=false,toastT=0,introStep=-1,teamKey="",yardT=0;

// write only when a value changes
const txt=(k,v)=>{if(cache[k]!==v){cache[k]=v;E[k].textContent=v}};
const cls=(k,c,on)=>{const id=k+"."+c;on=!!on;if(cache[id]!==on){cache[id]=on;E[k].classList.toggle(c,on)}};
const show=(k,on)=>cls(k,"on",on);
const css=(k,p,v)=>{const id=k+p;if(cache[id]!==v){cache[id]=v;E[k].style.setProperty(p,v)}};

function crest(){
 if(crestURL||!GB.field||!GB.field.crest)return crestURL;
 const c=document.createElement("canvas");c.width=c.height=256;GB.field.crest(c.getContext("2d"),128,128,108);return crestURL=c.toDataURL();
}
function init(stage,actions){
 act=actions;
 el=document.createElement("div");el.className="hud"+(GB.cfg.isTouch?" touchui":"");el.setAttribute("aria-hidden","true");
 el.innerHTML=`
<div class="h-mark" data-k="mark"><i></i><b>GRUDGE BOWL</b><span data-k="live">LIVE</span></div>
<div class="h-bug" data-k="bug">
 <div class="bt l" data-k="t0"><span class="nm" data-k="n0"></span><span class="ps" data-k="p0">${BALL}</span><span class="sc" data-k="s0"></span></div>
 <div class="bm"><b data-k="clk"></b><span data-k="q"></span></div>
 <div class="bt r" data-k="t1"><span class="sc" data-k="s1"></span><span class="ps" data-k="p1">${BALL}</span><span class="nm" data-k="n1"></span></div>
 <div class="bd" data-k="dd"><b data-k="down"></b><span data-k="spot"></span></div>
 <div class="by" data-k="yards"></div>
</div>
<div class="h-turbo" data-k="turbo"><div class="lb"><b data-k="me"></b><span data-k="tl">TURBO</span></div><div class="bar"><i data-k="tb"></i></div></div>
<div class="h-spec" data-k="spec"><kbd>E</kbd><div><span data-k="sl"></span><b data-k="sn"></b></div></div>
<div class="h-snap" data-k="snap"><kbd>${GB.cfg.isTouch?"HIKE":"SPACE"}</kbd><span>to snap</span>${GB.cfg.isTouch?"":actions.three?"<kbd>T</kbd><span>hold for tactical view</span>":""}</div>
<div class="h-call" data-k="call"><b data-k="ct"></b><span data-k="cs"></span></div>
<div class="h-td" data-k="td"><i></i><i></i><div><span data-k="tdn"></span><b>TOUCHDOWN</b><em data-k="tds"></em></div></div>
<div class="h-rep" data-k="rep"><b>REPLAY</b><span data-k="ra"></span><em data-k="rr"></em><i data-k="rb"></i></div>
<div class="h-skip" data-k="skip"></div>
<div class="h-intro" data-k="intro"><div class="i1" data-k="i1"></div><div class="i2" data-k="i2"></div><div class="i3" data-k="i3"></div></div>
<div class="h-toast" data-k="toast"></div>
<div class="h-wipe" data-k="wipe"><i></i><i></i><i></i><img alt=""></div>`;
 stage.appendChild(el);
 for(const n of el.querySelectorAll("[data-k]"))E[n.dataset.k]=n;
 // camera buttons sit outside the hidden-from-screen-readers layer so they can be focused and tapped
 const b=document.createElement("div");b.className="h-btn";b.hidden=true;b.innerHTML='<button type="button" id="hCam" title="Change camera (V)">Camera <kbd>V</kbd></button><button type="button" id="hTac" title="Hold for the tactical view (T)">Tactical <kbd>T</kbd></button><button type="button" id="hRep" title="Watch the last play again (R)">Replay <kbd>R</kbd></button>';
 stage.appendChild(b);E.btn=b;E.hTac=$("hTac");E.hRep=$("hRep");E.hCam=$("hCam");
 $("hCam").onclick=e=>{act.camera();e.currentTarget.blur()};
 $("hRep").onclick=e=>{$("grp").click();e.currentTarget.blur()};
 const t=$("hTac");t.addEventListener("pointerdown",e=>{e.preventDefault();act.look(true)});for(const k of["pointerup","pointerleave","pointercancel"])t.addEventListener(k,()=>act.look(false));
 GB.fontsReady&&GB.fontsReady.then(()=>crestURL="");
}
function teams(s){
 const k=s.t[0][0]+s.t[1][0];if(k===teamKey)return;teamKey=k;
 for(const i of[0,1]){E["t"+i].style.cssText=vars(s.t[i]);E["n"+i].textContent=nick(s.t[i])}
}
function restart(k,c){E[k].classList.remove(c);void E[k].offsetWidth;E[k].classList.add(c)}
const quiet=()=>GB.cfg.get("reduced");

// full-screen wipe between the game and a replay. Covers the picture about 0.3 s after it starts. Returns false if it was skipped.
function wipe(){if(!el||quiet()||!el.offsetWidth)return false;const im=E.wipe.querySelector("img");if(!im.src)im.src=crest();if(im.src!==crest()&&crest())im.src=crest();restart("wipe","go");GB.audio&&GB.audio.sfx("swoosh");return true}
function toast(t){E.toast.textContent=t;toastT=performance.now()+1500}

function update(s){
 if(!el)return;
 const now=performance.now();show("toast",now<toastT);
 const off=!s||s.phase==="over";if(cache.off!==off){cache.off=off;el.classList.toggle("off",off)}
 const bh=off||s.paused||s.phase==="intro";if(E.btn.hidden!==bh)E.btn.hidden=bh;
 if(off){lastMsg=null;show("td",false);tdOn=false;show("intro",false);introStep=-1;return}
 teams(s);
 const rp=s.replay,intro=s.phase==="intro",sel=s.phase==="select"&&!rp;
 // score bug
 const td=s.td&&!rp;
 show("bug",!rp&&!intro&&!td);cls("bug","up",sel);
 for(const i of[0,1]){const k="s"+i,v=String(s.score[i]);if(cache[k]!==v){const first=cache[k]===undefined;txt(k,v);if(!first&&!quiet())restart(k,"pop")}cls("p"+i,"on",s.poss===i)}
 txt("clk",clock(s.clock));txt("q",Q(s.q));cls("clk","low",s.clock<=10);
 txt("down",s.down);txt("spot",s.spot);cls("dd","red",s.redzone);css("dd","--c",col(s.t[s.poss]));css("dd","--fg",lum(col(s.t[s.poss]))>.55?"#0b0d12":"#fff");
 if(s.yards!==null&&!rp){txt("yards",s.yards>0?`+${s.yards} yds`:s.yards<0?`${s.yards} yds`:"No gain");cls("yards","neg",s.yards<0)}
 show("yards",s.yards!==null&&!rp&&!td);
 // meters
 const play=!rp&&(s.phase==="pre"||s.phase==="live"||s.phase==="dead")&&!s.practice&&!td;
 show("turbo",play);show("spec",play);
 if(play){txt("me",s.me||"YOU");txt("tl",s.inf?(s.hot[0]>0?"RED HOT":"UNLIMITED"):"TURBO");css("tb","width",(Math.round(s.turbo*50)*2)+"%");cls("turbo","hot",s.inf);cls("turbo","low",!s.inf&&s.turbo<.25);
  txt("sl",s.used?"Special used":"Special ready");txt("sn",s.special);cls("spec","used",s.used)}
 show("snap",s.snap&&!s.overview);
 // callouts: small ones are a chip, big ones slam in with the commentary line underneath
 if(rp)show("call",false);
 else if(s.msg!==lastMsg){lastMsg=s.msg;
  if(s.msg&&!(s.td&&s.msg.text==="TOUCHDOWN!")){txt("ct",s.msg.text);const big=!s.msg.small,line=big?$("gtick").textContent:"";txt("cs",line.length<74?line:"");cls("call","big",big);css("call","--c",s.msg.color&&lum(s.msg.color)<.95?s.msg.color:"#ffd21f");show("call",true);if(!quiet())restart("call","in")}
  else show("call",false)}
 // touchdown banner
 if(td!==tdOn){tdOn=td;if(td){const t=s.t[s.poss],sc=[...s.score];sc[s.poss]+=7;E.td.style.cssText=vars(t);txt("tdn",t[1]);txt("tds",`${nick(s.t[0])} ${sc[0]}  ·  ${nick(s.t[1])} ${sc[1]}`)}show("td",td)}
 // replay tag
 show("rep",!!rp);if(rp){txt("ra",rp.name);txt("rr",`${rp.n} of ${rp.of}  ·  ${Math.round(rp.rate*100)}% speed`);css("rb","width",(rp.u*100).toFixed(1)+"%")}
 const sk=rp?(GB.cfg.isTouch?"SKIP: action button":"SPACE skip   V angle"):intro?(GB.cfg.isTouch?"Tap to skip":"SPACE to skip"):"";txt("skip",sk);show("skip",!!sk);
 show("mark",!sel||rp);txt("live",rp?"REPLAY":"LIVE");
 // buttons
 const tac=s.phase==="pre"&&s.three&&!rp;if(E.hTac.hidden===tac)E.hTac.hidden=!tac;if(E.hRep.hidden===s.canReplay)E.hRep.hidden=!s.canReplay;if(E.hCam.hidden===s.three)E.hCam.hidden=!s.three;
 // opening titles follow the three shots of the stadium tour in camera.js
 show("intro",intro);
 if(intro){const t=s.introT,k=t<.35?-1:t<3.75?0:t<4.15?-1:t<7.35?1:t<7.75?-1:2;
  if(k!==introStep){introStep=k;if(k>=0)titles(k,s);for(const i of[0,1,2])show("i"+(i+1),i===k)}}
 else introStep=-1;
}
function titles(k,s){
 const e=GB.stadium?GB.stadium.resolve(s.t):null,V=e&&GB.stadium.VENUE[e.venue];
 if(k===0)E.i1.innerHTML=`<img src="${crest()}" alt=""><div><span>Tonight's grudge comes to you from</span><b>${esc(V?V.name:"Grudge Field")}</b><em>${esc(V?V.note:"")}${e&&e.wx!=="indoor"?" · "+esc(GB.stadium.WX[e.wx]):""}</em></div>`;
 if(k===1)E.i2.innerHTML=s.t.map((t,i)=>`<div class="tm ${i?"r":"l"}" style="${vars(t)}"><span>${i?"Visitors":"Home"}</span><b>${esc(nick(t))}</b><em>Special: ${esc(t[8][3][0])}</em></div>`).join("")+`<div class="v">VS</div>`;
 if(k===2)E.i3.innerHTML=`<b>Kickoff is next</b><span>Four one-minute quarters. Thirty yards for a first down. No refs. No mercy.</span>`;
}

// ---------- play-call header: whose ball, and where on the field ----------
function picker(o){
 const p=$("pick");p.style.cssText=vars(o.team);p.classList.toggle("many",o.count>6);p.classList.toggle("def",!o.off);
 const L=v=>(10+v)/120*100,b=L(o.ballOn),f=o.first>=100?null:L(o.first),a=o.teams[o.poss],d=o.teams[1-o.poss];
 $("pkField").innerHTML=`<i class="ez" style="left:0;background:${col(a)}"></i><i class="ez" style="right:0;background:${col(d)}"></i>${[10,20,30,40,50,60,70,80,90].map(v=>`<i class="yl${v===50?" m":""}" style="left:${L(v)}%"></i>`).join("")}<i class="go" style="left:${b}%;width:${((f??L(100))-b)}%"></i>${f?`<i class="fd" style="left:${f}%"></i>`:""}<i class="bl" style="left:${b}%">${BALL}</i>`;
}
const puntArt=()=>'<svg viewBox="-27 -25 54 31" aria-hidden="true"><rect x="-27" y="-25" width="54" height="31" fill="#101c30"/><path d="M-18 1Q0 -34 17 -13" fill="none" stroke="#ffd21f" stroke-width="1.1" stroke-dasharray="2 1.4"/><path d="M19.500 -9.500L14.800 -13.200L20 -15.200Z" fill="#ffd21f"/><ellipse cx="-18" cy="1.500" rx="3" ry="1.800" fill="#a85b2b"/></svg>';

// ---------- setup screen and final card ----------
const plate=(t,i,big)=>`<div class="pl ${i?"r":"l"}" style="${vars(t)}"><span>${esc(t[1].slice(0,t[1].length-nick(t).length).trim())}</span><b>${esc(nick(t))}</b>${big===undefined?"":`<em>${big}</em>`}</div>`;
function matchup(h,c){if(h&&c)$("gsMatch").innerHTML=plate(h,0)+'<div class="vsx">VS</div>'+plate(c,1)}
function final(g){$("goCard").innerHTML=plate(g.t[0],0,g.score[0])+'<div class="vsx">FINAL</div>'+plate(g.t[1],1,g.score[1])}
// stadium and weather menus: the setup screen and Settings share the same choices and stay in step
const opts=(o,auto)=>`<option value="auto">${auto}</option>`+Object.entries(o).filter(([k])=>k!=="indoor").map(([k,v])=>`<option value="${k}">${esc(v.name||v)}</option>`).join("");
addEventListener("DOMContentLoaded",()=>{
 if(!GB.stadium){for(const i of["gV","gW","setVenue","setWeather"]){const n=$(i);if(n)n.closest("label").hidden=true}return}
 const pairs=[["gV","setVenue","venue",opts(GB.stadium.VENUE,"Home field (auto)")],["gW","setWeather","weather",opts(GB.stadium.WX,"Forecast (auto)")]];
 const sync=()=>{for(const [a,,k] of pairs)$(a).value=GB.cfg.get(k)};
 for(const [a,b,k,h] of pairs){$(a).innerHTML=$(b).innerHTML=h;$(a).addEventListener("change",()=>GB.cfg.set(k,$(a).value))}
 GB.cfg.on(sync);sync();
});
GB.hud={init,update,wipe,toast,picker,puntArt,matchup,final};
}
