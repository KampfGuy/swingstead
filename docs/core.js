'use strict';
// ---------- math ----------
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(a[0],a[1],a[2]), dist=(a,b)=>len(sub(a,b));
const norm=a=>{const l=len(a)||1;return mul(a,1/l);}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,t)=>a+(b-a)*t, lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)], clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angDiff=(a,b)=>{let d=(a-b)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d;};
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qrot=(q,v)=>{const u=[q[0],q[1],q[2]],t=mul(cross(u,v),2);return add(add(v,mul(t,q[3])),cross(u,t));};
const qYaw=a=>[0,Math.sin(a/2),0,Math.cos(a/2)], qPitch=a=>[Math.sin(a/2),0,0,Math.cos(a/2)], qRoll=a=>[0,0,Math.sin(a/2),Math.cos(a/2)];
const rotY=(v,a)=>{const c=Math.cos(a),s=Math.sin(a);return [v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c];};
const mmul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;};
const trs=(t,q=[0,0,0,1],s=1)=>{const S=typeof s==='number'?[s,s,s]:s,x=mul(qrot(q,[1,0,0]),S[0]),y=mul(qrot(q,[0,1,0]),S[1]),z=mul(qrot(q,[0,0,1]),S[2]);
  return new Float32Array([...x,0,...y,0,...z,0,...t,1]);};
const invRigid=m=>{const t=[m[12],m[13],m[14]],x=[m[0],m[1],m[2]],y=[m[4],m[5],m[6]],z=[m[8],m[9],m[10]];
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,t),-dot(y,t),-dot(z,t),1]);};
const persp=(f,a,n,r)=>{const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]);};
const hex=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];
// a stretched shape whose Y axis runs from a to b
const beam=(a,b,r)=>{const d=sub(b,a),l=len(d)||.001,y=mul(d,1/l),h=Math.abs(y[1])>.95?[1,0,0]:[0,1,0],x=norm(cross(y,h)),z=cross(x,y),m=lerp(a,b,.5);
  return new Float32Array([...mul(x,r*2),0,...mul(y,l),0,...mul(z,r*2),0,...m,1]);};

// ---------- WebGL ----------
const canvas=document.getElementById('view');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,xrCompatible:true,powerPreference:'high-performance'});
if(!gl)document.getElementById('err').textContent='This browser has no WebGL2, so the game cannot run here.';
function program(vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(h);
  if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);}return {p,u};}
// The last step of every picture: a little more contrast and colour.
const GRADE=`vec3 grade(vec3 c){float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,1.16),0.);vec3 x=min(c,1.);c=mix(c,x*x*(3.-2.*x),.3);vec3 h=max(c-.72,0.);return min(c,.72)+.28*(1.-exp(-h/.28));}
`;
// aC.a carries the material: 1 is plain, 0 glows, and 254/255 down to 241/255 are materials 1 to 14 (see MAT in world.js).
const LIT=program(`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in float aL;
uniform mat4 uVP,uM,uSM;uniform float uTime;out vec3 vW,vL,vN,vF,vS;out vec4 vC;out float vLa;flat out float vMt;
void main(){float k=floor((1.-aC.a)*255.+.5);vMt=k>100.?0.:k;vec4 w=uM*vec4(aP,1.);if(k>13.5&&k<14.5)w.xz+=vec2(sin(uTime*1.7+w.x*.6+w.z*.3),cos(uTime*1.3+w.z*.7))*.07;
 vW=w.xyz;vL=aP;vF=aN;vN=mat3(uM)*aN;vC=vec4(aC.rgb,k>100.?0.:1.);vLa=aL;vS=(uSM*vec4(w.xyz+normalize(vN)*.08,1.)).xyz*.5+.5;gl_Position=uVP*w;}`,
`in vec3 vW,vL,vN,vF,vS;in vec4 vC;in float vLa;flat in float vMt;uniform vec4 uT;uniform float uG,uB,uTime,uFar,uLamp,uSho,uTex;uniform vec3 uEye,uFog,uAmb,uDir,uDirC;uniform highp sampler2DShadow uSh;out vec4 o;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
`+GRADE+`
float shade(){if(uSho<.01)return 1.;vec3 p=vS;vec2 e=abs(p.xy-.5);float m=max(e.x,e.y);if(m>.49||p.z>1.)return 1.;float s=0.;for(int i=0;i<4;i++)s+=texture(uSh,vec3(p.xy+vec2(float(i&1)-.5,float(i>>1)-.5)*.0009,p.z-.0009));return mix(1.,s*.25,uSho*(1.-smoothstep(.38,.49,m)));}
// Sixteen little squares across each block, drawn by rule instead of from pictures.
vec3 skin(vec3 c,vec2 uv,vec3 q,float s,float fa){float m=vMt;vec2 f=fract(uv),x=floor(uv*16.),t=floor(f*16.);float r=h3(vec3(x,s)),b=h3(vec3(floor(uv*8.),s+9.)),k=1.;
 if(m<1.5){k=.88+.16*r+.08*b;if(q.y<.5&&t.y>10.+3.*h3(vec3(x.x,3.,s)))c=vec3(.247,.655,.588);}
 else if(m<2.5){k=.84+.24*r;if(b>.9)k*=1.16;}
 else if(m<3.5){k=.86+.14*b+.1*r;float l=mod(t.y+floor(h3(vec3(floor(uv.x*2.),floor(uv.y),s))*8.),8.);if(l<1.)k*=.8;else if(l<2.)k*=1.08;}
 else if(m<4.5)k=.94+.09*r+.03*sin(uv.y*19.+sin(uv.x*5.)*1.5);
 else if(m<5.5)k=.78+.36*h3(vec3(x.x,floor(uv.y*3.),s))+.08*r;
 else if(m<6.5){k=.74+.4*r;if(b>.8)k*=1.12;}
 else if(m<7.5){float w=floor(f.y*4.),e=fract(f.y*4.);k=.9+.16*h3(vec3(w,floor(uv.x),floor(uv.y)+s))+.07*h3(vec3(floor(uv.x*4.),x.y,s));if(e<.2)k*=.68;if(abs(t.x-floor(h3(vec3(w,floor(uv)))*15.))<.5)k*=.82;}
 else if(m<8.5){vec2 d=min(t,15.-t);k=.96+.06*r;if(min(d.x,d.y)<.5)k*=.74;else if(d.x>.5&&d.x<2.5&&d.y>.5&&d.y<2.5)k*=1.22;}
 else if(m<9.5){float w=floor(f.y*4.),e=fract(f.y*4.),g=fract(f.x*2.+mod(w,2.)*.5);k=.88+.2*h3(vec3(w,floor(uv.x*2.+mod(w,2.)*.5),floor(uv.y)+s));if(e<.25||g<.13)c=mix(c,vec3(.8,.74,.7),.55*fa);}
 else if(m<10.5)k=.93+.07*mod(t.x+t.y,2.)+.05*b;
 else if(m<11.5){float d=f.x+f.y;k=.95+.12*step(.75,d)*step(d,.95)+.08*step(1.05,d)*step(d,1.12);vec2 e=min(t,15.-t);if(min(e.x,e.y)<.5)k*=.8;}
 else{float w=floor(f.y*2.),e=abs(fract(f.y*2.)-.5),g=abs(fract(f.x*1.+w*.5)-.5);k=.96+.08*mod(t.x+t.y,2.);k*=1.-.4*smoothstep(.3,.5,e)-.35*smoothstep(.4,.5,g);}
 return mix(c*.98,c*k,fa);}
void main(){vec3 n=normalize(vN),c=vC.rgb*uT.rgb;float a=uT.a,g=max(uG,1.-vC.a),d=distance(vW,uEye);
 if(uB>1.5){vec3 v=normalize(uEye-vW);vec2 p=vW.xz;float t=uTime,m=.07*cos((p.x+p.y)*.5+t*.6),k=exp(-d*.018);
  n=normalize(vec3((.10*cos(p.x*.9+t)+m+.06*cos(p.x*2.7-t*1.7+p.y)+.03*cos(p.x*6.1+t*2.3-p.y*3.))*k,1.,(.10*cos(p.y*1.1-t*.8)+m+.06*cos(p.y*2.3+t*1.4-p.x)+.03*cos(p.y*5.7-t*2.1+p.x*2.))*k));
  float f=pow(1.-max(dot(n,v),0.),4.),s=pow(max(dot(reflect(-uDir,n),v),0.),140.),h=shade();c*=uAmb*1.2+uDirC*max(dot(n,uDir),0.)*h;c+=vec3(.05,.16,.17)*smoothstep(.12,.26,n.x+n.z)*k;c=mix(c,uFog,f*.75)+uDirC*s*1.9*h;a=mix(.72,.97,f);}
 else{if(uB>.5&&vMt>.5&&vMt<12.5){vec3 q=abs(vF);float fa=uTex*max(0.,1.12*exp(-d*.034)-.12);vec2 uv=q.y>.5?vL.xz:(q.x>.5?vL.zy:vL.xy);c*=.95+.1*h3(floor(vL-vF*.5));if(fa>0.)c=skin(c,uv,q,dot(vF,vec3(3.,5.,7.))+floor(dot(vL,q)+.01),fa);vec2 f=abs(fract(uv)-.5);c*=1.-.07*fa*smoothstep(.46,.5,max(f.x,f.y));}
  float l=max(dot(n,uDir),0.);if(l>0.)l*=shade();vec3 li=uAmb*(.84+.22*n.y)+uDirC*l*1.12+vec3(1.,.64,.32)*vLa*uLamp;c*=mix(li,vec3(1.25),g);}
 c=grade(mix(c,uFog,smoothstep(uFar*.38,uFar*.92,d)));o=vec4(c,a);}`);
const SKY=program(`layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec3 uEye;out vec3 vD;void main(){vD=aP;vec4 p=uVP*vec4(uEye+aP*100.,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}`,
`in vec3 vD;uniform vec3 uFog,uTop,uSun;uniform float uNight,uTime,uSp;out vec4 o;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h3(vec3(i,1.)),h3(vec3(i+vec2(1,0),1.)),f.x),mix(h3(vec3(i+vec2(0,1),1.)),h3(vec3(i+vec2(1,1),1.)),f.x),f.y);}
`+GRADE+`
void main(){vec3 d=normalize(vD);float y=max(d.y,0.),q=1.-y,s=dot(d,uSun);vec3 c=mix(uFog,uTop,1.-q*q*q);
 c+=vec3(1.,.72,.42)*(pow(max(s,0.),20.)*.25+smoothstep(.9975,.9985,s)*.9)*(1.-uNight);c=mix(c,vec3(.94,.93,1.),smoothstep(.9986,.9991,-s)*uNight);
 vec3 k=d*85.,w=floor(k);float h=h3(w);if(h>.984)c+=uNight*smoothstep(.3,0.,length(fract(k)-.5))*max(smoothstep(.02,.3,y),uSp)*(.65+.35*sin(uTime*2.+h*9000.));
 if(d.y>.03){vec2 p=d.xz/(d.y+.14)*1.5+uTime*.008;float m=ns(p)*.65+ns(p*2.3+7.)*.35;m=smoothstep(.52,.8,m)*smoothstep(.03,.22,d.y)*.6*(1.-uSp);c=mix(c,mix(min(uFog*1.1+.08,vec3(1.)),vec3(.25,.24,.42),uNight),m);}
 o=vec4(grade(c),1.);}`);
const TEX=program(`layout(location=0)in vec3 aP;uniform mat4 uVP,uM;out vec2 vU;void main(){vU=vec2(aP.x+.5,.5-aP.y);gl_Position=uVP*uM*vec4(aP,1.);}`,
`in vec2 vU;uniform sampler2D uS;uniform float uA;out vec4 o;void main(){o=texture(uS,vU);o.a*=uA;if(o.a<.02)discard;}`);

// ---------- sun and moon shadows: the scene near the player, drawn once from the light ----------
const DEPTH=program(`layout(location=0)in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`,`void main(){}`),SHM={n:2048,on:0,m:new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])};
{SHM.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SHM.tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHM.n,SHM.n);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 SHM.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,SHM.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,SHM.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)SHM.bad=true;gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
function shadowPass(env,eye){const z=env.dir,k=ss(.05,.22,z[1]);SHM.on=0;if(!env.shadow||SHM.bad||k<=0)return;const R=46,D=100,x=norm(cross([0,1,0],z)),y=cross(z,x),q=2*R/SHM.n,sn=v=>Math.round(v/q)*q,cx=sn(dot(x,eye)),cy=sn(dot(y,eye)),cz=dot(z,eye),near=(p,r)=>Math.abs(dot(x,p)-cx)<R+r&&Math.abs(dot(y,p)-cy)<R+r;
 const m=SHM.m=new Float32Array([x[0]/R,y[0]/R,-z[0]/D,0,x[1]/R,y[1]/R,-z[1]/D,0,x[2]/R,y[2]/R,-z[2]/D,0,-cx/R,-cy/R,cz/D,1]);SHM.on=k;gl.bindFramebuffer(gl.FRAMEBUFFER,SHM.fb);gl.viewport(0,0,SHM.n,SHM.n);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);gl.useProgram(DEPTH.p);gl.uniformMatrix4fv(DEPTH.u.uVP,false,m);
 for(const i of solid){if(i.alpha<1||!i.mesh.n||i.block>1)continue;const b=i.mesh.box;if(b?!near(b.c,b.r):!near([i.m[12],i.m[13],i.m[14]],6))continue;gl.uniformMatrix4fv(DEPTH.u.uM,false,i.m);gl.bindVertexArray(i.mesh.vao);gl.drawElements(gl.TRIANGLES,i.mesh.n,gl.UNSIGNED_INT,0);}gl.disable(gl.POLYGON_OFFSET_FILL);}

class Builder{constructor(){this.v=[];this.i=[];this.n=0;}
  vert(p,n,c,e){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],e<0?1+e/255:e?0:1);return this.n++;}
  quad(o,u,v,n,c,e){const a=this.vert(o,n,c,e);this.vert(add(o,u),n,c,e);this.vert(add(add(o,u),v),n,c,e);this.vert(add(o,v),n,c,e);this.i.push(a,a+1,a+2,a,a+2,a+3);}
  done(){const n=this.n,b=new ArrayBuffer(n*20),f=new Float32Array(b),s=new Int8Array(b),u=new Uint8Array(b),v=this.v;
    for(let k=0;k<n;k++){const q=k*10,w=k*5,y=k*20;f[w]=v[q];f[w+1]=v[q+1];f[w+2]=v[q+2];for(let j=0;j<3;j++){s[y+12+j]=Math.round(v[q+3+j]*127);}for(let j=0;j<4;j++)u[y+16+j]=Math.round(clamp(v[q+6+j],0,1)*255);}
    const m=upload(b,new Uint32Array(this.i));if(n<200)m.src=this;return m;}}
function upload(b,ix){const m={n:ix.length,vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer()};gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bufferData(gl.ARRAY_BUFFER,b,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,20,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,20,16);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.BYTE,true,20,15);
    gl.bindVertexArray(null);return m;}
const freeMesh=m=>{if(m){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.vb);gl.deleteBuffer(m.ib);}};

// faces: u x v = normal; m is the axis along which equal neighbours merge
const FACES=[{n:[1,0,0],u:1,v:2,m:2},{n:[-1,0,0],u:2,v:1,m:2},{n:[0,1,0],u:2,v:0,m:0},{n:[0,-1,0],u:0,v:2,m:0},{n:[0,0,1],u:0,v:1,m:0},{n:[0,0,-1],u:1,v:0,m:0}];
function meshVox(get,lo,hi,color){const B=new Builder(),p=[0,0,0];
  for(const F of FACES){const m=F.m,ax=[0,1,2].filter(a=>a!==m),[a,b]=ax,n=F.n,na=n.findIndex(x=>x);
    for(p[a]=lo[a];p[a]<hi[a];p[a]++)for(p[b]=lo[b];p[b]<hi[b];p[b]++){let id=0,st=0;
      for(let i=lo[m];i<=hi[m];i++){p[m]=i;let t=0;if(i<hi[m]){t=get(p[0],p[1],p[2]);if(t&&get(p[0]+n[0],p[1]+n[1],p[2]+n[2]))t=0;}
        if(t!==id){if(id){const o=p.slice(),u=[0,0,0],v=[0,0,0];o[m]=st;if(n[na]>0)o[na]++;u[F.u]=F.u===m?i-st:1;v[F.v]=F.v===m?i-st:1;const k=color(id,n);B.quad(o,u,v,n,k,k[3]);}id=t;st=i;}}}}
  return B.done();}

const SHAPE={};
{const W=[1,1,1];let b=new Builder();
  for(const F of FACES){const o=F.n.map((x,i)=>x>0?.5:-.5),u=[0,0,0],v=[0,0,0];u[F.u]=1;v[F.v]=1;b.quad(o,u,v,F.n,W);}SHAPE.cube=b.done();
  b=new Builder();const A=12,R=8,ring=(r,i)=>{const t=Math.PI*r/R,f=2*Math.PI*i/A;return [Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f)];};
  for(let r=0;r<=R;r++)for(let i=0;i<=A;i++){const n=ring(r,i);b.vert(mul(n,.5),n,W);}
  for(let r=0;r<R;r++)for(let i=0;i<A;i++){const q=r*(A+1)+i;b.i.push(q,q+1,q+A+1,q+1,q+A+2,q+A+1);}SHAPE.ball=b.done();
  {const b2=new Builder(),a=8,r=5;for(let j=0;j<=r;j++)for(let i=0;i<=a;i++){const t=Math.PI*j/r,f=2*Math.PI*i/a,n=[Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f)];b2.vert(mul(n,.5),n,W);}for(let j=0;j<r;j++)for(let i=0;i<a;i++){const q=j*(a+1)+i;b2.i.push(q,q+1,q+a+1,q+1,q+a+2,q+a+1);}SHAPE.ball2=b2.done();}
  for(const [name,top] of [['tube',.5],['cone',.02]]){b=new Builder();for(let i=0;i<10;i++){const a=i/10*6.28319,c=(i+1)/10*6.28319,P=(t,r,y)=>[Math.cos(t)*r,y,Math.sin(t)*r],na=[Math.cos(a),name==='cone'?.45:0,Math.sin(a)],nc=[Math.cos(c),name==='cone'?.45:0,Math.sin(c)];
      const k=b.vert(P(a,.5,-.5),na,W);b.vert(P(a,top,.5),na,W);b.vert(P(c,top,.5),nc,W);b.vert(P(c,.5,-.5),nc,W);b.i.push(k,k+1,k+2,k,k+2,k+3);
      for(const [y,r,s] of [[.5,top,1],[-.5,.5,-1]]){const q=b.vert([0,y,0],[0,s,0],W);b.vert(P(a,r,y),[0,s,0],W);b.vert(P(c,r,y),[0,s,0],W);s>0?b.i.push(q,q+2,q+1):b.i.push(q,q+1,q+2);}}
    SHAPE[name]=b.done();}
  b=new Builder();b.quad([-.5,-.5,0],[1,0,0],[0,1,0],[0,0,1],W);SHAPE.quad=b.done();
  b=new Builder();b.quad([-700,0,-700],[0,0,3450],[3450,0,0],[0,1,0],W);SHAPE.sea=b.done();}

// ---------- textures from 2D canvases ----------
function makeTex(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const t=gl.createTexture();return {c,g:c.getContext('2d'),t,up(){gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}};}
const labels=new Map();
function label(text){let l=labels.get(text);if(l)return l;if(labels.size>80){const [k,o]=labels.entries().next().value;gl.deleteTexture(o.t);labels.delete(k);}
  l=makeTex(512,96);const g=l.g;g.font='600 48px system-ui,sans-serif';const w=Math.min(500,g.measureText(text).width+48);g.fillStyle='rgba(24,18,43,.78)';g.beginPath();g.roundRect(256-w/2,10,w,76,24);g.fill();g.fillStyle='#fff6e6';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50,460);l.up();labels.set(text,l);return l;}

// ---------- scene list, drawn once per eye ----------
let solid=[],texd=[];
const put=(mesh,m,tint=[1,1,1],glow=0,block=0,alpha=1)=>solid.push({mesh,m,tint,glow,block,alpha});
const putTex=(tex,m,top,a=1)=>texd.push({tex,m,top,a});
function render(views,fb,env){
  shadowPass(env,views[0].eye);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);const s=env.fog;gl.clearColor(s[0],s[1],s[2],1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const clear=solid.filter(i=>i.alpha<1);
  for(const v of views){gl.viewport(v.x,v.y,v.w,v.h);const VP=mmul(v.proj,v.view),pl=[];
    for(let i=0;i<3;i++)for(const sg of [1,-1]){const p=[0,1,2,3].map(c=>VP[c*4+3]+sg*VP[c*4+i]),l=Math.hypot(p[0],p[1],p[2]);pl.push(p.map(x=>x/l));}
    const U=LIT.u;gl.useProgram(LIT.p);gl.uniformMatrix4fv(U.uVP,false,VP);gl.uniform3fv(U.uEye,v.eye);gl.uniform3fv(U.uFog,s);gl.uniform1f(U.uTime,env.time%1000);gl.uniform1f(U.uFar,env.far);gl.uniform1f(U.uLamp,env.lamp);gl.uniform3fv(U.uAmb,env.amb);gl.uniform3fv(U.uDir,env.dir);gl.uniform3fv(U.uDirC,env.dirC);gl.uniform1f(U.uSho,SHM.on);gl.uniform1f(U.uTex,env.tex??1);gl.uniformMatrix4fv(U.uSM,false,SHM.m);gl.uniform1i(U.uSh,1);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,SHM.tex);gl.activeTexture(gl.TEXTURE0);
    const one=i=>{if(i.mesh.box){const b=i.mesh.box;for(const p of pl)if(dot(p,b.c)+p[3]<-b.r)return;}
      gl.uniformMatrix4fv(U.uM,false,i.m);gl.uniform4f(U.uT,i.tint[0],i.tint[1],i.tint[2],i.alpha);gl.uniform1f(U.uG,i.glow);gl.uniform1f(U.uB,i.block);gl.bindVertexArray(i.mesh.vao);gl.drawElements(gl.TRIANGLES,i.mesh.n,gl.UNSIGNED_INT,0);};
    gl.disable(gl.BLEND);for(const i of solid)if(i.alpha>=1&&i.mesh.n)one(i);
    gl.disable(gl.CULL_FACE);gl.depthFunc(gl.LEQUAL);{const K=SKY.u;gl.useProgram(SKY.p);gl.uniformMatrix4fv(K.uVP,false,VP);gl.uniform3fv(K.uEye,v.eye);gl.uniform3fv(K.uFog,s);gl.uniform3fv(K.uTop,env.top);gl.uniform3fv(K.uSun,env.sun);gl.uniform1f(K.uNight,env.night);gl.uniform1f(K.uTime,env.time%1000);gl.uniform1f(K.uSp,env.space||0);gl.bindVertexArray(SHAPE.ball.vao);gl.drawElements(gl.TRIANGLES,SHAPE.ball.n,gl.UNSIGNED_INT,0);gl.useProgram(LIT.p);}
    gl.enable(gl.BLEND);for(const i of clear)one(i);
    gl.useProgram(TEX.p);gl.uniformMatrix4fv(TEX.u.uVP,false,VP);gl.activeTexture(gl.TEXTURE0);gl.bindVertexArray(SHAPE.quad.vao);
    for(const top of [false,true]){if(top)gl.disable(gl.DEPTH_TEST);for(const i of texd)if(!!i.top===top){gl.bindTexture(gl.TEXTURE_2D,i.tex.t);gl.uniformMatrix4fv(TEX.u.uM,false,i.m);gl.uniform1f(TEX.u.uA,i.a);gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_INT,0);}}
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);}
  gl.bindVertexArray(null);}

// sky and light for a moment of the 12-minute day
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
function skyAt(T,far=130){const a=T/720*6.28318,sun=norm([Math.cos(a),Math.sin(a)*.95+.32,.42]),y=sun[1],day=ss(-.14,.3,y),gold=ss(-.3,.02,y)*(1-ss(.05,.5,y)),up=y>0,m3=(n,d,g)=>lerp(lerp(n,d,day),g,gold*.85),pw=ss(0,.14,Math.abs(y));
  return {time:T,far,sun,night:1-day,lamp:mix(1.15,.3,day),fog:m3([.17,.17,.36],[.93,.84,.80],[1,.64,.48]),top:m3([.05,.06,.17],[.36,.58,.85],[.40,.36,.64]),amb:m3([.38,.39,.60],[.62,.62,.70],[.60,.52,.62]),dir:up?sun:mul(sun,-1),dirC:mul(up?lerp([.58,.52,.42],[.66,.40,.24],gold):[.15,.17,.28],pw)};}

// ---------- sound ----------
let AC=null;
function snd(f0,f1,d,v=.12,type='triangle',noise=0){if(!AC)return;const t=AC.currentTime,g=AC.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);g.connect(MASTER);
  if(noise){const b=AC.createBuffer(1,Math.ceil(AC.sampleRate*d),AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;const s=AC.createBufferSource(),f=AC.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);s.buffer=b;s.connect(f);f.connect(g);s.start();}
  else{const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);o.connect(g);o.start();o.stop(t+d);}}
