(function(){
  // Add future apps here. Any app id not seen before gets a yellow NEW badge.
  var APPS=[{id:'minecraft',name:'Minecraft',
    icons:['https://mcasset.cloud/1.21.3/assets/minecraft/textures/block/grass_block_side.png','https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/1.21.3/assets/minecraft/textures/block/grass_block_side.png']}];
  APPS.push({id:'wifi',name:'WiFi Map',icons:['data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" rx="16" fill="#2b4cc4"/><g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M12 28a34 34 0 0 1 48 0"/><path d="M21 38a21 21 0 0 1 30 0"/><path d="M30 48a8 8 0 0 1 12 0"/></g><circle cx="36" cy="57" r="4" fill="#fff"/></svg>')]});
  APPS.push({id:'vr',name:'VR Home',icons:['data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" rx="16" fill="#161b22"/><path fill="#fff" d="M12 24h48a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H46l-6-8h-8l-6 8H12a5 5 0 0 1-5-5V29a5 5 0 0 1 5-5z"/><circle cx="23" cy="36" r="6" fill="#3b82f6"/><circle cx="49" cy="36" r="6" fill="#3b82f6"/></svg>')]});
  var KEY='arapps_seen';
  var seen=null;
  try{seen=JSON.parse(localStorage.getItem(KEY));}catch(e){}
  var first=!Array.isArray(seen);
  if(first)seen=APPS.map(function(a){return a.id;}); // first visit: existing apps are not "new"
  function save(){try{localStorage.setItem(KEY,JSON.stringify(seen));}catch(e){}}
  save();
  var L=document.getElementById('launcher'),home=document.getElementById('lc-home'),ap=document.getElementById('lc-apps'),grid=document.getElementById('lc-grid');
  function build(){
    grid.innerHTML='';
    APPS.forEach(function(a){
      var b=document.createElement('button');b.className='lc-app';
      var isNew=seen.indexOf(a.id)===-1;
      if(isNew){var g=document.createElement('div');g.className='lc-badge';g.textContent='NEW';b.appendChild(g);}
      var im=document.createElement('img');var i=0;im.alt=a.name;im.src=a.icons[0];
      im.onerror=function(){i++;if(i<a.icons.length)im.src=a.icons[i];};
      b.appendChild(im);
      var n=document.createElement('div');n.className='nm';n.textContent=a.name;b.appendChild(n);
      b.onclick=function(){if(seen.indexOf(a.id)===-1){seen.push(a.id);save();}if(a.id==='vr'){location.href='vr.html';return;}history.pushState({},'','?apps/'+a.id);show();};
      grid.appendChild(b);
    });
  }
  function isAppsUrl(){return /apps/i.test(location.search)||/apps\/?$/i.test(location.pathname);}
  function isWifi(){return /apps\/wifi/i.test(location.search+location.pathname);}
  function isMc(){return /apps\/minecraft/i.test(location.search+location.pathname);}
  function show(){
    if(isWifi()){L.classList.add('hidden');if(window.openWifiApp)window.openWifiApp();return;}
    if(window.closeWifiApp)window.closeWifiApp();
    if(isMc()){L.classList.add('hidden');return;}
    L.classList.remove('hidden');
    var on=isAppsUrl();
    home.style.display=on?'none':'flex';
    ap.style.display=on?'flex':'none';
    if(on)build();
  }
  document.getElementById('lc-apps-btn').onclick=function(){history.pushState({},'','?apps');show();};
  document.getElementById('lc-back').onclick=function(){history.pushState({},'',location.pathname);show();};
  var bar=document.createElement('div');
  bar.style.cssText='position:absolute;left:0;right:0;bottom:0;display:flex;gap:10px;justify-content:center;align-items:center;padding:12px 14px calc(12px + env(safe-area-inset-bottom));background:rgba(20,16,12,.92);border-top:3px solid #2c2a27;z-index:2';
  function mk(t,fn){var x=document.createElement('button');x.className='chunky-btn';x.style.cssText='flex:1;max-width:150px;font-size:10px;padding:12px 6px';x.textContent=t;x.onclick=fn;bar.appendChild(x);}
  mk('\u2699 SETTINGS',function(){var g=document.querySelector('.arc-settings-btn');if(g)g.click();});
  mk('? HELP',function(){document.getElementById('help-modal').classList.remove('hidden');});
  mk('\u2190 APPS',function(){history.pushState({},'','?apps');show();});
  document.getElementById('start-screen').appendChild(bar);
  window.addEventListener('popstate',show);
  show();
})();
