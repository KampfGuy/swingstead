'use strict';
// Public lobby reset: players vote, and once more than half agree the world starts over with fresh land.
// Everyone drops to the lobby, every saved copy of the world is replaced, and everyone comes back to the new one.

// =============== host ===============
{const W=World.prototype,wrap=(k,fn)=>{const b=W[k];W[k]=function(...a){return fn.call(this,b,...a);};};
  W.cReset=function(){const need=Math.floor(this.c.length/2)+1;this.cast({t:'resetv',n:(this.rv||new Map()).size,need,mine:0});};
  wrap('msg',function(b,c,m){if(m.t!=='reset')return b.call(this,c,m);
    if(!this.pub)return this.say(c,'Only public lobbies can be reset by vote.');if((this.rsAt||0)>Date.now())return this.say(c,'This world was just reset. Wait a minute.');
    this.rv=this.rv||new Map();const t=Date.now();for(const [u,at] of this.rv)if(t-at>120000||!this.c.some(p=>p.u===u))this.rv.delete(u);
    if(this.rv.has(c.u)){this.rv.delete(c.u);this.cast({t:'say',msg:c.name+' took back their reset vote.'});}else{this.rv.set(c.u,t);this.cast({t:'say',msg:`${c.name} voted to reset this world.`});}
    const need=Math.floor(this.c.length/2)+1;this.cReset();
    if(this.rv.size>=need){this.rv.clear();this.rsAt=Date.now()+60000;this.cast({t:'reset',seed:1+Math.floor(Math.random()*999999)});}});
  wrap('leave',function(b,c){b.call(this,c);if(this.rv?.delete(c.u))this.cReset();});}

// =============== client ===============
G.rv=null;
NET.resetv=m=>{G.rv=m;M.dirty=true;};
NET.reset=m=>{const room=G.room,host=me()?.host;toast('The world is starting over. Back in a moment...');G.rv=null;
  setTimeout(()=>{enterHub();C.msg='Making the new world...';C.dirty=true;
    setTimeout(async()=>{await Worlds.put(room,{seed:m.seed});joinPublic(room);},host?1500:4500+Math.random()*1500);},800);};
