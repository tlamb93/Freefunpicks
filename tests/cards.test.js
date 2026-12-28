const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../js/cards.js'), E = require('../js/engine.js');
const list = Array.from({ length: 450 }, (_, i) => ({ id: String(i), lg: 'nba', nm: 'P' + i, sh: 'P' + i, tid: String(i % 30), avg: 60 - i / 8, gp: 30 })), pool = C.rate(list, p => p.avg);
let seed = 7; const rng = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

test('better players get better ratings, and tiers get rarer toward the top', () => {
  assert.equal(pool.icon[0].ovr, 99); const n = C.TIERS.map(t => pool[t].length);
  assert.ok(n[4] >= 5 && n[4] < n[3] && n[3] < n[2] && n[2] < n[1], n.join()); assert.equal(n.reduce((a, b) => a + b), 420);
});
test('packs follow their odds, keep their guarantee and never repeat a player', () => {
  for (const t of C.TIERS) {
    const P = C.PACKS[t], count = {}; assert.equal(P.odds.reduce((a, b) => a + b), 100, t);
    for (let i = 0; i < 3000; i++) {
      const got = C.draw(t, pool, rng); assert.equal(got.length, P.n); assert.equal(new Set(got.map(p => p.id)).size, P.n);
      if (P.sure) assert.ok(got.some(p => C.TIERS.indexOf(p.tier) >= P.sure), t);
      got.forEach(p => { count[p.tier] = (count[p.tier] || 0) + 1; });
    }
    if (t === 'bronze') { assert.ok(Math.abs(count.bronze / 9000 - 0.7) < 0.02); assert.ok(!count.icon); }
  }
});
test('winning picks earn packs, Locks earn the best, and opened ones are used up', () => {
  const w = (conf, res = 'W') => ({ conf, res }), picks = [w(1), w(1), w(1), w(1), w(2), w(3), w(3, 'L'), w(1, null)], cards = C.blank();
  assert.deepEqual(C.waiting({ picks, cards }), { bronze: 1, silver: 2, gold: 1 }); assert.equal(C.earnedPacks(picks).toNext, 2);
  cards.opened = { gold: 1, silver: 5 }; assert.deepEqual(C.waiting({ picks, cards }), { bronze: 1, silver: 0, gold: 0 });
});
test('neighbors on the field build chemistry, and the team card links to its players', () => {
  const p = (lg, tid, x) => ({ lg, tid, ...x }), empty = n => Array(n).fill(null);
  const nba = [p('nba', '2'), p('nba', '2'), p('nba', '17'), null, p('nba', '7'), null], r = C.chemistry('nba', nba);
  assert.equal(r.n.team, 1); assert.equal(r.n.group, 1); assert.equal(r.boost, 25);                       // C-F teammates, C-F same division
  assert.equal(C.chemistry('nba', [null, p('nba', '2'), p('nba', '2'), null, null, null]).boost, 0);  // not next to each other
  assert.equal(C.chemistry('nba', [null, p('nba', '2'), p('nba', '2'), null, null, p('nba', '2', { team: 1 })]).boost, 40);
  assert.equal(C.chemistry('cfb', [p('cfb', '1', { cf: 'SEC' }), p('cfb', '3', { cf: 'SEC' }), p('cfb', '4'), p('cfb', '5'), ...empty(4)]).boost, 5);
  assert.equal(C.chemistry('soccer', Array.from({ length: 11 }, (_, i) => p('epl', '' + i)).concat(null)).boost, 80);
  assert.equal(C.chemistry('nfl', Array(7).fill(p('nfl', '1')).concat(null)).boost, 100); assert.equal(C.chemistry('nhl', empty(7)).boost, 0);
});
test('every formation is drawable, and cards only sit where they can play', () => {
  for (const s in C.POOLS) {
    const F = Field.FORM[s], sp = Field.spots(s), h = F.card * 1.4 / F.ratio;
    F.next.forEach(l => l.forEach(i => assert.ok(sp[i] && !sp[i].team))); assert.equal(new Set(F.next.map(l => l.slice().sort().join())).size, F.next.length);
    F.spots.forEach(([n, x, y], i) => { assert.ok(x >= F.card / 2 && x <= 100 - F.card / 2 && y >= h / 2 && y <= 100 - h / 2, s + ' ' + n + ' leaves the field'); F.spots.slice(i + 1).forEach(([m, a, b]) => assert.ok(Math.abs(a - x) >= F.card || Math.abs(b - y) >= h, `${s} ${n} overlaps ${m}`)); });
    assert.ok(Field.turf(s).length > 50);
  }
  const c = (id, pos, x) => ({ id, pos, lg: 'nfl', ...x }), te = c('1', 'TE'), rb = c('2', 'RB'), wr = [3, 4, 5, 6].map(i => c('' + i, 'WR')), qb = [c('7', 'QB'), c('8', 'QB')];
  const at = Field.seat('nfl', [rb, ...wr, te, ...qb, c('9', 'Team', { team: 1 })]); assert.equal(at.filter(Boolean).length, 8); assert.ok(!at.includes(qb[1])); assert.equal(at[18].id, '9');
  at.forEach((x, i) => assert.ok(!x || Field.fits(Field.spots('nfl')[i], x)));
});
test('big games pay, ordinary ones do not, and squad, chemistry and hot cards add up', () => {
  const g = { tier: 'gold', avg: 30 };
  assert.equal(C.payout(g, 33, {}).coins, 0); assert.equal(C.payout({ ...g, avg: 5 }, 15, {}).coins, 0);
  assert.equal(C.payout(g, 40, {}).coins, 18); assert.equal(C.payout(g, 40, { squad: 1, boost: 50 }).coins, 54); assert.equal(C.payout(g, 40, { hot: 1 }).coins, 27);
  const m = C.payout(g, 61, {}); assert.equal(m.coins, 36); assert.equal(m.monster, true);
});
test('hot cards rate higher for a week, then go back', () => {
  const c = { ovr: 97, hot: '2027-01-03T00:00:00Z' };
  assert.equal(C.ovr(c, new Date('2027-01-01')), 99); assert.equal(C.ovr(c, new Date('2027-01-04')), 97);
});
test('trade-ins use extras first and protect the squad', () => {
  const own = {}, b = pool.bronze.slice(0, 5); b.forEach(p => C.add(own, p, 'now')); C.add(own, b[0], 'now'); const k = b.map(C.key), squad = [k[1]];
  assert.equal(own[k[0]].n, 2); const s = C.spare(own, squad, 'bronze', 'nba'); assert.deepEqual(s.extra, [k[0]]); assert.ok(!s.rest.includes(k[1]));
  const five = s.extra.concat(s.rest).slice(0, 5); assert.equal(C.tradeOk(own, squad, five), true);
  assert.equal(C.tradeOk(own, squad, k), false); assert.equal(C.tradeOk(own, squad, five.slice(1)), false); assert.equal(C.tradeOk(own, [], [k[1], k[1], k[2], k[3], k[4]]), false);
  C.take(own, five); assert.deepEqual(Object.keys(own), [k[1]]);
});
test('reading a team well unlocks its card', () => {
  const t = (w, l) => ({ id: '15', lg: 'nfl', nm: 'Dolphins', ab: 'MIA', rec: { d: w + l, w, l, pct: w / (w + l), z: 1 } });
  assert.equal(C.teamCards([t(4, 1), t(5, 5)]).length, 0); const [c] = C.teamCards([t(7, 3)]); assert.equal(c.nm, 'Dolphins'); assert.ok(c.ovr > 80);
});
test('each sport is its own pool: old mixed squads split up and trades stay inside a sport', () => {
  const own = {}; [['nba', 1], ['nfl', 1], ['nba', 2], ['epl', 1], ['mls', 1]].forEach(([lg, id]) => C.add(own, { id: '' + id, lg, nm: 'x', tier: 'bronze', ovr: 60 }, 'now'));
  own['nba:1'].pos = 'G'; own['nba:2'].pos = 'C'; own['nfl:1'].pos = 'QB'; own['epl:1'].pos = 'G'; own['mls:1'].pos = 'F';
  const q = C.squadsFrom({ squad: ['nba:1', 'nfl:1', 'nba:2', 'epl:1', 'gone:1'] }, own); assert.deepEqual(q.nba, ['nba:2', null, null, 'nba:1', null, null]); assert.equal(q.nfl[4], 'nfl:1'); assert.equal(q.soccer[10], 'epl:1');
  assert.deepEqual(C.squadsFrom({ squads: { nba: ['nba:1', 'nba:2'] } }, own).nba, q.nba);
  const moved = [null, null, 'nba:2', null, 'nba:1', null]; assert.deepEqual(C.squadsFrom({ squads: { nba: moved } }, own).nba, moved);
  assert.equal(C.tradeOk(own, [], ['nba:1', 'nfl:1', 'nba:2', 'epl:1', 'mls:1']), false); assert.deepEqual(C.spare(own, [], 'bronze', 'soccer').rest, ['epl:1', 'mls:1']);
});
test('college and country link neighbors, and stack on one line', () => {
  const c = (lg, tid, col, nat) => ({ lg, tid, col, nat }), two = (a, b, s) => C.chemistry(s, [a, b].concat(Array(Field.spots(s).length - 2).fill(null)));
  assert.equal(two(c('nba', '2', 'Duke', 'CAN'), c('nba', '13', 'Duke', 'CAN'), 'nba').boost, 15);
  assert.equal(two(c('nba', '2', 'Duke', 'CAN'), c('nba', '2', 'Duke', 'CAN'), 'nba').boost, 35);       // teammates too, without a separate division link
  assert.equal(two(c('nba', '2', '', 'USA'), c('nba', '13', '', 'USA'), 'nba').boost, 0); assert.equal(two(c('nhl', '6', 'x', 'USA'), c('nhl', '1', 'x', 'USA'), 'nhl').boost, 5);
});
test('starter packs always fill every spot in every sport, even around cards already owned', () => {
  const POS = { nfl: ['QB', 'RB', 'WR', 'WR', 'TE', 'DE', 'DT', 'LB', 'CB', 'S'], cfb: ['QB', 'RB', 'WR', 'WR', 'TE'], nba: ['G', 'F', 'F', 'G', 'C'], cbb: ['G', 'F', 'F', 'G', 'C'], nhl: ['C', 'LW', 'RW', 'D', 'G'], mlb: ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'], soccer: ['F', 'M', 'D', 'G'] };
  for (const s in C.POOLS) for (let k = 0; k < 200; k++) {
    const lg = C.POOLS[s][0], P = C.rate(Array.from({ length: 300 }, (_, i) => ({ id: s + i, lg, nm: 'P' + i, sh: 'P' + i, pos: POS[s][i % POS[s].length], tid: '1', avg: 60 - i / 6, gp: 9 })), p => p.avg), own = {}; let at = Array(Field.spots(s).length).fill(null);
    if (k % 2) { P.gold.slice(0, 4).forEach(p => C.add(own, p, 'now')); at = Field.seat(s, Object.values(own)); }
    for (let n = 0; n < C.starterCount(s); n++) { const got = C.drawStarter(s, n, P, own, rng); assert.equal(got.length, 3); assert.ok(got.some(p => p.tier !== 'bronze')); got.forEach(p => { assert.ok(C.add(own, p, 'now'), 'no extra copies'); }); at = Field.seat(s, at.filter(Boolean).concat(got.map(p => own[C.key(p)]))); }
    assert.ok(at.slice(0, -1).every(Boolean), s + ' has an open spot');
  }
  assert.equal(C.startersLeft(C.blank(), 'nfl'), 7); assert.equal(C.startersLeft({ starters: { nfl: 3 } }, 'nfl'), 4);
});
test('owned cards follow the daily ratings, both ways, and are left alone when there is nothing to go on', () => {
  const at = i => list[i], own = {}, day = '2026-12-28'; [5, 60, 200].forEach(i => C.add(own, { ...at(i), ovr: 85, tier: 'gold' }, 'now')); C.add(own, { id: 'gone', lg: 'nba', nm: 'x', ovr: 80, tier: 'silver' }, 'now'); C.add(own, { id: '5', lg: 'nfl', nm: 'y', ovr: 70, tier: 'bronze' }, 'now'); own['nba:t1'] = { id: 't1', lg: 'nba', team: 1, ovr: 90, tier: 'icon' };
  own['nba:5'].hot = '2027-01-01T00:00:00Z';
  const m = C.rerate(own, 'nba', list, p => p.avg, day); assert.equal(m.length, 3);
  assert.ok(own['nba:5'].ovr > 90 && own['nba:5'].tier === 'icon' && own['nba:5'].mv.tier === 'gold'); assert.equal(C.ovr(own['nba:5'], new Date('2026-12-29')), Math.min(99, own['nba:5'].ovr + 4));
  assert.ok(own['nba:200'].ovr < 85 && own['nba:200'].mv.d < 0); assert.equal(own['nba:200'].first, 85);
  assert.equal(own['nba:gone'].ovr, 80); assert.equal(own['nfl:5'].ovr, 70); assert.equal(own['nba:t1'].ovr, 90);
  assert.equal(C.rerate(own, 'nba', list, p => p.avg, day).length, 0); assert.equal(own['nba:5'].mv, undefined);
  const was = own['nba:60'].ovr; assert.equal(C.rerate(own, 'nba', list.map(p => ({ ...p, gp: 1, avg: 400 - p.avg })), p => p.avg, day), null); assert.equal(C.rerate(own, 'nba', list.slice(0, 40), p => p.avg, day), null); assert.equal(own['nba:60'].ovr, was);
});
test('badges: short names, flags, and country codes that mean the same place', () => {
  const F = require('../js/flags.js');
  for (const sp of ['nfl', 'nba', 'nhl', 'mlb']) for (const t in require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname + '/../js/teams.js', 'utf8') + ';Teams')[sp]) { const g = C.group({ lg: sp, tid: t }); if (g) assert.match(C.groupShort({ lg: sp, tid: t }), /^[A-Z]{2,4}$/, g); }
  assert.equal(C.groupShort({ lg: 'nfl', tid: '2' }), 'AFCE'); assert.equal(C.groupShort({ lg: 'mlb', tid: '10' }), 'ALE'); assert.equal(C.groupShort({ lg: 'cfb', cf: 'Big Ten' }), 'B1G'); assert.equal(C.groupShort({ lg: 'laliga' }), 'LL');
  assert.equal(F.flag('Spain'), '🇪🇸'); assert.equal(F.flag('CAN'), F.flag('Canada')); assert.equal(F.flag('England'), '🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'); assert.equal(F.flag('Curaçao'), '🇨🇼'); assert.equal(F.flag('Northern Ireland'), ''); assert.equal(F.flag(''), ''); assert.equal(F.name('CAN'), 'Canada');
});
test('auto lineup matches trying every squad, for all three goals', () => {
  let seed = 3; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }, now = new Date('2026-12-28T12:00:00Z'), PAY = { bronze: 8, silver: 12, gold: 18, elite: 28, icon: 45 };
  for (let run = 0; run < 12; run++) {
    const cards = ['C', 'F', 'F', 'F', 'G', 'G', 'G', 'G', 'C'].map((pos, i) => { const ovr = 60 + rnd(39); return { id: 'a' + i, lg: 'nba', nm: 'n' + i, pos, tid: String([17, 28, 18, 15][rnd(4)]), col: ['Duke', 'UCLA', ''][rnd(3)], nat: ['Canada', 'USA'][rnd(2)], ovr, tier: C.tierOf(ovr) }; }).concat({ id: 't17', lg: 'nba', nm: 'Nets', pos: 'Team', tid: '17', team: 1, ovr: 90, tier: 'icon' });
    const sp = Field.spots('nba'), top = { rating: -1, chem: -1, both: -1 }, val = at => { const on = at.filter(Boolean), r = on.reduce((s, c) => s + c.ovr, 0), ch = C.chemistry('nba', at).boost, pay = on.reduce((s, c) => s + (c.team ? 0 : PAY[c.tier]), 0); return { rating: r * 1000 + ch, chem: ch * 1e4 + r, both: pay * (100 + ch) + r / 10 }; };
    (function walk(i, at) { if (i === 5) { const v = val([...at, cards[9]]); for (const k in top) top[k] = Math.max(top[k], v[k]); return; } for (const c of cards) if (!at.includes(c) && Field.fits(sp[i], c)) walk(i + 1, [...at, c]); })(0, []);
    for (const k in top) { const at = C.auto('nba', cards, k, now); assert.equal(at.length, 6); assert.ok(at.every((c, i) => c && Field.fits(sp[i], c)) && new Set(at).size === 6); assert.ok(Math.abs(val(at)[k] - top[k]) < 0.01, `${run} ${k}: ${val(at)[k]} of ${top[k]}`); }
  }
  assert.deepEqual(C.auto('nfl', [], 'both', now), Array(19).fill(null));
});
test('NFL defenders: ranked by position, seated on defense, and never in a spot on offense', () => {
  const mk = (pos, n, avg) => Array.from({ length: n }, (_, i) => ({ id: pos + i, lg: 'nfl', pos, avg: avg - i / 10, gp: 9 })), out = C.rate([...mk('WR', 150, 60), ...mk('LB', 90, 50), ...mk('DT', 90, 20), ...mk('CB', 90, 40)], p => p.avg), all = Object.values(out).flat(), of = id => all.find(p => p.id === id).ovr;
  assert.equal(of('WR0'), 99); assert.equal(of('LB0'), 99); assert.ok(of('DT0') >= 96 && of('CB0') >= 96); assert.ok(of('WR3') >= of('LB3'));
  const flex = Field.spots('nfl')[6]; assert.ok(!Field.fits(flex, { pos: 'LB' }) && !Field.fits(flex, { pos: 'QB' }) && Field.fits(flex, { pos: 'TE' }));
});
