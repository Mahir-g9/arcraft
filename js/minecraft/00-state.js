/* ================================================================
   AR CRAFT — script.js
   A blocky, Minecraft-style AR building game.
   Real 3D cubes (Three.js), a WebXR hit-test AR path for supported
   devices, and a camera + device-orientation fallback for everyone
   else.

   Texture system: every block has an instant, offline, procedurally
   generated canvas texture. In the background, the game tries to
   fetch higher-quality vanilla Minecraft textures from a public
   texture CDN and swaps them in live if/when they arrive. If the
   network call fails, times out, or is disabled in Settings, the
   procedural texture simply stays — the game never blocks on the
   network and never breaks if it's unavailable.

   Also includes a simple blocky Zombie mob with basic chase AI and
   an in-game Settings menu (online textures / mobs / reach).
   ================================================================ */


/* ---------------------------------------------------------------
   0. CONFIG & GLOBAL STATE
   --------------------------------------------------------------- */
const GRID = 0.035;            // metres per block
const EYE_HEIGHT = 1.3;        // assumed phone height above the floor (fallback mode)

const MAX_ZOMBIES = 3;         // how many zombies can be alive at once
const ZOMBIE_MAX_HP = 3;       // hits required to defeat a zombie

// Zombie movement/spawn distances are expressed in GRID units (blocks), NOT
// metres, because this is a tiny tabletop-scale world (GRID = 3.5cm). Using
// the metre-scale "reach" setting for these previously spawned zombies many
// real metres away, far outside the tabletop diorama, where they could
// never be seen or reached — hence "the zombie doesn't work".
const ZOMBIE_SPEED = GRID * 5;          // ~0.175 m/s — closes the gap in a few seconds once spawned
const ZOMBIE_STOP_DIST = GRID * 5;       // ~0.18m — always well inside raycast "reach"

// Mutable, user-adjustable settings (exposed via the in-game Settings menu)
const settings = {
  useApiTextures: true,   // try to fetch real Minecraft textures over the network
  mobsEnabled: true,      // spawn zombies
  reach: 6                // max metres the player can aim/build/fight at (raycast distance only)
};

let currentARMode = null;     // 'xr' | 'fallback'
let worldPlaced = false;
let usingOrientationFallback = false;
let orientationSupported = false, oriListenersAttached = false;
let currentFacingMode = 'environment';
let videoStream = null;
let xrSession = null, xrHitTestSource = null, xrRefSpace = null, lastHitPose = null;
let lastHitResult = null, worldAnchor = null; // WebXR anchor used to keep placed content drift-corrected
let xrSupportedCache = null;
let selectedId = 'grass';
let currentTarget = null;

/* ---------------------------------------------------------------
   1. DOM REFERENCES
   --------------------------------------------------------------- */
const videoEl = document.getElementById('camera-feed');
const canvas = document.getElementById('three-canvas');

const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
startBtn.disabled = false;
const supportNote = document.getElementById('support-note');

const placementScreen = document.getElementById('placement-screen');
const placementText = document.getElementById('placement-text');
const placeWorldBtn = document.getElementById('place-world-btn');

const errorScreen = document.getElementById('error-screen');
const errorText = document.getElementById('error-text');
const errorRetryBtn = document.getElementById('error-retry-btn');

const hud = document.getElementById('hud');
const modeBanner = document.getElementById('mode-banner');
const cameraSwitchBtn = document.getElementById('camera-switch-btn');
const selectedSwatchEl = document.getElementById('selected-block-swatch');
const selectedNameEl = document.getElementById('selected-block-name');
const helpBtn = document.getElementById('help-btn');
const mineBtn = document.getElementById('mine-btn');
const placeBtn = document.getElementById('place-btn');
const hotbarEl = document.getElementById('hotbar');
const moreBtn = document.getElementById('more-blocks-btn');
const toastEl = document.getElementById('toast');

const inventoryModal = document.getElementById('inventory-modal');
const inventoryGrid = document.getElementById('inventory-grid');
const closeInventoryBtn = document.getElementById('close-inventory-btn');

const helpModal = document.getElementById('help-modal');
const closeHelpBtn = document.getElementById('close-help-btn');
