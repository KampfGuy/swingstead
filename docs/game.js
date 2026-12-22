'use strict';
const $=id=>document.getElementById(id), store={get(k,d){try{return JSON.parse(localStorage.getItem('sw_'+k))??d;}catch{return d;}},set(k,v){try{localStorage.setItem('sw_'+k,JSON.stringify(v));}catch{}}};
let uid=store.get('uid',null);if(!uid){uid=[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');store.set('uid',uid);}

// ---------- state ----------
const G={joined:false,id:0,t0:0,room:'',pvp:true,mode:'',ids:[],nations:[],villages:[],players:new Map(),ents:new Map(),hp:100,hurtAt:-9,did:{},toast:'',toastT:0,shots:[],parts:[]};
const P={R:[96,40,96],yaw:0,pitch:0,vel:[0,0,0],head:[96,40,96],headQ:[0,0,0,1],tele:[96,40,96],ground:false,hist:[],ent:null,entYaw:0,sit:null,
  hands:[0,1].map(()=>({p:[96,40,96],raw:[0,0,0],q:[0,0,0,1],touch:false,prev:[0,0,0]}))}; // 0 left, 1 right
const T={tool:'build',block:7,kind:'ship',gun:store.get('gun',{barrel:'Stub',core:'Steady',ammo:'Bolt',color:'#ff7d66'}),cool:0};
const I={move:[0,0],look:[0,0],fire:false,alt:false,use:false,jump:false,fireD:false,altD:false,useD:false,o:[0,0,0],d:[0,0,-1]};
const now=()=>performance.now()/1000, worldT=()=>now()+G.t0, me=()=>G.players.get(G.id)||{nat:0}, nation=id=>G.nations.find(n=>n.id===id), myNation=()=>nation(me().nat);
const ownerAt=(x,z)=>G.nations.find(n=>n.claims.some(c=>Math.abs(c[0]-x)<=CLAIM&&Math.abs(c[1]-z)<=CLAIM));
const canEdit=(x,z)=>{const o=ownerAt(x,z);return !o||o.id===me().nat||o.war.includes(me().nat);};
function toast(s){G.toast=s;G.toastT=now()+4;$('toast').textContent=s;hudKey='';}

// ---------- network ----------
let ws=null;
const send=o=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));};
function connect(){ws=P2P?new Link():new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');ws.binaryType='arraybuffer';
  ws.onopen=()=>{C.dirty=true;C.polled=0;if(G.joined&&!G.hub&&G.room)hello({pub:G.pub,room:G.room,create:true});};
  ws.onclose=()=>{C.dirty=true;if(G.joined&&!G.hub)toast('Lost the server. Reconnecting...');setTimeout(connect,2000);};ws.onmessage=e=>{if(typeof e.data!=='string'){voiceIn(e.data);return;}const m=JSON.parse(e.data);if(NET[m.t])NET[m.t](m);};}
const addPlayer=p=>{const o=G.players.get(p.id)||{pose:null,s:null};Object.assign(o,p);G.players.set(p.id,o);};
function addEnt(e){e.p=e.p.slice();e.tp=e.p.slice();e.spd=0;e.cells=new Map();e.solid=new Set();const xs=[0,0],ys=[0,0],zs=[0,0];e.cannons=[];let eng=0;
  for(let i=0;i<e.b.length;i+=4){const [x,y,z,b]=e.b.slice(i,i+4);e.cells.set(x+','+y+','+z,b);e.solid.add(ck(x,y,z));xs[0]=Math.min(xs[0],x);xs[1]=Math.max(xs[1],x+1);ys[0]=Math.min(ys[0],y);ys[1]=Math.max(ys[1],y+1);zs[0]=Math.min(zs[0],z);zs[1]=Math.max(zs[1],z+1);if(b===14)e.cannons.push([x,y,z]);if(b===13)eng++;}
  const n=e.cells.size,pw=Math.min(1,eng*14/n);e.lo=ys[0];e.max_=e.kind==='ship'?13+19*pw:e.kind==='plane'?28+30*pw:0;e.turn=1.25/(1+n/260);
  e.mesh=meshVox((x,y,z)=>e.cells.get(x+','+y+','+z)||0,[xs[0],ys[0],zs[0]],[xs[1],ys[1],zs[1]],colorOf);
  e.rad=Math.hypot(Math.max(-xs[0],xs[1]),Math.max(-ys[0],ys[1]),Math.max(-zs[0],zs[1]));e.mesh.box=null;
  e.seat=[...e.cells.keys()].map(k=>k.split(',').map(Number)).filter(([x,y,z])=>!e.cells.has(`${x},${y+1},${z}`)&&!e.cells.has(`${x},${y+2},${z}`)&&(x||y||z)).sort((a,b)=>len(a)-len(b)).filter((c,i)=>i%2===0);
  e.seat.unshift([0,0,0]);G.ents.set(e.id,e);}
const NET={
  ping(){send({t:'pong'});},say(m){if(G.hub){C.msg=m.msg;C.dirty=true;}else toast(m.msg);if(m.w)news(m.msg);},news(m){news(m.msg);},cos(m){G.cos=m.cos;},year(m){G.year=m.year;},job(m){G.job=m.v?m:null;},era(m){eraIn(m);},
  welcome(m){const fresh=G.hub||G.room!==m.room;G.hub=false;G.pub=m.pub;G.id=m.id;G.t0=m.now-now();G.room=m.room;G.pvp=m.pvp;G.mode=m.mode;G.ids=m.ids;G.nations=m.nations;G.cos=m.cos||[];G.year=m.year||1;G.hist=m.hist||[];G.news=[];G.job=null;G.players.clear();for(const e of G.ents.values())freeMesh(e.mesh);G.ents.clear();G.units.clear();G.cap=null;
    const v=generate(m.seed);for(let i=0;i<m.edits.length;i+=2)vox[m.edits[i]]=m.edits[i+1];findLamps();for(const id of [...VO.peers.keys()])dropPeer(id);m.players.forEach(addPlayer);m.ents.forEach(addEnt);if(m.villages)G.villages=m.villages;else{G.villages=v;send({t:'genv',v});}
    G.joined=true;P.ent=null;P.deck=null;const code=m.room.toUpperCase();if(!m.pub)remember(code);C.msg='';if(fresh){G.shots=[];M.open=false;M.page='Build';respawn();remesh(500,P.tele);setVRButton();toast(m.pub?'Welcome to Public '+m.room.slice(7):'Private world. The code is '+code);}},
  join(m){addPlayer(m.p);toast(m.p.name+' arrived');},left(m){G.players.delete(m.id);dropPeer(m.id);},
  pose(m){const p=G.players.get(m.id);if(p&&m.p.every(Number.isFinite)){p.pose=m.p;if(!p.s)p.s=m.p.slice();}},
  edit(m){for(let i=0;i<m.c.length;i+=2){const k=m.c[i];setB(k%N,Math.floor(k/N/N),Math.floor(k/N)%N,m.c[i+1]);}},
  shot(m){const p=G.players.get(m.id);if(!p||!Array.isArray(m.s))return;for(const s of m.s.slice(0,12))G.shots.push({...s,p:s.p.slice(),v:s.v.slice(),life:s.l||8,mine:false});if(p.s&&dist(p.s,P.head)<70)snd(300,90,.18,.05,'square');},
  hurt(m){if(now()-P.born<3)return;G.hp-=m.d;G.hurtAt=now();pulse(.8,120,0);pulse(.8,120,1);snd(200,60,.2,.15,'sawtooth');if(G.hp<=0){G.dead={t:now(),by:m.by};snd(160,30,1.4,.3,'sawtooth');send({t:'ko',by:m.by});send({t:'unboard'});respawn();}},
  pvp(m){G.pvp=m.on;toast('Combat damage is '+(m.on?'on':'off'));},
  ent(m){addEnt(m.e);if(m.e.on===me().name)snd(200,600,.4);},
  seats(m){const e=G.ents.get(m.id);if(!e)return;e.seats=m.seats;const i=e.seats.indexOf(G.id);if(i>=0&&P.ent!==e){P.ent=e;P.sit=null;P.entYaw=e.p[3];e.spd=0;toast(i===0&&ONE()?(e.kind==='plane'?'Stick: speed and turning. Hold the grip and push the stick up or down to climb or dive. B or Y leaves.':'The stick drives, the trigger fires, B or Y leaves.'):i===0?(xr?(e.kind==='plane'?'Left stick: speed and turning. Right stick up or down, or left trigger and left grip: climb and dive. B or Y leaves.':'You are piloting. Left stick drives, trigger fires, B or Y leaves.'):(e.kind==='plane'?'W and S: speed. A and D: turn. Space climbs, Shift dives. Click fires, E leaves.':'You are piloting. WASD drives, click fires, E leaves.')):'You are a passenger');}else if(i<0&&P.ent===e)leaveEnt();},
  ev(m){const e=G.ents.get(m.id);if(e&&m.p.every(Number.isFinite))e.tp=m.p;},ehp(m){const e=G.ents.get(m.id);if(e)e.hp=m.hp;},
  egone(m){const e=G.ents.get(m.id);if(!e)return;if(m.boom)boom(e.p,4);if(P.ent===e)leaveEnt();freeMesh(e.mesh);G.ents.delete(m.id);},
  villages(m){G.villages=m.v;},nations(m){G.nations=m.nations;m.players.forEach(addPlayer);},
  spark(m){G.mode=m.mode;G.ids=m.ids;if(m.msg){toast(m.msg);snd(500,1100,.3);}}};
setInterval(()=>{if(!G.joined||G.hub)return;const r=x=>Math.round(x*100)/100;send({t:'pose',p:[...P.head,...P.headQ,...P.hands[0].p,...P.hands[1].p,T.tool==='gun'&&!HM()?3:['build','gun','launch'].indexOf(T.tool),P.ent?P.ent.id:0].map(r)});
  const e=P.ent;if(e&&e.seats[0]===G.id)send({t:'ev',id:e.id,p:e.p.map(x=>Math.round(x*1000)/1000)});},66);

// One-handed play: ONE() is true when only one controller is used, HM() is the hand that holds the tool.
const ONE=()=>!!xr&&SET.hand!=='both',HM=()=>SET.hand==='left'?0:1,useKey=()=>!xr?'press E':ONE()?'click the stick':'pull the left trigger';
// ---------- player ----------
function teleport(p){P.tele=p.slice();P.vel=[0,0,0];P.hist=[];}
function respawn(){G.hp=100;P.born=now();T.rl=0;P.ent=null;const hb=G.hub?null:homeSpot();if(hb&&hb.kind<3){teleport(safeSpot(hb.p));return;}const hv=G.hub?null:G.villages.find(v=>v.own&&v.own===me().nat),a=Math.random()*6.28,x=G.hub?96.5:hv?hv.x+.5+Math.cos(a)*7.5:MID+Math.random()*6-3,z=G.hub?94:hv?hv.z+.5+Math.sin(a)*7.5:MID+Math.random()*6-3;teleport([x,Math.max(groundY(x,z),SEA)+1.4,z]);}
function leaveEnt(){const e=P.ent;P.ent=null;P.sit=null;if(e){teleport(add(seatPos(e,P.si||0),[0,.25,0]));P.deck=e;P.dk=e.p.slice();}}
// Standing on or holding a machine carries you along with it.
function carry(){DECKS=[...G.ents.values()].filter(e=>e!==P.ent&&dist(e.p,P.head)<e.rad+4);const k=P.deck;if(!k||P.ent||G.ents.get(k.id)!==k){P.deck=null;return;}const dy=angDiff(k.p[3],P.dk[3]),mv=v=>add(k.p,rotY(sub(v,P.dk),dy));
  P.head=mv(P.head);P.R=mv(P.R);P.yaw+=dy;P.vel=rotY(P.vel,dy);P.hands.forEach(h=>{h.p=mv(h.p);h.prev=rotY(h.prev,dy);});if(xr)P.headQ=qmul(qYaw(P.yaw),headLocalQ);}
function findDeck(){if(P.ent||!DECKS.length){P.deck=null;return;}const h=P.head,y=h[1]-DN();let f=entBox(h[0]-.22,y-.14,h[2]-.22,h[0]+.22,y-.02,h[2]+.22);if(!f)for(const q of P.hands)if(xr&&q.touch&&!f)f=entBox(...q.p.map(v=>v-.13),...q.p.map(v=>v+.13));
  if(f)P.deck=f;else if(P.deck&&(P.ground||h[1]<SEA||P.hands.some(q=>q.touch)||dist(P.deck.p,h)>P.deck.rad+3))P.deck=null;if(P.deck)P.dk=P.deck.p.slice();}
const seatPos=(e,i)=>{const s=e.seat[Math.min(i,e.seat.length-1)]||[0,0,0];return add(e.p,rotY([s[0],s[1]+1.5,s[2]],e.p[3]));};
const DN=()=>xr?.55:1.15;

// A wall is a face at least two blocks tall. The side of a single block step is part of the ground.
function isWall(p,n){let c=0;for(let j=-1.7;j<1.75;j+=.1)if(handSolid(add(p,[-n[0]*.15,j,-n[2]*.15]),.01)&&!handSolid(add(p,[n[0]*.1,j,n[2]*.1]),.01))c++;return c>13;}
// Carries a running or swimming body up a step it is about to hit. Taller things still block.
// mv is the movement asked for by hands, stick or momentum. Leaning your head never counts, and
// neither does falling past a ledge, so nobody floats up blocks by standing near them.
function stepUp(b,mv,dn,dt,wet){const v=[mv[0]/dt,0,mv[2]/dt],f=[0,0,0];if(Math.hypot(v[0],v[2])<(wet?.25:1.5)||!wet&&P.sup>.35)return false;for(const i of [0,2])if(Math.abs(v[i])>.3)f[i]=b.hit[i]?Math.sign(v[i])*.12:clamp(v[i]*.1,-.7,.7);if(!bodySolid(add(b.p,f),dn))return false;
  for(let u=.05;u<=(wet?3.3:1.1);u+=.05)if(!bodySolid(add(b.p,[f[0],u,f[2]]),dn)){if(!wet&&!bodySolid(add(b.p,[0,u-1.15,0]),dn))return false;const q=add(b.p,[0,Math.min(u,6.5*dt),0]);if(bodySolid(q,dn))return false;b.p=q;b.hit[0]=b.hit[2]=false;return true;}return false;}

const GRAV=()=>typeof ORB!=='undefined'&&P.head[1]>ORB+150?.17:rule('moon')?.3:1;
// Swimming: sweeping a hand back through the water pulls you along. Bringing it forward again hardly slows you.
function stroke(rv,face,dt){const l=Math.hypot(face[0],face[2])||1,f=[face[0]/l,0,face[2]/l],back=-dot(rv,f);if(len(rv)<.5)return;P.vel=sub(P.vel,mul(rv,dt*(back>0?9:2.5)));P.vel[1]=clamp(P.vel[1],-3,4);const s=Math.hypot(P.vel[0],P.vel[2]);if(s>7.5){P.vel[0]*=7.5/s;P.vel[2]*=7.5/s;}}
function floats(dt,face){P.vel[0]*=Math.exp(-.9*dt);P.vel[2]*=Math.exp(-.9*dt);P.vel[1]=P.vel[1]*Math.exp(-3*dt)+clamp((SEA+.3-P.head[1])*14,-9,9)*dt;const m=I.swim||[0,0];if(Math.hypot(m[0],m[1])>.2){const y=Math.atan2(-face[0],-face[2]),w=rotY([m[0]*6.5,0,m[1]*6.5],y),k=1-Math.exp(-6*dt);P.vel[0]=mix(P.vel[0],w[0],k);P.vel[2]=mix(P.vel[2],w[2],k);}if(!G.did.swim&&!G.hub){G.did.swim=true;toast(ONE()?'Swimming: sweep your hand back, or push the stick. Swim at a shore to climb out.':'Swimming: sweep your hands back, or push the left stick. Swim at a shore to climb out.');}}

// Arm movement: a hand pressed on a surface pushes the body the opposite way.
// Walls: the hand sticks until it is pulled about 3 cm away, so you can hang and climb.
// Ground: the hand only pushes. It never holds you, and brushing the ground keeps your speed.
function stepArms(dt,hl,raw){
  const inWater=P.head[1]<SEA+.6,one=ONE(),cling=one&&P.cling>0,g=inWater||cling?0:9.8*GRAV();P.wetT=inWater?0:(P.wetT??9)+dt;if(cling){P.cling-=dt;P.vel=mul(P.vel,Math.exp(-9*dt));}P.vel[1]-=g*dt;
  if(inWater)floats(dt,qrot(P.headQ,[0,0,-1]));else if(P.wetT<.9&&I.swim&&Math.hypot(...I.swim)>.2){const f=qrot(P.headQ,[0,0,-1]),w=rotY([I.swim[0]*4,0,I.swim[1]*4],Math.atan2(-f[0],-f[2]));P.vel[0]=w[0];P.vel[2]=w[2];}
  const mv=mul(P.vel,dt),loc=raw.map(h=>rotY(h,P.yaw)),sp=Math.hypot(P.vel[0],P.vel[2]),fl=P.flow||[0,0,0],fs=Math.hypot(fl[0],fl[2]),dir=sp>1.2?[P.vel[0]/sp,0,P.vel[2]/sp]:fs>1?[fl[0]/fs,0,fl[2]/fs]:null,was=P.hands[0].touch||P.hands[1].touch;
  let up=0,n=0,push=[0,0,0],np=0,drag=[0,0,0],nd=0,wall=false,vy=0;const ps=[],face=qrot(P.headQ,[0,0,-1]);
  P.hands.forEach((h,i)=>{const rel=sub(raw[i],hl),l=len(rel),reach=l>1.4?add(hl,mul(rel,1.4/l)):raw[i];loc[i]=rotY(reach,P.yaw);
    let tgt=add(add(P.R,mv),loc[i]),s=sweepHand(h.p,tgt);h.wall=h.glide=false;h.still=Math.hypot(loc[i][0]-h.prev[0],loc[i][2]-h.prev[2])/dt<.8?(h.still||0)+dt:0;
    if(s.hit&&!s.n[1]){h.wall=isWall(s.p,s.n);
      if(!h.wall&&dot(P.vel,s.n)<.3){tgt=sub(tgt,mul(s.n,dot(sub(tgt,s.p),s.n)));s=sweepHand(s.p,tgt);if(s.hit&&!s.n[1]){h.wall=isWall(s.p,s.n);if(!h.wall)s.hit=false;}}}
    if(s.hit){h.n=s.n;h.lift=0;}
    else if(h.touch&&h.n&&!s.stuck&&h.n[1]>=0&&(h.n[1]||isWall(h.p,h.n))){const off=dot(sub(tgt,h.p),h.n);h.lift=Math.max(0,(h.lift||0)+off);
      if(h.lift<(h.n[1]?.012:.03)&&handSolid(add(h.p,mul(h.n,-.05-h.lift)))){const q=add(h.p,mul(h.n,Math.max(0,off)));s.p=handSolid(q)?h.p.slice():q;s.hit=true;h.wall=!h.n[1];}}
    h.stuck=s.stuck;h.hit=s.hit;h.np=s.p;
    if(s.hit){let c=sub(s.p,tgt);if(!h.n[1]){const out=dot(c,h.n);if(out>0)c=sub(c,mul(h.n,Math.min(out,.2)));}
      n++;up+=c[1];wall=wall||h.wall;vy=Math.max(vy,(h.prev[1]-loc[i][1])/dt);const along=dir&&h.n[1]>0?dot(c,dir):0;
      if(along<0){h.glide=true;nd++;const k=1-Math.exp(-(along<-(sp+.5)*dt?(dir[0]*face[0]+dir[2]*face[2]<0?14:4):h.still>.07?11:1.2)*dt);drag=add(drag,[c[0]-dir[0]*along-dir[0]*sp*dt*k,0,c[2]-dir[2]*along-dir[2]*sp*dt*k]);}
      else ps.push([c[0],0,c[2]]);}
    if(inWater&&!s.hit&&h.p[1]<SEA+1)stroke(mul(sub(loc[i],h.prev),1/dt),face,dt);
    h.prev=loc[i];});
  // If the hands push opposite ways on the ground, the one sending you forward wins.
  if(ps.length===2&&!wall&&dot(ps[0],ps[1])<0)ps.splice(dot(ps[0],face)>dot(ps[1],face)?1:0,1);
  np=ps.length;push=ps.reduce(add,[0,0,0]);if(n){up/=n;up=Math.min(up,8*dt);}
  const hz=np?mul(push,(one&&!wall?1.35:1)/np):nd?mul(drag,1/nd):[0,0,0],move=add(mv,[hz[0],n?up:0,hz[2]]),wantHead=add(add(P.R,move),rotY(hl,P.yaw)),d=sub(wantHead,P.head),b=moveBody(P.head,d,.55),before=P.R,rose=!wall&&stepUp(b,move,.55,dt,P.wetT<.9);
  P.R=sub(b.p,rotY(hl,P.yaw));P.head=b.p;const dv=mul(sub(P.R,before),1/dt);if(rose){dv[0]=move[0]/dt;dv[1]=0;dv[2]=move[2]/dt;}else if(!wall)dv[1]=Math.min(dv[1],vy+.5);
  P.flow=[0,1,2].map(a=>mix(fl[a],a===1?0:dv[a],1-Math.exp(-4*dt)));
  P.hist.push(n?dv:null);if(P.hist.length>7)P.hist.shift();const top=G.ids.includes(G.id)&&G.mode?10:8.8;
  if(n){P.cling=0;P.vel=[0,0,0];if(!wall){const q=Math.hypot(dv[0],dv[2]),k=q>top?top/q:1;P.vel=[dv[0]*k,0,dv[2]*k];}P.drove=(P.drove||[]).concat(wall||np>0).slice(-7);P.onWall=wall;}
  else{if(was){const h=P.hist.filter(Boolean);if(h.length){let v=mul(h.reduce(add,[0,0,0]),1/h.length);const drove=(P.drove||[]).filter(Boolean).length/Math.max(1,(P.drove||[]).length),s0=Math.hypot(P.vel[0],P.vel[2]);v=mul(v,1+.25*drove);
        if(!P.onWall&&Math.hypot(v[0],v[2])<s0){v[0]=P.vel[0];v[2]=P.vel[2];}const s=len(v);if(s>top)v=mul(v,top/s);P.vel=v;if(one&&P.onWall&&s<3.2)P.cling=.8;}P.hist=[];P.drove=[];}
    if(rose)P.vel[1]=Math.max(0,P.vel[1]);for(let a=0;a<3;a++)if(b.hit[a])P.vel[a]=0;}
  // A planted hand brakes, and the body grips the ground soon after the last push, so nobody keeps sliding.
  P.ground=b.hit[1];P.sup=P.ground||n&&!wall?0:(P.sup||0)+dt;P.free=n?0:(P.free||0)+dt;if(P.ground&&!n){const f=Math.exp(-(P.free<.22?2:9)*dt);P.vel[0]*=f;P.vel[2]*=f;}
  P.hands.forEach((h,i)=>{const t=add(P.R,loc[i]);if(h.hit&&!h.touch){const v=clamp(len(sub(loc[i],h.last||loc[i]))/dt/4,.15,1);snd(150+Math.random()*70,60,.1,.16*v);snd(1400,300,.05,.05*v,"triangle",1);pulse(.25+.5*v,22,i);}h.last=loc[i];
    if(h.hit){h.p=h.np;if(h.glide){const q=[t[0],h.np[1],t[2]];if(!handSolid(q))h.p=q;}if(dist(h.p,t)>.5)h.p=handSolid(t)?P.head.slice():t;}
    else if(h.stuck)h.p=handSolid(t)?P.head.slice():t;else{const q=sweepHand(h.p,t);h.p=q.p;if(q.hit){const r=sub(t,q.p),k=add(q.p,sub(r,mul(q.n,dot(r,q.n))));if(!handSolid(k))h.p=k;}}
    if(dist(h.p,P.head)>1.9)h.p=P.head.slice();h.touch=h.hit;});}
function stepWalk(dt){const inWater=P.head[1]<SEA+.6,sp=G.mode&&G.ids.includes(G.id)?7.5:6,w=rotY([I.move[0],0,I.move[1]],P.yaw),k=1-Math.exp(-(P.ground?12:4)*dt);
  P.vel[0]=mix(P.vel[0],w[0]*sp,k);P.vel[2]=mix(P.vel[2],w[2]*sp,k);P.wetT=inWater?0:(P.wetT??9)+dt;P.vel[1]-=(inWater?3:16*GRAV())*dt;if(inWater){P.vel[1]=P.vel[1]*Math.exp(-2*dt)+clamp((SEA+.2-P.head[1])*8,0,9)*dt;if(I.jump)P.vel[1]=4;}else if(I.jump&&P.ground)P.vel[1]=7.4;
  const d=mul(P.vel,dt),b=moveBody(P.head,d,1.15);if(stepUp(b,mul(w,sp*dt),1.15,dt,P.wetT<.9))P.vel[1]=Math.max(0,P.vel[1]);P.head=b.p;for(let a=0;a<3;a++)if(b.hit[a])P.vel[a]=0;P.ground=b.hit[1];P.sup=P.ground?0:(P.sup||0)+dt;flatHands(dt);}
function flatHands(){const mv=P.ground?Math.min(1,Math.hypot(P.vel[0],P.vel[2])/5):0,t=now()*9;P.hands.forEach((h,i)=>{const s=i?1:-1;h.touch=false;h.p=add(P.head,rotY(qrot(qPitch(P.pitch*.8),[s*.32,-.3+Math.abs(Math.sin(t+i*1.57))*.12*mv,-.5+Math.sin(t+i*3.14)*.2*mv]),P.yaw));h.q=P.headQ;});}

// ---------- shooting ----------
const GUN={barrel:{Stub:{v:45,acc:.03,n:1,len:.22},Long:{v:85,acc:.004,n:1,len:.5},Twin:{v:60,acc:.02,n:2,len:.34},Trio:{v:50,acc:.06,n:3,len:.28},Scatter:{v:44,acc:.1,n:8,len:.3},Spinner:{v:66,acc:.04,n:1,len:.46,q:.45},Rail:{v:170,acc:.001,n:1,len:.72,q:1.3}},
  core:{Swift:{r:.08,d:.34},Rapid:{r:.12,d:.5},Steady:{r:.32,d:1},Heavy:{r:.9,d:2.6},Colossal:{r:1.8,d:5}},
  ammo:{Bolt:{d:16,g:2,r:0,b:0,m:1},Needle:{d:13,g:.3,r:0,b:0,m:.75,v:1.25},Slug:{d:30,g:3,r:0,b:0,m:1.5,z:.09},Bouncer:{d:12,g:6,r:0,b:3,m:1},Flame:{d:6,g:-1,r:0,b:0,m:.4,v:.4,l:.6,z:.17,a:.07},Blast:{d:14,g:7,r:1.6,b:0,m:2},Grenade:{d:24,g:12,r:2.6,b:2,m:2.6,v:.55,z:.11},Rocket:{d:30,g:.4,r:3,b:0,m:3,v:.8,z:.13}}};
const GUNS={Sidearm:['Stub','Steady','Bolt','#e0b77d'],Buzzer:['Stub','Swift','Needle','#f2b632'],Marksman:['Long','Steady','Slug','#4a7be0'],'Wall sweeper':['Scatter','Heavy','Bolt','#e2504f'],Whirlwind:['Spinner','Swift','Bolt','#2f9c8b'],'Star rail':['Rail','Colossal','Needle','#8d62c9'],Dragon:['Trio','Swift','Flame','#ff8f7a'],Thumper:['Stub','Steady','Grenade','#5bb56a'],Comet:['Long','Heavy','Rocket','#2b2838'],Hornet:['Twin','Rapid','Bouncer','#ffd76a'],Breacher:['Scatter','Steady','Slug','#8d62c9'],Longbow:['Rail','Steady','Slug','#3f8f5a'],Saw:['Spinner','Rapid','Needle','#59c8e8'],Siege:['Stub','Colossal','Grenade','#c9656b']};
const gunStats=g=>{const s=gunBase(g);s.mag=clamp(Math.round(4/s.rate),2,60);return s;},gunBase=g=>{const b=GUN.barrel[g.barrel]||GUN.barrel.Stub,c=GUN.core[g.core]||GUN.core.Steady,a=GUN.ammo[g.ammo]||GUN.ammo.Bolt;return {v:b.v*(a.v||1),acc:b.acc+(a.a||0),n:b.n,len:b.len,rate:Math.max(.045,c.r*a.m*(b.q||1)),dmg:Math.min(100,Math.max(1,Math.round(a.d*c.d/(b.n>3?3.2:b.n>1?1.6:1)))),g:a.g,r:a.r?Math.min(4,a.r*(c.d>2?1.25:1)):0,b:a.b,l:a.l||8,z:a.z||.06};};
const opGun=s=>s.dmg*s.n>=60||s.dmg*s.n/s.rate>=130,gunBan=s=>!rule('op')&&opGun(s)?'The host turned off overpowered guns.':!rule('boom')&&s.r?'The host turned off explosions.':'';
const pulse=(s,ms,hand=HM())=>{try{I.pads?.[hand]?.hapticActuators?.[0]?.pulse(s,ms);}catch{}};
function shoot(list){for(const s of list)G.shots.push({...s,p:s.p.slice(),v:s.v.slice(),life:s.l||8,mine:true});send({t:'shot',s:list});}
// Every gun has a magazine. It reloads by itself when empty, or with R.
function reload(){const s=gunStats(T.gun);if(T.rl>now()||T.mag===s.mag)return;T.rl=now()+1.4;T.mag=s.mag;[0,500,1050].forEach((t,i)=>setTimeout(()=>snd([900,500,1300][i],[300,200,500][i],.06,.12,'square'),t));pulse(.3,60);}
function fireGun(){const s=gunStats(T.gun),ban=gunBan(s),gk=T.gun.barrel+T.gun.core+T.gun.ammo;if(T.gk!==gk){T.gk=gk;T.mag=s.mag;T.rl=0;}if(T.rl>now())return;if(T.mag<=0){reload();return;}if(ban){T.cool=1;toast(ban+" Pick another gun.");snd(200,120,.2,.1);return;}T.cool=s.rate;T.mag--;T.kick=now();if(T.mag<=0)setTimeout(reload,250);const o=add(I.o,mul(I.d,s.len+.1)),l=[];for(let i=0;i<s.n;i++){const j=()=>(Math.random()-.5)*2*s.acc;l.push({p:o,v:mul(norm(add(I.d,[j(),j(),j()])),s.v),g:s.g,r:s.r,d:s.dmg,b:s.b,c:T.gun.color,z:s.z,l:s.l});}
  shoot(l);snd(1800,200,.07,.12,"triangle",1);if(!xr)P.pitch=clamp(P.pitch+Math.min(.03,.004+s.dmg*s.n*.0002),-1.5,1.5);snd(s.r?260:520,70,.16,.12,'square');pulse(.6,40);}
const KIND={ship:{v:42,g:10,r:2.2,d:40,cd:1.1},plane:{v:70,g:6,r:1.5,d:22,cd:.35},artillery:{v:46,g:12,r:3,d:60,cd:1.8}};
function muzzle(e,c){return add(add(e.p,rotY([c[0],c[1],c[2]],e.p[3])),mul(aimOf(e),1.3));}
const aimOf=e=>e.kind==='artillery'?rotY([0,Math.sin(e.p[4]),-Math.cos(e.p[4])],e.p[3]):I.d;
function fireEnt(e){const k=KIND[e.kind];if(!e.cannons.length){toast('No cannons on board. Add Cannon blocks before launching.');T.cool=1;return;}if(!rule('cannon')){T.cool=1.5;toast('The host turned off cannons.');return;}T.cool=k.cd;const d=aimOf(e);
  shoot(e.cannons.slice(0,12).map(c=>({p:muzzle(e,c),v:add(mul(d,k.v),mul(fwd(e.p[3]),e.spd)),g:k.g,r:rule('boom')?k.r:0,d:k.d,b:0,c:'#ffd76a',z:.16})));snd(400,60,.5,.3,'triangle',1);pulse(1,120);}
const fwd=y=>[-Math.sin(y),0,-Math.cos(y)];
const entHit=(e,p)=>{const d=sub(p,e.p);if(len(d)>e.rad+1)return false;const l=rotY(d,-e.p[3]);return e.solid.has(ck(Math.round(l[0]),Math.round(l[1]),Math.round(l[2])));};
function boom(p,r){snd(900,60,.6,clamp(8/(4+dist(p,P.head)),.02,.4),'triangle',1);for(let i=0;i<14;i++)G.parts.push({p:p.slice(),v:mul(norm([Math.random()-.5,Math.random()-.2,Math.random()-.5]),2+r*2*Math.random()),l:.7,z:.12+r*.12,c:i%3?[1,.65,.3]:[.4,.3,.5],g:i%3?1:0});}
function explode(s){boom(s.p,s.r);if(s.to===G.id&&dist(s.p,P.head)<s.r+.6)NET.hurt({d:Math.round(s.d*clamp(1.3-dist(s.p,P.head)/(s.r+1),.3,1)),by:s.by});if(!s.mine)return;for(const u of G.units.values())if(dist(unitPos(u),s.p)<s.r+UR[u.k]+.3&&(!ownSide(u)||lateOf(u)))send({t:"uhit",id:u.id,d:s.d});const c=[],R=Math.ceil(s.r);let warn=false;if(rule('wreck'))for(let x=-R;x<=R;x++)for(let y=-R;y<=R;y++)for(let z=-R;z<=R;z++){if(Math.hypot(x,y,z)>s.r)continue;const q=[Math.floor(s.p[0])+x,Math.floor(s.p[1])+y,Math.floor(s.p[2])+z],b=inW(...q)?getB(...q):0;
    if(!b||b===17||q[1]<1)continue;if(!canEdit(q[0],q[2])||G.villages.some(v=>Math.hypot(v.x-q[0],v.z-q[2])<22)){warn=true;continue;}c.push(key(...q),0);}
  if(c.length)send({t:'edit',c});else if(warn)toast('That place is protected');
  const near=q=>dist(q,s.p)<s.r+1.5;for(const p of G.players.values())if(p.id!==G.id&&p.s&&near(p.s))send({t:'phit',to:p.id,d:s.d});for(const e of G.ents.values())if(e!==P.ent&&dist(e.p,s.p)<s.r+e.rad&&[[0,0,0],[1.5,0,0],[-1.5,0,0],[0,1.5,0],[0,-1.5,0],[0,0,1.5],[0,0,-1.5]].some(o=>entHit(e,add(s.p,o))))send({t:'ehit',id:e.id,d:s.d});}
function stepShots(dt){for(const s of G.shots){s.life-=dt;const n=Math.ceil(len(s.v)*dt/.35)||1,h=dt/n;s.v[1]-=s.g*dt;
    for(let i=0;i<n&&s.life>0;i++){const q=add(s.p,mul(s.v,h));let end=false;
      if(s.to&&s.to===G.id&&(dist(P.head,q)<.36||dist(add(P.head,[0,-.4,0]),q)<.34)){if(!s.r)NET.hurt({d:s.d,by:s.by});end=true;}
      if(s.mine){for(const u of G.units.values())if(unitHit(u,q)){if(!s.r)send({t:"uhit",id:u.id,d:s.d});G.hitT=now();G.hitU=u.id;end=true;snd(900,1300,.07,.1);break;}
        for(const p of G.players.values())if(p.id!==G.id&&p.s&&(dist(p.s,q)<.45||dist([p.s[0],p.s[1]-.4,p.s[2]],q)<.4)){if(!s.r)send({t:'phit',to:p.id,d:s.d});G.hitT=now();end=true;snd(900,1300,.07,.1);break;}
        if(!end)for(const e of G.ents.values())if(e!==P.ent&&entHit(e,q)){if(!s.r)send({t:'ehit',id:e.id,d:Math.ceil(s.d/3)});end=true;break;}}
      if(!end&&getSolid(Math.floor(q[0]),Math.floor(q[1]),Math.floor(q[2]))){if(s.b-->0){for(let a=0;a<3;a++){const t=s.p.slice();t[a]=q[a];if(getSolid(...t.map(Math.floor)))s.v[a]*=-.75;}continue;}end=true;}
      if(q[1]<WATERY-.2&&!end){for(let k=0;k<5;k++)G.parts.push({p:q.slice(),v:[Math.random()*2-1,3+Math.random()*2,Math.random()*2-1],l:.5,z:.12,c:[.75,.95,1],g:0});end=true;}
      s.p=q;if(end){s.life=0;if(s.r)explode(s);else for(let k=0;k<4;k++)G.parts.push({p:q.slice(),v:[Math.random()*3-1.5,Math.random()*3,Math.random()*3-1.5],l:.3,z:.06,c:hex(s.c),g:1});}}}
  G.shots=G.shots.filter(s=>s.life>0).slice(-200);for(const p of G.parts){p.l-=dt;p.v[1]-=(p.k??7)*dt;p.p=add(p.p,mul(p.v,dt));}G.parts=G.parts.filter(p=>p.l>0).slice(-240);}

// ---------- machines ----------
const MADE=b=>b>0&&!NATURAL.has(b);
function presetBlocks(k){const o=[],p=(x,y,z,b)=>o.push([x,y,z,b]);
  if(k==='Skiff'){for(let z=-3;z<=3;z++)for(let x=-1;x<=1;x++)if(!(z===-3&&x))p(x,0,z,7);for(let z=-2;z<=3;z++)for(const x of [-1,1])p(x,1,z,10);p(0,1,3,13);p(0,1,-3,14);p(0,1,1,15);return ['ship',o];}
  if(k==='Frigate'){for(let y=0;y<3;y++)for(let z=-7;z<=6;z++){const w=z<-5?0:z<-3?1:2;for(let x=-w;x<=w;x++)if(y!==1||Math.abs(x)===w)p(x,y,z,y===2?7:8);}for(const z of [-4,-1,2])for(const x of [-1,1])p(x,3,z,14);for(let z=4;z<=6;z++)for(let x=-1;x<=1;x++)p(x,3,z,10);p(0,4,5,15);for(const x of [-1,0,1])p(x,1,5,13);p(-2,3,6,13);p(2,3,6,13);for(let y=3;y<9;y++)p(0,y,0,7);for(let y=6;y<9;y++)for(const x of [-2,-1,1,2])p(x,y,0,20);return ['ship',o];}
  if(k==='Gunboat'){for(let z=-4;z<=3;z++){const w=z<-3?0:z<-2?1:2;for(let x=-w;x<=w;x++)p(x,0,z,8);if(z>-3)for(const s of [-2,2])p(s,1,z,19);}for(const x of [-1,0,1]){p(x,0,4,13);p(x,1,-1,14);}p(0,1,-3,14);p(0,1,1,15);for(const x of [-1,1])p(x,1,2,9);return ['ship',o];}
  if(k==='Battleship'){for(let y=0;y<3;y++)for(let z=-11;z<=10;z++){const w=z<-9?0:z<-7?1:z<-4?2:3;for(let x=-w;x<=w;x++)if(y!==1||Math.abs(x)===w)p(x,y,z,y===2?7:8);}for(const z of [-6,-4,6,8])for(const x of [-1,1])p(x,3,z,14);for(const z of [-2,0,2])for(const x of [-3,3])p(x,3,z,14);for(let y=3;y<6;y++)for(let x=-1;x<=1;x++)for(let z=1;z<=4;z++)if(y===5||x||z===4)p(x,y,z,y===4?9:8);p(0,6,2,15);for(let i=0;i<7;i++)p(i%3-1,1,6+Math.floor(i/3),13);for(const x of [-2,2])p(x,3,10,13);for(let y=6;y<10;y++)p(0,y,4,8);p(1,9,4,19);p(2,9,4,19);return ['ship',o];}
  if(k==='Racer'){for(let z=-2;z<=3;z++)p(0,0,z,z<0?22:11);p(0,0,-3,13);for(let x=-3;x<=3;x++)if(x)p(x,0,1,22);p(0,1,3,22);p(0,1,0,15);for(const x of [-1,1]){p(x,0,0,13);p(x,0,2,14);}return ['plane',o];}
  if(k==='Bomber'){for(let z=-6;z<=6;z++)for(let x=-1;x<=1;x++)p(x,0,z,8);for(let x=-9;x<=9;x++)if(Math.abs(x)>1)for(let z=-2;z<=1;z++)p(x,0,z,23);for(const x of [-7,-5,-3,3,5,7])p(x,0,-3,13);for(const x of [-4,-3,-2,2,3,4])p(x,0,6,23);for(let y=1;y<4;y++)p(0,y,6,19);p(0,1,-4,15);for(const z of [-5,-1,2])for(const x of [-1,1])p(x,-1,z,14);return ['plane',o];}
  if(k==='Dart'){for(let z=-3;z<=3;z++)p(0,0,z,z<-2?13:11);for(let x=-4;x<=4;x++)if(x)for(const z of [-1,0])p(x,0,z,19);for(const x of [-1,1])p(x,0,3,19);p(0,1,3,19);p(0,1,0,15);p(-2,-1,-1,14);p(2,-1,-1,14);return ['plane',o];}
  if(k==='Skybarge'){for(let z=-5;z<=5;z++)for(let x=-1;x<=1;x++)p(x,0,z,8);for(let x=-7;x<=7;x++)if(Math.abs(x)>1)for(let z=-2;z<=0;z++)p(x,0,z,21);for(const x of [-5,-3,3,5])p(x,0,-3,13);for(const x of [-3,-2,2,3])p(x,0,5,21);for(let y=1;y<3;y++)p(0,y,5,21);p(0,1,-3,15);for(const x of [-1,1]){p(x,-1,-1,14);p(x,-1,2,14);}return ['plane',o];}

  if(k==='Mortar'){for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)p(x,0,z,10);p(0,1,-1,14);p(0,1,1,15);return ['artillery',o];}
  for(let x=-1;x<=1;x++)for(let z=-2;z<=2;z++)p(x,0,z,8);for(const x of [-1,1]){p(x,1,0,13);p(x,1,-1,14);}p(0,1,-1,8);p(0,2,-1,14);p(0,1,1,15);return ['artillery',o];}
function normalise(cells,kind){const h=cells.find(c=>c[3]===15);return {kind,b:cells.flatMap(c=>[c[0]-h[0],c[1]-h[1],c[2]-h[2],c[3]])};}
function shipSpot(e,at,yaw,min=0){let lo=0;for(let i=1;i<e.b.length;i+=4)lo=Math.min(lo,e.b[i]);const y=11.5-lo,fits=p=>{for(let i=0;i<e.b.length;i+=4){const q=add(p,rotY(e.b.slice(i,i+3),yaw));if(getB(...q.map(Math.floor)))return false;}return true;};
  for(let r=min;r<44;r+=2)for(let a=0;a<Math.max(1,r*2);a++){const t=a/Math.max(1,r*2)*6.283,p=[Math.floor(at[0]+Math.cos(t)*r)+.5,y,Math.floor(at[2]+Math.sin(t)*r)+.5];if(p[0]>5&&p[2]>5&&p[0]<N-5&&p[2]<N-5&&fits(p)&&![...G.ents.values()].some(o=>dist(o.p,p)<o.rad+3))return p;}return null;}
function spawnPreset(k){const [kind,c]=presetBlocks(k),e=normalise(c,kind),y=Math.round(P.yaw/(Math.PI/2))*Math.PI/2;let p;
  if(kind==='ship'){p=shipSpot(e,add(P.head,mul(fwd(P.yaw),7)),y);if(!p)return toast('No open water nearby. Go to the coast.');}
  else{const q=add(P.head,mul(fwd(P.yaw),kind==='plane'?8:4));let lo=0;for(let i=1;i<e.b.length;i+=4)lo=Math.min(lo,e.b[i]);p=[q[0],Math.max(groundY(q[0],q[2]),WATERY)+.5-lo,q[2]];}
  send({t:'spawn',kind,b:e.b,p:[...p,y,kind==='artillery'?.6:0,0]});toast(k+' ready. Point at it and '+useKey()+' to board.');menu(false);}
// Turn a block build that contains a Helm into a working machine.
function launch(hit){if(!hit)return;const q=[hit.c],seen=new Set([key(...hit.c)]),cells=[];if(!MADE(hit.b))return toast('Point at a machine you built from blocks.');
  while(q.length){const c=q.pop();cells.push([...c,getB(...c)]);if(cells.length>500)return toast('Too big. A machine can have 500 blocks at most.');for(const F of FACES){const n=add(c,F.n);if(!inW(...n))continue;const k=key(...n);if(!seen.has(k)&&MADE(vox[k])){seen.add(k);q.push(n);}}}
  const helms=cells.filter(c=>c[3]===15);if(helms.length!==1)return toast(helms.length?'Only one Helm block, please.':'It needs one Helm block to sit at.');if(cells.some(c=>!canEdit(c[0],c[2])))return toast('Another nation owns that land.');
  const turns=Math.round(P.yaw/(Math.PI/2)),yaw=turns*Math.PI/2,h=helms[0],b=cells.flatMap(c=>[...rotY(sub(c,h),-yaw).map(Math.round),c[3]]),e={b};let p=[h[0]+.5,h[1]+.5,h[2]+.5];
  if(T.kind==='ship'){const old=cells.map(c=>key(...c)),keep=old.map(k=>vox[k]);old.forEach(k=>vox[k]=0);p=shipSpot(e,p,yaw);old.forEach((k,i)=>vox[k]=keep[i]);if(!p)return toast('No open water nearby. Build closer to the coast.');}
  send({t:'edit',c:cells.flatMap(c=>[key(c[0],c[1],c[2]),0])});send({t:'spawn',kind:T.kind,b,p:[...p,yaw,T.kind==='artillery'?.6:0,0]});toast('Launched! Its front is the way you were facing.');}
function entFits(e,p,yaw){const n=e.cells.size,st=Math.max(1,Math.floor(n/90));let i=0;for(const k of e.cells.keys()){if(i++%st)continue;const q=add(p,rotY(k.split(',').map(Number),yaw)).map(Math.floor);if(getSolid(...q))return false;}return p[0]>3&&p[2]>3&&p[0]<N-3&&p[2]<N-3;}
function pilot(e,dt){const [sx,sy]=I.move,p=e.p;if(e.kind==='artillery'){const want=Math.atan2(-I.d[0],-I.d[2]),el=clamp(Math.asin(clamp(I.d[1],-1,1))+.12,-.1,1.35);p[3]+=clamp(angDiff(want,p[3]),-dt*1.6,dt*1.6);p[4]+=clamp(el-p[4],-dt*1.4,dt*1.4);return;}
  const plane=e.kind==='plane';e.thr=plane?clamp((e.thr||0)-sy*dt*1.1,0,1):-sy;e.spd+=(e.thr*(e.thr<0?.5:1)*e.max_-e.spd)*Math.min(1,dt*1.3);
  const turn=-sx*e.turn*(plane?1.5:1.1)*clamp(Math.abs(e.spd)/5,plane?.5:.25,1);e.tr=mix(e.tr||0,turn,Math.min(1,dt*4));const ny=p[3]+e.tr*dt;let np=add(p,mul(fwd(ny),e.spd*dt));
  // Planes rise and dive at any speed, and hold their height when you let go.
  if(plane){const c=I.climb*(11+Math.abs(e.spd)*.22);e.vy=mix(e.vy||0,c,Math.min(1,dt*4));np[1]=Math.min(np[1]+e.vy*dt,130);if(np[1]+e.lo<WATERY+.4)np[1]=WATERY+.4-e.lo;p[4]=clamp(e.vy*.028,-.5,.5);p[5]=e.tr*.5;}
  else{np[1]=11.5-e.lo;p[4]=Math.sin(now()*1.1)*.012;p[5]=Math.sin(now()*.8)*.02+e.tr*.12;}
  if(entFits(e,np,ny)){p[0]=np[0];p[1]=np[1];p[2]=np[2];p[3]=ny;}else{const up=[p[0],np[1],p[2]];if(plane&&entFits(e,up,p[3]))p[1]=up[1];else if(plane&&!entFits(e,p,p[3]))p[1]+=dt*8;if(plane&&e.vy<0&&Math.abs(e.spd)<9&&entFits(e,add(np,[0,.25,0]),ny)){p[0]=np[0];p[2]=np[2];p[3]=ny;}else e.spd*=Math.exp(-5*dt)*(plane?1:-.2);}}
function findUse(){let best=null;for(let t=.3;t<11&&!best;t+=.25){const q=add(I.o,mul(I.d,t));for(const e of G.ents.values())if(e!==P.ent&&entHit(e,q)){best=e;break;}}return best;}
let lastGift=-99;
function use(){if(P.ent){send({t:'unboard'});return;}const e=findUse();if(e){send({t:'board',id:e.id});return;}
  const w=[...G.units.values()].filter(u=>(u.k===0||u.k===1&&!u.foe)&&dist(u.p,P.head)<3.8).sort((a,b)=>dist(a.p,P.head)-dist(b.p,P.head))[0];if(w){if(debtUse(w))return;if(me().out&&w.k===0){send({t:'out',op:'rob',id:w.id});speak(w,pick(['Take it! Just go!','Please, I have children!','Guards! Guards!']),4);return;}talkTo(w);
    if(w.k===0&&now()-lastGift>90&&myNation()){lastGift=now();send({t:'gold',n:3});toast('A villager gives your nation 3 glint.');}}
  else toast('Nothing to use there. Point at a machine or stand near a villager.');}
// ---------- tools ----------
function useTools(dt){T.cool-=dt;const e=P.ent;if(e){if(e.seats[0]===G.id&&I.fire&&T.cool<=0)fireEnt(e);else if(e.seats[0]!==G.id&&T.tool==='gun'&&I.fire&&T.cool<=0)fireGun();G.aim=null;if(I.useD)use();return;}
  if(I.useD)use();G.aim=T.tool==='gun'?null:raycast(I.o,I.d,xr?9:7);const a=G.aim;
  if(T.tool==='gun'){if(I.fire&&T.cool<=0)fireGun();return;}
  if(T.tool==='launch'){if(I.fireD)launch(a);return;}
  if(T.cool>0||!a)return;
  if(I.fire){const c=add(a.c,a.n);if(!inW(...c)||getB(...c))return;if(!canEdit(c[0],c[2])){toast('Another nation owns that land.');T.cool=1;return;}
    const p=P.head,dn=DN();if(c[0]<p[0]+.26&&c[0]+1>p[0]-.26&&c[2]<p[2]+.26&&c[2]+1>p[2]-.26&&c[1]<p[1]+.18&&c[1]+1>p[1]-dn)return;send({t:'edit',c:[key(...c),T.block]});G.did.placed=true;T.cool=.22;snd(330,240,.08,.12);pulse(.3,25);}
  else if(I.alt){if(a.b===17||a.c[1]<1){T.cool=.3;return;}if(!canEdit(a.c[0],a.c[2])){toast('Another nation owns that land.');T.cool=1;return;}send({t:'edit',c:[key(...a.c),0]});T.cool=.22;if(a.b===16&&myNation())send({t:'gold',n:3});snd(220,90,.1,.14,'triangle');for(let i=0;i<6;i++)G.parts.push({p:add(a.c,[Math.random(),Math.random(),Math.random()]),v:[Math.random()*2-1,2,Math.random()*2-1],l:.4,z:.12,c:blockCol[a.b][0].slice(0,3),g:0});}}

// ---------- menu (one canvas used both in VR and on screen) ----------
const M={open:false,page:'Build',tex:makeTex(1024,796),btn:[],cur:null,dirty:true,pos:[0,0,0],yaw:0,nm:inventName(),c1:'#e2504f',c2:'#f5efe2',pat:0,type:null,map:null,mapT:0,at:0};
M.tex.c.id='menu';M.tex.c.hidden=true;document.body.append(M.tex.c);
const COL=['#e2504f','#ff8f7a','#f2b632','#ffd76a','#5bb56a','#2f9c8b','#59c8e8','#4a7be0','#8d62c9','#e88fc0','#2b2838','#f5efe2'];
function menu(on){M.open=on;M.type=null;if(G.hub&&M.page!=='Voice')M.page='Settings';else if(on&&!G.hub&&M.page==='Voice')M.page='Build';if(on)G.did.menu=true;M.tex.c.hidden=!on||!!xr;M.dirty=true;M.cur=null;if(on){I.fire=I.alt=false;if(document.pointerLockElement)document.exitPointerLock();const y=xr?P.yaw+Math.atan2(-qrot(headLocalQ,[0,0,-1])[0],-qrot(headLocalQ,[0,0,-1])[2]):P.yaw;M.yaw=y;M.off=add(mul(fwd(y),1),[0,-.12,0]);}}
const menuPos=()=>add(P.head,M.off||[0,0,0]);
const TABS={Build:['Build','Guns','Vehicles','Machines'],Map:['Map','Home','Space'],Nation:['Nation','Progress','Army','War','Villages'],Company:['Company','Trade','Loans','Dirty'],Outlaw:['Outlaw'],World:['World','Goals','Jobs'],Game:['Play','Rules','Settings']},TABN={Machines:'Build your own',Progress:'Era',War:'Front lines',Dirty:'Dirty work',Trade:'Buildings',Build:'Blocks',Nation:'Overview',Company:'Overview',World:'News',Play:'This world'};
// Pages name their ink as if on paper. This is what it looks like on the dark panel.
const INK={'#241a3b':'#eef2fb','#b3321f':'#ff9c86','#2f7d70':'#8fe3c8','#1f7a5c':'#8fe3c8'};
function drawMenu(){const g=M.tex.g;if(!myCo()&&['Trade','Forces','Contracts'].includes(M.page))M.page='Company';M.btn=[];M.dirty=false;M.at=now();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,1024,796);const bg=g.createLinearGradient(0,0,0,796);bg.addColorStop(0,'#222e4d');bg.addColorStop(1,'#10162a');g.fillStyle=bg;g.beginPath();g.roundRect(2,2,1020,792,30);g.fill();g.save();g.clip();const gl=g.createRadialGradient(840,-60,10,840,-60,560);gl.addColorStop(0,'#ffb48f33');gl.addColorStop(1,'#ffb48f00');g.fillStyle=gl;g.fillRect(0,0,1024,796);g.fillStyle='#0c1122aa';g.fillRect(0,0,1024,146);g.fillStyle='#ffcf6b';g.fillRect(0,144,1024,2);g.restore();g.beginPath();g.roundRect(2,2,1020,792,30);g.lineWidth=3;g.strokeStyle='#c99b4e';g.stroke();let OY=0;
  const text=(s,x,y,z=26,w=600,c='#241a3b',max=940)=>{g.font=`${w} ${z}px system-ui,"Segoe UI",sans-serif`;g.fillStyle=INK[c]||c;g.textAlign='left';g.textBaseline='middle';g.fillText(s,x,y,max);};
  const btn=(s,x,y,w,h,fn,o={})=>{const hot=M.cur&&M.cur[0]>=x&&M.cur[0]<=x+w&&M.cur[1]-OY>=y&&M.cur[1]-OY<=y+h;M.btn.push({x,y:y+OY,w,h,fn});const c0=o.bg||(o.on?'#59d6b4':'#33436a');g.save();g.shadowColor='#0008';g.shadowBlur=10;g.shadowOffsetY=3;g.fillStyle=c0;g.beginPath();g.roundRect(x,y,w,h,12);g.fill();g.restore();const sh=g.createLinearGradient(0,y,0,y+h);sh.addColorStop(0,'#ffffff2e');sh.addColorStop(.5,'#ffffff08');sh.addColorStop(1,'#00000022');g.fillStyle=sh;g.fill();g.lineWidth=1.5;g.strokeStyle='#ffffff22';g.stroke();if(hot||o.ring){g.lineWidth=4;g.strokeStyle=hot?'#ffcf6b':'#fff';g.stroke();}
    if(s){g.font=`650 ${o.z||24}px system-ui,"Segoe UI",sans-serif`;g.fillStyle=o.fg||(o.bg||o.on?'#171f33':'#eef2fb');g.textAlign='center';g.textBaseline='middle';g.fillText(s,x+w/2,y+h/2+1,w-12);}};
  const top=SUB[M.page]||M.page,grp=Object.keys(TABS).find(k=>TABS[k].includes(top)),open=p=>()=>{M.page=p;M.type=null;M.vp=0;if(p==='Jobs')send({t:'jobs'});};
  if(G.hub)['Voice','Settings'].forEach((p,i)=>btn(p,20+i*170,16,160,52,open(p),{on:M.page===p,z:23}));else{Object.keys(TABS).forEach((k,i)=>btn(k,20+i*124,16,117,52,open(TABS[k][0]),{on:k===grp,z:22}));const l=TABS[grp]||[];if(l.length>1){const rows=l.length>7?2:1,per=Math.ceil(l.length/rows),s=Math.min(170,984/per),hh=rows>1?32:42;l.forEach((p,i)=>{const r=Math.floor(i/per),x=20+(i%per)*s,y=rows>1?74+r*36:80;btn(TABN[p]||p,x,y,s-8,hh,open(p),{z:rows>1?21:19,bg:p===top?'#ffcf6b':'#232f4a',fg:p===top?'#171f33':'#c7d2e8'});});}}
  btn('Close',892,16,112,52,()=>menu(false),{z:22,bg:'#ff7d66'});g.translate(0,56);OY=56;
  const n=myNation(),fire=ONE()?'trigger':xr?'right trigger':'left click',alt=ONE()?'grip':xr?'right grip':'right click',useK=ONE()?'the stick in':xr?'left trigger':'E';
  if(M.type){const K=M.type;text(K.title,40,124,30,750);g.fillStyle='#0e1424';g.beginPath();g.roundRect(40,156,944,84,14);g.fill();text(K.v+(Math.floor(now()*2)%2?'|':''),64,199,46,700,'#241a3b',890);
    ['1234567890','qwertyuiop','asdfghjkl','zxcvbnm'].forEach((r,j)=>[...r].forEach((c,i)=>{const C=K.v===''||K.v.endsWith(' ')?c.toUpperCase():c;btn(C,40+(944-r.length*95)/2+i*95,268+j*82,88,74,()=>{if(K.v.length<K.max)K.v+=C;},{z:34});}));
    btn('Cancel',40,612,200,80,()=>{M.type=null;});btn('Space',256,612,290,80,()=>{if(K.v&&K.v.length<K.max)K.v+=' ';});btn('Delete',562,612,190,80,()=>{K.v=K.v.slice(0,-1);});btn('Done',768,612,216,80,()=>{const v=K.v.trim();M.type=null;if(v)K.done(v);},{bg:'#ff7d66'});if(xr)M.tex.up();return;}
  if(M.page==='Voice'){text('Voice chat',40,120,32,750);btn(VO.live?'Microphone on: press to mute':VO.ready?'Microphone muted: press to talk':'Turn the microphone on',40,150,520,72,micToggle,{on:VO.live,z:27});g.fillStyle='#e6d8ea';g.beginPath();g.roundRect(584,170,400,32,16);g.fill();if(VO.live){g.fillStyle=VO.talk?'#2f9c8b':'#b9a7c4';g.beginPath();g.roundRect(584,170,32+368*clamp(VO.level*7,0,1),32,16);g.fill();}
    text('Who hears you',40,266,28,700);CH.forEach((c,i)=>btn(c,40+i*316,290,304,64,()=>{if(i===1&&!n){toast('Join a nation to use its radio.');return;}VO.ch=i;},{on:VO.ch===i}));text(['Only players within 45 m, louder the closer they are.','Every member of your nation, anywhere in the world.','Everyone in this world.'][VO.ch],40,382,23,500);
    const ps=[...G.players.values()].filter(p=>p.id!==G.id);text(ps.length?'Players':'Nobody else is here yet.',40,434,28,700);ps.slice(0,8).forEach((p,i)=>{const x=40+i%2*476,y=458+Math.floor(i/2)*62,m=VO.muted.has(p.name),t=mouthOf(p.id);g.fillStyle=t>.05&&!m?'#2f9c8b':'#cdbfd6';g.beginPath();g.arc(x+16,y+27,10+t*8,0,7);g.fill();text(p.name,x+44,y+28,25,600,'#241a3b',240);btn(m?'Unmute':'Mute',x+310,y,140,54,()=>{m?VO.muted.delete(p.name):VO.muted.add(p.name);},{on:m,z:22});});}
  if(M.page==='Settings'){const row=(l,y,opts,cur,fn)=>{text(l,40,y+26,25);opts.forEach(([s,v],i)=>btn(s,360+i*156,y,146,52,()=>{fn(v);applyVolume();},{on:cur===v,z:21}));};text('Settings',40,120,32,750);if(!G.hub)btn('Voice chat',734,98,250,46,()=>{M.page='Voice';},{z:22});
    row('Game sound',146,[['Off',0],['Low',.35],['Medium',.8],['High',1.2]],SET.vol,v=>SET.vol=v);row('Music',204,[['Off',0],['Low',.4],['Medium',.8],['High',1.3]],SET.music,v=>SET.music=v);row('Graphics',262,[['Automatic','auto'],['Simple','low'],['Full','high']],SET.gfx,v=>SET.gfx=v);row('Voices',320,[['Off',0],['Low',.5],['Medium',1],['High',1.7]],SET.voice,v=>SET.voice=v);row('VR turning',378,[['30 steps',30],['45 steps',45],['Smooth',0]],SET.turn,v=>SET.turn=v);row('VR comfort rim',436,[['On',true],['Off',false]],SET.vig,v=>SET.vig=v);row('VR hands',494,[['Both','both'],['Left only','left'],['Right only','right']],SET.hand,v=>{SET.hand=v;P.cling=0;});
    text('One hand: pushes are stronger, and you hang on for a moment while you reach for the next hold when climbing.',40,574,19,500);text('Trigger: use tool. Grip: break. Stick click: board and talk. The comfort rim helps with motion sickness.',40,602,19,500);btn('Show the guide again',40,630,340,60,()=>{P.tut=0;G.did={};P.trav=0;store.set('tut',0);menu(false);});}
  if(M.page==='Build'){text('Pick a block',40,120,32,750);PALETTE.forEach((b,i)=>{const x=40+i%7*136,y=152+Math.floor(i/7)*140,c=hex(BLOCK[b][2]||BLOCK[b][1]);btn(BLOCK[b][0],x,y,128,130,()=>{T.block=b;T.tool='build';menu(false);},{bg:BLOCK[b][2]||BLOCK[b][1],fg:c[0]*.3+c[1]*.6+c[2]*.1>.45?'#241a3b':'#fff',ring:T.block===b,z:18});});
    text(`Place: ${fire}.  Break: ${alt}.`,40,610);text('Helm, Engine and Cannon blocks turn a build into a machine.',40,652,24,500);}
  PAGES[M.page]?.({g,text,btn,n,fire,alt,useK});
  if(M.page==='Machines'){text('Build your own',40,114,30,750);['1. Make it from blocks with one Helm. Add Engines for speed and Cannons to fight.','2. Choose what it is, face its front, then point at it and '+(xr?'pull the right trigger.':'left click.')].forEach((l,i)=>text(l,40,152+i*34,23,500));
    [['ship','Launch as ship'],['plane','Launch as plane'],['artillery','Launch as artillery']].forEach(([k,l],i)=>btn(l,40+i*316,216,304,66,()=>{T.kind=k;T.tool='launch';menu(false);},{on:T.tool==='launch'&&T.kind===k}));
    text('Or take a ready-made one',40,328,30,750);[['Mortar','gun'],['Howitzer','gun']].forEach(([k,w],i)=>btn(k,40+i*190,356,182,66,()=>spawnPreset(k),{z:21}));btn('Tanks, ships and planes',420,356,380,66,()=>{M.page='Vehicles';},{bg:'#ffcf6b',z:21});
    text(`Board: point at it and press ${useK}.`,40,536,23,500);const mine=[...G.ents.values()].filter(e=>e.on===me().name).slice(-3);mine.forEach((e,i)=>btn(`Scrap ${e.kind} (${Math.round(dist(e.p,P.head))} m away)`,40+i*316,580,304,62,()=>send({t:'scrap',id:e.id}),{z:20}));}


  if(M.page==='Play'){text(G.pub?'Public '+G.room.slice(7):'Private world '+G.room.toUpperCase(),40,118,32,750);text('Here now: '+[...G.players.values()].map(p=>p.name).join(', '),40,162,24,500);
    text('Spark tag',40,222,30,750);text('Pass it on: one player has the spark. Touch someone to give it away.',40,260,23,500);text('Wildfire: everyone touched keeps the spark. Last one out wins.',40,294,23,500);btn('Start Pass it on',40,324,300,66,()=>{send({t:'game',mode:'pass'});menu(false);});btn('Start Wildfire',356,324,300,66,()=>{send({t:'game',mode:'spread'});menu(false);});if(G.mode)btn('End game',672,324,300,66,()=>send({t:'game',mode:''}));
    btn('Combat damage: '+(G.pvp?'on':'off'),40,430,380,66,()=>send({t:'pvp'}),{on:G.pvp});btn(me().host?'World rules (you are the host)':'World rules',440,520,380,66,()=>{M.page='Rules';},{bg:'#ff9d7a'});btn('Go back to the middle',440,430,380,66,()=>{if(G.cell)return toast('You are a prisoner. Pay your ransom or break out.');if(P.ent)send({t:'unboard'});respawn();menu(false);});
    btn('Leave to the lobby',40,520,380,66,()=>enterHub(),{bg:'#ff7d66'});if(G.pub){const v=G.rv;btn(v&&v.n?`Vote to reset the world (${v.n} of ${v.need})`:'Vote to reset the world',440,610,380,66,()=>send({t:'reset'}),{bg:'#c99bff'});text('More than half must agree. Everything is lost.',40,643,21,500);}text(G.pub?'Friends can join you by picking this lobby on the computer.':'Friends join by typing the code '+G.room.toUpperCase()+' on the computer.',40,710,24,500);}
  if(M.page==='Map'){const exM=mapExtra;if(!M.map||now()-M.mapT>90)drawMap();g.imageSmoothingEnabled=false;g.drawImage(M.map,40,100,600,600);const S=600/N,CW=(CLAIM*2+1)*S,X=x=>40+x*S,Z=z=>100+z*S;
    const dot=(x,z,c,r)=>{g.fillStyle=c;g.beginPath();g.arc(X(x),Z(z),r,0,7);g.fill();g.lineWidth=3;g.strokeStyle='#241a3b';g.stroke();};G.villages.forEach(v=>{if(v.raid===1)dot(v.x,v.z,'#ff3b2f',13);dot(v.x,v.z,v.reb?'#ff8f2f':nation(v.own)?.c1||'#fff3df',v.k?8:6);if(v.k){g.font='800 11px system-ui,sans-serif';g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.strokeText(v.k===1?'P':'A',X(v.x),Z(v.z)+1);g.fillText(v.k===1?'P':'A',X(v.x),Z(v.z)+1);}});if(G.job){const v=G.villages.find(v=>v.id===G.job.v);if(v){g.beginPath();g.arc(X(v.x),Z(v.z),17,0,7);g.strokeStyle='#ffd76a';g.lineWidth=5;g.stroke();}}for(const u of G.units.values())if(u.k&&(u.foe||ownSide(u)))dot(u.p[0],u.p[2],u.foe?'#ff3b2f':'#59f0a0',4);for(const p of G.players.values())if(p.id!==G.id&&p.s)dot(p.s[0],p.s[2],p.color,8);dot(P.head[0],P.head[2],'#fff',10);const f=fwd(P.yaw);g.beginPath();g.moveTo(X(P.head[0]),Z(P.head[2]));g.lineTo(X(P.head[0]+f[0]*8),Z(P.head[2]+f[2]*8));g.stroke();
    exM(g,X,Z);mapMore(g,X,Z);text('White: you',670,130,24);text('Dots: villages, in the colour of their nation',670,160,20,600,'#241a3b',330);text('Red: enemies. P: port. A: airfield.',670,190,20,600,'#241a3b',330);text('Crown: capital. Box: town or city.',670,216,18,600,'#241a3b',330);text('Nations',670,244,26,750);{const mn=myNation(),L=[...(mn?[mn]:[]),...G.nations.filter(o=>o!==mn)].slice(0,12),R=L.length>8?36:50,F=R>40?1:.75;L.forEach((o,i)=>{const y=252+i*R;flag2D(g,670,y,54*F,36*F,o);g.fillStyle=o.c1;g.fillRect(670+54*F+8,y,22,36*F);g.strokeStyle='#161d30';g.lineWidth=2;g.strokeRect(670+54*F+8,y,22,36*F);text(o.name,670+54*F+40,y+18*F+6,R>40?24:20,600,'#241a3b',250);});}}
  if(xr)M.tex.up();}
// Flags: a pattern of three colours, an emblem, and an optional 12 by 8 drawing on top.
const PATS=['Band','Disc','Wedge','Diagonal','Tricolour','Pales','Cross','Saltire','Quarters','Checks','Stripes','Border','Rays','Plain'],EMBS=['None','Star','Circle','Moon','Sun','Plus','Diamond','Crown','Paw','Anchor','Gear','Leaf','Bolt'];
function emblem(g,k,x,y,r,c){g.fillStyle=g.strokeStyle=c;g.lineWidth=r*.28;g.beginPath();const poly=(n,a,b,o=-Math.PI/2)=>{for(let i=0;i<n*2;i++){const t=o+i*Math.PI/n,q=i%2?b:a;g.lineTo(x+Math.cos(t)*q,y+Math.sin(t)*q);}g.fill();},pts=l=>{l.forEach(([a,b])=>g.lineTo(x+a*r,y+b*r));g.fill();};
  if(k===1)poly(5,r,r*.42);if(k===2){g.arc(x,y,r*.8,0,7);g.fill();}if(k===3){g.arc(x,y,r*.9,.6,5.7);g.arc(x+r*.42,y,r*.72,5.35,.95,true);g.fill();}if(k===4){poly(10,r,r*.66);}if(k===5){g.rect(x-r*.28,y-r*.9,r*.56,r*1.8);g.rect(x-r*.9,y-r*.28,r*1.8,r*.56);g.fill();}if(k===6)pts([[0,-1],[.75,0],[0,1],[-.75,0]]);if(k===7)pts([[-.9,.65],[-1,-.5],[-.45,.05],[0,-.8],[.45,.05],[1,-.5],[.9,.65]]);
  if(k===8){g.ellipse(x,y+r*.35,r*.55,r*.45,0,0,7);g.fill();for(const [a,b] of [[-.7,-.15],[-.28,-.6],[.28,-.6],[.7,-.15]]){g.beginPath();g.arc(x+a*r,y+b*r,r*.22,0,7);g.fill();}}if(k===9){g.arc(x,y-r*.7,r*.2,0,7);g.stroke();g.beginPath();g.moveTo(x,y-r*.5);g.lineTo(x,y+r*.85);g.moveTo(x-r*.5,y-r*.15);g.lineTo(x+r*.5,y-r*.15);g.stroke();g.beginPath();g.arc(x,y+r*.05,r*.8,.25,Math.PI-.25);g.stroke();}
  if(k===10){poly(8,r,r*.72);g.globalCompositeOperation='source-over';g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.arc(x,y,r*.3,0,7);g.fill();}if(k===11){g.moveTo(x-r*.7,y+r*.8);g.quadraticCurveTo(x-r,y-r*.7,x+r*.85,y-r*.85);g.quadraticCurveTo(x+r*.9,y+r*.8,x-r*.7,y+r*.8);g.fill();}if(k===12)pts([[.25,-1],[-.6,.15],[-.05,.15],[-.25,1],[.6,-.2],[.05,-.2]]);}
function flag2D(g,x,y,w,h,n){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();const a=n.c1,b=n.c2,c=n.c3||n.c2,R=(q,X,Y,W,H)=>{g.fillStyle=q;g.fillRect(x+X*w,y+Y*h,W*w+.5,H*h+.5);},L=(q,t,l)=>{g.strokeStyle=q;g.lineWidth=t*h;g.beginPath();l.forEach(([p,q2],i)=>i%2?g.lineTo(x+p*w,y+q2*h):g.moveTo(x+p*w,y+q2*h));g.stroke();},T=(q,l)=>{g.fillStyle=q;g.beginPath();l.forEach(([p,q2])=>g.lineTo(x+p*w,y+q2*h));g.fill();};R(a,0,0,1,1);
  switch(n.pat){case 0:R(b,0,1/3,1,1/3);break;case 1:g.fillStyle=b;g.beginPath();g.arc(x+w/2,y+h/2,h*.32,0,7);g.fill();break;case 2:R(c,0,.5,1,.5);T(b,[[0,0],[.5,.5],[0,1]]);break;case 3:T(b,[[0,1],[1,0],[1,1]]);break;case 4:R(b,0,1/3,1,1/3);R(c,0,2/3,1,1/3);break;case 5:R(b,1/3,0,1/3,1);R(c,2/3,0,1/3,1);break;case 6:R(b,.28,0,.2,1);R(b,0,.36,1,.28);R(c,.33,0,.1,1);R(c,0,.43,1,.14);break;case 7:L(b,.26,[[0,0],[1,1],[0,1],[1,0]]);L(c,.1,[[0,0],[1,1],[0,1],[1,0]]);break;
    case 8:R(b,.5,0,.5,.5);R(b,0,.5,.5,.5);break;case 9:for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)&1)R(b,i/6,j/4,1/6,1/4);break;case 10:for(let i=1;i<9;i+=2)R(b,0,i/9,1,1/9);R(c,0,0,.42,5/9);break;case 11:R(b,0,0,1,1);R(a,.08,.12,.84,.76);break;case 12:for(let i=0;i<12;i+=1)if(i%2){const t=i*Math.PI/6,u=t+Math.PI/6;T(b,[[.5,.5],[.5+Math.cos(t)*2,.5+Math.sin(t)*3],[.5+Math.cos(u)*2,.5+Math.sin(u)*3]]);}break;}
  if(n.px)for(let i=0;i<96;i++)if(n.px[i]!=='.')R(COL[parseInt(n.px[i],16)]||b,(i%12)/12,Math.floor(i/12)/8,1/12,1/8);if(n.em){const p=n.pat===10||n.pat===2?.22:.5;emblem(g,n.em,x+w*p,y+h*(n.pat===10?.28:.5),h*(n.pat===10?.2:n.pat===2?.18:.3),n.ec||'#fff');}g.restore();}
const flagTex=n=>{const k='f'+[n.c1,n.c2,n.c3,n.ec,n.pat,n.em,n.px].join();let t=labels.get(k);if(!t){t=makeTex(96,64);flag2D(t.g,0,0,96,64,n);t.up();labels.set(k,t);}return t;};
function drawMap(){M.mapT=now();if(!M.map){M.map=document.createElement('canvas');M.map.width=M.map.height=N/4;}const g=M.map.getContext('2d'),W=N/4,d=g.createImageData(W,W);for(let q=0;q<W;q++)for(let p=0;p<W;p++){const x=p*4+1,z=q*4+1;let y=H-1;while(y>0&&!vox[key(x,y,z)])y--;const b=vox[key(x,y,z)],w=y<SEA-.5,c=w?[.33,.42,.72]:blockCol[b][1],s=w?.75+y/SEA*.3:.7+y/60,i=(p+q*W)*4;d.data[i]=c[0]*255*s;d.data[i+1]=c[1]*255*s;d.data[i+2]=c[2]*255*s;d.data[i+3]=255;}g.putImageData(d,0,0);}
function foundVillage(){const x=Math.floor(P.head[0]),z=Math.floor(P.head[2]);if(P.ent||x<26||z<26||x>N-26||z>N-26)return toast('Stand further inside the world, on foot.');if(G.villages.some(v=>Math.hypot(v.x-x,v.z-z)<56))return toast('Too close to another village.');for(const [a,b] of [[-20,0],[20,0],[0,20],[0,-20],[0,0]])if(!canEdit(x+a,z+b))return toast('Another nation owns that land.');
  let y=1;for(const [a,b] of [[0,0],[10,10],[-10,10],[10,-10],[-10,-10]]){let h=groundY(x+a,z+b);while(h>1&&[5,6,12].includes(getB(x+a,h-1,z+b)))h--;while(h>1&&!getB(x+a,h-1,z+b))h--;y=Math.max(y,h);}y=clamp(y,SEA+1,H-12);const last=new Map();for(const q of villageCells(x,y,z,Math.random))last.set(key(q[0],q[1],q[2]),q);const c=[...last.values()].filter(q=>getB(q[0],q[1],q[2])!==q[3]).flatMap(q=>[key(q[0],q[1],q[2]),q[3]]);send({t:'edit',c:c.slice(0,12000)});for(let i=12000;i<c.length;i+=12000)send({t:'edit',c:c.slice(i,i+12000)});send({t:'village',x,y,z,name:inventName()});teleport([x+.5,y+3.4,z+.5]);menu(false);}
function clickMenu(){if(!M.cur)return;const b=M.btn.find(b=>M.cur[0]>=b.x&&M.cur[0]<=b.x+b.w&&M.cur[1]>=b.y&&M.cur[1]<=b.y+b.h);if(b){snd(700,900,.06,.1);b.fn();M.dirty=true;}}
M.tex.c.onmousemove=M.tex.c.onmousedown=e=>{const r=M.tex.c.getBoundingClientRect();M.cur=[(e.clientX-r.left)/r.width*1024,(e.clientY-r.top)/r.height*796];M.dirty=true;if(e.type==='mousedown')clickMenu();};

// ---------- keyboard and mouse ----------
const K={};let drag=false;
addEventListener('keydown',e=>{if(!G.joined)return;if(e.code==='Tab'||e.code==='KeyM'){e.preventDefault();if(!e.repeat)menu(!M.open);return;}if(e.code==='Space')e.preventDefault();if(!e.repeat){if(e.code==='KeyE')K.useD=true;if(e.code==='KeyV')micToggle();if(e.code==='KeyR'&&!M.open&&T.tool==='gun')reload();if(/^Digit[123]$/.test(e.code)){T.tool=['build','gun','launch'][e.code[5]-1];}if(e.code==='KeyQ')T.block=PALETTE[(PALETTE.indexOf(T.block)+1)%PALETTE.length];}K[e.code]=true;});
addEventListener('keyup',e=>K[e.code]=false);addEventListener('blur',()=>{for(const k in K)K[k]=false;});
canvas.addEventListener('mousedown',e=>{if(!G.joined||M.open)return;if(!document.pointerLockElement){drag=true;try{canvas.requestPointerLock()?.catch?.(()=>{});}catch{}return;}if(e.button===0){K.fire=K.fireD=true;}if(e.button===2){K.alt=K.altD=true;}});
addEventListener('mouseup',e=>{drag=false;if(e.button===0)K.fire=false;if(e.button===2)K.alt=false;});canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(G.joined&&!M.open&&(document.pointerLockElement||drag)){P.yaw-=e.movementX*.0024;P.pitch=clamp(P.pitch-e.movementY*.0024,-1.5,1.5);}});
canvas.addEventListener('wheel',e=>{const i=PALETTE.indexOf(T.block)+(e.deltaY>0?1:-1);T.block=PALETTE[(i+PALETTE.length)%PALETTE.length];},{passive:true});
function readFlat(){const ax=(a,b)=>(K[b]?1:0)-(K[a]?1:0);I.move=M.open?[0,0]:[ax('KeyA','KeyD'),ax('KeyW','KeyS')];I.climb=ax('ShiftLeft','Space');I.jump=!!K.Space;I.fire=!!K.fire;I.alt=!!K.alt;I.fireD=!!K.fireD;I.useD=!!K.useD;K.fireD=K.altD=K.useD=false;
  P.headQ=qmul(qYaw(P.yaw),qPitch(P.pitch));I.o=P.head;I.d=qrot(P.headQ,[0,0,-1]);I.q=P.headQ;}

// ---------- VR ----------
let xr=null,ref=null,xrLayer=null,headLocal=[0,1.4,0],headLocalQ=[0,0,0,1],rawH=[[-.2,1,-.3],[.2,1,-.3]],old={},snapped=false;
async function enterVR(){if(!navigator.xr)throw Error('This browser has no VR support. Open this address in the browser inside your headset.');
  const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});await gl.makeXRCompatible();xrLayer=new XRWebGLLayer(s,gl,{antialias:true});try{xrLayer.fixedFoveation=.6;}catch{}s.updateRenderState({baseLayer:xrLayer,depthNear:.05,depthFar:300});
  ref=await s.requestReferenceSpace('local-floor').catch(()=>s.requestReferenceSpace('local'));xr=s;Q.far=130;M.tex.c.hidden=true;M.open=false;hudKey='';teleport(P.head);s.addEventListener('end',()=>{xr=null;P.pitch=0;teleport(add(P.head,[0,.7,0]));setVRButton();requestAnimationFrame(flat);});s.requestAnimationFrame(vrFrame);setVRButton();}
const arr=v=>[v.x,v.y,v.z];
function readVR(fr,pose){headLocal=arr(pose.transform.position);const o=pose.transform.orientation;headLocalQ=[o.x,o.y,o.z,o.w];P.headQ=qmul(qYaw(P.yaw),headLocalQ);let b={};const ax=[[0,0],[0,0]];I.pads=[];
  for(const s of xr.inputSources){const i=s.handedness==='left'?0:s.handedness==='right'?1:-1;if(i<0)continue;const gp=s.gripSpace&&fr.getPose(s.gripSpace,ref),rp=fr.getPose(s.targetRaySpace,ref),h=P.hands[i];if(gp||rp)rawH[i]=arr((gp||rp).transform.position);
    if(rp){const q=rp.transform.orientation;h.q=qmul(qYaw(P.yaw),[q.x,q.y,q.z,q.w]);}const p=s.gamepad;if(p){I.pads[i]=p;const B=n=>!!(p.buttons[n]&&p.buttons[n].pressed);b['t'+i]=B(0);b['g'+i]=B(1);b['a'+i]=B(4);b['s'+i]=B(3);b['b'+i]=B(5);const a=p.axes;ax[i]=a.length>=4?[a[2],a[3]]:[a[0]||0,a[1]||0];}}
  const one=ONE(),hm=HM();if(one){const o=1-hm,f=qrot(headLocalQ,[0,0,-1]),y=Math.atan2(-f[0],-f[2]);rawH[o]=add(headLocal,rotY([o?.2:-.2,-.4,-.05],y));P.hands[o].q=P.headQ;b={t1:b["t"+hm],g1:b["g"+hm],a1:b["a"+hm],b1:b["b"+hm],s1:b["s"+hm]};ax[1]=ax[hm];ax[0]=[0,0];}
  const dz=v=>Math.abs(v)<.15?0:v,d=k=>b[k]&&!old[k];I.move=ax[0].map(dz);I.swim=one?[0,dz(ax[1][1])]:I.move;I.climb=-dz(ax[1][1]);I.fire=b.t1;I.alt=b.g1;I.fireD=d('t1');I.useD=d('t0');if(P.ent&&P.ent.kind==='plane'&&P.ent.seats[0]===G.id){I.useD=false;if(b.t0)I.climb=1;else if(b.g0)I.climb=-1;}
  const drive=one&&P.ent&&P.ent.seats[0]===G.id&&P.ent.kind!=='artillery';if(one){I.climb=0;I.alt=b.g1;if(drive){I.move=ax[1].map(dz);if(P.ent.kind==='plane'&&b.g1){I.climb=-I.move[1];I.move=[I.move[0],0];}}if(d('s1'))I.useD=true;}
  if(d('a0')||d('a1'))menu(!M.open);if(d('b0')||d('b1')){if(P.ent)I.useD=true;else{T.tool=T.tool==='build'?'gun':'build';toast(T.tool==='gun'?'Gun in hand':'Building');}}
  if(d('s0'))micToggle();const rx=drive?0:ax[1][0],ry=drive?0:ax[1][1],side=Math.abs(rx)>Math.abs(ry);
  if(SET.turn===0){if(side&&Math.abs(rx)>.25)turn(-rx*I.dt*2.2);}else if(side&&Math.abs(rx)>.7&&!snapped){snapped=true;turn(-Math.sign(rx)*SET.turn*Math.PI/180);}
  if(!side&&Math.abs(ry)>.7&&!snapped&&!P.ent&&!M.open&&T.tool==='build'&&!(one&&P.wetT<.3)){snapped=true;T.block=PALETTE[(PALETTE.indexOf(T.block)+Math.sign(ry)+PALETTE.length)%PALETTE.length];pulse(.3,15);snd(600,700,.04,.06);}
  if(Math.abs(rx)<.4&&Math.abs(ry)<.4)snapped=false;
  // In menus and the lobby either hand can point: the last one to press a button takes over.
  if(one)I.ph=hm;else{if(d('t0')||d('a0'))I.ph=0;if(d('t1')||d('a1'))I.ph=1;if((M.open||G.hub)&&I.ph===0){I.fire=b.t0;I.fireD=d('t0');I.useD=false;}}
  I.hand=one||M.open||G.hub?I.ph??1:1;I.o=P.hands[I.hand].p;I.q=P.hands[I.hand].q;I.d=qrot(I.q,[0,0,-1]);old=b;}
function turn(a){P.yaw+=a;P.R=sub(P.head,rotY(headLocal,P.yaw));P.hands.forEach((h,i)=>{h.p=add(P.head,rotY(sub(h.p,P.head),a));h.prev=rotY(h.prev,a);h.last=null;if(handSolid(h.p))h.p=P.head.slice();});P.headQ=qmul(qYaw(P.yaw),headLocalQ);}

// ---------- update ----------
// First-run guide: one step at a time, each ends when the player has done it.
const TUT={vr:[['Push the ground down and sweep back to move',()=>P.trav>8],['Press a hand on a wall or trunk and pull down to climb',()=>P.hands.some(h=>h.touch)&&P.head[1]-groundBelow()>2.6],['Right trigger places a block, right grip breaks one',()=>G.did.placed],['Press X or A to open the menu',()=>G.did.menu]],
  one:[['Push the ground down and sweep back to move. One hand is enough.',()=>P.trav>8],['Press your hand on a wall and pull down. Let go and you hang on while you reach higher',()=>P.hands.some(h=>h.touch)&&P.head[1]-groundBelow()>2.6],['Trigger places a block, grip breaks one',()=>G.did.placed],['Press the lower button to open the menu',()=>G.did.menu]],
  flat:[['Walk with WASD and jump with Space',()=>P.trav>8],['Left click places a block, right click breaks one',()=>G.did.placed],['Press Tab to open the menu',()=>G.did.menu]]};
function groundBelow(){let y=Math.floor(P.head[1]);const x=Math.floor(P.head[0]),z=Math.floor(P.head[2]);while(y>0&&!getSolid(x,y,z))y--;return y+1;}
function guide(){if(P.tut===undefined)P.tut=store.get('tut',0);const l=ONE()?TUT.one:xr?TUT.vr:TUT.flat;G.tip='';if(G.hub&&P.tut>=(xr?2:1)){G.tip=xr?'Poke the computer, or point and pull the trigger, to pick a world':'Look at the computer and click to pick a world';return;}if(P.tut>=9)return;if(P.tut<l.length&&l[P.tut][1]()){P.tut++;snd(600,1200,.25,.1);}if(P.tut>=l.length){P.tut=9;store.set('tut',9);G.goalT=now()+3;toast('You know the basics. Your goals show you what to do next.');return;}G.tip=l[P.tut][0];}
const Q={far:130,t:0,ema:0,slow:0};
// If the headset cannot keep up, shorten the view a little instead of dropping frames.
function quality(t){const d=t-Q.t;Q.t=t;if(d<=0||d>100)return;Q.ema=Q.ema?Q.ema*.95+d*.05:d;const goal=1000/(xr.frameRate||72);Q.slow=Q.ema>goal*1.2?Q.slow+1:Math.max(0,Q.slow-2);if(Q.slow>90){Q.slow=0;if(Q.far>66)Q.far-=12;else Q.tex=0;}}
let lastLand=0,passT=0;
function update(dt){remesh(xr?2.5:4,P.head);
  if(P.tele){P.head=P.tele;P.tele=null;P.R=sub(P.head,rotY(headLocal,P.yaw));P.hands.forEach(h=>{h.p=P.head.slice();h.touch=false;});}
  if(M.open&&xr){const c=menuPos(),q=rotY(sub(I.o,c),-M.yaw),d=rotY(I.d,-M.yaw),t=-q[2]/(d[2]||1e-6),x=q[0]+d[0]*t,y=q[1]+d[1]*t;M.cur=t>0&&Math.abs(x)<.56&&Math.abs(y)<.4275?[(x/1.1+.5)*1024,(.5-y/.855)*796]:null;M.hit=M.cur?add(I.o,mul(I.d,t)):null;M.dirty=true;if(I.fireD)clickMenu();I.fire=I.alt=I.fireD=false;}
  if(M.open&&(M.dirty||now()-M.at>(M.page==='Voice'||M.type?.2:1)))drawMenu();
  for(const e of G.ents.values()){if(P.ent===e&&e.seats[0]===G.id)pilot(e,dt);else{const k=1-Math.exp(-10*dt);for(let i=0;i<6;i++)e.p[i]=i===3?e.p[3]+angDiff(e.tp[3],e.p[3])*k:mix(e.p[i],e.tp[i],k);}}
  if(!P.tele)carry();const h0=P.head;
  const e=P.ent;if(e){P.si=Math.max(0,e.seats.indexOf(G.id));const dy=angDiff(e.p[3],P.entYaw);P.entYaw=e.p[3];if(e.kind!=='artillery')P.yaw+=dy;const s=seatPos(e,Math.max(0,e.seats.indexOf(G.id)));
    if(xr){if(!P.sit)P.sit=headLocal.slice();P.R=sub(s,rotY(P.sit,P.yaw));P.head=add(P.R,rotY(headLocal,P.yaw));P.headQ=qmul(qYaw(P.yaw),headLocalQ);P.hands.forEach((h,i)=>{h.p=add(P.R,rotY(rawH[i],P.yaw));h.touch=false;});I.o=P.hands[I.hand??1].p;}else{P.head=s;P.ground=false;flatHands();I.o=P.head;}P.vel=[0,0,0];}
  else if(xr)stepArms(dt,headLocal,rawH);else stepWalk(dt);
  if(!P.ent&&(typeof ORB==='undefined'||P.head[1]<ORB-500)){P.head[0]=clamp(P.head[0],1,N-1);P.head[2]=clamp(P.head[2],1,N-1);if(xr)P.R=sub(P.head,rotY(headLocal,P.yaw));}
  findDeck();P.trav=(P.trav||0)+(P.ent?0:Math.hypot(P.head[0]-h0[0],P.head[2]-h0[2]));guide();
  {const sp=P.ent?Math.abs(P.ent.spd||0)+Math.abs(P.ent.tr||0)*7-1:len(P.vel)-5;P.vg=mix(P.vg||0,xr&&SET.vig?clamp(sp/7,0,.9):0,1-Math.exp(-6*dt));}
  if(G.hub)hubUse();else if(!M.open)useTools(dt);else T.cool=.25;stepShots(dt);stepUnits(dt);updateVoice(dt);goals();music(dt);
  if(now()-G.hurtAt>5)G.hp=Math.min(100,G.hp+8*dt);
  for(const p of G.players.values())if(p.s&&p.pose){const k=1-Math.exp(-14*dt);if(dist(p.s,p.pose)>12)p.s=p.pose.slice();for(let i=0;i<13;i++)p.s[i]=mix(p.s[i],p.pose[i],k);const l=Math.hypot(p.s[3],p.s[4],p.s[5],p.s[6])||1;for(let i=3;i<7;i++)p.s[i]/=l;p.s[13]=p.pose[13];}
  if(G.mode&&G.ids.includes(G.id)&&now()>passT)for(const p of G.players.values())if(p.id!==G.id&&p.s&&!G.ids.includes(p.id)){const b=[p.s[0],p.s[1]-.25,p.s[2]];if(xr?P.hands.some(h=>dist(h.p,b)<.55):dist(P.head,p.s)<1.3){send({t:'pass',to:p.id});passT=now()+.4;break;}}
  const o=landAt(P.head[0],P.head[2]);if(o.id!==lastLand){lastLand=o.id;if(!P.ent||P.head[1]<200)toast(o.say);}}

// ---------- drawing ----------
const Y0=[0,0,0,1];
// Tuffs: round, big-eared, ring-tailed critters with mittens and a glowing antenna
function drawTuff(p,q,hands,col,o){const y=Math.atan2(2*(q[3]*q[1]+q[0]*q[2]),1-2*(q[1]*q[1]+q[0]*q[0])),Q=qYaw(y),sp=o.spark?.55:0,c0=o.spark?[.45,1,.85]:col,light=lerp(col,[1,.95,.85],.65),at=v=>add(p,qrot(q,v)),bd=v=>add(p,rotY(v,y));let c=c0;
  put(SHAPE.ball,trs(at([0,0,0]),q,[.42,.38,.38]),c,sp);put(SHAPE.ball,trs(at([0,-.06,-.14]),q,[.26,.2,.16]),light,sp);for(const s of [-1,1]){put(SHAPE.ball,trs(at([s*.09,.04,-.165]),q,[.085,.11,.06]),[1,1,1],.3);put(SHAPE.ball,trs(at([s*.085,.04,-.192]),q,[.045,.065,.03]),[.1,.07,.18]);
    put(SHAPE.cone,trs(at([s*.2,.22,.02]),qmul(q,qRoll(-s*.6)),[.17,.34,.08]),c,sp);put(SHAPE.cone,trs(at([s*.2,.215,-.015]),qmul(q,qRoll(-s*.6)),[.09,.22,.06]),light,sp);}
  put(SHAPE.ball,trs(at([0,-.03,-.225]),q,[.05,.035,.03]),[.9,.4,.45]);put(SHAPE.tube,beam(at([0,.18,0]),at([0,.36,.05]),.012),[.3,.2,.4]);put(SHAPE.ball,trs(at([0,.38,.05]),q,.07),[1,.85,.4],1);
  put(SHAPE.ball,trs(bd([0,-.4,.04]),Q,[.4,.5,.36]),c,sp);put(SHAPE.ball,trs(bd([0,-.42,-.06]),Q,[.28,.36,.24]),light,sp);for(const s of [-1,1])put(SHAPE.ball,trs(bd([s*.12,-.64,-.04]),Q,[.16,.1,.24]),light,sp);
  if(o.mouth>.03)put(SHAPE.ball,trs(at([0,-.095,-.205]),q,[.06+.04*o.mouth,.02+.09*o.mouth,.05]),[.28,.1,.18]);
  let a=bd([0,-.5,.2]);for(let i=0;i<5;i++){const w=Math.sin(now()*2.2+i*.7)*.06*i,b=bd([w,-.5+i*i*.028,.2+i*.085]);put(SHAPE.ball,trs(b,Q,.13),i%2?light:c,sp);a=b;}
  if(o.fit)c=drawFit(p,q,o.fit,o.fn);drawHands(hands,q,c,light,sp,bd);}
function drawHands(hands,q,c,light,sp,bd){hands.forEach((h,i)=>{const s=i?1:-1;if(bd){const sh=bd([s*.17,-.26,0]),m=add(lerp(sh,h,.5),[0,-.06,0]);put(SHAPE.tube,beam(sh,m,.04),c,sp);put(SHAPE.tube,beam(m,h,.04),c,sp);}put(SHAPE.ball,trs(h,q,[.13,.1,.15]),light,sp);put(SHAPE.ball,trs(add(h,qrot(q,[-s*.06,.03,-.02])),q,.06),light,sp);});}
function drawGun(o,q,g){const at=v=>add(o,qrot(q,v)),s=GUN.barrel[g.barrel]||GUN.barrel.Stub,c=hex(g.color),dk=[.2,.17,.3],n=g.barrel==='Spinner'?3:Math.min(4,s.n);put(SHAPE.cube,trs(at([0,-.03,.03]),q,[.04,.12,.05]),dk);put(SHAPE.cube,trs(at([0,.045,-.03]),q,[.06,.07,.2]),c);
  put(SHAPE.ball,trs(at([0,.1,0]),q,g.core==='Colossal'?.13:g.core==='Heavy'?.1:g.core==='Rapid'||g.core==='Swift'?.05:.07),['Blast','Flame','Grenade','Rocket'].includes(g.ammo)?[1,.6,.3]:g.ammo==='Bouncer'?[.5,1,.6]:[.5,.9,1],1);for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.035;put(SHAPE.tube,beam(at([x,.05,-.12]),at([x,.05,-.12-s.len]),n>1?.013:.018),dk);}put(SHAPE.tube,beam(at([0,.05,-.1-s.len]),at([0,.05,-.14-s.len]),n>1?.055:.028),c);}
function buildScene(){solid=[];texd=[];for(const c of chunks.values())if(c.mesh&&c.mesh.n&&Math.hypot(c.mesh.box.c[0]-P.head[0],c.mesh.box.c[2]-P.head[2])<Q.far+11)solid.push({mesh:c.mesh,m:trs([0,0,0]),tint:[1,1,1],glow:0,block:1,alpha:1});
  put(SHAPE.sea,trs([0,WATERY,0]),[.36,.45,.78],0,2,.8);const t=worldT();
  for(const e of G.ents.values()){const q=e.kind==='artillery'?qYaw(e.p[3]):qmul(qmul(qYaw(e.p[3]),qPitch(e.p[4])),qRoll(e.p[5])),m=trs(sub(e.p,qrot(q,[.5,.5,.5])),q);solid.push({mesh:e.mesh,m,tint:[1,1,1],glow:0,block:1,alpha:1});if(dist(e.p,P.head)>90)continue;
    const d=e.kind==='artillery'?aimOf(e):qrot(q,[0,0,-1]);if(!e.m)for(const c of e.cannons){const a=add(e.p,qrot(q,c));put(SHAPE.tube,beam(a,add(a,mul(d,1.25)),.2),[.22,.24,.34]);put(SHAPE.tube,beam(add(a,mul(d,1.15)),add(a,mul(d,1.32)),.26),[.75,.55,.25]);}
    if(e.hp<e.max&&dist(e.p,P.head)<50)putTex(label(`${e.hp} / ${e.max}`),trs(add(e.p,[0,3.4,0]),P.headQ,[2.4,.45,1]));}
  for(const p of G.players.values())if(p.id!==G.id&&p.s){const s=p.s,h=[s.slice(7,10),s.slice(10,13)],q=s.slice(3,7);drawTuff(s.slice(0,3),q,h,hex(p.color),{fit:p.fit,fn:fitNat(p),spark:G.mode&&G.ids.includes(p.id),mouth:VO.muted.has(p.name)?0:mouthOf(p.id)});{const t=VO.muted.has(p.name)?0:mouthOf(p.id);if(t>.04)for(let k=-1;k<=1;k++)put(SHAPE.ball,trs(add(s,add([0,.93,0],qrot(P.headQ,[k*.09,0,0]))),P.headQ,[.05,.06+t*(.2+.1*Math.sin(now()*17+k*2)),.05]),[.4,1,.8],1);}if(s[13]===1||s[13]===3)drawGun(h[s[13]===3?0:1],q,{barrel:'Stub',core:'Steady',ammo:'Bolt',color:p.color});const n=nation(p.spy||p.nat);putTex(label((p.rk>0&&typeof MRANK!=='undefined'?MRANK[p.rk].a+' ':'')+p.name+(n?' of '+n.name:'')),trs(add(s,[0,.72,0]),P.headQ,[1.1,.206,1]));}
  for(const v of G.villages){const c=[v.x+.5,v.y,v.z+.5],d=dist(c,P.head);if(d<60){putTex(label(v.name+(v.ct?', '+CTN[v.ct].toLowerCase():'')+(v.sp?', divided':'')+(v.raid===1?" (raid!)":"")),trs(add(c,[0,4.6,0]),P.headQ,[3.4,.64,1]));}}
  drawUnits();drawLife();drawHQ();if(!G.hub){drawFront();drawTalk();drawDebts();drawRealm();drawSupply();drawCuffs();}
  for(const n of G.nations)for(const c of n.claims){const y=Math.max(groundY(c[0],c[1]),SEA),b=[c[0]+.5,y,c[1]+.5];if(dist(b,P.head)>110)continue;put(SHAPE.tube,beam(b,add(b,[0,6,0]),.07),[.9,.8,.65]);put(SHAPE.ball,trs(add(b,[0,6.1,0]),Y0,.3),[1,.85,.4],.6);putTex(flagTex(n),trs(add(b,[1.25,5.1,Math.sin(t*2)*.08]),qYaw(Math.sin(t*1.6)*.18),[2.4,1.6,1]));
    for(const sx of [-1,1])for(const sz of [-1,1]){const x=clamp(c[0]+sx*CLAIM,0,N-1),z=clamp(c[1]+sz*CLAIM,0,N-1),g=Math.max(groundY(x,z),SEA);put(SHAPE.cube,trs([x+.5,g+.7,z+.5],Y0,[.2,1.4,.2]),hex(n.c1),.35);}}
  for(const s of G.shots)put(SHAPE.ball,trs(s.p,Y0,s.z*2),hex(s.c),1);for(const p of G.parts)put(SHAPE.cube,trs(p.p,Y0,p.z*clamp(p.l*3,0,1)),p.c,p.g);
  if(G.hub)drawHub();
  // own hands, tool and pointer
  const col=hex(me().color||'#ff9966'),light=lerp(col,[1,.95,.85],.65);if(xr)P.hands.forEach((h,i)=>drawHands(i?[h.p,h.p].slice(1):[h.p],h.q,col,light,0,null));else if(!P.ent)drawHands([P.hands[0].p],P.headQ,col,light,0,null);
  const show=!G.hub&&(!P.ent||P.ent.seats[0]!==G.id);if(show&&!M.open){const o=xr?add(P.hands[HM()].p,qrot(I.q,[0,.02,-.04])):add(P.head,qrot(P.headQ,[.24,-.2,-.45]));if(!xr)put(SHAPE.ball,trs(add(o,qrot(P.headQ,[.02,-.07,.06])),P.headQ,[.1,.09,.13]),light);
    if(T.tool==='gun'){const k=clamp(1-(now()-(T.kick||-9))/.13,0,1),r=T.rl>now()?Math.sin(clamp((T.rl-now())/1.4,0,1)*Math.PI):0,q=qmul(I.q,qPitch(k*.14-r*.9)),p=add(o,qrot(I.q,[0,k*.012-r*.05,k*.07]));drawGun(p,q,T.gun);if(k>.45){const b=add(p,qrot(q,[0,.05,-.2-(GUN.barrel[T.gun.barrel]||GUN.barrel.Stub).len]));put(SHAPE.ball2,trs(b,q,[.12*k,.12*k,.22*k]),[1,.85,.45],1);}}else if(T.tool==='build'){const c=blockCol[T.block][1];put(SHAPE.cube,trs(add(o,qrot(I.q,[0,.02,-.07])),qmul(I.q,qYaw(.6)),.1),c.slice(0,3),c[3]===true?1:0);}else{put(SHAPE.tube,beam(o,add(o,qrot(I.q,[0,0,-.25])),.02),[.7,.5,.2]);put(SHAPE.ball,trs(add(o,qrot(I.q,[0,0,-.28])),I.q,.09),[1,.85,.4],1);}}
  if(G.aim&&!M.open){const a=G.aim.c;put(SHAPE.cube,trs(add(a,[.5,.5,.5]),Y0,1.03),T.tool==='launch'?[1,.85,.3]:[1,1,1],1,0,.22);if(xr)put(SHAPE.tube,beam(I.o,add(I.o,mul(I.d,G.aim.t)),.004),[1,.95,.8],1,0,.6);}
  const e=P.ent;if(e&&e.seats[0]===G.id&&e.cannons.length){const k=KIND[e.kind];let p=muzzle(e,e.cannons[0]),v=add(mul(aimOf(e),k.v),mul(fwd(e.p[3]),e.spd));for(let i=0;i<34;i++){v=add(v,[0,-k.g*.09,0]);p=add(p,mul(v,.09));if(p[1]<WATERY||getSolid(...p.map(Math.floor)))break;put(SHAPE.ball,trs(p,Y0,.14+i*.012),[1,.8,.4],1);}put(SHAPE.ball,trs(p,Y0,1),[1,.45,.35],1,0,.5);}
  {const at=trs(add(P.head,qrot(P.headQ,[0,0,-.4])),P.headQ,[3,3,1]),hu=1-(now()-G.hurtAt)/.6;if(P.vg>.02)putTex(RIM[0],at,true,P.vg);if(hu>0)putTex(RIM[1],at,true,hu*.7);drawOver(at);}
  if(xr){if(M.open){putTex(M.tex,trs(menuPos(),qYaw(M.yaw),[1.1,.855,1]),true);if(M.hit){solid.push({mesh:SHAPE.tube,m:beam(I.o,M.hit,.004),tint:[1,.5,.4],glow:1,block:0,alpha:1});}}drawHud();putTex(HUD,trs(add(P.head,qrot(P.headQ,[0,-.3,-.95])),P.headQ,[.62,.155,1]),true,M.open?0:1);}
  else{flatHud();const h=hudText();if(h!==hudKey){hudKey=h;$('hud').textContent=h;}$('toast').hidden=now()>G.toastT;}}
const RIM=['10,6,20','220,40,50'].map(c=>{const t=makeTex(512,512),r=t.g.createRadialGradient(256,256,44,256,256,105);r.addColorStop(0,`rgba(${c},0)`);r.addColorStop(1,`rgba(${c},1)`);t.g.fillStyle=r;t.g.fillRect(0,0,512,512);t.up();return t;});
const HUD=makeTex(1024,256);let hudKey='';
function hudText(){const e=P.ent,n=myNation();let s='';if(G.hub){s='Lobby   '+ME.name;if(VO.ready)s+=VO.live?'   Mic on':'   Mic muted';if(!xr)s+='\n'+G.tip;return s;}if(e)s=`${e.kind[0].toUpperCase()+e.kind.slice(1)} ${e.hp}/${e.max}`+(e.kind==='plane'&&e.seats[0]===G.id?`   Throttle ${Math.round((e.thr||0)*100)}%`:'');else s=T.tool==='gun'?xr?T.rl>now()?'Reloading':`Gun ${T.mag??gunStats(T.gun).mag}`:'Gun':T.tool==='launch'?'Launch as '+T.kind:'Building: '+BLOCK[T.block][0];
  const hl=xr?`   Health ${Math.round(G.hp)}`:"";s+=hl;{const a=armyText()||jailText()||frontText()||jobText();if(a)s=a+hl;}{const o=myOut();if(o)s+=`   ${Math.floor(o.g)} glint, gang of ${o.n}, bounty ${o.inf*3}`;}if(n)s+=`   ${n.name} ${n.gold} glint`;if(G.mode)s+=G.ids.includes(G.id)?'   You have the spark!':'   Dodge the spark';if(VO.ready)s+=VO.live?(VO.talk?'   Talking: ':'   Mic on: ')+CH[VO.ch]:'   Mic muted';if(!xr)s+='\n'+(G.tip||'E use and talk   Tab menu   1 build   2 gun   R reload   V microphone');return s;}
function drawHud(){const gq=!G.hub&&!G.tip&&(now()-(G.goalT||0)<14||M.open)&&goalNow(),tip=G.tip||(gq?"Goal: "+gq[2]:""),show=now()<G.toastT||!!tip,msg=now()<G.toastT?G.toast:tip,k=hudText()+show+msg;if(k===hudKey)return;hudKey=k;const g=HUD.g;g.clearRect(0,0,1024,256);const line=(s,y,z,bg)=>{g.font=`650 ${z}px system-ui,sans-serif`;const w=Math.min(1000,g.measureText(s).width+50);g.fillStyle=bg;g.beginPath();g.roundRect(512-w/2,y-38,w,76,24);g.fill();g.fillStyle='#fff6e6';g.textAlign='center';g.textBaseline='middle';g.fillText(s,512,y,960);};if(show)line(msg,60,40,'rgba(22,29,48,.92)');line(hudText(),200,32,'rgba(22,29,48,.66)');HUD.up();}
const env=()=>{const s=skyAt(G.hub?366:worldT(),Q.far);s.time=worldT();s.tex=xr&&SET.gfx==='auto'?Q.tex??1:1;s.shadow=SET.gfx==='high'||SET.gfx!=='low'&&!xr;return s;};

// ---------- loops ----------
let last=0;const tick=t=>{const dt=clamp((t-last)/1000,.001,.05);last=t;return dt;};
const gfx=()=>typeof SET==='undefined'?'auto':SET.gfx;
function flat(t){if(xr)return;requestAnimationFrame(flat);Q.far=gfx()==='low'?110:170;const r=Math.min(devicePixelRatio,2),w=Math.round(innerWidth*r),h=Math.round(innerHeight*r);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}const dt=tick(t);if(!G.joined){P.yaw=t/9000;P.head=add([MID,32,MID],mul(fwd(P.yaw),-34));P.headQ=qmul(qYaw(P.yaw),qPitch(-.25));remesh(10,P.head);}else{readFlat();update(dt);P.headQ=qmul(qYaw(P.yaw),qPitch(P.pitch));}
  if(G.joined)buildScene();else{solid=[];texd=[];for(const c of chunks.values())if(c.mesh&&c.mesh.n)put(c.mesh,trs([0,0,0]),[1,1,1],0,1);put(SHAPE.sea,trs([0,WATERY,0]),[.36,.45,.78],0,2,.8);}
  render([{x:0,y:0,w,h,proj:persp(1.22,w/h,.05,G.far||260),view:invRigid(trs(P.head,P.headQ)),eye:P.head}],null,G.joined?env():{...skyAt(70+t/1000),shadow:gfx()!=='low'});}
function vrFrame(t,fr){if(!xr)return;xr.requestAnimationFrame(vrFrame);const pose=fr.getViewerPose(ref);if(!pose)return;quality(t);const dt=I.dt=tick(t);readVR(fr,pose);if(G.joined)update(dt);buildScene();const rig=invRigid(trs(P.R,qYaw(P.yaw)));
  render(pose.views.map(v=>{const p=xrLayer.getViewport(v);return {x:p.x,y:p.y,w:p.width,h:p.height,proj:v.projectionMatrix,view:mmul(v.transform.inverse.matrix,rig),eye:P.head};}),xrLayer.framebuffer,env());}

// ---------- start ----------
let vrOK=false;function setVRButton(){$('vr2').hidden=!vrOK||!!xr||!G.joined;$('hud').hidden=$('dot').hidden=!G.joined||!!xr;}
generate(7);requestAnimationFrame(flat);
