// Plays whole games with no screen: node tests/sim.js [games]
// Checks the rules never break, and prints balance figures.
const D = require('../js/data.js'), E = require('../js/engine.js'), AI = require('../js/ai.js');
const N = +process.argv[2] || 100;
function check(G) {
  const seen = new Set();
  for (const u of G.units) {
    const k = u.x + ',' + u.y; if (seen.has(k)) throw Error('two units on ' + k); seen.add(k);
    if (u.hp <= 0 || u.hp > u.max) throw Error('bad hp ' + JSON.stringify(u));
    const c = E.cityAt(G, u.x, u.y); if (c && c.owner !== u.owner && !E.atWar(G, u.owner, c.owner) ) { if (!G._ok) throw Error('peaceful unit inside foreign settlement'); }
    if (!E.passable(G, u.owner, u.type, E.tile(G, u.x, u.y))) throw Error('unit on impassable tile');
  }
  for (const p of D.ORDER) { const P = G.players[p]; if (!(P.goods >= 0) || !Number.isFinite(E.legacy(G, p))) throw Error('bad goods ' + p + P.goods); }
  for (const t of G.tiles) { if (t.pods < 0 || t.pods > 3) throw Error('pods'); if (t.city && !E.city(G, t.city)) throw Error('orphan land'); }
}
for (const map of ['coast', 'imagined']) {
  const mid = {}, win = {}, avg = {}, cities = {}, techs = {}; let wars = 0, gone = 0, otter = 0, taken = 0, roads = 0, free = 0, ally = 0; const t0 = Date.now();
  for (let s = 1; s <= N; s++) {
    let G = E.newGame({ seed: s * 7919, map, human: null, level: 1 });
    while (!G.over) {
      const p = G.order[G.cur]; if (G.cur === 0 && G.turn % 6 === 0) { const m = mid[G.turn] = mid[G.turn] || [0, 0, 0]; for (const q of D.ORDER) { m[0] += E.income(G, q) / N / 4; m[1] += Object.keys(G.players[q].techs).length / N / 4; m[2] += E.citiesOf(G, q).length / N / 4; } }
      E.startTurn(G, p); AI.turn(G, p); E.fx.length = 0; 
      G._ok = true; check(G); delete G._ok;
      if (G.turn === 12 && G.cur === 1) G = JSON.parse(JSON.stringify(G)); // saves must round-trip
      E.endTurn(G);
    }
    const r = E.ranking(G); win[r[0].p] = (win[r[0].p] || 0) + 1;
    for (const q of r) { avg[q.p] = (avg[q.p] || 0) + q.s / N; cities[q.p] = (cities[q.p] || 0) + E.citiesOf(G, q.p).length / N; techs[q.p] = (techs[q.p] || 0) + Object.keys(G.players[q.p].techs).length / N; }
    wars += D.ORDER.reduce((n, p) => n + G.players[p].wars, 0) / N; gone += D.ORDER.filter(p => !G.players[p].alive).length / N; otter += E.ottersLeft(G) / G.pods0 / N;
    taken += G.cities.filter(c => c.taken).length / N; roads += G.roads.length / N; free += G.tiles.filter(t => t.site).length / N; ally += Object.values(G.rel).filter(r => r.st === 'ally').length / N;
  }
  const f = o => Object.fromEntries(D.ORDER.map(k => [k, +(o[k] || 0).toFixed(1)]));
  console.log('\n' + map, N + ' games', (Date.now() - t0) + 'ms'); console.log(' wins', f(win)); console.log(' legacy', f(avg)); console.log(' settlements', f(cities)); console.log(' knowledge', f(techs));
  console.log(' year: income/knowledge/settlements', Object.entries(mid).map(([k, v]) => k + ': ' + v.map(z => z.toFixed(1)).join('/')).join('  '));
  console.log(' wars', wars.toFixed(2), '| peoples eliminated', gone.toFixed(2), '| settlements taken', taken.toFixed(2), '| trade roads', roads.toFixed(1), '| alliances', ally.toFixed(1), '| unclaimed', free.toFixed(1), '| otters left', (otter * 100).toFixed(0) + '%');
}
console.log('\nok');
