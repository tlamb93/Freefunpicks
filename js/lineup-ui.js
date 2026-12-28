/* The Lineup screen. app.js passes in its shared helpers. */
const LineupUI = kit => {
  'use strict';
  const { E, ui, esc, badge, time, dateShort, nice, seg, modal, close, toast, commit, save, draw, drawSoon, cell, fetchCell, TODAY, NOW, dayAdd } = kit;
  const S = () => kit.state(), L = Lineup, UNIT = n => '$' + n + 'M', one = n => (+n || 0).toFixed(1);
  Object.assign(ui, { lday: null, lsp: 'mix', llg: null, lq: '', lmore: 0, lsort: 'sal' });
  const pools = {};                                 // "day|league" -> {list, err, busy}
  const lgs = Object.keys(E.LEAGUES), SPORTS = Cards.POOLS, spName = s => (s === 'mix' ? 'Mixed' : s === 'soccer' ? 'Soccer' : E.LEAGUES[s].name);
  /* mine takes a saved lineup's key: the day, plus the sport when it is a one-sport lineup. */
  const mine = k => (S().lineups || {})[k] || [], key = () => L.keyOf(ui.lday, ui.lsp), leagues = () => (ui.lsp === 'mix' ? lgs : SPORTS[ui.lsp]);

  const picture = (p, size) => `<span class="ph" style="--s:${size}px">${badge(p)}${p.img && !window.SNAPSHOT ? `<img src="${esc(Players.face(p))}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
  const gamesOn = (d, lg) => ((cell(d, lg).games) || []).filter(g => g.state !== 'off');
  const openGames = (d, lg) => gamesOn(d, lg).filter(g => g.state === 'pre' && new Date(g.date) > NOW());
  const waiting = d => lgs.some(l => !cell(d, l).games && !cell(d, l).err);

  const limit = (d, my) => L.perTeam(new Set(my.map(p => p.lg + p.tid).concat(leagues().flatMap(l => openGames(d, l).flatMap(g => [l + g.home.id, l + g.away.id])))).size);

  /* Everyone playing in a league's games that have not started. */
  function pool(d, lg) {
    const k = d + '|' + lg, x = (pools[k] = pools[k] || {});
    if (x.list || x.busy || x.err || !cell(d, lg).games) return x;
    const games = gamesOn(d, lg), load = E.LEAGUES[lg].soccer ? Promise.all(games.flatMap(g => [g.home.id, g.away.id]).map(t => Players.season(lg, t))).then(a => a.flat()) : Players.season(lg);
    x.busy = load.then(list => {
      x.list = list.filter(p => p.avg > 0).map(p => ({ ...p, sal: L.salary(p) }));
    }, () => { x.err = true; }).finally(() => { x.busy = null; drawSoon(); });
    return x;
  }
  const seat = (p, g) => {
    const h = g.home.id === p.tid, t = h ? g.home : g.away, o = h ? g.away : g.home, hl = g.line && g.line.hl;
    return { ...p, ab: t.ab || p.ab, c: t.c, logo: t.logo, gid: g.id, date: g.date, opp: (h ? 'vs ' : 'at ') + o.ab, tt: hl != null && g.total ? (g.total.line + (h ? -hl : hl)) / 2 : null };
  };
  function board(d, lg) {
    const x = pool(d, lg), by = {}; openGames(d, lg).forEach(g => { by[g.home.id] = by[g.away.id] = g; });
    return { ...x, list: x.list ? x.list.filter(p => by[p.tid] && p.st !== 'out').map(p => seat(p, by[p.tid])) : null };
  }

  /* Before the first game: five tiles, tap one to take the player out. After that: one row each, with stats. */
  const surname = p => p.sh.replace(/^\S+\.\s*/, '');
  const slot = (p, i) => (p ? `<button class="ls" data-a="lout" data-id="${esc(p.id)}" data-l="${p.lg}" aria-label="Remove ${esc(p.nm)}">${picture(p, 40)}<b>${esc(surname(p))}</b><span>${esc(p.opp)}</span><span>${UNIT(p.sal)}</span></button>` : `<div class="ls none"><span>${i + 1}</span></div>`);
  function row(p) {
    const on = new Date(p.date) <= NOW();
    return `<div class="pl">${picture(p, 36)}<span class="n"><b>${esc(p.sh)}</b><small>${esc(on ? p.line || 'Waiting for stats' : `${p.ab} ${p.opp}, ${time(p.date)}`)}</small><small class="${p.live ? 'live' : ''}">${esc(p.live || `${UNIT(p.sal)}, usually ${one(p.avg)}`)}</small></span>${on ? `<b class="sc">${one(p.fp)}</b>` : `<button class="chip" data-a="lout" data-id="${esc(p.id)}" data-l="${p.lg}">Remove</button>`}</div>`;
  }
  function view() {
    const t = TODAY(); if (!ui.lday || ui.lday < t) ui.lday = t;
    let h = '<h1>Lineup</h1>';
    if (S().sample) return h + kit.sampleBar() + '<div class="empty"><b>Lineups are off in the sample season</b>Exit it to build your own.</div>';
    if (window.SNAPSHOT) return h + '<div class="empty">Lineups need the live site.</div>';
    const d = ui.lday, days = [0, 1, 2].map(n => dayAdd(t, n)), name = x => (x === t ? 'Today' : new Date(x + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }));
    h += seg('lday', d, days.map(x => [x, name(x)]));
    const sports = ['mix', ...Object.keys(SPORTS).filter(s => mine(L.keyOf(d, s)).length || SPORTS[s].some(l => gamesOn(d, l).length) || (s === ui.lsp && waiting(d)))]; if (!sports.includes(ui.lsp)) ui.lsp = 'mix';
    const my = mine(key()), max = limit(d, my), size = s => mine(L.keyOf(d, s)).length;
    h += `<div class="x-row lgs" role="group" aria-label="Sport" style="margin-bottom:12px">${sports.map(s => `<button data-a="lsp" data-v="${s}" aria-pressed="${s === ui.lsp}">${spName(s)}${size(s) ? `<span>${size(s)}/${L.SIZE}</span>` : ''}</button>`).join('')}</div>`;
    const started = my.some(p => new Date(p.date) <= NOW()), pts = L.total(my), left = L.CAP - L.spent(my), n = L.tier(pts), next = L.TIERS[n + 1], full = my.length === L.SIZE;
    h += `<div class="kp">${[[started ? one(pts) : UNIT(left), started ? 'Points' : 'Cap left'], [my.length + ' of ' + L.SIZE, 'Players'], started ? [full ? L.TIERS[n].name : '–', full ? (next && !L.finished(my) ? `${one(next.min - pts)} to ${next.name}` : `+${L.pay(my, ui.lsp).xp} points, ${L.pay(my, ui.lsp).coins} coins`) : 'Needs all five to pay'] : [one(my.reduce((s, p) => s + p.avg, 0)), 'Usual points']].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
${started ? `<div class="rows two" style="margin:var(--gap) 0 10px">${my.map(row).join('')}</div>` : `<div class="lsg">${Array.from({ length: L.SIZE }, (_, i) => slot(my[i], i)).join('')}</div>`}<p class="soft small">Spend up to ${UNIT(L.CAP)} on five ${ui.lsp === 'mix' ? 'players from any sport' : spName(ui.lsp) + ' players'}, ${{ 2: 'two', 3: 'three' }[max]} per team at most. Tap one to take them out. Each player locks when their game starts. <button class="lk" data-a="lrules">Scoring and prizes</button></p>`;
    const has = leagues().filter(l => openGames(d, l).length);
    if (full) {
      const more = sports.filter(s => s !== ui.lsp && size(s) < L.SIZE && (s === 'mix' ? lgs : SPORTS[s]).some(l => openGames(d, l).length));
      if (more.length) h += `<h2>Set another lineup</h2><p class="soft small" style="margin:-6px 0 10px">Your ${ui.lsp === 'mix' ? 'mixed' : spName(ui.lsp)} lineup is full. Each sport has its own.</p><div class="seg">${more.map(s => `<button class="chip" data-a="lsp" data-v="${s}">${spName(s)}${size(s) ? ` ${size(s)}/${L.SIZE}` : ''}</button>`).join('')}</div>`;
    } else {
      if (!has.length) h += waiting(d) ? '<p class="empty">Loading games</p>' : `<div class="empty"><b>No ${ui.lsp === 'mix' ? '' : spName(ui.lsp) + ' '}games left to pick from</b>Try the next day${ui.lsp === 'mix' ? '' : ' or another sport'}.</div>`;
      else {
        if (!has.includes(ui.llg)) ui.llg = has.slice().sort((a, b) => ['nfl', 'nba', 'nhl', 'mlb', 'cfb', 'cbb'].indexOf(a) - ['nfl', 'nba', 'nhl', 'mlb', 'cfb', 'cbb'].indexOf(b)).find(l => !E.LEAGUES[l].soccer) || has[0];
        h += `<h2>Add players</h2>${has.length > 1 ? seg('llg', ui.llg, has.map(l => [l, E.LEAGUES[l].name])) : ''}<div class="filters" style="grid-template-columns:minmax(0,3fr) minmax(0,2fr);margin:0 0 10px"><input id="lq" type="search" placeholder="Find a player or team" aria-label="Find a player or team" value="${esc(ui.lq)}"><select id="lsort" aria-label="Sort by">${[['sal', 'Top salary'], ['avg', 'Top average'], ['val', 'Best value'], ['low', 'Low salary']].map(x => `<option value="${x[0]}" ${ui.lsort === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div>`;
        const b = board(d, ui.llg), q = ui.lq.trim().toLowerCase();
        if (b.err) h += '<div class="empty">Couldn\'t load the players. <div class="btns" style="justify-content:center"><button class="btn alt" data-a="lretry">Try again</button></div></div>';
        else if (!b.list) h += '<p class="empty">Loading players</p>';
        else {
          const f = { sal: (x, y) => y.sal - x.sal || y.avg - x.avg, avg: (x, y) => y.avg - x.avg, val: (x, y) => L.expect(y) / y.sal - L.expect(x) / x.sal, low: (x, y) => x.sal - y.sal || y.avg - x.avg }[ui.lsort];
          const list = b.list.filter(p => !my.some(x => x.id === p.id && x.lg === p.lg) && (!q || p.nm.toLowerCase().includes(q) || p.ab.toLowerCase() === q)).sort(f), show = list.slice(0, ui.lmore || 40);
          h += `<div class="rows two">${show.map(p => { const no = L.why(my, p, NOW(), max); return `<div class="pl ${no ? 'no' : ''}">${picture(p, 36)}<span class="n"><b>${esc(p.sh)}</b>${p.st === 'q' ? ' <i class="qn">Questionable</i>' : ''}<small>${esc([p.pos, p.ab + ' ' + p.opp, time(p.date)].filter(Boolean).join(', '))}</small><small>${one(p.avg)} over ${kit.plural(p.gp, 'game')}${p.tt ? `, team total ${one(p.tt)}` : ''}</small></span><button class="o" data-a="lin" data-id="${esc(p.id)}" data-l="${p.lg}" aria-label="Add ${esc(p.nm)} for ${UNIT(p.sal)}" ${no ? 'aria-disabled="true"' : ''}>${UNIT(p.sal)}<small>${no ? /per team/.test(no) ? 'Team full' : no === 'Started' ? no : 'No room' : 'Add'}</small></button></div>`; }).join('') || '<p class="empty">Nobody matches.</p>'}</div>`;
          if (list.length > show.length) h += '<div class="btns"><button class="btn alt" data-a="lmore">Show more</button></div>';
        }
      }
    }
    const H = L.history(Object.fromEntries(Object.entries(S().lineups || {}).filter(x => x[0] !== key() && L.sportOf(x[0]) === ui.lsp)));
    if (H.n) h += `<h2>Past ${ui.lsp === 'mix' ? 'mixed' : spName(ui.lsp)} lineups</h2><div class="kp k2" style="margin-bottom:var(--gap)">${[[one(H.avg), 'Average'], [one(H.best.pts), 'Best, ' + dateShort(H.best.day + 'T12:00:00')], [H.n, 'Lineups'], [esc(H.stars[0].p.sh), `Best call, ${one(H.stars[0].diff)} over usual`]].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div><div class="rows two">${H.days.slice(0, 20).map(x => `<button class="r" data-a="lpast" data-d="${x.key}"><span class="n">${dateShort(x.day + 'T12:00:00')}</span><span class="v">${L.TIERS[L.tier(x.pts)].name}</span><span class="p">${one(x.pts)}</span></button>`).join('')}</div>`;
    return h;
  }

  const act = {
    lday(d) { ui.lday = d.v; ui.ltouch = 1; ui.lmore = 0; draw(); load(); },
    lsp(d) { ui.lsp = d.v; ui.lmore = 0; ui.lq = ''; draw(); scrollTo(0, 0); },
    llg(d) { ui.llg = d.v; ui.lmore = 0; draw(); },
    lmore() { ui.lmore = (ui.lmore || 40) + 60; draw(); },
    lretry() { for (const k in pools) if (pools[k].err) delete pools[k]; draw(); },
    lin(d) {
      const p = (board(ui.lday, d.l).list || []).find(x => x.id === d.id); if (!p) return;
      const my = mine(key()), no = L.why(my, p, NOW(), limit(ui.lday, my)); if (no) return toast(no);
      const { gp, st, tt, ...keep } = p, s = S(); (s.lineups[key()] = my).push({ ...keep, fp: 0, line: '', done: false }); commit();
      if (my.length === L.SIZE) toast(`${spName(ui.lsp)} lineup set. Good luck.`);
    },
    lout(d) {
      const my = mine(key()), p = my.find(x => x.id === d.id && x.lg === d.l); if (!p) return;
      if (new Date(p.date) <= NOW()) { toast('That game has started'); return draw(); }
      my.splice(my.indexOf(p), 1); if (!my.length) delete S().lineups[key()]; commit();
    },
    lrules() { modal(`<h2>Scoring and prizes</h2><p>Every sport is scaled so a star's normal night is worth about 45 points. A salary comes from the player's season average. Prizes below are for the mixed lineup. A one-sport lineup pays half.</p><div class="rows" style="margin:14px 0">${[['Basketball', 'hoops'], ['Football', 'foot'], ['Hockey', 'puck'], ['Baseball hitters', 'ball'], ['Soccer', 'soccer']].map(x => `<div style="padding:10px 0;border-top:1px solid var(--rule)"><b>${x[0]}</b><p class="soft small">${Players.RULES[x[1]]}</p></div>`).join('')}</div><div class="rows ladder">${L.TIERS.slice().reverse().map(t => `<div><span>${t.min ? t.min + '+ ' : ''}${t.name}</span><span>${t.xp} points, ${t.coins} coins</span></div>`).join('')}</div>`); },
    lpast(d) { const l = mine(d.d); modal(`<h2>${dateShort(L.dayOf(d.d) + 'T12:00:00')}: ${one(L.total(l))} points</h2><div class="rows" style="margin-top:14px">${l.map(p => `<div class="pl">${picture(p, 36)}<span class="n"><b>${esc(p.nm)}</b><small>${esc(p.line)}</small><small>${UNIT(p.sal)}, usually ${one(p.avg)}</small></span><b>${one(p.fp)}</b></div>`).join('')}</div>`); },
  };

  /* Games for the chosen day. */
  function load() {
    const d = ui.lday || TODAY(), auto = !ui.ltouch;
    return Promise.all(lgs.map(l => fetchCell(d, l))).then(() => {
      /* Late at night, with nothing left to play today, open on tomorrow. */
      if (auto && !ui.ltouch && d === TODAY() && !Object.keys(S().lineups || {}).some(k => L.dayOf(k) === d) && !waiting(d) && !lgs.some(l => openGames(d, l).length)) { ui.lday = dayAdd(d, 1); ui.ltouch = 1; load(); }
      if (ui.tab === 'lineup') drawSoon();
    });
  }
  let busy = false, last = 0;
  /* Scores every lineup with a game under way, and pays it out once all five are done. */
  async function settle() {
    if (busy || S().sample || window.SNAPSHOT) return;
    const s = S(), days = Object.keys(s.lineups || {}).filter(d => !L.finished(s.lineups[d]) && s.lineups[d].some(p => !p.done && new Date(p.date) <= NOW()));
    if (!days.length || (ui.tab !== 'lineup' && Date.now() - last < 240000)) return;
    busy = true; last = Date.now();
    try {
      let moved = false; const paid = [];
      for (const d of days) {
        const l = s.lineups[d], boxes = {}, need = [...new Map(l.filter(p => !p.done && new Date(p.date) <= NOW()).map(p => [p.gid, p.lg]))];
        await Promise.all(need.map(([g, lg]) => Players.boxScore(lg, g).then(b => { boxes[g] = b; }, () => {})));
        if (S() !== s) return;
        if (L.apply(l, boxes, NOW())) moved = true;
        const t = L.finished(l) && L.pay(l, L.sportOf(d)), k = 'l:' + d;
        if (t && !s.claims[k]) { s.claims[k] = { xp: t.xp, coins: t.coins }; paid.push([d, l, t]); moved = true; }
      }
      if (moved) commit();
      for (const [d, l, t] of paid) toast(`${spName(L.sportOf(d))} lineup for ${dateShort(L.dayOf(d) + 'T12:00:00')}: ${one(L.total(l))} points, ${t.name}. +${t.xp} points and ${t.coins} coins`);
    } finally { busy = false; }
  }
  return { view, act, load, settle, picture };
};
