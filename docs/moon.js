'use strict';
// The Moon's surface: craters with raised rims, rolling hills and dark plains, solid to walk on in low gravity.
// Nations of the 2040s found colonies on it: domes, habitats, solar fields and a landing pad that pay every payday.
const CRAT=(()=>{let s=20461;const r=()=>(s=(s*16807)%2147483647)/2147483647,o=[];
  for(let i=0;i<150;i++){let d;if(i<120){const a=r()*6.283,y=.55+r()*.45,q=Math.sqrt(1-y*y);d=[Math.cos(a)*q,y,Math.sin(a)*q];}else d=norm([r()*2-1,r()*2-1,r()*2-1]);
    const rr=i<4?24+r()*16:3+24*Math.pow(r(),2.6);o.push({d,r:rr/MR,dp:rr*.2});}return o;})();
const COLC={found:400,grow:300};
function moonDisp(d){let h=(fbm(d[0]*5+11,d[2]*5+d[1]*4,31)-.5)*5+(fbm(d[0]*19+3,d[2]*19+d[1]*13,8)-.5)*.9;
  for(const c of CRAT){const a=d[0]-c.d[0],b=d[1]-c.d[1],e=d[2]-c.d[2],q=a*a+b*b+e*e,R=c.r*1.8;if(q>R*R)continue;const t=Math.sqrt(q)/c.r;
    h+=t<1?.3*c.dp-c.dp*(1-t*t):.3*c.dp*Math.pow(1-(t-1)/.8,2);}return h;}
// The part you can walk on: 256 by 256 blocks around the top of the Moon.
const MW=128,onMoon=(x,z)=>Math.abs(x-MOON[0])<=MW&&Math.abs(z-MOON[2])<=MW;
// Height of the surface over a point, on the side of the Moon that faces up. Null off its edge.
function moonH(x,z){const dx=x-MOON[0],dz=z-MOON[2],r=Math.hypot(dx,dz);if(r>MR*.97)return null;let R=MR,d;
  for(let i=0;i<3;i++){const k=Math.min(.999,r/R),y=Math.sqrt(1-k*k);d=[dx/R,y,dz/R];R=MR+moonDisp(d);}return MOON[1]+d[1]*R;}

// ---------- the host ----------
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.cols=function(){const s=this.skyOf();return s.col||(s.col=[]);};
  W.colSite=function(){const l=this.cols();for(let i=0;i<60;i++){const a=Math.random()*6.283,r=rnd(12,105),x=MOON[0]+Math.cos(a)*r,z=MOON[2]+Math.sin(a)*r;if(!onMoon(x+30*Math.sign(x-MOON[0]),z+30*Math.sign(z-MOON[2])))continue;if(l.some(c=>flat2(c.p[0],c.p[2],x,z)<48))continue;return [+x.toFixed(1),+moonH(x,z).toFixed(2),+z.toFixed(1)];}return null;};
  W.colFound=function(n){const p=this.colSite();if(!p)return null;const c={id:this.nextId++,n:n.id,p,lv:1,hp:400,max:400,a:+(Math.random()*6.283).toFixed(2)};this.cols().push(c);this.shout(`${n.name} founded a colony on the Moon`);this.cOrbit();return c;};
  W.colBoom=function(c,by){const s=this.skyOf();s.col=this.cols().filter(x=>x!==c);const n=this.natId(c.n);this.cast({t:'skyboom',id:c.id,p:c.p});this.shout(`${by?by+' destroyed':'Lost:'} the Moon colony of ${n?.name||'a fallen nation'}`);this.cOrbit();};
  wrap('payday',function(b){b.call(this);const l=this.sky?.col;if(l)for(const c of l){const n=this.natId(c.n);if(n){n.gold+=20+15*c.lv;if(c.hp<c.max)c.hp=Math.min(c.max,c.hp+25);}}
    for(const n of this.nations){if(!n.ai||ageOf(n)<7)continue;const c=this.cols().find(c=>c.n===n.id);if(!c&&n.gold>COLC.found+60&&Math.random()<.3){n.gold-=COLC.found;this.colFound(n);}
      else if(c&&c.lv<3&&n.gold>COLC.grow+80&&Math.random()<.15){n.gold-=COLC.grow;c.lv++;c.max+=200;c.hp+=200;this.shout(`${n.name} expanded its Moon colony`,true);this.cOrbit();}}});
  wrap('fall',function(b,n){b.call(this,n);const s=this.sky;if(s?.col){const k=s.col.length;s.col=s.col.filter(c=>c.n!==n.id);if(k!==s.col.length)this.cOrbit();}});
  // Space fighters at war fly over to enemy colonies and fire on them.
  wrap('orbit',function(b,dt){b.call(this,dt);const s=this.sky,l=s?.col;if(!l?.length)return;const ps=this.c.filter(c=>c.pos&&c.pos[1]>ORB-400);
    for(const o of s.o){if(o.k!=='ftr'||o.tg)continue;const n=this.natId(o.n);if(!n?.war?.length)continue;const c=l.filter(c=>n.war.includes(c.n)).sort((p,q)=>dist(p.p,o.p)-dist(q.p,o.p))[0];if(!c)continue;
      const g=add(c.p,[Math.cos(this.now*.3+o.id)*60,45,Math.sin(this.now*.3+o.id)*60]),d=sub(g,o.p),L=len(d);if(L>1){o.p=add(o.p,mul(d,Math.min(L,60*dt)/L));o.yaw=Math.atan2(-d[0],-d[2]);}
      o.cc=(o.cc||0)-dt;if(dist(o.p,c.p)<220&&o.cc<=0){o.cc=rnd(1.2,2);const v=mul(norm(sub(c.p,o.p)),160),m=JSON.stringify({t:'us',p:o.p.map(x=>+x.toFixed(2)),v:v.map(x=>+x.toFixed(2)),g:0,r:0,d:12,to:0,by:n.name+' in space',c:n.c1});for(const q of ps)if(dist(q.pos,o.p)<700)q.send(m);
        c.hp-=Math.round(rnd(6,10)*AGES[ageOf(n)].dm);if(c.hp<=0){this.colBoom(c,n.name);return;}}}});
  wrap('msg',function(b,c,m){if(m.t!=='col'&&m.t!=='colhit'||!this.villages)return b.call(this,c,m);const n=this.nat(c.u),l=this.cols();
    if(m.t==='colhit'){const x=l.find(x=>x.id===m.id);if(!x||!c.pos||dist(x.p,c.pos)>400)return;if(!this.hostile(this.facP(c),'n'+x.n)){if(this.now-(c.told||-9)>3){c.told=this.now;this.say(c,`You are at peace with ${this.natId(x.n)?.name||'them'}.`);}return;}
      x.hp-=this.dmg(int(m.d));if(x.hp<=0){if(n){n.gold+=120;this.cNations();}this.colBoom(x,c.name);}else if(x.hp%5===0)this.cOrbit();return;}
    if(!n)return this.say(c,'Found or join a nation first.');if(n.mh[0]!==c.u)return this.say(c,'Only your leader can do that.');if(ageOf(n)<7)return this.say(c,'Moon colonies come in the 2040s. Move your nation forward on the Era page.');
    const mine=l.find(x=>x.n===n.id);
    if(m.op==='found'){if(mine)return this.say(c,`${n.name} already has a colony on the Moon. Expand it instead.`);if(n.gold<COLC.found)return this.say(c,`A colony costs ${COLC.found} glint. ${n.name} has ${n.gold}.`);n.gold-=COLC.found;if(!this.colFound(n)){n.gold+=COLC.found;return this.say(c,'There is no room left on the Moon.');}this.cNations();return;}
    if(m.op==='grow'){if(!mine)return;if(mine.lv>=3)return this.say(c,'Your colony is as big as it gets.');if(n.gold<COLC.grow)return this.say(c,`That costs ${COLC.grow} glint. ${n.name} has ${n.gold}.`);n.gold-=COLC.grow;mine.lv++;mine.max+=200;mine.hp+=200;this.shout(`${n.name} expanded its Moon colony`,true);this.cNations();this.cOrbit();}});}

// ---------- every player ----------
// The Moon mesh: a cube puffed into a ball, every point pushed in or out by the craters and hills.
function moonMesh(){const B=new Builder(),faces=[[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,1]],[[1,0,0],[0,0,1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[1,0,0],[0,1,0]]];
  for(const [n,u,v] of faces){const G=n[1]>0?170:n[1]<0?14:100,o=B.n,pos=[],ds=[],hs=[];
    for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const d=norm(add(n,add(mul(u,-1+2*i/G),mul(v,-1+2*j/G)))),h=moonDisp(d);ds.push(d);hs.push(h);pos.push(mul(d,MR+h));}
    const at=(i,j)=>pos[clamp(j,0,G)*(G+1)+clamp(i,0,G)];
    for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const k=j*(G+1)+i,d=ds[k],h=hs[k];let nm=norm(cross(sub(at(i+1,j),at(i-1,j)),sub(at(i,j+1),at(i,j-1))));if(dot(nm,d)<0)nm=mul(nm,-1);
      const mare=fbm(d[0]*2.2+5,d[2]*2.2+d[1]*1.7,13),sp=fbm(d[0]*40,d[2]*40+d[1]*30,3),base=mare>.58?.55:mare>.54?.63:.76,l=clamp(base+h*.01+(sp-.5)*.1,.35,.92);B.vert(pos[k],nm,[l,l*.99,l*1.03],0);}
    const P0=pos[0],P1=pos[1],P2=pos[G+1],flip=dot(cross(sub(P1,P0),sub(P2,P0)),P0)<0;
    for(let j=0;j<G;j++)for(let i=0;i<G;i++){const a=o+j*(G+1)+i,b=a+1,c=a+G+2,d=a+G+1;if(flip)B.i.push(a,c,b,a,d,c);else B.i.push(a,b,c,a,c,d);}}
  const m=B.done();m.box=null;m.moon=1;return m;}
// The ground of the Moon is solid to the body and the hands, like blocks are.
{const base=boxSolid;boxSolid=function(x0,y0,z0,x1,y1,z1){if(y1>ORB+150){const h=moonH((x0+x1)/2,(z0+z1)/2);if(h!==null&&y0<h)return true;}return base(x0,y0,z0,x1,y1,z1);};}
// Walk off the edge of the near side and you are set back on it.
{const base=stepUnits;stepUnits=function(dt){base(dt);if(G.hub||P.ent||P.tele||P.head[1]<ORB-500)return;const dx=P.head[0]-MOON[0],dz=P.head[2]-MOON[2],r=Math.hypot(dx,dz),h=moonH(P.head[0],P.head[2]);
  const off=!onMoon(P.head[0],P.head[2]);if(off||h===null||P.head[1]<h-1.2){const x=MOON[0]+clamp(dx,-MW+3,MW-3),z=MOON[2]+clamp(dz,-MW+3,MW-3);teleport([x,moonH(x,z)+2.2,z]);if(off&&now()-(G.edgeT||-9)>4){G.edgeT=now();toast('That is the edge of the Moon. Beyond it there is only a long fall.');}}
  // Shots at colonies.
  const l=G.orbit.col;if(l?.length)for(const s of G.shots){if(!s.mine||s.life<=0)continue;for(const c of l)if(dist(c.p,s.p)<9+c.lv*3&&s.p[1]<c.p[1]+10){send({t:'colhit',id:c.id,d:s.d});s.life=0;G.hitT=now();snd(900,1300,.07,.1);break;}}};}
function drawColony(c,T){const n=nation(c.n);if(!n)return;const C=hex(n.c1),C2=hex(n.c2),wh=[.9,.91,.93],dk=[.25,.26,.3],gl=[.6,.85,1],ca=Math.cos(c.a),sa=Math.sin(c.a),
    at=(u,w,y=0)=>{const x=c.p[0]+u*ca-w*sa,z=c.p[2]+u*sa+w*ca;return [x,(moonH(x,z)??c.p[1])+y,z];};
  const dome=(u,w,r)=>{const p=at(u,w);put(SHAPE.tube,trs(add(p,[0,.6,0]),Y0,[r*2,1.2,r*2]),C);put(SHAPE.ball,trs(add(p,[0,1,0]),Y0,[r*2,r*1.6,r*2]),gl,.25,0,.5);put(SHAPE.cube,trs(add(p,[0,1.6,0]),Y0,[r*.9,1.2,r*.9]),wh);for(let i=0;i<4;i++)put(SHAPE.cube,trs(add(p,[Math.cos(i*1.57)*r*.45,1.9,Math.sin(i*1.57)*r*.45]),Y0,[.5,.4,.5]),[1,.85,.5],1);};
  const hab=(u,w)=>{const p=at(u,w,1.3);put(SHAPE.tube,trs(p,qmul(qYaw(c.a),qRoll(Math.PI/2)),[2.4,6,2.4]),wh);put(SHAPE.tube,trs(p,qmul(qYaw(c.a),qRoll(Math.PI/2)),[2.5,.6,2.5]),C);for(const s of [-2,0,2])put(SHAPE.cube,trs(add(at(u+s,w,1.5),[0,0,0]),qYaw(c.a),[.5,.4,2.5]),[1,.85,.5],1);};
  const link=(a,b)=>put(SHAPE.tube,beam(at(...a,1),at(...b,1),.7),[.75,.76,.8]);
  dome(0,0,7);hab(0,10);link([0,6],[0,8]);
  if(c.lv>=2){dome(-11,-4,4.5);dome(11,-4,4.5);link([-7,-2],[-5,-3]);link([7,-2],[5,-3]);}
  if(c.lv>=3){dome(-9,9,4);dome(9,9,4);hab(-18,3);link([-4,10],[-6,9]);link([4,10],[6,9]);const p=at(0,-12);put(SHAPE.tube,trs(add(p,[0,6,0]),Y0,[2.2,12,2.2]),wh);put(SHAPE.ball,trs(add(p,[0,12.5,0]),Y0,2.4),gl,.5,0,.6);}
  // landing pad and solar fields
  const pad=at(22,0);put(SHAPE.cube,trs(add(pad,[0,.1,0]),qYaw(c.a),[13,.3,13]),[.45,.46,.5]);put(SHAPE.cube,trs(add(pad,[0,.3,0]),qYaw(c.a),[8,.05,1]),[1,.85,.3]);put(SHAPE.cube,trs(add(pad,[0,.3,0]),qYaw(c.a),[1,.05,8]),[1,.85,.3]);
  for(let i=0;i<4;i++)put(SHAPE.ball,trs(at(22+(i%2?6:-6),i<2?6:-6,.5),Y0,.4),Math.sin(T*3+i)>0?[1,.3,.2]:[.3,.1,.1],1);
  for(let r=0;r<2+c.lv;r++)for(let k=0;k<3;k++){const p=at(-16-k*5,-14+r*5,1.3);put(SHAPE.tube,trs(add(p,[0,-.65,0]),Y0,[.15,1.3,.15]),dk);put(SHAPE.cube,trs(p,qmul(qYaw(c.a),qPitch(.5)),[4,.1,2.6]),[.18,.24,.55],.2);}
  // mast with the flag and a blinking light
  const f=at(4,-8);put(SHAPE.tube,trs(add(f,[0,4,0]),Y0,[.18,8,.18]),wh);putTex(flagTex(n),trs(add(f,[1.3,7,0]),qYaw(Math.sin(T)*.1),[2.4,1.6,1]));put(SHAPE.ball,trs(add(f,[0,8.2,0]),Y0,.3),T%1.4<.5?C2:dk,1);
  const d=dist(c.p,P.head);if(d<140)putTex(label(`${n.name} Moon colony ${Math.round(c.hp/c.max*100)}%`),trs(at(0,0,14),P.headQ,[4.4,.82,1]));}
{const base=drawSpace;drawSpace=function(){if(!moonM||!moonM.moon){if(moonM)freeMesh(moonM);moonM=moonMesh();}base();if(P.head[1]<500)return;const T=worldT();for(const c of G.orbit.col||[])if(dist(c.p,P.head)<2500)drawColony(c,T);};}
TABS.Map.push('Moon');
PAGES.Moon=({text,btn,g})=>{const n=myNation(),a=n?ageOf(n):0,lead=me().lead,l=G.orbit.col||[],mine=n&&l.find(c=>c.n===n.id);text('The Moon',40,116,32,750);
  text('Land a capsule on the Moon (Map, Space) and step out to walk its craters. Gravity there is a sixth of the world\'s.',40,154,20,500,'#241a3b',940);
  if(!n||a<7)text(n?`Moon colonies come in the 2040s. ${n.name} is in the ${AGES[a].n}.`:'Found or join a nation. Nations of the 2040s found colonies on the Moon.',40,196,22,600,'#241a3b',940);
  else if(!mine){btn(lead?`Found a Moon colony (${COLC.found} glint)`:'Only your leader can found a colony',40,186,520,70,()=>{if(lead)send({t:'col',op:'found'});},{bg:lead?'#ffcf6b':undefined,z:22});text(`It pays ${35} glint every payday, more as it grows.`,580,226,19,500,'#241a3b',400);}
  else{text(`${n.name}'s colony: ${['','an outpost','a settlement','a city of domes'][mine.lv]}, ${Math.round(mine.hp/mine.max*100)}% sound. It pays ${20+15*mine.lv} glint every payday.`,40,196,21,600,'#241a3b',940);
    btn('Go to the colony',40,216,250,62,()=>{if(P.ent)return toast('Leave your vehicle first.');menu(false);teleport(add(mine.p,[0,3,13]));toast('You are on the Moon. To go home, use Return to the ground on the Space page.');},{bg:'#ffcf6b',z:21});
    if(mine.lv<3)btn(lead?`Expand it (${COLC.grow} glint)`:'Only your leader can expand it',306,216,270,62,()=>{if(lead)send({t:'col',op:'grow'});},{z:20});}
  text('Colonies on the Moon',40,330,26,700);if(!l.length)text('None yet.',40,364,20,500);l.slice(0,9).forEach((c,i)=>{const o=nation(c.n);text(`${o?.name||'?'}: ${['','outpost','settlement','city of domes'][c.lv]}, ${Math.round(c.hp/c.max*100)}%`,40,364+i*28,19,600,o?.id===n?.id?'#ffcf6b':'#c7d2e8',520);});
  ['Space fighters of nations at war fly','to enemy colonies and fire on them.','You can shoot them too. A colony you','destroy pays your nation 120 glint.'].forEach((s,i)=>text(s,40,598+i*26,19,500,'#241a3b',540));moonMap(g,600,300,384);};
// The map of the Moon's near side, 256 by 256 blocks: shaded craters, colonies, flags and you.
let moonImg=null;function moonMap(g,X,Y,S){if(!moonImg){const c=document.createElement('canvas'),R=128;c.width=c.height=R;const x=c.getContext('2d'),im=x.createImageData(R,R);
    for(let j=0;j<R;j++)for(let i=0;i<R;i++){const wx=MOON[0]-MW+(i+.5)*2,wz=MOON[2]-MW+(j+.5)*2,h=moonH(wx,wz)??MOON[1],e=moonH(wx+2,wz-2)??h,l=clamp(160+(h-MOON[1]-MR*.85)*1.2+(h-e)*45,40,235),k=(i+j*R)*4;im.data[k]=l;im.data[k+1]=l;im.data[k+2]=l+6;im.data[k+3]=255;}
    x.putImageData(im,0,0);moonImg=c;}
  g.fillStyle='#161d30';g.fillRect(X-4,Y-4,S+8,S+8);g.imageSmoothingEnabled=true;g.drawImage(moonImg,X,Y,S,S);const px=x=>X+(x-MOON[0]+MW)/(2*MW)*S,pz=z=>Y+(z-MOON[2]+MW)/(2*MW)*S;
  for(const f of G.orbit.fl||[]){const n=nation(f[0]);if(!n||!onMoon(f[1],f[3]))continue;g.fillStyle=n.c1;g.fillRect(px(f[1])-1,pz(f[3])-9,2,9);g.fillRect(px(f[1]),pz(f[3])-9,7,5);}
  for(const c of G.orbit.col||[]){const n=nation(c.n);if(!n)continue;g.fillStyle=n.c1;g.strokeStyle='#161d30';g.lineWidth=2;g.beginPath();g.arc(px(c.p[0]),pz(c.p[2]),5+c.lv*2,0,7);g.fill();g.stroke();}
  if(onMoon(P.head[0],P.head[2])&&P.head[1]>ORB){g.fillStyle='#fff';g.beginPath();g.arc(px(P.head[0]),pz(P.head[2]),5,0,7);g.fill();}
  g.fillStyle='#c7d2e8';g.font='600 15px system-ui,sans-serif';g.textAlign='left';g.fillText('The near side, 256 by 256 blocks',X,Y-10);}
