/* ---------------------------------------------------------------
   3.5 HYBRID TEXTURE LOADING (MC Assets CDN, with offline fallback)

   Two independent public mirrors are tried, in order, for every texture.
   If a mirror is blocked (CORS, ad-blocker, restrictive CSP in the page
   this script is embedded in, offline, etc.) the next mirror is tried
   before giving up and keeping the procedural texture. Every failure is
   logged to the console with the exact URL and error so this is actually
   debuggable — open devtools and look for "[AR Craft]" warnings.
   --------------------------------------------------------------- */
const MC_VERSION = '1.21.3';
const TEXTURE_SOURCES = [
  (category, name) => 'https://mcasset.cloud/' + MC_VERSION + '/assets/minecraft/textures/' + category + '/' + name + '.png',
  (category, name) => 'https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/' + MC_VERSION + '/assets/minecraft/textures/' + category + '/' + name + '.png'
];
const API_TIMEOUT_MS = 6000;

const apiTextureLoader = new THREE.TextureLoader();
apiTextureLoader.setCrossOrigin('anonymous');

const apiLoadStats = { ok: 0, fail: 0 };

function configureLoadedTexture(tex) {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function loadTextureWithTimeout(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error('timeout loading ' + url)); }
    }, timeoutMs);
    apiTextureLoader.load(
      url,
      tex => { if (!settled) { settled = true; clearTimeout(timer); resolve(tex); } },
      undefined,
      err => { if (!settled) { settled = true; clearTimeout(timer); reject(err); } }
    );
  });
}

// Multiplies a loaded texture image by a tint colour (for biome-tinted
// textures like grass/leaves) while preserving the original alpha shape.
function tintTexture(image, hexColor) {
  const w = image.width || 16, h = image.height || 16;
  const c = makeCanvas(Math.max(w, h));
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(image, 0, 0, w, h);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(image, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

async function fetchApiTexture(name, tint, category) {
  category = category || 'block';
  let lastErr = null;
  for (let i = 0; i < TEXTURE_SOURCES.length; i++) {
    const url = TEXTURE_SOURCES[i](category, name);
    try {
      const raw = await loadTextureWithTimeout(url, API_TIMEOUT_MS);
      configureLoadedTexture(raw);
      apiLoadStats.ok++;
      if (!tint) return raw;
      try {
        const canvas = tintTexture(raw.image, tint);
        return configureLoadedTexture(new THREE.CanvasTexture(canvas));
      } catch (tintErr) {
        // If the canvas got tainted (no CORS headers from this mirror), fall
        // back to the untinted texture rather than failing the whole block.
        console.warn('[AR Craft] Could not tint "' + name + '" (CORS?), using untinted texture.', tintErr);
        return raw;
      }
    } catch (err) {
      lastErr = err;
      console.warn('[AR Craft] Texture mirror failed for "' + category + '/' + name + '": ' + url, err && (err.message || err.type || err));
    }
  }
  apiLoadStats.fail++;
  throw lastErr || new Error('All texture mirrors failed for ' + category + '/' + name);
}

// Crops a rectangular region out of a loaded image (used to pull individual
// body-part swatches out of a full Minecraft entity skin sheet).
function cropTextureRegion(image, sx, sy, sw, sh) {
  const c = makeCanvas(Math.max(sw, sh));
  c.width = sw; c.height = sh;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

function applyTextureToFace(cache, faceKey, tex) {
  const mat = cache.byFace[faceKey];
  if (!mat) return;
  mat.map = tex;
  if (mat.emissiveMap) mat.emissiveMap = tex;
  mat.needsUpdate = true;
}

function loadApiTexturesForId(id) {
  const def = DEFS_BY_ID[id];
  if (!def || !def.api || def.isTool) return Promise.resolve();
  getMaterials(id); // ensure procedural materials exist first (instant fallback)
  const cache = materialCache[id];
  const spec = def.api;
  const jobs = [];
  if (spec.all) {
    jobs.push(
      fetchApiTexture(spec.all, spec.tint)
        .then(tex => { applyTextureToFace(cache, 'all', tex); refreshSwatchForId(id); })
        .catch(() => {})
    );
  } else {
    if (spec.top) jobs.push(fetchApiTexture(spec.top, spec.tint).then(tex => { applyTextureToFace(cache, 'top', tex); refreshSwatchForId(id); }).catch(() => {}));
    if (spec.bottom) jobs.push(fetchApiTexture(spec.bottom).then(tex => applyTextureToFace(cache, 'bottom', tex)).catch(() => {}));
    if (spec.side) jobs.push(fetchApiTexture(spec.side).then(tex => { applyTextureToFace(cache, 'side', tex); refreshSwatchForId(id); }).catch(() => {}));
  }
  return Promise.all(jobs);
}

// Fetches the real vanilla zombie entity skin (a single 64x64 sheet) and
// crops the standard humanoid box-UV front-facing regions out of it for the
// head/body/arm/leg boxes. This is a close approximation rather than a
// pixel-perfect UV unwrap (each box uses one texture on all its sides), but
// it reads as a real zombie instead of flat colour blocks. Falls back to
// the flat colours already on zombieMaterials if the fetch/crop fails.
function loadZombieApiSkin() {
  if (!settings.useApiTextures) return Promise.resolve();
  return fetchApiTexture('zombie', null, 'entity/zombie').then(raw => {
    const img = raw.image;
    // Standard 64x64 humanoid skin layout, front-facing layer-0 regions.
    const regions = {
      head: [8, 8, 8, 8],
      body: [20, 20, 8, 12],
      arm: [44, 20, 4, 12],
      leg: [4, 20, 4, 12]
    };
    let appliedAny = false;
    Object.keys(regions).forEach(part => {
      const mat = zombieMaterials[part];
      if (!mat) return;
      try {
        const r = regions[part];
        const canvas = cropTextureRegion(img, r[0], r[1], r[2], r[3]);
        mat.map = configureLoadedTexture(new THREE.CanvasTexture(canvas));
        mat.needsUpdate = true;
        appliedAny = true;
      } catch (e) {
        console.warn('[AR Craft] Could not crop zombie skin region "' + part + '" (CORS?) — keeping flat colour.', e);
      }
    });
    if (appliedAny) toast('Zombie texture loaded!');
  }).catch(() => {});
}

function revertZombieToProceduralColors() {
  ['head', 'body', 'arm', 'leg'].forEach(part => {
    const mat = zombieMaterials[part];
    if (!mat) return;
    mat.map = null;
    mat.needsUpdate = true;
  });
}

// Fetches the real "zombie_spawn_egg" item icon and swaps it in for the
// procedurally-drawn egg icon on the hotbar/inventory slot.
function loadSpawnEggApiIcon(id) {
  if (!settings.useApiTextures) return Promise.resolve();
  const def = DEFS_BY_ID[id];
  if (!def || !def.apiIcon) return Promise.resolve();
  return fetchApiTexture(def.apiIcon, null, 'item').then(raw => {
    try {
      const c = makeCanvas(32);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(raw.image, 0, 0, 32, 32);
      swatchCache[id] = c.toDataURL();
    } catch (e) {
      console.warn('[AR Craft] Could not read spawn egg icon (CORS?) — keeping built-in icon.', e);
      return;
    }
    document.querySelectorAll('[data-id="' + id + '"] .swatch').forEach(el => {
      el.style.backgroundImage = 'url(' + swatchCache[id] + ')';
    });
    if (selectedId === id) selectBlock(id);
  }).catch(() => {});
}

function revertSpawnEggIconToProcedural(id) {
  const def = DEFS_BY_ID[id];
  if (!def || !def.icon) return;
  swatchCache[id] = def.icon();
  document.querySelectorAll('[data-id="' + id + '"] .swatch').forEach(el => {
    el.style.backgroundImage = 'url(' + swatchCache[id] + ')';
  });
  if (selectedId === id) selectBlock(id);
}

function loadAllApiTextures() {
  if (!settings.useApiTextures) return;
  apiLoadStats.ok = 0;
  apiLoadStats.fail = 0;
  console.info('[AR Craft] Loading online textures. Trying, in order:', TEXTURE_SOURCES.map(f => f('block', '<name>')));
  const jobs = BLOCK_DEFS.filter(def => def.api).map(def => loadApiTexturesForId(def.id));
  jobs.push(loadZombieApiSkin());
  TOOL_DEFS.forEach(def => { if (def.apiIcon) jobs.push(loadSpawnEggApiIcon(def.id)); });
  Promise.all(jobs).then(() => {
    if (!settings.useApiTextures) return; // user toggled it back off while this was in flight
    if (apiLoadStats.ok === 0 && apiLoadStats.fail > 0) {
      toast('Online textures unavailable — using built-in art');
      console.warn('[AR Craft] Every online texture request failed (' + apiLoadStats.fail + ' textures). ' +
        'This is almost always the network/browser blocking the request — check the warnings above ' +
        'for the exact URL + error (common causes: no internet, an ad-blocker/extension, a restrictive ' +
        'Content-Security-Policy on the page hosting this script, or the page running inside a sandboxed ' +
        'iframe/preview tool that blocks cross-origin network requests).');
    } else if (apiLoadStats.fail > 0) {
      toast('Loaded ' + apiLoadStats.ok + ' online textures (' + apiLoadStats.fail + ' used built-in art)');
    } else if (apiLoadStats.ok > 0) {
      toast('Online Minecraft textures loaded!');
    }
  });
}

function revertAllToProceduralTextures() {
  Object.keys(materialCache).forEach(id => {
    const cache = materialCache[id];
    if (!cache.procedural) return;
    Object.keys(cache.procedural).forEach(faceKey => {
      const mat = cache.byFace[faceKey];
      const tex = cache.procedural[faceKey];
      if (!mat || !tex) return;
      mat.map = tex;
      if (mat.emissiveMap) mat.emissiveMap = tex;
      mat.needsUpdate = true;
    });
    refreshSwatchForId(id);
  });
  revertZombieToProceduralColors();
  TOOL_DEFS.forEach(def => { if (def.apiIcon) revertSpawnEggIconToProcedural(def.id); });
}
