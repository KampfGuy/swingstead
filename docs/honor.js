'use strict';
// Medals, ranks and officer squads. Propaganda: posters, radio, leaflets and each nation's newspaper.
const MRANK=[{n:'Private',a:'Pvt.',x:0,sq:0},{n:'Corporal',a:'Cpl.',x:10,sq:0},{n:'Sergeant',a:'Sgt.',x:30,sq:2},{n:'Lieutenant',a:'Lt.',x:60,sq:4},{n:'Captain',a:'Capt.',x:120,sq:8},
  {n:'Major',a:'Maj.',x:220,sq:12},{n:'Colonel',a:'Col.',x:380,sq:16},{n:'Field marshal',a:'F.M.',x:600,sq:24}];
const MEDALS={star:['Iron Star','Defeat 10 enemies','#c2c8d6'],tank:['Tank Breaker','Destroy 3 enemy tanks','#8c9a7e'],sea:['Sea Wolf','Sink 3 enemy boats','#4f80d8'],sky:['Sky Ace','Shoot down 3 enemy planes','#96d8ff'],
  lib:['Liberator','Help take 3 villages','#f2bf40'],orbit:['Star Voyager','Reach orbit','#d8d8ff'],moon:['Moon Walker','Land on the Moon','#e6e6cc'],spy:['Shadow Cross','Pull off a spy job','#4a3f55'],vet:['Veteran','Reach the rank of captain','#cc4d4d']};
const mrankOf=x=>{let r=0;MRANK.forEach((q,i)=>{if(x>=q.x)r=i;});return r;};
const SLOGAN=['Your voice, your vote, your nation.','One crown, one people.','Many hands, one harvest.','Work hard and grow rich.','Strength through discipline.','Progress never sleeps.',
  'Keep the faith, keep the peace.','Bread, work and dignity for all.','The leader sees the way. Follow.','Glory to the nation. Keep your papers in order.'],slogan=n=>SLOGAN[n.ideo||0]||SLOGAN[0];
const PAPER=['The # Herald','The Royal # Gazette','Voice of the # People','The # Ledger','# Front Line','The # Review','The # Bell','# Workers\' Truth','The # Banner','The Iron # Courier'];

// =============== host ===============
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.honOf=function(u){this.hon=this.hon||{};return this.hon[u]||(this.hon[u]={x:0,m:[],k:{}});};
  W.merit=function(c,xp,kind){const h=this.honOf(c.u),r0=mrankOf(h.x);h.x+=xp;if(kind)h.k[kind]=(h.k[kind]||0)+1;const k=h.k;
    const give=id=>{if(h.m.includes(id))return;h.m.push(id);this.to(c,{t:'medal',id});this.shout(`${c.name} was awarded the ${MEDALS[id][0]}`,true);};
    if((k.s||0)+(k.t||0)+(k.b||0)+(k.p||0)>=10)give('star');if((k.t||0)>=3)give('tank');if((k.b||0)>=3)give('sea');if((k.p||0)>=3)give('sky');if((k.lib||0)>=3)give('lib');if(k.orbit)give('orbit');if(k.moon)give('moon');if(k.spy)give('spy');
    const r=mrankOf(h.x);if(r>=4)give('vet');if(r>r0){this.to(c,{t:'promo',r});this.shout(`${c.name} is promoted to ${MRANK[r].n}`,true);this.cast({t:'look',p:this.pp(c)});}this.to(c,{t:'hon',h});this.dirty=true;};
  wrap('pp',function(b,c){return {...b.call(this,c),rk:mrankOf(this.hon?.[c.u]?.x||0),spy:c.spy||0};});
  wrap('ex',function(b){return {...b.call(this),hon:this.hon||{}};});
  // Enemies a player defeats earn experience. Villagers and wagons earn none.
  wrap('uhit',function(b,c,m){const u=this.units.find(u=>u.id===m.id&&u.hp>0);if(u&&c.spy&&u.side===c.spy&&this.unmask)this.unmask(c,'attacked one of their own');
    const foe=u&&c.pos&&u.k!=='v'&&u.k!=='w'&&this.hostile(this.facP(c),this.facU(u));b.call(this,c,m);if(foe&&u.hp<=0)this.merit(c,u.k==='s'||u.k==='r'?1:4,u.k==='r'?'s':u.k);});
  wrap('takeover',function(b,v,f,peace){const r=b.call(this,v,f,peace);if(f&&f[0]==='n'&&v.own===+f.slice(1))for(const c of this.c)if(c.pos&&this.nat(c.u)?.id===v.own&&flat2(c.pos[0],c.pos[2],v.x,v.z)<70)this.merit(c,peace?6:10,'lib');return r;});
  wrap('leave',function(b,c){for(const u of this.units)if(u.gang===c.u&&u.sq){u.gang=0;u.sq=0;}return b.call(this,c);});
  // Officers lead squads of their nation's soldiers. Squad soldiers follow them, or hold where they are told.
  W.squad=function(c,m){const n=this.nat(c.u);if(!n||!c.pos)return this.say(c,'Join a nation to lead its soldiers.');const r=mrankOf(this.honOf(c.u).x),size=MRANK[r].sq,mine=this.units.filter(u=>u.gang===c.u&&u.sq&&u.hp>0),reset=()=>{for(const u of mine){u.goal=u.path=null;u.th=0;}};
    if(m.op==='free'){for(const u of mine){u.gang=0;u.sq=0;}reset();this.orders.delete('g'+c.u);return this.say(c,'Your squad returns to its garrisons.');}
    if(m.op==='hold'){if(!mine.length)return this.say(c,'You have no squad.');this.orders.set('g'+c.u,{m:'hold',u:c.u,x:c.pos[0],z:c.pos[2]});reset();return this.say(c,'Your squad holds this spot.');}
    if(m.op==='follow'){if(!mine.length)return this.say(c,'You have no squad.');this.orders.delete('g'+c.u);reset();return this.say(c,'Your squad follows you.');}
    if(!size)return this.say(c,'Sergeants and above lead soldiers. Earn your stripes in battle first.');const want=size-mine.length;if(want<=0)return this.say(c,`Your squad is full: ${mine.length} soldiers.`);
    const x=c.pos[0],z=c.pos[2],pool=this.units.filter(u=>u.k==='s'&&u.side===n.id&&u.hp>0&&!u.gang&&!u.mis&&!u.esc&&!u.wf&&!u.dug&&!u.ck&&flat2(u.x,u.z,x,z)<160).sort((p,q)=>flat2(p.x,p.z,x,z)-flat2(q.x,q.z,x,z)).slice(0,want);
    if(!pool.length)return this.say(c,`No free soldiers of ${n.name} are near you. Go to one of your villages.`);for(const u of pool){u.gang=c.u;u.sq=1;u.goal=u.path=null;u.th=0;}this.orders.delete('g'+c.u);
    this.say(c,`${pool.length} soldiers fall in behind you. Squad: ${mine.length+pool.length} of ${size}.`);};
  // Propaganda.
  W.prop=function(c,m){const n=this.nat(c.u);if(!n)return this.say(c,'Found or join a nation first.');const pay=k=>{if(n.gold<k){this.say(c,`That costs ${k} glint. ${n.name} has ${n.gold}.`);return false;}n.gold-=k;return true;};
    if(m.op==='posters'){if((n.pp||0)>this.now)return this.say(c,'Your posters are still up.');if(!pay(20))return;n.pp=this.now+360;n.ppOn=1;this.shout(`Posters go up across ${n.name}: "${slogan(n)}"`,true);}
    else if(m.op==='radio'){if(ageOf(n)<1)return this.say(c,'Radio arrives in the 1930s.');if((n.rd||0)>this.now)return this.say(c,'Your broadcasts are still running.');if(!pay(40))return;n.rd=this.now+300;n.rdOn=1;this.shout(`${n.name} broadcasts to the world: "${slogan(n)}"`);}
    else if(m.op==='leaflets'){const v=this.vil(m.v);if(!v||v.own===n.id||v.ruin)return;if(v.own&&(n.ally||[]).includes(v.own))return this.say(c,'They are your allies.');if(!pay(25))return;
      if(!v.own){this.befriend(n,v,30);if(!v.own)this.say(c,`Leaflets fall over ${v.name}. Friendship ${v.fr?.[n.id]??0} of 100.`);}
      else{v.lf={n:n.id,t:this.now+300};const t=this.natId(v.own);let k=0;if(Math.random()<.45){const home=this.villages.filter(x=>x.own===n.id).sort((a,b)=>flat2(a.x,a.z,v.x,v.z)-flat2(b.x,b.z,v.x,v.z))[0];
        if(home)for(const u of this.units)if(k<3&&u.k==='s'&&u.vil===v.id&&u.side===v.own&&u.hp>0&&!u.gang&&!u.ck){u.side=n.id;u.vil=home.id;u.tg=null;u.mis=null;u.goal=u.path=null;v.s=Math.max(0,(v.s||1)-1);k++;}}
        this.hc.clear();this.vd=true;this.shout(`Leaflets from ${n.name} rain over ${v.name}${k?`. ${k} soldiers of ${t?.name||'its army'} desert to them`:''}`);}}
    this.cNations();};
  wrap('moodGoal',function(b,v){let g=b.call(this,v);const n=this.natId(v.own);if(!n)return g;if((n.pp||0)>this.now)g+=12;if((n.rd||0)>this.now)g+=6;if(v.lf&&v.lf.t>this.now&&v.lf.n!==n.id)g-=15;
    for(const o of this.nations)if((o.rd||0)>this.now&&o.war?.includes(n.id))g-=6;return g;});
  wrap('payday',function(b){b.call(this);for(const n of this.nations){if(!n.ai||n.gold<90)continue;if((n.pp||0)<this.now&&Math.random()<.05){n.gold-=20;n.pp=this.now+360;n.ppOn=1;}
    if(n.war?.length&&ageOf(n)>=1&&(n.rd||0)<this.now&&Math.random()<.04){n.gold-=40;n.rd=this.now+300;n.rdOn=1;this.shout(`${n.name} broadcasts to the world: "${slogan(n)}"`,true);}}});
  wrap('tick',function(b){b.call(this);if(!this.villages)return;let ch=false;for(const n of this.nations){if(n.ppOn&&(n.pp||0)<this.now){n.ppOn=0;ch=true;}if(n.rdOn&&(n.rd||0)<this.now){n.rdOn=0;ch=true;}}if(ch)this.cNations();
    for(const c of this.c){if(!c.pos)continue;const h=this.honOf(c.u);if(!c.honSent){c.honSent=1;this.to(c,{t:'hon',h});}
      if(c.pos[1]>ORB-200&&!h.k.orbit)this.merit(c,5,'orbit');if(!h.k.moon&&dist(c.pos,MOON)<MR+25)this.merit(c,20,'moon');
      let sq=0;for(const u of this.units)if(u.gang===c.u&&u.sq&&u.hp>0)sq++;if(sq!==c.sqn){c.sqn=sq;this.to(c,{t:'squad',n:sq});}}});
  wrap('msg',function(b,c,m){if(m.t==='squad'){if(this.villages)this.squad(c,m);return;}if(m.t==='prop'){if(this.villages)this.prop(c,m);return;}return b.call(this,c,m);});}

// =============== client ===============
G.hon=null;G.sqn=0;
{const w=NET.welcome;NET.welcome=m=>{w(m);G.hon=null;G.sqn=0;};}
NET.hon=m=>{G.hon=m.h;M.dirty=true;};NET.squad=m=>{G.sqn=m.n;M.dirty=true;};
NET.medal=m=>{const d=MEDALS[m.id];if(!d)return;toast(`You were awarded the ${d[0]}: ${d[1].toLowerCase()}.`);[523,659,784,1047].forEach((f,i)=>setTimeout(()=>snd(f,f,.35,.12,'triangle'),i*120));};
NET.promo=m=>{const r=MRANK[m.r];if(!r)return;toast(`Promoted to ${r.n}!`+(r.sq?` You can lead ${r.sq} soldiers. Open World, Medals.`:''));[392,523,659,784,1047].forEach((f,i)=>setTimeout(()=>snd(f,f,.3,.12,'square'),i*110));};
TABS.World.push('Medals');TABS.Nation.push('Press');TABN.Press='Press';
PAGES.Medals=({text,btn,g,n})=>{const h=G.hon||{x:0,m:[],k:{}},r=mrankOf(h.x),R=MRANK[r],nx=MRANK[r+1];text('Medals and rank',40,116,32,750);text(R.n,40,160,30,750);
  if(nx){const f=(h.x-R.x)/(nx.x-R.x);g.fillStyle='#d8cfbf';g.fillRect(40,176,420,16);g.fillStyle='#e0a23b';g.fillRect(40,176,420*clamp(f,0,1),16);text(`${h.x} experience. ${nx.n} at ${nx.x}.`,480,190,19,500);}else text(`${h.x} experience. The highest rank there is.`,40,196,19,500);
  const k=h.k||{};text(`Defeated: ${k.s||0} soldiers, ${k.t||0} tanks, ${k.b||0} boats, ${k.p||0} planes. Villages taken: ${k.lib||0}.`,40,226,19,500,'#241a3b',920);
  text('Medals',40,268,24,750);Object.entries(MEDALS).forEach(([id,[nm,d,col]],i)=>{const x=40+(i%3)*314,y=284+Math.floor(i/3)*66,has=(h.m||[]).includes(id);g.globalAlpha=has?1:.28;g.fillStyle=col;g.beginPath();g.arc(x+22,y+26,20,0,7);g.fill();g.strokeStyle='#241a3b';g.lineWidth=3;g.stroke();g.fillStyle='#c2333a';g.fillRect(x+14,y-2,16,10);g.globalAlpha=1;
    text(nm,x+52,y+22,20,700,has?'#241a3b':'#8a8296',250);text(d,x+52,y+44,15,500,has?'#241a3b':'#8a8296',250);});
  text('Your squad',40,508,24,750);if(!n)text('Join a nation to lead its soldiers.',40,540,20,500);else if(!R.sq)text('From sergeant up you can lead soldiers of your nation. Defeat enemies, take villages and fly to space to rise.',40,540,19,500,'#241a3b',920);
  else{text(`As ${R.n.toLowerCase()} you can lead ${R.sq} soldiers. Your squad: ${G.sqn}.`,40,540,20,600);btn(G.sqn?'Call more soldiers':'Gather a squad',40,560,240,56,()=>send({t:'squad',op:'lead'}),{bg:'#ffcf6b',z:20});
    btn('Follow me',292,560,190,56,()=>send({t:'squad',op:'follow'}),{z:20});btn('Hold here',494,560,190,56,()=>send({t:'squad',op:'hold'}),{z:20});btn('Dismiss',696,560,190,56,()=>send({t:'squad',op:'free'}),{z:20});
    text('Soldiers near you join from your own villages. They follow you into battle.',40,650,18,500);}};
const newsWrap=(s,k)=>{const o=[];let l='';for(const w of s.split(' ')){if((l+' '+w).length>k&&l){o.push(l);l=w;}else l=l?l+' '+w:w;}if(l)o.push(l);return o;};
function spin(s,n){const me=n.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),harsh=(n.ideo||0)>=8||n.ideo===4,bad=new RegExp(`conquered .* from ${me}|against ${me}|treasury of ${me}|destroyed a .* of ${me}|spy of ${me}|${me} lost|${me} collapsed`).test(s);
  if(bad)return harsh?null:'Hard days: '+s;if(s.startsWith(n.name)&&/conquered|landed on the Moon|enters the/.test(s))return 'Glory! '+s;return s;}
PAGES.Press=({text,btn,g,n})=>{if(!n){text('Found or join a nation to run its press.',40,140,24,600);return;}const paper=(PAPER[n.ideo||0]||PAPER[0]).replace('#',n.name);
  g.fillStyle='#efe6d2';g.fillRect(36,104,560,612);g.fillStyle='#241a3b';g.fillRect(52,166,528,3);g.fillRect(52,196,528,1);text(paper,52,152,paper.length>26?26:32,800,'#1d1a24',528);text(`"${slogan(n)}"`,52,186,15,500,'#1d1a24',528);
  const all=(G.news||[]).map(x=>x[1]),ours=all.filter(s=>s.includes(n.name)).map(s=>spin(s,n)).filter(Boolean),abroad=all.filter(s=>!s.includes(n.name)).slice(0,4);let y=230;
  const head=ours[0]||`All is calm in ${n.name}. The harvest is good.`;for(const l of newsWrap(head,34).slice(0,3)){text(l,52,y,26,800,'#1d1a24',528);y+=32;}y+=8;
  for(const s of ours.slice(1,4))for(const l of newsWrap(s,58).slice(0,2)){text(l,52,y,16,600,'#1d1a24',528);y+=21;}y+=12;g.fillRect(52,y-14,528,1);text('From abroad',52,y+6,17,800,'#1d1a24');y+=28;
  for(const s of abroad)for(const l of newsWrap(s,62).slice(0,2)){if(y>700)break;text(l,52,y,15,500,'#1d1a24',528);y+=19;}
  const X=620;text('Propaganda',X,128,26,750);const t=worldT(),ppOn=!!n.ppOn,rdOn=!!n.rdOn;
  btn(ppOn?'Posters are up':'Put up posters (20)',X,146,364,54,()=>send({t:'prop',op:'posters'}),{on:ppOn,z:19,bg:'#ffcf6b'});text('Your villages grow happier for six minutes.',X,218,16,500,'#241a3b',364);
  btn(rdOn?'On the air':ageOf(n)<1?'Radio: from the 1930s':'Radio broadcast (40)',X,236,364,54,()=>send({t:'prop',op:'radio'}),{on:rdOn,z:19});text('Cheers your villages and unsettles those of your enemies.',X,308,16,500,'#241a3b',364);
  text('Drop leaflets (25)',X,346,20,750);text('Win free villages over, or make enemy soldiers desert.',X,368,15,500,'#241a3b',364);
  const near=G.villages.filter(v=>v.own!==n.id&&!v.ruin&&!(v.own&&(n.ally||[]).includes(v.own))).sort((a,b)=>flat2(a.x,a.z,P.head[0],P.head[2])-flat2(b.x,b.z,P.head[0],P.head[2])).slice(0,5);
  near.forEach((v,i)=>btn(`${v.name}${v.own?' ('+(nation(v.own)?.name||'')+')':''}, ${far2(v)} m`,X,384+i*52,364,46,()=>send({t:'prop',op:'leaflets',v:v.id}),{z:16}));};
// Posters on a board in every village of a nation whose campaign is running.
const posters=new Map();function posterTex(n){const k=n.id+n.c1+n.c2+(n.ideo||0)+n.name;let t=posters.get(k);if(t)return t;if(posters.size>24){const [a,o]=posters.entries().next().value;gl.deleteTexture(o.t);posters.delete(a);}
  t=makeTex(256,352);const g=t.g;g.fillStyle=n.c2||'#f5efe2';g.fillRect(0,0,256,352);g.fillStyle='#241a3b';g.fillRect(8,8,240,336);g.fillStyle='#efe6d2';g.fillRect(14,14,228,324);flag2D(g,28,28,200,133,n);
  g.fillStyle='#241a3b';g.textAlign='center';g.font='800 26px system-ui,sans-serif';g.fillText(n.name.toUpperCase(),128,200,220);g.font='600 20px system-ui,sans-serif';newsWrap(slogan(n),20).slice(0,4).forEach((l,i)=>g.fillText(l,128,236+i*26,220));t.up();posters.set(k,t);return t;}
{const base=buildScene;buildScene=function(...a){base(...a);if(G.hub||!G.villages)return;for(const v of G.villages){const n=nation(v.own);if(!n?.ppOn||v.ruin||flat2(v.x,v.z,P.head[0],P.head[2])>70)continue;const x=v.x+4.5,z=v.z+4.5,y=surf(x,z);
  put(SHAPE.cube,trs([x,y+1,z],Y0,[.16,2,.16]),[.35,.26,.2]);putTex(posterTex(n),trs([x,y+2.25,z],P.headQ,[1.36,1.86,1]));}};}
