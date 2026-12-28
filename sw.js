const CACHE='arapps-v4';
const SHELL=['./','./index.html','./vr.html','./script.js','./style.css','./manifest.json','./icon-192.png','./icon-512.png'];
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
