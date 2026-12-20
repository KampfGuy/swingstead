'use strict';
// Eras: every nation starts in the 1910s and works its way up to the 1970s.
// Each era makes tanks, boats and planes tougher, faster and harder hitting, gives them a new look, and pays a little more.
const AGES=[
  {n:'1910s',c:0,hp:1,dm:1,inc:0,sp:{},rg:{},d:'Rifles, rhomboid landships, biplanes and coal-fired gunboats.'},
  {n:'1930s',c:100,hp:1.15,dm:1.12,inc:.05,sp:{t:1.15,b:1.08,p:1.15},rg:{b:1.1},d:'Radio, light tanks, monoplanes and fast destroyers.'},
  {n:'1940s',c:200,hp:1.32,dm:1.25,inc:.1,sp:{s:1.05,t:1.25,b:1.15,p:1.3},rg:{t:1.1,b:1.2},d:'Medium tanks, fighter planes and cruisers.'},
  {n:'1960s',c:320,hp:1.55,dm:1.42,inc:.16,sp:{s:1.1,t:1.35,b:1.25,p:1.6},rg:{s:1.1,t:1.2,b:1.4,p:1.1},d:'Jets, main battle tanks and missile frigates. A spaceport opens at the capital.'},
  {n:'1970s',c:500,hp:1.8,dm:1.6,inc:.24,sp:{s:1.12,t:1.45,b:1.32,p:1.8},rg:{s:1.15,t:1.3,b:1.6,p:1.2},d:'Supersonic jets, modern armour, satellites and space stations.'},
  {n:'1990s',c:700,hp:2.05,dm:1.78,inc:.32,sp:{s:1.15,t:1.55,b:1.4,p:1.9},rg:{s:1.2,t:1.4,b:1.8,p:1.3},d:'Stealth jets, guided missiles, composite armour and satellite navigation.'},
  {n:'2010s',c:950,hp:2.35,dm:1.98,inc:.4,sp:{s:1.18,t:1.65,b:1.48,p:2},rg:{s:1.25,t:1.5,b:2,p:1.4},d:'Drones, smart weapons, networked armies and reusable rockets.'},
  {n:'2040s',c:1300,hp:2.7,dm:2.22,inc:.5,sp:{s:1.22,t:1.8,b:1.58,p:2.1},rg:{s:1.3,t:1.6,b:2.2,p:1.5},d:'Hover tanks, railguns, flying-wing fighters and colonies on the Moon.'}];
const MAXAGE=AGES.length-1;
const ageOf=n=>Math.min(MAXAGE,Math.max(0,n?.age||0)),ageCost=n=>Math.max(0,AGES[ageOf(n)+1]?.c-(n.rs||0));

// ---------- the host ----------
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.advance=function(n,quiet){if(ageOf(n)>=MAXAGE)return;n.age=ageOf(n)+1;n.rs=0;const a=AGES[n.age];this.shout(`${n.name} enters the ${a.n}`+(n.age===3?' and opens a spaceport':n.age===7?' and can found colonies on the Moon':''),quiet||!n.mh.length&&Math.random()<.5);this.cNations();};
  wrap('mk',function(b,k,side,...a){const u=b.call(this,k,side,...a);if(side>0&&'tbp'.includes(k)){const n=this.natId(side);if(n&&n.age)u.hp*=AGES[ageOf(n)].hp;}return u;});
  wrap('unit',function(b,u,dt,ps){const n=u.side>0?this.natId(u.side):null,A=n&&n.age?AGES[ageOf(n)]:null;if(!A)return b.call(this,u,dt,ps);const K=UK[u.k],s=K.sp,r=K.range;K.sp=s*(A.sp[u.k]||1);if(r)K.range=r*(A.rg[u.k]||1);try{return b.call(this,u,dt,ps);}finally{K.sp=s;if(r)K.range=r;}});
  // Research builds up a little every payday. Leaders can pay the rest in glint to move on sooner.
  wrap('payday',function(b){for(const n of this.nations){const inc=Math.max(0,natIncome(n,this.villages));n.gold+=Math.round(inc*AGES[ageOf(n)].inc);if(ageOf(n)<MAXAGE){n.rs=Math.round((n.rs||0)+Math.max(4,inc*.3)*(n.ideo===5?1.5:1));if(n.ai&&n.rs>=AGES[ageOf(n)+1].c)this.advance(n);}}return b.call(this);});
  wrap('aiNation',function(b,v){const n=b.call(this,v);const o=this.nations.filter(x=>x!==n&&x.ai);n.age=o.length?Math.max(0,Math.min(...o.map(ageOf))):0;n.rs=0;return n;});
  wrap('leap',function(b,c){const r=b.call(this,c);for(const n of this.nations){n.rs=(n.rs||0)+Math.round(rnd(450,900));while(ageOf(n)<MAXAGE&&n.rs>=AGES[ageOf(n)+1].c){n.rs-=AGES[ageOf(n)+1].c;n.age=ageOf(n)+1;}}this.cNations();return r;});
  wrap('msg',function(b,c,m){if(m.t!=='age'||!this.villages)return b.call(this,c,m);const n=this.nat(c.u);if(!n)return this.say(c,'Found or join a nation first.');if(n.mh[0]!==c.u)return this.say(c,'Only the leader of '+n.name+' can do that.');if(ageOf(n)>=MAXAGE)return this.say(c,n.name+' is already in the '+AGES[MAXAGE].n+'.');
    const k=ageCost(n);if(n.gold<k)return this.say(c,`That costs ${k} glint. ${n.name} has ${n.gold}.`);n.gold-=k;this.advance(n);});}

// ---------- every player: era models for tanks, boats and planes ----------
const figBase=figure;{const base=figure;figure=function(k,id,side){const n=side>0?nation(side)||null:null,a=n?ageOf(n):side<0?1:1;if(k<3||k>5||k===3&&a===2||k===4&&a===0||k===5&&a===0)return base(k,id,side);
  const key='E'+k+a+(side<0?'r':n?n.c1+n.c2:'m'),f=figs.get(key);if(f)return f;if(figs.size>120){const [o,m]=figs.entries().next().value;Object.values(m).forEach(x=>x&&freeMesh(x));figs.delete(o);}
  const C=side<0?[.36,.2,.2]:n?hex(n.c1):[.48,.55,.38],ac=n?hex(n.c2):[.9,.85,.7],m=eraFig(k,a,C,ac,side<0);figs.set(key,m);return m;};}
function eraFig(k,a,C,ac,bad){const b=[],t=[],A=(l,s,p,z,c,q=Y0,e)=>l.push([s,trs(p,q,z),c,e]),B=(l,p,q,r,c)=>l.push(['tube',beam(p,q,r),c]),gun=[.24,.25,.33],dk=[.17,.18,.24],steel=[.56,.6,.66],glass=[.62,.86,.95],wood=[.55,.38,.22],R=Math.PI/2;
  if(k===3){const tr=(L,h,y)=>{for(const s of [-1,1]){A(b,'cube',[s*.82,y,0],[.4,h,L],gun);const n=Math.round(L/.62);for(let i=0;i<n;i++)A(b,'tube',[s*.97,y-.06,-L/2+.3+i*(L-.6)/(n-1)],[.4,.16,.4],[.42,.42,.48],qRoll(R));}};
    if(a===0){// a rhomboid landship: tracks run right round the hull, guns stick out of the sides
      A(b,'cube',[0,.7,0],[1.2,.9,2.7],C);for(const s of [-1,1]){A(b,'cube',[s*.8,.62,0],[.36,1.05,2.5],mul(C,.82));A(b,'cube',[s*.8,.72,-1.42],[.36,.7,.95],mul(C,.82),qPitch(.75));A(b,'cube',[s*.8,.72,1.42],[.36,.7,.95],mul(C,.82),qPitch(-.75));
        A(b,'cube',[s*.8,.18,0],[.4,.2,2.9],gun);A(b,'cube',[s*1.05,.75,-.1],[.3,.5,.7],C);B(b,[s*1.15,.78,-.2],[s*1.55,.8,-.55],.07,gun);for(let i=0;i<6;i++)A(b,'ball2',[s*.99,.6+(i%2)*.25,-1.1+i*.45],.06,dk);}
      A(b,'cube',[0,1.18,.6],[.5,.16,.7],dk);A(t,'cube',[0,.36,-.2],[.66,.34,.66],mul(C,.9));A(t,'ball2',[0,.58,-.2],[.4,.16,.4],mul(C,.75));B(t,[0,.38,-.5],[0,.4,-1.05],.05,gun);return {body:bake(b),top:bake(t)};}
    if(a===1){tr(2.5,.5,.32);A(b,'cube',[0,.62,.05],[1.3,.42,2.5],C);A(b,'cube',[0,.62,-1.25],[1.3,.36,.4],mul(C,.88),qPitch(.55));A(b,'cube',[0,.86,.4],[1.1,.06,1.2],mul(C,.8));for(let i=0;i<7;i++)A(b,'ball2',[-.6+i*.2,.78,-1.2],.04,dk);
      A(t,'cube',[0,.16,.1],[.92,.36,1],C);A(t,'cube',[0,.36,.1],[.5,.14,.5],mul(C,.85));A(t,'cube',[0,.17,.65],[.6,.24,.25],mul(C,.75));B(t,[0,.17,-.4],[0,.18,-1.35],.055,gun);B(t,[0,.17,-1.25],[0,.18,-1.4],.08,gun);return {body:bake(b),top:bake(t)};}
    // 1960s and 1970s main battle tanks: low and wide, a big turret and a long gun
    if(a===7){for(const s of [-1,1]){A(b,'cube',[s*.82,.36,0],[.42,.34,3],mul(C,.7));for(const z of [-1.1,0,1.1])A(b,'ball2',[s*.82,.16,z],[.34,.07,.6],[.45,.9,1],Y0,1);}}else tr(3,.52,.32);A(b,'cube',[0,.6,.05],[1.66,.44,3.05],C);A(b,'cube',[0,.62,-1.52],[1.66,.36,.5],mul(C,.86),qPitch(.9));for(const s of [-1,1])A(b,'cube',[s*1.02,.46,0],[.08,.34,2.9],mul(C,.75));A(b,'cube',[0,.84,.95],[1.2,.06,.9],mul(C,.75));
    if(a===3){A(t,'ball',[0,.2,.1],[1.42,.46,1.62],C);A(t,'cube',[0,.18,.86],[.9,.3,.4],mul(C,.82));A(t,'tube',[.32,.47,.3],[.3,.14,.3],mul(C,.7));}
    else{A(t,'cube',[0,.2,.18],[1.5,.4,1.6],C);A(t,'cube',[0,.18,-.72],[1.5,.32,.55],mul(C,.92),qPitch(-.5));A(t,'cube',[0,.42,.18],[1.3,.06,1.4],mul(C,.82));for(const s of [-1,1])for(let i=0;i<3;i++)A(t,'tube',[s*.68,.4,-.25+i*.14],[.07,.18,.07],dk,qPitch(-.6));A(t,'cube',[0,.18,1.05],[1.2,.3,.25],mul(C,.75));}
    if(a>=5){for(const s of [-1,1])for(let i=0;i<3;i++)A(t,'cube',[s*.8,.2,-.3+i*.4],[.1,.3,.34],mul(C,.88));A(t,'cube',[.35,.55,.5],[.3,.2,.4],dk);B(t,[.35,.6,.4],[.35,.62,-.2],.025,gun);}if(a===7)for(let i=0;i<4;i++)A(t,'tube',[0,.22,-1-i*.35],[.17,.06,.17],[.45,.9,1],qPitch(R),1);A(t,'cube',[0,.47,.02],[.4,.04,.04],ac);B(t,[0,.2,-.5],[0,.23,-2.4],.06,gun);A(t,'tube',[0,.22,-1.5],[.13,.28,.13],gun,qPitch(R));A(t,'tube',[0,.23,-2.42],[.1,.12,.1],dk,qPitch(R));B(t,[-.45,.45,.6],[-.5,1.4,.66],.012,gun);return {body:bake(b),top:bake(t)};}
  if(k===4){const hull=bad?[.3,.2,.2]:a>=3?[.6,.64,.68]:[.5,.56,.62],L=a===1?5.2:a===2?5.8:5.6,z0=.4,deck=[.6,.52,.44];
    A(b,'cube',[0,.12,z0],[2.3,.88,L],hull);A(b,'cube',[0,.2,z0-L/2-.12],[1.63,.86,1.63],hull,qYaw(Math.PI/4));A(b,'cube',[0,.58,z0],[2.32,.06,L],a>=3?mul(hull,.85):deck);A(b,'cube',[0,-.24,z0],[2.34,.12,L+.6],[.55,.22,.22]);A(b,'cube',[0,.5,z0],[2.36,.06,L+.02],ac);
    if(a===1||a===2){// destroyer and cruiser: raked funnels, a tall bridge and guns fore and aft
      const s=a===2?1.15:1;A(b,'cube',[0,1.05,.25],[1.3*s,.95,1.2],C);A(b,'cube',[0,1.35,.15],[1.36*s,.28,1.05],glass);A(b,'cube',[0,1.62,.2],[1.5*s,.1,1.3],mul(C,.7));
      for(const z of a===2?[1.3,2]:[1.4]){A(b,'tube',[0,1.3,z],[.42,1.2,.42],gun,qPitch(-.2));A(b,'tube',[0,1.92,z+.13],[.44,.12,.44],ac,qPitch(-.2));}
      A(b,'tube',[0,2.2,.2],[.06,1.8,.06],dk);B(b,[-.7,2.4,.2],[.7,2.4,.2],.03,dk);A(b,'tube',[0,.75,2.8],[.8,.28,.8],gun);A(b,'cube',[0,.88,2.85],[.62,.26,.62],C);B(b,[0,.92,3.05],[0,.95,3.9],.07,gun);
      if(a===2)for(const s of [-1,1])for(const z of [.9,1.7]){A(b,'tube',[s*.85,.72,z],[.3,.14,.3],gun);B(b,[s*.85,.78,z],[s*.95,1.15,z-.2],.03,gun);}
      A(t,'tube',[0,0,0],[1,.3,1],gun);A(t,'cube',[0,.24,.1],[.82,.38,.86],C);for(const s of [-.18,.18])B(t,[s,.28,-.2],[s,.34,-1.5],.075,gun);return {body:bake(b),top:bake(t)};}
    // 1960s missile frigate and 1970s destroyer: one long deckhouse, radar, a missile launcher and a helicopter pad
    A(b,'cube',[0,1,.55],[1.6,.9,2.4],mul(hull,1.06));A(b,'cube',[0,1.32,-.38],[1.4,.32,.5],glass);A(b,'cube',[0,1.55,.3],[1.3,.5,1],mul(hull,1.1));A(b,'tube',[0,2.2,.3],[.12,1.3,.12],dk);
    if(a===3){for(let i=0;i<5;i++)B(b,[-.4,1.8+i*.22,.3],[.4,1.8+i*.22,.3],.025,dk);A(b,'cube',[0,2.9,.3],[1.1,.06,.3],dk);A(b,'cube',[0,1.05,1.55],[.7,.6,.6],gun);}
    else if(a>=5){for(const s of [-1,1])A(b,'cube',[s*.5,1.75,.4],[.7,1.1,1.6],mul(hull,.96),qRoll(s*.3));A(b,'cube',[0,2.35,.4],[.55,.5,.9],mul(hull,.9));for(let i=0;i<12;i++)A(b,'cube',[-.45+(i%4)*.3,.66,-1.15+Math.floor(i/4)*.3],[.22,.04,.24],dk);if(a===7)A(b,'cube',[0,.36,z0],[2.37,.05,L*.85],[.45,.9,1],Y0,1);}
    else{A(b,'ball2',[0,2.95,.3],[.9,.9,.9],[.92,.93,.95]);A(b,'cube',[0,1.95,.3],[.8,.5,.8],mul(hull,.9));for(let i=0;i<8;i++)A(b,'cube',[-.36+(i%4)*.24,.66,-1.05+Math.floor(i/4)*.3],[.18,.04,.22],dk);}
    A(b,'cube',[0,.62,2.75],[1.9,.04,1.3],[.4,.42,.46]);A(b,'cube',[0,.65,2.75],[.6,.02,.1],[.95,.95,.9]);A(b,'cube',[0,.65,2.75],[.1,.02,.6],[.95,.95,.9]);
    A(t,'tube',[0,0,0],[.9,.25,.9],gun);if(a===3){A(t,'cube',[0,.32,.05],[.9,.36,1.1],mul(hull,.95));for(const s of [-.22,.22])B(t,[s,.55,-.25],[s,.75,-1.05],.12,[.9,.9,.88]);}else{A(t,'cube',[0,.28,.1],[.8,.4,.9],mul(hull,.95));A(t,'cube',[0,.28,-.45],[.8,.36,.4],mul(hull,.9),qPitch(-.4));B(t,[0,.3,-.4],[0,.33,-1.6],.06,gun);}return {body:bake(b),top:bake(t)};}
  // planes. Body tube at height .95, nose towards -z, propeller hub at 0,.95,-1.95.
  if(a<3){const s=a===2?1.05:1,p=[];A(b,'tube',[0,.95,.15],[.74,3.5*s,.74],C,qPitch(R));A(b,'ball',[0,.95,-1.6],[.74,.74,.6],mul(C,.85));A(b,'cone',[0,.98,2.2],[.6,1.4,.55],C,qPitch(R));A(b,'cube',[0,1.2,2.55],[.08,.75,.6],C);A(b,'cube',[0,1,2.6],[2.2,.07,.55],C);
    if(a===1){A(b,'cube',[0,.72,-.35],[6.2,.1,1.2],C);A(b,'ball2',[0,1.3,.05],[.42,.3,.7],glass);for(const x of [-.6,.6]){B(b,[x,.7,-.6],[x,.15,-.7],.05,gun);A(b,'tube',[x,.12,-.7],[.36,.14,.36],dk,qRoll(R));}}
    else{A(b,'cube',[0,.74,-.25],[6.6,.09,1.3],C);for(const x of [-2.6,2.6])A(b,'cube',[x,.74,-.25],[1.4,.085,.9],C);A(b,'ball2',[0,1.32,0],[.42,.34,.9],glass);for(const x of [-2,2])A(b,'ball2',[x,.8,-.3],[.5,.03,.5],ac);for(const x of [-.75,.75]){B(b,[x,.68,-.55],[x,.12,-.5],.05,gun);A(b,'tube',[x,.1,-.5],[.34,.13,.34],dk,qRoll(R));}}
    A(b,'ball2',[0,1.32,.06],[.3,.26,.3],[.4,.26,.2]);for(let i=0;i<(a===2?3:2);i++)A(p,'cube',[0,0,0],[2,.15,.05],wood,qRoll(i*Math.PI/(a===2?3:2)));A(p,'ball2',[0,0,-.05],.16,dk);return {body:bake(b),prop:bake(p)};}
  // jets: swept wings, an intake under the nose and a glowing exhaust. No propeller.
  if(a===7){const g=[.24,.26,.31];for(const s of [-1,1]){A(b,'cube',[s*1.7,.95,.3],[3.8,.18,2.2],g,qYaw(-s*.55));A(b,'cube',[s*3.2,.95,1.4],[1.2,.14,1],g,qYaw(s*.4));A(b,'ball2',[s*.6,1.05,1.6],[.4,.12,.3],[.45,.9,1],Y0,1);A(b,'cube',[s*2.6,1.05,.5],[1,.02,.25],ac);}A(b,'ball2',[0,1.05,-.4],[1.1,.4,2.6],g);A(b,'ball2',[0,1.3,-.9],[.4,.25,.8],[.3,.55,.7]);return {body:bake(b),prop:null};}
  const g=a===4?[.62,.66,.7]:a===5?[.5,.53,.58]:a===6?[.4,.43,.48]:C;A(b,'tube',[0,.95,.1],[.66,4.2,.66],g,qPitch(R));A(b,'cone',[0,.95,-2.4],[.62,1.3,.6],g,qPitch(-R));A(b,'ball2',[0,1.3,-1.1],[.4,.32,1],glass);A(b,'tube',[0,.95,2.25],[.6,.3,.6],dk,qPitch(R));A(b,'ball2',[0,.95,2.42],[.42,.42,.2],[1,.6,.3],1);
  for(const s of [-1,1]){A(b,'cube',[s*1.35,.86,.45],[2.5,.08,1.4],g,qYaw(-s*.45));A(b,'cube',[s*2.4,.86,1.05],[.9,.07,.6],g,qYaw(-s*.45));A(b,'cube',[s*.85,1,.2],[.3,.4,1.6],mul(g,.85));A(b,'ball2',[s*1.6,.9,.6],[.45,.02,.45],ac);
    if(a>=4){A(b,'cube',[s*.45,1.45,2],[.07,.85,.9],g,qRoll(s*.25));A(b,'cube',[s*1,.94,2.1],[1,.06,.6],g);}else A(b,'cube',[s*.9,.94,2.15],[1.1,.06,.6],g,qYaw(-s*.4));}
  if(a===3)A(b,'cube',[0,1.55,1.95],[.08,1,1],g);B(b,[0,.95,-3],[0,.95,-3.5],.03,dk);for(const s of [-1,1])B(b,[s*1.3,.7,.1],[s*1.3,.7,-.9],.08,[.9,.9,.88]);return {body:bake(b),prop:null};}

// ---------- the Era page ----------
PAGES.Progress=({text,btn,g})=>{const n=myNation();text('Eras',40,116,32,750);if(!n){text('Found or join a nation to move it through the eras, from the 1910s to the 2040s.',40,170,24,500);return;}
  const a=ageOf(n),p=powerOf(n,G.villages),lead=me().lead;text(`${n.name} lives in the ${AGES[a].n}. ${p.n}.`,40,160,26,650);text(AGES[a].d,40,196,21,500);
  AGES.forEach((x,i)=>{const X=40+i*118;g.fillStyle=i<=a?'#59d6b4':'#2f3d5e';g.beginPath();g.roundRect(X,224,110,56,12);g.fill();text(x.n,X+12,259,22,750,i<=a?'#171f33':'#c7d2e8',90);if(i<MAXAGE){g.fillStyle='#c99b4e';g.fillRect(X+110,250,8,4);}});
  if(a<4){const nx=AGES[a+1],k=ageCost(n);text('Next: the '+nx.n,40,318,26,700);text(nx.d,40,350,21,500);text(`Research ${n.rs||0} of ${nx.c}. It grows every payday. Technocracies learn half again as fast.`,40,382,20,500);
    btn(lead?(k?`Pay ${k} glint to enter the ${nx.n} now`:`Enter the ${nx.n}`):'Only your leader can move to the next era',40,408,560,66,()=>{if(lead)send({t:'age'});},{bg:lead?'#ffcf6b':undefined,z:22});}
  else text('The 2040s: the most advanced era. Found a colony on the Moon from Map, Moon.',40,340,24,600);
  text('Tougher, faster machines each era: tanks, boats and planes '+Math.round((AGES[a].hp-1)*100)+'% tougher, hitting '+Math.round((AGES[a].dm-1)*100)+'% harder.',40,500,20,500);
  text('Land, sea and air power',40,546,26,700);text(`Army ${p.l}, navy ${p.s}, air force ${p.a}. Whatever makes up most of your strength fights 20% harder.`,40,578,20,500);
  G.nations.slice(0,8).forEach((o,i)=>{const x=40+(i%2)*476,y=612+Math.floor(i/2)*26;text(`${o.name}: ${AGES[ageOf(o)].n}, ${powerOf(o,G.villages).n.toLowerCase()}`,x,y,18,600,o.id===n.id?'#ffcf6b':'#c7d2e8',460);});};
