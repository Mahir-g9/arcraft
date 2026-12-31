const $=i=>document.getElementById(i),v=$('v'),c=$('c'),g=c.getContext('2d');
const sm=document.createElement('canvas'),smg=sm.getContext('2d');
let split=false,lm=null,hands=null,lastVTime=-1,lastDetTs=0,nextT=0,detErrs=0;
let W=0,H=0,F=500,err='',errAt=0,status='',off=0,starting=false,running=false,dead=false;
let tut=false,dw={id:null,t:0},grab=null,hits=[],cur=null,prev=0;
let curQ=[0,0,0,1],homeDir=[0,0,-1],got=false,set=false,sAng=0,startAt=0,needCenter=false;

const S2=Math.SQRT1_2,Q1=[-S2,0,0,S2];
const qMul=(a,b)=>[
 a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
 a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
 a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
 a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]
];
const qConj=q=>[-q[0],-q[1],-q[2],q[3]];
const qNorm=q=>{const l=Math.hypot(q[0],q[1],q[2],q[3])||1;return[q[0]/l,q[1]/l,q[2]/l,q[3]/l]};
const vNorm=u=>{const l=Math.hypot(u[0],u[1],u[2])||1;return[u[0]/l,u[1]/l,u[2]/l]};
const qDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
function qSlerp(a,b,t){
 let d=qDot(a,b),bx=b[0],by=b[1],bz=b[2],bw=b[3];
 if(d<0){d=-d;bx=-bx;by=-by;bz=-bz;bw=-bw}
 if(d>0.9995)return qNorm([a[0]+(bx-a[0])*t,a[1]+(by-a[1])*t,a[2]+(bz-a[2])*t,a[3]+(bw-a[3])*t]);
 const th=Math.acos(Math.min(1,d)),sn=Math.sin(th),wa=Math.sin((1-t)*th)/sn,wb=Math.sin(t*th)/sn;
 return qNorm([a[0]*wa+bx*wb,a[1]*wa+by*wb,a[2]*wa+bz*wb,a[3]*wa+bw*wb]);
}
function qRot(u,q){
 const vx=u[0],vy=u[1],vz=u[2],qx=q[0],qy=q[1],qz=q[2],qw=q[3];
 const ix=qw*vx+qy*vz-qz*vy,iy=qw*vy+qz*vx-qx*vz,iz=qw*vz+qx*vy-qy*vx,iw=-qx*vx-qy*vy-qz*vz;
 return[ix*qw-iw*qx-iy*qz+iz*qy,iy*qw-iw*qy-iz*qx+ix*qz,iz*qw-iw*qz-ix*qy+iy*qx];
}
function qFromYXZ(x,y,z){
 const c1=Math.cos(x*.5),c2=Math.cos(y*.5),c3=Math.cos(z*.5);
 const s1=Math.sin(x*.5),s2=Math.sin(y*.5),s3=Math.sin(z*.5);
 return[
  s1*c2*c3+c1*s2*s3,
  c1*s2*c3-s1*c2*s3,
  c1*c2*s3-s1*s2*c3,
  c1*c2*c3+s1*s2*s3
 ];
}
function qAxis(ax,ay,az,ang){const s=Math.sin(ang*.5);return[ax*s,ay*s,az*s,Math.cos(ang*.5)]}

function readScrAngle(){
 const deg=(screen.orientation&&typeof screen.orientation.angle==='number')?screen.orientation.angle:(typeof window.orientation==='number'?window.orientation:0);
 return deg*Math.PI/180;
}
function onScr(){
 const na=readScrAngle();
 if(na!==sAng){sAng=na;if(performance.now()-startAt<1500)needCenter=true}
}
function recenter(){homeDir=vNorm(qRot([0,0,-1],curQ));off=0}
function setErr(m,ttl=4500){err=m;errAt=ttl?performance.now()+ttl:0}
function setLoading(message){
 status=message;
 vlog(message);
}
function clearLoading(){
 status='';
 $('loading').hidden=true;
}
function camReady(){return v.readyState>=2&&v.videoWidth>0&&v.videoHeight>0}
function stopStream(){
 if(v.srcObject){try{v.srcObject.getTracks().forEach(t=>t.stop())}catch(e){}v.srcObject=null}
}
function closeHands(){
 if(hands){try{hands.close&&hands.close()}catch(e){}hands=null}
}
function ori(e){
 if(e.alpha==null||e.beta==null||e.gamma==null)return;
 const r=Math.PI/180;
 const rawQ=qNorm(qMul(qMul(qFromYXZ(e.beta*r,e.alpha*r,-e.gamma*r),Q1),qAxis(0,0,1,-sAng)));
 if(!got){curQ=rawQ;got=true}
 else{
  const ang=2*Math.acos(Math.min(1,Math.abs(qDot(curQ,rawQ))));
  const k=Math.min(1,0.16+ang*1.8);
  curQ=qSlerp(curQ,rawQ,k);
 }
 if(!set||needCenter){recenter();set=true;needCenter=false}
}
function onUnhand(e){
 if(!running)return;
 const m=e&&e.reason?(e.reason.message||String(e.reason)):'Async error';
 if(/mediapipe|wasm|hand|vision/i.test(m)){e.preventDefault();setErr('Hand tracking error (touch still works)');closeHands()}
}
async function loadHands(){
 try{
  setLoading('Loading hand tracking library...');
  const m=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
  if(dead)return;
  setLoading('Loading hand tracking runtime...');
  const fs=await m.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  if(dead)return;
  setLoading('Loading hand tracking model...');
  const inst=await m.HandLandmarker.createFromOptions(fs,{
   baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate:'CPU'},
   runningMode:'VIDEO',numHands:1
  });
  if(dead){try{inst.close&&inst.close()}catch(e){}return}
  hands=inst;detErrs=0;lastDetTs=0;lastVTime=-1;clearLoading();
 }catch(e){
  clearLoading();
  setErr('Hand tracking unavailable (touch still works)',5000);
 }
}

async function start(s){
 if(starting||running)return;
 starting=true;split=s;dead=false;
 setLoading('Requesting camera access...');
 $('full').disabled=$('split').disabled=true;
 $('msg').textContent='Requesting camera access...';
 try{
  if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==='function'){
   await DeviceOrientationEvent.requestPermission();
  }
 }catch(e){}
 try{
  $('msg').textContent='Starting camera...';vlog('Asking for camera');setTimeout(()=>{if(!camReady())vlog('No camera picture after 8s. readyState='+v.readyState)},8000);
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('Camera API unavailable in this browser');
  const get=o=>Promise.race([navigator.mediaDevices.getUserMedia(o),new Promise((_,no)=>setTimeout(()=>no(new Error('Camera did not answer, close other tabs and apps using it')),8000))]);
  let st;
  try{st=await get({video:{facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:480}},audio:false})}
  catch(e){st=await get({video:true,audio:false})}
  v.muted=true;v.srcObject=st;
  v.play().catch(()=>addEventListener('pointerdown',()=>v.play(),{once:true}));
 }catch(e){
  stopStream();
  clearLoading();
  $('msg').textContent='Could not start camera: '+(e&&e.message?e.message:String(e))+'. Allow camera access and use HTTPS.';
  $('full').disabled=$('split').disabled=false;
  starting=false;
  return;
 }
 sAng=readScrAngle();startAt=performance.now();needCenter=true;
 addEventListener('deviceorientation',ori);
 addEventListener('orientationchange',onScr);
 addEventListener('unhandledrejection',onUnhand);
 if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',onScr);
 try{document.documentElement.requestFullscreen().then(()=>screen.orientation.lock('landscape')).catch(()=>{})}catch(e){}
 
 sAng=readScrAngle();
 setLoading('Starting VR view...');
 $('s').style.display='none';
 running=true;starting=false;prev=performance.now();
 requestAnimationFrame(loop);
 loadHands();
}
$('full').onclick=()=>start(false);$('split').onclick=()=>start(true);
$('youtube').onclick=()=>location.href='https://www.youtube.com';

function go(url){
 dead=true;running=false;
 closeHands();stopStream();
 removeEventListener('deviceorientation',ori);
 removeEventListener('orientationchange',onScr);
 removeEventListener('unhandledrejection',onUnhand);
 if(screen.orientation&&screen.orientation.removeEventListener)screen.orientation.removeEventListener('change',onScr);
 location.href=url;
}
const acts={
 notes:()=>toggle('notes'),calc:()=>toggle('calc'),clock:()=>toggle('clock'),photos:()=>toggle('photos'),
 slice:startGame,endgame:()=>game=null,
 quit:()=>go('index.html?apps'),tut:()=>tut=!tut,
 mc:()=>go('index.html?apps/minecraft'),wifi:()=>go('index.html?apps/wifi'),
 yt:()=>$('youtube').click(),center:recenter
};

function rrect(x,y,w,h,r){
 if(g.roundRect){g.beginPath();g.roundRect(x,y,w,h,r);return}
 r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);
 g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);
 g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();
}
function btn(record,id,label,x,y,w,h,col){
 const hot=dw.id===id;
 g.fillStyle=hot?'#3b82f6':col||'rgba(22,27,34,.88)';
 rrect(x,y,w,h,h*.22);g.fill();
 g.fillStyle='#fff';g.font='600 '+Math.round(Math.min(h*.3,w*.17))+'px system-ui';
 g.textAlign='center';g.textBaseline='middle';g.fillText(label,x+w/2,y+h/2);
 if(record)hits.push({id,x,y,w,h});
}
// --- v0.4 apps ---
const wins={},fc=document.createElement('canvas'),fg=fc.getContext('2d',{willReadFrequently:true});
fc.width=64;fc.height=36;
let prevF=null,calc='',note=localStorageGet(),game=null,photo=null,pinched=false,trail=[],ac=null;
function localStorageGet(){try{return localStorage.getItem('vrnote')||''}catch(e){return''}}
function flow(){
 fg.drawImage(v,0,0,64,36);
 const d=fg.getImageData(0,0,64,36).data,f=new Float32Array(2304);
 for(let i=0;i<2304;i++)f[i]=d[i*4]+d[i*4+1]+d[i*4+2];
 if(prevF){
  let best=1e12,bx=0,by=0,zero=0;
  for(let y=-5;y<=5;y++)for(let x=-7;x<=7;x++){
   let e=0;
   for(let j=6;j<30;j+=2)for(let i=8;i<56;i+=2)e+=Math.abs(f[j*64+i]-prevF[(j-y)*64+i-x]);
   if(!x&&!y)zero=e;
   if(e<best){best=e;bx=x;by=y}
  }
  if(best<zero*.92){
   const k=1.2/64;
   curQ=qNorm(qMul(qMul(curQ,qAxis(0,1,0,bx*k)),qAxis(1,0,0,by*k)));
  }
 }
 prevF=f;
}
function beep(f){
 try{ac=ac||new AudioContext();ac.resume();const o=ac.createOscillator(),a=ac.createGain();
 o.frequency.value=f;a.gain.setValueAtTime(.15,ac.currentTime);a.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.15);
 o.connect(a);a.connect(ac.destination);o.start();o.stop(ac.currentTime+.15)}catch(e){}
}
function toggle(n){if(wins[n])delete wins[n];else wins[n]={x:0,y:H*.22}}
function press(id){
 const [a,k]=id.split(':');
 if(a==='k'){
  if(k==='=')try{calc=String(Function('return '+calc)())}catch(e){calc=''}
  else calc=k==='C'?'':calc+k;
 }else if(a==='n'){
  note=k==='DEL'?note.slice(0,-1):note+(k==='SPACE'?' ':k);
  try{localStorage.setItem('vrnote',note)}catch(e){}
 }else if(a==='x')delete wins[k];
 else if(a==='pick'){
  const i=document.createElement('input');i.type='file';i.accept='image/*';
  i.onchange=()=>{const m=new Image();m.onload=()=>photo=m;m.src=URL.createObjectURL(i.files[0])};i.click();
 }else if(acts[id])acts[id]();
 beep(600);
}
function drawWins(ew,record,cx,cy){
 const u=H/100;
 for(const n in wins){
  const w=Math.min(ew*.7,u*80),h=u*52,x=cx+wins[n].x-w/2,y=cy+wins[n].y-h/2;
  g.fillStyle='rgba(15,19,24,.94)';rrect(x,y,w,h,u*2);g.fill();
  btn(record,'bar:'+n,n.toUpperCase(),x,y,w-u*10,u*9);
  btn(record,'x:'+n,'X',x+w-u*10,y,u*10,u*9,'#a53a32');
  const text=(t,ty,sz)=>{g.fillStyle='#fff';g.font=Math.round(sz)+'px system-ui';g.textAlign='center';g.fillText(t,x+w/2,ty,w*.95)};
  const grid=(keys,cols,top,pre)=>{const kw=w/cols,kh=(h-top)/Math.ceil(keys.length/cols);
   keys.forEach((k,i)=>btn(record,pre+k,k,x+i%cols*kw+2,y+top+Math.floor(i/cols)*kh+2,kw-4,kh-4))};
  if(n==='clock'){const d=new Date();text(d.toLocaleTimeString(),y+h*.5,u*11);text(d.toDateString(),y+h*.75,u*5)}
  if(n==='calc'){text(calc||'0',y+u*15,u*7);grid([...'789/456*123-C0=+.'],4,u*21,'k:')}
  if(n==='notes'){text(note.slice(-36)||'Type below',y+u*15,u*5);grid([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ','SPACE','DEL'],7,u*21,'n:')}
  if(n==='photos'){
   if(photo){const k=Math.min(w/photo.width,(h-u*20)/photo.height);g.drawImage(photo,x+(w-photo.width*k)/2,y+u*10,photo.width*k,photo.height*k)}
   btn(record,'pick:1','Tap screen here to pick',x+u*4,y+h-u*10,w-u*8,u*9);
  }
 }
}
function startGame(){for(const n in wins)delete wins[n];game={orbs:[],next:0,score:0,miss:0,last:0};trail=[]}
function playGame(ew,now,tip){
 const G=game,dt=Math.min(.05,(now-(G.last||now))/1000);G.last=now;
 if(now>G.next&&G.miss<5){G.next=now+800;G.orbs.push({x:.2+Math.random()*.6,y:1.05,vx:(Math.random()-.5)*.2,vy:-1.1-Math.random()*.3,h:Math.random()*360})}
 if(tip)trail.push({x:tip.x/ew,y:tip.y/H});else trail=[];
 if(trail.length>7)trail.shift();
 const a=trail[trail.length-2],b=trail[trail.length-1];
 G.orbs=G.orbs.filter(o=>{
  o.vy+=1.1*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;
  if(a&&b){
   const dx=(b.x-a.x)*ew,dy=(b.y-a.y)*H,px=(o.x-a.x)*ew,py=(o.y-a.y)*H;
   const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));
   if(Math.hypot(dx,dy)>H*.04&&Math.hypot(px-dx*t,py-dy*t)<H*.07){G.score++;beep(300+o.h*2);return false}
  }
  if(o.y>1.15&&o.vy>0){G.miss++;return false}
  return true;
 });
}
function drawGame(ew,record){
 for(const o of game.orbs){g.fillStyle='hsl('+o.h+',90%,60%)';g.beginPath();g.arc(o.x*ew,o.y*H,H*.055,0,6.283);g.fill()}
 g.strokeStyle='#7df9ff';g.lineCap='round';
 trail.forEach((q,i)=>{if(!i)return;const a=trail[i-1];g.lineWidth=H*.004*i;g.beginPath();g.moveTo(a.x*ew,a.y*H);g.lineTo(q.x*ew,q.y*H);g.stroke()});
 g.fillStyle='#fff';g.font='700 '+Math.round(H*.05)+'px system-ui';g.textAlign='center';
 g.fillText((game.miss>=5?'Game over  ':'')+'Score '+game.score+'  Miss '+game.miss+'/5',ew/2,H*.22);
 btn(record,'endgame','Exit game',ew*.38,H*.85,ew*.24,H*.11);
}
function ui(ew,record,menuVis,mx,my){
 const u=H/100;
 btn(record,'quit','Quit',ew*.04,u*4,ew*.14,u*11,'rgba(165,58,50,.9)');
 btn(record,'center','Recenter',ew*.41,u*4,ew*.18,u*11,'rgba(37,99,235,.88)');
 btn(record,'tut','Tutorial',ew*.80,u*4,ew*.16,u*11);
 if(game)drawGame(ew,record);
 else if(menuVis){
  const cx=ew/2+mx,cy=H/2+my,w=ew*.18,h=u*14;
  [['notes','Notes'],['calc','Calculator'],['clock','Clock'],['photos','Photos'],['slice','Slice game'],['mc','Minecraft'],['wifi','WiFi Map'],['yt','YouTube']]
   .forEach((q,i)=>btn(record,q[0],q[1],cx+(i%4-2)*(w+4),cy-u*30+Math.floor(i/4)*(h+4),w,h));
  drawWins(ew,record,cx,cy);
 }
 if(tut){
  const x=ew*.08,y=H*.18;
  g.fillStyle='rgba(15,19,24,.94)';rrect(x,y,ew*.84,H*.52,u*3);g.fill();
  g.fillStyle='#fff';g.textAlign='left';g.font=Math.round(Math.min(u*4.6,ew*.032))+'px system-ui';
  ['How to use','Pinch thumb + index finger to click.','Pinch a window title and move to drag it.','In the game, swipe your index finger.','Tap Recenter at the top anytime to bring','the menu back directly in front of you.']
   .forEach((t,i)=>g.fillText(t,x+ew*.04,y+H*.07+i*H*.072));
 }
}
function hand(P){
 const s=Math.hypot(P[9].x-P[0].x,P[9].y-P[0].y);if(s<1)return;
 g.lineCap=g.lineJoin='round';g.strokeStyle=g.fillStyle='#f4f4f4';
 g.beginPath();[0,1,5,9,13,17].forEach((i,k)=>k?g.lineTo(P[i].x,P[i].y):g.moveTo(P[i].x,P[i].y));
 g.closePath();g.lineWidth=s*.3;g.fill();g.stroke();
 [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]].forEach(f=>{
  for(let k=1;k<4;k++){g.beginPath();g.moveTo(P[f[k-1]].x,P[f[k-1]].y);g.lineTo(P[f[k]].x,P[f[k]].y);g.lineWidth=s*(.3-k*.035);g.stroke()}
 });
}
const hit=p=>[...hits].reverse().find(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h);

function loop(now){
 if(dead||!running)return;
 requestAnimationFrame(loop);
 const r=Math.min(devicePixelRatio||1,1.5),tw=Math.max(1,Math.round(innerWidth*r)),th=Math.max(1,Math.round(innerHeight*r));
 if(c.width!==tw||c.height!==th){c.width=tw;c.height=th}
 W=c.width;H=c.height;
 if(err&&errAt&&now>errAt){err='';errAt=0}
 if(!camReady()){
  g.fillStyle='#000';g.fillRect(0,0,W,H);
  g.fillStyle='#cbd5e1';g.font=Math.round(Math.max(14,H*.04))+'px system-ui';g.textAlign='center';g.textBaseline='middle';
  g.fillText('Waiting for camera frame...',W/2,H/2);
  return;
 }
 if(hands&&v.currentTime!==lastVTime&&now>nextT){
  lastVTime=v.currentTime;
  const sw=256,sh=Math.max(1,Math.round(sw*v.videoHeight/v.videoWidth));
  if(sm.width!==sw||sm.height!==sh){sm.width=sw;sm.height=sh}
  try{
   smg.drawImage(v,0,0,sw,sh);
   const t0=performance.now();
   const ts=Math.max(lastDetTs+1,Math.round(t0));
   lastDetTs=ts;
   const res=hands.detectForVideo(sm,ts);
   const t1=performance.now();
   detErrs=0;
   nextT=t1+Math.max(35,(t1-t0)*2.2);
   const n=res&&res.landmarks&&res.landmarks[0];
   if(!n||!n.length)lm=null;
   else lm=n.map((p,i)=>{
    if(!lm||lm.length!==n.length)return{x:p.x,y:p.y};
    const k=Math.min(1,.3+Math.hypot(p.x-lm[i].x,p.y-lm[i].y)*14);
    return{x:lm[i].x+(p.x-lm[i].x)*k,y:lm[i].y+(p.y-lm[i].y)*k};
   });
  }catch(x){
   lm=null;detErrs++;nextT=performance.now()+500;
   if(detErrs>=5){closeHands();setErr('Hand tracking paused (touch still works)',4500)}
  }
 }
 const eyes=split?2:1,ew=W/eyes,sc=Math.max(ew/v.videoWidth,H/v.videoHeight);
 const dw_=v.videoWidth*sc,dh=v.videoHeight*sc,ox=(ew-dw_)/2,oy=(H-dh)/2;
 F=Math.max(dw_,dh)/1.2;

 if(!got&&now-startAt>1500){flow();if(needCenter){recenter();needCenter=false}}

 const L=qRot(homeDir,qConj(curQ));
 let menuVis=false,mx=0,my=0;
 if(L[2]<-0.05){menuVis=true;mx=(L[0]/-L[2])*F;my=(-L[1]/-L[2])*F}
 if(!grab&&!tut&&(!menuVis||Math.abs(mx)>ew*.65||Math.abs(my)>H*.65)){
  if(!off)off=now;
  else if(now-off>2500){recenter();menuVis=true;mx=0;my=0}
 }else off=0;

 hits=[];
 const P=lm&&lm.map(p=>({x:ox+p.x*dw_,y:oy+p.y*dh}));
 const msg=err||status;
 for(let e=0;e<eyes;e++){
  g.save();g.beginPath();g.rect(e*ew,0,ew,H);g.clip();g.translate(e*ew,0);
  g.drawImage(v,ox,oy,dw_,dh);
  ui(ew,true,menuVis,mx,my);
  if(msg){
   g.fillStyle='rgba(0,0,0,.55)';const fs=Math.round(Math.max(12,H*.038));
   g.font='600 '+fs+'px system-ui';g.textAlign='center';g.textBaseline='middle';
   const tw_=Math.min(ew*.92,g.measureText(msg).width+fs*1.2);
   rrect((ew-tw_)/2,H*.90-fs*.85,tw_,fs*1.7,fs*.5);g.fill();
   g.fillStyle='#fff';g.fillText(msg,ew/2,H*.90);
  }
  P&&hand(P);
  if(cur){g.strokeStyle='#3b82f6';g.lineWidth=H*.012;g.beginPath();g.arc(cur.x,cur.y,H*.025,-1.57,-1.57+6.283*Math.min(1,dw.t/800));g.stroke()}
  g.restore();
 }
 if(split){g.fillStyle='#000';g.fillRect(W/2-2,0,4,H)}
 gesture(P);
 if(game)playGame(ew,now,P&&P[8]);
}

function gesture(P){
 cur=null;
 if(!P){pinched=false;grab=null;return}
 const d=(i,j)=>Math.hypot(P[i].x-P[j].x,P[i].y-P[j].y);
 const on=d(4,8)<d(0,9)*(pinched?.5:.32);
 const m={x:(P[4].x+P[8].x)/2,y:(P[4].y+P[8].y)/2};
 cur=m;
 if(on&&!pinched){
  const h=hit(m);
  if(h){if(h.id.startsWith('bar:'))grab={n:h.id.slice(4),x:m.x,y:m.y};else press(h.id)}
 }else if(on&&grab&&wins[grab.n]){
  wins[grab.n].x+=m.x-grab.x;wins[grab.n].y+=m.y-grab.y;grab.x=m.x;grab.y=m.y;
 }
 if(!on)grab=null;
 pinched=on;
}
c.addEventListener('pointerup',e=>{
 if(!running)return;
 const r=W/innerWidth,rawX=e.clientX*r,y=e.clientY*r,ew=split?W/2:W;
 const x=split?(rawX>=ew?rawX-ew:rawX):rawX;
 const b=hit({x,y});
 if(b)press(b.id);
});
