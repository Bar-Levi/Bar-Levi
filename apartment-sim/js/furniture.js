// Furniture catalogue. Every piece is built in code at real size (metres) so it can be resized.
// Local origin: centre of the footprint on the floor, front facing +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { H } from './plan.js';

const shared = {};
function mats() {
  if (shared.ready) return shared;
  shared.ready = true;
  shared.oak = new THREE.MeshStandardMaterial({ map: T.woodGrain([186, 146, 102], 3, 'oakF'), roughness: 0.55 });
  shared.darkMetal = new THREE.MeshStandardMaterial({ color: '#232427', roughness: 0.4, metalness: 0.6 });
  shared.brass = new THREE.MeshStandardMaterial({ color: '#b89660', roughness: 0.3, metalness: 0.9 });
  shared.white = new THREE.MeshStandardMaterial({ color: '#f3f2ee', roughness: 0.4 });
  shared.black = new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.18, metalness: 0.2 });
  shared.screen = new THREE.MeshStandardMaterial({ color: '#0b0d10', roughness: 0.08, metalness: 0.3 });
  shared.linen = new THREE.MeshStandardMaterial({ color: '#f4f2ee', map: T.fabric(3, 'lin'), roughness: 0.9 });
  shared.pillow = new THREE.MeshStandardMaterial({ color: '#ebe7df', map: T.fabric(4, 'pil'), roughness: 0.95 });
  shared.ceramic = new THREE.MeshStandardMaterial({ color: '#d9d2c5', roughness: 0.6 });
  shared.leaf = new THREE.MeshStandardMaterial({ color: '#4f6b3a', roughness: 0.8, side: THREE.DoubleSide });
  shared.leaf2 = new THREE.MeshStandardMaterial({ color: '#6b8748', roughness: 0.8, side: THREE.DoubleSide });
  shared.soil = new THREE.MeshStandardMaterial({ color: '#3b2f25', roughness: 1 });
  shared.shade = new THREE.MeshStandardMaterial({ color: '#f1e9dc', roughness: 0.9, emissive: '#ffd9a0', emissiveIntensity: 0, side: THREE.DoubleSide });
  shared.teak = new THREE.MeshStandardMaterial({ map: T.woodGrain([150, 108, 70], 8, 'teak'), roughness: 0.65 });
  shared.books = ['#8b3a3a', '#2f4858', '#c9a227', '#33658a', '#86bbd8', '#d6d1c4', '#3d3d3d', '#6b8f71', '#a26769'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  return shared;
}

export const FABRICS = ['#e3ddd2', '#bdb6aa', '#8c877e', '#4d5359', '#2f3e46', '#5f6f52', '#a8714a', '#c8a39e', '#e7c873', '#33302c'];
export const WOODS = ['#ffffff', '#e8d6bd', '#9c7a5e', '#f4f3ef', '#2c2c2c'];
// how each wood tint is shown on its swatch
export const SWATCH = { '#ffffff': '#c9a27a', '#e8d6bd': '#dcc3a0', '#9c7a5e': '#7a5a42' };

function fabricMat(color) {
  return new THREE.MeshStandardMaterial({ color, map: T.fabric(1, 'sofa'), roughness: 0.92 });
}
function woodMat(color) {
  const m = mats();
  if (color === '#f4f3ef') return new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
  if (color === '#2c2c2c') return new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  const w = m.oak.clone(); w.color.set(color); return w;
}

function rb(w, h, d, r, mat, segs = 3) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segs, Math.max(0.001, r)), mat);
}
function bx(w, h, d, mat) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); }
function cyl(r0, r1, h, mat, seg = 20) { return new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); }
function at(g, mesh, x, y, z, ry = 0) { mesh.position.set(x, y, z); mesh.rotation.y = ry; g.add(mesh); return mesh; }
function legs(g, w, d, h, r, mat, inset = 0.05) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(g, cyl(r, r * 0.8, h, mat, 12), sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset));
}

// ---------- builders ----------
function sofa(p, { chaise = false, seats } = {}) {
  const m = mats(), g = new THREE.Group();
  const f = fabricMat(p.color);
  const { w, d } = p, h = p.h ?? 0.82;
  const legH = 0.12, baseH = 0.24, armW = 0.17, backD = 0.2;
  const mainD = chaise ? 0.95 : d;
  const mz = chaise ? -d / 2 + mainD / 2 : 0;
  at(g, rb(w, baseH, mainD, 0.03, f), 0, legH + baseH / 2, mz);
  at(g, rb(w, h - legH - baseH + 0.02, backD, 0.05, f), 0, legH + baseH + (h - legH - baseH) / 2, mz - mainD / 2 + backD / 2);
  const arms = chaise ? [1] : [-1, 1];
  for (const s of arms) at(g, rb(armW, 0.62 - legH, mainD, 0.05, f), s * (w / 2 - armW / 2), legH + (0.62 - legH) / 2, mz);
  const inner = w - armW * arms.length;
  const x0 = chaise ? -w / 2 : -w / 2 + armW;
  const n = seats ?? Math.max(1, Math.round(inner / 0.72));
  const cw = inner / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + cw * (i + 0.5);
    at(g, rb(cw - 0.012, 0.15, mainD - backD - 0.03, 0.05, f), cx, legH + baseH + 0.075, mz + backD / 2 + 0.01);
    const bc = at(g, rb(cw - 0.02, 0.4, 0.17, 0.07, f), cx, legH + baseH + 0.15 + 0.2, mz - mainD / 2 + backD + 0.07);
    bc.rotation.x = -0.12;
  }
  if (chaise) {
    const cd = d - mainD;
    at(g, rb(0.95, baseH, cd + 0.02, 0.03, f), -w / 2 + 0.475, legH + baseH / 2, d / 2 - cd / 2);
    at(g, rb(0.93, 0.15, cd, 0.05, f), -w / 2 + 0.475, legH + baseH + 0.075, d / 2 - cd / 2);
  }
  // throw pillows
  const pil = new THREE.MeshStandardMaterial({ color: p.accent ?? '#d8cdb8', map: T.fabric(2, 'thr'), roughness: 0.95 });
  for (const s of [-1, 1]) {
    const pp = at(g, rb(0.42, 0.4, 0.13, 0.06, pil), s * (inner / 2 - 0.3) + (chaise ? -armW / 2 : 0), legH + baseH + 0.36, mz - mainD / 2 + backD + 0.2);
    pp.rotation.z = s * 0.12; pp.rotation.x = -0.2;
  }
  const lw = chaise ? w : w;
  for (const [x, z] of [[-lw / 2 + 0.06, -d / 2 + 0.06], [lw / 2 - 0.06, -d / 2 + 0.06], [-lw / 2 + 0.06, d / 2 - 0.06], [lw / 2 - 0.06, (chaise ? mz + mainD / 2 : d / 2) - 0.06]])
    at(g, cyl(0.02, 0.015, legH, m.darkMetal, 10), x, legH / 2, z);
  return g;
}

function coffeeTable(p) {
  const m = mats(), g = new THREE.Group();
  const top = woodMat(p.color);
  at(g, rb(p.w, 0.04, p.d, 0.015, top), 0, p.h - 0.02, 0);
  at(g, rb(p.w - 0.1, 0.02, p.d - 0.1, 0.01, top), 0, 0.14, 0);
  legs(g, p.w, p.d, p.h - 0.04, 0.015, m.darkMetal, 0.06);
  // decor: book stack + bowl
  at(g, bx(0.24, 0.04, 0.18, m.books[1]), -p.w * 0.2, p.h + 0.02, 0);
  at(g, bx(0.22, 0.03, 0.16, m.books[5]), -p.w * 0.2, p.h + 0.055, 0, 0.2);
  const bowl = at(g, new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m.ceramic), p.w * 0.2, p.h + 0.08, 0);
  bowl.scale.y = 0.6;
  return g;
}

function sideTable(p) {
  const m = mats(), g = new THREE.Group();
  at(g, cyl(p.w / 2, p.w / 2, 0.03, woodMat(p.color), 32), 0, p.h - 0.015, 0);
  at(g, cyl(0.02, 0.02, p.h - 0.03, m.darkMetal), 0, (p.h - 0.03) / 2, 0);
  at(g, cyl(p.w * 0.35, p.w * 0.35, 0.02, m.darkMetal, 24), 0, 0.01, 0);
  return g;
}

function tvUnit(p, { tv = true } = {}) {
  const m = mats(), g = new THREE.Group();
  const body = woodMat(p.color);
  at(g, bx(p.w, p.h - 0.08, p.d, body), 0, 0.08 + (p.h - 0.08) / 2, 0);
  const n = Math.max(2, Math.round(p.w / 0.6));
  for (let i = 1; i < n; i++) at(g, bx(0.004, p.h - 0.12, 0.004, m.black), -p.w / 2 + (p.w / n) * i, 0.08 + (p.h - 0.08) / 2, p.d / 2);
  legs(g, p.w, p.d, 0.08, 0.015, m.darkMetal, 0.08);
  if (tv) {
    const tw = Math.min(1.45, p.w * 0.85), th = tw * 0.575;
    at(g, bx(tw, th, 0.03, m.black), 0, p.h + 0.08 + th / 2, -p.d / 2 + 0.1);
    at(g, bx(tw - 0.02, th - 0.02, 0.002, m.screen), 0, p.h + 0.08 + th / 2, -p.d / 2 + 0.116);
    at(g, bx(0.3, 0.012, 0.2, m.darkMetal), 0, p.h + 0.006, -p.d / 2 + 0.12);
    at(g, bx(0.06, 0.09, 0.03, m.darkMetal), 0, p.h + 0.05, -p.d / 2 + 0.08);
  }
  // decor
  const vase = at(g, cyl(0.05, 0.07, 0.25, m.ceramic, 20), p.w / 2 - 0.2, p.h + 0.125, 0);
  void vase;
  return g;
}

function rug(p) {
  const g = new THREE.Group();
  const tex = T.rugPattern(p.style ?? 0);
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: p.color, roughness: 1 });
  const r = at(g, rb(p.w, 0.012, p.d, 0.004, mat, 1), 0, 0.006, 0);
  r.userData.noShadow = true;
  return g;
}

function floorLamp(p) {
  const m = mats(), g = new THREE.Group();
  at(g, cyl(0.15, 0.16, 0.025, m.darkMetal, 28), 0, 0.012, 0);
  at(g, cyl(0.012, 0.012, p.h - 0.3, m.darkMetal), 0, (p.h - 0.3) / 2, 0);
  const shade = at(g, cyl(0.16, 0.22, 0.3, m.shade, 32), 0, p.h - 0.15, 0);
  shade.userData.glow = true;
  g.userData.lampAt = [0, p.h - 0.2, 0];
  return g;
}

function tableLamp(g, x, y, z) {
  const m = mats();
  at(g, cyl(0.06, 0.08, 0.22, m.ceramic, 20), x, y + 0.11, z);
  const s = at(g, cyl(0.1, 0.13, 0.18, m.shade, 28), x, y + 0.31, z);
  s.userData.glow = true;
}

function plant(p) {
  const m = mats(), g = new THREE.Group();
  const potH = Math.min(0.45, p.h * 0.3);
  at(g, cyl(p.w * 0.32, p.w * 0.25, potH, new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.7 }), 28), 0, potH / 2, 0);
  at(g, cyl(p.w * 0.3, p.w * 0.3, 0.02, m.soil, 24), 0, potH - 0.02, 0);
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const leafG = new THREE.SphereGeometry(1, 10, 8);
  const stems = Math.round(10 + p.h * 8);
  for (let i = 0; i < stems; i++) {
    const a = rnd() * Math.PI * 2, tilt = 0.15 + rnd() * 0.55;
    const len = (p.h - potH) * (0.55 + rnd() * 0.45);
    const tip = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a)).multiplyScalar(len);
    const stem = cyl(0.006, 0.008, len, m.leaf, 5);
    stem.position.set(tip.x / 2, potH + tip.y / 2, tip.z / 2);
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().normalize());
    g.add(stem);
    const leaf = new THREE.Mesh(leafG, rnd() > 0.5 ? m.leaf : m.leaf2);
    leaf.scale.set(0.05 + p.w * 0.12, 0.012, 0.12 + p.w * 0.12);
    leaf.position.set(tip.x, potH + tip.y, tip.z);
    leaf.rotation.set(rnd() - 0.5, a, (rnd() - 0.5) * 0.8);
    g.add(leaf);
  }
  return g;
}

function bookshelf(p) {
  const m = mats(), g = new THREE.Group();
  const wm = woodMat(p.color), t = 0.025;
  at(g, bx(t, p.h, p.d, wm), -p.w / 2 + t / 2, p.h / 2, 0);
  at(g, bx(t, p.h, p.d, wm), p.w / 2 - t / 2, p.h / 2, 0);
  at(g, bx(p.w, 0.01, p.d, wm), 0, p.h / 2, -p.d / 2 + 0.005).rotation.x = Math.PI / 2;
  const shelves = Math.max(3, Math.round(p.h / 0.36));
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i <= shelves; i++) {
    const y = (p.h - t) * (i / shelves) + t / 2;
    at(g, bx(p.w - 2 * t, t, p.d, wm), 0, y, 0);
    if (i === shelves) break;
    let x = -p.w / 2 + t + 0.02;
    while (x < p.w / 2 - t - 0.06) {
      if (rnd() < 0.15) { x += 0.08 + rnd() * 0.1; continue; }
      const bw = 0.02 + rnd() * 0.035, bh = 0.18 + rnd() * 0.1;
      at(g, bx(bw, bh, p.d * 0.75, m.books[(rnd() * m.books.length) | 0]), x + bw / 2, y + t / 2 + bh / 2, 0.01);
      x += bw + 0.002;
    }
  }
  return g;
}

function diningTable(p) {
  const m = mats(), g = new THREE.Group();
  const top = woodMat(p.color);
  at(g, rb(p.w, 0.04, p.d, 0.012, top), 0, p.h - 0.02, 0);
  for (const sx of [-1, 1]) {
    // trestle legs
    at(g, bx(0.06, p.h - 0.04, p.d - 0.2, m.darkMetal), sx * (p.w / 2 - 0.2), (p.h - 0.04) / 2, 0).scale.z = 1;
  }
  at(g, cyl(0.07, 0.05, 0.12, m.ceramic, 24), 0, p.h + 0.06, 0);
  return g;
}

function chair(p, { metal = false } = {}) {
  const m = mats(), g = new THREE.Group();
  const seatMat = metal ? m.teak : fabricMat(p.color);
  const legMat = metal ? m.darkMetal : woodMat('#c9a27a');
  at(g, rb(p.w, 0.06, p.d - 0.04, 0.02, seatMat), 0, 0.46, 0.02);
  legs(g, p.w, p.d, 0.44, 0.015, legMat, 0.04);
  const back = at(g, rb(p.w, 0.36, 0.04, 0.015, seatMat), 0, 0.46 + 0.22, -p.d / 2 + 0.03);
  back.rotation.x = -0.1;
  for (const sx of [-1, 1]) at(g, cyl(0.012, 0.012, 0.4, legMat, 8), sx * (p.w / 2 - 0.04), 0.66, -p.d / 2 + 0.03);
  return g;
}

function bed(p) {
  const m = mats(), g = new THREE.Group();
  const f = fabricMat(p.color);
  const { w, d } = p, frame = 0.06;
  at(g, rb(w, 0.28, d, 0.03, f), 0, 0.06 + 0.14, 0);
  at(g, rb(w + 0.04, 1.1, 0.1, 0.04, f), 0, 0.55, -d / 2 + 0.05);
  const mw = w - frame * 2, md = d - 0.16;
  at(g, rb(mw, 0.22, md, 0.05, m.linen), 0, 0.34 + 0.11, 0.05);
  // duvet folded back near the foot
  const duvet = new THREE.MeshStandardMaterial({ color: p.accent ?? '#e9e4da', map: T.fabric(5, 'duv'), roughness: 0.95 });
  at(g, rb(mw + 0.04, 0.08, md * 0.62, 0.04, duvet), 0, 0.59, d / 2 - md * 0.31 - 0.02);
  at(g, rb(mw + 0.06, 0.1, 0.3, 0.05, duvet), 0, 0.62, d / 2 - md * 0.62 - 0.02);
  const pillows = mw > 1.2 ? [-mw / 4, mw / 4] : [0];
  for (const x of pillows) {
    const pp = at(g, rb(Math.min(0.62, mw / pillows.length - 0.06), 0.14, 0.42, 0.07, m.pillow), x, 0.62, -d / 2 + 0.36);
    pp.rotation.x = -0.25;
  }
  legs(g, w, d, 0.06, 0.02, m.darkMetal, 0.08);
  return g;
}

function nightstand(p, { lamp = true } = {}) {
  const m = mats(), g = new THREE.Group();
  const wm = woodMat(p.color);
  at(g, rb(p.w, p.h - 0.12, p.d, 0.01, wm), 0, 0.12 + (p.h - 0.12) / 2, 0);
  at(g, bx(p.w - 0.04, 0.004, 0.004, m.black), 0, 0.12 + (p.h - 0.12) * 0.55, p.d / 2);
  legs(g, p.w, p.d, 0.12, 0.012, m.darkMetal, 0.04);
  if (lamp) tableLamp(g, 0, p.h, -0.02);
  return g;
}

function wardrobe(p) {
  const m = mats(), g = new THREE.Group();
  const wm = woodMat(p.color);
  at(g, bx(p.w, p.h - 0.06, p.d, wm), 0, 0.06 + (p.h - 0.06) / 2, 0);
  at(g, bx(p.w - 0.02, 0.06, p.d - 0.04, m.black), 0, 0.03, -0.01);
  const n = Math.max(2, Math.round(p.w / 0.5));
  for (let i = 1; i < n; i++) at(g, bx(0.003, p.h - 0.08, 0.003, m.black), -p.w / 2 + (p.w / n) * i, 0.06 + (p.h - 0.06) / 2, p.d / 2);
  for (let i = 0; i < n; i++) {
    const x = -p.w / 2 + (p.w / n) * (i + (i % 2 ? 0.12 : 0.88));
    at(g, bx(0.015, 0.3, 0.025, m.darkMetal), x, 1.05, p.d / 2 + 0.012);
  }
  return g;
}

function dresser(p) {
  const m = mats(), g = new THREE.Group();
  const wm = woodMat(p.color);
  at(g, rb(p.w, p.h - 0.1, p.d, 0.01, wm), 0, 0.1 + (p.h - 0.1) / 2, 0);
  for (let i = 1; i < 3; i++) at(g, bx(p.w - 0.02, 0.003, 0.003, m.black), 0, 0.1 + (p.h - 0.1) * i / 3, p.d / 2);
  for (let i = 0; i < 3; i++) at(g, bx(0.18, 0.012, 0.02, m.brass), 0, 0.1 + (p.h - 0.1) * (i + 0.5) / 3, p.d / 2 + 0.01);
  legs(g, p.w, p.d, 0.1, 0.015, m.darkMetal, 0.05);
  tableLamp(g, -p.w / 2 + 0.2, p.h, 0);
  return g;
}

function desk(p) {
  const m = mats(), g = new THREE.Group();
  const wm = woodMat(p.color);
  at(g, rb(p.w, 0.03, p.d, 0.008, wm), 0, p.h - 0.015, 0);
  for (const sx of [-1, 1]) {
    at(g, bx(0.04, p.h - 0.03, 0.04, m.darkMetal), sx * (p.w / 2 - 0.05), (p.h - 0.03) / 2, p.d / 2 - 0.05);
    at(g, bx(0.04, p.h - 0.03, 0.04, m.darkMetal), sx * (p.w / 2 - 0.05), (p.h - 0.03) / 2, -p.d / 2 + 0.05);
  }
  // monitor + laptop
  at(g, bx(0.6, 0.36, 0.02, m.black), 0, p.h + 0.3, -p.d / 2 + 0.12);
  at(g, bx(0.04, 0.14, 0.04, m.darkMetal), 0, p.h + 0.07, -p.d / 2 + 0.1);
  at(g, bx(0.2, 0.01, 0.16, m.darkMetal), 0, p.h + 0.005, -p.d / 2 + 0.1);
  at(g, bx(0.42, 0.012, 0.14, m.white), 0, p.h + 0.006, 0.05);
  return g;
}

function officeChair(p) {
  const m = mats(), g = new THREE.Group();
  const f = fabricMat(p.color);
  at(g, rb(0.5, 0.08, 0.48, 0.03, f), 0, 0.48, 0);
  const back = at(g, rb(0.46, 0.55, 0.06, 0.03, f), 0, 0.82, -0.22);
  back.rotation.x = -0.08;
  at(g, cyl(0.025, 0.025, 0.36, m.darkMetal, 10), 0, 0.28, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = at(g, bx(0.3, 0.025, 0.04, m.darkMetal), Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
    spoke.rotation.y = -a;
    at(g, new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), m.black), Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29);
  }
  return g;
}

function lounger(p) {
  const m = mats(), g = new THREE.Group();
  at(g, bx(p.w, 0.06, p.d, m.teak), 0, 0.3, 0);
  legs(g, p.w, p.d, 0.3, 0.02, m.darkMetal, 0.06);
  at(g, rb(p.w - 0.04, 0.08, p.d * 0.65, 0.03, fabricMat(p.color)), 0, 0.37, p.d * 0.17);
  const back = at(g, rb(p.w - 0.04, 0.08, p.d * 0.35, 0.03, fabricMat(p.color)), 0, 0.55, -p.d * 0.28);
  back.rotation.x = 0.75;
  return g;
}

function outdoorTable(p) {
  const m = mats(), g = new THREE.Group();
  const n = Math.round(p.w / 0.1);
  for (let i = 0; i < n; i++) at(g, bx(p.w / n - 0.012, 0.03, p.d, m.teak), -p.w / 2 + (p.w / n) * (i + 0.5), p.h - 0.015, 0);
  legs(g, p.w, p.d, p.h - 0.03, 0.025, m.darkMetal, 0.08);
  return g;
}

function pendant(p) {
  const m = mats(), g = new THREE.Group();
  const y = 1.55;
  at(g, cyl(0.004, 0.004, H - y - 0.2, m.black, 6), 0, y + 0.2 + (H - y - 0.2) / 2, 0);
  at(g, cyl(0.06, 0.06, 0.02, m.black, 16), 0, H - 0.01, 0);
  const s = at(g, new THREE.Mesh(new THREE.SphereGeometry(p.w / 2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })), 0, y + 0.02, 0);
  s.userData.noShadow = true;
  const bulb = at(g, new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10), m.shade), 0, y + 0.04, 0);
  bulb.userData.glow = true;
  g.userData.lampAt = [0, y - 0.05, 0];
  return g;
}

function curtain(p) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: p.color, map: T.fabric(6, 'cur'), roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.93 });
  const geo = new THREE.PlaneGeometry(p.w, p.h - 0.06, Math.round(p.w * 30), 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 22) * 0.035);
  geo.computeVertexNormals();
  const c = at(g, new THREE.Mesh(geo, mat), 0, (p.h - 0.06) / 2 + 0.01, 0);
  c.castShadow = true;
  at(g, cyl(0.012, 0.012, p.w + 0.2, mats().darkMetal, 8), 0, p.h - 0.03, -0.02).rotation.z = Math.PI / 2;
  return g;
}

function crib(p) {
  const m = mats(), g = new THREE.Group();
  const wm = woodMat(p.color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(g, bx(0.04, p.h, 0.04, wm), sx * (p.w / 2 - 0.02), p.h / 2, sz * (p.d / 2 - 0.02));
  at(g, bx(p.w - 0.06, 0.12, p.d - 0.06, m.linen), 0, 0.35, 0);
  for (const sz of [-1, 1]) {
    at(g, bx(p.w, 0.03, 0.03, wm), 0, p.h - 0.015, sz * (p.d / 2 - 0.02));
    for (let i = 1; i < 14; i++) at(g, cyl(0.008, 0.008, p.h - 0.35, wm, 6), -p.w / 2 + (p.w / 14) * i, 0.3 + (p.h - 0.35) / 2, sz * (p.d / 2 - 0.02));
  }
  for (const sx of [-1, 1]) at(g, bx(0.03, p.h - 0.2, p.d, wm), sx * (p.w / 2 - 0.02), 0.2 + (p.h - 0.2) / 2, 0);
  return g;
}

function piano(p) {
  const m = mats(), g = new THREE.Group();
  at(g, bx(p.w, p.h, p.d * 0.45, m.black), 0, p.h / 2, -p.d * 0.27);
  at(g, bx(p.w, 0.05, p.d * 0.55, m.black), 0, 0.72, p.d * 0.2);
  at(g, bx(p.w - 0.08, 0.02, 0.15, m.white), 0, 0.755, p.d * 0.3);
  return g;
}

// ---------- catalogue ----------
// w/d/h in metres. resizable: which of w/d can be edited.
export const CATALOG = [
  { type: 'sofa3', name: 'ספה תלת', cat: 'סלון', w: 2.2, d: 0.95, h: 0.82, color: '#bdb6aa', palette: 'fabric', resize: true, build: p => sofa(p) },
  { type: 'sofaL', name: 'ספה פינתית', cat: 'סלון', w: 2.8, d: 1.7, h: 0.82, color: '#8c877e', palette: 'fabric', resize: true, build: p => sofa(p, { chaise: true }) },
  { type: 'loveseat', name: 'ספה דו', cat: 'סלון', w: 1.6, d: 0.9, h: 0.82, color: '#5f6f52', palette: 'fabric', resize: true, build: p => sofa(p) },
  { type: 'armchair', name: 'כורסה', cat: 'סלון', w: 0.82, d: 0.85, h: 0.8, color: '#a8714a', palette: 'fabric', resize: true, build: p => sofa(p, { seats: 1 }) },
  { type: 'coffee', name: 'שולחן סלון', cat: 'סלון', w: 1.2, d: 0.6, h: 0.4, color: '#ffffff', palette: 'wood', resize: true, build: coffeeTable },
  { type: 'side', name: 'שולחן צד', cat: 'סלון', w: 0.5, d: 0.5, h: 0.52, color: '#ffffff', palette: 'wood', build: sideTable },
  { type: 'tvunit', name: 'מזנון + טלוויזיה', cat: 'סלון', w: 1.8, d: 0.42, h: 0.48, color: '#f4f3ef', palette: 'wood', resize: true, build: p => tvUnit(p) },
  { type: 'sideboard', name: 'מזנון', cat: 'סלון', w: 1.6, d: 0.45, h: 0.75, color: '#ffffff', palette: 'wood', resize: true, build: p => tvUnit(p, { tv: false }) },
  { type: 'shelf', name: 'ספרייה', cat: 'סלון', w: 0.9, d: 0.32, h: 1.9, color: '#ffffff', palette: 'wood', resize: true, build: bookshelf },
  { type: 'rug', name: 'שטיח', cat: 'סלון', w: 2.4, d: 1.7, h: 0.012, color: '#ffffff', palette: 'rug', resize: true, floorItem: true, build: rug },
  { type: 'piano', name: 'פסנתר', cat: 'סלון', w: 1.45, d: 0.6, h: 1.2, color: '#141516', build: piano },
  { type: 'dining', name: 'שולחן אוכל', cat: 'פינת אוכל', w: 1.8, d: 0.9, h: 0.75, color: '#ffffff', palette: 'wood', resize: true, build: diningTable },
  { type: 'chair', name: 'כיסא', cat: 'פינת אוכל', w: 0.46, d: 0.52, h: 0.85, color: '#e3ddd2', palette: 'fabric', build: p => chair(p) },
  { type: 'pendant', name: 'מנורה תלויה', cat: 'פינת אוכל', w: 0.45, d: 0.45, h: 1.1, color: '#2b2b2b', palette: 'wood', build: pendant, noCollide: true },
  { type: 'bed160', name: 'מיטה זוגית', cat: 'שינה', w: 1.72, d: 2.12, h: 1.1, color: '#bdb6aa', palette: 'fabric', resize: true, build: bed },
  { type: 'bed90', name: 'מיטת יחיד', cat: 'שינה', w: 1.0, d: 2.05, h: 1.0, color: '#4d5359', palette: 'fabric', resize: true, build: bed },
  { type: 'crib', name: 'מיטת תינוק', cat: 'שינה', w: 0.7, d: 1.3, h: 0.95, color: '#f4f3ef', palette: 'wood', build: crib },
  { type: 'night', name: 'שידת לילה', cat: 'שינה', w: 0.5, d: 0.4, h: 0.5, color: '#ffffff', palette: 'wood', build: p => nightstand(p) },
  { type: 'wardrobe', name: 'ארון בגדים', cat: 'שינה', w: 2.0, d: 0.6, h: 2.4, color: '#f4f3ef', palette: 'wood', resize: true, build: wardrobe },
  { type: 'dresser', name: 'קומודה', cat: 'שינה', w: 1.2, d: 0.5, h: 0.8, color: '#ffffff', palette: 'wood', resize: true, build: dresser },
  { type: 'desk', name: 'שולחן עבודה', cat: 'עבודה', w: 1.4, d: 0.65, h: 0.75, color: '#ffffff', palette: 'wood', resize: true, build: desk },
  { type: 'ochair', name: 'כיסא משרדי', cat: 'עבודה', w: 0.62, d: 0.62, h: 1.1, color: '#33302c', palette: 'fabric', build: officeChair },
  { type: 'otable', name: 'שולחן מרפסת', cat: 'מרפסת', w: 1.6, d: 0.9, h: 0.74, color: '#8a6a52', resize: true, build: outdoorTable },
  { type: 'ochair2', name: 'כיסא מרפסת', cat: 'מרפסת', w: 0.5, d: 0.55, h: 0.85, color: '#8a6a52', build: p => chair(p, { metal: true }) },
  { type: 'lounger', name: 'מיטת שיזוף', cat: 'מרפסת', w: 0.7, d: 1.95, h: 0.6, color: '#e3ddd2', palette: 'fabric', build: lounger },
  { type: 'osofa', name: 'ספת גינה', cat: 'מרפסת', w: 1.9, d: 0.85, h: 0.75, color: '#bdb6aa', palette: 'fabric', resize: true, build: p => sofa(p) },
  { type: 'plant', name: 'עציץ גדול', cat: 'אווירה', w: 0.55, d: 0.55, h: 1.5, color: '#d9d2c5', build: plant },
  { type: 'plantS', name: 'עציץ קטן', cat: 'אווירה', w: 0.35, d: 0.35, h: 0.7, color: '#3b3b3b', build: plant },
  { type: 'lamp', name: 'מנורת רצפה', cat: 'אווירה', w: 0.44, d: 0.44, h: 1.6, color: '#232427', build: floorLamp },
  { type: 'curtain', name: 'וילון', cat: 'אווירה', w: 2.2, d: 0.08, h: 2.6, color: '#f1ece2', palette: 'fabric', resize: true, build: curtain, noCollide: true },
];

export const byType = Object.fromEntries(CATALOG.map(c => [c.type, c]));

export function buildItem(rec) {
  const def = byType[rec.type];
  const p = { w: rec.w ?? def.w, d: rec.d ?? def.d, h: def.h, color: rec.color ?? def.color, accent: rec.accent, style: rec.style };
  const g = def.build(p);
  g.traverse(o => {
    if (o.isMesh) {
      o.castShadow = !o.userData.glow && !o.userData.noShadow && !def.floorItem;
      o.receiveShadow = true;
    }
  });
  return g;
}
