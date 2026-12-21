/* Sprite stacks. Every object is a little voxel model written in code, sliced into layers,
   and drawn as a stack so it can be turned to any angle.
   A model is a grid of colors: M(w, d, h), then box / cyl / dome / put.
   Faces pointing two ways get two shades, which is what makes the stack read as solid. */
(function (root) {
'use strict';
const D = root.FRData;
const S = { cache: new Map(), models: {} };

/* ------------------------------------------------------------- model kit */
function M(w, d, h) { return { w, d, h, v: new Array(w * d * h).fill(null) }; }
function put(m, x, y, z, c) { x |= 0; y |= 0; z |= 0; if (x >= 0 && y >= 0 && z >= 0 && x < m.w && y < m.d && z < m.h) m.v[(z * m.d + y) * m.w + x] = c; }
const at = (m, x, y, z) => x < 0 || y < 0 || z < 0 || x >= m.w || y >= m.d || z >= m.h ? null : m.v[(z * m.d + y) * m.w + x];
const col = (c, x, y, z) => Array.isArray(c) ? c[Math.abs((x * 7 + y * 13 + z * 5) ^ (x * y + z * 3)) % c.length] : c;
function box(m, x, y, z, w, d, h, c) { for (let k = z; k < z + h; k++) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) put(m, i, j, k, col(c, i, j, k)); }
function cyl(m, cx, cy, z, r, h, c, r2) { for (let k = 0; k < h; k++) { const q = r2 === undefined ? r : r + (r2 - r) * k / Math.max(1, h - 1); for (let j = 0; j < m.d; j++) for (let i = 0; i < m.w; i++) if (Math.hypot(i + .5 - cx, j + .5 - cy) <= q) put(m, i, j, z + k, col(c, i, j, z + k)); } }
function gable(m, x, y, z, w, d, c, along) { // pitched roof
  const n = Math.ceil((along ? w : d) / 2);
  for (let k = 0; k < n; k++) along ? box(m, x + k, y, z + k, w - 2 * k, d, 1, c) : box(m, x, y + k, z + k, w, d - 2 * k, 1, c);
}
function hip(m, x, y, z, w, d, c) { for (let k = 0; w - 2 * k > 0 && d - 2 * k > 0; k++) box(m, x + k, y + k, z + k, w - 2 * k, d - 2 * k, 1, c); }
S.kit = { M, put, box, cyl, gable, hip };

const LOG = ['#8a5f3e', '#7b5235', '#855a3a'], PLANK = ['#a47a52', '#98704a', '#a07650'], SHAKE = ['#6d4b35', '#624230', '#725038'];
const ADOBE = ['#efe2c8', '#e8d9bc', '#eddfc4'], TILE = ['#b9553a', '#a84a32', '#c26145'], SOD = ['#6f8a4a', '#64803f', '#7a9453'], BARK = ['#9a5f41', '#8a5238', '#a56a49'];
const THATCH = ['#c0a468', '#b0945a', '#caae74'], STONE = ['#8f938f', '#838783', '#9a9e99'], SAIL = ['#f4ecd8', '#ece2ca'];

/* ---------------------------------------------------------------- nature */
function redwood(tall, seed) {
  const m = M(13, 13, tall), c = 6.5, G = ['#2f6146', '#28553d', '#356b4c'], G2 = ['#3d7a55', '#357049'];
  cyl(m, c, c, 0, 1.7, tall - 4, ['#8a4b32', '#7a4029']);
  for (let z = Math.round(tall * .24); z < tall; z++) {
    const f = (z - tall * .24) / (tall * .76), tier = (z + seed) % 4;
    const r = Math.max(.6, (1 - f) * 5.3 + (tier === 0 ? .9 : tier === 1 ? .4 : -.5));
    cyl(m, c, c, z, r, 1, tier < 2 ? G2 : G);
  }
  return m;
}
function oak(acorns, seed) {
  const m = M(15, 15, 13), G = ['#7d8f3f', '#8b9c48', '#718338'];
  cyl(m, 7.5, 7.5, 0, 1.4, 6, ['#6b5140', '#5d4536']);
  for (const [x, y, z, r] of [[7.5, 7.5, 5, 5.2], [5, 8.5, 5, 3.6], [10, 6, 6, 3.6]]) for (let k = -3; k <= 4; k++) cyl(m, x, y, z + k + 1, Math.sqrt(Math.max(0, r * r - (k * 1.5) * (k * 1.5))), 1, G);
  if (acorns) for (let i = 0; i < 16; i++) { const a = i * 2.4 + seed, r = 2 + (i % 4) * 1.1; for (let z = 12; z > 2; z--) { const x = 7.5 + Math.cos(a) * r, y = 7.5 + Math.sin(a) * r; if (at(m, x | 0, y | 0, z)) { put(m, x, y, z, '#d9822b'); break; } } }
  return m;
}
function mountain() {
  const m = M(26, 26, 17);
  for (let j = 0; j < 26; j++) for (let i = 0; i < 26; i++) {
    const a = 1 - Math.hypot(i - 12, j - 13) / 12.5, b = .72 * (1 - Math.hypot(i - 18, j - 9) / 8), c = .62 * (1 - Math.hypot(i - 8, j - 18) / 8);
    const h = Math.max(a, b, c) * 17 + ((i * 7 + j * 11) % 5) * .35 - .6;
    for (let k = 0; k < h; k++) put(m, i, j, k, k > 13 ? '#e9e6dc' : k > 8 ? col(['#a59a86', '#978c79', '#b0a591'], i, j, k) : k > 3 ? col(['#8c8a63', '#7f7e58'], i, j, k) : col(['#7f8b50', '#748048'], i, j, k));
  }
  return m;
}
function elk() {
  const m = M(16, 12, 13);
  const one = (x, y) => { const b = ['#b07b4a', '#a37043']; for (const [a, c] of [[0, 0], [0, 2], [5, 0], [5, 2]]) box(m, x + a, y + c, 0, 1, 1, 3, '#5a3a24'); box(m, x, y, 3, 6, 3, 3, b); box(m, x - 1, y, 4, 1, 3, 2, '#e8d6b0'); box(m, x + 5, y + 1, 5, 2, 1, 3, '#6d452a'); box(m, x + 6, y + 1, 7, 2, 1, 2, '#7d5232'); box(m, x + 6, y - 1, 9, 1, 1, 3, '#e6d3a8'); box(m, x + 6, y + 3, 9, 1, 1, 3, '#e6d3a8'); put(m, x + 7, y - 1, 10, '#e6d3a8'); put(m, x + 7, y + 3, 10, '#e6d3a8'); };
  one(2, 1); one(6, 7); return m;
}
function seed() { const m = M(18, 18, 5); for (let i = 0; i < 46; i++) { const x = (i * 7 + (i * i) % 5) % 18, y = (i * 11 + 3) % 18, h = 1 + i % 3; box(m, x, y, 0, 1, 1, h, '#6f9a45'); put(m, x, y, h, i % 4 ? '#f2912b' : '#f7c948'); } return m; }
function soil() { const m = M(20, 20, 2); for (let j = 1; j < 19; j++) for (let i = 1; i < 19; i++) if (Math.hypot(i - 9.5, j - 9.5) < 9.4) { put(m, i, j, 0, '#6b4a33'); if (j % 3) put(m, i, j, 1, j % 3 === 1 ? '#84603f' : '#765338'); } return m; }
function fish() { const m = M(18, 18, 3); const f = (x, y, a) => { box(m, x, y, 0, 5, 2, 2, ['#dfe7e6', '#c4d2d3']); box(m, x + 1, y, 2, 3, 2, 1, '#5d7f8a'); box(m, x - 2, y - (a ? 1 : 0), 0, 2, 3, 1, '#8fa9ae'); put(m, x + 4, y, 1, '#22343c'); }; f(4, 3); f(10, 8, 1); f(3, 13); return m; }
function otters(n) {
  const m = M(20, 20, 5), P = [[4, 4], [10, 9], [4, 14]];
  // kelp
  for (let i = 0; i < 26; i++) put(m, (i * 7 + (i * i) % 11) % 20, (i * 3 + (i * i) % 7) % 20, 0, i % 2 ? '#7a7f36' : '#8d8f3e');
  for (let i = 0; i < n; i++) { const [x, y] = P[i]; box(m, x, y, 0, 8, 3, 2, ['#5a3b28', '#4e3222']); box(m, x + 2, y + 1, 2, 4, 1, 1, '#7a563c'); box(m, x + 7, y, 1, 3, 3, 2, '#c9ad86'); put(m, x + 9, y + 1, 3, '#2a1c14'); put(m, x + 3, y, 2, '#c9ad86'); put(m, x + 3, y + 2, 2, '#c9ad86'); put(m, x - 1, y + 1, 1, '#4e3222'); }
  return m;
}
/* ----------------------------------------------------------------- works */
function farm() { const m = M(24, 24, 8); box(m, 0, 0, 0, 24, 24, 1, '#7b583a'); for (let j = 1; j < 23; j += 2) for (let i = 1; i < 23; i++) if (!(i > 14 && j > 13)) { box(m, i, j, 1, 1, 1, 2, (i + j) % 3 ? '#e2b84c' : '#cfa23c'); if ((i * j) % 5 === 0) put(m, i, j, 3, '#f0cd6a'); } box(m, 16, 16, 1, 6, 6, 3, PLANK); gable(m, 15, 15, 4, 8, 8, SHAKE); return m; }
function sawyer() { const m = M(22, 22, 9); for (const [x, y] of [[4, 4], [17, 5], [5, 17]]) { cyl(m, x, y, 0, 2, 2, BARK); cyl(m, x, y, 2, 1.6, 1, '#d9b486'); } box(m, 9, 9, 0, 10, 2, 2, LOG); box(m, 9, 12, 0, 10, 2, 2, LOG); box(m, 9, 10, 2, 10, 2, 2, BARK); box(m, 9, 9, 0, 1, 5, 2, '#d9b486'); box(m, 12, 16, 0, 1, 4, 5, LOG); box(m, 18, 16, 0, 1, 4, 5, LOG); box(m, 10, 17, 5, 11, 2, 2, '#d9b486'); box(m, 15, 15, 3, 1, 6, 5, '#a8b0b0'); return m; }
function cow(m, x, y, c) { for (const [a, b] of [[0, 0], [0, 2], [4, 0], [4, 2]]) box(m, x + a, y + b, 1, 1, 1, 2, '#3d2b20'); box(m, x, y, 3, 6, 3, 3, c); box(m, x + 6, y, 4, 2, 3, 2, c); put(m, x + 7, y - 1, 6, '#f4ecd8'); put(m, x + 7, y + 3, 6, '#f4ecd8'); }
function ranch() { const m = M(24, 24, 7); for (let i = 1; i < 23; i++) for (const z of [2, 4]) { put(m, i, 1, z, '#a98a5f'); put(m, i, 22, z, '#a98a5f'); put(m, 1, i, z, '#a98a5f'); if (i < 8 || i > 13) put(m, 22, i, z, '#a98a5f'); } for (let i = 1; i < 23; i += 4) { box(m, i, 1, 0, 1, 1, 5, '#7d6040'); box(m, i, 22, 0, 1, 1, 5, '#7d6040'); box(m, 1, i, 0, 1, 1, 5, '#7d6040'); } cow(m, 4, 5, ['#9a4a2e', '#8d4229']); cow(m, 11, 12, ['#e9dcc4', '#3c2a22', '#e9dcc4']); cow(m, 5, 16, ['#5b3a28', '#503222']); return m; }
function mill() { const m = M(22, 22, 25); cyl(m, 11, 11, 0, 7, 2, STONE); cyl(m, 11, 11, 2, 5.6, 13, PLANK, 4); cyl(m, 11, 11, 15, 4.6, 4, SHAKE, 1); box(m, 10, 5, 2, 3, 2, 5, '#4a3324'); for (let k = -9; k <= 9; k++) { put(m, 11, 4, 14 + k, '#6b4a33'); put(m, 11 + k, 4, 14, '#6b4a33'); if (Math.abs(k) > 1) { box(m, 12, 4, 14 + k, 2, 1, 1, SAIL); box(m, 11 + k, 4, 12, 1, 1, 2, SAIL); } } return m; }
function workshop() { const m = M(22, 22, 13); box(m, 3, 5, 0, 16, 12, 6, PLANK); gable(m, 2, 4, 6, 18, 14, SHAKE); box(m, 19, 9, 0, 1, 4, 4, '#3d2a1e'); box(m, 5, 7, 6, 3, 3, 7, STONE); cyl(m, 5, 19.5, 0, 1.8, 3, LOG); cyl(m, 9.5, 19.5, 0, 1.8, 3, LOG); box(m, 13, 18, 0, 6, 3, 2, '#d9b486'); return m; }
function tannery() { const m = M(22, 22, 9); for (const y of [4, 11, 18]) { box(m, 3, y, 0, 1, 1, 6, LOG); box(m, 18, y, 0, 1, 1, 6, LOG); box(m, 3, y, 6, 16, 1, 1, LOG); for (let i = 5; i < 17; i += 4) box(m, i, y, 2, 3, 1, 4, i % 8 === 5 ? '#c98f5a' : '#e3bd8c'); } cyl(m, 19, 8, 0, 2, 3, BARK); return m; }

/* ----------------------------------------------------------- settlements */
function flag(m, x, y, z, h, c) { box(m, x, y, z, 1, 1, h, '#5c4632'); box(m, x + 1, y, z + h - 4, 5, 1, 3, c); }
function house(m, x, y, w, d, h, wall, roof, along) { box(m, x, y, 0, w, d, h, wall); gable(m, x - 1, y - 1, h, w + 2, d + 2, roof, along); box(m, x + (w >> 1), y + d - 1, 0, 2, 1, Math.min(h, 3), '#3d2a1e'); }
function cone(m, x, y, r, h) { cyl(m, x, y, 0, r, h, BARK, .8); put(m, x, y + r - 1, 0, '#2e1d14'); put(m, x, y + r - 1, 1, '#2e1d14'); }
function mound(m, x, y, r, h) { for (let k = 0; k < h; k++) cyl(m, x, y, k, r * Math.sqrt(1 - (k / h) * (k / h)), 1, SOD); }
function settlement(p, size, wall, c) {
  const m = M(28, 28, 26);
  if (p === 'rac') {
    house(m, 10, 11, 9, 7, 5, LOG, SHAKE);
    if (size > 0) { house(m, 4, 5, 6, 5, 4, PLANK, SHAKE, true); house(m, 20, 6, 4, 6, 4, PLANK, SHAKE, true); }
    if (size > 1) { // chapel with cupola and bell tower
      box(m, 5, 17, 0, 9, 6, 5, LOG); gable(m, 4, 16, 5, 11, 8, SHAKE); cyl(m, 7, 20, 7, 2.6, 4, PLANK); cyl(m, 7, 20, 11, 2.9, 3, ['#4f6f5c', '#456452'], 1); box(m, 7, 20, 14, 1, 1, 3, '#e8c65a'); cyl(m, 12, 20, 8, 1.6, 3, PLANK); cyl(m, 12, 20, 11, 1.8, 2, ['#4f6f5c', '#456452'], .8); put(m, 12, 20, 13, '#e8c65a');
      house(m, 18, 17, 6, 5, 5, LOG, SHAKE);
    }
  } else if (p === 'kash') {
    cone(m, 14, 14, 5.4, 10); cone(m, 7, 9, 4, 8);
    if (size > 0) { cone(m, 21, 9, 4, 8); cone(m, 8, 20, 4, 7); }
    if (size > 1) { mound(m, 20, 19.5, 6.2, 5); box(m, 19, 25, 0, 3, 2, 3, BARK); box(m, 20, 19, 5, 1, 1, 2, '#3a261a'); }
    box(m, 13, 22, 0, 2, 2, 1, '#5b5b58'); put(m, 13, 22, 1, '#ff9a3c'); put(m, 14, 23, 1, '#ffc65c');
  } else if (p === 'artel') {
    mound(m, 13, 13, 6, 6); box(m, 12, 18, 0, 3, 2, 3, LOG); 
    house(m, 19, 6, 5, 6, 4, PLANK, THATCH, true);
    if (size > 0) { mound(m, 6, 20, 4.4, 4); house(m, 4, 5, 6, 5, 3, PLANK, THATCH); }
    // baidarka on a rack
    box(m, 18, 17, 0, 1, 1, 4, LOG); box(m, 18, 24, 0, 1, 1, 4, LOG); box(m, 17, 14, 4, 2, 13, 2, ['#dcc79a', '#d0ba8a']); put(m, 17, 20, 6, '#3a2a1c'); put(m, 18, 20, 6, '#3a2a1c');
    if (size > 1) { box(m, 21, 17, 4, 2, 10, 2, '#dcc79a'); house(m, 11, 3, 6, 4, 5, LOG, THATCH); }
  } else if (p === 'cali') {
    house(m, 9, 10, 11, 7, 6, ADOBE, TILE);
    if (size > 0) { house(m, 4, 5, 5, 8, 4, ADOBE, TILE, true); house(m, 12, 20, 9, 4, 4, ADOBE, TILE); }
    if (size > 1) { box(m, 21, 9, 0, 4, 9, 13, ADOBE); box(m, 21, 11, 8, 4, 2, 3, '#4a3426'); box(m, 21, 14, 8, 4, 2, 3, '#4a3426'); hip(m, 20, 8, 13, 6, 11, TILE); put(m, 23, 13, 17, '#6b4a33'); put(m, 23, 13, 18, '#6b4a33'); }
  } else { // a village with no part in the quarrel yet
    cone(m, 10, 11, 4.6, 8); cone(m, 19, 10, 3.8, 7); cone(m, 16, 19, 4.2, 7); box(m, 8, 20, 0, 2, 2, 1, '#5b5b58'); put(m, 8, 20, 1, '#ff9a3c');
  }
  if (wall) for (let i = 0; i < 28; i++) for (const [x, y] of [[i, 0], [i, 27], [0, i], [27, i]]) if (!(y === 27 && i > 11 && i < 16)) box(m, x, y, 0, 1, 1, 5 + (i % 2), LOG);
  if (wall) for (const [x, y] of [[2.5, 2.5], [25.5, 25.5]]) { cyl(m, x, y, 0, 3, 8, LOG); cyl(m, x, y, 8, 3.7, 4, SHAKE, .6); }
  if (c) flag(m, 14, p === 'kash' ? 6 : 8, 0, 20, c);
  return m;
}
function openSite() { const m = M(20, 20, 11); for (let i = 0; i < 4; i++) box(m, [3, 16, 3, 16][i], [3, 3, 16, 16][i], 0, 1, 1, 4, '#b08a5c'); box(m, 9, 9, 0, 1, 1, 9, '#7d6040'); box(m, 10, 9, 5, 5, 1, 3, '#f4ecd8'); cyl(m, 6, 12, 0, 2, 1, STONE); return m; }
function cairn() { const m = M(16, 16, 14); cyl(m, 8, 8, 0, 5, 3, STONE); cyl(m, 8, 8, 3, 3.6, 3, STONE); cyl(m, 8, 8, 6, 2.4, 3, STONE); cyl(m, 8, 8, 9, 1.4, 2, '#f7c948'); put(m, 8, 8, 11, '#fff1b8'); return m; }
function trail() { const m = M(16, 16, 8); cow(m, 4, 6, ['#8a6a48', '#7c5e3f']); box(m, 5, 5, 5, 3, 5, 2, '#c23a2e'); return m; }
/* ------------------------------------------------------------- monuments */
function monument(id, p) {
  const m = M(28, 28, 28);
  if (id === 'accord') {
    if (p === 'kash') { mound(m, 14, 13, 12, 8); box(m, 12, 24, 0, 4, 3, 5, BARK); box(m, 13, 13, 8, 2, 2, 3, '#4a2f20'); }
    else if (p === 'artel') { mound(m, 14, 13, 11, 7); box(m, 11, 22, 0, 6, 3, 5, LOG); box(m, 4, 25, 0, 1, 1, 9, LOG); box(m, 23, 25, 0, 1, 1, 9, LOG); box(m, 4, 25, 8, 20, 1, 1, '#f4ecd8'); }
    else if (p === 'cali') { box(m, 6, 5, 0, 16, 18, 10, ADOBE); gable(m, 5, 4, 10, 18, 20, TILE, true); box(m, 6, 21, 10, 16, 2, 6, ADOBE); box(m, 11, 21, 16, 6, 2, 5, ADOBE); box(m, 13, 21, 17, 2, 2, 2, '#4a3426'); box(m, 12, 22, 0, 4, 1, 6, '#5a3c28'); put(m, 14, 22, 21, '#5a3c28'); put(m, 14, 22, 22, '#5a3c28'); }
    else { box(m, 5, 7, 0, 18, 14, 9, LOG); hip(m, 4, 6, 9, 20, 16, SHAKE); cyl(m, 14, 14, 13, 4.4, 5, PLANK); cyl(m, 14, 14, 18, 5, 5, ['#4f6f5c', '#456452'], 1); box(m, 14, 14, 23, 1, 1, 5, '#e8c65a'); box(m, 13, 14, 26, 3, 1, 1, '#e8c65a'); cyl(m, 21, 14, 11, 2.4, 6, PLANK); cyl(m, 21, 14, 17, 2.8, 3, ['#4f6f5c', '#456452'], .8); box(m, 12, 20, 0, 4, 1, 5, '#3d2a1e'); }
  } else if (id === 'trade') { const C = ['#c23a2e', '#e2952b', '#1e97a3', '#4460b4']; [[3, 3], [16, 3], [3, 16], [16, 16]].forEach(([x, y], i) => { for (const [a, b] of [[0, 0], [8, 0], [0, 8], [8, 8]]) box(m, x + a, y + b, 0, 1, 1, 8, '#7d6040'); for (let k = 0; k < 5; k++) box(m, x - 1 + k, y - 1 + k, 8 + k, 11 - 2 * k, 11 - 2 * k, 1, k % 2 ? '#f4ecd8' : C[i]); box(m, x + 2, y + 3, 0, 5, 3, 3, PLANK); }); }
  else if (id === 'learned') { box(m, 8, 8, 0, 12, 12, 8, ['#f4ecd8', '#ece2ca']); hip(m, 7, 7, 8, 14, 14, SHAKE); box(m, 13, 13, 12, 2, 2, 12, '#7d6040'); box(m, 9, 13, 22, 10, 1, 1, '#c23a2e'); box(m, 13, 9, 20, 1, 10, 1, '#4f6f5c'); put(m, 18, 13, 23, '#c23a2e'); box(m, 3, 21, 0, 4, 4, 5, SAIL); }
  else if (id === 'seen') { cyl(m, 14, 14, 0, 9, 4, STONE, 7); cyl(m, 14, 14, 4, 5, 12, STONE, 3.6); cyl(m, 14, 14, 16, 5, 1, LOG); cyl(m, 14, 14, 17, 3, 3, ['#ff9a3c', '#ffc65c', '#ff7a2c'], 1.6); cyl(m, 14, 14, 20, 1.4, 4, ['#ffe08a', '#ffc65c'], .6); }
  else { for (let i = 0; i < 28; i++) for (const [x, y] of [[i, 0], [i, 27], [0, i], [27, i]]) box(m, x, y, 0, 1, 1, 3, PLANK); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const x = 6 + a * 8, y = 6 + b * 8; cyl(m, x, y, 0, .9, 4, '#6b5140'); for (let k = 0; k < 6; k++) cyl(m, x, y, 4 + k, 3.6 * Math.sin((k + 1.3) / 7.4 * Math.PI), 1, (a + b) % 2 ? ['#f6cfd3', '#f1b9c2', '#fbe3e4'] : ['#6f9a45', '#7fa950', '#e4572e']); } }
  return m;
}
/* ----------------------------------------------------------------- units */
const SKIN = { rac: '#e8bd98', kash: '#a96f4a', artel: '#b9815a', cali: '#c99a72' };
function person(m, x, y, p, o) {
  o = o || {}; const P = D.PEOPLES[p], s = SKIN[p], coat = o.coat || P.color, leg = o.leg || { rac: '#3c4654', kash: '#b08a5c', artel: '#7a5a3c', cali: '#f0e6d2' }[p], z = o.z || 0;
  if (!o.noleg) { box(m, x, y, z, 2, 2, 3, leg); box(m, x, y + 3, z, 2, 2, 3, leg); }
  const b = z + (o.noleg ? 0 : 3);
  box(m, x - 1, y - 1, b, 4, 7, 5, coat);
  if (p === 'rac') { box(m, x - 1, y - 1, b, 4, 7, 1, P.dark); box(m, x + 2, y + 2, b + 1, 1, 1, 4, '#f4ecd8'); }
  if (p === 'kash') { box(m, x - 1, y - 1, b, 4, 7, 1, '#f4ecd8'); box(m, x + 2, y + 1, b + 3, 1, 3, 1, '#f4ecd8'); }
  if (p === 'artel') { box(m, x - 1, y - 1, b, 4, 7, 1, '#f4ecd8'); box(m, x - 1, y - 1, b + 3, 4, 7, 1, P.light); }
  if (p === 'cali') { box(m, x + 2, y, b, 1, 5, 4, '#f4ecd8'); box(m, x - 1, y - 1, b, 4, 7, 1, '#c23a2e'); }
  box(m, x, y - 2, b + 2, 2, 1, 2, coat); box(m, x, y + 6, b + 2, 2, 1, 2, coat); put(m, x, y - 2, b + 1, s); put(m, x, y + 6, b + 1, s);
  box(m, x - 1, y + 1, b + 5, 4, 3, 3, s); box(m, x + 2, y + 1, b + 6, 1, 1, 1, '#2a1c14'); box(m, x + 2, y + 3, b + 6, 1, 1, 1, '#2a1c14');
  const h = b + 8;
  if (o.hat === 'padre') { box(m, x - 1, y + 1, h, 4, 3, 1, '#4a3426'); }
  else if (p === 'rac') { box(m, x - 1, y, h - 1, 3, 5, 1, '#3a2a20'); box(m, x - 1, y, h, 4, 5, 2, ['#5a3f2c', '#4d3525']); }
  else if (p === 'kash') { box(m, x - 1, y, h - 2, 1, 5, 2, '#1f1713'); box(m, x - 1, y, h, 4, 5, 1, '#1f1713'); box(m, x - 1, y, h - 1, 4, 1, 1, '#f08a3c'); box(m, x - 1, y + 4, h - 1, 4, 1, 1, '#f08a3c'); box(m, x + 2, y, h, 1, 5, 1, '#f08a3c'); box(m, x - 1, y + 2, h + 1, 1, 1, 3, '#f4ecd8'); }
  else if (p === 'artel') { cyl(m, x + 1, y + 2.5, h - 1, 3.8, 1, '#ecd9a8'); cyl(m, x + 1, y + 2.5, h, 2.6, 3, ['#ecd9a8', '#1e97a3', '#ecd9a8', '#c23a2e'], 1); box(m, x + 4, y + 2, h - 1, 2, 1, 1, '#ecd9a8'); }
  else { cyl(m, x + 1, y + 2.5, h, 3.8, 1, '#2b2622'); cyl(m, x + 1, y + 2.5, h + 1, 2, 2, '#2b2622'); }
}
function horse(m, x, y, c) { for (const [a, b] of [[0, 0], [0, 3], [8, 0], [8, 3]]) box(m, x + a, y + b, 0, 1, 1, 4, '#3a261a'); box(m, x, y, 4, 10, 4, 4, c); box(m, x + 9, y + 1, 7, 2, 2, 4, c); box(m, x + 10, y + 1, 10, 4, 2, 2, c); box(m, x + 8, y + 1, 9, 1, 2, 3, '#2a1c14'); box(m, x - 1, y + 1, 4, 1, 2, 4, '#2a1c14'); }
function unit(p, type, boat) {
  const m = M(24, 24, type === 'brig' ? 30 : 26), P = D.PEOPLES[p];
  if (type === 'brig') {
    for (let z = 0; z < 6; z++) for (let i = 0; i < 24; i++) { const t = i / 23, hw = Math.min(5, 1.2 + 9 * Math.min(t * 1.6, (1 - t) * 3)) * (.72 + z * .06); box(m, i, Math.round(12 - hw), z, 1, Math.round(hw * 2), 1, z === 4 ? '#f4ecd8' : ['#5b3a28', '#6a4530']); }
    box(m, 2, 8, 6, 20, 8, 1, PLANK); for (const x of [5, 10, 15]) { put(m, x, 7, 4, '#1d1d1d'); put(m, x, 16, 4, '#1d1d1d'); }
    for (const [x, h] of [[8, 22], [16, 20]]) { box(m, x, 12, 6, 1, 1, h, '#6b4a33'); box(m, x + 1, 5, 9, 1, 14, 6, SAIL); box(m, x + 1, 7, 16, 1, 10, 5, SAIL); }
    box(m, 1, 12, 7, 1, 1, 7, '#6b4a33'); box(m, 0, 11, 11, 2, 1, 3, P.color); box(m, 9, 12, 26, 4, 1, 2, P.color); return m;
  }
  if (boat) {
    if (p === 'artel') { for (let i = 0; i < 24; i++) { const hw = i < 3 || i > 20 ? 1 : i < 6 || i > 17 ? 2 : 3; box(m, i, 12 - hw, 0, 1, hw * 2, 2, ['#dcc79a', '#d0ba8a', '#e6d3a8']); } box(m, 7, 10, 2, 3, 4, 1, '#3a2a1c'); box(m, 14, 10, 2, 3, 4, 1, '#3a2a1c'); person(m, 14, 9, p, { noleg: 1, z: 2 }); person(m, 7, 9, p, { noleg: 1, z: 2, coat: P.dark }); box(m, 15, 2, 5, 1, 20, 1, '#a47a52'); box(m, 15, 1, 5, 1, 3, 2, '#e8d2a2'); box(m, 15, 20, 5, 1, 3, 2, '#e8d2a2'); }
    else if (p === 'kash') { for (let i = 2; i < 22; i++) box(m, i, 8, 0, 1, 8, 2, ['#c0a468', '#a98d52', '#8f9a4c']); box(m, 0, 9, 1, 3, 6, 3, ['#c0a468', '#a98d52']); box(m, 21, 9, 1, 3, 6, 3, ['#c0a468', '#a98d52']); person(m, 11, 9, p, { noleg: 1, z: 2 }); box(m, 13, 4, 4, 1, 1, 9, '#a47a52'); }
    else { for (let z = 0; z < 4; z++) for (let i = 1; i < 23; i++) { const hw = Math.min(4, 1 + Math.min(i, 23 - i) * .8); box(m, i, Math.round(12 - hw), z, 1, Math.round(hw * 2), 1, z < 1 || Math.abs(hw) < 2 ? LOG : LOG); if (z > 1 && i > 2 && i < 21) box(m, i, Math.round(12 - hw) + 1, z, 1, Math.max(0, Math.round(hw * 2) - 2), 1, null); } person(m, 9, 9, p, { noleg: 1, z: 1 }); box(m, 16, 12, 1, 1, 1, 16, '#6b4a33'); box(m, 15, 7, 7, 1, 10, 8, SAIL); }
    return m;
  }
  if (type === 'hand') { person(m, 10, 9, p); if (p === 'rac') { box(m, 12, 16, 3, 1, 1, 9, '#7d6040'); box(m, 12, 16, 10, 3, 1, 2, '#a8b0b0'); } else if (p === 'kash') box(m, 12, 16, 0, 1, 1, 17, '#a47a52'), put(m, 12, 16, 17, '#2a2a2a'); else if (p === 'artel') { box(m, 5, 16, 8, 15, 1, 1, '#a47a52'); box(m, 19, 16, 8, 2, 1, 1, '#f4ecd8'); } else { box(m, 12, 16, 0, 1, 1, 18, '#7d6040'); box(m, 12, 16, 16, 1, 1, 3, '#c9d0d0'); } }
  if (type === 'shooter') { person(m, 9, 9, p); if (p === 'kash') { for (let k = 0; k < 13; k++) put(m, 13 + Math.round(2.4 * Math.sin(k / 12 * Math.PI)), 15, 3 + k, '#a47a52'); box(m, 13, 15, 4, 1, 1, 11, '#f4ecd8'); } else if (p === 'artel') { box(m, 6, 16, 11, 14, 1, 1, '#a47a52'); box(m, 7, 16, 10, 5, 1, 1, '#c23a2e'); } else { box(m, 8, 15, 7, 3, 1, 2, '#6b4a33'); box(m, 11, 15, 8, 10, 1, 1, '#4b5054'); } }
  if (type === 'guard') { person(m, 9, 9, p, { coat: { rac: P.dark, kash: '#c9a36c', artel: '#c8a878', cali: '#d8b98a' }[p] }); if (p === 'cali') { cyl(m, 14, 9.5, 4, 0, 1, P.color); box(m, 13, 7, 3, 1, 6, 7, '#f4ecd8'); box(m, 13, 8, 4, 1, 4, 5, P.color); } else { box(m, 13, 7, 2, 1, 7, 10, p === 'rac' ? LOG : P.color); box(m, 14, 9, 5, 1, 3, 4, P.light); } box(m, 12, 16, 0, 1, 1, 17, '#7d6040'); box(m, 12, 16, 16, 1, 1, 3, '#c9d0d0'); }
  if (type === 'envoy') { person(m, 10, 9, p, p === 'cali' ? { coat: '#8b8f94', leg: '#8b8f94', hat: 'padre' } : { coat: P.light }); box(m, 12, 16, 0, 1, 1, 15, '#7d6040'); box(m, 13, 16, 9, 6, 1, 5, '#fffaf0'); box(m, 14, 16, 11, 4, 1, 1, P.color); box(m, 12, 5, 3, 3, 3, 3, ['#c98f5a', '#b57d4b']); }
  if (type === 'rider') { horse(m, 5, 10, { rac: '#6b4530', kash: '#d8c6a4', artel: '#8a8a86', cali: '#a8623a' }[p]); person(m, 9, 9, p, { noleg: 1, z: 8 }); if (p === 'cali') { box(m, 12, 17, 12, 11, 1, 1, '#7d6040'); box(m, 19, 17, 13, 3, 1, 2, '#c23a2e'); } else box(m, 12, 17, 6, 1, 1, 14, '#a47a52'); }
  if (type === 'cannon') { cyl(m, 0, 0, 0, 0, 1, '#000'); for (const y of [7, 15]) for (let a = 0; a < 24; a++) { const t = a / 24 * 6.283; for (const r of [3.4, 2.6]) put(m, 11.5 + Math.cos(t) * r, y, 3.5 + Math.sin(t) * r, '#5a3c28'); } box(m, 6, 10, 3, 9, 3, 2, LOG); box(m, 7, 10, 5, 14, 3, 3, ['#b08a3c', '#a07c34']); put(m, 21, 11, 6, '#1d1d1d'); person(m, 2, 9, p); }
  if (type === 'great') { person(m, 13, 9, p); person(m, 7, 4, p, { coat: P.dark }); person(m, 7, 14, p, { coat: P.light }); box(m, 4, 11, 0, 1, 1, 25, '#5c4632'); box(m, 5, 11, 18, 10, 1, 6, P.color); box(m, 6, 11, 20, 7, 1, 2, P.light); }
  return m;
}

/* --------------------------------------------------------------- library */
const make = {
  tree0: () => redwood(25, 0), tree1: () => redwood(20, 1), tree2: () => redwood(29, 2), oak: () => oak(false, 0), acorn: () => oak(true, 1), mountain, elk, seed, soil, fish,
  otter: () => otters(3), otter1: () => otters(1), otter2: () => otters(2), farm, sawyer, ranch, mill, workshop, tannery, village: () => settlement(null, 1, 0, '#f4ecd8'), open: openSite, story: cairn, trail,
  wall: () => settlement('rac', 0, 1, '#c23a2e'), hut: () => settlement('kash', 0, 0, null), boat: () => unit('artel', 'hand', true)
};
S.model = function (name) {
  if (S.models[name]) return S.models[name];
  let m, a = name.split(':');
  if (make[name]) m = make[name]();
  else if (a[0] === 'city') m = settlement(a[1], +a[2], +a[3], D.PEOPLES[a[4]].color);   // builders, size, wall, holders
  else if (a[0] === 'unit') m = unit(a[1], a[2], a[3] === 'boat');
  else if (a[0] === 'mon') m = monument(a[1], a[2]);
  else throw Error('no model ' + name);
  return S.models[name] = slice(m);
};
const shadeCache = {};
function shade(hex, f) { const k = hex + f; if (shadeCache[k]) return shadeCache[k]; const n = parseInt(hex.slice(1), 16), q = [n >> 16, n >> 8 & 255, n & 255].map((v, i) => Math.max(0, Math.min(255, Math.round(v * f + (f < 1 ? [0, 4, 14][i] * (1 - f) * 2 : 0))))); return shadeCache[k] = 'rgb(' + q + ')'; }
function slice(m) { // each layer becomes two small canvases: lit top, shaded sides
  const L = []; let top = 0;
  for (let z = 0; z < m.h; z++) {
    const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = b.width = m.w; a.height = b.height = m.d;
    const g = a.getContext('2d'), k = b.getContext('2d'); let any = false;
    for (let y = 0; y < m.d; y++) for (let x = 0; x < m.w; x++) {
      const c = at(m, x, y, z); if (!c) continue; any = true;
      const over = at(m, x, y, z + 1) ? .8 : 1.06; g.fillStyle = shade(c, over); g.fillRect(x, y, 1, 1);
      const ex = !at(m, x + 1, y, z) || !at(m, x - 1, y, z), ey = !at(m, x, y + 1, z) || !at(m, x, y - 1, z);
      k.fillStyle = shade(c, ey && !ex ? .6 : ex && !ey ? .8 : .7); k.fillRect(x, y, 1, 1);
    }
    if (any) top = z + 1; L.push([a, b]);
  }
  return { w: m.w, d: m.d, h: top, L };
}
S.TILT = 0.58;
// Render a stack to a canvas. px = screen pixels per voxel. Returns {c, ax, ay}: canvas and its foot point.
S.render = function (name, ang, px) {
  const A = 64, qa = ((Math.round(ang / (Math.PI * 2) * A) % A) + A) % A, qp = Math.max(1, Math.round(px * 8) / 8), k = name + '|' + qa + '|' + qp;
  let r = S.cache.get(k); if (r) return r;
  if (S.cache.size > 1400) S.cache.clear();
  const m = S.model(name), R = Math.hypot(m.w, m.d) / 2 * qp, vz = qp * .84, a = qa / A * Math.PI * 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(R * 2) + 2; c.height = Math.ceil(R * 2 * S.TILT + m.h * vz) + 3;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; const ax = c.width / 2, ay = c.height - R * S.TILT - 1;
  const cs = Math.cos(a), sn = Math.sin(a), st = Math.max(1, Math.ceil(vz));
  for (let z = 0; z < m.h; z++) for (let i = 0; i <= st; i++) {
    g.setTransform(cs * qp, sn * qp * S.TILT, -sn * qp, cs * qp * S.TILT, ax, ay - z * vz - vz * i / st);
    g.drawImage(m.L[z][i === st ? 0 : 1], -m.w / 2, -m.d / 2);
  }
  r = { c, ax, ay }; S.cache.set(k, r); return r;
};
// A still picture of a model for buttons and cards, cropped to what is really there
const icons = {};
S.icon = function (name, size) {
  const k = name + size; if (icons[k]) return icons[k];
  const r = S.render(name, name.startsWith('unit') && !name.includes('boat') && !name.includes('brig') ? 1.1 : .7, 4), w = r.c.width, h = r.c.height, a = r.c.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const o = document.createElement('canvas'), n = o.width = o.height = size * 2, bw = x1 - x0 + 1, bh = y1 - y0 + 1, f = Math.min((n - 4) / bw, (n - 4) / bh, 1.6), g = o.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(r.c, x0, y0, bw, bh, (n - bw * f) / 2, (n - bh * f) / 2, bw * f, bh * f);
  return icons[k] = o.toDataURL();
};
root.FRSprites = S;
})(window);
