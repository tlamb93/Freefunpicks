const test = require('node:test'), assert = require('node:assert/strict');
global.Engine = require('../js/engine.js'); global.Lineup = undefined;
const L = require('../js/lineup.js'), P = require('../js/players.js');
const now = new Date('2026-12-28T20:00:00Z'), later = '2026-12-29T00:00:00Z';
const pl = (id, tid, sal, x) => ({ id, tid, lg: 'nba', sal, avg: 20, gp: 20, gid: 'g' + tid, date: later, fp: 0, done: false, ...x });

test('salaries rise with the average and stay above the floor', () => {
  const s = [2, 10, 20, 35, 50, 65].map(avg => L.salary({ avg, gp: 40 }));
  assert.deepEqual(s, s.slice().sort((a, b) => a - b)); assert.ok(s[0] >= 4 && s[4] >= 28 && s[4] <= 40, s.join());
  assert.ok(L.salary({ avg: 80, gp: 1 }) < L.salary({ avg: 80, gp: 30 }), 'one big game is not a star salary');
});
test('the cap, team limit, lock and duplicates are all enforced', () => {
  const l = [pl('1', 'A', 40), pl('2', 'A', 30)];
  assert.equal(L.why(l, pl('3', 'A', 5), now), 'Two per team is the limit');
  assert.equal(L.why(l, pl('1', 'A', 40), now), 'in');
  assert.equal(L.why(l, pl('4', 'B', 31), now), 'Over the cap');
  assert.equal(L.why(l, pl('4', 'B', 25), now), 'Leaves too little for the rest');
  assert.equal(L.why(l, pl('4', 'B', 20), now), '');
  assert.equal(L.why(l, pl('4', 'B', 20, { date: '2026-12-28T19:00:00Z' }), now), 'Started');
  assert.equal(L.why([1, 2, 3, 4, 5].map(i => pl('' + i, 't' + i, 4)), pl('9', 'Z', 4), now), 'Lineup is full');
});
test('box scores fill in, no-shows score zero, and a full lineup pays its tier', () => {
  const past = '2026-12-28T00:00:00Z', l = ['1', '2', '3', '4', '5'].map(i => pl(i, 't' + i, 20, { gid: 'g', date: past }));
  const live = { g: { state: 'in', done: false, detail: '3rd', p: { 1: { fp: 30, line: 'x' } } } }, fin = { g: { state: 'post', done: true, p: { 1: { fp: 60, line: 'x' }, 2: { fp: 50, line: 'x' }, 3: { fp: 40, line: 'x' }, 4: { fp: 35, line: 'x' } } } };
  assert.equal(L.apply(l, live, now), true); assert.equal(L.apply(l, live, now), false); assert.equal(L.finished(l), false);
  L.apply(l, fin, now); assert.equal(L.finished(l), true); assert.equal(L.total(l), 185); assert.equal(l[4].line, 'Did not play');
  assert.equal(L.pay(l).name, 'Gold'); assert.equal(L.pay(l.slice(0, 4)), null);
});
test('a called-off game scores zero after a day instead of hanging', () => {
  const l = [pl('1', 'A', 20, { gid: 'g', date: '2026-12-28T12:00:00Z' })], off = { g: { off: true, state: 'post', done: true, p: {} } };
  L.apply(l, off, now); assert.equal(l[0].done, false);
  L.apply(l, off, new Date('2026-12-30T00:00:00Z')); assert.equal(l[0].done, true);
});
test('player stats join across pages and score the same way as box scores', () => {
  const page = (cat, names, totals) => ({ categories: [{ name: 'general', names: ['gamesPlayed'] }, { name: cat, names }], athletes: [{ athlete: { id: 7, displayName: 'A B', shortName: 'A. B', position: { abbreviation: 'QB' }, status: { type: 'active' }, teamId: '1' }, categories: [{ name: 'general', totals: ['2'] }, { name: cat, totals }] }] });
  const [p] = P.fromSeason('nfl', [page('passing', ['passingYards', 'passingTouchdowns', 'interceptions'], ['1,000', '4', '-']), page('rushing', ['rushingYards', 'rushingTouchdowns'], ['100', '1'])]);
  const box = P.box('nfl', { boxscore: { players: [{ statistics: [{ name: 'passing', keys: ['passingYards', 'passingTouchdowns', 'interceptions'], athletes: [{ athlete: { id: 7 }, stats: ['1000', '4', '0'] }] }, { name: 'rushing', keys: ['rushingYards', 'rushingTouchdowns'], athletes: [{ athlete: { id: 7 }, stats: ['100', '1'] }] }] }] } });
  assert.equal(p.gp, 2); assert.ok(Math.abs(p.avg * 2 - box[7].fp) < 0.2);
  assert.deepEqual(P.injuries({ injuries: [{ injuries: [{ status: 'Out', athlete: { links: [{ href: 'https://www.espn.com/nba/player/_/id/12/x' }] } }, { status: 'Active', athlete: { links: [{ href: 'https://www.espn.com/nba/player/_/id/13' }] } }] }] }), { 12: 'out', 13: '' });
});

test('one lineup per sport: keys, half prizes, and a team limit that always lets five fit', () => {
  const l = Array.from({ length: 5 }, (_, i) => ({ id: '' + i, lg: 'nfl', tid: '1', fp: 40, avg: 30, sal: 20, done: true }));
  assert.equal(L.keyOf('2026-12-28', 'mix'), '2026-12-28'); assert.equal(L.keyOf('2026-12-28', 'nba'), '2026-12-28|nba'); assert.equal(L.dayOf('2026-12-28|nba'), '2026-12-28'); assert.equal(L.sportOf('2026-12-28|nba'), 'nba'); assert.equal(L.sportOf('2026-12-28'), 'mix');
  assert.deepEqual([L.pay(l).coins, L.pay(l, 'nfl').coins], [120, 60].map(x => x)); assert.deepEqual([2, 3, 4, 30].map(L.perTeam), [3, 2, 2, 2]);
  const p = { id: 'x', lg: 'nfl', tid: '1', sal: 5, date: '2027-01-01T00:00Z' }, now = new Date('2026-12-28'); assert.match(L.why(l.slice(0, 2), p, now), /Two per team/); assert.equal(L.why(l.slice(0, 2), p, now, 3), ''); assert.match(L.why(l.slice(0, 3), p, now, 3), /Three per team/);
  const h = L.history({ '2026-12-28|nba': l, '2026-12-27': l }); assert.deepEqual(h.days.map(x => [x.day, x.key]), [['2026-12-28', '2026-12-28|nba'], ['2026-12-27', '2026-12-27']]);
});
