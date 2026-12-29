/* ---------------------------------------------------------------
   10. CAMERA FEED (fallback mode background + switching)
   --------------------------------------------------------------- */
async function startCameraFeed() {
  const constraints = { video: { facingMode: { ideal: currentFacingMode } }, audio: false };
  const nextStream = await navigator.mediaDevices.getUserMedia(constraints);
  videoEl.srcObject = nextStream;
  try { await videoEl.play(); }
  catch (e) {
    nextStream.getTracks().forEach(t => t.stop());
    videoEl.srcObject = videoStream;
    throw e;
  }
  if (videoStream) videoStream.getTracks().forEach(t => t.stop());
  videoStream = nextStream;
  videoEl.classList.toggle('mirrored', currentFacingMode === 'user');
}
function stopCameraFeed() {
  if (videoStream) { videoStream.getTracks().forEach(t => t.stop()); videoStream = null; }
  videoEl.srcObject = null;
}

cameraSwitchBtn.addEventListener('click', async () => {
  if (currentARMode === 'xr') { toast('Camera switching is handled by the AR system in this mode.'); return; }
  const prev = currentFacingMode;
  currentFacingMode = currentFacingMode === 'environment' ? 'user' : 'environment';
  try { await startCameraFeed(); }
  catch (e) { currentFacingMode = prev; toast('Could not switch camera on this device.'); }
});

/* ---------------------------------------------------------------
   11. FALLBACK AR (device orientation, or drag-to-look as a last resort)
   --------------------------------------------------------------- */
let deviceAlpha = 0, deviceBeta = 0, deviceGamma = 0, screenOrientAngle = 0;
const zee = new THREE.Vector3(0, 0, 1);
const eulerTmp = new THREE.Euler();
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

function setCameraQuaternionFromOrientation(alpha, beta, gamma, screenAngle) {
  eulerTmp.set(beta, alpha, -gamma, 'YXZ');
  camera.quaternion.setFromEuler(eulerTmp);
  camera.quaternion.multiply(q1);
  camera.quaternion.multiply(q0.setFromAxisAngle(zee, -screenAngle));
}

function onDeviceOrientation(e) {
  if (e.alpha == null || e.beta == null || e.gamma == null) return;
  deviceAlpha = e.alpha; deviceBeta = e.beta; deviceGamma = e.gamma;
}
function onScreenOrientationChange() {
  screenOrientAngle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
}

let dragging = false, dragYaw = 0, dragPitch = 0, lastX = 0, lastY = 0, dragLookEnabled = false;
function setupDragLook() {
  if (dragLookEnabled) return;
  dragLookEnabled = true;
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    dragYaw -= dx * 0.0035;
    dragPitch = Math.max(-1.4, Math.min(1.4, dragPitch - dy * 0.0035));
  });
}

/* ---- pinch-to-zoom (manual world scale) ----
   Fallback mode has no positional/6DoF tracking — device orientation only
   reports rotation, never how far the phone has physically moved — so the
   app has no way to tell that the player walked closer or farther away,
   and the world can't automatically get bigger/smaller the way it would in
   true AR. (XR mode doesn't have this problem: it uses the device's real
   tracked position, so walking around it already works correctly.) Pinch
   with two fingers lets the player manually compensate in fallback mode. */
const WORLD_SCALE_MIN = 0.3, WORLD_SCALE_MAX = 3.0;
let worldScale = 1;
let pinchActive = false, pinchStartDist = 0, pinchStartScale = 1;

function touchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

function setupPinchZoom() {
  canvas.addEventListener('touchstart', e => {
    if (currentARMode !== 'fallback' || e.touches.length !== 2) return;
    pinchActive = true;
    pinchStartDist = touchDistance(e.touches);
    pinchStartScale = worldScale;
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (!pinchActive || e.touches.length !== 2 || pinchStartDist < 1) return;
    const ratio = touchDistance(e.touches) / pinchStartDist;
    worldScale = Math.min(WORLD_SCALE_MAX, Math.max(WORLD_SCALE_MIN, pinchStartScale * ratio));
    worldRoot.scale.setScalar(worldScale);
  }, { passive: true });
  const endPinch = e => { if (e.touches.length < 2) pinchActive = false; };
  canvas.addEventListener('touchend', endPinch, { passive: true });
  canvas.addEventListener('touchcancel', endPinch, { passive: true });
}

async function requestOrientationPermission() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try { return (await DeviceOrientationEvent.requestPermission()) === 'granted'; }
    catch (e) { return false; }
  }
  return typeof DeviceOrientationEvent !== 'undefined';
}

function beginFallbackTracking() {
  requestOrientationPermission().then(granted => {
    if (!granted) {
      orientationSupported = false;
      setupDragLook();
      modeBanner.textContent = 'Limited fallback — drag to look around';
      return;
    }
    if (!oriListenersAttached) {
      window.addEventListener('deviceorientation', onDeviceOrientation);
      window.addEventListener('orientationchange', onScreenOrientationChange);
      if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onScreenOrientationChange);
      oriListenersAttached = true;
    }
    onScreenOrientationChange();
    let gotEvent = false;
    const onFirstOri = e => { if (e.alpha != null && e.beta != null && e.gamma != null) { gotEvent = true; window.removeEventListener('deviceorientation', onFirstOri); } };
    window.addEventListener('deviceorientation', onFirstOri);
    setTimeout(() => {
      window.removeEventListener('deviceorientation', onFirstOri);
      orientationSupported = gotEvent;
      if (gotEvent) {
        modeBanner.textContent = 'Fallback AR — tilt your device to look around';
      } else {
        setupDragLook();
        modeBanner.textContent = 'Limited fallback — drag to look around';
      }
    }, 1200);
  });
}

function updateFallbackOrientation() {
  if (orientationSupported) {
    setCameraQuaternionFromOrientation(
      THREE.MathUtils.degToRad(deviceAlpha),
      THREE.MathUtils.degToRad(deviceBeta),
      THREE.MathUtils.degToRad(deviceGamma),
      THREE.MathUtils.degToRad(screenOrientAngle)
    );
  } else if (dragLookEnabled) {
    camera.quaternion.setFromEuler(new THREE.Euler(dragPitch, dragYaw, 0, 'YXZ'));
  }
}

function fallbackGroundPoint() {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const camPos = camera.position.clone();
  const floorY = camPos.y - EYE_HEIGHT;
  let point;
  if (Math.abs(dir.y) < 0.05 || (floorY - camPos.y) / dir.y <= 0) {
    const flat = dir.clone(); flat.y = 0;
    if (flat.lengthSq() < 1e-6) flat.set(0, 0, -1); else flat.normalize();
    point = camPos.clone().add(flat.multiplyScalar(1.4));
    point.y = floorY;
  } else {
    const t = (floorY - camPos.y) / dir.y;
    point = camPos.clone().add(dir.multiplyScalar(t));
  }
  return point;
}
