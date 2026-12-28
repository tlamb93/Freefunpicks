const t = require('node:test'), a = require('node:assert'), E = (global.Engine = require('../js/engine.js')), sample = require('../js/sample.js');
const H = { id: '1', nm: 'Dolphins', ab: 'MIA' }, V = { id: '2', nm: 'Jets', ab: 'NYJ' };
let n = 0; const P = o => ({ id: 'x' + n, lg: 'nfl', date: new Date(Date.UTC(2026, 8, 13 + n++, 17)).toISOString(), at: '2026-09-01T12:00:00Z', side: 'home', line: -3, odds: -110, oppOdds: -110, conf: 1, home: H, away: V, ...o });
t('grades covers, losses and pushes from both sides', () => {
  a.equal(E.grade('home', -3, 24, 20), 'W'); a.equal(E.grade('home', -3, 23, 20), 'P'); a.equal(E.grade('home', -3.5, 23, 20), 'L');
  a.equal(E.grade('away', 3.5, 23, 20), 'W'); a.equal(E.grade('away', -1.5, 2, 3), 'L'); a.equal(E.grade('home', 1.5, 2, 3), 'W');
});
t('record, units and break-even', () => {
  const r = E.record([P({ res: 'W' }), P({ res: 'L' }), P({ res: 'P' }), P({ res: 'V' }), P({})]);
  a.deepEqual([r.w, r.l, r.p, r.n], [1, 1, 1, 3]); a.ok(Math.abs(r.units - (100 / 110 - 1)) < 1e-9); a.equal(r.exp, 1);
});
t('puck line prices pay by risk', () => {
  const r = E.replay({ picks: [P({ lg: 'nhl', line: -1.5, odds: 180, oppOdds: -220, res: 'W' })] }), q = E.replay({ picks: [P({ lg: 'nhl', line: 1.5, odds: -220, oppOdds: 180, res: 'W' })] });
  a.equal(r.xp, 180); a.equal(q.xp, 45); a.ok(r.rating > q.rating);
});
t('rating falls on losses but XP never does', () => { const r = E.replay({ picks: [P({ res: 'L', conf: 3 })] }); a.equal(r.rating, 982); a.equal(r.xp, 10); });
t('streak boost starts at three', () => { const ps = [1, 2, 3].map(() => P({ res: 'W' })), r = E.replay({ picks: ps }); a.equal(r.perPick[ps[1].id].xp, 91); a.equal(r.perPick[ps[2].id].xp, 100); });
t('combos: pay, bust, and drop pushed legs', () => {
  const x = P({ res: 'W' }), y = P({ res: 'W' }), z = P({ res: 'P' }), l = P({ res: 'L' }), o = P({}), by = Object.fromEntries([x, y, z, l, o].map(p => [p.id, p]));
  const s = (...g) => E.comboState({ legs: g.map(p => p.id) }, by);
  a.equal(s(x, y).res, 'W'); a.equal(s(x, y).xp, 91); a.equal(s(x, y, z).xp, 91); a.equal(s(x, l).res, 'L'); a.equal(s(x, o).res, null); a.equal(s(l, o).res, 'L');
});
t('evil twin mirrors you and pushes stay pushes', () => {
  const r = E.rivals([P({ res: 'W', hs: 30, as: 10 }), P({ res: 'P', hs: 23, as: 20 })]), e = r.find(x => x.id === 'evil').rec;
  a.deepEqual([e.w, e.l, e.p], [0, 1, 1]);
});
t('finds a team you read well, without repeating itself', () => {
  const ps = []; for (let i = 0; i < 9; i++) ps.push(P({ res: 'W', hs: 30, as: 10 }));
  for (let i = 0; i < 30; i++) ps.push(P({ lg: 'nba', home: { id: 'h' + i % 7, nm: 'T' + i % 7 }, away: { id: 'v' + i % 5, nm: 'U' + i % 5 }, side: E.hash('s' + i) % 2 ? 'home' : 'away', res: E.hash('r' + i) % 2 ? 'W' : 'L', hs: 1, as: 0 }));
  const i = E.insights(ps, 10); a.match(i[0].title, /9-0/); a.ok(i[0].hot);
  a.equal(i.filter(x => /9-0/.test(x.title)).length, 1);
});
t('sample season works through every screen function', () => {
  const s = sample(), r = E.replay(s); a.ok(r.level > 5); s.picks.forEach(p => a.equal(p.res, E.grade(p.side, p.line, p.hs, p.as)));
  const ins = E.insights(s.picks, 12); a.ok(ins.length >= 6); console.log(ins.map(x => x.title + ' z' + x.rec.z.toFixed(1)).join('\n')); console.log(E.reads(s.picks), r.level, r.rating, r.coins, E.record(s.picks));
  a.equal(E.achievements(s, r).length, E.ACHIEVEMENTS.length); a.equal(E.quests(s, new Date()).length, 5); E.splits(s.picks); E.teams(s.picks);
});
t('slate day follows US Eastern time', () => { a.equal(E.slate('2026-12-28T01:20Z'), '2026-12-27'); a.equal(E.weekOf(new Date(2026, 11, 27, 12)), '2026-12-21'); });
t('totals grade, flip and stay out of spread-only stats', () => {
  a.equal(E.grade('over', 44.5, 24, 21), 'W'); a.equal(E.grade('under', 44.5, 24, 21), 'L'); a.equal(E.grade('over', 45, 24, 21), 'P'); a.equal(E.margin('under', 47, 24, 21), 2);
  const p = P({ side: 'over', line: 44.5, res: 'W', hs: 24, as: 21 }), f = E.flip(p, 'under'); a.equal(f.line, 44.5); a.equal(f.res, 'L');
  a.equal(E.edge(p, 46), 1.5); a.equal(E.edge({ ...p, side: 'under' }, 46), -1.5); a.equal(E.edge(P({ line: -3 }), -4), 1);
  const s = { picks: [p] }, x = E.facts(s, E.replay(s)); a.deepEqual([x.dogs, x.bigdog, x.overs], [0, 0, 1]);
  const T = E.teams([p]); a.equal(T.length, 2); a.equal(T[0].recTot.w, 1); a.equal(T[0].recOn.n, 0);
});
t('names a team whose totals you read well', () => {
  const ps = []; for (let i = 0; i < 10; i++) ps.push(P({ side: 'under', line: 44.5, res: 'W', hs: 10, as: 10, away: { id: 'q' + i, nm: 'Q' + i } }));
  for (let i = 0; i < 30; i++) ps.push(P({ lg: 'nba', side: E.hash('s' + i) % 2 ? 'over' : 'under', line: 220, res: E.hash('r' + i) % 2 ? 'W' : 'L', hs: 1, as: 0, home: { id: 'h' + i % 7, nm: 'T' + i % 7 }, away: { id: 'v' + i % 5, nm: 'U' + i % 5 } }));
  a.ok(E.insights(ps, 12).some(x => /10-0 on (totals|unders) in Dolphins games/.test(x.title)), E.insights(ps, 12).map(x => x.title).join());
});
t('reads the total from the odds feed', () => {
  global.Engine = E; const D = require('../js/data.js'), o = { overUnder: 50.5, total: { over: { close: { line: 'o50.5', odds: '-111' }, open: { line: 'o48.5' } }, under: { close: { line: 'u50.5', odds: '-108' } } } };
  a.deepEqual(D.total(o, 'nfl'), { line: 50.5, oo: -111, uo: -108, open: 48.5 }); a.equal(D.total({}, 'nfl'), null); a.equal(D.total({ overUnder: 44, total: { over: { close: { odds: 'OFF' } } } }, 'nfl').oo, -110);
});
t('soccer: goal lines, draws and extra time', () => {
  global.Engine = E; const D = require('../js/data.js');
  a.equal(E.grade('home', -0.5, 1, 1), 'L'); a.equal(E.grade('away', 0.5, 1, 1), 'W');
  const side = (homeAway, id, score) => ({ homeAway, score, team: { id, shortDisplayName: 'T' + id, abbreviation: id } });
  const goal = (id, displayValue, x) => ({ scoringPlay: true, team: { id }, clock: { displayValue }, ...x });
  const ev = (name, h, w, details) => ({ id: 1, date: '2026-12-05T20:00Z', competitions: [{ status: { type: { name, state: 'post', completed: true } }, competitors: [side('home', '1', h), side('away', '2', w)], details }] });
  let g = D.game(ev('STATUS_FINAL_AET', '3', '2', [goal('1', "12'"), goal('2', "90'+4'"), goal('1', "50'"), goal('2', "88'"), goal('1', "105'")]), 'mls'); a.deepEqual([g.hs, g.as, g.done], [2, 2, true]);
  g = D.game(ev('STATUS_FINAL_PEN', '2', '2', [goal('1', "91'", { shootout: true })]), 'mls'); a.deepEqual([g.hs, g.as], [2, 2]);
  a.equal(D.spread({ spread: 0.5 }, 'epl'), null); a.equal(E.teamThe('epl', 'Arsenal'), 'Arsenal');
});
