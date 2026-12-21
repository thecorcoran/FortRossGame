/* Rules engine. No DOM in here: it runs in the browser and in Node (see tests/sim.js).
   State is one plain object (G) that can be saved with JSON.stringify.
   Anything the screen should animate is pushed to E.fx, which the UI drains. */
(function (root) {
'use strict';
const D = root.FRData || require('./data.js');
const E = { fx: [] };

/* -------------------------------------------------------------- utilities */
const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
E.cheb = cheb;
function rnd(G) {                       // mulberry32, state kept in the save
  G.rs = (G.rs + 0x6D2B79F5) | 0;
  let t = Math.imul(G.rs ^ (G.rs >>> 15), 1 | G.rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
E.rnd = rnd;
const pick = (G, a) => a[Math.floor(rnd(G) * a.length)];
const inb = (G, x, y) => x >= 0 && y >= 0 && x < G.w && y < G.h;
E.tile = (G, x, y) => inb(G, x, y) ? G.tiles[y * G.w + x] : null;
const T = E.tile;
E.terrain = t => D.TERRAIN[t.t];
E.unitAt = (G, x, y) => G.units.find(u => u.x === x && u.y === y) || null;
E.unit = (G, id) => G.units.find(u => u.id === id) || null;
E.city = (G, id) => G.cities.find(c => c.id === id) || null;
E.cityAt = (G, x, y) => G.cities.find(c => c.x === x && c.y === y) || null;
E.citiesOf = (G, p) => G.cities.filter(c => c.owner === p);
E.unitsOf = (G, p) => G.units.filter(u => u.owner === p);
E.year = G => D.FIRST_YEAR + G.turn - 1;
E.has = (G, p, tech) => !!G.players[p].techs[tech];
E.unitDef = u => D.UNITS[u.type];
E.unitName = (G, u) => D.UNIT_NAMES[u.owner][u.type];
E.aboard = (G, u) => !!D.TERRAIN[T(G, u.x, u.y).t].water;
function around(G, x, y, r, f) {
  for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (inb(G, i, j)) f(G.tiles[j * G.w + i], i, j);
}
E.around = around;

/* ----------------------------------------------------------------- set-up */
function imaginedMap(G) {
  // A new coastline: ocean to the west, prairie, redwoods, oak hills, a river, mountains.
  const w = 18, h = 18; let rows = [];
  let edge = 3 + rnd(G) * 2, river = 11 + Math.floor(rnd(G) * 4);
  const mouth = 7 + Math.floor(rnd(G) * 5), grid = [];
  for (let y = 0; y < h; y++) {
    edge += (rnd(G) - 0.36) * 1.5; edge = Math.max(3, Math.min(9, edge));
    const row = [];
    for (let x = 0; x < w; x++) {
      const d = x - edge; let c;
      if (d < -2) c = '='; else if (d < 0) c = '-'; else if (d < 1.3) c = 'p';
      else if (d < 4) c = rnd(G) < .7 ? 'f' : (rnd(G) < .5 ? 'o' : 'p');
      else if (d < 7) c = rnd(G) < .5 ? 'o' : (rnd(G) < .55 ? 'g' : 'f');
      else c = rnd(G) < .55 ? 'g' : (rnd(G) < .55 ? 'o' : 'm');
      row.push(c);
    }
    grid.push(row);
  }
  for (let y = 0; y <= mouth; y++) { grid[y][river] = 'r'; if (rnd(G) < .4 && river < 16) river++; else if (rnd(G) < .35 && river > 10) river--; grid[y][river] = 'r'; }
  for (let x = river; x >= 0 && !'-='.includes(grid[mouth][x]); x--) grid[mouth][x] = 'r';
  for (let k = 0; k < 2; k++) { const y = 2 + Math.floor(rnd(G) * 14); if (grid[y][1] === '=') { grid[y][1] = 'p'; for (const [a, b] of N8) if (grid[y + b][1 + a] === '=') grid[y + b][1 + a] = '-'; } }
  rows = grid;
  const spots = [], land = (x, y) => 'pgo'.includes(rows[y][x]);
  const sea = (x, y) => N8.some(([a, b]) => rows[y + b] && rows[y + b][x + a] === '-');
  const far = (x, y, m) => spots.every(s => Math.max(Math.abs(s[0] - x), Math.abs(s[1] - y)) >= m);
  const find = (ok, m) => { for (let i = 0; i < 900; i++) { const x = 1 + Math.floor(rnd(G) * 16), y = 1 + Math.floor(rnd(G) * 16); if (land(x, y) && ok(x, y) && far(x, y, m)) { spots.push([x, y]); return [x, y]; } } return null; };
  const starts = {};
  starts.rac = find((x, y) => sea(x, y) && y > 4 && y < 10 && x > 2, 1);
  starts.artel = find((x, y) => sea(x, y) && x > 2, 5) || find((x, y) => sea(x, y), 3);
  starts.kash = find((x, y) => !sea(x, y) && x < 13, 4) || find(() => true, 3);
  starts.cali = find((x, y) => x > 11 && y > 9, 4) || find(() => true, 3);
  if (!starts.rac || !starts.artel || !starts.kash || !starts.cali) return imaginedMap(G);
  const sites = [];
  const V = D.SITES.filter(s => s[3] === 'village'), O = ['Slavianka', 'Quiet Cove', 'New Landing', 'Fog Hollow']; let isle = 0;
  for (let i = 0, v = 0, o = 0; i < D.SITES.length; i++) {
    const p = find(() => true, 3); if (!p) continue;
    const lone = N8.filter(([a, b]) => rows[p[1] + b] && rows[p[1] + b][p[0] + a] && !'-='.includes(rows[p[1] + b][p[0] + a])).length < 2;
    if (lone) sites.push([p[0], p[1], isle++ ? 'Seal Rocks' : 'Farallones', 'open', 'Bare rock, seals and seabirds, far out in the fog.']);
    else if (v < V.length) { const s = V[v++]; sites.push([p[0], p[1], s[2], 'village', 'People have lived here a long time. The name is real; on an imagined coast, the place is not.']); }
    else sites.push([p[0], p[1], O[o++ % 4], 'open', 'Good ground, with nobody living on it just now.']);
  }
  const stories = [];
  for (const s of D.STORIES) for (let i = 0; i < 200; i++) {
    const x = Math.floor(rnd(G) * 18), y = Math.floor(rnd(G) * 18);
    if (!'-='.includes(rows[y][x]) && far(x, y, 2) && stories.every(q => Math.max(Math.abs(q[0] - x), Math.abs(q[1] - y)) > 2)) { stories.push([x, y, s[2], s[3]]); break; }
  }
  return { rows, starts, sites, stories };
}

E.newGame = function (opt) {
  const G = { v: 1, seed: opt.seed >>> 0, rs: opt.seed | 0, w: 18, h: 18, tiles: [], units: [], cities: [], players: {}, order: opt.human ? [opt.human, ...D.ORDER.filter(p => p !== opt.human)] : D.ORDER.slice(),
    human: opt.human || null, level: opt.level ?? 1, map: opt.map || 'coast', turn: 1, cur: 0, rel: {}, roads: [], nid: 1, over: false, lostPods: 0, mail: [], said: {} };
  for (let i = 0; i < 8; i++) rnd(G);
  const m = G.map === 'coast' ? { rows: D.MAP, starts: D.STARTS, sites: D.SITES, stories: D.STORIES } : imaginedMap(G);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) G.tiles.push({ x, y, t: m.rows[y][x], res: null, pods: 0, imp: null, city: 0, site: null, story: null, hunted: 0 });
  m.sites.forEach(s => { T(G, s[0], s[1]).site = { name: s[2], kind: s[3], note: s[4] }; });
  m.stories.forEach((s, i) => { T(G, s[0], s[1]).story = { i, name: s[2], text: s[3], by: {} }; });
  const centers = [...m.sites.map(s => [s[0], s[1]]), ...Object.values(m.starts)];
  const isC = (x, y) => centers.some(c => c[0] === x && c[1] === y);
  // resources
  for (const t of G.tiles) {
    if (isC(t.x, t.y) || t.story) continue;
    seedRes(G, t, centers.some(c => Math.max(Math.abs(c[0] - t.x), Math.abs(c[1] - t.y)) <= 1) ? 1 : 0.55);
  }
  // every settlement site gets at least three useful tiles; starts get four, one matching their first knowledge
  for (const c of centers) {
    const near = []; around(G, c[0], c[1], 1, t => { if (t.x !== c[0] || t.y !== c[1]) near.push(t); });
    let guard = 0; while (near.filter(t => t.res).length < 3 && guard++ < 60) { const t = pick(G, near); if (!t.res && !t.story) seedRes(G, t, 3); }
  }
  const want = { kash: ['acorn', 'o'], artel: ['otter', '-'], rac: ['fish', '-'], cali: ['elk', 'g'] };
  for (const id of D.ORDER) {
    const c = m.starts[id], near = []; around(G, c[0], c[1], 1, t => { if ((t.x !== c[0] || t.y !== c[1]) && !t.story) near.push(t); });
    const [res, ter] = want[id]; let have = near.filter(t => t.res === res).length;
    for (const t of near) if (have < 2 && t.t === ter && t.res !== res) { t.res = res; t.pods = res === 'otter' ? 3 : 0; have++; }
  }
  G.pods0 = G.tiles.reduce((n, t) => n + t.pods, 0);
  for (const id of D.ORDER) {
    G.players[id] = { id, goods: { rac: 9, kash: 4, artel: 7, cali: 5 }[id], techs: {}, seen: new Array(324).fill(0), human: id === opt.human, stories: 0, deeds: {}, works: {}, lg: 0, wars: 0, quiet: 0, alive: true, taught: 0 };
    for (const b of D.ORDER) if (b < id) G.rel[key(id, b)] = { st: 'peace', trust: 0, met: false, since: 1, gift: 0 };
  }
  for (const id of D.ORDER) {
    const [x, y] = m.starts[id], P = G.players[id];
    P.techs[D.PEOPLES[id].start] = 1;
    const c = addCity(G, id, x, y, D.PEOPLES[id].home, true, 'home');
    around(G, x, y, 2, t => see(G, id, t.x, t.y));
    addUnit(G, id, 'hand', x, y, c.id);
  }
  G.units.forEach(u => { u.moved = false; u.acted = false; });
  E.fx.length = 0;
  checkAll(G);
  return G;
};
function seedRes(G, t, k) {
  const r = rnd(G) / k;
  t.res = null; t.pods = 0;
  if (t.t === '-') { if (r < .28) t.res = 'fish'; else if (r < .56) { t.res = 'otter'; t.pods = 3; } }
  else if (t.t === 'r') { if (r < .4) t.res = 'fish'; }
  else if (t.t === 'o') { if (r < .55) t.res = 'acorn'; }
  else if (t.t === 'f') { if (r < .28) t.res = 'elk'; }
  else if (t.t === 'g') { if (r < .3) t.res = 'soil'; else if (r < .45) t.res = 'elk'; else if (r < .56) t.res = 'seed'; }
  else if (t.t === 'p') { if (r < .22) t.res = 'soil'; else if (r < .42) t.res = 'seed'; else if (r < .52) t.res = 'elk'; }
}

/* -------------------------------------------------------------- relations */
function key(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
E.rel = (G, a, b) => G.rel[key(a, b)];
E.atWar = (G, a, b) => a !== b && G.rel[key(a, b)].st === 'war';
E.allied = (G, a, b) => a !== b && G.rel[key(a, b)].st === 'ally';
function trust(G, a, b, n) { if (a === b) return; const r = E.rel(G, a, b); r.trust = Math.max(-5, Math.min(8, r.trust + n)); }
E.trust = trust;
E.roadsOf = (G, p) => G.roads.filter(r => r.a === p || r.b === p);
E.others = (G, p) => D.ORDER.filter(q => q !== p && G.players[q].alive);

E.declareWar = function (G, a, b) {
  const r = E.rel(G, a, b); if (r.st === 'war') return false;
  const wasAlly = r.st === 'ally';
  r.st = 'war'; r.since = G.turn; r.trust = -4;
  G.players[a].wars++; G.players[a].quiet = 0; G.players[b].quiet = 0;
  G.players[a].lg -= wasAlly ? 300 : 150;
  G.roads = G.roads.filter(x => !((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  for (const q of E.others(G, a)) if (q !== b) trust(G, a, q, wasAlly ? -2 : -1);
  E.fx.push({ k: 'war', a, b });
  return true;
};
E.makePeace = function (G, a, b) {
  const r = E.rel(G, a, b); if (r.st !== 'war') return false;
  r.st = 'peace'; r.since = G.turn; r.trust = -1;
  E.fx.push({ k: 'peace', a, b }); return true;
};
E.strength = (G, p) => E.unitsOf(G, p).reduce((n, u) => { const d = D.UNITS[u.type]; return n + d.a * (0.4 + 0.6 * u.hp / u.max) * (d.special ? 2 : 1); }, 0) + E.citiesOf(G, p).length;
// Would b accept peace offered by a?
E.wouldPeace = function (G, a, b, pay) {
  const r = E.rel(G, a, b); if (r.st !== 'war') return false;
  const ratio = E.strength(G, a) / Math.max(1, E.strength(G, b));
  return G.turn - r.since >= 2 && (ratio > 0.8 || pay || G.turn - r.since > 6);
};
E.allyOf = (G, p) => D.ORDER.find(q => q !== p && G.rel[key(p, q)].st === 'ally') || null;   // one ally at a time
E.wouldAlly = function (G, a, b) { const r = E.rel(G, a, b); return r.st === 'peace' && r.trust >= 5 && !E.allyOf(G, a) && !E.allyOf(G, b) && G.roads.some(x => key(x.a, x.b) === key(a, b)); };
E.makeAlly = function (G, a, b) {
  const r = E.rel(G, a, b); if (r.st !== 'peace' || E.allyOf(G, a) || E.allyOf(G, b)) return false;
  r.st = 'ally'; r.since = G.turn;
  for (let i = 0; i < 324; i++) { const s = G.players[a].seen[i] | G.players[b].seen[i]; G.players[a].seen[i] = s; G.players[b].seen[i] = s; }
  E.fx.push({ k: 'ally', a, b }); return true;
};
E.gift = function (G, a, b) {
  const r = E.rel(G, a, b), P = G.players[a];
  if (P.goods < 3 || r.st === 'war' || r['g' + a] === G.turn || !r.met) return false;
  P.goods -= 3; G.players[b].goods += 2; r['g' + a] = G.turn; trust(G, a, b, 1);
  E.fx.push({ k: 'gift', a, b }); return true;
};
function meet(G, a, b) {
  if (a === b) return; const r = E.rel(G, a, b);
  if (!r.met) { r.met = true; if (G.players[a].alive && G.players[b].alive) { G.players[a].goods += 1; G.players[b].goods += 1; E.fx.push({ k: 'meet', a, b }); } }
}

/* ------------------------------------------------------------- seeing */
function see(G, p, x, y) {
  const i = y * G.w + x, P = G.players[p];
  if (P.seen[i]) return; P.seen[i] = 1;
  for (const q of D.ORDER) if (q !== p && E.allied(G, p, q)) G.players[q].seen[i] = 1;
}
E.sees = (G, p, x, y) => !!G.players[p].seen[y * G.w + x];
function lookFrom(G, u) {
  const t = T(G, u.x, u.y);
  const r = (u.owner === 'kash' || t.t === 'm' || u.type === 'brig') ? 2 : 1;
  around(G, u.x, u.y, r, q => see(G, u.owner, q.x, q.y));
  scan(G, u.owner);
}
function scan(G, p) { // who can we now see?
  for (const c of G.cities) if (c.owner !== p && E.sees(G, p, c.x, c.y)) meet(G, p, c.owner);
  for (const u of G.units) if (u.owner !== p && E.sees(G, p, u.x, u.y)) meet(G, p, u.owner);
}

/* --------------------------------------------------------------- cities */
function addCity(G, p, x, y, name, cap, kind) {
  const c = { id: G.nid++, owner: p, x, y, name, cap: !!cap, home: cap ? p : null, kind, lvl: 1, pop: 0, store: 0, wall: 0, r: 1, up: [], taken: false, work: null };
  G.cities.push(c); const t = T(G, x, y); t.res = null; t.city = c.id; t.site = null; t.imp = null;
  claimLand(G, c); return c;
}
function claimLand(G, c) { around(G, c.x, c.y, c.r, t => { if (!t.city) t.city = c.id; see(G, c.owner, t.x, t.y); }); scan(G, c.owner); }
E.ownerOf = (G, t) => { if (!t.city) return null; const c = E.city(G, t.city); return c ? c.owner : null; };
E.need = c => [0, 2, 3, 5, 8, 11, 14][c.lvl] || 14 + 4 * (c.lvl - 6);
function addPop(G, c, n) {
  if (!n) return;
  c.pop = Math.max(0, c.pop + n);
  E.fx.push({ k: 'pop', id: c.id, x: c.x, y: c.y, n, p: c.owner });
  while (c.pop >= E.need(c)) { c.pop -= E.need(c); c.lvl++; c.up.push(c.lvl); E.fx.push({ k: 'level', id: c.id, x: c.x, y: c.y, lvl: c.lvl, p: c.owner }); }
}
E.addPop = addPop;
E.upChoices = lvl => lvl === 2 ? ['store', 'scout'] : lvl === 3 ? ['wall', 'gift'] : lvl === 4 ? ['feast', 'land'] : ['great', 'house'];
E.UPS = {
  store: ['Storehouse', '+1 goods every year'], scout: ['Scouting party', 'Reveal the country around'],
  wall: ['Stockade', 'Defenders are three times as strong'], gift: ['Full stores', '+6 goods now'],
  feast: ['Great feast', '+3 population'], land: ['Wider lands', 'Borders grow by one tile'],
  great: ['Great company', 'Raise your people’s strongest unit'], house: ['Big house', '+100 Legacy']
};
E.applyUp = function (G, c, ch) {
  if (!c.up.length) return false; const lvl = c.up[0];
  if (!E.upChoices(lvl).includes(ch)) return false;
  c.up.shift(); const P = G.players[c.owner];
  if (ch === 'store') c.store++;
  if (ch === 'scout') { around(G, c.x, c.y, 4, t => see(G, c.owner, t.x, t.y)); scan(G, c.owner); }
  if (ch === 'wall') c.wall = 1;
  if (ch === 'gift') P.goods += 6;
  if (ch === 'feast') addPop(G, c, 3);
  if (ch === 'land') { c.r = 2; claimLand(G, c); }
  if (ch === 'great') {
    let spot = null; const cur = E.unitAt(G, c.x, c.y);
    if (!cur) spot = c; else around(G, c.x, c.y, 1, t => { if (!spot && !D.TERRAIN[t.t].water && !E.unitAt(G, t.x, t.y) && !E.cityAt(G, t.x, t.y)) spot = t; });
    if (spot) addUnit(G, c.owner, 'great', spot.x, spot.y, c.id); else P.goods += 8;
  }
  if (ch === 'house') P.lg += 100;
  E.fx.push({ k: 'up', id: c.id, ch, p: c.owner, x: c.x, y: c.y });
  checkAll(G); return true;
};
E.cityIncome = function (G, c) {
  let n = c.lvl + (c.cap && c.home === c.owner ? 1 : 0) + c.store;
  around(G, c.x, c.y, c.r, t => { if (t.city === c.id && t.imp === 'tannery') n += beside(G, t, 'ranch', c.owner); });
  const u = E.unitAt(G, c.x, c.y); if (u && u.owner !== c.owner && E.atWar(G, u.owner, c.owner)) n = 0;
  return n;
};
E.income = function (G, p) {
  const P = G.players[p]; let n = 0;
  for (const c of E.citiesOf(G, p)) n += E.cityIncome(G, c);
  n += E.roadsOf(G, p).length * (1 + (P.techs.trail ? 1 : 0));
  for (const q of E.others(G, p)) if (E.allied(G, p, q)) n += 1;
  if (P.techs.zapusk) n += E.fullRafts(G, p);
  if (P.techs.science) n += P.stories;
  if (p === 'rac') n += 1;                       // the supply ship from Sitka
  if (!P.human && G.human) n = G.level === 0 ? Math.ceil(n * 0.7) : G.level === 1 ? n : n + 2 + Math.floor(G.turn / 8);
  return n;
};
E.fullRafts = (G, p) => G.tiles.filter(t => t.res === 'otter' && t.pods >= 3 && E.ownerOf(G, t) === p).length;
function beside(G, t, imp, p) { let n = 0; around(G, t.x, t.y, 1, q => { if (q !== t && q.imp === imp && E.ownerOf(G, q) === p) n++; }); return n; }
E.beside = beside;

/* ---------------------------------------------------------------- units */
function addUnit(G, p, type, x, y, home) {
  const d = D.UNITS[type];
  const u = { id: G.nid++, owner: p, type, x, y, hp: d.hp, max: d.hp, moved: true, acted: true, home, kills: 0, vet: false, face: .4, still: 0 };
  G.units.push(u); lookFrom(G, u); E.fx.push({ k: 'spawn', id: u.id, x, y, p }); return u;
}
E.capOf = c => c.lvl + 1;
E.homeCount = (G, c) => G.units.filter(u => u.home === c.id && u.type !== 'great').length;
E.unitCost = function (p, type) { const c = D.UNITS[type].cost; return p === 'rac' && (type === 'brig' || type === 'cannon') ? Math.round(c * 2 / 3) : c; };
E.canTrain = function (G, c, type) {
  const d = D.UNITS[type], P = G.players[c.owner];
  if (d.special) return 'no'; if (d.tech && !P.techs[d.tech]) return 'tech';
  if (E.homeCount(G, c) >= E.capOf(c)) return 'full';
  if (d.sea) { if (!seaSpot(G, c)) return 'sea'; } else if (E.unitAt(G, c.x, c.y)) return 'busy';
  if (P.goods < E.unitCost(c.owner, type)) return 'cost';
  return '';
};
function seaSpot(G, c) { let s = null; around(G, c.x, c.y, 1, t => { if (!s && t.t === '-' && !E.unitAt(G, t.x, t.y)) s = t; }); return s; }
E.train = function (G, c, type) {
  if (E.canTrain(G, c, type)) return null;
  G.players[c.owner].goods -= E.unitCost(c.owner, type);
  const s = D.UNITS[type].sea ? seaSpot(G, c) : c;
  const u = addUnit(G, c.owner, type, s.x, s.y, c.id); checkAll(G); return u;
};
E.moveBudget = function (G, u) {
  const P = G.players[u.owner], d = D.UNITS[u.type];
  if (d.sea) return d.m + (P.techs.sea ? 1 : 0) - 1 + (u.owner === 'artel' ? 1 : 0);
  if (E.aboard(G, u)) return 2 + (P.techs.sea ? 1 : 0) + (u.owner === 'artel' ? 1 : 0);
  return d.m;
};
E.passable = function (G, p, type, t) {
  const ter = D.TERRAIN[t.t], P = G.players[p], d = D.UNITS[type];
  if (d.sea) return !!ter.water;
  if (ter.water) return ter.deep ? !!P.techs.sea : !!P.techs.boats;
  return true;
};
function enemyNear(G, p, x, y) { for (const [a, b] of N8) { const v = E.unitAt(G, x + a, y + b); if (v && E.atWar(G, p, v.owner) && !D.UNITS[v.type].civil) return true; } return false; }
E.reach = function (G, u) {
  const out = new Map(); if (u.moved) return out;
  const P = G.players[u.owner], free = P.techs.trail || u.owner === 'kash', budget = E.moveBudget(G, u);
  const occ = new Map(G.units.map(v => [v.y * G.w + v.x, v]));
  const start = u.y * G.w + u.x; let fr = [[start, budget]]; const best = { [start]: budget }, prev = {};
  while (fr.length) {
    const nx = [];
    for (const [i, left] of fr) {
      if (left <= 0) continue; const a = G.tiles[i], aw = !!D.TERRAIN[a.t].water;
      for (const [dx, dy] of N8) {
        const t = T(G, a.x + dx, a.y + dy); if (!t) continue; const j = t.y * G.w + t.x;
        if (occ.has(j) || !E.passable(G, u.owner, u.type, t)) continue;
        const c = E.cityAt(G, t.x, t.y); if (c && c.owner !== u.owner && !E.atWar(G, u.owner, c.owner)) continue;
        const ter = D.TERRAIN[t.t]; let l = left - 1;
        if (!P.seen[j] || (!D.UNITS[u.type].sea && !!ter.water !== aw)) l = 0;
        else if (ter.stop && !(P.techs.trail) && !(free && t.t === 'f')) l = 0;
        else if (ter.high) l = 0;
        else if (enemyNear(G, u.owner, t.x, t.y)) l = 0;
        if (best[j] === undefined || l > best[j]) { best[j] = l; prev[j] = i; nx.push([j, l]); }
      }
    }
    fr = nx;
  }
  for (const j in best) if (+j !== start) { const path = []; let k = +j; while (k !== start) { path.unshift(k); k = prev[k]; } out.set(+j, path); }
  return out;
};
E.move = function (G, u, x, y) {
  const r = E.reach(G, u), j = y * G.w + x; if (!r.has(j)) return false;
  const path = r.get(j).map(i => [i % G.w, Math.floor(i / G.w)]);
  E.fx.push({ k: 'move', id: u.id, p: u.owner, from: [u.x, u.y], path });
  for (const [a, b] of path) { u.face = Math.atan2(b - u.y, a - u.x); u.x = a; u.y = b; lookFrom(G, u); }
  u.moved = true; u.still = 0;
  if (D.UNITS[u.type].slow) u.acted = true;
  const t = T(G, x, y);
  if (t.story && !t.story.by[u.owner]) findStory(G, u, t);
  checkAll(G); return true;
};
function findStory(G, u, t) {
  t.story.by[u.owner] = 1; const P = G.players[u.owner]; P.stories++; P.lg += 60 + (P.techs.science ? 60 : 0);
  const first = Object.keys(t.story.by).length === 1; let gain;
  const r = rnd(G);
  if (!first) { P.goods += 2; gain = '+2 goods'; }
  else if (r < .4) { P.goods += 6; gain = '+6 goods'; }
  else if (r < .7) { const c = E.citiesOf(G, u.owner).sort((a, b) => cheb(a, u) - cheb(b, u))[0]; if (c) addPop(G, c, 2); gain = c ? '+2 population at ' + c.name : ''; }
  else { around(G, t.x, t.y, 3, q => see(G, u.owner, q.x, q.y)); P.goods += 3; gain = 'The country around revealed, and +3 goods'; }
  E.fx.push({ k: 'story', p: u.owner, x: t.x, y: t.y, name: t.story.name, text: t.story.text, gain: gain + ' · +60 Legacy' });
}

/* --------------------------------------------------------------- combat */
E.defBonus = function (G, u) {
  const c = E.cityAt(G, u.x, u.y); if (c && c.owner === u.owner) return c.wall ? 3 : 1.5;
  return D.TERRAIN[T(G, u.x, u.y).t].cover ? 1.5 : 1;
};
E.atk = function (G, u) {
  const d = D.UNITS[u.type]; let a = d.a;
  if (u.type === 'rider' && u.owner === 'cali') a += 0.5;
  if (!d.sea && E.aboard(G, u) && u.owner !== 'artel') a = Math.min(a, 1);
  return a;
};
E.def = function (G, u) { const d = D.UNITS[u.type]; return !d.sea && E.aboard(G, u) && u.owner !== 'artel' ? Math.min(d.d, 1) : d.d; };
E.range = (G, u) => (!D.UNITS[u.type].sea && E.aboard(G, u) && u.owner !== 'artel') ? 1 : D.UNITS[u.type].r;
E.preview = function (G, a, b) {
  const af = E.atk(G, a) * a.hp / a.max, df = E.def(G, b) * b.hp / b.max * E.defBonus(G, b), tot = af + df || 1;
  const hit = Math.max(1, Math.round(af / tot * E.atk(G, a) * 4.5));
  let back = 0; const kill = hit >= b.hp;
  if (!kill && cheb(a, b) <= E.range(G, b) && E.atk(G, b) > 0) back = Math.round(df / tot * E.def(G, b) * 4.5);
  return { hit, back, kill, dies: back >= a.hp };
};
E.targets = function (G, u) {
  if (u.acted || E.atk(G, u) <= 0) return [];
  const r = E.range(G, u);
  return G.units.filter(v => v.owner !== u.owner && E.atWar(G, u.owner, v.owner) && cheb(u, v) <= r && E.sees(G, u.owner, v.x, v.y));
};
E.attack = function (G, a, b) {
  if (!E.targets(G, a).includes(b)) return false;
  const p = E.preview(G, a, b), melee = cheb(a, b) <= 1 && E.range(G, a) === 1;
  a.face = Math.atan2(b.y - a.y, b.x - a.x); a.acted = true; a.moved = true; a.still = 0; b.still = 0;
  b.hp -= p.hit; if (!p.kill) a.hp -= p.back;
  E.fx.push({ k: 'attack', id: a.id, tid: b.id, p: a.owner, q: b.owner, from: [a.x, a.y], to: [b.x, b.y], hit: p.hit, back: p.back, kill: p.kill, dies: a.hp <= 0, ranged: !melee, type: a.type, dead: p.kill ? Object.assign({}, b) : a.hp <= 0 ? Object.assign({}, a) : null });
  if (p.kill) {
    a.kills++; if (a.kills >= 3 && !a.vet) { a.vet = true; a.max += 5; a.hp = a.max; }
    G.units.splice(G.units.indexOf(b), 1);
    const t = T(G, b.x, b.y), c = E.cityAt(G, b.x, b.y);
    if (melee && E.passable(G, a.owner, a.type, t) && !(c && c.owner !== a.owner && !E.atWar(G, a.owner, c.owner)) && !!D.TERRAIN[t.t].water === E.aboard(G, a)) {
      E.fx.push({ k: 'move', id: a.id, p: a.owner, from: [a.x, a.y], path: [[b.x, b.y]] }); a.x = b.x; a.y = b.y; lookFrom(G, a);
    }
  } else if (a.hp <= 0) { G.units.splice(G.units.indexOf(a), 1); }
  if (a.hp > 0 && D.UNITS[a.type].escape && !a.esc) { a.moved = false; a.esc = true; }
  checkAll(G); return true;
};

/* ------------------------------------------------------------ claiming */
E.claimCost = function (G, p, site) {
  const P = G.players[p];
  if (site.kind === 'open') return 4;
  return Math.max(0, 4 - (p === 'kash' ? 1 : 0) - (P.techs.council ? 1 : 0) - (P.techs.kin ? 1 : 0));
};
// what can this unit do where it stands?
E.standing = function (G, u) {
  const t = T(G, u.x, u.y), c = E.cityAt(G, u.x, u.y), P = G.players[u.owner];
  if (t.site && !D.UNITS[u.type].sea) { const cost = E.claimCost(G, u.owner, t.site); return { k: 'claim', site: t.site, cost, ready: !u.moved && !u.acted, ok: !u.moved && !u.acted && P.goods >= cost }; }
  if (c && c.owner !== u.owner && E.atWar(G, u.owner, c.owner) && !D.UNITS[u.type].civil) return { k: 'take', city: c, cost: 0, ready: !u.moved && !u.acted, ok: !u.moved && !u.acted };
  if (u.type === 'envoy' && !u.acted) {
    const near = G.cities.filter(q => q.owner !== u.owner && cheb(q, u) <= 1 && E.canRoad(G, u.owner, q))[0];
    if (near) return { k: 'road', city: near, cost: 0, ready: true, ok: true };
  }
  if (t.res === 'otter' && t.pods > 0 && P.techs.boats && !D.UNITS[u.type].sea && E.ownerOf(G, t) !== u.owner && !D.UNITS[u.type].civil) {
    return { k: 'poach', tile: t, cost: 0, whose: E.ownerOf(G, t), ready: !u.acted, ok: !u.acted && t.hunted !== G.turn };
  }
  return null;
};
E.canRoad = (G, p, c) => !E.atWar(G, p, c.owner) && !G.roads.some(r => r.city === c.id && r.a === p) && G.roads.filter(r => key(r.a, r.b) === key(p, c.owner)).length < 2;
E.otterPay = (G, p) => 3 + (p === 'artel' ? 1 : 0);
function takeOtter(G, p, t) {
  t.pods--; t.hunted = G.turn; const n = E.otterPay(G, p); G.players[p].goods += n;
  if (t.pods <= 0) { t.res = null; t.pods = 0; G.lostPods++; }
  E.fx.push({ k: 'goods', x: t.x, y: t.y, n, p, last: !t.res });
}
E.stand = function (G, u) {
  const s = E.standing(G, u); if (!s || !s.ok) return false; const P = G.players[u.owner];
  if (s.k === 'claim') {
    P.goods -= s.cost; u.moved = u.acted = true; const t = T(G, u.x, u.y), site = t.site;
    const c = addCity(G, u.owner, u.x, u.y, site.name, false, site.kind);
    if (P.techs.kin) addPop(G, c, 1);
    E.fx.push({ k: 'claim', x: u.x, y: u.y, p: u.owner, name: c.name, kind: site.kind });
  } else if (s.k === 'take') {
    const c = s.city, old = c.owner; u.moved = u.acted = true;
    c.owner = u.owner; c.wall = 0; c.taken = c.home !== u.owner; c.up = []; c.pop = 0; if (c.lvl > 1) c.lvl--;
    G.units.forEach(v => { if (v.home === c.id && v.owner === old) v.home = 0; });
    G.roads = G.roads.filter(r => r.city !== c.id && r.from !== c.id);
    around(G, c.x, c.y, 2, q => see(G, u.owner, q.x, q.y));
    E.fx.push({ k: 'take', x: c.x, y: c.y, p: u.owner, q: old, name: c.name });
    if (!E.citiesOf(G, old).length) {
      G.players[old].alive = false; G.units = G.units.filter(v => v.owner !== old); G.roads = G.roads.filter(r => r.a !== old && r.b !== old);
      E.fx.push({ k: 'gone', p: old });
    }
  } else if (s.k === 'road') {
    const c = s.city; G.roads.push({ a: u.owner, b: c.owner, city: c.id, from: u.home, since: G.turn });
    trust(G, u.owner, c.owner, 2); P.goods += 3; G.units.splice(G.units.indexOf(u), 1);
    if (P.techs.kin) { const h = E.city(G, u.home); if (h && h.owner === u.owner) addPop(G, h, 1); }
    E.fx.push({ k: 'road', x: c.x, y: c.y, p: u.owner, q: c.owner, name: c.name });
  } else if (s.k === 'poach') {
    u.acted = true; u.moved = true; const w = s.whose; takeOtter(G, u.owner, s.tile);
    if (w && !E.allied(G, w, u.owner)) { trust(G, u.owner, w, -1); if (G.players[w].human) E.fx.push({ k: 'say', p: w, t: D.PEOPLES[u.owner].short + ' took otter from your waters.' }); }
  }
  checkAll(G); return true;
};

/* --------------------------------------------------------- working land */
E.workCost = (p, w) => D.WORKS[w].cost - (w === 'ranch' && p === 'cali' ? 1 : 0);
E.worksFor = function (G, p, t) { // everything this player could do here, with reasons
  if (E.ownerOf(G, t) !== p || E.cityAt(G, t.x, t.y)) return [];
  const P = G.players[p], out = [], city = E.city(G, t.city);
  const foe = E.unitAt(G, t.x, t.y); if (foe && E.atWar(G, p, foe.owner)) return [];
  const add = (w, gain, note) => { const cost = E.workCost(p, w); out.push({ w, cost, gain, note, tech: P.techs[D.WORKS[w].tech] ? '' : D.WORKS[w].tech, ok: !!P.techs[D.WORKS[w].tech] && P.goods >= cost }); };
  if (t.res === 'acorn' || t.res === 'seed') add('gather', 1);
  if (t.res === 'elk') add('hunt', 1);
  if (t.res === 'fish') add('fish', 1);
  if (t.res === 'otter') { add('otter', 0); if (t.hunted === G.turn) { out[out.length - 1].ok = false; out[out.length - 1].note = 'Already hunted this year'; } }
  if (!t.imp && !t.story) {
    if (t.res === 'soil') add('farm', 2);
    if (t.t === 'f' && t.res !== 'elk') add('sawyer', 1);
    const open = (t.t === 'g' || t.t === 'p') && !t.res;
    if (open) add('ranch', 1);
    if ((open || t.t === 'o') && !t.res) {
      let has = {}; G.tiles.forEach(q => { if (q.city === city.id && q.imp) has[q.imp] = 1; });
      for (const w of ['mill', 'workshop', 'tannery']) { const n = beside(G, t, D.WORKS[w].by, p); if (n && !has[w]) add(w, w === 'tannery' ? 0 : n, w === 'tannery' ? '+' + n + ' goods a year' : ''); }
      if (!t.tended) add('tend', 0, 'New food will grow here');
    }
  }
  return out;
};
E.work = function (G, p, t, w) {
  const o = E.worksFor(G, p, t).find(q => q.w === w); if (!o || !o.ok) return false;
  const P = G.players[p], c = E.city(G, t.city); P.goods -= o.cost;
  if (w === 'otter') takeOtter(G, p, t);
  else if (w === 'tend') { t.tended = 1; t.res = t.t === 'o' ? 'acorn' : (rnd(G) < .5 ? 'seed' : 'elk'); E.fx.push({ k: 'burn', x: t.x, y: t.y, p }); }
  else if (['gather', 'hunt', 'fish'].includes(w)) { t.res = null; addPop(G, c, o.gain); E.fx.push({ k: 'work', x: t.x, y: t.y, w, p }); }
  else {
    t.imp = w; t.res = null; E.fx.push({ k: 'work', x: t.x, y: t.y, w, p }); addPop(G, c, o.gain);
    // new farms, camps feed an existing mill or workshop beside them
    const up = { farm: 'mill', sawyer: 'workshop' }[w];
    if (up) around(G, t.x, t.y, 1, q => { if (q.imp === up && E.ownerOf(G, q) === p) addPop(G, E.city(G, q.city), 1); });
  }
  checkAll(G); return true;
};
E.wallCost = p => p === 'rac' ? 3 : 5;
E.canWall = (G, c) => !c.wall && E.has(G, c.owner, 'stock') && G.players[c.owner].goods >= E.wallCost(c.owner);
E.buildWall = function (G, c) { if (!E.canWall(G, c)) return false; G.players[c.owner].goods -= E.wallCost(c.owner); c.wall = 1; E.fx.push({ k: 'work', x: c.x, y: c.y, w: 'wall', p: c.owner }); return true; };

/* ------------------------------------------------------------ knowledge */
E.techCost = (G, p, id) => 4 + D.TECHS[id].t * (1 + Math.max(1, E.citiesOf(G, p).length)) + Math.floor(1.6 * Object.keys(G.players[p].techs).length);
E.techOpen = (G, p, id) => !G.players[p].techs[id] && (!D.TECHS[id].req || !!G.players[p].techs[D.TECHS[id].req]);
E.learn = function (G, p, id) {
  const P = G.players[p], c = E.techCost(G, p, id); if (!E.techOpen(G, p, id) || P.goods < c) return false;
  P.goods -= c; P.techs[id] = 1;
  if (id === 'kin') E.citiesOf(G, p).forEach(q => addPop(G, q, 1));
  if (id === 'science') P.lg += 60 * P.stories;
  E.fx.push({ k: 'learn', p, id }); checkAll(G); return true;
};

/* ---------------------------------------------------------------- deeds */
E.deedProgress = function (G, p, id) {
  const P = G.players[p];
  if (id === 'accord') return [E.citiesOf(G, p).length, 4];
  if (id === 'trade') return [E.roadsOf(G, p).length, 3];
  if (id === 'learned') return [Object.keys(P.techs).length, 11];
  if (id === 'seen') return [Math.round(P.seen.reduce((a, b) => a + b, 0) / 3.24), 75];
  return [P.quiet, 12];
};
function checkAll(G) {
  for (const p of D.ORDER) { const P = G.players[p]; if (!P || !P.alive) continue;
    for (const id in D.DEEDS) if (!P.deeds[id]) { const [a, b] = E.deedProgress(G, p, id); if (a >= b) { P.deeds[id] = 1; E.fx.push({ k: 'deed', p, id }); } } }
}
E.freeDeeds = (G, p) => Object.keys(D.DEEDS).filter(id => G.players[p].deeds[id] && !G.players[p].works[id]);
E.canMonument = (G, p, t) => E.ownerOf(G, t) === p && !D.TERRAIN[t.t].water && t.t !== 'm' && t.t !== 'r' && !t.imp && !t.res && !t.story && !E.cityAt(G, t.x, t.y);
E.monument = function (G, p, t, id) {
  if (!E.freeDeeds(G, p).includes(id) || !E.canMonument(G, p, t)) return false;
  t.imp = 'mon_' + id; t.monBy = p; G.players[p].works[id] = 1; G.players[p].lg += 250; addPop(G, E.city(G, t.city), 3);
  E.fx.push({ k: 'monument', x: t.x, y: t.y, p, id }); return true;
};

/* --------------------------------------------------------------- legacy */
E.legacyParts = function (G, p) {
  const P = G.players[p], c = E.citiesOf(G, p), o = {};
  o['Settlements'] = Math.round(c.reduce((n, q) => n + (100 + 60 * (q.lvl - 1) + (q.cap && q.home === p ? 50 : 0)) * (q.taken ? 0.5 : 1), 0));
  o['Land'] = G.tiles.filter(t => E.ownerOf(G, t) === p).length * 8;
  o['Knowledge'] = Object.keys(P.techs).reduce((n, t) => n + 35 * D.TECHS[t].t, 0);
  o['Trade roads'] = E.roadsOf(G, p).length * 80;
  o['Peace'] = E.others(G, p).reduce((n, q) => n + (E.allied(G, p, q) ? 200 : (!E.atWar(G, p, q) && E.rel(G, p, q).met) ? 40 + 10 * Math.max(0, E.rel(G, p, q).trust) : 0), 0);
  o['Living otters'] = G.tiles.reduce((n, t) => n + (t.res === 'otter' && E.ownerOf(G, t) === p ? t.pods * 12 : 0), 0);
  o['Units'] = E.unitsOf(G, p).reduce((n, u) => n + D.UNITS[u.type].cost * 4, 0);
  o['Deeds and choices'] = P.lg;
  return o;
};
E.legacy = (G, p) => G.players[p].alive ? Math.max(0, Object.values(E.legacyParts(G, p)).reduce((a, b) => a + b, 0)) : 0;
E.ottersLeft = G => G.tiles.reduce((n, t) => n + t.pods, 0);

/* ---------------------------------------------------------------- years */
E.effWho = (G, p, q) => q === p ? (p === 'kash' ? 'rac' : 'kash') : q;
E.applyYear = function (G, p, eff) {
  const P = G.players[p], cs = E.citiesOf(G, p); if (!eff || !cs.length) return;
  const cap = cs.find(c => c.cap && c.home === p) || cs[0];
  if (eff.g) P.goods = Math.max(0, P.goods + eff.g);
  if (eff.lg) P.lg += eff.lg;
  if (eff.pop) addPop(G, cap, eff.pop);
  if (eff.popAll) cs.forEach(c => addPop(G, c, eff.popAll));
  if (eff.t) for (const q in eff.t) { const w = E.effWho(G, p, q); if (G.players[w].alive) trust(G, p, w, eff.t[q]); }
  if (eff.tAll) E.others(G, p).forEach(q => trust(G, p, q, eff.tAll));
  if (eff.ottersMine) G.tiles.forEach(t => { if (t.res === 'otter' && E.ownerOf(G, t) === p) { t.pods = Math.min(3, t.pods + eff.ottersMine); if (t.pods <= 0) { t.res = null; t.pods = 0; G.lostPods++; } } });
  if (eff.unit) { if (!E.unitAt(G, cap.x, cap.y)) addUnit(G, p, eff.unit, cap.x, cap.y, cap.id); else P.goods += 2; }
  checkAll(G);
};
E.canChoose = (G, p, opt) => !opt[1].g || opt[1].g > 0 || G.players[p].goods >= -opt[1].g;

E.startTurn = function (G, p) {
  const P = G.players[p]; if (!P.alive) return;
  if (G.turn > 1) { P.goods += E.income(G, p); }
  let war = false; for (const q of E.others(G, p)) if (E.atWar(G, p, q)) war = true;
  if (G.turn > 1) P.quiet = war ? 0 : P.quiet + 1;
  for (const u of E.unitsOf(G, p)) {
    if (!u.moved && !u.acted && u.hp < u.max) { const own = E.ownerOf(G, T(G, u.x, u.y)) === p; u.hp = Math.min(u.max, u.hp + (own ? 4 : 2)); }
    u.moved = false; u.acted = false; u.esc = false; u.still++;
  }
  checkAll(G);
};
E.endTurn = function (G) { // finish current player, move on; returns true when a new year begins
  const p = G.order[G.cur];
  for (const u of E.unitsOf(G, p)) { // soldiers camping on someone's land wear out their welcome
    const o = E.ownerOf(G, T(G, u.x, u.y)); if (o && o !== p && E.rel(G, p, o).st === 'peace' && !D.UNITS[u.type].civil && D.UNITS[u.type].a > 0 && G.turn % 2 === 0) trust(G, p, o, -1);
  }
  do { G.cur++; } while (G.cur < G.order.length && !G.players[G.order[G.cur]].alive);
  if (G.cur < G.order.length) return false;
  // the year turns
  for (const t of G.tiles) if (t.res === 'otter' && t.pods > 0 && t.pods < 3) {
    const o = E.ownerOf(G, t), fast = o && G.players[o].techs.zapusk;
    if ((G.turn + t.x + t.y) % (fast ? 2 : 4) === 0 && t.hunted !== G.turn) t.pods++;
  }
  for (const k in G.rel) { const r = G.rel[k]; if (r.st === 'peace' && G.turn % 5 === 0) { const [a, b] = k.split('|'); if (G.roads.some(x => key(x.a, x.b) === k)) trust(G, a, b, 1); else if (r.trust < 0) trust(G, a, b, 1); } }
  G.cur = 0; while (!G.players[G.order[G.cur]].alive) G.cur++;
  if (G.turn >= D.TURNS || D.ORDER.filter(q => G.players[q].alive).length < 2 || (G.human && !G.players[G.human].alive)) { G.over = true; return true; }
  G.turn++; return true;
};
E.ranking = G => D.ORDER.map(p => ({ p, s: E.legacy(G, p) })).sort((a, b) => b.s - a.s);

if (typeof module !== 'undefined') module.exports = E;
root.FREngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
