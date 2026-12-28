(() => {
  'use strict';
  const E = Engine, $ = s => document.querySelector(s), KEY = 'freefunpicks.v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sgn = n => (n > 0 ? '+' + n : String(n)), lineText = n => (n === 0 ? 'PK' : sgn(n)), un = n => (n > 0.004 ? '+' : n < -0.004 ? '−' : '') + Math.abs(n).toFixed(1);
  const pct = r => (r.pct == null ? '–' : Math.round(r.pct * 100) + '%'), plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const nice = n => Math.round(n).toLocaleString('en-US');
  const blank = () => ({ v: 1, name: '', picks: [], combos: [], claims: {}, owned: [], equip: {}, seen: {} });

  /* ---------- saved data ---------- */
  let store, saveOk = true;
  function clean(o) {
    const b = blank();
    if (o && o.app === 'freefunpicks' && o.data) o = o.data;
    if (!o || typeof o !== 'object' || !Array.isArray(o.picks)) return null;
    b.name = String(o.name || '').slice(0, 24);
    b.picks = o.picks.filter(p => p && p.id && E.LEAGUES[p.lg] && !isNaN(new Date(p.date)) && (p.side === 'home' || p.side === 'away') && isFinite(p.line) && isFinite(p.odds) && E.CONF[p.conf] && p.home && p.away).map(p => ({ ...p, _t: undefined, _tp: undefined }));
    b.combos = Array.isArray(o.combos) ? o.combos.filter(c => c && Array.isArray(c.legs)) : [];
    for (const k of ['claims', 'equip', 'seen']) if (o[k] && typeof o[k] === 'object') b[k] = o[k];
    b.owned = Array.isArray(o.owned) ? o.owned : [];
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
    D = { r, ach, coins, byId: Object.fromEntries(S.picks.map(p => [p.id, p])) };
  }
  const worn = cat => { const id = S.equip[cat] || Art.defaults[cat], it = Art.find(cat, id); return it.id; };
  const face = (size, id, fr) => `<span class="fr ${fr || worn('frames')}">${Art.avatar(id || worn('avatars'), size)}</span>`;

  /* ---------- screen state ---------- */
  const TODAY = () => (window.SNAPSHOT ? window.SNAPSHOT.today : E.slate(new Date().toISOString()));
  const NOW = () => (window.SNAPSHOT ? new Date(window.SNAPSHOT.now) : new Date());
  const dayAdd = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const ui = { tab: 'play', day: TODAY(), lg: 'all', picks: 'open', stat: 'all', dim: 'Side', teams: 'best', loc: 'themes', combo: null, q: '' };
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
          let g = c.games.find(x => x.id === p.id);
          if (!g) { try { g = await Data.summary(lg, p.id); } catch (e) { g = null; } }
          if (!g) continue;
          if (g.done && g.hs != null && g.as != null) { p.hs = g.hs; p.as = g.as; p.res = E.grade(p.side, p.line, g.hs, g.as); p.live = undefined; fresh.push(p); }
          else if (g.gone || (g.state === 'off' && Date.now() - new Date(p.date) > 3 * 864e5)) { p.res = 'V'; moved = true; }
          else if (g.state === 'pre' && g.date !== p.date) { p.date = g.date; moved = true; }
        }
      }
      if (fresh.length || moved) { derive(); save(); draw(); }
      if (fresh.length) celebrate(fresh, before);
      /* closing lines, a few at a time */
      for (const p of S.picks.filter(p => E.settled(p) && p.closeLine === undefined).slice(-10)) {
        try { const s = await Data.summary(p.lg, p.id); p.closeLine = s && s.close != null ? (p.side === 'home' ? s.close : -s.close) : null; } catch (e) { break; }
        save();
      }
    } finally { settling = false; }
  }
  const fxColors = () => { const v = Art.find('themes', worn('themes')).v; return [v[10], v[12], v[3], v[2], '#ffffff', v[4]]; };
  function celebrate(fresh, before) {
    const r = D.r, w = fresh.filter(p => p.res === 'W').length, l = fresh.filter(p => p.res === 'L').length, gain = r.xp - before.xp, news = newUnlocks();
    const line = r.level > before.level ? `You reached level ${r.level}.` : r.rank > before.rank ? `You moved up to ${E.RANKS[r.rank].name}.` : w > l ? 'Sweet.' : w === l && w ? 'An even box.' : w ? 'You take what you can get.' : 'Tomorrow is another box.';
    modal(`<h2>${w}-${l}${fresh.length - w - l ? '-' + (fresh.length - w - l) : ''} since last time</h2><p>${line} <b class="num">+${nice(gain)} points</b>, rating ${sgn(r.rating - before.rating)}.</p><div style="margin-top:14px">${fresh.slice().sort(E.byTime).reverse().slice(0, 30).map(ticket).join('')}</div>${news}<div class="btns"><button class="btn" data-a="close">Collect</button></div>`);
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
  const badge = (t, sm) => `<span class="tm ${sm ? 'sm' : ''}" style="--c:#${/^[0-9a-f]{6}$/i.test(t.c) ? t.c : '555555'}">${esc((t.ab || '').slice(0, 4))}${t.logo && !window.SNAPSHOT ? `<img src="${esc(t.logo)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
  const time = iso => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateShort = iso => new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  const usedConf = (c, day, not) => S.picks.filter(p => p.conf === c && p.id !== not && p.res !== 'V' && E.slate(p.date) === day).length;
  const winXp = (odds, c) => Math.round(100 * E.profit(odds) * c);

  function gameCard(g) {
    const p = D.byId[g.id], L = g.line, open = g.state === 'pre' && new Date(g.date) > NOW();
    const status = g.state === 'pre' ? (g.tbd ? 'Time to be set' : time(g.date)) : g.state === 'off' ? g.detail || 'Postponed' : g.done ? 'Final' : g.detail;
    const side = s => {
      const t = g[s], my = p && p.side === s, ln = my ? p.line : L ? (s === 'home' ? L.hl : -L.hl) : p ? -p.line : null, od = my ? p.odds : L ? (s === 'home' ? L.ho : L.ao) : p ? p.oppOdds : null;
      return `<button class="side" data-a="pick" data-id="${esc(g.id)}" data-s="${s}" aria-pressed="${!!my}" ${open && (L || p) ? '' : 'disabled'} aria-label="${esc(t.full || t.nm)} ${ln == null ? '' : lineText(ln)}">${badge(t)}<span class="nm">${t.rk ? `<span class="soft">${t.rk}</span> ` : ''}${esc(t.nm)}<small class="soft">${g.neutral ? '' : s === 'home' ? 'Home' : 'Away'}${t.rec ? (g.neutral ? '' : ', ') + esc(t.rec) : ''}</small></span>${ln == null ? '' : `<span class="sp">${lineText(ln)}<small class="soft">${sgn(od)}</small></span>`}${g.state === 'pre' || g.state === 'off' ? '' : `<span class="sc num">${g[s === 'home' ? 'hs' : 'as']}</span>`}</button>`;
    };
    let foot = '';
    if (p && open) {
      const day = E.slate(p.date), now = L ? (p.side === 'home' ? L.hl : -L.hl) : p.line;
      foot = `<div class="conf" role="group" aria-label="Confidence">${[1, 2, 3].map(c => { const left = E.CONF[c].max - usedConf(c, day, p.id); return `<button data-a="conf" data-id="${esc(g.id)}" data-c="${c}" aria-pressed="${p.conf === c}" ${left > 0 ? '' : 'disabled'}>${E.CONF[c].name}<small>${left > 0 ? '+' + winXp(p.odds, c) : 'Used today'}</small></button>`; }).join('')}</div>${now !== p.line ? `<p class="foot">You have ${lineText(p.line)}. The line is now ${lineText(now)}, so your number is ${p.line > now ? 'better' : 'worse'}.</p>` : ''}`;
    } else if (p) foot = `<p class="foot">${sweat(p, g)}</p>`;
    return `<article class="card"><div class="meta"><span class="${g.state === 'in' ? 'live' : ''}">${esc(status)}</span><span>${esc(L && L.est && open ? 'Estimated price' : g.tv || '')}</span></div>${side('away')}${side('home')}${foot}</article>`;
  }
  function sweat(p, g, score) {
    if (p.res) return p.res === 'V' ? 'Called off. This pick does not count.' : `${{ W: 'You covered', L: 'You missed', P: 'Push' }[p.res]}${p.res === 'P' ? '' : ' by ' + Math.abs(E.margin(p.side, p.line, p.hs, p.as))}.`;
    if (g && g.state === 'in' && g.hs != null) { const m = E.margin(p.side, p.line, g.hs, g.as); const t = m > 0 ? `<span class="w">Covering by ${m}</span>` : m < 0 ? `<span class="l">Down ${-m} against the spread</span>` : 'Right on the number'; return score ? `<b class="num">${esc(g.away.ab)} ${g.as}, ${esc(g.home.ab)} ${g.hs}</b>, ${esc(g.detail)}. ${t}` : t; }
    return 'Waiting for the final score';
  }
  function ticket(p) {
    const me = p[p.side], op = p[E.other(p.side)], g = p.res ? null : findGame(p.id), started = new Date(p.date) <= NOW(), pts = D.r.perPick[p.id];
    const right = p.res ? `<span class="stamp ${p.res}">${{ W: 'Win', L: 'Loss', P: 'Push', V: 'Void' }[p.res]}</span>` : `<span class="stamp o">${E.CONF[p.conf].name}</span>`;
    const l2 = p.res && p.res !== 'V' ? `${esc(me.ab)} ${p.side === 'home' ? p.hs : p.as}, ${esc(op.ab)} ${p.side === 'home' ? p.as : p.hs}. ${sweat(p)}` : started || p.res ? sweat(p, g, 1) : `${dateShort(p.date)}, ${time(p.date)}. Wins ${winXp(p.odds, p.conf)} points.`;
    return `<article class="tk ${worn('tickets')}"><div class="top">${badge(me, 1)}<span class="nm">${esc(me.nm)} ${lineText(p.line)}<small class="soft">${p.neutral ? 'vs' : p.side === 'home' ? 'vs' : 'at'} ${esc(op.nm)}, ${E.LEAGUES[p.lg].name}${p.res ? ', ' + dateShort(p.date) : ''}, ${sgn(p.odds)}</small></span>${right}</div><p class="foot">${l2}${pts ? ` +${pts.xp} points.` : ''}</p>${!p.res && !started ? `<div class="btns" style="margin-top:4px">${ui.combo ? `<button class="chip" data-a="leg" data-id="${esc(p.id)}" aria-pressed="${ui.combo.includes(p.id)}">${ui.combo.includes(p.id) ? 'In the combo' : 'Add to combo'}</button>` : `<button class="chip" data-a="drop" data-id="${esc(p.id)}">Remove</button>`}</div>` : ''}</article>`;
  }

  /* ---------- Play ---------- */
  function viewPlay() {
    const t = TODAY(), days = Array.from({ length: 10 }, (_, i) => dayAdd(t, i - 1)), b = boards[ui.day] || {};
    const label = d => (d === t ? 'Today' : d === dayAdd(t, 1) ? 'Tmrw' : d === dayAdd(t, -1) ? 'Yest.' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }));
    let h = `<div class="chips" role="group" aria-label="Day">${days.map(d => `<button class="chip day" data-a="day" data-d="${d}" aria-pressed="${d === ui.day}">${label(d)}<small>${+d.slice(5, 7)}/${+d.slice(8)}</small></button>`).join('')}</div>`;
    const count = l => ((b[l] || {}).games || []).filter(g => g.line || D.byId[g.id]).length;
    h += `<div class="chips" role="group" aria-label="League" style="padding-top:6px"><button class="chip" data-a="lg" data-l="all" aria-pressed="${ui.lg === 'all'}">All</button>${Object.keys(E.LEAGUES).map(l => `<button class="chip" data-a="lg" data-l="${l}" aria-pressed="${ui.lg === l}">${E.LEAGUES[l].name}${count(l) ? ' <span class="num">' + count(l) + '</span>' : ''}</button>`).join('')}</div>`;
    if (window.SNAPSHOT) h += `<div class="banner"><span>Preview with lines saved ${esc(window.SNAPSHOT.label)}. The real app loads them live.</span></div>`;
    const day = E.localDay(new Date());
    if (!S.sample && !S.claims['g:' + day]) h += `<div class="banner"><span>Your free candy box for today is ready.</span><button data-a="gift">Open it</button></div>`;
    let any = false, busy = false, err = [];
    for (const l of Object.keys(E.LEAGUES)) {
      if (ui.lg !== 'all' && ui.lg !== l) continue;
      const c = b[l] || {}; if (!c.games) { if (c.err) err.push(E.LEAGUES[l].name); else busy = true; continue; }
      const isOpen = g => g.state === 'pre' && new Date(g.date) > NOW();
      const on = c.games.filter(g => g.line ? isOpen(g) || D.byId[g.id] : D.byId[g.id]), rest = c.games.filter(g => !on.includes(g));
      if (!c.games.length) continue;
      const order = g => (isOpen(g) ? 1 : g.state === 'in' ? 0 : 2);
      on.sort((x, y) => order(x) - order(y) || x.date.localeCompare(y.date));
      any = true;
      h += `<div class="lgh"><h2>${E.LEAGUES[l].name}</h2><span class="soft small">${E.LEAGUES[l].spread ? 'By the ' + E.LEAGUES[l].spread : ''}</span></div>${on.map(gameCard).join('')}`;
      if (rest.length) { const up = rest.filter(isOpen).length, txt = up === rest.length ? `${plural(up, 'game')} without a line yet` : up ? `${plural(rest.length, 'other game')}` : `${plural(rest.length, 'game')} you didn't pick`; h += `<details data-k="r${l}"><summary>${txt}</summary>${rest.slice(0, 120).map(g => `<p class="foot">${esc(g.away.nm)}${g.state === 'pre' ? '' : ' ' + (g.as == null ? '' : g.as)} ${g.neutral ? 'vs' : 'at'} ${esc(g.home.nm)}${g.state === 'pre' ? '' : ' ' + (g.hs == null ? '' : g.hs)}, ${esc(g.state === 'pre' ? time(g.date) : g.detail)}</p>`).join('')}</details>`; }
    }
    if (err.length) h += `<div class="empty">Couldn't load ${err.join(', ')}. <div class="btns" style="justify-content:center"><button class="btn alt" data-a="retry">Try again</button></div></div>`;
    if (!any && busy) h += '<p class="empty">Unwrapping the board</p>';
    else if (!any && !err.length) h += `<div class="empty"><b>Nothing in the jar</b>No ${ui.lg === 'all' ? '' : E.LEAGUES[ui.lg].name + ' '}games this day. Try another day or league.</div>`;
    return h;
  }

  /* ---------- Picks ---------- */
  function viewPicks() {
    const open = S.picks.filter(p => !p.res).sort(E.byTime), done = S.picks.filter(p => p.res).sort(E.byTime).reverse();
    let h = `<div class="chips"><button class="chip" data-a="pt" data-v="open" aria-pressed="${ui.picks === 'open'}">Open ${open.length}</button><button class="chip" data-a="pt" data-v="done" aria-pressed="${ui.picks === 'done'}">Settled ${done.length}</button><button class="chip" data-a="pt" data-v="combos" aria-pressed="${ui.picks === 'combos'}">Combos ${S.combos.length}</button></div><div style="height:8px"></div>`;
    if (ui.picks === 'open') {
      const can = open.filter(p => new Date(p.date) > NOW());
      if (can.length > 1 && !ui.combo && !S.sample) h += `<div class="card"><b>Mix a combo</b><p class="soft small">Link 2 to 6 open picks. If they all cover you get bonus points on top. Miss and it costs nothing extra.</p><div class="btns"><button class="btn alt" data-a="combo">Start mixing</button></div></div>`;
      h += open.length ? open.map(ticket).join('') : `<div class="empty"><b>No open picks</b>Head to Play and take a side.</div>`;
      if (ui.combo) { const legs = ui.combo.map(i => D.byId[i]).filter(Boolean); h += `<div class="mult"><span>${plural(legs.length, 'leg')}${legs.length > 1 ? ', +' + nice(Math.min(2500, 25 * E.comboDec(legs))) + ' points' : ''}</span><span><button class="chip" style="color:var(--ink)" data-a="nocombo">Cancel</button> <button class="btn" data-a="lockcombo" ${legs.length > 1 ? '' : 'disabled'}>Make it</button></span></div>`; }
    } else if (ui.picks === 'done') h += done.length ? done.slice(0, ui.more || 40).map(ticket).join('') + (done.length > (ui.more || 40) ? '<button class="btn alt" data-a="more">Show more</button>' : '') : `<div class="empty"><b>Nothing settled yet</b>Results land here when your games go final.</div>`;
    else h += S.combos.length ? S.combos.slice().reverse().map(c => { const s = E.comboState(c, D.byId); return `<article class="tk ${worn('tickets')}"><div class="top"><span class="nm">${plural(s.legs.length, 'leg')} combo<small class="soft">${s.res === 'W' ? 'Paid' : s.res ? 'Was worth' : 'Pays'} ${nice(s.res === 'L' || s.res === 'P' ? 25 * E.comboDec(s.legs.map(p => ({ ...p, res: null }))) : s.xp)} points</small></span><span class="stamp ${s.res || 'o'}">${{ W: 'Win', L: 'Bust', P: 'Push' }[s.res] || 'Live'}</span></div>${s.legs.map(p => `<p class="foot">${esc(p[p.side].nm)} ${lineText(p.line)}: ${{ W: 'covered', L: 'missed', P: 'push', V: 'void' }[p.res] || 'to play'}</p>`).join('')}</article>`; }).join('') : `<div class="empty"><b>No combos yet</b>Link open picks together for bonus points.</div>`;
    return h;
  }

  /* ---------- Stats ---------- */
  const inScope = () => { const now = NOW().getTime(); return S.picks.filter(p => (ui.lg2 ? p.lg === ui.lg2 : true) && (ui.stat === 'all' || now - new Date(p.date) < +ui.stat * 864e5)); };
  const recRow = (name, rec, attr, pic) => `<${attr ? 'button' : 'div'} class="r" ${attr || ''}><span class="n">${pic || ''}<span>${esc(name)}</span></span><span class="v num">${E.recText(rec)}</span><span class="p num">${pct(rec)}</span><span class="cov"><i class="${rec.pct < 0.524 ? 'b' : ''}" style="width:${(rec.pct || 0) * 100}%"></i></span></${attr ? 'button' : 'div'}>`;
  const strengthText = ['', 'Early sign', 'Building', 'Strong pattern'];
  let insList = [];
  function viewStats() {
    const list = inScope(), done = list.filter(E.settled).sort(E.byTime), rec = E.record(done);
    let h = `<div class="chips"><button class="chip" data-a="st" data-v="all" aria-pressed="${ui.stat === 'all'}">All time</button>${[[7, 'Week'], [30, 'Month'], [90, '90 days']].map(x => `<button class="chip" data-a="st" data-v="${x[0]}" aria-pressed="${ui.stat == x[0]}">${x[1]}</button>`).join('')}</div><div class="chips" style="padding-top:4px"><button class="chip" data-a="sl" data-l="" aria-pressed="${!ui.lg2}">Every league</button>${Object.keys(E.LEAGUES).map(l => `<button class="chip" data-a="sl" data-l="${l}" aria-pressed="${ui.lg2 === l}">${E.LEAGUES[l].name}</button>`).join('')}</div>`;
    if (S.sample) h += sampleBar();
    if (!done.length) return h + `<div class="empty"><b>No results ${S.picks.some(E.settled) ? 'in this slice' : 'yet'}</b>Once your picks settle, this page finds what you're good and bad at: teams, leagues, spread sizes, days of the week and hundreds of combinations.${S.sample ? '' : '<div class="btns" style="justify-content:center"><button class="btn" data-a="sample">Explore a sample season</button></div>'}</div>`;
    const r = E.replay({ picks: list, combos: [], claims: {} }), last = done.slice(-12), clv = done.filter(p => p.closeLine != null), avgClv = clv.length ? clv.reduce((s, p) => s + p.line - p.closeLine, 0) / clv.length : null;
    h += `<div class="big"><b class="num">${E.recText(rec)}</b><div><h3>${pct(rec)} against the spread</h3><p class="soft small">Break-even at standard odds is 52.4%</p></div></div><div class="form" aria-label="Last ${last.length} results, newest last">${last.map(p => `<i class="${p.res}">${p.res}</i>`).join('')}</div>
<div class="kpis"><div><b class="num">${un(rec.units)}</b><span>Units, one per pick</span></div><div><b class="num">${rec.roi == null ? '–' : un(rec.roi * 100) + '%'}</b><span>Return per pick</span></div><div><b class="num">${avgClv == null ? '–' : un(avgClv)}</b><span>Points vs closing line</span></div><div><b class="num">${r.streak ? 'W' + r.streak : r.cold ? 'L' + r.cold : '–'}</b><span>Current streak</span></div><div><b class="num">W${r.best}</b><span>Best streak</span></div><div><b class="num">L${r.worst}</b><span>Worst streak</span></div></div>`;
    const ins = (insList = E.insights(list, 12)), reads = E.reads(list).slice(0, 5);
    h += `<h2>What you're good and bad at</h2>`;
    if (!ins.length && !reads.length) h += `<div class="card">Patterns show up after about ten settled picks. You have ${done.length}.</div>`;
    const row = (x, i) => `<button class="ins ${x.hot ? '' : 'cold'}" data-a="ins" data-i="${i}"><span class="face">${pct(x.rec)}</span><span style="margin:0;color:inherit"><b>${esc(x.title)}</b><span>${strengthText[x.strength]}. The odds expected ${x.expected.toFixed(1)} wins.</span></span></button>`;
    const note = x => `<div class="ins note"><span class="face">Note</span><span style="margin:0;color:inherit"><b>${esc(x.title)}</b><span>${esc(x.body)}</span></span></div>`;
    h += ins.slice(0, 5).map(row).join('') + reads.slice(0, 2).map(note).join('');
    if (ins.length > 5 || reads.length > 2) h += `<details data-k="ins"><summary>More patterns</summary>${ins.slice(5).map((x, i) => row(x, i + 5)).join('')}${reads.slice(2).map(note).join('')}</details>`;
    if (ins.length) h += '<p class="soft small">Checking this many slices turns up some flukes. Trust the ones that hold as the count grows.</p>';
    if (r.curve.length > 1) h += `<h2>Units over time</h2><div class="card chart" id="curve"><svg role="img" aria-label="Running total of units, now ${un(rec.units)}"></svg><div class="tip"></div></div>`;
    const sp = E.splits(list), dims = Object.keys(sp).filter(d => !['Backing', 'Fading', 'Confidence'].includes(d) || d === 'Confidence').sort((a, b) => (a === 'Side' ? -1 : b === 'Side' ? 1 : 0)); if (!sp[ui.dim]) ui.dim = dims[0];
    h += `<h2>Break it down</h2><div class="seg" id="seg">${dims.map(d => `<button class="chip" data-a="dim" data-v="${esc(d)}" aria-pressed="${d === ui.dim}">${esc(d)}</button>`).join('')}</div><div class="rows">${sp[ui.dim].map(g => recRow(g.t, g.rec)).join('')}</div><p class="key">The dashed mark is the 52.4% break-even.</p>`;
    const T = E.teams(list), q = ui.q.toLowerCase(), min = T.some(t => t.rec.d >= 5) ? 3 : 1;
    const shown = (q ? T.filter(t => t.nm.toLowerCase().includes(q)) : T.filter(t => t.rec.d >= min)).sort((a, b) => (ui.teams === 'most' ? b.rec.n - a.rec.n : ui.teams === 'worst' ? a.rec.z - b.rec.z : b.rec.z - a.rec.z)).slice(0, q ? 20 : 8);
    h += `<h2>Teams you read</h2><div class="seg">${[['best', 'Best reads'], ['worst', 'Worst reads'], ['most', 'Most picked']].map(x => `<button class="chip" data-a="tm" data-v="${x[0]}" aria-pressed="${ui.teams === x[0]}">${x[1]}</button>`).join('')}</div><input id="q" type="search" placeholder="Find a team" aria-label="Find a team" value="${esc(ui.q)}"><div class="rows" style="margin-top:10px">${shown.map(t => recRow(t.nm, t.rec, `data-a="team" data-k="${esc(t.key)}"`, badge({ ...t, logo: '' }, 1))).join('') || '<p class="empty">No team by that name in your picks.</p>'}</div><p class="soft small" style="margin-top:8px">Counts picks for and against each team. Tap one for the details.</p>`;
    h += `<h2>You against the field</h2><div class="rows">${E.rivals(list).map((x, i) => `<div class="r" style="grid-template-columns:minmax(0,1fr) auto 58px"><span class="n"><span>${i + 1}. ${esc(x.name)}<small class="soft" style="display:block;font-weight:700">${esc(x.bio)}</small></span></span><span class="v num">${E.recText(x.rec)}</span><span class="p num">${un(x.rec.units)}</span></div>`).join('')}</div><p class="soft small" style="margin-top:8px">They play the same games you pick, at the same lines, ranked by units.</p>`;
    const lk = E.luck(rec);
    h += `<h2>Skill or luck</h2><div class="card">${lk == null ? `Needs ten decided picks. You have ${rec.d}.` : `<b>${lk < 0.05 ? 'This looks like skill' : lk < 0.25 ? 'Leaning toward skill' : lk < 0.6 ? 'Could be a coin flip' : lk < 0.95 ? 'Running below a coin flip' : 'Consistently wrong, which is its own talent'}</b><div class="meter"><i style="left:${4 + (1 - lk) * 92}%"></i></div><p class="soft small">Someone guessing at random on these games would do this well ${lk < 0.01 ? 'less than 1' : 'about ' + Math.round(lk * 100)}% of the time.</p>`}</div>`;
    h += calendar(done);
    const mg = p => E.margin(p.side, p.line, p.hs, p.as), dec = done.filter(E.decided), hi = dec.slice().sort((a, b) => mg(b) - mg(a))[0], lo = dec.slice().sort((a, b) => mg(a) - mg(b))[0], bad = dec.filter(p => p.res === 'L').sort((a, b) => mg(b) - mg(a))[0], long = dec.filter(p => p.res === 'W').sort((a, b) => b.odds - a.odds)[0];
    h += `<h2>Record book</h2>${[['Biggest cover', hi && hi.res === 'W' && hi], ['Toughest beat', bad], ['Worst miss', lo && lo.res === 'L' && lo], ['Longest odds hit', long]].filter(x => x[1]).map(x => `<h3 style="margin:14px 0 6px">${x[0]}</h3>${ticket(x[1])}`).join('')}`;
    return h;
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
    const X = i => 34 + (i / (pts.length - 1)) * (W - 78), Y = v => 12 + (1 - (v - y0) / (y1 - y0)) * (H - 40), end = pts[pts.length - 1], d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.u).toFixed(1)).join('');
    let g = ''; for (let v = y0; v <= y1 + 1e-9; v += step) g += `<line x1="34" x2="${W - 44}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)" stroke-width="${Math.abs(v) < 1e-9 ? 2 : 1}"/><text x="28" y="${Y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<g fill="var(--soft)" font-size="13" font-weight="700" font-family="Nunito,sans-serif">${g}<text x="34" y="${H - 6}">${dateShort(c[0].date)}</text><text x="${W - 44}" y="${H - 6}" text-anchor="end">${dateShort(end.date)}</text></g><path d="${d}L${X(pts.length - 1)} ${Y(0)}L34 ${Y(0)}z" fill="var(--main)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--main)" stroke-width="2" stroke-linejoin="round"/><line class="cx" y1="12" y2="${H - 28}" stroke="var(--soft)" visibility="hidden"/><circle class="cd" cx="${X(pts.length - 1)}" cy="${Y(end.u)}" r="5" fill="var(--main)" stroke="var(--card)" stroke-width="2"/><text x="${W - 36}" y="${Y(end.u) + 5}" font-size="14" font-weight="800" fill="var(--ink)" font-family="Nunito,sans-serif">${un(end.u)}</text>`;
    const cx = svg.querySelector('.cx'), cd = svg.querySelector('.cd');
    svg.onpointermove = svg.onpointerdown = e => {
      const b = svg.getBoundingClientRect(), i = Math.max(1, Math.min(pts.length - 1, Math.round((e.clientX - b.left - 34) / (W - 78) * (pts.length - 1)))), p = D.byId[pts[i].id];
      cx.setAttribute('x1', X(i)); cx.setAttribute('x2', X(i)); cx.setAttribute('visibility', 'visible'); cd.setAttribute('cx', X(i)); cd.setAttribute('cy', Y(pts[i].u));
      tip.textContent = `${un(pts[i].u)} units after ${p[p.side].nm} ${lineText(p.line)}, ${dateShort(p.date)}`; tip.style.display = 'block'; tip.style.left = Math.max(6, Math.min(box.clientWidth - tip.offsetWidth - 6, X(i) - tip.offsetWidth / 2)) + 'px';
    };
    svg.onpointerleave = () => { tip.style.display = 'none'; cx.setAttribute('visibility', 'hidden'); cd.setAttribute('cx', X(pts.length - 1)); cd.setAttribute('cy', Y(end.u)); };
  }
  function teamSheet(key) {
    const t = E.teams(inScope()).find(x => x.key === key); if (!t) return;
    const the = E.teamThe(t.lg, t.nm), better = t.recOn.d >= 3 && t.recVs.d >= 3 ? (t.recOn.pct > t.recVs.pct ? `You read ${the} better when you back them.` : t.recOn.pct < t.recVs.pct ? `You read ${the} better when you pick against them.` : '') : '';
    const h = E.record(t.on.filter(p => !p.neutral && p.side === 'home')), a = E.record(t.on.filter(p => !p.neutral && p.side === 'away')), f = E.record(t.on.filter(p => p.line < 0)), d = E.record(t.on.filter(p => p.line > 0));
    modal(`<h2>${esc(t.nm)}</h2><p class="soft">${E.LEAGUES[t.lg].name}. ${esc(better)}${t.avgCover != null ? ` When you back them they finish ${Math.abs(t.avgCover).toFixed(1)} ${t.avgCover >= 0 ? 'ahead of' : 'behind'} the spread on average.` : ''}</p><div class="rows" style="margin:14px 0">${[['Backing them', t.recOn], ['Picking against them', t.recVs], ['Backing at home', h], ['Backing on the road', a], ['Backing as favorites', f], ['Backing as underdogs', d]].filter(x => x[1].n).map(x => recRow(x[0], x[1])).join('')}</div>${t.all.slice().reverse().slice(0, 25).map(ticket).join('')}`);
  }

  /* ---------- Rewards ---------- */
  const sampleBar = () => `<div class="banner"><span>Sample season. These results are made up.</span><button data-a="unsample">Back to mine</button></div>`;
  function roadmap() {
    const lv = D.r.level, from = Math.max(1, Math.floor((lv - 1) / 15) * 15 + 1), v = Art.find('themes', worn('themes')).v, tiles = [v[10], v[12], v[3], v[2], v[4]];
    const at = i => { const row = Math.floor(i / 5), k = i % 5; return [42 + (row % 2 ? 4 - k : k) * 69, 190 - row * 66]; };
    const gifts = n => Object.keys(Art.cats).flatMap(c => Art.cats[c].filter(x => x.get.lvl === n).map(x => x.name));
    let line = 'M'; for (let i = 0; i < 15; i++) { const [x, y] = at(i); line += (i ? 'L' : '') + x + ' ' + y; }
    let s = `<path d="${line}" fill="none" stroke="${v[9]}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>`;
    for (let i = 0; i < 15; i++) { const n = from + i, [x, y] = at(i), g = gifts(n), c = tiles[i % 5]; s += `<g opacity="${n > lv ? 0.5 : 1}"><rect x="${x - 22}" y="${y - 17}" width="44" height="34" rx="11" fill="${c}" stroke="${v[6]}" stroke-width="3"/>${g.length && n > 1 ? `<path d="M${x + 13} ${y - 24}h16v13h-16zM${x + 11} ${y - 27}h20v5h-20zM${x + 21} ${y - 27}v16" fill="#fff" stroke="${v[7]}" stroke-width="1.6"/>` : ''}<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="17" font-family="Titan One,sans-serif" fill="#fff" stroke="#2b1018" stroke-width="3" paint-order="stroke">${n}</text></g>`; }
    const [ax, ay] = at(lv - from); s += `<g transform="translate(${ax - 23} ${ay - 55})">${Art.avatar(worn('avatars'), 46)}</g>`;
    let nx = lv + 1; while (nx < 51 && !gifts(nx).length) nx++;
    return `<div class="path"><svg viewBox="0 0 360 222" role="img" aria-label="Level path, you are on level ${lv}">${s}</svg></div><p class="soft small" style="margin-top:8px">${nx < 51 ? `Next unlock at level ${nx}: ${esc(gifts(nx).join(', '))}.` : 'You have every level reward.'}</p>`;
  }
  function preview(cat, it) {
    if (cat === 'themes') return Art.scene(it.id).replace(/sky-/g, 'p-sky-');
    if (cat === 'avatars') return Art.avatar(it.id, 70);
    if (cat === 'frames') return face(50, null, it.id);
    if (cat === 'tickets') return `<span class="tk ${it.id}"></span>`;
    if (cat === 'effects') return '<svg viewBox="0 0 60 60" width="60">' + Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 23 + 8) % 56 + 2}" cy="${(i * 17 + 6) % 54 + 3}" r="${2 + i % 3}" fill="${fxColors()[i % 4]}"/>`).join('') + '</svg>';
    return `<b style="font:400 15px/1.15 var(--disp)">${esc(it.name)}</b>`;
  }
  function viewRewards() {
    const r = D.r, nextR = E.RANKS[r.rank + 1], q = E.quests(S, new Date());
    let h = (S.sample ? sampleBar() : '') + `<h2 style="margin-top:20px">Level ${r.level}</h2><p class="soft" style="margin:-6px 0 12px">${nice(r.need - r.into)} points to level ${r.level + 1}</p>${roadmap()}`;
    if (!S.sample) h += `<h2>Quests</h2><div class="card">${q.map(x => `<div class="quest"><span><b>${esc(x.name)}</b> <span class="soft small">${x.span === 'week' ? 'this week' : 'today'}</span></span><span class="bar"><i style="width:${x.have / x.goal * 100}%"></i></span>${x.claimed ? '<span class="soft">Claimed</span>' : `<button class="btn" data-a="claim" data-k="${esc(x.key)}" ${x.done ? '' : 'disabled'}>${x.done ? 'Claim ' : ''}+${x.xp}</button>`}</div>`).join('')}</div>`;
    h += `<h2>Locker and shop</h2><div class="seg" id="loc">${Object.keys(Art.cats).map(c => `<button class="chip" data-a="loc" data-v="${c}" aria-pressed="${ui.loc === c}">${Art.catNames[c]}</button>`).join('')}</div><div class="grid">${Art.cats[ui.loc].map(it => { const ok = Art.unlocked(it, ui.loc, r, D.ach, S), on = worn(ui.loc) === it.id; return `<button class="it ${ok ? '' : 'no'}" data-a="wear" data-c="${ui.loc}" data-i="${it.id}" aria-pressed="${on}"><span class="pic">${preview(ui.loc, it)}</span>${ui.loc === 'titles' ? '' : esc(it.name)}<small>${on ? 'Using now' : ok ? 'Tap to use' : it.get.cost ? `<span class="coin" style="width:14px;height:14px;border-width:2px;vertical-align:-2px"></span> ${it.get.cost}` : esc(Art.how(it))}</small></button>`; }).join('')}</div>`;
    h += `<h2>Ranks</h2><p class="soft" style="margin:-6px 0 12px">Your rating is ${r.rating}. It rises on wins and falls on losses, weighted by odds and confidence.${nextR ? ` ${nextR.name} is ${nextR.min - r.rating} away.` : ''}</p><div class="ladder">${E.RANKS.map((k, i) => `<div class="${i === r.rank ? 'me' : i > r.peakRank ? 'no' : ''}"><span>${k.name}${i === r.peakRank && i !== r.rank ? ' (your best)' : ''}</span><span class="num">${k.min || 'Start here if it goes badly'}</span></div>`).reverse().join('')}</div>`;
    const dn = D.ach.filter(a => a.done).length;
    h += `<h2>Achievements, ${dn} of ${D.ach.length}</h2><div class="card">${D.ach.slice().sort((a, b) => b.done - a.done || b.have / b.goal - a.have / a.goal).map(a => `<div class="quest"><span><b>${esc(a.name)}</b><br><span class="soft small">${esc(a.how)}</span></span>${a.done || a.goal === 1 ? '' : `<span class="bar"><i style="width:${a.have / a.goal * 100}%"></i></span>`}<span class="soft num">${a.done ? 'Done' : a.goal > 1 ? Math.floor(a.have) + '/' + a.goal : a.coins + ' coins'}</span></div>`).join('')}</div>`;
    return h;
  }

  /* ---------- Profile ---------- */
  function viewMe() {
    const r = D.r, rec = E.record(S.picks), T = E.teams(S.picks).filter(t => t.rec.d >= 3).sort((a, b) => b.rec.z - a.rec.z), by = Object.keys(E.LEAGUES).map(l => ({ l, rec: E.record(S.picks.filter(p => p.lg === l)) })).filter(x => x.rec.d >= 3).sort((a, b) => b.rec.z - a.rec.z);
    return (S.sample ? sampleBar() : '') + `<div class="card" style="text-align:center;margin-top:18px;padding:22px 14px">${face(118)}<h2 style="margin:12px 0 2px">${esc(S.name || 'Mystery picker')}</h2><p class="soft">${esc(Art.find('titles', worn('titles')).name)}</p><div class="kpis"><div><b>${r.level}</b><span>Level</span></div><div><b>${E.RANKS[r.rank].name}</b><span>Rank, rated ${r.rating}</span></div><div><b class="num">${E.recText(rec)}</b><span>Record</span></div></div><p>${by[0] ? `Best league: <b>${E.LEAGUES[by[0].l].name}</b> (${E.recText(by[0].rec)}). ` : ''}${T[0] ? `Best team to read: <b>${esc(T[0].nm)}</b> (${E.recText(T[0].rec)}).` : ''}</p></div>
<div class="card"><h3>Your name</h3><form id="nf" style="display:flex;gap:8px;margin-top:10px"><input id="nm" maxlength="24" value="${esc(S.name)}" placeholder="What should we call you?" aria-label="Your name" ${S.sample ? 'disabled' : ''}><button class="btn" ${S.sample ? 'disabled' : ''}>Save</button></form></div>
<div class="card"><h3>How it works</h3><p style="margin-top:8px">Tap a side to pick it. Your spread is locked in the moment you tap, and you can change your mind until the game starts. A win pays 100 points at even odds, more for risky prices and less for safe ones. Strong counts double (three a day) and a Lock triple (one a day). Three wins in a row starts a streak bonus.</p><p style="margin-top:8px">Points set your level and never go down. Your rating sets your rank, and it moves both ways. Coins buy things in the shop. None of it is money.</p></div>
<div class="card"><h3>Backup</h3><p style="margin-top:8px">One tap saves everything in one file: picks, record, levels, coins, unlocks and settings. Keep it in Files or iCloud and restore it on any device.</p><p class="soft small" style="margin-top:8px">${store.backup ? `Last backup ${dateShort(store.backup.at)}, ${time(store.backup.at)}. ${plural(Math.max(0, store.picks.length - store.backup.n), 'new pick')} since.` : 'No backup yet.'}</p><div class="btns"><button class="btn" data-a="backup">Back up everything</button><button class="btn alt" data-a="restore">Restore</button>${hasUndo() ? '<button class="btn alt" data-a="undorestore">Undo last restore</button>' : ''}</div><p class="soft small" style="margin-top:12px">${saveOk ? 'Your picks are saved only on this device.' : '<b class="l">Saving is blocked on this device right now.</b>'} On an iPhone, add this site to your Home Screen from Safari's Share menu and use it from there. Picks made in a Safari tab don't carry over, so move them with a backup.</p></div>
<div class="btns">${S.sample ? '' : '<button class="btn alt" data-a="sample">Explore a sample season</button>'}</div><p class="soft small" style="margin-top:16px">Lines and scores come from ESPN's public feed.</p>`;
  }

  /* ---------- frame ---------- */
  const ICON = { play: 'M12 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 17v5M12 6.5a3.5 3.5 0 1 1-3.5 3.5', picks: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4zM14 5v14', stats: 'M5 20v-7M12 20V4M19 20v-11', rewards: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-5-7-4-5-1 1 1 5 1 5 1s4 0 5-1c2-3-3-4-5 1', me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 4-7 8-7s7 2 8 7' };
  const TABS = [['play', 'Play'], ['picks', 'Picks'], ['stats', 'Stats'], ['rewards', 'Rewards'], ['me', 'Me']];
  let sceneFor = '';
  function theme() {
    const t = Art.find('themes', worn('themes')), v = t.v, st = document.documentElement.style;

    const m = { sky: 0, bg: 5, card: 6, ink: 7, soft: 8, rule: 9, main: 10, on: 11, acc: 12 };
    for (const k in m) st.setProperty('--' + k, v[m[k]]);
    st.setProperty('--win', t.dark ? '#58d6a4' : '#0b7a57'); st.setProperty('--loss', t.dark ? '#ff9470' : '#b4330f'); st.setProperty('--mid', t.dark ? '#a59aa1' : '#d3c9ce'); st.colorScheme = t.dark ? 'dark' : 'light';
    $('meta[name=theme-color]').content = v[0];
  }
  function draw() {
    if (!D) derive();
    theme();
    const r = D.r, hero = $('#hero'), th = worn('themes');
    if (sceneFor !== th) { hero.innerHTML = Art.scene(th) + '<div class="logo">Free Fun Picks</div><div class="purse"></div><div class="hud"></div>'; sceneFor = th; }
    hero.className = ui.tab === 'play' ? '' : 'mini';
    hero.querySelector('.purse').innerHTML = `<span class="coin"></span><span class="num">${nice(D.coins)}</span>`;
    hero.querySelector('.hud').innerHTML = `${face(ui.tab === 'play' ? 78 : 50)}<div class="plate"><b>${esc(S.name || Art.find('titles', worn('titles')).name)}</b><div class="row"><span>Level ${r.level}</span><span>${E.RANKS[r.rank].name}</span></div><div class="bar"><i style="width:${r.into / r.need * 100}%"></i></div></div>`;
    const open = S.picks.filter(p => !p.res).length, ready = S.sample ? 0 : E.quests(S, new Date()).filter(q => q.done && !q.claimed).length;
    $('#tabs').innerHTML = TABS.map(t => `<button data-a="tab" data-v="${t[0]}" ${ui.tab === t[0] ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[t[0]].replace(/\.500/g, '.5')}"/></svg>${t[1]}${t[0] === 'picks' && open ? `<em>${open}</em>` : t[0] === 'rewards' && ready ? `<em>${ready}</em>` : ''}</button>`).join('');
    /* keep open sections, sideways scroll and the search box where they were */
    const view = $('#view'), openD = [...view.querySelectorAll('details[open]')].map(d => d.dataset.k), sc = [...view.querySelectorAll('.chips,.seg')].map(x => x.scrollLeft), same = view.dataset.tab === ui.tab, act = document.activeElement, foc = act && (act.id === 'q' || act.id === 'nm') ? [act.id, act.value, act.selectionStart] : null;
    view.innerHTML = { play: viewPlay, picks: viewPicks, stats: viewStats, rewards: viewRewards, me: viewMe }[ui.tab]();
    if (same) { view.querySelectorAll('details').forEach(d => { d.open = openD.includes(d.dataset.k); }); view.querySelectorAll('.chips,.seg').forEach((x, i) => { x.scrollLeft = sc[i] || 0; }); }
    if (foc) { const el = $('#' + foc[0]); if (el) { el.value = foc[1]; el.focus(); try { el.setSelectionRange(foc[2], foc[2]); } catch (e) {} } }
    view.dataset.tab = ui.tab;
    if (ui.tab === 'stats') { drawCurve(); const c = $('#cal'); if (c) c.scrollLeft = 9999; }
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
    tab(d) { ui.tab = d.v; ui.combo = null; draw(); scrollTo(0, 0); if (d.v === 'play') refresh(); },
    day(d) { ui.day = d.d; draw(); refresh(); },
    lg(d) { ui.lg = d.l; draw(); },
    retry() { refresh(true); },
    pick(d) {
      if (S.sample) return toast('Leave the sample season to make picks');
      const g = findGame(d.id), p = D.byId[d.id]; if (!g) return;
      if (new Date(g.date) <= NOW()) { toast('That game has started'); return draw(); }
      if (p && p.side === d.s) { S.picks = S.picks.filter(x => x !== p); unCombo(p.id); return commit(); }
      if (!g.line) return toast('No line right now, so you can only remove this pick');
      const L = g.line, h = d.s === 'home', slim = t => ({ id: t.id, ab: t.ab, nm: t.nm, full: t.full, c: t.c, logo: t.logo, rk: t.rk });
      if (p) { S.picks = S.picks.filter(x => x !== p); unCombo(p.id); }
      S.picks.push({ id: g.id, lg: g.lg, date: g.date, at: new Date().toISOString(), side: d.s, line: h ? L.hl : -L.hl || 0, odds: h ? L.ho : L.ao, oppOdds: h ? L.ao : L.ho, openLine: L.open == null ? null : h ? L.open : -L.open || 0, conf: p ? p.conf : 1, neutral: g.neutral, home: slim(g.home), away: slim(g.away) });
      if (S.picks.length === 1 && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      commit();
    },
    conf(d) { const p = D.byId[d.id], c = +d.c; if (p && !p.res && new Date(p.date) > NOW() && usedConf(c, E.slate(p.date), p.id) < E.CONF[c].max) { p.conf = c; commit(); } },
    drop(d) { const p = D.byId[d.id]; if (p && !p.res && new Date(p.date) > NOW()) { S.picks = S.picks.filter(x => x !== p); unCombo(d.id); commit(); } },
    pt(d) { ui.picks = d.v; ui.combo = null; ui.more = 0; draw(); }, more() { ui.more = (ui.more || 40) + 60; draw(); },
    combo() { ui.combo = []; draw(); }, nocombo() { ui.combo = null; draw(); },
    leg(d) { const i = ui.combo.indexOf(d.id); if (i >= 0) ui.combo.splice(i, 1); else if (ui.combo.length < 6) ui.combo.push(d.id); else toast('Six legs is the most'); draw(); },
    lockcombo() {
      const legs = ui.combo.filter(i => D.byId[i] && new Date(D.byId[i].date) > NOW()); if (legs.length < 2) return toast('A combo needs two games that have not started');
      const k = legs.slice().sort().join(); if (S.combos.some(c => c.legs.slice().sort().join() === k)) return toast('You already have that combo');
      if (S.combos.filter(c => !E.comboState(c, D.byId).res).length >= 3) return toast('Three live combos is the most');
      S.combos.push({ id: 'c' + Date.now(), legs }); ui.combo = null; ui.picks = 'combos'; commit(); toast('Combo made');
    },
    st(d) { ui.stat = d.v; draw(); }, sl(d) { ui.lg2 = d.l; draw(); }, dim(d) { ui.dim = d.v; draw(); }, tm(d) { ui.teams = d.v; draw(); }, loc(d) { ui.loc = d.v; draw(); },
    team(d) { teamSheet(d.k); },
    ins(d) { const x = insList[+d.i]; if (x) modal(`<h2>${esc(x.title)}</h2><p class="soft">${strengthText[x.strength]}. ${un(x.rec.units)} units across ${plural(x.rec.n, 'pick')}. The odds expected ${x.expected.toFixed(1)} wins.</p><div style="margin-top:14px">${x.ids.map(i => D.byId[i]).filter(Boolean).reverse().slice(0, 40).map(ticket).join('')}</div>`); },
    cal(d) { const l = S.picks.filter(p => E.settled(p) && E.slate(p.date) === d.d && (!ui.lg2 || p.lg === ui.lg2)), r = E.record(l); $('#calt').textContent = `${dateShort(d.d + 'T12:00:00')}: ${E.recText(r)}, ${un(r.units)} units`; },
    claim(d) { const q = E.quests(S, new Date()).find(x => x.key === d.k); if (!q || !q.done || q.claimed) return; const lv = D.r.level; S.claims[q.key] = { xp: q.xp, coins: q.coins }; commit(); newUnlocks(true); toast(`+${q.xp} points and ${q.coins} coins`); if (D.r.level > lv) { toast('Level ' + D.r.level); Art.burst(worn('effects'), fxColors()); } },
    gift() {
      const k = 'g:' + E.localDay(new Date()); if (S.claims[k]) return;
      const x = Math.random(), coins = x < 0.05 ? 150 : x < 0.25 ? 60 : 20 + Math.floor(Math.random() * 20); S.claims[k] = { xp: 0, coins }; commit();
      modal(`<div style="text-align:center">${face(110)}<h2 style="padding:0;margin-top:14px">${coins} coins</h2><p>${coins === 150 ? 'The big one.' : 'A new box shows up every day.'}</p><div class="btns" style="justify-content:center"><button class="btn" data-a="close">Thanks</button></div></div>`); Art.burst(worn('effects'), fxColors());
    },
    wear(d) {
      const it = Art.find(d.c, d.i);
      if (Art.unlocked(it, d.c, D.r, D.ach, S)) { S.equip[d.c] = it.id; if (d.c === 'effects') Art.burst(it.id, fxColors()); return commit(); }
      if (!it.get.cost) return toast('Locked: ' + Art.how(it));
      if (S.sample) return toast('Leave the sample season to shop');
      if (D.coins < it.get.cost) return toast(`You need ${nice(it.get.cost - D.coins)} more coins`);
      modal(`<h2>${esc(it.name)}</h2><p>Buy this for ${it.get.cost} coins? You have ${nice(D.coins)}.</p><div class="btns"><button class="btn" data-a="buy" data-c="${d.c}" data-i="${it.id}">Buy it</button><button class="btn alt" data-a="close">Not now</button></div>`);
    },
    buy(d) { const it = Art.find(d.c, d.i), k = d.c + ':' + it.id; if (!it.get.cost || S.owned.includes(k) || D.coins < it.get.cost) return; S.owned.push(k); S.seen[k] = 1; S.equip[d.c] = it.id; close(); commit(); Art.burst(worn('effects'), fxColors()); },
    sample() { S = sampleSeason(); ui.tab = 'stats'; ui.stat = 'all'; ui.lg2 = ''; ui.combo = null; derive(); draw(); scrollTo(0, 0); },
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
    restore() { modal(`<h2>Restore a backup</h2><p>This replaces everything on this device, including ${plural(store.picks.length, 'pick')}. You can undo it.</p><label for="rf">Choose your backup file</label><input id="rf" type="file" accept=".txt,.json,text/plain,application/json"><label for="rs">Or paste the backup text</label><textarea id="rs" rows="3"></textarea><div class="btns"><button class="btn" data-a="dorestore">Restore</button></div>`); },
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
  document.addEventListener('click', e => { if (e.target.id === 'modal') return close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled && act[b.dataset.a]) act[b.dataset.a](b.dataset); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').innerHTML) close(); });
  document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; draw(); } });
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'nf') { S.name = $('#nm').value.trim().slice(0, 24); $('#nm').blur(); commit(); toast('Saved'); } });
  addEventListener('storage', e => { if (e.key === KEY) { store = load(); if (!S.sample) S = store; derive(); draw(); } });
  let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; draw(); } });

  /* ---------- keep it fresh ---------- */
  let lastToday = TODAY();
  function tick() {
    if (document.hidden) return;
    if (TODAY() !== lastToday) { if (ui.day === lastToday) ui.day = TODAY(); lastToday = TODAY(); }
    if (ui.tab === 'play') refresh();
    settle().then(() => { if (ui.tab === 'picks' && S.picks.some(p => !p.res)) draw(); });
  }
  document.addEventListener('visibilitychange', tick); setInterval(tick, 15000);
  /* Late at night, when today's board is done, open on tomorrow. */
  async function start() {
    const t = ui.day; await refresh();
    const left = Object.keys(E.LEAGUES).some(l => { const c = cell(t, l); return c.err || (c.games || []).some(g => (g.state === 'pre' && new Date(g.date) > NOW()) || (D.byId[g.id] && !D.byId[g.id].res)); });
    if (!left && ui.day === t) { ui.day = dayAdd(t, 1); drawSoon(); refresh(); }
  }
  derive(); newUnlocks(true); draw(); start(); settle().then(drawSoon);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.SNAPSHOT) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
