/* ---------------------------------------------------------------
   12. WEBXR AR PATH
   --------------------------------------------------------------- */
function setPlaceWorldButtonEnabled(enabled) {
  placeWorldBtn.disabled = !enabled;
  if (enabled) placeWorldBtn.classList.remove('hidden');
}

async function startXRSession() {
  videoEl.style.display = 'none';
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test', 'local'],
    optionalFeatures: ['dom-overlay', 'anchors'],
    domOverlay: { root: document.body }
  });
  if (!session.domOverlayState || session.domOverlayState.type !== 'screen') {
    // Our HUD/buttons need DOM Overlay to stay visible during the session.
    // Without it the player would be stranded with no UI, so bail out and
    // let the caller fall back to the camera-based mode instead.
    await session.end();
    renderer.xr.enabled = false;
    throw new Error('dom-overlay unsupported on this session');
  }
  xrSession = session;
  await renderer.xr.setSession(session);
  const viewerSpace = await session.requestReferenceSpace('viewer');
  xrHitTestSource = await session.requestHitTestSource({ space: viewerSpace });
  xrRefSpace = await session.requestReferenceSpace('local');
  session.addEventListener('end', onXRSessionEnd);

  cameraSwitchBtn.disabled = true;
  placementScreen.classList.remove('hidden');
  placeWorldBtn.classList.add('hidden');
  placementText.textContent = 'Slowly move your device to scan the floor…';
}

function onXRSessionEnd() {
  videoEl.style.display = 'block';
  xrSession = null; xrHitTestSource = null; xrRefSpace = null; lastHitPose = null;
  lastHitResult = null; worldAnchor = null;
  renderer.xr.enabled = false;
  worldPlaced = false;
  hud.classList.add('hidden');
  placementScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  toast('AR session ended.');
}

function updateXRHitTest(frame) {
  if (worldPlaced || !xrHitTestSource) return;
  const results = frame.getHitTestResults(xrHitTestSource);
  if (results.length > 0) {
    lastHitResult = results[0];
    const pose = lastHitResult.getPose(xrRefSpace);
    lastHitPose = pose;
    reticle.visible = true;
    reticle.position.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
    setPlaceWorldButtonEnabled(true);
    placementText.textContent = 'Floor detected — tap to place your world.';
  } else {
    reticle.visible = false;
    lastHitPose = null;
    lastHitResult = null;
    setPlaceWorldButtonEnabled(false);
    placementText.textContent = 'Slowly move your device to scan the floor…';
  }
}

// Once placed, this re-reads the anchor's pose every frame so the world
// stays glued to the real surface as ARCore/ARKit refines its own tracking
// — a static position snapshot alone can't self-correct like this, which
// is what causes placed content to visibly drift/slide over time,
// especially on low-detail or patterned surfaces the camera struggles to
// track well (plain fabric, blank walls, repeating patterns, etc).
function updateXRAnchor(frame) {
  if (!worldAnchor || !xrRefSpace) return;
  const pose = frame.getPose(worldAnchor.anchorSpace, xrRefSpace);
  if (pose) {
    worldRoot.position.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
    const ao = pose.transform.orientation;
    const aq = new THREE.Quaternion(ao.x, ao.y, ao.z, ao.w);
    if (!worldAnchor._q0inv) worldAnchor._q0inv = aq.clone().invert();
    worldRoot.quaternion.copy(aq).multiply(worldAnchor._q0inv);
  }
}
