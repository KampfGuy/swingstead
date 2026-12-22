'use strict';
// Command map: a top-down grand strategy view of the same live world, for desktops and laptops.
// Commanders share worlds with VR and walking players: they move armies, recruit, found nations and go to war from above.

// =============== host ===============
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  // A commander gives orders for a spot on the map, not where their body stands.
  wrap('msg',function(b,c,m){if(m.t==='cmd'){c.cmd=!!m.on;return;}
    if(c.cmd&&['order','recruit','arm','found'].includes(m.t)&&Number.isFinite(m.x)&&Number.isFinite(m.z)){const keep=c.pos,x=clamp(m.x,1,N-2),z=clamp(m.z,1,N-2);c.pos=[x,groundY(x,z)+1,z];try{return b.call(this,c,m);}finally{c.pos=keep;}}
    return b.call(this,c,m);});
  // Every 2 seconds commanders get every army as counters: soldiers grouped by nation, army and area.
  wrap('tick',function(b){b.call(this);if(this.t%2||!this.units)return;const cm=this.c.filter(c=>c.cmd);if(!cm.length)return;const cell=new Map();
    for(const u of this.units){if(u.hp<=0||u.k==='v'||u.k==='c'||!UK[u.k])continue;const k=u.side+':'+(u.g||0)+':'+Math.floor(u.x/40)+':'+Math.floor(u.z/40);let e=cell.get(k);if(!e)cell.set(k,e={s:u.side,g:u.g||0,x:0,z:0,n:0,k:{},hp:0,sh:!!u.sh});e.x+=u.x;e.z+=u.z;e.n++;e.k[u.k]=(e.k[u.k]||0)+1;e.hp+=Math.min(1,u.hp/UK[u.k].hp);}
    const a=[...cell.values()].map(e=>[e.s,e.g,Math.round(e.x/e.n),Math.round(e.z/e.n),e.n,Math.round(e.hp/e.n*100),Object.entries(e.k).map(([k,n])=>k+n).join(','),e.sh?1:0]),s=JSON.stringify({t:'cmdu',a});for(const c of cm)c.send(s);});}

// =============== client ===============
const CMD={on:false,cx:N/2,cz:N/2,s:.45,u:[],sel:null,army:null,drag:null,marks:new Map(),terrT:0,terrK:'',hov:null};
{const css=document.createElement('style');css.textContent=`
#cmd{position:fixed;inset:0;z-index:20;background:#0b1020;color:#f1ead8;font:500 14px/1.4 system-ui,"Segoe UI",sans-serif;user-select:none}
#cmd canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab}#cmd canvas.pan{cursor:grabbing}
#cmdTop{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:18px;padding:0 16px;background:linear-gradient(180deg,#1b2238f2,#141a2be6);border-bottom:2px solid #c99b4e;box-shadow:0 4px 18px #0008}
#cmdTop .flag{width:46px;height:30px;border-radius:4px;border:2px solid #c99b4e;flex:none}#cmdTop .nm{font-weight:800;font-size:19px;letter-spacing:.02em}
#cmdTop .st{display:flex;flex-direction:column;line-height:1.1}#cmdTop .st b{font-size:17px;color:#ffd76a}#cmdTop .st i{font-style:normal;font-size:11px;opacity:.7;text-transform:uppercase;letter-spacing:.08em}
#cmdTop .sp{flex:1}#cmd button{font:inherit;font-weight:700;border:1px solid #ffffff2a;border-radius:8px;padding:7px 12px;background:linear-gradient(180deg,#36456c,#283552);color:#f1ead8;cursor:pointer}
#cmd button:hover{filter:brightness(1.18)}#cmd button.hot{background:linear-gradient(180deg,#ffb48f,#ff7f61);color:#2a1330;border:0}#cmd button.war{background:linear-gradient(180deg,#d6504a,#9e2f2b)}#cmd button.on{background:linear-gradient(180deg,#6fe0c0,#3fb595);color:#10201b}
#cmdSide{position:absolute;right:14px;top:68px;width:310px;max-height:calc(100% - 140px);overflow:auto;background:#141a2bee;border:1px solid #c99b4e88;border-radius:12px;padding:14px 16px;box-shadow:0 10px 30px #0009}
#cmdSide h3{margin:0 0 4px;font-size:18px}#cmdSide h4{margin:14px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:#ffcf6b}#cmdSide p{margin:4px 0;opacity:.9}
#cmdSide .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}#cmdSide .row{display:flex;gap:6px;flex-wrap:wrap}
#cmdArmy{position:absolute;left:14px;bottom:14px;display:flex;gap:8px;flex-wrap:wrap;max-width:calc(100% - 360px)}
#cmdArmy button{padding:8px 12px}#cmdHelp{position:absolute;right:14px;bottom:14px;background:#141a2bcc;border-radius:10px;padding:8px 12px;font-size:12.5px;opacity:.85;max-width:300px;pointer-events:none}
#cmdLobby{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(90% 90% at 30% 20%,#2a1b52,#0b1020)}
#cmdLobby .box{width:min(460px,92vw);padding:30px 32px;border-radius:20px;background:#ffffff12;border:1px solid #ffffff2a;display:flex;flex-direction:column;gap:12px}
#cmdLobby h2{margin:0;font-size:34px;letter-spacing:-.02em}#cmdLobby input{font:inherit;font-size:18px;padding:10px 12px;border-radius:8px;border:1px solid #ffffff40;background:#0b1020;color:#fff;text-transform:uppercase}
#cmd .msg{color:#ffcf6b;min-height:1.4em}#toast{z-index:30}`;document.head.appendChild(css);}

const cmdEl=document.createElement('div');cmdEl.id='cmd';cmdEl.hidden=true;cmdEl.innerHTML=`<canvas></canvas><div id="cmdTop"></div><div id="cmdHelp">Drag to move the map. Scroll to zoom. Click your army counters or a village. Right-click to send the chosen army there. Press G to walk around.</div><div id="cmdSide"></div><div id="cmdArmy"></div><div id="cmdLobby" hidden></div>`;document.body.appendChild(cmdEl);
const cmdCv=cmdEl.querySelector('canvas'),cmdG=cmdCv.getContext('2d'),cQ=s=>cmdEl.querySelector(s);
const cTerrC=document.createElement('canvas');cTerrC.width=cTerrC.height=N/8;

function cmdOpen(on){CMD.on=on;cmdEl.hidden=!on;for(const k in K)K[k]=false;if(on){try{document.exitPointerLock();}catch{}if(M.open)menu(false);const p=G.players.get(G.id);if(p?.pose){CMD.cx=p.pose[0];CMD.cz=p.pose[2];}}if(G.joined&&!G.hub)send({t:'cmd',on});cmdUI();}
const cNatC=id=>id===-1?'#b8322c':G.nations.find(n=>n.id===id)?.c1||'#9aa3b5';
const cScr=(x,z)=>[(x-CMD.cx)*CMD.s+innerWidth/2,(z-CMD.cz)*CMD.s+innerHeight/2],cWld=(X,Y)=>[(X-innerWidth/2)/CMD.s+CMD.cx,(Y-innerHeight/2)/CMD.s+CMD.cz];
const cEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CKIND={s:'Infantry',t:'Armour',b:'Navy',p:'Air',w:'Artillery',r:'Raiders'};

function cmdTerr(){const k=G.nations.map(n=>n.id+':'+n.claims.length+n.c1).join('|');if(k===CMD.terrK&&now()-CMD.terrT<5)return;CMD.terrK=k;CMD.terrT=now();const t=cTerrC.getContext('2d'),S=cTerrC.width/N;t.clearRect(0,0,cTerrC.width,cTerrC.height);
  for(const n of G.nations){t.fillStyle=n.c1;for(const c of n.claims)t.fillRect(Math.floor((c[0]-CLAIM)*S),Math.floor((c[1]-CLAIM)*S),Math.ceil((CLAIM*2+1)*S),Math.ceil((CLAIM*2+1)*S));}}

function cmdDraw(){if(!CMD.on)return;const dpr=Math.min(2,devicePixelRatio||1),Wd=innerWidth,Ht=innerHeight;if(cmdCv.width!==Wd*dpr||cmdCv.height!==Ht*dpr){cmdCv.width=Wd*dpr;cmdCv.height=Ht*dpr;}
  const g=cmdG;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#1d2a4e';g.fillRect(0,0,Wd,Ht);if(!G.joined||G.hub)return;
  if(!M.map||now()-M.mapT>90)drawMap();const s=CMD.s;g.save();g.translate(Wd/2-CMD.cx*s,Ht/2-CMD.cz*s);g.scale(s,s);g.imageSmoothingEnabled=s<2;g.drawImage(M.map,0,0,N,N);
  cmdTerr();g.globalAlpha=.42;g.imageSmoothingEnabled=false;g.drawImage(cTerrC,0,0,N,N);g.globalAlpha=1;
  // borders of each nation's claims
  g.lineWidth=2.2/s;for(const n of G.nations){g.strokeStyle=n.c1;g.beginPath();const set=new Set(n.claims.map(c=>c[0]+','+c[1]));for(const c of n.claims)g.rect(c[0]-CLAIM,c[1]-CLAIM,CLAIM*2+1,CLAIM*2+1);g.globalAlpha=.55;g.stroke();g.globalAlpha=1;}
  if(typeof ROADS!=='undefined'&&ROADS){g.strokeStyle='#efe2c4';g.globalAlpha=.7;g.lineWidth=Math.max(1.2/s,1.6);for(const r of ROADS){const P=r.p||r;if(!P.length)continue;g.beginPath();g.moveTo(P[0][0],P[0][2]);for(let i=3;i<P.length;i+=3)g.lineTo(P[i][0],P[i][2]);g.lineTo(P[P.length-1][0],P[P.length-1][2]);g.stroke();}g.globalAlpha=1;}
  g.restore();
  // order arrows
  const n=myNation();g.setLineDash([8,6]);g.lineWidth=2.5;for(const [gid,o] of CMD.marks){if(now()-o.t>120){CMD.marks.delete(gid);continue;}const from=CMD.u.filter(e=>n&&e[0]===n.id&&e[1]===gid);if(!from.length)continue;const [tx,ty]=cScr(o.x,o.z);g.strokeStyle=o.atk?'#ff6a55':'#ffd76a';for(const e of from){const [a,b]=cScr(e[2],e[3]);g.beginPath();g.moveTo(a,b);g.lineTo(tx,ty);g.stroke();}g.beginPath();g.arc(tx,ty,9,0,7);g.stroke();}g.setLineDash([]);
  // villages, towns and cities
  for(const v of G.villages||[]){const [X,Y]=cScr(v.x,v.z);if(X<-40||Y<-40||X>Wd+40||Y>Ht+40)continue;const r=[4,6,9][v.ct||0]*(s>.7?1.25:1);g.fillStyle=v.own?cNatC(v.own):'#e9e3d3';g.strokeStyle='#141a2b';g.lineWidth=2;g.beginPath();if(v.ct)g.rect(X-r,Y-r,r*2,r*2);else g.arc(X,Y,r,0,7);g.fill();g.stroke();
    if(v.k===1||v.k===2){g.fillStyle='#141a2b';g.font='700 10px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(v.k===1?'⚓':'✈',X,Y+.5);}
    if(CMD.sel?.v===v.id){g.strokeStyle='#ffd76a';g.lineWidth=3;g.beginPath();g.arc(X,Y,r+6,0,7);g.stroke();}
    if(s>.55||v.ct){g.font=`${v.ct?800:600} ${v.ct===2?14:12}px system-ui,"Segoe UI",sans-serif`;g.textAlign='center';g.textBaseline='top';g.lineWidth=3;g.strokeStyle='#0b1020cc';g.strokeText(v.name,X,Y+r+3);g.fillStyle='#fff6e6';g.fillText(v.name,X,Y+r+3);}}
  // army counters
  CMD.hit=[];const bk=new Map();for(const e of CMD.u){if(e[0]===0)continue;const [X,Y]=cScr(e[2],e[3]),k=e[0]+':'+e[1]+':'+Math.floor(X/56)+':'+Math.floor(Y/36);const o=bk.get(k);if(!o){bk.set(k,[...e]);continue;}const w=o[4]+e[4];o[2]=(o[2]*o[4]+e[2]*e[4])/w;o[3]=(o[3]*o[4]+e[3]*e[4])/w;o[5]=Math.round((o[5]*o[4]+e[5]*e[4])/w);o[4]=w;o[6]+=','+e[6];}for(const e of bk.values()){const [side,gid,x,z,cnt,hp,ks,sh]=e,[X,Y]=cScr(x,z);if(X<-30||Y<-30||X>Wd+30||Y>Ht+30)continue;const mine=n&&side===n.id,w=40,h=24,L=X-w/2,T=Y-h/2;
    g.fillStyle=sh?'#2b2838':cNatC(side);g.strokeStyle=mine&&CMD.army===gid?'#ffd76a':'#0b1020';g.lineWidth=mine&&CMD.army===gid?3:2;g.beginPath();g.roundRect(L,T,w,h,4);g.fill();g.stroke();
    g.fillStyle='#fffbf0';g.fillRect(L+3,T+3,16,h-9);g.strokeStyle='#141a2b';g.lineWidth=1.3;const top=ks.split(',').sort((a,b)=>+b.slice(1)-+a.slice(1))[0]?.[0];g.beginPath();
    if(top==='t'){g.ellipse(L+11,T+10.5,6,3.5,0,0,7);}else if(top==='p'){g.moveTo(L+5,T+13);g.quadraticCurveTo(L+11,T+4,L+17,T+13);}else if(top==='b'){g.moveTo(L+5,T+8);g.lineTo(L+17,T+8);g.lineTo(L+14,T+14);g.lineTo(L+8,T+14);g.closePath();}else{g.moveTo(L+3,T+3);g.lineTo(L+19,T+h-6);g.moveTo(L+19,T+3);g.lineTo(L+3,T+h-6);}g.stroke();
    g.fillStyle='#fffbf0';g.font='800 12px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(cnt,L+30,T+10);g.fillStyle='#0b1020';g.fillRect(L+3,T+h-5,w-6,3);g.fillStyle=hp>60?'#6fe0c0':hp>30?'#ffcf6b':'#ff6a55';g.fillRect(L+3,T+h-5,(w-6)*hp/100,3);
    CMD.hit.push({L,T,w,h,e,mine});}
  // players, including those in VR
  for(const p of G.players.values()){if(!p.pose)continue;const [X,Y]=cScr(p.pose[0],p.pose[2]);g.save();g.translate(X,Y);g.rotate(Math.PI/4);g.fillStyle=p.color||'#fff';g.strokeStyle='#0b1020';g.lineWidth=2;g.fillRect(-5,-5,10,10);g.strokeRect(-5,-5,10,10);g.restore();g.font='700 12px system-ui';g.textAlign='center';g.textBaseline='bottom';g.lineWidth=3;g.strokeStyle='#0b1020cc';g.strokeText(p.name,X,Y-9);g.fillStyle='#fff';g.fillText(p.name,X,Y-9);}}

function cmdUI(){if(!CMD.on)return;const lob=cQ('#cmdLobby'),inWorld=G.joined&&!G.hub;lob.hidden=inWorld;for(const s of ['#cmdTop','#cmdSide','#cmdArmy','#cmdHelp'])cQ(s).hidden=!inWorld;
  if(!inWorld){if(!lob.dataset.k){lob.dataset.k=1;lob.innerHTML=`<div class="box"><h2>Command map</h2><p>Lead a nation from above, in the same worlds as players in VR.</p><button class="hot" data-a="pub">Join a public lobby</button><input id="cmdCode" maxlength="12" placeholder="Private code"><div class="row" style="display:flex;gap:8px"><button data-a="code">Join code</button><button data-a="new">Make a new world</button></div><p class="msg" id="cmdMsg"></p><button data-a="walk">Walk around instead</button></div>`;}cQ('#cmdMsg').textContent=C.msg||'';return;}
  const n=myNation(),me0=G.players.get(G.id),cnt=n?CMD.u.filter(e=>e[0]===n.id).reduce((a,e)=>a+e[4],0):0,wars=n?n.war.map(id=>G.nations.find(o=>o.id===id)?.name).filter(Boolean):[];
  cQ('#cmdTop').innerHTML=n?`<div class="flag" style="background:linear-gradient(90deg,${n.c1} 60%,${n.c2||n.c1} 60%)"></div><div class="nm">${cEsc(n.name)}</div><div class="st"><b>${n.gold}</b><i>Glint</i></div><div class="st"><b>${cnt}</b><i>Troops</i></div><div class="st"><b>${G.villages.filter(v=>v.own===n.id).length}</b><i>Villages</i></div><div class="st"><b>${G.year||1}</b><i>Year</i></div><div class="st"><b style="color:${wars.length?'#ff8a75':'#6fe0c0'}">${wars.length?'At war':'At peace'}</b><i>${cEsc(wars.slice(0,3).join(', ')||'No enemies')}</i></div><div class="sp"></div><button data-a="menu">Full menu</button><button data-a="walk">Walk (G)</button>`
    :`<div class="nm">${cEsc(me0?.name||'Commander')}</div><div class="st"><b>No nation</b><i>Pick an independent village and found one</i></div><div class="sp"></div><button data-a="menu">Full menu</button><button data-a="walk">Walk (G)</button>`;
  // armies
  const A=cQ('#cmdArmy');if(n){const list=[[0,'Garrisons'],...(n.arm||[]).map(a=>[a.id,a.name])];A.innerHTML=list.map(([id,nm])=>{const k=CMD.u.filter(e=>e[0]===n.id&&e[1]===id).reduce((a,e)=>a+e[4],0);return `<button data-a="army" data-g="${id}" class="${CMD.army===id?'on':''}">${cEsc(nm)} · ${k}</button>`;}).join('')+`<button data-a="newarmy">+ New army</button>`;}else A.innerHTML='';
  // side panel
  const S=cQ('#cmdSide'),v=CMD.sel?.v&&G.villages.find(x=>x.id===CMD.sel.v);let h='';
  if(v){const o=v.own&&G.nations.find(x=>x.id===v.own);h+=`<h3>${cEsc(v.name)}</h3><p>${['Village','Town','City'][v.ct||0]}${v.k===1?' · harbour':v.k===2?' · airfield':''} · ${v.n??'?'} people</p><p>${o?'Held by <b style="color:'+o.c1+'">'+cEsc(o.name)+'</b>':'Independent'}</p>`;
    if(n&&v.own===n.id){const cost=k=>typeof unitCost==='function'?' · '+unitCost(n,k):'';h+=`<h4>Recruit here${CMD.army?' for the chosen army':''}</h4><div class="g"><button data-a="rec" data-k="s" data-q="1">Soldier${cost('s')}</button><button data-a="rec" data-k="s" data-q="5">5 soldiers</button><button data-a="rec" data-k="t" data-q="1">Tank${cost('t')}</button>${v.k===1?`<button data-a="rec" data-k="b" data-q="1">Boat${cost('b')}</button>`:''}${v.k===2?`<button data-a="rec" data-k="p" data-q="1">Plane${cost('p')}</button>`:''}</div>`;}
    else if(n&&o){const atW=n.war.includes(o.id);h+=`<h4>Diplomacy</h4><div class="row"><button class="${atW?'':'war'}" data-a="war" data-id="${o.id}">${atW?'Offer peace':'Declare war on '+cEsc(o.name)}</button></div>`;if(atW)h+=`<p>Choose an army, then right-click ${cEsc(v.name)} to attack it.</p>`;}
    else if(n&&!o)h+=`<p>Choose an army, then right-click ${cEsc(v.name)} to march on it and take it.</p>`;
    else if(!n&&!o)h+=`<h4>Found a nation here</h4><input id="cmdNat" maxlength="20" placeholder="Nation name" style="width:100%;font:inherit;padding:8px;border-radius:8px;border:1px solid #ffffff40;background:#0b1020;color:#fff"><div class="row" style="margin-top:8px"><button class="hot" data-a="found">Found it</button></div>`;
    else if(!n)h+=`<p>Join ${cEsc(o.name)} from the full menu, or found your own nation in an independent village.</p>`;}
  else if(CMD.army!==null&&n){const nm=CMD.army?n.arm?.find(a=>a.id===CMD.army)?.name:'Garrisons',l=CMD.u.filter(e=>e[0]===n.id&&e[1]===CMD.army),k={};for(const e of l)for(const p of e[6].split(','))k[p[0]]=(k[p[0]]||0)+ +p.slice(1);h+=`<h3>${cEsc(nm||'Army')}</h3><p>${Object.entries(k).map(([a,b])=>b+' '+(CKIND[a]||a)).join(', ')||'No troops yet. Recruit in one of your villages.'}</p><h4>Orders</h4><p>Right-click the map to hold a spot, or a village to attack it.</p><div class="row"><button data-a="ord" data-m="guard">Go home and guard</button></div>`;}
  else h=n?`<h3>${cEsc(n.name)}</h3><p>Click one of your villages to recruit, a foreign village for diplomacy, or an army to give it orders.</p>`:`<h3>Commander</h3><p>Click an independent village (white) to found a nation there. Players walking or in VR show as diamonds.</p>`;
  if(S.dataset.h!==h){const typed=cQ('#cmdNat')?.value;S.innerHTML=h;S.dataset.h=h;if(typed&&cQ('#cmdNat'))cQ('#cmdNat').value=typed;}}

cmdEl.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,n=myNation(),v=CMD.sel?.v&&G.villages.find(x=>x.id===CMD.sel.v);
  if(a==='walk')return cmdOpen(false);if(a==='menu'){cmdOpen(false);menu(true);return;}
  if(a==='pub')return joinPublic();if(a==='code'){const c=cQ('#cmdCode').value;return joinCode(c);}if(a==='new')return joinCode(newCode(),true);
  if(a==='army'){CMD.army=+b.dataset.g;CMD.sel=null;}
  if(a==='newarmy'){const nm=prompt('Name the new army','Army '+((n?.arm?.length||0)+1));if(nm)send({t:'arm',op:'new',name:nm.slice(0,22)});}
  if(a==='rec'&&v)send({t:'recruit',k:b.dataset.k,q:+b.dataset.q,g:CMD.army||0,x:v.x,z:v.z});
  if(a==='war')send({t:'war',id:+b.dataset.id});
  if(a==='ord'&&n){const p=G.players.get(G.id)?.pose||[CMD.cx,0,CMD.cz];send({t:'order',m:b.dataset.m,g:CMD.army||0,x:p[0],z:p[2]});CMD.marks.delete(CMD.army||0);}
  if(a==='found'&&v){const nm=(cQ('#cmdNat')?.value||'').trim();if(!nm)return toast('Name your nation first.');send({t:'found',name:nm,ideo:0,x:v.x,z:v.z});}
  cmdUI();});
for(const t of ['mousedown','mouseup','mousemove','wheel','contextmenu','pointerdown'])cmdEl.addEventListener(t,e=>e.stopPropagation());
const cVilAt=(X,Y)=>{let best=null,bd=14;for(const v of G.villages||[]){const [a,b]=cScr(v.x,v.z),d=Math.hypot(a-X,b-Y);if(d<bd){bd=d;best=v;}}return best;};
cmdCv.addEventListener('mousedown',e=>{if(e.button===0){CMD.drag={x:e.clientX,y:e.clientY,cx:CMD.cx,cz:CMD.cz,moved:false};cmdCv.classList.add('pan');}
  if(e.button===2){const n=myNation();if(!n||CMD.army===null)return toast(n?'Choose an army first, at the bottom left.':'Found a nation first.');const v=cVilAt(e.clientX,e.clientY),[x,z]=cWld(e.clientX,e.clientY);
    if(v&&v.own!==n.id){send({t:'order',m:'attack',v:v.id,g:CMD.army,x:v.x,z:v.z});CMD.marks.set(CMD.army,{x:v.x,z:v.z,t:now(),atk:true});}else{send({t:'order',m:'hold',g:CMD.army,x,z});CMD.marks.set(CMD.army,{x,z,t:now()});}}});
addEventListener('mousemove',e=>{const d=CMD.drag;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>4)d.moved=true;CMD.cx=clamp(d.cx-dx/CMD.s,0,N);CMD.cz=clamp(d.cz-dy/CMD.s,0,N);});
addEventListener('mouseup',e=>{const d=CMD.drag;if(!d)return;CMD.drag=null;cmdCv.classList.remove('pan');if(d.moved||!CMD.on)return;
  const h=(CMD.hit||[]).find(h=>e.clientX>=h.L&&e.clientX<=h.L+h.w&&e.clientY>=h.T&&e.clientY<=h.T+h.h);if(h&&h.mine){CMD.army=h.e[1];CMD.sel=null;return cmdUI();}
  const v=cVilAt(e.clientX,e.clientY);CMD.sel=v?{v:v.id}:null;cmdUI();});
cmdCv.addEventListener('wheel',e=>{e.preventDefault();const [x,z]=cWld(e.clientX,e.clientY);CMD.s=clamp(CMD.s*Math.exp(-e.deltaY*.0015),.18,6);const [x2,z2]=cWld(e.clientX,e.clientY);CMD.cx+=x-x2;CMD.cz+=z-z2;},{passive:false});
// Keys go to the map while it is open: WASD or arrows pan, G walks.
addEventListener('keydown',e=>{if(e.code==='KeyG'&&!e.repeat&&G.joined&&!G.hub&&e.target.tagName!=='INPUT'&&!xr){e.stopImmediatePropagation();cmdOpen(!CMD.on);return;}
  if(!CMD.on||e.target.tagName==='INPUT')return;e.stopImmediatePropagation();const k=60/CMD.s;if(e.code==='KeyW'||e.code==='ArrowUp')CMD.cz-=k;if(e.code==='KeyS'||e.code==='ArrowDown')CMD.cz+=k;if(e.code==='KeyA'||e.code==='ArrowLeft')CMD.cx-=k;if(e.code==='KeyD'||e.code==='ArrowRight')CMD.cx+=k;if(e.code==='Escape'){CMD.sel=null;CMD.army=null;cmdUI();}},true);
addEventListener('keyup',e=>{if(CMD.on)e.stopImmediatePropagation();},true);

NET.cmdu=m=>{CMD.u=m.a;};
{const w=NET.welcome;NET.welcome=function(m){w.call(this,m);CMD.u=[];CMD.marks.clear();CMD.sel=null;CMD.army=null;CMD.terrK='';if(CMD.on){send({t:'cmd',on:true});const p=G.players.get(G.id);if(p?.pose){CMD.cx=p.pose[0];CMD.cz=p.pose[2];}else{CMD.cx=CMD.cz=N/2;}}};}
setInterval(cmdUI,700);(function loop(){cmdDraw();requestAnimationFrame(loop);})();

// Start screen: open straight into the command map.
{const b=document.createElement('button');b.id='cmdb';b.textContent='Command map (desktop)';const row=document.querySelector('#start .row');row.appendChild(b);b.onclick=async()=>{await begin(false);cmdOpen(true);};}

// Install as an app on Windows, Linux, ChromeOS and macOS.
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
{let ask=null;const b=document.createElement('button');b.textContent='Install as an app';b.hidden=true;document.querySelector('#start .row').appendChild(b);
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;b.hidden=false;});b.onclick=async()=>{if(!ask)return;ask.prompt();await ask.userChoice;ask=null;b.hidden=true;};}
