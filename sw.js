self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('fetch',e=>{if(/vr\.(html|js)/.test(e.request.url))e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
const CACHE='arapps-v8';
const SHELL=[
 './','./index.html','./vr.html','./script.js','./style.css','./css/launcher.css','./css/vr.css',
 './js/launcher.js','./js/wifi-map.js','./js/minecraft-ui.js','./js/vr.js','./manifest.json','./icon-192.png','./icon-512.png',
 './js/minecraft/00-state.js','./js/minecraft/01-blocks.js','./js/minecraft/02-texture-loading.js',
 './js/minecraft/03-scene.js','./js/minecraft/04-world.js','./js/minecraft/05-portals.js',
 './js/minecraft/06-zombies.js','./js/minecraft/07-tnt.js','./js/minecraft/08-inventory.js',
 './js/minecraft/09-camera.js','./js/minecraft/10-webxr.js','./js/minecraft/11-startup.js',
 './js/minecraft/12-settings.js','./js/minecraft/13-render-loop.js'
];
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 let u;try{u=new URL(e.request.url)}catch(_){return}
 if(u.origin!==self.location.origin)return;
 e.respondWith(
  fetch(e.request).then(r=>{
   if(r&&r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp)).catch(()=>{})}
   return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:e.request.mode==='navigate'}).then(r=>{
   if(r)return r;
   if(e.request.mode==='navigate')return caches.match('./index.html');
   return new Response('Offline',{status:503});
  }))
 );
});
