// The design the apartment opens with: a calm, light scheme that suits the new apartment's
// pale tiles, white kitchen and wood-look balcony. Positions are metres; rot in degrees
// (0 = front faces south, 90 = faces east, -90 = faces west, 180 = faces north).
export const PRESET = {
  v: 1,
  time: 0.32, lights: 'auto', shutters: 0.18, exposure: 1.05,
  walls: { living: '#f6f5f1', br2: '#c8d3da', master: '#e4ddd1', mamad: '#efe9df' },
  floors: { master: 'oak' },
  items: [
    // living room: corner sofa facing the TV wall
    { type: 'rug', x: 3.55, z: 6.6, rot: 90, w: 2.6, d: 2.0, color: '#ffffff', style: 0 },
    { type: 'sofaL', x: 2.25, z: 6.6, rot: 90, color: '#bdb6aa', accent: '#a8714a' },
    { type: 'coffee', x: 3.85, z: 6.55, rot: 90, color: '#ffffff' },
    { type: 'tvunit', x: 5.72, z: 6.6, rot: -90, color: '#f4f3ef' },
    { type: 'armchair', x: 4.75, z: 4.85, rot: -35, color: '#a8714a' },
    { type: 'side', x: 2.35, z: 4.9, rot: 0, color: '#ffffff' },
    { type: 'lamp', x: 1.35, z: 8.5, rot: 0 },
    { type: 'plant', x: 5.55, z: 8.5, rot: 0 },
    { type: 'curtain', x: 0.55, z: 8.78, rot: 0, w: 0.8, color: '#f1ece2' },
    { type: 'curtain', x: 5.15, z: 8.78, rot: 0, w: 0.8, color: '#f1ece2' },
    { type: 'shelf', x: 0.3, z: 3.6, rot: 90, w: 1.0, color: '#ffffff' },
    // dining
    { type: 'dining', x: 3.2, z: 2.4, rot: 0, color: '#ffffff' },
    { type: 'chair', x: 2.65, z: 1.66, rot: 0, color: '#e3ddd2' },
    { type: 'chair', x: 3.2, z: 1.66, rot: 0, color: '#e3ddd2' },
    { type: 'chair', x: 3.75, z: 1.66, rot: 0, color: '#e3ddd2' },
    { type: 'chair', x: 2.65, z: 3.14, rot: 180, color: '#e3ddd2' },
    { type: 'chair', x: 3.2, z: 3.14, rot: 180, color: '#e3ddd2' },
    { type: 'chair', x: 3.75, z: 3.14, rot: 180, color: '#e3ddd2' },
    { type: 'pendant', x: 3.2, z: 2.4, rot: 0, color: '#2b2b2b' },
    // master bedroom
    { type: 'bed160', x: 11.2, z: 7.5, rot: -90, color: '#bdb6aa', accent: '#e9e4da' },
    { type: 'night', x: 12.0, z: 6.33, rot: -90, color: '#ffffff' },
    { type: 'night', x: 12.0, z: 8.67, rot: -90, color: '#ffffff' },
    { type: 'wardrobe', x: 8.97, z: 7.55, rot: 90, w: 2.2, color: '#f4f3ef' },
    { type: 'rug', x: 10.05, z: 7.5, rot: 90, w: 2.2, d: 1.4, color: '#e8e0d0', style: 2 },
    { type: 'curtain', x: 10.6, z: 8.78, rot: 0, w: 2.2, color: '#e7e1d6' },
    { type: 'plantS', x: 9.5, z: 6.35, rot: 0 },
    // second bedroom
    { type: 'bed90', x: 7.12, z: 7.95, rot: 90, color: '#4d5359', accent: '#d7dde0' },
    { type: 'desk', x: 8.2, z: 5.55, rot: -90, w: 1.3, color: '#f4f3ef' },
    { type: 'ochair', x: 7.55, z: 5.55, rot: 90, color: '#2f3e46' },
    { type: 'wardrobe', x: 6.37, z: 5.55, rot: 90, w: 1.4, color: '#f4f3ef' },
    { type: 'rug', x: 7.5, z: 6.6, rot: 0, w: 1.4, d: 1.0, color: '#9aa59b', style: 1 },
    // safe room as a study / guest room
    { type: 'desk', x: 10.5, z: 0.5, rot: 0, w: 1.4, color: '#ffffff' },
    { type: 'ochair', x: 10.5, z: 1.2, rot: 180, color: '#33302c' },
    { type: 'loveseat', x: 11.78, z: 1.95, rot: -90, color: '#5f6f52' },
    { type: 'shelf', x: 8.92, z: 1.05, rot: 90, w: 1.2, color: '#f4f3ef' },
    // balcony
    { type: 'otable', x: 2.0, z: 11.0, rot: 0 },
    { type: 'ochair2', x: 1.45, z: 10.3, rot: 0 },
    { type: 'ochair2', x: 2.55, z: 10.3, rot: 0 },
    { type: 'ochair2', x: 1.45, z: 11.7, rot: 180 },
    { type: 'ochair2', x: 2.55, z: 11.7, rot: 180 },
    { type: 'lounger', x: 5.2, z: 10.95, rot: 0, color: '#e3ddd2' },
    { type: 'lounger', x: 6.1, z: 10.95, rot: 0, color: '#e3ddd2' },
    { type: 'plant', x: 0.55, z: 9.6, rot: 0 },
    { type: 'plantS', x: 3.6, z: 11.75, rot: 0, color: '#d9d2c5' },
  ],
};
