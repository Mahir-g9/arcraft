/* ---------------------------------------------------------------
   14. SETTINGS MENU
   Injects its own gear button + modal so it works without needing
   any changes to the surrounding HTML/CSS.
   --------------------------------------------------------------- */
function createSettingsUI() {
  const style = document.createElement('style');
  style.textContent = `
    .arc-held {
      outline: 3px solid #ffffff !important;
      outline-offset: -3px;
      box-shadow: 0 0 10px 2px rgba(255,255,255,0.85);
    }
    .arc-inv-hotbar-row {
      padding: 10px 10px 14px;
      border-bottom: 2px solid rgba(255,255,255,0.15);
      margin-bottom: 10px;
    }
    .arc-inv-hotbar-label {
      font-size: 11px; opacity: 0.7; margin-bottom: 8px; line-height: 1.3;
    }
    .arc-inv-hotbar-slots {
      display: flex; flex-wrap: wrap; gap: 6px;
    }
    .arc-settings-btn {
      position: fixed; top: 14px; left: 14px; width: 44px; height: 44px; border-radius: 50%;
      background: rgba(20,20,20,0.55); color: #fff; border: 2px solid rgba(255,255,255,0.25);
      font-size: 20px; display: flex; align-items: center; justify-content: center;
      z-index: 45; cursor: pointer; backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
      padding: 0;
    }
    .arc-modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.55); z-index: 60;
      align-items: center; justify-content: center;
    }
    .arc-modal-backdrop:not(.hidden) { display: flex; }
    .arc-modal-panel {
      background: #1c1c1e; color: #f2f2f2; width: min(90vw, 380px); max-height: 80vh; overflow: auto;
      border-radius: 14px; padding: 18px 20px 20px; font-family: inherit;
      box-shadow: 0 10px 40px rgba(0,0,0,0.5);
    }
    .arc-modal-panel h2 { margin: 0 0 6px; font-size: 18px; }
    .arc-setting-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 0; border-top: 1px solid rgba(255,255,255,0.08);
    }
    .arc-setting-label { font-size: 14px; padding-right: 14px; }
    .arc-setting-sub { font-size: 11px; opacity: 0.6; margin-top: 3px; line-height: 1.3; }
    .arc-toggle {
      position: relative; width: 46px; height: 26px; border-radius: 13px; background: #555;
      border: none; cursor: pointer; flex-shrink: 0; transition: background .15s; padding: 0;
    }
    .arc-toggle.on { background: #5C9A32; }
    .arc-toggle::after {
      content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px;
      border-radius: 50%; background: #fff; transition: left .15s;
    }
    .arc-toggle.on::after { left: 23px; }
    .arc-slider-row { padding: 14px 0; border-top: 1px solid rgba(255,255,255,0.08); }
    .arc-slider-row input[type=range] { width: 100%; margin-top: 10px; }
    .arc-close-btn {
      margin-top: 18px; width: 100%; padding: 11px; border-radius: 8px; border: none;
      background: #3a3a3c; color: #fff; font-size: 14px; cursor: pointer;
    }
  `;
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.className = 'arc-settings-btn';
  btn.type = 'button';
  btn.textContent = '\u2699\uFE0F'; // gear emoji
  btn.setAttribute('aria-label', 'Settings');
  document.body.appendChild(btn);

  const backdrop = document.createElement('div');
  backdrop.className = 'arc-modal-backdrop hidden';
  backdrop.innerHTML =
    '<div class="arc-modal-panel">' +
      '<h2>Settings</h2>' +
      '<div class="arc-setting-row">' +
        '<div><div class="arc-setting-label">Online API Textures</div>' +
        '<div class="arc-setting-sub">Fetch real Minecraft block textures over the network</div></div>' +
        '<button type="button" class="arc-toggle" data-setting="useApiTextures"></button>' +
      '</div>' +
      '<div class="arc-setting-row">' +
        '<div><div class="arc-setting-label">Mobs</div>' +
        '<div class="arc-setting-sub">Spawn zombies to fight in your world</div></div>' +
        '<button type="button" class="arc-toggle" data-setting="mobsEnabled"></button>' +
      '</div>' +
      '<div class="arc-slider-row">' +
        '<div class="arc-setting-label">Reach / Render Distance: <span id="arc-reach-value"></span> m</div>' +
        '<input type="range" id="arc-reach-slider" min="2" max="12" step="0.5">' +
      '</div>' +
      '<button type="button" class="arc-close-btn" id="arc-settings-close">Done</button>' +
    '</div>';
  document.body.appendChild(backdrop);

  const apiToggle = backdrop.querySelector('[data-setting="useApiTextures"]');
  const mobToggle = backdrop.querySelector('[data-setting="mobsEnabled"]');
  const reachSlider = backdrop.querySelector('#arc-reach-slider');
  const reachValue = backdrop.querySelector('#arc-reach-value');

  function syncUI() {
    apiToggle.classList.toggle('on', settings.useApiTextures);
    mobToggle.classList.toggle('on', settings.mobsEnabled);
    reachSlider.value = String(settings.reach);
    reachValue.textContent = settings.reach.toFixed(1);
  }

  apiToggle.addEventListener('click', () => {
    settings.useApiTextures = !settings.useApiTextures;
    syncUI();
    if (settings.useApiTextures) {
      toast('Loading online textures…');
      loadAllApiTextures();
    } else {
      revertAllToProceduralTextures();
      toast('Using built-in textures');
    }
  });

  mobToggle.addEventListener('click', () => {
    settings.mobsEnabled = !settings.mobsEnabled;
    syncUI();
    if (!settings.mobsEnabled) {
      despawnAllZombies();
      toast('Mobs disabled');
    } else {
      toast('Mobs enabled');
    }
  });

  reachSlider.addEventListener('input', () => {
    settings.reach = parseFloat(reachSlider.value);
    reachValue.textContent = settings.reach.toFixed(1);
    raycaster.far = settings.reach;
  });

  btn.addEventListener('click', () => { syncUI(); backdrop.classList.remove('hidden'); });
  backdrop.querySelector('#arc-settings-close').addEventListener('click', () => backdrop.classList.add('hidden'));
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.classList.add('hidden'); });

  syncUI();
}
