'use strict';
// The cove: a small island you land on after pressing Play, with a computer for choosing
// a name, a fur colour and a world. Nothing here is sent to other players.
const ME={name:store.get('name','')||'Tuff'+(100+Math.floor(Math.random()*900)),color:store.get('color','#ff9966')};
const C={page:'Play',code:'',name:ME.name,msg:'',list:[],online:0,cur:null,btn:[],dirty:true,at:0,kb:false,poke:[false,false],ask:'',
  recent:store.get('codes',[]),tex:makeTex(1200,750),pos:[96.5,15.15,90.22],w:2.4,h:1.5,polled:0};
store.set('name',ME.name);

function buildCove(){if(vox.length===N*N*H)vox.fill(0);else vox=new Uint8Array(N*N*H);const F=13,set=(x,y,z,b)=>{if(inW(x,y,z))vox[key(x,y,z)]=b;};
  for(let x=70;x<124;x++)for(let z=70;z<124;z++){const a=x-96,b=z-96,d=Math.hypot(a,b)+Math.sin(Math.atan2(b,a)*5)*1.3;if(d>23)continue;const h=d<15?F:F-Math.ceil((d-15)/2.2);
    for(let y=0;y<=h;y++)set(x,y,z,y===0?17:y<h-1?3:h<F?4:y===h?1:2);if(Math.hypot(a,b)<5.2||(Math.abs(a)<2&&b<0&&b>-8))set(x,F,z,(x+z)&1?4:10);}
  // a half ring of sail-topped pillars behind the computer
  for(let i=0;i<9;i++){const t=Math.PI*(1.06+i*.11),x=Math.round(96+Math.cos(t)*11),z=Math.round(96+Math.sin(t)*11),T=4+Math.round(3*Math.sin(Math.PI*i/8));for(let y=1;y<=T;y++)set(x,F+y,z,10);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(Math.abs(a)+Math.abs(b)<2)set(x+a,F+T+1,z+b,[19,21,22,20][i%4]);set(x,F+T+2,z,12);}
  for(const x of [95,96,97])for(const y of [1,2])set(x,F+y,89,8);set(99,F+1,90,10);
  // things to practise on: a climbing spindle, lantern trees and stepping planks
  for(let y=1;y<13;y++){for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]])set(107+a,F+y,97+b,3);if(y%3===2)set(106,F+y,97+(y&1),5);}for(let a=-1;a<3;a++)for(let b=-1;b<3;b++)set(107+a,F+13,97+b,1);set(107,F+14,97,12);
  for(const [x,z,T] of [[86,101,6],[101,107,7],[85,90,5]]){for(let y=1;y<=T;y++)set(x,F+y,z,5);for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)if(Math.hypot(a,b)<3.3)set(x+a,F+T+(Math.hypot(a,b)<2.2?1:0),z+b,6);set(x+2,F+T-1,z,12);}
  for(let i=0;i<5;i++)for(const a of [0,1])for(const b of [0,1])set(90+i*3+a,F+3+i,103+b+(i&1)*2,7);
  // a mosaic plaza with lamp posts, a hedge ring with four openings, and flower beds
  for(let x=86;x<107;x++)for(let z=86;z<107;z++){const a=x-96,b=z-96,d=Math.hypot(a,b);if(d>=5.2&&d<9.5)set(x,F,z,d<6.2||d>8.5?3:((Math.round(Math.atan2(b,a)*4)+16)&1)?7:25);}
  for(let i=0;i<8;i++){const t=i*Math.PI/4+Math.PI/8,x=Math.round(96+Math.cos(t)*9),z=Math.round(96+Math.sin(t)*9);for(let y=1;y<=3;y++)set(x,F+y,z,5);set(x,F+4,z,12);}
  for(let k=0;k<360;k++){const t=k*Math.PI/180,x=Math.round(96+Math.cos(t)*14.5),z=Math.round(96+Math.sin(t)*14.5),q=((k%90)+90)%90;if(q<12||q>78)continue;set(x,F+1,z,(k%30)<2?12:6);}
  for(let x=80;x<113;x++)for(let z=80;z<113;z++){const d=Math.hypot(x-96,z-96),r=(x*73856093^z*19349663)>>>0;if(d>10&&d<14&&r%23===0&&!vox[key(x,F+1,z)])set(x,F+1,z,[19,21,24,11,22][r%5]);}
  // a practice pool: swim to the steps in the corner to climb out
  for(let x=105;x<=111;x++)for(let z=100;z<=106;z++){const rim=x===105||x===111||z===100||z===106;for(let y=8;y<=F+2;y++)set(x,y,z,0);if(rim){for(let y=8;y<=F;y++)set(x,y,z,y===F?3:17);}else set(x,8,z,4);}
  for(let i=0;i<4;i++)for(const z of [101,102])set(106+i,12-i,z,7);
  findLamps();}

function enterHub(){if(ws&&ws.readyState===1)send({t:'hub'});G.hub=true;G.joined=true;G.room='';G.id=0;G.mode='';G.ids=[];G.nations=[];G.villages=[];G.shots=[];for(const id of [...VO.peers.keys()])dropPeer(id);G.players.clear();for(const e of G.ents.values())freeMesh(e.mesh);G.ents.clear();G.units.clear();G.cap=null;
  addPlayer({id:0,name:ME.name,color:ME.color,nat:0});P.ent=P.deck=P.sit=null;M.open=false;M.tex.c.hidden=true;C.page='Play';C.msg='';C.ask='';C.polled=0;C.dirty=true;G.toastT=0;buildCove();respawn();P.yaw=0;P.pitch=0;remesh(500,P.tele);
  $('start').hidden=true;$('hud').hidden=$('dot').hidden=false;$('toast').hidden=true;setVRButton();hudKey='';}

// ---------- joining ----------
const hello=o=>send({t:'hello',name:ME.name,color:ME.color,uid,opus:VO.opus,...o});
function join(o){if(!ws||ws.readyState!==1){C.msg='The game server is not answering. Is its window open on the PC?';C.dirty=true;return;}C.ask='';C.msg='Joining...';C.dirty=true;hello(o);}
const joinPublic=room=>join({pub:true,room:room||''});
const joinCode=(code,create)=>{code=code.toUpperCase().trim();if(code.length<3){C.msg='A code has at least 3 letters or numbers.';C.dirty=true;return;}C.code=code;join({pub:false,room:code,create:!!create});};
const newCode=()=>{const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789';return [...crypto.getRandomValues(new Uint8Array(5))].map(b=>a[b%a.length]).join('');};
function remember(code){C.recent=[code,...C.recent.filter(c=>c!==code)].slice(0,4);store.set('codes',C.recent);}
NET.lobbies=m=>{C.list=m.list;C.online=m.online;C.dirty=true;};
NET.nocode=m=>{C.ask=m.code.toUpperCase();C.msg='No world uses the code '+C.ask+'.';C.dirty=true;};

// ---------- the computer ----------
const FUR=[];for(const [s,l] of [[.85,.72],[.75,.56],[.6,.4]])for(let h=0;h<12;h++)FUR.push(hsl(h/12,s,l));for(let i=0;i<12;i++)FUR.push(hsl(.07,i<6?.35:.02,.15+(i%6)*.15));
function hsl(h,s,l){const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};return '#'+f(0)+f(8)+f(4);}
function drawComputer(){const g=C.tex.g;C.btn=[];C.dirty=false;C.at=now();{const bg=g.createLinearGradient(0,0,1200,750);bg.addColorStop(0,'#1c2d48');bg.addColorStop(1,'#0f1828');g.fillStyle=bg;g.fillRect(0,0,1200,750);const gl=g.createRadialGradient(1100,0,10,1100,0,700);gl.addColorStop(0,'#ffb48f2a');gl.addColorStop(1,'#ffb48f00');g.fillStyle=gl;g.fillRect(0,0,1200,750);}
  const text=(s,x,y,z=30,w=600,c='#e9f6ee',max=860)=>{g.font=`${w} ${z}px system-ui,"Segoe UI",sans-serif`;g.fillStyle=c;g.textAlign='left';g.textBaseline='middle';g.fillText(s,x,y,max);};
  const btn=(s,x,y,w,h,fn,o={})=>{const hot=C.cur&&C.cur[0]>=x&&C.cur[0]<=x+w&&C.cur[1]>=y&&C.cur[1]<=y+h;C.btn.push({x,y,w,h,fn});g.save();g.shadowColor='#0009';g.shadowBlur=14;g.shadowOffsetY=4;g.fillStyle=o.bg||(o.on?'#59d6b4':'#2f4668');g.beginPath();g.roundRect(x,y,w,h,16);g.fill();g.restore();{const sh=g.createLinearGradient(0,y,0,y+h);sh.addColorStop(0,'#ffffff30');sh.addColorStop(.5,'#ffffff08');sh.addColorStop(1,'#00000026');g.fillStyle=sh;g.fill();g.lineWidth=1.5;g.strokeStyle='#ffffff24';g.stroke();}if(hot||o.ring){g.lineWidth=6;g.strokeStyle=hot?'#ffd76a':'#fff';g.stroke();}
    if(s){g.font=`700 ${o.z||30}px system-ui,"Segoe UI",sans-serif`;g.fillStyle=o.bg||o.on?'#17253a':'#e9f6ee';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x+w/2,y+h/2+1,w-16);}};
  const keys=(y,put,del)=>['1234567890','QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].forEach((r,j)=>{const x0=300+(870-r.length*87)/2;[...r].forEach((c,i)=>btn(c,x0+i*87,y+j*78,80,70,()=>{C.kb=true;put(c);},{z:34}));if(j===3){btn('Del',x0+r.length*87,y+j*78,112,70,del,{z:26});}});
  {const sb=g.createLinearGradient(0,0,0,750);sb.addColorStop(0,'#26395c');sb.addColorStop(1,'#172540');g.fillStyle=sb;g.fillRect(0,0,270,750);g.fillStyle='#ffd76a';g.fillRect(268,0,2,750);}text('Swingstead',28,58,40,800,'#ffd76a',220);['Play','Private','Name','Look'].forEach((p,i)=>btn(p,24,112+i*100,222,84,()=>{C.page=p;C.msg='';C.ask='';C.kb=false;C.name=ME.name;},{on:C.page===p,z:34}));
  const up=ws&&ws.readyState===1;g.fillStyle=up?'#59d6b4':'#ff7d66';g.beginPath();g.arc(42,700,10,0,7);g.fill();text(P2P?'Ready':up?C.online+' playing now':'Server offline',64,700,25,600,'#b9cbd6',190);const say=(y=700)=>{if(C.msg)text(C.msg,310,y,27,600,'#ffd76a');};
  if(C.page==='Play'){text('Public lobbies',310,62,42,800);text('Play with whoever is here. Nations only fight if they are at war.',310,112,26,500,'#b9cbd6');btn('Join a public lobby',310,146,850,116,()=>joinPublic(),{bg:'#ff9d7a',z:44});
    C.list.slice(0,5).forEach((l,i)=>{const y=290+i*76;text('Public '+l.n,320,y+33,31);text(`${l.players} of ${l.max} players`,560,y+33,27,500,'#b9cbd6');btn(l.players>=l.max?'Full':'Join',960,y,200,66,()=>{if(l.players<l.max)joinPublic(l.code);});});if(!C.list.length)text(P2P?'You join others if a lobby has space, or open a new one.':'No lobby is open yet. Join to start the first one.',320,326,28,500,'#b9cbd6');say();}
  if(C.page==='Private'){text('Private worlds',310,62,42,800);g.fillStyle='#0f1a2b';g.beginPath();g.roundRect(310,100,400,90,14);g.fill();text(C.code?C.code+(C.kb&&Math.floor(now()*2)%2?'|':''):'Enter a code',334,147,C.code?50:34,800,C.code?'#fff':'#6f879a',360);btn('Join',726,100,160,90,()=>joinCode(C.code),{bg:'#ff9d7a',z:34});btn('Make a new one',902,100,262,90,()=>joinCode(newCode(),true),{z:30});
    if(C.ask)btn('Make a world with this code',310,208,470,62,()=>joinCode(C.ask,true),{bg:'#ffd76a',z:27});else C.recent.forEach((c,i)=>btn(c,310+i*216,208,204,62,()=>joinCode(c),{z:28}));if(!C.ask&&!C.recent.length)text('Friends who type the same code land in the same world.',310,238,26,500,'#b9cbd6');
    keys(294,c=>{if(C.code.length<12)C.code+=c;},()=>{C.code=C.code.slice(0,-1);});say(655);}
  if(C.page==='Name'){text('Your name',310,62,42,800);g.fillStyle='#0f1a2b';g.beginPath();g.roundRect(310,100,600,90,14);g.fill();text(C.name+(C.kb&&Math.floor(now()*2)%2?'|':''),334,147,48,800,'#fff',560);btn('Save',926,100,238,90,()=>{const n=C.name.trim();if(!n){C.msg='Type a name first.';return;}ME.name=n;store.set('name',n);G.players.get(0).name=n;C.kb=false;C.msg='Saved. Others will see you as '+n+'.';},{bg:'#ff9d7a',z:34});
    keys(294,c=>{if(C.name.length<16)C.name+=C.name===''||C.name.endsWith(' ')?c:c.toLowerCase();},()=>{C.name=C.name.slice(0,-1);});btn('Space',310,208,300,62,()=>{if(C.name&&C.name.length<16)C.name+=' ';},{z:27});btn('Clear',626,208,200,62,()=>{C.name='';},{z:27});say(655);}
  if(C.page==='Look'){text('Fur colour',310,62,42,800);text('The figure beside this computer shows how you look.',310,112,26,500,'#b9cbd6');FUR.forEach((c,i)=>btn('',310+i%12*71,150+Math.floor(i/12)*104,62,94,()=>{ME.color=c;store.set('color',c);G.players.get(0).color=c;},{bg:c,ring:ME.color===c}));
text('Saved as you choose.',310,610,25,500,'#b9cbd6');}
  C.tex.up();}
function clickComputer(at){const b=C.btn.find(b=>at[0]>=b.x&&at[0]<=b.x+b.w&&at[1]>=b.y&&at[1]<=b.y+b.h);if(!b)return;snd(660,880,.06,.1);pulse(.5,25);b.fn();C.dirty=true;}

// Point and pull the trigger, or reach out and poke the screen with either hand.
function hubUse(){if(now()-C.polled>3&&ws&&ws.readyState===1){C.polled=now();send({t:'lobbies'});}
  const p=C.pos,uv=q=>{const x=(q[0]-p[0])/C.w+.5,y=.5-(q[1]-p[1])/C.h;return x>=0&&x<=1&&y>=0&&y<=1?[x*1200,y*750]:null;},old=C.cur;C.cur=null;C.hit=null;
  if(!M.open){const t=(p[2]-I.o[2])/(I.d[2]||1e-6);if(t>0&&t<9&&I.d[2]<0){const q=add(I.o,mul(I.d,t));C.cur=uv(q);if(C.cur)C.hit=q;}
    if(xr)P.hands.forEach((h,i)=>{const dz=h.p[2]-p[2],at=uv(h.p);if(at&&dz<.16&&dz>-.2){C.cur=at;C.hit=null;}if(!at||dz>.075)C.poke[i]=false;else if(dz<.045&&!C.poke[i]){C.poke[i]=true;pulse(.7,30,i);clickComputer(at);}});
    if(I.fireD&&C.hit)clickComputer(C.cur);}
  if(!C.cur)C.kb=false;if(C.cur||old)C.dirty=true;if(C.dirty||now()-C.at>1)drawComputer();}
// A real keyboard also types, once a key or field on the screen has been clicked.
addEventListener('keydown',e=>{if(!G.hub||!C.kb||M.open||xr)return;const f=C.page==='Private'?'code':C.page==='Name'?'name':'';if(!f||e.code==='Tab')return;
  if(/^[a-z0-9]$/i.test(e.key)||(e.key===' '&&f==='name')){if(C[f].length<(f==='code'?12:16))C[f]+=f==='code'?e.key.toUpperCase():e.key;}else if(e.key==='Backspace')C[f]=C[f].slice(0,-1);else if(e.key==='Enter'){const b=C.btn.find(b=>b.y===100);if(b)b.fn();}else return;e.preventDefault();e.stopImmediatePropagation();C.dirty=true;},true);

function drawHub(){const p=C.pos,brass=[.78,.58,.28],dk=[.2,.22,.34];putTex(C.tex,trs(p,Y0,[C.w,C.h,1]));put(SHAPE.cube,trs(add(p,[0,0,-.13]),Y0,[C.w+.18,C.h+.18,.2]),dk);
  for(const s of [-1,1]){put(SHAPE.tube,beam(add(p,[s*(C.w/2+.06),-.95,-.04]),add(p,[s*(C.w/2+.06),.86,-.04]),.06),brass);put(SHAPE.ball,trs(add(p,[s*(C.w/2+.06),.93,-.04]),Y0,.2),[1,.85,.45],1);}
  for(const s of [-1,1])put(SHAPE.tube,beam(add(p,[-C.w/2-.06,s*.8,-.04]),add(p,[C.w/2+.06,s*.8,-.04]),.04),brass);const t=now();put(SHAPE.tube,beam(add(p,[.7,.8,-.2]),add(p,[.7,1.6,-.2]),.03),brass);const q=qmul(qYaw(t*.5),qPitch(-.9));put(SHAPE.cone,trs(add(p,[.7,1.7,-.2]),q,[.6,.16,.6]),[.92,.88,.8]);put(SHAPE.ball,trs(add(add(p,[.7,1.7,-.2]),qrot(q,[0,.16,0])),Y0,.09),[.35,1,.8],1);
  const h=[99.5,15.72+Math.sin(t*1.6)*.015,90.5],w=Math.sin(t*3)*.1;drawTuff(h,qYaw(Math.PI),[add(h,[.42,-.12+w,.3]),add(h,[-.4,-.35,.3])],hex(ME.color),{});putTex(label(ME.name),trs(add(h,[0,.72,0]),Y0,[1.1,.206,1]));
  if(xr&&C.hit)put(SHAPE.tube,beam(I.o,C.hit,.005),[1,.84,.42],1);if(C.hit)put(SHAPE.ball,trs(C.hit,Y0,.03),[1,.84,.42],1);}

// ---------- main menu ----------
function setMain(){const b=$('play');b.disabled=false;b.textContent=vrOK?'Play in VR':'Play';$('flat').hidden=!vrOK;}
async function begin(vr){startAudio();$('err').textContent='';if(vr)try{await enterVR();}catch(x){$('err').textContent=x.message;return;}enterHub();}
$('play').onclick=()=>begin(vrOK);$('flat').onclick=()=>begin(false);$('mic').onclick=()=>{if(VO.live)micOff();else micOn().catch(e=>$('err').textContent=e.message);};$('vr2').onclick=()=>enterVR().catch(e=>toast(e.message));
$('direct').hidden=!P2P;setMain();navigator.xr?.isSessionSupported?.('immersive-vr').then(ok=>{vrOK=ok;setMain();}).catch(()=>{});connect();
