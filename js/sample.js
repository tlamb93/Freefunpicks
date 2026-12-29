/* A made-up season, so the stats screens can be explored before you have a record. */
function sampleSeason() {
  'use strict';
  let s = 20261; const R = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const T = {
    nfl: ['15|MIA|Dolphins|008e97', '6|DAL|Cowboys|002a5c', '12|KC|Chiefs|e31837', '2|BUF|Bills|00338d', '21|PHI|Eagles|06424d', '9|GB|Packers|204e32', '25|SF|49ers|aa0000', '23|PIT|Steelers|101820', '8|DET|Lions|0076b6', '5|CLE|Browns|472a08'],
    cfb: ['61|UGA|Georgia|ba0c2f', '194|OSU|Ohio State|a31621', '333|ALA|Alabama|9e1b32', '130|MICH|Michigan|00274c', '251|TEX|Texas|af5c37', '87|ND|Notre Dame|062340', '99|LSU|LSU|461d7c', '2483|ORE|Oregon|007030'],
    nba: ['13|LAL|Lakers|552583', '2|BOS|Celtics|008348', '18|NY|Knicks|1d428a', '7|DEN|Nuggets|0e2240', '14|MIA|Heat|98002e', '9|GS|Warriors|1d428a', '25|OKC|Thunder|007ac1', '28|TOR|Raptors|ce1141'],
    cbb: ['150|DUKE|Duke|00539b', '153|UNC|North Carolina|7bafd4', '2305|KU|Kansas|0051ba', '96|UK|Kentucky|0033a0', '248|HOU|Houston|c92a39', '41|CONN|UConn|0c2340', '2509|PUR|Purdue|8e6f3e', '12|ARIZ|Arizona|0c234b'],
    nhl: ['1|BOS|Bruins|231f20', '21|TOR|Maple Leafs|003e7e', '13|NYR|Rangers|0056ae', '6|EDM|Oilers|00205b', '17|COL|Avalanche|860038', '26|FLA|Panthers|041e42'],
    mlb: ['10|NYY|Yankees|132448', '19|LAD|Dodgers|005a9c', '2|BOS|Red Sox|0d2b56', '15|ATL|Braves|0c2340', '22|PHI|Phillies|e81828', '18|HOU|Astros|002d62'],
  };
  const team = x => { const [id, ab, nm, c] = x.split('|'); return { id, ab, nm, full: nm, c, logo: '', rk: 0 }; };
  const picks = [], now = Date.now(), lgs = ['nfl', 'nfl', 'cfb', 'nba', 'nba', 'cbb', 'cbb', 'nhl', 'mlb'];
  for (let i = 0; i < 230; i++) {
    const lg = lgs[Math.floor(R() * lgs.length)], small = lg === 'nhl' || lg === 'mlb', d = new Date(now - (230 - i) * 0.62 * 864e5 - 864e5);
    d.setUTCHours([18, 21, 23, 24, 26][Math.floor(R() * 5)], [0, 5, 30][Math.floor(R() * 3)], 0, 0);
    let a = Math.floor(R() * T[lg].length), b = Math.floor(R() * (T[lg].length - 1)); if (b >= a) b++;
    const home = team(T[lg][a]), away = team(T[lg][b]), side = R() < 0.5 ? 'home' : 'away';
    if (lg === 'cfb' || lg === 'cbb') { home.rk = R() < 0.3 ? 1 + Math.floor(R() * 25) : 0; away.rk = R() < 0.3 ? 1 + Math.floor(R() * 25) : 0; }
    const hl = small ? (R() < 0.6 ? -1.5 : 1.5) : (R() < 0.62 ? -1 : 1) * (Math.floor(R() * (lg === 'cfb' || lg === 'cbb' ? 36 : 20)) / 2 + 1);
    const line = side === 'home' ? hl : -hl, odds = small ? (line < 0 ? 165 : -200) : -110, oppOdds = small ? (line < 0 ? -200 : 165) : -110;
    const p = { id: 's' + i, lg, date: d.toISOString(), at: new Date(d - R() * 30 * 36e5).toISOString(), side, line, odds, oppOdds, conf: R() < 0.62 ? 1 : R() < 0.72 ? 2 : 3, home, away };
    if (R() < 0.35) {
      const base = { nfl: 45, cfb: 53, nba: 228, cbb: 146, nhl: 6, mlb: 8.5 }[lg], ln = small ? base + [0, 0.5, -0.5][Math.floor(R() * 3)] : base + Math.floor(R() * 24 - 12) / 2, over = R() < 0.55;
      Object.assign(p, { id: 's' + i, gid: 's' + i, side: over ? 'over' : 'under', line: ln, odds: -110, oppOdds: -110 });
      let q = 0.53; if (home.nm === 'Chiefs' || away.nm === 'Chiefs') q = over ? 0.2 : 0.85; if (lg === 'nba' && !over) q += 0.14; if (lg === 'cfb' && over) q -= 0.14;
      const up = (R() < q) === over, sum = Math.max(1, up ? Math.floor(ln) + 1 + Math.floor(R() * (small ? 3 : 14)) : Math.ceil(ln) - 1 - Math.floor(R() * (small ? 3 : 14))), hs = Math.max(0, Math.min(sum, Math.floor(sum / 2) + Math.floor(R() * 5) - 2));
      p.hs = hs; p.as = sum - hs; p.openLine = ln + (small ? 0 : [-1, 0, 0, 1][Math.floor(R() * 4)]); p.closeLine = ln + (small ? 0 : [-1, 0, 0.5][Math.floor(R() * 3)]);
      p.res = Engine.grade(p.side, ln, p.hs, p.as); picks.push(p); continue;
    }
    let w = Engine.fair(p) + 0.03;
    const me = p[side].nm, op = p[Engine.other(side)].nm;
    if (me === 'Dolphins') w += 0.3; if (me === 'Cowboys') w -= 0.3; if (op === 'Lakers') w += 0.25;
    if (lg === 'cbb' && line > 0) w += 0.17; if (lg === 'nba' && line < 0) w -= 0.17; if (p.conf === 3) w += 0.1;
    const m = (R() < w ? 1 : -1) * (small ? Math.floor(R() * 3) + 0.5 : Math.floor(Math.pow(R(), 1.6) * 22) + (line % 1 ? 0.5 : 1));
    let diff = Math.round(m - line); if (small && diff === 0) diff = m > 0 ? 1 : -1;
    const base = { nfl: 21, cfb: 27, nba: 112, cbb: 72, nhl: 2, mlb: 4 }[lg] + Math.floor(R() * 5), mine = Math.max(0, base + Math.max(0, diff)), theirs = mine - diff;
    [p.hs, p.as] = side === 'home' ? [mine, theirs] : [theirs, mine];
    p.openLine = line + (small ? 0 : [-1, -0.5, 0, 0, 0.5, 1][Math.floor(R() * 6)]); p.closeLine = line + (small ? 0 : [-1, -0.5, 0, 0.5][Math.floor(R() * 4)]);
    p.res = Engine.grade(side, line, p.hs, p.as); picks.push(p);
  }
  /* Some of the spread picks become money line picks, priced from their spread. */
  picks.forEach((p, i) => {
    if (i % 6 !== 4 || p.side === 'over' || p.side === 'under') return;
    const c = p.lg === 'nhl' || p.lg === 'mlb' ? (p.line < 0 ? 0.57 : 0.43) : Math.min(0.8, Math.max(0.2, 0.5 - p.line * 0.028));
    Object.assign(p, { mk: 'm', line: 0, odds: Engine.toAmerican(Math.min(0.9, c * 1.03)), oppOdds: Engine.toAmerican(Math.min(0.9, (1 - c) * 1.03)), openLine: null, closeLine: null }); p.res = Engine.result(p, p.hs, p.as);
  });
  const combos = [];
  for (let i = 0; i < 12; i++) { const k = 15 + i * 17; combos.push({ id: 'c' + i, legs: [k, k + 1, k + 2].slice(0, 2 + (i % 2)).map(n => 's' + n) }); }
  return { v: 1, sample: true, picks, combos, claims: {}, owned: [], equip: {}, seen: {} };
}
if (typeof module === 'object') module.exports = sampleSeason;
