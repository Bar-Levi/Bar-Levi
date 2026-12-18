// Builds the apartment shell from plan.js: walls, floors, ceiling, doors, windows, kitchen,
// bathrooms, balcony and the view outside.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as P from './plan.js';
import * as T from './textures.js';

export const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
const CLIP = [clipPlane];

// Everything the rest of the app needs to reach.
export const world = {
  group: new THREE.Group(),
  colliders: [],          // {minX,maxX,minZ,maxZ}
  caps: [],               // wall caps shown in plan view
  ceiling: [],            // meshes hidden in plan view
  floors: {},             // room id -> [mesh]
  wallMats: {},           // room id -> material (painted walls)
  floorMats: {},          // floor type -> material
  lights: [],             // {light, panel, room}
  shutters: [],           // {mesh, top, full}
  glass: [],
  pickables: [],          // surfaces the measuring tool can hit
  outside: new THREE.Group(),
  ledStrips: [],
};

// ---------- materials ----------
function std(params) {
  const m = new THREE.MeshStandardMaterial(params);
  m.clippingPlanes = CLIP;
  return m;
}
function phys(params) {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.clippingPlanes = CLIP;
  return m;
}

function texMat(tex, sizeX, sizeY, params) {
  const map = tex.map.clone(); map.needsUpdate = true;
  map.repeat.set(1 / sizeX, 1 / (sizeY ?? sizeX));
  const m = std({ map, ...params });
  if (tex.bump) {
    const b = tex.bump.clone(); b.needsUpdate = true;
    b.repeat.copy(map.repeat);
    m.bumpMap = b; m.bumpScale = 0.6;
  }
  return m;
}

export const M = {};
function makeMaterials() {
  const tile = T.porcelainTile(0.6, '#d5d5d1', '#bcbcb6');
  M.tile = texMat(tile, tile.size, tile.size, { roughness: 0.16, metalness: 0.0, envMapIntensity: 1.0 });
  const oak = T.woodPlanks({ key: 'floor' });
  M.oak = texMat(oak, oak.size, oak.size, { roughness: 0.55 });
  const bg = T.rectTile({ w: 0.6, h: 0.6, cols: 2, rows: 2, base: '#9c9a95', grout: '#86847f', key: 'bg' });
  M.bathGray = texMat(bg, bg.size[0], bg.size[1], { roughness: 0.6 });
  const enc = T.encaustic();
  M.encaustic = texMat(enc, enc.size, enc.size, { roughness: 0.55 });
  const pq = T.balconyParquet();
  M.parquet = texMat(pq, pq.size, pq.size, { roughness: 0.62 });
  const concrete = T.porcelainTile(0.6, '#b9b7b1', '#a9a7a0', 8);
  M.concrete = texMat(concrete, concrete.size, concrete.size, { roughness: 0.8 });
  Object.assign(world.floorMats, { tile: M.tile, oak: M.oak, bathGray: M.bathGray, encaustic: M.encaustic, parquet: M.parquet, concrete: M.concrete });

  const wt = T.rectTile({ w: 0.3, h: 0.6, cols: 2, rows: 2, base: '#efeeea', grout: '#d6d4ce', key: 'bw' });
  M.bathTile = texMat(wt, wt.size[0], wt.size[1], { roughness: 0.25 });
  const st = T.rectTile({ w: 0.15, h: 0.075, cols: 4, rows: 8, base: '#f7f7f5', grout: '#c4c3bd', stagger: true, key: 'subway', var: 2 });
  M.subway = texMat(st, st.size[0], st.size[1], { roughness: 0.2 });
  const accent = T.woodPlanks({ tone: [168, 150, 128], plankW: 0.1, len: 0.6, key: 'acc', seed: 41 });
  M.accentTile = texMat(accent, 0.6, 0.6, { roughness: 0.5 });

  M.ext = std({ color: '#f1efea', roughness: 0.92 });
  M.ceiling = std({ color: '#fbfbf9', roughness: 0.95 });
  M.cap = new THREE.MeshStandardMaterial({ color: '#45474a', roughness: 0.9 });
  M.white = std({ color: '#f7f7f4', roughness: 0.45 });
  M.door = std({ color: '#f5f5f2', roughness: 0.38 });
  M.front = std({ color: '#3a3c3f', roughness: 0.5, metalness: 0.3 });
  M.steel = std({ color: '#7d8185', roughness: 0.45, metalness: 0.7 });
  M.alu = std({ color: '#8f9396', roughness: 0.38, metalness: 0.55 });
  M.chrome = std({ color: '#e6e8ea', roughness: 0.12, metalness: 1.0 });
  M.black = std({ color: '#1d1e20', roughness: 0.35 });
  M.glass = phys({ color: '#d9eef4', transparent: true, opacity: 0.16, roughness: 0.03, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
  M.frosted = std({ color: '#eef2f2', transparent: true, opacity: 0.78, roughness: 0.6, side: THREE.DoubleSide });
  M.mirror = std({ color: '#e3eaec', roughness: 0.04, metalness: 0.15, envMapIntensity: 2.2 });
  M.cabinet = std({ color: '#f3f3f0', roughness: 0.35 });
  M.counter = std({ color: '#e4e2dd', roughness: 0.28 });
  M.stainless = std({ color: '#b9bcbe', roughness: 0.3, metalness: 0.85 });
  M.porcelain = std({ color: '#fbfbfb', roughness: 0.12 });
  M.vanityWood = std({ map: T.woodGrain([170, 128, 86], 5, 'van'), roughness: 0.5 });
  M.skirting = std({ color: '#cfcfca', roughness: 0.3 });
  M.parapet = std({ color: '#efede7', roughness: 0.9 });
  M.led = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff2d6', emissiveIntensity: 0 });
  M.panel = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 0.2 });
  M.shutter = std({ map: T.shutterSlats(), roughness: 0.5, metalness: 0.4 });
  M.shutter.map.repeat.set(1, 6);
}

function wallMatFor(room) {
  if (!room) return M.ext;
  if (room.outdoor) return M.ext;
  if (room.walls === 'bathTile') return M.bathTile;
  if (!world.wallMats[room.id]) world.wallMats[room.id] = std({ color: '#f6f5f1', roughness: 0.93 });
  return world.wallMats[room.id];
}

// Rewrite UVs so textures are in metres in world space (tiles line up across rooms).
function worldUV(g) {
  const pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    if (ny > 0.5) uv.setXY(i, x, -z);
    else if (nx > 0.5) uv.setXY(i, z, y);
    else uv.setXY(i, x, y);
  }
  uv.needsUpdate = true;
}

function box(x0, y0, z0, x1, y1, z1, mat, { shadow = true, uv = true, parent = world.group } = {}) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (uv) worldUV(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}

function collide(x0, z0, x1, z1) {
  world.colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
}

// ---------- walls ----------
function wallPiece(w, s0, s1, y0, y1) {
  const alongX = w.a[1] === w.b[1];
  const c = alongX ? w.a[1] : w.a[0];
  const h = w.t / 2;
  const [x0, z0, x1, z1] = alongX ? [s0, c - h, s1, c + h] : [c - h, s0, c + h, s1];
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  worldUV(g);
  // materials per face: +x, -x, +y, -y, +z, -z
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const side = (dx, dz) => wallMatFor(P.roomAt(cx + dx, cz + dz));
  const mats = [
    side(h + 0.15, 0), side(-h - 0.15, 0), M.ext, M.ext, side(0, h + 0.15), side(0, -h - 0.15),
  ];
  const mesh = new THREE.Mesh(g, mats);
  mesh.castShadow = true; mesh.receiveShadow = true;
  world.group.add(mesh);
  world.pickables.push(mesh);
  if (y0 < 1.0) collide(x0, z0, x1, z1);
  const clipY = 1.95;
  if (y0 < clipY && y1 > clipY) {
    const cap = box(x0 - 0.002, clipY - 0.01, z0 - 0.002, x1 + 0.002, clipY + 0.004, z1 + 0.002, M.cap, { shadow: false, uv: false });
    cap.visible = false;
    world.caps.push(cap);
  }
  // skirting on painted, non-bath faces
  if (y0 === 0) {
    const sk = 0.075, d = 0.012;
    const addSk = (room, ax0, az0, ax1, az1) => {
      if (!room || room.outdoor || room.walls === 'bathTile' || room.floor !== 'tile' && room.floor !== 'oak') return;
      box(ax0, 0, az0, ax1, sk, az1, M.skirting, { shadow: false, uv: false });
    };
    if (alongX) {
      addSk(P.roomAt(cx, c + h + 0.15), x0, c + h, x1, c + h + d);
      addSk(P.roomAt(cx, c - h - 0.15), x0, c - h - d, x1, c - h);
    } else {
      addSk(P.roomAt(c + h + 0.15, cz), c + h, z0, c + h + d, z1);
      addSk(P.roomAt(c - h - 0.15, cz), c - h - d, z0, c - h, z1);
    }
  }
  return mesh;
}

function buildWall(w) {
  const alongX = w.a[1] === w.b[1];
  let s0 = alongX ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]);
  let s1 = alongX ? Math.max(w.a[0], w.b[0]) : Math.max(w.a[1], w.b[1]);
  if (w.ext) { s0 -= w.t / 2; s1 += w.t / 2; }
  const ops = [...w.open].sort((p, q) => p.at[0] - q.at[0]);
  let cur = s0;
  for (const o of ops) {
    if (o.at[0] > cur) wallPiece(w, cur, o.at[0], 0, P.H);
    if (o.y[0] > 0) wallPiece(w, o.at[0], o.at[1], 0, o.y[0]);
    if (o.y[1] < P.H) wallPiece(w, o.at[0], o.at[1], o.y[1], P.H);
    buildOpening(w, o);
    cur = o.at[1];
  }
  if (cur < s1) wallPiece(w, cur, s1, 0, P.H);
}

// Local frame for an opening: local x runs along the wall, local z across it.
function openingFrame(w, o) {
  const alongX = w.a[1] === w.b[1];
  const c = alongX ? w.a[1] : w.a[0];
  const mid = (o.at[0] + o.at[1]) / 2;
  const g = new THREE.Group();
  if (alongX) g.position.set(mid, 0, c);
  else { g.position.set(c, 0, mid); g.rotation.y = -Math.PI / 2; }
  world.group.add(g);
  // which local side faces outdoors (+1 means local +z); exterior walls only
  let outSide = 0;
  if (w.ext) {
    const n = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation);
    const p = g.position.clone().addScaledVector(n, 0.4);
    const r = P.roomAt(p.x, p.z);
    outSide = r && !r.outdoor ? -1 : 1;
  }
  return { g, width: o.at[1] - o.at[0], t: w.t, alongX, outSide };
}

function lbox(parent, x0, y0, z0, x1, y1, z1, mat, shadow = true) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildOpening(w, o) {
  const f = openingFrame(w, o);
  const { g, width, t } = f;
  const hw = width / 2, [y0, y1] = o.y;
  if (o.kind === 'door' || o.kind === 'front' || o.kind === 'mamadDoor') {
    const fm = o.kind === 'front' ? M.front : o.kind === 'mamadDoor' ? M.steel : M.door;
    const fd = t / 2 + 0.015, fw = 0.045;
    lbox(g, -hw, 0, -fd, -hw + fw, y1, fd, fm);
    lbox(g, hw - fw, 0, -fd, hw, y1, fd, fm);
    lbox(g, -hw, y1 - fw, -fd, hw, y1, fd, fm);
    const swingL = f.alongX ? o.swing : -o.swing;
    const dir = o.hinge === 'a' ? 1 : -1;
    const lw = width - 2 * fw - 0.01, lt = o.kind === 'mamadDoor' ? 0.07 : 0.045;
    const leafMat = o.kind === 'front' ? M.front : o.kind === 'mamadDoor' ? M.steel : M.door;
    const leafG = new THREE.BoxGeometry(lw, y1 - fw - 0.012, lt);
    leafG.translate(dir * lw / 2, (y1 - fw) / 2, 0);
    const leaf = new THREE.Mesh(leafG, leafMat);
    leaf.castShadow = true; leaf.receiveShadow = true;
    const hx = (o.hinge === 'a' ? -hw + fw : hw - fw);
    const pivot = new THREE.Group();
    pivot.position.set(hx, 0, swingL * (t / 2 + 0.02));
    pivot.rotation.y = dir * (-swingL) * Math.PI * 0.47;
    pivot.add(leaf);
    // handle on both faces
    for (const s of [1, -1]) {
      const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.018), o.kind === 'front' ? M.chrome : M.chrome);
      hdl.position.set(dir * (lw - 0.08), 1.02, s * (lt / 2 + 0.035));
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 20), M.chrome);
      rose.rotation.x = Math.PI / 2;
      rose.position.set(dir * (lw - 0.06), 1.02, s * (lt / 2 + 0.006));
      pivot.add(hdl, rose);
    }
    if (o.kind === 'front') {
      for (const k of [-0.25, 0.25]) {
        const groove = new THREE.Mesh(new THREE.BoxGeometry(0.01, y1 - 0.5, 0.004), M.black);
        groove.position.set(dir * lw * (0.5 + k), y1 / 2, lt / 2 + 0.001);
        pivot.add(groove);
      }
    }
    g.add(pivot);
    return;
  }
  // windows and sliders
  const ad = 0.07, fw = 0.05;
  const zc = f.outSide * (t / 2 - 0.06);
  const frameMat = o.mamad ? M.steel : M.alu;
  lbox(g, -hw, y0, zc - ad / 2, -hw + fw, y1, zc + ad / 2, frameMat);
  lbox(g, hw - fw, y0, zc - ad / 2, hw, y1, zc + ad / 2, frameMat);
  lbox(g, -hw, y1 - fw, zc - ad / 2, hw, y1, zc + ad / 2, frameMat);
  lbox(g, -hw, y0, zc - ad / 2, hw, y0 + (o.kind === 'slider' ? 0.03 : fw), zc + ad / 2, frameMat);
  // window sill on the room side
  if (y0 > 0) lbox(g, -hw - 0.03, y0 - 0.02, -f.outSide * (t / 2 + 0.03), hw + 0.03, y0, f.outSide * (t / 2 - 0.02), M.white);
  const glassMat = o.kind === 'small' ? M.frosted : M.glass;
  const panes = o.kind === 'small' ? 1 : 2;
  const innerW = width - 2 * fw, ph = y1 - y0 - 2 * fw;
  if (o.kind === 'slider') {
    // two panels parked over the west half, east half open to walk out
    const pw = innerW / 2 + 0.04;
    for (let i = 0; i < 2; i++) {
      const px = -hw + fw + pw / 2 + i * 0.06, pz = zc + (i ? 0.03 : -0.03);
      const pg = new THREE.Group(); pg.position.set(px, 0, pz); g.add(pg);
      lbox(pg, -pw / 2, y0, -0.02, -pw / 2 + 0.045, y1 - fw, 0.02, M.alu);
      lbox(pg, pw / 2 - 0.045, y0, -0.02, pw / 2, y1 - fw, 0.02, M.alu);
      lbox(pg, -pw / 2, y0 + 0.03, -0.02, pw / 2, y0 + 0.1, 0.02, M.alu);
      lbox(pg, -pw / 2, y1 - fw - 0.06, -0.02, pw / 2, y1 - fw, 0.02, M.alu);
      const gl = lbox(pg, -pw / 2 + 0.045, y0 + 0.1, -0.006, pw / 2 - 0.045, y1 - fw - 0.06, 0.006, glassMat, false);
      world.glass.push(gl);
      const hd = lbox(pg, pw / 2 - 0.09, 0.95, 0.02, pw / 2 - 0.07, 1.25, 0.045, M.alu);
      hd.castShadow = false;
    }
    g.updateMatrixWorld(true);
    const a = new THREE.Vector3(-hw, 0, zc - 0.06).applyMatrix4(g.matrixWorld);
    const b = new THREE.Vector3(-hw + innerW / 2 + 0.2, 0, zc + 0.06).applyMatrix4(g.matrixWorld);
    collide(a.x, a.z, b.x, b.z);
  } else {
    const pw = innerW / panes;
    for (let i = 0; i < panes; i++) {
      const px = -hw + fw + pw * (i + 0.5), pz = zc + (panes > 1 ? (i ? 0.02 : -0.02) : 0);
      lbox(g, px - pw / 2, y0 + fw, pz - 0.015, px - pw / 2 + 0.035, y1 - fw, pz + 0.015, frameMat);
      lbox(g, px + pw / 2 - 0.035, y0 + fw, pz - 0.015, px + pw / 2, y1 - fw, pz + 0.015, frameMat);
      const gl = lbox(g, px - pw / 2 + 0.035, y0 + fw, pz - 0.004, px + pw / 2 - 0.035, y1 - fw, pz + 0.004, glassMat, false);
      world.glass.push(gl);
    }
    if (o.kind === 'small') {
      const mid = lbox(g, -hw, y0 + (y1 - y0) * 0.55, zc - 0.03, hw, y0 + (y1 - y0) * 0.55 + 0.04, zc + 0.03, frameMat);
      void mid;
    }
  }
  if (o.shutter) {
    // roller shutter outside the glass, partly lowered; its height follows the shutter slider
    const sz = zc + f.outSide * 0.07;
    const full = y1 - y0;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 1, 0.015), M.shutter);
    sh.castShadow = true; sh.receiveShadow = true;
    sh.position.set(0, 0, sz);
    g.add(sh);
    world.shutters.push({ mesh: sh, top: y1, full });
  }
}

export function setShutters(frac) {
  for (const s of world.shutters) {
    const h = Math.max(0.02, s.full * frac);
    s.mesh.scale.y = h;
    s.mesh.position.y = s.top - h / 2;
    s.mesh.material.map.repeat.set(1, Math.max(1, h * 12));
  }
}

// ---------- floors / ceiling ----------
function floorRect(roomId, [x0, z0, x1, z1], mat, y = 0) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), -pos.getZ(i));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.userData.floor = roomId;
  world.group.add(m);
  world.pickables.push(m);
  (world.floors[roomId] ||= []).push(m);
  return m;
}

export function setFloor(roomId, type) {
  const mat = world.floorMats[type];
  if (!mat) return;
  for (const m of world.floors[roomId] || []) m.material = mat;
}

export function setWallColor(roomId, color) {
  const m = world.wallMats[roomId];
  if (m) m.color.set(color);
}

function buildFloorsAndCeiling() {
  for (const r of P.rooms) {
    if (r.labelOnly) continue;
    for (const rect of r.rects) floorRect(r.id, rect, world.floorMats[r.floor], r.outdoor ? -0.03 : 0);
  }
  // ceiling slab over the apartment
  const c = box(-0.15, P.H, -0.15, 12.55, P.H + 0.22, 9.15, M.ceiling, { uv: false });
  world.ceiling.push(c);
  // slab under the apartment + building below (seen from the balcony)
  box(-0.15, -0.32, -0.15, 12.55, -0.045, 12.35, M.ext, { uv: false, shadow: false });
  box(-0.3, -9.3, -0.3, 12.7, -0.32, 12.4, M.ext, { uv: false, shadow: false });
  // balcony overhang
  const [ox0, oz0, ox1, oz1] = P.balcony.overhang;
  const oh = box(ox0 - 0.1, P.H, oz0, ox1 + 0.1, P.H + 0.25, oz1, M.ext, { uv: false });
  world.ceiling.push(oh);
}

// ---------- ceiling lights ----------
function buildLights() {
  for (const r of P.rooms) {
    for (const [x, z] of r.light || []) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.42), M.panel);
      panel.position.set(x, P.H - 0.013, z);
      world.group.add(panel);
      world.ceiling.push(panel);
      const l = new THREE.PointLight('#ffe9c9', 0, 9, 1.6);
      l.position.set(x, P.H - 0.15, z);
      world.group.add(l);
      world.lights.push({ light: l, panel, room: r.id });
    }
  }
}

// ---------- kitchen (styled after the new apartment: white handle-less, light quartz) ----------
function buildKitchen() {
  const g = world.group;
  const e = P.EXT / 2;
  const D = 0.6, Hc = 0.9, top = 0.04;
  const runs = [
    [e, e, 3.3, e + D],          // north run
    [e, e + D, e + D, 2.9],      // west run
  ];
  for (const [x0, z0, x1, z1] of runs) {
    // plinth
    box(x0, 0, z0, x1, 0.1, z1, M.black, { uv: false });
    // carcass with doors
    const isN = z0 === e;
    const inset = 0.04;
    const [cx0, cz0, cx1, cz1] = isN ? [x0, z0, x1, z1] : [x0, z0, x1, z1];
    box(cx0, 0.1, cz0, cx1, Hc - top, cz1, M.cabinet, { uv: false });
    // door gaps (thin dark lines)
    const len = isN ? x1 - x0 : z1 - z0;
    const n = Math.max(1, Math.round(len / 0.6));
    for (let i = 1; i < n; i++) {
      const p = (isN ? x0 : z0) + (len / n) * i;
      if (isN) box(p - 0.002, 0.12, z1, p + 0.002, Hc - top - 0.02, z1 + 0.002, M.black, { uv: false, shadow: false });
      else box(x1, 0.12, p - 0.002, x1 + 0.002, Hc - top - 0.02, p + 0.002, M.black, { uv: false, shadow: false });
    }
    // drawer line
    if (isN) box(x0, 0.52, z1, x1, 0.524, z1 + 0.002, M.black, { uv: false, shadow: false });
    else box(x1, 0.52, z0, x1 + 0.002, 0.524, z1, M.black, { uv: false, shadow: false });
    void inset;
    collide(x0, z0, x1, z1);
  }
  // countertop as one L
  box(e, Hc - top, e, 3.32, Hc, e + D + 0.02, M.counter, { uv: false });
  box(e, Hc - top, e + D, e + D + 0.02, Hc, 2.92, M.counter, { uv: false });
  // sink under the window
  box(1.35, Hc - 0.005, e + 0.12, 2.05, Hc + 0.002, e + 0.5, M.stainless, { uv: false, shadow: false });
  box(1.4, Hc - 0.004, e + 0.16, 2.0, Hc + 0.003, e + 0.46, M.black, { uv: false, shadow: false });
  const faucet = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 10, 24, Math.PI), M.chrome);
  faucet.position.set(1.7, Hc + 0.22, e + 0.08);
  faucet.rotation.y = Math.PI / 2;
  const fpost = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.22, 14), M.chrome);
  fpost.position.set(1.7, Hc + 0.11, e + 0.08 - 0.11 + 0.11);
  faucet.position.z = e + 0.08 + 0.11;
  fpost.position.z = e + 0.08;
  faucet.position.x = 1.7;
  g.add(faucet, fpost);
  // cooktop on the west run
  box(e + 0.05, Hc, 1.55, e + 0.57, Hc + 0.006, 2.15, M.black, { uv: false, shadow: false });
  for (const [dx, dz] of [[0.18, 1.7], [0.42, 1.7], [0.18, 2.0], [0.42, 2.0]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.004, 6, 32), M.stainless);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(e + dx, Hc + 0.008, dz);
    g.add(ring);
  }
  // upper cabinets (skip the window) with LED strip below
  const upY0 = 1.55, upY1 = 2.3, UD = 0.35;
  const uppers = [[e, e, 0.92, e + UD], [2.48, e, 3.3, e + UD], [e, e + UD, e + UD, 2.9]];
  for (const [x0, z0, x1, z1] of uppers) {
    box(x0, upY0, z0, x1, upY1, z1, M.cabinet, { uv: false });
    const led = box(x0 + 0.03, upY0 - 0.006, z0 + 0.03, x1 - 0.03, upY0, z1 - 0.03, M.led, { uv: false, shadow: false });
    world.ledStrips.push(led);
  }
  // range hood strip over cooktop
  // backsplash (white subway tiles)
  box(e, Hc, e, 0.95, upY0, e + 0.006, M.subway);
  box(2.45, Hc, e, 3.3, upY0, e + 0.006, M.subway);
  box(0.95, Hc, e, 2.45, 1.05, e + 0.006, M.subway);
  box(e, Hc, e + 0.006, e + 0.006, upY0, 2.9, M.subway);
  // tall column: fridge + oven tower
  box(3.32, 0, e, 4.14, 1.86, e + 0.68, M.stainless, { uv: false });
  box(3.34, 0.95, e + 0.68, 3.36, 1.7, e + 0.7, M.chrome, { uv: false, shadow: false });
  box(3.3, 1.9, e, 4.16, 2.3, e + 0.6, M.cabinet, { uv: false });
  box(4.16, 0, e, 4.78, 2.3, e + 0.6, M.cabinet, { uv: false });
  box(4.2, 0.95, e + 0.6, 4.74, 1.5, e + 0.605, M.black, { uv: false, shadow: false });
  box(4.2, 1.52, e + 0.6, 4.74, 1.85, e + 0.605, M.black, { uv: false, shadow: false });
  collide(3.3, e, 4.8, e + 0.7);
}

// ---------- bathroom fixtures ----------
function toilet(x, z, rotY) {
  const t = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.porcelain);
  bowl.scale.set(0.9, 0.9, 1.35); bowl.rotation.x = Math.PI; bowl.position.set(0, 0.42, 0.28);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 28), M.porcelain);
  seat.scale.set(1, 1, 1.35); seat.position.set(0, 0.42, 0.28);
  const tank = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.55, 0.14, 3, 0.02), M.white);
  tank.position.set(0, 0.75, 0.07);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.01), M.chrome);
  plate.position.set(0, 0.95, 0.145);
  t.add(bowl, seat, tank, plate);
  t.position.set(x, 0, z); t.rotation.y = rotY;
  t.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  world.group.add(t);
  return t;
}

function vanity(x0, z0, x1, z1, mat, faceDir) {
  box(x0, 0.3, z0, x1, 0.82, z1, mat, { uv: false });
  box(x0 - 0.01, 0.82, z0 - 0.01, x1 + 0.01, 0.86, z1 + 0.01, M.porcelain, { uv: false });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.004, 32), M.black);
  basin.scale.set(1, 1, 0.7);
  basin.position.set(cx, 0.863, cz);
  world.group.add(basin);
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.2, 12), M.chrome);
  const [tx, tz] = faceDir === 'x+' ? [x0 + 0.05, cz] : faceDir === 'x-' ? [x1 - 0.05, cz] : faceDir === 'z+' ? [cx, z0 + 0.05] : [cx, z1 - 0.05];
  tap.position.set(tx, 0.96, tz);
  world.group.add(tap);
  collide(x0, z0, x1, z1);
}

function buildBathrooms() {
  const e = P.INT / 2;
  // guest WC
  toilet(7.9, 0.125, 0);
  collide(7.7, 0.12, 8.1, 0.7);
  box(8.24, 0.55, 0.85, 8.54, 0.9, 1.35, M.vanityWood, { uv: false });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.porcelain);
  bowl.position.set(8.4, 1.0, 1.1); bowl.scale.set(1, 0.7, 1);
  world.group.add(bowl);
  box(8.5, 0.9, 1.08, 8.52, 1.2, 1.12, M.black, { uv: false });
  // laundry: washer + dryer stacked
  for (const [y0, y1] of [[0, 0.85], [0.85, 1.7]]) {
    box(7.95, y0, 1.62, 8.54, y1 - 0.01, 2.22, M.white, { uv: false });
    const door = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 12, 40), M.stainless);
    door.rotation.y = Math.PI / 2;
    door.position.set(7.94, (y0 + y1) / 2, 1.92);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), M.black);
    gl.rotation.y = -Math.PI / 2; gl.position.set(7.935, (y0 + y1) / 2, 1.92);
    world.group.add(door, gl);
  }
  collide(7.95, 1.6, 8.55, 2.25);

  // family bathroom: tub along the south wall, vanity on the east wall, toilet on the west wall
  const tx0 = 10.8 + e, tx1 = 12.4 - P.EXT / 2, tz1 = 6.0 - e, tz0 = tz1 - 0.74;
  box(tx0, 0, tz0, tx1, 0.55, tz1, M.porcelain, { uv: false });
  box(tx0 + 0.07, 0.4, tz0 + 0.07, tx1 - 0.07, 0.551, tz1 - 0.07, std({ color: '#e9eef0', roughness: 0.1 }), { uv: false, shadow: false });
  const scr = box(tx0 + 0.02, 0.55, tz0 - 0.005, tx0 + 0.85, 2.05, tz0 + 0.005, M.glass, { uv: false, shadow: false });
  world.glass.push(scr);
  box(tx0 + 0.02, 0.55, tz0 - 0.01, tx0 + 0.035, 2.05, tz0 + 0.01, M.chrome, { uv: false });
  collide(tx0, tz0, tx1, tz1);
  vanity(11.82, 3.6, tx1, 4.4, std({ color: '#7f9a86', roughness: 0.45 }), 'x-');
  const mir = new THREE.Mesh(new THREE.CircleGeometry(0.32, 48), M.mirror);
  mir.rotation.y = -Math.PI / 2; mir.position.set(tx1 - 0.01, 1.55, 4.0);
  world.group.add(mir);
  toilet(tx0, 4.85, Math.PI / 2);
  collide(tx0, 4.65, tx0 + 0.6, 5.05);

  // en-suite: corner shower, toilet, small vanity
  const sx0 = 8.6 + e, sz1 = 6.0 - e;
  const shower = [sx0, sz1 - 0.9, sx0 + 0.9, sz1];
  box(shower[0], 0, shower[1], shower[2], 0.02, shower[3], M.bathGray, { shadow: false });
  for (const [a, b, c, d] of [[shower[0], shower[1], shower[2], shower[1] + 0.008], [shower[2] - 0.008, shower[1], shower[2], shower[3]]]) {
    const gl = box(a, 0.02, b, c, 2.0, d, M.frosted, { uv: false, shadow: false });
    gl.material = std({ color: '#dfeae6', transparent: true, opacity: 0.35, roughness: 0.2, side: THREE.DoubleSide });
    world.glass.push(gl);
  }
  box(shower[2] - 0.02, 0, shower[1] - 0.02, shower[2] + 0.01, 2.0, shower[1] + 0.01, M.black, { uv: false });
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 24), M.chrome);
  head.position.set(sx0 + 0.3, 2.05, sz1 - 0.3);
  world.group.add(head);
  collide(shower[0], shower[1], shower[2], shower[3]);
  toilet(sx0, 4.75, Math.PI / 2);
  collide(sx0, 4.55, sx0 + 0.6, 4.95);
  vanity(9.25, 4.3 + e, 9.9, 4.3 + e + 0.42, std({ color: '#5d6f86', roughness: 0.45 }), 'z+');
  const mir2 = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.7), M.mirror);
  mir2.position.set(9.575, 1.55, 4.3 + e + 0.01);
  world.group.add(mir2);
}

// ---------- balcony ----------
function buildBalcony() {
  const [x0, z0, x1, z1] = P.balcony.rect;
  const ph = P.balcony.parapet, th = 0.2;
  const segs = [
    [x0, z1 - th, x1, z1],       // south
    [x0, z0, x0 + th, z1],       // west
    [x1 - th, z0, x1, z1],       // east
  ];
  for (const [a, b, c, d] of segs) {
    box(a, -0.03, b, c, ph, d, M.parapet, { uv: false });
    box(a - 0.01, ph, b - 0.01, c + 0.01, ph + 0.03, d + 0.01, M.white, { uv: false });
    collide(a, b, c, d);
    // glass panels with aluminium posts
    const alongX = c - a > d - b;
    const len = alongX ? c - a : d - b;
    const n = Math.ceil(len / 1.25);
    for (let i = 0; i <= n; i++) {
      const p = (alongX ? a : b) + (len * i) / n;
      if (alongX) box(p - 0.025, ph, (b + d) / 2 - 0.025, p + 0.025, P.balcony.rail, (b + d) / 2 + 0.025, M.alu, { uv: false });
      else box((a + c) / 2 - 0.025, ph, p - 0.025, (a + c) / 2 + 0.025, P.balcony.rail, p + 0.025, M.alu, { uv: false });
    }
    const gl = alongX
      ? box(a, ph + 0.03, (b + d) / 2 - 0.006, c, P.balcony.rail, (b + d) / 2 + 0.006, M.glass, { uv: false, shadow: false })
      : box((a + c) / 2 - 0.006, ph + 0.03, b, (a + c) / 2 + 0.006, P.balcony.rail, d, M.glass, { uv: false, shadow: false });
    world.glass.push(gl);
  }
  // facade beside the balcony (east of it is the bedroom wing's outer wall)
  box(7.2, -0.03, 9.0, 12.55, P.H + 0.22, 9.12, M.ext, { uv: false });
}

// ---------- outside: neighbourhood, hills, sky ----------
let hillsMesh;
function buildOutside() {
  const o = world.outside;
  const groundMat = new THREE.MeshStandardMaterial({ color: '#9a9682', roughness: 1 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 48), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -9.3;
  ground.receiveShadow = true;
  o.add(ground);
  // roads
  const road = new THREE.MeshStandardMaterial({ color: '#5d5f60', roughness: 0.9 });
  for (const [x, z, w, d] of [[6, 40, 400, 9], [-30, 0, 9, 400], [60, 120, 400, 8]]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), road);
    r.rotation.x = -Math.PI / 2; r.position.set(x, -9.28, z);
    o.add(r);
  }
  // white villas with flat roofs like the view in the listing
  const house = new THREE.MeshStandardMaterial({ color: '#efede6', roughness: 0.9 });
  const glassDark = new THREE.MeshStandardMaterial({ color: '#4b5560', roughness: 0.3 });
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 140; i++) {
    const ang = rnd() * Math.PI * 2, dist = 30 + rnd() * 230;
    const x = 6 + Math.cos(ang) * dist, z = 6 + Math.sin(ang) * dist;
    if (Math.abs(z - 40) < 10 || Math.abs(x + 30) < 10) continue;
    const w = 10 + rnd() * 8, d = 9 + rnd() * 6, h = 6 + rnd() * 3.5;
    const m = new THREE.Mesh(geo, house);
    m.scale.set(w, h, d); m.position.set(x, -9.3 + h / 2, z); m.rotation.y = rnd() * 0.3;
    m.castShadow = false; m.receiveShadow = true;
    o.add(m);
    const win = new THREE.Mesh(geo, glassDark);
    win.scale.set(w * 0.5, h * 0.35, d + 0.1); win.position.set(x, -9.3 + h * 0.55, z); win.rotation.y = m.rotation.y;
    o.add(win);
  }
  // some trees
  const leaf = new THREE.MeshStandardMaterial({ color: '#5f6e45', roughness: 1 });
  const tg = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 160; i++) {
    const ang = rnd() * Math.PI * 2, dist = 22 + rnd() * 200;
    const t = new THREE.Mesh(tg, leaf);
    const sc = 1.5 + rnd() * 2.5;
    t.scale.set(sc, sc * 1.2, sc);
    t.position.set(6 + Math.cos(ang) * dist, -9.3 + sc, 6 + Math.sin(ang) * dist);
    o.add(t);
  }
  hillsMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(700, 700, 260, 96, 1, true),
    new THREE.MeshBasicMaterial({ map: T.hillsTexture('day'), transparent: true, side: THREE.BackSide, fog: false }),
  );
  hillsMesh.material.map.repeat.set(1, 1);
  hillsMesh.position.set(6, 60, 6);
  o.add(hillsMesh);
  return o;
}

export function setOutsideMode(mode) {
  if (!hillsMesh) return;
  hillsMesh.material.map.dispose();
  hillsMesh.material.map = T.hillsTexture(mode === 'night' ? 'night' : 'day');
  hillsMesh.material.needsUpdate = true;
}

export function buildApartment(scene) {
  makeMaterials();
  buildFloorsAndCeiling();
  for (const w of P.walls) buildWall(w);
  buildLights();
  buildKitchen();
  buildBathrooms();
  buildBalcony();
  scene.add(world.group);
  scene.add(buildOutside());
  return world;
}

// Plan view: cut walls at 1.95 m, hide the ceiling, show wall caps.
export function setPlanView(on) {
  clipPlane.constant = on ? 1.95 : 1000;
  world.outside.visible = !on;
  for (const m of world.ceiling) m.visible = !on;
  for (const c of world.caps) c.visible = on;
}
