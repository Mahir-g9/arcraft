/* ---------------------------------------------------------------
   6.5 ZOMBIE MOB — blocky mesh, simple chase AI, hit detection
   Zombies are ONLY created by using a Zombie Spawn Egg (see section 7) —
   there is no automatic/random spawning, by design.
   --------------------------------------------------------------- */
const ZOMBIE_HEAD_SIZE = GRID * 1.3;
const ZOMBIE_BODY_W = GRID * 1.3;
const ZOMBIE_BODY_H = GRID * 1.9;
const ZOMBIE_BODY_D = GRID * 0.7;
const ZOMBIE_ARM_W = GRID * 0.45;
const ZOMBIE_ARM_H = GRID * 1.85;
const ZOMBIE_LEG_W = GRID * 0.5;
const ZOMBIE_LEG_H = GRID * 1.9;
const ZOMBIE_TOTAL_HEIGHT = ZOMBIE_LEG_H + ZOMBIE_BODY_H + ZOMBIE_HEAD_SIZE;

const ZOMBIE_HIT_W = (ZOMBIE_BODY_W + ZOMBIE_ARM_W * 2) * 1.25;
const ZOMBIE_HIT_H = ZOMBIE_TOTAL_HEIGHT * 1.05;
const ZOMBIE_HIT_D = ZOMBIE_BODY_D * 1.8;

// One material per body part (not shared across parts) so the real API skin
// can be cropped onto each part independently — see loadZombieApiSkin().
const zombieMaterials = {
  head: new THREE.MeshStandardMaterial({ color: 0x4E9A51, roughness: 0.9, metalness: 0.02 }),
  arm: new THREE.MeshStandardMaterial({ color: 0x4E9A51, roughness: 0.9, metalness: 0.02 }),
  body: new THREE.MeshStandardMaterial({ color: 0x0E7C7B, roughness: 0.9, metalness: 0.02 }),
  leg: new THREE.MeshStandardMaterial({ color: 0x2B3A8F, roughness: 0.9, metalness: 0.02 }),
  eye: new THREE.MeshStandardMaterial({ color: 0x0A0A0A, roughness: 0.6 }),
  hitbox: new THREE.MeshBasicMaterial({ visible: false })
};

const zombieGeometries = {
  head: new THREE.BoxGeometry(ZOMBIE_HEAD_SIZE, ZOMBIE_HEAD_SIZE, ZOMBIE_HEAD_SIZE),
  eye: new THREE.BoxGeometry(ZOMBIE_HEAD_SIZE * 0.18, ZOMBIE_HEAD_SIZE * 0.18, ZOMBIE_HEAD_SIZE * 0.06),
  body: new THREE.BoxGeometry(ZOMBIE_BODY_W, ZOMBIE_BODY_H, ZOMBIE_BODY_D),
  arm: new THREE.BoxGeometry(ZOMBIE_ARM_W, ZOMBIE_ARM_H, ZOMBIE_ARM_W),
  leg: new THREE.BoxGeometry(ZOMBIE_LEG_W, ZOMBIE_LEG_H, ZOMBIE_LEG_W),
  hitbox: new THREE.BoxGeometry(ZOMBIE_HIT_W, ZOMBIE_HIT_H, ZOMBIE_HIT_D)
};

let zombies = [];
let zombieIdCounter = 0;

// Builds one zombie's visual group (feet at local y = 0) plus an
// invisible hitbox used only for raycasting (mine/attack targeting).
function buildZombieMesh() {
  const group = new THREE.Group();
  const legY = ZOMBIE_LEG_H / 2;
  const bodyY = ZOMBIE_LEG_H + ZOMBIE_BODY_H / 2;
  const headY = ZOMBIE_LEG_H + ZOMBIE_BODY_H + ZOMBIE_HEAD_SIZE / 2;

  const head = new THREE.Mesh(zombieGeometries.head, zombieMaterials.head);
  head.position.y = headY;
  group.add(head);

  const eyeL = new THREE.Mesh(zombieGeometries.eye, zombieMaterials.eye);
  eyeL.position.set(-ZOMBIE_HEAD_SIZE * 0.22, headY, ZOMBIE_HEAD_SIZE / 2 + 0.001);
  const eyeR = new THREE.Mesh(zombieGeometries.eye, zombieMaterials.eye);
  eyeR.position.set(ZOMBIE_HEAD_SIZE * 0.22, headY, ZOMBIE_HEAD_SIZE / 2 + 0.001);
  group.add(eyeL, eyeR);

  const body = new THREE.Mesh(zombieGeometries.body, zombieMaterials.body);
  body.position.y = bodyY;
  group.add(body);

  const armL = new THREE.Mesh(zombieGeometries.arm, zombieMaterials.arm);
  armL.position.set(-(ZOMBIE_BODY_W / 2 + ZOMBIE_ARM_W / 2), bodyY + GRID * 0.05, 0);
  armL.rotation.z = 0.15;
  const armR = new THREE.Mesh(zombieGeometries.arm, zombieMaterials.arm);
  armR.position.set(ZOMBIE_BODY_W / 2 + ZOMBIE_ARM_W / 2, bodyY + GRID * 0.05, 0);
  armR.rotation.z = -0.15;
  group.add(armL, armR);

  const legL = new THREE.Mesh(zombieGeometries.leg, zombieMaterials.leg);
  legL.position.set(-ZOMBIE_LEG_W * 0.55, legY, 0);
  const legR = new THREE.Mesh(zombieGeometries.leg, zombieMaterials.leg);
  legR.position.set(ZOMBIE_LEG_W * 0.55, legY, 0);
  group.add(legL, legR);

  [head, body, armL, armR, legL, legR].forEach(m => { m.castShadow = true; m.receiveShadow = true; });

  const hitMesh = new THREE.Mesh(zombieGeometries.hitbox, zombieMaterials.hitbox);
  hitMesh.visible = false;
  hitMesh.position.y = ZOMBIE_HIT_H / 2;
  group.add(hitMesh);

  return { group, hitMesh };
}

const _camWorldPos = new THREE.Vector3();
function worldRootLocalOfCamera() {
  camera.getWorldPosition(_camWorldPos);
  return worldRoot.worldToLocal(_camWorldPos.clone());
}

// The ONLY way a zombie enters the world: spawns it at a specific grid cell
// (called from useZombieSpawnEgg() when the player uses the egg on the
// ground or a block). No timer, no randomness in *whether* one appears.
function spawnZombieAt(localX, localZ) {
  if (zombies.length >= MAX_ZOMBIES) { toast('Too many zombies already! (max ' + MAX_ZOMBIES + ')'); return; }
  const { group, hitMesh } = buildZombieMesh();
  group.position.set(localX, 0, localZ);
  worldRoot.add(group);

  const zid = zombieIdCounter++;
  hitMesh.userData = { isZombieHitbox: true, zombieId: zid };

  zombies.push({
    id: zid,
    group,
    hitMesh,
    hp: ZOMBIE_MAX_HP,
    bobT: Math.random() * 10,
    alerted: false
  });
  toast('Zombie spawned!');
}

function updateZombies(dt) {
  if (!zombies.length) return;
  const playerLocal = worldRootLocalOfCamera();
  const stopDist = ZOMBIE_STOP_DIST;
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    const dx = playerLocal.x - z.group.position.x;
    const dz = playerLocal.z - z.group.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > stopDist && dist > 1e-4) {
      const nx = dx / dist, nz = dz / dist;
      z.group.position.x += nx * ZOMBIE_SPEED * dt;
      z.group.position.z += nz * ZOMBIE_SPEED * dt;
    }
    if (dist > 1e-4) z.group.rotation.y = Math.atan2(dx, dz);
    z.bobT += dt * 5;
    z.group.position.y = Math.sin(z.bobT) * GRID * 0.06;
    if (dist <= stopDist && !z.alerted) { z.alerted = true; toast('A zombie is attacking you!'); }
    if (dist > stopDist * 1.4) z.alerted = false;
  }
}

function spawnZombieHitParticles(localPos, count) {
  spawnColoredParticles(localPos, zombieMaterials.head, count || 6);
}

function removeZombie(z) {
  worldRoot.remove(z.group);
  const idx = zombies.indexOf(z);
  if (idx !== -1) zombies.splice(idx, 1);
  if (currentTarget && currentTarget.mode === 'zombie' && currentTarget.zombieId === z.id) currentTarget = null;
}

function attackZombie(zid) {
  const z = zombies.find(zz => zz.id === zid);
  if (!z) return;
  z.hp -= 1;
  const hitPos = z.group.position.clone();
  hitPos.y += ZOMBIE_TOTAL_HEIGHT * 0.6;
  if (z.hp <= 0) {
    spawnZombieHitParticles(hitPos, 16);
    removeZombie(z);
    toast('Zombie defeated!');
  } else {
    spawnZombieHitParticles(hitPos, 6);
    toast('Hit! (' + z.hp + ' HP left)');
  }
}

function despawnAllZombies() {
  [...zombies].forEach(removeZombie);
}

// Uses the Zombie Spawn Egg on whatever is currently targeted — the ground
// or the top of a block, exactly like using an egg in Minecraft.
function useZombieSpawnEgg() {
  if (!settings.mobsEnabled) { toast('Mobs are disabled in Settings'); return; }
  if (!currentTarget || currentTarget.mode === 'zombie' || !currentTarget.placeCell) {
    toast('Aim at the ground or a block to place the egg');
    return;
  }
  const cell = currentTarget.placeCell;
  spawnZombieAt(cell.ix * GRID, cell.iz * GRID);
}
