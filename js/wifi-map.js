(function(){
var CELL=1,EYE=1.35,STEP=0.7;
var COL=['#2e9e5b','#d9a21b','#cf4a42'];
var LEG={ping:'Ping: green <40 ms (gaming) · yellow <90 · red 90+',jitter:'Jitter: green <10 ms (smooth) · yellow <30 · red 30+',speed:'Speed: green 25+ Mbps (movies/downloads) · yellow 8-25 · red <8'};
var root,vid,cv,mapc,mctx,startEl,hudEl,stEl,bestEl,arEl,legEl,toastEl,noteEl,scanBtn,renderer,scene,camera,built=false,xrOK=false,tt=null;
var world,trailPos,trailCol,trailGeo,MAXSEG=3000,TW=0.035;var ringGeo=new THREE.CircleGeometry(0.13,24).rotateX(-Math.PI/2);
var S={gen:0,samples:new Map(),mode:null,sess:null,stream:null,closing:false};
var _f=new THREE.Vector3(),_u=new THREE.Vector3(),zee=new THREE.Vector3(0,0,1),eul=new THREE.Euler(),q0=new THREE.Quaternion(),q1=new THREE.Quaternion(-Math.sqrt(.5),0,0,Math.sqrt(.5));

var CSS=[
'#wf{position:fixed;inset:0;z-index:70;display:none;--bg:#0f1318;--s1:#161b22;--s2:#1e252e;--ln:#2c3541;--tx:#e6ebf1;--mu:#8d9aab;--pri:#3b82f6;--good:#2e9e5b;--warn:#d9a21b;--bad:#cf4a42;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--tx);touch-action:none;-webkit-user-select:none;user-select:none}',
'#wf video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none}',
'#wf-cv{position:absolute;inset:0;width:100%;height:100%}',
'#wf-start{position:absolute;inset:0;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}',
'.wf-card{width:100%;max-width:420px;display:flex;flex-direction:column;gap:10px}',
'.wf-kicker{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--pri)}',
'.wf-h1{margin:0;font-size:26px;font-weight:600}',
'.wf-lead{margin:0;font-size:15px}',
'.wf-list{margin:0;padding-left:18px;color:var(--mu);font-size:14px;display:flex;flex-direction:column;gap:4px}',
'.wf-fine{margin:0;font-size:12px;color:var(--mu)}',
'.wf-btn{height:44px;padding:0 14px;border-radius:6px;border:1px solid var(--ln);background:var(--s2);color:var(--tx);font:600 14px system-ui,sans-serif;cursor:pointer}',
'.wf-btn:active{background:var(--ln)}.wf-btn:disabled{opacity:.6}',
'.wf-pri{background:var(--pri);border-color:var(--pri);color:#fff}.wf-pri:active{background:#2f6fd8}',
'#wf-hud{position:absolute;inset:0;display:none;pointer-events:none}',
'#wf-hud button,#wf-map{pointer-events:auto}',
'#wf-bar{position:absolute;top:0;left:0;right:0;box-sizing:border-box;padding:env(safe-area-inset-top) 12px 0 4px;height:calc(44px + env(safe-area-inset-top));background:rgba(15,19,24,.94);border-bottom:1px solid var(--ln);display:flex;align-items:center;gap:8px}',
'.wf-ib{width:44px;height:44px;border:0;background:none;color:var(--tx);font-size:16px;cursor:pointer}',
'.wf-title{flex:1;font-weight:600;font-size:15px}',
'.wf-tag{font-size:11px;font-weight:600;letter-spacing:.06em;color:var(--mu);border:1px solid var(--ln);border-radius:4px;padding:2px 6px}',
'#wf-info{position:absolute;top:calc(52px + env(safe-area-inset-top));left:8px;right:156px;display:flex;flex-direction:column;gap:6px}',
'.wf-p{background:rgba(15,19,24,.92);border:1px solid var(--ln);border-radius:6px;padding:7px 10px;font-size:13px;line-height:1.35}',
'.wf-best{display:flex;align-items:center;gap:8px}',
'#wf-ar{display:inline-block;font-size:16px;color:var(--pri)}',
'.wf-leg{font-size:11px;color:var(--mu)}',
'#wf-map{position:absolute;top:calc(52px + env(safe-area-inset-top));right:8px;width:140px;height:140px;border:1px solid var(--ln);border-radius:6px;background:rgba(15,19,24,.92)}',
'#wf-map.big{width:min(92vw,70vh);height:min(92vw,70vh)}',
'#wf-bot{position:absolute;left:0;right:0;bottom:0;padding:10px 10px calc(10px + env(safe-area-inset-bottom));background:rgba(15,19,24,.94);border-top:1px solid var(--ln);display:flex;flex-direction:column;gap:8px}',
'.wf-cells{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
'.wf-c{background:var(--s1);border:1px solid var(--ln);border-left:4px solid var(--ln);border-radius:6px;padding:6px 10px}',
'.wf-c[data-g="0"]{border-left-color:var(--good)}.wf-c[data-g="1"]{border-left-color:var(--warn)}.wf-c[data-g="2"]{border-left-color:var(--bad)}',
'.wf-cl{font-size:11px;color:var(--mu);text-transform:uppercase;letter-spacing:.06em}',
'.wf-val{font-size:17px;font-weight:600;font-variant-numeric:tabular-nums}',
'.wf-seg{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--ln);border-radius:6px;overflow:hidden}',
'.wf-m{border:0;border-right:1px solid var(--ln);background:var(--s1);color:var(--mu);padding:8px 4px;font:600 13px system-ui,sans-serif;cursor:pointer;line-height:1.2}',
'.wf-m:last-child{border-right:0}.wf-m small{display:block;font-weight:400;font-size:10px;margin-top:2px}.wf-m.on{background:var(--pri);color:#fff}',
'.wf-act{display:grid;grid-template-columns:2fr 1.3fr 1fr;gap:8px}',
'#wf-toast{position:absolute;left:50%;top:44%;transform:translateX(-50%);background:var(--s2);border:1px solid var(--ln);padding:8px 14px;border-radius:6px;font-size:13px;opacity:0;pointer-events:none;text-align:center;max-width:80%}#wf-toast.show{opacity:1}',
'.lc-app img[src^="data:"]{image-rendering:auto}',
'body.wf-open #camera-feed,body.wf-open #three-canvas,body.wf-open #start-screen,body.wf-open #mc,body.wf-open .arc-settings-btn{display:none!important}'
].join('');

function build(){
 if(built)return;built=true;
 var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
 root=document.createElement('div');root.id='wf';
 root.innerHTML=[
'<video id="wf-v" autoplay playsinline muted></video><canvas id="wf-cv"></canvas>',
'<div id="wf-start"><div class="wf-card"><div class="wf-kicker">AR Apps</div><h1 class="wf-h1">WiFi Map</h1>',
'<p class="wf-lead">Walk through a room and see where your connection performs best.</p>',
'<ul class="wf-list"><li>Measures ping, jitter and download speed at each spot.</li><li>Marks every spot on the floor in AR and on a live map.</li><li>Points you to the best spot for gaming, streaming or large downloads.</li></ul>',
'<p class="wf-fine">Browsers cannot read Wi-Fi signal strength (dB), so the app measures real performance instead. Each reading uses roughly 5-25 MB, so use Wi-Fi rather than mobile data.</p>',
'<p class="wf-fine" id="wf-note"></p><button class="wf-btn wf-pri" id="wf-go">Start scan</button><button class="wf-btn" id="wf-back0">Back to apps</button></div></div>',
'<div id="wf-hud"><div id="wf-bar"><button class="wf-ib" id="wf-back" aria-label="Back to apps"><i class="fa-solid fa-chevron-left"></i></button><div class="wf-title">WiFi Map</div><div class="wf-tag" id="wf-mode"></div></div>',
'<div id="wf-info"><div class="wf-p" id="wf-st"></div><div class="wf-p wf-best"><i class="fa-solid fa-arrow-up" id="wf-ar"></i><span id="wf-best"></span></div><div class="wf-p wf-leg" id="wf-leg"></div></div>',
'<canvas id="wf-map"></canvas><div id="wf-toast"></div>',
'<div id="wf-bot"><div class="wf-cells">',
'<div class="wf-c" data-g="-1"><div class="wf-cl">Ping</div><div class="wf-val" id="wf-r-ping">--</div></div>',
'<div class="wf-c" data-g="-1"><div class="wf-cl">Jitter</div><div class="wf-val" id="wf-r-jit">--</div></div>',
'<div class="wf-c" data-g="-1"><div class="wf-cl">Speed</div><div class="wf-val" id="wf-r-spd">--</div></div></div>',
'<div class="wf-seg"><button class="wf-m on" data-m="ping">Ping<small>Gaming</small></button><button class="wf-m" data-m="speed">Speed<small>Streaming / downloads</small></button><button class="wf-m" data-m="jitter">Jitter<small>Stability</small></button></div>',
'<div class="wf-act"><button class="wf-btn wf-pri" id="wf-now">Scan here</button><button class="wf-btn" id="wf-scan">Auto scan: off</button><button class="wf-btn" id="wf-clear">Clear</button></div></div></div>'
].join('');
 document.body.appendChild(root);
 var $=function(i){return document.getElementById(i)};
 vid=$('wf-v');cv=$('wf-cv');mapc=$('wf-map');mctx=mapc.getContext('2d');startEl=$('wf-start');hudEl=$('wf-hud');stEl=$('wf-st');bestEl=$('wf-best');arEl=$('wf-ar');legEl=$('wf-leg');toastEl=$('wf-toast');noteEl=$('wf-note');scanBtn=$('wf-scan');
 renderer=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0,0);
 scene=new THREE.Scene();world=new THREE.Group();world.matrixAutoUpdate=false;scene.add(world);
 trailPos=new Float32Array(MAXSEG*18);trailCol=new Float32Array(MAXSEG*18);trailGeo=new THREE.BufferGeometry();
 trailGeo.setAttribute('position',new THREE.BufferAttribute(trailPos,3));trailGeo.setAttribute('color',new THREE.BufferAttribute(trailCol,3));trailGeo.setDrawRange(0,0);
 var tm=new THREE.Mesh(trailGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.95,depthWrite:false}));tm.frustumCulled=false;world.add(tm);camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,0.05,100);
 window.addEventListener('resize',function(){if(renderer.xr.isPresenting)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
 $('wf-go').onclick=begin;
 $('wf-back0').onclick=$('wf-back').onclick=goApps;
 mapc.onclick=function(){mapc.classList.toggle('big');drawMap();};
 root.querySelectorAll('.wf-m[data-m]').forEach(function(b){b.onclick=function(){S.metric=b.dataset.m;root.querySelectorAll('.wf-m[data-m]').forEach(function(x){x.classList.toggle('on',x===b)});refreshAll();};});
 scanBtn.onclick=function(){S.scan=!S.scan;scanBtn.textContent=S.scan?'Auto scan: on':'Auto scan: off';updateHud();};
 $('wf-now').onclick=function(){
  if(!S.mode||S.busy){toast(S.busy?'Already measuring...':'Start the scan first');return;}
  if(!S.tracked||S.floorY==null){toast('Waiting for tracking - point at the floor');return;}
  toast('Measuring - hold still ~3 s');measure(true);
 };
 $('wf-clear').onclick=function(){clearSamples();S.trail=[];S.nseg=0;S.segGr=[];trailGeo.setDrawRange(0,0);toast('Map cleared');updateHud();};
}
function goApps(){history.pushState({},'','?apps');window.dispatchEvent(new PopStateEvent('popstate'));}
function toast(m){toastEl.textContent=m;toastEl.classList.add('show');clearTimeout(tt);tt=setTimeout(function(){toastEl.classList.remove('show')},2200);}

/* ---------- measuring ---------- */
async function pingTest(n){
 var t=[],lost=0;
 for(var i=0;i<n+1;i++){
  var ctl=new AbortController(),to=setTimeout(function(){ctl.abort()},1500),a=performance.now(),ok=true;
  try{await fetch('https://www.gstatic.com/generate_204?'+Math.random(),{mode:'no-cors',cache:'no-store',signal:ctl.signal});}catch(e){ok=false;}
  clearTimeout(to);var d=performance.now()-a;
  if(i===0)continue; /* first request = DNS/TLS warm-up, discarded */
  if(ok)t.push(d);else lost++;
 }
 if(!t.length)return{ping:null,jit:null,loss:1};
 var so=t.slice().sort(function(x,y){return x-y}),j=0;
 for(i=1;i<t.length;i++)j+=Math.abs(t[i]-t[i-1]);
 return{ping:so[so.length>>1],jit:t.length>1?j/(t.length-1):0,loss:lost/n};
}
async function speedTest(ms){
 var ctl=new AbortController(),T0=performance.now(),WARM=500,bytes=0,t0=0,tEnd=0;
 async function one(){
  var r=await fetch('https://speed.cloudflare.com/__down?bytes=25000000&r='+Math.random(),{signal:ctl.signal});
  if(!r.ok||!r.body)throw 0;
  var rd=r.body.getReader();
  for(;;){var x=await rd.read();if(x.done)break;var n=performance.now();
   if(n-T0>=WARM){if(!t0)t0=n;else bytes+=x.value.length;tEnd=n;}
   if(n-T0>=ms){ctl.abort();break;}}
 }
 var jobs=[];for(var i=0;i<3;i++)jobs.push(one().catch(function(){}));
 var guard=setTimeout(function(){ctl.abort()},ms+2500);
 await Promise.all(jobs);clearTimeout(guard);
 var dur=(tEnd-t0)/1000;
 if(!t0||dur<0.3||bytes<=0)return null;
 return bytes*8/dur/1e6;
}
async function measure(force){
 var g=S.gen;S.busy=true;S.p0=S.pos.clone();S.maxMove=0;updateHud();
 var r=null;
 try{var p=await pingTest(6);var m=await speedTest(2000);r={ping:p.ping,jit:p.jit,loss:p.loss,mbps:m};}catch(e){}
 if(g!==S.gen)return;
 S.busy=false;S.nextOK=performance.now()+300;
 if(!r)return;
 if(S.maxMove>1.2){toast('You moved - stand still ~3 s for each reading');S.nextOK=performance.now()+1500;return;}
 var mx=(S.p0.x+S.pos.x)/2,mz=(S.p0.z+S.pos.z)/2;
 if(force){var ok=cellKey(mx,mz),old=S.samples.get(ok);if(old){(typeof world!=='undefined'&&world||scene).remove(old.sp,old.ring);old.tex.dispose();old.sp.material.dispose();old.ring.material.dispose();S.samples.delete(ok);}}
 addSample(mx,mz,r);
 if(force)toast('Saved: '+fmtAll(r));
 S.last=r;
}

/* ---------- samples ---------- */
function cellKey(x,z){return Math.round(x/CELL)+','+Math.round(z/CELL);}
function v3(v,a,b){return v<a?0:v<b?1:2;}
function grade(s,m){
 if(m==='ping'){if(s.ping==null)return 2;var g=v3(s.ping,40,90);if(s.loss>=0.34)return 2;if(s.loss>0)g=Math.max(g,1);return g;}
 if(m==='jitter')return s.jit==null?2:v3(s.jit,10,30);
 return s.mbps==null?2:(s.mbps>=25?0:s.mbps>=8?1:2);
}
function label(s,m){
 if(m==='ping')return s.ping==null?'\u2715':Math.round(s.ping)+'ms';
 if(m==='jitter')return s.jit==null?'\u2715':Math.round(s.jit)+'ms';
 return s.mbps==null?'\u2715':(s.mbps>=100?Math.round(s.mbps):s.mbps.toFixed(1))+'M';
}
function bestOf(m){
 var b=null,bv=0;
 S.samples.forEach(function(s){
  var v=m==='ping'?s.ping:m==='jitter'?s.jit:s.mbps;
  if(v==null||(m!=='speed'&&s.loss>=0.34))return;
  var sc=m==='speed'?v:-v;
  if(!b||sc>bv){b=s;bv=sc;}
 });
 return b;
}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function drawBadge(s,best){
 var g=s.cv.getContext('2d'),gr=grade(s,S.metric);
 g.clearRect(0,0,160,80);g.fillStyle=COL[gr];rr(g,5,5,150,70,18);g.fill();
 g.lineWidth=best?7:4;g.strokeStyle=best?'#fff':'rgba(0,0,0,.55)';g.stroke();
 var t=(best?'\u2605 ':'')+label(s,S.metric),fs=40;
 g.textAlign='center';g.textBaseline='middle';
 do{g.font='bold '+fs+'px system-ui,sans-serif';fs-=3;}while(g.measureText(t).width>136&&fs>14);
 g.fillStyle=gr===1?'#111':'#fff';g.fillText(t,80,42);
 s.tex.needsUpdate=true;s.ring.material.color.set(COL[gr]);
}
function addSample(x,z,r){
 var k=cellKey(x,z);if(S.samples.has(k))return;
 var c=document.createElement('canvas');c.width=160;c.height=80;
 var tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
 sp.scale.set(0.4,0.2,1);sp.position.set(x,S.floorY+0.32,z);
 var ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false}));
 ring.position.set(x,S.floorY+0.01,z);
 world.add(sp,ring);
 S.samples.set(k,{x:x,z:z,ping:r.ping,jit:r.jit,loss:r.loss,mbps:r.mbps,cv:c,tex:tex,sp:sp,ring:ring});
 refreshAll();
}
function refreshAll(){recolorTrail();var b=bestOf(S.metric);S.samples.forEach(function(s){drawBadge(s,s===b)});updateHud();drawMap();}
function clearSamples(){S.samples.forEach(function(s){world.remove(s.sp,s.ring);s.tex.dispose();s.sp.material.dispose();s.ring.material.dispose();});S.samples.clear();}

/* ---------- HUD + map ---------- */
function fmtAll(r){return (r.ping==null?'no reply':Math.round(r.ping)+' ms')+' · '+(r.mbps==null?'-':r.mbps.toFixed(0))+' Mbps';}
function updReadout(){
 var r=S.last;
 function set(id,txt,g){var e=document.getElementById(id);if(!e)return;e.textContent=txt;e.parentNode.setAttribute('data-g',String(g));}
 if(r){
  set('wf-r-ping',r.ping==null?'--':Math.round(r.ping)+' ms',grade(r,'ping'));
  set('wf-r-jit',r.jit==null?'--':Math.round(r.jit)+' ms',grade(r,'jitter'));
  set('wf-r-spd',r.mbps==null?'--':(r.mbps>=100?Math.round(r.mbps):r.mbps.toFixed(1))+' Mbps',grade(r,'speed'));
 }else{set('wf-r-ping','--',-1);set('wf-r-jit','--',-1);set('wf-r-spd','--',-1);}
 var m=document.getElementById('wf-mode');if(m)m.textContent=S.mode==='xr'?'AR':S.mode==='fb'?'GYRO':'';
 var nb=document.getElementById('wf-now');if(nb){nb.textContent=S.busy?'Measuring...':'Scan here';nb.disabled=!!S.busy;}
}
function updateHud(){
 if(!S.mode)return;
 var n=S.samples.size,m=S.metric,line;
 if(S.busy)line='Measuring... hold still';
 else if(!S.scan)line='Auto-scan off · '+n+' spots';
 else{line=(S.mode==='xr'?(S.anchor?'AR tracking + anchor':'AR tracking'):'Gyro + steps'+(S.xrErr?' (AR failed: '+S.xrErr+')':''))+' · '+n+' spots';if(S.last)line+=' · last '+fmtAll(S.last);}
 stEl.textContent=line;legEl.textContent=LEG[m];updReadout();
 var b=bestOf(m);
 if(!b){bestEl.textContent=(S.scan?'Walk slowly; stop ~3 s at each spot':'Tap SCAN HERE to take a reading');arEl.style.display='none';return;}
 var dx=b.x-S.pos.x,dz=b.z-S.pos.z,d=Math.hypot(dx,dz);
 if(d<0.8){bestEl.textContent='\u2605 You are at the best spot ('+label(b,m)+')';arEl.style.display='none';}
 else{bestEl.textContent='\u2605 Best: '+label(b,m)+' · '+d.toFixed(1)+' m';arEl.style.display='inline-block';arEl.style.transform='rotate('+(Math.atan2(dx,-dz)-S.hd)+'rad)';}
}
function drawMap(){
 if(!S.mode)return;
 var w=mapc.clientWidth,h=mapc.clientHeight,d=Math.min(window.devicePixelRatio||1,2);if(!w)return;
 if(mapc.width!==Math.round(w*d)){mapc.width=Math.round(w*d);mapc.height=Math.round(h*d);}
 var g=mctx;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 var big=mapc.classList.contains('big'),span=big?14:6,sc=Math.min(w,h)/span,cs=CELL*sc,ux=w/2,uz=h*0.6,rad=span*0.9,b=bestOf(S.metric),T=S.trail||[],i,p,q,SC=['#43c47a','#e8b83a','#e0645c'];
 g.save();g.translate(ux,uz);g.rotate(-S.hd);g.translate(-S.pos.x*sc,-S.pos.z*sc);
 S.samples.forEach(function(s){
  if(Math.hypot(s.x-S.pos.x,s.z-S.pos.z)>rad)return;
  g.globalAlpha=.7;g.fillStyle=COL[grade(s,S.metric)];g.fillRect(s.x*sc-cs/2,s.z*sc-cs/2,cs,cs);g.globalAlpha=1;
  if(s===b){g.strokeStyle='#fff';g.lineWidth=2;g.strokeRect(s.x*sc-cs/2+1,s.z*sc-cs/2+1,cs-2,cs-2);}
 });
 g.lineCap='round';g.lineJoin='round';g.strokeStyle='rgba(0,0,0,.65)';g.lineWidth=4;g.beginPath();
 for(i=1;i<T.length;i++){p=T[i];q=T[i-1];if(p.seg===undefined||Math.hypot(p.x-S.pos.x,p.z-S.pos.z)>rad)continue;g.moveTo(q.x*sc,q.z*sc);g.lineTo(p.x*sc,p.z*sc);}
 g.stroke();g.lineWidth=2;
 for(i=1;i<T.length;i++){p=T[i];q=T[i-1];if(p.seg===undefined||Math.hypot(p.x-S.pos.x,p.z-S.pos.z)>rad)continue;var gg=S.segGr[p.seg];g.strokeStyle=gg<0?'#ffffff':SC[gg];g.beginPath();g.moveTo(q.x*sc,q.z*sc);g.lineTo(p.x*sc,p.z*sc);g.stroke();}
 if(cs>=22){
  g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.max(9,Math.min(15,cs*0.36))+'px system-ui,sans-serif';
  S.samples.forEach(function(s){
   if(Math.hypot(s.x-S.pos.x,s.z-S.pos.z)>rad)return;
   var gr=grade(s,S.metric);g.save();g.translate(s.x*sc,s.z*sc);g.rotate(S.hd);g.fillStyle=gr===1?'#111':'#fff';g.fillText(label(s,S.metric),0,0);g.restore();
  });
 }
 g.restore();
 var R=Math.min(w,h)*0.42,nx=w/2-R*Math.sin(S.hd),ny=h/2-R*Math.cos(S.hd);
 g.beginPath();g.arc(nx,ny,8,0,6.2832);g.fillStyle='rgba(0,0,0,.6)';g.fill();g.fillStyle='#fff';g.font='bold 10px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('N',nx,ny);
 g.save();g.translate(ux,uz);g.beginPath();g.moveTo(0,-10);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath();g.fillStyle='#fff';g.fill();g.strokeStyle='#000';g.lineWidth=1.5;g.stroke();g.restore();
}

/* ---------- tracking ---------- */
function setQ(a,b,g,sa){eul.set(b,a,-g,'YXZ');S.q.setFromEuler(eul);S.q.multiply(q1);S.q.multiply(q0.setFromAxisAngle(zee,-sa));}
function onOri(e){if(e.alpha==null||e.beta==null||e.gamma==null)return;var r=Math.PI/180;S.oa=e.alpha*r;S.ob=e.beta*r;S.og=e.gamma*r;S.ook=true;}
function onScr(){S.sAng=((screen.orientation&&screen.orientation.angle)||window.orientation||0)*Math.PI/180;}
function onMotion(e){
 var a=e.accelerationIncludingGravity;if(!a||a.x==null)return;
 var m=Math.sqrt(a.x*a.x+a.y*a.y+a.z*a.z);
 S.gv+=(m-S.gv)*0.01;S.sm=S.sm*0.6+(m-S.gv)*0.4;
 var now=performance.now();
 var rot=e.rotationRate,rv=rot?Math.abs(rot.alpha||0)+Math.abs(rot.beta||0)+Math.abs(rot.gamma||0):0;
 if(S.prevS<1.4&&S.sm>=1.4&&now-S.lastStep>300){
  var iv=now-S.lastStep,T=S.stepT=S.stepT||[];S.lastStep=now;
  if(rv>200||iv>1100)T.length=0;
  T.push(now);if(T.length>4)T.shift();
  var ok=false;
  if(T.length>=3){var i1=T[T.length-1]-T[T.length-2],i2=T[T.length-2]-T[T.length-3];ok=Math.abs(i1-i2)<0.35*Math.max(i1,i2);}
  if(ok){var k=S.walking?1:3;S.walking=true;S.pos.x+=S.hx*STEP*k;S.pos.z+=S.hz*STEP*k;}else S.walking=false;
 }
 S.prevS=S.sm;
}
function heading(){
 _f.set(0,0,-1).applyQuaternion(S.q);
 var h=_f;
 if(Math.abs(_f.y)>0.75){_u.set(0,1,0).applyQuaternion(S.q);h=_f.y<0?_u:_u.negate();}
 var l=Math.hypot(h.x,h.z);if(l>0.05){S.hx=h.x/l;S.hz=h.z/l;}
 S.hd=Math.atan2(S.hx,-S.hz);
}
function tick(now){
 S.hist.push({t:now,x:S.pos.x,z:S.pos.z});
 while(S.hist.length&&now-S.hist[0].t>800)S.hist.shift();
 if(S.busy){S.maxMove=Math.max(S.maxMove,Math.hypot(S.pos.x-S.p0.x,S.pos.z-S.p0.z));return;}
 if(!S.scan||!S.tracked||S.floorY==null||now<S.nextOK)return;
 var h=S.hist[0];
 if(now-h.t>600&&Math.hypot(S.pos.x-h.x,S.pos.z-h.z)<0.25&&!S.samples.has(cellKey(S.pos.x,S.pos.z)))measure();
}
var _mA=new THREE.Matrix4(),_mV=new THREE.Matrix4(),_mI=new THREE.Matrix4(),_pp=new THREE.Vector3(),_qq=new THREE.Quaternion(),_ss=new THREE.Vector3();
/* XR: an anchor keeps everything glued to the real room even if ARCore re-localizes after a drop/shake */
function xrPose(frame,rs,pose){
 var now=performance.now();
 if(S.lostAt){if(now-S.lostAt>500){S.nextOK=now+2500;toast('Tracking recovered - hold still');}S.lostAt=0;}
 if(!S.anchorReq&&frame.createAnchor){S.anchorReq=true;try{frame.createAnchor(new XRRigidTransform(),rs).then(function(a){S.anchor=a;}).catch(function(){});}catch(e){}}
 if(S.anchor){
  try{
   var ap=frame.getPose(S.anchor.anchorSpace,rs);
   if(ap){_mA.fromArray(ap.transform.matrix);if(!S.A0inv)S.A0inv=_mA.clone().invert();S.M.copy(_mA).multiply(S.A0inv);world.matrix.copy(S.M);world.matrixWorldNeedsUpdate=true;}
  }catch(e){}
 }
 _mV.fromArray(pose.transform.matrix);
 _mV.premultiply(_mI.copy(S.M).invert());
 _mV.decompose(_pp,_qq,_ss);
 S.pos.copy(_pp);S.q.copy(_qq);S.tracked=true;
 if(S.floorY==null)S.floorY=_pp.y-EYE;
}
/* walking trail: coloured ribbon on the floor + line on the map */
var TCOL=[[0.18,0.62,0.36],[0.85,0.64,0.11],[0.81,0.29,0.26]],TWHITE=[0.85,0.85,0.9];
function nearGrade(x,z){
 var cx=Math.round(x/CELL),cz=Math.round(z/CELL),b=null,bd=1e9;
 for(var i=-1;i<=1;i++)for(var k=-1;k<=1;k++){var s=S.samples.get((cx+i)+','+(cz+k));if(s){var d=Math.hypot(s.x-x,s.z-z);if(d<bd){bd=d;b=s;}}}
 return b&&bd<1.6?grade(b,S.metric):-1;
}
function setSegColor(i,gr){var c=gr<0?TWHITE:TCOL[gr],o=i*18;for(var k=0;k<6;k++){trailCol[o+k*3]=c[0];trailCol[o+k*3+1]=c[1];trailCol[o+k*3+2]=c[2];}}
function recolorTrail(){
 if(!S.trail)return;
 var T=S.trail;
 for(var i=1;i<T.length;i++){var p=T[i];if(p.seg===undefined)continue;var q=T[i-1],gr=nearGrade((p.x+q.x)/2,(p.z+q.z)/2);S.segGr[p.seg]=gr;setSegColor(p.seg,gr);}
 trailGeo.attributes.color.needsUpdate=true;
}
function trailStep(){
 if(!S.tracked||S.floorY==null||!S.trail)return;
 var T=S.trail,l=T[T.length-1];
 if(!l){T.push({x:S.pos.x,z:S.pos.z});return;}
 var dx=S.pos.x-l.x,dz=S.pos.z-l.z,d=Math.hypot(dx,dz);
 if(d<0.15)return;
 if(d>2){T.push({x:S.pos.x,z:S.pos.z});return;}
 if(S.nseg>=MAXSEG)return;
 var nx=-dz/d*TW/2,nz=dx/d*TW/2,y=S.floorY+0.02,px=S.pos.x,pz=S.pos.z;
 trailPos.set([l.x+nx,y,l.z+nz, l.x-nx,y,l.z-nz, px+nx,y,pz+nz, l.x-nx,y,l.z-nz, px-nx,y,pz-nz, px+nx,y,pz+nz],S.nseg*18);
 var gr=nearGrade((l.x+px)/2,(l.z+pz)/2);
 setSegColor(S.nseg,gr);S.segGr[S.nseg]=gr;
 T.push({x:px,z:pz,seg:S.nseg});S.nseg++;
 trailGeo.setDrawRange(0,S.nseg*6);
 trailGeo.attributes.position.needsUpdate=true;trailGeo.attributes.color.needsUpdate=true;
}
function loop(t,frame){
 var now=performance.now();
 if(S.mode==='xr'){
  if(frame){
   var rs=renderer.xr.getReferenceSpace(),pose=rs&&frame.getViewerPose(rs);
   if(pose){xrPose(frame,rs,pose);}
   else{S.tracked=false;if(!S.lostAt)S.lostAt=performance.now();}
  }
 }else if(S.mode==='fb'){
  if(S.ook)setQ(S.oa,S.ob,S.og,S.sAng);
  camera.position.copy(S.pos);camera.quaternion.copy(S.q);
 }
 heading();trailStep();tick(now);
 if(now-S.lastHud>250){S.lastHud=now;updateHud();drawMap();}
 renderer.render(scene,camera);
}

/* ---------- session start / stop ---------- */
function reset(){
 clearSamples();
 S.gen++;S.metric=S.metric||'ping';S.scan=false;S.busy=false;S.last=null;S.nextOK=0;S.floorY=null;S.tracked=false;S.closing=false;
 S.pos=new THREE.Vector3();S.q=new THREE.Quaternion();S.hx=0;S.hz=-1;S.hd=0;S.hist=[];S.p0=new THREE.Vector3();S.maxMove=0;
 S.ook=false;S.oa=S.ob=S.og=0;S.M=new THREE.Matrix4();S.anchor=null;S.anchorReq=false;S.A0inv=null;S.lostAt=0;world.matrix.identity();world.matrixWorldNeedsUpdate=true;S.trail=[];S.nseg=0;S.segGr=[];trailGeo.setDrawRange(0,0);S.sAng=0;S.gv=9.8;S.sm=0;S.prevS=0;S.lastStep=0;S.lastHud=0;
 scanBtn.textContent='Auto scan: off';
}
async function startXR(){
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 var sess=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['local'],optionalFeatures:['dom-overlay','anchors'],domOverlay:{root:document.body}});
 if(!sess.domOverlayState||sess.domOverlayState.type!=='screen'){await sess.end();renderer.xr.enabled=false;throw new Error('dom-overlay unsupported');}
 await renderer.xr.setSession(sess);
 sess.addEventListener('end',onXREnd);
 S.sess=sess;S.mode='xr';vid.style.display='none';
}
async function startFallback(){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('This browser has no camera access. Try Chrome or Safari over https.');
 if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){
  try{
   if(await DeviceOrientationEvent.requestPermission()!=='granted')console.warn('[WiFi Map] Motion permission was denied.');
   if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission)await DeviceMotionEvent.requestPermission();
  }catch(e){console.warn('[WiFi Map] Motion permission request failed.',e);}
 }
 S.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
 vid.srcObject=S.stream;await vid.play();vid.style.display='block';
 window.addEventListener('deviceorientation',onOri);window.addEventListener('devicemotion',onMotion);window.addEventListener('orientationchange',onScr);if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',onScr);onScr();
 renderer.xr.enabled=false;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
 S.mode='fb';S.floorY=-EYE;S.tracked=true;
 var g=S.gen;setTimeout(function(){if(g===S.gen&&!S.ook)toast('No motion-sensor data - position tracking unavailable');},2000);
}
async function begin(){
 reset();S.xrErr='';startEl.style.display='none';
 var ok=false;
 if(xrOK){try{await startXR();ok=true;}catch(e){S.xrErr=(e&&e.message)||String(e);console.warn('[WiFi Map] XR failed, using fallback',e);}}
 if(!ok){try{await startFallback();ok=true;}catch(e){stopAll();showStart(e&&e.message||'Could not start camera/sensors.');return;}}
 var c=navigator.connection;
 hudEl.style.display='block';updateHud();drawMap();
 if(c&&c.type==='cellular')toast('You are on mobile data, not Wi-Fi!');
 else toast(S.mode==='xr'?'AR tracking on. Walk slowly.':(xrOK?'AR failed: '+S.xrErr:'AR not supported here')+' - using gyro + steps');
 renderer.setAnimationLoop(loop);
}
function showStart(msg){startEl.style.display='flex';hudEl.style.display='none';noteEl.textContent=msg||'';}
function onXREnd(){
 renderer.xr.enabled=false;
 if(S.closing){S.closing=false;return;}
 S.sess=null;stopAll();showStart('AR session ended.');
}
function stopAll(){
 S.gen++;S.busy=false;
 if(renderer)renderer.setAnimationLoop(null);
 window.removeEventListener('deviceorientation',onOri);window.removeEventListener('devicemotion',onMotion);window.removeEventListener('orientationchange',onScr);if(screen.orientation&&screen.orientation.removeEventListener)screen.orientation.removeEventListener('change',onScr);
 if(S.stream){S.stream.getTracks().forEach(function(t){t.stop()});S.stream=null;}
 if(vid){vid.style.display='none';vid.srcObject=null;}
 var ss=S.sess;S.sess=null;if(ss){S.closing=true;try{ss.end();}catch(e){}}
 if(built)clearSamples();
 S.mode=null;
 if(hudEl)hudEl.style.display='none';
}
window.openWifiApp=function(){
 build();document.body.classList.add('wf-open');root.style.display='block';
 if(!S.mode)showStart('');
 if(navigator.xr&&navigator.xr.isSessionSupported){navigator.xr.isSessionSupported('immersive-ar').then(function(v){xrOK=!!v;if(!S.mode&&startEl.style.display!=='none'&&!noteEl.textContent)noteEl.textContent=xrOK?'Full AR tracking available on this device.':'Camera + gyroscope mode (steps are estimated).';}).catch(function(){xrOK=false;});}
 else noteEl.textContent='Camera + gyroscope mode (steps are estimated).';
};
window.closeWifiApp=function(){
 document.body.classList.remove('wf-open');
 if(!built||root.style.display==='none')return;
 stopAll();root.style.display='none';
};
if(/apps\/wifi/i.test(location.search+location.pathname))window.openWifiApp();
})();
