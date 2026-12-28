/* Players: season stats, one scoring system across every sport, and box scores. */
const Players = (() => {
  'use strict';
  const HOST = 'https://site.api.espn.com/apis/', DAY = 864e5;
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; };
  const family = lg => ({ nba: 'hoops', cbb: 'hoops', nfl: 'foot', cfb: 'foot', nhl: 'puck', mlb: 'ball' }[lg] || 'soccer');
  /* Evens the sports out, so a star's normal night is worth about 45 points in any of them. */
  const SCALE = { nba: 0.92, cbb: 1.27, nfl: 2.45, cfb: 1.95, nhl: 3.5, mlb: 5.2, epl: 4.6, seriea: 5, laliga: 4.8, mls: 4.6 };
  const RULES = {
    hoops: 'Point 1, rebound 1.2, assist 1.5, steal or block 3, turnover -1',
    foot: '25 passing yards 1, passing TD 4, interception -1, 10 rushing or receiving yards 1, catch 0.5, other TD 6, lost fumble -2, kicking points 1 each',
    def: 'Solo tackle 1, assist 0.5, sack 3, tackle for loss 1, pass defended 1.5, interception 5, TD 6',
    puck: 'Goal 8, assist 5, shot 1.5. Goalies: save 0.6, goal against -3',
    ball: 'Hit 3, home run 7 more, run 2, RBI 2, walk 2',
    soccer: 'Goal 10, assist 6, shot 1, shot on target 1 more. Goalkeepers: save 2, goal against -2',
  };
  /* Raw score from a plain set of stats. */
  const SCORE = {
    hoops: s => s.pts + 1.2 * s.reb + 1.5 * s.ast + 3 * (s.stl + s.blk) - s.to,
    foot: s => s.pyd / 25 + 4 * s.ptd - s.int + (s.ryd + s.cyd) / 10 + 0.5 * s.rec + 6 * (s.rtd + s.ctd) - 2 * s.fl + s.kp,
    puck: s => (s.goalie ? 0.6 * s.sv - 3 * s.ga : 8 * s.g + 5 * s.a + 1.5 * s.sog),
    ball: s => 3 * s.h + 7 * s.hr + 2 * (s.r + s.rbi + s.bb),
    soccer: s => 10 * s.g + 6 * s.a + s.sh + s.sot + (s.goalie ? 2 * s.sv - 2 * s.ga : 0),
  };
  const score = (lg, s) => Math.round(SCORE[family(lg)](s) * SCALE[lg] * 10) / 10;
  const of = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const LINE = {
    hoops: s => `${s.pts} pts, ${s.reb} reb, ${s.ast} ast`,
    foot: s => [s.pyd && `${s.pyd} pass yds, ${s.ptd} TD`, (s.ryd || s.rtd) && `${s.ryd} rush yds${s.rtd ? `, ${s.rtd} TD` : ''}`, (s.rec || s.cyd) && `${s.rec} rec, ${s.cyd} yds${s.ctd ? `, ${s.ctd} TD` : ''}`, s.kp && `${s.kp} kicking pts`].filter(Boolean).join(', ') || 'No stats yet',
    puck: s => (s.goalie ? `${s.sv} saves, ${s.ga} against` : `${s.g} G, ${s.a} A, ${s.sog} shots`),
    ball: s => `${of(s.h, 'hit')}, ${s.hr} HR, ${s.rbi} RBI`,
    soccer: s => (s.goalie ? `${s.sv} saves, ${s.ga} against` : `${of(s.g, 'goal')}, ${of(s.a, 'assist')}, ${of(s.sh, 'shot')}`),
  };

  /* ---------- NFL defense: card pool only, on its own scoring ---------- */
  const DEF = /^(DE|DT|NT|DL|EDGE|LB|OLB|ILB|MLB|CB|S|FS|SS|DB)$/, DEF_SCALE = 4.5;
  const DEF_Q = ['limit=330&sort=defensive.totalTackles:desc', 'limit=170&sort=defensive.sacks:desc', 'limit=130&sort=defensive.passesDefended:desc'];
  const defScore = s => Math.round((s.solo + 0.5 * s.ast + 3 * s.sk + s.tfl + 1.5 * s.pd + 5 * s.pick + 6 * s.dtd) * DEF_SCALE * 10) / 10;
  const defLine = s => [`${of(s.solo + s.ast, 'tackle')}`, s.sk && of(s.sk, 'sack'), s.pick && of(s.pick, 'interception'), s.pd && `${s.pd} ${s.pd === 1 ? 'pass' : 'passes'} defended`, s.dtd && `${s.dtd} TD`].filter(Boolean).join(', ');
  const isDef = p => p.lg === 'nfl' && DEF.test(p.pos);
  function defense() {
    const key = 'ffp.pool.nfl.def';
    if (mem[key]) return mem[key];
    try { const c = JSON.parse(sessionStorage.getItem(key)); if (c && Date.now() - c.at < KEEP && c.list.length) return (mem[key] = Promise.resolve(c.list)); } catch (e) {}
    const job = Promise.all(DEF_Q.map(q => json(`common/v3/sports/football/nfl/statistics/byathlete?isqualified=false&category=defense&${q}`))).then(pages => {
      const list = fromSeason('nfl', pages, 1).filter(isDef).map(({ s, ...p }) => p);
      try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), list })); } catch (e) {}
      return list;
    });
    mem[key] = job; job.catch(() => { delete mem[key]; });
    return job;
  }

  /* ---------- season stats ---------- */
  const QUERIES = {
    nba: ['limit=600'],
    cbb: ['limit=500&sort=offensive.points:desc'],
    nfl: ['limit=50&sort=passing.passingYards:desc', 'limit=110&sort=rushing.rushingYards:desc', 'limit=220&sort=receiving.receivingYards:desc'],
    cfb: ['limit=140&category=offense:passing&sort=passing.passingYards:desc', 'limit=220&category=offense:rushing&sort=rushing.rushingYards:desc', 'limit=280&category=offense:receiving&sort=receiving.receivingYards:desc'],
    nhl: ['limit=420&sort=offensive.points:desc', 'limit=70&sort=defensive.saves:desc'],
    mlb: ['limit=320&sort=batting.atBats:desc'],
  };
  function seasonStats(lg, m) {
    const f = family(lg), g = (c, k) => n((m[c] || {})[k]);
    if (f === 'hoops') return { gp: g('general', 'gamesPlayed'), pts: g('offensive', 'points'), reb: g('general', 'rebounds'), ast: g('offensive', 'assists'), stl: g('defensive', 'steals'), blk: g('defensive', 'blocks'), to: g('offensive', 'turnovers') };
    if (f === 'foot') return { gp: g('general', 'gamesPlayed'), pyd: g('passing', 'passingYards'), ptd: g('passing', 'passingTouchdowns'), int: g('passing', 'interceptions'), ryd: g('rushing', 'rushingYards'), rtd: g('rushing', 'rushingTouchdowns'), rec: g('receiving', 'receptions'), cyd: g('receiving', 'receivingYards'), ctd: g('receiving', 'receivingTouchdowns'), fl: g('rushing', 'rushingFumblesLost') + g('receiving', 'receivingFumblesLost'), kp: 0 };
    if (f === 'puck') return { gp: g('general', 'games'), g: g('offensive', 'goals'), a: g('offensive', 'assists'), sog: g('offensive', 'shotsTotal'), sv: g('defensive', 'saves'), ga: g('defensive', 'goalsAgainst') };
    return { gp: g('batting', 'gamesPlayed'), h: g('batting', 'hits'), hr: g('batting', 'homeRuns'), r: g('batting', 'runs'), rbi: g('batting', 'RBIs'), bb: g('batting', 'walks') };
  }
  const soccerStats = v => ({ gp: n(v.appearances), g: n(v.totalGoals), a: n(v.goalAssists), sh: n(v.totalShots), sot: n(v.shotsOnTarget), sv: n(v.saves), ga: n(v.goalsConceded) });
  function finishDef(p, m) {
    const g = (c, k) => n((m[c] || {})[k]), s = { solo: g('defensive', 'soloTackles'), ast: g('defensive', 'assistTackles'), sk: g('defensive', 'sacks'), tfl: g('defensive', 'tacklesForLoss'), pd: g('defensive', 'passesDefended'), pick: g('defensiveinterceptions', 'interceptions'), dtd: g('defensiveinterceptions', 'interceptionTouchdowns') + g('general', 'fumblesTouchdowns') };
    p.gp = g('general', 'gamesPlayed'); p.s = s; p.avg = p.gp ? Math.round(defScore(s) / p.gp * 10) / 10 : 0;
    return p.gp ? p : null;
  }
  function finish(p, s) {
    s.goalie = p.pos === 'G' && family(p.lg) !== 'hoops';
    if (!s.gp) return null;
    p.gp = s.gp; p.s = s; p.avg = Math.round(score(p.lg, s) / s.gp * 10) / 10;
    return p;
  }
  /* Joins one or more pages of season stats. College football sends each category on its own page. */
  function fromSeason(lg, pages, def) {
    const by = new Map();
    for (const d of pages) {
      const names = Object.fromEntries((d.categories || []).map(c => [c.name, c.names || []]));
      for (const a of d.athletes || []) {
        const id = String(a.athlete.id), x = by.get(id) || { at: a.athlete, m: {} }; by.set(id, x);
        for (const c of a.categories || []) { const to = (x.m[c.name] = x.m[c.name] || {}); (names[c.name] || []).forEach((k, i) => { const v = (c.totals || [])[i]; if (v != null && v !== '-') to[k] = v; }); }
      }
    }
    return [...by].map(([id, { at, m }]) => {
      const st = (at.status || {}).type || 'active';
      const done = def ? p => finishDef(p, m) : p => finish(p, seasonStats(lg, m));
      return done({ id, lg, nm: at.displayName, sh: at.shortName || at.displayName, pos: (at.position || {}).abbreviation || '', tid: String(at.teamId || ''), ab: at.teamShortName || '', st: st === 'active' ? '' : st === 'day-to-day' ? 'q' : 'out', img: !!at.headshot });
    }).filter(Boolean);
  }
  /* Tonight's injury report. Player ids only appear inside the profile link. */
  function injuries(d) {
    const out = {};
    for (const t of d.injuries || []) for (const i of t.injuries || []) {
      const m = (((i.athlete || {}).links || [])[0] || {}).href, id = (/\/id\/(\d+)/.exec(m || '') || [])[1];
      if (id && !(id in out)) out[id] = /active/i.test(i.status) && !/in/i.test(i.status) ? '' : /day-to-day|questionable|probable/i.test(i.status) ? 'q' : 'out';
    }
    return out;
  }
  function fromRoster(lg, d) {
    return (d.athletes || []).map(a => {
      const v = {}; for (const c of (((a.statistics || {}).splits || {}).categories) || []) for (const s of c.stats || []) v[s.name] = s.value;
      const inj = (a.injuries || []).length;
      return finish({ id: String(a.id), lg, nm: a.displayName, sh: a.shortName || a.displayName, pos: (a.position || {}).abbreviation || '', tid: String((d.team || {}).id || ''), ab: (d.team || {}).abbreviation || '', st: inj ? 'q' : '', img: false }, soccerStats(v));
    }).filter(Boolean);
  }
  async function json(u) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    try { const r = await fetch(HOST + u, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  const mem = {}; let memAt = Date.now(); const KEEP = DAY / 4;
  /* An app left open for days still picks up new stats. */
  const expire = () => { if (Date.now() - memAt > KEEP) { for (const k in mem) if (!k.startsWith('bio.')) delete mem[k]; memAt = Date.now(); } };
  /* Between MLS seasons the plain roster has no stats, so ask for the latest season that does. */
  async function roster(lg, path, tid) {
    const y = new Date().getFullYear();
    for (const q of lg === 'mls' ? ['', '?season=' + y, '?season=' + (y - 1)] : ['']) { const l = fromRoster(lg, await json(`site/v2/sports/${path}/teams/${tid}/roster${q}`)); if (l.length) return l; }
    return [];
  }
  /* Team colors and logos come with the app (js/teams.js): browsers can't read ESPN's team list from another site. */
  const team = (lg, p) => { const t = Teams[lg][p.tid]; return t ? { ab: t[0], c: t[1], logo: t[2] ? 'https://a.espncdn.com/i/teamlogos/' + t[2] : '' } : { ab: p.ab, c: '555555', logo: '' }; };
  /* College card pools: the power conferences only, as ESPN numbers them. The fifth is the Pac-12 in
     football (plus Notre Dame) and the Big East in basketball. */
  const POWER = { cfb: { 1: 'ACC', 4: 'Big 12', 5: 'Big Ten', 8: 'SEC', 9: 'Pac-12', 18: 'Notre Dame' }, cbb: { 2: 'ACC', 4: 'Big East', 7: 'Big Ten', 8: 'Big 12', 23: 'SEC' } };
  const POWER_Q = { cfb: ['limit=30&category=offense:passing&sort=passing.passingYards:desc', 'limit=60&category=offense:rushing&sort=rushing.rushingYards:desc', 'limit=80&category=offense:receiving&sort=receiving.receivingYards:desc'], cbb: ['limit=130&sort=offensive.points:desc'] };
  function power(lg) {
    const key = 'power.' + lg, path = Engine.LEAGUES[lg].path;
    if (!mem[key]) (mem[key] = Promise.all(Object.entries(POWER[lg]).map(async ([id, cf]) => fromSeason(lg, await Promise.all(POWER_Q[lg].map(q => json(`common/v3/sports/${path}/statistics/byathlete?isqualified=false&conference=${id}&${q}`)))).filter(p => cf !== 'Notre Dame' || p.tid === '87').map(p => ({ ...p, cf })))).then(x => x.flat())).catch(() => { delete mem[key]; });
    return mem[key];
  }
  /* Where a team's players went to college and what country they are from, by id. ESPN lists citizenship for soccer
     and place of birth for everyone else. */
  function bios(d) {
    const out = {};
    for (const g of d.athletes || []) for (const a of g.items || [g]) {
      const col = a.college || {}, land = d.soccer ? a.citizenship : (a.birthPlace || {}).country || a.citizenship;
      out[a.id] = { col: col.shortName || col.name || '', cid: String(col.id || ''), cab: col.abbrev || '', nat: /^(us|usa|united states)$/i.test(land || '') ? 'USA' : land || '' };
    }
    return out;
  }
  function bio(lg, tid) {
    const key = 'bio.' + lg + '.' + tid, L = Engine.LEAGUES[lg];
    if (!mem[key]) (mem[key] = json(`site/v2/sports/${L.path}/teams/${encodeURIComponent(tid)}/roster`).then(d => bios({ ...d, soccer: L.soccer }))).catch(() => { delete mem[key]; });
    return mem[key];
  }
  /* Everyone in a league's card pool, with team colors. */
  async function league(lg) {
    expire();
    const each = l => Promise.all(l.map(t => season(lg, t).catch(() => null))), ids = Object.keys(Teams[lg]);
    let whole = true; const list = Engine.LEAGUES[lg].soccer ? (await each(ids)).flatMap(x => { if (!x) whole = false; return x || []; }) : POWER[lg] ? await power(lg) : lg === 'nfl' ? (await Promise.all([season(lg).then(l => l.filter(p => !isDef(p))), defense()])).flat() : await season(lg);
    /* whole is false when some teams didn't load, which would throw off anyone's rank. */
    return Object.assign(list.map(p => ({ ...p, ...team(lg, p) })), { whole });
  }
  /* Season averages for a league, kept for six hours. Soccer loads by team.
     Session storage, so this never competes with the picks for space. */
  function season(lg, tid) {
    const key = 'ffp.pool.' + lg + (tid ? '.' + tid : '');
    if (mem[key]) return mem[key];
    try { const c = JSON.parse(sessionStorage.getItem(key)); if (c && Date.now() - c.at < KEEP && c.list.length) return (mem[key] = Promise.resolve(c.list)); } catch (e) {}
    const path = Engine.LEAGUES[lg].path;
    const job = (tid ? roster(lg, path, tid)
      : Promise.all([Promise.all(QUERIES[lg].map(q => json(`common/v3/sports/${path}/statistics/byathlete?isqualified=false&${q}`))), ['nba', 'nfl', 'nhl', 'mlb'].includes(lg) ? json(`site/v2/sports/${path}/injuries`).then(injuries, () => ({})) : {}])
        .then(([pages, hurt]) => fromSeason(lg, pages).map(p => (p.id in hurt ? { ...p, st: hurt[p.id] } : p))))
      .then(list => { list = list.map(p => { const { s, ...q } = p; return q; }); try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), list })); } catch (e) {} return list; });
    mem[key] = job; job.catch(() => { delete mem[key]; });
    return job;
  }

  /* ---------- box scores ---------- */
  function box(lg, d) {
    const f = family(lg), out = {}, defs = {}, put = (id, x) => { out[id] = Object.assign(out[id] || {}, x); };
    const def = (id, x) => { defs[id] = Object.assign(defs[id] || { solo: 0, ast: 0, sk: 0, tfl: 0, pd: 0, pick: 0, dtd: 0 }, x, { dtd: Math.max(x.dtd || 0, (defs[id] || {}).dtd || 0) }); };
    if (f === 'soccer') for (const t of d.rosters || []) for (const p of t.roster || []) { const v = {}; for (const s of p.stats || []) v[s.name] = s.value; const s = soccerStats(v); if (s.gp) put(p.athlete.id, { ...s, goalie: (p.position || {}).abbreviation === 'G' }); }
    else for (const t of (d.boxscore || {}).players || []) for (const g of t.statistics || []) for (const a of g.athletes || []) {
      if (!a.athlete || !(a.stats || []).length) continue;
      const v = Object.fromEntries((g.keys || []).map((k, i) => [k, a.stats[i]])), id = a.athlete.id, nm = g.name || g.type;
      if (f === 'hoops') put(id, { pts: n(v.points), reb: n(v.rebounds), ast: n(v.assists), stl: n(v.steals), blk: n(v.blocks), to: n(v.turnovers) });
      else if (f === 'foot') {
        if (nm === 'passing') put(id, { pyd: n(v.passingYards), ptd: n(v.passingTouchdowns), int: n(v.interceptions) });
        if (nm === 'rushing') put(id, { ryd: n(v.rushingYards), rtd: n(v.rushingTouchdowns) });
        if (nm === 'receiving') put(id, { rec: n(v.receptions), cyd: n(v.receivingYards), ctd: n(v.receivingTouchdowns) });
        if (nm === 'fumbles') put(id, { fl: n(v.fumblesLost) });
        if (nm === 'defensive') def(id, { ast: n(v.totalTackles) - n(v.soloTackles), solo: n(v.soloTackles), sk: n(v.sacks), tfl: n(v.tacklesForLoss), pd: n(v.passesDefended), dtd: n(v.defensiveTouchdowns) });
        if (nm === 'interceptions') def(id, { pick: n(v.interceptions), dtd: Math.max(n(v.interceptionTouchdowns), (defs[id] || {}).dtd || 0) });
        if (nm === 'kicking') put(id, { kp: n(v.totalKickingPoints) });
      } else if (f === 'puck') { if (nm === 'goalies') put(id, { goalie: true, sv: n(v.saves), ga: n(v.goalsAgainst) }); else put(id, { g: n(v.goals), a: n(v.assists), sog: n(v.shotsTotal) }); }
      else if (nm === 'batting') put(id, { h: n(v.hits), hr: n(v.homeRuns), r: n(v.runs), rbi: n(v.RBIs), bb: n(v.walks) });
    }
    const zero = { hoops: 'pts reb ast stl blk to', foot: 'pyd ptd int ryd rtd rec cyd ctd fl kp', puck: 'g a sog sv ga', ball: 'h hr r rbi bb', soccer: 'g a sh sot sv ga' }[f].split(' ');
    for (const id in out) { const s = Object.assign(Object.fromEntries(zero.map(k => [k, 0])), out[id]); out[id] = { fp: score(lg, s), line: LINE[f](s) }; }
    /* Kept apart from the offense score, so the daily lineup never counts a receiver's tackle. */
    if (lg === 'nfl') for (const id in defs) (out[id] = out[id] || { fp: 0, line: 'No stats yet' }).def = { fp: defScore(defs[id]), line: defLine(defs[id]) };
    return out;
  }
  const boxes = {};
  /* Live games refresh every 40 seconds; finished ones are kept. */
  async function boxScore(lg, gid) {
    const c = boxes[gid]; if (c && (c.done || Date.now() - c.at < 40000)) return c;
    const d = await json(`site/v2/sports/${Engine.LEAGUES[lg].path}/summary?event=${encodeURIComponent(gid)}`), st = (((d.header || {}).competitions || [])[0] || {}).status || {};
    return (boxes[gid] = { at: Date.now(), done: !!(st.type || {}).completed, off: /POSTPONED|CANCEL|ABANDON|FORFEIT/.test((st.type || {}).name || ''), state: (st.type || {}).state, detail: (st.type || {}).shortDetail || '', p: box(lg, d) });
  }
  const face = p => (p.img ? `https://a.espncdn.com/i/headshots/${{ nba: 'nba', nfl: 'nfl', nhl: 'nhl', mlb: 'mlb', cfb: 'college-football', cbb: 'mens-college-basketball' }[p.lg] || 'soccer'}/players/full/${encodeURIComponent(p.id)}.png` : '');
  const reset = () => { for (const k in mem) delete mem[k]; for (const k in boxes) delete boxes[k]; };
  return { reset, family, RULES, SCALE, score, season, league, bio, bios, boxScore, box, isDef, fromSeason, fromRoster, injuries, face };
})();
if (typeof module === 'object') module.exports = Players;
