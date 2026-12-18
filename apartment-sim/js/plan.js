// Floor plan, in metres. x runs east, z runs south, y up. The origin is the north-west corner.
// The layout was reconstructed from the video walkthrough of the older apartment, and the
// overall size was fitted to the listing (4 rooms, about 100 m²). Finishes follow the new
// apartment's photos. Every number here is an estimate and can be corrected in one place.

export const H = 2.65;          // ceiling height
export const EXT = 0.25;        // exterior wall thickness
export const INT = 0.12;        // interior partition
export const MAMAD = 0.30;      // reinforced safe-room walls

// floor: tile | oak | bathGray | encaustic | parquet ; walls: paint | bathTile
export const rooms = [
  { id: 'living', name: 'סלון ופינת אוכל', rects: [[0, 0, 6.0, 9.0]], floor: 'tile', walls: 'paint', light: [[3.4, 2.4], [2.8, 6.4]], label: [3.2, 6.0] },
  { id: 'kitchen', name: 'מטבח', rects: [], floor: 'tile', walls: 'paint', labelOnly: true, label: [1.7, 1.7] },
  { id: 'entry', dim: true, name: 'כניסה', rects: [[6.0, 0, 7.2, 3.2]], floor: 'tile', walls: 'paint', light: [[6.6, 1.5]], label: [6.6, 2.55] },
  { id: 'wc', dim: true, name: 'שירותי אורחים', rects: [[7.2, 0, 8.6, 1.5]], floor: 'bathGray', walls: 'bathTile', light: [[7.9, 0.75]], label: [7.9, 0.95] },
  { id: 'laundry', dim: true, name: 'כביסה', rects: [[7.2, 1.5, 8.6, 3.2]], floor: 'bathGray', walls: 'paint', light: [[7.9, 2.35]], label: [7.9, 2.6] },
  { id: 'mamad', name: 'ממ"ד', rects: [[8.6, 0, 12.4, 3.2]], floor: 'tile', walls: 'paint', light: [[10.5, 1.6]], label: [10.5, 1.6] },
  { id: 'corridor', dim: true, name: 'מסדרון', rects: [[6.0, 3.2, 10.8, 4.3]], floor: 'tile', walls: 'paint', light: [[7.4, 3.75], [9.8, 3.75]], label: [8.4, 3.75] },
  { id: 'bath', dim: true, name: 'חדר רחצה', rects: [[10.8, 3.2, 12.4, 6.0]], floor: 'bathGray', walls: 'bathTile', light: [[11.6, 4.4]], label: [11.6, 4.2] },
  { id: 'br2', name: 'חדר שינה', rects: [[6.0, 4.3, 8.6, 9.0]], floor: 'tile', walls: 'paint', light: [[7.3, 6.6]], label: [7.3, 6.6] },
  { id: 'ensuite', dim: true, name: 'מקלחת הורים', rects: [[8.6, 4.3, 10.0, 6.0]], floor: 'encaustic', walls: 'bathTile', light: [[9.3, 5.1]], label: [9.3, 5.0] },
  { id: 'master', name: 'חדר הורים', rects: [[8.6, 6.0, 12.4, 9.0], [10.0, 4.3, 10.8, 6.0]], floor: 'tile', walls: 'paint', light: [[10.5, 7.5]], label: [10.2, 7.4] },
  { id: 'balcony', name: 'מרפסת', rects: [[0, 9.0, 7.2, 12.2]], floor: 'parquet', walls: 'paint', outdoor: true, light: [[3.6, 9.7]], label: [3.6, 10.8] },
];

// Openings: [from, to] along the wall, bottom, top, kind, plus door hinge/swing.
// kind: door | front | mamadDoor | window | small | slider | open
export const walls = [
  // exterior
  { a: [0, 0], b: [8.6, 0], t: EXT, ext: true, open: [
    { at: [0.95, 2.45], y: [1.05, 2.15], kind: 'window', shutter: true },
    { at: [6.15, 7.05], y: [0, 2.1], kind: 'front', hinge: 'b', swing: 1 },
    { at: [7.65, 8.2], y: [1.6, 2.15], kind: 'small' },
  ] },
  { a: [8.6, 0], b: [12.4, 0], t: MAMAD, ext: true, open: [
    { at: [10.0, 11.0], y: [1.0, 2.0], kind: 'window', shutter: true, mamad: true },
  ] },
  { a: [0, 9.0], b: [12.4, 9.0], t: EXT, ext: true, open: [
    { at: [0.7, 4.9], y: [0, 2.3], kind: 'slider', shutter: true },
    { at: [6.6, 8.0], y: [0.9, 2.15], kind: 'window', shutter: true },
    { at: [9.7, 11.5], y: [0.9, 2.15], kind: 'window', shutter: true },
  ] },
  { a: [0, 0], b: [0, 9.0], t: EXT, ext: true, open: [
    { at: [4.6, 6.4], y: [0.9, 2.15], kind: 'window', shutter: true },
  ] },
  { a: [12.4, 0], b: [12.4, 3.2], t: MAMAD, ext: true, open: [] },
  { a: [12.4, 3.2], b: [12.4, 9.0], t: EXT, ext: true, open: [
    { at: [5.3, 5.85], y: [1.5, 2.15], kind: 'small' },
  ] },
  // interior
  { a: [6.0, 0], b: [6.0, 1.3], t: INT, open: [] },
  { a: [6.0, 4.3], b: [6.0, 9.0], t: INT, open: [] },
  { a: [7.2, 0], b: [7.2, 3.2], t: INT, open: [
    { at: [0.3, 1.05], y: [0, 2.1], kind: 'door', hinge: 'a', swing: 1 },
    { at: [1.95, 2.7], y: [0, 2.1], kind: 'door', hinge: 'b', swing: 1 },
  ] },
  { a: [7.2, 1.5], b: [8.6, 1.5], t: INT, open: [] },
  { a: [7.2, 3.2], b: [8.6, 3.2], t: INT, open: [] },
  { a: [8.6, 3.2], b: [12.4, 3.2], t: MAMAD, open: [
    { at: [9.0, 9.85], y: [0, 2.05], kind: 'mamadDoor', hinge: 'a', swing: -1 },
  ] },
  { a: [8.6, 0], b: [8.6, 3.2], t: MAMAD, open: [] },
  { a: [6.0, 4.3], b: [10.8, 4.3], t: INT, open: [
    { at: [6.75, 7.55], y: [0, 2.1], kind: 'door', hinge: 'a', swing: 1 },
    { at: [10.0, 10.75], y: [0, 2.1], kind: 'door', hinge: 'b', swing: 1 },
  ] },
  { a: [10.8, 3.2], b: [10.8, 6.0], t: INT, open: [
    { at: [3.35, 4.1], y: [0, 2.1], kind: 'door', hinge: 'a', swing: 1 },
  ] },
  { a: [8.6, 6.0], b: [10.0, 6.0], t: INT, open: [] },
  { a: [10.8, 6.0], b: [12.4, 6.0], t: INT, open: [] },
  { a: [8.6, 4.3], b: [8.6, 9.0], t: INT, open: [] },
  { a: [10.0, 4.3], b: [10.0, 6.0], t: INT, open: [
    { at: [4.55, 5.25], y: [0, 2.1], kind: 'door', hinge: 'a', swing: -1 },
  ] },
];

// Balcony: glass railing on a low parapet, plus a concrete overhang.
export const balcony = {
  rect: [0, 9.0, 7.2, 12.2],
  overhang: [0, 9.0, 7.2, 9.9],
  parapet: 0.45,
  rail: 1.1,
};

// Quick-jump spots (name, x, z, yaw toward).
export const viewpoints = [
  { name: 'כניסה', p: [6.6, 0.7], look: [3.5, 4.5] },
  { name: 'סלון', p: [5.3, 7.9], look: [1.5, 2.5] },
  { name: 'מטבח', p: [3.9, 3.6], look: [1.2, 0.8] },
  { name: 'מרפסת', p: [5.8, 9.8], look: [1.5, 12.0] },
  { name: 'חדר הורים', p: [9.2, 8.4], look: [12.0, 6.6] },
  { name: 'חדר שינה', p: [6.5, 4.8], look: [7.8, 8.6] },
  { name: 'ממ"ד', p: [9.4, 2.7], look: [11.8, 0.6] },
  { name: 'חדר רחצה', p: [10.4, 3.75], look: [12.0, 5.4] },
];

export function roomAt(x, z) {
  for (const r of rooms) {
    if (r.labelOnly) continue;
    for (const [x0, z0, x1, z1] of r.rects) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return r;
  }
  return null;
}

export function roomArea(r) {
  return r.rects.reduce((s, [x0, z0, x1, z1]) => s + (x1 - x0) * (z1 - z0), 0);
}
