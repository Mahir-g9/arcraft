(() => {
  const status = document.getElementById('app-loading');
  const statusText = document.getElementById('app-loading-text');
  const files = [
    '00-state.js', '01-blocks.js', '02-texture-loading.js', '03-scene.js',
    '04-world.js', '05-portals.js', '06-zombies.js', '07-tnt.js',
    '08-inventory.js', '09-camera.js', '10-webxr.js', '11-startup.js',
    '12-settings.js', '13-render-loop.js'
  ];
  const setStatus = (message, isError = false) => {
    statusText.textContent = message;
    status.classList.toggle('error', isError);
    status.hidden = false;
  };
  const loadScript = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = setTimeout(() => {
      script.remove();
      reject(new Error(`Timed out loading ${src}`));
    }, 15000);
    script.src = src;
    script.onload = () => {
      clearTimeout(timeout);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timeout);
      script.remove();
      reject(new Error(`Could not load ${src}`));
    };
    document.body.appendChild(script);
  });
  const loadThree = async () => {
    const sources = [
      'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js',
      'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js'
    ];
    let lastError;
    for (const src of sources) {
      try {
        await loadScript(src);
        if (window.THREE) return;
        throw new Error('Three.js loaded without its browser API');
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('Three.js failed to load');
  };

  window.arCraftReady = false;
  (async () => {
    try {
      setStatus('Loading 3D engine…');
      await loadThree();
      for (const file of files) {
        setStatus('Loading Minecraft…');
        await loadScript(`js/minecraft/${file}`);
      }
      setStatus('Loading WiFi Map…');
      await loadScript('js/wifi-map.js');
      setStatus('Loading Minecraft settings…');
      await loadScript('js/minecraft-ui.js');
      window.arCraftReady = true;
      status.hidden = true;
    } catch (error) {
      console.error('[AR Apps] App startup failed:', error);
      setStatus('Apps could not finish loading. Check your connection and refresh.', true);
    }
  })();
})();
