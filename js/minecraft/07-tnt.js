/* ---------------------------------------------------------------
   6.6 TNT — Flint & Steel ignites TNT (short fuse, then a real blast)
   or an obsidian portal frame, matching what each item is aimed at.
   --------------------------------------------------------------- */
let primedTnts = [];

function cancelPrimedTntAt(ix, iy, iz) {
  for (let i = primedTnts.length - 1; i >= 0; i--) {
    const p = primedTnts[i];
    if (p.ix === ix && p.iy === iy && p.iz === iz) {
      if (p.light) worldRoot.remove(p.light);
      if (p.mesh) p.mesh.scale.setScalar(1);
      primedTnts.splice(i, 1);
    }
  }
}

function igniteTnt(cell) {
  const key = cellKey(cell.ix, cell.iy, cell.iz);
  const entry = occupied.get(key);
  if (!entry || entry.typeId !== 'tnt') return;
  if (primedTnts.some(p => p.ix === cell.ix && p.iy === cell.iy && p.iz === cell.iz)) {
    toast('That TNT is already primed!');
    return;
  }
  const light = new THREE.PointLight(0xffaa33, 1.2, GRID * 6);
  light.position.copy(entry.mesh.position);
  worldRoot.add(light);
  primedTnts.push({ ix: cell.ix, iy: cell.iy, iz: cell.iz, mesh: entry.mesh, light, t: 0, fuse: 1.6 });
  toast('TNT primed — get back!');
}

// Ticks every primed TNT's fuse: the block pulses/flickers faster as it
// nears detonation, then explodes. Uses per-instance mesh.scale (not the
// shared material) for the flicker, since all TNT blocks share one
// material and we don't want every TNT block flashing at once.
function updatePrimedTnt(dt) {
  for (let i = primedTnts.length - 1; i >= 0; i--) {
    const p = primedTnts[i];
    p.t += dt;
    const pulseSpeed = 14 + p.t * 6; // flicker speeds up as the fuse burns down
    const pulse = (Math.sin(p.t * pulseSpeed) + 1) / 2;
    if (p.mesh) p.mesh.scale.setScalar(1 + pulse * 0.12);
    if (p.light) p.light.intensity = 1.2 + pulse * 2.2;
    if (p.t < p.fuse) continue;
    primedTnts.splice(i, 1);
    if (p.light) worldRoot.remove(p.light);
    if (p.mesh) p.mesh.scale.setScalar(1);
    if (!occupied.has(cellKey(p.ix, p.iy, p.iz))) continue; // mined away before it went off
    mineBlockAt(p.ix, p.iy, p.iz);
    explodeTnt(p.ix, p.iy, p.iz);
  }
}

const explosionParticleMats = [
  new THREE.MeshStandardMaterial({ color: 0xFF8C1A, emissive: 0xFF5500, emissiveIntensity: 0.6, roughness: 0.6 }),
  new THREE.MeshStandardMaterial({ color: 0x2B2B2B, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0xFFD24C, emissive: 0xFFAA00, emissiveIntensity: 0.7, roughness: 0.5 })
];
let explosionFlashes = [];

function spawnExplosionParticles(localPos) {
  for (let i = 0; i < 26; i++) {
    const mat = explosionParticleMats[i % explosionParticleMats.length];
    const p = new THREE.Mesh(particleGeometry, mat);
    p.position.copy(localPos);
    worldRoot.add(p);
    const speed = 1.6 + Math.random() * 2.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI;
    particles.push({
      mesh: p,
      vel: new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.abs(Math.cos(phi)) + 0.6, Math.sin(phi) * Math.sin(theta)).multiplyScalar(speed),
      life: 0,
      maxLife: 0.5 + Math.random() * 0.4
    });
  }
  const flash = new THREE.PointLight(0xffaa33, 3.5, GRID * 14);
  flash.position.copy(localPos);
  worldRoot.add(flash);
  explosionFlashes.push({ light: flash, t: 0, duration: 0.35 });
}

function updateExplosionFlashes(dt) {
  for (let i = explosionFlashes.length - 1; i >= 0; i--) {
    const f = explosionFlashes[i];
    f.t += dt;
    const k = Math.min(1, f.t / f.duration);
    f.light.intensity = 3.5 * (1 - k);
    if (k >= 1) { worldRoot.remove(f.light); explosionFlashes.splice(i, 1); }
  }
}

function explodeTnt(ix, iy, iz) {
  const blastRadiusCells = 2.4;
  const blastRadiusMetres = blastRadiusCells * GRID;
  const centerLocal = new THREE.Vector3(ix * GRID, iy * GRID, iz * GRID);

  const toRemove = [];
  occupied.forEach(entry => {
    const dx = entry.ix - ix, dy = entry.iy - iy, dz = entry.iz - iz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > blastRadiusCells) return;
    if (entry.typeId === 'bedrock') return; // indestructible, matches vanilla
    const chance = Math.max(0.35, 1 - dist / blastRadiusCells);
    if (Math.random() < chance) toRemove.push({ ix: entry.ix, iy: entry.iy, iz: entry.iz });
  });
  toRemove.forEach(c => mineBlockAt(c.ix, c.iy, c.iz)); // reuses normal mine particles + portal cleanup

  [...zombies].forEach(z => {
    const dx = z.group.position.x - centerLocal.x;
    const dz = z.group.position.z - centerLocal.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist <= blastRadiusMetres) {
      const hitPos = z.group.position.clone();
      hitPos.y += ZOMBIE_TOTAL_HEIGHT * 0.5;
      spawnZombieHitParticles(hitPos, 10);
      removeZombie(z);
    }
  });

  spawnExplosionParticles(centerLocal);
  toast('KABOOM!');
}

// Chooses what Flint & Steel does based on what's actually being aimed at.
function useFlintAndSteel() {
  if (!currentTarget || currentTarget.mode !== 'block') { toast('Aim Flint & Steel at TNT or an obsidian frame'); return; }
  const entry = occupied.get(cellKey(currentTarget.block.ix, currentTarget.block.iy, currentTarget.block.iz));
  if (!entry) { toast('Aim Flint & Steel at TNT or an obsidian frame'); return; }
  if (entry.typeId === 'tnt') { igniteTnt(currentTarget.block); return; }
  if (entry.typeId === 'obsidian') {
    const frame = findPortalFrame(currentTarget.block);
    if (!frame) { toast('No valid frame — close an empty area completely with obsidian (any shape or size)'); return; }
    if (portalExistsForFrame(frame)) { toast('That portal is already lit'); return; }
    ignitePortal(frame);
    toast('The portal roars to life!');
    return;
  }
  toast('Flint & Steel works on TNT or an obsidian portal frame');
}
