/* Free Fun Picks engine: grading, points, ranks, quests, stats and insights.
   Pure functions only (no DOM, no network), so it runs in Node for tests. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LEAGUES = {
    nfl: { name: 'NFL', path: 'football/nfl', kind: 'big' },
    cfb: { name: 'CFB', path: 'football/college-football', q: 'groups=80&limit=300', kind: 'big' },
    nba: { name: 'NBA', path: 'basketball/nba', kind: 'big' },
    cbb: { name: 'CBB', path: 'basketball/mens-college-basketball', q: 'groups=50&limit=400', kind: 'big' },
    nhl: { name: 'NHL', path: 'hockey/nhl', kind: 'small', spread: 'puck line' },
    mlb: { name: 'MLB', path: 'baseball/mlb', kind: 'small', spread: 'run line' },
    epl: { name: 'EPL', path: 'soccer/eng.1', kind: 'small', soccer: 1 },
    seriea: { name: 'Serie A', path: 'soccer/ita.1', kind: 'small', soccer: 1 },
    laliga: { name: 'La Liga', path: 'soccer/esp.1', kind: 'small', soccer: 1 },
    mls: { name: 'MLS', path: 'soccer/usa.1', kind: 'small', soccer: 1 },
  };
  const CONF = { 1: { name: 'Lean', max: Infinity }, 2: { name: 'Strong', max: 3 }, 3: { name: 'Lock', max: 1 } };

  /* ---------- odds ---------- */
  const profit = o => (o > 0 ? o / 100 : 100 / -o);          // per 1 unit
  const implied = o => (o > 0 ? 100 / (o + 100) : -o / (-o + 100));
  const toAmerican = p => (p >= 0.5 ? -Math.round((100 * p) / (1 - p)) : Math.round((100 * (1 - p)) / p));
  const FLIP = { home: 'away', away: 'home', over: 'under', under: 'over' };
  const other = s => FLIP[s];
  /* A pick is on the spread (side home/away), the total (side over/under) or the money line (mk 'm', line 0,
     side home/away, or draw in soccer). */
  const isTotal = p => p.side === 'over' || p.side === 'under', isML = p => p.mk === 'm', isSpread = p => !isTotal(p) && !isML(p);
  const typeOf = p => (isTotal(p) ? 't' : isML(p) ? 'm' : 's');
  /* Nothing on the money line before this day. */
  const ML_FROM = '2026-12-29';
  /* A money line price from the odds saved with a pick, and the price of it not happening. */
  const mlOdds = (o, side) => o[{ home: 'mh', away: 'ma', draw: 'md' }[side]];
  const mlOpp = (o, side) => { const l = ['home', 'away', 'draw'].filter(s => s !== side && mlOdds(o, s) != null).map(s => mlOdds(o, s)); return l.length === 1 ? l[0] : toAmerican(Math.min(0.99, l.reduce((a, x) => a + implied(x), 0))); };
  /* Big money line favorites win so often that they stay at Lean and don't build streaks or packs. */
  const HEAVY = -300, heavy = p => isML(p) && p.odds < HEAVY;
  const isFav = p => (isML(p) ? p.odds < 0 : isSpread(p) && p.line < 0), isDog = p => (isML(p) ? p.side !== 'draw' && p.odds > 0 : isSpread(p) && p.line > 0);
  const winXp = (odds, conf, boost = 0) => Math.min(2500, Math.round(100 * profit(odds) * conf * (1 + boost)));
  const gameOf = p => p.gid || p.id;
  /* Points gained against another number, such as the opener or the close. */
  const edge = (p, ref) => (p.side === 'over' ? ref - p.line : p.line - ref);
  /* Chance the side covers, with the book's margin taken out. */
  function fair(p) {
    const a = implied(p.odds), b = implied(p.oppOdds || p.odds);
    return a / (a + b);
  }

  /* ---------- grading ---------- */
  function margin(side, line, hs, as) { return side === 'over' ? hs + as - line : side === 'under' ? line - hs - as : (side === 'home' ? hs - as : as - hs) + line; }
  function grade(side, line, hs, as) {
    const m = margin(side, line, hs, as);
    return m > 0 ? 'W' : m < 0 ? 'L' : 'P';
  }
  /* The same two for a whole pick. A tie pushes a money line, except in soccer, where a draw is its own bet. */
  function by(p, hs, as) { return p.side === 'draw' ? 0 : margin(p.side, isML(p) ? 0 : p.line, hs, as); }
  function result(p, hs, as) {
    if (p.side === 'draw') return hs === as ? 'W' : 'L';
    if (isML(p) && hs === as && LEAGUES[p.lg].soccer) return 'L';
    return grade(p.side, isML(p) ? 0 : p.line, hs, as);
  }
  const settled = p => p.res === 'W' || p.res === 'L' || p.res === 'P';
  const decided = p => p.res === 'W' || p.res === 'L';
  const byTime = (a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id));
  const units = p => (p.res === 'W' ? profit(p.odds) : p.res === 'L' ? -1 : 0);

  function record(list) {
    let w = 0, l = 0, p = 0, u = 0, cu = 0, exp = 0, v = 0;
    for (const x of list) {
      if (!settled(x)) continue;
      if (x.res === 'W') w++; else if (x.res === 'L') l++; else p++;
      u += units(x); cu += units(x) * x.conf;
      if (decided(x)) { const f = fair(x); exp += f; v += f * (1 - f); }
    }
    const d = w + l;
    return { w, l, p, n: d + p, d, pct: d ? w / d : null, units: u, confUnits: cu, roi: d ? u / d : null, exp, z: v ? (w - exp) / Math.sqrt(v) : 0 };
  }
  const recText = r => r.w + '-' + r.l + (r.p ? '-' + r.p : '');

  /* ---------- XP, levels, rating, ranks ---------- */
  const levelCost = n => 100 + 60 * (n - 1);                    // XP from level n to n+1
  function levelFor(xp) {
    let n = 1, left = xp;
    while (left >= levelCost(n)) { left -= levelCost(n); n++; }
    return { level: n, into: Math.floor(left), need: levelCost(n) };
  }
  const RANKS = [
    { id: 'crumb', name: 'Iron', min: 0 },
    { id: 'jelly', name: 'Copper', min: 920 },
    { id: 'gumdrop', name: 'Bronze', min: 1000 },
    { id: 'taffy', name: 'Silver', min: 1060 },
    { id: 'pepper', name: 'Gold', min: 1130 },
    { id: 'rock', name: 'Platinum', min: 1210 },
    { id: 'truffle', name: 'Diamond', min: 1300 },
    { id: 'baron', name: 'Master', min: 1420 },
    { id: 'confect', name: 'Legend', min: 1560 },
  ];
  const rankIndex = r => { let i = 0; RANKS.forEach((k, j) => { if (r >= k.min) i = j; }); return i; };
  const streakBoost = s => (s >= 10 ? 0.5 : s >= 5 ? 0.25 : s >= 3 ? 0.1 : 0);
  const STEP = 6;

  const comboDec = legs => legs.reduce((d, p) => (p.res === 'P' || p.res === 'V' ? d : d * (1 + profit(p.odds))), 1);
  function comboState(c, byId) {
    const legs = c.legs.map(i => byId[i]).filter(Boolean);
    if (legs.some(p => p.res === 'L')) return { legs, res: 'L', xp: 0 };
    const xp = Math.min(2500, Math.round(25 * comboDec(legs)));
    if (legs.some(p => !p.res)) return { legs, res: null, xp };
    if (legs.every(p => p.res !== 'W')) return { legs, res: 'P', xp: 0 };
    return { legs, res: 'W', xp };
  }

  /* Replays every settled pick, so points can never drift from the record. */
  function replay(state) {
    const picks = state.picks.filter(settled).sort(byTime);
    let xp = 0, coins = 0, rating = 1000, peak = 1000, streak = 0, cold = 0, best = 0, worst = 0;
    const perPick = {}, curve = [];
    let u = 0;
    for (const p of picks) {
      let gx = 0, gc = 0, dr = 0;
      if (p.res === 'W') {
        const big = heavy(p); if (!big) { streak++; best = Math.max(best, streak); } cold = 0;
        gx = winXp(p.odds, p.conf, big ? 0 : streakBoost(streak));
        gc = isML(p) ? Math.max(2, Math.round(10 * Math.min(1, profit(p.odds) * 1.1))) * p.conf : 10 * p.conf; dr = STEP * p.conf * profit(p.odds);
      } else if (p.res === 'L') {
        streak = 0; cold++; worst = Math.max(worst, cold);
        gx = 10; gc = 2; dr = -STEP * p.conf;
      } else { gx = 25; gc = 5; }
      xp += gx; coins += gc; rating = Math.max(100, rating + dr); peak = Math.max(peak, rating);
      u += units(p);
      perPick[p.id] = { xp: gx, coins: gc, dr };
      curve.push({ id: p.id, date: p.date, u, rating });
    }
    const byId = Object.fromEntries(state.picks.map(p => [p.id, p]));
    let comboWins = 0, bestCombo = 0;
    for (const c of state.combos || []) {
      const s = comboState(c, byId);
      if (s.res === 'W') { xp += s.xp; coins += 25; comboWins++; bestCombo = Math.max(bestCombo, s.legs.filter(p => p.res === 'W').length); }
    }
    for (const k in state.claims || {}) { xp += state.claims[k].xp || 0; coins += state.claims[k].coins || 0; }
    const lv = levelFor(xp);
    coins += (lv.level - 1) * 40;
    return { xp, ...lv, earned: coins, rating: Math.round(rating), peak: Math.round(peak), rank: rankIndex(rating), peakRank: rankIndex(peak), streak, cold, best, worst, perPick, curve, comboWins, bestCombo };
  }

  /* ---------- rivals: they play every game you pick ---------- */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
  const favSide = p => { if (isML(p)) { const o = p.ln || {}; return o.mh == null || o.ma == null ? (p.side === 'draw' ? null : (p.odds < 0) === (p.side === 'home') ? 'home' : 'away') : o.mh < o.ma ? 'home' : o.ma < o.mh ? 'away' : null; } const hl = p.side === 'home' ? p.line : -p.line; return hl < 0 ? 'home' : hl > 0 ? 'away' : null; };
  const RIVALS = [
    { id: 'chalk', name: 'Chalk Charlie', bio: 'Favorites and overs', side: p => (isTotal(p) ? 'over' : favSide(p) || 'home') },
    { id: 'dog', name: 'Underdog Daisy', bio: 'Underdogs and unders', side: p => (isTotal(p) ? 'under' : other(favSide(p) || 'home')) },
    { id: 'homer', name: 'Homer Hank', bio: 'Home teams and overs', side: p => (isTotal(p) ? 'over' : 'home') },
    { id: 'road', name: 'Road Rosie', bio: 'Road teams and unders', side: p => (isTotal(p) ? 'under' : 'away') },
    { id: 'coin', name: 'Coin Flip Carl', bio: 'Flips a coin on every game', side: p => { const h = hash('c' + p.id) % 2; return isTotal(p) ? (h ? 'over' : 'under') : h ? 'home' : 'away'; } },
    { id: 'evil', name: 'Your opposite', bio: 'Takes the other side of every pick', side: p => other(p.side) || other(favSide(p) || 'home') },
  ];
  function flip(p, side) {
    if (side === p.side) return p;
    if (isML(p)) { const o = p.ln || {}, own = mlOdds(o, side), q = { ...p, side, odds: own != null ? own : p.oppOdds, oppOdds: own != null ? mlOpp(o, side) : p.odds, conf: 1 }; return { ...q, res: settled(p) ? result(q, p.hs, p.as) : p.res }; }
    const line = isTotal(p) ? p.line : -p.line;
    return { ...p, side, line, odds: p.oppOdds, oppOdds: p.odds, conf: 1, res: settled(p) ? grade(side, line, p.hs, p.as) : p.res };
  }
  function rivals(picks) {
    const done = picks.filter(settled);
    return [{ id: 'you', name: 'You', bio: 'Every pick counted as one unit', rec: record(done) }]
      .concat(RIVALS.map(r => ({ id: r.id, name: r.name, bio: r.bio, rec: record(done.map(p => flip(p, r.side(p)))) })))
      .sort((a, b) => b.rec.units - a.rec.units);
  }

  /* ---------- traits: every way a pick can be sliced ---------- */
  const etParts = iso => {
    const o = {};
    for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', hourCycle: 'h23', month: 'long', year: 'numeric' }).formatToParts(new Date(iso))) o[x.type] = x.value;
    return o;
  };
  const SIZES = [[3, '3 or less'], [6.5, '3.5 to 6.5'], [10, '7 to 10'], [17, '10.5 to 17'], [999, 'over 17']];
  const HIGH = { nfl: 45, cfb: 52, nba: 230, cbb: 145, nhl: 6.5, mlb: 8.5, epl: 3, seriea: 3, laliga: 3, mls: 3 };      // where a total starts to count as high
  const sizeOf = l => SIZES.find(s => Math.abs(l) <= s[0])[1];

  /* Each trait: d = dimension, v = value, t = short label, s = how it reads in a sentence. */
  function traits(p, prev) {
    if (p._t && p._tp === (prev ? prev.res : 0)) return p._t;
const tot = isTotal(p), et = etParts(p.date), h = +et.hour, L = LEAGUES[p.lg];
    const t = [
      { d: 'League', v: p.lg, t: L.name, s: 'in ' + ({ cfb: 'college football', cbb: 'college basketball', epl: 'the Premier League', seriea: 'Serie A', laliga: 'La Liga', mls: 'MLS' }[p.lg] || 'the ' + L.name) },
      { d: 'Bet type', v: typeOf(p), t: { t: 'Over/unders', m: 'Money lines', s: 'Spreads' }[typeOf(p)], s: { t: 'on totals', m: 'on money lines', s: 'on spreads' }[typeOf(p)] },
      { d: 'Day', v: et.weekday, t: et.weekday, s: 'on ' + et.weekday + 's' },
      { d: 'Start time', v: h < 15 ? 'early' : h < 19 ? 'late' : h < 22 ? 'night' : 'west', t: h < 15 ? 'Before 3 PM ET' : h < 19 ? '3 to 7 PM ET' : h < 22 ? '7 to 10 PM ET' : 'After 10 PM ET', s: h < 15 ? 'in early games' : h < 19 ? 'in late-afternoon games' : h < 22 ? 'in prime-time games' : 'in late-night games' },
      { d: 'Confidence', v: p.conf, t: CONF[p.conf].name, s: 'on your ' + CONF[p.conf].name + ' picks' },
    ];
    if (tot) {
      t.push({ d: 'Over/under', v: p.side, t: p.side === 'over' ? 'Overs' : 'Unders', s: 'on ' + p.side + 's', lead: 1 });
      for (const k of ['away', 'home']) t.push({ d: 'Team totals', v: p.lg + p[k].id, t: p[k].nm, s: 'on totals in ' + p[k].nm + ' games', team: 1, tot: 1 });
      const hi = p.line >= HIGH[p.lg];
      t.push({ d: 'Total size', v: hi ? 'high' : 'low', t: hi ? 'High totals' : 'Low totals', s: hi ? 'when the total is set high' : 'when the total is set low' });
    } else if (p.side === 'draw') {
      t.push({ d: 'Side', v: 'draw', t: 'Draws', s: 'on draws', lead: 1 });
    } else {
      const me = p[p.side], opp = p[other(p.side)];
      t.push({ d: 'Backing', v: p.lg + me.id, t: me.nm, s: 'backing ' + teamThe(p.lg, me.nm), team: 1 },
        { d: 'Fading', v: p.lg + opp.id, t: opp.nm, s: 'picking against ' + teamThe(p.lg, opp.nm), team: 1 },
        { d: 'Side', v: isFav(p) ? 'fav' : 'dog', t: isFav(p) ? 'Favorites' : 'Underdogs', s: isFav(p) ? 'on favorites' : 'on underdogs', lead: 1 });
      if (!p.neutral) t.push({ d: 'Venue', v: p.side, t: p.side === 'home' ? 'Home teams' : 'Road teams', s: p.side === 'home' ? 'on home teams' : 'on road teams', lead: 1 });
      if (L.kind === 'big' && isSpread(p)) t.push({ d: 'Spread size', v: sizeOf(p.line), t: sizeOf(p.line), s: 'when the spread is ' + sizeOf(p.line) });
      if (me.rk || opp.rk) t.push(me.rk && opp.rk ? { d: 'College rank', v: 'both', t: 'Ranked vs ranked', s: 'in ranked matchups' } : me.rk ? { d: 'College rank', v: 'on', t: 'Backing a ranked team', s: 'backing ranked teams' } : { d: 'College rank', v: 'vs', t: 'Against a ranked team', s: 'going against ranked teams' });
    }
    if (L.kind === 'small' || isML(p)) t.push({ d: 'Price', v: p.odds > 0 ? 'plus' : 'minus', t: p.odds > 0 ? 'Plus money' : 'Minus money', s: p.odds > 0 ? 'at plus money' : 'at minus money' });
    if (!isML(p) && p.openLine != null && p.openLine !== p.line) {
      const got = edge(p, p.openLine) > 0;
      t.push({ d: 'Line move', v: got ? 'better' : 'worse', t: got ? 'Better than the opener' : 'Worse than the opener', s: got ? 'when you beat the opening number' : 'when the line moved against you' });
    }
    if (p.at) {
      const lead = (new Date(p.date) - new Date(p.at)) / 36e5;
      t.push(lead < 1 ? { d: 'Timing', v: 'last', t: 'Last hour', s: 'when you pick in the last hour' } : lead < 12 ? { d: 'Timing', v: 'day', t: 'Same day', s: 'when you pick on game day' } : { d: 'Timing', v: 'early', t: '12+ hours early', s: 'when you pick 12 or more hours early' });
    }
    if (prev && decided(prev)) t.push({ d: 'Mood', v: prev.res, t: prev.res === 'W' ? 'After a win' : 'After a loss', s: prev.res === 'W' ? 'right after a win' : 'right after a loss' });
    p._t = t; p._tp = prev ? prev.res : 0;
    return t;
  }
  const teamThe = (lg, nm) => (lg === 'cfb' || lg === 'cbb' || LEAGUES[lg].soccer ? nm : 'the ' + nm);

  function withTraits(picks) {
    const done = picks.filter(settled).sort(byTime);
    return done.map((p, i) => ({ p, t: traits(p, done[i - 1]) }));
  }
  function splits(picks) {
    const out = {};
    for (const { p, t } of withTraits(picks)) for (const x of t) {
      const g = (out[x.d] = out[x.d] || {});
      (g[x.v] = g[x.v] || { t: x.t, v: x.v, list: [] }).list.push(p);
    }
    for (const d in out) out[d] = Object.values(out[d]).map(g => ({ ...g, rec: record(g.list) })).sort((a, b) => b.rec.n - a.rec.n);
    return out;
  }

  /* ---------- teams ---------- */
  function teams(picks) {
    const m = {};
    const get = (lg, t) => (m[lg + t.id] = m[lg + t.id] || { key: lg + t.id, lg, id: t.id, nm: t.nm, ab: t.ab, c: t.c, logo: t.logo, on: [], against: [], totals: [] });
    for (const p of picks.filter(settled).sort(byTime)) {
      if (isTotal(p)) { get(p.lg, p.home).totals.push(p); get(p.lg, p.away).totals.push(p); continue; }
      if (p.side === 'draw') continue;
      Object.assign(get(p.lg, p[p.side]), { c: p[p.side].c }).on.push(p);
      get(p.lg, p[other(p.side)]).against.push(p);
    }
    return Object.values(m).map(t => {
      const all = t.on.concat(t.against, t.totals).sort(byTime);
      const cm = t.on.filter(p => isSpread(p) && p.hs != null).map(p => margin(p.side, p.line, p.hs, p.as));
      return { ...t, all, recOn: record(t.on), recVs: record(t.against), recTot: record(t.totals), rec: record(all), avgCover: cm.length ? cm.reduce((a, b) => a + b, 0) / cm.length : null };
    });
  }

  /* ---------- insight finder ----------
     Tries every single trait and every pair of traits, compares wins with what the
     odds expected, and keeps the most surprising ones that aren't restating each other. */
  const strength = (z, n) => (Math.abs(z) >= 2.2 && n >= 20 ? 3 : Math.abs(z) >= 1.6 && n >= 10 ? 2 : 1);
  function insights(picks, max) {
    const rows = withTraits(picks), G = new Map();
    const add = (key, parts, i) => { let g = G.get(key); if (!g) G.set(key, g = { key, parts, idx: [] }); g.idx.push(i); };
    rows.forEach(({ t }, i) => {
      for (let a = 0; a < t.length; a++) {
        add(t[a].d + t[a].v, [t[a]], i);
        for (let b = a + 1; b < t.length; b++) {
          if (t[a].team && (t[b].team || t[b].d === 'League')) continue;
          if ((t[a].d === 'Bet type' && (t[b].team || t[b].lead || /size|rank/.test(t[b].d))) || (t[b].d === 'Bet type' && (t[a].team || t[a].lead))) continue;
          if (t[b].team && t[a].d === 'League') continue;
          add(t[a].d + t[a].v + '|' + t[b].d + t[b].v, [t[a], t[b]], i);
        }
      }
    });
    const cand = [];
    for (const g of G.values()) {
      const min = g.parts.length === 1 ? 4 : 6;
      if (g.idx.length < min || g.idx.length === rows.length) continue;
      g.rec = record(g.idx.map(i => rows[i].p));
      if (g.rec.d < min || Math.abs(g.rec.z) < 0.9) continue;
      g.score = Math.abs(g.rec.z) + (g.parts.some(x => x.team) ? 0.35 : 0) - (g.parts.length - 1) * 0.4;
      cand.push(g);
    }
    cand.sort((a, b) => b.score - a.score);
    const kept = [], perDim = {}, cap = Math.ceil((max || 12) * 0.6);
    for (const g of cand) {
      if (kept.length >= (max || 12)) break;
      if (kept.filter(k => (k.rec.z > 0) === (g.rec.z > 0)).length >= cap) continue;
      const set = new Set(g.idx);
      if (kept.some(k => { const both = k.idx.filter(i => set.has(i)).length; return both / (k.idx.length + set.size - both) > 0.6; })) continue;
      const dim = g.parts.map(x => x.d).join('+');
      if ((perDim[dim] || 0) >= 3) continue;
      perDim[dim] = (perDim[dim] || 0) + 1;
      kept.push(g);
    }
    return kept.map(g => {
      const hot = g.rec.z > 0, order = g.parts.slice().sort((a, b) => (b.team || 0) - (a.team || 0) || (b.lead || 0) - (a.lead || 0));
      return { key: g.key, hot, rec: g.rec, strength: strength(g.rec.z, g.rec.d), dims: g.parts.map(x => x.d), ids: g.idx.map(i => rows[i].p.id), title: `You're ${recText(g.rec)} ${phrase(order)}`, expected: g.rec.exp };
    });
  }

  /* "on unders" + "on totals in Dolphins games" reads as "on unders in Dolphins games". */
  function phrase(list) {
    const t = list.find(x => x.tot), ou = list.find(x => x.d === 'Over/under');
    if (t && ou) return ou.s + t.s.replace('on totals', '') + list.filter(x => x !== t && x !== ou).map(x => ' ' + x.s).join('');
    return list.map(x => x.s).join(' ');
  }

  /* One-off observations that compare two things rather than slicing one. */
  function reads(picks) {
    const done = picks.filter(settled).sort(byTime), out = [], f1 = x => (Math.round(x * 10) / 10).toFixed(1);
    for (const t of teams(picks)) {
      if (t.recOn.d >= 3 && t.recVs.d >= 3 && Math.abs(t.recOn.pct - t.recVs.pct) >= 0.35) {
        const on = t.recOn.pct > t.recVs.pct;
        out.push({ w: 3 + t.rec.d / 10, title: `You read ${teamThe(t.lg, t.nm)} better when you ${on ? 'back them' : 'pick against them'}`, body: `${recText(t.recOn)} backing them, ${recText(t.recVs)} going against them.` });
      }
    }
    const ou = record(done.filter(isTotal)), sp = record(done.filter(isSpread)), ml = record(done.filter(isML));
    if (ou.d >= 8 && sp.d >= 8 && Math.abs(ou.pct - sp.pct) >= 0.08) out.push({ w: 3.2, title: ou.pct > sp.pct ? 'You read totals better than spreads' : 'You read spreads better than totals', body: `${recText(ou)} on totals, ${recText(sp)} on spreads.` });
    if (ml.d >= 8 && sp.d >= 8 && Math.abs(ml.roi - sp.roi) >= 0.08) out.push({ w: 3.1, title: ml.roi > sp.roi ? 'Money lines pay you better than spreads' : 'Spreads pay you better than money lines', body: `Per pick, ${f1(ml.roi * 100)}% on money lines and ${f1(sp.roi * 100)}% on spreads.` });
    const lv = [1, 2, 3].map(c => record(done.filter(p => p.conf === c)));
    if (lv[0].d >= 8 && lv[2].d >= 5) {
      const good = lv[2].pct > lv[0].pct;
      out.push({ w: 3, title: good ? 'Your confidence means something' : 'Your Locks are not living up to the name', body: `Locks win ${Math.round(lv[2].pct * 100)}% of the time, Leans ${Math.round(lv[0].pct * 100)}%.` });
    }
    const clv = done.filter(p => p.closeLine != null);
    if (clv.length >= 8) {
      const a = clv.reduce((s, p) => s + edge(p, p.closeLine), 0) / clv.length;
      if (Math.abs(a) >= 0.1) out.push({ w: 2.5, title: a > 0 ? 'You are getting better numbers than the close' : 'The line tends to move away from your picks', body: `On average your number was ${f1(Math.abs(a))} points ${a > 0 ? 'better' : 'worse'} than the final line over ${clv.length} picks.` });
    }
    const close = done.filter(p => decided(p) && !isML(p) && Math.abs(margin(p.side, p.line, p.hs, p.as)) <= 1 && LEAGUES[p.lg].kind === 'big');
    if (close.length >= 5) { const r = record(close); out.push({ w: 1.5, title: `You're ${recText(r)} in games decided by a point or less either way`, body: r.pct > 0.6 ? 'Luck has been on your side. Expect that to even out.' : r.pct < 0.4 ? 'The bounces have gone against you. Expect that to even out.' : 'About what a coin flip would give you.' }); }
    const by = {};
    for (const p of done) if (decided(p) && isSpread(p)) (by[p.lg] = by[p.lg] || []).push(margin(p.side, p.line, p.hs, p.as));
    for (const lg in by) if (by[lg].length >= 10 && LEAGUES[lg].kind === 'big') {
      const a = by[lg].reduce((x, y) => x + y, 0) / by[lg].length, r = record(done.filter(p => p.lg === lg && isSpread(p)));
      if (a > 1 && r.pct < 0.5) out.push({ w: 2, title: `Your ${LEAGUES[lg].name} spread picks are better than their record`, body: `You're ${recText(r)}, but your side beats the spread by ${f1(a)} points on average.` });
      if (a < -1 && r.pct > 0.5) out.push({ w: 2, title: `Your ${LEAGUES[lg].name} spread record is flattering you`, body: `You're ${recText(r)}, but your side misses the spread by ${f1(-a)} points on average.` });
    }
    return out.sort((a, b) => b.w - a.w);
  }

  /* ---------- achievements ---------- */
  function facts(state, r) {
    const all = state.picks, done = all.filter(settled).sort(byTime), rec = record(done);
    const m = p => margin(p.side, p.line, p.hs, p.as), wins = done.filter(p => p.res === 'W'), sw = wins.filter(isSpread);
    const by = {}; wins.forEach(p => { (by[slate(p.date)] = by[slate(p.date)] || []).push(p); });
    const perDay = {}; done.filter(decided).forEach(p => { (perDay[slate(p.date)] = perDay[slate(p.date)] || []).push(p); });
    const lw = lg => wins.filter(p => p.lg === lg).length;
    const T = teams(state.picks);
    return {
      picks: all.filter(p => p.res !== 'V').length, wins: rec.w, rec, streak: r.best, cold: r.worst, level: r.level,
      leagues: new Set(done.map(p => p.lg)).size, dayBest: Math.max(0, ...Object.values(by).map(x => x.length)),
      perfect: Math.max(0, ...Object.values(perDay).filter(x => x.every(p => p.res === 'W')).map(x => x.length)),
      dogs: wins.filter(isDog).length, bigdog: sw.filter(p => p.line >= 14).length, favs: wins.filter(p => isFav(p) && !heavy(p)).length, overs: wins.filter(p => p.side === 'over').length, unders: wins.filter(p => p.side === 'under').length,
      locks: wins.filter(p => p.conf === 3).length, plus: wins.filter(p => p.odds >= 150).length,
      hook: wins.filter(p => m(p) === 0.5 && !LEAGUES[p.lg].soccer).length, beat: done.filter(p => m(p) === -0.5 && !LEAGUES[p.lg].soccer).length, blow: wins.filter(p => !isML(p) && m(p) >= 20).length, push: rec.p,
      combos: r.comboWins, combo: r.bestCombo, lg: lw, team: Math.max(0, ...T.map(t => t.recOn.w)), fade: Math.max(0, ...T.map(t => t.recVs.w)),
      claims: Object.keys(state.claims || {}).filter(k => k[0] === 'q').length, units: rec.units, lgAll: Math.min(...['nfl', 'cfb', 'nba', 'cbb', 'nhl', 'mlb'].map(lw)), soccer: wins.filter(p => LEAGUES[p.lg].soccer).length,
      sharp: rec.d >= 100 ? rec.pct : 0, beatHouse: rec.d >= 50 && rivals(done)[0].id === 'you' ? 1 : 0,
    };
  }
  const A = (id, name, how, val, goal, coins) => ({ id, name, how, val, goal, coins });
  const ACHIEVEMENTS = [
    A('first', 'First pick', 'Make your first pick', f => f.picks, 1, 25),
    A('p25', 'Regular', 'Make 25 picks', f => f.picks, 25, 50),
    A('p100', 'Century', 'Make 100 picks', f => f.picks, 100, 150),
    A('p500', 'Iron volume', 'Make 500 picks', f => f.picks, 500, 500),
    A('w10', 'Double digits', 'Win 10 picks', f => f.wins, 10, 50),
    A('w50', 'Fifty wins', 'Win 50 picks', f => f.wins, 50, 150),
    A('w250', 'Quarter thousand', 'Win 250 picks', f => f.wins, 250, 500),
    A('s3', 'Warming up', 'Win 3 in a row', f => f.streak, 3, 25),
    A('s5', 'Hot hand', 'Win 5 in a row', f => f.streak, 5, 75),
    A('s8', 'On a tear', 'Win 8 in a row', f => f.streak, 8, 200),
    A('s12', 'Untouchable', 'Win 12 in a row', f => f.streak, 12, 500),
    A('perfect3', 'Clean sheet', 'Win every pick on a day with 3 or more', f => (f.perfect >= 3 ? 1 : 0), 1, 75),
    A('perfect5', 'Perfect day', 'Win every pick on a day with 5 or more', f => (f.perfect >= 5 ? 1 : 0), 1, 250),
    A('day6', 'Big day', 'Win 6 picks in one day', f => f.dayBest, 6, 150),
    A('dog10', 'Dog day', 'Win 10 underdog picks', f => f.dogs, 10, 75),
    A('dog50', 'Leader of the pack', 'Win 50 underdog picks', f => f.dogs, 50, 300),
    A('bigdog', 'Giant slayer', 'Win with an underdog of 14 or more', f => f.bigdog, 1, 100),
    A('fav25', 'Chalk player', 'Win 25 favorite picks', f => f.favs, 25, 100),
    A('plus', 'Long shot', 'Win a pick at +150 or longer', f => f.plus, 1, 75),
    A('over10', 'Shootout', 'Win 10 overs', f => f.overs, 10, 75),
    A('under10', 'Lockdown', 'Win 10 unders', f => f.unders, 10, 75),
    A('lock5', 'Locksmith', 'Win 5 Locks', f => f.locks, 5, 100),
    A('lock25', 'Vault', 'Win 25 Locks', f => f.locks, 25, 400),
    A('hook', 'By the hook', 'Win by exactly half a point', f => f.hook, 1, 50),
    A('beat', 'Half a point short', 'Lose by exactly half a point', f => f.beat, 1, 50),
    A('blow', 'Never in doubt', 'Win by 20 or more points against the number', f => f.blow, 1, 50),
    A('push', 'Dead even', 'Push a pick', f => f.push, 1, 25),
    A('combo1', 'Linked up', 'Hit a combo', f => f.combos, 1, 75),
    A('combo4', 'Four for four', 'Hit a combo with 4 or more legs', f => (f.combo >= 4 ? 1 : 0), 1, 300),
    A('six', 'Six leagues', 'Settle a pick in 6 different leagues', f => f.leagues, 6, 200),
    A('six10', 'Six-league master', 'Win 10 picks each in the NFL, CFB, NBA, CBB, NHL and MLB', f => f.lgAll, 10, 600),
    A('nfl', 'NFL regular', 'Win 25 NFL picks', f => f.lg('nfl'), 25, 150),
    A('cfb', 'CFB regular', 'Win 25 CFB picks', f => f.lg('cfb'), 25, 150),
    A('nba', 'NBA regular', 'Win 25 NBA picks', f => f.lg('nba'), 25, 150),
    A('cbb', 'CBB regular', 'Win 25 CBB picks', f => f.lg('cbb'), 25, 150),
    A('nhl', 'NHL regular', 'Win 25 NHL picks', f => f.lg('nhl'), 25, 150),
    A('mlb', 'MLB regular', 'Win 25 MLB picks', f => f.lg('mlb'), 25, 150),
    A('soc10', 'First eleven', 'Win 10 soccer picks', f => f.soccer, 10, 75),
    A('soc50', 'World class', 'Win 50 soccer picks', f => f.soccer, 50, 300),
    A('all10', 'Every league', 'Settle a pick in all 10 leagues', f => f.leagues, 10, 400),
    A('team5', 'Home cooking', 'Win 5 picks backing one team', f => f.team, 5, 100),
    A('fade5', 'Good riddance', 'Win 5 picks against one team', f => f.fade, 5, 100),
    A('quest20', 'On task', 'Finish 20 quests', f => f.claims, 20, 200),
    A('house', 'Beat the field', 'Lead every rival after 50 picks', f => f.beatHouse, 1, 300),
    A('sharp', 'Sharp', 'Win 55% over 100 or more picks', f => (f.sharp >= 0.55 ? 1 : 0), 1, 750),
  ];
  function achievements(state, r) {
    const f = facts(state, r);
    return ACHIEVEMENTS.map(a => { const v = Math.max(0, Math.min(a.goal, a.val(f))); return { ...a, have: v, done: v >= a.goal }; });
  }

  /* ---------- quests ---------- */
  const DAILY = [
    { id: 'three', name: 'Make 3 picks', goal: 3, val: d => d.length },
    { id: 'five', name: 'Make 5 picks', goal: 5, val: d => d.length },
    { id: 'dog', name: 'Back 2 underdogs', goal: 2, val: d => d.filter(isDog).length },
    { id: 'fav', name: 'Back 2 favorites', goal: 2, val: d => d.filter(isFav).length },
    { id: 'road', name: 'Back 2 road teams', goal: 2, val: d => d.filter(p => p.side === 'away').length },
    { id: 'tot', name: 'Pick 2 totals', goal: 2, val: d => d.filter(isTotal).length },
    { id: 'lgs', name: 'Pick in 2 different leagues', goal: 2, val: d => new Set(d.map(p => p.lg)).size },
    { id: 'lock', name: 'Name a Lock', goal: 1, val: d => d.filter(p => p.conf === 3).length },
    { id: 'strong', name: 'Make 2 Strong picks', goal: 2, val: d => d.filter(p => p.conf === 2).length },
  ];
  const WEEKLY = [
    { id: 'w8', name: 'Win 8 picks', goal: 8, val: (d, w) => w.length },
    { id: 'w20', name: 'Make 20 picks', goal: 20, val: d => d.length },
    { id: 'w3l', name: 'Win in 3 different leagues', goal: 3, val: (d, w) => new Set(w.map(p => p.lg)).size },
    { id: 'wdog', name: 'Win 4 underdog picks', goal: 4, val: (d, w) => w.filter(isDog).length },
    { id: 'wlock', name: 'Win 2 Locks', goal: 2, val: (d, w) => w.filter(p => p.conf === 3).length },
  ];
  const choose = (arr, n, seed) => arr.map(x => [hash(seed + x.id), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  const pad = n => String(n).padStart(2, '0');
  const localDay = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function weekOf(d) { d = new Date(d); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localDay(d); }   // weeks start Monday
  /* The day a game belongs to on the schedule (US Eastern). */
  const slate = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  function quests(state, now) {
    const day = localDay(now), wk = weekOf(now), live = state.picks.filter(p => p.res !== 'V');
    const today = live.filter(p => localDay(p.at) === day), week = live.filter(p => weekOf(p.at) === wk);
    const won = live.filter(p => p.res === 'W' && weekOf(p.date) === wk);
    const row = (q, key, val, xp, coins, span) => { val = Math.min(q.goal, val); return { key, name: q.name, goal: q.goal, have: val, done: val >= q.goal, claimed: !!(state.claims || {})[key], xp, coins, span }; };
    return choose(DAILY.filter(q => q.id !== (hash(day) % 2 ? 'three' : 'five')), 3, day).map(q => row(q, 'q:' + day + ':' + q.id, q.val(today), 60, 15, 'day'))
      .concat(choose(WEEKLY, 2, wk).map(q => row(q, 'q:' + wk + ':w:' + q.id, q.val(week, won), 250, 60, 'week')));
  }

  /* ---------- skill meter: chance a coin-flipper does this well ---------- */
  function luck(rec) {
    if (rec.d < 10) return null;
    const x = Math.abs(rec.z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return rec.z >= 0 ? (1 - erf) / 2 : 1 - (1 - erf) / 2;
  }

  return { isTotal, isML, isSpread, typeOf, ML_FROM, HEAVY, heavy, isFav, isDog, mlOdds, mlOpp, winXp, by, result, gameOf, edge, LEAGUES, CONF, RANKS, RIVALS, ACHIEVEMENTS, profit, implied, toAmerican, fair, margin, grade, settled, decided, byTime, units, record, recText, levelFor, levelCost, rankIndex, streakBoost, comboDec, comboState, replay, rivals, flip, favSide, splits, teams, insights, reads, achievements, facts, quests, localDay, weekOf, slate, luck, hash, other, teamThe };
});
