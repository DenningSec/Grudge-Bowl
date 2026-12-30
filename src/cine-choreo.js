// cine-choreo.js: turns the showdown timeline into movement for both mascots.
//
// The timeline says who lands each hit and when. This file picks key poses around those moments (anticipation,
// contact, follow-through, recovery), blends them with smooth splines, and works out every footstep in advance
// so feet stay planted while the body moves. Everything is a function of story time, so any frame can be drawn
// directly: pausing, scrubbing, slow motion and replays all show exactly the same performance.
{
const GB=window.GB,CR=GB.cineRig;
if(CR){
const {I,NF,vec,mirror}=CR;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,f)=>a+(b-a)*f,sm=f=>{f=cl(f,0,1);return f*f*(3-2*f)};

// ---------- key poses. Lead side is L, rear side is R; the fighter on the right uses the mirror image ----------
const G={hx:0,hy:-.1,hz:0,hp:.06,hw:-.5,sp:.16,sw:-.12,np:-.05,
 lx:.17,ly:-.1,lz:.6,lo:.12,rx:-.13,ry:-.13,rz:.34,ro:.1,ax:.17,az:.36,aw:-.12,bx:-.2,bz:-.32,bw:-.75,fl:1,fr:1,lk:1,gb:1};
const on=(b,o)=>({...b,...o});
const P={
 guard:G,
 guardLow:on(G,{hy:-.17,hz:-.04,sp:.22,lz:.52,ly:-.05,rz:.3}),
 relaxed:{hy:-.02,hp:0,hw:-.12,sp:.02,lx:.36,ly:-.9,lz:.12,lo:.35,rx:-.36,ry:-.9,rz:.12,ro:.35,ax:.15,az:.06,aw:.12,bx:-.17,bz:-.06,bw:-.2,fl:.5,fr:.5,lk:.5,lc:1},
 walk:{hy:-.045,hp:.04,sp:.05,lx:.36,ly:-.84,lz:.16,lo:.4,rx:-.36,ry:-.84,rz:.16,ro:.4,ax:.11,az:0,bx:-.11,bz:0,fl:.6,fr:.6,lk:.3,lc:1.1},
 run:{hy:-.14,hp:.2,sp:.26,np:-.2,lx:.3,ly:-.5,lz:.32,lo:.4,rx:-.3,ry:-.5,rz:.32,ro:.4,ax:.09,az:0,bx:-.09,bz:0,fl:1,fr:1,lk:.6,lc:1.7},
 // straight punches
 jabW:on(G,{hw:-.62,sw:-.3,hz:-.05,lz:.46,hy:-.13,gb:0}),
 jab:on(G,{hw:-.72,sw:-.42,hz:.12,hy:-.12,sp:.2,lx:.02,ly:.06,lz:.97,lo:.5,rx:-.1,ry:-.05,rz:.28,gb:0}),
 crossW:on(G,{hw:-.95,sw:-.5,hz:-.13,hy:-.17,hp:.1,rx:-.3,ry:-.18,rz:.06,ro:.35,lx:.12,ly:-.02,lz:.56,gb:0}),
 cross:on(G,{hw:.35,sw:.5,hz:.2,hy:-.15,hp:.14,sp:.24,rx:.02,ry:.06,rz:1,ro:.6,lx:.2,ly:-.05,lz:.28,bw:-.15,bz:-.36,gb:0}),
 crossF:on(G,{hw:.55,sw:.68,hz:.25,hy:-.18,hp:.18,sp:.3,rx:.18,ry:-.06,rz:.86,ro:.5,lx:.24,ly:-.08,lz:.24,bw:0,bz:-.32,gb:0}),
 // big rear hook
 hookW:on(G,{hw:-1.15,sw:-.65,hz:-.16,hy:-.2,hp:.05,sp:.1,sr:-.08,rx:-.72,ry:-.05,rz:-.22,ro:.85,lx:.1,ly:0,lz:.56,gb:0}),
 hook:on(G,{hw:.3,sw:.55,hz:.18,hy:-.15,sp:.2,sr:.1,rx:-.2,ry:.08,rz:.84,ro:1,lx:.24,ly:-.12,lz:.22,bw:0,gb:0}),
 hookF:on(G,{hw:.8,sw:.8,hz:.2,hy:-.2,sp:.28,sr:.14,rx:.55,ry:-.02,rz:.55,ro:.9,lx:.32,ly:-.3,lz:.1,bw:.25,gb:0}),
 // lead hook and body shot
 lhookW:on(G,{hw:-.15,sw:.28,hz:-.02,hy:-.17,lx:.55,ly:-.12,lz:.25,lo:.75,gb:0}),
 lhook:on(G,{hw:-.95,sw:-.5,hz:.12,hy:-.13,lx:.1,ly:.07,lz:.8,lo:1,rx:-.12,ry:-.03,rz:.26,gb:0}),
 body:on(G,{hw:.3,sw:.45,hz:.2,hy:-.34,hp:.2,sp:.3,rx:0,ry:-.2,rz:.92,ro:.4,lx:.2,ly:.02,lz:.26,bw:0,gb:0}),
 // uppercut
 upW:on(G,{hw:-.8,sw:-.45,hz:0,hy:-.42,hp:.2,sp:.3,sr:-.12,rx:-.25,ry:-.75,rz:.1,ro:.3,lx:.15,ly:0,lz:.45,gb:0}),
 up:on(G,{hw:.35,sw:.4,hz:.2,hy:.0,hp:-.02,sp:-.04,rx:-.02,ry:.25,rz:.68,ro:.25,lx:.26,ly:-.3,lz:.16,bw:.1,gb:0}),
 upF:on(G,{hw:.55,sw:.5,hz:.18,hy:.05,hp:-.08,sp:-.2,rx:.05,ry:.75,rz:.42,ro:.3,lx:.36,ly:-.55,lz:.05,bw:.3,np:-.2,gb:0}),
 // rear kicks: low, roundhouse and spinning back kick
 lowW:on(G,{hw:-.6,hz:.02,hy:-.13,bx:-.15,by:.15,bz:-.15,wb:1,bp:.5,gb:0}),
 low:on(G,{hw:.45,sw:-.1,hz:.12,hy:-.12,sp:.05,bx:.05,by:.42,bz:.95,wb:1,bp:.6,aw:-.7,lx:.3,ly:-.1,lz:.35,rx:-.45,ry:-.35,rz:-.05,gb:0}),
 kickW:on(G,{hw:-.25,sw:-.2,hz:.03,hy:-.08,hp:-.08,sp:.05,bx:-.2,by:.62,bz:.2,wb:1,bp:.6,aw:-.6,gb:0}),
 kick:on(G,{hw:.95,sw:-.5,hz:.1,hy:-.04,hp:-.22,hr:.28,sp:-.05,bx:-.02,by:1.02,bz:1.05,wb:1,bp:.75,aw:-1.3,lx:.2,ly:-.05,lz:.42,rx:-.55,ry:-.4,rz:-.15,lo:.4,ro:.5,gb:0}),
 kickF:on(G,{hw:1.15,sw:-.3,hz:.12,hy:-.1,hp:-.05,hr:.1,bx:.3,by:.55,bz:.65,wb:1,bp:.5,aw:-1.3,rx:-.4,ry:-.4,rz:.05,gb:0}),
 spinW:on(G,{hw:.3,sw:.55,hz:.02,hy:-.24,sp:.25,lx:.3,ly:-.15,lz:.3,rx:.05,ry:-.1,rz:.45,gb:0,spin:0}),
 spinM:on(G,{hw:0,sw:.35,hz:0,hy:-.16,sp:.18,spin:3.3,lk:.3,bx:-.12,by:.5,bz:.05,wb:1,bp:.4,wa:0,lx:.22,ly:-.2,lz:.3,rx:-.2,ry:-.2,rz:.3,gb:0}),
 spinK:on(G,{hw:.5,sw:-.3,hz:.08,hy:-.05,hp:-.3,hr:.2,sp:.1,spin:5.5,lk:1,bx:-.05,by:1.08,bz:1.06,wb:1,bp:-.1,lx:.4,ly:-.25,lz:.25,rx:-.5,ry:-.35,rz:0,ro:.5,gb:0}),
 spinF:on(G,{hw:0,sw:0,hy:-.16,spin:6.283,bx:-.05,by:.3,bz:.3,wb:1,gb:0}),
 // flying punch
 flyW:on(G,{hw:-.7,sw:-.4,hy:-.42,hz:-.05,hp:.25,sp:.3,lx:.3,ly:-.5,lz:-.1,rx:-.35,ry:-.55,rz:-.15,gb:0}),
 flyU:on(G,{up:.5,wa:1,wb:1,hw:-.95,sw:-.6,hy:0,hp:.05,sp:-.05,ax:.12,ay:.5,az:.35,bx:-.12,by:.12,bz:-.5,ap:.4,bp:.8,rx:-.45,ry:.2,rz:-.2,ro:.8,lx:.15,ly:.05,lz:.7,gb:0}),
 fly:on(G,{up:.36,wa:1,wb:1,hw:.35,sw:.5,hy:0,hp:.25,sp:.25,ax:.14,ay:.25,az:.05,bx:-.12,by:.2,bz:-.5,ap:.5,bp:.9,rx:.02,ry:-.12,rz:1,ro:.6,lx:.35,ly:-.35,lz:-.05,gb:0}),
 land:on(G,{hy:-.4,hp:.22,sp:.25,lx:.3,ly:-.35,lz:.3,rx:-.25,ry:-.3,rz:.35,gb:0}),
 // shoulder charge, the football move
 ramW:on(G,{hw:-.3,hy:-.36,hp:.3,sp:.35,np:-.35,lx:.25,ly:-.45,lz:.35,rx:-.25,ry:-.6,rz:.1,gb:0}),
 ramR:on(P0(),{}),
 ram:on(G,{hw:-1.05,sw:-.35,hy:-.36,hz:.16,hp:.3,sp:.26,np:-.1,nr:-.25,lx:.12,ly:-.28,lz:.42,lo:.9,rx:-.2,ry:-.35,rz:.2,az:.42,bz:-.42,gb:0}),
 ramF:on(G,{hw:-.6,sw:.1,hy:-.12,hz:.18,hp:.14,sp:.1,np:-.2,lx:.4,ly:-.12,lz:.55,lo:.9,rx:-.35,ry:-.2,rz:.45,gb:0}),
 // thrown back by a charge: chest leads away, head and arms trail toward the attacker
 blast:on(G,{hw:-.25,sw:-.1,hz:-.3,hy:-.12,hp:-.28,sp:-.22,np:.4,lk:0,lx:.42,ly:.02,lz:.72,lo:.6,rx:-.42,ry:.02,rz:.66,ro:.6,az:.42,bz:-.05,fl:.1,fr:.1,gb:0}),
 // two-handed overhead smash with a folding chair or the sideline cooler
 smashW:on(G,{hw:-.3,sw:-.1,hz:-.12,hy:-.06,hp:-.12,sp:-.3,np:.2,lx:.05,ly:.62,lz:-.05,lo:.7,rx:-.05,ry:.7,rz:-.12,ro:.7,gb:0}),
 smash:on(G,{hw:-.1,sw:.05,hz:.2,hy:-.2,hp:.25,sp:.35,np:-.25,lx:.08,ly:.12,lz:.74,lo:.4,rx:-.08,ry:.18,rz:.78,ro:.4,gb:0}),
 smashF:on(G,{hw:0,sw:.1,hz:.2,hy:-.34,hp:.35,sp:.5,np:-.4,lx:.12,ly:-.5,lz:.6,rx:-.1,ry:-.45,rz:.62,gb:0}),
 // signature abilities
 gather:on(G,{hw:-.9,sw:-.35,hz:-.08,hy:-.32,hp:.12,sp:.2,lx:-.02,ly:-.5,lz:.32,lo:.6,rx:-.3,ry:-.55,rz:.18,ro:.6,fl:.2,fr:.2,gb:0}),
 gather2:on(G,{hw:-1.05,sw:-.45,hz:-.12,hy:-.4,hp:.12,sp:.24,lx:-.08,ly:-.52,lz:.24,lo:.7,rx:-.34,ry:-.55,rz:.06,ro:.7,fl:.2,fr:.2,gb:0}),
 release:on(G,{hw:-.05,sw:.05,hz:.2,hy:-.2,hp:.14,sp:.18,lx:.1,ly:-.06,lz:.92,lo:.4,rx:-.1,ry:-.06,rz:.92,ro:.4,az:.46,bz:-.42,fl:0,fr:0,gb:0}),
 releaseH:on(G,{hw:0,sw:.05,hz:.16,hy:-.22,hp:.14,sp:.2,lx:.12,ly:-.1,lz:.88,lo:.4,rx:-.12,ry:-.1,rz:.88,ro:.4,az:.46,bz:-.42,fl:0,fr:0,gb:0}),
 throwW:on(G,{hw:-1.1,sw:-.65,hz:-.16,hy:-.14,sp:-.1,rx:-.5,ry:.42,rz:-.38,ro:.8,lx:.12,ly:.08,lz:.8,gb:0}),
 throwR:on(G,{hw:.4,sw:.6,hz:.22,hy:-.18,hp:.18,sp:.3,rx:.05,ry:.08,rz:.96,ro:.5,lx:.3,ly:-.35,lz:.1,bw:0,fr:0,gb:0}),
 roarW:on(G,{hw:-.2,sw:0,hz:-.1,hy:-.2,hp:.1,sp:.35,np:.4,lx:.3,ly:-.45,lz:.4,rx:-.3,ry:-.45,rz:.4,lk:.4,gb:0}),
 roar:on(G,{hw:-.1,sw:.05,hz:.12,hy:-.14,hp:.06,sp:.02,np:-.15,lx:.8,ly:-.3,lz:.25,lo:.8,rx:-.8,ry:-.3,rz:.25,ro:.8,fl:.2,fr:.2,az:.4,bz:-.36,gb:0}),
 slamU:on(G,{up:.75,wa:1,wb:1,hw:0,sw:0,hy:0,hp:-.1,sp:-.25,ax:.2,ay:.35,az:-.1,bx:-.2,by:.35,bz:-.1,ap:.6,bp:.6,lx:.12,ly:.75,lz:.1,rx:-.12,ry:.75,rz:.1,lo:.6,ro:.6,gb:0}),
 slam:on(G,{hw:0,sw:0,hy:-.52,hz:-.05,hp:.4,sp:.5,np:-.6,lx:.18,ly:-.75,lz:.45,rx:-.18,ry:-.75,rz:.45,ax:.26,az:.2,bx:-.26,bz:-.2,bw:-.3,gb:0}),
 diveU:on(G,{up:1.25,wa:1,wb:1,hw:0,sw:0,hy:0,hp:-.1,sp:-.1,lx:.92,ly:.2,lz:-.05,lo:1,rx:-.92,ry:.2,rz:-.05,ro:1,ax:.1,ay:.35,az:.05,bx:-.1,by:.25,bz:-.2,ap:.8,bp:.8,fl:0,fr:0,gb:0}),
 dive:on(G,{up:.45,wa:1,wb:1,hw:.1,sw:0,hy:0,hp:-.35,sp:.2,lx:.75,ly:.25,lz:-.3,lo:1,rx:-.75,ry:.25,rz:-.3,ro:1,ax:.1,ay:.42,az:.92,bx:-.1,by:.35,bz:.9,ap:.1,bp:.1,fl:0,fr:0,gb:0}),
 slashU:on(G,{up:.55,wa:1,wb:1,hw:-.8,sw:-.5,hy:0,hp:.1,sp:-.1,ax:.12,ay:.4,az:.3,bx:-.12,by:.25,bz:-.4,ap:.5,bp:.8,rx:-.45,ry:.6,rz:-.05,ro:.9,lx:.4,ly:.35,lz:.4,fl:0,fr:0,gb:0}),
 slash:on(G,{hw:.45,sw:.55,hz:.2,hy:-.26,hp:.2,sp:.3,rx:.05,ry:-.02,rz:.85,ro:.8,lx:.45,ly:-.3,lz:.05,bw:0,fl:0,fr:0,gb:0}),
 slashF:on(G,{hw:.8,sw:.75,hz:.2,hy:-.34,hp:.25,sp:.42,rx:.45,ry:-.6,rz:.4,ro:.7,lx:.5,ly:-.35,lz:-.1,bw:.2,fl:0,fr:0,gb:0}),
 // defence
 block:on(G,{hw:-.45,sw:0,hz:-.08,hy:-.2,hp:.02,sp:.24,np:.2,lx:.11,ly:.1,lz:.4,lo:.05,rx:-.1,ry:.1,rz:.36,ro:.05,gb:0}),
 blockHit:on(G,{hw:-.55,sw:-.15,hz:-.2,hy:-.24,hp:-.04,sp:.26,np:.25,lx:.11,ly:.08,lz:.3,lo:.1,rx:-.1,ry:.08,rz:.27,ro:.1,gb:0}),
 slip:on(G,{hw:-.95,sw:-.45,hz:-.02,hy:-.26,hr:-.18,sp:.28,sr:-.42,np:0,lx:.15,ly:-.02,lz:.42,gb:0}),
 duck:on(G,{hw:-.35,sw:.05,hz:-.05,hy:-.5,hp:.22,sp:.5,np:-.55,lx:.18,ly:.02,lz:.42,rx:-.16,ry:.02,rz:.36,az:.4,bz:-.38,gb:0}),
 back:on(G,{hw:-.55,hz:-.22,hy:-.14,hp:-.14,sp:-.12,np:.1,lz:.5,gb:0}),
 // reactions
 rollHead:on(G,{hw:-.8,sw:-.45,hz:-.1,hy:-.16,sp:.02,sr:-.16,nw:-.5,nr:-.25,np:.1,lk:.2,lz:.4,ly:-.25,rz:.22,ry:-.25,gb:0}),
 legHit:on(G,{hw:-.7,sw:.1,hz:-.05,hy:-.24,hr:.14,sp:.34,np:.1,lk:.6,lz:.42,ly:-.3,rz:.2,gb:0}),
 headHit:on(G,{hw:-1.05,sw:-.75,hz:-.22,hy:-.14,hp:-.12,sp:-.24,sr:-.2,nw:-.7,np:-.35,nr:-.2,lk:0,lx:.45,ly:-.35,lz:.35,lo:.5,rx:-.5,ry:-.4,rz:.1,ro:.6,fl:.3,fr:.3,gb:0}),
 headHit2:on(G,{hw:-1.2,sw:-.6,hz:-.2,hy:-.22,hp:.05,sp:.15,sr:-.12,nw:-.35,np:.35,lk:.1,lx:.4,ly:-.5,lz:.3,rx:-.42,ry:-.5,rz:.15,fl:.4,fr:.4,gb:0}),
 chinHit:on(G,{hw:-.5,sw:0,hz:-.12,hy:.02,hp:-.2,sp:-.4,np:-.85,lk:0,lx:.55,ly:-.3,lz:.2,lo:.6,rx:-.55,ry:-.3,rz:.1,ro:.6,fl:.2,fr:.2,gb:0}),
 bodyHit:on(G,{hw:-.4,sw:0,hz:-.34,hy:-.24,hp:.42,sp:.55,np:.25,lk:.1,lx:.25,ly:-.28,lz:.62,rx:-.25,ry:-.28,rz:.6,fl:.3,fr:.3,gb:0}),
 stagger:on(G,{hw:-.5,sw:.2,hz:-.05,hy:-.2,hp:.12,sp:.3,sr:.14,np:.3,lk:.35,lx:.32,ly:-.62,lz:.28,rx:-.34,ry:-.66,rz:.2,az:.24,bz:-.24,fl:.4,fr:.4,gb:0}),
 // knocked down and getting up
 air:on(G,{up:.42,wa:1,wb:1,hw:-.2,sw:-.1,hy:0,tum:-.85,hp:.1,sp:.2,np:.35,lk:0,ax:.16,ay:.25,az:.25,bx:-.16,by:.1,bz:.4,ap:.5,bp:.6,lx:.6,ly:-.1,lz:.5,lo:.6,rx:-.6,ry:-.1,rz:.45,ro:.6,fl:.1,fr:.1,gb:0}),
 fall:on(G,{up:0,wa:1,wb:1,hw:-.1,sw:0,hy:-.42,tum:-1.0,hp:.15,sp:.25,np:.4,lk:0,ax:.17,ay:.2,az:.35,bx:-.17,by:.1,bz:.3,ap:.4,bp:.4,lx:.65,ly:-.3,lz:.35,rx:-.65,ry:-.3,rz:.3,fl:.1,fr:.1,gb:0}),
 down:on(G,{wa:1,wb:1,hw:0,sw:0,hy:-.8,tum:-1.5,hp:0,sp:.04,np:.12,lk:0,ax:.17,ay:.04,az:.1,bx:-.2,by:.12,bz:.34,ap:.35,bp:.3,lx:.72,ly:-.5,lz:-.12,lo:.8,rx:-.66,ry:-.62,rz:-.1,ro:.8,fl:.15,fr:.15,gb:0}),
 bounce:on(G,{wa:1,wb:1,hw:0,sw:0,hy:-.7,tum:-1.42,hp:.05,sp:.2,np:.4,lk:0,ax:.17,ay:.22,az:.35,bx:-.2,by:.28,bz:.42,ap:.35,bp:.3,lx:.72,ly:-.4,lz:.12,lo:.8,rx:-.66,ry:-.5,rz:.12,ro:.8,fl:.15,fr:.15,gb:0}),
 sit:on(G,{wa:1,wb:1,hw:0,sw:-.3,hy:-.78,tum:-.55,hp:.1,sp:.55,np:.2,lk:.3,ax:.2,ay:.02,az:.45,bx:-.2,by:.35,bz:.6,ap:.1,bp:0,lx:.4,ly:-.45,lz:.35,rx:-.5,ry:-.85,rz:-.3,ro:.4,fl:.3,fr:.2,gb:0}),
 kneel:on(G,{hw:-.25,sw:-.1,hy:-.5,hz:-.05,hp:.25,sp:.42,np:.05,lk:.6,ax:.17,az:.36,aw:0,bx:-.17,bz:-.42,bw:-.2,lx:.2,ly:-.55,lz:.5,rx:-.3,ry:-.8,rz:.2,fl:.6,fr:.6,gb:0}),
 // face-off, winner and champion poses
 stare:on(G,{hw:-.1,sw:0,hy:-.07,hz:.05,hp:.1,sp:.22,np:-.12,lx:.38,ly:-.82,lz:.12,lo:.5,rx:-.38,ry:-.82,rz:.12,ro:.5,az:.16,bz:-.14,aw:.05,bw:-.3,gb:0}),
 proud:{hy:-.01,hp:-.06,hw:0,sp:-.14,np:-.06,lx:.5,ly:-.72,lz:.02,lo:.75,rx:-.5,ry:-.72,rz:.02,ro:.75,ax:.2,az:.03,aw:.2,bx:-.2,bz:-.03,bw:-.2,fl:1,fr:1,lk:0},
 point:{hy:-.03,hw:.2,sw:.35,sp:0,hp:.02,lx:.45,ly:-.62,lz:.1,lo:.8,rx:-.05,ry:.02,rz:.98,ro:.3,ax:.18,az:.1,aw:.1,bx:-.2,bz:-.12,bw:-.4,fl:1,fr:.7,lk:.4},
 slump:on(G,{hw:-.1,sw:0,hy:-.12,hp:.12,sp:.42,np:.4,lk:0,lx:.3,ly:-.93,lz:.18,rx:-.3,ry:-.93,rz:.18,az:.1,bz:-.1,fl:.2,fr:.2,gb:0})
};
function P0(){return{hy:-.2,hp:.32,sp:.34,np:-.4,lx:.26,ly:-.45,lz:.34,lo:.4,rx:-.26,ry:-.45,rz:.34,ro:.4,ax:.09,az:0,bx:-.09,bz:0,fl:1,fr:1,lk:.7,lc:1.7}}
P.ramR=P0();
const VP={};for(const k in P)VP[k]=vec(P[k]);

// ---------- victory celebrations: one looping routine per mascot (beats of [seconds, pose changes]) ----------
const W0={...P.proud,lk:0},arms={lx:.5,ly:.75,lz:.1,lo:.6,rx:-.5,ry:.75,rz:.1,ro:.6},flexA={lx:.62,ly:.42,lz:.05,lo:1,rx:-.62,ry:.42,rz:.05,ro:1};
const hop=(u,o={})=>({up:u,wa:1,wb:1,ay:u*.3,by:u*.3,ap:.7,bp:.7,...o});
const CELE={
 bears:[[.5,{hy:-.2,sp:.3,lx:.12,ly:-.3,lz:.4,rx:-.5,ry:.1,rz:.3}],[.22,{hy:-.1,sp:0,lx:.5,ly:.1,lz:.3,rx:-.08,ry:-.28,rz:.36}],[.22,{lx:.08,ly:-.28,lz:.36,rx:-.5,ry:.1,rz:.3}],[.22,{lx:.5,ly:.1,lz:.3,rx:-.08,ry:-.28,rz:.36}],[.5,{...flexA,sp:-.3,np:-.45,hy:-.12}],[.7,{...flexA,sp:-.34,np:-.5,hy:-.1}]],
 packers:[[.35,{hy:-.35,sp:.35,lx:.35,ly:-.6,lz:-.3,rx:-.35,ry:-.6,rz:-.3}],[.3,{...hop(.7),...arms}],[.32,{hy:-.3,sp:.2,...arms}],[.4,{hy:-.03,...arms,sr:.2}],[.4,{hy:-.03,...arms,sr:-.2}]],
 cowboys:[[.3,{rx:-.3,ry:.95,rz:.1,hr:.08,hx:.06}],[.3,{rx:0,ry:.98,rz:.2,hr:-.06,hx:-.05}],[.3,{rx:-.2,ry:.9,rz:-.1,hr:.08,hx:.06}],[.3,{rx:0,ry:.98,rz:.2,hr:-.06,hx:-.05}],[.7,{hp:.3,sp:.35,np:.2,rx:.1,ry:-.3,rz:.5,lx:.5,ly:-.5,lz:-.2}]],
 eagles:[[.5,{lx:.98,ly:.25,lz:0,lo:1,rx:-.98,ry:.25,rz:0,ro:1,sp:-.2,np:-.3}],[.28,{lx:.9,ly:-.45,lz:.1,lo:1,rx:-.9,ry:-.45,rz:.1,ro:1,hy:-.12}],[.28,{...hop(.4),lx:.95,ly:.35,lz:0,lo:1,rx:-.95,ry:.35,rz:0,ro:1}],[.3,{lx:.9,ly:-.4,lz:.1,lo:1,rx:-.9,ry:-.4,rz:.1,ro:1,hy:-.2}]],
 steelers:[[.35,{lx:.62,ly:.05,lz:.05,lo:1,rx:-.62,ry:-.5,rz:.05,ro:1,sw:.25}],[.25,{lx:.62,ly:.05,lz:.05,lo:1,rx:-.62,ry:-.5,rz:.05,ro:1,sw:.25}],[.35,{lx:.62,ly:-.5,lz:.05,lo:1,rx:-.62,ry:.05,rz:.05,ro:1,sw:-.25}],[.25,{lx:.62,ly:-.5,lz:.05,lo:1,rx:-.62,ry:.05,rz:.05,ro:1,sw:-.25}],[.4,{...flexA,hy:-.14}],[.6,{...flexA,hy:-.14}]],
 ravens:[[.6,{lx:.2,ly:-.15,lz:.45,lo:1,rx:-.05,ry:-.1,rz:.52,ro:1,sp:.35,np:.3,hy:-.12}],[.35,{lx:.95,ly:.3,lz:-.05,lo:1,rx:-.95,ry:.3,rz:-.05,ro:1,sp:-.25,np:-.4}],[.9,{lx:.97,ly:.32,lz:-.05,lo:1,rx:-.97,ry:.32,rz:-.05,ro:1,sp:-.27,np:-.45}]],
 chiefs:[[.5,{hy:-.3,sp:.4,lx:.35,ly:-.6,lz:.3,rx:-.35,ry:-.6,rz:.3,np:.3}],[.45,{sp:-.38,np:-.85,lx:.6,ly:-.45,lz:-.2,rx:-.6,ry:-.45,rz:-.2,hy:-.05}],[1.1,{sp:-.42,np:-.92,lx:.62,ly:-.4,lz:-.24,rx:-.62,ry:-.4,rz:-.24,hy:-.05}]],
 raiders:[[.4,{rx:-.15,ry:.98,rz:.1,lx:.45,ly:-.6,lz:.1,sr:-.1}],[.35,{rx:.4,ry:.1,rz:.8,sw:.5,sp:.1}],[.35,{rx:-.7,ry:.1,rz:.6,sw:-.3,sp:.1}],[.7,{rx:-.15,ry:.98,rz:.1,lx:.45,ly:-.6,lz:.1,sr:-.1,sp:-.2,np:-.3}]],
 broncos:[[.4,{hy:-.3,sp:.35,lx:.3,ly:-.3,lz:.5,rx:-.3,ry:-.3,rz:.5}],[.35,{sp:-.35,hp:-.15,np:-.3,wa:1,ax:.12,ay:.6,az:.35,ap:.6,lx:.25,ly:.35,lz:.6,rx:-.25,ry:.15,rz:.65}],[.3,{sp:-.35,hp:-.15,np:-.3,wa:1,ax:.12,ay:.5,az:.45,ap:.6,lx:.25,ly:.15,lz:.65,rx:-.25,ry:.35,rz:.6}],[.35,{hy:-.15,sp:.15}]],
 "49ers":[[.45,{hy:-.3,sp:.45,hp:.2,lx:.1,ly:-.5,lz:.6,rx:-.1,ry:-.35,rz:.65}],[.3,{sw:.4,lx:.4,ly:.35,lz:-.1,rx:.1,ry:.4,rz:-.05,sp:-.05}],[.5,{rx:-.1,ry:.12,rz:.32,ro:.7,lx:.45,ly:-.62,lz:.05,np:-.1}],[.7,{rx:-.15,ry:.98,rz:.15,sp:-.2,np:-.35}]],
 seahawks:[[.4,{rx:-.1,ry:.98,rz:.1,lx:.5,ly:-.6,lz:0,np:-.3}],[.35,{lx:.95,ly:.3,lz:0,lo:1,rx:-.95,ry:.3,rz:0,ro:1,...hop(.35)}],[.3,{lx:.85,ly:-.45,lz:.1,lo:1,rx:-.85,ry:-.45,rz:.1,ro:1,hy:-.24,sp:.1}],[.3,{lx:.95,ly:.3,lz:0,lo:1,rx:-.95,ry:.3,rz:0,ro:1,...hop(.3)}],[.3,{lx:.85,ly:-.45,lz:.1,lo:1,rx:-.85,ry:-.45,rz:.1,ro:1,hy:-.2}]],
 patriots:[[.5,{rx:-.28,ry:.36,rz:.22,ro:.95,lx:.3,ly:-.95,lz:0,sp:-.1}],[.8,{rx:-.28,ry:.36,rz:.22,ro:.95,lx:.3,ly:-.95,lz:0,sp:-.1}],[.35,{rx:-.3,ry:.95,rz:.2,ro:.5,lx:.3,ly:-.95,lz:0,sp:-.15,np:-.25}],[.6,{rx:-.3,ry:.95,rz:.2,ro:.5,lx:.3,ly:-.95,lz:0,sp:-.15,np:-.25}]],
 jets:[[.45,{lx:.98,ly:.15,lz:0,lo:1,rx:-.98,ry:-.15,rz:0,ro:1,sr:.28,hp:.15,hx:.1}],[.45,{lx:.98,ly:-.15,lz:0,lo:1,rx:-.98,ry:.15,rz:0,ro:1,sr:-.28,hp:.15,hx:-.1}],[.35,{hy:-.3,sp:.3,lx:.4,ly:-.6,lz:-.3,rx:-.4,ry:-.6,rz:-.3}],[.3,{...hop(.6),rx:-.1,ry:.98,rz:.2,lx:.2,ly:-.5,lz:.2}],[.4,{hy:-.15,rx:-.1,ry:.98,rz:.2}]],
 giants:[[.4,{wa:1,ax:.25,ay:.35,az:.1,hr:-.1,...flexA}],[.25,{hy:-.16,...flexA}],[.4,{wb:1,bx:-.25,by:.35,bz:.1,hr:.1,...flexA}],[.25,{hy:-.16,...flexA}],[.6,{...arms,sp:-.25,np:-.4}]],
 browns:[[.35,{hy:-.42,sp:.5,hp:.25,np:-.6,lx:.25,ly:-.7,lz:.45,rx:-.25,ry:-.7,rz:.45}],[.2,{hy:-.36,sp:.35,hp:.2,np:-.8,lx:.25,ly:-.7,lz:.45,rx:-.25,ry:-.7,rz:.45}],[.2,{hy:-.42,sp:.5,hp:.25,np:-.5,lx:.25,ly:-.7,lz:.45,rx:-.25,ry:-.7,rz:.45}],[.2,{hy:-.36,sp:.35,hp:.2,np:-.8,lx:.25,ly:-.7,lz:.45,rx:-.25,ry:-.7,rz:.45}],[.35,{...hop(.5),...arms}],[.35,{hy:-.2}]],
 bengals:[[.35,{rx:-.5,ry:.6,rz:.3,sw:-.4,ro:1}],[.22,{rx:.3,ry:-.4,rz:.6,sw:.4,ro:.8}],[.35,{lx:.5,ly:.6,lz:.3,sw:.4,lo:1,rx:-.3,ry:-.5,rz:.3}],[.22,{lx:-.3,ly:-.4,lz:.6,sw:-.4,lo:.8,rx:-.4,ry:-.5,rz:.2}],[.4,{sp:-.35,np:-.5,lx:.7,ly:-.25,lz:.1,rx:-.7,ry:-.25,rz:.1}],[.6,{sp:-.38,np:-.55,lx:.72,ly:-.22,lz:.1,rx:-.72,ry:-.22,rz:.1}]],
 lions:[[.6,{hy:-.24,hp:.2,sp:.4,np:.1,lx:.4,ly:-.6,lz:.2,rx:-.4,ry:-.6,rz:.2}],[.45,{hy:-.06,sp:-.3,np:-.6,lx:.75,ly:-.35,lz:-.1,rx:-.75,ry:-.35,rz:-.1}],[1.2,{hy:-.06,sp:-.36,np:-.7,lx:.8,ly:-.3,lz:-.14,rx:-.8,ry:-.3,rz:-.14,nw:.2}]],
 vikings:[[.55,{lx:.7,ly:.62,lz:.1,lo:.8,rx:-.7,ry:.62,rz:.1,ro:.8,sp:-.12}],[.16,{lx:.04,ly:.82,lz:.32,lo:.8,rx:-.04,ry:.82,rz:.32,ro:.8}],[.3,{lx:.04,ly:.82,lz:.32,lo:.8,rx:-.04,ry:.82,rz:.32,ro:.8}],[.55,{lx:.7,ly:.62,lz:.1,lo:.8,rx:-.7,ry:.62,rz:.1,ro:.8,sp:-.12}],[.16,{lx:.04,ly:.82,lz:.32,lo:.8,rx:-.04,ry:.82,rz:.32,ro:.8}],[.3,{lx:.04,ly:.82,lz:.32,lo:.8,rx:-.04,ry:.82,rz:.32,ro:.8}]],
 bills:[[.4,{hy:-.4,sp:.4,lx:.4,ly:-.6,lz:-.3,rx:-.4,ry:-.6,rz:-.3}],[.32,{...hop(.65),...flexA}],[.22,{hy:-.42,hp:.3,sp:.45,np:-.4,lx:.2,ly:-.75,lz:.45,rx:-.2,ry:-.75,rz:.45}],[.4,{hy:-.3,hp:.2,sp:.3,lx:.2,ly:-.75,lz:.45,rx:-.2,ry:-.75,rz:.45}],[.7,{...flexA,sp:-.25,np:-.45}]],
 // short two-step turns, crest-high salute
 cardinals:[[.3,{lx:.9,ly:.1,lz:.2,lo:1,rx:-.9,ry:-.3,rz:.1,ro:1,sr:.16,hx:.05}],[.3,{lx:.9,ly:-.3,lz:.1,lo:1,rx:-.9,ry:.1,rz:.2,ro:1,sr:-.16,hx:-.05}],[.28,{...hop(.35),lx:.7,ly:.6,lz:.1,lo:1,rx:-.7,ry:.6,rz:.1,ro:1}],[.7,{hy:-.12,rx:-.12,ry:.1,rz:.36,ro:.8,lx:.85,ly:.35,lz:-.05,lo:1,np:-.3,sp:-.2}]],
 // folds in, then a slow spread and hold
 falcons:[[.55,{hy:-.38,hp:.2,sp:.4,np:-.3,lx:.25,ly:-.4,lz:-.3,lo:1,rx:-.25,ry:-.4,rz:-.3,ro:1}],[.3,{...hop(.55),lx:.98,ly:.2,lz:-.1,lo:1,rx:-.98,ry:.2,rz:-.1,ro:1}],[.3,{hy:-.28,lx:.9,ly:-.2,lz:.2,lo:1,rx:-.9,ry:-.2,rz:.2,ro:1}],[.9,{hy:-.05,lx:.98,ly:.05,lz:-.1,lo:1,rx:-.98,ry:.05,rz:-.1,ro:1,sp:-.2,np:.2,nw:.4}]],
 // stalks low, two swipes, chest beat
 panthers:[[.45,{hy:-.32,hp:.25,sp:.35,np:-.4,lx:.3,ly:-.45,lz:.6,rx:-.3,ry:-.6,rz:.2,sw:-.25}],[.45,{hy:-.32,hp:.25,sp:.35,np:-.4,lx:.3,ly:-.6,lz:.2,rx:-.3,ry:-.45,rz:.6,sw:.25}],[.25,{rx:-.1,ry:-.05,rz:.3,lx:.55,ly:.1,lz:.2,sp:-.1}],[.2,{lx:.1,ly:-.05,lz:.3,rx:-.55,ry:.1,rz:.2,sp:-.1}],[.8,{sp:-.3,np:-.5,lx:.7,ly:-.45,lz:-.1,lo:.9,rx:-.7,ry:-.45,rz:-.1,ro:.9}]],
 // paws the ground, then horns up
 texans:[[.35,{hy:-.2,hp:.25,sp:.4,np:.2,wb:1,bx:-.15,by:.18,bz:.1,lx:.4,ly:-.6,lz:-.1,rx:-.4,ry:-.6,rz:-.1}],[.25,{hy:-.2,hp:.25,sp:.4,np:.2,wb:1,bx:-.15,by:.06,bz:-.4,lx:.4,ly:-.6,lz:-.1,rx:-.4,ry:-.6,rz:-.1}],[.5,{sp:-.2,np:-.35,rx:-.35,ry:.9,rz:.2,lx:.4,ly:-.65,lz:.05}],[.7,{sp:-.2,np:-.35,rx:-.35,ry:.92,rz:.2,lx:.4,ly:-.65,lz:.05,hr:.06,hx:.05}]],
 // high-knee prance on the spot
 colts:[[.26,{wa:1,ax:.14,ay:.55,az:.25,ap:.7,lx:.25,ly:-.45,lz:.1,rx:-.25,ry:-.2,rz:.5}],[.2,{hy:-.12,lx:.25,ly:-.35,lz:.3,rx:-.25,ry:-.35,rz:.3}],[.26,{wb:1,bx:-.14,by:.55,bz:.25,bp:.7,rx:-.25,ry:-.45,rz:.1,lx:.25,ly:-.2,lz:.5}],[.2,{hy:-.12,lx:.25,ly:-.35,lz:.3,rx:-.25,ry:-.35,rz:.3}],[.7,{sp:-.25,np:-.6,nw:.35,lx:.5,ly:-.5,lz:-.1,rx:-.5,ry:-.5,rz:-.1}]],
 // sharp left-right poses with a long growl
 jaguars:[[.28,{hy:-.2,sw:.5,sr:.12,lx:.6,ly:.3,lz:.3,lo:1,rx:-.3,ry:-.45,rz:.4}],[.4,{hy:-.2,sw:.5,sr:.12,lx:.6,ly:.3,lz:.3,lo:1,rx:-.3,ry:-.45,rz:.4}],[.28,{hy:-.2,sw:-.5,sr:-.12,rx:-.6,ry:.3,rz:.3,ro:1,lx:.3,ly:-.45,lz:.4}],[.4,{hy:-.2,sw:-.5,sr:-.12,rx:-.6,ry:.3,rz:.3,ro:1,lx:.3,ly:-.45,lz:.4}],[.8,{hy:-.1,sp:.1,np:-.3,lx:.75,ly:-.1,lz:.35,lo:1,rx:-.75,ry:-.1,rz:.35,ro:1}]],
 // head-butts the air twice, then fists on hips
 rams:[[.4,{hy:-.12,sp:-.25,np:-.3,lx:.4,ly:-.6,lz:-.2,rx:-.4,ry:-.6,rz:-.2}],[.16,{hy:-.26,hp:.3,sp:.45,np:.35,lx:.4,ly:-.6,lz:-.3,rx:-.4,ry:-.6,rz:-.3}],[.4,{hy:-.12,sp:-.25,np:-.3,lx:.4,ly:-.6,lz:-.2,rx:-.4,ry:-.6,rz:-.2}],[.16,{hy:-.26,hp:.3,sp:.45,np:.35,lx:.4,ly:-.6,lz:-.3,rx:-.4,ry:-.6,rz:-.3}],[.9,{lx:.42,ly:-.55,lz:.08,lo:1,rx:-.42,ry:-.55,rz:.08,ro:1,sp:-.16,np:-.15}]],
 // one hand strikes the sky, the other the floor, then swaps
 chargers:[[.35,{hy:-.3,sp:.3,lx:.1,ly:-.3,lz:.4,rx:-.1,ry:-.3,rz:.4}],[.18,{rx:-.3,ry:.95,rz:.1,lx:.5,ly:-.8,lz:.2,sr:-.15,hy:-.12}],[.5,{rx:-.3,ry:.95,rz:.1,lx:.5,ly:-.8,lz:.2,sr:-.15,hy:-.12}],[.18,{lx:.3,ly:.95,lz:.1,rx:-.5,ry:-.8,rz:.2,sr:.15,hy:-.12}],[.5,{lx:.3,ly:.95,lz:.1,rx:-.5,ry:-.8,rz:.2,sr:.15,hy:-.12}]],
 // a rolling wave through the whole body, then a leap
 dolphins:[[.3,{lx:.75,ly:.2,lz:.2,lo:1,rx:-.75,ry:-.25,rz:.2,ro:1,hx:.08,sr:.2}],[.3,{lx:.75,ly:-.25,lz:.2,lo:1,rx:-.75,ry:.2,rz:.2,ro:1,hx:-.08,sr:-.2}],[.32,{hy:-.4,sp:.45,hp:.15,lx:.2,ly:-.6,lz:.3,rx:-.2,ry:-.6,rz:.3}],[.36,{...hop(.85),lx:.12,ly:.9,lz:.15,rx:-.12,ry:.9,rz:.15,sp:-.2,np:-.3}],[.4,{hy:-.32,sp:.2,lx:.6,ly:-.2,lz:.3,rx:-.6,ry:-.2,rz:.3}]],
 // brass-band strut, playing an imaginary trumpet
 saints:[[.32,{lx:.08,ly:.12,lz:.55,rx:-.08,ry:.12,rz:.62,lo:.9,ro:.9,sr:.12,hx:.06,sp:-.12}],[.32,{lx:.08,ly:.18,lz:.55,rx:-.08,ry:.18,rz:.62,lo:.9,ro:.9,sr:-.12,hx:-.06,sp:-.2,np:-.15}],[.32,{lx:.08,ly:.12,lz:.55,rx:-.08,ry:.12,rz:.62,lo:.9,ro:.9,sr:.12,hx:.06,sp:-.12}],[.5,{lx:.08,ly:.38,lz:.5,rx:-.08,ry:.38,rz:.58,lo:.9,ro:.9,sp:-.32,np:-.35}],[.5,{hp:.25,sp:.4,np:.2,rx:-.05,ry:-.3,rz:.4,lx:.6,ly:-.35,lz:-.1}]],
 // looks through a spyglass, then a sweeping bow
 buccaneers:[[.5,{rx:-.05,ry:.3,rz:.42,ro:.9,lx:.02,ly:.28,lz:.75,lo:.7,sw:-.3,nw:-.2}],[.7,{rx:-.05,ry:.3,rz:.42,ro:.9,lx:.02,ly:.28,lz:.75,lo:.7,sw:.35,nw:.2}],[.35,{rx:-.2,ry:.98,rz:.1,lx:.45,ly:-.6,lz:.1,sp:-.15}],[.6,{hp:.32,sp:.4,np:.15,rx:.15,ry:-.35,rz:.5,lx:.6,ly:-.3,lz:-.3}]],
 // hammers fists together, then holds the sky
 titans:[[.35,{lx:.6,ly:-.02,lz:.35,lo:1,rx:-.6,ry:-.02,rz:.35,ro:1,sp:-.1}],[.14,{lx:.09,ly:-.05,lz:.45,lo:1,rx:-.09,ry:-.05,rz:.45,ro:1,sp:.12,hy:-.12}],[.35,{lx:.6,ly:-.02,lz:.35,lo:1,rx:-.6,ry:-.02,rz:.35,ro:1,sp:-.1}],[.14,{lx:.09,ly:-.05,lz:.45,lo:1,rx:-.09,ry:-.05,rz:.45,ro:1,sp:.12,hy:-.12}],[.5,{hy:-.26,lx:.42,ly:.7,lz:.05,lo:1,rx:-.42,ry:.7,rz:.05,ro:1,np:-.3}],[.8,{hy:-.02,lx:.4,ly:.86,lz:.05,lo:.8,rx:-.4,ry:.86,rz:.05,ro:.8,np:-.4,sp:-.12}]],
 // directs the air support, then points at the crowd
 commanders:[[.3,{lx:.9,ly:.25,lz:.1,lo:1,rx:-.9,ry:.25,rz:.1,ro:1}],[.3,{lx:.3,ly:.75,lz:.2,lo:1,rx:-.3,ry:.75,rz:.2,ro:1}],[.3,{lx:.9,ly:.25,lz:.1,lo:1,rx:-.9,ry:.25,rz:.1,ro:1}],[.35,{rx:-.2,ry:.95,rz:.2,lx:.42,ly:-.55,lz:.08,lo:1}],[.25,{rx:-.1,ry:.05,rz:.95,lx:.42,ly:-.55,lz:.08,lo:1,sp:.08,sw:.2}],[.6,{rx:-.3,ry:.05,rz:.93,lx:.42,ly:-.55,lz:.08,lo:1,sp:.08,sw:-.1}]]
};
const CELE_KIND={flex:"giants",jump:"packers",dance:"cowboys",roar:"lions",flap:"eagles"};

// ---------- a movement track: poses and floor positions joined by smooth splines ----------
// Channels lead or trail by a few hundredths of a second (hips first, then spine, then head), which gives overlap.
const LEAD=new Float32Array(NF);for(const k of["hx","hy","hz","hp","hw","hr"])LEAD[I[k]]=.03;for(const k of["sp","sw","sr"])LEAD[I[k]]=.012;for(const k of["np","nw","nr"])LEAD[I[k]]=-.025;
const NR=3;   // floor channels: x, z, extra yaw
class Track{
 constructor(){this.k=[]}
 add(s,p,r,o={}){const K=this.k,l=K[K.length-1];if(l&&s<=l.s+.004){if(o.cut&&s>=l.s-.004){s=l.s+.0041}else{while(K.length&&K[K.length-1].s>=s-.02&&!K[K.length-1].cut)K.pop()}}K.push({s,p,r:Float32Array.from(r),cut:!!o.cut,soft:!!o.soft})}
 done(){ // monotone tangents: no overshoot, continuous speed
  const K=this.k,n=K.length;for(const kk of K){kk.m=new Float32Array(NF);kk.mr=new Float32Array(NR)}
  const tan=(get,set,c)=>{for(let i=0;i<n;i++){const a=K[i-1],b=K[i],d=K[i+1];if(!a||!d||b.cut||d.cut){set(b,c,0);continue}
   const h0=b.s-a.s,h1=d.s-b.s,s0=(get(b)[c]-get(a)[c])/h0,s1=(get(d)[c]-get(b)[c])/h1;
   if(s0*s1<=0)set(b,c,0);else{const w1=2*h1+h0,w2=h1+2*h0;set(b,c,(w1+w2)/(w1/s0+w2/s1))}}};
  for(let c=0;c<NF;c++)tan(q=>q.p,(q,c2,v)=>{q.m[c2]=v},c);for(let c=0;c<NR;c++)tan(q=>q.r,(q,c2,v)=>{q.mr[c2]=v},c);return this}
 idx(s){const K=this.k;let a=0,b=K.length-1;if(s<=K[0].s)return 0;while(a<b){const m=(a+b+1)>>1;if(K[m].s<=s)a=m;else b=m-1}return a}
 ch(i,s,c,P,M){const K=this.k,a=K[i],b=K[i+1];if(!b||b.cut||s<=a.s)return a[P][c];const h=b.s-a.s,u=(s-a.s)/h;if(u>=1)return b[P][c];const u2=u*u,u3=u2*u;
  return a[P][c]*(2*u3-3*u2+1)+a[M][c]*h*(u3-2*u2+u)+b[P][c]*(3*u2-2*u3)+b[M][c]*h*(u3-u2)}
 seg(s){ // bounds of the continuous take that contains s
  const i=this.idx(s),K=this.k;let a=i,b=i;while(a>0&&!K[a].cut)a--;while(b+1<K.length&&!K[b+1].cut)b++;return[K[a].s,b+1<K.length?K[b+1].s-1e-4:1e9]}
 pose(s,out){const i=this.idx(s),[lo,hi]=this._sg&&this._sg[2]<=s&&s<this._sg[3]?this._sg:(this._sg=[...this.seg(s)],this._sg[2]=this._sg[0],this._sg[3]=this._sg[1],this._sg);
  for(let c=0;c<NF;c++){const L=LEAD[c];if(!L){out[c]=this.ch(i,s,c,"p","m");continue}const q=cl(s+L,lo,hi);out[c]=this.ch(this.idx(q),q,c,"p","m")}return out}
 root(s,out){const i=this.idx(s);for(let c=0;c<NR;c++)out[c]=this.ch(i,s,c,"r","mr");return out}
}

// ---------- the choreographer ----------
function choreograph(TL,rigs,info){
 const tr=[new Track(),new Track()],con=[],fx=[],cues=[],ax=new Track();   // ax: the fight's axis (centre x, centre z, angle)
 const zero=new Float32Array(NF),R=(()=>{let a=TL.seed^0x2f6b;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();
 const big=(rigs[0].leg+rigs[1].leg)/2,GAP=1.32*big+.12,cur=[{x:-GAP,z:0,f:0},{x:GAP,z:0,f:0}];
 const PV=(i,p,o)=>{let v=typeof p==="string"?VP[p]:p instanceof Float32Array?p:vec(p);if(o){v=new Float32Array(v);for(const k in o)v[I[k]]=o[k]}return i?mirror(v):v};
 const key=(i,s,p,o={})=>{const c=cur[i];if(o.x!==undefined)c.x=o.x;if(o.z!==undefined)c.z=o.z;if(o.f!==undefined)c.f=o.f;tr[i].add(s,PV(i,p,o.p),[c.x,c.z,c.f],o)};
 const FX=(k,s,o)=>fx.push({k,s,...o}),CUE=(s,k,v=1)=>cues.push({s,k,v});
 const sg=i=>i?1:-1;                 // own side of the ring
 // poses are written for the fighter on the left; the one on the right uses the mirror image, so the other hand or foot
 const side=(i,l)=>i&&l?l.slice(0,-1)+(l.endsWith("L")?"R":"L"):l;
 // how far apart the two bodies stand for each kind of blow. Measured on the real skeletons: the attacker holds
 // the contact pose and the pair is moved apart until the arm or leg is almost straight and the bodies are clear
 const MV={jab:["jab","handL","head"],lhook:["lhook","handL","head"],punch:["cross","handR","head"],hook:["hook","handR","head"],body:["body","handR","chest"],up:["up","handR","chin"],kick:["kick","footR","chest"],low:["low","footR","thigh"],fly:["fly","handR","head"],dive:["dive","footR","chest"],
  ram:["ram",null,null,1.08],smash:["smash",null,null,1.75]},RC={};
 const reach=(a,d,m)=>{const id=a+m;if(RC[id])return RC[id];const [pose,l0,part,k]=MV[m],limb=side(a,l0),A=rigs[a],D=rigs[d],dir=a?-1:1,pa=PV(a,pose),pd=PV(d,"guard"),A0={x:0,y:0,z:0},D0={x:0,y:0,z:0},la={x:0,y:0,z:0},ld={x:0,y:0,z:0},o=new window.THREE.Vector3();
  pa[I.lk]=0;pd[I.lk]=0;
  const at=x=>{D0.x=dir*x;CR.solve(A,pa,A0,dir*Math.PI/2,null,null,null);CR.solve(D,pd,D0,-dir*Math.PI/2,null,null,null)};
  const body=()=>Math.hypot(A.w.chest.x-D.w.chest.x,A.w.chest.z-D.w.chest.z)/(A.chestR+D.chestR);
  const heads=()=>A.w.head.distanceTo(D.w.head)/(A.headR+D.headR);   // heads never overlap in a body blow
  const far=()=>{if(!limb)return body()>k&&(m!=="ram"||heads()>1.25);const S=limb[4],foot=limb[0]==="f",from=A.w[(foot?"hip":"sh")+S]||A.w.hips,L=foot?A.leg*.97:A.arm*(A.j.clavL?1.0:.95);info.point(part,a,d,o);return Math.hypot(from.x-o.x,from.y-o.y,from.z-o.z)>L};
  let lo=0,hi=6;for(let n=0;n<22;n++){const x=(lo+hi)/2;at(x);if(far())hi=x;else lo=x}
  if(limb){let l2=lo,h2=6;at(l2);if(Math.min(body(),heads())<1.0){for(let n=0;n<18;n++){const x=(l2+h2)/2;at(x);if(Math.min(body(),heads())<1.0)l2=x;else h2=x}lo=l2}}
  return RC[id]=lo};
 const contact=(a,d,limb,part,s,o={})=>con.push({a,d,limb:side(a,limb),part,s,in:o.in||.09,hold:o.hold||.05,out:o.out||.16,w:o.w||1});
 let mid=0;                          // centre of the fight, pushed toward the side that is behind
 const home=i=>mid+sg(i)*GAP;

 // ----- hit reactions -----
 function react(d,s,h,a){            // h: {type, tier, down, ko, push}
  const dir=sg(d),push=h.push||[.12,.3,.55,.7,1][h.tier],x0=cur[d].x,pz=cur[d].z;
  if(h.type==="body"&&!h.down){key(d,s+.075,"bodyHit",{x:x0+dir*push*.35,p:{sk:1}});key(d,s+.3,"bodyHit",{x:x0+dir*push*.9,p:{hy:-.28,sk:1}});key(d,s+.62,"stagger",{x:x0+dir*push});return .62}
  if(h.type==="chin"&&!h.down){key(d,s+.07,"chinHit",{x:x0+dir*push*.3,p:{sk:1}});key(d,s+.28,"chinHit",{x:x0+dir*push*.85,p:{hy:-.08,np:-.6}});key(d,s+.62,"stagger",{x:x0+dir*push*1.1});return .62}
  if(h.type==="blast"&&!h.down){key(d,s+.05,"blast",{x:x0+dir*.3,p:{sk:1}});key(d,s+.3,"blast",{x:x0+dir*(.3+push),p:{sk:1,hp:-.12}});key(d,s+.64,"stagger",{x:x0+dir*(.4+push)});return .64}
  if(!h.down){key(d,s+.07,"headHit",{x:x0+dir*push*.3});key(d,s+.26,"headHit2",{x:x0+dir*push*.9});key(d,s+.58,"stagger",{x:x0+dir*push*1.1});return .58}
  // knocked down: lifted by the hit, back lands first, small bounce, settle
  const far=[.8,.9,1.15,1.35,2.0][h.tier]*big,up=[.2,.25,.4,.5,.85][h.tier],T=.3+up*.45,first=h.type==="blast"?"blast":h.type==="chin"?"chinHit":h.type==="body"?"bodyHit":"headHit";
  if(h.type==="blast"){key(d,s+.07,first,{x:x0+dir*.3,p:{sk:1}})}else key(d,s+.06,first,{x:x0+dir*.12});key(d,s+.06+T*.5,"air",{x:x0+dir*(.12+far*.5),p:{up}});
  key(d,s+.06+T,"fall",{x:x0+dir*(.12+far*.88)});key(d,s+.15+T,"down",{x:x0+dir*(.12+far)});key(d,s+.27+T,"bounce",{x:x0+dir*(.2+far)});key(d,s+.42+T,"down",{x:x0+dir*(.24+far)});
  FX("dust",s+.15+T,{i:d,n:h.tier>2?26:14});CUE(s+.13+T,"bodyfall",h.tier/3);
  return .45+T;
 }
 function getUp(d,s,x){key(d,s,"down");key(d,s+.32,"sit",{p:{hy:-.76}});key(d,s+.68,"kneel",{x:lerp(cur[d].x,x,.12)});key(d,s+1.0,"guardLow",{x:lerp(cur[d].x,x,.35)});return 1.0}

 // ----- defence -----
 function defend(d,s,kind,dodge){
  if(kind==="block"){key(d,s-.2,"guard");key(d,s-.03,"block");key(d,s+.07,"blockHit",{x:cur[d].x+sg(d)*.1,p:{sk:1}});key(d,s+.3,"block")}
  else if(kind==="whiff"){key(d,s-.22,"guard");key(d,s+.0,dodge==="duck"?"duck":"slip",{z:cur[d].z+(dodge==="slip"?.1:0)});key(d,s+.16,dodge==="duck"?"duck":"slip")}
 }
 // ----- light attacks by the side that won fewer of these battles -----
 function chip(a,d,s,mv,kind,dodge,lead=.34){
  const dir=-sg(a),part=mv==="low"?"thigh":"head",r=reach(a,d,mv==="low"?"low":mv==="lead"?"lhook":"jab"),x=cur[d].x-dir*(r+(kind==="whiff"?.12:0));
  const w=mv==="low"?"lowW":mv==="lead"?"lhookW":"jabW",p=mv==="low"?"low":mv==="lead"?"lhook":"jab",limb=mv==="low"?"footR":"handL";
  key(a,s-lead,"guard");key(a,s-.13,w,{x:lerp(cur[a].x,x,.75)});key(a,s,p,{x});key(a,s+.07,p,{x:x+dir*.04});key(a,s+.24,"guard",{x:x-dir*.1});key(a,s+.55,"guard",{x:x-dir*.55*big});
  CUE(s-.12,"whoosh",.4);
  if(kind==="whiff"){defend(d,s,"whiff",dodge);return}
  if(kind==="block"){defend(d,s,"block");contact(a,d,limb,part==="thigh"?"thigh":"guard",s);FX("spark",s,{a,d,part:part==="thigh"?"thigh":"guard",tier:0,limb});CUE(s,"block");return}
  key(d,s-.12,"guard");key(d,s,"guard");key(d,s+.09,part==="thigh"?"legHit":"rollHead",{x:cur[d].x+sg(d)*.08});key(d,s+.3,"guard");
  contact(a,d,limb,part,s);FX("spark",s,{a,d,part,tier:0,limb});CUE(s,"hit",.45);
 }
 // ----- clean attacks. All meet the opponent exactly at story time s -----
 function strike(a,d,x,s,mv,tier){
  const dir=-sg(a),xd=cur[d].x,to=m=>xd-dir*reach(a,d,m),down=x.down,last=x.last&&!x.final;
  const hit=(limb,part,type,t2=tier,o={})=>{if(limb)contact(a,d,limb,part,s,o);FX("impact",s,{a,d,part,tier:t2,limb,mv,prop:x.prop});CUE(s,mv==="smash"?(x.prop==="chair"?"clang":"slosh"):"hit",.6+.2*t2);const e=react(d,s,{type,tier:t2,down});return e};
  key(d,s-.16,"guard",{});key(d,s,"guard",{p:{hz:-.04,np:-.12}});
  if(mv==="cross"||mv==="combo"){
   if(mv==="combo"){const X1=to("jab"),X2=to("body");
    key(a,s-.98,"guard");key(a,s-.66,"jabW",{x:lerp(cur[a].x,X1,.8)});key(a,s-.52,"jab",{x:X1});key(a,s-.41,"crossW",{x:X1+dir*.05});key(a,s-.27,"body",{x:X2});
    key(d,s-.62,"guard");key(d,s-.52,"guard");key(d,s-.44,"rollHead",{x:xd+sg(d)*.03});key(d,s-.27,"block",{p:{lk:.6}});key(d,s-.18,"bodyHit",{x:xd+sg(d)*.05,p:{hz:-.14,hp:.24,sp:.4}});key(d,s,"guard",{p:{hz:-.1,sp:.3,ly:-.35,ry:-.35}});
    contact(a,d,"handL","head",s-.52);contact(a,d,"handR","chest",s-.27);FX("spark",s-.52,{a,d,part:"head",tier:0,limb:"handL"});FX("spark",s-.27,{a,d,part:"chest",tier:0,limb:"handR"});CUE(s-.52,"hit",.35);CUE(s-.27,"hit",.45);
    const xh=cur[d].x-dir*reach(a,d,"lhook");key(a,s-.13,"lhookW",{x:xh-dir*.03});key(a,s,"lhook",{x:xh});key(a,s+.1,"lhook",{x:xh+dir*.05,p:{hw:-1.2,sw:-.65,lx:-.2}});key(a,s+.38,"guard",{x:xh-dir*.1});key(a,s+.8,"guard",{x:xh-dir*.5*big});hit("handL","head","head")}
   else{const X1=to("punch");key(a,s-.6,"guard");key(a,s-.22,"crossW",{x:lerp(cur[a].x,X1,.7)});key(a,s,"cross",{x:X1});key(a,s+.1,"crossF",{x:X1+dir*.05});key(a,s+.4,"guard",{x:X1-dir*.1});key(a,s+.8,"guard",{x:X1-dir*.5*big});hit("handR","head","head")}
  }else if(mv==="hook"){const X1=to("hook");key(a,s-.7,"guard");key(a,s-.27,"hookW",{x:lerp(cur[a].x,X1,.62)});key(a,s-.2,"hookW",{x:lerp(cur[a].x,X1,.4)});key(a,s,"hook",{x:X1});key(a,s+.12,"hookF",{x:X1+dir*.06});key(a,s+.5,"guard",{x:X1-dir*.1});key(a,s+.9,"guard",{x:X1-dir*.5*big});hit("handR","head","head")}
  else if(mv==="upper"){const X1=to("up");key(a,s-.76,"guard");key(a,s-.28,"upW",{x:lerp(cur[a].x,X1,.85)});key(a,s-.2,"upW",{x:X1-dir*.05});key(a,s,"up",{x:X1});key(a,s+.12,"upF",{x:X1+dir*.05});key(a,s+.3,"upF");key(a,s+.62,"guard",{x:X1-dir*.12});key(a,s+1,"guard",{x:X1-dir*.45*big});hit("handR","chin","chin")}
  else if(mv==="kick"){const X1=to("kick");key(a,s-.7,"guard");key(a,s-.34,"guardLow",{x:lerp(cur[a].x,X1,.8)});key(a,s-.14,"kickW",{x:X1-dir*.05});key(a,s,"kick",{x:X1});key(a,s+.09,"kick",{x:X1+dir*.03});key(a,s+.26,"kickF");key(a,s+.52,"guard",{x:X1+dir*.02});hit("footR","chest","body")}
  else if(mv==="spin"){const X1=to("kick");key(a,s-.92,"guard");key(a,s-.5,"spinW",{x:lerp(cur[a].x,X1,.8)});key(a,s-.2,"spinM",{x:X1-dir*.04});key(a,s,"spinK",{x:X1});key(a,s+.09,"spinK",{x:X1+dir*.02});key(a,s+.3,"spinF");
   key(a,s+.52,"guard",{p:{spin:6.2832}});tr[a].add(s+.525,PV(a,"guard"),[cur[a].x,cur[a].z,cur[a].f],{cut:true,soft:true});hit("footR","chest","body")}
  else if(mv==="fly"){const X1=to("fly");key(a,s-.95,"guard");key(a,s-.62,"ramR",{x:lerp(cur[a].x,X1,.25)});key(a,s-.42,"flyW",{x:lerp(cur[a].x,X1,.55)});key(a,s-.2,"flyU",{x:lerp(cur[a].x,X1,.8)});key(a,s,"fly",{x:X1});key(a,s+.08,"fly",{x:X1+dir*.05,p:{up:.22}});key(a,s+.24,"land",{x:X1+dir*.1});key(a,s+.62,"guard");FX("dust",s-.36,{i:a,n:6});FX("dust",s+.22,{i:a,n:8});CUE(s+.22,"step",1);hit("handR","head","head")}
  else if(mv==="ram"){const X1=to("ram");key(a,s-.92,"guard",{});key(a,s-.68,"ramW",{x:cur[a].x-dir*.18});key(a,s-.42,"ramR",{x:lerp(cur[a].x,X1,.3)});key(a,s-.12,"ramR",{x:lerp(cur[a].x,X1,.84)});key(a,s,"ram",{x:X1});key(a,s+.12,"ram",{x:X1+dir*.04});key(a,s+.42,"ramF",{x:X1+dir*.08});key(a,s+.8,"guard");FX("dust",s-.6,{i:a,n:8});hit(null,"chest","blast")}
  else if(mv==="smash"){const X1=to("smash");key(a,s-.98,"guard");key(a,s-.62,"smashW",{x:lerp(cur[a].x,X1,.45),p:{hy:-.2}});key(a,s-.2,"smashW",{x:lerp(cur[a].x,X1,.7)});key(a,s,"smash",{x:X1});key(a,s+.12,"smashF",{x:X1+dir*.04});key(a,s+.42,"smashF");key(a,s+.75,"guard",{x:X1-dir*.1});FX("prop",s,{i:a,prop:x.prop,s0:s-.72,s1:s+.4});hit(null,"crown","head")}
  else ability(a,d,x,s,tier);
  CUE(s-.16,"whoosh",.5+.15*tier);
 }
 // ----- signature abilities. Effects are drawn by cine-fx.js from the same times -----
 function ability(a,d,x,s,tier){
  const sp=info[a].sp,dir=-sg(a),xd=cur[d].x,r={a,d,s,sp,tier,rel:s-.34,s0:s-1.45,final:!!x.final,name:info[a].ability};
  key(a,s-1.5,"guard");
  const melee=(m,poses)=>{const X1=xd-dir*reach(a,d,m);for(const [t,p,f,o] of poses)key(a,s+t,p,{x:f===null?cur[a].x:lerp(r.x0,X1,f),...(o||{})})};
  r.x0=cur[a].x-dir*.1;
  if(sp==="dash"){key(a,s-1.1,"gather",{x:r.x0});key(a,s-.62,"gather2");melee("ram",[[-.4,"ramR",.25],[-.1,"ramR",.85],[0,"ram",1],[.12,"ram",1.02],[.45,"ramF",1.04],[1,"guard",1]]);r.rel=s-.5}
  else if(sp==="dive"){key(a,s-1.05,"gather",{x:r.x0});key(a,s-.78,"flyW");melee("dive",[[-.48,"diveU",.3],[-.28,"diveU",.55,{p:{up:1.35}}],[0,"dive",1],[.08,"dive",1,{p:{up:.4}}],[.3,"land",.85],[.8,"guard",.85]]);r.rel=s-.7;contact(a,d,"footL","chest",s,{in:.07,hold:.03,out:.12});contact(a,d,"footR","chest",s,{in:.07,hold:.03,out:.12});FX("dust",s-.7,{i:a,n:10});FX("dust",s+.28,{i:a,n:8})}
  else if(sp==="slash"){key(a,s-1.05,"gather",{x:r.x0});key(a,s-.62,"gather2");melee("body",[[-.38,"flyW",.35],[-.17,"slashU",.75],[0,"slash",1],[.12,"slashF",1.03],[.5,"slashF",1.03],[.85,"guard",.95]]);r.rel=s-.42;contact(a,d,"handR","chest",s)}
  else if(sp==="quake"){key(a,s-1.05,"gather",{x:r.x0});key(a,s-.78,"flyW");key(a,s-.45,"slamU");key(a,s-.24,"slam");key(a,s+.35,"slam");key(a,s+.85,"guard");r.rel=s-.24;FX("dust",s-.23,{i:a,n:26});CUE(s-.24,"slam",1)}
  else if(sp==="sonic"){key(a,s-1.05,"roarW",{x:r.x0});key(a,s-.62,"roarW",{p:{hy:-.28}});key(a,s-.4,"roar");key(a,s+.35,"roar");key(a,s+.8,"guard");r.rel=s-.4}
  else if(sp==="proj"||sp==="smoke"||sp==="lasso"){key(a,s-1.05,"gather",{x:r.x0});key(a,s-.55,"throwW");key(a,s-.46,"throwW");key(a,s-.33,"throwR");key(a,s-.2,"throwR",{p:{rx:.2,ry:-.15}});key(a,s+.2,"throwR",{p:{rx:.2,ry:-.2}});key(a,s+.65,"guard")}
  else{key(a,s-1.05,"gather",{x:r.x0});key(a,s-.55,"gather2");key(a,s-.33,"release");key(a,s+.12,"releaseH");key(a,s+.7,"guard");r.rel=s-.33}
  key(d,s-.9,"guard");key(d,s-.35,"guardLow",{p:{hz:-.08}});key(d,s-.08,"block");key(d,s+.012,"block");
  FX("ability",r.s0,r);FX("impact",s,{a,d,part:"chest",tier:x.final?4:Math.max(2,tier),limb:null,mv:"ability",sp});
  CUE(r.s0+.1,"charge",1);CUE(r.rel,"release",1);CUE(s,"hit",x.final?1.4:1.1);
  react(d,s,{type:sp==="quake"||sp==="lasso"?"body":"blast",tier:x.final?4:Math.max(2,tier),down:true},a);
 }
 function settle(s,o={}){for(const i of[0,1]){key(i,s,"guard",{x:home(i),z:0,...o})}}

 // ----- walk through the timeline -----
 for(const e of TL.ev){
  const s=e.s0,E=s+e.sd;
  if(e.k==="open"){for(const i of[0,1])key(i,s,"relaxed",{x:sg(i)*40,z:0,cut:true});ax.add(s,zero,[0,0,0])}
  else if(e.k==="introA"||e.k==="introB"){
   const i=e.i,o=1-i,start=sg(i)*(info.R0||15.6),stop=sg(i)*2.6,ent=info[i].ent;
   if(i===0)key(o,s,"relaxed",{x:sg(o)*40,cut:true});else key(o,s,"relaxed",{x:sg(o)*2.6,cut:true});
   const go=.25;
   if(ent==="fly"){key(i,s,"diveU",{x:sg(i)*13,cut:true,p:{up:4.6}});for(let k=1;k<=6;k++)key(i,s+k*.36,"diveU",{x:lerp(sg(i)*13,stop,sm(k/7)),p:{up:lerp(4.6,.25,sm(k/6.5)),ly:k%2?-.35:.45,ry:k%2?-.35:.45,sp:.15}});key(i,s+2.6,"land",{x:stop});FX("dust",s+2.55,{i,n:14});CUE(s+2.55,"step",1)}
   else if(ent==="drop"){key(i,s,"diveU",{x:stop,cut:true,p:{up:6}});key(i,s+1.2,"diveU",{p:{up:6}});key(i,s+1.95,"diveU",{p:{up:.5}});key(i,s+2.05,"slam");key(i,s+2.7,"kneel");FX("dust",s+2.03,{i,n:26});CUE(s+2.03,"slam",1)}
   else if(ent==="rise"){key(i,s,"slump",{x:stop,cut:true,p:{hy:-.5,sp:.7}});key(i,s+1.2,"slump",{p:{hy:-.5,sp:.7}});key(i,s+2.3,"proud",{p:{hy:-.05}});FX("powerup",s+.6,{i,d:1.9});CUE(s+.8,"mech",1)}
   else if(ent==="charge"){key(i,s,"run",{x:start,cut:true});key(i,s+go,"run",{x:start});key(i,s+2.25,"run",{x:stop+sg(i)*1.0});key(i,s+2.7,"land",{x:stop,p:{sk:1}});FX("dust",s+2.45,{i,n:18});CUE(s+2.45,"skid",1)}
   else{const st=sg(i)*(stop?7.2:start);key(i,s,"walk",{x:st,cut:true});key(i,s+.1,"walk",{x:st+(-sg(i))*.1});key(i,s+2.55,"walk",{x:stop+sg(i)*.25});key(i,s+2.9,"relaxed",{x:stop})}
   // turn to the camera for the hero moment, then show off
   const face=i?.95:-.95;
   key(i,s+3.15,"proud",{f:face});key(i,s+3.6,"proud",{p:{lx:.55,ly:.1,lz:.35,rx:-.12,ry:-.25,rz:.42,sp:.05}});key(i,s+3.95,"roar",{p:{hw:0,sp:-.08,np:-.02,lk:0,az:.1,bz:-.1}});key(i,s+4.7,"roar",{p:{hw:0,sp:-.1,np:-.05,lk:0,az:.1,bz:-.1}});key(i,s+5.3,"proud");key(i,E-.02,"proud");
   CUE(s+3.95,"roar",1);FX("entrance",s,{i,d:e.sd,ent});FX("ringburst",s+3.95,{i});
   ax.add(s,zero,[0,0,0]);
  }else if(e.k==="face"){
   for(const i of[0,1]){key(i,s,"walk",{x:sg(i)*2.7,f:0,cut:true});key(i,s+1.5,"walk",{x:sg(i)*(.82*big+.12)});key(i,s+2,"stare");key(i,s+2.9,"stare",{p:{hz:.1,sp:.26,sw:i?.06:-.06}});key(i,E-.02,"stare",{p:{hz:.12,sp:.28}})}CUE(s+2.0,"heart",1);CUE(s+3,"heart",1);ax.add(s,zero,[0,0,.1])}
  else if(e.k==="tape"){for(const i of[0,1]){key(i,s,"proud",{x:sg(i)*2.35,f:i?.75:-.75,cut:true});key(i,s+2.2,"proud",{p:{sp:-.05,hx:.04}});key(i,s+4.4,"proud",{p:{sp:-.14,hx:-.03}});key(i,E-.02,"proud")}ax.add(s,zero,[0,0,0])}
  else if(e.k==="round"||e.k==="deciderIn"){mid=0;
   for(const i of[0,1]){key(i,s,e.r===0?"guard":"guardLow",{x:sg(i)*(GAP+.9),z:0,f:0,cut:true});key(i,s+1.1,"guardLow",{x:sg(i)*(GAP+.75)});key(i,s+1.9,"guard",{x:sg(i)*(GAP+.35)});key(i,E,"guard",{x:home(i)})}
   ax.add(s,zero,[0,0,ax.k.length?ax.k[ax.k.length-1].r[2]:0],{cut:false});CUE(s+1.75,"bell",1)}
  else if(e.k==="x"){
   const at=s+e.at,lead=e.cum&&!e.final?(e.cum[0]-e.cum[1])/e.rd.need:0;
   // the axis of the fight keeps turning slowly, so both fighters circle each other
   const a0=ax.k[ax.k.length-1].r[2];ax.add(s,zero,[0,0,a0]);ax.add(E,zero,[0,0,cl(a0+(R()-.5)*.55,-.42,.42)]);
   if(e.type==="clash"){
    const D=(reach(0,1,"punch")+reach(1,0,"punch"))/2+.18;
    for(const i of[0,1]){const dir=-sg(i);key(i,s,"guard");key(i,at-.75,"guard",{x:mid+sg(i)*(GAP+.1)});key(i,at-.25,"crossW",{x:mid+sg(i)*(D*.5+.25)});key(i,at,"cross",{x:mid+sg(i)*D*.5});contact(i,1-i,"handR","mid",at);
     if(e.double){key(i,at+.08,"cross");react(i,at+.02,{type:"body",tier:2,down:true})}
     else{key(i,at+.07,"cross");key(i,at+.3,"headHit2",{x:mid+sg(i)*(GAP*.9),p:{sk:1}});key(i,at+.75,"guardLow",{x:mid+sg(i)*GAP});key(i,E,"guard",{x:home(i)})}}
    FX("impact",at,{a:0,d:1,part:"mid",tier:e.double?3:2,limb:"handR",mv:"clash"});CUE(at-.15,"whoosh",1);CUE(at,"hit",1);continue}
   const A=e.a,L=1-A,c=e.chip;
   const doChip=()=>{if(c.whiff){key(A,s+c.sW-.5,"guard");chip(L,A,s+c.sW,"jab","whiff",c.dodge)}chip(L,A,s+c.s,c.mv,c.kind,c.dodge,c.whiff?.24:.34)};
   for(const i of[0,1])key(i,s,"guard",{});
   for(const i of[0,1])key(i,s+.16,"guard",{x:lerp(cur[i].x,home(i),.7),z:(R()-.5)*.25});
   if(e.final){ // the decider: dodge, take the best shot, answer with a combination, then the signature finisher
    doChip();const s1=s+c.s+.62,dir=-sg(A),r=reach(A,L,"body");
    key(L,s1-.12,"guard");key(L,s1,"guard");key(A,s1-.2,"crossW",{x:cur[L].x-dir*(r+.15)});key(A,s1,"body",{x:cur[L].x-dir*r});key(A,s1+.1,"body");contact(A,L,"handR","chest",s1);FX("spark",s1,{a:A,d:L,part:"chest",tier:1,limb:"handR"});CUE(s1,"hit",.7);
    react(L,s1,{type:"body",tier:3,push:1.2});key(A,s1+.45,"guard",{x:cur[A].x-dir*.75});
    ability(A,L,e,at,4);key(A,at+1.15,"guardLow");key(A,E,"proud",{p:{lk:.6,hw:-.3,sp:-.02}});key(L,E,"down");continue}
   if(c.s<e.at){doChip();strike(A,L,e,at,e.mv,e.tier)}else{strike(A,L,e,at,e.mv,e.tier);chip(L,A,s+c.s,c.mv,c.kind,c.dodge,.3)}
   if(e.last){key(L,E,"down");key(A,E,"guardLow")}
   else{
    mid=cl(lead*.9*(1),-1.1,1.1);   // the side that is behind gives ground
    if(e.down){const g=getUp(L,Math.max(at+.95,E-1.35),home(L));key(L,E,"guard",{x:home(L)});key(A,E-.8,"guard",{x:lerp(cur[A].x,home(A),.4)});key(A,E,"guard",{x:home(A)})}
    else for(const i of[0,1])key(i,E,"guard",{x:lerp(cur[i].x,home(i),.85)});
   }
  }else if(e.k==="rend"){
   if(e.w<0){for(const i of[0,1]){key(i,s,"down");key(i,E-.02,"down")}continue}
   const w=e.w,l=1-w,cx=cur[w].x;key(l,s,"down");key(l,E-.02,"down");key(w,s+.05,"guardLow",{x:cx});key(w,s+.6,"proud",{x:cx+sg(w)*.3,f:w?.7:-.7});key(w,s+1.05,"proud",{p:{rx:-.2,ry:.9,rz:.15,ro:.5,sp:-.15,np:-.2}});key(w,s+2,"proud",{p:{rx:-.2,ry:.92,rz:.15,ro:.5,sp:-.16,np:-.2}});key(w,E-.02,"proud")}
  else if(e.k==="winner"||e.k==="cele"||e.k==="stats"){
   const first=e.k==="winner",ws=e.draw?[0,1]:[e.w];
   if(!e.draw){key(1-e.w,s,e.k==="winner"?"down":"slump",{x:first?sg(1-e.w)*3.4:sg(1-e.w)*40,z:first?-1.2:0,cut:true});if(first)key(1-e.w,E-.02,"down")}
   for(const w of ws){const X=e.draw?sg(w)*1.25:0,F=e.draw?(w?1.1:-1.1):(w?Math.PI/2:-Math.PI/2);cur[w].z=0;
    key(w,s,first?"walk":"proud",{x:first&&!e.draw?sg(w)*1.6:X,f:first&&!e.draw?0:F,z:first?0:.4,cut:true});
    if(first){key(w,s+.9,"walk",{x:X,f:F*.8});key(w,s+1.25,"proud",{f:F});key(w,s+1.9,"proud",{p:{hy:-.14,sp:.2,lx:.3,ly:-.5,lz:.35,rx:-.3,ry:-.5,rz:.35}});key(w,s+2.2,"proud",{p:{...arms,sp:-.16,np:-.3}});key(w,E-.02,"proud",{p:{...arms,sp:-.18,np:-.32}});CUE(s+2.1,"roar",1)}
    else{const id=info[w].id,rt=e.draw?[[.6,{rx:-.2,ry:.9,rz:.15}],[.8,{rx:-.2,ry:.9,rz:.15}],[.6,{}]]:CELE[id]||CELE[CELE_KIND[info[w].win]]||CELE.packers;let q=s+.25,k=0;
     while(q<E-.05){const [d,p]=rt[k%rt.length];q+=d;if(q>=E-.05)break;key(w,q,on(W0,p));if(p.hy!==undefined&&p.hy<-.38&&id==="bills")FX("dust",q,{i:w,n:10});k++}key(w,E-.02,"proud")}
   }
   ax.add(s,zero,[0,0,0],{cut:true})}
 }
 for(const q of[...tr,ax]){q.k.sort((a,b)=>a.s-b.s);q.done()}
 fx.sort((a,b)=>a.s-b.s);cues.sort((a,b)=>a.s-b.s);

 // ---------- footsteps: walk through the whole show once and record where every foot lands ----------
 const plants=[plan(0),plan(1)];
 function world(i,s,o){ // floor position and heading of a fighter
  const r=tr[i].root(s,_r),A=ax.root(s,_a),c=Math.cos(A[2]),n=Math.sin(A[2]);o.x=c*r[0]+n*r[1]+A[0];o.z=-n*r[0]+c*r[1]+A[1];o.yaw=(i?-1:1)*Math.PI/2+A[2]+r[2];return o}
 function plan(i){
  const rig=rigs[i],leg=rig.leg,out={L:[],R:[]},p=new Float32Array(NF),o={},DT=1/60,st={};
  const want=(s,S)=>{tr[i].pose(s,p);world(i,s,o);const l=S==="L",x=p[I[l?"ax":"bx"]]*leg*(.75+.25*rig.hipW/(.17*leg)),z=p[I[l?"az":"bz"]]*leg,c=Math.cos(o.yaw),n=Math.sin(o.yaw);
   return{x:c*x+n*z+o.x,z:-n*x+c*z+o.z,yaw:o.yaw+p[I[l?"aw":"bw"]],free:p[I[l?"wa":"wb"]],sk:p[I.sk]}};
  const segs=[];let s=0;const K=tr[i].k;let lastCut=-1;
  for(;s<TL.S;s+=DT){
   const cutK=K[tr[i].idx(s)],isCut=cutK.cut&&!cutK.soft&&cutK.s>lastCut;if(isCut)lastCut=cutK.s;
   const w={L:want(s,"L"),R:want(s,"R")},f=want(s+DT,"L"),v=Math.hypot(f.x-w.L.x,f.z-w.L.z)/DT;
   for(const S of["L","R"]){const a=st[S]||(st[S]={});
    if(isCut||a.x===undefined){a.x=w[S].x;a.z=w[S].z;a.yaw=w[S].yaw;a.sw=0;a.fol=false;out[S].push({s0:s,s1:s,from:null,to:{x:a.x,z:a.z,yaw:a.yaw},cut:true});continue}
    const fol=w[S].free>.35||w[S].sk>.5;
    if(fol&&!a.fol){a.fol=true;a.f0=s;a.fx={x:a.x,z:a.z,yaw:a.yaw};a.sw=0;out[S].push({s0:s,s1:1e9,follow:true,from:{...a.fx}})}
    if(a.fol){if(!fol){const q=out[S][out[S].length-1];q.s1=s;a.fol=false;a.x=w[S].x;a.z=w[S].z;a.yaw=w[S].yaw;q.to={x:a.x,z:a.z,yaw:a.yaw}}continue}
    if(a.sw>s)continue;}
   if(isCut)continue;
   const er=S=>{const a=st[S];if(a.fol||a.sw>s)return-1;return Math.hypot(a.x-w[S].x,a.z-w[S].z)/leg+Math.abs(wrapA(a.yaw-w[S].yaw))*.22};
   const eL=er("L"),eR=er("R"),S=eL>eR?"L":"R",e=Math.max(eL,eR),O=S==="L"?"R":"L",fast=v>2.2*leg;
   const busy=st[O].sw>s&&!(fast&&st[O].sw-s<.09);
   if(e>(v>.6?.17:.085)&&!busy&&!st[O].fol){const d=cl(.3-.035*v/leg,.15,.3)*(e<.15?.8:1),a=st[S],[,hi]=tr[i].seg(s),q=want(Math.min(hi,s+d+(v>.6?d*.62:0)),S);
    if(q.free>.35)continue;
    out[S].push({s0:s,s1:s+d,from:{x:a.x,z:a.z,yaw:a.yaw},to:{x:q.x,z:q.z,yaw:q.yaw},h:cl(.035+e*.16+(fast?.08:0),.03,.22)*leg,v});a.x=q.x;a.z=q.z;a.yaw=q.yaw;a.sw=s+d;
    if(v>1&&e>.3)segs.push(s+d)}
  }
  out.steps=segs;out.want=want;return out;
 }
 function foot(i,S,s,o){const A=plants[i][S];let a=0,b=A.length-1;while(a<b){const m=(a+b+1)>>1;if(A[m].s0<=s)a=m;else b=m-1}const q=A[a];o.y=0;o.pitch=0;
  if(q.follow&&s<q.s1){const w=plants[i].want(s,S),u=sm((s-q.s0)/.1);o.x=lerp(q.from.x,w.x,u);o.z=lerp(q.from.z,w.z,u);o.yaw=q.from.yaw+wrapA(w.yaw-q.from.yaw)*u;return o}
  if(!q.from||s>=q.s1){o.x=q.to.x;o.z=q.to.z;o.yaw=q.to.yaw;return o}
  const u=cl((s-q.s0)/(q.s1-q.s0),0,1),e=sm(u)*.75+u*.25;o.x=lerp(q.from.x,q.to.x,e);o.z=lerp(q.from.z,q.to.z,e);o.yaw=q.from.yaw+wrapA(q.to.yaw-q.from.yaw)*sm(u);o.y=Math.sin(Math.PI*Math.pow(u,.85))*q.h;
  o.pitch=u<.45?Math.sin(u/.45*Math.PI)*Math.min(.6,q.h*3.2):-Math.sin((u-.45)/.55*Math.PI)*Math.min(.3,q.h*1.4);return o}
 for(const i of[0,1])for(const s of plants[i].steps)cues.push({s,k:"step",v:.5,i});cues.sort((a,b)=>a.s-b.s);
 return{tr,ax,con,fx,cues,plants,world,foot,GAP,big,CELE};
}
const _r=new Float32Array(NR),_a=new Float32Array(NR);
const wrapA=a=>{a=(a+Math.PI)%(2*Math.PI);if(a<0)a+=2*Math.PI;return a-Math.PI};
GB.cineChoreo={choreograph,Track,poses:P,VP,CELE,wrapA};
}
}
