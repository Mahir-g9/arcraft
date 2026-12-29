(function(){
var VER='2.1.1';
var $=function(i){return document.getElementById(i);};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
function ic(n){return '<i class="fa-solid fa-'+n+'"></i>';}
var KEY='arcraft_cfg_v2';
var DEF={onlineTex:true,mobs:true,reach:6,tips:true,banner:true,btnSize:'m',btnSide:'right',crossSize:'m',hold:true,haptics:true,outline:true,renderScale:'m',shadows:true,fov:65,sfx:true,vol:70,uiScale:100,reduceMotion:false,storage:'idb',folderName:'',autosave:15,blockSize:'tiny',walkSpeed:3,viewDist:3,ctlJoy:true,ctlJump:true,ctlDown:true,joySize:112,btnSz:56,ctlAlpha:100,layout:{}};
var cfg=Object.assign({},DEF);
try{Object.assign(cfg,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){}
function saveCfg(){try{localStorage.setItem(KEY,JSON.stringify(cfg));}catch(e){}}
var BSM={tiny:0.035,small:0.1,medium:0.25,big:1};
var MODES={survival:'Survival',creative:'Creative',adventure:'Adventure',spectator:'Spectator'};
var MODE_OPTS=[['survival','Survival'],['creative','Creative'],['spectator','Spectator'],['adventure','Adventure']];
var DIFF_OPTS=[['peaceful','Peaceful'],['easy','Easy'],['normal','Normal'],['hard','Hard']];
var BS_OPTS=[['tiny','Tabletop'],['small','Small'],['medium','Medium'],['big','Big']];
var MODE_D={survival:'Health and hunger bars. Zombies chase you and take several hits to defeat.',creative:'Build freely and fly: double-tap Jump. Zombies go down in one hit.',spectator:'Look around only. Fly through everything, including inside the ground, with Up and Down.',adventure:'Fight and explore, but you cannot place or break blocks.'};
var DIFF_D={peaceful:'No mobs spawn and nothing can hurt you.',easy:'Zombies are slower, need 2 hits and hurt a little.',normal:'Zombies need 3 hits.',hard:'Zombies are faster, need 5 hits and hurt a lot.'};
var BS_D={tiny:'3.5 cm blocks. A small world on your table.',small:'10 cm blocks.',medium:'25 cm blocks.',big:'1 m blocks, life-size. You stand inside the world. Your height follows the ground, and Jump, Up and Down controls appear.'};
var cur=null,dirty=false,bulk=false,inBoom=false,lastSaved=0,dirH=null,BK=null,worldsCache=[],at=null,mtT=null,RM={},animals=[],chatLines=[],clogT=null;
function bm(){return BSM[cfg.blockSize]||0.035;}
function SCL(){return bm()/GRID;}
function imm(){return cfg.blockSize==='big';}
function mode(){return cur?cur.mode:'survival';}

document.querySelectorAll('.arc-settings-btn,.arc-modal-backdrop').forEach(function(n){n.remove();});

/* ---------- sound ---------- */
var AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC;}
function tone(f1,f2,d,type,v){if(!cfg.sfx)return;var c=ac();if(!c)return;var o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type=type||'square';o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);var vol=(v||0.15)*cfg.vol/100;g.gain.setValueAtTime(Math.max(0.0002,vol),t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d+0.02);}
function noise(d,fc,v){if(!cfg.sfx)return;var c=ac();if(!c)return;var n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(var i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);var s=c.createBufferSource();s.buffer=b;var f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=fc;var g=c.createGain();g.gain.value=(v||0.3)*cfg.vol/100;s.connect(f);f.connect(g);g.connect(c.destination);s.start();}
function sfx(n){if(n==='click')tone(520,380,0.05,'square',0.12);else if(n==='place')tone(260,130,0.09,'triangle',0.35);else if(n==='mine')noise(0.09,1800,0.4);else if(n==='boom')noise(0.6,700,0.9);else if(n==='hit')tone(180,90,0.1,'sawtooth',0.25);}

function say(m){
 var mc=$('mc');if(!mc){toast(m);return;}
 var vis=mc.classList.contains('show')||$('mc-settings').classList.contains('on')||$('mc-pause').classList.contains('on')||$('mc-chat').classList.contains('on');
 if(!vis){toast(m);return;}
 var t=$('mc-toast');t.textContent=m;t.classList.add('show');clearTimeout(mtT);mtT=setTimeout(function(){t.classList.remove('show');},2200);
}

/* ---------- storage backends ---------- */
var db=null;
function idb(){return new Promise(function(res,rej){if(db)return res(db);if(!window.indexedDB)return rej(new Error('IndexedDB not available'));var r=indexedDB.open('arcraft_worlds',1);r.onupgradeneeded=function(){var d=r.result;d.createObjectStore('meta',{keyPath:'id'});d.createObjectStore('data');d.createObjectStore('kv');};r.onsuccess=function(){db=r.result;res(db);};r.onerror=function(){rej(r.error);};});}
function run(stores,mode_,fn){return idb().then(function(d){return new Promise(function(res,rej){var t=d.transaction(stores,mode_),out=fn(t);t.oncomplete=function(){res(out&&out.result!==undefined?out.result:out);};t.onerror=t.onabort=function(){rej(t.error||new Error('IndexedDB error'));};});});}
var IDBS={
 list:function(){return run('meta','readonly',function(t){return t.objectStore('meta').getAll();});},
 get:function(id){return run('data','readonly',function(t){return t.objectStore('data').get(id);});},
 put:function(m,d){return run(['meta','data'],'readwrite',function(t){t.objectStore('meta').put(m);t.objectStore('data').put(d,m.id);});},
 putMeta:function(m){return run('meta','readwrite',function(t){return t.objectStore('meta').put(m);});},
 del:function(id){return run(['meta','data'],'readwrite',function(t){t.objectStore('meta').delete(id);t.objectStore('data').delete(id);});}
};
function kvGet(k){return run('kv','readonly',function(t){return t.objectStore('kv').get(k);});}
function kvSet(k,v){return run('kv','readwrite',function(t){return t.objectStore('kv').put(v,k);});}
var FOLD={
 list:async function(){var out=[];for await(var e of dirH.values()){if(e.kind==='file'&&/\.meta\.json$/.test(e.name)){try{var f=await e.getFile();out.push(JSON.parse(await f.text()));}catch(x){}}}return out;},
 get:async function(id){var h=await dirH.getFileHandle(id+'.world.json');return JSON.parse(await (await h.getFile()).text());},
 wr:async function(name,obj){var h=await dirH.getFileHandle(name,{create:true});var w=await h.createWritable();await w.write(JSON.stringify(obj));await w.close();},
 put:async function(m,d){await FOLD.wr(m.id+'.world.json',d);await FOLD.wr(m.id+'.meta.json',m);},
 putMeta:async function(m){await FOLD.wr(m.id+'.meta.json',m);},
 del:async function(id){try{await dirH.removeEntry(id+'.world.json');}catch(e){}try{await dirH.removeEntry(id+'.meta.json');}catch(e){}}
};
async function loadFolderHandle(){try{var h=await kvGet('dir');if(h)dirH=h;}catch(e){}}
async function folderPermission(interactive){if(!dirH)return false;var o={mode:'readwrite'};try{if(await dirH.queryPermission(o)==='granted')return true;if(interactive&&await dirH.requestPermission(o)==='granted')return true;}catch(e){}return false;}
async function chooseFolder(){
 if(!window.showDirectoryPicker){say('This browser cannot pick a folder. Use Chrome.');return false;}
 try{var h=await showDirectoryPicker({mode:'readwrite'});dirH=h;cfg.folderName=h.name;saveCfg();await kvSet('dir',h);return true;}
 catch(e){if(e&&e.name!=='AbortError')say('Folder not allowed: '+(e.message||e.name));return false;}
}
async function prepStore(interactive){
 BK=IDBS;
 if(cfg.storage==='folder'){
  if(!dirH)await loadFolderHandle();
  if(!dirH){say('No folder chosen, using browser storage. Pick one in Settings > Storage.');return;}
  if(await folderPermission(interactive))BK=FOLD;else say('Folder access not allowed, using browser storage');
 }
}

/* ---------- infinite terrain (chunks) ---------- */
var CS=8,YMIN=-12,YMAX=16,YH=YMAX-YMIN+1,CN=CS+2;
var TERR=[null,'grass','dirt','stone','sand','bedrock','oak_log','leaves'];
var SOFT={leaves:1,oak_log:1};
var chunks=new Map(),RMI={},TMATS=null,queue=[],stT=0;
function strHash(t){var h=5381;for(var i=0;i<t.length;i++)h=(Math.imul(h,33)+t.charCodeAt(i))|0;return h;}
function rh(x,z,sd){var n=(Math.imul(x,374761393)+Math.imul(z,668265263)+Math.imul(sd,1274126177))|0;n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;return (n>>>0)/4294967296;}
function vn(x,z,sd){var xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf),a=rh(xi,zi,sd),b=rh(xi+1,zi,sd),c=rh(xi,zi+1,sd),d=rh(xi+1,zi+1,sd);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function GEN(m){return {flat:!!m.flat,feat:!!m.feat,empty:!m.feat&&!!m.inf,seed:strHash(String(m.seed||'default'))};}
function Hh(g,x,z){if(g.flat)return 0;var n=vn(x/9,z/9,g.seed)*0.7+vn(x/4,z/4,g.seed+1)*0.3;return Math.max(0,Math.round(n*8-1));}
function cave(g,x,y,z){return vn(x/5+y*0.31,z/5-y*0.23,g.seed+33)>0.76&&vn(x/3-y*0.4,z/3+y*0.17,g.seed+34)>0.5;}
var FACES=[
 {n:[1,0,0],v:[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]]},
 {n:[-1,0,0],v:[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]},
 {n:[0,1,0],v:[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]},
 {n:[0,-1,0],v:[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]},
 {n:[0,0,1],v:[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]},
 {n:[0,0,-1],v:[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]}
];
var FUV=[[0,0],[1,0],[1,1],[0,1]];
/* one chunk = 8x8 columns, stored with a 1-block border so faces between chunks cull correctly */
function fillVox(g,cx,cz){
 var x0=cx*CS-1,z0=cz*CS-1,vox=new Uint8Array(CN*CN*YH),Hm=new Int16Array(CN*CN),i,j,y,x,z,h,t;
 for(i=0;i<CN;i++)for(j=0;j<CN;j++){
  x=x0+i;z=z0+j;h=Hh(g,x,z);Hm[i*CN+j]=h;
  var base=(i*CN+j)*YH;
  for(y=YMIN;y<=h;y++){
   if(y===YMIN)t=5;else if(y===h)t=(h<=1&&!g.flat)?4:1;else if(h-y<=3)t=2;else t=3;
   if(!g.flat&&y<h-2&&y>YMIN+1&&cave(g,x,y,z))continue;
   vox[base+y-YMIN]=t;
  }
 }
 function put(px,py,pz,pt){var a=px-x0,b=pz-z0;if(a<0||b<0||a>=CN||b>=CN||py<YMIN||py>YMAX)return;var k=(a*CN+b)*YH+py-YMIN;if(!vox[k])vox[k]=pt;}
 if(g.feat&&!g.flat){
  for(var tx=x0-2;tx<x0+CN+2;tx++)for(var tz=z0-2;tz<z0+CN+2;tz++){
   if(rh(tx,tz,g.seed+7)>=0.022)continue;
   if(Math.abs(tx)<3&&Math.abs(tz)<3)continue;
   var th=(tx>=x0&&tx<x0+CN&&tz>=z0&&tz<z0+CN)?Hm[(tx-x0)*CN+(tz-z0)]:Hh(g,tx,tz);
   if(th<=1)continue;
   var tl=3+Math.floor(rh(tx,tz,g.seed+9)*2),ty=th+tl,k,dx,dz,dy;
   for(k=1;k<=tl;k++)put(tx,th+k,tz,6);
   for(dx=-2;dx<=2;dx++)for(dz=-2;dz<=2;dz++)for(dy=-1;dy<=1;dy++){
    if(Math.abs(dx)===2&&Math.abs(dz)===2)continue;
    if(dy===1&&(Math.abs(dx)>1||Math.abs(dz)>1))continue;
    if(dx===0&&dz===0&&dy<=0)continue;
    put(tx+dx,ty+dy,tz+dz,7);
   }
   put(tx,ty+2,tz,7);
  }
 }
 for(var a=-1;a<=1;a++)for(var b=-1;b<=1;b++){
  var L=RMI[(cx+a)+','+(cz+b)];if(!L)continue;
  for(var q=0;q<L.length;q++){var pp=L[q],ii=pp[0]-x0,jj=pp[2]-z0;if(ii<0||jj<0||ii>=CN||jj>=CN||pp[1]<YMIN||pp[1]>YMAX)continue;vox[(ii*CN+jj)*YH+pp[1]-YMIN]=0;}
 }
 return {cx:cx,cz:cz,x0:x0,z0:z0,vox:vox,mesh:null,parent:null,an:[]};
}
/* one merged mesh per chunk, only visible faces, grouped by material */
function meshVox(c){
 if(!TMATS)TMATS=TERR.map(function(id){return id?getMaterials(id):null;});
 var vox=c.vox,bk=new Map(),h=GRID/2,i,j,y,f,k,v,b,m,n,q;
 for(i=1;i<=CS;i++)for(j=1;j<=CS;j++){
  var base=(i*CN+j)*YH,bx=(c.x0+i)*GRID,bz=(c.z0+j)*GRID;
  for(y=0;y<YH;y++){
   v=vox[base+y];if(!v)continue;
   var nb=[vox[base+CN*YH+y],vox[base-CN*YH+y],y<YH-1?vox[base+y+1]:0,y>0?vox[base+y-1]:0,vox[base+YH+y],vox[base-YH+y]],by=(y+YMIN)*GRID;
   for(f=0;f<6;f++){
    if(nb[f]||(y===0&&f===3))continue;
    m=TMATS[v][f];b=bk.get(m);if(!b){b={p:[],n:[],u:[],i:[]};bk.set(m,b);}
    n=b.p.length/3;q=FACES[f];
    for(k=0;k<4;k++){b.p.push(bx+q.v[k][0]*h,by+q.v[k][1]*h,bz+q.v[k][2]*h);b.n.push(q.n[0],q.n[1],q.n[2]);b.u.push(FUV[k][0],FUV[k][1]);}
    b.i.push(n,n+1,n+2,n,n+2,n+3);
   }
  }
 }
 if(!bk.size)return null;
 var PP=[],NN=[],UU=[],II=[],mats=[],geo=new THREE.BufferGeometry(),vo=0,io=0;
 bk.forEach(function(bb,mm){
  mats.push(mm);var st=io,a;
  for(a=0;a<bb.p.length;a++){PP.push(bb.p[a]);NN.push(bb.n[a]);}
  for(a=0;a<bb.u.length;a++)UU.push(bb.u[a]);
  for(a=0;a<bb.i.length;a++)II.push(bb.i[a]+vo);
  vo+=bb.p.length/3;io+=bb.i.length;geo.addGroup(st,bb.i.length,mats.length-1);
 });
 geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(PP),3));
 geo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(NN),3));
 geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(UU),2));
 geo.setIndex(II);geo.computeBoundingSphere();
 var mesh=new THREE.Mesh(geo,mats);mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
 return mesh;
}
function terrainAt(x,y,z){if(y<YMIN||y>YMAX)return 0;var cx=Math.floor(x/CS),cz=Math.floor(z/CS),c=chunks.get(cx+','+cz);if(!c)return 0;return c.vox[((x-c.x0)*CN+(z-c.z0))*YH+(y-YMIN)];}
function cellId(x,y,z){var e=occupied.get(x+','+y+','+z);if(e)return e.typeId;var v=terrainAt(x,y,z);return v?TERR[v]:null;}
function surfY(ix,iz,from,minY){for(var y=from;y>=minY;y--){var id=cellId(ix,y,iz);if(id&&!SOFT[id])return y+0.5;}return null;}
function groundAt(ix,iz,ref){var f=Math.floor(ref+0.51);return surfY(ix,iz,f,f-16);}
function topY(ix,iz,from){return surfY(ix,iz,from,YMIN-2);}
function spawnGround(){if(cur&&cur.g&&cur.g.empty)return 0.5;var y=topY(0,0,YMAX);return y===null?0.5:y;}
function setRM(list){RM={};RMI={};(list||[]).forEach(function(k){RM[k]=1;var p=k.split(',').map(Number),ck=Math.floor(p[0]/CS)+','+Math.floor(p[2]/CS);(RMI[ck]=RMI[ck]||[]).push(p);});}
function rebuildChunk(c){
 if(c.mesh){c.parent.remove(c.mesh);c.mesh.geometry.dispose();c.mesh=null;}
 c.mesh=meshVox(c);if(c.mesh)c.parent.add(c.mesh);
}
function removeTerrain(x,y,z,batch){
 var v=terrainAt(x,y,z);if(!v||v===5)return null;
 var cx=Math.floor(x/CS),cz=Math.floor(z/CS),ck=cx+','+cz;
 RM[x+','+y+','+z]=1;(RMI[ck]=RMI[ck]||[]).push([x,y,z]);
 var tch=[];
 for(var a=-1;a<=1;a++)for(var b=-1;b<=1;b++){
  var c=chunks.get((cx+a)+','+(cz+b));if(!c)continue;
  var i=x-c.x0,j=z-c.z0;if(i<0||j<0||i>=CN||j>=CN)continue;
  c.vox[(i*CN+j)*YH+y-YMIN]=0;tch.push(c);
 }
 if(batch)tch.forEach(function(c){batch.add(c);});else tch.forEach(rebuildChunk);
 return TERR[v];
}
function loadChunk(cx,cz){
 var k=cx+','+cz;if(chunks.has(k)||!cur||!cur.g||cur.g.empty)return;
 var c=fillVox(cur.g,cx,cz);c.parent=worldRoot;c.mesh=meshVox(c);
 if(c.mesh)worldRoot.add(c.mesh);
 chunks.set(k,c);spawnChunkAnimals(c);
}
function unloadChunk(c){
 if(c.mesh){c.parent.remove(c.mesh);c.mesh.geometry.dispose();c.mesh=null;}
 c.an.forEach(function(a){worldRoot.remove(a.g);var ix=animals.indexOf(a);if(ix>=0)animals.splice(ix,1);});c.an=[];
 chunks.delete(c.cx+','+c.cz);
}
/* streams chunks around you: nearest first, about 4 ms of work per frame at most */
function chunkTick(){
 var now=performance.now();
 if(now-stT>120){
  stT=now;
  var lc=worldRootLocalOfCamera(),pcx=Math.floor(Math.round(lc.x/GRID)/CS),pcz=Math.floor(Math.round(lc.z/GRID)/CS),R=cfg.viewDist,need={},list=[],dx,dz,k;
  for(dx=-R;dx<=R;dx++)for(dz=-R;dz<=R;dz++){
   if(dx*dx+dz*dz>R*R+1)continue;
   k=(pcx+dx)+','+(pcz+dz);need[k]=1;if(!chunks.has(k))list.push([pcx+dx,pcz+dz,dx*dx+dz*dz]);
  }
  if(!imm()){for(dx=-2;dx<=2;dx++)for(dz=-2;dz<=2;dz++){k=dx+','+dz;need[k]=1;if(!chunks.has(k))list.push([dx,dz,-1]);}}
  list.sort(function(a,b){return a[2]-b[2];});queue=list;
  chunks.forEach(function(c){if(need[c.cx+','+c.cz])return;if(Math.max(Math.abs(c.cx-pcx),Math.abs(c.cz-pcz))>R+1)unloadChunk(c);});
 }
 var t0=performance.now();
 while(queue.length){var q=queue.shift();loadChunk(q[0],q[1]);if(performance.now()-t0>4)break;}
}

/* ---------- animals ---------- */
var AN={pig:[0.55,0.45,0.85,0.3,0.42,0xf0a8a8,0xf0a8a8],cow:[0.7,0.6,1.0,0.45,0.5,0x5a3e2e,0xe9e1d2],sheep:[0.65,0.55,0.9,0.4,0.42,0xeeeeee,0xcdbb9e],chicken:[0.3,0.3,0.4,0.2,0.22,0xf7f7f7,0xf0e0c0]};
var ANK=['pig','cow','sheep','chicken'];
function mkAnimal(t){
 var d=AN[t],g=new THREE.Group();
 function mat(c){return new THREE.MeshStandardMaterial({color:c,roughness:0.9});}
 var bw=d[0],bh=d[1],bd=d[2],leg=d[3],hs=d[4];
 var body=new THREE.Mesh(new THREE.BoxGeometry(bw*GRID,bh*GRID,bd*GRID),mat(d[5]));body.position.y=(leg+bh/2)*GRID;g.add(body);
 var head=new THREE.Mesh(new THREE.BoxGeometry(hs*GRID,hs*GRID,hs*GRID),mat(d[6]));head.position.set(0,(leg+bh+hs*0.2)*GRID,(bd/2+hs/2-0.05)*GRID);g.add(head);
 [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(p){var l=new THREE.Mesh(new THREE.BoxGeometry(0.14*GRID,leg*GRID,0.14*GRID),mat(d[5]));l.position.set(p[0]*bw*0.35*GRID,leg/2*GRID,p[1]*bd*0.35*GRID);g.add(l);});
 g.traverse(function(o){if(o.isMesh)o.castShadow=true;});
 return g;
}
function spawnChunkAnimals(c){
 var g=cur.g;if(!g.feat||g.flat)return;
 if(rh(c.cx,c.cz,g.seed+21)>0.35)return;
 var i=1+Math.floor(rh(c.cx,c.cz,g.seed+22)*CS),j=1+Math.floor(rh(c.cx,c.cz,g.seed+23)*CS),x=c.x0+i,z=c.z0+j,t=ANK[Math.floor(rh(c.cx,c.cz,g.seed+24)*4)],ty=null,y;
 for(y=YMAX;y>=YMIN;y--){var v=c.vox[(i*CN+j)*YH+y-YMIN];if(v&&v!==6&&v!==7){ty=y;break;}}
 if(ty===null)return;
 var gr=mkAnimal(t);gr.position.set(x*GRID,(ty+0.5)*GRID,z*GRID);worldRoot.add(gr);
 var an={g:gr,a:rh(x,z,g.seed)*6.28,mv:false,t:Math.random()*3};animals.push(an);c.an.push(an);
}
function updAnimals(dt){
 if(!animals.length)return;
 animals.forEach(function(an){
  an.t-=dt;if(an.t<=0){an.a=Math.random()*6.283;an.mv=Math.random()<0.6;an.t=2+Math.random()*4;}
  var p=an.g.position;
  if(an.mv){
   var nx=p.x+Math.sin(an.a)*0.6*GRID*dt,nz=p.z+Math.cos(an.a)*0.6*GRID*dt;
   if(!chunks.has(Math.floor(Math.round(nx/GRID)/CS)+','+Math.floor(Math.round(nz/GRID)/CS)))an.a+=Math.PI;else{p.x=nx;p.z=nz;}
  }
  an.g.rotation.y=an.a;
  var ty=topY(Math.round(p.x/GRID),Math.round(p.z/GRID),Math.floor(p.y/GRID)+3);if(ty!==null)p.y=ty*GRID;
 });
}

/* ---------- world data (only your edits are saved) ---------- */
function snapshot(){
 var pal=[],pi={},b=[];
 occupied.forEach(function(e){var t=pi[e.typeId];if(t===undefined){t=pal.length;pi[e.typeId]=t;pal.push(e.typeId);}b.push(e.ix,e.iy,e.iz,t);});
 var sd=[];portals.forEach(function(p){if(p.seed)sd.push([p.seed.ix,p.seed.iy,p.seed.iz]);});
 return {v:(cur&&cur.inf)?3:2,palette:pal,b:b,portals:sd,removed:Object.keys(RM)};
}
function clearWorld(){
 occupied.forEach(function(e){worldRoot.remove(e.mesh);});occupied.clear();blockMeshList.length=0;
 portals.forEach(function(p){worldRoot.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();worldRoot.remove(p.glow);});portals=[];
 primedTnts.forEach(function(p){if(p.light)worldRoot.remove(p.light);});primedTnts=[];
 chunks.forEach(function(c){unloadChunk(c);});chunks.clear();queue=[];
 animals.forEach(function(a){worldRoot.remove(a.g);});animals=[];
 popAnims=[];despawnAllZombies();RM={};RMI={};
}
function applyData(d){
 setRM(d.removed||[]);
 bulk=true;
 try{var pal=d.palette||[],b=d.b||[];for(var i=0;i+3<b.length;i+=4){var id=pal[b[i+3]];if(DEFS_BY_ID[id]&&!DEFS_BY_ID[id].isTool)placeBlockAt(b[i],b[i+1],b[i+2],id);}}finally{bulk=false;}
 (d.portals||[]).forEach(function(sd){var c={ix:sd[0],iy:sd[1],iz:sd[2]},fr=findPortalFrame(c);if(fr&&!portalExistsForFrame(fr))ignitePortal(fr,c);});
}
var colCache={};
function avgCol(id){
 if(colCache[id])return colCache[id];
 var r=[128,128,128];
 try{var d=DEFS_BY_ID[id],f=d.faces(),t=f.all||f.top||f.side,c=t.image,px=c.getContext('2d').getImageData(0,0,c.width,c.height).data,R=0,G=0,B=0,n=0;for(var i=0;i<px.length;i+=4){if(px[i+3]<10)continue;R+=px[i];G+=px[i+1];B+=px[i+2];n++;}if(n)r=[R/n|0,G/n|0,B/n|0];}catch(e){}
 return colCache[id]='rgb('+r.join(',')+')';
}
function thumbOld(d){
 var c=document.createElement('canvas');c.width=160;c.height=96;
 var g=c.getContext('2d');g.fillStyle='#0b1a3a';g.fillRect(0,0,160,96);
 var b=d.b,pal=d.palette,i;
 if(!b||!b.length)return c.toDataURL('image/png');
 var top={},mnx=1e9,mxx=-1e9,mnz=1e9,mxz=-1e9,mxy=-1e9;
 for(i=0;i+3<b.length;i+=4){var x=b[i],y=b[i+1],z=b[i+2],k=x+','+z;if(!top[k]||top[k].y<y)top[k]={x:x,z:z,y:y,t:b[i+3]};if(x<mnx)mnx=x;if(x>mxx)mxx=x;if(z<mnz)mnz=z;if(z>mxz)mxz=z;if(y>mxy)mxy=y;}
 var w=mxx-mnx+1,hh=mxz-mnz+1,cs=Math.max(1,Math.min(Math.floor(150/w),Math.floor(86/hh),12)),ox=(160-w*cs)/2,oz=(96-hh*cs)/2;
 Object.keys(top).forEach(function(k){var o=top[k];g.fillStyle=avgCol(pal[o.t]);g.fillRect(ox+(o.x-mnx)*cs,oz+(o.z-mnz)*cs,cs,cs);});
 return c.toDataURL('image/png');
}
function thumbWorld(m,d){
 if(!m.inf)return thumbOld(d);
 var c=document.createElement('canvas');c.width=160;c.height=96;
 var g=c.getContext('2d');g.fillStyle='#0b1a3a';g.fillRect(0,0,160,96);
 var gg=GEN(m),gc=avgCol('grass'),sc=avgCol('sand'),x,z,h,i;
 for(x=-40;x<40&&!gg.empty;x++)for(z=-24;z<24;z++){
  h=Hh(gg,x,z);g.fillStyle=(h<=1&&!gg.flat)?sc:gc;g.fillRect((x+40)*2,(z+24)*2,2,2);
  var sh=Math.max(0,Math.min(0.5,(7-h)*0.07));if(sh>0){g.fillStyle='rgba(0,0,0,'+sh+')';g.fillRect((x+40)*2,(z+24)*2,2,2);}
  if(gg.feat&&!gg.flat&&h>1&&rh(x,z,gg.seed+7)<0.022&&!(Math.abs(x)<3&&Math.abs(z)<3)){g.fillStyle='#2d6a2d';g.fillRect((x+40)*2-1,(z+24)*2-1,4,4);}
 }
 var b=d.b||[],pal=d.palette||[];
 for(i=0;i+3<b.length;i+=4){var px=b[i],pz=b[i+2];if(px<-40||px>=40||pz<-24||pz>=24)continue;g.fillStyle=avgCol(pal[b[i+3]]);g.fillRect((px+40)*2,(pz+24)*2,2,2);}
 return c.toDataURL('image/png');
}
async function saveWorld(force){
 if(!cur||!BK||(!dirty&&!force))return;
 var meta=cur,data=snapshot();dirty=false;
 meta.updated=Date.now();meta.count=data.b.length/4+data.removed.length;meta.thumb=thumbWorld(meta,data);
 var m2=Object.assign({},meta);delete m2.g;
 try{await BK.put(m2,data);lastSaved=Date.now();}catch(e){dirty=true;say('Save failed: '+(e&&e.message||e));}
}
function restartAuto(){clearInterval(at);at=setInterval(function(){if(cur&&dirty)saveWorld();},Math.max(3,cfg.autosave)*1000);}

/* ---------- lighting ---------- */
var LIGHT={day:[0xffffff,0x55503f,0.95,0xffffff,1.05],sunset:[0xffcfa8,0x5a4030,0.8,0xff9a55,1.0],night:[0x7d92d6,0x20233a,0.5,0x8aa0ff,0.35]};
function setLight(n){var l=LIGHT[n]||LIGHT.day;hemi.color.set(l[0]);hemi.groundColor.set(l[1]);hemi.intensity=l[2];sun.color.set(l[3]);sun.intensity=l[4];}

/* ---------- settings -> game ---------- */
function applyCfg(){
 settings.useApiTextures=!!cfg.onlineTex;
 settings.mobsEnabled=!!cfg.mobs&&!(cur&&cur.diff==='peaceful');
 settings.reach=cfg.reach;raycaster.far=cfg.reach;
 var b=document.body.classList;
 ['s','m','l'].forEach(function(k){b.toggle('mc-bs-'+k,cfg.btnSize===k);b.toggle('mc-cs-'+k,cfg.crossSize===k);});
 b.toggle('mc-side-left',cfg.btnSide==='left');b.toggle('mc-notips',!cfg.tips);b.toggle('mc-nobanner',!cfg.banner);b.toggle('mc-reduce',!!cfg.reduceMotion);
 document.documentElement.style.setProperty('--mcs',String(cfg.uiScale/100));
 sun.castShadow=!!cfg.shadows&&!imm();
 camera.fov=cfg.fov;camera.updateProjectionMatrix();
 if(!renderer.xr.isPresenting){var base=Math.min(window.devicePixelRatio||1,2),r=cfg.renderScale==='l'?base*0.6:cfg.renderScale==='h'?Math.min(window.devicePixelRatio||1,3):base;renderer.setPixelRatio(r);renderer.setSize(window.innerWidth,window.innerHeight);}
}
function cset(k,v){
 cfg[k]=v;saveCfg();applyCfg();
 if(k==='onlineTex'){if(v){say('Loading online textures...');loadAllApiTextures();}else{revertAllToProceduralTextures();say('Using built-in textures');}}
 if(k==='mobs'&&!settings.mobsEnabled)despawnAllZombies();
 if(k==='autosave')restartAuto();
 if(k==='blockSize')applyBlockSize();
}

/* ---------- game hooks (wrap script.js functions) ---------- */
var _pb=placeBlockAt;placeBlockAt=function(a,b,c,d){
 if(cur&&cur.inf&&!bulk&&terrainAt(a,b,c)>0)return false;
 var r=_pb(a,b,c,d);if(r&&!bulk){dirty=true;sfx('place');}return r;
};
var _mb=mineBlockAt;mineBlockAt=function(a,b,c){
 var e=occupied.get(a+','+b+','+c);
 if(e){
  if(e.typeId==='bedrock'&&!inBoom&&!bulk){toast('Bedrock cannot be broken');return false;}
  var r=_mb(a,b,c);if(r&&!bulk){dirty=true;if(!inBoom)sfx('mine');}return r;
 }
 if(cur&&cur.inf){
  var v=terrainAt(a,b,c);if(!v)return false;
  if(v===5){if(!inBoom&&!bulk)toast('Bedrock cannot be broken');return false;}
  var id=removeTerrain(a,b,c,null);
  if(id){dirty=true;if(!inBoom)sfx('mine');spawnMineEffect(new THREE.Vector3(a*GRID,b*GRID,c*GRID),id);return true;}
 }
 return false;
};
var _spe=spawnPlaceEffect;spawnPlaceEffect=function(m){if(bulk||cfg.reduceMotion){m.scale.setScalar(1);return;}_spe(m);};
var _sme=spawnMineEffect;spawnMineEffect=function(p,t){if(bulk||cfg.reduceMotion)return;_sme(p,t);};
var _ex=explodeTnt;explodeTnt=function(ix,iy,iz){
 if(cur&&cur.tnt===false){spawnExplosionParticles(new THREE.Vector3(ix*GRID,iy*GRID,iz*GRID));toast('KABOOM! (blocks protected by world rules)');sfx('boom');return;}
 inBoom=true;
 try{
  _ex(ix,iy,iz);
  if(cur&&cur.inf){
   var batch=new Set(),dx,dy,dz,d;
   for(dx=-2;dx<=2;dx++)for(dy=-2;dy<=2;dy++)for(dz=-2;dz<=2;dz++){
    d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d>2.4)continue;
    if(Math.random()<Math.max(0.35,1-d/2.4))removeTerrain(ix+dx,iy+dy,iz+dz,batch);
   }
   batch.forEach(rebuildChunk);
  }
 }finally{inBoom=false;}
 sfx('boom');dirty=true;
};
function dHp(){if(!cur)return 3;if(cur.mode==='creative')return 1;return {peaceful:1,easy:2,normal:3,hard:5}[cur.diff]||3;}
function dSpd(){return cur?({easy:0.7,normal:1,hard:1.5,peaceful:1}[cur.diff]||1):1;}
var _sz=spawnZombieAt;spawnZombieAt=function(x,z){var n=zombies.length;_sz(x,z);if(zombies.length>n)zombies[zombies.length-1].hp=dHp();};
var _uz=updateZombies;updateZombies=function(dt){
 _uz(dt*dSpd());
 zombies.forEach(function(z){var t=topY(Math.round(z.group.position.x/GRID),Math.round(z.group.position.z/GRID),YMAX);if(t===null&&cur&&cur.g&&cur.g.empty)t=0.5;if(t!==null)z.group.position.y=t*GRID+Math.sin(z.bobT)*GRID*0.06;});
 updAnimals(dt);
};
var _uo=updateAimOutline;updateAimOutline=function(){_uo();if(!cfg.outline)aimOutline.visible=false;};
var _ig=ignitePortal;ignitePortal=function(frame,seed){_ig(frame);var p=portals[portals.length-1],sd=seed||(currentTarget&&currentTarget.block);if(p&&sd)p.seed={ix:sd.ix,iy:sd.iy,iz:sd.iz};dirty=true;};

/* ---------- player controller (Big blocks) ---------- */
var P={py:0,p0:0,gS:0,vy:0,jump:0,grounded:true,fly:false,up:false,dn:false,jx:0,jy:0,ox:0,oz:0,base:null,lastTap:0,hp:20,food:20,hurtT:0,regenT:0,foodT:0,vh:-1,vf:-1};
var _d=new THREE.Vector3(),_u=new THREE.Vector3(),_o=new THREE.Vector3(),_dv=new THREE.Vector3(),_qi=new THREE.Quaternion(),tPrev=0;
function resetPlayer(){
 P.ox=P.oz=0;P.vy=0;P.jump=0;P.grounded=true;P.fly=false;P.up=P.dn=false;
 var sg=spawnGround();P.gS=sg;P.p0=sg;P.py=sg;
}
function applyPos(){if(!P.base||worldAnchor)return;worldRoot.position.set(P.base.x-P.ox,P.base.y-P.py*bm(),P.base.z-P.oz);}
updateXRAnchor=function(frame){
 if(!worldAnchor||!xrRefSpace)return;
 var pose=frame.getPose(worldAnchor.anchorSpace,xrRefSpace);if(!pose)return;
 var p=pose.transform.position,o=pose.transform.orientation;
 worldRoot.position.set(p.x-P.ox,p.y-P.py*bm(),p.z-P.oz);
 var aq=new THREE.Quaternion(o.x,o.y,o.z,o.w);
 if(!worldAnchor._q0inv)worldAnchor._q0inv=aq.clone().invert();
 worldRoot.quaternion.copy(aq).multiply(worldAnchor._q0inv);
};
function setMode(m){
 if(!cur)return;
 cur.mode=m;dirty=true;P.up=P.dn=false;
 if(m!=='creative')P.fly=false;
 P.jump=Math.max(0,P.py-P.gS);P.grounded=P.jump<0.02;P.vy=0;
 P.hp=20;P.food=20;applyCfg();refreshHud();
 toast('Game mode: '+MODES[m]);chat('Game mode set to '+MODES[m]+'.');
}
function upPress(){
 var t=performance.now(),md=mode();
 if(md==='spectator'){P.up=true;return;}
 if(md==='creative'&&t-P.lastTap<320){P.fly=!P.fly;P.lastTap=0;if(!P.fly){P.jump=Math.max(0,P.py-P.gS);P.grounded=P.jump<0.02;P.vy=0;}toast(P.fly?'Flying on':'Flying off');P.up=P.fly;refreshHud();return;}
 P.lastTap=t;
 if(P.fly){P.up=true;return;}
 if(P.grounded){P.vy=9;P.grounded=false;}
}
function tick(){
 var now=performance.now(),dt=Math.min(0.1,(now-(tPrev||now))/1000);tPrev=now;
 if(!cur||!worldPlaced||!P.base)return;
 var md=mode(),lc=worldRootLocalOfCamera();
 if(imm()){
  var ix=Math.round(lc.x/GRID),iz=Math.round(lc.z/GRID),tg=groundAt(ix,iz,P.gS);
  if(tg===null)tg=(cur.g&&cur.g.empty)?0.5:P.gS;
  P.gS+=(tg-P.gS)*Math.min(1,dt*12);
  var vy=(P.up?1:0)-(P.dn?1:0),flying=(md==='spectator')||P.fly;
  if(flying){
   P.py+=vy*6*dt;
   if(md!=='spectator'){if(P.py<=P.gS+0.02&&P.dn){P.fly=false;P.jump=0;P.grounded=true;refreshHud();}else if(P.py<P.gS)P.py=P.gS;}
  }else{
   if(!P.grounded){P.vy-=32*dt;P.jump+=P.vy*dt;if(P.jump<=0){P.jump=0;P.vy=0;P.grounded=true;}}
   P.py=P.gS+P.jump;
  }
  if(Math.abs(P.jx)>0.08||Math.abs(P.jy)>0.08){
   camera.getWorldDirection(_d);
   var fx=_d.x,fz=_d.z,fy=_d.y,L=Math.hypot(fx,fz);
   if(L<0.15){_u.set(0,1,0).applyQuaternion(camera.quaternion);var sg=fy<0?1:-1;fx=_u.x*sg;fz=_u.z*sg;L=Math.hypot(fx,fz)||1;}
   fx/=L;fz/=L;
   var sp=cfg.walkSpeed*(flying?1.8:1)*dt,mx=fx*(-P.jy)+(-fz)*P.jx,mz=fz*(-P.jy)+fx*P.jx;
   P.ox+=mx*sp;P.oz+=mz*sp;
  }
 }else{P.py=P.p0;}
 applyPos();
 if(md==='survival'||md==='adventure'){
  if(cur.diff!=='peaceful'&&zombies.length){
   var near=false;zombies.forEach(function(z){if(Math.hypot(z.group.position.x-lc.x,z.group.position.z-lc.z)<ZOMBIE_STOP_DIST*1.3)near=true;});
   if(near){P.hurtT-=dt;if(P.hurtT<=0){P.hp=Math.max(0,P.hp-({easy:1,normal:2,hard:3}[cur.diff]||2));P.hurtT=1.5;P.regenT=0;sfx('hit');}}
  }
  P.regenT+=dt;if(P.regenT>4&&P.hp<20&&P.food>6){P.hp=Math.min(20,P.hp+1);P.regenT=3;}
  P.foodT+=dt;if(P.foodT>50&&P.food>6){P.food--;P.foodT=0;}
  if(P.hp<=0){toast('You died! Respawning...');chat('You died.');P.hp=20;P.food=20;despawnAllZombies();P.ox=P.oz=0;}
  updVitals();
 }
}
/* aiming in the infinite world: walk the ray through the voxel grid (terrain + your placed blocks) */
function isSolidCell(x,y,z){return occupied.has(x+','+y+','+z)||terrainAt(x,y,z)>0;}
function infTarget(){
 raycaster.far=settings.reach;raycaster.setFromCamera(NDC_CENTER,camera);
 var Sx=worldRoot.scale.x,bs=Sx*GRID;
 _qi.copy(worldRoot.quaternion).invert();
 _o.copy(raycaster.ray.origin).sub(worldRoot.position).applyQuaternion(_qi).multiplyScalar(1/bs);
 _dv.copy(raycaster.ray.direction).applyQuaternion(_qi).normalize();
 var maxT=settings.reach/bs,ux=_o.x+0.5,uy=_o.y+0.5,uz=_o.z+0.5,ix=Math.floor(ux),iy=Math.floor(uy),iz=Math.floor(uz);
 var dx=_dv.x,dy=_dv.y,dz=_dv.z,sx=dx>0?1:-1,sy=dy>0?1:-1,sz=dz>0?1:-1;
 var tdx=dx?Math.abs(1/dx):1e30,tdy=dy?Math.abs(1/dy):1e30,tdz=dz?Math.abs(1/dz):1e30;
 var tmx=dx?((dx>0?ix+1-ux:ux-ix)*tdx):1e30,tmy=dy?((dy>0?iy+1-uy:uy-iy)*tdy):1e30,tmz=dz?((dz>0?iz+1-uz:uz-iz)*tdz):1e30;
 var ax=-1,t=0,hit=null,n;
 for(n=0;n<700;n++){
  if(n>0&&isSolidCell(ix,iy,iz)){hit={ix:ix,iy:iy,iz:iz,t:t,ax:ax};break;}
  if(tmx<tmy&&tmx<tmz){t=tmx;if(t>maxT)break;ix+=sx;tmx+=tdx;ax=0;}
  else if(tmy<tmz){t=tmy;if(t>maxT)break;iy+=sy;tmy+=tdy;ax=1;}
  else{t=tmz;if(t>maxT)break;iz+=sz;tmz+=tdz;ax=2;}
 }
 var target=null,blockDist=hit?hit.t*bs:Infinity;
 if(hit){
  target={mode:'block',block:{ix:hit.ix,iy:hit.iy,iz:hit.iz},placeCell:{ix:hit.ix-(hit.ax===0?sx:0),iy:hit.iy-(hit.ax===1?sy:0),iz:hit.iz-(hit.ax===2?sz:0)}};
 }
 if(zombies.length){
  var zh=raycaster.intersectObjects(zombies.map(function(z){return z.hitMesh;}),false);
  if(zh.length&&zh[0].distance<blockDist&&zh[0].object.userData.isZombieHitbox)target={mode:'zombie',zombieId:zh[0].object.userData.zombieId};
 }
 if(cur.g&&cur.g.empty&&_dv.y<0&&(!target||target.mode!=='zombie')){
 var tp=(0.5-_o.y)/_dv.y;
 if(tp>0&&tp<=maxT&&(!hit||tp<hit.t))target={mode:'ground',placeCell:{ix:Math.round(_o.x+_dv.x*tp),iy:1,iz:Math.round(_o.z+_dv.z*tp)}};
}
currentTarget=target;updateAimOutline();
}
function doPlaceInf(){
 if(!worldPlaced){toast('Place the world first');return;}
 if(!currentTarget){toast('Point at a surface to build on');return;}
 if(currentTarget.mode==='zombie'){toast("Can't build on a mob - mine it first!");return;}
 if(selectedId==='flint_and_steel'){useFlintAndSteel();return;}
 if(selectedId==='zombie_spawn_egg'){useZombieSpawnEgg();return;}
 var c=currentTarget.placeCell;if(!c)return;
 if(c.iy<YMIN+1){toast('Too deep to build here');return;}
 if(!placeBlockAt(c.ix,c.iy,c.iz,selectedId))toast('Something is already there');
}
var _ut0=updateTargeting;updateTargeting=function(){
 tick();
 if(cur&&cur.inf){infTarget();chunkTick();}else{_ut0();}
};
var _fw=finalizeWorldPlacement;finalizeWorldPlacement=function(){
 if(cur){P.base=worldRoot.position.clone();var SS=SCL();worldRoot.scale.setScalar(SS);worldScale=SS;resetPlayer();applyPos();}
 worldRoot.visible=true;_fw();applyCfg();refreshHud();
};
function applyBlockSize(){
 if(!worldPlaced||!cur){refreshHud();return;}
 var SS=SCL();worldRoot.scale.setScalar(SS);worldScale=SS;resetPlayer();applyPos();applyCfg();refreshHud();
 toast('Block size: '+cfg.blockSize+(imm()?' (life-size)':''));
}
function updVitals(){
 var h=Math.ceil(P.hp/2),f=Math.ceil(P.food/2);
 if(h===P.vh&&f===P.vf)return;P.vh=h;P.vf=f;
 var hs=$('mc-hearts').children,fs=$('mc-food').children,i;
 for(i=0;i<10;i++){hs[i].classList.toggle('off',i>=h);fs[i].classList.toggle('off',i>=f);}
}
function refreshHud(){
 var m=mode(),on=!!cur&&worldPlaced,b=document.body.classList;
 b.toggle('mc-spec',on&&m==='spectator');
 $('mc-move').style.display=(on&&imm())?'flex':'none';
 $('mc-dn').style.display=(cfg.ctlDown&&(m==='spectator'||P.fly))?'flex':'none';
 $('mc-vit').style.display=(on&&(m==='survival'||m==='adventure'))?'flex':'none';
 $('mc-clog').style.display=on?'block':'none';
}

/* ---------- control layout ---------- */
var LAYDEF={joy:[0.03,0.13],up:[0.34,0.13],dn:[0.34,0.22]};
var LAYK=[['joy','Joystick'],['up','Jump / Up'],['dn','Down']];
function layPos(k){var l=cfg.layout&&cfg.layout[k];return l||LAYDEF[k];}
function insetB(){var d=document.createElement('div');d.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom);visibility:hidden';document.body.appendChild(d);var h=d.offsetHeight;d.remove();return h;}
function applyLayout(){
 var W=window.innerWidth,VHt=window.innerHeight;
 [['joy','mc-joy'],['up','mc-up'],['dn','mc-dn']].forEach(function(a){
  var e=$(a[1]),pp=layPos(a[0]);if(!e)return;
  e.style.left=Math.round(pp[0]*W)+'px';e.style.right='auto';e.style.top='auto';
  e.style.bottom='calc(env(safe-area-inset-bottom) + '+Math.round(pp[1]*VHt)+'px)';
 });
 var r=document.documentElement.style;r.setProperty('--joy',cfg.joySize+'px');r.setProperty('--jb',cfg.btnSz+'px');
 var mv=$('mc-move');if(mv)mv.style.opacity=String(cfg.ctlAlpha/100);
 document.body.classList.toggle('mc-nojoy',!cfg.ctlJoy);document.body.classList.toggle('mc-nojump',!cfg.ctlJump);
}
var _acfg=applyCfg;applyCfg=function(){_acfg();applyLayout();refreshHud();};
window.addEventListener('resize',applyLayout);
function ghostSize(k){return k==='joy'?cfg.joySize:cfg.btnSz;}
function placeGhost(k){
 var g=$('lg-'+k),pp=layPos(k),sz=ghostSize(k);if(!g)return;
 g.style.width=sz+'px';g.style.height=sz+'px';g.style.borderRadius=k==='joy'?'50%':'0';
 g.style.left=Math.round(pp[0]*window.innerWidth)+'px';
 g.style.bottom='calc(env(safe-area-inset-bottom) + '+Math.round(pp[1]*window.innerHeight)+'px)';
}
function openLayout(){
 var ov=$('mc-lay');
 if(!ov){
  ov=el('div','mc-ov');ov.id='mc-lay';
  ov.innerHTML='<div class="mc-note" style="position:fixed;top:calc(14px + env(safe-area-inset-top));left:0;right:0;text-align:center;z-index:67;pointer-events:none">Drag the controls where you want them</div><div style="position:fixed;left:0;right:0;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;gap:10px;justify-content:center;z-index:67"><button class="mcb green" id="lay-done">Done</button><button class="mcb" id="lay-reset">Reset</button></div>';
  document.body.appendChild(ov);
  LAYK.forEach(function(a){
   var k=a[0],g=el('div','mc-ghost',a[1]);g.id='lg-'+k;ov.appendChild(g);
   var dx=0,dy=0,drag=false;
   g.addEventListener('pointerdown',function(e){drag=true;try{g.setPointerCapture(e.pointerId);}catch(x){}var r=g.getBoundingClientRect();dx=e.clientX-r.left;dy=e.clientY-r.bottom;e.preventDefault();});
   g.addEventListener('pointermove',function(e){
    if(!drag)return;
    var W=window.innerWidth,VHt=window.innerHeight,sz=ghostSize(k);
    var left=Math.max(0,Math.min(W-sz,e.clientX-dx)),bottom=Math.max(0,Math.min(VHt-sz,VHt-(e.clientY-dy)-insetB()));
    cfg.layout=Object.assign({},cfg.layout);cfg.layout[k]=[left/W,bottom/VHt];placeGhost(k);applyLayout();
   });
   function end(){if(drag){drag=false;saveCfg();}}
   g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
  });
  $('lay-done').onclick=function(){ov.classList.remove('on');openSettings();};
  $('lay-reset').onclick=function(){cfg.layout={};saveCfg();applyLayout();LAYK.forEach(function(a){placeGhost(a[0]);});};
 }
 closeSettings();LAYK.forEach(function(a){placeGhost(a[0]);});ov.classList.add('on');
}
function CTLSEC(p){
 p.appendChild(togCtl('Joystick','Walk around in Big blocks mode',cg('ctlJoy'),cs('ctlJoy')));
 p.appendChild(togCtl('Jump / Up button','Jump, fly up (double-tap in Creative) and Up in Spectator',cg('ctlJump'),cs('ctlJump')));
 p.appendChild(togCtl('Down button','Shown while flying',cg('ctlDown'),cs('ctlDown')));
 p.appendChild(rangeCtl('Joystick size',80,180,4,cg('joySize'),cs('joySize'),function(v){return Math.round(v)+' px';}));
 p.appendChild(rangeCtl('Button size',44,90,2,cg('btnSz'),cs('btnSz'),function(v){return Math.round(v)+' px';}));
 p.appendChild(rangeCtl('Control opacity',30,100,5,cg('ctlAlpha'),cs('ctlAlpha'),function(v){return Math.round(v)+'%';}));
 var b=el('button','mcb green','Edit layout (drag controls)');b.style.margin='12px 14px 4px';b.onclick=openLayout;p.appendChild(b);
 var r=el('button','mcb','Reset layout');r.style.margin='8px 14px 12px';r.onclick=function(){cfg.layout={};saveCfg();applyLayout();say('Layout reset');};p.appendChild(r);
 p.appendChild(el('div','mc-note','The joystick and Jump / Up / Down buttons appear when Block size is Big. In the other sizes you move by walking.'));
}

/* ---------- chat ---------- */
function chat(msg,cls){
 chatLines.push({t:Date.now(),m:msg,c:cls||''});if(chatLines.length>80)chatLines.shift();
 var L=$('mcc-list');if(L){var d=el('div',cls||'',msg);L.appendChild(d);L.scrollTop=L.scrollHeight;}
 var cl=$('mc-clog');if(cl){var line=el('div','',msg);cl.appendChild(line);while(cl.children.length>5)cl.removeChild(cl.firstChild);clearTimeout(clogT);clogT=setTimeout(function(){cl.innerHTML='';},9000);}
}
function runCmd(txt){
 var a=txt.slice(1).trim().split(/\s+/),c=(a.shift()||'').toLowerCase(),v=(a[0]||'').toLowerCase();
 if(c==='help'){chat('/gamemode survival|creative|spectator|adventure, /difficulty peaceful|easy|normal|hard, /time day|sunset|night, /seed, /kill, /home, /clear');return;}
 if(c==='gamemode'||c==='gm'){var mm={s:'survival','0':'survival',survival:'survival',c:'creative','1':'creative',creative:'creative',sp:'spectator','3':'spectator',spectator:'spectator',a:'adventure','2':'adventure',adventure:'adventure'}[v];if(!mm){chat('Usage: /gamemode survival|creative|spectator|adventure','err');return;}setMode(mm);return;}
 if(c==='difficulty'){var dd={p:'peaceful','0':'peaceful',peaceful:'peaceful',e:'easy','1':'easy',easy:'easy',n:'normal','2':'normal',normal:'normal',h:'hard','3':'hard',hard:'hard'}[v];if(!dd||!cur){chat('Usage: /difficulty peaceful|easy|normal|hard','err');return;}cur.diff=dd;dirty=true;applyCfg();chat('Difficulty set to '+dd+'.');return;}
 if(c==='time'){var t=a[a.length-1];if(t==='day'||t==='sunset'||t==='night'){if(cur){cur.light=t;dirty=true;}setLight(t);chat('Time set to '+t+'.');}else chat('Usage: /time day|sunset|night','err');return;}
 if(c==='seed'){chat('Seed: '+(cur&&cur.feat?cur.seed:'(off)'));return;}
 if(c==='kill'){despawnAllZombies();chat('Zombies removed.');return;}
 if(c==='home'){P.ox=P.oz=0;chat('Back at the start.');return;}
 if(c==='clear'){chatLines=[];$('mcc-list').innerHTML='';return;}
 chat('Unknown command. Try /help','err');
}
function sendChat(){var i=$('mcc-in'),t=i.value.trim();i.value='';if(!t)return;if(t.charAt(0)==='/')runCmd(t);else chat('<Player> '+t);}
function openChat(){$('mc-chat').classList.add('on');setTimeout(function(){$('mcc-in').focus();},50);}
function closeChat(){$('mc-chat').classList.remove('on');}

/* ---------- ui controls ---------- */
function segCtl(label,opts,get,set,desc){
 var r=el('div','mc-row');r.appendChild(el('div','mc-rl',label));
 var sg=el('div','mc-seg'),d=el('div','mc-sub',desc?(desc[get()]||''):'');
 opts.forEach(function(o){
  var b=el('button','mcb'+(String(get())===String(o[0])?' on':''),o[1]);
  b.onclick=function(){set(o[0]);Array.prototype.forEach.call(sg.children,function(x,i){x.classList.toggle('on',String(opts[i][0])===String(o[0]));});if(desc)d.textContent=desc[o[0]]||'';};
  sg.appendChild(b);
 });
 r.appendChild(sg);if(desc)r.appendChild(d);return r;
}
function togCtl(label,sub,get,set){
 var r=el('div','mc-row mc-flex'),l=el('div');l.appendChild(el('div','mc-rl',label));if(sub)l.appendChild(el('div','mc-sub',sub));
 var b=el('button','mcb mc-tog'+(get()?' on':''),get()?'ON':'OFF');
 b.onclick=function(){var v=!get();set(v);b.classList.toggle('on',v);b.textContent=v?'ON':'OFF';};
 r.appendChild(l);r.appendChild(b);return r;
}
function rangeCtl(label,min,max,step,get,set,fmt){
 var r=el('div','mc-row'),l=el('div','mc-rl',label+': '),sp=el('span'),inp=el('input');
 inp.type='range';inp.min=min;inp.max=max;inp.step=step;inp.value=get();sp.textContent=fmt?fmt(get()):get();
 inp.oninput=function(){var v=parseFloat(inp.value);set(v);sp.textContent=fmt?fmt(v):v;};
 l.appendChild(sp);r.appendChild(l);r.appendChild(inp);return r;
}
function textCtl(label,get,set,ph){
 var r=el('div','mc-row');r.appendChild(el('div','mc-rl',label));
 var i=el('input','mc-in');i.type='text';i.maxLength=32;i.value=get()||'';i.placeholder=ph||'';i.oninput=function(){set(i.value);};
 r.appendChild(i);return r;
}
function cg(k){return function(){return cfg[k];};}
function cs(k){return function(v){cset(k,v);};}
function mb(n){return n>=1e9?(n/1e9).toFixed(1)+' GB':Math.round(n/1e6)+' MB';}
async function copyWorlds(){
 try{
  if(!dirH)await loadFolderHandle();
  if(!dirH){say('Choose a folder first');return;}
  if(!(await folderPermission(true))){say('Folder access not granted');return;}
  var from=cfg.storage==='folder'?IDBS:FOLD,to=cfg.storage==='folder'?FOLD:IDBS,list=await from.list(),n=0;
  for(var i=0;i<list.length;i++){var d=await from.get(list[i].id);await to.put(list[i],d);n++;}
  say('Copied '+n+' world'+(n===1?'':'s'));
 }catch(e){say('Copy failed: '+(e&&e.message||e));}
}
function renderStorage(p){
 p.innerHTML='';
 p.appendChild(segCtl('World storage',[['idb','Browser (IndexedDB)'],['folder','Custom folder']],cg('storage'),async function(v){
  if(v==='folder'){if(!dirH)await loadFolderHandle();if(!dirH&&!(await chooseFolder())){cfg.storage='idb';saveCfg();renderStorage(p);return;}}
  cfg.storage=v;saveCfg();renderStorage(p);
 },{idb:'Saved inside the browser. Always works and can grow as large as your free space allows.',folder:'Saved as files in a folder you choose. Needs a browser with folder access (Chrome).'}));
 var fr=el('div','mc-row mc-flex'),fl=el('div');fl.appendChild(el('div','mc-rl','Folder'));
 fl.appendChild(el('div','mc-sub',window.showDirectoryPicker?(cfg.folderName?'Current: '+cfg.folderName:'No folder chosen yet'):'Folder access is not supported in this browser'));
 var fb=el('button','mcb','Choose');fb.disabled=!window.showDirectoryPicker;fb.onclick=async function(){if(await chooseFolder())renderStorage(p);};
 fr.appendChild(fl);fr.appendChild(fb);p.appendChild(fr);
 var ar=el('div','mc-row mc-seg');
 var perm=el('button','mcb','Allow folder access');perm.disabled=!dirH;perm.onclick=async function(){var ok=await folderPermission(true);say(ok?'Folder access granted':'Folder access not granted');};
 var cp=el('button','mcb',cfg.storage==='folder'?'Copy browser worlds to folder':'Copy folder worlds to browser');cp.onclick=copyWorlds;
 ar.appendChild(perm);ar.appendChild(cp);p.appendChild(ar);
 p.appendChild(segCtl('Autosave',[[5,'5 s'],[15,'15 s'],[30,'30 s'],[60,'1 min']],cg('autosave'),cs('autosave')));
 var info=el('div','mc-note','Checking storage...');p.appendChild(info);
 var pr=el('div','mc-row mc-flex'),pl=el('div');pl.appendChild(el('div','mc-rl','Keep data'));var ps=el('div','mc-sub','Checking...');pl.appendChild(ps);
 var pbtn=el('button','mcb','Request');
 pbtn.onclick=async function(){try{var ok=await navigator.storage.persist();say(ok?'Persistent storage enabled':'The browser declined');renderStorage(p);}catch(e){say('Not supported');}};
 pr.appendChild(pl);pr.appendChild(pbtn);p.appendChild(pr);
 if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(function(e){info.textContent='Browser storage: '+mb(e.usage||0)+' used of about '+mb(e.quota||0)+' available to this app.';});else info.textContent='Storage size is not reported by this browser.';
 if(navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(function(v){ps.textContent=v?'Persistent: the browser will not clear your worlds automatically.':'Not persistent: the browser may clear data when the phone is low on space.';});
}
var SECS=[
['Game',function(p){
 if(cur){
  p.appendChild(textCtl('World name',function(){return cur.name;},function(v){cur.name=v||'My World';dirty=true;}));
  p.appendChild(segCtl('Game mode',MODE_OPTS,function(){return cur.mode;},function(v){setMode(v);},MODE_D));
  p.appendChild(segCtl('Difficulty',DIFF_OPTS,function(){return cur.diff;},function(v){cur.diff=v;dirty=true;applyCfg();},DIFF_D));
  p.appendChild(segCtl('Time of day',[['day','Day'],['sunset','Sunset'],['night','Night']],function(){return cur.light||'day';},function(v){cur.light=v;setLight(v);dirty=true;}));
 }
 p.appendChild(segCtl('Block size',BS_OPTS,cg('blockSize'),cs('blockSize'),BS_D));
 if(!cur)p.appendChild(el('div','mc-note','Game mode, difficulty and time of day appear here while you are inside a world.'));
}],
['Controls',CTLSEC],
['Touch',function(p){
 p.appendChild(segCtl('Action button size',[['s','Small'],['m','Medium'],['l','Large']],cg('btnSize'),cs('btnSize')));
 p.appendChild(segCtl('Action button side',[['right','Right'],['left','Left']],cg('btnSide'),cs('btnSide')));
 p.appendChild(segCtl('Crosshair size',[['s','Small'],['m','Medium'],['l','Large']],cg('crossSize'),cs('crossSize')));
 p.appendChild(rangeCtl('Walk speed (Big blocks)',1,8,0.5,cg('walkSpeed'),cs('walkSpeed'),function(v){return v+' m/s';}));
 p.appendChild(togCtl('Hold to repeat','Hold MINE or PLACE to keep going',cg('hold'),cs('hold')));
 p.appendChild(togCtl('Vibration','Short buzz on every action',cg('haptics'),cs('haptics')));
 p.appendChild(togCtl('Block outline','Black outline on the block you aim at',cg('outline'),cs('outline')));
}],
['General',function(p){
 p.appendChild(togCtl('Mobs','Allow zombies to spawn',cg('mobs'),cs('mobs')));
 p.appendChild(rangeCtl('Reach',2,12,0.5,cg('reach'),cs('reach'),function(v){return v+' m';}));
 p.appendChild(togCtl('Show messages','Small tips at the top of the screen',cg('tips'),cs('tips')));
 p.appendChild(togCtl('Show tracking banner',null,cg('banner'),cs('banner')));
}],
['Video',function(p){
 p.appendChild(segCtl('Render quality',[['l','Low'],['m','Medium'],['h','High']],cg('renderScale'),cs('renderScale')));
 p.appendChild(togCtl('Shadows','Off in Big blocks mode to save battery',cg('shadows'),cs('shadows')));
 p.appendChild(rangeCtl('Render distance',2,6,1,cg('viewDist'),cs('viewDist'),function(v){return v+' chunks ('+(v*8)+' blocks)';}));
 p.appendChild(rangeCtl('Field of view',50,100,1,cg('fov'),cs('fov'),function(v){return Math.round(v)+'';}));
 p.appendChild(togCtl('Minecraft textures (online)','Downloads real block textures',cg('onlineTex'),cs('onlineTex')));
}],
['Audio',function(p){
 p.appendChild(togCtl('Sound effects',null,cg('sfx'),cs('sfx')));
 p.appendChild(rangeCtl('Volume',0,100,5,cg('vol'),cs('vol'),function(v){return Math.round(v)+'%';}));
}],
['Accessibility',function(p){
 p.appendChild(segCtl('Menu text size',[[90,'Small'],[100,'Normal'],[120,'Large'],[140,'Huge']],cg('uiScale'),cs('uiScale')));
 p.appendChild(togCtl('Reduce motion','Turns off animations and particles',cg('reduceMotion'),cs('reduceMotion')));
}],
['Storage',renderStorage],
['About',function(p){
 var r=el('div','mc-row');r.appendChild(el('div','mc-rl','AR Craft'));r.appendChild(el('div','mc-sub','Version '+VER));p.appendChild(r);
 p.appendChild(el('div','mc-note','Worlds are saved on this device. In AR the world is placed again each time, so it loads where you choose to place it, not at its old spot.'));
 var b=el('button','mcb red','Reset all settings');b.style.margin='12px 14px';
 b.onclick=function(){var keep={storage:cfg.storage,folderName:cfg.folderName};cfg=Object.assign({},DEF,keep);saveCfg();applyCfg();applyBlockSize();openSec(lastSec);say('Settings reset');};
 p.appendChild(b);
}]
];
var lastSec=0;
function openSec(i){
 lastSec=i;var pane=$('mcs-pane');pane.innerHTML='';SECS[i][1](pane);
 Array.prototype.forEach.call($('mcs-nav').children,function(b,j){b.classList.toggle('on',j===i);});
}
function openSettings(){
 var nav=$('mcs-nav');nav.innerHTML='';
 SECS.forEach(function(s,i){var b=el('button','',s[0]);b.onclick=function(){openSec(i);};nav.appendChild(b);});
 openSec(Math.min(lastSec,SECS.length-1));$('mc-settings').classList.add('on');
}
function closeSettings(){$('mc-settings').classList.remove('on');}
function openPause(){$('mcp-title').textContent='Game is paused';$('mcp-sub').textContent=(cur?cur.name+' - ':'')+(lastSaved?'saved '+new Date(lastSaved).toLocaleTimeString():'not saved yet');$('mc-pause').classList.add('on');}
function closePause(){$('mc-pause').classList.remove('on');}

/* ---------- worlds ---------- */
function newId(){return 'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function fmtDate(t){var d=new Date(t||Date.now()),p=function(n){return (n<10?'0':'')+n;};return p(d.getMonth()+1)+'/'+p(d.getDate())+'/'+p(d.getFullYear()%100);}
function uniqueName(base){var names={};worldsCache.forEach(function(w){names[w.name]=1;});if(!names[base])return base;var i=2;while(names[base+' '+i])i++;return base+' '+i;}
async function showWorlds(){
 var list=[];try{list=await BK.list();}catch(e){say('Could not read worlds: '+(e&&e.message||e));}
 list.sort(function(a,b){return (b.updated||0)-(a.updated||0);});worldsCache=list;
 $('mc-wc').textContent=list.length;
 var g=$('mc-grid');g.innerHTML='';
 if(!list.length)g.appendChild(el('div','mc-note','No worlds yet. Tap Create new world to start.'));
 list.forEach(function(m){
  var card=el('div','mc-card'),th=el('div','mc-th');
  if(m.thumb)th.style.backgroundImage='url('+m.thumb+')';
  th.appendChild(el('span','mc-tag',MODES[m.mode]||'Survival'));th.onclick=function(){playWorld(m);};
  var row=el('div','mc-crow'),info=el('button','mc-cinfo');
  info.appendChild(el('div','',m.name));info.appendChild(el('div','mc-sub',fmtDate(m.updated)+' - '+(m.count||0)+(m.inf?' edits':' blocks')));
  info.onclick=function(){playWorld(m);};
  var ed=el('button','mc-edit');ed.innerHTML=ic('pen');ed.onclick=function(){formScreen(m,false);go('form');};
  row.appendChild(info);row.appendChild(ed);card.appendChild(th);card.appendChild(row);g.appendChild(card);
 });
}
async function playWorld(meta,data){
 if(startBtn.disabled){say(supportNote.textContent||'AR is not available here');return;}
 say('Loading world...');
 try{if(!data)data=await BK.get(meta.id);}catch(e){say('Could not load world: '+(e&&e.message||e));return;}
 data=data||{palette:[],b:[],portals:[],removed:[]};
 cur=meta;cur.g=GEN(cur);cur.inf=!!(cur.inf||data.v>=3);
 clearWorld();applyData(data);
 if(cur.inf){for(var dx=-1;dx<=1;dx++)for(var dz=-1;dz<=1;dz++)loadChunk(dx,dz);}
 setLight(cur.light);applyCfg();dirty=false;P.hp=20;P.food=20;
 worldRoot.visible=false;
 startBtn.click();
}
async function createWorld(f){
 var meta={id:newId(),name:(f.name||'').trim()||uniqueName('My World'),mode:f.mode,diff:f.diff,light:f.light,tnt:f.tnt,eggs:f.eggs,flat:!!f.flat,feat:!!f.feat,seed:f.feat?((f.seed||'').trim()||('s'+Math.floor(Math.random()*1e9))):'default',inf:true,created:Date.now(),updated:Date.now()};
 var data={v:3,palette:[],b:[],portals:[],removed:[]};
 meta.count=0;meta.thumb=thumbWorld(meta,data);
 try{await BK.put(meta,data);}catch(e){say('Could not save: '+(e&&e.message||e));return;}
 playWorld(meta,data);
}
async function commitEdit(meta,f){
 meta.name=(f.name||'').trim()||'My World';meta.mode=f.mode;meta.diff=f.diff;meta.light=f.light;meta.tnt=f.tnt;meta.eggs=f.eggs;meta.updated=Date.now();
 var m2=Object.assign({},meta);delete m2.g;
 try{await BK.putMeta(m2);}catch(e){say('Could not save changes');}
}
async function duplicateWorld(m){
 var d=await BK.get(m.id),n=Object.assign({},m,{id:newId(),name:uniqueName(m.name+' copy'),created:Date.now(),updated:Date.now()});delete n.g;
 await BK.put(n,d||{v:3,palette:[],b:[],portals:[],removed:[]});
}
function formScreen(meta,isNew){
 var f=Object.assign({name:'',mode:'survival',diff:'normal',light:'day',tnt:true,eggs:true,flat:false,feat:true,seed:''},meta||{});
 var R=$('mcs-form');R.innerHTML='';
 var top=el('div','mc-top'),bk=el('button','mcb sm');bk.innerHTML=ic('chevron-left');
 bk.onclick=async function(){if(!isNew)await commitEdit(meta,f);await showWorlds();go('worlds');};
 top.appendChild(bk);top.appendChild(el('div','mc-tab',isNew?'Create new world':'Edit world'));R.appendChild(top);
 var cols=el('div','mc-cols'),side=el('div','mc-side'),prev=el('div','mc-prev');
 function updPrev(){
  var u;
  if(isNew)u=thumbWorld({inf:true,flat:f.flat,feat:f.feat,seed:f.feat?(f.seed||'preview'):'default'},{b:[],palette:[]});
  else u=meta.thumb;
  prev.style.backgroundImage=u?'url('+u+')':'none';
 }
 updPrev();side.appendChild(prev);
 var pri=el('button','mcb green');pri.innerHTML=isNew?ic('plus')+' Create':ic('play')+' Play';
 pri.onclick=async function(){if(isNew)await createWorld(f);else{await commitEdit(meta,f);playWorld(meta);}};
 side.appendChild(pri);
 if(!isNew){
  var dup=el('button','mcb');dup.innerHTML=ic('copy')+' Duplicate';
  dup.onclick=async function(){await commitEdit(meta,f);try{await duplicateWorld(meta);}catch(e){say('Duplicate failed');}await showWorlds();go('worlds');};
  var del=el('button','mcb red');del.innerHTML=ic('trash')+' Delete world';var armed=false;
  del.onclick=async function(){
   if(!armed){armed=true;del.textContent='Tap again to delete';setTimeout(function(){armed=false;del.innerHTML=ic('trash')+' Delete world';},3000);return;}
   try{await BK.del(meta.id);}catch(e){say('Delete failed');}await showWorlds();go('worlds');
  };
  side.appendChild(dup);side.appendChild(del);
 }
 var main=el('div','mc-main'),tabs=el('div','mc-tabs'),body=el('div');
 function tabGeneral(b){
  b.appendChild(textCtl('World name',function(){return f.name;},function(v){f.name=v;},'My World'));
  b.appendChild(segCtl('Game mode',MODE_OPTS,function(){return f.mode;},function(v){f.mode=v;},MODE_D));
  b.appendChild(segCtl('Difficulty',DIFF_OPTS,function(){return f.diff;},function(v){f.diff=v;},DIFF_D));
 }
 function tabWorld(b){
  if(isNew){
   b.appendChild(segCtl('World type',[['gen','Generated'],['flat','Flat']],function(){return f.flat?'flat':'gen';},function(v){f.flat=(v==='flat');updPrev();},{gen:'Infinite hills made from the seed. They appear in your room and you start on the grass.',flat:'An infinite flat grass world (needs Generate world on).'}));
   var seedRow=textCtl('Seed',function(){return f.seed;},function(v){f.seed=v;},'Random'),inp=seedRow.querySelector('input');
   inp.disabled=!f.feat;seedRow.style.opacity=f.feat?'1':'0.5';
   inp.addEventListener('change',updPrev);
   b.appendChild(togCtl('Generate world','On: terrain, caves, trees and animals come from the seed. Off: a completely empty world where only blocks you place exist, and the seed box is disabled.',function(){return f.feat;},function(v){f.feat=v;inp.disabled=!v;seedRow.style.opacity=v?'1':'0.5';updPrev();}));
   b.appendChild(seedRow);
   b.appendChild(el('div','mc-note','The world is infinite and loads in chunks around you. These settings are fixed once the world is created. Only the blocks you place or break are saved.'));
  }else{
   var r=el('div','mc-row');r.appendChild(el('div','mc-rl','World type'));
   r.appendChild(el('div','mc-sub',meta.inf?(meta.feat?((meta.flat?'Infinite flat':'Infinite generated')+' - seed '+meta.seed+', trees and animals on'):'Infinite empty world - nothing is generated, only blocks you place'):'Older finite world (made before infinite worlds)'));
   b.appendChild(r);
   b.appendChild(el('div','mc-note','World type, seed and trees/animals cannot be changed after creation.'));
  }
  b.appendChild(segCtl('Time of day',[['day','Day'],['sunset','Sunset'],['night','Night']],function(){return f.light;},function(v){f.light=v;}));
  b.appendChild(segCtl('Block size (all worlds)',BS_OPTS,cg('blockSize'),cs('blockSize'),BS_D));
 }
 function tabCheats(b){
  b.appendChild(togCtl('TNT breaks blocks','Off keeps blocks safe from explosions',function(){return f.tnt!==false;},function(v){f.tnt=v;}));
  b.appendChild(togCtl('Spawn eggs','Allow the Zombie Spawn Egg',function(){return f.eggs!==false;},function(v){f.eggs=v;}));
 }
 var TABS=[['General',tabGeneral],['World',tabWorld],['Cheats',tabCheats]],tbs=[];
 function openTab(i){body.innerHTML='';TABS[i][1](body);tbs.forEach(function(b,j){b.classList.toggle('on',j===i);});}
 TABS.forEach(function(t,i){var b=el('button','',t[0]);b.onclick=function(){openTab(i);};tabs.appendChild(b);tbs.push(b);});
 main.appendChild(tabs);main.appendChild(body);cols.appendChild(side);cols.appendChild(main);R.appendChild(cols);openTab(0);
}
function go(n){$('mc').setAttribute('data-s',n);['main','worlds','form'].forEach(function(k){$('mcs-'+k).classList.toggle('on',k===n);});}
function endGame(){
 if(!cur)return;
 saveWorld(true);clearWorld();cur=null;P.base=null;
 worldRoot.visible=true;worldRoot.scale.setScalar(1);worldScale=1;setLight('day');applyCfg();refreshHud();
 $('mc-clog').innerHTML='';
}
function quitToTitle(){
 closePause();closeSettings();closeChat();
 if(xrSession){try{xrSession.end();}catch(e){}return;}
 stopCameraFeed();usingOrientationFallback=false;worldPlaced=false;
 hud.classList.add('hidden');placementScreen.classList.add('hidden');startScreen.classList.remove('hidden');
}

/* ---------- menu background ---------- */
var menu3d=false,mScene=null,mCam=null,mClouds=[];
function init3dMenu(){
 try{
  mScene=new THREE.Scene();mScene.background=new THREE.Color(0x79a6ff);mScene.fog=new THREE.Fog(0x79a6ff,16,42);
  mScene.add(new THREE.HemisphereLight(0xffffff,0x6f7f55,0.95));
  var dl=new THREE.DirectionalLight(0xffffff,0.9);dl.position.set(6,12,4);mScene.add(dl);
  var root=new THREE.Group();root.scale.setScalar(1/GRID);mScene.add(root);
  var g=GEN({flat:false,feat:true,seed:'menu'}),cx,cz;
  for(cx=-2;cx<=2;cx++)for(cz=-2;cz<=2;cz++){var c=fillVox(g,cx,cz);c.mesh=meshVox(c);if(c.mesh)root.add(c.mesh);}
  var cm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,fog:false}),i;
  for(i=0;i<6;i++){var cl=new THREE.Mesh(new THREE.BoxGeometry(5+i%3*2,1,3+i%2*2),cm);cl.position.set(-30+i*11,15+(i%3),-18+i*7);mScene.add(cl);mClouds.push(cl);}
  mCam=new THREE.PerspectiveCamera(70,window.innerWidth/window.innerHeight,0.1,120);
  window.addEventListener('resize',function(){mCam.aspect=window.innerWidth/window.innerHeight;mCam.updateProjectionMatrix();});
  var _rr=renderer.render.bind(renderer);
  renderer.render=function(sc,cam){
   if(menu3d&&!renderer.xr.isPresenting){
    var t=cfg.reduceMotion?0:performance.now()/1000,a=t*0.06;
    mCam.position.set(Math.cos(a)*12,9+Math.sin(t*0.2)*0.6,Math.sin(a)*12);mCam.lookAt(0,3,0);
    mClouds.forEach(function(c){c.position.x+=0.004;if(c.position.x>40)c.position.x=-40;});
    return _rr(mScene,mCam);
   }
   return _rr(sc,cam);
  };
 }catch(e){console.error('[AR Craft] 3D menu failed',e);$('mc').style.background='#79a6ff';}
}
function loadBtnBg(){
 var urls=TEXTURE_SOURCES.map(function(f){return f('block','stone');}),i=0;
 (function t(){if(i>=urls.length)return;var im=new Image();im.onload=function(){document.documentElement.style.setProperty('--mcbtn','url('+urls[i]+')');};im.onerror=function(){i++;t();};im.src=urls[i];})();
}

/* ---------- styles ---------- */
var CSS=[
':root{--mcs:1}',
'#mc,.mc-ov,#mc-toast,#mc-clog,#mc-vit{font-family:"Jersey 10","Press Start 2P",monospace;color:#fff;font-size:calc(22px*var(--mcs));-webkit-user-select:none;user-select:none}',
'#mc{position:fixed;inset:0;z-index:35;display:none;overflow:hidden;touch-action:pan-y}#mc.show{display:block}',
'body.wf-open #mc,body.wf-open #mc-settings,body.wf-open #mc-pause,body.wf-open #mc-chat,body.wf-open #mc-move,body.wf-open #mc-vit,body.wf-open #mc-clog{display:none!important}',
'#start-screen{background:none!important;pointer-events:none!important}#start-screen>*{display:none!important}',
'.mc-bg{position:absolute;inset:0;background-repeat:repeat-x;background-size:auto 100%;image-rendering:pixelated;animation:mcpan 240s linear infinite}',
'@keyframes mcpan{from{background-position:0 0}to{background-position:-240vh 0}}',
'@keyframes mcpulse{from{transform:rotate(-12deg) scale(.94)}to{transform:rotate(-12deg) scale(1.06)}}',
'body.mc-reduce .mc-bg,body.mc-reduce .mc-splash{animation:none}',
'.mc-shade{position:absolute;inset:0;background:rgba(0,0,0,.28)}',
'.mc-scr{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;padding:calc(14px + env(safe-area-inset-top)) 14px 20px;overflow-y:auto}.mc-scr.on{display:flex}',
'#mcs-main{justify-content:center}',
'.mc-apps{position:absolute;top:calc(12px + env(safe-area-inset-top));left:12px;z-index:3;display:none}#mc[data-s="main"] .mc-apps{display:block}',
'.mc-logo{font-family:"Press Start 2P",monospace;font-size:clamp(20px,7vw,54px);color:#c9c5bc;text-align:center;line-height:1.2;margin-top:-4vh;text-shadow:3px 0 #000,-3px 0 #000,0 3px #000,0 -3px #000,3px 3px #000,-3px 3px #000,3px -3px #000,-3px -3px #000,0 9px 0 #55534f,0 12px 0 #000,3px 12px 0 #000,-3px 12px 0 #000}',
'.mc-splash{color:#ff0;transform:rotate(-12deg);margin:16px 0 4px 40%;text-shadow:2px 2px 0 #3f3f00;animation:mcpulse .8s ease-in-out infinite alternate}',
'.mc-stack{display:flex;flex-direction:column;gap:12px;width:min(86vw,380px);margin-top:3vh}.mc-stack .mcb{font-size:1.15em;padding:.65em}',
'.mcb{font:inherit;color:#3a3a3a;background:#c6c6c6;border:3px solid #1b1b1b;box-shadow:inset 3px 3px 0 #f5f5f5,inset -3px -3px 0 #7c7c7c;padding:.45em .9em;cursor:pointer;min-height:2.1em;line-height:1.1}',
'.mcb:active{background:#aeaeae;box-shadow:inset 3px 3px 0 #8a8a8a,inset -3px -3px 0 #e0e0e0}',
'.mcb.green,.mcb.on{background:#3c8527;color:#fff;box-shadow:inset 3px 3px 0 #62ad4a,inset -3px -3px 0 #21530f}',
'.mcb.red{background:#a53a32;color:#fff;box-shadow:inset 3px 3px 0 #cf6a60,inset -3px -3px 0 #5e1b16}',
'.mcb.sm{min-width:2.2em;padding:.3em .6em}.mcb:disabled{opacity:.5;pointer-events:none}',
'.mc-top{display:flex;gap:10px;align-items:stretch;width:100%;max-width:900px;margin-bottom:12px}',
'.mc-tab{flex:1;background:#313233;border:3px solid #1b1b1b;padding:.45em .8em;display:flex;align-items:center;justify-content:center}',
'.mc-wide{width:100%;max-width:900px}',
'.mc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;width:100%;max-width:900px;margin-top:12px}',
'.mc-card{background:#313233;border:3px solid #1b1b1b}',
'.mc-th{position:relative;height:120px;background:#0b1a3a center/cover no-repeat;image-rendering:pixelated;cursor:pointer}',
'.mc-tag{position:absolute;left:0;bottom:0;background:rgba(0,0,0,.7);padding:.05em .5em;font-size:.8em}',
'.mc-crow{display:flex;border-top:3px solid #1b1b1b}',
'.mc-cinfo{flex:1;text-align:left;padding:.45em .7em;background:#48494a;color:#fff;border:0;font:inherit;cursor:pointer}',
'.mc-edit{width:3em;background:#48494a;color:#fff;border:0;border-left:3px solid #1b1b1b;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:.9em}',
'.mc-note{padding:12px 14px;color:#d0d0d0;font-size:.85em}',
'.mc-cols{display:flex;flex-direction:column;gap:12px;width:100%;max-width:900px}',
'@media(min-width:760px){.mc-cols{flex-direction:row;align-items:flex-start}.mc-side{width:300px;flex:none}.mc-main{flex:1}}',
'.mc-side{background:#313233;border:3px solid #1b1b1b;padding:10px;display:flex;flex-direction:column;gap:8px}',
'.mc-prev{width:100%;aspect-ratio:5/3;background:#0b1a3a center/cover no-repeat;border:3px solid #1b1b1b;image-rendering:pixelated}',
'.mc-main{background:#48494a;border:3px solid #1b1b1b}.mc-tabs{display:flex;background:#313233}',
'.mc-tabs button{flex:1;padding:.6em;color:#d0d0d0;font:inherit;border:0;border-bottom:3px solid transparent;cursor:pointer;background:none}',
'.mc-tabs button.on{background:#48494a;color:#fff;border-bottom-color:#fff}',
'.mc-row{padding:12px 14px;border-top:2px solid #2d2e2f}.mc-flex{display:flex;align-items:center;justify-content:space-between;gap:10px}',
'.mc-rl{margin-bottom:6px}.mc-flex .mc-rl{margin-bottom:0}.mc-sub{font-size:.75em;color:#cfcfcf;margin-top:3px}',
'.mc-seg{display:flex;gap:6px;flex-wrap:wrap}.mc-seg .mcb{flex:1;min-width:4.5em}.mc-tog{min-width:4.2em}',
'.mc-in{width:100%;font:inherit;color:#fff;background:#1e1e1f;border:3px solid #111;padding:.5em;-webkit-user-select:text;user-select:text}.mc-in:disabled{opacity:.5}',
'.mc-row input[type=range]{width:100%;accent-color:#3c8527}',
'.mc-title{font-family:"Press Start 2P",monospace;font-size:.62em}',
'.mc-ov{position:fixed;inset:0;z-index:60;display:none;flex-direction:column;background:#2a2b2c;touch-action:pan-y}.mc-ov.on{display:flex}',
'.mc-sbar{display:flex;gap:10px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;background:#1e1e1f}',
'.mc-sbody{flex:1;display:flex;flex-direction:column;min-height:0}',
'.mc-snav{display:flex;overflow-x:auto;background:#313233;flex:none}',
'.mc-snav button{flex:none;padding:.7em 1em;color:#d0d0d0;font:inherit;border:0;border-bottom:3px solid transparent;white-space:nowrap;cursor:pointer;background:none}',
'.mc-snav button.on{background:#48494a;color:#fff;border-bottom-color:#fff}.mc-spane{flex:1;overflow-y:auto;background:#48494a}',
'@media(min-width:760px){.mc-sbody{flex-direction:row}.mc-snav{flex-direction:column;width:260px;overflow:auto}.mc-snav button{text-align:left;border-bottom:0;border-left:3px solid transparent}.mc-snav button.on{border-left-color:#fff}}',
'#mc-pause{background:rgba(0,0,0,.66);align-items:center;justify-content:center;gap:12px}',
'#mc-chat{z-index:58;background:rgba(0,0,0,.4)}',
'.mc-clist{flex:1;overflow-y:auto;padding:10px 14px;font-size:.8em;background:rgba(0,0,0,.45)}.mc-clist .err{color:#ff8080}',
'.mc-cin{display:flex;gap:8px;padding:10px 10px calc(10px + env(safe-area-inset-bottom));background:#1e1e1f}',
'#mc-toast{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:90;background:#313233;border:3px solid #1b1b1b;padding:.5em 1em;max-width:84vw;text-align:center;opacity:0;pointer-events:none}#mc-toast.show{opacity:1}',
'#mc-clog{position:fixed;top:calc(64px + env(safe-area-inset-top));left:10px;max-width:70vw;z-index:22;pointer-events:none;font-size:.7em;display:none}#mc-clog div{background:rgba(0,0,0,.45);padding:2px 8px;margin-bottom:2px}',
'.mc-ver{position:absolute;right:10px;bottom:6px;font-size:.7em;z-index:2}',
'#mc-move{position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom) + 96px);z-index:25;display:none;align-items:flex-end;gap:12px}',
'#mc-joy{width:112px;height:112px;border-radius:50%;background:rgba(0,0,0,.35);border:3px solid rgba(255,255,255,.55);position:relative;touch-action:none}',
'#mc-knob{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.55)}',
'#mc-mbtn{display:flex;flex-direction:column;gap:10px}',
'.mc-gbtn{width:56px;height:56px;border:3px solid #1b1b1b;background:rgba(60,60,60,.7) var(--mcbtn,none) center/32px;background-blend-mode:multiply;image-rendering:pixelated;color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;touch-action:none;cursor:pointer;padding:0;box-shadow:inset 2px 2px 0 rgba(255,255,255,.35),inset -2px -2px 0 rgba(0,0,0,.5)}',
'.mc-gbtn:active{filter:brightness(1.4)}',
'#mc-vit{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 90px);width:min(94vw,440px);display:none;justify-content:space-between;z-index:24;pointer-events:none;font-size:13px}',
'#mc-hearts,#mc-food{display:flex;gap:1px}#mc-hearts i{color:#e23131}#mc-food i{color:#c8793a}#mc-hearts i.off,#mc-food i.off{opacity:.25}',
'body.mc-spec #action-buttons,body.mc-spec #hotbar-wrap{display:none!important}',
'#top-bar .icon-btn i{font-size:18px}',
'body.mc-bs-s .action-btn{width:66px;height:66px;font-size:10px}body.mc-bs-l .action-btn{width:104px;height:104px;font-size:13px}body.mc-bs-l .action-icon{font-size:30px}',
'body.mc-side-left #action-buttons{right:auto;left:16px}',
'body.mc-cs-s #crosshair{width:26px;height:26px}body.mc-cs-l #crosshair{width:60px;height:60px}',
'body.mc-notips #toast{display:none}body.mc-nobanner #mode-banner{display:none}',
'body.mc-reduce *{transition:none!important;animation:none!important}',
'#mc-move{position:fixed;left:0;top:0;right:0;bottom:0;display:none;pointer-events:none;z-index:25}',
'#mc-move>*{pointer-events:auto;position:fixed}',
'#mc-joy{width:var(--joy,112px);height:var(--joy,112px)}',
'#mc-knob{width:41%;height:41%;margin:-20.5% 0 0 -20.5%}',
'#mc-up,#mc-dn{width:var(--jb,56px);height:var(--jb,56px)}',
'body.mc-nojoy #mc-joy,body.mc-nojump #mc-up{display:none!important}',
'#mc-lay{background:rgba(0,0,0,.45);z-index:65}',
'.mc-ghost{position:fixed;z-index:66;display:flex;align-items:center;justify-content:center;border:3px dashed #fff;background:rgba(60,133,39,.6);color:#fff;touch-action:none;text-align:center;font-size:.7em;box-sizing:border-box}'
].join('');

/* ---------- build + init ---------- */
function buildUI(){
 var st=el('style');st.id='mc-css';st.textContent=CSS;document.head.appendChild(st);
 var mc=el('div');mc.id='mc';mc.setAttribute('data-s','main');
 mc.innerHTML='<div class="mc-shade"></div>'+
  '<button class="mcb sm mc-apps" id="mc-apps">'+ic('chevron-left')+' Apps</button>'+
  '<div class="mc-scr on" id="mcs-main"><div class="mc-logo">MINECRAFT</div><div class="mc-splash">AR Edition!</div><div class="mc-stack"><button class="mcb" id="mc-play">'+ic('play')+' Play</button><button class="mcb" id="mc-set">'+ic('gear')+' Settings</button></div></div>'+
  '<div class="mc-scr" id="mcs-worlds"><div class="mc-top"><button class="mcb sm" data-back="main">'+ic('chevron-left')+'</button><div class="mc-tab">Worlds (<span id="mc-wc">0</span>)</div></div><button class="mcb green mc-wide" id="mc-create">'+ic('plus')+' Create new world</button><div class="mc-grid" id="mc-grid"></div></div>'+
  '<div class="mc-scr" id="mcs-form"></div><div class="mc-ver">v'+VER+'</div>';
 document.body.appendChild(mc);
 var so=el('div','mc-ov');so.id='mc-settings';
 so.innerHTML='<div class="mc-sbar"><button class="mcb sm" id="mcs-close">'+ic('chevron-left')+'</button><div class="mc-title">Settings</div></div><div class="mc-sbody"><div class="mc-snav" id="mcs-nav"></div><div class="mc-spane" id="mcs-pane"></div></div>';
 document.body.appendChild(so);
 var po=el('div','mc-ov');po.id='mc-pause';
 po.innerHTML='<div class="mc-title" id="mcp-title">Game is paused</div><div class="mc-note" id="mcp-sub"></div><div class="mc-stack"><button class="mcb green" id="mcp-resume">Resume Game</button><button class="mcb" id="mcp-set">Settings</button><button class="mcb" id="mcp-chat">Chat</button><button class="mcb" id="mcp-save">Save now</button><button class="mcb red" id="mcp-quit">Save &amp; Quit</button></div>';
 document.body.appendChild(po);
 var co=el('div','mc-ov');co.id='mc-chat';
 co.innerHTML='<div class="mc-sbar"><button class="mcb sm" id="mcc-x">'+ic('chevron-left')+' Exit</button><div class="mc-title">Chat</div></div><div class="mc-clist" id="mcc-list"></div><div class="mc-cin"><input id="mcc-in" class="mc-in" type="text" maxlength="120" placeholder="Type a message or /help"><button class="mcb green" id="mcc-send">'+ic('paper-plane')+'</button></div>';
 document.body.appendChild(co);
 document.body.appendChild(Object.assign(el('div'),{id:'mc-toast'}));
 document.body.appendChild(Object.assign(el('div'),{id:'mc-clog'}));
 var vit=el('div');vit.id='mc-vit';
 vit.innerHTML='<div id="mc-hearts">'+new Array(11).join(ic('heart'))+'</div><div id="mc-food">'+new Array(11).join(ic('drumstick-bite'))+'</div>';
 document.body.appendChild(vit);
 var mv=el('div');mv.id='mc-move';
 mv.innerHTML='<div id="mc-joy"><div id="mc-knob"></div></div><button class="mc-gbtn" id="mc-up">'+ic('arrow-up')+'</button><button class="mc-gbtn" id="mc-dn" style="display:none">'+ic('arrow-down')+'</button>';
 document.body.appendChild(mv);

 $('mc-play').onclick=async function(){try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}await prepStore(true);await showWorlds();go('worlds');};
 $('mc-set').onclick=openSettings;
 $('mc-apps').onclick=function(){history.pushState({},'','?apps');window.dispatchEvent(new PopStateEvent('popstate'));};
 mc.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-back]');if(b)go(b.getAttribute('data-back'));});
 $('mc-create').onclick=function(){formScreen(null,true);go('form');};
 $('mcs-close').onclick=closeSettings;
 $('mcp-resume').onclick=closePause;
 $('mcp-set').onclick=openSettings;
 $('mcp-chat').onclick=function(){closePause();openChat();};
 $('mcp-save').onclick=async function(){await saveWorld(true);$('mcp-sub').textContent='saved '+new Date().toLocaleTimeString();};
 $('mcp-quit').onclick=quitToTitle;
 $('mcc-x').onclick=closeChat;
 $('mcc-send').onclick=sendChat;
 $('mcc-in').addEventListener('keydown',function(e){if(e.key==='Enter')sendChat();});

 var tb=$('top-bar'),pb=el('button','icon-btn');pb.id='mc-pause-btn';pb.innerHTML=ic('bars');pb.onclick=openPause;
 var cb=el('button','icon-btn');cb.id='mc-chat-btn';cb.innerHTML=ic('comment-dots');cb.onclick=openChat;
 tb.insertBefore(cb,tb.firstChild);tb.insertBefore(pb,tb.firstChild);
 $('camera-switch-btn').innerHTML=ic('camera-rotate');
 $('mine-btn').innerHTML='<i class="fa-solid fa-hammer action-icon"></i><span>MINE</span>';
 $('place-btn').innerHTML='<i class="fa-solid fa-cube action-icon"></i><span>PLACE</span>';
 var hl=document.querySelector('#help-body ul');if(hl)hl.insertAdjacentHTML('beforeend','<li>Tap the <strong>menu</strong> button for pause, settings and chat. In Settings, <strong>Block size: Big</strong> makes life-size blocks with Jump, Up and Down controls.</li>');
 var pc=document.querySelector('#placement-screen .placement-card');
 if(pc){var q=el('button','chunky-btn big-btn','Quit to title');q.onclick=quitToTitle;pc.appendChild(q);}

 /* joystick + jump/up/down */
 var joy=$('mc-joy'),knob=$('mc-knob'),jid=null;
 function jmove(e){var r=joy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),R=r.width/2-8,L=Math.hypot(dx,dy);if(L>R){dx=dx/L*R;dy=dy/L*R;}P.jx=dx/R;P.jy=dy/R;knob.style.transform='translate('+dx+'px,'+dy+'px)';}
 joy.addEventListener('pointerdown',function(e){jid=e.pointerId;try{joy.setPointerCapture(jid);}catch(x){}jmove(e);});
 joy.addEventListener('pointermove',function(e){if(e.pointerId===jid)jmove(e);});
 function jend(e){if(e.pointerId!==jid)return;jid=null;P.jx=P.jy=0;knob.style.transform='none';}
 joy.addEventListener('pointerup',jend);joy.addEventListener('pointercancel',jend);
 var up=$('mc-up'),dn=$('mc-dn');
 up.addEventListener('pointerdown',function(e){try{up.setPointerCapture(e.pointerId);}catch(x){}upPress();});
 up.addEventListener('pointerup',function(){P.up=false;});up.addEventListener('pointercancel',function(){P.up=false;});
 dn.addEventListener('pointerdown',function(e){try{dn.setPointerCapture(e.pointerId);}catch(x){}P.dn=true;});
 dn.addEventListener('pointerup',function(){P.dn=false;});dn.addEventListener('pointercancel',function(){P.dn=false;});

 /* action button rules, vibration and hold-to-repeat */
 var ab=$('action-buttons'),swallow=false,synth=false,holdT=null,holdI=null;
 function deny(e,m){e.stopImmediatePropagation();e.preventDefault();toast(m);}
 ab.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('button');if(!b)return;
  if(!synth&&swallow){swallow=false;e.stopImmediatePropagation();e.preventDefault();return;}
  var isPlace=b.id==='place-btn',isMine=b.id==='mine-btn';
  if(cur){
   if(isPlace){
    var def=DEFS_BY_ID[selectedId];
    if(def&&!def.isTool&&cur.mode==='adventure'){deny(e,'Adventure mode: building is locked');return;}
    if(selectedId==='zombie_spawn_egg'&&(cur.diff==='peaceful'||cur.eggs===false)){deny(e,cur.diff==='peaceful'?'Peaceful: no mobs spawn':'Spawn eggs are disabled in this world');return;}
    if(cur.inf){e.stopImmediatePropagation();e.preventDefault();doPlaceInf();if(cfg.haptics&&navigator.vibrate)navigator.vibrate(12);return;}
   }
   if(isMine&&cur.mode==='adventure'&&currentTarget&&currentTarget.mode==='block'){deny(e,'Adventure mode: you cannot break blocks');return;}
  }
  if(cfg.haptics&&navigator.vibrate)navigator.vibrate(12);
 },true);
 ab.addEventListener('pointerdown',function(e){
  var b=e.target.closest&&e.target.closest('button');if(!b||!cfg.hold)return;
  holdT=setTimeout(function(){swallow=true;holdI=setInterval(function(){synth=true;b.click();synth=false;},220);},380);
 });
 function endHold(){clearTimeout(holdT);clearInterval(holdI);holdI=null;if(swallow)setTimeout(function(){swallow=false;},150);}
 ab.addEventListener('pointerup',endHold);ab.addEventListener('pointercancel',endHold);

 /* two-finger pinch only makes sense for tabletop-size blocks */
 document.addEventListener('touchstart',function(e){if(e.target===canvas&&e.touches.length===2&&cfg.blockSize!=='tiny')e.stopPropagation();},true);
 document.addEventListener('click',function(e){var t=e.target;if(t&&t.closest&&t.closest('.mcb'))sfx('click');},true);
 document.addEventListener('visibilitychange',function(){if(document.hidden&&cur)saveWorld(true);});
 window.addEventListener('pagehide',function(){if(cur)saveWorld(true);});
 window.addEventListener('popstate',function(){closeSettings();closePause();closeChat();});
}
try{
 buildUI();
 var wasVisible=true;
 function sync(){var vis=!startScreen.classList.contains('hidden'),lc=$('launcher'),covered=(lc&&!lc.classList.contains('hidden'))||document.body.classList.contains('wf-open');$('mc').classList.toggle('show',vis&&!document.body.classList.contains('wf-open'));menu3d=vis&&!covered;if(vis&&!wasVisible){endGame();go('main');}wasVisible=vis;}
 new MutationObserver(sync).observe(startScreen,{attributes:true,attributeFilter:['class']});
 if($('launcher'))new MutationObserver(sync).observe($('launcher'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 applyCfg();restartAuto();loadFolderHandle();init3dMenu();loadBtnBg();refreshHud();sync();
 if(!cfg.onlineTex)setTimeout(revertAllToProceduralTextures,7000);
}catch(err){
 console.error('[AR Craft] menu init failed',err);
 var a=$('mc-css'),b=$('mc');if(a)a.remove();if(b)b.remove();
}
})();
