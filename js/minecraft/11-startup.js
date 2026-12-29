/* ---------------------------------------------------------------
   13. START / PLACEMENT / ERROR FLOW
   --------------------------------------------------------------- */
function showError(msg) {
  errorText.textContent = msg;
  errorScreen.classList.remove('hidden');
  startScreen.classList.add('hidden');
  placementScreen.classList.add('hidden');
  hud.classList.add('hidden');
}

// Camera/AR access is governed entirely by the browser's security sandbox —
// no amount of code in this file can force it to work where the platform
// forbids it. These helpers detect the common blockers (embedded iframe
// without permission delegation, non-HTTPS page, unsupported browser) so the
// user gets an accurate explanation instead of a generic failure.
function isEmbeddedInIframe() {
  try { return window.self !== window.top; }
  catch (e) { return true; } // a cross-origin parent throws on access — that's still "embedded"
}

function environmentWarning() {
  if (!window.isSecureContext) {
    return 'This page is not running in a secure context. Camera access and WebXR only work over HTTPS (or http://localhost) — open this page via an https:// URL.';
  }
  if (isEmbeddedInIframe()) {
    return 'This page looks like it is embedded in an iframe (a code preview/simulator, for example). Browsers block camera access inside embedded frames unless the parent page explicitly adds allow="camera; xr-spatial-tracking" to the <iframe>. Try opening this page directly in its own browser tab.';
  }
  return null;
}

function describeMediaError(e) {
  const envMsg = environmentWarning();
  if (envMsg) return envMsg;
  const name = e && e.name;
  if (name === 'NotAllowedError') return 'Camera permission was denied or blocked by a permissions policy. Check your browser\'s site settings, allow camera access, then reload.';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'No camera was found on this device.';
  if (name === 'NotReadableError' || name === 'TrackStartError') return 'The camera is already in use by another app or browser tab. Close it and try again.';
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') return 'No camera on this device matches the requested settings.';
  if (name === 'SecurityError') return 'Camera access was blocked by this page\'s security/permissions policy.';
  return 'Camera access failed (' + (e && (e.message || name) || 'unknown error') + ').';
}

async function detectSupportNote() {
  const envMsg = environmentWarning();
  if (envMsg) {
    supportNote.textContent = envMsg;
    if (!window.isSecureContext) startBtn.disabled = true; // this one truly cannot work — no point letting them tap Start
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    supportNote.textContent = 'This browser does not expose camera access (no navigator.mediaDevices.getUserMedia) — AR Craft needs it to run. Try the latest Chrome, Brave, Edge, or Safari.';
    startBtn.disabled = true;
    return;
  }
  if (navigator.xr && navigator.xr.isSessionSupported) {
    try {
      xrSupportedCache = await navigator.xr.isSessionSupported('immersive-ar');
    } catch (e) { xrSupportedCache = false; }
  } else {
    xrSupportedCache = false;
  }
  supportNote.textContent = xrSupportedCache
    ? 'Full AR ground detection is available on this device.'
    : 'This device will use the camera-based AR fallback.';
}

async function detectAndStartAR() {
  const envMsg = environmentWarning();
  if (envMsg) { showError(envMsg); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showError('This browser does not support camera access, which AR Craft requires. Try the latest Chrome, Brave, Edge, or Safari — many in-app/embedded browsers and simulators intentionally leave this out.');
    return;
  }
  if (xrSupportedCache === null) {
    try { xrSupportedCache = navigator.xr && navigator.xr.isSessionSupported ? await navigator.xr.isSessionSupported('immersive-ar') : false; }
    catch (e) { xrSupportedCache = false; }
  }
  if (xrSupportedCache) {
    currentARMode = 'xr';
    try { await startXRSession(); return; }
    catch (e) { console.warn('[AR Craft] XR session failed, falling back to camera mode.', e); }
  }
  currentARMode = 'fallback';
  try { await startCameraFeed(); }
  catch (e) {
    console.warn('[AR Craft] getUserMedia failed:', e);
    showError(describeMediaError(e));
    return;
  }
  usingOrientationFallback = true;
  cameraSwitchBtn.disabled = false;
  placementScreen.classList.remove('hidden');
  setPlaceWorldButtonEnabled(true);
  placementText.textContent = 'Point your camera at the floor, then tap Place World.';
  beginFallbackTracking();
}

function finalizeWorldPlacement() {
  worldPlaced = true;
  reticle.visible = false;
  placementScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  positionShadowLight();
  if (currentARMode !== 'xr') {
    modeBanner.textContent = orientationSupported ? 'Fallback AR — tilt to look around' : 'Fallback AR — drag to look around';
    toast('World placed! Pinch with two fingers to resize it.');
  } else {
    modeBanner.textContent = 'AR ground detection active';
    toast('World placed — start building!');
  }
}

startBtn.addEventListener('click', async () => {
  startScreen.classList.add('hidden');
  await detectAndStartAR();
});

errorRetryBtn.addEventListener('click', () => {
  errorScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
});

placeWorldBtn.addEventListener('click', () => {
  if (currentARMode === 'xr') {
    if (!lastHitPose) return;
    worldRoot.position.set(lastHitPose.transform.position.x, lastHitPose.transform.position.y, lastHitPose.transform.position.z);
    worldAnchor = null;
    if (lastHitResult && typeof lastHitResult.createAnchor === 'function') {
      lastHitResult.createAnchor().then(anchor => {
        worldAnchor = anchor; // updateXRAnchor() will now keep worldRoot glued to it each frame
      }).catch(err => {
        console.warn('[AR Craft] WebXR anchors unsupported/failed on this device — placement will not self-correct for drift.', err);
      });
    } else {
      console.warn('[AR Craft] This browser/device does not support WebXR anchors — placement is a static snapshot and may drift on low-detail surfaces.');
    }
  } else {
    const p = fallbackGroundPoint();
    if (!p) { toast('Point your camera toward the floor first'); return; }
    worldRoot.position.copy(p);
  }
  worldRoot.quaternion.identity();
  worldScale = 1;
  worldRoot.scale.setScalar(1);
  finalizeWorldPlacement();
});
