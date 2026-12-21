/* Screen, touch and sound. Reads the engine's state, never changes it except through engine calls. */
(() => {
'use strict';
const D = FRData, E = FREngine, AI = FRAI, S = FRSprites, R = FRRender, $ = q => document.querySelector(q);
const SAVE = 'fortross.save.v1', PREF = 'fortross.prefs';
let G = null, me = null, sel = null, busy = false, demo = true, cards = [], cardOpen = false, techSel = null, warned = false;
const prefs = Object.assign({ sound: true, advice: true }, read(PREF) || {});
function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function write(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
const P = () => G.players[me], ppl = id => D.PEOPLES[id], wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)'); R.calm = calm.matches; calm.addEventListener('change', () => { R.calm = calm.matches; });
const pic = (n, s) => `<img alt="" width="${s || 56}" height="${s || 56}" src="${S.icon(n, s || 56)}">`;
const face = id => `unit:${id}:hand`;

/* ---------------------------------------------------------------- sound */
const Snd = { c: null,
  on() { if (!prefs.sound) return null; if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; this.c = new A(); this.surf(); } if (this.c.state === 'suspended') this.c.resume().catch(() => {}); return this.c; },
  note(f, t, d, v, type) { const c = this.on(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), n = c.currentTime + t; o.type = type || 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .012); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(c.destination); o.start(n); o.stop(n + d + .05); },
  noise(d, v, f) { const c = this.on(); if (!c) return; const b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 2); const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(c.destination); s.start(); },
  surf() { const c = this.c, b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), a = b.getChannelData(0); let l = 0; for (let i = 0; i < a.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; a[i] = l * 3; } const s = c.createBufferSource(), g = this.sg = c.createGain(), o = c.createOscillator(), og = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = .05; o.frequency.value = .11; og.gain.value = .03; o.connect(og).connect(g.gain); s.connect(g).connect(c.destination); s.start(); o.start(); },
  play(k) { const n = this.note.bind(this);
    if (k === 'tap') n(520, 0, .08, .05); if (k === 'move') { n(330, 0, .1, .05); n(392, .06, .12, .05); } if (k === 'goods') { n(784, 0, .15, .06); n(1047, .07, .2, .05); }
    if (k === 'pop') { n(440, 0, .15, .06); n(554, .07, .18, .06); } if (k === 'level') [392, 494, 587, 784].forEach((f, i) => n(f, i * .09, .5, .07));
    if (k === 'learn') [523, 659, 784].forEach((f, i) => n(f, i * .1, .6, .06, 'sine')); if (k === 'hit') this.noise(.25, .3, 900); if (k === 'gun') this.noise(.5, .4, 500);
    if (k === 'bell') { for (const [m, v] of [[1, .09], [2.02, .05], [2.99, .035], [4.2, .02]]) n(262 * m, 0, 2.6 / Math.sqrt(m), v, 'sine'); } if (k === 'war') { n(110, 0, .8, .12, 'sawtooth'); n(116, .1, .8, .08, 'sawtooth'); } } };

/* --------------------------------------------------------------- toasts */
function toast(s, ms) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = s; $('#toasts').append(d); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), ms || 3600); }

/* -------------------------------------------------------------- effects */
const vis = (x, y) => R.seen(G, x, y);
function noteFog() { const s = P() && P().seen; if (!s) return; if (R.known) { const n = performance.now(); let any = false; for (let i = 0; i < 324; i++) if (s[i] && !R.known[i]) { R.fade.set(i, n + Math.random() * 120); any = true; } if (any) R.touch(); } R.known = s.slice(); }
async function drain(fast) {
  const q = E.fx.splice(0); noteFog(); if (!q.length) { R.touch(); refresh(); return; }
  R.pos.clear(); for (const f of q) { if (f.k === 'move' && !R.pos.has(f.id)) R.pos.set(f.id, f.from); if (f.k === 'attack' && f.dead) R.ghosts.push({ u: Object.assign({}, f.dead, { hp: f.dead.id === f.tid ? f.hit : f.back }), f }); }
  R.touch(); refresh();
  for (const f of q) await show(f, fast);
  R.pos.clear(); R.ghosts = []; R.lunge.clear(); refresh();
}
async function show(f, fast) {
  const mine = f.p === me;
  if (f.k === 'move') {
    const all = [f.from, ...f.path], seen = all.some(p => vis(p[0], p[1]));
    if (seen && !R.calm) { if (!mine && fast && !onScreen(f.path[f.path.length - 1])) { R.pos.delete(f.id); return; }
      if (mine) Snd.play('move');
      for (let i = 1; i < all.length; i++) await tween(fast ? 110 : 150, t => R.pos.set(f.id, [all[i - 1][0] + (all[i][0] - all[i - 1][0]) * t, all[i - 1][1] + (all[i][1] - all[i - 1][1]) * t])); }
    R.pos.delete(f.id); const u = E.unit(G, f.id); if (u && (u.x !== all[all.length - 1][0] || u.y !== all[all.length - 1][1])) R.pos.set(f.id, all[all.length - 1]);
  } else if (f.k === 'attack') {
    if (!vis(f.to[0], f.to[1]) && !vis(f.from[0], f.from[1])) { R.ghosts = R.ghosts.filter(g => g.f !== f); return; }
    const inv = f.p === me || f.q === me; if (inv && !onScreen(f.to)) await glide(f.to[0], f.to[1], 300);
    const dx = f.to[0] - f.from[0], dy = f.to[1] - f.from[1], L = Math.hypot(dx, dy) || 1;
    if (!R.calm) await tween(110, t => R.lunge.set(f.id, f.ranged ? [-dx / L * .12 * t, -dy / L * .12 * t] : [dx * .5 * t, dy * .5 * t]));
    const gun = ['cannon', 'brig', 'shooter'].includes(f.type); Snd.play(gun ? 'gun' : 'hit'); if (gun) R.smoke(f.from[0], f.from[1], 'gun');
    R.pop(f.to[0], f.to[1], '−' + f.hit, '#c22f1a'); if (f.back) R.pop(f.from[0], f.from[1], '−' + f.back, '#c22f1a', 160);
    if (!R.calm) await tween(140, t => { const o = R.lunge.get(f.id); if (o) R.lunge.set(f.id, [o[0] * (1 - t), o[1] * (1 - t)]); }); R.lunge.delete(f.id);
    if (f.dead) { R.smoke(f.dead.x, f.dead.y, 'gun'); R.ghosts = R.ghosts.filter(g => g.f !== f); if (f.q === me && f.kill) toast('You lost a ' + D.UNIT_NAMES[me][f.dead.type] + '.'); }
    await wait(R.calm ? 60 : 160);
  } else if (f.k === 'pop') { if (mine) { R.pop(f.x, f.y, (f.n > 0 ? '+' : '−') + Math.abs(f.n) + ' people', f.n > 0 ? '#2f7a52' : '#5b2b22'); Snd.play('pop'); } }
  else if (f.k === 'goods') { if (mine) { R.pop(f.x, f.y, '+' + f.n + ' goods', '#b94f06'); Snd.play('goods'); if (f.last) toast('That was the last otter in this raft. They will not come back here.'); } }
  else if (f.k === 'level') { if (mine) { R.smoke(f.x, f.y, 'spark'); Snd.play('level'); } }
  else if (f.k === 'work' || f.k === 'monument' || f.k === 'claim' || f.k === 'take' || f.k === 'road') {
    if (vis(f.x, f.y)) R.smoke(f.x, f.y, 'spark');
    if (f.k === 'claim') { if (mine) { Snd.play('level'); toast(f.kind === 'open' ? 'Founded ' + f.name + '.' : f.name + ' has joined you by accord.'); } else if (vis(f.x, f.y)) toast(f.name + ' is now with ' + ppl(f.p).short.replace('The ', 'the ') + '.'); }
    if (f.k === 'take') { if (mine || f.q === me || vis(f.x, f.y)) { Snd.play('war'); toast(ppl(f.p).short + ' took ' + f.name + ' from ' + ppl(f.q).short.replace('The ', 'the ') + '.'); } }
    if (f.k === 'road' && (mine || f.q === me)) { Snd.play('goods'); toast(mine ? 'A trade road to ' + f.name + '. +3 goods now, more every year.' : ppl(f.p).short + ' opened a trade road to ' + f.name + '.'); }
    if (f.k === 'monument' && mine) Snd.play('level');
  } else if (f.k === 'burn') { if (vis(f.x, f.y)) R.smoke(f.x, f.y, 'fire'); if (mine) Snd.noise(1.2, .08, 1500); }
  else if (f.k === 'learn') { if (mine) Snd.play('learn'); }
  else if (f.k === 'war') { if (f.a === me || f.b === me) Snd.play('war'); if (known(f.a) || known(f.b)) f.b === me ? card(() => tellCard(f.a, 'War', `${ppl(f.a).name} has turned against you. Watch your settlements: an enemy who starts a year standing on one can take it.`)) : f.a !== me && toast(ppl(f.a).short + ' went to war with ' + ppl(f.b).short.replace('The ', 'the ') + '.'); }
  else if (f.k === 'peace') { if (known(f.a) || known(f.b)) toast(ppl(f.a).short + ' and ' + ppl(f.b).short.replace('The ', 'the ') + ' have made peace.'); }
  else if (f.k === 'ally') { if (known(f.a) || known(f.b)) toast(ppl(f.a).short + ' and ' + ppl(f.b).short.replace('The ', 'the ') + ' are now allies.'); }
  else if (f.k === 'gift') { if (f.b === me) toast(ppl(f.a).short + ' sent you a gift: +2 goods.'); }
  else if (f.k === 'meet') { const o = f.a === me ? f.b : f.b === me ? f.a : null; if (o) card(() => tellCard(o, 'You have met ' + ppl(o).name, ppl(o).pitch.split('. ')[0] + '. Greetings and small gifts are exchanged: +1 goods.' + (G.turn < 5 ? ' An envoy can open a trade road, once you know Council.' : ''))); }
  else if (f.k === 'story') { if (mine) card(() => infoCard('story', f.name, f.text, f.gain)); }
  else if (f.k === 'deed') { if (mine) card(() => infoCard('mon:' + f.id + ':' + me, D.DEEDS[f.id].name, 'You have earned a great work: ' + D.DEEDS[f.id].work.toLowerCase() + '. Tap any empty land tile inside your borders to build it, free.', '+3 population and 250 Legacy when built')); }
  else if (f.k === 'gone') toast(ppl(f.p).name + ' has left the coast.', 6000);
  else if (f.k === 'say') { if (mine) toast(f.t); }
}
const known = p => p === me || E.rel(G, me, p).met;
function tween(ms, f) { return new Promise(r => { const t0 = performance.now(); (function k() { const t = Math.min(1, (performance.now() - t0) / ms); f(t * t * (3 - 2 * t)); t < 1 ? requestAnimationFrame(k) : r(); })(); }); }
function onScreen(p) { const [x, y] = R.project(p[0], p[1], 0), [w, h] = R.size(); return x > 30 && x < w - 30 && y > 80 && y < h - 150; }
function glide(x, y, ms) { const a = R.view.x, b = R.view.y; return tween(R.calm ? 1 : ms || 350, t => { R.view.x = a + (x - a) * t; R.view.y = b + (y - b) * t; }); }
let spin = null; async function turnMap(d) { if (spin) return; spin = 1; const a = R.view.rot, b = Math.round(a / (Math.PI / 4)) * Math.PI / 4 + d * Math.PI / 4; await tween(R.calm ? 1 : 300, t => { R.view.rot = a + (b - a) * t; }); spin = null; }

/* ------------------------------------------------------------ selection */
function select(s) { sel = s; const u = s && s.unit && E.unit(G, s.unit); R.sel = s ? { x: s.x, y: s.y } : null; const act = u && u.owner === me && myTurn();
  R.moves = act ? E.reach(G, u) : null; R.targets = act ? E.targets(G, u).map(v => [v, E.preview(G, u, v)]) : null; sheet(); tips(); advise(); }
const myTurn = () => G && !demo && !G.over && G.order[G.cur] === me && !busy;
async function act(f) { if (busy) return; busy = R.busy = true; let r; try { r = f(); await drain(); } finally { busy = R.busy = false; } save(); refresh(); next(); return r; }
async function tap(sx, sy) {
  if (!G || demo || busy || cardOpen) return; const t = R.pick(G, sx, sy), pu = R.pickUnit(G, sx, sy);
  const u = sel && sel.unit ? E.unit(G, sel.unit) : null;
  if (u && u.owner === me) {
    const foe = pu && R.targets && R.targets.find(q => q[0] === pu) || t && R.targets && R.targets.find(q => q[0].x === t.x && q[0].y === t.y);
    if (foe) { await act(() => E.attack(G, u, foe[0])); reselect(u); return; }
    if (t && R.moves && R.moves.has(t.y * 18 + t.x)) { await act(() => E.move(G, u, t.x, t.y)); reselect(u); return; }
  }
  const at = pu ? E.tile(G, pu.x, pu.y) : t; if (!at || !vis(at.x, at.y)) { select(null); if (at) { sel = { x: at.x, y: at.y, fog: true }; R.sel = null; sheet(); } return; }
  Snd.play('tap'); const here = E.unitAt(G, at.x, at.y);
  // first tap picks the unit, a second tap picks the ground under it
  if (here && !(sel && sel.x === at.x && sel.y === at.y && sel.unit)) select({ x: at.x, y: at.y, unit: here.id }); else if (sel && sel.x === at.x && sel.y === at.y && !here) select(null); else select({ x: at.x, y: at.y });
}
function reselect(u) { const v = E.unit(G, u.id); if (!v) return select(null); if (v.moved && v.acted && !E.standing(G, v)) select(null); else select({ x: v.x, y: v.y, unit: v.id }); }

const effText = o => { const a = []; const n = (v, s) => a.push((v > 0 ? '+' : '−') + Math.abs(v) + ' ' + s); if (o.g) n(o.g, 'goods'); if (o.pop) n(o.pop, 'population at home'); if (o.popAll) n(o.popAll, 'population in every settlement'); if (o.lg) n(o.lg, 'Legacy'); if (o.tAll) n(o.tAll, 'trust with everyone'); if (o.t) for (const q in o.t) n(o.t[q], 'trust with ' + ppl(E.effWho(G, me, q)).short.replace('The ', 'the ')); if (o.unit) a.push('a new ' + D.UNIT_NAMES[me][o.unit]); if (o.ottersMine) a.push(o.ottersMine > 0 ? 'otters in your waters recover' : 'one fewer otter in each of your rafts'); return a.join(', ') || 'No effect'; };

function sheet() {
  const el = $('#sheet'); if (!sel || !G || demo) { el.hidden = true; $('#advice').hidden = !$('#advice').textContent; return; }
  $('#advice').hidden = true; el.hidden = false; const t = E.tile(G, sel.x, sel.y), x = '<button class="x" data-do="close" aria-label="Close">×</button>';
  if (sel.fog) { el.innerHTML = `<div class="sh"><div><h2>Fog</h2><p>Nobody from your settlements has been this way yet. Send someone.</p></div>${x}</div>`; return; }
  const u = sel.unit && E.unit(G, sel.unit), c = E.cityAt(G, sel.x, sel.y); let h = '';
  if (u) {
    const d = D.UNITS[u.type], st = u.owner === me ? E.standing(G, u) : null, ab = d.sea ? '' : E.aboard(G, u) ? ' At sea.' : '';
    h = `<div class="sh">${pic(R.unitModel(G, u))}<div><h2>${E.unitName(G, u)}</h2><p>${u.owner === me ? D.UNIT_BLURB[u.type] + ab : ppl(u.owner).name + ab}</p></div>${x}</div>
    <div class="facts"><span>Strength <b>${u.hp}/${u.max}</b></span><span>Attack <b>${E.atk(G, u)}</b></span><span>Defense <b>${E.def(G, u)}${E.defBonus(G, u) > 1 ? ' ×' + E.defBonus(G, u) : ''}</b></span><span>Travel <b>${E.moveBudget(G, u)}</b></span>${u.vet ? '<span><b>Veteran</b></span>' : ''}</div>`;
    if (st && myTurn()) {
      const later = !st.ready ? 'You have just arrived. Do this next year.' : '';
      if (st.k === 'claim') h += `<button class="big" data-do="stand" ${st.ok ? '' : 'disabled'}>${st.site.kind === 'open' ? 'Found a settlement at ' + st.site.name : 'Make an accord with ' + st.site.name}<small>${later || (st.cost ? st.cost + ' goods' + (P().goods < st.cost ? ', and you have ' + P().goods : '') : 'Free')}</small></button>`;
      if (st.k === 'take') h += `<button class="big" data-do="stand" ${st.ok ? '' : 'disabled'}>Take ${st.city.name}<small>${later || 'It will count for half its Legacy'}</small></button>`;
      if (st.k === 'road') h += `<button class="big" data-do="stand">Open a trade road to ${st.city.name}<small>+3 goods now, +1 a year for both peoples. The envoy stays there.</small></button>`;
      if (st.k === 'poach') h += `<button class="big" data-do="stand" ${st.ok ? '' : 'disabled'}>Hunt otter<small>${!st.ok ? 'Not again this year' : '+' + E.otterPay(G, me) + ' goods' + (st.whose ? ', but these are ' + ppl(st.whose).short.replace('The ', 'the ') + '’s waters: −1 trust' : '') + (st.tile.pods === 1 ? '. This is the last one.' : '')}</small></button>`;
    }
  } else if (c) {
    const own = c.owner === me; h = `<div class="sh">${pic(R.cityModel(c))}<div><h2>${c.name}</h2><p>${ppl(c.owner).name}. Size ${c.lvl}${c.wall ? ', stockaded' : ''}.${own ? ` Pays ${E.cityIncome(G, c)} goods a year.` : ''}</p></div>${x}</div>`;
    if (own) { const n = E.need(c); h += `<div class="bar">${Array.from({ length: n }, (_, i) => `<i class="${i < c.pop ? 'on' : ''}"></i>`).join('')}</div><div class="facts"><span>Population <b>${c.pop}/${n}</b></span><span>Units <b>${E.homeCount(G, c)}/${E.capOf(c)}</b></span></div><div class="acts">`;
      const say = { tech: 'Not learned', full: 'Settlement is full', busy: 'Move the unit here first', sea: 'Needs open shallows', cost: 'Not enough goods' };
      for (const k in D.UNITS) { const why = E.canTrain(G, c, k); if (why === 'no' || (why === 'tech' && k !== 'envoy' && k !== 'rider')) continue; h += `<button class="act ${why ? 'no' : ''}" data-train="${k}" ${why && why !== 'tech' ? 'disabled' : ''}>${pic('unit:' + me + ':' + k, 46)}<b>${D.UNIT_NAMES[me][k]}</b><span class="cost">${E.unitCost(me, k)} goods</span>${why ? `<span>${why === 'tech' ? 'Learn ' + D.TECHS[D.UNITS[k].tech].name : say[why]}</span>` : ''}</button>`; }
      if (!c.wall && E.has(G, me, 'stock')) h += `<button class="act ${E.canWall(G, c) ? '' : 'no'}" data-do="wall" ${E.canWall(G, c) ? '' : 'disabled'}>${pic('wall', 46)}<b>Stockade</b><span class="cost">${E.wallCost(me)} goods</span></button>`;
      h += '</div>'; }
    else if (known(c.owner)) h += `<button class="big alt" data-open="peoples">Speak with ${ppl(c.owner).short.replace('The ', 'the ')}</button>`;
  } else {
    const ter = D.TERRAIN[t.t], o = E.ownerOf(G, t), res = t.res ? D.RES[t.res].name : '', work = t.imp ? (t.imp.startsWith('mon_') ? D.DEEDS[t.imp.slice(4)].work : { farm: 'Farm', sawyer: 'Sawyers’ camp', ranch: 'Ranch', mill: 'Windmill', workshop: 'Workshop', tannery: 'Tannery' }[t.imp]) : '';
    const name = t.site ? t.site.name : t.story ? t.story.name : work || res || ter.name;
    const icon = t.site ? (t.site.kind === 'open' ? 'open' : 'village') : t.story ? 'story' : t.imp ? (t.imp.startsWith('mon_') ? 'mon:' + t.imp.slice(4) + ':' + t.monBy : t.imp) : t.res ? (t.res === 'otter' && t.pods < 3 ? 'otter' + t.pods : t.res) : { f: 'tree0', o: 'oak', m: 'mountain' }[t.t];
    const note = t.site ? t.site.note + (t.site.kind === 'open' ? ` Walk a unit here to found a settlement (${E.claimCost(G, me, t.site)} goods).` : ` Walk a unit here to make an accord (${E.claimCost(G, me, t.site)} goods).`) : t.story ? (t.story.by[me] ? t.story.text : 'A landmark. Send someone to see it.') : res && res !== name ? ter.name : t.res === 'otter' ? `${t.pods} of 3 in this raft. ${t.pods === 1 ? 'Hunt this one and the raft is gone for good.' : 'Leave some, and the raft recovers.'}` : [name !== ter.name ? ter.name : '', ter.cover ? 'Good cover for defenders' : '', ter.deep && !E.has(G, me, 'sea') ? 'You need Seafaring to cross' : ''].filter(Boolean).join('. ');
    h = `<div class="sh">${icon ? pic(icon) : ''}<div><h2>${name}</h2><p>${note}${note && !/[.!?]$/.test(note) ? '.' : ''}${o && !t.site ? ' ' + (o === me ? 'Land of ' + E.city(G, t.city).name + '.' : ppl(o).name + '.') : ''}</p></div>${x}</div>`;
    if (o === me && myTurn()) {
      const w = E.worksFor(G, me, t), ds = E.canMonument(G, me, t) ? E.freeDeeds(G, me) : []; if (w.length || ds.length) { h += '<div class="acts">';
        for (const id of ds) h += `<button class="act" data-mon="${id}">${pic('mon:' + id + ':' + me, 46)}<b>${D.DEEDS[id].work}</b><span class="cost">Free</span><span>+3 people</span></button>`;
        const im = { gather: t.res || 'acorn', hunt: 'elk', fish: 'fish', otter: 'otter1', tend: 'seed' };
        for (const q of w) h += `<button class="act ${q.ok ? '' : 'no'}" data-work="${q.w}" ${q.ok || q.tech ? '' : 'disabled'}>${pic(im[q.w] || q.w, 46)}<b>${D.WORKS[q.w].name}</b><span class="cost">${q.w === 'otter' ? '+' + E.otterPay(G, me) + ' goods' : q.cost + ' goods'}</span><span>${q.tech ? 'Learn ' + D.TECHS[q.tech].name : q.note || (q.gain ? '+' + q.gain + (q.gain > 1 ? ' people' : ' person') : '')}</span></button>`;
        h += '</div>'; } }
  }
  el.innerHTML = h; el.scrollTop = 0;
}

/* --------------------------------------------------------------- top bar */
function refresh() {
  if (!G || demo) return; $('#year').textContent = Math.min(1841, E.year(G)); $('#turn').textContent = `Year ${G.turn} of ${D.TURNS}`; $('#goods').textContent = P().goods; $('#income').textContent = '+' + E.income(G, me);
  const r = E.ranking(G), i = r.findIndex(q => q.p === me); $('#legacy').textContent = E.legacy(G, me).toLocaleString('en-US'); $('#place').textContent = ['1st', '2nd', '3rd', '4th'][i];
  const n = readyUnits().length; $('#ready').textContent = busy ? '' : n ? n + (n > 1 ? ' units ready' : ' unit ready') : 'All done'; $('#end').disabled = busy || G.over;
  $('[data-open=tech]').classList.toggle('dot', Object.keys(D.TECHS).some(id => E.techOpen(G, me, id) && E.techCost(G, me, id) <= P().goods)); $('[data-open=deeds]').classList.toggle('dot', E.freeDeeds(G, me).length > 0);
  tips(); advise(); if (sel) sheet();
}
const readyUnits = () => E.unitsOf(G, me).filter(u => !u.moved || (!u.acted && (E.standing(G, u) || {}).ok));
function tips() { R.tips = []; if (!myTurn() || (sel && sel.unit)) return; for (const t of G.tiles) if (E.ownerOf(G, t) === me) { const w = E.worksFor(G, me, t).filter(q => q.ok && (q.gain || q.w === 'tannery' || (q.w === 'otter' && t.pods > 1))); if (w.length) R.tips.push({ t, s: '+' }); } }
let adv = null;
function advise() { // one plain suggestion at a time
  const el = $('#advice'); adv = null; let s = '';
  if (myTurn() && prefs.advice) {
    const us = E.unitsOf(G, me), stand = us.find(u => (E.standing(G, u) || {}).ok && E.standing(G, u).k !== 'poach'), foe = us.find(u => E.targets(G, u).length), w = R.tips[0], tech = Object.keys(D.TECHS).filter(id => E.techOpen(G, me, id) && E.techCost(G, me, id) <= P().goods), free = us.find(u => !u.moved && !(E.standing(G, u) || {}).ready), spot = G.tiles.find(q => E.canMonument(G, me, q)), dd = spot && E.freeDeeds(G, me)[0], c = E.citiesOf(G, me).find(q => !E.canTrain(G, q, 'hand'));
    const waits = us.find(u => { const q = E.standing(G, u); return q && q.k === 'claim' && q.ready && !q.ok; });
    if (stand) { const q = E.standing(G, stand); s = q.k === 'claim' ? (q.site.kind === 'open' ? 'You can found a settlement at ' : 'You can make an accord with ') + q.site.name : q.k === 'road' ? 'Your envoy can open a trade road' : 'You can take ' + q.city.name; adv = { unit: stand }; }
    else if (foe) { s = 'An enemy is within reach'; adv = { unit: foe }; }
    else if (dd) { s = 'Build your ' + D.DEEDS[dd].work.toLowerCase() + ': tap an empty tile of yours'; adv = { tile: spot }; }
    else if (waits) s = 'Save goods here for an accord next year';
    else if (free) { s = G.turn < 4 ? 'Tap your ' + E.unitName(G, free) + ', then a white circle to explore' : E.unitName(G, free) + ' is ready to move'; adv = { unit: free }; }
    else if (w) { s = 'Work the land: tap a + inside your border'; adv = { tile: w.t }; }
    else if (tech.length) { s = 'You can learn something new'; adv = { tech: true }; }
    else if (c && us.length < E.citiesOf(G, me).length + 2) { s = c.name + ' can raise another ' + D.UNIT_NAMES[me].hand; adv = { tile: c }; }
    else s = G.turn < 3 ? 'Nothing left to do. End the year to earn goods.' : '';
  }
  el.textContent = s; el.hidden = !s || !!sel;
}

/* ---------------------------------------------------------------- cards */
function card(f) { cards.push(f); }
function next() { if (cardOpen || demo) return; if (cards.length) { cards.shift()(); return; } const c = G && !G.over && E.citiesOf(G, me).find(q => q.up.length); if (c && !busy) upCard(c); }
function open(html, cls) { const m = $('#modal'); m.className = cls === 'start' ? 'thin' : ''; m.innerHTML = `<div class="card ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; cardOpen = true; R.sel = R.sel; const b = m.querySelector('.big,.pickcard'); if (b && matchMedia('(hover:hover)').matches) b.focus({ preventScroll: true }); }
function shut() { $('#modal').hidden = true; $('#modal').innerHTML = ''; cardOpen = false; refresh(); next(); }
const X = '<button class="close" data-do="shut" aria-label="Close">×</button>';
function infoCard(img, title, text, gain) { open(`<div class="sh">${pic(img, 92).replace('<img', '<img style="width:92px;height:92px"')}<h2>${title}</h2></div><p style="margin-top:10px">${text}</p>${gain ? `<p><b>${gain}</b></p>` : ''}<button class="big" data-do="shut">Go on</button>`); }
function tellCard(p, title, text) { infoCard(face(p), title, text); }
function upCard(c) { const lvl = c.up[0], im = { store: 'workshop', scout: 'mon:seen:' + me, wall: 'wall', gift: 'mon:trade:' + me, feast: 'hut', land: 'open', great: 'unit:' + me + ':great', house: 'mon:accord:' + me };
  open(`<h2>${c.name} has grown to size ${lvl}</h2><p>Choose what the people make of it.</p><div class="two">${E.upChoices(lvl).map(k => `<button class="pickcard" data-up="${k}" data-city="${c.id}">${pic(im[k], 76)}<b>${E.UPS[k][0]}</b><span>${E.UPS[k][1]}</span></button>`).join('')}</div>`); }
function yearCard() { const y = D.YEARS[E.year(G)]; if (!y) return; card(() => { Snd.play('bell'); open(`<div class="when">${E.year(G)}</div><h2>${y.title}</h2><p>${y.text}</p>${['a', 'b'].filter(k => y[k]).map((k, i) => `<button class="big ${i ? 'alt' : ''}" data-year="${k}" ${E.canChoose(G, me, y[k]) ? '' : 'disabled'}>${y[k][0]}${Object.keys(y[k][1]).length ? `<small>${effText(y[k][1])}</small>` : ''}</button>`).join('')}`, y.grave ? 'grave' : ''); }); }
function mailCards() { for (const m of G.mail.splice(0)) { const p = ppl(m.from); if (!G.players[m.from].alive) continue;
  if (m.kind === 'warn') card(() => tellCard(m.from, p.name + ' is losing patience', 'Your people have been camping on their land or hunting in their waters. Move off, send a gift, or expect trouble.'));
  else card(() => { const ok = m.kind === 'peace' ? E.atWar(G, me, m.from) : E.wouldAlly(G, m.from, me); if (!ok) return shut(); open(`<div class="sh">${pic(face(m.from), 92).replace('<img', '<img style="width:92px;height:92px"')}<h2>${m.kind === 'peace' ? p.name + ' asks for peace' : p.name + ' offers an alliance'}</h2></div><p style="margin-top:10px">${m.kind === 'peace' ? 'They have had enough of this. The fighting would stop at once.' : 'Allies share what they see and trade more freely, and each gains Legacy. You may keep one alliance at a time.'}</p><button class="big" data-mail="${m.kind}" data-who="${m.from}">Accept</button><button class="big alt" data-do="shut">Not now</button>`); }); } }

function techCard() {
  const have = P().goods; if (!techSel) techSel = Object.keys(D.TECHS).find(id => E.techOpen(G, me, id) && E.techCost(G, me, id) <= have) || Object.keys(D.TECHS).find(id => E.techOpen(G, me, id)) || 'gather';
  let h = X + `<h2>Knowledge</h2><p>You have <b>${have}</b> goods. Costs rise as you learn and as you spread.</p>`;
  for (const b of D.BRANCHES) { h += `<div class="branch"><h3>${b}</h3><div class="row">`; for (const id in D.TECHS) { const q = D.TECHS[id]; if (q.b !== b) continue; const kn = P().techs[id], op = E.techOpen(G, me, id), c = E.techCost(G, me, id); h += `<button class="tech ${kn ? 'known' : op ? (c <= have ? 'can' : '') : 'shut'}" data-tech="${id}" aria-pressed="${techSel === id}">${pic(q.icon.replace(/^u_/, 'unit:' + me + ':'), 42)}<b>${q.name}</b><i>${kn ? 'Known' : c}</i></button>`; } h += '</div></div>'; }
  const q = D.TECHS[techSel], c = E.techCost(G, me, techSel), kn = P().techs[techSel], op = E.techOpen(G, me, techSel);
  h += `<div class="detail"><h3>${q.name}</h3><p>${q.does}</p><p class="note">${q.note}</p>${kn ? '' : `<button class="big" data-learn="${techSel}" ${op && c <= have ? '' : 'disabled'}>${op ? 'Learn for ' + c + ' goods' : 'First learn ' + D.TECHS[q.req].name}</button>`}</div>`;
  const old = $('#modal .card'), st = old && old.dataset.k === 'tech' ? old.scrollTop : 0; open(h, 'wide'); const k = $('#modal .card'); k.dataset.k = 'tech'; k.style.animation = st ? 'none' : ''; k.scrollTop = st;
}
function peoplesCard() {
  let h = X + '<h2>Peoples of the coast</h2><p>Trust grows with trade roads and gifts. It falls when your armed bands camp on others’ land or hunt their otters.</p>';
  for (const q of D.ORDER) if (q !== me) { const p = ppl(q), r = E.rel(G, me, q); if (!r.met) { h += `<div class="folk">${pic('village')}<div><h3>Not yet met</h3><p>Someone else lives along this coast.</p></div></div>`; continue; }
    if (!G.players[q].alive) { h += `<div class="folk">${pic(face(q))}<div><h3>${p.name}</h3><p>Gone from the coast.</p></div></div>`; continue; }
    const st = { peace: 'At peace', war: 'At war', ally: 'Allies' }[r.st], roads = G.roads.filter(z => (z.a === me && z.b === q) || (z.a === q && z.b === me)).length, dots = Array.from({ length: 5 }, (_, i) => `<i class="${r.trust < 0 ? (i < -r.trust ? 'n' : '') : i < r.trust ? 'y' : ''}"></i>`).join('');
    h += `<div class="folk">${pic(face(q))}<div><h3>${p.name}</h3><p>${p.leader}. ${st}, ${roads} trade road${roads === 1 ? '' : 's'}, Legacy ${E.legacy(G, q).toLocaleString('en-US')}.</p><p>Trust <span class="trust" role="img" aria-label="${r.trust}">${dots}</span></p></div><div class="btns">`;
    if (r.st === 'war') { const y = E.wouldPeace(G, me, q, false), z = P().goods >= 5 && E.wouldPeace(G, me, q, true); h += `<button class="small" data-dip="peace" data-who="${q}" ${y ? '' : 'disabled'}>Offer peace</button>${y ? '' : `<button class="small" data-dip="pay" data-who="${q}" ${z ? '' : 'disabled'}>Peace, with 5 goods</button>`}`; }
    else { h += `<button class="small" data-dip="gift" data-who="${q}" ${P().goods >= 3 && r['g' + me] !== G.turn ? '' : 'disabled'}>Send a gift, 3 goods</button>`; if (r.st === 'peace') h += `<button class="small" data-dip="ally" data-who="${q}" ${E.wouldAlly(G, me, q) ? '' : 'disabled'}>Alliance</button>`; h += `<button class="small war" data-dip="war" data-who="${q}">Declare war</button>`; }
    h += '</div>' + (r.st === 'peace' && !E.wouldAlly(G, me, q) ? `<p style="grid-column:1/-1;font-size:13px">${E.allyOf(G, me) ? 'You already have an ally.' : E.allyOf(G, q) ? 'They already have an ally.' : 'An alliance needs trust of 5 and a trade road.'}</p>` : '') + '</div>'; }
  open(h);
}
function deedsCard() { let h = X + '<h2>Deeds</h2><p>Each deed earns one great work, free to build on empty land of yours: +3 population and 250 Legacy.</p>'; for (const id in D.DEEDS) { const d = D.DEEDS[id], [a, b] = E.deedProgress(G, me, id), done = P().deeds[id]; h += `<div class="deed">${pic('mon:' + id + ':' + me)}<div><b>${d.name}</b><p>${d.need}. Earns: ${d.work.toLowerCase()}.</p></div><em>${P().works[id] ? 'Built' : done ? 'Ready' : Math.min(a, b) + '/' + b}</em></div>`; }
  const L = E.legacyParts(G, me); h += `<h3>Your Legacy so far</h3><table>${Object.entries(L).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table><p style="margin-top:12px">Otters left on the whole coast: <b>${E.ottersLeft(G)}</b> of ${G.pods0}.</p>`; open(h); }
function moreCard() { open(X + `<h2>Fort Ross</h2><div class="list"><button data-alm="0">How to play</button><button data-open="almanac">Almanac: the real history</button><button data-do="sound">Sound: ${prefs.sound ? 'on' : 'off'}</button><button data-do="advice">Suggestions: ${prefs.advice ? 'on' : 'off'}</button><button data-do="menu">Leave to the title page</button></div>`); }
function almCard() { open(X + `<h2>Almanac</h2><p>What happened, what the game changed, and why.</p><div class="list">${D.ALMANAC.map((a, i) => `<button data-alm="${i}">${a[0]}</button>`).join('')}</div>`); }
function pageCard(i) { const a = D.ALMANAC[i]; open(X + `<h2>${a[0]}</h2>${a[1].map(p => `<p>${p}</p>`).join('')}<button class="big alt" data-open="almanac">All pages</button>`); }
function warCard(q) { const al = E.allied(G, me, q); open(`<div class="sh">${pic(face(q), 92).replace('<img', '<img style="width:92px;height:92px"')}<h2>War with ${ppl(q).name}?</h2></div><p style="margin-top:10px">You lose ${al ? 300 : 150} Legacy and any trade roads between you, and the others will trust you less. In thirty years, the real neighbors never did this.</p><button class="big" data-do="shut">Keep the peace</button><button class="big alt" data-dip="warsure" data-who="${q}">Declare war</button>`); }

function endCard() {
  write(SAVE, null); const r = E.ranking(G), i = r.findIndex(q => q.p === me), sc = E.legacy(G, me), top = Math.max(1, r[0].s), rank = D.RANKS.filter(q => sc >= q[0]).pop()[1]; Snd.play('bell');
  const alive = P().alive, ot = E.ottersLeft(G), pc = Math.round(ot / G.pods0 * 100);
  open(`<div class="when">${E.year(G)}</div><h2>${!alive ? 'Your people have left the coast' : i === 0 ? 'The coast remembers ' + ppl(me).short.replace('The ', 'the ') : 'The coast remembers ' + ppl(r[0].p).short.replace('The ', 'the ') + ' first'}</h2><p>Your legacy: <b>${sc.toLocaleString('en-US')}</b>. ${rank}.</p>
  <div class="rank">${r.map(q => `<div style="--c:${ppl(q.p).color}"><span>${ppl(q.p).name}</span><span>${q.s.toLocaleString('en-US')}</span><u style="width:${Math.max(2, q.s / top * 100)}%"></u></div>`).join('')}</div>
  <table>${Object.entries(E.legacyParts(G, me)).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
  <h3>And in fact</h3><p>${pc > 60 ? `Your coast kept ${pc}% of its otters. The real one did not.` : pc > 20 ? `${pc}% of the otters are left. The real coast did worse.` : 'The otters are nearly gone, as they were on the real coast.'} As 1842 began, the last of the Company’s people sailed for Sitka. The Kashaya stayed.</p>
  <button class="big" data-do="menu">Play another thirty years</button><button class="big alt" data-open="almanac">Read the almanac</button>`, 'wide');
}

/* ----------------------------------------------------------- game flow */
const pickd = { who: 'kash', level: 0, map: 'coast' };
function startCard() {
  const s = read(SAVE), ok = s && s.v === 1, p = ppl(pickd.who), seg = (k, a) => `<div class="seg">${a.map(([v, t]) => `<button data-seg="${k}" data-v="${v}" aria-pressed="${String(pickd[k]) === String(v)}">${t}</button>`).join('')}</div>`;
  open(`<h1>Fort Ross<small>Thirty years at Metini, 1812 to 1841</small></h1>${ok ? `<button class="big" data-do="resume">Continue<small>${ppl(s.human).short}, ${D.FIRST_YEAR + s.turn - 1}</small></button>` : ''}
  <div class="who">${D.ORDER.map(id => `<button data-who-pick="${id}" aria-pressed="${pickd.who === id}" style="--c:${ppl(id).color}">${pic('unit:' + id + ':hand', 62)}<span>${ppl(id).short}</span></button>`).join('')}</div>
  <div class="about" style="--c:${p.color}"><h2>${p.name}</h2><p>${p.pitch}</p><ul>${p.traits.map(t => `<li>${t}</li>`).join('')}</ul></div>
  ${seg('map', [['coast', 'The Sonoma coast'], ['imagined', 'An imagined coast']])}${seg('level', [[0, 'Fair weather'], [1, 'Coast weather'], [2, 'Winter storms']])}
  <button class="big ${ok ? 'alt' : ''}" data-do="begin">Begin in 1812</button><p class="foot"><button data-alm="0">How to play</button> · <button data-open="almanac">The real history</button> · <a href="classic/">The older real-time game</a></p>`, 'start');
}
function title() { demo = true; busy = R.busy = false; cards = []; cardOpen = false; sel = null; R.sel = R.moves = R.targets = null; R.tips = []; R.pos.clear(); R.ghosts = []; R.known = null; R.fade.clear();
  G = E.newGame({ seed: 18120910, map: 'coast', human: null, level: 1 }); for (let i = 0; i < 4 * 19; i++) { const p = G.order[G.cur]; E.startTurn(G, p); AI.turn(G, p); E.endTurn(G); } E.fx.length = 0; me = null; R.eye = null; R.all = true; Object.assign(R.view, { x: 9, y: 8.5, zoom: Math.max(34, Math.min(58, innerWidth / 15)), rot: Math.PI / 4 }); R.touch();
  $('#top').hidden = $('#dock').hidden = $('#cam').hidden = true; startCard(); }
function enter(g) { G = g; me = g.human; demo = false; R.eye = me; R.all = false; R.known = P().seen.slice(); cards = []; cardOpen = false; $('#modal').hidden = true; $('#modal').innerHTML = ''; $('#top').hidden = $('#dock').hidden = $('#cam').hidden = false; const c = E.citiesOf(G, me)[0]; Object.assign(R.view, { x: c.x, y: c.y, zoom: Math.max(70, Math.min(88, innerWidth / 6)), rot: Math.PI / 4 }); R.touch(); select(null); refresh(); }
function begin() { const g = E.newGame({ seed: (Math.random() * 2 ** 31) | 0, human: pickd.who, level: +pickd.level, map: pickd.map }); enter(g); E.startTurn(G, me); save(); refresh(); Snd.play('bell');
  const intro = { rac: 'The keel of the <i>Chirikov</i> has touched sand. You have axes, seed wheat, a few cannon, and orders to feed Alaska.', kash: 'A ship came up out of the sea and people walked out of it. They are cutting trees on the bluff at Metini. They seem to mean to stay.', artel: 'You paddled into Bodega Bay ahead of the ship. The kelp here is thick with otter, and nobody in Sitka can see you.', cali: 'A rider comes in with news: foreigners have built a fort north of Bodega. You have few soldiers and good horses.' }[me];
  card(() => open(`<div class="when">1812</div><h2>${ppl(me).home}</h2><p>${intro}</p><p>You have thirty years. Explore through the fog, make accords with villages, work the land inside your border, and leave the greatest <b>Legacy</b> by 1841.</p><button class="big" data-do="shut">Begin</button><button class="big alt" data-alm="0">How to play</button>`)); next(); }
function resume() { const s = read(SAVE); if (!s) return; enter(s); toast('Welcome back. It is ' + E.year(G) + '.'); next(); }
function save() { if (G && !demo && !busy && !G.over && G.order[G.cur] === me) write(SAVE, G); }
async function endYear(force) {
  if (!myTurn() || cardOpen) return; const rest = readyUnits().filter(u => !u.moved);
  if (!force && rest.length && !warned && G.turn < 6) { warned = true; toast('Some units can still move. Tap End year again to finish anyway.'); return; } warned = false;
  busy = R.busy = true; select(null); refresh(); E.endTurn(G);
  while (!G.over && G.order[G.cur] !== me) { const p = G.order[G.cur]; E.startTurn(G, p); AI.turn(G, p); await drain(true); E.endTurn(G); await wait(0); }
  if (G.over) { busy = R.busy = false; endCard(); return; }
  const was = P().goods; E.startTurn(G, me); await drain(); busy = R.busy = false; const c = E.citiesOf(G, me)[0]; if (c && P().goods > was) R.pop(c.x, c.y, '+' + (P().goods - was) + ' goods', '#b94f06'); Snd.play('goods');
  mailCards(); yearCard(); save(); refresh(); next();
}

/* --------------------------------------------------------------- clicks */
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (b.id !== 'end') Snd.play('tap');
  if (b.id === 'end') return endYear();
  if (b.id === 'advice') { if (!adv) return; if (adv.tech) { techSel = null; return techCard(); } const t = adv.unit || adv.tile; if (!onScreen([t.x, t.y])) await glide(t.x, t.y); return select({ x: t.x, y: t.y, unit: adv.unit ? adv.unit.id : 0 }); }
  if (d.cam) { if (d.cam === 'h') { const c = E.citiesOf(G, me)[0]; if (c) glide(c.x, c.y); } else turnMap(d.cam === 'l' ? 1 : -1); return; }
  if (d.open) { if (busy && !demo) return; const o = { tech: () => { techSel = null; techCard(); }, peoples: peoplesCard, deeds: deedsCard, more: moreCard, almanac: almCard }[d.open]; return o(); }
  if (d.alm) return pageCard(+d.alm);
  if (d.whoPick) { pickd.who = d.whoPick; const st = $('.card').scrollTop; startCard(); $('.card').style.animation = 'none'; $('.card').scrollTop = st; return; }
  if (d.seg) { pickd[d.seg] = d.v; const st = $('.card').scrollTop; startCard(); $('.card').style.animation = 'none'; $('.card').scrollTop = st; return; }
  if (d.tech) { techSel = d.tech; return techCard(); }
  if (d.learn) { const id = d.learn; cardOpen = true; await act(() => E.learn(G, me, id)); techSel = id; toast('Learned ' + D.TECHS[id].name + '.'); return techCard(); }
  if (d.year) { const y = D.YEARS[E.year(G)]; $('#modal').hidden = true; cardOpen = false; await act(() => E.applyYear(G, me, y[d.year][1])); return; }
  if (d.up) { const c = E.city(G, +d.city); $('#modal').hidden = true; cardOpen = false; await act(() => E.applyUp(G, c, d.up)); return; }
  if (d.mail) { const q = d.who; $('#modal').hidden = true; cardOpen = false; await act(() => d.mail === 'peace' ? E.makePeace(G, q, me) : E.makeAlly(G, q, me)); return; }
  if (d.dip) { const q = d.who; if (d.dip === 'war') return warCard(q); cardOpen = true;
    await act(() => d.dip === 'gift' ? E.gift(G, me, q) : d.dip === 'ally' ? E.wouldAlly(G, me, q) && E.makeAlly(G, me, q) : d.dip === 'warsure' ? E.declareWar(G, me, q) : (d.dip === 'pay' ? (P().goods -= 5, G.players[q].goods += 5) : 0, E.makePeace(G, me, q))); return peoplesCard(); }
  if (d.train) { const c = E.cityAt(G, sel.x, sel.y); if (E.canTrain(G, c, d.train) === 'tech') { techSel = D.UNITS[d.train].tech; return techCard(); } await act(() => E.train(G, c, d.train)); return; }
  if (d.work) { const t = E.tile(G, sel.x, sel.y), w = E.worksFor(G, me, t).find(q => q.w === d.work); if (w && w.tech) { techSel = w.tech; return techCard(); } await act(() => E.work(G, me, t, d.work)); if (!E.worksFor(G, me, t).length) select(null); return; }
  if (d.mon) { const t = E.tile(G, sel.x, sel.y); await act(() => E.monument(G, me, t, d.mon)); return select(null); }
  switch (d.do) {
    case 'close': return select(null); case 'shut': return demo ? startCard() : shut();
    case 'stand': { const u = E.unit(G, sel.unit); await act(() => E.stand(G, u)); return reselect(u); }
    case 'wall': { const c = E.cityAt(G, sel.x, sel.y); await act(() => E.buildWall(G, c)); return; }
    case 'sound': prefs.sound = !prefs.sound; write(PREF, prefs); if (Snd.c) prefs.sound ? Snd.c.resume() : Snd.c.suspend(); return moreCard();
    case 'advice': prefs.advice = !prefs.advice; write(PREF, prefs); refresh(); return moreCard();
    case 'menu': save(); return title(); case 'begin': return begin(); case 'resume': return resume();
  }
});

/* ---------------------------------------------------- pointer & keyboard */
const cv = $('#board'), pts = new Map(); let down = null, pinch = null;
const zlim = z => Math.max(26, Math.min(130, z));
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) down = { x: e.clientX, y: e.clientY, vx: R.view.x, vy: R.view.y, moved: false }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), z: R.view.zoom, r: R.view.rot }; if (down) down.moved = true; } });
cv.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); R.view.zoom = zlim(pinch.z * d / pinch.d); let q = Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.a; q = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(q) > .18 || pinch.on) { if (!pinch.on) { pinch.on = q > 0 ? .18 : -.18; } R.view.rot = pinch.r + q - pinch.on; } return; }
  if (!down || pts.size > 1) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (!down.moved && Math.hypot(dx, dy) < 9) return;
  if (!down.moved) { down.moved = true; down.x = e.clientX; down.y = e.clientY; return; }
  const v = R.view, a = dx / v.zoom, b = dy / v.zoom / S.TILT, c = Math.cos(v.rot), s = Math.sin(v.rot); v.x = Math.max(-1, Math.min(18, down.vx - (a * c + b * s))); v.y = Math.max(-1, Math.min(18, down.vy - (-a * s + b * c)));
});
const up = e => { const had = pts.delete(e.pointerId); if (had && e.type === 'pointerup' && down && !down.moved && pts.size === 0) tap(e.clientX, e.clientY); if (pts.size < 2) pinch = null; if (pts.size === 1) { const p = [...pts.values()][0]; down = { x: p[0], y: p[1], vx: R.view.x, vy: R.view.y, moved: true }; } if (!pts.size) down = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); const a = R.unproject(e.clientX, e.clientY, .2); R.view.zoom = zlim(R.view.zoom * Math.exp(-e.deltaY * .0014)); const b = R.unproject(e.clientX, e.clientY, .2); R.view.x += a[0] - b[0]; R.view.y += a[1] - b[1]; }, { passive: false });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || demo) return; const k = e.key.toLowerCase(); if (k === 'escape') return cardOpen ? ($('#modal [data-do=shut]') && shut()) : select(null); if (cardOpen) return;
  if (k === 'q') turnMap(1); if (k === 'e') turnMap(-1); if (k === 't') { techSel = null; techCard(); } if (k === 'enter' && (document.activeElement === document.body)) endYear();
  if (k === 'n' || k === 'tab') { const u = readyUnits(); if (u.length) { e.preventDefault(); const i = u.findIndex(q => sel && q.id === sel.unit), v = u[(i + 1) % u.length]; glide(v.x, v.y); select({ x: v.x, y: v.y, unit: v.id }); } }
  const m = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[k]; if (m) { const c = Math.cos(R.view.rot), s = Math.sin(R.view.rot); R.view.x += (m[0] * c + m[1] * s) * .7; R.view.y += (-m[0] * s + m[1] * c) * .7; } });
addEventListener('resize', () => R.resize()); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (Snd.c) Snd.c.suspend(); } else if (Snd.c && prefs.sound) Snd.c.resume(); });

/* ----------------------------------------------------------------- loop */
let last = 0, lk = '';
function loop(now) {
  requestAnimationFrame(loop); if (!G || document.hidden) return; const v = R.view; if (demo && !R.calm) v.rot += .0006;
  const k = [v.x, v.y, v.zoom, v.rot].join(), hot = k !== lk || busy || R.puffs.length || R.pops.length || R.fade.size;
  if (!hot && now - last < (R.calm ? 240 : 48)) return; last = now; lk = k; R.draw(G, now);
}
R.init(cv); title(); requestAnimationFrame(loop);
window.FR = { get G() { return G; }, get busy() { return busy; }, get cardOpen() { return cardOpen; }, E, R, select, endYear, tap };
})();
