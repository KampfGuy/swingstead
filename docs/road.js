'use strict';
// Roads between villages, and cars that carry people from place to place. Towns and cities draw people in.
// Roads are worked out from the land and the villages, the same way in every browser, so they cost nothing to save.
// A road r: a and b the two villages it joins (x,z), p its middle line, one point a metre: [x, height to drive at, z].
UK.c={hp:120,sp:11,r:1,h:1.6};
UY[7]=.8;UR[7]=1.9;
const CARMAX=48,ROADR=380;
let ROADS=[];

function roadPlan(vs){const ht=(x,z)=>heights[clamp(Math.round(x),0,N-1)+clamp(Math.round(z),0,N-1)*N];
  const segD=(px,pz,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz||1,t=clamp(((px-a[0])*dx+(pz-a[1])*dz)/L,0,1);return Math.hypot(a[0]+dx*t-px,a[1]+dz*t-pz);};
  const inStrip=(x,z,v)=>{const [a,b]=DIRS[v.d||0],p=x-v.x,q=z-v.z,i=p*a+q*b,w=-p*b+q*a;return i>18&&i<104&&Math.abs(w)<31;};
  // Leave by the gate that faces the other place. Harbours and airfields keep their own side.
  const gateOf=(v,tx,tz)=>{let best=0,bd=-9;const dx=tx-v.x,dz=tz-v.z,L=Math.hypot(dx,dz)||1;for(let k=0;k<4;k++){if(v.k&&k===(v.d||0))continue;const d=(DIRS[k][0]*dx+DIRS[k][1]*dz)/L;if(d>bd){bd=d;best=k;}}return [v.x+DIRS[best][0]*24,v.z+DIRS[best][1]*24,best];};
  const ed=[];
  for(let i=0;i<vs.length;i++)for(let j=i+1;j<vs.length;j++){const A=vs[i],B=vs[j];if(Math.hypot(A.x-B.x,A.z-B.z)>ROADR)continue;const ga=gateOf(A,B.x,B.z),gb=gateOf(B,A.x,A.z),dx=gb[0]-ga[0],dz=gb[1]-ga[1],L=Math.hypot(dx,dz);if(L<10)continue;
    if(DIRS[ga[2]][0]*dx+DIRS[ga[2]][1]*dz<L*.2||-(DIRS[gb[2]][0]*dx+DIRS[gb[2]][1]*dz)<L*.2)continue;
    let bad=false;for(const v of vs)if(v!==A&&v!==B&&segD(v.x,v.z,ga,gb)<34){bad=true;break;}if(bad)continue;
    const sv=vs.filter(v=>v.k&&segD(v.x,v.z,ga,gb)<112);let wet=0,run=0;
    for(let t=0;t<=L&&!bad;t+=2){const x=ga[0]+dx*t/L,z=ga[1]+dz*t/L;if(ht(x,z)<=SEA){wet+=2;run+=2;if(run>26)bad=true;}else run=0;if(sv.some(v=>inStrip(x,z,v)))bad=true;}
    if(!bad)ed.push({i,j,ga,gb,L,c:L*(1+wet/40)});}
  ed.sort((p,q)=>p.c-q.c);
  // A tree of roads that joins every place it can, then a few more so that it is not all one long way round.
  const up=vs.map((_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},use=[],adj=vs.map(()=>[]);
  for(const e of ed){const a=root(e.i),b=root(e.j);if(a===b)continue;up[a]=b;use.push(e);adj[e.i].push([e.j,e.c]);adj[e.j].push([e.i,e.c]);}
  const way=(s,g)=>{const d=new Float64Array(vs.length).fill(1e9),done=new Uint8Array(vs.length);d[s]=0;for(;;){let u=-1,b=1e9;for(let i=0;i<vs.length;i++)if(!done[i]&&d[i]<b){b=d[i];u=i;}if(u<0||u===g)return d[g];done[u]=1;for(const [w,c] of adj[u])if(d[u]+c<d[w])d[w]=d[u]+c;}};
  let more=0;for(const e of ed){if(more>=28||e.c>260)break;if(use.includes(e))continue;if(way(e.i,e.j)>e.c*1.9){use.push(e);adj[e.i].push([e.j,e.c]);adj[e.j].push([e.i,e.c]);more++;}}
  return use.map(e=>({A:vs[e.i],B:vs[e.j],ga:e.ga,gb:e.gb,L:e.L,sv:vs.filter(v=>v.k&&segD(v.x,v.z,e.ga,e.gb)<112),inStrip}));}

// Lay a road on the land: banks and cuttings keep it gentle, bridges carry it over rivers, lamps light it.
function layRoad(e,set){const {A,B,ga,gb,L}=e,n=Math.ceil(L),dx=(gb[0]-ga[0])/n,dz=(gb[1]-ga[1])/n,X=[],Z=[],T=[],W=[];
  for(let i=0;i<=n;i++){const x=ga[0]+dx*i,z=ga[1]+dz*i,h=heights[clamp(Math.round(x),0,N-1)+clamp(Math.round(z),0,N-1)*N];X.push(x);Z.push(z);W.push(h<=SEA);T.push(h<=SEA?SEA+1:h);}
  T[0]=A.y-1;T[n]=B.y-1;let p=T.map((_,i)=>{let s=0,k=0;for(let j=Math.max(0,i-5);j<=Math.min(n,i+5);j++){s+=T[j];k++;}return s/k;});p[0]=A.y-1;p[n]=B.y-1;
  for(let i=1;i<=n;i++)p[i]=Math.min(p[i],p[i-1]+1);for(let i=n-1;i>=0;i--)p[i]=Math.min(p[i],p[i+1]+1);
  for(let i=0;i<=n;i++)if(W[i])p[i]=Math.max(p[i],15);for(let i=1;i<=n;i++)p[i]=Math.max(p[i],p[i-1]-1);for(let i=n-1;i>=0;i--)p[i]=Math.max(p[i],p[i+1]-1);
  p=p.map(Math.round);const nx=-dz/Math.hypot(dx,dz),nz=dx/Math.hypot(dx,dz),skip=(x,z)=>Math.hypot(x-A.x,z-A.z)<22.5||Math.hypot(x-B.x,z-B.z)<22.5||e.sv.some(v=>e.inStrip(x,z,v)),clear=(x,y,z)=>{for(let k=y+1;k<Math.min(H,y+13);k++){const q=getB(x,k,z);if(q&&(NATURAL.has(q)||q===12)){if(q===12)lamps.delete(key(x,k,z));set(x,k,z,0);}}};
  for(let i=0;i<=n;i++){const x0=Math.round(X[i]),z0=Math.round(Z[i]),y=p[i];
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const x=x0+a,z=z0+b;if(x<4||z<4||x>N-5||z>N-5||skip(x,z))continue;const j=x+z*N,g=heights[j];
      if(g<=SEA&&y>g+1){set(x,y,z,7);clear(x,y,z);continue;}
      for(let k=g+1;k<y;k++)set(x,k,z,2);for(let k=y+1;k<=g;k++)set(x,k,z,0);set(x,y,z,!a&&!b&&i%8<4&&!W[i]?11:3);clear(x,y,z);heights[j]=y;}
    // a lamp post every so often, off to one side
    if(i%30===15&&!W[i]){const x=Math.round(X[i]+nx*3),z=Math.round(Z[i]+nz*3);if(!skip(x,z)&&x>4&&z>4&&x<N-5&&z<N-5){const g=heights[x+z*N];if(g>SEA){clear(x,g,z);for(let k=1;k<4;k++)set(x,g+k,z,5);set(x,g+4,z,12);lamps.add(key(x,g+4,z));}}}}
  const pts=[];for(let i=0;i<=n;i++)pts.push([X[i]+.5,p[i]+1,Z[i]+.5]);return {a:[A.x,A.z],b:[B.x,B.z],p:pts};}

{const base=generate;generate=function(s){const vs=base(s);ROADS=[];try{const set=(x,y,z,b)=>{if(inW(x,y,z)&&y>0)vox[key(x,y,z)]=b;};ROADS=roadPlan(vs).map(e=>layRoad(e,set));}catch(e){console.warn('roads',e);}return vs;};}

// =============== host: traffic ===============
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.roadEnds=function(i){this.re=this.re||new Map();let e=this.re.get(i);if(!e||this.now>e.t){const r=ROADS[i],f=q=>this.villages.find(v=>v.x===q[0]&&v.z===q[1]&&!v.ruin)||null;e={t:this.now+20,A:f(r.a),B:f(r.b)};this.re.set(i,e);}return [e.A,e.B];};
  // People leave for the busier, roomier place: towns and cities pull hardest.
  W.traffic=function(ps){if(!ROADS.length||G.hub)return;let cars=0;for(const u of this.units)if(u.k==='c')cars++;
    const close=r=>ps.some(c=>flat2(c.pos[0],c.pos[2],r.a[0],r.a[1])<360||flat2(c.pos[0],c.pos[2],r.b[0],r.b[1])<360);if(this.now>(this.rnT||0)){this.rnT=this.now+5;this.rn=ROADS.map((r,i)=>close(r)?i:-1).filter(i=>i>=0);}
    for(let t=0;t<3&&cars<CARMAX;t++){const ri=this.rn.length&&Math.random()<.6?pick(this.rn):Math.floor(Math.random()*ROADS.length),r=ROADS[ri],[A,B]=this.roadEnds(ri);if(!A||!B)continue;
      if(Math.random()>(close(r)?.5:.3))continue;
      const pull=v=>popCap(v)-(v.n||0)+8*(v.ct||0)+rnd(-4,4),ab=pull(B)>pull(A)?Math.random()<.72:Math.random()<.28,src=ab?A:B,dst=ab?B:A;
      if((src.n||0)<5||src.raid===1||dst.raid===1||(dst.n||0)>=popCap(dst)+4)continue;const o=this.natId(src.own);if(o&&dst.own&&o.war.includes(dst.own))continue;
      const folk=this.units.filter(u=>u.k==='v'&&u.vil===src.id&&u.hp>0&&!u.king&&!u.late&&!u.hit&&!u.col&&!u.sh&&!u.gang&&!u.mis&&!this.seen(u,25));if(!folk.length)continue;
      const pax=Math.min(folk.length,1+Math.floor(Math.random()*Math.min(3,(src.n||0)-4)));for(let k=0;k<pax;k++)folk[k].hp=0;
      const dir=ab?1:-1,i=ab?0:r.p.length-1,q=r.p[i],c=this.mk('c',src.own,src.id,q[0],q[2],q[1]);Object.assign(c,{rd:ri,dir,ri:i,pax,to:dst.id,v:0});const nq=r.p[clamp(i+dir*3,0,r.p.length-1)];c.yaw=c.ty=Math.atan2(-(nq[0]-q[0]),-(nq[2]-q[2]));cars++;}};
  W.drive=function(u,dt,ps){const r=ROADS[u.rd];if(!r){u.hp=0;return;}const P=r.p,last=P.length-1,age=typeof ageOf==='function'?ageOf(this.natId(u.side)):0,top=UK.c.sp*(1+.07*age);
    const at=j=>P[clamp(Math.round(j),0,last)],ah=at(u.ri+u.dir*5),stop=ps.some(c=>flat2(c.pos[0],c.pos[2],ah[0],ah[2])<3.2&&Math.abs(c.pos[1]-ah[1])<4)||this.around(ah[0],ah[2],2.4,o=>o!==u&&o.k==='c'&&o.rd===u.rd&&o.dir===u.dir&&(o.ri-u.ri)*u.dir>0);
    u.v=mix(u.v||0,stop?0:top,Math.min(1,dt*(stop?4:1.2)));u.ri+=u.dir*u.v*dt;u.moved=true;
    if(u.ri<=0||u.ri>=last){const B=this.vil(u.to);if(B&&!B.ruin)for(let k=0;k<u.pax;k++){const s=this.spot('v',u.x,u.z,u.y,0,3)||[u.x,u.z,u.y];this.mk('v',B.own,B.id,...s);}u.hp=0;return;}
    const i0=Math.floor(u.ri),f=u.ri-i0,a=P[i0],b=P[Math.min(last,i0+1)],dx=(b[0]-a[0])*u.dir,dz=(b[2]-a[2])*u.dir,L=Math.hypot(dx,dz)||1;
    u.x=mix(a[0],b[0],f)-dz/L*.85;u.z=mix(a[2],b[2],f)+dx/L*.85;u.y=Math.max(a[1],b[1],P[clamp(i0+u.dir*2,0,last)][1]-.5);u.yaw+=clamp(angDiff(Math.atan2(-dx,-dz),u.yaw),-3*dt,3*dt);u.ty=u.yaw;};
  wrap('unit',function(b,u,dt,ps){if(u.k==='c'){u.cd-=dt;return this.drive(u,dt,ps);}return b.call(this,u,dt,ps);});
  wrap('second',function(b,ps){b.call(this,ps);if(this.pop)this.traffic(ps);});}

// =============== players: cars and roads on the map ===============
const carFigs=new Map();
function carFig(k,id,side){const n=side>0?nation(side)||null:null,a=n?ageOf(n):0,paint=['#c9656b','#4a7be0','#5bb56a','#e2a83a','#2b2838','#f5efe2','#8b62b5'],c1=n?n.c1:paint[id%7],kk=a+'|'+c1+'|'+(n?n.c2:'');let f=carFigs.get(kk);if(f)return f;
  const b=[],A=(s,p,z,c,q,e)=>b.push([s,trs(p,q,z),c,e]),C=hex(c1),ac=n?hex(n.c2):[.9,.88,.82],tyre=[.12,.11,.14],chrome=[.78,.8,.86],glass=[.5,.72,.84],seat=[.36,.24,.2],old=a<2,low=a>=5;
  const wy=old?.42:low?.34:.37,wr=old?.84:low?.66:.72,ww=old?.14:low?.3:.24;
  for(const x of [-.86,.86])for(const z of [-1.2,1.15]){A('tube',[x,wy,z],[wr,ww,wr],tyre,qRoll(Math.PI/2));A('tube',[x*1.01,wy,z],[wr*.5,ww+.02,wr*.5],old?[.55,.4,.28]:chrome,qRoll(Math.PI/2));}
  if(old){A('cube',[0,.62,.1],[1.42,.38,3.3],C);A('cube',[0,.88,-1.05],[1.1,.32,1],mul(C,.85));A('cube',[0,.6,-1.62],[.9,.5,.12],[.3,.3,.32]);
    for(const s of [-1,1]){A('ball2',[s*.86,.66,-1.2],[.32,.2,.5],mul(C,.7));A('ball2',[s*.86,.66,1.15],[.32,.2,.5],mul(C,.7));A('cube',[s*.8,.48,0],[.22,.06,1.6],mul(C,.7));A('ball2',[s*.5,.95,-1.68],[.14,.14,.1],[1,.92,.6],undefined,1);}
    A('cube',[0,.95,.35],[1.3,.16,.7],seat);A('cube',[0,1.25,.72],[1.3,.5,.14],seat);A('cube',[0,1.18,-.45],[1.25,.42,.04],glass);A('tube',[-.32,1.2,-.25],[.36,.05,.36],[.15,.13,.16],qPitch(1.1));
    A('ball',[-.32,1.42,.25],[.38,.36,.36],FURS[id%7]);A('ball2',[-.32,1.55,.26],[.4,.14,.38],ac);}
  else{const H0=low?.5:.6,cab=low?.5:.58;A('cube',[0,H0,0],[1.66,low?.42:.5,3.7],C);A('cube',[0,H0+.04,0],[1.69,.08,3.72],ac);A('cube',[0,H0+.25+cab/2,.25],[1.5,cab,low?1.9:1.7],mul(C,.92));A('cube',[0,H0+.24+cab*.55,.25],[1.54,cab*.55,low?2.0:1.8],glass);
    A('cube',[0,H0+.27+cab,.25],[1.42,.05,low?1.8:1.6],mul(C,.85));A('cube',[0,H0-.1,-1.86],[1.6,.16,.08],chrome);A('cube',[0,H0-.1,1.86],[1.6,.16,.08],chrome);
    for(const s of [-1,1]){if(low){A('cube',[s*.55,H0+.06,-1.86],[.44,.08,.04],[1,.95,.8],undefined,1);A('cube',[s*.55,H0+.06,1.86],[.44,.08,.04],[1,.2,.15],undefined,1);}else{A('ball2',[s*.55,H0+.05,-1.86],[.16,.16,.06],[1,.92,.6],undefined,1);A('ball2',[s*.6,H0+.05,1.86],[.12,.1,.05],[1,.2,.15],undefined,1);}}
    if(a===7)A('cube',[0,.16,0],[1.3,.04,3],[.4,.95,1],undefined,1);}
  f={body:bake(b)};carFigs.set(kk,f);return f;}
{const base=figure;figure=function(k,id,side){return k===7?carFig(k,id,side):base(k,id,side);};}
{const base=mapMore;mapMore=function(g,X,Z){g.strokeStyle='rgba(245,232,200,.8)';g.lineWidth=1.6;g.beginPath();for(const r of ROADS){const p=r.p;g.moveTo(X(p[0][0]),Z(p[0][2]));for(let i=8;i<p.length;i+=8)g.lineTo(X(p[i][0]),Z(p[i][2]));g.lineTo(X(p[p.length-1][0]),Z(p[p.length-1][2]));}g.stroke();base(g,X,Z);};}
// A soft engine note for cars going by.
let carT=0;{const base=stepUnits;stepUnits=function(dt){base(dt);const t=now();if(t<carT)return;carT=t+.9;for(const u of G.units.values())if(u.k===7&&u.w>.2){const d=dist(u.p,P.head);if(d<26){snd(70+u.id%5*6,90+u.id%5*6,.5,clamp(1.4/(4+d),.004,.05),'sawtooth');break;}}};}
