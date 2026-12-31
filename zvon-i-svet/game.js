/* Звон и Свет: логика игры. Уровни в levels.js, картинка в world3d.js, post.js, particles.js, materials.js */
(function(){
'use strict';
const $=i=>document.getElementById(i),TAU=Math.PI*2;
const APP=!!window.ZS_APP; /* отдельное приложение, без Claude */
const DROID=window.ZSAndroid||null; /* внутри APK: мост к телефону */
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k;
const rnd=s=>{const x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)};

/* ---------- сохранение ---------- */
let save={v:2,open:1,best:Array(9).fill(0),snd:1,m:'duo'};
try{const s=JSON.parse(localStorage.getItem('zvon-svet')||'{}');
  /* раньше глав было четыре: переносим открытые главы и ноты на новые места */
  if(Array.isArray(s.best)&&!s.v){const b=Array(9).fill(0);[0,2,4,8].forEach((n,i)=>b[n]=s.best[i]||0);s.best=b;s.open=[1,1,3,5,9][s.open]||1;s.v=2}
  Object.assign(save,s)}catch(e){}
const store=()=>{try{localStorage.setItem('zvon-svet',JSON.stringify(save))}catch(e){}};

/* ---------- звук: всё синтезируется на лету ---------- */
let ac,master,mus;const SC=[0,2,4,7,9];
const hz=n=>220*2**(n/12);
function audio(){
  if(ac){ac.state==='suspended'&&ac.resume().catch(()=>{});return}
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
  ac=new A();master=ac.createGain();master.gain.value=save.snd?.8:0;
  const cp=ac.createDynamicsCompressor();master.connect(cp);cp.connect(ac.destination);
  mus=ac.createGain();mus.gain.value=.5;mus.connect(master);nextBeat=ac.currentTime+.1;
}
function tone(f,d,o={}){
  if(!ac||!save.snd)return;const t=o.at||ac.currentTime,g=ac.createGain(),s=ac.createOscillator();
  s.type=o.w||'sine';s.frequency.setValueAtTime(f,t);if(o.to)s.frequency.exponentialRampToValueAtTime(o.to,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(o.v||.15,t+(o.a||.008));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  s.connect(g);g.connect(o.m?mus:master);s.start(t);s.stop(t+d+.05);
}
function hiss(d,f,v){
  if(!ac||!save.snd)return;const n=ac.sampleRate*d|0,b=ac.createBuffer(1,n,ac.sampleRate),q=b.getChannelData(0);
  for(let i=0;i<n;i++)q[i]=(Math.random()*2-1)*(1-i/n);
  const s=ac.createBufferSource(),l=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;l.type='bandpass';l.frequency.value=f;g.gain.value=v;s.connect(l);l.connect(g);g.connect(master);s.start();
}
const root=()=>[0,-5,2,-3,3][L?L.th:0]||0;
const sfx={
  bell(){const f=hz(root()+7);[[1,.26,1.9],[2.01,.13,1.3],[2.76,.09,.9],[5.4,.05,.4]].forEach(([k,v,d])=>tone(f*k,d,{v}))},
  jump(a){tone(a?250:420,.16,{to:a?380:700,v:.09,w:'triangle'})},
  boost(){tone(300,.4,{to:1200,v:.13,w:'triangle'})},
  light(on){tone(on?660:880,.3,{to:on?990:520,v:.07})},
  note(n){tone(hz(root()+12+SC[n%5]+12*(n/5|0)%24),.5,{v:.12,w:'triangle'})},
  open(){[0,4,7].forEach((n,i)=>tone(hz(root()+n),.4,{at:ac&&ac.currentTime+i*.07,v:.09,w:'triangle'}))},
  crack(){hiss(.35,2600,.35);[9,14,19].forEach((n,i)=>tone(hz(24+n),.3,{at:ac&&ac.currentTime+i*.04,v:.05}))},
  pop(){hiss(.2,700,.3);tone(500,.25,{to:120,v:.12})},
  die(){tone(360,.5,{to:90,v:.13,w:'triangle'})},
  hit(){hiss(.5,240,.6);sfx.bell()},
  save(){[7,12].forEach((n,i)=>tone(hz(root()+n),.6,{at:ac&&ac.currentTime+i*.12,v:.08}))},
  win(){[0,4,7,12,16].forEach((n,i)=>tone(hz(root()+n),.9,{at:ac&&ac.currentTime+i*.13,v:.11,w:'triangle'}))}
};
let nextBeat=0,beat=0;const PROG=[[0,-3,-5,-7],[0,-4,-7,-2],[0,5,-3,2],[0,-2,-5,-4],[0,5,7,5]];
setInterval(()=>{
  if(!ac||!save.snd||document.hidden)return;if(nextBeat<ac.currentTime)nextBeat=ac.currentTime+.05;
  while(nextBeat<ac.currentTime+.3){
    const boss=L&&L.boss&&L.boss.on&&L.boss.hp>0,sp=boss?.2:L&&L.mini?.21:.31,ch=PROG[L?L.th:0][(beat>>4)%4]+root();
    if(beat%16===0)[0,7,12].forEach(n=>tone(hz(ch+n-12),sp*17,{at:nextBeat,a:sp*5,v:.045,w:'triangle',m:1}));
    if(beat%(boss?4:8)===0)tone(hz(ch-24),sp*5,{at:nextBeat,v:.13,m:1});
    if(rnd(beat*3.1)<(boss?.75:.5)){const n=SC[rnd(beat%32*7+(beat>>6))*5|0]+(rnd(beat*1.7)<.4?24:12);tone(hz(root()+n),.9,{at:nextBeat,v:.05,m:1})}
    if(P[0]&&P[0].shine&&beat%2===0)tone(hz(root()+24+SC[(beat>>1)%5]),.5,{at:nextBeat,v:.022,m:1});
    nextBeat+=sp;beat++;
  }
},90);

/* ---------- состояние ---------- */
let L=null,P=[],time=0,sig={},boxes=[];
const G={state:'title',mode:'duo',act:0,follow:false,ch:0,got:new Set(),talk:null,hint:'',cp:0};
const cam={x:0,y:0,z:0,yaw:0,pitch:.5,dist:13,uy:0,up:0,sh:0,snap:true};
/* частицы и удары передаются видеокарте: игра только складывает заявки */
const fx=[];const puff=(x,y,z,n,type,c,sp=3,up=0)=>{if(fx.length<40)fx.push({x,y,z,n,type,c,sp,up})};
const mk=(i,s)=>({i,x:s.x,y:s.y,z:s.z,h:1,vx:0,vy:0,vz:0,ang:.6,sp:i?4.500:4.900,jv:i?12.900:15.100,ground:true,coy:0,buf:0,shine:false,lr:0,cd:0,ringT:9,dead:0,inv:0,ride:null,launch:0,sx:s.x,sy:s.y,sz:s.z,run:0,sq:0,held:false,glide:0,mv:0,ox:s.x,oy:s.y,oz:s.z});
const LR=3.800,RR=3.900,FR=.3;

function load(ch,cp=0,keep=false){
  G.ch=ch;L=(ch==='mini'?LEVELS.mini:ch==='title'?LEVELS.title:LEVELS.CH[ch])();if(!keep)G.got=new Set();G.cp=cp;sig={};G.talk=null;G.hint='';boxes=[];
  let s=L.start;L.cps.forEach((c,i)=>c.on=i<cp);if(cp){const c=L.cps[cp-1];s=[{x:c.x-.700,y:c.y,z:c.z+.600},{x:c.x+.700,y:c.y,z:c.z+.600}];const si=L.says.findIndex(q=>inR(q,c));L.says.forEach((e,i)=>{if(i<si)e.done=true})}
  P=[mk(0,s[0]),mk(1,s[1])];if(L.mini)L.mg={t:60,go:3,n:[],sc:[0,0],nx:0};cam.uy=cam.up=0;cam.snap=true;fx.length=0;stepEnts(0);if(G3.w)build3d();
}
const inR=(e,p,m=0)=>p.x>=e.x-m&&p.x<=e.x+e.a+m&&p.z>=e.z-m&&p.z<=e.z+e.b+m;

/* ---------- ввод: джойстики, клавиши, геймпады ---------- */
const KEYS={KeyA:'0l',KeyD:'0r',KeyW:'0u',KeyS:'0d',Space:'0j',KeyE:'0a',ArrowLeft:'1l',ArrowRight:'1r',ArrowUp:'1u',ArrowDown:'1d',Enter:'1j',ShiftRight:'1a',Slash:'1a',Tab:'sw',KeyF:'fo'};
const down=new Set(),tapped=new Set(),ptr=new Map(),stick=[{x:0,y:0},{x:0,y:0}],inp=[{mx:0,my:0},{mx:0,my:0}],padPrev={};let padDown=new Set(),touch=matchMedia('(pointer:coarse)').matches;
const press=k=>{if(k==='sw')swap();if(k==='fo')tog()};
addEventListener('keydown',e=>{if(e.code==='Escape'){G.state==='play'?pause():G.state==='pause'&&resume();return}const k=KEYS[e.code];if(!k||G.state!=='play')return;e.preventDefault();if(!e.repeat){audio();if(!down.has(k)){press(k);tapped.add(k)}}down.add(k)});
addEventListener('keyup',e=>{const k=KEYS[e.code];k&&down.delete(k)});
addEventListener('blur',()=>{down.clear();ptr.clear();stick.forEach(s=>s.x=s.y=0);syncPads()});
function swap(){if(G.mode!=='solo'||L.mini)return;G.act^=1;G.follow=false;syncPads();tone(520,.12,{v:.06})}
function tog(){if(G.mode!=='solo'||L.mini)return;G.follow=!G.follow;syncPads();tone(G.follow?660:440,.12,{v:.06})}
function gather(dt){
  const h=k=>down.has(k)||padDown.has(k)||tapped.has(k),gp=(navigator.getGamepads?[...navigator.getGamepads()]:[]).filter(Boolean);
  const gi=i=>{const p=gp[i];if(!p)return{mx:0,my:0};const b=n=>!!(p.buttons[n]&&p.buttons[n].pressed),dz=v=>Math.abs(v)<.2?0:v;if(b(3)&&!padPrev['s'+i])press('sw');if(b(5)&&!padPrev['f'+i])press('fo');padPrev['s'+i]=b(3);padPrev['f'+i]=b(5);cam.uy-=dz(p.axes[2]||0)*dt*2.200;cam.up+=dz(p.axes[3]||0)*dt;return{mx:dz(p.axes[0]||0)+(b(15)?1:0)-(b(14)?1:0),my:-dz(p.axes[1]||0)+(b(12)?1:0)-(b(13)?1:0),j:b(0),a:b(2)||b(1)}};
  const gs=[gi(0),gi(1)],kb=n=>({mx:(h(n+'r')?1:0)-(h(n+'l')?1:0),my:(h(n+'u')?1:0)-(h(n+'d')?1:0),j:h(n+'j'),a:h(n+'a')});
  for(let i=0;i<2;i++){const o=inp[i],pj=o.j,pa=o.a;let q={mx:0,my:0};
    if(net()&&(i!==G.act||G.state!=='play'))q={mx:0,my:0};else if(G.drive&&i===G.act)q=G.drive(P[i])||q;
    else if(G.mode!=='duo'){if(i===G.act){const a=kb(0),b=kb(1);q={mx:a.mx+b.mx+stick[0].x+gs[0].mx,my:a.my+b.my+stick[0].y+gs[0].my,j:a.j||b.j||gs[0].j,a:a.a||b.a||gs[0].a}}else if(L.mini)q=miniAI(P[i]);else if(G.follow)q=followAI(P[i])}
    else{const a=kb(i);q={mx:a.mx+stick[i].x+gs[i].mx,my:a.my+stick[i].y+gs[i].my,j:a.j||gs[i].j,a:a.a||gs[i].a}}
    o.mx=q.mx||0;o.my=q.my||0;o.wx=q.wx;o.wz=q.wz;o.j=!!q.j;o.a=!!q.a;o.jp=o.j&&!pj;o.ap=o.a&&!pa}
  tapped.clear();
}

/* ---------- мир: высоты клеток и подвижные плоскости ---------- */
const col=(x,z)=>{const q=Math.floor(x),r=Math.floor(z);return q<0||r<0||q>=L.w||r>=L.d?(L.empty==='rock'?LEVELS.ROCK:L.empty==='void'?LEVELS.VOID:LEVELS.WATER):L.hc[r*L.w+q]};
const maxH=(x,z,r)=>Math.max(col(x-r,z-r),col(x+r,z-r),col(x-r,z+r),col(x+r,z+r));
const hyp3=(a,b,c)=>Math.sqrt(a*a+b*b+c*c);
const lit=(x,y,z,e=0)=>P[0]&&!P[0].dead&&P[0].lr>.5&&hyp3(x-P[0].x,y-P[0].y-.5,z-P[0].z)<P[0].lr+e;
const on=id=>id.split('|').some(k=>k.split('&').every(q=>q[0]==='!'?!sig[q.slice(1)]:sig[q]));
const bx=(x,z,w,d,y0,y1,o={})=>({x0:x,x1:x+w,z0:z,z1:z+d,y0,y1,dx:0,dy:0,dz:0,...o});
const over=(b,x,z,r)=>x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1;
function blocked(p,x,z){
  const h=maxH(x,z,FR);if(h>p.y+.300){if(!p.ground&&h-p.y<.700&&h<90&&p.vy<6){p.y=h+.010;return false}return true}
  for(const b of boxes)if(!b.one&&b.o!==p&&over(b,x,z,FR)&&p.y+.3<b.y1&&p.y+p.h>b.y0&&!over(b,p.x,p.z,FR))return true;return false}
function slide(p,dx,dz){if(dx&&!blocked(p,p.x+dx,p.z))p.x+=dx;else if(dx)p.vx*=.2;if(dz&&!blocked(p,p.x,p.z+dz))p.z+=dz;else if(dz)p.vz*=.2}

function movePlayer(p,o,dt){
  if(p.dead){p.dead-=dt;if(p.dead<=0){p.dead=0;p.x=p.sx;p.y=p.sy;p.z=p.sz;p.vx=p.vy=p.vz=0;p.inv=1.600;p.ride=null;puff(p.x,p.y+.5,p.z,26,4,p.i?'#ffc06a':'#ffa58c',2.500)}return}
  p.inv=Math.max(0,p.inv-dt);p.cd-=dt;p.ringT+=dt;p.launch-=dt;const q=P[1-p.i];
  if(p.ride){slide(p,p.ride.dx,p.ride.dz);p.y+=p.ride.dy}
  let wx=o.wx,wz=o.wz;if(wx==null){const s=Math.sin(cam.yaw),c=Math.cos(cam.yaw);wx=c*o.mx-s*o.my;wz=-s*o.mx-c*o.my}
  const m=Math.hypot(wx,wz);if(m>1){wx/=m;wz/=m}p.mv=Math.min(1,m);
  const ac=Math.min(1,(p.ground?13:7)*dt);p.vx+=(wx*p.sp-p.vx)*ac;p.vz+=(wz*p.sp-p.vz)*ac;if(m>.150)p.ang=Math.atan2(wx,wz);p.run+=Math.hypot(p.vx,p.vz)*dt*2.200;
  if(p.i===0)for(const e of L.ents)if(e.t==='gust'&&p.x>e.x&&p.x<e.x+e.w&&p.z>e.z&&p.z<e.z+e.d&&p.y<e.y+e.h){const gx=e.gx||0,gz=e.gz??1,al=(p.x-q.x)*gx+(p.z-q.z)*gz,ac_=Math.abs((p.x-q.x)*gz-(p.z-q.z)*gx);p.safe=!q.dead&&al>-.200&&al<2.100&&ac_<.950&&Math.abs(p.y-q.y)<1.500;if(!p.safe){const F=(e.f||46)*dt;p.vx+=gx*F;p.vz+=gz*F;const v=Math.hypot(p.vx,p.vz);if(v>8){p.vx*=8/v;p.vz*=8/v}}}
  if(o.ap){if(p.i===0){p.shine=!p.shine;sfx.light(p.shine);q.pt=0}else if(p.cd<=0)ring(p)}
  if(p.i===0)p.lr+=((p.shine?LR:0)-p.lr)*Math.min(1,10*dt);
  p.coy=p.ground?.110:p.coy-dt;p.buf=o.jp?.140:p.buf-dt;
  if(p.buf>0&&p.coy>0){p.vy=p.jv;p.buf=p.coy=0;p.ground=false;p.ride=null;p.held=true;p.sq=-.25;sfx.jump(p.i);puff(p.x,p.y+.1,p.z,6,2,'#ffffff',1.200)}
  if(p.held&&!o.j){p.held=false;if(p.vy>4&&p.launch<=0)p.vy*=.5}
  p.vy-=(p.vy<0?37:34)*dt;p.glide=0;
  if(p.i===0&&o.j&&!p.shine&&!p.ground){let f=false;for(const e of L.ents)if(e.t==='fan'&&e.on&&p.x>e.x-.4&&p.x<e.x+e.w+.4&&p.z>e.z-.4&&p.z<e.z+e.d+.4&&p.y<e.y+e.h)f=true;if(f){p.vy=Math.min(p.vy+92*dt,8);p.glide=1}else if(p.vy<-1.700){p.vy=-1.700;p.glide=1}}
  p.vy=Math.max(p.vy,-17);
  if(G.mode==='duo'&&!q.dead){const ax=q.x-p.x,az=q.z-p.z,d=Math.hypot(ax,az);if(d>21&&p.vx*ax+p.vz*az<0)p.vx=p.vz=0}
  slide(p,p.vx*dt,0);slide(p,0,p.vz*dt);
  const was=p.ground,vy=p.vy,py=p.y;p.y+=p.vy*dt;p.ground=false;p.ride=null;p.on='';
  let g=maxH(p.x,p.z,.200),r=null;if(g>py+.350)g=-99;for(const b of boxes){if(b.o===p||!over(b,p.x,p.z,.200))continue;const t=b.y1;if(t<=py+.350+Math.max(0,b.dy)&&t>=g-.001){g=t;r=b}}
  p.gy=g;
  if(p.vy<=0&&p.y<=g+.001){p.y=g;p.vy=0;p.ground=true;p.ride=r;p.on=r?r.kind:'#'}
  if(p.ground&&!was&&vy<-6){p.sq=.3;puff(p.x,p.y+.1,p.z,8,2,'#ffffff',1.600)}p.sq*=Math.max(0,1-9*dt);
  const c=col(p.x,p.z);if((L.empty!=='void'&&(c<0||L.tide)&&p.y<(L.wy||0)-.350)||p.y<(L.empty==='void'?-6:-4)){puff(p.x,.1,p.z,L.empty==='void'?0:40,3,'#bfe8e4',4,5);return kill(p,true)}
  for(const t of L.thorns)if(t.e>.6&&Math.abs(t.x+.5-p.x)<.700&&Math.abs(t.z+.5-p.z)<.700&&p.y<t.y+.700)return kill(p);
  if(p.ground&&p.on==='#'&&(!L.tide||c>=L.tide.hi)&&maxH(p.x,p.z,.550)===c&&-Math.max(-col(p.x-.55,p.z),-col(p.x+.55,p.z),-col(p.x,p.z-.55),-col(p.x,p.z+.55))===c&&!L.thorns.some(t=>Math.abs(t.x+.5-p.x)<1.500&&Math.abs(t.z+.5-p.z)<1.500)){p.sx=p.x;p.sy=p.y;p.sz=p.z}
}
function kill(p,fall){if(p.dead||p.inv>0&&!fall||net()&&p.i!==G.act)return;if(L.mini){p.x=p.sx;p.y=p.sy+.1;p.z=p.sz;p.vy=0;return}p.dead=1.100;p.shine=false;p.lr=0;sfx.die();cam.sh=.180;puff(p.x,Math.max(p.y+.5,.2),p.z,46,1,p.i?'#ffb04a':'#ff8f78',5,3)}
function ring(p){
  if(net()&&!NET.rx){if(p.i!==G.act)return;NET.rc++;NET.rp=[r2(p.x),r2(p.y),r2(p.z)]}
  p.cd=.65;p.ringT=0;sfx.bell();cam.sh=Math.max(cam.sh,.080);const q=P[0],Y=p.y+.5;puff(p.x,Y,p.z,30,4,'#ffe2a0',7);
  for(const e of L.ents){if(e.t==='flower'&&hyp3(e.x+.5-p.x,e.y+.5-Y,e.z+.5-p.z)<RR+.3){e.sw=1;if(e.hold)e.tm=e.hold+(G.mode==='solo'?1.3:0);else if(!L.latch[e.id]){L.latch[e.id]=1;sfx.open()}}
    if(e.t==='shade'&&e.guard&&hyp3(e.px-p.x,e.py-Y,e.pz-p.z)<RR)e.stun=1.600;else if(e.t==='shade'&&!e.off&&hyp3(e.px-p.x,e.py-Y,e.pz-p.z)<RR){e.off=1;sfx.pop();puff(e.px,e.py,e.pz,60,8,'#3a2c55',4)}}
  let br=0;for(const c of L.crys)if(c.on&&hyp3(c.x+.5-p.x,0,c.z+.5-p.z)<RR+.7){c.on=false;br=1;puff(c.x+.5,c.y+1.500,c.z+.5,46,5,Math.random()<.5?'#ffb3a0':'#ff7f68',5,3)}if(br){sfx.crack();cam.sh=.260}
  if(!q.dead&&Math.hypot(q.x-p.x,q.z-p.z)<.850&&Math.abs(q.y-p.y-p.h)<.700){q.vy=21.800;q.y+=.1;q.ground=false;q.ride=null;q.coy=0;q.launch=.6;q.held=false;q.sq=-.4;sfx.boost();puff(q.x,q.y,q.z,40,1,'#ffe2a8',4,2)}
  else if(L.mini&&!q.dead&&Math.hypot(q.x-p.x,q.z-p.z)<2.800){const d=Math.hypot(q.x-p.x,q.z-p.z)||1;q.vx=(q.x-p.x)/d*14;q.vz=(q.z-p.z)/d*14;q.vy=7;q.ground=false}
  const b=L.boss;if(b&&b.on&&b.hp>0&&b.st==='low'&&b.ex>=1&&hyp3(b.px-p.x,b.py-Y,b.pz-p.z)<RR+1.800)bossHit(b);
  if(L.mg)for(const n of L.mg.n)if(!n.got&&hyp3(n.x-p.x,n.y-Y,n.z-p.z)<3)take(n,1);
}

/* ---------- поиск пути: им пользуется напарник в игре на одного ---------- */
function plan(p,tx,tz){
  const W=L.w,D=L.d,t=Float32Array.from(L.hc),jh=p.i?2:3,gm=p.i?3:p.shine?3:8;
  for(const b of boxes){if(b.kind==='head')continue;for(let r=Math.max(0,Math.ceil(b.z0-.5));r<Math.min(D,b.z1-.4);r++)for(let q=Math.max(0,Math.ceil(b.x0-.5));q<Math.min(W,b.x1-.4);q++){const i=r*W+q;if(b.one)t[i]=Math.max(t[i],b.y1);else t[i]=99}}
  for(const e of L.thorns)if(e.e>.4)t[e.z*W+e.x]=99;
  const S=Math.floor(p.z)*W+Math.floor(p.x),E=Math.floor(tz)*W+Math.floor(tx),g=new Float32Array(W*D).fill(1e9),fr=new Int32Array(W*D).fill(-1),hp=[];if(E<0||E>=W*D||t[E]>90||t[E]<-1)return null;t[S]=Math.max(t[S]>90?-9:t[S],Math.round(p.y*10)/10);
  const hu=i=>Math.hypot(i%W-E%W,(i/W|0)-(E/W|0)),push=(i,f)=>{hp.push([f,i]);let k=hp.length-1;while(k){const a=(k-1)>>1;if(hp[a][0]<=hp[k][0])break;[hp[a],hp[k]]=[hp[k],hp[a]];k=a}},pop=()=>{const o=hp[0],l=hp.pop();if(hp.length){hp[0]=l;let k=0;for(;;){let a=k*2+1;if(a>=hp.length)break;if(a+1<hp.length&&hp[a+1][0]<hp[a][0])a++;if(hp[k][0]<=hp[a][0])break;[hp[a],hp[k]]=[hp[k],hp[a]];k=a}}return o};
  g[S]=0;push(S,hu(S));let n=0;const near=i=>{const q=i%W,r=i/W|0;let c=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q+a,z=r+b;if(x>=0&&z>=0&&x<W&&z<D){const v=t[z*W+x];if(v>t[i]+.4||v<t[i]-1.500)c+=.35}}return c};
  while(hp.length&&n++<9000){const i=pop()[1];if(i===E)break;const q=i%W,r=i/W|0,y=t[i],go=(j,c)=>{const v=g[i]+c;if(v<g[j]-.001){g[j]=v;fr[j]=i;push(j,v+hu(j))}};
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q+a,z=r+b;if(x<0||z<0||x>=W||z>=D)continue;const j=z*W+x,v=t[j];if(v<90&&v>-1&&v-y<=jh+.1&&v-y>-7){go(j,1+Math.max(0,v-y)*1.200+(v<y-1?1:0)+near(j));}if(v<y-.900){for(let k=2;k<=gm;k++){const X=q+a*k,Z=r+b*k;if(X<0||Z<0||X>=W||Z>=D)break;const J=Z*W+X,w=t[J];if(w>90)break;if(w>-1&&w-y<=(k===3&&gm===3?0:1)&&w-y>-5){go(J,k*1.700+1.500);break}if(w>y+.4)break}}}
    for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const x=q+a,z=r+b;if(x<0||z<0||x>=W||z>=D)continue;const j=z*W+x;if(Math.abs(t[j]-y)<.300&&Math.abs(t[r*W+x]-y)<.300&&Math.abs(t[z*W+q]-y)<.300)go(j,1.420+near(j))}}
  if(fr[E]<0&&E!==S)return null;const o=[];for(let i=E;i!==S&&i>=0;i=fr[i]){const a=fr[i];o.unshift({x:i%W+.5,z:(i/W|0)+.5,y:t[i],g:Math.max(Math.abs(i%W-a%W),Math.abs((i/W|0)-(a/W|0)))})}return o}
function steer(p,tx,tz,stop=.3){
  const o={wx:0,wz:0,j:false,a:false};if(p.dead)return o;p.aj=(p.aj||0)-1;p.pt=(p.pt||0)-1;
  if(p.ground&&p.on!=='blade'&&(p.pt<0||!p.path||Math.hypot(p.gx-tx,p.gz-tz)>.700)){p.path=plan(p,tx,tz);p.pt=22;p.gx=tx;p.gz=tz}
  if(!p.path)return o;while(p.path.length&&Math.hypot(p.path[0].x-p.x,p.path[0].z-p.z)<(p.path.length>1?.330:.250)&&Math.abs(p.path[0].y-p.y)<.700)p.path.shift();
  let n=p.path[0];if(!n){const d=Math.hypot(tx-p.x,tz-p.z);if(d<stop)return o;n={x:tx,z:tz,y:p.y,g:1}}
  const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz)||1,k=Math.min(1,d*3.500);o.wx=dx/d*k;o.wz=dz/d*k;
  if(p.ground){const ah=surf(p,p.x+dx/d*.500,p.z+dz/d*.500);if(n.y>p.y+.4&&d<1.500){p.aj=26;if(d<.900&&d>.05){o.wx=dx/d*.6;o.wz=dz/d*.6}}else if(n.g>1&&ah<p.y-.900)p.aj=n.g>3?170:24}
  o.j=p.aj>0&&!(p.ground&&p.held);return o}
const surf=(p,x,z)=>{let h=col(x,z);for(const b of boxes)if(b.kind!=='head'&&over(b,x,z,0)&&b.y1<=p.y+.4)h=Math.max(h,b.y1);return h};
function followAI(p){const a=P[1-p.i];if(a.dead)return{};const gu=L.ents.find(e=>e.t==='gust'&&a.x>e.x-1&&a.x<e.x+e.w+1&&a.z>e.z-3&&a.z<e.z+e.d+3);
  if(gu&&p.i===0){const tx=a.x+(gu.gx||0)*.900,tz=a.z+(gu.gz??1)*.900,d=Math.hypot(tx-p.x,tz-p.z);return d<.120?{}:d<2.500&&Math.abs(p.y-a.y)<.5?{wx:(tx-p.x)*2.500,wz:(tz-p.z)*2.500}:steer(p,tx,tz)}
  const nr=a.on==='lift'&&p.on!=='lift'?.800:1.700,d=Math.hypot(a.x-p.x,a.z-p.z);if(d<nr&&p.ground)return{};return steer(p,a.x,a.z,nr-.200)}
function miniAI(p){const m=L.mg;if(m.go>0)return{};let b=null,s=1e9;for(const n of m.n){const d=Math.hypot(n.x-p.x,n.z-p.z)+Math.max(0,n.y-3)*.5-(n.big?2:0);if(d<s){s=d;b=n}}if(!b)return{};const dx=b.x-p.x,dz=b.z-p.z,d=Math.hypot(dx,dz)||1;return{wx:d>.2?dx/d:0,wz:d>.2?dz/d:0,j:p.ground?d<1.200&&b.y>p.y+1.200&&time%.6<.3:p.vy>0,a:p.i?hyp3(dx,b.y-p.y-.5,dz)<2.800&&time%.8<.1:!p.shine&&time%2<.1}}

/* ---------- шаг мира ---------- */
function stepEnts(dt){
  sig={...L.latch};for(const e of L.ents){
    if(e.t==='flower'){e.sw*=Math.max(0,1-3*dt);if(e.tm>0){e.tm-=dt;sig[e.id]=1}}
    if(e.t==='bud'){const v=lit(e.x+.5,e.y+.6,e.z+.5);if(v&&e.k<.4&&Math.random()<.3)puff(e.x+.5,e.y+.7,e.z+.5,2,4,'#ffd060',1.500);e.k=cl(e.k+(v?5:-3)*dt,0,1);if(e.k>.4)sig[e.id]=1}
    if(e.t==='plate'){e.dn=P.some(p=>!p.dead&&p.ground&&p.x>e.x-.1&&p.x<e.x+e.w+.1&&p.z>e.z-.1&&p.z<e.z+e.d+.1&&Math.abs(p.y-e.y)<.2);if(e.dn)sig[e.id]=1}}
  for(const e of L.ents)if(e.t==='latch'&&!L.latch[e.to]&&on(e.id)){L.latch[e.to]=1;sig[e.to]=1;sfx.open()}
  L.t=(L.t||0)+dt;if(L.tide){const T_=L.tide,c=L.t%(T_.low+T_.high),lo=c<T_.low||sig.lo,g=lo?T_.lo:T_.hi;L.wy=L.wy==null?T_.lo:L.wy+cl(g-L.wy,-2.600*dt,1.900*dt)}
  if(L.boss&&!L.boss.on)sig.arena=1;boxes=[];
  for(const e of L.ents){
    if(e.t==='gate'){const w=on(e.id),z=bx(e.x-.05,e.z-.05,e.w+.1,e.d+.1,0,9);if(w&&e.o===0){hiss(.3,260,.15);puff(e.x+e.w/2,e.y+.2,e.z+e.d/2,24,2,'#d8c0a0',2)}if(w)e.o=Math.min(1,e.o+4*dt);else if(!P.some(p=>!p.dead&&over(z,p.x,p.z,.3)))e.o=Math.max(0,e.o-4*dt);if(e.o<.96)boxes.push(bx(e.x,e.z,e.w,e.d,-9,e.y+e.h*(1-e.o),{kind:'gate'}))}
    if(e.t==='fan'){e.on=on(e.id);e.sp=mix(e.sp||0,e.on?1:.08,3*dt);if(e.on&&Math.random()<.5)puff(e.x+Math.random()*e.w,e.y+.4,e.z+Math.random()*e.d,2,6,'#e8ffd8',.6,8)}
    if(e.t==='lift'){const s=e.sp||.42,f=e.pl;if(e.auto){const c=(L.t*s+(e.ph||0))%2.600,u=c<1?c:c<1.300?1:c<2.300?2.300-c:0;e.k=u}else if(e.ferry){const l=lit(f.x+f.w/2,f.y,f.z+f.d/2,1),a=P.some(p=>!p.dead&&p.x>f.x&&p.x<f.x+f.w&&p.z>f.z&&p.z<f.z+f.d&&Math.abs(p.y-f.y)<2.500);e.go=l&&a;e.k=cl(e.k+(l&&a?s:a?0:-.200)*dt,0,1)}else e.k=cl(e.k+(on(e.id)?s:-s)*dt,0,1);const m=e.k*e.k*(3-2*e.k),x=mix(e.x,e.ex,m),y=mix(e.y,e.ey,m),z=mix(e.z,e.ez,m);f.dx=x-f.x;f.dy=y-f.y;f.dz=z-f.z;f.x=x;f.y=y;f.z=z;boxes.push(bx(x,z,f.w,f.d,y-.3,y,{one:1,kind:'lift',dx:f.dx,dy:f.dy,dz:f.dz}))}
    if(e.t==='spin'){e.v=mix(e.v,on(e.id)?e.w||.620:0,2.500*dt);e.a+=e.v*dt;e.pls.forEach((p,i)=>{const a=e.a+i*Math.PI/2,x=e.x+Math.cos(a)*e.r-p.w/2,z=e.z+Math.sin(a)*e.r-p.d/2;p.dx=p.x?x-p.x:0;p.dz=p.z?z-p.z:0;p.x=x;p.z=z;boxes.push(bx(x,z,p.w,p.d,e.y-.3,e.y,{one:1,kind:'blade',dx:p.dx,dz:p.dz}))})}
    if(e.t==='shade'&&e.guard){const l=lit(e.px,e.py,e.pz,.4);e.stun=Math.max(0,(e.stun||0)-dt);e.fz=cl(e.fz+(l||e.stun?7:-2)*dt,0,1);if(e.fz<.5){const a=e.path[e.n||0],dx=a[0]+.5-e.px,dz=a[1]+.5-e.pz,d=Math.hypot(dx,dz),s=(e.sp||1.900)*dt;if(d<=s)e.n=((e.n||0)+1)%e.path.length;else{e.px+=dx/d*s;e.pz+=dz/d*s}e.ang=Math.atan2(dx,dz);for(const p of P)if(!p.dead&&!p.inv&&hyp3(p.x-e.px,p.y+.5-e.py,p.z-e.pz)<.760)kill(p)}continue}
    if(e.t==='shade'&&!e.off){const l=lit(e.px,e.py,e.pz,.4);e.fz=cl(e.fz+(l?6:-2)*dt,0,1);if(e.fz<.5){let b=null,bd=7;for(const p of P)if(!p.dead&&!p.inv){const d=hyp3(p.x-e.px,p.y+.5-e.py,p.z-e.pz);if(d<bd&&Math.hypot(p.x-e.hx,p.z-e.hz)<(e.hr||7.500)){bd=d;b=p}}const tx=b?b.x:e.hx,ty=b?b.y+.7:e.hy,tz=b?b.z:e.hz,d=hyp3(tx-e.px,ty-e.py,tz-e.pz)||1,s=Math.min(d*2,1.950);e.px+=(tx-e.px)/d*s*dt;e.py+=(ty-e.py)/d*s*dt;e.pz+=(tz-e.pz)/d*s*dt;e.ang=Math.atan2(tx-e.px,tz-e.pz);if(Math.random()<.12)puff(e.px,e.py-.2,e.pz,1,8,'#2c2140',.5);for(const p of P)if(!p.dead&&!p.inv&&hyp3(p.x-e.px,p.y+.5-e.py,p.z-e.pz)<.720)kill(p)}}}
  for(const g of L.glass){const l=g.inv?!lit(g.x+.5,g.y,g.z+.5,-.150):lit(g.x+.5,g.y,g.z+.5,.150);g.on=cl(g.on+(l?6:g.inv?-1.350:-2.600)*dt,0,1);if(g.sol&&g.on<=0)g.sol=false;else if(!g.sol&&g.on>.15)g.sol=true;if(g.sol)boxes.push(bx(g.x,g.z,1,1,g.y-.35,g.y,{one:1,kind:'G'}))}
  for(const g of L.crumb){const b=bx(g.x,g.z,1,1,g.y-.35,g.y,{one:1,kind:'crumb'}),s=P.some(p=>!p.dead&&p.ground&&Math.abs(p.y-g.y)<.080&&over(b,p.x,p.z,.200));if(g.st===0&&s){g.st=1;g.tm=0;hiss(.12,900,.08)}if(g.st===1){g.tm+=dt;if(g.tm>g.life){g.st=2;g.tm=0;puff(g.x+.5,g.y-.1,g.z+.5,18,5,'#b8a088',2);hiss(.2,500,.12)}}else if(g.st===2){g.tm+=dt;if(g.tm>3)g.st=0}if(g.st<2)boxes.push(b)}
  for(const c of L.crys)if(c.on)boxes.push(bx(c.x,c.z,1,1,-9,c.y+c.h,{kind:'C'}));
  const b=P[1];if(b&&!b.dead)boxes.push(bx(b.x-.38,b.z-.38,.76,.76,b.y,b.y+b.h,{one:1,kind:'head',o:b,dx:b.x-b.ox,dy:b.y-b.oy,dz:b.z-b.oz}));if(b){b.ox=b.x;b.oy=b.y;b.oz=b.z}
  for(const t of L.thorns)t.e=cl(t.e+(lit(t.x+.5,t.y+.3,t.z+.5,.3)?-7:1.600)*dt,0,1);if(!dt)return;
  for(const n of L.notes)if(!G.got.has(n.k)&&P.some(p=>!p.dead&&hyp3(p.x-n.x,p.y+.5-n.y,p.z-n.z)<.950)){G.got.add(n.k);sfx.note(G.got.size);puff(n.x,n.y,n.z,26,1,'#ffe49a',3,1);hud()}
  L.cps.forEach((c,i)=>{if(!c.on&&P.some(p=>!p.dead&&Math.hypot(p.x-c.x,p.z-c.z)<1.900&&Math.abs(p.y-c.y)<1.500)){c.on=true;if(i+1>G.cp){G.cp=i+1;sfx.save()}puff(c.x,c.y+1.700,c.z,34,1,'#ffd070',3,1)}});
  for(const e of L.says)if(!e.done&&P.some(p=>inR(e,p))){e.done=true;G.talk={l:e.l,i:0,t:0}}
  G.hint='';for(const e of L.tips)if(e.t<13&&P.some((p,i)=>(G.mode==='duo'||i===G.act)&&inR(e,p))){G.hint=e.s;e.t+=dt}
  if(G.talk){G.talk.t+=dt;if(G.talk.t>1.500+G.talk.l[G.talk.i].length*.052){G.talk.i++;G.talk.t=0;if(G.talk.i>=G.talk.l.length)G.talk=null}}
  if(L.exit&&live()&&(!net()||NET.host)&&P.every(p=>!p.dead&&Math.hypot(p.x-L.exit.x,p.z-L.exit.z)<1.900&&Math.abs(p.y-L.exit.y)<1.200))win();
  if(L.boss)(net()&&!NET.host?netBoss:stepBoss)(L.boss,dt);if(L.mg)stepMini(L.mg,dt);
}

/* ---------- босс: Тишина ---------- */
const WAKE=['2Тшшш…','0Когда она спустится, я посвечу на неё.','1А я ударю звоном, как только откроется глаз!'];
function bossHit(b,far){if(net()&&!NET.host&&!far)return;b.hp--;b.flash=1;b.ex=0;b.st='hurt';b.tm=0;b.drops=[];b.waves=[];cam.sh=.5;sfx.hit();puff(b.px,b.py,b.pz,160,1,'#ffe2a0',9,3);puff(b.px,b.py,b.pz,90,8,'#3a2c55',6);
  if(b.hp<=0){b.st='calm';b.end=0;L.ents.forEach(e=>e.t==='shade'&&(e.off=1));G.talk={i:0,t:0,l:['2Ай. Я же просто хотела поспать…','0Так это ты всё выключила? Из-за шума?','2Он звонил КАЖДЫЙ час.','1Мы можем звонить тише. Колыбельной.','2…Правда?']}}
  else G.talk={i:0,t:0,l:[b.hp===1?'1Ещё разок! Она почти проснулась!':b.hp===b.hpm-1?'1Попали! Только она рассердилась.':b.hp%2?'0Держись рядом, я свечу!':'1Теперь она бьёт дважды. Прыгаем!']}}
function bossHint(b){G.hint=b.hp>0&&b.st!=='wake'?(b.st==='low'?(b.ex>=1?'Глаз открыт! Бом, подойди и звони':'Мотя: свети на Тишину, пока не откроется глаз'):b.st==='slam'?'Прыгайте через кольцо!':'Уворачивайтесь от капель. Скоро она спустится'):'';}
function stepBoss(b,dt){
  const X=b.x,Z=b.z,fl=1,PP=G.mode!=='duo'?[P[G.act]]:P;b.flash*=Math.max(0,1-4*dt);
  if(!b.on){if(P.every(p=>!p.dead&&Math.hypot(p.x-X,p.z-Z)<b.r-.8)){b.on=true;b.st='wake';b.tm=0;hiss(1,120,.5);cam.sh=.4;G.talk={i:0,t:0,l:WAKE}}return}
  bossHint(b);
  b.tm+=dt;const lvl=b.hpm-b.hp;
  if(b.st==='wake'){b.py=mix(b.py,6.500,2*dt);if(b.tm>3.500){b.st='high';b.tm=0;b.nd=.6}}
  else if(b.st==='high'){const a=time*(.55+lvl*.14);b.px+=(X+Math.cos(a)*6-b.px)*1.600*dt;b.pz+=(Z+Math.sin(a*1.300)*5-b.pz)*1.600*dt;b.py=mix(b.py,6.400+Math.sin(time*2)*.25,3*dt);b.nd-=dt;
    if(b.nd<0){b.nd=[.95,.76,.62,.52,.44][lvl];const a=P[Math.random()*2|0],t=Math.random()<.6;b.drops.push({x:t?a.x+a.vx*.35:b.px,z:t?a.z+a.vz*.35:b.pz,y:b.py,w:.6})}
    if(b.tm>6.500-lvl*.6){b.st='dive';b.tm=0;const a=Math.random()*TAU;b.tx=X+Math.cos(a)*4;b.tz=Z+Math.sin(a)*4}
    if(lvl>0&&!b.sp&&b.tm>2){b.sp=1;for(let i=0;i<Math.min(3,lvl);i++){const a=i*TAU/3+.8,e={t:'shade',x:0,y:1,z:0,off:0,fz:0};e.hx=e.px=X+Math.cos(a)*7;e.hz=e.pz=Z+Math.sin(a)*7;e.hy=e.py=3;L.ents.push(e)}}}
  else if(b.st==='dive'){b.px+=(b.tx-b.px)*4*dt;b.pz+=(b.tz-b.pz)*4*dt;b.py=mix(b.py,3,3.500*dt);if(b.tm>1.100){b.st='low';b.tm=0;b.ex=0}}
  else if(b.st==='low'){b.py=3+Math.sin(time*3)*.15;const l=lit(b.px,b.py,b.pz,1.700);b.ex=cl(b.ex+(l?1.100:-.5)*dt,0,1);if(l&&b.ex<1&&Math.random()<.5)puff(b.px+Math.random()*2-1,b.py,b.pz+1,3,1,'#ffd890',2,1);if(b.tm>(G.mode==='solo'?12:8.500)-lvl*.7){b.st='slam';b.tm=0}}
  else if(b.st==='slam'){b.py=mix(b.py,b.tm<.5?5:2.200,(b.tm<.5?6:16)*dt);if(lvl>1&&b.tm>1.350&&b.sl===1){b.sl=2;b.waves.push({x:b.px,z:b.pz,r:1.200});cam.sh=.300;hiss(.4,170,.5)}if(b.tm>.75&&!b.sl){b.sl=1;cam.sh=.42;hiss(.5,150,.7);b.waves.push({x:b.px,z:b.pz,r:1.200});puff(b.px,1.200,b.pz,90,8,'#3a2c55',9)}if(b.tm>(lvl>1?2.300:1.700)){b.sl=0;b.sp=0;b.st='high';b.tm=0;b.nd=.9}}
  else if(b.st==='hurt'){b.py=mix(b.py,6,2*dt);if(b.tm>1.800){b.st='high';b.tm=0;b.sp=0;b.nd=1}}
  else if(b.st==='calm'){b.py=mix(b.py,2.900+Math.sin(time*2)*.12,1.500*dt);b.px+=(X-b.px)*dt;b.pz+=(Z-b.pz)*dt;if(!G.talk){b.end+=dt;if(b.end>2.800&&live())win()}return}
  bossHurt(b,dt,PP);
}
function bossHurt(b,dt,PP){const fl=1;
  for(const d of b.drops){if(d.w>0)d.w-=dt;else d.y-=8.500*dt;if(d.w<=0&&d.y<fl+.2){d.gone=1;puff(d.x,fl+.15,d.z,20,8,'#2c2140',3,2)}for(const p of PP)if(d.w<=0&&!p.inv&&!p.dead&&Math.hypot(d.x-p.x,d.z-p.z)<.620&&Math.abs(d.y-p.y-.5)<.800){d.gone=1;kill(p)}}b.drops=b.drops.filter(d=>!d.gone);
  for(const w of b.waves){w.r+=6.200*dt;for(let i=0;i<2;i++){const a=Math.random()*TAU;puff(w.x+Math.cos(a)*w.r,fl+.2,w.z+Math.sin(a)*w.r,1,8,'#3a2c55',.6,2)}for(const p of PP)if(!p.dead&&!p.inv&&Math.abs(Math.hypot(p.x-w.x,p.z-w.z)-w.r)<.360&&p.y<fl+.600)kill(p)}b.waves=b.waves.filter(w=>w.r<22);
  if(b.st==='low'||b.st==='slam')for(const p of PP)if(!p.dead&&!p.inv&&hyp3(p.x-b.px,(p.y+.5-b.py)*1.150,p.z-b.pz)<1.550)kill(p);
}

/* ---------- мини-игра ---------- */
function take(n,i){n.got=1;L.mg.sc[i]+=n.big?3:1;sfx.note(L.mg.sc[i]%10);puff(n.x,n.y,n.z,n.big?50:24,1,n.big?'#ffc040':'#ffeec0',4,1);hud()}
function stepMini(m,dt){
  if(m.go>0){const a=Math.ceil(m.go);m.go-=dt;if(Math.ceil(m.go)!==a)tone(m.go>0?440:880,.2,{v:.1});return}
  const s=Math.ceil(m.t);m.t-=dt;if(Math.ceil(m.t)!==s)hud();m.nx-=dt;if(m.nx<0&&m.t>1.500){m.nx=mix(.8,.3,1-m.t/60);const a=Math.random()*TAU,r=Math.sqrt(Math.random())*7.600;m.n.push({x:12+Math.cos(a)*r,z:12+Math.sin(a)*r,y:11,v:1.900+Math.random()*1.300,p:Math.random()*9,big:Math.random()<.14})}
  const a=P[0];for(const n of m.n){n.y-=n.v*dt;n.x+=Math.sin(time*2+n.p)*.5*dt;if(lit(n.x,n.y,n.z)){const d=hyp3(a.x-n.x,a.y+.5-n.y,a.z-n.z)||1;n.x+=(a.x-n.x)/d*4.200*dt;n.y+=(a.y+.5-n.y)/d*4.200*dt;n.z+=(a.z-n.z)/d*4.200*dt}for(let i=0;i<2&&!n.got;i++)if(hyp3(P[i].x-n.x,P[i].y+.5-n.y,P[i].z-n.z)<.850)take(n,i);if(n.y<Math.max(1,col(n.x,n.z))+.1)n.got=1}
  m.n=m.n.filter(n=>!n.got);if(m.t<=0&&G.state==='play')win();
}

/* ---------- камера: летит за героями, разворачивается по ходу тропы, вращается пальцем ---------- */
function camera(dt){
  const asp=V.cw/Math.max(1,V.ch),wide=asp<1?1.550:asp<1.4?1.200:1,b=L.boss;let x,y,z,yaw=cam.zy??0,pitch=cam.zp??.47,dist=cam.zd??13;
  if(G.state==='title'||G.ch==='title'){x=10;y=asp<1?4.200:2.600;z=11;yaw=.12+Math.sin(time*.12)*.3;pitch=asp<1?.2:.19;dist=asp<1?14.500:9.500;const k=asp<1?0:asp>2?-4.500:-3.900;x+=Math.cos(yaw)*k;z-=Math.sin(yaw)*k}
  else{const a=P[G.act],o=P[1-G.act],sp=Math.hypot(a.x-o.x,a.y-o.y,a.z-o.z);let cx=(a.x+o.x)/2,cy=(a.y+o.y)/2,cz=(a.z+o.z)/2,ex=0;if(G.mode!=='duo'){const k=sp<9?.3:0;cx=mix(a.x,o.x,k);cy=mix(a.y,o.y,k);cz=mix(a.z,o.z,k);ex=sp<9?sp*.3:0}else ex=Math.max(0,sp-3)*.720;
    const q={x:G.mode!=='duo'?a.x:cx,z:G.mode!=='duo'?a.z:cz};for(const c of L.cams)if(inR(c,q)){if(cam.zone!==c){cam.zone=c;cam.keep=0}cam.zy=c.yaw;cam.zp=c.pitch;cam.zd=c.dist}yaw=cam.zy??0;pitch=cam.zp??.47;dist=(cam.zd??13)*.880*wide+ex;x=cx;y=cy+.900;z=cz;
    if(L.mini){x=12;y=1.500;z=12}if(b&&b.on){x=mix(cx,b.x,.6);z=mix(cz,b.z,.6);y=2.300}}
  if(!cam.drag){cam.keep=(cam.keep||0)+dt;if(cam.keep>4&&G.state==='play'){const m=P.some(p=>p.mv>.3);if(m){cam.uy*=1-.9*dt;cam.up*=1-.9*dt}}}
  cam.up=cl(cam.up,-.32,.75);const ty=yaw+cam.uy,k=cam.snap?1:Math.min(1,4.200*dt),ky=cam.snap?1:Math.min(1,cam.drag?18*dt:2*dt);let d=ty-cam.yaw;while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU;cam.yaw+=d*ky;cam.pitch=mix(cam.pitch,cl(pitch+cam.up,.12,1.350),ky);cam.dist=mix(cam.dist,dist,cam.snap?1:Math.min(1,2.600*dt));cam.x=mix(cam.x,x,k);cam.y=mix(cam.y,y,k);cam.z=mix(cam.z,z,k);cam.snap=false;cam.sh*=Math.max(0,1-7*dt);
}
/* ---------- игра по сети: каждый ведёт своего героя, мир сверяется по тому, кто создал игру ---------- */
const NET={st:'off',lobby:null,ready:false,con:false,gid:'',host:false,peer:'',n:null,h:null,age:0,k:0,lk:-1,seen:0,ep:0,hi:0,rc:0,rp:[0,0,0],rrc:null,rq:0,rrq:null,c:0,cp:0,rx:false,full:false};
const net=()=>G.mode==='net',live=()=>G.state==='play'||net()&&NET.st==='play'&&(G.state==='pause'||G.state==='help');
const r2=v=>Math.round(v*100)/100,fin=(v,d=0)=>typeof v==='number'&&isFinite(v)?v:d,arr=v=>Array.isArray(v)?v:[];
const peersOf=()=>{try{return NET.lobby?NET.lobby.peers().filter(p=>p.kind!=='agent'&&p.presence):[]}catch(e){return[]}};
const zOf=p=>{const z=p.presence.z;return z&&typeof z==='object'&&/^[a-z0-9]{6}$/.test(z.g)?z:null};
const waiting=()=>peersOf().filter(p=>{const z=!p.sameTab&&zOf(p);return z&&z.r==='h'&&z.s===1});
async function netInit(){
  if(APP){NET.ready=true;setInterval(netTick,50);netUI();const c=codeOf(location.hash);if(c){history.replaceState(null,'',location.pathname+location.search);show('net');p2pJoin(c)}return}
  let r=null;try{r=window.claude&&window.claude.use?await window.claude.use('room'):null}catch(e){}
  NET.lobby=r;NET.ready=true;if(r)try{r.onPeers(netPeers,netDead);r.onConnection(v=>{NET.con=v;netUI()},()=>{})}catch(e){NET.lobby=null}
  setInterval(netTick,50);netUI();
}
function netDead(){NET.lobby=null;if(NET.st!=='off')netLost();netUI()}
function netPeers(){
  if(NET.st==='off'){netUI();return}const all=peersOf(),q=all.find(p=>p.peer===NET.peer);
  if(NET.host){if(!NET.peer){const g=all.find(p=>{const z=!p.sameTab&&zOf(p);return z&&z.r==='g'&&z.g===NET.gid});if(g){NET.peer=g.peer;NET.n=null;NET.rrq=null;NET.seen=performance.now();netSend();sfx.save();if(NET.st==='wait'){NET.st='pick';netUI()}else{NET.st='play';netStart(G.ch,G.cp)}}return}}
  if(!q){if(NET.st==='lost'&&!NET.host){const h=all.find(p=>{const z=!p.sameTab&&zOf(p);return z&&z.r==='h'&&z.g===NET.gid});if(h){NET.peer=h.peer;NET.lk=-1;NET.seen=performance.now()}}return}const z=zOf(q);if(!z||z.g!==NET.gid){netLost();return}
  const n=q.presence.n;if(!n||typeof n!=='object'||n.k===NET.lk)return;NET.lk=n.k;NET.n=n;NET.age=0;NET.seen=performance.now();const h=arr(n.h);
  NET.h=h.length>7?{x:fin(h[0]),y:fin(h[1]),z:fin(h[2]),vx:fin(h[3]),vy:fin(h[4]),vz:fin(h[5]),ang:fin(h[6]),f:fin(h[7])|0}:null;
  if(NET.host){if(NET.rrq!=null&&n.rq!==NET.rrq&&NET.st==='play')netStart(G.ch,G.cp);NET.rrq=fin(n.rq)}
  else{const me=all.find(p=>p.sameTab);if(n.pr&&me&&n.pr!==me.peer){NET.full=true;netLeave();NET.full=true;show('net');return}
    if(n.ep>NET.ep&&LEVELS.CH[n.c]){NET.ep=n.ep;NET.hi=n.hi?1:0;NET.st='play';netLoad(n.c|0,cl(fin(n.cp)|0,0,20),1-NET.hi)}
    else if(n.ep===NET.ep&&n.st==='win'&&NET.st==='play'&&live())win()}
}
function netSend(){
  const r=NET.lobby;if(!r||NET.st==='off')return;const n={k:++NET.k,ep:NET.ep,rq:NET.rq,rd:NET.st==='play'&&!G3.busy?NET.ep:0,aw:document.hidden?1:0},p=P[G.act];
  if(NET.st==='play'&&net()&&p){let m=0;for(const k of G.got)m|=1<<k;Object.assign(n,{h:[r2(p.x),r2(p.y),r2(p.z),r2(p.vx),r2(p.vy),r2(p.vz),r2(p.ang),(p.ground?1:0)|(p.shine?2:0)|(p.dead?4:0)|(p.glide?8:0)|(p.on==='head'?16:0)],rc:NET.rc,rp:NET.rp,nt:m,la:Object.keys(L.latch)});
    if(NET.host){const li=[],sp=[],sh=[];for(const e of L.ents){if(e.t==='lift')li.push(Math.round(e.k*1e3)/1e3);if(e.t==='spin')sp.push(Math.round(e.a*1e3)/1e3);if(e.t==='shade')sh.push([r2(e.px),r2(e.py),r2(e.pz),e.off?1:0,e.n||0])}Object.assign(n,{t:r2(L.t),li,sp,sh});if(L.wy!=null)n.wy=r2(L.wy);
      const b=L.boss;if(b)n.b={on:b.on?1:0,st:b.st,tm:r2(b.tm),x:r2(b.px),y:r2(b.py),z:r2(b.pz),hp:b.hp,ex:r2(b.ex),en:r2(b.end),d:b.drops.slice(0,14).map(d=>[r2(d.x),r2(d.z),r2(d.y),r2(d.w)]),w:b.waves.slice(0,3).map(w=>[r2(w.x),r2(w.z),r2(w.r)])}}}
  if(NET.host)Object.assign(n,{c:NET.c,cp:NET.cp,hi:NET.hi,st:G.state==='win'?'win':NET.st,pr:NET.peer||0});
  r.presence({z:{r:NET.host?'h':'g',g:NET.gid,s:NET.host&&!NET.peer?1:0},n}).catch(()=>{});
}
function netTick(){if(NET.st==='off')return;netSend();if(NET.peer){const w=performance.now()-NET.seen,q=peersOf().some(p=>p.peer===NET.peer);if(w>(q?20000:6000)&&!document.hidden)netLost()}}
function netHost(){if(APP&&!NET.lobby)return p2pHost();NET.full=false;NET.host=true;NET.gid=[...crypto.getRandomValues(new Uint8Array(6))].map(v=>'abcdefghijkmnpqrstuvwxyz23456789'[v%32]).join('');NET.st='wait';NET.peer='';NET.ep=0;NET.lk=-1;netSend();netUI()}
function netJoin(id){const h=waiting().find(p=>p.peer===id);if(!h)return netUI();NET.full=false;NET.host=false;NET.gid=zOf(h).g;NET.peer=h.peer;NET.st='wait';NET.ep=0;NET.lk=-1;NET.n=null;NET.seen=performance.now();netSend();netUI()}
function netLeave(){if(NET.lobby&&NET.st!=='off')try{NET.lobby.presence({z:null,n:null}).catch(()=>{})}catch(e){}Object.assign(NET,{st:'off',peer:'',n:null,h:null,host:false,gid:'',full:false});if(APP)p2pClose();if(net())G.mode='solo'}
function netLost(){
  const was=NET.st;NET.peer='';NET.n=null;NET.h=null;if(was==='play'&&(net())){NET.st='lost';show('lost');netCard();return}
  if(NET.host&&was!=='off'){NET.st='wait';netUI()}else{netLeave();netUI()}
}
function netStart(ch,cp=0){NET.ep++;NET.c=ch;NET.cp=cp;NET.st='play';netLoad(ch,cp,NET.hi);netSend()}
function netLoad(ch,cp,role){const keep=G.ch===ch&&cp>0&&net();G.mode='net';G.act=role;G.follow=false;cam.zone=null;NET.rrc=null;NET.h=null;load(ch,cp,keep);show('play');hud()}
/* держим паузу, пока второй грузит уровень или свернул игру */
function netHold(){if(!net()||NET.st!=='play'||G.state==='win')return'';const n=NET.n;if(!n||n.ep!==NET.ep||n.rd!==NET.ep)return'Ждём друга: у него загружается уровень';if(n.aw)return'Друг свернул игру. Ждём';if(performance.now()-NET.seen>2500)return'Связь с другом пропала. Ждём';return''}
function netPre(dt){
  const n=NET.n;if(!n||n.ep!==NET.ep)return;NET.age+=dt;const fresh=n!==NET.used;NET.used=n;
  if(fresh){let ch=0;const m=fin(n.nt)|0;for(const q of L.notes)if(m>>q.k&1&&!G.got.has(q.k)){G.got.add(q.k);ch=1}if(ch)hud();
    for(const id of arr(n.la))if(!L.latch[id]&&L.ents.some(e=>e.id===id||e.to===id))L.latch[id]=1;
    if(NET.rrc!=null&&n.rc!==NET.rrc&&G.act===0){const b=P[1],o=[b.x,b.y,b.z],q=arr(n.rp);if(P[0].on!=='head'&&q.length===3){b.x=fin(q[0],b.x);b.y=fin(q[1],b.y);b.z=fin(q[2],b.z)}NET.rx=true;ring(b);NET.rx=false;[b.x,b.y,b.z]=o}NET.rrc=n.rc}
  if(NET.host)return;
  if(n.t!=null){const d=fin(n.t)+NET.age-L.t;L.t+=Math.abs(d)>.5?d:d*.05}if(L.tide&&n.wy!=null&&L.wy!=null)L.wy+=(fin(n.wy)-L.wy)*.06;
  let a=0,b=0,c=0;const li=arr(n.li),sp=arr(n.sp),sh=arr(n.sh);
  for(const e of L.ents){if(e.t==='lift'){const k=fin(li[a++],e.k);if(!e.auto)e.k+=(cl(k,0,1)-e.k)*.08}if(e.t==='spin'){const d=fin(sp[b++],e.a)-e.a;e.a+=Math.abs(d)>1?d:d*.08}
    if(e.t==='shade'){const s=arr(sh[c++]);if(s.length<4)continue;const d=hyp3(s[0]-e.px,s[1]-e.py,s[2]-e.pz),k=d>4?1:.1;e.px+=(fin(s[0],e.px)-e.px)*k;e.py+=(fin(s[1],e.py)-e.py)*k;e.pz+=(fin(s[2],e.pz)-e.pz)*k;if(e.guard&&e.path[s[4]])e.n=s[4];if(!e.guard){if(!!e.off!==!!s[3]){e.ot=(e.ot||0)+dt;if(e.ot>.7){if(s[3])puff(e.px,e.py,e.pz,60,8,'#3a2c55',4);e.off=s[3];e.ot=0}}else e.ot=0}}}
  if(L.boss)while(c<sh.length&&c<24){const s=arr(sh[c++]);L.ents.push({t:'shade',px:fin(s[0]),py:fin(s[1]),pz:fin(s[2]),hx:fin(s[0]),hy:3,hz:fin(s[2]),x:0,y:1,z:0,off:s[3]?1:0,fz:0})}
}
/* чужой герой: идёт за последним известным положением с поправкой на задержку */
function netMove(p,dt){
  const h=NET.h;p.ringT+=dt;p.cd-=dt;p.inv=0;p.sq*=Math.max(0,1-9*dt);if(!h||!NET.n||NET.n.ep!==NET.ep)return;const dead=h.f&4;
  if(dead){if(!p.dead){puff(p.x,Math.max(p.y+.5,.2),p.z,46,1,p.i?'#ffb04a':'#ff8f78',5,3);sfx.die()}p.dead=1;p.shine=false;p.lr=0;p.gy=-9;return}
  const back=p.dead;p.dead=0;const a=Math.min(NET.age,.16),x=h.x+h.vx*a,y=h.y+(h.f&1?0:h.vy*a),z=h.z+h.vz*a,k=back||hyp3(x-p.x,y-p.y,z-p.z)>4?1:Math.min(1,15*dt);
  p.x+=(x-p.x)*k;p.y+=(y-p.y)*k;p.z+=(z-p.z)*k;p.vx=h.vx;p.vy=h.vy;p.vz=h.vz;p.ang=h.ang;p.ground=!!(h.f&1);p.glide=h.f&8?1:0;p.on=h.f&16?'head':p.ground?'#':'';p.ride=null;const v=Math.hypot(p.vx,p.vz);p.run+=v*dt*2.2;p.mv=Math.min(1,v/4);
  if(p.i===0){const s=!!(h.f&2);if(s!==p.shine){p.shine=s;sfx.light(s);P[1].pt=0}p.lr+=((s?LR:0)-p.lr)*Math.min(1,10*dt)}
  let g=maxH(p.x,p.z,.2);if(g>p.y+.35)g=-99;for(const b of boxes)if(b.o!==p&&over(b,p.x,p.z,.2)&&b.y1<=p.y+.4)g=Math.max(g,b.y1);p.gy=g;
}
function netBoss(b,dt){
  const s=NET.n&&NET.n.ep===NET.ep&&NET.n.b;if(!s||typeof s!=='object')return;b.flash*=Math.max(0,1-4*dt);
  if(s!==NET.bs){NET.bs=s;if(s.on&&!b.on){b.on=true;hiss(1,120,.5);cam.sh=.4;G.talk={i:0,t:0,l:WAKE}}let i=0;while(fin(s.hp,b.hp)<b.hp&&i++<9)bossHit(b,1);
    if(s.st==='slam'&&b.waves.length<arr(s.w).length){cam.sh=.42;hiss(.5,150,.7);puff(fin(s.x),1.2,fin(s.z),90,8,'#3a2c55',9)}
    b.st=['sleep','wake','high','dive','low','slam','hurt','calm'].includes(s.st)?s.st:b.st;b.tm=fin(s.tm);b.ex=fin(s.ex);b.end=fin(s.en);b.drops=arr(s.d).slice(0,16).map(d=>({x:fin(d[0]),z:fin(d[1]),y:fin(d[2]),w:fin(d[3])}));b.waves=arr(s.w).slice(0,3).map(w=>({x:fin(w[0]),z:fin(w[1]),r:fin(w[2],1)}))}
  const k=Math.min(1,10*dt);b.px+=(fin(s.x,b.px)-b.px)*k;b.py+=(fin(s.y,b.py)-b.py)*k;b.pz+=(fin(s.z,b.pz)-b.pz)*k;b.tm+=dt;if(!b.on||b.st==='calm')return;bossHint(b);bossHurt(b,dt,[P[G.act]]);
}
function netUI(){
  const w=NET.st==='off'?waiting().length:0,t=$('bnet');t.textContent=w?'Друг ждёт вас!':'По сети с другом';t.classList.toggle('a',!!w);if(G.state==='net')netCard();
}
function netCard(){
  const back='<button class="b p" data-a="netoff">В меню</button>',inv='<p>Друг открывает эту же страницу у себя и заходит под своим аккаунтом Claude. Сначала пригласите его по почте: кнопка «Поделиться» на claude.ai в браузере или в приложении для компьютера.</p>';
  if(APP&&p2pCard(back))return;
  if(NET.st==='lost')return card(`<h2>Друг отключился</h2><p>${NET.host&&NET.lobby?'Если он снова откроет игру и нажмёт «Друг ждёт вас», вы продолжите с последнего фонаря.':'Можно доиграть главу одному: вторым героем займётся напарник.'}</p><div class="row"><button class="b a" data-a="netsolo">Продолжить одному</button>${back}</div>`);
  if(!NET.ready)return card(`<h2>Игра по сети</h2><p>Подключаюсь…</p><div class="row">${back}</div>`);
  if(!NET.lobby)return card(`<h2>Игра по сети</h2><p>Здесь подключиться не получилось. Сеть работает, когда игра открыта в Claude и вы вошли в аккаунт. По простой ссылке без входа она недоступна.</p>${inv}<div class="row">${back}</div>`);
  if(NET.st==='pick'){const pick=names.map((n,i)=>tile(i,'n')).join('');return card(`<h2>Друг здесь!</h2><div class="row"><button class="b p" data-a="nethero">Вы: ${NET.hi?'Бом':'Мотя'}, друг: ${NET.hi?'Мотя':'Бом'}</button>${back}</div><div class="cg">${pick}</div>`)}
  if(NET.st==='wait')return card(NET.host?`<h2>Ждём друга</h2><p>Игра создана. У друга на главном экране появится кнопка «Друг ждёт вас!».</p>${inv}<div class="row">${back}</div>`:`<h2>Подключились</h2><p>Друг выбирает главу. Сейчас начнём.</p><div class="row">${back}</div>`);
  const ws=waiting();card(`<h2>Игра по сети</h2>${NET.full?'<p>В той игре уже двое.</p>':''}${ws.length?'':inv}<div class="row">${ws.map((p,i)=>`<button class="b a" data-j="${E(p.peer)}">Присоединиться${ws.length>1?' к игре '+(i+1):''}</button>`).join('')}<button class="b ${ws.length?'p':'a'}" data-a="nethost">Создать игру</button>${back}</div>`);
}
/* ---------- связь без сервера игры: браузеры соединяются напрямую (WebRTC), сервер PeerJS только знакомит их по коду ---------- */
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',PRE='zvon-svet-1-',P2={peer:null,conn:null,code:'',st:'',err:'',room:null,try:0,host:false,tm:0,sn:0};
const codeOf=s=>{const m=String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return m.length===5&&[...m].every(c=>ABC.includes(c))?m:''};
/* комната на двоих с теми же вызовами, что и у остальной сетевой части */
function p2pRoom(me){
  let mine={},other=null,seq=0,got=-1,t=null,at=0;const subs=[],fire=()=>subs.forEach(f=>f());
  const self=()=>({peer:me,sameTab:true,kind:'viewer',presence:mine});
  const send=()=>{t=null;const c=P2.conn;if(!c||!c.open||(c.dataChannel&&c.dataChannel.bufferedAmount>65536))return;try{c.send({i:me,s:++seq,p:mine})}catch(e){}};
  return{presence(p){for(const k in p)if(p[k]===null)delete mine[k];else mine={...mine,[k]:p[k]};if(!t)t=setTimeout(send,30);return Promise.resolve()},flush(){clearTimeout(t);send()},
    peers:()=>other?[self(),other]:[self()],onPeers(f){subs.push(f);return()=>{}},onConnection(){return()=>{}},
    take(d){if(!d||typeof d!=='object'||typeof d.i!=='string'||typeof d.s!=='number'||!d.p||typeof d.p!=='object')return;const id=d.i.slice(0,24);if(id===me)return;if(!other||other.peer!==id)got=-1;else if(d.s<=got)return;got=d.s;at=performance.now();other={peer:id,sameTab:false,kind:'viewer',presence:d.p};fire()},
    stale(){if(other&&performance.now()-at>12000){other=null;fire()}},quiet:()=>performance.now()-at};
}
const rid=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(v=>ABC[v%ABC.length]).join('');
const p2pOpt=()=>Object.assign({debug:0},window.ZS_PEER||{});
async function p2pLib(){if(!window.Peer)await js('lib/peerjs.min.js');if(!window.Peer)throw new Error('peerjs')}
function p2pSay(st,err=''){P2.st=st;P2.err=err;if(G.state==='net')netCard()}
function p2pClose(){const p=P2.peer,r=P2.room;if(r)r.flush();clearInterval(P2.tm);P2.sn++;Object.assign(P2,{peer:null,conn:null,room:null,st:'',code:'',host:false});NET.lobby=null;if(p)setTimeout(()=>{try{p.destroy()}catch(e){}},400)}
function p2pBind(c,r){c.on('data',d=>{if(P2.room===r)r.take(d)});c.on('close',()=>{if(P2.conn===c)P2.conn=null});c.on('error',()=>{})}
function p2pRoomOn(){const r=P2.room=p2pRoom(rid(10));NET.lobby=r;r.onPeers(netPeers);clearInterval(P2.tm);P2.tm=setInterval(()=>{r.stale();if(P2.peer&&P2.peer.disconnected&&!P2.peer.destroyed)try{P2.peer.reconnect()}catch(e){}if(!P2.host&&P2.st==='on'&&(!P2.conn||!P2.conn.open||r.quiet()>4000))p2pDial()},2500);return r}
const WHY={net:'Нет связи с сервером, который соединяет игроков. Проверьте интернет и попробуйте ещё раз.',none:'Игры с таким кодом нет. Проверьте буквы: друг должен держать игру открытой.',slow:'Не получилось соединиться напрямую. Так бывает в некоторых мобильных и рабочих сетях. Попробуйте обоим зайти через один Wi-Fi или сменить сеть.',code:'Код состоит из пяти букв и цифр.'};
async function p2pHost(n=0){
  const sn=++P2.sn;p2pSay('open');try{await p2pLib()}catch(e){return p2pSay('',WHY.net)}if(sn!==P2.sn)return;
  const code=rid(5),p=new window.Peer(PRE+code,p2pOpt());P2.peer=p;P2.host=true;const t=setTimeout(()=>{if(sn===P2.sn&&P2.st==='open'){p2pClose();p2pSay('',WHY.net)}},15000);
  p.on('open',()=>{if(sn!==P2.sn||P2.room)return;clearTimeout(t);P2.code=code;p2pRoomOn();P2.st='on';netHost()});
  p.on('connection',c=>{const r=P2.room;if(!r||P2.conn&&P2.conn.open&&r.quiet()<3000){c.on('open',()=>{try{c.send({full:1})}catch(e){}setTimeout(()=>c.close(),500)});return}if(P2.conn)try{P2.conn.close()}catch(e){}P2.conn=c;p2pBind(c,r)});
  p.on('error',e=>{if(sn!==P2.sn)return;if(e.type==='unavailable-id'&&n<4){clearTimeout(t);p.destroy();p2pHost(n+1)}else if(P2.st==='open'){clearTimeout(t);p2pClose();p2pSay('',WHY.net)}});
}
async function p2pJoin(code){
  const sn=++P2.sn;p2pSay('join');try{await p2pLib()}catch(e){return p2pSay('',WHY.net)}if(sn!==P2.sn)return;
  const p=new window.Peer(p2pOpt());P2.peer=p;P2.host=false;P2.code=code;const fail=w=>{if(sn!==P2.sn||P2.st!=='join')return;clearTimeout(t);p2pClose();p2pSay('',w)},t=setTimeout(()=>fail(p.open?WHY.slow:WHY.net),22000);
  p.on('open',()=>{if(sn===P2.sn&&!P2.room){p2pRoomOn();P2.room.onPeers(()=>{if(P2.st!=='join')return;const h=waiting()[0];if(h){clearTimeout(t);P2.st='on';netJoin(h.peer)}});p2pDial()}});
  p.on('error',e=>{if(e.type==='peer-unavailable')fail(WHY.none);else if(['network','server-error','socket-error','socket-closed','browser-incompatible'].includes(e.type))fail(WHY.net)});
}
function p2pDial(){const p=P2.peer,r=P2.room;if(!p||p.destroyed||p.disconnected||!r)return;const c=p.connect(PRE+P2.code,{reliable:false,serialization:'json'});if(!c)return;const o=P2.conn;P2.conn=c;if(o&&!o.open)try{o.close()}catch(e){}p2pBind(c,r);c.on('data',d=>{if(d&&d.full&&P2.st==='join'){p2pClose();p2pSay('','В той игре уже двое.')}});c.on('open',()=>r.flush())}
const linkOf=()=>location.origin+location.pathname.replace(/index\.html$/,'')+'#'+P2.code;
function p2pCard(back){
  if(NET.st==='lost'){card(`<h2>Друг отключился</h2><p>${NET.host?`Пусть он снова откроет игру и введёт код <b class="cd s">${P2.code}</b>: вы продолжите с последнего фонаря.`:'Можно доиграть главу одному: вторым героем займётся напарник.'}</p><div class="row"><button class="b a" data-a="netsolo">Продолжить одному</button>${back}</div>`);return true}
  if(P2.st==='open'||P2.st==='join'){card(`<h2>${P2.st==='open'?'Создаю игру':'Подключаюсь к другу'}</h2><p>Обычно это несколько секунд.</p><div class="row">${back}</div>`);return true}
  if(NET.st==='off'){const v=($('code')||{}).value||'';card(`<h2>Игра по сети</h2>${P2.err?`<p class="er">${P2.err}</p>`:`<p>Один создаёт игру и отправляет другу ${DROID?'код':'ссылку или код'}. Второй открывает эту же игру и вводит код.</p>`}<div class="row"><button class="b a" data-a="nethost">Создать игру</button>${back}</div><div class="row"><input id="code" class="in" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Код друга" aria-label="Код друга" value="${E(v)}"><button class="b" data-p="join">Войти по коду</button></div>`);const i=$('code');i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')p2pEnter()};
    /* клавиатура закрывает пол-экрана: пока вводят код, оставляем наверху только поле и кнопку */
    if(touch){i.onfocus=()=>$('panel').classList.add('typing');i.onblur=()=>setTimeout(()=>$('panel').classList.remove('typing'),250);$('card').querySelector('[data-p=join]').onmousedown=e=>e.preventDefault()}return true}
  if(NET.st==='wait'&&NET.host){const web=!DROID&&/^https?:$/.test(location.protocol);card(`<h2>Ждём друга</h2><p>Код игры:</p><div class="cd" aria-live="polite">${P2.code}</div><p>${web?'Отправьте ссылку или продиктуйте код.':DROID?'Отправьте его или продиктуйте.':'Продиктуйте код.'} Друг открывает игру, нажимает «По сети с другом» и вводит его.</p><div class="row"><button class="b a" data-p="${web?'link':DROID?'send':'copy'}">${web?'Отправить ссылку':DROID?'Отправить код':'Скопировать код'}</button>${back}</div>`);return true}
  return false}
function p2pEnter(){const c=codeOf($('code').value);c?p2pJoin(c):p2pSay('',WHY.code)}
function p2pClick(e){const b=e.target.closest('[data-p]');if(!b)return false;audio();const k=b.dataset.p,ok=()=>{b.textContent='Скопировано'};if(k==='join'){$('panel').classList.remove('typing');p2pEnter()}else if(k==='send')DROID.share('Играем вместе в «Звон и Свет»! Нажми «По сети с другом» и введи код: '+P2.code);else{const x=k==='link'?linkOf():P2.code;if(k==='link'&&navigator.share&&touch)navigator.share({title:'Звон и Свет',text:'Играем вместе! Код: '+P2.code,url:x}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(x).then(ok).catch(()=>{prompt('Скопируйте:',x)});else prompt('Скопируйте:',x)}return true}
/* ---------- кнопки и джойстики на экране ---------- */
const I={j:'<path d="M12 20V5M5 12l7-7 7 7"/>',a0:'<path d="M9 9h6l1 9H8zM10 9V7a2 2 0 0 1 4 0v2M12 12v3M3 13h2M19 13h2M5 6l1.500 1.500M19 6l-1.500 1.500"/>',a1:'<path d="M12 4a5 5 0 0 1 5 5c0 5 2 6 2 7H5c0-1 2-2 2-7a5 5 0 0 1 5-5zM10.500 19.500a1.600 1.600 0 0 0 3 0"/>',sw:'<path d="M4 9h13l-4-4M20 15H7l4 4"/>',fo:'<path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2-5 5-5s5 2 5 5M15 9l3 3-3 3M12 12h6"/>'};
const LB={j:'Прыжок',a0:'Фонарь',a1:'Звон',sw:'Сменить героя',fo:'Позвать напарника'};
const key=(k,i,c='')=>`<button class="k ${c}" data-k="${k}" aria-label="${LB[i]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${I[i]}</svg></button>`;
const joy=(i,c)=>`<div class="stick ${c}" data-s="${i}" role="group" aria-label="Джойстик"><i></i></div>`;
function syncPads(){
  const nt=net(),solo=G.mode!=='duo',el=$('pads'),sh=touch&&G.state==='play';el.hidden=!sh;if(!sh)return;const c=i=>i?'q':'m',sg=solo?'s'+nt+G.act+G.follow+!!L.mini:'d';
  if(el.dataset.s!==sg){el.dataset.s=sg;el.innerHTML=solo?`<div class="pad">${joy(0,c(G.act))}</div><div class="pad btns">${L.mini||nt?'':key('fo','fo','d'+(G.follow?' on':''))+key('sw','sw','d')}${key('0a','a'+G.act,c(G.act))}${key('0j','j',c(G.act))}</div>`
    :`<div class="pad">${joy(0,'m')}<div class="two">${key('0a','a0','m')}${key('0j','j','m')}</div></div><div class="pad"><div class="two">${key('1a','a1','q')}${key('1j','j','q')}</div>${joy(1,'q')}</div>`;for(const [,p] of ptr)if(p.s!=null)p.el=el.querySelector(`[data-s="${p.s}"]`)}
  recalc();
}
function recalc(){
  const now=new Set();for(const [,p] of ptr){if(p.s!=null||p.cam)continue;const e=document.elementFromPoint(p.x,p.y),b=e&&e.closest&&e.closest('.k');b&&now.add(b.dataset.k)}
  for(const k of now)if(!padDown.has(k))tapped.add(k);for(const k of now)if(!padDown.has(k)&&(k==='sw'||k==='fo')){padDown=now;press(k);return}
  padDown=now;for(const b of $('pads').querySelectorAll('.k'))if(b.dataset.k!=='fo')b.classList.toggle('on',now.has(b.dataset.k));
}
function moveStick(p){const r=p.el.getBoundingClientRect(),R=r.width*.36;let x=(p.x-r.left-r.width/2)/R,y=(p.y-r.top-r.height/2)/R;const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}const s=stick[p.s],k=d<.140?0:1;s.x=x*k;s.y=-y*k;p.el.firstChild.style.transform=`translate(${x*R*.9}px,${y*R*.9}px)`}
addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&!touch){touch=true;syncPads();resize()}const t=e.target,st=t.closest&&t.closest('.stick');
  if(t.closest&&t.closest('#pads')){audio();if(t.hasPointerCapture&&t.hasPointerCapture(e.pointerId))t.releasePointerCapture(e.pointerId);const p={x:e.clientX,y:e.clientY};if(st){p.s=+st.dataset.s;p.el=st;st.classList.add('on')}ptr.set(e.pointerId,p);st?moveStick(p):recalc()}
  else if(G.state==='play'&&t.closest&&t.closest('#stage')&&!t.closest('button')){ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,cam:1});cam.drag=(cam.drag||0)+1;cam.keep=0}});
addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(p.s!=null)moveStick(p);else if(p.cam){cam.uy-=dx*.0075;cam.up+=dy*.0050;cam.keep=0}else recalc()});
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{const p=ptr.get(e.pointerId);if(!p)return;ptr.delete(e.pointerId);if(p.s!=null){stick[p.s].x=stick[p.s].y=0;p.el.classList.remove('on');p.el.firstChild.style.transform=''}else if(p.cam)cam.drag=Math.max(0,cam.drag-1);else recalc()});
addEventListener('contextmenu',e=>e.target.closest('#game')&&e.preventDefault());

/* ---------- экраны ---------- */
const E=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NC=LEVELS.CH.length,totals=LEVELS.CH.map(f=>f().total),names=LEVELS.CH.map(f=>f().name);
function hud(){const m=L.mg;$('hname').textContent=m?`${Math.max(0,Math.ceil(m.t))} с`:L.name;$('hcount').textContent=m?`Мотя ${m.sc[0]} : ${m.sc[1]} Бом`:`Ноты ${G.got.size} из ${L.total}`;const r=$('hcount').getBoundingClientRect();if(r.width)$('hint').style.setProperty('--hl',Math.ceil(r.right+10)+'px')}
function show(st){G.state=st;$('title').hidden=st!=='title';$('hud').hidden=st==='title'||G.ch==='title';$('panel').hidden=!['pause','win','help','net','chaps','lost'].includes(st);$('game').classList.toggle('solo',G.mode!=='duo');$('game').classList.toggle('duo',G.mode==='duo');down.clear();ptr.clear();cam.drag=0;stick.forEach(s=>s.x=s.y=0);padDown=new Set();$('pads').dataset.s='';syncPads();resize()}
function start(ch,mode=G.mode,cp=0){audio();wide();if(mode==='net')return netStart(ch,cp);if(NET.st!=='off')netLeave();G.mode=mode;G.act=0;G.follow=false;cam.zone=null;load(ch,cp);show('play');hud()}
function title(){if(NET.st!=='off')netLeave();else if(APP){if(P2.st)p2pClose();P2.err=''}G.mode=save.m==='solo'?'solo':'duo';G.ch='title';load('title');P[0].ang=-.250;P[1].ang=-.050;show('title');netUI()}
const tile=(i,k)=>`<button class="cc" data-${k}="${i}" ${i<save.open?'':'disabled'}><b>${i+1}. ${E(names[i])}</b><span>${i<save.open?`Ноты ${Math.min(save.best[i]||0,totals[i])} из ${totals[i]}`:'Закрыта'}</span></button>`;
function chaps(){show('chaps');card(`<h2>Главы</h2><div class="cg">${names.map((n,i)=>tile(i,'c')).join('')}</div><div class="row"><button class="b p" data-a="chmode">${G.mode==='solo'?'Играю один':'Играем вдвоём на экране'}</button><button class="b p" data-a="title">Назад</button></div>`)}
const card=h=>{$('card').innerHTML=h},QN=['лёгкая','средняя','высокая'],qName=()=>save.q==null?'авто':QN[save.q];
function pause(){show('pause');const nt=net();card(`<h2>Пауза</h2>${nt?'<p>Друг продолжает играть, мир не останавливается.</p>':''}<div class="row"><button class="b a" data-a="resume">Продолжить</button>${L.mini?'':`<button class="b" data-a="cp">${nt?'Вместе с последнего фонаря':'С последнего фонаря'}</button>`}</div><div class="row">${nt?'':`<button class="b p" data-a="mode">${G.mode==='solo'?'Играть вдвоём':'Играть одному'}</button>`}<button class="b p" data-a="help">Управление</button><button class="b p" data-a="gfx">Графика: ${qName()}</button><button class="b p" data-a="menu">В меню</button></div>`)}
function resume(){show('play')}
function help(from){show('help');card(`<h2>Управление</h2><div class="keys"><b>На телефоне</b><span>Джойстик водит героя, рядом его способность и прыжок. Проведите пальцем по самому экрану, и камера повернётся.</span><b>Мотя</b><span>WASD ходить, пробел прыгать и парить, E фонарь</span><b>Бом</b><span>Стрелки ходить, Enter прыгать, правый Shift звонить</span><b>Одному</b><span>Две стрелки (Tab) меняют героя, человечек (F) зовёт напарника. Фонарь горит, даже когда вы управляете Бомом.</span><b>По сети</b><span>${APP?'Каждый играет со своего устройства. Один создаёт игру и отправляет ссылку или код, второй его вводит. Нужен интернет.':'Каждый играет со своего устройства и видит своего героя. Нужны два аккаунта Claude и приглашение в эту игру.'}</span>${APP&&!DROID?'<b>Установить</b><span>Меню браузера, пункт «Установить приложение» или «На экран Домой».</span>':''}<b>Геймпады</b><span>Первый у Моти, второй у Бома. Правый стик вращает камеру.</span><b>Стекло</b><span>Светлое держит только под фонарём, ночное только без него.</span><b>Враги</b><span>Тени прогоняет звон. Дозорных с горящими глазами он лишь оглушает. Свет замораживает всех.</span></div><p>Под героем всегда видно пятно тени: по нему удобно целиться в прыжке.</p><div class="row"><button class="b a" data-a="${from}">Понятно</button></div>`)}
function win(){
  const m=L.mg;sfx.win();if(m){show('win');const [a,b]=m.sc;card(`<h2>${a===b?'Ничья!':a>b?'Мотя победила!':'Бом победил!'}</h2><p>Счёт ${a} : ${b}</p><div class="row"><button class="b a" data-a="again">Ещё раз</button><button class="b p" data-a="menu">В меню</button></div>`);return}
  const i=G.ch;save.best[i]=Math.max(Math.min(save.best[i]||0,totals[i]),G.got.size);save.open=Math.max(save.open,Math.min(NC,i+2));store();show('win');
  const nt=net(),ln=['Маяк стал ближе. Впереди отмели, которые то есть, то нет.','Берег позади. Тропа ныряет в грот, где совсем темно.','Из грота тянет тёплым светом. Там когда-то копали янтарь.','Лестница наверх, и снова небо. Там очень ветрено.','Дальше дорога висит прямо в облаках и вся качается.','Солнце село. Внизу гавань, из неё к маяку ходит паром.','Вот и подножие маяка. Дверь заперта, но снаружи есть ступени.','Окно открыто. Внутри кто-то очень не любит шум.'],wait='<p>Друг выбирает, что дальше.</p>',go=!nt||NET.host;
  card(i<NC-1?`<h2>Глава «${E(L.name)}» пройдена</h2><p>Собрано нот: ${G.got.size} из ${L.total}. ${ln[i]}</p>${go?'':wait}<div class="row">${go?`<button class="b a" data-a="next">Дальше: ${E(names[i+1])}</button>`:''}<button class="b p" data-a="menu">В меню</button></div>`
  :`<h2>Маяк проснулся</h2><p>Теперь он светит всю ночь, а звонит шёпотом. Тишина спит под самым куполом, и ей наконец-то снятся сны.</p><p>Всего нот за игру: ${save.best.reduce((a,b,k)=>a+Math.min(b,totals[k]),0)} из ${totals.reduce((a,b)=>a+b,0)}.</p><div class="row">${nt?'':'<button class="b a" data-a="mini">Сыграть в «Ночной улов»</button>'}<button class="b p" data-a="menu">В меню</button></div>`)}
$('card').addEventListener('click',e=>{if(APP&&p2pClick(e))return;const t=e.target.closest('[data-c],[data-n],[data-j]');if(t){audio();const d=t.dataset;if(d.c)start(+d.c);else if(d.n){if(NET.st==='pick'&&NET.peer)netStart(+d.n)}else netJoin(d.j);return}
  const b=e.target.closest('[data-a]');if(!b)return;audio();({resume,menu:title,netoff:title,nethost:netHost,nethero(){NET.hi^=1;netCard()},netsolo(){netLeave();G.mode='solo';G.follow=true;const m=P[G.act];if(!m.dead&&P[1-G.act].dead)P[1-G.act].dead=.1;show('play')},chmode(){G.mode=save.m=G.mode==='solo'?'duo':'solo';store();chaps()},cp(){if(net()){if(NET.host)netStart(G.ch,G.cp);else{NET.rq++;show('play')}return}load(G.ch,G.cp,true);show('play');hud()},mode(){G.mode=save.m=G.mode==='solo'?'duo':'solo';store();show('play')},help:()=>help('pause'),gfx(){gfx();pause()},pause,title,next:()=>start(G.ch+1),again:()=>start('mini'),mini:()=>start('mini')})[b.dataset.a]()});
const lastCh=()=>save.open>=NC&&save.best[NC-1]?0:Math.min(save.open,NC)-1;
const go=m=>{save.m=m;store();start(lastCh(),m)};$('bduo').onclick=()=>go('duo');$('bsolo').onclick=()=>go('solo');$('bnet').onclick=()=>{audio();show('net');netCard()};$('bch').onclick=()=>{audio();chaps()};
$('bmini').onclick=()=>start('mini');$('bhelp').onclick=()=>help('title');$('bpause').onclick=pause;
$('bsnd').onclick=()=>{audio();save.snd=save.snd?0:1;store();if(master)master.gain.value=save.snd?.8:0;$('sndw').style.opacity=save.snd};$('sndw').style.opacity=save.snd;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.state==='play')pause();if(ac)(document.hidden?ac.suspend():ac.resume()).catch(()=>{})});

/* ---------- холст поверх 3D: реплики, указатель на напарника, отсчёт ---------- */
const cv=$('cv'),c=cv.getContext('2d'),V={cw:0,ch:0,d:1};
function resize(){const port=!APP&&innerHeight>innerWidth*1.050&&touch;$('game').classList.toggle('port',port);const r=$('stage').getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(!r.width||!r.height)return;const ch=Math.abs(V.cw-r.width)>.5||Math.abs(V.ch-r.height)>.5||V.d!==d;if(!ch)return;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);V.cw=r.width;V.ch=r.height;V.d=d;cam.snap=true;if(G3.w)G3.w.resize(V.cw,V.ch,devicePixelRatio||1)}
new ResizeObserver(resize).observe($('stage'));
function overlay(){
  c.setTransform(V.d,0,0,V.d,0,0);c.clearRect(0,0,V.cw,V.ch);const h=G.state==='play'?NET.msg||G.hint:'';if($('hint').textContent!==h){$('hint').textContent=h;$('hint').hidden=!h}
  if(G.state!=='play'||!G3.w||!G3.w.ready)return;const pr=(x,y,z)=>G3.w.project(x,y,z);
  if(G.mode!=='duo'){const o=P[1-G.act],[x,y,f]=pr(o.x,o.y+.5,o.z);if(f<0||x<-10||x>V.cw+10||y<-10||y>V.ch+10){let ax=x-V.cw/2,ay=y-V.ch/2;if(f<0){ax=-ax;ay=Math.abs(ay)+50}const k=Math.min((V.cw/2-34)/Math.abs(ax||1),(V.ch/2-60)/Math.abs(ay||1)),X=V.cw/2+ax*k,Y=V.ch/2+ay*k;c.fillStyle=o.i?'#1f6570':'#e8674f';c.beginPath();c.arc(X,Y,19,0,TAU);c.fill();c.strokeStyle='#fff';c.lineWidth=2.500;c.stroke();c.fillStyle='#fff';c.font='800 18px "Shantell Sans",Nunito,sans-serif';c.textAlign='center';c.fillText(o.i?'Б':'М',X,Y+6);const a=Math.atan2(ay,ax);c.beginPath();c.moveTo(X+Math.cos(a)*29,Y+Math.sin(a)*29);c.lineTo(X+Math.cos(a+.45)*20,Y+Math.sin(a+.45)*20);c.lineTo(X+Math.cos(a-.45)*20,Y+Math.sin(a-.45)*20);c.fill()}}
  if(G.talk){const l=G.talk.l[G.talk.i],w=+l[0],t=l.slice(1),b=L.boss,p=w===2?null:P[w];if(!p||!p.dead){const [x,y0]=w===2?pr(b.px,b.py+1.900,b.pz):pr(p.x,p.y+1.900,p.z),y=y0;
    c.font='500 15px "Shantell Sans",Nunito,sans-serif';c.textAlign='left';const mw=Math.min(250,V.cw*.6),ls=[];let s='';for(const q of t.split(' ')){if(s&&c.measureText(s+' '+q).width>mw){ls.push(s);s=q}else s=s?s+' '+q:q}ls.push(s);const W=Math.max(...ls.map(q=>c.measureText(q).width))+24,H=ls.length*19+15,top=G.hint?$('hint').offsetTop+$('hint').offsetHeight+8:62,X=cl(x-W/2,8,Math.max(8,V.cw-W-8)),Y=cl(y-H-12,top,Math.max(top,V.ch-H-10));
    c.globalAlpha=Math.min(1,G.talk.t*8);c.fillStyle=w===2?'#2b2036':'#fff4dc';c.beginPath();c.roundRect?c.roundRect(X,Y,W,H,13):c.rect(X,Y,W,H);c.fill();if(y-H-12>=top-2&&x>X&&x<X+W){const tx=cl(x,X+18,X+W-18);c.beginPath();c.moveTo(tx-8,Y+H-1);c.lineTo(tx+8,Y+H-1);c.lineTo(tx,Y+H+9);c.fill()}c.fillStyle=w===2?'#e9dcef':w?'#1f5560':'#a83f33';ls.forEach((q,i)=>c.fillText(q,X+12,Y+22+i*19));c.globalAlpha=1}}
  if(L.mg&&L.mg.go>0){c.fillStyle='#fff4dc';c.font='800 90px "Shantell Sans",Nunito,sans-serif';c.textAlign='center';c.fillText(Math.ceil(L.mg.go),V.cw/2,V.ch/2)}
}

/* ---------- 3D: загрузка, сборка уровня, качество ---------- */
const G3={w:null,state:'wait',busy:true};
const bar=(t,k)=>{const e=$('load');e.hidden=t==null;if(t!=null){$('loadt').textContent=t;$('loadb').style.width=Math.max(4,k*100)+'%'}};
async function build3d(){if(!G3.w)return;const l=L,big=G.state!=='title'||!G3.w.ready;G3.busy=true;if(G3.w.same(l))bar(null);else if(big)bar('Строю мир',.02);let ok=false;try{ok=await G3.w.level(l,k=>{if(!G3.w.same(l)||big)bar('Строю мир',k)})}catch(e){console.error(e);fail();return}if(ok&&l===L){G3.busy=false;cam.snap=true;bar(null)}}
function fail(){G3.state='none';G3.busy=true;bar('Не получилось запустить 3D. Обновите страницу или откройте игру в другом браузере.',0);$('loadb').hidden=true}
const js=u=>new Promise((ok,no)=>{const q=document.getElementById('src:'+u);if(q){const e=document.createElement('script');e.textContent=q.textContent;document.head.append(e);q.remove();setTimeout(ok);return}const e=document.createElement('script');e.src=u;e.onload=ok;e.onerror=no;document.head.append(e)});
async function init3d(){
  if(!window.WebGL2RenderingContext)return fail();bar('Загружаю 3D',.05);
  try{await js(APP?'lib/three.min.js':'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js');bar('Загружаю 3D',.4);for(const f of['materials.js','particles.js','post.js','world3d.js'])await js(f);bar('Загружаю 3D',.6);G3.w=window.makeWorld3D(window.THREE,$('gl'),{q:save.q??(touch?1:2),auto:save.q==null})}catch(e){console.error(e);return fail()}
  $('gl').addEventListener('webglcontextlost',e=>{e.preventDefault();fail()});G3.state='ok';G3.w.resize(V.cw,V.ch,devicePixelRatio||1);build3d();
}
function gfx(){save.q=save.q==null?2:save.q>0?save.q-1:null;store();gfxBtn();if(G3.w)G3.w.quality(save.q??(touch?1:2),save.q==null)}
function gfxBtn(){$('bgfx').textContent='Графика: '+qName()}$('bgfx').onclick=gfx;gfxBtn();

/* ---------- приложение: горизонтальный экран, полный экран, установка ---------- */
const alone=()=>!!DROID||matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches||navigator.standalone===true;let wl=null;
/* на телефоне игра всегда лежит на боку: просим полный экран и закрепляем поворот */
async function wide(force){if(!APP||DROID)return;try{if((touch||force)&&!document.fullscreenElement&&!alone()&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen({navigationUI:'hidden'})}catch(e){}try{if(touch&&screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape')}catch(e){}awake()}
async function awake(){try{if(!wl&&navigator.wakeLock&&!document.hidden){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>wl=null)}}catch(e){}}
/* кнопка «Назад» на Android: 1 - игра сама разобралась, 0 - можно закрывать приложение */
window.zsBack=()=>{const b=k=>$('card').querySelector(k);if(G.state==='play'){pause();return 1}if(G.state==='title')return 0;if(G.state==='pause'){resume();return 1}if(G.state==='help'){const q=b('[data-a]');q?q.click():title();return 1}title();return 1};
/* браузер не предложил установку сам: показываем, где она в меню */
function howto(){const u=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(u)||/Mac/.test(u)&&navigator.maxTouchPoints>1,t=ios?'Откройте игру в Safari, нажмите «Поделиться» (квадрат со стрелкой) и выберите «На экран Домой».':touch?'Откройте игру в Chrome, нажмите три точки справа вверху и выберите «Установить приложение» или «Добавить на главный экран». Если игра открыта внутри Telegram или другого приложения, сначала выберите «Открыть в Chrome».':'Откройте игру в Chrome или Edge и нажмите значок установки справа в адресной строке. Он есть и в меню браузера: «Установить Звон и Свет».';show('help');card(`<h2>Установить игру</h2><p>${t}</p><p>После установки игра открывается со своего значка, во весь экран и без интернета.</p><div class="row"><button class="b a" data-a="title">Понятно</button></div>`)}
function shell(){if(!APP)return;let ask=null;const bi=$('binst'),bf=$('bfs'),upr=()=>touch&&innerHeight>innerWidth;
  bi.hidden=alone()||!/^https?:$/.test(location.protocol);addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;bi.hidden=false});addEventListener('appinstalled',()=>{ask=null;bi.hidden=true});bi.onclick=async()=>{if(!ask)return howto();const a=ask;ask=null;a.prompt();try{const r=await a.userChoice;if(r.outcome==='accepted')bi.hidden=true}catch(e){}};
  const fs=()=>{bf.hidden=alone()||!document.documentElement.requestFullscreen;bf.textContent=document.fullscreenElement?'Выйти из полного экрана':'Во весь экран'};bf.onclick=()=>document.fullscreenElement?document.exitFullscreen():wide(true);document.addEventListener('fullscreenchange',fs);fs();
  const rot=()=>{const u=upr();$('rot').hidden=!u;if(u&&G.state==='play')pause()};addEventListener('resize',rot);rot();$('brot').onclick=()=>wide(true);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&G.state==='play')awake()});
  if(!DROID&&navigator.serviceWorker&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{})}

/* ---------- главный цикл ---------- */
function step(dt){time+=dt;if(live()){if(!G.bot)gather(dt);const nt=net();if(nt)netPre(dt);stepEnts(dt);if(live()&&!(L.mg&&L.mg.go>0))for(const i of[1,0])nt&&i!==G.act?netMove(P[i],dt):movePlayer(P[i],inp[i],dt)}camera(dt)}
let last=0,accu=0;
function frame(n){const d=Math.min(.1,(n-last)/1000||0);last=n;const hold=netHold();if(NET.msg!==hold)NET.msg=hold;if(!G.bot&&!G3.busy){if(hold){accu=0;time+=d*.35;camera(Math.max(d,.001))}else if(['pause','help','win','lost'].includes(G.state)&&!live()){accu=0;time+=d*.35}else{accu+=d;let i=0;while(accu>=1/60&&i++<5){step(1/60);accu-=1/60}if(accu>.1)accu=0}}if(G3.w&&G3.w.ready)G3.w.frame(window.game);overlay();requestAnimationFrame(frame)}
const boot=d=>{title();if(d&&d.ch!=null&&d.ch!=='title'&&(LEVELS.CH[d.ch]||d.ch==='mini')){start(d.ch,d.mode,d.cp||0);G.got=new Set(d.got||[]);hud();pause()}requestAnimationFrame(frame)};
window.game={G,G3,NET,P2,follow:followAI,cam,V,inp,fx,step,steer,load,start,kill,get L(){return L},get P(){return P},get time(){return time},get sig(){return sig}};
shell();resize();const hot=window.claude&&window.claude.hot;if(hot&&hot.snapshot)hot.snapshot(()=>G.ch==='title'||net()?{}:{ch:G.ch,mode:G.mode,cp:G.cp,got:[...G.got]});
if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data);init3d();netInit();
})();
