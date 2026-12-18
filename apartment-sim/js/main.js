import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import * as P from './plan.js';
import * as B from './build.js';
import * as T from './textures.js';
import { CATALOG, byType, buildItem, FABRICS, WOODS, SWATCH } from './furniture.js';
import { PRESET } from './preset.js';

const $ = id => document.getElementById(id);
const progress = (txt, pct) => { $('loadtxt').textContent = txt; $('loadbar').style.width = pct + '%'; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------- renderer ----------
const view = $('view');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(view.clientWidth, view.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
view.appendChild(renderer.domElement);
T.setAnisotropy(renderer.capabilities.getMaxAnisotropy());

const labels = new CSS2DRenderer();
labels.setSize(view.clientWidth, view.clientHeight);
labels.domElement.className = 'labels';
view.appendChild(labels.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, view.clientWidth / view.clientHeight, 0.05, 2500);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

// ---------- lights ----------
const sun = new THREE.DirectionalLight('#fff5e6', 3);
sun.castShadow = true;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.025;
const sc = sun.shadow.camera;
sc.left = -11; sc.right = 11; sc.top = 11; sc.bottom = -11; sc.near = 1; sc.far = 80;
sun.target.position.set(6.2, 0, 6.5);
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#dfe9f5', '#b8ab95', 0.5);
scene.add(hemi);
const fill = new THREE.AmbientLight('#ffffff', 0.15);
scene.add(fill);

// ---------- state ----------
const state = {
  items: [], walls: {}, floors: {},
  time: 0.32, lights: 'auto', shutters: 0.18, exposure: 1.05, quality: isTouch ? 'normal' : 'high',
  mode: 'walk',
};
let uid = 1;
const itemsGroup = new THREE.Group();
scene.add(itemsGroup);
const itemObjs = new Map(); // id -> {rec, obj, light}

// ---------- build ----------
async function boot(saved) {
  progress('בונה קירות, חלונות ומטבח…', 15);
  await nextFrame();
  B.buildApartment(scene);
  progress('מכין חומרים ותאורה…', 45);
  await nextFrame();
  setupComposer();
  const design = saved || loadLocal() || PRESET;
  applyDesign(design);
  progress('מסיים…', 85);
  await nextFrame();
  buildRoomLabels();
  buildUI();
  setMode('walk');
  jumpTo(P.viewpoints[1]);
  applyLighting();
  renderer.compile(scene, camera);
  progress('מוכן', 100);
  await nextFrame();
  $('loading').classList.add('done');
  if (!localStorage.getItem('apt-help-seen')) showHelp();
  animate();
}

// ---------- post-processing ----------
let composer, gtao;
function setupComposer() {
  const w = view.clientWidth, h = view.clientHeight;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  try {
    gtao = new GTAOPass(scene, camera, w, h);
    gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 16 });
    gtao.blendIntensity = 0.9;
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    composer.addPass(gtao);
  } catch (e) { console.warn('AO unavailable', e); gtao = null; }
  composer.addPass(new OutputPass());
  applyQuality();
}

function applyQuality() {
  const q = state.quality;
  const pr = q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'normal' ? Math.min(devicePixelRatio, 1.5) : 1;
  renderer.setPixelRatio(pr);
  const size = q === 'high' ? 4096 : q === 'normal' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose(); sun.shadow.map = null;
  }
  if (gtao) gtao.enabled = q !== 'low';
  resize();
}

// ---------- lighting / time of day ----------
let skyBand = '';
const panelOn = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 2.2 });
const panelOff = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 0.15 });
let skyTex = null, skyFog = null;
const planBg = new THREE.Color('#e9e7e2');
const tmpC = new THREE.Color();
function applyLighting() {
  const t = state.time;
  const night = t >= 0.86;
  const dusk = THREE.MathUtils.smoothstep(t, 0.62, 0.84);
  const dayAmt = night ? 0 : 1 - THREE.MathUtils.smoothstep(t, 0.78, 0.86) * 0.85;
  // sun path: east in the morning, through the south, west in the evening
  const phi = THREE.MathUtils.clamp(t / 0.86, 0, 1) * Math.PI;
  const elev = Math.max(0.05, Math.sin(phi) * 0.62) * (1 - dusk * 0.75);
  const dir = new THREE.Vector3(Math.cos(phi) * Math.cos(elev), Math.sin(elev), (0.45 + 0.55 * Math.sin(phi)) * Math.cos(elev)).normalize();
  sun.position.copy(sun.target.position).addScaledVector(dir, 40);
  sun.intensity = night ? 0 : 3.4 * dayAmt;
  sun.color.copy(tmpC.set('#fff3e2').lerp(new THREE.Color('#ffb070'), dusk));
  hemi.intensity = night ? 0.08 : 0.55 * dayAmt + 0.05;
  hemi.color.set(night ? '#2a3550' : '#dfe9f5').lerp(new THREE.Color('#f1c9a8'), dusk * 0.6);
  scene.environmentIntensity = night ? 0.1 : 0.3 + 0.45 * dayAmt;
  fill.intensity = night ? 0.03 : 0.12;
  const band = night ? 'night' : dusk > 0.45 ? 'sunset' : 'day';
  if (band !== skyBand) {
    skyBand = band;
    skyTex?.dispose();
    skyTex = T.skyTexture(band);
    B.setOutsideMode(band);
    skyFog = new THREE.Fog(band === 'night' ? '#0b0f18' : band === 'sunset' ? '#d6b9a4' : '#cfdbe4', 120, 900);
    if (state.mode !== 'plan') { scene.background = skyTex; scene.fog = skyFog; }
  }
  const on = state.lights === 'on' || (state.lights === 'auto' && t > 0.74);
  const li = on ? (night ? 1 : 0.6) : 0;
  const dimRooms = new Set(P.rooms.filter(r => r.dim).map(r => r.id));
  for (const L of B.world.lights) {
    // windowless spaces keep their ceiling light on during the day unless lights are off
    const lv = dimRooms.has(L.room) && state.lights !== 'off' ? Math.max(li, 0.55) : li;
    L.light.intensity = lv * 9;
    L.panel.material = lv > 0 ? panelOn : panelOff;
  }
  for (const s of B.world.ledStrips) s.material.emissiveIntensity = on ? 2.5 : 0;
  for (const { light, obj } of itemObjs.values()) {
    if (light) light.intensity = on ? 5 : 0;
    obj.traverse(o => { if (o.userData.glow) o.material.emissiveIntensity = on ? 1.6 : 0; });
  }
  B.setShutters(state.shutters);
  renderer.toneMappingExposure = state.exposure * (night ? 1.15 : 1);
  $('timeLabel') && ($('timeLabel').textContent = timeName(t));
  save();
}
function timeName(t) {
  if (t >= 0.86) return 'לילה';
  if (t > 0.68) return 'שקיעה';
  if (t > 0.38) return 'צהריים';
  return 'בוקר';
}

// ---------- items ----------
function footprint(rec) {
  const def = byType[rec.type];
  const w = rec.w ?? def.w, d = rec.d ?? def.d;
  const a = THREE.MathUtils.degToRad(rec.rot || 0);
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2;
  return { minX: rec.x - hx, maxX: rec.x + hx, minZ: rec.z - hz, maxZ: rec.z + hz };
}

function addItem(rec, { select = false, persist = true } = {}) {
  rec.id ??= uid++;
  uid = Math.max(uid, rec.id + 1);
  const obj = buildItem(rec);
  obj.position.set(rec.x, rec.y || 0, rec.z);
  obj.rotation.y = THREE.MathUtils.degToRad(rec.rot || 0);
  obj.userData.itemId = rec.id;
  obj.traverse(o => { o.userData.itemId = rec.id; });
  itemsGroup.add(obj);
  let light = null;
  if (obj.userData.lampAt) {
    light = new THREE.PointLight('#ffd7a1', 0, 6, 1.8);
    light.position.fromArray(obj.userData.lampAt);
    obj.add(light);
  }
  const entry = { rec, obj, light };
  itemObjs.set(rec.id, entry);
  if (!state.items.includes(rec)) state.items.push(rec);
  if (select) selectItem(rec.id);
  if (persist) { applyLighting(); }
  return entry;
}

function refreshItem(id) {
  const e = itemObjs.get(id);
  if (!e) return;
  itemsGroup.remove(e.obj);
  disposeObj(e.obj);
  itemObjs.delete(id);
  addItem(e.rec, { persist: false });
  if (selected === id) updateSelection();
  applyLighting();
}

function disposeObj(o) {
  o.traverse(m => {
    if (m.isMesh) {
      m.geometry.dispose();
      const mm = Array.isArray(m.material) ? m.material : [m.material];
      for (const x of mm) if (x.userData?.own !== false && !x.map?.isCanvasTexture) x.dispose?.();
    }
  });
}

function removeItem(id) {
  const e = itemObjs.get(id);
  if (!e) return;
  itemsGroup.remove(e.obj);
  disposeObj(e.obj);
  itemObjs.delete(id);
  state.items = state.items.filter(r => r.id !== id);
  if (selected === id) selectItem(null);
  save();
}

function placeItem(rec) {
  const e = itemObjs.get(rec.id);
  if (!e) return;
  e.obj.position.set(rec.x, rec.y || 0, rec.z);
  e.obj.rotation.y = THREE.MathUtils.degToRad(rec.rot || 0);
  if (selected === rec.id) updateSelection();
}

function clearItems() {
  for (const id of [...itemObjs.keys()]) {
    const e = itemObjs.get(id);
    itemsGroup.remove(e.obj); disposeObj(e.obj);
  }
  itemObjs.clear();
  state.items = [];
  selectItem(null);
}

// ---------- design (save / load) ----------
function serialize() {
  return {
    v: 1,
    items: state.items.map(({ id, type, x, z, rot, w, d, color, accent, style }) => ({ id, type, x: +x.toFixed(3), z: +z.toFixed(3), rot: rot || 0, w, d, color, accent, style })),
    walls: state.walls, floors: state.floors,
    time: state.time, lights: state.lights, shutters: state.shutters, exposure: state.exposure,
  };
}
function applyDesign(d) {
  clearItems();
  state.walls = { ...(d.walls || {}) };
  state.floors = { ...(d.floors || {}) };
  for (const r of P.rooms) {
    if (r.labelOnly) continue;
    B.setWallColor(r.id, state.walls[r.id] || '#f6f5f1');
    B.setFloor(r.id, state.floors[r.id] || r.floor);
  }
  for (const k of ['time', 'lights', 'shutters', 'exposure']) if (d[k] !== undefined) state[k] = d[k];
  for (const it of d.items || []) if (byType[it.type]) addItem({ ...it }, { persist: false });
  applyLighting();
  syncControls();
}
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem('apt-design-v1', JSON.stringify(serialize())); flash('נשמר'); } catch { /* storage unavailable */ }
  }, 400);
}
function loadLocal() {
  try { const s = localStorage.getItem('apt-design-v1'); return s ? JSON.parse(s) : null; } catch { return null; }
}
window.claude?.hot?.snapshot?.(() => ({ design: serialize(), mode: state.mode }));

// ---------- camera modes ----------
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.maxPolarAngle = Math.PI * 0.47;
orbit.minDistance = 3; orbit.maxDistance = 60;
orbit.target.set(6.2, 0, 6.2);
orbit.enabled = false;
orbit.screenSpacePanning = false;
const walk = { x: 5, z: 7, yaw: 0, pitch: -0.05, eye: 1.6 };
let planCam = null;
function defaultPlanCam() {
  const k = Math.max(1, 1.15 / camera.aspect);
  return { pos: new THREE.Vector3(6.2, 17 * k, 6.2 + 12.3 * k), target: new THREE.Vector3(6.2, 0, 6.6) };
}

function setMode(m) {
  if (state.mode === 'plan' && m !== 'plan') planCam = { pos: camera.position.clone(), target: orbit.target.clone() };
  state.mode = m;
  document.body.dataset.mode = m;
  B.setPlanView(m === 'plan');
  for (const l of roomLabels) l.visible = m === 'plan';
  for (const b of document.querySelectorAll('[data-setmode]')) b.setAttribute('aria-pressed', b.dataset.setmode === m);
  scene.background = m === 'plan' ? planBg : skyTex;
  scene.fog = m === 'plan' ? null : skyFog;
  if (m === 'plan') {
    camera.fov = 45;
    const pc = planCam || defaultPlanCam();
    camera.position.copy(pc.pos);
    orbit.target.copy(pc.target);
    orbit.enabled = true;
    orbit.update();
  } else {
    camera.fov = 72;
    orbit.enabled = false;
  }
  camera.updateProjectionMatrix();
  hint();
}

function jumpTo(vp) {
  walk.x = vp.p[0]; walk.z = vp.p[1];
  walk.yaw = Math.atan2(-(vp.look[0] - vp.p[0]), -(vp.look[1] - vp.p[1]));
  walk.pitch = -0.08;
  if (state.mode !== 'walk') setMode('walk');
}

const R = 0.22;
function blocked(x, z) {
  if (x < -0.2 || x > 12.6 || z < -0.2 || z > 12.3) return true;
  for (const c of B.world.colliders) if (x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R) return true;
  for (const { rec } of itemObjs.values()) {
    const def = byType[rec.type];
    if (def.floorItem || def.noCollide) continue;
    const f = footprint(rec);
    if (x > f.minX - R + 0.05 && x < f.maxX + R - 0.05 && z > f.minZ - R + 0.05 && z < f.maxZ + R - 0.05) return true;
  }
  return false;
}

const keys = new Set();
const joy = { x: 0, y: 0 };
function updateWalk(dt) {
  let f = 0, s = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyA')) s -= 1;
  if (keys.has('KeyD')) s += 1;
  if (keys.has('ArrowLeft')) walk.yaw += dt * 1.6;
  if (keys.has('ArrowRight')) walk.yaw -= dt * 1.6;
  f += -joy.y; s += joy.x;
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.0 : 1.5) * dt;
  if (f || s) {
    const len = Math.min(1, Math.hypot(f, s));
    const a = Math.atan2(s, f);
    const dx = -Math.sin(walk.yaw - a) * sp * len * (Math.hypot(f, s) > 1 ? 1 : 1);
    const dz = -Math.cos(walk.yaw - a) * sp * len;
    if (!blocked(walk.x + dx, walk.z)) walk.x += dx;
    if (!blocked(walk.x, walk.z + dz)) walk.z += dz;
  }
  camera.position.set(walk.x, walk.eye, walk.z);
  camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
}

// ---------- picking & dragging ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function setNdc(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function pickItem() {
  const hits = ray.intersectObjects(itemsGroup.children, true);
  const wallHit = ray.intersectObjects(B.world.pickables, false)[0];
  for (const h of hits) {
    if (wallHit && wallHit.distance < h.distance - 0.05 && state.mode === 'walk') return null;
    if (h.object.userData.itemId) return h.object.userData.itemId;
  }
  return null;
}
function floorPoint() {
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(floorPlane, p) ? p : null;
}

let drag = null; // {type:'item'|'look', ...}
const cvs = renderer.domElement;
cvs.addEventListener('pointerdown', e => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  setNdc(e);
  const start = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (measuring) { drag = { type: 'measure', start }; return; }
  const id = pickItem();
  if (id && (id === selected || state.mode === 'plan' || !isTouch)) {
    const rec = itemObjs.get(id).rec;
    const p = floorPoint();
    drag = { type: 'item', id, start, off: p ? [rec.x - p.x, rec.z - p.z] : [0, 0], moved: false, orig: [rec.x, rec.z] };
    orbit.enabled = false;
    cvs.setPointerCapture(e.pointerId);
    if (id !== selected) selectItem(id);
    e.stopImmediatePropagation();
    return;
  }
  drag = { type: state.mode === 'walk' ? 'look' : 'orbit', start, last: { x: e.clientX, y: e.clientY }, pickId: id };
  if (state.mode === 'walk') cvs.setPointerCapture(e.pointerId);
}, { capture: true });

cvs.addEventListener('pointermove', e => {
  if (!drag) return;
  const moved = Math.hypot(e.clientX - drag.start.x, e.clientY - drag.start.y);
  if (drag.type === 'item') {
    if (moved < 4 && !drag.moved) return;
    drag.moved = true;
    setNdc(e);
    const p = floorPoint();
    if (!p) return;
    const rec = itemObjs.get(drag.id).rec;
    let x = p.x + drag.off[0], z = p.z + drag.off[1];
    if (snapOn) { x = Math.round(x / 0.05) * 0.05; z = Math.round(z / 0.05) * 0.05; }
    rec.x = THREE.MathUtils.clamp(x, -0.5, 13); rec.z = THREE.MathUtils.clamp(z, -0.5, 12.5);
    placeItem(rec);
  } else if (drag.type === 'look') {
    const dx = e.clientX - drag.last.x, dy = e.clientY - drag.last.y;
    drag.last = { x: e.clientX, y: e.clientY };
    const k = isTouch ? 0.006 : 0.0045;
    walk.yaw += dx * k;
    walk.pitch = THREE.MathUtils.clamp(walk.pitch + dy * k, -1.3, 1.2);
  }
});

let lastTap = 0;
cvs.addEventListener('pointerup', e => {
  if (!drag) return;
  const d = drag; drag = null;
  const moved = Math.hypot(e.clientX - d.start.x, e.clientY - d.start.y);
  if (state.mode === 'plan') orbit.enabled = true;
  if (d.type === 'item') { if (d.moved) { updateSelection(); save(); } return; }
  if (moved > 6) return;
  setNdc(e);
  if (d.type === 'measure') { measureClick(); return; }
  if (d.pickId) { selectItem(d.pickId); return; }
  if (selected) { selectItem(null); return; }
  // double tap / double click on the floor walks there
  const now = performance.now();
  if (state.mode === 'walk' && now - lastTap < 350) {
    const hit = ray.intersectObjects(B.world.pickables, false)[0];
    if (hit && hit.object.userData.floor && !blocked(hit.point.x, hit.point.z)) { walk.x = hit.point.x; walk.z = hit.point.z; }
  }
  lastTap = now;
});
cvs.addEventListener('wheel', e => {
  if (state.mode !== 'walk') return;
  e.preventDefault();
  camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 40, 90);
  camera.updateProjectionMatrix();
}, { passive: false });

// ---------- selection ----------
let selected = null;
const selBox = new THREE.Box3Helper(new THREE.Box3(), 0xe0702c);
selBox.visible = false;
scene.add(selBox);
const selLabelEl = document.createElement('div');
selLabelEl.className = 'dimlabel';
const selLabel = new CSS2DObject(selLabelEl);
selLabel.visible = false;
scene.add(selLabel);

function selectItem(id) {
  selected = id;
  updateSelection();
  renderSelPanel();
}
function updateSelection() {
  const e = selected && itemObjs.get(selected);
  selBox.visible = !!e; selLabel.visible = !!e;
  if (!e) return;
  selBox.box.setFromObject(e.obj);
  const def = byType[e.rec.type];
  const w = e.rec.w ?? def.w, d = e.rec.d ?? def.d;
  const bad = overlapsWall(e.rec);
  selBox.material.color.set(bad ? 0xd92d20 : 0xe0702c);
  selLabelEl.classList.toggle('bad', bad);
  selLabelEl.textContent = `${Math.round(w * 100)} × ${Math.round(d * 100)} ס״מ${bad ? ' · נתקע בקיר' : ''}`;
  const c = selBox.box.getCenter(new THREE.Vector3());
  selLabel.position.set(c.x, selBox.box.max.y + 0.15, c.z);
}
function overlapsWall(rec) {
  const def = byType[rec.type];
  if (def.noCollide) return false;
  const f = footprint(rec);
  const m = 0.015;
  return B.world.colliders.some(c => f.maxX - m > c.minX && f.minX + m < c.maxX && f.maxZ - m > c.minZ && f.minZ + m < c.maxZ);
}

// ---------- measuring ----------
let measuring = false;
const measures = [];
let mStart = null;
const mDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), new THREE.MeshBasicMaterial({ color: 0xe0702c, depthTest: false }));
mDot.renderOrder = 10; mDot.visible = false; scene.add(mDot);
function measureClick() {
  const targets = [...B.world.pickables, ...itemsGroup.children];
  const hit = ray.intersectObjects(targets, true)[0];
  if (!hit) return;
  const p = hit.point.clone();
  if (!mStart) { mStart = p; mDot.position.copy(p); mDot.visible = true; hint('בחרו נקודה שנייה'); return; }
  const g = new THREE.BufferGeometry().setFromPoints([mStart, p]);
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe0702c, depthTest: false }));
  line.renderOrder = 10;
  const el = document.createElement('div');
  el.className = 'dimlabel measure';
  const dist = mStart.distanceTo(p);
  el.textContent = dist >= 1 ? `${dist.toFixed(2)} מ׳` : `${Math.round(dist * 100)} ס״מ`;
  const lab = new CSS2DObject(el);
  lab.position.copy(mStart).add(p).multiplyScalar(0.5);
  const grp = new THREE.Group(); grp.add(line, lab);
  const dots = [mStart, p].map(q => { const d = mDot.clone(); d.position.copy(q); d.visible = true; grp.add(d); return d; });
  void dots;
  scene.add(grp);
  measures.push({ grp, dist });
  mStart = null; mDot.visible = false;
  renderMeasures();
  hint('בחרו נקודה ראשונה למדידה הבאה');
}
function clearMeasures() {
  for (const m of measures) { m.grp.traverse(o => o.element?.remove()); scene.remove(m.grp); }
  measures.length = 0; mStart = null; mDot.visible = false;
  renderMeasures();
}
function setMeasuring(on) {
  measuring = on;
  mStart = null; mDot.visible = false;
  $('measureBtn').setAttribute('aria-pressed', on);
  document.body.classList.toggle('measuring', on);
  if (on) selectItem(null);
  hint(on ? 'לחצו על שתי נקודות — רצפה, קיר או רהיט' : undefined);
}

// ---------- room labels in plan view ----------
const roomLabels = [];
function buildRoomLabels() {
  for (const r of P.rooms) {
    const el = document.createElement('div');
    el.className = 'roomlabel';
    const area = r.labelOnly ? '' : `<small>${P.roomArea(r).toFixed(1)} מ״ר</small>`;
    el.innerHTML = `<b></b>${area}`;
    el.querySelector('b').textContent = r.name;
    const o = new CSS2DObject(el);
    o.position.set(r.label[0], 0.05, r.label[1]);
    o.visible = false;
    scene.add(o);
    roomLabels.push(o);
  }
}

// ---------- UI ----------
let snapOn = true;
function hint(txt) {
  const def = state.mode === 'walk'
    ? (isTouch ? 'גררו כדי להסתכל · ג׳ויסטיק כדי ללכת · הקישו פעמיים כדי לקפוץ למקום' : 'גררו כדי להסתכל · W A S D או חצים כדי ללכת · לחיצה כפולה על הרצפה כדי לקפוץ')
    : (isTouch ? 'גררו כדי לסובב · צביטה לזום · גררו רהיט כדי להזיז' : 'גררו כדי לסובב · גלגלת לזום · לחצן ימני להזזה · גררו רהיט כדי להזיז');
  $('hint').textContent = txt || def;
}
function flash(t) {
  const el = $('saved');
  el.textContent = t;
  el.classList.add('show');
  clearTimeout(flash.t);
  flash.t = setTimeout(() => el.classList.remove('show'), 1200);
}

function openPanel(name) {
  const cur = document.body.dataset.panel;
  const next = cur === name ? '' : name;
  document.body.dataset.panel = next;
  for (const b of document.querySelectorAll('[data-panel]')) b.setAttribute('aria-pressed', b.dataset.panel === next);
  if (next === 'catalog') makeThumbs();
  if (next !== 'measure' && measuring) setMeasuring(false);
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function buildUI() {
  for (const b of document.querySelectorAll('[data-setmode]')) b.onclick = () => setMode(b.dataset.setmode);
  for (const b of document.querySelectorAll('[data-panel]')) b.onclick = () => openPanel(b.dataset.panel);
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => openPanel('');
  // jump menu
  $('jumps').innerHTML = P.viewpoints.map((v, i) => `<button data-jump="${i}">${esc(v.name)}</button>`).join('');
  for (const b of $('jumps').querySelectorAll('button')) b.onclick = () => jumpTo(P.viewpoints[+b.dataset.jump]);
  // catalogue
  const cats = [...new Set(CATALOG.map(c => c.cat))];
  $('catalog').innerHTML = cats.map(cat => `
    <h3>${esc(cat)}</h3>
    <div class="cards">${CATALOG.filter(c => c.cat === cat).map(c => `
      <button class="card" data-add="${c.type}">
        <span class="thumb" data-thumb="${c.type}"></span>
        <span class="nm">${esc(c.name)}</span>
        <span class="dm">${Math.round(c.w * 100)}×${Math.round(c.d * 100)}</span>
      </button>`).join('')}</div>`).join('');
  for (const b of $('catalog').querySelectorAll('[data-add]')) b.onclick = () => addFromCatalog(b.dataset.add);
  // rooms
  const PAINTS = ['#f6f5f1', '#efe9df', '#e4ddd1', '#d6d2c8', '#c9cfc4', '#b9c4b0', '#c8d3da', '#9fb2bf', '#e3c9b8', '#c98f73', '#6f7a7f', '#3e4447'];
  const FLOORS = [['tile', 'אריחים בהירים (כמו בדירה)'], ['oak', 'פרקט עץ אלון'], ['concrete', 'אריח בטון כהה']];
  $('rooms').innerHTML = P.rooms.filter(r => !r.labelOnly && r.walls === 'paint' && !r.outdoor).map(r => `
    <section class="room" data-room="${r.id}">
      <div class="rhead"><b>${esc(r.name)}</b><small>${P.roomArea(r).toFixed(1)} מ״ר</small></div>
      <div class="swatches">${PAINTS.map(c => `<button class="sw" style="--c:${c}" data-paint="${c}" aria-label="צבע ${c}"></button>`).join('')}
        <label class="sw custom" aria-label="צבע אחר"><input type="color" data-custom value="#f6f5f1"></label></div>
      ${r.floor === 'tile' ? `<select data-floor>${FLOORS.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select>` : ''}
    </section>`).join('');
  for (const sec of $('rooms').querySelectorAll('.room')) {
    const id = sec.dataset.room;
    const setPaint = c => { state.walls[id] = c; B.setWallColor(id, c); syncControls(); save(); };
    for (const b of sec.querySelectorAll('[data-paint]')) b.onclick = () => setPaint(b.dataset.paint);
    sec.querySelector('[data-custom]').oninput = e => setPaint(e.target.value);
    const fs = sec.querySelector('[data-floor]');
    if (fs) fs.onchange = () => { state.floors[id] = fs.value; B.setFloor(id, fs.value); save(); };
  }
  $('allWhite').onclick = () => { for (const r of P.rooms) { delete state.walls[r.id]; B.setWallColor(r.id, '#f6f5f1'); } syncControls(); save(); };
  // lighting
  $('time').oninput = e => { state.time = +e.target.value; applyLighting(); };
  $('shutters').oninput = e => { state.shutters = +e.target.value; applyLighting(); };
  $('exposure').oninput = e => { state.exposure = +e.target.value; applyLighting(); };
  for (const b of document.querySelectorAll('[data-lights]')) b.onclick = () => { state.lights = b.dataset.lights; applyLighting(); syncControls(); };
  for (const b of document.querySelectorAll('[data-quality]')) b.onclick = () => { state.quality = b.dataset.quality; applyQuality(); syncControls(); };
  // measure
  $('measureBtn').onclick = () => setMeasuring(!measuring);
  $('clearMeasures').onclick = clearMeasures;
  // save
  $('resetPreset').onclick = () => confirmBox('לטעון מחדש את העיצוב המוצע? השינויים הנוכחיים יוחלפו.', () => { applyDesign(PRESET); save(); });
  $('emptyAll').onclick = () => confirmBox('לרוקן את כל הרהיטים מהדירה?', () => { clearItems(); save(); });
  $('copyCode').onclick = async () => {
    const txt = JSON.stringify(serialize());
    $('code').value = txt;
    try { await navigator.clipboard.writeText(txt); flash('הקוד הועתק'); } catch { $('code').select(); flash('סמנו והעתיקו את הקוד'); }
  };
  $('loadCode').onclick = () => {
    try { const d = JSON.parse($('code').value); applyDesign(d); save(); flash('העיצוב נטען'); } catch { flash('הקוד לא תקין'); }
  };
  $('saveSlot').onclick = () => {
    const name = $('slotName').value.trim() || `עיצוב ${slots().length + 1}`;
    const all = slots(); all.push({ name, at: new Date().toLocaleString('he-IL'), design: serialize() });
    setSlots(all); $('slotName').value = ''; renderSlots(); flash('נשמר כגרסה');
  };
  renderSlots();
  $('snap').onchange = e => { snapOn = e.target.checked; };
  $('help').onclick = showHelp;
  $('helpClose').onclick = () => { $('helpbox').hidden = true; localStorage.setItem('apt-help-seen', '1'); };
  // keyboard
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
    keys.add(e.code);
    if (selected) {
      const rec = itemObjs.get(selected)?.rec;
      if (e.key === 'Delete' || e.key === 'Backspace') { removeItem(selected); e.preventDefault(); }
      if (e.key === 'q' || e.key === 'Q' || e.key === '/') rotateSel(-15);
      if (e.key === 'e' || e.key === 'E' || e.key === 'ק') rotateSel(15);
      if (e.key === 'r' || e.key === 'R' || e.key === 'ר') rotateSel(90);
      if (e.key === 'Escape') selectItem(null);
      void rec;
    } else if (e.key === 'Escape' && measuring) setMeasuring(false);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // joystick
  const pad = $('joy'), knob = $('knob');
  let jid = null;
  pad.addEventListener('pointerdown', e => { jid = e.pointerId; pad.setPointerCapture(jid); moveJoy(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === jid) moveJoy(e); });
  const endJoy = () => { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', endJoy); pad.addEventListener('pointercancel', endJoy);
  function moveJoy(e) {
    const r = pad.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    joy.x = x; joy.y = y;
    knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  }
  syncControls();
}

function syncControls() {
  if (!$('time')) return;
  $('time').value = state.time; $('shutters').value = state.shutters; $('exposure').value = state.exposure;
  $('timeLabel').textContent = timeName(state.time);
  for (const b of document.querySelectorAll('[data-lights]')) b.setAttribute('aria-pressed', b.dataset.lights === state.lights);
  for (const b of document.querySelectorAll('[data-quality]')) b.setAttribute('aria-pressed', b.dataset.quality === state.quality);
  for (const sec of document.querySelectorAll('#rooms .room')) {
    const c = state.walls[sec.dataset.room] || '#f6f5f1';
    for (const b of sec.querySelectorAll('[data-paint]')) b.setAttribute('aria-pressed', b.dataset.paint === c);
    sec.querySelector('[data-custom]').value = c;
    const fs = sec.querySelector('[data-floor]');
    if (fs) fs.value = state.floors[sec.dataset.room] || 'tile';
  }
}

function confirmBox(msg, ok) {
  $('confirmMsg').textContent = msg;
  $('confirm').hidden = false;
  $('confirmYes').onclick = () => { $('confirm').hidden = true; ok(); };
  $('confirmNo').onclick = () => { $('confirm').hidden = true; };
}

function slots() { try { return JSON.parse(localStorage.getItem('apt-slots-v1') || '[]'); } catch { return []; } }
function setSlots(s) { try { localStorage.setItem('apt-slots-v1', JSON.stringify(s)); } catch { flash('לא ניתן לשמור בדפדפן הזה'); } }
function renderSlots() {
  const s = slots();
  $('slots').innerHTML = s.length ? s.map((x, i) => `<li><span><b>${esc(x.name)}</b><small>${esc(x.at)}</small></span>
    <button data-load="${i}">טען</button><button class="ghost" data-del="${i}" aria-label="מחק">✕</button></li>`).join('') : '<li class="empty">עוד לא נשמרו גרסאות</li>';
  for (const b of $('slots').querySelectorAll('[data-load]')) b.onclick = () => { applyDesign(slots()[+b.dataset.load].design); save(); flash('הגרסה נטענה'); };
  for (const b of $('slots').querySelectorAll('[data-del]')) b.onclick = () => { const a = slots(); a.splice(+b.dataset.del, 1); setSlots(a); renderSlots(); };
}

function renderMeasures() {
  $('mlist').innerHTML = measures.length
    ? measures.map((m, i) => `<li>מדידה ${i + 1}: <b>${m.dist >= 1 ? m.dist.toFixed(2) + ' מ׳' : Math.round(m.dist * 100) + ' ס״מ'}</b></li>`).join('')
    : '<li class="empty">עוד אין מדידות</li>';
}

function showHelp() { $('helpbox').hidden = false; }

function addFromCatalog(type) {
  const def = byType[type];
  let x, z;
  if (state.mode === 'walk') {
    const dist = Math.max(1.2, def.d / 2 + 1.0);
    x = walk.x - Math.sin(walk.yaw) * dist; z = walk.z - Math.cos(walk.yaw) * dist;
  } else { x = orbit.target.x; z = orbit.target.z; }
  const rot = state.mode === 'walk' ? Math.round(THREE.MathUtils.radToDeg(walk.yaw) / 15) * 15 : 0;
  addItem({ type, x, z, rot, color: def.color }, { select: true });
  save();
  if (isTouch) openPanel('');
}

function rotateSel(deg) {
  const e = itemObjs.get(selected); if (!e) return;
  e.rec.rot = (((e.rec.rot || 0) + deg) % 360 + 360) % 360;
  placeItem(e.rec); updateSelection(); save();
}

function renderSelPanel() {
  const el = $('sel');
  const e = selected && itemObjs.get(selected);
  el.hidden = !e;
  if (!e) return;
  const def = byType[e.rec.type];
  const pal = def.palette === 'fabric' ? FABRICS : def.palette === 'wood' ? WOODS : def.palette === 'rug' ? ['#ffffff', '#e8e0d0', '#c9c2b6', '#9aa59b'] : [];
  const w = Math.round((e.rec.w ?? def.w) * 100), d = Math.round((e.rec.d ?? def.d) * 100);
  el.innerHTML = `
    <div class="selhead"><b>${esc(def.name)}</b><button class="ghost" id="selClose" aria-label="סגור">✕</button></div>
    ${def.resize ? `<div class="dims"><label>רוחב <input id="selW" type="number" inputmode="numeric" min="20" max="600" value="${w}"> ס״מ</label>
      <label>עומק <input id="selD" type="number" inputmode="numeric" min="5" max="400" value="${d}"> ס״מ</label></div>` : `<div class="dims muted">${w} × ${d} ס״מ</div>`}
    ${pal.length ? `<div class="swatches">${pal.map(c => `<button class="sw" style="--c:${SWATCH[c] || c}" data-col="${c}" aria-pressed="${c === (e.rec.color ?? def.color)}" aria-label="צבע"></button>`).join('')}
      <label class="sw custom" aria-label="צבע אחר"><input type="color" id="selCol" value="${e.rec.color ?? def.color}"></label></div>` : ''}
    <div class="acts">
      <button id="rotL" aria-label="סובב שמאלה">↺ 15°</button>
      <button id="rot90">סובב 90°</button>
      <button id="rotR" aria-label="סובב ימינה">↻ 15°</button>
      <button id="dup">שכפל</button>
      <button id="del" class="danger">מחק</button>
    </div>`;
  $('selClose').onclick = () => selectItem(null);
  $('rotL').onclick = () => rotateSel(15);
  $('rotR').onclick = () => rotateSel(-15);
  $('rot90').onclick = () => rotateSel(90);
  $('del').onclick = () => removeItem(selected);
  $('dup').onclick = () => {
    const r = { ...e.rec, id: undefined, x: e.rec.x + 0.4, z: e.rec.z + 0.4 };
    delete r.id;
    addItem(r, { select: true }); save();
  };
  const setCol = c => { e.rec.color = c; refreshItem(e.rec.id); renderSelPanel(); save(); };
  for (const b of el.querySelectorAll('[data-col]')) b.onclick = () => setCol(b.dataset.col);
  $('selCol') && ($('selCol').onchange = ev => setCol(ev.target.value));
  const setDim = () => {
    const nw = THREE.MathUtils.clamp(+$('selW').value || w, 20, 600) / 100, nd = THREE.MathUtils.clamp(+$('selD').value || d, 5, 400) / 100;
    e.rec.w = nw; e.rec.d = nd; refreshItem(e.rec.id); save();
  };
  if (def.resize) { $('selW').onchange = setDim; $('selD').onchange = setDim; }
}

// ---------- catalogue thumbnails (rendered once with a small offscreen renderer) ----------
let thumbsDone = false;
async function makeThumbs() {
  if (thumbsDone) return;
  thumbsDone = true;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(160, 120); r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.2;
  const s = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const dl = new THREE.DirectionalLight('#ffffff', 2); dl.position.set(3, 5, 4); s.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.05, 50);
  for (const def of CATALOG) {
    const o = buildItem({ type: def.type });
    s.add(o);
    const bb = new THREE.Box3().setFromObject(o);
    const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const rad = Math.max(size.x, size.y * 1.2, size.z) * 1.05;
    cam.position.set(c.x + rad * 1.3, c.y + rad * 0.9, c.z + rad * 1.9);
    cam.lookAt(c);
    r.render(s, cam);
    const url = r.domElement.toDataURL('image/png');
    const span = document.querySelector(`[data-thumb="${def.type}"]`);
    if (span) span.style.backgroundImage = `url(${url})`;
    s.remove(o); disposeObj(o);
    await nextFrame();
  }
  pm.dispose(); r.dispose();
}

// ---------- loop ----------
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  labels.setSize(w, h);
  if (composer) {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
}
addEventListener('resize', resize);

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  if (state.mode === 'walk') updateWalk(dt);
  else orbit.update();
  if (state.quality === 'low' || !composer) renderer.render(scene, camera);
  else composer.render(dt);
  labels.render(scene, camera);
}

// ---------- start ----------
const hot = window.claude?.hot;
const start = data => boot(data?.design).catch(err => {
  console.error(err);
  progress('משהו השתבש בטעינה: ' + err.message, 100);
});
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
window.__apt = { state, scene, camera, renderer, setMode, jumpTo, walk, applyLighting, B, itemObjs, selectItem, openPanel, serialize };
