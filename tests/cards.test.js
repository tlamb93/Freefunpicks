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
test('teammates and league or conference mates build chemistry, up to 100%', () => {
  const c = (lg, tid) => ({ lg, tid });
  assert.equal(C.chemistry([c('nba', '1'), c('nba', '1'), c('nba', '2'), c('nfl', '1')]).boost, 20);
  assert.equal(C.chemistry([c('epl', '1'), c('epl', '2'), c('mls', '3')]).boost, 5);
  assert.equal(C.chemistry([{ ...c('cfb', '1'), cf: 'SEC' }, { ...c('cfb', '2'), cf: 'SEC' }, { ...c('cfb', '3'), cf: 'ACC' }, c('cfb', '4'), c('cfb', '5')]).boost, 5);
  assert.equal(C.chemistry(Array(6).fill(c('nba', '1'))).boost, 100); assert.equal(C.chemistry([]).boost, 0);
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
  assert.equal(C.chemistry([c, { lg: 'nfl', tid: '15' }]).team, 1);
});
test('each sport is its own pool: old mixed squads split up and trades stay inside a sport', () => {
  const own = {}; [['nba', 1], ['nfl', 1], ['nba', 2], ['epl', 1], ['mls', 1]].forEach(([lg, id]) => C.add(own, { id: '' + id, lg, nm: 'x', tier: 'bronze', ovr: 60 }, 'now'));
  assert.deepEqual(C.squadsFrom({ squad: ['nba:1', 'nfl:1', 'nba:2', 'epl:1', 'gone:1'] }, own), { nba: ['nba:1', 'nba:2'], nfl: ['nfl:1'], soccer: ['epl:1'] });
  assert.deepEqual(C.squadsFrom({ squads: { nba: ['nba:1'] } }, own), { nba: ['nba:1'] });
  assert.equal(C.tradeOk(own, [], ['nba:1', 'nfl:1', 'nba:2', 'epl:1', 'mls:1']), false); assert.deepEqual(C.spare(own, [], 'bronze', 'soccer').rest, ['epl:1', 'mls:1']);
});
