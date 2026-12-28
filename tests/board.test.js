const test = require('node:test'), assert = require('node:assert/strict');
global.Engine = require('../js/engine.js'); const B = require('../js/board.js'), P = require('../js/players.js');
test('time left: later periods first, overtime before all, halftime in between', () => {
  const l = (lg, per, clock, detail = '') => B.left({ lg, per, clock, detail });
  assert.ok(l('nfl', 5, 500) < l('nfl', 4, 10) && l('nfl', 4, 10) < l('nfl', 3, 1) && l('nfl', 2, 0) < l('nfl', 2, 30) && l('nfl', 2, 0) > l('nfl', 3, 890));
  assert.ok(l('mlb', 10, 0, 'Top 10th') < l('mlb', 9, 0, 'Bot 9th') && l('mlb', 9, 0, 'Bot 9th') < l('mlb', 9, 0, 'Top 9th') && l('mlb', 5, 0, 'Bot 5th') < l('mlb', 5, 0, 'Top 5th') && l('mlb', 5, 0, 'End 5th') <= l('mlb', 6, 0, 'Top 6th'));
  assert.ok(l('epl', 2, 5000) < l('epl', 2, 3000) && l('epl', 2, 2750) < l('epl', 1, 2700));
});
test('board: live by time left, then by start, then finals, with one entry per game', () => {
  const now = new Date('2026-12-28T23:00:00Z'), p = (id, date, x) => ({ id, lg: 'nba', date, ...x }), g = { a: { lg: 'nba', state: 'in', per: 2, clock: 100 }, b: { lg: 'nba', state: 'in', per: 4, clock: 100 }, d: { lg: 'nba', state: 'pre' } };
  const l = B.games([p('c', '2026-12-29T02:00Z'), p('d', '2026-12-29T01:00Z'), p('a', '2026-12-28T21:00Z'), p('a:t', '2026-12-28T21:00Z'), p('b', '2026-12-28T21:30Z'), p('e', '2026-12-28T18:00Z', { res: 'W' }), p('old', '2026-12-26T18:00Z', { res: 'L' })], id => g[id], q => q.id.replace(':t', ''), d => d > '2026-12-28T05', now).sort(B.order);
  assert.deepEqual(l.map(x => x.id), ['b', 'a', 'd', 'c', 'e']); assert.equal(l[1].picks.length, 2);
});
test('NFL box scores keep defense apart from the lineup score', () => {
  const st = (name, keys, stats) => ({ name, keys, athletes: [{ athlete: { id: '1' }, stats }] });
  const b = P.box('nfl', { boxscore: { players: [{ statistics: [st('defensive', ['totalTackles', 'soloTackles', 'sacks', 'tacklesForLoss', 'passesDefended', 'QBHits', 'defensiveTouchdowns'], ['7', '4', '1', '1', '1', '0', '1']), st('interceptions', ['interceptions', 'interceptionYards', 'interceptionTouchdowns'], ['1', '20', '1'])] }] } });
  assert.equal(b['1'].fp, 0); assert.equal(b['1'].def.fp, Math.round((4 + 1.5 + 3 + 1 + 1.5 + 5 + 6) * 45) / 10); assert.match(b['1'].def.line, /7 tackles, 1 sack, 1 interception/);
});
