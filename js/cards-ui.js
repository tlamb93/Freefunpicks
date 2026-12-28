/* The Cards screen. app.js passes in its shared helpers. */
const CardsUI = kit => {
  'use strict';
  const { E, ui, esc, badge, dateShort, nice, plural, seg, modal, close, toast, commit, save, draw, drawSoon, cell, fetchCell, TODAY, NOW, dayAdd } = kit;
  const S = () => kit.state(), K = () => S().cards, C = Cards, T = C.TIERS, lgs = Object.keys(E.LEAGUES);
  Object.assign(ui, { cv: 'squad', clg: '', ctier: '', csort: 'ovr', cmore: 0, trade: null });
  const lgName = l => E.LEAGUES[l].name;
  const SPORT = { soccer: 'Soccer' }, spName = s => SPORT[s] || lgName(s), sport = () => K().sport;
  const squadOf = s => (K().squads[s] || []).filter(k => K().own[k]), squad = () => squadOf(sport());
  const inSport = c => C.poolOf(c.lg) === sport(), mine = () => Object.values(K().own).filter(inSport);
  const best = (a, b) => C.ovr(b, NOW()) - C.ovr(a, NOW()) || a.nm.localeCompare(b.nm);

  /* One card. The team color sits behind the player; the edge shows the tier. */
  function card(c, o = {}) {
    const hot = C.isHot(c, NOW()), k = C.key(c), tag = o.act ? 'button' : 'div';
    const face = c.img && !window.SNAPSHOT ? `<img class="pf" src="${esc(Players.face(c))}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nf');this.remove()">` : '';
    return `<${tag} class="cd ${c.tier} ${c.team ? 'team' : ''} ${hot ? 'hot' : ''} ${o.cls || ''}" style="--c:#${/^[0-9a-f]{6}$/i.test(c.c) ? c.c : '555555'}" ${o.act ? `data-a="${o.act}" data-k="${esc(k)}" ${o.attr || ''} aria-label="${esc(c.nm)}, ${C.NAMES[c.tier]}, rated ${C.ovr(c, NOW())}${hot ? ', hot' : ''}"` : ''}><span class="ct"><b>${C.ovr(c, NOW())}</b><i>${esc(c.pos)}</i></span><span class="cp ${face ? '' : 'nf'}">${badge(c)}${face}</span><span class="cn">${esc(c.team ? c.nm : c.sh.replace(/^\S+\.\s*/, ''))}</span><span class="cl">${esc(c.team ? `${c.w}-${c.l} reading them` : c.cf ? `${c.ab} ${c.cf}` : C.POOLS[c.lg] ? c.ab : `${c.ab} ${lgName(c.lg)}`)}</span>${c.n > 1 ? `<em>×${c.n}</em>` : ''}${hot ? '<em class="h">Hot</em>' : ''}</${tag}>`;
  }

  /* ---------- squad ---------- */
  function viewSquad() {
    const sq = squad().map(k => K().own[k]), ch = C.chemistry(sq), all = mine().length, w = C.waiting(S()), n = w.bronze + w.silver + w.gold;
    if (!all) return `<div class="empty"><b>No ${spName(sport())} cards yet</b>${n ? `You have ${plural(n, 'pack')} to open in any sport.` : 'Open a pack to start.'} Cards earn coins when their player has a big game.<div class="btns" style="justify-content:center"><button class="btn" data-a="cv" data-v="packs">Go to packs</button></div></div>`;
    let h = `<div class="kp">${[[sq.length ? Math.round(sq.reduce((s, c) => s + C.ovr(c, NOW()), 0) / sq.length) : '–', 'Squad rating'], ['+' + ch.boost + '%', 'Chemistry'], [nice(mine().reduce((s, c) => s + (c.coins || 0), 0)), 'Coins earned']].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
<div class="cg sq">${Array.from({ length: C.SQUAD }, (_, i) => (sq[i] ? card(sq[i], { act: 'copen' }) : `<button class="cd open" data-a="cadd"><span>Add a card</span></button>`)).join('')}</div>
<p class="soft small">${ch.team ? plural(ch.team, 'teammate link') + ' at 20% each. ' : 'Teammates add 20% each. '}${{ cfb: 'conference', cbb: 'conference', soccer: 'league' }[sport()] ? (ch.league ? plural(ch.league, { soccer: 'league link' }[sport()] || 'conference link') + ' at 5% each. ' : `The same ${sport() === 'soccer' ? 'league' : 'conference'} adds 5%. `) : ''}Squad cards earn double, plus chemistry. <button class="lk" data-a="crules">How cards earn</button></p>`;
    const past = K().log.filter(x => x.lg && C.poolOf(x.lg) === sport()), log = past.slice(0, ui.cmore || 12);
    h += `<h2>Big games</h2>${log.length ? `<div class="rows two">${log.map(x => `<div class="pl"><span class="n"><b>${esc(x.nm)}</b>${x.m ? ' <i class="qn">Hot for a week</i>' : ''}<small>${esc(x.line)}</small><small>${dateShort(x.day + 'T12:00:00')}, ${x.fp.toFixed(1)} against a usual ${x.avg.toFixed(1)}</small></span><b class="w">+${x.coins}</b></div>`).join('')}</div>${past.length > log.length ? '<div class="btns"><button class="btn alt" data-a="cmore">Show more</button></div>' : ''}` : '<div class="card soft">Nothing yet. When one of your players has a big game, the coins show up here.</div>'}`;
    return h;
  }

  /* ---------- packs ---------- */
  function viewPacks() {
    const w = C.waiting(S()), e = C.earnedPacks(S().picks), coins = kit.derived().coins;
    let h = '';
    const tile = (t, act, label, on) => `<div class="pk ${t}"><div class="pt"><b>${C.NAMES[t]}</b><span>${plural(C.PACKS[t].n, 'card')}</span></div><p class="soft small">${C.PACKS[t].sure ? `At least one ${C.NAMES[T[C.PACKS[t].sure]]}${C.PACKS[t].sure < 4 ? ' or better' : ''}` : 'Mostly Bronze'}</p><button class="btn ${on ? '' : 'alt'}" data-a="${act}" data-t="${t}" ${ui.opening || !on ? 'disabled' : ''}>${ui.opening === act + t ? 'Opening' : label}</button></div>`;
    const free = ['gold', 'silver', 'bronze'].filter(t => w[t]);
    h += `<p class="soft" style="margin:4px 0 0">${{ cfb: 'Every pack opened here has CFB players from the SEC, Big Ten, Big 12, ACC, Pac-12 and Notre Dame.', cbb: 'Every pack opened here has CBB players from the SEC, Big Ten, Big 12, ACC and Big East.', soccer: 'Every pack opened here has players from the Premier League, La Liga, Serie A and MLS.' }[sport()] || `Every pack opened here has only ${spName(sport())} players.`}</p><h2 style="margin-top:16px">Earned</h2>${free.length ? `<div class="gg">${free.map(t => tile(t, 'cfree', `Open, ${w[t]} left`, true)).join('')}</div>` : ''}<p class="soft small" style="margin-top:8px">A winning Lock earns a Gold pack and a winning Strong pick earns a Silver. Every third Lean win earns a Bronze, and you need ${e.toNext} more. Use them in any sport.</p>`;
    h += `<h2>Shop</h2><div class="gg">${T.map(t => tile(t, 'cbuy', nice(C.PACKS[t].cost) + ' coins', coins >= C.PACKS[t].cost)).join('')}</div><p class="soft small" style="margin-top:8px">You have ${nice(coins)} coins. Packs only cost coins you earn here, never money. <button class="lk" data-a="codds">See the odds</button></p>`;
    return h;
  }

  /* ---------- collection ---------- */
  function viewAll() {
    const own = mine(); if (!own.length) return viewSquad();
    const list = own.filter(c => (!ui.clg || c.lg === ui.clg || c.cf === ui.clg) && (!ui.ctier || (ui.ctier === 'hot' ? C.isHot(c, NOW()) : ui.ctier === 'team' ? c.team : c.tier === ui.ctier && !c.team))).sort({ ovr: best, new: (a, b) => b.at.localeCompare(a.at) || best(a, b), coins: (a, b) => (b.coins || 0) - (a.coins || 0) || best(a, b) }[ui.csort]), show = list.slice(0, ui.cmore || 60);
    const sel = (id, name, cur, l) => `<select id="${id}" aria-label="${name}">${l.map(x => `<option value="${x[0]}" ${x[0] === cur ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>`, have = [...new Set(own.map(c => (sport() === 'soccer' ? c.lg : c.cf)).filter(Boolean))].sort(), kind = sport() === 'soccer' ? 'Leagues' : 'Conferences';
    return `<div class="filters" style="margin:0 0 10px">${have.length > 1 ? sel('clg', kind, ui.clg, [['', sport() === 'soccer' ? kind : 'Conf.'], ...have.map(l => [l, sport() === 'soccer' ? lgName(l) : l])]) : ''}${sel('ctier', 'Tier', ui.ctier, [['', 'All tiers'], ...T.slice().reverse().map(t => [t, C.NAMES[t]]), ['team', 'Team cards'], ['hot', 'Hot']])}${sel('csort', 'Sort', ui.csort, [['ovr', 'Best'], ['new', 'Newest'], ['coins', 'Top earners']])}</div>
<div class="banner" style="margin:0 0 12px"><span>${plural(own.reduce((s, c) => s + c.n, 0), 'card')}, ${plural(own.filter(c => !c.team).length, 'player')}</span><button data-a="ctrade">Trade in</button></div>${show.length ? `<div class="cg">${show.map(c => card(c, { act: 'copen' })).join('')}</div>` : '<p class="empty">No cards match.</p>'}${list.length > show.length ? '<div class="btns"><button class="btn alt" data-a="cmore">Show more</button></div>' : ''}`;
  }
  function view() {
    let h = '<h1>Cards</h1>';
    if (S().sample) return h + kit.sampleBar() + '<div class="empty"><b>Cards are off in the sample season</b>Exit it to open packs.</div>';
    if (window.SNAPSHOT) return h + '<div class="empty">Cards need the live site.</div>';
    const w = C.waiting(S()), n = w.bronze + w.silver + w.gold;
    const count = {}; Object.values(K().own).forEach(c => { count[C.poolOf(c.lg)] = (count[C.poolOf(c.lg)] || 0) + c.n; });
    h += `<div class="x-row lgs" role="group" aria-label="Sport" style="margin-bottom:12px">${Object.keys(C.POOLS).map(x => `<button data-a="csport" data-v="${x}" aria-pressed="${x === sport()}">${spName(x)}${count[x] ? `<span>${count[x]}</span>` : ''}</button>`).join('')}</div>`;
    return h + seg('cv', ui.cv, [['squad', 'Squad'], ['packs', 'Packs' + (n ? ' ' + n : '')], ['all', 'Collection']]) + { squad: viewSquad, packs: viewPacks, all: viewAll }[ui.cv]();
  }

  /* ---------- opening ---------- */
  /* Loads a sport's players, rated within their own league. */
  async function pool(sp) {
    const got = (await Promise.all(C.POOLS[sp].map(l => Players.league(l).catch(() => [])))).map(l => l.filter(p => p.avg > 0)).filter(l => l.length >= 60);
    if (!got.length) return null;
    const rated = got.map(l => { C.sync(K().own, l); return C.rate(l, Lineup.expect); });
    return Object.fromEntries(T.map(t => [t, rated.flatMap(r => r[t])]));
  }
  async function open(type, free) {
    if (ui.opening) return; ui.opening = (free ? 'cfree' : 'cbuy') + type; draw(); const s = S(), sp = sport();
    const p = await pool(sp); ui.opening = false;
    if (S() !== s) return draw();
    if (!p) { draw(); return toast(`Couldn't load ${spName(sp)} players. Try again.`); }
    /* Check again: the coins or the pack may have gone while the players loaded. */
    if (free ? !C.waiting(s)[type] : kit.derived().coins < C.PACKS[type].cost) return draw();
    const got = C.draw(type, p, Math.random), at = new Date().toISOString();
    if (free) K().opened[type] = (K().opened[type] || 0) + 1; else K().spent += C.PACKS[type].cost;
    const fresh = got.map(x => C.add(K().own, x, at)); commit(); reveal(`${spName(sp)} ${C.PACKS[type].name}`, got, fresh);
  }
  function reveal(title, got, fresh) {
    modal(`<h2>${esc(title)}</h2><p class="soft small">Tap a card to turn it over.</p><div class="cg rv">${got.map((p, i) => `<button class="fl" data-a="cflip" aria-label="Turn over card ${i + 1}"><span class="bk ${p.tier}"></span>${card({ ...p, n: 1, coins: 0 })}<span class="nw">${fresh[i] ? 'New' : 'Extra copy'}</span></button>`).join('')}</div><div class="btns"><button class="btn" data-a="cshow">Turn over all</button><button class="btn alt" data-a="close">Done</button></div>`);
    ui.best = got[got.length - 1].tier;
  }
  const flip = b => { b.classList.add('up'); const c = b.querySelector('.cd'); b.setAttribute('aria-label', c.innerText.replace(/\s+/g, ' ')); if (c.classList.contains('icon') || c.classList.contains('elite')) setTimeout(kit.burst, 250); };

  /* ---------- trade-ins ---------- */
  function tradeSheet() {
    const t = ui.trade, sp = C.spare(K().own, squad(), t.tier, sport()), list = sp.extra.concat(sp.rest), used = {}, next = T[T.indexOf(t.tier) + 1], need = {};
    t.keys.forEach(k => { used[k] = (used[k] || 0) + 1; }); list.forEach(k => { need[k] = (need[k] || 0) + 1; });
    const ks = Object.keys(need).slice(0, 80);
    modal(`<h2>Trade ${C.TRADE} ${C.NAMES[t.tier]} ${spName(sport())} cards for one ${C.NAMES[next]}</h2><p class="soft small">Extra copies come first. Squad cards stay put.</p><div style="height:10px"></div>${seg('ctt', t.tier, T.slice(0, 4).map(x => [x, C.NAMES[x]]))}${ks.length ? `<div class="cg">${ks.map(k => card({ ...K().own[k], n: need[k] }, { act: 'cpick', cls: used[k] ? 'sel' : '', attr: `aria-pressed="${!!used[k]}"` }) ).join('')}</div>` : `<p class="empty">No spare ${C.NAMES[t.tier]} cards.</p>`}<div class="mult" style="bottom:0"><span>${t.keys.length} of ${C.TRADE} chosen</span><span><button class="chip" style="color:var(--ink)" data-a="cauto" ${list.length < C.TRADE ? 'disabled' : ''}>Fill</button> <button class="btn" data-a="cswap" ${C.tradeOk(K().own, squad(), t.keys) && !ui.opening ? '' : 'disabled'}>Trade</button></span></div>`);
  }
  const redraw = () => { const s = document.querySelector('.sheet'), y = s ? s.scrollTop : 0; tradeSheet(); document.querySelector('.sheet').scrollTop = y; };

  const act = {
    csport(d) { K().sport = d.v; ui.clg = ''; ui.cmore = 0; save(); draw(); },
    cv(d) { ui.cv = d.v; ui.cmore = 0; draw(); scrollTo(0, 0); },
    cmore() { ui.cmore = (ui.cmore || (ui.cv === 'all' ? 60 : 12)) + 60; draw(); },
    cfree(d) { open(d.t, true); }, cbuy(d) { open(d.t, false); },
    cshow() { document.querySelectorAll('.fl:not(.up)').forEach((b, i) => setTimeout(() => flip(b), i * 220)); },
    copen(d) {
      const c = K().own[d.k]; if (!c) return; const on = squadOf(C.poolOf(c.lg)).includes(d.k), hot = C.isHot(c, NOW());
      modal(`<h2>${esc(c.nm)}</h2><div class="cbig">${card({ ...c, n: 1 })}<div class="rows">${[['Tier', c.team ? 'Team card' : C.NAMES[c.tier]], c.cf ? ['Conference', c.cf] : ['League', lgName(c.lg)], c.team ? ['Your record', `${c.w}-${c.l}`] : ['Usual score', c.avg.toFixed(1)], c.team ? null : ['Copies', c.n], c.team ? null : ['Coins earned', nice(c.coins || 0)], ['Since', dateShort(c.at)]].filter(Boolean).map(x => `<div><span class="soft">${x[0]}</span><b>${esc(x[1])}</b></div>`).join('')}</div></div>${hot ? `<p class="small" style="margin-top:10px">Hot until ${dateShort(c.hot)}: rated ${C.HOT_UP} higher and earning 50% more.</p>` : ''}${c.team ? `<p class="small" style="margin-top:10px">You read this team well. In your squad it links as a teammate to all of its players.</p>` : ''}<div class="btns"><button class="btn" data-a="csq" data-k="${esc(d.k)}">${on ? 'Take out of squad' : 'Put in squad'}</button></div>`);
    },
    csq(d) {
      const sp = C.poolOf(K().own[d.k].lg), sq = (K().squads[sp] = squadOf(sp)), i = sq.indexOf(d.k);
      if (i >= 0) sq.splice(i, 1); else if (sq.length >= C.SQUAD) return toast('Your squad is full. Take a card out first.'); else sq.push(d.k);
      close(); commit(); if (i < 0) toast('Added to your squad');
    },
    cadd() {
      const sq = squad(), now = sq.map(k => K().own[k]), was = C.chemistry(now).boost, list = mine().map(C.key).filter(k => !sq.includes(k)).map(k => [k, C.chemistry(now.concat(K().own[k])).boost - was]).sort((a, b) => b[1] - a[1] || best(K().own[a[0]], K().own[b[0]])).slice(0, 60);
      if (!list.length) { ui.cv = 'packs'; return draw(); }
      modal(`<h2>Add to your squad</h2><p class="soft small" style="margin-bottom:12px">Best chemistry first.</p><div class="cg">${list.map(([k, up]) => `<div>${card(K().own[k], { act: 'csq' })}<p class="small ${up ? 'w' : 'soft'}" style="text-align:center;margin-top:3px">+${up}%</p></div>`).join('')}</div>`);
    },
    ctrade() { const n = T.slice(0, 4).find(t => { const s = C.spare(K().own, squad(), t, sport()); return s.extra.length + s.rest.length >= C.TRADE; }); ui.trade = { tier: n || 'bronze', keys: [] }; tradeSheet(); },
    ctt(d) { ui.trade = { tier: d.v, keys: [] }; tradeSheet(); },
    cpick(d) {
      const t = ui.trade, n = t.keys.filter(k => k === d.k).length, sp = C.spare(K().own, squad(), t.tier, sport()), max = sp.extra.concat(sp.rest).filter(k => k === d.k).length;
      if (n < max && t.keys.length < C.TRADE) t.keys.push(d.k); else if (n) t.keys = t.keys.filter(k => k !== d.k); redraw();
    },
    cauto() { const t = ui.trade, sp = C.spare(K().own, squad(), t.tier, sport()); t.keys = sp.extra.concat(sp.rest).slice(0, C.TRADE); tradeSheet(); },
    async cswap() {
      const t = ui.trade, s = S(), keys = t.keys.slice(); if (ui.opening || !C.tradeOk(K().own, squad(), keys)) return;
      const sp = C.poolOf(K().own[keys[0]].lg); ui.opening = true; redraw();
      const p = await pool(sp); ui.opening = false;
      if (S() !== s || !C.tradeOk(K().own, squad(), keys)) return close();
      if (!p) { redraw(); return toast("Couldn't load players. Your cards are safe."); }
      const next = T[T.indexOf(t.tier) + 1], x = p[next][Math.floor(Math.random() * p[next].length)];
      C.take(K().own, keys); const fresh = C.add(K().own, x, new Date().toISOString()); ui.trade = null; commit(); reveal('Trade-in', [x], [fresh]);
    },
    codds() { modal(`<h2>Pack odds</h2><p class="soft small">Chance for each card. One card in most packs is guaranteed at the level shown in the shop.</p><div style="overflow-x:auto;margin-top:12px"><table class="tb"><tr><th>Pack</th>${T.map(t => `<th>${C.NAMES[t]}</th>`).join('')}</tr>${T.map(p => `<tr><td><b>${C.NAMES[p]}</b></td>${C.PACKS[p].odds.map(o => `<td>${o ? o + '%' : '–'}</td>`).join('')}</tr>`).join('')}</table></div>`); },
    crules() { modal(`<h2>How cards earn</h2><p>A card pays when its player has a big game: at least 25 points and 30% better than their usual score, on the same scoring the lineup uses. Any score of 65 counts too. Doubling their usual score, with at least 45, is a monster game. That pays twice as much and makes the card hot for a week, with a rating ${C.HOT_UP} higher and 50% more coins.</p><div class="rows ladder" style="margin:14px 0">${T.slice().reverse().map(t => `<div><span>${C.NAMES[t]}</span><span>${C.payout({ tier: t, avg: 20 }, 30, {}).coins} coins, ${C.payout({ tier: t, avg: 20 }, 30, { squad: 1, boost: 0 }).coins} in your squad</span></div>`).join('')}</div><p>Only games that start after you got the card count. Get 62% of your picks right in a team's games, over at least eight, and you unlock a special card for that team.</p>`); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('.fl'); if (b && !b.classList.contains('up')) flip(b); });
  act.cflip = () => {};

  /* ---------- results ---------- */
  let busy = false, last = 0;
  /* Looks at finished games from the past week and pays every card whose player went off. */
  async function settle() {
    if (busy || S().sample || window.SNAPSHOT) return;
    unlockTeams();
    const s = S(), k = s.cards, own = Object.values(k.own).filter(c => !c.team);
    if (!own.length || Date.now() - last < 300000) return;
    busy = true; last = Date.now();
    try {
      const today = TODAY(), from = dayAdd(today, -7), jobs = [], paid = []; let moved = false;
      for (const x of Object.keys(k.days)) if (x.split('|')[1] < from) delete k.days[x];
      for (const g in k.played) if (k.played[g] < from) delete k.played[g];
      for (const lg of new Set(own.map(c => c.lg))) {
        const mine = own.filter(c => c.lg === lg), first = mine.map(c => E.slate(c.at)).sort()[0];
        for (let d = first > from ? first : from; d <= today; d = dayAdd(d, 1)) if (!k.days[lg + '|' + d]) jobs.push([lg, d, mine]);
      }
      for (const [lg, d, mine] of jobs) {
        await fetchCell(d, lg); if (S() !== s) return;
        const games = cell(d, lg).games; if (!games) continue;
        const due = games.filter(g => g.done && !k.played[g.id]).map(g => [g, mine.filter(c => (c.tid === g.home.id || c.tid === g.away.id) && new Date(c.at) < new Date(g.date))]).filter(x => x[1].length);
        let ok = true;
        for (let i = 0; i < due.length; i += 4) await Promise.all(due.slice(i, i + 4).map(async ([g, cs]) => {
          try {
            const b = await Players.boxScore(lg, g.id); if (S() !== s) return; if (!b.done) { ok = false; return; }
            k.played[g.id] = d; moved = true;
            for (const c of cs) {
              const r = b.p[c.id], key = C.key(c); if (!r || !k.own[key]) continue;
              const sq = squadOf(C.poolOf(c.lg)), on = sq.includes(key), pay = C.payout(c, r.fp, { hot: C.isHot(c, new Date(g.date)), squad: on, boost: on ? C.chemistry(sq.map(x => k.own[x]).filter(Boolean)).boost : 0 });
              if (!pay.coins) continue;
              c.coins = (c.coins || 0) + pay.coins; k.earned += pay.coins; if (pay.monster) c.hot = new Date(+new Date(g.date) + C.HOT_DAYS * 864e5).toISOString();
              k.log.unshift({ day: d, lg, nm: c.nm, line: r.line, fp: r.fp, avg: c.avg, coins: pay.coins, m: pay.monster ? 1 : 0 }); paid.push([c, pay]);
            }
          } catch (e) { ok = false; }
        }));
        if (S() !== s) return;
        if (ok && d < today && games.every(g => g.done || g.state === 'off')) { k.days[lg + '|' + d] = 1; moved = true; }
      }
      if (paid.length) { k.log.sort((a, b) => b.day.localeCompare(a.day)); k.log = k.log.slice(0, 200); const sum = paid.reduce((a, x) => a + x[1].coins, 0); toast(paid.length === 1 ? `${paid[0][0].nm} had a big game. +${sum} coins` : `${paid.length} of your cards had big games. +${sum} coins`); }
      if (moved) commit();
    } finally { busy = false; }
  }
  /* Special cards for teams you read well. Once earned, they stay and keep up with the record. */
  function unlockTeams() {
    const k = K(); let got = null, moved = false;
    for (const t of C.teamCards(E.teams(S().picks))) {
      const key = C.key(t), was = k.own[key];
      if (!was) { k.own[key] = { ...t, n: 1, at: new Date().toISOString(), coins: 0 }; got = t; moved = true; }
      else if (was.w !== t.w || was.l !== t.l) { Object.assign(was, { w: t.w, l: t.l, ovr: Math.max(was.ovr, t.ovr) }); moved = true; }
    }
    if (moved) commit(); if (got) toast(`New team card: ${got.nm}`);
  }
  const ready = () => { if (S().sample || window.SNAPSHOT) return 0; const w = C.waiting(S()); return w.bronze + w.silver + w.gold; };
  return { view, act, settle, ready };
};
