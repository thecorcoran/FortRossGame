/* Draws the board: terrain slabs, stacks, fog bank, borders, markers, and the small animations. */
(function (root) {
'use strict';
const D = root.FRData, E = root.FREngine, S = root.FRSprites;
const R = { view: { x: 8.5, y: 8.5, zoom: 62, rot: Math.PI / 4 }, sel: null, moves: null, targets: null, tips: [], pos: new Map(), ghosts: [], pops: [], puffs: [], fade: new Map(), known: null, dirty: true, lunge: new Map(), all: false, eye: null, calm: false };
let cv, g, W = 0, H = 0, dpr = 1, base, bg, baseKey = '', ver = 0;
const TILT = S.TILT, ZK = .84;
const TOP = { '=': '#2c6276', '-': '#4b9aa3', p: '#a3b45c', g: '#c2b962', o: '#aba951', f: '#7d9857', m: '#9a9a68', r: '#62abb4' };
const SIDE = { p: '#c6a878', g: '#a98a5c', o: '#9c8257', f: '#8a6b4b', m: '#8b8069', r: '#a98a5c' };
const FOG = '#dbe3df';

R.init = function (canvas) { cv = canvas; g = cv.getContext('2d'); base = document.createElement('canvas'); bg = base.getContext('2d'); R.resize(); makeCloud(); };
R.resize = function () { dpr = Math.min(2, root.devicePixelRatio || 1); W = root.innerWidth; H = root.innerHeight; for (const c of [cv, base]) { c.width = W * dpr; c.height = H * dpr; } R.touch(); };
R.touch = function () { ver++; R.dirty = true; };
let cloud = [];
function makeCloud() {
  for (let k = 0; k < 3; k++) {
    const c = document.createElement('canvas'); c.width = 200; c.height = 150; const q = c.getContext('2d');
    const P = [[60, 88, 40], [100, 78, 50], [142, 90, 38], [82, 100, 40], [122, 102, 40]].map(a => [a[0] + (k * 13 % 9) - 4, a[1] + (k * 7 % 8), a[2]]);
    for (const [x, y, r] of P) { q.fillStyle = '#c3cfcb'; q.beginPath(); q.ellipse(x, y + 8, r, r * .72, 0, 0, 7); q.fill(); }
    for (const [x, y, r] of P) { q.fillStyle = '#e6ecea'; q.beginPath(); q.ellipse(x, y, r * .97, r * .68, 0, 0, 7); q.fill(); }
    for (const [x, y, r] of P) { q.fillStyle = '#f6f9f7'; q.beginPath(); q.ellipse(x - 4, y - 9, r * .74, r * .42, 0, 0, 7); q.fill(); }
    cloud.push(c);
  }
}
/* ------------------------------------------------------------ projection */
const hOf = t => t === '=' ? -.06 : t === '-' ? 0 : .1 + D.TERRAIN[t].h * .62;
R.project = function (x, y, z) { const v = R.view, dx = x - v.x, dy = y - v.y, c = Math.cos(v.rot), s = Math.sin(v.rot); return [W / 2 + (dx * c - dy * s) * v.zoom, R.mid() + (dx * s + dy * c) * v.zoom * TILT - (z || 0) * v.zoom * ZK]; };
R.mid = () => H * .46;
R.unproject = function (sx, sy, z) { const v = R.view, a = (sx - W / 2) / v.zoom, b = (sy - R.mid() + (z || 0) * v.zoom * ZK) / v.zoom / TILT, c = Math.cos(v.rot), s = Math.sin(v.rot); return [v.x + a * c + b * s, v.y - a * s + b * c]; };
const depth = (x, y) => x * Math.sin(R.view.rot) + y * Math.cos(R.view.rot);
R.pick = function (G, sx, sy) { // nearest-to-viewer tile whose top contains the point
  let best = null, bd = -1e9;
  for (const t of G.tiles) { const [x, y] = R.unproject(sx, sy, hOf(t.t)); if (Math.abs(x - t.x) <= .5 && Math.abs(y - t.y) <= .5) { const d = depth(t.x, t.y); if (d > bd) { bd = d; best = t; } } }
  return best;
};
R.pickUnit = function (G, sx, sy) { let b = null, bd = -1e9; for (const u of G.units) { if (!seen(G, u.x, u.y)) continue; const [x, y] = R.project(u.x, u.y, hOf(E.tile(G, u.x, u.y).t)); const z = R.view.zoom; if (Math.abs(sx - x) < z * .26 && sy < y + z * .1 && sy > y - z * .72) { const d = depth(u.x, u.y); if (d > bd) { bd = d; b = u; } } } return b; };
const seen = (G, x, y) => R.all || (R.eye && E.sees(G, R.eye, x, y));
R.seen = seen;

/* --------------------------------------------------------------- terrain */
function mix(a, b, f) { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), m = k => Math.round((p >> k & 255) * (1 - f) + (q >> k & 255) * f); return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')'; }
const ED = [[1, 0, [.5, -.5], [.5, .5]], [0, 1, [.5, .5], [-.5, .5]], [-1, 0, [-.5, .5], [-.5, -.5]], [0, -1, [-.5, -.5], [.5, -.5]]];
function quad(c, a, b, d, e, fill) { c.fillStyle = fill; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill(); }
function drawBase(G) {
  const v = R.view, k = [v.x, v.y, v.zoom, v.rot, ver, W, H].join();
  if (k === baseKey) return; baseKey = k;
  bg.setTransform(dpr, 0, 0, dpr, 0, 0); bg.fillStyle = FOG; bg.fillRect(0, 0, W, H);
  const ord = order(G), P = R.project, m = v.zoom;
  for (const t of ord) {
    const [cx, cy] = P(t.x, t.y, 0); if (cx < -m || cx > W + m || cy < -m || cy > H + m) continue;
    if (!seen(G, t.x, t.y)) continue;
    const h = hOf(t.t), n = ((t.x * 7 + t.y * 13) % 5) / 5, wat = D.TERRAIN[t.t].water;
    for (const [dx, dy, a, b] of ED) { // cliff faces that look toward us
      if (dx * Math.sin(v.rot) + dy * Math.cos(v.rot) <= .001) continue;
      const q = E.tile(G, t.x + dx, t.y + dy), qh = q && seen(G, q.x, q.y) ? hOf(q.t) : -.12; if (qh >= h) continue;
      const lit = dx * Math.cos(v.rot) - dy * Math.sin(v.rot) > 0 ? .28 : .1;
      quad(bg, P(t.x + a[0], t.y + a[1], h), P(t.x + b[0], t.y + b[1], h), P(t.x + b[0], t.y + b[1], qh), P(t.x + a[0], t.y + a[1], qh), mix(wat ? '#2a5a6a' : SIDE[t.t], '#1f2a2c', lit));
    }
    const pts = [P(t.x - .5, t.y - .5, h), P(t.x + .5, t.y - .5, h), P(t.x + .5, t.y + .5, h), P(t.x - .5, t.y + .5, h)];
    const fill = mix(TOP[t.t], (t.x + t.y) % 2 ? '#ffffff' : '#20302c', (t.x + t.y) % 2 ? .05 : .035 + n * .03);
    quad(bg, ...pts, fill); bg.strokeStyle = fill; bg.lineWidth = .8; bg.stroke();
    if (t.tended && !t.imp) { bg.fillStyle = 'rgba(60,42,28,.16)'; bg.fill(); }
    // speckle: grass, needles, gravel
    if (!wat && m > 40) for (let i = 0; i < 7; i++) { const a = ((t.x * 31 + t.y * 17 + i * 37) % 80) / 100 - .4, b = ((t.x * 13 + t.y * 41 + i * 53) % 80) / 100 - .4, [x, y] = P(t.x + a, t.y + b, h); bg.fillStyle = i % 2 ? 'rgba(255,255,230,.22)' : 'rgba(40,60,30,.16)'; bg.fillRect(x, y, m * .035, m * .025); }
    // surf where water meets land
    if (wat) for (const [dx, dy, a, b] of ED) { const q = E.tile(G, t.x + dx, t.y + dy); if (!q || D.TERRAIN[q.t].water || q.t === 'r') continue; const f = .82; const A = P(t.x + a[0] * (dx ? 1 : 1), t.y + a[1], h), B = P(t.x + b[0], t.y + b[1], h), C = P(t.x + b[0] * (dx ? f : 1), t.y + b[1] * (dy ? f : 1), h), Dd = P(t.x + a[0] * (dx ? f : 1), t.y + a[1] * (dy ? f : 1), h); quad(bg, A, B, C, Dd, 'rgba(244,250,247,.55)'); }
  }
  // borders
  bg.lineCap = 'round';
  for (const t of ord) {
    const o = E.ownerOf(G, t); if (!o || !seen(G, t.x, t.y)) continue; const h = hOf(t.t), c = D.PEOPLES[o].color;
    bg.globalAlpha = .1; quad(bg, P(t.x - .5, t.y - .5, h), P(t.x + .5, t.y - .5, h), P(t.x + .5, t.y + .5, h), P(t.x - .5, t.y + .5, h), c); bg.globalAlpha = 1;
    for (const [dx, dy, a, b] of ED) { const q = E.tile(G, t.x + dx, t.y + dy); if (q && E.ownerOf(G, q) === o) continue; const i = .455 / .5, A = P(t.x + a[0] * i, t.y + a[1] * i, h), B = P(t.x + b[0] * i, t.y + b[1] * i, h); for (const [w, s] of [[m * .085, 'rgba(255,255,255,.75)'], [m * .05, c]]) { bg.lineWidth = w; bg.strokeStyle = s; bg.beginPath(); bg.moveTo(A[0], A[1]); bg.lineTo(B[0], B[1]); bg.stroke(); } }
  }
}
let ordKey = '', ordList = [];
function order(G) { const k = R.view.rot.toFixed(3) + G.seed + G.map; if (k !== ordKey) { ordKey = k; ordList = G.tiles.slice().sort((a, b) => depth(a.x, a.y) - depth(b.x, b.y)); } return ordList; }

/* --------------------------------------------------------------- objects */
function stack(name, wx, wy, wz, scale, turn, alpha, shadow) {
  const v = R.view, [x, y] = R.project(wx, wy, wz); if (x < -90 || x > W + 90 || y < -60 || y > H + 130) return;
  const px = v.zoom / 28 * scale * dpr, r = S.render(name, v.rot + (turn || 0), px);
  if (shadow) { g.fillStyle = 'rgba(25,35,30,.22)'; g.beginPath(); g.ellipse(x + v.zoom * .03, y + v.zoom * .02, v.zoom * shadow, v.zoom * shadow * TILT, 0, 0, 7); g.fill(); }
  if (alpha !== undefined) g.globalAlpha = alpha;
  g.drawImage(r.c, x - r.ax / dpr, y - r.ay / dpr, r.c.width / dpr, r.c.height / dpr); g.globalAlpha = 1;
}
const TREES = [[-.24, -.22, 0], [.24, -.08, 2], [-.06, .25, 1], [.28, .3, 1], [-.32, .1, 1]];
function citySize(c) { return c.lvl < 3 ? 0 : c.lvl < 5 ? 1 : 2; }
R.cityModel = c => 'city:' + (c.home || (c.kind === 'village' ? 'kash' : c.owner)) + ':' + citySize(c) + ':' + (c.wall ? 1 : 0) + ':' + c.owner;
R.unitModel = (G, u) => { const b = u.type !== 'brig' && E.aboard(G, u); return 'unit:' + u.owner + ':' + (b ? 'hand:boat' : u.type); };

R.draw = function (G, now) {
  drawBase(G); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const v = R.view, z = v.zoom, P = R.project, tt = R.calm ? 0 : now / 1000, L = [];
  const push = (x, y, f, b) => L.push([depth(x, y) + (b || 0), f]);
  // swell on the water
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = Math.max(1, z * .02);
  for (const t of G.tiles) if (D.TERRAIN[t.t].water && seen(G, t.x, t.y)) for (let i = 0; i < 2; i++) {
    const ph = Math.sin(tt * .8 + t.x * 1.7 + t.y * 2.3 + i * 2.4), [x, y] = P(t.x - .15 + i * .32, t.y - .2 + i * .4 + ph * .04, hOf(t.t)); if (x < -20 || x > W + 20 || y < 0 || y > H) continue;
    const w = z * (.09 + .03 * ph); g.globalAlpha = .45 + .4 * ph; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - z * .035, x + w, y); g.stroke();
  } g.globalAlpha = 1;
  // move markers and selection lie flat, under everything that stands up
  if (R.sel) flat(G, R.sel.x, R.sel.y, '#ffffff', z * .05, .47);
  // things
  for (const t of G.tiles) {
    const vis = seen(G, t.x, t.y), i = t.y * 18 + t.x;
    if (!vis) { push(t.x, t.y, () => puff(t.x, t.y, 1, tt), .2); continue; }
    if (R.fade.has(i)) { const f = 1 - (now - R.fade.get(i)) / 520; if (f <= 0) R.fade.delete(i); else push(t.x, t.y, () => puff(t.x, t.y, f, tt), .3); }
    const h = hOf(t.t), n = (t.x * 5 + t.y * 3) % 4;
    if (t.imp) push(t.x, t.y, () => stack(t.imp.startsWith('mon_') ? 'mon:' + t.imp.slice(4) + ':' + t.monBy : t.imp, t.x, t.y, h, 1, 0, undefined, .4));
    else if (t.t === 'm') push(t.x, t.y, () => stack('mountain', t.x, t.y, h - .02, 1.08, n * 1.57));
    if (t.t === 'f') { const k = t.imp || t.res || t.story ? 2 : 4; for (let q = 0; q < k; q++) { const T = TREES[(q + (k === 2 ? 0 : n)) % 5]; push(t.x + T[0], t.y + T[1], () => stack('tree' + (T[2] + n) % 3, t.x + T[0], t.y + T[1], h, .72, 0, undefined, .13)); } }
    if (t.t === 'o' && !t.imp && !E.cityAt(G, t.x, t.y) && !t.site) { const a = t.res === 'acorn'; push(t.x - .12, t.y - .12, () => stack(a ? 'acorn' : 'oak', t.x - .12, t.y - .12, h, a ? 1.05 : .8, n, undefined, .2)); if (a) push(t.x + .24, t.y + .22, () => stack('acorn', t.x + .24, t.y + .22, h, .75, n + 1, undefined, .14)); }
    if (t.res && t.res !== 'acorn') { const w = D.TERRAIN[t.t].water, b = w ? Math.sin(tt * 1.5 + t.x + t.y) * .015 : 0, nm = t.res === 'otter' ? (t.pods === 3 ? 'otter' : 'otter' + t.pods) : t.res; const off = t.t === 'f' ? .18 : 0; push(t.x + off, t.y + off, () => stack(nm, t.x + off, t.y + off, h + b, t.res === 'soil' ? 1.15 : 1.1, t.res === 'elk' ? n : 0), -.05); }
    if (t.story) push(t.x, t.y, () => stack('story', t.x + (t.t === 'm' ? .25 : 0), t.y + (t.t === 'm' ? .3 : 0), h, t.t === 'm' ? .9 : 1.1, 0, t.story.by[R.eye] ? .55 : 1, .15), .1);
    if (t.site) push(t.x, t.y, () => stack(t.site.kind === 'open' ? 'open' : 'village', t.x, t.y, h, 1, 0, undefined, .3));
  }
  for (let x = -2; x < 20; x++) for (let y = -2; y < 20; y++) if (x < 0 || y < 0 || x > 17 || y > 17) push(x, y, () => puff(x, y, 1, tt), .2);
  for (const c of G.cities) if (seen(G, c.x, c.y)) push(c.x, c.y, () => stack(R.cityModel(c), c.x, c.y, hOf(E.tile(G, c.x, c.y).t), 1, 0, undefined, .42), -.02);
  const units = G.units.concat(R.ghosts.map(q => q.u));
  for (const u of units) {
    const o = R.pos.get(u.id), x = o ? o[0] : u.x, y = o ? o[1] : u.y; if (!seen(G, Math.round(x), Math.round(y))) continue;
    const lu = R.lunge.get(u.id) || [0, 0], wx = x + lu[0], wy = y + lu[1], ht = lerpH(G, x, y), mine = u.owner === R.eye && G.order[G.cur] === R.eye && !R.busy, ready = mine && (!u.moved || (!u.acted && E.targets(G, u).length > 0));
    const hop = ready && !R.calm ? Math.abs(Math.sin(tt * 2.6 + u.id)) * .05 : 0, c = E.cityAt(G, u.x, u.y);
    push(wx, wy, () => {
      const [sx, sy] = P(wx, wy, ht); g.fillStyle = D.PEOPLES[u.owner].color; g.globalAlpha = .85; g.beginPath(); g.ellipse(sx, sy, z * .25, z * .25 * TILT, 0, 0, 7); g.fill(); g.globalAlpha = 1; g.lineWidth = Math.max(1, z * .025); g.strokeStyle = ready ? '#fff' : 'rgba(255,255,255,.4)'; g.stroke();
      stack(o ? 'unit:' + u.owner + ':' + (u.type !== 'brig' && D.TERRAIN[(E.tile(G, Math.round(x), Math.round(y)) || { t: 'p' }).t].water ? 'hand:boat' : u.type) : R.unitModel(G, u), wx, wy, ht + hop, u.type === 'great' ? 1.35 : 1.18, u.face, mine && !ready ? .82 : 1);
      hpBadge(u, sx, sy);
    }, c ? .35 : .12);
  }
  L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1]();
  if (R.moves) for (const j of R.moves.keys()) { const x = j % 18, y = Math.floor(j / 18); dot(x, y, seen(G, x, y) ? hOf(G.tiles[j].t) : .3); }
  for (const c of G.cities) if (seen(G, c.x, c.y)) label(G, c);
  for (const t of G.tiles) if (t.site && seen(G, t.x, t.y)) siteLabel(t);
  if (R.targets) for (const [u, p] of R.targets) { const [x, y] = P(u.x, u.y, hOf(E.tile(G, u.x, u.y).t)); g.strokeStyle = '#d3341f'; g.lineWidth = Math.max(2, z * .05); g.beginPath(); g.ellipse(x, y, z * .36, z * .36 * TILT, 0, 0, 7); g.stroke(); tag(x, y - z * .95, (p.kill ? 'defeat' : '−' + p.hit) + (p.back ? '  (you −' + p.back + ')' : ''), '#d3341f', '#fff'); }
  for (const q of R.tips) { const t = q.t, [x, y] = P(t.x, t.y, hOf(t.t)); const b = R.calm ? 0 : Math.sin(tt * 3 + t.x) * 2, r = Math.max(9, z * .15); g.fillStyle = '#fffdf6'; g.strokeStyle = '#e0701f'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - z * .5 + b, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#c4570d'; g.font = '700 ' + Math.round(r * 1.25) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.s, x, y - z * .5 + b + .5); }
  // smoke, sparks, floating words
  R.puffs = R.puffs.filter(q => now - q.t < q.life); for (const q of R.puffs) { const f = (now - q.t) / q.life; if (f < 0) continue; const [x, y] = P(q.x + q.vx * f, q.y + q.vy * f, q.z + q.vz * f); g.globalAlpha = (1 - f) * q.a; g.fillStyle = q.c; g.beginPath(); g.arc(x, y, z * (q.r + q.gr * f), 0, 7); g.fill(); } g.globalAlpha = 1;
  R.pops = R.pops.filter(q => now - q.t < 1300); for (const q of R.pops) { const f = (now - q.t) / 1300; if (f < 0) continue; const [x, y] = P(q.x, q.y, .5 + f * .6); g.globalAlpha = f < .75 ? 1 : (1 - f) * 4; tag(x, y - z * .4, q.s, q.c, '#fff'); g.globalAlpha = 1; }
};
function lerpH(G, x, y) { const a = E.tile(G, Math.floor(x), Math.floor(y)) || E.tile(G, Math.round(x), Math.round(y)), b = E.tile(G, Math.ceil(x), Math.ceil(y)) || a, f = Math.max(x - Math.floor(x), y - Math.floor(y)); return hOf(a.t) * (1 - f) + hOf(b.t) * f; }
function puff(x, y, f, tt) { const z = R.view.zoom, b = Math.sin(tt * .5 + x * 1.3 + y * .9) * .05, [sx, sy] = R.project(x + b + ((x * 37 + y * 61) % 7) * .05, y - b + ((x * 53 + y * 29) % 7) * .05, .3); const q = Math.abs((x * 73 + y * 151 + x * y * 7) % 10) / 10, w = z * (1.75 + q * .75) * (2 - f), h = w * .75; if (sx < -w || sx > W + w || sy < -h || sy > H + h) return; g.globalAlpha = f; g.drawImage(cloud[((x * 5 + y * 3) % 3 + 3) % 3], sx - w / 2, sy - h * .62, w, h); g.globalAlpha = 1; }
function flat(G, x, y, c, w, s) { const h = hOf(E.tile(G, x, y).t), P = R.project; g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (const [i, q] of [[-s, -s], [s, -s], [s, s], [-s, s]].entries()) { const a = P(x + q[0], y + q[1], h); i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]); } g.closePath(); g.stroke(); }
function dot(x, y, h) { const z = R.view.zoom, [a, b] = R.project(x, y, h); g.lineWidth = z * .12; g.strokeStyle = 'rgba(28,74,73,.55)'; g.beginPath(); g.ellipse(a, b, z * .27, z * .27 * TILT, 0, 0, 7); g.stroke(); g.lineWidth = z * .065; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); }
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function tag(x, y, s, bgc, fg) { const f = Math.max(11, Math.min(15, R.view.zoom * .2)); g.font = '700 ' + f + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width + f; rr(x - w / 2, y - f * .8, w, f * 1.6, f * .5); g.fillStyle = bgc; g.fill(); g.fillStyle = fg; g.fillText(s, x, y + .5); }
function hpBadge(u, sx, sy) { const z = R.view.zoom; if (z < 34) return; const r = Math.max(7.5, z * .125), x = sx + z * .26, y = sy - z * .06; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fffdf6'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = D.PEOPLES[u.owner].dark; g.stroke(); g.fillStyle = u.hp < u.max * .5 ? '#c22f1a' : '#21302f'; g.font = '700 ' + Math.round(r * 1.25) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.max(0, u.hp), x, y + .5); if (u.vet) { g.fillStyle = '#e0701f'; g.beginPath(); g.arc(x + r * .8, y - r * .8, r * .4, 0, 7); g.fill(); } }
const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
function label(G, c) {
  const z = R.view.zoom; if (z < 36) return; const [x, y0] = R.project(c.x, c.y, hOf(E.tile(G, c.x, c.y).t)), f = Math.max(11, Math.min(15, z * .19)), y = y0 + z * .36, P = D.PEOPLES[c.owner];
  g.font = '600 ' + f + 'px ' + SERIF; g.textAlign = 'left'; g.textBaseline = 'middle'; const tw = g.measureText(c.name).width, w = tw + f * 2.3, h = f * 1.55, X = x - w / 2;
  rr(X, y - h / 2, w, h, h / 2); g.fillStyle = P.color; g.fill(); g.fillStyle = P.dark; g.beginPath(); g.arc(X + h / 2, y, h / 2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(c.name, X + h + f * .15, y + .5); g.textAlign = 'center'; g.fillText(c.lvl, X + h / 2, y + .5);
  if (c.owner === R.eye || R.all) { const n = E.need(c), bw = w * .8, seg = bw / n; for (let i = 0; i < n; i++) { g.fillStyle = i < c.pop ? '#fffdf6' : 'rgba(33,48,47,.45)'; g.fillRect(x - bw / 2 + i * seg + .5, y + h * .62, seg - 1.5, Math.max(3, f * .28)); } }
}
function siteLabel(t) { const z = R.view.zoom; if (z < 46) return; const [x, y] = R.project(t.x, t.y, hOf(t.t)), f = Math.max(10.5, Math.min(13, z * .17)); g.font = 'italic 600 ' + f + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,253,246,.85)'; g.lineJoin = 'round'; g.strokeText(t.site.name, x, y + z * .32); g.fillStyle = '#21302f'; g.fillText(t.site.name, x, y + z * .32); }
R.pop = (x, y, s, c, delay) => R.pops.push({ x, y, s, c, t: performance.now() + (delay || 0) });
R.smoke = (x, y, kind) => { const n = performance.now(); for (let i = 0; i < (kind === 'fire' ? 26 : 14); i++) { const a = Math.random() * 6.3, r = Math.random(); R.puffs.push({ x: x + (kind === 'fire' ? (Math.random() - .5) * .7 : 0), y: y + (kind === 'fire' ? (Math.random() - .5) * .7 : 0), z: .25, vx: Math.cos(a) * .35 * r, vy: Math.sin(a) * .35 * r, vz: .3 + r * .7, r: .05, gr: .14, a: .8, c: kind === 'gun' ? '#f3f3ee' : kind === 'fire' ? ['#ff8a2c', '#ffc65c', '#6b6660'][i % 3] : ['#f2912b', '#fffdf6', '#e7c04d'][i % 3], t: n + (kind === 'fire' ? i * 22 : 0), life: 650 + r * 500 }); } };
R.size = () => [W, H];
root.FRRender = R;
})(window);
