// Procedural textures drawn on canvas, so the app needs no image files.
import * as THREE from 'three';

const cache = new Map();
let maxAniso = 8;
export function setAnisotropy(a) { maxAniso = a; }

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(c, { srgb = true, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(repeat, repeat);
  return t;
}

// Soft per-pixel noise to break up flat colours.
function speckle(ctx, w, h, amount, seed, alpha = 0.06) {
  const r = rng(seed);
  for (let i = 0; i < amount; i++) {
    const x = r() * w, y = r() * h, s = r() * 2.2 + 0.4;
    const v = r() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    ctx.fillRect(x, y, s, s);
  }
}

function cloudy(ctx, w, h, n, seed, rgb, alpha) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = (0.05 + r() * 0.25) * w;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${rgb},${alpha * r()})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

// Large light grey porcelain tiles (new apartment): tile = metres per tile, texture covers 2x2 tiles.
export function porcelainTile(tile = 0.6, base = '#d8d8d4', grout = '#b8b8b2', seed = 3) {
  const key = 'tile' + tile + base + grout;
  if (cache.has(key)) return cache.get(key);
  const S = 1024, [c, x] = canvas(S);
  const half = S / 2;
  const r = rng(seed);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    x.fillStyle = base;
    x.fillRect(i * half, j * half, half, half);
    // each tile slightly different shade
    const d = (r() - 0.5) * 10;
    x.fillStyle = d > 0 ? `rgba(255,255,255,${d / 60})` : `rgba(0,0,0,${-d / 80})`;
    x.fillRect(i * half, j * half, half, half);
  }
  cloudy(x, S, S, 40, seed + 1, '255,255,255', 0.10);
  cloudy(x, S, S, 30, seed + 2, '120,120,115', 0.05);
  speckle(x, S, S, 9000, seed + 3, 0.05);
  x.strokeStyle = grout; x.lineWidth = 3;
  for (let k = 0; k <= 2; k++) {
    x.beginPath(); x.moveTo(k * half, 0); x.lineTo(k * half, S); x.stroke();
    x.beginPath(); x.moveTo(0, k * half); x.lineTo(S, k * half); x.stroke();
  }
  const map = toTex(c);
  const bump = groutBump(S, 2, 2);
  const out = { map, bump, size: tile * 2 };
  cache.set(key, out);
  return out;
}

function groutBump(S, nx, ny, line = 4) {
  const [c, x] = canvas(S);
  x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
  x.strokeStyle = '#000'; x.lineWidth = line;
  for (let k = 0; k <= nx; k++) { x.beginPath(); x.moveTo(k * S / nx, 0); x.lineTo(k * S / nx, S); x.stroke(); }
  for (let k = 0; k <= ny; k++) { x.beginPath(); x.moveTo(0, k * S / ny); x.lineTo(S, k * S / ny); x.stroke(); }
  return toTex(c, { srgb: false });
}

// Rectangular wall/floor tiles (bathrooms, backsplash). Texture covers cols x rows tiles.
export function rectTile({ w = 0.3, h = 0.6, cols = 2, rows = 2, base = '#ecebe7', grout = '#cfcdc6', seed = 9, stagger = false, var: v = 6, key = '' } = {}) {
  const k = 'rect' + [w, h, cols, rows, base, grout, stagger, key].join();
  if (cache.has(k)) return cache.get(k);
  const W = 1024, H = Math.round(1024 * (rows * h) / (cols * w));
  const [c, x] = canvas(W, Math.min(2048, H));
  const ch = c.height;
  const tw = W / cols, th = ch / rows, r = rng(seed);
  for (let j = 0; j < rows; j++) {
    const off = stagger && j % 2 ? tw / 2 : 0;
    for (let i = -1; i <= cols; i++) {
      x.fillStyle = base; x.fillRect(i * tw + off, j * th, tw, th);
      const d = (r() - 0.5) * v;
      x.fillStyle = d > 0 ? `rgba(255,255,255,${d / 40})` : `rgba(0,0,0,${-d / 60})`;
      x.fillRect(i * tw + off, j * th, tw, th);
      x.strokeStyle = grout; x.lineWidth = 3;
      x.strokeRect(i * tw + off, j * th, tw, th);
    }
  }
  if (v > 3) cloudy(x, W, ch, 20, seed, '255,255,255', 0.08);
  speckle(x, W, ch, 5000, seed + 1, 0.04);
  const out = { map: toTex(c), size: [cols * w, rows * h] };
  cache.set(k, out);
  return out;
}

// Wood grain strip painter.
function grain(x, px, py, pw, ph, tone, r, vertical) {
  const [R, G, B] = tone;
  x.fillStyle = `rgb(${R},${G},${B})`;
  x.fillRect(px, py, pw, ph);
  const len = vertical ? ph : pw, wid = vertical ? pw : ph;
  const lines = Math.round(wid / 2.2);
  for (let i = 0; i < lines; i++) {
    const o = (i / lines) * wid + r() * 2;
    const dark = r() * 0.18;
    x.strokeStyle = `rgba(${R * 0.55 | 0},${G * 0.5 | 0},${B * 0.45 | 0},${dark})`;
    x.lineWidth = r() * 1.6 + 0.4;
    x.beginPath();
    const amp = r() * 2.5, freq = 0.01 + r() * 0.03, ph0 = r() * 6;
    for (let t = 0; t <= len; t += 8) {
      const w = o + Math.sin(t * freq + ph0) * amp;
      const X = vertical ? px + w : px + t, Y = vertical ? py + t : py + w;
      t === 0 ? x.moveTo(X, Y) : x.lineTo(X, Y);
    }
    x.stroke();
  }
  // occasional knots / colour patches
  for (let k = 0; k < 2; k++) {
    const cx = px + r() * pw, cy = py + r() * ph, rad = 6 + r() * 18;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(${R * 0.6 | 0},${G * 0.5 | 0},${B * 0.4 | 0},0.18)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px, py, pw, ph);
  }
}

// Wood-look basket-weave ceramic used on the new apartment's balcony.
// Texture = 4x4 blocks of 30cm (1.2m), each block 3 planks, alternating direction.
export function balconyParquet(seed = 21) {
  if (cache.has('parq')) return cache.get('parq');
  const S = 1024, [c, x] = canvas(S);
  const n = 4, b = S / n, r = rng(seed);
  const tones = [[196, 160, 118], [184, 148, 106], [205, 172, 130], [176, 140, 100], [192, 158, 120]];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const vertical = (i + j) % 2 === 0;
    for (let p = 0; p < 3; p++) {
      const t = tones[(r() * tones.length) | 0];
      if (vertical) grain(x, i * b + p * b / 3, j * b, b / 3, b, t, r, true);
      else grain(x, i * b, j * b + p * b / 3, b, b / 3, t, r, false);
      x.strokeStyle = 'rgba(70,52,34,0.55)'; x.lineWidth = 2;
      if (vertical) x.strokeRect(i * b + p * b / 3, j * b, b / 3, b);
      else x.strokeRect(i * b, j * b + p * b / 3, b, b / 3);
    }
  }
  x.strokeStyle = 'rgba(120,110,100,0.9)'; x.lineWidth = 3;
  for (let k = 0; k <= n; k++) {
    x.beginPath(); x.moveTo(k * b, 0); x.lineTo(k * b, S); x.stroke();
    x.beginPath(); x.moveTo(0, k * b); x.lineTo(S, k * b); x.stroke();
  }
  const out = { map: toTex(c), size: 1.2 };
  cache.set('parq', out);
  return out;
}

// Plank flooring (oak parquet option for bedrooms) and furniture wood.
export function woodPlanks({ tone = [190, 150, 105], plankW = 0.18, len = 1.2, seed = 5, key = 'oak' } = {}) {
  const k = 'planks' + key;
  if (cache.has(k)) return cache.get(k);
  const S = 1024, [c, x] = canvas(S);
  const rows = Math.round(1.2 / plankW), ph = S / rows, r = rng(seed);
  for (let j = 0; j < rows; j++) {
    let px = -r() * S * 0.6;
    while (px < S) {
      const pl = S * (len / 1.2) * (0.6 + r() * 0.5);
      const v = 0.9 + r() * 0.2;
      grain(x, px, j * ph, pl, ph, tone.map(t => Math.min(255, t * v)), r, false);
      x.strokeStyle = 'rgba(60,40,25,0.45)'; x.lineWidth = 2;
      x.strokeRect(px, j * ph, pl, ph);
      px += pl;
    }
  }
  const out = { map: toTex(c), size: 1.2 };
  cache.set(k, out);
  return out;
}

export function woodGrain(tone = [176, 132, 88], seed = 11, key = 'g1') {
  const k = 'grain' + key;
  if (cache.has(k)) return cache.get(k);
  const S = 512, [c, x] = canvas(S);
  grain(x, 0, 0, S, S, tone, rng(seed), false);
  const out = toTex(c);
  cache.set(k, out);
  return out;
}

// Neutral fabric weave (greyscale-ish so material.color tints it).
export function fabric(seed = 31, key = 'f') {
  const k = 'fab' + key;
  if (cache.has(k)) return cache.get(k);
  const S = 256, [c, x] = canvas(S);
  x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 2) {
    x.fillStyle = `rgba(0,0,0,${0.04 + (i % 4 ? 0.03 : 0)})`;
    x.fillRect(i, 0, 1, S);
    x.fillStyle = `rgba(255,255,255,${0.05})`;
    x.fillRect(0, i, S, 1);
  }
  speckle(x, S, S, 3000, seed, 0.12);
  const t = toTex(c);
  t.repeat.set(4, 4);
  cache.set(k, t);
  return t;
}

// Patterned rug.
export function rugPattern(style = 0) {
  const k = 'rug' + style;
  if (cache.has(k)) return cache.get(k);
  const S = 1024, [c, x] = canvas(S);
  const pal = [
    ['#e9e3d8', '#c9bba4', '#8f7f69'],
    ['#d9d4cc', '#7f8a86', '#40504c'],
    ['#efe6da', '#c99a77', '#7a5a45'],
  ][style % 3];
  x.fillStyle = pal[0]; x.fillRect(0, 0, S, S);
  x.strokeStyle = pal[1]; x.lineWidth = 26; x.strokeRect(40, 40, S - 80, S - 80);
  x.lineWidth = 6; x.strokeRect(90, 90, S - 180, S - 180);
  x.strokeStyle = pal[2]; x.lineWidth = 4;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const cx = 160 + i * 88, cy = 160 + j * 88;
    if (cx > S - 140 || cy > S - 140) continue;
    x.beginPath();
    x.moveTo(cx, cy - 22); x.lineTo(cx + 22, cy); x.lineTo(cx, cy + 22); x.lineTo(cx - 22, cy); x.closePath();
    x.stroke();
  }
  speckle(x, S, S, 30000, 7, 0.10);
  const t = toTex(c);
  cache.set(k, t);
  return t;
}

// Encaustic-look patterned floor (en-suite).
export function encaustic() {
  if (cache.has('enc')) return cache.get('enc');
  const S = 1024, [c, x] = canvas(S);
  const n = 4, b = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const ox = i * b, oy = j * b;
    x.fillStyle = '#d6d4cf'; x.fillRect(ox, oy, b, b);
    x.save(); x.translate(ox + b / 2, oy + b / 2);
    x.fillStyle = '#9d9b96';
    for (let a = 0; a < 4; a++) {
      x.rotate(Math.PI / 2);
      x.beginPath(); x.ellipse(0, -b * 0.28, b * 0.09, b * 0.2, 0, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = '#efeeea';
    x.beginPath(); x.arc(0, 0, b * 0.1, 0, Math.PI * 2); x.fill();
    x.restore();
    x.fillStyle = '#b5b3ad';
    for (const [cx, cy] of [[0, 0], [b, 0], [0, b], [b, b]]) {
      x.beginPath(); x.arc(ox + cx, oy + cy, b * 0.16, 0, Math.PI * 2); x.fill();
    }
    x.strokeStyle = '#c4c2bc'; x.lineWidth = 3; x.strokeRect(ox, oy, b, b);
  }
  speckle(x, S, S, 8000, 3, 0.06);
  const out = { map: toTex(c), size: 0.8 };
  cache.set('enc', out);
  return out;
}

// Sky as an equirectangular background with soft evening clouds.
export function skyTexture(mode = 'day') {
  const W = 2048, H = 1024, [c, x] = canvas(W, H);
  const g = x.createLinearGradient(0, 0, 0, H);
  if (mode === 'day') {
    g.addColorStop(0, '#3f78c4'); g.addColorStop(0.35, '#7fb0e6'); g.addColorStop(0.49, '#dbe9f5');
    g.addColorStop(0.5, '#c9d3d6'); g.addColorStop(1, '#8a8f86');
  } else if (mode === 'sunset') {
    g.addColorStop(0, '#2c4f86'); g.addColorStop(0.3, '#7c97c4'); g.addColorStop(0.43, '#e8b9a6');
    g.addColorStop(0.49, '#f5d6a8'); g.addColorStop(0.5, '#8d8579'); g.addColorStop(1, '#4b4842');
  } else {
    g.addColorStop(0, '#060a16'); g.addColorStop(0.4, '#0f1a33'); g.addColorStop(0.49, '#26324a');
    g.addColorStop(0.5, '#141618'); g.addColorStop(1, '#0a0a0b');
  }
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = rng(mode.length * 17);
  if (mode !== 'night') {
    for (let i = 0; i < 90; i++) {
      const cx = r() * W, cy = H * (0.12 + r() * 0.34), rw = 60 + r() * 220, rh = 14 + r() * 40;
      const gg = x.createRadialGradient(cx, cy, 0, cx, cy, rw);
      const col = mode === 'sunset' ? (cy > H * 0.3 ? '255,205,190' : '235,225,240') : '255,255,255';
      gg.addColorStop(0, `rgba(${col},${0.35 + r() * 0.3})`);
      gg.addColorStop(1, `rgba(${col},0)`);
      x.save(); x.translate(cx, cy); x.scale(1, rh / rw); x.translate(-cx, -cy);
      x.fillStyle = gg; x.beginPath(); x.arc(cx, cy, rw, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  } else {
    for (let i = 0; i < 900; i++) {
      x.fillStyle = `rgba(255,255,255,${r() * 0.8})`;
      x.fillRect(r() * W, r() * H * 0.48, 1.2, 1.2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Distant hills with scattered white houses (the view in the listing photos).
export function hillsTexture(mode = 'day') {
  const W = 4096, H = 512, [c, x] = canvas(W, H);
  x.clearRect(0, 0, W, H);
  const r = rng(77);
  const layers = mode === 'night'
    ? [['#141a22', 0.25], ['#0f1319', 0.45], ['#0b0d10', 0.62]]
    : [['#a7a99a', 0.22], ['#8d8c74', 0.42], ['#6f6a55', 0.6]];
  layers.forEach(([col, base], li) => {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(0, H);
    const p = [r() * 6, r() * 6, r() * 6];
    for (let X = 0; X <= W; X += 16) {
      const t = X / W * Math.PI * 2;
      const y = H * base + Math.sin(t * 2 + p[0]) * 40 + Math.sin(t * 5 + p[1]) * 18 + Math.sin(t * 13 + p[2]) * 6;
      x.lineTo(X, y);
    }
    x.lineTo(W, H); x.closePath(); x.fill();
    // houses
    const n = 120 + li * 80;
    for (let i = 0; i < n; i++) {
      const X = r() * W, t = X / W * Math.PI * 2;
      const y = H * base + Math.sin(t * 2 + p[0]) * 40 + Math.sin(t * 5 + p[1]) * 18 + Math.sin(t * 13 + p[2]) * 6;
      const s = 3 + li * 3 + r() * 4;
      const yy = y + 6 + r() * (H - y) * 0.5;
      if (mode === 'night') {
        x.fillStyle = `rgba(255,${190 + r() * 50 | 0},120,${0.5 + r() * 0.5})`;
        x.fillRect(X, yy, 2 + li, 2 + li);
      } else {
        x.fillStyle = r() > 0.85 ? '#c9b8a0' : '#ecebe6';
        x.fillRect(X, yy, s * 1.6, s);
        x.fillStyle = 'rgba(0,0,0,0.25)';
        x.fillRect(X, yy + s * 0.75, s * 1.6, s * 0.25);
      }
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// Window shutter slats (the grey aluminium roller blinds seen in the photos).
export function shutterSlats() {
  if (cache.has('slat')) return cache.get('slat');
  const [c, x] = canvas(64, 256);
  for (let i = 0; i < 256; i += 8) {
    const g = x.createLinearGradient(0, i, 0, i + 8);
    g.addColorStop(0, '#9a9d9f'); g.addColorStop(0.5, '#c2c5c7'); g.addColorStop(1, '#7d8082');
    x.fillStyle = g; x.fillRect(0, i, 64, 8);
  }
  const t = toTex(c);
  cache.set('slat', t);
  return t;
}
