/* ---------------------------------------------------------------
   5. VOXEL WORLD — placing, mining, targeting
   --------------------------------------------------------------- */
const occupied = new Map();     // "ix,iy,iz" -> { typeId, mesh, ix, iy, iz }
const blockMeshList = [];       // flat array kept for fast raycasting

function cellKey(ix, iy, iz) { return ix + ',' + iy + ',' + iz; }
function cellType(ix, iy, iz) {
  const e = occupied.get(cellKey(ix, iy, iz));
  return e ? e.typeId : null;
}

function placeBlockAt(ix, iy, iz, typeId) {
  const k = cellKey(ix, iy, iz);
  if (occupied.has(k)) return false;
  const mesh = new THREE.Mesh(blockGeometry, getMaterials(typeId));
  mesh.position.set(ix * GRID, iy * GRID, iz * GRID);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { ix, iy, iz, typeId };
  worldRoot.add(mesh);
  blockMeshList.push(mesh);
  occupied.set(k, { typeId, mesh, ix, iy, iz });
  spawnPlaceEffect(mesh);
  return true;
}

function removeFromMeshList(mesh) {
  const idx = blockMeshList.indexOf(mesh);
  if (idx === -1) return;
  const last = blockMeshList.length - 1;
  blockMeshList[idx] = blockMeshList[last];
  blockMeshList.pop();
}

function mineBlockAt(ix, iy, iz) {
  const k = cellKey(ix, iy, iz);
  const entry = occupied.get(k);
  if (!entry) return false;
  spawnMineEffect(entry.mesh.position, entry.typeId);
  worldRoot.remove(entry.mesh);
  removeFromMeshList(entry.mesh);
  occupied.delete(k);
  deactivatePortalsUsingCell(ix, iy, iz);
  cancelPrimedTntAt(ix, iy, iz);
  return true;
}

/* ---- targeting: raycast from the fixed center crosshair ---- */
const raycaster = new THREE.Raycaster();
raycaster.far = settings.reach;
const NDC_CENTER = new THREE.Vector2(0, 0);
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function raycastGroundCell() {
  groundPlane.constant = -worldRoot.position.y;
  const pt = new THREE.Vector3();
  const hit = raycaster.ray.intersectPlane(groundPlane, pt);
  if (!hit) return null;
  if (raycaster.ray.origin.distanceTo(pt) > settings.reach) return null;
  const local = pt.clone().sub(worldRoot.position);
  return { ix: Math.round(local.x / GRID), iy: 0, iz: Math.round(local.z / GRID) };
}

function updateTargeting() {
  raycaster.far = settings.reach;
  raycaster.setFromCamera(NDC_CENTER, camera);
  let target = null;
  const zombieHitMeshes = zombies.map(z => z.hitMesh);
  const combined = blockMeshList.concat(zombieHitMeshes);
  if (combined.length) {
    const hits = raycaster.intersectObjects(combined, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const ud = hit.object.userData;
      if (ud.isZombieHitbox) {
        target = { mode: 'zombie', zombieId: ud.zombieId };
      } else {
        const n = hit.face.normal; // blocks are axis-aligned & unrotated, so this is already a world-axis direction
        target = {
          mode: 'block',
          block: { ix: ud.ix, iy: ud.iy, iz: ud.iz },
          placeCell: { ix: ud.ix + Math.round(n.x), iy: ud.iy + Math.round(n.y), iz: ud.iz + Math.round(n.z) }
        };
      }
    }
  }
  if (!target) {
    const g = raycastGroundCell();
    if (g) target = { mode: 'ground', placeCell: g };
  }
  currentTarget = target;
  updateAimOutline();
}

function updateAimOutline() {
  if (!currentTarget) { aimOutline.visible = false; return; }
  if (currentTarget.mode === 'zombie') {
    const z = zombies.find(zz => zz.id === currentTarget.zombieId);
    if (!z) { aimOutline.visible = false; return; }
    const baseSize = GRID * 1.02;
    aimOutline.scale.set(ZOMBIE_HIT_W / baseSize, ZOMBIE_HIT_H / baseSize, ZOMBIE_HIT_D / baseSize);
    aimOutline.position.copy(z.group.position);
    aimOutline.position.y += ZOMBIE_HIT_H / 2;
    aimOutline.visible = true;
    return;
  }
  aimOutline.scale.set(1, 1, 1);
  const cell = currentTarget.mode === 'block' ? currentTarget.block : currentTarget.placeCell;
  aimOutline.position.set(cell.ix * GRID, cell.iy * GRID, cell.iz * GRID);
  aimOutline.visible = true;
}

/* ---- lightweight place / mine feedback animations (no per-frame allocation) ---- */
let popAnims = [];
function spawnPlaceEffect(mesh) {
  mesh.scale.setScalar(0.35);
  popAnims.push({ mesh, t: 0, duration: 0.14 });
}
function updatePopAnims(dt) {
  for (let i = popAnims.length - 1; i >= 0; i--) {
    const a = popAnims[i];
    a.t += dt;
    const k = Math.min(1, a.t / a.duration);
    a.mesh.scale.setScalar(0.35 + 0.65 * k);
    if (k >= 1) popAnims.splice(i, 1);
  }
}

let particles = [];
function spawnMineEffect(localPos, typeId) {
  const mats = getMaterials(typeId);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(particleGeometry, mats);
    p.position.copy(localPos);
    worldRoot.add(p);
    particles.push({
      mesh: p,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 1.5 + 0.5, (Math.random() - 0.5) * 1.2),
      life: 0,
      maxLife: 0.4 + Math.random() * 0.25
    });
  }
}
function spawnColoredParticles(localPos, material, count) {
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(particleGeometry, material);
    p.position.copy(localPos);
    worldRoot.add(p);
    particles.push({
      mesh: p,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 1.8 + 0.6, (Math.random() - 0.5) * 1.4),
      life: 0,
      maxLife: 0.4 + Math.random() * 0.3
    });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life += dt;
    pt.vel.y -= 3.2 * dt;
    pt.mesh.position.addScaledVector(pt.vel, dt);
    const s = Math.max(0, 1 - pt.life / pt.maxLife);
    pt.mesh.scale.setScalar(s * 0.9);
    if (pt.life >= pt.maxLife) {
      worldRoot.remove(pt.mesh);
      particles.splice(i, 1);
    }
  }
}
