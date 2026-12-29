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
 $('loadtext').textContent=message;
 $('loading').hidden=false;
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
  $('msg').textContent='Starting camera...';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('Camera API unavailable in this browser');
  const st=await navigator.mediaDevices.getUserMedia({
   video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false
  });
  v.srcObject=st;
  await v.play();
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
 try{await document.documentElement.requestFullscreen()}catch(e){}
 try{if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape')}catch(e){}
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
function ui(ew,record,menuVis,mx,my){
 const u=H/100;
 btn(record,'quit','Quit',ew*.04,u*4,ew*.14,u*11,'rgba(165,58,50,.9)');
 btn(record,'center','Recenter',ew*.41,u*4,ew*.18,u*11,'rgba(37,99,235,.88)');
 btn(record,'tut','Tutorial',ew*.80,u*4,ew*.16,u*11);
 if(menuVis){
  const cx=ew/2+mx,cy=H/2+my,w=ew*.20,h=u*24;
  [['mc','Minecraft'],['wifi','WiFi Map'],['yt','YouTube.com'],['center','Recenter']]
   .forEach((b,i)=>btn(record,b[0],b[1],cx+(i-2)*(w+ew*.02)+ew*.01,cy-h/2,w,h));
 }
 if(tut){
  const x=ew*.08,y=H*.18;
  g.fillStyle='rgba(15,19,24,.94)';rrect(x,y,ew*.84,H*.52,u*3);g.fill();
  g.fillStyle='#fff';g.textAlign='left';g.font=Math.round(Math.min(u*4.6,ew*.032))+'px system-ui';
  ['How to use','Point with only your index finger.','Hold on a button for 0.8s to click.','Pinch thumb + middle finger to drag the menu.','Tap Recenter at the top anytime to bring','the menu back directly in front of you.']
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
}

function gesture(P){
 const n=performance.now(),dt=prev?Math.min(100,n-prev):16;prev=n;cur=null;
 if(!P){grab=null;dw={id:null,t:0};return}
 const d=(a,b)=>Math.hypot(P[a].x-P[b].x,P[a].y-P[b].y),ext=(t,j)=>d(0,t)>d(0,j)*1.15,palm=d(0,9);
 if(palm<1){grab=null;dw={id:null,t:0};return}
 const pinch=d(4,12)<palm*(grab?.55:.38)&&!ext(16,14)&&!ext(20,18);
 if(pinch){
  const m={x:(P[4].x+P[12].x)/2,y:(P[4].y+P[12].y)/2};
  if(grab){
   const s=1.4/F,dx=m.x-grab.x,dy=m.y-grab.y;
   const camR=qRot([1,0,0],curQ),camU=qRot([0,1,0],curQ);
   homeDir=vNorm([
    homeDir[0]+camR[0]*dx*s-camU[0]*dy*s,
    homeDir[1]+camR[1]*dx*s-camU[1]*dy*s,
    homeDir[2]+camR[2]*dx*s-camU[2]*dy*s
   ]);
  }
  grab=m;dw={id:null,t:0};return;
 }
 grab=null;
 if(ext(8,6)&&!ext(12,10)&&!ext(16,14)&&!ext(20,18)){
  cur=P[8];const b=hit(cur),id=b?b.id:null;
  if(id!==dw.id)dw={id,t:0};
  else if(id&&dw.t<800){dw.t+=dt;if(dw.t>=800){navigator.vibrate&&navigator.vibrate(30);acts[id]()}}
 }else dw={id:null,t:0};
}
c.addEventListener('pointerup',e=>{
 if(!running)return;
 const r=W/innerWidth,rawX=e.clientX*r,y=e.clientY*r,ew=split?W/2:W;
 const x=split?(rawX>=ew?rawX-ew:rawX):rawX;
 const b=hit({x,y});
 if(b&&acts[b.id])acts[b.id]();
});
