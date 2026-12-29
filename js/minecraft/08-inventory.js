/* ---------------------------------------------------------------
   7. PLACE / MINE BUTTONS
   --------------------------------------------------------------- */
placeBtn.addEventListener('click', () => {
  if (!worldPlaced) { toast('Place the world first'); return; }
  if (!currentTarget) { toast('Point at a surface to build on'); return; }
  if (currentTarget.mode === 'zombie') { toast("Can't build on a mob — mine it first!"); return; }
  if (selectedId === 'flint_and_steel') { useFlintAndSteel(); return; }
  if (selectedId === 'zombie_spawn_egg') { useZombieSpawnEgg(); return; }
  const cell = currentTarget.placeCell;
  if (cell.iy < 0) { toast("Can't build below the ground"); return; }
  const ok = placeBlockAt(cell.ix, cell.iy, cell.iz, selectedId);
  if (!ok) toast('Something is already there');
});

mineBtn.addEventListener('click', () => {
  if (!worldPlaced) { toast('Place the world first'); return; }
  if (!currentTarget) { toast('Aim at a block or mob'); return; }
  if (currentTarget.mode === 'zombie') { attackZombie(currentTarget.zombieId); return; }
  if (currentTarget.mode !== 'block') { toast('Aim at a block to mine'); return; }
  mineBlockAt(currentTarget.block.ix, currentTarget.block.iy, currentTarget.block.iz);
});

/* ---------------------------------------------------------------
   8. TOASTS
   --------------------------------------------------------------- */
let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1900);
}

/* ---------------------------------------------------------------
   9. HOTBAR / INVENTORY UI

   Tapping ANY inventory item selects it immediately (so it's always usable
   right away), and also "arms" it with a white highlight. Tapping a hotbar
   slot next pins that armed item into the hotbar permanently, replacing
   whatever was there. The inventory modal shows a live copy of the 8
   hotbar slots at its top (the real hotbar sits behind the modal while
   it's open, so this in-modal row is what you actually tap to assign).
   --------------------------------------------------------------- */
let heldInventoryId = null;

function clearHeldInventoryItem() {
  heldInventoryId = null;
  document.querySelectorAll('.arc-held').forEach(el => el.classList.remove('arc-held'));
}

function makeSlotEl(id, isInventory, hotbarIndex) {
  const def = DEFS_BY_ID[id];
  const slot = document.createElement('button');
  slot.className = isInventory ? 'inv-slot' : 'hotbar-slot';
  slot.dataset.id = id;
  const swatch = document.createElement('div');
  swatch.className = 'swatch';
  if (def.isTool && !def.icon) {
    swatch.style.display = 'flex';
    swatch.style.alignItems = 'center';
    swatch.style.justifyContent = 'center';
    swatch.style.fontSize = isInventory ? '20px' : '24px';
    swatch.style.background = '#241f1b';
    swatch.textContent = '\uD83D\uDD25'; // fire emoji
  } else {
    swatch.style.backgroundImage = 'url(' + swatchDataUrl(id) + ')';
  }
  slot.appendChild(swatch);
  if (isInventory) {
    const label = document.createElement('div');
    label.className = 'inv-name';
    label.textContent = def.name;
    slot.appendChild(label);
  }
  slot.addEventListener('click', () => {
    if (isInventory) onInventorySlotTapped(id, slot);
    else onHotbarSlotTapped(hotbarIndex);
  });
  return slot;
}

function onInventorySlotTapped(id, slotEl) {
  selectBlock(id); // tapping an inventory item always equips it immediately
  document.querySelectorAll('.arc-held').forEach(el => el.classList.remove('arc-held'));
  heldInventoryId = id;
  slotEl.classList.add('arc-held');
  toast(DEFS_BY_ID[id].name + ' selected — tap a hotbar slot above to pin it there too');
}

function onHotbarSlotTapped(index) {
  if (heldInventoryId) {
    const newId = heldInventoryId;
    HOTBAR_IDS[index] = newId;
    clearHeldInventoryItem();
    buildHotbar();
    buildInventoryHotbarRow();
    selectBlock(newId);
    toast(DEFS_BY_ID[newId].name + ' pinned to hotbar!');
  } else {
    selectBlock(HOTBAR_IDS[index]);
  }
}

function buildHotbar() {
  Array.from(hotbarEl.children).forEach(ch => { if (ch.id !== 'more-blocks-btn') ch.remove(); });
  HOTBAR_IDS.forEach((id, idx) => hotbarEl.insertBefore(makeSlotEl(id, false, idx), moreBtn));
  refreshHotbarSelection();
}

// A live 8-slot copy of the hotbar, shown at the top of the inventory
// modal. It's a real, independent set of buttons (not just a picture of
// the hotbar) so it works as the assign target while the modal is open.
const inventoryHotbarRow = document.createElement('div');
inventoryHotbarRow.id = 'arc-inv-hotbar-row';
inventoryHotbarRow.className = 'arc-inv-hotbar-row';

function buildInventoryHotbarRow() {
  inventoryHotbarRow.innerHTML = '';
  const label = document.createElement('div');
  label.className = 'arc-inv-hotbar-label';
  label.textContent = 'Your Hotbar — tap a slot to pin the selected item there';
  inventoryHotbarRow.appendChild(label);
  const row = document.createElement('div');
  row.className = 'arc-inv-hotbar-slots';
  HOTBAR_IDS.forEach((id, idx) => row.appendChild(makeSlotEl(id, false, idx)));
  inventoryHotbarRow.appendChild(row);
  refreshHotbarSelection();
}

function buildInventory() {
  if (!inventoryHotbarRow.parentNode && inventoryGrid.parentNode) {
    inventoryGrid.parentNode.insertBefore(inventoryHotbarRow, inventoryGrid);
  }
  buildInventoryHotbarRow();
  inventoryGrid.innerHTML = '';
  BLOCK_DEFS.concat(TOOL_DEFS).forEach(def => inventoryGrid.appendChild(makeSlotEl(def.id, true)));
  refreshInventorySelection();
}

// Scoped to the whole document (not just hotbarEl) since hotbar-style
// slots now also live inside the inventory modal's preview row.
function refreshHotbarSelection() {
  document.querySelectorAll('.hotbar-slot').forEach(el => el.classList.toggle('selected', el.dataset.id === selectedId));
}
function refreshInventorySelection() {
  inventoryGrid.querySelectorAll('.inv-slot').forEach(el => el.classList.toggle('selected', el.dataset.id === selectedId));
}

function selectBlock(id) {
  selectedId = id;
  const def = DEFS_BY_ID[id];
  selectedNameEl.textContent = def.name;
  if (def.isTool && !def.icon) {
    selectedSwatchEl.textContent = '\uD83D\uDD25';
    selectedSwatchEl.style.backgroundImage = 'none';
    selectedSwatchEl.style.backgroundColor = '#241f1b';
    selectedSwatchEl.style.display = 'flex';
    selectedSwatchEl.style.alignItems = 'center';
    selectedSwatchEl.style.justifyContent = 'center';
    selectedSwatchEl.style.fontSize = '15px';
  } else {
    selectedSwatchEl.textContent = '';
    selectedSwatchEl.style.display = 'inline-block';
    selectedSwatchEl.style.backgroundColor = 'transparent';
    selectedSwatchEl.style.backgroundImage = 'url(' + swatchDataUrl(id) + ')';
  }
  refreshHotbarSelection();
  refreshInventorySelection();
}

moreBtn.addEventListener('click', () => inventoryModal.classList.remove('hidden'));
closeInventoryBtn.addEventListener('click', () => { inventoryModal.classList.add('hidden'); clearHeldInventoryItem(); });
helpBtn.addEventListener('click', () => helpModal.classList.remove('hidden'));
closeHelpBtn.addEventListener('click', () => helpModal.classList.add('hidden'));
[inventoryModal, helpModal].forEach(m => {
  m.addEventListener('click', e => {
    if (e.target !== m) return;
    m.classList.add('hidden');
    if (m === inventoryModal) clearHeldInventoryItem();
  });
});
