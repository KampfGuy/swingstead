'use strict';
const N=2048,MID=N/2,H=48,SEA=12,WATERY=11.8,CS=16,CLAIM=24;
// id: [name, colour, top colour, glows]
const BLOCK={1:['Duskmoss','#8a5f7d','#3fa796'],2:['Loam','#8a5f7d'],3:['Violet slate','#6b6592'],4:['Peach sand','#f3c9a0'],5:['Lanternwood','#4d3b63'],6:['Coral frond','#ff8f7a'],
  7:['Pale plank','#e0b77d'],8:['Hull plate','#7d93a8'],9:['Skyglass','#a9e8ee'],10:['Rose brick','#c9656b'],11:['White cloth','#f5efe2'],12:['Glowcap','#ffd76a','#ffd76a',1],
  13:['Engine','#3f4a5a','#ff9d3b'],14:['Cannon','#2e3346','#555d7a'],15:['Helm','#b8862f','#ffe9a8'],16:['Glint','#59f0c8','#59f0c8',1],17:['Deeprock','#3a3454'],18:['Frostcap','#6b6592','#e9f2ff'],
  19:['Red cloth','#e2504f'],20:['Blue cloth','#4a7be0'],21:['Gold cloth','#f2b632'],22:['Green cloth','#5bb56a'],23:['Black cloth','#2b2838'],24:['Rose cloth','#e88fc0'],25:['Amber brick','#ffcf4a'],26:['Sandbags','#c9b183'],27:['Duckboard','#8b6a4a']};
const PALETTE=[7,8,9,10,12,3,4,5,6,11,19,20,21,22,23,26,27,13,14,15], NATURAL=new Set([1,2,3,4,5,6,16,17,18]);
// How each block is textured: 1 grass, 2 soil, 3 stone, 4 sand, 5 bark, 6 leaves, 7 planks, 8 metal, 9 brick, 10 cloth, 11 glass, 12 sandbags.
const MAT={1:1,2:2,3:3,4:4,5:5,6:6,7:7,8:8,9:11,10:9,11:10,13:8,14:8,15:7,17:3,18:4,19:10,20:10,21:10,22:10,23:10,24:10,25:9,26:12,27:7};
const blockCol={};for(const k in BLOCK){const b=BLOCK[k],e=b[3]?true:-(MAT[k]||0);blockCol[k]=[[...hex(b[1]),e],[...hex(b[2]||b[1]),e]];}
const colorOf=(id,n)=>blockCol[id][n[1]>0?1:0];

let vox=new Uint8Array(N*N*H),seed=1,heights=new Int16Array(N*N);
const key=(x,y,z)=>x+z*N+y*N*N, inW=(x,y,z)=>x>=0&&z>=0&&y>=0&&x<N&&z<N&&y<H;
const getB=(x,y,z)=>inW(x,y,z)?vox[x+z*N+y*N*N]:(y>=H?0:17);
const getSolid=(x,y,z)=>inW(x,y,z)?vox[x+z*N+y*N*N]:(y<0?17:0);
const rngOf=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const h2=(x,z,s)=>{let h=Math.imul(x,374761393)+Math.imul(z,668265263)+Math.imul(s,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296;};
function vnoise(x,z,s){const i=Math.floor(x),j=Math.floor(z);let f=x-i,g=z-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return mix(mix(h2(i,j,s),h2(i+1,j,s),f),mix(h2(i,j+1,s),h2(i+1,j+1,s),f),g);}
const fbm=(x,z,s)=>vnoise(x,z,s)*.55+vnoise(x*2.1,z*2.1,s+7)*.3+vnoise(x*4.3,z*4.3,s+13)*.15;
const SYL=['vel','mor','tani','osk','lume','bri','kesh','dun','ara','pell','yor','sivi','quil','hesta','nim','orru'],END=['ia','mark','stead','or','ane','holt','reach','ey'];
const inventName=(r=Math.random)=>{const p=a=>a[Math.floor(r()*a.length)],s=p(SYL)+(r()<.4?p(SYL):'')+p(END);return s[0].toUpperCase()+s.slice(1);};

// a village as a list of [x,y,z,block]; y is the floor people stand on
function villageCells(cx,y,cz,r){const o=[],P=(x,yy,z,b)=>{if(inW(x,yy,z)&&yy>0)o.push([x,yy,z,b]);},cloth=[19,20,21,22,6];
  for(let a=-21;a<=21;a++)for(let b=-21;b<=21;b++){const d=Math.hypot(a,b);if(d>21.4)continue;for(let k=-1;k>-15;k--){if(k<-2&&getB(cx+a,y+k,cz+b))break;P(cx+a,y+k,cz+b,k<-1?2:(d<5||Math.abs(a)<2||Math.abs(b)<2||Math.abs(d-9.5)<.8?4:1));}for(let k=0;k<13;k++)P(cx+a,y+k,cz+b,0);
    // fence with four open gates
    if(d>20.2&&Math.abs(a)>2&&Math.abs(b)>2){const post=Math.abs(a)===3||Math.abs(b)===3,T=post?5:3+((a+b)&1);for(let k=0;k<T;k++)P(cx+a,y+k,cz+b,5);if(post)P(cx+a,y+T,cz+b,12);}}
  P(cx,y,cz,10);P(cx,y+1,cz,12);
  for(const [hx0,hz0] of [[13,6],[6,13],[-6,13],[-13,6],[-13,-6],[-6,-13],[6,-13],[13,-6]]){const hx=cx+hx0,hz=cz+hz0,c=cloth[Math.floor(r()*5)],wall=r()<.5?7:r()<.5?10:4,w=r()<.45?3:2,T=r()<.3?5:3,alongX=Math.abs(hx0)>Math.abs(hz0),sx=Math.sign(hx0),sz=Math.sign(hz0);
    for(let a=-w;a<=w;a++)for(let b=-w;b<=w;b++){const ea=Math.abs(a)===w,eb=Math.abs(b)===w;if(!ea&&!eb){if(T>3)P(hx+a,y+3,hz+b,a===0&&b===0?0:7);continue;}const door=alongX?a===-sx*w&&b===0:b===-sz*w&&a===0,win=(a===0||b===0)&&!door;
      for(let k=0;k<T;k++)if(!(door&&k<2))P(hx+a,y+k,hz+b,ea&&eb?5:win&&k%3===1?9:wall);}
    for(let t=0;t<=w;t++)for(let a=-w-1+t;a<=w+1-t;a++)for(let b=-w-1+t;b<=w+1-t;b++)P(hx+a,y+T+t,hz+b,c);P(hx,y+T+w+1,hz,12);}
  // corner watchtowers
  for(const sx of [-1,1])for(const sz of [-1,1]){const tx=cx+sx*14,tz=cz+sz*14;for(const a of [-1,1])for(const b of [-1,1])for(let k=0;k<10;k++)P(tx+a,y+k,tz+b,5);for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){P(tx+a,y+6,tz+b,7);if(Math.abs(a)===2||Math.abs(b)===2)if((a+b)&1)P(tx+a,y+7,tz+b,7);P(tx+a,y+10,tz+b,20);}P(tx,y+11,tz,12);
    // market stall
    const mx=cx+sx*6,mz=cz+sz*6,c=cloth[Math.floor(r()*5)];for(let a=-1;a<=1;a++){P(mx+a,y,mz,7);for(let b=-1;b<=1;b++)P(mx+a,y+3,mz+b,(a&1)?c:11);}for(const a of [-1,1])for(let k=1;k<3;k++)P(mx+a,y+k,mz,5);}
  return o;}

// Extra parts of special villages. k: 0 plain, 1 port, 2 airfield. d: which way its pier or runway points.
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]], along=(v,i,w=0)=>{const [a,b]=DIRS[v.d||0];return [v.x+a*i-b*w,v.z+b*i+a*w];};
function extraCells(v){const o=[],P=(i,w,y,b)=>{const [x,z]=along(v,i,w);if(inW(x,y,z)&&y>0)o.push([x,y,z,b]);};
  if(v.k===1){for(let i=21;i<=48;i++){const L=Math.max(SEA,v.y-1-Math.max(0,i-23)),W=i>45?9:2;for(let w=-W;w<=W;w++){P(i,w,L,7);for(let k=1;k<6;k++)P(i,w,L+k,0);if(i<30)for(let k=1;k<9;k++)P(i,w,L-k,2);else if(Math.abs(w)===W&&i%4===0||i===46&&w%6===0)for(let k=1;k<10;k++)P(i,w,L-k,5);}
      if(i%8===0&&i>24){for(const w of [-2,2]){P(i,w,L+1,5);P(i,w,L+2,12);}}}
    for(const w of [-9,9]){P(48,w,SEA+1,5);P(48,w,SEA+2,5);P(48,w,SEA+3,12);}for(let k=1;k<8;k++)P(46,-7,SEA+k,5);for(let a=0;a<5;a++)P(46+a,-7,SEA+8,5);P(50,-7,SEA+7,5);P(50,-7,SEA+6,10);for(const [i,w] of [[46,4],[46,5],[47,5],[46,-4]])P(i,w,SEA+1,7);P(46,5,SEA+2,7);}
  if(v.k===2){const y=v.y-1;for(let i=22;i<=88;i++)for(let w=-8;w<=8;w++){for(let k=1;k<11;k++)P(i,w,y+k,0);if(i>23&&Math.abs(w)<7)P(i,w,y,Math.abs(w)===6||w===0&&i%6<3||i>84&&w%2===0?11:3);if(Math.abs(w)===7&&i%8===0&&i>23)P(i,w,y+1,12);}
    for(const c of [40,54]){for(let a=-5;a<=5;a++)for(let w=10;w<=20;w++){for(let k=1;k<9;k++)P(c+a,w,y+k,0);P(c+a,w,y,3);const r=5-Math.floor(Math.abs(a)*.7);if(Math.abs(a)===5||w===20)for(let k=1;k<=(Math.abs(a)===5?3:r+3);k++)P(c+a,w,y+k,8);P(c+a,w,y+r+3,c===40?19:20);if(Math.abs(a)===4)P(c+a,w,y+r+2,8);}P(c,19,y+5,12);}
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){for(let k=1;k<15;k++)P(30+a,-13+b,y+k,0);P(30+a,-13+b,y,3);const e=Math.abs(a)===2||Math.abs(b)===2;if(!e)for(let k=1;k<8;k++)P(30+a,-13+b,y+k,a||b?11:8);P(30+a,-13+b,y+8,8);if(e)for(let k=9;k<11;k++)P(30+a,-13+b,y+k,Math.abs(a)===2&&Math.abs(b)===2?8:9);P(30+a,-13+b,y+11,19);}P(30,-13,y+12,5);P(30,-13,y+13,12);}
  return o;}

function generate(s){seed=s;if(vox.length===N*N*H)vox.fill(0);else vox=new Uint8Array(N*N*H);const r=rngOf(s);
  const set=(x,y,z,b)=>{if(inW(x,y,z)&&y>0)vox[key(x,y,z)]=b;};
  // Continents and islands with wide oceans between them, hills on top, and rivers winding down to the sea.
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){const dx=x-MID,dz=z-MID,m=Math.max(Math.abs(dx),Math.abs(dz))/MID,e=1-clamp((m-.88)/.1,0,1),c2=dx*dx+dz*dz,cont=(vnoise(x/430,z/430,s+51)*.62+vnoise(x/170,z/170,s+57)*.38-.5)*80+14*Math.exp(-c2/60000),cl=cont>0?cont*.38:cont;
    let h=3+(fbm(x/34,z/34,s)*34-8+(vnoise(x/125,z/125,s+31)-.43)*24+cl)*e+9*Math.exp(-c2/1400);
    h=mix(h,Math.min(h,19),Math.exp(-c2/9000));if(h>=SEA&&c2>3600){const rv=vnoise(x/165,z/165,s+71)*.62+vnoise(x/58,z/58,s+77)*.38,d=Math.abs(rv-.5),w=.012+.008*vnoise(x/300,z/300,s+79);if(d<w)h=SEA-3;else if(d<w*3.4)h=Math.min(h,mix(SEA-.5,h,ss(w,w*3.4,d)));}
    heights[x+z*N]=Math.floor(clamp(h,2,36));}
  const ht=(x,z)=>heights[clamp(x,0,N-1)+clamp(z,0,N-1)*N],villages=[],pts=[];let ports=0,fields=0;
  for(let t=0;t<220000&&villages.length<100;t++){let x,z;const first=!villages.length&&t<6000;if(first){const a=r()*6.283,d=44+r()*60;x=Math.floor(MID+Math.cos(a)*d);z=Math.floor(MID+Math.sin(a)*d);}else{x=40+Math.floor(r()*(N-80));z=40+Math.floor(r()*(N-80));}
    const early=t<90000,k=first?0:ports<24&&(fields>=16||r()<.55)?1:fields<16?2:early?1:0,h=ht(x,z),v={x,y:h+1,z,k,d:Math.floor(r()*4)};if(early&&!first&&ports>=24&&fields>=16)t=90000;if(h<SEA+1||h>(k===1?SEA+4:21)||Math.hypot(x-MID,z-MID)<42)continue;const c=[];for(let a=0;a<8;a++)c.push(ht(x+Math.round(Math.cos(a*.785)*21),z+Math.round(Math.sin(a*.785)*21)));
    const loose=t>150000;if(!early&&ports+fields<40&&r()<.6)v.k=0;if(c.some(q=>Math.abs(q-h)>(loose?9:6))||c.filter(q=>q<=SEA).length>(loose||k===1?3:1))continue;
    const at=(i,w=0)=>along(v,i,w),H2=(i,w)=>ht(...at(i,w));if(v.k){const e=at(k===1?76:94);if(e[0]<12||e[1]<12||e[0]>N-12||e[1]>N-12)continue;}
    if(v.k===1&&[48,56,66,76].some(i=>H2(i,0)>SEA-2||H2(i,9)>SEA||H2(i,-9)>SEA))continue;if(v.k===2&&[36,50,64,80].some(i=>[-8,8].some(w=>{const q=H2(i,w);return q<SEA-2||Math.abs(q-h)>11;})))continue;
    const mine=[[x,z,40]];if(v.k)mine.push([...at(52),28],[...at(80),24]);if(mine.some(p=>pts.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<p[2]+q[2])))continue;pts.push(...mine);if(v.k===1)ports++;if(v.k===2)fields++;v.name=inventName(r);villages.push(v);}
  // level the ground under each village and ease it into the hills around; dig harbours and lay out airfields
  for(const v of villages){for(let a=-38;a<=38;a++)for(let b=-38;b<=38;b++){const d=Math.hypot(a,b),x=v.x+a,z=v.z+b;if(d>38||x<0||z<0||x>=N||z>=N)continue;const k=ss(22,38,d);heights[x+z*N]=Math.round(mix(v.y-1,heights[x+z*N],k));}
    if(v.k)for(let i=24;i<=(v.k===1?76:98);i++)for(let w=-30;w<=30;w++){const [x,z]=along(v,i,w);if(x<1||z<1||x>=N-1||z>=N-1)continue;const j=x+z*N;if(v.k===1){const k=Math.max(ss(13,19,Math.abs(w)),1-ss(25,33,i));heights[j]=Math.min(heights[j],Math.round(mix(5,heights[j],k)));}else heights[j]=Math.round(mix(v.y-1,heights[j],Math.max(ss(21,30,Math.abs(w)),ss(89,98,i))));}}
  let top=0;for(let i=0;i<N*N;i++)if(heights[i]>top)top=heights[i];
  for(let y=0;y<=top;y++){const L=y*N*N;for(let i=0;i<N*N;i++){const h=heights[i];if(y<=h)vox[L+i]=y===0?17:y<h-2?3:h<=SEA?4:y===h?(h>27?18:1):2;}}
  // glint ore, scattered through the stone
  for(let t=0,n=N*N*.11;t<n;t++){const x=Math.floor(r()*N),z=Math.floor(r()*N),h=heights[x+z*N];if(h>5)vox[key(x,1+Math.floor(r()*(h-4)),z)]=16;}
  const strip=(x,z)=>villages.some(v=>{if(!v.k)return false;const [a,b]=DIRS[v.d],p=x-v.x,q=z-v.z,i=p*a+q*b,w=-p*b+q*a;return i>18&&i<94&&Math.abs(w)<26;});
  const near=(x,z,d)=>villages.some(v=>Math.hypot(v.x-x,v.z-z)<d)||strip(x,z);
  // umbrella-shaped lantern trees with low arms to swing from
  for(let t=0;t<24000;t++){const x=6+Math.floor(r()*(N-12)),z=6+Math.floor(r()*(N-12)),h=heights[x+z*N],T=5+Math.floor(r()*6);if(h<=SEA||h>26||near(x,z,27)||Math.hypot(x-MID,z-MID)<4)continue;
    for(let k=1;k<=T;k++)set(x,h+k,z,5);const R=2+Math.floor(r()*2);for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){const d=Math.hypot(a,b);if(d<=R+.3)set(x+a,h+T+(d<R-.8?1:0),z+b,6);}
    const [a,b]=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(r()*4)],k=h+2+Math.floor(r()*(T-3));set(x+a,k,z+b,5);set(x+2*a,k,z+2*b,5);set(x-a*R,h+T-1,z-b*R,12);}
  // spindles: climbing towers with ledges
  for(let t=0;t<2200;t++){const x=10+Math.floor(r()*(N-20)),z=10+Math.floor(r()*(N-20)),h=heights[x+z*N],T=9+Math.floor(r()*9);if(near(x,z,28)||Math.hypot(x-MID,z-MID)<9)continue;
    for(let k=0;k<T;k++){for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]])set(x+a,h+k,z+b,3);const q=k%4;if(k>2){const [a,b]=[[2,0],[1,2],[-1,1],[0,-1]][q];set(x+a,h+k,z+b,5);}}
    for(let a=-1;a<=2;a++)for(let b=-1;b<=2;b++)set(x+a,h+T,z+b,1);set(x,h+T+1,z,16);}
  for(const v of villages){for(const [x,y,z,b] of villageCells(v.x,v.y,v.z,r))set(x,y,z,b);for(const [x,y,z,b] of extraCells(v))set(x,y,z,b);}
  findLamps();return villages;}
const groundY=(x,z)=>{x=clamp(Math.floor(x),0,N-1);z=clamp(Math.floor(z),0,N-1);for(let y=H-1;y>=0;y--)if(vox[key(x,y,z)])return y+1;return 1;};

// ---------- chunk meshes ----------
const chunks=new Map();for(let x=0;x<N/CS;x++)for(let z=0;z<N/CS;z++)chunks.set(x+z*(N/CS),{x,z,dirty:true,mesh:null});
const lamps=new Set();function findLamps(){lamps.clear();for(let i=0;i<vox.length;i++)if(vox[i]===12)lamps.add(i);for(const c of chunks.values())c.dirty=true;}
function setB(x,y,z,b){if(!inW(x,y,z))return;const k0=key(x,y,z),lamp=vox[k0]===12||b===12;vox[k0]=b;if(lamp){if(b===12)lamps.add(k0);else lamps.delete(k0);for(const c of chunks.values())if(Math.abs(c.x*CS+8-x)<18&&Math.abs(c.z*CS+8-z)<18)c.dirty=true;}const cx=x>>4,cz=z>>4,m=(a,c)=>{const k=chunks.get(a+c*(N/CS));if(k&&a>=0&&c>=0)k.dirty=true;};m(cx,cz);if((x&15)===0)m(cx-1,cz);if((x&15)===15)m(cx+1,cz);if((z&15)===0)m(cx,cz-1);if((z&15)===15)m(cx,cz+1);}
let VB=new ArrayBuffer(1<<20),VF,VI,VU,IB=new Uint32Array(1<<16);const views=()=>{VF=new Float32Array(VB);VI=new Int8Array(VB);VU=new Uint8Array(VB);};views();
const STEP=[1,N*N,N],AOV=[.56,.72,.87,1];
function meshChunk(cx,cz,top){let nv=0,ni=0;const x0=cx*CS,z0=cz*CS,lo=[x0,0,z0],hi=[x0+CS,top,z0+CS],near=[];
  for(const k of lamps){const x=k%N,z=Math.floor(k/N)%N;if(x>x0-9&&x<x0+CS+9&&z>z0-9&&z<z0+CS+9)near.push([x+.5,Math.floor(k/N/N)+.5,z+.5]);}
  const tops=new Int16Array(18*18);for(let a=0;a<18;a++)for(let b=0;b<18;b++){const x=x0+a-1,z=z0+b-1;let y=H-1;if(x<0||z<0||x>=N||z>=N)y=0;else{let k=x+z*N+y*N*N;while(y>0&&!vox[k]){y--;k-=N*N;}}tops[a+b*18]=y;}
  const p=[0,0,0],q=[0,0,0],ao=[3,3,3,3],cd=[[-1,-1],[1,-1],[1,1],[-1,1]],pr=[0,0,0,0];let rid=0,rsh=0,ra0=0,ra1=0,ra2=0,ra3=0,rst=0;
  const quad=(F,at,st,ln,id,sh,lit)=>{if((nv+4)*20>VB.byteLength){const o=VU;VB=new ArrayBuffer(VB.byteLength*2);views();VU.set(o);}if(ni+6>IB.length){const o=IB;IB=new Uint32Array(IB.length*2);IB.set(o);}
    const m=F.m,n=F.n,col=colorOf(id,n),o=[at[0],at[1],at[2]];o[m]=st;for(let i=0;i<3;i++)if(n[i]>0)o[i]++;
    for(let c=0;c<4;c++){const uu=c===1||c===2?1:0,vv=c>1?1:0,w=o.slice();w[F.u]+=uu*(F.u===m?ln:1);w[F.v]+=vv*(F.v===m?ln:1);const f=nv*5,b=nv*20,k=col[3]===true?1:AOV[ao[c]]*(sh?.7:1);VF[f]=w[0];VF[f+1]=w[1];VF[f+2]=w[2];VI[b+12]=n[0]*127;VI[b+13]=n[1]*127;VI[b+14]=n[2]*127;
      let L=0;if(lit)for(const l of near){const dx=l[0]-w[0],dy=l[1]-w[1],dz=l[2]-w[2],d=Math.hypot(dx,dy,dz);if(d<8.5){const t=1-d/8.5,v=t*t*(.45+.55*Math.max(0,(dx*n[0]+dy*n[1]+dz*n[2])/(d||1)))*AOV[ao[c]]*1.35;if(v>L)L=v;}}
      VI[b+15]=Math.min(127,L*127);for(let j=0;j<3;j++)VU[b+16+j]=col[j]*k*255;VU[b+19]=col[3]===true?0:255+col[3];nv++;}
    const s=nv-4,flip=ao[0]+ao[2]<ao[1]+ao[3]?1:0;IB[ni++]=s+flip;IB[ni++]=s+1+flip;IB[ni++]=s+(2+flip)%4;IB[ni++]=s+flip;IB[ni++]=s+(2+flip)%4;IB[ni++]=s+(3+flip)%4;};
  for(const F of FACES){const m=F.m,[a,b]=[0,1,2].filter(i=>i!==m),n=F.n,nk=n[0]*STEP[0]+n[1]*STEP[1]+n[2]*STEP[2],na=n[0]?0:n[1]?1:2,ns=n[na];
    for(p[a]=lo[a];p[a]<hi[a];p[a]++)for(p[b]=lo[b];p[b]<hi[b];p[b]++){rid=0;p[m]=lo[m];let k=p[0]+p[2]*N+p[1]*N*N;const end=()=>{if(rid){ao[0]=ra0;ao[1]=ra1;ao[2]=ra2;ao[3]=ra3;quad(F,p,rst,p[m]-rst,rid,rsh,false);rid=0;}};
      for(let i=lo[m];i<hi[m];i++,k+=STEP[m]){p[m]=i;const id=vox[k];if(!id){end();continue;}const w=p[na]+ns;let o;if(w<0)o=17;else if(na===1)o=w>=H?0:vox[k+nk];else o=w>=N?17:vox[k+nk];if(o){end();continue;}
        q[0]=p[0]+n[0];q[1]=p[1]+n[1];q[2]=p[2]+n[2];const sh=q[1]<tops[q[0]-x0+1+(q[2]-z0+1)*18]?1:0;
        for(let c=0;c<4;c++){const su=cd[c][0],sv=cd[c][1],x=q[0],y=q[1],z=q[2];q[F.u]+=su;const A=getB(q[0],q[1],q[2])?1:0;q[F.v]+=sv;const C=getB(q[0],q[1],q[2])?1:0;q[F.u]-=su;const B=getB(q[0],q[1],q[2])?1:0;q[0]=x;q[1]=y;q[2]=z;pr[c]=A&&B?0:3-A-B-C;}
        let lit=false;for(const l of near)if(Math.abs(l[0]-p[0])<9.5&&Math.abs(l[1]-p[1])<9.5&&Math.abs(l[2]-p[2])<9.5){lit=true;break;}
        const flat=F.u===m?pr[0]===pr[1]&&pr[3]===pr[2]:pr[0]===pr[3]&&pr[1]===pr[2];
        if(lit||!flat){end();ao[0]=pr[0];ao[1]=pr[1];ao[2]=pr[2];ao[3]=pr[3];quad(F,p,i,1,id,sh,lit);continue;}
        if(rid!==id||rsh!==sh||ra0!==pr[0]||ra1!==pr[1]||ra2!==pr[2]||ra3!==pr[3]){end();rid=id;rsh=sh;ra0=pr[0];ra1=pr[1];ra2=pr[2];ra3=pr[3];rst=i;}}
      p[m]=hi[m];end();}}
  // Grass tufts and flowers on open ground. They sway in the wind and never block anything.
  const pv=(x,y,z,c,k,mt)=>{const f=nv*5,b=nv*20;VF[f]=x;VF[f+1]=y;VF[f+2]=z;VI[b+12]=0;VI[b+13]=127;VI[b+14]=0;VI[b+15]=0;for(let j=0;j<3;j++)VU[b+16+j]=c[j]*k*255;VU[b+19]=255-mt;return nv++;},tri=(a,b,c)=>{IB[ni++]=a;IB[ni++]=b;IB[ni++]=c;IB[ni++]=a;IB[ni++]=c;IB[ni++]=b;};
  for(let b=0;b<16;b++)for(let a=0;a<16;a++){const x=x0+a,z=z0+b,y=tops[a+1+(b+1)*18],q=h2(x,z,seed+5);if(q>.2||y+1>=H||vox[x+z*N+y*N*N]!==1)continue;while((nv+30)*20>VB.byteLength){const o=VU;VB=new ArrayBuffer(VB.byteLength*2);views();VU.set(o);}while(ni+60>IB.length){const o=IB;IB=new Uint32Array(IB.length*2);IB.set(o);}
    const r=h2(x,z,seed+6),X=x+.3+r*.4,Z=z+.3+h2(x,z,seed+7)*.4,Y=y+1,G1=[.17,.52,.47],G2=[.42,.8,.66];if(q<.155)for(let i=0;i<5;i++){const t=i*1.26+r*6,w=.07,h=.28+.3*h2(x+i,z,seed+8),bx=X+Math.cos(t)*.12,bz=Z+Math.sin(t)*.12;tri(pv(bx-Math.sin(t)*w,Y,bz+Math.cos(t)*w,G1,1,13),pv(bx+Math.sin(t)*w,Y,bz-Math.cos(t)*w,G1,1,13),pv(bx+Math.cos(t)*.2,Y+h,bz+Math.sin(t)*.2,G2,1,14));}
    else{const h=.34+r*.2,c=[[1,.82,.45],[.96,.62,.72],[.98,.95,.88],[.72,.62,.98]][Math.floor(r*3.99)];tri(pv(X-.025,Y,Z,G1,1,13),pv(X+.025,Y,Z,G1,1,13),pv(X,Y+h,Z,G1,1,14));for(let i=0;i<4;i++){const t=i*1.57+r*6,u=t+.6;tri(pv(X,Y+h-.03,Z,c,.7,14),pv(X+Math.cos(t)*.13,Y+h+.05,Z+Math.sin(t)*.13,c,1,14),pv(X+Math.cos(u)*.13,Y+h+.05,Z+Math.sin(u)*.13,c,1,14));}}}
  return upload(VB.slice(0,nv*20),IB.slice(0,ni));}
// Rebuild changed chunks, nearest first, within a time budget so frames stay smooth.
function remesh(ms,at){const d=[];for(const c of chunks.values()){c.q=Math.hypot(c.x*CS+8-at[0],c.z*CS+8-at[2]);if(c.q>Q.far+70){if(c.mesh){freeMesh(c.mesh);c.mesh=null;c.dirty=true;}}else if(c.dirty&&c.q<Q.far+24)d.push(c);}if(!d.length)return;d.sort((a,b)=>a.q-b.q);const t0=performance.now();
  for(const c of d){c.dirty=false;freeMesh(c.mesh);const x=c.x*CS,z=c.z*CS;let top=1;for(let y=H-1;y>0&&top===1;y--)for(let k=0;k<256;k++)if(vox[key(x+(k&15),y,z+(k>>4))]){top=y+1;break;}
    c.mesh=meshChunk(c.x,c.z,top);c.mesh.box={c:[x+8,top/2,z+8],r:Math.hypot(8,8,top/2)};if(performance.now()-t0>ms)break;}}

// ---------- machines as solid ground ----------
let DECKS=[];const ck=(x,y,z)=>(x+64)*16384+(y+64)*128+z+64;
function entBox(x0,y0,z0,x1,y1,z1){for(const e of DECKS){const c=Math.cos(-e.p[3]),s=Math.sin(-e.p[3]),nx=Math.ceil((x1-x0)/.6),ny=Math.ceil((y1-y0)/.6),nz=Math.ceil((z1-z0)/.6);
    for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){const x=x0+(x1-x0)*i/nx-e.p[0],z=z0+(z1-z0)*k/nz-e.p[2],lx=Math.round(x*c+z*s),lz=Math.round(-x*s+z*c);for(let j=0;j<=ny;j++)if(e.solid.has(ck(lx,Math.round(y0+(y1-y0)*j/ny-e.p[1]),lz)))return e;}}return null;}
// ---------- queries ----------
function boxSolid(x0,y0,z0,x1,y1,z1){for(let y=Math.floor(y0);y<=Math.floor(y1);y++)for(let z=Math.floor(z0);z<=Math.floor(z1);z++)for(let x=Math.floor(x0);x<=Math.floor(x1);x++)if(getSolid(x,y,z))return true;return DECKS.length>0&&!!entBox(x0,y0,z0,x1,y1,z1);}
const handSolid=(p,r=.07)=>boxSolid(p[0]-r,p[1]-r,p[2]-r,p[0]+r,p[1]+r,p[2]+r);
const bodySolid=(p,dn)=>boxSolid(p[0]-.24,p[1]-dn,p[2]-.24,p[0]+.24,p[1]+.16,p[2]+.24);
function moveBody(p,d,dn){const o=p.slice(),hit=[false,false,false],n=Math.max(1,Math.ceil(len(d)/.2));
  if(bodySolid(o,dn)){for(let i=0;i<12&&bodySolid(o,dn);i++)o[1]+=.1;return {p:o,hit:[true,true,true]};}
  for(let s=0;s<n;s++)for(const a of [1,0,2]){if(hit[a])continue;const k=o[a];o[a]+=d[a]/n;if(bodySolid(o,dn)){o[a]=k;hit[a]=true;}}return {p:o,hit};}
function sweepHand(from,to){if(handSolid(from))return {p:from.slice(),hit:false,stuck:true};const d=sub(to,from),n=clamp(Math.ceil(len(d)/.04),1,80);let p=from;
  for(let i=1;i<=n;i++){const q=add(from,mul(d,i/n));if(handSolid(q)){let n=null,big=-1;for(let a=0;a<3;a++){const t=p.slice();t[a]=q[a];const v=Math.abs(d[a])+(handSolid(t)?100:0);if(v>big){big=v;n=[0,0,0];n[a]=d[a]>0?-1:1;}}return {p,hit:true,n};}p=q;}return {p,hit:false};}
function raycast(o,d,max){let x=Math.floor(o[0]),y=Math.floor(o[1]),z=Math.floor(o[2]),n=[0,0,0];const st=d.map(v=>v>0?1:-1),dt=d.map(v=>Math.abs(1/(v||1e-9))),c=[x,y,z],tm=[0,1,2].map(i=>(st[i]>0?c[i]+1-o[i]:o[i]-c[i])*dt[i]);let t=0;
  while(t<=max){if(inW(...c)&&vox[key(...c)])return {c:c.slice(),n,t,b:vox[key(...c)]};const a=tm[0]<tm[1]?(tm[0]<tm[2]?0:2):(tm[1]<tm[2]?1:2);c[a]+=st[a];t=tm[a];tm[a]+=dt[a];n=[0,0,0];n[a]=-st[a];}return null;}
