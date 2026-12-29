/* ---------------------------------------------------------------
   15. MAIN LOOP
   --------------------------------------------------------------- */
function onFrame(timestamp, xrFrame) {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (renderer.xr.isPresenting) {
    if (xrFrame) {
      if (!worldPlaced) updateXRHitTest(xrFrame);
      else updateXRAnchor(xrFrame);
    }
  } else if (usingOrientationFallback) {
    updateFallbackOrientation();
  }
  if (worldPlaced) {
    updateTargeting();
    updatePortals(dt);
    updateZombies(dt);
    updatePrimedTnt(dt);
  }
  updateParticles(dt);
  updatePopAnims(dt);
  updateExplosionFlashes(dt);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(onFrame);

/* ---------------------------------------------------------------
   16. INIT
   --------------------------------------------------------------- */
BLOCK_DEFS.forEach(d => getMaterials(d.id)); // pre-build materials (procedural first) for every block
buildHotbar();
buildInventory();
selectBlock('grass');
createSettingsUI();
setupPinchZoom();
detectSupportNote();
if (settings.useApiTextures) loadAllApiTextures();
