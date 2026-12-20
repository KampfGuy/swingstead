'use strict';
// Multiplayer without a game server, for static hosting such as GitHub Pages.
// One player's browser hosts the world; the others connect to it directly with WebRTC.
// A public PeerJS broker is used only to introduce the browsers to each other.
// Link behaves like a WebSocket, so the rest of the game does not know the difference.
const P2P=true;
const BROKER='wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4', PRE='swingstead-v9-', ICE={iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]};
const PUBMAX=10, rid=()=>[...crypto.getRandomValues(new Uint8Array(10))].map(b=>b.toString(16).padStart(2,'0')).join('');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function hashId(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('swingstead:'+s));return [...new Uint8Array(b)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');}

// ---------- worlds kept in this browser ----------
const Worlds={mem:new Map(),db:null,
  open(){return this.db??=new Promise(ok=>{try{const q=indexedDB.open('swingstead4',1);q.onupgradeneeded=()=>q.result.createObjectStore('worlds');q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null);}catch{ok(null);}});},
  async get(code){if(this.mem.has(code))return this.mem.get(code);const d=await this.open();if(!d)return null;return new Promise(ok=>{const q=d.transaction('worlds').objectStore('worlds').get(code);q.onsuccess=()=>ok(q.result||null);q.onerror=()=>ok(null);});},
  async put(code,w){this.mem.set(code,w);const d=await this.open();if(d)try{d.transaction('worlds','readwrite').objectStore('worlds').put(w,code);}catch{}}};

// ---------- broker: finds the other browser ----------
class Broker{
  static open(id){return new Promise(ok=>{const b=new Broker();let done=false;const end=v=>{if(!done){done=true;ok(v);}};b.id=id;b.on=()=>{};
    try{b.ws=new WebSocket(`${BROKER}&id=${encodeURIComponent(id)}&token=${rid()}`);}catch{return end('offline');}
    b.ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch{return;}if(m.type==='OPEN'){b.beat=setInterval(()=>b.tx({type:'HEARTBEAT'}),5000);end(b);}else if(m.type==='ID-TAKEN'){end('taken');b.close();}else if(m.type==='ERROR'){end('offline');b.close();}else b.on(m);};
    b.ws.onerror=()=>end('offline');b.ws.onclose=()=>{clearInterval(b.beat);end('offline');if(!b.shut)b.lost?.();};setTimeout(()=>{if(!done){end('offline');b.close();}},8000);});}
  tx(m){if(this.ws.readyState===1)this.ws.send(JSON.stringify(m));}
  close(){this.shut=true;clearInterval(this.beat);try{this.ws.close();}catch{}}}

// ---------- one connection between two browsers ----------
class Pipe{
  constructor(broker,other,sid){this.b=broker;this.other=other;this.sid=sid;this.pc=new RTCPeerConnection(ICE);this.parts=[];this.wait=[];this.heard=performance.now();this.onmsg=this.onopen=this.onclose=()=>{};
    // "r" arrives complete and in order; "v" is for voice and movement, where late data is useless
    this.r=this.pc.createDataChannel('r',{negotiated:true,id:0});this.v=this.pc.createDataChannel('v',{negotiated:true,id:1,ordered:false,maxRetransmits:0});this.r.binaryType=this.v.binaryType='arraybuffer';
    this.r.onopen=()=>this.onopen();this.r.onclose=()=>this.close();this.r.onmessage=this.v.onmessage=e=>this.take(e.data);
    this.pc.onicecandidate=e=>{if(e.candidate)this.sig('CANDIDATE',{candidate:e.candidate.toJSON()});};this.pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(this.pc.connectionState))this.close();};}
  sig(type,p){this.b.tx({type,dst:this.other,payload:{...p,type:'data',connectionId:this.sid}});}
  async offer(){await this.pc.setLocalDescription(await this.pc.createOffer());this.sig('OFFER',{sdp:this.pc.localDescription.toJSON(),label:this.sid,reliable:true,serialization:'binary'});}
  async signal(m){try{const p=m.payload;if(p.candidate){if(this.pc.remoteDescription)await this.pc.addIceCandidate(p.candidate);else this.wait.push(p.candidate);return;}
      await this.pc.setRemoteDescription(p.sdp);for(const c of this.wait.splice(0))await this.pc.addIceCandidate(c);if(p.sdp.type==='offer'){await this.pc.setLocalDescription(await this.pc.createAnswer());this.sig('ANSWER',{sdp:this.pc.localDescription.toJSON()});}}catch(e){console.warn('Connection setup failed',e);this.close();}}
  take(d){this.heard=performance.now();if(typeof d!=='string'){this.onmsg(d);return;}const k=d[0];if(k==='J'){this.onmsg(d.slice(1));return;}
    if(this.parts.length>4000){this.close();return;}this.parts.push(d.slice(1));if(k==='E'){const s=this.parts.join('');this.parts=[];this.onmsg(s);}}
  send(d,fast){try{if(typeof d!=='string'){if(this.v.readyState==='open'&&this.v.bufferedAmount<50000)this.v.send(d);return;}
      if(fast&&this.v.readyState==='open'){if(this.v.bufferedAmount<50000)this.v.send('J'+d);return;}if(this.r.readyState!=='open')return;if(d.length<15000){this.r.send('J'+d);return;}
      for(let i=0;i<d.length;i+=15000)this.r.send((i+15000>=d.length?'E':'P')+d.slice(i,i+15000));}catch{this.close();}}
  get buffered(){return this.r.bufferedAmount;}
  close(){if(this.shut)return;this.shut=true;try{this.pc.close();}catch{}this.onclose();}}

// ---------- the world rules, run by whoever hosts ----------
const col=s=>/^#[0-9a-f]{6}$/i.test(s)?s:'#ff9966', str=(s,n)=>String(s??'').replace(/[\p{C}<>]/gu,'').trim().slice(0,n), int=x=>{const n=Math.round(Number(x));if(!Number.isFinite(n))throw Error('bad number');return n;}, hues=(a,n)=>{if(!Array.isArray(a)||a.length>n||!a.every(Number.isFinite))throw Error('bad list');return a;};
// Everything that makes up a flag: three colours, a pattern, an emblem and an optional 12 by 8 drawing.
const flagOf=m=>({c1:col(m.c1),c2:col(m.c2),c3:col(m.c3||'#ffd76a'),ec:col(m.ec||'#ffffff'),pat:Math.abs(int(m.pat||0))%14,em:Math.abs(int(m.em||0))%13,px:/^[0-9a-b.]{96}$/.test(m.px||'')?m.px:''});
class World{
  constructor(code,pub,save){this.code=code;this.pub=pub;this.c=[];this.n=1;this.mode='';this.ids=[];this.dirty=!save;Object.assign(this,{seed:1+Math.floor(Math.random()*999999),nextId:1,pvp:true,nations:[],ents:[],villages:null,cos:null,year:1,hist:[],rules:{},digs:[],fronts:[],sites:[],outs:{}},save||{});
    this.edits=new Map();const e=save?.edits||[];for(let i=0;i+1<e.length;i+=2)this.edits.set(e[i],e[i+1]);for(const x of this.ents)x.seats=[];this.t=0;this.orders=new Map();this.timer=setInterval(()=>this.tick(),1000);this.startWar();}
  snap(){return {seed:this.seed,nextId:this.nextId,pvp:this.pvp,nations:this.nations,ents:this.ents,villages:this.villages,cos:this.cos,year:this.year,hist:this.hist,rules:this.rules,...this.ex(),edits:[...this.edits].flat(),at:Date.now()};}
  async save(){if(this.dirty){this.dirty=false;await Worlds.put(this.code,structuredClone(this.snap()));}}
  tick(){this.t++;if(this.t%60===0&&this.villages&&this.c.length)this.payday();if(this.t%3===0)this.cast({t:'ping'});if(this.t%10===0)this.save();}
  stop(){clearInterval(this.timer);clearInterval(this.simT);this.dirty=true;return this.save();}
  cast(o,not,fast){const s=JSON.stringify(o);for(const c of this.c)if(c!==not)c.send(s,fast);}
  to(c,o){c.send(JSON.stringify(o));}say(c,msg){this.to(c,{t:'say',msg});}
  nat(u){return this.nations.find(n=>n.mh.includes(u));}owner(x,z){return this.nations.find(n=>n.claims.some(c=>Math.abs(c[0]-x)<=CLAIM&&Math.abs(c[1]-z)<=CLAIM));}
  pp(c){const n=this.nat(c.u);return {id:c.id,name:c.name,color:c.color,opus:c.opus,nat:n?n.id:0,lead:!!n&&n.mh[0]===c.u,out:!!this.outs[c.u],vol:c.vol?.s||0,host:c===this.hostC};}
  cNations(){this.dirty=true;this.cast({t:'nations',nations:this.nations,players:this.c.map(c=>this.pp(c))});}
  cSeats(e){this.cast({t:'seats',id:e.id,seats:e.seats});}spark(msg=''){this.cast({t:'spark',mode:this.mode,ids:this.ids,msg});}
  hurts(a,b){if(!this.pvp)return false;if(!this.pub)return true;const x=this.nat(a),y=this.nat(b);return !!x&&!!y&&x.war.includes(y.id);}
  join(c,m,u){if(this.c.length>=(this.pub?PUBMAX:16)){this.to(c,{t:'full'});return false;}c.id=this.n++;c.u=u;c.name=str(m.name,16)||'Tuff';c.color=col(m.color);c.opus=m.opus===true;c.pos=null;c.sparkAt=0;c.vn=0;c.vt=0;this.c.push(c);
    this.to(c,{t:'welcome',id:c.id,room:this.code,pub:this.pub,seed:this.seed,nextId:this.nextId,now:(Date.now()-Date.UTC(2026,0,1))/1000,edits:[...this.edits].flat(),pvp:this.pvp,nations:this.nations,ents:this.ents,villages:this.villages,cos:this.cos||[],year:this.year,hist:this.hist,rules:this.rules,ex:this.ex(),players:this.c.map(p=>this.pp(p)),mode:this.mode,ids:this.ids});
    this.cast({t:'join',p:this.pp(c)},c);return true;}
  leave(c){const i=this.c.indexOf(c);if(i<0)return;this.c.splice(i,1);for(const e of this.ents)if(e.seats.includes(c.id)){e.seats=e.seats.filter(s=>s!==c.id);this.cSeats(e);}this.cast({t:'left',id:c.id});
    if(this.ids.includes(c.id)){this.ids=this.ids.filter(x=>x!==c.id);if(this.mode&&!this.ids.length&&this.c.length)this.ids=[this.c[0].id];}if(this.c.length<2){this.mode='';this.ids=[];}this.spark();}
  voice(c,buf){const d=new Uint8Array(buf);if(d.length<5||d.length>1400||d[0]!==1||d[1]>2)return;const t=performance.now();if(t-c.vt>1000){c.vt=t;c.vn=0;}if(++c.vn>80)return;const o=new Uint8Array(d.length+3);new DataView(o.buffer).setUint32(0,c.id,true);o.set(d.subarray(1),4);const n=d[1]===1?this.nat(c.u):null;if(d[1]===1&&!n)return;
    for(const v of this.c){if(v===c||n&&!n.mh.includes(v.u))continue;if(d[1]===0&&!(c.pos&&v.pos&&dist(c.pos,v.pos)<=45))continue;v.send(o.buffer);}}
  village(m){const x=int(m.x),y=int(m.y),z=int(m.z);if(!inW(x,y,z)||y<1)return;this.villages.push({id:this.nextId++,x,y,z,name:str(m.name,20),own:0,s:6,n:8,k:[1,2].includes(m.k)?m.k:0,d:Math.abs(int(m.d||0))%4,b:m.k===1?2:0,p:m.k===2?2:0,mood:70});this.dirty=true;}
  msg(c,m){const ent=()=>this.ents.find(e=>e.id===int(m.id)),mine=()=>this.nat(c.u),who=()=>this.c.find(p=>p.id===int(m.to));switch(m.t){
    case 'pose':{const p=hues(m.p,24);if(p.length<15)return;c.pos=p.slice(0,3);this.cast({t:'pose',id:c.id,p},c,true);break;}
    case 'edit':{const a=hues(m.c,12000),ok=[],n=mine();let no=false;for(let i=0;i+1<a.length;i+=2){const k=a[i],b=a[i+1];if(!Number.isInteger(k)||!Number.isInteger(b)||k<N*N||k>=N*N*H||b<0||b>30)continue;const o=this.owner(k%N,Math.floor(k/N)%N);if(o&&o!==n&&!(n&&o.war.includes(n.id))){no=true;continue;}this.edits.set(k,b);ok.push(k,b);}if(ok.length){this.dirty=true;this.cast({t:'edit',c:ok});}if(no)this.say(c,'Another nation owns that land.');break;}
    case 'shot':{if(!Array.isArray(m.s))return;this.cast({t:'shot',id:c.id,s:m.s.slice(0,12).map(s=>({p:hues(s.p,3),v:hues(s.v,3),g:+s.g||0,r:clamp(+s.r||0,0,4),d:0,b:clamp(+s.b||0,0,5),l:clamp(+s.l||8,.1,8),c:col(s.c),z:clamp(+s.z||.06,.02,.3)})).map(s=>this.R('boom')?s:{...s,r:0})},c);break;}
    case 'phit':{const v=who();if(!v||!this.hurts(c.u,v.u)||mine()&&mine()===this.nat(v.u))return;this.to(v,{t:'hurt',d:this.dmg(int(m.d)),by:c.name});break;}
    case 'ko':this.cast({t:'say',msg:str(m.by,16)+' knocked out '+c.name});break;
    case 'pvp':if(this.pub)return this.say(c,'In public lobbies, only nations at war can hurt each other.');if(c!==this.hostC)return this.say(c,'Only the host can change that.');this.pvp=!this.pvp;this.dirty=true;this.cast({t:'pvp',on:this.pvp});break;
    case 'spawn':{const b=hues(m.b,2400),p=hues(m.p,6);if(!['ship','plane','artillery'].includes(m.kind)||b.length<4||b.length%4||p.length!==6||b.some((x,i)=>!Number.isInteger(x)||(i%4===3?!BLOCK[x]:Math.abs(x)>60)))return;if(this.ents.length>=100)return this.say(c,'This world already has 100 machines. Scrap one first.');const hp=Math.min(500,60+b.length/2),e={id:this.nextId++,kind:m.kind,b,p,on:c.name,uh:c.u,hp,max:hp,seats:[]};this.ents.push(e);this.dirty=true;this.cast({t:'ent',e});break;}
    case 'board':{const e=ent();if(!e||e.seats.length>=8)return;this.msg(c,{t:'unboard'});e.seats.push(c.id);this.cSeats(e);break;}
    case 'unboard':for(const e of this.ents)if(e.seats.includes(c.id)){e.seats=e.seats.filter(s=>s!==c.id);this.cSeats(e);}break;
    case 'ev':{const e=ent(),p=hues(m.p,6);if(!e||e.seats[0]!==c.id||p.length!==6)return;e.p=p;this.dirty=true;this.cast({t:'ev',id:e.id,p},c,true);break;}
    case 'ehit':{const e=ent();if(!e||!this.hurts(c.u,e.uh))return;e.hp-=this.dmg(int(m.d));this.dirty=true;if(e.hp<=0){this.ents=this.ents.filter(x=>x!==e);this.cast({t:'egone',id:e.id,boom:true});}else this.cast({t:'ehp',id:e.id,hp:e.hp});break;}
    case 'scrap':{const e=ent();if(!e||e.uh!==c.u)return;this.ents=this.ents.filter(x=>x!==e);this.dirty=true;this.cast({t:'egone',id:e.id,boom:false});break;}
    case 'genv':if(!this.villages){this.villages=[];for(const v of m.v.slice(0,120))this.village(v);this.cast({t:'villages',v:this.villages});}break;
    case 'village':if(!this.villages||this.villages.length>=150)return this.say(c,'This world has enough villages.');this.village(m);this.cast({t:'villages',v:this.villages});this.cast({t:'say',msg:c.name+' founded the village of '+str(m.name,20)});break;
    case 'found':{if(mine())return this.say(c,'Leave your nation first.');const name=str(m.name,20);if(!name||this.nations.length>=40||this.nations.some(n=>n.name===name))return this.say(c,'Pick another name.');this.nations.push({id:this.nextId++,name,...flagOf(m),gold:20,open:true,names:[c.name],mh:[c.u],claims:[],war:[],offers:[]});this.cNations();this.cast({t:'say',msg:'The nation of '+name+' is born!'});break;}
    case 'joinn':{const n=this.nations.find(n=>n.id===int(m.id));if(!n||mine())return;if(!n.open)return this.say(c,n.name+' is closed to new members.');n.mh.push(c.u);n.names.push(c.name);this.cNations();break;}
    case 'leaven':{const n=mine();if(!n)return;const i=n.mh.indexOf(c.u);n.mh.splice(i,1);n.names.splice(i,1);if(!n.mh.length){this.nations=this.nations.filter(x=>x!==n);for(const o of this.nations){o.war=o.war.filter(x=>x!==n.id);o.offers=o.offers.filter(x=>x!==n.id);}}this.cNations();break;}
    case 'open':{const n=mine();if(n&&n.mh[0]===c.u){n.open=!n.open;this.cNations();}break;}
    case 'claim':{const n=mine();if(!n)return this.say(c,'Found or join a nation first.');const x=int(m.x),z=int(m.z),cost=n.claims.length?15:0;if(!inW(x,1,z))return;if(n.gold<cost)return this.say(c,'A new claim costs 15 glint. Mine glint or hold villages.');if(this.nations.some(o=>o.claims.some(q=>Math.abs(q[0]-x)<=CLAIM*2&&Math.abs(q[1]-z)<=CLAIM*2)))return this.say(c,'Too close to land that is already claimed.');n.gold-=cost;n.claims.push([x,z]);this.cNations();this.cast({t:'say',msg:n.name+' claimed new land'});break;}
    case 'war':{const n=mine(),o=this.nations.find(x=>x.id===int(m.id)),cut=(l,v)=>{const i=l.indexOf(v);if(i>=0)l.splice(i,1);};if(!n||!o||n===o)return;if(n.mh[0]!==c.u)return this.say(c,'Only the founder can do that.');let s='';if(!n.war.includes(o.id)){n.war.push(o.id);o.war.push(n.id);cut(n.offers,o.id);cut(o.offers,n.id);s=n.name+' declared war on '+o.name;}else if(o.offers.includes(n.id)){cut(n.war,o.id);cut(o.war,n.id);cut(o.offers,n.id);cut(n.offers,o.id);s=n.name+' and '+o.name+' made peace';}else if(!n.offers.includes(o.id)){n.offers.push(o.id);s=n.name+' offers peace to '+o.name;}this.cNations();if(s)this.cast({t:'say',msg:s});break;}
    case 'gold':{const n=mine();if(n){n.gold+=clamp(int(m.n),0,5);this.cNations();}break;}
    case 'game':{if(!m.mode){this.mode='';this.ids=[];return this.spark('Spark tag ended');}if(this.c.length<2)return this.say(c,'Spark tag needs at least 2 players.');this.mode=m.mode==='spread'?'spread':'pass';const f=this.c[Math.floor(Math.random()*this.c.length)];f.sparkAt=performance.now();this.ids=[f.id];this.spark(f.name+' has the spark!');break;}
    case 'pass':{const v=who();if(!this.mode||!v||!this.ids.includes(c.id)||this.ids.includes(v.id)||performance.now()-c.sparkAt<1500)return;v.sparkAt=performance.now();if(this.mode==='pass')this.ids=[];this.ids.push(v.id);if(this.mode==='spread'&&this.ids.length>=this.c.length){this.mode='';this.ids=[];this.spark(v.name+' lasted longest and wins!');}else this.spark(c.name+' sparked '+v.name);break;}}}}

// A guest keeps its own copy of the world, so it can take over if the host leaves.
class Shadow{
  load(m){this.code=m.room;this.w=structuredClone({seed:m.seed,nextId:m.nextId,pvp:m.pvp,nations:m.nations,ents:m.ents,villages:m.villages,cos:m.cos,year:m.year,hist:m.hist,rules:m.rules||{},...(m.ex||{})});this.edits=new Map();for(let i=0;i<m.edits.length;i+=2)this.edits.set(m.edits[i],m.edits[i+1]);}
  see(m){const w=this.w;if(m.t==='welcome'){this.load(m);return;}if(!w)return;const e=id=>w.ents.find(x=>x.id===id);switch(m.t){case 'edit':for(let i=0;i<m.c.length;i+=2)this.edits.set(m.c[i],m.c[i+1]);break;case 'nations':w.nations=m.nations;break;case 'villages':w.villages=m.v;break;case 'pvp':w.pvp=m.on;break;case 'cos':w.cos=m.cos;break;case 'year':w.year=m.year;break;case 'rules':w.rules=m.r;break;case 'digs':w.digs=m.d;break;case 'fronts':w.fronts=m.f;break;case 'outs':w.outs=m.o;break;case 'debts':w.debts=m.d;break;case 'deals':w.deals=m.d;w.dues=m.u;break;case 'jail':w.jail=m.j;break;case 'orbit':w.sky=m.o;break;case 'era':w.year=m.to;w.hist=m.hist;break;
    case 'ent':w.ents.push(structuredClone(m.e));break;case 'ev':if(e(m.id))e(m.id).p=m.p;break;case 'ehp':if(e(m.id))e(m.id).hp=m.hp;break;case 'egone':w.ents=w.ents.filter(x=>x.id!==m.id);break;}}
  async save(){if(!this.w)return;const ids=[...(this.w.cos||[]),...this.w.nations,...this.w.ents,...(this.w.villages||[])].map(x=>x.id);this.w.nextId=Math.max(this.w.nextId||1,...ids.map(i=>i+1));await Worlds.put(this.code,structuredClone({...this.w,edits:[...this.edits].flat(),at:Date.now()}));}}

// ---------- what the game talks to instead of a WebSocket ----------
class Link{
  constructor(){this.readyState=0;this.run=0;this.onopen=this.onmessage=this.onclose=()=>{};Link.now=this;setTimeout(()=>{this.readyState=1;this.onopen();},0);}
  get bufferedAmount(){return this.pipe?this.pipe.buffered:0;}
  give(d){try{this.onmessage({data:d});}catch(e){console.warn('Ignored a bad message',e);}}
  tell(o){this.give(JSON.stringify(o));}
  send(d){if(typeof d!=='string'){if(this.host)this.host.voice(this.me,d.buffer||d);else this.pipe?.send(d);return;}
    const m=JSON.parse(d);if(m.t==='hello'){this.hello(m);return;}if(m.t==='hub'){this.leave();return;}if(m.t==='lobbies'){this.tell({t:'lobbies',list:[],online:0});return;}
    if(this.host)setTimeout(()=>{try{this.host?.msg(this.me,m);}catch(e){console.warn(e);}},0);else this.pipe?.send(d,m.t==='pose'||m.t==='ev');}
  leave(){this.run++;const h=this.host,p=this.pipe,b=this.broker,g=this.guests||[],s=this.shadow;this.host=this.pipe=this.broker=this.shadow=null;this.guests=[];clearInterval(this.watch);if(p){p.onclose=()=>{};p.send('{"t":"bye"}');setTimeout(()=>p.close(),80);}if(s)s.save();
    if(h){h.stop();for(const q of g){q.onclose=()=>{};q.send('{"t":"bye"}');setTimeout(()=>q.close(),80);}}b?.close();}
  drop(){if(this.readyState===3)return;this.leave();this.readyState=3;this.onclose();}
  async hello(m){this.leave();const run=this.run,live=()=>run===this.run,code=String(m.room||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,20);
    if(!m.pub){if(code.length<3||code.startsWith('public'))return this.tell({t:'say',msg:'That code cannot be used. Try another.'});const own=await Worlds.get(code);const r=await this.tryRoom(code,m,!!own||m.create,live);if(!live())return;
      if(r==='none')this.tell({t:'nocode',code});else if(r==='full')this.tell({t:'say',msg:'That world is full.'});else if(r==='fail'){if(G.joined&&!G.hub)this.drop();else this.tell({t:'say',msg:'Someone has that world open, but this network could not connect to them.'});}return;}
    const want=/^public-\d+$/.test(code)?[code]:[];for(let i=1;i<=20;i++)if(!want.includes('public-'+i))want.push('public-'+i);let tries=0;for(const c of want){const r=await this.tryRoom(c,m,true,live);if(!live()||r==='ok')return;if(r==='fail'&&++tries>3)break;}
    if(!live())return;if(G.joined&&!G.hub)this.drop();else this.tell({t:'say',msg:'Could not connect to a public lobby from this network.'});}
  // Open the room ourselves if nobody has it, otherwise connect to the player who does.
  async tryRoom(code,m,mayHost,live){let b=null;
    if(mayHost){b=await Broker.open(PRE+code);if(!live()){b.close?.();return 'ok';}if(b==='offline'){await this.startHost(code,m,null,live);if(live())setTimeout(()=>toast('Playing alone: the connection service cannot be reached.'),600);return 'ok';}if(b!=='taken'){await this.startHost(code,m,b,live);return 'ok';}}
    b=await Broker.open(PRE+'guest-'+rid());if(!live()){b.close?.();return 'ok';}if(typeof b==='string'){return mayHost?'fail':'none';}return this.startGuest(code,m,b,live);}
  async startHost(code,m,b,live){const u=await hashId(await hashId(uid+':'+code)),w=await Worlds.get(code);if(!live()){b?.close();return;}const h=this.host=new World(code,!!m.pub,w?structuredClone(w):null),pipes=new Map();this.broker=b;this.guests=[];this.me={send:d=>{const run=this.run;queueMicrotask(()=>{if(run===this.run)this.give(d);});}};h.hostC=this.me;h.join(this.me,m,u);if(!b)return;
    const keep=bk=>{bk.on=s=>{if(!s.src||!s.payload||typeof s.payload.connectionId!=='string')return;const k=s.src+s.payload.connectionId;let p=pipes.get(k);if(s.type==='OFFER'&&!p){if(pipes.size>40)return;p=new Pipe(bk,s.src,s.payload.connectionId);pipes.set(k,p);this.guests.push(p);this.guest(h,p,()=>{pipes.delete(k);this.guests=this.guests.filter(x=>x!==p);});}p?.signal(s);};
      bk.lost=async()=>{while(this.host===h){await sleep(3000);if(this.host!==h)return;const n=await Broker.open(PRE+code);if(typeof n==='string')continue;if(this.host!==h){n.close();return;}this.broker=n;keep(n);return;}};};keep(b);}
  guest(h,p,gone){const c={send:(d,f)=>p.send(d,f)};let inn=false,busy=false,n=0,t=performance.now();const dog=setInterval(()=>{if(performance.now()-p.heard>20000)p.close();},4000);p.onclose=()=>{clearInterval(dog);gone();if(inn)h.leave(c);};
    p.onmsg=async d=>{const q=performance.now();if(q-t>1000){t=q;n=0;}if(++n>400)return;if(typeof d!=='string'){if(inn)h.voice(c,d);return;}if(d.length>400000)return;try{const m=JSON.parse(d);if(!inn){if(m.t!=='hello'||busy||typeof m.uid!=='string'||m.uid.length<8||m.uid.length>60)return;busy=true;const u=await hashId(m.uid);if(!p.shut&&this.host===h)inn=h.join(c,m,u);if(!inn)busy=false;return;}if(m.t==='bye'||m.t==='hub'){p.close();return;}h.msg(c,m);}catch(e){console.warn('Ignored a bad message',e);}};}
  startGuest(code,m,b,live){return new Promise(ok=>{const p=new Pipe(b,PRE+code,'dc_'+rid()),sh=new Shadow();let done=false,heard=false;const end=v=>{if(done)return;done=true;clearTimeout(limit);if(v!=='ok'){p.onclose=()=>{};p.close();b.close();}ok(v);},limit=setTimeout(()=>end(heard||m.create||m.pub?'fail':'none'),15000);
    b.on=s=>{if(s.type==='EXPIRE')end(m.create||m.pub?'fail':'none');else if(s.payload?.connectionId===p.sid){heard=true;p.signal(s);}};p.onclose=()=>{if(!done)end('fail');else if(this.pipe===p)sh.save().then(()=>{if(this.pipe===p)this.drop();});};
    p.onopen=()=>hashId(uid+':'+code).then(u=>p.send(JSON.stringify({...m,uid:u})));
    p.onmsg=d=>{if(!live()){end('ok');p.close();return;}if(typeof d!=='string'){this.give(d);return;}let x;try{x=JSON.parse(d);}catch{return;}if(x.t==='full'){end('full');return;}if(x.t==='bye'){p.close();return;}
      if(x.t==='welcome'){this.pipe=p;this.shadow=sh;this.broker=b;x.room=code;let n=0;this.watch=setInterval(()=>{p.send('{"t":"pong"}');if(performance.now()-p.heard>12000)p.close();if(++n%5===0)sh.save();},3000);}
      try{sh.see(x);}catch{}this.give(JSON.stringify(x));if(x.t==='welcome')end('ok');};p.offer().catch(()=>end('fail'));});}}
addEventListener('pagehide',()=>{if(P2P)Link.now?.leave();});
