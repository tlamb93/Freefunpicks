(() => {
  'use strict';
  const E = Engine, $ = s => document.querySelector(s), KEY = 'freefunpicks.v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sgn = n => (n > 0 ? '+' + n : String(n)), lineText = n => (n === 0 ? 'PK' : sgn(n)), un = n => (n > 0.004 ? '+' : n < -0.004 ? '−' : '') + Math.abs(n).toFixed(1);
  const pct = r => (r.pct == null ? '–' : Math.round(r.pct * 100) + '%'), plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const nice = n => Math.round(n).toLocaleString('en-US');
  const blank = () => ({ v: 1, name: '', picks: [], combos: [], claims: {}, owned: [], equip: {}, seen: {}, lineups: {}, board: { compact: false, flat: false, shut: [] }, cards: Cards.blank() });

  /* ---------- saved data ---------- */
  let store, saveOk = true;
  function clean(o) {
    const b = blank();
    if (o && o.app === 'freefunpicks' && o.data) o = o.data;
    if (!o || typeof o !== 'object' || !Array.isArray(o.picks)) return null;
    b.name = String(o.name || '').slice(0, 24);
    b.picks = o.picks.filter(p => p && p.id && E.LEAGUES[p.lg] && !isNaN(new Date(p.date)) && (p.mk === 'm' ? ['home', 'away', 'draw'] : ['home', 'away', 'over', 'under']).includes(p.side) && isFinite(p.line) && isFinite(p.odds) && E.CONF[p.conf] && p.home && p.away).map(p => ({ ...p, _t: undefined, ln: p.ln && typeof p.ln === 'object' ? Object.fromEntries(['hl', 'ho', 'ao', 't', 'oo', 'uo', 'mh', 'ma', 'md'].map(k => [k, typeof p.ln[k] === 'number' ? p.ln[k] : null])) : undefined, _tp: undefined }));
    b.combos = Array.isArray(o.combos) ? o.combos.filter(c => c && Array.isArray(c.legs)) : [];
    for (const k of ['claims', 'equip', 'seen']) if (o[k] && typeof o[k] === 'object') b[k] = o[k];
    b.owned = Array.isArray(o.owned) ? o.owned : [];
    for (const d in o.lineups || {}) if (/^\d{4}-\d\d-\d\d(\|(nfl|cfb|nba|cbb|nhl|mlb|soccer))?$/.test(d) && Array.isArray(o.lineups[d])) {
      const l = o.lineups[d].filter(p => p && p.id && E.LEAGUES[p.lg] && p.gid && !isNaN(new Date(p.date)) && isFinite(p.sal) && isFinite(p.avg)).slice(0, Lineup.SIZE).map(p => ({ ...p, sal: +p.sal, avg: +p.avg, fp: +p.fp || 0, logo: /^https:\/\/a\.espncdn\.com\//.test(p.logo || '') ? p.logo : '' }));
      if (l.length) b.lineups[d] = l;
    }
    if (o.cards && typeof o.cards === 'object') {
      const c = o.cards, obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), k = b.cards;
      for (const [key, x] of Object.entries(obj(c.own))) if (x && E.LEAGUES[x.lg] && Cards.key(x) === key && Cards.TIERS.includes(x.tier) && +x.ovr > 0 && +x.n > 0 && !isNaN(new Date(x.at))) k.own[key] = { ...x, nm: String(x.nm || ''), sh: String(x.sh || x.nm || ''), tid: String(x.tid), avg: +x.avg || 0, ovr: +x.ovr, n: Math.floor(+x.n), coins: +x.coins || 0, first: +x.first || +x.ovr, mv: x.mv && isFinite(x.mv.d) ? { d: +x.mv.d, day: String(x.mv.day || ''), tier: Cards.TIERS.includes(x.mv.tier) ? x.mv.tier : '' } : undefined, logo: /^https:\/\/a\.espncdn\.com\//.test(x.logo || '') ? x.logo : '' };
      k.squads = Cards.squadsFrom(c, k.own); k.sport = Cards.POOLS[c.sport] ? c.sport : (Object.values(k.own)[0] ? Cards.poolOf(Object.values(k.own)[0].lg) : 'nfl');
      k.spent = Math.max(0, +c.spent || 0); k.earned = Math.max(0, +c.earned || 0); k.opened = obj(c.opened); k.rated = obj(c.rated); k.starters = Object.fromEntries(Object.entries(obj(c.starters)).filter(x => +x[1] > 0).map(x => [x[0], +x[1]])); k.played = obj(c.played); k.days = obj(c.days);
      k.log = (Array.isArray(c.log) ? c.log : []).filter(x => x && isFinite(x.fp) && isFinite(x.avg) && isFinite(x.coins) && /^\d{4}-\d\d-\d\d$/.test(x.day)).map(x => ({ ...x, fp: +x.fp, avg: +x.avg, coins: +x.coins, lg: E.LEAGUES[x.lg] ? x.lg : (Object.values(k.own).find(y => y.nm === x.nm) || {}).lg }));
    }
    if (o.board && typeof o.board === 'object') b.board = { compact: !!o.board.compact, flat: !!o.board.flat, shut: (Array.isArray(o.board.shut) ? o.board.shut : []).map(String).slice(0, 10) };
    if (o.backup && o.backup.at) b.backup = { at: o.backup.at, n: +o.backup.n || 0 };
    return b;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { const c = clean(JSON.parse(raw)); if (c) return c; localStorage.setItem(KEY + '.damaged', raw); } } catch (e) { saveOk = false; }
    return blank();
  }
  store = load();
  let S = store;                                    // what's on screen: your data, or the sample season
  const out = s => JSON.stringify(s, (k, v) => (k[0] === '_' ? undefined : v));
  function save() {
    if (S.sample) return;
    try { localStorage.setItem(KEY, out(S)); saveOk = true; } catch (e) { saveOk = false; toast('Your picks could not be saved on this device'); }
  }

  /* ---------- derived ---------- */
  let D;
  function derive() {
    const r = E.replay(S), ach = E.achievements(S, r);
    let coins = r.earned + ach.filter(a => a.done).reduce((s, a) => s + a.coins, 0);
    for (const o of S.owned) { const [c, i] = o.split(':'), it = Art.cats[c] && Art.cats[c].find(x => x.id === i); if (it) coins -= it.get.cost || 0; }
    if (S.cards) coins += S.cards.earned - S.cards.spent;
    const on = {};
    for (const p of S.picks) (on[E.gameOf(p)] = on[E.gameOf(p)] || {})[E.typeOf(p)] = p;
    D = { r, ach, coins, on, byId: Object.fromEntries(S.picks.map(p => [p.id, p])) };
  }
  const worn = cat => { const id = S.equip[cat] || Art.defaults[cat], it = Art.find(cat, id); return it.id; };
  const face = (size, id, fr) => `<span class="fr ${fr || worn('frames')}">${Art.avatar(id || worn('avatars'), size)}</span>`;

  /* ---------- screen state ---------- */
  const TODAY = () => (window.SNAPSHOT ? window.SNAPSHOT.today : E.slate(new Date().toISOString()));
  const NOW = () => (window.SNAPSHOT ? new Date(window.SNAPSHOT.now) : new Date());
  const dayAdd = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const ui = { tab: 'play', day: TODAY(), lg: 'all', picks: 'open', stat: 'all', lg2: '', mk: '', sv: 'over', rv: 'me', dim: 'Side', teams: 'best', loc: 'themes', combo: null, q: '' };
  const boards = {};                                // day -> league -> {games, at, err}
  const cell = (d, l) => ((boards[d] = boards[d] || {})[l] = boards[d][l] || {});

  /* A league with a game under way (or due to be) is checked every 15 seconds, the rest every minute. */
  const isLive = c => (c.games || []).some(g => g.state === 'in' || (g.state === 'pre' && !g.tbd && new Date(g.date) <= NOW()));
  async function fetchCell(day, lg, force) {
    const c = cell(day, lg);
    if (c.busy) return c.busy;
    if (!force && c.at && Date.now() - c.at < (isLive(c) ? 14000 : 55000)) return;
    return (c.busy = Data.board(lg, day).then(g => { c.games = g; c.at = Date.now(); c.err = false; }, () => { c.err = true; }).finally(() => { c.busy = null; }));
  }
  async function refresh(force) {
    const day = ui.day;
    await Promise.all(Object.keys(E.LEAGUES).map(l => fetchCell(day, l, force).then(() => { if (ui.tab === 'play' && ui.day === day) drawSoon(); })));
  }
  let queued; const drawSoon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = null; draw(); }); };
  const findGame = id => { for (const d in boards) for (const l in boards[d]) { const g = (boards[d][l].games || []).find(x => x.id === id); if (g) return g; } };

  /* ---------- grading ---------- */
  let settling = false;
  async function settle() {
    if (settling || S.sample || window.SNAPSHOT) return;
    settling = true;
    try {
      const due = S.picks.filter(p => !p.res && new Date(p.date) < new Date()), groups = {};
      due.forEach(p => { (groups[E.slate(p.date) + '|' + p.lg] = groups[E.slate(p.date) + '|' + p.lg] || []).push(p); });
      const before = E.replay(S), fresh = [];
      let moved = false;
      for (const k in groups) {
        const [day, lg] = k.split('|'); await fetchCell(day, lg);
        const c = cell(day, lg); if (c.err || !c.games) continue;
        for (const p of groups[k]) {
          let g = c.games.find(x => x.id === E.gameOf(p));
          if (!g) { try { g = await Data.summary(lg, E.gameOf(p)); } catch (e) { g = null; } }
          if (!g) continue;
          if (g.done && g.hs != null && g.as != null) { p.hs = g.hs; p.as = g.as; p.res = E.result(p, g.hs, g.as); p.live = undefined; fresh.push(p); }
          else if (g.gone || (g.state === 'off' && Date.now() - new Date(p.date) > 3 * 864e5)) { p.res = 'V'; moved = true; }
          else if (g.state === 'pre' && g.date !== p.date) { p.date = g.date; moved = true; }
        }
      }
      if (fresh.length || moved) { derive(); save(); draw(); }
      if (fresh.length) celebrate(fresh, before);
      /* The odds from before the game, for the scoreboard. Picks made before this was saved look them up once. */
      for (const p of S.picks.filter(p => !p.res && !p.ln).slice(0, 8)) {
        const g = findGame(E.gameOf(p));
        if (g && g.state === 'pre' && (g.line || g.total || g.ml)) p.ln = linesOf(g);
        else if (new Date(p.date) <= NOW()) { try { const s = await Data.summary(p.lg, E.gameOf(p)); p.ln = (s && s.ln) || {}; } catch (e) { break; } }
        save();
      }
      /* closing lines, a few at a time */
      for (const p of S.picks.filter(p => E.settled(p) && p.closeLine === undefined).slice(-10)) {
        if (E.isML(p)) { p.closeLine = null; save(); continue; }
        try { const s = await Data.summary(p.lg, E.gameOf(p)); p.closeLine = !s ? null : E.isTotal(p) ? s.closeTotal : s.close == null ? null : p.side === 'home' ? s.close : -s.close || 0; } catch (e) { break; }
        save();
      }
    } finally { settling = false; }
  }
  const linesOf = g => ({ ...(g.line ? { hl: g.line.hl, ho: g.line.ho, ao: g.line.ao } : {}), ...(g.total ? { t: g.total.line, oo: g.total.oo, uo: g.total.uo } : {}), ...(g.ml || {}) });
  const fxColors = () => { const v = Art.look(Art.find('themes', worn('themes'))).v; return [v[5], v[7], v[2], v[5], v[3]]; };
  function celebrate(fresh, before) {
    const r = D.r, w = fresh.filter(p => p.res === 'W').length, l = fresh.filter(p => p.res === 'L').length, gain = r.xp - before.xp, news = newUnlocks();
    const line = r.level > before.level ? `You reached level ${r.level}.` : r.rank > before.rank ? `You moved up to ${E.RANKS[r.rank].name}.` : w > l ? 'Good run.' : w === l && w ? 'Split.' : 'On to the next slate.';
    modal(`<h2>${w}-${l}${fresh.length - w - l ? '-' + (fresh.length - w - l) : ''} since last time</h2><p>${line} <b class="num">+${nice(gain)} points</b>, rating ${sgn(r.rating - before.rating)}.</p><div style="margin-top:14px">${deck(fresh.slice().sort(E.byTime).reverse().slice(0, 30))}</div>${news}<div class="btns"><button class="btn" data-a="close">Done</button></div>`);
    if (w) Art.burst(worn('effects'), fxColors());
  }
  /* Marks everything newly unlocked as seen and lists it. */
  function newUnlocks(quiet) {
    const got = [];
    for (const c in Art.cats) for (const it of Art.cats[c]) { const k = c + ':' + it.id; if (!S.seen[k] && Art.unlocked(it, c, D.r, D.ach, S)) { S.seen[k] = 1; if (!(it.get.lvl === 1)) got.push(Art.catNames[c] + ': ' + it.name); } }
    for (const a of D.ach) if (a.done && !S.seen['a:' + a.id]) { S.seen['a:' + a.id] = 1; got.unshift('Achievement: ' + a.name + ' (+' + a.coins + ' coins)'); }
    save();
    return quiet || !got.length ? '' : `<h3 style="margin:16px 0 6px">Unlocked</h3><div class="card">${got.map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
  }

  /* ---------- pieces ---------- */
  const pale = c => /^[0-9a-f]{6}$/i.test(c || '') && parseInt(c.slice(0, 2), 16) * 0.3 + parseInt(c.slice(2, 4), 16) * 0.59 + parseInt(c.slice(4), 16) * 0.11 > 165;
  const badge = t => `<span class="tm ${pale(t.c) ? 'pale ' : ''}${t.logo && !window.SNAPSHOT ? 'has' : ''}" style="--c:#${/^[0-9a-f]{6}$/i.test(t.c) ? t.c : '555555'}">${esc((t.ab || '').slice(0, 3))}${t.logo && !window.SNAPSHOT ? `<img src="${esc(t.logo)}" alt="" loading="lazy" onerror="this.parentNode.classList.remove('has');this.remove()">` : ''}</span>`;
  const time = iso => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateShort = iso => new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  const usedConf = (c, day, not) => S.picks.filter(p => p.conf === c && p.id !== not && p.res !== 'V' && E.slate(p.date) === day).length;
  const winXp = (odds, c) => E.winXp(odds, c);
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const canEdit = p => !p.res && new Date(p.date) > NOW() && !S.sample;
  /* "Giants +6.5", "Over 44.5" or "Giants money line" */
  const say = (p, short) => (E.isML(p) ? (p.side === 'draw' ? (short ? `${p.away.ab}-${p.home.ab} draw` : 'Draw') : short ? p[p.side].ab + ' ML' : p[p.side].nm + ' money line') : E.isTotal(p) ? (short ? p.side[0].toUpperCase() : cap(p.side)) + ' ' + p.line : (short ? p[p.side].ab : p[p.side].nm) + ' ' + lineText(p.line));
  const matchup = p => p.away.nm + (p.neutral ? ' vs ' : ' at ') + p.home.nm;

  function gameCard(g, tag) {
    const on = D.on[g.id] || {}, L = g.line, T = g.total, open = g.state === 'pre' && new Date(g.date) > NOW(), started = g.state === 'in' || g.done;
    const status = g.state === 'pre' ? (g.tbd ? 'Time TBD' : time(g.date)) : g.state === 'off' ? g.detail || 'Postponed' : g.done ? 'Final' : g.detail;
    const o = (s, line, odds, p, name) => { const my = p && p.side === s; if (my) { line = p.line; odds = p.odds; } const tot = s === 'over' || s === 'under'; return line == null ? '<span class="o na" style="display:grid;place-items:center">–</span>' : `<button class="o" data-a="pick" data-id="${esc(g.id)}" data-s="${s}" aria-pressed="${!!my}" ${open ? '' : 'disabled'} aria-label="${esc(name)} ${tot ? line : lineText(line)}, ${sgn(odds)}">${tot ? s[0].toUpperCase() + ' ' + line : lineText(line)}<small>${sgn(odds)}</small></button>`; };
    const row = s => {
      const t = g[s], home = s === 'home', mine = home ? g.hs : g.as, theirs = home ? g.as : g.hs;
      const sp = L ? [home ? L.hl : -L.hl || 0, home ? L.ho : L.ao] : on.s ? [on.s.side === s ? on.s.line : -on.s.line || 0, on.s.side === s ? on.s.odds : on.s.oppOdds] : [null];
      return `<div class="tr">${badge(t)}<span class="ab">${t.rk ? `<i>${t.rk}</i>` : ''}${esc(t.ab)}</span>${started ? `<span class="sc ${mine < theirs ? 'lo' : ''}">${mine}</span>` : o(s, sp[0], sp[1], on.s, t.full || t.nm)}</div>`;
    };
    const tp = T ? [T.line, T.oo, T.uo] : on.t ? [on.t.line, on.t.side === 'over' ? on.t.odds : on.t.oppOdds, on.t.side === 'under' ? on.t.odds : on.t.oppOdds] : [null];
    const ml = g.ml || (on.m && on.m.ln && on.m.ln.mh != null ? on.m.ln : null), mo = s => { const my = on.m && on.m.side === s, odds = my ? on.m.odds : E.mlOdds(ml, s), nm = s === 'draw' ? 'Draw' : g[s].ab; return `<button class="o" data-a="pick" data-id="${esc(g.id)}" data-s="${s}" data-m="m" aria-pressed="${!!my}" ${open ? '' : 'disabled'} aria-label="${esc(s === 'draw' ? 'Draw' : (g[s].full || g[s].nm) + ' money line')}, ${sgn(odds)}">${esc(nm)}<small>${sgn(odds)}</small></button>`; };
    const mine = [on.s, on.t, on.m].filter(Boolean).map(p => open && canEdit(p) ? `<button class="mine" data-a="edit" data-id="${esc(p.id)}"><span>${esc(say(p, 1))}</span><b>${E.CONF[p.conf].name} ›</b></button>` : `<div class="mine st"><span>${esc(say(p, 1))}</span><b>${verdict(p, g)}</b></div>`).join('');
    return `<article class="g ${mine ? 'on' : ''} ${g.state === 'in' ? 'gl' : ''}"><div class="gh"><span class="${g.state === 'in' ? 'now' : ''}">${g.state === 'in' ? '<i class="lv">Live</i>' : ''}${esc(status)}</span><span>${esc(tag ? E.LEAGUES[g.lg].name : L && L.est && open ? 'Est. price' : open ? g.tv : '')}</span></div><p class="mu" title="${esc(matchup(g))}">${esc(matchup(g))}</p>${row('away')}${row('home')}${started ? '' : `<div class="ou">${o('over', tp[0], tp[1], on.t, 'Over')}${o('under', tp[0], tp[2], on.t, 'Under')}</div>${ml ? `<p class="mlh">Money line</p><div class="ou ${ml.md != null ? 'n3' : ''}">${mo('away')}${ml.md != null ? mo('draw') : ''}${mo('home')}</div>` : ''}`}${mine}</article>`;
  }
  /* Short state of a pick against a live or final score. */
  function verdict(p, g) {
    if (p.res) return `<span class="${p.res === 'W' ? 'w' : p.res === 'L' ? 'l' : ''}">${{ W: 'Won', L: 'Lost', P: 'Push', V: 'Void' }[p.res]}</span>`;
    if (!g || g.state !== 'in' || g.hs == null) return 'Pending';
    const m = E.by(p, g.hs, g.as);
    if (E.isML(p) && (p.side === 'draw' || !m)) return `<span class="${{ W: 'w', L: 'l' }[E.result(p, g.hs, g.as)] || ''}">${g.hs === g.as ? 'Tied' : 'Not tied'}</span>`;
    if (p.side === 'over') return m > 0 ? '<span class="w">Over</span>' : `Needs ${Math.floor(-m) + 1}`;
    if (p.side === 'under') return m < 0 ? '<span class="l">Over</span>' : `${m} left`;
    return m > 0 ? `<span class="w">Up ${m}</span>` : m < 0 ? `<span class="l">Down ${-m}</span>` : 'Even';
  }
  function ticket(p) {
    const g = p.res ? null : findGame(E.gameOf(p)), started = new Date(p.date) <= NOW(), pts = D.r.perPick[p.id], tot = E.isTotal(p) || p.side === 'draw';
    const m = p.res && p.res !== 'V' ? Math.abs(E.by(p, p.hs, p.as)) : 0;
    const line = p.res === 'V' ? 'Called off, so it does not count.' : p.res ? `${esc(p.away.ab)} ${p.as}, ${esc(p.home.ab)} ${p.hs}. ${p.res === 'P' ? E.isML(p) ? 'Ended in a tie.' : 'Landed on the number.' : (p.res === 'W' ? 'Won' : 'Lost') + (m ? ' by ' + m : '') + '.'}` : started ? (g && g.hs != null && g.state === 'in' ? `<b>${esc(g.away.ab)} ${g.as}, ${esc(g.home.ab)} ${g.hs}</b><br>${esc(g.detail)}` : 'Waiting for the score') : `${dateShort(p.date)}, ${time(p.date)}`;
    const tag = p.res ? `<span class="stamp ${p.res}">${{ W: 'Won', L: 'Lost', P: 'Push', V: 'Void' }[p.res]}</span>` : started ? `<b style="color:var(--ink)">${verdict(p, g)}</b>` : canEdit(p) && !ui.combo ? `<button class="stamp o" data-a="edit" data-id="${esc(p.id)}">${E.CONF[p.conf].name}</button>` : `<span class="stamp o">${E.CONF[p.conf].name}</span>`;
    return `<article class="tk ${worn('tickets')}"><div class="t1"><span>${E.LEAGUES[p.lg].name}${p.res ? ' ' + dateShort(p.date) : ''}</span>${tag}</div><h3>${tot ? '' : badge(p[p.side])}<span>${esc(say(p))}</span></h3><p class="soft">${esc(matchup(p))}</p><p>${line}</p><p class="soft">${sgn(p.odds)}${pts ? `, +${pts.xp} points` : p.res ? '' : `, wins ${winXp(p.odds, p.conf)}`}</p>${canEdit(p) ? (ui.combo ? `<button class="chip" data-a="leg" data-id="${esc(p.id)}" aria-pressed="${ui.combo.includes(p.id)}">${ui.combo.includes(p.id) ? 'Added' : 'Add'}</button>` : `<button class="chip" data-a="edit" data-id="${esc(p.id)}">Edit</button>`) : ''}</article>`;
  }
  const deck = list => `<div class="gg">${list.map(ticket).join('')}</div>`;
  function editSheet(id) {
    const p = D.byId[id]; if (!p || !canEdit(p)) return;
    const day = E.slate(p.date), g = findGame(E.gameOf(p)), ml = E.isML(p), L = g && (ml ? null : E.isTotal(p) ? g.total : g.line), price = ml && g && g.ml ? E.mlOdds(g.ml, p.side) : p.odds, now = !L ? p.line : E.isTotal(p) ? L.line : (p.side === 'home' ? L.hl : -L.hl || 0);
    modal(`<h2>${esc(say(p))}</h2><p class="soft">${esc(matchup(p))}, ${dateShort(p.date)} at ${time(p.date)}. Your price is ${sgn(p.odds)}.</p>${now !== p.line ? `<p class="small" style="margin-top:6px">The line is now ${E.isTotal(p) ? now : lineText(now)}, so your number is ${E.edge(p, now) > 0 ? 'better' : 'worse'}.</p>` : ''}${price !== p.odds ? `<p class="small" style="margin-top:6px">The price is now ${sgn(price)}, so yours is ${E.profit(p.odds) > E.profit(price) ? 'better' : 'worse'}.</p>` : ''}${E.heavy(p) ? `<p class="small" style="margin-top:6px">Money lines past ${E.HEAVY} stay at Lean and don't count toward streaks or packs.</p>` : ''}<div class="opt" role="group" aria-label="Confidence">${[1, 2, 3].map(c => { const no = c > 1 && E.heavy(p), left = no ? 0 : E.CONF[c].max - usedConf(c, day, p.id); return `<button data-a="conf" data-id="${esc(p.id)}" data-c="${c}" aria-pressed="${p.conf === c}" ${left > 0 ? '' : 'disabled'}>${E.CONF[c].name}<small>${no ? 'Not at this price' : left <= 0 ? 'None left that day' : c === 1 ? 'Standard pick' : c === 2 ? `Counts double, ${left} left that day` : 'Counts triple, one a day'}</small><span>+${winXp(p.odds, c)}</span></button>`; }).join('')}</div><div class="btns"><button class="btn alt" data-a="drop" data-id="${esc(p.id)}">Remove pick</button></div>`);
  }

  /* ---------- Play ---------- */
  function viewPlay() {
    const t = TODAY(), days = Array.from({ length: 10 }, (_, i) => dayAdd(t, i - 1)), b = boards[ui.day] || {}, mine = g => !!D.on[g.id];
    const label = d => (d === t ? 'Today' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }));
    let h = `<div class="x-row days" role="group" aria-label="Day">${days.map(d => `<button class="day" data-a="day" data-d="${d}" aria-pressed="${d === ui.day}">${label(d)}<small>${+d.slice(5, 7)}/${+d.slice(8)}</small></button>`).join('')}</div>`;
    const count = l => ((b[l] || {}).games || []).filter(g => g.line || g.total || g.ml || mine(g)).length;
    h += `<div class="x-row lgs" role="group" aria-label="League"><button data-a="lg" data-l="all" aria-pressed="${ui.lg === 'all'}">All</button>${Object.keys(E.LEAGUES).map(l => `<button data-a="lg" data-l="${l}" aria-pressed="${ui.lg === l}">${E.LEAGUES[l].name}${count(l) ? `<span>${count(l)}</span>` : ''}</button>`).join('')}</div>`;
    if (window.SNAPSHOT) h += `<div class="banner"><span>Preview with lines saved ${esc(window.SNAPSHOT.label)}</span></div>`;
    if (!S.sample && !S.claims['g:' + E.localDay(new Date())]) h += '<div class="banner"><span>Daily coins are ready</span><button data-a="gift">Collect</button></div>';
    if (S.sample) h += sampleBar();
    let any = false, busy = false; const err = [], show = [], more = [];
    for (const l of Object.keys(E.LEAGUES)) {
      if (ui.lg !== 'all' && ui.lg !== l) continue;
      const c = b[l] || {}; if (!c.games) { if (c.err) err.push(E.LEAGUES[l].name); else busy = true; continue; }
      if (!c.games.length) continue;
      const isOpen = g => g.state === 'pre' && new Date(g.date) > NOW(), live = g => g.state === 'in';
      const on = c.games.filter(g => mine(g) || live(g) && l !== 'cbb' || ((g.line || g.total || g.ml) && isOpen(g))), rest = c.games.filter(g => !on.includes(g));
      any = true; show.push(...on); more.push(...rest);
    }
    /* Everything flows through one grid: live first, then by league and start time, finished last. */
    const all = ui.lg === 'all', up = g => g.state === 'pre' && new Date(g.date) > NOW(), rankOf = g => (g.state === 'in' ? 0 : up(g) ? 1 : 2), lgs = Object.keys(E.LEAGUES);
    show.sort((x, y) => rankOf(x) - rankOf(y) || lgs.indexOf(x.lg) - lgs.indexOf(y.lg) || x.date.localeCompare(y.date));
    if (show.length) h += `<div class="gg" style="margin-top:12px">${show.map(g => gameCard(g, all)).join('')}</div>`;
    if (more.length) { const n = more.filter(up).length, txt = n === more.length ? `${plural(n, 'game')} without a line yet` : n ? plural(more.length, 'other game') : plural(more.length, 'other score'); h += `<details data-k="more"><summary>${txt}</summary>${lgs.map(l => [l, more.filter(g => g.lg === l)]).filter(x => x[1].length).map(([l, list]) => `${all ? `<h3 style="margin:10px 0 6px">${E.LEAGUES[l].name}</h3>` : ''}<div class="gg">${list.slice(0, 160).map(g => `<p class="foot">${esc(g.away.ab)}${g.state === 'pre' || g.as == null ? '' : ' ' + g.as} ${g.neutral ? 'vs' : 'at'} ${esc(g.home.ab)}${g.state === 'pre' || g.hs == null ? '' : ' ' + g.hs}, ${esc(g.state === 'pre' ? time(g.date) : g.detail)}</p>`).join('')}</div>`).join('')}</details>`; }
    if (err.length) h += `<div class="empty">Couldn't load ${err.join(', ')}. <div class="btns" style="justify-content:center"><button class="btn alt" data-a="retry">Try again</button></div></div>`;
    if (!any && busy) h += '<p class="empty">Loading games</p>';
    else if (!any && !err.length) h += `<div class="empty"><b>No games</b>${ui.lg === 'all' ? 'Nothing' : 'Nothing for ' + E.LEAGUES[ui.lg].name} this day. Try another day or league.</div>`;
    return h;
  }

  /* ---------- Picks ---------- */
  const board = Board.ui({ E, esc, badge, time, lineText: l => lineText(l), sgn: x => sgn(x), say, canEdit, findGame, TODAY, NOW, state: () => S, prefs: () => store.board, perPick: () => D.r.perPick });
  const seg = (a, cur, list) => `<div class="seg" role="group">${list.map(x => `<button class="chip" data-a="${a}" data-v="${esc(x[0])}" aria-pressed="${x[0] === cur}">${esc(x[1])}</button>`).join('')}</div>`;
  function viewPicks() {
    const open = S.picks.filter(p => !p.res).sort(E.byTime), done = S.picks.filter(p => p.res).sort(E.byTime).reverse();
    let h = `<h1>Picks</h1>${S.sample ? sampleBar() + '<br>' : ''}${seg('pt', ui.picks, [['open', 'Scoreboard ' + board.count()], ['done', 'Settled ' + done.length], ['combos', 'Combos ' + S.combos.length]])}`;
    if (ui.picks === 'open') {
      h += ui.combo ? deck(open.filter(canEdit)) : board.view() || '<div class="empty"><b>Nothing on the board</b>Go to Play and tap a spread, a total or a money line. Every game you pick shows up here.</div>';
      if (open.filter(canEdit).length > 1 && !ui.combo) h += '<div class="banner" style="margin:10px 0 0"><span>Link 2 to 6 picks for bonus points</span><button data-a="combo">Build a combo</button></div>';
      if (ui.combo) { const legs = ui.combo.map(i => D.byId[i]).filter(Boolean); h += `<div class="mult"><span>${plural(legs.length, 'leg')}${legs.length > 1 ? ', +' + nice(Math.min(2500, 25 * E.comboDec(legs))) : ''}</span><span><button class="chip" style="color:var(--ink)" data-a="nocombo">Cancel</button> <button class="btn" data-a="lockcombo" ${legs.length > 1 ? '' : 'disabled'}>Save</button></span></div>`; }
    } else if (ui.picks === 'done') h += done.length ? deck(done.slice(0, ui.more || 40)) + (done.length > (ui.more || 40) ? '<div class="btns"><button class="btn alt" data-a="more">Show more</button></div>' : '') : '<div class="empty"><b>Nothing settled yet</b>Results land here when your games go final.</div>';
    else h += S.combos.length ? '<div class="gg">' + S.combos.slice().reverse().map(c => { const s = E.comboState(c, D.byId), worth = s.res === 'L' || s.res === 'P' ? Math.min(2500, 25 * E.comboDec(s.legs.map(p => ({ ...p, res: null })))) : s.xp; return `<article class="tk ${worn('tickets')}"><div class="t1"><span>${plural(s.legs.length, 'leg')}</span><span class="stamp ${s.res || 'o'}">${{ W: 'Won', L: 'Lost', P: 'Push' }[s.res] || 'Open'}</span></div><h3>+${nice(worth)}</h3>${s.legs.map(p => `<p>${esc(say(p, 1))} <b class="${p.res === 'W' ? 'w' : p.res === 'L' ? 'l' : 'soft'}">${{ W: 'Won', L: 'Lost', P: 'Push', V: 'Void' }[p.res] || ''}</b></p>`).join('')}</article>`; }).join('') + '</div>' : '<div class="empty"><b>No combos yet</b>Link open picks together for bonus points. A miss costs nothing extra.</div>';
    return h;
  }

  /* ---------- Stats ---------- */
  const inScope = () => { const now = NOW().getTime(); return S.picks.filter(p => (!ui.lg2 || p.lg === ui.lg2) && (!ui.mk || ui.mk === E.typeOf(p)) && (ui.stat === 'all' || now - new Date(p.date) < +ui.stat * 864e5)); };
  const recRow = (name, rec, attr, pic) => `<${attr ? 'button' : 'div'} class="r" ${attr || ''}><span class="n">${pic || ''}<span>${esc(name)}</span></span><span class="v">${E.recText(rec)}</span><span class="p">${pct(rec)}</span><span class="cov"><i class="${rec.pct < 0.524 ? 'b' : ''}" style="width:${(rec.pct || 0) * 100}%"></i></span></${attr ? 'button' : 'div'}>`;
  const strengthText = ['', 'Early sign', 'Building', 'Strong pattern'];
  let insList = [];
  const sel = (id, name, cur, list) => `<select id="${id}" aria-label="${name}">${list.map(x => `<option value="${x[0]}" ${String(x[0]) === String(cur || '') ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>`;
  function viewStats() {
    const list = inScope(), done = list.filter(E.settled).sort(E.byTime), rec = E.record(done);
    let h = `<h1>Stats</h1>${S.sample ? sampleBar() : ''}<div class="filters">${sel('f-time', 'Time', ui.stat, [['all', 'All time'], [7, '7 days'], [30, '30 days'], [90, '90 days']])}${sel('f-lg', 'League', ui.lg2, [['', 'Leagues']].concat(Object.keys(E.LEAGUES).map(l => [l, E.LEAGUES[l].name])))}${sel('f-mk', 'Bet type', ui.mk, [['', 'All bets'], ['s', 'Spreads'], ['t', 'Over/unders'], ['m', 'Money lines']])}</div>`;
    if (!done.length) return h + `<div class="empty"><b>No results ${S.picks.some(E.settled) ? 'in this view' : 'yet'}</b>Once your picks settle, this page finds what you're good and bad at: teams, leagues, overs and unders, money lines, spread sizes, days of the week and hundreds of combinations.${S.sample ? '' : '<div class="btns" style="justify-content:center"><button class="btn" data-a="sample">See a sample season</button></div>'}</div>`;
    h += '<div style="height:12px"></div>' + seg('sv', ui.sv, [['over', 'Overview'], ['pat', 'Patterns'], ['team', 'Teams'], ['field', 'Compare']]);
    return h + { over: statOver, pat: statPat, team: statTeam, field: statField }[ui.sv](list, done, rec);
  }
  function statOver(list, done, rec) {
    const r = E.replay({ picks: list, combos: [], claims: {} }), last = done.slice(-12), clv = done.filter(p => p.closeLine != null), av = clv.length ? clv.reduce((s, p) => s + E.edge(p, p.closeLine), 0) / clv.length : null;
    const mg = p => E.by(p, p.hs, p.as), all = done.filter(E.decided), dec = all.filter(p => !E.isML(p)), hi = dec.slice().sort((a, b) => mg(b) - mg(a))[0], lo = dec.slice().sort((a, b) => mg(a) - mg(b))[0], bad = dec.filter(p => p.res === 'L').sort((a, b) => mg(b) - mg(a))[0], long = all.filter(p => p.res === 'W').sort((a, b) => b.odds - a.odds)[0];
    const kinds = [['s', 'Spread'], ['t', 'O/U'], ['m', 'Money line']].filter(k => !ui.mk || k[0] === ui.mk).map(k => [k[1], E.record(done.filter(p => E.typeOf(p) === k[0]))]);
    /* What these picks would need to win to break even, from the prices taken. */
    const even = all.length ? all.reduce((s, p) => s + E.implied(p.odds), 0) / all.length : 110 / 210;
    return `<div class="big"><b>${E.recText(rec)}</b><span class="soft">${pct(rec)} won. Break-even at your odds is ${(even * 100).toFixed(1)}%.</span></div><div class="rt" aria-label="Record by bet type">${kinds.map(([n, r]) => `<div><span>${n}</span><b>${E.recText(r)}</b><i>${r.pct == null ? 'No results' : pct(r) + ' won'}</i></div>`).join('')}</div><div class="form" aria-label="Last ${last.length} results, newest last">${last.map(p => `<i class="${p.res}">${p.res}</i>`).join('')}</div>
<div class="kp">${[[un(rec.units), 'Units'], [rec.roi == null ? '–' : un(rec.roi * 100) + '%', 'Return per pick'], [av == null ? '–' : un(av), 'Points vs close'], [r.streak ? 'W' + r.streak : r.cold ? 'L' + r.cold : '–', 'Streak'], ['W' + r.best, 'Best run'], ['L' + r.worst, 'Worst run'], [r.comboWins || (S.combos.length ? S.combos.filter(c => E.comboState(c, D.byId).res === 'W').length : 0), 'Combos won'], [rec.n, 'Picks settled'], [all.length ? sgn(E.toAmerican(even)) : '–', 'Average odds']].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
${r.curve.length > 1 ? `<h2>Units over time</h2><div class="card chart" id="curve"><svg role="img" aria-label="Running total of units, now ${un(rec.units)}"></svg><div class="tip"></div></div>` : ''}${calendar(done)}
<h2>Record book</h2><div class="gg">${[['Biggest win', hi && hi.res === 'W' && hi], ['Closest loss', bad], ['Worst miss', lo && lo.res === 'L' && lo], ['Longest odds won', long]].filter(x => x[1]).map(x => `<div><p class="small soft" style="margin-bottom:5px">${x[0]}</p>${ticket(x[1])}</div>`).join('')}</div>`;
  }
  function statPat(list, done) {
    const ins = (insList = E.insights(list, 14)), reads = E.reads(list).slice(0, 6), sp = E.splits(list), dims = Object.keys(sp).filter(d => !['Backing', 'Fading', 'Team totals'].includes(d));
    if (!sp[ui.dim]) ui.dim = dims.find(d => d === 'Side' || d === 'Over/under') || dims[0];
    let h = !ins.length && !reads.length ? `<div class="card">Patterns show up after about ten settled picks. You have ${done.length}.</div>` : '';
    const row = (x, i) => `<button class="ins ${x.hot ? '' : 'cold'}" data-a="ins" data-i="${i}"><span class="n">${pct(x.rec)}</span><b>${esc(x.title)}</b><small>${strengthText[x.strength]}, ${x.expected.toFixed(1)} wins expected</small></button>`;
    h += [['Working for you', 1], ['Costing you', 0]].map(([t, hot]) => { const l = ins.map((x, i) => [x, i]).filter(x => x[0].hot == hot); return l.length ? `<h2>${t}</h2><div class="ig">${l.map(x => row(x[0], x[1])).join('')}</div>` : ''; }).join('');
    if (reads.length) h += `<h2>Worth knowing</h2><div class="ig">${reads.map(x => `<div class="ins"><b>${esc(x.title)}</b><small style="margin:0">${esc(x.body)}</small></div>`).join('')}</div>`;
    if (ins.length) h += '<p class="soft small" style="margin-top:10px">Checking this many angles turns up some flukes. Trust the ones that hold as the count grows.</p>';
    return h + `<h2>Break it down</h2>${seg('dim', ui.dim, dims.map(d => [d, d]))}<div class="rows two">${sp[ui.dim].map(g => recRow(g.t, g.rec)).join('')}</div><p class="key">The dashed mark is the 52.4% break-even.</p>`;
  }
  function statTeam(list) {
    const T = E.teams(list), q = ui.q.toLowerCase(), min = T.some(t => t.rec.d >= 5) ? 3 : 1;
    const shown = (q ? T.filter(t => t.nm.toLowerCase().includes(q) || t.ab.toLowerCase() === q) : T.filter(t => t.rec.d >= min)).sort((a, b) => (ui.teams === 'most' ? b.rec.n - a.rec.n : ui.teams === 'worst' ? a.rec.z - b.rec.z : b.rec.z - a.rec.z)).slice(0, q ? 24 : 16);
    return `${seg('tm', ui.teams, [['best', 'Best reads'], ['worst', 'Worst reads'], ['most', 'Most picked']])}<input id="q" type="search" placeholder="Find a team" aria-label="Find a team" value="${esc(ui.q)}"><div class="rows two" style="margin-top:10px">${shown.map(t => recRow(t.nm, t.rec, `data-a="team" data-k="${esc(t.key)}"`, badge(t))).join('') || '<p class="empty">No team by that name in your picks.</p>'}</div><p class="soft small" style="margin-top:8px">Counts picks for a team, against it, and totals in its games. Tap one for the split.</p>`;
  }
  function statField(list, done, rec) {
    const lk = E.luck(rec);
    return `<h2 style="margin-top:14px">You against the field</h2><div class="rows">${E.rivals(list).map((x, i) => `<div class="r"><span class="n"><span>${i + 1}. ${x.id === 'you' ? '<b>You</b>' : esc(x.name)}<small class="soft" style="display:block;font-weight:450">${esc(x.bio)}</small></span></span><span class="v">${E.recText(x.rec)}</span><span class="p">${un(x.rec.units)}</span></div>`).join('')}</div><p class="soft small" style="margin-top:8px">They play the same games you pick, at the same lines, ranked by units.</p>
<h2>Skill or luck</h2><div class="card">${lk == null ? `Needs ten decided picks. You have ${rec.d}.` : `<b>${lk < 0.05 ? 'This looks like skill' : lk < 0.25 ? 'Leaning toward skill' : lk < 0.6 ? 'Could be a coin flip' : lk < 0.95 ? 'Running below a coin flip' : 'Well below a coin flip'}</b><div class="meter"><i style="left:${4 + (1 - lk) * 92}%"></i></div><p class="soft small">Someone guessing at random on these games would do this well ${lk < 0.01 ? 'less than 1' : 'about ' + Math.round(lk * 100)}% of the time.</p>`}</div>`;
  }
  function calendar(done) {
    const by = {}; done.forEach(p => { (by[E.slate(p.date)] = by[E.slate(p.date)] || []).push(p); });
    const end = TODAY(), dow = (new Date(end + 'T12:00:00Z').getUTCDay() + 6) % 7, n = 17 * 7 + dow + 1;
    const cells = Array.from({ length: n }, (_, i) => { const d = dayAdd(end, i - n + 1), l = by[d]; if (!l) return `<button tabindex="-1" aria-hidden="true" disabled></button>`; const r = E.record(l), u = r.units, a = Math.min(100, 45 + Math.abs(u) * 18); return `<button data-a="cal" data-d="${d}" aria-label="${d}, ${E.recText(r)}" style="background:${Math.abs(u) < 0.05 ? 'var(--mid)' : `color-mix(in srgb,var(--${u > 0 ? 'win' : 'loss'}) ${a}%,var(--card))`}"></button>`; }).join('');
    return `<h2>Day by day</h2><div class="card"><div class="cal" id="cal">${cells}</div><div class="key"><span><i style="background:var(--win)"></i>Up</span><span><i style="background:var(--mid)"></i>Even</span><span><i style="background:var(--loss)"></i>Down</span><span id="calt">Tap a day</span></div></div>`;
  }
  function drawCurve() {
    const box = $('#curve'); if (!box) return;
    const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), W = svg.clientWidth, H = 190, c = E.replay({ picks: inScope(), combos: [], claims: {} }).curve, pts = [{ u: 0 }].concat(c);
    const lo = Math.min(0, ...pts.map(p => p.u)), hi = Math.max(0, ...pts.map(p => p.u)), raw = (hi - lo || 1) / 3, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw), y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step || step;
    const X = i => 34 + (i / (pts.length - 1)) * (W - 92), Y = v => 12 + (1 - (v - y0) / (y1 - y0)) * (H - 40), end = pts[pts.length - 1], d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.u).toFixed(1)).join('');
    let g = ''; for (let v = y0; v <= y1 + 1e-9; v += step) g += `<line x1="34" x2="${W - 58}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)" stroke-width="${Math.abs(v) < 1e-9 ? 2 : 1}"/><text x="28" y="${Y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<g fill="var(--soft)" font-size="13" font-weight="500" font-family="Archivo,sans-serif">${g}<text x="34" y="${H - 6}">${dateShort(c[0].date)}</text><text x="${W - 58}" y="${H - 6}" text-anchor="end">${dateShort(end.date)}</text></g><path d="${d}L${X(pts.length - 1)} ${Y(0)}L34 ${Y(0)}z" fill="var(--main)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--main)" stroke-width="2" stroke-linejoin="round"/><line class="cx" y1="12" y2="${H - 28}" stroke="var(--soft)" visibility="hidden"/><circle class="cd" cx="${X(pts.length - 1)}" cy="${Y(end.u)}" r="5" fill="var(--main)" stroke="var(--card)" stroke-width="2"/><text x="${W - 50}" y="${Y(end.u) + 5}" font-size="14" font-weight="700" fill="var(--ink)" font-family="Archivo,sans-serif">${un(end.u)}</text>`;
    const cx = svg.querySelector('.cx'), cd = svg.querySelector('.cd');
    svg.onpointermove = svg.onpointerdown = e => {
      const b = svg.getBoundingClientRect(), i = Math.max(1, Math.min(pts.length - 1, Math.round((e.clientX - b.left - 34) / (W - 92) * (pts.length - 1)))), p = D.byId[pts[i].id];
      cx.setAttribute('x1', X(i)); cx.setAttribute('x2', X(i)); cx.setAttribute('visibility', 'visible'); cd.setAttribute('cx', X(i)); cd.setAttribute('cy', Y(pts[i].u));
      tip.textContent = `${un(pts[i].u)} units after ${say(p)}, ${dateShort(p.date)}`; tip.style.display = 'block'; tip.style.left = Math.max(6, Math.min(box.clientWidth - tip.offsetWidth - 6, X(i) - tip.offsetWidth / 2)) + 'px';
    };
    svg.onpointerleave = () => { tip.style.display = 'none'; cx.setAttribute('visibility', 'hidden'); cd.setAttribute('cx', X(pts.length - 1)); cd.setAttribute('cy', Y(end.u)); };
  }
  function teamSheet(key) {
    const t = E.teams(inScope()).find(x => x.key === key); if (!t) return;
    const the = E.teamThe(t.lg, t.nm), better = t.recOn.d >= 3 && t.recVs.d >= 3 ? (t.recOn.pct > t.recVs.pct ? `You read ${the} better when you back them.` : t.recOn.pct < t.recVs.pct ? `You read ${the} better when you pick against them.` : '') : '';
    const h = E.record(t.on.filter(p => !p.neutral && p.side === 'home')), a = E.record(t.on.filter(p => !p.neutral && p.side === 'away')), f = E.record(t.on.filter(E.isFav)), d = E.record(t.on.filter(E.isDog)), ov = E.record(t.totals.filter(p => p.side === 'over')), ud = E.record(t.totals.filter(p => p.side === 'under'));
    modal(`<h2>${esc(t.nm)}</h2><p class="soft">${E.LEAGUES[t.lg].name}. ${esc(better)}${t.avgCover != null ? ` When you back them they finish ${Math.abs(t.avgCover).toFixed(1)} ${t.avgCover >= 0 ? 'ahead of' : 'behind'} the spread on average.` : ''}</p><div class="rows" style="margin:14px 0">${[['Picking them', t.recOn], ['Picking against them', t.recVs], ['Backing at home', h], ['Backing on the road', a], ['Backing as favorites', f], ['Backing as underdogs', d], ['Backing on the money line', E.record(t.on.filter(E.isML))], ['Overs in their games', ov], ['Unders in their games', ud]].filter(x => x[1].n).map(x => recRow(x[0], x[1])).join('')}</div>${deck(t.all.slice().reverse().slice(0, 24))}`);
  }

  /* ---------- Lineup ---------- */
  const kit = { E, ui, state: () => S, derived: () => D, esc, badge, time, dateShort, nice, plural, seg, sampleBar: () => sampleBar(), modal: h => modal(h), close: () => close(), toast: t => toast(t), commit: () => commit(), save, draw: () => draw(), drawSoon, cell, fetchCell, TODAY, NOW, dayAdd, burst: () => Art.burst(worn('effects'), fxColors()) };
  const lineupUI = LineupUI(kit), cardsUI = CardsUI(kit), scoresUI = ScoresUI(kit);

  /* ---------- Rewards ---------- */
  const sampleBar = () => `<div class="banner"><span>Sample season, made-up results</span><button data-a="unsample">Exit</button></div>`;
  function preview(cat, it) {
    if (cat === 'themes') { const v = Art.look(it).v; return `<span class="sw" style="background:${v[0]};border-color:${v[4]}"><i style="background:${v[1]};border:1px solid ${v[4]}"></i><i style="background:${v[5]}"></i><i style="background:${v[2]}"></i><i style="background:${v[7]}"></i></span>`; }
    if (cat === 'avatars') return `<span class="fr">${Art.avatar(it.id, 52)}</span>`;
    if (cat === 'frames') return face(44, null, it.id);
    if (cat === 'tickets') return `<span class="tk ${it.id}"></span>`;
    if (cat === 'effects') return `<svg viewBox="0 0 60 60" width="56">${Array.from({ length: 12 }, (_, i) => `<circle cx="${(i * 23 + 8) % 54 + 3}" cy="${(i * 17 + 6) % 52 + 4}" r="${1.5 + i % 3}" fill="${fxColors()[i % 3]}"/>`).join('')}</svg>`;
    return `<b>${esc(it.name)}</b>`;
  }
  function viewRewards() {
    const r = D.r, nextR = E.RANKS[r.rank + 1];
    let h = '';
    if (ui.rv === 'prog') {
      const soon = Object.keys(Art.cats).flatMap(c => Art.cats[c].filter(x => x.get.lvl > r.level).map(x => [x, c])).sort((a, b) => a[0].get.lvl - b[0].get.lvl).slice(0, 8);
      h += `<div class="card"><h2 style="margin:0">Level ${r.level}</h2><p class="soft" style="margin:2px 0 10px">${nice(r.need - r.into)} points to level ${r.level + 1}</p><span class="bar"><i style="width:${r.into / r.need * 100}%"></i></span></div>`;
      if (soon.length) h += `<h2>Coming up</h2><div class="next">${soon.map(([x, c]) => `<div class="it"><span class="pic">${preview(c, x)}</span>${c === 'titles' ? 'Title' : esc(x.name)}<small>Level ${x.get.lvl}</small></div>`).join('')}</div>`;
      if (!S.sample) h += `<h2>Quests</h2><div class="card" style="padding:2px 14px">${E.quests(S, new Date()).map(x => `<div class="quest"><span><b>${esc(x.name)}</b> <span class="soft small">${x.span === 'week' ? 'this week' : 'today'}</span></span><span class="bar"><i style="width:${x.have / x.goal * 100}%"></i></span>${x.claimed ? '<span class="soft">Claimed</span>' : `<button class="btn" data-a="claim" data-k="${esc(x.key)}" ${x.done ? '' : 'disabled'}>${x.done ? 'Claim ' : ''}+${x.xp}</button>`}</div>`).join('')}</div>`;
      h += `<h2>Rank</h2><p class="soft" style="margin:-4px 0 10px">You're rated ${r.rating}. Wins raise it and losses lower it, weighted by odds and confidence.${nextR ? ` ${nextR.name} is ${nextR.min - r.rating} away.` : ''}</p><div class="rows ladder">${E.RANKS.map((k, i) => `<div class="${i === r.rank ? 'me' : i > r.peakRank ? 'no' : ''}"><span>${k.name}${i === r.peakRank && i !== r.rank ? ' (your best)' : ''}</span><span>${k.min || ''}</span></div>`).reverse().join('')}</div>`;
    } else if (ui.rv === 'lock') {
      h += `${seg('loc', ui.loc, Object.keys(Art.cats).map(c => [c, Art.catNames[c]]))}<div class="grid">${Art.cats[ui.loc].map(it => { const ok = Art.unlocked(it, ui.loc, r, D.ach, S), on = worn(ui.loc) === it.id; return `<button class="it ${ok ? '' : 'no'}" data-a="wear" data-c="${ui.loc}" data-i="${it.id}" aria-pressed="${on}"><span class="pic">${preview(ui.loc, it)}</span>${ui.loc === 'titles' ? '' : esc(it.name)}<small>${on ? 'In use' : ok ? 'Tap to use' : it.get.cost ? `<span class="coin"></span> ${nice(it.get.cost)}` : esc(Art.how(it))}</small></button>`; }).join('')}</div>`;
    } else {
      h += `<p class="soft" style="margin:4px 0 10px">${D.ach.filter(a => a.done).length} of ${D.ach.length} done</p><div class="gg">${D.ach.slice().sort((a, b) => b.done - a.done || b.have / b.goal - a.have / a.goal).map(a => `<div class="tk" ${a.done ? 'style="border-color:var(--main)"' : ''}><h3>${esc(a.name)}</h3><p class="soft">${esc(a.how)}</p><p style="margin-top:auto"><b>${a.done ? 'Done' : a.goal > 1 ? Math.floor(a.have) + ' of ' + a.goal : a.coins + ' coins'}</b></p>${a.done || a.goal === 1 ? '' : `<span class="bar"><i style="width:${a.have / a.goal * 100}%"></i></span>`}</div>`).join('')}</div>`;
    }
    return h;
  }

  /* ---------- Profile ---------- */
  function viewMe() {
    const r = D.r, rec = E.record(S.picks), T = E.teams(S.picks).filter(t => t.rec.d >= 3).sort((a, b) => b.rec.z - a.rec.z), by = Object.keys(E.LEAGUES).map(l => ({ l, rec: E.record(S.picks.filter(p => p.lg === l)) })).filter(x => x.rec.d >= 3).sort((a, b) => b.rec.z - a.rec.z);
    const top = `<div class="who">${face(72)}<div><h1>${esc(S.name || 'Your profile')}</h1><p class="soft">${esc(Art.find('titles', worn('titles')).name)}</p></div></div>${S.sample ? sampleBar() + '<br>' : ''}${seg('rv', ui.rv, [['me', 'Profile'], ['prog', 'Progress'], ['lock', 'Locker'], ['ach', 'Achievements']])}`;
    if (ui.rv !== 'me') return top + viewRewards();
    return top + `<div class="kp" style="margin-bottom:var(--gap)">${[[r.level, 'Level'], [E.RANKS[r.rank].name, 'Rank, rated ' + r.rating], [E.recText(rec), 'Record'], [by[0] ? E.LEAGUES[by[0].l].name : '–', by[0] ? 'Best league, ' + E.recText(by[0].rec) : 'Best league'], [T[0] ? esc(T[0].nm) : '–', T[0] ? 'Best team to read, ' + E.recText(T[0].rec) : 'Best team to read'], [nice(D.coins), 'Coins']].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
<div class="card"><h3>Your name</h3><form id="nf" style="display:flex;gap:8px;margin-top:10px"><input id="nm" maxlength="24" value="${esc(S.name)}" placeholder="What should we call you?" aria-label="Your name" ${S.sample ? 'disabled' : ''}><button class="btn" ${S.sample ? 'disabled' : ''}>Save</button></form></div>
<div class="card"><h3>How it works</h3><p style="margin-top:8px">Tap a spread, an over/under or a money line to pick it. You can take one of each in a game. A money line is just who wins, and it pays more for underdogs. In soccer you can also take the draw, and a draw loses for both teams. In other sports a tie is a push. Money lines past -300 stay at Lean and don't count toward streaks or packs. For a soccer spread, -0.5 means your team has to win and +0.5 means it wins or draws. Your number is locked in the moment you tap, and you can change your mind until the game starts. A win pays 100 points at even odds, more for risky prices and less for safe ones. Tap the pick to mark it Strong, which counts double (three a day), or Lock, which counts triple (one a day). Three wins in a row starts a streak bonus.</p><p style="margin-top:8px">Points set your level and never go down. Your rating sets your rank, and it moves both ways. Coins buy card packs and extras in the Locker. None of it is money.</p></div>
<div class="card"><h3>Backup</h3><p style="margin-top:8px">One tap saves everything in one file: picks, record, levels, coins, cards, lineups, unlocks and settings. Keep it in Files or iCloud and restore it on any device.</p><p class="soft small" style="margin-top:8px">${store.backup ? `Last backup ${dateShort(store.backup.at)}, ${time(store.backup.at)}. ${plural(Math.max(0, store.picks.length - store.backup.n), 'new pick')} since.` : 'No backup yet.'}</p><div class="btns"><button class="btn" data-a="backup">Back up everything</button><button class="btn alt" data-a="restore">Restore</button>${hasUndo() ? '<button class="btn alt" data-a="undorestore">Undo last restore</button>' : ''}</div><p class="soft small" style="margin-top:12px">${saveOk ? 'Your picks are saved only on this device.' : '<b class="l">Saving is blocked on this device right now.</b>'} On an iPhone, add this site to your Home Screen from Safari's Share menu and use it from there. Picks made in a Safari tab don't carry over, so move them with a backup.</p></div>
<div class="btns">${S.sample ? '' : '<button class="btn alt" data-a="sample">See a sample season</button>'}</div><p class="soft small" style="margin-top:16px">Lines and scores come from ESPN's public feed.</p>`;
  }

  /* ---------- frame ---------- */
  const ICON = { scores: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM12 5v14M7.500 9.500v5M16.500 9.500v5', cards: 'M8 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 7v10M10 9h5', play: 'M12 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 17v5M12 6.5a3.5 3.5 0 1 1-3.5 3.5', picks: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4zM14 5v14', stats: 'M5 20v-7M12 20V4M19 20v-11', lineup: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.500 19c.500-3 2.500-5 5.500-5s5 2 5.500 5M16 8h6M16 12h6M17 16h5', me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 4-7 8-7s7 2 8 7' };
  const TABS = [['play', 'Play'], ['scores', 'Scores'], ['picks', 'Picks'], ['lineup', 'Lineup'], ['cards', 'Cards'], ['stats', 'Stats'], ['me', 'Me']];
  function theme() {
    const { v, dark } = Art.look(Art.find('themes', worn('themes'))), st = document.documentElement.style;
    ['bg', 'card', 'ink', 'soft', 'rule', 'main', 'on', 'acc'].forEach((k, i) => st.setProperty('--' + k, v[i]));
    st.setProperty('--win', dark ? '#4cc38a' : '#0b7a4b'); st.setProperty('--loss', dark ? '#ff8a70' : '#c0341d'); st.setProperty('--mid', dark ? '#9b9d9c' : '#d3d5d2'); st.colorScheme = dark ? 'dark' : 'light';
    document.documentElement.classList.toggle('dk', !!dark);
    $('meta[name=theme-color]').content = v[0];
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw());
  function draw() {
    if (!D) derive();
    theme();
    const r = D.r;
    $('#hero').innerHTML = `<div class="hud"><div class="logo">Free Fun Picks</div><span class="purse"><span class="coin"></span>${nice(D.coins)}</span><button class="meb" data-a="tab" data-v="me" aria-label="Level ${r.level}, ${E.RANKS[r.rank].name}. Open your profile">Lv ${r.level}${face(30)}</button></div><div class="lvl"><i style="width:${r.into / r.need * 100}%"></i></div>`;
    const open = S.picks.filter(p => !p.res).length, ready = S.sample ? 0 : E.quests(S, new Date()).filter(q => q.done && !q.claimed).length, packs = cardsUI.ready();
    $('#tabs').innerHTML = TABS.map(t => `<button data-a="tab" data-v="${t[0]}" ${ui.tab === t[0] ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[t[0]].replace(/\.500/g, '.5')}"/></svg>${t[1]}${t[0] === 'picks' && open ? `<em>${open}</em>` : t[0] === 'cards' && packs ? `<em>${packs}</em>` : t[0] === 'me' && ready ? `<em>${ready}</em>` : ''}</button>`).join('');
    /* keep open sections, sideways scroll and the search box where they were */
    const view = $('#view'), openD = [...view.querySelectorAll('details[open]')].map(d => d.dataset.k), sc = [...view.querySelectorAll('.x-row,.seg,.next')].map(x => x.scrollLeft), same = view.dataset.tab === ui.tab, act = document.activeElement, foc = act && ['q', 'nm', 'lq'].includes(act.id) ? [act.id, act.value, act.selectionStart] : null;
    view.innerHTML = { play: viewPlay, scores: scoresUI.view, picks: viewPicks, lineup: lineupUI.view, cards: cardsUI.view, stats: viewStats, me: viewMe }[ui.tab]();
    if (same) { view.querySelectorAll('details').forEach(d => { d.open = openD.includes(d.dataset.k); }); view.querySelectorAll('.x-row,.seg,.next').forEach((x, i) => { x.scrollLeft = sc[i] || 0; }); }
    if (foc) { const el = $('#' + foc[0]); if (el) { el.value = foc[1]; el.focus(); try { el.setSelectionRange(foc[2], foc[2]); } catch (e) {} } }
    view.dataset.tab = ui.tab;
    if (ui.tab === 'stats' && ui.sv === 'over') { drawCurve(); const c = $('#cal'); if (c) c.scrollLeft = 9999; }
  }
  function toast(t) { const p = document.createElement('p'); p.textContent = t; const b = $('#toast'); while (b.children.length > 1) b.firstChild.remove(); b.appendChild(p); setTimeout(() => p.remove(), 3200); }
  let back;
  function modal(h) { back = back || document.activeElement; $('#modal').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><button class="x" data-a="close" aria-label="Close">×</button>${h}</div>`; $('.sheet').focus(); document.body.style.overflow = 'hidden'; }
  function close() { $('#modal').innerHTML = ''; document.body.style.overflow = ''; if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; }
  const hasUndo = () => { try { return !!localStorage.getItem(KEY + '.before'); } catch (e) { return false; } };
  function put(c) { S = store = c; ui.combo = null; close(); commit(); settle(); }
  const commit = () => { derive(); save(); draw(); };
  const unCombo = id => { const n = S.combos.length; S.combos = S.combos.filter(c => !c.legs.includes(id)); if (S.combos.length < n) toast('The combo with that pick was removed too'); if (ui.combo) ui.combo = ui.combo.filter(x => x !== id); };

  /* ---------- actions ---------- */
  const act = {
    tab(d) { ui.tab = d.v; ui.combo = null; draw(); scrollTo(0, 0); if (d.v === 'play') refresh(); if (d.v === 'lineup') { lineupUI.load(); lineupUI.settle(); } if (d.v === 'cards') cardsUI.load(); if (d.v === 'scores') scoresUI.load(); },
    day(d) { ui.day = d.d; draw(); refresh(); },
    lg(d) { ui.lg = d.l; draw(); },
    retry() { refresh(true); },
    pick(d) {
      if (S.sample) return toast('Exit the sample season to make picks');
      const g = findGame(d.id); if (!g) return;
      const ml = d.m === 'm', tot = d.s === 'over' || d.s === 'under', p = (D.on[g.id] || {})[ml ? 'm' : tot ? 't' : 's'];
      if (new Date(g.date) <= NOW()) { toast('That game has started'); return draw(); }
      if (p && p.side === d.s) { S.picks = S.picks.filter(x => x !== p); unCombo(p.id); return commit(); }
      const L = ml ? g.ml : tot ? g.total : g.line; if (!L) return toast('No line right now, so you can only remove this pick');
      const h = d.s === 'home', ov = d.s === 'over', slim = t => ({ id: t.id, ab: t.ab, nm: t.nm, full: t.full, c: t.c, logo: t.logo, rk: t.rk });
      const num = ml ? { mk: 'm', line: 0, odds: E.mlOdds(L, d.s), oppOdds: E.mlOpp(L, d.s) } : tot ? { line: L.line, odds: ov ? L.oo : L.uo, oppOdds: ov ? L.uo : L.oo, openLine: L.open } : { line: h ? L.hl : -L.hl || 0, odds: h ? L.ho : L.ao, oppOdds: h ? L.ao : L.ho, openLine: L.open == null ? null : h ? L.open : -L.open || 0 };
      if (p) { S.picks = S.picks.filter(x => x !== p); unCombo(p.id); }
      S.picks.push({ id: g.id + (ml ? ':m' : tot ? ':t' : ''), gid: g.id, lg: g.lg, date: g.date, at: new Date().toISOString(), side: d.s, ...num, conf: p && !(ml && E.mlOdds(L, d.s) < E.HEAVY) ? p.conf : 1, ln: linesOf(g), neutral: g.neutral, home: slim(g.home), away: slim(g.away) });
      if (S.picks.length === 1 && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      commit();
    },
    edit(d) { editSheet(d.id); },
    conf(d) { const p = D.byId[d.id], c = +d.c; if (p && canEdit(p) && !(c > 1 && E.heavy(p)) && usedConf(c, E.slate(p.date), p.id) < E.CONF[c].max) { p.conf = c; close(); commit(); } },
    drop(d) { const p = D.byId[d.id]; if (p && canEdit(p)) { S.picks = S.picks.filter(x => x !== p); unCombo(d.id); close(); commit(); } },
    /* How the scoreboard is shown: saved with everything else. */
    bsize(d) { store.board.compact = !!d.v; save(); draw(); },
    bflat() { store.board.flat = !store.board.flat; save(); draw(); const el = document.querySelector('.bo[data-a=bflat]'); if (el) el.focus({ preventScroll: true }); },
    bfin() { board.flipFinals(); draw(); const el = document.querySelector('.bo[data-a=bfin]'); if (el) el.focus({ preventScroll: true }); },
    bshut(d) { const b = store.board; b.shut = b.shut.includes(d.v) ? b.shut.filter(x => x !== d.v) : b.shut.concat(d.v); save(); draw(); const el = document.getElementById('sh-' + d.v); if (el) el.focus({ preventScroll: true }); },
    pt(d) { ui.picks = d.v; ui.combo = null; ui.more = 0; draw(); }, more() { ui.more = (ui.more || 40) + 60; draw(); },
    combo() { ui.combo = []; draw(); }, nocombo() { ui.combo = null; draw(); },
    leg(d) { const i = ui.combo.indexOf(d.id); if (i >= 0) ui.combo.splice(i, 1); else if (ui.combo.some(x => { const a = D.byId[x], b = D.byId[d.id]; return a && b && E.gameOf(a) === E.gameOf(b) && !E.isTotal(a) && !E.isTotal(b); })) toast('Use the spread or the money line from a game, not both'); else if (ui.combo.length < 6) ui.combo.push(d.id); else toast('Six legs is the most'); draw(); },
    lockcombo() {
      const legs = ui.combo.filter(i => D.byId[i] && new Date(D.byId[i].date) > NOW()); if (legs.length < 2) return toast('A combo needs two games that have not started');
      const k = legs.slice().sort().join(); if (S.combos.some(c => c.legs.slice().sort().join() === k)) return toast('You already have that combo');
      if (S.combos.filter(c => !E.comboState(c, D.byId).res).length >= 3) return toast('Three live combos is the most');
      S.combos.push({ id: 'c' + Date.now(), legs }); ui.combo = null; ui.picks = 'combos'; commit(); toast('Combo made');
    },
    sv(d) { ui.sv = d.v; draw(); }, rv(d) { ui.rv = d.v; draw(); }, dim(d) { ui.dim = d.v; draw(); }, tm(d) { ui.teams = d.v; draw(); }, loc(d) { ui.loc = d.v; draw(); },
    team(d) { teamSheet(d.k); },
    ins(d) { const x = insList[+d.i]; if (x) modal(`<h2>${esc(x.title)}</h2><p class="soft">${strengthText[x.strength]}. ${un(x.rec.units)} units across ${plural(x.rec.n, 'pick')}. The odds expected ${x.expected.toFixed(1)} wins.</p><div style="margin-top:14px">${deck(x.ids.map(i => D.byId[i]).filter(Boolean).reverse().slice(0, 40))}</div>`); },
    cal(d) { const l = S.picks.filter(p => E.settled(p) && E.slate(p.date) === d.d && (!ui.lg2 || p.lg === ui.lg2)), r = E.record(l); $('#calt').textContent = `${dateShort(d.d + 'T12:00:00')}: ${E.recText(r)}, ${un(r.units)} units`; },
    claim(d) { const q = E.quests(S, new Date()).find(x => x.key === d.k); if (!q || !q.done || q.claimed) return; const lv = D.r.level; S.claims[q.key] = { xp: q.xp, coins: q.coins }; commit(); newUnlocks(true); toast(`+${q.xp} points and ${q.coins} coins`); if (D.r.level > lv) { toast('Level ' + D.r.level); Art.burst(worn('effects'), fxColors()); } },
    gift() {
      const k = 'g:' + E.localDay(new Date()); if (S.claims[k]) return;
      const x = Math.random(), coins = x < 0.05 ? 150 : x < 0.25 ? 60 : 20 + Math.floor(Math.random() * 20); S.claims[k] = { xp: 0, coins }; commit();
      toast(`+${coins} coins. More tomorrow.`);
    },
    wear(d) {
      const it = Art.find(d.c, d.i);
      if (Art.unlocked(it, d.c, D.r, D.ach, S)) { S.equip[d.c] = it.id; if (d.c === 'effects') Art.burst(it.id, fxColors()); return commit(); }
      if (!it.get.cost) return toast('Locked: ' + Art.how(it));
      if (S.sample) return toast('Exit the sample season to shop');
      if (D.coins < it.get.cost) return toast(`You need ${nice(it.get.cost - D.coins)} more coins`);
      modal(`<h2>${esc(it.name)}</h2><p>Buy this for ${it.get.cost} coins? You have ${nice(D.coins)}.</p><div class="btns"><button class="btn" data-a="buy" data-c="${d.c}" data-i="${it.id}">Buy it</button><button class="btn alt" data-a="close">Not now</button></div>`);
    },
    buy(d) { const it = Art.find(d.c, d.i), k = d.c + ':' + it.id; if (!it.get.cost || S.owned.includes(k) || D.coins < it.get.cost) return; S.owned.push(k); S.seen[k] = 1; S.equip[d.c] = it.id; close(); commit(); Art.burst(worn('effects'), fxColors()); },
    sample() { S = sampleSeason(); ui.tab = 'stats'; ui.stat = 'all'; ui.lg2 = ui.mk = ''; ui.sv = 'over'; ui.combo = null; derive(); draw(); scrollTo(0, 0); },
    unsample() { S = store; derive(); draw(); scrollTo(0, 0); },
    /* Phones get the share sheet (Save to Files); computers get a download. */
    async backup() {
      const at = new Date().toISOString(), body = JSON.stringify({ app: 'freefunpicks', saved: at, data: JSON.parse(out({ ...store, backup: undefined })) }), name = 'freefunpicks-backup-' + E.localDay(new Date()) + '.txt', n = store.picks.length;
      const ok = () => { store.backup = { at, n }; const was = S; S = store; save(); S = was; draw(); toast('Backed up everything'); };
      const file = new File([body], name, { type: 'text/plain' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return ok(); } catch (e) { if (e.name === 'AbortError') return toast('Backup cancelled'); }
      } else if (!window.SNAPSHOT) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        return ok();
      }
      modal(`<h2>Your backup</h2><p>This device wouldn't save a file, so copy this text somewhere safe, like Notes. Restore can read it back.</p><label for="bk">Backup text</label><textarea id="bk" rows="5" readonly></textarea><div class="btns"><button class="btn" data-a="copy">Copy</button></div>`); $('#bk').value = body;
    },
    async copy() { const t = $('#bk'); try { await navigator.clipboard.writeText(t.value); toast('Copied'); } catch (e) { t.select(); toast('Press and hold the text to copy it'); } },
    restore() { modal(`<h2>Restore a backup</h2><p>This replaces everything on this device, including ${plural(store.picks.length, 'pick')} and ${plural(Object.keys(store.cards.own).length, 'card')}. You can undo it.</p><label for="rf">Choose your backup file</label><input id="rf" type="file" accept=".txt,.json,text/plain,application/json"><label for="rs">Or paste the backup text</label><textarea id="rs" rows="3"></textarea><div class="btns"><button class="btn" data-a="dorestore">Restore</button></div>`); },
    async dorestore() {
      const f = $('#rf').files[0]; let c = null;
      try { c = clean(JSON.parse(f ? await f.text() : $('#rs').value)); } catch (e) {}
      if (!c) return toast("That isn't a Free Fun Picks backup");
      try { localStorage.setItem(KEY + '.before', out(store)); } catch (e) { return toast('Not enough space to restore safely'); }
      put(c); toast('Restored ' + plural(c.picks.length, 'pick'));
    },
    undorestore() { let c = null; try { c = clean(JSON.parse(localStorage.getItem(KEY + '.before'))); localStorage.removeItem(KEY + '.before'); } catch (e) {} if (c) { put(c); toast('Back to how it was'); } },
    close,
  };
  Object.assign(act, lineupUI.act, cardsUI.act, scoresUI.act);
  document.addEventListener('click', e => { if (e.target.id === 'modal') return close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled && act[b.dataset.a]) act[b.dataset.a](b.dataset); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').innerHTML) close(); });
  document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; draw(); } if (e.target.id === 'lq') { ui.lq = e.target.value; draw(); } });
  document.addEventListener('change', e => { const k = { 'f-time': 'stat', 'f-lg': 'lg2', 'f-mk': 'mk', lsort: 'lsort', clg: 'clg', ctier: 'ctier', csort: 'csort' }[e.target.id]; if (k) { ui[k] = e.target.value; draw(); } });
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'nf') { S.name = $('#nm').value.trim().slice(0, 24); $('#nm').blur(); commit(); toast('Saved'); } });
  addEventListener('storage', e => { if (e.key === KEY) { store = load(); if (!S.sample) S = store; derive(); draw(); } });
  let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; draw(); } });

  /* ---------- keep it fresh ---------- */
  let lastToday = TODAY();
  function tick() {
    if (document.hidden) return;
    if (TODAY() !== lastToday) { if (ui.day === lastToday) ui.day = TODAY(); lastToday = TODAY(); }
    if (ui.tab === 'play') refresh();
    if (ui.tab === 'lineup') lineupUI.load();
    if (ui.tab === 'cards') cardsUI.load();
    if (ui.tab === 'scores') scoresUI.load();
    lineupUI.settle();
    settle().then(cardsUI.settle);
    settle().then(() => { if (ui.tab === 'picks' && S.picks.some(p => !p.res)) draw(); });
  }
  document.addEventListener('visibilitychange', tick); setInterval(tick, 15000);
  /* Late at night, when today's board is done, open on tomorrow. */
  async function start() {
    const t = ui.day; await refresh();
    const left = Object.keys(E.LEAGUES).some(l => { const c = cell(t, l); return c.err || (c.games || []).some(g => (g.state === 'pre' && new Date(g.date) > NOW()) || Object.values(D.on[g.id] || {}).some(p => !p.res)); });
    if (!left && ui.day === t) { ui.day = dayAdd(t, 1); drawSoon(); refresh(); }
  }
  derive(); newUnlocks(true); draw(); start(); settle().then(drawSoon).then(cardsUI.settle); lineupUI.settle();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.SNAPSHOT) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
