/* ---------------------------------------------------------------
   6. NETHER PORTAL
   --------------------------------------------------------------- */
let portals = [];

const portalVertexShader = `
attribute vec2 cuv;
varying vec2 vC;
void main(){
  vC = cuv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const portalFragmentShader = `
uniform float uTime;
varying vec2 vC;
void main(){
  vec2 uv = vC * vec2(0.25, 0.4);
  float n1 = sin((uv.y * 10.0) + uTime * 2.2 + sin(uv.x * 6.0 + uTime) * 1.5);
  float n2 = sin((uv.x * 9.0) - uTime * 2.6 + cos(uv.y * 5.0 - uTime * 1.3) * 1.2);
  float m = clamp(n1 * 0.5 + n2 * 0.5, 0.0, 1.0);
  vec3 deep = vec3(0.06, 0.0, 0.12);
  vec3 bright = vec3(0.72, 0.28, 1.0);
  vec3 col = mix(deep, bright, m);
  gl_FragColor = vec4(col, 0.65 + 0.3 * m);
}`;

// Any closed shape works: the empty area must be flat (one plane), fully
// enclosed by obsidian on its 4 sides, and at most PORTAL_MAX_CELLS big.
const PORTAL_MAX_CELLS = 1200;
function typeInPlane(axis, c, u, v) { return axis === 'z' ? cellType(u, v, c) : cellType(c, v, u); }

function floodRegion(axis, c, u0, v0) {
  const seen = new Set([u0 + ',' + v0]), border = new Set(), q = [[u0, v0]], cells = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (q.length) {
    const cur = q.pop();
    cells.push(cur);
    if (cells.length > PORTAL_MAX_CELLS) return null;
    for (let d = 0; d < 4; d++) {
      const nu = cur[0] + dirs[d][0], nv = cur[1] + dirs[d][1], k = nu + ',' + nv;
      if (seen.has(k) || border.has(k)) continue;
      if (nv < 0) return null;
      const t = typeInPlane(axis, c, nu, nv);
      if (t === null) { seen.add(k); q.push([nu, nv]); }
      else if (t === 'obsidian') border.add(k);
      else return null;
    }
  }
  return cells.length >= 2 ? { axis, constCoord: c, cells, border, cellSet: seen } : null;
}

function findPortalFrame(cell) {
  let first = null;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const axis of ['z', 'x']) {
    const c = axis === 'z' ? cell.iz : cell.ix, u = axis === 'z' ? cell.ix : cell.iz, v = cell.iy;
    for (let d = 0; d < 4; d++) {
      const nu = u + dirs[d][0], nv = v + dirs[d][1];
      if (nv < 0 || typeInPlane(axis, c, nu, nv) !== null) continue;
      const r = floodRegion(axis, c, nu, nv);
      if (!r) continue;
      if (!portalExistsForFrame(r)) return r;
      first = first || r;
    }
  }
  return first;
}

function portalExistsForFrame(frame) {
  return portals.some(p => p.axis === frame.axis && p.constCoord === frame.constCoord &&
    frame.cells.some(cl => p.cellSet.has(cl[0] + ',' + cl[1])));
}

function ignitePortal(frame) {
  const n = frame.cells.length, pos = new Float32Array(n * 18), cu = new Float32Array(n * 12);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  let su = 0, sv = 0, mnu = 1e9, mxu = -1e9, mnv = 1e9, mxv = -1e9;
  frame.cells.forEach((cl, i) => {
    const u = cl[0], v = cl[1];
    su += u; sv += v;
    mnu = Math.min(mnu, u); mxu = Math.max(mxu, u); mnv = Math.min(mnv, v); mxv = Math.max(mxv, v);
    for (let k = 0; k < 6; k++) {
      const uu = u + corners[k][0] * 0.5, vv = v + corners[k][1] * 0.5, o = i * 18 + k * 3;
      if (frame.axis === 'z') { pos[o] = uu * GRID; pos[o + 1] = vv * GRID; pos[o + 2] = frame.constCoord * GRID; }
      else { pos[o] = frame.constCoord * GRID; pos[o + 1] = vv * GRID; pos[o + 2] = uu * GRID; }
      cu[i * 12 + k * 2] = uu; cu[i * 12 + k * 2 + 1] = vv;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('cuv', new THREE.BufferAttribute(cu, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: portalVertexShader,
    fragmentShader: portalFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  worldRoot.add(mesh);
  const cuC = su / n, cvC = sv / n, ext = Math.max(mxu - mnu, mxv - mnv) + 1;
  const glow = new THREE.PointLight(0x9a3bff, 1.1, GRID * Math.max(7, ext * 1.3));
  if (frame.axis === 'z') glow.position.set(cuC * GRID, cvC * GRID, frame.constCoord * GRID);
  else glow.position.set(frame.constCoord * GRID, cvC * GRID, cuC * GRID);
  worldRoot.add(glow);
  portals.push(Object.assign({}, frame, { mesh, glow }));
}

function updatePortals(dt) {
  for (const p of portals) p.mesh.material.uniforms.uTime.value += dt;
}

function deactivatePortalsUsingCell(ix, iy, iz) {
  portals = portals.filter(p => {
    const c = p.axis === 'z' ? iz : ix, u = p.axis === 'z' ? ix : iz;
    if (c !== p.constCoord || !p.border.has(u + ',' + iy)) return true;
    worldRoot.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose();
    worldRoot.remove(p.glow);
    return false;
  });
}
