/* Computer players. They play by the same rules and the same fog as you do;
   harder settings only add a little yearly income. */
(function (root) {
'use strict';
const D = root.FRData || require('./data.js'), E = root.FREngine || require('./engine.js');
const AI = {};
const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

// distance in steps from a target, over ground this unit could cross
function field(G, p, type, tx, ty) {
  const d = new Int16Array(G.w * G.h).fill(-1); d[ty * G.w + tx] = 0; let fr = [[tx, ty]];
  while (fr.length) { const nx = []; for (const [x, y] of fr) for (const [a, b] of N8) {
    const t = E.tile(G, x + a, y + b); if (!t) continue; const i = t.y * G.w + t.x; if (d[i] >= 0) continue;
    if (!E.passable(G, p, type, t)) continue; d[i] = d[y * G.w + x] + 1; nx.push([t.x, t.y]); } fr = nx; }
  return d;
}
function stepTo(G, u, tx, ty, stopAt) {
  const f = field(G, u.owner, u.type, tx, ty), here = f[u.y * G.w + u.x], r = E.reach(G, u);
  let best = null, bd = here < 0 ? 999 : here;
  if (here >= 0 && here <= (stopAt || 0)) return true;
  for (const j of r.keys()) { if (f[j] < 0 || f[j] < (stopAt || 0)) continue; const v = f[j] + E.rnd(G) * .3; if (v < bd) { bd = v; best = j; } }
  if (best === null) return false;
  E.move(G, u, best % G.w, Math.floor(best / G.w)); return true;
}
function frontier(G, u) {
  const P = G.players[u.owner]; let best = null, bs = -1e9; const r = E.reach(G, u);
  for (const j of r.keys()) { const x = j % G.w, y = Math.floor(j / G.w); let n = 0;
    E.around(G, x, y, u.owner === 'kash' ? 2 : 1, t => { if (!P.seen[t.y * G.w + t.x]) n += 1; });
    const st = G.tiles[j].story; if (st && !st.by[u.owner]) n += 9;
    const s = n + E.rnd(G) * .5; if (n > 0 && s > bs) { bs = s; best = [x, y]; } }
  if (best) return best;
  let bd = 99, bt = null;
  for (const t of G.tiles) { const i = t.y * G.w + t.x; if (P.seen[i] && !(t.story && !t.story.by[u.owner])) continue; if (!E.passable(G, u.owner, u.type, t)) continue; const d = E.cheb(t, u); if (d < bd) { bd = d; bt = [t.x, t.y]; } }
  return bt;
}

AI.pickUp = function (G, c) {
  const ch = E.upChoices(c.up[0]); const war = E.others(G, c.owner).some(q => E.atWar(G, c.owner, q));
  let k = ch[0]; if (ch[0] === 'wall' && !war) k = 'gift'; if (ch[0] === 'feast') k = E.rnd(G) < .55 ? 'land' : 'feast'; if (ch[0] === 'great') k = war ? 'great' : 'house';
  E.applyUp(G, c, k);
};
function ups(G, p) { let g = 0; for (const c of E.citiesOf(G, p)) while (c.up.length && g++ < 20) AI.pickUp(G, c); }

function bestFight(G, u) {
  let b = null, bs = 0.5;
  for (const v of E.targets(G, u)) { const q = E.preview(G, u, v); let s = q.hit - q.back * 1.1 + (q.kill ? 8 : 0) - (q.dies ? 12 : 0) + (E.cityAt(G, v.x, v.y) ? 2 : 0); if (s > bs) { bs = s; b = v; } }
  return b;
}
function actUnit(G, u, claimed) {
  const p = u.owner, P = G.players[p], def = D.UNITS[u.type];
  let s = E.standing(G, u);
  if (s && s.k === 'claim' && s.ok && G.human && G.level === 0 && E.rnd(G) < .55) return;   // fair weather: rivals dawdle
  if (s && s.ok && (s.k === 'claim' || s.k === 'take' || s.k === 'road')) { E.stand(G, u); return; }
  if (s && s.k === 'claim' && s.ready) return;            // wait here until we can pay
  if (s && s.k === 'take') { const v = bestFight(G, u); if (v) E.attack(G, u, v); return; }
  if (s && s.k === 'poach' && s.ok && (!s.whose || E.rnd(G) < .3) && (s.tile.pods > 1 || E.rnd(G) < .4)) { E.stand(G, u); return; }
  if (u.type === 'envoy') {
    const c = G.cities.filter(q => q.owner !== p && E.sees(G, p, q.x, q.y) && E.canRoad(G, p, q)).sort((a, b) => E.cheb(a, u) - E.cheb(b, u));
    for (const q of c.slice(0, 3)) if (stepTo(G, u, q.x, q.y, 1)) { s = E.standing(G, u); if (s && s.k === 'road') E.stand(G, u); return; }
    const f = frontier(G, u); if (f) stepTo(G, u, f[0], f[1]); return;
  }
  let v = bestFight(G, u); if (v) { E.attack(G, u, v); if (!G.units.includes(u)) return; if (!u.moved) stepTo(G, u, home(G, p, u).x, home(G, p, u).y); return; }
  if (u.hp < u.max * .4 && E.others(G, p).some(q => E.atWar(G, p, q))) { const h = home(G, p, u); if (h) stepTo(G, u, h.x, h.y); return; }
  // places to claim
  if (!def.sea) {
    let t = null, bd = 99;
    for (const q of G.tiles) if (q.site && E.sees(G, p, q.x, q.y) && !claimed[q.y * G.w + q.x]) {
      const o = E.unitAt(G, q.x, q.y); if (o && o !== u) continue; const f = field(G, p, u.type, q.x, q.y)[u.y * G.w + u.x]; if (f >= 0 && f < bd) { bd = f; t = q; } }
    if (t && bd < 9) { claimed[t.y * G.w + t.x] = 1; if (stepTo(G, u, t.x, t.y)) return; }
  }
  // war aims, or defence
  const foes = E.others(G, p).filter(q => E.atWar(G, p, q));
  if (foes.length) {
    const near = G.units.filter(w => foes.includes(w.owner) && E.sees(G, p, w.x, w.y) && E.citiesOf(G, p).some(c => E.cheb(c, w) <= 2)).sort((a, b) => E.cheb(a, u) - E.cheb(b, u))[0];
    const c = near || G.cities.filter(q => foes.includes(q.owner) && E.sees(G, p, q.x, q.y)).sort((a, b) => E.cheb(a, u) - E.cheb(b, u))[0];
    if (c) { stepTo(G, u, c.x, c.y, near || E.unitAt(G, c.x, c.y) ? E.range(G, u) : 0); v = bestFight(G, u); if (v) E.attack(G, u, v); return; }
  }
  const f = frontier(G, u); if (f && stepTo(G, u, f[0], f[1])) return;
  // nothing to do: go home and stop bothering the neighbours
  const h = home(G, p, u); if (h && E.cheb(h, u) > 1) stepTo(G, u, h.x, h.y, 1);
}
function home(G, p, u) { return E.citiesOf(G, p).sort((a, b) => E.cheb(a, u) - E.cheb(b, u))[0]; }

const TECH_VALUE = { rac: { stock: 1, farm: 1.5, saw: 2, ship: 1.5, boats: 2 }, kash: { tend: 3, hunt: 2, council: 2, marks: 1 }, artel: { zapusk: 1.5, sea: 2.5, council: 1.5 }, cali: { ranch: 3, gather: 1, hide: 2.5, farm: 1.5 } };
function techScore(G, p, id) {
  const P = G.players[p], own = G.tiles.filter(t => E.ownerOf(G, t) === p), n = f => own.filter(f).length, war = E.others(G, p).some(q => E.atWar(G, p, q));
  let s = (TECH_VALUE[p][id] || 0);
  if (id === 'gather') s += 2 * n(t => t.res === 'acorn' || t.res === 'seed');
  if (id === 'hunt') s += 2 * n(t => t.res === 'elk') + .5 * n(t => t.t === 'f');
  if (id === 'boats') s += 2 * n(t => t.res === 'fish') + 2.2 * n(t => t.res === 'otter') + 1;
  if (id === 'farm') s += 2.6 * n(t => t.res === 'soil');
  if (id === 'saw') s += 1.1 * n(t => t.t === 'f' && !t.imp && t.res !== 'elk');
  if (id === 'ranch') s += .9 * n(t => 'gp'.includes(t.t) && !t.res && !t.imp);
  if (id === 'mill') s += 1.4 * n(t => t.imp === 'farm'); if (id === 'carp') s += 1.4 * n(t => t.imp === 'sawyer'); if (id === 'hide') s += 1.6 * n(t => t.imp === 'ranch');
  if (id === 'tend') s += .7 * n(t => 'gpo'.includes(t.t) && !t.res && !t.imp);
  if (id === 'council') s += 3 + 1.5 * E.others(G, p).filter(q => E.rel(G, p, q).met && !E.atWar(G, p, q)).length;
  if (id === 'kin') s += 1.2 * E.citiesOf(G, p).length; if (id === 'zapusk') s += 1.2 * n(t => t.res === 'otter');
  if (id === 'horse') s += 2; if (id === 'trail') s += E.roadsOf(G, p).length * 1.5; if (id === 'science') s += P.stories * 1.6;
  if (['marks', 'stock'].includes(id)) s += war ? 6 : 1; if (id === 'foundry') s += war ? 5 : .5; if (id === 'ship') s += .8; if (id === 'sea') s += 1.2;
  return s + D.TECHS[id].t * G.turn / 12;
}
function spend(G, p) {
  const P = G.players[p]; let guard = 0;
  while (guard++ < 40) {
    // monuments are free
    for (const id of E.freeDeeds(G, p)) { const t = G.tiles.find(q => E.canMonument(G, p, q)); if (t) E.monument(G, p, t, id); }
    ups(G, p);
    const opts = [], cs = E.citiesOf(G, p), us = E.unitsOf(G, p), war = E.others(G, p).filter(q => E.atWar(G, p, q));
    // keep a little back if somebody is waiting to make an accord
    let reserve = 0; for (const u of us) { const s = E.standing(G, u); if (s && s.k === 'claim') reserve = Math.max(reserve, s.cost); }
    for (const t of G.tiles) if (E.ownerOf(G, t) === p) for (const o of E.worksFor(G, p, t)) if (o.ok) {
      const c = E.city(G, t.city), left = E.need(c) - c.pop; let s;
      if (o.w === 'otter') s = (t.pods >= 3 || P.goods < 2) && !P.techs.zapusk ? 9 : (t.pods === 2 && P.goods < 4 && !P.techs.zapusk && E.rnd(G) < .25 ? 6 : 0);
      else if (o.w === 'tend') s = P.goods > 9 ? 1 : 0;
      else if (o.w === 'tannery') s = E.beside(G, t, 'ranch', p) * 1.3;
      else s = o.gain / Math.max(1, o.cost) * 5 + (o.gain >= left ? 2.5 : 0) + (o.gain < left ? 0 : .5);
      if (s > 0) opts.push({ s, cost: o.cost, f: () => E.work(G, p, t, o.w) });
    }
    const open = G.tiles.filter(t => t.site && E.sees(G, p, t.x, t.y)).length, unseen = P.seen.reduce((a, b) => a + (b ? 0 : 1), 0);
    const wantU = Math.min(cs.length + 2, 1 + open + (unseen > 120 ? 1 : 0)) + (war.length ? 3 + cs.length : 0) + (G.turn > 8 ? 1 : 0);
    const fighters = us.filter(u => u.type !== 'envoy').length, envoys = us.length - fighters;
    for (const c of cs) {
      if (fighters < wantU) { const kinds = war.length ? ['great', 'cannon', 'shooter', 'rider', 'guard', 'hand'] : (unseen > 100 ? ['rider', 'hand'] : ['hand']);
        for (const k of kinds) if (!E.canTrain(G, c, k)) { opts.push({ s: (war.length ? 5 : fighters < 2 ? 7 : 3.4) + E.rnd(G), cost: E.unitCost(p, k), f: () => E.train(G, c, k) }); break; } }
      const mayRoad = G.cities.some(q => q.owner !== p && E.sees(G, p, q.x, q.y) && E.canRoad(G, p, q));
      if (mayRoad && !envoys && !E.canTrain(G, c, 'envoy') && G.turn < 27) opts.push({ s: 5, cost: 4, f: () => E.train(G, c, 'envoy') });
      if (war.length && E.canWall(G, c)) opts.push({ s: 4, cost: 5, f: () => E.buildWall(G, c) });
      if (p === 'rac' && G.turn > 5 && P.goods > 14 && !us.some(u => u.type === 'brig') && !E.canTrain(G, c, 'brig')) opts.push({ s: 2.5, cost: 8, f: () => E.train(G, c, 'brig') });
    }
    let bt = null, bs = 0; for (const id in D.TECHS) if (E.techOpen(G, p, id)) { const s = techScore(G, p, id) / E.techCost(G, p, id) * 5; if (s > bs) { bs = s; bt = id; } }
    const tc = bt ? E.techCost(G, p, bt) : 99;
    if (bt && P.goods >= tc) opts.push({ s: Math.min(8, 1.5 + bs), cost: tc, f: () => E.learn(G, p, bt) });
    opts.sort((a, b) => b.s - a.s);
    // sometimes save for knowledge instead of buying a trifle
    const o = opts.find(q => q.cost === 0 || (P.goods - q.cost >= reserve && !(bt && q.s < 3.2 && bs > 1.5 && P.goods < tc && P.goods + E.income(G, p) >= tc)));
    if (!o || o.f() === false) break;
  }
}
function diplomacy(G, p) {
  const P = G.players[p], me = E.strength(G, p), lv = [0.35, 1, 1.7][G.level];
  for (const q of E.others(G, p)) {
    const r = E.rel(G, p, q); if (!r.met) continue; const hum = G.players[q].human, them = E.strength(G, q);
    if (r.st === 'war') {
      if (G.turn - r.since >= 3 && (me < them * .8 || E.rnd(G) < .16)) { if (hum) mail(G, p, 'peace'); else if (E.wouldPeace(G, p, q)) E.makePeace(G, p, q); }
    } else if (r.st === 'peace') {
      const roads = G.roads.some(x => (x.a === p && x.b === q) || (x.a === q && x.b === p));
      const near = G.cities.some(a => a.owner === p && G.cities.some(b => b.owner === q && E.cheb(a, b) <= 5));
      if (G.turn > 6 && G.turn < 27 && near && r.trust <= (roads ? -2 : 0) && me > them * 1.1 && !E.others(G, p).some(z => E.atWar(G, p, z)) && E.rnd(G) < D.PEOPLES[p].aggr * (hum && G.level === 0 ? 0.12 : lv) * (r.trust < -1 ? 1.6 : .6)) { E.declareWar(G, p, q); continue; }
      if (E.wouldAlly(G, p, q) && E.rnd(G) < .3) { if (hum) mail(G, p, 'ally'); else E.makeAlly(G, p, q); }
      else if (r.trust > 0 && r.trust < 4 && roads && P.goods > 16 && E.rnd(G) < .3) E.gift(G, p, q);
      else if (hum && r.trust <= -2 && E.rnd(G) < .3) mail(G, p, 'warn');
    }
  }
}
function mail(G, from, kind) { if (!G.mail.some(m => m.from === from) && (G.said[from + kind] || -9) < G.turn - 3) { G.mail.push({ from, kind }); G.said[from + kind] = G.turn; } }

AI.turn = function (G, p) {
  ups(G, p); diplomacy(G, p);
  const claimed = {}; for (const u of E.unitsOf(G, p)) { const t = E.tile(G, u.x, u.y); if (t.site) claimed[t.y * G.w + t.x] = 1; }
  // people already standing on a site act first so their goods aren't spent elsewhere
  const us = E.unitsOf(G, p).sort((a, b) => (E.tile(G, b.x, b.y).site ? 1 : 0) - (E.tile(G, a.x, a.y).site ? 1 : 0));
  for (const u of us) if (G.units.includes(u)) actUnit(G, u, claimed);
  spend(G, p);
  // quiet history: the computer players answer the year's question sensibly
  const y = D.YEARS[E.year(G)]; if (y) { const o = y.b && (!E.canChoose(G, p, y.a) || E.rnd(G) < .4) ? y.b : y.a; if (E.canChoose(G, p, o)) E.applyYear(G, p, o[1]); }
  ups(G, p);
};
if (typeof module !== 'undefined') module.exports = AI;
root.FRAI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
