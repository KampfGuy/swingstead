'use strict';
// Borders, land, sea and air powers, and the navy.
// Territory: every 8 m square of land belongs to the village that reaches it most cheaply. Walking is cheap, climbing costs more,
// rivers cost a lot to cross and open sea cannot be crossed. So borders follow rivers, ridges and coasts, and a nation's land is one piece.
const TW=N/8;
let TERR={v:null,sig:'',edges:[],seed:-1},TCELL=null;
function landCells(){if(TCELL&&TCELL.seed===seed)return TCELL;const h=new Float32Array(TW*TW),w=new Uint8Array(TW*TW);
  for(let j=0;j<TW;j++)for(let i=0;i<TW;i++){let s=0,wet=0;for(let a=1;a<8;a+=3)for(let b=1;b<8;b+=3){const q=heights[i*8+a+(j*8+b)*N];s+=q;if(q<SEA)wet++;}const k=i+j*TW;h[k]=s/9;w[k]=s/9<SEA-4.5&&wet>=8?2:wet>=5?1:0;}
  // Land masses: squares joined by land or by rivers, not by open sea.
  // Land squares join their neighbours, and across up to two squares of water: rivers and narrow straits, not open sea.
  const id=new Int32Array(TW*TW).fill(-1);let n=0;for(let k=0;k<TW*TW;k++){if(w[k]||id[k]>=0)continue;const q=[k];id[k]=n;for(let i=0;i<q.length;i++){const c=q[i],X=c%TW,Z=(c-X)/TW;for(const [a,b] of DIRS)for(let s=1;s<=3;s++){const A=X+a*s,B=Z+b*s,e=A+B*TW;if(A<0||B<0||A>=TW||B>=TW)break;if(w[e]){if(w[e]===2)break;continue;}if(id[e]<0){id[e]=n;q.push(e);}break;}}n++;}
  for(let k=0;k<TW*TW;k++)if(id[k]<0&&w[k]===1){const X=k%TW,Z=(k-X)/TW;for(const [a,b] of DIRS){const A=X+a,B=Z+b;if(A>=0&&B>=0&&A<TW&&B<TW&&id[A+B*TW]>=0&&!w[A+B*TW]){id[k]=id[A+B*TW];break;}}}
  TCELL={seed,h,w,id};return TCELL;}
const cellOf=(x,z)=>clamp(Math.floor(x/8),0,TW-1)+clamp(Math.floor(z/8),0,TW-1)*TW;
const massOf=(x,z)=>landCells().id[cellOf(x,z)];
function territory(vs){const L=landCells(),own=new Int16Array(TW*TW).fill(-1),best=new Float32Array(TW*TW).fill(1e9),heap=[];
  const push=(d,k,v)=>{const o=[d,k,v];let i=heap.length;heap.push(o);while(i>0){const p=(i-1)>>1;if(heap[p][0]<=d)break;heap[i]=heap[p];i=p;}heap[i]=o;},
    pop=()=>{const t=heap[0],o=heap.pop(),n=heap.length;if(n){let i=0;for(;;){let c=i*2+1;if(c>=n)break;if(c+1<n&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=o[0])break;heap[i]=heap[c];i=c;}heap[i]=o;}return t;};
  const reach=vs.map(v=>v.own?150+(v.ct||0)*30+(v.k?10:0):45+(v.ct||0)*15);
  vs.forEach((v,i)=>{if(v.ruin)return;const k=cellOf(v.x,v.z);if(best[k]>0){best[k]=0;own[k]=i;push(0,k,i);}});
  while(heap.length){const [d,k,v]=pop();if(d>best[k]||own[k]!==v)continue;const X=k%TW,Z=(k-X)/TW;
    for(const [a,b] of DIRS){const A=X+a,B=Z+b;if(A<0||B<0||A>=TW||B>=TW)continue;const e=A+B*TW;if(L.w[e]===2)continue;const c=d+(L.w[e]===1?24:1+Math.abs(L.h[e]-L.h[k])*.35+(L.h[e]>27?1.5:0));if(c>reach[v]||c>=best[e])continue;best[e]=c;own[e]=v;push(c,e,v);}}
  // A divided city: the squares on the far side of its wall belong to the nation holding that half. They are numbered 20000 and up.
  vs.forEach((v,i)=>{const s=v.sp;if(!s||v.ruin)return;const dx=Math.round(Math.cos(s.a)),dz=Math.round(Math.sin(s.a));for(let k=0;k<own.length;k++)if(own[k]===i&&((k%TW)*8+4-v.x)*dx+(Math.floor(k/TW)*8+4-v.z)*dz>0)own[k]=20000+i;});
  return own;}
const tVil=i=>i>=0?G.villages[i%20000]||null:null,tNat=i=>{const v=tVil(i);return v?(i>=20000?v.sp?.n:v.own)||0:0;};
// Which nation, or which free village, a spot belongs to.
function landAt(x,z){const t=TERR.v;if(!t)return {id:0,say:'Open land'};const i=t[cellOf(x,z)],v=tVil(i);if(!v)return {id:0,say:'Open land'};const n=nation(tNat(i));return n?{id:n.id,n,say:'Entering '+n.name+(v.sp?`, in its half of ${v.name}`:'')}:{id:-v.id,say:'Entering the free lands of '+v.name};}
function landNation(x,z){const t=TERR.v,i=t?t[cellOf(x,z)]:-1;return nation(tNat(i))||null;}
// Recompute when villages change hands. Also lists border posts near each border.
function reTerritory(){if(G.hub||!G.villages?.length)return;const sig=seed+'|'+G.villages.map(v=>v.id+':'+(v.own||0)+':'+(v.ct||0)+(v.ruin?'r':'')+(v.sp?'s'+v.sp.n+'/'+v.sp.a:'')).join(',');if(sig===TERR.sig)return;
  const own=territory(G.villages),edges=[],col=i=>{if(i<0)return null;const n=nation(tNat(i));return n?n.c1:'#e9dcc4';},nat=i=>i<0?0:(tNat(i)||-1-(i%20000));
  for(let j=0;j<TW;j++)for(let i=0;i<TW;i++){const k=i+j*TW;for(const [a,b] of [[1,0],[0,1]]){if(i+a>=TW||j+b>=TW)continue;const e=k+a+b*TW;if(nat(own[k])===nat(own[e])||own[k]<0&&own[e]<0)continue;
    const x=(i+a)*8+(a?0:4),z=(j+b)*8+(b?0:4),g=groundY(x,z);if(g<=SEA)continue;edges.push([x,g,z,col(own[k])||col(own[e]),col(own[e])||col(own[k])]);}}
  // Where each nation's flag goes on the map: the middle of its biggest stretch of land.
  const cells=new Map();for(let k=0;k<own.length;k++){const n=nat(own[k]);if(n>0){let a=cells.get(n);if(!a)cells.set(n,a=[]);a.push(k);}}
  const mid=[];for(const [n,ks] of cells){const set=new Set(ks),seen=new Set();let best=[];for(const k0 of ks){if(seen.has(k0))continue;const part=[k0];seen.add(k0);for(let q=0;q<part.length;q++){const k=part[q],i=k%TW;for(const e of [i>0?k-1:-1,i<TW-1?k+1:-1,k-TW,k+TW])if(e>=0&&set.has(e)&&!seen.has(e)){seen.add(e);part.push(e);}}if(part.length>best.length)best=part;}
    let sx=0,sz=0;for(const k of best){sx+=k%TW;sz+=Math.floor(k/TW);}sx/=best.length;sz/=best.length;let c=best[0],cd=1e9;for(const k of best){const d=(k%TW-sx)**2+(Math.floor(k/TW)-sz)**2;if(d<cd){cd=d;c=k;}}mid.push({n,x:(c%TW)*8+4,z:Math.floor(c/TW)*8+4,size:best.length});}
  TERR={v:own,sig,edges,mid};M.mapT=-999;}
{const base=mapMore;mapMore=function(g,X,Z){for(const m of TERR.mid||[]){const n=nation(m.n);if(!n)continue;const w=m.size>160?34:m.size>50?26:20,h=Math.round(w*.66),x=Math.round(X(m.x)-w/2),y=Math.round(Z(m.z)-h/2);g.fillStyle='rgba(22,29,48,.55)';g.fillRect(x-1,y+1,w+3,h+3);flag2D(g,x,y,w,h,n);g.strokeStyle='#161d30';g.lineWidth=1.5;g.strokeRect(x,y,w,h);}base(g,X,Z);};}
// Land, sea or air power: what most of a nation's strength is made of.
function powerOf(n,vs){let l=0,s=0,a=0;for(const v of vs)if(v.own===n.id){l+=(v.s||0)*5+(v.t||0)*25;s+=(v.b||0)*30;a+=(v.p||0)*40;}const t=l+s+a;
  if(t<40)return {k:'',n:'Minor power',l,s,a};if(s>=t*.38)return {k:'s',n:'Sea power',l,s,a};if(a>=t*.32)return {k:'a',n:'Air power',l,s,a};return {k:'l',n:'Land power',l,s,a};}
const DOMAIN={s:'l',r:'l',t:'l',b:'s',p:'a'};

// ---------- the host: navy, blockades, landings and the power bonus ----------
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  // A nation whose strength matches the unit's kind hits 20% harder with it.
  wrap('fire',function(b,u,...a){this.fk=u;try{return b.call(this,u,...a);}finally{this.fk=null;}});
  wrap('harm',function(b,u,d,by){const f=this.fk;if(f&&f.side>0&&typeof d==='number'){const n=this.natId(f.side);if(n){if(n.pk&&n.pk===DOMAIN[f.k])d*=1.2;d*=AGES[n.age||0].dm;}}return b.call(this,u,d,by);});
  W.coast=function(v){if(v.k===1)return true;const W8=N/8;if(!this.wet)return false;const X=Math.floor(v.x/8),Z=Math.floor(v.z/8);for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++){const A=X+a,B=Z+b;if(A>=0&&B>=0&&A<W8&&B<W8&&this.wet[A+B*W8])return true;}return false;};
  W.navy=function(){const t=this.now;
    // blockades: enemy warships near a harbour stop its trade
    for(const v of this.villages){if(v.k!==1)continue;const [x,z]=berth(v,2),f=this.facV(v);let k=0;this.around(x,z,80,u=>{if(u.k==='b'&&!u.tr&&this.hostile(f,this.facU(u)))k++;return k>1;});const b=k>1?1:0;if((v.blk||0)!==b){v.blk=b;this.vd=true;if(b){const n=this.natId(v.own);this.shout(`${v.name} is blockaded`,!n?.mh.length);}}}
    if(t<(this.fleetAt||0))return;this.fleetAt=t+rnd(28,45);
    for(const n of this.nations){if(!n.war.length)continue;const pw=powerOf(n,this.villages);n.pk=pw.k;if(!n.ai)continue;
      const idle=this.units.filter(u=>u.side===n.id&&u.k==='b'&&!u.mis&&!u.g&&!u.tr);if(!idle.length)continue;
      const foes=this.villages.filter(v=>n.war.includes(v.own)&&this.coast(v));if(!foes.length)continue;const c=idle[0],tg=foes.sort((p,q)=>flat2(p.x,p.z,c.x,c.z)-flat2(q.x,q.z,c.x,c.z))[0];
      const go=idle.slice(0,Math.max(1,Math.ceil(idle.length*.6)));for(const u of go)u.mis={v:tg.id,t:t+260};this.shout(`A fleet of ${n.name} sails for ${tg.name}`,!n.mh.length&&!this.natId(tg.own)?.mh.length);}};
  wrap('second',function(b,ps){b.call(this,ps);if(this.villages&&this.pop&&this.step%3===0)try{this.navy();}catch(e){console.warn('navy',e);}
    if(this.villages&&this.now>(this.powAt||0)){this.powAt=this.now+20;for(const n of this.nations)n.pk=powerOf(n,this.villages).k;}});
  // Blockaded harbours lose their trade at payday.
  wrap('payday',function(b){b.call(this);let d=false;for(const v of this.villages||[])if(v.blk){const n=this.natId(v.own);if(n){n.gold=Math.max(0,n.gold-8);d=true;}}if(d)this.cNations();});
  // Attacks across the sea go by troop ship: soldiers board at a harbour, sail over and land on the far shore.
  wrap('strike',function(b,a,t,size=7){const mine=this.villages.filter(v=>v.own===a.id);if(!mine.length)return;const m=massOf(t.x,t.z);if(mine.some(v=>massOf(v.x,v.z)===m))return b.call(this,a,t,size);
    const port=mine.filter(v=>v.k===1).sort((p,q)=>flat2(p.x,p.z,t.x,t.z)-flat2(q.x,q.z,t.x,t.z))[0];if(!port)return;if(this.units.filter(u=>u.tr&&u.side===a.id).length>=3)return;
    const u=this.add('b',port,a.id);u.tr={n:size,v:t.id,from:port.id};u.mis={v:t.id,t:this.now+420};if(!t.own)this.foes.set('v'+t.id+'n'+a.id,this.now+600);
    for(const x of this.units)if(x.side===a.id&&x.k==='b'&&!x.mis&&!x.g&&!x.tr&&Math.random()<.5)x.mis={v:t.id,t:this.now+300};
    this.shout(`${a.name} sends troop ships from ${port.name} towards ${t.name}`,!a.mh.length&&!this.natId(t.own)?.mh.length);});
  wrap('boat',function(b,u,dt,T,o){if(u.tr){const t=this.vil(u.tr.v);if(!t||this.now>u.mis?.t){u.hp=0;return;}const d=flat2(u.x,u.z,t.x,t.z);
      if(d<95||!u.sea&&d<140&&this.now>(u.tw||0)){let x=u.x,z=u.z;const a=Math.atan2(t.z-u.z,t.x-u.x);for(let i=0;i<40&&heights[clamp(Math.floor(x),0,N-1)+clamp(Math.floor(z),0,N-1)*N]<SEA;i++){x+=Math.cos(a)*2;z+=Math.sin(a)*2;}
        if(heights[clamp(Math.floor(x),0,N-1)+clamp(Math.floor(z),0,N-1)*N]>=SEA){const n=this.natId(u.side);this.party('s',u.side,u.tr.from,x,z,{v:t.id,t:this.now+420},u.tr.n,0);this.shout(`Troops of ${n?.name||'raiders'} land near ${t.name}!`,!n?.mh.length&&!this.natId(t.own)?.mh.length);u.tr=null;u.mis={v:t.id,t:this.now+120,leave:true};return;}u.tw=this.now+4;}
      return b.call(this,u,dt,null,o);}
    return b.call(this,u,dt,T,o);});}

// ---------- every player: borders on the map and in the world ----------
{const sec=stepUnits;let at=0;stepUnits=function(dt){sec(dt);if(now()>at){at=now()+1.5;try{reTerritory();}catch(e){console.warn('territory',e);}}};}
{const base=drawMap;drawMap=function(){base();const t=TERR.v;if(!t||!M.map)return;const g=M.map.getContext('2d'),W=N/4,d=g.getImageData(0,0,W,W),c=d.data,col=new Map(),nat=i=>i<0?0:(tNat(i)||-1-(i%20000));
  const rgb=i=>{if(i<0)return null;let r=col.get(i);if(r!==undefined)return r;const n=nation(tNat(i));r=n?hex(n.c1).map(x=>x*255):[236,226,206];col.set(i,r);return r;};
  for(let q=0;q<W;q++)for(let p=0;p<W;p++){const k=Math.floor(p/2)+Math.floor(q/2)*TW,o=t[k];if(o<0)continue;const r=rgb(o),own=tNat(o),j=(p+q*W)*4,edge=p%2===1&&k%TW<TW-1&&nat(t[k+1])!==nat(o)||q%2===1&&k+TW<TW*TW&&nat(t[k+TW])!==nat(o)||p%2===0&&k%TW>0&&nat(t[k-1])!==nat(o)||q%2===0&&k>=TW&&nat(t[k-TW])!==nat(o),a=edge?.95:own?.55:.22;
    for(let i=0;i<3;i++)c[j+i]=c[j+i]*(1-a)+(edge?r[i]*.55:r[i])*a;}
  g.putImageData(d,0,0);};}
function drawBorders(){const e=TERR.edges;if(!e.length||G.hub||P.head[1]>200)return;const T=worldT();let n=0;for(const b of e){const dx=b[0]-P.head[0],dz=b[2]-P.head[2];if(dx*dx+dz*dz>9000)continue;if(++n>160)break;const p=[b[0],b[1],b[2]];
    put(SHAPE.cube,trs(add(p,[0,.9,0]),Y0,[.16,1.8,.16]),[.92,.88,.8]);put(SHAPE.cube,trs(add(p,[0,1.65,0]),Y0,[.34,.3,.34]),hex(b[3]),.5);if(b[4]!==b[3])put(SHAPE.cube,trs(add(p,[0,1.3,0]),Y0,[.3,.22,.3]),hex(b[4]),.5);}}
{const base=buildScene;buildScene=function(){base();if(!G.hub)drawBorders();};}

// Rebellions are switched off for now: villages never rise up, and nobody can stir them up.
{const W=World.prototype,rule0=W.rule,feel0=W.feel;
  W.rebel=function(){};
  W.rule=function(c,m){if(m?.op==='stir')return this.say(c,'Rebellions are turned off for now.');return rule0.call(this,c,m);};
  W.feel=function(v){if(v.reb){v.reb=0;v.rebOf=0;this.vd=true;}return feel0.call(this,v);};}