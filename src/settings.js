// Grudge Bowl settings: graphics quality, camera, motion and audio. Saved in this browser only.
{
const KEY="gb-settings-v1";
const reduceOS=(()=>{try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}})();
const DEF={quality:"auto",camera:"dynamic",fov:40,reduced:reduceOS,replays:true,arena:"arena",master:.8,sfx:.9,crowd:.6,music:.55,muted:false,debug:false,adaptive:true,venue:"auto",weather:"auto",view:"qb",intro:true};
let cfg={...DEF};
try{const s=JSON.parse(localStorage.getItem(KEY)||"{}");for(const k in DEF)if(k in s&&typeof s[k]===typeof DEF[k])cfg[k]=s[k]}catch(e){}
const subs=[];
function set(k,v){cfg[k]=v;try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}for(const f of subs)try{f(k,v)}catch(e){console.error(e)}}
const isTouch=(()=>{try{return matchMedia("(hover:none) and (pointer:coarse)").matches}catch(e){return false}})();
// "auto" picks medium on phones and tablets, high elsewhere
const quality=()=>cfg.quality!=="auto"?cfg.quality:isTouch?"medium":"high";
GB.cfg={get:k=>cfg[k],set,on:f=>subs.push(f),quality,isTouch};
}
// Settings dialog: any element with data-open-settings opens it; inputs with data-cfg read and write settings
addEventListener("DOMContentLoaded",()=>{
 const dlg=document.getElementById("settings");if(!dlg)return;
 let back=null;
 const fmt=(k,v)=>k==="fov"?v+"°":Math.round(v*100)+"%";
 const sync=()=>{for(const el of dlg.querySelectorAll("[data-cfg]")){const k=el.dataset.cfg,v=GB.cfg.get(k);if(el.type==="checkbox")el.checked=!!v;else el.value=String(v)}
  for(const o of dlg.querySelectorAll("[data-out]"))o.textContent=fmt(o.dataset.out,GB.cfg.get(o.dataset.out))};
 for(const el of dlg.querySelectorAll("[data-cfg]"))el.addEventListener(el.tagName==="SELECT"||el.type==="checkbox"?"change":"input",()=>{
  const k=el.dataset.cfg,v=el.type==="checkbox"?el.checked:el.type==="range"?+el.value:el.value;GB.cfg.set(k,v);sync()});
 const open=()=>{back=document.activeElement;sync();dlg.hidden=false;dlg.querySelector("select,input,button")?.focus();if(GB.game&&GB.game.pause)GB.game.pause()};
 const close=()=>{dlg.hidden=true;back?.focus?.()};
 document.addEventListener("click",e=>{if(e.target.closest("[data-open-settings]"))open()});
 document.getElementById("setClose").onclick=close;
 dlg.addEventListener("click",e=>{if(e.target===dlg)close()});
 addEventListener("keydown",e=>{if(!dlg.hidden&&e.key==="Escape"){e.stopPropagation();close()}},true);
 GB.cfg.on(sync);
 // custom 3D models (GLB): validated with the game's glTF loader, saved in this browser, procedural fallback otherwise
 const box=document.getElementById("assetBox");
 if(box&&GB.assets){
  const show=async()=>{for(const row of box.querySelectorAll("[data-asset]")){const id=row.dataset.asset;await GB.assets.get(id);const st=GB.assets.status[id]||{};
   row.querySelector(".ast").textContent=st.src==="upload"?"Using your file: "+st.name+(st.clips&&st.clips.length?" ("+st.clips.length+" animations)":""):st.src==="embedded"||st.src==="url"?"Built-in model"+(st.clips?" ("+st.clips.join(", ")+")":""):st.error?"Could not load ("+st.error+"), using the built-in look":"Built-in procedural model"}};
  for(const row of box.querySelectorAll("[data-asset]")){const id=row.dataset.asset;
   row.querySelector("input").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;row.querySelector(".ast").textContent="Checking "+f.name+"…";
    try{await GB.assets.upload(id,f);if(GB.show3d)GB.show3d.rebuild();if(GB.r3d)GB.r3d.rebuild()}catch(err){row.querySelector(".ast").textContent="Not a usable GLB/glTF file: "+err.message;return}show()});
   row.querySelector("button").onclick=async()=>{await GB.assets.clear(id);if(GB.show3d)GB.show3d.rebuild();if(GB.r3d)GB.r3d.rebuild();show()}}
  dlg.addEventListener("focusin",()=>{if(!box.dataset.shown){box.dataset.shown=1;show()}});
 }
});
