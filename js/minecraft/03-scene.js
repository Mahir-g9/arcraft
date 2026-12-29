/* ---------------------------------------------------------------
   4. THREE.JS SCENE / RENDERER
   --------------------------------------------------------------- */
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 100);
camera.position.set(0, 0, 0);

const worldRoot = new THREE.Group();
scene.add(worldRoot);

const hemi = new THREE.HemisphereLight(0xffffff, 0x55503f, 0.95);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.05);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 15;
sun.shadow.camera.left = -4;
sun.shadow.camera.right = 4;
sun.shadow.camera.top = 4;
sun.shadow.camera.bottom = -4;
sun.shadow.bias = -0.003;
scene.add(sun);
scene.add(sun.target);

// Invisible plane so blocks cast soft contact shadows onto the real floor
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.32 }));
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.receiveShadow = true;
worldRoot.add(shadowPlane);

function positionShadowLight() {
  sun.position.copy(worldRoot.position).add(new THREE.Vector3(3, 6, 2));
  sun.target.position.copy(worldRoot.position);
  sun.target.updateMatrixWorld();
}

// Ground-detection reticle (world space, shown while scanning in XR mode)
const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.09, 0.13, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x7cbd4b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
);
reticle.visible = false;
scene.add(reticle);

// Black 3D "aimed at" outline — transparent block with black edges.
// Its scale is adjusted at runtime to also wrap around a targeted zombie.
const aimOutline = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(GRID * 1.02, GRID * 1.02, GRID * 1.02)),
  new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 })
);
aimOutline.visible = false;
worldRoot.add(aimOutline);

// Full grid-cell size (not shrunk) so adjacent blocks sit flush with no visible
// seams between them. This is safe from z-fighting because two neighbouring
// blocks' touching faces point in opposite directions — only one is ever
// front-facing to the camera at a time.
const blockGeometry = new THREE.BoxGeometry(GRID, GRID, GRID);
const particleGeometry = new THREE.BoxGeometry(GRID * 0.18, GRID * 0.18, GRID * 0.18);

const clock = new THREE.Clock();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
