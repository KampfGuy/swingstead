'use strict';
// Space: nations of the 1960s and 1970s launch rockets from their capital, put satellites and stations in orbit,
// land on the Moon and fight in orbit. Orbit is high above the world, so everyone shares one sky.
const ORB=2400,PR=1250,PLC=[MID,ORB-1350,MID],MOON=[MID+1150,ORB+420,MID-1250],MR=230,SKYK=['sat','stn','ftr'],SKYR={sat:3.2,stn:10,ftr:3.6};
const SKYC={launch:20,sat:60,ftr:70,stn:250};

// ---------- the host ----------
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.skyOf=function(){if(!this.sky)this.sky={o:[],moon:[],fl:[]};return this.sky;};
  // What is saved and sent: everything but the fighters' current targets.
  W.skyData=function(){const s=this.skyOf();return {...s,o:s.o.map(({tg,tt,...r})=>r)};};
  W.cOrbit=function(){this.dirty=true;this.cast({t:'orbit',o:this.skyData()});};
  W.skyPos=function(o){return o.k==='ftr'?o.p:[MID+Math.cos(o.a)*o.r,o.h,MID+Math.sin(o.a)*o.r];};
  W.launchObj=function(n,k){const s=this.skyOf(),o={id:this.nextId++,k,n:n.id,hp:k==='stn'?500:k==='ftr'?120:60};o.max=o.hp;
    if(k==='ftr'){const h=s.o.find(x=>x.n===n.id&&x.k==='stn'),c=h?this.skyPos(h):[MID+rnd(-300,300),ORB+rnd(-20,60),MID+rnd(-300,300)];o.p=add(c,[rnd(-20,20),rnd(-10,10),rnd(-20,20)]);o.yaw=0;o.cd=0;}
    else{o.a=Math.random()*6.283;o.r=k==='stn'?rnd(380,620):rnd(250,900);o.h=ORB+(k==='stn'?rnd(40,90):rnd(-40,120));o.w=(k==='stn'?.012:.03)*(Math.random()<.5?-1:1);}
    s.o.push(o);this.cOrbit();return o;};
  W.skyBoom=function(o,by){const s=this.skyOf();s.o=s.o.filter(x=>x!==o);const n=this.natId(o.n);this.cast({t:'skyboom',id:o.id,p:this.skyPos(o)});this.shout(`${by?by+' destroyed':'Lost:'} a ${o.k==='sat'?'satellite':o.k==='stn'?'space station':'space fighter'} of ${n?.name||'a fallen nation'}`,o.k==='ftr'&&!n?.mh.length);this.cOrbit();};
  // Fighters hunt the satellites, stations, fighters and capsules of nations they are at war with.
  W.orbit=function(dt){const s=this.sky;if(!s||!s.o.length)return;const ps=this.c.filter(c=>c.pos&&c.pos[1]>ORB-400);
    for(const o of s.o){if(o.k!=='ftr'){o.a+=o.w*dt;continue;}const n=this.natId(o.n);o.cd-=dt;if(!n){o.hp=0;continue;}
      if(!o.tg||this.now>(o.tt||0)){o.tt=this.now+1;let bd=1400;o.tg=null;for(const x of s.o)if(x!==o&&x.hp>0&&n.war.includes(x.n)){const d=dist(this.skyPos(x),o.p);if(d<bd){bd=d;o.tg={o:x};}}
        for(const c of ps)if(this.hostile('n'+n.id,this.facP(c))){const d=dist(c.pos,o.p);if(d<bd){bd=d;o.tg={c};}}}
      let g=null;if(o.tg){if(o.tg.o&&o.tg.o.hp<=0||o.tg.c&&!ps.includes(o.tg.c))o.tg=null;else g=o.tg.o?this.skyPos(o.tg.o):o.tg.c.pos;}
      const home=s.o.find(x=>x.n===o.n&&x.k==='stn'),c=home?this.skyPos(home):[MID,ORB+40,MID],ang=this.now*.08+o.id;if(!g)g=add(c,[Math.cos(ang)*140,20,Math.sin(ang)*140]);
      const d=sub(g,o.p),L=len(d),want=o.tg?70:4,sp=L>want?Math.min(46,(L-want)*1.4):0;if(L>.1){o.p=add(o.p,mul(d,sp*dt/L));o.yaw=Math.atan2(-d[0],-d[2]);}
      if(o.tg&&L<320&&o.cd<=0){o.cd=rnd(1,1.6);const v=mul(norm(add(d,[rnd(-3,3),rnd(-3,3),rnd(-3,3)])),160),m=JSON.stringify({t:'us',p:o.p.map(x=>+x.toFixed(2)),v:v.map(x=>+x.toFixed(2)),g:0,r:0,d:12,to:o.tg.c?o.tg.c.id:0,by:n.name+' in space',c:n.c1});for(const q of ps)if(dist(q.pos,o.p)<700)q.send(m);
        if(o.tg.o&&Math.random()<.7){const x=o.tg.o;x.hp-=Math.round(rnd(7,12)*AGES[ageOf(n)].dm);if(x.hp<=0)this.skyBoom(x,n.name);}}}
    for(const o of [...s.o])if(o.hp<=0&&s.o.includes(o))this.skyBoom(o);};
  W.skySend=function(){const s=this.sky,a=[];if(!s)return;for(const o of s.o){const p=this.skyPos(o);a.push(o.id,SKYK.indexOf(o.k),o.n,Math.round(p[0]*10),Math.round(p[1]*10),Math.round(p[2]*10),Math.round(o.yaw*50||0),Math.ceil(o.hp/o.max*100));}
    const m=JSON.stringify({t:'sky',a}),far=this.step%40===0;for(const c of this.c)if(c.pos&&(c.pos[1]>300||far))c.send(m);};
  wrap('sim',function(b){b.call(this);if(this.sky&&this.villages&&this.step%2===0){try{this.orbit(.2);if(this.step%4===0)this.skySend();}catch(e){console.warn('orbit',e);}}});
  wrap('ex',function(b){return {...b.call(this),sky:this.sky?this.skyData():undefined};});
  wrap('fall',function(b,n){b.call(this,n);if(this.sky){const k=this.sky.o.length;this.sky.o=this.sky.o.filter(o=>o.n!==n.id);if(k!==this.sky.o.length)this.cOrbit();}});
  wrap('payday',function(b){b.call(this);const s=this.sky;if(s&&s.o.length){for(const n of this.nations){const k=s.o.filter(o=>o.n===n.id&&o.k!=='ftr').reduce((t,o)=>t+(o.k==='stn'?15:5),0);if(k)n.gold+=k;}}
    for(const n of this.nations){if(!n.ai||ageOf(n)<3||Math.random()>.4)continue;const mine=k=>this.skyOf().o.filter(o=>o.n===n.id&&o.k===k).length;
      if(ageOf(n)>=4&&!mine('stn')&&n.gold>SKYC.stn+40){n.gold-=SKYC.stn;this.launchObj(n,'stn');this.shout(`${n.name} put a space station in orbit`);}
      else if(n.war.length&&mine('ftr')<3&&n.gold>SKYC.ftr+30){n.gold-=SKYC.ftr;this.launchObj(n,'ftr');}
      else if(mine('sat')<3&&n.gold>SKYC.sat+30){n.gold-=SKYC.sat;this.launchObj(n,'sat');this.shout(`${n.name} launched a satellite`,true);}}this.cNations();});
  wrap('msg',function(b,c,m){if(!['launch','orb','skyhit','moon'].includes(m.t)||!this.villages)return b.call(this,c,m);if(!c.pos)return;const n=this.nat(c.u),s=this.skyOf();
    if(m.t==='skyhit'){const o=s.o.find(o=>o.id===m.id);if(!o||dist(this.skyPos(o),c.pos)>700)return;if(!this.hostile(this.facP(c),'n'+o.n)){const x=this.natId(o.n);if(this.now-(c.told||-9)>3){c.told=this.now;this.say(c,`You are at peace with ${x?.name||'them'}.`);}return;}
      o.hp-=this.dmg(int(m.d));if(o.hp<=0){if(n){n.gold+=o.k==='stn'?60:15;this.cNations();}this.skyBoom(o,c.name);}return;}
    if(m.t==='moon'){const p=hues(m.p,3);if(p.length!==3||dist(c.pos,MOON)>MR+60||!n)return;if(!s.fl.some(f=>f[0]===n.id)){const d=norm(sub(p,MOON));s.fl.push([n.id,...add(MOON,mul(d,MR)).map(x=>+x.toFixed(1))]);}
      if(!s.moon.includes(n.id)){s.moon.push(n.id);const first=s.moon.length===1;n.gold+=first?200:80;this.shout(`${c.name} of ${n.name} landed on the Moon`+(first?', the first ever to do it':''));this.cNations();}this.cOrbit();return;}
    if(!n)return this.say(c,'Found or join a nation first.');if(ageOf(n)<3)return this.say(c,'Space opens in the 1960s. Move your nation forward on the Era page.');
    if(m.t==='launch'){const cap=this.vil(n.cap)?.own===n.id?this.vil(n.cap):this.villages.find(v=>v.own===n.id);if(!cap)return;if(n.gold<SKYC.launch)return this.say(c,`A launch costs ${SKYC.launch} glint. ${n.name} has ${n.gold}.`);
      for(const e of this.ents.filter(e=>e.kind==='craft'&&e.uh===c.u)){this.ents=this.ents.filter(x=>x!==e);this.cast({t:'egone',id:e.id});}n.gold-=SKYC.launch;this.cNations();const x=cap.x+34.5,z=cap.z+.5;this.mkRide('craft',ageOf(n),[x,Math.max(groundY(x,z),SEA)+3,z,0,0,0],c);this.shout(`${c.name} lifts off from ${cap.name}`,true);return;}
    if(m.t==='orb'){const k=m.k;if(!SKYC[k]||k==='launch')return;if(k==='stn'&&ageOf(n)<4)return this.say(c,'Space stations come in the 1970s.');if(n.mh[0]!==c.u&&k!=='ftr')return this.say(c,'Only your leader can do that.');
      const have=s.o.filter(o=>o.n===n.id&&o.k===k).length;if(have>=(k==='stn'?1:k==='ftr'?6:5))return this.say(c,`${n.name} already has as many as it can keep up there.`);if(n.gold<SKYC[k])return this.say(c,`That costs ${SKYC[k]} glint. ${n.name} has ${n.gold}.`);
      n.gold-=SKYC[k];this.cNations();this.launchObj(n,k);this.shout(`${n.name} launched a ${k==='sat'?'satellite':k==='stn'?'space station':'space fighter'}`,k==='ftr');}});}

// ---------- every player ----------
G.sky=new Map();G.orbit={o:[],moon:[],fl:[]};
NET.sky=m=>{const a=m.a,seen=new Set();for(let i=0;i+7<a.length;i+=8){const id=a[i],p=[a[i+3]/10,a[i+4]/10,a[i+5]/10];let o=G.sky.get(id);if(!o){o={id,p:p.slice()};G.sky.set(id,o);}o.k=SKYK[a[i+1]];o.n=a[i+2];o.tp=p;o.yaw=a[i+6]/50;o.hp=a[i+7];seen.add(id);}for(const id of [...G.sky.keys()])if(!seen.has(id))G.sky.delete(id);};
NET.orbit=m=>{G.orbit=m.o||{o:[],moon:[],fl:[]};};
NET.skyboom=m=>{G.sky.delete(m.id);if(dist(m.p,P.head)<900)boom(m.p,5);};
const inSpace=()=>P.head[1]>ORB-500;
function fly(e,dt){const p=e.p;if(e.up===undefined)e.up=p[1]<ORB-150;
  if(e.up){e.vy=Math.min(190,(e.vy||3)+dt*(6+(e.vy||0)*.55));p[1]+=e.vy*dt;p[4]=mix(p[4],1.5,Math.min(1,dt*2));if(p[1]>=ORB){p[1]=ORB;e.up=false;e.vy=0;e.spd=0;p[4]=0;snd(300,900,1.2,.15);toast('You are in orbit. Fly with the stick, go up and down to change height. Find the Moon, and fight for your nation up here.');}return;}
  const [sx,sy]=I.move;e.spd=mix(e.spd||0,-sy*e.max_,Math.min(1,dt*1.1));e.tr=mix(e.tr||0,-sx*e.turn,Math.min(1,dt*4));p[3]+=e.tr*dt;e.vy=mix(e.vy||0,I.climb*30,Math.min(1,dt*3));const v=mul(fwd(p[3]),e.spd);
  let np=[clamp(p[0]+v[0]*dt,MID-4000,MID+4000),Math.min(p[1]+e.vy*dt,ORB+1400),clamp(p[2]+v[2]*dt,MID-4000,MID+4000)];const dm=dist(np,MOON);
  const mh=moonH(np[0],np[2]),top=mh!==null&&np[1]>MOON[1]+MR*.3;
  if(top?np[1]<mh+1.8:dm<MR+3.4){if(top){np[1]=mh+1.8;e.vy=Math.max(0,e.vy);}else np=add(MOON,mul(norm(sub(np,MOON)),MR+3.4));e.spd*=.6;if(!e.landed){e.landed=true;send({t:'moon',p:np});toast('You landed on the Moon. Your flag goes up for your nation.'+(top?' Step out of the capsule to walk on it.':''));snd(500,1000,.6,.15);}}else if(top?np[1]>mh+14:dm>MR+14)e.landed=false;
  p[0]=np[0];p[1]=np[1];p[2]=np[2];p[4]=clamp(e.vy*.02,-.4,.4);p[5]=e.tr*.4;
  if(p[1]<ORB-260){send({t:'scrap',id:e.id});respawn();toast('Your capsule came back down safely.');}}
function comeHome(){const e=P.ent;if(e&&e.kind==='craft'){send({t:'scrap',id:e.id});}respawn();menu(false);toast('Back on the ground.');}
// Leaving a capsule in orbit would mean falling all the way down, so the use button stays in.
{const base=use;use=function(){if(P.ent&&P.ent.kind==='craft'&&inSpace()&&!P.ent.landed)return toast('You cannot step out into space. To go home, fly down, or use the Space page.');base();};}
let planet=null,farSet=260;
// The planet: a cube puffed out into a ball, with the world itself drawn on the face that points up.
let atmo=null,moonM=null;
function planetMesh(){if(planet&&planet.seed===seed)return planet.m;if(planet)freeMesh(planet.m);const B=new Builder(),col=d=>{if(d[1]>.3){const u=d[0]/d[1],v=d[2]/d[1];if(Math.abs(u)<.8&&Math.abs(v)<.8){const x=Math.floor(MID+u/.8*MID),z=Math.floor(MID+v/.8*MID),h=heights[clamp(x,0,N-1)+clamp(z,0,N-1)*N];return h<SEA-4?[.13,.27,.56]:h<SEA?[.22,.45,.7]:h>27?[.7,.7,.76]:h>20?[.36,.52,.34]:[.3,.6,.36];}}
    if(d[1]<-.86)return [.92,.94,.97];const f=fbm(d[0]*3+9,d[2]*3+d[1]*4,77);return d[1]<.3&&f>.56?(f>.66?[.5,.48,.4]:[.32,.55,.32]):[.13,.27,.56];};
  const m=cubeBall(B,PR,128,32,col);m.box=null;planet={seed,m};if(!atmo){atmo=cubeBall(new Builder(),PR*1.018,24,24,()=>[1,1,1]);atmo.box=null;}return m;}
function cubeBall(B,Rad,Gt,Gs,col){
  for(const [n,u,v] of [[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,1]],[[1,0,0],[0,0,1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[1,0,0],[0,1,0]]]){const G=n[1]>0?Gt:Gs,o=B.n;
    for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const d=norm(add(n,add(mul(u,-1+2*i/G),mul(v,-1+2*j/G))));B.vert(mul(d,Rad),d,col(d),0);}
    const P0=B.v.slice(o*10,o*10+3),P1=B.v.slice((o+1)*10,(o+1)*10+3),P2=B.v.slice((o+G+2)*10,(o+G+2)*10+3),flip=dot(cross(sub(P1,P0),sub(P2,P0)),P0)<0;
    for(let j=0;j<G;j++)for(let i=0;i<G;i++){const a=o+j*(G+1)+i,b=a+1,c=a+G+2,d=a+G+1;if(flip)B.i.push(a,c,b,a,d,c);else B.i.push(a,b,c,a,c,d);}}
  return B.done();}function spaceStep(dt){const h=P.head[1],far=h>160?7500:260;if(far!==farSet){farSet=far;G.far=far;try{xr?.updateRenderState({depthFar:far>300?7500:300});}catch{}}
  const k=1-Math.exp(-6*dt);for(const o of G.sky.values()){o.p=dist(o.p,o.tp)>200?o.tp.slice():lerp(o.p,o.tp,k);}
  if(h<300||!G.sky.size)return;for(const s of G.shots){if(!s.mine||s.life<=0)continue;for(const o of G.sky.values())if(dist(o.p,s.p)<SKYR[o.k]+.6){send({t:'skyhit',id:o.id,d:s.d});s.life=0;G.hitT=now();snd(900,1300,.07,.1);for(let i=0;i<5;i++)G.parts.push({p:s.p.slice(),v:[rnd(-3,3),rnd(-3,3),rnd(-3,3)],l:.4,z:.15,c:[1,.8,.4],g:1,k:0});break;}}}
{const base=stepUnits;stepUnits=function(dt){base(dt);try{spaceStep(dt);}catch(e){console.warn('space',e);}};}
// Higher up the sky darkens, the stars come out and the far side of the world comes into view.
{const base=skyAt;skyAt=function(T,far=130){const s=base(T,far),h=typeof P!=='undefined'&&P.head?P.head[1]:0,k=ss(160,1500,h);if(k<=0)return s;const L=(a,b)=>lerp(a,b,k),sun=norm([.55,.32,.62]);
  s.fog=L(s.fog,[.004,.005,.016]);s.top=L(s.top,[0,0,.012]);s.night=mix(s.night,.82,k);s.far=mix(far,7000,k);s.amb=L(s.amb,[.28,.29,.36]);s.dir=norm(L(s.dir,sun));s.sun=norm(L(s.sun,sun));s.dirC=L(s.dirC,[1.2,1.12,1]);s.space=k;s.lamp=mix(s.lamp,.3,k);return s;};}
function drawSpace(){const h=P.head[1],T=worldT();
  // spaceports: a rocket on its pad next to each capital of the 1960s and later
  if(h<300)for(const n of G.nations){if(ageOf(n)<3)continue;const v=G.villages.find(v=>v.id===n.cap&&v.own===n.id);if(!v)continue;const x=v.x+34.5,z=v.z+.5;if(Math.hypot(x-P.head[0],z-P.head[2])>220)continue;const g=Math.max(groundY(x,z),SEA),c=hex(n.c1);
    put(SHAPE.cube,trs([x,g-.2,z],Y0,[9,.6,9]),[.5,.5,.55]);put(SHAPE.tube,trs([x,g+7,z],Y0,[2.4,13,2.4]),[.93,.94,.96]);put(SHAPE.cone,trs([x,g+15.5,z],Y0,[2.4,4,2.4]),c);put(SHAPE.tube,trs([x,g+3,z],Y0,[2.5,1.2,2.5]),c);for(const [a,b] of [[1.8,0],[-1.8,0],[0,1.8],[0,-1.8]])put(SHAPE.cube,trs([x+a,g+1.5,z+b],qYaw(Math.atan2(a,b)),[.2,3,1.2]),c);
    for(const a of [-1,1])put(SHAPE.cube,trs([x+a*3.6,g+9,z],Y0,[.5,18,.5]),[.75,.3,.25]);put(SHAPE.cube,trs([x+2.4,g+12,z],Y0,[2.4,.3,.4]),[.75,.3,.25]);}
  if(h<500)return;
  {const s=solid.filter(i=>i.mesh!==SHAPE.sea);solid.length=0;solid.push(...s);}
  put(planetMesh(),trs(PLC),[1,1,1]);put(atmo,trs(PLC),[.45,.66,1],.6,0,.16);
  if(!moonM){moonM=cubeBall(new Builder(),MR,20,20,d=>{const f=fbm(d[0]*4+3,d[2]*4+d[1]*3,5);return f>.6?[.47,.46,.5]:f>.55?[.58,.57,.6]:[.7,.69,.72];});moonM.box=null;}put(moonM,trs(MOON),[1,1,1]);
  for(const f of G.orbit.fl||[]){const n=nation(f[0]);if(!n)continue;const b0=f.slice(1),mh=moonH(b0[0],b0[2]),b=mh!==null&&b0[1]>MOON[1]+MR*.3?[b0[0],mh,b0[2]]:b0,u=mh!==null&&b0[1]>MOON[1]+MR*.3?[0,1,0]:norm(sub(b,MOON)),top=add(b,mul(u,6));put(SHAPE.tube,beam(b,top,.08),[.9,.88,.8]);if(dist(b,P.head)<300)putTex(flagTex(n),trs(add(top,[1.3,-1,0]),qYaw(Math.sin(T)*.1),[2.4,1.6,1]));}
  for(const o of G.sky.values()){const d=dist(o.p,P.head);if(d>3000)continue;const n=nation(o.n),c=n?hex(n.c1):[.8,.8,.8],c2=n?hex(n.c2):[.6,.6,.7],p=o.p;
    if(o.k==='sat'){const q=qYaw(T*.2+o.id);put(SHAPE.cube,trs(p,q,[1.4,1.4,2]),[.85,.82,.6]);put(SHAPE.cube,trs(add(p,qrot(q,[0,.8,0])),q,[.5,.3,.5]),c);for(const s of [-1,1])put(SHAPE.cube,trs(add(p,qrot(q,[s*3,0,0])),q,[4,.08,1.6]),[.22,.3,.65],.15);put(SHAPE.ball2,trs(add(p,qrot(q,[0,0,-1.6])),q,[1.4,1.4,.4]),[.9,.9,.92]);}
    else if(o.k==='stn'){const q=qYaw(T*.05+o.id);put(SHAPE.tube,trs(p,q,[5,9,5]),[.88,.88,.9]);put(SHAPE.tube,trs(p,qmul(q,qPitch(Math.PI/2)),[3,16,3]),[.8,.8,.84]);for(let i=0;i<8;i++){const a=i*Math.PI/4;put(SHAPE.cube,trs(add(p,qrot(q,[Math.cos(a)*9,0,Math.sin(a)*9])),qmul(q,qYaw(-a)),[1.4,1.4,5]),i%2?c:[.85,.85,.88]);}
      for(const s of [-1,1])put(SHAPE.cube,trs(add(p,qrot(q,[0,s*7,0])),q,[14,.1,3]),[.22,.3,.65],.15);put(SHAPE.ball2,trs(add(p,[0,5,0]),Y0,1),c2,1);}
    else{const q=qYaw(o.yaw);put(SHAPE.tube,trs(p,qmul(q,qPitch(Math.PI/2)),[1.2,4.4,1.2]),[.85,.86,.9]);put(SHAPE.cone,trs(add(p,qrot(q,[0,0,-2.6])),qmul(q,qPitch(-Math.PI/2)),[1.18,1.4,1.18]),c);for(const s of [-1,1])put(SHAPE.cube,trs(add(p,qrot(q,[s*1.6,0,.6])),qmul(q,qYaw(-s*.4)),[2.4,.12,1.6]),c);put(SHAPE.ball2,trs(add(p,qrot(q,[0,0,2.4])),q,[.7,.7,.4]),[1,.7,.35],1);}
    if(d<160){put(SHAPE.ball2,trs(add(p,[0,SKYR[o.k]+1.6,0]),Y0,.4),n&&n.id===me().nat?[.35,1,.6]:n&&myNation()?.war.includes(n.id)?[1,.25,.2]:[1,.9,.5],1);if(d<70)putTex(label(`${n?.name||'?'} ${o.k==='sat'?'satellite':o.k==='stn'?'station':'fighter'} ${o.hp}%`),trs(add(p,[0,SKYR[o.k]+3,0]),P.headQ,[3.4,.64,1]));}}}
{const base=buildScene;buildScene=function(){base();if(!G.hub)drawSpace();};}
PAGES.Space=({text,btn,g})=>{const n=myNation(),a=n?ageOf(n):0,e=P.ent,up=e&&e.kind==='craft',lead=me().lead,mine=k=>[...G.sky.values()].filter(o=>o.n===me().nat&&o.k===k).length;text('Space',40,116,32,750);
  if(up||inSpace())btn('Return to the ground',634,92,350,56,comeHome,{bg:'#ff9d7a',z:22});
  if(!n||a<3){text(n?`${n.name} is in the ${AGES[a].n}. Space opens in the 1960s: move forward on the Era page.`:'Found or join a nation. Nations of the 1960s and 1970s can go to space.',40,170,23,500);}
  else{text(`${n.name}'s spaceport stands next to its capital. Your nation pays for launches.`,40,160,22,500);
    btn(`Launch to orbit (${SKYC.launch} glint)`,40,190,460,72,()=>{send({t:'launch'});menu(false);},{bg:'#ffcf6b',z:23});
    btn(`Satellite (${SKYC.sat}): +5 glint each payday`,520,190,464,72,()=>send({t:'orb',k:'sat'}),{z:20});
    btn(`Space fighter (${SKYC.ftr}): fights in orbit`,40,276,460,72,()=>send({t:'orb',k:'ftr'}),{z:20});
    btn(a>=4?`Space station (${SKYC.stn}): +15 each payday`:'Space station: in the 1970s',520,276,464,72,()=>{if(a>=4)send({t:'orb',k:'stn'});},{z:20});
    text(`Yours up there: ${mine('sat')} satellites, ${mine('stn')} stations, ${mine('ftr')} fighters.`+(lead?'':' Satellites and stations are your leader\'s call.'),40,378,21,500);}
  text('How it works',40,428,26,700);['Your capsule climbs straight up to orbit. Fly with the stick, up and down to change height.','The Moon hangs over one side of the world. Land on it to plant your flag. The first nation there wins 200 glint.',
    'Fighters of nations at war hunt each other, satellites, stations and capsules. Shoot enemy ones down for glint.','Fly back down below orbit and your capsule brings you home.'].forEach((s,i)=>text(s,40,462+i*32,20,500,'#241a3b',940));
  const ml=(G.orbit.moon||[]).map(id=>nation(id)?.name).filter(Boolean);text(ml.length?'On the Moon: '+ml.join(', '):'Nobody has reached the Moon yet.',40,604,22,650);
  const c=new Map();for(const o of G.sky.values())c.set(o.n,(c.get(o.n)||0)+1);text('In orbit: '+([...c].map(([id,k])=>`${nation(id)?.name||'?'} ${k}`).join(', ')||'nothing yet'),40,640,20,500,'#241a3b',940);};
