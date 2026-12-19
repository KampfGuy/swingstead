'use strict';
// Villagers, soldiers, raiders, tanks and AI nations.
// The first half runs only in the browser that hosts the world. The second half draws what the host reports.
// side: above 0 is a nation id, 0 is a village's own militia, -1 is raiders. k: v villager, s soldier, r raider, t tank.
const UK={v:{hp:25,sp:1.4},s:{hp:60,sp:3,range:24,cd:1.5,d:6},r:{hp:50,sp:3.1,range:20,cd:1.6,d:6},t:{hp:320,sp:2.6,range:40,cd:4,d:28}},KN='vsrt';
const VRAD=21,SOLDIERS=6,FOLK=8,flat2=(a,b,c,d)=>Math.hypot(a-c,b-d),pick=a=>a[Math.floor(Math.random()*a.length)],rnd=(a,b)=>a+Math.random()*(b-a);
// Where a unit's feet go when it steps to x,z. Null means the way is blocked. Units swim in deep water.
function footing(x,z,y){const X=Math.floor(x),Z=Math.floor(z);if(X<3||Z<3||X>N-4||Z>N-4)return null;let Y=Math.floor(y+.02);if(getSolid(X,Y,Z)){if(getSolid(X,Y+1,Z)||getSolid(X,Y+2,Z))return null;return Y+1;}if(getSolid(X,Y+1,Z))return null;
  while(Y>11&&!getSolid(X,Y-1,Z))Y--;return Y<=11&&!getSolid(X,Y-1,Z)?10.9:Y;}
function clearLine(a,b){const d=sub(b,a),n=Math.ceil(len(d)/.6);for(let i=1;i<n;i++){const p=add(a,mul(d,i/n));if(getSolid(Math.floor(p[0]),Math.floor(p[1]),Math.floor(p[2])))return false;}return true;}

Object.assign(World.prototype,{
  facU(u){return u.side<0?'R':u.side?'n'+u.side:'v'+u.vil;},facP(c){const n=this.nat(c.u);return n?'n'+n.id:'u'+c.u;},facV(v){return v.own?'n'+v.own:'v'+v.id;},
  natId(id){return this.nations.find(n=>n.id===id);},vil(id){return this.villages.find(v=>v.id===id);},
  hostile(a,b){if(a===b)return false;if(a==='R'||b==='R')return true;if(a[0]==='n'&&b[0]==='n'){const n=this.natId(+a.slice(1));return !!n&&n.war.includes(+b.slice(1));}return (this.foes.get(a+b)||0)>this.now||(this.foes.get(b+a)||0)>this.now;},
  shout(msg){this.cast({t:'say',msg});},
  mk(k,side,vil,x,z,y){const u={id:this.uid++,k,side,vil,x,y:y??groundY(x,z),z,yaw:Math.random()*6,ty:0,hp:UK[k].hp,cd:Math.random()*2,th:Math.random()*.6,wait:Math.random()*4,stk:0,lean:Math.random()<.5?1:-1};this.units.push(u);return u;},
  inTown(k,v,side=v.own){const a=Math.random()*6.28,r=rnd(3,9);return this.mk(k,side,v.id,v.x+.5+Math.cos(a)*r,v.z+.5+Math.sin(a)*r,v.y);},
  gate(v,x,z,r=25){const a=x-v.x,b=z-v.z;return Math.abs(a)>Math.abs(b)?[v.x+.5+Math.sign(a||1)*r,v.z+.5]:[v.x+.5,v.z+.5+Math.sign(b||1)*r];},

  // ----- setting up -----
  startWar(){Object.assign(this,{units:[],uid:1,now:0,foes:new Map(),pop:false,step:0,n1:0,raidAt:rnd(150,210),aiAt:rnd(70,110),vd:false});this.simT=setInterval(()=>{try{this.sim();}catch(e){console.warn('Army step failed',e);}},100);},
  populate(){this.pop=true;for(const v of this.villages){for(let i=0;i<v.n;i++)this.inTown('v',v);for(let i=0;i<v.s;i++)this.inTown('s',v);}
    for(const n of this.nations){const v=this.villages.find(v=>v.own===n.id);if(v)for(let i=0;i<(n.tk||0);i++)this.park(n.id,v);}},
  park(side,v){const a=Math.floor(Math.random()*4),s=[[1,0],[-1,0],[0,1],[0,-1]][a];return this.mk('t',side,v.id,v.x+.5+s[0]*25,v.z+.5+s[1]*25);},
  aiNation(v){const used=new Set(this.nations.map(n=>n.c1)),c=['#e2504f','#4a7be0','#8d62c9','#f2b632','#2f9c8b','#ff8f7a'].find(c=>!used.has(c))||'#2b2838';const n={id:this.nextId++,name:inventName(),c1:c,c2:'#f5efe2',pat:Math.floor(Math.random()*4),gold:30,open:false,names:[],mh:[],claims:[],war:[],offers:[],ai:true,tk:1};this.nations.push(n);this.own(v,n.id);return n;},
  settle(){const vs=[...this.villages].sort((a,b)=>flat2(a.x,a.z,MID,MID)-flat2(b.x,b.z,MID,MID)).slice(1),caps=[];while(caps.length<3&&vs.length>caps.length+1){let best=null,bd=-1;for(const v of vs){if(v.own)continue;const d=caps.length?Math.min(...caps.map(c=>flat2(c.x,c.z,v.x,v.z))):flat2(v.x,v.z,MID,MID);if(d>bd){bd=d;best=v;}}if(!best)break;caps.push(best);this.aiNation(best);}
    const more=vs.length>=11?2:1;for(const c of caps)for(const v of vs.filter(v=>!v.own).sort((a,b)=>flat2(a.x,a.z,c.x,c.z)-flat2(b.x,b.z,c.x,c.z)).slice(0,more))this.own(v,c.own);const ai=this.nations.filter(n=>n.ai);if(ai.length>1)this.declare(ai[0],ai[1]);this.vd=true;this.cNations();},
  own(v,id){for(const n of this.nations)n.claims=n.claims.filter(c=>c[0]!==v.x||c[1]!==v.z);v.own=id;v.cap=null;const n=this.natId(id);if(n)n.claims.push([v.x,v.z]);this.vd=this.dirty=true;},
  declare(a,b){if(a.war.includes(b.id))return;a.war.push(b.id);b.war.push(a.id);a.offers=a.offers.filter(x=>x!==b.id);b.offers=b.offers.filter(x=>x!==a.id);this.dirty=true;},
  peace(a,b){for(const [p,q] of [[a,b],[b,a]]){p.war=p.war.filter(x=>x!==q.id);p.offers=p.offers.filter(x=>x!==q.id);}this.dirty=true;},

  // ----- one step, ten times a second -----
  sim(){const t=performance.now(),dt=Math.min(.25,(t-(this.last||t))/1000);this.last=t;if(!dt||!this.villages||G.hub||G.room!==this.code||!this.c.length)return;this.now+=dt;this.step++;if(!this.pop)this.populate();const ps=this.c.filter(c=>c.pos);
    for(const u of this.units)if(u.hp>0)this.unit(u,dt,ps);this.units=this.units.filter(u=>u.hp>0);
    if(this.step%2===0)for(const c of ps){const f=this.facP(c),a=[],l=[];for(const u of this.units){const d=flat2(u.x,u.z,c.pos[0],c.pos[2]);if(d<95)l.push([d,u]);}l.sort((p,q)=>p[0]-q[0]);
      for(const [,u] of l.slice(0,70))a.push(u.id,KN.indexOf(u.k)+(this.hostile(f,this.facU(u))?8:0),u.side,u.vil||0,Math.round(u.x*20),Math.round(u.y*20),Math.round(u.z*20),Math.round(angDiff(u.yaw,0)*50),Math.round(angDiff(u.ty,0)*50),Math.ceil(u.hp/UK[u.k].hp*100));c.send(JSON.stringify({t:'u',a}),true);}
    if(this.now>this.n1){this.n1=this.now+1;this.second(ps);}},
  seek(u){const f=this.facU(u),r=u.k==='v'?13:UK[u.k].range+6,home=!u.mis&&!this.order(u)&&u.side>=0?this.vil(u.vil):null;let best=null,bd=r;const ok=(x,z)=>!home||flat2(x,z,home.x,home.z)<44;
    for(const o of this.units){if(o===u||o.hp<=0||Math.abs(o.x-u.x)>r||Math.abs(o.z-u.z)>r)continue;const d=flat2(o.x,o.z,u.x,u.z)+(o.k==='v'?10:0);if(d<bd&&ok(o.x,o.z)&&this.hostile(f,this.facU(o))){if(u.k==='v'&&o.k==='v')continue;bd=d;best={u:o};}}
    for(const c of this.c){if(!c.pos)continue;const d=flat2(c.pos[0],c.pos[2],u.x,u.z);if(d<bd&&ok(c.pos[0],c.pos[2])&&this.hostile(f,this.facP(c))){bd=d;best={c};}}return best;},
  order(u){if(u.side<=0||u.k==='v')return null;const o=this.orders.get(u.side);return o&&o.m!=='guard'?o:null;},
  walk(u,x,z,sp,dt,climb){const dx=x-u.x,dz=z-u.z,d=Math.hypot(dx,dz);if(d<.5)return true;const a=Math.atan2(-dx,-dz),s=Math.min(sp*dt*(u.y<11.5?.6:1),d);
    for(const k of [0,.7,-.7,1.4,-1.4]){const h=a+k*u.lean,nx=u.x-Math.sin(h)*s,nz=u.z-Math.cos(h)*s,e=u.k==='t'?.9:.28,y=footing(nx-Math.sin(h)*e,nz-Math.cos(h)*e,u.y),y2=footing(nx,nz,u.y);if(y===null||y2===null)continue;u.x=nx;u.z=nz;u.y=y2>u.y?Math.min(y2,u.y+6*dt):Math.max(y2,u.y-11*dt);u.yaw+=clamp(angDiff(h,u.yaw),-7*dt,7*dt);u.stk=Math.max(0,u.stk-dt*(k?.2:2));return false;}
    u.stk+=dt;u.yaw+=clamp(angDiff(a,u.yaw),-7*dt,7*dt);if(climb&&u.stk>.4&&u.y<H-3)u.y+=3*dt;else if(!climb)u.goal=null;if(Math.random()<dt*.3)u.lean*=-1;return false;},
  roam(u,v,dt){if(u.wait>0){u.wait-=dt;return;}if(flat2(u.x,u.z,v.x,v.z)>VRAD+3){this.toward(u,v,dt,UK[u.k].sp);return;}if(!u.goal){const a=Math.random()*6.28,r=rnd(3,u.k==='t'?8:18);u.goal=[v.x+.5+Math.cos(a)*r,v.z+.5+Math.sin(a)*r];u.gt=12;}u.gt-=dt;if(this.walk(u,u.goal[0],u.goal[1],UK[u.k].sp*.6,dt,u.y>v.y+1.5||u.y<v.y-.5)||u.gt<0){u.goal=null;u.wait=rnd(1,6);}},
  toward(u,v,dt,sp){const d=flat2(u.x,u.z,v.x,v.z),ring=u.id%6;if(d>28)u.inn=false;if(!u.inn){const g=this.gate(v,u.x,u.z);if(d<26.5||this.walk(u,g[0]+(ring-2.5)*.7*(g[0]===v.x+.5),g[1]+(ring-2.5)*.7*(g[1]===v.z+.5),sp,dt,true))u.inn=true;return;}if(u.k==='t'&&d<26)return;this.walk(u,v.x+.5+Math.cos(ring)*3.5,v.z+.5+Math.sin(ring)*3.5,sp,dt,true);},
  unit(u,dt,ps){const K=UK[u.k];u.cd-=dt;u.th-=dt;if(u.th<=0){u.th=rnd(.45,.7);u.near=ps.some(c=>flat2(c.pos[0],c.pos[2],u.x,u.z)<100);u.tg=this.seek(u);}
    let T=u.tg;if(T&&(T.u?T.u.hp<=0:!this.c.includes(T.c)))T=u.tg=null;const v=this.vil(u.vil),o=this.order(u);if(!u.near&&!T&&!u.mis&&!o)return;
    if(!T){u.ty+=clamp(angDiff(u.yaw,u.ty),-2*dt,2*dt);if(u.mis){const m=this.vil(u.mis.v);if(u.mis.leave||!m){const e=Math.atan2(u.x-(m?.x||MID),u.z-(m?.z||MID));this.walk(u,u.x+Math.sin(e)*9,u.z+Math.cos(e)*9,K.sp,dt,true);}else this.toward(u,m,dt,K.sp);return;}
      if(o){let p=null;if(o.m==='follow'){const c=this.c.find(c=>c.u===o.u);p=c&&c.pos?[c.pos[0],c.pos[2]]:null;}else if(o.m==='hold')p=[o.x,o.z];else if(o.m==='attack'){const g=this.vil(o.v);if(g){this.toward(u,g,dt,K.sp*1.1);return;}}
        if(p){const a=u.id*2.4,r=(u.k==='t'?7:2.5)+(u.id%4)*.9,x=p[0]+Math.cos(a)*r,z=p[1]+Math.sin(a)*r,d=flat2(x,z,u.x,u.z);if(d>1.2)this.walk(u,x,z,K.sp*(d>9?1.8:1),dt,true);return;}}
      if(v)this.roam(u,v,dt);return;}
    const p=T.u?[T.u.x,T.u.y+(T.u.k==='t'?1:.65),T.u.z]:[T.c.pos[0],T.c.pos[1]-.15,T.c.pos[2]],dx=p[0]-u.x,dz=p[2]-u.z,d=Math.hypot(dx,dz),face=Math.atan2(-dx,-dz);
    if(u.k==='v'){const h=v||u,away=d<9?face+Math.PI:Math.atan2(-(h.x-u.x),-(h.z-u.z));this.walk(u,u.x-Math.sin(away)*4,u.z-Math.cos(away)*4,3.6,dt,false);u.goal=null;return;}
    if(d>K.range*.65||!u.los)this.walk(u,p[0],p[2],K.sp,dt,true);else if(u.k!=='t'){const s=face+(Math.sin(this.now*.7+u.id)>0?1.57:-1.57);this.walk(u,u.x-Math.sin(s)*3,u.z-Math.cos(s)*3,K.sp*.5,dt,false);}
    u.ty+=clamp(angDiff(face,u.ty),-(u.k==='t'?1.6:8)*dt,(u.k==='t'?1.6:8)*dt);if(u.k!=='t')u.yaw+=clamp(angDiff(face,u.yaw),-8*dt,8*dt);
    if(u.cd<=0&&d<K.range){const e=[u.x,u.y+(u.k==='t'?1.35:.75),u.z];u.los=clearLine(e,p);if(!u.los)u.cd=.4;else if(Math.abs(angDiff(face,u.ty))<.2){u.cd=K.cd*rnd(.8,1.3);this.fire(u,T,e,p);}}},
  fire(u,T,e,p){const K=UK[u.k],big=u.k==='t',sp=big?32:25,g=big?6:1,t=dist(e,p)/sp,j=()=>rnd(-1,1)*(big?.025:.045),d=norm(add(norm(sub(add(p,[0,.5*g*t*t,0]),e)),[j(),j(),j()]));const n=this.natId(u.side),o=add(e,mul(d,big?1.8:.45));
    const s=JSON.stringify({t:'us',p:o.map(x=>+x.toFixed(2)),v:mul(d,sp).map(x=>+x.toFixed(2)),g,r:big?2.4:0,d:K.d,to:T.c?T.c.id:0,by:u.side<0?'Raiders':n?n.name:this.vil(u.vil)?.name||'A village',c:u.side<0?'#ff5a4a':n?n.c1:'#ffd76a'});for(const c of this.c)if(c.pos&&dist(c.pos,e)<95)c.send(s);
    if(T.u){const f=this.facU(u),hit=(x,m)=>this.harm(x,m,f);if(big){for(const x of [...this.units])if(x.hp>0&&flat2(x.x,x.z,T.u.x,T.u.z)<2.6&&this.hostile(f,this.facU(x)))hit(x,rnd(25,55));}else if(Math.random()<.5)hit(T.u,T.u.k==='t'?5:rnd(12,20));}},
  harm(u,d,by){u.hp-=d;if(u.tg===null)u.th=0;if(u.hp>0)return;const s=JSON.stringify({t:'ud',id:u.id,p:[u.x,u.y+.6,u.z].map(x=>+x.toFixed(2)),k:KN.indexOf(u.k)});for(const c of this.c)if(c.pos&&flat2(c.pos[0],c.pos[2],u.x,u.z)<100)c.send(s);},

  // ----- once a second: villages change hands, people return, raids and wars begin -----
  second(ps){const cnt=new Map(),tk=new Map();for(const u of this.units){if(u.k==='t'){tk.set(u.side,(tk.get(u.side)||0)+1);continue;}if(u.mis||u.side<0)continue;const a=cnt.get(u.vil)||[0,0];a[u.k==='v'?0:1]++;cnt.set(u.vil,a);}
    for(const v of this.villages){const [n,s]=cnt.get(v.id)||[0,0];if(v.n!==n||v.s!==s){v.n=n;v.s=s;this.vd=true;}this.capture(v,ps);this.regrow(v);}
    let nd=false;for(const n of this.nations){const k=tk.get(n.id)||0;if((n.tk||0)!==k){n.tk=k;nd=true;}}if(nd)this.cNations();
    for(const u of this.units)if(u.mis&&this.now>u.mis.t){const seen=ps.some(c=>flat2(c.pos[0],c.pos[2],u.x,u.z)<45);if(!seen)u.hp=0;else u.mis.t+=10;}
    if(this.raidV&&!this.units.some(u=>u.side<0)){const v=this.vil(this.raidV);this.raidV=0;if(v){const won=v.raid;v.raid=0;this.vd=true;if(won===1){const n=this.natId(v.own);if(n){n.gold+=10;this.cNations();}this.shout(v.name+' beat back the raiders'+(n?'. '+n.name+' takes 10 glint.':'!'));}}}
    if(this.now>this.raidAt){this.raidAt=this.now+rnd(240,400);if(!this.raidV&&this.units.length<300&&ps.length)this.raid(ps);}if(this.now>this.aiAt){this.aiAt=this.now+rnd(80,150);this.think(ps);}
    if(this.vd){this.vd=false;this.dirty=true;this.cast({t:'villages',v:this.villages});}},
  capture(v,ps){let f=null,men=false;for(const c of ps){const n=this.nat(c.u);if(n&&n.id!==v.own&&flat2(c.pos[0],c.pos[2],v.x+.5,v.z+.5)<9&&Math.abs(c.pos[1]-v.y)<8){f='n'+n.id;break;}}
    if(!f)for(const u of this.units)if((u.k==='s'||u.k==='r')&&u.side&&u.side!==v.own&&!u.mis?.leave&&flat2(u.x,u.z,v.x,v.z)<9){const g=this.facU(u);if(this.hostile(g,this.facV(v))){f=g;men=true;break;}}
    if(!f){v.cap=null;return;}const mine=this.facV(v),war=this.hostile(mine,f);if(v.own&&!war){v.cap=null;return;}
    const held=war&&(this.units.some(u=>(u.k==='s'||u.k==='t')&&this.facU(u)===mine&&flat2(u.x,u.z,v.x,v.z)<26)||ps.some(c=>this.facP(c)===mine&&flat2(c.pos[0],c.pos[2],v.x,v.z)<14));
    if(!v.cap||v.cap.f!==f)v.cap={f,t:0};if(!held)v.cap.t++;const k=v.cap.t/12,by=f==='R'?'Raiders':this.natId(+f.slice(1))?.name||'';for(const c of ps)if(flat2(c.pos[0],c.pos[2],v.x,v.z)<45)this.to(c,{t:'cap',n:v.name,by,k,held});if(k>=1)this.takeover(v,f,!war);},
  takeover(v,f,peace){const old=v.own,on=this.natId(old);if(f==='R'){for(const u of this.units){if(u.vil===v.id&&u.side===old&&u.side>0)u.side=0;if(u.mis?.v===v.id&&u.side<0)u.mis={v:v.id,leave:true,t:this.now+25};}this.own(v,0);v.raid=2;if(on){on.gold=Math.max(0,on.gold-10);}this.shout('Raiders sacked '+v.name+(on?'. '+on.name+' lost it.':'.'));}
    else{const id=+f.slice(1),n=this.natId(id);if(!n)return;const other=this.villages.find(o=>o!==v&&o.own===old&&old>0);let joined=0;for(const u of this.units){if(u.vil===v.id&&u.side===old&&!u.mis){if(u.k==='v'||peace||!old){u.side=id;if(u.k==='s')joined++;}else if(other)u.vil=other.id;else u.hp=0;u.tg=null;}if(u.mis?.v===v.id&&u.side===id){u.mis=null;u.vil=v.id;}}
      this.own(v,id);const o=this.orders.get(id);if(o&&o.m==='attack'&&o.v===v.id)this.orders.delete(id);this.shout(peace?`${v.name} joins ${n.name}. Its ${joined} soldiers are now their army.`:`${n.name} conquered ${v.name}${on?' from '+on.name:''}!`);}
    if(on&&on.ai&&!this.villages.some(x=>x.own===old)){this.fall(on);this.shout(on.name+' has fallen!');}this.cNations();},
  fall(n){this.nations=this.nations.filter(x=>x!==n);for(const o of this.nations){o.war=o.war.filter(x=>x!==n.id);o.offers=o.offers.filter(x=>x!==n.id);}for(const v of this.villages)if(v.own===n.id){v.own=0;this.vd=true;}this.orders.delete(n.id);for(const u of this.units)if(u.side===n.id){if(u.k==='t'||u.mis)u.hp=0;else u.side=0;}},
  regrow(v){v.rt=(v.rt||0)+1;if(v.rt<35||this.units.length>320)return;v.rt=0;const f=this.facV(v);if(this.units.some(u=>u.k!=='v'&&flat2(u.x,u.z,v.x,v.z)<32&&this.hostile(f,this.facU(u)))||this.c.some(c=>c.pos&&flat2(c.pos[0],c.pos[2],v.x,v.z)<32&&this.hostile(f,this.facP(c))))return;if(v.n<FOLK)this.inTown('v',v);if(v.s<SOLDIERS&&v.n>2)this.inTown('s',v);},
  party(k,side,vil,x,z,mis,n,tanks){for(let i=0;i<n+tanks;i++){const a=i*2.4,r=1.5+i*.6;this.mk(i<n?k:'t',side,vil,clamp(x+Math.cos(a)*r,5,N-6),clamp(z+Math.sin(a)*r,5,N-6)).mis={...mis};}},
  raid(ps){const c=pick(ps).pos,v=pick([...this.villages].sort((a,b)=>flat2(a.x,a.z,c[0],c[2])-flat2(b.x,b.z,c[0],c[2])).slice(0,3));if(!v)return;let x=v.x,z=v.z;for(let i=0;i<30;i++){const a=Math.random()*6.28;x=v.x+Math.cos(a)*62;z=v.z+Math.sin(a)*62;if(x>10&&z>10&&x<N-10&&z<N-10&&groundY(x,z)>SEA)break;}
    x=clamp(x,10,N-10);z=clamp(z,10,N-10);const n=5+Math.floor(Math.random()*4);this.party('r',-1,0,x,z,{v:v.id,t:this.now+300},n,Math.random()<.35?1:0);this.raidV=v.id;v.raid=1;this.vd=true;this.shout(`${n} raiders are heading for ${v.name}!`);},
  think(ps){const ai=this.nations.filter(n=>n.ai&&this.villages.some(v=>v.own===n.id));if(ai.length<2){const free=this.villages.filter(v=>!v.own&&v.s>2&&!ps.some(c=>flat2(c.pos[0],c.pos[2],v.x,v.z)<60));if(free.length>1){const v=pick(free),n=this.aiNation(v);for(const u of this.units)if(u.vil===v.id&&!u.side)u.side=n.id;this.park(n.id,v);this.cNations();this.shout(`${v.name} founded the nation of ${n.name}`);}return;}
    const a=pick(ai),foes=a.war.map(id=>this.natId(id)).filter(Boolean),r=Math.random();
    if(!foes.length||r<.2){const b=pick(this.nations.filter(n=>n!==a&&!a.war.includes(n.id)&&(n.ai||this.now-(n.born||0)>420&&this.villages.some(v=>v.own===n.id)&&Math.random()<.5)));if(b){this.declare(a,b);this.cNations();this.shout(`${a.name} declared war on ${b.name}`);foes.push(b);}}
    else if(r<.32){const b=pick(foes);if(b.ai){this.peace(a,b);this.cNations();this.shout(`${a.name} and ${b.name} made peace`);return;}}
    if(this.units.length>290||this.units.some(u=>u.mis&&u.side===a.id))return;const mine=this.villages.filter(v=>v.own===a.id),near=v=>Math.min(...mine.map(m=>flat2(m.x,m.z,v.x,v.z))),t=this.villages.filter(v=>v.own!==a.id&&(foes.some(f=>f.id===v.own)||!v.own&&r>.7)).sort((p,q)=>near(p)-near(q))[0];if(!t)return;
    const from=mine.sort((p,q)=>flat2(p.x,p.z,t.x,t.z)-flat2(q.x,q.z,t.x,t.z))[0],g=this.gate(from,t.x,t.z,27);if(!t.own)this.foes.set('v'+t.id+'n'+a.id,this.now+420);this.party('s',a.id,from.id,g[0],g[1],{v:t.id,t:this.now+420},7,1);this.shout(`${a.name} is marching on ${t.name}`);},

  // ----- what players ask for -----
  townAt(c){return c.pos&&this.villages?this.villages.find(v=>flat2(v.x,v.z,c.pos[0],c.pos[2])<26):null;},
  uhit(c,m){const u=this.units.find(u=>u.id===m.id);if(!u||!c.pos||flat2(u.x,u.z,c.pos[0],c.pos[2])>150)return;const a=this.facP(c),f=this.facU(u);if(a===f)return;
    if(!this.hostile(a,f)){if(a[0]==='n'&&f[0]==='n'){const n=this.nat(c.u),o=this.natId(u.side);if(!o)return;if(!o.ai||n.mh[0]!==c.u){if(this.now-(c.told||-9)>3){c.told=this.now;this.say(c,`You are at peace with ${o.name}. `+(n.mh[0]===c.u?'Declare war first.':'Only your founder can declare war.'));}return;}this.declare(n,o);this.cNations();this.shout(`${n.name} attacked ${o.name}. It is war!`);}
      else{this.foes.set(f+a,this.now+300);this.say(c,(f[0]==='n'?this.natId(u.side)?.name:this.vil(u.vil)?.name)+' turns against you!');}}
    const k=u.k,s=u.side;this.harm(u,clamp(+m.d||0,0,100),a);if(u.hp<=0&&s<0){const n=this.nat(c.u);if(n){n.gold+=k==='t'?10:2;this.cNations();}}},
  army(c,m){const n=this.nat(c.u);if(!n)return this.say(c,'Found or join a nation first.');const mine=this.villages.filter(v=>v.own===n.id).sort((a,b)=>flat2(a.x,a.z,c.pos[0],c.pos[2])-flat2(b.x,b.z,c.pos[0],c.pos[2])),v=mine[0];
    if(m.t==='order'){if(!['follow','hold','guard','attack'].includes(m.m))return;const o={m:m.m,u:c.u,x:c.pos[0],z:c.pos[2]};if(m.m==='attack'){const t=this.vil(m.v);if(!t||t.own===n.id)return;if(t.own&&!n.war.includes(t.own))return this.say(c,'Declare war on '+(this.natId(t.own)?.name||'them')+' first.');if(!t.own)this.foes.set('v'+t.id+'n'+n.id,this.now+420);o.v=t.id;this.shout(`${n.name} is marching on ${t.name}`);}
      if(m.m==='guard')this.orders.delete(n.id);else this.orders.set(n.id,o);for(const u of this.units)if(u.side===n.id){u.goal=null;u.inn=false;}if(m.m!=='attack')this.say(c,{follow:'Your army is coming to you.',hold:'Your army will hold this spot.',guard:'Your army is going home to guard.'}[m.m]);return;}
    if(!v)return this.say(c,'You need a village first. Win one over, or found one.');const cost=m.t==='tank'?25:5;if(n.gold<cost)return this.say(c,`That costs ${cost} glint. Mine glint, hold villages or beat raiders.`);
    if(m.t==='tank'){if((n.tk||0)>=5)return this.say(c,'A nation can have 5 tanks.');this.park(n.id,v);n.tk=(n.tk||0)+1;}else{if(this.units.filter(u=>u.side===n.id&&u.k==='s').length>=mine.length*10+4)return this.say(c,'Your villages cannot feed more soldiers.');this.inTown('s',v);}n.gold-=cost;this.cNations();this.say(c,(m.t==='tank'?'A tank rolls out at ':'A soldier joins at ')+v.name+'.');}});

{const base=World.prototype.msg;World.prototype.msg=function(c,m){const n0=this.nat(c.u);switch(m.t){
  case 'uhit':return this.uhit(c,m);case 'order':case 'recruit':case 'tank':if(c.pos&&this.villages)this.army(c,m);return;
  case 'genv':{const had=!!this.villages;base.call(this,c,m);if(!had&&this.villages){this.settle();this.cast({t:'villages',v:this.villages});}return;}
  case 'found':{base.call(this,c,m);const n=this.nat(c.u),v=this.townAt(c);if(n0||!n)return;n.born=this.now;n.tk=0;if(v&&!v.own){if(this.hostile('v'+v.id,'n'+n.id)||(this.foes.get('v'+v.id+'u'+c.u)||0)>this.now){this.foes.set('v'+v.id+'n'+n.id,this.now+300);this.say(c,v.name+' will not follow you after that attack.');}else this.takeover(v,'n'+n.id,true);}return;}
  case 'claim':{const v=this.townAt(c);if(n0&&v&&!v.own){if(this.hostile('v'+v.id,'n'+n0.id))return this.say(c,'Defeat the soldiers of '+v.name+' first, then hold its middle.');return this.takeover(v,'n'+n0.id,true);}return base.call(this,c,m);}
  case 'village':{const k=this.villages?.length;base.call(this,c,m);if(this.villages&&this.villages.length>k){const v=this.villages[k];v.n=v.s=0;if(n0)this.own(v,n0.id);for(let i=0;i<4;i++)this.inTown('v',v);for(let i=0;i<2;i++)this.inTown('s',v);this.vd=true;this.cNations();}return;}
  case 'leaven':base.call(this,c,m);if(n0&&!this.natId(n0.id)){this.fall(n0);this.vd=true;}return;
  case 'war':{base.call(this,c,m);const o=this.natId(+m.id);if(n0&&o&&o.ai&&n0.offers.includes(o.id)){if(Math.random()<.6){this.peace(n0,o);this.shout(`${n0.name} and ${o.name} made peace`);}else{n0.offers=n0.offers.filter(x=>x!==o.id);this.say(c,o.name+' refuses for now. Try again later.');}this.cNations();}return;}}
  return base.call(this,c,m);};}

// =============== drawing and feeling it, for every player ===============
G.units=new Map();
NET.u=m=>{const t=now(),a=m.a;for(let i=0;i+9<a.length;i+=10){const id=a[i],p=[a[i+4]/20,a[i+5]/20,a[i+6]/20];let u=G.units.get(id);if(!u||dist(u.p,p)>9){u={id,p:p.slice(),yaw:a[i+7]/50,ty:a[i+8]/50,ph:id,w:0};G.units.set(id,u);}u.k=a[i+1]&7;u.foe=!!(a[i+1]&8);u.side=a[i+2];u.vil=a[i+3];u.tp=p;u.tyaw=a[i+7]/50;u.tty=a[i+8]/50;u.hp=a[i+9];u.seen=t;}};
NET.ud=m=>{const u=G.units.get(m.id);G.units.delete(m.id);if(m.k===3){boom(m.p,3);return;}for(let i=0;i<10;i++)G.parts.push({p:m.p.slice(),v:[Math.random()*3-1.5,1+Math.random()*2.5,Math.random()*3-1.5],l:.6,z:.16,c:i%3?[.95,.92,.98]:u&&u.side<0?[.4,.2,.3]:[1,.8,.5],g:0});snd(500,120,.18,clamp(3/(3+dist(m.p,P.head)),.01,.14));};
NET.us=m=>{G.shots.push({p:m.p,v:m.v,g:m.g,r:m.r,d:m.d,b:0,c:m.c,z:m.r?.16:.07,life:5,mine:false,to:m.to,by:m.by});const v=clamp(5/(5+dist(m.p,P.head)),.01,.2);if(m.r)snd(300,50,.5,v*1.3,'triangle',1);else snd(480,120,.1,v*.5,'square');};
NET.cap=m=>{G.cap={...m,t:now()};};
const unitPos=u=>[u.p[0],u.p[1]+(u.k===3?.95:.65),u.p[2]],unitHit=(u,q)=>u.side>0&&u.side===me().nat?false:dist(unitPos(u),q)<(u.k===3?1.6:.55);
const ownSide=u=>u.side>0&&u.side===me().nat;
let lastTown=0;
function stepUnits(dt){const t=now(),k=1-Math.exp(-9*dt);for(const u of G.units.values()){if(t-u.seen>1.5){G.units.delete(u.id);continue;}const b=u.p;u.p=lerp(u.p,u.tp,k);u.yaw+=angDiff(u.tyaw,u.yaw)*k;u.ty+=angDiff(u.tty,u.ty)*k;const s=Math.hypot(u.p[0]-b[0],u.p[2]-b[2])/dt;u.w=mix(u.w,clamp(s/2.2,0,1),1-Math.exp(-8*dt));u.ph+=s*dt*4.2;}
  const v=G.villages.find(v=>flat2(v.x,v.z,P.head[0],P.head[2])<VRAD+2);if((v?v.id:0)!==lastTown){lastTown=v?v.id:0;if(v){const n=nation(v.own),m=myNation();toast(n?`${v.name}, held by ${n.name}`:m?`${v.name} is independent. Stand in its middle to win it over.`:`${v.name} is independent. Found a nation here to lead its soldiers.`);}}}

// Figures are baked into a few meshes each, so a whole battle stays cheap to draw.
function bake(list){const B=new Builder();for(const [s,m,c,e] of list){const S=SHAPE[s].src,o=B.n,X=[0,1,2].map(i=>[m[i*4],m[i*4+1],m[i*4+2]]),L=X.map(x=>dot(x,x)||1);for(let k=0;k<S.n;k++){const v=S.v.slice(k*10,k*10+6),p=[m[12],m[13],m[14]],n=[0,0,0];for(let i=0;i<3;i++)for(let j=0;j<3;j++){p[j]+=X[i][j]*v[i];n[j]+=X[i][j]*v[3+i]/L[i];}B.vert(p,norm(n),c,e);}for(const i of S.i)B.i.push(i+o);}return B.done();}
const FURS=['#f2a35e','#c98a5b','#9aa7c7','#e8c79a','#b78fc4','#8fbf9a','#e58f8f'].map(hex),CLOTHS=['#d9604c','#3f86b8','#e2a83a','#6aa65a','#8b62b5','#c8578a','#3d9c93'].map(hex),figs=new Map();
function figure(k,id,side){const n=side>0?nation(side):null,key=k===0?'v'+id%28:k+(side<0?'r':n?n.c1+n.c2:'m'+id%3),f=figs.get(key);if(f)return f;if(figs.size>90){const [o,m]=figs.entries().next().value;Object.values(m).forEach(freeMesh);figs.delete(o);}
  const b=[],arm=[],leg=[],A=(l,s,p,z,c,q,e)=>l.push([s,trs(p,q,z),c,e]),fur=side<0?[.36,.33,.42]:FURS[(id*5+(k?2:0))%7],pale=lerp(fur,[1,.96,.88],.65),cl=n?hex(n.c1):k===0?CLOTHS[id%7]:side<0?[.2,.13,.22]:[.45,.5,.36],ac=n?hex(n.c2):k===0?CLOTHS[(id*3+2)%7]:side<0?[.75,.16,.14]:[.93,.82,.5],dk=mul(cl,.68),steel=[.62,.67,.76],wood=[.42,.28,.2],ink=[.1,.07,.16];
  if(k===3){const t=[],gun=[.24,.25,.33],C=side<0?[.36,.2,.2]:n?cl:[.48,.55,.38];A(b,'cube',[0,.62,.05],[1.55,.46,2.9],C);A(b,'cube',[0,.66,-1.42],[1.55,.42,.5],mul(C,.88),qPitch(.6));A(b,'cube',[0,.87,.5],[1.3,.08,1.5],mul(C,.8));A(b,'cube',[0,.64,.05],[1.57,.12,2.92],ac);
    for(const s of [-1,1]){A(b,'cube',[s*.98,.4,0],[.42,.62,2.7],gun);for(const z of [-1.35,1.35])A(b,'tube',[s*.98,.4,z],[.62,.42,.62],gun,qRoll(Math.PI/2));for(let i=0;i<4;i++)A(b,'tube',[s*1.12,.32,-1+i*.67],[.42,.2,.42],[.5,.5,.56],qRoll(Math.PI/2));for(let i=0;i<9;i++)A(b,'cube',[s*.98,.73,-1.28+i*.32],[.46,.06,.12],[.16,.16,.22]);A(b,'cube',[s*.98,.86,.05],[.52,.06,3.1],mul(C,.9));A(b,'ball2',[s*.55,.75,-1.62],[.17,.17,.1],[1,.9,.6],undefined,1);A(b,'tube',[s*.45,.9,1.5],[.12,.4,.12],gun,qPitch(-.5));}
    A(t,'tube',[0,.06,.1],[1.15,.14,1.15],gun);A(t,'cube',[0,.3,.18],[1.1,.4,1.25],C);A(t,'ball',[0,.3,-.4],[1,.42,.6],mul(C,.92));A(t,'cube',[0,.3,.86],[.8,.28,.3],mul(C,.75));A(t,'cube',[0,.36,.18],[1.12,.08,1.27],ac);t.push(['tube',beam([0,.3,-.6],[0,.36,-2],.085),gun],['tube',beam([0,.355,-1.88],[0,.365,-2.16],.135),gun]);A(t,'tube',[.26,.53,.32],[.44,.08,.44],mul(C,.7));
    A(t,'ball',[.26,.72,.32],[.34,.32,.32],fur);A(t,'ball',[.26,.79,.34],[.38,.26,.36],mul(C,.6));for(const s of [-1,1])A(t,'ball2',[.26+s*.07,.73,.17],[.07,.09,.04],ink);t.push(['tube',beam([-.4,.5,.6],[-.46,1.4,.66],.015),gun],['cube',trs([-.46,1.28,.82],[0,0,0,1],[.02,.2,.32]),ac]);const m={body:bake(b),top:bake(t)};figs.set(key,m);return m;}
  // shared: head with ears, muzzle and bright eyes
  A(b,'ball',[0,.93,0],[.46,.42,.43],fur);A(b,'ball2',[0,.85,-.16],[.26,.19,.2],pale);A(b,'ball2',[0,.9,-.255],[.075,.05,.05],[.55,.25,.32]);A(b,'ball2',[0,.8,-.245],[.07,.02,.03],[.4,.18,.24]);
  for(const s of [-1,1]){A(b,'ball2',[s*.1,.98,-.165],[.115,.14,.08],[1,1,1]);A(b,'ball2',[s*.095,.98,-.2],[.065,.095,.035],side<0?[1,.8,.2]:ink,undefined,side<0);if(side>=0){A(b,'ball2',[s*.095+.014,1.005,-.217],[.022,.026,.012],[1,1,1],undefined,1);A(b,'ball2',[s*.17,.87,-.14],[.08,.05,.05],[.98,.6,.58]);}A(b,'ball2',[s*.235,1.07,.03],[.17,.21,.09],fur,qRoll(-s*.5));A(b,'ball2',[s*.235,1.065,-.005],[.1,.14,.05],[.95,.66,.62],qRoll(-s*.5));A(b,'cube',[s*.1,1.065,-.185],[.085,.018,.02],mul(fur,.5),qRoll(side<0?s*.45:s*-.12));}
  A(b,'ball2',[0,.33,.27],[.17,.17,.24],fur);A(b,'ball2',[0,.4,.38],[.14,.16,.16],pale);A(leg,'tube',[0,-.07,0],[.13,.16,.13],k?mul(dk,.8):mul(fur,.85));A(leg,'ball2',[0,-.17,-.035],[.17,.12,.25],k?ink:wood);
  if(k===0){const v=id%4;A(b,'cone',[0,.46,0],[.66,.66,.58],cl);A(b,'tube',[0,.17,0],[.64,.07,.56],ac);A(b,'ball',[0,.56,0],[.4,.4,.35],cl);A(b,'tube',[0,.43,0],[.45,.065,.4],wood);A(b,'cube',[0,.43,-.2],[.09,.08,.04],[.95,.78,.35]);A(b,'ball2',[0,.715,0],[.36,.13,.33],ac);A(b,'ball2',[.06,.63,-.17],[.1,.2,.06],ac,qRoll(.2));
    if(v===0){A(b,'tube',[0,1.11,.02],[.74,.035,.74],[.93,.78,.45]);A(b,'ball',[0,1.15,.02],[.4,.26,.4],[.96,.83,.52]);A(b,'tube',[0,1.14,.02],[.405,.05,.405],ac);A(b,'ball2',[0,.4,-.2],[.32,.36,.1],[.97,.93,.85]);}
    if(v===1){A(b,'ball',[0,.98,.07],[.56,.52,.46],dk);A(b,'cone',[0,1.2,.2],[.28,.36,.28],dk,qPitch(1));A(b,'cube',[0,.5,.27],[.34,.36,.2],wood);A(b,'tube',[0,.72,.27],[.13,.38,.13],[.9,.82,.65],qRoll(Math.PI/2));}
    if(v===2){A(b,'ball2',[0,1.14,.08],[.4,.16,.36],mul(fur,.6));A(b,'ball2',[0,1.25,.12],[.2,.18,.2],mul(fur,.6));for(let i=0;i<5;i++)A(b,'ball2',[.17+Math.cos(i*1.257)*.045,1.15+Math.sin(i*1.257)*.045,-.08],[.055,.055,.03],[1,.75,.85]);A(b,'ball2',[.17,1.15,-.095],.04,[1,.85,.3]);A(b,'ball2',[0,.4,-.2],[.32,.36,.1],[.97,.93,.85]);}
    if(v===3){A(b,'ball',[0,1.09,.02],[.46,.22,.44],ac);A(b,'ball2',[0,1.09,-.22],[.32,.04,.22],mul(ac,.75));A(b,'ball2',[0,1.2,.02],.07,cl);A(b,'ball2',[0,.79,-.2],[.24,.14,.12],[.95,.93,.9]);A(b,'tube',[-.23,.35,-.02],[.2,.18,.2],[.75,.55,.3]);for(let i=0;i<3;i++)A(b,'ball2',[-.23+(i-1)*.05,.46,-.02+(i%2)*.05],.1,[[.9,.3,.25],[.95,.7,.25],[.5,.75,.35]][i]);}
    A(arm,'tube',[0,-.1,0],[.13,.24,.13],cl);A(arm,'tube',[0,-.215,0],[.145,.04,.145],ac);A(arm,'ball2',[0,-.27,0],[.12,.12,.12],pale);}
  else{const r=side<0,pl=r?[.3,.27,.35]:steel;A(b,'ball',[0,.52,0],[.44,.5,.38],cl);A(b,'ball',[0,.58,-.02],[.45,.34,.4],pl);A(b,'cube',[0,.36,-.16],[.2,.28,.06],r?ac:cl);A(b,'cube',[0,.36,-.195],[.07,.22,.01],ac);A(b,'tube',[0,.4,0],[.46,.07,.41],wood);A(b,'cube',[0,.4,-.215],[.1,.09,.03],[.95,.78,.35]);
    for(const s of [-1,1]){A(b,'ball2',[s*.25,.69,0],[.2,.15,.22],pl);A(b,'ball2',[s*.25,.7,0],[.21,.05,.23],ac);b.push(['tube',beam([s*.25,.66,0],[s*.2,.52,-.2],.055),cl],['tube',beam([s*.2,.52,-.2],[s*.07,.54,-.34],.05),cl]);A(b,'ball2',[s*.06,.54,-.36],.12,pale);if(r)A(b,'cone',[s*.28,.82,0],[.1,.2,.1],[.85,.82,.75],qRoll(-s*.4));}
    A(b,'cube',[.03,.58,-.36],[.07,.11,.36],[.22,.2,.3]);A(b,'tube',[.03,.6,-.62],[.05,.28,.05],[.35,.36,.46],qPitch(Math.PI/2));A(b,'ball2',[.03,.66,-.32],.08,r?[1,.35,.25]:[.5,.9,1],undefined,1);
    if(r){A(b,'ball',[0,.99,.07],[.57,.54,.47],[.2,.13,.22]);A(b,'cone',[0,1.24,.16],[.3,.3,.3],[.2,.13,.22],qPitch(.7));A(b,'cube',[0,.84,-.2],[.34,.14,.13],ac);A(b,'cone',[0,.45,.16],[.6,.75,.3],[.3,.1,.14]);}
    else{A(b,'ball',[0,1.06,.03],[.5,.34,.48],steel);A(b,'tube',[0,1.06,.02],[.53,.05,.52],mul(steel,.8));A(b,'cube',[0,1.08,-.24],[.05,.14,.04],ac);for(let i=0;i<5;i++)A(b,'ball2',[0,1.25-i*i*.012,-.1+i*.08],[.08,.17-i*.012,.12],i%2?ac:cl);A(b,'cube',[0,.5,.22],[.3,.32,.12],wood);}}
  const m={body:bake(b),arm:arm.length?bake(arm):null,leg:bake(leg)};figs.set(key,m);return m;}
const WHITE=[1,1,1];
function drawUnits(){for(const u of G.units.values()){const d=dist(u.p,P.head);if(d>Math.min(Q.far,95))continue;const f=figure(u.k,u.vil*7+u.id,u.side),q=qYaw(u.yaw);
    if(u.k===3){const y=u.p[1]+Math.abs(Math.sin(u.ph))*.02*u.w;put(f.body,trs([u.p[0],y,u.p[2]],q),WHITE);put(f.top,trs([u.p[0],y+.88,u.p[2]],qYaw(u.ty)),WHITE);}
    else{const s=u.k===0?1.02+(u.id%5)*.03:1.12,sw=Math.sin(u.ph)*u.w,hop=Math.abs(Math.cos(u.ph))*.05*u.w+Math.sin(now()*2+u.id)*.008,at=v=>add(add(u.p,[0,hop,0]),qrot(q,mul(v,s)));put(f.body,trs(at([0,0,0]),qmul(q,qRoll(sw*.05)),s),WHITE);
      if(d<55)for(const k of [-1,1]){put(f.leg,trs(at([k*.11,.23,0]),qmul(q,qPitch(sw*k*.8)),s),WHITE);if(f.arm)put(f.arm,trs(at([k*.23,.67,0]),qmul(q,qmul(qPitch(-sw*k*.9+(u.foe?0:Math.sin(now()*1.3+u.id)*.08)),qRoll(k*.28))),s),WHITE);}}
    const top=u.k===3?2.6:1.62;if(d<60&&(u.foe&&u.k||ownSide(u)&&u.k))put(u.foe?SHAPE.cone:SHAPE.ball2,trs(add(u.p,[0,top+.06,0]),u.foe?qRoll(Math.PI):Y0,u.foe?[.14,.2,.14]:.11),u.foe?[1,.25,.2]:[.35,1,.6],1);
    if(u.hp<100&&d<35){const w=u.k===3?1.6:.6,h=u.hp/100,c=add(u.p,[0,top+.28,0]);put(SHAPE.cube,trs(c,P.headQ,[w+.05,.09,.01]),[.12,.08,.18]);put(SHAPE.cube,trs(add(c,qrot(P.headQ,[-(1-h)*w/2,0,.012])),P.headQ,[w*h,.055,.01]),h>.5?[.4,.95,.55]:[1,.5,.3],1);}}
  for(const v of G.villages)if(!v.own){const b=[v.x+.5,v.y+2,v.z+.5];if(dist(b,P.head)<110){put(SHAPE.tube,beam(b,add(b,[0,6,0]),.07),[.9,.8,.65]);put(SHAPE.cube,trs(add(b,[.8,5.3,0]),qYaw(Math.sin(worldT()*1.6)*.18),[1.5,.9,.04]),[.93,.9,.84]);}}}
const armyText=()=>{const c=G.cap;if(!c||now()-c.t>1.8)return '';return c.held?`${c.n}: defeat the defenders to take it`:`${c.by} taking ${c.n}: ${Math.min(100,Math.round(c.k*100))}%`;};
