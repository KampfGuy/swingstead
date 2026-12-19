'use strict';
// Voice chat and ambience. Voice goes through the game server; nothing is recorded.
// Packet to server:   [1, channel, codec, loudness, ...audio]
// Packet from server: [speaker id (4 bytes), channel, codec, loudness, ...audio]
const SET=Object.assign({turn:30,vig:true,hand:'both',vol:.8,voice:1,music:.8,gfx:'auto'},store.get('set',{})), saveSet=()=>store.set('set',SET);
const CH=['Nearby','Nation radio','Everyone'];
const VO={ready:false,live:false,opus:false,ch:0,level:0,talk:false,muted:new Set(),peers:new Map(),pre:[],hang:0,floor:.004,ts:0,sent:0};
const OPUS={codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:28000};
(async()=>{try{VO.opus=!!(window.AudioEncoder&&window.AudioDecoder&&(await AudioEncoder.isConfigSupported(OPUS)).supported&&(await AudioDecoder.isConfigSupported(OPUS)).supported);}catch{}})();

let MASTER=null,VBUS=null,AMB=null;
function startAudio(){if(AC){AC.resume();return;}AC=new AudioContext({sampleRate:48000,latencyHint:'interactive'});const c=AC.createDynamicsCompressor();c.connect(AC.destination);
  MASTER=AC.createGain();MASTER.gain.value=SET.vol;MASTER.connect(c);VBUS=AC.createGain();VBUS.gain.value=SET.voice*1.4;VBUS.connect(c);
  // wind, surf and engine beds, all synthesised
  const b=AC.createBuffer(1,AC.sampleRate*4,AC.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.97+(Math.random()*2-1)*.03;d[i]=l*6;}
  for(let i=0;i<4800;i++){const k=i/4800;d[i]=d[i]*k+d[d.length-4800+i]*(1-k);}
  const bed=(type,f,q)=>{const s=AC.createBufferSource(),g=AC.createGain(),w=AC.createBiquadFilter();s.buffer=b;s.loop=true;s.loopEnd=(d.length-4800)/AC.sampleRate;w.type=type;w.frequency.value=f;w.Q.value=q;g.gain.value=0;s.connect(w);w.connect(g);g.connect(MASTER);s.start(0,Math.random()*3);return {g,w};};
  const o=AC.createOscillator(),og=AC.createGain(),ow=AC.createBiquadFilter();o.type='sawtooth';o.frequency.value=40;ow.type='lowpass';ow.frequency.value=220;og.gain.value=0;o.connect(ow);ow.connect(og);og.connect(MASTER);o.start();
  AMB={wind:bed('bandpass',420,.6),sea:bed('lowpass',520,.3),o,og};}
function applyVolume(){saveSet();if(AC){MASTER.gain.setTargetAtTime(SET.vol,AC.currentTime,.05);VBUS.gain.setTargetAtTime(SET.voice*1.4,AC.currentTime,.05);}}
function ambience(){if(!AMB)return;const t=AC.currentTime,set=(p,v)=>p.setTargetAtTime(v,t,.35),h=P.head[1],e=P.ent,sp=e?Math.abs(e.spd||0):len(P.vel);
  set(AMB.wind.g.gain,clamp(.02+(h-16)*.003+sp*.012,.01,.3));set(AMB.wind.w.frequency,300+sp*35);set(AMB.sea.g.gain,clamp(.2-(h-SEA)*.014,.0,.2)*(.65+.35*Math.sin(now()*.55)));
  set(AMB.og.gain,e&&e.kind!=='artillery'?.02+Math.min(.05,sp*.004):0);set(AMB.o.frequency,32+sp*(e&&e.kind==='plane'?4:2));}

// ---------- microphone ----------
async function micOn(){startAudio();if(VO.ready){VO.live=true;VO.track.enabled=true;voiceUI();return true;}
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Voice needs the https address, or localhost on this PC.');
  let s;try{s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});}
  catch(e){throw Error(e.name==='NotFoundError'?'No microphone was found.':xr?'Leave VR and turn the microphone on from the first screen.':'The browser blocked the microphone. Allow it in the site settings.');}
  await AC.audioWorklet.addModule('mic.js');const src=AC.createMediaStreamSource(s),n=new AudioWorkletNode(AC,'mic'),z=AC.createGain();z.gain.value=0;src.connect(n);n.connect(z);z.connect(AC.destination);
  n.port.onmessage=e=>micFrame(e.data);VO.node=n;VO.src=src;VO.track=s.getAudioTracks()[0];VO.track.onended=()=>{VO.ready=VO.live=false;voiceUI();toast('The microphone was disconnected');};VO.ready=VO.live=true;voiceUI();return true;}
function micOff(){VO.live=VO.talk=false;VO.level=0;VO.pre=[];if(VO.track)VO.track.enabled=false;voiceUI();}
function micToggle(){if(VO.live){micOff();toast('Microphone muted');}else micOn().then(()=>toast('Microphone on: '+CH[VO.ch])).catch(e=>toast(e.message));}
// Only speech is sent: a gate that learns the room's background noise.
function micFrame(f){if(!VO.live)return;let s=0;for(let i=0;i<f.length;i++)s+=f[i]*f[i];const r=Math.sqrt(s/f.length);VO.floor=r<VO.floor?mix(VO.floor,r,.2):Math.min(.02,VO.floor*1.004);VO.level=Math.max(r,VO.level*.8);
  if(r>Math.max(.009,VO.floor*2.6))VO.hang=20;else VO.hang--;const was=VO.talk;VO.talk=VO.hang>0;if(!VO.talk){VO.pre.push(f);if(VO.pre.length>4)VO.pre.shift();return;}
  if(!G.joined||G.players.size<2){VO.pre=[];return;}if(!was){const p=VO.pre;VO.pre=[];p.forEach(encode);}encode(f);}
function packet(codec,bytes){if(!ws||ws.readyState!==1||ws.bufferedAmount>60000)return;const b=new Uint8Array(4+bytes.length);b[0]=1;b[1]=VO.ch;b[2]=codec;b[3]=clamp(Math.round(VO.level*900),0,255);b.set(bytes,4);ws.send(b);VO.sent++;}
function encode(f){const all=VO.opus&&[...G.players.values()].every(p=>p.opus);
  if(all){if(!VO.enc||VO.enc.state==='closed'){VO.enc=new AudioEncoder({output:c=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);packet(1,b);},error:()=>{VO.opus=false;}});VO.enc.configure(OPUS);}
    const a=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:960,numberOfChannels:1,timestamp:VO.ts,data:f});VO.ts+=20000;VO.enc.encode(a);a.close();}
  else{const o=new Uint8Array(320);for(let i=0;i<320;i++)o[i]=muEnc((f[i*3]+f[i*3+1]+f[i*3+2])/3);packet(0,o);}}
const muEnc=x=>{const s=x<0?128:0,m=Math.log1p(255*Math.min(1,Math.abs(x)))/Math.log(256);return s|Math.round(m*127);}, muDec=b=>{const v=(Math.pow(256,(b&127)/127)-1)/255;return b&128?-v:v;};

// ---------- playback ----------
function peer(id){let p=VO.peers.get(id);if(p)return p;const near=AC.createGain(),pan=AC.createPanner(),radio=AC.createGain(),bp=AC.createBiquadFilter(),flat=AC.createGain();
  pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=3;pan.maxDistance=60;pan.rolloffFactor=1.2;bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=.6;radio.gain.value=.9;flat.gain.value=.8;
  near.connect(pan);pan.connect(VBUS);radio.connect(bp);bp.connect(VBUS);flat.connect(VBUS);p={to:[near,radio,flat],near,pan,radio,flat,bp,next:0,lead:.07,mouth:0,ch:0,got:0,ts:0};
  VO.peers.set(id,p);return p;}
function dropPeer(id){const p=VO.peers.get(id);if(!p)return;VO.peers.delete(id);try{p.dec?.close();}catch{}for(const n of [p.near,p.pan,p.radio,p.flat,p.bp])n.disconnect();}
function voiceIn(buf){if(!AC||buf.byteLength<8)return;const u=new Uint8Array(buf),id=new DataView(buf).getUint32(0,true),ch=u[4],pl=G.players.get(id);if(!pl||ch>2||VO.muted.has(pl.name))return;const p=peer(id),data=u.slice(7);p.mouth=Math.max(p.mouth,u[6]/255);p.ch=ch;p.at=now();
  if(u[5]===1){if(!window.AudioDecoder)return;if(!p.dec||p.dec.state==='closed'){p.dec=new AudioDecoder({output:a=>{const f=new Float32Array(a.numberOfFrames);a.copyTo(f,{planeIndex:0,format:'f32-planar'});const r=a.sampleRate;a.close();play(p,f,r);},error:()=>{}});p.dec.configure({codec:'opus',sampleRate:48000,numberOfChannels:1});}
    p.dec.decode(new EncodedAudioChunk({type:'key',timestamp:p.ts+=20000,data}));}
  else play(p,Float32Array.from(data,muDec),16000);}
// Small jitter buffer: starts 70 ms behind and grows when the network stutters.
function play(p,f,rate){const sr=AC.sampleRate,t=AC.currentTime;if(p.next<t+.005){if(p.next&&t-p.next<.25)p.lead=Math.min(.25,p.lead+.03);else p.lead=Math.max(.07,p.lead*.97);p.next=Math.ceil((t+p.lead)*sr)/sr;for(let i=0;i<240&&i<f.length;i++)f[i]*=i/240;}
  if(p.next>t+p.lead+.28)p.skip=true;if(p.skip){if(p.next>t+p.lead)return;p.skip=false;} // a burst arrived: drop the excess so talk never lags behind
  const b=AC.createBuffer(1,f.length,rate);b.copyToChannel(f,0);const s=AC.createBufferSource();s.buffer=b;s.connect(p.to[p.ch]);s.start(p.next);p.next=Math.round((p.next+f.length/rate)*sr)/sr;p.got++;}
function updateVoice(dt){if(!AC)return;const L=AC.listener,f=qrot(P.headQ,[0,0,-1]),u=qrot(P.headQ,[0,1,0]),h=P.head,t=AC.currentTime;
  if(L.positionX){const s=(p,v)=>p.setTargetAtTime(v,t,.02);s(L.positionX,h[0]);s(L.positionY,h[1]);s(L.positionZ,h[2]);s(L.forwardX,f[0]);s(L.forwardY,f[1]);s(L.forwardZ,f[2]);s(L.upX,u[0]);s(L.upY,u[1]);s(L.upZ,u[2]);}else{L.setPosition(...h);L.setOrientation(...f,...u);}
  for(const [id,p] of VO.peers){p.mouth*=Math.exp(-9*dt);const o=G.players.get(id);if(o?.s){const q=p.pan;if(q.positionX){q.positionX.setTargetAtTime(o.s[0],t,.03);q.positionY.setTargetAtTime(o.s[1],t,.03);q.positionZ.setTargetAtTime(o.s[2],t,.03);}else q.setPosition(o.s[0],o.s[1],o.s[2]);}}
  ambience();}
const mouthOf=id=>VO.peers.get(id)?.mouth||0;
function voiceUI(){const b=document.getElementById('mic');if(b){b.textContent=VO.live?'Microphone is on (press to mute)':'Turn on voice chat';b.setAttribute('aria-pressed',VO.live);}if(typeof M!=='undefined')M.dirty=true;}
