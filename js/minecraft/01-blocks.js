/* ---------------------------------------------------------------
   2. PROCEDURAL TEXTURE GENERATION
   (all block art is drawn on a canvas — no external image assets
   are required for the game to run)
   --------------------------------------------------------------- */
function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finalizeTexture(c) {
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeNoiseTexture(base, variant, opts) {
  opts = opts || {};
  const size = 32, cell = opts.cell || 4, density = opts.density != null ? opts.density : 0.4;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = variant;
  const n = size / cell;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (Math.random() < density) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  return finalizeTexture(c);
}

function makeGrassSideTexture() {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8B5A2B';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#7A4B22';
  for (let y = 8; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      if (Math.random() < 0.35) ctx.fillRect(x, y, 4, 4);
    }
  }
  ctx.fillStyle = '#6CAD3F';
  ctx.fillRect(0, 0, size, 9);
  ctx.fillStyle = '#5C9A32';
  for (let x = 0; x < size; x += 4) {
    if (Math.random() < 0.6) ctx.fillRect(x, 5, 4, 4);
    if (Math.random() < 0.4) ctx.fillRect(x, 9, 4, 3);
  }
  return finalizeTexture(c);
}

function makePlanksTexture(base, dark) {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = dark;
  for (let y = 0; y < size; y += 8) ctx.fillRect(0, y, size, 1);
  for (let row = 0, y = 0; y < size; row++, y += 8) {
    const offset = row % 2 === 0 ? 0 : 4;
    for (let x = offset; x < size; x += 8) ctx.fillRect(x, y, 1, 8);
  }
  for (let i = 0; i < 40; i++) {
    if (Math.random() < 0.5) ctx.fillRect((Math.random() * size) | 0, (Math.random() * size) | 0, 1, 1);
  }
  return finalizeTexture(c);
}

function makeBricksTexture(base, mortar) {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = base;
  const bh = 7, bw = 15;
  for (let row = 0, y = 1; y < size; row++, y += bh + 1) {
    const offset = row % 2 === 0 ? 0 : Math.floor(bw / 2) + 1;
    for (let x = -bw + offset; x < size; x += bw + 1) ctx.fillRect(x, y, bw, bh);
  }
  return finalizeTexture(c);
}

function makeLogEndTexture(base, ring) {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = ring; ctx.fillRect(2, 2, 28, 28);
  ctx.fillStyle = base; ctx.fillRect(6, 6, 20, 20);
  ctx.fillStyle = ring; ctx.fillRect(10, 10, 12, 12);
  ctx.fillStyle = base; ctx.fillRect(13, 13, 6, 6);
  return finalizeTexture(c);
}

function makeLogSideTexture(base, dark) {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = dark;
  for (let x = 0; x < size; x += 5) ctx.fillRect(x, 0, 1, size);
  for (let i = 0; i < 30; i++) {
    if (Math.random() < 0.4) ctx.fillRect((Math.random() * size) | 0, (Math.random() * size) | 0, 1, 2);
  }
  return finalizeTexture(c);
}

function makeTntSideTexture() {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#C0392B'; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(0, 10, size, 2); ctx.fillRect(0, 20, size, 2);
  ctx.fillStyle = '#DCD3B2'; ctx.fillRect(0, 12, size, 8);
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('TNT', size / 2, 19);
  return finalizeTexture(c);
}

function makeGlassTexture() {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(205,238,248,0.55)';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  return finalizeTexture(c);
}

function makePumpkinSideTexture() {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#D9821B'; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#9C5C10';
  for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 1, size);
  ctx.fillStyle = '#2a1a05';
  ctx.fillRect(8, 10, 4, 4); ctx.fillRect(20, 10, 4, 4);
  ctx.fillRect(9, 20, 14, 4);
  return finalizeTexture(c);
}

function makeMelonTexture() {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5C9A32'; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#3E7A21';
  for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 2, size);
  return finalizeTexture(c);
}

/* ---------------------------------------------------------------
   3. BLOCK REGISTRY
   Each block optionally carries an `api` field describing which
   real Minecraft texture filenames (from the MC Assets CDN, no
   ".png" suffix) should replace its procedural faces once loaded.
   `tint` is an optional hex colour multiplied onto the fetched
   texture (used for biome-tinted textures like grass/leaves).
   --------------------------------------------------------------- */
const textureCache = {};
function cachedTex(key, gen) {
  if (!textureCache[key]) textureCache[key] = gen();
  return textureCache[key];
}

const BLOCK_DEFS = [
  { id: 'grass', name: 'Grass Block',
    faces: () => ({
      top: cachedTex('grass_top', () => makeNoiseTexture('#6CAD3F', '#5C9A32', { cell: 4, density: 0.35 })),
      bottom: cachedTex('dirt', () => makeNoiseTexture('#8B5A2B', '#7A4B22', { cell: 4, density: 0.4 })),
      side: cachedTex('grass_side', makeGrassSideTexture)
    }),
    api: { top: 'grass_block_top', tint: '#7CBD4B', bottom: 'dirt', side: 'grass_block_side' } },
  { id: 'dirt', name: 'Dirt',
    faces: () => ({ all: cachedTex('dirt', () => makeNoiseTexture('#8B5A2B', '#7A4B22', { cell: 4, density: 0.4 })) }),
    api: { all: 'dirt' } },
  { id: 'stone', name: 'Stone',
    faces: () => ({ all: cachedTex('stone', () => makeNoiseTexture('#8A8A8A', '#7C7C7C', { cell: 4, density: 0.4 })) }),
    api: { all: 'stone' } },
  { id: 'cobblestone', name: 'Cobblestone',
    faces: () => ({ all: cachedTex('cobble', () => makeNoiseTexture('#8C8C8C', '#65635F', { cell: 6, density: 0.5 })) }),
    api: { all: 'cobblestone' } },
  { id: 'oak_log', name: 'Wood Log',
    faces: () => ({
      top: cachedTex('log_end', () => makeLogEndTexture('#C9A66B', '#8A6B3E')),
      bottom: cachedTex('log_end', () => makeLogEndTexture('#C9A66B', '#8A6B3E')),
      side: cachedTex('log_side', () => makeLogSideTexture('#6B4423', '#54341A'))
    }),
    api: { top: 'oak_log_top', bottom: 'oak_log_top', side: 'oak_log' } },
  { id: 'oak_planks', name: 'Oak Planks',
    faces: () => ({ all: cachedTex('planks', () => makePlanksTexture('#B98B4E', '#9A7038')) }),
    api: { all: 'oak_planks' } },
  { id: 'leaves', name: 'Leaves',
    faces: () => ({ all: cachedTex('leaves', () => makeNoiseTexture('#4C8C3B', '#3E7A2E', { cell: 3, density: 0.5 })) }),
    api: { all: 'oak_leaves', tint: '#48B518' } },
  { id: 'sand', name: 'Sand',
    faces: () => ({ all: cachedTex('sand', () => makeNoiseTexture('#E3D2A0', '#D6C28C', { cell: 4, density: 0.35 })) }),
    api: { all: 'sand' } },
  { id: 'gravel', name: 'Gravel',
    faces: () => ({ all: cachedTex('gravel', () => makeNoiseTexture('#96928C', '#716D67', { cell: 3, density: 0.5 })) }),
    api: { all: 'gravel' } },
  { id: 'glass', name: 'Glass', transparent: true, opacity: 0.42,
    faces: () => ({ all: cachedTex('glass', makeGlassTexture) }),
    api: { all: 'glass' } },
  { id: 'obsidian', name: 'Obsidian',
    faces: () => ({ all: cachedTex('obsidian', () => makeNoiseTexture('#160424', '#0D0217', { cell: 4, density: 0.3 })) }),
    api: { all: 'obsidian' } },
  { id: 'iron_block', name: 'Iron Block', metal: true,
    faces: () => ({ all: cachedTex('iron', () => makeNoiseTexture('#E5E5E0', '#C9C9C2', { cell: 8, density: 0.2 })) }),
    api: { all: 'iron_block' } },
  { id: 'gold_block', name: 'Gold Block', metal: true,
    faces: () => ({ all: cachedTex('gold', () => makeNoiseTexture('#F6D94B', '#E0C13A', { cell: 8, density: 0.2 })) }),
    api: { all: 'gold_block' } },
  { id: 'diamond_block', name: 'Diamond Block', metal: true,
    faces: () => ({ all: cachedTex('diamond', () => makeNoiseTexture('#79EFE2', '#4FCFC2', { cell: 8, density: 0.2 })) }),
    api: { all: 'diamond_block' } },
  { id: 'coal_block', name: 'Coal Block',
    faces: () => ({ all: cachedTex('coal', () => makeNoiseTexture('#232323', '#141414', { cell: 4, density: 0.35 })) }),
    api: { all: 'coal_block' } },
  { id: 'redstone_block', name: 'Redstone Block', emissive: '#7a140d',
    faces: () => ({ all: cachedTex('redstone', () => makeNoiseTexture('#B0231C', '#8E1B15', { cell: 4, density: 0.3 })) }),
    api: { all: 'redstone_block' } },
  { id: 'bricks', name: 'Bricks',
    faces: () => ({ all: cachedTex('bricks', () => makeBricksTexture('#9C4A34', '#6B3123')) }),
    api: { all: 'bricks' } },
  { id: 'snow', name: 'Snow',
    faces: () => ({ all: cachedTex('snow', () => makeNoiseTexture('#F5F8FA', '#E4EAEE', { cell: 4, density: 0.25 })) }),
    api: { all: 'snow' } },
  { id: 'ice', name: 'Ice', transparent: true, opacity: 0.7,
    faces: () => ({ all: cachedTex('ice', () => makeNoiseTexture('#BFE7F5', '#9FD3E8', { cell: 6, density: 0.25 })) }),
    api: { all: 'ice' } },
  { id: 'tnt', name: 'TNT',
    faces: () => ({
      top: cachedTex('tnt_top', () => makeNoiseTexture('#DCD3B2', '#C9BE95', { cell: 6, density: 0.25 })),
      bottom: cachedTex('tnt_top', () => makeNoiseTexture('#DCD3B2', '#C9BE95', { cell: 6, density: 0.25 })),
      side: cachedTex('tnt_side', makeTntSideTexture)
    }),
    api: { top: 'tnt_top', bottom: 'tnt_bottom', side: 'tnt_side' } },
  { id: 'netherrack', name: 'Netherrack',
    faces: () => ({ all: cachedTex('netherrack', () => makeNoiseTexture('#6B2B2B', '#4E1F1F', { cell: 4, density: 0.4 })) }),
    api: { all: 'netherrack' } },
  { id: 'soul_sand', name: 'Soul Sand',
    faces: () => ({ all: cachedTex('soulsand', () => makeNoiseTexture('#4A3A2C', '#3A2D22', { cell: 4, density: 0.4 })) }),
    api: { all: 'soul_sand' } },
  { id: 'end_stone', name: 'End Stone',
    faces: () => ({ all: cachedTex('endstone', () => makeNoiseTexture('#DDD9A6', '#CFCB96', { cell: 4, density: 0.3 })) }),
    api: { all: 'end_stone' } },
  { id: 'quartz_block', name: 'Quartz Block',
    faces: () => ({ all: cachedTex('quartz', () => makeNoiseTexture('#EDE8DD', '#DDD6C6', { cell: 4, density: 0.25 })) }),
    api: { all: 'quartz_block_side' } },
  { id: 'bedrock', name: 'Bedrock',
    faces: () => ({ all: cachedTex('bedrock', () => makeNoiseTexture('#333333', '#1C1C1C', { cell: 4, density: 0.45 })) }),
    api: { all: 'bedrock' } },
  { id: 'glowstone', name: 'Glowstone', emissive: '#F5D27A',
    faces: () => ({ all: cachedTex('glowstone', () => makeNoiseTexture('#F5D27A', '#E0BB55', { cell: 4, density: 0.35 })) }),
    api: { all: 'glowstone' } },
  { id: 'clay', name: 'Clay',
    faces: () => ({ all: cachedTex('clay', () => makeNoiseTexture('#A9B3BD', '#96A0AA', { cell: 4, density: 0.3 })) }),
    api: { all: 'clay' } },
  { id: 'mossy_cobblestone', name: 'Mossy Cobblestone',
    faces: () => ({ all: cachedTex('mossy', () => makeNoiseTexture('#7C8C63', '#65635F', { cell: 6, density: 0.45 })) }),
    api: { all: 'mossy_cobblestone' } },
  { id: 'pumpkin', name: 'Pumpkin',
    faces: () => ({
      top: cachedTex('pumpkin_top', () => makeNoiseTexture('#D9821B', '#C4740F', { cell: 4, density: 0.3 })),
      bottom: cachedTex('pumpkin_top', () => makeNoiseTexture('#D9821B', '#C4740F', { cell: 4, density: 0.3 })),
      side: cachedTex('pumpkin_side', makePumpkinSideTexture)
    }),
    api: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side' } },
  { id: 'melon', name: 'Melon',
    faces: () => ({ all: cachedTex('melon', makeMelonTexture) }),
    api: { all: 'melon_side' } },
  { id: 'hay_bale', name: 'Hay Bale',
    faces: () => ({
      top: cachedTex('hay_top', () => makePlanksTexture('#E3C23C', '#C7A62E')),
      bottom: cachedTex('hay_top', () => makePlanksTexture('#E3C23C', '#C7A62E')),
      side: cachedTex('hay_side', () => makeLogSideTexture('#E3C23C', '#B99425'))
    }),
    api: { top: 'hay_block_top', bottom: 'hay_block_top', side: 'hay_block_side' } }
];

function makeSpawnEggIconDataUrl(baseColor, spotColor) {
  const size = 32;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.ellipse(size / 2, size / 2 + 1, size * 0.34, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spotColor;
  for (let i = 0; i < 9; i++) {
    const ang = Math.random() * Math.PI * 2;
    const r = Math.random() * size * 0.26;
    const x = size / 2 + Math.cos(ang) * r;
    const y = size / 2 + 1 + Math.sin(ang) * r * 1.1;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + Math.random() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  return c.toDataURL();
}

const TOOL_DEFS = [
  { id: 'flint_and_steel', name: 'Flint & Steel', isTool: true },
  // Manual mob spawner — the only way a zombie enters the world. Aim at the
  // ground/a block and tap Place to spawn one right there.
  { id: 'zombie_spawn_egg', name: 'Zombie Spawn Egg', isTool: true, isSpawnEgg: true,
    icon: () => makeSpawnEggIconDataUrl('#5B8731', '#1D2E1B'),
    apiIcon: 'zombie_spawn_egg' } // real texture lives under textures/item/, fetched separately below
];

const DEFS_BY_ID = {};
BLOCK_DEFS.forEach(d => DEFS_BY_ID[d.id] = d);
TOOL_DEFS.forEach(d => DEFS_BY_ID[d.id] = d);

const HOTBAR_IDS = ['grass', 'dirt', 'stone', 'cobblestone', 'oak_planks', 'glass', 'obsidian', 'flint_and_steel'];

/* materialCache[id] = { mats: [6 materials for box faces], byFace: {all|top/bottom/side -> material},
                          procedural: {same keys -> original procedural texture} } */
const materialCache = {};

function buildMaterialsForBlock(id) {
  const def = DEFS_BY_ID[id];
  const faces = def.faces();
  const roughness = def.metal ? 0.35 : 0.95;
  const metalness = def.metal ? 0.85 : 0.02;
  function matFor(tex) {
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: !!def.transparent,
      opacity: def.opacity != null ? def.opacity : 1,
      side: def.transparent ? THREE.DoubleSide : THREE.FrontSide,
      roughness, metalness,
      emissive: def.emissive ? new THREE.Color(def.emissive) : new THREE.Color(0, 0, 0),
      emissiveIntensity: def.emissive ? 0.55 : 0,
      emissiveMap: def.emissive ? tex : null
    });
  }
  let mats, byFace = {}, procedural = {};
  if (faces.all) {
    const m = matFor(faces.all);
    mats = [m, m, m, m, m, m];
    byFace.all = m;
    procedural.all = faces.all;
  } else {
    const top = matFor(faces.top);
    const bottom = matFor(faces.bottom || faces.top);
    const side = matFor(faces.side);
    mats = [side, side, top, bottom, side, side];
    byFace = { top, bottom, side };
    procedural = { top: faces.top, bottom: faces.bottom || faces.top, side: faces.side };
  }
  return { mats, byFace, procedural };
}

function getMaterials(id) {
  if (!materialCache[id]) materialCache[id] = buildMaterialsForBlock(id);
  return materialCache[id].mats;
}

const swatchCache = {};
function swatchDataUrl(id) {
  if (swatchCache[id]) return swatchCache[id];
  const def = DEFS_BY_ID[id];
  if (def.icon) { swatchCache[id] = def.icon(); return swatchCache[id]; }
  const faces = def.faces();
  const tex = faces.all || faces.side || faces.top;
  const url = tex.image.toDataURL();
  swatchCache[id] = url;
  return url;
}

// Re-draws a block's hotbar/inventory swatch from whatever texture its
// material currently has (procedural or API-loaded) and pushes it to
// every matching swatch element already in the DOM.
function refreshSwatchForId(id) {
  const cache = materialCache[id];
  if (!cache) return;
  const mat = cache.byFace.all || cache.byFace.side || cache.byFace.top;
  if (!mat || !mat.map || !mat.map.image) return;
  try {
    const c = makeCanvas(32);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mat.map.image, 0, 0, 32, 32);
    swatchCache[id] = c.toDataURL();
  } catch (e) {
    // Canvas may be tainted if the remote host doesn't send CORS headers —
    // just skip the swatch refresh, the 3D texture itself still applied fine.
    return;
  }
  document.querySelectorAll('[data-id="' + id + '"] .swatch').forEach(el => {
    el.style.backgroundImage = 'url(' + swatchCache[id] + ')';
  });
  if (selectedId === id) selectBlock(id);
}
