'use strict';
// Spies, border checkpoints that check papers, and cities divided by a wall.
const BPOL=['Open','Papers','Closed'],BPD=['Anyone may cross the border.','Foreigners must show papers at a checkpoint.','Only allies may enter.'],AIBP=[0,1,0,0,1,0,0,0,1,2];
const bpOf=n=>n?n.bp??(n.ai?AIBP[n.ideo||0]||0:0):0,VISA=600;
// A checkpoint: k.x,k.z on the border, k.d the way from side a to side b, k.a and k.b the two nations. k.city when it is the gate of a divided city.
const ckAt=(k,u,w)=>[Math.round(k.x+k.d[0]*u-k.d[1]*w),Math.round(k.z+k.d[1]*u+k.d[0]*w)];
function ckCells(k,fence){const o=[],at=(u,w)=>ckAt(k,u,w);
  if(fence)for(let w=3;w<=13;w++)for(const sg of [-1,1]){const [x,z]=at(0,w*sg),g=surf(x,z);if(g<=SEA+1)continue;o.push([x,g,z,26],[x,g+1,z,26]);}
  for(let u=-8;u<=8;u++)for(let w=-2;w<=2;w++){const [x,z]=at(u,w),g=surf(x,z);for(let y=g;y<g+6;y++){const b=getB(x,y,z);if(b===5||b===6)o.push([x,y,z,0]);}}
  for(const [u0,w0] of [[-3,4],[3,-4]]){let g=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const [x,z]=at(u0+a,w0+b);g=Math.max(g,surf(x,z));}const dw=-Math.sign(w0);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const [x,z]=at(u0+a,w0+b);for(let y=surf(x,z);y<g;y++)o.push([x,y,z,7]);const edge=Math.abs(a)===1||Math.abs(b)===1;
      for(let y=0;y<3;y++)o.push([x,g+y,z,!edge||a===0&&b===dw&&y<2?0:y===1&&(a===0||b===0)?9:7]);o.push([x,g+3,z,7]);}
    const [x,z]=at(u0,w0);o.push([x,g+4,z,12]);}
  return o;}
// The wall through a divided city, along the line through its middle.
function splitWall(v,fill){const d=[Math.round(Math.cos(v.sp.a)),Math.round(Math.sin(v.sp.a))],o=[];for(let w=-44;w<=44;w++){if(Math.abs(w)<=2)continue;const x=v.x-d[1]*w,z=v.z+d[0]*w,g=surf(x,z);if(g<=SEA)continue;
  for(let y=0;y<5;y++)if(fill)o.push([x,g+y,z,y===4?8:3]);else{const b=getB(x,g+y,z);if(b===3||b===8)o.push([x,g+y,z,0]);}}return o;}
const axisTo=(dx,dz)=>Math.abs(dx)>Math.abs(dz)?(dx>0?0:Math.PI):(dz>0?Math.PI/2:-Math.PI/2);

// =============== host ===============
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.hostTerr=function(){const sig=this.villages.map(v=>v.id+':'+(v.own||0)+':'+(v.ct||0)+(v.ruin?'r':'')+(v.sp?'s'+v.sp.n:'')).join(',');if(this.tsig!==sig||!this.terr){this.tsig=sig;this.terr=territory(this.villages);}return this.terr;};
  W.natAt=function(x,z){const t=this.hostTerr(),i=t[cellOf(x,z)];if(i<0)return null;const v=this.villages[i%20000];return v?this.natId(i>=20000?v.sp?.n:v.own)||null:null;};
  wrap('ex',function(b){return {...b.call(this),ckp:this.ckp||[],ckn:this.ckn||0,splitDone:this.splitDone||0};});
  W.cCk=function(){this.dirty=true;this.cast({t:'ckp',l:this.ckp});};
  // One checkpoint where each pair of neighbouring nations meet, on flat dry land near the middle of their border.
  W.checkpoints=function(){this.ckp=this.ckp||[];const t=this.hostTerr(),L=landCells(),nat=i=>i<0?0:this.villages[i%20000]?(i>=20000?this.villages[i-20000].sp?.n:this.villages[i].own)||0:0,pairs=new Map();
    for(let j=0;j<TW-1;j++)for(let i=0;i<TW-1;i++){const k=i+j*TW;for(const [a,b] of [[1,0],[0,1]]){const e=k+a+b*TW,p=nat(t[k]),q=nat(t[e]);if(p===q||L.w[k]||L.w[e]||Math.abs(L.h[k]-L.h[e])>2||L.h[k]<SEA+1.5)continue;
      if(!p||!q){const s=p||q,key='f'+s;let l=pairs.get(key);if(!l)pairs.set(key,l=[]);l.push({x:(i+a)*8+(a?0:4),z:(j+b)*8+(b?0:4),d:p?[a,b]:[-a,-b],a:s,b:0});continue;}
      const key=Math.min(p,q)+'|'+Math.max(p,q);let l=pairs.get(key);if(!l)pairs.set(key,l=[]);l.push({x:(i+a)*8+(a?0:4),z:(j+b)*8+(b?0:4),d:p<q?[a,b]:[-a,-b],a:Math.min(p,q),b:Math.max(p,q)});}}
    let made=0;for(const [key,l] of pairs){if(this.ckp.length>=60||made>=4)break;const fr=key[0]==='f';if(l.length<3||this.ckp.some(k=>!k.city&&(fr?k.a===+key.slice(1)&&!k.b:k.b&&Math.min(k.a,k.b)+'|'+Math.max(k.a,k.b)===key)))continue;
      let cx=0,cz=0;if(fr){const v=this.vil(this.natId(+key.slice(1))?.cap);if(!v)continue;cx=v.x;cz=v.z;}else{for(const p of l){cx+=p.x;cz+=p.z;}cx/=l.length;cz/=l.length;}const p=l.sort((s,q)=>flat2(s.x,s.z,cx,cz)-flat2(q.x,q.z,cx,cz))[0];
      if(this.villages.some(v=>flat2(v.x,v.z,p.x,p.z)<40)||this.ckp.some(k=>flat2(k.x,k.z,p.x,p.z)<60))continue;const k={id:this.ckn=(this.ckn||0)+1,...p};this.ckp.push(k);this.place(ckCells(k,true));made++;
      this.shout(k.b?`${this.natId(k.a)?.name} and ${this.natId(k.b)?.name} set up a border checkpoint`:`${this.natId(k.a)?.name} sets up a border checkpoint`,true);}
    if(made)this.cCk();};
  // Two guards of each side stand at every checkpoint.
  W.guards=function(){if(!this.pop)return;for(const k of this.ckp||[])for(const [side,sg] of [[k.a,-1],[k.b,1]]){if(!this.natId(side))continue;let n=0;for(const u of this.units)if(u.ck===k.id&&u.side===side&&u.hp>0)n++;if(n>=2)continue;
    const v=this.villages.filter(v=>v.own===side).sort((p,q)=>flat2(p.x,p.z,k.x,k.z)-flat2(q.x,q.z,k.x,k.z))[0];if(!v)continue;const [x,z]=ckAt(k,3*sg,(n?-1:1)*-sg),u=this.mk('s',side,v.id,x+.5,z+.5,surf(x,z));u.ck=k.id;u.post=[x+.5,z+.5];}};
  wrap('unit',function(b,u,dt,ps){const r=b.call(this,u,dt,ps);if(u.post&&!u.tg&&u.hp>0&&flat2(u.x,u.z,u.post[0],u.post[1])>2.5)this.walk(u,u.post[0],u.post[1],UK.s.sp,dt);return r;});
  // Divided cities.
  W.split=function(v,nid,a){const A=this.natId(v.own),B=this.natId(nid);if(!A||!B)return;v.sp={n:nid,a};this.place(splitWall(v,true));this.ckp=this.ckp||[];this.ckp=this.ckp.filter(k=>k.city!==v.id);
    const k={id:this.ckn=(this.ckn||0)+1,x:v.x,z:v.z,d:[Math.round(Math.cos(a)),Math.round(Math.sin(a))],a:v.own,b:nid,city:v.id};this.ckp.push(k);this.place(ckCells(k,false));this.cCk();this.vd=true;
    this.shout(`${v.name} is divided. ${A.name} holds one half and ${B.name} the other, with a wall between them.`);this.cNations();};
  W.unite=function(v,why){if(!v.sp)return;this.place(splitWall(v,false));v.sp=null;this.ckp=(this.ckp||[]).filter(k=>k.city!==v.id);for(const u of this.units)if(u.ck&&!this.ckp.some(k=>k.id===u.ck)){u.ck=0;u.post=null;}this.cCk();this.vd=true;
    const n=this.natId(v.own);this.shout(`The wall comes down. ${v.name} is one city again${n?' under '+n.name:''}${why||''}.`);this.cNations();};
  W.seedSplits=function(){let k=0;for(const v of [...this.villages].sort(()=>Math.random()-.5)){if(k>=2)break;const A=this.natId(v.own);if(!A||v.sp||v.ruin||this.nations.some(n=>n.cap===v.id)||v.k)continue;
    const o=this.villages.find(o=>o.own&&o.own!==v.own&&!o.ruin&&flat2(o.x,o.z,v.x,v.z)<190&&massOf(o.x,o.z)===massOf(v.x,v.z));if(!o)continue;if(!v.ct)this.cityUp(v);this.split(v,o.own,axisTo(o.x-v.x,o.z-v.z));k++;}};
  // Conquering a town or city whose old ruler still holds land next to it divides it; taking the other half joins it again.
  wrap('takeover',function(b,v,f,peace){const old=v.own,had=v.sp;const r=b.call(this,v,f,peace);if(!f||f[0]!=='n'||v.own!==+f.slice(1))return r;
    if(had){if(v.own===had.n)this.unite(v,', taken whole by '+(this.natId(v.own)?.name||'its new ruler'));else if(this.natId(had.n)){const k=this.ckp?.find(k=>k.city===v.id);if(k){k.a=v.own;this.cCk();}}return r;}
    if(peace||!old||old===v.own||(v.ct||0)<1||!this.natId(old))return r;const o=this.villages.filter(o=>o.own===old&&o!==v).sort((p,q)=>flat2(p.x,p.z,v.x,v.z)-flat2(q.x,q.z,v.x,v.z))[0];
    if(o&&flat2(o.x,o.z,v.x,v.z)<300)this.split(v,old,axisTo(o.x-v.x,o.z-v.z));return r;});
  wrap('payday',function(b){b.call(this);for(const v of this.villages){if(!v.sp||!v.own)continue;const A=this.natId(v.own),B=this.natId(v.sp.n);if(!A||!B)continue;const s=Math.round((5+[0,6,16][v.ct||0])/2);A.gold=Math.max(0,A.gold-s);B.gold+=s;}
    // Agents of nations at war rob each other now and then.
    for(const n of this.nations){if(!n.ai||!n.war?.length||Math.random()>.04)continue;const t=this.natId(pick(n.war));if(!t||t.gold<30)continue;const k=Math.min(60,Math.round(t.gold*.08));t.gold-=k;n.gold+=k;this.shout(`Agents of ${n.name} stole ${k} glint from the treasury of ${t.name}`,true);}});
  // ----- spies -----
  wrap('facP',function(b,c){if(c.caught&&c.caught.t>this.now||c.ill&&c.ill.t>this.now)return 'u'+c.u;if(c.spy)return 'n'+c.spy;return b.call(this,c);});
  wrap('fit',function(b,c){return c.spy?'soldier':b.call(this,c);});
  W.unmask=function(c,why){const X=this.natId(c.spy),A=this.nat(c.u);c.spy=0;c.sj=null;if(!X)return;c.caught={n:X.id,t:this.now+120};this.foes.set('n'+X.id+'u'+c.u,this.now+120);this.hc.clear();this.cast({t:'look',p:this.pp(c)});
    this.to(c,{t:'unmasked',n:X.id,why});this.shout(`${X.name} unmasked a spy${A?' of '+A.name:''}: ${c.name}`);};
  W.spy=function(c,m){const A=this.nat(c.u),say=s=>this.say(c,s);if(!A)return say('Only members of a nation can spy for it.');
    if(m.op==='dress'){const X=this.natId(m.n);if(!X||X.id===A.id)return;if(c.caught&&c.caught.t>this.now)return say(`${this.natId(c.caught.n)?.name||'They'} know your face. Lie low for a while.`);if(A.gold<15)return say(`A disguise costs 15 glint. ${A.name} has ${A.gold}.`);A.gold-=15;c.spy=X.id;c.sj=null;this.hc.clear();this.cast({t:'look',p:this.pp(c)});this.cNations();
      return say(`You wear the uniform of ${X.name}. Its soldiers will take you for one of their own, but guards may see through it. Keep your distance.`);}
    if(m.op==='undress'){if(!c.spy)return;c.spy=0;c.sj=null;this.hc.clear();this.cast({t:'look',p:this.pp(c)});return say('You change back into your own clothes.');}
    const X=this.natId(c.spy);if(!X||!c.pos)return say('Put on a disguise first.');if(c.sj)return say('Finish the job you started first.');
    if(m.op==='steal'){const v=this.vil(X.cap);if(!v||flat2(v.x,v.z,c.pos[0],c.pos[2])>22)return say(`The treasury is in ${v?.name||'the capital'}, the capital of ${X.name}. Go there.`);c.sj={k:'steal',t:this.now+8,p:c.pos.slice()};this.to(c,{t:'spyjob',k:'steal',s:8});return;}
    if(m.op==='blow'){const u=this.units.filter(u=>u.side===X.id&&u.hp>0&&'tbpw'.includes(u.k)&&flat2(u.x,u.z,c.pos[0],c.pos[2])<9).sort((p,q)=>flat2(p.x,p.z,c.pos[0],c.pos[2])-flat2(q.x,q.z,c.pos[0],c.pos[2]))[0];
      if(!u)return say(`Get within a few steps of a tank, boat, plane or supply wagon of ${X.name}.`);c.sj={k:'blow',t:this.now+5,p:c.pos.slice(),id:u.id};this.to(c,{t:'spyjob',k:'blow',s:5});}};
  W.spyDone=function(c){const j=c.sj,X=this.natId(c.spy),A=this.nat(c.u);c.sj=null;if(!X||!A)return;
    if(j.k==='steal'){const k=Math.min(150,Math.max(10,Math.round(X.gold*.15)));X.gold=Math.max(0,X.gold-k);A.gold+=k;this.say(c,`You slip out of the treasury with ${k} glint for ${A.name}.`);this.shout(`Thieves emptied part of the treasury of ${X.name}`);}
    else{const u=this.units.find(u=>u.id===j.id&&u.hp>0);if(!u)return this.say(c,'Your target is gone.');this.harm(u,99999,'n'+A.id);this.say(c,`Your charge goes off. The ${KNAME[u.k]||'supply wagon'} of ${X.name} is destroyed.`);this.shout(`Saboteurs destroyed a ${KNAME[u.k]||'supply wagon'} of ${X.name}`);}
    this.cNations();this.merit?.(c,15,'spy');this.to(c,{t:'spyjob',k:'',s:0});};
  // Every second: papers at the borders, and spies being noticed.
  W.borderWatch=function(){for(const c of this.c){if(!c.pos||c.jail)continue;const x=c.pos[0],z=c.pos[2],L=this.natAt(x,z),A=this.nat(c.u);
    if(c.spy){const X=this.natId(c.spy);if(!X){c.spy=0;continue;}if(c.sj){if(flat2(c.pos[0],c.pos[2],c.sj.p[0],c.sj.p[2])>7){c.sj=null;this.to(c,{t:'spyjob',k:'',s:0});this.say(c,'You moved away. The job is off.');}else if(this.now>=c.sj.t)this.spyDone(c);}
      let n=0;for(const u of this.units)if(u.side===X.id&&u.k==='s'&&u.hp>0&&flat2(u.x,u.z,x,z)<9)n++;const ck=bpOf(X)>0&&(this.ckp||[]).some(k=>(k.a===X.id||k.b===X.id)&&flat2(k.x,k.z,x,z)<9);
      const p=Math.min(.1,n*.004+(ck?.05:0))*(c.sj?2.5:1);if(p&&Math.random()<p)this.unmask(c,ck?'a guard looked closely at your papers':'a soldier did not recognise you');continue;}
    if(!L||A&&(L.id===A.id||(L.ally||[]).includes(A.id)||L.war?.includes(A.id))){if(c.warnL){c.warnL=0;}continue;}
    const bp=bpOf(L);if(!bp||(c.visa?.[L.id]||0)>this.now){c.warnL=0;continue;}
    const ck=(this.ckp||[]).find(k=>(k.a===L.id||k.b===L.id)&&flat2(k.x,k.z,x,z)<10);
    if(ck){if(bp===1){c.visa={...c.visa,[L.id]:this.now+VISA};if(c.ill?.n===L.id){c.ill=null;this.foes.delete('n'+L.id+'u'+c.u);this.hc.clear();}c.warnL=0;this.to(c,{t:'visa',n:L.id,ok:1});}else if(c.denied!==L.id){c.denied=L.id;this.to(c,{t:'visa',n:L.id,ok:0});}continue;}
    c.denied=0;if(c.warnL!==L.id){c.warnL=L.id;c.warnT=this.now+25;const near=(this.ckp||[]).filter(k=>k.a===L.id||k.b===L.id).sort((p,q)=>flat2(p.x,p.z,x,z)-flat2(q.x,q.z,x,z))[0];this.to(c,{t:'papers',n:L.id,bp,ck:near?[near.x,near.z]:null});}
    else if(this.now>c.warnT&&!(c.ill?.n===L.id&&c.ill.t>this.now)){c.ill={n:L.id,t:this.now+60};this.foes.set('n'+L.id+'u'+c.u,this.now+60);this.hc.clear();this.to(c,{t:'illegal',n:L.id});}}};
  W.border=function(c,m){const n=this.nat(c.u);if(!n)return;if(n.mh[0]!==c.u)return this.say(c,'Only the founder can do that.');if(!BPOL[m.k])return;n.bp=m.k;this.shout(`${n.name} ${['opens its borders','now checks papers at its borders','closes its borders'][m.k]}`,true);this.cNations();};
  wrap('tick',function(b){b.call(this);if(!this.villages||!this.c.length)return;if(!this.splitDone&&this.pop){this.splitDone=1;this.seedSplits();}if(this.t%20===5)this.checkpoints();if(this.t%3===0)this.guards();
    for(const v of this.villages)if(v.sp&&(!this.natId(v.sp.n)||!this.natId(v.own)||v.own===v.sp.n))this.unite(v);this.borderWatch();});
  wrap('msg',function(b,c,m){if(m.t==='spy'){if(this.villages)this.spy(c,m);return;}if(m.t==='border'){if(this.villages)this.border(c,m);return;}
    if(m.t==='ko'&&c.caught&&c.caught.t>this.now){const X=this.natId(c.caught.n),A=this.nat(c.u);if(X){const k=A?Math.min(A.gold,40):0;if(A){A.gold-=k;X.gold+=k;}this.shout(`${X.name} executed ${c.name}, a spy${A?' of '+A.name:''}${k?`. ${A.name} paid ${k} glint`:''}`);this.cNations();}c.caught=null;this.hc.clear();}
    return b.call(this,c,m);});}

// =============== client ===============
G.ckp=[];G.sj=null;
{const w=NET.welcome;NET.welcome=m=>{w(m);G.ckp=m.ex?.ckp||[];G.sj=null;};}
NET.ckp=m=>{G.ckp=m.l||[];};
const stamp=()=>{snd(180,90,.12,.3,'square');setTimeout(()=>snd(140,70,.1,.25,'square'),140);};
NET.visa=m=>{const n=nation(m.n);if(m.ok){stamp();toast(`Papers checked. You may stay in ${n?.name||'the country'} for 10 minutes.`);}else toast(`${n?.name||'This nation'} has closed its border. Turn back.`);};
NET.papers=m=>{const n=nation(m.n),k=m.ck?{x:m.ck[0],z:m.ck[1]}:null,where=k?` The nearest checkpoint is ${far2(k)} m ${compass(k)}.`:'';toast(m.bp===2?`You crossed into ${n?.name} illegally. Its border is closed. Leave within 25 seconds, or its soldiers will treat you as an intruder.`:`You entered ${n?.name} without papers. Show them at a border checkpoint within 25 seconds, or its soldiers will treat you as an intruder.${where}`);snd(500,300,.3,.15);};
NET.illegal=m=>{toast(`The soldiers of ${nation(m.n)?.name||'this nation'} are after you. Leave, or get papers at a checkpoint.`);snd(700,200,.5,.2,'sawtooth');};
NET.unmasked=m=>{G.sj=null;toast(`Unmasked: ${m.why}! The soldiers of ${nation(m.n)?.name} are after you. If they catch you, you will be executed.`);snd(800,150,.8,.25,'sawtooth');M.dirty=true;};
NET.spyjob=m=>{G.sj=m.k?{k:m.k,end:now()+m.s}:null;if(m.k)toast(m.k==='steal'?'You start cracking the treasury. Stay still for 8 seconds.':'You plant a charge. Stay close for 5 seconds.');M.dirty=true;};
TABS.Nation.push('Spies','Borders');
PAGES.Spies=({text,btn,n})=>{if(!n){text('Join a nation to spy for it.',40,140,24,600);return;}const X=nation(me().spy);text('Spies',40,116,32,750);
  if(!X){text('Put on the uniform of another nation. Its soldiers and guards will take you for one of their own while you keep your distance.',40,156,19,500,'#241a3b',940);
    text('Then crack its treasury in its capital, or blow up its tanks, boats, planes and supply wagons. If you are unmasked and caught, you are executed and your nation pays.',40,184,19,500,'#241a3b',940);
    text('Disguise yourself as a soldier of (15 glint):',40,232,22,700);G.nations.filter(o=>o.id!==n.id).slice(0,12).forEach((o,i)=>btn(o.name,40+(i%3)*314,250+Math.floor(i/3)*62,302,54,()=>send({t:'spy',op:'dress',n:o.id}),{z:19}));return;}
  text(`You are disguised as a soldier of ${X.name}.`,40,160,24,700);text('Its soldiers take you for one of their own. Every one of them near you might see through it, and so might its border guards.',40,192,19,500,'#241a3b',940);
  const j=G.sj;if(j){const s=Math.max(0,Math.ceil(j.end-now()));text(`${j.k==='steal'?'Cracking the treasury':'Planting a charge'}: ${s} seconds. Do not move.`,40,240,24,700,'#b3321f');}
  btn('Crack the treasury',40,270,300,60,()=>send({t:'spy',op:'steal'}),{bg:'#ffcf6b',z:20});text(`In ${G.villages.find(v=>v.id===X.cap)?.name||'its capital'}. Takes 8 seconds.`,356,306,18,500);
  btn('Plant a charge',40,346,300,60,()=>send({t:'spy',op:'blow'}),{bg:'#ff9d7a',z:20});text('Next to its tanks, boats, planes or supply wagons. Takes 5 seconds.',356,382,18,500);
  btn('Take off the disguise',40,446,300,56,()=>send({t:'spy',op:'undress'}),{z:20});};
PAGES.Borders=({text,btn,n})=>{text('Borders',40,116,32,750);if(n){const lead=me().lead,bp=bpOf(n);text(`${n.name}: ${BPD[bp]}`,40,156,22,600);
    BPOL.forEach((s,i)=>btn(s,40+i*200,174,190,54,()=>{if(lead)send({t:'border',k:i});else toast('Only the founder can do that.');},{on:bp===i,z:21}));text('Allies always pass. Your soldiers treat foreigners who cross elsewhere as intruders.',40,252,17,500,'#241a3b',900);}
  let y=n?292:160;text('Neighbours',40,y,24,750);y+=28;for(const o of G.nations.filter(o=>o.id!==n?.id).slice(0,8)){text(`${o.name}: ${BPD[bpOf(o)]}`,40,y,18,500,'#241a3b',600);y+=26;}
  y+=12;text('Divided cities',40,y,24,750);y+=28;const sp=G.villages.filter(v=>v.sp);if(!sp.length)text('None. Conquer a town or city whose ruler still holds land next to it, and a wall goes up through the middle.',40,y,18,500,'#241a3b',940);
  for(const v of sp.slice(0,5)){text(`${v.name}: ${nation(v.own)?.name||'?'} and ${nation(v.sp.n)?.name||'?'}`,40,y,18,600);y+=26;}};
{const base=mapMore;mapMore=function(g,X,Z){base(g,X,Z);for(const v of G.villages){if(!v.sp)continue;const d=[Math.round(Math.cos(v.sp.a)),Math.round(Math.sin(v.sp.a))];g.strokeStyle='#161d30';g.lineWidth=3;g.beginPath();g.moveTo(X(v.x+d[1]*44),Z(v.z-d[0]*44));g.lineTo(X(v.x-d[1]*44),Z(v.z+d[0]*44));g.stroke();}
  for(const k of G.ckp){g.fillStyle='#161d30';g.fillRect(X(k.x)-3,Z(k.z)-3,6,6);g.fillStyle='#ffcf6b';g.fillRect(X(k.x)-1.5,Z(k.z)-1.5,3,3);}};}
// Barriers at each checkpoint: up when that side lets people through, down when it checks papers or is closed. And a sign over each booth.
{const base=buildScene;buildScene=function(...a){base(...a);if(G.hub)return;const red=[.85,.18,.2],white=[.96,.95,.92];for(const k of G.ckp){if(flat2(k.x,k.z,P.head[0],P.head[2])>110)continue;
  for(const [side,sg] of [[k.a,-1],[k.b,1]]){const n=nation(side);if(!n)continue;const up=bpOf(n)===0,[px,pz]=ckAt(k,1.6*sg,-2.6),g=surf(px,pz),s=[-k.d[1],k.d[0]];put(SHAPE.cube,trs([px+.5,g+.6,pz+.5],Y0,[.32,1.2,.32]),[.3,.3,.36]);
    const t=up?1.25:0;for(let i=0;i<22;i++){const r=.25+i*.235,o=[px+.5+s[0]*Math.cos(t)*r,g+1.1+Math.sin(t)*r,pz+.5+s[1]*Math.cos(t)*r];put(SHAPE.ball,trs(o,Y0,.17),Math.floor(i/4)%2?white:red);}
    const [bx,bz]=ckAt(k,3*sg,-4*sg);putTex(label(`${n.name}: ${BPOL[bpOf(n)].toLowerCase()} border`),trs([bx+.5,surf(bx,bz)+5.6,bz+.5],P.headQ,[2.6,.49,1]));}}};}
