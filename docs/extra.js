'use strict';
// World rules, home bases, company headquarters and private armies.

// ---------- rules the host can change: [name, on at first, what it does] ----------
const RULES={op:['Overpowered guns',true,'Guns that hit very hard or very fast'],boom:['Explosions',true,'Rockets, grenades and exploding shells'],wreck:['Explosions break blocks',true,'Off: blasts hurt, but builds stay whole'],cannon:['Cannons on machines',true,'Ships, planes and artillery can fire'],
  army:['Army tanks, boats, planes',true,'Off: nations and companies hire soldiers only'],raid:['Raiders',true,'Bandits attack villages now and then'],war:['AI attacks on players',true,'Off: AI nations only fight each other'],leap:['Twenty-year jumps',true,'When you are knocked out alone'],
  home:['Teleporting home',true,'The Home page in the menu'],bandit:['Outlaws',true,'Players can turn bandit, bosses can hire them'],moon:['Low gravity',false,'Everybody floats']};
const ruleOn=(r,k)=>r?.[k]??RULES[k][1],rule=k=>ruleOn(G.rules,k);

const hqCost=l=>60+l*60,PCOST={s:6,t:28};

// =============== the host's half ===============
// A glass office tower with the company's colour on every floor. l is its level, 1 to 3.
function hqCells(x,y,z,l,cloth){const o=[],P=(a,k,b,q)=>{const Y=y+k;if(inW(x+a,Y,z+b)&&Y>0&&Y<H-1)o.push([x+a,Y,z+b,q]);},F=2+l,T=F*4;for(let a=-8;a<=8;a++)for(let b=-8;b<=8;b++){if(Math.hypot(a,b)>9.5)continue;for(let k=-1;k>-12;k--){if(k<-2&&getB(x+a,y+k,z+b))break;P(a,k,b,k<-1?2:Math.abs(a)<5&&Math.abs(b)<5?10:4);}for(let k=0;k<T+8;k++)P(a,k,b,0);}
  for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){const ea=Math.abs(a)===4,eb=Math.abs(b)===4;for(let k=0;k<T;k++){const f=k%4===3;if(ea&&eb)P(a,k,b,8);else if(ea||eb){if(!(k<3&&(Math.abs(a)<2||Math.abs(b)<2)))P(a,k,b,f?cloth:9);}else if(f&&!(a>1&&b>1))P(a,k,b,7);}if(ea||eb)P(a,T,b,(a+b)&1?cloth:8);}
  for(const [a,b] of [[-3,-3],[3,-3],[-3,3]])for(let k=2;k<T;k+=4)P(a,k,b,12);P(-1,0,-2,7);P(0,0,-2,7);P(1,0,-2,7);P(0,1,-2,21);for(let k=T;k<T+5;k++)P(0,k,0,8);P(0,T+5,0,12);return o;}
const clothOf=c=>{const q=hex(c);let b=19,d=9;for(const i of [11,19,20,21,22,23,24]){const e=dist(q,blockCol[i][0].slice(0,3));if(e<d){d=e;b=i;}}return b;};

Object.assign(World.prototype,{
  R(k){return ruleOn(this.rules,k);},dmg(d){return clamp(d,0,this.R('op')?100:45);},coId(id){return (this.cos||[]).find(c=>c.id===id);},
  base(u){return u.co?this.coId(u.co)?.hq||null:this.vil(u.vil);},
  // A private army shares the friends and enemies of the person who owns it.
  asOwner(f){if(f[0]!=='c')return f;const co=this.coId(+f.slice(1)),u=co?.mh[0];if(!u)return f;const n=this.nat(u);return n?'n'+n.id:'u'+u;},
  hired(co,k){const h=co.hq,p=this.spot(k,h.x+.5,h.z+.5,h.y,6,9)||[h.x+.5,h.z+7.5,h.y],u=this.mk(k,co.id,0,...p);u.co=co.id;return u;},
  place(cells){const l=new Map();for(const q of cells)l.set(key(q[0],q[1],q[2]),q[3]);const c=[];for(const [k,b] of l)if(vox[k]!==b){this.edits.set(k,b);c.push(k,b);}this.dirty=true;for(let i=0;i<c.length;i+=12000)this.cast({t:'edit',c:c.slice(i,i+12000)});},
  hq(c,co){const pay=k=>{if(co.cash<k){this.say(c,`That costs ${k} glint. ${co.name} has ${co.cash}.`);return false;}co.cash-=k;return true;};
    if(co.hq){if(co.hq.l>=3)return this.say(c,'Your headquarters is as tall as the law allows.');if(!pay(hqCost(co.hq.l)))return;co.hq.l++;this.shout(`${co.name} raised its headquarters`);}
    else{if(!c.pos)return;const x=Math.floor(c.pos[0]),z=Math.floor(c.pos[2]),o=this.owner(x,z),hs=[[0,0],[6,6],[-6,6],[6,-6],[-6,-6]].map(([a,b])=>{let h=groundY(x+a,z+b);while(h>1&&!EARTH.has(getB(x+a,h-1,z+b)))h--;return h;}),y=Math.max(...hs);
      if(x<20||z<20||x>N-20||z>N-20)return this.say(c,'Too close to the edge of the world.');if(o&&o!==this.nat(c.u))return this.say(c,`${o.name} owns this land. Pick another spot.`);if(this.villages.some(v=>flat2(v.x,v.z,x,z)<36))return this.say(c,'Too close to a village.');if(this.cos.some(q=>q.hq&&flat2(q.hq.x,q.hq.z,x,z)<26))return this.say(c,'Too close to another headquarters.');
      if(y<=SEA||y-Math.min(...hs)>9)return this.say(c,'Find flatter, drier ground.');if(!pay(hqCost(0)))return;co.hq={x,y,z,l:1};co.force={s:0,t:0};this.shout(`${co.name} opened its headquarters`);}
    const h=co.hq;this.place(hqCells(h.x,h.y,h.z,h.l,clothOf(co.c1)));for(const q of this.c)if(q.pos&&Math.max(Math.abs(q.pos[0]-h.x-.5),Math.abs(q.pos[2]-h.z-.5))<9)this.to(q,{t:'tp',p:[h.x+.5,h.y+1.5,h.z+7]});this.cCos();},
  pmc(c,co,m){if(!co.hq)return this.say(c,'Build a headquarters first.');const k0=co.id+':0',tell=s=>this.say(c,s);
    if(m.m==='hire'){const k=m.k==='t'?'t':'s',q=clamp(int(m.q||1),1,100);if(k==='t'&&!this.R('army'))return tell('The host turned off army tanks.');const p=PCOST[k]*q;if(co.cash<p)return tell(`That costs ${p} glint. ${co.name} has ${co.cash}.`);co.cash-=p;for(let i=0;i<q;i++)this.hired(co,k);this.count();tell(k==='t'?`${q} tank${q>1?'s':''} ready.`:`${q} contractor${q>1?'s':''} hired.`);return this.cCos();}
    if(m.m==='contracts')return this.contracts(c,co);
    if(m.m==='take'){const j=c.con?.[int(m.i)];if(!j)return;if(co.job)return tell('Finish your current contract first.');if(!co.force?.s&&!co.force?.t)return tell('Hire some contractors first.');const v=this.vil(j.v),a=this.natId(j.a);if(!v||j.k==='strike'&&(!a||!v.own||v.own===a.id))return tell('That contract is gone.');co.job={...j};c.con=null;this.pmcGo(co,c,v,j.k==='guard'?'post':'attack');
      if(j.k==='guard'){const t=Math.random()*6.28,x=clamp(v.x+Math.cos(t)*60,10,N-10),z=clamp(v.z+Math.sin(t)*60,10,N-10);if(groundY(x,z)>SEA)this.party('r',-1,0,x,z,{v:v.id,t:this.now+280},4+Math.floor(Math.random()*4),0);}
      this.shout(j.k==='guard'?`${co.name} is now guarding ${v.name}`:`${a.name} hired ${co.name} to take ${v.name}`);return this.cCos();}
    if(m.m==='quit'){co.job=null;this.orders.delete(k0);tell('Contract cancelled.');return this.cCos();}
    if(m.m==='attack'){const v=this.vil(m.v),n=this.nat(c.u);if(!v||n&&v.own===n.id)return;if(n&&(n.ally||[]).includes(v.own))return tell('They are your allies.');co.job=null;this.pmcGo(co,c,v,'attack');this.shout(`${co.name} is marching on ${v.name}`);return this.cCos();}
    if(m.m==='guard'){this.orders.delete(k0);tell('Your contractors head back to headquarters.');}else if(['follow','hold'].includes(m.m)){this.orders.set(k0,{m:m.m,u:c.u,x:c.pos[0],z:c.pos[2]});tell(m.m==='follow'?'Your contractors are on their way.':'Your contractors will hold this spot.');}this.freeUp(co);},
  freeUp(co){for(const u of this.units)if(u.co===co.id){u.goal=u.path=null;u.inn=false;}},
  pmcGo(co,c,v,how){const f='c'+co.id;if(how==='attack'){this.foes.set((v.own?'n'+v.own:'v'+v.id)+f,this.now+900);this.hc.clear();this.orders.set(co.id+':0',{m:'attack',v:v.id,u:c.u});}else this.orders.set(co.id+':0',{m:'hold',x:v.x+.5,z:v.z+.5,u:c.u});this.freeUp(co);},
  contracts(c,co){const l=[],h=co.hq,near=v=>flat2(v.x,v.z,h.x,h.z),by=[...this.villages].sort((a,b)=>near(a)-near(b));for(const v of by.filter(v=>v.n>0&&v.raid!==1&&v.own!==this.nat(c.u)?.id).slice(0,6).sort(()=>Math.random()-.5).slice(0,2))l.push({k:'guard',v:v.id,a:v.own||0,s:120,pay:Math.round(26+near(v)/14)});
    const t=by.filter(v=>v.own&&v.own!==this.nat(c.u)?.id).flatMap(v=>this.nations.filter(a=>a.ai&&a.war.includes(v.own)).map(a=>[a,v]))[0];if(t)l.push({k:'strike',v:t[1].id,a:t[0].id,pay:Math.round(50+t[1].s*4+near(t[1])/10)});c.con=l;this.to(c,{t:'cons',l});},
  // A private army took a village: it goes to whoever pays, or is looted and let go.
  coTake(v,id){const co=this.coId(id);if(!co)return;const j=co.job,hit=j&&j.k==='strike'&&j.v===v.id,n=hit?this.natId(j.a):this.nat(co.mh[0]),old=v.own;this.orders.delete(id+':0');
    if(n)this.takeover(v,'n'+n.id,false);else{const other=this.villages.find(o=>o!==v&&old&&o.own===old);for(const u of this.units)if(u.vil===v.id&&u.side===old&&!u.mis){if(u.k==='v'||!old){u.side=0;u.tg=null;}else if(other)u.vil=other.id;else u.hp=0;}this.own(v,0);for(const k of [...this.foes.keys()])if(k.endsWith('c'+id))this.foes.delete(k);this.hc.clear();const loot=this.now>(v.lootAt||0)?10+v.n*2:0;v.lootAt=this.now+900;co.cash+=loot;this.shout(`${co.name} emptied the tills of ${v.name}`+(loot?` and left with ${loot} glint`:', which were already empty'));const on=this.natId(old);if(on?.ai&&!other){this.fall(on);this.shout(on.name+' has fallen!');}this.cNations();}
    if(hit){co.cash+=j.pay;co.job=null;this.shout(`${co.name} earned ${j.pay} glint in ${v.name}`);}this.freeUp(co);this.cCos();},
  duty(){for(const co of this.cos||[]){const j=co.job;if(!j)continue;const v=this.vil(j.v),men=this.units.filter(u=>u.co===co.id&&u.hp>0),end=s=>{co.job=null;this.orders.delete(co.id+':0');this.freeUp(co);this.shout(s);this.cd=true;};
      if(!men.length){end(`${co.name} lost all its contractors and the contract`);continue;}if(!v||(j.k==='guard'?(v.own||0)!==j.a||v.raid===2&&j.s<100:!this.natId(j.a)||v.own===j.a||!v.own)){end(`The contract of ${co.name} was cancelled`);continue;}
      if(j.k==='guard'&&men.some(u=>flat2(u.x,u.z,v.x,v.z)<34)&&!this.units.some(u=>u.side<0&&flat2(u.x,u.z,v.x,v.z)<45)){j.s--;if(j.s%10===0)this.cd=true;if(j.s<=0){co.cash+=j.pay;end(`${co.name} kept ${v.name} safe and earned ${j.pay} glint`);}}}},
});

{const second=World.prototype.second;World.prototype.second=function(ps){second.call(this,ps);this.duty();if(this.cd){this.cd=false;this.cCos();}};
  const base=World.prototype.msg;World.prototype.msg=function(c,m){switch(m.t){
    case 'rules':{if(!RULES[m.k]||!Object.hasOwn(RULES,m.k))return;if(c!==this.hostC)return this.say(c,'Only the host can change the rules.');this.rules={...this.rules,[m.k]:!!m.on};this.dirty=true;this.cast({t:'rules',r:this.rules});this.cast({t:'say',msg:`${RULES[m.k][0]}: ${m.on?'on':'off'}`});return;}

    case 'rule':if(m.op==='name'){const n=this.nat(c.u),s=str(m.name,20);if(!n)return;if(n.mh[0]!==c.u)return this.say(c,'Only the founder can do that.');if(!s||s===n.name)return;if(this.nations.some(x=>x.name===s))return this.say(c,'That name is taken.');const old=n.name;n.name=s;this.cNations();this.shout(`${old} is now called ${s}`);return;}break;
    case 'trade':{const co=this.villages&&this.coOf(c.u);if(!co)break;if(m.op==='hq')return this.hq(c,co);if(m.op==='pmc'){if(c.pos)this.pmc(c,co,m);return;}if(m.op==='name'){const s=str(m.name,22);if(!s||this.cos.some(x=>x.name===s))return this.say(c,'Pick another name.');const old=co.name;co.name=s;this.shout(`${old} rebranded as ${s}`);return this.cCos();}}}
    return base.call(this,c,m);};}

// =============== every player's half ===============
G.rules={};G.cons=null;
NET.rules=m=>{G.rules=m.r;M.dirty=true;};NET.look=m=>addPlayer(m.p);NET.tp=m=>{if(P.ent)send({t:'unboard'});P.ent=null;teleport(safeSpot(m.p));};NET.cons=m=>{G.cons=m.l;M.dirty=true;};

{const w=NET.welcome;NET.welcome=m=>{G.rules=m.rules||{};G.cons=null;w(m);};}

// ---------- home base ----------
const homes=()=>store.get('homes',{}),safeSpot=p=>bodySolid(p,DN())?[p[0],Math.max(groundY(p[0],p[2]),SEA)+1.4,p[2]]:p.slice();
// kind: 0 a spot you chose, 1 your headquarters, 2 your first village, 3 the middle of the world
function homeSpot(){const s=homes()[G.room];if(Array.isArray(s)&&s.length===3&&s.every(Number.isFinite))return {kind:0,n:'the home you set',p:s};const cp=me().out&&G.outs[G.uid]?.camp;if(cp)return {kind:1,n:'your hideout',p:[cp.x+.5,cp.y+1.5,cp.z+2.5]};const co=myCo();if(co?.hq&&!myNation())return {kind:1,n:'headquarters',p:[co.hq.x+.5,co.hq.y+1.5,co.hq.z+7]};const v=myNation()&&G.villages.find(v=>v.own===me().nat);if(v)return {kind:2,n:v.name,p:[v.x+.5,v.y+1.5,v.z+3.5]};if(co?.hq)return {kind:1,n:'headquarters',p:[co.hq.x+.5,co.hq.y+1.5,co.hq.z+7]};return {kind:3,n:'the middle of the world',p:[MID+.5,groundY(MID,MID)+1.4,MID+.5]};}
function goTo(p,msg){if(G.cell)return toast('You are a prisoner. Pay your ransom or break out.');if(!rule('home'))return toast('The host turned off teleporting.');if(now()-G.hurtAt<5)return toast('Not while someone is shooting at you. Try again in a few seconds.');if(P.ent)send({t:'unboard'});P.ent=null;P.deck=null;for(let i=0;i<14;i++)G.parts.push({p:P.head.slice(),v:[Math.random()*4-2,Math.random()*4,Math.random()*4-2],l:.7,z:.14,c:[.6,1,.9],g:1});teleport(safeSpot(p));remesh(120,P.tele);menu(false);snd(200,1600,.45,.2);toast(msg);}
function setHome(){const h=homes();h[G.room]=P.head.map(v=>Math.round(v*100)/100);const k=Object.keys(h);if(k.length>30)delete h[k[0]];store.set('homes',h);toast('This is your home now.');}

PAGES.Home=({text,btn})=>{const h=homeSpot(),co=myCo(),n=myNation(),v=n&&G.villages.find(v=>v.own===n.id);text('Home base',40,118,32,750);text(`Home is ${h.n}, ${Math.round(flat2(h.p[0],h.p[2],P.head[0],P.head[2]))} m away.`,40,162,24,500);btn('Teleport home',40,194,460,96,()=>goTo(h.p,'You are home'),{bg:'#ff7d66',z:34});btn('Make this spot my home',520,194,464,96,()=>{if(P.ent||P.wetT<1)return toast('Stand on dry land first.');setHome();},{z:28});
  text('Other places',40,346,26,750);btn('Middle of the world',40,372,304,68,()=>goTo([MID+.5,groundY(MID,MID)+1.4,MID+.5],'The middle of the world'),{z:22});if(v)btn(v.name,356,372,304,68,()=>goTo([v.x+.5,v.y+1.5,v.z+3.5],'Welcome back to '+v.name),{z:22});if(co?.hq)btn('Headquarters',672,372,312,68,()=>goTo([co.hq.x+.5,co.hq.y+1.5,co.hq.z+7],'Back to the office'),{z:22});
  if(h.kind===0)btn('Forget the home I set',40,470,304,60,()=>{const q=homes();delete q[G.room];store.set('homes',q);},{z:21});text('You also wake up at home after being knocked out.',40,580,23,500);text(rule('home')?'You cannot teleport for 5 seconds after being hit.':'The host turned off teleporting in this world.',40,616,23,500);};

PAGES.Rules=({text,btn})=>{const host=me().host;text('World rules',40,116,32,750);btn('Back',844,98,140,50,()=>{M.page='Play';},{z:21});text(host?'You are the host. Changes apply to everyone at once.':'Only the host can change these.',40,156,22,500);
  const RH=Object.keys(RULES).length>16?60:68;Object.entries(RULES).forEach(([k,[n,,d]],i)=>{const x=40+i%2*480,y=180+Math.floor(i/2)*RH,on=rule(k);text(n,x,y+22,23,700,'#241a3b',330);text(d,x,y+50,17,500,'#241a3b',335);btn(on?'On':'Off',x+346,y+6,112,56,()=>{if(host)send({t:'rules',k,on:!on});else toast('Only the host can change the rules.');},{on,z:23});});};


function coButtons(btn,co){const h=co.hq;btn(h?h.l>=3?'Headquarters, level 3':`Raise the HQ (${hqCost(h.l)})`:`Build an HQ here (${hqCost(0)})`,40,290,304,66,()=>{if(!h||h.l<3)send({t:'trade',op:'hq'});},{bg:h?undefined:'#ffd9a8',z:22,on:h?.l>=3});btn('Private army',356,290,304,66,()=>{if(!h)return toast('Build a headquarters first.');M.page='Forces';},{z:22});btn('Change the name',672,290,312,66,()=>ask('New company name',co.name,22,s=>send({t:'trade',op:'name',name:s})),{z:22});}
PAGES.Forces=({text,btn})=>{const co=myCo();if(!co?.hq){M.page='Company';return;}const f=co.force||{s:0,t:0},go=o=>send({t:'trade',op:'pmc',...o}),j=co.job,v=j&&vilOf(j.v);text('Private army',40,116,32,750);btn('Back',844,98,140,50,()=>{M.page='Company';},{z:21});text(`${co.name} has ${f.s} contractor${f.s===1?'':'s'}, ${f.t} tank${f.t===1?'':'s'} and ${co.cash} glint.`,40,160,24,500);
  text('Hire',40,208,26,750);[['s',1],['s',10],['t',1],['t',5]].forEach(([k,q],i)=>btn(`${q} ${k==='s'?'contractor':'tank'}${q>1?'s':''} (${q*PCOST[k]})`,40+i*238,230,230,62,()=>go({m:'hire',k,q}),{z:21}));
  text('Orders',40,336,26,750);[['Follow me','follow'],['Hold here','hold'],['Back to HQ','guard']].forEach(([l,k],i)=>btn(l,40+i*238,358,230,62,()=>{go({m:k});menu(false);},{z:23}));btn('Attack...',754,358,230,62,()=>{M.page='Contracts';M.vp=0;M.cw='attack';},{z:23,bg:'#ff7d66'});
  text('Contracts',40,466,26,750);if(j&&v){text(j.k==='guard'?`Guard ${v.name}: ${j.s} seconds left once raiders are gone. Pays ${j.pay}.`:`Take ${v.name} for ${nation(j.a)?.name||'a client'}. Pays ${j.pay}.`,40,508,24,600);btn('Tear up the contract',40,536,300,60,()=>go({m:'quit'}),{z:21});}
  else btn('See who is hiring',40,490,460,74,()=>{G.cons=null;M.page='Contracts';M.cw='';go({m:'contracts'});},{bg:'#ff9d7a',z:26});text('What they capture joins your nation. Without one, they bring home the loot.',40,650,22,500);};
PAGES.Contracts=({text,btn})=>{const co=myCo(),go=o=>send({t:'trade',op:'pmc',...o});if(!co?.hq){M.page='Company';return;}btn('Back',844,98,140,50,()=>{M.page='Forces';},{z:21});
  if(M.cw==='attack'){text('Attack which village?',40,116,30,750);pages(btn,byNear(G.villages.filter(v=>!myNation()||v.own!==me().nat)),8,150,64,(v,y)=>{const o=nation(v.own);text(v.name,40,y+18,25,700,'#241a3b',280);text(`${kindN(v)}, ${far2(v)} m ${compass(v)}`,40,y+43,18,500,'#241a3b',300);text(`${o?o.name:'Independent'}: ${v.s} soldiers, ${v.t||0} tanks`,350,y+29,20,500,'#241a3b',350);btn('Attack',754,y+2,230,54,()=>{go({m:'attack',v:v.id});menu(false);},{z:21,bg:'#ff7d66'});});return;}
  text('Who is hiring',40,116,30,750);(G.cons||[]).forEach((j,i)=>{const v=vilOf(j.v),y=160+i*110;if(!v)return;text(j.k==='guard'?`Guard ${v.name} from raiders`:`Take ${v.name} for ${nation(j.a)?.name||'a client'}`,40,y+22,26,700,'#241a3b',640);text(`${far2(v)} m ${compass(v)}`+(j.k==='guard'?', for two quiet minutes':`, held by ${nation(v.own)?.name||'nobody'} with ${v.s} soldiers`),40,y+56,20,500,'#241a3b',640);btn(`Sign (${j.pay} glint)`,704,y+6,280,64,()=>{go({m:'take',i});M.page='Forces';},{bg:'#ff7d66',z:23});});if(G.cons&&!G.cons.length)text('Nobody is hiring right now.',40,180,24,500);btn('Ask around again',40,640,300,60,()=>go({m:'contracts'}),{z:22});};

// A flag and a name over every headquarters.
function drawHQ(){const t=now();for(const co of G.cos||[])if(co.hq){const h=co.hq,b=[h.x+.5,h.y+(2+h.l)*4+3.2,h.z+.5];if(dist(b,P.head)>120)continue;putTex(flagTex(co),trs(add(b,[1.9,0,Math.sin(t*2)*.1]),qYaw(Math.sin(t*1.5)*.2),[3,2,1]));if(dist([h.x,h.y,h.z],P.head)<50)putTex(label(co.name),trs([h.x+.5,h.y+3.9,h.z+5.2],P.headQ,[3.4,.64,1]));}}
