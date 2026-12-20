'use strict';
// Background music, made as it plays. Four moods: the lobby, peace, war and space.
// Each has its own chords, speed and instruments. Changes of mood wait for the next bar. Volume: Settings, Music.
NET.welcome=(w=>m=>{G.orbit=m.ex?.sky||{o:[],moon:[],fl:[]};G.sky.clear();w(m);})(NET.welcome);
const MF=m=>440*Math.pow(2,(m-69)/12);
const MOODS={
  hub:{bpm:88,bars:1,prog:[[48,55,64,67],[45,52,60,64],[41,48,57,64],[43,50,59,62]],scale:[60,62,64,67,69,72,74,76],lead:'triangle',pad:'sine',drum:0,mel:.5},
  peace:{bpm:80,bars:1,prog:[[50,57,62,66],[47,54,62,66],[43,50,59,62],[45,52,61,64]],scale:[62,64,66,69,71,74,76,78],lead:'sine',pad:'triangle',drum:0,mel:.42},
  war:{bpm:108,bars:1,prog:[[38,50,53,57],[34,46,50,53],[36,48,52,55],[33,45,49,52]],scale:[62,64,65,67,69,70,72,74],lead:'sawtooth',pad:'sawtooth',drum:1,mel:.3},
  space:{bpm:56,bars:2,prog:[[45,52,59,64,71],[41,48,57,64,67],[48,55,62,64,71],[43,50,59,66,69]],scale:[69,71,72,76,79,81,83,88],lead:'sine',pad:'sine',drum:0,mel:.55}};
let MB=null,MD=null,mT=0,mStep=0,mMood='peace',mNote=4;
function musicBus(){if(MB||!AC)return;MB=AC.createGain();MB.gain.value=0;const d=AC.createDelay(1),fb=AC.createGain(),lp=AC.createBiquadFilter();d.delayTime.value=.37;fb.gain.value=.32;lp.type='lowpass';lp.frequency.value=2600;
  MD=AC.createGain();MD.gain.value=.3;MD.connect(d);d.connect(lp);lp.connect(fb);fb.connect(d);lp.connect(MB);MB.connect(AC.destination);}
function note(f,t,d,v,type,at=.02,wet=.4,cut=0){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;let out=o;if(cut){const l=AC.createBiquadFilter();l.type='lowpass';l.frequency.value=cut;o.connect(l);out=l;}
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+at);g.gain.setTargetAtTime(.0001,t+Math.max(at,d*.6),d*.25);out.connect(g);g.connect(MB);if(wet){const w=AC.createGain();w.gain.value=wet;g.connect(w);w.connect(MD);}o.start(t);o.stop(t+d+1.2);}
function hit(t,v,lo){const o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(lo?110:180,t);o.frequency.exponentialRampToValueAtTime(lo?40:90,t+.2);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.32);o.connect(g);g.connect(MB);o.start(t);o.stop(t+.35);}
function hiss(t,v,d=.12,f=6000){const n=Math.ceil(AC.sampleRate*d),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=AC.createBufferSource(),h=AC.createBiquadFilter(),g=AC.createGain();h.type='highpass';h.frequency.value=f;g.gain.value=v;s.buffer=b;s.connect(h);h.connect(g);g.connect(MB);s.start(t);}
function moodNow(){if(G.hub)return 'hub';if(P.head[1]>ORB-700)return 'space';return G.heat>.5?'war':'peace';}
function music(dt){const foes=[...G.units.values()].filter(u=>u.foe&&u.k&&dist(u.p,P.head)<42).length;G.heat=mix(G.heat||0,now()-G.hurtAt<8||foes>1||frontNear(60)?1:0,1-Math.exp(-dt*.5));
  if(!AC||AC.state!=='running')return;musicBus();const t=AC.currentTime;MB.gain.setTargetAtTime(SET.music*.9,t,.4);if(!SET.music)return;if(mT<t-.5)mT=t+.15;
  while(mT<t+.3){const M0=MOODS[mMood],per=8*M0.bars;if(mStep%per===0){const m=moodNow();if(m!==mMood){mMood=m;mStep=0;}}
    const M=MOODS[mMood],e=60/M.bpm/2,bar=Math.floor(mStep/(8*M.bars)),ch=M.prog[bar%4],s=mStep%(8*M.bars),v=.075;
    if(s===0){const L=e*8*M.bars;ch.forEach((m,i)=>{note(MF(m+12*(mMood==='war'?0:i?0:0)),mT,L*.95,v*(i?.35:.5),M.pad,mMood==='space'?2:.6,mMood==='space'?.7:.35,mMood==='war'?900:1800);note(MF(m)*1.005,mT,L*.95,v*.18,'sine',1.2,.5);});note(MF(ch[0]-12),mT,e*3,v*.9,'sine',.02,0);}
    if(mMood!=='space'&&s===4)note(MF(ch[0]-12),mT,e*3,v*.6,'sine',.02,0);
    if(M.drum){if(s===0||s===3||s===4)hit(mT,v*(s?1.6:2.4),true);if(s===2||s===6)hiss(mT,v*.9,.14,2500);hiss(mT,v*.25,.04,7000);if(s===7&&bar%2)hit(mT,v*1.4,false);}
    else if(mMood==='peace'&&s%2===0)hiss(mT,v*.05,.03,8000);
    if(mMood==='hub'&&s%2===0)note(MF(ch[(s/2)%ch.length]+12),mT,e*1.6,v*.38,'triangle',.005,.45,2400);
    if(mMood==='space'&&s%2===1)note(MF(ch[(s>>1)%ch.length]+24),mT,e*2.5,v*.22,'sine',.01,.85);
    if(Math.random()<M.mel&&(s%2===0||Math.random()<.4)){mNote=clamp(mNote+[-2,-1,-1,1,1,2,0][Math.floor(Math.random()*7)],0,M.scale.length-1);const d=e*(Math.random()<.3?3:Math.random()<.5?2:1);note(MF(M.scale[mNote]),mT,d,v*(mMood==='war'?.22:.42),M.lead,.03,.5,mMood==='war'?1600:0);}
    mT+=e;mStep++;}}
