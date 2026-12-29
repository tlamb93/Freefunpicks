/* Live games, spreads and scores from ESPN's public scoreboard feed. */
const Data = (() => {
  'use strict';
  const BASE = 'https://site.api.espn.com/apis/site/v2/sports/';
  const num = v => { if (v == null || v === '' || v === 'OFF') return null; if (/^(even|pk)$/i.test(v)) return /pk/i.test(v) ? 0 : 100; const n = parseFloat(v); return isFinite(n) ? n : null; };
  const validOdds = o => o != null && Math.abs(o) >= 100;

  function spread(o, lg) {
    if (!o) return null;
    const ps = o.pointSpread || {}, side = k => ps[k] || {}, close = k => side(k).close || {}, open = k => side(k).open || {};
    let hl = num(close('home').line), ho = num(close('home').odds), ao = num(close('away').odds), est = false;
    if (hl == null) hl = num(o.spread);
    if (hl == null) return null;
    if (!validOdds(ho) || !validOdds(ao)) {
      if (Engine.LEAGUES[lg].soccer) return null;            // draws make a guess from the moneyline unreliable
      if (Engine.LEAGUES[lg].kind === 'big') { ho = ao = -110; }
      else {
        /* No price on the run or puck line: estimate one from the moneyline. */
        const ml = o.moneyline || {}, hm = num(ml.home && ml.home.close && ml.home.close.odds), am = num(ml.away && ml.away.close && ml.away.close.odds);
        if (!validOdds(hm) || !validOdds(am)) return null;
        const a = Engine.implied(hm), b = Engine.implied(am), pf = (hl < 0 ? a : b) / (a + b) * (lg === 'mlb' ? 0.72 : 0.6);
        const f = Engine.toAmerican(Math.min(0.95, pf * 1.03)), d = Engine.toAmerican(Math.min(0.95, (1 - pf) * 1.03));
        [ho, ao] = hl < 0 ? [f, d] : [d, f]; est = true;
      }
    }
    return { hl, ho, ao, open: num(open('home').line), est, book: (o.provider && o.provider.name) || '' };
  }

  function total(o, lg) {
    if (!o) return null;
    const T = o.total || {}, at = (k, w) => (T[k] || {})[w] || {}, pts = v => num(String(v == null ? '' : v).replace(/^[ou]/i, ''));
    let line = pts(at('over', 'close').line), oo = num(at('over', 'close').odds), uo = num(at('under', 'close').odds);
    if (line == null) line = num(o.overUnder);
    if (!line || line < 0) return null;
    if (!validOdds(oo) || !validOdds(uo)) { if (Engine.LEAGUES[lg].soccer) return null; oo = uo = -110; }
    return { line, oo, uo, open: pts(at('over', 'open').line) };
  }

  /* Money line prices, home and away, plus the draw in soccer. All of them have to be posted. */
  function money(o, lg) {
    if (!o) return null;
    const m = o.moneyline || {}, at = k => num(((m[k] || {}).close || {}).odds), mh = at('home'), ma = at('away'), md = Engine.LEAGUES[lg].soccer ? (at('draw') != null ? at('draw') : num((o.drawOdds || {}).moneyLine)) : null;
    return validOdds(mh) && validOdds(ma) && (!Engine.LEAGUES[lg].soccer || validOdds(md)) ? { mh, ma, md } : null;
  }

  function team(c, lg) {
    const t = c.team, college = lg === 'cfb' || lg === 'cbb', soccer = Engine.LEAGUES[lg].soccer, rk = c.curatedRank && c.curatedRank.current;
    const rec = (c.records || []).find(r => r.type === 'total' || r.name === 'overall');
    return { id: String(t.id), ab: t.abbreviation || '', nm: (college ? t.location : soccer ? t.shortDisplayName : t.name) || t.shortDisplayName || t.displayName || '', full: t.displayName || '', c: /^[0-9a-f]{6}$/i.test(t.color || '') ? t.color : '555555', logo: /^https:\/\/a\.espncdn\.com\//.test(t.logo || '') ? t.logo : '', rk: college && rk && rk <= 25 ? rk : 0, rec: rec ? rec.summary : '' };
  }

  /* Soccer bets settle on 90 minutes plus stoppage time, so take extra-time goals back off. */
  function regulation(c, h, a, name) {
    const n = { [h.team.id]: num(h.score), [a.team.id]: num(a.score) };
    if (/AET|PEN|EXTRA|OVERTIME/.test(name)) for (const d of c.details || []) {
      const min = parseInt((d.clock && d.clock.displayValue) || '', 10), id = d.team && d.team.id;
      if (d.scoringPlay && !d.shootout && min > 90 && n[id] > 0) n[id]--;
    }
    return [n[h.team.id], n[a.team.id]];
  }

  function game(e, lg) {
    const c = e.competitions && e.competitions[0]; if (!c) return null;
    const h = c.competitors.find(x => x.homeAway === 'home'), a = c.competitors.find(x => x.homeAway === 'away');
    if (!h || !a || !h.team || !a.team) return null;
    const st = (c.status || e.status).type, off = /POSTPONED|CANCELED|CANCELLED|FORFEIT|SUSPENDED|ABANDONED/.test(st.name);
    const [hs, as] = Engine.LEAGUES[lg].soccer ? regulation(c, h, a, st.name) : [num(h.score), num(a.score)];
    return { id: String(e.id), lg, date: e.date, state: off ? 'off' : st.state, done: !!st.completed && !off, gone: /CANCEL|FORFEIT|ABANDON/.test(st.name), detail: st.shortDetail || '', per: +(c.status || e.status).period || 0, clock: +(c.status || e.status).clock || 0, tbd: c.timeValid === false,
      home: team(h, lg), away: team(a, lg), hs, as, neutral: !!c.neutralSite, note: (c.notes && c.notes[0] && c.notes[0].headline) || '', tv: (c.broadcasts && c.broadcasts[0] && c.broadcasts[0].names && c.broadcasts[0].names[0]) || '',
      line: spread((c.odds || []).find(Boolean), lg), total: total((c.odds || []).find(Boolean), lg), ml: e.date && Engine.slate(e.date) >= Engine.ML_FROM ? money((c.odds || []).find(Boolean), lg) : null };
  }

  async function board(lg, day) {
    const L = Engine.LEAGUES[lg], q = 'dates=' + day.replace(/-/g, '') + (L.q ? '&' + L.q : '');
    if (window.SNAPSHOT) return ((window.SNAPSHOT[lg] || {})[day] || []);
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(BASE + L.path + '/scoreboard?' + q, { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return ((await r.json()).events || []).map(e => game(e, lg)).filter(Boolean);
    } finally { clearTimeout(t); }
  }

  /* One game's status by id. Used when a game has moved to another day, and for the closing line. */
  async function summary(lg, id) {
    if (window.SNAPSHOT) return null;
    const r = await fetch(BASE + Engine.LEAGUES[lg].path + '/summary?event=' + encodeURIComponent(id));
    if (!r.ok) return null;
    const d = await r.json(), c = d.header && d.header.competitions && d.header.competitions[0]; if (!c) return null;
    const g = game({ id, date: c.date, competitions: [c] }, lg), o = (d.pickcenter || [])[0];
    return g && { ...g, ln: o ? { hl: num(o.spread), ho: num((o.homeTeamOdds || {}).spreadOdds), ao: num((o.awayTeamOdds || {}).spreadOdds), t: num(o.overUnder), oo: num(o.overOdds), uo: num(o.underOdds), mh: num((o.homeTeamOdds || {}).moneyLine), ma: num((o.awayTeamOdds || {}).moneyLine), md: num((o.drawOdds || {}).moneyLine) } : {}, close: o ? num(o.spread) : null, closeTotal: o ? num(o.overUnder) : null };
  }
  return { board, summary, game, spread, total, money };
})();
if (typeof module === 'object') module.exports = Data;
