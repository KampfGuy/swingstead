'use strict';
// Vehicles: players drive the same tanks, ships and planes the armies use, in the look of their nation's era.
// A vehicle is a machine with a hidden box of blocks to stand on and to be hit, drawn with the army's model.
// s: how much bigger than the army model, max: top speed in each era, hp: toughness in each era.
const RIDE={tank:{s:1.7,max:[6.5,8,9,10.5,12,13,14,15.5],turn:1.3,hp:[160,190,230,280,330,380,430,490],k:3,u:'t'},ship:{s:2.05,max:[13,16,18,21,24,26,28,31],turn:.75,hp:[260,300,350,420,480,540,600,680],k:4,u:'b'},
  plane:{s:1.2,max:[30,38,46,64,78,86,92,100],turn:1.1,hp:[90,105,120,150,175,195,215,240],k:5,u:'p'},craft:{s:1,max:[70,70,70,80,90,100,110,120],turn:1.2,hp:[200,200,200,240,300,330,360,400],k:9}};
KIND.tank={v:52,g:9,r:2.4,d:46,cd:2};KIND.craft={v:150,g:0,r:1.6,d:30,cd:.4};
function rideCells(k){const o=[],p=(x,y,z,b)=>o.push(x,y,z,b);
  if(k==='tank'){for(let x=-1;x<=1;x++)for(let z=-2;z<=2;z++){p(x,-1,z,8);if(x||z)p(x,0,z,8);}p(0,0,0,15);p(0,0,-3,14);}
  if(k==='ship'){for(let x=-2;x<=2;x++)for(let z=-4;z<=7;z++)for(const y of [-2,-1])if(!(Math.abs(x)===2&&z===-4))p(x,y,z,8);p(0,0,0,15);p(0,0,-3,14);p(0,0,6,14);}
  if(k==='plane'){for(let z=-2;z<=2;z++)if(z)p(0,0,z,8);for(let x=-3;x<=3;x++)if(x)p(x,0,0,8);for(const x of [-1,1])p(x,0,2,8);p(0,0,0,15);p(-1,0,-1,14);p(1,0,-1,14);}
  if(k==='craft'){for(let x=-1;x<=1;x++)for(let z=-2;z<=2;z++)if(x||z)p(x,0,z,8);p(0,0,0,15);p(0,0,-3,14);}
  return o;}

// ---------- the host ----------
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.mkRide=function(k,a,p,c,arm){const R=RIDE[k],hp=R.hp[a],n=this.nat(c.u),e={id:this.nextId++,kind:k,b:rideCells(k),p:p.map(x=>+(+x).toFixed(3)),m:k[0]+a,nat:n?n.id:0,on:c.name,uh:c.u,hp,max:hp,seats:[c.id],ride:1};if(arm)e.arm=arm;
    this.msg(c,{t:'unboard'});e.seats=[c.id];this.ents.push(e);this.dirty=true;this.cast({t:'ent',e});this.cSeats(e);return e;};
  // Back to the army: a vehicle taken from your nation becomes one of its units again.
  W.unRide=function(e){this.ents=this.ents.filter(x=>x!==e);this.dirty=true;this.cast({t:'egone',id:e.id,boom:false});const a=e.arm,n=a&&this.natId(a.n),R=RIDE[e.kind];if(!n||!R.u)return;
    const v=this.vil(a.v)&&this.vil(a.v).own===n.id?this.vil(a.v):this.villages.filter(v=>v.own===n.id).sort((p,q)=>flat2(p.x,p.z,e.p[0],e.p[2])-flat2(q.x,q.z,e.p[0],e.p[2]))[0];if(!v)return;
    const k=R.u,u=k==='p'?this.add('p',v,n.id):this.mk(k,n.id,v.id,e.p[0],e.p[2],k==='b'?WATERY:groundY(e.p[0],e.p[2]));if(k==='b'&&!afloat(u.x,u.z)){const q=berth(v,0);u.x=q[0];u.z=q[1];}u.g=a.g||0;u.yaw=e.p[3];this.count();this.cNations();};
  W.dropRide=function(c){for(const e of this.ents.filter(e=>e.ride&&e.uh===c.u&&e.kind!=='craft'))if(!e.seats.some(s=>s!==c.id))this.unRide(e);};
  wrap('msg',function(b,c,m){if(!['ride','drive','unride'].includes(m.t)||!this.villages)return b.call(this,c,m);if(!c.pos)return;const n=this.nat(c.u);
    if(m.t==='ride'){const R=RIDE[m.k];if(!R||m.k==='craft')return;const p=hues(m.p,4);if(p.length!==4||flat2(p[0],p[2],c.pos[0],c.pos[2])>40||p[1]<0||p[1]>120)return;if(this.ents.length>=100)return this.say(c,'This world already has 100 machines.');
      if(!this.R('army'))return this.say(c,'The host turned off tanks, boats and planes.');this.dropRide(c);this.mkRide(m.k,n?ageOf(n):1,[p[0],p[1],p[2],p[3],0,0],c);return;}
    if(m.t==='drive'){const u=this.units.find(u=>u.id===m.id&&u.hp>0);if(!n||!u||u.side!==n.id||!'tbp'.includes(u.k)||flat2(u.x,u.z,c.pos[0],c.pos[2])>14)return this.say(c,'Stand next to one of your own tanks, boats or planes.');
      if(u.k==='p'&&u.st)return this.say(c,'That plane is flying. Wait until it lands.');if(u.king||u.pst)return;const k={t:'tank',b:'ship',p:'plane'}[u.k],p=k==='ship'?[u.x,13.5,u.z]:k==='tank'?[u.x,u.y+1.5,u.z]:[u.x,u.y+.55,u.z];
      this.units=this.units.filter(x=>x!==u);this.cast({t:'ugone',id:u.id});this.dropRide(c);this.mkRide(k,ageOf(n),[...p,u.yaw,0,0],c,{n:n.id,v:u.vil,g:u.g||0});this.count();this.cNations();return;}
    if(m.t==='unride'){for(const e of this.ents.filter(e=>e.ride&&e.uh===c.u))this.unRide(e);}});}

// ---------- every player ----------
NET.ugone=m=>{G.units.delete(m.id);};
{const base=addEnt;addEnt=function(e){base(e);if(e.m){const R=RIDE[e.kind]||RIDE.tank;freeMesh(e.mesh);e.mesh={n:0,vao:null,vb:null,ib:null};e.max_=R.max[+e.m[1]||0];e.turn=R.turn;}};}
{const base=fireEnt;fireEnt=function(e){const k=KIND[e.kind],d=k.d;if(e.m)k.d=Math.round(d*AGES[+e.m[1]||0].dm);try{base(e);}finally{k.d=d;}};}
const turretYaw=e=>P.ent===e&&e.seats[0]===G.id?Math.atan2(-I.d[0],-I.d[2]):e.p[3]+(e.kind==='tank'?e.p[5]:0);
// Tanks follow the ground, climb one block at a time and push through shallow rivers.
function drive(e,dt){const [sx,sy]=I.move,p=e.p;e.thr=-sy;e.spd+=(e.thr*(e.thr<0?.6:1)*e.max_-e.spd)*Math.min(1,dt*2.2);e.tr=mix(e.tr||0,-sx*e.turn*(Math.abs(e.spd)>.5||Math.abs(sx)>.1?1:0),Math.min(1,dt*5));
  const ny=p[3]+e.tr*dt,f=fwd(ny),r=[-f[2],0,f[0]],np=add(p,mul(f,e.spd*dt)),Gy=(a,b)=>groundY(np[0]+f[0]*a+r[0]*b,np[2]+f[2]*a+r[2]*b),side=a=>Math.max(Gy(a,-1.2),Gy(a,0),Gy(a,1.2));
  const fr=side(2.2),bk=side(-2.2),md=side(0),ty=Math.max(fr,bk,md)+1.5,deep=groundY(np[0],np[2])<SEA-3;
  if(!deep&&ty-p[1]<2.3){if(ty-p[1]>1)e.spd*=Math.exp(-dt*3);p[0]=np[0];p[2]=np[2];p[3]=ny;p[1]=ty>p[1]?mix(p[1],ty,Math.min(1,dt*12)):Math.max(ty,p[1]-10*dt);}else{e.spd*=-.2;if(Math.abs(e.tr)>.05)p[3]=ny;}
  p[4]=mix(p[4],clamp(Math.atan2(fr-bk,4.4),-.55,.55),Math.min(1,dt*6));p[5]=angDiff(Math.atan2(-I.d[0],-I.d[2]),p[3]);}
{const base=pilot;pilot=function(e,dt){if(e.kind==='tank')return drive(e,dt);if(e.kind==='craft')return fly(e,dt);base(e,dt);};}
// Walk up to one of your nation's tanks, boats or planes and use it to take the controls.
{const base=use;use=function(){if(!P.ent&&!findUse()){const n=me().nat,u=n?[...G.units.values()].filter(u=>u.k>=3&&u.k<=5&&!u.foe&&u.side===n&&dist(u.p,P.head)<UR[u.k]+3.5).sort((a,b)=>dist(a.p,P.head)-dist(b.p,P.head))[0]:null;if(u){send({t:'drive',id:u.id});return;}}base();};}
function ride(k){if(P.ent)return toast('Leave the vehicle you are in first.');const y=P.yaw,f=fwd(y);let p;
  if(k==='ship'){p=shipSpot({b:rideCells('ship')},add(P.head,mul(f,10)),y,4);if(!p)return toast('No open water here. Go to the coast or a wide river.');}
  else{const q=add(P.head,mul(f,k==='plane'?9:5));const g=groundY(q[0],q[2]);if(g<SEA&&k==='plane')return toast('Find open ground for the plane to stand on.');p=[q[0],Math.max(g,10)+(k==='tank'?1.5:.55),q[2]];}
  send({t:'ride',k,p:[p[0],p[1],p[2],y]});menu(false);}
const rideFigs=new Map();
function rideFig(e){const a=+e.m[1]||0,R=RIDE[e.kind],k=R.k;if(k===9)return craftFig(e.nat);if(k===3&&a===2||k===4&&a===0||k===5&&a===0)return figBase(k,e.id,e.nat||0);
  const n=nation(e.nat),key='R'+k+a+(n?n.c1+n.c2:'m');let f=rideFigs.get(key);if(!f){f=eraFig(k,a,n?hex(n.c1):[.48,.55,.38],n?hex(n.c2):[.9,.85,.7],false);rideFigs.set(key,f);}return f;}
function craftFig(id){const n=nation(id),key='C'+(n?n.c1+n.c2:'m');let f=rideFigs.get(key);if(f)return f;const b=[],A=(s,p,z,c,q=Y0,e)=>b.push([s,trs(p,q,z),c,e]),C=n?hex(n.c1):[.8,.8,.82],ac=n?hex(n.c2):[.3,.4,.8],wh=[.92,.93,.95],dk=[.2,.21,.26],R=Math.PI/2;
  A('tube',[0,0,.2],[1.5,4.4,1.5],wh,qPitch(R));A('cone',[0,0,-2.6],[1.48,1.6,1.45],wh,qPitch(-R));A('ball2',[0,.45,-1.6],[.8,.5,1.2],[.5,.8,.95]);A('tube',[0,0,-.3],[1.53,.5,1.53],C,qPitch(R));A('tube',[0,0,1.4],[1.53,.3,1.53],ac,qPitch(R));
  for(const s of [-1,1]){A('cube',[s*1.7,-.2,1.2],[2.2,.12,1.8],C,qYaw(-s*.35));A('cube',[s*.05,.95,1.9],[.1,1.2,1],C,qRoll(s*.4));A('tube',[s*.5,0,2.55],[.6,.6,.6],dk,qPitch(R));A('ball2',[s*.5,0,2.9],[.45,.45,.25],[1,.7,.35],1);}
  A('tube',[0,0,2.55],[.7,.6,.7],dk,qPitch(R));A('ball2',[0,0,2.95],[.55,.55,.3],[1,.75,.4],1);f={body:bake(b)};rideFigs.set(key,f);return f;}
function drawRides(){const T=now();for(const e of G.ents.values()){if(!e.m||dist(e.p,P.head)>Q.far+40)continue;const R=RIDE[e.kind],S=R.s,f=rideFig(e),k=R.k,q=qmul(qmul(qYaw(e.p[3]),qPitch(e.p[4])),qRoll(k===3?0:e.p[5]));
    if(k===3){const o=add(e.p,qrot(q,[0,-1.5,0]));put(f.body,trs(o,q,S),WHITE);if(f.top)put(f.top,trs(add(o,qrot(q,[0,.88*S,0])),qmul(qYaw(turretYaw(e)),qPitch(e.p[4]*.5)),S),WHITE);}
    else if(k===4){const o=add([e.p[0],WATERY+Math.sin(T+e.id)*.05,e.p[2]],qrot(q,[0,0,2*S/2.05]));put(f.body,trs(o,q,S),WHITE);if(f.top)put(f.top,trs(add(o,qrot(q,[0,.85*S,-1.5*S])),qYaw(turretYaw(e)),S),WHITE);}
    else if(k===5){const o=add(e.p,qrot(q,[0,-.95*S,0]));put(f.body,trs(o,q,S),WHITE);if(f.prop)put(f.prop,trs(add(o,qrot(q,[0,.95*S,-1.95*S])),qmul(q,qRoll(Math.abs(e.spd||0)>1||e.seats.length?T*31%6.283:e.id)),S),WHITE);}
    else{put(f.body,trs(e.p,q,S),WHITE);if(e.seats.length&&Math.abs(e.spd||0)+(e.up?9:0)>2)for(let i=0;i<2;i++)G.parts.push({p:add(e.p,qrot(q,[rnd(-.5,.5),rnd(-.5,.5),3.3])),v:add(qrot(q,[0,0,6]),[rnd(-1,1),rnd(-1,1),rnd(-1,1)]),l:.6,z:.25,c:[1,.75,.4],g:1,k:0});}}}
{const base=buildScene;buildScene=function(){base();drawRides();};}
PAGES.Vehicles=({text,btn,g})=>{const n=myNation(),a=n?ageOf(n):1,E=AGES[a].n,mine=[...G.ents.values()].find(e=>e.ride&&e.on===me().name&&e.kind!=='craft');
  text('Vehicles',40,116,32,750);text(n?`${n.name} builds ${E} machines. Move to a new era on the Era page for better ones.`:'Without a nation you get 1930s machines. Found or join one to build better.',40,154,21,500);
  [['tank','Tank',`${RIDE.tank.max[a]} m/s, cannon. Climbs one block, fords shallow rivers.`],['ship','Warship',`${RIDE.ship.max[a]} m/s, guns fore and aft. Needs open water.`],['plane','Plane',`${RIDE.plane.max[a]} m/s, twin guns. Take off from open ground.`]].forEach(([k,l,d],i)=>{const y=190+i*96;btn(`${E} ${l}`,40,y,330,80,()=>ride(k),{bg:'#ffcf6b',z:24});text(d,392,y+40,21,500,'#241a3b',590);});
  text('Your army',40,500,26,700);text(`Walk up to one of your nation's tanks, boats or planes and ${useKey()} to take the controls.`,40,532,21,500);
  if(mine){btn(mine.arm?'Send my vehicle back to the army':'Put my vehicle away',40,566,450,62,()=>send({t:'unride'}),{z:21});text(`${mine.kind[0].toUpperCase()+mine.kind.slice(1)}, ${Math.round(dist(mine.p,P.head))} m away, ${mine.hp} of ${mine.max}.`,510,597,21,500);}
  text('Fire: '+(xr?'trigger':'left click')+'. Leave: '+(xr?'B or Y':'E')+'. Build your own machine from blocks on the next page.',40,668,20,500);};
